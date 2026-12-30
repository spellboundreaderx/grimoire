// Tap a picture on a series page, book page, mood board or the Horizon to see it big.
// ‹ › (or arrow keys / swiping) move between the pictures in the same section.
import { h } from './util.js?v=202612011845';
import { act } from './actions.js?v=202612011845';

const ZONE = '.nightshade, .hh-pic, .up';
const GROUP = '.ns-char, .hh-pic, .wd-board, .el-div, .el-p, .el-pre, .el-table, .markdown-preview-sizer';

function zoomable(im) {
  if (!im || !im.closest(ZONE) || !(im.currentSrc || im.src) || im.closest('.v-zoom')) return false;
  // on the Horizon every cover enlarges, even one inside a link (the tile's title still opens the book),
  // except the tiny ones on the calendar's days: tapping a day opens that day
  if (im.closest('.up')) return !(im.closest('.up-days') && !im.closest('.up-pb'));
  return !im.closest('a[href]:not([href="#"])');
}
function captionFor(im) {
  if (im.alt) return im.alt.trim();
  // a cover on the Horizon: the book's title
  const up = im.closest('.up-tile, .up-row, .up-arow, .up-pb, .up-stall');
  if (up) {
    const t = up.querySelector('.up-tt, .up-rn a, .up-rn, .up-pt, .up-nt, .up-nn');
    const own = t && [...t.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();
    return own || t?.querySelector('a')?.textContent?.trim() || t?.textContent?.trim() || '';
  }
  // a picture in a relationship or companion chip: the person's name (without the little note after it)
  const chip = im.closest('.ns-rel > span, .ns-wiki-comp > span');
  if (chip) return [...chip.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();
  const holder = im.closest('.wd-pol, .ns-wiki, .ns-char, .ns-drg, .ns-den, .ns-lore, .ns-lp, td, .bc-cover');
  if (!holder) return '';
  // the character's or member's own name comes first; a fold's label ("Relationships & bio") only if there's nothing better
  for (const sel of ['.ns-wiki-name', '.ns-name', '.ns-drg-name', '.ns-lore-name', 'span', 'summary']) {
    const t = holder.querySelector(sel)?.textContent?.trim(); if (t) return t;
  }
  return '';
}

let box = null;
function close() { box?.remove(); box = null; document.removeEventListener('keydown', onKey); }
function onKey(e) {
  if (!box) return;
  if (e.key === 'Escape') close();
  else if (e.key === 'ArrowRight') box.step(1);
  else if (e.key === 'ArrowLeft') box.step(-1);
}

function open(list, start) {
  close();
  let i = start;
  const pic = h('img', { class: 'v-zimg', alt: '', referrerpolicy: 'no-referrer' });
  const cap = h('div', { class: 'v-zcap' });
  const count = h('div', { class: 'v-zcount' });
  const edit = h('button', { type: 'button', class: 'v-zedit' }, '✎ Edit this picture');
  const prev = h('button', { type: 'button', class: 'v-znav v-zprev', 'aria-label': 'Previous picture' }, '‹');
  const next = h('button', { type: 'button', class: 'v-znav v-znext', 'aria-label': 'Next picture' }, '›');
  const shut = h('button', { type: 'button', class: 'v-x v-zx', 'aria-label': 'Close' }, '✕');
  const show = () => {
    const it = list[i];
    pic.src = it.src; pic.alt = it.cap || 'Picture';
    cap.textContent = it.cap; cap.hidden = !it.cap;
    count.textContent = list.length > 1 ? `${i + 1} of ${list.length}` : '';
    edit.hidden = !it.edit;
    prev.hidden = next.hidden = list.length < 2;
  };
  box = h('div', { class: 'v-zoom', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Enlarged picture' },
    shut, prev, h('figure', { class: 'v-zfig' }, pic, cap, h('div', { class: 'v-zrow' }, count, edit)), next);
  box.step = (d) => { i = (i + d + list.length) % list.length; show(); };
  box.addEventListener('click', (e) => { if (e.target === box || e.target.classList.contains('v-zfig')) close(); });
  shut.addEventListener('click', close);
  prev.addEventListener('click', () => box.step(-1));
  next.addEventListener('click', () => box.step(1));
  edit.addEventListener('click', () => { const k = list[i].edit; close(); act(k); });
  let x0 = null;
  box.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) box.step(dx < 0 ? 1 : -1); });
  show();
  document.body.appendChild(box);
  document.addEventListener('keydown', onKey);
  shut.focus();
}

export function initZoom(view) {
  view.addEventListener('click', (e) => {
    const im = e.target.closest('img');
    if (!zoomable(im)) {
      const z = e.target.closest('[data-zedit]');   // a mood board card with no picture yet: edit it
      if (z) { e.preventDefault(); e.stopImmediatePropagation(); act(z.dataset.zedit); }
      return;
    }
    e.preventDefault(); e.stopImmediatePropagation();
    const group = im.closest(GROUP) || view;
    let imgs = [...group.querySelectorAll('img')].filter(zoomable);
    if (im.closest('.up')) imgs = [im];   // the Horizon: just the cover you tapped, no stepping through the others
    else if (group.matches('.ns-char')) {
      // a character card: only that character's own pictures (its portrait and gallery), each once. The little
      // faces in its relationships are other characters, so tapping one of those shows just that picture
      const CHIP = '.ns-rel > span, .ns-wiki-comp > span';
      if (im.closest(CHIP)) imgs = [im];
      else {
        const seen = new Set(), key = (x) => x.currentSrc || x.src;
        imgs = imgs.filter((x) => !x.closest(CHIP) && !seen.has(key(x)) && seen.add(key(x)));
      }
    }
    const list = imgs.map((x) => ({ src: x.currentSrc || x.src, cap: captionFor(x), edit: x.closest('[data-zedit]')?.dataset.zedit || '' }));
    const at = imgs.indexOf(im);
    open(list, Math.max(0, at >= 0 ? at : list.findIndex((x) => x.src === (im.currentSrc || im.src))));
  }, true);
}
