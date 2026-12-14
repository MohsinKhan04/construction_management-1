/* ================= Edit, delete and restore a project (owner's request, 5 Dec 2026) =================
   Edit (MD, Project Planning Head): name, short name, client, location, scope, dates, PM, site engineer.
     The project code and contract value never change here (value comes from the contract / variations).
   Delete (MD only): the project and every record that belongs to it (pid) — DPRs, bills, POs, WBS, approvals,
     bookings and their demands / receipts … — move to S.projBin, so nothing is lost and the MD can restore it.
     The activity log is kept, and a linked enquiry is unlinked so the project can be created again from it.
     A deleted project's number (P-id) and code are never given to a new project. */
const projCanEdit = () => S.role === 'MD' || S.role === 'Project Planning Head';
const projCanDel = () => S.role === 'MD';
const PROJ_KEEP = new Set(['projects', 'projBin', 'audit', 'enquiries']); // never swept: the log stays, enquiries are only unlinked
const PROJ_BIN_MAX = 20 * 1024 * 1024; // one save to the server may carry up to 30 MB
const projBin = () => S.projBin || []; // read only; the list is created by the first delete
/* next free project number, counting deleted projects too, so a number is never reused */
function projNextId() { return 'P' + (Math.max(0, ...S.projects.concat(projBin().map(b => b.proj || {})).map(p => +String(p.id || '').replace(/\D/g, '') || 0)) + 1); }
function projBinCodes() { return projBin().map(b => b.code); }
const PROJ_LBL0 = { lookahead: 'Look-ahead plans', stock: 'Site stock', recon: 'Material reconciliation', checklists: 'Checklists', tests: 'Tests', permits: 'Permits', drawings: 'Drawings', snags: 'Snags', hfile: 'Handover file', dlp: 'DLP items', cs: 'Comparative statements', equip: 'Equipment', subWO: 'Subcontractor work orders', sites: 'Site locations', gates: 'Stage gates', budget: 'Budget', safety: 'Safety plan', fac: 'Facilities', raci: 'RACI', team: 'Team', mm: 'Manpower plan', boqBal: 'BOQ balance', units: 'Units', crmActs: 'Calls', crmFu: 'Follow-ups', crmVisits: 'Site visits', crmBudget: 'Marketing budget', crmSpend: 'Marketing spend', crmTargets: 'Sales targets', crmReqs: 'Customer requests', raBills: 'RA bills', qvars: 'Quantity variations' };
const projLbl = k => PROJ_LBL0[k] || DFX_REG[k] || k; // DFX_REG lives in sync.js, which is joined after this file
/* everything that belongs to the project: records with this pid, objects keyed by it, and demands / receipts of its bookings */
function projRecords(pid) {
  const data = {}, sum = [];
  Object.keys(S).filter(k => syncable(k) && !PROJ_KEEP.has(k)).forEach(k => {
    const v = S[k];
    if (Array.isArray(v)) { const r = v.filter(x => x && typeof x === 'object' && x.pid === pid); if (r.length) data[k] = { arr: r }; }
    else if (v && typeof v === 'object' && Object.prototype.hasOwnProperty.call(v, pid)) data[k] = { key: v[pid] };
  });
  const bids = new Set(((data.bookings || {}).arr || []).map(b => b.id));
  if (bids.size) ['demands', 'receipts'].forEach(k => { const r = (S[k] || []).filter(x => x && bids.has(x.bid) && x.pid !== pid); if (r.length) data[k] = { arr: ((data[k] || {}).arr || []).concat(r) }; });
  Object.entries(data).forEach(([k, d]) => sum.push([projLbl(k), d.arr ? d.arr.length : 1]));
  return { data, sum };
}
const projSumTxt = sum => sum.filter(x => x[1]).map(([l, n]) => `${e(l)} ${n}`).join(' · ') || 'no other records';

Object.assign(ACT15, {
  projEdit: d => {
    if (!projCanEdit()) { toast('Only the MD or the Project Planning Head can edit a project'); return; }
    const p = P(d.pid); if (!p) return;
    modal(`Edit project · ${e(p.code)}`, rule('The project code and contract value do not change here — the value comes from the contract and approved variations. Every change is written to the activity log.') + fields([
      { k: 'name', l: 'Project name*', v: p.name, req: 1, w: 1 }, { k: 'short', l: 'Short name* (menus and lists)', v: p.short, req: 1 },
      { k: 'client', l: 'Client', v: p.client }, { k: 'loc', l: 'Location', v: p.loc }, { k: 'scope', l: 'Scope of work', v: p.scope, w: 1 },
      { k: 'start', l: 'Start date', type: 'date', v: p.start }, { k: 'end', l: 'Contract completion', type: 'date', v: p.end },
      { k: 'pm', l: 'Project manager', v: p.pm }, { k: 'se', l: 'Site engineer', v: p.se }]), f => {
      const name = String(f.name || '').trim(), short = String(f.short || '').trim();
      if (!name || !short) { toast('Enter the project name and short name'); return false; }
      if (f.start && f.end && f.end < f.start) { toast('Contract completion cannot be before the start date'); return false; }
      const nv = { name, short: short.slice(0, 40), client: String(f.client || '').trim(), loc: String(f.loc || '').trim(), scope: String(f.scope || '').trim(), start: f.start || p.start, end: f.end || p.end, pm: String(f.pm || '').trim() || p.pm, se: String(f.se || '').trim() || p.se };
      const lbl = { name: 'name', short: 'short name', client: 'client', loc: 'location', scope: 'scope', start: 'start', end: 'contract completion', pm: 'PM', se: 'site engineer' };
      const ch = Object.keys(nv).filter(k => String(nv[k] ?? '') !== String(p[k] ?? ''));
      if (!ch.length) { toast('Nothing changed'); return; }
      if (ch.includes('end') && p.fend === p.end) nv.fend = nv.end; // forecast handover was on the baseline — keep it there
      log(`Project ${p.code} edited: ` + ch.map(k => `${lbl[k]} “${p[k] ?? ''}” → “${nv[k]}”`).join('; '), p.id, 'Projects');
      Object.assign(p, nv); toast(p.code + ' updated'); rerender();
    }, 'Save changes');
  },
  projDel: d => {
    if (!projCanDel()) { toast('Only the MD can delete a project'); return; }
    const p = P(d.pid); if (!p) return; const R = projRecords(p.id); const enq = (S.enquiries || []).filter(q => q.pid === p.id);
    modal(`Delete project · ${e(p.code)} – ${e(p.short)}`, `<div class="stack">${rule(`<b>The project and everything recorded under it will be removed from every screen</b>: ${projSumTxt(R.sum)}.<br>It is kept under <b>Projects → Deleted projects</b>, where the MD can restore it with all its records. The activity log keeps a line for the deletion.${enq.length ? `<br>The won enquiry ${enq.map(q => e(q.id)).join(', ')} is unlinked, so a project can be created from it again.` : ''}`)}<p class="sm">Take a <b>Full backup</b> first (Setup › Data &amp; backup → Full backup) if this project holds real work.</p>` +
      fields([{ k: 'code', l: `Type the project code <b>${e(p.code)}</b> to confirm*`, req: 1, w: 1 }, { k: 'why', l: 'Reason*', type: 'textarea', req: 1, w: 1 }]) + '</div>', f => {
      if (String(f.code || '').trim().toUpperCase() !== String(p.code).toUpperCase()) { toast('The project code does not match — nothing was deleted'); return false; }
      if (!String(f.why || '').trim()) { toast('Enter the reason'); return false; }
      const R2 = projRecords(p.id); const ent = { id: 'DEL-' + p.id + '-' + TODAY.replace(/-/g, '') + nowHM().replace(':', ''), pid: p.id, code: p.code, name: p.name, short: p.short, ent: p.ent, at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role] + ' (' + S.role + ')', why: String(f.why).trim(), proj: JSON.parse(JSON.stringify(p)), enq: enq.map(q => q.id), sum: R2.sum, data: JSON.parse(JSON.stringify(R2.data)) };
      if (JSON.stringify(ent).length > PROJ_BIN_MAX) { toast('This project holds too much data (photos, reports) to keep in Deleted projects — nothing was deleted. Ask IMC to remove it from a backup.'); return false; }
      Object.entries(R2.data).forEach(([k, x]) => { if (x.arr) { const out = new Set(x.arr); S[k] = S[k].filter(r => !out.has(r)); } else delete S[k][p.id]; });
      enq.forEach(q => { delete q.pid; elog(q, `Project ${p.code} deleted — enquiry unlinked`); });
      S.projects = S.projects.filter(x => x !== p); S.projBin = [ent].concat(projBin());
      if (S.pf === p.id) S.pf = 'ALL';
      log(`Project ${p.code} – ${p.name} deleted (kept under Deleted projects). Reason: ${ent.why}`, null, 'Projects');
      toast(p.code + ' deleted — it can be restored from Projects → Deleted projects');
      if (route.startsWith('project-')) location.hash = '#projects'; rerender();
    }, 'Delete project');
  },
  projRestore: d => {
    if (!projCanDel()) { toast('Only the MD can restore a project'); return; }
    const b = projBin().find(x => x.id === d.id); if (!b) return;
    if (P(b.pid)) { toast(`A project ${b.pid} already exists — cannot restore`); return; }
    modal(`Restore project · ${e(b.code)}`, rule(`${e(b.code)} – ${e(b.name)} comes back with all its records: ${projSumTxt(b.sum || [])}. Deleted ${e(b.at)} by ${e(b.by)}.`), () => {
      S.projects.push(b.proj);
      Object.entries(b.data || {}).forEach(([k, x]) => {
        if (x.arr) { const cur = Array.isArray(S[k]) ? S[k] : []; const has = new Set(cur.filter(r => r && r.id != null).map(r => String(r.id))); S[k] = cur.concat(x.arr.filter(r => !(r && r.id != null && has.has(String(r.id))))); }
        else { S[k] = S[k] && typeof S[k] === 'object' && !Array.isArray(S[k]) ? S[k] : {}; if (!(b.pid in S[k])) S[k][b.pid] = x.key; }
      });
      const left = []; (b.enq || []).forEach(id => { const q = (S.enquiries || []).find(x => x.id === id); if (!q) return; if (q.pid) left.push(id); else { q.pid = b.pid; elog(q, `Project ${b.code} restored — enquiry linked again`); } });
      S.projBin = projBin().filter(x => x !== b);
      log(`Project ${b.code} – ${b.name} restored from Deleted projects`, b.pid, 'Projects');
      toast(b.code + ' restored' + (left.length ? ` — enquiry ${left.join(', ')} already has another project and stays linked to it` : '')); rerender();
    }, 'Restore project');
  },
});

/* Projects page: a list to edit / delete (MD, Project Planning Head) and the deleted projects (MD) */
const _vProjectsAdm = V.projects;
V.projects = () => {
  const s = _vProjectsAdm(); if (!projCanEdit()) return s;
  const L = projs(); const bin = projBin().filter(b => b.ent === S.ent);
  const man = card('Edit or delete a project', table([{ t: 'Project', f: p => `<b>${e(p.short)}</b><div class="sm muted">${e(p.code)} · ${e(p.client || '')}</div>` }, { t: 'Location', f: p => e(p.loc || '') }, { t: 'Start – completion', f: p => `${p.start ? fd(p.start) : '—'} – ${p.end ? fd(p.end) : '—'}${p.start && p.end ? ` <span class="sm muted">(${diff(p.start, p.end)} days)</span>` : ''}` }, { t: 'Value', num: 1, f: p => inr(p.value + (p.vars || 0)) },
    { t: '', f: p => `<button class="btn sm" data-act="projEdit" data-pid="${p.id}">Edit</button>${projCanDel() ? `<button class="btn sm" style="color:var(--bad)" data-act="projDel" data-pid="${p.id}">Delete</button>` : ''}` }], L, { empty: 'No projects.' }), '', true);
  const del = projCanDel() && bin.length ? card(`Deleted projects (${bin.length})`, table([{ t: 'Project', f: b => `<b>${e(b.short || b.name)}</b><div class="sm muted">${e(b.code)}</div>` }, { t: 'Deleted', f: b => `${e(b.at)}<div class="sm muted">${e(b.by)}</div>` }, { t: 'Reason', f: b => `<span class="sm">${e(b.why)}</span>` }, { t: 'Records kept', f: b => `<span class="sm muted">${projSumTxt(b.sum || [])}</span>` }, { t: '', f: b => `<button class="btn sm" data-act="projRestore" data-id="${e(b.id)}">Restore</button>` }], bin), '', true) : '';
  return s + man + del;
};
/* project page: Edit / Delete next to Reports and + DPR */
const _vProjectAdm = V.project;
V.project = id => {
  const s = _vProjectAdm(id); const p = P(String(id).toUpperCase()); if (!p || !projCanEdit()) return s;
  const btn = `<button class="btn" data-act="projEdit" data-pid="${p.id}">Edit</button>${projCanDel() ? `<button class="btn" style="color:var(--bad)" data-act="projDel" data-pid="${p.id}">Delete</button>` : ''}`;
  const i = s.indexOf('<div class="acts">'); return i < 0 ? s : s.slice(0, i + 18) + btn + s.slice(i + 18);
};

/* number fields: the mouse wheel must not change a quantity that has the cursor in it — the field lets go instead and the page scrolls */
document.addEventListener('wheel', ev => { const t = ev.target; if (t && t.tagName === 'INPUT' && t.type === 'number' && t === document.activeElement) t.blur(); }, { passive: true, capture: true });
