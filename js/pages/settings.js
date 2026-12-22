// Settings: your Style Settings choices (vault theme, light theme + palette, backdrop,
// classic plum), the dashboard name, goals, the sale bell, versions and leaving.
import { h, toast } from '../util.js?v=202612011845';
import { html } from '../html.js?v=202612011845';
import { note, B } from '../note.js?v=202612011845';
import { lib, commit, isDemo, listVersions, restoreVersion, signOut, wipeAll, remembered, setKeep, mirrorToDrive, mirrorInfo, allowMirror, driveStorage, exportAll, readExport, importAll } from '../store.js?v=202612011845';
import { field, textIn, btn, confirmBox, chips, tagInput } from '../ui.js?v=202612011845';
import { moodList, DEFAULT_MOODS } from '../extras.js?v=202612011845';
import { THEMES, PALETTES } from '../themes.js?v=202612011845';
import { subsForm } from '../forms2.js?v=202612011845';

// saves a file the app made itself. The link's address is set directly because it's a blob: address
// made right here from the library (h() only lets web links through, so it can't be used for this).
function saveFile(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

const box = (title, ...kids) => h('section', { class: 'v-set' }, h('div', { class: 'v-ct' }, title), ...kids);

export function settingsPage() {
  return {
    html: note({ cls: 'bs-page', blocks: [B.div(html`<div class="bs v-settings-page"><div class="bs-ttl">Settings</div><div class="bs-moons">☾ ✦ ☽</div><div id="v-settings"></div></div>`)] }),
    after: (root) => root.querySelector('#v-settings').replaceChildren(build()),
  };
}

function build() {
  const L = lib(); const S = L.settings;
  const set = (k, v) => { S[k] = v; commit(); };

  const theme = chips(THEMES, S.theme || 'vault-indigo'); theme.addEventListener('change', () => set('theme', theme.get()));
  const light = chips([['yes', '☀ Light theme']], S.light ? ['yes'] : [], true); light.addEventListener('change', () => set('light', light.get().length > 0));
  const pal = chips(PALETTES, S.palette || 'vault-pal-rose'); pal.addEventListener('change', () => set('palette', pal.get()));
  const motion = chips([['yes', '✦ Moving effects']], S.motion === false ? [] : ['yes'], true); motion.addEventListener('change', () => set('motion', motion.get().length > 0));

  const title = textIn(S.title, 'The reading grimoire');
  title.addEventListener('change', () => { set('title', title.value.trim()); toast('Saved ✦'); });
  const bell = textIn(S.bellDays ?? 5, '5', 'number', { min: 0, max: 60 });
  bell.addEventListener('change', () => { set('bellDays', Number(bell.value) || 0); toast('Saved ✦'); });
  const y = String(new Date().getFullYear());
  const goal = textIn(S.goals?.[y] ?? '', 'How many books', 'number', { min: 0 });
  goal.addEventListener('change', () => { S.goals = { ...(S.goals || {}), [y]: Number(goal.value) || 0 }; commit(); toast('Saved ✦'); });

  const versions = h('div', { class: 'v-versions' }, h('p', { class: 'v-p' }, isDemo() ? 'Versions are kept once you sign in with Google.' : 'Looking…'));
  if (!isDemo()) listVersions().then((v) => versions.replaceChildren(
    v.length ? h('ul', { class: 'v-vlist' }, v.slice(0, 40).map((f) => h('li', null,
      h('span', null, `${new Date(f.modifiedTime).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`),
      btn('Go back to this', async () => { if (await confirmBox('Put your library back the way it was at this time? (What you have now is kept as a version too.)', 'Go back to it')) { await restoreVersion(f.id); toast('Your library is back to that version ✦'); location.hash = '#/'; } }, 'v-btn small ghost'))))
      : h('p', { class: 'v-p' }, 'No earlier versions yet. One is kept every time you make a change.'))).catch((e) => versions.replaceChildren(h('p', { class: 'v-p' }, e.message)));

  return h('div', { class: 'v-settings' },
    box('Vault theme', h('p', { class: 'v-p small' }, 'Colours for every page.'), theme),
    box('Light theme', light, h('p', { class: 'v-p small' }, 'Sits over the dark theme above; switch it off to go straight back.'), field('Light theme colours', pal)),
    box('Moving effects', motion, h('p', { class: 'v-p small' }, 'The twinkling, shimmering and drifting. They already pause when the Grimoire isn\'t the window you\'re using, or a pop-up is open; switch them off if your computer still feels slow.')),
    (() => {
      // your moods: the chips you pick from in the book form (books keep moods they already have)
      const used = lib().books.flatMap((b) => b.moods || []);
      const moods = tagInput(moodList(), [...new Set([...DEFAULT_MOODS, ...used])], 'Add a mood and press Enter');
      return box('Your moods', h('p', { class: 'v-p small' }, 'The moods you pick from in the book form, in this order. Books keep any moods they already have.'), moods,
        h('div', { class: 'v-row v-center' },
          btn('Save moods ✦', () => {
            const v = [...new Set(moods.get().map((m) => String(m).trim().slice(0, 30)).filter(Boolean))];
            if (v.length < 3) return toast('Keep at least 3 moods');
            lib().settings.moods = v; commit(); toast('Moods saved ✦');
          }),
          btn('Back to the starting set', () => { lib().settings.moods = []; commit(); toast('Back to the starting set ✦'); }, 'v-btn ghost')));
    })(),
    box('Your grimoire', field('Name on the dashboard', title), field(`Books to read in ${y}`, goal), field('Ring the sale bell this many days before a sale', bell), btn('Subscription boxes ✦', () => subsForm(), 'v-btn ghost')),
    box('Where your books live',
      h('p', { class: 'v-p' }, isDemo() ? 'This is the demo: nothing you change here is kept anywhere.'
        : 'Your library is kept in a private, hidden folder in your own Google Drive. Only this app can open it; nobody else (including whoever shared the app with you) can see it. Nothing from your library is stored on this phone or computer.'),
      h('p', { class: 'v-p small' }, `${L.books.length} books · ${L.quotes.length} quotes · ${L.manhwa.length} manhwa`),
      ...(isDemo() ? [] : [(() => {
        const cb = h('input', { type: 'checkbox', checked: !!remembered() });
        cb.addEventListener('change', () => { setKeep(cb.checked); toast(cb.checked ? 'This device will remember your account ✦' : 'This device has forgotten your account'); });
        return h('label', { class: 'v-keep' }, cb, h('span', {}, 'Remember my Google account on this device (only which account, never your library)'));
      })()])),
    box('Where your library lives',
      h('p', { class: 'v-p small' }, 'The app works from a private, hidden app folder in your Google Drive. A copy you can see is also kept in My Drive › Grimoire › “Grimoire library.json”, updated every few minutes while you make changes.'),
      (() => {
        const st = h('p', { class: 'v-p v-drivest' }, isDemo() ? 'Sign in with Google to see your storage.' : 'Checking your Drive…');
        if (!isDemo()) driveStorage().then((q) => {
          if (!q) return;
          const gb = (n) => (Number(n) / 1073741824).toFixed(Number(n) < 1073741824 * 10 ? 2 : 1) + ' GB';
          const used = Number(q.usage || 0), lim = Number(q.limit || 0);
          const pct = lim ? Math.min(100, Math.round(used / lim * 100)) : 0;
          st.replaceChildren(h('span', {}, lim ? `You've used ${gb(used)} of ${gb(lim)} in your Google storage (${pct}%).` : `You've used ${gb(used)} of your Google storage.`),
            lim ? h('span', { class: 'v-drivebar' }, h('i', { 'data-s': `width:${pct}%` })) : null);
          st.querySelectorAll('[data-s]').forEach((e) => e.style.setProperty('width', pct + '%'));
        }).catch(() => st.replaceChildren('Couldn\'t check your storage just now.'));
        return st;
      })(),
      isDemo() ? null : h('div', { class: 'v-row v-center' }, btn('Update the Drive copy now', async () => {
        try { await mirrorToDrive(true); toast('Saved to My Drive › Grimoire ✦'); }
        catch { if (await confirmBox('Google needs one more permission so the app can put a copy you can see in your Drive. It can only see the files it makes itself.', 'Allow it')) { try { await allowMirror(); toast('Saved to My Drive › Grimoire ✦'); } catch (e) { toast(e.message); } } }
      }, 'v-btn ghost'), h('a', { class: 'v-btn ghost', href: 'https://drive.google.com/drive/my-drive', target: '_blank', rel: 'noopener' }, 'Open my Drive ↗')),
      h('div', { class: 'v-row v-center' }, btn('Download a copy ✦', () => {
        saveFile(new Blob([JSON.stringify(lib(), null, 1)], { type: 'application/json' }), `grimoire-${new Date().toISOString().slice(0, 10)}.json`);
      }))),
    box('Moving to another account',
      h('p', { class: 'v-p small' }, 'Export everything makes one file with all your books, quotes, authors, series, manhwa, moods, settings and every cover photo. Sign in with the other Google account, then use Bring in a library and pick that file.'),
      (() => {
        const st = h('p', { class: 'v-p v-drivest' }, '');
        const busy = (on) => row.querySelectorAll('button').forEach((b) => { b.disabled = on; });
        const pickIn = h('input', { type: 'file', accept: '.json,application/json', class: 'v-sr', 'aria-label': 'Pick a Grimoire export file' });
        pickIn.addEventListener('change', async () => {
          const f = pickIn.files && pickIn.files[0]; pickIn.value = '';
          if (!f) return;
          if (f.size > 300 * 1048576) { toast('That file is too big to be a Grimoire library.'); return; }
          let r; try { r = readExport(await f.text()); } catch (e) { toast(e.message); return; }
          const ok = await confirmBox(`This file has ${r.books} books, ${r.quotes} quotes, ${r.authors} authors, ${r.manhwa} manhwa and ${r.pics} cover photos. It replaces the library in this account. What's here now is kept in Earlier versions first.`, 'Bring it in');
          if (!ok) return;
          busy(true);
          try {
            const res = await importAll(r, (i, n) => st.replaceChildren(`Adding cover photos… ${i} of ${n}`));
            st.replaceChildren(res.lost ? `Done. ${res.lost} cover photo${res.lost === 1 ? '' : 's'} couldn't come along.` : 'Done ✦ Everything is in.');
            toast('Your library is in ✦');
          } catch (e) { st.replaceChildren(`It didn't finish: ${e.message}`); }
          busy(false);
        });
        const row = h('div', { class: 'v-row v-center' },
          btn('Export everything ✦', async () => {
            busy(true);
            try {
              const r = await exportAll((i, n) => st.replaceChildren(`Packing cover photos… ${i} of ${n}`));
              saveFile(new Blob([JSON.stringify(r.file)], { type: 'application/json' }), `grimoire-export-${new Date().toISOString().slice(0, 10)}.json`);
              st.replaceChildren(r.missed ? `Saved, with ${r.count} cover photos. ${r.missed} couldn't be packed.` : `Saved, with ${r.count} cover photos ✦`);
            } catch (e) { st.replaceChildren(`It didn't finish: ${e.message}`); }
            busy(false);
          }),
          btn('Bring in a library', () => pickIn.click(), 'v-btn ghost'), pickIn);
        return h('div', {}, row, st);
      })()),
    box('Earlier versions', h('p', { class: 'v-p small' }, 'A copy is kept before every change, so a mistake can always be undone.'), versions),
    box('Leaving',
      h('div', { class: 'v-row v-center' },
        isDemo() ? null : btn('Sign out', () => signOut(), 'v-btn ghost'),
        btn('Delete everything', async () => {
          if (await confirmBox('This deletes your whole library, every cover, every earlier version and the copy in My Drive › Grimoire from your Google Drive. It can\'t be undone.', 'Delete everything') &&
              await confirmBox('Really? Every book, quote and manhwa will be gone for good.', 'Yes, delete it all')) { try { await wipeAll(); } catch (e) { toast(`Not everything was deleted: ${e.message} Try again.`); } }
        }, 'v-btn danger'))));
}
