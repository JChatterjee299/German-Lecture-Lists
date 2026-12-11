/* German Lecture Lists: charts. HTML and SVG drawn in the browser; colours come from the page's tokens.
   One hue for magnitude, thin marks, a table beside every chart. */
(function () {
  'use strict';
  const G = window.GLL, el = G.el, svg = G.svg, fmt = G.fmt;

  /* a small trend line for a table row */
  G.spark = values => {
    const max = Math.max(1, ...values), n = values.length, W = 88, H = 20;
    const x = i => n === 1 ? W / 2 : 3 + i * (W - 6) / (n - 1), y = v => H - 3 - (v / max) * (H - 6);
    const pts = values.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
    let last = n - 1;
    while (last > 0 && !values[last]) last--;
    return svg('svg', { class: 'spark', viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'aria-hidden': 'true' },
      svg('polyline', { points: pts, class: 'spark-line' }),
      svg('circle', { cx: x(last).toFixed(1), cy: y(values[last]).toFixed(1), r: 2.5, class: 'spark-dot' }));
  };

  /* thin columns over bins; one or two stacked series */
  G.columns = (bins, series, opts) => {
    opts = Object.assign({ unit: 'courses', height: 150 }, opts);
    const totals = bins.map((_, i) => series.reduce((s, x) => s + x.values[i], 0));
    const max = Math.max(1, ...totals), peak = totals.indexOf(Math.max(...totals));
    const cols = bins.map((b, i) => {
      const tipText = G.binLabel(b) + '\n' + series.map(s => (series.length > 1 ? s.name + ': ' : '') + fmt(s.values[i]) + ' ' + opts.unit).join('\n');
      return el('div', { class: 'col', 'data-tip': tipText, tabindex: 0 },
        el('span', { class: 'col-v' }, i === peak && totals[i] ? fmt(totals[i]) : ''),
        el('span', { class: 'col-stack', style: 'height:' + (100 * totals[i] / max).toFixed(1) + '%' },
          series.map((s, k) => s.values[i] ? el('span', { class: 'col-bar s' + (k + 1), style: 'flex:' + s.values[i] }) : null).reverse()),
        el('span', { class: 'col-x' }, b.a0 % 20 === 0 || bins.length <= 8 ? String(b.a) : ''));
    });
    return el('div', { class: 'cols-wrap' },
      series.length > 1 ? el('div', { class: 'legend' }, series.map((s, k) => el('span', { class: 'key' }, el('i', { class: 'swatch s' + (k + 1) }), s.name))) : null,
      el('div', { class: 'cols', style: 'height:' + opts.height + 'px' }, cols));
  };

  /* small multiples: one panel for each book, on one scale */
  G.multiples = (items, bins, opts) => {
    opts = Object.assign({ shared: true, format: v => fmt(v), detail: () => '' }, opts);
    const n = bins.length;
    const overall = Math.max(1e-9, ...items.map(it => Math.max(...it.values)));
    const X = i => (i + 0.5) / n * 100;
    const panels = items.map((it, k) => {
      const max = (opts.shared ? overall : Math.max(1e-9, ...it.values)) * 1.08;
      const Y = v => 100 - v / max * 100;
      const pts = it.values.map((v, i) => X(i).toFixed(2) + ' ' + Y(v).toFixed(2));
      const line = 'M' + pts.join(' L');
      const area = 'M' + X(0).toFixed(2) + ' 100 L' + pts.join(' L') + ' L' + X(n - 1).toFixed(2) + ' 100 Z';
      const cross = svg('line', { class: 'cross', x1: 0, x2: 0, y1: 0, y2: 100, 'vector-effect': 'non-scaling-stroke', visibility: 'hidden' });
      const peakI = it.values.indexOf(Math.max(...it.values));
      const peak = opts.format(it.values[peakI]) + ' in ' + G.binLabel(bins[peakI]);
      const read = el('div', { class: 'mult-note' }, 'Peak: ' + peak);
      const dot = el('span', { class: 'mult-dot', style: 'left:' + X(peakI) + '%;top:' + Y(it.values[peakI]) + '%' });
      const plot = el('div', { class: 'mult-plot' },
        svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
          svg('path', { d: area, class: 'area' }),
          svg('path', { d: line, class: 'line', 'vector-effect': 'non-scaling-stroke' }), cross),
        dot);
      const ticks = [...new Set([0, Math.round((n - 1) / 3), Math.round(2 * (n - 1) / 3), n - 1])];
      const fig = el('figure', { class: 'mult' },
        el('figcaption', null, el('span', { class: 'mult-rank' }, (k + 1) + '.'), it.link, el('span', { class: 'mult-sub' }, it.sub)),
        read, plot,
        el('div', { class: 'mult-x', 'aria-hidden': 'true' }, ticks.map(i => el('span', { style: 'left:' + X(i) + '%' }, bins[i].a))));
      read.dataset.rest = 'Peak: ' + peak;
      return { fig, plot, cross, read, dot, it, Y };
    });
    const show = i => {
      for (const p of panels) {
        if (i == null) { p.cross.setAttribute('visibility', 'hidden'); p.read.textContent = p.read.dataset.rest; continue; }
        p.cross.setAttribute('x1', X(i)); p.cross.setAttribute('x2', X(i)); p.cross.setAttribute('visibility', 'visible');
        p.read.textContent = G.binLabel(bins[i]) + ': ' + opts.format(p.it.values[i]) + opts.detail(p.it, i);
      }
    };
    for (const p of panels) {
      p.plot.addEventListener('pointermove', e => {
        const r = p.plot.getBoundingClientRect();
        show(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n))));
      });
      p.plot.addEventListener('pointerleave', () => show(null));
    }
    return el('div', { class: 'mults' }, panels.map(p => p.fig));
  };

  /* several books in one plot: every line in grey and the one chosen in the series colour, so that ten books
     need no ten colours; the list beside the plot chooses the book, and so does a click on a line */
  const niceStep = (top, integer) => {
    const raw = top / 4, p = Math.pow(10, Math.floor(Math.log10(raw)));
    let step = [1, 2, 2.5, 5, 10].map(m => m * p).find(x => x >= raw - 1e-12);
    if (integer) step = Math.max(1, Math.ceil(step));
    return step;
  };
  G.overlay = (items, bins, opts) => {
    opts = Object.assign({ format: v => fmt(v), detail: () => '', integer: false, selected: 0, onselect: null, colors: null }, opts);
    const n = bins.length, X = i => (i + 0.5) / n * 100, col = opts.colors, cc = k => col ? ' c' + col[k] : '';
    const top = Math.max(1e-9, ...items.map(it => Math.max(...it.values)));
    const step = niceStep(top, opts.integer), max = Math.max(step, Math.ceil(top / step - 1e-9) * step);
    const Y = v => 100 - v / max * 100;
    const path = it => 'M' + it.values.map((v, i) => X(i).toFixed(2) + ' ' + Y(v).toFixed(2)).join(' L');
    const s = svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const ylabels = [];
    for (let k = 0; k * step <= max + 1e-9; k++) {
      const v = k * step;
      s.append(svg('line', { class: k ? 'grid' : 'base', x1: 0, x2: 100, y1: Y(v), y2: Y(v), 'vector-effect': 'non-scaling-stroke' }));
      ylabels.push(el('span', { style: 'top:' + Y(v) + '%' }, opts.format(v)));
    }
    const ghosts = items.map((it, k) => svg('path', { d: path(it), class: 'ghost' + cc(k), 'vector-effect': 'non-scaling-stroke' }));
    const on = svg('path', { class: 'line', 'vector-effect': 'non-scaling-stroke' });
    const cross = svg('line', { class: 'cross', x1: 0, x2: 0, y1: 0, y2: 100, 'vector-effect': 'non-scaling-stroke', visibility: 'hidden' });
    ghosts.forEach(g => s.append(g));
    s.append(on, cross);
    const dot = el('span', { class: 'mult-dot' });
    const read = el('p', { class: 'ov-read', 'aria-live': 'polite' });
    const plot = el('div', { class: 'ov-plot' }, s, dot);
    let pinned = Math.max(0, Math.min(opts.selected, items.length - 1)), cur = pinned, at = null;
    const picks = items.map((it, k) => el('button', { type: 'button', class: 'ov-pick', 'aria-pressed': 'false' },
      el('i', { class: 'swatch' + cc(k), 'aria-hidden': 'true' }), el('span', { class: 'ov-name' }, (k + 1) + '. ' + it.label), el('span', { class: 'mult-sub' }, it.sub)));
    const paint = () => {
      const it = items[cur], peakI = it.values.indexOf(Math.max(...it.values)), i = at == null ? peakI : at;
      on.setAttribute('d', path(it));
      on.setAttribute('class', 'line' + cc(cur));
      dot.className = 'mult-dot' + cc(cur);
      ghosts.forEach((g, k) => g.setAttribute('visibility', k === cur ? 'hidden' : 'visible'));
      picks.forEach((b, k) => { b.setAttribute('aria-pressed', k === pinned ? 'true' : 'false'); b.classList.toggle('on', k === cur); });
      dot.style.left = X(i) + '%'; dot.style.top = Y(it.values[i]) + '%';
      read.textContent = '';
      read.append(el('strong', null, it.label), at == null
        ? '. Peak: ' + opts.format(it.values[peakI]) + ' in ' + G.binLabel(bins[peakI]) + '.'
        : ', ' + G.binLabel(bins[i]) + ': ' + opts.format(it.values[i]) + opts.detail(it, i) + '.');
    };
    const pin = k => { pinned = cur = k; if (opts.onselect) opts.onselect(k); paint(); };
    picks.forEach((b, k) => {
      b.addEventListener('click', () => pin(k));
      b.addEventListener('pointerenter', () => { cur = k; paint(); });
      b.addEventListener('pointerleave', () => { cur = pinned; paint(); });
      b.addEventListener('focus', () => { cur = k; paint(); });
      b.addEventListener('blur', () => { cur = pinned; paint(); });
    });
    const binAt = e => { const r = plot.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n))); };
    plot.addEventListener('pointermove', e => {
      at = binAt(e);
      cross.setAttribute('x1', X(at)); cross.setAttribute('x2', X(at)); cross.setAttribute('visibility', 'visible');
      paint();
    });
    plot.addEventListener('pointerleave', () => { at = null; cross.setAttribute('visibility', 'hidden'); paint(); });
    plot.addEventListener('click', e => {
      const r = plot.getBoundingClientRect(), i = binAt(e), py = (e.clientY - r.top) / r.height * 100;
      let best = 0, bd = Infinity;
      items.forEach((it, k) => { const d = Math.abs(Y(it.values[i]) - py); if (d < bd) { bd = d; best = k; } });
      pin(best);
    });
    paint();
    const ticks = bins.map((b, i) => i).filter(i => bins[i].a0 % 20 === 0);
    // with a colour for each book, each line is also named at its end; the names are kept apart
    let ends = null;
    if (col) {
      const sep = 11, pos = items.map((it, k) => ({ k, y: Y(it.values[n - 1]) })).sort((a, b) => a.y - b.y);
      for (let i = 1; i < pos.length; i++) pos[i].y = Math.max(pos[i].y, pos[i - 1].y + sep);
      const over = pos.length ? pos[pos.length - 1].y - 96 : 0;
      if (over > 0) for (const q of pos) q.y -= over;
      ends = el('div', { class: 'ov-ends', 'aria-hidden': 'true' }, pos.map(q => el('span', { style: 'top:' + q.y + '%' },
        el('i', { class: 'swatch c' + col[q.k] }), items[q.k].short || items[q.k].label)));
    }
    return el('div', { class: 'overlay' },
      el('div', { class: 'ov-main' }, read,
        el('div', { class: 'ov-frame' + (col ? ' ends' : '') },
          el('div', { class: 'ov-ys', 'aria-hidden': 'true' }, ylabels), plot, ends,
          el('div', { class: 'mult-x ov-x', 'aria-hidden': 'true' }, ticks.map(i => el('span', { style: 'left:' + X(i) + '%' }, bins[i].a0))))),
      el('ol', { class: 'ov-list' }, picks.map((b, k) => el('li', null, b, items[k].open || null))));
  };

  const STEP = v => v <= 0 ? 0 : v === 1 ? 1 : v <= 3 ? 2 : v <= 7 ? 3 : 4;
  G.heatLegend = extra => el('div', { class: 'legend' },
    extra || null,
    [['1', 1], ['2–3', 2], ['4–7', 3], ['8 or more', 4]].map(x => el('span', { class: 'key' }, el('i', { class: 'swatch heat h' + x[1] }), x[0])));

  /* where and when: universities down, spans of years across */
  G.matrix = (rows, bins, opts) => {
    opts = Object.assign({ unit: 'courses' }, opts);
    const grid = el('div', { class: 'matrix', style: '--n:' + bins.length, role: 'table', 'aria-label': opts.label || 'Courses by university and period' });
    grid.append(el('div', { class: 'mx-corner', role: 'columnheader' }, opts.corner || ''));
    bins.forEach(b => grid.append(el('div', { class: 'mx-head', role: 'columnheader' }, b.a0 % 20 === 0 ? String(b.a0) : '')));
    for (const row of rows) {
      grid.append(el('div', { class: 'mx-label', role: 'rowheader' }, row.label));
      row.cells.forEach((c, i) => {
        const state = c.read ? 'h' + STEP(c.v) : 'none';
        grid.append(el('div', { class: 'mx-cell ' + state, role: 'cell',
          'data-tip': row.name + ', ' + G.binLabel(bins[i]) + '\n' + (c.read ? (c.v ? fmt(c.v) + ' ' + (c.v === 1 ? opts.unit.replace(/s$/, '') : opts.unit) : 'lists read; not named') : 'no list read') },
          el('span', { class: 'sr' }, c.read ? String(c.v) : 'no list')));
      });
    }
    return el('div', { class: 'scroll' }, grid);
  };

  /* coverage: one strip for each university, two half-cells for the terms of each year */
  G.coverageStrip = (u, y0, y1, W = 6) => {
    const D = G.D, H = 16, n = y1 - y0 + 1;
    const s = svg('svg', { class: 'cov', viewBox: '0 0 ' + n * W + ' ' + H, width: n * W, height: H, role: 'img',
      'aria-label': 'Coverage of ' + D.univ[u].name + ', ' + y0 + ' to ' + y1 });
    const best = new Map();   // year:half -> list (highest status wins)
    for (const li of D.listsByUniv[u]) {
      const l = D.lists[li];
      if (l.year < y0 || l.year > y1) continue;
      for (const half of l.term === 'A' ? [0, 1] : [l.term === 'S' ? 0 : 1]) {
        const k = l.year * 2 + half, cur = best.get(k);
        if (!cur || cur.status < l.status) best.set(k, l);
      }
    }
    for (const [k, l] of best) {
      const year = Math.floor(k / 2), half = k % 2;
      const cls = l.status >= 2 ? 'read' : l.status === 1 ? 'located' : 'none';
      s.append(svg('rect', { x: (year - y0) * W + half * (W / 2) + 0.25, y: 1.5, width: W / 2 - 0.5, height: H - 3, class: 'cov-' + cls,
        'data-tip': D.univ[u].name + ', ' + (l.term === 'A' ? year + ' (annual list)' : (half ? 'winter ' : 'summer ') + year) + '\n' + G.STATUS[l.status] + (l.status >= 2 ? ': ' + l.n + ' courses' : '') }));
    }
    return s;
  };
  G.coverageAxis = (y0, y1, W = 6) => {
    const n = y1 - y0 + 1;
    const s = svg('svg', { class: 'cov-axis', viewBox: '0 0 ' + n * W + ' 16', width: n * W, height: 16, 'aria-hidden': 'true' });
    for (let y = Math.ceil(y0 / 10) * 10; y <= y1; y += 10) {
      s.append(svg('line', { x1: (y - y0) * W, x2: (y - y0) * W, y1: 11, y2: 16, class: 'tick' }));
      if (y % 20 === 0) s.append(svg('text', { x: (y - y0) * W + 2, y: 10, class: 'axis-text' }, String(y)));
    }
    return s;
  };

  /* a table of counts shaded by size: subjects down, decades across */
  G.heatTable = (rowLabels, bins, values, caption) => {
    const flat = values.flat().filter(v => v > 0).sort((a, b) => a - b);
    const q = p => flat.length ? flat[Math.min(flat.length - 1, Math.floor(p * flat.length))] : 0;
    const cuts = [q(0.4), q(0.7), q(0.9)];
    const step = v => v <= 0 ? 0 : v <= cuts[0] ? 1 : v <= cuts[1] ? 2 : v <= cuts[2] ? 3 : 4;
    return el('div', { class: 'scroll' }, el('table', { class: 'data heat-table' },
      el('caption', null, caption),
      el('thead', null, el('tr', null, el('th', { scope: 'col' }, ''), bins.map(b => el('th', { scope: 'col', class: 'num' }, String(b.a))))),
      el('tbody', null, rowLabels.map((lab, r) => el('tr', null, el('th', { scope: 'row' }, lab),
        values[r].map(v => el('td', { class: 'num heat h' + step(v) }, v ? fmt(v) : '')))))));
  };
})();
