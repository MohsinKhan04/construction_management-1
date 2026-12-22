/* ================= Setup per company (owner, 22 Dec 2026: "Keep Settings company wise") =================
   The storage is in entcfg.js (loaded before app.js). This file:
   A. keeps the per-company settings in place whenever the whole state is replaced (each save and each redraw);
   B. shows on every Setup section whose settings it holds ("Settings of Matri Globe Turnkey — Vardan Buildcon keeps
      its own"), and says so where a list is shared (users) or already followed the company;
   C. "Copy from <other company>" on each section that is per company, for the people who may change that section:
      single settings (approval limits, purchase rules, role access, RACI, task settings, rate defaults) are replaced;
      lists (WBS templates, checklists, standard analyses, basic rates, vendors) only gain the items this company does
      not have yet; items that differ are replaced only when ticked. Nothing else changes, and the copy is logged. */

/* ---------- A. keep the per-company settings in place ---------- */
save = (orig => function () { entBind(S); return orig.apply(this, arguments); })(save);
render = (orig => function () { entBind(S); return orig.apply(this, arguments); })(render);

/* ---------- B and C. Setup sections ---------- */
const ENT_SEC = {
  rules: { keys: ['doa'], who: () => S.role === 'MD', what: 'approval limits and purchase rules' },
  roles: { keys: ['roleAcc'], who: () => cfgAdm(), what: 'roles & access (which pages each role opens)' },
  wbs: { keys: ['wbsT'], who: () => canSee('wbstemplates'), what: 'WBS templates' },
  raci: { keys: ['raciT'], who: () => cfgAdm() || canSee('raci'), what: 'the standard RACI' },
  cl: { keys: ['clMaster'], who: () => cfgAdm(), what: 'checklists' },
  tasks: { keys: ['taskCfg'], who: () => S.role === 'MD' || !roleLocked(), what: 'task types and time limits' },
  rates: { keys: ['rateP', 'rateLib', 'rateMaster'], who: () => canEditCom(), what: 'rate analysis defaults, standard analyses and basic rates' },
  vendors: { keys: ['vendors'], who: () => canEditCom() || cfgAdm(), what: 'the vendor & subcontractor list' }
};
/* the id each list is matched by (vendors by name, so the same firm is never added twice) */
const ENT_ID = { wbsT: 'id', clMaster: 'id', rateLib: 'code', rateMaster: 'id', vendors: 'name' };
const ENT_NAME = { doa: 'approval limits & purchase rules', roleAcc: 'roles & access', wbsT: 'WBS templates', raciT: 'standard RACI', clMaster: 'checklists', taskCfg: 'task settings', rateP: 'rate analysis defaults', rateLib: 'standard analyses', rateMaster: 'basic rates', vendors: 'vendors & subcontractors' };
const entName = c => (ACCT[c] || {}).n || c;
function entMine() { /* the companies the signed-in person works for */
  const u = (typeof sessUser === 'function' && sessUser()) || (S.users || []).find(x => x.id === S.uid);
  const L = u && Array.isArray(u.ents) && u.ents.length ? u.ents : entCodes(); return entCodes().filter(c => L.includes(c));
}
const entOthers = () => entMine().filter(c => c !== S.ent);
function entSecOf(k, sub) {
  if (k === 'people') return sub === 'roles' ? 'roles' : null;
  if (k === 'templates') return ENT_SEC[sub] ? sub : 'tasks';
  return ENT_SEC[k] ? k : null;
}
function entStrip(k, sub) {
  const me = `<b>${e(entName(S.ent))}</b>`, oth = entOthers(), othT = oth.map(c => e(entName(c))).join(', ');
  let txt = '', btn = '';
  const sk = entSecOf(k, sub);
  if (sk) {
    txt = `Settings of ${me}${oth.length ? ` — ${othT} keep${oth.length === 1 ? 's' : ''} its own` : ''}.`;
    if (ENT_SEC[sk].who()) btn = oth.map(c => `<button type="button" class="btn sm" data-act="entCopy" data-s="${sk}" data-from="${e(c)}">Copy from ${e(entName(c))}</button>`).join('');
  } else if (k === 'people') txt = `The list of people is shared by the companies; each person's companies are ticked on the person. Roles & access are kept per company.`;
  else if (k === 'company') txt = `Company details of ${me}.`;
  else if (k === 'sites') txt = `Sites of ${me}: its projects and offices.`;
  else if (k === 'notify') txt = `Time limits of ${me} (set in Project templates › Task types).`;
  else if (k === 'data') txt = `A backup or an export holds every company's data.`;
  if (!txt) return '';
  return `<div class="entstrip"><span class="sm">${txt}</span>${btn ? `<span class="entbtns">${btn}</span>` : ''}</div>`;
}
cfgBody = (orig => function (k, sub) {
  const b = orig.apply(this, arguments); if (!b || entCodes().length < 2) return b;
  const s = (sub || ((cfgSubs(k)[0] || [])[0]));
  return Object.assign({}, b, { html: entStrip(k, s) + (b.html || '') });
})(cfgBody);
CFG_KW.push(['rules', '', 'Copy settings from the other company', 'copy, same settings, both companies, company wise']);

/* what a copy would do, per setting */
function entPlan(key, from) {
  const src = entGet(key, from), cur = entGet(key, S.ent);
  if (src === undefined) return { none: true };
  const id = ENT_ID[key];
  if (!id || !Array.isArray(src) || !Array.isArray(cur)) return { key, whole: true, same: JSON.stringify(src) === JSON.stringify(cur) };
  const kOf = x => id === 'name' ? String(x && x.name || '').trim().toLowerCase() : x && x[id];
  const have = new Map(cur.map(x => [kOf(x), x]));
  const add = src.filter(x => !have.has(kOf(x))), diff = src.filter(x => have.has(kOf(x)) && JSON.stringify(have.get(kOf(x))) !== JSON.stringify(x));
  return { key, add, diff, kOf };
}
function entApply(p, from, rep) {
  if (p.whole) { S[entKey(p.key, S.ent)] = entClone(entGet(p.key, from)); return `${ENT_NAME[p.key]} replaced`; }
  const L = S[entKey(p.key, S.ent)]; let n = 0, r = 0;
  if (p.key === 'vendors') { /* a vendor brought over gets a free id in this company's list */
    const used = new Set(L.map(v => v.id)); let top = Math.max(100, ...L.map(v => +String(v.id || '').replace(/\D/g, '') || 0));
    p.add.forEach(v => { const x = entClone(v); if (used.has(x.id)) { do { top++; } while (used.has('V-' + top)); x.id = 'V-' + top; } used.add(x.id); L.push(x); n++; });
    if (rep) p.diff.forEach(v => { const i = L.findIndex(x => p.kOf(x) === p.kOf(v)); if (i >= 0) { L[i] = Object.assign(entClone(v), { id: L[i].id }); r++; } });
  } else {
    p.add.forEach(x => { L.push(entClone(x)); n++; });
    if (rep) p.diff.forEach(v => { const i = L.findIndex(x => p.kOf(x) === p.kOf(v)); if (i >= 0) { L[i] = entClone(v); r++; } });
  }
  return `${ENT_NAME[p.key]}: ${n} added${r ? `, ${r} replaced` : ''}`;
}
Object.assign(ACT15, {
  entCopy: d => {
    const sec = ENT_SEC[d.s], from = d.from; if (!sec || !ACCT[from] || from === S.ent) return;
    if (!sec.who()) { toast('You cannot change this section.'); return; }
    if (!entMine().includes(from)) { toast(`You do not work for ${entName(from)}.`); return; }
    const plans = sec.keys.map(k => entPlan(k, from)).filter(p => !p.none);
    if (!plans.length) { toast(`${entName(from)} has nothing to copy here yet.`); return; }
    const todo = plans.filter(p => p.whole ? !p.same : (p.add.length || p.diff.length));
    if (!todo.length) { toast(`Already the same as ${entName(from)}.`); return; }
    const anyDiff = todo.some(p => !p.whole && p.diff.length);
    const li = todo.map(p => p.whole ? `<li><b>${e(ENT_NAME[p.key])}</b>: replaced by ${e(entName(from))}'s</li>`
      : `<li><b>${e(ENT_NAME[p.key])}</b>: ${p.add.length} ${p.add.length === 1 ? 'item' : 'items'} added${p.diff.length ? `; ${p.diff.length} with the same name differ${p.diff.length === 1 ? 's' : ''}` : ''}</li>`).join('');
    modal(`Copy from ${e(entName(from))}`,
      `<p class="sm" style="margin:0 0 8px">Copies ${e(sec.what)} of <b>${e(entName(from))}</b> into <b>${e(entName(S.ent))}</b>:</p><ul class="sm" style="margin:0 0 10px;padding-left:18px">${li}</ul>` +
      (anyDiff ? `<label class="sm" style="display:flex;gap:8px;align-items:flex-start;margin:0 0 10px"><input type="checkbox" name="rep" style="width:auto;min-height:0;margin-top:2px"> Also replace the items that differ with ${e(entName(from))}'s version</label>` : '') +
      `<p class="sm muted" style="margin:0">${e(entName(from))} is not changed. Projects, records and approvals already made keep what they have.</p>`,
      f => {
        const done = todo.map(p => entApply(p, from, !!f.rep));
        log(`Settings copied from ${entName(from)} to ${entName(S.ent)} — ${done.join('; ')}`, null, 'Setup');
        CFG_IDX = null; save(); closeOv(); toast('Copied — ' + done.join('; ')); rerender(); return false;
      }, 'Copy');
  }
});
