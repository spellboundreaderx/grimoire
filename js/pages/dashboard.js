// The dashboard (cssclasses: witch-dash): the same eight queries as your Dashboard note.
import { html, join, none, img, hasPic } from '../html.js?v=202612011845';
import { note, B, L } from '../note.js?v=202612011845';
import { lib, state } from '../store.js?v=202612011845';
import { search } from '../uistate.js?v=202612011845';
import { newYearGoal } from '../forms.js?v=202612011845';
import { R, books, allLogs, todayISO, iso, parse, dayMs, fmt, MONTHS, MON, WD, wdIdx, dayOfYear, daysInYear, hmShort, uniq, sum, lc, roman, by } from '../rows.js?v=202612011845';
import { tipLines, isListen } from '../rows.js?v=202612011845';
import { ribs, bpop, stars, flames, aLink, authorFave, md, auLinks as auL, fillPct } from '../parts.js?v=202612011845';

export const INDEX = [
  ['Bookshelf', '#/shelf'], ['Bindings', '#/bindings'], ['Manhwa', '#/manhwa'], ['Upcoming', '#/upcoming'],
  ['Authors', '#/authors'], ['Favorites', '#/faves'], ['TBR', '#/tbr'], ['Trash', '#/trash'], ['Genres', '#/genres'],
  ['Tropes', '#/tropes'], ['Year', '#/archive'], ['Series', '#/series'], ['Crowning', '#/crowning'], ['Hearts', '#/hearts'], ['Quotes', '#/quotes'],
];

let bellShut = false;   // "I'm ready" closes the bell until the app is opened again
export const shutBell = () => { bellShut = true; };

export function dashboard() {
  const now = new Date();
  const yr = String(now.getFullYear());
  const tdy = todayISO();
  return { after: () => askGoal(yr), html: note({
    cls: 'witch-dash',
    actions: [['Set this year\'s goal', 'goal'], ['Homepage quotes…', 'home-quotes']],
    home: false,
    blocks: [bell(tdy), outNow(tdy), B.table([' '], [[dash(yr, now)]]), oracle(now), rhythm(yr, now, tdy), moon(yr, tdy), openGrimoires(tdy), theShelf(yr), prophecy(yr, now, tdy)],
  }) };
}

// a new year with no goal set yet: ask for one, once (only after your library has loaded, so a goal set on another
// device isn't missed)
let goalPrompted = false;
function askGoal(yr) {
  const s = lib().settings || {};
  if (goalPrompted || !['ready', 'saved', 'pending', 'saving'].includes(state.status)) return;
  if (s.goals && s.goals[yr] !== undefined) return;
  if (s.goalAsked === yr) return;
  goalPrompted = true;
  const py = String(Number(yr) - 1);
  setTimeout(() => { if (location.hash.replace(/^#\/?/, '') === '') newYearGoal(yr, yearReads(py).reads.length, Number(s.goals?.[py]) || 0); }, 500);
}

// ---------------------------------------------------------------- 1. the sale bell
export function bellSales(win, tdy) {
  const nowMs = Date.now();
  const out = [];
  for (const b of books()) {
    const x = R(b);
    for (const e of b.editions || []) {
      if (e.bought || !e.sale) continue;
      const [k, t = ''] = String(e.sale).split('T');
      const hm = t.slice(0, 5);
      const ms = new Date(`${k}T${hm || '23:59'}`).getTime();
      const dd = Math.round((parse(k) - parse(tdy)) / dayMs);
      if (ms > nowMs && dd <= win) out.push({ x, e, k, hm, ms, dd, sc: e.shop === 'Waterstones' ? 'w' : 'f' });
    }
  }
  // series sold as a set ring the bell too; they link to the series (or the horizon if none of its books are in yet)
  for (const st of lib().sets || []) {
    if (st.bought || !st.sale) continue;
    const [k, t = ''] = String(st.sale).split('T');
    const hm = t.slice(0, 5);
    const ms = new Date(`${k}T${hm || '23:59'}`).getTime();
    const dd = Math.round((parse(k) - parse(tdy)) / dayMs);
    const nm = st.name || 'Series set';
    const href = books().some((b) => R(b).se === nm) ? L.series(nm) : '#/upcoming';
    const x = { name: nm, aus: st.author ? [st.author] : [], cover: st.cover, href };
    if (ms > nowMs && dd <= win) out.push({ x, e: { ...st, type: 'set' }, k, hm, ms, dd, sc: st.shop === 'Waterstones' ? 'w' : 'f' });
  }
  return out.sort((a, b) => a.ms - b.ms);
}
// books you were waiting for that have come out: start reading, add to TBR, or hide for a week (only shows when there's one)
function outNow(tdy) {
  const out = books().filter((b) => b.status === 'upcoming' && /^\d{4}-\d{2}-\d{2}/.test(b.release || '') && b.release.slice(0, 10) <= tdy && !((b.outSnooze || '') > tdy))
    .sort((a, b) => b.release.localeCompare(a.release));
  if (!out.length) return none;
  return B.div(html`<div class="wd-out"><div class="wd-out-h">✦ Out now ✦</div>${out.slice(0, 4).map((b) => html`<div class="wd-out-r"><a class="internal-link wd-out-c" href="${L.book(b)}">${hasPic(b.cover) ? img(b.cover, html`alt=""`) : html`<i>✦</i>`}</a><div class="wd-out-t">${aLink(L.book(b), b.title || 'Untitled')}<small>came out ${fmt.dMMM(b.release.slice(0, 10))} · you were waiting for it</small><span class="wd-out-b"><button type="button" class="on" data-act="out-read:${b.id}">Start reading</button><button type="button" data-act="out-tbr:${b.id}">Add to TBR</button><button type="button" data-act="out-later:${b.id}">Not yet</button></span></div></div>`)}</div>`);
}

function bell(tdy) {
  const win = Number(lib().settings.bellDays) || 5;
  const list = bellShut ? [] : bellSales(win, tdy);
  const n = list.length;
  const items = list.map(({ x, e, k, hm, dd, sc }) => {
    const fav = x.aus.some(authorFave);
    const cv = e.cover || x.cover;
    const ty = lc(e.type);
    return html`<div class="wd-bell-bk"><a class="internal-link wd-bell-cv" href="${x.href || L.book(x.b)}">${hasPic(cv) ? img(cv) : html`<i class="wd-bell-nocv">✦</i>`}${fav ? html`<span class="wd-seal">♡</span>` : none}</a><div class="wd-bell-in"><a class="internal-link wd-bell-t" href="${x.href || L.book(x.b)}">${x.name}</a><div class="wd-bell-au">${auL(x.aus)}${fav ? html` <i>♡</i>` : none}</div><span class="wd-bell-chip ${sc}">${e.shop || 'Fairyloot'}${ty === 'set' ? ' · Series set' : ty.includes('sequel') ? ' · Sub sequel' : ty.includes('general') ? ' · General sale' : ''}</span></div><div class="wd-bell-cd"><b>${dd <= 0 ? '✦' : dd}</b><small>${dd <= 0 ? 'today' : dd === 1 ? 'day' : 'days'}</small><span>${fmt.cccdLLL(k).replace(/^(\w+) (\d+) (\w+)$/, '$1 $2 $3')}${hm ? ` · ${hm}` : ''}</span></div></div>`;
  });
  const h = html`<div class="wd-bellw">${n === 0 ? none : html`<div class="wd-bell"><details class="wd-bell-x"><summary></summary></details><div class="wd-bell-card"><div class="wd-bell-ico">☾</div><div class="wd-ct">The sale bell tolls</div><div class="wd-bell-sub">${n}${n === 1 ? ' sale opens' : ' sales open'} in the next ${win} days</div><div class="wd-bell-list">${items}</div><span class="wd-refresh wd-bell-ok" data-act="bell-ok" role="button" tabindex="0">I'm ready ☾</span></div></div>`}</div>`;
  return B.list([h]);
}

// ---------------------------------------------------------------- 2. title, index, elixir, arcana
export function yearReads(yr) {
  const xs = books().map(R).filter((x) => x.st !== 'trash');
  const ey = (x) => (x.dE || x.dS || '').slice(0, 4);
  // every read-through finished this year counts (a book read twice counts twice, like the Archive);
  // the last read of a book you then DNF'd doesn't. `read` is each of those books once, for the shelf
  const reads = [];
  for (const x of xs) x.rgs.forEach((g, i) => { if (g.e && g.e.startsWith(yr) && !(x.st === 'dnf' && i === x.rgs.length - 1)) reads.push({ x, g, first: x.rgs.findIndex((h) => h.e) === i }); });
  const lastEnd = new Map();
  for (const r of reads) if (!lastEnd.has(r.x) || r.g.e > lastEnd.get(r.x)) lastEnd.set(r.x, r.g.e);
  return {
    reads, lastEnd,
    read: [...lastEnd.keys()],
    dnf: xs.filter((x) => x.st === 'dnf' && ey(x) === yr),
  };
}
function dash(yr, now) {
  const { reads, read, dnf } = yearReads(yr);
  const nRead = reads.length, nFave = read.filter((x) => x.fv).length, nDnf = dnf.length;
  // re-reads: reads this year that weren't the book's first finished read (and how many of those are faves)
  const reread = reads.filter((r) => !r.first);
  const nRe = reread.length, nReFave = reread.filter((r) => r.x.fv).length;
  const logs = allLogs((l) => l.date.startsWith(yr));
  const pages = sum(logs.map((l) => l.pages)), mins = sum(logs.map((l) => l.mins));
  const hrs = Math.floor(mins / 60), mm = mins - hrs * 60;
  // audiobooks: only shown in a year you actually listened
  const lmins = sum(logs.filter((l) => l.lis).map((l) => l.mins));
  const nAud = read.filter((x) => x.aud).length;
  const hmL = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
  const goal = Number(lib().settings.goals?.[yr]) || 0;
  const dayNo = dayOfYear(now), yrDays = daysInYear(now.getFullYear());
  const daysLeft = yrDays - dayNo;
  const pct = goal > 0 ? Math.min(100, Math.round((nRead / goal) * 100)) : 0;
  const behind = goal > 0 ? Math.max(0, Math.round((goal * dayNo) / yrDays) - nRead) : 0;
  const remaining = goal - nRead;
  // what it takes from here (today still counts): a week's worth, or a day's once there are under two weeks left
  // (41 books in the last 5 days is "9 a day", where "a week" gave a meaningless 72)
  const daysToGo = daysLeft + 1;
  const perWeek = remaining > 0 ? Math.ceil((remaining / Math.max(1, daysToGo)) * 7) : 0;
  const perDay = remaining > 0 ? Math.ceil(remaining / Math.max(1, daysToGo)) : 0;
  const bk = (n) => (n === 1 ? 'book' : 'books');
  const pace = Math.round((nRead / Math.max(1, dayNo)) * yrDays);
  const need = daysToGo < 14 ? perDay : perWeek;
  const tip = html`${remaining > 0 ? html`You need to read <b>${need}</b> ${bk(need)} per ${daysToGo < 14 ? 'day' : 'week'} to reach your goal.<br>` : html`Goal reached - every extra book is a bonus spell.<br>`}At this pace you will finish the year with <b>${pace}</b> ${bk(pace)}.`;
  const title = lib().settings.title || 'The reading grimoire';
  const stat = (g, v, l, tip) => html`<div class="wd-stat${tip ? ' wd-stip' : ''}"${tip ? html` tabindex="0"` : none}><span class="wd-glyph">${g}</span><span class="wd-val">${v}</span><span class="wd-lbl">${l}</span>${tip ? html`<span class="wd-tipbox wd-tipwide">${tip}</span>` : none}</div>`;
  const listen = lmins > 0 || nAud > 0 ? html`${stat('∿', hmL(lmins), 'Listened')}${stat('♫', nAud, nAud === 1 ? 'Audiobook' : 'Audiobooks')}` : none;
  return html`<div class="wd-dash"><div class="wd-title"><span>✦ ${title} ✦</span><div class="wd-moons">○ ◐ ● ◑ ○</div></div><div class="wd-card wd-nav"><div class="wd-ct">The index</div>${INDEX.map(([t, h]) => aLink(h, t))}</div><div class="wd-card wd-elixir"><div class="wd-ct">The elixir</div><div class="wd-year">${yr}</div><div class="wd-vial" data-s="--p:${pct}"><div class="wd-cork"></div><div class="wd-neck"></div><div class="wd-flask"><div class="wd-liquid"></div><span class="wd-pct">${pct}%</span></div></div><div class="wd-goal"><b>${nRead}</b> of <b>${goal}</b> books</div>${goal > 0 && remaining > 0 ? html`<div class="wd-left"><b>${remaining}</b> ${remaining === 1 ? 'book' : 'books'} left to read</div>` : none}${behind > 0 ? html`<div class="wd-behind">⚠ You are <b>${behind}</b> ${behind === 1 ? 'book' : 'books'} behind schedule<span class="wd-tipbox">${tip}</span></div>` : html`<div class="wd-ontrack">✦ You are on schedule<span class="wd-tipbox">${tip}</span></div>`}</div><div class="wd-card wd-stats"><div class="wd-ct">The arcana of the year</div><div class="wd-grid">${stat('✦', nRead, 'Books read', nRead ? `${nRe} ${nRe === 1 ? 'was a re-read' : 'were re-reads'} of books read in previous years` : '')}${stat('♡', nFave, 'Faves', nRead ? `${nReFave} ${nReFave === 1 ? 'was a fave' : 'were faves'} from previous years` : '')}${stat('✘', nDnf, 'DNF')}${stat('☾', daysLeft, 'Days left')}${stat('❖', pages, 'Pages')}${stat('⧖', `${hrs}h ${mm}m`, 'Time')}${listen}</div></div></div>`;
}

// ---------------------------------------------------------------- 3. the oracle
export function oracleQuotes() {
  const all = lib().quotes.filter((q) => q.text);
  return all.filter((q) => q.oracle);
}
function oracle(now) {
  // a fresh shuffle each time you come to the homepage (it holds still while you're on it), never opening on the
  // quote you saw first last time
  const qs0 = oracleQuotes().map((q, i) => ({ q, i: i + 1 }));
  if (search.oracleSeed == null) search.oracleSeed = Math.floor(Math.random() * 2 ** 31);
  let r = search.oracleSeed || 1; const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647);
  const deck = qs0.map((o) => ({ ...o, k: rnd() })).sort((a, b) => a.k - b.k);
  if (search.oracleRot == null) {
    let last = ''; try { last = localStorage.getItem('grimoire.oracleFirst') || ''; } catch { /* storage off */ }
    search.oracleRot = deck.length > 1 && !!deck[0].q.id && deck[0].q.id === last;
    const first = search.oracleRot ? deck[1] : deck[0];
    try { localStorage.setItem('grimoire.oracleFirst', first?.q.id || ''); } catch { /* storage off */ }
  }
  if (search.oracleRot) deck.push(deck.shift());
  const cards = deck.map(({ q }, n) => {
    const b = q.bookId ? books().find((x) => x.id === q.bookId) : null;
    const bookName = b ? b.title : q.book || '';
    const who = q.author || (b ? (b.authors || [])[0] : '') || '';
    const parts = String(q.text).split(/\n\s*\n|\/\//).map((s) => s.trim()).filter(Boolean);
    return html`<details class="wd-dq" name="wd-oracle"${n === 0 ? html` open` : none}><summary class="wd-refresh">↻ Draw another card</summary><div class="wd-qtext">${parts.map((p) => html`<span class="wd-qp">${md(p)}</span>`)}</div><div class="wd-qmeta">— ${who ? auL([who]) : none}${bookName ? html` · ${b ? html`<a class="wd-qlink internal-link" href="${L.book(b)}">${bookName}</a>` : bookName}` : none}</div></details>`;
  });
  return B.list([html`<div class="wd-oracle-js wd-deck"><div class="wd-aur" aria-hidden="true"><i></i><i></i><i></i></div><div class="wd-ct">The oracle speaks</div>${cards.length ? cards : html`<div class="wd-qtext"><span class="wd-qp">Add quotes to Homepage Quotes ✦</span></div>`}</div>`]);
}

// ---------------------------------------------------------------- shared: the year's reading days
export function readingDays(yr) {
  const logs = allLogs((l) => l.date.startsWith(yr) && (l.pages > 0 || isListen(l)));
  const map = new Map();
  for (const l of logs) {
    const d = l.date.slice(0, 10);
    if (!map.has(d)) map.set(d, { day: d, es: [], dp: 0, dm: 0 });
    const r = map.get(d); r.es.push(l); r.dp += l.pages; r.dm += l.mins;
  }
  return [...map.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
}
const bookOf = (e) => e.name || 'A book lost to the mists';

// ---------------------------------------------------------------- 4. the rhythm
function rhythm(yr, now, tdy) {
  const DY = readingDays(yr);
  const dayNo = dayOfYear(now);
  const nDays = DY.length;
  const stat = (g, v, l, tip, small) => html`<div class="wd-stat${tip ? ' wd-tip' : ''}"${tip ? html` data-tip="${tip}"` : none}><span class="wd-glyph">${g}</span><span class="wd-val"${small ? html` data-s="font-size:.95em"` : none}>${v}</span><span class="wd-lbl">${l}</span></div>`;
  if (!nDays) {
    return B.table([' '], [[html`<div class="wd-card wd-reading"><div class="wd-ct">The rhythm</div><div class="wd-sub"></div><div class="wd-grid wd-g4">${stat('✦', 0, 'Current streak', 'Nothing logged yet this year')}${stat('✷', '—', 'Last read', 'Nothing logged yet this year', 1)}${stat('☾', 0, 'Longest streak', '—')}${stat('❖', 0, 'Days read', `Out of ${dayNo} days so far`)}${stat('✧', 0, 'Average Pages a day', '—')}${stat('⧖', '0m', 'Average Time a day', '—')}${stat('☽', '—', 'Best month', '—')}${stat('✶', '0m', 'Marathon day', '—')}${stat('✺', 0, 'Most pages in a day', '—')}</div></div>`]]);
  }
  // streaks: runs of consecutive days
  const runs = []; let run = [DY[0].day];
  for (let i = 1; i < DY.length; i++) {
    if (Math.round((parse(DY[i].day) - parse(DY[i - 1].day)) / dayMs) === 1) run.push(DY[i].day); else { runs.push(run); run = [DY[i].day]; }
  }
  runs.push(run);
  const lng = Math.max(...runs.map((r) => r.length));
  const lr = runs.find((r) => r.length === lng);
  const lrA = lr[0], lrB = lr[lr.length - 1];
  const last = DY[nDays - 1]; const lastDay = last.day;
  const yIso = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const cur = lastDay === tdy || lastDay === yIso ? runs[runs.length - 1].length : 0;
  const ago = dayNo - dayOfYear(parse(lastDay));
  const agoT = ago === 0 ? 'today' : ago === 1 ? 'yesterday' : `${ago} days ago`;
  const agoC = ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : `${ago} days ago`;
  const lastB = bookOf(last.es[0]);
  const lb = uniq(last.es.map(bookOf));
  const lastTip = lb.map((n) => { const es = last.es.filter((e) => bookOf(e) === n); const m = sum(es.map((e) => e.mins)); return `${fmt.dMMM(lastDay)} ✦ ${n}\n${m > 0 ? hmShort(m) + ' ✦ ' : ''}${sum(es.map((e) => e.pages)) || !es.some((e) => e.lis) ? `${sum(es.map((e) => e.pages))} pages` : '∿ listened'}`; }).join('\n');
  const tp = sum(DY.map((r) => r.dp)), tm = sum(DY.map((r) => r.dm));
  const avgPg = Math.round(tp / nDays), avgT = hmShort(Math.round(tm / nDays));
  const ms = MONTHS.map((_, m) => { const P = DY.filter((r) => Number(r.day.slice(5, 7)) === m + 1); return { m, n: P.length, t: sum(P.map((r) => r.dm)) }; });
  const bmMin = Math.max(...ms.map((s) => s.t)); const bm = ms.find((s) => s.t === bmMin);
  const mxm = Math.max(...DY.map((r) => r.dm)); const MX = DY.find((r) => r.dm === mxm);
  const mmB = bookOf(MX.es.reduce((a, e) => (e.mins > a.mins ? e : a), MX.es[0]));
  const mxp = Math.max(...DY.map((r) => r.dp)); const MP = DY.find((r) => r.dp === mxp);
  const mpB = bookOf(MP.es.reduce((a, e) => (e.pages > a.pages ? e : a), MP.es[0]));
  const lrTip0 = lrA === lrB ? fmt.dMMMy(lrA) : `${fmt.dMMM(lrA)} to ${fmt.dMMM(lrB)}`;
  const dayTip = (r) => tipLines(fmt.cccdLLL(r.day), r.dp, r.dm, r.es.map(bookOf));
  const runTip = (days, when) => { const rs = DY.filter((r) => days.includes(r.day)); return tipLines(when, sum(rs.map((r) => r.dp)), sum(rs.map((r) => r.dm)), rs.flatMap((r) => r.es.map(bookOf))); };
  const lrTip = lrTip0;
  const curRun = runs[runs.length - 1];
  const curTip = cur > 0 ? runTip(curRun, curRun.length === 1 ? fmt.cccdLLL(curRun[0]) : `${fmt.dMMM(curRun[0])} to ${fmt.dMMM(curRun[curRun.length - 1])}`) : `Last read ${agoT}\n${dayTip(last)}`;
  const bmDays = DY.filter((r) => Number(r.day.slice(5, 7)) === bm.m + 1);
  const bmRows = DY.filter((r) => Number(r.day.slice(5, 7)) === bm.m + 1);
  const bmTip = tipLines(`${bm.n} ${bm.n === 1 ? 'day' : 'days'} read`, sum(bmRows.map((r) => r.dp)), sum(bmRows.map((r) => r.dm)));
  return B.table([' '], [[html`<div class="wd-card wd-reading"><div class="wd-ct">The rhythm</div><div class="wd-sub"></div><div class="wd-grid wd-g4">${stat('✦', cur, 'Current streak', '')}${stat('✷', agoC, 'Last read', dayTip(last), 1)}${stat('☾', lng, 'Longest streak', lrTip)}${stat('❖', nDays, 'Days read', `Out of ${dayNo} days so far`)}${stat('✧', avgPg, 'Average Pages a day', '')}${stat('⧖', avgT, 'Average Time a day', '')}${stat('☽', MONTHS[bm.m], 'Best month', bmTip)}${stat('✶', hmShort(mxm), 'Marathon day', dayTip(MX))}${stat('✺', mxp, 'Most pages in a day', dayTip(MP))}</div></div>`]]);
}

// ---------------------------------------------------------------- 5. the moon calendar
export function heatCells(yr, tdy, { cell = 'wd-h', blank = 'wd-h wd-hb', fut = ' wd-hf', tip = ' wd-tip', lvlPrefix = 'wd-h' } = {}) {
  const y = Number(yr);
  const first = new Date(y, 0, 1);
  const lead = wdIdx(first);
  const diy = daysInYear(y);
  const weeks = (lead + diy + 6 - ((lead + diy + 6) % 7)) / 7;
  const byDay = new Map(readingDays(yr).map((r) => [r.day, r]));
  const months = MON.map((m, i) => { const o = dayOfYear(new Date(y, i, 1)); return { i, o, n: m, left: Math.round((Math.floor((lead + o - 1) / 7) / weeks) * 1000) / 10 }; });
  const cells = [];
  for (let d = new Date(first); d.getFullYear() === y; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const k = iso(d);
    const lab = fmt.cccdLLL(iso(d));
    const r = byDay.get(k);
    const mins = r ? r.dm : 0;
    const lvl = r ? 1 + Math.min(4, Math.floor(mins / 60)) : 0;
    // Sun 8th November / 55 pages ✦ 1h 8m / the book (a blank line between books)
    const bk = r ? `${lab}\n` + uniq(r.es.map(bookOf)).map((n) => { const es = r.es.filter((e) => bookOf(e) === n); const m = sum(es.map((e) => e.mins)); const pg = sum(es.map((e) => e.pages)); return `${pg} ${pg === 1 ? 'page' : 'pages'}${m ? ` ✦ ${m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`}` : ''}\n${n}`; }).join('\n\n') : `${lab}\nnothing read`;
    cells.push({ k, lvl, tip: bk, fut: k > tdy });
  }
  return { lead, weeks, months, cells, days: byDay.size };
}
function moon(yr, tdy) {
  const { lead, months, cells } = heatCells(yr, tdy);
  const R2 = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const legend = html`<i class="wd-h wd-h0 wd-tip" data-tip="Nothing read"></i><i class="wd-h wd-h1 wd-tip" data-tip="Under 1h"></i><i class="wd-h wd-h2 wd-tip" data-tip="1h to 2h"></i><i class="wd-h wd-h3 wd-tip" data-tip="2h to 3h"></i><i class="wd-h wd-h4 wd-tip" data-tip="3h to 4h"></i><i class="wd-h wd-h5 wd-tip" data-tip="4h or more"></i>`;
  return B.table([''], [[html`<div class="wd-card wd-reading"><div class="wd-ct">The moon calendar</div><div class="wd-sub">${yr}</div><div class="wd-months">${months.map((m) => html`<span data-s="left:${m.left}%"><em>${R2[m.i]} </em><b>${m.n}</b><i>${m.n.slice(0, 1)}</i></span>`)}</div><div class="wd-heat">${Array.from({ length: lead }, () => html`<i class="wd-h wd-hb"></i>`)}${cells.map((c) => html`<i class="wd-h wd-h${c.lvl}${c.fut ? ' wd-hf' : ''} wd-tip" data-tip="${c.tip}"></i>`)}</div><div class="wd-legend">less ${legend} more</div></div>`]]);
}

// ---------------------------------------------------------------- 6. the open grimoires
const CS = 'M8 24 L22 9 L38.6 21 L53.6 7 L70.2 19 L86 6 L104 16';
const STARS = [[8, 24, 1], [22, 9, 17], [38.6, 21, 33], [53.6, 7, 50], [70.2, 19, 67], [86, 6, 83], [104, 16, 100]];
function constellation(pct) {
  return html`<svg class="wd-cs${pct >= 100 ? ' wd-csdone' : ''}" viewBox="0 0 112 30"><path class="wd-cs-dim" d="${CS}"/>${pct > 0 ? html`<path class="wd-cs-glow" pathLength="1" stroke-dasharray="${pct / 100} 1" d="${CS}"/><path class="wd-cs-lit" pathLength="1" stroke-dasharray="${pct / 100} 1" d="${CS}"/>` : none}${STARS.map(([cx, cy, at]) => (pct >= at ? html`<circle class="wd-cs-halo" cx="${cx}" cy="${cy}" r="5.5"/><circle class="wd-cs-on" cx="${cx}" cy="${cy}" r="2.8"/>` : html`<circle class="wd-cs-off" cx="${cx}" cy="${cy}" r="2.8"/>`))}</svg>`;
}
const auLinks = (x) => join(x.aus.map((a) => aLink(L.author(a), a, 'wd-bauth')), ', ');
const ftags = (x) => html`${x.gs.map((g) => aLink(L.genre(g), g, 'g'))}${x.ts.slice(0, 4).map((t) => aLink(L.trope(t), t))}`;
function flipFront(x, name, extra) {
  return html`<div class="wd-ff2"><details class="wd-ftog" name="${name}"><summary></summary></details><div class="wd-frame">${hasPic(x.cover) ? img(x.cover, html`class="wd-cover"`) : html`<div class="wd-cover wd-nocover">✦</div>`}</div><a class="internal-link wd-btitle" href="${L.book(x.b)}"><span class="wd-btx">${x.name}</span></a><div class="wd-auths">${auLinks(x)}</div>${extra}</div>`;
}
function flipBack(x, name, inner) {
  return html`<div class="wd-fb"><details class="wd-fback" name="${name}"><summary></summary></details><span class="wd-fbt"><a class="internal-link" href="${L.book(x.b)}">${x.name}</a></span><span class="wd-fby">${auLinks(x)}</span>${x.se ? html`<span class="wd-fser"><a class="internal-link" href="${L.series(x.se)}">${x.se}${x.sn ? ' #' + x.sn : ''}</a></span>` : none}<span class="wd-frule"></span>${inner}<span class="wd-ftags">${ftags(x)}</span>${bpop(x)}<a class="internal-link wd-fopen" href="${L.book(x.b)}">Open ✦</a></div>`;
}
const homeRibs = (x) => ribs(x, { status: false });
function openGrimoires(tdy) {
  const yNow = tdy.slice(0, 4), yPrev = String(Number(yNow) - 1);
  const wk = (() => { const d = parse(tdy); return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7)); })();
  const xs = books().map(R).filter((x) => x.st === 'reading').sort(by((x) => -x.pct));
  const BK = xs.map((x) => {
    const E = x.log.filter((l) => l.date.startsWith(yNow) || l.date.startsWith(yPrev));
    const last7 = E.filter((e) => e.date >= wk);
    const p7 = sum(last7.map((e) => e.pages)), d7 = uniq(last7.map((e) => e.date)).length;
    const lp = sum(E.filter((e) => Number(e.minutes) > 0).map((e) => e.pages)), lm = sum(E.map((e) => e.minutes));
    return { x, lp, lm, pace: d7 > 0 ? `✦ +${x.tp > 0 ? Math.round((p7 / x.tp) * 100) : 0}% in ${d7}${d7 === 1 ? ' day' : ' days'}` : '', etaMin: lp > 0 && lm > 0 && x.tp > x.cp ? Math.round(((x.tp - x.cp) * lm) / lp) : 0 };
  });
  const n = BK.length, tp = sum(BK.map((r) => r.lp)), tm = sum(BK.map((r) => r.lm));
  const cards = BK.map((r) => {
    const x = r.x;
    const m = r.etaMin > 0 ? r.etaMin : x.tp > x.cp && tp > 0 && tm > 0 ? Math.round(((x.tp - x.cp) * tm) / tp) : 0;
    const eta = x.tp > 0 && x.cp >= x.tp ? '✦ The last page is turned ✦' : m > 0 ? html`<span class="wd-etat">${Math.floor(m / 60) > 0 ? `${Math.floor(m / 60)}h ` : ''}${m - Math.floor(m / 60) * 60}m</span><span class="wd-etal">until the last page</span>` : none;
    const dayN = x.dS ? Math.round((parse(tdy) - parse(x.dS)) / dayMs) + 1 : 0;
    const back = html`${x.tag ? html`<span class="wd-ftl" data-s="--tl-n:${Math.max(20, Math.min(400, x.tag.length))}">${x.tag.replace(/\*\*|__/g, '')}</span>` : none}${x.rt > 0 || x.spc > 0 ? html`${stars(x.rt)}${flames(x.spc)}` : none}${x.dS ? html`<span class="wd-fsm">Started <b>${fmt.dMMM(x.dS)}</b> · day <b>${dayN}</b></span>` : none}${x.tp > x.cp ? html`<span class="wd-fsm"><b>${x.tp - x.cp}</b> ${x.tp - x.cp === 1 ? 'page' : 'pages'} to go</span>` : none}`;
    return html`<div class="wd-book wd-fbook">${homeRibs(x)}<div class="wd-fin">${flipFront(x, 'wd-flip-r', html`${constellation(x.pct)}<div class="wd-ppct">${x.pct}%</div><div class="wd-eta">${eta}</div><div class="wd-pace">${r.pace}</div>`)}${flipBack(x, 'wd-flip-r', back)}</div></div>`;
  });
  return B.table([' '], [[html`<div class="wd-card wd-reading"><div class="wd-ct">The open grimoires</div><div class="wd-sub">${n}${n === 1 ? ' spell' : ' spells'} brewing</div><div class="wd-books">${cards}</div></div>`]]);
}

// ---------------------------------------------------------------- 7. the shelf (read this year)
function theShelf(yr) {
  const Y = yearReads(yr);
  const xs = Y.read.sort(by((x) => Y.lastEnd.get(x), -1));
  const n = Y.reads.length;
  // books read more than once this year still get one card: say so under the count
  const times = new Map(); for (const r of Y.reads) times.set(r.x, (times.get(r.x) || 0) + 1);
  const multi = [...times.values()].filter((t) => t > 1), more = multi.length;
  const howOften = multi.every((t) => t === 2) ? 'twice' : 'more than once';
  const cards = xs.map((x) => html`<div class="wd-book wd-fbook">${homeRibs(x)}<div class="wd-fin">${flipFront(x, 'wd-flip-s', html`<span class="bs-stars wd-fst" data-s="--r:${fillPct(x.rt)}"></span>`)}${flipBack(x, 'wd-flip-s', html`${stars(x.rt)}${flames(x.spc)}<span class="wd-fsm">Finished <b>${fmt.dMMMy(x.dE)}</b></span>`)}</div></div>`);
  return B.table([' '], [[html`<div class="wd-card wd-reading wd-shelf wd-last"><div class="wd-ct">The shelf</div><div class="wd-sub">${n}${n === 1 ? ' book' : ' books'} read in ${yr}${more > 0 ? ` · ${more} ${more === 1 ? 'book' : 'books'} read ${howOften}` : ''}</div><div class="wd-books">${cards}</div></div>`]]);
}

// ---------------------------------------------------------------- 8. the prophecy + next in the stars
function prophecy(yr, now, tdy) {
  const xs = books().map(R);
  const up = (x) => x.rel && x.rel >= tdy;
  const nTbr = xs.filter((x) => x.st === 'tbr' && !up(x)).length;
  // your pace: this year's once you're two months in; before that (or with nothing finished yet) the last 12 months,
  // so a new year still has a forecast from day one
  const dayNo = dayOfYear(now);
  const nYr = yearReads(yr).reads.length;
  const since = iso(new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()));
  const nYear = [...yearReads(String(Number(yr) - 1)).reads, ...yearReads(yr).reads].filter((r) => r.g.e > since && r.g.e <= tdy).length;
  const useYr = dayNo >= 60 && nYr > 0;
  const nRead = useYr ? nYr : nYear, span = useYr ? dayNo : 365;
  const tDays = nRead > 0 ? Math.ceil(nTbr / (nRead / span)) : 0;
  const tY = Math.floor(tDays / 365), tM = Math.floor((tDays - tY * 365) / 30.4);
  const perMonth = nRead > 0 ? Math.round((nRead / span) * 30.4 * 10) / 10 : 0;
  const fore = nTbr === 0 ? 'Your pile is empty' : nRead === 0 ? 'Finish a book to see a forecast'
    : tDays >= 365 ? `about ${tY}${tY === 1 ? ' year' : ' years'}${tM > 0 ? ` ${tM}${tM === 1 ? ' month' : ' months'}` : ''}`
    : tDays >= 60 ? `about ${Math.round(tDays / 30.4)} months` : tDays >= 14 ? `about ${Math.round(tDays / 7)} weeks` : `${tDays}${tDays === 1 ? ' day' : ' days'}`;
  // up to 3 show in one column; from 4 they sit two to a row (the TBR side narrows to make room); past 6 the rest are on the Horizon page
  const upsAll = xs.filter(up).sort(by((x) => x.rel + '|' + x.name)), ups = upsAll.slice(0, 6), upMore = upsAll.length - ups.length;
  // next in the stars: a soft row per release, with a tear-off calendar page: the release date, and how many days away
  const upc = ups.map((x) => {
    const rd = Math.max(0, Math.round((parse(x.rel) - parse(tdy)) / dayMs));
    const au = (x.aus || [])[0] || '';
    return html`<a class="internal-link wd-nx" href="${L.book(x.b)}"><span class="wd-nx-c">${hasPic(x.b.cover) ? img(x.b.cover, html`alt=""`) : none}</span><span class="wd-nx-t"><b>${x.name}</b><small>${au ? `${au} · ` : ''}${fmt.dMMMMy(x.rel)}</small><em class="wd-nx-in">${rd === 0 ? 'out today' : rd === 1 ? 'out tomorrow' : `out in ${rd} days`}</em></span><span class="wd-nx-d"><i>${MON[parse(x.rel).getMonth()].toUpperCase()}</i><b>${parse(x.rel).getDate()}</b></span></a>`;
  });  return B.table([' '], [[html`<div class="wd-card wd-reading"><div class="wd-duo${ups.length >= 4 ? ' wd-duo-wide' : ''}"><div class="wd-half"><div class="wd-ct">The prophecy</div><div class="wd-bignum">${nTbr}</div><div class="wd-bigcap">${nTbr === 1 ? 'book' : 'books'} on the TBR pile</div><div class="wd-bigtime">${fore}</div><div class="wd-bigcap">${nRead > 0 ? `at your ${useYr ? 'current pace' : 'pace over the last year'} of ${perMonth}${perMonth === 1 ? ' book' : ' books'} a month` : ''}</div></div><div class="wd-half"><div class="wd-ct">Next in the stars</div><div class="wd-nxl${ups.length >= 4 ? ' two' : ''}">${upc.length ? upc : html`<div class="wd-empty">Nothing on the horizon yet ✦</div>`}</div>${upMore > 0 ? html`<a class="internal-link wd-nxm" href="#/upcoming">✦ ${upMore} more on the horizon →</a>` : none}</div></div></div>`]]);
}
