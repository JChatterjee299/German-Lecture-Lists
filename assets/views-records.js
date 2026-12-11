/* German Lecture Lists: views for teachers, universities, lists, course records, the search of all records,
   coverage and the note on the data. */
(function () {
  'use strict';
  const G = window.GLL, D = G.D, el = G.el, fmt = G.fmt, fold = G.fold;
  const SHOW_READER = false;     // the reader of a record is not named on the published site (decision 36); the build leaves the names out
  const S = G.S;
  const state = (name, make) => S[name] || (S[name] = make());
  const tokens = q => fold(q).split(/\s+/).filter(Boolean);
  const courseLink = (i, text) => G.link('course-' + G.courseId(i), text);
  const teacherCell = p => p >= 0 ? G.link('teacher-' + D.persons[p].id, D.persons[p].name) : el('span', { class: 'muted' }, 'not named');
  const booksCell = r => {
    const ws = D.repWorks[r];
    return ws ? el('span', null, ws.map((x, k) => [k ? '; ' : '', G.workLink(x[0])])) : '';
  };
  const dateLabel = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? +m[3] + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m[2] - 1] + ' ' + m[1] : s; };

  /* ---------- teachers --------------------------------------------------------------------------------------- */
  /* one row for each teacher: courses (each counted once), first and last year, chief subject; at one university
     when u is given, so that a teacher who moved is counted there only for what he announced there */
  const teacherStats = u => D.persons.map((p, i) => {
    const reps = new Set(), us = new Set(), cls = new Map();
    let first = 9999, last = 0;
    for (const c of D.coursesByPerson[i]) {
      const r = D.C[c][8], L = D.lists[D.C[c][0]];
      us.add(L.u);
      if (u != null && L.u !== u) continue;
      reps.add(r);
      if (L.year < first) first = L.year;
      if (L.year > last) last = L.year;
    }
    for (const r of reps) for (const c of D.classes) if (D.repMask[r] & c.bit) cls.set(c.label, (cls.get(c.label) || 0) + 1);
    const main = [...cls].sort((a, b) => b[1] - a[1])[0];
    return { p: i, hay: fold(p.name), n: reps.size, us: [...us], first, last, main: main ? main[0] : '' };
  }).filter(r => r.n > 0);
  let teacherRows;
  const teachers = () => teacherRows || (teacherRows = teacherStats());
  G.route('teachers', 'teachers', async box => {
    const st = state('teachers', () => ({ q: '', univ: -1 }));
    const holder = el('div');
    const draw = () => {
      const ts = tokens(st.q);
      const rows = teachers().filter(r => ts.every(t => r.hay.includes(t)) && (st.univ < 0 || r.us.includes(st.univ)));
      holder.textContent = '';
      G.put(holder, el('p', { class: 'muted' }, fmt(rows.length) + ' teachers.'), G.table([
        { label: 'Teacher', value: r => r.hay, cell: r => [G.link('teacher-' + D.persons[r.p].id, D.persons[r.p].name), el('span', { class: 'muted' }, G.personDates(r.p))] },
        { label: 'University', value: r => D.univ[r.us[0]].name, cell: r => r.us.map(u => D.univ[u].name).join(', ') },
        { label: 'First', num: true, value: r => r.first },
        { label: 'Last', num: true, value: r => r.last },
        { label: 'Courses', num: true, value: r => r.n, cell: r => fmt(r.n) },
        { label: 'Chief subject', value: r => r.main },
      ], rows, { sort: 4, dir: -1, pageSize: 40, empty: 'No teacher of that name in the lists read.' }));
    };
    const input = el('input', { type: 'search', id: 'q-teachers', value: st.q, placeholder: 'Name', autocomplete: 'off', oninput: () => { st.q = input.value; draw(); } });
    G.put(box, el('h1', null, 'Teachers'),
      el('p', { class: 'lede' }, 'The teachers named in the lists read, with the courses that each announced.'),
      el('div', { class: 'controls' }, el('label', { class: 'field grow', for: 'q-teachers' }, el('span', null, 'Search'), input),
        G.select('teachers-univ', 'University', G.univOptions(), st.univ, v => { st.univ = +v; draw(); })),
      holder);
    draw();
  });

  G.route('teacher-', 'teachers', async (box, id) => {
    const p = D.personIndex.get(id);
    if (p == null) { G.put(box, el('h1', null, 'Teacher not found'), el('p', null, G.link('teachers', 'All teachers'))); return; }
    await G.loadSummaries();
    const x = D.persons[p], row = teachers().find(r => r.p === p);
    if (!row) { G.put(box, el('p', { class: 'crumb' }, G.link('teachers', 'Teachers')), el('h1', null, x.name), el('p', null, 'No course announced by this teacher has yet been entered.')); return; }
    const reps = [...new Set(D.coursesByPerson[p].map(c => D.C[c][8]))].map(r => ({ r, L: D.lists[D.C[r][0]] })).sort((a, b) => G.termKey(a.L) - G.termKey(b.L) || a.r - b.r);
    const cls = D.classes.map(c => [c.label, reps.filter(o => D.repMask[o.r] & c.bit).length]).filter(c => c[1]).sort((a, b) => b[1] - a[1]);
    const books = new Map();
    for (const o of reps) for (const [w] of D.repWorks[o.r] || []) {
      const b = books.get(w) || books.set(w, { w, n: 0, first: o.L, last: o.L, own: 0 }).get(w);
      b.n++; b.last = o.L; if (D.C[o.r][6] === 2) b.own++;
    }
    G.put(box, el('p', { class: 'crumb' }, G.link('teachers', 'Teachers')),
      el('h1', null, x.name, el('span', { class: 'muted' }, G.personDates(p))),
      el('p', { class: 'summary' }, el('strong', null, fmt(row.n) + (row.n === 1 ? ' course' : ' courses')), ' announced at ' + row.us.map(u => D.univ[u].name).join(' and ') + ', ' +
        (row.first === row.last ? row.first : row.first + '–' + row.last) + '. ',
        x.gnd ? ['Authority record: ', G.ext('https://d-nb.info/gnd/' + x.gnd, 'GND ' + x.gnd), '.'] : 'No authority record has been matched.'),
      el('p', { class: 'muted' }, cls.map(c => c[0] + ' ' + c[1]).join(' · ')));
    if (books.size) G.put(box, el('section', null, el('h2', null, 'Books named in his courses'), G.table([
      { label: 'Book', value: b => fold(G.workLabel(b.w)), cell: b => G.workLink(b.w) },
      { label: 'Courses', num: true, value: b => b.n },
      { label: 'First', cls: 'nowrap', value: b => G.termKey(b.first), cell: b => G.termLabel(b.first) },
      { label: 'Last', cls: 'nowrap', value: b => G.termKey(b.last), cell: b => G.termLabel(b.last) },
      { label: 'Note', cell: b => b.own ? 'his own book' : '' },
    ], [...books.values()], { sort: 1, dir: -1, pageSize: 20 })));
    G.put(box, el('section', null, el('h2', null, 'Courses'), G.table([
      { label: 'Term', cls: 'nowrap', value: o => G.termKey(o.L), cell: o => courseLink(o.r, G.termLabel(o.L)) },
      { label: 'University', value: o => D.univ[o.L.u].name },
      { label: 'Course', cls: 'wide', cell: o => D.sum[o.r] },
      { label: 'Subject', cell: o => G.classLabels(D.repMask[o.r]).join(', ') },
      { label: 'Book', cell: o => booksCell(o.r) },
    ], reps, { sort: 0, dir: 1, pageSize: 25 })));
  });

  /* ---------- universities and lists ------------------------------------------------------------------------- */
  let univRows;
  const universities = () => univRows || (univRows = D.univ.map((u, i) => {
    const row = { u: i, read: 0, located: 0, none: 0, courses: 0, first: 9999, last: 0 };
    for (const li of D.listsByUniv[i]) {
      const l = D.lists[li];
      if (l.status >= 2) { row.read++; row.first = Math.min(row.first, l.year); row.last = Math.max(row.last, l.year); }
      else if (l.status === 1) row.located++; else row.none++;
    }
    row.courses = D.reps.filter(r => D.lists[D.C[r][0]].u === i).length;
    return row;
  }));
  G.route('universities', 'universities', async box => {
    G.put(box, el('h1', null, 'Universities'),
      el('p', { class: 'lede' }, 'The universities whose lists have been read or located. ', G.link('coverage', 'Coverage'), ' shows the terms year by year.'),
      G.table([
        { label: 'University', value: r => D.univ[r.u].name, cell: r => G.link('university-' + D.univ[r.u].id, D.univ[r.u].name) },
        { label: 'Lists read', num: true, value: r => r.read },
        { label: 'First', num: true, value: r => r.first, cell: r => r.read ? r.first : '' },
        { label: 'Last', num: true, value: r => r.last, cell: r => r.read ? r.last : '' },
        { label: 'Courses', num: true, value: r => r.courses, cell: r => fmt(r.courses) },
        { label: 'Located, not read', num: true, value: r => r.located },
        { label: 'Terms with no list known', num: true, value: r => r.none },
      ], universities(), { sort: 0, dir: 1, pageSize: 60 }));
  });

  G.route('university-', 'universities', async (box, id) => {
    const u = D.univIndex.get(id);
    if (u == null) { G.put(box, el('h1', null, 'University not found'), el('p', null, G.link('universities', 'All universities'))); return; }
    const row = universities()[u], y0 = Math.min(1660, row.read ? Math.floor(row.first / 10) * 10 : 1660);
    const F = { y0: D.yearMin, y1: D.yearMax, mask: 0, univ: u, noPrivate: false, imageOnly: false, maxConf: 1 };
    const top = G.rank(F, false).filter(r => D.works[r.w].kind !== 'author-only').sort((a, b) => b.courses - a.courses).slice(0, 15);
    const ts = teacherStats(u).sort((a, b) => b.n - a.n);
    const lists = D.listsByUniv[u].map(li => ({ li, l: D.lists[li] }));
    G.put(box, el('p', { class: 'crumb' }, G.link('universities', 'Universities')),
      el('h1', null, D.univ[u].name),
      el('p', { class: 'summary' }, el('strong', null, fmt(row.read) + ' lists read'), row.read ? ', ' + row.first + '–' + row.last + ', with ' : ', with ',
        el('strong', null, fmt(row.courses) + ' courses'), '. ' + (row.located ? row.located + ' further lists are located but not read. ' : '') +
        (row.none ? 'For ' + row.none + ' terms no list is known.' : '')),
      el('figure', { class: 'card' }, el('figcaption', null, el('h2', null, 'Coverage, ' + y0 + '–' + D.yearMax),
        el('p', { class: 'muted' }, 'Each year has two cells, for the summer and the winter term; an annual list fills both.')),
        el('div', { class: 'scroll' }, el('div', { class: 'cov-block' }, G.coverageAxis(y0, D.yearMax, 8), G.coverageStrip(u, y0, D.yearMax, 8))),
        coverageLegend()));
    if (top.length) G.put(box, el('section', null, el('h2', null, 'Books most often named here'),
      G.table([
        { label: 'Book', value: r => fold(G.workLabel(r.w)), cell: r => G.workLink(r.w) },
        { label: 'Courses', num: true, value: r => r.courses },
        { label: 'First', num: true, value: r => r.first },
        { label: 'Last', num: true, value: r => r.last },
      ], top, { sort: 1, dir: -1, pageSize: 15 }),
      el('p', null, el('button', { type: 'button', class: 'btn', onclick: () => { const p = G.popState(); p.univ = u; p.mask = 0; p.y0 = D.yearMin; p.y1 = D.yearMax; location.hash = 'popular'; } },
        'Rank the books of ' + D.univ[u].name + ' by subject and period'))));
    if (ts.length) G.put(box, el('section', null, el('h2', null, 'Teachers'), G.table([
      { label: 'Teacher', value: r => r.hay, cell: r => [G.link('teacher-' + D.persons[r.p].id, D.persons[r.p].name), el('span', { class: 'muted' }, G.personDates(r.p))] },
      { label: 'First', num: true, value: r => r.first },
      { label: 'Last', num: true, value: r => r.last },
      { label: 'Courses', num: true, value: r => r.n },
      { label: 'Chief subject', value: r => r.main },
    ], ts, { sort: 3, dir: -1, pageSize: 15 })));
    G.put(box, el('section', null, el('h2', null, 'Lists'), G.table([
      { label: 'Term', cls: 'nowrap', value: r => G.termKey(r.l), cell: r => G.link('list-' + r.l.id, G.termLabel(r.l)) },
      { label: 'Language', value: r => r.l.lang, cell: r => ({ la: 'Latin', de: 'German' })[r.l.lang] || r.l.lang },
      { label: 'State', value: r => r.l.status, cell: r => G.STATUS[r.l.status] },
      { label: 'Courses', num: true, value: r => r.l.n },
      { label: 'Source', cell: r => r.l.url ? G.ext(r.l.url, 'the list online') : '' },
    ], lists, { sort: 0, dir: 1, pageSize: 30 })));
  });

  G.route('list-', 'universities', async (box, id) => {
    const li = D.listIndex.get(id);
    if (li == null) { G.put(box, el('h1', null, 'List not found'), el('p', null, G.link('universities', 'Universities'))); return; }
    const l = D.lists[li];
    await Promise.all([G.loadSummaries(), G.loadSeries(), G.loadTexts(l.u)]);
    const ser = l.series >= 0 ? D.series[l.series] : null, det = D.listDetail[li] || {};
    const rows = D.coursesByList[li].slice();
    G.put(box, el('p', { class: 'crumb' }, G.link('universities', 'Universities'), ' / ', G.link('university-' + D.univ[l.u].id, D.univ[l.u].name)),
      el('h1', null, D.univ[l.u].name + ', ' + G.termLabel(l)),
      el('dl', { class: 'record' },
        el('dt', null, 'State'), el('dd', null, G.STATUS[l.status] + (l.status >= 2 ? '; ' + l.n + ' courses entered' : '')),
        ser ? [el('dt', null, 'Series'), el('dd', null, ser[2])] : null,
        det.termPrinted ? [el('dt', null, 'Term as printed'), el('dd', { class: 'printed' }, det.termPrinted)] : null,
        det.shelfmark ? [el('dt', null, 'Copy'), el('dd', null, det.shelfmark)] : null,
        det.vd ? [el('dt', null, 'VD number'), el('dd', null, det.vd)] : null,
        l.url ? [el('dt', null, 'Online'), el('dd', null, G.ext(l.url, l.url))] : null));
    if (rows.length) G.put(box, el('section', null, el('h2', null, 'Courses entered from this list'), G.table([
      { label: 'No.', num: true, value: i => D.C[i][10], cell: i => courseLink(i, String(D.C[i][10])) },
      { label: 'Teacher', value: i => fold(G.personName(D.C[i][1])), cell: i => teacherCell(D.C[i][1]) },
      { label: 'Course', cls: 'wide', cell: i => D.sum[i] },
      { label: 'Subject', cell: i => G.classLabels(D.C[i][2]).join(', ') },
      { label: 'Book', cell: i => booksCell(D.C[i][8]) },
    ], rows, { sort: 0, dir: 1, pageSize: 60 })));
  });

  /* ---------- one course record ------------------------------------------------------------------------------- */
  G.route('course-', 'courses', async (box, id) => {
    const m = /^(.*)-(\d+)$/.exec(id), li = m ? D.listIndex.get(m[1]) : null;
    const i = li == null ? -1 : D.coursesByList[li].find(c => D.C[c][10] === +m[2]);
    if (i == null || i < 0) { G.put(box, el('h1', null, 'Record not found'), el('p', null, G.link('courses', 'Search the course records'))); return; }
    const c = D.C[i], l = D.lists[c[0]];
    await Promise.all([G.loadSummaries(), G.loadPrinted(), G.loadTexts(l.u)]);
    const t = D.text[i], sibs = D.coursesByList[c[0]], k = sibs.indexOf(i);
    const others = D.members.get(c[8]).filter(o => o !== i);
    const links = (D.linksOf[i] || []).map(x => D.links[x]);
    const site = (document.querySelector('meta[name="site-url"]') || {}).content || '';
    const cite = D.univ[l.u].name + ', lecture list for ' + G.termLabel(l) + ', entry ' + c[10] + ' (' + id + '), in German Lecture Lists, data of ' + D.release +
      (site ? ', ' + site + '#course-' + id : '') + (t.img ? '; page image: ' + t.img : '');
    G.put(box, 
      el('p', { class: 'crumb' }, G.link('university-' + D.univ[l.u].id, D.univ[l.u].name), ' / ', G.link('list-' + l.id, G.termLabel(l))),
      el('h1', null, c[1] >= 0 ? D.persons[c[1]].name : 'Teacher not named', el('span', { class: 'muted' }, ', ' + D.univ[l.u].name + ', ' + G.termLabel(l))),
      el('p', { class: 'lede' }, D.sum[i]),
      (() => {
        // a few entries were summarised without being transcribed; they say so, and give what was noted of the wording
        const untr = /^\[Not transcribed\.?\s*(?:The list's notes:\s*)?'{0,2}([\s\S]*?)'{0,2}\.?\]$/.exec(t.entry);
        // a record entered from the reader's notes points to the whole list, not to one page
        const whole = /^(.*?)\s*\(backfilled[^)]*\)\s*$/.exec(t.ref || '');
        const ref = whole ? whole[1].replace(/^(?:The list's images|All images of the list)/i, 'the images of the whole list') : t.ref;
        const image = t.img ? G.ext(t.img, whole ? ref : 'page image' + (ref ? ' (' + ref + ')' : '')) : null;
        if (untr) return el('p', { class: 'muted' }, 'The entry was not transcribed when the list was read' + (untr[1] ? '; noted of it: ' + untr[1] : '') + '.',
          image ? [' The entry can be read in ', whole ? image : ['the ', image], '.'] : null);
        return el('figure', { class: 'entry' },
          el('blockquote', { class: 'printed', lang: t.lang.split('|')[0] || null }, t.entry),
          el('figcaption', null, 'The entry as printed' + (({ la: ', in Latin', de: ', in German' })[t.lang] || ''), image ? [' · ', image] : null));
      })(),
      el('dl', { class: 'record' },
        el('dt', null, 'Teacher'), el('dd', null, teacherCell(c[1]), t.printedName && !t.printedName.startsWith('(not transcribed') ? [' · as printed: ', el('span', { class: 'printed' }, t.printedName)] : null),
        el('dt', null, 'Subject'), el('dd', null, G.classLabels(c[2]).join(', ')),
        el('dt', null, 'Course'), el('dd', null, (c[4] === 1 ? 'reported as given' : 'announced') + '; ' + G.MODES[c[3]] + '; ' + G.FORMS[c[5]] +
          (t.flags ? '; ' + t.flags.split('|').map(f => ({ 'on-request': 'offered on request', 'term-inferred': 'term inferred', 'language-teaching': 'language teaching', backfilled: 'entered from the reader’s notes on the list' })[f]).join('; ') : '')),
        t.hours ? [el('dt', null, 'Hours as printed'), el('dd', { class: 'printed' }, t.hours)] : null,
        el('dt', null, 'Book'), el('dd', null, links.length ? el('ul', { class: 'plain' }, links.map((ln, n) => el('li', null, G.workLink(ln[1]),
          el('span', { class: 'muted' }, ' · ' + (ln[2] ? G.REL[ln[2]] + '; ' : '') + (ln[3] === 0 ? 'title named' : ln[3] === 1 ? 'author named, book inferred from the subject' : 'author named, book not determined')))))
          : c[6] === 2 ? 'his own book or notes, not identified' : c[6] === 1 ? 'a book is named but not yet identified' : 'none named'),
        el('dt', null, 'Verification'), el('dd', null, G.VERIF[c[7]] + (d => d ? ' (' + d + ')' : '')([SHOW_READER && t.reader ? t.reader : '', t.on ? dateLabel(t.on) : ''].filter(Boolean).join(', '))),
        others.length ? [el('dt', null, 'Also printed in'), el('dd', null, others.map((o, n) => [n ? '; ' : '', courseLink(o, D.univ[D.lists[D.C[o][0]].u].name + ', ' + G.termLabel(D.lists[D.C[o][0]]) + ' (' + G.courseId(o) + ')')]))] : null,
        el('dt', null, 'Reference'), el('dd', null, el('span', { class: 'cite' }, cite), ' ', copyText('Copy', cite))),
      el('p', { class: 'pager' },
        k > 0 ? courseLink(sibs[k - 1], '← Previous entry in this list') : el('span'),
        k < sibs.length - 1 ? courseLink(sibs[k + 1], 'Next entry in this list →') : el('span')));
  });
  function copyText(label, text) {
    const status = el('span', { class: 'copy-status', role: 'status' });
    return el('span', { class: 'copy' }, el('button', { type: 'button', class: 'btn small', onclick: async () => {
      try { await navigator.clipboard.writeText(text); status.textContent = 'Copied.'; } catch (e) { status.textContent = 'Select the text to copy it.'; }
    } }, label), status);
  }

  /* ---------- search of every course record -------------------------------------------------------------------- */
  const untranscribed = text => text.startsWith('[Not transcribed');
  // the words of an entry about the first word searched for, or its opening words
  const excerpt = (text, ts) => {
    const low = text.toLowerCase();
    let at = -1;
    for (const t of ts) { const k = low.indexOf(t); if (k >= 0 && (at < 0 || k < at)) at = k; }
    const a = at < 0 ? 0 : Math.max(0, at - 60), b = Math.min(text.length, (at < 0 ? 0 : at) + (at < 0 ? 150 : 90));
    let out = text.slice(a, b);
    if (a > 0) out = '… ' + out.replace(/^\S*\s+/, '');
    if (b < text.length) out = out.replace(/\s+\S*$/, '') + ' …';
    return out;
  };
  G.coursesState = () => state('courses', () => ({ q: '', mask: 0, univ: -1, y0: D.yearMin, y1: D.yearMax, term: '', mode: '', named: '', inText: false }));
  G.route('courses', 'courses', async box => {
    const st = G.coursesState();
    await G.loadSummaries();
    const holder = el('div'), note = el('span', { class: 'muted small', role: 'status' });
    let hay = null;
    const draw = () => {
      const ts = tokens(st.q);
      if (ts.length && !hay) hay = D.sum.map(fold);
      const rows = [];
      for (let i = 0; i < D.C.length; i++) {
        const c = D.C[i], l = D.lists[c[0]];
        if (l.year < st.y0 || l.year > st.y1) continue;
        if (st.mask && !(c[2] & st.mask)) continue;
        if (st.univ >= 0 && l.u !== st.univ) continue;
        if (st.term && l.term !== st.term) continue;
        if (st.mode !== '' && c[3] !== +st.mode) continue;
        if (st.named !== '' && c[6] !== +st.named) continue;
        if (ts.length) {
          let h = hay[i] + ' ' + (c[1] >= 0 ? fold(D.persons[c[1]].name) : '');
          if (st.inText && D.text[i]) h += ' ' + (D.text[i].hay != null ? D.text[i].hay : (D.text[i].hay = untranscribed(D.text[i].entry) ? '' : fold(D.text[i].entry)));
          if (!ts.every(t => h.includes(t))) continue;
        }
        rows.push(i);
      }
      const t = G.table([
        { label: 'Term', cls: 'nowrap', value: i => G.termKey(D.lists[D.C[i][0]]), cell: i => courseLink(i, G.termLabel(D.lists[D.C[i][0]])) },
        { label: 'University', value: i => D.univ[D.lists[D.C[i][0]].u].name },
        { label: 'Teacher', value: i => fold(G.personName(D.C[i][1])), cell: i => teacherCell(D.C[i][1]) },
        { label: 'Course', cls: 'wide', cell: i => D.sum[i] },
        st.inText ? { label: 'As printed', cls: 'printed', cell: i => D.text[i] && !untranscribed(D.text[i].entry) ? excerpt(D.text[i].entry, ts) : '' } : null,
        { label: 'Subject', cell: i => G.classLabels(D.C[i][2]).join(', ') },
      ].filter(Boolean), rows, { sort: 0, dir: 1, pageSize: 40, empty: 'No course record matches.' });
      holder.textContent = '';
      G.put(holder, el('p', { class: 'summary' }, el('strong', null, fmt(rows.length)), ' of ' + fmt(D.C.length) + ' course records. A course printed in two lists has a record for each.'), t,
        G.copyButton('Copy these records as CSV', () => [['record', 'term', 'university', 'teacher', 'course', 'subject', 'book']]
          .concat(t.sorted().map(i => [G.courseId(i), G.termLabel(D.lists[D.C[i][0]]), D.univ[D.lists[D.C[i][0]].u].name, G.personName(D.C[i][1]), D.sum[i],
            G.classLabels(D.C[i][2]).join('; '), (D.repWorks[D.C[i][8]] || []).map(x => G.workLabel(x[0])).join('; ')]))));
    };
    const input = el('input', { type: 'search', id: 'q-courses', value: st.q, placeholder: 'Words in the course or the teacher’s name', autocomplete: 'off',
      oninput: () => { st.q = input.value; draw(); } });
    G.put(box, el('h1', null, 'Courses'),
      el('p', { class: 'lede' }, 'Every course record, searched by its English summary and filtered by university, period and subject. The Latin and German of the entries can be searched as well, for a word such as felicitas or Glückseligkeit.'),
      el('div', { class: 'controls' },
        el('label', { class: 'field grow', for: 'q-courses' }, el('span', null, 'Search'), input),
        G.select('courses-univ', 'University', G.univOptions(), st.univ, v => { st.univ = +v; draw(); }),
        G.select('courses-class', 'Subject', G.classOptions(), st.mask, v => { st.mask = +v; draw(); }),
        G.select('courses-term', 'Term', [['', 'Any term'], ['S', 'Summer'], ['W', 'Winter'], ['A', 'Annual lists']], st.term, v => { st.term = v; draw(); }),
        G.select('courses-mode', 'Mode', [['', 'Any'], ['1', 'Public'], ['2', 'Private'], ['3', 'Privatissime'], ['0', 'Not stated']], st.mode, v => { st.mode = v; draw(); }),
        G.select('courses-named', 'Book named', [['', 'Any'], ['1', 'Another author’s book'], ['2', 'The teacher’s own'], ['0', 'None']], st.named, v => { st.named = v; draw(); }),
        G.years('courses', st, draw)),
      el('div', { class: 'controls checks' }, G.check('courses-text', 'Search the Latin and German transcriptions as well', st.inText, async v => {
        st.inText = v;
        if (v) { await G.loadAllTexts((a, b) => { note.textContent = 'Loading the transcriptions: ' + a + ' of ' + b + ' universities.'; }); note.textContent = 'Transcriptions loaded.'; }
        draw();
      }), note),
      holder);
    if (st.inText) await G.loadAllTexts();
    draw();
  });

  /* ---------- coverage ------------------------------------------------------------------------------------------ */
  function coverageLegend() {
    const key = cls => G.svg('svg', { class: 'cov key-cov', viewBox: '0 0 6 16', width: 6, height: 16, 'aria-hidden': 'true' }, G.svg('rect', { x: 0.5, y: 1.5, width: 5, height: 13, class: 'cov-' + cls }));
    return el('div', { class: 'legend' }, el('span', { class: 'key' }, key('read'), 'list read'), el('span', { class: 'key' }, key('located'), 'located, not read'),
      el('span', { class: 'key' }, key('none'), 'no list known'), el('span', { class: 'key' }, el('i', { class: 'swatch blank' }), 'not yet searched, or the university not open'));
  }
  G.route('coverage', 'coverage', async box => {
    const y0 = 1660, y1 = D.yearMax, rows = universities();
    const table = el('table', { class: 'data cov-table' },
      el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'University'), el('th', { scope: 'col' }, G.coverageAxis(y0, y1)), el('th', { scope: 'col', class: 'num' }, 'Read'))),
      el('tbody', null, rows.map(r => el('tr', null, el('th', { scope: 'row' }, G.link('university-' + D.univ[r.u].id, D.univ[r.u].name)),
        el('td', null, G.coverageStrip(r.u, y0, y1)), el('td', { class: 'num' }, r.read)))));
    const early = D.lists.filter(l => l.status >= 2 && l.year < y0);
    const byU = new Map();
    for (const l of early) (byU.get(l.u) || byU.set(l.u, []).get(l.u)).push(l.year);
    const dec = G.bins(y0, y1, 10), la = dec.map(() => 0), de = dec.map(() => 0);
    for (const l of D.lists) if (l.status >= 2 && l.year >= y0) (l.lang === 'de' ? de : la)[Math.floor((l.year - dec[0].a0) / 10)]++;
    const total = rows.reduce((s, r) => s + r.read, 0);
    G.put(box, el('h1', null, 'Coverage'),
      el('p', { class: 'lede' }, 'Which lists have been read, term by term. ' + fmt(total) + ' lists are read at ' + rows.filter(r => r.read).length + ' universities; the gaps are terms for which no list is known, or none has yet been found online.'),
      el('figure', { class: 'card' }, el('figcaption', null, el('h2', null, 'Lists read, ' + y0 + '–' + y1),
        el('p', { class: 'muted' }, 'Each year has two cells, for the summer and the winter term; an annual list fills both.')),
        el('div', { class: 'scroll' }, table), coverageLegend()),
      early.length ? el('p', null, 'Earlier lists read: ' + [...byU].map(([u, ys]) => D.univ[u].name + ' ' + (ys.length > 3 ? Math.min(...ys) + '–' + Math.max(...ys) + ' (' + ys.length + ' lists)' : ys.sort().join(', '))).join('; ') + '.') : null,
      el('figure', { class: 'card' }, el('figcaption', null, el('h2', null, 'Language of the lists read, by decade'),
        el('p', { class: 'muted' }, 'Latin catalogues and German announcements, often printed for the same term.')),
        G.columns(dec, [{ name: 'Latin', values: la }, { name: 'German', values: de }], { unit: 'lists', height: 140 })));
  });

  /* ---------- the note on the data ------------------------------------------------------------------------------- */
  G.route('about', 'about', async box => {
    await G.loadSeries();
    G.put(box, el('h1', null, 'About the data'));
    G.put(box, document.getElementById('about-text').content.cloneNode(true));
    const rows = D.series.filter(s => s[1] >= 0);
    G.put(box, el('section', null, el('h2', null, 'Sources'),
      el('p', { class: 'muted' }, 'The series of lists read or located, with the library that holds the copy used.'),
      G.table([
        { label: 'University', value: s => D.univ[s[1]].name },
        { label: 'Series', cls: 'wide', value: s => fold(s[2]), cell: s => s[2] },
        { label: 'Language', value: s => s[3], cell: s => ({ la: 'Latin', de: 'German' })[s[3]] || s[3] },
        { label: 'Copy', cls: 'wide', cell: s => s[4] },
        { label: 'Online', cell: s => { if (!s[5]) return ''; let h = s[5]; try { h = new URL(s[5]).hostname.replace(/^www\./, ''); } catch (e) { /* keep the address as given */ } return G.ext(s[5], h); } },
      ], rows, { sort: 0, dir: 1, pageSize: 30 })));
  });

  G.start();
})();
