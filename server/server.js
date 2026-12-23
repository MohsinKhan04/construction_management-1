'use strict';
/* Project Management — API + static web server.
   Data lives in PostgreSQL (Neon). Passwords are stored only as scrypt hashes and never leave the server.
   Run: DATABASE_URL=postgres://… ADMIN_INITIAL_PASSWORD=… node server/server.js */
const http = require('http'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto'); const zlib = require('zlib'); const { promisify } = require('util');
const { createDb, migrate } = require('./db'); const { applyPatch, kindOf } = require('./merge');
const datefix = require('./datefix'); const backup = require('./backup'); const push = require('./push');

const PORT = +(process.env.PORT || 3000);
const ROOT = path.resolve(process.env.STATIC_DIR || path.join(__dirname, '..'));
const SESSION_HOURS = Math.min(72, Math.max(1, +(process.env.SESSION_HOURS || 12)));
const TRUST_PROXY = process.env.TRUST_PROXY === '1' || !!process.env.RAILWAY_ENVIRONMENT;
const MAX_BODY = 30 * 1024 * 1024, MAX_AUTH_BODY = 16 * 1024;
/* Wrong passwords: by default there is no waiting time — a user can try again at once (LOCK_MINUTES=0).
   Set LOCK_MINUTES (e.g. 15) on Railway to lock a user after LOCK_FAILS wrong passwords.
   IP_FAILS stops automated password guessing from one network; a person typing never reaches it. */
const envInt = (k, d, lo, hi) => { const v = parseInt(process.env[k], 10); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const LOCK_FAILS = envInt('LOCK_FAILS', 5, 1, 100), LOCK_MIN = envInt('LOCK_MINUTES', 0, 0, 1440), IP_FAILS = envInt('IP_FAILS', 200, 10, 100000);
const ADMIN_ONLY = new Set(['roleAcc', 'doa']);
const adminOnly = name => ADMIN_ONLY.has(name) || /^(roleAcc|doa)_[A-Z][A-Z0-9]{0,9}$/.test(name); // and each company's own copy (src/entcfg.js)
const FORBIDDEN = new Set(['users', 'sessions', '__proto__', 'constructor', 'prototype']);
/* Support & issues: each person may read and change only their own issues; the administrator sees all. */
const PRIVATE = new Set(['tickets']);
const SUP_STATUS = ['Open', 'In progress', 'Waiting for you', 'Resolved', 'Closed'];
const SUP_EDIT = { title: 160, type: 60, mod: 40, pri: 20, pid: 40, desc: 4000, steps: 4000, page: 80 };
const ownView = (name, data, u, admin) => !PRIVATE.has(name) || admin ? data : (Array.isArray(data) ? data.filter(t => t && typeof t === 'object' && t.uid === u.id) : []);
function denied(msg) { return Object.assign(new Error(msg), { status: 403 }); }
const logOk = l => l && typeof l === 'object' && typeof l.t === 'string';
const ATT_ID = /^[A-Za-z0-9_-]{16,64}$/; const IMG_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const attClean = (a, u) => a && typeof a === 'object' && ATT_ID.test(String(a.id)) ? { id: String(a.id), name: str(a.name, 120), type: IMG_MIME.includes(a.type) ? a.type : 'image/jpeg', size: Math.max(0, Math.min(1e8, +a.size || 0)), by: u.name, at: str(a.at, 16) } : null;
const attIds = v => Array.isArray(v) ? v.filter(x => ATT_ID.test(String(x))).slice(0, 6).map(String) : undefined;
/* checks one person's change to their own issues and returns only what they are allowed to change */
function guardTickets(cur, p, u) {
  if (p.kind !== 'id') throw denied('Only the administrator can change issues this way.');
  if ((p.rm || []).length) throw denied('Only the administrator can delete an issue.');
  const list = Array.isArray(cur) ? cur : []; const up = [];
  for (const x of (p.up || []).slice(0, 50)) {
    const r = x && x.r; if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(r.id)) throw denied('Invalid issue.');
    const old = list.find(t => t && t.id === r.id);
    if (old && old.uid !== u.id) throw denied('You can change only your own issues.');
    if (!old) { // new issue: stamped with the signed-in person; status always starts Open
      const t = { id: r.id, uid: u.id, by: u.name, role: u.role, ent: str(r.ent, 10), at: str(r.at, 16), upd: str(r.at, 16), status: 'Open', asg: '', cause: '', res: '', reopen: 0 };
      Object.entries(SUP_EDIT).forEach(([k, m]) => { t[k] = k === 'pid' ? (r.pid ? str(r.pid, m) : null) : str(r[k], m); });
      t.att = (Array.isArray(r.att) ? r.att : []).slice(0, 6).map(a => attClean(a, u)).filter(Boolean);
      t.log = [{ at: t.at, who: u.name, t: 'Raised the issue', k: 's' }]; if (t.att.length) t.log[0].a = t.att.map(a => a.id); up.push({ r: t, i: 0 }); continue;
    }
    const t = JSON.parse(JSON.stringify(old));
    if (old.status === 'Open') Object.entries(SUP_EDIT).forEach(([k, m]) => { if (k in r) t[k] = k === 'pid' ? (r.pid ? str(r.pid, m) : null) : str(r[k], m); });
    const ol = Array.isArray(old.log) ? old.log : [], nl = Array.isArray(r.log) ? r.log : [];
    if (nl.length < ol.length || JSON.stringify(nl.slice(0, ol.length)) !== JSON.stringify(ol)) throw denied('The history of an issue cannot be changed.');
    t.log = ol.concat(nl.slice(ol.length, ol.length + 20).filter(logOk).map(l => { const x = { at: str(l.at, 16), who: u.name, t: str(l.t, 2000), k: l.k === 's' ? 's' : 'c' }; const a = attIds(l.a); if (a && a.length) x.a = a; return x; }));
    const oa = Array.isArray(old.att) ? old.att : [], na = Array.isArray(r.att) ? r.att : oa;
    if (na.length < oa.length || JSON.stringify(na.slice(0, oa.length).map(a => a && a.id)) !== JSON.stringify(oa.map(a => a.id))) throw denied('Attached images cannot be removed.');
    t.att = oa.concat(na.slice(oa.length, oa.length + 6).map(a => attClean(a, u)).filter(Boolean)).slice(0, 30);
    if (r.status !== old.status) {
      const ok = SUP_STATUS.includes(r.status) && ((r.status === 'Closed' && old.status !== 'Closed') || (r.status === 'Open' && ['Resolved', 'Waiting for you'].includes(old.status)));
      if (!ok) throw denied('Only the administrator can set an issue to ' + str(r.status, 30) + '.');
      t.status = r.status; if (r.status === 'Closed') t.closedAt = str(r.closedAt || r.upd, 16); if (r.status === 'Open' && old.status === 'Resolved') { t.reopen = (old.reopen || 0) + 1; delete t.closedAt; }
    }
    t.upd = t.log.length ? t.log[t.log.length - 1].at : old.upd; up.push({ r: t, i: -1 });
  }
  return { kind: 'id', up, rm: [] };
}
const NAME_RE = /^[A-Za-z][A-Za-z0-9_]{0,48}$/;
const db = createDb(process.env.DATABASE_URL);

/* ---------- passwords: scrypt, per-user salt, constant-time compare ---------- */
const SC = { N: 16384, r: 8, p: 1, len: 64 };
const scrypt = (pw, salt, o) => new Promise((res, rej) => crypto.scrypt(pw, salt, o.len, { N: o.N, r: o.r, p: o.p, maxmem: 64 * 1024 * 1024 }, (e, k) => e ? rej(e) : res(k)));
async function hashPw(pw) { const salt = crypto.randomBytes(16); const k = await scrypt(pw, salt, SC); return `scrypt$${SC.N}$${SC.r}$${SC.p}$${salt.toString('base64')}$${k.toString('base64')}`; }
async function checkPw(pw, stored) { try { const [alg, N, r, p, s, h] = String(stored).split('$'); if (alg !== 'scrypt') return false; const want = Buffer.from(h, 'base64'); const k = await scrypt(String(pw), Buffer.from(s, 'base64'), { N: +N, r: +r, p: +p, len: want.length }); return k.length === want.length && crypto.timingSafeEqual(k, want); } catch (x) { return false; } }
let DUMMY_HASH = null; // used when the login does not exist, so timing does not reveal valid user IDs
const pwProblem = (pw, login) => { pw = String(pw || ''); if (pw.length < 8) return 'Use at least 8 characters.'; if (pw.length > 128) return 'Use at most 128 characters.'; if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Use at least one letter and one number.'; if (login && pw.toLowerCase().includes(String(login).toLowerCase())) return 'The password must not contain the user ID.'; return null; };
function tempPassword() { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'; const b = crypto.randomBytes(10); let s = ''; for (const x of b) s += c[x % c.length]; return 'Pm#' + s.slice(0, 7) + (b[0] % 10); }
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');

/* ---------- helpers ---------- */
const SEC_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Permissions-Policy': 'geolocation=(self), camera=(self), microphone=()', 'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' https://cdnjs.cloudflare.com https://fonts.googleapis.com https://fonts.gstatic.com; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" };
const isHttps = req => (TRUST_PROXY && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https') || !!req.socket.encrypted;
const ipOf = req => (TRUST_PROXY && req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',')[0].trim() : req.socket.remoteAddress) || '?';
/* replies larger than a few KB (the shared data, mainly) go out gzip-compressed when the browser accepts it — much faster on site mobile networks */
const acceptsGzip = req => !!req && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
function send(res, code, obj, extra = {}) { let body = Buffer.from(JSON.stringify(obj)); const h = Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, SEC_HEADERS, extra); if (body.length > 4096 && acceptsGzip(res.req)) { body = zlib.gzipSync(body, { level: 6 }); h['Content-Encoding'] = 'gzip'; h.Vary = 'Accept-Encoding'; } h['Content-Length'] = body.length; res.writeHead(code, h); res.end(body); }
const fail = (res, code, msg, extra) => send(res, code, { error: msg }, extra);
function readBody(req, limit) { return new Promise((resolve, reject) => { let size = 0; const chunks = []; let over = false; req.on('data', c => { if (over) return; size += c.length; if (size > limit) { over = true; chunks.length = 0; reject(Object.assign(new Error('Request too large'), { status: 413 })); } else chunks.push(c); }); req.on('end', () => { if (over) return; if (!chunks.length) return resolve({}); try { const j = JSON.parse(Buffer.concat(chunks).toString('utf8')); resolve(j && typeof j === 'object' ? j : {}); } catch (x) { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); } }); req.on('error', reject); }); }
const cookieOf = (req, name) => { const m = String(req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(name + '=')); return m ? decodeURIComponent(m.slice(name.length + 1)) : null; };
const sessCookie = (req, token, maxAge) => `pm_sid=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;
const str = (v, max = 200) => (v === undefined || v === null) ? '' : String(v).slice(0, max);
const arr = (v, max = 200) => Array.isArray(v) ? v.slice(0, max).map(x => str(x, 80)) : [];

/* public view of a user — never includes the hash, lock counters or salts */
const pubUser = u => ({ id: u.id, login: u.login, name: u.name, email: u.email || '', phone: u.phone || '', role: u.role, ents: u.ents || [], scope: u.scope || 'all', locs: u.locs || [], pids: u.pids || [], mods: u.mods || null, active: !!u.active, mustChange: !!u.must_change, lastLogin: u.last_login || null, pwChanged: u.pw_changed || null });
const USER_COLS = 'id, login, name, email, phone, role, ents, scope, locs, pids, mods, active, must_change, last_login::text AS last_login, pw_changed::text AS pw_changed';
/* which pages a role may open: since 22 Dec 2026 each company keeps its own list (roleAcc_<company code>); the
   lists of the user's own companies count, and the old shared list only while none of them has its own yet */
async function roleModules(role, ents) {
  const rows = await db.query("SELECT name, data -> $1 AS m FROM collections WHERE name = 'roleAcc' OR left(name, 8) = 'roleAcc_'", [role]);
  const own = rows.filter(r => r.name !== 'roleAcc' && (ents || []).includes(r.name.slice(8)));
  const use = own.length ? own : rows.filter(r => r.name === 'roleAcc');
  const lists = use.map(r => r.m).filter(Array.isArray); return lists.length ? [...new Set([].concat(...lists))] : null;
}
async function isAdmin(u) { if (!u) return false; if (u.role === 'MD') return true; const mods = Array.isArray(u.mods) ? u.mods : await roleModules(u.role, u.ents); return Array.isArray(mods) && mods.includes('masters'); }
async function authLog(req, login, userId, event, ok) { try { await db.query('INSERT INTO auth_log (login, user_id, event, ok, ip, ua) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id', [str(login, 80), userId || null, event, ok ? 'true' : 'false', ipOf(req), str(req.headers['user-agent'], 200)]); } catch (x) { console.error('auth_log', x.message); } }

async function currentUser(req) {
  const tok = cookieOf(req, 'pm_sid'); if (!tok || !/^[A-Za-z0-9_-]{40,64}$/.test(tok)) return null;
  const r = await db.query(`SELECT ${USER_COLS.split(', ').map(c => c.includes(' AS ') ? c.replace(/^(\w+)/, 'u.$1') : 'u.' + c).join(', ')} FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active`, [sha256(tok)]);
  return r[0] || null;
}
async function newSession(req, res, u) { const tok = crypto.randomBytes(32).toString('base64url'); await db.query(`INSERT INTO sessions (token_hash, user_id, expires_at, ip, ua) VALUES ($1, $2, now() + make_interval(hours => $3::int), $4, $5) RETURNING user_id`, [sha256(tok), u.id, SESSION_HOURS, ipOf(req), str(req.headers['user-agent'], 200)]); return sessCookie(req, tok, SESSION_HOURS * 3600); }

/* ---------- login throttling ---------- */
async function ipBlocked(ip) { const r = await db.query("SELECT fails FROM ip_attempts WHERE ip = $1 AND window_start > now() - interval '15 minutes'", [ip]); return r[0] && r[0].fails >= IP_FAILS; }
async function ipFail(ip) { await db.query("INSERT INTO ip_attempts (ip, fails, window_start) VALUES ($1, 1, now()) ON CONFLICT (ip) DO UPDATE SET fails = CASE WHEN ip_attempts.window_start < now() - interval '15 minutes' THEN 1 ELSE ip_attempts.fails + 1 END, window_start = CASE WHEN ip_attempts.window_start < now() - interval '15 minutes' THEN now() ELSE ip_attempts.window_start END RETURNING fails", [ip]); }

/* ---------- routes ---------- */
const R = {};
/* never asks the database: Railway's health check and every browser start call this, and each database question would wake Neon */
R['GET /api/health'] = async (req, res) => { send(res, 200, { ok: true, app: 'project-management', time: new Date().toISOString() }); };
R['POST /api/login'] = async (req, res) => {
  const b = await readBody(req, MAX_AUTH_BODY); const login = str(b.login, 80).trim().toLowerCase(); const pw = str(b.password, 200); const ip = ipOf(req);
  if (!login || !pw) return fail(res, 400, 'Enter the user ID and password.');
  if (await ipBlocked(ip)) { await authLog(req, login, null, 'login-ip-blocked', false); return fail(res, 429, 'Too many failed sign-ins from this network in a short time. Try again in a few minutes.'); }
  const r = await db.query(`SELECT ${USER_COLS}, pw_hash, failed, (locked_until > now()) AS locked FROM users WHERE lower(login) = $1 OR lower(coalesce(email, '')) = $1 LIMIT 1`, [login]); const u = r[0];
  const ok = await checkPw(pw, u ? u.pw_hash : DUMMY_HASH);
  if (u && u.locked && LOCK_MIN > 0) { await authLog(req, login, u.id, 'login-locked', false); return fail(res, 423, `This user is locked after ${LOCK_FAILS} wrong passwords. Try again in ${LOCK_MIN} minutes or ask the administrator.`); }
  if (!u || !ok || !u.active) { await ipFail(ip); let lockedNow = false;
    if (u) { const lockOn = LOCK_MIN > 0; const q = await db.query(`UPDATE users SET failed = CASE WHEN $4::boolean AND failed + 1 >= $2 THEN 0 ELSE failed + 1 END, locked_until = CASE WHEN $4::boolean AND failed + 1 >= $2 THEN now() + make_interval(mins => $3::int) ELSE NULL END WHERE id = $1 RETURNING (locked_until IS NOT NULL) AS locked`, [u.id, LOCK_FAILS, LOCK_MIN, lockOn ? 'true' : 'false']); lockedNow = !!(q[0] && q[0].locked) && u.active && !ok; }
    await authLog(req, login, u && u.id, u && !u.active ? 'login-inactive' : lockedNow ? 'login-failed-locked' : 'login-failed', false);
    if (lockedNow) return fail(res, 423, `That was the ${LOCK_FAILS}th wrong password. This user is locked for ${LOCK_MIN} minutes, or ask the administrator to reset the password.`);
    return fail(res, 401, 'The user ID or password is not correct.'); }
  await db.query('UPDATE users SET failed = 0, locked_until = NULL, last_login = now() WHERE id = $1 RETURNING id', [u.id]);
  const ck = await newSession(req, res, u); await authLog(req, login, u.id, 'login', true);
  send(res, 200, { user: pubUser(u), mustChange: !!u.must_change, admin: await isAdmin(u) }, { 'Set-Cookie': ck });
};
R['POST /api/logout'] = async (req, res, u) => { const tok = cookieOf(req, 'pm_sid'); if (tok) await db.query('DELETE FROM sessions WHERE token_hash = $1 RETURNING user_id', [sha256(tok)]); if (u) await authLog(req, u.login, u.id, 'logout', true); send(res, 200, { ok: true }, { 'Set-Cookie': sessCookie(req, '', 0) }); };
R['GET /api/me'] = async (req, res, u) => { if (!u) return fail(res, 401, 'Not signed in'); send(res, 200, { user: pubUser(u), mustChange: !!u.must_change, admin: await isAdmin(u) }); };
/* phone notifications: the public key, switch on / off for this phone, a test message */
R['GET /api/push/key'] = async (req, res, u) => { if (!u) return fail(res, 401, 'Not signed in'); push.setContact(req.headers['x-forwarded-host'] && TRUST_PROXY ? req.headers['x-forwarded-host'] : req.headers.host); const k = await push.keys(db); const n = (await db.query('SELECT count(*)::int AS n FROM push_subs WHERE user_id = $1', [u.id]))[0].n; send(res, 200, { key: k.pub, phones: n }); };
R['POST /api/push/sub'] = async (req, res, u) => {
  if (!u) return fail(res, 401, 'Not signed in'); const b = await readBody(req, MAX_AUTH_BODY); const s = b && b.sub, k = s && s.keys;
  if (!s || !push.endpointOk(s.endpoint) || !k || !/^[A-Za-z0-9_-]{80,100}$/.test(String(k.p256dh)) || !/^[A-Za-z0-9_-]{16,40}$/.test(String(k.auth))) return fail(res, 400, 'This browser gave a subscription the server cannot use.');
  push.setContact(req.headers['x-forwarded-host'] && TRUST_PROXY ? req.headers['x-forwarded-host'] : req.headers.host);
  await db.query('INSERT INTO push_subs (endpoint, user_id, p256dh, auth, ua) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (endpoint) DO UPDATE SET user_id = $2, p256dh = $3, auth = $4, ua = $5, fails = 0 RETURNING endpoint', [String(s.endpoint), u.id, String(k.p256dh), String(k.auth), str(req.headers['user-agent'], 200)]);
  push.noteSub(); await authLog(req, u.login, u.id, 'phone notifications on', true); send(res, 200, { ok: true });
};
R['POST /api/push/unsub'] = async (req, res, u) => { if (!u) return fail(res, 401, 'Not signed in'); const b = await readBody(req, MAX_AUTH_BODY); await db.query('DELETE FROM push_subs WHERE endpoint = $1 AND user_id = $2 RETURNING endpoint', [String(b && b.endpoint || ''), u.id]); send(res, 200, { ok: true }); };
R['POST /api/push/test'] = async (req, res, u) => { if (!u) return fail(res, 401, 'Not signed in'); const r = await push.sendTo(db, u.id, { title: 'Notifications are on', body: 'First-call reminders will reach this phone.', url: '/#sales', tag: 'pm-test' }, push.contact()); send(res, 200, r); };
R['POST /api/password'] = async (req, res, u) => {
  if (!u) return fail(res, 401, 'Not signed in'); const b = await readBody(req, MAX_AUTH_BODY);
  const r = await db.query('SELECT pw_hash FROM users WHERE id = $1', [u.id]); if (!(await checkPw(str(b.current, 200), r[0].pw_hash))) { await authLog(req, u.login, u.id, 'password-change-failed', false); return fail(res, 400, 'The current password is not correct.'); }
  const next = str(b.next, 200); const pr = pwProblem(next, u.login); if (pr) return fail(res, 400, pr); if (next === str(b.current, 200)) return fail(res, 400, 'Choose a new password that is different from the current one.');
  await db.query('UPDATE users SET pw_hash = $2, must_change = false, pw_changed = now(), updated_at = now() WHERE id = $1 RETURNING id', [u.id, await hashPw(next)]);
  await db.query('DELETE FROM sessions WHERE user_id = $1 RETURNING user_id', [u.id]); const ck = await newSession(req, res, u); await authLog(req, u.login, u.id, 'password-changed', true);
  send(res, 200, { ok: true }, { 'Set-Cookie': ck });
};
/* AI for the app's assistant, BOQ reading and WBS proposal — only when the administrator sets ANTHROPIC_API_KEY.
   The key stays on the server; signed-in users only; a daily request limit per user (AI_DAILY_LIMIT, default 300). */
const AI_KEY = process.env.ANTHROPIC_API_KEY || ''; const AI_MODEL = process.env.AI_MODEL || 'claude-sonnet-5-5';
const AI_URL = process.env.AI_URL || 'https://api.anthropic.com/v1/messages'; const AI_DAY = envInt('AI_DAILY_LIMIT', 300, 0, 100000);
const aiUse = new Map();
const aiContentOk = c => typeof c === 'string' || (Array.isArray(c) && c.length <= 64 && c.every(b => b && typeof b === 'object' && ['text', 'tool_use', 'tool_result'].includes(b.type)));
R['GET /api/ai'] = async (req, res, u) => { if (!u) return fail(res, 401, 'Not signed in'); send(res, 200, { enabled: !!AI_KEY && AI_DAY > 0, model: AI_KEY ? AI_MODEL : null }); };
R['POST /api/ai'] = async (req, res, u) => {
  if (!u) return fail(res, 401, 'Not signed in'); if (u.must_change) return fail(res, 403, 'Change your password first.');
  if (!AI_KEY || AI_DAY <= 0) return fail(res, 503, 'AI is not set up on this server');
  const b = await readBody(req, 2 * 1024 * 1024);
  const msgs = Array.isArray(b.messages) ? b.messages.slice(-60) : [];
  if (!msgs.length || !msgs.every(m => m && (m.role === 'user' || m.role === 'assistant') && aiContentOk(m.content))) return fail(res, 400, 'Bad messages');
  const day = new Date().toISOString().slice(0, 10), k = u.id + '|' + day; const n = (aiUse.get(k) || 0) + 1;
  if (n > AI_DAY) return fail(res, 429, 'Daily AI limit reached for this user — try again tomorrow'); aiUse.set(k, n);
  if (aiUse.size > 5000) for (const key of aiUse.keys()) if (!key.endsWith(day)) aiUse.delete(key);
  const tools = Array.isArray(b.tools) ? b.tools.slice(0, 24).filter(t => t && /^[A-Za-z0-9_-]{1,64}$/.test(String(t.name))).map(t => ({ name: String(t.name), description: str(t.description, 2000), input_schema: t.input_schema && typeof t.input_schema === 'object' && !Array.isArray(t.input_schema) ? t.input_schema : { type: 'object', properties: {} } })) : [];
  const body = { model: AI_MODEL, max_tokens: Math.min(16000, Math.max(256, Math.round(+b.max) || 4000)), messages: msgs.map(m => ({ role: m.role, content: m.content })) }; if (tools.length) body.tools = tools;
  let r, j = null;
  try { r = await fetch(AI_URL, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': AI_KEY, 'anthropic-version': '2023-06-01' }, body: JSON.stringify(body), signal: AbortSignal.timeout(110000) }); j = await r.json().catch(() => null); }
  catch (e) { return fail(res, 504, 'The AI service did not answer in time — try again'); }
  if (!r.ok) { const msg = j && j.error && j.error.message ? String(j.error.message) : ''; console.error(new Date().toISOString(), 'AI error', r.status, msg.slice(0, 300));
    return fail(res, r.status === 429 || r.status === 529 ? 429 : /too long|too many tokens/i.test(msg) ? 413 : 502, r.status === 429 || r.status === 529 ? 'The AI service is busy — try again in a minute' : /too long|too many tokens/i.test(msg) ? 'Too much text for the AI in one go' : 'The AI service returned an error'); }
  send(res, 200, { content: Array.isArray(j && j.content) ? j.content : [], stop_reason: j && j.stop_reason, usage: j && j.usage });
};
/* data: full or changed collections */
R['GET /api/state'] = async (req, res, u) => {
  if (!u) return fail(res, 401, 'Not signed in'); if (u.must_change) return fail(res, 403, 'Change your password first.');
  let have = {}; try { have = JSON.parse(new URL(req.url, 'http://x').searchParams.get('have') || '{}') || {}; } catch (x) { have = {}; }
  const rows = await db.query('SELECT name, version::text AS version FROM collections'); const want = rows.filter(r => String(have[r.name] || '') !== r.version).map(r => r.name);
  const data = {}; const versions = {}; rows.forEach(r => versions[r.name] = +r.version);
  for (let i = 0; i < want.length; i += 20) { const part = await db.query('SELECT name, data FROM collections WHERE name = ANY($1::text[])', ['{' + want.slice(i, i + 20).map(n => '"' + n + '"').join(',') + '}']); part.forEach(r => data[r.name] = r.data); }
  const uv = (await db.query("SELECT coalesce(max(updated_at), 'epoch')::text AS v, count(*)::int AS n FROM users"))[0]; const usersVer = uv.v + '|' + uv.n;
  const admin = await isAdmin(u); Object.keys(data).forEach(k => { data[k] = ownView(k, data[k], u, admin); });
  const out = { versions, data, usersVer, empty: rows.length === 0 }; if (have.__users !== usersVer) out.users = (await db.query(`SELECT ${USER_COLS} FROM users ORDER BY id`)).map(pubUser);
  send(res, 200, out);
};
async function saveCollection(name, patch, u, admin) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const r = await db.query('SELECT data, version::text AS version FROM collections WHERE name = $1', [name]);
    const cur = r[0] ? r[0].data : undefined; const ver = r[0] ? r[0].version : null;
    if (PRIVATE.has(name) && !admin) patch = guardTickets(cur, patch, u);
    if (patch.kind === 'val' && patch.base != null && ver != null && String(patch.base) !== ver && kindOf(cur) === 'val') return { conflict: true, version: +ver, data: ownView(name, cur, u, admin) };
    const next = applyPatch(cur, patch); const js = JSON.stringify(next === undefined ? null : next);
    const w = ver == null
      ? await db.query('INSERT INTO collections (name, data, version, updated_by) VALUES ($1, $2::jsonb, 1, $3) ON CONFLICT (name) DO NOTHING RETURNING version::text AS version', [name, js, u.id])
      : await db.query('UPDATE collections SET data = $2::jsonb, version = version + 1, updated_at = now(), updated_by = $3 WHERE name = $1 AND version = $4::bigint RETURNING version::text AS version', [name, js, u.id, ver]);
    if (w[0]) return { version: +w[0].version, data: ownView(name, next, u, admin) };
  }
  throw Object.assign(new Error('Busy — try again'), { status: 409 });
}
function validPatch(p) { if (!p || typeof p !== 'object' || !['val', 'id', 'set', 'key'].includes(p.kind)) return false; if (p.kind === 'id') return (!p.up || Array.isArray(p.up)) && (!p.rm || Array.isArray(p.rm)); if (p.kind === 'set') return (!p.add || Array.isArray(p.add)) && (!p.rm || Array.isArray(p.rm)); if (p.kind === 'key') return (!p.set || (typeof p.set === 'object' && !Array.isArray(p.set))) && (!p.del || Array.isArray(p.del)); return true; }
R['POST /api/sync'] = async (req, res, u) => {
  if (!u) return fail(res, 401, 'Not signed in'); if (u.must_change) return fail(res, 403, 'Change your password first.');
  const b = await readBody(req, MAX_BODY); const patches = b.patches && typeof b.patches === 'object' ? b.patches : {}; const names = Object.keys(patches);
  if (names.length > 120) return fail(res, 400, 'Too many collections in one request.');
  /* an empty database (a new one, before a backup is loaded) takes nothing from a browser that still holds the old data */
  if (names.length && !(await db.query('SELECT 1 AS e FROM collections LIMIT 1')).length) return send(res, 409, { error: 'The shared database is empty — the administrator must load the first data before anything can be saved.', empty: true });
  const admin = await isAdmin(u); const results = {}; const logs = []; const acts = [];
  for (const name of names) {
    if (!NAME_RE.test(name) || FORBIDDEN.has(name)) return fail(res, 400, `Collection "${str(name, 40)}" cannot be written here.`);
    if (adminOnly(name) && !admin) return fail(res, 403, `Only the administrator can change ${name}.`);
    const p = patches[name]; if (!validPatch(p)) return fail(res, 400, `Invalid change for ${name}.`);
  }
  for (const name of names) { const p = patches[name]; try { results[name] = await saveCollection(name, p, u, admin); } catch (x) { if (x.status !== 403) throw x; const r = await db.query('SELECT data, version::text AS version FROM collections WHERE name = $1', [name]); results[name] = { denied: x.message, version: r[0] ? +r[0].version : 0, data: ownView(name, r[0] ? r[0].data : [], u, admin) }; await authLog(req, u.login, u.id, 'change-refused ' + name + ': ' + x.message, false); continue; }
    if (p.kind === 'id') { (p.up || []).forEach(x => logs.push({ c: name, o: x.i === -1 ? 'update' : 'create', r: str(x.r && x.r.id, 120) })); (p.rm || []).forEach(id => logs.push({ c: name, o: 'delete', r: str(id, 120) })); }
    else if (p.kind === 'key') { Object.keys(p.set || {}).forEach(k => logs.push({ c: name, o: 'set', r: str(k, 120) })); (p.del || []).forEach(k => logs.push({ c: name, o: 'delete', r: str(k, 120) })); }
    else if (p.kind === 'set') { logs.push({ c: name, o: 'add ' + (p.add || []).length + ' / remove ' + (p.rm || []).length, r: '' }); if (name === 'audit') (p.add || []).forEach(a => a && typeof a === 'object' && acts.push({ t: str(a.t, 40), who: str(a.who, 160), what: str(a.what, 2000), pid: str(a.pid, 40), type: str(a.type, 60) })); }
    else logs.push({ c: name, o: 'replace', r: '' });
  }
  if (logs.length) await db.query('INSERT INTO change_log (user_id, user_name, collection, op, ref, ip) SELECT $1, $2, x.c, x.o, x.r, $3 FROM jsonb_to_recordset($4::jsonb) AS x(c text, o text, r text) RETURNING id', [u.id, u.name, ipOf(req), JSON.stringify(logs.slice(0, 5000))]);
  if (acts.length) await db.query('INSERT INTO activity_log (user_id, who, what, pid, type, app_time) SELECT $1, x.who, x.what, x.pid, x.type, x.t FROM jsonb_to_recordset($2::jsonb) AS x(t text, who text, what text, pid text, type text) RETURNING id', [u.id, JSON.stringify(acts.slice(0, 2000))]);
  send(res, 200, { results });
};
/* images for support issues: upload (JSON with base64), view (only the uploader, the person who raised the issue, or the administrator) */
const MAX_IMG = 3 * 1024 * 1024;
const magicOk = (b, mime) => mime === 'image/jpeg' ? b[0] === 0xFF && b[1] === 0xD8 : mime === 'image/png' ? b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) : mime === 'image/gif' ? b.slice(0, 4).toString('latin1') === 'GIF8' : mime === 'image/webp' ? b.slice(0, 4).toString('latin1') === 'RIFF' && b.slice(8, 12).toString('latin1') === 'WEBP' : false;
R['POST /api/att'] = async (req, res, u) => {
  if (!u) return fail(res, 401, 'Not signed in'); if (u.must_change) return fail(res, 403, 'Change your password first.');
  const b = await readBody(req, Math.ceil(MAX_IMG * 1.4) + 4096); const mime = String(b.type || ''); const ticket = str(b.ticket, 40);
  if (!IMG_MIME.includes(mime)) return fail(res, 415, 'Only JPG, PNG, WebP or GIF images can be attached.'); if (!/^[A-Za-z0-9_-]{1,40}$/.test(ticket)) return fail(res, 400, 'Which issue is this for?');
  const buf = Buffer.from(String(b.data || ''), 'base64'); if (!buf.length) return fail(res, 400, 'Empty image.'); if (buf.length > MAX_IMG) return fail(res, 413, 'The image is larger than 3 MB.'); if (!magicOk(buf, mime)) return fail(res, 415, 'This file is not a valid image.');
  const cnt = (await db.query('SELECT count(*)::int AS n FROM attachments WHERE owner_id = $1 AND created_at > now() - interval \'1 hour\'', [u.id]))[0].n; if (cnt >= 60) return fail(res, 429, 'Too many images in the last hour. Try again later.');
  const id = crypto.randomBytes(18).toString('base64url');
  await db.query("INSERT INTO attachments (id, owner_id, ticket_id, name, mime, size, data) VALUES ($1, $2, $3, $4, $5, $6, decode($7, 'base64')) RETURNING id", [id, u.id, ticket, str(b.name, 120), mime, buf.length, buf.toString('base64')]);
  await db.query('INSERT INTO change_log (user_id, user_name, collection, op, ref, ip) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id', [u.id, u.name, 'attachments', 'upload ' + buf.length + ' bytes', ticket, ipOf(req)]);
  send(res, 200, { id, name: str(b.name, 120), type: mime, size: buf.length });
};
R['GET /api/att/:id'] = async (req, res, u, id) => {
  if (!u) return fail(res, 401, 'Not signed in');
  const r = (await db.query("SELECT owner_id, ticket_id, name, mime, encode(data, 'base64') AS b64 FROM attachments WHERE id = $1", [id]))[0]; if (!r) return fail(res, 404, 'Not found');
  let ok = r.owner_id === u.id || await isAdmin(u);
  if (!ok) { const t = await db.query("SELECT 1 AS e FROM collections c, jsonb_array_elements(CASE WHEN jsonb_typeof(c.data) = 'array' THEN c.data ELSE '[]'::jsonb END) x WHERE c.name = 'tickets' AND x->>'id' = $1 AND x->>'uid' = $2", [r.ticket_id, u.id]); ok = t.length > 0; }
  if (!ok) return fail(res, 404, 'Not found');
  const buf = Buffer.from(r.b64, 'base64');
  res.writeHead(200, Object.assign({}, SEC_HEADERS, { 'Content-Type': r.mime, 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=86400', 'Content-Disposition': 'inline; filename="' + String(r.name || 'image').replace(/[^\w.\- ]/g, '_') + '"', 'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'" })); res.end(buf);
};
/* documents attached to Sales & CRM records (booking documents, the registered agreement, loan papers, change-request drawings):
   a PDF or an image up to 10 MB, kept in the attachments table under a reference such as "bk:BK/VB2501/001".
   Site-visit photos use "vs:<visit>", floor plans of a project "fp:<project>". Opened by the sales, accounts and administrator roles; change-request files ("cr:") also by the construction team. */
const MAX_DOC = 10 * 1024 * 1024; const DOC_MIME = IMG_MIME.concat(['application/pdf']);
const DOC_REF = /^(bk|cr|ln|vs|fp):[A-Za-z0-9_\/.-]{1,60}$/;
const DOC_ROLES = ['MD', 'Sales Manager', 'Sales Executive', 'Accounts'], CR_ROLES = ['PM – Civil', 'Project Planning Head', 'Site Engineer', 'PMC', 'PM – Commercial'];
const docMagic = (b, mime) => mime === 'application/pdf' ? b.slice(0, 5).toString('latin1') === '%PDF-' : magicOk(b, mime);
const docRead = async (u, ref) => DOC_ROLES.includes(u.role) || (ref.startsWith('cr:') && CR_ROLES.includes(u.role)) || await isAdmin(u);
R['POST /api/doc'] = async (req, res, u) => {
  if (!u) return fail(res, 401, 'Not signed in'); if (u.must_change) return fail(res, 403, 'Change your password first.');
  const b = await readBody(req, Math.ceil(MAX_DOC * 1.4) + 4096); const mime = String(b.type || ''); const ref = str(b.ref, 64);
  if (!DOC_MIME.includes(mime)) return fail(res, 415, 'Only PDF, JPG, PNG, WebP or GIF files can be attached.'); if (!DOC_REF.test(ref)) return fail(res, 400, 'Which record is this file for?');
  if (!(await docRead(u, ref))) return fail(res, 403, 'Your role cannot attach files here.');
  const buf = Buffer.from(String(b.data || ''), 'base64'); if (!buf.length) return fail(res, 400, 'Empty file.'); if (buf.length > MAX_DOC) return fail(res, 413, 'The file is larger than 10 MB.'); if (!docMagic(buf, mime)) return fail(res, 415, 'This file is not a valid PDF or image.');
  const cnt = (await db.query('SELECT count(*)::int AS n FROM attachments WHERE owner_id = $1 AND created_at > now() - interval \'1 hour\'', [u.id]))[0].n; if (cnt >= 120) return fail(res, 429, 'Too many files in the last hour. Try again later.');
  const id = crypto.randomBytes(18).toString('base64url');
  await db.query("INSERT INTO attachments (id, owner_id, ticket_id, name, mime, size, data) VALUES ($1, $2, $3, $4, $5, $6, decode($7, 'base64')) RETURNING id", [id, u.id, ref, str(b.name, 120), mime, buf.length, buf.toString('base64')]);
  await db.query('INSERT INTO change_log (user_id, user_name, collection, op, ref, ip) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id', [u.id, u.name, 'attachments', 'document ' + buf.length + ' bytes', ref, ipOf(req)]);
  send(res, 200, { id, name: str(b.name, 120), type: mime, size: buf.length });
};
R['GET /api/doc/:id'] = async (req, res, u, id) => {
  if (!u) return fail(res, 401, 'Not signed in');
  const r = (await db.query("SELECT ticket_id, name, mime, encode(data, 'base64') AS b64 FROM attachments WHERE id = $1", [id]))[0];
  if (!r || !DOC_REF.test(r.ticket_id) || !(await docRead(u, r.ticket_id))) return fail(res, 404, 'Not found');
  const buf = Buffer.from(r.b64, 'base64'); const fn = String(r.name || 'document').replace(/[^\w.\- ]/g, '_');
  res.writeHead(200, Object.assign({}, SEC_HEADERS, { 'Content-Type': r.mime, 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=86400', 'Content-Disposition': 'inline; filename="' + fn + '"', 'Content-Security-Policy': r.mime === 'application/pdf' ? "default-src 'none'; frame-ancestors 'self'" : "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'", 'X-Frame-Options': 'SAMEORIGIN' })); res.end(buf);
};
/* first upload of the app data into an empty database (administrator only) */
R['POST /api/bootstrap'] = async (req, res, u) => {
  if (!u) return fail(res, 401, 'Not signed in'); if (!(await isAdmin(u))) return fail(res, 403, 'Only the administrator can load the first data.'); if (u.must_change) return fail(res, 403, 'Change your password first.');
  const n = (await db.query('SELECT count(*)::int AS n FROM collections'))[0].n; if (n > 0) return fail(res, 409, 'The database already has data.');
  const b = await readBody(req, MAX_BODY); const data = b.data && typeof b.data === 'object' && !Array.isArray(b.data) ? b.data : null; if (!data) return fail(res, 400, 'No data sent.');
  const clean = {}; Object.keys(data).forEach(k => { if (NAME_RE.test(k) && !FORBIDDEN.has(k)) clean[k] = data[k]; });
  await db.query('INSERT INTO collections (name, data, version, updated_by) SELECT key, value, 1, $2 FROM jsonb_each($1::jsonb) ON CONFLICT (name) DO NOTHING RETURNING name', [JSON.stringify(clean), u.id]);
  const created = []; const users = Array.isArray(b.users) ? b.users.slice(0, 500) : [];
  for (const x of users) { const login = str(x.login, 40).toLowerCase().replace(/[^a-z0-9._-]/g, ''); if (!login || !str(x.name) || !str(x.role)) continue; if ((await db.query('SELECT 1 AS e FROM users WHERE lower(login) = $1 OR id = $2', [login, str(x.id, 40)])).length) continue;
    const t = tempPassword(); await db.query('INSERT INTO users (id, login, pw_hash, must_change, name, email, phone, role, ents, scope, locs, pids, mods, active) VALUES ($1,$2,$3,true,$4,$5,$6,$7,$8::jsonb,$9,$10::jsonb,$11::jsonb,$12::jsonb,$13) RETURNING id', [str(x.id, 40) || 'U' + crypto.randomBytes(4).toString('hex'), login, await hashPw(t), str(x.name, 120), str(x.email, 160), str(x.phone, 40), roleFix(str(x.role, 60)), JSON.stringify(arr(x.ents, 5)), ['all', 'loc', 'proj'].includes(x.scope) ? x.scope : 'all', JSON.stringify(arr(x.locs)), JSON.stringify(arr(x.pids)), Array.isArray(x.mods) ? JSON.stringify(arr(x.mods)) : null, x.active === false ? 'false' : 'true']); created.push({ login, name: str(x.name, 120), role: str(x.role, 60), tempPassword: t }); }
  const rs = b.restore && typeof b.restore === 'object' ? ` (restore from ${b.restore.from === 'backup' ? 'a full backup' : 'an export file'} of ${str(b.restore.created, 30)})` : '';
  await authLog(req, u.login, u.id, 'bootstrap ' + Object.keys(clean).length + ' collections, ' + created.length + ' users' + rs, true);
  send(res, 200, { ok: true, collections: Object.keys(clean).length, created });
};
/* users (administrator) */
/* the old sign-in role 'Sales / CRM' was split (Dec 2026); anything still sending it means the Sales Manager */
const roleFix = r => r === 'Sales / CRM' ? 'Sales Manager' : r;
function userFields(b) { return { name: str(b.name, 120).trim(), email: str(b.email, 160).trim(), phone: str(b.phone, 40).trim(), role: roleFix(str(b.role, 60).trim()), ents: arr(b.ents, 5), scope: ['all', 'loc', 'proj'].includes(b.scope) ? b.scope : 'all', locs: arr(b.locs), pids: arr(b.pids), mods: Array.isArray(b.mods) ? arr(b.mods) : null, active: b.active !== false }; }
R['GET /api/users'] = async (req, res, u) => { if (!(await isAdmin(u))) return fail(res, 403, 'Administrator only'); send(res, 200, { users: (await db.query(`SELECT ${USER_COLS} FROM users ORDER BY id`)).map(pubUser) }); };
R['POST /api/users'] = async (req, res, u) => {
  if (!(await isAdmin(u))) return fail(res, 403, 'Administrator only'); const b = await readBody(req, MAX_AUTH_BODY); const f = userFields(b); const login = str(b.login, 40).toLowerCase().replace(/[^a-z0-9._-]/g, '');
  if (!login || !f.name || !f.role) return fail(res, 400, 'User ID, name and role are needed.'); if (f.role === 'MD' && u.role !== 'MD') return fail(res, 403, 'Only the MD can create another MD.');
  if ((await db.query('SELECT 1 AS e FROM users WHERE lower(login) = $1', [login])).length) return fail(res, 409, 'This user ID is already taken.');
  const id = /^[A-Za-z0-9_-]{1,40}$/.test(str(b.id)) && !(await db.query('SELECT 1 AS e FROM users WHERE id = $1', [b.id])).length ? b.id : 'U' + crypto.randomBytes(4).toString('hex'); const t = tempPassword();
  await db.query('INSERT INTO users (id, login, pw_hash, must_change, name, email, phone, role, ents, scope, locs, pids, mods, active) VALUES ($1,$2,$3,true,$4,$5,$6,$7,$8::jsonb,$9,$10::jsonb,$11::jsonb,$12::jsonb,$13) RETURNING id', [id, login, await hashPw(t), f.name, f.email, f.phone, f.role, JSON.stringify(f.ents), f.scope, JSON.stringify(f.locs), JSON.stringify(f.pids), f.mods ? JSON.stringify(f.mods) : null, f.active ? 'true' : 'false']);
  await authLog(req, u.login, u.id, 'user-created ' + login, true); const nu = (await db.query(`SELECT ${USER_COLS} FROM users WHERE id = $1`, [id]))[0]; send(res, 200, { user: pubUser(nu), tempPassword: t });
};
R['PUT /api/users/:id'] = async (req, res, u, id) => {
  if (!(await isAdmin(u))) return fail(res, 403, 'Administrator only'); const cur = (await db.query(`SELECT ${USER_COLS} FROM users WHERE id = $1`, [id]))[0]; if (!cur) return fail(res, 404, 'No such user');
  const b = await readBody(req, MAX_AUTH_BODY); const f = userFields(Object.assign(pubUser(cur), b)); if (!f.name || !f.role) return fail(res, 400, 'Name and role are needed.');
  if ((f.role === 'MD' || cur.role === 'MD') && u.role !== 'MD' && f.role !== cur.role) return fail(res, 403, 'Only the MD can change the MD role.'); if (id === u.id && (!f.active || f.role !== cur.role)) return fail(res, 400, 'You cannot change your own role or deactivate yourself.');
  await db.query('UPDATE users SET name=$2, email=$3, phone=$4, role=$5, ents=$6::jsonb, scope=$7, locs=$8::jsonb, pids=$9::jsonb, mods=$10::jsonb, active=$11, updated_at=now() WHERE id=$1 RETURNING id', [id, f.name, f.email, f.phone, f.role, JSON.stringify(f.ents), f.scope, JSON.stringify(f.locs), JSON.stringify(f.pids), f.mods ? JSON.stringify(f.mods) : null, f.active ? 'true' : 'false']);
  if (!f.active) { await db.query('DELETE FROM sessions WHERE user_id = $1 RETURNING user_id', [id]); await db.query('DELETE FROM push_subs WHERE user_id = $1 RETURNING endpoint', [id]); } await authLog(req, u.login, u.id, 'user-updated ' + cur.login, true);
  send(res, 200, { user: pubUser((await db.query(`SELECT ${USER_COLS} FROM users WHERE id = $1`, [id]))[0]) });
};
R['POST /api/users/:id/reset'] = async (req, res, u, id) => {
  if (!(await isAdmin(u))) return fail(res, 403, 'Administrator only'); const cur = (await db.query('SELECT id, login, role FROM users WHERE id = $1', [id]))[0]; if (!cur) return fail(res, 404, 'No such user'); if (cur.role === 'MD' && u.role !== 'MD') return fail(res, 403, 'Only the MD can reset the MD password.');
  const t = tempPassword(); await db.query('UPDATE users SET pw_hash = $2, must_change = true, failed = 0, locked_until = NULL, updated_at = now() WHERE id = $1 RETURNING id', [id, await hashPw(t)]); await db.query('DELETE FROM sessions WHERE user_id = $1 RETURNING user_id', [id]);
  await authLog(req, u.login, u.id, 'password-reset ' + cur.login, true); send(res, 200, { login: cur.login, tempPassword: t });
};
R['GET /api/logs'] = async (req, res, u) => {
  if (!(await isAdmin(u))) return fail(res, 403, 'Administrator only'); const q = new URL(req.url, 'http://x').searchParams; const kind = q.get('kind'); const lim = Math.min(500, Math.max(1, +q.get('limit') || 100));
  const sql = { auth: 'SELECT at::text AS at, login, event, ok, ip FROM auth_log ORDER BY at DESC, id DESC LIMIT $1', change: 'SELECT at::text AS at, user_name, collection, op, ref, ip FROM change_log ORDER BY at DESC, id DESC LIMIT $1', activity: 'SELECT at::text AS at, who, what, pid, type FROM activity_log ORDER BY at DESC, id DESC LIMIT $1' }[kind];
  if (!sql) return fail(res, 400, 'kind must be auth, change or activity'); send(res, 200, { rows: await db.query(sql, [lim]) });
};
/* full backup (administrator): every list, users without passwords, support images, logs — one JSON file, streamed */
R['GET /api/admin/backup'] = async (req, res, u) => {
  if (!(await adminOk(res, u))) return;
  const day = (await db.query("SELECT to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS d"))[0].d; const gz = acceptsGzip(req);
  res.writeHead(200, Object.assign({}, SEC_HEADERS, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename="project-management-backup-${day}.json"` }, gz ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}));
  const out = gz ? zlib.createGzip({ level: 6 }) : res; if (gz) out.pipe(res);
  let gone = false; res.on('close', () => { if (!res.writableFinished) gone = true; }); res.on('error', () => { gone = true; }); if (gz) out.on('error', () => { gone = true; });
  try { const c = await backup.stream(db, out, { by: u.name, userCols: USER_COLS, pubUser }, () => !gone); out.end(); if (c) await authLog(req, u.login, u.id, `full backup downloaded: ${c.collections} lists, ${c.users} users, ${c.attachments} images, ${c.change + c.activity + c.auth} log entries`, true); }
  catch (e) { console.error(new Date().toISOString(), 'backup', e.stack || e.message); out.end(); } // the file then lacks "complete": true and is refused when restoring
};
/* restore of a full backup, after its lists and users went in through /api/bootstrap: images and logs in parts */
R['POST /api/admin/restore'] = async (req, res, u) => {
  if (!(await adminOk(res, u))) return;
  if (!(await backup.restoreOpen(db, u))) return fail(res, 403, 'Images and logs can be added only just after loading a full backup into an empty database.');
  const b = await readBody(req, MAX_BODY);
  const n = await backup.restorePart(db, str(b.part, 20), b.rows, { attId: ATT_ID, mimes: DOC_MIME, maxImg: MAX_DOC, magicOk: docMagic, docRef: DOC_REF });
  send(res, 200, { restored: n });
};
/* date correction: records the live app stamped with the demo date (16 Nov 2026) before 3 Dec 2026 get their real date
   (administrator only: check, apply, undo — see server/datefix.js for the rules) */
async function adminOk(res, u) { if (!(await isAdmin(u))) { fail(res, 403, 'Administrator only'); return false; } if (u.must_change) { fail(res, 403, 'Change your password first.'); return false; } return true; }
R['GET /api/admin/datefix'] = async (req, res, u) => { if (!(await adminOk(res, u))) return; send(res, 200, await datefix.preview(db)); };
R['POST /api/admin/datefix'] = async (req, res, u) => {
  if (!(await adminOk(res, u))) return; const b = await readBody(req, MAX_AUTH_BODY);
  const r = await datefix.apply(db, u, str(b.hash, 64), ipOf(req)); if (r.changed) return fail(res, 409, 'The data changed since the check. Check again, then apply.');
  await authLog(req, u.login, u.id, 'date correction applied: ' + r.applied + ' values', true); send(res, 200, r);
};
R['POST /api/admin/datefix/undo'] = async (req, res, u) => {
  if (!(await adminOk(res, u))) return; const r = await datefix.undo(db, u, ipOf(req)); if (r.none) return fail(res, 404, 'There is no date correction to undo.');
  await authLog(req, u.login, u.id, 'date correction undone: ' + r.undone + ' values', true); send(res, 200, r);
};

/* ---------- static files (only the app's own public files) ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json' };
const PUBLIC = [/^\/$/, /^\/index\.html$/, /^\/sw\.js$/, /^\/manifest\.webmanifest$/, /^\/icons\/[A-Za-z0-9_-]+\.png$/, /^\/favicon\.ico$/];
/* each file is read and compressed once (brotli and gzip), then served with an ETag: a phone that already has the current version gets a tiny "not modified" reply */
const gzipA = promisify(zlib.gzip), brotliA = promisify(zlib.brotliCompress); const STATIC = new Map();
async function staticFile(f) {
  const st = await fs.promises.stat(f); const c = STATIC.get(f); if (c && c.mtime === st.mtimeMs && c.size === st.size) return c;
  const buf = await fs.promises.readFile(f); const ent = { mtime: st.mtimeMs, size: st.size, buf, etag: 'W/"' + crypto.createHash('sha256').update(buf).digest('base64url').slice(0, 32) + '"' };
  if (/\.(html|js|webmanifest|json|svg|ico)$/.test(f) && buf.length > 1024) { [ent.gz, ent.br] = await Promise.all([gzipA(buf, { level: 9 }), brotliA(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 10, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length } })]); }
  STATIC.set(f, ent); return ent;
}
async function serveStatic(req, res, pathname) {
  if (!PUBLIC.some(r => r.test(pathname))) { res.writeHead(404, Object.assign({ 'Content-Type': 'text/plain' }, SEC_HEADERS)); return res.end('Not found'); }
  const f = path.resolve(ROOT, '.' + (pathname === '/' ? '/index.html' : pathname)); if (!f.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  let ent; try { ent = await staticFile(f); } catch (err) { res.writeHead(404, SEC_HEADERS); return res.end('Not found'); }
  const ext = path.extname(f); const h = Object.assign({ 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' || pathname === '/sw.js' ? 'no-cache' : 'public, max-age=86400', ETag: ent.etag }, SEC_HEADERS);
  if (pathname === '/sw.js') h['Service-Worker-Allowed'] = '/'; if (isHttps(req)) h['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'; if (ent.gz) h.Vary = 'Accept-Encoding';
  const inm = String(req.headers['if-none-match'] || ''); if (inm && inm.split(',').some(t => t.trim().replace(/^W\//, '') === ent.etag.replace(/^W\//, ''))) { res.writeHead(304, h); return res.end(); }
  const enc = String(req.headers['accept-encoding'] || ''); let body = ent.buf;
  if (ent.br && /\bbr\b/.test(enc)) { body = ent.br; h['Content-Encoding'] = 'br'; } else if (ent.gz && /\bgzip\b/.test(enc)) { body = ent.gz; h['Content-Encoding'] = 'gzip'; }
  h['Content-Length'] = body.length; res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : body);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local'); const p = url.pathname;
  try {
    if (!p.startsWith('/api/')) { if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, SEC_HEADERS); return res.end(); } return await serveStatic(req, res, p); }
    if (req.method !== 'GET') { // CSRF: same-origin requests from the app only
      if (req.headers['x-pm'] !== '1') return fail(res, 403, 'Missing request header');
      const origin = req.headers.origin; if (origin) { const host = req.headers['x-forwarded-host'] && TRUST_PROXY ? req.headers['x-forwarded-host'] : req.headers.host; try { if (new URL(origin).host !== host) return fail(res, 403, 'Cross-site request blocked'); } catch (x) { return fail(res, 403, 'Bad origin'); } }
      if (!/^application\/json/.test(String(req.headers['content-type'] || ''))) return fail(res, 415, 'JSON only');
    }
    let key = req.method + ' ' + p, id = null; if (!R[key]) { const m = p.match(/^\/api\/users\/([A-Za-z0-9_-]{1,40})(\/reset)?$/); if (m) { id = m[1]; key = req.method + ' /api/users/:id' + (m[2] || ''); } const ma = p.match(/^\/api\/att\/([A-Za-z0-9_-]{16,64})$/); if (ma) { id = ma[1]; key = req.method + ' /api/att/:id'; } const md = p.match(/^\/api\/doc\/([A-Za-z0-9_-]{16,64})$/); if (md) { id = md[1]; key = req.method + ' /api/doc/:id'; } }
    const h = R[key]; if (!h) return fail(res, 404, 'Not found');
    const u = key === 'POST /api/login' || key === 'GET /api/health' ? null : await currentUser(req);
    await h(req, res, u, id);
  } catch (e) { const code = e.status || 500; if (code >= 500) console.error(new Date().toISOString(), req.method, p, e.stack || e.message); if (!res.headersSent) fail(res, code, code >= 500 ? 'Server error — try again' : e.message, code === 413 ? { Connection: 'close' } : undefined); else res.end(); }
});
server.requestTimeout = 120000; server.headersTimeout = 30000;

async function start() {
  await migrate(db); DUMMY_HASH = await hashPw(crypto.randomBytes(12).toString('hex'));
  const n = (await db.query('SELECT count(*)::int AS n FROM users'))[0].n;
  if (!n) { let pw = process.env.ADMIN_INITIAL_PASSWORD || ''; let shown = false; if (pwProblem(pw, 'admin')) { pw = tempPassword(); shown = true; }
    await db.query("INSERT INTO users (id, login, pw_hash, must_change, name, role, ents, scope) VALUES ('U1', 'admin', $1, true, 'Director', 'MD', '[\"EPC\",\"INH\"]'::jsonb, 'all') RETURNING id", [await hashPw(pw)]);
    console.log(shown ? `First administrator created. User ID: admin  Temporary password: ${pw}  (shown once — change it at first sign-in)` : 'First administrator created with ADMIN_INITIAL_PASSWORD. User ID: admin (change the password at first sign-in).'); }
  await db.query("DELETE FROM sessions WHERE expires_at < now() RETURNING user_id");
  if (process.env.PUSH_OFF !== '1') push.start(db);
  server.listen(PORT, () => console.log(`Project Management server on port ${PORT}`));
}
if (require.main === module) start().catch(e => { console.error('Start failed:', e.message); process.exit(1); });
module.exports = { start, server, hashPw, checkPw, pwProblem };
