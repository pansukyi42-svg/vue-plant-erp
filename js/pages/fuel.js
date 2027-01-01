window.ERPPage_fuel = (function () {
  function openFuelModal(onSaved) {
    const U = window.ERPUtils, S = window.ERPStore, CFG = window.ERPConfig;
    const settings = S.get('settings');
    const arr = S.get('diesel_log') || [];
    const bodyHtml = `
      <div class="form-grid">
        <div class="form-field"><label>Issue Date</label><input class="input" type="date" id="fDate" value="${U.todayISO()}" /></div>
        <div class="form-field"><label>Asset / Truck</label><select class="input" id="fAsset">${CFG.ASSET_REFS.map((a) => `<option>${U.esc(a)}</option>`).join('')}</select></div>
        <div class="form-field"><label>Cost Center</label><select class="input" id="fCC">${CFG.COST_CENTERS.map((c) => `<option>${U.esc(c)}</option>`).join('')}</select></div>
        <div class="form-field"><label>Liters Issued</label><input class="input" type="number" step="0.5" min="0.5" id="fLiters" value="20" /></div>
        <div class="form-field"><label>Diesel Unit Price (MMK/L)</label><input class="input" type="number" step="100" id="fPrice" value="${settings.dieselPricePerL || 3000}" /></div>
        <div class="form-field"><label>Total Cost (Auto)</label><input class="input" id="fTot" readonly style="background:#f1f5f9;font-weight:700" /></div>
        <div class="form-field"><label>Odometer / Hour Meter</label><input class="input" id="fMeter" placeholder="e.g. 1245 hrs / 85,200 km" /></div>
        <div class="form-field"><label>Issued To (Driver / Operator)</label><input class="input" id="fTo" /></div>
        <div class="form-field full"><label>CCTV Ref (CAM-03 Diesel Tank)</label><input class="input" id="fCctv" placeholder="CAM-03 Diesel | 08:30" /></div>
        <div class="form-field full"><label>Note</label><input class="input" id="fNote" /></div>
      </div>
    `;
    U.openModal({
      title: 'Log Diesel / Fuel Issue',
      bodyHtml,
      footerHtml: `<button class="btn" id="modalCancelBtn">Cancel</button><button class="btn btn-primary" id="btnSaveFuel">Save Fuel Issue</button>`,
      onMount(close) {
        const calc = () => {
          const t = U.numVal(document.getElementById('fLiters').value, 0) * U.numVal(document.getElementById('fPrice').value, 0);
          document.getElementById('fTot').value = U.fmt(t) + ' MMK';
        };
        document.getElementById('fLiters').addEventListener('input', calc);
        document.getElementById('fPrice').addEventListener('input', calc);
        calc();
        document.getElementById('btnSaveFuel').addEventListener('click', async () => {
          const liters = U.numVal(document.getElementById('fLiters').value, 0);
          const unitPrice = U.numVal(document.getElementById('fPrice').value, 0);
          if (liters <= 0) { U.toast('Liters ထည့်ပါ။', 'err'); return; }
          const rec = {
            id: U.uid('FUEL-', arr.map((x) => x.id)),
            issueDate: document.getElementById('fDate').value,
            assetRef: document.getElementById('fAsset').value,
            costCenter: document.getElementById('fCC').value,
            liters, unitPrice, totalCost: liters * unitPrice,
            meterReading: document.getElementById('fMeter').value.trim(),
            issuedTo: document.getElementById('fTo').value.trim(),
            cctvRef: document.getElementById('fCctv').value.trim(),
            status: U.isAdmin() ? 'approved' : 'pending',
            note: document.getElementById('fNote').value.trim()
          };
          try {
            await S.insertRecord('diesel_log', rec);
            close(); U.toast('Fuel issue logged!', 'ok'); onSaved();
          } catch (err) { U.toast(err.message, 'err'); }
        });
      }
    });
  }

  function render(container) {
    const U = window.ERPUtils, S = window.ERPStore;
    const rows = S.get('diesel_log') || [];
    const totL = rows.reduce((a, b) => a + Number(b.liters || 0), 0);
    const totCost = rows.reduce((a, b) => a + Number(b.totalCost || (b.liters * b.unitPrice)), 0);
    const isApprover = U.isAdmin();

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card blue"><div class="kpi-label">Total Logged Liters</div><div class="kpi-value">${U.fmt(totL, 1)} L</div></div>
        <div class="kpi-card amber"><div class="kpi-label">Total Fuel Value</div><div class="kpi-value">${U.fmt(totCost)} MMK</div></div>
        <div class="kpi-card green"><div class="kpi-label">Records</div><div class="kpi-value">${rows.length} entries</div></div>
      </div>
      <div class="card">
        <div class="card-header">
          <div class="card-title">Diesel / Fuel Issue Log (Generator, Liugong 856, AG Mixers, Pump)</div>
          <button class="btn btn-primary btn-sm" id="btnAddFuel">+ Log Diesel Issue</button>
        </div>
        <div class="card-body flush"><div class="table-wrap"><table>
          <thead><tr><th>Date</th><th>Asset / Truck</th><th>Cost Center</th><th class="num">Liters</th><th class="num">Rate</th><th class="num">Total (MMK)</th><th>Meter / Operator</th><th>CCTV Ref</th><th class="ctr">Status</th>${isApprover ? '<th class="ctr">Approve</th>' : ''}</tr></thead>
          <tbody>${rows.length ? rows.map((r) => `
            <tr>
              <td>${U.esc(r.issueDate)}</td>
              <td><strong>${U.esc(r.assetRef)}</strong></td>
              <td>${U.esc(r.costCenter)}</td>
              <td class="num">${U.fmt(r.liters, 1)}</td>
              <td class="num">${U.fmt(r.unitPrice)}</td>
              <td class="num"><strong>${U.fmt(r.totalCost || r.liters * r.unitPrice)}</strong></td>
              <td style="font-size:11.5px">${U.esc(r.meterReading || '-')} • ${U.esc(r.issuedTo || '')}</td>
              <td style="font-size:11.5px;color:#1f618d">${r.cctvRef ? '📹 ' + U.esc(r.cctvRef) : '-'}</td>
              <td class="ctr"><span class="badge ${r.status === 'approved' ? 'badge-ok' : r.status === 'rejected' ? 'badge-danger' : 'badge-warn'}">${U.esc(r.status)}</span></td>
              ${isApprover ? `<td class="ctr">${r.status === 'pending' ? `<button class="btn btn-sm btn-success" data-fa="${U.esc(r.id)}">✓</button>` : '-'}</td>` : ''}
            </tr>`).join('') : `<tr><td colspan="10" class="ctr" style="padding:24px;color:#64748b">No fuel issues logged yet. Click <strong>+ Log Diesel Issue</strong> to start tracking Generator, Loader & Mixer fuel.</td></tr>`}
          </tbody>
        </table></div></div>
      </div>
    `;
    document.getElementById('btnAddFuel').addEventListener('click', () => openFuelModal(() => render(container)));
    container.querySelectorAll('[data-fa]').forEach((b) => b.addEventListener('click', async () => {
      try { await S.updateRecord('diesel_log', 'id', b.dataset.fa, { status: 'approved' }); U.toast('Approved!', 'ok'); render(container); } catch (err) { U.toast(err.message, 'err'); }
    }));
  }
  return { render };
})();
