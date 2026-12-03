'use strict';
/* Full backup and restore through the server: download everything, empty the database, load the backup back
   (lists and users through the first load, then images and logs in parts) and compare; administrator only.
   Use a NEW, EMPTY database: PM_DB_DRIVER=psql DATABASE_URL=postgres://…/empty_test_db node --test test/backup.test.js */
const test = require('node:test'); const assert = require('node:assert'); const { spawn } = require('child_process'); const path = require('path');
const { createDb } = require('../server/db');
const PORT = 3800 + Math.floor(Math.random() * 90); const BASE = `http://127.0.0.1:${PORT}`; let srv, log = '';
const db = createDb(process.env.DATABASE_URL);
async function call(j, method, p, body) { const h = { 'Content-Type': 'application/json', 'X-PM': '1' }; if (j && j.c) h.Cookie = j.c; const r = await fetch(BASE + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get('set-cookie'); if (j && sc) j.c = sc.split(';')[0]; const t = await r.text(); let b = null; try { b = JSON.parse(t); } catch (x) { b = t; } return { s: r.status, b, h: r.headers }; }
test.before(async () => {
  srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT), ADMIN_INITIAL_PASSWORD: 'FirstBoss2026' }) });
  srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
  for (let i = 0; i < 60; i++) { try { const r = await fetch(BASE + '/api/health'); if (r.ok) return; } catch (x) { /* starting */ } await new Promise(r => setTimeout(r, 250)); }
  throw new Error('server did not start: ' + log);
});
test.after(() => { srv.kill(); });
const A = { c: '' }, S = { c: '' }, S2 = { c: '' };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

test('full backup: download, restore into an empty database, compare', async () => {
  let r = await call(A, 'POST', '/api/login', { login: 'admin', password: 'FirstBoss2026' }); assert.strictEqual(r.s, 200);
  r = await call(A, 'POST', '/api/password', { current: 'FirstBoss2026', next: 'Strong#Pass2026' }); assert.strictEqual(r.s, 200);
  const data = { projects: [{ id: 'P1', name: 'Demo', start: '2026-04-01' }], tickets: [{ id: 'TK-1', uid: 'U6', t: 'Crack in slab', st: 'Open' }], approvals: [{ id: 'AP-1', status: 'Pending', t: 'Indent ₹ 12,000 — “cement”' }] };
  r = await call(A, 'POST', '/api/bootstrap', { data, users: [{ id: 'U6', login: 'se1', name: 'Site Eng', role: 'Site Engineer', ents: ['EPC'], email: 'se@example.com' }, { id: 'U7', login: 'old1', name: 'Left Company', role: 'Store Keeper', ents: ['INH'], active: false }] }); assert.strictEqual(r.s, 200);
  const tp = r.b.created.find(c => c.login === 'se1').tempPassword;
  r = await call(S, 'POST', '/api/login', { login: 'se1', password: tp }); assert.strictEqual(r.s, 200);
  r = await call(S, 'POST', '/api/password', { current: tp, next: 'SiteWork2026' }); assert.strictEqual(r.s, 200);
  r = await call(S, 'POST', '/api/att', { ticket: 'TK-1', name: 'crack.png', type: 'image/png', data: PNG }); assert.strictEqual(r.s, 200, JSON.stringify(r.b)); const attId = r.b.id;
  r = await call(S, 'POST', '/api/sync', { patches: { approvals: { kind: 'id', up: [{ r: { id: 'AP-2', status: 'Pending', t: 'New' }, i: 0 }] }, audit: { kind: 'set', add: [{ t: '2026-12-02 10:00', who: 'Site Eng', what: 'Raised AP-2' }], front: true } } });
  assert.strictEqual(r.s, 200, JSON.stringify(r.b));
  await db.query("INSERT INTO datefix_runs (user_id, user_name, n, changes, undone_at) VALUES ('U1', 'MD', 1, '[{\"c\":\"approvals\",\"ref\":\"AP-1\",\"field\":\"on\",\"old\":\"2026-11-16\",\"new\":\"2026-12-01\"}]'::jsonb, now()) RETURNING id");

  /* administrator only */
  r = await call(S, 'GET', '/api/admin/backup'); assert.strictEqual(r.s, 403);
  r = await call(S, 'POST', '/api/admin/restore', { part: 'change', rows: [] }); assert.strictEqual(r.s, 403);
  r = await call(A, 'POST', '/api/admin/restore', { part: 'change', rows: [{ at: '2026-01-01T00:00:00Z', op: 'x' }] }); assert.strictEqual(r.s, 403, 'only just after loading a full backup');

  /* download (compressed on the wire, plain JSON once saved) */
  const before = (await call(A, 'GET', '/api/state')).b;
  const dl = await fetch(BASE + '/api/admin/backup', { headers: { Cookie: A.c, 'Accept-Encoding': 'gzip' } }); assert.strictEqual(dl.status, 200);
  assert.strictEqual(dl.headers.get('content-encoding'), 'gzip'); assert.match(dl.headers.get('content-disposition'), /attachment; filename="project-management-backup-\d{4}-\d\d-\d\d\.json"/);
  const raw = await dl.text(); const bk = JSON.parse(raw);
  assert.strictEqual(bk.format, 'project-management-backup'); assert.strictEqual(bk.complete, true); assert.strictEqual(bk.by, 'Director');
  assert.deepStrictEqual(bk.data, before.data, 'every list exactly as on the server');
  assert.ok(!/pw_hash|tempPassword|SiteWork2026|Strong#Pass2026/.test(raw), 'no password or hash in the file');
  assert.deepStrictEqual(bk.users.map(u => u.id).sort(), ['U1', 'U6', 'U7']); assert.strictEqual(bk.users.find(u => u.id === 'U7').active, false);
  assert.strictEqual(bk.attachments.length, 1); assert.strictEqual(bk.attachments[0].data, PNG); assert.strictEqual(bk.attachments[0].owner_id, 'U6');
  assert.ok(bk.logs.change.some(x => x.op && x.op.startsWith('upload')), 'image upload in the data-change log');
  assert.ok(bk.logs.auth.some(x => x.event && x.event.startsWith('bootstrap')));
  assert.strictEqual(bk.logs.datefix.length, 1); assert.ok(bk.logs.datefix[0].undone_at);
  assert.deepStrictEqual(bk.counts, { collections: Object.keys(before.data).length, users: 3, attachments: 1, change: bk.logs.change.length, activity: bk.logs.activity.length, auth: bk.logs.auth.length, datefix: 1 });
  r = await call(A, 'GET', '/api/logs?kind=auth&limit=50'); assert.ok(r.b.rows.some(x => /^full backup downloaded: \d+ lists, 3 users, 1 images/.test(x.event)), 'the download is logged');

  /* a new, empty database (the administrator's sign-in kept) */
  for (const q of ['DELETE FROM collections', "DELETE FROM users WHERE id <> 'U1'", 'DELETE FROM attachments', 'DELETE FROM change_log', 'DELETE FROM activity_log', 'DELETE FROM auth_log', 'DELETE FROM datefix_runs']) await db.query(q + ' RETURNING 1 AS x');
  assert.strictEqual((await call(A, 'GET', '/api/state')).b.empty, true);
  /* a browser still holding the old data cannot half-fill the new database (which would block the restore) */
  r = await call(A, 'POST', '/api/sync', { patches: { audit: { kind: 'set', add: [{ t: '2026-12-03 10:00', who: 'MD', what: 'old tab' }], front: true } } }); assert.strictEqual(r.s, 409); assert.strictEqual(r.b.empty, true);
  assert.strictEqual((await call(A, 'GET', '/api/state')).b.empty, true);
  /* lists and users through the first load, marked as a restore */
  const users = bk.users.filter(u => u.id !== 'U1').map(u => ({ id: u.id, login: u.login, name: u.name, role: u.role, ents: u.ents, email: u.email, active: u.active }));
  r = await call(A, 'POST', '/api/bootstrap', { data: bk.data, users, restore: { from: 'backup', created: bk.created } }); assert.strictEqual(r.s, 200, JSON.stringify(r.b));
  assert.deepStrictEqual(r.b.created.map(c => c.login).sort(), ['old1', 'se1']);
  const tp2 = r.b.created.find(c => c.login === 'se1').tempPassword;
  /* images and logs in parts */
  const part = async (p, rows) => { const x = await call(A, 'POST', '/api/admin/restore', { part: p, rows }); assert.strictEqual(x.s, 200, p + ' ' + JSON.stringify(x.b)); return x.b.restored; };
  assert.strictEqual(await part('attachments', bk.attachments), 1);
  assert.strictEqual(await part('attachments', bk.attachments), 0, 'an image already there is not added twice');
  assert.strictEqual(await part('attachments', [Object.assign({}, bk.attachments[0], { id: 'x'.repeat(24), data: Buffer.from('not an image').toString('base64') })]), 0, 'a file that is not an image is refused');
  for (const k of ['datefix', 'change', 'activity', 'auth']) assert.strictEqual(await part(k, bk.logs[k]), bk.logs[k].length, k);
  r = await call(A, 'POST', '/api/admin/restore', { part: 'users', rows: [] }); assert.strictEqual(r.s, 400);

  /* compare */
  const after = (await call(A, 'GET', '/api/state')).b; assert.deepStrictEqual(after.data, before.data);
  const u7 = (await call(A, 'GET', '/api/users')).b.users.find(u => u.id === 'U7'); assert.strictEqual(u7.active, false);
  const img = await fetch(BASE + '/api/att/' + attId, { headers: { Cookie: A.c } }); assert.strictEqual(img.status, 200); assert.strictEqual(Buffer.from(await img.arrayBuffer()).toString('base64'), PNG);
  r = await call(S2, 'POST', '/api/login', { login: 'se1', password: tp2 }); assert.strictEqual(r.s, 200, 'a restored user signs in with the new temporary password');
  r = await call(S2, 'POST', '/api/password', { current: tp2, next: 'SiteWork2027' }); assert.strictEqual(r.s, 200);
  const own = await fetch(BASE + '/api/att/' + attId, { headers: { Cookie: S2.c } }); assert.strictEqual(own.status, 200, 'the person who raised the issue still sees the image');
  r = await call(S2, 'POST', '/api/admin/restore', { part: 'change', rows: [] }); assert.strictEqual(r.s, 403);
  r = await call(A, 'GET', '/api/logs?kind=change&limit=50'); assert.ok(r.b.rows.some(x => x.op && x.op.startsWith('upload') && x.user_name === 'Site Eng'), 'old log entries are back');
  const ch = await db.query('SELECT count(*)::int AS n FROM change_log'); assert.ok(ch[0].n >= bk.logs.change.length);
  const fx = await db.query('SELECT n, changes, undone_at IS NOT NULL AS undone FROM datefix_runs'); assert.strictEqual(fx.length, 1); assert.strictEqual(fx[0].undone, true); assert.strictEqual(fx[0].changes[0].ref, 'AP-1');
  /* a second backup of the restored database holds the same */
  const again = JSON.parse(await (await fetch(BASE + '/api/admin/backup', { headers: { Cookie: A.c } })).text());
  assert.deepStrictEqual(again.data, bk.data); assert.deepStrictEqual(again.attachments, bk.attachments);
  /* the database is no longer empty: no second first load; adding parts closes after six hours */
  r = await call(A, 'POST', '/api/bootstrap', { data: bk.data, users: [] }); assert.strictEqual(r.s, 409);
  await db.query("UPDATE auth_log SET at = now() - interval '7 hours' WHERE event LIKE 'bootstrap %(restore from a full backup%' RETURNING id");
  r = await call(A, 'POST', '/api/admin/restore', { part: 'change', rows: bk.logs.change }); assert.strictEqual(r.s, 403);
});
