// Pieces several pages share, written the same way your queries write them.
import { html, join, none, img, hasPic } from './html.js?v=202612011845';
import { fillPct } from './util.js?v=202612011845';
export { fillPct };
import { L } from './note.js?v=202612011845';
import { R, fmt, lc, authorInfo, inlineMd, hm, todayISO, splitParas } from './rows.js?v=202612011845';

export const stars = (rt, cls = 'bs-stars') => html`<span class="${cls}" data-s="--r:${fillPct(rt)}"></span>`;
export const flames = (sp, cls = 'bs-flames') => html`<span class="${cls}" data-s="--s:${fillPct(sp, 'flame')}"></span>`;
// **bold**  *italic*  ++underline++  ~~struck through~~  (also __bold__ and _italic_ from your vault)
const FMT = /(\*\*\*|\*\*|__|~~|\+\+)([\s\S]+?)\1|(\*|_)([^*_\s](?:[^*_]*?[^*_\s])?)\3/;
// pressing Enter in any box starts a new line where it's shown (an empty line gives a gap)
const nl = (t) => (t.includes('\n') ? join(t.split(/\r?\n/), html`<br>`) : t);
export function md(s, depth = 0) {
  const t = String(s ?? ''); if (depth > 6) return nl(t);
  const out = []; let rest = t, m;
  while ((m = FMT.exec(rest))) {
    if (m.index) out.push(nl(rest.slice(0, m.index)));
    const inner = md(m[2] ?? m[4], depth + 1), k = m[1] || m[3];
    out.push(k === '***' ? html`<b class="md-b"><i class="md-i">${inner}</i></b>` : k === '**' || k === '__' ? html`<b class="md-b">${inner}</b>` : k === '~~' ? html`<s>${inner}</s>` : k === '++' ? html`<u>${inner}</u>` : html`<i class="md-i">${inner}</i>`);
    rest = rest.slice(m.index + m[0].length);
  }
  if (rest) out.push(nl(rest));
  return join(out);
}
/** the words without the formatting marks (for short labels) */
export const plain = (s) => String(s ?? '').replace(/(\*\*\*|\*\*|__|~~|\+\+)(.+?)\1/g, '$2').replace(/(\*|_)([^*_\s](?:[^*_]*?[^*_\s])?)\1/g, '$2');
// text for boxes your CSS sets to white-space: pre-line (they expect a leading new line)
export const pl = (s) => html`\n${join(splitParas(s).map((p) => md(p)), '\n\n')}`;
export const paras = (s) => splitParas(s);
// one-line text (like an author quote) with a line break wherever you type // or <br>. Only the break is kept: any other HTML stays plain text
export const brk = (s) => join(splitParas(String(s ?? '').replace(/<br\s*\/?>/gi, '//')).map((p) => md(p)), html`<br>`);
export const aLink = (href, text, cls = '') => html`<a class="internal-link${cls ? ' ' + cls : ''}" href="${href}">${text}</a>`;
/** author names, each one a link to their page */
export const auLinks = (names, cls = 'au-link') => join((names || []).filter(Boolean).map((a) => aLink(L.author(a), a, cls)), ' & ');
export const authorFave = (n) => !!authorInfo(n).fave;

// the ribbons hanging from a card
export function ribs(x, { status = true, cls = 'bs-rib', wrap = 'bs-ribs', upc = 'upc', upcGlyph = '☽' } = {}) {
  return html`<span class="${wrap}">${[
    status && x.st === 'reading' ? html`<span class="${cls} reading" data-tip="Reading">☾</span>` : none,
    x.fv ? html`<span class="${cls} fave" data-tip="Favourite">♡</span>` : none,
    x.rr ? html`<span class="${cls} rr" data-tip="Re-Read">↻</span>` : none,
    x.flSub ? html`<span class="${cls} fl" data-tip="Fairyloot ${x.flBox ? x.flBox + ' box' : 'Subscription'}"></span>` : none,
    x.flSeq ? html`<span class="${cls} fl seq" data-tip="Fairyloot Sub Sequel${x.flBox ? ' · ' + x.flBox : ''}"></span>` : none,
    x.flSe ? html`<span class="${cls} fl se" data-tip="Fairyloot Special Edition"></span>` : none,
    status && x.st === 'dnf' ? html`<span class="${cls} dnf" data-tip="Did Not Finish">✘</span>` : none,
    status && x.st === 'tbr' ? html`<span class="${cls} tbr" data-tip="To Be Read">✧</span>` : none,
    status && x.st === 'upcoming' ? html`<span class="${cls} ${upc}" data-tip="Upcoming">${upcGlyph}</span>` : none,
  ]}</span>`;
}

const tagLinks = (gs, ts) => [
  ...gs.map((g) => html`<a class="internal-link g" href="${L.genre(g)}">${g}</a>`),
  ...ts.map((t) => html`<a class="internal-link" href="${L.trope(t)}">${t}</a>`),
];

// "Peek inside ✦": the blurb pop-up
export function bpop(x) {
  const se = x.se;
  return html`<details class="bp-pop" name="bp-pop"><summary class="bp-btn">Peek inside ✦</summary><div class="bp-popc"><div class="bp-cv">${hasPic(x.cover) ? img(x.cover, html`alt=""`) : html`<i>✦</i>`}<div class="bp-tags">${tagLinks(x.gs, x.ts.slice(0, 6))}</div><div class="bp-facts">${x.age ? html`<div class="bp-f"><b>Age</b>${x.age}</div>` : none}${x.pov ? html`<div class="bp-f"><b>POV</b>${x.pov}</div>` : none}${x.tp > 0 ? html`<div class="bp-f"><b>Pages</b>${x.tp}</div>` : none}</div><a class="internal-link bp-open" href="${L.book(x.b)}">Open book ✦</a></div><div class="bp-in">${se ? html`<a class="internal-link bp-ser" href="${L.series(se)}">✦ ${se}${x.sn ? ` · Book ${x.sn}` : ''} ✦</a>` : none}<a class="internal-link bp-tt" href="${L.book(x.b)}">${x.name}</a><div class="bp-by">${join(x.aus.map((a) => aLink(L.author(a), a)), html` &amp; `)}</div>${x.rt > 0 || x.spc > 0 ? html`<div class="bp-rate">${x.rt > 0 ? stars(x.rt) : none}${x.spc > 0 ? flames(x.spc) : none}</div>` : none}<div class="bp-rule"></div>${x.tag ? html`<div class="bp-tl">${x.tag.replace(/\*\*|__/g, '')}</div>` : none}${x.sum.length ? html`<div class="bp-sum">${x.sum.map((p) => html`<span class="bp-p">${md(p)}</span>`)}</div>` : html`<div class="bp-sum bp-empty">No blurb yet</div>`}</div><div class="bp-foot">click outside to close</div></div></details>`;
}

// a bookshelf card (bookshelf, genre/trope pages, TBR/fave/trash dashes)
// which years a read belongs to on the shelf: the year it was finished; a read still going counts in every year from
// its start up to this one; one that stopped without an end date (a DNF, say) counts in the year it began
const readYears = (x, ty) => x.rgs.map((g, i) => {
  if (g.e) return [g.e.slice(0, 4)];
  const s = Number(g.s.slice(0, 4));
  const going = i === x.rgs.length - 1 && (x.st === 'reading' || x.st === 'paused');
  return going ? Array.from({ length: Math.max(1, ty - s + 1) }, (_, k) => String(s + k)) : [g.s.slice(0, 4)];
});
export function shelfCard(x, { ty, fmtClass = '', search = null, withPop = true, miss = '' } = {}) {
  const tl = aLink(L.book(x.b), x.name);
  const rys = readYears(x, ty);
  const oCls = [...new Set(rys.flat())].map((y) => 'o' + (ty - Number(y))).join(' ');
  // the years it was re-read (every read after its first finished one, or all of them for a book marked as a re-read),
  // so Re-reads with a year picked shows only the books re-read that year
  const firstDone = x.b.reread ? null : [...x.rgs].filter((g) => g.e).sort((a, b) => (a.e < b.e ? -1 : 1))[0] || null;
  const ryCls = [...new Set(x.rgs.filter((g) => g !== firstDone).flatMap((g) => [g.s.slice(0, 4), g.e ? g.e.slice(0, 4) : null]).filter(Boolean))].map((y) => 'ry' + (ty - Number(y))).join(' ');
  // a read that began in an earlier year than the one you're looking at gets a "started in 2025" stamp: a finished
  // read shows it in the year it ended; a read still going shows it in every later year up to this one
  const fromTabs = rys.flatMap((ys, i) => {
    const g = x.rgs[i]; const sy = g.s.slice(0, 4);
    const later = g.n ? [] : ys.filter((y) => y > sy);
    return later.length ? [html`<span class="bs-from ${later.map((y) => 'o' + (ty - Number(y))).join(' ')}">started in ${sy}</span>`] : [];
  });
  const rb = x.rt >= 5 ? '5' : x.rt >= 4 ? '4' : x.rt >= 3 ? '3' : x.rt > 0 ? '2' : '0';
  const cov = hasPic(x.cover) ? img(x.cover, html`class="bs-cover" alt=""`) : html`<span class="bs-cover bs-nocover">✦</span>`;
  const byline = html`<span class="bs-by">${join(x.aus.map((a) => aLink(L.author(a), a)), html`<i>&amp;</i>`)}</span>${x.se ? html`<span class="bs-ser"><a class="internal-link" href="${L.series(x.se)}">${x.se}${x.sn ? ' #' + x.sn : ''}</a></span>` : none}`;
  const rate = x.rt > 0 || x.spc > 0 ? html`${stars(x.rt)}${flames(x.spc)}` : none;
  const badge = html`${x.st === 'reading' ? html`<span class="bs-badge bs-pctb">${x.pct}% read</span>` : none}${x.st === 'finished' && x.pph > 0 ? html`<span class="bs-badge bs-fastb">${x.pph} pages/hr · ${hm(x.mins)}</span>` : none}`;
  const dates = x.rgs.map((g, i) => {
    if (g.n) return html`<span class="bs-when bs-dr ${rys[i].map((y) => 'o' + (ty - Number(y))).join(' ')}${g.s === x.dS ? ' last' : ''}">Finished ${fmt.dMMMy(g.e)}</span>`;
    const start = g.e && g.s.slice(0, 4) !== g.e.slice(0, 4) ? fmt.dMMMy(g.s) : fmt.dMMM(g.s);
    return html`<span class="bs-when bs-dr ${rys[i].map((y) => 'o' + (ty - Number(y))).join(' ')}${g.s === x.dS ? ' last' : ''}">${start}${g.e ? ` – ${fmt.dMMMy(g.e)}` : ' → now'}</span>`;
  });
  const today = todayISO();
  const when = x.st === 'reading' ? html`<span class="bs-when">${x.dS ? `Started ${fmt.dMMM(x.dS)} · ` : ''}${x.pct}% read</span><span class="bs-prog"><i data-s="width:${x.pct}%"></i></span>`
    : x.st === 'dnf' ? html`<span class="bs-when">Did not finish${x.pct > 0 ? ` · ${x.pct}%` : ''}</span>`
    : x.st === 'tbr' ? html`<span class="bs-when">Waiting on the shelf</span>`
    : x.st === 'upcoming' ? html`<span class="bs-when">${x.rel ? (x.rel > today ? `Out ${fmt.dMMMy(x.rel)}` : `Out since ${fmt.dMMMy(x.rel)}`) : 'Release date to come'}</span>`
    : join(dates);
  const pg = x.tp > 0 ? html`<span class="bs-pg"><b>Pages</b>${x.tp}</span>` : none;
  const tags = html`<span class="bs-tags">${x.gs[0] ? html`<a class="internal-link bs-tag g" href="${L.genre(x.gs[0])}">${x.gs[0]}</a>` : none}${x.ts.slice(0, 2).map((t) => html`<a class="internal-link bs-tag" href="${L.trope(t)}">${t}</a>`)}</span>`;
  const mt = search == null ? true : search(x);
  return html`<div class="bs-card st-${x.st}${x.fv ? ' fv' : ''}${x.rr ? ' rr' : ''} ${oCls} ${x.rr ? ryCls : ''}${mt ? '' : ' nm'} rb${rb} ${fmtClass}" data-miss="${miss}">${ribs(x)}${fromTabs}<div class="bs-flip"><div class="bs-face bs-front">${cov}</div><div class="bs-face bs-back"><span class="bs-kin" data-act="kin:${x.id}" role="button" tabindex="0" data-tip="Kindred tomes" aria-label="Kindred tomes">⁂</span><span class="bs-bt">${tl}</span>${byline}<span class="bs-rule"></span>${rate}${badge}${when}${pg}${tags}${withPop ? bpop(x) : none}<a class="internal-link bs-open" href="${L.book(x.b)}">Open ✦</a></div></div><span class="bs-plaque">${tl}</span></div>`;
}

// words that match: every word typed has to appear in title, authors, series, genres or tropes
export function matcher(q, blobOf) {
  const qs = lc(q).split(/\s+/).filter(Boolean);
  if (!qs.length) return null;
  return (x) => { const blob = blobOf(x); return qs.every((w) => blob.includes(w)); };
}
export const bookBlob = (x) => lc([x.name, ...x.aus, x.se, ...x.gs, ...x.ts].join(' '));
export { R };
