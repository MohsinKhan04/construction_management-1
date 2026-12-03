'use strict';
/* Date correction through the server: check, apply (with the check number), undo; administrator only.
   Use a NEW, EMPTY database: PM_DB_DRIVER=psql DATABASE_URL=postgres://…/empty_test_db node --test test/datefix-api.test.js */
const test = require('node:test'); const assert = require('node:assert'); const { spawn } = require('child_process'); const path = require('path');
const { createDb } = require('../server/db');
const PORT = 3800 + Math.floor(Math.random() * 90); const BASE = `http://127.0.0.1:${PORT}`; let srv, log = '';
const db = createDb(process.env.DATABASE_URL);
async function call(j, method, p, body) { const h = { 'Content-Type': 'application/json', 'X-PM': '1' }; if (j && j.c) h.Cookie = j.c; const r = await fetch(BASE + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get('set-cookie'); if (j && sc) j.c = sc.split(';')[0]; const t = await r.text(); let b = null; try { b = JSON.parse(t); } catch (x) { b = t; } return { s: r.status, b }; }
test.before(async () => {
  srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT), ADMIN_INITIAL_PASSWORD: 'FirstBoss2026' }) });
  srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
  for (let i = 0; i < 60; i++) { try { const r = await fetch(BASE + '/api/health'); if (r.ok) return; } catch (x) { /* starting */ } await new Promise(r => setTimeout(r, 250)); }
  throw new Error('server did not start: ' + log);
});
test.after(() => { srv.kill(); });
const A = { c: '' }, S = { c: '' };
/* moves the server's record of a change to a chosen India time (as if it had happened on that day) */
const at = (sql, ist, params) => db.query(sql.replace('$T', `(timestamp '${ist}' AT TIME ZONE 'Asia/Kolkata')`), params);

test('date correction: check, apply, undo', async () => {
  let r = await call(A, 'POST', '/api/login', { login: 'admin', password: 'FirstBoss2026' }); assert.strictEqual(r.s, 200);
  r = await call(A, 'POST', '/api/password', { current: 'FirstBoss2026', next: 'Strong#Pass2026' }); assert.strictEqual(r.s, 200);
  r = await call(A, 'GET', '/api/admin/datefix'); assert.strictEqual(r.s, 200); assert.strictEqual(r.b.fixes.length, 0);
  const data = { projects: [{ id: 'P1', name: 'Demo', start: '2026-04-01' }], approvals: [{ id: 'AP-1100', on: '2026-11-16', at: '2026-11-16 09:40', status: 'Pending' }], audit: [{ t: '2026-11-16 09:00', who: 'MD', what: 'Start' }] };
  r = await call(A, 'POST', '/api/bootstrap', { data, users: [{ id: 'U6', login: 'se1', name: 'Site Eng', role: 'Site Engineer', ents: ['EPC'] }] }); assert.strictEqual(r.s, 200);
  const tp = r.b.created.find(c => c.login === 'se1').tempPassword;
  /* the live app, still on 16 Nov: an approval raised and an activity logged */
  r = await call(A, 'POST', '/api/sync', { patches: {
    approvals: { kind: 'id', up: [{ r: { id: 'AP-1150', on: '2026-11-16', at: '2026-11-16 14:20', due: '2026-11-18', status: 'Pending' }, i: 0 }] },
    audit: { kind: 'set', add: [{ t: '2026-11-16 14:20', who: 'Director', what: 'Raised AP-1150' }], front: true } } });
  assert.strictEqual(r.s, 200);
  await at("UPDATE change_log SET at = $T WHERE collection IN ('approvals', 'audit') RETURNING id", '2026-12-01 14:20:30');
  await at('UPDATE activity_log SET at = $T RETURNING id', '2026-12-01 14:20:30');
  r = await call(A, 'GET', '/api/admin/datefix'); assert.strictEqual(r.s, 200, JSON.stringify(r.b));
  const want = r.b.fixes.map(f => [f.c, f.ref, f.field, f.new]).sort();
  assert.deepStrictEqual(want, [['approvals', 'AP-1150', 'at', '2026-12-01 14:20'], ['approvals', 'AP-1150', 'due', '2026-12-03'], ['approvals', 'AP-1150', 'on', '2026-12-01'], ['audit', 0, 't', '2026-12-01 14:20']]);
  assert.strictEqual(r.b.last, null); const hash = r.b.hash;
  /* not for other users */
  r = await call(S, 'POST', '/api/login', { login: 'se1', password: tp }); assert.strictEqual(r.s, 200);
  r = await call(S, 'POST', '/api/password', { current: tp, next: 'SiteWork2026' }); assert.strictEqual(r.s, 200);
  for (const [m, p] of [['GET', '/api/admin/datefix'], ['POST', '/api/admin/datefix'], ['POST', '/api/admin/datefix/undo']]) { r = await call(S, m, p, m === 'POST' ? { hash } : undefined); assert.strictEqual(r.s, 403, m + ' ' + p); }
  /* a wrong check number is refused; nothing changes */
  r = await call(A, 'POST', '/api/admin/datefix', { hash: 'x' }); assert.strictEqual(r.s, 409);
  const v0 = (await call(A, 'GET', '/api/state')).b.versions.approvals;
  r = await call(A, 'POST', '/api/admin/datefix', { hash }); assert.strictEqual(r.s, 200, JSON.stringify(r.b)); assert.strictEqual(r.b.applied, 4);
  let st = (await call(A, 'GET', '/api/state')).b;
  const ap = st.data.approvals.find(a => a.id === 'AP-1150'); assert.deepStrictEqual([ap.on, ap.at, ap.due], ['2026-12-01', '2026-12-01 14:20', '2026-12-03']);
  assert.ok(st.versions.approvals > v0, 'phones download the corrected list');
  assert.deepStrictEqual(st.data.approvals.find(a => a.id === 'AP-1100'), data.approvals[0], 'first-data record untouched');
  assert.strictEqual(st.data.audit[0].t, '2026-12-01 14:20'); assert.strictEqual(st.data.audit[1].t, '2026-11-16 09:00');
  r = await call(A, 'GET', '/api/admin/datefix'); assert.strictEqual(r.b.fixes.length, 0, 'nothing left'); assert.strictEqual(r.b.last.n, 4); assert.strictEqual(r.b.last.undone, null);
  const lg = await call(A, 'GET', '/api/logs?kind=change&limit=20'); assert.ok(lg.b.rows.some(x => x.op === 'date corrected (16 Nov 2026)' && x.ref === 'AP-1150'));
  /* undo */
  r = await call(A, 'POST', '/api/admin/datefix/undo', {}); assert.strictEqual(r.s, 200); assert.strictEqual(r.b.undone, 4);
  st = (await call(A, 'GET', '/api/state')).b; const ap2 = st.data.approvals.find(a => a.id === 'AP-1150'); assert.deepStrictEqual([ap2.on, ap2.at, ap2.due], ['2026-11-16', '2026-11-16 14:20', '2026-11-18']);
  assert.strictEqual(st.data.audit[0].t, '2026-11-16 14:20');
  r = await call(A, 'POST', '/api/admin/datefix/undo', {}); assert.strictEqual(r.s, 404, 'nothing more to undo');
  r = await call(A, 'GET', '/api/admin/datefix'); assert.strictEqual(r.b.fixes.length, 4, 'can be applied again'); assert.ok(r.b.last.undone);
});
