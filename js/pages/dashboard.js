window.ERPPage_dashboard = (function () {
  let sim = null;

  function updateDynamic(container) {
    const S = window.ERPStore;
    const C = window.ERPCalc;
    const U = window.ERPUtils;
    const settings = S.get('settings');
    const op = C.getOperatingModel(settings, S.get('assets'), S.get('expenses'), sim);
    const pricing = C.getGradePricing(S.get('mix_design'), S.get('materials'), settings, op);
    const g6 = pricing.filter((p) => p.hasMarketPrice);
    const avgMargin = g6.length ? g6.reduce((a, b) => a + b.marginPct, 0) / g6.length : 0;
    const avgProfit = g6.length ? g6.reduce((a, b) => a + b.netProfit, 0) / g6.length : 0;
    const ctx = {
      mixPricing: pricing, zones: S.get('delivery_zones'), paymentRules: S.get('payment_rules'),
      settings, opModel: op, clients: S.get('clients'), deliveries: S.get('deliveries'), payments: S.get('payments')
    };
    const ordCalcs = S.get('orders').map((o) => C.computeOrderFinancials(o, ctx));
    const totalRev = ordCalcs.reduce((a, b) => a + b.totalAmount, 0);
    const totalAR = ordCalcs.reduce((a, b) => a + b.balance, 0);
    const pendingM3 = ordCalcs.reduce((a, b) => a + b.remainingM3, 0);

    const expAssets = Object.entries(op.expSum.byAsset)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([k, v]) => ({
        label: k, value: v,
        color: k === 'AG 9I/4553' ? '#c0392b' : (k === 'Plant / Site' ? '#15803d' : '#1f618d'),
        extra: `${U.fmtPct((v / (op.expSum.grandTotal || 1)) * 100)} of recorded expenses`
      }));

    // Update control labels in-place (never destroy slider while dragging)
    const lv = document.getElementById('lblSimVol'); if (lv) lv.textContent = U.fmt(sim.volume) + ' m³';
    const ld = document.getElementById('lblSimDiesel'); if (ld) ld.textContent = U.fmt(sim.diesel) + ' MMK/L';
    const ldp = document.getElementById('lblSimDep'); if (ldp) ldp.textContent = U.fmtLakhs(op.plantDep + op.activeMixerDep);

    const dyn = document.getElementById('dashDynamic');
    if (!dyn) return;
    dyn.innerHTML = `
      ${op.expSum.pendingCount > 0 ? `<div class="notice notice-warn">⏳ <strong>${op.expSum.pendingCount}</strong> Pending Expense (${U.fmt(op.expSum.pendingTotal)} MMK) စစ်ဆေးအတည်ပြုရန် ကျန်နေပါသည် — Approve မလုပ်မချင်း Official Costing ထဲ မပါဝင်သေးပါ။</div>` : ""}
      <div class="kpi-grid">
        <div class="kpi-card blue">
          <div class="kpi-label">Plant OH / m³ + Transport / m³</div>
          <div class="kpi-value">${U.fmt(op.plantOhM3 + op.mixerTrM3)} <small style="font-size:12px;font-weight:500;">MMK</small></div>
          <div class="kpi-sub">OH: ${U.fmt(op.plantOhM3)} • TR: ${U.fmt(op.mixerTrM3)} • Reserve: ${U.fmt(op.hiddenRes)}</div>
        </div>
        <div class="kpi-card green">
          <div class="kpi-label">G15–G40 ပျမ်းမျှ အမြတ် / m³</div>
          <div class="kpi-value">${U.fmt(avgProfit)} <small style="font-size:12px;font-weight:500;">MMK</small></div>
          <div class="kpi-sub">Net Margin: <strong>${U.fmtPct(avgMargin)}</strong> • Dep: ${U.fmt(op.depPerM3)}/m³</div>
        </div>
        <div class="kpi-card amber">
          <div class="kpi-label">Booked Orders (${ordCalcs.length}) / Pending</div>
          <div class="kpi-value">${U.fmt(totalRev)} <small style="font-size:12px;font-weight:500;">MMK</small></div>
          <div class="kpi-sub">Pending Deliver: <strong>${U.fmt(pendingM3, 1)} m³</strong></div>
        </div>
        <div class="kpi-card red">
          <div class="kpi-label">A/R ကြွေးကျန် / Recorded Expenses</div>
          <div class="kpi-value">${U.fmt(totalAR)} <small style="font-size:12px;font-weight:500;">MMK</small></div>
          <div class="kpi-sub">Dec Expenses: <strong>${U.fmt(op.expSum.grandTotal)}</strong> MMK</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Total Cost vs Calc Price (+15%) vs Sept Price (MMK/m³)</div></div>
          <div class="card-body"><div class="chart-box"><canvas id="chartPriceComp"></canvas></div></div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Recorded Expenses by Asset / Cost Center (MMK)</div></div>
          <div class="card-body"><div class="chart-box"><canvas id="chartExpAssets"></canvas></div></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Live Concrete Grade Pricing & Profitability (@ ${U.fmt(op.vol)} m³/mo, Wastage ${U.fmtPct(settings.wastagePct * 100)})</div>
          <button class="btn btn-sm" id="btnExportPricing">⬇ CSV Export</button>
        </div>
        <div class="card-body flush">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Grade</th><th class="num">Raw Mat</th><th class="num">Wastage</th>
                  <th class="num">OH + TR + Res</th><th class="num">Total Cost</th>
                  <th class="num">Calc (+15%)</th><th class="num">Selling Price</th>
                  <th class="num">Net Profit</th><th class="num">Margin %</th><th class="num">Break-Even</th>
                </tr>
              </thead>
              <tbody>
                ${pricing.map((p) => `
                  <tr>
                    <td><strong>${U.esc(p.grade)}</strong></td>
                    <td class="num">${U.fmt(p.rawCost)}</td>
                    <td class="num">${U.fmt(p.wastage)}</td>
                    <td class="num">${U.fmt(op.totalNonMatM3)}</td>
                    <td class="num"><strong>${U.fmt(p.totalCost)}</strong></td>
                    <td class="num">${U.fmt(p.calcPrice)}</td>
                    <td class="num">${p.hasMarketPrice ? U.fmt(p.sellingPrice) : '<span class="badge badge-neutral">Calc</span>'}</td>
                    <td class="num"><strong>${U.fmt(p.netProfit)}</strong></td>
                    <td class="num"><span class="badge ${p.marginPct >= 15 ? 'badge-ok' : (p.marginPct >= 10 ? 'badge-warn' : 'badge-danger')}">${U.fmtPct(p.marginPct)}</span></td>
                    <td class="num">${p.breakEvenM3 ? U.fmt(p.breakEvenM3, 1) + ' m³' : 'Unreachable'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    window.ERPCharts.renderBarChart(document.getElementById('chartPriceComp'), {
      labels: pricing.map((p) => p.grade),
      datasets: [
        { label: 'Total Cost', color: '#64748b', data: pricing.map((p) => p.totalCost) },
        { label: 'Calc (+15%)', color: '#1f618d', data: pricing.map((p) => p.calcPrice) },
        { label: 'Selling Price', color: '#10b981', data: pricing.map((p) => p.sellingPrice) }
      ],
      formatVal: (v) => U.fmt(v) + ' MMK/m³'
    });

    window.ERPCharts.renderHBarChart(document.getElementById('chartExpAssets'), {
      items: expAssets,
      formatVal: (v) => U.fmt(v) + ' MMK'
    });

    document.getElementById('btnExportPricing').addEventListener('click', () => {
      U.downloadCSV('concrete_pricing.csv',
        ['Grade', 'RawCost', 'Wastage', 'NonMat', 'TotalCost', 'Calc15Pct', 'SellingPrice', 'NetProfit', 'MarginPct', 'BreakEvenM3'],
        pricing.map((p) => [p.grade, Math.round(p.rawCost), Math.round(p.wastage), Math.round(op.totalNonMatM3), Math.round(p.totalCost), Math.round(p.calcPrice), Math.round(p.sellingPrice), Math.round(p.netProfit), p.marginPct.toFixed(1), p.breakEvenM3 ? p.breakEvenM3.toFixed(1) : ''])
      );
    });
  }

  function render(container) {
    const S = window.ERPStore;
    const U = window.ERPUtils;
    const settings = S.get('settings');
    if (!sim) {
      sim = {
        volume: settings.monthlyVolumeM3,
        diesel: settings.dieselPricePerL,
        includeDep: settings.includeDepreciation,
        includeMajor: settings.includeMajorOverhaul,
        includeHauling: settings.includeMaterialHauling
      };
    }

    container.innerHTML = `
      <div class="controls-bar">
        <div class="ctrl-item">
          <div class="ctrl-label"><span>လစဉ် ထုတ်လုပ်မှု (Volume)</span><strong id="lblSimVol">${U.fmt(sim.volume)} m³</strong></div>
          <input type="range" id="simVol" min="300" max="3000" step="50" value="${sim.volume}" />
        </div>
        <div class="ctrl-item">
          <div class="ctrl-label"><span>ဒီဇယ်ပေါက်ဈေး (Diesel)</span><strong id="lblSimDiesel">${U.fmt(sim.diesel)} MMK/L</strong></div>
          <input type="range" id="simDiesel" min="2000" max="4500" step="100" value="${sim.diesel}" />
        </div>
        <div class="toggle-row">
          <label class="toggle-chip"><input type="checkbox" id="simDep" ${sim.includeDep ? 'checked' : ''} /> Asset Dep (<span id="lblSimDep">-</span>)</label>
          <label class="toggle-chip"><input type="checkbox" id="simMajor" ${sim.includeMajor ? 'checked' : ''} /> Dec 42L Major Repair</label>
          <label class="toggle-chip"><input type="checkbox" id="simHaul" ${sim.includeHauling ? 'checked' : ''} /> Hino/Nissan Dep</label>
          <button class="btn btn-sm" id="simReset">↺ Reset</button>
        </div>
      </div>
      <div id="dashDynamic"></div>
    `;

    updateDynamic(container);

    document.getElementById('simVol').addEventListener('input', (e) => { sim.volume = Number(e.target.value); updateDynamic(container); });
    document.getElementById('simDiesel').addEventListener('input', (e) => { sim.diesel = Number(e.target.value); updateDynamic(container); });
    document.getElementById('simDep').addEventListener('change', (e) => { sim.includeDep = e.target.checked; updateDynamic(container); });
    document.getElementById('simMajor').addEventListener('change', (e) => { sim.includeMajor = e.target.checked; updateDynamic(container); });
    document.getElementById('simHaul').addEventListener('change', (e) => { sim.includeHauling = e.target.checked; updateDynamic(container); });
    document.getElementById('simReset').addEventListener('click', () => { sim = null; render(container); });
  }

  return { render };
})();
