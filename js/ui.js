// Pieces shared by every page: covers, ribbons, flip cards, pop-ups, form fields.
import { h, s, stars, flames, safeImg, nice, clamp, uniq, toast, fillPct } from './util.js?v=202612011845';
import { coverURL } from './store.js?v=202612011845';
import { isReread, lastRead, progress } from './stats.js?v=202612011845';

// ---------------------------------------------------------------- covers
export function cover(c, cls = 'bs-cover', glyph = '✦') {
  const img = h('img', { class: cls, alt: '', loading: 'lazy', decoding: 'async' });
  const none = () => { const d = h('span', { class: cls + ' v-nocover', 'aria-hidden': 'true' }, glyph); img.replaceWith(d); };
  img.onerror = none;
  Promise.resolve(coverURL(c)).then((u) => { const v = safeImg(u); if (v) img.src = v; else none(); }).catch(none);
  return img;
}

// ---------------------------------------------------------------- ribbons (♡ ↻ ☾ ‖ ✘ ✧ ☽ + Fairyloot)
export function ribbons(b, withStatus = true) {
  const r = [];
  if (b.fave) r.push(['fave', '♡', 'A favourite']);
  if (isReread(b)) r.push(['rr', '↻', 'Re-read']);
  if (withStatus) {
    if (b.status === 'reading') r.push(['reading', '☾', 'Reading now']);
    if (b.status === 'paused') r.push(['paused', '‖', 'Paused']);
    if (b.status === 'dnf') r.push(['dnf', '✘', 'Did not finish']);
    if (b.status === 'tbr') r.push(['tbr', '✧', 'To be read']);
    if (b.status === 'upcoming') r.push(['upc', '☽', b.release ? 'Out ' + nice(b.release) : 'Upcoming']);
  }
  const fl = (b.formats || []).find((f) => /fairyloot/i.test(f));
  if (fl) { const seq = /sequel/i.test(fl), se = /non-sub|special/i.test(fl); r.push([`fl${seq ? ' seq' : se ? ' se' : ''}`, '', fl]); }
  return h('span', { class: 'bs-ribs' }, r.map(([c, g, tip]) => h('span', { class: 'bs-rib ' + c, 'data-tip': tip, 'aria-label': tip }, g)));
}

// ---------------------------------------------------------------- bookshelf flip card
export function flipCard(b, { onlyYear } = {}) {
  const link = '#/book/' + b.id;
  const reads = (b.reads || []).filter((r) => r.end);
  const shown = onlyYear ? reads.filter((r) => r.end.startsWith(String(onlyYear))) : reads.slice(-1);
  const card = h('div', { class: `bs-card st-${b.status}${b.fave ? ' fv' : ''}${isReread(b) ? ' rr' : ''}`, tabindex: '0' },
    h('div', { class: 'bs-flip' },
      h('div', { class: 'bs-face bs-front' }, cover(b.cover)),
      h('div', { class: 'bs-face bs-back' },
        h('div', { class: 'bs-bt' }, h('a', { href: link }, b.title)),
        h('div', { class: 'bs-by' }, (b.authors || []).map((a, i) => [i ? h('i', null, '&') : null, h('a', { href: '#/author/' + encodeURIComponent(a) }, a)])),
        b.series ? h('div', { class: 'bs-ser' }, h('a', { href: '#/series' }, `${b.series}${b.seriesNo ? ' #' + b.seriesNo : ''}`)) : null,
        h('div', { class: 'bs-rule' }),
        b.rating ? stars(b.rating) : null,
        b.spice ? flames(b.spice) : null,
        b.status === 'reading' || b.status === 'paused'
          ? [h('div', { class: 'bs-prog' }, bar(progress(b))), h('div', { class: 'bs-pg' }, h('b', null, 'page'), `${b.currentPage || 0} of ${b.totalPages || '?'}`)]
          : b.status === 'upcoming' ? h('div', { class: 'bs-when' }, b.release ? 'Out ' + nice(b.release) : 'Release date to come')
          : shown.map((r) => h('div', { class: 'bs-when' }, `${nice(r.start)} – ${nice(r.end)}`)),
        h('div', { class: 'bs-tags' },
          (b.genres || []).slice(0, 1).map((g) => h('a', { class: 'bs-tag g', href: '#/genre/' + encodeURIComponent(g) }, g)),
          (b.tropes || []).slice(0, 2).map((t) => h('a', { class: 'bs-tag', href: '#/trope/' + encodeURIComponent(t) }, t))),
        h('a', { class: 'bs-open', href: link }, 'Open ✦'))),
    h('div', { class: 'bs-plaque' }, h('a', { href: link }, b.title)),
    ribbons(b));
  // tap to turn on phones; keyboard: Enter turns, Escape turns back
  card.addEventListener('click', (e) => { if (e.target.closest('a')) return; card.classList.toggle('turned'); });
  card.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === card) card.classList.toggle('turned'); if (e.key === 'Escape') card.classList.remove('turned'); });
  return card;
}
export function bar(pct, cls = 'bs-prog-i') { const i = h('i', { class: cls }); i.style.width = clamp(pct, 0, 100) + '%'; return i; }

// constellation progress (the open grimoires)
export function constellation(pct, seed = 0) {
  const pts = [];
  for (let i = 0; i < 6; i++) { const x = 4 + i * 18.4; const y = 6 + (((i * 7 + seed * 3) % 5) * 3.4); pts.push([x, y]); }
  const lit = Math.round((pct / 100) * (pts.length - 1));
  const d = (arr) => 'M' + arr.map((p) => p.join(' ')).join(' L');
  const svg = s('svg', { class: 'wd-cs' + (pct >= 100 ? ' wd-csdone' : ''), viewBox: '0 0 100 24', 'aria-hidden': 'true' },
    s('path', { class: 'wd-cs-dim', d: d(pts) }),
    lit > 0 ? s('path', { class: 'wd-cs-glow', d: d(pts.slice(0, lit + 1)) }) : null,
    lit > 0 ? s('path', { class: 'wd-cs-lit', d: d(pts.slice(0, lit + 1)) }) : null,
    pts.map(([x, y], i) => i <= lit ? [s('circle', { class: 'wd-cs-halo', cx: x, cy: y, r: 4 }), s('circle', { class: 'wd-cs-on', cx: x, cy: y, r: 2.2 })] : s('circle', { class: 'wd-cs-off', cx: x, cy: y, r: 2 })));
  return svg;
}

// ---------------------------------------------------------------- page panel + title
export function panel(title, sub, ...kids) {
  return h('section', { class: 'bs v-panel' },
    title ? h('h1', { class: 'bs-ttl' }, title) : null,
    title ? h('div', { class: 'bs-moons', 'aria-hidden': 'true' }, '☾ ✦ ☽') : null,
    sub ? h('div', { class: 'bs-sub' }, sub) : null,
    kids);
}

// status / filter pills
export function pills(options, current, onPick, cls = 'bs-st') {
  return h('div', { class: cls, role: 'group' }, options.map(([k, label]) =>
    h('button', { type: 'button', class: 'bs-s' + (k === current ? ' on' : ''), 'aria-pressed': String(k === current), onclick: () => onPick(k) }, label)));
}
export function searchPill(value, onInput, placeholder = 'Seek a title, author, trope…') {
  const inp = h('input', { type: 'search', class: 'v-search-in', placeholder, value: value || '', 'aria-label': 'Search' });
  inp.addEventListener('input', () => onInput(inp.value));
  return h('div', { class: 'v-search' }, inp, h('span', { class: 'v-seek', 'aria-hidden': 'true' }, 'Seek ☾'));
}
export function dropdown(label, options, current, onPick) {
  const sel = h('select', { class: 'v-drop', 'aria-label': label, onchange: () => onPick(sel.value) },
    options.map(([v, t]) => h('option', { value: v, selected: String(v) === String(current) }, t)));
  return h('label', { class: 'v-dropw' }, h('span', { class: 'v-sr' }, label), sel);
}
export function empty(text) { return h('div', { class: 'v-empty' }, h('span', { 'aria-hidden': 'true' }, '☾'), text); }

// ---------------------------------------------------------------- pop-up (the sale bell card)
export function modal(title, build, { wide = false, icon = '☾' } = {}) {
  const prev = document.activeElement;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', key); prev?.focus?.(); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  const card = h('div', { class: 'v-modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('button', { type: 'button', class: 'v-x', 'aria-label': 'Close', onclick: close }, '✕'),
    h('div', { class: 'wd-bell-ico', 'aria-hidden': 'true' }, icon),
    h('div', { class: 'v-ct' }, title));
  // only a click that starts AND ends on the dim backdrop closes it: dragging to select text
  // and letting go outside the box, or a stray press inside, leaves the form open
  let downOnBack = false;
  const wrap = h('div', { class: 'v-back', onpointerdown: (e) => { downOnBack = e.target === wrap; }, onclick: (e) => { if (e.target === wrap && downOnBack) close(); downOnBack = false; } }, card);
  card.appendChild(build(close));
  card.querySelectorAll('textarea:not([data-plain])').forEach(fmtBar);   // data-plain: a box for links, not writing
  // any box with a browser suggestion list gets the themed one instead
  card.querySelectorAll('input[list]').forEach((inp) => {
    const dl = card.querySelector(`datalist#${CSS.escape(inp.getAttribute('list'))}`);
    const items = dl ? [...dl.options].map((o) => o.value).filter(Boolean) : [];
    inp.removeAttribute('list'); inp.setAttribute('autocomplete', 'off'); dl?.remove();
    suggest(inp, () => items);
  });
  card.querySelectorAll('input[type="date"], input[type="datetime-local"], input[type="month"]').forEach(datePicker);
  // dates added later (an earlier read, a new edition…) get the themed calendar too
  new MutationObserver(() => card.querySelectorAll('input[type="date"], input[type="datetime-local"], input[type="month"]').forEach(datePicker)).observe(card, { childList: true, subtree: true });
  document.body.appendChild(wrap);
  document.addEventListener('keydown', key);
  setTimeout(() => (card.querySelector('input,select,textarea,button:not(.v-x)') || card).focus(), 30);
  return close;
}
// ---------------------------------------------------------------- B / I / U / S above text boxes
const MARKS = [['b', '**', 'Bold (Ctrl+B)', 'B'], ['i', '*', 'Italic (Ctrl+I)', 'I'], ['bi', '***', 'Bold and italic', 'BI'], ['u', '++', 'Underline (Ctrl+U)', 'U'], ['s', '~~', 'Strike through', 'S']];
function wrapSel(ta, mk) {
  const { selectionStart: a, selectionEnd: z, value: v } = ta;
  let sel = v.slice(a, z); const lead = sel.match(/^\s*/)[0], trail = sel.match(/\s*$/)[0];
  sel = sel.trim();
  const before = v.slice(0, a + lead.length), after = v.slice(z - trail.length);
  // already wrapped → unwrap
  if (sel && before.endsWith(mk) && after.startsWith(mk) && !(mk === '*' && before.endsWith('**') && !before.endsWith('***'))) {
    ta.value = before.slice(0, -mk.length) + sel + after.slice(mk.length);
    ta.setSelectionRange(before.length - mk.length, before.length - mk.length + sel.length);
  } else if (sel.startsWith(mk) && sel.endsWith(mk) && sel.length > mk.length * 2) {
    const inner = sel.slice(mk.length, -mk.length);
    ta.value = before + inner + after; ta.setSelectionRange(before.length, before.length + inner.length);
  } else {
    const word = sel || 'text';
    ta.value = before + mk + word + mk + after;
    ta.setSelectionRange(before.length + mk.length, before.length + mk.length + word.length);
  }
  ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true }));
}
export function fmtBar(ta) {
  if (ta.previousElementSibling?.classList.contains('v-fmt')) return;
  const bar = h('div', { class: 'v-fmt', role: 'toolbar', 'aria-label': 'Text style' },
    ...MARKS.map(([k, mk, tip, label]) => h('button', { type: 'button', class: 'v-fmtb v-fmt-' + k, 'data-hint': tip, 'aria-label': tip,
      onmousedown: (e) => e.preventDefault(), onclick: () => wrapSel(ta, mk) }, label)),
    h('span', { class: 'v-fmth' }, 'Select words, then tap · press Enter for a new line'));
  ta.before(bar);
  ta.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = { b: '**', i: '*', u: '++' }[e.key.toLowerCase()];
    if (k) { e.preventDefault(); wrapSel(ta, k); }
  });
}
// ---------------------------------------------------------------- a calendar in your theme
// (the browser's own date picker can't take your colours, so date boxes use this instead;
//  the box underneath still holds the date as 2026-11-30, so the forms work the same)
const MONTHS_L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad2 = (n) => String(n).padStart(2, '0');
const isoOf = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
const todayIso = () => { const t = new Date(); return isoOf(t.getFullYear(), t.getMonth(), t.getDate()); };
let openCal = null;
function closeCal() { if (openCal) { openCal(); openCal = null; } }
document.addEventListener('pointerdown', (e) => { if (openCal && !e.target.closest('.v-date')) closeCal(); }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openCal) { e.stopPropagation(); closeCal(); } }, true);

export function datePicker(input) {
  if (input.dataset.cal) return; input.dataset.cal = '1';
  const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  // a date-and-time box (when a sale opens) gets the same calendar plus a time row
  const withTime = input.type === 'datetime-local';
  // a month box (Box month, first skip) only picks a month and a year: its value is YYYY-MM
  const monthOnly = input.type === 'month';
  const dOf = (v) => String(v || '').slice(0, 10), tOf = (v) => (String(v || '').split('T')[1] || '').slice(0, 5);
  // with a time it reads "24 Jan 2027 · 10:00" so it fits narrow boxes
  const short = (d) => d ? `${Number(d.slice(8, 10))} ${MONTHS_L[Number(d.slice(5, 7)) - 1].slice(0, 3)} ${d.slice(0, 4)}` : '';
  input.type = 'hidden';
  const btn = h('button', { type: 'button', class: 'v-in v-datebtn', 'aria-haspopup': 'dialog' });
  const cal = h('div', { class: 'v-cal' + (monthOnly ? ' v-calmo' : ''), role: 'dialog', 'aria-label': monthOnly ? 'Choose a month' : 'Choose a date', hidden: true });
  const wrap = h('div', { class: 'v-date' }, btn, cal);
  input.after(wrap);
  const label = () => { const v = proto.get.call(input); btn.textContent = monthOnly ? (/^\d{4}-\d{2}/.test(v) ? `${MONTHS_L[Number(v.slice(5, 7)) - 1]} ${v.slice(0, 4)}` : 'Pick a month') : v ? (withTime ? short(dOf(v)) : nice(dOf(v))) + (withTime && tOf(v) ? ` · ${tOf(v)}` : '') : withTime ? 'Pick a date and time' : 'Pick a date'; btn.classList.toggle('empty', !v); };
  Object.defineProperty(input, 'value', { configurable: true, get() { return proto.get.call(this); }, set(v) { proto.set.call(this, v); label(); } });
  label();
  let vy, vm, mode = 'days';
  const emit = () => { input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); };
  const set = (v) => {
    if (withTime && v) v = `${v}T${tOf(proto.get.call(input)) || '10:00'}`;
    input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    closeCal(); btn.focus();
  };
  const nav = (txt, lab, fn) => { const b = h('button', { type: 'button', class: 'v-calnav', 'aria-label': lab }, txt); b.addEventListener('click', fn); return b; };
  // hour and minute steppers (minutes move in 5s) and a few quick times; changing the time keeps the calendar open
  const timeRow = () => {
    const cur = proto.get.call(input), t = tOf(cur) || '10:00';
    let hh = Number(t.slice(0, 2)), mm = Number(t.slice(3, 5));
    const put = () => { input.value = `${dOf(proto.get.call(input)) || todayIso()}T${pad2(hh)}:${pad2(mm)}`; emit(); draw(); };
    const step = (lab, txt, fn) => { const b = h('button', { type: 'button', class: 'v-calstep', 'aria-label': lab }, txt); b.addEventListener('click', fn); return b; };
    const quick = (lab, H) => { const b = h('button', { type: 'button', class: 'v-calq' + (hh === H && mm === 0 ? ' on' : '') }, lab); b.addEventListener('click', () => { hh = H; mm = 0; put(); }); return b; };
    return h('div', { class: 'v-caltime' },
      h('span', { class: 'v-caltl' }, 'Time'),
      h('span', { class: 'v-calbox' }, step('Earlier hour', '‹', () => { hh = (hh + 23) % 24; put(); }), h('b', {}, pad2(hh)), step('Later hour', '›', () => { hh = (hh + 1) % 24; put(); })),
      h('i', { 'aria-hidden': 'true' }, ':'),
      h('span', { class: 'v-calbox' }, step('Earlier minutes', '‹', () => { mm = (mm + 55) % 60; put(); }), h('b', {}, pad2(mm)), step('Later minutes', '›', () => { mm = (mm + 5) % 60; put(); })),
      h('span', { class: 'v-calqs' }, quick('9:00', 9), quick('Noon', 12), quick('6pm', 18)));
  };
  const draw = () => {
    const sel = dOf(proto.get.call(input)), today = todayIso();
    if (mode === 'months') {
      const head = h('div', { class: 'v-calhead' },
        nav('‹', 'Previous year', () => { vy--; draw(); }),
        monthOnly ? h('span', { class: 'v-caltitle' }, String(vy)) : h('button', { type: 'button', class: 'v-caltitle', onclick: () => { mode = 'days'; draw(); } }, String(vy)),
        nav('›', 'Next year', () => { vy++; draw(); }));
      const grid = h('div', { class: 'v-calmonths' }, MONTHS_L.map((m, i) => {
        const b = h('button', { type: 'button', class: 'v-calm' + (sel && sel.slice(0, 7) === `${vy}-${pad2(i + 1)}` ? ' on' : '') }, m.slice(0, 3));
        b.addEventListener('click', () => { if (monthOnly) { set(`${vy}-${pad2(i + 1)}`); return; } vm = i; mode = 'days'; draw(); });
        return b;
      }));
      const mfoot = monthOnly ? [h('div', { class: 'v-calfoot' },
        h('button', { type: 'button', class: 'v-callink', onclick: () => set('') }, 'Clear'),
        h('button', { type: 'button', class: 'v-callink', onclick: () => set(todayIso().slice(0, 7)) }, 'This month'))] : [];
      cal.replaceChildren(head, grid, ...mfoot);
      return;
    }
    const first = new Date(vy, vm, 1), lead = (first.getDay() + 6) % 7, dim = new Date(vy, vm + 1, 0).getDate();
    const head = h('div', { class: 'v-calhead' },
      nav('‹', 'Previous month', () => { if (--vm < 0) { vm = 11; vy--; } draw(); }),
      h('button', { type: 'button', class: 'v-caltitle', 'data-hint': 'Pick a month or year', onclick: () => { mode = 'months'; draw(); } }, `${MONTHS_L[vm]} ${vy} ▾`),
      nav('›', 'Next month', () => { if (++vm > 11) { vm = 0; vy++; } draw(); }));
    const wd = h('div', { class: 'v-calwd', 'aria-hidden': 'true' }, ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => h('span', {}, d)));
    const cells = [];
    const total = Math.ceil((lead + dim) / 7) * 7;
    for (let i = 0; i < total; i++) {
      const d = new Date(vy, vm, 1 - lead + i);
      const v = isoOf(d.getFullYear(), d.getMonth(), d.getDate());
      const b = h('button', { type: 'button', class: 'v-cald' + (d.getMonth() !== vm ? ' out' : '') + (v === today ? ' today' : '') + (v === sel ? ' on' : ''), 'aria-label': nice(v) }, String(d.getDate()));
      b.addEventListener('click', () => set(v));
      cells.push(b);
    }
    const foot = h('div', { class: 'v-calfoot' },
      h('button', { type: 'button', class: 'v-callink', onclick: () => set('') }, 'Clear'),
      h('button', { type: 'button', class: 'v-callink', onclick: () => set(todayIso()) }, 'Today'));
    cal.replaceChildren(head, wd, h('div', { class: 'v-caldays' }, cells), ...(withTime ? [timeRow()] : []), foot);
  };
  btn.addEventListener('click', () => {
    if (!cal.hidden) { closeCal(); return; }
    closeCal();
    const v = dOf(proto.get.call(input)) || todayIso();
    vy = Number(v.slice(0, 4)); vm = Number(v.slice(5, 7)) - 1; mode = monthOnly ? 'months' : 'days';
    draw(); cal.hidden = false; wrap.classList.add('open');
    openCal = () => { cal.hidden = true; wrap.classList.remove('open'); };
    (cal.querySelector('.v-cald.on, .v-calm.on') || cal.querySelector('.v-cald.today') || cal.querySelector('.v-cald, .v-calm'))?.focus();
  });
}

// ---------------------------------------------------------------- suggestions while you type
// Shows up to 8 matches under the box once you've typed something; ↑ ↓ to move, Enter or tap to pick, Esc to close.
export function suggest(inp, getItems, onPick = null) {
  const box = h('div', { class: 'v-sug', role: 'listbox', hidden: true });
  let items = [], at = -1;
  const place = () => {
    const host = inp.offsetParent || inp.parentElement;
    if (box.parentElement !== host) host.appendChild(box);
    box.style.setProperty('top', `${inp.offsetTop + inp.offsetHeight + 4}px`);
    box.style.setProperty('left', `${inp.offsetLeft}px`);
    box.style.setProperty('width', `${inp.offsetWidth}px`);
  };
  const close = () => { box.hidden = true; at = -1; };
  let picking = false;
  const pick = (v) => {
    picking = false; close();
    if (onPick) { inp.value = ''; onPick(v); inp.focus(); return; }
    inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); inp.focus();
  };
  inp.isPicking = () => picking;
  const draw = () => {
    const t = inp.value.trim().toLowerCase();
    if (!t) return close();
    const all = [...new Set(getItems())];
    items = [...all.filter((x) => x.toLowerCase().startsWith(t)), ...all.filter((x) => !x.toLowerCase().startsWith(t) && x.toLowerCase().includes(t))]
      .filter((x) => x.toLowerCase() !== t).slice(0, 8);
    if (!items.length) return close();
    at = Math.min(at, items.length - 1);
    box.replaceChildren(...items.map((x, i) => {
      const i0 = x.toLowerCase().indexOf(t);
      const o = h('div', { class: 'v-sugi' + (i === at ? ' on' : ''), role: 'option' }, x.slice(0, i0), h('b', null, x.slice(i0, i0 + t.length)), x.slice(i0 + t.length));
      // press keeps the box open and the cursor in place; the choice is made when the press ends,
      // so a long press, a trackpad tap or a touch screen all land on the same thing
      o.addEventListener('pointerdown', (e) => { e.preventDefault(); picking = true; });
      o.addEventListener('click', (e) => { e.preventDefault(); pick(x); });
      return o;
    }));
    place(); box.hidden = false;
  };
  inp.addEventListener('input', (e) => { if (e.isTrusted) { at = -1; draw(); } });
  inp.addEventListener('blur', () => setTimeout(() => { if (!picking) close(); }, 120));
  document.addEventListener('pointerup', () => setTimeout(() => { picking = false; }, 300), true);
  inp.addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; draw(); }
    else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); e.stopImmediatePropagation(); pick(items[at]); }
    else if (e.key === 'Escape') { e.stopPropagation(); close(); }
  }, true);
}

export function confirmBox(text, yes = 'Yes, delete it') {
  return new Promise((res) => modal('Are you sure?', (close) => h('div', null,
    h('p', { class: 'v-p' }, text),
    h('div', { class: 'v-row v-center' },
      h('button', { type: 'button', class: 'v-btn ghost', onclick: () => { close(); res(false); } }, 'Keep it'),
      h('button', { type: 'button', class: 'v-btn danger', onclick: () => { close(); res(true); } }, yes))), { icon: '✘' }));
}

// ---------------------------------------------------------------- form fields
export const field = (label, input, hint) => h('label', { class: 'v-field' }, h('span', { class: 'v-lb' }, label), input, hint ? h('small', { class: 'v-hint' }, hint) : null);
export const textIn = (value, ph = '', type = 'text', extra = {}) => h('input', { class: 'v-in', type, value: value ?? '', placeholder: ph, ...extra });
export const area = (value, ph = '', rows = 4) => { const t = h('textarea', { class: 'v-in', rows, placeholder: ph }); t.value = value || ''; return t; };

export function chips(options, current, multi = false, max = 0) {
  let val = multi ? new Set(current || []) : current;
  const wrap = h('div', { class: 'v-chips', role: multi ? 'group' : 'radiogroup' });
  const draw = () => { wrap.replaceChildren(...options.map(([k, label]) => {
    const on = multi ? val.has(k) : val === k;
    return h('button', { type: 'button', class: 'v-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { if (multi) { if (val.has(k)) val.delete(k); else { if (max && val.size >= max) { toast(`Up to ${max}`); return; } val.add(k); } } else val = k; draw(); wrap.dispatchEvent(new Event('change')); } }, label);
  })); };
  draw();
  wrap.get = () => (multi ? [...val] : val);
  wrap.set = (x) => { val = multi ? new Set(x || []) : x; draw(); };
  return wrap;
}

// half-star picker: tap the left half of a star for a half
export function starPick(value, kind = 'stars') {
  let v = Number(value) || 0;
  const vis = kind === 'stars' ? stars(v, 'bs-stars v-pick') : flames(v, 'bs-flames v-pick');
  const num = h('b', { class: 'v-picknum' });
  const wrap = h('div', { class: 'v-pickw' });
  // shows the value exactly; a rating you already have (3.2, say) stays 3.2 unless you pick a new one.
  // Your own taps and arrow keys move in half stars, as before
  const draw = () => { vis.style.setProperty(kind === 'stars' ? '--r' : '--s', fillPct(v, kind === 'stars' ? 'star' : 'flame')); num.textContent = v ? String(Math.round(v * 100) / 100) : '–'; wrap.setAttribute('aria-valuenow', String(v)); };
  const set = (n) => { v = clamp(Math.round(n * 2) / 2, 0, 5); draw(); };
  vis.addEventListener('click', (e) => { const r = vis.getBoundingClientRect(); const n = Math.ceil(((e.clientX - r.left) / r.width) * 10) / 2; set(n === v ? 0 : n); });
  wrap.setAttribute('role', 'slider'); wrap.setAttribute('tabindex', '0'); wrap.setAttribute('aria-valuemin', '0'); wrap.setAttribute('aria-valuemax', '5');
  wrap.setAttribute('aria-label', kind === 'stars' ? 'Rating' : 'Spice');
  wrap.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { set(v + 0.5); e.preventDefault(); } if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { set(v - 0.5); e.preventDefault(); } });
  wrap.append(vis, num); v = clamp(v, 0, 5); draw();
  wrap.get = () => v;
  return wrap;
}

// tags: type and press Enter (or comma); suggestions come from what you already use
export function tagInput(current, suggestions = [], ph = 'Type and press Enter', cls = '') {
  let val = uniq(current || []);
  const list = 'dl' + Math.random().toString(36).slice(2);
  const inp = h('input', { class: 'v-in v-tagin', placeholder: ph, autocomplete: 'off' });
  void list;
  const addTag = (t) => { val = uniq([...val, t]); draw(); const last = box.lastElementChild; last?.classList.add('v-new'); setTimeout(() => last?.classList.remove('v-new'), 700); };
  suggest(inp, () => suggestions.filter((x) => !val.includes(x)), (t) => addTag(t));
  const box = h('div', { class: 'bs-tags v-tagbox' });
  const draw = () => box.replaceChildren(...val.map((t) => h('span', { class: 'bs-tag ' + cls }, t, h('button', { type: 'button', class: 'v-tagx', 'aria-label': 'Remove ' + t, onclick: () => { val = val.filter((x) => x !== t); draw(); } }, '×'))));
  const addNow = () => { const parts = inp.value.split(',').map((x) => x.trim()).filter(Boolean); if (parts.length) { val = uniq([...val, ...parts]); inp.value = ''; draw(); } };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addNow(); } if (e.key === 'Backspace' && !inp.value && val.length) { val.pop(); draw(); } });
  inp.addEventListener('change', addNow);
  inp.addEventListener('blur', () => { if (!inp.isPicking?.()) addNow(); });
  draw();
  const wrap = h('div', { class: 'v-tagw' }, box, inp);
  wrap.get = () => { addNow(); return val; };
  return wrap;
}

// cover: upload a photo, or paste a web link
export function coverPick(current, onPick, saveCover) {
  let val = current || null;
  const prev = h('div', { class: 'v-cvprev' });
  const draw = () => prev.replaceChildren(val ? cover(val, 'v-cvimg') : h('span', { class: 'v-cvnone' }, 'No cover yet'));
  const file = h('input', { type: 'file', accept: 'image/*', class: 'v-sr', 'aria-label': 'Upload a cover photo' });
  file.addEventListener('change', async () => {
    const f = file.files?.[0]; if (!f) return;
    try { prev.replaceChildren(h('span', { class: 'v-cvnone' }, 'Adding…')); val = await saveCover(f); draw(); onPick?.(val); } catch (e) { toast(e.message); draw(); }
  });
  const url = textIn(val?.url || '', 'or paste a link to a cover picture', 'url');
  url.addEventListener('change', () => { const u = safeImg(url.value); if (u) { val = { url: u }; draw(); } else if (url.value) toast('That link doesn\'t look like a picture link.'); });
  draw();
  const wrap = h('div', { class: 'v-cv' }, prev, h('div', { class: 'v-cvside' },
    h('button', { type: 'button', class: 'v-btn small', onclick: () => file.click() }, 'Upload a photo'), file, url,
    h('button', { type: 'button', class: 'v-link', onclick: () => { val = null; url.value = ''; draw(); } }, 'Remove cover')));
  wrap.get = () => val;
  return wrap;
}

// A strip of pictures (a character's extra pictures): each one shown, with × to take it out and ‹ › (or dragging,
// with a mouse) to move it. "Add" opens a box to paste one or more picture links, or to upload from the device.
// Links must be https:; Pinterest pin pages (not pictures) are caught with a hint, and Pinterest's small sizes
// are swapped for the 736px one. Uploads go through saveCover, which only accepts real pictures and shrinks them.
const PIN_PAGE = /^https:\/\/(?:[a-z]{2,3}\.)?(?:www\.)?(?:pinterest\.[a-z.]+\/pin\/|pin\.it\/)/i;
export function pinSharp(u) { return u.replace(/^(https:\/\/i\.pinimg\.com\/)(?:\d+x(?:\d+)?|\d+x\d+_RS)\//i, '$1736x/'); }
// One small round picture (a relationship or companion): tap it to paste a link, upload, or take the picture off.
// Same checks as picStrip: https: only, Pinterest pin pages caught, small Pinterest sizes made sharper.
export function picDot(current, saveCover, who = 'them', onChange = () => {}) {
  let pic = current && (current.url || current.driveId || current.blob) ? { ...current } : null;
  const face = h('button', { type: 'button', class: 'v-dot', 'aria-expanded': 'false', 'aria-label': `Picture for ${who}`, 'data-hint': 'Add or change the picture' });
  const linkIn = h('input', { type: 'url', class: 'v-in', placeholder: 'Paste the picture link (Pinterest: right-click it → Copy image address)' });
  const file = h('input', { type: 'file', accept: 'image/*', class: 'v-sr', 'aria-label': `Upload a picture for ${who}` });
  const note = h('p', { class: 'v-strip-note', 'aria-live': 'polite' });
  const drawFace = () => {
    face.classList.toggle('none', !pic); face.classList.remove('bad');
    face.replaceChildren(pic ? cover(pic, 'v-dot-img') : h('span', { 'aria-hidden': 'true' }, '+'));
    face.querySelector('img')?.addEventListener('error', () => { face.classList.add('bad'); note.replaceChildren('That picture didn’t load. Its link may be broken, or the site may not allow other pages to show it.'); });
  };
  const useLink = () => {
    const raw = linkIn.value.trim(); if (!raw) return;
    if (PIN_PAGE.test(raw)) { note.replaceChildren('That’s the pin’s page, not the picture. Open the pin, right-click the picture and choose Copy image address (on a phone: press and hold it, then Copy image).'); return; }
    const u = safeImg(raw);
    if (!u || !u.startsWith('https:')) { note.replaceChildren('That doesn’t look like a picture link (it needs to start with https://).'); return; }
    pic = { url: pinSharp(u) }; onChange(pic); linkIn.value = ''; note.replaceChildren(''); drawFace(); shut();
  };
  linkIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); useLink(); } });
  linkIn.addEventListener('paste', () => setTimeout(useLink, 0));
  file.addEventListener('change', async () => {
    const f = file.files && file.files[0]; file.value = '';
    if (!f || !/^image\//.test(f.type)) return;
    note.replaceChildren('Adding the picture…');
    try { pic = await saveCover(f); onChange(pic); note.replaceChildren(''); drawFace(); shut(); } catch (e) { note.replaceChildren(e.message); }
  });
  const panel = h('div', { class: 'v-dotpanel', hidden: true }, linkIn,
    h('div', { class: 'v-row' }, h('button', { type: 'button', class: 'v-btn small', onclick: useLink }, 'Use this link'),
      h('button', { type: 'button', class: 'v-btn small ghost', onclick: () => file.click() }, 'Upload from device'),
      h('button', { type: 'button', class: 'v-link', onclick: () => { pic = null; onChange(null); drawFace(); shut(); } }, 'No picture'), file), note);
  const shut = () => { panel.hidden = true; face.setAttribute('aria-expanded', 'false'); };
  face.addEventListener('click', () => { panel.hidden = !panel.hidden; face.setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden) linkIn.focus(); });
  drawFace();
  return { face, panel, get: () => (pic ? { ...pic } : null) };
}

export function picStrip(current, saveCover, label = 'picture') {
  let list = (current || []).filter((p) => p && (p.url || p.driveId || p.blob)).map((p) => ({ ...p }));
  const row = h('div', { class: 'v-strip' });
  const note = h('p', { class: 'v-strip-note', 'aria-live': 'polite' });
  const warn = h('p', { class: 'v-strip-note' });   // its own line, so it never hides what Add said
  const say = (t) => note.replaceChildren(t || '');
  let dragFrom = -1;
  const move = (a, b) => { if (b < 0 || b >= list.length) return; const [x] = list.splice(a, 1); list.splice(b, 0, x); draw(); };
  const draw = () => {
    warn.replaceChildren();
    row.replaceChildren(...list.map((p, i) => {
      const t = h('div', { class: 'v-strip-pic', draggable: 'true' }, cover(p, 'v-strip-img'),
        h('button', { type: 'button', class: 'v-strip-x', 'aria-label': `Take out ${label} ${i + 1}`, 'data-hint': 'Take out', onclick: () => { list.splice(i, 1); draw(); } }, '×'),
        h('div', { class: 'v-strip-mv' },
          h('button', { type: 'button', 'aria-label': `Move ${label} ${i + 1} earlier`, disabled: i === 0, onclick: () => move(i, i - 1) }, '‹'),
          h('button', { type: 'button', 'aria-label': `Move ${label} ${i + 1} later`, disabled: i === list.length - 1, onclick: () => move(i, i + 1) }, '›')));
      const im = t.querySelector('img');
      if (im) im.addEventListener('error', () => { t.classList.add('bad'); warn.replaceChildren('A picture with a dashed pink edge didn\'t load. Its link may be broken, or the site may not allow other pages to show it.'); });
      t.addEventListener('dragstart', (e) => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; t.classList.add('drag'); });
      t.addEventListener('dragend', () => t.classList.remove('drag'));
      t.addEventListener('dragover', (e) => { if (dragFrom >= 0) e.preventDefault(); });
      t.addEventListener('drop', (e) => { e.preventDefault(); if (dragFrom >= 0 && dragFrom !== i) move(dragFrom, i); dragFrom = -1; });
      return t;
    }), add);
  };
  // the Add box: paste links (one or more) or upload
  const links = h('textarea', { class: 'v-in v-strip-links', 'data-plain': '', rows: 2, placeholder: 'Paste picture links here. On Pinterest: right-click the picture → Copy image address. You can paste several at once.' });
  const file = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'v-sr', 'aria-label': `Upload ${label}s` });
  const addLinks = () => {
    const bits = links.value.split(/\s+/).map((u) => u.trim()).filter(Boolean);
    if (!bits.length) return;
    let added = 0, pinPage = 0, bad = 0;
    for (const b of bits) {
      if (PIN_PAGE.test(b)) { pinPage++; continue; }
      const u = safeImg(b);
      if (!u || !u.startsWith('https:')) { bad++; continue; }
      const sharp = pinSharp(u);
      if (!list.some((p) => p.url === sharp)) { list.push({ url: sharp }); added++; }
    }
    links.value = ''; draw();
    const msg = [];
    if (added) msg.push(`Added ${added} ✦`);
    if (pinPage) msg.push(`${pinPage === 1 ? 'One link was' : `${pinPage} links were`} a Pinterest pin's page, not the picture. Open the pin, right-click the picture and choose Copy image address (on a phone: press and hold it, then Copy image).`);
    if (bad) msg.push(`${bad === 1 ? 'One link doesn\'t' : `${bad} links don't`} look like a picture link (it needs to start with https://).`);
    say(msg.join(' '));
  };
  const upload = async (files) => {
    const fs = [...files].filter((f) => /^image\//.test(f.type));
    if (!fs.length) return;
    say(`Adding ${fs.length === 1 ? 'the picture' : `${fs.length} pictures`}…`);
    let n = 0;
    for (const f of fs) { try { list.push(await saveCover(f)); n++; draw(); } catch (e) { toast(e.message); } }
    say(n ? `Added ${n} ✦` : '');
  };
  file.addEventListener('change', () => { const fs = file.files; upload(fs).finally(() => { file.value = ''; }); });
  links.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addLinks(); } });
  // pasting a picture itself (copied from a site or a screenshot) uploads it; pasted text goes in the box as normal
  links.addEventListener('paste', (e) => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); upload(fs); } else setTimeout(() => { if (/\n|\s/.test(links.value.trim()) || /^https:/.test(links.value.trim())) addLinks(); }, 0); });
  const panel = h('div', { class: 'v-strip-panel', hidden: true }, links,
    h('div', { class: 'v-row' }, h('button', { type: 'button', class: 'v-btn small', onclick: addLinks }, 'Add these links'),
      h('button', { type: 'button', class: 'v-btn small ghost', onclick: () => file.click() }, 'Upload from device'), file));
  const add = h('button', { type: 'button', class: 'v-strip-add', 'aria-expanded': 'false', onclick: () => { panel.hidden = !panel.hidden; add.setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden) links.focus(); } }, h('span', { 'aria-hidden': 'true' }, '+'), 'Add');
  draw();
  const wrap = h('div', { class: 'v-stripw' }, row, panel, note, warn);
  wrap.get = () => list.map((p) => ({ ...p }));
  return wrap;
}

export const btn = (text, onclick, cls = '') => h('button', { type: 'button', class: 'v-btn ' + cls, onclick }, text);
export { lastRead };
