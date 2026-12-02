'use strict';
/* AI proxy tests with a fake AI service (no real key, no internet).
   Use a NEW, EMPTY database: PM_DB_DRIVER=psql DATABASE_URL=postgres://…/empty_ai_test_db node --test test/ai.test.js */
const test = require('node:test'); const assert = require('node:assert'); const { spawn } = require('child_process'); const path = require('path'); const http = require('http');
const PORT = 3800 + Math.floor(Math.random() * 90), MOCK = PORT + 100; const BASE = `http://127.0.0.1:${PORT}`;
let srv, mock, log = '', seen = [];
async function call(c, method, p, body) { const h = { 'Content-Type': 'application/json', 'X-PM': '1' }; if (c.v) h.Cookie = c.v; const r = await fetch(BASE + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get('set-cookie'); if (sc) c.v = sc.split(';')[0]; let b = null; try { b = await r.json(); } catch (x) { b = null; } return { s: r.status, b }; }
test.before(async () => {
  mock = http.createServer((req, res) => { let d = ''; req.on('data', x => d += x); req.on('end', () => { const j = JSON.parse(d); seen.push({ key: req.headers['x-api-key'], body: j }); const last = j.messages[j.messages.length - 1];
    const out = Array.isArray(last.content) && last.content[0].type === 'tool_result' ? { content: [{ type: 'text', text: 'Tool said ' + last.content[0].content }], stop_reason: 'end_turn' } : j.tools ? { content: [{ type: 'tool_use', id: 'tu1', name: j.tools[0].name, input: { q: 'x' } }], stop_reason: 'tool_use' } : { content: [{ type: 'text', text: 'Hello from the fake AI' }], stop_reason: 'end_turn' };
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out)); }); }).listen(MOCK);
  srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT), ADMIN_INITIAL_PASSWORD: 'FirstBoss2026', ANTHROPIC_API_KEY: 'test-key', AI_URL: `http://127.0.0.1:${MOCK}/v1/messages`, AI_DAILY_LIMIT: '5' }) });
  srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
  for (let i = 0; i < 60; i++) { try { const r = await fetch(BASE + '/api/health'); if (r.ok) return; } catch (x) { /* starting */ } await new Promise(r => setTimeout(r, 250)); }
  throw new Error('server did not start: ' + log);
});
test.after(() => { srv.kill(); mock.close(); });
const A = {};
test('AI needs a signed-in user with a changed password', async () => {
  let r = await call({}, 'GET', '/api/ai'); assert.strictEqual(r.s, 401);
  r = await call({}, 'POST', '/api/ai', { messages: [{ role: 'user', content: 'hi' }] }); assert.strictEqual(r.s, 401);
  r = await call(A, 'POST', '/api/login', { login: 'admin', password: 'FirstBoss2026' }); assert.strictEqual(r.s, 200);
  r = await call(A, 'POST', '/api/ai', { messages: [{ role: 'user', content: 'hi' }] }); assert.strictEqual(r.s, 403);
  r = await call(A, 'POST', '/api/password', { current: 'FirstBoss2026', next: 'Strong#Pass2026' }); assert.strictEqual(r.s, 200);
});
test('AI status, answer and tool round, key never sent to the browser', async () => {
  let r = await call(A, 'GET', '/api/ai'); assert.strictEqual(r.s, 200); assert.strictEqual(r.b.enabled, true); assert.ok(!JSON.stringify(r.b).includes('test-key'));
  r = await call(A, 'POST', '/api/ai', { messages: [{ role: 'user', content: 'hi' }] }); assert.strictEqual(r.s, 200); assert.strictEqual(r.b.content[0].text, 'Hello from the fake AI'); assert.strictEqual(seen.at(-1).key, 'test-key');
  r = await call(A, 'POST', '/api/ai', { messages: [{ role: 'user', content: 'hi' }], tools: [{ name: 'list_projects', description: 'x', input_schema: { type: 'object', properties: {} } }] }); assert.strictEqual(r.b.stop_reason, 'tool_use');
  r = await call(A, 'POST', '/api/ai', { messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: r.b.content }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tu1', content: '3 projects' }] }] }); assert.strictEqual(r.b.content[0].text, 'Tool said 3 projects');
});
test('AI refuses bad input and stops at the daily limit', async () => {
  let r = await call(A, 'POST', '/api/ai', { messages: [{ role: 'system', content: 'x' }] }); assert.strictEqual(r.s, 400);
  r = await call(A, 'POST', '/api/ai', { messages: [] }); assert.strictEqual(r.s, 400);
  r = await call(A, 'POST', '/api/ai', { messages: [{ role: 'user', content: 'hi' }], model: 'other-model' }); assert.strictEqual(r.s, 200); assert.notStrictEqual(seen.at(-1).body.model, 'other-model', 'client cannot pick the model');
  r = await call(A, 'POST', '/api/ai', { messages: [{ role: 'user', content: 'hi' }] }); assert.strictEqual(r.s, 200, 'fifth request of the day');
  r = await call(A, 'POST', '/api/ai', { messages: [{ role: 'user', content: 'hi' }] }); assert.strictEqual(r.s, 429, 'limit of 5 a day reached');
});
