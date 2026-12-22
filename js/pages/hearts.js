// Hall of Hearts: book boyfriends and girlfriends, ranked.
// Your number one sits on the throne; everyone else is the court, staggered so nothing leaves gaps.
import { html, none, img, hasPic } from '../html.js?v=202612011845';
import { note, B, L } from '../note.js?v=202612011845';
import { lib, book as getBook } from '../store.js?v=202612011845';
import { md, auLinks } from '../parts.js?v=202612011845';
import { search } from '../uistate.js?v=202612011845';

export const SCORES = [['red', '⚑', 'Red flag score', 10], ['obs', '♥', 'Obsession level', 10], ['vil', '†', 'Villain rating', 10], ['spice', '🔥', 'Spice level', 5]];
const SORTS = [['', 'My ranking'], ['red', 'Red flags'], ['obs', 'Obsession'], ['vil', 'Villainy'], ['spice', 'Spice'], ['bf', 'Boyfriends'], ['gf', 'Girlfriends']];
export const hearts = () => (lib().hearts ||= []);

function card(p, rank, throne = false) {
  const b = p.bookId ? getBook(p.bookId) : null;
  const bookName = b ? b.title : p.book || '', authors = b ? (b.authors || []) : p.author ? [p.author] : [];
  const pics = (p.pics || []).filter(hasPic);
  const quote = String(p.quote || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  const long = String(p.quote || '').length > 230;
  const qhtml = quote.map((q) => html`<p>${md(q)}</p>`);
  return html`<div class="hh${rank === 1 ? ' top' : ''}${throne ? ' throne' : ''}" data-hh="${p.id}">
    <div class="hh-pic">${pics.length ? pics.map((c, i) => img(c, html`class="hh-img${i === 0 ? ' on' : ''}" alt="${p.name}"`)) : html`<span class="hh-none">✦</span>`}
      <span class="hh-seal">${rank}</span><a href="#" class="hh-edit" data-act="edit-heart:${p.id}">✎ edit</a>
      ${pics.length > 1 ? html`<button type="button" class="hh-nav l" data-hhnav="-1" aria-label="Previous picture">‹</button><button type="button" class="hh-nav r" data-hhnav="1" aria-label="Next picture">›</button><div class="hh-dots">${pics.map((_, i) => html`<i class="${i === 0 ? 'on' : ''}"></i>`)}</div>` : none}</div>
    <div class="hh-body"><div><div class="hh-name">${p.name}</div>${bookName ? (b ? html`<a class="internal-link hh-bk" href="${L.book(b.id)}">${bookName}</a>` : html`<div class="hh-bk">${bookName}</div>`) : none}${authors.length ? html`<div class="hh-au">${auLinks(authors)}</div>` : none}</div>
      ${p.desc ? html`<div class="hh-p">${md(p.desc)}</div>` : none}
      <div class="hh-scores">${SCORES.map(([k, g, l, mx]) => { const v = Number(p.scores?.[k]) || 0; return html`<div class="hh-sc"><div><em>${g}</em>${l}</div><b>${v}/${mx}</b><span><i data-s="width:${Math.round((v / mx) * 100)}%"></i></span></div>`; })}</div>
      ${(p.tags || []).length ? html`<div class="hh-tags">${p.tags.map((t) => html`<span>${t}</span>`)}</div>` : none}
      ${p.why ? html`<div class="hh-h">Why they called to me</div><div class="hh-p">${md(p.why)}</div>` : none}
      ${quote.length ? (long ? html`<details class="hq-b long"><summary><div class="hq-txt">${qhtml}</div><span class="hq-more">read the rest ✦</span></summary><div class="hq-full">${qhtml}</div></details>` : html`<div class="hq-b">${qhtml}</div>`) : none}
    </div></div>`;
}

export function heartsPage() {
  const all = hearts();
  const sort = search.hearts || '';
  const order = all.map((p, i) => ({ p, rank: i + 1 }));
  let court = order.slice(1);
  if (sort === 'bf' || sort === 'gf') court = court.filter(({ p }) => (p.kind || 'bf') === sort);
  else if (sort) court = court.slice().sort((a, b) => (Number(b.p.scores?.[sort]) || 0) - (Number(a.p.scores?.[sort]) || 0) || a.rank - b.rank);
  const sub = html`<div class="sub hh-intro">every book boyfriend and girlfriend, ranked</div>`;
  if (!all.length) {
    return note({ cls: 'witch-archive hh-page', actions: [['Add a book boyfriend or girlfriend', 'add-heart']],
      blocks: [B.div(html`<div class="panel"><div class="ttl">✦ Hall of Hearts ✦</div><div class="moons">○ ◐ ● ◑ ○</div>${sub}<div class="card hh-empty"><div class="ct">The throne is empty</div><div class="sub">Add the characters who ruined you, then rank them.</div><a href="#" class="wa-cgo" data-act="add-heart">Add the first one ✦</a></div></div>`)] });
  }
  return note({
    cls: 'witch-archive hh-page',
    actions: [['Add a book boyfriend or girlfriend', 'add-heart'], ['✦ Edit someone ✦'], ...all.map((p, i) => [`${i + 1}. ${p.name}`, `edit-heart:${p.id}`])],
    blocks: [B.div(html`<div class="panel"><div class="ttl">✦ Hall of Hearts ✦</div><div class="moons">○ ◐ ● ◑ ○</div>${sub}
      <div class="card"><div class="ct">The throne</div><div class="sub">your number one</div>${card(order[0].p, 1, true)}</div>
      ${all.length > 1 ? html`<div class="card hh-courtcard"><div class="ct">The court</div><div class="sub">everyone else${sort ? '' : ', in your order'} · ${all.length - 1} ${all.length === 2 ? 'heart' : 'hearts'}</div>
        <div class="hh-sort">${SORTS.map(([k, l]) => html`<a href="#" class="${k === sort ? 'on' : ''}" data-act="heart-sort:${k}">${l}</a>`)}</div>
        ${court.length ? html`<div class="hh-court">${court.map(({ p, rank }) => card(p, rank))}</div>` : html`<div class="sub">Nobody here yet.</div>`}</div>` : none}
    </div>`)],
  });
}

// ‹ › step through someone's pictures (no page redraw)
document.addEventListener('click', (e) => {
  const n = e.target.closest('[data-hhnav]'); if (!n) return;
  e.preventDefault(); e.stopPropagation();
  const box = n.closest('.hh-pic'); const imgs = [...box.querySelectorAll('.hh-img')]; const dots = [...box.querySelectorAll('.hh-dots i')];
  const cur = Math.max(0, imgs.findIndex((x) => x.classList.contains('on')));
  const nx = (cur + Number(n.dataset.hhnav) + imgs.length) % imgs.length;
  imgs.forEach((x, i) => x.classList.toggle('on', i === nx)); dots.forEach((x, i) => x.classList.toggle('on', i === nx));
}, true);
// swipe on phones
let sx = null;
document.addEventListener('touchstart', (e) => { const p = e.target.closest('.hh-pic'); sx = p && p.querySelectorAll('.hh-img').length > 1 ? [p, e.touches[0].clientX] : null; }, { passive: true });
document.addEventListener('touchend', (e) => {
  if (!sx) return; const [p, x0] = sx; sx = null; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) < 45) return;
  p.querySelector(`[data-hhnav="${dx < 0 ? 1 : -1}"]`)?.click();
});
