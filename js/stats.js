// Everything your Dataview queries used to work out, done straight from the library.
import { lib } from './store.js?v=202612011845';
import { daysBetween, yearOf, avg, sum, uniq, parse, todayISO, iso } from './util.js?v=202612011845';

export const STATUSES = [
  ['reading', 'Reading', '☾'], ['finished', 'Finished', '✓'], ['paused', 'Paused', '‖'],
  ['tbr', 'TBR', '✧'], ['dnf', 'DNF', '✘'], ['upcoming', 'Upcoming', '☽'],
];
export const statusName = (k) => (STATUSES.find((s) => s[0] === k) || [k, k])[1];

export const books = () => lib().books;
export const isReread = (b) => (b.reads || []).filter((r) => r.end).length > 1;

// one entry per finished read-through (a re-read counts again, like your archive)
export function finishedReads(year) {
  const out = [];
  for (const b of books()) {
    const reads = (b.reads || []).filter((r) => r.end);
    reads.forEach((r, i) => {
      const isLast = i === reads.length - 1;
      if (b.status === 'dnf' && isLast) return;
      if (year && yearOf(r.end) !== year) return;
      out.push({ book: b, start: r.start || r.end, end: r.end, days: Math.max(1, daysBetween(r.start || r.end, r.end) + 1), reread: i > 0 });
    });
  }
  return out.sort((a, b) => (a.end < b.end ? 1 : -1));
}
export const dnfs = (year) => books().filter((b) => b.status === 'dnf' && (!year || (b.reads || []).some((r) => yearOf(r.end || r.start) === year)));
export const lastRead = (b) => { const r = (b.reads || []).filter((x) => x.end); return r.length ? r[r.length - 1].end : ''; };
export const currentStart = (b) => { const r = b.reads || []; const open = r.filter((x) => !x.end); return open.length ? open[open.length - 1].start : (r.length ? r[r.length - 1].start : ''); };

export function yearsWithData() {
  const ys = new Set([new Date().getFullYear()]);
  for (const b of books()) for (const r of b.reads || []) { if (r.end) ys.add(yearOf(r.end)); if (r.start) ys.add(yearOf(r.start)); }
  return [...ys].filter(Boolean).sort((a, b) => b - a);
}

export function logEntries(year) {
  const out = [];
  for (const b of [...books(), { title: 'A book I can\'t remember', authors: [], log: lib().looseLog || [] }]) for (const l of b.log || []) if (!year || yearOf(l.date) === year) out.push({ ...l, book: b });
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}
export function pagesByDay(year) {
  const m = new Map();
  for (const l of logEntries(year)) {
    const e = m.get(l.date) || { pages: 0, mins: 0, books: new Set() };
    e.pages += Number(l.pages) || 0; e.mins += Number(l.minutes) || 0; e.books.add(l.book.title);
    m.set(l.date, e);
  }
  return m;
}

export function yearStats(year) {
  const fr = finishedReads(year);
  const rated = fr.filter((r) => r.book.rating > 0);
  const log = logEntries(year);
  const goal = Number(lib().settings.goals?.[year]) || 0;
  const firstAuthorYear = new Map();
  for (const r of finishedReads().slice().reverse()) for (const a of r.book.authors || []) if (!firstAuthorYear.has(a)) firstAuthorYear.set(a, yearOf(r.end));
  return {
    year, goal, reads: fr,
    count: fr.length,
    pages: sum(fr.map((r) => r.book.totalPages)),
    avgRating: avg(rated.map((r) => Number(r.book.rating))),
    avgSpice: avg(fr.filter((r) => r.book.spice > 0).map((r) => Number(r.book.spice))),
    faves: fr.filter((r) => r.book.fave).length,
    rereads: fr.filter((r) => r.reread).length,
    avgDays: avg(fr.map((r) => r.days)),
    dnf: dnfs(year).length,
    minutes: sum(log.map((l) => l.minutes)),
    logPages: sum(log.map((l) => l.pages)),
    newAuthors: [...firstAuthorYear.entries()].filter(([, y]) => y === year).length,
    byMonth: Array.from({ length: 12 }, (_, m) => fr.filter((r) => parse(r.end).getMonth() === m).length),
  };
}

// goal pace: how far ahead or behind of an even pace through the year
export function pace(st) {
  const now = new Date(), y = st.year;
  const frac = y < now.getFullYear() ? 1 : y > now.getFullYear() ? 0 : (now - new Date(y, 0, 1)) / (new Date(y + 1, 0, 1) - new Date(y, 0, 1));
  const expected = st.goal * frac;
  return { expected, diff: st.count - expected, left: Math.max(0, st.goal - st.count), pct: st.goal ? Math.min(100, (st.count / st.goal) * 100) : 0 };
}

export const reading = () => books().filter((b) => b.status === 'reading').sort((a, b) => (currentStart(a) < currentStart(b) ? 1 : -1));
export const progress = (b) => (b.totalPages ? Math.min(100, Math.round(((Number(b.currentPage) || 0) / b.totalPages) * 100)) : 0);

// pages a day lately, for "finish by" estimates
export function bookPace(b) {
  const start = currentStart(b);
  const log = (b.log || []).filter((l) => !start || l.date >= start);
  const pages = sum(log.map((l) => (Number(l.pages) || 0) + (Number(l.heard) || 0)));
  const rl = log.filter((l) => l.how !== 'listen'), rp = sum(rl.map((l) => l.pages)), mins = sum(rl.map((l) => l.minutes));
  const days = start ? Math.max(1, daysBetween(start, todayISO()) + 1) : 1;
  const perDay = pages / days;
  const left = Math.max(0, (Number(b.totalPages) || 0) - (Number(b.currentPage) || 0));
  return { perDay, perHour: mins ? (rp / mins) * 60 : 0, left, eta: perDay > 0 && left ? iso(new Date(Date.now() + Math.ceil(left / perDay) * 86400000)) : '' };
}

// ---------------------------------------------------------------- people + tags
export function allAuthors() {
  const m = new Map();
  for (const b of books()) for (const a of b.authors || []) { if (!m.has(a)) m.set(a, []); m.get(a).push(b); }
  for (const name of Object.keys(lib().authors)) if (!m.has(name)) m.set(name, []);
  return [...m.entries()].map(([name, bs]) => ({ name, books: bs, info: lib().authors[name] || {} })).sort((a, b) => a.name.localeCompare(b.name));
}
export function tagCounts(kind) {
  const m = new Map();
  for (const b of books()) for (const t of b[kind] || []) { if (!m.has(t)) m.set(t, []); m.get(t).push(b); }
  return [...m.entries()].map(([name, bs]) => ({ name, books: bs })).sort((a, b) => b.books.length - a.books.length || a.name.localeCompare(b.name));
}
export const allFormats = () => uniq(books().flatMap((b) => b.formats || [])).sort();
// genres / tropes you've used before, as suggestions. Books and manhwa keep separate lists, so manhwa tags never show up for books (and the other way round)
export const allTags = (kind, from = 'books') => uniq(from === 'manhwa' ? lib().manhwa.flatMap((m) => m[kind] || []) : books().flatMap((b) => b[kind] || [])).sort();

export function allSeries() {
  const m = new Map();
  for (const b of books()) if (b.series) { if (!m.has(b.series)) m.set(b.series, []); m.get(b.series).push(b); }
  return [...m.entries()].map(([name, bs]) => {
    bs.sort((a, b) => (parseFloat(a.seriesNo) || 0) - (parseFloat(b.seriesNo) || 0));
    const info = lib().series[name] || {};
    const read = bs.filter((b) => lastRead(b) && b.status !== 'dnf').length;
    const total = Math.max(Number(info.total) || 0, bs.length);
    let st = info.status;
    if (!st) st = bs.some((b) => b.status === 'reading') ? 'reading' : bs.some((b) => b.status === 'dnf') ? 'dnf' : read >= total && total ? 'complete' : read ? 'waiting' : bs.some((b) => b.status === 'paused') ? 'paused' : 'tbr';
    return { name, books: bs, total, read, status: st, avg: avg(bs.filter((b) => b.rating > 0).map((b) => b.rating)), spice: avg(bs.filter((b) => b.spice > 0).map((b) => b.spice)), authors: uniq(bs.flatMap((b) => b.authors || [])) };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
export const SERIES_ST = { reading: 'Reading', paused: 'Paused', waiting: 'Bookless void', tbr: 'TBR', complete: 'Complete', dnf: 'DNF' };
export const seriesKind = (n) => (n === 2 ? 'duology' : n === 3 ? 'trilogy' : n === 4 ? 'quartet' : 'series');

// ---------------------------------------------------------------- upcoming + sales
export function editionsAll() {
  const out = [];
  for (const b of books()) for (const e of b.editions || []) if (e.sale) out.push({ ...e, book: b });
  return out.sort((a, b) => (a.sale < b.sale ? -1 : 1));
}
export const editionState = (e) => (e.bought ? 'bought' : new Date(e.sale) < new Date() ? 'missed' : 'coming');
export function upcomingReleases() { return books().filter((b) => b.status === 'upcoming' && b.release).sort((a, b) => (a.release < b.release ? -1 : 1)); }
export function bellSales() {
  const win = Number(lib().settings.bellDays) || 5, now = new Date();
  return editionsAll().filter((e) => !e.bought && new Date(e.sale) > now && (new Date(e.sale) - now) / 86400000 <= win);
}
