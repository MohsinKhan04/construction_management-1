'use strict';
/* Record-level merge shared by the server and the app (the app embeds the same code).
   A patch describes what one user changed in one collection since their last sync, so
   changes from different users to different records never overwrite each other. */
function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return JSON.stringify(x === undefined ? null : x);
}
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
function kindOf(v) {
  if (Array.isArray(v)) return v.length && v.every(x => isObj(x) && x.id !== undefined && x.id !== null) ? 'id' : 'set';
  if (isObj(v)) return 'key';
  return 'val';
}
function diff(base, cur) {
  const k = kindOf(cur);
  if (k === 'id' && (base === undefined || (Array.isArray(base) && (!base.length || kindOf(base) === 'id')))) {
    const bm = new Map((base || []).map(x => [String(x.id), canon(x)]));
    const up = [], seen = new Set();
    cur.forEach((x, i) => { const id = String(x.id); seen.add(id); if (bm.get(id) !== canon(x)) up.push({ r: x, i: bm.has(id) ? -1 : i }); });
    const rm = [...bm.keys()].filter(id => !seen.has(id));
    return up.length || rm.length ? { kind: 'id', up, rm } : null;
  }
  if (Array.isArray(cur) && (base === undefined || Array.isArray(base))) {
    const cnt = new Map(); (base || []).forEach(x => { const c = canon(x); cnt.set(c, (cnt.get(c) || 0) + 1); });
    const add = [], addIdx = [];
    cur.forEach((x, i) => { const c = canon(x); const n = cnt.get(c) || 0; if (n > 0) cnt.set(c, n - 1); else { add.push(x); addIdx.push(i); } });
    const rm = []; cnt.forEach((n, c) => { for (let j = 0; j < n; j++) rm.push(c); });
    const front = addIdx.length > 0 && addIdx.every((v, j) => v === j);
    return add.length || rm.length ? { kind: 'set', add, rm, front } : null;
  }
  if (k === 'key' && (base === undefined || isObj(base))) {
    const set = {}, del = []; const b = base || {};
    Object.keys(cur).forEach(key => { if (!(key in b) || canon(b[key]) !== canon(cur[key])) set[key] = cur[key]; });
    Object.keys(b).forEach(key => { if (!(key in cur)) del.push(key); });
    return Object.keys(set).length || del.length ? { kind: 'key', set, del } : null;
  }
  return canon(base) === canon(cur) ? null : { kind: 'val', val: cur };
}
function applyPatch(cur, p) {
  switch (p.kind) {
    case 'val': return p.val === undefined ? null : p.val;
    case 'id': {
      const rm = new Set((p.rm || []).map(String));
      const arr = (Array.isArray(cur) ? cur : []).filter(x => !(isObj(x) && x.id != null && rm.has(String(x.id))));
      const pos = new Map(); arr.forEach((x, i) => { if (isObj(x) && x.id != null) pos.set(String(x.id), i); });
      const front = [], back = [];
      (p.up || []).forEach(u => { if (!u || !isObj(u.r) || u.r.id == null) return; const k = String(u.r.id); if (pos.has(k)) arr[pos.get(k)] = u.r; else { (u.i === 0 ? front : back).push(u.r); pos.set(k, -1); } });
      return front.concat(arr, back);
    }
    case 'set': {
      const arr = (Array.isArray(cur) ? cur : []).slice();
      (p.rm || []).forEach(c => { const i = arr.findIndex(x => canon(x) === c); if (i >= 0) arr.splice(i, 1); });
      const add = Array.isArray(p.add) ? p.add : [];
      return p.front ? add.concat(arr) : arr.concat(add);
    }
    case 'key': {
      const o = isObj(cur) ? Object.assign({}, cur) : {};
      Object.entries(p.set || {}).forEach(([k, v]) => { if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') o[k] = v; });
      (p.del || []).forEach(k => { delete o[k]; });
      return o;
    }
    default: throw new Error('bad patch kind');
  }
}
if (typeof module !== 'undefined') module.exports = { canon, kindOf, diff, applyPatch };
