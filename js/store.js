// Where the library lives.
// Signed in: one file (library.json) in the person's OWN Google Drive, in the
// hidden app folder only this app can see. Nothing is kept on the device
// or on any server of yours: the library is held in memory while the app is open.
// If you choose "keep me signed in", this device remembers only which Google account to use.
// The sign-in pass itself (Google makes it run out after an hour) is kept only for this tab,
// so a refresh doesn't ask again, but it is never left in the browser's long-term storage.
// Every save first keeps the previous version (up to 30 of them) in the same
// hidden folder, so nothing is ever lost and any earlier version can be restored.

import { CLIENT_ID } from './config.js?v=202612011845';
import { uid, todayISO } from './util.js?v=202612011845';

const SCOPE_APP = 'https://www.googleapis.com/auth/drive.appdata';
const SCOPE_FILE = 'https://www.googleapis.com/auth/drive.file';   // only files this app makes: the visible copy in a "Grimoire" folder
const SCOPE = `${SCOPE_APP} ${SCOPE_FILE}`;
const API = 'https://www.googleapis.com/drive/v3';
const UP = 'https://www.googleapis.com/upload/drive/v3';
const MAIN = 'library.json';
const KEEP_VERSIONS = 30;
const BACKUP_EVERY = 10 * 60e3;   // a backup copy before saving, at most this often
let lastBackup = 0;

export const blank = () => ({
  version: 1,
  settings: { title: 'The Grimoire', goals: {}, bellDays: 5 },
  books: [], authors: {}, series: {}, quotes: [], manhwa: [],
});

let token = null, tokenExp = 0, tokenClient = null;

// ---- "keep me signed in on this device": which account to use, nothing else
const KEY = 'grimoire.signin', PASS = 'grimoire.pass';
const store = {
  get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } },
  set(v) { try { localStorage.setItem(KEY, JSON.stringify({ keep: !!v.keep, email: v.email || '' })); } catch { /* private window: just don't remember */ } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ } passStore.clear(); },
};
// the pass lives only as long as this tab (sessionStorage), never in long-term storage
const passStore = {
  get() { try { return JSON.parse(sessionStorage.getItem(PASS) || 'null'); } catch { return null; } },
  set(v) { try { sessionStorage.setItem(PASS, JSON.stringify(v)); } catch { /* fine: just ask again */ } },
  clear() { try { sessionStorage.removeItem(PASS); } catch { /* nothing to clear */ } },
};
// older versions kept the pass in long-term storage: take it out
{ const old = store.get(); if (old && ('t' in old || 'exp' in old)) { if (old.keep) store.set(old); else store.clear(); } }
export const remembered = () => { const s = store.get(); return s?.keep ? s : null; };
function rememberPass() {
  if (remembered()) passStore.set({ t: token, exp: tokenExp });
}
export function setKeep(on) {
  if (!on) { store.clear(); return; }
  store.set({ keep: true, email: state.email || '' });
  rememberPass();
}
let mainId = null, mainModified = null;
let canMirror = true, lastMirror = 0;
let demo = false, wiping = false;
let saveTimer = null, saving = false, dirty = false;
const listeners = new Set();
const coverCache = new Map();

export const state = { lib: blank(), status: 'idle', email: '' };
export const isDemo = () => demo;
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(kind) { for (const fn of listeners) fn(kind); }
function setStatus(s) { state.status = s; emit('status'); }

// ---------------------------------------------------------------- sign in
export function loadGoogle() {
  return new Promise((res, rej) => {
    if (window.google?.accounts?.oauth2) return res();
    const sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client';
    sc.async = true; sc.onload = () => res(); sc.onerror = () => rej(new Error('Could not reach Google. Check your connection.'));
    document.head.appendChild(sc);
  });
}
async function requestToken(prompt, hint = state.email || remembered()?.email || '') {
  await loadGoogle();   // a remembered sign-in opens without Google's script, so fetch it when a new pass is needed
  return new Promise((res, rej) => {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: (r) => {
        if (r.error) return rej(new Error(r.error_description || r.error));
        canMirror = window.google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE_FILE);
        if (!window.google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE_APP)) return rej(new Error('The app needs permission to keep your library in your Google Drive.'));
        token = r.access_token; tokenExp = Date.now() + (Number(r.expires_in) - 120) * 1000; rememberPass();
        if (state.status === 'expired') { setStatus(dirty ? 'pending' : 'saved'); if (dirty) { clearTimeout(saveTimer); saveTimer = setTimeout(save, 300); } }
        res();
      },
      error_callback: (e) => rej(new Error(e?.type === 'popup_closed' ? 'The Google window was closed before signing in.' : e?.type === 'popup_failed_to_open' ? 'Your browser blocked the Google window. Tap again, or allow pop-ups for this site.' : 'Google sign-in did not finish.')),
    });
    tokenClient.requestAccessToken(hint ? { prompt, login_hint: hint } : { prompt });
  });
}
export async function signIn(keep = false) {
  await loadGoogle();
  await requestToken('');
  if (keep) { store.set({ keep: true, email: '' }); rememberPass(); }
  else store.clear();
  await whoAmI();
  await openLibrary();
}
// A refresh in the same tab: use this tab's pass if it hasn't run out yet.
export async function resume() {
  const s = remembered(), p = passStore.get();
  if (!s || !p?.t || !(p.exp > Date.now() + 60000)) return false;
  token = p.t; tokenExp = p.exp; state.email = s.email || '';
  try { await openLibrary(); loadGoogle().catch(() => {}); return true; } catch { token = null; tokenExp = 0; return false; }
}
async function whoAmI() {
  try {
    const u = (await (await api(`${API}/about?fields=user(emailAddress)`)).json()).user;
    state.email = u?.emailAddress || '';
    const s = store.get(); if (s?.keep) store.set({ ...s, email: state.email });
  } catch { /* the account name is only a nicety */ }
}
// Google makes the pass run out after an hour, and only lets the app ask for a new one when you
// tap something. So any tap in the last 15 minutes (or after it has run out) renews it. Google's
// window opens and closes by itself, because the app tells it which account you use.
let renewing = false;
export function renew() {
  if (demo || renewing) return Promise.resolve();
  renewing = true;
  return requestToken('').finally(() => { renewing = false; });
}
// If that renewal doesn't finish by itself (Google asks you to pick an account or sign in, or the window is closed),
// stop trying on every tap: wait half an hour, and until then the save note says "tap to reconnect" once the pass runs out.
let autoPause = 0, pauseTold = false;
document.addEventListener('pointerdown', (e) => {
  if (demo || !state.email && !token || renewing || Date.now() < tokenExp - 15 * 60000 || !window.google?.accounts?.oauth2) return;
  if (Date.now() < autoPause || (e.target && e.target.closest && e.target.closest('.v-save, [data-reconnect]'))) return;
  renew().then(() => { autoPause = 0; pauseTold = false; }).catch(() => {
    autoPause = Date.now() + 30 * 60000;
    if (Date.now() >= tokenExp) setStatus('expired');
    if (!pauseTold) { pauseTold = true; emit('renew-paused'); }
  });
}, true);
export function signOut() {
  if (token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(token, () => {});
  store.clear();
  token = null; state.lib = blank(); mainId = null;
  for (const u of coverCache.values()) URL.revokeObjectURL(u);
  coverCache.clear();
  location.hash = ''; location.reload();
}
async function ensureToken() {
  if (demo) return;
  if (token && Date.now() < tokenExp) return;
  // Without a tap the browser blocks Google's window, so don't try: say so and wait for a tap.
  if (navigator.userActivation && !navigator.userActivation.isActive) {
    setStatus('expired');
    throw new Error('Tap to reconnect to Google.');
  }
  await requestToken('');
}

async function api(url, opts = {}, retry = true) {
  await ensureToken();
  const r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${token}` } });
  if (r.status === 401 && retry) { token = null; tokenExp = 0; return api(url, opts, false); }
  if (!r.ok) {
    const why = { 401: 'Your Google sign-in ran out. Sign in again and try once more.', 403: 'Google Drive wouldn\'t allow that (it may be full, or the app\'s permission was removed). Sign out, sign back in and try again.',
      404: 'That file couldn\'t be found in your Drive any more.', 413: 'That file is too big for Drive to take.', 429: 'Google Drive is busy. Wait a minute and try again.' }[r.status];
    throw new Error(why || `Google Drive said no (error ${r.status}). Try again in a moment.`);
  }
  return r;
}
async function list(q, fields = 'files(id,name,modifiedTime,size)') {
  const p = new URLSearchParams({ spaces: 'appDataFolder', q, fields, pageSize: '1000', orderBy: 'modifiedTime desc' });
  return (await (await api(`${API}/files?${p}`)).json()).files || [];
}
async function upload(name, body, mime, id) {
  const meta = id ? {} : { name, parents: ['appDataFolder'] };
  const fd = new FormData();
  fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
  fd.append('file', body instanceof Blob ? body : new Blob([body], { type: mime }));
  const url = id ? `${UP}/files/${id}?uploadType=multipart&fields=id,modifiedTime` : `${UP}/files?uploadType=multipart&fields=id,modifiedTime`;
  return (await api(url, { method: id ? 'PATCH' : 'POST', body: fd })).json();
}
async function download(id) { return api(`${API}/files/${id}?alt=media`); }
async function remove(id) { await api(`${API}/files/${id}`, { method: 'DELETE' }); }

// ---------------------------------------------------------------- open + save
export async function openLibrary() {
  setStatus('loading');
  const files = await list(`name = '${MAIN}'`);
  if (files.length) {
    mainId = files[0].id; mainModified = files[0].modifiedTime;
    const data = await (await download(mainId)).json();
    state.lib = migrate(data);
  } else {
    state.lib = blank();
    const r = await upload(MAIN, JSON.stringify(state.lib), 'application/json');
    mainId = r.id; mainModified = r.modifiedTime;
  }
  setStatus('ready'); emit('lib');
  mirrorToDrive().catch(() => {});
}

export function startDemo(data) {
  demo = true; state.lib = migrate(data); setStatus('ready'); emit('lib');
}

function migrate(d) {
  const b = blank();
  const lib = { ...b, ...(d || {}) };
  lib.settings = { ...b.settings, ...(lib.settings || {}) };
  for (const k of ['books', 'quotes', 'manhwa', 'hearts', 'looseLog', 'sets', 'subs']) if (!Array.isArray(lib[k])) lib[k] = [];
  for (const k of ['authors', 'series', 'crowning']) if (!lib[k] || typeof lib[k] !== 'object') lib[k] = {};
  return lib;
}

// every change goes through here: the screen updates at once, the save follows
export function commit() {
  emit('lib');
  if (demo || wiping) return;
  dirty = true; setStatus('pending');
  clearTimeout(saveTimer); saveTimer = setTimeout(save, 1200);
}
async function save() {
  if (wiping) return;
  if (saving) { saveTimer = setTimeout(save, 800); return; }
  saving = true; dirty = false; setStatus('saving');
  try {
    // has another device saved since this one loaded? (a quick check, every save)
    const meta = await (await api(`${API}/files/${mainId}?fields=modifiedTime`)).json();
    const clash = meta.modifiedTime !== mainModified;
    // keep the version that's in Drive now before replacing it: on the first save after opening the app,
    // then at most every 10 minutes (and always when another device saved in between)
    let prev = null;
    if (clash || !lastBackup || Date.now() - lastBackup >= BACKUP_EVERY) {
      prev = await (await download(mainId)).text();
      await upload(`version-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, prev, 'application/json');
      lastBackup = Date.now();
    }
    if (clash) {
      // another device saved since this one loaded: ask which to keep. Both are kept in Earlier versions either way.
      const pick = askConflict ? await askConflict() : 'mine';
      if (pick === 'theirs') {
        await upload(`version-${new Date().toISOString().replace(/[:.]/g, '-')}-here.json`, JSON.stringify(state.lib), 'application/json');
        state.lib = migrate(JSON.parse(prev)); mainModified = meta.modifiedTime; dirty = false;
        emit('lib'); setStatus('saved');
        return;
      }
    }
    const r = await upload(MAIN, JSON.stringify(state.lib), 'application/json', mainId);
    mainModified = r.modifiedTime;
    if (prev !== null) pruneVersions().catch(() => {});
    if (Date.now() - lastMirror > 5 * 60e3) mirrorToDrive().catch(() => {});
    setStatus(dirty ? 'pending' : 'saved');
  } catch (e) {
    dirty = true;
    if (state.status !== 'expired') {   // when the pass has run out, the save happens after the reconnect tap
      setStatus('error');
      clearTimeout(saveTimer); saveTimer = setTimeout(save, 15000);   // keeps trying
    }
  } finally { saving = false; }
}
async function pruneVersions() {
  const v = await list(`name contains 'version-'`);
  // keep the newest ones, plus the first version of each day for the last month
  const keep = new Set(v.slice(0, KEEP_VERSIONS).map((f) => f.id));
  const seenDay = new Set();
  for (const f of v) { const d = f.modifiedTime.slice(0, 10); if (!seenDay.has(d)) { seenDay.add(d); if (seenDay.size <= 31) keep.add(f.id); } }
  for (const f of v) if (!keep.has(f.id)) await remove(f.id);
}
export const hasUnsaved = () => dirty || saving;
// what to do when another device saved first: set by the app, answers 'mine' or 'theirs'
let askConflict = null;
export function onConflict(fn) { askConflict = fn; }
// coming back to the app: if another device has saved since, bring its version in (only when nothing here is waiting
// to be saved, the sign-in pass is still good, and canSwap() says no form is open)
export async function checkForNewer(canSwap = () => true) {
  if (demo || wiping || !mainId || dirty || saving || !token || Date.now() >= tokenExp) return false;
  const meta = await (await api(`${API}/files/${mainId}?fields=modifiedTime`)).json();
  if (!meta.modifiedTime || meta.modifiedTime === mainModified) return false;
  const data = await (await download(mainId)).json();
  if (dirty || saving || !canSwap()) return false;
  state.lib = migrate(data); mainModified = meta.modifiedTime;
  emit('lib');
  return true;
}

// ---------------------------------------------------------------- versions
export async function listVersions() {
  if (demo) return [];
  return list(`name contains 'version-'`);
}
export async function restoreVersion(id) {
  const data = await (await download(id)).json();
  state.lib = migrate(data); commit();
}

// ---------------------------------------------------------------- covers
// A photo is shrunk on the device and kept in the same hidden Drive folder.
export async function saveCover(file) {
  const blob = await shrink(file, 700);
  if (demo) return { blob: URL.createObjectURL(blob) };
  const r = await upload(`cover-${uid()}.jpg`, blob, 'image/jpeg');
  return { driveId: r.id };
}
export async function deleteCover(c) { if (!demo && c?.driveId) { try { await remove(c.driveId); } catch {} } }
export async function coverURL(c) {
  if (!c) return '';
  if (c.blob) return c.blob;
  if (c.url) return c.url;
  if (!c.driveId || demo) return '';
  if (coverCache.has(c.driveId)) return coverCache.get(c.driveId);
  const p = download(c.driveId).then((r) => r.blob()).then((b) => URL.createObjectURL(b));
  p.catch(() => coverCache.delete(c.driveId));   // a failed fetch (say, an expired pass) is tried again next time, not remembered as broken
  coverCache.set(c.driveId, p);
  return p;
}
function shrink(file, max) {
  return new Promise((res, rej) => {
    if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name || '')) return rej(new Error('That\'s an iPhone HEIC photo, which this browser can\'t open. Save it as a JPG or PNG first (or upload it from your phone), then try again.'));
    if (!/^image\//.test(file.type)) return rej(new Error('That file isn\'t a picture. Try a JPG, PNG or WebP.'));
    const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob((b) => (b ? res(b) : rej(new Error('Could not read that picture.'))), 'image/jpeg', 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('This browser couldn\'t open that picture. Try saving it as a JPG or PNG first.')); };
    img.src = u;
  });
}

// ---------------------------------------------------------------- delete everything
export async function wipeAll() {
  if (demo) { state.lib = blank(); emit('lib'); return; }
  // stop saving first, and wait for a save that's already on its way, so nothing is written back afterwards
  wiping = true; clearTimeout(saveTimer); dirty = false;
  while (saving) await new Promise((r) => setTimeout(r, 200));
  try {
    const all = await list(`'appDataFolder' in parents`);
    for (const f of all) await remove(f.id);
  } catch (e) { wiping = false; throw e; }   // it didn't finish: saving works again, and you can retry
  // the copy you can see in My Drive › Grimoire goes too (the app can only touch files it made)
  try {
    for (const folder of await driveFind(`name = '${MIRROR_FOLDER}' and mimeType = 'application/vnd.google-apps.folder' and 'root' in parents`)) {
      // only the library copy is deleted; the (then empty) folder is left, because deleting a
      // folder in Drive would also delete anything you had put in it yourself
      for (const f of await driveFind(`name = '${MIRROR_FILE}' and '${folder.id}' in parents`)) await remove(f.id);
    }
  } catch { /* the app was never allowed to make the visible copy */ }
  signOut();
}

// ---------------------------------------------------------------- moving to another account
// One file with everything: the library plus every cover photo (as picture data), so it can be
// brought into a different Google account. Nothing in it is ever run as code: on the way in it is
// only read as JSON, and each picture is checked to really be a JPG, PNG or WebP before it's kept.
const PIC = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
function eachCover(o, fn, seen = new Set()) {
  if (!o || typeof o !== 'object' || seen.has(o)) return;
  seen.add(o);
  if (typeof o.driveId === 'string' && o.driveId) fn(o);
  for (const v of Object.values(o)) eachCover(v, fn, seen);
}
const asData = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
export async function exportAll(onStep) {
  const ids = new Set();
  eachCover(state.lib, (c) => ids.add(c.driveId));
  const covers = {}; let n = 0, missed = 0;
  for (const id of ids) {
    onStep?.(++n, ids.size);
    if (demo) { missed++; continue; }
    try { const b = await (await download(id)).blob(); const d = await asData(b); if (PIC.test(d.replace(/^data:image\/jpg;/, 'data:image/jpeg;'))) covers[id] = d.replace(/^data:image\/jpg;/, 'data:image/jpeg;'); else missed++; }
    catch { missed++; }
  }
  return { file: { grimoireExport: 1, exported: new Date().toISOString(), lib: state.lib, covers }, count: Object.keys(covers).length, missed };
}
function picBlob(d) {
  const m = PIC.exec(String(d || ''));
  if (!m) return null;
  let bin; try { bin = atob(m[2]); } catch { return null; }
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const jpg = u[0] === 0xFF && u[1] === 0xD8 && u[2] === 0xFF;
  const png = u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4E && u[3] === 0x47;
  const webp = u[0] === 0x52 && u[1] === 0x49 && u[2] === 0x46 && u[3] === 0x46 && u[8] === 0x57 && u[9] === 0x45 && u[10] === 0x42 && u[11] === 0x50;
  if (!(jpg || png || webp)) return null;
  return new Blob([u], { type: jpg ? 'image/jpeg' : png ? 'image/png' : 'image/webp' });
}
// reads a file made by exportAll (or a plain "Download a copy" file) and checks its shape, without changing anything
export function readExport(text) {
  let d; try { d = JSON.parse(text); } catch { throw new Error('That file isn\'t a Grimoire library file.'); }
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('That file isn\'t a Grimoire library file.');
  const libPart = d.grimoireExport ? d.lib : d;
  const covers = d.grimoireExport && d.covers && typeof d.covers === 'object' && !Array.isArray(d.covers) ? d.covers : {};
  if (!libPart || typeof libPart !== 'object' || Array.isArray(libPart) || !Array.isArray(libPart.books)) throw new Error('That file doesn\'t have a library in it.');
  const n = (k) => (Array.isArray(libPart[k]) ? libPart[k].length : 0);
  return { lib: libPart, covers, books: n('books'), quotes: n('quotes'), manhwa: n('manhwa'), authors: libPart.authors && typeof libPart.authors === 'object' ? Object.keys(libPart.authors).length : 0, pics: Object.keys(covers).length };
}
// replaces the library with the one read by readExport. The library that was here is kept in Earlier versions first.
export async function importAll(r, onStep) {
  const data = JSON.parse(JSON.stringify(r.lib));   // a fresh copy, so nothing outside is shared
  const found = new Map();
  eachCover(data, (c) => { if (!found.has(c.driveId)) found.set(c.driveId, []); found.get(c.driveId).push(c); });
  if (!demo) {
    clearTimeout(saveTimer);
    while (saving) await new Promise((res) => setTimeout(res, 200));
    try { await upload(`version-${new Date().toISOString().replace(/[:.]/g, '-')}-before-import.json`, JSON.stringify(state.lib), 'application/json'); } catch {}
  }
  let n = 0, kept = 0;
  for (const [oldId, refs] of found) {
    onStep?.(++n, found.size);
    const b = picBlob(r.covers[oldId]);
    let fresh = null;
    if (b) {
      if (demo) fresh = { url: r.covers[oldId] };
      else { try { fresh = { driveId: (await upload(`cover-${uid()}.${b.type === 'image/png' ? 'png' : b.type === 'image/webp' ? 'webp' : 'jpg'}`, b, b.type)).id }; } catch {} }
    }
    for (const c of refs) { delete c.driveId; if (fresh) { Object.assign(c, fresh); } }
    if (fresh) kept++;
  }
  // a cover whose picture didn't come along is left empty rather than pointing at the old account
  state.lib = migrate(data); commit();
  return { pics: kept, lost: found.size - kept };
}

// ---------------------------------------------------------------- shortcuts
export const lib = () => state.lib;
export const book = (id) => state.lib.books.find((b) => b.id === id);
export const today = todayISO;

// ---------------------------------------------------------------- a copy you can see in your Drive
// The real library lives in the hidden app folder. A copy is also kept in "My Drive › Grimoire"
// (at most every 5 minutes), so it can be opened, downloaded or checked from Drive itself.
const MIRROR_FOLDER = 'Grimoire', MIRROR_FILE = 'Grimoire library.json';
async function driveFind(q) {
  const p = new URLSearchParams({ spaces: 'drive', q: q + ' and trashed = false', fields: 'files(id,webViewLink)', pageSize: '5' });
  return (await (await api(`${API}/files?${p}`)).json()).files || [];
}
export async function mirrorToDrive(force = false) {
  if (demo || wiping || !token || (!canMirror && !force)) return null;
  try {
    let folder = (await driveFind(`name = '${MIRROR_FOLDER}' and mimeType = 'application/vnd.google-apps.folder' and 'root' in parents`))[0];
    if (!folder) folder = await (await api(`${API}/files?fields=id,webViewLink`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: MIRROR_FOLDER, mimeType: 'application/vnd.google-apps.folder' }) })).json();
    const file = (await driveFind(`name = '${MIRROR_FILE}' and '${folder.id}' in parents`))[0];
    const meta = file ? {} : { name: MIRROR_FILE, parents: [folder.id] };
    const fd = new FormData();
    fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
    fd.append('file', new Blob([JSON.stringify(state.lib, null, 1)], { type: 'application/json' }));
    const url = file ? `${UP}/files/${file.id}?uploadType=multipart&fields=id,webViewLink` : `${UP}/files?uploadType=multipart&fields=id,webViewLink`;
    await api(url, { method: file ? 'PATCH' : 'POST', body: fd });
    lastMirror = Date.now(); canMirror = true;
    return folder.webViewLink || 'https://drive.google.com/drive/my-drive';
  } catch (e) { canMirror = false; throw e; }
}
export const mirrorInfo = () => ({ ok: canMirror && !!lastMirror, last: lastMirror });
// ask Google again, this time including the "files this app makes" permission
export async function allowMirror() { await requestToken('consent'); return mirrorToDrive(true); }
// how full the Drive is
export async function driveStorage() {
  if (demo || !token) return null;
  return (await (await api(`${API}/about?fields=storageQuota`)).json()).storageQuota || null;
}
