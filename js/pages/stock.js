window.ERPPage_stock = (function () {
  const whatIf = {};
  let activeTab = 'capacity';

  function openMovementModal(presetMatId, onSaved) {
    const U = window.ERPUtils, S = window.ERPStore;
    const stocks = S.get('stocks') || [];
    const mats = S.get('materials') || [];
    const movs = S.get('stock_movements') || [];
    const matMap = window.ERPCalc.mapBy(mats, 'id');
    const sel = presetMatId || (stocks[0] && stocks[0].id) || 'CEM';

    const bodyHtml = `
      <div class="form-grid">
        <div class="form-field"><label>Date</label><input class="input" type="date" id="mDate" value="${U.todayISO()}" /></div>
        <div class="form-field"><label>Movement Type</label><select class="input" id="mType"><option value="IN">IN (ဝယ်ယူအဝင်)</option><option value="OUT">OUT (သုံးစွဲအထွက်)</option><option value="ADJUST">ADJUST (+/- ညှိ)</option></select></div>
        <div class="form-field"><label>Material</label><select class="input" id="mMat">${stocks.map((s) => `<option value="${U.esc(s.id)}" ${s.id === sel ? 'selected' : ''}>${U.esc(s.name)} (${U.esc(s.unit)})</option>`).join('')}</select></div>
        <div class="form-field"><label>Qty (Stock Unit)</label><input class="input" type="number" step="0.01" id="mQty" value="0" /></div>
        <div class="form-field"><label>Supplier / Source</label><input class="input" id="mSup" placeholder="Supplier name" /></div>
        <div class="form-field"><label>Truck Plate / Ref No.</label><input class="input" id="mTruck" placeholder="e.g. YGN 2K-1234" /></div>
        <div class="form-field"><label>Weighbridge Weight (kg, optional)</label><input class="input" type="number" step="10" id="mKg" placeholder="e.g. 13500" /></div>
        <div class="form-field"><label>Measured Sud (ကျင်း, optional)</label><input class="input" type="number" step="0.1" id="mSud" placeholder="e.g. 3.0" /></div>
        <div class="form-field full"><div class="notice notice-info" id="densityPreview" style="margin:2px 0">Weighbridge kg နှင့် Sud ထည့်လိုက်လျှင် အမှန်တကယ် kg/Sud အလေးချိန်ကို တွက်စစ်ပေးပါမည်။</div></div>
        <div class="form-field"><label>Voucher / DO Ref</label><input class="input" id="mRef" placeholder="INV / WB-001" /></div>
        <div class="form-field"><label>CCTV Camera / Time</label><input class="input" id="mCctv" placeholder="CAM-01 Gate | 10:15" /></div>
        <div class="form-field full"><label>Note</label><input class="input" id="mNote" /></div>
      </div>
    `;
    U.openModal({
      title: 'Record Stock Movement & Weighbridge Check',
      bodyHtml,
      footerHtml: `<button class="btn" id="modalCancelBtn">Cancel</button><button class="btn btn-primary" id="btnSaveMov">Post Ledger Entry</button>`,
      onMount(close) {
        const calcDensity = () => {
          const mid = document.getElementById('mMat').value;
          const kg = U.numVal(document.getElementById('mKg').value, 0);
          const sud = U.numVal(document.getElementById('mSud').value, 0);
          const box = document.getElementById('densityPreview');
          if (kg > 0 && sud > 0) {
            const implied = kg / sud;
            const std = (matMap[mid] && matMap[mid].conversion) || 0;
            const diff = std > 0 && (mid === 'SAND' || mid === 'AGG20') ? ((implied - std) / std) * 100 : null;
            box.innerHTML = `Implied Density: <strong>${U.fmt(implied)} kg/Sud</strong>` +
              (diff !== null ? ` (vs Standard ${U.fmt(std)} kg/Sud → <strong style="color:${diff < -5 ? '#b91c1c' : '#15803d'}">${diff >= 0 ? '+' : ''}${diff.toFixed(1)}%</strong>)` : '');
          }
        };
        ['mMat', 'mKg', 'mSud'].forEach((id) => document.getElementById(id).addEventListener('input', calcDensity));
        document.getElementById('btnSaveMov').addEventListener('click', async () => {
          const mid = document.getElementById('mMat').value;
          const stk = stocks.find((s) => s.id === mid);
          const qty = U.numVal(document.getElementById('mQty').value, 0);
          if (!qty) { U.toast('Qty ထည့်ပါ။', 'err'); return; }
          const rec = {
            id: U.uid('SM-', movs.map((x) => x.id)),
            moveDate: document.getElementById('mDate').value,
            materialId: mid,
            moveType: document.getElementById('mType').value,
            qty, unit: stk ? stk.unit : '',
            supplier: document.getElementById('mSup').value.trim(),
            truckPlate: document.getElementById('mTruck').value.trim(),
            weighbridgeKg: U.numVal(document.getElementById('mKg').value, 0) || null,
            measuredSud: U.numVal(document.getElementById('mSud').value, 0) || null,
            refNo: document.getElementById('mRef').value.trim(),
            cctvRef: document.getElementById('mCctv').value.trim(),
            note: document.getElementById('mNote').value.trim()
          };
          try {
            await S.insertRecord('stock_movements', rec);
            close(); U.toast('Stock movement posted & balance updated!', 'ok'); onSaved();
          } catch (err) { U.toast(err.message, 'err'); }
        });
      }
    });
  }

  function render(container) {
    const U = window.ERPUtils, S = window.ERPStore, C = window.ERPCalc;
    const settings = S.get('settings');
    const thresh = Number(settings.stockAlertThresholdM3 || 20);
    const calc = C.getStockCapacities(S.get('stocks'), S.get('mix_design'), S.get('materials'), S.get('deliveries'), S.get('orders'), whatIf);
    const movs = S.get('stock_movements') || [];
    const matMap = C.mapBy(S.get('materials') || [], 'id');

    let tabBody = '';
    if (activeTab === 'capacity') {
      tabBody = `
        <div class="card">
          <div class="card-header">
            <div class="card-title">လက်ရှိကုန်ကြမ်းလက်ကျန် & Pending + What-If နှုတ်ပြီး လက်ကျန်</div>
            <div class="toolbar">
              <button class="btn btn-sm" id="btnClearWhatIf">Clear What-If</button>
              <button class="btn btn-primary btn-sm" id="btnAddMov">+ Stock In / Ledger</button>
            </div>
          </div>
          <div class="card-body flush"><div class="table-wrap"><table>
            <thead><tr><th>Material</th><th class="num">Current Stock</th><th class="num">Pending + What-If Used</th><th class="num">Remaining</th><th class="ctr">Unit</th><th class="ctr">Action</th></tr></thead>
            <tbody>${calc.stockRows.map((s) => `
              <tr>
                <td><strong>${U.esc(s.name)}</strong></td>
                <td class="num">${U.fmt(s.balance, 2)}</td>
                <td class="num">${U.fmt(s.used, 2)}</td>
                <td class="num"><strong style="${s.remaining < 0 ? 'color:#b91c1c' : 'color:#15803d'}">${U.fmt(s.remaining, 2)}</strong></td>
                <td class="ctr">${U.esc(s.unit)}</td>
                <td class="ctr"><button class="btn btn-sm btn-primary" data-stk="${U.esc(s.id)}">+ In/Out</button></td>
              </tr>`).join('')}
            </tbody>
          </table></div></div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Grade အလိုက် ထုတ်လုပ်နိုင်မှု (True <code>mix_design</code> • Alert: ${thresh} m³)</div></div>
          <div class="card-body flush"><div class="table-wrap"><table>
            <thead><tr><th>Grade</th><th class="num">Cem (T)</th><th class="num">Sand (Sud)</th><th class="num">Agg (Sud)</th><th>Chem (L)</th><th class="num">Max Cap</th><th class="num">Pending</th><th class="num">What-If</th><th class="num">Rem Cap</th><th>Limiter</th></tr></thead>
            <tbody>${calc.gradeRows.map((g) => `
              <tr>
                <td><strong>${U.esc(g.grade)}</strong></td>
                <td class="num">${g.cementTon.toFixed(3)}</td><td class="num">${g.sandSud.toFixed(3)}</td><td class="num">${g.aggSud.toFixed(3)}</td>
                <td>${U.esc(g.chemicalType)} (${g.admixtureL.toFixed(2)})</td>
                <td class="num">${U.fmt(g.maxCap, 2)}</td>
                <td class="num" style="background:#fffbeb;color:#b45309;font-weight:700">${U.fmt(g.pending, 1)}</td>
                <td class="num"><input class="input" type="number" step="1" min="0" style="width:74px;text-align:right;background:#eff6ff" data-wi="${U.esc(g.grade)}" value="${whatIf[g.grade] || ''}" placeholder="0" /></td>
                <td class="num"><span class="badge ${g.remCap < thresh ? 'badge-danger' : 'badge-ok'}">${U.fmt(g.remCap, 2)} m³</span></td>
                <td>${U.esc(g.limiter)}</td>
              </tr>`).join('')}
            </tbody>
          </table></div></div>
        </div>`;
    } else {
      tabBody = `
        <div class="card">
          <div class="card-header">
            <div class="card-title">Stock Movement Ledger & Weighbridge Density Check (Append-Only Audit Trail)</div>
            <button class="btn btn-primary btn-sm" id="btnAddMov">+ New Stock In / Out</button>
          </div>
          <div class="card-body flush"><div class="table-wrap"><table>
            <thead><tr><th>Date</th><th>Material</th><th class="ctr">Type</th><th class="num">Qty</th><th>Supplier / Truck</th><th class="num">Weighbridge kg / Sud</th><th class="num">Implied kg/Sud</th><th>Ref / CCTV</th></tr></thead>
            <tbody>${movs.map((m) => {
              const std = (matMap[m.materialId] && matMap[m.materialId].conversion) || 0;
              const imp = m.weighbridgeKg && m.measuredSud > 0 ? m.weighbridgeKg / m.measuredSud : null;
              const low = imp && (m.materialId === 'SAND' || m.materialId === 'AGG20') && imp < std * 0.95;
              return `<tr>
                <td style="white-space:nowrap">${U.esc(m.moveDate)}</td>
                <td><strong>${U.esc(m.materialId)}</strong></td>
                <td class="ctr"><span class="badge ${m.moveType === 'IN' ? 'badge-ok' : m.moveType === 'OUT' ? 'badge-warn' : 'badge-info'}">${U.esc(m.moveType)}</span></td>
                <td class="num"><strong>${m.moveType === 'OUT' ? '-' : '+'}${U.fmt(m.qty, 2)}</strong> ${U.esc(m.unit)}</td>
                <td>${U.esc(m.supplier || '-')}<div style="font-size:11px;color:#64748b">${U.esc(m.truckPlate || '')}</div></td>
                <td class="num">${m.weighbridgeKg ? U.fmt(m.weighbridgeKg) + ' kg / ' + m.measuredSud : '-'}</td>
                <td class="num">${imp ? `<span class="badge ${low ? 'badge-danger' : 'badge-ok'}">${U.fmt(imp)} kg/Sud</span>` : '-'}</td>
                <td style="font-size:11.5px">${U.esc(m.refNo || '')}${m.cctvRef ? `<div style="color:#1f618d">📹 ${U.esc(m.cctvRef)}</div>` : ''}</td>
              </tr>`;
            }).join('')}</tbody>
          </table></div></div>
        </div>`;
    }

    container.innerHTML = `
      <div class="tabs">
        <button class="tab-btn ${activeTab === 'capacity' ? 'active' : ''}" data-t="capacity">Live Capacity & What-If</button>
        <button class="tab-btn ${activeTab === 'ledger' ? 'active' : ''}" data-t="ledger">Weighbridge & Stock Ledger (${movs.length})</button>
      </div>
      ${tabBody}
    `;

    container.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { activeTab = b.dataset.t; render(container); }));
    const addBtn = document.getElementById('btnAddMov');
    if (addBtn) addBtn.addEventListener('click', () => openMovementModal(null, () => render(container)));
    container.querySelectorAll('[data-stk]').forEach((b) => b.addEventListener('click', () => openMovementModal(b.dataset.stk, () => render(container))));
    container.querySelectorAll('[data-wi]').forEach((inp) => inp.addEventListener('input', () => {
      const g = inp.dataset.wi; const v = Number(inp.value);
      if (!v) delete whatIf[g]; else whatIf[g] = v;
      render(container);
      const el = container.querySelector(`[data-wi="${g}"]`); if (el) el.focus();
    }));
    const cw = document.getElementById('btnClearWhatIf');
    if (cw) cw.addEventListener('click', () => { Object.keys(whatIf).forEach((k) => delete whatIf[k]); render(container); });
  }
  return { render };
})();
