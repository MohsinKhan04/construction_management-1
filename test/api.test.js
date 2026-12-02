'use strict';
/* End-to-end API and security tests against a real PostgreSQL.
   Use a NEW, EMPTY database (it creates the first admin): PM_DB_DRIVER=psql DATABASE_URL=postgres://…/empty_test_db node --test test/*.test.js */
const test = require('node:test'); const assert = require('node:assert'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 3900 + Math.floor(Math.random() * 90); const BASE = `http://127.0.0.1:${PORT}`; let srv, log = '';
const jar = () => ({ c: '' });
async function call(j, method, p, body, extra = {}) { const h = Object.assign({ 'Content-Type': 'application/json', 'X-PM': '1' }, extra); if (j && j.c) h.Cookie = j.c; const r = await fetch(BASE + p, { method, headers: h, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) }); const sc = r.headers.get('set-cookie'); if (j && sc) j.c = sc.split(';')[0]; const t = await r.text(); let b; try { b = JSON.parse(t); } catch (x) { b = t; } return { s: r.status, b, h: r.headers, t }; }
test.before(async () => {
  srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT), ADMIN_INITIAL_PASSWORD: 'FirstBoss2026', STATIC_DIR: process.env.STATIC_DIR || path.join(__dirname, '..') }) });
  srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
  for (let i = 0; i < 60; i++) { try { const r = await fetch(BASE + '/api/health'); if (r.ok) return; } catch (x) { /* starting */ } await new Promise(r => setTimeout(r, 250)); }
  throw new Error('server did not start: ' + log);
});
test.after(() => { srv.kill(); });
const A = jar(), S = jar(), X = jar();
let temp = {};
test('health', async () => { const r = await call(null, 'GET', '/api/health'); assert.strictEqual(r.s, 200); assert.strictEqual(r.h.get('x-frame-options'), 'DENY'); assert.ok(r.h.get('content-security-policy').includes("frame-ancestors 'none'")); });
test('not signed in → 401 on data', async () => { for (const [m, p] of [['GET', '/api/state'], ['GET', '/api/me'], ['POST', '/api/sync'], ['GET', '/api/users'], ['GET', '/api/logs?kind=auth']]) { const r = await call(null, m, p, m === 'POST' ? {} : undefined); assert.ok([401, 403].includes(r.s), m + ' ' + p + ' ' + r.s); } });
test('wrong password, then admin first sign-in must change password', async () => {
  let r = await call(A, 'POST', '/api/login', { login: 'admin', password: 'nope1234' }); assert.strictEqual(r.s, 401); assert.ok(!A.c);
  r = await call(A, 'POST', '/api/login', { login: 'ADMIN', password: 'FirstBoss2026' }); assert.strictEqual(r.s, 200); assert.strictEqual(r.b.mustChange, true); assert.ok(/HttpOnly/.test(r.h.get('set-cookie')) && /SameSite=Strict/.test(r.h.get('set-cookie')));
  assert.ok(!JSON.stringify(r.b).includes('scrypt'), 'hash must not leak');
  r = await call(A, 'GET', '/api/state'); assert.strictEqual(r.s, 403, 'data blocked until password changed');
  r = await call(A, 'POST', '/api/password', { current: 'FirstBoss2026', next: 'short' }); assert.strictEqual(r.s, 400);
  r = await call(A, 'POST', '/api/password', { current: 'FirstBoss2026', next: 'myadmin2026' }); assert.strictEqual(r.s, 400, 'password containing the user ID is refused');
  r = await call(A, 'POST', '/api/password', { current: 'FirstBoss2026', next: 'Strong#Pass2026' }); assert.strictEqual(r.s, 200);
  r = await call(A, 'GET', '/api/me'); assert.strictEqual(r.s, 200); assert.strictEqual(r.b.mustChange, false); assert.strictEqual(r.b.admin, true);
});
test('CSRF: writes need the app header and same origin', async () => {
  let r = await call(A, 'POST', '/api/sync', { patches: {} }, { 'X-PM': '' }); assert.strictEqual(r.s, 403);
  r = await call(A, 'POST', '/api/sync', { patches: {} }, { Origin: 'https://evil.example' }); assert.strictEqual(r.s, 403);
  r = await call(A, 'POST', '/api/sync', 'patches=1', { 'Content-Type': 'application/x-www-form-urlencoded' }); assert.strictEqual(r.s, 415);
});
test('bootstrap loads data and creates users with temporary passwords', async () => {
  let r = await call(A, 'GET', '/api/state'); assert.strictEqual(r.b.empty, true); assert.ok(Array.isArray(r.b.users));
  const data = { projects: [{ id: 'P1', name: 'Hospital' }], dprs: [{ id: 'D1', pid: 'P1', qty: 5 }], audit: [{ t: '2026-11-16 09:00', who: 'Director', what: 'Start' }], wbs: { P1: { els: [1] } }, doa: { minMargin: 12 }, roleAcc: { 'Site Engineer': ['diary'], 'MD': ['masters'] }, v: 9, users: [{ id: 'HACK' }] };
  r = await call(A, 'POST', '/api/bootstrap', { data, users: [{ id: 'U6', login: 'akulkarni', name: 'A. Kulkarni', role: 'Site Engineer', ents: ['EPC'], scope: 'proj', pids: ['P1'] }, { id: 'U1', login: 'admin', name: 'dup', role: 'MD' }, { id: 'U9', login: "x'; DROP TABLE users;--", name: 'Inj', role: 'Accounts' }] });
  assert.strictEqual(r.s, 200, JSON.stringify(r.b)); assert.ok(r.b.created.find(c => c.login === 'akulkarni')); temp.se = r.b.created.find(c => c.login === 'akulkarni').tempPassword;
  assert.ok(r.b.created.find(c => c.login === 'xdroptableusers--'), 'injection text is stripped to a safe user ID');
  r = await call(A, 'POST', '/api/bootstrap', { data }); assert.strictEqual(r.s, 409, 'second bootstrap refused');
  r = await call(A, 'GET', '/api/state'); assert.deepStrictEqual(r.b.data.projects, data.projects); assert.ok(!('users' in r.b.data), 'users never stored as a collection');
  assert.ok(!r.t.includes('scrypt$'), 'no password hash in state');
});
test('site engineer: sign in, forced change, no admin access', async () => {
  let r = await call(S, 'POST', '/api/login', { login: 'akulkarni', password: temp.se }); assert.strictEqual(r.s, 200); assert.strictEqual(r.b.mustChange, true);
  r = await call(S, 'POST', '/api/password', { current: temp.se, next: 'SiteWork2026' }); assert.strictEqual(r.s, 200);
  for (const [m, p, b] of [['GET', '/api/users'], ['POST', '/api/users', { login: 'evil', name: 'E', role: 'MD' }], ['PUT', '/api/users/U6', { role: 'MD' }], ['POST', '/api/users/U1/reset', {}], ['GET', '/api/logs?kind=auth']]) { r = await call(S, m, p, b); assert.strictEqual(r.s, 403, m + ' ' + p); }
  r = await call(S, 'POST', '/api/sync', { patches: { roleAcc: { kind: 'key', set: { 'Site Engineer': ['*'] } } } }); assert.strictEqual(r.s, 403, 'admin-only collection');
  r = await call(S, 'POST', '/api/sync', { patches: { users: { kind: 'val', val: [] } } }); assert.strictEqual(r.s, 400, 'users collection not writable');
  r = await call(S, 'POST', '/api/sync', { patches: { 'x;drop': { kind: 'val', val: 1 } } }); assert.strictEqual(r.s, 400);
});
test('two users change the same list at the same time — nothing is lost', async () => {
  const pa = { dprs: { kind: 'id', up: [{ r: { id: 'D2', pid: 'P1', qty: 1, by: 'admin' }, i: 0 }] } };
  const pb = { dprs: { kind: 'id', up: [{ r: { id: 'D3', pid: 'P1', qty: 2, by: 'se' }, i: 1 }, { r: { id: 'D1', pid: 'P1', qty: 7 }, i: -1 }] }, audit: { kind: 'set', add: [{ t: '2026-11-16 10:00', who: 'A. Kulkarni (Site Engineer)', what: "DPR <script>alert(1)</script> submitted", pid: 'P1', type: 'DPR' }], front: true } };
  const [ra, rb] = await Promise.all([call(A, 'POST', '/api/sync', { patches: pa }), call(S, 'POST', '/api/sync', { patches: pb })]); assert.strictEqual(ra.s, 200); assert.strictEqual(rb.s, 200);
  const r = await call(A, 'GET', '/api/state'); const ids = r.b.data.dprs.map(d => d.id).sort(); assert.deepStrictEqual(ids, ['D1', 'D2', 'D3']); assert.strictEqual(r.b.data.dprs.find(d => d.id === 'D1').qty, 7);
  assert.strictEqual(r.b.data.audit[0].who, 'A. Kulkarni (Site Engineer)');
});
test('incremental pull returns only changed collections', async () => {
  const r1 = await call(A, 'GET', '/api/state'); const have = Object.assign({}, r1.b.versions, { __users: r1.b.usersVer });
  const r2 = await call(A, 'GET', '/api/state?have=' + encodeURIComponent(JSON.stringify(have))); assert.deepStrictEqual(Object.keys(r2.b.data), []); assert.ok(!r2.b.users);
  await call(S, 'POST', '/api/sync', { patches: { ncrs: { kind: 'id', up: [{ r: { id: 'N1' }, i: 0 }] } } });
  const r3 = await call(A, 'GET', '/api/state?have=' + encodeURIComponent(JSON.stringify(have))); assert.deepStrictEqual(Object.keys(r3.b.data), ['ncrs']);
});
test('admin creates, edits, resets a user; deactivated user is signed out', async () => {
  let r = await call(A, 'POST', '/api/users', { login: 'qe1', name: 'Q. Engineer', role: 'Quality Engineer', ents: ['EPC'] }); assert.strictEqual(r.s, 200); const t = r.b.tempPassword; const id = r.b.user.id; assert.ok(/^Pm#/.test(t));
  r = await call(A, 'POST', '/api/users', { login: 'QE1', name: 'Dup', role: 'Accounts' }); assert.strictEqual(r.s, 409, 'duplicate user ID (case-insensitive)');
  r = await call(X, 'POST', '/api/login', { login: 'qe1', password: t }); assert.strictEqual(r.s, 200);
  r = await call(A, 'PUT', '/api/users/' + id, { mods: ['dashboard', 'quality'] }); assert.deepStrictEqual(r.b.user.mods, ['dashboard', 'quality']);
  r = await call(A, 'PUT', '/api/users/U1', { role: 'Accounts' }); assert.strictEqual(r.s, 400, 'admin cannot demote self');
  r = await call(A, 'PUT', '/api/users/' + id, { active: false }); assert.strictEqual(r.b.user.active, false);
  r = await call(X, 'GET', '/api/me'); assert.strictEqual(r.s, 401, 'session removed');
  r = await call(X, 'POST', '/api/login', { login: 'qe1', password: t }); assert.strictEqual(r.s, 401, 'inactive user cannot sign in');
  r = await call(A, 'POST', '/api/users/U6/reset', {}); assert.strictEqual(r.s, 200); assert.ok(r.b.tempPassword); temp.se2 = r.b.tempPassword;
  r = await call(S, 'GET', '/api/me'); assert.strictEqual(r.s, 401, 'reset ends the old sessions');
  r = await call(A, 'GET', '/api/users'); assert.ok(!r.t.includes('scrypt') && !r.t.includes('pw_hash') && !r.t.includes('salt'));
});
test('wrong passwords: no waiting time by default (LOCK_MINUTES=0), right password works at once', async () => {
  const J = jar(); for (let i = 0; i < 7; i++) { const w = await call(J, 'POST', '/api/login', { login: 'akulkarni', password: 'Wrong' + i + 'xx' }); assert.strictEqual(w.s, 401); }
  const r = await call(J, 'POST', '/api/login', { login: 'akulkarni', password: temp.se2 }); assert.strictEqual(r.s, 200, 'not locked');
  const lg = await call(A, 'GET', '/api/logs?kind=auth&limit=20'); assert.ok(lg.b.rows.filter(x => x.event === 'login-failed' && x.login === 'akulkarni').length >= 7, 'every wrong password is logged');
});
test('SQL injection in login and logs is harmless', async () => {
  let r = await call(jar(), 'POST', '/api/login', { login: "admin' OR '1'='1", password: "x' OR '1'='1" }); assert.strictEqual(r.s, 401);
  r = await call(A, 'GET', "/api/logs?kind=auth&limit=5;DROP%20TABLE%20users"); assert.strictEqual(r.s, 200); r = await call(A, 'GET', '/api/users'); assert.ok(r.b.users.length >= 3);
});
test('logs record sign-ins, changes and activity', async () => {
  const a = await call(A, 'GET', '/api/logs?kind=auth'); assert.ok(a.b.rows.some(x => x.event === 'login-failed') && a.b.rows.some(x => x.event === 'password-changed'));
  const c = await call(A, 'GET', '/api/logs?kind=change'); assert.ok(c.b.rows.some(x => x.collection === 'dprs' && x.ref === 'D3'));
  const v = await call(A, 'GET', '/api/logs?kind=activity'); assert.ok(v.b.rows.some(x => /DPR/.test(x.what)));
});
test('static files: app served, source and secrets are not', async () => {
  for (const p of ['/server/server.js', '/src/app.js', '/.env', '/../package.json', '/%2e%2e/server/db.js', '/DATA_MODEL.md', '/.git/config']) { const r = await call(null, 'GET', p); assert.strictEqual(r.s, 404, p); }
  const r = await call(null, 'GET', '/'); assert.strictEqual(r.s, 200); assert.ok(/text\/html/.test(r.h.get('content-type')));
});
test('oversized request is rejected', async () => { const r = await call(A, 'POST', '/api/login', { login: 'a'.repeat(20000), password: 'x' }); assert.strictEqual(r.s, 413); });
test('support issues: each person sees and changes only their own; admin sees all', async () => {
  const make = async (login, name) => { let r = await call(A, 'POST', '/api/users', { login, name, role: 'Site Engineer', ents: ['EPC'] }); assert.strictEqual(r.s, 200); const t = r.b.tempPassword; const J = jar(); await call(J, 'POST', '/api/login', { login, password: t }); r = await call(J, 'POST', '/api/password', { current: t, next: 'Helpdesk2026x' }); assert.strictEqual(r.s, 200); const me = await call(J, 'GET', '/api/me'); return { J, id: me.b.user.id, name }; };
  const u1 = await make('sup1', 'Sup One'), u2 = await make('sup2', 'Sup Two');
  const tk = (id, extra) => Object.assign({ id, title: 'T ' + id, type: 'Bug / error message', mod: 'diary', pri: 'High', desc: 'd', at: '2026-11-30 10:00', status: 'Open', log: [{ at: '2026-11-30 10:00', who: 'x', t: 'Raised the issue', k: 's' }] }, extra || {});
  let r = await call(u1.J, 'POST', '/api/sync', { patches: { tickets: { kind: 'id', up: [{ r: tk('ISS-A1', { uid: 'U1', by: 'Forged', status: 'Resolved', cause: 'x' }), i: 0 }], rm: [] } } }); assert.strictEqual(r.s, 200);
  let mine = r.b.results.tickets.data; assert.strictEqual(mine.length, 1); assert.strictEqual(mine[0].uid, u1.id, 'owner is stamped by the server'); assert.strictEqual(mine[0].by, 'Sup One'); assert.strictEqual(mine[0].status, 'Open', 'a user cannot create an issue as Resolved'); assert.ok(!mine[0].cause);
  r = await call(u2.J, 'POST', '/api/sync', { patches: { tickets: { kind: 'id', up: [{ r: tk('ISS-B1'), i: 0 }], rm: [] } } }); assert.strictEqual(r.b.results.tickets.data.length, 1, 'u2 gets back only their own');
  r = await call(u2.J, 'GET', '/api/state'); assert.deepStrictEqual(r.b.data.tickets.map(t => t.id), ['ISS-B1'], 'u2 never receives u1 issue'); assert.ok(!r.t.includes('ISS-A1'));
  const a1 = JSON.parse(JSON.stringify(mine[0]));
  r = await call(u2.J, 'POST', '/api/sync', { patches: { tickets: { kind: 'id', up: [{ r: Object.assign({}, a1, { title: 'hacked' }), i: -1 }], rm: [] } } }); assert.ok(r.b.results.tickets.denied, 'cannot change someone else\'s issue');
  r = await call(u2.J, 'POST', '/api/sync', { patches: { tickets: { kind: 'id', up: [], rm: ['ISS-B1'] } } }); assert.ok(r.b.results.tickets.denied, 'cannot delete');
  r = await call(u2.J, 'POST', '/api/sync', { patches: { tickets: { kind: 'val', val: [] } } }); assert.ok(r.b.results.tickets.denied, 'cannot replace the whole list');
  const b1 = (await call(u2.J, 'GET', '/api/state')).b.data.tickets[0];
  r = await call(u2.J, 'POST', '/api/sync', { patches: { tickets: { kind: 'id', up: [{ r: Object.assign({}, b1, { status: 'Resolved' }), i: -1 }], rm: [] } } }); assert.ok(r.b.results.tickets.denied, 'cannot resolve own issue');
  r = await call(u2.J, 'POST', '/api/sync', { patches: { tickets: { kind: 'id', up: [{ r: Object.assign({}, b1, { log: [] }), i: -1 }], rm: [] } } }); assert.ok(r.b.results.tickets.denied, 'cannot erase history');
  r = await call(u2.J, 'POST', '/api/sync', { patches: { tickets: { kind: 'id', up: [{ r: Object.assign({}, b1, { log: b1.log.concat([{ at: '2026-11-30 11:00', who: 'Director', t: 'more info', k: 'c' }]) }), i: -1 }], rm: [] } } }); assert.ok(!r.b.results.tickets.denied); assert.strictEqual(r.b.results.tickets.data[0].log[1].who, 'Sup Two', 'comment author is the signed-in person');
  r = await call(A, 'GET', '/api/state'); assert.deepStrictEqual(r.b.data.tickets.map(t => t.id).sort(), ['ISS-A1', 'ISS-B1'], 'admin sees all');
  const all = r.b.data.tickets; const ta = all.find(t => t.id === 'ISS-A1');
  r = await call(A, 'POST', '/api/sync', { patches: { tickets: { kind: 'id', up: [{ r: Object.assign({}, ta, { status: 'Resolved', cause: 'Software bug — fixed', res: 'done' }), i: -1 }], rm: [] } } }); assert.ok(!r.b.results.tickets.denied); assert.strictEqual(r.b.results.tickets.data.length, 2);
  const a2 = (await call(u1.J, 'GET', '/api/state')).b.data.tickets[0]; assert.strictEqual(a2.status, 'Resolved'); assert.strictEqual(a2.res, 'done');
  r = await call(u1.J, 'POST', '/api/sync', { patches: { tickets: { kind: 'id', up: [{ r: Object.assign({}, a2, { status: 'Open', res: 'changed by user' }), i: -1 }], rm: [] } } }); const back = r.b.results.tickets.data[0]; assert.strictEqual(back.status, 'Open'); assert.strictEqual(back.reopen, 1, 'reopen counted'); assert.strictEqual(back.res, 'done', 'user cannot change the resolution');
  /* images: only the uploader, the person who raised the issue, and the administrator can open them */
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  r = await call(u1.J, 'POST', '/api/att', { ticket: 'ISS-A1', name: 'shot.png', type: 'image/png', data: png.toString('base64') }); assert.strictEqual(r.s, 200, JSON.stringify(r.b)); const att = r.b; assert.ok(/^[A-Za-z0-9_-]{24}$/.test(att.id));
  const img = async J => { const h = {}; if (J && J.c) h.Cookie = J.c; const x = await fetch(BASE + '/api/att/' + att.id, { headers: h }); return { s: x.status, t: x.headers.get('content-type'), n: (await x.arrayBuffer()).byteLength }; };
  let g = await img(u1.J); assert.strictEqual(g.s, 200); assert.strictEqual(g.t, 'image/png'); assert.strictEqual(g.n, png.length, 'same bytes back');
  assert.strictEqual((await img(u2.J)).s, 404, 'another user cannot open it'); assert.strictEqual((await img(null)).s, 401, 'not signed in'); assert.strictEqual((await img(A)).s, 200, 'administrator can open it');
  r = await call(u1.J, 'POST', '/api/att', { ticket: 'ISS-A1', name: 'x.png', type: 'image/png', data: Buffer.from('<script>alert(1)</script>').toString('base64') }); assert.strictEqual(r.s, 415, 'a non-image is refused');
  r = await call(u1.J, 'POST', '/api/att', { ticket: 'ISS-A1', name: 'x.svg', type: 'image/svg+xml', data: png.toString('base64') }); assert.strictEqual(r.s, 415, 'SVG is refused');
  r = await call(u1.J, 'POST', '/api/att', { ticket: 'ISS-A1', name: 'big.jpg', type: 'image/jpeg', data: Buffer.concat([Buffer.from([0xFF, 0xD8]), Buffer.alloc(3.2 * 1024 * 1024)]).toString('base64') }); assert.strictEqual(r.s, 413, 'over 3 MB is refused');
  const cur1 = (await call(u1.J, 'GET', '/api/state')).b.data.tickets[0];
  r = await call(u1.J, 'POST', '/api/sync', { patches: { tickets: { kind: 'id', up: [{ r: Object.assign({}, cur1, { att: [{ id: att.id, name: 'shot.png', type: 'image/png', size: png.length, d: 'data:xxx' }], log: cur1.log.concat([{ at: '2026-11-30 12:00', who: 'x', t: 'see image', k: 'c', a: [att.id] }]) }), i: -1 }], rm: [] } } });
  const withImg = r.b.results.tickets.data[0]; assert.strictEqual(withImg.att.length, 1); assert.ok(!('d' in withImg.att[0]), 'no image bytes inside the issue record'); assert.strictEqual(withImg.att[0].by, 'Sup One'); assert.deepStrictEqual(withImg.log[withImg.log.length - 1].a, [att.id]);
  r = await call(u1.J, 'POST', '/api/sync', { patches: { tickets: { kind: 'id', up: [{ r: Object.assign({}, withImg, { att: [] }), i: -1 }], rm: [] } } }); assert.ok(r.b.results.tickets.denied, 'attached images cannot be removed by the user');
});
test('logout ends the session', async () => { let r = await call(A, 'POST', '/api/logout', {}); assert.strictEqual(r.s, 200); r = await call(A, 'GET', '/api/me'); assert.strictEqual(r.s, 401); });
