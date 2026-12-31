// The Quote Vault (qd-vault) and its two dashboards: the Night Sky (qd-page qd-sky)
// and Sealed Lines (qd-page qd-seals), built like your quote notes.
import { md } from '../parts.js?v=202612011845';
import { html, join, none } from '../html.js?v=202612011845';
import { note, B, L } from '../note.js?v=202612011845';
import { lib } from '../store.js?v=202612011845';
import { lc } from '../rows.js?v=202612011845';
import { search } from '../uistate.js?v=202612011845';
import { TAGS } from './book.js?v=202612122215';

const ORDER = ['badass', 'cute', 'faves', 'heartbreaking', 'holy-shit', 'lol', 'relateable', 'book-boyfriend', 'yearning', 'devoted', 'possessive', 'tension', 'ominous', 'foreshadowing', 'profound'];
const bookOf = (q) => (q.bookId ? lib().books.find((b) => b.id === q.bookId) : null);
const lines = (s) => join(String(s || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => md(p)), html`<br><br>`);
function subLine(q) {
  const b = bookOf(q);
  const author = q.author || (b ? (b.authors || [])[0] : '');
  return html`${b ? html`<a class="internal-link" href="${L.book(b)}">${b.title}</a>` : q.book || none} ${author ? html`<a class="internal-link" href="${L.author(author)}">${author}</a>` : none} ${(q.tags || []).map((t) => html`<a href="#${t}" class="tag" target="_blank" rel="noopener nofollow">#${t}</a> `)}`;
}
const quoteLi = (q) => html`<li data-line="0" dir="auto"><span class="list-bullet"></span><span class="qd-words" data-act="edit-quote:${q.id}" data-hint="Tap to edit this quote">${lines(q.text)}</span><ul class="has-list-bullet"><li dir="auto"><span class="list-bullet"></span>${subLine(q)}</li>${q.comment ? html`<li dir="auto" class="qd-cmt" tabindex="0"><span class="list-bullet"></span>${md(q.comment)}</li>` : none}</ul></li>`;
const vaultBlocks = (starred = false) => [
  B.div(html`<div class="qv"><div class="qd-ttl">The Quote Vault</div><div class="qd-moons">☾ ✦ ☽</div><div class="qd-sub">every quote lives here once; the dashboards show them</div></div>`),
  html`<div class="el-ul"><ul class="has-list-bullet">${lib().quotes.filter((q) => q.text && (!starred || (q.tags || []).some(Boolean))).map(quoteLi)}</ul></div>`,
];
const ACTS = [['✦ Switch view ✦'], ['The night sky', 'go:#/quotes'], ['Sealed lines', 'go:#/quotes/seals'], ['The quote vault', 'go:#/quotes/vault'], ['✦ Your homepage ✦'], ['Homepage quotes…', 'home-quotes']];

export function quoteVault() {
  return note({ cls: 'qd-vault', actions: ACTS, blocks: vaultBlocks() });
}

export function quoteDash(kind = 'sky') {
  const term = lc((search.quotes || '').trim());
  const hits = term ? lib().quotes.filter((q) => { const b = bookOf(q); return lc([q.text, b?.title, q.book, q.author, ...(b?.authors || []), ...(q.tags || []).map((t) => '#' + t), q.comment].join(' ')).includes(term); }) : [];
  const results = term ? B.list(hits.map((q) => html`<span class="qd-hq">${lines(q.text)}</span><span class="qd-hs">${subLine(q)}</span><span class="qd-hcm">${md(q.comment || '')}</span>`)) : B.list([]);
  const head = kind === 'sky'
    ? html`<div class="qd-in"><div class="qd-ttl">The Night Sky</div><div class="qd-moons">☾ ✦ ☽</div><div class="qd-sub">every line that stayed with you</div></div>`
    : html`<div class="qd-in"><div class="qd-ttl">Sealed Lines</div><div class="qd-moons">☾ ✦ ☽</div><div class="qd-sub">break a seal to read what's inside</div></div>`;
  const picks = kind === 'sky'
    ? html`<div class="qd-pills"><details class="qd-pill qd-pick t-all" name="qd"><summary>All</summary></details>${ORDER.map((t) => html`<details class="qd-pill qd-pick t-${t}" name="qd"><summary>${TAGS[t]}</summary></details>`)}</div>`
    : html`<div class="qd-grid">${ORDER.map((t) => html`<details class="qd-seal qd-pick t-${t}" name="qd"><summary><span class="qd-wax"></span><span class="qd-name">${TAGS[t]}</span></summary></details>`)}</div><details class="qd-all qd-pick t-all" name="qd"><summary>✦ Read every quote</summary></details><div class="qd-hop"><details class="qd-mini qd-pick t-all" name="qd"><summary data-hint="Every quote" aria-label="Every quote"></summary></details>${ORDER.map((t) => html`<details class="qd-mini qd-pick t-${t}" name="qd"><summary data-hint="${TAGS[t]}" aria-label="${TAGS[t]}"></summary></details>`)}</div><details class="qd-shut" name="qd"><summary></summary></details>`;
  // Q3: once the moods scroll away, three small corner buttons: moods, search, back to top (light theme)
  const fab = kind === 'sky' ? html`<div class="qd-fab"><div class="qd-fab-pop" id="qd-fab-pop" hidden><div class="qd-fab-h">Show quotes that are…</div><div class="qd-fab-row"><button type="button" class="qd-fab-c" data-act="qd-fab:pick:all">All</button>${ORDER.map((t) => html`<button type="button" class="qd-fab-c" data-act="qd-fab:pick:${t}">${TAGS[t]}</button>`)}</div></div><button type="button" class="qd-fab-b l" data-act="qd-fab:moods" aria-expanded="false" aria-controls="qd-fab-pop" data-hint="Moods" aria-label="Moods">✦</button><button type="button" class="qd-fab-b" data-act="qd-fab:search" data-hint="Search" aria-label="Search">⌕</button><button type="button" class="qd-fab-b l" data-act="qd-fab:top" data-hint="Back to top" aria-label="Back to top">↑</button></div>` : none;
  const content = html`${head}${B.search('quotes', search.quotes || '', 'Seek a word · a book · an author…')}${results}${picks}${B.embed('qd-vault', join(vaultBlocks(true)))}${fab}`;
  return note({ cls: `qd-page qd-${kind === 'sky' ? 'sky' : 'seals'}`, actions: ACTS, blocks: [B.callout('qd-dash', { content })] });
}

import '../float.js?v=202612011845';   // quote comments float above the page
