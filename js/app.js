// Never run inside another website's frame (stops "clickjacking": a page hiding the app under
// its own buttons). GitHub Pages can't send the header that does this, so it's done here.
if (window.top !== window.self) {
  document.body.textContent = 'The Grimoire only works when opened directly, not inside another site.';
  throw new Error('framed');
}
import './float.js?v=202612011845';
import './taptips.js?v=202612011845';
import { h, toast } from './util.js?v=202612011845';
import { modal } from './ui.js?v=202612011845';
import { state, onChange, signIn, startDemo, hasUnsaved, isDemo, lib, commit, remembered, resume, renew } from './store.js?v=202612011845';
import * as store from './store.js?v=202612011845';   // the newer helpers are looked up softly, so an older cached store.js can't stop the app opening
import { CLIENT_ID } from './config.js?v=202612011845';
import { mount } from './html.js?v=202612011845';
import { markPage } from './lift.js?v=202612011845';
import { moreCounts } from './more.js?v=202612011845';
import { clearMemo } from './rows.js?v=202612011845';
import { route } from './routes.js?v=202612122215';
import { THEMES, PALETTES } from './themes.js?v=202612011845';
import { act } from './actions.js?v=202612011845';
import { drawRail } from './rail.js?v=202612011845';
import { initZoom } from './zoom.js?v=202612011845';
import { railState } from './note.js?v=202612011845';
import { shutBell } from './pages/dashboard.js?v=202612011845';
import { search, setRender } from './uistate.js?v=202612011845';

const view = document.getElementById('view');
const saveNote = document.getElementById('v-save');

// ---------------------------------------------------------------- theme (your Style Settings choices)
export function applyTheme() {
  const s = lib().settings || {};
  const cl = document.body.classList;
  document.documentElement.classList.toggle('v-nomotion', s.motion === false);
  for (const [k] of THEMES) cl.remove(k);
  for (const [k] of PALETTES) cl.remove(k);
  cl.add(s.theme || 'vault-indigo');
  cl.toggle('vault-enchanted', !!s.light);
  if (s.light) cl.add(s.palette || 'vault-pal-rose');
  cl.remove('vault-no-backdrop');
  cl.remove('vault-plum-classic');
  cl.toggle('theme-dark', !s.light); cl.toggle('theme-light', !!s.light);
}

// ---------------------------------------------------------------- drawing a page
// keep what's open (pills, dropdowns, flips), the scroll spot and the search box
// when the same page is drawn again after a change
// one pass: each details gets tag|class|name|its index among same-class details (same keys as before)
function keysOf(root) {
  const seen = new Map();
  return [...root.querySelectorAll('details')].map((el) => {
    const n = seen.get(el.className) || 0; seen.set(el.className, n + 1);
    return [`${el.tagName}|${el.className}|${el.getAttribute('name') || ''}|${n}`, el];
  });
}
function snapshot() {
  const pv = view.querySelector('.markdown-preview-view');
  if (!pv) return null;
  const open = keysOf(pv).map(([k, d]) => [k, d.open]);
  const a = document.activeElement;
  const focus = a && pv.contains(a) && a.matches('input[data-search]') ? { key: a.dataset.search, s: a.selectionStart, e: a.selectionEnd } : null;
  return { open, top: pv.scrollTop, focus };
}
function restore(snap) {
  const pv = view.querySelector('.markdown-preview-view');
  if (!pv || !snap) return;
  const now = new Map(keysOf(pv));
  for (const [k, o] of snap.open) {
    const d = now.get(k);
    if (d && d.open !== o) d.open = o;
  }
  pv.scrollTop = snap.top;
  if (snap.focus) { const i = pv.querySelector(`input[data-search="${snap.focus.key}"]`); if (i) { i.focus(); try { i.setSelectionRange(snap.focus.s, snap.focus.e); } catch {} } }
}

let lastHash = null;
setRender(() => render());
export function render() {
  if (state.status === 'idle' || state.status === 'loading') return;
  clearMemo();
  applyTheme();
  const same = lastHash === location.hash;
  const snap = same ? snapshot() : null;
  railState.actions = [];
  const r = route();
  mount(view, r.html || r);
  markPage(view);   // boxes the page's style rules look for (see lift.js)
  drawRail(!!view.querySelector('.markdown-reading-view'));
  if (r.after) r.after(view);
  moreCounts(view);   // "Load N more" / "Show all N" labels that match what the open pill shows
  alignTagline(view);
  if (same) restore(snap);
  document.title = (view.querySelector('.bs-ttl, .up-ttl, .ad-ttl, .ttl, .wd-title span, .bc-band-title, .ns-title, .ag-name, .qd-ttl, .mh-coltitle, .mh-title') || {}).textContent?.trim() || 'The Grimoire';
  lastHash = location.hash;
  showSave();
}
// redraw when typing in a search box (a short pause first, like pressing Seek)
let searchTimer = null;
const typed = new Set();   // search boxes you've typed in: emptied again when you go to another page
const pageOf = (h) => String(h || '').replace(/^#\/?/, '').split(/[/?&]/)[0];
view.addEventListener('input', (e) => {
  const i = e.target.closest('input[data-search]');
  if (!i) return;
  search[i.dataset.search] = i.value;
  typed.add(i.dataset.search);
  clearTimeout(searchTimer); searchTimer = setTimeout(render, 220);
});
view.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input[data-search]')) { clearTimeout(searchTimer); render(); } });

// foldable callouts open and close like Obsidian's
initZoom(view);
view.addEventListener('click', (e) => {
  const t = e.target.closest('.callout.is-collapsible > .callout-title');
  if (t) { t.parentElement.classList.toggle('is-collapsed'); return; }
  if (e.target.closest('a.tag')) { e.preventDefault(); return; }
  const a = e.target.closest('[data-act], [data-seek]');
  if (a) {
    // a link, a fold-out or a comment inside a tappable card does its own thing
    const inner = e.target.closest('a[href]:not([href="#"]), summary, details');
    if (inner && inner !== a && a.contains(inner) && !inner.matches('[data-act]')) return;
    e.preventDefault(); if (a.dataset.seek) { clearTimeout(searchTimer); render(); return; } a.closest('details')?.removeAttribute('open'); act(a.dataset.act, a); }
});
view.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-act][role="button"]')) { e.preventDefault(); act(e.target.dataset.act, e.target); } });
// the sale bell: once you've closed it, it stays closed until the app is opened again
view.addEventListener('toggle', (e) => { if (e.target.matches?.('.wd-bell-x') && e.target.open) shutBell(); }, true);
// a small menu closes when you click elsewhere
document.addEventListener('click', (e) => { for (const m of document.querySelectorAll('.vn-menu[open], .v-rail details[open]')) if (!m.contains(e.target)) m.open = false; });

function showSave() {
  saveNote.className = 'v-save ' + state.status;
  saveNote.textContent = isDemo() ? 'demo · nothing is kept' : { pending: 'saving soon…', saving: 'saving…', saved: 'saved ✦', error: 'not saved yet: will try again', expired: 'Google sign-in ran out · tap to reconnect ☾', ready: '' }[state.status] || '';
  saveNote.tabIndex = state.status === 'expired' ? 0 : -1;
}
// Moving effects pause whenever nobody is looking at them: the window isn't focused (say,
// you're watching something on another screen), the tab is hidden, or a pop-up or form
// covers the page. See css/calm.css.
const stillNow = () => document.documentElement.classList.toggle('v-still',
  document.hidden || !document.hasFocus() || !!document.querySelector('.bp-pop[open], .gt-pop[open], details.up-ev[open], body > .v-back'));
addEventListener('focus', stillNow);
addEventListener('blur', stillNow);
document.addEventListener('visibilitychange', stillNow);
document.addEventListener('toggle', stillNow, true);                          // pop-ups opening and closing
new MutationObserver(stillNow).observe(document.body, { childList: true });   // forms appearing and going
stillNow();
// the "tap to reconnect" note (any tap reconnects; this is for keyboards too)
const reconnect = () => { if (state.status === 'expired') renew().catch((e) => toast(e.message)); };
saveNote.addEventListener('click', reconnect);
saveNote.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reconnect(); } });

// ---------------------------------------------------------------- more than one device
// coming back to this tab: bring in anything another device saved meanwhile (not while a form is open)
const formOpen = () => !!document.querySelector('body > .v-back');
let lastLook = 0;
const lookForNewer = () => {
  if (document.hidden || formOpen() || Date.now() - lastLook < 20000) return;
  lastLook = Date.now();
  if (!store.checkForNewer) return;
  store.checkForNewer(() => !formOpen()).then((got) => { if (got) toast('Brought in the changes from your other device ☾'); }).catch(() => {});
};
addEventListener('focus', lookForNewer);
document.addEventListener('visibilitychange', lookForNewer);
// saving would replace changes another device made: ask. Closing the box keeps what's here (the other version is kept either way)
store.onConflict?.(() => new Promise((res) => {
  let done = false;
  const pick = (v) => { if (!done) { done = true; res(v); } };
  modal('Changed on another device', (close) => h('div', null,
    h('p', { class: 'v-p' }, 'Your library was changed on another device after this one opened it. Which do you want to keep? The other one is saved in Settings › Earlier versions, so nothing is lost.'),
    h('div', { class: 'v-row v-center' },
      h('button', { type: 'button', class: 'v-btn ghost', onclick: () => { close(); pick('theirs'); } }, 'The other device\'s'),
      h('button', { type: 'button', class: 'v-btn', onclick: () => { close(); pick('mine'); } }, 'What\'s here'))));
  const back = [...document.querySelectorAll('body > .v-back')].at(-1);
  if (!back) { pick('mine'); return; }
  const watch = new MutationObserver(() => { if (!back.isConnected) { watch.disconnect(); pick('mine'); } });
  watch.observe(document.body, { childList: true });
}));

// ---------------------------------------------------------------- sign in
function gate(msg) {
  const notSet = CLIENT_ID.startsWith('PASTE');
  const back = remembered();
  const label = back?.email ? `Continue as ${back.email} ☾` : 'Open my grimoire ☾';
  const go = h('button', { type: 'button', class: 'v-go big' }, label);
  const keep = h('input', { type: 'checkbox', checked: true });
  const keepRow = h('label', { class: 'v-keep' }, keep, h('span', {}, 'Remember my Google account on this device'));
  const err = h('p', { class: 'v-err', role: 'alert', hidden: !msg }, msg || '');
  go.addEventListener('click', async () => {
    if (notSet) { err.hidden = false; err.textContent = 'This copy of the app isn\'t set up with Google yet. See the setup guide (step 2).'; return; }
    go.disabled = true; go.textContent = 'Opening…'; err.hidden = true;
    try { await signIn(keep.checked); } catch (e) { err.hidden = false; err.textContent = e.message; go.disabled = false; go.textContent = label; }
  });
  view.replaceChildren(h('div', { class: 'v-gate' },
    h('div', { class: 'v-modal gate' }, ...[
      h('div', { class: 'wd-bell-ico', 'aria-hidden': 'true' }, '☾'),
      h('h1', { class: 'v-ttl' }, 'The Grimoire'),
      h('div', { class: 'v-moons', 'aria-hidden': 'true' }, '☾ ✦ ☽'),
      h('p', { class: 'v-p' }, back ? 'Welcome back. One tap and you\'re in.' : 'Your reading, kept in your own Google Drive. Only you can see it.'),
      go, keepRow, err,
      h('p', { class: 'v-p small' }, back
        ? 'This device remembers which Google account to use. Your library itself is only ever in your Drive.'
        : 'You\'ll be asked to let the app keep its own private file in your Drive. It can\'t see any of your other files. "Remember my Google account" only remembers which account you use, never your library or your sign-in pass.'),
      back ? null : h('a', { class: 'v-link', href: '?demo' }, 'Just looking? Try the demo')].filter(Boolean))));
}

onChange((kind) => {
  if (kind === 'renew-paused') { toast('Google needs you to sign in again. Your changes are kept: tap the note at the bottom to reconnect when you’re ready.'); return; }
  if (kind === 'lib') render();
  else if (kind === 'status') { if (state.status === 'loading') view.replaceChildren(h('div', { class: 'v-gate' }, h('div', { class: 'v-loading' }, '☾ opening your grimoire…'))); else showSave(); }
});
// every fresh load (or refresh) opens on the homepage
if (location.hash && location.hash !== '#/') history.replaceState(null, '', location.pathname + location.search + '#/');
window.addEventListener('hashchange', () => {
  if (pageOf(lastHash) !== pageOf(location.hash)) { clearTimeout(searchTimer); for (const k of typed) delete search[k]; typed.clear(); }
  // the kindred finder belongs to the shelf: leaving the shelf pages clears it, so it's not still there when you come back
  // (the book page's "Brew more like this" sets it just before it opens the shelf, so that one's kept)
  const SHELF = ['shelf', 'tbr', 'faves', 'trash'];
  if (SHELF.includes(pageOf(lastHash)) && !SHELF.includes(pageOf(location.hash))) delete search.kin;
  // every page opens on its defaults: leaving a page forgets the pills, sorting and filters you picked there
  // (the authors' sort, the Horizon's By author pills and year, and any added later). The kindred finder is the
  // one exception: it's handled above, because the book page sets it just before opening the shelf.
  if (pageOf(lastHash) !== pageOf(location.hash)) for (const k of Object.keys(search)) if (k !== 'kin') delete search[k];
  lastHash = null; render();
});
window.addEventListener('beforeunload', (e) => { if (hasUnsaved()) { e.preventDefault(); e.returnValue = ''; } });

if (new URLSearchParams(location.search).has('demo')) {
  import('./demo.js?v=202612011845').then((m) => { startDemo(m.demoLibrary()); toast('This is the demo: have a look around. Nothing is kept.'); });
} else if (remembered()) {
  // this device remembers you: open straight away if the sign-in pass is still good
  resume().then((ok) => { if (!ok) gate(); });
} else {
  gate();
}
export { commit };

// while the page is scrolling, cards under a still mouse don't lift and drop one after another
let scrollT = 0;
addEventListener('scroll', () => { document.body.classList.add('v-scrolling'); clearTimeout(scrollT); scrollT = setTimeout(() => document.body.classList.remove('v-scrolling'), 160); }, { capture: true, passive: true });

// book page: the tagline sits level with the bottom of the cover (when the cover and details are side by side)
let tagRO = null;
function alignTagline(root) {
  tagRO?.disconnect(); tagRO = null;
  const card = root.querySelector('.bc-card'), cov = card?.querySelector('.bc-cover'), right = card?.querySelector('.bc-right');
  if (!cov || !right || !right.querySelector(':scope > .bc-footer')) return;
  const fit = () => {
    right.style.removeProperty('min-height');
    const c = cov.getBoundingClientRect(), r = right.getBoundingClientRect();
    if (r.left < c.right) return;   // stacked on a narrow screen: leave it be
    const want = Math.round(c.bottom - r.top);
    if (want > r.height) right.style.setProperty('min-height', want + 'px');
  };
  tagRO = new ResizeObserver(fit); tagRO.observe(cov); tagRO.observe(card);
  fit();
}
