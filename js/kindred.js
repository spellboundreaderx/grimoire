// Kindred tomes: books on your own shelf that share the most with a chosen one.
// The tarot pop-up (from the book page button or the card seal) and the finder on the bookshelf.
import { books, R } from './rows.js?v=202612011845';
import { book as getBook } from './store.js?v=202612011845';
import { h } from './util.js?v=202612011845';
import { html, img, hasPic, toFragment } from './html.js?v=202612011845';
import { search, rerender } from './uistate.js?v=202612011845';

const SRC = { tbr: (x) => x.st === 'tbr', up: (x) => x.st === 'upcoming', read: (x) => x.st === 'finished' };
export const SRC_LABEL = { tbr: 'TBR', up: 'Upcoming', read: 'Read' };
const lc = (s) => String(s || '').toLowerCase();

// every ingredient a book has: genres, tropes, moods, author, and its spice band
export function ingredients(x) {
  const out = [
    ...x.gs.map((g) => ({ k: 'g:' + lc(g), l: g, kind: 'g', w: 2 })),
    ...x.ts.map((t) => ({ k: 't:' + lc(t), l: t, kind: 't', w: 3 })),
    ...(x.moods || []).map((m) => ({ k: 'm:' + lc(m), l: m, kind: 'm', w: 1.5 })),
    ...x.aus.map((a) => ({ k: 'a:' + lc(a), l: a, kind: 'a', w: 2 })),
  ];
  if (x.spc > 0) out.push({ k: 's:' + Math.min(5, Math.round(x.spc)), l: `Spice ${Math.min(5, Math.round(x.spc))}`, kind: 's', w: 1 });
  return out;
}
const keysOf = (x) => new Set(ingredients(x).map((i) => i.k));
const sameSeries = (a, b) => a.se && b.se && lc(a.se) === lc(b.se);

// the closest matches: TBR and upcoming first, read books only to fill the spread
export function kindred(id, n = 3, only = '') {   // only: 'tbr' picks from the TBR alone
  const src = R(getBook(id)); const mine = ingredients(src);
  const all = books().map(R).filter((x) => x.id !== id && ['tbr', 'upcoming', 'finished'].includes(x.st) && !sameSeries(x, src));
  const score = (x) => { const ks = keysOf(x); const shared = mine.filter((i) => ks.has(i.k)); return { x, shared, s: shared.reduce((t, i) => t + i.w, 0) }; };
  // a kindred tome always shares at least one genre (Adult / Young Adult don't count), so a dark romance never pulls in a romantasy
  const myGenre = mine.some((i) => i.kind === 'g');
  const scored = all.map(score).filter((r) => r.s >= 3 && (!myGenre || r.shared.some((i) => i.kind === 'g')) && (only !== 'tbr' || SRC.tbr(r.x))).sort((a, b) => b.s - a.s || b.x.rt - a.x.rt);
  const fresh = scored.filter((r) => SRC.tbr(r.x) || SRC.up(r.x));
  const pick = fresh.slice(0, n);
  if (pick.length < n) pick.push(...scored.filter((r) => SRC.read(r.x)).slice(0, n - pick.length));
  return { src, pick: pick.sort((a, b) => b.s - a.s) };
}

const kindName = (x) => (SRC.tbr(x) ? 'TBR' : SRC.up(x) ? 'Upcoming' : 'Read');
const why = (shared) => {
  const t = shared.filter((i) => i.kind === 't').length;
  if (t >= 2) return `${shared.length} shared`;
  const a = shared.find((i) => i.kind === 'a');
  return a && shared.length <= 2 ? 'Same author' : `${shared.length} shared`;
};

// what a card shares with your book, shown in the strip under the spread (all plain text)
const TIP_KINDS = [['g', 'Genre', 'Genres'], ['t', 'Trope', 'Tropes'], ['m', 'Mood', 'Moods'], ['a', 'Author', 'Author'], ['s', 'Spice', 'Spice']];
function sharedLine(r) {
  const parts = TIP_KINDS.map(([k, one, many]) => [r.shared.filter((i) => i.kind === k), one, many]).filter(([l]) => l.length)
    .map(([l, one, many]) => h('span', { class: 'kt-pair' }, h('b', {}, l.length === 1 ? one : many), h('span', {}, l.slice(0, 3).map((i) => (i.kind === 's' ? i.l.replace('Spice ', '') + ' flames' : i.l)).join(', ') + (l.length > 3 ? `\u00a0+${l.length - 3}\u00a0more` : ''))));
  return [h('span', { class: 'kt-sn' }, `✦ What ${r.x.name} shares ✦`), ...parts];
}
// hover a card (or press and hold it on a phone) and the strip under the spread says what it shares;
// every card's strip and the pills share one spot, so the pop-up never changes size
function wireStrip(spread, under, strips) {
  const show = (card) => {
    const n = card ? Number(card.dataset.i) : -1;
    strips.forEach((st, i) => st.classList.toggle('on', i === n));
    under.classList.toggle('on', n >= 0 && !!strips[n]);
  };
  spread.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') show(e.target.closest('.kt-card')); });
  spread.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') show(null); });
  // keyboard only: the pop-up focuses a card when it opens, which shouldn't count
  let keys = false;
  spread.addEventListener('keydown', () => { keys = true; });
  spread.closest('.v-modal')?.addEventListener('keydown', () => { keys = true; });
  spread.addEventListener('focusin', (e) => { if (keys) show(e.target.closest('.kt-card')); });
  spread.addEventListener('focusout', () => show(null));
  let t = null;
  const clear = () => { clearTimeout(t); t = null; };
  spread.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.kt-card'); if (!card || e.pointerType === 'mouse') return;
    clear(); t = setTimeout(() => { show(card); card.dataset.held = '1'; }, 450);
  });
  ['pointerup', 'pointercancel'].forEach((ev) => spread.addEventListener(ev, clear));
  spread.addEventListener('contextmenu', (e) => { if (e.target.closest('.kt-card')) e.preventDefault(); });
  const away = (e) => {
    if (!spread.isConnected) return document.removeEventListener('pointerdown', away, true);   // the pop-up has closed
    if (e.pointerType !== 'mouse' && !e.target.closest?.('.kt-card')) show(null);
  };
  document.addEventListener('pointerdown', away, true);
}

// ---------------------------------------------------------------- the tarot pop-up
export function kindredPop(id) {
  if (!getBook(id)) return;
  import('./ui.js?v=202612011845').then(({ modal }) => {
    const { src } = kindred(id);
    modal(`The cards for ${src.name}`, (close) => {
      const go = (hash) => { close(); location.hash = hash; };
      // Everything (how it always was) or TBR only: the pills swap the cards for the 3 closest books on the TBR
      let mode = '';
      const holder = h('div', { class: 'kt-hold' });
      const modes = h('div', { class: 'kt-modes', role: 'group', 'aria-label': 'Which books' });
      const drawModes = () => modes.replaceChildren(...[['', 'Everything'], ['tbr', 'TBR only']].map(([m, l]) => h('button', { type: 'button', class: `kt-mode${mode === m ? ' on' : ''}`, 'aria-pressed': String(mode === m), onclick: () => { if (mode !== m) { mode = m; drawModes(); holder.replaceChildren(body()); } } }, l)));
      drawModes();
      const body = () => {
      const { pick } = kindred(id, 3, mode);
      if (!pick.length) {
        return h('div', { class: 'kt-body' }, h('p', { class: 'kt-none' }, mode === 'tbr' ? 'Nothing on your TBR shares enough with this book yet. Try Everything to see read books too.' : 'No kindred tomes on your shelf yet. Cards only show for books that share a genre with this one, so they\'ll appear as your shelf grows.'));
      }
      const cards = pick.map((r, i) => h('button', { type: 'button', class: `kt-card k${i + 1}${pick.length === 1 ? ' solo' : ''}`, 'data-i': String(i), onclick: (e) => { if (e.currentTarget.dataset.held) { delete e.currentTarget.dataset.held; return; } go('#/book/' + encodeURIComponent(r.x.id)); } },
        h('span', { class: 'kt-kind' }, kindName(r.x)),
        hasPic(r.x.cover) ? h('span', { class: 'kt-cvw' }, toFragment(img(r.x.cover, html`class="kt-cv" alt=""`))) : h('span', { class: 'kt-cv kt-nocv', 'aria-hidden': 'true' }, '✦'),
        h('span', { class: 'kt-t' }, r.x.name),
        h('span', { class: 'kt-a' }, r.x.aus.join(' & ')),
        h('span', { class: 'kt-why' }, why(r.shared))));
      const shared = new Map();
      pick.forEach((r) => r.shared.forEach((s) => { if (s.kind !== 'a' && s.kind !== 's') shared.set(s.k, s); }));
      const pills = [...shared.values()].sort((a, b) => (a.kind === 'g' ? 0 : 1) - (b.kind === 'g' ? 0 : 1)).slice(0, 6)
        .map((s) => h('span', { class: 'kt-pill ' + s.kind }, s.l));
      return h('div', { class: 'kt-body' },
        ...(() => {
          const sp = h('div', { class: 'kt-spread' }, cards);
          const strips = pick.map((r) => h('div', { class: 'kt-strip' }, sharedLine(r)));
          const under = h('div', { class: 'kt-under' }, h('div', { class: 'kt-pills' }, pills), ...strips);
          wireStrip(sp, under, strips);
          return [sp, under];
        })(),
        h('button', { type: 'button', class: 'kt-brew', onclick: () => { startFinder(id, mode === 'tbr' ? ['tbr'] : null); go('#/shelf'); } }, '☾ Brew more like this on the shelf ✦'));
      };
      holder.replaceChildren(body());
      return h('div', { class: 'kt-wrap' }, modes, holder);
    }, { wide: true, icon: '✦' });
  });
}

// ---------------------------------------------------------------- the finder on the bookshelf
// search.kin = { from, keep: [keys], src: [tbr, up, read], open }
export function startFinder(id, srcs = null) {
  const x = R(getBook(id));
  const ing = ingredients(x);
  // which genres and tropes to light up: the genre most of your other books share, then, one at a time, whichever
  // genre or trope leaves the most books with everything lit (ties go to what the closest cards share most). It keeps
  // adding while at least 3 books still have everything, up to 5 pills, and always starts with a genre and a trope
  const { pick } = kindred(id, 6); const tally = new Map();
  pick.forEach((r) => r.shared.forEach((i) => tally.set(i.k, (tally.get(i.k) || 0) + 1)));
  search.kin = { from: id, keep: [], src: srcs ? [...srcs] : ['tbr', 'up'], open: true };
  const all = books().map(R);
  const hits = (keep) => { search.kin.keep = keep; const t = finderState().test; return all.filter((y) => t(y) === 'hit').length; };
  const bestOf = (keep, cands) => cands.map((i) => ({ i, n: hits([...keep, i.k]) }))
    .sort((a, b) => b.n - a.n || (tally.get(b.i.k) || 0) - (tally.get(a.i.k) || 0))[0] || null;
  const keep = [];
  for (const kind of ['g', 't']) {
    const b = bestOf(keep, ing.filter((i) => i.kind === kind));
    if (b) keep.push(b.i.k);
  }
  while (keep.length < 5 && hits(keep) >= 3) {
    const b = bestOf(keep, ing.filter((i) => (i.kind === 'g' || i.kind === 't') && !keep.includes(i.k)));
    if (!b || b.n < 3) break;
    keep.push(b.i.k);
  }
  search.kin.keep = keep;
  // nothing new to read that fits? bring read books in too
  const t = finderState().test;
  if (!srcs && !all.some((y) => t(y) !== 'out')) search.kin.src.push('read');
}
export function kinAct(a) {
  const k = search.kin || (search.kin = { from: null, keep: [], src: ['tbr', 'up'], open: true });
  const [what, val] = a;
  if (what === 'fold') k.open = !k.open;
  else if (what === 'clear') search.kin = { from: null, keep: [], src: ['tbr', 'up'], open: true };
  else if (what === 'src') k.src = k.src.includes(val) ? k.src.filter((s) => s !== val) : [...k.src, val];
  else if (what === 'keep') { k.keep = k.keep.includes(val) ? k.keep.filter((s) => s !== val) : [...k.keep, val]; }
  else if (what === 'from') {
    return pickStart();
  }
  rerender();
}
// how a shelf card sits in the finder: 'hit' (has everything kept), 'near' (all but one) or 'out'
export function finderState() {
  const k = search.kin;
  if (!k || !k.from || !getBook(k.from)) return null;
  const src = R(getBook(k.from));
  const keep = k.keep;
  const okSrc = (x) => k.src.some((s) => SRC[s](x));
  const test = (x) => {
    if (x.id === k.from || !okSrc(x)) return 'out';
    if (!keep.length) return 'hit';
    const ks = keysOf(x); const have = keep.filter((q) => ks.has(q)).length;
    return have === keep.length ? 'hit' : have === keep.length - 1 && keep.length > 1 ? 'near' : 'out';
  };
  const ing = ingredients(src);
  // for a near match: the one lit-up pill it doesn't have
  const miss = (x) => { const ks = keysOf(x); const q = keep.find((y) => !ks.has(y)); return ing.find((i) => i.k === q)?.l || ''; };
  return { k, src, ing, test, miss };
}

// "which book?": type a few letters of the title or author (a list of 500 books would be no use)
function pickStart() {
  import('./ui.js?v=202612011845').then(({ modal, field, textIn, suggest }) => modal('Start from which book?', (close) => {
    const rows = books().map(R).filter((x) => x.st !== 'trash');
    const label = (x) => `${x.name}${x.aus.length ? ' · ' + x.aus.join(' & ') : ''}`;
    const byLabel = new Map(rows.map((x) => [label(x).toLowerCase(), x.id]));
    const inp = textIn('', 'Type a title or author…', 'text', { autocomplete: 'off' });
    const err = h('p', { class: 'v-err', hidden: true }, 'No book on your shelf matches that yet.');
    let done = false;
    const go = (id) => { if (done) return; done = true; close(); startFinder(id); rerender(); };
    const find = () => {
      const t = inp.value.trim().toLowerCase(); if (!t) return null;
      return byLabel.get(t) || rows.find((x) => x.name.toLowerCase() === t)?.id || rows.find((x) => label(x).toLowerCase().includes(t))?.id || null;
    };
    suggest(inp, () => rows.map(label));
    inp.addEventListener('change', () => { const id = byLabel.get(inp.value.trim().toLowerCase()); if (id) go(id); });
    inp.addEventListener('input', () => { err.hidden = true; });
    const form = h('form', { class: 'v-form', novalidate: true }, field('Which book?', inp), err,
      h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, 'Draw its kin ✦')));
    form.addEventListener('submit', (e) => { e.preventDefault(); const id = find(); if (id) go(id); else err.hidden = false; });
    return form;
  }, { icon: '✦' }));
}
