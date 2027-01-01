// The manhwa diary (cssclasses: manhwa): dashboard, the collection and each series' page,
// written the way your manhwa notes write them.
import { readOf } from '../rows.js?v=202612011845';
import { md } from '../parts.js?v=202612011845';
import { html, join, none, img, hasPic, mhImg, mount } from '../html.js?v=202612011845';
import { modal } from '../ui.js?v=202612011845';
import { toast } from '../util.js?v=202612011845';
import { note, B, L } from '../note.js?v=202612011845';
import { lib } from '../store.js?v=202612011845';
import { wikiOf, hasWiki } from './series.js?v=202612011845';
import { todayISO, parse, iso, dayMs, fmt, MONTHS, MON, WD, WDL, wdIdx, uniq, by, sum, lc, chaptersOut, chapterOutOn } from '../rows.js?v=202612011845';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
// move a YYYY-MM-DD date by whole calendar days (safe across the clock changes, unlike adding 24 hours)
const addDays = (s, n) => { const d = parse(s); return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
export function M(m) {
  const R = (m.reads || []).filter((r) => r.start);
  const nR = R.length;
  const readStart = nR ? R[nR - 1].start : '2000-01-01';
  const LG = (m.log || []).filter((l) => l.date && Number(l.chapters)).map((l) => ({ ...l, chapters: Number(l.chapters) })).sort(by((l) => l.date));
  // chapters read this time round = chapters already read before you started logging ("I'm on chapter") + chapters logged since
  const before = nR ? Number(R[nR - 1].before) || 0 : 0;
  const cur = before + sum(LG.filter((l) => readOf(R, l.date) === nR - 1).map((l) => l.chapters));
  const Lt = chaptersOut(m);
  // "on hiatus" means the series is on a break AND you've read what's out. Still behind? It stays on reading (with a
  // note) until you catch up, unless you paused it yourself from gathering dust
  const brk = m.shelf === 'hiatus' && !m.pause && Lt > cur;
  const fixed = ['finished', 'dropped', 'hiatus', 'tbr'].includes(m.shelf) && !brk;
  const shelf = fixed ? m.shelf : Lt > 0 && cur >= Lt ? 'caught' : 'reading';
  const ps = lc(m.pubStatus || 'ongoing');
  const wd = DAYS.findIndex((d) => lc(m.updateDay).trim().startsWith(d)) + 1;
  const today = new Date();
  const dleft = wd ? (wd - (wdIdx(today) + 1) + 7) % 7 : 0;
  const d28 = iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 28));
  // chapters a week, averaged over the time you've actually been logging (at least a week, at most four)
  const recent = LG.filter((l) => l.date >= d28);
  const since = recent.length ? Math.max(7, Math.round((today - parse(recent[0].date)) / dayMs) + 1) : 28;
  const pace = recent.length ? (sum(recent.map((l) => l.chapters)) / Math.min(28, since)) * 7 : 0;
  const sessions = recent.length;
  return { m, brk, id: m.id, name: m.title || 'Untitled', R, nR, readStart, LG, cur, L: Lt, shelf, ps, wd, dleft, pace, sessions, last: LG.length ? LG[LG.length - 1].date : '' };
}
const all = () => lib().manhwa.map(M);
const cov = (x) => mhImg(x.m.cover);
const link = (x) => html`<a class="internal-link" href="${L.manhwa(x.m)}">${x.name}</a>`;
const LBL = { caught: 'caught up', hiatus: 'on hiatus', tbr: 'to read' };

// the other manhwa that share a genre or trope (tap a tag on a manhwa's page)
const alsoWith = (t, id) => all().filter((x) => x.id !== id && [...(x.m.genres || []), ...(x.m.tropes || [])].map(lc).includes(lc(t))).sort(by((x) => x.name));

// the names in "story by" and "art by" (each name is its own tag in the form, so "Kitty & Spice" stays one person), and their other series
const splitNames = (v) => uniq((Array.isArray(v) ? v : String(v || '').split(',')).map((x) => String(x).trim()).filter(Boolean));
const alsoBy = (n, id) => all().filter((x) => x.id !== id && [...splitNames(x.m.story), ...splitNames(x.m.art)].some((y) => lc(y) === lc(n))).sort(by((x) => x.name));

// the cast: one row each (photo, name, role, a line, tags); tap a row for their full card, the same pop-up as a book series
function castList(m) {
  const cs = m.chars || [];
  const ctx = { name: m.title, chars: cs, dens: [] };
  const rows = cs.map((c, i) => { const tags = [...(c.lead ? ['Main character'] : []), ...(c.love ? ['Love interest · ' + c.love] : []), ...(c.bonded ? ['Bonded · ' + c.bonded] : [])];
    return html`<div class="ns-char mh-cr${c.dead ? ' dead' : ''}${hasWiki(c) ? ' tap' : ''}" data-ci="${i}"><button type="button" class="mh-cr-pen" data-act="mh-char:${m.id}:${i}" aria-label="Edit ${c.name}">✎</button><span class="mh-cr-pic">${hasPic(c.pic) ? img(c.pic, html`alt=""`) : html`<i aria-hidden="true">${(c.name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('')}</i>`}</span><div class="mh-cr-tx"><b>${c.name}${c.role ? html`<span>${c.role}</span>` : none}</b>${c.desc ? html`<p>${c.desc}</p>` : none}${tags.length || (c.powers || []).length ? html`<div class="mh-cr-tags">${tags.map((t) => html`<span class="p">${t}</span>`)}${(c.powers || []).map((t) => html`<span>${t}</span>`)}</div>` : none}</div>${hasWiki(c) ? wikiOf(c, i, ctx, `Open ${c.name}'s card`) : none}</div>`; });
  return B.callout('mh-card', { title: 'the cast', meta: 'cast', content: cs.length ? html`<div class="nightshade mh-cast"><div class="mh-cast-sub">tap anyone for their full card</div><div class="mh-cast-list">${rows}</div></div>` : html`<p class="mh-cast-none">No one here yet. Add the cast with “Add a character” at the top.</p>` });
}

// ---------------------------------------------------------------- dashboard
export function manhwaDash() {
  const xs = all();
  const tdy = todayISO();
  const DS = new Set(xs.flatMap((x) => x.LG.map((l) => l.date)));
  const off = DS.has(tdy) ? 0 : 1;
  let streak = 0; while (streak < 100 && DS.has(addDays(tdy, -(streak + off)))) streak++;
  const count = (s) => xs.filter((x) => x.shelf === s).length;
  // best run of reading days ever
  const sorted = [...DS].sort(); let best = 0, run = 0, prev = '';
  for (const d of sorted) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  const readToday = DS.has(tdy);
  const seal = html`<div class="mh-sk-w"><div class="mh-sk${streak ? '' : ' none'}"><b>${streak}</b><span>${streak === 1 ? 'day' : 'days'}</span></div><div class="mh-sk-tx"><span class="mh-sk-h">${streak >= 2 ? 'on a roll ✦' : streak === 1 ? 'a streak begins ✦' : 'start a streak ✦'}</span><small>${streak === 0 ? 'log a chapter today to begin' : readToday ? `read today ✓${best > streak ? ` · best ${best}` : ' · your best yet'}` : `read today to make it ${streak + 1}${best > streak ? ` · best ${best}` : ''}`}</small></div></div>`;
  const live = xs.filter((x) => (x.shelf === 'reading' || x.shelf === 'caught') && x.wd > 0 && !['completed', 'hiatus', 'season break'].includes(x.ps)).sort((a, b) => a.dleft - b.dleft || a.name.localeCompare(b.name));
  const todayI = wdIdx(new Date());
  const weekStart = addDays(tdy, -todayI);
  const week = WDL.map((nm, i) => { const ds = addDays(weekStart, i); const on = live.filter((x) => x.wd === i + 1);
    return html`<div class="mh-wk-d${i === todayI ? ' today' : ''}${i < todayI ? ' past' : ''}"><b>${WD[i]}</b><small>${i === todayI ? 'today' : `${parse(ds).getDate()} ${MON[parse(ds).getMonth()]}`}</small>${on.length ? on.map((x) => { const out = i <= todayI; const unread = Math.max(0, (x.L || 0) - x.cur);
      // the cover and name open the series; the chip is its own button: "new" logs a chapter read today,
      // "read ✓" adds a chapter out that the app hasn't counted yet
      return html`<div class="mh-wk-s"><a class="internal-link mh-wk-a" href="${L.manhwa(x.m)}"><span class="mh-wk-c">${cov(x) || html`<i>✦</i>`}</span><span class="mh-wk-t">${x.name}</span></a>${out ? (unread > 0 ? html`<button type="button" class="mh-wk-new" data-act="mh-add:${x.m.id}:1" data-hint="Read it? Tap to log 1 chapter today">new · ${unread} unread</button>` : html`<button type="button" class="mh-wk-ok" data-act="mh-out:${x.m.id}" data-hint="Read a new chapter the app hasn’t counted yet? Tap to log it">read ✓</button>`) : none}</div>`; }) : html`<span class="mh-wk-none">nothing out</span>`}</div>`; });
  const weekCard = html`<div class="mh-wk">${week}</div>`;
  // the backlog: every chapter out that you haven't read (series you're reading or caught up on), and how long it'll take
  const back = xs.filter((x) => (x.shelf === 'reading' || x.shelf === 'caught') && x.L > x.cur).map((x) => ({ x, n: x.L - x.cur })).sort((a, b) => b.n - a.n || a.x.name.localeCompare(b.x.name));
  const backN = sum(back.map((b) => b.n));
  const paceAll = sum(xs.filter((x) => x.shelf === 'reading' || x.shelf === 'caught').map((x) => x.pace));
  const wks = paceAll > 0 ? backN / paceAll : 0;
  const backTxt = backN === 0 ? "you're caught up on everything ✦" : paceAll > 0 ? `about ${wks < 1 ? `${Math.max(1, Math.round(wks * 7))} ${Math.round(wks * 7) === 1 ? 'day' : 'days'}` : `${Math.round(wks)} ${Math.round(wks) === 1 ? 'week' : 'weeks'}`} at your usual ~${Math.round(paceAll)} a week` : 'log a few sessions and an estimate will appear';
  const outWk = live.filter((x) => x.wd - 1 <= todayI).length;
  const mxB = Math.max(1, ...back.map((b) => b.n));
  const backCard = html`<div class="mh-bk"><div class="mh-bk-l"><div class="mh-bk-n">${backN}<small>${backN === 1 ? 'chapter' : 'chapters'} to catch up on</small></div><div class="mh-bk-s">${backTxt}${outWk ? ` · ${outWk} ${outWk === 1 ? 'series has' : 'series have'} had a new chapter this week` : ''}</div></div>${back.length ? html`<div class="mh-bk-r">${back.slice(0, 5).map((b) => html`<a class="internal-link mh-bk-row" href="${L.manhwa(b.x.m)}"><span>${b.x.name}</span><i><u data-s="width:${Math.round((b.n / mxB) * 100)}%"></u></i><small>${b.n} ch</small></a>`)}</div>` : none}</div>`;
  const reading = xs.filter((x) => x.shelf === 'reading').sort((a, b) => (b.last || '').localeCompare(a.last || '') || a.name.localeCompare(b.name));
  const wall = B.table(['c', 'i', 't'], reading.map((x) => [cov(x), html`${x.m.fave ? html`<span class="mh-fv"></span>` : none}<div class="mh-under"><b>ch ${x.cur}${x.L > 0 ? ` / ${x.L}` : ''}</b>${x.L > 0 ? html`<i><u data-s="width:${Math.min(100, Math.round((x.cur / Math.max(x.L, 1)) * 100))}%"></u></i><span>${x.L - x.cur} chapters to go${x.brk ? ' · then on hiatus' : ''}</span>` : html`<span>add latest chapter to see how far</span>`}<span class="mh-quick">${[1, 5, 10].map((n) => html`<button type="button" data-act="mh-add:${x.id}:${n}" aria-label="Add ${n} ${n === 1 ? 'chapter' : 'chapters'} to ${x.name}">+${n}</button>`)}<button type="button" class="mh-upto" data-act="mh-upto:${x.id}">up to…</button></span></div>`, link(x)]));
  const faves = xs.filter((x) => x.m.fave).sort((a, b) => (Number(b.m.rating) || 0) - (Number(a.m.rating) || 0) || a.name.localeCompare(b.name));
  // A: little cards with a cover, a line under the name and a small tag; a count in the corner of each box
  // long lists show their first five; the rest fold away under "show N more"
  const capped = (rows) => (rows.length > 5 ? [...rows.slice(0, 5), html`<details class="mh-more"><summary>show ${rows.length - 5} more</summary>${rows.slice(5)}</details>`] : rows);
  const cards = (list, sub, tag, empty) => (list.length ? html`<div class="mh-lc">${capped(list.sort(by((x) => x.name)).map((x) => html`<a class="internal-link mh-lc-r" href="${L.manhwa(x.m)}"><span class="mh-soon-c">${cov(x)}</span><span class="mh-lc-t"><b>${x.name}</b>${sub(x) ? html`<small>${sub(x)}</small>` : none}</span>${tag(x) ? html`<span class="mh-lc-g">${tag(x)}</span>` : none}</a>`))}</div>` : html`<div class="mh-lc-e"><span>${empty[0]}</span>${empty[1]}</div>`);
  const ttl = (t, n) => html`${t}<em class="mh-lc-n">${n}</em>`;
  const names = (list, sub) => (list.length ? html`<div class="mh-names">${list.sort(by((x) => x.name)).map((x) => html`<div>${link(x)}${sub(x) ? html` <small>${sub(x)}</small>` : none}</div>`)}</div>` : html`<div class="mh-names empty">none right now</div>`);
  // most read this year, series gathering dust (reading but untouched for 30+ days), and series you've read more than once
  const soyR = `${new Date().getFullYear()}-01-01`;
  const most = xs.map((x) => ({ x, n: sum(x.LG.filter((l) => l.date >= soyR).map((l) => l.chapters)) })).filter((r) => r.n > 0).sort((a, b) => b.n - a.n || a.x.name.localeCompare(b.x.name)).slice(0, 5);
  const ago = (d) => Math.round((parse(tdy) - parse(d)) / dayMs);
  // the month counts from your last log or the day the next chapter you haven't read came out, whichever is later,
  // so a caught-up series that just got a new chapter doesn't count as dusty straight away
  const quiet = (x) => { const o = chapterOutOn(x.m, x.cur + 1); return o > x.last ? o : x.last; };
  const dust = xs.filter((x) => x.shelf === 'reading' && x.last && ago(quiet(x)) >= 30).map((x) => ({ ...x, last: quiet(x) })).sort((a, b) => a.last.localeCompare(b.last));
  const again = xs.filter((x) => x.nR > 1).sort((a, b) => b.nR - a.nR || a.name.localeCompare(b.name));
  const row = (x, sub, tag) => html`<a class="internal-link mh-lc-r" href="${L.manhwa(x.m)}"><span class="mh-soon-c">${cov(x)}</span><span class="mh-lc-t"><b>${x.name}</b><small>${sub}</small></span>${tag ? html`<span class="mh-lc-g">${tag}</span>` : none}</a>`;
  const empty = (i, t) => html`<div class="mh-lc-e"><span>${i}</span>${t}</div>`;
  const mostCard = most.length ? html`<div class="mh-lc">${most.map((r, i) => row(r.x, `${r.n} ${r.n === 1 ? 'chapter' : 'chapters'} this year`, `#${i + 1}`))}</div>` : empty('✦', 'log some chapters to see your top series');
  const dustCard = dust.length ? html`<div class="mh-lc">${capped(dust.map((x) => html`<div class="mh-dust">${row(x, `untouched ${ago(x.last)} days · ch ${x.cur}`, '')}<button type="button" class="mh-dust-b" data-act="mh-pause:${x.m.id}" data-hint="Move it to on hiatus">pause</button></div>`))}</div>` : empty('✓', 'nothing left untouched for a month');
  const againCard = again.length ? html`<div class="mh-lc">${capped(again.map((x) => row(x, x.R[x.nR - 1].end ? `last finished ${fmt.dMMM(x.R[x.nR - 1].end)}` : `on read ${x.nR} now · ch ${x.cur}`, `${x.nR}×`)))}</div>` : empty('↺', 'no rereads yet');
  const trio = B.callout('mh-pair', { content: html`${B.callout('mh-list', { title: ttl(`most read in ${new Date().getFullYear()}`, most.length), meta: 'most', content: mostCard, wrap: false })}${B.callout('mh-list', { title: ttl('gathering dust', dust.length), meta: 'dust', content: dustCard, wrap: false })}${B.callout('mh-list', { title: ttl('read again', again.length), meta: 'again', content: againCard, wrap: false })}` });
  // tracker
  const LG = xs.flatMap((x) => x.LG.map((l) => ({ ...l, name: x.name })));
  const now = new Date();
  const sow = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - wdIdx(now)));
  const som = iso(new Date(now.getFullYear(), now.getMonth(), 1)), soy = `${now.getFullYear()}-01-01`;
  const tot = (f) => sum(LG.filter(f).map((l) => l.chapters));
  const Y = String(now.getFullYear());
  const DR = xs.flatMap((x) => x.R);
  const LY = LG.filter((l) => l.date >= soy);
  const W = WDL.map((_, i) => sum(LY.filter((l) => wdIdx(parse(l.date)) === i).map((l) => l.chapters)));
  const maxW = Math.max(0, ...W), bestW = W.indexOf(maxW);
  const MS2 = MONTHS.map((_, i) => sum(LY.filter((l) => Number(l.date.slice(5, 7)) === i + 1).map((l) => l.chapters)));
  const maxM = Math.max(0, ...MS2), bestM = MS2.indexOf(maxM);
  const stat3 = html`<div class="mh-stats mh-stats3"><div><b>${tot((l) => l.date >= sow)}</b><span>chapters this week</span></div><div><b>${tot((l) => l.date >= som)}</b><span>chapters this month</span></div><div><b>${tot((l) => l.date >= soy)}</b><span>chapters this year</span></div></div>`;
  // the tracker as a month calendar: every month since your first log, one at a time (‹ ›); tap a day to see what you read
  const byDay = new Map(); for (const l of LG) { const e = byDay.get(l.date) || []; e.push(l); byDay.set(l.date, e); }
  const curYm = iso(now).slice(0, 7);
  const firstYm = LG.length ? LG.reduce((a, l) => (l.date < a ? l.date : a), LG[0].date).slice(0, 7) : curYm;
  const yms = []; for (let ym = firstYm < curYm ? firstYm : curYm; ym <= curYm; ) { yms.push(ym); const [y2, mo2] = ym.split('-').map(Number); ym = mo2 === 12 ? `${y2 + 1}-01` : `${y2}-${String(mo2 + 1).padStart(2, '0')}`; }
  const dlv = (n) => (n <= 5 ? 'l1' : n <= 15 ? 'l2' : 'l3');
  const dmonth = (ym) => {
    const [y2, mo2] = ym.split('-').map(Number); const lead = wdIdx(new Date(y2, mo2 - 1, 1)); const nd = new Date(y2, mo2, 0).getDate();
    const ins = LG.filter((l) => l.date.startsWith(ym)); const dn = uniq(ins.map((l) => l.date));
    const per = dn.map((d) => [d, sum(byDay.get(d).map((l) => l.chapters))]); const big = per.reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]);
    const cells = [...Array.from({ length: lead }, () => html`<i class="e"></i>`), ...Array.from({ length: nd }, (_, k) => {
      const ds = `${ym}-${String(k + 1).padStart(2, '0')}`; const es = byDay.get(ds); const t = ds === tdy ? ' t' : '';
      if (!es) return html`<i class="${t.trim()}"><span class="mh-dc-k">${k + 1}</span></i>`;
      const n = sum(es.map((l) => l.chapters));
      const rows = uniq(es.map((l) => l.name)).map((nm) => `${nm} · ${sum(es.filter((l) => l.name === nm).map((l) => l.chapters))} ch`).join('\n');
      return html`<button type="button" class="mh-dc-d ${dlv(n)}${t}" data-d="${ds}" data-n="${n}" data-r="${rows}" aria-label="${fmt.dMMM(ds)}: ${n} chapters"><span class="mh-dc-k">${k + 1}</span><b>${n}</b></button>`;
    })];
    return html`<div class="mh-dc-m" data-ym="${ym}"><div class="mh-dc-g">${WD.map((d) => html`<span>${d}</span>`)}${cells}</div><div class="mh-dc-st"><div><b>${sum(ins.map((l) => l.chapters))}</b>chapters</div><div><b>${dn.length}</b>${dn.length === 1 ? 'day you read' : 'days you read'}</div><div><b>${big[1] ? fmt.cccdLLL(big[0]).replace(/ \w+$/, '') : '–'}</b>${big[1] ? `biggest day · ${big[1]} ch` : 'biggest day'}</div></div></div>`;
  };
  const dcal = html`<div class="mh-dc"><div class="mh-dc-nav"><button type="button" class="mh-dc-btn" data-go="-1" aria-label="Earlier month">‹</button><span class="mh-dc-name">${MONTHS[now.getMonth()]} ${now.getFullYear()}</span><button type="button" class="mh-dc-btn" data-go="1" aria-label="Later month">›</button></div><div class="mh-dc-ms">${yms.map(dmonth)}</div><div class="mh-dc-pick" aria-live="polite">tap a day to see what you read</div></div>`;
  const trk = html`<div class="mh-trk">${dcal}<div class="mh-year"><div><span>series this year</span><b>${DR.filter((r) => r.start.startsWith(Y)).length} started · ${DR.filter((r) => (r.end || '').startsWith(Y)).length} finished</b></div><div><span>busiest day this year</span><b>${maxW === 0 ? '–' : WDL[bestW]}</b></div><div><span>busiest month this year</span><b>${maxM === 0 ? '–' : `${MONTHS[bestM]} · ${maxM} ch`}</b></div><div><span>chapters all time</span><b>${tot(() => true)}</b></div></div></div>`;
  const head = html`<div class="mh-colhead mh-dhead"><div class="mh-coltitle">manhwa diary</div>${seal}<div class="mh-tabs">${[['reading', 'reading'], ['caught', 'caught up'], ['hiatus', 'on hiatus'], ['finished', 'finished'], ['dropped', 'dropped'], ['tbr', 'to read']].map(([k, t]) => html`<a class="internal-link mh-tab s-${k}" href="#/manhwa/shelf/${k}">${t} <b>${count(k)}</b></a>`)}</div>${stat3}</div>`;
  return { after: dcalWire, html: note({
    cls: 'manhwa',
    actions: [['Log chapters', 'log-chapters']],
    blocks: [
      B.table([' '], [[head]]),
      B.callout('mh-go', { title: html`<a class="internal-link" href="#/manhwa/shelf">open the collection</a>` }),
      ...(live.length ? [B.callout('mh-card', { title: 'this week', meta: 'week', content: weekCard })] : []),
      B.callout('mh-wall', { title: 'reading right now', content: wall }),
      B.callout('mh-card', { title: 'the backlog', meta: 'backlog', content: backCard }),
      B.callout('mh-pair', { content: html`${B.callout('mh-list', { title: ttl('caught up', xs.filter((x) => x.shelf === 'caught').length), meta: 'caught', content: cards(xs.filter((x) => x.shelf === 'caught'), (x) => (x.wd > 0 ? `new chapter ${WDL[x.wd - 1]}` : `on ch ${x.cur}`), (x) => (x.wd > 0 ? WD[x.wd - 1] : ''), ['✓', 'nothing caught up yet']), wrap: false })}${B.callout('mh-list', { title: ttl('on hiatus', xs.filter((x) => x.shelf === 'hiatus').length), meta: 'hiatus', content: cards(xs.filter((x) => x.shelf === 'hiatus'), (x) => `paused at ch ${x.cur}`, () => '', ['☾', 'nothing paused right now']), wrap: false })}${B.callout('mh-list', { title: ttl('favourites', faves.length), meta: 'fave', content: cards(faves, (x) => `ch ${x.cur} · ${LBL[x.shelf] || x.shelf || ''}`, (x) => (x.m.rating ? `${x.m.rating}/10` : ''), ['♥', 'no favourites yet']), wrap: false })}` }),
      trio,
      B.callout('mh-card', { title: 'tracker', content: B.table([' '], [[trk]]) }),
    ],
  }) };
}

// ---------------------------------------------------------------- the collection
// open = the shelf to show (from a tab on the diary): that one opens, the others fold away
export function manhwaShelf(open = '') {
  const xs = all(), tdy = todayISO();
  const wk = iso(new Date(Date.now() - 7 * dayMs));
  const TABS = [['fave', '♥ favourites'], ['reading', 'reading'], ['caught', 'caught up'], ['hiatus', 'on hiatus'], ['finished', 'finished'], ['dropped', 'dropped'], ['tbr', 'to read']];
  const inTab = (k) => (k === 'fave' ? (x) => x.m.fave : (x) => x.shelf === k);
  const count = (k) => xs.filter(inTab(k)).length;
  // the open tab: the one in the link, or reading (or the first with anything in it)
  const OPEN = TABS.some(([k]) => k === open) ? open : count('reading') ? 'reading' : (TABS.find(([k]) => count(k)) || TABS[1])[0];
  const ud = (x) => (x.m.updateDay ? lc(x.m.updateDay).replace(/^./, (c) => c.toUpperCase()) : '');
  // new chapter in the last week that you haven't read yet
  const isUp = (x) => x.shelf === 'reading' && x.L > x.cur && (chapterOutOn(x.m, x.L) || '') >= wk;
  const line = (x) => x.shelf === 'reading' ? `ch ${x.cur}${x.L > 0 ? ` of ${x.L} · ${x.L - x.cur} to go` : ''}${x.brk ? ' · series on hiatus after this' : ud(x) ? ` · new every ${ud(x)}` : ''}`
    : x.shelf === 'caught' ? `all caught up at ch ${x.cur}${ud(x) ? ` · next one ${ud(x)}` : ''}`
    : x.shelf === 'hiatus' ? `ch ${x.cur} · on a break`
    : x.shelf === 'finished' ? (Math.max(x.L, x.cur) > 0 ? `all ${Math.max(x.L, x.cur)} chapters read` : 'finished')
    : x.shelf === 'dropped' ? `dropped at ch ${x.cur}`
    : `${x.L > 0 ? `${x.L} chapters out` : 'not started yet'}${(x.m.genres || []).length ? ` · ${x.m.genres.slice(0, 2).join(' · ')}` : ''}`;
  const cta = (x) => x.shelf === 'reading' ? html`<a class="internal-link mh-ep-go" href="${L.manhwa(x.m)}">continue ch ${x.cur + 1}</a>`
    : x.shelf === 'tbr' ? html`<a class="internal-link mh-ep-go" href="${L.manhwa(x.m)}">start reading</a>`
    : Number(x.m.rating) > 0 ? html`<span class="mh-ep-rt">${x.m.rating}<small>/10</small></span>` : none;
  const rowOf = (x) => html`<div class="mh-ep"><a class="internal-link mh-ep-cv" href="${L.manhwa(x.m)}" tabindex="-1" aria-hidden="true">${mhImg(x.m.cover)}</a><div class="mh-ep-t"><a class="internal-link mh-ep-n" href="${L.manhwa(x.m)}">${x.m.fave ? html`<span class="mh-ep-h">♥</span> ` : none}${x.name}</a>${isUp(x) ? html`<span class="mh-ep-up">UP</span>` : none}<small>${OPEN === 'fave' ? `${LBL[x.shelf] || x.shelf} · ` : ''}${line(x)}</small>${x.L > 0 && x.shelf === 'reading' ? html`<i class="mh-ep-bar"><u data-s="width:${Math.min(100, Math.round((x.cur / Math.max(x.L, 1)) * 100))}%"></u></i>` : none}</div>${cta(x)}</div>`;
  const list = xs.filter(inTab(OPEN)).sort((a, b) => (isUp(b) ? 1 : 0) - (isUp(a) ? 1 : 0) || (b.m.fave ? 1 : 0) - (a.m.fave ? 1 : 0) || (Number(b.m.rating) || 0) - (Number(a.m.rating) || 0) || a.name.localeCompare(b.name));
  const nTbr = count('tbr');
  return note({
    cls: 'manhwa',
    actions: [],
    blocks: [
      B.table([' '], [[html`<div class="mh-colhead"><div class="mh-coltitle">the collection</div><div class="mh-colsub"><b>${xs.length}</b> series · <b>${count('fave')}</b> favourites · <b>${sum(xs.flatMap((x) => x.LG.map((l) => l.chapters)))}</b> chapters read</div><div class="mh-tabs mh-coltabs">${TABS.map(([k, t]) => html`<a class="internal-link mh-tab s-${k}${k === OPEN ? ' on' : ''}" href="#/manhwa/shelf/${k}"${k === OPEN ? html` aria-current="page"` : none}>${t} <b>${count(k)}</b></a>`)}${nTbr ? html`<button type="button" class="mh-pickbtn" data-act="mh-pick" data-hint="Can’t choose? Let the stars pick from your ${nTbr} to read">✦ pick one to read</button>` : none}</div></div>`]]),
      B.table([' '], [[html`<div class="mh-eps">${list.length ? list.map(rowOf) : html`<div class="mh-ep-none">nothing here yet</div>`}</div>`]]),
    ],
  });
}

// ✦ pick one to read: a random series from your to-read pile, with another go if you'd rather not
export function mhPick(skip = '') {
  const tbr = all().filter((x) => x.shelf === 'tbr');
  if (!tbr.length) { toast('Your to-read pile is empty ✦'); return; }
  const pool = tbr.length > 1 ? tbr.filter((x) => x.id !== skip) : tbr;
  const x = pool[Math.floor(Math.random() * pool.length)];
  modal('The stars chose', (close) => {
    const box = document.createElement('div');
    mount(box, html`<div class="mh-pick"><span class="mh-pick-cv">${mhImg(x.m.cover)}</span><div class="mh-pick-t"><b>${x.name}</b><small>${x.L > 0 ? `${x.L} chapters out` : 'not started yet'}${(x.m.genres || []).length ? ` · ${x.m.genres.slice(0, 3).join(' · ')}` : ''}</small><div class="mh-pick-b"><a class="internal-link v-go" href="${L.manhwa(x.m)}">start reading ✦</a>${tbr.length > 1 ? html`<button type="button" class="v-btn ghost" data-again="1">another</button>` : none}</div></div></div>`);
    box.querySelector('a').addEventListener('click', () => close());
    box.querySelector('[data-again]')?.addEventListener('click', () => { close(); mhPick(x.id); });
    return box;
  });
}

// ---------------------------------------------------------------- one series
export function manhwaPage(id) {
  const m0 = lib().manhwa.find((x) => x.id === id);
  if (!m0) return note({ cls: 'manhwa', blocks: [B.div(html`<div class="mh-head"><div class="mh-right"><div class="mh-title">Not found</div></div></div>`)] });
  const x = M(m0); const m = m0;
  const ord = (i) => (i === 0 ? '1st' : i === 1 ? '2nd' : i === 2 ? '3rd' : `${i + 1}th`);
  // story by / art by: each name opens a drawer of their other series (like the genre and trope tags do)
  const credBy = (role, names) => join(splitNames(names).map((n) => { const also = alsoBy(n, m.id);
    return html`<details class="mh-tagd mh-credd" name="mh-tag"><summary class="mh-cred">${n}</summary><div class="mh-also"><div class="mh-also-h">more by ${n}</div>${also.length ? html`<div class="mh-also-row">${also.map((y) => html`<a class="internal-link mh-also-bk" href="${L.manhwa(y.m)}"><span class="mh-also-c">${hasPic(y.m.cover) ? img(y.m.cover, html`alt=""`) : html`<i>✦</i>`}</span><span class="mh-also-t">${y.name}</span><small class="mh-also-s">${LBL[y.shelf] || y.shelf}</small></a>`)}</div>` : html`<div class="mh-also-none">no other series by ${n} yet</div>`}</div></details>`; }), ', ');
  const credits = [splitNames(m.story).length && html`story by ${credBy('story', m.story)}`, splitNames(m.art).length && html`art by ${credBy('art', m.art)}`, m.platform].filter(Boolean);
  const meta = [x.R.length ? `started ${fmt.dMMMMy(x.R[x.nR - 1].start)}` : '', x.nR > 1 ? `read ${x.nR - 1} time${x.nR > 2 ? 's' : ''} before` : '', m.updateDay ? `new chapters on ${m.updateDay}s` : ''].filter(Boolean).join(' · ');
  const head = html`<div class="mh-head"><div class="mh-left"><div class="mh-pol${m.fave ? ' fave' : ''}"><span class="mh-tape"></span>${mhImg(m.cover)}<div class="mh-cap">${m.caption || ''}</div></div></div><div class="mh-right"><div class="mh-title">${x.name}</div>${credits.length ? html`<div class="mh-credits">${join(credits, ' · ')}</div>` : none}${m.rating != null && m.rating !== '' ? html`<div class="mh-rate"><div class="mh-stamp"><b>${m.rating}</b>/10</div><span>${m.ratingWords || ''}</span></div>` : none}<div class="mh-shelves">${[['reading', 'reading'], ['caught', 'caught up'], ['hiatus', 'on hiatus'], ['finished', 'finished'], ['dropped', 'dropped'], ['tbr', 'to read']].filter(([k]) => x.shelf === k).map(([k, t]) => html`<span class="s-${k} on">${t}</span>`)}</div>${[...(m.genres || []), ...(m.tropes || [])].length ? html`<div class="mh-tags">${[...(m.genres || []), ...(m.tropes || [])].map((t) => { const also = alsoWith(t, m.id); return html`<details class="mh-tagd" name="mh-tag"><summary class="mh-tag">${t}</summary><div class="mh-also"><div class="mh-also-h">also with ${t}</div>${also.length ? html`<div class="mh-also-row">${also.map((y) => html`<a class="internal-link mh-also-bk" href="${L.manhwa(y.m)}"><span class="mh-also-c">${hasPic(y.m.cover) ? img(y.m.cover, html`alt=""`) : html`<i>✦</i>`}</span><span class="mh-also-t">${y.name}</span></a>`)}</div>` : html`<div class="mh-also-none">no other manhwa with this one yet</div>`}</div></details>`; })}</div>` : none}${meta ? html`<div class="mh-meta">${meta}</div>` : none}<div class="mh-h2 mh-lefth">where I left off</div><div class="mh-sticky">${m.leftOff ? md(m.leftOff) : 'Write where you stopped here.'}</div></div></div>`;
  const latestE = Math.max(x.L, x.cur), behind = Math.max(0, latestE - x.cur);
  const net = x.pace - (x.ps === 'ongoing' ? 1 : 0);
  const etaD = net > 0 ? Math.ceil((behind / Math.max(net, 0.1)) * 7) : 0;
  const etaDate = () => { const d = new Date(Date.now() + etaD * dayMs); return `${fmt.ord(d.getDate())} ${MONTHS[d.getMonth()]}`; };
  const etaTxt = m.shelf === 'finished' ? `you finished this one · all ${x.cur} chapters read` : m.shelf === 'dropped' ? `dropped at chapter ${x.cur}` : behind === 0 ? (x.ps === 'completed' ? `all ${latestE} chapters read` : "you're all caught up") : x.sessions < 2 ? `${behind} chapters to catch up · log another session or two and a catch-up date will appear` : net > 0 ? `${behind} chapters to catch up · at your usual ~${Math.round(x.pace)} a week you'll be caught up around ${etaDate()}` : `${behind} chapters to catch up · log a few more a week to start closing the gap`;
  const nextTxt = x.ps === 'completed' ? (behind > 0 ? `none to wait for · all ${latestE} are out` : 'none, the series is complete') : x.ps === 'hiatus' || x.ps === 'season break' || m.shelf === 'hiatus' ? 'on a break' : x.wd === 0 ? (m.shelf === 'finished' || m.shelf === 'dropped' ? 'nothing to wait for' : 'add an update day') : html`${m.updateDay} · <b>${x.dleft === 0 ? 'today!' : x.dleft === 1 ? 'tomorrow' : `${x.dleft} days`}</b>`;
  const rds = Array.from({ length: x.nR }, (_, k) => x.nR - 1 - k).map((i) => { const r0 = x.R[i]; const first = x.LG.find((l) => readOf(x.R, l.date) === i)?.date; const r = first && first < r0.start ? { ...r0, start: first } : r0; const end = r.end || todayISO(); const ch = sum(x.LG.filter((l) => readOf(x.R, l.date) === i).map((l) => l.chapters)); return html`<div class="mh-rd"><span class="mh-ord">${ord(i)} read</span><span>${fmt.dMMMy(r.start)} – ${r.end ? fmt.dMMMy(r.end) : 'now'} <small>· ${((n) => `${n} ${n === 1 ? 'day' : 'days'}`)(Math.floor((parse(end) - parse(r.start)) / dayMs))}</small></span>${r.end ? html`<small>${ch} ch</small>` : html`<span class="mh-nowtag">reading now</span>`}</div>`; });
  const row = html`<div class="mh-row"><div class="mh-page"><div class="mh-h2">where I'm at</div>${m.shelf === 'tbr' && x.cur === 0 ? html`<div class="mh-big">not started</div><div class="mh-lab">log your first chapters to begin</div>` : html`<div class="mh-now"><span class="mh-big">ch ${x.cur}</span><span class="mh-of">of ${latestE} out so far${x.nR > 1 ? ` · ${ord(x.nR - 1)} read` : ''}</span></div><div class="mh-bar"><i data-s="width:${latestE > 0 ? Math.min(100, Math.round((x.cur / Math.max(latestE, 1)) * 100)) : 0}%"></i></div><div class="mh-lab">${etaTxt}</div>`}<div class="mh-next"><div><div class="mh-lab">next chapter</div><div class="mh-hw">${nextTxt}</div></div><span class="mh-moon"></span></div></div><div class="mh-page"><div class="mh-h2">read-throughs</div>${x.nR === 0 ? html`<div class="mh-lab">add your dates with ✎ Edit</div>` : html`${rds}<div class="mh-lab mh-rdsum">read ${x.nR} ${x.nR === 1 ? 'time' : 'times'}</div>`}</div></div>`;
  const LG = x.LG; const mx = Math.max(1, ...LG.map((l) => l.chapters));
  // chapter ranges restart for each read-through, from the chapter you were already on when it began
  let run = 0, inRead = -1;
  const cum = LG.map((l) => { const ri = readOf(x.R, l.date); if (ri !== inRead) { inRead = ri; run = ri >= 0 ? Number(x.R[ri].before) || 0 : run; } const a = run + 1; run += l.chapters; return [a, run]; });
  // the log as calendars: three months at a time (‹ older / newer ›), each day you read coloured by how much. It stays
  // the same size however many sessions there are; tap a day to see it, with ✎ to change or remove it
  const byDate = new Map(LG.map((l, i) => [l.date, [l, i]]));
  const first = LG.length ? LG[0].date.slice(0, 7) : todayISO().slice(0, 7);
  const months = []; for (let ym = first, end = todayISO().slice(0, 7); ym <= end; ) { months.push(ym); const [y, mo] = ym.split('-').map(Number); ym = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; }
  const lvl = (n) => (n / mx <= 0.34 ? 'l1' : n / mx <= 0.67 ? 'l2' : 'l3');
  const cal = (ym) => { const [y, mo] = ym.split('-').map(Number); const lead = wdIdx(new Date(y, mo - 1, 1)); const nd = new Date(y, mo, 0).getDate();
    const ins = LG.filter((l) => l.date.startsWith(ym));
    const cells = [...Array.from({ length: lead }, () => html`<i class="e"></i>`), ...Array.from({ length: nd }, (_, k) => { const ds = `${ym}-${String(k + 1).padStart(2, '0')}`; const hit = byDate.get(ds);
      return hit ? html`<button type="button" class="mh-cal-d ${lvl(hit[0].chapters)}" data-d="${ds}" data-n="${hit[0].chapters}" data-a="${cum[hit[1]][0]}" data-b="${cum[hit[1]][1]}" aria-label="${fmt.dMMM(ds)}: ${hit[0].chapters} chapters">${k + 1}</button>` : html`<i${ds === todayISO() ? html` class="t"` : none}>${k + 1}</i>`; })];
    return html`<div class="mh-cal-m" data-ym="${ym}"><div class="mh-cal-h">${MONTHS[mo - 1]}${y !== new Date().getFullYear() ? ` ${y}` : ''}<small>${ins.length ? `${ins.length} ${ins.length === 1 ? 'session' : 'sessions'} · ${sum(ins.map((l) => l.chapters))} ch` : 'nothing logged'}</small></div><div class="mh-cal-g">${WD.map((d) => html`<b>${d[0]}</b>`)}${cells}</div></div>`; };
  const last = LG[LG.length - 1];
  const logview = html`<div class="mh-logview"><div class="mh-spark">${LG.slice(-12).map((l) => html`<i data-s="--h:${Math.round((l.chapters / mx) * 100)}%" data-tip="${fmt.dMMM(l.date)}\n${l.chapters} ${l.chapters === 1 ? 'chapter' : 'chapters'}"></i>`)}</div>${LG.length ? html`<div class="mh-cal" data-id="${m.id}"><div class="mh-cal-nav"><button type="button" class="mh-cal-btn" data-go="-1">‹ older</button><button type="button" class="mh-cal-btn" data-go="1">newer ›</button></div><div class="mh-cal-ms">${months.map(cal)}</div><div class="mh-cal-pick" aria-live="polite"><span class="mh-cal-txt">${fmt.dMMM(last.date)} · read <b>${last.chapters} ${last.chapters === 1 ? 'chapter' : 'chapters'}</b> · ch ${cum[LG.length - 1][0]} → ${cum[LG.length - 1][1]} <small>(latest)</small></span><button type="button" class="mh-cal-edit" data-act="mh-log-edit:${m.id}:${last.date}">✎ edit</button></div></div>` : html`<div class="mh-lab">nothing logged yet</div>`}<div class="mh-lab mh-addhint">to add a session, use Log chapters at the top</div></div>`;
  const arcs = (m.arcs || []);
  const MOOD = { loved: 'loved it', cried: 'cried', obsessed: 'obsessed', slow: 'slow', meh: 'meh' };
  return { after: calWire, html: note({
    cls: 'manhwa',
    actions: [['Edit this series', `edit-manhwa:${m.id}`], ['Log chapters', `log-chapters:${m.id}`], ['Add an arc', `add-arc:${m.id}`], ['Add a character', `mh-char:${m.id}`]],
    blocks: [
      B.div(head), B.table([' '], [[row]]), castList(m),
      B.callout('mh-log', { title: 'reading log', fold: '-', content: B.table([' '], [[logview]]) }),
      B.callout('mh-pair', { content: html`${B.callout('mh-arcs', { title: 'how each arc felt', wrap: false, content: arcs.length ? html`<ul>${arcs.map((a) => html`<li>${a.name} ${a.range ? html`<small>${a.range}</small>` : none} <span class="${a.mood || 'loved'}">${a.word || MOOD[a.mood] || a.mood}</span></li>`)}</ul>` : html`<p>Add an arc with ＋ Arc.</p>` })}${B.callout('mh-notes', { title: 'notes', wrap: false, content: join(String(m.notes || 'Write anything here.').split('\n').map((l) => html`<p>${l ? md(l) : html`&nbsp;`}</p>`)) })}` }),
    ],
  }) };
}

// the reading log calendars: which three months show (remembered per series while the app is open) and the day picked
const calAt = new Map();
function calWire(v) {
  const c = v.querySelector('.mh-cal');
  if (!c) return;
  const ms = [...c.querySelectorAll('.mh-cal-m')];
  const max = Math.max(0, ms.length - 3);
  let at = Math.min(calAt.get(c.dataset.id) ?? max, max);
  const [older, newer] = c.querySelectorAll('.mh-cal-btn');
  const show = () => { ms.forEach((m, i) => { m.hidden = i < at || i >= at + 3; }); older.disabled = at <= 0; newer.disabled = at >= max; calAt.set(c.dataset.id, at); };
  c.querySelector('.mh-cal-nav').addEventListener('click', (e) => { const b = e.target.closest('.mh-cal-btn'); if (!b || b.disabled) return; at = Math.max(0, Math.min(max, at + Number(b.dataset.go))); show(); });
  const txt = c.querySelector('.mh-cal-txt'), edit = c.querySelector('.mh-cal-edit');
  c.querySelector('.mh-cal-ms').addEventListener('click', (e) => {
    const d = e.target.closest('.mh-cal-d'); if (!d) return;
    c.querySelectorAll('.mh-cal-d.sel').forEach((x) => x.classList.remove('sel')); d.classList.add('sel');
    const n = Number(d.dataset.n); const b = document.createElement('b'); b.textContent = `${n} ${n === 1 ? 'chapter' : 'chapters'}`;
    txt.replaceChildren(`${fmt.dMMM(d.dataset.d)} · read `, b, ` · ch ${d.dataset.a} → ${d.dataset.b}`);
    edit.dataset.act = `mh-log-edit:${c.dataset.id}:${d.dataset.d}`;
  });
  show();
}

// the tracker calendar on the manhwa dashboard: which month shows (kept while the app is open) and the day you tapped
let dcalAt = null;
function dcalWire(v) {
  const c = v.querySelector('.mh-dc'); if (!c) return;
  const ms = [...c.querySelectorAll('.mh-dc-m')]; const max = ms.length - 1;
  let at = dcalAt == null ? max : Math.min(dcalAt, max);
  const [prev, next] = c.querySelectorAll('.mh-dc-btn'); const name = c.querySelector('.mh-dc-name'); const pick = c.querySelector('.mh-dc-pick');
  const show = () => { ms.forEach((m, i) => { m.hidden = i !== at; }); prev.disabled = at <= 0; next.disabled = at >= max; const [y, mo] = ms[at].dataset.ym.split('-').map(Number); name.textContent = `${MONTHS[mo - 1]} ${y}`; dcalAt = at; pick.textContent = 'tap a day to see what you read'; };
  c.querySelector('.mh-dc-nav').addEventListener('click', (e) => { const b = e.target.closest('.mh-dc-btn'); if (!b || b.disabled) return; at = Math.max(0, Math.min(max, at + Number(b.dataset.go))); show(); });
  c.querySelector('.mh-dc-ms').addEventListener('click', (e) => {
    const d = e.target.closest('.mh-dc-d'); if (!d) return;
    c.querySelectorAll('.mh-dc-d.sel').forEach((x) => x.classList.remove('sel')); d.classList.add('sel');
    const n = Number(d.dataset.n); const head = document.createElement('b'); head.textContent = `${fmt.dMMM(d.dataset.d)} · ${n} ${n === 1 ? 'chapter' : 'chapters'}`;
    const list = document.createElement('span'); list.textContent = d.dataset.r.split('\n').join('  ✦  ');
    pick.replaceChildren(head, list);
  });
  show();
}
