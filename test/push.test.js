'use strict';
/* Phone notifications: encryption a browser can read, the VAPID signature, safe endpoints, and which leads are late.
   No database needed (a small in-memory stand-in answers the few queries). Run: node --test test/push.test.js */
const test = require('node:test'); const assert = require('node:assert'); const crypto = require('crypto');
const push = require('../server/push');
const b64u = b => Buffer.from(b).toString('base64url');

/* the browser side of RFC 8291, to check the server's message decrypts */
function browserDecrypt(ua, auth, body) {
  const salt = body.subarray(0, 16), idlen = body[20], asPub = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
  const shared = ua.computeSecret(asPub);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, auth, Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), asPub]), 32));
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(ct.subarray(ct.length - 16));
  const pt = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]); assert.strictEqual(pt[pt.length - 1], 2); return pt.subarray(0, pt.length - 1).toString('utf8');
}

test('a message is encrypted so only the subscribed browser can read it', () => {
  const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = crypto.randomBytes(16);
  const msg = JSON.stringify({ title: 'First call overdue: Nitin Gedam', url: '/#sales/lead/LD-318' });
  const body = push.encrypt({ p256dh: b64u(ua.getPublicKey()), auth: b64u(auth) }, msg);
  assert.strictEqual(body.readUInt32BE(16), 4096); assert.strictEqual(body[20], 65);
  assert.strictEqual(browserDecrypt(ua, auth, body), msg);
  const other = crypto.createECDH('prime256v1'); other.generateKeys();
  assert.throws(() => browserDecrypt(other, auth, body));
});

test('only the browser makers\' push services are accepted as an address', () => {
  assert.ok(push.endpointOk('https://fcm.googleapis.com/fcm/send/abc'));
  assert.ok(push.endpointOk('https://web.push.apple.com/QAbc'));
  assert.ok(push.endpointOk('https://updates.push.services.mozilla.com/wpush/v2/x'));
  assert.ok(!push.endpointOk('http://fcm.googleapis.com/x'));
  assert.ok(!push.endpointOk('https://evil.example.com/fcm.googleapis.com'));
  assert.ok(!push.endpointOk('https://fcm.googleapis.com:8443/x'));
  assert.ok(!push.endpointOk('https://169.254.169.254/latest'));
});

/* in-memory stand-in for the few queries push.js makes */
function fakeDb(data) {
  const sent = new Set(), keys = [];
  return {
    query: async (sql, p = []) => {
      if (/FROM collections/.test(sql)) return data[p[0]] ? [{ data: data[p[0]] }] : [];
      if (/SELECT pub, priv FROM push_keys/.test(sql)) return keys.slice(0, 1);
      if (/INSERT INTO push_keys/.test(sql)) { keys.push({ pub: p[0], priv: p[1] }); return [{ id: 1 }]; }
      if (/SELECT 1 AS x FROM push_subs/.test(sql)) return [{ x: 1 }];
      if (/FROM users u/.test(sql)) return data.__users;
      if (/INSERT INTO push_sent/.test(sql)) { if (sent.has(p[0])) return []; sent.add(p[0]); return [{ key: p[0] }]; }
      if (/SELECT endpoint, p256dh, auth FROM push_subs/.test(sql)) { (data.__msgs[p[0]] = data.__msgs[p[0]] || []); return []; }
      return [];
    },
  };
}

test('late first calls: same rule as the app, quiet hours, one message per lead and person', async () => {
  const data = {
    crmCfg: { set: { slaHrs: 2 } }, projects: [{ id: 'P5', ent: 'INH' }, { id: 'P1', ent: 'EPC' }],
    leads: [
      { id: 'LD-1', name: 'A', owner: 'Sandesh Kamble', pid: 'P5', stage: 'New', at: '2026-12-13 09:00' }, // late at 11:00
      { id: 'LD-2', name: 'B', owner: 'Sandesh Kamble', pid: 'P5', stage: 'New', at: '2026-12-13 10:30' }, // not yet late
      { id: 'LD-3', name: 'C', owner: 'Sandesh Kamble', pid: 'P5', stage: 'New', at: '2026-12-13 08:00' }, // called
      { id: 'LD-4', name: 'D', owner: 'Priya', pid: 'P5', stage: 'Qualified', at: '2026-12-13 08:00' }, // moved on
      { id: 'LD-5', name: 'E', owner: 'Priya', pid: 'P5', stage: 'New', at: '2026-12-01 08:00' }, // too old
      { id: 'LD-6', name: 'F', owner: 'Priya', pid: 'P1', stage: 'New', at: '2026-12-13 08:00' }, // not Vardan
    ],
    crmActs: [{ lead: 'LD-3', type: 'Call' }],
    __users: [{ id: 'U5', name: 'Sandesh Kamble', role: 'Sales Executive', ents: ['INH'] }, { id: 'U6', name: 'Rohit', role: 'Sales Manager', ents: ['INH'] }, { id: 'U7', name: 'Site', role: 'Site Engineer', ents: ['EPC'] }],
    __msgs: {},
  };
  const db = fakeDb(data);
  const r = await push.lateLeads(db, '2026-12-13 11:30');
  assert.deepStrictEqual(r.late.map(l => l.id), ['LD-1']); assert.strictEqual(r.quiet, false);
  assert.strictEqual((await push.lateLeads(db, '2026-12-13 22:00')).quiet, true);
  assert.strictEqual((await push.lateLeads(db, '2026-12-14 07:59')).quiet, true);
  assert.strictEqual((await push.tick(db, { now: '2026-12-13 22:00' })).sent, 0); assert.deepStrictEqual(Object.keys(data.__msgs), []);
  await push.tick(db, { now: '2026-12-13 11:30' });
  assert.deepStrictEqual(Object.keys(data.__msgs).sort(), ['U5', 'U6']); // owner and Sales Manager; not the site engineer
  data.__msgs = {}; await push.tick(db, { now: '2026-12-13 11:31' });
  assert.deepStrictEqual(Object.keys(data.__msgs), []); // already sent: not again
});
