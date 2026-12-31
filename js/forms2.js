// Pop-up forms for the series page wiki (recaps, characters, world building, dragons,
// quotes), special-edition sales and subscription boxes. Nobody types any HTML.
import { h, uid, toast } from './util.js?v=202612011845';
import { lib, commit, saveCover, book as getBook } from './store.js?v=202612011845';
import { modal, field, textIn, area, chips, coverPick, confirmBox, tagInput, picStrip, fmtBar, picDot } from './ui.js?v=202612011845';
import { pickBook } from './forms.js?v=202612011845';
import { seriesNames, todayISO } from './rows.js?v=202612011845';
import { ICONS, REL, seriesBooks } from './pages/series.js?v=202612011845';

const err = (form, msg) => { let e = form.querySelector('.v-err'); if (!e) { e = h('div', { class: 'v-err', role: 'alert' }); form.prepend(e); } e.textContent = msg; };
// a series' own details (never a built-in word like "constructor", which would reach the app's own code)
const ser = (name) => { const S = lib().series; if (!Object.hasOwn(S, name)) Object.defineProperty(S, name, { value: {}, writable: true, enumerable: true, configurable: true }); return S[name]; };
const actions = (onDelete, label) => h('div', { class: 'v-actions' }, onDelete ? h('button', { type: 'button', class: 'v-link danger', onclick: onDelete }, 'Delete') : null, h('button', { type: 'submit', class: 'v-go' }, label));
function save(list, i, item) { if (i == null) list.push(item); else list[i] = item; commit(); }
function del(list, i, close, what) { return async () => { if (await confirmBox(`Delete ${what}?`)) { list.splice(i, 1); commit(); close(); } }; }
const bookTitles = (name) => seriesBooks(name).map((x) => x.name);


// Long writing in parts (recap checkpoints, lore entries): pills along the top pick a part, and one tall box below
// holds its text, so only that box scrolls, never the whole pop-up. o: name/text keys, labels and placeholders.
function partTabs(items, o) {
  let at = 0;
  const pills = h('div', { class: 'v-tabs', role: 'tablist', 'aria-label': o.group });
  const pane = h('div', { class: 'v-tabpane' });
  const pillName = (it, j) => (it[o.name] || '').trim() || `${o.unnamed} ${j + 1}`;
  const draw = () => {
    if (!items.length) items.push({ [o.name]: '', [o.text]: '' });
    at = Math.min(at, items.length - 1);
    pills.replaceChildren(...items.map((it, j) => h('button', { type: 'button', role: 'tab', class: `v-tab${j === at ? ' on' : ''}`, 'aria-selected': String(j === at), onclick: () => { at = j; draw(); } }, pillName(it, j))),
      h('button', { type: 'button', class: 'v-tab v-tab-add', onclick: () => { items.push({ [o.name]: '', [o.text]: '' }); at = items.length - 1; draw(); pane.querySelector('input')?.focus(); } }, `+ ${o.add}`));
    const it = items[at];
    const nm = textIn(it[o.name], o.namePh); nm.oninput = () => { it[o.name] = nm.value; pills.children[at].textContent = pillName(it, at); };
    const tx = area(it[o.text], o.textPh, 5); tx.classList.add('v-tabtext');
    // the box grows with its text, up to the height that fills the pop-up (max-height in the CSS); after that it scrolls
    const fit = () => {
      tx.style.height = 'auto'; tx.style.height = `${tx.scrollHeight + 2}px`;
      // then, if the pop-up would now run off the screen, take exactly that much off the box (never below 150px)
      const back = tx.closest('.v-back');
      const over = back ? Math.max(back.scrollHeight - back.clientHeight, document.scrollingElement.scrollHeight - innerHeight, 0) : 0;
      if (over > 0) tx.style.height = `${Math.max(150, tx.getBoundingClientRect().height - over - 2)}px`;
    };
    addEventListener('resize', fit);
    new MutationObserver(() => { if (!tx.isConnected) removeEventListener('resize', fit); }).observe(document.body, { childList: true });
    tx.oninput = () => { it[o.text] = tx.value; fit(); };
    requestAnimationFrame(fit);
    pane.replaceChildren(h('div', { class: 'v-tabhead' }, field(o.nameLabel, nm),
      items.length > 1 ? h('button', { type: 'button', class: 'v-link', onclick: () => { items.splice(at, 1); draw(); } }, o.remove) : ''), field(o.textLabel, tx));
    fmtBar(tx);
  };
  draw();
  return h('div', { class: `v-tabsw ${o.cls || ''}` }, pills, pane);
}

// ---------------------------------------------------------------- recaps
export function recapForm(name, i) {
  const list = (ser(name).recaps = ser(name).recaps || []);
  const r = i == null ? { book: bookTitles(name)[0] || '', prog: '', cps: [{ label: '25%', text: '' }] } : structuredClone(list[i]);
  modal(i == null ? 'A recap' : 'Edit this recap', (close) => {
    const bk = textIn(r.book, 'Book title', 'text', { list: 'v-bk-dl' });
    const prog = textIn(r.prog, '100%');
    const box = partTabs(r.cps, { name: 'label', text: 'text', group: 'Checkpoints', unnamed: 'Part', add: 'Add part', nameLabel: 'Checkpoint', namePh: '25%', textLabel: 'Recap', textPh: 'What happens up to here. A blank line starts a new paragraph.', remove: 'Remove this part', cls: 'v-tabs-recap' });
    const form = h('form', { class: 'v-form', novalidate: true }, h('datalist', { id: 'v-bk-dl' }, bookTitles(name).map((t) => h('option', { value: t }))), h('div', { class: 'v-grid2' }, field('Book', bk), field('How far it covers', prog)), box, actions(i == null ? null : del(list, i, close, 'this recap'), 'Save ✦'));
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!bk.value.trim()) return err(form, 'Which book is this recap for?'); save(list, i, { book: bk.value.trim(), prog: prog.value.trim(), cps: r.cps.filter((c) => c.label || c.text) }); close(); });
    return form;
  }, { wide: true });
}

// ---------------------------------------------------------------- characters

// A character's companions and relationships: pills pick a group (with how many are in it), and that group's
// people show as rows, each with a picture circle, a name, a line about them, and (for people) a ✝ switch.
function relTabs(c) {
  const groups = [
    { k: 'comp', items: (c.comp?.items || []).map((d) => ({ name: d.name || '', label: d.sub || '', pic: d.pic || null, color: d.color || '' })) },
    ...REL.map(([k, l]) => ({ k, l, items: (c.rels?.[k] || []).map((p) => ({ name: p.name || '', label: p.label || '', pic: p.pic || null, dead: !!p.dead })) })),
  ];
  const compTitle = textIn(c.comp?.label && c.comp.label !== 'Companions' ? c.comp.label : '', 'Dragons, Familiars… (leave empty for “Companions”)');
  const otherTitle = textIn(c.rels?.otherLabel || '', 'Mentors… (leave empty for “Other”)');
  const name = (g) => (g.k === 'comp' ? compTitle.value.trim() || 'Companions' : g.k === 'other' ? otherTitle.value.trim() || 'Other' : g.l);
  let at = 0;
  const pills = h('div', { class: 'v-tabs', role: 'tablist', 'aria-label': 'Relationships' });
  const pane = h('div', { class: 'v-tabpane v-relpane' });
  const count = (g) => g.items.filter((p) => p.name.trim()).length;
  const drawPills = () => pills.replaceChildren(...groups.map((g, j) => h('button', { type: 'button', role: 'tab', class: `v-tab${j === at ? ' on' : ''}`, 'aria-selected': String(j === at), onclick: () => { at = j; draw(); } },
    name(g), count(g) ? h('span', { class: 'v-tabn' }, String(count(g))) : '')));
  compTitle.addEventListener('input', drawPills); otherTitle.addEventListener('input', drawPills);
  const row = (g, p, j) => {
    const dot = picDot(p.pic, saveCover, p.name || 'them', (v) => { p.pic = v; });
    const nm = textIn(p.name, g.k === 'comp' ? 'Name' : 'Name'); nm.setAttribute('aria-label', 'Name');
    nm.oninput = () => { p.name = nm.value; drawPills(); };
    const lab = textIn(p.label, g.k === 'comp' ? 'Small text (Black Morningstar Tail)' : 'How they’re related (Mother)'); lab.setAttribute('aria-label', g.k === 'comp' ? 'Small text' : 'How they’re related');
    lab.oninput = () => (p.label = lab.value);
    const bits = [dot.face, nm, lab];
    if (g.k === 'comp') {
      const col = textIn(p.color, 'Colour'); col.classList.add('v-relcol'); col.setAttribute('aria-label', 'Colour (a word like black or moonstone, or a code like #1b1b22). Empty uses their faction’s colour');
      col.setAttribute('data-hint', 'A word (black, moonstone) or a code (#1b1b22). Empty uses their faction’s colour'); col.oninput = () => (p.color = col.value);
      bits.push(col);
    } else {
      const dd = h('button', { type: 'button', class: `v-reldead${p.dead ? ' on' : ''}`, 'aria-pressed': String(p.dead), 'aria-label': 'Has died', 'data-hint': p.dead ? 'Has died (tap to undo)' : 'Tap if they’ve died' }, '✝');
      dd.onclick = () => { p.dead = !p.dead; dd.classList.toggle('on', p.dead); dd.setAttribute('aria-pressed', String(p.dead)); dd.dataset.hint = p.dead ? 'Has died (tap to undo)' : 'Tap if they’ve died'; };
      bits.push(dd);
    }
    bits.push(h('button', { type: 'button', class: 'v-relx', 'aria-label': `Take out ${p.name || 'this person'}`, 'data-hint': 'Take out', onclick: () => { g.items.splice(j, 1); draw(); } }, '×'));
    return h('div', { class: 'v-relw' }, h('div', { class: 'v-relrow' }, ...bits), dot.panel);
  };
  const draw = () => {
    drawPills();
    const g = groups[at];
    pane.replaceChildren(
      g.k === 'comp' ? field('Title for this group', compTitle) : g.k === 'other' ? field('Name of this group', otherTitle) : '',
      ...g.items.map((p, j) => row(g, p, j)),
      g.items.length ? '' : h('p', { class: 'v-strip-note' }, `No one here yet.`),
      h('button', { type: 'button', class: 'v-tab v-tab-add', onclick: () => { g.items.push({ name: '', label: '', pic: null, dead: false, color: '' }); draw(); pane.querySelectorAll('.v-relrow input')[(g.items.length - 1) * (g.k === 'comp' ? 3 : 2)]?.focus(); } }, `+ Add to ${name(g)}`));
  };
  draw();
  const wrap = h('div', { class: 'v-tabsw' }, pills, pane);
  wrap.get = () => {
    const out = (g) => g.items.map((p) => ({ ...p, name: p.name.trim(), label: p.label.trim() })).filter((p) => p.name);
    const [comp, ...rel] = groups;
    const rels = Object.fromEntries(rel.map((g) => [g.k, out(g).map((p) => ({ name: p.name, label: p.label, pic: p.pic, dead: !!p.dead }))]));
    rels.otherLabel = otherTitle.value.trim();
    return { comp: { label: compTitle.value.trim() || 'Companions', items: out(comp).map((p) => ({ name: p.name, sub: p.label, pic: p.pic, color: String(p.color || '').trim() })) }, rels };
  };
  return wrap;
}
export function charForm(name, i) {
  // name: a series' name, or a manhwa (its cast lives on the manhwa itself)
  const owner = typeof name === 'object' && name ? name : ser(name);
  const list = (owner.chars = owner.chars || []);
  const c = i == null ? { name: '', lead: false, powers: [], rels: {}, facts: [], gallery: [], comp: { label: '', items: [] } } : structuredClone(list[i]);
  modal(i == null ? 'A new character' : c.name, (close) => {
    const pic = coverPick(c.pic, null, saveCover);
    const nm = textIn(c.name, 'Name'), role = textIn(c.role, 'Their role or title');
    const flags = chips([['lead', '✦ Main character'], ['dead', '✝ Deceased']], [c.lead ? 'lead' : '', c.dead ? 'dead' : ''].filter(Boolean), true);
    const powers = tagInput(c.powers || [], [], 'Add a power or gift');
    const desc = area(c.desc, 'A short description for the card', 3);
    const love = textIn(c.love, 'Love interest'), bonded = textIn(c.bonded, 'Bonded, mated or sworn to');
    const bio = area(c.bio, 'Background (for the pop-up). A blank line starts a new paragraph.', 6);
    const gallery = picStrip(c.gallery || [], saveCover, 'picture');
    const facts = area((c.facts || []).map(([k, v]) => (k ? `${k}: ${v}` : String(v))).join('\n'), 'Age: 20 (Book one)\n21 (Book two)\nStatus: Alive', 5);
    const relBox = relTabs(c);
    const form = h('form', { class: 'v-form', novalidate: true },
      h('div', { class: 'v-top' }, pic, h('div', { class: 'v-topside' }, field('Name', nm), field('Role', role), field('', flags))),
      field('Powers', powers), field('Card text', desc), h('div', { class: 'v-grid2' }, field('Love interest', love), field('Bonded to', bonded)),
      h('div', { class: 'v-field' }, h('span', { class: 'v-lb' }, 'Extra pictures for the pop-up'), gallery, h('small', { class: 'v-hint' }, 'They join the main photo in the pop-up. Drag them, or use ‹ ›, to change the order')),
      h('details', { class: 'v-more' }, h('summary', null, 'Relationships & bio pop-up'), field('Background', bio), field('Quick facts', facts, 'Start a line with a label and a colon. A line without one adds to the fact above it.'),
        h('div', { class: 'v-field' }, h('span', { class: 'v-lb' }, 'Companions & relationships'), relBox)),
      actions(i == null ? null : del(list, i, close, `“${c.name}”`), 'Save ✦'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!nm.value.trim()) return err(form, 'Give them a name.');
      const rc = relBox.get();
      save(list, i, { name: nm.value.trim(), role: role.value.trim(), pic: pic.get(), lead: flags.get().includes('lead'), dead: flags.get().includes('dead'), powers: powers.get(), desc: desc.value.trim(), love: love.value.trim(), bonded: bonded.value.trim(), bio: bio.value,
        gallery: gallery.get(),
        facts: factsOut(facts.value),
        comp: rc.comp,
        rels: rc.rels });
      close(); toast('Saved ✦');
    });
    return form;
  }, { wide: true });
}

// ---------------------------------------------------------------- world building
export function loreForm(name, i) {
  const list = (ser(name).lore = ser(name).lore || []);
  const l = i == null ? { icon: 'feather', title: '', entries: [{ title: '', text: '' }] } : structuredClone(list[i]);
  modal(i == null ? 'World building' : l.title, (close) => {
    const icon = chips(ICONS.map((k) => [k, k]), l.icon || 'feather');
    const title = textIn(l.title, 'Dragons and bonds');
    const box = partTabs(l.entries, { name: 'title', text: 'text', group: 'Entries', unnamed: 'Entry', add: 'Add entry', nameLabel: 'Entry', namePh: 'Entry title', textLabel: 'Text', textPh: 'What you know', remove: 'Remove this entry', cls: 'v-tabs-lore' });
    const form = h('form', { class: 'v-form', novalidate: true }, field('Topic', title), field('Icon', icon), box, actions(i == null ? null : del(list, i, close, 'this topic'), 'Save ✦'));
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!title.value.trim()) return err(form, 'Name the topic.'); save(list, i, { icon: icon.get(), title: title.value.trim(), entries: l.entries.filter((x) => x.title || x.text) }); close(); });
    return form;
  }, { wide: true });
}

// quick facts: "Label: value" starts a fact; a line with no label adds another line to the fact above
function factsOut(text) {
  const out = [];
  for (const l of String(text).split('\n').map((x) => x.trim()).filter(Boolean)) {
    const k = l.indexOf(':');
    if (k > 0 && k < 40) out.push([l.slice(0, k).trim(), l.slice(k + 1).trim()]);
    else if (out.length) out[out.length - 1][1] += (out[out.length - 1][1] ? '\n' : '') + l;
    else out.push(['', l]);
  }
  return out;
}

// ---------------------------------------------------------------- factions (dragon dens, courts, packs, houses…)
// stored as `dens` so the dragons you already added keep working
const DENS = ['red', 'orange', 'green', 'blue', 'brown', 'black', 'golden', 'irid'];
export function denForm(name, i) {
  const list = (ser(name).dens = ser(name).dens || []);
  const d = i == null ? { color: 'red', name: 'Red', traits: '', tails: [], items: [] } : structuredClone(list[i]);
  modal(i == null ? 'A faction' : d.name, (close) => {
    const sp = ser(name);
    const title = textIn(sp.densTitle ?? (list.length ? 'Dragons' : ''), 'Factions');
    const color = chips(DENS.map((k) => [k, k === 'irid' ? 'moonstone' : k]), d.color || 'red');
    const nm = textIn(d.name, 'Red'), traits = area(d.traits, 'Traits', 3), tails = tagInput(d.tails || [], [], 'Add a mark');
    const box = h('div', { class: 'v-eds' });
    const draw = () => box.replaceChildren(...d.items.map((g, j) => {
      const n = textIn(g.name, 'Name'); n.oninput = () => (g.name = n.value);
      const t = textIn(g.tail, 'Dragon, fae, wolf…'); t.oninput = () => (g.tail = t.value);
      const r = textIn(g.rider, 'Rider, mate, sworn to…'); r.oninput = () => (g.rider = r.value);
      const u = textIn(g.pic?.url || '', 'Picture link (optional)', 'url'); u.oninput = () => (g.pic = u.value ? { url: u.value } : null);
      const x = area(g.desc, 'About them', 3); x.oninput = () => (g.desc = x.value);
      return h('div', { class: 'v-ed' }, h('div', { class: 'v-grid2' }, field('Name', n), field('Kind', t), field('Bonded to', r)), field('Picture', u), field('About', x), h('button', { type: 'button', class: 'v-link', onclick: () => { d.items.splice(j, 1); draw(); } }, 'Remove'));
    }), h('button', { type: 'button', class: 'v-link', onclick: () => { d.items.push({ name: '', tail: '', rider: '', desc: '' }); draw(); } }, '+ Add a member'));
    draw();
    const form = h('form', { class: 'v-form', novalidate: true }, field('What this series calls them', title, 'The heading on the series page, like Dragons, The courts or The families'), field('Colour', color), field('Name', nm), field('Traits', traits), field('Common marks', tails), box, actions(i == null ? null : del(list, i, close, 'this faction'), 'Save ✦'));
    form.addEventListener('submit', (e) => { e.preventDefault(); sp.densTitle = title.value.trim().slice(0, 40) || 'Factions'; save(list, i, { color: color.get(), name: nm.value.trim() || (color.get() === 'irid' ? 'Moonstone' : color.get()), traits: traits.value, tails: tails.get(), items: d.items.filter((g) => g.name) }); close(); });
    return form;
  }, { wide: true });
}

// ---------------------------------------------------------------- series quotes
export function seriesQuoteForm(name, i) {
  const list = (ser(name).quotes = ser(name).quotes || []);
  const q = i == null ? { text: '', who: '', book: bookTitles(name)[0] || '' } : structuredClone(list[i]);
  modal(i == null ? 'A quote for the series' : 'Edit this quote', (close) => {
    const t = area(q.text, 'The quote', 4), who = textIn(q.who, 'Who said it'), bk = textIn(q.book, 'Book', 'text', { list: 'v-bk-dl2' });
    const form = h('form', { class: 'v-form', novalidate: true }, h('datalist', { id: 'v-bk-dl2' }, bookTitles(name).map((x) => h('option', { value: x }))), field('Quote', t), h('div', { class: 'v-grid2' }, field('Who', who), field('Book', bk)), actions(i == null ? null : del(list, i, close, 'this quote'), 'Save ✦'));
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!t.value.trim()) return err(form, 'Write the quote first.'); save(list, i, { text: t.value.trim(), who: who.value.trim(), book: bk.value.trim() }); close(); });
    return form;
  }, { wide: true });
}

// ---------------------------------------------------------------- special edition sales
export function editionForm(bookId, i) {
  const b = getBook(bookId);
  if (!b) return pickBook('Which book is the sale for?', (id) => editionForm(id), () => true);
  b.editions = b.editions || [];
  const e0 = i == null ? { shop: 'Fairyloot', type: 'general', sale: '', delivery: '', price: null, bought: false } : structuredClone(b.editions[Number(i)]);
  modal(i == null ? 'A special edition sale' : 'This sale', (close) => {
    const shop = chips([['Fairyloot', 'Fairyloot'], ['Waterstones', 'Waterstones']], e0.shop || 'Fairyloot');
    const type = chips([['general', 'General sale'], ['sequel', 'Sub sequel']], e0.type || 'general');
    const sale = textIn(e0.sale, '', 'datetime-local'), del2 = textIn(e0.delivery, 'May-July 2027');
    const price = textIn(e0.price ?? '', '£', 'number', { min: 0, step: '0.01' }), paid = textIn(e0.paid ?? '', 'If different', 'number', { min: 0, step: '0.01' });
    const bought = chips([['yes', '✓ Bought it']], e0.bought ? ['yes'] : [], true);
    const got = textIn(e0.arrived || '', '', 'date');   // the day it actually came
    const cv = textIn(e0.cover?.url || '', 'Link to the edition cover (optional)', 'url');
    const form = h('form', { class: 'v-form', novalidate: true }, h('p', { class: 'v-p' }, b.title), field('Shop', shop), field('Kind', type), h('div', { class: 'v-grid2' }, field('Sale opens', sale), field('Ships', del2), field('Price', price), field('Paid', paid), field('It arrived', got, 'Leave empty until it comes')), field('', bought), field('Edition cover', cv),
      actions(i == null ? null : async () => { if (await confirmBox('Delete this sale?')) { b.editions.splice(Number(i), 1); commit(); close(); } }, 'Save ✦'));
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!sale.value && !del2.value.trim()) return err(form, 'Add when the sale opens or when it ships.');
      const n = { ...e0, shop: shop.get(), type: type.get(), sale: sale.value, delivery: del2.value.trim(), price: price.value === '' ? null : Number(price.value), paid: paid.value === '' ? null : Number(paid.value), bought: bought.get().length > 0 || !!got.value, arrived: got.value || '', cover: cv.value ? { url: cv.value } : null };
      if (i == null) b.editions.push(n); else b.editions[Number(i)] = n; commit(); close(); toast('Saved ✦'); });
    return form;
  }, { wide: true });
}

// ---------------------------------------------------------------- series set sales
// "Add a special edition sale" first asks whether it's for one book or a whole series sold together.
export function saleStart() {
  modal('A special edition sale', (close) => h('div', { class: 'v-form' },
    h('p', { class: 'v-p' }, 'Is the sale for one book, or a whole series sold together as a set?'),
    h('div', { class: 'v-actions v-salepick' },
      h('button', { type: 'button', class: 'v-btn ghost', onclick: () => { close(); editionForm(null); } }, 'A single book'),
      h('button', { type: 'button', class: 'v-btn', onclick: () => { close(); setForm(null); } }, 'A whole series ✦'))));
}
// a set of special editions sold together (e.g. The Ashen Series). It doesn't need any of the
// books in your library; if you add them later with the same series name, the set links to that series.
export function setForm(id) {
  const L = lib(); L.sets = L.sets || [];
  const at = id == null ? -1 : L.sets.findIndex((x) => x.id === id);
  if (id != null && at < 0) return;
  const e0 = at < 0 ? { id: uid(), name: '', author: '', count: null, shop: 'Fairyloot', sale: '', delivery: '', price: null, paid: null, bought: false, cover: null } : structuredClone(L.sets[at]);
  modal(at < 0 ? 'A series set sale' : 'This series set', (close) => {
    const names = seriesNames();
    const name = textIn(e0.name, 'Series name', 'text', { list: 'v-setnames' });
    const au = textIn(e0.author, 'Author');
    const cnt = textIn(e0.count ?? '', 'How many books', 'number', { min: 1, step: 1 });
    const shop = chips([['Fairyloot', 'Fairyloot'], ['Waterstones', 'Waterstones']], e0.shop || 'Fairyloot');
    const sale = textIn(e0.sale, '', 'datetime-local'), del2 = textIn(e0.delivery, 'March-May 2027');
    const price = textIn(e0.price ?? '', '£', 'number', { min: 0, step: '0.01' }), paid = textIn(e0.paid ?? '', 'If different', 'number', { min: 0, step: '0.01' });
    const bought = chips([['yes', '✓ Bought it']], e0.bought ? ['yes'] : [], true);
    const got = textIn(e0.arrived || '', '', 'date');   // the day it actually came
    const cv = textIn(e0.cover?.url || '', 'Link to the set\'s cover picture (optional)', 'url');
    const form = h('form', { class: 'v-form', novalidate: true },
      h('datalist', { id: 'v-setnames' }, names.map((n) => h('option', { value: n }))),
      field('Name of the set', name), h('div', { class: 'v-grid2' }, field('Author', au), field('Books in the set', cnt)),
      field('Shop', shop), h('div', { class: 'v-grid2' }, field('Sale opens', sale), field('Ships', del2), field('Price', price), field('Paid', paid), field('It arrived', got, 'Leave empty until it comes')), field('', bought), field('Set cover', cv),
      actions(at < 0 ? null : async () => { if (await confirmBox('Delete this sale?')) { L.sets.splice(at, 1); commit(); close(); } }, 'Save ✦'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!name.value.trim()) return err(form, 'Give the set a name, like the series name.');
      if (!sale.value && !del2.value.trim()) return err(form, 'Add when the sale opens or when it ships.');
      const url = cv.value.trim();
      const n = { ...e0, name: name.value.trim(), author: au.value.trim(), count: cnt.value === '' ? null : Math.max(1, Math.round(Number(cnt.value)) || 1), shop: shop.get(), sale: sale.value, delivery: del2.value.trim(),
        price: price.value === '' ? null : Number(price.value), paid: paid.value === '' ? null : Number(paid.value), bought: bought.get().length > 0 || !!got.value, arrived: got.value || '', cover: /^https:\/\//i.test(url) ? { url } : null };
      if (at < 0) L.sets.push(n); else L.sets[at] = n; commit(); close(); toast('Saved ✦');
    });
    return form;
  }, { wide: true });
}

// ---------------------------------------------------------------- subscription boxes
export function subsForm() {
  const L = lib(); const subs = structuredClone(L.subs || []);
  modal('Subscription boxes', (close) => {
    const box = h('div', { class: 'v-eds' });
    const draw = () => box.replaceChildren(...subs.map((s, j) => {
      const n = textIn(s.box, 'Fairyloot'); n.oninput = () => (s.box = n.value);
      const d = textIn(s.day ?? '', 'Day of the month', 'number', { min: 1, max: 31 }); d.oninput = () => (s.day = Number(d.value) || 1);
      const p = textIn(s.price ?? '', '£', 'number', { min: 0, step: '0.01' }); p.oninput = () => (s.price = Number(p.value) || 0);
      // skips: how many a year, and when this skip year began (its first skip). A skip year lasts 12 months from its
      // first skip; the next one starts with the first skip after that. Skips used before you tracked them count too
      const k = textIn(s.skipsPerYear ?? 4, '4', 'number', { min: 0, max: 12 }); k.oninput = () => (s.skipsPerYear = k.value === '' ? 4 : Math.max(0, Math.round(Number(k.value)) || 0));
      const st = textIn(s.skipStart || '', '', 'month'); Object.defineProperty(s, '_st', { value: st, enumerable: false, configurable: true });
      const kb = textIn(s.skipsBefore ?? '', '0', 'number', { min: 0, max: 12 }); kb.oninput = () => (s.skipsBefore = Math.max(0, Math.round(Number(kb.value)) || 0));
      return h('div', { class: 'v-ed' }, h('div', { class: 'v-grid2' }, field('Box', n), field('Paid on day', d), field('Price', p), field('Skips a year', k), field('First skip of this skip year', st, 'The month you first skipped; your skips come back 12 months later'), field('Skips used before the app', kb, 'Skips from this skip year you didn’t tap in here')), h('button', { type: 'button', class: 'v-link', onclick: () => { subs.splice(j, 1); draw(); } }, 'Remove this box'));
    }), h('button', { type: 'button', class: 'v-link', onclick: () => { subs.push({ box: '', day: 1, price: 0, skipsPerYear: 4 }); draw(); } }, '+ Add a box'));
    draw();
    const form = h('form', { class: 'v-form', novalidate: true }, h('p', { class: 'v-p small' }, 'These show in the purse every month. Tap a box in a month on the horizon page to skip that month.'), box, actions(null, 'Save ✦'));
    form.addEventListener('submit', (e) => { e.preventDefault(); subs.forEach((s) => { if (s._st) s.skipStart = s._st.value ? s._st.value.slice(0, 7) : ''; }); L.subs = subs.filter((s) => s.box.trim()).map((s) => ({ ...s })); commit(); close(); });
    return form;
  }, { wide: true });
}
// mark a bought sale as arrived today (from the horizon's "could arrive" list)
export function markArrived(kind, a, b) {
  const L = lib(); const e = kind === 'set' ? (L.sets || []).find((x) => x.id === a) : getBook(a)?.editions?.[Number(b)];
  if (!e) return;
  if (e.arrived || e.came) { e.arrived = ''; e.came = false; } else e.arrived = todayISO(); e.bought = true; commit(); toast(e.arrived ? 'It’s here ✦' : 'Not arrived yet');
}
export function toggleSkip(boxName, month) {
  const L = lib(); L.skips = L.skips || [];
  const i = L.skips.findIndex((k) => k.box === boxName && k.month === month);
  if (i >= 0) L.skips.splice(i, 1); else L.skips.push({ box: boxName, month });
  commit(); toast(i >= 0 ? 'Not skipping that month' : 'Skipped that month ☾');
}
export { uid };

// ---------------------------------------------------------------- Hall of Hearts
import { SCORES, hearts } from './pages/hearts.js?v=202612011845';
export function heartForm(id, preset = {}) {
  const all = hearts();
  const i0 = id ? all.findIndex((p) => p.id === id) : -1;
  const p = i0 >= 0 ? structuredClone(all[i0]) : { id: uid(), kind: 'bf', scores: {}, tags: [], pics: [], ...preset };
  modal(i0 >= 0 ? `Edit ${p.name}` : 'A new book boyfriend or girlfriend', (close) => {
    const shelf = lib().books.slice().sort((a, b) => a.title.localeCompare(b.title));
    const cur = p.bookId ? getBook(p.bookId) : null;
    const name = textIn(p.name, 'Their name');
    const kind = chips([['bf', '♥ Book boyfriend'], ['gf', '♥ Book girlfriend'], ['other', '♥ Neither / both']], p.kind || 'bf');
    const bk = textIn(cur ? cur.title : p.book || '', 'Which book (start typing)', 'text', { list: 'v-hh-books', autocomplete: 'off' });
    const au = textIn(p.author || '', 'Author (only if the book isn\'t on your shelf)');
    const desc = area(p.desc, 'A line or two about them');
    const why = area(p.why, 'The moment they got you');
    const quote = area(p.quote, 'A line of theirs you can\'t forget');
    const tags = tagInput(p.tags || [], [...new Set(all.flatMap((x) => x.tags || []))], 'Morally grey, obsessive… (Enter to add)');
    const sc = SCORES.map(([k, g, l, mx]) => {
      const r = h('input', { type: 'range', min: 0, max: mx, step: 1, value: Number(p.scores?.[k]) || 0, class: 'v-range' });
      const out = h('b', { class: 'v-rangev' }, `${r.value}/${mx}`);
      r.addEventListener('input', () => (out.textContent = `${r.value}/${mx}`));
      return { k, r, row: h('label', { class: 'v-field v-scorerow' }, h('span', { class: 'v-lb' }, `${g} ${l}`), h('div', { class: 'v-row' }, r, out)) };
    });
    // pictures: as many as you like, the first is the one that shows
    let pics = (p.pics || []).slice(); let cps = [];
    const sync = () => { pics = cps.map((c) => c.get()); };
    const picBox = h('div', { class: 'v-hhpics' });
    const drawPics = () => { cps = pics.map((c) => coverPick(c, null, saveCover)); picBox.replaceChildren(...cps.map((cp, i) =>
      h('div', { class: 'v-hhpic' }, h('span', { class: 'v-lb' }, i === 0 ? 'Main picture' : `Picture ${i + 1}`), cp,
        h('div', { class: 'v-row' }, i > 0 ? h('button', { type: 'button', class: 'v-link', onclick: () => { sync(); [pics[i - 1], pics[i]] = [pics[i], pics[i - 1]]; drawPics(); } }, '↑ Move up') : null,
          h('button', { type: 'button', class: 'v-link', onclick: () => { sync(); pics.splice(i, 1); drawPics(); } }, 'Remove')))),
      h('button', { type: 'button', class: 'v-link', onclick: () => { sync(); pics.push(null); drawPics(); } }, '+ Add a picture')); };
    drawPics();
    const n = all.length + (i0 >= 0 ? 0 : 1);
    const rank = textIn(String(i0 >= 0 ? i0 + 1 : n), String(n), 'number', { min: 1, max: n, inputmode: 'numeric' });
    const form = h('form', { class: 'v-form', novalidate: true },
      h('datalist', { id: 'v-hh-books' }, shelf.map((b) => h('option', { value: b.title }))),
      field('Name', name), field('', kind), field('Book', bk), field('Author', au),
      h('div', { class: 'v-field' }, h('span', { class: 'v-lb' }, 'Pictures'), picBox, h('small', { class: 'v-hint' }, 'The first is the one that shows · tap ‹ › on their card to flick through')),
      field('About them', desc), h('div', { class: 'v-scores' }, sc.map((x) => x.row)), field('Tags', tags),
      field('Why they called to me', why), field('Quote', quote),
      field('Rank', rank, `1 puts them on the throne · out of ${n}`),
      actions(i0 >= 0 ? async () => { if (await confirmBox(`Take ${p.name} out of the Hall of Hearts?`)) { all.splice(all.findIndex((x) => x.id === p.id), 1); commit(); close(); toast('Removed'); } } : null, i0 >= 0 ? 'Save ✦' : 'Add to the Hall ✦'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!name.value.trim()) return err(form, 'Give them a name first.');
      const t = bk.value.trim(), hit = shelf.find((b) => b.title.toLowerCase() === t.toLowerCase());
      Object.assign(p, { name: name.value.trim(), kind: kind.get(), bookId: hit ? hit.id : '', book: hit ? '' : t, author: hit ? '' : au.value.trim(),
        desc: desc.value, why: why.value, quote: quote.value, tags: tags.get(), pics: (sync(), pics.filter(Boolean)),
        scores: Object.fromEntries(sc.map((x) => [x.k, Number(x.r.value)])) });
      if (i0 >= 0) all.splice(i0, 1);
      const want = Math.min(Math.max(1, Number(rank.value) || all.length + 1), all.length + 1);
      all.splice(want - 1, 0, p);
      commit(); close(); toast(want === 1 ? 'On the throne ♛' : 'Saved ♥');
    });
    return form;
  }, { wide: true, icon: '♥' });
}

// ---------------------------------------------------------------- a month on the Book Boxes
// Tap a month: skipped it, or the box came but you sold the book (kept off your shelves; the box still counts as paid)
import { MONTHS as MONTHS_B } from './rows.js?v=202612011845';
export function boxMonthForm(boxName, month) {
  if (!/^\d{4}-\d{2}$/.test(month)) return;
  const L = lib(); L.skips = L.skips || []; L.boxSold = L.boxSold || [];
  const sk = L.skips.some((k) => k.box === boxName && k.month === month);
  const so = L.boxSold.find((k) => k.box === boxName && k.month === month);
  const name = `${MONTHS_B[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
  modal(`${boxName} · ${name}`, (close) => {
    const pick = chips([['skip', 'I skipped it'], ['selling', 'It came · selling it'], ['sold', 'It came · I sold it'], ['', 'Nothing to mark']], so ? (so.state === 'selling' ? 'selling' : 'sold') : 'skip');
    const t = textIn(so?.title || '', 'Which book was it? (optional)', 'text', { maxlength: 160 });
    const p = textIn(so?.sold ?? '', '£ (optional)', 'number', { min: 0, step: '0.01' });
    const pf = field('Sold it for', p);
    const soldBox = h('div', { class: 'v-grid2' }, field('The book', t, 'Just for this month · it won’t go on your shelves'), pf);
    const show = () => { const v = pick.get(); soldBox.hidden = v !== 'sold' && v !== 'selling'; pf.hidden = v !== 'sold'; };
    pick.addEventListener('click', () => setTimeout(show));
    show();
    const form = h('form', { class: 'v-form', novalidate: true }, pick, soldBox, h('div', { class: 'v-row v-center' }, h('button', { type: 'button', class: 'v-btn ghost', onclick: () => close() }, 'Cancel'), h('button', { type: 'submit', class: 'v-btn' }, 'Save ✦')));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = pick.get();
      L.skips = L.skips.filter((k) => !(k.box === boxName && k.month === month));
      L.boxSold = L.boxSold.filter((k) => !(k.box === boxName && k.month === month));
      if (v === 'skip') L.skips.push({ box: boxName, month });
      if (v === 'sold' || v === 'selling') L.boxSold.push({ box: boxName, month, state: v, title: t.value.trim().slice(0, 160), sold: v === 'sold' && p.value !== '' ? Math.max(0, Number(p.value) || 0) : '' });
      commit(); close(); toast(v === 'skip' ? 'Skipped that month ☾' : v === 'sold' ? 'Marked as sold ✦' : v === 'selling' ? 'Marked to sell ✦' : 'Cleared that month');
    });
    return form;
  });
}
