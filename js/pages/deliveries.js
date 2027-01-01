window.ERPPage_deliveries = (function () {
  function openDelivModal(order, delRec, onSaved) {
    const U = window.ERPUtils, S = window.ERPStore, CFG = window.ERPConfig;
    const d = delRec || { id: '', orderNo: order.orderNo, deliveredM3: 0, status: 'Pending', truck: '', doNo: '', dispatchDate: order.deliveryDate, note: '' };
    const bodyHtml = `
      <div class="form-grid">
        <div class="form-field"><label>Order No. (Ordered: ${U.fmt(order.qtyM3, 1)} m³ ${U.esc(order.grade)})</label><input class="input" value="${U.esc(order.orderNo)}" readonly style="background:#f1f5f9" /></div>
        <div class="form-field"><label>Dispatch Date</label><input class="input" type="date" id="dDate" value="${U.esc(d.dispatchDate || order.deliveryDate)}" /></div>
        <div class="form-field"><label>Delivered Qty (m³)</label><input class="input" type="number" step="0.5" min="0" id="dQty" value="${d.deliveredM3}" /></div>
        <div class="form-field"><label>Delivery Status</label><select class="input" id="dStatus">${CFG.DELIVERY_STATUSES.map((s) => `<option ${s === d.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="form-field"><label>Mixer Truck</label><select class="input" id="dTruck"><option value="">-- Select Truck --</option>${CFG.TRUCKS.map((t) => `<option ${t === d.truck ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="form-field"><label>DO / Ticket No.</label><input class="input" id="dDo" value="${U.esc(d.doNo)}" placeholder="DO-033" /></div>
        <div class="form-field full"><label>Note</label><input class="input" id="dNote" value="${U.esc(d.note || '')}" /></div>
      </div>
    `;
    const footerHtml = `<button class="btn" id="modalCancelBtn">Cancel</button><button class="btn btn-primary" id="btnSaveDel">Update Delivery</button>`;
    U.openModal({
      title: `Update Delivery: ${order.orderNo}`, bodyHtml, footerHtml,
      onMount(close) {
        document.getElementById('btnSaveDel').addEventListener('click', () => {
          const arr = [...S.get('deliveries')];
          const updated = {
            id: d.id || U.uid('DEL-', arr.map((x) => x.id)),
            orderNo: order.orderNo,
            deliveredM3: U.numVal(document.getElementById('dQty').value, 0),
            status: document.getElementById('dStatus').value,
            truck: document.getElementById('dTruck').value,
            doNo: document.getElementById('dDo').value.trim(),
            dispatchDate: document.getElementById('dDate').value,
            note: document.getElementById('dNote').value.trim()
          };
          const idx = arr.findIndex((x) => x.orderNo === order.orderNo);
          if (idx >= 0) arr[idx] = updated; else arr.push(updated);
          S.set('deliveries', arr, 'UPDATE', `Delivery ${order.orderNo}: ${updated.deliveredM3} m³ (${updated.status})`);
          close();
          U.toast(`Updated delivery for ${order.orderNo}`, 'ok');
          onSaved();
        });
      }
    });
  }

  function render(container) {
    const U = window.ERPUtils, S = window.ERPStore, C = window.ERPCalc;
    const orders = S.get('orders');
    const dels = C.mapBy(S.get('deliveries'), 'orderNo');
    const clients = C.mapBy(S.get('clients'), 'id');

    let totOrd = 0, totDel = 0, totRem = 0;
    const rows = orders.map((o) => {
      const d = dels[o.orderNo] || { deliveredM3: 0, status: 'Pending', truck: '-', doNo: '-', dispatchDate: o.deliveryDate };
      const rem = d.status === 'Cancelled' ? 0 : Math.max(0, Number(o.qtyM3) - Number(d.deliveredM3 || 0));
      totOrd += Number(o.qtyM3 || 0); totDel += Number(d.deliveredM3 || 0); totRem += rem;
      return { o, d, c: clients[o.clientId] || { name: 'Unknown' }, rem };
    });

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card blue"><div class="kpi-label">Total Ordered</div><div class="kpi-value">${U.fmt(totOrd, 1)} m³</div></div>
        <div class="kpi-card green"><div class="kpi-label">Delivered</div><div class="kpi-value">${U.fmt(totDel, 1)} m³</div></div>
        <div class="kpi-card amber"><div class="kpi-label">Pending / Remaining (Auto-deducts Stock)</div><div class="kpi-value">${U.fmt(totRem, 1)} m³</div></div>
      </div>
      <div class="card">
        <div class="card-header">
          <div class="card-title">Delivery & Dispatch Log (Linked to Order & Stock Dashboard)</div>
          <button class="btn btn-sm" id="btnDelCsv">⬇ CSV</button>
        </div>
        <div class="card-body flush">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order No.</th><th>Date</th><th>Client / Site</th><th>Grade</th>
                  <th class="num">Ordered</th><th class="num">Delivered</th><th class="num">Remaining</th>
                  <th>Truck</th><th>DO No.</th><th class="ctr">Status</th><th class="ctr">Action</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map((r) => `
                  <tr>
                    <td><strong>${U.esc(r.o.orderNo)}</strong></td>
                    <td>${U.esc(r.d.dispatchDate || r.o.deliveryDate)}</td>
                    <td>${U.esc(r.c.name)}<div style="font-size:11px;color:#64748b">${U.esc(r.o.location)}</div></td>
                    <td><span class="badge badge-info">${U.esc(r.o.grade)}</span></td>
                    <td class="num">${U.fmt(r.o.qtyM3, 1)}</td>
                    <td class="num">${U.fmt(r.d.deliveredM3, 1)}</td>
                    <td class="num"><strong>${U.fmt(r.rem, 1)}</strong></td>
                    <td>${U.esc(r.d.truck || '-')}</td>
                    <td>${U.esc(r.d.doNo || '-')}</td>
                    <td class="ctr"><span class="badge ${r.d.status === 'Delivered' ? 'badge-ok' : r.d.status === 'Cancelled' ? 'badge-danger' : 'badge-warn'}">${U.esc(r.d.status)}</span></td>
                    <td class="ctr"><button class="btn btn-sm btn-primary" data-upddel="${U.esc(r.o.orderNo)}">Update</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-upddel]').forEach((b) => {
      b.addEventListener('click', () => {
        const o = orders.find((x) => x.orderNo === b.dataset.upddel);
        openDelivModal(o, dels[o.orderNo], () => render(container));
      });
    });
    document.getElementById('btnDelCsv').addEventListener('click', () => {
      U.downloadCSV('deliveries.csv', ['OrderNo', 'DispatchDate', 'Client', 'Grade', 'OrderedM3', 'DeliveredM3', 'RemainingM3', 'Truck', 'DONo', 'Status'],
        rows.map((r) => [r.o.orderNo, r.d.dispatchDate, r.c.name, r.o.grade, r.o.qtyM3, r.d.deliveredM3, r.rem, r.d.truck, r.d.doNo, r.d.status]));
    });
  }
  return { render };
})();
