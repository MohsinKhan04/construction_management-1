'use strict';
/* Database access. Production uses the `pg` driver (Neon). Tests can set PM_DB_DRIVER=psql
   to run the same SQL through the psql client against a local Postgres. */
const fs = require('fs'); const path = require('path');
function pgDb(url) {
  const { Pool } = require('pg');
  const needSsl = /sslmode=(require|verify)/.test(url) || /neon\.tech/.test(url);
  const pool = new Pool({ connectionString: url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, ''), ssl: needSsl ? { rejectUnauthorized: true } : undefined, max: +(process.env.PG_POOL_MAX || 5), idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000 });
  pool.on('error', e => console.error('pg pool error', e.message));
  return { query: async (sql, params = []) => (await pool.query(sql, params)).rows, raw: async sql => { await pool.query(sql); }, end: () => pool.end() };
}
function psqlDb(url) {
  const { spawnSync } = require('child_process');
  const q = v => "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "''").replace(/\n/g, '\\n').replace(/\r/g, '\\r') + "'";
  const run = input => { const r = spawnSync('psql', [url, '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status !== 0) { const err = new Error((r.stderr || 'psql failed').trim()); throw err; } return r.stdout; };
  return {
    query: async (sql, params = []) => {
      let s = sql, ps = []; const map = {}; let n = 0;
      params.forEach((v, i) => { if (v === null || v === undefined) map[i + 1] = 'NULL'; else { n++; map[i + 1] = '$' + n; ps.push(v); } });
      s = s.replace(/\$(\d+)/g, (m, d) => map[+d] || m);
      const out = run(`WITH t AS (${s}) SELECT coalesce(json_agg(t), '[]'::json) FROM t ${ps.length ? '\\bind ' + ps.map(v => q(typeof v === 'object' ? JSON.stringify(v) : v)).join(' ') : ''} \\g\n`);
      return JSON.parse(out.trim() || '[]');
    },
    raw: async sql => { run(sql); }, end: async () => {},
  };
}
function createDb(url) { if (!url) throw new Error('DATABASE_URL is not set'); return process.env.PM_DB_DRIVER === 'psql' ? psqlDb(url) : pgDb(url); }
async function migrate(db) { await db.raw(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8')); }
module.exports = { createDb, migrate };
