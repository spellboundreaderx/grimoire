// Small helpers. Everything a person types is put on the page as plain text
// (textContent), never as HTML, so a book title can't run code or break a page.

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') for (const [p, val] of Object.entries(v)) { if (val != null) el.style.setProperty(p, String(val)); }
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'text') el.textContent = v;
      else if (k === 'href') el.setAttribute('href', safeHref(v));
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'open') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else if (k instanceof Node) el.appendChild(k);
    else el.appendChild(document.createTextNode(String(k)));
  }
}
export const frag = (...kids) => { const f = document.createDocumentFragment(); add(f, kids); return f; };

// Only links inside the app, or ordinary web links, are allowed
export function safeHref(v) {
  const s = String(v || '');
  if (s.startsWith('#') || /^\?[a-z]+$/.test(s)) return s;
  try { const u = new URL(s); if (u.protocol === 'https:' || u.protocol === 'http:') return u.href; } catch {}
  return '#';
}
export function safeImg(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (s.startsWith('blob:') || /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s)) return s;
  try { const u = new URL(s); if (u.protocol === 'https:') return u.href; } catch {}
  return '';
}

export const svgNS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs, ...kids) {
  const el = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, String(v));
  for (const k of kids.flat()) if (k) el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const sum = (a) => a.reduce((x, y) => x + (Number(y) || 0), 0);
export const avg = (a) => (a.length ? sum(a) / a.length : 0);
export const uniq = (a) => [...new Set(a.filter(Boolean))];
export const byKey = (f, dir = 1) => (a, b) => { const x = f(a), y = f(b); return x < y ? -dir : x > y ? dir : 0; };
export const roman = (n) => { const m = [[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]; let r = ''; for (const [v, c] of m) while (n >= v) { r += c; n -= v; } return r; };
export const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;
export const fmtNum = (n) => Math.round(n).toLocaleString('en-GB');
export const round1 = (n) => Math.round(n * 10) / 10;

// ---------- dates (stored as YYYY-MM-DD, local) ----------
export const todayISO = () => iso(new Date());
export function iso(d) { const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; }
export function parse(s) { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); if (!y) return null; return new Date(y, (m || 1) - 1, d || 1); }
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
export const yearOf = (s) => (s ? Number(String(s).slice(0, 4)) : null);
export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export const MON = MONTHS.map((m) => m.slice(0, 3));
export function nice(s, withYear = true) { const d = parse(s); if (!d) return ''; return `${ord(d.getDate())} ${MONTHS_FULL[d.getMonth()]}${withYear ? ' ' + d.getFullYear() : ''}`; }
const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th');
export function dayOfYear(d = new Date()) { return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000); }
export const daysInYear = (y) => (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 366 : 365);
export function fmtTime(mins) { mins = Math.round(mins || 0); const hh = Math.floor(mins / 60), mm = mins % 60; return hh ? `${hh}h ${mm}m` : `${mm}m`; }

// ---------- stars + flames (your vault's drawn stars, real halves) ----------
// How far along the row of five to colour. Each star or flame sits in its own slot with a gap either side
// (the drawing is 28 wide: a star covers 4 to 24 of it, a flame about 7 to 21), so a part star has to fill
// part of the shape itself, not the gap beside it. Halves land in the middle either way; 4.2 or 3.7 now show too.
const EDGE = { star: [4 / 28, 24 / 28], flame: [7 / 28, 21 / 28] };
export function fillPct(v, kind = 'star') {
  v = clamp(Number(v) || 0, 0, 5);
  const whole = Math.floor(v), part = v - whole;
  if (part < 0.005) return `${whole * 20}%`;
  const [a, b] = EDGE[kind] || EDGE.star;
  return `${((whole + a + part * (b - a)) * 20).toFixed(2)}%`;
}
export function stars(r, cls = 'bs-stars', size) {
  const el = h('span', { class: cls, role: 'img', 'aria-label': r ? `${r} out of 5 stars` : 'not rated' });
  el.style.setProperty('--r', fillPct(r));
  if (size) el.style.fontSize = size + 'px';
  return el;
}
export function flames(sp, cls = 'bs-flames', size) {
  const el = h('span', { class: cls, role: 'img', 'aria-label': sp ? `${sp} out of 5 spice` : 'no spice' });
  el.style.setProperty('--s', fillPct(sp, 'flame'));
  if (size) el.style.fontSize = size + 'px';
  return el;
}

// a ✦ between fading lines
export const rule = (cls = 'v-rule') => h('div', { class: cls, 'aria-hidden': 'true' });
export const ct = (text, cls = 'v-ct') => h('div', { class: cls }, text);

export function toast(msg, undo = null) {
  let t = document.getElementById('v-toast');
  if (!t) { t = h('div', { id: 'v-toast', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(t); }
  t.textContent = msg;
  if (undo) t.append(' ', h('button', { type: 'button', class: 'v-undo', onclick: () => { undo(); t.classList.remove('on'); } }, 'undo'));
  t.classList.add('on');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), undo ? 5000 : 2600);
}

// shuffle that stays the same all day (the oracle's deck)
export function dailyShuffle(arr, salt = '') {
  let seed = 0; for (const c of todayISO() + salt) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { seed = (seed * 1103515245 + 12345) >>> 0; const j = seed % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
