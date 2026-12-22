// Made-up books for the demo, so friends can look around before signing in.
import { iso } from './util.js?v=202612011845';

const d = (offset) => iso(new Date(Date.now() + offset * 86400000));
const y = new Date().getFullYear();
const at = (m, day, yr = y) => iso(new Date(yr, m, day));

export function demoLibrary() {
  const B = [];
  let n = 0;
  const book = (o) => { const b = { id: 'demo' + ++n, log: [], reads: [], genres: [], tropes: [], formats: [], editions: [], authors: [], ...o }; B.push(b); return b; };
  const sessions = (b, start, end) => { const days = Math.max(1, Math.round((new Date(end) - new Date(start)) / 86400000)); const per = Math.round((b.totalPages || 300) / days); for (let i = 0; i < days; i++) if (i % 3 !== 1) b.log.push({ date: iso(new Date(new Date(start).getTime() + i * 86400000)), pages: per + (i % 4) * 7, minutes: Math.round(per * 1.4) }); };

  const fin = [
    ['The Night Library', ['Elara Vane'], 'The Moonbound Archive', '1', 412, 5, 3, true, ['Fantasy', 'Romantasy'], ['Enemies to Lovers', 'Found Family', 'Hidden Library'], 0, 8, 0, 20],
    ['A Court of Moths', ['R. Hollow'], 'The Moth Court', '1', 380, 4.5, 4, true, ['Romantasy'], ['Fae Court', 'Morally Grey', 'Slow Burn'], 0, 22, 1, 3],
    ['Salt and Starlight', ['Mira Solenne'], '', '', 290, 4, 1, false, ['Fantasy'], ['Sea Witch', 'Found Family'], 1, 5, 1, 12],
    ['The Clockmaker\'s Daughter', ['Ines Albright'], '', '', 344, 3.5, 0, false, ['Historical', 'Mystery'], ['Secret Identity'], 1, 20, 2, 2],
    ['Embers of the Vow', ['Elara Vane'], 'The Moonbound Archive', '2', 455, 5, 3, true, ['Romantasy'], ['He Falls First', 'Enemies to Lovers', 'Dragons'], 2, 10, 2, 24],
    ['Lanterns Over Hollowmere', ['Wren Ashby'], '', '', 268, 4, 2, false, ['Cosy Fantasy'], ['Small Town', 'Found Family'], 3, 1, 3, 9],
    ['The Silent Orchard', ['Theo Marlowe'], '', '', 310, 4.5, 0, true, ['Literary', 'Contemporary'], ['Grief', 'Second Chance'], 3, 15, 3, 28],
    ['Thorns of Ash', ['Mira Solenne'], 'Ashen Crown', '1', 410, 4, 3, false, ['Dark Fantasy'], ['Villain Gets the Girl', 'Morally Grey'], 4, 3, 4, 14],
    ['Velvet Hex', ['Juno Calloway'], '', '', 330, 3, 4, false, ['Paranormal Romance'], ['Grumpy Sunshine', 'Witches'], 5, 2, 5, 8],
    ['The Glass Tidecaller', ['Ines Albright'], '', '', 372, 4.5, 1, false, ['Fantasy'], ['Chosen One', 'Sea Witch'], 6, 11, 6, 25],
    ['Bonebright', ['Kestrel Dunn'], '', '', 298, 3.5, 2, false, ['Horror', 'Fantasy'], ['Haunted House'], 7, 6, 7, 13],
    ['Crown of Moth and Ember', ['R. Hollow'], 'The Moth Court', '2', 498, 5, 4, true, ['Romantasy'], ['Fae Court', 'Touch Her and Die', 'Slow Burn'], 8, 1, 8, 12],
  ];
  for (const [title, authors, series, no, pages, rating, spice, fave, genres, tropes, m1, d1, m2, d2] of fin) {
    const b = book({ title, authors, series, seriesNo: no, totalPages: pages, currentPage: pages, rating, spice, fave, genres, tropes, status: 'finished', formats: [fave ? 'Hardcover' : 'Kindle'], pov: rating >= 4.5 ? 'Dual' : 'Single', age: 'Adult' });
    const start = at(m1, d1), end = at(m2, d2);
    if (new Date(end) > new Date()) { b.reads.push({ start: at(m1, d1, y - 1), end: at(m2, d2, y - 1) }); sessions(b, b.reads[0].start, b.reads[0].end); }
    else { b.reads.push({ start, end }); sessions(b, start, end); }
  }
  B[0].reads.unshift({ start: at(3, 2, y - 2), end: at(3, 16, y - 2) });  // a re-read
  B[0].tagline = 'Every book remembers the hand that last closed it.';
  B[0].summary = 'A night-shift archivist finds a library that only opens after moonrise, and a keeper who has been waiting a very long time for someone to read the right book.';
  B[0].review = 'Cosy, eerie and romantic all at once. The library is the best character.';
  B[1].formats = ['Fairyloot (Subscription)', 'Kindle'];
  B[0].breakdown = { plot: 4.5, characters: 5, writing: 4.5, world: 5, ending: 4 };
  B[0].formats = ['Hardcover', 'Fairyloot (Non-Subscription)'];
  B[0].age = 'Adult'; B[0].pov = 'Dual';

  // a few from last year, for the archive comparison
  for (let i = 0; i < 9; i++) { const b = book({ title: ['Ravenglass', 'The Ninth Bell', 'Wildfern', 'Moonlit Ledger', 'A Hymn for Wolves', 'Gilded Hours', 'Starfall Inn', 'The Paper Witch', 'Blackthorn Road'][i], authors: [['Wren Ashby', 'Theo Marlowe', 'Juno Calloway', 'Kestrel Dunn'][i % 4]], totalPages: 280 + i * 17, currentPage: 280 + i * 17, rating: [4, 3.5, 5, 4, 3, 4.5, 4, 3.5, 4][i], spice: i % 3, genres: [['Fantasy', 'Romantasy', 'Mystery'][i % 3]], tropes: [['Found Family', 'Slow Burn', 'Enemies to Lovers'][i % 3]], status: 'finished', formats: ['Paperback'] }); b.reads.push({ start: at(i + 1, 3, y - 1), end: at(i + 1, 19, y - 1) }); }

  const r1 = book({ title: 'The Starless Crown', authors: ['Elara Vane'], series: 'The Moonbound Archive', seriesNo: '3', totalPages: 480, currentPage: 268, status: 'reading', genres: ['Romantasy'], tropes: ['Enemies to Lovers', 'Dragons'], formats: ['Hardcover'], tagline: 'The last book in the archive was never meant to be read.' });
  r1.reads.push({ start: d(-9), end: '' }); sessions(r1, d(-9), d(0));
  const r2 = book({ title: 'Saltwitch', authors: ['Mira Solenne'], totalPages: 360, currentPage: 58, status: 'reading', genres: ['Fantasy'], tropes: ['Sea Witch', 'Slow Burn'], formats: ['Kindle Unlimited'] });
  r2.reads.push({ start: d(-3), end: '' }); r2.log.push({ date: d(-2), pages: 30, minutes: 40 }, { date: d(-1), pages: 28, minutes: 35 });
  book({ title: 'Ashen Crown', authors: ['Mira Solenne'], series: 'Ashen Crown', seriesNo: '2', totalPages: 430, status: 'tbr', genres: ['Dark Fantasy'], tropes: ['Morally Grey'] });
  book({ title: 'The Lantern Thief', authors: ['Wren Ashby'], totalPages: 300, status: 'tbr', genres: ['Cosy Fantasy'], tropes: ['Heist'] });
  book({ title: 'Hollow Saints', authors: ['Kestrel Dunn'], totalPages: 350, status: 'dnf', currentPage: 90, rating: 2, genres: ['Horror'], tropes: ['Cult'], reads: [{ start: at(1, 2), end: at(1, 9) }] });
  const p1 = book({ title: 'Queen of Quiet Things', authors: ['Juno Calloway'], totalPages: 390, currentPage: 140, status: 'paused', genres: ['Romantasy'], tropes: ['Arranged Marriage'] }); p1.reads.push({ start: d(-40), end: '' });
  const up1 = book({ title: 'Wings of the Moth Queen', authors: ['R. Hollow'], series: 'The Moth Court', seriesNo: '3', status: 'upcoming', release: d(23), genres: ['Romantasy'], tropes: ['Fae Court'] });
  up1.editions.push({ shop: 'Fairyloot', type: 'sequel', sale: d(3) + 'T10:00', delivery: 'March-April ' + (y + 1), price: 45, bought: false });
  book({ title: 'The Ninth Moon', authors: ['Elara Vane'], status: 'upcoming', release: d(64), genres: ['Fantasy'], tropes: ['Witches'] });
  B[0].editions.push({ shop: 'Waterstones', type: 'general', sale: d(11) + 'T09:00', delivery: 'Spring ' + (y + 1), price: 30, bought: false });
  B[4].editions.push({ shop: 'Fairyloot', type: 'general', sale: at(2, 10) + 'T10:00', delivery: 'June ' + y, price: 42, bought: true });

  const Q = [
    ['The library did not keep books. It kept the people who could not stop reading them.', 0, ['profound', 'faves']],
    ['"You came back."\n"I never learned how not to."', 0, ['devoted', 'yearning', 'book-boyfriend']],
    ['She had a sword, a temper and absolutely no plan, which in her experience was plenty.', 2, ['badass', 'lol']],
    ['Some doors only open from the side you\'re afraid of.', 6, ['profound', 'ominous']],
    ['"Touch her again," he said pleasantly, "and find out how long a fae can hold a grudge."', 11, ['possessive', 'tension', 'book-boyfriend']],
    ['The orchard was quiet the way a held breath is quiet.', 6, ['heartbreaking']],
    ['"I asked for a sign." "I am the sign." "You\'re a goat." "Clearly a sign."', 5, ['lol', 'cute']],
    ['Every ending she wrote for them needed her to become someone else. So she stopped writing.', 4, ['heartbreaking', 'profound']],
  ].map(([text, bi, tags], i) => ({ id: 'q' + i, text, bookId: B[bi].id, tags, page: 40 + i * 31, comment: i === 1 ? 'I screamed.' : '' }));

  const M = [
    { id: 'm1', title: 'Return of the Moon Swordsman', story: 'Han Ji-ho', art: 'Studio Lune', platform: 'Webtoon', shelf: 'reading', rating: 9, ratingWords: 'so good it hurts', fave: true, pubStatus: 'ongoing', updateDay: new Date(Date.now() + 2 * 86400000).toLocaleDateString('en-GB', { weekday: 'long' }), latestChapter: 142, caption: 'my comfort chaos', genres: ['Fantasy'], tropes: ['Regression'], reads: [{ start: d(-60), end: '' }], log: [{ date: d(-60), chapters: 40 }, { date: d(-30), chapters: 35 }, { date: d(-12), chapters: 20 }, { date: d(-5), chapters: 14 }, { date: d(-1), chapters: 9 }], arcs: [{ name: 'The tournament', range: 'ch 1–40', mood: 'loved' }, { name: 'The sealed tower', range: 'ch 41–90', mood: 'obsessed' }], leftOff: 'Just after the tower door opened. Do NOT skip the side story.' },
    { id: 'm2', title: 'The Villainess Keeps a Garden', story: 'Seo Ara', art: 'Mint', platform: 'Tapas', shelf: 'caught', rating: 8, fave: false, pubStatus: 'ongoing', updateDay: new Date(Date.now() + 4 * 86400000).toLocaleDateString('en-GB', { weekday: 'long' }), latestChapter: 88, genres: ['Romance'], tropes: ['Villainess'], reads: [{ start: d(-90), end: '' }], log: [{ date: d(-90), chapters: 60 }, { date: d(-20), chapters: 28 }] },
    { id: 'm3', title: 'Ash Tower Hunter', shelf: 'hiatus', rating: 7.5, pubStatus: 'hiatus', latestChapter: 61, genres: ['Action'], tropes: ['System'], reads: [{ start: d(-200), end: '' }], log: [{ date: d(-200), chapters: 61 }] },
    { id: 'm4', title: 'Petals in the Snow Palace', shelf: 'finished', rating: 10, fave: true, pubStatus: 'completed', latestChapter: 120, genres: ['Historical'], tropes: ['Arranged Marriage'], reads: [{ start: d(-300), end: d(-250) }], log: [{ date: d(-300), chapters: 70 }, { date: d(-255), chapters: 50 }] },
  ];
  // moods + DNF reasons + a few hearts for the demo
  const MO = [['Feral', 'Swoony'], ['Gutted'], ['Cosy', 'Comforted'], ['Feral', 'Obsessed', 'Unhinged'], ['Swoony', 'Giddy'], ['Haunted'], ['Gutted', 'Healed']];
  B.filter((b) => b.status === 'finished').forEach((b, i) => { b.moods = MO[i % MO.length]; });
  B.filter((b) => b.status === 'dnf').forEach((b, i) => { b.dnfWhy = ['The ick', 'Too slow', 'The writing'][i % 3]; b.dnfPage = b.currentPage || 80; });
  const fin0 = B.find((b) => b.status === 'finished');
  const hearts = [
    { id: 'h1', name: 'The Keeper', kind: 'bf', bookId: B[0].id, scores: { red: 6, obs: 9, vil: 4, spice: 3 }, tags: ['Morally grey', 'Protective', 'Ancient'], desc: 'Older than the building, kinder than he lets on.', why: 'He waited three hundred years and still let her choose.', quote: '“Read me the ending. I have waited long enough.”', pics: [] },
    { id: 'h2', name: 'Riven Ashe', kind: 'bf', bookId: fin0 ? fin0.id : '', scores: { red: 9, obs: 10, vil: 8, spice: 5 }, tags: ['Obsessive', 'Possessive', 'Would commit a crime'], desc: 'A thief-prince with a very long game.', why: 'The reveal recontextualised every page before it, and I screamed into my pillow.', quote: '“Some people think love is soft. They are wrong. Love is the sharpest thing I own, and I would cut the whole world open with it if it meant you could sleep easy.\n\nYou can run. You can hide behind every locked door in that house. But I will always find you, because finding you is the only thing I was ever made to do.”', pics: [] },
    { id: 'h3', name: 'Wren Hale', kind: 'gf', bookId: B[0].id, scores: { red: 2, obs: 6, vil: 1, spice: 3 }, tags: ['Bookish', 'Stubborn'], desc: 'Reads too late, sleeps too little and argues with the library.', why: 'She kept choosing the hard door.', quote: '“The library did not keep books. It kept the people who could not stop reading them.”', pics: [] },
    { id: 'h4', name: 'Cassian Vale', kind: 'bf', book: 'A Court of Starlight', author: 'Imaginary Author', scores: { red: 3, obs: 7, vil: 2, spice: 4 }, tags: ['Golden retriever', 'Protective'], desc: 'All muscle, all heart, terrible at feelings.', why: 'He carried her up a mountain. Twice.', quote: '“I would carry you anywhere.”', pics: [] },
  ];

  return {
    version: 1,
    hearts,
    settings: { title: 'The reading grimoire', goals: { [y]: 30, [y - 1]: 24 }, bellDays: 5, theme: 'vault-indigo' },
    subs: [{ box: 'Fairyloot', day: 1, price: 32.99 }, { box: 'Illumicrate', day: 15, price: 31.99 }],
    skips: [{ box: 'Illumicrate', month: at(new Date().getMonth() + 1, 1).slice(0, 7) }],
    books: B,
    authors: { 'Elara Vane': { fave: true, genres: ['Romantasy'], bio: 'Writes moonlit libraries and the people who get lost in them.\n\nLives somewhere with too many candles.', quotes: [{ text: 'Every book remembers the hand that last closed it.', from: 'The Night Library' }] }, 'R. Hollow': { fave: true, genres: ['Fae romantasy'] }, 'Kestrel Dunn': { readBefore: true } },
    series: {
      'The Moonbound Archive': {
        booksInSeries: 3,
        recaps: [{ book: 'The Night Library', prog: '100%', cps: [{ label: '50%', text: 'Wren takes the night shift at the archive and finds the door that only opens after moonrise.\n\nThe keeper shows her the first rule: a book read aloud remembers you.' }, { label: '100%', text: 'The library chooses her, and she chooses to stay.' }] }],
        chars: [
          { name: 'Wren Hale', role: 'Night archivist', lead: true, powers: ['Book-speech'], desc: 'Reads too late, sleeps too little and argues with the library.', love: 'The Keeper', bio: 'Grew up in the stacks of her grandmother\'s shop.\n\nTook the night shift because nobody else wanted it.', facts: [['Age', '24'], ['Status', 'Alive']], rels: { family: [{ name: 'Nan Hale', label: 'Grandmother', dead: true }], romance: [{ name: 'The Keeper', label: 'Love interest' }], friends: [{ name: 'Pip', label: 'Best friend' }] } },
          { name: 'The Keeper', role: 'Guardian of the library', lead: true, powers: ['Shadow-walking'], desc: 'Older than the building, kinder than he lets on.' },
          { name: 'Pip', role: 'Day-shift clerk', desc: 'Leaves biscuits in the returns slot.' },
        ],
        lore: [{ icon: 'book', title: 'The library', entries: [{ title: 'Moonrise', text: 'The doors open only between moonrise and the first bird.' }, { title: 'The first rule', text: 'A book read aloud remembers you.' }] }],
        quotes: [{ text: 'The library did not keep books. It kept the people who could not stop reading them.', who: 'Wren', book: 'The Night Library' }, { text: 'Some doors only open from the side you\'re afraid of.', who: 'The Keeper', book: 'Embers of the Vow' }],
      },
    },
    quotes: Q,
    manhwa: M,
  };
}
