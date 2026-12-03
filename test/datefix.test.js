'use strict';
/* Date correction rules (server/datefix.js) on a made-up database: demo records, records made on the live app
   while it still used 16 Nov 2026 as "today", and records made after the app used the real date.
   No database needed: node --test test/datefix.test.js */
const test = require('node:test'); const assert = require('node:assert');
const { plan, applyTo, shiftDerived } = require('../server/datefix');
const clone = x => JSON.parse(JSON.stringify(x));

/* times are India time, as the server reads them */
const changes = [
  { at: '2026-11-30 10:05', user_id: 'U1', collection: 'projects', op: 'create', ref: 'P9' },
  { at: '2026-11-30 10:06', user_id: 'U1', collection: 'wbs', op: 'set', ref: 'P9' },
  { at: '2026-11-30 10:06', user_id: 'U1', collection: 'wbsLog', op: 'add 1 / remove 0', ref: '' },
  { at: '2026-12-01 14:20', user_id: 'U4', collection: 'approvals', op: 'create', ref: 'AP-1150' },
  { at: '2026-12-01 11:06', user_id: 'U2', collection: 'approvals', op: 'update', ref: 'AP-1100' },
  { at: '2026-11-30 18:02', user_id: 'U6', collection: 'dprs', op: 'create', ref: 'DPR-P9-2026-11-16' },
  { at: '2026-12-01 09:16', user_id: 'U2', collection: 'dprs', op: 'update', ref: 'DPR-P9-2026-11-16' },
  { at: '2026-12-01 09:30', user_id: 'U6', collection: 'dprs', op: 'create', ref: 'DPR-P8-2026-11-16' },
  { at: '2026-11-28 11:00', user_id: 'U6', collection: 'rfis', op: 'create', ref: 'RFI/1' },
  { at: '2026-11-30 12:00', user_id: 'U1', collection: 'enquiries', op: 'create', ref: 'ENQ/26-27/040' },
  { at: '2026-11-30 15:00', user_id: 'U5', collection: 'ncrs', op: 'create', ref: 'NCR/1' },
  { at: '2026-12-02 16:00', user_id: 'U5', collection: 'ncrs', op: 'update', ref: 'NCR/1' },
  { at: '2026-12-01 12:00', user_id: 'U7', collection: 'tickets', op: 'create', ref: 'T1' },
  { at: '2026-12-02 00:03', user_id: 'U6', collection: 'indents', op: 'create', ref: 'IND/1' },
  { at: '2026-12-01 10:00', user_id: 'U6', collection: 'indents', op: 'create', ref: 'IND/2' },
  { at: '2026-12-02 10:01', user_id: 'U6', collection: 'indents', op: 'update', ref: 'IND/2' },
  { at: '2026-12-03 18:00', user_id: 'U5', collection: 'indents', op: 'create', ref: 'IND/3' }, // after U5's app used the real date
  { at: '2026-12-01 10:00', user_id: 'U6', collection: 'audit', op: 'add 1 / remove 0', ref: '' },
  { at: '2026-12-02 10:00', user_id: 'U6', collection: 'audit', op: 'add 1 / remove 0', ref: '' },
  /* sample records the app added by itself when a screen was first opened: many in one save, no activity entry */
  ...[1, 2, 3, 4, 5, 6].map(n => ({ at: '2026-11-30 10:01', rq: 'save-77', user_id: 'U1', collection: 'submittals', op: 'create', ref: 'SUB/' + n })),
  { at: '2026-12-01 16:00', user_id: 'U4', collection: 'files', op: 'create', ref: 'F-0001' }, // no activity entry around it
];
const act = (at, user_id, app_time) => ({ at, user_id, app_time, what: 'Did something' });
const acts = [
  act('2026-11-30 10:05', 'U1', '2026-11-16 10:05'), act('2026-12-01 14:20', 'U4', '2026-11-16 14:20'), act('2026-12-01 09:30', 'U6', '2026-11-16 09:30'),
  act('2026-11-28 11:00', 'U6', '2026-11-16 11:00'), act('2026-11-30 12:00', 'U1', '2026-11-16 12:00'), act('2026-11-30 15:00', 'U5', '2026-11-16 15:00'),
  act('2026-12-02 00:03', 'U6', '2026-11-16 23:58'),
  { at: '2026-12-01 11:06', user_id: 'U2', app_time: '2026-11-16 11:05', what: 'Approved AP-1100' },
  { at: '2026-11-30 18:02', user_id: 'U6', app_time: '2026-11-16 18:02', what: 'Submitted DPR – New' },
  { at: '2026-11-30 10:06', user_id: 'U1', app_time: '2026-11-16 10:06', what: 'WBS assigned to New' },
  { at: '2026-12-01 10:00', user_id: 'U6', app_time: '2026-11-16 10:00', what: 'Punch in' },
  { at: '2026-12-02 10:00', user_id: 'U6', app_time: '2026-11-16 10:00', what: 'Punch in' },
];
const cuts = [{ user_id: 'U5', at: '2026-12-03 17:30' }];
const data = () => ({
  projects: [{ id: 'P1', name: 'Demo hospital', start: '2026-04-01' }, { id: 'P9', name: 'New', start: '2026-11-16' }],
  approvals: [
    { id: 'AP-1150', kind: 'dpr', t: 'DPR New – 16 Nov 2026', on: '2026-11-16', at: '2026-11-16 14:20', due: '2026-11-18', status: 'Pending' },
    { id: 'AP-1100', kind: 'quote', on: '2026-11-16', at: '2026-11-16 09:40', due: '2026-11-18', status: 'Approved', decAt: '2026-11-16 11:05' },
    { id: 'AP-1099', kind: 'quote', on: '2026-11-16', at: '2026-11-16 09:30', status: 'Pending' },
  ],
  dprs: [
    { id: 'DPR-P1-2026-11-15', pid: 'P1', date: '2026-11-15' },
    { id: 'DPR-P9-2026-11-16', pid: 'P9', date: '2026-11-16', sub: '2026-11-16 18:02', hist: [{ at: '2026-11-16 18:02', ev: 'Submitted' }, { at: '2026-11-16 09:15', ev: 'Approved' }] },
    { id: 'DPR-P8-2026-11-16', pid: 'P8', date: '2026-11-16', sub: '2026-11-16 09:30' },
    { id: 'DPR-P8-2026-12-01', pid: 'P8', date: '2026-12-01', sub: '2026-12-01 17:45' },
  ],
  rfis: [{ id: 'RFI/1', date: '2026-11-16', due: '2026-11-18' }],
  enquiries: [{ id: 'ENQ/26-27/040', date: '2026-11-16', target: '2026-11-25' }],
  ncrs: [{ id: 'NCR/1', date: '2026-11-16', closed: '2026-11-16' }],
  tickets: [{ id: 'T1', at: '2026-11-16 12:00', upd: '2026-11-16 12:00', log: [{ at: '2026-11-16 12:00', t: 'Raised the issue' }] }],
  indents: [{ id: 'IND/1', at: '2026-11-16 23:58', need: '2026-11-20' }, { id: 'IND/2', at: '2026-11-16 10:00' }, { id: 'IND/3', need: '2026-11-16' }],
  incidents: [{ id: 'INC/1', dt: '2026-11-16 (from DPR)' }],
  wbs: { P1: { start: '2026-04-01', els: [{ c: '1', ps: '2026-11-16' }] }, P9: { start: '2026-11-16', els: [{ c: '1', ps: '2026-11-16' }] } },
  wbsLog: [{ at: '2026-11-16 10:06', pid: 'P9', what: 'WBS assigned' }, { at: '2026-11-16 08:00', pid: 'P1', what: 'demo entry' }],
  audit: [{ t: '2026-11-16 10:00', who: 'SE', what: 'Punch in' }, { t: '2026-11-16 10:00', who: 'SE', what: 'Punch in' }, { t: '2026-11-16 18:02', who: 'SE', what: 'Submitted DPR – New' }, { t: '2026-11-16 09:00', who: 'MD', what: 'Start' }],
  submittals: [1, 2, 3, 4, 5, 6].map(n => ({ id: 'SUB/' + n, date: '2026-11-09', due: '2026-11-16', hist: [{ at: '2026-11-16 09:00' }] })),
  files: [{ id: 'F-0001', at: '2026-11-16 16:00' }],
  doa: { variationMD: 500000 },
});
const run = () => plan({ collections: data(), changes, acts, cuts });
const fix = (p, c, ref, field) => p.fixes.find(f => f.c === c && String(f.ref) === String(ref) && f.field === field);
const val = (p, c, ref, field) => { const f = fix(p, c, ref, field); return f ? f.new : undefined; };

test('records made on the live app get the day they reached the server', () => {
  const p = run();
  assert.strictEqual(val(p, 'approvals', 'AP-1150', 'on'), '2026-12-01');
  assert.strictEqual(val(p, 'approvals', 'AP-1150', 'at'), '2026-12-01 14:20');
  assert.strictEqual(val(p, 'dprs', 'DPR-P9-2026-11-16', 'date'), '2026-11-30');
  assert.strictEqual(val(p, 'dprs', 'DPR-P9-2026-11-16', 'sub'), '2026-11-30 18:02');
  assert.strictEqual(val(p, 'dprs', 'DPR-P9-2026-11-16', 'hist[0].at'), '2026-11-30 18:02');
  assert.strictEqual(val(p, 'dprs', 'DPR-P9-2026-11-16', 'hist[1].at'), '2026-12-01 09:15', 'approved the next day');
  assert.strictEqual(val(p, 'tickets', 'T1', 'log[0].at'), '2026-12-01 12:00');
  assert.strictEqual(val(p, 'projects', 'P9', 'start'), '2026-11-30');
  assert.strictEqual(val(p, 'incidents', 'INC/1', 'dt'), undefined, 'no change on the live app → untouched');
});
test('a time just before midnight synced just after it keeps the evening day', () => {
  assert.strictEqual(val(run(), 'indents', 'IND/1', 'at'), '2026-12-01 23:58');
});
test('due dates move with the raise date and keep their working days', () => {
  const p = run();
  assert.strictEqual(val(p, 'approvals', 'AP-1150', 'due'), '2026-12-03', 'Tue + 2 working days');
  assert.strictEqual(val(p, 'approvals', 'AP-1150', 't'), 'DPR New – 1 Dec 2026', 'the date in an approval title');
  assert.strictEqual(val(p, 'rfis', 'RFI/1', 'date'), '2026-11-28');
  assert.strictEqual(val(p, 'rfis', 'RFI/1', 'due'), '2026-12-01', 'Sat + 2 working days');
  assert.strictEqual(val(p, 'enquiries', 'ENQ/26-27/040', 'target'), '2026-12-09', 'Mon + 7 working days');
  assert.strictEqual(shiftDerived('2026-11-23', '2026-11-30'), '2026-12-07');
  assert.strictEqual(fix(p, 'approvals', 'AP-1100', 'due'), undefined, 'demo approval: due date untouched');
  assert.strictEqual(fix(p, 'indents', 'IND/1', 'need'), undefined, 'a date the user typed is not moved');
});
test('demo records changed on the live app: only the change itself is corrected', () => {
  const p = run();
  assert.strictEqual(val(p, 'approvals', 'AP-1100', 'decAt'), '2026-12-01 11:05');
  assert.strictEqual(fix(p, 'approvals', 'AP-1100', 'on'), undefined); assert.strictEqual(fix(p, 'approvals', 'AP-1100', 'at'), undefined);
  assert.ok(!p.fixes.some(f => f.ref === 'AP-1099'), 'untouched demo approval');
  assert.ok(!p.unsure.some(f => f.ref === 'AP-1100'), 'demo values are not listed as problems');
  assert.ok(!p.fixes.some(f => f.c === 'wbs' && f.ref === 'P1'));
});
test('per-project entries of a project made on the live app', () => {
  const p = run();
  assert.strictEqual(val(p, 'wbs', 'P9', 'start'), '2026-11-30'); assert.strictEqual(val(p, 'wbs', 'P9', 'els[0].ps'), '2026-11-30');
});
test('lists without numbers: activity log and WBS log', () => {
  const p = run(); const au = p.fixes.filter(f => f.c === 'audit');
  assert.deepStrictEqual(au.map(f => [f.ref, f.new]).sort(), [[0, '2026-12-02 10:00'], [1, '2026-12-01 10:00'], [2, '2026-11-30 18:02']]);
  assert.strictEqual(val(p, 'wbsLog', 0, 'at'), '2026-11-30 10:06'); assert.strictEqual(fix(p, 'wbsLog', 1, 'at'), undefined, 'demo entry');
});
test('what cannot be dated with confidence is listed, not guessed', () => {
  const p = run(); const u = (c, ref, field) => p.unsure.find(f => f.c === c && f.ref === ref && f.field === field);
  assert.strictEqual(val(p, 'ncrs', 'NCR/1', 'date'), '2026-11-30');
  assert.ok(u('ncrs', 'NCR/1', 'closed'), 'closed on one of two days');
  assert.ok(u('indents', 'IND/2', 'at'), '10:00 on two different days');
  assert.ok(u('dprs', 'DPR-P8-2026-11-16', 'date'), 'a DPR already exists for that day');
  assert.ok(!p.fixes.some(f => f.ref === 'DPR-P8-2026-11-16'), 'nothing in that DPR is changed');
});
test('sample records the app added by itself are left alone', () => {
  const p = run(); assert.ok(!p.fixes.some(f => f.c === 'submittals') && !p.unsure.some(f => f.c === 'submittals'));
  assert.ok(!p.fixes.some(f => f.c === 'files'), 'a new record with no activity entry around it is not treated as typed in by a person');
  assert.strictEqual(val(p, 'tickets', 'T1', 'at'), '2026-12-01 12:00', 'raising an issue writes no activity entry, but it is a person');
});
test('changes made after the app used the real date are not used', () => {
  const p = run(); assert.ok(!p.fixes.some(f => f.ref === 'IND/3') && !p.unsure.some(f => f.ref === 'IND/3'));
});
test('record numbers and the plan check', () => {
  const p = run(); assert.ok(!p.fixes.some(f => f.field === 'id'));
  assert.strictEqual(run().hash, p.hash, 'same data → same check number');
  const d = data(); d.approvals[0].at = '2026-11-16 14:21'; assert.notStrictEqual(plan({ collections: d, changes, acts, cuts }).hash, p.hash);
});
test('apply, then undo, gives back exactly the original', () => {
  const p = run(); const orig = data(); const cur = clone(orig);
  const byC = {}; p.fixes.forEach(f => (byC[f.c] = byC[f.c] || []).push(f));
  const done = []; Object.entries(byC).forEach(([c, l]) => done.push(...applyTo(cur[c], l, false)));
  assert.strictEqual(done.length, p.fixes.length);
  assert.strictEqual(cur.dprs[1].date, '2026-11-30'); assert.strictEqual(cur.dprs[1].id, 'DPR-P9-2026-11-16', 'record number kept');
  assert.strictEqual(cur.audit[0].t, '2026-12-02 10:00'); assert.strictEqual(cur.audit[1].t, '2026-12-01 10:00'); assert.strictEqual(cur.audit[3].t, '2026-11-16 09:00');
  const again = plan({ collections: cur, changes, acts, cuts }); assert.strictEqual(again.fixes.length, 0, 'nothing left to correct');
  cur.ncrs[0].closed = '2026-12-02'; // someone fixed this by hand meanwhile
  Object.entries(byC).forEach(([c, l]) => applyTo(cur[c], l, true));
  const want = clone(orig); want.ncrs[0].closed = '2026-12-02';
  assert.deepStrictEqual(cur, want);
});
