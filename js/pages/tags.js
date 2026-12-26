// The Genre / Trope dashes and each genre or trope's own page (cssclasses: bs-page).
import { html, join, none, img, hasPic } from '../html.js?v=202612011845';
import { note, B, L } from '../note.js?v=202612011845';
import { R, books, uniq, by, lc, r1, avg, parse } from '../rows.js?v=202612011845';
import { shelfCard, stars, flames, aLink } from '../parts.js?v=202612011845';
import { search } from '../uistate.js?v=202612011845';
import { searchCallout } from './shelf.js?v=202612011845';

const top = (list) => { const c = new Map(); for (const v of list) c.set(v, (c.get(v) || 0) + 1); return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };

// isT: tropes (a book's tropes) or genres (a book's genres)
export function tagDash(isT) {
  const key = isT ? 'tropes' : 'genres';
  const q = lc(search[key] || '');
  const xs = books().map(R).filter((x) => x.st !== 'upcoming' && x.st !== 'trash');
  const names = uniq(xs.flatMap((x) => (isT ? x.ts : x.gs)));
  const rows = names.map((k) => {
    const rs = xs.filter((x) => (isT ? x.ts : x.gs).includes(k));
    const rt = rs.map((r) => r.rt).filter((v) => v > 0), sp = rs.map((r) => r.spc).filter((v) => v > 0);
    const pair = top(rs.flatMap((r) => (isT ? r.gs : r.ts)))[0]?.[0] || '';
    const cvs0 = rs.filter((r) => hasPic(r.cover)).sort(by((r) => (r.fv ? '0' : '1') + String(Math.round(50 - r.rt * 10)).padStart(2, '0'))).slice(0, 3).map((r) => r.cover);
    const cvs = cvs0.length === 3 ? [cvs0[1], cvs0[0], cvs0[2]] : cvs0;
    return { k, n: rs.length, nF: rs.filter((r) => r.st === 'finished').length, nV: rs.filter((r) => r.fv).length, nT: rs.filter((r) => r.st === 'tbr').length, nD: rs.filter((r) => r.st === 'dnf').length, avg: rt.length ? avg(rt) : 0, spa: sp.length ? avg(sp) : 0, pair, cvs, hit: lc(k).includes(q) };
  }).sort((a, b) => b.n - a.n || a.k.localeCompare(b.k));
  const hp = (k) => (isT ? L.trope(k) : L.genre(k));
  const pp = (k) => (isT ? L.genre(k) : L.trope(k));
  const cards = rows.map((r) => html`<div class="bs-card gt-card${r.hit ? '' : ' nm'}"><div class="bs-flip"><div class="bs-face bs-front gt-front"><span class="gt-fan n${r.cvs.length}">${r.cvs.length ? r.cvs.map((c) => img(c, html`class="gt-fc" alt=""`)) : html`<span class="gt-fc bs-nocover">✦</span>`}</span><span class="gt-cnt"><b>${r.n}</b>${r.n === 1 ? 'book' : 'books'}</span></div><div class="bs-face bs-back"><span class="bs-bt">${aLink(hp(r.k), r.k)}</span><span class="bs-by">${r.n}${r.n === 1 ? ' book' : ' books'} · ${r.nF} read</span><span class="bs-rule"></span>${r.avg > 0 || r.spa > 0 ? html`${stars(r.avg)}${flames(r.spa)}` : none}<span class="bs-when">${r.nV}${r.nV === 1 ? ' fave' : ' faves'} · ${r.nT} TBR · ${r.nD} DNF</span>${r.pair ? html`<span class="bs-tags"><a class="internal-link bs-tag" href="${pp(r.pair)}">${r.pair}</a></span>` : none}<a class="internal-link bs-open" href="${hp(r.k)}">Open ✦</a></div></div><span class="bs-plaque"><a class="internal-link" href="${hp(r.k)}">${r.k}</a></span></div>`);
  const nHit = rows.filter((r) => r.hit).length;
  const shelf = html`<div class="bs"><div class="bs-sub"><b>${rows.length}</b> ${isT ? 'tropes' : 'genres'} across your shelf</div>${q ? html`<div class="bs-hit">${nHit ? html`<b>${nHit}</b> match` : 'Nothing matches'} “${search[key]}” · clear the box to see them all</div>` : none}<div class="gt-switch"><a class="internal-link gt-sw${isT ? '' : ' on'}" href="#/genres">✦ Genres</a><a class="internal-link gt-sw${isT ? ' on' : ''}" href="#/tropes">✧ Tropes</a></div><div class="bs-grid g-main">${cards}</div><div class="bs-more">${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => html`<details class="bs-m m${i}"><summary>Load 25 more ✦</summary></details>`)}<details class="bs-m bs-mall"><summary>Show all ${rows.length}</summary></details></div></div>`;
  return note({ cls: 'bs-page', blocks: [searchCallout(isT ? 'The Tropes' : 'The Genres', key, isT ? 'Search tropes' : 'Search genres'), B.list([shelf])] });
}

// one genre (or trope) page; a genre page also takes Age (Adult…), a trope page also takes POV (Dual…)
export function tagPage(isT, name, year = '') {
  const ty = new Date().getFullYear();
  const lname = lc(name);
  // A POV shows on the book page as "Multi POV", so its trope page has to find books whose POV is "Multi", "multi",
  // "Multi POV", "Multi-POV" or has a stray space: compare the plain word, without "POV", spaces or capitals
  const povWord = (v) => lc(String(v || '').replace(/[\s_-]+/g, ' ').trim()).replace(/\s*pov$/, '').trim();
  const wantPov = isT && /pov$/i.test(String(name).trim()) ? povWord(name) : '';
  const all = books().map(R).filter((x) => x.st !== 'trash').filter((x) => [...(isT ? x.ts : x.gs), isT ? x.pov : x.age].map(lc).includes(lname) || (wantPov && povWord(x.pov) === wantPov));
  // from a year's archive (#/genre/Fantasy/2026): only the books finished or DNF'd that year, the same books its chart counts
  const Y = /^\d{4}$/.test(String(year || '')) ? String(year) : '';
  const inYear = (x) => x.rgs.some((g, i) => g.e && g.e.startsWith(Y) && !(x.st === 'dnf' && i === x.rgs.length - 1)) || (x.st === 'dnf' && (x.dE || x.dS || '').startsWith(Y));
  if (Y) all.splice(0, all.length, ...all.filter(inYear));
  const ms = (s) => (s ? parse(s).getTime() : 0);
  const lastLog = (x) => (x.log.length ? x.log.map((l) => l.date).sort().pop() : x.dS);
  const rows = all.map((x) => ({ x, rank: x.st === 'upcoming' ? 2 : x.st === 'tbr' ? 1 : 0, sk: x.st === 'upcoming' ? -ms(x.rel) : ms(x.st === 'reading' ? lastLog(x) : x.lastDate) }))
    .sort((a, b) => a.rank - b.rank || b.sk - a.sk || a.x.name.localeCompare(b.x.name)).map((r) => r.x);
  const own = rows.filter((x) => x.st !== 'upcoming');
  const n = own.length, nU = rows.length - n;
  const nF = rows.filter((x) => x.st === 'finished').length, nR = rows.filter((x) => x.st === 'reading').length, nT = rows.filter((x) => x.st === 'tbr').length, nD = rows.filter((x) => x.st === 'dnf').length;
  const nn = Math.max(nF + nR + nT + nD, 1);
  const rated = own.filter((x) => x.rt > 0), spiced = own.filter((x) => x.spc > 0);
  const avgR = rated.length ? avg(rated.map((x) => x.rt)) : 0, avgS = spiced.length ? avg(spiced.map((x) => x.spc)) : 0;
  const best = rated.slice().sort(by((x) => String(Math.round(50 - x.rt * 10)).padStart(2, '0') + x.name))[0];
  const nV = rows.filter((x) => x.fv).length;
  const p = (v) => Math.round((v / nn) * 1000) / 10;
  const p1 = p(nF), p2 = p(nR), p3 = p(nT), p4 = p(nD);
  const C = (cls, extra = '') => html`<circle class="${cls}" cx="21" cy="21" r="15.9155" pathLength="100"${extra}/>`;
  const da = (a, o) => html` stroke-dasharray="${a}" stroke-dashoffset="-${o}"`;
  const donut = html`<svg class="gt-donut" viewBox="0 0 42 42" shape-rendering="geometricPrecision">${n === 0 ? C('gt-d0') : none}${n > 0 ? C('gt-under ' + (p1 > 0 ? 'gt-d1' : p2 > 0 ? 'gt-d2' : p3 > 0 ? 'gt-d3' : 'gt-d4')) : none}${p1 > 0 && p2 > 0 ? C('gt-under gt-d2', da(`${100 - p1} 100`, p1)) : none}${p1 + p2 > 0 && p3 > 0 ? C('gt-under gt-d3', da(`${100 - p1 - p2} 100`, p1 + p2)) : none}${p1 + p2 + p3 > 0 && p4 > 0 ? C('gt-under gt-d4', da(`${100 - p1 - p2 - p3} 100`, p1 + p2 + p3)) : none}${p1 > 0 ? C('gt-seg gt-d1', da(p1 >= 100 ? '100 0' : `${p1} 100`, 0)) : none}${p2 > 0 ? C('gt-seg gt-d2', da(p2 >= 100 ? '100 0' : `${p2} 100`, p1)) : none}${p3 > 0 ? C('gt-seg gt-d3', da(p3 >= 100 ? '100 0' : `${p3} 100`, p1 + p2)) : none}${p4 > 0 ? C('gt-seg gt-d4', da(p4 >= 100 ? '100 0' : `${p4} 100`, p1 + p2 + p3)) : none}</svg>`;
  const bk = (v) => (v === 1 ? ' book' : ' books');
  const verdict = html`<div class="gt-box gt-verdict"><div class="gt-ct">The verdict</div>${rated.length ? html`<div class="gt-vr">${stars(avgR)}<b>${r1(avgR)}</b></div>${spiced.length ? html`<div class="gt-vr">${flames(avgS)}<b>${r1(avgS)}</b></div>` : none}<div class="gt-vs">from ${rated.length} rated ${rated.length === 1 ? 'book' : 'books'}</div>${best ? html`<div class="gt-vb"><span>Highest rated</span>${aLink(L.book(best.b), best.name)}</div>` : none}` : html`<div class="gt-none">Nothing rated yet</div>`}</div>`;
  const topA = top(rows.flatMap((x) => x.aus)).slice(0, 5);
  const side = html`<div class="gt-box gt-split"><div class="gt-ct">The split</div><div class="gt-ring">${donut}<div class="gt-cen"><span class="c0"><b>${n}</b><small>${n === 1 ? 'book' : 'books'}</small></span><span class="c1"><b>${nF}</b><small>read</small></span><span class="c2"><b>${nR}</b><small>reading</small></span><span class="c3"><b>${nT}</b><small>tbr</small></span><span class="c4"><b>${nD}</b><small>dnf</small></span></div><div class="gt-tip"><span class="t1">Read · ${nF}${bk(nF)} · ${Math.round((nF / nn) * 100)}%</span><span class="t2">Reading · ${nR}${bk(nR)} · ${Math.round((nR / nn) * 100)}%</span><span class="t3">TBR · ${nT}${bk(nT)} · ${Math.round((nT / nn) * 100)}%</span><span class="t4">DNF · ${nD}${bk(nD)} · ${Math.round((nD / nn) * 100)}%</span></div></div><div class="gt-rows"><div class="gt-row r1"><i class="gt-d1"></i>Read<u></u><b>${nF}</b></div><div class="gt-row r2"><i class="gt-d2"></i>Reading<u></u><b>${nR}</b></div><div class="gt-row r3"><i class="gt-d3"></i>TBR<u></u><b>${nT}</b></div><div class="gt-row r4"><i class="gt-d4"></i>DNF<u></u><b>${nD}</b></div></div></div>${verdict}<div class="gt-box"><div class="gt-ct">Top authors</div>${topA.map(([a, c]) => html`<div class="gt-row">${aLink(L.author(a), a)}<u></u><b>${c}</b></div>`)}</div>`;
  const shelf = html`<div class="bs gt-solo"><div class="gt-head"><div class="bs-ttl">${name}</div><div class="bs-moons">☾ ✦ ☽</div><div class="bs-sub">${Y ? html`<b>${n}</b> ${n === 1 ? 'book' : 'books'} read in ${Y} · <b>${nV}</b> ${nV === 1 ? 'favourite' : 'favourites'} · ${aLink((isT ? L.trope : L.genre)(name), 'see every year ›', 'gt-allyrs')}` : html`<b>${n}</b> ${n === 1 ? 'book' : 'books'} on the shelf · <b>${nF}</b> read · <b>${nV}</b> ${nV === 1 ? 'favourite' : 'favourites'}${nU > 0 ? html` · <b>${nU}</b> upcoming` : none}`}</div><div class="bs-bar"><div class="bs-st"><details class="bs-s s-all" name="bs-status"><summary>All</summary></details><details class="bs-s s-finished" name="bs-status"><summary>✦ Finished</summary></details><details class="bs-s s-reading" name="bs-status"><summary>☾ Reading</summary></details><details class="bs-s s-tbr" name="bs-status"><summary>✧ TBR</summary></details><details class="bs-s s-upcoming" name="bs-status"><summary>☽ Upcoming</summary></details><details class="bs-s s-dnf" name="bs-status"><summary>✘ DNF</summary></details><details class="bs-s s-fave" name="bs-status"><summary>♡ Faves</summary></details><details class="bs-s s-rr" name="bs-status"><summary>↻ Re-reads</summary></details></div></div></div><div class="gt-cols"><div class="gt-side">${side}</div><div class="gt-main"><div class="bs-grid g-main">${rows.map((x) => shelfCard(x, { ty, withPop: false }))}</div><div class="bs-more">${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => html`<details class="bs-m m${i}"><summary>Load 24 more ✦</summary></details>`)}<details class="bs-m bs-mall"><summary>Show all ${n}</summary></details></div></div></div></div>`;
  return note({ cls: 'bs-page', blocks: [B.list([shelf])] });
}
