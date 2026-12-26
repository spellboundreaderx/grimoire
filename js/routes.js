// Which page each address shows.
import { dashboard } from './pages/dashboard.js?v=202612011845';
import { shelfPage } from './pages/shelf.js?v=202612011845';
import { bookPage } from './pages/book.js?v=202612122215';
import { authorsPage, authorPage } from './pages/people.js?v=202612011845';
import { tagDash, tagPage } from './pages/tags.js?v=202612011845';
import { seriesDash, seriesPage } from './pages/series.js?v=202612011845';
import { upcomingPage } from './pages/upcoming.js?v=202612011845';
import { archiveHub, archivePage, manhwaTagPage } from './pages/archive.js?v=202612011845';
import { quoteDash, quoteVault } from './pages/quotes.js?v=202612011845';
import { manhwaDash, manhwaShelf, manhwaPage } from './pages/manhwa.js?v=202612011845';
import { settingsPage } from './pages/settings.js?v=202612011845';
import { crowningPage } from './pages/crowning.js?v=202612011845';
import { heartsPage } from './pages/hearts.js?v=202612011845';
import { pinBar } from './pin.js?v=202612011845';

// a page with the slim pinned bar (search, a filter chip and Top) once its own search and pills scroll away
const pinned = (r, kind) => ({ html: r && r.html !== undefined ? r.html : r, after: (v) => { if (r && r.after) r.after(v); pinBar(v, kind); } });

export function route() {
  const [p, a, c, d] = location.hash.replace(/^#\/?/, '').split('/').map((x) => { try { return decodeURIComponent(x || ''); } catch { return ''; } });
  switch (p) {
    case '': return dashboard();
    case 'shelf': return shelfPage();
    case 'tbr': return shelfPage('tbr');
    case 'faves': return shelfPage('fave');
    case 'trash': return shelfPage('dnf');
    case 'audiobooks': return shelfPage('audio');
    case 'bindings': return shelfPage('bindings', a, c);
    case 'book': return bookPage(a);
    case 'authors': return pinned(authorsPage(), 'authors');
    case 'author': return authorPage(a);
    case 'genres': return pinned(tagDash(false), 'tags');
    case 'tropes': return pinned(tagDash(true), 'tags');
    case 'genre': return pinned(tagPage(false, a, c), 'tag');
    case 'trope': return pinned(tagPage(true, a, c), 'tag');
    case 'series': return a ? seriesPage(a) : seriesDash();
    case 'upcoming': return upcomingPage();
    case 'archive': return a ? archivePage(a, c) : archiveHub();
    case 'quotes': return a === 'vault' ? pinned(quoteVault(), 'vault') : a === 'seals' ? quoteDash('seals') : pinned(quoteDash('sky'), 'quotes');
    case 'manhwa': return a === 'shelf' ? manhwaShelf(c) : (a === 'genre' || a === 'trope') && c ? manhwaTagPage(a, c, d) : a ? manhwaPage(a) : manhwaDash();
    case 'settings': return settingsPage();
    case 'crowning': return crowningPage(a);
    case 'hearts': return heartsPage();
    default: return dashboard();
  }
}
