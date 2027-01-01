// The Archive: the list of years (archive hub) and each year's grimoire (witch-archive),
// worked out from your books the way your yearly archive notes show them.
import { html, join, none, img, hasPic, mhImg } from '../html.js?v=202612011845';
import { note, B, L } from '../note.js?v=202612011845';
import { lib } from '../store.js?v=202612011845';
import { R, books, allLogs, todayISO, parse, iso, dayMs, MONTHS, MON, WD, WDL, wdIdx, daysInYear, uniq, by, sum, avg, r1, num, lc, authorInfo, fmt } from '../rows.js?v=202612011845';
import { tipLines } from '../rows.js?v=202612011845';
import { aLink, auLinks, fillPct, stars as starRow } from '../parts.js?v=202612011845';
import { heatCells } from './dashboard.js?v=202612011845';
import { moodColour, DNF_WHY } from '../extras.js?v=202612011845';
import { book as getBook } from '../store.js?v=202612011845';
import { seriesBooks, seriesState } from './series.js?v=202612011845';
import { M as mzRow } from './manhwa.js?v=202612011845';

// move a YYYY-MM-DD date by whole calendar days (safe across the clock changes, unlike adding 24 hours)
const addDays = (s, n) => { const d = parse(s); return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
const hmS = (m) => { m = Math.round(m || 0); return `${Math.floor(m / 60)}h ${m % 60}m`; };
export function archiveYears() {
  const ys = new Set();
  for (const l of lib().looseLog || []) if (l.date) ys.add(l.date.slice(0, 4));
  for (const b of books()) { for (const r of b.reads || []) { if (r.start) ys.add(r.start.slice(0, 4)); if (r.end) ys.add(r.end.slice(0, 4)); } for (const l of b.log || []) if (l.date) ys.add(l.date.slice(0, 4)); }
  ys.add(String(new Date().getFullYear()));
  return [...ys].sort().reverse();
}

export function archiveHub() {
  const now = String(new Date().getFullYear());
  return note({ cls: 'bs-page', blocks: [B.div(html`<div class="ya"><div class="ya-ttl">The Archive</div><div class="ya-sub">every year, kept</div><div class="ya-grid">${archiveYears().map((y) => html`<a class="internal-link ya-y${y === now ? ' now' : ''}" href="${L.archive(y)}"><span class="ya-k">Year of</span><span class="ya-n">${y}</span><span class="ya-books"><b>${booksIn(y)}</b> ${booksIn(y) === 1 ? 'book' : 'books'} read</span></a>`)}</div></div>`)] });
}

// everything one year adds up to
// the year's book boxes: what the subscriptions, sub sequels and general sales cost, each box's books
// month by month (from the Box month on a Fairyloot subscription book), and how they rated
function boxesPanel(Y) {
  const y = String(Y), now = new Date(), curYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const subs = lib().subs || [], skips = lib().skips || [], sold = lib().boxSold || [];
  const all = books().map(R).filter((x) => x.st !== 'trash');
  const avgR = (L2) => { const r = L2.filter((x) => x.rt > 0); return r.length ? avg(r.map((x) => x.rt)) : 0; };
  const isRead = (x) => x.st === 'finished';
  // which subscription a box book belongs to: the one whose name holds its Fairyloot box ("Romantasy" → "Fairyloot — Romantasy")
  const subOf = (bx) => { const k = lc(bx).trim(); if (!k) return subs.length === 1 ? subs[0].box : 'Fairyloot'; const s = subs.find((q) => lc(q.box) === k) || subs.find((q) => lc(q.box).includes(k)); return s ? s.box : `Fairyloot — ${bx}`; };
  const boxBooks = all.filter((x) => x.flSub && /^\d{4}-\d{2}$/.test(x.b.boxMonth || '') && x.b.boxMonth.startsWith(y));
  // your subscriptions show in this year and every year since, so you can tap in months you skipped before the app
  const firstY = Math.min(now.getFullYear(), ...[...all.filter((x) => x.flSub && /^\d{4}/.test(x.b.boxMonth || '')).map((x) => x.b.boxMonth), ...skips.map((k) => k.month || ''), ...sold.map((k) => k.month || '')].filter((m) => /^\d{4}/.test(m)).map((m) => Number(m.slice(0, 4))));
  const groups = uniq([...boxBooks.map((x) => subOf(x.flBox)), ...skips.filter((k) => (k.month || '').startsWith(y)).map((k) => k.box), ...sold.filter((k) => (k.month || '').startsWith(y)).map((k) => k.box), ...(Y >= firstY && Y <= now.getFullYear() ? subs.map((s) => s.box).filter(Boolean) : [])]);
  // money: boxes paid (from the first month there's any sign of that box), and editions bought with a sale that year
  let subMoney = 0, subCount = 0;
  for (const s of subs) {
    const mine = all.filter((x) => x.flSub && x.b.boxMonth && subOf(x.flBox) === s.box).map((x) => x.b.boxMonth);
    const marks = [...mine, ...skips.filter((k) => k.box === s.box).map((k) => k.month), ...sold.filter((k) => k.box === s.box).map((k) => k.month), s.skipStart || ''].filter((m) => /^\d{4}-\d{2}$/.test(m)).sort();
    const from = marks[0] || `${now.getFullYear()}-01`;
    for (let m = 1; m <= 12; m++) {
      const ym = `${y}-${String(m).padStart(2, '0')}`;
      if (ym < from || ym > curYm || skips.some((k) => k.box === s.box && k.month === ym)) continue;
      if (ym === curYm && (Number(s.day) || 1) > now.getDate()) continue;
      subMoney += Number(s.price) || 0; subCount++;
    }
  }
  const money = (v) => `£${(Math.round(v * 100) / 100).toFixed(2)}`;
  const priceOf = (e) => Number(String(e.paid ?? '').replace(/[^0-9.]/g, '')) || Number(String(e.price ?? '').replace(/[^0-9.]/g, '')) || 0;
  const eds = [...all.flatMap((x) => (x.b.editions || []).map((e) => ({ e, x }))), ...(lib().sets || []).map((e) => ({ e: { ...e, type: 'set' }, x: null }))]
    .filter(({ e }) => (e.bought || e.arrived || e.came) && String(e.sale || '').startsWith(y));
  const seq = eds.filter(({ e }) => lc(e.type).includes('sequel')), gen = eds.filter(({ e }) => !lc(e.type).includes('sequel'));
  const seqMoney = sum(seq.map(({ e }) => priceOf(e))), genMoney = sum(gen.map(({ e }) => priceOf(e)));
  if (!groups.length && !eds.length && !subCount) return none;
  const seqB = uniq(seq.map(({ x }) => x).filter(Boolean)), genB = uniq(gen.map(({ x }) => x).filter(Boolean));
  const big = (v, l) => html`<div><b>${v}</b><small>${l}</small></div>`;
  const tile = (l, v, s2) => html`<div class="tile"><div class="l">${l}</div><div class="rv">${v}</div><div class="l">${s2}</div></div>`;
  const rated = groups.map((g) => ({ g, a: avgR(boxBooks.filter((x) => subOf(x.flBox) === g)) })).filter((q) => q.a > 0).sort((a, b) => b.a - a.a);
  const everything = uniq([...boxBooks, ...seqB, ...genB]);
  const rd = (L2) => `${L2.filter(isRead).length} read`;
  const av = (L2) => (avgR(L2) ? ` · ★${r1(avgR(L2))}` : '');
  const recs = html`<div class="rec five">${tile('Highest rated box', rated.length ? rated[0].g : '—', rated.length ? `★${r1(rated[0].a)} average` : 'no ratings yet')}${tile('Sub sequels bought', String(seq.length), seqB.length ? `${rd(seqB)}${av(seqB)}` : '')}${tile('General sales', String(gen.length), genB.length ? `${rd(genB)}${av(genB)}` : '')}${tile('Box books', avgR(boxBooks) ? `★${r1(avgR(boxBooks))}` : '—', `${boxBooks.filter(isRead).length} of ${boxBooks.length} read`)}${tile('Everything', avgR(everything) ? `★${r1(avgR(everything))}` : '—', 'boxes, sequels and sales')}</div>`;
  const rows = groups.map((g) => {
    const mine = boxBooks.filter((x) => subOf(x.flBox) === g);
    const sk = skips.filter((k) => k.box === g && (k.month || '').startsWith(y)).length;
    const soldY = sold.filter((k) => k.box === g && (k.month || '').startsWith(y)), nBox = mine.length + soldY.length;
    const toSell = mine.filter((x) => x.b.sell === 'selling').length + soldY.filter((k) => k.state === 'selling').length;
    const a = avgR(mine);
    const cells = MON.map((mn, i) => {
      const ym = `${y}-${String(i + 1).padStart(2, '0')}`;
      const bk = mine.filter((x) => x.b.boxMonth === ym);
      // tap an empty month: skipped it, or it came and you sold the book
      const tap = `box-month:${encodeURIComponent(g)}:${ym}`;
      const sd = sold.find((k) => k.box === g && k.month === ym);
      if (!bk.length && sd) { const selling = sd.state === 'selling'; return html`<button type="button" class="wb-m wb-tap" data-act="${tap}" data-hint="Tap to change this month"><span class="wb-c sd${selling ? ' tosell' : ''}"><span>${selling ? 'to sell' : 'sold'}</span>${!selling && sd.sold !== '' && sd.sold != null ? html`<span class="wb-sdp">${money(Number(sd.sold) || 0)}</span>` : none}</span><b>${mn}</b>${sd.title ? html`<small>${sd.title}</small>` : none}<i class="wb-ur">${selling ? 'selling it' : 'sold on'}</i></button>`; }
      if (!bk.length && skips.some((k) => k.box === g && k.month === ym)) return html`<button type="button" class="wb-m wb-tap" data-act="${tap}" data-hint="Tap to change this month"><span class="wb-c sk">skipped</span><b>${mn}</b></button>`;
      if (!bk.length) return html`<button type="button" class="wb-m wb-tap" data-act="${tap}" data-hint="Skipped it, or sold the book? Tap to mark it"><span class="wb-c none"></span><b>${mn}</b></button>`;
      return html`${bk.map((x) => html`<a class="internal-link wb-m" href="${L.book(x.b)}"><span class="wb-c${isRead(x) ? ' rd' : ''}">${hasPic(x.cover) ? img(x.cover, html`alt=""`) : html`<i class="wb-nocv">✦</i>`}${isRead(x) ? html`<em>✓</em>` : none}${x.b.sell === 'selling' || x.b.sell === 'sold' ? html`<span class="wb-sell${x.b.sell === 'sold' ? ' done' : ''}">${x.b.sell === 'sold' ? (x.b.soldFor !== '' && x.b.soldFor != null ? `sold · ${money(Number(x.b.soldFor) || 0)}` : 'sold') : 'to sell'}</span>` : none}</span><b>${mn}</b><small>${x.name}</small>${isRead(x) && x.rt ? html`<span class="wb-st" data-hint="${x.rt} ★">${starRow(x.rt, 'bs-stars wb-stars')}</span>` : html`<i class="wb-ur">${isRead(x) ? 'read' : 'unread'}</i>`}</a>`)}`;
    });
    return html`<div class="wb-sub"><div class="wb-sh"><span class="wb-n">${g}</span><div class="wb-nums"><span><b>${nBox}</b>${nBox === 1 ? 'box' : 'boxes'}</span><span><b>${sk}</b>skipped</span>${toSell ? html`<span><b>${toSell}</b>to sell</span>` : none}<span><b>${mine.filter(isRead).length}/${mine.length}</b>read</span><span><b>${a ? `★${r1(a)}` : '—'}</b>average</span></div></div><div class="wb-strip">${cells}</div></div>`;
  });
  // also bought: sub sequels and general sales bought this year, as a small shelf in the order you bought them
  const alsoL = [...seq.map((q) => ({ ...q, k: 'Sub sequel' })), ...gen.map((q) => ({ ...q, k: q.e.type === 'set' ? 'Set' : 'Special ed.' }))].sort((a, b) => String(a.e.sale).localeCompare(String(b.e.sale)));
  const also = alsoL.length ? html`<div class="wb-sub wb-also"><div class="wb-sh"><span class="wb-n">Also bought in ${y}</span></div><div class="wb-strip">${alsoL.map(({ e, x, k }) => {
    const cv = hasPic(e.cover) ? e.cover : x && hasPic(x.cover) ? x.cover : null;
    const nm = x ? x.name : e.name || 'A set';
    const mo = /^\d{4}-\d{2}/.test(String(e.sale)) ? MON[Number(String(e.sale).slice(5, 7)) - 1] : '';
    const sellB = x && (x.b.sell === 'selling' || x.b.sell === 'sold') ? html`<span class="wb-sell${x.b.sell === 'sold' ? ' done' : ''}">${x.b.sell === 'sold' ? 'sold' : 'to sell'}</span>` : none;
    const inner = html`<span class="wb-c${x && isRead(x) ? ' rd' : ''}${x ? '' : ' rd'}">${cv ? img(cv, html`alt=""`) : html`<i class="wb-nocv">✦</i>`}${x && isRead(x) ? html`<em>✓</em>` : none}${sellB}</span><b>${mo || '—'}</b><small>${nm}</small><i class="wb-k">${k === 'Special ed.' ? 'special edition' : lc(k)}</i>${x ? (isRead(x) && x.rt ? html`<span class="wb-st" data-hint="${x.rt} ★">${starRow(x.rt, 'bs-stars wb-stars')}</span>` : html`<i class="wb-ur">${isRead(x) ? 'read' : 'unread'}</i>`) : html`<i class="wb-ur">${priceOf(e) ? money(priceOf(e)) : ''}</i>`}`;
    return x ? html`<a class="internal-link wb-m" href="${L.book(x.b)}">${inner}</a>` : html`<div class="wb-m">${inner}</div>`;
  })}</div></div>` : none;
  return html`<div class="card wa-boxes"><div class="ct">✦ The Book Boxes ✦</div><div class="sub">what ${y} cost, and what came through the door</div><div class="wb-big">${big(money(subMoney + seqMoney + genMoney), 'spent in all')}${big(money(subMoney), `subscriptions · ${subCount} ${subCount === 1 ? 'box' : 'boxes'}`)}${big(money(seqMoney), `sub sequels · ${seq.length}`)}${big(money(genMoney), `general sales · ${gen.length}`)}</div>${recs}${rows}${also}${groups.length ? none : html`<div class="sub wb-hint">Add a Box month to your Fairyloot subscription books to see each box here</div>`}</div>`;
}

export function yearData(Y) {
  const xs = books().map(R).filter((x) => x.st !== 'trash');
  const reads = [];
  for (const x of xs) x.rgs.forEach((g, i) => { if (g.e && g.e.startsWith(Y) && !(x.st === 'dnf' && i === x.rgs.length - 1)) reads.push({ x, g, first: i === 0 }); });
  const fin = reads.sort(by((r) => r.g.e, -1));
  const dnf = xs.filter((x) => x.st === 'dnf' && (x.dE || x.dS || '').startsWith(Y));
  const logs = allLogs((l) => l.date.startsWith(Y));
  const days = uniq(logs.filter((l) => l.pages > 0 || l.lis).map((l) => l.date.slice(0, 10))).sort();
  const firstYear = (x) => (x.rgs[0]?.s || '').slice(0, 4);
  const rated = fin.filter((r) => r.x.rt > 0), spiced = fin.filter((r) => r.x.spc > 0);
  const fins = uniq(fin.map((r) => r.x));
  return {
    fin, dnf, logs, days, fins,
    nRead: fin.length, nDnf: dnf.length, started: fin.length + dnf.length,
    nFave: fin.filter((r) => r.x.fv).length, nRe: fin.filter((r) => !r.first).length,
    nOld: fin.filter((r) => !r.first && r.x.fv && firstYear(r.x) < Y).length,
    pages: sum(logs.map((l) => l.pages)), mins: sum(logs.map((l) => l.mins)),
    len: fins.filter((x) => x.tp > 0).length ? Math.round(avg(fins.filter((x) => x.tp > 0).map((x) => x.tp))) : 0,
    rating: rated.length ? r1(avg(rated.map((r) => r.x.rt))) : 0, spice: spiced.length ? r1(avg(spiced.map((r) => r.x.spc))) : 0, nRated: rated.length,
    rated, spiced,
  };
}

export function archivePage(Y, side = '') {
  Y = String(Y || new Date().getFullYear());
  if (side === 'manhwa') return manhwaYearPage(Y);
  const PY = String(Number(Y) - 1);
  const D = yearData(Y), P = yearData(PY);
  const dl = (a, b, f = (v) => v, unit = '') => { const d = a - b; return html`<div class="dl ${d >= 0 ? 'p' : 'm'}">${d >= 0 ? '+' : '-'}${f(Math.abs(d))}${unit}<small>vs ${PY}</small></div>`; };
  const tile = (cls, g, v, l, tip, d) => html`<div class="tile ${cls}"${tip != null ? html` data-tip="${tip}"` : none}><span class="g">${g}</span><span class="v">${v}</span><span class="l">${l}</span>${d}</div>`;
  const rate = (d) => (d.started ? Math.round((d.nRead / d.started) * 100) : 0);
  const panel = (inner) => B.div(html`<div class="panel">${inner}</div>`);
  const parts = [];
  const add = (k, b) => parts.push([k, b]);
  // tooltips that add something the tiles don't already show
  const byRt = D.rated.slice().sort((a, b) => b.x.rt - a.x.rt);
  const rateTip = byRt.length > 1 ? `Highest: ${byRt[0].x.name} ★${byRt[0].x.rt}\nLowest: ${byRt.at(-1).x.name} ★${byRt.at(-1).x.rt}` : null;
  const hot = D.spiced.slice().sort((a, b) => b.x.spc - a.x.spc)[0];
  const spiceTip = hot ? `Spiciest: ${hot.x.name} · ${hot.x.spc} ${hot.x.spc === 1 ? "flame" : "flames"}` : null;
  const timed = D.logs.filter((l) => l.mins > 0 && !l.lis);
  const pph = sum(timed.map((l) => l.mins)) ? Math.round(sum(timed.map((l) => l.pages)) / sum(timed.map((l) => l.mins)) * 60) : 0;
  const speedTip = pph ? `About ${pph} pages an hour` : null;
  const dayMins = new Map(); for (const l of D.logs) { const k = l.date.slice(0, 10); dayMins.set(k, (dayMins.get(k) || 0) + (l.mins || 0)); }
  const wkAvg = (we) => { const v = [...dayMins].filter(([k]) => [0, 6].includes(parse(k).getDay()) === we).map(([, m]) => m); return v.length ? avg(v) : 0; };
  const hmT = (m) => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
  const wkTip = dayMins.size ? `Weekends ${hmT(wkAvg(true))} · weekdays ${hmT(wkAvg(false))}` : null;
  // the vow: the year's goal as a little stack of books growing towards a dotted goal line
  const vow = (() => {
    const goal = Number(lib().settings.goals?.[Y]) || 0, n = D.nRead;
    const going = Number(Y) >= new Date().getFullYear();
    const edit = (t) => html`<span class="wa-vow-edit" data-act="goal:${Y}" role="button" tabindex="0">${t}</span>`;
    if (!goal) return html`<div class="wa-vow none"><span class="wa-vow-h">The ${Y} vow</span><span class="wa-vow-sub">No goal for ${Y} yet · ${edit('set one')}</span></div>`;
    const met = n >= goal, pct = Math.round((n / goal) * 100);
    const ratio = Math.min(2, n / goal);                       // the stack stops growing at double the goal
    const base = 126, goalH = met ? 56 : 100, lineY = base - goalH;
    const height = Math.round(ratio * goalH), BK = 11;         // each little book is 10 tall with a 1px gap
    const nb = Math.max(n > 0 ? 1 : 0, Math.round(height / BK));
    const rnd = (k) => { const x = Math.sin((k + 1) * 9301 + Number(Y)) * 10000; return x - Math.floor(x); };
    const bks = []; for (let k = 0; k < nb; k++) {
      const y = base - (k + 1) * BK, w = 44 + Math.round(rnd(k) * 22), x = 60 - w / 2 + Math.round((rnd(k + 50) - 0.5) * 10);
      bks.push(html`<rect class="bk ${y + 10 <= lineY + 1 ? 'over' : 'b' + (k % 6 + 1)}" x="${x}" y="${y}" width="${w}" height="10" rx="2"/><line class="bl" x1="${x + 5}" y1="${y + 5}" x2="${x + w - 5}" y2="${y + 5}"/>`);
    }
    const topY = base - nb * BK;
    const crown = ratio >= 2 ? html`<path class="crown" d="M50 ${topY - 3} L48 ${topY - 13} L54 ${topY - 8} L60 ${topY - 15} L66 ${topY - 8} L72 ${topY - 13} L70 ${topY - 3} Z"/>` : n === goal ? html`<text class="spark" x="60" y="${topY - 4}">✦</text>` : none;
    const line = met ? (n > goal ? `${n - goal} over` : 'Right on target') : going ? `${goal - n} to go, so far` : `${goal - n} short, so close`;
    const svg = html`<svg class="wa-vow-stack${met ? ' met' : ''}" viewBox="0 0 120 130" role="img" aria-label="${n} of ${goal} books, ${pct}%"><line class="gl" x1="16" y1="${lineY}" x2="104" y2="${lineY}"/><text class="gn" x="108" y="${lineY + 4.5}">${goal}</text>${bks}${crown}</svg>`;
    return html`<div class="wa-vow${met ? ' met' : ''}"><div class="wa-vow-fig">${svg}<span class="wa-vow-pct">${pct}%</span><span class="wa-vow-of">${n} of ${goal}</span></div><div class="wa-vow-txt"><span class="wa-vow-h">The ${Y} vow</span><span class="wa-vow-line">${line}</span><span class="wa-vow-sub">${edit('change the goal')}</span></div></div>`;
  })();

  add('arcana', panel(html`<div class="ttl">✦ The ${Y} grimoire ✦</div><div class="moons">○ ◐ ● ◑ ○</div>${vow}<div class="card"><div class="ct">The arcana of the year</div><div class="sub">compared with ${PY} · hover a tile for more</div><div class="tiles six">${tile('i-books', '✦', D.nRead, 'Books read', null, dl(D.nRead, P.nRead))}${tile('i-finish', '✔', `${rate(D)}%`, 'Finish rate', `${D.nRead} finished out of ${D.started} started`, dl(rate(D), rate(P), (v) => v, '%'))}${tile('i-dnf', '✘', D.nDnf, 'DNF', null, dl(D.nDnf, P.nDnf))}${tile('i-fave', '♡', D.nFave, 'Favourites', `${D.nRead ? Math.round((D.nFave / D.nRead) * 100) : 0}% of finished books became a favourite`, dl(D.nFave, P.nFave))}${tile('i-reread', '↻', D.nRe, 'Re-reads', null, dl(D.nRe, P.nRe))}${tile('i-oldfave', '❥', D.nOld, 'Old faves revisited', 'favourites from another year, read again', dl(D.nOld, P.nOld))}${tile('i-pages', '❖', num(D.pages), 'Pages', null, dl(D.pages, P.pages, num))}${tile('i-time', '⧖', hmS(D.mins), 'Time logged', null, dl(D.mins, P.mins, hmS))}${tile('i-days', '✧', D.days.length, 'Days read', null, dl(D.days.length, P.days.length))}${tile('i-length', '❦', D.len, 'Avg book length', '', dl(D.len, P.len))}${tile('i-rating', '☾', D.rating || '—', 'Average rating', rateTip, dl(D.rating, P.rating, (v) => r1(v)))}${tile('i-spice', '♨', D.spice || '—', 'Average spice', spiceTip, dl(D.spice, P.spice, (v) => r1(v)))}</div></div>`));

  // the shelf of spines
  const spines = [...D.fin.map((r) => ({ x: r.x, k: r.g.e, dnf: false })), ...D.dnf.map((x) => ({ x, k: x.dE || x.dS, dnf: true }))].sort(by((s) => s.k, -1));
  add('shelf', panel(html`<div class="card"><div class="ct">The shelf</div><div class="sub">every spine, newest first</div><div class="shelf auto">${spines.map((s) => html`<a class="sp internal-link${s.dnf ? ' dnf' : s.x.fv ? ' fv' : ''}${!s.dnf && s.x.rr ? ' rr' : ''}" href="${L.book(s.x.b)}" data-tip="${s.x.name}\n${s.x.aus.join(' & ')}${s.dnf ? ' [DNF]' : ''}">${s.x.name}</a>`)}</div><div class="key"><span>♡ fv = favourite</span><span>dnf = did not finish</span><span>rr = re-read (silver band)</span></div></div>`));

  if (D.fin.length) {
    const first = D.fin[D.fin.length - 1], last = D.fin[0];
    const end = (r, lab, cls) => html`<div class="wa-end${cls}">${hasPic(r.x.cover) ? img(r.x.cover) : none}<div><small>${lab} · ${fmt.dMMM(r.g.e)}</small>${aLink(L.book(r.x.b), r.x.name)}</div></div>`;
    add('ends', panel(html`<div class="card"><div class="ct">Bookends</div><div class="wa-ends">${end(first, 'first finished', '')}<span class="wa-line">✦</span>${end(last, 'latest finished', ' r')}</div></div>`));
  }

  // moon calendar
  const tdy = todayISO();
  const hc = heatCells(Y, tdy);
  add('moon', panel(html`<div class="card"><div class="ct">The moon calendar ${Y}</div><div class="sub">${hc.days} days read</div><div class="mo">${hc.months.map((m) => html`<span data-s="left:${m.left}%"><b>${m.n}</b><i>${m.n.slice(0, 1)}</i></span>`)}</div><div class="heat">${Array.from({ length: hc.lead }, () => html`<i class="h b"></i>`)}${hc.cells.map((c) => html`<i class="h h${c.lvl}${c.fut ? ' hf' : ''}" data-tip="${c.tip.replace(/ ✦ nothing read$/, ' ✦ nothing read')}"></i>`)}</div><div class="hl"><span></span><span>less <i class="h" data-tip="Nothing read"></i> <i class="h h1" data-tip="Under 1h"></i> <i class="h h2" data-tip="1h to 2h"></i> <i class="h h3" data-tip="2h to 3h"></i> <i class="h h4" data-tip="3h to 4h"></i> <i class="h h5" data-tip="4h or more"></i> more</span></div></div>`));

  // the rhythm
  const rhythm = (d) => {
    const ds = d.days; const runs = []; let run = [];
    for (const k of ds) { if (run.length && Math.round((parse(k) - parse(run[run.length - 1])) / dayMs) === 1) run.push(k); else { if (run.length) runs.push(run); run = [k]; } }
    if (run.length) runs.push(run);
    const lr = runs.reduce((a, r) => (r.length > a.length ? r : a), []);
    let dry = { n: 0, a: '', b: '' };
    for (let i = 1; i < ds.length; i++) { const gap = Math.round((parse(ds[i]) - parse(ds[i - 1])) / dayMs) - 1; if (gap > dry.n) dry = { n: gap, a: addDays(ds[i - 1], 1), b: addDays(ds[i], -1) }; }
    const byDay = new Map(); for (const l of d.logs) { const k = l.date.slice(0, 10); if (!byDay.has(k)) byDay.set(k, { p: 0, m: 0, b: [] }); const r = byDay.get(k); r.p += l.pages; r.m += l.mins; r.b.push(l.name); }
    const arr = [...byDay.entries()];
    const mar = arr.reduce((a, e) => (e[1].m > (a?.[1].m ?? -1) ? e : a), null);
    const most = arr.reduce((a, e) => (e[1].p > (a?.[1].p ?? -1) ? e : a), null);
    const months = MONTHS.map((_, m) => { const L2 = d.logs.filter((l) => Number(l.date.slice(5, 7)) === m + 1); return { m, pages: sum(L2.map((l) => l.pages)), names: L2.map((l) => l.name), mins: sum(L2.map((l) => l.mins)), days: uniq(L2.map((l) => l.date.slice(0, 10))).length, books: d.fin.filter((r) => Number(r.g.e.slice(5, 7)) === m + 1).length }; });
    const busy = months.reduce((a, x) => (x.mins > a.mins ? x : a), months[0]);
    const spans = d.fin.filter((r) => !r.g.n).map((r) => ({ x: r.x, n: Math.round((parse(r.g.e) - parse(r.g.s)) / dayMs) + 1 }));
    return { byDay, lr, dry, mar, most, busy, ppd: ds.length ? Math.round(d.pages / ds.length) : 0, tpd: ds.length ? Math.round(d.mins / ds.length) : 0, quick: spans.reduce((a, s) => (!a || s.n < a.n ? s : a), null), long: spans.reduce((a, s) => (!a || s.n > a.n ? s : a), null) };
  };
  const rh = rhythm(D), rp = rhythm(P);
  const names = (e) => uniq(e[1].b).join(' & ');
  const rng = (a, b) => (a && b ? (a === b ? fmt.dMMMy(a) : `${fmt.dMMM(a)} to ${fmt.dMMMy(b)}`) : '');
  const dTip = (e) => (e ? tipLines(fmt.cccdLLL(e[0]), e[1].p, e[1].m, e[1].b) : '');
  const runTip = (days) => { if (!days.length) return ''; const rs = days.map((k) => rh.byDay.get(k)).filter(Boolean); return tipLines(rng(days[0], days[days.length - 1]), sum(rs.map((r) => r.p)), sum(rs.map((r) => r.m)), rs.flatMap((r) => r.b)); };
  add('rhythm', panel(html`<div class="card"><div class="ct">The Rhythm</div><div class="sub">compared with ${PY} · hover a tile for more</div><div class="tiles nine">${tile('i-streak', '✷', `${rh.lr.length} days`, 'Longest streak', rng(rh.lr[0], rh.lr[rh.lr.length - 1]), dl(rh.lr.length, rp.lr.length))}${tile('i-dry', '☽', `${rh.dry.n} days`, 'Longest dry spell', rh.dry.n ? `${fmt.dMMM(rh.dry.a)} to ${fmt.dMMM(rh.dry.b)}\nthe longest stretch without reading` : '', dl(rh.dry.n, rp.dry.n))}${tile('i-busy', '✶', rh.busy.mins ? MONTHS[rh.busy.m] : '—', 'Busiest month', tipLines(`${rh.busy.days} ${rh.busy.days === 1 ? 'day' : 'days'} read`, rh.busy.pages, rh.busy.mins), html`<div class="dl"><small>${rh.busy.books} ${rh.busy.books === 1 ? 'book' : 'books'}</small></div>`)}${tile('i-ppd', '❋', rh.ppd, 'Pages per reading day', speedTip, dl(rh.ppd, rp.ppd))}${tile('i-tpd', '⧖', hmS(rh.tpd).replace(/^0h /, ''), 'Time per reading day', wkTip, dl(rh.tpd, rp.tpd, hmS))}${tile('i-mara', '✺', rh.mar ? hmS(rh.mar[1].m) : '—', 'Marathon day', dTip(rh.mar), html`<div class="dl"><small>${rh.mar ? fmt.dMMM(rh.mar[0]) : ''}</small></div>`)}${tile('i-most', '✹', rh.most ? num(rh.most[1].p) : '—', 'Most pages in a day', dTip(rh.most), html`<div class="dl"><small>${rh.most ? fmt.dMMM(rh.most[0]) : ''}</small></div>`)}${tile('i-quick', '✵', rh.quick ? `${rh.quick.n} ${rh.quick.n === 1 ? 'day' : 'days'}` : '—', 'Quickest finish', rh.quick ? rh.quick.x.name : '', html`<div class="dl"><small>${rh.quick ? rh.quick.x.name : ''}</small></div>`)}${tile('i-long', '❂', rh.long ? `${rh.long.n} days` : '—', 'Longest to finish', rh.long ? rh.long.x.name : '', html`<div class="dl"><small>${rh.long ? rh.long.x.name : ''}</small></div>`)}</div></div>`));

  // the year's moods + why the DNFs were put down
  {
    const moodCount = {}; const perMonth = MONTHS.map(() => ({}));
    for (const r of D.fin) for (const m of r.x.moods || []) { moodCount[m] = (moodCount[m] || 0) + 1; const mi = Number(r.g.e.slice(5, 7)) - 1; perMonth[mi][m] = (perMonth[mi][m] || 0) + 1; }
    const top = Object.entries(moodCount).sort((a, b) => b[1] - a[1]).map(([m]) => m);
    const whys = {}; for (const x of D.dnf) if (x.why) whys[x.why] = (whys[x.why] || 0) + 1;
    const wl = Object.entries(whys).sort((a, b) => b[1] - a[1]);
    const dp = D.dnf.filter((x) => x.tp > 0 && (x.dnfPg || x.cp) > 0);
    const at = dp.length ? Math.round(dp.reduce((t, x) => t + (x.dnfPg || x.cp) / x.tp, 0) / dp.length * 100) : 0;
    const maxM = Math.max(1, ...perMonth.map((o) => Object.values(o).reduce((a, b) => a + b, 0)));
    const moodCard = top.length ? html`<div class="card"><div class="ct">The year's moods</div><div class="sub">mostly <b>${top[0].toLowerCase()}</b>${top[1] ? html` · then ${top[1].toLowerCase()}` : none}${top[2] ? html` and ${top[2].toLowerCase()}` : none}</div><div class="wa-mbar">${perMonth.map((o, m) => html`<div class="wa-mcol" data-tip="${MONTHS[m]}\n${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} · ${v}`).join('\n') || 'nothing finished'}">${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => html`<i data-s="height:${Math.round((v / maxM) * 110)}px;background:${moodColour(k)}"></i>`)}</div>`)}</div><div class="wa-mlab">${MON.map((m) => html`<span>${m[0]}</span>`)}</div><div class="wa-mleg">${top.slice(0, 6).map((m) => html`<span><i data-s="background:${moodColour(m)}"></i>${m}<small>${moodCount[m]}</small></span>`)}</div></div>` : none;
    const whyCard = wl.length ? html`<div class="card"><div class="ct">Why I put them down</div><div class="sub">${D.nDnf} ${D.nDnf === 1 ? 'book' : 'books'} did not finish${at ? ` · usually around ${at}% in` : ''}</div><div class="wa-why">${wl.map(([w, n]) => html`<div class="wa-wrow" data-tip="${w} · ${n} ${n === 1 ? 'book' : 'books'}\n${D.dnf.filter((x) => x.why === w).map((x) => x.name).join('\n')}"><span>${w}</span><span class="wa-wbar"><i data-s="width:${Math.round((n / wl[0][1]) * 100)}%"></i></span><b>${n}</b></div>`)}</div></div>` : none;
    if (top.length || wl.length) add('moods', panel(top.length && wl.length ? html`<div class="cols">${moodCard}${whyCard}</div>` : html`${moodCard}${whyCard}`));
  }

  // books + time by month
  const isPast = (m) => Number(Y) < new Date().getFullYear() || m <= new Date().getMonth();
  const byMonth = (d, f) => MONTHS.map((_, m) => f(d, m));
  const bN = byMonth(D, (d, m) => d.fin.filter((r) => Number(r.g.e.slice(5, 7)) === m + 1).length), bP = byMonth(P, (d, m) => d.fin.filter((r) => Number(r.g.e.slice(5, 7)) === m + 1).length);
  const tN = byMonth(D, (d, m) => sum(d.logs.filter((l) => Number(l.date.slice(5, 7)) === m + 1).map((l) => l.mins))), tP = byMonth(P, (d, m) => sum(d.logs.filter((l) => Number(l.date.slice(5, 7)) === m + 1).map((l) => l.mins)));
  const mb = (vals, prev, fmtV, tipV, cls = '') => html`<div class="mb" data-s="--max:${Math.max(1, ...vals, ...prev)}">${vals.map((v, m) => html`<div class="mcol${isPast(m) ? '' : ' f'}"><b>${isPast(m) ? fmtV(v) : html`&nbsp;`}</b><div class="ar" data-s="--v:${v};--p:${prev[m]}" data-tip="${MONTHS[m]}\n${tipV(v)}\n${PY}: ${tipV(prev[m])}${cls !== 't' && isPast(m) ? ` (${v - prev[m] >= 0 ? '+' : ''}${v - prev[m]})` : ''}"><i></i><u></u></div><span>${MON[m]}</span></div>`)}</div>`;
  add('months', panel(html`<div class="cols"><div class="card"><div class="ct">Books finished by month</div><div class="sub">dashed line: the same month in ${PY}</div>${mb(bN, bP, (v) => v, (v) => `${v} ${v === 1 ? 'book' : 'books'}`)}</div><div class="card"><div class="ct">Reading time by month</div><div class="sub">dashed line: the same month in ${PY}</div>${mb(tN.map((v) => r1(v / 60)), tP.map((v) => r1(v / 60)), (v) => `${Math.floor(v)}h`, (v) => hmS(v * 60), 't')}</div></div>`));

  // star chart: authors new this year
  const firstSeen = new Map();
  // only reads that are over count: a finished book, or one you put down (DNF). A book you're still reading doesn't make a new star yet
  const doneRead = (x, g) => !!g.e || x.st === 'dnf';
  for (const x of books().map(R)) for (const g of x.rgs) { if (!doneRead(x, g)) continue; const y = (g.e || g.s).slice(0, 4); for (const a of x.aus) if (!firstSeen.has(a) || y < firstSeen.get(a)) firstSeen.set(a, y); }
  const newAus = [...firstSeen.entries()].filter(([a, y]) => y === Y && !authorInfo(a).readBefore).map(([a]) => a);
  const newP = [...firstSeen.entries()].filter(([, y]) => y === PY).length;
  const dN = newAus.length - newP;
  add('stars', panel(html`<div class="card"><div class="ct">The star chart</div><div class="sub">authors new to you this year · hover a star to see what you read</div><div class="map"><div class="mc"><b>${newAus.length}</b><span>new stars</span><i><span data-s="color:${dN >= 0 ? '#C9B8F5' : '#F58AD0'}">${dN >= 0 ? '+' : ''}${dN} vs ${PY}</span></i></div><div class="sky auto">${newAus.map((a) => { const bs = books().map(R).filter((x) => x.aus.includes(a) && x.rgs.some((g) => doneRead(x, g) && (g.e || g.s).startsWith(Y))); const fv = authorInfo(a).fave || bs.some((x) => x.fv); return html`<a class="star internal-link${fv ? ' f' : ''}" href="${L.author(a)}" data-tip="${a}${fv ? ' ♡' : ''}\n${bs.map((x) => `• ${x.name}${x.st === 'dnf' ? ' [DNF]' : ''}`).join('\n')}"><i></i></a>`; })}</div></div><div class="key" data-s="margin-top:12px"><span class="sk-f">● favourite author or a favourite book, lit brighter</span></div></div>`));

  // pies
  // each donut: the books you finished or DNF'd that year, sorted by what they are. Middle = how many books it covers
  // mid = [number, label] for the middle; by default how many different ones you read
  // go = (value) => where tapping that row leads (the books of that kind read this year), or nothing
  const pie = (title, of, label, mid = null, max = 8, go = null) => {
    const vals = (x) => uniq((of(x) || []).map((v) => String(v || '').trim()).filter(Boolean));

    const list = yb(D).flatMap(vals), prevList = yb(P).flatMap(vals);
    const cnt = (l) => { const m = new Map(); for (const v of l) if (v) m.set(v, (m.get(v) || 0) + 1); return m; };
    const c = cnt(list), cp = cnt(prevList);
    const top = [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max);
    const t = sum(top.map((e) => e[1]));
    let s = 0;
    return html`<div class="card"><div class="ct">${title}</div><div class="sub">change vs ${PY}</div>${go && top.length ? html`<div class="mz-hint">tap one to see those books</div>` : none}<div class="pie"><div class="dn auto" data-s="--t:${t};--c:${mid ? mid[0] : c.size}"><svg viewBox="0 0 100 100">${top.map(([, n]) => { const el = html`<circle data-s="--n:${n};--s:${s}"></circle>`; s += n; return el; })}</svg><b><small>${mid ? mid[1] : label}</small></b></div><div class="leg auto">${top.map(([k, n]) => { const d = n - (cp.get(k) || 0); const to = go && go(k); return html`<span class="${to ? 'mz-lrow' : ''}" data-tip="${k} ✦ ${n} ${n === 1 ? 'book' : 'books'}">${to ? aLink(to, k, 'mz-lk') : k}<u><i class="lg-n">${n}</i>${t ? Math.round((n / t) * 100) : 0}%<b class="${d >= 0 ? 'p' : 'm'}">${d >= 0 ? '+' : '−'}${Math.abs(d)}</b></u></span>`; })}</div></div></div>`;
  };
  // the year's books: the ones you read (finished) and the ones you DNF'd. Never ones still being read
  const yb = (d) => [...d.fins, ...d.dnf.filter((x) => !d.fins.includes(x))];
  // series kind from the series itself (its type, or how many books it has): standalones sets count as standalones
  const kinds = new Map();
  const kindOf = (x) => { if (!x.se) return 'Standalone'; if (!kinds.has(x.se)) { const t = seriesState(x.se).tyL; kinds.set(x.se, t === 'Standalones' ? 'Standalone' : t === 'Duology' || t === 'Trilogy' ? t : 'Series'); } return kinds.get(x.se); };
  // Fairyloot split into which kind it was: the subscription box (and which box), a sub sequel, or a non-sub book
  const fl = (x) => (x.flSeq ? 'Fairyloot · Sub Sequel' : x.flSe || /special/i.test(x.flBox) ? 'Fairyloot · Special Edition' : `Fairyloot · ${x.flBox ? x.flBox + ' ' : ''}Subscription`);
  const got = (x) => x.fmts.map((f) => (/fairyloot/i.test(f) ? fl(x) : f));
  // books in an actual series: books filed under a Standalones set count as standalones, like the pie does
  const inSe = yb(D).filter((x) => kindOf(x) !== 'Standalone').length;
  add('genres', panel(html`<div class="cols four three">${pie('Genres', (x) => x.gs, 'genres', null, 8, (k) => L.genreY(k, Y))}${pie('Tropes', (x) => x.ts, 'tropes', null, 8, (k) => L.tropeY(k, Y))}${pie('Where I got them', got, 'places', null, 8, (k) => L.bindingsY(/^Fairyloot · Sub Sequel$/.test(k) ? 'Fairyloot (Sub Sequel)' : /^Fairyloot · Special Edition$/.test(k) ? 'Fairyloot (Special Edition)' : /^Fairyloot · /.test(k) ? 'Fairyloot (Subscription)' : k, Y))}${pie('Series and standalones', (x) => [kindOf(x)], '', [inSe, 'in a series'])}${pie('POV', (x) => [x.pov], 'POVs', null, 8, (k) => L.tropeY(/pov$/i.test(k) ? k : `${k} POV`, Y))}${pie('Age', (x) => [x.age], 'ages', null, 8, (k) => L.genreY(k, Y))}</div>`));

  // weekday, stars, spice
  const wk = (d) => WDL.map((_, i) => { const L2 = d.logs.filter((l) => wdIdx(parse(l.date)) === i); return { m: sum(L2.map((l) => l.mins)), p: sum(L2.map((l) => l.pages)), n: uniq(L2.map((l) => l.date.slice(0, 10))).length }; });
  const wD = wk(D), wP = wk(P);
  const wMax = Math.max(1, ...wD.map((w) => r1(w.m / 60)), ...wP.map((w) => r1(w.m / 60)));
  const rv = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map((v) => ({ v, n: D.fins.filter((x) => x.rt === v).length })).filter((r) => r.n);
  const sv = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5, 0].map((v) => ({ v, n: D.fins.filter((x) => x.spc === v).length })).filter((r) => r.n);
  add('weekday', panel(html`<div class="cols three"><div class="card"><div class="ct">By weekday</div><div class="sub">hours read · dashed line: ${PY}</div><div class="mb wa-small" data-s="--max:${wMax};grid-template-columns:repeat(7,minmax(0,1fr))">${wD.map((w, i) => html`<div class="mcol"><b>${Math.floor(w.m / 60)}h</b><div class="ar" data-s="--v:${r1(w.m / 60)};--p:${r1(wP[i].m / 60)}" data-tip="${WDL[i]}\n${w.n} days · ${hmS(w.m)} · ${num(w.p)} pages\n${PY}: ${hmS(wP[i].m)}"><i class="t"></i><u></u></div><span>${WD[i]}</span></div>`)}</div></div><div class="card"><div class="ct">Stars</div><div class="sub">average ${D.rating}★ · ${D.nRated} rated books</div><div class="mb wa-small" data-s="--max:${Math.max(1, ...rv.map((r) => r.n))};grid-template-columns:repeat(${Math.max(1, rv.length)},minmax(0,1fr))">${rv.map((r) => html`<div class="mcol"><b>${r.n}</b><div class="ar" data-s="--v:${r.n}" data-tip="${r.v}★ · ${r.n} ${r.n === 1 ? 'book' : 'books'}"><i></i></div><span>${r.v}★</span></div>`)}</div></div><div class="card"><div class="ct">Spice</div><div class="sub">average ${D.spice} · ${D.spice - P.spice >= 0 ? '+' : ''}${r1(D.spice - P.spice)} vs ${PY}</div><div class="mb wa-small" data-s="--max:${Math.max(1, ...sv.map((r) => r.n))};grid-template-columns:repeat(${Math.max(1, sv.length)},minmax(0,1fr))">${sv.map((r) => html`<div class="mcol"><b>${r.n}</b><div class="ar" data-s="--v:${r.n}" data-tip="Spice ${r.v} · ${r.n} ${r.n === 1 ? 'book' : 'books'}"><i class="s"></i></div><span>${r.v}<i class="wa-fl"></i></span></div>`)}</div></div></div>`));

  // hall of records
  const xsY = D.fins;
  const cntBy = (list) => { const m = new Map(); for (const v of list) m.set(v, (m.get(v) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const auC = cntBy(xsY.flatMap((x) => x.aus)); const topN = auC[0]?.[1] || 0; const topAus = auC.filter((e) => e[1] === topN).map((e) => e[0]);
  const withPg = xsY.filter((x) => x.tp > 0).sort(by((x) => x.tp));
  const gC = cntBy(xsY.flatMap((x) => x.gs))[0], tC = cntBy(xsY.flatMap((x) => x.ts))[0];
  const five = xsY.filter((x) => x.rt === 5);
  const rec = (l, v, s) => html`<div class="tile"><div class="l">${l}</div><div class="rv">${v}</div><div class="l">${s}</div></div>`;
  // ♛ the book of the year, from The Crowning
  {
    const cr = lib().crowning?.[Y]; const won = cr?.final ? getBook(cr.final) : null;
    if (won) {
      const xw = R(won); const lost = [cr.h1, cr.h2].find((id) => id && id !== cr.final); const lb = lost ? getBook(lost) : null;
      const pickM = Object.entries(cr.picks || {}).find(([, id]) => id === cr.final)?.[0];
      add('crown', panel(html`<div class="card"><div class="ct">♛ Book of the Year ♛</div><div class="sub">crowned in the final of the ${Y} bracket</div><div class="wa-crown">${hasPic(xw.cover) ? img(xw.cover, html`class="wa-ccv" alt=""`) : html`<span class="wa-ccv wa-ccv0">✦</span>`}<div><div class="wa-ck">The Crowning · ${Y}</div>${aLink(L.book(won.id), won.title, 'wa-cbig')}<div class="wa-csub">${auLinks(won.authors)}${pickM ? ` · ${MONTHS[Number(pickM) - 1]}'s pick` : ''}${lb ? ` · beat ${lb.title}` : ''}</div><a class="internal-link wa-cgo" href="#/crowning/${Y}">See the whole bracket ✦</a></div></div></div>`));
    }
  }
  add('hall', panel(html`<div class="card"><div class="ct">The Hall of Records</div><div class="sub">the extremes of the year</div><div class="rec five">${rec('Most read author', topAus.length ? topAus.map((a) => html`<a class="internal-link" href="${L.author(a)}" data-tip="${xsY.filter((x) => x.aus.includes(a)).map((x) => x.name).join('\n')}">${a}</a>`) : '—', topN ? `${topN} ${topN === 1 ? 'book' : 'books'} this year` : '')}${rec('Longest book', withPg.length ? aLink(L.book(withPg[withPg.length - 1].b), withPg[withPg.length - 1].name) : '—', withPg.length ? `${withPg[withPg.length - 1].tp} pages` : '')}${rec('Shortest book', withPg.length ? aLink(L.book(withPg[0].b), withPg[0].name) : '—', withPg.length ? `${withPg[0].tp} pages` : '')}${rec('Most read genre', gC ? aLink(L.genre(gC[0]), gC[0]) : '—', gC ? `${gC[1]} ${gC[1] === 1 ? 'book' : 'books'}` : '')}${rec('Most read trope', tC ? aLink(L.trope(tC[0]), tC[0]) : '—', tC ? `${tC[1]} ${tC[1] === 1 ? 'book' : 'books'}` : '')}</div>${five.length ? html`<div class="ct" data-s="margin-top:28px">Top rated</div><div class="sub">every 5★ read of ${Y}</div><div data-s="display:flex;flex-wrap:wrap;justify-content:center;gap:16px">${five.map((x) => html`<div data-s="width:160px"><div class="bc"><div class="fr">${hasPic(x.cover) ? img(x.cover) : none}</div><span class="bt">${aLink(L.book(x.b), x.name)}</span></div></div>`)}</div>` : none}</div>`));

  // series progress
  // series you read in this year, plus series where you DNF'd a book this year
  const dnfY = D.dnf.filter((x) => !xsY.includes(x));
  // a "Standalones" set isn't a series you can drop: a DNF there doesn't bring the set in or label it
  const isSolo = (name) => seriesState(name, seriesBooks(name)).tyL === 'Standalones';
  // standalone collections have no end to work towards, so they're left out here and just counted in the summary
  const soloY = uniq(xsY.map((x) => x.se).filter((n) => n && isSolo(n)));
  const soloBooks = xsY.filter((x) => x.se && soloY.includes(x.se)).length;
  const serY = uniq([...xsY.map((x) => x.se), ...dnfY.map((x) => x.se)].filter((n) => n && !isSolo(n)));
  const ser = serY.map((name) => {
    const rs = seriesBooks(name); const s = seriesState(name, rs);
    const readY = rs.filter((x) => xsY.includes(x)).map((x) => Number.parseFloat(x.sn) || 0);
    const dnfN = s.tyL === 'Standalones' ? [] : rs.filter((x) => dnfY.includes(x)).map((x) => Number.parseFloat(x.sn) || 0);
    const before = rs.some((x) => x.rgs.some((g) => g.e && g.e < `${Y}-01-01`));
    const done = rs.filter((x) => x.st === 'finished').length;
    const lastY = rs.flatMap((x) => x.rgs.map((g) => (g.e || g.s || '').slice(0, 4))).sort().pop();
    // how long the series is: only trusted when you've set it (or it's a duology / trilogy / quartet), so reading the
    // one book you own of a series of unknown length doesn't count as finishing it
    const known = !!(s.sp.booksInSeries || rs.some((x) => x.b.booksInSeries)) || ['Duology', 'Trilogy', 'Quartet'].includes(s.tyL);
    // a series you marked as dropped shows as dropped in the last year you read any of it
    // a series you've marked Bookless void (waiting for the next book) isn't finished, even when you've read every book out so far
    const kind = s.st === 'dnf' && lastY === String(Y) ? 'dnf' : s.st === 'complete' ? 'completed' : s.st === 'waiting' && !dnfN.length ? 'waiting' : known && done >= s.total && s.total > 0 ? 'completed' : dnfN.length ? 'dnf' : before ? 'continued' : 'started';
    const total = Math.max(s.total, ...readY, ...dnfN);
    return { name, au: uniq(rs.flatMap((x) => x.aus)), readY, dnfN, kind, total, known, done, tyL: s.tyL };
  });
  if (ser.length) {
    const c = (k) => ser.filter((s) => s.kind === k).length;
    add('series', panel(html`<div class="card"><div class="ct">Series progress</div><div class="sub">${c('started')} started · ${c('continued')} continued · ${c('completed')} completed${c('waiting') ? ` · ${c('waiting')} in the bookless void` : ''}${c('dnf') ? ` · ${c('dnf')} DNF'd` : ''}${soloBooks ? ` · plus ${soloBooks} ${soloBooks === 1 ? 'standalone' : 'standalones'} from ${soloY.length} ${soloY.length === 1 ? 'collection' : 'collections'}` : ''} · lit circles are the books read this year${ser.some((s) => s.dnfN.length) ? ', crossed ones the books you DNF\'d' : ''}</div><div class="wa-ser" data-s="--c:${Math.min(3, ser.length)}">${ser.map((s) => html`<div class="wa-sl"><span class="wa-kind">${s.tyL || '-'}</span><div class="wa-sn">${aLink(L.series(s.name), s.name)}</div><div class="wa-au">${join(s.au.map((a) => aLink(L.author(a), a)), ', ')}</div><div class="wa-dots">${Array.from({ length: Math.max(1, s.total) }, (_, i) => (s.readY.includes(i + 1) ? html`<i class="on">${i + 1}</i>` : s.dnfN.includes(i + 1) ? html`<i class="dnf" data-tip="DNF'd in ${Y}">${i + 1}</i>` : html`<i>${i + 1}</i>`))}</div><div class="wa-foot"><span class="wa-st ${s.kind}">${s.kind === 'dnf' ? "DNF'd" : s.kind === 'waiting' ? 'bookless void' : s.kind}</span><span class="wa-n">${s.done}/${s.known ? s.total : '?'}</span></div></div>`)}</div></div>`));
  }

  // devoured + savoured
  const paced = xsY.filter((x) => x.pph > 0);
  const bk = (x) => html`<div class="wa-bk">${x.fv ? html`<span class="wa-rib">♡</span>` : none}<div class="wa-cv">${hasPic(x.cover) ? img(x.cover) : none}</div><div class="wa-bt">${aLink(L.book(x.b), x.name)}</div><div class="wa-ba">${join(x.aus.map((a) => aLink(L.author(a), a)), ', ')}</div><div class="wa-stars" data-s="--r:${fillPct(x.rt)}" data-tip="${x.rt} stars"></div><div class="wa-pace">${x.pph} pages an hour</div><div class="wa-time">${hmS(x.mins)} to read</div></div>`;
  if (paced.length) add('devoured', panel(html`<div class="cols"><div class="card"><div class="ct">Devoured</div><div class="sub">your five fastest reads</div><div class="wa-bks">${paced.slice().sort(by((x) => -x.pph)).slice(0, 5).map(bk)}</div></div><div class="card"><div class="ct">Savoured</div><div class="sub">your five slowest reads</div><div class="wa-bks">${paced.slice().sort(by((x) => x.pph)).slice(0, 5).map(bk)}</div></div></div>`));

  // the page reads like the year's story: at a glance, when you read, how it felt, what you read, then manhwa
  // ---- the listening: only in a year you listened to something
  const LS = D.logs.filter((l) => l.lis);
  const audFin = D.fins.filter((x) => x.aud), partFin = D.fins.filter((x) => x.partAud);
  if (LS.length || audFin.length) {
    const hmL = (m) => { m = Math.round(m || 0); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`; };
    const sub = (t) => html`<div class="dl"><small>${t}</small></div>`;
    const lisM = sum(LS.map((l) => l.mins)), readM = sum(D.logs.filter((l) => !l.lis).map((l) => l.mins));
    const lp = lisM + readM ? Math.max(2, Math.round((lisM / (lisM + readM)) * 100)) : 100;
    const spdW = lisM ? sum(LS.map((l) => (Number(l.book.speed) || 1) * l.mins)) / lisM : 1;
    const spdT = `${Math.round(spdW * 100) / 100}×`;
    const saved = sum(LS.map((l) => Number(l.audio) || 0)) - sum(LS.filter((l) => Number(l.audio)).map((l) => l.mins));
    const nar = new Map(); LS.forEach((l) => { const n = String(l.book.narrator || '').trim(); if (n) { const e = nar.get(n) || { m: 0, b: new Set() }; e.m += l.mins; e.b.add(l.book); nar.set(n, e); } });
    const topN = [...nar].sort((a, b) => b[1].m - a[1].m)[0];
    const WDN = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
    const wk = Array(7).fill(0); LS.forEach((l) => { wk[(parse(l.date).getDay() + 6) % 7] += l.mins; });
    const wi = wk.indexOf(Math.max(...wk));
    const perDay = new Map(); LS.forEach((l) => { const k = l.date.slice(0, 10); perDay.set(k, (perDay.get(k) || 0) + l.mins); });
    const longest = [...perDay].sort((a, b) => b[1] - a[1])[0];
    const quick = D.fin.filter((r) => r.x.aud && r.g.s && r.g.e && !r.g.n).map((r) => ({ x: r.x, n: Math.round((parse(r.g.e) - parse(r.g.s)) / dayMs) + 1 })).sort((a, b) => a.n - b.n)[0];
    add('listen', panel(html`<div class="card wa-lis"><div class="ct">The listening</div><div class="sub">your ${Y} in audiobooks · listening counts toward your time and days</div>
<div class="wa-lis-bar" data-tip="${`read ${hmL(readM)}\nlistened ${hmL(lisM)}`}"><span class="wa-lis-r" data-s="--w:${100 - lp}"></span><span class="wa-lis-l" data-s="--w:${lp}"></span></div>
<div class="wa-lis-leg"><span><i class="wa-lis-r"></i>read · ${hmL(readM)}</span><span><i class="wa-lis-l"></i>listened · ${hmL(lisM)}</span></div>
<div class="tiles six">${tile('i-books', '♫', String(audFin.length), audFin.length === 1 ? 'Audiobook finished' : 'Audiobooks finished', audFin.length ? audFin.map((x) => x.name).join('\n') : null, sub(partFin.length ? `+${partFin.length} part-listened` : 'finished by ear'))}${tile('i-pages', '⧖', spdT, 'Usual speed', null, sub(saved > 0 ? `saved you ${hmL(saved)}` : 'at normal speed'))}${tile('i-fave', '❥', topN ? topN[0] : '—', 'Most heard narrator', topN ? `${hmL(topN[1].m)} listened` : 'add narrators on your books', sub(topN ? `${topN[1].b.size} ${topN[1].b.size === 1 ? 'book' : 'books'}` : ''))}${tile('i-busy', '✶', lisM ? WDN[wi] : '—', 'Listened most on', null, sub(lisM ? hmL(wk[wi]) : ''))}${tile('i-mara', '✺', longest ? hmL(longest[1]) : '—', 'Longest listen', null, sub(longest ? fmt.dMMM(longest[0]) : ''))}${tile('i-quick', '✵', quick ? `${quick.n} ${quick.n === 1 ? 'day' : 'days'}` : '—', 'Quickest listen', null, sub(quick ? quick.x.name : 'finish an audiobook'))}</div></div>`));
  }
  { const bx = boxesPanel(Y); if (bx !== none) add('boxes', panel(bx)); }
  const ORDER = ['arcana', 'listen', 'shelf', 'ends', 'moon', 'rhythm', 'months', 'weekday', 'stars', 'moods', 'crown', 'hall', 'devoured', 'genres', 'series'];
  // J1: a bar that sticks to the top as you scroll, one stop per part of the year's story
  const GROUPS = [['glance', 'Overview', ['arcana', 'listen']], ['shelf', 'Shelf', ['shelf', 'ends']], ['when', 'Calendar', ['moon', 'rhythm', 'months', 'weekday']], ['stars', 'Star chart', ['stars']], ['moods', 'Moods', ['moods']], ['records', 'Records', ['crown', 'hall', 'devoured']], ['boxes', 'Boxes', ['boxes']], ['what', 'Genres', ['genres', 'series']]]
    .filter(([, , ks]) => ks.some((k) => parts.some((x) => x[0] === k)));
  return { html: note({ cls: 'witch-archive', blocks: jumpBlocks(Y, false, GROUPS, parts) }), after: mixStacks };
}

// the books lying flat on the shelf. The theme colours spines in a fixed cycle and the stylesheet nudges each stacked book
// the same way, so every stack looked alike. Here each lying book gets one of the theme's own spine colours from its title
// (and a lighter or darker shade of it; DNF books keep their faded look), and every book above the bottom one sits 3-7px
// to the left or right (never more than 12px across a stack), in a pattern that differs from the stack before. Both come from the title, so a book looks the same every visit. Each stack
// then sits 4px from the standing books either side.
// upright spines: each grows just tall enough for its title on one line, up to the tallest the shelf used before
// (156px, clear of the fairy lights). A longer title goes onto two lines at the shortest height that keeps it to two,
// so that spine is a little thicker instead. Measured with a canvas in the spine's own font, so the page doesn't have
// to be laid out again and again.
const SPINE_MAX = 156;
function fitSpines(sps) {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx || !sps.length) return;
  // each theme can set its own limit (--sp-max on the shelf): the light theme's vines hang lower than the dark lights
  const cap = Number.parseFloat(getComputedStyle(sps[0].closest('.shelf') || sps[0]).getPropertyValue('--sp-max')) || SPINE_MAX;
  const unq = (c) => (c && c !== 'none' && c !== 'normal' ? c.replace(/^["']|["']$/g, '') : '');
  for (const e of sps) {
    const cs = getComputedStyle(e);
    const base = Number.parseFloat(cs.getPropertyValue('--h'));
    const txt = e.textContent.trim().replace(/\s+/g, ' ');
    if (!base || !txt) continue;
    ctx.font = cs.font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const w = (t) => ctx.measureText(t).width;
    const mark = unq(getComputedStyle(e, '::before').content);
    const extra = mark ? w(mark) + 6 : 0;
    const pad = Number.parseFloat(cs.paddingTop) + Number.parseFloat(cs.paddingBottom) + 6;
    const one = w(txt) + extra;
    let h;
    if (one + pad <= cap) h = Math.min(cap, Math.max(base, Math.ceil(one + pad)));
    else {
      const words = txt.split(' ');
      let best = one;
      for (let k = 1; k < words.length; k++) best = Math.min(best, Math.max(w(words.slice(0, k).join(' ')) + extra, w(words.slice(k).join(' '))));
      h = Math.min(cap, Math.max(base, Math.ceil(best + pad + 2)));
    }
    if (h !== base) e.style.setProperty('--h', `${h}px`);
  }
}

function mixStacks(v) {
  const sps = [...v.querySelectorAll('.shelf.auto .sp')];
  if (!sps.length) return;
  const lying = sps.map((e) => getComputedStyle(e).writingMode === 'horizontal-tb');
  fitSpines(sps.filter((e, i) => !lying[i]));
  const pal = [];
  for (const e of sps) {
    if (e.classList.contains('dnf')) continue;
    const cs = getComputedStyle(e);
    if (!pal.some((p) => p.bg === cs.backgroundColor)) pal.push({ bg: cs.backgroundColor, fg: cs.color });
    if (pal.length === 7) break;
  }
  const hash = (t) => { let n = 7; for (const ch of t) n = (n * 31 + ch.charCodeAt(0)) >>> 0; return n; };
  let lastPat = -1;
  for (let n = 0; n < sps.length; n++) {
    if (!lying[n] || lying[n - 1]) continue;
    let j = n; while (lying[j + 1]) j++;
    const st = sps.slice(n, j + 1);
    // colours
    // each book avoids every other colour in its stack and the standing books either side, and takes a slightly lighter
    // or darker shade of it, so stacks don't come out in matching colours
    if (pal.length > 1) {
      const near = [sps[n - 1], sps[j + 1]].filter(Boolean).map((e) => getComputedStyle(e).backgroundColor);
      const used = new Set(pal.map((p, i) => (near.includes(p.bg) ? i : -1)).filter((i) => i >= 0));
      for (const e of st) {
        if (e.classList.contains('dnf')) continue;
        const h = hash(e.textContent || '');
        let c = h % pal.length, tries = 0;
        while (used.has(c) && tries++ < pal.length) c = (c + 1) % pal.length;
        used.add(c);
        const shade = (h >>> 8) % 3;   // 0 as it is, 1 a touch lighter, 2 a touch darker
        const bg = shade === 0 ? pal[c].bg : `color-mix(in srgb, ${pal[c].bg} ${shade === 1 ? 86 : 84}%, ${shade === 1 ? '#fff' : '#000'})`;
        e.style.setProperty('background-color', bg); e.style.setProperty('color', pal[c].fg);
      }
    }
    // each stack gets one of six left/right patterns for the books above the bottom one, never the same pattern as the
    // stack before it, and its own spread of how far they move
    const PAT = [[1, -1, 1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [-1, 1, 1], [1, -1, -1]];
    const h0 = hash(st.map((e) => e.textContent || '').join('|'));
    let pi = h0 % PAT.length;
    if (pi === lastPat) pi = (pi + 1 + ((h0 >>> 4) % (PAT.length - 1))) % PAT.length;
    lastPat = pi;
    // books above the bottom one take up no room of their own (the stylesheet left the top one 7px, which could make it
    // wrap onto the next row by itself; the gaps below make room for whatever they stick out). Then note where the
    // stylesheet puts each one relative to the bottom book, since it nudges them a little itself
    for (const e of st) e.style.setProperty('margin-right', 'calc(var(--lw) * -1 - 3px)', 'important');
    st[0].style.removeProperty('margin-right');
    const x0 = st[0].getBoundingClientRect().left;
    const base = st.map((e) => e.getBoundingClientRect().left - x0);
    let prev = 0, prevSide = 0; const want = st.map(() => 0);
    st.forEach((e, k) => {
      if (!k) return;
      const h = hash(e.textContent || '');
      const side = PAT[pi][(k - 1) % 3];
      let m = 3 + ((h % 1000) / 1000) * 4;                                             // 3-7px
      if (side === prevSide && Math.abs(m - Math.abs(prev)) < 2.5) m = Math.abs(prev) + (Math.abs(prev) > 5 ? -2.5 : 2.5);
      const dx = side * m;
      prev = dx; prevSide = side;
      want[k] = dx;
    });
    // the whole stack never spreads more than 12px from its leftmost to its rightmost book
    const spread = Math.max(...want) - Math.min(...want);
    const fit = spread > 12 ? 12 / spread : 1;
    st.forEach((e, k) => { if (k) e.style.setProperty('left', (want[k] * fit - base[k]).toFixed(1) + 'px'); });
    // then set the gap either side to 4px (a touch more than the 3px between standing books). The shelf is worked through
    // in order, so fixing one stack only moves books after it, never one already fitted
    const GAP = 4;
    const sameRow = (a, b) => a && b && Math.abs(a.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom) < 3;
    const edges = () => { let L = 1e9, R = -1e9; for (const e of st) { const b = e.getBoundingClientRect(); L = Math.min(L, b.left); R = Math.max(R, b.right); } return [L, R]; };
    const pv = sps[n - 1];
    if (sameRow(pv, st[0])) {
      const g = edges()[0] - pv.getBoundingClientRect().right;
      const ml = parseFloat(getComputedStyle(st[0]).marginLeft) || 0;
      st[0].style.setProperty('margin-left', (ml + GAP - g).toFixed(1) + 'px');
    }
    const nx = sps[j + 1];
    if (sameRow(nx, st[0])) {
      const g = nx.getBoundingClientRect().left - edges()[1];
      const m2 = parseFloat(getComputedStyle(nx).marginLeft) || 0;
      nx.style.setProperty('margin-left', (m2 + GAP - g).toFixed(1) + 'px');
    }
    // a stack at the very start or end of a row: pull in any book that would hang past the shelf's edge
    const shelf = st[0].parentElement, sb = shelf.getBoundingClientRect(), scs = getComputedStyle(shelf);
    const lo = sb.left + (parseFloat(scs.paddingLeft) || 0) + 1, hi = sb.right - (parseFloat(scs.paddingRight) || 0) - 1;
    // at the start of a row the whole stack moves in (keeping its shape); at the end, a book that would hang over the
    // edge is tucked back in by the few pixels it hangs over
    const over = edges()[0] - lo;
    if (over < 0) { const ml = parseFloat(getComputedStyle(st[0]).marginLeft) || 0; st[0].style.setProperty('margin-left', (ml - over).toFixed(1) + 'px'); }
    for (const e of st.slice(1)) {
      const b = e.getBoundingClientRect();
      if (b.right > hi) e.style.setProperty('left', ((parseFloat(e.style.left) || 0) - (b.right - hi)).toFixed(1) + 'px');
    }
    n = j;
  }
}

// ---------------------------------------------------------------- the manhwa diary (a year's manhwa, kept apart from the books)
const mzLogs = (Y) => lib().manhwa.flatMap((m) => (m.log || []).filter((l) => (l.date || '').startsWith(Y + '-')).map((l) => ({ ...l, m, chapters: Number(l.chapters) || 0 })));
const mzChap = (Y) => sum(mzLogs(String(Y)).map((l) => l.chapters));
// books read in a year: the same number as the year's own "Books read" tile
const booksIn = (Y) => yearData(String(Y)).nRead;
// the jump bar (with the Books | Manhwa switch at its start when the year has any manhwa), then each part under its anchor
const mzIn = (Y) => mzLogs(Y).some((l) => l.chapters > 0);
function jumpBlocks(Y, onMz, GROUPS, parts) {
  const sw = onMz || mzIn(Y) ? html`<span class="wa-sw" role="group" aria-label="Books or manhwa"><a class="internal-link${onMz ? '' : ' on'}" href="${L.archive(Y)}"${onMz ? none : html` aria-current="page"`}>Books</a><a class="internal-link${onMz ? ' on' : ''}" href="${L.archive(Y)}/manhwa"${onMz ? html` aria-current="page"` : none}>Manhwa</a></span><span class="wa-sw-bar" aria-hidden="true"></span>` : none;
  // the year capsule: ‹ back a year, › forward, tap the year for all of them. Stays on the same side (books or manhwa)
  const ys = uniq([...archiveYears(), ...lib().manhwa.flatMap((m) => (m.log || []).map((l) => (l.date || '').slice(0, 4)))].filter((y) => /^\d{4}$/.test(y))).sort().reverse();
  const at = (y) => `${L.archive(y)}${onMz ? '/manhwa' : ''}`;
  const i = ys.indexOf(Y), older = ys[i + 1], newer = i > 0 ? ys[i - 1] : null;
  const step = (y, t, lab) => (y ? html`<a class="internal-link wa-yr-a" href="${at(y)}" aria-label="${lab} ${y}">${t}</a>` : html`<span class="wa-yr-a off" aria-hidden="true">${t}</span>`);
  const yr = html`<span class="wa-yr">${step(older, '‹', 'Back to')}<details class="wa-yr-d"><summary aria-label="Pick a year">${Y}<i aria-hidden="true">▾</i></summary><div class="wa-yr-m">${ys.map((y) => html`<a class="internal-link${y === Y ? ' on' : ''}" href="${at(y)}"${y === Y ? html` aria-current="page"` : none}>${y}</a>`)}</div></details>${step(newer, '›', 'On to')}</span><span class="wa-sw-bar" aria-hidden="true"></span>`;
  const jump = B.div(html`<nav class="wa-jump" aria-label="Jump to a part of the year">${yr}${sw}${GROUPS.map(([id, t]) => html`<button type="button" data-act="wa-jump:${id}" data-g="${id}">${t}</button>`)}</nav>`);
  wireYears();
  return [jump, ...GROUPS.flatMap(([id, , ks]) => [B.div(html`<span class="wa-anchor" id="wa-g-${id}"></span>`), ...ks.flatMap((k) => parts.filter((x) => x[0] === k).map((x) => x[1]))])];
}

// the year list closes when you tap anywhere else or press Esc
let yrWired = false;
function wireYears() {
  if (yrWired) return; yrWired = true;
  const shut = (keep) => document.querySelectorAll('.wa-yr-d[open]').forEach((d) => { if (d !== keep) d.open = false; });
  document.addEventListener('pointerdown', (e) => shut(e.target.closest && e.target.closest('.wa-yr-d')), true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(null); });
}
// the manhwa side of a year (#/archive/2026/manhwa): the same kind of page as the books, in chapters
function manhwaYearPage(Y) {
  const PY = String(Number(Y) - 1);
  const LG = mzLogs(Y).filter((l) => l.chapters > 0), LP = mzLogs(PY).filter((l) => l.chapters > 0);
  const panel = (inner) => B.div(html`<div class="panel">${inner}</div>`);
  const parts = []; const add = (k, b) => parts.push([k, b]);
  const GROUPS0 = [['glance', 'Overview', ['arcana', 'firsts']], ['shelf', 'Shelf', ['shelf']], ['when', 'Calendar', ['cal']], ['months', 'Months', ['months']], ['records', 'Records', ['hall', 'rereads']], ['what', 'Taste', ['taste', 'ratings']], ['still', 'Still reading', ['still']]];
  const page = () => ({ html: note({ cls: 'witch-archive mz-year', blocks: jumpBlocks(Y, true, GROUPS0.filter(([, , ks]) => ks.some((k) => parts.some((x) => x[0] === k))), parts) }) });
  if (!LG.length) { add('arcana', panel(html`<div class="ttl">✦ The ${Y} manhwa diary ✦</div><div class="card"><div class="sub">No manhwa chapters logged in ${Y} yet.</div></div>`)); return page(); }

  const stats = (L0) => { const ser = uniq(L0.map((l) => l.m)); const rated = ser.filter((m) => Number(m.rating) > 0); return { days: uniq(L0.map((l) => l.date)).sort(), ser, chap: sum(L0.map((l) => l.chapters)), rating: rated.length ? r1(avg(rated.map((m) => Number(m.rating)))) : 0, nRated: rated.length }; };
  const S = stats(LG), P = stats(LP);
  // "I'm on chapter 36" when you added a series: those chapters were read the year that read started, so they count
  // towards that year's chapters and the shelf (the calendar and months only show the days you logged)
  const before = (Y0) => { const mp = new Map(); for (const m of lib().manhwa) for (const r of m.reads || []) if ((r.start || '').startsWith(Y0) && Number(r.before) > 0) mp.set(m, (mp.get(m) || 0) + Number(r.before)); return mp; };
  const BF = before(Y), BP = before(PY);
  S.chap += sum([...BF.values()]); P.chap += sum([...BP.values()]);
  const reads = lib().manhwa.flatMap((m) => (m.reads || []).map((r) => ({ m, r })));
  const started = S.ser.filter((m) => (m.reads || []).some((r) => (r.start || '').startsWith(Y))).length;
  const first = !LP.length; // nothing logged the year before: no comparison to make
  const fin = reads.filter((x) => (x.r.end || '').startsWith(Y));
  const lastLog = (m) => (m.log || []).map((l) => l.date || '').sort().pop() || '';
  const dropped = S.ser.filter((m) => m.shelf === 'dropped' && lastLog(m).startsWith(Y)).length;
  const dl = (a, b, f = (v) => v) => { const d = a - b; return html`<div class="dl ${d >= 0 ? 'p' : 'm'}">${d >= 0 ? '+' : '-'}${f(Math.abs(d))}<small>vs ${PY}</small></div>`; };
  const tile = (cls, g, v, l, tip, d) => html`<div class="tile ${cls}"${tip ? html` data-tip="${tip}"` : none}><span class="g">${g}</span><span class="v">${v}</span><span class="l">${l}</span>${d}</div>`;
  const small = (t) => html`<div class="dl"><small>${t}</small></div>`;
  const nD = (n) => `${n} ${n === 1 ? 'day' : 'days'}`, nC = (n) => `${num(n)} ${n === 1 ? 'chapter' : 'chapters'}`;
  // the longest run of manhwa days
  let best = 0, bestEnd = '', run = 0, prev = '';
  for (const d of S.days) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; if (run > best) { best = run; bestEnd = d; } prev = d; }
  const bestStart = best ? addDays(bestEnd, -(best - 1)) : '';
  const streak = best > 1 ? `${fmt.dMMM(bestStart)} to ${fmt.dMMM(bestEnd)}` : best ? fmt.dMMM(bestEnd) : '';

  add('arcana', panel(html`<div class="ttl">✦ The ${Y} manhwa diary ✦</div><div class="moons">○ ◐ ● ◑ ○</div>
<div class="mz-hline">counted apart from your books · chapters, not pages</div>
<div class="card"><div class="ct">The arcana of the manhwa</div><div class="sub">${first ? 'your first year of manhwa' : `compared with ${PY}`} · hover a tile for more</div><div class="tiles six">${tile('i-pages', '✦', num(S.chap), 'Chapters read', `about ${Math.round(S.chap / Math.max(1, S.days.length))} chapters on a day you read`, first ? small('first year logged') : dl(S.chap, P.chap, num))}${tile('i-most', '❖', S.ser.length, 'Series read', `${started} started in ${Y}`, small(`${started} new`))}${tile('i-finish', '✔', fin.length, 'Series finished', fin.map((x) => x.m.title || 'Untitled').join('\n'), small(`${dropped} dropped`))}${tile('i-days', '✧', S.days.length, 'Manhwa days', null, first ? small('first year logged') : dl(S.days.length, P.days.length))}${tile('i-streak', '✷', nD(best), 'Longest streak', streak, small(streak))}${tile('i-rating', '☾', S.rating || '—', 'Average rating', `out of 10 · ${S.nRated} rated ${S.nRated === 1 ? 'series' : 'series'}`, first || !P.rating ? small('out of 10') : dl(S.rating, P.rating, (v) => r1(v)))}</div></div>`));

  // firsts and lasts: the first series you read this year, the last, and your newest find
  const byDate = [...LG].sort((a, b) => a.date.localeCompare(b.date));
  const fst = byDate[0], lst = byDate[byDate.length - 1];
  const finds = lib().manhwa.map((m) => ({ m, r: (m.reads || []).filter((r) => r.start).sort((a, b) => a.start.localeCompare(b.start))[0] })).filter((x) => x.r && x.r.start.startsWith(Y)).sort((a, b) => b.r.start.localeCompare(a.r.start));
  const mini = (lab, m, note2) => html`<div class="mz-mi">${m ? html`<a class="internal-link mz-mic" href="${L.manhwa(m)}" aria-hidden="true" tabindex="-1">${mhImg(m.cover)}</a>` : html`<span class="mz-mic"><span>✦</span></span>`}<span class="mz-mit"><small>${lab}</small><b>${m ? aLink(L.manhwa(m), m.title || 'Untitled') : '—'}</b><em>${note2}</em></span></div>`;
  add('firsts', panel(html`<div class="card"><div class="ct">Firsts and lasts</div><div class="sub">how your ${Y} in manhwa began and ended</div><div class="mz-minis">${mini('first read', fst.m, fmt.dMMM(fst.date))}${mini('newest find', finds[0] && finds[0].m, finds[0] ? `started ${fmt.dMMM(finds[0].r.start)}` : 'nothing new this year')}${mini(Number(Y) < new Date().getFullYear() ? 'last read' : 'latest read', lst.m, fmt.dMMM(lst.date))}</div></div>`));

  // the webtoon shelf: the five you read the most chapters of
  const byM = new Map(); LG.forEach((l) => byM.set(l.m, (byM.get(l.m) || 0) + l.chapters)); for (const [m, n] of BF) if (byM.has(m)) byM.set(m, byM.get(m) + n);
  const ranked = [...byM].sort((a, b) => b[1] - a[1] || String(a[0].title || '').localeCompare(String(b[0].title || '')));
  const SHL = { reading: 'still reading', caught: 'caught up', hiatus: 'on hiatus', finished: 'finished', dropped: 'dropped', tbr: 'to read' };
  const yrState = (m) => {
    const rs = m.reads || []; const f = rs.find((r) => (r.end || '').startsWith(Y)); if (f) return `finished in ${MONTHS[Number(f.end.slice(5, 7)) - 1]}`;
    if (m.shelf === 'dropped') return 'dropped';
    const st = rs.find((r) => (r.start || '').startsWith(Y)); if (st) return `started in ${MONTHS[Number(st.start.slice(5, 7)) - 1]}`;
    return SHL[mzRow(m).shelf] || '';
  };
  // polaroids like the ones on each manhwa's page: favourites get pink tape, a heart before the caption and a heart charm
  const pol = ([m, n]) => { const r = Number(m.rating) || 0; return html`<div class="mz-sp"><a class="internal-link mz-spol${m.fave ? ' fave' : ''}" href="${L.manhwa(m)}"><span class="mz-tape" aria-hidden="true"></span>${mhImg(m.cover)}<span class="mz-cap">${m.title || 'Untitled'}</span></a><div class="mz-meta"><span class="mz-pl">${m.platform || html`&nbsp;`}</span><span class="mz-r10${r ? '' : ' none'}">${r ? html`${r}<small>/10</small>` : 'not rated'}</span><b>${nC(n)}</b><span class="mz-st">${yrState(m)}</span></div></div>`; };
  add('shelf', panel(html`<div class="card"><div class="ct">The webtoon shelf</div><div class="sub">the ${Math.min(5, ranked.length) === 1 ? 'series' : `${Math.min(5, ranked.length)} series`} you read the most of</div><div class="mz-shelf sb sb4">${ranked.slice(0, 5).map(pol)}</div></div>`));

  // the calendar: lavender for manhwa (brighter for more chapters), split for days you read books too, faint pink for just books
  const hc = heatCells(Y, todayISO());
  const zDay = new Map(); for (const l of LG) { const e = zDay.get(l.date) || { n: 0, by: new Map() }; e.n += l.chapters; e.by.set(l.m, (e.by.get(l.m) || 0) + l.chapters); zDay.set(l.date, e); }
  for (const e of zDay.values()) e.t = [...e.by].map(([m, n]) => `${nC(n)} · ${m.title || 'Untitled'}`);
  const lv = (n) => (n >= 20 ? 4 : n >= 10 ? 3 : n >= 5 ? 2 : 1);
  let nm = 0, nx = 0, nk = 0;
  const cells = hc.cells.map((c) => {
    const z = zDay.get(c.k), b = c.lvl > 0;
    if (z && b) nx++; else if (z) nm++; else if (b) nk++;
    const cls = z ? ` ${b ? 'zx' : 'zm'} z${lv(z.n)}` : '';
    // the date and each manhwa's chapters; on a book day just a note that you read a book too, never the book itself
    const tip = z ? `${fmt.cccdLLL(c.k)}\n${z.t.join('\n')}${b ? '\n✦ and a book too' : ''}` : `${fmt.cccdLLL(c.k)}\nno manhwa`;
    return html`<i class="h${cls}${c.fut ? ' hf' : ''}" data-tip="${tip}"></i>`;
  });
  // the weekday you read the most manhwa on
  const WDN = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
  const wkOf = (d) => (parse(d).getDay() + 6) % 7;
  const mW = Array(7).fill(0); LG.forEach((l) => { mW[wkOf(l.date)] += l.chapters; });
  const mi = mW.indexOf(Math.max(...mW));
  const busy = html`<div class="mz-busy"><span><i class="mz-m"></i>manhwa read most on <b>${WDN[mi]}</b> · ${nC(mW[mi])}</span></div>`;
  const sw = (cls, t) => html`<i class="h ${cls}" aria-hidden="true"></i>${t}`;
  add('cal', panel(html`<div class="card mz-cal"><div class="ct">The manhwa calendar ${Y}</div><div class="sub">every day you read · brighter for more chapters · hover a day for more</div><div class="mo">${hc.months.map((m) => html`<span data-s="left:${m.left}%"><b>${m.n}</b><i>${m.n.slice(0, 1)}</i></span>`)}</div><div class="heat">${Array.from({ length: hc.lead }, () => html`<i class="h b"></i>`)}${cells}</div>
<div class="mz-leg"><span>just manhwa · ${nD(nm)} <em>fewer ${sw('zm z1', '')}${sw('zm z2', '')}${sw('zm z3', '')}${sw('zm z4', '')} more chapters</em></span><span>manhwa and a book · ${nD(nx)} <em>fewer ${sw('zx z1', '')}${sw('zx z2', '')}${sw('zx z3', '')}${sw('zx z4', '')} more chapters</em></span></div>
${busy}<div class="mz-hline">you opened a manhwa on ${nD(S.days.length)}${nx ? `, and on ${nx} of them you read a book too` : ''}</div></div>`));

  // chapters by month
  const isPast = (m) => Number(Y) < new Date().getFullYear() || m <= new Date().getMonth();
  const per = (L0) => MONTHS.map((_, i) => sum(L0.filter((l) => Number(l.date.slice(5, 7)) === i + 1).map((l) => l.chapters)));
  const cN = per(LG), cP = per(LP);
  add('months', panel(html`<div class="card"><div class="ct">Chapters by month</div><div class="sub">${first ? 'your first year of manhwa' : `dashed line: the same month in ${PY}`}</div><div class="mb" data-s="--max:${Math.max(1, ...cN, ...cP)}">${cN.map((v, m) => html`<div class="mcol${isPast(m) ? '' : ' f'}"><b>${isPast(m) ? v : html`&nbsp;`}</b><div class="ar" data-s="--v:${v};--p:${cP[m]}" data-tip="${MONTHS[m]}\n${nC(v)}\n${PY}: ${nC(cP[m])}"><i></i><u></u></div><span>${MON[m]}</span></div>`)}</div></div>`));

  // the hall of records
  const rec = (l, v, s2) => html`<div class="tile"><div class="l">${l}</div><div class="rv">${v}</div><div class="l">${s2}</div></div>`;
  const link = (m) => aLink(L.manhwa(m), m.title || 'Untitled');
  const binge = LG.reduce((a, l) => (!a || l.chapters > a.chapters ? l : a), null);
  const longest = S.ser.map((m) => { const x = mzRow(m); return [m, Math.max(x.L, x.cur)]; }).sort((a, b) => b[1] - a[1])[0];
  const quick = fin.filter((x) => x.r.start).map((x) => ({ m: x.m, n: Math.round((parse(x.r.end) - parse(x.r.start)) / dayMs) + 1 })).sort((a, b) => a.n - b.n)[0];
  const top = S.ser.filter((m) => Number(m.rating) > 0).sort((a, b) => Number(b.rating) - Number(a.rating))[0];
  const fave = lib().manhwa.filter((m) => m.fave && (m.faveOn || '').startsWith(Y)).sort((a, b) => (b.faveOn || '').localeCompare(a.faveOn || ''))[0];
  add('hall', panel(html`<div class="card"><div class="ct">The Hall of Records</div><div class="sub">the extremes of the year</div><div class="rec five">${rec('Most binged', binge ? link(binge.m) : '—', binge ? `${nC(binge.chapters)} on ${fmt.dMMM(binge.date)}` : '')}${rec('Longest series', longest && longest[1] ? link(longest[0]) : '—', longest && longest[1] ? nC(longest[1]) : '')}${rec('Quickest finish', quick ? link(quick.m) : '—', quick ? `finished in ${nD(quick.n)}` : 'nothing finished yet')}${rec('Highest rated', top ? link(top) : '—', top ? `${top.rating} / 10` : 'nothing rated yet')}${rec('New fave', fave ? link(fave) : '—', fave ? `since ${fmt.dMMM(fave.faveOn)}` : 'none this year')}</div></div>`));

  // rereads: favourites you went back to this year, and how many chapters you reread
  const rr = lib().manhwa.flatMap((m) => { const rs = (m.reads || []).filter((r) => r.start).sort((a, b) => a.start.localeCompare(b.start)); return rs.map((r, i) => ({ m, r, i })).filter((x) => x.i > 0 && ((x.r.start || '').startsWith(Y) || (x.r.end || '').startsWith(Y) || (x.r.start < Y && !x.r.end))); });
  if (rr.length) add('rereads', panel(html`<div class="card"><div class="ct">Rereads</div><div class="sub">${rr.length} ${rr.length === 1 ? 'series' : 'series'} you went back to in ${Y}</div><div class="mz-minis">${rr.map(({ m, r, i }) => { const n = sum(LG.filter((l) => l.m === m && l.date >= r.start && (!r.end || l.date <= r.end)).map((l) => l.chapters)); return mini(`${['', '2nd', '3rd'][i] || `${i + 1}th`} read`, m, `${nC(n)} reread${r.end ? ` · done ${fmt.dMMM(r.end)}` : ' · still going'}`); })}</div></div>`));

  // genres and tropes, by the series you read this year
  const pie = (title, key, kind, word) => {
    const cnt = (ms) => { const c = new Map(); for (const m of ms) for (const t of uniq([].concat(m[key] || []).map((v) => String(v || '').trim()).filter(Boolean))) c.set(t, (c.get(t) || 0) + 1); return c; };
    const c = cnt(S.ser), cp = cnt(P.ser);
    const tp = [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
    const t = sum(tp.map((e) => e[1])); let s = 0;
    return html`<div class="card"><div class="ct">${title}</div><div class="sub">by series read in ${Y}${first ? '' : ` · change vs ${PY}`}</div>${tp.length ? html`${kind ? html`<div class="mz-hint">tap one to see those series</div>` : none}<div class="pie"><div class="dn auto" data-s="--t:${t};--c:${c.size}"><svg viewBox="0 0 100 100">${tp.map(([, n]) => { const el = html`<circle data-s="--n:${n};--s:${s}"></circle>`; s += n; return el; })}</svg><b><small>${word}</small></b></div><div class="leg auto">${tp.map(([k, n]) => { const d = n - (cp.get(k) || 0); return html`<span class="mz-lrow" data-tip="${k} ✦ ${n} series">${kind ? aLink(L.mhTag(kind, k, Y), k, 'mz-lk') : html`<bdi class="mz-lk0">${k}</bdi>`}<u><i class="lg-n">${n}</i>${t ? Math.round((n / t) * 100) : 0}%${first ? none : html`<b class="${d >= 0 ? 'p' : 'm'}">${d >= 0 ? '+' : '−'}${Math.abs(d)}</b>`}</u></span>`; })}</div></div>` : html`<div class="sub">add some ${word} to your manhwa to see them here</div>`}</div>`;
  };
  add('taste', panel(html`<div class="cols">${pie('Genres', 'genres', 'genre', 'genres')}${pie('Tropes', 'tropes', 'trope', 'tropes')}</div>`));
  // how you rated the series you read this year: 10 down to 1, with your average
  const rts = S.ser.map((m) => Math.round(Number(m.rating) || 0)).filter((r) => r > 0);
  if (rts.length) { const mxR = Math.max(...Array.from({ length: 10 }, (_, i) => rts.filter((r) => r === 10 - i).length));
    add('ratings', panel(html`<div class="card"><div class="ct">How you rated them</div><div class="sub">${rts.length} rated ${rts.length === 1 ? 'series' : 'series'} you read in ${Y} · average <b>${r1(avg(rts))} / 10</b></div><div class="mz-rt">${Array.from({ length: 10 }, (_, i) => { const r = 10 - i; const ms = S.ser.filter((m) => Math.round(Number(m.rating) || 0) === r); return html`<div class="mz-rtr"><span class="mz-rtl">${r}</span><span class="mz-rtb"><i data-s="width:${ms.length ? Math.max(6, Math.round((ms.length / mxR) * 100)) : 0}%"></i></span><span class="mz-rtn">${ms.length || ''}</span><span class="mz-rtt">${ms.map((m) => m.title || 'Untitled').join(' · ')}</span></div>`; })}</div></div>`)); }

  // where you left off in each series you read this year
  const ORD = ['reading', 'caught', 'hiatus', 'finished', 'dropped', 'tbr'];
  const xs = S.ser.map(mzRow).sort((a, b) => ORD.indexOf(a.shelf) - ORD.indexOf(b.shelf) || a.name.localeCompare(b.name));
  const stc = { reading: 'continued', caught: 'continued', hiatus: 'started', finished: 'completed', dropped: 'dnf', tbr: 'started' };
  const sl = (x) => { const pct = x.shelf === 'finished' ? 100 : x.L > 0 ? Math.min(100, Math.round((x.cur / x.L) * 100)) : 0;
    return html`<div class="wa-sl"><span class="wa-kind">${x.ps}</span><div class="wa-sn">${link(x.m)}</div><div class="wa-au">${x.m.platform || ''}</div><div class="mz-prog" data-tip="${x.L > 0 ? `chapter ${x.cur} of ${x.L}` : `chapter ${x.cur} · add the latest chapter to see how far along`}"><i data-s="width:${pct}%"></i></div><div class="wa-foot"><span class="wa-st ${stc[x.shelf] || ''}">${SHL[x.shelf] || x.shelf}</span><span class="wa-n">ch ${x.cur}${x.L > 0 ? `/${x.L}` : ''}</span></div></div>`; };
  add('still', panel(html`<div class="card"><div class="ct">Where you left off</div><div class="sub">${xs.length} series you read in ${Y} · as things stand today</div><div class="wa-ser" data-s="--c:${Math.min(3, xs.length)}">${xs.map(sl)}</div></div>`));
  return page();
}

// ---------------------------------------------------------------- one manhwa genre / trope (#/manhwa/genre/Romance/2026)
// the year you came from first, then the rest of that genre or trope from other years
export function manhwaTagPage(kind, name, Y) {
  Y = /^\d{4}$/.test(String(Y || '')) ? String(Y) : String(new Date().getFullYear());
  const key = kind === 'trope' ? 'tropes' : 'genres', want = lc(String(name || '').trim());
  const ms = lib().manhwa.filter((m) => (m[key] || []).some((t) => lc(String(t).trim()) === want));
  const chIn = (m) => sum((m.log || []).filter((l) => (l.date || '').startsWith(Y + '-')).map((l) => Number(l.chapters) || 0));
  const inY = ms.map((m) => [m, chIn(m)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const rest = ms.filter((m) => !inY.some((x) => x[0] === m)).sort((a, b) => (b.fave ? 1 : 0) - (a.fave ? 1 : 0) || (Number(b.rating) || 0) - (Number(a.rating) || 0) || String(a.title || '').localeCompare(String(b.title || '')));
  const SH = { reading: 'reading', caught: 'caught up', hiatus: 'on hiatus', finished: 'finished', dropped: 'dropped', tbr: 'to read' };
  const pol = (m, sub) => html`<div class="mz-pol"><a class="internal-link mz-ph" href="${L.manhwa(m)}">${mhImg(m.cover)}<em>${m.title || 'Untitled'}</em></a><div class="l">${sub}</div></div>`;
  const panel = (inner) => B.div(html`<div class="panel">${inner}</div>`);
  const tot = sum(inY.map((x) => x[1])), label = kind === 'trope' ? 'trope' : 'genre';
  const blocks = [
    B.div(html`<div class="ttl">✦ ${name || 'Untitled'} ✦</div><div class="moons mz-tagsub">manhwa ${label} · ${ms.length} series · ${aLink(`#/archive/${Y}`, `← back to ${Y}`)}</div>`),
    inY.length ? panel(html`<div class="card"><div class="ct">Read in ${Y}</div><div class="sub">${inY.length} series · ${tot} ${tot === 1 ? 'chapter' : 'chapters'} this year</div><div class="mz-pols">${inY.map(([m, n]) => pol(m, `${n} ${n === 1 ? 'chapter' : 'chapters'}`))}</div></div>`) : null,
    rest.length ? panel(html`<div class="card"><div class="ct">The rest of your ${lc(name || '')}</div><div class="sub">from other years · or still waiting to be read</div><div class="mz-pols mz-rest">${rest.map((m) => pol(m, SH[m.shelf] || (m.shelf ? m.shelf : 'not this year')))}</div></div>`) : null,
    !ms.length ? panel(html`<div class="card"><div class="sub">No manhwa has this ${label} yet.</div></div>`) : null,
  ].filter(Boolean);
  return note({ cls: 'witch-archive mz-tagpage', blocks });
}
