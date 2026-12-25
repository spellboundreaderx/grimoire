// The Series Dash (bs-page) and each series' page (nightshade), as your notes write them.
import { html, join, none, img, hasPic } from '../html.js?v=202612011845';
import { note, B, L, enc } from '../note.js?v=202612011845';
import { lib } from '../store.js?v=202612011845';
import { R, books, uniq, by, lc, r1, avg, roman, seriesInfo, splitParas } from '../rows.js?v=202612011845';
import { stars, flames, aLink, md, pl, plain, auLinks, fillPct } from '../parts.js?v=202612011845';
import { search } from '../uistate.js?v=202612011845';
import { searchCallout } from './shelf.js?v=202612011845';
import { pinBar } from '../pin.js?v=202612011845';

// opening a recap glides it into view: centred on the screen, or its top near the top if it's taller than the screen.
// Only when you open it yourself (a click on its bar), never when the page redraws with it already open.
if (!window.__gtRecapOpen) {
  window.__gtRecapOpen = true;
  document.addEventListener('click', (e) => {
    const sum = e.target instanceof Element && e.target.closest('.nightshade .ns-recap > summary');
    if (!sum || e.target.closest('[data-act]')) return;
    const box = sum.parentElement;
    setTimeout(() => {
      if (!box.open || !box.isConnected) return;
      const pv = box.closest('.markdown-preview-view');
      if (!pv) return;
      const r = box.getBoundingClientRect(), v = pv.getBoundingClientRect();
      const room = v.height - r.height;
      const want = room > 24 ? v.top + room / 2 : v.top + 12;
      const by = r.top - want;
      if (Math.abs(by) > 4) pv.scrollTo({ top: pv.scrollTop + by, behavior: 'smooth' });
    }, 30);
  });
}

// a wheel anywhere over an open recap scrolls that recap's text, never the page: the browser keeps a scroll
// that began on the page going to the page, and the margins beside the text column used to hand it over too
if (!window.__gtRecapWheel) {
  window.__gtRecapWheel = true;
  let el = null; let goal = 0; let raf = 0;
  const step = () => {
    const d = goal - el.scrollTop;
    if (Math.abs(d) < 1.5) { el.scrollTop = goal; raf = 0; return; }
    el.scrollTop += d * 0.28;
    raf = requestAnimationFrame(step);
  };
  document.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;
    // go by where the pointer is: mid-scroll the browser may report the page as the target
    const inside = (n) => { const r = n.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
    const panel = [...document.querySelectorAll('.nightshade .ns-recap[open]')].find(inside);
    if (!panel || inside(panel.querySelector(':scope > summary'))) return;
    const box = panel.querySelector('.ns-cp[open] .ns-cp-text');
    if (!box || box.scrollHeight <= box.clientHeight + 1) return;
    e.preventDefault();
    const dy = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? box.clientHeight : 1);
    const max = box.scrollHeight - box.clientHeight;
    if (Math.abs(dy) < 40) { cancelAnimationFrame(raf); raf = 0; el = box; box.scrollTop = Math.max(0, Math.min(max, box.scrollTop + dy)); return; } // touchpads: follow the fingers
    if (el !== box || !raf) { el = box; goal = box.scrollTop; }
    goal = Math.max(0, Math.min(max, goal + dy));
    if (!raf) step(); // first nudge right away, the rest eases in over the next frames
  }, { passive: false });
}


const brs = (s) => join(splitParas(s, false).map((p) => md(p)), html`<br><br>`);
const cnt = (sn) => { const m = /^\s*(\d+)\s*[-–]\s*(\d+)\s*$/.exec(sn || ''); return m ? Number(m[2]) - Number(m[1]) + 1 : 1; };
const no = (x) => (Number.parseFloat(x.sn) || 99);
export const seriesBooks = (name) => books().map(R).filter((x) => x.se === name && x.st !== 'trash').sort((a, b) => no(a) - no(b) || a.name.localeCompare(b.name));

// status, label and tip, worked out like your series dash
export function seriesState(name, rows = seriesBooks(name)) {
  const sp = seriesInfo(name);
  const bis = Math.max(0, ...rows.map((r) => Number(r.b.booksInSeries) || 0));
  const total0 = bis || Number(sp.booksInSeries) || rows.length;
  const total = total0 > 0 ? total0 : rows.length;
  const ty0 = lc(rows.map((r) => r.b.seriesType).find(Boolean) || sp.type || '');
  const ty = ty0 || (total === 2 ? 'duology' : total === 3 ? 'trilogy' : total > 3 ? 'series' : '');
  const tyL = ty.includes('stand') ? 'Standalones' : ty.includes('duo') ? 'Duology' : ty.includes('tri') ? 'Trilogy' : ty.includes('quart') || ty.includes('tetra') ? 'Quartet' : ty ? 'Series' : '';
  const done0 = Number(sp.booksRead) || rows.filter((r) => r.st === 'finished').reduce((a, r) => a + cnt(r.sn), 0);
  const nowR = rows.filter((r) => r.st === 'reading').map((r) => r.name).join(' & ');
  // where you've got to: the highest book number you finished, are reading, or DNF'd ("1-2" counts as 2)
  const upTo = (r) => { const m = /^\s*\d+\s*[-–]\s*(\d+)\s*$/.exec(r.sn || ''); return m ? Number(m[1]) : Number.parseFloat(r.sn) || 0; };
  const reach = (st) => Math.max(0, ...rows.filter((r) => st.includes(r.st)).map(upTo));
  const lastDnf = reach(['dnf']);
  const dropped = tyL !== 'Standalones' && rows.some((r) => r.st === 'dnf') && reach(['finished', 'reading']) <= lastDnf;
  // finishing the last book of a duology / trilogy / quartet means you read the ones before it too
  const fixedLen = tyL === 'Duology' || tyL === 'Trilogy' || tyL === 'Quartet';
  const endRead = fixedLen && total > 0 && reach(['finished']) >= total;
  const done = endRead ? Math.max(done0, total) : done0;
  const left = rows.filter((r) => r.st !== 'finished' && r.st !== 'dnf');
  const onlyUpcomingLeft = left.length > 0 && left.every((r) => r.st === 'upcoming') && (!total || total <= rows.length);
  const raw = lc(rows.map((r) => r.b.seriesStatus).find(Boolean) || sp.status || '');
  const chosen = raw === 'waiting' || raw === 'bookless void' ? 'waiting' : raw === 'completed' || raw === 'complete' ? 'complete' : raw === 'dnf' || raw === 'dropped' ? 'dnf' : raw;
  // a standalone collection has no last book to wait for: once you've read what you have, it's just 'read' (it shows under
  // All and Standalones, never Waiting or Paused, and doesn't count towards the bookless void)
  const st = chosen && !(tyL === 'Standalones' && chosen === 'dnf') ? chosen : tyL === 'Standalones' ? (nowR ? 'reading' : done === 0 ? 'tbr' : 'read') : dropped ? 'dnf' : nowR ? 'reading' : endRead ? 'complete' : done === 0 ? 'tbr' : onlyUpcomingLeft ? 'waiting' : done < total ? 'paused' : 'waiting';
  const label = tyL === 'Standalones' ? (st === 'reading' ? 'Reading' : done > 0 ? `${done} read` : '') : { tbr: 'TBR', reading: 'Reading', paused: 'Paused', waiting: 'Waiting', complete: 'Complete', dnf: 'Dropped' }[st] || st;
  const tip = tyL === 'Standalones' && st !== 'reading' ? `${done}${done === 1 ? ' standalone' : ' standalones'} read ✦` : { tbr: 'Not started yet, it is waiting on the shelf', reading: `Currently reading ${nowR || 'this series'}`, paused: 'Go read the rest of the series!', waiting: 'In the bookless void, waiting for the next book…', complete: 'All done, the series is finished ✦', dnf: 'Not finishing this one' }[st] || '';
  return { sp, total, tyL, done, nowR, st, label, tip, hasPage: !!lib().series[name] };
}

// ---------------------------------------------------------------- the dash
export function seriesDash(openPop = '') {   // openPop: a series whose pop-up should start open
  const q = lc(search.series || '');
  const names = uniq(books().map((b) => R(b).se));
  const rows = names.map((name) => {
    const rs = seriesBooks(name);
    const s = seriesState(name, rs);
    const rt = rs.map((r) => r.rt).filter((v) => v > 0), sp = rs.map((r) => r.spc).filter((v) => v > 0);
    const au = uniq(rs.flatMap((r) => r.aus));
    const hit = lc(`${name} ${au.join(' ')} ${s.tyL}${s.tyL === 'Standalones' ? ' standalone' : ''}`).includes(q);
    return { name, rs, ...s, noPage: !!seriesInfo(name).noPage, avg: rt.length ? avg(rt) : 0, spa: sp.length ? avg(sp) : 0, au, hit, ord: { reading: 0, paused: 1, waiting: 2, tbr: 3, complete: 4 }[s.st] ?? 5 };
  }).sort((a, b) => a.ord - b.ord || a.name.localeCompare(b.name));
  const ph = (r, x) => {
    const c = cnt(x.sn); const n = no(x);
    const rn = n < 99 ? `${n}${c > 1 ? `–${n + c - 1}` : ''}` : '✦';
    const bsl = { finished: 'Finished', reading: 'Reading', paused: 'Paused', dnf: 'DNF', upcoming: 'Upcoming' }[x.st] || 'TBR';
    return html`<details class="gt-bk${x.st === 'finished' ? ' rd' : x.st === 'reading' ? ' rg' : ''}" name="gt-bk-${r.name.replace(/'/g, '').replace(/ /g, '-')}"><summary><b>${rn}</b><span class="gt-bkt">${x.name}</span></summary><div class="gt-pb gt-pb2${x.st === 'finished' || x.st === 'reading' || x.st === 'dnf' ? '' : ' u'}"><span class="gt-pl"><span class="gt-pc">${hasPic(x.cover) ? img(x.cover) : html`<i>✦</i>`}</span><span class="bs-tags gt-ptags">${x.gs.map((g) => html`<a class="internal-link bs-tag g" href="${L.genre(g)}">${g}</a>`)}${x.ts.slice(0, 3).map((t) => html`<a class="internal-link bs-tag" href="${L.trope(t)}">${t}</a>`)}</span><span class="gt-pf">${x.age ? html`<span class="gt-pfi"><b>Age</b>${x.age}</span>` : none}${x.pov ? html`<span class="gt-pfi"><b>POV</b>${x.pov}</span>` : none}${x.tp > 0 ? html`<span class="gt-pfi"><b>Pages</b>${x.tp}</span>` : none}</span></span><span class="gt-pi">${n < 99 ? html`<span class="gt-pn">${c > 1 ? `Books ${n}–${n + c - 1}` : `Book ${n}`}</span>` : none}${aLink(L.book(x.b), x.name, 'gt-pt')}<span class="gt-pr"><span class="gt-prs">${x.rt > 0 ? stars(x.rt) : none}${x.spc > 0 ? flames(x.spc) : none}</span><span class="gt-chip ${lc(bsl)}">${bsl}</span></span>${x.tag ? html`<span class="gt-ptl">${x.tag.replace(/\*\*|__/g, '')}</span>` : none}${x.sum.length ? html`<span class="gt-psum">${x.sum.map((p) => html`<span class="gt-psp">${md(p)}</span>`)}</span>` : html`<span class="gt-psum gt-empty">No summary yet</span>`}${r.noPage ? none : html`<a class="internal-link gt-sgo" href="${L.series(r.name)}">☾ Open the series page ✦</a>`}</span></div></details>`;
  };
  const card = (r) => {
    const chipC = r.tyL === 'Standalones' && r.st !== 'reading' ? 'complete' : r.st;
    return html`<div class="gt-ser st-${r.st}${r.hit ? '' : ' nm'}">${r.tyL ? html`<span class="gt-tab t-${lc(r.tyL)}">${r.tyL}</span>` : none}<span class="gt-stack">${r.rs.slice(0, 3).map((x) => (hasPic(x.cover) ? img(x.cover, html`class="gt-scv${x.st === 'finished' ? '' : x.st === 'reading' ? ' rd' : ' u'}" alt=""`) : html`<span class="gt-scv bs-nocover${x.st === 'finished' ? '' : x.st === 'reading' ? ' rd' : ' u'}">✦</span>`))}</span><span class="gt-si"><span class="gt-sh"><span class="gt-sn">${r.name}</span>${r.label ? html`<span class="gt-chip ${chipC}" data-tip="${r.tip}">${r.label}</span>` : none}</span><span class="gt-sa">${join(r.au.map((a) => aLink(L.author(a), a, 'gt-al')), html` &amp; `)}</span><span class="gt-sr">${r.avg > 0 ? stars(r.avg) : html`<span class="gt-nr">Not rated yet</span>`}${r.spa > 0 ? flames(r.spa) : none}</span><span class="gt-sp"><span class="bs-prog"><i data-s="width:${Math.round(Math.min(100, (r.done / Math.max(r.total, 1)) * 100))}%"></i></span><b>${r.done}/${r.total}</b></span></span>${html`<details class="gt-pop" name="gt-pop"${r.name === openPop ? html` open` : none}><summary aria-hidden="true"></summary><div class="gt-popc"><button type="button" class="gt-pen" data-act="edit-series:${enc(r.name)}" aria-label="Series details">✎</button><div class="gt-ph">${r.name}</div><div class="gt-ps"><span class="gt-psl">${auLinks(r.au)}</span><span class="gt-psl">${r.done} of ${r.total} read${r.tyL ? ` · ${r.tyL}` : ''}${r.label ? html`<span class="gt-chip ${chipC}">${r.label}</span>` : none}</span></div><div class="gt-books${r.rs.length > 5 ? ' gt-many' : ''}">${r.rs.map((x) => ph(r, x))}</div><div class="gt-pfoot">tap outside to close</div></div></details>`}</div>`;
  };
  const SR = rows.filter((r) => r.tyL !== 'Standalones'), SA = rows.filter((r) => r.tyL === 'Standalones');
  const avgAll = SR.map((r) => r.avg).filter((v) => v > 0);
  const nHit = rows.filter((r) => r.hit).length;
  const c = (t) => rows.filter((r) => r.tyL === t).length;
  const shelf = html`<div class="bs gt-series"><div class="gt-shead"><div class="gt-stats"><span class="gt-stat s1"><b></b><i>${SR.length}</i><u>series</u></span><span class="gt-stat s2"><b></b><i>${SR.reduce((a, r) => a + r.done, 0)}<small> / ${SR.reduce((a, r) => a + r.total, 0)}</small></i><u>books read</u></span><span class="gt-stat s3"><b></b><i>${SR.filter((r) => r.st === 'reading').length}</i><u>on the go</u></span><span class="gt-stat s4"><b></b><i>${SR.filter((r) => r.st === 'waiting').length}</i><u>in the bookless void</u></span><span class="gt-stat s5"><b></b><i>${avgAll.length ? String(r1(avg(avgAll))) : '—'}</i><u>average</u></span><span class="gt-stat s6"><b></b><i>${SA.reduce((a, r) => a + r.done, 0)}</i><u>standalones read</u></span></div>${q ? html`<div class="bs-hit">${nHit ? html`<b>${nHit}</b> ${nHit === 1 ? 'series matches' : 'series match'}` : 'No series match'} “${search.series}” · clear the box to see everything</div>` : none}<div class="gt-types"><details class="gt-tp ty-standalones" name="gt-type"><summary>Standalones<small>${c('Standalones')}</small></summary></details><details class="gt-tp ty-duology" name="gt-type"><summary>Duologies<small>${c('Duology')}</small></summary></details><details class="gt-tp ty-trilogy" name="gt-type"><summary>Trilogies<small>${c('Trilogy')}</small></summary></details><details class="gt-tp ty-series" name="gt-type"><summary>Series<small>${c('Series') + c('Quartet')}</small></summary></details></div><div class="bs-bar"><div class="bs-st"><details class="bs-s s-all" name="bs-status"><summary>All</summary></details><details class="bs-s s-reading" name="bs-status"><summary>☾ Reading</summary></details><details class="bs-s s-paused" name="bs-status"><summary>‖ Paused</summary></details><details class="bs-s s-waiting" name="bs-status"><summary>⧖ Waiting</summary></details><details class="bs-s s-tbr" name="bs-status"><summary>✧ TBR</summary></details><details class="bs-s s-complete" name="bs-status"><summary>✦ Complete</summary></details><details class="bs-s s-dnf" name="bs-status"><summary>✘ Dropped</summary></details></div></div></div><div class="gt-sgrid">${rows.map(card)}</div></div>`;
  return { html: note({ cls: 'bs-page', blocks: [searchCallout('The Series', 'series', 'Search series · author'), B.list([shelf])] }), after: (v) => pinBar(v, 'series') };
}

// ---------------------------------------------------------------- one series' page
const ICONS = ['feather', 'book', 'sparkles', 'crown', 'map', 'castle', 'swords', 'scroll', 'skull', 'moon', 'flame', 'eye', 'users', 'gem', 'leaf'];
export { ICONS };
const REL = [['family', 'Family'], ['romance', 'Romance'], ['friends', 'Friends'], ['enemies', 'Enemies'], ['other', 'Other']];
export { REL };
const powers = (c) => (c.powers || []).map((p) => html`<span class="ns-power">${p}</span>`);
// the little ✎ on each thing on a series page; it opens that thing's form
const pen = (act, what) => html`<button type="button" class="ns-pen" data-act="${act}" aria-label="Edit ${what}">✎</button>`;
const denName = (d) => d.name || (d.color === 'irid' ? 'Moonstone' : d.color || '');
// a name in someone's relationships or companions that matches a character or faction member in this series
function whoAct(ctx, nm, self) {
  const n = lc(String(nm || '').trim()); if (!n || !ctx) return '';
  const hit = (x) => { const v = lc(String(x || '').trim()); return v && (v === n || v.startsWith(n + ' ') || n.startsWith(v + ' ') || n.includes('(' + v + ')')); };
  const ci = (ctx.chars || []).findIndex((c, i) => i !== self && hit(c.name));
  if (ci >= 0) return `who:c:${ci}`;
  for (const [di, d] of (ctx.dens || []).entries()) { const mi = (d.items || []).findIndex((g) => hit(g.name)); if (mi >= 0) return `who:d:${di}:${mi}`; }
  return '';
}
const tap = (act) => (act ? html` role="button" tabindex="0" data-act="${act}"` : none);
// a companion chip's colour: a colour code or word typed in its 4th part, or else the colour of the faction it belongs to
const COLOURS = { red: '#8f2d3a', orange: '#b5602c', green: '#3f7a4a', blue: '#3f5ea8', brown: '#6b4a32', black: '#1b1b22', golden: '#a87b3c' };
function compColour(d, ctx) {
  let c = lc(String(d.color || '').trim());
  if (!c && ctx) {
    const n = lc(String(d.name || '').trim());
    const hit = (x) => { const v = lc(String(x || '').trim()); return v && (v === n || n.startsWith(v + ' ') || n.includes('(' + v + ')') || v.startsWith(n + ' ')); };
    const den = (ctx.dens || []).find((dn) => (dn.items || []).some((g) => hit(g.name)));
    if (den) c = den.color || '';
  }
  if (c === 'irid' || c === 'moonstone' || d.shimmer) return { shimmer: true, hex: '' };
  if (/^#[0-9a-f]{3,8}$/i.test(c)) return { hex: c };
  return { hex: COLOURS[c] || '' };
}
// a character's Relationships & bio pop-up (the series page's cards, and the manhwa cast list)
export function wikiOf(c, i, ctx, label = 'Relationships & bio') {
  const pics = [c.pic, ...(c.gallery || [])].filter(hasPic);
  return html`<details class="ns-wiki" name="wiki"><summary>${label}</summary><div class="ns-wiki-card"><div class="ns-wiki-side">${pics.length > 1 ? html`<div class="ns-swipe">${pics.map((p) => img(p))}</div>` : pics.length ? img(pics[0]) : none}<div class="ns-wiki-name">${c.name}</div><div class="ns-wiki-role">${c.role || ''}</div>${(c.powers || []).length ? html`<div class="ns-wiki-powers">${powers(c)}</div>` : none}${c.love || c.bonded ? html`<div class="ns-wiki-facts">${c.love ? html`<b>Love interest ·</b> ${c.love}` : none}${c.love && c.bonded ? html`<br>` : none}${c.bonded ? html`<b>Bonded ·</b> ${c.bonded}` : none}</div>` : none}${(c.facts || []).length ? html`<div class="ns-wiki-qf">${c.facts.map(([k, v]) => html`<b>${k}</b><span>${join(String(v).split('\n'), html`<br>`)}</span>`)}</div>` : none}${(c.comp?.items || []).length ? html`<div class="ns-wiki-comp" data-label="${c.comp.label || 'Companions'}">${c.comp.items.map((d) => { const k = compColour(d, ctx); const go = whoAct(ctx, d.name, i); return html`<span${k.shimmer || go ? html` class="${[k.shimmer ? 'shimmer' : '', go ? 'ns-go' : ''].filter(Boolean).join(' ')}"` : none}${k.hex ? html` data-s="--c:${k.hex}"` : none}${tap(go)}>${hasPic(d.pic) ? img(d.pic) : none}${d.name}${d.sub ? html` <em>${d.sub}</em>` : none}</span>`; })}</div>` : none}</div><div class="ns-wiki-main">${c.bio ? html`<div class="ns-wiki-bio"><div class="ns-wiki-h">Background</div><div class="ns-wiki-text">${pl(c.bio)}</div></div>` : none}<div class="ns-wiki-rels">${REL.map(([k]) => { const rs = c.rels?.[k] || []; return rs.length ? html`<p class="ns-rel ${k}"${k === 'other' && c.rels.otherLabel ? html` data-label="${c.rels.otherLabel}"` : none}>${rs.map((p) => { const go = whoAct(ctx, p.name, i); return html`<span${p.dead || go ? html` class="${[p.dead ? 'dead' : '', go ? 'ns-go' : ''].filter(Boolean).join(' ')}"` : none}${tap(go)}>${hasPic(p.pic) ? img(p.pic) : none}${p.name}${p.label ? html` <em>${p.label}</em>` : none}</span>`; })}</p>` : none; })}</div></div></div></details>`;
}
export const hasWiki = (c) => !!(c.bio || (c.gallery || []).length || (c.facts || []).length || REL.some(([k]) => (c.rels?.[k] || []).length) || (c.comp?.items || []).length);

function character(c, i, ctx, peek = false) {
  const wiki = !peek && (c.bio || (c.gallery || []).length || (c.facts || []).length || REL.some(([k]) => (c.rels?.[k] || []).length) || (c.comp?.items || []).length);
  return html`<div class="ns-char${c.dead ? ' dead' : ''}" data-ci="${i}">${!peek && ctx ? pen(`char:${enc(ctx.name)}:${i}`, c.name) : none}<div class="ns-plate">${hasPic(c.pic) ? img(c.pic) : none}<div><div class="ns-name">${c.name}</div><div class="ns-role">${c.role || ''}</div></div></div><div class="ns-char-body">${powers(c)}<div class="ns-desc">${pl(c.desc)}</div></div>${c.love || c.bonded ? html`<div class="ns-love">${c.love ? html`<b>Love interest:</b> · <b>${c.love}</b>` : none}${c.love && c.bonded ? html`<br>` : none}${c.bonded ? html`<b>Bonded:</b> · <b>${c.bonded}</b>` : none}</div>` : none}${wiki ? wikiOf(c, i, ctx) : none}</div>`;
}

export function seriesPage(name) {
  if (seriesInfo(name).noPage) return seriesDash(name);   // this series is pop-up only: show the dash with its pop-up open
  const sp = seriesInfo(name);
  const rows = seriesBooks(name);
  const s = seriesState(name, rows);
  const nsSt = s.st === 'waiting' ? 'bookless void' : s.st;
  const label = { tbr: 'TBR', reading: 'Reading', paused: 'Paused', 'bookless void': 'Bookless Void', complete: 'Complete', dnf: 'DNF' }[nsSt] || '';
  const rated = rows.map((r) => r.rt).filter((v) => v > 0), spiced = rows.map((r) => r.spc).filter((v) => v > 0);
  const rc = (v) => String(Math.round(v * 2) / 2).replace('.', '');
  const top = (list) => { const m = new Map(); for (const v of list) m.set(v, (m.get(v) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 2).map((e) => e[0]); };
  const au = uniq(rows.flatMap((r) => r.aus));
  const banner = html`<span class="ns-banner"><span class="ns-title">${name}</span><span class="ns-by">by ${au.length ? join(au.map((a) => aLink(L.author(a), a)), ' & ') : 'Author'}</span><span class="ns-chips"><span class="ns-chip"><b>${s.done}</b> of <b>${s.total}</b> read</span><span class="ns-chip ns-status" data-status="${nsSt}" data-tip="${s.tip}">${label}</span><span class="ns-chip"><span class="ns-stars r${rated.length ? rc(avg(rated)) : '0'}" data-s="--r:${fillPct(rated.length ? avg(rated) : 0)}"></span></span><span class="ns-chip"><span class="ns-flames s${spiced.length ? Math.round(avg(spiced)) : 0}" data-s="--s:${fillPct(spiced.length ? avg(spiced) : 0, 'flame')}"></span></span></span><span class="ns-tropes">${top(rows.flatMap((r) => r.gs)).map((g) => html`<span class="ns-genre">${aLink(L.genre(g), g)}</span>`)}${top(rows.flatMap((r) => r.ts)).map((t) => html`<span>${aLink(L.trope(t), t)}</span>`)}</span></span>`;
  const have = rows.filter((x) => x.st !== 'upcoming');
  const shelf = html`<div class="ns-shelf">${have.map((x) => { const n = no(x); const num = n >= 1 && n <= 20 && n === Math.round(n) ? roman(n) : x.sn; return html`<div class="ns-book ${x.st === 'finished' ? 'read' : x.st}${x.fv ? ' fave' : ''}"><span class="ns-num">${num}</span>${x.flSub ? html`<span class="ns-rib fl" data-tip="Fairyloot ${x.flBox ? x.flBox + ' box' : 'Subscription'}"></span>` : none}${x.flSeq ? html`<span class="ns-rib fl seq" data-tip="Fairyloot Sub Sequel${x.flBox ? ' · ' + x.flBox : ''}"></span>` : none}${x.flSe ? html`<span class="ns-rib fl se" data-tip="Fairyloot Special Edition"></span>` : none}<div class="ns-cover">${hasPic(x.cover) ? img(x.cover) : none}</div>${aLink(L.book(x.b), x.name, 'ns-btitle')}${x.st === 'upcoming' ? html`<span class="ns-date">${x.rel || 'TBA'}</span>` : html`<span class="ns-stars r${rc(x.rt)}" data-s="--r:${fillPct(x.rt)}"></span><span class="ns-flames s${rc(x.spc)}" data-s="--s:${fillPct(x.spc, 'flame')}"></span>`}</div>`; })}</div>`;
  const blocks = [B.list([banner]), ...(have.length ? [B.h2('The books'), B.list([shelf])] : [])];
  // upcoming books get their own section: cards with a countdown, or a slim list when there are more than three
  const soon = rows.filter((x) => x.st === 'upcoming');
  if (soon.length) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const when = (x) => {
      const d = /^\d{4}-\d{2}-\d{2}/.test(x.rel || '') ? new Date(x.rel.slice(0, 10) + 'T00:00') : null;
      if (!d || Number.isNaN(d.getTime())) return { date: x.rel || 'TBA', left: '' };
      const days = Math.round((d - today) / 864e5);
      return { date: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), left: days > 1 ? `${days} days` : days === 1 ? 'Tomorrow' : days === 0 ? 'Out today' : 'Out now' };
    };
    const slim = soon.length > 3;
    blocks.push(B.h2('Coming soon'), B.list([html`<div class="ns-soon${slim ? ' slim' : ''}">${soon.map((x) => {
      const n = no(x); const num = n >= 1 && n <= 20 && n === Math.round(n) ? roman(n) : x.sn; const w = when(x);
      return html`<div class="ns-soon-bk"><div class="ns-soon-cv">${hasPic(x.cover) ? img(x.cover) : html`<i>✦</i>`}</div><div class="ns-soon-tx">${num ? html`<span class="ns-soon-no">Book ${num}</span>` : none}${aLink(L.book(x.b), x.name, 'ns-soon-t')}<span class="ns-soon-d">${w.date}</span>${w.left ? html`<span class="ns-soon-left">${w.left}</span>` : none}</div></div>`;
    })}</div>`]));
  }
  const recaps = sp.recaps || [];
  if (recaps.length) {
    blocks.push(B.h2('Recaps'), B.div(html`<div class="ns-recaps">${recaps.map((r, i) => html`<details class="ns-recap" name="recap"><summary>${r.book}${r.prog ? html`<span class="ns-prog">${r.prog}</span>` : none}${pen(`recap:${enc(name)}:${i}`, r.book)}</summary><div class="ns-cps">${(r.cps || []).map((c, j) => html`<details class="ns-cp" name="rc${i}"${j === 0 ? html` open` : none}><summary>${c.label}</summary><div class="ns-cp-text">${pl(c.text)}</div></details>`)}</div></details>`)}</div>`));
  }
  const chars = sp.chars || [];
  const ctx = { name, chars, dens: sp.dens || [] };
  if (chars.length) {
    const idx = chars.map((c, i) => [c, i]);
    blocks.push(B.h2('Characters'), B.div(html`<div class="ns-leads">${idx.filter(([c]) => c.lead).map(([c, i]) => character(c, i, ctx))}</div>`), B.div(html`<div class="ns-cast">${idx.filter(([c]) => !c.lead).map(([c, i]) => character(c, i, ctx))}</div>`), B.div(html`<details class="ns-more"><summary></summary></details>`));
  }
  const dens = sp.dens || [];
  const densTitle = sp.densTitle || (dens.length ? 'Dragons' : 'Factions');   // dens added before factions existed were all dragons
  if (dens.length) {
    blocks.push(B.h2(densTitle), B.div(html`<div class="ns-dragons ns-trading">${dens.map((d, i) => html`<details class="ns-den ${d.color || 'red'}" name="den" data-di="${i}"><summary>${denName(d)}</summary><div class="ns-den-panel">${pen(`den:${enc(name)}:${i}`, denName(d))}<div class="ns-den-info"><div class="ns-den-lbl">Traits</div><div class="ns-den-traits">${md(d.traits || '')}</div>${(d.tails || []).length ? html`<div class="ns-den-lbl">Common marks</div>${d.tails.map((t) => html`<span class="ns-tail">${t}</span>`)}` : none}</div><div class="ns-den-list"><div class="ns-den-lbl">Notable members</div>${(d.items || []).map((g, mi) => html`<details class="ns-drg" name="drg" data-mi="${mi}"><summary><b>${g.name}</b><span>${g.tail || ''}${g.rider ? ` · ${String(g.rider).split(' ')[0]}` : ''}</span></summary><div class="ns-drg-card">${hasPic(g.pic) ? img(g.pic) : none}<div class="ns-drg-text"><div class="ns-drg-name">${g.name}</div><div class="ns-drg-type">${denName(d)} ${g.tail || ''}</div><div class="ns-desc">${pl(g.desc)}</div>${g.rider ? html`<div class="ns-drg-bond">${g.rider}</div>` : none}</div></div></details>`)}</div></div></details>`)}</div>`));
  }
  const lore = sp.lore || [];
  if (lore.length) blocks.push(B.h2('World building'), B.div(html`<div class="ns-lore-grid">${lore.map((l, i) => html`<details class="ns-lore ${ICONS.includes(l.icon) ? l.icon : 'feather'}"><summary>${l.title}${pen(`lore:${enc(name)}:${i}`, l.title)}</summary>${(l.entries || []).map((e) => html`<details class="ns-entry"><summary>${e.title}</summary><div class="ns-entry-text">${pl(e.text)}</div></details>`)}</details>`)}</div>`));
  const sq = sp.quotes || [];
  if (sq.length) {
    const bIdx = (t) => Math.min(6, Math.max(1, rows.findIndex((r) => r.name === t) + 1 || 1));
    blocks.push(B.h2('Quotes'), B.div(html`<div class="ns-quotes">${sq.map((q, i) => html`<div class="ns-quote b${bIdx(q.book)}">${pen(`squote:${enc(name)}:${i}`, 'this quote')}<div class="ns-qt">${pl(q.text)}</div><span>${[q.who, q.book].filter(Boolean).join(' · ')}</span></div>`)}</div>`), B.div(html`<details class="ns-qmore"><summary></summary></details>`));
  }
  return note({
    cls: 'nightshade',
    actions: [['Series details', `edit-series:${enc(name)}`], ['Add a recap', `recap:${enc(name)}:`], ['Add a character', `char:${enc(name)}:`], ['Add world building', `lore:${enc(name)}:`], ['Add a faction', `den:${enc(name)}:`], ['Add a series quote', `squote:${enc(name)}:`],
    ],
    blocks,
  });
}

// tap a name in someone's pop-up: open that person's own Relationships & bio, or show that faction member on the page
export function whoGo(kind, a, b) {
  const page = document.querySelector('.nightshade'); if (!page) return;
  page.querySelectorAll('details.ns-wiki[open]').forEach((d) => d.removeAttribute('open'));
  if (kind === 'c') {
    const w = page.querySelector(`.ns-char[data-ci="${Number(a)}"] details.ns-wiki`);
    if (w) { w.setAttribute('open', ''); w.scrollIntoView({ block: 'nearest' }); }
    else page.querySelector(`.ns-char[data-ci="${Number(a)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const den = page.querySelector(`details.ns-den[data-di="${Number(a)}"]`); if (!den) return;
  den.setAttribute('open', '');
  const m = den.querySelector(`details.ns-drg[data-mi="${Number(b)}"]`); if (m) m.setAttribute('open', '');
  (m || den).scrollIntoView({ behavior: 'smooth', block: 'center' });
}

