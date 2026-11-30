'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { diff, applyPatch, canon } = require('../server/merge');
const clone = x => JSON.parse(JSON.stringify(x));
test('two users add different records to the same list', () => {
  const base = [{ id: 'D1', q: 1 }];
  const a = [{ id: 'D2', q: 2 }, ...clone(base)]; const b = [...clone(base), { id: 'D3', q: 3 }];
  let srv = applyPatch(clone(base), diff(base, a)); srv = applyPatch(srv, diff(base, b));
  assert.deepStrictEqual(srv.map(x => x.id), ['D2', 'D1', 'D3']);
});
test('edit and delete by id', () => {
  const base = [{ id: 1, s: 'Open' }, { id: 2, s: 'Open' }];
  const cur = [{ id: 1, s: 'Closed' }];
  assert.deepStrictEqual(applyPatch(clone(base), diff(base, cur)), [{ id: 1, s: 'Closed' }]);
});
test('content lists (audit) merge and keep newest first', () => {
  const base = [{ t: '1', what: 'a' }];
  const a = [{ t: '2', what: 'b' }, ...clone(base)]; const b = [{ t: '3', what: 'c' }, ...clone(base)];
  let srv = applyPatch(clone(base), diff(base, a)); srv = applyPatch(srv, diff(base, b));
  assert.deepStrictEqual(srv.map(x => x.what), ['c', 'b', 'a']);
});
test('maps merge per key', () => {
  const base = { P1: { x: 1 }, P2: { x: 2 } };
  const a = { P1: { x: 9 }, P2: { x: 2 } }; const b = { P1: { x: 1 }, P2: { x: 2 }, P3: { x: 3 } };
  let srv = applyPatch(clone(base), diff(base, a)); srv = applyPatch(srv, diff(base, b));
  assert.deepStrictEqual(srv, { P1: { x: 9 }, P2: { x: 2 }, P3: { x: 3 } });
});
test('key order from the database does not create false changes', () => {
  const base = [{ id: 'A', b: 1, a: 2 }]; const cur = [{ a: 2, id: 'A', b: 1 }];
  assert.strictEqual(diff(base, cur), null);
});
test('prototype pollution keys are ignored', () => {
  const p = JSON.parse('{"kind":"key","set":{"__proto__":{"polluted":true},"ok":1},"del":[]}');
  const o = applyPatch({}, p); assert.strictEqual(o.ok, 1); assert.strictEqual({}.polluted, undefined);
});
test('scalar values', () => { assert.deepStrictEqual(diff(1, 2), { kind: 'val', val: 2 }); assert.strictEqual(diff('a', 'a'), null); });
test('canon sorts keys', () => { assert.strictEqual(canon({ b: 1, a: [1, { d: 1, c: 2 }] }), '{"a":[1,{"c":2,"d":1}],"b":1}'); });
