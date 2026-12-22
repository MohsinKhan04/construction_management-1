'use strict';
/* Date correction for the live app.
   Until 3 Dec 2026 the live app used the demo date (16 Nov 2026) as "today", so everything made on the live app
   before then carries 16 Nov 2026. The server knows when each change really arrived (change_log) and when each
   activity was logged (activity_log), so it can put the real date back.

   Rules (kept deliberately strict — what cannot be dated with confidence is listed, never guessed):
   - Only values that are exactly 16 Nov 2026 ("2026-11-16", "2026-11-16 HH:MM" or "2026-11-16 (note)") are changed.
     Record numbers (e.g. DPR-P1-2026-11-16) and free text stay as they are.
   - Records loaded with the first data (no change on the live app) are never touched.
   - Records CREATED on the live app by a person (the save that created it carried at most 5 new records of that
     kind and the person's activity log has an entry within 2 minutes — the sample records the app adds by itself
     come in bulk and without one): every 16 Nov value is corrected. A time stamp gets the day on which a change
     to that record reached the server at that time of day; the record's own date (date / on / dt …) gets the day it
     was created; any other date gets the day of a time stamp next to it, or the one day the record was changed on.
   - Records that came with the first data and were CHANGED on the live app (and entries of lists without numbers):
     only time stamps that match both a change to that record and an activity-log entry at exactly that time.
   - Activity log: each entry gets the day the server received that exact entry.
   - Due dates the app works out from the raise date (approval due, RFI reply due, submittal due, enquiry target)
     move with it, keeping the same number of working days.
   - Changes made after a person's app already used the real date are not used for matching. */
const crypto = require('crypto');
const { kindOf, canon } = require('./merge');

const OLD = '2026-11-16';
const TZ = 'Asia/Kolkata';
const TIMED = /^2026-11-16 (\d\d):(\d\d)$/;
const isDateOnly = s => s === OLD || (s.startsWith(OLD + ' (') && s.endsWith(')'));
const ROOT_DATE_KEYS = new Set(['date', 'on', 'dt', 'raised', 'created', 'recv']);
/* due dates worked out from the raise date: collection → [raise-date field, [derived fields]] */
const DERIVED = { approvals: ['on', ['due']], rfis: ['date', ['due']], submittals: ['date', ['due']], enquiries: ['date', ['target']] };
/* one record per person/project and day: a correction that would make a second one for the same day is not made */
const ONE_PER_DAY = { dprs: 'pid', punches: 'uid', ts: 'wid', eqLog: 'eid' };
const SKIP_COLLECTIONS = new Set(['roleAcc', 'doa', 'v']);

/* ---------- dates ---------- */
const dayMs = 86400000;
const toMs = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const fromMs = ms => new Date(ms).toISOString().slice(0, 10);
const addDays = (d, n) => fromMs(toMs(d) + n * dayMs);
const dow = d => new Date(toMs(d)).getUTCDay();
const workday = d => dow(d) !== 0 && dow(d) !== 6;
const addWorkDays = (d, n) => { let c = d; while (n > 0) { c = addDays(c, 1); if (workday(c)) n--; } return c; };
const workDaysBetween = (a, b) => { let n = 0, c = a; while (c < b) { c = addDays(c, 1); if (workday(c)) n++; } return n; };
/* a due date worked out from 16 Nov, moved to the real raise date with the same number of working days */
function shiftDerived(v, day) {
  if (workday(v)) return addWorkDays(day, workDaysBetween(OLD, v));
  return addDays(day, Math.round((toMs(v) - toMs(OLD)) / dayMs));
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fdate = d => +d.slice(8, 10) + ' ' + MON[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4); // as the app shows dates: 1 Dec 2026
const fmtPath = p => p.map((k, i) => typeof k === 'number' ? '[' + k + ']' : (i ? '.' : '') + k).join('');

/* ---------- reading what the server knows ---------- */
async function load(db) {
  const cols = await db.query('SELECT name, data FROM collections ORDER BY name');
  const ist = `to_char(at AT TIME ZONE '${TZ}', 'YYYY-MM-DD HH24:MI')`;
  /* only changes from the weeks the live app could have used the demo date matter */
  const changes = await db.query(`SELECT ${ist} AS at, (extract(epoch FROM at) * 1000000)::bigint::text || coalesce(user_id, '') AS rq, user_id, collection, op, ref FROM change_log WHERE collection IS NOT NULL AND at < '2027-02-01' AND (op IN ('create', 'update', 'set') OR op LIKE 'add %') ORDER BY id`);
  const acts = await db.query(`SELECT ${ist} AS at, user_id, app_time, what FROM activity_log WHERE app_time LIKE '${OLD} %' ORDER BY id`);
  const cuts = await db.query(`SELECT user_id, to_char(min(at) AT TIME ZONE '${TZ}', 'YYYY-MM-DD HH24:MI') AS at FROM activity_log WHERE app_time >= '2026-11-17' AND user_id IS NOT NULL GROUP BY user_id`);
  const collections = {}; cols.forEach(r => { collections[r.name] = r.data; });
  return { collections, changes, acts, cuts };
}

/* ---------- working out the corrections (no database: easy to test) ---------- */
function plan(input) {
  const { collections, changes = [], acts = [], cuts = [] } = input;
  /* the moment each person's app started using the real date: their first activity entry dated after 16 Nov */
  const cut = new Map(cuts.map(x => [x.user_id, x.at]));
  const before = r => !cut.has(r.user_id) || r.at < cut.get(r.user_id);
  const ev = r => ({ day: r.at.slice(0, 10), min: +r.at.slice(11, 13) * 60 + +r.at.slice(14, 16), op: r.op });
  const events = new Map(), created = new Map();
  const uk = (c, ref) => c + '\u0001' + ref;
  /* a record made by a person, not one of the sample records the app adds by itself (those come many at a time, with no activity entry) */
  const mins = at => Math.round(Date.UTC(+at.slice(0, 4), +at.slice(5, 7) - 1, +at.slice(8, 10), +at.slice(11, 13), +at.slice(14, 16)) / 60000);
  const actMin = new Map(); acts.forEach(a => { if (!a.user_id || !a.at) return; if (!actMin.has(a.user_id)) actMin.set(a.user_id, []); actMin.get(a.user_id).push(mins(a.at)); });
  const perSave = new Map(); changes.forEach((r, i) => { if (r.op === 'create') { const k = (r.rq || 'row' + i) + '\u0001' + r.collection; perSave.set(k, (perSave.get(k) || 0) + 1); } });
  const byPerson = (r, i) => (perSave.get((r.rq || 'row' + i) + '\u0001' + r.collection) || 1) <= 5 && (r.collection === 'tickets' || (actMin.get(r.user_id) || []).some(m => Math.abs(m - mins(r.at)) <= 2));
  changes.forEach((r, i) => {
    if (!r.at || !before(r) || r.at.slice(0, 10) <= OLD) return;
    const op = String(r.op || '');
    if (/^add (\d+)/.test(op)) { if (!+op.match(/^add (\d+)/)[1]) return; }
    else if (!['create', 'update', 'set'].includes(op)) return;
    const k = uk(r.collection, /^add /.test(op) ? '' : String(r.ref || ''));
    if (!events.has(k)) events.set(k, []); events.get(k).push(ev(r));
    if (op === 'create' && !created.has(k) && byPerson(r, i)) created.set(k, r.at.slice(0, 10));
  });
  /* projects and enquiries made on the live app: their per-project entries (contract, WBS, schedule …) were made there too */
  const liveIds = new Map(); created.forEach((d, k) => { const [c, id] = k.split('\u0001'); if (c === 'projects' || c === 'enquiries') liveIds.set(id, d); });
  const actDays = new Map(); // exact app time → days the server received an entry with it
  const actRows = new Map(); // app time + text → days, in the order received
  acts.forEach(a => {
    if (!a.app_time || !a.app_time.startsWith(OLD + ' ') || a.at.slice(0, 10) <= OLD) return;
    const d = a.at.slice(0, 10);
    if (!actDays.has(a.app_time)) actDays.set(a.app_time, new Set()); actDays.get(a.app_time).add(d);
    const k = a.app_time + '\u0001' + String(a.what || '').slice(0, 2000);
    if (!actRows.has(k)) actRows.set(k, []); actRows.get(k).push(d);
  });

  const fixes = [], unsure = [];
  const near = (evs, m, lo, hi) => { const s = new Set(); evs.forEach(x => { let d = x.min - m, day = x.day; if (d > 720) { d -= 1440; day = addDays(day, 1); } else if (d <= -720) { d += 1440; day = addDays(day, -1); } if (d >= lo && d <= hi) s.add(day); }); return [...s].sort(); };
  const oneDay = evs => { const s = [...new Set(evs.map(x => x.day))]; return s.length === 1 ? s[0] : null; };

  /* resolves the 16 Nov values inside one unit (a record, a per-project entry or a list entry) */
  function unitFixes(root, evs, live, createdDay) {
    const leaves = [];
    (function walk(v, path) {
      if (typeof v === 'string') { const m = v.match(TIMED); if (m) leaves.push({ path, v, t: 1, m: +m[1] * 60 + +m[2] }); else if (isDateOnly(v)) leaves.push({ path, v, t: 0 }); return; }
      if (Array.isArray(v)) { v.forEach((x, i) => walk(x, path.concat(i))); return; }
      if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (!(path.length === 0 && k === 'id')) walk(v[k], path.concat(k)); });
    })(root, []);
    if (!leaves.length) return { out: [], bad: [] };
    const out = [], bad = [];
    const parentKey = l => typeof l.path[l.path.length - 1] === 'string' ? JSON.stringify(l.path.slice(0, -1)) : null;
    const groups = new Map(); // object → resolved days of its time stamps, and how many could not be dated
    leaves.filter(l => l.t).forEach(l => {
      let ds = near(evs, l.m, -2, 3); if (!ds.length) ds = near(evs, l.m, -2, 30);
      const ad = actDays.get(l.v);
      let day = null;
      if (ds.length === 1) day = live || (ad && ad.has(ds[0])) ? ds[0] : null;
      else if (ds.length > 1) { const both = ds.filter(d => ad && ad.has(d)); if (both.length === 1) day = both[0]; }
      else if (live) { const od = oneDay(evs); if (od) day = od; else if (ad && ad.size === 1) day = [...ad][0]; }
      const g = parentKey(l); if (g) { if (!groups.has(g)) groups.set(g, { days: [], miss: 0 }); if (day) groups.get(g).days.push(day); else groups.get(g).miss++; }
      if (day) out.push({ path: l.path, old: l.v, new: day + l.v.slice(10), why: 'time' });
      else if (live) bad.push({ path: l.path, old: l.v, why: ds.length > 1 ? 'changed at this time on ' + ds.length + ' different days' : 'no change found at this time' });
    });
    leaves.filter(l => !l.t).forEach(l => {
      const g = groups.get(parentKey(l)); let day = null, why = '';
      if (live) {
        if (l.path.length === 1 && ROOT_DATE_KEYS.has(l.path[0]) && createdDay) { day = createdDay; why = 'created'; }
        else if (g && g.days.length) { day = g.days.slice().sort()[0]; why = 'next to a time'; }
        else { const od = oneDay(evs); if (od) { day = od; why = 'changed on one day'; } }
      } else if (g && g.days.length && !g.miss && new Set(g.days).size === 1) { day = g.days[0]; why = 'next to a time'; }
      if (day) out.push({ path: l.path, old: l.v, new: day + l.v.slice(10), why });
      else if (live) bad.push({ path: l.path, old: l.v, why: 'changed on ' + [...new Set(evs.map(x => x.day))].length + ' different days' });
    });
    return { out, bad };
  }
  const label = (c, r, ref) => r && typeof r === 'object' ? String(r.id || r.no || r.code || r.name || ref).slice(0, 60) : String(ref);

  Object.keys(collections).sort().forEach(c => {
    if (SKIP_COLLECTIONS.has(c) || /^(roleAcc|doa)_[A-Z]/.test(c)) return; // settings, each company's own copy included
    const data = collections[c]; const kind = kindOf(data);
    if (kind === 'id') {
      data.forEach(r => {
        const k = uk(c, String(r.id)); const evs = events.get(k); if (!evs) return;
        const live = created.has(k);
        const { out, bad } = unitFixes(r, evs, live, created.get(k));
        if (live && DERIVED[c]) { const [anchor, ds] = DERIVED[c]; const a = out.find(x => x.path.length === 1 && x.path[0] === anchor && x.old === OLD);
          if (a) ds.forEach(f => { const v = r[f]; if (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && v > OLD && v <= '2026-12-31') { const n = shiftDerived(v, a.new); if (n !== v) out.push({ path: [f], old: v, new: n, why: 'due date moves with it' }); } });
          /* an approval's title written with the date (e.g. "DPR Sai Hospital Wing – 16 Nov 2026") */
          if (a && c === 'approvals' && typeof r.t === 'string' && r.t.includes(fdate(OLD))) out.push({ path: ['t'], old: r.t, new: r.t.split(fdate(OLD)).join(fdate(a.new)), why: 'title moves with it' }); }
        out.forEach(x => fixes.push(Object.assign({ c, kind, ref: String(r.id), label: label(c, r, r.id), field: fmtPath(x.path) }, x)));
        bad.forEach(x => unsure.push(Object.assign({ c, ref: String(r.id), label: label(c, r, r.id), field: fmtPath(x.path) }, x)));
      });
    } else if (kind === 'key') {
      Object.keys(data).forEach(key => {
        const k = uk(c, key); const evs = events.get(k); if (!evs) return;
        const live = liveIds.has(key);
        const { out, bad } = unitFixes(data[key], evs, live, liveIds.get(key) || null);
        out.forEach(x => fixes.push(Object.assign({ c, kind, ref: key, label: key, field: fmtPath(x.path) }, x)));
        bad.forEach(x => unsure.push(Object.assign({ c, ref: key, label: key, field: fmtPath(x.path) }, x)));
      });
    } else if (kind === 'set' && c === 'audit') {
      const groups = new Map();
      data.forEach((a, i) => { if (!a || typeof a !== 'object' || typeof a.t !== 'string' || !TIMED.test(a.t)) return; const k = a.t + '\u0001' + String(a.what || '').slice(0, 2000); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
      groups.forEach((idx, k) => {
        const days = actRows.get(k); if (!days) return; // not received on the live app: came with the first data
        const uniq = [...new Set(days)];
        let assign = null;
        if (uniq.length === 1) assign = idx.map(() => uniq[0]);
        else if (days.length === idx.length) assign = days.slice().sort().reverse(); // newest entry first, as the log is kept
        if (!assign) { idx.forEach(i => unsure.push({ c, ref: i, label: String(data[i].what || '').slice(0, 60), field: 't', path: ['t'], old: data[i].t, why: 'the same entry was received on ' + uniq.length + ' different days' })); return; }
        idx.forEach((i, j) => { const a = data[i]; const n = Object.assign({}, a, { t: assign[j] + a.t.slice(10) }); fixes.push({ c, kind, ref: i, label: String(a.what || '').slice(0, 60), field: 't', path: ['t'], old: a.t, new: n.t, why: 'activity received', entry: a, next: n }); });
      });
    } else if (kind === 'set') {
      const evs = events.get(uk(c, '')); if (!evs) return;
      data.forEach((a, i) => {
        if (!a || typeof a !== 'object') return;
        const { out } = unitFixes(a, evs, false, null); if (!out.length) return;
        const n = JSON.parse(JSON.stringify(a)); out.forEach(x => setIn(n, x.path, x.new));
        out.forEach(x => fixes.push(Object.assign({ c, kind, ref: i, label: String(a.what || a.c || a.n || a.t || '').slice(0, 60) || 'entry ' + (i + 1), field: fmtPath(x.path), entry: a, next: n }, x)));
      });
    }
  });

  /* never make a second DPR / punch / timesheet / equipment log for the same day */
  Object.entries(ONE_PER_DAY).forEach(([c, by]) => {
    const list = collections[c]; if (!Array.isArray(list)) return;
    const moving = new Map(fixes.filter(f => f.c === c && f.field === 'date').map(f => [f.ref, f.new]));
    if (!moving.size) return;
    const taken = new Map(); list.forEach(r => { if (!r || typeof r !== 'object') return; const d = moving.get(String(r.id)) || r.date; const k = r[by] + '\u0001' + d; taken.set(k, (taken.get(k) || 0) + 1); });
    list.forEach(r => { const d = moving.get(String(r && r.id)); if (!d || taken.get(r[by] + '\u0001' + d) < 2) return;
      for (let i = fixes.length - 1; i >= 0; i--) if (fixes[i].c === c && fixes[i].ref === String(r.id)) fixes.splice(i, 1);
      unsure.push({ c, ref: String(r.id), label: String(r.id), field: 'date', path: ['date'], old: r.date, why: 'another record for ' + d + ' already exists — check the two and keep one' }); });
  });
  const hash = crypto.createHash('sha256').update(canon(fixes.map(f => [f.c, f.ref, f.path, f.old, f.new]))).digest('hex').slice(0, 32);
  return { fixes, unsure, hash };
}

/* ---------- applying and undoing ---------- */
function getIn(o, path) { return path.reduce((v, k) => v == null ? undefined : v[k], o); }
function setIn(o, path, val) { const p = path.slice(0, -1).reduce((v, k) => v == null ? undefined : v[k], o); if (p != null && typeof p === 'object') p[path[path.length - 1]] = val; }

/* applies leaf changes to one collection; a value that someone has changed since the check is left alone */
function applyTo(data, list, back) {
  const kind = kindOf(data); const done = [];
  if (kind === 'id') {
    const byId = new Map(data.map(r => [String(r.id), r]));
    list.forEach(f => { const r = byId.get(f.ref); const from = back ? f.new : f.old, to = back ? f.old : f.new; if (r && getIn(r, f.path) === from) { setIn(r, f.path, to); done.push(f); } });
  } else if (kind === 'key') {
    list.forEach(f => { const from = back ? f.new : f.old, to = back ? f.old : f.new; if (Object.prototype.hasOwnProperty.call(data, f.ref) && getIn(data[f.ref], f.path) === from) { if (f.path.length) setIn(data[f.ref], f.path, to); else data[f.ref] = to; done.push(f); } });
  } else if (Array.isArray(data)) { // list entries without numbers: find each by its whole content
    const per = new Map(); list.forEach(f => { const from = back ? f.next : f.entry, to = back ? f.entry : f.next; const k = canon(from) + '\u0002' + canon(to) + '\u0002' + f.ref; if (!per.has(k)) per.set(k, { from: canon(from), to, fs: [] }); per.get(k).fs.push(f); });
    const used = new Set();
    per.forEach(x => { const i = data.findIndex((a, j) => !used.has(j) && canon(a) === x.from); if (i < 0) return; used.add(i); data[i] = JSON.parse(JSON.stringify(x.to)); x.fs.forEach(f => done.push(f)); });
  }
  return done;
}
async function writeCollections(db, byCol, user, back) {
  const done = [];
  for (const [c, list] of byCol) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const r = await db.query('SELECT data, version::text AS version FROM collections WHERE name = $1', [c]); if (!r[0]) break;
      const data = r[0].data; const d = applyTo(data, list, back); if (!d.length) break;
      const w = await db.query('UPDATE collections SET data = $2::jsonb, version = version + 1, updated_at = now(), updated_by = $3 WHERE name = $1 AND version = $4::bigint RETURNING version::text AS version', [c, JSON.stringify(data), user.id, r[0].version]);
      if (w[0]) { done.push(...d); break; }
    }
  }
  return done;
}
const group = list => { const m = new Map(); list.forEach(f => { if (!m.has(f.c)) m.set(f.c, []); m.get(f.c).push(f); }); return m; };
async function logChanges(db, user, ip, list, op) {
  const seen = new Set(); const rows = [];
  list.forEach(f => { const k = f.c + '\u0001' + (typeof f.ref === 'number' ? '' : f.ref); if (seen.has(k)) return; seen.add(k); rows.push({ c: f.c, o: op, r: typeof f.ref === 'number' ? '' : String(f.ref).slice(0, 120) }); });
  if (rows.length) await db.query('INSERT INTO change_log (user_id, user_name, collection, op, ref, ip) SELECT $1, $2, x.c, x.o, x.r, $3 FROM jsonb_to_recordset($4::jsonb) AS x(c text, o text, r text) RETURNING id', [user.id, user.name, ip, JSON.stringify(rows.slice(0, 5000))]);
}
async function lastRun(db) { const r = await db.query("SELECT id::text AS id, to_char(at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI') AS at, user_name, n, to_char(undone_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI') AS undone FROM datefix_runs ORDER BY id DESC LIMIT 1"); return r[0] || null; }
async function preview(db) { const p = plan(await load(db)); const pick = f => ({ c: f.c, ref: f.ref, label: f.label, field: f.field, old: f.old, new: f.new, why: f.why }); return { fixes: p.fixes.map(pick), unsure: p.unsure.map(pick), hash: p.hash, last: await lastRun(db) }; }
async function apply(db, user, hash, ip) {
  const p = plan(await load(db));
  if (p.hash !== hash) return { changed: true };
  if (!p.fixes.length) return { applied: 0 };
  const done = await writeCollections(db, group(p.fixes), user, false);
  const run = await db.query('INSERT INTO datefix_runs (user_id, user_name, n, changes) VALUES ($1, $2, $3, $4::jsonb) RETURNING id::text AS id', [user.id, user.name, done.length, JSON.stringify(done)]);
  await logChanges(db, user, ip, done, 'date corrected (16 Nov 2026)');
  return { applied: done.length, run: run[0].id };
}
async function undo(db, user, ip) {
  const r = await db.query('SELECT id::text AS id, changes FROM datefix_runs WHERE undone_at IS NULL ORDER BY id DESC LIMIT 1'); if (!r[0]) return { undone: 0, none: true };
  const done = await writeCollections(db, group(r[0].changes || []), user, true);
  await db.query('UPDATE datefix_runs SET undone_at = now() WHERE id = $1::bigint RETURNING id', [r[0].id]);
  await logChanges(db, user, ip, done, 'date correction undone');
  return { undone: done.length };
}
module.exports = { plan, load, preview, apply, undo, shiftDerived, applyTo };
