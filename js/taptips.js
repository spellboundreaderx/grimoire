// Tooltips on phones and tablets.
// Every tooltip in the app opens on hover, which touch screens can't do. On a touch screen, the first tap on
// something with a tooltip shows it in a bubble; a second tap does what that thing normally does (follow the
// link, open the book…). Tapping anywhere else, scrolling or changing page closes the bubble.
// The bubble only ever copies plain text (data-tip) or nodes the app has already built safely (.wd-tipbox).

const touchOnly = () => matchMedia('(hover: none)').matches;
let bubble = null, current = null;

function hide(keep = false) {
  if (bubble) bubble.remove();
  bubble = null;
  if (!keep) current = null;   // scrolling only tucks the bubble away: the next tap on the same thing still goes through
}

// the element that owns a tooltip, if the tap landed on (or inside) one
function owner(target) {
  const el = target.closest?.('[data-tip], :has(> .wd-tipbox)');
  if (!el) return null;
  if (el.hasAttribute('data-tip') && el.getAttribute('data-tip').trim()) return el;
  return el.querySelector(':scope > .wd-tipbox') ? el : null;
}

function show(el) {
  hide();
  bubble = document.createElement('div');
  bubble.className = 'v-taptip';
  bubble.setAttribute('role', 'tooltip');
  const box = el.querySelector(':scope > .wd-tipbox');
  const said = (el.getAttribute('data-tip') || el.getAttribute('data-hint') || '').trim();
  if (said) bubble.textContent = said;
  else bubble.append(...[...box.childNodes].map((n) => n.cloneNode(true)));
  document.body.append(bubble);
  // sit above the thing that was tapped, or below it when there's no room; never off the sides of the screen
  const r = el.getBoundingClientRect(), b = bubble.getBoundingClientRect(), pad = 8;
  let top = r.top - b.height - 10;
  if (top < pad) top = Math.min(r.bottom + 10, innerHeight - b.height - pad);
  const left = Math.max(pad, Math.min(r.left + r.width / 2 - b.width / 2, innerWidth - b.width - pad));
  bubble.style.setProperty('top', `${Math.round(top)}px`);
  bubble.style.setProperty('left', `${Math.round(left)}px`);
  current = el;
}

document.addEventListener('click', (e) => {
  if (!touchOnly()) return;
  if (bubble && bubble.contains(e.target)) { hide(); return; }
  const el = owner(e.target);
  if (!el) { hide(); return; }
  if (el === current) { hide(); return; }   // second tap: let it do its normal thing
  e.preventDefault();
  e.stopPropagation();
  show(el);
}, true);

// data-hint: the same bubble on hover (or keyboard focus) with a mouse; on a touch screen a tap just does its job, for the places the CSS tooltips
// can't reach, such as pop-up forms. It's only ever plain text, and it never catches the pointer.
let hintTimer = 0;
const hintOf = (t) => t.closest?.('[data-hint]');
document.addEventListener('pointerover', (e) => {
  if (touchOnly() || e.pointerType === 'touch') return;
  const el = hintOf(e.target);
  if (!el || el === current) return;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { if (el.isConnected && el.matches(':hover')) { show(el); bubble.classList.add('v-hint'); } }, 350);
});
document.addEventListener('pointerout', (e) => {
  const el = hintOf(e.target);
  if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return;
  clearTimeout(hintTimer);
  if (current === el) hide();
});
document.addEventListener('focusin', (e) => {
  const el = hintOf(e.target);
  if (el && el.matches(':focus-visible')) { show(el); bubble.classList.add('v-hint'); }
});
document.addEventListener('focusout', (e) => { if (current && current === hintOf(e.target)) hide(); });
document.addEventListener('pointerdown', () => { clearTimeout(hintTimer); if (bubble && bubble.classList.contains('v-hint')) hide(); }, true);

addEventListener('scroll', () => hide(true), true);
addEventListener('resize', hide);
addEventListener('hashchange', hide);

// archive jump bar: light up the part of the year you're scrolled to
let jumpRaf = 0;
addEventListener('scroll', (e) => {
  const sc = e.target === document ? document.scrollingElement : e.target;
  if (jumpRaf) return;
  jumpRaf = requestAnimationFrame(() => {
    jumpRaf = 0;
    const bar = document.querySelector('.wa-jump'); if (!bar) return;
    const line = bar.getBoundingClientRect().bottom + 130;
    let on = '';
    document.querySelectorAll('.wa-anchor').forEach((a) => { if (a.getBoundingClientRect().top <= line) on = a.id.slice(5); });
    const all = document.querySelectorAll('.wa-anchor');
    if (sc && sc.scrollTop > 0 && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4 && all.length) on = all[all.length - 1].id.slice(5);
    if (bar.dataset.pick) on = bar.dataset.pick;   // you tapped a pill: it stays lit until you scroll yourself
    bar.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.g === (on || 'glance')));
    // on a phone the bar is one row you swipe: keep the lit stop in view
    const lit = bar.querySelector('button.on');
    if (lit && bar.scrollWidth > bar.clientWidth) { const want = lit.offsetLeft - (bar.clientWidth - lit.offsetWidth) / 2; if (Math.abs(bar.scrollLeft - want) > 4) bar.scrollLeft = want; }
  });
}, true);

// a picture that fails to load: manhwa covers show the moonlit sky, other covers and photos the empty-cover look (once, so it can't loop)
addEventListener('error', (e) => {
  const im = e.target; if (!(im instanceof HTMLImageElement) || im.dataset.fb) return;
  if (im.dataset.mh) { im.dataset.fb = '1'; im.src = 'img/cover.svg'; return; }
  // any other cover or photo whose link is broken: the app's empty-cover look instead of a broken-image box
  if (im.dataset.pic) { im.dataset.fb = '1'; im.dataset.pm = '1'; im.src = 'img/pic-blank.svg'; }
}, true);

// scrolling yourself (wheel, touch, keys) lets the jump bar follow the page again
for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, () => { const bar = document.querySelector('.wa-jump'); if (bar && bar.dataset.pick) delete bar.dataset.pick; }, { passive: true, capture: true });

// Love Notes: the corner buttons show once the mood pills have scrolled out of sight
let qdRaf = 0;
addEventListener('scroll', () => {
  if (qdRaf) return;
  qdRaf = requestAnimationFrame(() => {
    qdRaf = 0;
    const fab = document.querySelector('.qd-fab'); if (!fab) return;
    const pills = document.querySelector('.qd-pills');
    const gone = pills ? pills.getBoundingClientRect().bottom < 0 : false;
    fab.classList.toggle('show', gone);
    if (!gone) { const pop = document.getElementById('qd-fab-pop'); if (pop) pop.hidden = true; }
  });
}, true);

// genre / trope pages: the strip that hides cards behind the sticky header only shows once the header is actually stuck
let gtRaf = 0;
const gtCheck = () => { gtRaf = 0; document.querySelectorAll('.gt-head').forEach((h) => { const sc = h.closest('.markdown-preview-view'); const y = (sc ? sc.scrollTop : 0) || document.scrollingElement.scrollTop; h.classList.toggle('gt-stuck', y > 4 && h.getBoundingClientRect().top < 40); }); };
addEventListener('scroll', () => { if (!gtRaf) gtRaf = requestAnimationFrame(gtCheck); }, true);
addEventListener('hashchange', () => setTimeout(gtCheck, 300));

// manhwa collection opened from a diary tab (#/manhwa/shelf/finished): glide to that shelf
addEventListener('hashchange', () => {
  const m = location.hash.match(/^#\/manhwa\/shelf\/([a-z]+)$/); if (!m) return;
  let n = 0; const go = () => { const c = document.querySelector(`.callout[data-callout="mh-shelf"][data-callout-metadata="${m[1]}"]`); if (c) c.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); else if (n++ < 20) setTimeout(go, 100); };
  setTimeout(go, 150);
});
