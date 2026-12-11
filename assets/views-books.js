/* German Lecture Lists: views for books (home, search, one book, popular books, trends). */
(function () {
  'use strict';
  const G = window.GLL, D = G.D, el = G.el, fmt = G.fmt;
  const S = G.S = {};
  const state = (name, make) => S[name] || (S[name] = make());
  const fold = G.fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
  const matches = (hay, q) => fold(q).split(/\s+/).filter(Boolean).every(t => hay.includes(t));
  const whole = () => ({ y0: D.yearMin, y1: D.yearMax, mask: 0, univ: -1, noPrivate: false, imageOnly: false, maxConf: 2 });
  const core = () => ({ y0: D.CORE[0], y1: D.CORE[1], mask: 0, univ: -1, noPrivate: false, imageOnly: false, maxConf: 1 });
  const byShare = (a, b) => b.univs.size - a.univs.size || b.courses - a.courses || a.first - b.first;
  const workLink = w => {
    const x = D.works[w];
    return x.kind === 'author-only'
      ? G.link('work-' + x.id, [G.workAuthorShort(w), el('span', { class: 'muted' }, ' (book not determined)')])
      : G.link('work-' + x.id, [x.author + ', ', el('cite', null, x.title)]);
  };
  G.workLink = workLink;
  const decadeValues = (w, F) => {
    const s = G.series([w], F, 10, false);
    return s.per.get(w).map(b => b.courses);
  };

  /* the subject and years of a table are kept in the address, as a plain name: popular-natural-law-1700-1749 */
  const classKey = mask => mask === 0 ? 'all' : mask === D.ETHNAT ? 'ethics-and-natural-law' : (D.classes.find(c => c.bit === mask) || { id: 'all' }).id;
  const maskOfKey = key => key === 'all' ? 0 : key === 'ethics-and-natural-law' ? D.ETHNAT : (D.classes.find(c => c.id === key) || { bit: null }).bit;
  const parseChoice = arg => {
    const m = /^([a-z-]+?)-(\d{4})-(\d{4})(?:-at-([a-z0-9-]+))?$/.exec(arg || '');
    if (!m) return null;
    const mask = maskOfKey(m[1]);
    if (mask == null) return null;
    const clamp = y => Math.max(D.yearMin, Math.min(D.yearMax, y));
    const a = clamp(+m[2]), z = clamp(+m[3]), u = m[4] ? D.univIndex.get(m[4]) : null;
    return { mask, y0: Math.min(a, z), y1: Math.max(a, z), univ: u == null ? -1 : u };
  };
  const setHash = h => {
    try { if (location.hash !== '#' + h) history.replaceState(null, '', '#' + h); } catch (e) { /* the address stays as it was */ }
  };

  /* books chosen for comparison on the Trends page; remembered in this browser where it allows */
  const MAX_CHOSEN = 12;
  const loadChosen = () => {
    try { return JSON.parse(localStorage.getItem('gll-chosen') || '[]').map(id => D.workIndex.get(id)).filter(w => w != null).slice(0, MAX_CHOSEN); }
    catch (e) { return []; }
  };
  const saveChosen = ws => {
    try { localStorage.setItem('gll-chosen', JSON.stringify(ws.map(w => D.works[w].id))); } catch (e) { /* not remembered */ }
  };
  const trendState = () => state('trend', () => ({ y0: D.CORE[0], y1: D.CORE[1], mask: D.ETHNAT, measure: 'share', size: 10, shared: true,
    view: 'panels', books: 'top', chosen: loadChosen(), sel: 0 }));

  /* ---------- home ------------------------------------------------------------------------------------ */
  G.route('home', 'home', async () => {
    const input = document.getElementById('q-home'), list = document.getElementById('home-suggest');
    if (!input.dataset.ready) {
      input.dataset.ready = '1';
      const index = D.works.map((w, i) => ({ hay: fold(w.author + ' ' + w.title), kind: 'Book', label: G.workLabel(i), hash: 'work-' + w.id, n: D.linksByWork[i].length }))
        .concat(D.persons.map((p, i) => ({ hay: fold(p.name), kind: 'Teacher', label: p.name + G.personDates(i), hash: 'teacher-' + p.id, n: D.coursesByPerson[i].length })))
        .concat(D.univ.map(u => ({ hay: fold(u.name), kind: 'University', label: u.name, hash: 'university-' + u.id, n: 1e6 })));
      const suggest = () => {
        const q = input.value.trim();
        list.textContent = '';
        if (q.length < 2) return [];
        const hits = index.filter(x => matches(x.hay, q)).sort((a, b) => b.n - a.n).slice(0, 8);
        for (const h of hits) list.append(el('li', null, G.link(h.hash, [el('span', { class: 'kind' }, h.kind), h.label])));
        if (!hits.length) list.append(el('li', { class: 'muted' }, 'No book, teacher or university of that name. Press Enter to search the course records.'));
        return hits;
      };
      input.addEventListener('input', suggest);
      document.getElementById('home-search').addEventListener('submit', e => {
        e.preventDefault();
        const q = input.value.trim(), hits = suggest();
        if (!q) return;
        if (hits.length && hits[0].kind === 'Book') { state('works', () => ({ q: '', mask: 0 })).q = q; location.hash = 'works'; }
        else if (hits.length) location.hash = hits[0].hash;
        else { G.coursesState().q = q; location.hash = 'courses'; }
      });
    }
    const top = document.getElementById('home-top');
    top.textContent = '';
    for (const [label, ids] of [['Ethics', ['ethics', 'practical-philosophy']], ['Natural law', ['natural-law']]]) {
      const F = Object.assign(core(), { mask: D.maskOf(ids) });
      const rows = G.rank(F, false).filter(r => D.works[r.w].kind !== 'author-only').sort(byShare).slice(0, 5);
      G.put(top, el('section', { class: 'toplist' },
        el('h2', null, label + ', ' + F.y0 + '–' + F.y1),
        el('ol', null, rows.map(r => el('li', null, workLink(r.w), el('span', { class: 'muted' }, ' ' + fmt(r.courses) + ' courses at ' + r.univs.size + ' universities'))))));
    }
    G.put(top, el('p', { class: 'more' }, G.link('popular', 'All subjects and periods')));
  });

  /* ---------- books: search and list -------------------------------------------------------------------- */
  G.route('works', 'works', async box => {
    const st = state('works', () => ({ q: '', mask: 0 }));
    const holder = el('div');
    const draw = () => {
      const F = Object.assign(whole(), { mask: st.mask });
      const stats = new Map(G.rank(F, false).map(r => [r.w, r]));
      const q = st.q.trim();
      const rows = D.works.map((w, i) => ({ w: i, hay: fold(w.author + ' ' + w.title), s: stats.get(i) }))
        .filter(r => (!q || matches(r.hay, q)) && (r.s || (!st.mask && !q) || (q && !st.mask)));
      const t = G.table([
        { label: 'Book', value: r => fold(G.workLabel(r.w)), cell: r => workLink(r.w) },
        { label: 'Courses', num: true, value: r => r.s ? r.s.courses : 0, cell: r => fmt(r.s ? r.s.courses : 0) },
        { label: 'Universities', num: true, value: r => r.s ? r.s.univs.size : 0 },
        { label: 'First', num: true, value: r => r.s ? r.s.first : 9999, cell: r => r.s ? r.s.first : '' },
        { label: 'Last', num: true, value: r => r.s ? r.s.last : 0, cell: r => r.s ? r.s.last : '' },
        { label: 'By decade, 1660–' + D.yearMax, cell: r => r.s ? G.spark(decadeValues(r.w, Object.assign(whole(), { y0: 1660, mask: st.mask }))) : '' },
      ], rows, { sort: 1, dir: -1, pageSize: 40, empty: 'No book of that name is identified in the lists read.' });
      holder.textContent = '';
      G.put(holder, el('p', { class: 'muted' }, fmt(rows.length) + (q ? ' books match.' : ' books and authors are named in the lists read.')), t);
      if (q) G.put(holder, el('p', null, el('button', { type: 'button', class: 'btn', onclick: () => { G.coursesState().q = q; location.hash = 'courses'; } },
        'Search every course record for “' + q + '”')));
    };
    const input = el('input', { type: 'search', id: 'q-works', value: st.q, placeholder: 'Author or title', autocomplete: 'off',
      oninput: () => { st.q = input.value; draw(); } });
    G.put(box, el('h1', null, 'Books'),
      el('p', { class: 'lede' }, 'Every book and author named as the text of a course. Choose one to see where and when it was lectured on.'),
      el('div', { class: 'controls' },
        el('label', { class: 'field grow', for: 'q-works' }, el('span', null, 'Search'), input),
        G.select('works-class', 'Subject of the course', G.classOptions(), st.mask, v => { st.mask = +v; draw(); })),
      holder);
    draw();
  });

  /* ---------- one book: where and when ------------------------------------------------------------------- */
  G.route('work-', 'works', async (box, id) => {
    const w = D.workIndex.get(id);
    if (w == null) { G.put(box, el('h1', null, 'Book not found'), el('p', null, G.link('works', 'All books'))); return; }
    await Promise.all([G.loadPrinted(), G.loadSummaries()]);
    const x = D.works[w], st = state('work', () => ({ inferred: true }));
    const holder = el('div');
    // one row for each course (a course printed in two lists counts once)
    const byRep = new Map();
    for (const li of D.linksByWork[w]) {
      const ln = D.links[li], r = D.C[ln[0]][8];
      const cur = byRep.get(r);
      if (!cur || ln[2] < cur.rel || (ln[2] === cur.rel && ln[3] < cur.conf)) byRep.set(r, { r, course: ln[0], li, rel: ln[2], conf: ln[3] });
    }
    const all = [...byRep.values()].map(o => Object.assign(o, { L: D.lists[D.C[o.r][0]] })).sort((a, b) => G.termKey(a.L) - G.termKey(b.L) || a.r - b.r);
    const draw = () => {
      const maxConf = x.kind === 'author-only' ? 2 : st.inferred ? 1 : 0;
      const counted = all.filter(o => o.rel <= 1 && o.conf <= maxConf);
      holder.textContent = '';
      if (!counted.length) {
        G.put(holder, el('p', null, 'No course in the lists read follows this book' + (st.inferred ? '.' : ' by title.')));
      } else {
        const us = [...new Set(counted.map(o => o.L.u))];
        const first = counted[0].L, last = counted[counted.length - 1].L;
        const titled = counted.filter(o => o.conf === 0).length;
        G.put(holder, el('p', { class: 'summary' },
          el('strong', null, fmt(counted.length) + (counted.length === 1 ? ' course' : ' courses')), ' announced at ',
          el('strong', null, us.length + (us.length === 1 ? ' university' : ' universities')), ', from ' + G.termLabel(first) + ' (' + D.univ[first.u].name + ') to ' +
          G.termLabel(last) + ' (' + D.univ[last.u].name + ').',
          x.kind === 'author-only' ? '' : ' ' + fmt(titled) + ' name the title; ' + fmt(counted.length - titled) + ' name the author alone.'));
        // where and when
        const y0 = Math.max(D.yearMin, Math.min(1660, Math.floor(first.year / 10) * 10)), y1 = D.yearMax;
        const start = first.year >= 1670 ? Math.floor(first.year / 10) * 10 - 10 : y0;
        const bins = G.bins(Math.max(start, D.yearMin), y1, 5);
        const bi = y => Math.floor((y - bins[0].a0) / 5);
        const firstAt = new Map();
        for (const o of counted) if (!firstAt.has(o.L.u)) firstAt.set(o.L.u, o);
        const order = us.slice().sort((a, b) => G.termKey(firstAt.get(a).L) - G.termKey(firstAt.get(b).L));
        const rows = order.map(u => {
          const cells = bins.map(b => ({ v: 0, read: false }));
          for (const y of D.readYears[u]) if (y >= bins[0].a && y <= y1) cells[bi(y)].read = true;
          for (const o of counted) if (o.L.u === u && o.L.year >= bins[0].a) cells[bi(o.L.year)].v++;
          return { name: D.univ[u].name, label: G.link('university-' + D.univ[u].id, D.univ[u].name), cells };
        });
        const silent = D.univ.map((u, i) => i).filter(u => !us.includes(u) && [...D.readYears[u]].some(y => y >= first.year && y <= last.year));
        G.put(holder, el('figure', { class: 'card' },
          el('figcaption', null, el('h2', null, 'Where and when'), el('p', { class: 'muted' }, 'Courses announced on this book at each university, in spans of five years.')),
          G.matrix(rows, bins, { label: 'Courses on ' + G.workLabel(w) + ' by university and period' }),
          G.heatLegend([el('span', { class: 'key' }, el('i', { class: 'swatch mx-none' }), 'no list read'), el('span', { class: 'key' }, el('i', { class: 'swatch heat h0' }), 'lists read, not named')]),
          silent.length ? el('p', { class: 'muted small' }, 'Lists of ' + first.year + '–' + last.year + ' were also read, without this book being named, at: ' + silent.map(u => D.univ[u].name).join(', ') + '.') : null));
        // by decade
        const dec = G.bins(Math.max(D.yearMin, Math.floor(first.year / 10) * 10), y1, 10);
        const dv = dec.map(() => 0);
        for (const o of counted) dv[Math.floor((o.L.year - dec[0].a0) / 10)]++;
        if (dec.length > 1) G.put(holder, el('figure', { class: 'card' },
          el('figcaption', null, el('h2', null, 'Courses by decade')),
          G.columns(dec, [{ name: 'Courses', values: dv }], { height: 130 })));
        // first and last at each university
        const perU = order.map(u => {
          const os = counted.filter(o => o.L.u === u);
          return { u, n: os.length, first: os[0].L, last: os[os.length - 1].L, teachers: new Set(os.map(o => D.C[o.r][1]).filter(p => p >= 0)).size };
        });
        G.put(holder, el('section', null, el('h2', null, 'First and last term at each university'),
          G.table([
            { label: 'University', value: r => D.univ[r.u].name, cell: r => G.link('university-' + D.univ[r.u].id, D.univ[r.u].name) },
            { label: 'First named', value: r => G.termKey(r.first), cell: r => G.termLabel(r.first) },
            { label: 'Last named', value: r => G.termKey(r.last), cell: r => G.termLabel(r.last) },
            { label: 'Courses', num: true, value: r => r.n },
            { label: 'Teachers', num: true, value: r => r.teachers },
          ], perU, { sort: 1, dir: 1, pageSize: 60 })));
      }
      // every course naming it
      const relText = o => o.rel > 1 ? G.REL[o.rel] : o.conf === 0 ? (o.rel === 1 ? 'title named, as an alternative' : 'title named')
        : o.conf === 1 ? 'author named; book inferred' : 'author named';
      const cols = [
        { label: 'Term', cls: 'nowrap', value: o => G.termKey(o.L), cell: o => G.link('course-' + G.courseId(o.course), G.termLabel(o.L)) },
        { label: 'University', value: o => D.univ[o.L.u].name },
        { label: 'Teacher', value: o => fold(G.personName(D.C[o.r][1])), cell: o => D.C[o.r][1] >= 0 ? G.link('teacher-' + D.persons[D.C[o.r][1]].id, G.personName(D.C[o.r][1])) : el('span', { class: 'muted' }, 'not named') },
        { label: 'Subject', cell: o => G.classLabels(D.repMask[o.r]).join(', ') },
        { label: 'As printed', cls: 'printed', cell: o => { const t = D.printed[o.li];
          return t.startsWith('[summary] ') ? el('span', { class: 'not-printed' }, 'Entry not transcribed. Summary: ' + t.slice(10)) : t; } },
        { label: 'Basis', value: o => o.rel * 10 + o.conf, cell: o => relText(o) },
      ];
      const t = G.table(cols, all, { sort: 0, dir: 1, pageSize: 25 });
      G.put(holder, el('section', null, el('h2', null, 'Courses naming it'),
        el('p', { class: 'muted' }, fmt(all.length) + ' courses in all. Each term links to the record, with the whole entry and the page image.'),
        t,
        G.copyButton('Copy this table as CSV', () => [['term', 'university', 'teacher', 'subject', 'as_printed', 'basis', 'record']]
          .concat(t.sorted().map(o => [G.termLabel(o.L), D.univ[o.L.u].name, G.personName(D.C[o.r][1]), G.classLabels(D.repMask[o.r]).join('; '),
            D.printed[o.li], relText(o), G.courseId(o.course)])))));
    };
    const others = D.works.map((y, i) => i).filter(i => i !== w && D.works[i].author === x.author);
    G.put(box, 
      el('p', { class: 'crumb' }, G.link('works', 'Books')),
      el('h1', null, x.kind === 'author-only' ? [G.workAuthorShort(w), el('span', { class: 'muted' }, ' (book not determined)')] : [el('span', { class: 'author' }, x.author), el('cite', null, x.title)]),
      el('p', { class: 'lede' }, x.kind === 'author-only'
        ? 'The lists name this author without a title, and the subject of the course does not settle which book is meant.' + (x.author.includes(';') ? ' More than one author of the name is possible: ' + x.author + '.' : '')
        : 'The identification is provisional: the title is given as the lists name it and has not yet been confirmed in a library catalogue.'),
      x.kind === 'author-only' ? null : el('div', { class: 'controls' },
        G.check('work-inferred', 'Count courses that name the author alone, where the subject points to this book', st.inferred, v => { st.inferred = v; draw(); }),
        el('button', { type: 'button', class: 'btn', onclick: () => {
          const t = trendState();
          t.chosen = t.chosen.filter(i => i !== w).concat(w).slice(-MAX_CHOSEN);
          t.books = 'chosen'; t.mask = 0; t.sel = t.chosen.length - 1;
          saveChosen(t.chosen);
          location.hash = 'trends';
        } }, 'Compare with other books')),
      holder,
      others.length ? el('section', null, el('h2', null, 'Other entries for this author'), el('ul', { class: 'plain' }, others.map(i => el('li', null, workLink(i))))) : null);
    draw();
  });

  /* ---------- popular books ------------------------------------------------------------------------------ */
  const popState = () => state('pop', () => ({ y0: D.CORE[0], y1: D.CORE[1], mask: D.ETHNAT, univ: -1, noPrivate: false, imageOnly: false,
    inferred: true, authorOnly: false, byAuthor: false }));
  G.popState = popState;
  const popular = async (box, arg) => {
    const st = popState();
    Object.assign(st, parseChoice(arg) || {});
    const holder = el('div');
    const draw = () => {
      setHash('popular-' + classKey(st.mask) + '-' + st.y0 + '-' + st.y1 + (st.univ >= 0 ? '-at-' + D.univ[st.univ].id : ''));
      const F = { y0: st.y0, y1: st.y1, mask: st.mask, univ: st.univ, noPrivate: st.noPrivate, imageOnly: st.imageOnly, maxConf: st.inferred ? 1 : 0, authorOnly: st.authorOnly };
      const den = G.denominators(F);
      const rows = G.rank(F, st.byAuthor);
      rows.sort(byShare);
      rows.forEach((r, i) => { r.rank = i + 1; });
      const size = st.y1 - st.y0 >= 60 ? 10 : 5;
      const keys = rows.slice(0, 400).map(r => r.key);
      const ser = keys.length ? G.series(keys, F, size, st.byAuthor) : null;
      const name = r => st.byAuthor ? r.key.replace(/^\[|\]$/g, '') : G.workLabel(r.w);
      const cols = [
        { label: '#', num: true, value: r => r.rank },
        { label: st.byAuthor ? 'Author' : 'Book', value: r => fold(name(r)),
          cell: r => st.byAuthor ? el('span', null, name(r), el('span', { class: 'muted small' }, ' ' + [...r.works].length + ([...r.works].length === 1 ? ' book' : ' books'))) : workLink(r.w) },
        { label: 'Universities', num: true, title: 'Universities at which it was named, of those with a list read in the period', value: r => r.univs.size,
          cell: r => el('span', { class: 'share' }, el('span', { class: 'share-n' }, r.univs.size + ' of ' + den.univs),
            el('span', { class: 'meter', 'aria-hidden': 'true' }, el('i', { style: 'width:' + (den.univs ? 100 * r.univs.size / den.univs : 0) + '%' }))) },
        { label: 'Courses', num: true, value: r => r.courses, cell: r => fmt(r.courses) },
        { label: 'First', num: true, value: r => r.first },
        { label: 'Last', num: true, value: r => r.last },
        { label: 'Courses, by ' + (size === 10 ? 'decade' : 'five years'), cell: r => ser && ser.per.get(r.key) ? G.spark(ser.per.get(r.key).map(b => b.courses)) : '' },
      ];
      const t = G.table(cols, rows, { sort: 0, dir: 1, pageSize: 25, empty: 'No book is named in the lists read for this choice.' });
      holder.textContent = '';
      G.put(holder, 
        el('p', { class: 'summary' }, el('strong', null, st.y0 + '–' + st.y1 + ': '), fmt(den.lists) + ' lists read at ' + den.univs + (den.univs === 1 ? ' university. ' : ' universities. ') +
          fmt(den.courses) + ' courses announced' + (st.mask ? ' in this subject' : '') + ', of which ' + fmt(den.naming) + ' name a book counted here.'),
        t,
        G.copyButton('Copy this table as CSV', () => [['rank', st.byAuthor ? 'author' : 'book', 'universities', 'universities_with_lists_read', 'courses', 'first', 'last']]
          .concat(t.sorted().map(r => [r.rank, name(r), r.univs.size, den.univs, r.courses, r.first, r.last]))),
        el('p', { class: 'muted small' }, 'Books are ranked by the number of universities at which they were named, then by courses. Raw counts of courses favour the universities with the longest runs of lists.'));
    };
    G.put(box, el('h1', null, 'Popular books'),
      el('p', { class: 'lede' }, 'The books most often named as the text of a course, for a chosen subject and span of years.'),
      el('div', { class: 'controls' },
        G.select('pop-class', 'Subject of the course', G.classOptions(), st.mask, v => { st.mask = +v; draw(); }),
        G.select('pop-univ', 'University', G.univOptions(), st.univ, v => { st.univ = +v; draw(); }),
        G.select('pop-by', 'Count by', [['0', 'Book'], ['1', 'Author']], st.byAuthor ? 1 : 0, v => { st.byAuthor = v === '1'; draw(); }),
        G.years('pop', st, draw)),
      el('div', { class: 'controls checks' },
        G.check('pop-inferred', 'Count books inferred from the author’s name and the subject', st.inferred, v => { st.inferred = v; draw(); }),
        G.check('pop-authoronly', 'Show authors whose book is not determined', st.authorOnly, v => { st.authorOnly = v; draw(); }),
        G.check('pop-private', 'Leave out private courses', st.noPrivate, v => { st.noPrivate = v; draw(); }),
        G.check('pop-image', 'Leave out records not compared with the page image', st.imageOnly, v => { st.imageOnly = v; draw(); })),
      holder);
    draw();
  };
  G.route('popular', 'popular', popular);
  G.route('popular-', 'popular', popular);

  /* ---------- trends -------------------------------------------------------------------------------------- */
  const trends = async (box, arg) => {
    const st = trendState();
    Object.assign(st, (c => c ? { mask: c.mask, y0: c.y0, y1: c.y1 } : {})(parseChoice(arg)));
    const holder = el('div'), pickBox = el('div');
    const scaleBox = el('div', { class: 'controls checks' }, G.check('trend-shared', 'One scale for all panels', st.shared, v => { st.shared = v; draw(); }));
    const draw = () => {
      setHash('trends-' + classKey(st.mask) + '-' + st.y0 + '-' + st.y1);
      const F = { y0: st.y0, y1: st.y1, mask: st.mask, univ: -1, noPrivate: false, imageOnly: false, maxConf: 1 };
      const all = G.rank(F, false);
      let ranked;
      if (st.books === 'chosen') {
        const byW = new Map(all.map(r => [r.w, r]));
        ranked = st.chosen.map(w => byW.get(w) || { key: w, w, courses: 0, univs: new Set(), first: 0, last: 0 });
      } else ranked = all.filter(r => D.works[r.w].kind !== 'author-only').sort(byShare).slice(0, 10);
      holder.textContent = '';
      if (!ranked.length) {
        G.put(holder, el('p', null, st.books === 'chosen' ? 'Choose a book above, or use the button on the page of any book.' : 'No book is named in the lists read for this choice.'));
        return;
      }
      const ser = G.series(ranked.map(r => r.w), F, st.size, false);
      const val = (w, i) => {
        const b = ser.per.get(w)[i], d = ser.den[i];
        return st.measure === 'share' ? (d.univs.size ? b.univs.size / d.univs.size : 0) : st.measure === 'courses' ? b.courses : (d.courses ? b.courses / d.courses : 0);
      };
      const format = v => st.measure === 'courses' ? fmt(v) : Math.round(v * 100) + '%';
      const detail = (it, i) => {
        const b = ser.per.get(it.w)[i], d = ser.den[i];
        return st.measure === 'share' ? ' (' + b.univs.size + ' of ' + d.univs.size + ' universities; ' + b.courses + ' courses)'
          : st.measure === 'courses' ? ' (at ' + b.univs.size + ' of ' + d.univs.size + ' universities)' : ' (' + b.courses + ' of ' + fmt(d.courses) + ' courses)';
      };
      const shortLabel = w => {
        const x = D.works[w], words = x.title.split(/\s+/);
        return x.author.split(',')[0] + ', ' + words.slice(0, 2).join(' ') + (words.length > 2 ? '…' : '');
      };
      const items = ranked.map(r => ({ w: r.w, link: workLink(r.w), label: G.workLabel(r.w), short: shortLabel(r.w), open: G.link('work-' + D.works[r.w].id, 'Book page', 'ov-open'),
        sub: r.courses ? fmt(r.courses) + (r.courses === 1 ? ' course at ' : ' courses at ') + r.univs.size + (r.univs.size === 1 ? ' university, ' : ' universities, ') + (r.first === r.last ? r.first : r.first + '–' + r.last)
          : 'not named in this subject and period',
        values: ser.bins.map((_, i) => val(r.w, i)) }));
      const span = st.size === 10 ? 'decade' : 'five years';
      const what = st.measure === 'share' ? 'Share of the universities with a list read in each ' + span + ' at which the book was named'
        : st.measure === 'courses' ? 'Courses announced on the book in each ' + span
          : 'Share of the courses announced in the subject in each ' + span + ' that name the book';
      const title = (st.books === 'chosen' ? (ranked.length === 1 ? 'The book chosen, ' : 'The ' + ranked.length + ' books chosen, ')
        : ranked.length === 10 ? 'The ten books most widely named, ' : 'The books most widely named, ') + st.y0 + '–' + st.y1;
      const one = st.view === 'one';
      // up to three chosen books have a colour each, which a book keeps while it stays in the comparison
      let colors = null;
      if (one && st.books === 'chosen' && ranked.length <= 3) {
        const slots = st.slots || (st.slots = {}), used = new Set();
        for (const k of Object.keys(slots)) if (!st.chosen.includes(+k)) delete slots[k];
        for (const r of ranked) { if (slots[r.w] && !used.has(slots[r.w])) used.add(slots[r.w]); else delete slots[r.w]; }
        for (const r of ranked) if (!slots[r.w]) { slots[r.w] = [1, 2, 3].find(x => !used.has(x)); used.add(slots[r.w]); }
        colors = ranked.map(r => slots[r.w]);
      }
      G.put(holder, el('figure', { class: 'card' },
        el('figcaption', null, el('h2', null, title), el('p', { class: 'muted' }, what + '. ' + (one
          ? (colors ? 'Choose a book from the list, or click a line, to read its figures.' : 'Every book is drawn in grey and the book chosen in blue: choose one from the list, or click a line.')
          : (st.shared ? 'All panels share one scale.' : 'Each panel has its own scale.') + ' The dot marks the peak.'))),
        one ? G.overlay(items, ser.bins, { format, detail, integer: st.measure === 'courses', selected: st.sel, onselect: k => { st.sel = k; }, colors })
          : G.multiples(items, ser.bins, { shared: st.shared, format, detail })));
      const tcols = [{ label: 'Book', cell: r => workLink(r.w) }].concat(ser.bins.map((b, i) => ({ label: String(b.a), num: true, cell: r => format(val(r.w, i)) })));
      G.put(holder, el('details', { class: 'tableview' }, el('summary', null, 'The same figures as a table'),
        G.table(tcols, ranked, { pageSize: 20 }),
        G.copyButton('Copy this table as CSV', () => [['book'].concat(ser.bins.map(b => G.binLabel(b)))].concat(ranked.map(r => [G.workLabel(r.w)].concat(ser.bins.map((_, i) => format(val(r.w, i))))))),
        el('p', { class: 'muted small' }, 'Universities with a list read in each span: ' + ser.bins.map((b, i) => G.binLabel(b) + ' ' + ser.den[i].univs.size).join('; ') + '.')));
      // subjects by decade
      const dec = G.bins(st.y0, st.y1, 10);
      const grid = D.classes.map(() => dec.map(() => 0));
      for (const r of D.reps) {
        const L = D.lists[D.C[r][0]];
        if (L.year < st.y0 || L.year > st.y1) continue;
        const b = Math.floor((L.year - dec[0].a0) / 10);
        D.classes.forEach((c, k) => { if (D.repMask[r] & c.bit) grid[k][b]++; });
      }
      G.put(holder, el('section', null, el('h2', null, 'Courses by subject and decade'),
        el('p', { class: 'muted' }, 'Courses announced in the lists read. The counts follow the coverage as well as the teaching: later decades have more lists.'),
        G.heatTable(D.classes.map(c => c.label), dec, grid, 'Courses announced, by subject (rows) and decade (columns)')));
    };
    // the books of the reader's own choice
    const index = D.works.map((w, i) => ({ w: i, hay: fold(w.author + ' ' + w.title), n: D.linksByWork[i].length })).filter(x => D.works[x.w].kind !== 'author-only');
    const picker = () => {
      pickBox.textContent = '';
      if (st.books !== 'chosen') return;
      const list = el('ul', { class: 'suggest' });
      const input = el('input', { type: 'search', id: 'trend-add', placeholder: 'Author or title', autocomplete: 'off' });
      const add = w => {
        st.chosen = st.chosen.filter(i => i !== w).concat(w).slice(-MAX_CHOSEN);
        st.sel = st.chosen.length - 1;
        saveChosen(st.chosen); picker(); draw();
        const again = document.getElementById('trend-add');
        if (again) again.focus();
      };
      input.addEventListener('input', () => {
        const q = input.value.trim();
        list.textContent = '';
        if (q.length < 2) return;
        const hits = index.filter(x => matches(x.hay, q) && !st.chosen.includes(x.w)).sort((a, b) => b.n - a.n).slice(0, 6);
        for (const h of hits) list.append(el('li', null, el('button', { type: 'button', onclick: () => add(h.w) }, G.workLabel(h.w))));
        if (!hits.length) list.append(el('li', { class: 'muted' }, 'No further book of that name.'));
      });
      G.put(pickBox, el('div', { class: 'picker' },
        el('label', { class: 'field grow', for: 'trend-add' }, el('span', null, 'Add a book to the comparison (up to ' + MAX_CHOSEN + ')'), input),
        list,
        st.chosen.length ? el('ul', { class: 'chosen', 'aria-label': 'Books chosen' }, st.chosen.map(w => el('li', null, G.workLabel(w),
          el('button', { type: 'button', 'aria-label': 'Remove ' + G.workLabel(w), title: 'Remove', onclick: () => {
            st.chosen = st.chosen.filter(i => i !== w); st.sel = 0; saveChosen(st.chosen); picker(); draw();
          } }, '×')))) : null));
    };
    G.put(box, el('h1', null, 'Trends'),
      el('p', { class: 'lede' }, 'The rise and fall of the books most widely lectured on, or of books chosen for comparison.'),
      el('div', { class: 'controls' },
        G.select('trend-books', 'Books', [['top', 'The ten most widely named'], ['chosen', 'Books of my choice']], st.books, v => { st.books = v; st.sel = 0; picker(); draw(); }),
        G.select('trend-class', 'Subject of the course', G.classOptions(), st.mask, v => { st.mask = +v; draw(); }),
        G.select('trend-measure', 'Measure', [['share', 'Share of universities'], ['courses', 'Courses announced'], ['cshare', 'Share of courses in the subject']], st.measure, v => { st.measure = v; draw(); }),
        G.select('trend-size', 'Span', [['10', 'Decades'], ['5', 'Five years']], st.size, v => { st.size = +v; draw(); }),
        G.select('trend-view', 'Chart', [['panels', 'A panel for each book'], ['one', 'One chart']], st.view, v => { st.view = v; scaleBox.hidden = v === 'one'; draw(); })),
      el('div', { class: 'controls' }, G.years('trend', st, draw)),
      scaleBox, pickBox, holder);
    scaleBox.hidden = st.view === 'one';
    picker();
    draw();
  };
  G.route('trends', 'trends', trends);
  G.route('trends-', 'trends', trends);
})();
