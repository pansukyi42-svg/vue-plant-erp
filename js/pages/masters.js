window.ERPPage_masters = (function () {
  let activeTab = 'mix';

  function renderMix(S, U, C) {
    const mats = S.get('materials');
    const mix = S.get('mix_design');
    return `<div class="card"><div class="card-header"><div class="card-title">Mix Design Master (Single Source of Truth — Stock & Price Shared)</div></div>
      <div class="card-body flush"><div class="table-wrap"><table>
        <thead><tr><th>Grade</th><th class="num">Cement (kg)</th><th class="num">Sand (kg)</th><th class="num">Agg 20mm (kg)</th><th class="num">Water (L)</th><th class="num">Admix (L)</th><th>Chem Type</th><th class="num">Sept Price (MMK)</th><th class="num">Raw Cost</th></tr></thead>
        <tbody>${mix.map((m, i) => {
          const met = C.getMixMetrics(m, mats);
          return `<tr>
            <td><strong>${U.esc(m.grade)}</strong></td>
            <td class="num"><input class="input" style="width:68px;text-align:right" type="number" data-mx="${i}:cementKg" value="${m.cementKg}" /></td>
            <td class="num"><input class="input" style="width:68px;text-align:right" type="number" data-mx="${i}:sandKg" value="${m.sandKg}" /></td>
            <td class="num"><input class="input" style="width:68px;text-align:right" type="number" data-mx="${i}:aggKg" value="${m.aggKg}" /></td>
            <td class="num"><input class="input" style="width:62px;text-align:right" type="number" data-mx="${i}:waterL" value="${m.waterL}" /></td>
            <td class="num"><input class="input" style="width:62px;text-align:right" type="number" step="0.1" data-mx="${i}:admixtureL" value="${m.admixtureL}" /></td>
            <td><select class="input" data-mxs="${i}:chemicalType"><option ${m.chemicalType === 'Sika 100' ? 'selected' : ''}>Sika 100</option><option ${m.chemicalType === 'Sika 228' ? 'selected' : ''}>Sika 228</option></select></td>
            <td class="num"><input class="input" style="width:98px;text-align:right" type="number" step="5000" data-mx="${i}:septSellingPrice" value="${m.septSellingPrice}" /></td>
            <td class="num"><strong>${U.fmt(met.rawCost)}</strong></td>
          </tr>`;
        }).join('')}</tbody>
      </table></div></div></div>`;
  }

  function renderMaterials(S, U, C) {
    const mats = S.get('materials');
    return `<div class="card"><div class="card-header"><div class="card-title">Material Rates (Sika 100 & Sika 228 Split)</div></div>
      <div class="card-body flush"><div class="table-wrap"><table>
        <thead><tr><th>Code</th><th>Material Name</th><th>Purchase Unit</th><th class="num">Market Price (MMK)</th><th class="num">Conversion (kg/L)</th><th class="num">Unit Price</th><th>Note</th></tr></thead>
        <tbody>${mats.map((m, i) => `<tr>
          <td><strong>${U.esc(m.id)}</strong></td><td>${U.esc(m.name)}</td><td>${U.esc(m.unit)}</td>
          <td class="num"><input class="input" style="width:110px;text-align:right" type="number" step="500" data-mt="${i}:marketPrice" value="${m.marketPrice}" /></td>
          <td class="num"><input class="input" style="width:86px;text-align:right" type="number" data-mt="${i}:conversion" value="${m.conversion}" /></td>
          <td class="num"><strong>${U.fmt(C.getMaterialUnitPrice(m), 2)}</strong></td>
          <td style="font-size:11.5px;color:#64748b">${U.esc(m.note)}</td>
        </tr>`).join('')}</tbody>
      </table></div></div></div>`;
  }

  function renderAssets(S, U, C) {
    const assets = S.get('assets');
    let totVal = 0, totMo = 0;
    return `<div class="card"><div class="card-header"><div class="card-title">Asset Register & Straight-Line Depreciation (15 Brochure Items)</div></div>
      <div class="card-body flush"><div class="table-wrap"><table>
        <thead><tr><th>#</th><th>Asset Name</th><th class="num">Qty</th><th class="num">Used Price (Unit)</th><th class="num">Total Value</th><th class="num">Salv%</th><th class="num">Life (Yr)</th><th class="num">Monthly Dep</th><th>Cost Center</th><th class="ctr">Include</th></tr></thead>
        <tbody>${assets.map((a, i) => {
          const d = C.getAssetDep(a); totVal += d.totalValue; totMo += d.monthlyDep;
          return `<tr>
            <td>${a.id}</td><td>${U.esc(a.name)}</td><td class="num">${a.qty}</td>
            <td class="num"><input class="input" style="width:120px;text-align:right" type="number" step="1000000" data-as="${i}:usedPrice" value="${a.usedPrice}" /></td>
            <td class="num">${U.fmt(d.totalValue)}</td>
            <td class="num">${U.fmtPct(a.salvagePct * 100, 0)}</td>
            <td class="num"><input class="input" style="width:52px;text-align:right" type="number" data-as="${i}:usefulLifeYrs" value="${a.usefulLifeYrs}" /></td>
            <td class="num"><strong>${U.fmt(d.monthlyDep)}</strong></td>
            <td>${U.esc(a.costCenter)}</td>
            <td class="ctr"><select class="input" data-ass="${i}:include"><option ${a.include === 'Yes' ? 'selected' : ''}>Yes</option><option ${a.include === 'No' ? 'selected' : ''}>No</option><option ${a.include === 'Pump Only' ? 'selected' : ''}>Pump Only</option></select></td>
          </tr>`;
        }).join('')}</tbody>
        <tfoot><tr><td colspan="4">GRAND TOTAL (All Listed Assets)</td><td class="num">${U.fmt(totVal)}</td><td colspan="2"></td><td class="num">${U.fmt(totMo)}</td><td colspan="2"></td></tr></tfoot>
      </table></div></div></div>`;
  }

  function renderClients(S, U, C) {
    const clients = S.get('clients');
    const orders = S.get('orders');
    const ctx = {
      mixPricing: C.getGradePricing(S.get('mix_design'), S.get('materials'), S.get('settings'), C.getOperatingModel(S.get('settings'), S.get('assets'), S.get('expenses'))),
      zones: S.get('delivery_zones'), paymentRules: S.get('payment_rules'), settings: S.get('settings'),
      opModel: C.getOperatingModel(S.get('settings'), S.get('assets'), S.get('expenses')),
      clients, deliveries: S.get('deliveries'), payments: S.get('payments')
    };
    const ordCalcs = orders.map((o) => C.computeOrderFinancials(o, ctx));

    return `<div class="card"><div class="card-header"><div class="card-title">Clients Master & Live A/R Balance</div><button class="btn btn-primary btn-sm" id="btnAddClient">+ Add Client</button></div>
      <div class="card-body flush"><div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Client Name</th><th>Phone</th><th>Address</th><th class="num">Credit Limit</th><th class="num">Ordered (m³)</th><th class="num">Total Billed</th><th class="num">A/R Balance</th></tr></thead>
        <tbody>${clients.map((c) => {
          const mine = ordCalcs.filter((x) => x.order.clientId === c.id);
          const m3 = mine.reduce((a, b) => a + b.qty, 0);
          const bill = mine.reduce((a, b) => a + b.totalAmount, 0);
          const bal = mine.reduce((a, b) => a + b.balance, 0);
          return `<tr><td><strong>${U.esc(c.id)}</strong></td><td>${U.esc(c.name)}</td><td>${U.esc(c.phone)}</td><td>${U.esc(c.address)}</td>
            <td class="num">${U.fmt(c.creditLimit)}</td><td class="num">${U.fmt(m3, 1)}</td><td class="num">${U.fmt(bill)}</td>
            <td class="num"><strong style="${bal > c.creditLimit ? 'color:#b91c1c' : ''}">${U.fmt(bal)}</strong></td></tr>`;
        }).join('')}</tbody>
      </table></div></div></div>`;
  }

  function renderTables(S, U) {
    const tables = window.ERPConfig.ALL_TABLES;
    return `<div class="card"><div class="card-header"><div class="card-title">Separated JSON Data Tables (Lazy-Loaded & Independent Storage)</div></div>
      <div class="card-body flush"><div class="table-wrap"><table>
        <thead><tr><th>Table File (<code>data/*.json</code>)</th><th class="ctr">Rows</th><th class="ctr">Source</th><th class="num">Size (Bytes)</th><th class="ctr">Actions</th></tr></thead>
        <tbody>${tables.map((t) => {
          const m = S.getTableMeta(t);
          return `<tr><td><strong>data/${U.esc(t)}.json</strong></td><td class="ctr">${m.count}</td>
            <td class="ctr"><span class="badge ${m.source === 'local' ? 'badge-warn' : 'badge-ok'}">${m.source === 'local' ? 'Local Edited' : 'Original JSON'}</span></td>
            <td class="num">${U.fmt(m.bytes)}</td>
            <td class="ctr" style="white-space:nowrap">
              <button class="btn btn-sm" data-expj="${U.esc(t)}">⬇ JSON</button>
              <button class="btn btn-sm" data-rstj="${U.esc(t)}">↺ Reset</button>
            </td></tr>`;
        }).join('')}</tbody>
      </table></div></div></div>`;
  }

  function renderAudit(S, U) {
    const logs = S.get('audit_log') || [];
    return `<div class="card"><div class="card-header"><div class="card-title">Audit Log (Change History)</div></div>
      <div class="card-body flush"><div class="table-wrap"><table>
        <thead><tr><th>Time</th><th>Role</th><th>Action</th><th>Table</th><th>Detail</th></tr></thead>
        <tbody>${logs.map((l) => `<tr><td style="white-space:nowrap">${U.esc(l.timestamp)}</td><td>${U.esc(l.role)}</td><td><span class="badge badge-info">${U.esc(l.action)}</span></td><td>${U.esc(l.table)}</td><td>${U.esc(l.detail)}</td></tr>`).join('')}</tbody>
      </table></div></div></div>`;
  }

  function renderZones(S, U, C) {
    const s = S.get('settings');
    const op = C.getOperatingModel(s, S.get('assets'), S.get('expenses'));
    const zones = S.get('delivery_zones');
    return `
      <div class="grid-even">
        <div class="card"><div class="card-header"><div class="card-title">Delivery Distance Zones</div></div>
          <div class="card-body flush"><div class="table-wrap"><table>
            <thead><tr><th>Zone</th><th class="num">Extra Diesel (L)</th><th class="num">Surcharge/m³</th><th>Note</th></tr></thead>
            <tbody>${zones.map((z) => `<tr><td><strong>${U.esc(z.name)}</strong></td><td class="num">${z.extraDieselL}</td><td class="num">+${U.fmt((z.extraDieselL * op.diesel) / z.truckCapacityM3)}</td><td style="font-size:11.5px;color:#64748b">${U.esc(z.note)}</td></tr>`).join('')}</tbody>
          </table></div></div>
        </div>
        <div class="card"><div class="card-header"><div class="card-title">Operating & Pump Settings (Key Values)</div></div>
          <div class="card-body"><div class="form-grid">
            <div class="form-field"><label>Plant Payroll (MMK/mo)</label><input class="input" type="number" step="100000" data-st="plantPayroll" value="${s.plantPayroll}" /></div>
            <div class="form-field"><label>Mixer Payroll (MMK/mo)</label><input class="input" type="number" step="100000" data-st="mixerPayroll" value="${s.mixerPayroll}" /></div>
            <div class="form-field"><label>Wastage %</label><input class="input" type="number" step="0.5" data-stp="wastagePct" value="${(s.wastagePct * 100).toFixed(1)}" /></div>
            <div class="form-field"><label>Target Markup %</label><input class="input" type="number" step="1" data-stp="targetMarkupPct" value="${(s.targetMarkupPct * 100).toFixed(1)}" /></div>
            <div class="form-field"><label>Pump Rate (+20%)</label><input class="input" readonly value="${U.fmt(op.pumpSellM3)} MMK/m³" style="background:#f1f5f9;font-weight:700" /></div>
            <div class="form-field"><label>Pump Min Charge (30m³)</label><input class="input" readonly value="${U.fmt(op.pumpMinCharge)} MMK" style="background:#f1f5f9;font-weight:700" /></div>
          </div></div>
        </div>
      </div>`;
  }

  function render(container) {
    const S = window.ERPStore, U = window.ERPUtils, C = window.ERPCalc;
    let body = '';
    if (activeTab === 'mix') body = renderMix(S, U, C);
    else if (activeTab === 'materials') body = renderMaterials(S, U, C);
    else if (activeTab === 'assets') body = renderAssets(S, U, C);
    else if (activeTab === 'clients') body = renderClients(S, U, C);
    else if (activeTab === 'zones') body = renderZones(S, U, C);
    else if (activeTab === 'tables') body = renderTables(S, U);
    else body = renderAudit(S, U);

    container.innerHTML = `
      <div class="tabs">
        <button class="tab-btn ${activeTab === 'mix' ? 'active' : ''}" data-t="mix">Mix Design</button>
        <button class="tab-btn ${activeTab === 'materials' ? 'active' : ''}" data-t="materials">Material Rates</button>
        <button class="tab-btn ${activeTab === 'assets' ? 'active' : ''}" data-t="assets">Assets & Dep</button>
        <button class="tab-btn ${activeTab === 'clients' ? 'active' : ''}" data-t="clients">Clients</button>
        <button class="tab-btn ${activeTab === 'zones' ? 'active' : ''}" data-t="zones">Zones & Pump</button>
        <button class="tab-btn ${activeTab === 'tables' ? 'active' : ''}" data-t="tables">Data Files (15)</button>
        <button class="tab-btn ${activeTab === 'audit' ? 'active' : ''}" data-t="audit">Audit Log</button>
      </div>
      ${body}
    `;

    container.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { activeTab = b.dataset.t; render(container); }));

    container.querySelectorAll('[data-mx]').forEach((inp) => inp.addEventListener('change', () => {
      const [i, k] = inp.dataset.mx.split(':');
      const arr = [...S.get('mix_design')]; arr[i] = { ...arr[i], [k]: U.numVal(inp.value, 0) };
      S.set('mix_design', arr, 'UPDATE', `Mix ${arr[i].grade}.${k} = ${inp.value}`); U.toast('Mix Design updated!', 'ok'); render(container);
    }));
    container.querySelectorAll('[data-mxs]').forEach((sel) => sel.addEventListener('change', () => {
      const [i, k] = sel.dataset.mxs.split(':');
      const arr = [...S.get('mix_design')]; arr[i] = { ...arr[i], [k]: sel.value };
      S.set('mix_design', arr, 'UPDATE', `Mix ${arr[i].grade}.${k} = ${sel.value}`); U.toast('Mix Design updated!', 'ok'); render(container);
    }));
    container.querySelectorAll('[data-mt]').forEach((inp) => inp.addEventListener('change', () => {
      const [i, k] = inp.dataset.mt.split(':');
      const arr = [...S.get('materials')]; arr[i] = { ...arr[i], [k]: U.numVal(inp.value, 0) };
      S.set('materials', arr, 'UPDATE', `Material ${arr[i].id}.${k} = ${inp.value}`); U.toast('Material updated!', 'ok'); render(container);
    }));
    container.querySelectorAll('[data-as]').forEach((inp) => inp.addEventListener('change', () => {
      const [i, k] = inp.dataset.as.split(':');
      const arr = [...S.get('assets')]; arr[i] = { ...arr[i], [k]: U.numVal(inp.value, 0) };
      S.set('assets', arr, 'UPDATE', `Asset #${arr[i].id}.${k} = ${inp.value}`); U.toast('Asset updated!', 'ok'); render(container);
    }));
    container.querySelectorAll('[data-ass]').forEach((sel) => sel.addEventListener('change', () => {
      const [i, k] = sel.dataset.ass.split(':');
      const arr = [...S.get('assets')]; arr[i] = { ...arr[i], [k]: sel.value };
      S.set('assets', arr, 'UPDATE', `Asset #${arr[i].id}.${k} = ${sel.value}`); U.toast('Asset updated!', 'ok'); render(container);
    }));
    container.querySelectorAll('[data-st]').forEach((inp) => inp.addEventListener('change', () => {
      const s = { ...S.get('settings'), [inp.dataset.st]: U.numVal(inp.value, 0) };
      S.set('settings', s, 'UPDATE', `Setting ${inp.dataset.st} = ${inp.value}`); U.toast('Setting saved!', 'ok'); render(container);
    }));
    container.querySelectorAll('[data-stp]').forEach((inp) => inp.addEventListener('change', () => {
      const s = { ...S.get('settings'), [inp.dataset.stp]: U.numVal(inp.value, 0) / 100 };
      S.set('settings', s, 'UPDATE', `Setting ${inp.dataset.stp} = ${inp.value}%`); U.toast('Setting saved!', 'ok'); render(container);
    }));
    container.querySelectorAll('[data-expj]').forEach((b) => b.addEventListener('click', () => {
      const t = b.dataset.expj;
      U.downloadJSON(`${t}.json`, S.get(t));
    }));
    container.querySelectorAll('[data-rstj]').forEach((b) => b.addEventListener('click', async () => {
      const t = b.dataset.rstj;
      if (!confirm(`Reset data/${t}.json to original file?`)) return;
      await S.resetTable(t);
      U.toast(`Reset ${t}.json`, 'ok');
      render(container);
    }));
    const addCliBtn = document.getElementById('btnAddClient');
    if (addCliBtn) addCliBtn.addEventListener('click', () => {
      U.openModal({
        title: 'Add New Client',
        bodyHtml: `<div class="form-grid">
          <div class="form-field full"><label>Client Name</label><input class="input" id="cName" /></div>
          <div class="form-field"><label>Phone</label><input class="input" id="cPh" /></div>
          <div class="form-field"><label>Credit Limit (MMK)</label><input class="input" type="number" step="1000000" id="cLim" value="30000000" /></div>
          <div class="form-field full"><label>Address</label><input class="input" id="cAddr" /></div>
        </div>`,
        footerHtml: `<button class="btn" id="modalCancelBtn">Cancel</button><button class="btn btn-primary" id="btnSaveCli">Add Client</button>`,
        onMount(close) {
          document.getElementById('btnSaveCli').addEventListener('click', () => {
            const name = document.getElementById('cName').value.trim();
            if (!name) { U.toast('Client name required.', 'err'); return; }
            const arr = [...S.get('clients')];
            const id = String(arr.length + 1).padStart(3, '0');
            arr.push({ id, name, phone: document.getElementById('cPh').value.trim(), address: document.getElementById('cAddr').value.trim(), creditLimit: U.numVal(document.getElementById('cLim').value, 0) });
            S.set('clients', arr, 'INSERT', `Added client ${id} - ${name}`);
            close(); U.toast(`Added client ${id}`, 'ok'); render(container);
          });
        }
      });
    });
  }
  return { render };
})();
