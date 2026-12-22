// ---------------------------------------------------------------- frames around open pop-ups
// Some pop-ups only centre properly when the boxes around them drop their effects while open
// (no transform, no containment, and so on). That used to be done with style rules of the form
// "any element that contains an open pop-up", which the browser had to test against every element
// on every page, every time anything changed. Now the boxes are marked with a class the moment a
// pop-up opens (before the screen is painted, so nothing flickers) and unmarked when it closes,
// and the style rules only look for that class. Only class names are touched here.

// which pop-ups, the class their surrounding boxes get, and how far up the marking goes
const KINDS = [
  // series and book pop-ups: every box up to (not including) <body>
  { open: 'details.gt-pop[open]', cls: 'v-lift-gt', stop: (el) => el === document.body },
  { open: 'details.bp-pop[open]', cls: 'v-lift-bp', stop: (el) => el === document.body },
  // upcoming day pop-up and breakdown: boxes inside the note's pane only
  { open: 'details.up-ev[open], details.up-bdp[open]', cls: 'v-lift-up', stop: (el) => el.matches('.view-content') },
  // the contents card: every box up to <body>, except the app's own pane layers
  { open: '.callout[data-callout="vn"] details.vn-menu[open]', cls: 'v-lift-vn', stop: (el) => el === document.body,
    skip: (el) => el.matches('.workspace-leaf-content, .view-content, .markdown-preview-view, .cm-scroller') },
];

function mark(from, cls, stop, skip) {
  for (let el = from.parentElement; el && !stop(el); el = el.parentElement) if (!(skip && skip(el))) el.classList.add(cls);
}

export function lift() {
  for (const k of KINDS) {
    for (const el of document.querySelectorAll('.' + k.cls)) el.classList.remove(k.cls);
    for (const d of document.querySelectorAll(k.open)) mark(d, k.cls, k.stop, k.skip);
  }
  // sealed lines: while a seal is open, the boxes around its pop-up parts drop their effects
  for (const el of document.querySelectorAll('.v-lift-qd')) el.classList.remove('v-lift-qd');
  if (document.querySelector('.qd-seals .qd-pick[open]')) {
    for (const part of document.querySelectorAll('.view-content :is(.qd-hop, .qd-shut, .qd-vault)')) {
      mark(part, 'v-lift-qd', (el) => el.matches('.view-content'));
    }
  }
}

// boxes marked once after a page is drawn (they don't change while the page is open)
export function markPage(root) {
  // dashboard panels: the wrappers between a section and its panel are flattened
  for (const p of root.querySelectorAll('.witch-dash :is(.el-div, .el-pre) .panel')) {
    const top = p.closest('.el-div, .el-pre');
    for (let el = p.parentElement; el && el !== top; el = el.parentElement) el.classList.add('v-flat');
  }
  // the crowning bracket measures the box it sits in
  for (const b of root.querySelectorAll('.cr-br')) b.parentElement?.classList.add('cr-host');
  lift();
}

// any pop-up opening or closing anywhere: re-mark (runs before the next paint)
let queued = false;
new MutationObserver((list) => {
  if (queued) return;
  if (!list.some((m) => m.target instanceof Element && m.target.matches('details'))) return;
  queued = true;
  queueMicrotask(() => { queued = false; lift(); });
}).observe(document.documentElement, { attributes: true, attributeFilter: ['open'], subtree: true });
