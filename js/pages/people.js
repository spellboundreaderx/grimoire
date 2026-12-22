// The Author Dash and each author's page (cssclasses: ag-page).
import { html, join, none, img, hasPic, href } from '../html.js?v=202612011845';
import { note, B, L, enc } from '../note.js?v=202612011845';
import { R, books, authorInfo, authorNames, uniq, by, lc, r1, avg, parse, fmt } from '../rows.js?v=202612011845';
import { aLink, md, bpop, brk, fillPct } from '../parts.js?v=202612011845';
import { search } from '../uistate.js?v=202612011845';

const yearsOf = (x) => x.rgs.flatMap((g) => [g.s, g.e]).filter(Boolean).map((d) => Number(d.slice(0, 4)));
function authorRows() {
  const ty = new Date().getFullYear();
  const xs = books().map(R).filter((x) => x.st !== 'trash');
  return authorNames().map((a) => {
    const rows = xs.filter((x) => x.aus.includes(a)).sort(by((x) => (x.lastDate ? parse(x.lastDate).getTime() : 0), -1));
    const ap = authorInfo(a);
    const fin = rows.filter((x) => x.st === 'finished'), fav = rows.filter((x) => x.fv), dnf = rows.filter((x) => x.st === 'dnf');
    const firstY = Math.min(9999, ...rows.filter((x) => x.st === 'finished' || x.st === 'dnf').map((x) => Math.min(9999, ...yearsOf(x))));
    const rated = rows.map((x) => x.rt).filter((v) => v > 0);
    // when you first and last read them (finished or DNF'd), for "newest discoveries" and "read most recently"
    const ends = rows.filter((x) => x.st === 'finished' || x.st === 'dnf' || x.st === 'reading').flatMap((x) => [...(x.rgs || []).map((g) => g.e || g.s), x.lastDate]).filter(Boolean).sort();
    return { a, ap, rows, fin, fav, dnf, firstY, firstD: ends[0] || '', lastD: ends[ends.length - 1] || '', avg: rated.length ? r1(avg(rated)) : 0, ny: !ap.readBefore && (fin.length || dnf.length) && firstY === ty, nr: !ap.readBefore && !fin.length && !dnf.length };
  }).filter((r) => r.rows.length || Object.keys(r.ap).length);
}

// the "sorted by" menu folds away when you click anywhere else
if (!window.__adSortClose) {
  window.__adSortClose = true;
  document.addEventListener('click', (e) => {
    for (const d of document.querySelectorAll('details.ad-sort[open]')) if (!d.contains(e.target)) d.open = false;
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') for (const d of document.querySelectorAll('details.ad-sort[open]')) d.open = false; });
}

// the Authors page order: [key, mark, label]
const SORTS = [
  ['fave', '♡', 'Favourites first'], ['rating', '★', 'Highest average rating'], ['read', '✦', 'Most books read'],
  ['faves', '❦', 'Most favourites'], ['recent', '☾', 'Read most recently'], ['new', '✧', 'Newest discoveries'],
  ['dnf', '✘', 'Most DNFs'], ['az', 'Aa', 'Name A–Z'],
];
const ORDER = {
  fave: (p, q) => (p.ap.fave ? 0 : 1) - (q.ap.fave ? 0 : 1) || q.fav.length - p.fav.length || q.fin.length - p.fin.length,
  rating: (p, q) => (q.avg || 0) - (p.avg || 0) || q.fin.length - p.fin.length,   // unrated authors sink to the end
  read: (p, q) => q.fin.length - p.fin.length || (q.avg || 0) - (p.avg || 0),
  faves: (p, q) => q.fav.length - p.fav.length || q.fin.length - p.fin.length,
  recent: (p, q) => (q.lastD || '').localeCompare(p.lastD || ''),
  new: (p, q) => (q.firstD || '').localeCompare(p.firstD || ''),
  dnf: (p, q) => q.dnf.length - p.dnf.length || q.fin.length - p.fin.length,
  az: () => 0,
};

export function authorsPage() {
  const q = lc(search.authors || '');
  const all = authorRows();
  const ty = new Date().getFullYear();
  // the box matches an author's name, or a genre or trope of their books (then the card says how many books have it)
  const tagHits = (r) => (q ? r.rows.filter((x) => x.gs.some((g) => lc(g).includes(q)) || x.ts.some((t) => lc(t).includes(q))) : []);
  for (const r of all) { r.byName = !!q && lc(r.a).includes(q); r.tagged = tagHits(r); }
  const hits = all.filter((r) => !q || r.byName || r.tagged.length);
  // which tags matched, to name them in the line under the counts
  const kinds = new Map();
  if (q) for (const r of hits) for (const x of r.tagged) { for (const g of x.gs) if (lc(g).includes(q)) kinds.set(g, 'genre'); for (const t of x.ts) if (lc(t).includes(q)) kinds.set(t, 'trope'); }
  const tagged = hits.filter((r) => r.tagged.length);
  // the card names this author's own matching genres/tropes (typing "fantasy" can show "Dark Fantasy"), most books first
  const ownTags = (r) => {
    const n = new Map();
    for (const x of r.tagged) for (const t of uniq([...x.gs, ...x.ts])) if (lc(t).includes(q)) n.set(t, (n.get(t) || 0) + 1);
    const ts = [...n].sort((p2, q2) => q2[1] - p2[1] || p2[0].localeCompare(q2[0])).map(([t]) => t);
    return ts.length > 2 ? `${ts.slice(0, 2).join(', ')} +${ts.length - 2}` : ts.join(', ');
  };
  const sort = SORTS.some(([k]) => k === search.authorSort) ? search.authorSort : 'fave';
  const sortOf = SORTS.find(([k]) => k === sort);
  const bar = html`<div class="ad-bar"><div class="ad-sub"><b>${all.length}</b> authors on your shelf · <b>${all.filter((r) => r.ap.fave).length}</b> favourites · sorted by <details class="ad-sort"><summary><i>${sortOf[1]}</i>${sortOf[2]}<span class="ad-caret">▼</span></summary><span class="ad-menu"><span class="ad-mh">✦ Order the authors ✦</span>${SORTS.map(([k, ic, l]) => html`<a href="#" role="button" class="ad-o${k === sort ? ' on' : ''}" data-act="author-sort:${k}"><i>${ic}</i>${l}${k === 'fave' ? html`<small>as before</small>` : none}</a>`)}</span></details></div>${q && !(hits.length && hits.every((r) => r.tagged.length && !r.byName)) ? html`<div class="ad-hit">${hits.length ? html`<b>${hits.length}</b> ${hits.length === 1 ? 'author matches' : 'authors match'}` : 'No authors match'} “${search.authors}” · clear the box to see everyone</div>` : none}${q && kinds.size ? html`<div class="ad-hit ad-tagline"><b>${tagged.length}</b> ${tagged.length === 1 ? 'author writes' : 'authors write'} ${kinds.size === 1 ? html`<span class="ad-kind">${[...kinds.values()][0]}</span> “${[...kinds.keys()][0]}”` : html`${join([...kinds.keys()].slice(0, 4).map((t) => html`“${t}”`), ', ')}${kinds.size > 4 ? html` and ${kinds.size - 4} more` : none}`}</div>` : none}<div class="ad-pills"><details class="ad-f f-all" name="ad-show"><summary>All<small>${all.length}</small></summary></details><details class="ad-f f-fave" name="ad-show"><summary>♡ Faves<small>${all.filter((r) => r.ap.fave).length}</small></summary></details><details class="ad-f f-ny" name="ad-show"><summary>✧ New in ${ty}<small>${all.filter((r) => r.ny).length}</small></summary></details><details class="ad-f f-nr" name="ad-show"><summary>☾ Not read yet<small>${all.filter((r) => r.nr).length}</small></summary></details><details class="ad-f f-dnf" name="ad-show"><summary>✘ Has a DNF<small>${all.filter((r) => r.dnf.length).length}</small></summary></details></div></div>`;
  const list = (rs, f, none_) => (rs.length ? html`<span class="ad-list${rs.length > 7 ? ' cols' : ''}">${rs.map((x) => html`<span class="ad-b${f && x.fv ? ' f' : ''}">${aLink(L.book(x.b), x.name)}</span>`)}</span>` : html`<span class="ad-none">${none_}</span>`);
  const order = ORDER[sort] || ORDER.fave;
  const cards = hits.slice().sort((p, q2) => order(p, q2) || p.a.localeCompare(q2.a)).map((r) => html`<span class="ad-card${r.ap.fave ? ' fa' : ''}${r.nr ? ' nr' : ''}${r.ny ? ' ny' : ''}${r.dnf.length ? ' hd' : ''}">${r.ap.fave ? html`<span class="ad-rib" data-tip="Favourite Author">♡</span>` : none}<span class="ad-pic">${hasPic(r.ap.image) ? img(r.ap.image) : none}</span>${r.tagged.length ? html`<span class="ad-tag"><b>${r.tagged.length}</b> ${r.tagged.length === 1 ? 'book' : 'books'} · ${ownTags(r)}</span>` : none}<span class="ad-st" data-s="--r:${fillPct(r.avg)}"></span><span class="ad-stats"><span class="ad-s rd"><i>${r.fin.length}</i><u>read</u><span class="ad-panel"><span class="ad-hh">✦ Read · ${r.fin.length}</span>${list(r.fin, true, 'None yet')}</span></span><span class="ad-s fv"><i>${r.fav.length}</i><u>faves</u><span class="ad-panel"><span class="ad-hh">♡ Favourites · ${r.fav.length}</span>${list(r.fav, false, 'No faves yet')}</span></span><span class="ad-s dn"><i>${r.dnf.length}</i><u>dnf</u><span class="ad-panel"><span class="ad-hh">✘ Did Not Finish · ${r.dnf.length}</span>${list(r.dnf, false, 'None')}</span></span></span><span class="ad-name">${aLink(L.author(r.a), `જ⁀➴ ${r.a}'s Page`)}</span></span>`);
  return note({
    cls: 'ag-page',
    blocks: [
      B.callout('ad-search', { content: html`<div class="ad-ttl">The Authors</div><div class="ad-moons">☾ ✦ ☽</div>${B.search('authors', search.authors || '', 'Search authors')}` }),
      B.list([bar]),
      B.list([html`<span class="ad-grid">${cards}</span>`]),
      B.list([html`<div class="ad-more">${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => html`<details class="ad-m am${i}"><summary>Load 24 more ✦</summary></details>`)}<details class="ad-m ad-mall"><summary>Show all ${hits.length}</summary></details></div>`]),
    ],
  });
}

export function authorPage(name) {
  const ap = authorInfo(name);
  const xs = books().map(R).filter((x) => x.aus.includes(name) && x.st !== 'trash');
  const bio = String(ap.bio || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  const profile = html`<div class="ag-profile"><div class="ag-left">${hasPic(ap.image) ? img(ap.image, html`class="ag-portrait" alt="${''}"`) : html`<div class="ag-portrait ag-noportrait">✦</div>`}<div class="ag-name">${name}${ap.fave ? html`<span class="ag-heart">♥</span>` : none}</div>${(ap.genres || []).length ? html`<div class="ag-genre">${ap.genres.join(' · ')} Author</div>` : none}</div><div class="ag-right"><div class="ag-bio">${bio.length ? bio.map((p) => html`<p class="ag-p">${md(p)}</p>`) : html`<p class="ag-nobio">No bio yet · tap <b>✎ Edit</b> at the top to add one</p>`}</div>${(ap.quotes || []).length ? html`<div class="ag-quotes">${ap.quotes.map((q) => html`<p class="ag-q">${join(String(q.text || '').split('\n').map((l) => brk(l)), html`<br>`)}${q.from ? html`<span class="ag-from">${q.from}</span>` : none}</p>`)}</div>` : none}${ap.goodreads ? html`<div class="ag-goodreads"><a href="${href(ap.goodreads)}" target="_blank" rel="noopener noreferrer">Explore on Goodreads</a></div>` : none}</div></div>`;
  const nFin = xs.filter((x) => x.st === 'finished').length, nFave = xs.filter((x) => x.fv).length, nDnf = xs.filter((x) => x.st === 'dnf').length;
  const nTbr = xs.filter((x) => x.st === 'tbr').length, nRr = xs.filter((x) => x.rr).length;
  const rated = xs.map((x) => x.rt).filter((v) => v > 0); const av = rated.length ? r1(avg(rated)) : 0;
  const rdg = xs.filter((x) => x.st === 'reading');
  const stats = html`<span class="ag-stats"><span class="ag-stat"><b>✦</b><i>${nFin}</i><u>finished</u></span><span class="ag-stat"><b>♡</b><i>${nFave}</i><u>favourites</u></span><span class="ag-stat"><b>↻</b><i>${nRr}</i><u>re-reads</u></span><span class="ag-stat"><b>☾</b><i>${av > 0 ? String(av) : '—'}</i><u>average</u></span><span class="ag-stat"><b>✘</b><i>${nDnf}</i><u>DNF</u></span><span class="ag-stat"><b>✧</b><i>${nTbr}</i><u>TBR</u></span></span>${rdg.length ? html`<span class="ag-reading"><b>Currently reading</b>${join(rdg.map((x) => aLink(L.book(x.b), x.name)), html`<i>·</i>`)}</span>` : none}`;
  const rank = { reading: 0, finished: 1, dnf: 2, tbr: 3, upcoming: 4 };
  const cards = xs.slice().sort((a, b) => (rank[a.st] ?? 5) - (rank[b.st] ?? 5) || (b.lastDate || '').localeCompare(a.lastDate || '')).map((x) => html`<span class="ag-card"><span class="ag-ribs">${x.st === 'reading' ? html`<span class="ag-rib reading" data-tip="Reading">☾</span>` : none}${x.fv ? html`<span class="ag-rib fave" data-tip="Favourite">♡</span>` : none}${x.rr ? html`<span class="ag-rib rr" data-tip="Re-Read">↻</span>` : none}${x.flSub ? html`<span class="ag-rib fl" data-tip="Fairyloot ${x.flBox ? x.flBox + ' box' : 'Subscription'}"></span>` : none}${x.flSeq ? html`<span class="ag-rib fl seq" data-tip="Fairyloot Sub Sequel${x.flBox ? ' · ' + x.flBox : ''}"></span>` : none}${x.flSe ? html`<span class="ag-rib fl se" data-tip="Fairyloot Special Edition"></span>` : none}${x.st === 'dnf' ? html`<span class="ag-rib dnf" data-tip="Did Not Finish">✘</span>` : none}${x.st === 'tbr' ? html`<span class="ag-rib tbr" data-tip="To Be Read">✧</span>` : none}${x.st === 'upcoming' ? html`<span class="ag-rib upcoming" data-tip="Upcoming">✶</span>` : none}</span>${hasPic(x.cover) ? img(x.cover, html`class="ag-cover"`) : html`<span class="ag-cover ag-nocover"></span>`}<span class="ag-title">${aLink(L.book(x.b), x.name)}</span>${x.st === 'upcoming' ? html`<span class="ag-date">${x.rel ? `${fmt.long(x.rel)}` : 'Coming soon'}</span>` : html`<span class="ag-st" data-s="--r:${fillPct(x.rt)}"></span><span class="ag-sp" data-s="--s:${fillPct(x.spc, 'flame')}"></span>`}${bpop(x)}</span>`);
  return note({
    cls: 'ag-page',
    actions: [['Edit this author', `edit-author:${enc(name)}`], ['Add a book by them', `add-book-by:${enc(name)}`]],
    blocks: [B.div(profile), B.list([stats]), B.div(html`<div class="ag-books-title">Books by ${name}</div>`), B.list(cards)],
  });
}
