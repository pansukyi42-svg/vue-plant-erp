window.ERPPage_expenses = (function () {
  let qSearch = '', qCat = '', qCC = '', qStatus = 'all';

  function openRejectModal(rec, onDone) {
    const U = window.ERPUtils, S = window.ERPStore;
    U.openModal({
      title: `Reject Expense: ${rec.id}`,
      bodyHtml: `<div class="form-field"><label>ငြင်းပယ်ရသည့် အကြောင်းရင်း (Reject Reason)</label><textarea class="input" id="rejReason" rows="3" placeholder="e.g. ဘောက်ချာမပြည့်စုံပါ / CCTV စစ်ရန်လိုသည်"></textarea></div>`,
      footerHtml: `<button class="btn" id="modalCancelBtn">Cancel</button><button class="btn btn-danger" id="btnConfirmRej">Confirm Reject</button>`,
      onMount(close) {
        document.getElementById('btnConfirmRej').addEventListener('click', async () => {
          const reason = document.getElementById('rejReason').value.trim();
          if (!reason) { U.toast('Reason ထည့်ပေးပါ။', 'err'); return; }
          try {
            await S.updateRecord('expenses', 'id', rec.id, { status: 'rejected', rejectReason: reason });
            close(); U.toast(`Rejected ${rec.id}`, 'ok'); onDone();
          } catch (e) { U.toast(e.message, 'err'); }
        });
      }
    });
  }

  function openExpModal(existing, onSaved) {
    const U = window.ERPUtils, S = window.ERPStore, CFG = window.ERPConfig;
    const isEdit = !!existing;
    const arr = S.get('expenses') || [];
    const e = existing || {
      id: U.uid('EXP-', arr.map((x) => x.id)),
      date: U.todayISO(), description: '', qty: 1, unitPrice: 0, amount: 0,
      remark: '', category: 'Maintenance & Repair', costCenter: 'Mixer / Fleet',
      nature: 'Routine', assetRef: 'AG 9I/4553', status: U.isAdmin() ? 'approved' : 'pending',
      receiptPath: '', cctvRef: '', rejectReason: ''
    };
    const bodyHtml = `
      <div class="form-grid">
        <div class="form-field"><label>Date</label><input class="input" type="date" id="eDate" value="${U.esc(e.date)}" /></div>
        <div class="form-field"><label>Expense Category</label><select class="input" id="eCat">${CFG.EXPENSE_CATEGORIES.map((c) => `<option ${c === e.category ? 'selected' : ''}>${U.esc(c)}</option>`).join('')}</select></div>
        <div class="form-field full"><label>Description</label><input class="input" id="eDesc" value="${U.esc(e.description)}" placeholder="ပစ္စည်း / ပြုပြင်မှု အကြောင်းအရာ" /></div>
        <div class="form-field"><label>Qty</label><input class="input" type="number" step="1" min="1" id="eQty" value="${e.qty}" /></div>
        <div class="form-field"><label>Unit Price (MMK)</label><input class="input" type="number" step="100" id="ePrice" value="${e.unitPrice}" /></div>
        <div class="form-field"><label>Total Amount (Auto: Qty × Price)</label><input class="input" type="number" id="eAmt" value="${e.amount}" style="background:#f1f5f9;font-weight:700" /></div>
        <div class="form-field"><label>Cost Center</label><select class="input" id="eCC">${CFG.COST_CENTERS.map((c) => `<option ${c === e.costCenter ? 'selected' : ''}>${U.esc(c)}</option>`).join('')}</select></div>
        <div class="form-field"><label>Asset / Truck Ref</label><select class="input" id="eAsset">${CFG.ASSET_REFS.map((a) => `<option ${a === e.assetRef ? 'selected' : ''}>${U.esc(a)}</option>`).join('')}</select></div>
        <div class="form-field"><label>Nature</label><select class="input" id="eNat"><option ${e.nature === 'Routine' ? 'selected' : ''}>Routine</option><option ${e.nature === 'Major Overhaul' ? 'selected' : ''}>Major Overhaul</option></select></div>
        <div class="form-field full"><label>CCTV Camera / Timestamp Ref (Optional)</label><input class="input" id="eCctv" value="${U.esc(e.cctvRef || '')}" placeholder="e.g. CAM-01 Gate | 2026-12-29 14:20" /></div>
        <div class="form-field full"><label>ဘောက်ချာဓာတ်ပုံ / PDF (Receipt Upload — max 10 MB)</label><input class="input" type="file" id="eFile" accept="image/jpeg,image/png,image/webp,application/pdf" /></div>
        <div class="form-field full"><label>Remark / Paid By</label><input class="input" id="eRem" value="${U.esc(e.remark || '')}" placeholder="Uncle Aung / K-Pay" /></div>
      </div>
    `;
    const footerHtml = `<button class="btn" id="modalCancelBtn">Cancel</button><button class="btn btn-primary" id="btnSaveExp">${isEdit ? 'Update Expense' : (U.isAdmin() ? 'Save Expense' : 'Submit for Approval')}</button>`;
    U.openModal({
      title: isEdit ? `Edit Expense: ${e.id}` : 'New Expense Entry (Approval Workflow)', bodyHtml, footerHtml,
      onMount(close) {
        const sync = () => {
          const tot = U.numVal(document.getElementById('eQty').value, 0) * U.numVal(document.getElementById('ePrice').value, 0);
          document.getElementById('eAmt').value = Math.round(tot);
        };
        document.getElementById('eQty').addEventListener('input', sync);
        document.getElementById('ePrice').addEventListener('input', sync);
        document.getElementById('btnSaveExp').addEventListener('click', async () => {
          const btn = document.getElementById('btnSaveExp');
          const desc = document.getElementById('eDesc').value.trim();
          const amt = U.numVal(document.getElementById('eAmt').value, 0);
          if (!desc || amt <= 0) { U.toast('Description နှင့် Amount မှန်ကန်စွာ ဖြည့်ပါ။', 'err'); return; }
          btn.disabled = true; btn.textContent = 'Saving...';
          try {
            let receiptPath = e.receiptPath || '';
            const fInput = document.getElementById('eFile');
            if (fInput && fInput.files && fInput.files[0]) {
              receiptPath = await S.uploadReceipt(fInput.files[0]);
            }
            const rec = {
              id: e.id, origNo: e.origNo || arr.length + 1,
              date: document.getElementById('eDate').value, dateBlank: false,
              description: desc,
              qty: U.numVal(document.getElementById('eQty').value, 1),
              unitPrice: U.numVal(document.getElementById('ePrice').value, 0),
              amount: amt,
              remark: document.getElementById('eRem').value.trim(),
              category: document.getElementById('eCat').value,
              costCenter: document.getElementById('eCC').value,
              nature: document.getElementById('eNat').value,
              assetRef: document.getElementById('eAsset').value,
              // Expense clerk submissions always stay pending until Admin/Auditor approves!
              status: U.isAdmin() ? (e.status || 'approved') : 'pending',
              receiptPath,
              cctvRef: document.getElementById('eCctv').value.trim(),
              rejectReason: U.isAdmin() ? (e.rejectReason || '') : ''
            };
            if (isEdit) await S.updateRecord('expenses', 'id', e.id, rec);
            else await S.insertRecord('expenses', rec);
            close(); U.toast(isEdit ? 'Expense updated!' : 'Expense submitted!', 'ok'); onSaved();
          } catch (err) {
            U.toast(err.message || 'Save failed', 'err');
            btn.disabled = false; btn.textContent = isEdit ? 'Update Expense' : 'Submit Expense';
          }
        });
      }
    });
  }

  function render(container) {
    const U = window.ERPUtils, S = window.ERPStore, C = window.ERPCalc, CFG = window.ERPConfig;
    const all = S.get('expenses') || [];
    const sum = C.getExpenseSummary(all);
    const pendingCnt = all.filter((x) => (x.status || 'approved') === 'pending').length;
    const approvedCnt = all.filter((x) => (x.status || 'approved') === 'approved').length;
    const rejectedCnt = all.filter((x) => x.status === 'rejected').length;

    const filtered = all.filter((e) => {
      const st = e.status || 'approved';
      return (qStatus === 'all' || st === qStatus) &&
        (!qCat || e.category === qCat) &&
        (!qCC || e.costCenter === qCC) &&
        (!qSearch || (e.description + ' ' + (e.remark || '') + ' ' + (e.assetRef || '') + ' ' + (e.cctvRef || '')).toLowerCase().includes(qSearch.toLowerCase()));
    });
    const filtTot = filtered.reduce((a, b) => a + Number(b.amount || 0), 0);
    const assetItems = Object.entries(sum.byAsset).sort((a, b) => b[1] - a[1]).slice(0, 7)
      .map(([k, v]) => ({ label: k, value: v, color: k === 'AG 9I/4553' ? '#c0392b' : (k === 'Plant / Site' ? '#15803d' : '#1f618d') }));

    const isApprover = U.isAdmin();

    container.innerHTML = `
      ${!isApprover ? `<div class="notice notice-info">🔒 Expense Clerk Role: အသစ်ထည့်သမျှ စရိတ်များသည် <strong>Pending</strong> အနေဖြင့် သိမ်းဆည်းပြီး Admin / Auditor မှ Approve လုပ်ပြီးမှသာ Official Costing ထဲ ဝင်ပါမည်။</div>` : ''}
      <div class="kpi-grid">
        <div class="kpi-card blue"><div class="kpi-label">Approved Total (${approvedCnt} lines)</div><div class="kpi-value">${U.fmt(sum.grandTotal)} MMK</div></div>
        <div class="kpi-card amber"><div class="kpi-label">Pending Approval (${pendingCnt} lines)</div><div class="kpi-value">${U.fmt(sum.pendingTotal)} MMK</div><div class="kpi-sub">Excluded from official costing until approved</div></div>
        <div class="kpi-card green"><div class="kpi-label">Plant / Site Approved</div><div class="kpi-value">${U.fmt(sum.plantActual)} MMK</div><div class="kpi-sub">${U.fmtPct(sum.plantActual / (sum.grandTotal || 1) * 100)}</div></div>
        <div class="kpi-card red"><div class="kpi-label">Fleet Major Overhaul (≥500k)</div><div class="kpi-value">${U.fmt(sum.fleetMajor)} MMK</div><div class="kpi-sub">${U.fmtPct(sum.fleetMajor / (sum.grandTotal || 1) * 100)}</div></div>
      </div>

      <div class="tabs">
        <button class="tab-btn ${qStatus === 'all' ? 'active' : ''}" data-st="all">All (${all.length})</button>
        <button class="tab-btn ${qStatus === 'pending' ? 'active' : ''}" data-st="pending">Pending (${pendingCnt})</button>
        <button class="tab-btn ${qStatus === 'approved' ? 'active' : ''}" data-st="approved">Approved (${approvedCnt})</button>
        <button class="tab-btn ${qStatus === 'rejected' ? 'active' : ''}" data-st="rejected">Rejected (${rejectedCnt})</button>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Approved Category Summary</div></div>
          <div class="card-body flush"><div class="table-wrap"><table>
            <thead><tr><th>Expense Category</th><th class="num">Total (MMK)</th><th class="num">Share %</th></tr></thead>
            <tbody>${Object.entries(sum.byCat).sort((a, b) => b[1] - a[1]).map(([cat, amt]) => `<tr><td><strong>${U.esc(cat)}</strong></td><td class="num">${U.fmt(amt)}</td><td class="num">${U.fmtPct(amt / (sum.grandTotal || 1) * 100)}</td></tr>`).join('')}</tbody>
          </table></div></div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Top Approved Drivers by Asset</div></div>
          <div class="card-body"><div class="chart-box" style="height:210px"><canvas id="chartExpTop"></canvas></div></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="toolbar">
            <input class="input" id="expSearch" placeholder="Search item / truck / CCTV..." value="${U.esc(qSearch)}" />
            <select class="input" id="expCat"><option value="">All Categories</option>${CFG.EXPENSE_CATEGORIES.map((c) => `<option ${qCat === c ? 'selected' : ''}>${U.esc(c)}</option>`).join('')}</select>
            <select class="input" id="expCC"><option value="">All Cost Centers</option>${CFG.COST_CENTERS.map((c) => `<option ${qCC === c ? 'selected' : ''}>${U.esc(c)}</option>`).join('')}</select>
          </div>
          <div class="toolbar">
            <button class="btn btn-sm" id="btnExpCsv">⬇ CSV</button>
            <button class="btn btn-primary btn-sm" id="btnExpAdd">+ Add Expense</button>
          </div>
        </div>
        <div class="card-body flush"><div class="table-wrap"><table>
          <thead><tr><th>Date</th><th>Description & Evidence</th><th class="num">Amount</th><th>Cost Center</th><th>Asset</th><th class="ctr">Status</th><th class="ctr">Actions</th></tr></thead>
          <tbody>
            ${filtered.map((e) => {
              const st = e.status || 'approved';
              const badgeCls = st === 'approved' ? 'badge-ok' : st === 'rejected' ? 'badge-danger' : 'badge-warn';
              return `<tr>
                <td style="white-space:nowrap">${U.esc(e.date)}${e.dateBlank ? ' <span class="badge badge-warn">Est</span>' : ''}</td>
                <td>
                  ${U.esc(e.description)}
                  <div style="font-size:11px;color:#64748b">${U.esc(e.category)} • ${U.esc(e.remark || '')} ${e.cctvRef ? '• 📹 ' + U.esc(e.cctvRef) : ''}</div>
                  ${e.rejectReason ? `<div style="font-size:11px;color:#b91c1c">Reason: ${U.esc(e.rejectReason)}</div>` : ''}
                  ${e.receiptPath ? `<button class="btn btn-sm" style="margin-top:3px" data-viewrcpt="${U.esc(e.receiptPath)}">📎 View Receipt</button>` : ''}
                </td>
                <td class="num"><strong style="${e.nature === 'Major Overhaul' ? 'color:#b91c1c' : ''}">${U.fmt(e.amount)}</strong></td>
                <td><span class="badge ${e.costCenter === 'Plant' ? 'badge-ok' : 'badge-info'}">${U.esc(e.costCenter)}</span></td>
                <td>${U.esc(e.assetRef)}</td>
                <td class="ctr"><span class="badge ${badgeCls}">${U.esc(st)}</span></td>
                <td class="ctr" style="white-space:nowrap">
                  ${isApprover && st === 'pending' ? `<button class="btn btn-sm btn-success" data-appr="${U.esc(e.id)}">✓</button> <button class="btn btn-sm btn-danger" data-rej="${U.esc(e.id)}">✕</button>` : ''}
                  <button class="btn btn-sm" data-edit="${U.esc(e.id)}">Edit</button>
                  ${isApprover ? `<button class="btn btn-sm btn-danger" data-del="${U.esc(e.id)}">Del</button>` : ''}
                </td>
              </tr>`;
            }).join('')}
          </tbody>
          <tfoot><tr><td colspan="2">FILTERED TOTAL (${filtered.length} lines)</td><td class="num">${U.fmt(filtTot)}</td><td colspan="4"></td></tr></tfoot>
        </table></div></div>
      </div>
    `;

    window.ERPCharts.renderHBarChart(document.getElementById('chartExpTop'), { items: assetItems, formatVal: (v) => U.fmt(v) + ' MMK' });
    container.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => { qStatus = b.dataset.st; render(container); }));
    document.getElementById('expSearch').addEventListener('input', (e) => { qSearch = e.target.value; const pos = e.target.selectionStart; render(container); const el = document.getElementById('expSearch'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} } });
    document.getElementById('expCat').addEventListener('change', (e) => { qCat = e.target.value; render(container); });
    document.getElementById('expCC').addEventListener('change', (e) => { qCC = e.target.value; render(container); });
    document.getElementById('btnExpAdd').addEventListener('click', () => openExpModal(null, () => render(container)));
    document.getElementById('btnExpCsv').addEventListener('click', () => {
      U.downloadCSV('expenses.csv', ['ID', 'Date', 'Description', 'Qty', 'UnitPrice', 'Amount', 'Category', 'CostCenter', 'Nature', 'AssetRef', 'Status', 'CCTVRef', 'Remark'],
        filtered.map((e) => [e.id, e.date, e.description, e.qty, e.unitPrice, e.amount, e.category, e.costCenter, e.nature, e.assetRef, e.status || 'approved', e.cctvRef || '', e.remark || '']));
    });
    container.querySelectorAll('[data-viewrcpt]').forEach((b) => b.addEventListener('click', async () => {
      try {
        const url = await S.getReceiptUrl(b.dataset.viewrcpt);
        const isImg = url.startsWith('data:image') || /\.(jpg|jpeg|png|webp)(\?|$)/i.test(url);
        U.openModal({
          title: 'Receipt Attachment',
          bodyHtml: isImg ? `<img src="${U.esc(url)}" style="max-width:100%;border-radius:6px" />` : `<a class="btn btn-primary" href="${U.esc(url)}" target="_blank" rel="noopener">Open PDF / File</a>`
        });
      } catch (err) { U.toast(err.message, 'err'); }
    }));
    container.querySelectorAll('[data-appr]').forEach((b) => b.addEventListener('click', async () => {
      try {
        await S.updateRecord('expenses', 'id', b.dataset.appr, { status: 'approved', rejectReason: '' });
        U.toast(`Approved ${b.dataset.appr}`, 'ok'); render(container);
      } catch (err) { U.toast(err.message, 'err'); }
    }));
    container.querySelectorAll('[data-rej]').forEach((b) => b.addEventListener('click', () => {
      const rec = all.find((x) => x.id === b.dataset.rej);
      if (rec) openRejectModal(rec, () => render(container));
    }));
    container.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
      const rec = all.find((x) => x.id === b.dataset.edit);
      if (rec) openExpModal(rec, () => render(container));
    }));
    container.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Delete expense line?')) return;
      try { await S.deleteRecord('expenses', 'id', b.dataset.del); render(container); } catch (err) { U.toast(err.message, 'err'); }
    }));
  }
  return { render };
})();
