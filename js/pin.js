// ---------------------------------------------------------------- the pinned bar
// Once a page's own search box and pills scroll away, a slim one-row bar stays at the top of the screen:
// your search box (or the page's name, where there's no search), one chip that says what's showing, and
// a jump back to the top. Tapping the chip drops down copies of the page's pills.
// The copies are clones of your own search box and pill rows, sat inside the same wrappers, so every theme
// dresses them exactly like the real ones. They don't do anything themselves: a pill press presses the real
// pill and typing goes into the real search box, so filtering, searching and the redraw work exactly as before.
// Only DOM methods are used here (cloneNode, textContent, append): nothing is built from strings.

let pinCaret = null;   // where the caret was in the pinned search box, so it keeps focus through the redraw typing causes
let pinPlace = null;
let closePanel = null;
window.addEventListener('resize', () => { if (pinPlace) pinPlace(); });
document.addEventListener('pointerdown', (e) => { if (closePanel && !(e.target instanceof Element && e.target.closest('.gt-pin'))) closePanel(); }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && closePanel) closePanel(); });

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
// copies of the real pill rows, wrapped like the originals: returns the copies and the real ones, in the same order
const copyInto = (wrapCls, reals) => {
  const wrap = el('div', wrapCls);
  const copies = reals.map((r) => r.cloneNode(true));
  wrap.append(...copies);
  return { node: wrap, reals: reals.flatMap((r) => [...r.querySelectorAll('details')]), copies: copies.flatMap((c) => [...c.querySelectorAll('details')]) };
};
const pv = (v) => v.querySelector('.markdown-preview-view');

// each page: where its search and pills are, and how to wrap the pill copies
const PAGES = {
  shelf: {
    key: 'shelf',
    anchor: (v) => [...v.querySelectorAll('.bs-page .bs')].find((b) => b.querySelector(':scope > .bs-bar'))?.querySelector(':scope > .bs-bar'),
    grid: (v) => v.querySelector('.bs-grid.g-main'),
    pills: (a) => copyInto('bs gt-pin-pills gt-pin-shelf', [a]),
  },
  series: {
    key: 'series',
    anchor: (v) => v.querySelector('.gt-series .bs-st'),
    grid: (v) => v.querySelector('.gt-sgrid'),
    pills(a) {   // div.bs.gt-series > div.gt-shead > [types, div.bs-bar > status]
      const types = a.closest('.gt-series').querySelector('.gt-types');
      const wrap = el('div', 'bs gt-series gt-pin-pills');
      const head = el('div', 'gt-shead');
      const row = el('div', 'bs-bar');
      const tCopy = types ? types.cloneNode(true) : null;
      const sCopy = a.cloneNode(true);
      row.append(sCopy);
      if (tCopy) head.append(tCopy);
      head.append(row);
      wrap.append(head);
      return { node: wrap, reals: [...(types ? types.querySelectorAll('details') : []), ...a.querySelectorAll('details')],
        copies: [...(tCopy ? tCopy.querySelectorAll('details') : []), ...sCopy.querySelectorAll('details')] };
    },
  },
  tag: {   // one genre or trope: no search box, so the bar shows the page's name
    title: (v) => v.querySelector('.gt-head .bs-ttl')?.textContent,
    anchor: (v) => v.querySelector('.gt-head > .bs-bar'),
    grid: (v) => v.querySelector('.bs-grid'),
    pills: (a) => copyInto('bs gt-solo gt-pin-pills gt-pin-shelf', [a]),
  },
  tags: { key: (v) => v.querySelector('input[data-search]')?.dataset.search },   // the genres / tropes lists: search only
  authors: {
    key: 'authors',
    anchor: (v) => v.querySelector('.ad-bar'),
    grid: (v) => v.querySelector('.ad-grid'),
    pills(a) {
      const out = copyInto('ad-bar gt-pin-ad', [a.querySelector('.ad-pills')].filter(Boolean));
      // the sort menu as a row of pills: each one runs the same action as the real menu
      const menu = a.querySelector('.ad-menu');
      if (menu) {
        const row = el('div', 'gt-pin-sort');
        row.append(el('span', 'gt-pin-lbl', 'Sort'), ...[...menu.querySelectorAll('a.ad-o')].map((o) => { const c = o.cloneNode(true); c.querySelector('small')?.remove(); return c; }));
        out.node.append(row);
      }
      return out;
    },
    extra: (a) => { const s = a.querySelector('.ad-sort > summary'); if (!s) return ''; const c = s.cloneNode(true); for (const x of c.querySelectorAll('i, .ad-caret')) x.remove(); return c.textContent.trim(); },
  },
  quotes: {
    key: 'quotes',
    anchor: (v) => v.querySelector('.qd-sky .qd-pills') || v.querySelector('.qd-pills'),
    grid: (v) => v.querySelector('.qd-pills')?.closest('.callout')?.nextElementSibling,
    pills: (a) => copyInto('gt-pin-qd', [a]),
  },
  vault: {   // the quote vault: very long, no search; the name and Top
    title: (v) => v.querySelector('.qd-ttl')?.textContent,
    anchor: (v) => v.querySelector('.qv'),
  },
};

// what's showing, in words: the open pill of each group (or its first, which is "All"), the counts left out
function summary(reals, extra) {
  const groups = new Map();
  for (const d of reals) {
    if (!d.name || d.classList.contains('bs-pick')) continue;
    if (!d.getClientRects().length && !d.closest('.bs-alm')) continue;   // a row the page is hiding right now (like "order by" for All); the year list is only folded away
    if (!groups.has(d.name)) groups.set(d.name, []);
    groups.get(d.name).push(d);
  }
  const words = (d) => { const s = d.querySelector(':scope > summary'); if (!s) return ''; const c = s.cloneNode(true); for (const x of c.querySelectorAll('small, .c, svg, i, b, .gt-n, .ad-caret')) x.remove(); return c.textContent.replace(/\s+/g, ' ').trim(); };   // counts are already taken out above, so numbers left are part of the label (2025, ★ 5)
  // nothing picked in a group: say its "All…" pill, or leave the group out when it has none (like series types)
  const bits = [...groups.values()].map((g) => { const o = g.find((d) => d.open); if (o) return words(o); const w = words(g[0]); return /^all\b/i.test(w) ? w : ''; }).filter(Boolean);
  if (extra) bits.push(extra);
  return bits.join(' · ');
}

export function pinBar(v, kind) {
  const P = PAGES[kind];
  const page = pv(v);
  closePanel = null;
  if (!P || !page) { pinPlace = null; return; }
  const key = typeof P.key === 'function' ? P.key(v) : P.key;
  const box = key ? v.querySelector(`input[data-search="${key}"]`) : null;
  const call = box && box.closest('.callout');
  const anchor = P.anchor ? P.anchor(v) : call;
  if (!anchor || (key && !call)) { pinPlace = null; return; }
  const bar = el('div', 'gt-pin gt-slim');
  bar.inert = true;
  const row = el('div', 'gt-pin-row');
  let inp = null;
  // the search box: a copy of the real one; its input only passes what you type on to the real one
  if (call) {
    const sc = call.cloneNode(true);
    sc.classList.add('gt-pin-search');
    // keep only the search pill itself: the box can share its wrapper with a title, pills, even a whole page of quotes
    sc.querySelector('.callout-title')?.remove();
    const holder = sc.querySelector('.callout-content') || sc;
    const keep = [...holder.children].find((c) => c.querySelector('input'));
    for (const c of [...holder.children]) if (c !== keep) c.remove();
    inp = sc.querySelector('input');
    inp.removeAttribute('data-search');
    inp.removeAttribute('id');
    inp.value = box.value;
    inp.setAttribute('aria-label', box.getAttribute('placeholder') || 'Search');
    inp.addEventListener('input', () => {
      pinCaret = { key, s: inp.selectionStart, e: inp.selectionEnd };
      box.value = inp.value;
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      pinCaret = { key, s: inp.selectionStart, e: inp.selectionEnd };
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    // leaving the box on purpose forgets the caret; the redraw that typing causes swaps the box out, so check after it
    inp.addEventListener('blur', () => setTimeout(() => { if (inp.isConnected && document.activeElement !== inp) pinCaret = null; }, 0));
    for (const b of sc.querySelectorAll('[data-seek]')) b.addEventListener('click', () => { pinCaret = null; });
    row.append(sc);
  } else {
    const t = (P.title && P.title(v)) || '';
    if (t) row.append(el('span', 'gt-pin-ttl', t.trim()));
  }
  // the chip, and the pills it drops down
  let panel = null, chip = null, reals = [], copies = [];
  const grid = P.grid ? P.grid(v) : null;
  // after a pill press: back to the start of the results, just under the bar (with the real pills tucked behind it)
  const toList = () => requestAnimationFrame(() => {
    const top = page.getBoundingClientRect().top, h = bar.offsetHeight;
    const gap = grid ? grid.getBoundingClientRect().top - top - h - 12 : 0;
    if (gap < 0) page.scrollTop += gap;
    const below = anchor.getBoundingClientRect().bottom - (top + h - 12);
    if (below > 0) page.scrollTop += below;
  });
  if (P.pills && P.anchor) {
    const built = P.pills(anchor);
    ({ reals, copies } = built);
    panel = el('div', 'gt-pin-panel');
    panel.append(built.node);
    panel.hidden = true;
    chip = el('button', 'gt-pin-chip');
    chip.type = 'button';
    chip.setAttribute('aria-expanded', 'false');
    const label = el('span', 'gt-pin-chipt');
    chip.append(label, el('span', 'gt-pin-caret', '▾'));
    const relabel = () => { label.textContent = summary(reals, P.extra && P.extra(anchor)) || 'Filters'; };
    relabel();
    const setOpen = (on) => {
      panel.hidden = !on; chip.setAttribute('aria-expanded', String(on)); bar.classList.toggle('open', on);
      closePanel = on ? () => setOpen(false) : null;
      if (on) placePanel();
    };
    chip.addEventListener('click', () => setOpen(panel.hidden));
    copies.forEach((c, i) => {
      const real = reals[i];
      if (!real) return;
      c.removeAttribute('name');   // so opening a copy never closes a real pill
      c.open = real.open;
      real.addEventListener('toggle', () => { c.open = real.open; relabel(); });
      const sum = c.querySelector(':scope > summary');
      const dropdown = c.classList.contains('bs-pick');   // the year picker only opens its list
      if (sum) sum.addEventListener('click', (e) => {
        e.preventDefault();
        real.querySelector(':scope > summary')?.click();
        if (!dropdown) {
          // a year picked from the year list: fold that list away too, so it isn't left open at the top of the books
          const pick = real.closest('.bs-alm') && real.closest('.bs-pw')?.querySelector(':scope > details.bs-pick');
          if (pick) pick.open = false;
          setOpen(false); toList();
        }
      });
    });
    // sort links (authors): they run the page's own action, then the page redraws
    for (const a of panel.querySelectorAll('a[data-act]')) a.addEventListener('click', () => setOpen(false));
    row.append(chip);
  }
  // back to the top of the page
  const up = el('button', 'gt-pin-up', '⇡ Top');
  up.type = 'button';
  up.setAttribute('aria-label', 'Back to the top of the page');
  up.addEventListener('click', () => { if (bar.contains(document.activeElement)) document.activeElement.blur(); pinCaret = null; closePanel?.(); page.scrollTo({ top: 0, behavior: 'smooth' }); });
  row.append(up);
  bar.append(row);
  if (panel) bar.append(panel);
  page.append(bar);
  // the dropdown sits under the chip, kept inside the page's column
  const placePanel = () => {
    if (!panel || panel.hidden || !chip) return;
    const br = bar.getBoundingClientRect(), cr = chip.getBoundingClientRect();
    const w = Math.min(880, br.width - 40);
    const left = Math.max(20, Math.min(br.width - w - 20, cr.left - br.left + cr.width / 2 - w / 2));
    panel.style.setProperty('left', `${Math.round(left)}px`);
    panel.style.setProperty('width', `${Math.round(w)}px`);
  };
  // keep the bar over the page's own column, and show it once the real search and pills are behind it
  pinPlace = () => {
    const r = page.getBoundingClientRect();
    bar.style.setProperty('left', `${Math.round(r.left)}px`);
    bar.style.setProperty('width', `${page.clientWidth}px`);
    bar.style.setProperty('top', `${Math.max(0, Math.round(r.top))}px`);
    placePanel();
  };
  const update = () => {
    const top = page.getBoundingClientRect().top;
    const away = anchor.getBoundingClientRect().bottom < top + Math.max(4, bar.offsetHeight - 8);
    // typing up here but the real search box is back in view (few results, short page): carry on in the real one
    if (inp && document.activeElement === inp && call.getBoundingClientRect().bottom > top + bar.offsetHeight + 4) {
      const s = inp.selectionStart, e2 = inp.selectionEnd;
      pinCaret = null;
      box.focus({ preventScroll: true });
      try { box.setSelectionRange(s, e2); } catch {}
    }
    const show = away || (inp && document.activeElement === inp) || !(panel?.hidden ?? true);
    bar.classList.toggle('on', show);
    bar.inert = !show;
  };
  page.addEventListener('scroll', update, { passive: true });
  pinPlace();
  if (inp && pinCaret && pinCaret.key === key) {
    bar.classList.add('on');
    bar.inert = false;
    inp.focus({ preventScroll: true });
    try { inp.setSelectionRange(pinCaret.s, pinCaret.e); } catch {}
  } else pinCaret = null;
  requestAnimationFrame(() => { pinPlace(); update(); });
}
