window.ERPPage_orders = (function () {
  let qSearch = '', qGrade = '';

  function buildCtx() {
    const S = window.ERPStore, C = window.ERPCalc;
    const settings = S.get('settings');
    const opModel = C.getOperatingModel(settings, S.get('assets'), S.get('expenses'));
    const mixPricing = C.getGradePricing(S.get('mix_design'), S.get('materials'), settings, opModel);
    return {
      mixPricing, opModel, settings,
      zones: S.get('delivery_zones'),
      paymentRules: S.get('payment_rules'),
      clients: S.get('clients'),
      deliveries: S.get('deliveries'),
      payments: S.get('payments')
    };
  }

  function openOrderModal(existing, onSaved) {
    const U = window.ERPUtils, S = window.ERPStore, C = window.ERPCalc;
    const ctx = buildCtx();
    const isEdit = !!existing;
    const orders = S.get('orders');
    const o = existing || {
      orderNo: U.uid('ord', orders.map((x) => x.orderNo)),
      orderDate: U.todayISO(),
      clientId: (ctx.clients[0] || {}).id || '',
      grade: 'G20',
      qtyM3: 10,
      deliveryDate: U.addDays(U.todayISO(), 1),
      location: '',
      zoneId: 'Z1',
      usePump: false,
      paymentMethod: '1st',
      extraFee: 0,
      note: ''
    };

    const bodyHtml = `
      <div class="form-grid">
        <div class="form-field"><label>Order No.</label><input class="input" id="fOrdNo" value="${U.esc(o.orderNo)}" ${isEdit ? 'readonly style="background:#f1f5f9"' : ''} /></div>
        <div class="form-field"><label>Order Date</label><input class="input" type="date" id="fOrdDate" value="${U.esc(o.orderDate)}" /></div>
        <div class="form-field"><label>Client</label><select class="input" id="fClient">${ctx.clients.map((c) => `<option value="${U.esc(c.id)}" ${c.id === o.clientId ? 'selected' : ''}>${U.esc(c.id)} — ${U.esc(c.name)}</option>`).join('')}</select></div>
        <div class="form-field"><label>Grade</label><select class="input" id="fGrade">${ctx.mixPricing.map((m) => `<option value="${U.esc(m.grade)}" ${m.grade === o.grade ? 'selected' : ''}>${U.esc(m.grade)} (${U.fmt(m.sellingPrice)}/m³)</option>`).join('')}</select></div>
        <div class="form-field"><label>Qty (m³)</label><input class="input" type="number" step="0.5" min="0.5" id="fQty" value="${o.qtyM3}" /></div>
        <div class="form-field"><label>Delivery Date</label><input class="input" type="date" id="fDelDate" value="${U.esc(o.deliveryDate)}" /></div>
        <div class="form-field"><label>Site Location</label><input class="input" id="fLoc" value="${U.esc(o.location)}" placeholder="e.g. Site D" /></div>
        <div class="form-field"><label>Distance Zone</label><select class="input" id="fZone">${ctx.zones.map((z) => `<option value="${U.esc(z.zoneId)}" ${z.zoneId === o.zoneId ? 'selected' : ''}>${U.esc(z.name)}</option>`).join('')}</select></div>
        <div class="form-field"><label>Payment Method</label><select class="input" id="fMeth">${ctx.paymentRules.map((r) => `<option value="${U.esc(r.method)}" ${r.method === o.paymentMethod ? 'selected' : ''}>${U.esc(r.method)} — ${U.esc(r.description)}</option>`).join('')}</select></div>
        <div class="form-field"><label>Station Pump?</label><select class="input" id="fPump"><option value="No" ${!o.usePump ? 'selected' : ''}>No (Pump မပါ)</option><option value="Yes" ${o.usePump ? 'selected' : ''}>Yes (+${U.fmt(ctx.opModel.pumpSellM3)}/m³, Min ${U.fmt(ctx.opModel.pumpMinCharge)})</option></select></div>
        <div class="form-field"><label>Extra Fee (Short-Load / Standby)</label><input class="input" type="number" step="1000" id="fExtra" value="${o.extraFee || 0}" /></div>
        <div class="form-field"><label>Note</label><input class="input" id="fNote" value="${U.esc(o.note || '')}" /></div>
        <div class="form-field full"><div class="notice notice-info" id="ordPreview" style="margin:4px 0 0;"></div></div>
      </div>
    `;
    const footerHtml = `<button class="btn" id="modalCancelBtn">မလုပ်တော့ပါ</button><button class="btn btn-primary" id="btnSaveOrd">${isEdit ? 'ပြင်ဆင်သိမ်းမည်' : 'Order အသစ်ထည့်မည်'}</button>`;

    U.openModal({
      title: isEdit ? `Edit Order: ${o.orderNo}` : 'Add New Concrete Order',
      bodyHtml, footerHtml,
      onMount(close) {
        const updatePreview = () => {
          const temp = {
            orderNo: document.getElementById('fOrdNo').value.trim(),
            orderDate: document.getElementById('fOrdDate').value,
            clientId: document.getElementById('fClient').value,
            grade: document.getElementById('fGrade').value,
            qtyM3: U.numVal(document.getElementById('fQty').value, 0),
            zoneId: document.getElementById('fZone').value,
            usePump: document.getElementById('fPump').value === 'Yes',
            paymentMethod: document.getElementById('fMeth').value,
            extraFee: U.numVal(document.getElementById('fExtra').value, 0)
          };
          const f = C.computeOrderFinancials(temp, ctx);
          document.getElementById('ordPreview').innerHTML =
            `Unit Rate: <strong>${U.fmt(f.unitRate)} MMK/m³</strong> | Pump: <strong>${U.fmt(f.pumpCharge)}</strong> | Total: <strong>${U.fmt(f.totalAmount)} MMK</strong>` +
            (U.isAdmin() ? ` | Est. Profit: <strong>${U.fmt(f.netProfit)} (${U.fmtPct(f.marginPct)})</strong>` : '');
        };
        ['fGrade', 'fQty', 'fZone', 'fPump', 'fMeth', 'fExtra'].forEach((id) => {
          document.getElementById(id).addEventListener('input', updatePreview);
          document.getElementById(id).addEventListener('change', updatePreview);
        });
        updatePreview();

        document.getElementById('btnSaveOrd').addEventListener('click', () => {
          const rec = {
            orderNo: document.getElementById('fOrdNo').value.trim(),
            orderDate: document.getElementById('fOrdDate').value,
            clientId: document.getElementById('fClient').value,
            grade: document.getElementById('fGrade').value,
            qtyM3: U.numVal(document.getElementById('fQty').value, 0),
            deliveryDate: document.getElementById('fDelDate').value,
            location: document.getElementById('fLoc').value.trim(),
            zoneId: document.getElementById('fZone').value,
            usePump: document.getElementById('fPump').value === 'Yes',
            paymentMethod: document.getElementById('fMeth').value,
            extraFee: U.numVal(document.getElementById('fExtra').value, 0),
            note: document.getElementById('fNote').value.trim()
          };
          if (!rec.orderNo || rec.qtyM3 <= 0) {
            U.toast('Order No. နှင့် Qty (m³) မှန်ကန်စွာ ဖြည့်ပါ။', 'err');
            return;
          }
          const arr = [...S.get('orders')];
          if (isEdit) {
            const idx = arr.findIndex((x) => x.orderNo === existing.orderNo);
            if (idx >= 0) arr[idx] = rec;
            S.set('orders', arr, 'UPDATE', `Updated order ${rec.orderNo} (${rec.grade}, ${rec.qtyM3} m³)`);
          } else {
            if (arr.some((x) => x.orderNo === rec.orderNo)) {
              U.toast('Order No. ထပ်နေပါသည်။', 'err');
              return;
            }
            arr.push(rec);
            S.set('orders', arr, 'INSERT', `Added order ${rec.orderNo} (${rec.grade}, ${rec.qtyM3} m³)`);
            // Auto-create linked Pending delivery & Unpaid payment slots
            const dels = [...S.get('deliveries')];
            if (!dels.some((d) => d.orderNo === rec.orderNo)) {
              dels.push({ id: U.uid('DEL-', dels.map((d) => d.id)), orderNo: rec.orderNo, deliveredM3: 0, status: 'Pending', truck: '', doNo: '', dispatchDate: rec.deliveryDate, note: '' });
              S.set('deliveries', dels);
            }
            const pays = [...S.get('payments')];
            if (!pays.some((p) => p.orderNo === rec.orderNo)) {
              pays.push({ id: U.uid('PAY-', pays.map((p) => p.id)), orderNo: rec.orderNo, firstPaid: 0, secondPaid: 0, lastPayDate: '', methodRef: '', note: '' });
              S.set('payments', pays);
            }
          }
          close();
          U.toast(`Saved order ${rec.orderNo}`, 'ok');
          onSaved();
        });
      }
    });
  }

  function render(container) {
    const U = window.ERPUtils, S = window.ERPStore, C = window.ERPCalc;
    const ctx = buildCtx();
    const showCost = U.isAdmin();
    const rows = S.get('orders')
      .map((o) => C.computeOrderFinancials(o, ctx))
      .filter((r) => (!qGrade || r.order.grade === qGrade) && (!qSearch || (r.order.orderNo + ' ' + r.client.name + ' ' + r.order.location).toLowerCase().includes(qSearch.toLowerCase())));

    const sumM3 = rows.reduce((a, b) => a + b.qty, 0);
    const sumAmt = rows.reduce((a, b) => a + b.totalAmount, 0);
    const sumProf = rows.reduce((a, b) => a + b.netProfit, 0);

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="toolbar">
            <input class="input" id="ordSearch" placeholder="Search Order / Client / Site..." value="${U.esc(qSearch)}" />
            <select class="input" id="ordGrade">
              <option value="">All Grades</option>
              ${ctx.mixPricing.map((m) => `<option value="${U.esc(m.grade)}" ${qGrade === m.grade ? 'selected' : ''}>${U.esc(m.grade)}</option>`).join('')}
            </select>
          </div>
          <div class="toolbar">
            <button class="btn btn-sm" id="btnOrdCsv">⬇ CSV</button>
            <button class="btn btn-primary btn-sm" id="btnOrdAdd">+ New Order</button>
          </div>
        </div>
        <div class="card-body flush">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ord No.</th><th>Date</th><th>Client</th><th>Grade</th><th class="num">m³</th>
                  <th>Zone / Pump</th><th>Method</th><th class="num">Total (MMK)</th>
                  ${showCost ? '<th class="num">Est. Profit</th><th class="num">Margin</th>' : ''}
                  <th class="ctr">Deliver</th><th class="ctr">Payment</th><th class="ctr">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${rows.length ? rows.map((r) => `
                  <tr>
                    <td><strong>${U.esc(r.order.orderNo)}</strong></td>
                    <td>${U.esc(r.order.orderDate)}</td>
                    <td>${U.esc(r.client.name)}<div style="font-size:11px;color:#64748b">${U.esc(r.order.location)}</div></td>
                    <td><span class="badge badge-info">${U.esc(r.order.grade)}</span></td>
                    <td class="num">${U.fmt(r.qty, 1)}</td>
                    <td>${U.esc(r.order.zoneId)}${r.order.usePump ? ' • <span class="badge badge-warn">Pump</span>' : ''}</td>
                    <td>${U.esc(r.order.paymentMethod)}</td>
                    <td class="num"><strong>${U.fmt(r.totalAmount)}</strong></td>
                    ${showCost ? `<td class="num">${U.fmt(r.netProfit)}</td><td class="num"><span class="badge ${r.marginPct >= 15 ? 'badge-ok' : 'badge-warn'}">${U.fmtPct(r.marginPct)}</span></td>` : ''}
                    <td class="ctr"><span class="badge ${r.delStatus === 'Delivered' ? 'badge-ok' : r.delStatus === 'Pending' ? 'badge-warn' : 'badge-neutral'}">${U.esc(r.delStatus)}</span></td>
                    <td class="ctr"><span class="badge ${r.payStatus === 'Fully paid' ? 'badge-ok' : r.payStatus === 'Partial paid' ? 'badge-warn' : 'badge-danger'}">${U.esc(r.payStatus)}</span></td>
                    <td class="ctr" style="white-space:nowrap;">
                      <button class="btn btn-sm" data-edit="${U.esc(r.order.orderNo)}">Edit</button>
                      <button class="btn btn-sm" data-print="${U.esc(r.order.orderNo)}">Print</button>
                      ${showCost ? `<button class="btn btn-sm btn-danger" data-del="${U.esc(r.order.orderNo)}">✕</button>` : ''}
                    </td>
                  </tr>
                `).join('') : `<tr><td colspan="13" class="ctr" style="padding:24px;color:#64748b;">No orders match filter.</td></tr>`}
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="4">TOTAL (${rows.length} Orders)</td>
                  <td class="num">${U.fmt(sumM3, 1)}</td>
                  <td colspan="2"></td>
                  <td class="num">${U.fmt(sumAmt)}</td>
                  ${showCost ? `<td class="num">${U.fmt(sumProf)}</td><td class="num">${U.fmtPct(sumAmt > 0 ? (sumProf / sumAmt) * 100 : 0)}</td>` : ''}
                  <td colspan="3"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById('ordSearch').addEventListener('input', (e) => { qSearch = e.target.value; const pos = e.target.selectionStart; render(container); const el = document.getElementById('ordSearch'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} } });
    document.getElementById('ordGrade').addEventListener('change', (e) => { qGrade = e.target.value; render(container); });
    document.getElementById('btnOrdAdd').addEventListener('click', () => openOrderModal(null, () => render(container)));
    document.getElementById('btnOrdCsv').addEventListener('click', () => {
      U.downloadCSV('orders.csv',
        ['OrderNo', 'OrderDate', 'Client', 'Grade', 'QtyM3', 'Zone', 'Pump', 'PaymentMethod', 'TotalMMK', 'DeliverStatus', 'PaymentStatus'],
        rows.map((r) => [r.order.orderNo, r.order.orderDate, r.client.name, r.order.grade, r.qty, r.order.zoneId, r.order.usePump ? 'Yes' : 'No', r.order.paymentMethod, Math.round(r.totalAmount), r.delStatus, r.payStatus])
      );
    });
    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = S.get('orders').find((x) => x.orderNo === btn.dataset.edit);
        if (rec) openOrderModal(rec, () => render(container));
      });
    });
    container.querySelectorAll('[data-print]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.ERPApp.state.printOrderNo = btn.dataset.print;
        window.ERPApp.navigate('print');
      });
    });
    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.del;
        if (!confirm(`Delete order ${id}?`)) return;
        S.set('orders', S.get('orders').filter((x) => x.orderNo !== id), 'DELETE', `Deleted order ${id}`);
        S.set('deliveries', S.get('deliveries').filter((x) => x.orderNo !== id));
        S.set('payments', S.get('payments').filter((x) => x.orderNo !== id));
        U.toast(`Deleted ${id}`, 'ok');
        render(container);
      });
    });
  }

  return { render };
})();
