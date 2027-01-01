// What each of your Dataview queries works out from a book's properties,
// worked out once here so every page reads the same values.
import { lib, commit } from './store.js?v=202612011845';

// ---------------------------------------------------------------- dates
export const pad = (n, w = 2) => String(n).padStart(w, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => iso(new Date());
export const parse = (s) => { if (!s) return null; const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
export const dayMs = 86400000;
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / dayMs);
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MON = MONTHS.map((m) => m.slice(0, 3));
export const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WDL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const wdIdx = (d) => (d.getDay() + 6) % 7;   // Monday = 0
export const dayOfYear = (d) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / dayMs) + 1;
export const daysInYear = (y) => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365);
// Luxon formats your queries use
export const fmt = {
  // every date reads like 8th November 2026 (or 8th November when the year goes without saying)
  dMMM: (s) => { const d = parse(s); return d ? `${fmt.ord(d.getDate())} ${MONTHS[d.getMonth()]}` : ''; },
  dMMMy: (s) => fmt.long(s),
  dMMMMy: (s) => fmt.long(s),
  cccdLLL: (s) => { const d = parse(s); return d ? `${WD[wdIdx(d)]} ${fmt.ord(d.getDate())} ${MONTHS[d.getMonth()]}` : ''; },
  ord: (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'),
  long: (s) => { const d = parse(s); return d ? `${fmt.ord(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : ''; },
};
export const hm = (m) => { m = Math.round(m || 0); const h = Math.floor(m / 60); return `${h}h ${m - h * 60}m`; };
export const hmShort = (m) => { m = Math.round(m || 0); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
export const num = (n) => Number(n || 0).toLocaleString('en-GB');
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const r1 = (n) => Math.round(n * 10) / 10;
export const roman = (n) => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'][n - 1] || String(n);
export const uniq = (a) => [...new Set(a.filter((x) => x != null && x !== ''))];
export const sum = (a) => a.reduce((x, y) => x + (Number(y) || 0), 0);
export const avg = (a) => (a.length ? sum(a) / a.length : 0);
export const lc = (s) => String(s ?? '').toLowerCase();

// ---------------------------------------------------------------- books
export const books = () => lib().books;
// reading sessions for a book you can't remember: they count in every stat, but there's no book page
export const LOOSE_ID = '__loose';
export const looseBook = () => ({ id: LOOSE_ID, title: 'A book I can\'t remember', authors: [], genres: [], tropes: [], formats: [], reads: [], status: 'loose', log: lib().looseLog || [] });
export const shelfBooks = () => books().filter((b) => b.status !== 'trash');

let memo = new WeakMap();
export function R(b) {
  if (memo.has(b)) return memo.get(b);
  const st = b.status || 'tbr';
  // a read with only a finish date (often from an import) still counts: it's treated as started that day, and n marks
  // that its start isn't known, so it isn't shown or used for how long the read took
  const reads = (b.reads || []).filter((r) => r.start || r.end);
  const rgs = reads.map((r) => ({ s: r.start || r.end, e: r.end || '', n: !r.start }));
  const yrs = uniq(rgs.flatMap((g) => [g.s.slice(0, 4), g.e ? g.e.slice(0, 4) : null]));
  const last = rgs[rgs.length - 1] || null;
  const dS = last ? last.s : '';
  const dE = last ? last.e : '';
  const cp = Number(b.currentPage) || 0, tp = Number(b.totalPages) || 0;
  const pct = tp > 0 ? Math.round((cp / tp) * 100) : 0;
  const fm = lc((b.formats || []).join(' '));
  const flt = lc(b.flType || '');
  const isFL = fm.includes('fairyloot');
  const flSeq = isFL && (flt.includes('sequel') || (!flt && fm.includes('sequel')));
  const flSe = isFL && !flSeq && (flt.includes('general') || (!flt && (fm.includes('special') || fm.includes('non-sub'))));
  const flSub = isFL && !flSeq && !flSe;
  const log = (b.log || []).filter((l) => l.date);
  const mins = sum(log.map((l) => l.minutes));
  const logPages = sum(log.map((l) => l.pages));
  // listening: sessions marked how:'listen' carry the pages they covered as `heard`, not `pages`
  const lis = log.filter(isListen), heard = sum(lis.map((l) => l.heard)), lmins = sum(lis.map((l) => l.minutes));
  const aud = lis.length > 0 && (heard > logPages || logPages === 0);
  const pph = tp > 0 && mins > 0 && !lis.length ? Math.round((tp / mins) * 60) : 0;
  const se = b.series && !['standalone', 'series'].includes(lc(b.series)) ? b.series : '';
  const x = {
    b, id: b.id, name: b.title || 'Untitled', st, rgs, yrs, dS, dE, lastDate: dE || dS,
    cp, tp, pct, rr: rgs.filter((g) => g.e).length > 1 || !!b.reread, fv: !!b.fave,
    isFL, flSeq, flSe, flSub, flBox: (b.flBox || '').trim(), aus: (b.authors || []).filter(Boolean), se, sn: b.seriesNo ? String(b.seriesNo) : '',
    gs: (b.genres || []).filter(Boolean), ts: (b.tropes || []).filter(Boolean), fmts: (b.formats || []).filter(Boolean),
    rt: Number(b.rating) || 0, spc: Number(b.spice) || 0, cover: b.cover || null,
    tag: b.tagline || '', sum: splitParas(b.summary),
    age: b.age || '', pov: b.pov || '', rel: b.release || '', log, mins, logPages, pph, heard, lmins, aud, partAud: lis.length > 0 && !aud, narr: String(b.narrator || '').trim(), alen: Number(b.audioLength) || 0, spd: Number(b.speed) || 1, why: b.dnfWhy || '', moods: b.moods || [], dnfPg: Number(b.dnfPage) || 0,
  };
  memo.set(b, x);
  return x;
}
export const clearMemo = () => { memo = new WeakMap(); };

// all reading-log entries, with the book they belong to
// split writing into paragraphs (blank line or //). Bold, italic etc. opened in one paragraph and closed
// in a later one carry across, so **a whole run of paragraphs** works
export function splitParas(s, slashes = true) {
  const ps = String(s || '').split(slashes ? /\n\s*\n|\/\// : /\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  let open = [];
  return ps.map((p) => {
    const q = open.join('') + p, st = [];
    for (const m of q.matchAll(/\*\*\*|\*\*|__|~~|\+\+|\*|_/g)) {
      const t = m[0];
      if (t === '_' && /\w/.test(q[m.index - 1] || '') && /\w/.test(q[m.index + 1] || '')) continue;   // snake_case, not italics
      if (st.at(-1) === t) st.pop(); else st.push(t);
    }
    open = [...st];
    return q + [...st].reverse().join('');
  });
}
export const isListen = (l) => l && l.how === 'listen';
export function allLogs(filter) {
  const out = [];
  for (const b of [...books(), looseBook()]) for (const l of b.log || []) if (l.date && (!filter || filter(l))) out.push({ ...l, book: b, name: b.title || 'Untitled', pages: Number(l.pages) || 0, mins: Number(l.minutes) || 0, heard: Number(l.heard) || 0, lis: isListen(l) });
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// a finished read ends in the year (the year of the last read, like your queries)
export const endYear = (x) => (x.lastDate ? x.lastDate.slice(0, 4) : '');
export const finishedIn = (x, y) => x.st === 'finished' && x.dE && x.dE.slice(0, 4) === String(y);
export const finishedEver = (x, y) => x.rgs.some((g) => g.e && g.e.slice(0, 4) === String(y)) && x.st !== 'dnf';

// ---------------------------------------------------------------- authors, series, tags
export const authorInfo = (n) => (Object.hasOwn(lib().authors, n) && lib().authors[n]) || {};
export function authorNames() {
  return uniq([...books().flatMap((b) => b.authors || []), ...Object.keys(lib().authors)]).sort((a, b) => a.localeCompare(b));
}
export const seriesInfo = (n) => (Object.hasOwn(lib().series, n) && lib().series[n]) || {};
export function seriesNames() { return uniq(books().map((b) => R(b).se)).sort((a, b) => a.localeCompare(b)); }
export function tagNames(kind) { return uniq(books().flatMap((b) => b[kind] || [])).sort((a, b) => a.localeCompare(b)); }

// sort helper
export const by = (f, dir = 1) => (a, b) => { const x = f(a), y = f(b); return x < y ? -dir : x > y ? dir : 0; };

// the same tiny markdown your blurbs use: **bold**, *italic*, _italic_
export function inlineMd(s) {
  // returns [ [text, bold, italic], ... ] pieces; drawn by the caller
  const out = []; const re = /(\*\*|__)(.+?)\1|(\*|_)([^*_\s][^*_]*?)\3/g; let i = 0, m;
  const t = String(s || '');
  while ((m = re.exec(t))) { if (m.index > i) out.push([t.slice(i, m.index), 0, 0]); if (m[2] != null) out.push([m[2], 1, 0]); else out.push([m[4], 0, 1]); i = re.lastIndex; }
  if (i < t.length) out.push([t.slice(i), 0, 0]);
  return out;
}

// every reading tooltip has the same three lines: when · pages ✦ time · the books (✦ between them)
export function tipLines(when, pages, mins, books = []) {
  const p = Math.round(pages || 0), m = Math.round(mins || 0);
  const t = m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
  return [when, `${p} ${p === 1 ? 'page' : 'pages'}${m > 0 ? ` ✦ ${t}` : ''}`, uniq(books).join(' ✦ ')].filter(Boolean).join('\n');
}

// which read-through a logged day belongs to: the latest one whose window it falls in.
// A read-through's window opens the day after the previous one ended (or at its own start if that's missing),
// so chapters logged before you set "I'm on chapter" still count towards the read you're on now.
export function readOf(R, date) {
  for (let i = R.length - 1; i > 0; i--) { const p = R[i - 1]; if (p.end ? date > p.end : date >= R[i].start) return i; }
  return R.length ? 0 : -1;
}

// chapters out: the number you last set, plus one for every update day that has come round since (for an ongoing
// series you're reading or caught up on), so a weekly series moves on by itself on its day
let asOfSave = false;
// the day chapter k came out, as far as the app knows: chapters up to your "latest chapter" count from its "as of" date;
// later ones from the update day after it, a week apart
export function chapterOutOn(m, k) {
  const Lt = Number(m.latestChapter) || 0, asOf = m.latestAsOf || '';
  if (!asOf) return '';
  if (k <= Lt) return asOf;
  const wd = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].findIndex((d) => lc(m.updateDay).trim().startsWith(d)) + 1;
  if (!wd) return asOf;
  const first = (wd - 1 - (wdIdx(parse(asOf)) + 1) % 7 + 7) % 7;
  const d = parse(asOf); d.setDate(d.getDate() + 1 + first + 7 * (k - Lt - 1));
  return iso(d);
}
export function chaptersOut(m, today = todayISO()) {
  const Lt = Number(m.latestChapter) || 0;
  const wd = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].findIndex((d) => lc(m.updateDay).trim().startsWith(d)) + 1;
  // older series with no "as of" date: count from the last day you read it (or today if you never have), and keep that
  // date, so it isn't reset to "today" every time the app opens and new chapters never get added
  if (!m.latestAsOf && Lt > 0) {
    const last = (m.log || []).map((l) => l.date || '').filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d < today).sort().pop();
    m.latestAsOf = last || today;
    if (!asOfSave) { asOfSave = true; setTimeout(() => { asOfSave = false; commit(); }, 0); }
  }
  const asOf = m.latestAsOf || '';
  if (!Lt || !wd || !asOf || asOf >= today || lc(m.pubStatus || 'ongoing') !== 'ongoing' || ['finished', 'dropped', 'hiatus', 'tbr'].includes(m.shelf)) return Lt;
  const n = Math.round((parse(today) - parse(asOf)) / dayMs);   // days after asOf, up to and including today
  const first = (wd - 1 - (wdIdx(parse(asOf)) + 1) % 7 + 7) % 7;   // days from the day after asOf to the first update day
  return Lt + (n > first ? Math.floor((n - 1 - first) / 7) + 1 : 0);
}
