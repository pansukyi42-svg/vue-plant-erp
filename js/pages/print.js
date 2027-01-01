window.ERPPage_print = (function () {
  let docType = 'invoice';

  function render(container) {
    const U = window.ERPUtils, S = window.ERPStore, C = window.ERPCalc;
    const settings = S.get('settings');
    const orders = S.get('orders');
    const opModel = C.getOperatingModel(settings, S.get('assets'), S.get('expenses'));
    const mixPricing = C.getGradePricing(S.get('mix_design'), S.get('materials'), settings, opModel);
    const ctx = {
      mixPricing, opModel, settings,
      zones: S.get('delivery_zones'), paymentRules: S.get('payment_rules'),
      clients: S.get('clients'), deliveries: S.get('deliveries'), payments: S.get('payments')
    };
    const selNo = window.ERPApp.state.printOrderNo || (orders[0] && orders[0].orderNo);
    const ord = orders.find((o) => o.orderNo === selNo) || orders[0];
    if (!ord) {
      container.innerHTML = `<div class="notice notice-warn">Print ထုတ်ရန် Order မရှိသေးပါ။</div>`;
      return;
    }
    const f = C.computeOrderFinancials(ord, ctx);

    container.innerHTML = `
      <div class="controls-bar no-print">
        <div class="toolbar">
          <label><strong>Order:</strong></label>
          <select class="input" id="prOrd">${orders.map((o) => `<option value="${U.esc(o.orderNo)}" ${o.orderNo === ord.orderNo ? 'selected' : ''}>${U.esc(o.orderNo)} (${U.esc(o.grade)} • ${o.qtyM3} m³)</option>`).join('')}</select>
          <select class="input" id="prType">
            <option value="invoice" ${docType === 'invoice' ? 'selected' : ''}>Commercial Invoice</option>
            <option value="do" ${docType === 'do' ? 'selected' : ''}>Delivery Order (DO)</option>
          </select>
        </div>
        <button class="btn btn-primary" id="btnPrintDoc">🖨️ Print / Save PDF</button>
      </div>

      <div class="print-sheet">
        <div class="print-hdr">
          <div>
            <h2 style="font-size:20px;color:#1b2a41">${U.esc(settings.companyName)}</h2>
            <div style="font-size:12px;color:#475569">${U.esc(settings.plantModel)} • Ready-Mix Concrete Supply</div>
          </div>
          <div style="text-align:right">
            <div style="font-size:17px;font-weight:800;color:#1f618d">${docType === 'invoice' ? 'INVOICE' : 'DELIVERY ORDER'}</div>
            <div style="font-size:12px">No: <strong>${U.esc(docType === 'invoice' ? 'INV-' + ord.orderNo.toUpperCase() : (f.del && f.del.doNo ? f.del.doNo : 'DO-' + ord.orderNo.toUpperCase()))}</strong></div>
            <div style="font-size:12px">Date: ${U.esc(docType === 'invoice' ? ord.orderDate : (f.del ? f.del.dispatchDate : ord.deliveryDate))}</div>
          </div>
        </div>

        <div class="print-meta">
          <div><strong>Client:</strong> ${U.esc(f.client.name)} (ID: ${U.esc(ord.clientId)})<br><strong>Phone:</strong> ${U.esc(f.client.phone || '-')}<br><strong>Address:</strong> ${U.esc(f.client.address || '-')}</div>
          <div><strong>Site Location:</strong> ${U.esc(ord.location || '-')}<br><strong>Zone:</strong> ${U.esc(f.zone.name)}<br><strong>Mixer Truck:</strong> ${U.esc((f.del && f.del.truck) || 'TBA')}</div>
        </div>

        <table style="margin-bottom:16px">
          <thead><tr><th>Description</th><th class="ctr">Grade</th><th class="num">Qty (m³)</th>${docType === 'invoice' ? '<th class="num">Unit Rate (MMK)</th><th class="num">Amount (MMK)</th>' : '<th class="num">Delivered (m³)</th><th class="ctr">Status</th>'}</tr></thead>
          <tbody>
            <tr>
              <td>Ready-Mix Concrete (Mixer Delivered, 28 Days)</td>
              <td class="ctr"><strong>${U.esc(ord.grade)}</strong></td>
              <td class="num">${U.fmt(f.qty, 1)}</td>
              ${docType === 'invoice' ? `<td class="num">${U.fmt(f.unitRate)}</td><td class="num">${U.fmt(f.qty * f.unitRate)}</td>` : `<td class="num">${U.fmt(f.deliveredM3, 1)}</td><td class="ctr">${U.esc(f.delStatus)}</td>`}
            </tr>
            ${docType === 'invoice' && f.pumpCharge > 0 ? `<tr><td>Putzmeister Station Pump Charge</td><td class="ctr">-</td><td class="num">${U.fmt(f.qty, 1)}</td><td class="num">${U.fmt(opModel.pumpSellM3)}</td><td class="num">${U.fmt(f.pumpCharge)}</td></tr>` : ''}
            ${docType === 'invoice' && f.extraFee > 0 ? `<tr><td>Extra Fee (Short-Load / Standby)</td><td class="ctr">-</td><td class="num">-</td><td class="num">-</td><td class="num">${U.fmt(f.extraFee)}</td></tr>` : ''}
          </tbody>
          ${docType === 'invoice' ? `<tfoot><tr><td colspan="4" style="text-align:right">GRAND TOTAL (MMK)</td><td class="num">${U.fmt(f.totalAmount)}</td></tr></tfoot>` : ''}
        </table>

        ${docType === 'invoice' ? `<div style="font-size:12px;margin-bottom:12px"><strong>Payment Terms (${U.esc(f.rule.method)}):</strong> ${U.esc(f.rule.summary)} | Paid: <strong>${U.fmt(f.totalPaid)} MMK</strong> | Balance: <strong>${U.fmt(f.balance)} MMK</strong></div>` : ''}

        <div style="font-size:11.5px;color:#334155;border-top:1px solid #cbd5e1;padding-top:10px">
          <strong>Terms & Conditions:</strong>
          <ul style="padding-left:18px;margin-top:4px">${settings.terms.map((t) => `<li>${U.esc(t)}</li>`).join('')}</ul>
        </div>

        <div class="print-sigs">
          <div><div class="print-sig-line">Prepared By (Plant / Sales)</div></div>
          <div><div class="print-sig-line">Driver / Mixer Truck</div></div>
          <div><div class="print-sig-line">Received By (Site Engineer)</div></div>
        </div>
      </div>
    `;

    document.getElementById('prOrd').addEventListener('change', (e) => { window.ERPApp.state.printOrderNo = e.target.value; render(container); });
    document.getElementById('prType').addEventListener('change', (e) => { docType = e.target.value; render(container); });
    document.getElementById('btnPrintDoc').addEventListener('click', () => window.print());
  }
  return { render };
})();
