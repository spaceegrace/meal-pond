/* =========================================================
   Meal Pond cloud sync with your own Google Drive
   - Signs in with Google (Google Identity Services token client) and asks
     only for the "drive.appdata" scope: a hidden app folder in your Drive
     that this app can see and nothing else can.
   - Saves one file there (meal-pond-data.json).
   - Syncs when the app opens, a few seconds after a change, when you come
     back to the app, when you leave it, and every 5 minutes while it's open.
   - Merges with the copy from your other devices item by item, so meals,
     plans and exercise logged on two devices all survive and deletions stick.
   - Optional passphrase: the file is encrypted (AES-GCM) before upload.
   - Shared plan (optional): two Google accounts plan meals together through
     one file in the starter's Drive ("Meal Pond shared plan.json"). Only the
     plan is shared (meal library, planned meals, saved weekly plans and
     groceries); what each person ate, portions, exercise and settings stay
     personal. Uses the "drive.file" scope, which only reaches files this app
     created or that you picked for it in Google's file picker.
   Loaded after meals.js, which provides window.MealPond.
   ========================================================= */
(function () {
  'use strict';

  const CLOUD_FILE = 'meal-pond-data.json';
  const APP_TAG = 'meal-pond';
  const CLOUD_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  const FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const SHARED_TAG = 'meal-pond-shared';
  const SHARED_NAME = 'Meal Pond shared plan.json';
  const SHARED_BASE = 'MealPond_sharedBase';   // the shared plan as of the last sync (for merging)
  const SYNC_KEYS = ['MealPond_V1'];
  // Named for Meal Pond, so they can't clash with other apps on the same site.
  const CLOUD_LOCAL = 'MealPond_cloudSync';    // this device's sync settings (never uploaded)
  const CLOUD_BASE = 'MealPond_cloudBase';     // the data as of the last sync (for merging)
  const DRIVE = 'https://www.googleapis.com/drive/v3';
  const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

  const $ = s => document.querySelector(s);
  const app = window.MealPond;
  const toast = msg => app.toast(msg);

  /* ---------- This device's sync settings ---------- */

  function cloudLocal() {
    try { return JSON.parse(localStorage.getItem(CLOUD_LOCAL)) || {}; } catch (e) { return {}; }
  }
  function setCloudLocal(patch) {
    const next = Object.assign(cloudLocal(), patch);
    Object.keys(next).forEach(k => { if (next[k] === undefined) delete next[k]; });
    localStorage.setItem(CLOUD_LOCAL, JSON.stringify(next));
    return next;
  }
  function cloudClientId() {
    const fromConfig = window.CLOUD_CONFIG && window.CLOUD_CONFIG.googleClientId;
    return (fromConfig || cloudLocal().clientId || '').trim();
  }
  function tokenValid() {
    const c = cloudLocal();
    // If the client ID ever changes, a sign-in made with the old one no longer counts.
    return !!(c.token && c.tokenExpires && Date.now() < c.tokenExpires - 60 * 1000 &&
      (!c.tokenClient || c.tokenClient === cloudClientId()));
  }

  /* ---------- Three-way merge ----------
     base = the data as of the last sync on this device, local = this device now,
     remote = the copy in Drive now. Whatever changed on one side wins; when both
     changed the same thing, lists of items with ids and plain objects are merged
     item by item, and anything else keeps this device's version. An item missing
     on one side and unchanged on the other was deleted, and stays deleted. */

  const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const isPlainObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const isIdList = x => Array.isArray(x) && x.every(i => isPlainObject(i) && i.id != null);

  function merge3(base, local, remote) {
    if (sameJSON(local, remote)) return local;
    if (sameJSON(local, base)) return remote;
    if (sameJSON(remote, base)) return local;
    if (local === undefined) return remote;   // deleted here but changed there: keep the change
    if (remote === undefined) return local;

    if (isIdList(local) && isIdList(remote)) {
      const index = list => new Map((isIdList(list) ? list : []).map(i => [String(i.id), i]));
      const b = index(base), l = index(local), r = index(remote);
      const ids = [...l.keys(), ...[...r.keys()].filter(id => !l.has(id))];
      const out = [];
      ids.forEach(id => {
        const merged = merge3(b.get(id), l.get(id), r.get(id));
        if (merged !== undefined) out.push(merged);
      });
      return out;
    }

    if (isPlainObject(local) && isPlainObject(remote)) {
      const b = isPlainObject(base) ? base : {};
      const out = {};
      new Set([...Object.keys(local), ...Object.keys(remote)]).forEach(k => {
        const merged = merge3(b[k], local[k], remote[k]);
        if (merged !== undefined) out[k] = merged;
      });
      return out;
    }

    return local;
  }

  /* ---------- Reading and writing this device's data ---------- */

  function readLocalData() {
    const out = {};
    SYNC_KEYS.forEach(k => {
      const raw = localStorage.getItem(k);
      if (raw == null) return;
      try { out[k] = JSON.parse(raw); } catch (e) { /* skip unreadable */ }
    });
    return out;
  }
  function readBase() {
    try { return JSON.parse(localStorage.getItem(CLOUD_BASE)); } catch (e) { return null; }
  }
  function writeLocalData(data) {
    SYNC_KEYS.forEach(k => { if (data[k] !== undefined) localStorage.setItem(k, JSON.stringify(data[k])); });
    app.reload();
  }
  const hasAnyData = d => app.hasOwnData(d.MealPond_V1);

  /* ---------- Optional passphrase encryption (Web Crypto) ---------- */

  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  async function deriveKey(passphrase, salt) {
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' },
      material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encryptData(data, passphrase) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passphrase, salt);
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(data)));
    return { salt: b64(salt), iv: b64(iv), cipher: b64(cipher) };
  }
  async function decryptData(payload, passphrase) {
    const key = await deriveKey(passphrase, unb64(payload.salt));
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(payload.iv) }, key, unb64(payload.cipher));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  /* ---------- Google sign-in ---------- */

  let gisLoading = null;
  function loadGis() {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
    if (gisLoading) return gisLoading;
    gisLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { gisLoading = null; reject(new Error('Could not reach Google. Check your connection.')); };
      document.head.append(s);
    });
    return gisLoading;
  }

  // Opens Google's sign-in popup (must be called from a tap or click).
  async function connectGoogle() {
    const clientId = cloudClientId();
    if (!clientId) throw new Error('Add your Google client ID first.');
    await loadGis();
    return new Promise((resolve, reject) => {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: CLOUD_SCOPE + ' ' + FILE_SCOPE,
        callback: resp => {
          if (!resp || resp.error || !resp.access_token) { reject(new Error(resp && resp.error_description || resp && resp.error || 'Sign-in was cancelled.')); return; }
          if (window.google.accounts.oauth2.hasGrantedAllScopes && !window.google.accounts.oauth2.hasGrantedAllScopes(resp, CLOUD_SCOPE)) {
            reject(new Error('Please allow access to the app\'s Drive folder to sync.'));
            return;
          }
          const fileScope = !window.google.accounts.oauth2.hasGrantedAllScopes || window.google.accounts.oauth2.hasGrantedAllScopes(resp, FILE_SCOPE);
          setCloudLocal({ enabled: true, token: resp.access_token, tokenExpires: Date.now() + (Number(resp.expires_in) || 3600) * 1000, tokenClient: clientId, fileScope });
          resolve();
        },
        error_callback: err => reject(new Error(err && err.type === 'popup_closed' ? 'Sign-in was cancelled.' : 'Google sign-in did not open (allow pop-ups for this site).'))
      });
      // Ask for consent the first time; afterwards Google can skip the screen.
      client.requestAccessToken({ prompt: cloudLocal().everConnected ? '' : 'consent' });
    });
  }

  /* ---------- Drive API ---------- */

  async function driveFetch(url, opts = {}) {
    const res = await fetch(url, Object.assign({}, opts, {
      headers: Object.assign({ Authorization: `Bearer ${cloudLocal().token}` }, opts.headers || {})
    }));
    if (res.status === 401) {
      setCloudLocal({ token: undefined, tokenExpires: undefined });
      const e = new Error('Your Google sign-in expired. Tap Sync to reconnect.');
      e.needsAuth = true;
      throw e;
    }
    if (!res.ok) { const e = new Error(`Google Drive error ${res.status}`); e.status = res.status; throw e; }
    return res;
  }
  async function findCloudFile() {
    const q = encodeURIComponent(`name='${CLOUD_FILE}' and trashed=false`);
    const res = await driveFetch(`${DRIVE}/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc`);
    const files = (await res.json()).files || [];
    return files[0] || null;
  }
  async function downloadCloudFile(id) {
    const res = await driveFetch(`${DRIVE}/files/${id}?alt=media`);
    return res.json();
  }
  async function uploadCloudFile(id, payload) {
    const body = JSON.stringify(payload);
    if (id) {
      await driveFetch(`${DRIVE_UPLOAD}/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
      return id;
    }
    const boundary = 'turtle' + Math.random().toString(36).slice(2);
    const multipart =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      JSON.stringify({ name: CLOUD_FILE, parents: ['appDataFolder'], mimeType: 'application/json' }) +
      `\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
    const res = await driveFetch(`${DRIVE_UPLOAD}/files?uploadType=multipart&fields=id`, {
      method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: multipart
    });
    return (await res.json()).id;
  }
  async function fetchAccount() {
    try {
      const res = await driveFetch(`${DRIVE}/about?fields=user(emailAddress,displayName)`);
      const u = (await res.json()).user || {};
      setCloudLocal({ account: u.emailAddress || u.displayName || '' });
    } catch (e) { /* the account name is only for display */ }
  }

  /* ---------- Sync ---------- */

  let syncing = null;
  let syncAgain = false;
  let applyingSync = false;
  let syncTimer = null;

  function setSyncStatus(text, kind) {
    setCloudLocal({ lastStatus: text, lastStatusKind: kind || '' });
    renderCloudStatus();
  }

  // interactive: true when started by a tap (may open Google's sign-in popup).
  async function syncNow(interactive) {
    if (!cloudLocal().enabled) return;
    if (syncing) { syncAgain = true; return syncing; }
    syncing = (async () => {
      try {
        if (!tokenValid()) {
          if (!interactive) { setSyncStatus('Tap Sync to reconnect to Google Drive', 'warn'); return; }
          await connectGoogle();
          setCloudLocal({ everConnected: true });
          if (!cloudLocal().account) await fetchAccount();
        }
        setSyncStatus('Syncing...', 'busy');
        // The shared plan first (its changes then reach your other devices through your private copy).
        if (cloudLocal().shared) {
          try { await syncShared(interactive); setShareStatus('', ''); }
          catch (e) { console.warn('Shared plan sync:', e); setShareStatus(e.message || 'Shared plan sync failed. It will try again.', 'warn'); }
        }
        await syncPrivate(interactive);
        setCloudLocal({ lastSync: new Date().toISOString(), dirty: undefined, decryptWith: undefined });
        setSyncStatus('Synced', 'ok');
      } catch (e) {
        console.warn('Cloud sync:', e);
        setSyncStatus(e.message || 'Sync failed. It will try again.', 'warn');
      } finally {
        syncing = null;
        renderCloudStatus();
        if (syncAgain) { syncAgain = false; scheduleSync(1000); }
      }
    })();
    return syncing;
  }

  // Your own copy in the hidden app folder (all your data, for your own devices).
  async function syncPrivate(interactive) {
    const c = cloudLocal();
    const file = await findCloudFile();
    const localAtStart = readLocalData();
    let remote = null;
    let remoteEncrypted = false;
    if (file) {
      const payload = await downloadCloudFile(file.id);
      if (!payload || payload.app !== APP_TAG) throw new Error('The file in Drive isn\'t from Meal Pond.');
      remoteEncrypted = !!payload.encrypted;
      if (payload.encrypted) {
        const pass = c.passphrase || c.decryptWith;
        if (!pass) { setCloudLocal({ needsPassphrase: true }); throw new Error('Your Drive copy is locked. Enter your passphrase below.'); }
        try { remote = await decryptData(payload, pass); }
        catch (e) {
          // Forget the wrong one so the passphrase box shows again.
          setCloudLocal({ needsPassphrase: true, passphrase: undefined, decryptWith: undefined });
          throw new Error('That passphrase doesn\'t unlock your Drive copy. Try again below.');
        }
      } else remote = payload.data || {};
    }
    setCloudLocal({ needsPassphrase: undefined });

    let base = readBase();
    if (!base && remote) {
      // First sync on this device while Drive already has data.
      if (!hasAnyData(localAtStart)) {
        base = localAtStart;   // nothing of its own here yet (just the starter meals): take the Drive copy
      } else if (interactive && !confirm(
        'Your Google Drive already has Meal Pond data.\n\nOK: combine it with what\'s on this device.\nCancel: replace this device\'s data with the Drive copy.')) {
        base = localAtStart;   // treats this device as unchanged, so the Drive copy wins
      }
    }
    base = base || {};
    let merged = remote ? merge3(base, localAtStart, remote) : localAtStart;
    // Keep anything changed on this device while we were talking to Drive.
    const localNow = readLocalData();
    if (!sameJSON(localNow, localAtStart)) merged = merge3(localAtStart, localNow, merged);

    if (!sameJSON(merged, localNow)) {
      applyingSync = true;
      try { writeLocalData(merged); } finally { applyingSync = false; }
    }
    if (!remote || !sameJSON(merged, remote) || !!c.passphrase !== remoteEncrypted) {
      const payload = { app: APP_TAG, syncVersion: 1, savedAt: new Date().toISOString(), device: deviceName() };
      if (c.passphrase) Object.assign(payload, { encrypted: true }, await encryptData(merged, c.passphrase));
      else payload.data = merged;
      await uploadCloudFile(file && file.id, payload);
    }
    localStorage.setItem(CLOUD_BASE, JSON.stringify(merged));
  }

  /* ---------- Shared plan ---------- */

  const readState = () => { try { return JSON.parse(localStorage.getItem('MealPond_V1')); } catch (e) { return null; } };
  const readSharedBase = () => { try { return JSON.parse(localStorage.getItem(SHARED_BASE)); } catch (e) { return null; } };
  function writeState(s) {
    applyingSync = true;
    try { localStorage.setItem('MealPond_V1', JSON.stringify(s)); app.reload(); } finally { applyingSync = false; }
  }
  async function needFileAccess(interactive) {
    if (cloudLocal().fileScope) return;
    if (!interactive) throw new Error('Tap Sync to let Meal Pond open the shared plan.');
    await connectGoogle();
    if (!cloudLocal().fileScope) throw new Error('Please allow Meal Pond to use the shared plan file when Google asks.');
  }
  function sharedPayload(part) {
    return { app: SHARED_TAG, syncVersion: 1, savedAt: new Date().toISOString(), by: cloudLocal().account || '', data: part };
  }

  async function syncShared(interactive) {
    const sh = cloudLocal().shared;
    await needFileAccess(interactive);
    let payload;
    try { payload = await downloadCloudFile(sh.fileId); }
    catch (e) {
      if (e.status === 404 || e.status === 403) throw new Error('Meal Pond can\'t open the shared plan any more (it was deleted, or you were removed). Leave it below, then start or join one again.');
      throw e;
    }
    if (!payload || payload.app !== SHARED_TAG) throw new Error('That file isn\'t a Meal Pond shared plan.');
    const remote = payload.data || {};
    const localAtStart = app.sharedPart(readState());
    let base = readSharedBase();
    if (!base) {
      // First sync with this shared plan on this device.
      if (!app.hasOwnShared(localAtStart)) base = localAtStart;   // nothing of your own yet: take the shared plan
      else if (interactive && !confirm('This shared plan already has meals in it.\n\nOK: add this device\'s meals and plans to it.\nCancel: replace this device\'s meals and plans with the shared ones.')) base = localAtStart;
      else base = {};
    }
    let merged = merge3(base, localAtStart, remote);
    const localNow = app.sharedPart(readState());
    if (!sameJSON(localNow, localAtStart)) merged = merge3(localAtStart, localNow, merged);
    if (!sameJSON(merged, localNow)) writeState(app.applyShared(readState(), merged));
    if (!sameJSON(merged, remote)) {
      await driveFetch(`${DRIVE_UPLOAD}/files/${sh.fileId}?uploadType=media`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sharedPayload(merged))
      });
    }
    localStorage.setItem(SHARED_BASE, JSON.stringify(merged));
  }

  async function startShared() {
    await needFileAccess(true);
    const part = app.sharedPart(readState());
    const boundary = 'turtle' + Math.random().toString(36).slice(2);
    const multipart =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      JSON.stringify({ name: SHARED_NAME, mimeType: 'application/json', description: 'Meal Pond: a meal plan shared between two people. Open the Meal Pond app to use it.' }) +
      `\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(sharedPayload(part))}\r\n--${boundary}--`;
    const res = await driveFetch(`${DRIVE_UPLOAD}/files?uploadType=multipart&fields=id`, {
      method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: multipart
    });
    const fileId = (await res.json()).id;
    localStorage.setItem(SHARED_BASE, JSON.stringify(part));
    setCloudLocal({ shared: { fileId, role: 'owner', owner: cloudLocal().account || '', members: [] } });
    await refreshMembers();
  }

  async function invite(email) {
    const sh = cloudLocal().shared;
    await needFileAccess(true);
    const msg = 'I\'m sharing our Meal Pond meal plan with you. Open Meal Pond (https://spaceegrace.github.io/meal-pond/), go to Settings → Shared plan → Join a shared plan, and pick this file.';
    await driveFetch(`${DRIVE}/files/${sh.fileId}/permissions?sendNotificationEmail=true&emailMessage=${encodeURIComponent(msg)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'user', role: 'writer', emailAddress: email })
    });
    await refreshMembers();
  }

  async function refreshMembers() {
    const sh = cloudLocal().shared; if (!sh) return;
    try {
      const res = await driveFetch(`${DRIVE}/files/${sh.fileId}/permissions?fields=permissions(emailAddress,displayName,role)`);
      const people = ((await res.json()).permissions || []).map(p => p.emailAddress || p.displayName).filter(Boolean);
      setCloudLocal({ shared: Object.assign({}, cloudLocal().shared, { members: people }) });
    } catch (e) { /* only for display; members can't always list sharing */ }
    renderCloudStatus();
  }

  // Google's file picker: the way to give Meal Pond access to a file someone shared with you.
  let pickerLoading = null;
  function loadPicker() {
    if (window.google && window.google.picker) return Promise.resolve();
    if (pickerLoading) return pickerLoading;
    pickerLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://apis.google.com/js/api.js';
      s.onload = () => window.gapi.load('picker', { callback: resolve, onerror: () => { pickerLoading = null; reject(new Error('Google\'s file picker didn\'t load.')); } });
      s.onerror = () => { pickerLoading = null; reject(new Error('Could not reach Google. Check your connection.')); };
      document.head.append(s);
    });
    return pickerLoading;
  }
  const pickerKey = () => ((window.CLOUD_CONFIG && window.CLOUD_CONFIG.googleApiKey) || cloudLocal().apiKey || '').trim();
  async function pickSharedFile() {
    if (!pickerKey()) throw new Error('Joining needs the Google Picker key first (see 🔑 below).');
    await loadPicker();
    const g = window.google.picker;
    return new Promise((resolve, reject) => {
      const view = new g.DocsView(g.ViewId.DOCS).setMimeTypes('application/json').setOwnedByMe(false);
      if (view.setQuery) view.setQuery('Meal Pond shared plan');
      new g.PickerBuilder()
        .setAppId(cloudClientId().split('-')[0])   // the Google Cloud project number
        .setOAuthToken(cloudLocal().token)
        .setDeveloperKey(pickerKey())
        .addView(view)
        .setTitle('Pick "Meal Pond shared plan"')
        .setCallback(data => {
          const action = data[g.Response.ACTION];
          if (action === g.Action.PICKED) resolve(data[g.Response.DOCUMENTS][0][g.Document.ID]);
          else if (action === g.Action.CANCEL) reject(new Error('No file picked.'));
        })
        .build()
        .setVisible(true);
    });
  }

  async function joinShared() {
    if (!tokenValid()) await connectGoogle();
    await needFileAccess(true);
    const fileId = await pickSharedFile();
    const meta = await (await driveFetch(`${DRIVE}/files/${fileId}?fields=name,owners(emailAddress,displayName)`)).json();
    const owner = (meta.owners && meta.owners[0]) || {};
    localStorage.removeItem(SHARED_BASE);
    setCloudLocal({ shared: { fileId, role: 'member', owner: owner.emailAddress || owner.displayName || '', members: [] } });
    await syncNow(true);
    if (cloudLocal().shareStatusKind === 'warn') { leaveShared(); throw new Error(cloudLocal().lastShareMsg || 'That file couldn\'t be joined.'); }
    await refreshMembers();
  }

  function leaveShared() {
    localStorage.removeItem(SHARED_BASE);
    setCloudLocal({ shared: undefined, shareStatus: undefined, shareStatusKind: undefined });
    renderCloudStatus();
  }

  function setShareStatus(text, kind) {
    setCloudLocal({ shareStatus: text || undefined, shareStatusKind: kind || undefined, lastShareMsg: text || undefined });
    renderCloudStatus();
  }

  function deviceName() {
    const ua = navigator.userAgent;
    return /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Browser';
  }

  function scheduleSync(delay = 4000) {
    if (!cloudLocal().enabled || !tokenValid()) { renderCloudStatus(); return; }
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => syncNow(false), delay);
  }

  function onLocalChange() {
    if (applyingSync || !cloudLocal().enabled) return;
    setCloudLocal({ dirty: true });
    scheduleSync();
    renderCloudStatus();
  }

  /* ---------- Settings card + header pill ---------- */

  function timeAgo(iso) {
    const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 45) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} hr ago`;
    return new Date(iso).toLocaleDateString();
  }

  function renderCloudStatus() {
    const c = cloudLocal();
    const pill = $('#cloudPill');
    pill.hidden = !c.enabled;
    const needsTap = c.enabled && !tokenValid();
    const issue = c.lastStatusKind === 'warn' || c.shareStatusKind === 'warn';
    pill.classList.toggle('warn', needsTap || issue);
    pill.textContent = !c.enabled ? '' : needsTap ? '☁️ Tap to sync'
      : syncing ? '☁️ Syncing...' : issue ? '☁️ Sync issue' : c.shared ? '☁️👫 Synced' : '☁️ Synced';
    pill.title = c.lastSync ? `Last synced ${timeAgo(c.lastSync)}` : 'Not synced yet';

    const hasId = !!cloudClientId();
    $('#cloudSetup').hidden = !!(window.CLOUD_CONFIG && window.CLOUD_CONFIG.googleClientId);
    $('#cloudClientId').value = c.clientId || '';
    $('#cloudSignIn').hidden = !!c.enabled;
    $('#cloudSignIn').disabled = !hasId;
    $('#cloudConnected').hidden = !c.enabled;
    $('#cloudAccount').textContent = c.account ? `Connected to ${c.account}` : 'Connected to Google Drive';
    $('#cloudLast').textContent = c.enabled ? (c.lastSync ? `Last synced ${timeAgo(c.lastSync)}` : 'Not synced yet') : '';
    const status = $('#cloudStatus');
    status.textContent = c.lastStatus && c.lastStatus !== 'Synced' ? c.lastStatus : '';
    status.className = `muted small cloud-status ${c.lastStatusKind || ''}`;
    $('#cloudPassOn').hidden = !!c.passphrase;
    $('#cloudPassSet').hidden = !c.passphrase;
    $('#cloudPassHint').textContent = c.needsPassphrase
      ? 'Your Drive copy is locked with a passphrase. Enter the same one you used on your other device.'
      : 'Optional: lock your Drive copy with a passphrase. Use the same one on every device. If you forget it, the Drive copy can\'t be opened (your data on each device is still fine).';
    if (c.needsPassphrase) $('.cloud-pass').open = true;

    // Shared plan card
    const sh = c.shared;
    $('#shareNeedsSync').hidden = !!c.enabled;
    $('#shareStart').hidden = !c.enabled || !!sh;
    $('#shareOn').hidden = !sh;
    $('#shareInviteForm').hidden = !sh || sh.role !== 'owner';
    if (sh) {
      $('#shareWho').textContent = sh.role === 'owner' ? 'You started this shared plan.' : `Joined ${sh.owner ? sh.owner + '\'s' : 'a'} shared plan.`;
      const others = (sh.members || []).filter(m => m !== c.account);
      $('#shareMembers').textContent = others.length ? 'Shared with: ' + others.join(', ') : (sh.role === 'owner' ? 'Not shared with anyone yet. Invite them below.' : '');
    }
    $('#shareKeyBox').hidden = !!(window.CLOUD_CONFIG && window.CLOUD_CONFIG.googleApiKey);
    $('#shareKey').value = c.apiKey || '';
    const ss = $('#shareStatus');
    ss.textContent = c.shareStatus || '';
    ss.className = `muted small cloud-status ${c.shareStatusKind || ''}`;
  }

  function initCloud() {
    const c = cloudLocal();
    $('#cloudPill').addEventListener('click', () => { syncNow(true); renderCloudStatus(); });
    $('#cloudClientIdForm').addEventListener('submit', e => {
      e.preventDefault();
      const id = $('#cloudClientId').value.trim();
      if (id && !/\.apps\.googleusercontent\.com$/.test(id)) { $('#cloudStatus').textContent = 'That doesn\'t look like a client ID (it ends in .apps.googleusercontent.com).'; return; }
      setCloudLocal({ clientId: id || undefined });
      renderCloudStatus();
      toast(id ? 'Client ID saved 🐢' : 'Client ID removed');
    });
    $('#cloudSignIn').addEventListener('click', async () => {
      try {
        await connectGoogle();
        setCloudLocal({ everConnected: true, lastSync: undefined });
        await fetchAccount();
        await syncNow(true);
        toast('Cloud sync is on ☁️🐢');
      } catch (e) {
        setCloudLocal({ enabled: undefined });
        setSyncStatus(e.message, 'warn');
      }
    });
    $('#cloudSyncNow').addEventListener('click', () => syncNow(true));
    $('#cloudSignOut').addEventListener('click', () => {
      if (!confirm('Turn off cloud sync on this device? Your data stays on this device and in your Google Drive.')) return;
      const token = cloudLocal().token;
      if (token && window.google && window.google.accounts && window.google.accounts.oauth2) {
        try { window.google.accounts.oauth2.revoke(token, () => {}); } catch (e) { /* already signed out */ }
      }
      localStorage.removeItem(CLOUD_BASE);
      localStorage.removeItem(SHARED_BASE);
      setCloudLocal({ shared: undefined, shareStatus: undefined, shareStatusKind: undefined, fileScope: undefined });
      setCloudLocal({ enabled: undefined, token: undefined, tokenExpires: undefined, tokenClient: undefined, account: undefined, lastSync: undefined, lastStatus: undefined, lastStatusKind: undefined, dirty: undefined, everConnected: undefined });
      renderCloudStatus();
    });
    $('#cloudPassForm').addEventListener('submit', e => {
      e.preventDefault();
      const p1 = $('#cloudPass1').value, p2 = $('#cloudPass2').value;
      if (p1.length < 8) { $('#cloudStatus').textContent = 'Use at least 8 characters.'; return; }
      if (p1 !== p2) { $('#cloudStatus').textContent = 'The two passphrases don\'t match.'; return; }
      setCloudLocal({ passphrase: p1 });
      $('#cloudPass1').value = ''; $('#cloudPass2').value = '';
      renderCloudStatus();
      toast('Passphrase set 🔒');
      $('.cloud-pass').open = true;
      if (cloudLocal().enabled) syncNow(true);
    });
    $('#cloudPassRemove').addEventListener('click', () => {
      if (!confirm('Remove the passphrase? Your Drive copy will be saved without encryption from now on.')) return;
      // Keep the old one for this device's next download, so the Drive copy can be unlocked and re-saved.
      setCloudLocal({ decryptWith: cloudLocal().passphrase, passphrase: undefined });
      renderCloudStatus();
      if (cloudLocal().enabled) syncNow(true);
    });

    // Shared plan buttons.
    const busy = async (btn, fn) => {
      btn.disabled = true;
      try { await fn(); } catch (e) { setShareStatus(e.message, 'warn'); } finally { btn.disabled = false; renderCloudStatus(); }
    };
    $('#shareCreate').addEventListener('click', e => busy(e.currentTarget, async () => {
      if (!tokenValid()) await connectGoogle();
      await startShared();
      setShareStatus('', '');
      toast('👫 Shared plan started. Now invite them.');
      $('#shareEmail').focus();
    }));
    $('#shareJoin').addEventListener('click', e => busy(e.currentTarget, async () => {
      await joinShared();
      toast('👫 Joined the shared plan');
    }));
    $('#shareInviteForm').addEventListener('submit', e => {
      e.preventDefault();
      const email = $('#shareEmail').value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setShareStatus('That doesn\'t look like an email address.', 'warn'); return; }
      busy(e.submitter || $('#shareInviteForm button'), async () => {
        await invite(email);
        $('#shareEmail').value = '';
        setShareStatus(`Invited ${email}. Google emails them a link; then they tap Join a shared plan in their Meal Pond.`, '');
      });
    });
    $('#shareLeave').addEventListener('click', () => {
      const owner = cloudLocal().shared && cloudLocal().shared.role === 'owner';
      if (!confirm(owner
        ? 'Stop syncing this shared plan on this device? Your meals and plans stay here. The shared file stays in your Google Drive (delete it there to stop sharing for everyone).'
        : 'Leave the shared plan on this device? Your meals and plans stay here, and the shared plan carries on for the others.')) return;
      leaveShared();
      toast('Left the shared plan');
    });
    $('#shareKeyForm').addEventListener('submit', e => {
      e.preventDefault();
      setCloudLocal({ apiKey: $('#shareKey').value.trim() || undefined });
      renderCloudStatus();
      toast('🔑 Key saved');
    });

    // Changes on this device.
    document.addEventListener('meal:saved', onLocalChange);
    // Coming back to the app: pick up changes from other devices; leaving: push ours.
    document.addEventListener('visibilitychange', () => {
      if (!cloudLocal().enabled || !tokenValid()) { renderCloudStatus(); return; }
      if (document.hidden) { if (cloudLocal().dirty) syncNow(false); }
      else scheduleSync(500);
    });
    setInterval(() => { if (!document.hidden) scheduleSync(0); }, 5 * 60 * 1000);
    setInterval(renderCloudStatus, 60 * 1000);

    renderCloudStatus();
    if (c.enabled && tokenValid()) scheduleSync(800);
  }

  // Exposed for testing.
  window.MealPondCloud = { merge3, leaveShared };
  initCloud();
})();
