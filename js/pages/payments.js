window.ERPPage_payments = (function () {
  let activeTab = 'alerts';

  function openPayModal(row, onSaved) {
    const U = window.ERPUtils, S = window.ERPStore;
    const p = row.pay || { id: '', orderNo: row.order.orderNo, firstPaid: 0, secondPaid: 0, lastPayDate: U.todayISO(), methodRef: '', note: '' };
    const bodyHtml = `
      <div class="notice notice-info">
        <strong>${U.esc(row.order.orderNo)}</strong> (${U.esc(row.client.name)}) — Total: <strong>${U.fmt(row.totalAmount)} MMK</strong><br>
        Rule (${U.esc(row.rule.method)}): ${U.esc(row.rule.summary)}
      </div>
      <div class="form-grid">
        <div class="form-field"><label>Upfront / 1st Paid (MMK)</label><input class="input" type="number" step="1000" id="pFirst" value="${p.firstPaid}" /></div>
        <div class="form-field"><label>2nd / Next Paid (MMK)</label><input class="input" type="number" step="1000" id="pSecond" value="${p.secondPaid}" /></div>
        <div class="form-field"><label>Last Payment Date</label><input class="input" type="date" id="pDate" value="${U.esc(p.lastPayDate || U.todayISO())}" /></div>
        <div class="form-field"><label>Method / Ref (K-Pay / Bank)</label><input class="input" id="pRef" value="${U.esc(p.methodRef || '')}" /></div>
        <div class="form-field full"><label>Note</label><input class="input" id="pNote" value="${U.esc(p.note || '')}" /></div>
      </div>
    `;
    const footerHtml = `<button class="btn" id="modalCancelBtn">Cancel</button><button class="btn btn-primary" id="btnSavePay">Save Receipt (Auto-Sync Alerts)</button>`;
    U.openModal({
      title: `Record Payment: ${row.order.orderNo}`, bodyHtml, footerHtml,
      onMount(close) {
        document.getElementById('btnSavePay').addEventListener('click', () => {
          const arr = [...S.get('payments')];
          const upd = {
            id: p.id || U.uid('PAY-', arr.map((x) => x.id)),
            orderNo: row.order.orderNo,
            firstPaid: U.numVal(document.getElementById('pFirst').value, 0),
            secondPaid: U.numVal(document.getElementById('pSecond').value, 0),
            lastPayDate: document.getElementById('pDate').value,
            methodRef: document.getElementById('pRef').value.trim(),
            note: document.getElementById('pNote').value.trim()
          };
          const idx = arr.findIndex((x) => x.orderNo === row.order.orderNo);
          if (idx >= 0) arr[idx] = upd; else arr.push(upd);
          S.set('payments', arr, 'UPDATE', `Payment ${row.order.orderNo}: Total Paid ${U.fmt(upd.firstPaid + upd.secondPaid)} MMK`);
          close();
          U.toast('Payment saved & Alert Dashboard synced!', 'ok');
          onSaved();
        });
      }
    });
  }

  function render(container) {
    const U = window.ERPUtils, S = window.ERPStore, C = window.ERPCalc;
    const settings = S.get('settings');
    const opModel = C.getOperatingModel(settings, S.get('assets'), S.get('expenses'));
    const mixPricing = C.getGradePricing(S.get('mix_design'), S.get('materials'), settings, opModel);
    const rules = S.get('payment_rules');
    const ctx = {
      mixPricing, opModel, settings,
      zones: S.get('delivery_zones'), paymentRules: rules,
      clients: S.get('clients'), deliveries: [], payments: S.get('payments')
    };
    const rows = S.get('orders').map((o) => C.computeOrderFinancials(o, ctx));
    const overdue = rows.filter((r) => r.alertStatus === 'Overdue').length;
    const dueSoon = rows.filter((r) => r.alertStatus === 'Due Soon').length;
    const totBal = rows.reduce((a, b) => a + b.balance, 0);
    const totPaid = rows.reduce((a, b) => a + b.totalPaid, 0);

    let tabHtml = '';
    if (activeTab === 'alerts') {
      tabHtml = `
        <div class="card">
          <div class="card-header"><div class="card-title">Payment Alert & A/R Aging (100% Auto-Synced — Single Entry)</div></div>
          <div class="card-body flush"><div class="table-wrap"><table>
            <thead><tr><th>Ord No.</th><th>Client</th><th>Grade</th><th class="num">Total Amt</th><th class="num">Paid</th><th class="num">Remaining</th><th class="ctr">Next Due</th><th class="ctr">Days</th><th class="ctr">Alert</th><th class="ctr">Action</th></tr></thead>
            <tbody>
              ${rows.map((r) => `
                <tr>
                  <td><strong>${U.esc(r.order.orderNo)}</strong></td>
                  <td>${U.esc(r.client.name)}</td>
                  <td>${U.esc(r.order.grade)}</td>
                  <td class="num">${U.fmt(r.totalAmount)}</td>
                  <td class="num">${U.fmt(r.totalPaid)}</td>
                  <td class="num"><strong>${U.fmt(r.balance)}</strong></td>
                  <td class="ctr">${U.esc(r.nextPayDate)}</td>
                  <td class="ctr">${r.balance <= 1 ? '0' : (r.daysLeft < 0 ? Math.abs(r.daysLeft) + 'd late' : r.daysLeft + 'd left')}</td>
                  <td class="ctr"><span class="badge ${r.alertStatus === 'Cleared' ? 'badge-ok' : r.alertStatus === 'Overdue' ? 'badge-danger' : 'badge-warn'}">${U.esc(r.alertStatus)}</span></td>
                  <td class="ctr"><button class="btn btn-sm btn-primary" data-pay="${U.esc(r.order.orderNo)}">Pay</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table></div></div>
        </div>`;
    } else if (activeTab === 'receipts') {
      tabHtml = `
        <div class="card">
          <div class="card-header"><div class="card-title">Client Payment Receipt Entry (Single Source of Truth)</div></div>
          <div class="card-body flush"><div class="table-wrap"><table>
            <thead><tr><th>Ord No.</th><th>Method</th><th class="num">Upfront</th><th class="num">1st Pay</th><th class="num">2nd Pay</th><th class="num">1st Paid</th><th class="num">2nd Paid</th><th class="num">Balance</th><th class="ctr">Status</th><th class="ctr">Edit</th></tr></thead>
            <tbody>
              ${rows.map((r) => `
                <tr>
                  <td><strong>${U.esc(r.order.orderNo)}</strong></td>
                  <td>${U.esc(r.rule.method)}</td>
                  <td class="num">${U.fmt(r.upfrontAmt)}</td>
                  <td class="num">${U.fmt(r.firstPayAmt)}</td>
                  <td class="num">${U.fmt(r.secondPayAmt)}</td>
                  <td class="num editable-cell">${U.fmt(r.firstPaid)}</td>
                  <td class="num editable-cell">${U.fmt(r.secondPaid)}</td>
                  <td class="num"><strong>${U.fmt(r.balance)}</strong></td>
                  <td class="ctr"><span class="badge ${r.payStatus === 'Fully paid' ? 'badge-ok' : r.payStatus === 'Partial paid' ? 'badge-warn' : 'badge-danger'}">${U.esc(r.payStatus)}</span></td>
                  <td class="ctr"><button class="btn btn-sm" data-pay="${U.esc(r.order.orderNo)}">Record</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table></div></div>
        </div>`;
    } else {
      tabHtml = `
        <div class="card">
          <div class="card-header"><div class="card-title">Payment Method Rules (Editable Price Adj %)</div></div>
          <div class="card-body flush"><div class="table-wrap"><table>
            <thead><tr><th>Method</th><th>Description</th><th class="num">Price Adj %</th><th class="num">Upfront %</th><th class="num">1st Pay %</th><th class="ctr">1st +Days</th><th class="num">2nd Pay %</th><th class="ctr">2nd +Days</th><th>Summary</th></tr></thead>
            <tbody>
              ${rules.map((r, i) => `
                <tr>
                  <td><strong>${U.esc(r.method)}</strong></td>
                  <td>${U.esc(r.description)}</td>
                  <td class="num">${U.isAdmin() ? `<input class="input" style="width:74px;text-align:right" type="number" step="0.5" data-adj="${i}" value="${(r.priceAdjPct * 100).toFixed(1)}" />` : U.fmtPct(r.priceAdjPct * 100)}</td>
                  <td class="num">${U.fmtPct(r.upfrontPct * 100, 0)}</td>
                  <td class="num">${U.fmtPct(r.firstPayPct * 100, 0)}</td>
                  <td class="ctr">${r.firstDays}</td>
                  <td class="num">${U.fmtPct(r.secondPayPct * 100, 0)}</td>
                  <td class="ctr">${r.secondDays === null ? '-' : r.secondDays}</td>
                  <td>${U.esc(r.summary)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table></div></div>
        </div>`;
    }

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card green"><div class="kpi-label">Total Collected</div><div class="kpi-value">${U.fmt(totPaid)} MMK</div></div>
        <div class="kpi-card red"><div class="kpi-label">Total A/R Remaining</div><div class="kpi-value">${U.fmt(totBal)} MMK</div></div>
        <div class="kpi-card amber"><div class="kpi-label">Overdue / Due Soon</div><div class="kpi-value">${overdue} / ${dueSoon}</div></div>
      </div>
      <div class="tabs">
        <button class="tab-btn ${activeTab === 'alerts' ? 'active' : ''}" data-tab="alerts">Payment Alerts</button>
        <button class="tab-btn ${activeTab === 'receipts' ? 'active' : ''}" data-tab="receipts">Payment Receipts</button>
        <button class="tab-btn ${activeTab === 'rules' ? 'active' : ''}" data-tab="rules">Payment Rules</button>
      </div>
      ${tabHtml}
    `;

    container.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { activeTab = b.dataset.tab; render(container); }));
    container.querySelectorAll('[data-pay]').forEach((b) => {
      b.addEventListener('click', () => {
        const row = rows.find((x) => x.order.orderNo === b.dataset.pay);
        if (row) openPayModal(row, () => render(container));
      });
    });
    container.querySelectorAll('[data-adj]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const idx = Number(inp.dataset.adj);
        const arr = [...S.get('payment_rules')];
        arr[idx] = { ...arr[idx], priceAdjPct: U.numVal(inp.value, 0) / 100 };
        S.set('payment_rules', arr, 'UPDATE', `Payment rule ${arr[idx].method} price adj set to ${inp.value}%`);
        U.toast('Payment rule updated!', 'ok');
        render(container);
      });
    });
  }
  return { render };
})();
