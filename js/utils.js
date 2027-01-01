window.ERPUtils = (function () {
  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt(n, dec) {
    if (n === null || n === undefined || isNaN(Number(n))) return '-';
    const d = typeof dec === 'number' ? dec : 0;
    return Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function fmtLakhs(n) {
    if (n === null || n === undefined || isNaN(Number(n))) return '-';
    return fmt(Number(n) / 100000, 1) + ' သိန်း';
  }

  function fmtPct(n, dec) {
    if (n === null || n === undefined || isNaN(Number(n))) return '-';
    return Number(n).toFixed(typeof dec === 'number' ? dec : 1) + '%';
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDays(iso, days) {
    if (!iso || days === null || days === undefined || days === '') return '';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    d.setDate(d.getDate() + Number(days));
    return d.toISOString().slice(0, 10);
  }

  function daysDiff(isoTarget, isoBase) {
    if (!isoTarget) return null;
    const t = new Date(isoTarget + 'T00:00:00');
    const b = new Date((isoBase || todayISO()) + 'T00:00:00');
    if (isNaN(t.getTime()) || isNaN(b.getTime())) return null;
    return Math.round((t.getTime() - b.getTime()) / 86400000);
  }

  function toast(msg, kind) {
    const root = document.getElementById('toastRoot');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (kind === 'ok' ? 'ok' : kind === 'err' ? 'err' : '');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => { el.remove(); }, 3200);
  }

  function openModal({ title, bodyHtml, footerHtml, onMount }) {
    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="modalBackdrop">
        <div class="modal" role="dialog" aria-modal="true">
          <div class="modal-hdr">
            <h3>${esc(title)}</h3>
            <button class="modal-close" id="modalCloseBtn" aria-label="Close">&times;</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          <div class="modal-ftr">${footerHtml || '<button class="btn" id="modalCancelBtn">ပိတ်မည်</button>'}</div>
        </div>
      </div>
    `;
    const bd = document.getElementById('modalBackdrop');
    const close = () => { root.innerHTML = ''; };
    document.getElementById('modalCloseBtn').addEventListener('click', close);
    const cancelBtn = document.getElementById('modalCancelBtn');
    if (cancelBtn) cancelBtn.addEventListener('click', close);
    bd.addEventListener('click', (e) => { if (e.target === bd) close(); });
    if (typeof onMount === 'function') onMount(close);
  }

  function closeModal() {
    const root = document.getElementById('modalRoot');
    if (root) root.innerHTML = '';
  }

  function downloadText(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadCSV(filename, headers, rows) {
    const q = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const lines = [headers.map(q).join(',')].concat(rows.map((r) => r.map(q).join(',')));
    downloadText(filename, '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8;');
    toast(`Exported ${filename}`, 'ok');
  }

  function downloadJSON(filename, obj) {
    downloadText(filename, JSON.stringify(obj, null, 2), 'application/json;charset=utf-8;');
    toast(`Exported ${filename}`, 'ok');
  }

  function isAdmin() {
    const r = window.ERPApp && window.ERPApp.state.role;
    return r === 'admin' || r === 'auditor';
  }

  function numVal(v, fallback) {
    const n = Number(v);
    return isNaN(n) ? (fallback || 0) : n;
  }

  function uid(prefix, existingIds) {
    let maxN = 0;
    (existingIds || []).forEach((id) => {
      const m = String(id).match(/(\d+)$/);
      if (m) maxN = Math.max(maxN, Number(m[1]));
    });
    return prefix + String(maxN + 1).padStart(3, '0');
  }

  return {
    esc, fmt, fmtLakhs, fmtPct, todayISO, addDays, daysDiff,
    toast, openModal, closeModal, downloadCSV, downloadJSON, isAdmin, numVal, uid
  };
})();
