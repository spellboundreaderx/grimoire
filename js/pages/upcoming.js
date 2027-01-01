// The horizon (cssclasses: up-page): releases, Fairyloot + Waterstones sales, the
// calendar, the purse and subscriptions, written as your Upcoming note writes them.
import { html, join, none, img, hasPic } from '../html.js?v=202612011845';
import { note, B, L, enc } from '../note.js?v=202612011845';
import { lib, commit } from '../store.js?v=202612011845';
import { R, books, todayISO, parse, dayMs, MONTHS, MON, wdIdx, uniq, by, lc, authorInfo, fmt } from '../rows.js?v=202612011845';
import { aLink, auLinks } from '../parts.js?v=202612011845';
import { search, rerender } from '../uistate.js?v=202612011845';

const MS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, spring: 3, summer: 6, autumn: 9, fall: 9, winter: 12, early: 1, mid: 5, late: 9 };
const ME = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, spring: 5, summer: 8, autumn: 11, fall: 11, winter: 2, early: 4, mid: 8, late: 12 };
const TOK = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|spring|summer|autumn|fall|winter|early|mid|late)[a-z]*/g;
const money = (v) => `£${(Math.round(v * 100) / 100).toFixed(2)}`;
const priceS = (v) => (v > 0 ? `£${Math.round(v * 100) / 100}` : '');
const ord = (d) => fmt.ord(d);
const mIdx = (iso) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7));

function deliveryRange(del) {
  const dl = lc(del);
  const toks = [...dl.matchAll(TOK)].map((m) => m[1]);
  const yrs = [...dl.matchAll(/(\d{4})/g)].map((m) => Number(m[1]));
  const sm = toks.length ? MS[toks[0]] : 0, em = toks.length ? ME[toks[toks.length - 1]] : 0;
  const y1 = yrs[0] || 0, y2 = yrs[yrs.length - 1] || 0;
  const ds = sm > 0 && y1 > 0 ? y1 * 12 + sm : 0;
  const de = ds > 0 && em > 0 ? y2 * 12 + em : 0;
  return { ds: de > 0 && de < ds ? ds - 12 : ds, de };
}

// once, when "it arrived" first came in: books bought before it whose delivery window had already ended are counted
// as come (with no date), so only the ones you add from now on, or tap back, wait in "Still on its way"
// the Month pill: ‹ › step a month at a time (into the next or last year at the ends), the name opens the list,
// and on a computer the ← → keys step too
const MON_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const openMonth = () => { const d = document.querySelector('.up-cal details.up-mo[open]'); const m = d && /\bm(\d+)\b/.exec(d.className); return m ? Number(m[1]) : -1; };
const showMonthName = () => { const n = document.querySelector('.up-pick .up-mname'); if (!n) return; const i = openMonth(); if (i >= 0) n.textContent = MON_FULL[i]; };
function stepMonth(dir) {
  const cal = document.querySelector('.up-cal'); if (!cal) return;
  let i = openMonth(); if (i < 0) i = Number.isInteger(search.upMonth) ? search.upMonth : 0;
  const t = i + dir;
  if (t >= 0 && t < 12) { const d = cal.querySelector(`details.up-mo.m${t}`); if (d) d.open = true; showMonthName(); return; }
  const go = cal.querySelector(`.up-yr-a[data-act^="up-year:"][aria-label^="${dir < 0 ? 'Back' : 'On'}"]`);
  if (!go) return;   // no year further that way
  search.upYear = Number(go.dataset.act.split(':')[1]); search.upMonth = t < 0 ? 11 : 0; rerender();
  requestAnimationFrame(() => { const d = document.querySelector(`.up-cal details.up-mo.m${search.upMonth}`); if (d) d.open = true; showMonthName(); });
}
let stepWired = false;
function wireMonthStep() {
  requestAnimationFrame(showMonthName);
  if (stepWired) return; stepWired = true;
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.up-pick .up-mstep'); if (!b) return; e.preventDefault(); e.stopPropagation(); stepMonth(Number(b.dataset.step)); }, true);
  document.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('.up-cal details.up-mo') && e.target.open) { search.upMonth = openMonth(); showMonthName(); } }, true);
  document.addEventListener('keydown', (e) => {
    if (!document.querySelector('.up-cal') || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key, onStep = e.target.closest && e.target.closest('.up-mstep');
    if (onStep && (k === 'Enter' || k === ' ')) { e.preventDefault(); stepMonth(Number(onStep.dataset.step)); return; }
    if (k !== 'ArrowLeft' && k !== 'ArrowRight') return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable], .v-modal, .v-form, dialog')) return;
    if (document.querySelector('body > .v-back, dialog[open]')) return;
    e.preventDefault(); stepMonth(k === 'ArrowLeft' ? -1 : 1);
  });
}
// the year list closes when you tap anywhere else, or press Escape
let yrWired = false;
function wireYearMenu() {
  if (yrWired) return; yrWired = true;
  const shut = (keep) => document.querySelectorAll('details.up-yr-d[open]').forEach((d) => { if (d !== keep) d.open = false; });
  document.addEventListener('pointerdown', (e) => shut(e.target.closest && e.target.closest('details.up-yr-d')), true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(null); });
}
// "show all" lists: the first few rows show, the rest wait behind the button. The list under the stall shows
// as many rows as make the right-hand column end where a row of author tiles ends, so nothing sits empty
function foldTo(box, n) {
  const rows = [...box.children].filter((e) => e.matches('.up-row, .up-arow'));
  const all = box.classList.contains('all');
  rows.forEach((r, i) => r.classList.toggle('up-hid', !all && i >= n));
  [...box.children].filter((e) => e.matches('.up-lb')).forEach((h) => { let e = h.nextElementSibling, vis = false; while (e && !e.matches('.up-lb, .up-more')) { if (!e.classList.contains('up-hid')) vis = true; e = e.nextElementSibling; } h.classList.toggle('up-hid', !vis); });
  const btn = box.querySelector(':scope > .up-more'); if (btn) btn.hidden = all || n >= rows.length;
  return rows.length;
}
function alignUp() {
  const mid = document.querySelector('.up-mid'); if (!mid) return;
  const right = mid.querySelector(':scope > .up-right'); if (!right) return;
  mid.querySelectorAll('.up-fold').forEach((b) => foldTo(b, Number(b.dataset.show) || 4));
  right.lastElementChild?.style.removeProperty('min-height');
  right.style.removeProperty('padding-bottom');
  if (getComputedStyle(right).float !== 'right') return;
  const tiles = [...mid.querySelectorAll('.up-tile')];
  const last = right.lastElementChild;
  const gapAt = () => {
    const rb = last.getBoundingClientRect().bottom;
    const rs = tiles.map((t) => t.getBoundingClientRect());
    const row = rs.filter((r) => r.top < rb && r.bottom > rb);
    if (row.length) return { gap: Math.max(...row.map((r) => r.bottom)) - rb, flush: false };
    return { gap: 0, flush: rs.some((r) => r.top >= rb && r.top < rb + 20) };
  };
  const box = last.querySelector('.up-fold:not(.all)');
  let best = null;
  if (box) {
    const total = foldTo(box, 99);
    for (let n = Math.min(3, total); n <= total; n++) { foldTo(box, n); const g = gapAt(); if (!best || g.gap < best.gap - 0.5 || (Math.abs(g.gap - best.gap) < 0.5 && Math.abs(n - 4) < Math.abs(best.n - 4))) best = { ...g, n }; }
    foldTo(box, best.n);
  } else best = gapAt();
  if (best.flush || best.gap === 0) right.style.setProperty('padding-bottom', '0px');
  else if (best.gap <= 48) { last.style.setProperty('min-height', `${last.getBoundingClientRect().height + best.gap}px`); right.style.setProperty('padding-bottom', '0px'); }
}
let alignWired = false;
function wireAlign() {
  requestAnimationFrame(() => requestAnimationFrame(alignUp));
  if (alignWired) return; alignWired = true;
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.up-fold > .up-more'); if (!b) return; b.parentElement.classList.add('all'); requestAnimationFrame(alignUp); });
  addEventListener('resize', () => requestAnimationFrame(alignUp));
  document.addEventListener('load', (e) => { if (e.target.closest && e.target.closest('.up-mid')) requestAnimationFrame(alignUp); }, true);
}
function settleOldArrivals() {
  const L0 = lib(); L0.settings = L0.settings || {};
  if (L0.settings.arrivalsSettled) return;
  const t = new Date(), cm = t.getFullYear() * 12 + t.getMonth() + 1;
  const eds = [...books().flatMap((b) => b.editions || []), ...(L0.sets || [])];
  eds.forEach((e) => { const { de } = deliveryRange(e.delivery || ''); if (e.bought && !e.arrived && !e.came && de > 0 && de < cm) e.came = true; });
  L0.settings.arrivalsSettled = true;
  setTimeout(() => commit(), 0);
}

function bookEntry(x) {
  const an = x.aus.join(' & ');
  const ser = x.se ? `${x.se}${x.sn ? ' #' + x.sn : ''}` : 'Standalone';
  const ln = aLink(L.book(x.b), x.name);
  return {
    x, p: x.id, n: x.name, a: x.aus, an, age: x.age, c: x.cover, rk: x.rel, up: x.st === 'upcoming' && !!x.rel, ln,
    ph: html`<a class="internal-link up-ptt" href="${L.book(x.b)}">${x.name}</a><span class="up-pau">${auLinks(x.aus)} · ${ser}</span>`,
    pt: x.tag ? html`<span class="up-ptl">${x.tag.replace(/\*\*|__/g, '')}</span>` : none,
    pbot: html`<span class="up-pills">${x.gs.map((g) => html`<a class="internal-link up-pill g" href="${L.genre(g)}">${g}</a>`)}${x.ts.map((t) => html`<a class="internal-link up-pill" href="${L.trope(t)}">${t}</a>`)}</span><span class="up-pf">${x.age ? html`<b>Age</b><span>${x.age}</span>` : none}${x.pov ? html`<b>POV</b><span>${x.pov}</span>` : none}${x.tp > 0 ? html`<b>Pages</b><span>${x.tp}</span>` : none}</span><a class="internal-link up-open" href="${L.book(x.b)}">Open book</a>`,
    spp: html`${x.gs.slice(0, 1).map((g) => html`<span class="up-pill g">${g}</span>`)}${x.ts.slice(0, 2).map((t) => html`<span class="up-pill">${t}</span>`)}`,
  };
}
function editions(bk) {
  return (bk.x.b.editions || []).map((e, i) => edRow(bk, e, i, `edit-edition:${bk.p}:${i}`)).filter((e) => e.fk || e.del);
}
// a series sold together as a set: shown like any other sale, titled with the set's name
function setEntries() {
  return (lib().sets || []).map((st) => {
    const nm = st.name || 'Series set';
    const hasSer = books().some((b) => R(b).se === nm);
    const ln = hasSer ? aLink(L.series(nm), nm) : html`<span class="up-setn">${nm}</span>`;
    const cnt = Number(st.count) > 0 ? ` · ${st.count} books` : '';
    const bk = {
      x: null, p: `set:${st.id}`, n: nm, a: st.author ? [st.author] : [], an: st.author || '', age: '', c: st.cover, rk: '', up: false, ln, set: true,
      ph: html`${hasSer ? html`<a class="internal-link up-ptt" href="${L.series(nm)}">${nm}</a>` : html`<span class="up-ptt">${nm}</span>`}<span class="up-pau">${st.author ? `${st.author} · ` : ''}Series set${cnt}</span>`,
      pt: none, pbot: none, spp: html`<span class="up-pill">Series set${cnt}</span>`,
    };
    const e = edRow(bk, { ...st, type: 'set' }, 0, `edit-set:${st.id}`);
    return { ...bk, eds: e.fk || e.del ? [e] : [] };
  }).filter((b) => b.eds.length);
}
// a bought sale's status: Bought until it arrives, then "Here" with the day
const gotSt = (x) => (x.got ? html`<span class="up-st sb" data-hint="Arrived ${fmt.dMMM(x.got)}">✓ Here</span>` : x.came ? html`<span class="up-st sb" data-hint="Arrived">✓ Here</span>` : html`<span class="up-st sb">Bought</span>`);
// the quick "it's here" button: which sale it is
const arrAct = (x) => (String(x.act).startsWith('edit-set:') ? `arrived-set:${String(x.act).slice(9)}` : `arrived-ed:${String(x.act).slice(13)}`);
function edRow(bk, e, i, act) {
  {
    const sc = e.shop === 'Waterstones' ? 'w' : 'f';
    const s = sc === 'w' ? 'Waterstones' : 'Fairyloot';
    const pr = Number(String(e.price ?? '').replace(/[^0-9.]/g, '')) || 0;
    const pdRaw = Number(String(e.paid ?? '').replace(/[^0-9.]/g, ''));
    const [fk = '', t = ''] = String(e.sale || '').split('T');
    const ty = lc(e.type);
    const { ds, de } = deliveryRange(e.delivery || '');
    const cv = e.cover || bk.c;
    return {
      bk, i, s, sc, b: !!e.bought || !!e.arrived || !!e.came, got: e.arrived || '', came: !e.arrived && !!e.came, del: e.delivery || '', fc: cv, pr, pd: pdRaw || pr, prs: priceS(pr), fk, ft: t.slice(0, 5), ds, de,
      act,
      tyh: ty === 'set' ? html`<span class="up-ty set">Series set${Number(e.count) > 0 ? ` · ${e.count} books` : ''}</span>` : ty.includes('sequel') ? html`<span class="up-ty seq">Sub sequel</span>` : ty.includes('general') ? html`<span class="up-ty gen">General sale</span>` : none,
      kind: sc === 'w' ? 'Waterstones' : ty.includes('sequel') ? 'sub sequel' : 'general',
      wsh: sc === 'w' ? html`<span class="up-shop w">Waterstones</span>` : none,
      rc: html`<span class="up-rc ${sc}">${hasPic(cv) ? img(cv) : none}</span>`,
    };
  }
}

export function upcomingPage() {
  settleOldArrivals(); wireYearMenu(); wireAlign(); wireMonthStep();
  const tdy = todayISO();
  const tms = Date.now();
  const all = [...books().map(R).filter((x) => x.st !== 'trash').map(bookEntry).map((bk) => ({ ...bk, eds: editions(bk) })).filter((bk) => bk.up || bk.eds.length), ...setEntries()];
  const ups = all.filter((b) => b.up).sort(by((b) => b.rk + '|' + b.p));
  const fut = ups.filter((b) => b.rk >= tdy);
  const eda = all.flatMap((b) => b.eds);
  const fls = eda.filter((e) => e.fk).sort(by((e) => `${e.fk}|${e.sc}|${e.bk.p}`));
  const hasWS = eda.some((e) => e.sc === 'w');

  // subscriptions + skips
  const subs = lib().subs || [];
  const skipsAll = lib().skips || [];
  const now = new Date();
  const curMi = now.getFullYear() * 12 + now.getMonth() + 1;
  // skips: each box has N a year (4 for Fairyloot). A skip year starts with a skip and lasts 12 months; when it ends,
  // the next one only starts with your next skip. The start can be set by hand (Subscription boxes), with any skips
  // used before you tracked them here
  const skips = uniq(subs.map((s) => s.box)).map((bx) => {
    const sb = subs.find((s) => s.box === bx) || {};
    const N = sb.skipsPerYear == null || sb.skipsPerYear === '' ? 4 : Math.max(0, Number(sb.skipsPerYear) || 0);
    const ks = skipsAll.filter((k) => k.box === bx).map((k) => mIdx(k.month + '-01')).sort((a, b) => a - b);
    const set = /^\d{4}-\d{2}$/.test(sb.skipStart || '') ? mIdx(sb.skipStart + '-01') : null;
    let w = set ?? (ks.length ? ks[0] : null);
    while (w != null && w + 12 <= curMi) { const nx = ks.find((k) => k >= w + 12); w = nx ?? null; }
    if (w == null) return { box: bx, n: N, left: N, reset: '' };
    const used = ks.filter((k) => k >= w && k < w + 12).length + (w === set ? Math.max(0, Number(sb.skipsBefore) || 0) : 0);
    const r = w + 12;
    return { box: bx, n: N, left: Math.max(0, N - used), reset: `${MON[(r - 1) % 12]} ${Math.floor((r - 1) / 12)}` };
  });
  // the calendar shows one year at a time (‹ 2026 ▾ › next to Month ▾): any year you bought in, this year and next
  const yOf = (iso) => (/^\d{4}/.test(iso || '') ? Number(iso.slice(0, 4)) : 0);
  const thisY = now.getFullYear();
  const years = uniq([thisY, thisY + 1, ...eda.flatMap((x) => [yOf(x.fk), x.ds ? Math.floor((x.ds - 1) / 12) : 0, x.de ? Math.floor((x.de - 1) / 12) : 0, yOf(x.got)]), ...ups.map((x) => yOf(x.rk))].filter((y) => y >= 2000 && y <= thisY + 5)).sort((a, b) => a - b);
  const Y = years.includes(search.upYear) ? search.upYear : thisY;
  const openM = Number.isInteger(search.upMonth) && search.upMonth >= 0 && search.upMonth < 12 ? search.upMonth : Y === thisY ? now.getMonth() : 0;
  const mos = Array.from({ length: 12 }, (_, i) => {
    const md = new Date(Y, i, 1);
    const ym = `${md.getFullYear()}-${String(md.getMonth() + 1).padStart(2, '0')}`;
    const mi = md.getFullYear() * 12 + md.getMonth() + 1;
    const dim = new Date(md.getFullYear(), md.getMonth() + 1, 0).getDate();
    const ln = [
      ...subs.map((s) => ({ d: Number(s.day) || 1, t: `${s.box} box`, bx: s.box, k: '', p: Number(s.price) || 0, st: skipsAll.some((k) => k.box === s.box && k.month === ym) ? 'skip' : mi < curMi || (mi === curMi && (Number(s.day) || 1) <= now.getDate()) ? 'paid' : 'come' })),
      ...fls.filter((e) => e.fk.startsWith(ym)).map((e) => ({ set: !!e.bk.set, d: Number(e.fk.slice(8, 10)), t: e.bk.n, bx: '', k: e.kind, p: e.b ? e.pd : e.pr, st: e.b ? 'paid' : e.fk < tdy ? 'missed' : 'come' })),
    ].sort(by((x) => String(x.d).padStart(2, '0') + '|' + x.t));
    return { i, ym, mi, lab: `${MONTHS[md.getMonth()]} ${md.getFullYear()}`, sh: `${MON[md.getMonth()]} ${String(md.getFullYear()).slice(2)}`, mname: MONTHS[md.getMonth()], lead: wdIdx(md), dim, ln, arr: eda.filter((x) => x.b && !x.got && !x.came && x.ds > 0 && x.ds <= mi && x.de >= mi), got: eda.filter((x) => x.got && mIdx(x.got) === mi) };
  });

  const yi = years.indexOf(Y), yPrev = years[yi - 1], yNext = years[yi + 1];
  const yStep = (y, t, lab) => (y ? html`<button type="button" class="up-yr-a" data-act="up-year:${y}" aria-label="${lab} ${y}">${t}</button>` : html`<span class="up-yr-a off" aria-hidden="true">${t}</span>`);
  const yearCap = html`<span class="up-yr">${yStep(yPrev, '‹', 'Back to')}<details class="up-yr-d"><summary aria-label="Pick a year">${Y}<i aria-hidden="true">▾</i></summary><div class="up-yr-m">${years.map((y) => html`<button type="button" class="${y === Y ? 'on' : ''}" data-act="up-year:${y}"${y === Y ? html` aria-current="true"` : none}>${y}</button>`)}</div></details>${yStep(yNext, '›', 'On to')}</span>`;
  const picker = html`<div class="up-ctl">${yearCap}<details class="up-pick"><summary><span class="up-mstep" data-step="-1" role="button" tabindex="0" aria-label="Previous month">‹</span><span class="up-mlab"><span class="up-mstar">✦ </span><span class="up-mname">${MON_FULL[openM]}</span> <i aria-hidden="true">▾</i></span><span class="up-mstep" data-step="1" role="button" tabindex="0" aria-label="Next month">›</span></summary></details><div class="up-alm">${mos.map((mo) => html`<details class="up-mo m${mo.i}" name="up-month"${mo.i === openM ? html` open` : none}><summary>${mo.mname.slice(0, 3)}${ups.some((x) => x.rk.startsWith(mo.ym)) || fls.some((x) => x.fk.startsWith(mo.ym)) ? html` <i>✦</i>` : none}<b class="up-mbar">${mo.arr.some((x) => x.sc === 'f') ? html`<em class="f"></em>` : none}${mo.arr.some((x) => x.sc === 'w') ? html`<em class="w"></em>` : none}</b></summary></details>`)}</div></div>`;
  const grids = mos.map((mo) => html`<div class="up-grid g${mo.i}"><div class="up-mt">${mo.lab}</div><div class="up-wk"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div><div class="up-days">${Array.from({ length: mo.lead }, () => html`<span class="up-d up-blank"></span>`)}${Array.from({ length: mo.dim }, (_, j) => {
    const d = j + 1; const k = `${mo.ym}-${String(d).padStart(2, '0')}`;
    const r = ups.filter((x) => x.rk === k), f = fls.filter((x) => x.fk === k);
    if (!r.length && !f.length) return html`<span class="up-d${k === tdy ? ' today' : ''}">${d}</span>`;
    const dt = parse(k);
    return html`<details class="up-d up-ev${k === tdy ? ' today' : ''}${r.length ? ' rel' : ''}${f.length ? ' fl' : ''}" name="up-pop"><summary>${d}${r.length ? html`<span class="up-th">${hasPic(r[0].c) ? img(r[0].c) : none}</span>` : none}${f.some((x) => x.sc === 'f') ? html`<i class="up-dt"></i>` : none}${f.some((x) => x.sc === 'w') ? html`<i class="up-dt w"></i>` : none}</summary><div class="up-pop"><div class="up-pop-h">${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dt.getDay()]} ${ord(d)} ${mo.lab}<small>click outside to close</small></div>${r.map((x) => html`<div class="up-pb"><div class="up-pc">${hasPic(x.c) ? img(x.c) : html`<span class="up-nocv">✦</span>`}</div><div class="up-pi"><span class="up-ptag rel">Release day</span>${x.ph}${x.pt}${x.pbot}</div></div>`)}${f.map((x) => html`<div class="up-pb"><div class="up-pc ${x.sc}">${hasPic(x.fc) ? img(x.fc) : html`<span class="up-nocv">✦</span>`}</div><div class="up-pi"><span class="up-ptag ${x.sc}">${x.s} sale${x.ft ? ` · ${x.ft}` : ''}${x.prs ? ` · ${x.prs}` : ''}</span>${x.bk.ph}<span class="up-pline">${x.b ? `✓ Bought${x.del ? ` · ships ${x.del}` : ''}` : k < tdy ? 'Missed' : ''}</span>${x.tyh}${x.bk.pt}${x.bk.pbot}<a href="#" class="up-edit" data-act="${x.act}">Edit this sale ✎</a></div></div>`)}</div></details>`;
  })}</div>${mo.arr.length || mo.got.length ? html`<div class="up-arr">${mo.arr.length ? html`<span class="up-lb">Could arrive this month</span>${mo.arr.map((x) => html`<div class="up-arow">${x.rc}<span class="up-rn">${x.bk.ln}<span class="up-shop ${x.sc}">${x.s}</span><small>${x.del}</small></span><button type="button" class="up-here" data-act="${arrAct(x)}">✓ It’s here</button></div>`)}` : none}${mo.got.length ? html`<span class="up-lb">Arrived</span>${mo.got.map((x) => html`<div class="up-arow got">${x.rc}<span class="up-rn">${x.bk.ln}<span class="up-shop ${x.sc}">${x.s}</span><small>came ${fmt.dMMM(x.got)}</small></span><span class="up-st sb">✓ Here</span></div>`)}` : none}</div>` : none}</div>`);

  const coming = fls.filter((x) => x.fk >= tdy && !x.b);
  const preb = fls.filter((x) => x.fk >= tdy && x.b);
  // the stall only keeps sales still to come, and ones you bought this month
  const past = fls.filter((x) => x.fk < tdy && x.b && x.fk.slice(0, 7) === tdy.slice(0, 7)).reverse();
  const days = (k) => Math.round((parse(k).getTime() - tms) / dayMs);

  // the parade: soonest release or sale, then the next four
  const par = [...fut.map((x) => ({ k: x.rk, key: `${x.rk}|r|${x.p}`, f: false, e: null, bk: x })), ...fls.filter((x) => x.fk >= tdy).map((e) => ({ k: e.fk, key: `${e.fk}|${e.sc}|${e.bk.p}`, f: true, e, bk: e.bk }))].sort(by((p) => p.key));
  const coverOf = (p) => (p.f ? p.e.fc : p.bk.c);
  const parade = par.length ? (() => {
    const sp = par[0]; const spd = days(sp.k);
    return html`<div class="up-spot"><div class="up-sc${sp.f ? ' ' + sp.e.sc : ''}"><span class="up-scv">${sp.f ? html`<span class="up-flag ${sp.e.sc}">${sp.e.s}</span>` : none}${hasPic(coverOf(sp)) ? img(coverOf(sp), html`class="up-cv"`) : html`<span class="up-cv up-nocv">✦</span>`}</span><span class="up-si"><span class="up-lb">Soonest · ${sp.f ? 'sale opens' : 'out'}${spd === 0 ? ' today' : ' in'}</span>${spd === 0 ? none : html`<span class="up-big">${spd}${spd === 1 ? ' day' : ' days'}</span>`}<span class="up-stt">${sp.bk.ln}</span><span class="up-pa">${sp.bk.an} · ${fmt.dMMM(sp.k)}${sp.f && sp.e.ft ? ` · ${sp.e.ft}` : ''}</span>${sp.f ? sp.e.tyh : none}${sp.f && sp.e.prs ? html`<span class="up-ty up-pt">${sp.e.prs}</span>` : none}<span class="up-pills">${sp.bk.spp}</span>${sp.f ? html`<a href="#" class="up-edit" data-act="${sp.e.act}">Edit this sale ✎</a>` : none}</span></div><div class="up-queue"><span class="up-lb">Then</span>${par.slice(1, 5).map((q) => html`<div class="up-qr${q.f ? ' ' + q.e.sc : ''}"${q.f ? html` data-act="${q.e.act}"` : none}><span class="up-rc">${hasPic(coverOf(q)) ? img(coverOf(q)) : none}</span><span class="up-rn">${q.bk.ln}<small>${q.f ? q.e.s : 'Release'} · ${fmt.dMMM(q.k)}${q.f && q.e.prs ? ` · ${q.e.prs}` : ''}</small></span><span class="up-qd">${days(q.k)}d</span></div>`)}${par.length < 2 ? html`<span class="up-soft">Nothing else on the way yet</span>` : none}</div></div>`;
  })() : html`<div class="up-spot up-none"><span class="up-soft">Nothing on the horizon yet ✦</span></div>`;

  const nx = coming[0];
  const nextHtml = nx ? (() => { const nxd = days(nx.fk); return html`<div class="up-next">${hasPic(nx.fc) ? img(nx.fc, html`class="up-ncv ${nx.sc}"`) : none}<span class="up-lb">Next sale opens ${nxd <= 0 ? 'today' : 'in'}</span>${nxd <= 0 ? none : html`<span class="up-big">${nxd}${nxd === 1 ? ' day' : ' days'}</span>`}<span class="up-nn">${nx.bk.ln}</span>${nx.wsh}${nx.tyh}<span class="up-nmeta"><span>${fmt.dMMM(nx.fk)}${nx.ft ? ` · ${nx.ft}` : ''}</span>${nx.prs ? html`<span class="pr">${nx.prs}</span>` : none}${nx.bk.age ? html`<span>${nx.bk.age}</span>` : none}</span><a href="#" class="up-edit" data-act="${nx.act}">Edit this sale ✎</a></div>`; })() : html`<div class="up-next up-none"><span class="up-soft">No sales on the way yet ✦</span></div>`;
  const rowsHtml = [...coming.slice(1).map((x) => ({ x, m: '', st: html`<span class="up-st sc">${fmt.dMMM(x.fk)}</span>` })), ...preb.map((x) => ({ x, m: '', st: gotSt(x) })), ...past.map((x) => ({ x, m: x.b ? '' : ' missed', st: x.b ? gotSt(x) : html`<span class="up-st sx">Missed</span>` }))]
    .map((r, i) => html`<div class="up-row${r.m}${i >= 4 ? ' up-hid' : ''}" data-act="${r.x.act}">${r.x.rc}<span class="up-rn">${r.x.bk.ln}${r.x.wsh}${r.x.tyh}</span>${r.x.prs ? html`<span class="up-price ${r.x.sc}">${r.x.prs}</span>` : none}${r.st}</div>`);

  const m0 = fls.filter((e) => e.fk.startsWith(todayISO().slice(0, 7))).map((e) => ({ p: e.b ? e.pd : e.pr, st: e.b ? 'paid' : e.fk < tdy ? 'missed' : 'come' }));
  const toCome = m0.reduce((a, x) => a + x.p, 0), nMiss = m0.filter((x) => x.st === 'missed').length, spent = m0.filter((x) => x.st === 'paid').reduce((a, x) => a + x.p, 0);
  const purse = toCome > 0 || spent > 0 ? html`<div class="up-purse"><span><b>${money(toCome)}</b><small>sales this month</small></span><span class="bt"><b>${money(spent)}</b><small>bought</small></span>${nMiss > 0 ? html`<span class="ms"><b>${nMiss}</b><small>missed</small></span>` : none}</div>` : none;

  const purseSec = html`<div class="up-ct">The purse</div><div class="up-pz">${mos.map((mo) => {
    const sel = (f) => mo.ln.filter(f); const tot = (l) => l.reduce((a, x) => a + x.p, 0);
    const live = (x) => x.st === 'paid' || x.st === 'come';
    const S = sel((x) => live(x) && x.k === ''), G = sel((x) => live(x) && x.k === 'general'), Q = sel((x) => live(x) && x.k === 'sub sequel');
    const paid = sel((x) => x.st === 'paid');
    // "2 books · 1 set": a series sold as a set counts as a set, not a book
    const counted = (L2, noun) => { const ns = L2.filter((x) => x.set).length, nb = L2.length - ns; const w = (n, s) => `${n} ${n === 1 ? s : s + (/(x|s|ch|sh)$/.test(s) ? 'es' : 's')}`; return [nb ? w(nb, noun) : '', ns ? w(ns, 'set') : ''].filter(Boolean).join(' · '); };
    const cat = (cls, name, L2, noun) => html`<div class="up-cat ${cls}"><small>${name}</small><b>${L2.length ? money(tot(L2)) : '—'}</b><i>${L2.length ? `${money(tot(L2.filter((x) => x.st === 'paid')))} spent · ${counted(L2, noun)}` : 'none this month'}</i></div>`;
    const boxes = sel((x) => x.k === '');
    return html`<div class="up-pm g${mo.i}"><div class="up-pcard"><div class="up-plb">✦ ${mo.mname} purse ✦</div><div class="up-pbig"><span><b>${money(tot(sel(live)))}</b><small>estimate</small></span><span class="sp"><b>${money(tot(paid))}</b><small>spent</small></span></div><div class="up-cats">${cat('s', 'Subscriptions', S, 'box')}${cat('g', 'General', G, 'book')}${cat('q', 'Sub sequels', Q, 'book')}</div>${paid.length ? html`<details class="up-bdp"><summary>✦ Breakdown</summary><div class="up-pop"><div class="up-pop-h">${mo.lab} · spent<small>click outside to close</small></div><div class="up-bdl"><div class="up-th2">Paid</div>${paid.map((x) => html`<div class="up-tr ${x.st}"><span><em>${ord(x.d)}</em>${x.t}${x.k ? html` <small>${x.k}</small>` : none}</span><b>${money(x.p)}</b></div>`)}<div class="up-bdt"><span>Total</span><b>${money(tot(paid))}</b></div></div></div></details>` : none}</div><div class="up-pcard up-scard"><div class="up-plb">✦ Subscriptions ✦</div>${boxes.length ? html`${boxes.map((x) => { const k = skips.find((s) => s.box === x.bx) || { n: 4, left: 4, reset: '' }; return html`<div class="up-srow2" data-act="skip-box:${enc(x.bx)}:${mo.ym}" data-hint="${k.left} of ${k.n} skips left${k.reset ? ` · they come back in ${k.reset}` : ''} · tap to skip or unskip this month"><span>${x.bx} <em class="${x.st}">${ord(x.d)} · ${x.st === 'paid' ? 'paid' : x.st === 'skip' ? 'skipped' : 'due'}</em></span><span class="up-dots">${Array.from({ length: k.n }, (_, j) => (j < k.n - k.left ? html`<i class="u"></i>` : html`<i></i>`))}</span></div>`; })}<div class="up-skey">○ skip left · ● skip used</div>` : html`<span class="up-soft">No boxes listed for this month</span>`}</div></div>`;
  })}</div>`;

  // by author: every upcoming book as a same-size tile (favourites first), filtered by the pills
  const readAus = uniq(books().map(R).filter((x) => x.st === 'finished').flatMap((x) => x.aus));
  const kindOf = (a) => (authorInfo(a).fave ? 'fv' : authorInfo(a).readBefore || readAus.includes(a) ? 'rb' : 'nw');
  const kindB = (x) => (x.a.some((a) => kindOf(a) === 'fv') ? 'fv' : x.a.some((a) => kindOf(a) === 'rb') ? 'rb' : 'nw');
  const tilesAll = fut.slice().sort(by((x) => `${({ fv: 0, rb: 1, nw: 2 })[kindB(x)]}|${x.an}|${x.rk}`));
  const auKinds = ['fv', 'rb', 'nw'].filter((k) => tilesAll.some((x) => kindB(x) === k));
  const auF = auKinds.length > 1 && auKinds.includes(search.upAu) ? search.upAu : '';
  const tilesShown = auF ? tilesAll.filter((x) => kindB(x) === auF) : tilesAll;
  const auPill = (k, t) => { const n = k ? tilesAll.filter((x) => kindB(x) === k).length : tilesAll.length; return n || !k ? html`<button type="button" class="${auF === k ? 'on' : ''}" data-act="up-au:${k || 'all'}" aria-pressed="${auF === k ? 'true' : 'false'}">${t} <i>${n}</i></button>` : none; };
  const authorsSec = tilesAll.length ? html`<div class="up-ct up-auh">By author</div>${auKinds.length > 1 ? html`<div class="up-tpills">${auPill('', 'All')}${auPill('fv', '♡ Favourites')}${auPill('rb', '☾ Read before')}${auPill('nw', '✦ New to you')}</div>` : none}<div class="up-tiles">${join(tilesShown.map((x) => html`<a class="internal-link up-tile ${kindB(x)}" href="${L.book(x.x.b)}"><span class="up-tcv">${hasPic(x.c) ? img(x.c) : html`<span class="up-nocv">✦</span>`}${kindB(x) === 'fv' ? html`<i class="up-tfav" aria-label="A favourite author">♡</i>` : none}</span><span class="up-tt">${x.n}</span><em>${x.an}</em><small>${fmt.dMMMy(x.rk)}</small></a>`), ' ')}</div>` : none;

  // still on its way: everything bought that hasn't come, from any year; late ones first
  const waiting = eda.filter((x) => x.b && !x.got && !x.came && x.de > 0).sort(by((x) => `${String(x.de).padStart(6, '0')}|${x.bk.n}`));
  const late = waiting.filter((x) => x.de < curMi), nowW = waiting.filter((x) => x.ds <= curMi && x.de >= curMi), later = waiting.filter((x) => x.ds > curMi);
  const nMo = (n) => `${n} ${n === 1 ? 'month' : 'months'}`;
  const lateBy = (x) => { const n = curMi - x.de, y = Math.floor(n / 12), r = n % 12; return y ? `${y === 1 ? 'a year' : `${y} years`}${r ? ` ${r} mo` : ''} late` : `${nMo(n)} late`; };
  const wRow = (x, end, hid) => html`<div class="up-arow${hid ? ' up-hid' : ''}">${x.rc}<span class="up-rn">${x.bk.ln}<span class="up-shop ${x.sc}">${x.s}</span><small>${x.del}</small></span>${end}</div>`;
  let wN = 0; // rows past the 4th start hidden (the page then shows as many as fit beside the tiles)
  const wParts = (lab, L2, end) => (L2.length ? [{ h: lab, hid: wN >= 4 }, ...L2.map((x) => ({ r: wRow(x, end(x), wN++ >= 4) }))] : []);
  const here = (x) => html`<button type="button" class="up-here" data-act="${arrAct(x)}">✓ It’s here</button>`;
  const parts = [...wParts('Late · its window has passed', late, (x) => html`<span class="up-late">${lateBy(x)}</span>${here(x)}`), ...wParts('Could come now', nowW, here), ...wParts('Later', later, (x) => html`<span class="up-st sb">in ${nMo(x.ds - curMi)}</span>`)];
  const showW = (L2) => L2.map((q) => (q.h ? html`<span class="up-lb${q.hid ? ' up-hid' : ''}">${q.h}</span>` : q.r));
  const wayCard = waiting.length ? html`<div class="up-stall up-way" id="up-way"><div class="up-ct">Still on its way · ${waiting.length}</div><div class="up-arr up-fold" data-show="4">${showW(parts)}${waiting.length > 4 ? html`<button type="button" class="up-more">✦ Show all ${waiting.length} books</button>` : none}</div></div>` : none;

  const page = html`<div class="up"><div class="up-ttl">The horizon</div><div class="up-moons">☾ ✦ ☽</div><div class="up-sub"><b>${fut.length}</b> ${fut.length === 1 ? 'book' : 'books'} on the horizon · <b>${coming.length}</b> ${hasWS ? 'edition' : 'Fairyloot'} ${coming.length === 1 ? 'sale' : 'sales'} coming</div>${parade}<div class="up-mid"><div class="up-right"><div class="up-stall"><div class="up-ct">${hasWS ? 'The edition stall' : 'The Fairyloot stall'}</div>${purse}${nextHtml}<div class="up-fold" data-show="4">${rowsHtml}${rowsHtml.length > 4 ? html`<button type="button" class="up-more">✦ Show all ${rowsHtml.length} sales</button>` : none}</div></div>${wayCard}</div><div class="up-left"><div class="up-cal">${picker}${grids}<div class="up-key"><span><i class="rel"></i> Release</span><span><i></i> Fairyloot sale</span>${hasWS ? html`<span><i class="w"></i> Waterstones sale</span>` : none}<span>click a day for details</span></div></div>${purseSec}${authorsSec}</div></div></div>`;

  return note({
    cls: 'up-page',
    actions: [['Add an upcoming book', 'add-upcoming'], ['Add a special edition sale', 'add-sale'], ['Subscription boxes', 'edit-subs']],
    blocks: [B.list([page])],
  });
}
