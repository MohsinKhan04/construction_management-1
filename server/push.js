'use strict';
/* Phone notifications (Web Push) for Vardan's first-call reminders.
   A lead that has not had its first call within the first-call time (Sales & CRM settings: slaHrs, default 2 hours)
   is sent to its owner's phones and to the Sales Manager's phones, once per lead and person. Outside the working hours
   in the settings (pushFrom–pushTo, default 8 am to 9 pm India time) nothing is sent; the reminders go out at the start of the next day.
   Standard Web Push (RFC 8291 encryption, RFC 8292 VAPID sign-in) with Node's own crypto — no extra package.
   The VAPID key pair comes from VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY on the server or is made once and kept in the
   database (push_keys). The private key is never sent to a browser, logged or put in a backup. */
const crypto = require('crypto'); const https = require('https');

const b64u = b => Buffer.from(b).toString('base64url');
const unb64u = s => Buffer.from(String(s), 'base64url');
/* only the browser makers' push services: a subscription can never make the server call any other address */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[a-z0-9.-]*\.push\.apple\.com$/, /^[a-z0-9.-]*\.notify\.windows\.com$/, /^[a-z0-9.-]*\.push\.services\.mozilla\.com$/];
function endpointOk(ep) { try { const u = new URL(String(ep)); return u.protocol === 'https:' && !u.port && String(ep).length <= 1000 && PUSH_HOSTS.some(r => r.test(u.hostname)); } catch (x) { return false; } }

let KEYS = null;
function keyObjects(pub, priv) {
  const P = unb64u(pub); if (P.length !== 65 || P[0] !== 4) throw new Error('VAPID public key is not a P-256 key');
  const jwk = { kty: 'EC', crv: 'P-256', x: b64u(P.subarray(1, 33)), y: b64u(P.subarray(33)), d: String(priv) };
  return { pub, key: crypto.createPrivateKey({ key: jwk, format: 'jwk' }) };
}
async function keys(db) {
  if (KEYS) return KEYS;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return (KEYS = keyObjects(process.env.VAPID_PUBLIC_KEY.trim(), process.env.VAPID_PRIVATE_KEY.trim()));
  let r = (await db.query('SELECT pub, priv FROM push_keys WHERE id = 1'))[0];
  if (!r) {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }); const j = publicKey.export({ format: 'jwk' });
    const pub = b64u(Buffer.concat([Buffer.from([4]), unb64u(j.x), unb64u(j.y)])), priv = privateKey.export({ format: 'jwk' }).d;
    await db.query('INSERT INTO push_keys (id, pub, priv) VALUES (1, $1, $2) ON CONFLICT (id) DO NOTHING RETURNING id', [pub, priv]);
    r = (await db.query('SELECT pub, priv FROM push_keys WHERE id = 1'))[0];
  }
  return (KEYS = keyObjects(r.pub, r.priv));
}

/* RFC 8291: the message is encrypted for the one browser that subscribed (only it can read it) */
function encrypt(sub, text) {
  const uaPub = unb64u(sub.p256dh), auth = unb64u(sub.auth); if (uaPub.length !== 65 || auth.length < 16) throw new Error('bad subscription keys');
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys(); const asPub = ecdh.getPublicKey(); const shared = ecdh.computeSecret(uaPub);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, auth, Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub]), 32));
  const salt = crypto.randomBytes(16);
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce); const body = Buffer.concat([c.update(Buffer.concat([Buffer.from(text, 'utf8'), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head[20] = 65;
  return Buffer.concat([head, asPub, body]);
}
/* RFC 8292: a short signed note that says the message comes from this server */
function vapid(k, endpoint, contact) {
  const aud = new URL(endpoint).origin; const h = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const p = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contact }));
  const sig = crypto.sign('sha256', Buffer.from(h + '.' + p), { key: k.key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${h}.${p}.${b64u(sig)}, k=${k.pub}`;
}
function post(endpoint, headers, body) {
  return new Promise(ok => {
    const rq = https.request(endpoint, { method: 'POST', headers: Object.assign({ 'Content-Length': body.length }, headers), timeout: 15000 }, r => { r.resume(); r.on('end', () => ok(r.statusCode)); });
    rq.on('timeout', () => rq.destroy(new Error('timeout'))); rq.on('error', () => ok(0)); rq.end(body);
  });
}
/* sends one message to every phone of one person; removes subscriptions the push service says are gone */
async function sendTo(db, userId, msg, contact) {
  const k = await keys(db); const subs = await db.query('SELECT endpoint, p256dh, auth FROM push_subs WHERE user_id = $1', [userId]); let sent = 0;
  for (const s of subs) {
    if (!endpointOk(s.endpoint)) continue;
    let code = 0; try { code = await post(s.endpoint, { 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', TTL: '43200', Urgency: 'high', Topic: String(msg.tag || 'pm').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || 'pm', Authorization: vapid(k, s.endpoint, contact) }, encrypt(s, JSON.stringify(msg))); } catch (x) { code = 0; }
    if (code >= 200 && code < 300) { sent++; await db.query('UPDATE push_subs SET last_ok = now(), fails = 0 WHERE endpoint = $1 RETURNING endpoint', [s.endpoint]); }
    else if (code === 404 || code === 410) await db.query('DELETE FROM push_subs WHERE endpoint = $1 RETURNING endpoint', [s.endpoint]);
    else await db.query('UPDATE push_subs SET fails = fails + 1 WHERE endpoint = $1 RETURNING fails', [s.endpoint]);
  }
  await db.query('DELETE FROM push_subs WHERE fails >= 20 RETURNING endpoint');
  return { phones: subs.length, sent };
}

/* ---------- which first calls are late (same rule as the app: slaLate in src/crm.js) ---------- */
const istNow = () => { const d = new Date(Date.now() + 330 * 60000); return d.toISOString().slice(0, 16).replace('T', ' '); }; // India time, 'YYYY-MM-DD HH:MM'
function addMin(ts, m) { const d = new Date(String(ts).slice(0, 16).replace(' ', 'T') + ':00Z'); if (isNaN(d)) return null; return new Date(d.getTime() + m * 60000).toISOString().slice(0, 16).replace('T', ' '); }
const SET_DEF = { slaHrs: 2, pushFrom: 8, pushTo: 21 };
async function coll(db, name) { const r = (await db.query('SELECT data FROM collections WHERE name = $1', [name]))[0]; return r ? r.data : null; }
/* the background job keeps what it read in memory and asks the database only for the (tiny) version numbers;
   a list is downloaded again only when somebody has changed it */
const NEEDED = ['crmCfg', 'leads', 'crmActs', 'projects'];
async function collCached(db, cache) {
  const vs = await db.query('SELECT name, version::text AS v FROM collections WHERE name = ANY($1::text[])', ['{' + NEEDED.join(',') + '}']); const out = {};
  for (const n of NEEDED) { const r = vs.find(x => x.name === n); if (!r) { delete cache[n]; out[n] = null; continue; }
    if (!cache[n] || cache[n].v !== r.v) { const d = await coll(db, n); cache[n] = { v: r.v, d }; } out[n] = cache[n].d; }
  return out;
}
async function lateLeads(db, now, cache) {
  const C = cache ? await collCached(db, cache) : null; const get = n => C ? C[n] : coll(db, n);
  const cfg = (await get('crmCfg')) || {}; const set = Object.assign({}, SET_DEF, (cfg && cfg.set) || {});
  const h = Math.max(0.25, +set.slaHrs || 2), from = Math.max(0, Math.min(23, +set.pushFrom)), to = Math.max(1, Math.min(24, +set.pushTo));
  const hour = +now.slice(11, 13); const quiet = from < to ? (hour < from || hour >= to) : (hour < from && hour >= to);
  const leads = (await get('leads')) || [], acts = (await get('crmActs')) || [], projects = (await get('projects')) || [];
  if (!Array.isArray(leads) || !leads.length) return { quiet, h, late: [] };
  const called = new Set((Array.isArray(acts) ? acts : []).filter(a => a && a.type === 'Call').map(a => a.lead));
  const inh = new Set((Array.isArray(projects) ? projects : []).filter(p => p && p.ent === 'INH').map(p => p.id));
  const since = addMin(now, -3 * 24 * 60); // only leads of the last 3 days: switching notifications on never brings old leads
  const late = leads.filter(l => l && l.id && l.at && l.owner && (!l.pid || inh.has(l.pid)) && (l.stage === 'New') && !called.has(l.id)
    && String(l.at).slice(0, 16) >= since && (addMin(l.at, h * 60) || '9999') < now);
  return { quiet, h, late };
}
const hrsTxt = h => h === 1 ? '1 hour' : (Number.isInteger(h) ? h : h.toFixed(1)) + ' hours';
/* runs every minute: one notification per person with the leads that turned late since the last one */
async function tick(db, opt = {}) {
  if (!(await db.query('SELECT 1 AS x FROM push_subs LIMIT 1')).length) { HAS_SUBS = false; return { sent: 0 }; }
  const now = opt.now || istNow(); const { quiet, h, late } = await lateLeads(db, now, opt.cache); if (quiet || !late.length) return { sent: 0, quiet };
  const users = await db.query("SELECT u.id, u.name, u.role, u.ents FROM users u WHERE u.active AND EXISTS (SELECT 1 FROM push_subs s WHERE s.user_id = u.id)");
  const inh = u => !Array.isArray(u.ents) || !u.ents.length || u.ents.includes('INH');
  let sent = 0;
  for (const u of users.filter(inh)) {
    const mine = late.filter(l => l.owner === u.name), other = u.role === 'Sales Manager' ? late.filter(l => l.owner !== u.name) : [];
    const fresh = [];
    for (const l of mine.concat(other)) { const r = await db.query('INSERT INTO push_sent (key, user_id) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING RETURNING key', ['sla:' + l.id + ':' + u.id, u.id]); if (r.length) fresh.push(l); }
    if (!fresh.length) continue;
    const own = fresh.filter(l => l.owner === u.name), names = fresh.slice(0, 3).map(l => l.name || l.id).join(', ') + (fresh.length > 3 ? ' and ' + (fresh.length - 3) + ' more' : '');
    const msg = fresh.length === 1
      ? { title: 'First call overdue: ' + (fresh[0].name || fresh[0].id), body: (own.length ? 'Your lead' : fresh[0].owner + "'s lead") + ' has not been called within ' + hrsTxt(h) + ' of being added. Tap to open it.', url: '/#sales/lead/' + encodeURIComponent(fresh[0].id), tag: 'sla-' + fresh[0].id }
      : { title: fresh.length + ' leads not called within ' + hrsTxt(h), body: names + (own.length === fresh.length ? '' : ' (' + (fresh.length - own.length) + ' of them other people\'s)') + '. Tap to see the list.', url: '/#sales/pipe', tag: 'sla-list' };
    const r = await sendTo(db, u.id, msg, opt.contact || 'mailto:noreply@example.com'); sent += r.sent;
  }
  await db.query("DELETE FROM push_sent WHERE at < now() - interval '30 days' RETURNING key");
  return { sent };
}
let T = null, busy = false, CONTACT = null;
/* Keeping the database asleep (Neon charges for the time it is awake and for what is downloaded):
   - the job does not touch the database at all while nobody has switched phone notifications on (HAS_SUBS),
   - nor outside the working hours set in Sales & CRM (default 8 am – 9 pm India time; the hours are remembered from the last read),
   - and otherwise it looks only every PUSH_EVERY_MIN minutes (default 10; the first-call time is 2 hours, so a few minutes make no difference). */
let HAS_SUBS = null, HOURS = { from: 8, to: 21 }; const CACHE = {};
const noteSub = () => { HAS_SUBS = true; };
const everyMs = () => Math.max(1, Math.min(60, +process.env.PUSH_EVERY_MIN || 10)) * 60000;
const inHours = now => { const hour = +now.slice(11, 13), f = HOURS.from, t = HOURS.to; return f < t ? hour >= f && hour < t : hour >= f || hour < t; };
async function job(db) {
  if (HAS_SUBS === null) HAS_SUBS = (await db.query('SELECT 1 AS x FROM push_subs LIMIT 1')).length > 0;
  if (!HAS_SUBS || !inHours(istNow())) return;
  const r = await tick(db, { contact: CONTACT || undefined, cache: CACHE });
  const c = CACHE.crmCfg && CACHE.crmCfg.d && CACHE.crmCfg.d.set; if (c) { const f = +c.pushFrom, t = +c.pushTo; HOURS = { from: Number.isFinite(f) ? Math.max(0, Math.min(23, f)) : 8, to: Number.isFinite(t) ? Math.max(1, Math.min(24, t)) : 21 }; }
  return r;
}
function start(db) {
  if (T) return; T = setInterval(async () => { if (busy) return; busy = true; try { await job(db); } catch (x) { console.error(new Date().toISOString(), 'push', x.message); } busy = false; }, everyMs()); if (T.unref) T.unref();
}
/* the app's own https address is the contact the push services see (never a person's email) */
const setContact = host => { if (!CONTACT && host && /^[A-Za-z0-9.-]+(:\d+)?$/.test(host)) CONTACT = 'https://' + host; };
module.exports = { noteSub, keys, endpointOk, encrypt, sendTo, tick, lateLeads, start, setContact, istNow, contact: () => CONTACT || 'mailto:noreply@example.com' };
