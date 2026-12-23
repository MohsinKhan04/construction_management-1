/* ================= Shared database: sign-in on the server, load from the database, push every change =================
   Used automatically when the app is served by server/server.js (it answers /api/health).
   Opened any other way (Claude preview, a plain file), the app keeps working on this browser only. */
const SYNC = { mode: 'checking', me: null, admin: false, ready: false, empty: false, base: {}, last: {}, ver: {}, usersVer: '', usersBase: {}, busy: false, timer: null, pullT: null, status: '', fails: 0, boot: null, curPw: '' };
/* the demo copy: the Claude artifact or a file opened without the company server — its data lives only in this browser */
const demoCopy = () => SYNC.mode === 'local';
/* Per-person screen state stays on this computer and is never shared with other users:
   who is signed in, the account and project picked, tabs, filters, searches, report dates, open drafts. */
const UI_KEYS = new Set(['role', 'ent', 'pf', 'uid', 'navG', 'sopEnt', 'sopQ', 'rb', 'billP', 'billFrom', 'atDate', 'lgFrom', 'lgTo', 'lgLed', 'vType', 'vQ', 'fileCat', 'fileQ', 'enqQ', 'enqF',
  'raSel', 'tplSel', 'tkTrade', 'stageSel', 'raOpen', 'cpf', 'chkSub', 'sbTo', 'taskView', 'taskMine', 'raciMode', 'repK', 'repFrom', 'repTo', 'repDate', 'repMonth', 'repWeek', 'recDate', 'mgFrom', 'mgTo', 'docQ', 'pwaHide', 'libOpen', 'actF', 'rmCat', 'supF', 'rlTab']);
const SHARED_EXCEPT = new Set(['physDate']); // looks like a filter but is data: the date of the physical stock count
const isUiKey = k => UI_KEYS.has(k) || (!SHARED_EXCEPT.has(k) && /(Tab2?|Q|Sel|Open|Mode|View|From|To|Date|Month|Week)$/.test(k));
const syncable = k => k !== 'users' && !isUiKey(k) && !ENT_KEYS.includes(k) && /^[A-Za-z][A-Za-z0-9_]{0,48}$/.test(k); // the old shared settings: each company now has its own (entcfg.js)
const cloneJ = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
async function api(path, body, method) {
  const r = await fetch('/api' + path, { method: method || (body !== undefined ? 'POST' : 'GET'), credentials: 'same-origin', cache: 'no-store', headers: body !== undefined ? { 'Content-Type': 'application/json', 'X-PM': '1' } : {}, body: body !== undefined ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch (x) { j = null; }
  if (!r.ok) { const er = new Error((j && j.error) || ('Server error ' + r.status)); er.status = r.status; er.empty = !!(j && j.empty); throw er; } return j;
}
/* ---------- detect the server ---------- */
/* A browser that has once used the company server remembers it. If the server cannot be reached later (no network on site,
   server restarting), it shows "No connection" — never the browser-only sign-in, which would open this phone's cached company data. */
const COMPANY_KEY = 'pm-company-server';
const companyDevice = () => { try { return localStorage.getItem(COMPANY_KEY) === '1'; } catch (x) { return false; } };
async function detectServer() {
  if (!/^https?:$/.test(location.protocol) || /claude|anthropic/.test(location.hostname)) { SYNC.mode = 'local'; return; }
  try { const c = new AbortController(); const t = setTimeout(() => c.abort(), 5000); const r = await fetch('/api/health', { signal: c.signal, cache: 'no-store' }); clearTimeout(t); const j = r.ok ? await r.json() : null; SYNC.mode = j && j.app === 'project-management' ? 'server' : 'local'; } catch (x) { SYNC.mode = 'local'; }
  if (SYNC.mode === 'local' && companyDevice()) SYNC.mode = 'offline';
  if (SYNC.mode === 'server') { try { localStorage.setItem(COMPANY_KEY, '1'); } catch (x) { /* private mode */ } TODAY = realDay(); if (!SYNC.dayT) SYNC.dayT = setInterval(dayTick, 60000); try { const me = await api('/me'); await signedInServer(me); } catch (x) { SYNC.me = null; } }
  render();
}
detectServer();
window.addEventListener('online', () => { if (SYNC.mode === 'offline') { SYNC.mode = 'checking'; render(); detectServer(); } });
/* the company server works on the real date: an app left open past midnight (or a phone woken next morning) moves to the new day.
   The screen is redrawn only when nobody is typing in a form; otherwise the new date shows at the next click. */
function dayTick() {
  if (SYNC.mode !== 'server') return; const d = realDay(); if (d === TODAY) return; TODAY = d;
  if (SYNC.ready && !document.querySelector('.scrim') && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { render.keep = true; render(); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') dayTick(); });
const srvUser = u => ({ id: u.id, login: u.login, name: u.name, email: u.email, phone: u.phone, role: u.role, ents: u.ents || [], scope: u.scope || 'all', locs: u.locs || [], pids: u.pids || [], mods: u.mods || null, active: u.active, mustChange: u.mustChange, lastLogin: u.lastLogin ? u.lastLogin.slice(0, 16).replace('T', ' ') : '', srv: 1 });
const USER_KEYS = ['name', 'email', 'phone', 'role', 'ents', 'scope', 'locs', 'pids', 'mods', 'active'];
const userSig = u => PMM.canon(USER_KEYS.map(k => u[k] === undefined ? null : u[k]));
function setUsers(list) { S.users = list.map(srvUser); SYNC.usersBase = {}; S.users.forEach(u => { SYNC.usersBase[u.id] = userSig(u); }); S.users.forEach(u => { if (u.role && u.name) PEOPLE[u.role] = PEOPLE[u.role] || u.name; }); }
function keepLocalUsers() { if (!SYNC.localUsers && S && Array.isArray(S.users)) SYNC.localUsers = S.users.filter(u => u && !u.srv); } // this browser's own user list, for “Upload the data in this browser”
async function signedInServer(me) {
  SYNC.me = me.user; SYNC.admin = !!me.admin; if (me.mustChange) { keepLocalUsers(); S.users = [srvUser(me.user)]; AUTH.step = 'change'; AUTH.pend = me.user.id; return; }
  AUTH.step = 'login'; AUTH.mem = { uid: me.user.id, at: Date.now() }; await loadState(true);
}
async function loadState(full) {
  const st = await api('/state'); SYNC.empty = st.empty; SYNC.ver = st.versions || {}; SYNC.usersVer = st.usersVer || '';
  if (st.empty) { keepLocalUsers(); if (st.users) setUsers(st.users); SYNC.ready = false; return; }
  const keep = {}; if (S && (S.__owner === SYNC.me.id)) Object.keys(S).filter(isUiKey).forEach(k => { keep[k] = S[k]; }); // this person's own screen state on this computer
  const data = {}; Object.keys(st.data).filter(syncable).forEach(k => { data[k] = st.data[k]; }); // screen state someone else saved earlier is ignored
  ENT_LEGACY = {}; ENT_KEYS.forEach(k => { if (st.data[k] !== undefined) ENT_LEGACY[k] = st.data[k]; }); // first copy per company (entcfg.js)
  S = entBind(Object.assign({}, data, keep, { __owner: SYNC.me.id })); ENT_LEGACY = null; if (st.users) setUsers(st.users);
  SYNC.base = {}; SYNC.last = {}; Object.keys(data).forEach(k => { SYNC.base[k] = cloneJ(st.data[k]); SYNC.last[k] = JSON.stringify(st.data[k]); });
  const me = S.users.find(u => u.id === SYNC.me.id) || srvUser(SYNC.me); S.uid = me.id; S.role = me.role; PEOPLE[me.role] = me.name; if (!S.ent || !(me.ents || []).includes(S.ent)) S.ent = (me.ents || []).length === 1 ? me.ents[0] : null;
  SYNC.ready = true; saveLocal(); startPull();
}
/* ---------- screens while signing in ---------- */
const syncScreen = (title, body) => `<div class="login"><div class="lcard"><div class="lbrand"><div class="mark">PM</div><div><b>Project Management</b><small>Matri Globe Turnkey · Vardan Buildcon</small></div></div><h1>${title}</h1>${body}</div></div>`;
function bootHtml() {
  const B = SYNC.boot || {};
  if (B.created) return syncScreen('Database ready', `${bootRestoreHtml(B)}<p class="sm">The data is now in the shared database. These users were created with temporary passwords — give each person their own; they must change it at first sign-in. <b>This list is shown only once.</b></p><div class="tbl"><table><thead><tr><th>User ID</th><th>Name</th><th>Role</th><th>Temporary password</th></tr></thead><tbody>${SYNC.boot.created.map(c => `<tr><td><code>${e(c.login)}</code></td><td>${e(c.name)}</td><td class="sm">${e(c.role)}</td><td><code>${e(c.tempPassword)}</code></td></tr>`).join('')}</tbody></table></div><button class="btn" data-act="syncBootCsv">Download list (CSV)</button><button class="btn pri lbtn" data-act="syncBootDone" ${B.busy ? 'disabled' : ''}>Open the app</button>`);
  if (!SYNC.admin) return syncScreen('The database is empty', `<p class="sm">The administrator has not loaded the company data yet. Ask the administrator (MD) to sign in first.</p><button class="btn lbtn" data-act="signOut">Sign out</button>`);
  if (BOOT_FILE) return bootFileHtml(B);
  const n = (S.projects || []).length;
  return syncScreen('Load the first data', `<p class="sm">The shared database is empty. Choose what to put in it — this is done once. Every user listed in Setup › People & access gets a temporary password.</p>${SYNC.boot && SYNC.boot.err ? `<p class="lerr" role="alert">${e(SYNC.boot.err)}</p>` : ''}<button class="btn pri lbtn" data-act="syncBoot" data-v="local" ${SYNC.boot && SYNC.boot.busy ? 'disabled' : ''}>Upload the data in this browser (${n} projects)</button><button class="btn lbtn" data-act="syncBoot" data-v="demo" ${SYNC.boot && SYNC.boot.busy ? 'disabled' : ''}>Start from the demo data</button><button class="btn lbtn" data-act="bootPick" ${SYNC.boot && SYNC.boot.busy ? 'disabled' : ''}>Load from a backup or export file…</button><input type="file" id="bootfile" accept="application/json,.json" hidden><button class="btn lbtn" data-act="signOut">Sign out</button>`);
}
/* ---------- first data from a file: a full backup (lists, users, support images, logs) or an export (lists and users).
   The file stays in this page's memory only — it is never saved in the browser — until it is loaded or cancelled. ---------- */
let BOOT_FILE = null;
/* users for the first load: never the administrator who is signed in; a user ID is made from the name when missing; no passwords */
function bootUsers(list) {
  const taken = new Set(['admin', SYNC.me.login].concat((list || []).map(u => u && u.login).filter(Boolean)));
  return (list || []).filter(u => u && u.name && u.role && u.id !== SYNC.me.id && u.login !== SYNC.me.login).map(u => { const o = { id: u.id, login: u.login || loginOf(u.name, taken) }; taken.add(o.login); USER_KEYS.forEach(k => o[k] = u[k]); return o; });
}
const BK_PARTS = { attachments: 'support images and attached documents', datefix: 'date corrections', change: 'data-change log', activity: 'activity log', auth: 'sign-in log' };
const n0 = v => Number(v || 0).toLocaleString('en-IN');
/* reads a chosen file: what is in it, or why it cannot be loaded */
function bootRead(text) {
  let j; try { j = JSON.parse(text); } catch (x) { return { err: 'This file could not be read. Choose the .json file that was downloaded from Full backup or Export all data.' }; }
  if (!j || typeof j !== 'object') return { err: 'This is not a Project Management backup or export file.' };
  if (j.format === 'project-management-backup') {
    if (j.complete !== true) return { err: 'This backup is incomplete — its download was cut off. Download the full backup again and use the new file.' };
    if (!j.data || typeof j.data !== 'object' || !Array.isArray(j.users)) return { err: 'This backup file is damaged. Use another copy.' };
    const logs = j.logs || {}; return { kind: 'backup', j, data: j.data, users: j.users, created: j.created, by: j.by, images: (j.attachments || []).length, logs: ['change', 'activity', 'auth'].reduce((a, k) => a + (logs[k] || []).length, 0) };
  }
  if (j.format === 'project-management-export' && j.data && Array.isArray(j.data.projects)) return { kind: 'export', j, data: j.data, users: j.data.users || [], created: j.exported, by: j.by, images: 0, logs: 0 };
  return { err: 'This is not a Project Management backup or export file.' };
}
const bootWhen = iso => { const d = new Date(iso); return isNaN(d) ? '—' : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }); };
function bootFileHtml(B) {
  const F = BOOT_FILE; const lists = Object.keys(F.data).filter(syncable).length; const people = bootUsers(F.users).length;
  const row = (k, v) => `<span>${k}</span><b>${v}</b>`;
  return syncScreen('Load from a file', `<p class="sm">Check that this is the right file. It will be loaded into the empty shared database — this is done once.</p>${B.err ? `<p class="lerr" role="alert">${e(B.err)}</p>` : ''}<div class="kv2 sm" style="margin:10px 0">${row('File', e(F.name))}${row('Type', F.kind === 'backup' ? 'Full backup' : 'Export file')}${row('Made on', e(bootWhen(F.created)))}${row('Made by', e(F.by || '—'))}${row('Projects', n0((F.data.projects || []).length))}${row('Lists', n0(lists))}${row('Users', n0(people) + ' + you')}${F.kind === 'backup' ? row('Support images', n0(F.images)) + row('Log entries', n0(F.logs)) : ''}</div>
<p class="sm muted">Every user gets a new temporary password (passwords are never inside a backup). ${F.kind === 'export' ? 'An export file has the lists and users only — support images and server logs are not in it.' : 'Your own sign-in stays as it is.'} Drawings and PDFs uploaded under Files are not inside either file.</p>${B.busy ? `<p class="sm" id="bootprog" role="status" aria-live="polite">${e(B.step || 'Loading…')}</p>` : ''}
<button class="btn pri lbtn" data-act="bootLoad" ${B.busy ? 'disabled' : ''}>Load into the database</button><button class="btn lbtn" data-act="bootPick" ${B.busy ? 'disabled' : ''}>Choose another file</button><input type="file" id="bootfile" accept="application/json,.json" hidden><button class="btn lbtn" data-act="bootCancel" ${B.busy ? 'disabled' : ''}>Cancel</button>`);
}
/* on the "Database ready" screen after a full backup: progress of the images and logs, or what is left to add */
function bootRestoreHtml(B) {
  const R = B.restore; if (!R) return '';
  if (B.busy) return `<p class="sm" id="bootprog" role="status" aria-live="polite">${e(B.step || 'Adding support images and logs…')}</p>`;
  const done = Object.keys(BK_PARTS).filter(k => R.want[k]).map(k => `${n0(R.got[k])} of ${n0(R.want[k])} ${BK_PARTS[k]}`).join(' · ');
  if (B.partErr) return `<p class="lerr" role="alert">The lists and users are loaded, but adding the rest stopped: ${e(B.partErr)}</p><p class="sm">${done}</p><button class="btn pri lbtn" data-act="bootResume">Try adding the rest again</button>`;
  return done ? `<p class="sm">Also restored: ${done}.</p>` : '';
}
/* splits a backup's images and logs into parts small enough for one request each */
function bootQueue(j) {
  const q = []; let cur = [], size = 0;
  (j.attachments || []).forEach(a => { const n = String(a && a.data || '').length; if (cur.length && (cur.length >= 40 || size + n > 12e6)) { q.push(['attachments', cur]); cur = []; size = 0; } cur.push(a); size += n; });
  if (cur.length) q.push(['attachments', cur]);
  const logs = j.logs || {}; const chunk = (k, list, n) => { for (let i = 0; i < list.length; i += n) q.push([k, list.slice(i, i + n)]); };
  chunk('datefix', logs.datefix || [], 50); ['change', 'activity', 'auth'].forEach(k => chunk(k, logs[k] || [], 2000));
  return q;
}
async function bootParts() {
  const R = SYNC.boot.restore; SYNC.boot.busy = true; SYNC.boot.partErr = null; render();
  const step = () => { const [k] = R.q[R.i] || []; SYNC.boot.step = k === 'attachments' ? `Adding images and documents… ${n0(R.got.attachments)} of ${n0(R.want.attachments)}` : `Adding the server logs… ${n0(R.got.change + R.got.activity + R.got.auth + R.got.datefix)} of ${n0(R.want.change + R.want.activity + R.want.auth + R.want.datefix)}`; const p = document.getElementById('bootprog'); if (p) p.textContent = SYNC.boot.step; };
  try { for (; R.i < R.q.length; R.i++) { step(); const [k, rows] = R.q[R.i]; const r = await api('/admin/restore', { part: k, rows }); R.got[k] += r.restored || 0; } BOOT_FILE = null; }
  catch (x) { SYNC.boot.partErr = x.message; }
  SYNC.boot.busy = false; SYNC.boot.step = ''; render();
}
const _gateLocal = window.authGate;
window.authGate = () => {
  if (SYNC.mode === 'local') return _gateLocal();
  const lp = document.getElementById('acct'); const show = h => { lp.hidden = false; lp.innerHTML = h; document.getElementById('app').hidden = true; const f = document.getElementById('askfab'); if (f) f.hidden = true; return true; };
  if (SYNC.mode === 'checking') return show(syncScreen('Connecting…', '<p class="sm muted">Connecting to the company server.</p>'));
  if (SYNC.mode === 'offline') return show(syncScreen('No connection', '<p class="sm">The company server cannot be reached right now. Signing in and the company data need the server — check mobile data or Wi-Fi, then try again. The app also tries again by itself when the network comes back.</p><button class="btn pri lbtn" data-act="syncRetry">Try again</button>'));
  if (!SYNC.me || AUTH.step === 'change') { const h = loginHtml().replace(/<details class="ldemo">[\s\S]*?<\/details>/, '').replace('Forgot your password? Ask the administrator (MD) to reset it in Masters → Users.', 'Forgot your password? Ask the administrator to reset it. Passwords are kept only as secure hashes on the server.').replace('<div class="f"><label for="np1">', AUTH.step === 'change' && !SYNC.curPw ? '<div class="f"><label for="opw">Temporary password you were given</label><input id="opw" type="password" autocomplete="current-password" required></div><div class="f"><label for="np1">' : '<div class="f"><label for="np1">'); show(h); setTimeout(() => { const f = document.getElementById(AUTH.step === 'change' ? (document.getElementById('opw') ? 'opw' : 'np1') : (AUTH.lastId ? 'lpw' : 'lid')); if (f) f.focus(); }, 0); return true; }
  if (SYNC.empty || (SYNC.boot && SYNC.boot.created)) return show(bootHtml());
  if (!SYNC.ready) return show(syncScreen('Loading…', '<p class="sm muted">Loading company data.</p>'));
  AUTH.mem = { uid: SYNC.me.id, at: Date.now() }; return _gateLocal(); // same role lock as before, with the user the server signed in
};
document.addEventListener('submit', async ev => {
  if (SYNC.mode !== 'server') return; const id = ev.target.id; if (id !== 'loginform' && id !== 'pwform') return; ev.preventDefault(); ev.stopImmediatePropagation();
  const btn = ev.target.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
  try {
    if (id === 'loginform') { const login = document.getElementById('lid').value.trim(), pw = document.getElementById('lpw').value; AUTH.lastId = login; const me = await api('/login', { login, password: pw }); AUTH.err = ''; SYNC.curPw = me.mustChange ? pw : ''; await signedInServer(me); location.hash = '#dashboard'; }
    else { const a = document.getElementById('np1').value, b = document.getElementById('np2').value; if (a !== b) throw new Error('The two passwords do not match.'); const op = document.getElementById('opw'); await api('/password', { current: SYNC.curPw || (op ? op.value : ''), next: a }); SYNC.curPw = ''; AUTH.err = ''; const me = await api('/me'); await signedInServer(me); toast('Password saved'); }
  } catch (x) { AUTH.err = x.message; } finally { if (btn) btn.disabled = false; }
  render();
}, true);
/* ---------- push: what changed since the last sync, per record ---------- */
function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (x) { /* storage full or blocked — the server copy is what counts */ } }
save = (orig => function () { if (SYNC.mode === 'server') { saveLocal(); if (SYNC.ready) schedulePush(); return; } return orig.apply(this, arguments); })(save);
function schedulePush(ms) { clearTimeout(SYNC.timer); SYNC.timer = setTimeout(push, ms == null ? 700 : ms); }
function setStatus(s) { SYNC.status = s; const el = document.getElementById('syncst'); if (el) { el.textContent = { saving: 'Saving…', saved: 'Saved', offline: 'Offline — will retry', error: 'Not saved — retrying' }[s] || ''; el.className = 'syncst ' + s; } }
async function push() {
  if (!SYNC.ready || SYNC.busy) { if (SYNC.ready) schedulePush(1500); return; }
  const patches = {}, sent = {};
  Object.keys(S).filter(syncable).forEach(k => { const s = JSON.stringify(S[k]); if (s === SYNC.last[k]) return; const p = PMM.diff(SYNC.base[k], S[k]); if (!p) { SYNC.last[k] = s; return; } if (p.kind === 'val') p.base = SYNC.ver[k] || null; patches[k] = p; sent[k] = s; });
  const userOps = []; (S.users || []).forEach(u => { if (!u || !u.id) return; const sig = userSig(u); if (!(u.id in SYNC.usersBase)) userOps.push(['new', u]); else if (SYNC.usersBase[u.id] !== sig) userOps.push(['upd', u]); });
  if (!Object.keys(patches).length && !userOps.length) return;
  SYNC.busy = true; setStatus('saving'); let changedByOthers = false;
  try {
    if (Object.keys(patches).length) { const r = await api('/sync', { patches });
      Object.entries(r.results || {}).forEach(([k, res]) => { SYNC.ver[k] = res.version; SYNC.base[k] = cloneJ(res.data); if (res.denied) { S[k] = cloneJ(res.data); SYNC.last[k] = JSON.stringify(res.data); changedByOthers = true; toast('Not saved: ' + res.denied); return; } const nowS = JSON.stringify(S[k]);
        if (nowS === sent[k]) { const srvS = JSON.stringify(res.data); if (PMM.canon(res.data) !== PMM.canon(S[k])) { S[k] = cloneJ(res.data); changedByOthers = true; } SYNC.last[k] = res.conflict ? '' : srvS; if (res.conflict) S[k] = JSON.parse(sent[k]); } }); }
    for (const [op, u] of userOps) { const body = {}; USER_KEYS.forEach(k => body[k] = u[k]); if (op === 'new') { const taken = new Set(S.users.filter(x => x !== u).map(x => x.login).filter(Boolean)); body.login = u.login && !taken.has(u.login) ? u.login : loginOf(u.name || 'user', taken); body.id = u.id; let r; for (let n = 2; ; n++) { try { r = await api('/users', body); break; } catch (er) { if (er.status !== 409 || n > 30) throw er; body.login = body.login.replace(/\d+$/, '') + n; /* user ID taken: try name2, name3 */ } } setUsersOne(r.user, u.id); modal('New user created', `<p>Give these to <b>${e(r.user.name)}</b>. The password is shown only now; it must be changed at first sign-in.</p><div class="kv2"><span>User ID</span><code>${e(r.user.login)}</code><span>Temporary password</span><code>${e(r.tempPassword)}</code></div>`, () => true, 'Done'); } else { const r = await api('/users/' + encodeURIComponent(u.id), body, 'PUT'); setUsersOne(r.user, u.id); } }
    SYNC.fails = 0; setStatus('saved'); saveLocal(); if (changedByOthers && !document.querySelector('.scrim')) { render.keep = true; render(); }
  } catch (x) { if (x.empty) { bootEmpty(); return; } SYNC.fails++; if (x.status === 401) { SYNC.me = null; SYNC.ready = false; toast('Your session ended — sign in again; your changes are kept and will be saved.'); render(); } else { setStatus(x.status ? 'error' : 'offline'); if (x.status === 403 || x.status === 400 || x.status === 409 || x.status === 404) { toast('Not saved: ' + x.message); Object.keys(patches).forEach(k => { SYNC.last[k] = JSON.stringify(S[k]); }); userOps.forEach(([, u]) => { SYNC.usersBase[u.id] = userSig(u); }); } else schedulePush(Math.min(30000, 2000 * SYNC.fails)); } }
  finally { SYNC.busy = false; }
}
function setUsersOne(su, oldId) { const i = S.users.findIndex(x => x.id === oldId); const nu = srvUser(su); if (i >= 0) S.users[i] = nu; else S.users.push(nu); delete SYNC.usersBase[oldId]; SYNC.usersBase[nu.id] = userSig(nu); }
/* the shared database was emptied (moved to a new database before a restore): stop saving and show the first-load screen —
   this browser's data is kept, so the administrator can still upload it */
function bootEmpty() { if (!SYNC.ready) return; SYNC.ready = false; clearInterval(SYNC.pullT); closeOv(); loadState(true).catch(() => { /* next sign-in */ }).then(() => render()); }
/* ---------- pull: other people's changes every 20 seconds ---------- */
/* Only while the page is on screen (a tab in the background, a phone with the screen off, a minimised window asks nothing),
   and every 20 seconds only while someone is using it — after 5 minutes without a touch or key it looks once a minute.
   Coming back to the page checks at once (the visibilitychange line below). */
let PULL_TOUCH = Date.now(), PULL_N = 0;
['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev => window.addEventListener(ev, () => { PULL_TOUCH = Date.now(); }, { passive: true, capture: true }));
function pullTick() { if (document.visibilityState !== 'visible') return; if (Date.now() - PULL_TOUCH > 300000 && (++PULL_N % 3) !== 0) return; pull(); }
function startPull() { clearInterval(SYNC.pullT); SYNC.pullT = setInterval(pullTick, 20000); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && SYNC.ready) { PULL_TOUCH = Date.now(); pull(); } });
async function pull() {
  if (!SYNC.ready || SYNC.busy || document.querySelector('.scrim .modal')) return; /* a form being filled is never disturbed; an open drawer is fine */
  try { const have = Object.assign({}, SYNC.ver, { __users: SYNC.usersVer }); const st = await api('/state?have=' + encodeURIComponent(JSON.stringify(have))); let ch = false;
    Object.entries(st.data || {}).filter(([k]) => syncable(k)).forEach(([k, srv]) => { const local = JSON.stringify(S[k]); if (local === SYNC.last[k] || S[k] === undefined) { S[k] = cloneJ(srv); } else { const p = PMM.diff(SYNC.base[k], S[k]); S[k] = p ? PMM.applyPatch(cloneJ(srv), p) : cloneJ(srv); } SYNC.base[k] = cloneJ(srv); SYNC.last[k] = JSON.stringify(srv); SYNC.ver[k] = st.versions[k]; ch = true; });
    if (st.empty) { bootEmpty(); return; }
    if (st.users) { const keepMd = S.role; setUsers(st.users); ch = true; const me = S.users.find(u => u.id === SYNC.me.id); if (!me || !me.active) { SYNC.me = null; SYNC.ready = false; render(); return; } if (me.role !== 'MD') S.role = me.role; else S.role = keepMd; }
    SYNC.usersVer = st.usersVer || SYNC.usersVer; Object.assign(SYNC.ver, st.versions || {});
    if (ch) { saveLocal(); if (Object.keys(S).some(k => syncable(k) && JSON.stringify(S[k]) !== SYNC.last[k])) schedulePush(); if (!(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { const dr = document.querySelector('.scrim .drawer'); const open = dr && (dr.querySelector('[data-act^=sup][data-id]') || {}).dataset; if (!dr) { render.keep = true; render(); } else if (open && open.id && S.tickets && S.tickets.some(t => t.id === open.id)) { render.keep = true; render(); supDrawer(open.id); } } }
  } catch (x) { if (x.status === 401) { SYNC.me = null; SYNC.ready = false; render(); } else setStatus('offline'); }
}
window.addEventListener('beforeunload', ev => { if (SYNC.mode === 'server' && SYNC.ready && Object.keys(S).some(k => syncable(k) && JSON.stringify(S[k]) !== SYNC.last[k])) { push(); ev.preventDefault(); ev.returnValue = ''; } });
/* local password logic is not used with the server */
authInit = (orig => async () => SYNC.mode === 'server' ? false : orig())(authInit);
/* ---------- actions ---------- */
Object.assign(ACT15, {
  syncRetry: () => { if (SYNC.mode !== 'offline') return; SYNC.mode = 'checking'; render(); detectServer(); },
  syncBoot: async d => { if (SYNC.boot && SYNC.boot.busy) return; SYNC.boot = { busy: true }; render();
    try { let src = S; if (d.v === 'demo') { const keep = S; S = entBind(seed()); seedAdmin(); src = S; S = keep; } else { src = Object.assign({}, S, { users: SYNC.localUsers && SYNC.localUsers.length ? SYNC.localUsers : null }); if (!src.users) { const keep = S; S = Object.assign({}, keep, { users: undefined }); seedAdmin(); src = Object.assign({}, keep, { users: S.users }); S = keep; } } entBind(src); const data = {}; Object.keys(src).filter(syncable).forEach(k => data[k] = src[k]);
      const r = await api('/bootstrap', { data, users: bootUsers(src.users || S.users || []) }); SYNC.boot = { created: r.created }; await loadState(true); } catch (x) { SYNC.boot = { err: x.message }; }
    render(); },
  syncBootCsv: () => { const rows = [['User ID', 'Name', 'Role', 'Temporary password']].concat((SYNC.boot.created || []).map(c => [c.login, c.name, c.role, c.tempPassword])); saveFile('temporary_passwords.csv', new Blob([rows.map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\r\n')], { type: 'text/csv' })); },
  bkNote: () => { toast('The backup is downloading — large files can take a minute.'); return true; },
  syncBootDone: () => { if (SYNC.boot && SYNC.boot.busy) return; SYNC.boot = null; BOOT_FILE = null; render(); },
  bootPick: () => { if (SYNC.boot && SYNC.boot.busy) return; const f = document.getElementById('bootfile'); if (f) { f.value = ''; f.click(); } },
  bootCancel: () => { if (SYNC.boot && SYNC.boot.busy) return; BOOT_FILE = null; SYNC.boot = null; render(); },
  bootLoad: async () => { const F = BOOT_FILE; if (!F || (SYNC.boot && SYNC.boot.busy) || !SYNC.admin) return;
    SYNC.boot = { busy: true, step: 'Loading the lists and users…' }; render();
    const data = {}; Object.keys(F.data).filter(syncable).forEach(k => data[k] = F.data[k]);
    let r; try { r = await api('/bootstrap', { data, users: bootUsers(F.users), restore: { from: F.kind, created: F.created } }); } catch (x) { SYNC.boot = { err: x.message }; render(); return; }
    SYNC.boot = { created: r.created, busy: F.kind === 'backup' }; try { await loadState(true); } catch (x) { /* the next sign-in loads it */ }
    if (F.kind !== 'backup') { BOOT_FILE = null; render(); return; }
    const q = bootQueue(F.j); const want = { attachments: 0, datefix: 0, change: 0, activity: 0, auth: 0 }; q.forEach(([k, rows]) => want[k] += rows.length);
    SYNC.boot.restore = { q, i: 0, want, got: { attachments: 0, datefix: 0, change: 0, activity: 0, auth: 0 } }; F.j = null; F.data = {}; await bootParts(); },
  bootResume: () => { if (SYNC.boot && SYNC.boot.restore && !SYNC.boot.busy) bootParts(); },
  srvLogs: async d => { try { const r = await api('/logs?kind=' + d.v + '&limit=200'); const cols = { auth: [['at', 'When'], ['login', 'User ID'], ['event', 'Event'], ['ok', 'OK'], ['ip', 'IP']], change: [['at', 'When'], ['user_name', 'User'], ['collection', 'Data'], ['op', 'Change'], ['ref', 'Record'], ['ip', 'IP']], activity: [['at', 'When'], ['who', 'Who'], ['what', 'What'], ['type', 'Type']] }[d.v];
      drawer('Server log · ' + { auth: 'sign-ins', change: 'data changes', activity: 'activity' }[d.v], table(cols.map(([k, t]) => ({ t, f: x => k === 'at' ? `<span class="sm">${e(String(x.at).slice(0, 19))}</span>` : k === 'ok' ? (x.ok ? pill('Yes', 'good') : pill('No', 'bad')) : `<span class="sm">${e(x[k] == null ? '' : x[k])}</span>` })), r.rows)); } catch (x) { toast(x.message); } },
});
/* the file chosen on the empty-database screen */
document.addEventListener('change', ev => {
  if (!ev.target || ev.target.id !== 'bootfile') return; const file = ev.target.files && ev.target.files[0]; if (!file || !SYNC.admin) return;
  SYNC.boot = { busy: true }; render();
  file.text().then(t => { const r = bootRead(t); if (r.err) { BOOT_FILE = null; SYNC.boot = { err: r.err }; } else { BOOT_FILE = Object.assign(r, { name: file.name }); SYNC.boot = null; } render(); },
    () => { BOOT_FILE = null; SYNC.boot = { err: 'The file could not be opened. Copy it to this device and try again.' }; render(); });
});
(() => { // sign out, password reset and the users screen go through the server
  const so = ACT15.signOut; ACT15.signOut = async d => { if (SYNC.mode !== 'server') return so(d); try { await api('/logout', {}); } catch (x) { /* already signed out */ } SYNC.me = null; SYNC.ready = false; clearInterval(SYNC.pullT); try { localStorage.removeItem(KEY); localStorage.removeItem('pm-chat'); } catch (x) { /* ignore */ } sessSet(null); AUTH.step = 'login'; closeOv(); render(); };
  const pr = ACT15.pwReset; ACT15.pwReset = async d => { if (SYNC.mode !== 'server') return pr(d); try { const r = await api('/users/' + encodeURIComponent(d.id) + '/reset', {}); modal('Temporary password', `<p>Give these to the user. The password is shown only now; they must change it at first sign-in. Their open sessions were signed out.</p><div class="kv2"><span>User ID</span><code>${e(r.login)}</code><span>Temporary password</span><code>${e(r.tempPassword)}</code></div>`, () => true, 'Done'); } catch (x) { toast(x.message); } };
})();
/* status in the top bar + server logs in Settings */
(() => { const ep = window.erpPost; window.erpPost = () => { if (ep) ep(); if (SYNC.mode !== 'server' || !SYNC.ready) return; const ctx = document.querySelector('#top .ctx'); if (ctx && !document.getElementById('syncst')) { ctx.insertAdjacentHTML('afterbegin', '<span id="syncst" class="syncst" role="status" aria-live="polite"></span>'); setStatus(SYNC.status || 'saved'); } }; })();
(() => { const vs = V.settings; V.settings = () => vs() + (SYNC.mode === 'server' && SYNC.admin ? card('Server logs', `<p class="sm" style="margin:0 0 10px">Every sign-in, data change and activity is stored in the database with the user and time. Passwords are stored only as scrypt hashes and are never sent to the browser.</p><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" data-act="srvLogs" data-v="auth">Sign-ins</button><button class="btn" data-act="srvLogs" data-v="change">Data changes</button><button class="btn" data-act="srvLogs" data-v="activity">Activity</button></div>`) + card('Full backup', `<p class="sm" style="margin:0 0 10px">One file with everything on the company server: all projects and lists, the users (without passwords), images attached to support issues, the server logs and the date-correction history. Neon also keeps its own copies of the database — this file is a copy you hold yourself, for a pen drive or another safe place.</p><a class="btn pri" href="/api/admin/backup" download data-act="bkNote">Download full backup</a><p class="sm muted" style="margin:10px 0 0">The file holds all company data: keep it like a cheque book. Before emailing, put it in a password-protected zip and send the password separately. To restore: on a new, empty database, sign in as the administrator and choose <b>Load from a backup or export file</b> — everyone then gets a new temporary password. Drawings and PDFs uploaded under Files stay in the browser where they were uploaded and are not inside the file.</p>`) : SYNC.mode === 'local' ? card('Shared database', '<p class="sm" style="margin:0">This copy is not connected to the company server, so data stays in this browser. Open the app from the company web address to use the shared database.</p>') : ''); })();

/* date correction (administrator, company server only): until 3 Dec 2026 the live app used the demo date, 16 Nov 2026,
   as today — the server knows when each change really happened and puts the real date back (rules: server/datefix.js) */
const DFX_REG = { approvals: 'Approvals', audit: 'Activity log', dprs: 'Daily progress reports', enquiries: 'Enquiries', projects: 'Projects', punches: 'Attendance', ts: 'Timesheets', tickets: 'Support & issues', indents: 'Indents', pos: 'Purchase orders', grns: 'Goods receipts', rfqs: 'Requests for quotation', rfqLists: 'Purchase lists (RFQ for several items)', cs: 'Comparative statements', rfis: 'RFIs', ncrs: 'NCRs', submittals: 'Submittals', crs: 'Change requests', vos: 'Variation register', qvars: 'Quantity variations', raBills: 'RA bills', clientBills: 'Client bills', contractorBills: 'Contractor bills', incidents: 'Safety incidents', hindrances: 'Hindrances', eqLog: 'Equipment log', eqMaint: 'Equipment services', leads: 'Leads', bookings: 'Bookings', receipts: 'Receipts', demands: 'Demand letters', wbs: 'WBS', wbsLog: 'WBS changes', contracts: 'Contracts', acts: 'Schedule', files: 'Files', tasks: 'Tasks', vendors: 'Vendors' };
const DFX_F = { on: 'Raised on', at: 'Time', date: 'Date', dt: 'Date', due: 'Due date', target: 'Target date', t: 'Time', decAt: 'Decided at', subAt: 'Submitted at', sub: 'Submitted', upd: 'Last update', closed: 'Closed on', start: 'Start', end: 'Finish', ps: 'Planned start', pe: 'Planned finish', need: 'Needed by', from: 'From', to: 'To', sent: 'Sent on', appr: 'Approved on' };
/* the changed field in plain words: "Time", "Due date", "History · Time" (the code name stays as a tooltip) */
const dfxField = x => { const f = String(x.field || ''); if (x.c === 'approvals' && f === 't') return '<span title="t">Title</span>'; const last = f.split('.').pop().replace(/\[\d+\]$/, ''); const head = f.includes('.') ? f.split('.')[0].replace(/\[\d+\]$/, '') : ''; return `<span class="sm" title="${e(f)}">${head ? e({ hist: 'History', log: 'History', in: 'Punch in', out: 'Punch out', els: 'WBS item' }[head] || head) + ' · ' : ''}${e(DFX_F[last] || last)}</span>`; };
const dfxV = v => v ? fd(String(v).slice(0, 10)) + e(String(v).slice(10)) : '—';
const dfxRec = x => `<b>${e(DFX_REG[x.c] || x.c)}</b><br><span class="sm muted">${e(typeof x.ref === 'number' ? x.label : x.label || x.ref)}</span>`;
let DFX = null;
/* after a correction, fetch the corrected lists at once (a save in progress is let finish first) */
const dfxPull = async () => { for (let i = 0; i < 40 && SYNC.busy; i++) await new Promise(r => setTimeout(r, 250)); await pull(); };
function dfxShow() {
  const r = DFX; if (!r) return; const recs = new Set(r.fixes.map(f => f.c + '|' + f.ref)).size; const lim = 400;
  const per = {}; r.fixes.forEach(f => { per[f.c] = (per[f.c] || 0) + 1; });
  const last = r.last && !r.last.undone ? `<p class="sm" style="margin:0 0 10px">Last correction: ${dfxV(r.last.at)} by ${e(r.last.user_name || '')}, ${r.last.n} dates. <button type="button" class="btn sm" data-act="dfxUndo">Undo it</button></p>` : '';
  drawer('Dates stamped 16 Nov 2026', last + (r.fixes.length
    ? `<p style="margin:0 0 6px"><b>${r.fixes.length} dates in ${recs} records</b> can be given their real date. Nothing has changed yet.</p><p class="sm muted" style="margin:0 0 10px">${Object.entries(per).sort((a, b) => b[1] - a[1]).map(([c, n]) => e(DFX_REG[c] || c) + ' ' + n).join(' · ')}</p><div class="row" style="gap:6px;margin-bottom:12px"><button type="button" class="btn pri" data-act="dfxApply">Apply ${r.fixes.length} corrections</button></div>`
      + table([{ t: 'Record', f: dfxRec }, { t: 'Field', f: dfxField }, { t: 'Now', f: x => `<span class="sm">${x.field === 't' && x.c === 'approvals' ? e(x.old) : dfxV(x.old)}</span>` }, { t: 'Becomes', f: x => `<b class="sm">${x.field === 't' && x.c === 'approvals' ? e(x.new) : dfxV(x.new)}</b>` }], r.fixes.slice(0, lim)) + (r.fixes.length > lim ? `<p class="sm muted">… and ${r.fixes.length - lim} more.</p>` : '')
    : `<div class="empty">${r.last && !r.last.undone ? 'Everything that could be dated has been corrected.' : 'No record made on the live app carries 16 Nov 2026.'}</div>`)
    + (r.unsure.length ? `<h4 style="margin:18px 0 6px">Left as they are (${r.unsure.length})</h4><p class="sm muted" style="margin:0 0 8px">The real date of these could not be worked out with confidence. Open the record and correct the date by hand if it matters.</p>` + table([{ t: 'Record', f: dfxRec }, { t: 'Field', f: dfxField }, { t: 'Why', f: x => `<span class="sm">${e(x.why)}</span>` }], r.unsure.slice(0, lim)) : ''));
}
Object.assign(ACT15, {
  dfxCheck: async () => { try { toast('Checking…'); DFX = await api('/admin/datefix'); dfxShow(); } catch (x) { toast(x.message); } },
  dfxApply: () => { if (!DFX || !DFX.fixes.length) return; const n = DFX.fixes.length;
    modal('Apply the date corrections?', `<p>${n} dates will be changed from 16 Nov 2026 to the day the record was really made or changed. Record numbers stay the same. A copy of every old value is kept, so this can be undone from here.</p>`, () => {
      (async () => { try { const r = await api('/admin/datefix', { hash: DFX.hash }); toast(r.applied + ' dates corrected'); await dfxPull(); DFX = await api('/admin/datefix'); dfxShow(); } catch (x) { toast(x.message); } })(); return true; }, 'Apply'); },
  dfxUndo: () => { modal('Undo the date correction?', '<p>The dates changed by the last correction go back to 16 Nov 2026. Dates that someone has changed by hand since then are left as they are.</p>', () => {
      (async () => { try { const r = await api('/admin/datefix/undo', {}); toast(r.undone + ' dates put back'); await dfxPull(); DFX = await api('/admin/datefix'); dfxShow(); } catch (x) { toast(x.message); } })(); return true; }, 'Undo'); },
});
(() => { const vs = V.settings; V.settings = () => vs() + (SYNC.mode === 'server' && SYNC.admin ? card('Dates stamped 16 Nov 2026', '<p class="sm" style="margin:0 0 10px">Until 3 Dec 2026 the live app used 16 Nov 2026 as today\'s date, so records made on it before then show 16 Nov. The server knows when each change really happened and can put the real date back. Records that came with the first data are not touched. Nothing changes until you press Apply, and it can be undone.</p><button class="btn" data-act="dfxCheck">Check dates</button>') : ''); })();

/* change my own password on the server (checks the current one there; other devices are signed out) */
pwMineSave = (orig => async (u, f) => { if (SYNC.mode !== 'server') return orig(u, f); if (f.n1 !== f.n2) { toast('The two new passwords do not match.'); return; }
  try { await api('/password', { current: f.cur, next: f.n1 }); closeOv(); toast('Password changed. Other devices signed in as you were signed out.'); } catch (x) { toast(x.message); } })(pwMineSave);
