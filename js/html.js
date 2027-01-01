// Safe HTML templates.
// Every value put into html`...` is escaped (so a book title or quote can never
// become HTML or code); only markup written in this app's own files is kept as
// markup. Inline styles are carried as data-s="--r:80%" and applied through the
// style API after parsing, because the page's security policy blocks style="".
import { safeImg, safeHref } from './util.js?v=202612011845';
import { coverURL } from './store.js?v=202612011845';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const isSafe = (v) => v instanceof Safe;

function val(v) {
  if (v == null || v === false || v === true) return '';
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map(val).join('');
  return esc(v);
}
export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += val(vals[i]) + strings[i + 1];
  return new Safe(out);
}
export const join = (arr, sep = '') => new Safe((arr || []).map(val).join(val(sep)));
export const none = new Safe('');
// for this app's own fixed markup only. It must be written as trusted`<svg …>` with nothing filled
// in, so no value (and nothing a person typed) can ever get through it unescaped.
export function trusted(strings, ...vals) {
  if (!Array.isArray(strings) || !Array.isArray(strings.raw) || vals.length) throw new Error('trusted`` only takes fixed markup');
  return new Safe(strings.join(''));
}

// a link target (#/route or https)
export const href = (v) => safeHref(v);
// a picture: web link, picture saved in Drive, or nothing
export function imgSrc(c) {
  if (!c) return '';
  if (typeof c === 'string') return safeImg(c);
  if (c.url) return safeImg(c.url);
  if (c.blob) return safeImg(c.blob);
  return '';
}
export const driveId = (c) => (c && typeof c === 'object' && c.driveId ? c.driveId : '');
export const hasPic = (c) => !!(imgSrc(c) || driveId(c));
// <img> for a cover: Drive pictures are filled in after the page is drawn
export function img(c, attrs = none) {
  const s = imgSrc(c), d = driveId(c);
  // extra attributes must come from html`` (values escaped) or trusted`` (fixed markup); plain text is ignored
  const at = isSafe(attrs) ? attrs : none;
  if (!isSafe(attrs) && attrs) console.warn('img(): attributes must be built with html``');
  // data-pic: a picture that shows the default instead of a broken-image box (while a Drive picture loads, or if a link stops working)
  if (s) return html`<img ${at} data-pic="1" src="${s}">`;
  if (d) return html`<img ${at} data-pic="1" data-cv="${d}" data-pm="1" src="${PIC_BLANK}" alt="">`;
  return none;
}
export const PIC_BLANK = 'img/pic-blank.svg';

// a manhwa cover: its own picture, or the moonlit sky when it has none (one that fails to load swaps to it too, see taptips.js)
export const MH_COVER = 'img/cover.svg';
export const mhImg = (c) => {
  if (!hasPic(c)) return html`<img alt="" data-mh="1" src="${MH_COVER}">`;
  const src = imgSrc(c), d = driveId(c);
  // a Drive picture shows the moonlit sky until it has loaded
  return src ? html`<img alt="" data-mh="1" data-pic="1" src="${src}">` : html`<img alt="" data-mh="1" data-pic="1" data-cv="${d}" src="${MH_COVER}">`;
};

// put markup into an element
export function mount(el, safe) {
  const t = document.createElement('template');
  t.innerHTML = String(safe);
  fix(t.content);
  el.replaceChildren(t.content);
}
export function toFragment(safe) {
  const t = document.createElement('template');
  t.innerHTML = String(safe);
  fix(t.content);
  return t.content;
}
function fix(root) {
  for (const e of root.querySelectorAll('[data-s]')) {
    for (const d of e.getAttribute('data-s').split(';')) {
      const i = d.indexOf(':');
      if (i > 0) e.style.setProperty(d.slice(0, i).trim(), d.slice(i + 1).trim());
    }
    e.removeAttribute('data-s');
  }
  for (const im of root.querySelectorAll('img[data-cv]')) {
    const id = im.getAttribute('data-cv');
    Promise.resolve(coverURL({ driveId: id })).then((u) => { if (!u) return; im.addEventListener('load', () => im.removeAttribute('data-pm'), { once: true }); im.src = u; }).catch(() => {});
  }
  for (const im of root.querySelectorAll('img')) {
    if (!im.hasAttribute('loading')) im.setAttribute('loading', 'lazy');
    im.setAttribute('referrerpolicy', 'no-referrer');
  }
  for (const a of root.querySelectorAll('a[href^="http"]')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
}
