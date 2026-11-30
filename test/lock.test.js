'use strict';
/* Optional lock: with LOCK_MINUTES set, the 5th wrong password locks the user and says so.
   Needs its own NEW, EMPTY database: DATABASE_URL=postgres://…/empty_lock_db node --test test/lock.test.js */
const test = require('node:test'); const assert = require('node:assert'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 4000 + Math.floor(Math.random() * 90); const BASE = `http://127.0.0.1:${PORT}`; let srv, log = '';
const call = async (p, body) => { const r = await fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-PM': '1', Origin: BASE }, body: JSON.stringify(body) }); let b = null; try { b = await r.json(); } catch (x) { b = null; } return { s: r.status, b }; };
test.before(async () => {
  srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT), ADMIN_INITIAL_PASSWORD: 'FirstBoss2026', LOCK_MINUTES: '15', STATIC_DIR: path.join(__dirname, '..') }) });
  srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
  for (let i = 0; i < 60; i++) { try { const r = await fetch(BASE + '/api/health'); if (r.ok) return; } catch (x) { /* starting */ } await new Promise(r => setTimeout(r, 250)); }
  throw new Error('server did not start: ' + log);
});
test.after(() => { srv.kill(); });
test('LOCK_MINUTES=15: 5th wrong password locks and says so; right password then refused', async () => {
  for (let i = 0; i < 4; i++) assert.strictEqual((await call('/api/login', { login: 'admin', password: 'Wrong' + i + 'xx' })).s, 401);
  const fifth = await call('/api/login', { login: 'admin', password: 'Wrong5xx' }); assert.strictEqual(fifth.s, 423); assert.ok(/locked for 15 minutes/.test(fifth.b.error));
  assert.strictEqual((await call('/api/login', { login: 'admin', password: 'FirstBoss2026' })).s, 423);
});
