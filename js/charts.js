window.ERPCharts = (function () {
  function setupCanvas(canvas) {
    const parent = canvas.parentElement;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(260, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height || 260));
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function showTip(e, html) {
    const tip = document.getElementById('chartTooltip');
    if (!tip) return;
    tip.innerHTML = html;
    tip.style.display = 'block';
    const x = Math.min(window.innerWidth - 270, e.clientX + 12);
    const y = Math.min(window.innerHeight - 120, e.clientY + 12);
    tip.style.left = Math.max(8, x) + 'px';
    tip.style.top = Math.max(8, y) + 'px';
  }
  function hideTip() {
    const tip = document.getElementById('chartTooltip');
    if (tip) tip.style.display = 'none';
  }

  function niceMax(v) {
    if (v <= 0) return 10;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / p;
    if (f <= 1.2) return 1.2 * p;
    if (f <= 2) return 2 * p;
    if (f <= 5) return 5 * p;
    return 10 * p;
  }

  function shortNum(n) {
    if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(0) + 'k';
    return String(Math.round(n));
  }

  // Grouped Bar Chart
  function renderBarChart(canvas, { labels, datasets, formatVal }) {
    if (!canvas) return;
    const { ctx, w, h } = setupCanvas(canvas);
    const pad = { top: 34, right: 16, bottom: 32, left: 54 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    let maxV = 0;
    datasets.forEach((ds) => ds.data.forEach((v) => { if (v > maxV) maxV = v; }));
    maxV = niceMax(maxV);

    // Legend
    ctx.font = '600 11px system-ui, sans-serif';
    let lx = pad.left;
    datasets.forEach((ds) => {
      ctx.fillStyle = ds.color;
      ctx.fillRect(lx, 10, 10, 10);
      ctx.fillStyle = '#334155';
      ctx.fillText(ds.label, lx + 14, 19);
      lx += ctx.measureText(ds.label).width + 30;
    });

    // Gridlines
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + ch - (ch * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillText(shortNum((maxV * i) / 4), pad.left - 8, y + 4);
    }

    const groupW = cw / Math.max(1, labels.length);
    const barGap = 4;
    const barW = Math.min(28, Math.max(6, (groupW * 0.72 - barGap * (datasets.length - 1)) / datasets.length));
    const hits = [];

    labels.forEach((lbl, gi) => {
      const totalBW = barW * datasets.length + barGap * (datasets.length - 1);
      const gx = pad.left + gi * groupW + (groupW - totalBW) / 2;
      datasets.forEach((ds, di) => {
        const v = Math.max(0, ds.data[gi] || 0);
        const bh = (v / maxV) * ch;
        const bx = gx + di * (barW + barGap);
        const by = pad.top + ch - bh;
        ctx.fillStyle = ds.color;
        ctx.fillRect(bx, by, barW, bh);
        hits.push({ x: bx, y: by, w: barW, h: Math.max(bh, 8), label: lbl, series: ds.label, val: v });
      });
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'center';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText(lbl, pad.left + gi * groupW + groupW / 2, h - 10);
    });

    canvas.onmousemove = (e) => {
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const found = hits.find((b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
      if (found) {
        const fv = formatVal ? formatVal(found.val) : window.ERPUtils.fmt(found.val);
        showTip(e, `<strong>${window.ERPUtils.esc(found.label)}</strong><br>${window.ERPUtils.esc(found.series)}: ${fv}`);
      } else { hideTip(); }
    };
    canvas.onmouseleave = hideTip;
  }

  // Horizontal Bar Chart
  function renderHBarChart(canvas, { items, formatVal }) {
    if (!canvas) return;
    const { ctx, w, h } = setupCanvas(canvas);
    const labelW = Math.min(185, Math.floor(w * 0.42));
    const pad = { top: 14, right: 64, bottom: 16, left: labelW };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    let maxV = 0;
    items.forEach((it) => { if (it.value > maxV) maxV = it.value; });
    maxV = maxV || 1;

    const rowH = ch / Math.max(1, items.length);
    const barH = Math.min(24, Math.max(10, rowH * 0.62));
    const hits = [];

    items.forEach((it, i) => {
      const y = pad.top + i * rowH + (rowH - barH) / 2;
      const bw = (Math.max(0, it.value) / maxV) * cw;
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'right';
      ctx.font = '600 11px system-ui, sans-serif';
      const txt = it.label.length > 26 ? it.label.slice(0, 24) + '…' : it.label;
      ctx.fillText(txt, pad.left - 8, y + barH / 2 + 4);

      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(pad.left, y, cw, barH);
      ctx.fillStyle = it.color || '#1f618d';
      ctx.fillRect(pad.left, y, bw, barH);

      ctx.fillStyle = '#1e293b';
      ctx.textAlign = 'left';
      ctx.font = '600 10.5px system-ui, sans-serif';
      ctx.fillText(shortNum(it.value), pad.left + bw + 6, y + barH / 2 + 4);
      hits.push({ x: pad.left, y, w: cw, h: barH, item: it });
    });

    canvas.onmousemove = (e) => {
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const found = hits.find((b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
      if (found) {
        const fv = formatVal ? formatVal(found.item.value) : window.ERPUtils.fmt(found.item.value);
        showTip(e, `<strong>${window.ERPUtils.esc(found.item.label)}</strong><br>${fv}${found.item.extra ? '<br>' + window.ERPUtils.esc(found.item.extra) : ''}`);
      } else { hideTip(); }
    };
    canvas.onmouseleave = hideTip;
  }

  return { renderBarChart, renderHBarChart };
})();
