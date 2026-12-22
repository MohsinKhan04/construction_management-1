'use strict';
/* Settings kept per company (src/entcfg.js, 22 Dec 2026): approval limits and role access of each company
   (doa_<code>, roleAcc_<code>) are administrator-only like the old shared ones, and a role counts as administrator
   from the role access of the user's own companies.
   Needs its own NEW, EMPTY database: DATABASE_URL=postgres://…/empty_entcfg_db node --test test/entcfg.test.js */
const test = require('node:test'); const assert = require('node:assert'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 4100 + Math.floor(Math.random() * 90); const BASE = `http://127.0.0.1:${PORT}`; let srv, log = '';
const jar = () => ({ c: '' });
async function call(j, method, p, body) { const h = { 'Content-Type': 'application/json', 'X-PM': '1', Origin: BASE }; if (j && j.c) h.Cookie = j.c; const r = await fetch(BASE + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get('set-cookie'); if (j && sc) j.c = sc.split(';')[0]; let b = null; try { b = await r.json(); } catch (x) { /* no body */ } return { s: r.status, b }; }
test.before(async () => {
  srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT), ADMIN_INITIAL_PASSWORD: 'FirstBoss2026' }) });
  srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
  for (let i = 0; i < 60; i++) { try { const r = await fetch(BASE + '/api/health'); if (r.ok) return; } catch (x) { /* starting */ } await new Promise(r => setTimeout(r, 250)); }
  throw new Error('server did not start: ' + log);
});
test.after(() => { srv.kill(); });
const A = jar(), V = jar(), M = jar(); const temp = {};
const signIn = async (j, login, pw) => { let r = await call(j, 'POST', '/api/login', { login, password: pw }); assert.strictEqual(r.s, 200, JSON.stringify(r.b)); r = await call(j, 'POST', '/api/password', { current: pw, next: 'Site#Work2027x' }); assert.strictEqual(r.s, 200, JSON.stringify(r.b)); };
test('set up: two companies, each with its own role access', async () => {
  let r = await call(A, 'POST', '/api/login', { login: 'admin', password: 'FirstBoss2026' }); assert.strictEqual(r.s, 200);
  r = await call(A, 'POST', '/api/password', { current: 'FirstBoss2026', next: 'Strong#Pass2026' }); assert.strictEqual(r.s, 200);
  const data = { projects: [{ id: 'P1', ent: 'EPC' }, { id: 'P2', ent: 'INH' }], doa_EPC: { minMargin: 12 }, doa_INH: { minMargin: 12 },
    roleAcc: { 'PM – Commercial': ['dashboard'] }, roleAcc_EPC: { 'PM – Commercial': ['dashboard'] }, roleAcc_INH: { 'PM – Commercial': ['dashboard', 'masters'] }, vendors_EPC: [{ id: 'V-101', name: 'A' }] };
  r = await call(A, 'POST', '/api/bootstrap', { data, users: [{ id: 'U20', login: 'vpc', name: 'V. Commercial', role: 'PM – Commercial', ents: ['INH'] }, { id: 'U21', login: 'mpc', name: 'M. Commercial', role: 'PM – Commercial', ents: ['EPC'] }] });
  assert.strictEqual(r.s, 200, JSON.stringify(r.b)); r.b.created.forEach(c => { temp[c.login] = c.tempPassword; });
  await signIn(V, 'vpc', temp.vpc); await signIn(M, 'mpc', temp.mpc);
});
test('a role is administrator only where its own company says so', async () => {
  assert.strictEqual((await call(V, 'GET', '/api/me')).b.admin, true, 'Vardan gives PM – Commercial the Users & setup page');
  assert.strictEqual((await call(M, 'GET', '/api/me')).b.admin, false, 'Matri Globe does not');
});
test('approval limits and role access of each company are administrator-only', async () => {
  for (const name of ['doa_EPC', 'doa_INH', 'roleAcc_INH', 'doa']) { const r = await call(M, 'POST', '/api/sync', { patches: { [name]: { kind: 'val', val: { minMargin: 1 }, base: null } } }); assert.strictEqual(r.s, 403, name); }
  const r = await call(M, 'POST', '/api/sync', { patches: { vendors_EPC: { kind: 'id', up: [{ i: 1, r: { id: 'V-102', name: 'B' } }] } } }); assert.strictEqual(r.s, 200, 'other per-company lists follow the normal rules: ' + JSON.stringify(r.b));
  const ok = await call(A, 'POST', '/api/sync', { patches: { doa_INH: { kind: 'val', val: { minMargin: 15 }, base: null } } }); assert.strictEqual(ok.s, 200, JSON.stringify(ok.b));
  const st = await call(A, 'GET', '/api/state'); assert.strictEqual(st.b.data.doa_INH.minMargin, 15); assert.strictEqual(st.b.data.doa_EPC.minMargin, 12, 'Matri Globe untouched');
});
test('without per-company role access the old shared list still counts', async () => {
  const r = await call(A, 'POST', '/api/sync', { patches: { roleAcc_INH: { kind: 'val', val: null, base: null } } }); assert.strictEqual(r.s, 200);
  assert.strictEqual((await call(V, 'GET', '/api/me')).b.admin, false, 'no own list with masters, and the shared list has none');
});
