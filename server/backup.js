'use strict';
/* Full backup and restore.
   Backup (administrator): one JSON file with every shared list, the users (never a password or its hash — after a
   restore everyone gets a temporary password), the images attached to support issues, the server logs and the
   date-correction history. It is written piece by piece, so a large backup does not need much server memory, and it
   ends with "complete": true — a download that was cut off is refused when restoring.
   Restore: into an EMPTY database only. The lists and users go through the normal first-load (/api/bootstrap);
   images and logs follow in parts (restorePart), allowed only for a few hours after that first load and only to the
   administrator who did it. */
const FORMAT = 'project-management-backup';
const ISO = col => `to_char(${col} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
const LOGS = {
  change: { table: 'change_log', cols: ['user_id', 'user_name', 'collection', 'op', 'ref', 'ip'] },
  activity: { table: 'activity_log', cols: ['user_id', 'who', 'what', 'pid', 'type', 'app_time'] },
  auth: { table: 'auth_log', cols: ['login', 'user_id', 'event', 'ok', 'ip', 'ua'] },
};
const PAGE = 2000;

/* writes the backup to `out` (a stream); returns the counts */
async function stream(db, out, meta, alive = () => true) {
  const w = s => new Promise(ok => { if (out.write(s)) ok(); else out.once('drain', ok); });
  const counts = { collections: 0, users: 0, attachments: 0, change: 0, activity: 0, auth: 0, datefix: 0 };
  await w('{"format":' + JSON.stringify(FORMAT) + ',"version":1,"created":' + JSON.stringify(new Date().toISOString()) + ',"by":' + JSON.stringify(meta.by || '') + ',"data":{');
  const names = (await db.query('SELECT name FROM collections ORDER BY name')).map(r => r.name);
  for (const name of names) {
    if (!alive()) return null;
    const r = (await db.query('SELECT data FROM collections WHERE name = $1', [name]))[0]; if (!r) continue;
    await w((counts.collections ? ',' : '') + JSON.stringify(name) + ':' + JSON.stringify(r.data)); counts.collections++;
  }
  const users = (await db.query(`SELECT ${meta.userCols} FROM users ORDER BY id`)).map(meta.pubUser);
  counts.users = users.length;
  await w('},"users":' + JSON.stringify(users) + ',"attachments":[');
  const att = await db.query('SELECT id FROM attachments ORDER BY created_at, id');
  for (const a of att) {
    if (!alive()) return null;
    const r = (await db.query(`SELECT id, owner_id, ticket_id, name, mime, size, ${ISO('created_at')} AS created_at, translate(encode(data, 'base64'), E'\n', '') AS data FROM attachments WHERE id = $1`, [a.id]))[0]; if (!r) continue;
    await w((counts.attachments ? ',' : '') + JSON.stringify(r)); counts.attachments++;
  }
  await w('],"logs":{');
  let first = true;
  for (const [k, L] of Object.entries(LOGS)) {
    await w((first ? '' : ',') + JSON.stringify(k) + ':['); first = false;
    let last = 0;
    for (;;) {
      if (!alive()) return null;
      const rows = await db.query(`SELECT id, ${ISO('at')} AS at, ${L.cols.join(', ')} FROM ${L.table} WHERE id > $1 ORDER BY id LIMIT ${PAGE}`, [last]);
      if (!rows.length) break;
      last = +rows[rows.length - 1].id;
      await w((counts[k] ? ',' : '') + rows.map(({ id, ...x }) => JSON.stringify(x)).join(',')); counts[k] += rows.length;
      if (rows.length < PAGE) break;
    }
    await w(']');
  }
  const fx = await db.query(`SELECT ${ISO('at')} AS at, user_id, user_name, n, changes, ${ISO('undone_at')} AS undone_at FROM datefix_runs ORDER BY id`);
  counts.datefix = fx.length;
  await w(',"datefix":' + JSON.stringify(fx) + '},"counts":' + JSON.stringify(counts) + ',"complete":true}\n');
  return counts;
}

/* ---------- restore: images and logs, in parts ---------- */
const TS = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,6})?Z$/;
const s = (v, max) => (v === undefined || v === null) ? null : String(v).slice(0, max);
async function restorePart(db, part, rows, chk) {
  if (!Array.isArray(rows)) throw Object.assign(new Error('Nothing to restore.'), { status: 400 });
  if (part === 'attachments') {
    let n = 0;
    for (const a of rows.slice(0, 40)) {
      if (!a || !chk.attId.test(String(a.id)) || !(/^[A-Za-z0-9_-]{1,40}$/.test(String(a.ticket_id)) || (chk.docRef && chk.docRef.test(String(a.ticket_id)))) || !chk.mimes.includes(a.mime)) continue;
      const buf = Buffer.from(String(a.data || ''), 'base64'); if (!buf.length || buf.length > chk.maxImg || !chk.magicOk(buf, a.mime)) continue;
      const r = await db.query(`INSERT INTO attachments (id, owner_id, ticket_id, name, mime, size, data, created_at) VALUES ($1, $2, $3, $4, $5, $6, decode($7, 'base64'), coalesce($8::timestamptz, now())) ON CONFLICT (id) DO NOTHING RETURNING id`,
        [String(a.id), s(a.owner_id, 40) || '?', String(a.ticket_id), s(a.name, 120) || '', a.mime, buf.length, buf.toString('base64'), TS.test(String(a.created_at)) ? a.created_at : null]);
      n += r.length;
    }
    return n;
  }
  if (part === 'datefix') {
    const ok = rows.slice(0, 50).filter(x => x && TS.test(String(x.at)) && Array.isArray(x.changes));
    for (const x of ok) await db.query('INSERT INTO datefix_runs (at, user_id, user_name, n, changes, undone_at) VALUES ($1::timestamptz, $2, $3, $4, $5::jsonb, $6::timestamptz) RETURNING id', [x.at, s(x.user_id, 40), s(x.user_name, 120), Math.max(0, +x.n || 0), JSON.stringify(x.changes), TS.test(String(x.undone_at)) ? x.undone_at : null]);
    return ok.length;
  }
  const L = LOGS[part]; if (!L) throw Object.assign(new Error('Unknown part of the backup.'), { status: 400 });
  const max = { user_id: 40, user_name: 160, collection: 60, op: 200, ref: 120, ip: 80, who: 160, what: 2000, pid: 40, type: 60, app_time: 40, login: 80, event: 400, ua: 200 };
  const clean = rows.slice(0, PAGE * 2).filter(x => x && TS.test(String(x.at))).map(x => { const o = { at: x.at }; L.cols.forEach(c => { o[c] = c === 'ok' ? (x.ok === true || x.ok === 'true') : s(x[c], max[c] || 200); }); return o; });
  if (!clean.length) return 0;
  const types = L.cols.map(c => c + (c === 'ok' ? ' boolean' : ' text')).join(', ');
  await db.query(`INSERT INTO ${L.table} (at, ${L.cols.join(', ')}) SELECT x.at, ${L.cols.map(c => 'x.' + c).join(', ')} FROM jsonb_to_recordset($1::jsonb) AS x(at timestamptz, ${types}) RETURNING id`, [JSON.stringify(clean)]);
  return clean.length;
}
/* the administrator who just loaded a backup into the empty database may add its images and logs for a few hours */
async function restoreOpen(db, u) {
  const r = (await db.query("SELECT user_id, event, (at > now() - interval '6 hours') AS fresh FROM auth_log WHERE event LIKE 'bootstrap %' ORDER BY at DESC, id DESC LIMIT 1"))[0];
  return !!(r && r.user_id === u.id && r.fresh && /\(restore from a full backup/.test(r.event));
}
module.exports = { stream, restorePart, restoreOpen, FORMAT };
