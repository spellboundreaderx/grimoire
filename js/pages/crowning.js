// The Crowning: a book for each month, then they fight it out.
// Round I: Jan v Feb, Mar v Apr … · Round II: each half crowns one of its three winners · the final.
import { html, none, img, hasPic } from '../html.js?v=202612011845';
import { note, B, L } from '../note.js?v=202612011845';
import { lib, book as getBook } from '../store.js?v=202612011845';
import { R, books, MONTHS, MON } from '../rows.js?v=202612011845';
import { archiveYears } from './archive.js?v=202612011845';

// books you finished in a month (newest read counts), best rated first; first reads only, unless all
// a re-read: marked as one, or finished once already before this month
const reread = (x, key) => !!x.b.reread || x.rgs.some((g) => g.e && g.e.slice(0, 7) < key);
// all = true keeps re-reads in (the ✎ list, so one can still be chosen by hand)
export function monthBooks(Y, m, all = false) {
  const key = `${Y}-${String(m).padStart(2, '0')}`;
  return books().map(R).filter((x) => x.st !== 'trash' && x.st !== 'dnf' && x.rgs.some((g) => g.e && g.e.startsWith(key)))
    .filter((x) => all || !reread(x, key))
    .sort((a, b) => b.rt - a.rt || (b.fv ? 1 : 0) - (a.fv ? 1 : 0) || a.name.localeCompare(b.name));
}
export function crownState(Y) {
  const c = lib().crowning?.[Y] || {};
  const picks = {};
  for (let m = 1; m <= 12; m++) {
    const set = c.picks?.[m]; const cand = monthBooks(Y, m);
    picks[m] = set && getBook(set) ? set : cand[0]?.id || null;
  }
  const ok = (id, among) => (id && among.includes(id) ? id : null);
  const r1 = [0, 1, 2, 3, 4, 5].map((i) => ok(c.r1?.[i], [picks[2 * i + 1], picks[2 * i + 2]].filter(Boolean)));
  const h1 = ok(c.h1, r1.slice(0, 3).filter(Boolean)), h2 = ok(c.h2, r1.slice(3).filter(Boolean));
  const fin = ok(c.final, [h1, h2].filter(Boolean));
  return { picks, r1, h1, h2, final: fin, set: c.picks || {} };
}

export function crowningPage(Y) {
  Y = String(Y || new Date().getFullYear());
  const S = crownState(Y);
  const B_ = (id) => (id ? getBook(id) : null);
  const mini = (id, { act = '', cls = '', mo = '', change = '' } = {}) => {
    const b = B_(id);
    const cv = b && hasPic(b.cover) ? img(b.cover, html`class="cr-cv" alt=""`) : html`<span class="cr-cv cr-cv0">✦</span>`;
    return html`<div class="cr-m ${cls}${b ? '' : ' wait'}"${act ? html` data-act="${act}" role="button" tabindex="0"` : none}>${mo ? html`<em>${mo}</em>` : none}${b ? cv : none}<span class="cr-t">${b ? b.title : mo ? 'pick one' : 'waiting…'}</span>${change ? html`<a href="#" class="cr-ch" data-act="${change}" data-hint="Choose a different book">✎</a>` : none}</div>`;
  };
  const state = (winner, id) => (!winner || !id ? '' : winner === id ? 'win' : 'lose');
  const duel = (i) => {
    const a = S.picks[2 * i + 1], b = S.picks[2 * i + 2], w = S.r1[i];
    const card = (m, id) => mini(id, { mo: MON[m - 1], cls: state(w, id), act: id ? `crown-win:${Y}:r1-${i}:${id}` : '', change: `crown-pick:${Y}:${m}` });
    return html`<div class="cr-duel">${card(2 * i + 1, a)}${card(2 * i + 2, b)}</div>`;
  };
  const half = (k) => {
    const ws = S.r1.slice(k * 3, k * 3 + 3), w = k ? S.h2 : S.h1, ready = ws.filter(Boolean).length >= 1;
    return ws.map((id) => mini(id, { cls: state(w, id), act: ready && id ? `crown-win:${Y}:h${k + 1}:${id}` : '' }));
  };
  const emptyHalf = (k) => [1, 2, 3, 4, 5, 6].every((m) => !S.picks[k * 6 + m]);
  const finalReady = (S.h1 && S.h2) || (S.h1 && emptyHalf(1)) || (S.h2 && emptyHalf(0));
  const finalist = (id) => mini(id, { cls: state(S.final, id), act: finalReady && id ? `crown-win:${Y}:final:${id}` : '' });
  const champ = B_(S.final);
  const ccv = champ && hasPic(champ.cover) ? img(champ.cover, html`class="cr-big" alt=""`) : html`<span class="cr-big cr-cv0">${champ ? '✦' : '♛'}</span>`;
  const years = [...new Set([Y, ...archiveYears()])].sort().reverse();

  const bracket = html`<div class="cr-br">
    <div class="cr-col"><div class="cr-rh">Round I</div>${[0, 1, 2].map(duel)}</div>
    <div class="cr-col"><div class="cr-rh">Round II</div>${half(0)}</div>
    <div class="cr-col"><div class="cr-rh">First half</div>${finalist(S.h1)}</div>
    <div class="cr-col cr-final"><div class="cr-rh">♛ The final ♛</div>${champ ? html`<a class="internal-link" href="${L.book(champ.id)}">${ccv}</a>` : ccv}<div class="cr-ft">${champ ? champ.title : 'Book of the Year'}</div><div class="cr-fs">${champ ? `${Y}'s Book of the Year` : finalReady ? 'tap a finalist to crown it' : 'still being decided'}</div></div>
    <div class="cr-col"><div class="cr-rh">Second half</div>${finalist(S.h2)}</div>
    <div class="cr-col"><div class="cr-rh">Round II</div>${half(1)}</div>
    <div class="cr-col"><div class="cr-rh">Round I</div>${[3, 4, 5].map(duel)}</div>
  </div>`;
  return note({
    cls: 'witch-archive cr-page',
    actions: [['Clear this year\'s bracket', `crown-reset:${Y}`]],
    blocks: [
      B.div(html`<div class="panel"><div class="ttl">✦ The Crowning · ${Y} ✦</div><div class="moons">○ ◐ ● ◑ ○</div><div class="sub cr-intro">twelve months, one book</div>${years.length > 1 ? html`<div class="cr-years">${years.map((y) => html`<a class="internal-link${y === Y ? ' on' : ''}" href="#/crowning/${y}">${y}</a>`)}</div>` : none}<div class="card"><div class="ct">The ${Y} bracket</div><div class="sub">each month's pick starts as your best-rated book from that month · ✎ to choose another · tap a book to send it through (a book with no opponent goes through on its own tap)</div>${bracket}</div></div>`),
    ],
  });
}
