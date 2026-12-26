// The Bookshelf (cssclasses: bs-page) and the TBR / Fave / Trash / Audiobook dashes,
// written the way your Bookshelf note's queries write it.
import { html, join, none, img, hasPic, trusted } from '../html.js?v=202612011845';
import { DNF_WHY, slug } from '../extras.js?v=202612011845';
import { note, B, L } from '../note.js?v=202612011845';
import { R, books, uniq, by, lc, parse } from '../rows.js?v=202612011845';
import { shelfCard, matcher, bookBlob, aLink } from '../parts.js?v=202612011845';
import { search, rerender } from '../uistate.js?v=202612011845';
import { finderState, SRC_LABEL } from '../kindred.js?v=202612011845';
import { lib } from '../store.js?v=202612011845';
import { yearReads } from './dashboard.js?v=202612011845';
import { pinBar } from '../pin.js?v=202612011845';

// the search callout at the top of the shelf
export const searchCallout = (title, key, placeholder) => B.callout('bs-search', {
  content: html`<div class="bs-ttl">${title}</div><div class="bs-moons">☾ ✦ ☽</div>${B.search(key, search[key] || '', placeholder)}`,
});

// ---------------------------------------------------------------- the TBR picker ("Fate's pick")
let seed = Math.random();
export const reshuffle = () => { seed = Math.random(); };
function zone() {
  const rows = books().map(R).filter((x) => x.st === 'tbr');
  const h = (x) => { let s = 0; for (const c of x.id + x.name) s = (s * 31 + c.charCodeAt(0)) % 99991; return s; };
  const base = Math.floor(seed * 99989);
  const sh = rows.slice().sort(by((x) => ((h(x) * (1 + base)) + base) % 99991));
  const gAll = uniq(rows.flatMap((x) => x.gs)).sort();
  const tAll = uniq(rows.flatMap((x) => x.ts)).sort();
  const nG = gAll.length;
  const bn = (x, ctx, n) => html`<div class="tp"><span class="tp-cvw">${hasPic(x.cover) ? img(x.cover, html`class="tp-cv" alt=""`) : html`<span class="tp-cv tp-nocv">✦</span>`}</span><span class="tp-i"><span class="tp-k">✦ Fate's pick${ctx} ✦</span><a class="internal-link tp-t" href="${L.book(x.b)}">${x.name}</a>${x.aus.length ? html`<span class="tp-a">by ${join(x.aus.map((a) => aLink(L.author(a), a, 'tp-au')), html` &amp; `)}</span>` : none}${x.tag ? html`<span class="tp-tl">${x.tag.replace(/\*\*|__/g, '')}</span>` : none}<span class="tp-tags">${x.gs.map((g) => aLink(L.genre(g), g, 'tp-tag g'))}${x.ts.slice(0, 4).map((t) => aLink(L.trope(t), t, 'tp-tag'))}</span><span class="tp-n">one of <b>${n}</b> TBR ${n === 1 ? 'book' : 'books'}${x.tp > 0 ? ` · ${x.tp} pages` : ''}</span></span></div>`;
  const ctxs = [{ i: 0, l: '', m: sh },
    ...gAll.map((g) => ({ i: 1 + gAll.filter((y) => y < g).length, l: ` · ${g}`, m: sh.filter((x) => x.gs.includes(g)) })),
    ...tAll.map((t) => ({ i: 1 + nG + tAll.filter((y) => y < t).length, l: ` · ${t}`, m: sh.filter((x) => x.ts.includes(t)) }))];
  const chains = ctxs.map((c) => html`<div class="tp-ch i${c.i}">${c.m.slice(0, c.i === 0 ? 10 : 5).map((x) => html`<details class="tp-d" name="tp-d${c.i}"><summary></summary>${bn(x, c.l, c.m.length)}</details>`)}</div>`);
  const count = (f) => rows.filter(f).length;
  return B.list([html`<div class="tp-zone"><div class="bs-bar tp-bar"><div class="bs-pw tp-pw-g"><details class="bs-pick" name="tp-tag"><summary></summary></details><div class="bs-alm"><div class="bs-dbox"><b>All</b><details class="bs-y tp-it i0" name="tp-tag"><summary>Any genre<small>${rows.length}</small></summary></details></div><div class="bs-dbox bs-wide"><b>Genres</b><div class="bs-list">${gAll.map((g) => html`<details class="bs-y tp-it i${1 + gAll.filter((y) => y < g).length}" name="tp-tag"><summary>${g}<small>${count((x) => x.gs.includes(g))}</small></summary></details>`)}</div></div></div></div><div class="bs-pw tp-pw-t"><details class="bs-pick" name="tp-tag"><summary></summary></details><div class="bs-alm"><div class="bs-dbox"><b>All</b><details class="bs-y tp-it i0" name="tp-tag"><summary>Any trope<small>${rows.length}</small></summary></details></div><div class="bs-dbox bs-wide"><b>Tropes</b><div class="bs-list">${tAll.map((t) => html`<details class="bs-y tp-it i${1 + nG + tAll.filter((y) => y < t).length}" name="tp-tag"><summary>${t}<small>${count((x) => x.ts.includes(t))}</small></summary></details>`)}</div></div></div></div></div>${chains}</div>`]);
}

// ---------------------------------------------------------------- the shelf
// which years a read belongs to on the shelf: the year it was finished; a read still going counts in every year from
// its start up to this one; one that stopped without an end date (a DNF, say) counts in the year it began
const readYears = (x, ty) => x.rgs.map((g, i) => {
  if (g.e) return [g.e.slice(0, 4)];
  const s = Number(g.s.slice(0, 4));
  const going = i === x.rgs.length - 1 && (x.st === 'reading' || x.st === 'paused');
  return going ? Array.from({ length: Math.max(1, ty - s + 1) }, (_, k) => String(s + k)) : [g.s.slice(0, 4)];
});
function theShelf({ openFormat = null, bindings = false, dnf = false, kind = '' } = {}) {
  const q = search.shelf || '';
  const mt = matcher(q, bookBlob);
  const ty = new Date().getFullYear();
  const tys = String(ty);
  const ms = (s) => (s ? parse(s).getTime() : 0);
  const rows = books().map(R).filter((x) => x.st !== 'trash').map((x) => ({ x, rank: x.st === 'upcoming' ? 2 : x.rgs.length === 0 ? 1 : 0, sk: x.st === 'upcoming' ? -ms(x.rel) : ms(x.lastDate) }))
    .sort((a, b) => a.rank - b.rank || b.sk - a.sk || a.x.name.localeCompare(b.x.name)).map((r) => r.x);
  const yrsOf = new Map(rows.map((x) => [x, [...new Set(readYears(x, ty).flat())]]));
  const years = uniq(rows.flatMap((x) => yrsOf.get(x))).sort().reverse();
  const decs = uniq(years.map((y) => y.slice(0, 3)));
  // a Fairyloot book is filed by its ribbon, so "Fairyloot" typed on its own still lands under Subscription, Sub Sequel or Special Edition
  const flName = (x) => (x.flSeq ? 'Fairyloot (Sub Sequel)' : x.flSe ? 'Fairyloot (Special Edition)' : 'Fairyloot (Subscription)');
  // the same format typed differently ("kindle unlimited", "Kindle Unlimited ") is one pill, named the first way it was typed
  const canon = new Map(); const fmName = (f) => { const t = f.trim(); const k = t.toLowerCase(); if (!canon.has(k)) canon.set(k, t); return canon.get(k); };
  const fmOf = new Map(rows.map((x) => [x, uniq(x.fmts.filter((f) => f.trim()).map((f) => (/fairyloot/i.test(f) ? flName(x) : fmName(f))))]));
  const fmtsAll = uniq(rows.flatMap((x) => fmOf.get(x))).sort();
  const hasQ = !!mt;
  const nHit = mt ? rows.filter(mt).length : rows.length;
  const fIdx = (f) => fmtsAll.filter((y) => y < f).length;
  const fs = bindings ? null : finderState();
  const kinOf = (x) => (fs ? fs.test(x) : 'hit');
  const seek = fs ? (x) => (mt ? mt(x) : true) && kinOf(x) !== 'out' : mt;
  // a near match (all but one lit pill) carries the pill it's missing, for the bubble that shows on hover (kinTip)
  const cs = rows.map((x) => ({ x, h: shelfCard(x, { ty, search: seek, fmtClass: fmOf.get(x).map((f) => 'f' + fIdx(f)).join(' ') + (x.why ? ' w-' + slug(x.why) : '') + (kinOf(x) === 'near' ? ' kn-near' : ''), miss: kinOf(x) === 'near' ? fs.miss(x) : '' }) }));
  // with the kindred finder on, the books that have everything come first, then the near matches (each keeps the shelf's order)
  if (fs) cs.sort((a, b) => (kinOf(a.x) === 'near') - (kinOf(b.x) === 'near'));
  const mainCards = cs.map((c) => c.h);
  const finder = bindings ? none : kinBar(fs, rows, kinOf);
  const nUp = rows.filter((x) => x.st === 'upcoming').length;
  // each filter pill gets its own line, year counts and "nothing here" note; the page's CSS shows the one for the pill that's on
  const KINDS = [['all', () => true], ['finished', (x) => x.st === 'finished'], ['reading', (x) => x.st === 'reading'], ['tbr', (x) => x.st === 'tbr'],
    ['upcoming', (x) => x.st === 'upcoming'], ['dnf', (x) => x.st === 'dnf'], ['fave', (x) => x.fv], ['rr', (x) => x.rr]];
  const nK = Object.fromEntries(KINDS.map(([k, f]) => [k, rows.filter(f).length]));
  const say = (n, one, many) => html`<b>${n}</b> ${n === 1 ? one : many}`;
  const onShelf = rows.filter((x) => x.st !== 'upcoming').length;
  const ofAll = html` · <b>${onShelf}</b> ${onShelf === 1 ? 'book' : 'books'} on the shelf`;
  const sums = {
    all: html`<b>${rows.filter((x) => x.st !== 'upcoming').length}</b> books on the shelf · <b>${nK.fave}</b> favourites${nUp > 0 ? html` · <b>${nUp}</b> upcoming` : none}`,
    finished: html`${say(nK.finished, 'book finished', 'books finished')}${ofAll}`,
    reading: html`${say(nK.reading, 'book being read right now', 'books being read right now')}${ofAll}`,
    tbr: html`${say(nK.tbr, 'book waiting on the TBR', 'books waiting on the TBR')}${ofAll}`,
    upcoming: html`${say(nK.upcoming, 'upcoming release', 'upcoming releases')}${ofAll}`,
    dnf: html`${say(nK.dnf, 'book put down', 'books put down')}${ofAll}`,
    fave: html`${say(nK.fave, 'favourite', 'favourites')}${ofAll}`,
    rr: html`${say(nK.rr, 're-read', 're-reads')}${ofAll}`,
  };
  const EMPTY = { all: 'No books on the shelf yet', finished: 'Nothing finished yet', reading: 'Nothing being read right now', tbr: 'Your TBR is empty',
    upcoming: 'No upcoming releases', dnf: 'No books put down', fave: 'No favourites yet', rr: 'No re-reads yet' };
  const sumLines = KINDS.map(([k]) => html`<div class="bs-sub bs-sum k-${k}">${sums[k]}</div>`);
  // when a year is picked, the line up top counts that year instead: books read against that year's vow (the same
  // count as the homepage), with a thin bar, then favourites, books still going and books put down
  const yearLines = years.map((y) => {
    const Y = yearReads(y); const n = Y.reads.length; const goal = Number(lib().settings?.goals?.[y]) || 0;
    const fav = Y.read.filter((x) => x.fv).length; const dnf = Y.dnf.length;
    const going = rows.filter((x) => (x.st === 'reading' || x.st === 'paused') && yrsOf.get(x).includes(y)).length;
    const bits = [fav ? `♡ ${fav} ${fav === 1 ? 'favourite' : 'favourites'}` : '', going ? `☾ ${going} ${y === tys ? 'still reading' : `carried into ${Number(y) + 1}`}` : '', dnf ? `✘ ${dnf} put down` : ''].filter(Boolean);
    const bk = (k) => (k === 1 ? 'book' : 'books');
    return html`<div class="bs-sub bs-yline o${ty - Number(y)}">${goal > 0 ? html`<div><b>${n}</b> of <b>${goal}</b> ${bk(goal)} read for the ${y} vow</div><div class="bs-ybar" data-s="--p:${Math.min(100, Math.round((n / goal) * 100))}%"><span></span></div>` : html`<div><b>${n}</b> ${bk(n)} read in ${y}</div>`}${bits.length ? html`<div class="bs-ysub">${bits.join(' · ')}</div>` : none}</div>`;
  });
  const notes = html`${KINDS.filter(([k]) => nK[k] === 0).map(([k]) => html`<div class="bs-none k-${k}">${EMPTY[k]} ✦</div>`)}<div class="bs-none bs-none-y">Nothing here from that year ✦ pick another year above</div>`;
  // which filters have books in a year (h-…), which don't (x-…), and the count for each
  const yCls = (inY) => KINDS.map(([k, f]) => (inY.some(f) ? ' h-' : ' x-') + k).join('');
  const yCounts = (inY) => KINDS.map(([k, f]) => html`<small class="c-${k}">${inY.filter(f).length}</small>`);
  const openF = openFormat ? fmtsAll.find((f) => openFormat.test(f)) : null;
  const shelf = html`<div class="bs">${sumLines}${yearLines}${hasQ ? html`<div class="bs-hit">${nHit > 0 ? html`<b>${nHit}</b> ${nHit === 1 ? 'book matches' : 'books match'}` : 'No books match'} “${q}” · clear the box to see everything</div>` : none}<div class="bs-bar"><div class="bs-pw"><details class="bs-pick" name="bs-yp"><summary></summary></details><div class="bs-alm"><div class="bs-dbox"><b>All time</b><details class="bs-y bs-all" name="bs-year"><summary>All years${yCounts(rows)}</summary></details></div>${decs.map((d) => html`<div class="bs-dbox${yCls(rows.filter((x) => yrsOf.get(x).some((y) => y.startsWith(d))))}"><b>${d}0s</b>${years.filter((y) => y.startsWith(d)).map((y) => { const inY = rows.filter((x) => yrsOf.get(x).includes(y)); return html`<details class="bs-y bs-yr o${ty - Number(y)}${yCls(inY)}" name="bs-year"><summary>${y}${yCounts(inY)}</summary></details>`; })}</div>`)}</div></div><div class="bs-st"><details class="bs-s s-all" name="bs-status"><summary>All</summary></details><details class="bs-s s-finished" name="bs-status"><summary>✦ Finished</summary></details><details class="bs-s s-reading" name="bs-status"><summary>☾ Reading</summary></details><details class="bs-s s-tbr" name="bs-status"><summary>✧ TBR</summary></details><details class="bs-s s-upcoming" name="bs-status"><summary>☽ Upcoming</summary></details><details class="bs-s s-dnf" name="bs-status"><summary>✘ DNF</summary></details><details class="bs-s s-fave" name="bs-status"><summary>♡ Faves</summary></details><details class="bs-s s-rr" name="bs-status"><summary>↻ Re-reads</summary></details></div>${dnf && rows.some((x) => x.why) ? html`<div class="bs-sub bs-whyl">why I put them down${(() => { const d = rows.filter((x) => x.st === 'dnf' && x.tp > 0 && (x.dnfPg || x.cp) > 0); return d.length ? html` · <b>usually around ${Math.round(d.reduce((t, x) => t + (x.dnfPg || x.cp) / x.tp, 0) / d.length * 100)}% in</b>` : none; })()}</div><div class="bs-whys"><details class="bs-why w-all" name="bs-why"><summary>All reasons</summary></details>${DNF_WHY.filter((w) => rows.some((x) => x.why === w)).map((w) => html`<details class="bs-why w-${slug(w)}" name="bs-why"><summary>${w}<small>${rows.filter((x) => x.why === w).length}</small></summary></details>`)}</div>` : none}${bindings ? html`<div class="bs-fr"><details class="bs-fall" name="bs-fmt"><summary>Any format${yCounts(rows)}</summary></details>${fmtsAll.map((f) => html`<details class="bs-y bs-fm f${fIdx(f)}" name="bs-fmt"${f === openF ? html` open` : none}><summary>${fmtIcon(f)}${f}${yCounts(rows.filter((x) => fmOf.get(x).includes(f)))}</summary></details>`)}</div>` : html`<div class="bs-rt"><details class="bs-r r-all" name="bs-rate"><summary>Any ★</summary></details><details class="bs-r r5" name="bs-rate"><summary>★ 5</summary></details><details class="bs-r r4" name="bs-rate"><summary>★ 4</summary></details><details class="bs-r r3" name="bs-rate"><summary>★ 3</summary></details><details class="bs-r r2" name="bs-rate"><summary>★ 2 &amp; under</summary></details><details class="bs-r r0" name="bs-rate"><summary>Unrated</summary></details></div>`}<div class="bs-ord"><b>Order by</b><details class="bs-o o-recent" name="bs-sort"><summary>Most recent</summary></details><details class="bs-o o-pct" name="bs-sort"><summary>Highest %</summary></details><details class="bs-o o-last" name="bs-sort"><summary>Last read</summary></details><details class="bs-o o-fast" name="bs-sort"><summary>Fastest</summary></details></div></div>${finder}${notes}<div class="bs-grid g-main">${mainCards}</div><div class="bs-grid g-pct">${ORD.pct ? cs.filter((c) => c.x.st === 'reading').sort(by((c) => -c.x.pct)).map((c) => c.h) : none}</div><div class="bs-grid g-fast">${ORD.fast ? cs.filter((c) => c.x.st === 'finished').sort(by((c) => -c.x.pph)).map((c) => c.h) : none}</div><div class="bs-more">${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => html`<details class="bs-m m${i}"><summary>Load 25 more ✦</summary></details>`)}<details class="bs-m bs-mall"><summary>Show all ${rows.length}</summary></details></div></div>`;
  return B.list([shelf]);
}

// each format's icon: the same ones your vault uses on the book page
const ICO = {
  hard: trusted`<svg class="bs-fi" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d='M5 5a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1z'/><path d='M9 5a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1z'/><path d='M5 8h4'/><path d='M9 16h4'/><path d='M13.803 4.56l2.184 -.53c.562 -.135 1.133 .19 1.282 .732l3.695 13.418a1.02 1.02 0 0 1 -.634 1.219l-.133 .041l-2.184 .53c-.562 .135 -1.133 -.19 -1.282 -.732l-3.695 -13.418a1.02 1.02 0 0 1 .634 -1.219z'/><path d='M14 9l4 -1'/><path d='M16 16l3.923 -.98'/></svg>`,
  paper: trusted`<svg class="bs-fi" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d='M19 4v16h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h12z'/><path d='M19 16h-12a2 2 0 0 0 -2 2'/><path d='M9 8h6'/></svg>`,
  kindle: trusted`<svg class="bs-fi" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d='M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z'/></svg>`,
  ku: trusted`<svg class="bs-fi" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d='M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z'/><path d='M17 4a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2'/><path d='M19 11h2m-1 -1v2'/></svg>`,
  ebook: trusted`<svg class="bs-fi" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d='M6 5a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-14z'/><path d='M11 4h2'/><path d='M12 17v.01'/></svg>`,
  fairyloot: trusted`<svg class="bs-fi" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d='M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm0 -12a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm-7 12a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6z'/></svg>`,
  audio: trusted`<svg class="bs-fi" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d='M4 15a2 2 0 0 1 2 -2h1a2 2 0 0 1 2 2v3a2 2 0 0 1 -2 2h-1a2 2 0 0 1 -2 -2z'/><path d='M15 15a2 2 0 0 1 2 -2h1a2 2 0 0 1 2 2v3a2 2 0 0 1 -2 2h-1a2 2 0 0 1 -2 -2z'/><path d='M4 15v-3a8 8 0 0 1 16 0v3'/></svg>`,
  library: trusted`<svg class="bs-fi" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d='M3 21h18'/><path d='M5 21v-10'/><path d='M9 21v-10'/><path d='M15 21v-10'/><path d='M19 21v-10'/><path d='M2 11l10 -7l10 7'/></svg>`,
  box: trusted`<svg class="bs-fi" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d='M3 8m0 1a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1z'/><path d='M12 8l0 13'/><path d='M19 12v7a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-7'/><path d='M7.5 8a2.5 2.5 0 0 1 0 -5a4.8 8 0 0 1 4.5 5a4.8 8 0 0 1 4.5 -5a2.5 2.5 0 0 1 0 5'/></svg>`,
};
export function fmtIcon(f) {
  const s = String(f).toLowerCase();
  const k = /fairyloot/.test(s) ? 'fairyloot' : /audio/.test(s) ? 'audio' : /unlimited|\bku\b/.test(s) ? 'ku' : /kindle/.test(s) ? 'kindle' : /ebook|e-book|kobo|digital/.test(s) ? 'ebook'
    : /library/.test(s) ? 'library' : /hard/.test(s) ? 'hard' : /owlcrate|box|sub|special|edition|signed/.test(s) ? 'box' : 'paper';
  return ICO[k];
}

// kind: '' (bookshelf), 'tbr', 'fave', 'dnf', 'audio', 'bindings'
// The "Highest %" and "Fastest" orders each need a second, reordered set of cards. They used to be
// built on every visit (doubling the page); now each is built the first time you pick it, and kept
// for the rest of the visit.
const ORD = { pct: false, fast: false };
function orderWatch(v) {
  for (const [k, cls] of [['pct', 'o-pct'], ['fast', 'o-fast']]) {
    if (ORD[k]) continue;
    for (const d of v.querySelectorAll(`.bs-page details.${cls}`)) {
      d.addEventListener('toggle', () => { if (d.open && !ORD[k]) { ORD[k] = true; rerender(); } });
      if (d.open) { ORD[k] = true; queueMicrotask(rerender); }
    }
  }
}

export function shelfPage(kind = '', fmt = '', year = '') {
  const bindings = kind === 'bindings' || kind === 'audio';
  const cls = 'bs-page' + (kind === 'tbr' ? ' bs-open-tbr' : kind === 'fave' ? ' bs-open-fave' : kind === 'dnf' ? ' bs-open-dnf' : bindings ? ' bs-bindings' : '');
  return { html: note({
    cls,
    blocks: bindings
      ? [searchCallout('The Bindings', 'shelf', 'Search title · author · format'), theShelf({ openFormat: kind === 'audio' ? /audio/i : fmt ? new RegExp('^' + fmt.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i') : null, bindings: true })]
      : [searchCallout('The Bookshelf', 'shelf', 'Search title · author · series · trope'), zone(), theShelf({ dnf: kind === 'dnf', kind })],
  }), after: (v) => {
    // from a year's archive (#/bindings/Hardcover/2026): that year is picked too
    if (bindings && /^\d{4}$/.test(String(year))) { const y = [...v.querySelectorAll('.bs-page .bs details.bs-yr')].find((d) => d.querySelector('summary')?.firstChild?.textContent.trim() === String(year)); if (y) y.open = true; }
    if (bindings) fmtCounts(v);
    // the TBR, Faves and DNF pages open their own pill, so they follow the same rules as tapping it (with a year
    // picked, the vault's page-only rules still cut the shelf into batches and kept a "Load more" with nothing left)
    const own = { tbr: 's-tbr', fave: 's-fave', dnf: 's-dnf' }[kind];
    if (own && !v.querySelector('.bs-page .bs-s[open]')) { const d = v.querySelector(`.bs-page details.bs-s.${own}`); if (d) d.open = true; }
    orderWatch(v); pinBar(v, 'shelf'); tightBacks(v); kinTip(v);
  } };
}

// the kindred finder: a slim bar above the shelf grid that opens into the recipe
function kinBar(fs, rows, kinOf) {
  if (!fs) return html`<div class="kf kf-closed"><span class="kf-h" data-act="kinf:from" role="button" tabindex="0">✦ Find a kindred read</span></div>`;
  const { k, src, ing } = fs;
  const nHit = rows.filter((x) => kinOf(x) === 'hit').length, nNear = rows.filter((x) => kinOf(x) === 'near').length;
  const head = html`<div class="kf-top"><span class="kf-h" data-act="kinf:fold" role="button" tabindex="0">✦ Find a kindred read <i>· drawn from ${src.name}</i></span><span class="kf-ctl"><span class="kf-sm" data-act="kinf:from" role="button" tabindex="0">change book</span><span class="kf-sm" data-act="kinf:clear" role="button" tabindex="0">clear</span><span class="kf-sm" data-act="kinf:fold" role="button" tabindex="0">${k.open ? 'fold ▴' : 'open ▾'}</span></span></div>`;
  if (!k.open) return html`<div class="kf">${head}</div>`;
  const chip = (i) => html`<span class="kf-c ${i.kind}${k.keep.includes(i.k) ? ' on' : ''}" data-act="kinf:keep:${encodeURIComponent(i.k)}" role="button" tabindex="0">${i.l}</span>`;
  return html`<div class="kf">${head}<div class="kf-row">${ing.map(chip)}</div><div class="kf-row kf-src"><span class="kf-lb">from</span>${Object.entries(SRC_LABEL).map(([key, l]) => html`<span class="kf-c s${k.src.includes(key) ? ' on' : ''}" data-act="kinf:src:${key}" role="button" tabindex="0">${l}</span>`)}<span class="kf-n">${nHit ? html`<b>${nHit}</b> ${nHit === 1 ? 'book has' : 'books have'} everything${nNear ? html` · <b>${nNear}</b> missing just one` : none}` : nNear ? html`<b>${nNear}</b> missing just one` : 'Nothing has all of those yet: untick one'}</span></div></div>`;
}

// a card whose back holds more than fits (a long title, two authors, a series, stars and spice, re-reads…) gets
// "tight": its title shrinks a little and stops at 3 lines, its authors at 2, its series at 1, and it shows one trope tag
export function tightBacks(v) {
  requestAnimationFrame(() => {
    for (const b of v.querySelectorAll('.bs-card .bs-back')) {
      const c = b.closest('.bs-card');
      c.classList.remove('tight');
      if (b.scrollHeight > b.clientHeight + 1) c.classList.add('tight');
    }
  });
}

// the bubble over a near match: "missing Fantasy", pointing at the card under the mouse (or with keyboard focus).
// One bubble for the whole app, filled with textContent only; it sits under the card when the card's top is behind the
// pinned bar or off the screen. Taps don't show it (a tap turns the card over, and the back shows everything it has)
let tip = null, tipOn = null;
const tipHide = () => { tipOn = null; if (tip) tip.hidden = true; };
function tipShow(c) {
  if (c === tipOn) return;
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'kn-tip';
    tip.setAttribute('role', 'tooltip');
    document.body.append(tip);
    addEventListener('scroll', tipHide, { passive: true, capture: true });
    addEventListener('hashchange', tipHide);
    addEventListener('resize', tipHide);
  }
  tipOn = c;
  const b = document.createElement('b');
  b.textContent = c.dataset.miss;
  tip.replaceChildren('missing ', b);
  tip.hidden = false;
  const r = c.getBoundingClientRect(), h = tip.offsetHeight;
  const bar = [...document.querySelectorAll('.gt-pin')].find((p) => !p.inert && p.offsetHeight)?.getBoundingClientRect().bottom || 0;
  const below = r.top - h - 12 < bar;
  tip.classList.toggle('below', below);
  tip.style.left = `${Math.round(r.left + r.width / 2)}px`;
  tip.style.top = `${Math.round(below ? Math.min(r.bottom, innerHeight - h - 24) + 12 : r.top - h - 12)}px`;
}
export function kinTip(v) {
  tipHide();
  const g = v.querySelector('.bs .g-main');
  if (!g) return;
  const near = (e) => e.target.closest?.('.bs-card.kn-near:not([data-miss=""])');
  g.addEventListener('pointerover', (e) => { const c = near(e); if (c && e.pointerType !== 'touch') tipShow(c); else if (!c) tipHide(); });
  g.addEventListener('pointerleave', tipHide);
  g.addEventListener('focusin', (e) => { const c = near(e); if (c) tipShow(c); else tipHide(); });
  g.addEventListener('focusout', (e) => { if (!g.contains(e.relatedTarget)) tipHide(); });
}

// the Bindings: each format pill counts the books for the status pill that's on and, with a year picked, for that
// year only (a pill with none goes faint, and picking it says so instead of showing an empty shelf)
function fmtCounts(v) {
  const bs = v.querySelector('.bs-page .bs');
  if (!bs) return;
  const ST = { all: ':not(.st-upcoming)', finished: '.st-finished', reading: '.st-reading', tbr: '.st-tbr', upcoming: '.st-upcoming', dnf: '.st-dnf', fave: '.fv', rr: '.rr' };
  const note = document.createElement('div');
  note.className = 'bs-none bs-none-f';
  note.hidden = true;
  bs.querySelector('.g-main')?.before(note);
  const run = () => {
    const sEl = bs.querySelector('details.bs-s[open]');
    const k = sEl ? (Object.keys(ST).find((key) => sEl.classList.contains('s-' + key)) || 'all') : 'all';
    const yEl = bs.querySelector('details.bs-yr[open]');
    const yo = yEl ? [...yEl.classList].find((c) => /^o\d+$/.test(c)) : '';
    // a picked year counts only for the pills it filters (not TBR or Upcoming); Re-reads count the year it was re-read
    const yCls = yo && k !== 'tbr' && k !== 'upcoming' ? '.' + (k === 'rr' ? 'ry' + yo.slice(1) : yo) : '';
    const cards = [...bs.querySelectorAll(`.g-main > .bs-card${ST[k]}${yCls}`)];
    const count = (f) => (f ? cards.filter((c) => c.classList.contains(f)).length : cards.length);
    for (const d of v.querySelectorAll('.bs-fr > details')) {   // the pinned bar's copies too
      const f = [...d.classList].find((c) => /^f\d+$/.test(c)) || '';
      const n = count(f);
      for (const sm of d.querySelectorAll(':scope > summary > small')) sm.textContent = String(n);
      d.classList.toggle('bs-f0', n === 0 && !!f);
    }
    const open = bs.querySelector('.bs-fr > details.bs-fm[open]');
    const none = open && count([...open.classList].find((c) => /^f\d+$/.test(c))) === 0;
    note.hidden = !none;
    if (none) {
      const name = [...open.querySelector('summary').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      const yr = yCls && yEl ? yEl.querySelector('summary').firstChild?.textContent.trim().slice(0, 4) : '';
      note.textContent = `No ${name} books here${yr ? ` in ${yr}` : ''} ✦ pick another format${yr ? ' or year' : ''}`;
    }
  };
  bs.addEventListener('toggle', () => requestAnimationFrame(run), true);
  run();
}
