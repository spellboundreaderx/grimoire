// What the app's own buttons do (add, edit, log, settings…).
import { lib, commit, book as getBook } from './store.js?v=202612011845';
import { toast, todayISO } from './util.js?v=202612011845';
import { bookForm, logForm, editLogForm, quoteForm, manhwaForm, chapterForm, chapterEditForm, addChapters, chapterNow, arcForm, goalForm, authorForm, seriesForm, pictureForm, pickBook, pickQuote, homeQuotes } from './forms.js?v=202612011845';
import { recapForm, charForm, loreForm, denForm, seriesQuoteForm, editionForm, saleStart, setForm, subsForm, toggleSkip, markArrived, heartForm, boxMonthForm } from './forms2.js?v=202612011845';
import { search } from './uistate.js?v=202612011845';
import { monthBooks } from './pages/crowning.js?v=202612011845';
import { shutBell } from './pages/dashboard.js?v=202612011845';
import { rerender } from './uistate.js?v=202612011845';
import { chaptersOut } from './rows.js?v=202612011845';

const idx = (v) => (v === '' || v == null ? null : Number(v));
function pickManhwa(then) {
  const m = lib().manhwa;
  if (!m.length) return toast('Add a manhwa first ✦');
  if (m.length === 1) return then(m[0]);
  import('./ui.js?v=202612011845').then(({ modal, field }) => import('./util.js?v=202612011845').then(({ h }) => modal('Which series?', (close) => {
    const sel = h('select', { class: 'v-in' }, m.slice().sort((a, b) => (a.title || '').localeCompare(b.title || '')).map((x) => h('option', { value: x.id }, x.title)));
    const form = h('form', { class: 'v-form', novalidate: true }, field('Series', sel), h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, 'Next ☾')));
    form.addEventListener('submit', (e) => { e.preventDefault(); close(); then(m.find((x) => x.id === sel.value)); });
    return form;
  })));
}

// double-tap (or double-click) a box that has data-dbl to run its action
// the second press of a double-click would select a word first (and pop up the browser's copy menu): stop that
document.addEventListener('mousedown', (e) => { if (e.detail > 1 && e.target.closest?.('[data-dbl]') && !e.target.closest('textarea, input')) e.preventDefault(); });
document.addEventListener('dblclick', (e) => { const d = e.target.closest?.('[data-dbl]'); if (d && !d.classList.contains('editing') && !e.target.closest('textarea, button, a')) { window.getSelection?.()?.removeAllRanges(); act(d.dataset.dbl, d); } });
export function act(key, el) {
  const [k, ...rest] = String(key).split(':');
  const a = rest.map((x) => { try { return decodeURIComponent(x); } catch { return ''; } });
  switch (k) {
    case 'back': history.length > 1 ? history.back() : (location.hash = '#/'); break;
    case 'go': location.hash = a.join(':'); break;
    case 'kin': import('./kindred.js?v=202612011845').then((m) => m.kindredPop(a[0])); break;
    case 'kinf': import('./kindred.js?v=202612011845').then((m) => m.kinAct(a)); break;
    case 'goal': goalForm(/^\d{4}$/.test(a[0] || '') ? a[0] : String(new Date().getFullYear())); break;
    case 'bell-ok': shutBell(); rerender(); break;
    case 'add-book': bookForm(null); break;
    case 'add-heart': heartForm(null, a[0] ? { bookId: a[0] } : {}); break;
    case 'edit-heart': heartForm(a[0]); break;
    case 'heart-sort': search.hearts = a[0] || ''; rerender(); break;
    case 'author-sort': search.authorSort = a[0] || 'fave'; document.querySelectorAll('details.ad-sort[open]').forEach((d) => { d.open = false; }); rerender(); break;
    case 'crown-win': {
      const [Y, slot, id] = a; const L0 = lib(); L0.crowning ||= {}; const c = (L0.crowning[Y] ||= {});
      if (slot.startsWith('r1-')) { (c.r1 ||= {})[slot.slice(3)] = c.r1[slot.slice(3)] === id ? null : id; }
      else c[slot] = c[slot] === id ? null : id;
      commit(); if (slot === 'final' && c.final) toast('Crowned ♛'); break;
    }
    case 'crown-pick': {
      const [Y, m] = a; const cand = new Set(monthBooks(Y, Number(m), true).map((x) => x.id));
      pickBook(`${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(m) - 1]}'s pick`, (id) => {
        const L0 = lib(); L0.crowning ||= {}; const c = (L0.crowning[Y] ||= {}); (c.picks ||= {})[m] = id; commit();
      }, (b) => cand.has(b.id), 'Finished that month');
      break;
    }
    case 'crown-reset': { const L0 = lib(); if (L0.crowning?.[a[0]]) { delete L0.crowning[a[0]]; commit(); toast('Bracket cleared'); } break; }
    case 'add-book-by': bookForm(null, { authors: [a[0]] }); break;
    case 'add-upcoming': bookForm(null, { status: 'upcoming' }); break;
    case 'add-log': logForm(); break;
    case 'add-quote': quoteForm(null); break;
    case 'add-manhwa': manhwaForm(null); break;
    case 'edit-book': bookForm(getBook(a[0])); break;
    case 'sr-edit': { // the book page's summary or review, edited where it is
      const k = a[0] === 'review' ? 'review' : 'summary', b = getBook(a[1]); if (!b) break;
      const box = (el && el.closest('.sr-ed')) || document.querySelector(`.sr-ed[data-k="${k}"]`), body = box && box.querySelector('.box-content'); if (!body || box.classList.contains('editing')) break;
      box.classList.add('editing'); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const ta = document.createElement('textarea'); ta.className = 'sr-ta'; ta.value = b[k] || ''; ta.rows = Math.max(5, (b[k] || '').split('\n').length + 2); ta.setAttribute('aria-label', k === 'review' ? 'Your review' : 'The summary');
      const save = document.createElement('button'); save.type = 'button'; save.className = 'sr-save'; save.textContent = 'Save ✦';
      const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'sr-cancel'; cancel.textContent = 'Cancel';
      const row = document.createElement('div'); row.className = 'sr-btns'; row.append(cancel, save);
      body.replaceChildren(ta, row); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
      const done = (keep) => { if (keep && ta.value !== (b[k] || '')) { b[k] = ta.value.trim(); commit(); toast(k === 'review' ? 'Review saved ✦' : 'Summary saved ✦'); } else rerender(); };
      save.addEventListener('click', (e) => { e.stopPropagation(); done(true); });
      cancel.addEventListener('click', (e) => { e.stopPropagation(); done(false); });
      ta.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); done(false); } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); done(true); } });
      break;
    }
    case 'log-book': logForm(a[0]); break;
    case 'edit-log': editLogForm(a[0], a[1]); break;
    case 'quote-book': quoteForm(null, a[0]); break;
    case 'pick-quote': pickQuote(a[0]); break;
    case 'home-quotes': homeQuotes(); break;
    case 'edit-quote': { const q = lib().quotes.find((x) => x.id === a[0]); if (q) quoteForm(q); break; }
    case 'fave-quote': { const q = lib().quotes.find((x) => x.id === a[0]); if (q) { q.fave = !q.fave; commit(); } break; }
    case 'pic-book': pictureForm(a[0]); break;
    case 'edit-pic': pictureForm(a[0], a[1]); break;
    case 'edit-author': authorForm(a[0]); break;
    case 'edit-series': seriesForm(a[0]); break;
    case 'recap': recapForm(a[0], idx(a[1])); break;
    case 'char': charForm(a[0], idx(a[1])); break;
    case 'mh-char': { const m = lib().manhwa.find((x) => x.id === a[0]); if (m) charForm(m, idx(a[1])); break; }
    case 'lore': loreForm(a[0], idx(a[1])); break;
    case 'den': denForm(a[0], idx(a[1])); break;
    case 'who': import('./pages/series.js?v=202612011845').then((m) => m.whoGo(a[0], a[1], a[2])); break;
    case 'squote': seriesQuoteForm(a[0], idx(a[1])); break;
    case 'add-sale': saleStart(); break;
    case 'edit-set': setForm(a[0]); break;
    case 'edit-edition': editionForm(a[0], a[1]); break;
    case 'arrived-ed': markArrived('ed', a[0], a[1]); break;
    case 'arrived-set': markArrived('set', a[0]); break;
    case 'edit-subs': subsForm(); break;
    case 'skip-box': toggleSkip(a[0], a[1]); break;
    case 'box-month': boxMonthForm(a[0], a[1]); break;
    case 'up-au': search.upAu = a[0] === 'all' ? '' : a[0]; rerender(); break;
    case 'up-year': search.upYear = Number(a[0]) || 0; document.querySelectorAll('details.up-yr-d[open]').forEach((d) => { d.open = false; }); rerender(); break;
    case 'edit-manhwa': manhwaForm(lib().manhwa.find((x) => x.id === a[0])); break;
    case 'mh-add': { // quick taps under a polaroid: add 1, 5 or 10 to today's session
      const m = lib().manhwa.find((x) => x.id === a[0]); const n = Math.round(Number(a[1])); if (!m || ![1, 5, 10].includes(n)) break;
      addChapters(m, n); commit();
      toast(`${m.title} · now on ch ${chapterNow(m)} ✦`, () => { const l = m.log.find((x) => x.date === todayISO()); if (l) { l.chapters -= n; if (l.chapters <= 0) m.log = m.log.filter((x) => x !== l); } commit(); });
      break;
    }
    case 'mh-out': { // the week strip: a new chapter is out that the count hasn't picked up yet
      const m = lib().manhwa.find((x) => x.id === a[0]); if (!m) break;
      // "read ✓": a new chapter came out that the app hadn't counted, and you've read it, so it's counted as out AND read today
      // (you stay caught up). Undo puts both back.
      const was = [m.latestChapter, m.latestAsOf]; m.latestChapter = chaptersOut(m) + 1; m.latestAsOf = todayISO(); addChapters(m, 1); commit();
      toast(`${m.title} · read ch ${m.latestChapter} ✦`, () => { [m.latestChapter, m.latestAsOf] = was; const l = m.log.find((x) => x.date === todayISO()); if (l) { l.chapters -= 1; if (l.chapters <= 0) m.log = m.log.filter((x) => x !== l); } commit(); });
      break;
    }
    case 'mh-pick': import('./pages/manhwa.js?v=202612011845').then((M) => M.mhPick()); break;
    case 'mh-pause': { // gathering dust: move a series you haven't touched in a month to on hiatus
      const m = lib().manhwa.find((x) => x.id === a[0]); if (!m) break;
      const was = [m.shelf, m.pause]; m.shelf = 'hiatus'; m.pause = true; commit();
      toast(`${m.title} · moved to on hiatus ☾`, () => { [m.shelf, m.pause] = was; commit(); });
      break;
    }
    case 'mh-upto': { const m = lib().manhwa.find((x) => x.id === a[0]); if (m) chapterForm(m, true); break; }
    case 'out-read': case 'out-tbr': case 'out-later': { // a book you were waiting for is out
      const b = lib().books.find((x) => x.id === a[0]); if (!b || b.status !== 'upcoming') break;
      if (k === 'out-later') { b.outSnooze = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10); commit(); toast('Hidden for a week ☾'); break; }
      if (k === 'out-read') { b.reads = b.reads || []; if (!b.reads.some((r) => r.start && !r.end)) b.reads.push({ start: todayISO(), end: '' }); b.status = 'reading'; b.currentPage = b.currentPage || 0; commit(); toast('A new read begins ☾'); }
      else { b.status = 'tbr'; commit(); toast('Added to your TBR ✦'); }
      break;
    }
    case 'mz-dr': {   // manhwa diary: open/close the genre or trope drawer (one at a time)
      for (const k of ['genre', 'trope']) {
        const d = document.getElementById(`mz-dr-${k}`), b = document.querySelector(`[data-act="mz-dr:${k}"]`), tl = document.getElementById(`mz-tt-${k}`);
        const open = k === a[0] && d && d.hidden;
        if (d) d.hidden = !open; if (b) { b.textContent = open ? 'hide ˄' : 'see them ›'; b.setAttribute('aria-expanded', String(open)); } if (tl) tl.classList.toggle('on', open);
        if (open) d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
      }
      break;
    }
    case 'qd-fab': {   // Love Notes corner buttons
      const pop = document.getElementById('qd-fab-pop'), mb = document.querySelector('[data-act="qd-fab:moods"]');
      const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      const shut = () => { if (pop) pop.hidden = true; if (mb) mb.setAttribute('aria-expanded', 'false'); };
      if (a[0] === 'moods' && pop) {
        const open = pop.hidden;
        pop.hidden = !open; mb?.setAttribute('aria-expanded', String(open));
        if (open) { const cur = document.querySelector('.qd-pills details.qd-pick[open]'); const t = cur ? ([...cur.classList].find((c) => c.startsWith('t-')) || 't-all').slice(2) : 'all'; pop.querySelectorAll('.qd-fab-c').forEach((b) => b.classList.toggle('on', b.dataset.act === `qd-fab:pick:${t}`)); }
      } else if (a[0] === 'pick') {
        const d = document.querySelector(`.qd-pills details.qd-pick.t-${a[1]}`);
        if (d && !d.open) d.querySelector('summary')?.click();
        shut(); document.querySelector('.qd-pills')?.scrollIntoView({ behavior: smooth, block: 'start' });
      } else if (a[0] === 'search') {
        shut(); const i = document.querySelector('input[data-search="quotes"]');
        document.querySelector('.qd-in')?.scrollIntoView({ behavior: smooth, block: 'start' });
        if (i) setTimeout(() => i.focus({ preventScroll: true }), smooth === 'smooth' ? 450 : 0);
      } else if (a[0] === 'top') { shut(); document.querySelector('.qd-in')?.scrollIntoView({ behavior: smooth, block: 'start' }); }
      break;
    }
    case 'wa-jump': { const t = document.getElementById(`wa-g-${a[0]}`);
      // keep the pill you tapped lit, even when the page can't scroll that far (the last parts are short)
      const bar = document.querySelector('.wa-jump'); if (bar) { bar.dataset.pick = a[0]; bar.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.g === a[0])); }
      if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); break; }
    case 'mh-log-edit': { const m = lib().manhwa.find((x) => x.id === a[0]); if (m) chapterEditForm(m, a[1]); break; }
    case 'log-chapters': a[0] ? chapterForm(lib().manhwa.find((x) => x.id === a[0])) : pickManhwa(chapterForm); break;
    case 'add-arc': arcForm(lib().manhwa.find((x) => x.id === a[0])); break;
    default: console.warn('no action', key);
  }
}
export { pickBook };
