/* German Lecture Lists: data, counting rules, routing and shared interface pieces.
   Plain JavaScript, no framework (guidelines 14.4). Counting follows guidelines 13.11-13.14. */
(function () {
  'use strict';
  const G = window.GLL = {};
  const D = G.D = { ready: false, text: {}, listDetail: {} };

  /* ---------- DOM helpers -------------------------------------------------------------------- */
  function fill(e, attrs, kids) {
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.setAttribute('class', v);
      else if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'style') e.style.cssText = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return e;
  }
  const el = G.el = (tag, attrs, ...kids) => fill(document.createElement(tag), attrs, kids);
  const svg = G.svg = (tag, attrs, ...kids) => fill(document.createElementNS('http://www.w3.org/2000/svg', tag), attrs, kids);
  G.put = (parent, ...kids) => { for (const k of kids.flat(Infinity)) if (k != null && k !== false) parent.append(k); return parent; };
  const fmt = G.fmt = n => n.toLocaleString('en-GB');
  const pct = G.pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '–';
  const pad2 = n => (n < 10 ? '0' : '') + n;

  /* ---------- loading ------------------------------------------------------------------------- */
  async function getJSON(path) {
    const r = await fetch(path);
    if (!r.ok) throw new Error(path + ': ' + r.status);
    return r.json();
  }
  const once = {};
  const cached = (key, make) => once[key] || (once[key] = make());
  G.loadCore = () => cached('core', () => getJSON('data/core.json').then(init));
  G.init = core => init(core);   // for the tests, which have no page to fetch from
  G.loadSummaries = () => cached('sum', () => getJSON('data/summaries.json').then(a => { D.sum = a; }));
  G.loadPrinted = () => cached('printed', () => getJSON('data/printed.json').then(a => { D.printed = a; }));
  G.loadSeries = () => cached('series', () => getJSON('data/series.json').then(a => { D.series = a; }));
  G.loadTexts = u => cached('t:' + u, () => getJSON('data/texts/' + D.univ[u].id + '.json').then(t => {
    for (const row of t.c) D.text[row[0]] = { entry: row[1], img: row[2], ref: row[3], printedName: row[4], hours: row[5],
      lang: row[6], on: row[7], flags: row[8], reader: t.readers ? t.readers[row[9]] : '' };
    for (const row of t.l) D.listDetail[row[0]] = { shelfmark: row[1], vd: row[2], termPrinted: row[3] };
  }));
  G.loadAllTexts = async onStep => {
    let done = 0;
    await Promise.all(D.univ.map((_, u) => G.loadTexts(u).then(() => onStep && onStep(++done, D.univ.length))));
  };

  const MODES = G.MODES = ['mode not stated', 'public', 'private', 'privatissime'];
  const FORMS = G.FORMS = ['lecture', 'disputation', 'examination', 'form not stated'];
  const VERIF = G.VERIF = ['compared with the page image', 'machine-read text, not compared with the image',
    'another project’s transcription, not compared', 'a modern printed edition'];
  const REL = G.REL = ['text', 'alternative', 'supplement', 'opposed', 'mentioned'];
  const CONF = G.CONF = ['certain', 'probable', 'possible'];
  const STATUS = G.STATUS = ['no list known', 'located, not read', 'read', 'read', 'read and checked'];
  const TORDER = { S: 0, A: 1, W: 2 };

  function init(core) {
    D.release = core.release;
    D.classes = core.classes.map((c, i) => ({ id: c[0], label: c[1], bit: 1 << i }));
    D.univ = core.univ.map(u => ({ id: u[0], name: u[1] }));
    D.lists = core.lists.map(l => ({ id: l[0], u: l[1], year: l[2], term: l[3], status: l[4], lang: l[5], url: l[6],
      n: l[7], series: l[8] }));
    D.persons = core.persons.map(p => ({ id: p[0], name: p[1], born: p[2], died: p[3], gnd: p[4] }));
    D.works = core.works.map(w => ({ id: w[0], author: w[1], title: w[2], kind: w[3] }));
    D.C = core.courses;           // [list, person, classMask, mode, tense, form, named, verification, rep, faculty, n]
    D.links = core.links;         // [course, work, relation, confidence]
    const N = D.C.length;
    D.workIndex = new Map(D.works.map((w, i) => [w.id, i]));
    D.personIndex = new Map(D.persons.map((p, i) => [p.id, i]));
    D.univIndex = new Map(D.univ.map((u, i) => [u.id, i]));
    D.listIndex = new Map(D.lists.map((l, i) => [l.id, i]));
    D.linksOf = new Array(N);
    D.linksByWork = D.works.map(() => []);
    D.links.forEach((ln, i) => {
      (D.linksOf[ln[0]] || (D.linksOf[ln[0]] = [])).push(i);
      D.linksByWork[ln[1]].push(i);
    });
    D.members = new Map();
    D.coursesByPerson = D.persons.map(() => []);
    D.coursesByList = D.lists.map(() => []);
    for (let i = 0; i < N; i++) {
      const c = D.C[i];
      (D.members.get(c[8]) || D.members.set(c[8], []).get(c[8])).push(i);
      if (c[1] >= 0) D.coursesByPerson[c[1]].push(i);
      D.coursesByList[c[0]].push(i);
    }
    // a course printed in two lists counts once: its books and classes are those of all its records together
    D.repWorks = new Array(N);
    D.repMask = new Int32Array(N);
    D.reps = [];
    for (const [r, ms] of D.members) {
      const best = new Map();
      let mask = 0;
      for (const i of ms) {
        mask |= D.C[i][2];
        for (const li of D.linksOf[i] || []) {
          const ln = D.links[li];
          if (ln[2] > 1) continue;                       // text and alternative count (13.11)
          if (!best.has(ln[1]) || best.get(ln[1]) > ln[3]) best.set(ln[1], ln[3]);
        }
      }
      D.repMask[r] = mask;
      if (best.size) D.repWorks[r] = [...best];
      D.reps.push(r);
    }
    D.reps.sort((a, b) => a - b);
    D.listsByUniv = D.univ.map(() => []);
    D.readYears = D.univ.map(() => new Set());
    let y0 = 9999, y1 = 0;
    D.lists.forEach((l, i) => {
      D.listsByUniv[l.u].push(i);
      if (l.status >= 2) { D.readYears[l.u].add(l.year); y0 = Math.min(y0, l.year); y1 = Math.max(y1, l.year); }
    });
    D.yearMin = y0; D.yearMax = y1;
    D.CORE = [1660, y1];
    D.maskOf = ids => ids.reduce((m, id) => m | D.classes.find(c => c.id === id).bit, 0);
    D.ETHNAT = D.maskOf(['ethics', 'practical-philosophy', 'natural-law']);
    D.ready = true;
    return D;
  }

  /* ---------- labels -------------------------------------------------------------------------- */
  G.termLabel = l => l.term === 'S' ? 'summer ' + l.year : l.term === 'W' ? 'winter ' + l.year + '/' + pad2((l.year + 1) % 100)
    : l.year + ' (annual list)';
  G.termShort = l => l.term === 'S' ? l.year + ' S' : l.term === 'W' ? l.year + '/' + pad2((l.year + 1) % 100) + ' W' : l.year + ' A';
  G.termKey = l => l.year * 3 + TORDER[l.term];
  G.courseId = i => D.lists[D.C[i][0]].id + '-' + pad2(D.C[i][10]);
  G.classLabels = mask => D.classes.filter(c => mask & c.bit).map(c => c.label);
  G.personName = p => p < 0 ? 'teacher not named' : D.persons[p].name;
  G.personDates = p => { const x = D.persons[p]; return x.born || x.died ? ' (' + (x.born || '?') + '–' + (x.died || '?') + ')' : ''; };
  G.workLabel = w => {
    const x = D.works[w];
    return x.kind === 'author-only' ? x.author.split(';')[0].split(',')[0] + ' (book not determined)' : x.author + ', ' + x.title;
  };
  G.workAuthorShort = w => D.works[w].author.split(';')[0].split(',')[0].replace(/^\[|\]$/g, '');

  /* ---------- counting (guidelines 13.11-13.14) ------------------------------------------------ */
  // F: {y0, y1, mask (0 = every subject), univ (-1 = all), noPrivate, imageOnly, maxConf (0 certain, 1 probable, 2 author only)}
  G.eligible = (r, F) => {
    const c = D.C[r], L = D.lists[c[0]];
    if (L.year < F.y0 || L.year > F.y1) return false;
    if (F.mask && !(D.repMask[r] & F.mask)) return false;
    if (F.univ >= 0 && L.u !== F.univ) return false;
    if (F.noPrivate && c[3] >= 2) return false;
    if (F.imageOnly && c[7] !== 0) return false;
    return true;
  };
  const ok = (conf, F) => conf <= F.maxConf || (conf === 2 && !!F.authorOnly);
  G.denominators = F => {
    const us = new Set();
    let lists = 0, courses = 0, naming = 0;
    for (const l of D.lists) {
      if (l.status < 2 || l.year < F.y0 || l.year > F.y1) continue;
      if (F.univ >= 0 && l.u !== F.univ) continue;
      lists++; us.add(l.u);
    }
    for (const r of D.reps) {
      if (!G.eligible(r, F)) continue;
      courses++;
      const ws = D.repWorks[r];
      if (ws && ws.some(x => ok(x[1], F))) naming++;
    }
    return { lists, univs: us.size, courses, naming };
  };
  // one row per book (or per author): courses, universities, first and last year
  G.rank = (F, byAuthor) => {
    const rows = new Map();
    for (const r of D.reps) {
      const ws = D.repWorks[r];
      if (!ws || !G.eligible(r, F)) continue;
      const L = D.lists[D.C[r][0]];
      const seen = new Set();
      for (const [w, conf] of ws) {
        if (!ok(conf, F)) continue;
        const key = byAuthor ? D.works[w].author : w;
        if (seen.has(key)) continue;
        seen.add(key);
        let row = rows.get(key);
        if (!row) rows.set(key, row = { key, w, courses: 0, univs: new Set(), first: 9999, last: 0, works: new Set() });
        row.courses++; row.univs.add(L.u); row.works.add(w);
        if (L.year < row.first) row.first = L.year;
        if (L.year > row.last) row.last = L.year;
      }
    }
    return [...rows.values()];
  };
  G.bins = (y0, y1, size) => {
    const out = [];
    for (let a = Math.floor(y0 / size) * size; a <= y1; a += size) out.push({ a: Math.max(a, y0), b: Math.min(a + size - 1, y1), a0: a });
    return out;
  };
  // per bin: courses naming each of the given books, universities naming them, and the denominators
  G.series = (keys, F, size, byAuthor) => {
    const bins = G.bins(F.y0, F.y1, size);
    const idx = y => Math.floor((y - bins[0].a0) / size);
    const per = new Map(keys.map(k => [k, bins.map(() => ({ courses: 0, univs: new Set() }))]));
    const den = bins.map(() => ({ univs: new Set(), courses: 0 }));
    for (const l of D.lists) {
      if (l.status >= 2 && l.year >= F.y0 && l.year <= F.y1 && (F.univ < 0 || l.u === F.univ)) den[idx(l.year)].univs.add(l.u);
    }
    for (const r of D.reps) {
      if (!G.eligible(r, F)) continue;
      const L = D.lists[D.C[r][0]], b = idx(L.year);
      den[b].courses++;
      const ws = D.repWorks[r];
      if (!ws) continue;
      const seen = new Set();
      for (const [w, conf] of ws) {
        if (!ok(conf, F)) continue;
        const key = byAuthor ? D.works[w].author : w;
        const s = per.get(key);
        if (!s || seen.has(key)) continue;
        seen.add(key);
        s[b].courses++; s[b].univs.add(L.u);
      }
    }
    return { bins, per, den };
  };
  G.binLabel = b => b.a === b.b ? String(b.a) : b.a + '–' + String(b.b).slice(2);

  /* ---------- tooltip --------------------------------------------------------------------------- */
  const tip = document.getElementById('tip');
  function showTip(target, x, y) {
    tip.textContent = '';
    for (const line of target.getAttribute('data-tip').split('\n')) tip.append(el('div', { text: line }));
    tip.hidden = false;
    const w = tip.offsetWidth, hgt = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x + 14)) + 'px';
    tip.style.top = (y + hgt + 24 > window.innerHeight ? y - hgt - 12 : y + 16) + 'px';
  }
  document.addEventListener('pointermove', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t) showTip(t, e.clientX, e.clientY); else tip.hidden = true;
  });
  document.addEventListener('focusin', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t) { const r = t.getBoundingClientRect(); showTip(t, r.left, r.bottom); }
  });
  document.addEventListener('focusout', () => { tip.hidden = true; });
  window.addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

  /* ---------- copy as CSV (the page cannot start a download inside every viewer) ------------------ */
  G.csv = rows => rows.map(r => r.map(v => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\n');
  G.copyButton = (label, makeRows) => {
    const status = el('span', { class: 'copy-status', role: 'status' });
    const btn = el('button', { type: 'button', class: 'btn', onclick: async () => {
      const text = G.csv(makeRows());
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = 'Copied ' + fmt(text.split('\n').length - 1) + ' rows.';
      } catch (err) {
        status.textContent = '';
        const ta = el('textarea', { class: 'copy-area', readonly: true, 'aria-label': 'CSV text to copy' });
        ta.value = text;
        wrap.append(ta);
        ta.select();
      }
    } }, label);
    const wrap = el('span', { class: 'copy' }, btn, status);
    return wrap;
  };

  /* ---------- a sortable, paged table -------------------------------------------------------------- */
  // columns: [{label, value(row) -> sortable value, cell(row) -> node or string, num, title}]
  G.table = (columns, rows, opts) => {
    opts = Object.assign({ pageSize: 50, sort: -1, dir: -1, caption: '', empty: 'Nothing found.' }, opts);
    let sort = opts.sort, dir = opts.dir, page = 0;
    const wrap = el('div', { class: 'tablewrap' });
    const draw = () => {
      let rs = rows;
      if (sort >= 0) {
        const val = columns[sort].value;
        rs = rows.slice().sort((a, b) => {
          const x = val(a), y = val(b);
          return (x < y ? -1 : x > y ? 1 : 0) * dir;
        });
      }
      const pages = Math.max(1, Math.ceil(rs.length / opts.pageSize));
      page = Math.min(page, pages - 1);
      const shown = rs.slice(page * opts.pageSize, (page + 1) * opts.pageSize);
      const head = el('tr', null, columns.map((c, i) => el('th', { scope: 'col', class: c.num ? 'num' : null,
        'aria-sort': sort === i ? (dir > 0 ? 'ascending' : 'descending') : null },
        c.value ? el('button', { type: 'button', class: 'th-sort', title: c.title || 'Sort by this column', onclick: () => {
          if (sort === i) dir = -dir; else { sort = i; dir = c.num ? -1 : 1; }
          page = 0; draw();
        } }, c.label, sort === i ? el('span', { class: 'arrow', 'aria-hidden': 'true' }, dir > 0 ? ' ▲' : ' ▼') : null) : c.label)));
      const body = el('tbody', null, shown.map((r, k) => el('tr', { class: opts.rowClass ? opts.rowClass(r) : null },
        columns.map(c => el('td', { class: c.num ? 'num' : (c.cls || (c.label === 'Book' || c.label === 'Teacher' ? 'name' : null)) }, c.cell ? c.cell(r, page * opts.pageSize + k) : c.value(r))))));
      const table = el('table', { class: 'data' }, opts.caption ? el('caption', null, opts.caption) : null, el('thead', null, head), body);
      wrap.textContent = '';
      wrap.append(el('div', { class: 'scroll' }, table));
      if (!rs.length) wrap.append(el('p', { class: 'muted' }, opts.empty));
      if (pages > 1) {
        wrap.append(el('div', { class: 'pager' },
          el('button', { type: 'button', class: 'btn', disabled: page === 0, onclick: () => { page--; draw(); } }, 'Previous'),
          el('span', null, 'Rows ' + fmt(page * opts.pageSize + 1) + '–' + fmt(Math.min(rs.length, (page + 1) * opts.pageSize)) + ' of ' + fmt(rs.length)),
          el('button', { type: 'button', class: 'btn', disabled: page >= pages - 1, onclick: () => { page++; draw(); } }, 'Next')));
      }
    };
    draw();
    wrap.sorted = () => {
      if (sort < 0) return rows;
      const val = columns[sort].value;
      return rows.slice().sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * dir; });
    };
    return wrap;
  };

  /* ---------- form controls ------------------------------------------------------------------------- */
  G.select = (id, label, options, value, onchange) => {
    const s = el('select', { id, onchange: () => onchange(s.value) }, options.map(o => el('option', { value: o[0], selected: String(o[0]) === String(value) }, o[1])));
    return el('label', { class: 'field', for: id }, el('span', null, label), s);
  };
  G.check = (id, label, value, onchange) => {
    const c = el('input', { type: 'checkbox', id, checked: value, onchange: () => onchange(c.checked) });
    return el('label', { class: 'check', for: id }, c, el('span', null, label));
  };
  // two sliders and presets for a span of years
  G.years = (id, state, onchange) => {
    const lo = D.yearMin, hi = D.yearMax;
    const out = el('output', { class: 'years-out', for: id + '-from ' + id + '-to' });
    const from = el('input', { type: 'range', id: id + '-from', min: lo, max: hi, value: state.y0, 'aria-label': 'From year' });
    const to = el('input', { type: 'range', id: id + '-to', min: lo, max: hi, value: state.y1, 'aria-label': 'To year' });
    const show = () => { out.textContent = state.y0 + '–' + state.y1; };
    const set = (a, b, fire) => {
      state.y0 = Math.min(a, b); state.y1 = Math.max(a, b);
      from.value = state.y0; to.value = state.y1; show();
      if (fire) onchange();
    };
    from.addEventListener('input', () => set(+from.value, Math.max(+from.value, state.y1), true));
    to.addEventListener('input', () => set(Math.min(+to.value, state.y0), +to.value, true));
    const presets = [[1660, 1699], [1700, 1749], [1750, hi], [1660, hi], [lo, hi]];
    show();
    return el('fieldset', { class: 'years' }, el('legend', null, 'Years'), out,
      el('div', { class: 'years-sliders' }, el('label', { for: id + '-from' }, 'from'), from, el('label', { for: id + '-to' }, 'to'), to),
      el('div', { class: 'chips' }, presets.map(p => el('button', { type: 'button', class: 'chip', onclick: () => set(p[0], p[1], true) },
        p[0] === lo && p[1] === hi ? 'All years' : p[0] + '–' + p[1]))));
  };
  G.classOptions = () => [['0', 'All subjects'], [String(D.ETHNAT), 'Ethics and natural law']]
    .concat(D.classes.map(c => [String(c.bit), c.label]));
  G.univOptions = () => [['-1', 'All universities']].concat(D.univ.map((u, i) => [String(i), u.name]));

  /* ---------- routing: plain #names only ------------------------------------------------------------- */
  const routes = [];
  G.route = (name, section, fn) => routes.push({ name, section, fn });
  const home = document.getElementById('home'), page = document.getElementById('page');
  let token = 0;
  async function go() {
    const name = decodeURIComponent(location.hash.replace(/^#/, '')) || 'home';
    const my = ++token;
    let r = routes.find(x => x.name === name), arg = null;
    if (!r) {
      r = routes.filter(x => x.name.endsWith('-') && name.startsWith(x.name)).sort((a, b) => b.name.length - a.name.length)[0];
      if (r) arg = name.slice(r.name.length);
    }
    if (!r) r = routes.find(x => x.name === 'home');
    for (const a of document.querySelectorAll('#nav a')) {
      if (a.getAttribute('href') === '#' + r.section) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    tip.hidden = true;
    if (r.name === 'home') {
      home.hidden = false; page.hidden = true; page.textContent = '';
    } else {
      home.hidden = true; page.hidden = false;
      page.textContent = '';
      page.append(el('p', { class: 'muted loading' }, 'Loading the data…'));
    }
    try {
      await G.loadCore();
      if (my !== token) return;
      const box = r.name === 'home' ? home : el('div');
      await r.fn(box, arg);
      if (my !== token) return;
      if (r.name !== 'home') { page.textContent = ''; page.append(box); }
      window.scrollTo(0, 0);
    } catch (err) {
      if (my !== token) return;
      page.hidden = false;
      page.textContent = '';
      page.append(el('p', { class: 'error' }, 'The data could not be loaded (' + err.message + '). Reload the page to try again.'));
    }
  }
  G.go = go;
  G.start = () => {
    // the skip link moves the focus to the content; it is not the name of a view, so the address is left alone
    const skip = document.querySelector('a.skip');
    if (skip) skip.addEventListener('click', e => { e.preventDefault(); document.getElementById('view').focus(); });
    window.addEventListener('hashchange', go);
    go();
  };
  G.link = (hash, text, cls) => el('a', { href: '#' + hash, class: cls || null }, text);
  G.ext = (url, text) => el('a', { href: url, target: '_blank', rel: 'noopener' }, text);
})();
