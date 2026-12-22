// Quote comments float above the page, next to their pill, instead of opening inside the card.
// Inside the column layouts the old pop-ups got cut off, landed at the top of the next column,
// or pushed the other cards about. Works for The Night Sky (li.qd-cmt) and book pages (details.q-comment).
let bubble = null, owner = null;
export const hideBubble = () => { bubble?.remove(); bubble = null; owner = null; };
// copies the comment's own elements (already built safely); nothing is ever re-read as HTML
const copyOf = (el) => { const src = el.matches('details') ? el.querySelector('.q-comment-content') : el; return src ? [...src.childNodes].map((n) => n.cloneNode(true)) : []; };
function anchorRect(el) {
  if (el.matches('details')) return el.querySelector('summary').getBoundingClientRect();
  const r = el.getBoundingClientRect();   // the Night Sky pill sits just under the (hidden) comment box
  return { top: r.bottom + 14, bottom: r.bottom + 48, left: r.left, width: r.width };
}
export function showBubble(el) {
  if (owner === el) return;
  hideBubble(); owner = el;
  bubble = document.createElement('div');
  bubble.className = 'qd-float';
  bubble.append(...copyOf(el));
  bubble.querySelector('.list-bullet')?.remove();
  document.body.append(bubble);
  const a = anchorRect(el), mid = a.left + a.width / 2;
  const w = bubble.offsetWidth, hgt = bubble.offsetHeight;
  const left = Math.max(10, Math.min(innerWidth - w - 10, mid - w / 2));
  // under the pill; only if there's no room below the screen's edge does it go above
  const fitsBelow = a.bottom + 12 + hgt < innerHeight - 8;
  bubble.style.setProperty('left', left + 'px');
  bubble.style.setProperty('top', (fitsBelow ? a.bottom + 12 : Math.max(8, a.top - hgt - 12)) + 'px');
  bubble.style.setProperty('--ax', (mid - left) + 'px');
  bubble.classList.toggle('below', fitsBelow);
  owner.classList?.add('qd-on');
}
const hit = (t) => t?.closest?.('li.qd-cmt') || t?.closest?.('details.q-comment > summary')?.parentElement || null;
if (!window.__qdFloat) {
  window.__qdFloat = true;
  // tap the pill: the comment opens under it; tap the pill again, or anywhere else, to close it
  document.addEventListener('click', (e) => {
    const el = hit(e.target);
    if (el) { e.preventDefault(); e.stopPropagation(); if (owner === el) { el.classList?.remove('qd-on'); hideBubble(); } else { owner?.classList?.remove('qd-on'); showBubble(el); } return; }
    if (owner && !e.target.closest?.('.qd-float')) { owner.classList?.remove('qd-on'); hideBubble(); }
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && owner) { owner.classList?.remove('qd-on'); hideBubble(); } });
  addEventListener('scroll', () => { owner?.classList?.remove('qd-on'); hideBubble(); }, true);
  addEventListener('hashchange', hideBubble);
}
