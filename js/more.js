// "Load N more" / "Show all N" under the shelves and the authors list.
// Which books show is decided in the stylesheet (the open pill, the page you're on, the search), so the buttons were
// drawn with the whole shelf's count. Here the count is worked out from what the open pill actually shows, and the
// buttons are relabelled to match: "Load 4 more" when only 4 are left, "Show all 29" on a shelf of 29 faves, and no
// "Show all" when one more press of Load shows everything anyway. Text only: nothing is added to the page.

// the shelf pills and the cards each one shows (see "LOAD MORE" in vault.css)
const SHELF = { 's-all': '', 's-finished': '.st-finished', 's-reading': '.st-reading', 's-paused': '.st-paused', 's-tbr': '.st-tbr', 's-upcoming': '.st-upcoming', 's-dnf': '.st-dnf', 's-fave': '.fv', 's-rr': '.rr' };
// pages that open on one kind of book when no pill is picked
const PAGE = [['bs-open-fave', '.fv'], ['bs-open-tbr', '.st-tbr'], ['bs-open-dnf', '.st-dnf']];
// the authors pills
const AUTH = { 'f-all': '', 'f-fave': '.fa', 'f-dnf': '.hd', 'f-nr': '.nr', 'f-ny': '.ny' };

const pick = (el, map) => { if (!el) return null; const k = [...el.classList].find((c) => c in map); return k === undefined ? null : map[k]; };

// left: how many are still hidden; n: how many the next Load shows
function label(more, total, left, n, mSel, allSel) {
  for (const s of more.querySelectorAll(`${mSel}:not(${allSel}) > summary`)) { s.textContent = `Load ${n} more ✦`; s.dataset.n = String(n); }
  const all = more.querySelector(`${allSel} > summary`);
  if (all) { all.textContent = `Show all ${total}`; all.parentElement.classList.toggle('mo-none', left <= n); }
}

// the pills, the grid and the buttons sit in separate blocks of the page, so everything is looked up across the page
function shelf(root) {
  const more = root.querySelector('.bs-more'); if (!more) return;
  let sel = pick(root.querySelector('.bs-s[open]'), SHELF);
  if (sel === null) { const page = root.closest('.bs-page') || root.querySelector('.bs-page'); const hit = page && PAGE.find(([c]) => page.classList.contains(c)); sel = hit ? hit[1] : ''; }
  // the stylesheet counts its batches along every card of the pill (upcoming books included), but upcoming books stay
  // hidden unless the Upcoming pill is picked, so a batch can hold fewer than it says. Count the way it does, then leave those out
  const per = root.querySelector('.gt-solo') ? 24 : 25;   // a genre or trope page shows 24 at a time, the shelves 25
  const opened = root.querySelectorAll('.bs-m[open]:not(.bs-mall)').length;
  const seq = [...root.querySelectorAll(`.g-main > .bs-card${sel}:not(.nm)`)];
  const upOpen = !!root.querySelector('.bs-s.s-upcoming[open]');
  const shows = (c) => upOpen || !c.classList.contains('st-upcoming');
  const total = seq.filter(shows).length;
  const left = seq.slice(per * (1 + opened)).filter(shows).length;
  const n = seq.slice(per * (1 + opened), per * (2 + opened)).filter(shows).length;
  label(more, total, left, n, '.bs-m', '.bs-mall');
}

function authors(root) {
  const more = root.querySelector('.ad-more'); if (!more) return;
  const pill = [...root.querySelectorAll('details[open]')].find((d) => [...d.classList].some((c) => c in AUTH));
  const sel = pill ? pick(pill, AUTH) : '';
  const total = root.querySelectorAll(`.ad-card${sel}`).length;
  const shown = 24 * (1 + root.querySelectorAll('.ad-m[open]:not(.ad-mall)').length);
  const left = Math.max(0, total - shown);
  label(more, total, left, Math.min(24, left), '.ad-m', '.ad-mall');
}

const run = (view) => { shelf(view); authors(view); };
const watched = new WeakSet();
export function moreCounts(view) {
  run(view);
  if (watched.has(view)) return;
  watched.add(view);
  // a pill or a Load button opening or closing changes what's left; toggle doesn't bubble, so listen on the way down
  let raf = 0;
  const again = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; run(view); }); };
  view.addEventListener('toggle', again, true);
  view.addEventListener('input', again, true);
}
