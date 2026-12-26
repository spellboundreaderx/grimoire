// The page skeleton: the same structure Obsidian's reading view builds, so the
// vault's own CSS applies exactly as it does in Obsidian.
import { html, join, none, trusted } from './html.js?v=202612011845';

// Obsidian's chevron for foldable callouts
const FOLD = trusted`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;

export const enc = (s) => encodeURIComponent(String(s ?? ''));
export const L = {
  home: '#/',
  book: (b) => `#/book/${enc(typeof b === 'string' ? b : b.id)}`,
  author: (n) => `#/author/${enc(n)}`,
  genre: (g) => `#/genre/${enc(g)}`,
  trope: (t) => `#/trope/${enc(t)}`,
  genreY: (g, y) => `#/genre/${enc(g)}/${enc(y)}`,
  tropeY: (t, y) => `#/trope/${enc(t)}/${enc(y)}`,
  bindingsY: (f, y) => `#/bindings/${enc(f)}/${enc(y)}`,
  series: (s) => `#/series/${enc(s)}`,
  archive: (y) => `#/archive/${y}`,
  manhwa: (m) => `#/manhwa/${enc(typeof m === 'string' ? m : m.id)}`,
  mhTag: (kind, t, y) => `#/manhwa/${kind === 'trope' ? 'trope' : 'genre'}/${enc(t)}${y ? '/' + enc(y) : ''}`,
};

// one block of the note
export const B = {
  div: (inner) => html`<div class="el-div">${inner}</div>`,
  p: (inner) => html`<div class="el-p"><p dir="auto">${inner}</p></div>`,
  h2: (text) => html`<div class="el-h2"><h2 dir="auto" data-heading="${text}">${text}</h2></div>`,
  br: () => html`<div class="el-p"><p dir="auto"><br></p></div>`,
  // a ```dataview LIST WITHOUT ID``` block
  list: (items, empty = 'list') => html`<div class="el-pre"><div class="block-language-dataview node-insert-event">${
    items.length ? html`<ul class="dataview list-view-ul">${items.map((i) => html`<li>${i}</li>`)}</ul>`
      : html`<div class="dataview dataview-error-box"><p class="dataview dataview-error-message">Dataview: No results to show for ${empty} query.</p></div>`}</div></div>`,
  // a ```dataview TABLE WITHOUT ID``` block (rows of cells)
  table: (cols, rows) => html`<div class="el-pre"><div class="block-language-dataview node-insert-event">${
    rows.length ? html`<table class="dataview table-view-table"><thead class="table-view-thead"><tr class="table-view-tr-header">${cols.map((c) => html`<th class="table-view-th"><span>${c}</span></th>`)}</tr></thead><tbody class="table-view-tbody">${
      rows.map((r) => html`<tr>${r.map((c) => html`<td>${c}</td>`)}</tr>`)}</tbody></table>`
      : html`<div class="dataview dataview-error-box"><p class="dataview dataview-error-message">Dataview: No results to show for table query.</p></div>`}</div></div>`,
  callout: (type, { title = '', meta = '', fold = '', content = none, wrap = true } = {}) => {
    const c = html`<div data-callout-metadata="${meta}" data-callout-fold="${fold}" data-callout="${type}" class="callout${fold ? ' is-collapsible' : ''}${fold === '-' ? ' is-collapsed' : ''}"><div class="callout-title" dir="auto"><div class="callout-icon"></div><div class="callout-title-inner">${title}</div>${fold ? html`<div class="callout-fold">${FOLD}</div>` : none}</div><div class="callout-content">${content}</div></div>`;
    return wrap ? html`<div class="el-div">${c}</div>` : c;
  },
  // the search line Meta Bind draws: [ input ][ Seek ]
  search: (key, value, placeholder, seekLabel = 'Seek') => html`<p dir="auto"><span class="mb-view-wrapper mb-inline"><span class="mb-input mb-input-type-text"><input type="search" class="mb-input-text" data-search="${key}" value="${value}" placeholder="${placeholder}" enterkeyhint="search" autocomplete="off" spellcheck="false" aria-label="${placeholder}"></span></span> <span class="mb-view-wrapper mb-inline"><span class="mb-button"><button type="button" class="mb-button-inner" data-seek="${key}">${seekLabel}</button></span></span></p>`,
  // a whole note embedded in this one (like ![[Quote Vault]])
  embed: (cls, inner) => html`<div class="el-p"><span class="internal-embed markdown-embed inline-embed is-loaded"><div class="markdown-embed-content"><div class="markdown-preview-view markdown-rendered ${cls}"><div class="markdown-preview-sizer markdown-preview-section">${inner}</div></div></div></span></div>`,
};

const CONTENTS = [
  ['#/shelf', 'The Bookshelf'], ['#/tbr', 'The TBR Pile'], ['#/faves', 'The Faves'], ['#/bindings', 'The Bindings'], ['#/series', 'Series & Sagas'],
  ['#/authors', 'The Authors'], ['#/genres', 'Genres & Tropes'], ['#/upcoming', 'The Horizon'], ['#/archive', 'The Archive'], ['#/crowning', 'The Crowning'], ['#/hearts', 'Hall of Hearts'],
  ['#/quotes', 'The Quotes'], ['#/manhwa', 'Manhwa Diary'], ['#/settings', 'Settings'],
];

// The side rail (drawn outside the note by rail.js): each page just says what it can edit
export const CONTENTS_LIST = CONTENTS;
export const railState = { actions: [] };
export function nav(actions = []) { railState.actions = actions; return none; }

// the whole note
export function note({ cls = '', blocks = [], actions = [], noNav = false, home = true }) {
  return html`<div class="markdown-reading-view"><div class="markdown-preview-view markdown-rendered node-insert-event is-readable-line-width allow-fold-headings show-indentation-guide ${cls}" tabindex="-1" id="main"><div class="markdown-preview-sizer markdown-preview-section"><div class="markdown-preview-pusher"></div><div class="mod-header"></div>${noNav ? none : nav(actions)}${join(blocks)}<div class="mod-footer"></div></div></div></div>`;
}
