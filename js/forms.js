// The pop-up forms: add / edit a book, log a reading session, a quote, a manhwa,
// an author's details, a series. No HTML or code for anyone to type.
import { h, uid, todayISO, toast, uniq, safeHref, sum } from './util.js?v=202612011845';
import { readOf } from './rows.js?v=202612011845';
import { lib, commit, saveCover, deleteCover, book as getBook } from './store.js?v=202612011845';
import { plain } from './parts.js?v=202612011845';
import { fmt, LOOSE_ID, chaptersOut } from './rows.js?v=202612011845';
import { moodList, DNF_WHY } from './extras.js?v=202612011845';
import { STATUSES, allTags, allFormats, allAuthors } from './stats.js?v=202612011845';
import { modal, field, textIn, area, chips, starPick, tagInput, coverPick, confirmBox, suggest } from './ui.js?v=202612011845';

export const BDK = [['plot', 'Plot'], ['characters', 'Characters'], ['writing', 'Writing'], ['world', 'World'], ['ending', 'Ending']];
const STATUS_OPTS = STATUSES.map(([k, l, g]) => [k, `${g} ${l}`]);
const FORMAT_SUGGEST = ['Hardcover', 'Paperback', 'Kindle', 'Kindle Unlimited', 'Ebook', 'Audiobook', 'Library', 'Fairyloot', 'Waterstones Exclusive'];

// names the app's own code treats as built-in words: a series or author called exactly this would confuse it
const SPECIAL = new Set(['__proto__', 'constructor', 'prototype']);
function err(form, msg) { let e = form.querySelector('.v-err'); if (!e) { e = h('div', { class: 'v-err', role: 'alert' }); form.prepend(e); } e.textContent = msg; e.scrollIntoView({ block: 'nearest' }); }

// ---------------------------------------------------------------- book
export function bookForm(existing, preset = {}) {
  const b = existing ? structuredClone(existing) : { id: uid(), status: 'tbr', reads: [], log: [], authors: [], genres: [], tropes: [], formats: [], editions: [], created: todayISO(), ...preset };
  modal(existing ? 'Edit this grimoire' : 'A new grimoire', (close) => {
    const f = {
      title: textIn(b.title, 'Title'),
      authors: tagInput(b.authors, allAuthors().map((a) => a.name), 'Author (Enter to add another)', 'au'),
      series: textIn(b.series, 'Series (optional)', 'text', { list: 'v-series-dl' }),
      seriesNo: textIn(b.seriesNo, '#', 'text', { inputmode: 'decimal', class: 'v-in v-num' }),
      seriesOf: textIn(lib().series[b.series]?.booksInSeries ?? '', '?', 'number', { min: 1, inputmode: 'numeric', class: 'v-in v-num' }),
      seriesKind: chips([['standalones', 'Standalones'], ['duology', 'Duology'], ['trilogy', 'Trilogy'], ['series', 'Series']], lib().series[b.series]?.type || ''),
      seriesPage: chips([['yes', 'Yes'], ['no', 'No, just the pop-up']], lib().series[b.series]?.noPage ? 'no' : 'yes'),
      status: chips(STATUS_OPTS, b.status),
      start: textIn(b.reads.at(-1)?.start || (existing ? '' : todayISO()), '', 'date'),
      end: textIn(b.reads.at(-1)?.end || '', '', 'date'),
      release: textIn(b.release, '', 'date'),
      current: textIn(b.currentPage ?? '', '0', 'number', { min: 0, inputmode: 'numeric' }),
      total: textIn(b.totalPages ?? '', 'Pages', 'number', { min: 0, inputmode: 'numeric' }),
      rating: starPick(b.rating, 'stars'),
      spice: starPick(b.spice, 'flames'),
      fave: chips([['yes', '♡ Favourite']], b.fave ? ['yes'] : [], true),
      genres: tagInput(b.genres, allTags('genres'), 'Genre', 'g'),
      tropes: tagInput(b.tropes, allTags('tropes'), 'Trope'),
      formats: tagInput(b.formats, uniq([...FORMAT_SUGGEST, ...allFormats().filter((x) => !/^fairyloot\s*\(/i.test(x))]), 'Format (Hardcover, Kindle…)'),
      cover: coverPick(b.cover, null, saveCover),
      alen: timeIn(b.audioLength || 0),
      narrator: textIn(b.narrator || '', 'Who reads it'),
      speed: textIn(b.speed || '', '1', 'number', { min: 0.5, max: 4, step: 0.05, inputmode: 'decimal' }),
      tagline: textIn(b.tagline, 'A line that sums it up'),
      age: textIn(b.age, 'Adult, NA, YA…'),
      pov: textIn(b.pov, 'Single, Dual, Multi…'),
      summary: area(b.summary, 'What it\'s about'),
      review: area(b.review, 'What you thought'),
      flType: chips([['sub', 'Subscription'], ['sequel', 'Sub sequel'], ['general', 'Special edition']], b.flType || (() => {
        // older books said it in the format ("Fairyloot (Sub Sequel)"): start on the ribbon that gives
        const fm = (b.formats || []).join(' ').toLowerCase();
        return fm.includes('sequel') ? 'sequel' : fm.includes('special') || fm.includes('non-sub') ? 'general' : 'sub';
      })()),
      flBox: textIn(b.flBox || '', 'Romantasy, Adult…', 'text', { list: 'v-flbox-dl' }),
      boxMonth: textIn(/^\d{4}-\d{2}$/.test(b.boxMonth || '') ? b.boxMonth : '', '', 'month'),
      // keeping this copy, planning to sell it, or sold (read books you sold stay on your shelves)
      sell: chips([['', 'Keeping it'], ['selling', 'Planning to sell'], ['sold', 'Sold it']], b.sell || ''),
      soldFor: textIn(b.soldFor ?? '', '£ (optional)', 'number', { min: 0, step: '0.01' }),
      bd: BDK.map(([k]) => starPick(b.breakdown?.[k] || 0, 'stars')),
      moods: chips(uniq([...moodList(), ...(b.moods || [])]).map((m) => [m, m]), b.moods || [], true, 3),
      dnfWhy: chips(DNF_WHY.map((m) => [m, m]), b.dnfWhy || ''),
      dnfPage: textIn(b.dnfPage ?? '', 'Page you stopped on', 'number', { min: 0, inputmode: 'numeric' }),
    };
    const readsBox = h('div', { class: 'v-reads' });
    let earlier = b.reads.slice(0, -1);
    const drawEarlier = () => readsBox.replaceChildren(
      ...earlier.map((r, i) => h('div', { class: 'v-row v-readrow' },
        h('span', { class: 'v-lb' }, `Read ${i + 1}`),
        (() => { const a = textIn(r.start, '', 'date'); a.onchange = () => (r.start = a.value); return a; })(),
        h('span', null, '→'),
        (() => { const a = textIn(r.end, '', 'date'); a.onchange = () => (r.end = a.value); return a; })(),
        h('button', { type: 'button', class: 'v-link', onclick: () => { earlier.splice(i, 1); drawEarlier(); } }, 'Remove'))),
      h('button', { type: 'button', class: 'v-link', onclick: () => { earlier.push({ start: '', end: '' }); drawEarlier(); } }, '+ Add an earlier read'));
    drawEarlier();

    // editions: Fairyloot / Waterstones sales
    let eds = structuredClone(b.editions || []);
    const edBox = h('div', { class: 'v-eds' });
    const drawEds = () => edBox.replaceChildren(
      ...eds.map((e, i) => {
        const shop = chips([['Fairyloot', 'Fairyloot'], ['Waterstones', 'Waterstones']], e.shop || 'Fairyloot');
        shop.addEventListener('change', () => (e.shop = shop.get()));
        const type = chips([['general', 'General sale'], ['sequel', 'Sub sequel']], e.type || 'general');
        type.addEventListener('change', () => (e.type = type.get()));
        const sale = textIn(e.sale || '', '', 'datetime-local'); sale.onchange = () => (e.sale = sale.value);
        const del = textIn(e.delivery || '', 'May-July 2027 (when it ships)'); del.onchange = () => (e.delivery = del.value);
        const price = textIn(e.price ?? '', '£', 'number', { min: 0, step: '0.01', inputmode: 'decimal' }); price.onchange = () => (e.price = price.value === '' ? null : Number(price.value));
        const bought = chips([['yes', '✓ Bought it']], e.bought ? ['yes'] : [], true); bought.addEventListener('change', () => (e.bought = bought.get().length > 0));
        const cv = textIn(e.cover?.url || e.coverUrl || '', 'Link to the special edition cover (optional)', 'url'); cv.onchange = () => (e.cover = cv.value ? { url: cv.value } : null);
        const paid = textIn(e.paid ?? '', 'What you paid, if different', 'number', { min: 0, step: '0.01', inputmode: 'decimal' }); paid.onchange = () => (e.paid = paid.value === '' ? null : Number(paid.value));
        return h('div', { class: 'v-ed' }, shop, type, h('div', { class: 'v-grid2' }, field('Sale opens', sale), field('Delivery', del), field('Price', price), field('Paid', paid), field('', bought)), field('Edition cover', cv),
          h('button', { type: 'button', class: 'v-link', onclick: () => { eds.splice(i, 1); drawEds(); } }, 'Remove this edition'));
      }),
      h('button', { type: 'button', class: 'v-link', onclick: () => { eds.push({ shop: 'Fairyloot', type: 'general', sale: '', bought: false }); drawEds(); } }, '+ Add a special edition sale'));
    drawEds();

    const datesRow = h('div', { class: 'v-grid2' }, field('Started', f.start), field('Finished', f.end, 'Leave empty while you\'re reading'));
    // the series: what kind it is and how many books, saved to the series so every book in it shares them
    const seriesKindRow = field('What kind of series', f.seriesKind, 'Saved to the series, so every book in it shares it');
    const seriesPageRow = field('Give the series its own page?', f.seriesPage, 'Either way it shows on the Series dash with its pop-up');
    const syncSeries = () => {
      const sn = f.series.value.trim();
      seriesKindRow.hidden = !sn; seriesPageRow.hidden = !sn; f.seriesOf.closest('.v-field').hidden = !sn;
      const info = lib().series[sn];
      if (info && !f.seriesOf.dataset.touched) { f.seriesOf.value = info.booksInSeries ?? ''; f.seriesKind.set?.(info.type || ''); f.seriesPage.set?.(info.noPage ? 'no' : 'yes'); }
    };
    f.seriesOf.addEventListener('input', () => { f.seriesOf.dataset.touched = '1'; });
    f.series.addEventListener('input', syncSeries); f.series.addEventListener('change', syncSeries);
    // the extra details live in tabs, one short page at a time
    // the Fairyloot ribbon and box only show once a format says Fairyloot (even while you're still typing it)
    const flRows = [field('Fairyloot ribbon', f.flType, 'Which ribbon its card wears'), field('Fairyloot box', f.flBox, 'Which subscription box it came in. Shows on the format pill'), field('Box month', f.boxMonth, 'The month the box came · for subscription books, shown when you hover the format pill')];
    // selling this copy: only for Fairyloot books (they're the ones on the Book Boxes)
    const sellField = field('Selling this copy?', f.sell, 'Shows on the Book Boxes in the Archive'), sellFor = field('Sold it for', f.soldFor);
    let showSell = () => {};
    const fmtIn = f.formats.querySelector('input'), fmtBox = f.formats.querySelector('.v-tagbox');
    const isFL = () => /fairyloot/i.test([...fmtBox.querySelectorAll('.bs-tag')].map((t) => t.firstChild?.textContent || '').join(' ') + ' ' + fmtIn.value);
    const showFL = () => { const on = isFL(); for (const r of flRows) r.hidden = !on; showSell(); };
    showSell = () => { const on = isFL(); sellField.hidden = !on; sellFor.hidden = !on || f.sell.get() !== 'sold'; };
    f.sell.addEventListener('click', () => setTimeout(showSell));
    new MutationObserver(showFL).observe(fmtBox, { childList: true });
    fmtIn.addEventListener('input', showFL);
    showFL();
    const TABS = [
      ['copy', 'Your copy', [field('Format', f.formats), ...flRows, sellField, sellFor, h('p', { class: 'v-hint v-audh' }, '∿ Only if you listen to it, all or part of the way'), field('Audiobook length', f.alen.el, 'Lets you log where you\'re up to in hours and minutes'), h('div', { class: 'v-grid2' }, field('Narrated by', f.narrator), field('Usual speed', f.speed, '1.25 for 1.25×')), h('datalist', { id: 'v-flbox-dl' }, uniq(['Adult', 'Young Adult', ...lib().books.map((x) => x.flBox)]).map((x) => h('option', { value: x })))]],
      ['story', 'The story', [field('Tagline', f.tagline), h('div', { class: 'v-grid2' }, field('Age', f.age), field('POV', f.pov))]],
      ['words', 'In your words', [field('Summary', f.summary), field('Your review', f.review)]],
      ['bd', 'Breakdown', [h('div', { class: 'v-grid2 v-center' }, BDK.map(([, l], i) => field(l, f.bd[i])))]],
      ['moods', 'Moods', [field('Left me feeling', f.moods, 'Pick up to 3')]],
      ['eds', 'Editions', [edBox]],
    ];
    const panes = TABS.map(([k, , kids], n) => h('div', { class: 'v-tabpane', role: 'tabpanel', id: 'v-tab-' + k, hidden: n !== 0 }, ...kids));
    const tabBtns = TABS.map(([k, l], n) => h('button', { type: 'button', class: 'v-tab' + (n === 0 ? ' on' : ''), role: 'tab', 'aria-selected': String(n === 0), 'aria-controls': 'v-tab-' + k,
      onclick: () => { tabBtns.forEach((t, m) => { t.classList.toggle('on', m === n); t.setAttribute('aria-selected', String(m === n)); panes[m].hidden = m !== n; }); } }, l));
    const tabs = h('div', { class: 'v-tabs' }, h('div', { class: 'v-tabbar', role: 'tablist' }, tabBtns), h('div', { class: 'v-tabbody' }, panes));
    const pagesRow = h('div', { class: 'v-grid2' }, field('On page', f.current), field('Total pages', f.total));
    const relRow = field('Release date', f.release);
    const dnfRow = h('div', { class: 'v-dnfbox' }, field('Why you put it down', f.dnfWhy), field('Stopped on page', f.dnfPage));
    const showFor = () => {
      const st = f.status.get();
      datesRow.hidden = st === 'tbr' || st === 'upcoming';
      relRow.hidden = st !== 'upcoming';
      dnfRow.hidden = st !== 'dnf';
      f.end.closest('.v-field').hidden = st === 'reading' || st === 'paused';
    };
    f.status.addEventListener('change', showFor);

    const form = h('form', { class: 'v-form', novalidate: true },
      h('datalist', { id: 'v-flbox-dl' }, uniq([...(lib().subs || []).map((q) => String(q.box || '').replace(/^\s*fairyloot\s*[—–-]\s*/i, '').trim()), ...lib().books.map((x) => (x.flBox || '').trim())].filter(Boolean)).map((x) => h('option', { value: x }))),
      h('datalist', { id: 'v-series-dl' }, Object.keys(lib().series).concat(uniq(lib().books.map((x) => x.series))).map((x) => h('option', { value: x }))),
      h('div', { class: 'v-top' }, f.cover, h('div', { class: 'v-topside' },
        field('Title', f.title), field('Author', f.authors),
        h('div', { class: 'v-row' }, h('div', { class: 'v-grow' }, field('Series', f.series)), field('No.', f.seriesNo), field('Of', f.seriesOf)),
        seriesKindRow, seriesPageRow)),
      field('Where is it', f.status),
      datesRow, h('div', { class: 'v-reads-near' }, readsBox), relRow, dnfRow, pagesRow,
      h('div', { class: 'v-grid2 v-center' }, field('Stars', f.rating), field('Spice', f.spice)),
      field('', f.fave),
      field('Genres', f.genres), field('Tropes', f.tropes),
      tabs,
      h('div', { class: 'v-actions' },
        existing ? h('button', { type: 'button', class: 'v-link danger', onclick: async () => {
          if (await confirmBox(`Delete “${existing.title}”? Its reading log and quotes go too. (You can still get it back from an earlier version in Settings.)`)) {
            const L = lib(); L.books = L.books.filter((x) => x.id !== existing.id); L.quotes = L.quotes.filter((q) => q.bookId !== existing.id);
            deleteCover(existing.cover); commit(); close(); location.hash = '#/shelf'; toast('Deleted');
          } } }, 'Delete this book') : null,
        h('button', { type: 'submit', class: 'v-go' }, existing ? 'Save changes ✦' : 'Place on the shelf ✦')));
    showFor();

    syncSeries();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = f.title.value.trim();
      if (!title) return err(form, 'Give the book a title first.');
      const st = f.status.get();
      const start = f.start.value, end = st === 'reading' || st === 'paused' ? '' : f.end.value;
      if (start && end && end < start) return err(form, 'The finish date is before the start date.');
      if ([f.series.value.trim(), ...f.authors.get()].some((n) => SPECIAL.has(n))) return err(form, 'That name is one of a few words the app keeps for itself. Add a word to it (like "The Constructor").');
      const total = f.total.value === '' ? null : Math.max(0, Number(f.total.value));
      let current = f.current.value === '' ? null : Math.max(0, Number(f.current.value));
      // finished books sit at the last page, unless you've typed a different page yourself
      if (st === 'finished' && total && (current == null || (b.status !== 'finished' && current === (Number(b.currentPage) || 0)))) current = total;
      const reads = earlier.filter((r) => r.start || r.end);
      if (st !== 'tbr' && st !== 'upcoming' && (start || end)) reads.push({ start: start || end, end: st === 'finished' || st === 'dnf' ? (end || (st === 'finished' ? todayISO() : '')) : '' });
      Object.assign(b, {
        title, authors: f.authors.get(), series: f.series.value.trim(), seriesNo: f.seriesNo.value.trim(), status: st,
        reads, release: st === 'upcoming' ? f.release.value : b.release || '', currentPage: current, totalPages: total,
        rating: f.rating.get(), spice: f.spice.get(), fave: f.fave.get().length > 0,
        genres: f.genres.get(), tropes: f.tropes.get(), formats: f.formats.get().map((x) => FORMAT_SUGGEST.find((y) => y.toLowerCase() === x.toLowerCase()) || x), cover: f.cover.get(),
        tagline: f.tagline.value.trim(), age: f.age.value.trim(), pov: f.pov.value.trim(),
        sell: f.sell.get() || '', soldFor: f.sell.get() === 'sold' && f.soldFor.value !== '' ? Math.max(0, Number(f.soldFor.value) || 0) : '',
        summary: f.summary.value, review: f.review.value, editions: eds.filter((x) => x.sale || x.delivery), flType: isFL() ? f.flType.get() : (b.flType || ''), flBox: isFL() ? f.flBox.value.trim() : (b.flBox || ''), boxMonth: isFL() ? (f.flType.get() === 'sub' && f.boxMonth.value ? f.boxMonth.value.slice(0, 7) : '') : (b.boxMonth || ''), audioLength: f.alen.get(), narrator: f.narrator.value.trim().slice(0, 120), speed: Math.min(4, Math.max(0, Number(f.speed.value) || 0)) || '', breakdown: Object.fromEntries(BDK.map(([k], i) => [k, f.bd[i].get()])),
        moods: f.moods.get().slice(0, 3), dnfWhy: st === 'dnf' ? f.dnfWhy.get() : (b.dnfWhy || ''), dnfPage: st === 'dnf' && f.dnfPage.value !== '' ? Number(f.dnfPage.value) : (st === 'dnf' ? null : b.dnfPage ?? null),
      });
      const sn = b.series;
      if (sn) {
        const Ls = lib().series; const cur = Ls[sn] || {};
        const of = f.seriesOf.value === '' ? null : Math.max(1, Math.round(Number(f.seriesOf.value)) || 1);
        const kind = f.seriesKind.get();
        const noPage = f.seriesPage.get() === 'no';
        if (of !== (cur.booksInSeries ?? null) || kind !== (cur.type || '') || noPage !== !!cur.noPage) Ls[sn] = { ...cur, booksInSeries: of, type: kind, noPage };
      }
      if (existing && existing.cover?.driveId && existing.cover.driveId !== b.cover?.driveId) deleteCover(existing.cover);
      const L = lib(); const i = L.books.findIndex((x) => x.id === b.id);
      if (i >= 0) L.books[i] = b; else L.books.push(b);
      commit(); close(); toast(existing ? 'Saved ✦' : 'On the shelf ✦');
      if (!existing) location.hash = '#/book/' + b.id;
    });
    return form;
  }, { wide: true });
}

// ---------------------------------------------------------------- a reading session
export function pickBook(title, onPick, filter = (b) => b.status === 'reading', groupLabel = 'Reading now', extra = null) {
  const all = lib().books.filter((b) => b.status !== 'trash');
  const list = all.filter(filter).sort((a, b) => a.title.localeCompare(b.title));
  modal(title, (close) => {
    if (!all.length) return h('p', { class: 'v-p' }, 'Add a book first.');
    let done = false;
    const go = (id) => { if (done) return; done = true; close(); onPick(id); };
    // the few you're most likely after are one tap; anything else, type a few letters
    const quick = list.length && list.length <= 12 && list.length < all.length
      ? h('div', { class: 'v-field' }, h('span', { class: 'v-lb' }, groupLabel),
        h('div', { class: 'v-qpick' }, list.map((b) => h('button', { type: 'button', class: 'v-qp', onclick: () => go(b.id) }, b.title))))
      : null;
    const label = (b) => `${b.title}${(b.authors || []).filter(Boolean).length ? ' · ' + b.authors.filter(Boolean).join(' & ') : ''}`;
    const byLabel = new Map(all.map((b) => [label(b).toLowerCase(), b.id]));
    const inp = textIn('', 'Type a title or author…', 'text', { autocomplete: 'off' });
    const err = h('p', { class: 'v-err', hidden: true }, 'No book on your shelf matches that.');
    suggest(inp, () => all.map(label));
    inp.addEventListener('change', () => { const id = byLabel.get(inp.value.trim().toLowerCase()); if (id) go(id); });
    inp.addEventListener('input', () => { err.hidden = true; });
    const find = () => {
      const t = inp.value.trim().toLowerCase(); if (!t) return null;
      return byLabel.get(t) || all.find((b) => b.title.toLowerCase() === t)?.id || all.find((b) => label(b).toLowerCase().includes(t))?.id || null;
    };
    const mystery = extra ? h('div', { class: 'v-row v-center' }, h('button', { type: 'button', class: 'v-qp v-qp-ghost', onclick: () => go(extra.id) }, extra.label)) : null;
    const form = h('form', { class: 'v-form', novalidate: true }, quick, field(quick ? 'Or find another book' : 'Which book?', inp), err, mystery,
      h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, 'Next ☾')));
    form.addEventListener('submit', (e) => { e.preventDefault(); const id = find(); if (id) go(id); else if (!inp.value.trim() && list.length === 1) go(list[0].id); else err.hidden = false; });
    return form;
  });
}
// time read: hours and minutes side by side (either, or both: 90 minutes works too)
function timeIn(total = 0) {
  total = Math.max(0, Math.round(Number(total) || 0));
  const hrs = textIn(total >= 60 ? Math.floor(total / 60) : '', '0', 'number', { min: 0, inputmode: 'numeric', 'aria-label': 'Hours' });
  const mns = textIn(total ? total % 60 || (total >= 60 ? '' : total) : '', '0', 'number', { min: 0, inputmode: 'numeric', 'aria-label': 'Minutes' });
  const el = h('div', { class: 'v-time' }, h('div', { class: 'v-tbox' }, hrs, h('span', null, 'hrs')), h('div', { class: 'v-tbox' }, mns, h('span', null, 'mins')));
  return { el, hrs, mns, get: () => Math.max(0, Math.round((Number(hrs.value) || 0) * 60 + (Number(mns.value) || 0))),
    set: (v) => { v = Math.max(0, Math.round(Number(v) || 0)); hrs.value = v >= 60 ? Math.floor(v / 60) : ''; mns.value = v ? v % 60 : ''; } };
}

export function logForm(id) {
  if (!id) return pickBook('Log a reading session', (bid) => logForm(bid), undefined, undefined, { id: LOOSE_ID, label: '✦ A book I can\'t remember' });
  if (id === LOOSE_ID) return looseForm();
  const b = getBook(id); if (!b) return;
  modal('Log a reading session', (close) => {
    const date = textIn(todayISO(), '', 'date');
    const now = textIn('', String(b.currentPage || 0), 'number', { min: 0, inputmode: 'numeric' });
    const pages = textIn('', '0', 'number', { min: 0, inputmode: 'numeric' });
    const mins = timeIn(0);
    // An earlier day (adding old sessions) works from what was logged before that day and
    // leaves where you're up to now alone; your newest session works from your current page.
    const logs = () => b.log || [];
    const isLatest = () => { const d = date.value || todayISO(); return !logs().some((l) => (l.date || '') > d); };
    const startOfRead = () => { const r = (b.reads || []).filter((x) => x.start).at(-1); return r ? r.start : ''; };
    const isToday = () => (date.value || todayISO()) >= todayISO();
    const before = () => {
      if (isLatest() && isToday()) return Number(b.currentPage) || 0;
      const d = date.value, s0 = startOfRead();
      return logs().filter((l) => (l.date || '') <= d && (!s0 || s0 > d || (l.date || '') >= s0)).reduce((t, l) => t + (Number(l.pages) || 0) + (Number(l.heard) || 0), 0);
    };
    const nowHint = h('small', { class: 'v-hint' });
    // ---- listening: where you're up to in the audio, turned into the same place in the book
    const lastHow = (logs().filter((l) => l.date).at(-1) || {}).how;
    const audFmt = (b.formats || []).some((x) => /audio/i.test(x));
    const how = chips([['read', 'Read'], ['listen', 'Listened']], lastHow === 'listen' || (!logs().length && audFmt) ? 'listen' : 'read');
    const tp = () => Number(b.totalPages) || 0;
    const alenIn = timeIn(b.audioLength || 0);
    const atIn = timeIn(0), heardMins = timeIn(0);
    const spd = () => Number(b.speed) || 1;
    const alen = () => alenIn.get();
    const prevAt = () => { const L = alen(); if (!L) return 0; if (tp()) return Math.round((before() / tp()) * L); return Number(b.audioAt) || 0; };
    const atHint = h('small', { class: 'v-hint' }), lisNote = h('p', { class: 'v-hint v-lisnote' });
    let heardTouched = false;
    heardMins.el.addEventListener('input', () => { heardTouched = true; });
    const lenRow = field('How long is the audiobook?', alenIn.el, 'Saved to the book, so you only add it once');
    const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`);
    const lisPage = () => (tp() && alen() ? Math.min(tp(), Math.round((atIn.get() / alen()) * tp())) : 0);
    const lisSync = () => {
      const L = alen(), was = prevAt(), at = atIn.get();
      lenRow.hidden = !!Number(b.audioLength);
      atHint.textContent = L ? `of ${hm(L)} · you were at ${hm(was)}` : 'add how long the audiobook is first';
      const got = Math.max(0, at - was);
      if (!heardTouched && got) heardMins.set(Math.round(got / spd()));
      lisNote.textContent = at && L && at <= was ? `☾ you were already at ${hm(was)} before this` : at && L ? `✦ that's ${hm(got)} of book${tp() ? ` · about ${Math.max(0, lisPage() - before())} pages, so the book moves to page ${lisPage()} (${Math.round((lisPage() / tp()) * 100)}%)` : ` · ${Math.min(100, Math.round((at / L) * 100))}% of the way`}` : '';
    };
    [alenIn.el, atIn.el, date].forEach((e) => { e.addEventListener('input', lisSync); e.addEventListener('change', lisSync); });
    const pastNote = h('p', { class: 'v-hint v-past', hidden: true }, '☾ An earlier day: this goes into your log in date order, and only moves your page on if it gets further than the page you\'re on now.');
    const sync = () => {
      const st = before();
      now.placeholder = String(st);
      nowHint.textContent = `you were on page ${st}${b.totalPages ? ` of ${b.totalPages}` : ''}`;
      pastNote.hidden = isToday();
      if (now.value !== '') pages.value = Math.max(0, Number(now.value) - st);
    };
    now.addEventListener('input', sync); date.addEventListener('change', sync); date.addEventListener('input', sync);
    const readBits = [h('div', { class: 'v-grid2' }, h('label', { class: 'v-field' }, h('span', { class: 'v-lb' }, 'Now on page'), now, nowHint), field('Pages read', pages)),
      field('Time read (optional)', mins.el, 'Hours, minutes or both. Used for your pages-an-hour and time read')];
    const lisBits = [lenRow, h('div', { class: 'v-grid2' }, h('div', { class: 'v-field' }, h('span', { class: 'v-lb' }, 'I\'m now at'), atIn.el, atHint), field('Time I spent listening', heardMins.el, `worked out at your usual ${spd()}× · change it if not`)), lisNote];
    const mode = () => { const L = how.get() === 'listen'; readBits.forEach((e) => { e.hidden = L; }); lisBits.forEach((e) => { e.hidden = !L; }); if (L) lisSync(); else lenRow.hidden = true; };
    how.addEventListener('change', mode);
    const form = h('form', { class: 'v-form', novalidate: true },
      h('p', { class: 'v-p' }, b.title),
      field('How did you take it in?', how),
      field('When', date), pastNote, ...readBits, ...lisBits,
      h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, 'Write it in the log ☾')));
    sync(); mode();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const L = how.get() === 'listen';
      let p = Number(pages.value) || 0, m = mins.get(), entry, reached;
      if (L) {
        const len = alen(), at = atIn.get(), was = prevAt();
        if (!len) return err(form, 'Add how long the audiobook is.');
        if (!at) return err(form, 'Add where you\'re up to in the audio.');
        if (at > len) return err(form, 'That\'s past the end of the audiobook. Check the length?');
        if (at <= was) return err(form, `You were already at ${hm(was)}. Add where you got up to after this session.`);
        m = heardMins.get() || Math.round(Math.max(0, at - was) / spd());
        if (!m) return err(form, 'Add how long you spent listening.');
        if (!Number(b.audioLength)) b.audioLength = len;
        reached = tp() ? lisPage() : 0;
        entry = { date: date.value || todayISO(), pages: 0, heard: tp() ? Math.max(0, reached - before()) : 0, audio: Math.max(0, at - was), minutes: m, how: 'listen' };
        if (isLatest()) b.audioAt = at;
      } else {
        if (!p && !m) return err(form, 'Add the page you\'re on or how many pages you read.');
        reached = now.value !== '' ? Number(now.value) : before() + p;   // worked out before this session joins the log
        entry = { date: date.value || todayISO(), pages: p, minutes: m };
      }
      const latest = isLatest();
      b.log = b.log || [];
      b.log.push(entry);
      b.log.sort((x, y) => (x.date || '').localeCompare(y.date || ''));
      if (!latest) { commit(); close(); toast('Added to the log ☾'); return; }
      // today moves you on; an earlier day (filling in old sessions) only moves you on if it gets
      // further than the page you've already said you're on, so back-filling never overshoots
      if (!L || tp()) b.currentPage = isToday() ? reached : Math.max(Number(b.currentPage) || 0, reached);
      if (b.status === 'tbr' || b.status === 'paused') { b.status = 'reading'; if (!b.reads?.some((r) => !r.end)) (b.reads = b.reads || []).push({ start: date.value || todayISO(), end: '' }); }
      let done = false;
      if (b.status === 'reading' && ((b.totalPages && b.currentPage >= b.totalPages) || (L && !b.totalPages && b.audioLength && b.audioAt >= b.audioLength))) {
        const r = b.reads.find((x) => !x.end); if (r) r.end = date.value || todayISO();
        b.status = 'finished'; if (b.totalPages) b.currentPage = b.totalPages; done = true;
      }
      commit(); close(); toast(done ? 'Finished! ✦ Don\'t forget your stars.' : 'Logged ☾');
    });
    return form;
  });
}

export function editLogForm(id, i) {
  const b = getBook(id); if (!b) return;
  // i is the session's place in the book's own log (as the book page lists it), not a sorted copy
  const l = (b.log || [])[Number(i)]; if (!l) return;
  modal('A reading session', (close) => {
    const L = l.how === 'listen';
    const date = textIn(l.date, '', 'date'); const pages = textIn((L ? l.heard : l.pages) ?? 0, '0', 'number', { min: 0 }); const mins = timeIn(l.minutes ?? 0);
    const form = h('form', { class: 'v-form', novalidate: true }, h('p', { class: 'v-p' }, L ? `${b.title} · ∿ listened` : b.title), field('When', date), h('div', { class: 'v-grid2' }, field(L ? 'Pages it covered' : 'Pages read', pages), field(L ? 'Time listening' : 'Time read', mins.el)),
      h('div', { class: 'v-actions' }, h('button', { type: 'button', class: 'v-link danger', onclick: async () => { if (await confirmBox('Delete this reading session?')) { b.log = b.log.filter((x) => x !== l); commit(); close(); } } }, 'Delete'),
        h('button', { type: 'submit', class: 'v-go' }, 'Save ☾')));
    form.addEventListener('submit', (e) => { e.preventDefault(); Object.assign(l, L ? { date: date.value || l.date, heard: Number(pages.value) || 0, minutes: mins.get() } : { date: date.value || l.date, pages: Number(pages.value) || 0, minutes: mins.get() }); b.log.sort((x, y) => (x.date || '').localeCompare(y.date || '')); commit(); close(); });
    return form;
  });
}
export function startRereadForm(b) {
  b.reads = b.reads || []; b.reads.push({ start: todayISO(), end: '' }); b.status = 'reading'; b.currentPage = 0; commit(); toast('A new read begins ☾');
}

// ---------------------------------------------------------------- quote
export const QUOTE_TAGS = ['badass', 'cute', 'faves', 'heartbreaking', 'holy-shit', 'lol', 'relateable', 'book-boyfriend', 'yearning', 'devoted', 'possessive', 'tension', 'ominous', 'foreshadowing', 'profound'];
export function quoteForm(existing, bookId, preset) {
  const q = existing ? structuredClone(existing) : { id: uid(), text: '', bookId: bookId || '', tags: [], created: todayISO(), ...(preset || {}) };
  modal(existing ? 'Edit this quote' : 'Keep a quote', (close) => {
    const text = area(q.text, 'The quote itself. Press Enter for a new paragraph.', 6);
    // any title: pick one from your shelf, or type a book that isn't on it
    const shelf = lib().books.slice().sort((a, b) => a.title.localeCompare(b.title));
    const cur = q.bookId ? shelf.find((b) => b.id === q.bookId) : null;
    const listId = 'v-bklist-' + uid();
    const bk = textIn(cur ? cur.title : (q.book || ''), 'Start typing a title…', 'text', { list: listId, autocomplete: 'off' });
    const bkList = h('datalist', { id: listId }, shelf.map((b) => h('option', { value: b.title })));
    const match = () => { const t = bk.value.trim().toLowerCase(); return t ? shelf.find((b) => b.title.trim().toLowerCase() === t) : null; };
    const bkNote = h('small', { class: 'v-hint' });
    const showNote = () => { const t = bk.value.trim(); bkNote.textContent = !t ? 'Pick a book from your shelf, or type any title.' : match() ? '☾ On your shelf' : '✦ Not on your shelf: add the author below'; };
    bk.addEventListener('input', showNote); showNote();
    const page = textIn(q.page ?? '', '13 or 217-218');
    const speaker = textIn(q.speaker, 'Who said it (optional)');
    const tags = tagInput(q.tags, uniq([...QUOTE_TAGS, ...lib().quotes.flatMap((x) => x.tags || [])]), 'Tag (lol, yearning…)');
    const comment = area(q.comment, 'Your thoughts (optional)', 2);
    const author = textIn(q.author, 'Author (only if it isn\'t from a book on your shelf)', 'text', { list: listId + '-a', autocomplete: 'off' });
    const auList = h('datalist', { id: listId + '-a' }, uniq(lib().books.flatMap((b) => b.authors || []).concat(lib().quotes.map((x) => x.author).filter(Boolean))).sort().map((a) => h('option', { value: a })));
    const flags = chips([['fave', '💘 A favourite'], ['oracle', '☾ Show it on the homepage'], ['homeOnly', '⌂ Only on the homepage (not on the book page)']], [q.fave ? 'fave' : '', q.oracle ? 'oracle' : '', q.homeOnly ? 'homeOnly' : ''].filter(Boolean), true);
    const form = h('form', { class: 'v-form', novalidate: true },
      field('Quote', text), h('label', { class: 'v-field' }, h('span', { class: 'v-lb' }, 'Book'), bk, bkList, bkNote), h('div', { class: 'v-grid2' }, field('Page', page), field('Speaker', speaker)),
      field('Tags', tags), field('Comment', comment), h('label', { class: 'v-field' }, h('span', { class: 'v-lb' }, 'Author'), author, auList), field('', flags),
      h('div', { class: 'v-actions' },
        existing ? h('button', { type: 'button', class: 'v-link danger', onclick: async () => { if (await confirmBox('Delete this quote?')) { lib().quotes = lib().quotes.filter((x) => x.id !== q.id); commit(); close(); } } }, 'Delete') : null,
        h('button', { type: 'submit', class: 'v-go' }, 'Seal it in the vault ☾')));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!text.value.trim()) return err(form, 'Write the quote first.');
      const hit = match();
      Object.assign(q, { text: text.value.trim(), bookId: hit ? hit.id : '', book: hit ? '' : bk.value.trim(), page: page.value.trim(), speaker: speaker.value.trim(), tags: tags.get().map((t) => t.toLowerCase().replace(/^#/, '').replace(/\s+/g, '-')), comment: comment.value.trim(), author: author.value.trim(), fave: flags.get().includes('fave'), oracle: flags.get().includes('oracle') || flags.get().includes('homeOnly'), homeOnly: flags.get().includes('homeOnly') });
      const L = lib(); const i = L.quotes.findIndex((x) => x.id === q.id); if (i >= 0) L.quotes[i] = q; else L.quotes.push(q);
      commit(); close(); toast('Sealed ☾');
    });
    return form;
  }, { wide: true });
}

// ---------------------------------------------------------------- author details
export function authorForm(name) {
  const a = structuredClone((Object.hasOwn(lib().authors, name) && lib().authors[name]) || {});
  modal(name, (close) => {
    const image = coverPick(a.image, null, saveCover);
    const genres = tagInput(a.genres || [], [], 'Dark Romantasy…');
    const bio = area(a.bio, 'A little about them. A blank line starts a new paragraph.', 6);
    // quotes: a list (each quote kept whole, however many lines) with one box below to add a new one or change one
    const qs = (a.quotes || []).map((q) => ({ ...q }));
    const qText = area('', 'Type or paste a quote. It can run over several lines.', 3);
    const qFrom = textIn('', 'Which book? (optional)', 'text', { list: 'v-aq-dl' });
    const qAdd = h('button', { type: 'button', class: 'v-btn' }, 'Add ✦');
    const qList = h('div', { class: 'v-qlist' });
    let editing = -1;
    const qReset = () => { editing = -1; qText.value = ''; qFrom.value = ''; qAdd.textContent = 'Add ✦'; };
    const qDraw = () => qList.replaceChildren(...qs.map((q, i) => h('div', { class: 'v-qitem' + (i === editing ? ' on' : '') },
      h('q', null, q.text), q.from ? h('small', null, q.from) : null,
      h('span', { class: 'v-qact' },
        h('button', { type: 'button', 'data-hint': 'Change this quote', 'aria-label': 'Change this quote', onclick: () => { editing = i; qText.value = q.text; qFrom.value = q.from || ''; qAdd.textContent = 'Update ✦'; qDraw(); qText.focus(); } }, '✎'),
        h('button', { type: 'button', 'data-hint': 'Remove this quote', 'aria-label': 'Remove this quote', onclick: () => { qs.splice(i, 1); if (editing === i) qReset(); else if (editing > i) editing--; qDraw(); } }, '✕')))));
    const qTake = () => {   // the box's quote goes into the list (a new one, or the one being changed)
      const t = qText.value.trim(); if (!t) return;
      const q = { text: t }; if (qFrom.value.trim()) q.from = qFrom.value.trim();
      if (editing >= 0) qs[editing] = q; else qs.push(q);
      qReset(); qDraw();
    };
    qAdd.addEventListener('click', qTake);
    qDraw();
    const theirBooks = uniq(lib().books.filter((x) => (x.authors || []).includes(name)).map((x) => x.title));
    const quotes = h('div', { class: 'v-qwrap' }, qList, h('div', { class: 'v-qcomp' }, qText, h('div', { class: 'v-qrow' }, h('span', { class: 'v-qfrom' }, 'From'), qFrom, qAdd)),
      h('datalist', { id: 'v-aq-dl' }, theirBooks.map((t) => h('option', { value: t }))));
    const link = textIn(a.goodreads, 'https://www.goodreads.com/…', 'url');
    const flags = chips([['fave', '♥ A favourite author'], ['rb', '☾ Read them before I started this']], [a.fave ? 'fave' : '', a.readBefore ? 'rb' : ''].filter(Boolean), true);
    const form = h('form', { class: 'v-form', novalidate: true },
      h('div', { class: 'v-top' }, image, h('div', { class: 'v-topside' }, field('Writes', genres), field('', flags))),
      field('Bio', bio), field('Quotes', quotes), field('Goodreads', link),
      h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, 'Save ✦')));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      qTake();   // a quote still in the box is kept, not lost
      lib().authors[name] = { ...a, image: image.get(), genres: genres.get(), bio: bio.value, goodreads: safeHref(link.value.trim()) === '#' ? '' : safeHref(link.value.trim()), fave: flags.get().includes('fave'), readBefore: flags.get().includes('rb'),
        quotes: qs };
      commit(); close(); toast('Saved ✦');
    });
    return form;
  }, { wide: true });
}

export function seriesForm(name) {
  const sInfo = structuredClone((Object.hasOwn(lib().series, name) && lib().series[name]) || {});
  modal(name, (close) => {
    const nm = textIn(name, 'Series name');
    const total = textIn(sInfo.booksInSeries ?? '', 'Leave empty to count your books', 'number', { min: 1 });
    const read = textIn(sInfo.booksRead ?? '', 'Leave empty to count finished books', 'number', { min: 0 });
    const type = chips([['', 'Work it out'], ['standalones', 'Standalones'], ['duology', 'Duology'], ['trilogy', 'Trilogy'], ['quartet', 'Quartet'], ['series', 'Series']], sInfo.type || '');
    const st = chips([['', 'Work it out for me'], ['reading', 'Reading'], ['paused', 'Paused'], ['waiting', 'Bookless void'], ['tbr', 'TBR'], ['complete', 'Complete'], ['dnf', 'Dropped']], sInfo.status || '');
    const page = chips([['yes', 'Yes'], ['no', 'No, just the pop-up']], sInfo.noPage ? 'no' : 'yes');
    const err = h('p', { class: 'v-err', role: 'alert', hidden: true });
    const form = h('form', { class: 'v-form', novalidate: true }, field('Name', nm, 'Renaming moves its recaps, characters and everything else across, and renames it on every book in it'),
      h('div', { class: 'v-grid2' }, field('Books in the series', total), field('Books read', read)), field('Kind', type), field('Status', st), field('Its own page', page, 'Recaps, characters and the rest are kept, just hidden, while this is off'),
      err, h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, 'Save ✦')));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const L = lib();
      const info = { ...sInfo, booksInSeries: total.value ? Number(total.value) : null, booksRead: read.value ? Number(read.value) : null, type: type.get(), status: st.get(), noPage: page.get() === 'no' };
      const to = nm.value.trim().replace(/\s+/g, ' ').slice(0, 200);
      if (!to || to === name) { L.series[name] = info; commit(); close(); toast('Saved ✦'); return; }
      if (SPECIAL.has(to)) { err.hidden = false; err.textContent = 'That name is one of a few words the app keeps for itself. Add a word to it.'; return; }
      if (['standalone', 'series'].includes(to.toLowerCase())) { err.hidden = false; err.textContent = 'That word is kept for books that aren\'t in a series. Pick another name.'; return; }
      // a series by that name already: put the two together (lists joined, this form's choices win where set)
      const there = L.series[to] || (L.books.some((b) => b.series === to) ? {} : null);
      if (there && !(await confirmBox(`There's already a series called “${to}”. Put the two together?`, 'Put them together'))) return;
      let out = info;
      if (there) {
        out = { ...there };
        for (const [k, v] of Object.entries(info)) {
          if (Array.isArray(v)) out[k] = [...(Array.isArray(there[k]) ? there[k] : []), ...v];
          else if (v && typeof v === 'object') out[k] = { ...(there[k] && typeof there[k] === 'object' ? there[k] : {}), ...v };
          else if (v !== null && v !== '' && v !== undefined && !(k === 'noPage' && v === false && there.noPage)) out[k] = v;
        }
      }
      for (const b of L.books) if (b.series === name) b.series = to;
      for (const st2 of L.sets || []) if (st2.name === name) st2.name = to;
      L.series[to] = out; delete L.series[name];
      commit(); close(); toast('Renamed ✦');
      if (location.hash === `#/series/${encodeURIComponent(name)}`) location.hash = `#/series/${encodeURIComponent(to)}`;
    });
    return form;
  });
}

// ---------------------------------------------------------------- a mood board picture
export function pictureForm(id, i) {
  const b = getBook(id); if (!b) return;
  const p = i == null ? { pic: null, caption: '' } : structuredClone((b.board || [])[Number(i)] || {});
  modal(i == null ? 'Pin a picture to the mood board' : 'A mood board picture', (close) => {
    const pic = coverPick(p.pic, null, saveCover);
    const cap = textIn(p.caption, 'A few words under it');
    const form = h('form', { class: 'v-form', novalidate: true }, field('Picture', pic), field('Caption', cap),
      h('div', { class: 'v-actions' }, i != null ? h('button', { type: 'button', class: 'v-link danger', onclick: async () => { if (await confirmBox('Take this picture off the board?')) { b.board.splice(Number(i), 1); commit(); close(); } } }, 'Remove') : null,
        h('button', { type: 'submit', class: 'v-go' }, 'Pin it ✦')));
    form.addEventListener('submit', (e) => { e.preventDefault(); const v = pic.get(); if (!v) return err(form, 'Choose a picture or paste a link.'); const n = { pic: v, caption: cap.value.trim() }; b.board = b.board || []; if (i == null) b.board.push(n); else b.board[Number(i)] = n; commit(); close(); });
    return form;
  }, { wide: true });
}

// ---------------------------------------------------------------- manhwa
export const MH_SHELVES = [['reading', 'reading'], ['caught', 'caught up'], ['hiatus', 'on hiatus'], ['finished', 'finished'], ['dropped', 'dropped'], ['tbr', 'to read']];
export function manhwaForm(existing) {
  const m = existing ? structuredClone(existing) : { id: uid(), shelf: 'reading', reads: [{ start: todayISO(), end: '' }], log: [], arcs: [], genres: [], tropes: [], pubStatus: 'ongoing', created: todayISO() };
  modal(existing ? 'Edit this series' : 'A new manhwa', (close) => {
    const f = {
      title: textIn(m.title, 'Series title'), story: tagInput(creatorsOf(m.story), allCreators(), 'Story by · Enter after each name'), art: tagInput(creatorsOf(m.art), allCreators(), 'Art by · Enter after each name'), platform: textIn(m.platform, 'Webtoon, Tapas…'),
      cover: coverPick(m.cover, null, saveCover), caption: textIn(m.caption, 'my comfort chaos'),
      shelf: chips(MH_SHELVES, m.shelf), rating: textIn(m.rating ?? '', 'out of 10', 'number', { min: 0, max: 10, step: '0.5' }), ratingWords: textIn(m.ratingWords, 'so good it hurts'),
      fave: chips([['yes', '♥ Favourite']], m.fave ? ['yes'] : [], true),
      pub: chips([['ongoing', 'ongoing'], ['completed', 'completed'], ['hiatus', 'hiatus'], ['season break', 'season break']], m.pubStatus),
      day: h('select', { class: 'v-in' }, ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => h('option', { value: d, selected: d === (m.updateDay || '') }, d || '— none —'))),
      latest: textIn(m.latestChapter == null || m.latestChapter === '' ? '' : chaptersOut(m), 'How many are out', 'number', { min: 0 }),
      onCh: textIn((m.reads || []).filter((r) => r.start).slice(-1)[0]?.before ?? '', 'Chapters read before you started logging', 'number', { min: 0 }),
      genres: tagInput(m.genres, allTags('genres', 'manhwa'), 'Genre', 'g'), tropes: tagInput(m.tropes, allTags('tropes', 'manhwa'), 'Trope'),
      leftOff: area(m.leftOff, 'Where you stopped', 2), notes: area(m.notes, 'Anything you like', 4),
    };
    const form = h('form', { class: 'v-form', novalidate: true },
      h('div', { class: 'v-top' }, f.cover, h('div', { class: 'v-topside' }, field('Title', f.title), h('div', { class: 'v-grid2' }, field('Story', f.story), field('Art', f.art)), field('Where to read', f.platform), field('Polaroid caption', f.caption))),
      field('Shelf', f.shelf),
      h('div', { class: 'v-grid2' }, field('Rating /10', f.rating), field('In a few words', f.ratingWords)), field('', f.fave),
      field('Publishing', f.pub), h('div', { class: 'v-grid2' }, field('Chapters out', f.latest, 'For a completed series, the total'), field("I'm on chapter", f.onCh, 'Only if you read some before tracking')), field('New chapters on', f.day),
      field('Genres', f.genres), field('Tropes', f.tropes), field('Where I left off', f.leftOff), field('Notes', f.notes),
      h('div', { class: 'v-actions' },
        existing ? h('button', { type: 'button', class: 'v-link danger', onclick: async () => { if (await confirmBox(`Delete “${m.title}”?`)) { lib().manhwa = lib().manhwa.filter((x) => x.id !== m.id); deleteCover(m.cover); commit(); close(); location.hash = '#/manhwa'; } } }, 'Delete') : null,
        h('button', { type: 'submit', class: 'v-go' }, 'Pin it to the wall ✦')));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!f.title.value.trim()) return err(form, 'Give it a title first.');
      Object.assign(m, { title: f.title.value.trim(), story: f.story.get(), art: f.art.get(), platform: f.platform.value.trim(), cover: f.cover.get(), caption: f.caption.value.trim(),
        shelf: f.shelf.get(), pause: f.shelf.get() === 'hiatus' && m.shelf === 'hiatus' ? !!m.pause : false, rating: f.rating.value === '' ? null : Math.min(10, Math.max(0, Number(f.rating.value))), ratingWords: f.ratingWords.value.trim(), fave: f.fave.get().length > 0, faveOn: f.fave.get().length > 0 ? (m.faveOn || (m.fave ? '' : todayISO())) : '',   // faveOn: when it became a fave (for the archive's "new fave")
        pubStatus: f.pub.get(), updateDay: f.day.value, latestChapter: f.latest.value === '' ? null : Number(f.latest.value), latestAsOf: todayISO(), genres: f.genres.get(), tropes: f.tropes.get(), leftOff: f.leftOff.value, notes: f.notes.value });
      { const rs = (m.reads || []).filter((r) => r.start); const r = rs[rs.length - 1] || (m.reads = [...(m.reads || []), { start: (m.log || []).map((l) => l.date).filter(Boolean).sort()[0] || todayISO(), end: '' }], m.reads[m.reads.length - 1]); const v = f.onCh.value === '' ? 0 : Math.max(0, Math.round(Number(f.onCh.value)) || 0); if (v) r.before = v; else delete r.before; }
      if (m.shelf === 'finished' || m.shelf === 'dropped') { const r = m.reads.find((x) => !x.end); if (r) r.end = todayISO(); }
      const L = lib(); const i = L.manhwa.findIndex((x) => x.id === m.id); if (i >= 0) L.manhwa[i] = m; else L.manhwa.push(m);
      commit(); close(); toast('Pinned ✦'); if (!existing) location.hash = '#/manhwa/' + m.id;
    });
    return form;
  }, { wide: true, icon: '✧' });
}
// the chapter you're on right now (chapters you'd read before logging + everything logged this read-through)
export function chapterNow(m) {
  const rs = (m.reads || []).filter((r) => r.start); const r = rs[rs.length - 1];
  if (!r) return sum((m.log || []).map((l) => Number(l.chapters) || 0));
  return (Number(r.before) || 0) + sum((m.log || []).filter((l) => readOf(rs, l.date) === rs.length - 1).map((l) => Number(l.chapters) || 0));
}
// add chapters to a day's log (several taps on the same day make one session)
export function addChapters(m, n, date = todayISO()) {
  m.log = m.log || [];
  const l = m.log.find((x) => x.date === date);
  if (l) l.chapters = (Number(l.chapters) || 0) + n; else m.log.push({ date, chapters: n });
  m.log.sort((x, y) => x.date.localeCompare(y.date));
  // a session dated before the current read-through's start (but after the last one ended) pulls the start back to it
  const rs = (m.reads || []).filter((r) => r.start); const r = rs[rs.length - 1];
  if (r && date < r.start && readOf(rs, date) === rs.length - 1) r.start = date;
}
export function chapterForm(m, focusUpTo = false) {
  modal('Log some chapters', (close) => {
    const now0 = chapterNow(m);
    const date = textIn(todayISO(), '', 'date');
    const upTo = textIn('', `You were on ${now0}`, 'number', { min: 1, inputmode: 'numeric' });
    const ch = textIn('', 'Or how many you read', 'number', { min: 1, inputmode: 'numeric' });
    const said = h('div', { class: 'v-calc', 'aria-live': 'polite' });
    const sync = () => { const v = Math.round(Number(upTo.value)); const n = v - now0; said.textContent = upTo.value === '' ? '' : n > 0 ? `that's ${n} ${n === 1 ? 'chapter' : 'chapters'} ✦ (${now0 + 1} → ${v})` : `you were already on chapter ${now0}`; if (upTo.value !== '') ch.value = ''; };
    upTo.addEventListener('input', sync);
    ch.addEventListener('input', () => { if (ch.value !== '') { upTo.value = ''; said.textContent = ''; } });
    const form = h('form', { class: 'v-form', novalidate: true }, h('p', { class: 'v-p' }, m.title), field('When', date),
      field("I'm now on chapter", upTo, "The app works out how many that is"), said, field('Chapters read', ch, 'Only if you’d rather count them'),
      h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, 'Write it down ☾')));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const n = upTo.value !== '' ? Math.round(Number(upTo.value)) - now0 : Math.round(Number(ch.value));
      if (upTo.value !== '' && n <= 0) return err(form, `You were already on chapter ${now0}.`);
      if (!n || n < 0) return err(form, "Which chapter are you on now?");
      addChapters(m, n, date.value || todayISO()); commit(); close(); toast(`${n} ${n === 1 ? 'chapter' : 'chapters'} logged ☾`);
    });
    if (focusUpTo) setTimeout(() => upTo.focus(), 50);
    return form;
  });
}
// change or remove one day's session in a manhwa's reading log
// story by / art by: a list of names (older series kept one line of text; a comma there still means two people)
export const creatorsOf = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((x) => String(x).trim()).filter(Boolean);
const allCreators = () => [...new Set(lib().manhwa.flatMap((x) => [...creatorsOf(x.story), ...creatorsOf(x.art)]))].sort((a, b) => a.localeCompare(b));
export function chapterEditForm(m, date) {
  const l = (m.log || []).find((x) => x.date === date); if (!l) return;
  modal('Change a session', (close) => {
    const d = textIn(l.date, '', 'date');
    const n = textIn(String(l.chapters), 'Chapters read', 'number', { min: 1, inputmode: 'numeric' });
    const del = h('button', { type: 'button', class: 'v-link danger' }, 'Delete');
    const form = h('form', { class: 'v-form', novalidate: true }, h('p', { class: 'v-p' }, m.title), field('When', d), field('Chapters read', n, 'Sessions on the same day are added together'),
      h('div', { class: 'v-actions' }, del, h('button', { type: 'submit', class: 'v-go' }, 'Save ☾')));
    del.addEventListener('click', async () => { if (!(await confirmBox('Delete this session?'))) return; m.log = m.log.filter((x) => x !== l); commit(); close(); toast('Session deleted'); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const c = Math.round(Number(n.value));
      if (!c || c < 1) return err(form, 'How many chapters?');
      if (!d.value) return err(form, 'Pick a date.');
      m.log = m.log.filter((x) => x !== l); addChapters(m, c, d.value); commit(); close(); toast('Session updated ☾');
    });
    return form;
  });
}
export function arcForm(m) {
  modal('How did an arc feel?', (close) => {
    const name = textIn('', 'Arc name'); const range = textIn('', 'ch 1–30');
    const mood = chips([['loved', 'loved it'], ['cried', 'cried'], ['obsessed', 'obsessed'], ['slow', 'slow'], ['meh', 'meh']], 'loved');
    const form = h('form', { class: 'v-form', novalidate: true }, field('Arc', name), field('Chapters', range), field('Mood', mood),
      h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, 'Add it ✦')));
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!name.value.trim()) return err(form, 'Name the arc.'); (m.arcs = m.arcs || []).push({ name: name.value.trim(), range: range.value.trim(), mood: mood.get() }); commit(); close(); });
    return form;
  });
}

// the goal button: brewed in the dark themes, a plainer word in the light ones
const goalWord = () => (document.body.classList.contains('vault-enchanted') ? 'Set my goal ♡' : 'Brew it ✦');
export function goalForm(year) {
  modal(`Your ${year} goal`, (close) => {
    const n = textIn(lib().settings.goals?.[year] ?? '', 'How many books', 'number', { min: 1, inputmode: 'numeric' });
    const form = h('form', { class: 'v-form', novalidate: true }, field(`Books to read in ${year}`, n, 'Leave empty or 0 for no goal'), h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, goalWord())));
    form.addEventListener('submit', (e) => { e.preventDefault(); lib().settings.goals = { ...(lib().settings.goals || {}), [year]: Number(n.value) || 0 }; commit(); close(); });
    return form;
  }, { icon: '⚗' });
}

export function pickQuote(bookId) {
  const b = getBook(bookId); if (!b) return;
  const qs = lib().quotes.filter((q) => q.bookId === bookId && !q.homeOnly)
    .sort((x, y) => (parseFloat(x.page) || 1e9) - (parseFloat(y.page) || 1e9));
  modal(`Edit a quote · ${qs.length}`, (close) => {
    const find = textIn('', 'Search words, page, speaker or tag…', 'search');
    const count = h('p', { class: 'v-hint v-qcount' });
    const list = h('div', { class: 'v-qlist', role: 'list' });
    const draw = () => {
      const t = find.value.trim().toLowerCase();
      const hits = qs.filter((q) => !t || [q.text, q.page, q.speaker, q.comment, ...(q.tags || [])].join(' ').toLowerCase().includes(t));
      list.replaceChildren(...hits.map((q) => {
        const btn = h('button', { type: 'button', class: 'v-qrow', role: 'listitem' },
          h('span', { class: 'v-qpg' }, q.page ? `p. ${q.page}` : '—'),
          h('span', { class: 'v-qtx' }, plain(q.text || '')),
          q.fave || q.oracle ? h('span', { class: 'v-qmk' }, `${q.fave ? '💘' : ''}${q.oracle ? '☾' : ''}`) : null);
        btn.addEventListener('click', () => { close(); quoteForm(q); });
        return btn;
      }));
      count.textContent = t ? `${hits.length} of ${qs.length} match` : `${qs.length} quotes · tap one to edit`;
      if (!hits.length) list.append(h('p', { class: 'v-p' }, 'No quotes match that.'));
    };
    let tm; find.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 120); });
    draw(); setTimeout(() => find.focus(), 50);
    return h('div', { class: 'v-form' }, find, count, list);
  }, { wide: true });
}

// the quotes on your homepage (the oracle): see them all, tap one to edit it, or take it off the homepage
export function homeQuotes() {
  modal('Your homepage quotes', (close) => {
    // a long list stays easy to use: search it, filter it, and each quote is one line until you tap it
    const find = textIn('', 'Search words, book, author or speaker…', 'search');
    let only = 'all';
    const pills = h('div', { class: 'v-qpills' });
    const count = h('p', { class: 'v-hint v-qcount' });
    const list = h('div', { class: 'v-qlist v-qlist-home', role: 'list' });
    const draw = () => {
      const all = lib().quotes.filter((q) => q.text && q.oracle);
      const t = find.value.trim().toLowerCase();
      const hits = all.filter((q) => (only === 'all' || (only === 'home') === !!q.homeOnly) && (!t || [q.text, q.speaker, q.author, q.book, getBook(q.bookId)?.title, ...(getBook(q.bookId)?.authors || [])].join(' ').toLowerCase().includes(t)));
      pills.replaceChildren(...[['all', `All ${all.length}`], ['home', `⌂ Homepage only ${all.filter((q) => q.homeOnly).length}`], ['both', `Also on book pages ${all.filter((q) => !q.homeOnly).length}`]].map(([k, lab]) => {
        const p = h('button', { type: 'button', class: 'v-qpill' + (only === k ? ' on' : ''), 'aria-pressed': only === k ? 'true' : 'false' }, lab);
        p.addEventListener('click', () => { only = k; draw(); });
        return p;
      }));
      list.replaceChildren(...hits.map((q) => {
        const b = q.bookId ? getBook(q.bookId) : null;
        const open = h('button', { type: 'button', class: 'v-qrow', role: 'listitem', title: 'Tap to edit' },
          h('span', { class: 'v-qtx' }, plain(q.text || '')), h('span', { class: 'v-qbk' }, [b ? b.title : q.book || '', q.homeOnly ? '⌂' : ''].filter(Boolean).join(' ')));
        open.addEventListener('click', () => { close(); quoteForm(q); });
        const off = h('button', { type: 'button', class: 'v-link v-qoff', 'aria-label': 'Take it off the homepage', title: 'Take it off the homepage' }, '✕');
        off.addEventListener('click', () => { q.oracle = false; const wasHome = q.homeOnly; q.homeOnly = false; commit(); toast('Taken off the homepage ☾', () => { q.oracle = true; q.homeOnly = wasHome; commit(); draw(); }); draw(); });
        return h('div', { class: 'v-qhome' }, open, off);
      }));
      count.textContent = !all.length ? 'No quotes on your homepage yet.' : t || only !== 'all' ? `${hits.length} of ${all.length} · tap one to edit, ✕ takes it off the homepage` : `${all.length} on your homepage · tap one to edit, ✕ takes it off the homepage`;
      if (all.length && !hits.length) list.append(h('p', { class: 'v-p' }, 'No quotes match that.'));
    };
    let tm; find.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 120); });
    draw();
    const add = h('button', { type: 'button', class: 'v-go' }, '＋ Add a homepage quote');
    add.addEventListener('click', () => { close(); quoteForm(null, '', { oracle: true }); });
    return h('div', { class: 'v-form' }, find, pills, count, list, h('div', { class: 'v-actions' }, add));
  }, { wide: true });
}

// sessions where you can't remember the book: they count in your stats; move one to its book any time
export function looseForm() {
  modal('A book I can\'t remember', (close) => {
    const L = lib(); L.looseLog = L.looseLog || [];
    const date = textIn(todayISO(), '', 'date');
    const pages = textIn('', 'How many pages', 'number', { min: 0, inputmode: 'numeric' });
    const mins = timeIn(0);
    const list = h('div', { class: 'v-loose' });
    const draw = () => list.replaceChildren(...(L.looseLog.length ? [h('span', { class: 'v-lb' }, 'Mystery sessions so far')] : []),
      ...L.looseLog.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map((l) => h('div', { class: 'v-row v-looserow' },
        h('span', {}, `${fmt.dMMMy(l.date)} · ${l.pages || 0} pages${l.minutes ? ' · ' + (l.minutes >= 60 ? `${Math.floor(l.minutes / 60)}h ${l.minutes % 60}m` : l.minutes + 'm') : ''}`),
        h('button', { type: 'button', class: 'v-link', onclick: () => { close(); pickBook('Which book was it?', (bid) => { const b = getBook(bid); (b.log = b.log || []).push({ date: l.date, pages: l.pages, minutes: l.minutes }); b.log.sort((x, y) => (x.date < y.date ? -1 : 1)); L.looseLog = L.looseLog.filter((x) => x !== l); commit(); toast(`Moved to ${b.title} ☾`); }, () => false); } }, 'It was…'),
        h('button', { type: 'button', class: 'v-link', onclick: () => { L.looseLog = L.looseLog.filter((x) => x !== l); commit(); draw(); } }, 'Remove'))));
    draw();
    const form = h('form', { class: 'v-form', novalidate: true },
      h('p', { class: 'v-p small' }, 'For days you know you read but not what. They count in your streaks, calendar and totals. If you remember later, press “It was…” to move one to its book.'),
      field('Date', date), field('Pages read', pages), field('Time read (optional)', mins.el),
      h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, 'Add it ☾')), list);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const p = Number(pages.value) || 0, m = mins.get();
      if (!p && !m) return err(form, 'Add the pages or the time you read.');
      L.looseLog.push({ date: date.value || todayISO(), pages: p, minutes: m });
      commit(); pages.value = ''; mins.el.querySelectorAll('input').forEach((i) => { i.value = ''; }); draw(); toast('Added ☾ Add another, or close when you\'re done.');
    });
    return form;
  });
}

// ---------------------------------------------------------------- a new year: ask for this year's goal (once)
// lastRead / lastGoal: how last year went, shown as a little line above the box
export function newYearGoal(year, lastRead, lastGoal) {
  const s = lib().settings;
  modal(`Happy ${year}`, (close) => {
    const py = String(Number(year) - 1);
    const n = textIn(lastGoal ? String(lastGoal) : '', 'How many books', 'number', { min: 1, inputmode: 'numeric' });
    const last = h('p', { class: 'v-hint v-nyg-last' }, lastGoal ? `In ${py} you read ${lastRead} of your ${lastGoal} ${lastGoal === 1 ? 'book' : 'books'}${lastRead >= lastGoal ? ' ✦ goal met' : ''}.` : `In ${py} you read ${lastRead} ${lastRead === 1 ? 'book' : 'books'}.`);
    const skip = h('button', { type: 'button', class: 'v-btn ghost' }, 'No goal this year');
    const form = h('form', { class: 'v-form v-nyg', novalidate: true },
      h('p', { class: 'v-nyg-lead' }, `A fresh page in the grimoire. How many books would you like to read in ${year}?`), last,
      field(`Books to read in ${year}`, n, 'You can change it any time from ✎ Edit this page · Set this year’s goal'),
      h('div', { class: 'v-actions' }, skip, h('button', { type: 'submit', class: 'v-go' }, goalWord())));
    // asked once a year: saving a goal, choosing no goal or closing the box all count as answered
    const done = () => { lib().settings.goalAsked = year; };
    skip.addEventListener('click', () => { lib().settings.goals = { ...(lib().settings.goals || {}), [year]: 0 }; done(); commit(); close(); });
    form.addEventListener('submit', (e) => { e.preventDefault(); const v = Math.max(0, Math.round(Number(n.value) || 0)); lib().settings.goals = { ...(lib().settings.goals || {}), [year]: v }; done(); commit(); close(); });
    return form;
  }, { icon: '⚗' });
  if (s.goalAsked !== year) { s.goalAsked = year; commit(); }
}
