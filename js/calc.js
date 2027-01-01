window.ERPCalc = (function () {
  function mapBy(arr, key) {
    const m = {};
    (arr || []).forEach((item) => { m[item[key]] = item; });
    return m;
  }

  function getMaterialUnitPrice(mat) {
    if (!mat || !mat.conversion) return 0;
    return mat.marketPrice / mat.conversion;
  }

  function getMixMetrics(mix, materials) {
    const matMap = mapBy(materials, 'id');
    const cem = matMap.CEM || { marketPrice: 0, conversion: 1000 };
    const sand = matMap.SAND || { marketPrice: 0, conversion: 4200 };
    const agg = matMap.AGG20 || { marketPrice: 0, conversion: 4500 };
    const water = matMap.WATER || { marketPrice: 0, conversion: 1000 };
    const adm100 = matMap.ADM100 || { marketPrice: 0, conversion: 1 };
    const adm228 = matMap.ADM228 || { marketPrice: 0, conversion: 1 };

    const cementTon = mix.cementKg / cem.conversion;
    const sandSud = mix.sandKg / sand.conversion;
    const aggSud = mix.aggKg / agg.conversion;
    const chemPrice = mix.chemicalType === 'Sika 100' ? adm100.marketPrice : adm228.marketPrice;
    const rawCost =
      cementTon * cem.marketPrice +
      sandSud * sand.marketPrice +
      aggSud * agg.marketPrice +
      mix.waterL * (water.marketPrice / water.conversion) +
      mix.admixtureL * chemPrice;

    return {
      cementTon, sandSud, aggSud,
      chemPrice, rawCost,
      wcRatio: mix.cementKg > 0 ? mix.waterL / mix.cementKg : 0
    };
  }

  function getAssetDep(asset) {
    const totalValue = Number(asset.qty || 0) * Number(asset.usedPrice || 0);
    const salvageVal = totalValue * Number(asset.salvagePct || 0);
    const depreciableBase = totalValue - salvageVal;
    const life = Number(asset.usefulLifeYrs || 0);
    const annualDep = life > 0 ? depreciableBase / life : 0;
    const monthlyDep = annualDep / 12;
    return { totalValue, salvageVal, depreciableBase, annualDep, monthlyDep };
  }

  function getExpenseSummary(expenses) {
    const byCat = {};
    const byAsset = {};
    let plantActual = 0, fleetRoutine = 0, fleetMajor = 0, pumpActual = 0, grandTotal = 0, pendingTotal = 0, pendingCount = 0;

    (expenses || []).forEach((e) => {
      const amt = Number(e.amount || 0);
      if (e.status === 'rejected') return;
      if (e.status === 'pending') { pendingTotal += amt; pendingCount++; return; }
      grandTotal += amt;
      byCat[e.category] = (byCat[e.category] || 0) + amt;
      const aKey = e.assetRef || 'Plant / Site';
      byAsset[aKey] = (byAsset[aKey] || 0) + amt;

      if (e.costCenter === 'Plant') {
        plantActual += amt;
      } else if (e.costCenter === 'Pump') {
        pumpActual += amt;
      } else {
        if (e.nature === 'Major Overhaul') fleetMajor += amt;
        else fleetRoutine += amt;
      }
    });

    return { grandTotal, pendingTotal, pendingCount, plantActual, fleetRoutine, fleetMajor, fleetTotal: fleetRoutine + fleetMajor, pumpActual, byCat, byAsset };
  }

  function getOperatingModel(settings, assets, expenses, overrides) {
    const ov = overrides || {};
    const vol = Number(ov.volume !== undefined ? ov.volume : settings.monthlyVolumeM3) || 1000;
    const diesel = Number(ov.diesel !== undefined ? ov.diesel : settings.dieselPricePerL) || 3000;
    const incDep = ov.includeDep !== undefined ? ov.includeDep : settings.includeDepreciation;
    const incMajor = ov.includeMajor !== undefined ? ov.includeMajor : settings.includeMajorOverhaul;
    const incHaul = ov.includeHauling !== undefined ? ov.includeHauling : settings.includeMaterialHauling;

    let plantDep = 0, mixerDep = 0, haulDep = 0, pumpDep = 0, nonBatchDep = 0;
    let plantVal = 0, mixerVal = 0, haulVal = 0, pumpVal = 0, nonBatchVal = 0, totalVal = 0;

    (assets || []).forEach((a) => {
      const d = getAssetDep(a);
      totalVal += d.totalValue;
      if (a.costCenter === 'Plant Production') {
        plantVal += d.totalValue;
        if (a.include === 'Yes') plantDep += d.monthlyDep;
      } else if (a.costCenter === 'Mixer Fleet') {
        mixerVal += d.totalValue;
        if (a.include === 'Yes') mixerDep += d.monthlyDep;
      } else if (a.costCenter === 'Material Hauling') {
        haulVal += d.totalValue;
        if (a.include === 'Yes' || incHaul) haulDep += d.monthlyDep;
      } else if (a.costCenter === 'Pumping Service') {
        pumpVal += d.totalValue;
        pumpDep += d.monthlyDep;
      } else {
        nonBatchVal += d.totalValue;
        nonBatchDep += d.monthlyDep;
      }
    });

    const expSum = getExpenseSummary(expenses);
    const activeMixerDep = mixerDep + haulDep;
    const plantFixed = expSum.plantActual + Number(settings.plantPayroll || 0) + (incDep ? plantDep : 0);
    const mixerFixed = Number(settings.mixerPayroll || 0) + expSum.fleetRoutine + (incMajor ? expSum.fleetMajor : 0) + (incDep ? activeMixerDep : 0);
    const totalFixed = plantFixed + mixerFixed;

    const dieselMult = diesel / Number(settings.baseDieselPricePerL || 3000);
    const plantVar = (Number(settings.plantVarPowerFuelBase || 0) + Number(settings.plantVarLoaderFuelBase || 0)) * dieselMult + Number(settings.plantVarWear || 0);
    const mixerVar = Number(settings.mixerVarFuelBase || 0) * dieselMult + Number(settings.mixerVarTiresMaint || 0);
    const hiddenRes = Number(settings.rejectionReserve || 0) + (incMajor ? 0 : Number(settings.overhaulReserveWhenExcluded || 0));

    const plantOhM3 = plantFixed / vol + plantVar;
    const mixerTrM3 = mixerFixed / vol + mixerVar;
    const totalNonMatM3 = plantOhM3 + mixerTrM3 + hiddenRes;
    const depPerM3 = incDep ? (plantDep + activeMixerDep) / vol : 0;

    const pumpFixed = Number(settings.pumpCrewSalary || 0) + (incDep ? pumpDep : 0) + Number(settings.pumpBaseMaint || 0) + expSum.pumpActual;
    const pumpCostM3 = pumpFixed / (Number(settings.pumpMonthlyVol) || 400) + Number(settings.pumpVarPerM3 || 0);
    const pumpSellM3 = pumpCostM3 * (1 + Number(settings.pumpMarkupPct || 0));
    const pumpMinCharge = pumpSellM3 * Number(settings.pumpMinVol || 30);

    return {
      vol, diesel, incDep, incMajor, incHaul,
      plantVal, mixerVal, haulVal, pumpVal, nonBatchVal, totalVal,
      plantDep, mixerDep, haulDep, pumpDep, nonBatchDep, activeMixerDep,
      expSum, plantFixed, mixerFixed, totalFixed,
      plantVar, mixerVar, hiddenRes,
      plantOhM3, mixerTrM3, totalNonMatM3, depPerM3,
      pumpFixed, pumpCostM3, pumpSellM3, pumpMinCharge
    };
  }

  function getGradePricing(mixDesign, materials, settings, opModel) {
    return (mixDesign || []).map((mix) => {
      const m = getMixMetrics(mix, materials);
      const wastage = m.rawCost * Number(settings.wastagePct || 0);
      const totalCost = m.rawCost + wastage + opModel.totalNonMatM3;
      const calcPrice = totalCost * (1 + Number(settings.targetMarkupPct || 0));
      const sellingPrice = Number(mix.septSellingPrice || 0) > 0 ? Number(mix.septSellingPrice) : calcPrice;
      const hasMarketPrice = Number(mix.septSellingPrice || 0) > 0;
      const ctAmt = sellingPrice * (Number(settings.embeddedCtPct || 0) / (1 + Number(settings.embeddedCtPct || 0)));
      const netProfit = sellingPrice - totalCost - ctAmt;
      const marginPct = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0;
      const unitVar = m.rawCost + wastage + opModel.plantVar + opModel.mixerVar + opModel.hiddenRes;
      const contrib = sellingPrice - ctAmt - unitVar;
      const breakEvenM3 = contrib > 0 ? opModel.totalFixed / contrib : null;
      return {
        ...mix, ...m,
        wastage, totalCost, calcPrice, sellingPrice, hasMarketPrice,
        ctAmt, netProfit, marginPct, breakEvenM3
      };
    });
  }

  function computeOrderFinancials(order, ctx) {
    const { mixPricing, zones, paymentRules, settings, opModel, clients, deliveries, payments } = ctx;
    const priceMap = mapBy(mixPricing, 'grade');
    const zoneMap = mapBy(zones, 'zoneId');
    const ruleMap = mapBy(paymentRules, 'method');
    const clientMap = mapBy(clients, 'id');
    const delMap = mapBy(deliveries, 'orderNo');
    const payMap = mapBy(payments, 'orderNo');

    const gp = priceMap[order.grade];
    const zone = zoneMap[order.zoneId] || { name: '-', extraDieselL: 0, truckCapacityM3: 6.5 };
    const rule = ruleMap[order.paymentMethod] || { method: '-', description: '-', priceAdjPct: 0, upfrontPct: 1, firstPayPct: 0, firstDays: 0, secondPayPct: 0, secondDays: null, summary: '' };
    const client = clientMap[order.clientId] || { name: 'Unknown ID', phone: '', address: '' };
    const del = delMap[order.orderNo];
    const pay = payMap[order.orderNo];

    const qty = Number(order.qtyM3 || 0);
    const zoneSurcharge = (Number(zone.extraDieselL || 0) * Number(opModel.diesel || 3000)) / Number(zone.truckCapacityM3 || 6.5);
    const baseRate = gp ? gp.sellingPrice : 0;
    const unitRate = baseRate * (1 + Number(rule.priceAdjPct || 0)) + zoneSurcharge;
    const pumpCharge = order.usePump ? Math.max(qty * opModel.pumpSellM3, opModel.pumpMinCharge) : 0;
    const extraFee = Number(order.extraFee || 0);
    const totalAmount = qty * unitRate + pumpCharge + extraFee;

    const unitCost = gp ? gp.totalCost + zoneSurcharge : 0;
    const totalCost = qty * unitCost + (order.usePump ? qty * opModel.pumpCostM3 : 0);
    const netProfit = totalAmount - totalCost;
    const marginPct = totalAmount > 0 ? (netProfit / totalAmount) * 100 : 0;

    // Delivery status
    const deliveredM3 = del ? Number(del.deliveredM3 || 0) : 0;
    const delStatus = del ? del.status : 'Pending';
    const remainingM3 = delStatus === 'Cancelled' ? 0 : Math.max(0, qty - deliveredM3);

    // Payment schedule & smart next due date
    const upfrontAmt = totalAmount * Number(rule.upfrontPct || 0);
    const firstPayAmt = totalAmount * Number(rule.firstPayPct || 0);
    const secondPayAmt = totalAmount * Number(rule.secondPayPct || 0);
    const firstPayDate = window.ERPUtils.addDays(order.orderDate, rule.firstDays);
    const secondPayDate = rule.secondDays !== null && rule.secondDays !== undefined && rule.secondDays !== '' ? window.ERPUtils.addDays(order.orderDate, rule.secondDays) : '';

    const firstPaid = pay ? Number(pay.firstPaid || 0) : 0;
    const secondPaid = pay ? Number(pay.secondPaid || 0) : 0;
    const totalPaid = firstPaid + secondPaid;
    const balance = Math.max(0, totalAmount - totalPaid);
    const payStatus = totalPaid <= 0 ? 'Unpaid' : balance <= 1 ? 'Fully paid' : 'Partial paid';

    let nextPayDate = '';
    if (balance <= 1) nextPayDate = 'Cleared';
    else if (secondPayDate && totalPaid >= (upfrontAmt + firstPayAmt - 1)) nextPayDate = secondPayDate;
    else nextPayDate = firstPayDate || order.orderDate;

    const daysLeft = nextPayDate && nextPayDate !== 'Cleared' ? window.ERPUtils.daysDiff(nextPayDate) : 0;
    let alertStatus = 'Cleared';
    if (balance > 1) {
      if (daysLeft !== null && daysLeft < 0) alertStatus = 'Overdue';
      else if (daysLeft !== null && daysLeft <= 7) alertStatus = 'Due Soon';
      else alertStatus = 'Upcoming';
    }

    return {
      order, client, zone, rule, gp, del, pay,
      qty, zoneSurcharge, unitRate, pumpCharge, extraFee, totalAmount,
      totalCost, netProfit, marginPct,
      deliveredM3, delStatus, remainingM3,
      upfrontAmt, firstPayAmt, secondPayAmt, firstPayDate, secondPayDate,
      firstPaid, secondPaid, totalPaid, balance, payStatus, nextPayDate, daysLeft, alertStatus
    };
  }

  function getStockCapacities(stocks, mixDesign, materials, deliveries, orders, whatIfMap) {
    const stockMap = mapBy(stocks, 'id');
    const bal = {
      CEM: Number((stockMap.CEM || {}).balance || 0),
      SAND: Number((stockMap.SAND || {}).balance || 0),
      AGG20: Number((stockMap.AGG20 || {}).balance || 0),
      ADM100: Number((stockMap.ADM100 || {}).balance || 0),
      ADM228: Number((stockMap.ADM228 || {}).balance || 0)
    };

    // Pending remaining m3 by grade
    const orderMap = mapBy(orders, 'orderNo');
    const delMap = mapBy(deliveries, 'orderNo');
    const pendingByGrade = {};
    (orders || []).forEach((o) => {
      const d = delMap[o.orderNo];
      const status = d ? d.status : 'Pending';
      const rem = status === 'Cancelled' ? 0 : Math.max(0, Number(o.qtyM3 || 0) - Number(d ? d.deliveredM3 : 0));
      pendingByGrade[o.grade] = (pendingByGrade[o.grade] || 0) + rem;
    });

    const used = { CEM: 0, SAND: 0, AGG20: 0, ADM100: 0, ADM228: 0 };
    const rows = (mixDesign || []).map((mix) => {
      const m = getMixMetrics(mix, materials);
      const pending = pendingByGrade[mix.grade] || 0;
      const whatIf = Number((whatIfMap && whatIfMap[mix.grade]) || 0);
      const planned = pending + whatIf;

      used.CEM += planned * m.cementTon;
      used.SAND += planned * m.sandSud;
      used.AGG20 += planned * m.aggSud;
      if (mix.chemicalType === 'Sika 100') used.ADM100 += planned * mix.admixtureL;
      else used.ADM228 += planned * mix.admixtureL;

      const cCap = m.cementTon > 0 ? bal.CEM / m.cementTon : 0;
      const sCap = m.sandSud > 0 ? bal.SAND / m.sandSud : 0;
      const aCap = m.aggSud > 0 ? bal.AGG20 / m.aggSud : 0;
      const chBal = mix.chemicalType === 'Sika 100' ? bal.ADM100 : bal.ADM228;
      const chCap = mix.admixtureL > 0 ? chBal / mix.admixtureL : 0;
      const maxCap = Math.min(cCap, sCap, aCap, chCap);
      const caps = { Cement: cCap, Sand: sCap, Chipping: aCap };
      caps[mix.chemicalType] = chCap;
      let limiter = 'Cement';
      Object.keys(caps).forEach((k) => { if (caps[k] < caps[limiter]) limiter = k; });

      return { ...mix, ...m, cCap, sCap, aCap, chCap, maxCap, limiter, pending, whatIf, planned };
    });

    const remaining = {
      CEM: bal.CEM - used.CEM,
      SAND: bal.SAND - used.SAND,
      AGG20: bal.AGG20 - used.AGG20,
      ADM100: bal.ADM100 - used.ADM100,
      ADM228: bal.ADM228 - used.ADM228
    };

    rows.forEach((r) => {
      const chRem = r.chemicalType === 'Sika 100' ? remaining.ADM100 : remaining.ADM228;
      r.remCap = Math.max(0, Math.min(
        remaining.CEM / r.cementTon,
        remaining.SAND / r.sandSud,
        remaining.AGG20 / r.aggSud,
        chRem / r.admixtureL
      ));
    });

    const stockRows = (stocks || []).map((s) => ({
      ...s,
      used: used[s.id] || 0,
      remaining: remaining[s.id] !== undefined ? remaining[s.id] : Number(s.balance || 0)
    }));

    return { stockRows, gradeRows: rows, used, remaining };
  }

  return {
    mapBy, getMaterialUnitPrice, getMixMetrics, getAssetDep,
    getExpenseSummary, getOperatingModel, getGradePricing,
    computeOrderFinancials, getStockCapacities
  };
})();
