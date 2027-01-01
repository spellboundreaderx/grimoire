// A book's page (cssclasses: nightshade): the same HTML as your book page template.
import { html, join, none, img, hasPic, trusted } from '../html.js?v=202612011845';
import { note, B, L } from '../note.js?v=202612011845';
import { lib, book as getBook } from '../store.js?v=202612011845';
import { R, fmt, MONTHS, parse, splitParas, todayISO, dayMs } from '../rows.js?v=202612011845';
import { md, pl, fillPct } from '../parts.js?v=202612011845';
import { crownState } from './crowning.js?v=202612011845';

const rCls = (n) => String(Math.round((Number(n) || 0) * 2) / 2).replace('.', '');
const brs = (s) => join(splitParas(s).map((p) => md(p)), html`<br>\n`);
const minsText = (m) => { m = Math.round(m || 0); const h = Math.floor(m / 60), r = m % 60; return [h ? `${h} hour${h === 1 ? '' : 's'}` : '', r || !h ? `${r} minute${r === 1 ? '' : 's'}` : ''].filter(Boolean).join(' '); };
const dvDate = (s) => fmt.long(s);
// where you're up to in the audio: the book's place turned into time, or the last time you logged
const hmA = (m) => { m = Math.round(m || 0); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`; };
const audAt = (x) => (x.tp ? Math.round((x.cp / x.tp) * x.alen) : Number(x.b.audioAt) || 0);
const field = (k, v) => html`<span class="dataview inline-field"><span class="dataview inline-field-key">${k}</span><span class="dataview inline-field-value">${v}</span></span>`;

// how a format shows: Fairyloot (Non-Subscription) → Fairyloot · Special Edition
function fmtPill(f, x) {
  if (/fairyloot/i.test(f)) {
    const kind = x.flSeq ? (x.flBox ? `Sub Sequel · ${x.flBox}` : 'Sub Sequel') : x.flSe ? 'Special Edition' : x.flBox || 'Subscription';
    // the Bindings file a Fairyloot book under its ribbon, so the link opens that pill (not whatever the format was typed as)
    const filed = x.flSeq ? 'Fairyloot (Sub Sequel)' : x.flSe ? 'Fairyloot (Special Edition)' : 'Fairyloot (Subscription)';
    // a subscription book with a Box month says which box it came in when you hover the pill
    const bm = x.flSub && /^\d{4}-\d{2}$/.test(x.b.boxMonth || '') ? `${x.flBox ? `${x.flBox} box` : 'Box'} · ${MONTHS[Number(x.b.boxMonth.slice(5, 7)) - 1]} ${x.b.boxMonth.slice(0, 4)}` : '';
    return html`<a class="internal-link bc-fmt" href="#/bindings/${encodeURIComponent(filed)}"${bm ? html` data-hint="${bm}"` : none}>Fairyloot<small>${kind}</small></a>`;
  }
  return html`<a class="internal-link bc-fmt" href="#/bindings/${encodeURIComponent(f.trim())}">${f}</a>`;
}

// upcoming books: a countdown to release in place of Started/Finished. The dark themes show an
// hourglass whose starry sand drains as the day nears; the light themes show a vine growing
// towards a rose that is a bud, half-open in the last week, and in full bloom on the day.
// The growth is measured over the last 90 days before release.
function releaseBox(x) {
  const t = parse(todayISO()), r = parse(x.rel);
  const rd = Math.max(0, Math.round((r - t) / dayMs));
  const past = r < t;
  const p = Math.min(1, Math.max(0.04, 1 - rd / 90));
  const when = fmt.dMMMMy(x.rel);
  const darkTx = rd === 0
    ? html`<span class="bc-rel-tx"><em>${past ? 'Out now' : 'Out today'}</em><br>${when}</span>`
    : html`<span class="bc-rel-tx"><b>${rd}</b> <em>${rd === 1 ? 'day' : 'days'}</em> until release<br>${when}</span>`;
  const lightTx = rd === 0
    ? html`<div class="bc-rel-tx">${past ? 'In bloom' : 'In full bloom today'} · <em>${when}</em></div>`
    : html`<div class="bc-rel-tx"><b>${rd}</b> ${rd === 1 ? 'day' : 'days'} until it blooms · <em>${when}</em></div>`;
  return html`<div class="bc-rel"><div class="bc-dbox-lbl">Release</div><div class="bc-rel-dk">${hourglass(p)}${darkTx}</div><div class="bc-rel-lt">${vine(p, rd)}${lightTx}</div></div>`;
}
function hourglass(p) {
  // the top bulb drains (its surface dips in the middle where it pours), the bottom builds a mound,
  // and a thin stream of grains falls through the neck until release day
  const f = (n) => n.toFixed(1);
  const lt = 8 + 16 * p;            // top sand surface: y 8 (full) → 24 (empty)
  const mt = 45 - 13 * p;           // bottom mound peak: y 45 (none) → 32 (full)
  const dip = p < 1 ? 2.2 : 0;
  const pour = p < 1;
  return html`<svg class="bc-hg" width="38" height="54" viewBox="0 0 38 54" aria-hidden="true" data-s="--hg-fall:${f(Math.max(2, mt - 27))}px"><defs><clipPath id="bc-hgt"><path d="M9.5 6h19c0 10-7 13.5-8.4 19.5h-2.2C16.5 19.5 9.5 16 9.5 6z"/></clipPath><clipPath id="bc-hgb"><path d="M9.5 48h19c0-10-7-13.5-8.4-19.5h-2.2C16.5 34.5 9.5 38 9.5 48z"/></clipPath><linearGradient id="bc-hgl" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".35" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient></defs>
<path class="bc-hg-sand" clip-path="url(#bc-hgt)" d="M0 ${f(lt)}Q19 ${f(lt + dip * 2)} 38 ${f(lt)}V30H0z"/>
<path class="bc-hg-sand" clip-path="url(#bc-hgb)" d="M4 48C10 48 14 ${f(mt + 3)} 19 ${f(mt)}C24 ${f(mt + 3)} 28 48 34 48z"/>
${pour ? html`<line class="bc-hg-stream" x1="19" y1="25" x2="19" y2="${f(mt)}"/><g class="bc-hg-gr"><circle cx="19" cy="26" r=".75"/><circle cx="19" cy="26" r=".6"/><circle cx="19" cy="26" r=".7"/></g>` : none}
<path class="bc-hg-glass" d="M9.5 6h19c0 10-7 13.5-8.4 21c1.4 7.5 8.4 11 8.4 21h-19c0-10 7-13.5 8.4-21C16.5 19.5 9.5 16 9.5 6z"/>
<path d="M11.5 8c.4 6 3 9 5.5 12" class="bc-hg-shine"/><path d="M11.5 46c.4-6 3-9 5.5-12" class="bc-hg-shine"/>
<rect class="bc-hg-post" x="6.2" y="5" width="1.6" height="44" rx=".8"/><rect class="bc-hg-post" x="30.2" y="5" width="1.6" height="44" rx=".8"/>
<rect class="bc-hg-cap" x="3" y="2" width="32" height="4" rx="2"/><rect class="bc-hg-cap" x="3" y="48" width="32" height="4" rx="2"/></svg>`;
}
const ROSES = {
  bud: trusted`<path class="r1" d="M0 6C-5.5 3.5-6.5-5-0.5-12C5.8-5 5.2 3.5 0 6z"/><path class="r2" d="M0.3-11.5C3.6-7 3.8-1 0.6 4.6C4.6 1.8 5.4-5.2 0.3-11.5z"/><path class="r3" d="M-0.4-11.6C-1.8-7.4-1.2-3 1.4 0.6C-0.8-3.6-1.2-7.4-0.4-11.6z"/><path class="r0" d="M-4.6 1.4C-6.6-3.4-4.4-8.4-1.8-10.4C-3.4-6-3.6-1.8-1.2 3z"/><path class="lf" d="M0 6.2C-3 6.4-6.6 4.4-8.2 0.4C-5.4 2.2-3 2.8-0.6 3.6z"/><path class="lf" d="M0 6.2C3 6.4 6.4 4.2 7.6 0C5 2.2 2.8 2.8 0.6 3.6z"/>`,
  half: trusted`<path class="r1" d="M-8.5-4.5C-10 2-5 7 0 7S10 2 8.5-4.5C6-2 3-3 0-3S-6-2-8.5-4.5z"/><path class="r2" d="M-5-7.5C-7-3-4.5 2 0 2S7-3 5-7.5C3-5 1.5-6.5 0-6.5S-3-5-5-7.5z"/><path class="r3" d="M-2.6-9C-3.6-6-2.2-3 0-3S3.6-6 2.6-9C1.6-7.6.8-8.4 0-8.4S-1.6-7.6-2.6-9z"/><path class="r0" d="M-8.5-4.5C-9.6-1-8.6 2.4-6 4.6C-7.4 1.6-7.6-1.4-6.8-4z"/><path class="lf" d="M0 7C-3 8-7 6.6-8.6 3.4C-5.6 4.8-3 5.2-.4 5.2z"/><path class="lf" d="M0 7C3 8 7 6.6 8.4 3.2C5.6 4.8 3 5.2.4 5.2z"/>`,
  full: trusted`<path class="r0" d="M-6 6.5C-10 4-11-2-8-6.5C-6-3.5-3-2.5 0-2.5S6-3.5 8-6.5C11-2 10 4 6 6.5C3 8.5-3 8.5-6 6.5z"/><circle class="r1" cx="0" cy="-1" r="8.2"/><path class="r2" d="M-7.6 0C-7.8-5-4-8.8 0-8.8C-2.6-6.8-4-3.6-3.6 0C-5-.4-6.4-.2-7.6 0z"/><path class="r2" d="M7.6-.6C7.4-5.4 3.6-8.8-.4-8.8C2.6-7 4.2-4 4-.4C5.2-.8 6.4-.8 7.6-.6z"/><path class="r3" d="M-3.6 0C-4.4-3.6-2.4-6.4.4-6.6C2.8-6.4 4.2-3.8 3.4-.8C1 1.8-1.8 1.8-3.6 0z"/><path class="r4" d="M-1.6-1.4C-2-3.4-.8-4.6.6-4.6C1.8-4.4 2.4-3 1.8-1.6C.6-.4-.6-.4-1.6-1.4z"/><path class="lf" d="M-5.8 6.6C-3 7.6 3 7.6 5.8 6.4C3.4 8.8-3.4 8.8-5.8 6.6z"/>`,
};
function vine(p, rd) {
  const x1 = 10, x2 = 156, px = x1 + (x2 - x1) * p, y = (x) => 15 + 4 * Math.sin((x - x1) / 14);
  let d = '';
  for (let x = x1; x <= x2; x += 2) d += `${x === x1 ? 'M' : 'L'}${x} ${y(x).toFixed(1)}`;
  const leaves = [[30, 1], [52, -1], [76, 1], [98, -1], [122, 1], [140, -1]].map(([x, s]) => html`<path class="${x < px ? 'lf' : 'lf off'}" d="M${x} ${y(x).toFixed(1)}q4 ${-7 * s} 9 ${-6 * s}q-3 ${5 * s} -9 ${6 * s}z"/>`);
  const stage = rd === 0 ? 'full' : rd <= 7 ? 'half' : 'bud';
  const turn = { bud: 'rotate(62) translate(0 -6.5) scale(1.05)', half: 'rotate(48) translate(0 -7)', full: 'rotate(40) translate(0 -8)' }[stage];
  return html`<svg class="bc-vine" width="192" height="44" viewBox="0 -10 192 44" aria-hidden="true"><clipPath id="bc-vc"><rect x="0" y="-10" width="${px.toFixed(1)}" height="44"/></clipPath><path class="vn off" d="${d}"/><path class="vn" d="${d}" clip-path="url(#bc-vc)"/>${leaves}<g class="rose" transform="translate(${x2} ${y(x2).toFixed(1)}) ${turn}">${ROSES[stage]}</g></svg>`;
}

export function bookPage(id) {
  const b = getBook(id);
  if (!b) return note({ cls: 'nightshade', blocks: [B.div(html`<div class="summary-review-section"><div class="summary-box"><p class="box-title">✧Not found✧</p><div class="box-content">That book isn't on your shelf any more.</div></div></div>`)] });
  const x = R(b);
  const left = Math.max(0, x.tp - x.cp);
  const reads = x.rgs;
  const last = reads[reads.length - 1];
  const prev = reads.slice(0, -1);
  const nth = (i) => fmt.ord(i + 1);
  // POV shows as "<word> POV" however it was typed ("multi ", "Multi-POV", "Multi POV" all become "Multi POV")
  const pw = String(x.pov || '').replace(/[\s_-]+/g, ' ').trim().replace(/\s*pov$/i, '').trim();
  const tropes = [...x.ts, ...(pw ? [`${pw.charAt(0).toUpperCase()}${pw.slice(1).toLowerCase()} POV`] : [])];
  const st = x.st === 'trash' ? 'dnf' : x.st;
  const upc = st === 'upcoming' && !!x.rel;
  const bd = b.breakdown || {};
  const BD = [['plot', 'Plot'], ['characters', 'Characters'], ['writing', 'Writing'], ['world', 'World'], ['ending', 'Ending']].filter(([k]) => Number(bd[k]) > 0);
  // book of the year: the years this book won the Crowning, shown under the progress bar between two flourishes
  const crowns = Object.keys(lib().crowning || {}).filter((Y) => /^\d{4}$/.test(Y) && crownState(Y).final === b.id).sort();
  const crownE = crowns.length ? html`<a class="internal-link bc-crown-e" href="#/crowning/${crowns[crowns.length - 1]}" data-hint="See the ${crowns[crowns.length - 1]} Crowning"><i>☾</i><span><small>✦ Book of the Year ✦</small><b>${crowns.join(' & ')}</b></span><i>☽</i></a>` : none;
  const card = html`<div class="bc-card${upc ? ' bc-upc' : ''}"><div class="bc-left"><div class="bc-cover">${hasPic(x.cover) ? img(x.cover, html`alt=""`) : html`<div class="bc-no-cover"></div>`}</div>${x.st === 'finished' ? none : html`<div class="bc-prog"><div class="bc-prog-lbl">✰ Progress ✰</div><div class="bc-bar-bg"><div class="bc-bar-fill" data-s="--current:${x.cp};--total:${Math.max(1, x.tp)}"></div></div><div class="bc-prog-sub"><span class="bc-pct">${x.pct}%</span><span class="bc-left-pages">${left} ${left === 1 ? 'page' : 'pages'} left</span></div>${x.alen && (x.heard || x.b.audioAt) ? html`<div class="bc-aud">∿ ${hmA(audAt(x))} of ${hmA(x.alen)}${x.narr ? html` · read by ${x.narr}` : none}</div>` : none}</div>`}${crownE}<span class="bc-kin" data-act="kin:${b.id}" role="button" tabindex="0">✦ Kindred tomes</span></div><div class="bc-right"><div class="bc-soft-band"><div class="bc-band-title">${x.name}</div><div class="bc-band-meta"><span>by </span>${join(x.aus.map((a) => html`<a href="${L.author(a)}" class="internal-link bc-pill">${a}</a>`), html`<span class="bc-and"> &amp; </span>`)}${x.se ? html`<span class="bc-dot"> · </span><a href="${L.series(x.se)}" class="internal-link bc-pill">${x.se}</a>${x.sn ? html`<span class="bc-series-num"> #${x.sn}</span>` : none}` : none}</div></div><div class="bc-stats-row"><div class="bc-sc bc-row-a"><span class="bc-sc-lbl">Status</span>${st === 'dnf' && (b.dnfWhy || b.dnfPage) ? html`<span class="bc-tipw" tabindex="0"><span class="bc-${st}">${ST_LABEL[st] || st}</span><span class="bc-tip" role="tooltip"><b>Why I put it down</b>${[b.dnfWhy, b.dnfPage ? `stopped on page ${b.dnfPage}${b.totalPages ? ` (${Math.round((b.dnfPage / b.totalPages) * 100)}%)` : ''}` : ''].filter(Boolean).join(' · ')}</span></span>` : html`<span class="bc-${st}">${ST_LABEL[st] || st}</span>`}</div><div class="bc-sc bc-row-a"><span class="bc-sc-lbl">Rating</span><span class="bc-stars r${rCls(x.rt)}" data-s="--r:${fillPct(x.rt)}"></span></div><div class="bc-sc bc-row-a"><span class="bc-sc-lbl">Spice</span><span class="bc-spice s${rCls(x.spc)}" data-s="--s:${fillPct(x.spc, 'flame')}"></span></div><div class="bc-sc bc-row-a"><span class="bc-sc-lbl">Pages</span><span class="bc-sc-val">${x.tp || '—'}</span></div>${x.fv ? html`<div class="bc-sc bc-row-a"><span class="bc-sc-lbl">Fave</span><span class="bc-fave-chip">♥ Yes</span></div>` : none}${BD.length ? html`<details class="bc-breakdown"><summary>Breakdown</summary><div class="bc-bd">${BD.map(([k, l]) => html`<span class="r${rCls(bd[k])}" data-s="--r:${fillPct(bd[k])}">${l}</span>`)}</div></details>` : none}</div>${x.fmts.length ? html`<div class="bc-wide-sc bc-row-b"><span class="bc-sc-lbl-center">Format</span><div class="bc-fmt-wrap">${x.fmts.map((f) => fmtPill(f, x))}</div></div>` : none}<div class="bc-sep"></div><div><div class="bc-sec-lbl">Dates</div>${upc ? releaseBox(x) : none}<div class="bc-dates-row"><div class="bc-dbox bc-row-a"><div class="bc-dbox-lbl">Started</div><div class="bc-dbox-val">${last && !last.n ? fmt.long(last.s) : '—'}</div>${prev.length ? html`<details class="bc-rr"><summary class="bc-rr-btn">Previous Reads ▼</summary><div class="bc-rr-list">${join(prev.map((g, i) => `${nth(i)} read: ${g.n ? '—' : fmt.long(g.s)}`), html`<br>`)}</div></details>` : none}</div><div class="bc-dbox bc-row-a"><div class="bc-dbox-lbl">${x.st === 'dnf' ? 'Put down' : 'Finished'}</div><div class="bc-dbox-val">${last && last.e ? fmt.long(last.e) : '—'}</div>${prev.length ? html`<details class="bc-rr"><summary class="bc-rr-btn">Previous Reads ▼</summary><div class="bc-rr-list">${join(prev.map((g, i) => `${nth(i)} read: ${g.e ? fmt.long(g.e) : '—'}`), html`<br>`)}</div></details>` : none}</div></div></div>${x.gs.length || x.age ? html`<div class="bc-tags-sc bc-row-b bc-genres"><span class="bc-sc-lbl">Genres</span><div class="bc-tags">${x.age ? html`<a href="${L.genre(x.age)}" class="internal-link bc-pill">${x.age}</a>` : none}${x.gs.map((g) => html`<a href="${L.genre(g)}" class="internal-link bc-pill">${g}</a>`)}</div></div>` : none}${tropes.length ? html`<div class="bc-tags-sc bc-row-a"><span class="bc-sc-lbl">Tropes</span><div class="bc-tags">${tropes.slice(0, 3).map((t) => html`<a href="${L.trope(t)}" class="internal-link bc-pill">${t}</a>`)}${tropes.length > 3 ? html`<details class="bc-tags-more"><summary class="bc-show-more">Show More ▼</summary><div class="bc-tags-extra">${tropes.slice(3).map((t) => html`<a href="${L.trope(t)}" class="internal-link bc-pill">${t}</a>`)}</div></details>` : none}</div></div>` : none}${(b.moods || []).length ? html`<div class="bc-tags-sc bc-row-b bc-moods"><span class="bc-sc-lbl">Left me feeling</span><div class="bc-tags">${b.moods.map((m) => html`<span class="bc-pill bc-mood">${m}</span>`)}</div></div>` : none}${x.tag ? html`<div class="bc-footer">${x.tag.replace(/\*\*|__/g, '')}</div>` : none}</div></div>`;

  const log = x.log.slice().sort((a, b2) => (a.date < b2.date ? -1 : 1));
  const logCallout = B.callout('readlog', {
    title: '✧Reading Log✧', fold: '-',
    content: log.length ? html`<ul>${log.map((l) => html`<li data-act="edit-log:${b.id}:${(b.log || []).indexOf(l)}">${l.how === 'listen' ? html`${field('listened', minsText(l.minutes))} ${field('covered', `${l.heard || 0} pages`)}` : html`${field('pages', l.pages || 0)} ${field('time', minsText(l.minutes))}`} ${field('logged', dvDate(l.date))}</li>`)}</ul>` : html`<p>Nothing logged yet. Use ☾ Log at the top to add a reading session.</p>`,
  });

  // double-tap (or double-click) the summary or review to write in it right here; a single tap or scrolling does nothing
  const srBox = (cls, t, k) => html`<div class="${cls} sr-ed" data-k="${k}" data-dbl="sr-edit:${k}:${b.id}"><p class="box-title">✧${t}✧</p><div class="box-content">${b[k] ? brs(b[k]) : html`<span class="sr-empty">Nothing here yet · double-tap to write it</span>`}</div></div>`;
  const sr = html`<div class="summary-review-section">${srBox('summary-box', 'Summary', 'summary')}${srBox('review-box', 'Review', 'review')}</div>`;

  const qs = lib().quotes.filter((q) => q.bookId === b.id && !q.homeOnly).sort((a, c) => (parseInt(a.page, 10) || 0) - (parseInt(c.page, 10) || 0));
  const qcard = (q) => html`<div class="q-card"><div class="q-quote" data-act="edit-quote:${q.id}" data-hint="Tap to edit this quote">${pl(q.text)}</div><div class="q-info">${q.page ? html`<span class="q-page">— Page ${q.page}</span>` : none}<span class="q-heart" data-act="fave-quote:${q.id}" data-hint="Favourite">${q.fave ? html`<a>💘</a>` : '♡'}</span>${q.speaker ? html`<div class="q-speaker">${q.speaker}</div>` : none}${(q.tags || []).length ? html`<div class="q-tags">${q.tags.map((t) => html`<span class="q-tag"><a href="#/quotes" class="internal-link">${TAGS[t] || t}</a></span>`)}</div>` : none}</div>${q.comment ? html`<details class="q-comment"><summary>Comment</summary><div class="q-comment-content">${brs(q.comment)}</div></details>` : none}</div>`;
  const quotes = qs.length ? [B.div(html`<br><div class="quote-title-wrapper"><div class="quote-title-back"></div><div class="quote-title-front">𓂃🖊 Quotes </div></div>`), B.div(html`<div class="quote-masonry">${qs.map(qcard)}</div>`)] : [];
  const pics = b.board || [];
  const board = pics.length ? [B.div(html`<div class="quote-title-wrapper"><div class="quote-title-back"></div><div class="quote-title-front">𓂃🖌 Mood Board </div></div>`), B.br(), B.div(html`<div class="wd-board"><div class="wd-vb">${pics.map((p, i) => html`<div class="wd-pol" data-zedit="edit-pic:${b.id}:${i}" data-hint="Tap to enlarge">${img(p.pic, html`alt="${''}"`)}<span>${p.caption || ''}</span></div>`)}</div></div>`)] : [];

  const page = note({
    cls: 'nightshade',
    actions: [['Edit this book', `edit-book:${b.id}`], ['Log a reading session', `log-book:${b.id}`], ['Add a quote', `quote-book:${b.id}`], ['Pin a mood board picture', `pic-book:${b.id}`], ['Add a book boyfriend or girlfriend', `add-heart:${b.id}`],
      ...(qs.length ? [[`Edit a quote (${qs.length})…`, `pick-quote:${b.id}`]] : [])],
    blocks: [B.div(card), logCallout, B.div(sr), ...quotes, ...board],
  });
  // the summary shows up to 16 lines, then scrolls. The review does the same at the summary's height beside it (or 10
  // lines when the summary is shorter, or stacked on a phone), so neither box grows taller than the other
  const after = (v) => {
    const sec = v.querySelector('.summary-review-section'), rb = sec?.querySelector('.review-box'), c = rb?.querySelector('.box-content');
    const sc = sec?.querySelector('.summary-box .box-content');
    if (!c || !c.textContent.trim()) return;
    let w = -1;
    const fit = () => {
      if (!sec.isConnected || sec.clientWidth === w) return;
      w = sec.clientWidth;
      const lh = parseFloat(getComputedStyle(c).lineHeight) || 30;
      const sideBySide = sc && Math.abs(sc.getBoundingClientRect().top - c.getBoundingClientRect().top) < 8;
      rb.style.setProperty('--rv-cap', Math.round(Math.max(10 * lh, sideBySide ? sc.clientHeight : 0)) + 'px');
    };
    requestAnimationFrame(fit);
    new ResizeObserver(fit).observe(sec);
  };
  return { html: page, after };
}

const ST_LABEL = { reading: 'Reading', finished: 'Finished', tbr: 'TBR', dnf: 'DNF', paused: 'Paused', upcoming: 'Upcoming' };
export const TAGS = { badass: 'Badass', cute: 'Cute', faves: 'Faves', heartbreaking: 'Heartbreaking', 'holy-shit': 'Holy Shit', lol: 'LOL', relateable: 'Relateable', 'book-boyfriend': 'Top Tier Book Boyfriend', yearning: 'Yearning', devoted: 'Devoted', possessive: 'Possessive', tension: 'Tension', ominous: 'Ominous', foreshadowing: 'Foreshadowing', profound: 'Profound' };
