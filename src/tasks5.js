/* ================= Task manager per the Late-Stage Task Management & WBS Alignment SOP (owner's request, 5 Dec 2026) =================
   Extends the existing task manager (wbs2.js); existing tasks, the board / list / stage views, WBS date alignment and the task log keep working.
   - New task: category, description, assignee, verifier (never the assignee), priority incl. Critical, start / due date, location,
     discipline, watchers, source reference, cost and schedule impact, WBS link (element; phase level with a reason; a proposed new
     node; or "Urgent – map later"), attachments required by the category. Save as draft or submit.
   - Approval when a trigger applies (new node, cost impact, critical-path delay, client instruction / design change, phase-level
     link): PM – Civil (Project Planning Head for a new node alone); MD as second level above the cost threshold. Self-approval is
     recorded. An approved new node is added to the project WBS as "Added later" (weight 0, LS) — the existing after-baseline route.
   - Assignee accepts or declines, updates progress, holds with reason and resume date, asks for more time or reassignment, marks
     complete with the completion documents; the verifier verifies (closes) or reopens (rework count). Closed tasks are locked.
   - Owner's request: the assigner can edit the task while it is being worked; every edit is written to the task log with the old
     and new value, and the assignee is notified. (The SOP allows edits only in Draft / Returned — listed for the owner to confirm.)
   - Statuses (t.st): Draft, Pending Approval, Returned, Rejected, Assigned, In Progress, On Hold, Pending Verification, Reopened,
     Closed, Cancelled. t.status keeps the old four values (Open / In progress / Blocked / Done) so every older screen still works.
   - Settings (MD): categories with the attachment matrix and approval / QE-verifier flags, SLA hours, cost threshold, rework limit
     (S.taskCfg). Roles stand for people: an assignee is a project role (the person comes from the project team). */
const TASK_CFG0 = {
  cats: [
    { n: 'Client instruction / variation', cr: 'M', crD: 'Instruction letter or email', co: 'M', coD: 'After photos + measurement sheet', ve: 'O', veD: 'Signed client acceptance', ap: 1 },
    { n: 'RFI / design clarification', cr: 'M', crD: 'Drawing or marked-up sketch', co: 'M', coD: 'RFI response or revised drawing', ve: '-', veD: '' },
    { n: 'Design change', cr: 'M', crD: 'Revised drawing or change note', co: 'M', coD: 'After photos', ve: 'O', veD: 'Consultant approval', ap: 1 },
    { n: 'NCR / rework', cr: 'M', crD: 'Defect photo + NCR form', co: 'M', coD: 'After photos', ve: 'M', veD: 'Inspection checklist', qe: 1 },
    { n: 'Snag / punch item', cr: 'M', crD: 'Snag photo', co: 'M', coD: 'After photo', ve: '-', veD: '' },
    { n: 'Inspection / testing', cr: 'O', crD: 'Inspection request', co: 'M', coD: 'Test report or checklist', ve: 'M', veD: 'Signed checklist', qe: 1 },
    { n: 'Safety observation', cr: 'M', crD: 'Photo of the hazard', co: 'M', coD: 'Photo of the corrective action', ve: '-', veD: '' },
    { n: 'MoM action point', cr: 'M', crD: 'MoM reference or file', co: 'O', coD: 'Supporting file', ve: '-', veD: '' },
    { n: 'Procurement / material', cr: 'M', crD: 'Material request or BOQ extract', co: 'M', coD: 'GRN or delivery challan', ve: '-', veD: '' },
    { n: 'General / admin', cr: 'O', crD: 'Any supporting file', co: 'O', coD: 'Any supporting file', ve: '-', veD: '' },
  ],
  sla: { map: 24, ap: 24, acc: 24, ver: 48 }, thr: 100000, rework: 3,
};
const tCfg = () => S.taskCfg || TASK_CFG0;
const tCat = t => tCfg().cats.find(c => c.n === (t.cat || 'General / admin')) || tCfg().cats[tCfg().cats.length - 1];
const TST5 = ['Draft', 'Pending Approval', 'Returned', 'Rejected', 'Assigned', 'In Progress', 'On Hold', 'Pending Verification', 'Reopened', 'Closed', 'Cancelled'];
const T_L2S = { Open: 'Assigned', 'In progress': 'In Progress', Blocked: 'On Hold', Done: 'Closed' };
const T_S2L = { Draft: 'Open', 'Pending Approval': 'Open', Returned: 'Open', Assigned: 'Open', 'In Progress': 'In progress', Reopened: 'In progress', 'Pending Verification': 'In progress', 'On Hold': 'Blocked', Closed: 'Done', Rejected: 'Done', Cancelled: 'Done' };
const T_FINAL = ['Closed', 'Rejected', 'Cancelled'];
const T_PRIO = ['Low', 'Medium', 'High', 'Critical'];
const T_DISC = ['Civil', 'Structural', 'MEP', 'Finishing', 'External works'];
const T_CHG = ['Scope addition', 'Client variation', 'Design change', 'Rework / NCR', 'Statutory / safety requirement', 'Other'];
const T_HOLD = ['Material awaited', 'Drawing awaited', 'Access', 'Weather', 'Other'];
const tSt = t => t.st || T_L2S[t.status] || 'Assigned';
const tNow = () => TODAY + ' ' + nowHM();
const tHrs = at => at ? (new Date(TODAY + 'T' + nowHM()) - new Date(String(at).replace(' ', 'T'))) / 36e5 : 0;
const tKeyOf = label => { const r = RACI_ROLES.find(x => x[1] === label || x[0] === label); return r ? r[0] : label === 'Billing Engineer' ? 'BILL' : label; };
const meK = () => tKeyOf(S.role);
const tByK = t => t.byK || tKeyOf(((String(t.by || '').match(/\(([^)]+)\)\s*$/) || [])[1]) || String(t.by || '').trim());
const tLabel = k => k === 'BILL' ? 'Billing Engineer' : roleName(k);
const tPerson = (pid, k) => (S.team[pid] || {})[k] || PEOPLE[tLabel(k)] || tLabel(k);
const tWhoTxt = (pid, k) => { const n = tPerson(pid, k), l = tLabel(k); return n === l ? l : n + ' (' + l + ')'; };
const tVer = t => { if (t.ver) return t.ver; const k = tCat(t).qe ? 'QE' : tByK(t); return k === t.who ? (t.who === 'PMCIV' ? 'MD' : 'PMCIV') : k; };
const tIsAssigner = t => meK() === tByK(t);
const tCanManage = t => tIsAssigner(t) || ['PM – Civil', 'MD'].includes(S.role);
const tLog = (t, what) => { (t.log = t.log || []).push({ at: tNow(), who: stWho() + ' (' + S.role + ')', what }); };
function tSet(t, st, what) { const old = tSt(t); t.st = st; t.status = T_S2L[st] || t.status; if (T_FINAL.includes(st)) t.done = t.done || tNow(); else t.done = null; tLog(t, `Status ${old} → ${st}${what ? ' — ' + what : ''}`); log(`${t.id} → ${st}${what ? ': ' + what : ''}`, t.pid, 'Task'); }
const tPost = t => { const w = S.wbs[t.pid]; return !!(w && w.on && String(t.at || '').slice(0, 10) > w.on); };
const tAp = t => S.approvals.find(a => a.kind === 'task' && a.ref === t.id && a.status === 'Pending');
const tOpenSubs = t => S.tasks.filter(x => x.parent === t.id && !T_FINAL.includes(tSt(x)));
const tStPill = t => { const s = tSt(t); return pill(s, s === 'Closed' ? 'good' : ['Rejected', 'Cancelled'].includes(s) ? '' : ['On Hold', 'Returned', 'Reopened'].includes(s) ? 'bad' : s === 'Pending Verification' || s === 'Pending Approval' ? 'warn' : 'info'); };
const tPrioPill = p => pill(p, p === 'Critical' || p === 'High' ? 'bad' : p === 'Medium' ? 'warn' : '');
const tWbsTxt = t => { if (t.urgent && !t.wbs) return pill('Holding node — to be mapped', 'warn'); const x = taskEl(t); const w = S.wbs[t.pid]; const g = w && t.wbs && w.els.find(y => y.c === t.wbs && y.lvl === 1);
  return (x ? `${code(x.c)} ${e(x.n)}${x.lvl === 1 ? ' ' + pill('phase level', 'warn') : ''}${x.added ? ' ' + pill('Added later', 'warn') : ''}` : g ? `${code(g.c)} ${e(g.n)}` : t.wbs ? code(t.wbs) : '<span class="muted">Stage-level</span>') + (t.prop && t.prop.status === 'Proposed' ? ` · proposed ${code(t.prop.code)} ${e(t.prop.n)} ${pill('Proposed – post-baseline', 'warn')}` : ''); };

/* ---------- attachments (several files, each with stage, by, time) ---------- */
const TATT = {}; const TATT_CB = {};
function tAttBox(key, label, hint) { return `<div class="f w"><label for="tain-${key}">${label}</label><input type="file" id="tain-${key}" data-tain="${key}" accept="image/*,application/pdf" multiple><span class="hint" id="tah-${key}">${hint || 'Photos or PDF (up to 1.5 MB each)'}</span><div class="stack" id="tatl-${key}" style="gap:4px;margin-top:4px"></div></div>`; }
function tAttDraw(key) { const el = document.getElementById('tatl-' + key); if (el) el.innerHTML = (TATT[key] || []).map((a, i) => `<div class="spread sm"><span>📎 ${e(a.name)}</span><button type="button" class="btn sm" data-act="tAttRm" data-k="${key}" data-i="${i}" aria-label="Remove ${e(a.name)}">✕</button></div>`).join(''); if (TATT_CB[key]) TATT_CB[key](); }
function tAttInit(key, cb) { TATT[key] = []; TATT_CB[key] = cb || null; tAttDraw(key); }
document.addEventListener('change', async ev => { const el = ev.target; if (!el || !el.dataset || !el.dataset.tain) return; const key = el.dataset.tain; TATT[key] = TATT[key] || [];
  for (const file of [...el.files]) { const img = /^image\//.test(file.type); if (!img && file.size > 1.5 * 1024 * 1024) { toast(file.name + ' is larger than 1.5 MB — save a smaller PDF or take a photo of it'); continue; }
    try { const src = img ? await shrinkImg(file) : await new Promise((res, rej) => { const fr = new FileReader(); fr.onerror = rej; fr.onload = () => res(fr.result); fr.readAsDataURL(file); });
      TATT[key].push({ name: file.name, type: img ? 'image/jpeg' : file.type || 'application/pdf', src, at: tNow(), by: stWho() }); } catch (x) { toast('Could not read ' + file.name); } }
  el.value = ''; tAttDraw(key); });
const tAttAdd = (t, key, stage, doc) => { const L = (TATT[key] || []).map(a => ({ ...a, stage, doc: doc || '' })); if (L.length) t.att = (t.att || []).concat(L); return L.length; };
const tHasAtt = (t, stage) => (t.att || []).some(a => a.stage === stage);

/* ---------- approval routing (Step 4) ---------- */
function tTrig(t) { const c = tCat(t), r = [];
  if (t.prop && t.prop.status === 'Proposed') r.push(['node', 'new WBS node proposed (' + t.prop.code + ' ' + t.prop.n + ')', 'Project Planning Head']);
  if (t.cost) r.push(['cost', 'cost impact ' + inr(t.costEst || 0), 'PM – Civil']);
  if (t.sch && t.cp) r.push(['sched', 'schedule impact on the critical path (' + (t.schD || 0) + ' days)', 'PM – Civil']);
  if (c.ap) r.push(['cat', 'category ' + c.n, 'PM – Civil']);
  if (t.phase) r.push(['phase', 'linked at phase level — ' + (t.phWhy || ''), 'PM – Civil']);
  return r; }
const tNeedL2 = t => t.cost && (+t.costEst || 0) > tCfg().thr;
function tApRec(t, lvl, role, why) { const at = tNow(); const a = { id: nextApId(), kind: 'task', ref: t.id, pid: t.pid, lvl, t: `Task ${t.id}: ${t.t.slice(0, 70)} — ${why}`, amt: t.cost ? +t.costEst || null : null, role, rule: `Late-Stage Task SOP Step 4 — ${lvl === 2 ? 'second level: cost impact above ' + inr(tCfg().thr) : why}`, from: stWho(), on: TODAY, at, status: 'Pending', ntfAct: `<button type="button" class="btn sm" data-act="viewTask" data-id="${e(t.id)}">Open task</button>` };
  S.approvals.unshift(a); return a; }
function tRoute(t) {
  const tr = tTrig(t).filter(x => !(t.apK || []).includes(x[0])); t.subAt = tNow();
  if (!tr.length) { tSet(t, 'Assigned', 'no approval needed'); return 'Assigned to ' + tWhoTxt(t.pid, t.who); }
  let role = tr.every(x => x[0] === 'node') ? 'Project Planning Head' : 'PM – Civil'; if (role === tLabel(t.who)) role = 'MD';
  const a = tApRec(t, 1, role, tr.map(x => x[1]).join('; ')); tSet(t, 'Pending Approval', 'sent to ' + role);
  if (role === S.role) { a.status = 'Approved'; a.by = stWho(); a.decAt = tNow(); a.remark = 'Self-approved (assigner is the approver)'; tLog(t, 'Self-approved by ' + stWho() + ' (' + S.role + ')'); return tApproved(t, a); }
  return 'Sent to ' + role + ' for approval';
}
function tApproved(t, a) {
  if (a.lvl === 1 && tNeedL2(t) && !t.ap2) { t.ap2 = 1; const b = tApRec(t, 2, 'MD', 'cost impact ' + inr(t.costEst) + ' above ' + inr(tCfg().thr));
    if (S.role === 'MD') { b.status = 'Approved'; b.by = stWho(); b.decAt = tNow(); b.remark = 'Self-approved (assigner is the approver)'; tLog(t, 'Second level self-approved by MD'); return tApproved(t, b); }
    tLog(t, 'First level approved by ' + (a.by || a.role) + ' — sent to MD (second level)'); return 'First level approved — sent to MD'; }
  t.apK = [...new Set([...(t.apK || []), ...tTrig(t).map(x => x[0])])]; t.apAt = tNow(); t.apBy = (t.apBy ? t.apBy + ', ' : '') + (a.by || a.role);
  if (t.prop && t.prop.status === 'Proposed') tNodeLive(t, a);
  const back = t.preAp && t.preAp !== 'Assigned' ? t.preAp : 'Assigned'; delete t.preAp;
  tSet(t, back, 'approved by ' + (a.by || a.role)); return back === 'Assigned' ? 'Approved — assigned to ' + tWhoTxt(t.pid, t.who) : 'Approved — back to ' + back;
}
/* an approved proposed node goes into the project WBS through the existing "added after baseline" route */
function tNodeLive(t, a) { const w = S.wbs[t.pid]; if (!w) return; const g = t.prop.parent; const kids = w.els.filter(x => x.lvl === 2 && x.c.split('.')[0] === g);
  const c = g + '.' + (kids.reduce((m, x) => Math.max(m, +x.c.split('.')[1] || 0), 0) + 1); const at = tNow(); const idx = kids.length ? w.els.indexOf(kids[kids.length - 1]) + 1 : w.els.findIndex(x => x.c === g) + 1;
  w.els.splice(idx, 0, { c, n: t.prop.n, lvl: 2, u: 'LS', qty: 1, w: 0, tag: '', dpr: '', pc0: 0, done0: 0, ts: TODAY, tf: t.due, rs: TODAY, rf: t.due, revs: [], added: { at, by: (a.by || a.role), reason: (t.prop.d || t.t) + ' — ' + t.prop.type, ref: t.id, type: t.prop.type, post: 1 } });
  S.wbsLog.unshift({ at, pid: t.pid, c, type: 'Added later', what: `${c} ${t.prop.n} added after baseline from task ${t.id} (${t.prop.type}; LS, weight 0%)`, by: a.by || a.role, reason: (t.prop.d || t.t) + ' · ' + t.id });
  if (c !== t.prop.code) tLog(t, `Proposed code ${t.prop.code} became ${c} (next free number)`); t.prop.code = c; t.prop.status = 'Live'; t.prop.apBy = a.by || a.role; t.prop.apAt = at; t.wbs = c; t.phase = 0; }
DECIDE_HOOKS.push((a, ok) => { if (a.kind !== 'task') return; const t = S.tasks.find(x => x.id === a.ref); if (!t || tSt(t) !== 'Pending Approval') return;
  if (ok) tApproved(t, a); else { t.retRem = a.remark || ''; tSet(t, 'Returned', 'returned by ' + (a.by || a.role) + (a.remark ? ': ' + a.remark : '')); } });

/* ---------- new / edit task (Steps 1–3) ---------- */
function taskForm(pid, opts) {
  opts = opts || {}; const ed = opts.edit || null; const k = opts.keep || {};
  pid = (ed && ed.pid) || (pid && P(pid) ? pid : (S.pf !== 'ALL' && P(S.pf) ? S.pf : firstP())); const p = P(pid); if (!p) { toast('Open a project first'); return; }
  const cfg = tCfg(); const W = S.wbs[pid]; const els = W ? W.els : [];
  const val = (n, d) => k[n] != null ? k[n] : ed && ed[n] != null ? ed[n] : d;
  const opt = (v, t, cur) => `<option value="${e(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${e(t)}</option>`;
  const cat0 = val('cat', opts.cat || 'General / admin'); const who0 = val('who', 'SE');
  const wbs0 = k.wbs != null ? k.wbs : ed ? (ed.urgent && !ed.wbs ? '__hold' : ed.prop && ed.prop.status === 'Proposed' ? '__new' : ed.wbs || '') : (opts.wbs || '');
  const watch0 = k.watch || (ed && ed.watch) || [];
  const srcs = [...(S.rfis || []).filter(r => r.pid === pid).map(r => r.id), ...(S.ncrs || []).filter(n => n.pid === pid && !n.closed).map(n => n.id), ...(S.crs || []).filter(c => c.pid === pid).map(c => c.id)];
  const wbsOpts = W ? els.filter(x => x.lvl === 1).map(g => `<optgroup label="${e(g.c + ' ' + g.n)}">${opt(g.c, g.c + ' ' + g.n + ' — phase level (give a reason)', wbs0)}${els.filter(x => x.lvl === 2 && x.c.split('.')[0] === g.c).map(x => opt(x.c, x.c + ' ' + x.n + ' · finish ' + fds(x.rf), wbs0)).join('')}</optgroup>`).join('') : '';
  const locked = ed && !['Draft', 'Returned'].includes(tSt(ed));
  const title = ed ? 'Edit task · ' + ed.id : opts.parent ? 'New sub-task of ' + opts.parent : 'New task';
  modal(title, rule(ed && locked ? `<b>Editing a task that is already ${e(tSt(ed))}.</b> Every change is written to the task log with the old and new value, and ${e(tWhoTxt(ed.pid, ed.who))} is notified. A change that brings in a new approval trigger (cost, critical-path delay, new WBS node) sends the task for approval again.` : `Every task is linked to the WBS, carries the documents its category needs, goes for approval when it changes scope, cost or time, and is verified by someone other than the doer before it closes. <b>Save as draft</b> keeps it with you; <b>Submit</b> sends it on.`) +
    `<div class="form">
      <input type="hidden" name="draft" value="0">
      <div class="f"><label for="k-pid">Project</label><select id="k-pid" name="pid" ${ed ? 'disabled' : ''}>${S.projects.filter(entOk).filter(x => scopeOk(x)).map(x => opt(x.id, x.code + ' · ' + x.short, pid)).join('')}</select></div>
      <div class="f"><label for="k-stage">Lifecycle stage</label><select id="k-stage" name="stage">${STAGES.map((s, i) => opt(i, String(i + 1).padStart(2, '0') + ' ' + (p.ent === 'INH' ? s.inh : s.t), val('stage', p.stage))).join('')}</select></div>
      <div class="f"><label for="k-cat">Category</label><select id="k-cat" name="cat">${cfg.cats.map(c => opt(c.n, c.n, cat0)).join('')}</select></div>
      <div class="f"><label for="k-prio">Priority</label><select id="k-prio" name="prio">${T_PRIO.map(x => opt(x, x, val('prio', 'Medium'))).join('')}</select></div>
      <div class="f w"><label for="k-t">Title</label><input id="k-t" name="t" value="${e(val('t', opts.title || ''))}"></div>
      <div class="f w"><label for="k-desc">Description — what is to be done</label><textarea id="k-desc" name="desc">${e(val('desc', ''))}</textarea></div>
      <div class="f"><label for="k-who">Assign to</label><select id="k-who" name="who">${RACI_ROLES.map(([x, l]) => opt(x, tWhoTxt(pid, x) === l ? l : tWhoTxt(pid, x), who0)).join('')}</select></div>
      <div class="f"><label for="k-ver">Verifier (checks the finished work)</label><select id="k-ver" name="ver">${opt('', 'Automatic (by the SOP rule)', val('ver', ''))}${RACI_ROLES.map(([x, l]) => opt(x, l, val('ver', ''))).join('')}</select><span class="hint" id="k-verh"></span></div>
      <div class="f"><label for="k-start">Start date</label><input id="k-start" name="start" type="date" value="${e(val('start', TODAY))}"></div>
      <div class="f"><label for="k-due">Due date</label><input id="k-due" name="due" type="date" value="${e(val('due', addDays(TODAY, 7)))}"></div>
      <div class="f w"><label for="k-wbs">WBS link</label>${W ? `<input id="k-wq" type="search" placeholder="Search WBS by code or name" aria-label="Search WBS" style="margin-bottom:6px"><select id="k-wbs" name="wbs">${opt('', '— choose the WBS element —', wbs0)}${wbsOpts}<optgroup label="Other">${opt('__new', '+ Propose a new WBS node (no element fits)', wbs0)}${opt('__hold', 'Urgent – map later (holding node, 24 h to map)', wbs0)}</optgroup></select>` : `<input type="hidden" name="wbs" value=""><span class="sm muted">This project has no WBS yet — the task is stage-level.</span>`}</div>
      <div class="f w" id="k-phf" hidden><label for="k-phWhy">Why a phase-level link? (no lower element fits)</label><input id="k-phWhy" name="phWhy" value="${e(val('phWhy', ''))}"></div>
      <div class="f" id="k-pr1" hidden><label for="k-ppar">New node under</label><select id="k-ppar" name="ppar">${els.filter(x => x.lvl === 1).map(g => opt(g.c, g.c + ' ' + g.n, k.ppar || (ed && ed.prop ? ed.prop.parent : ''))).join('')}</select><span class="hint" id="k-pcode"></span></div>
      <div class="f" id="k-pr2" hidden><label for="k-ptype">Change type</label><select id="k-ptype" name="ptype">${T_CHG.map(x => opt(x, x, k.ptype || (ed && ed.prop ? ed.prop.type : 'Scope addition'))).join('')}</select></div>
      <div class="f w" id="k-pr3" hidden><label for="k-pn">New node name</label><input id="k-pn" name="pn" value="${e(k.pn || (ed && ed.prop ? ed.prop.n : ''))}"></div>
      <div class="f w" id="k-pr4" hidden><label for="k-pd">New node description</label><input id="k-pd" name="pd" value="${e(k.pd || (ed && ed.prop ? ed.prop.d : ''))}"></div>
      <div class="f"><label for="k-align">Date alignment</label><select id="k-align" name="align">${opt('1', 'Keep aligned to WBS finish date', val('align', false) ? '1' : '0')}${opt('0', 'Fixed due date', val('align', false) ? '1' : '0')}</select></div>
      <div class="f"><label for="k-loc">Location (block, floor, zone, grid)</label><input id="k-loc" name="loc" value="${e(val('loc', ''))}"></div>
      <div class="f"><label for="k-disc">Discipline</label><select id="k-disc" name="disc">${opt('', '—', val('disc', ''))}${T_DISC.map(x => opt(x, x, val('disc', ''))).join('')}</select></div>
      <div class="f"><label for="k-src">Source reference (RFI / NCR / MoM / letter)</label><input id="k-src" name="src" list="k-srcl" value="${e(val('src', opts.src || ''))}"><datalist id="k-srcl">${srcs.map(x => `<option value="${e(x)}">`).join('')}</datalist></div>
      <div class="f"><label for="k-cost">Cost impact?</label><select id="k-cost" name="cost">${opt('0', 'No', val('cost', 0) ? '1' : '0')}${opt('1', 'Yes', val('cost', 0) ? '1' : '0')}</select></div>
      <div class="f" id="k-cef"><label for="k-costEst">Estimated cost ₹</label><input id="k-costEst" name="costEst" type="number" min="0" value="${e(val('costEst', ''))}"></div>
      <div class="f"><label for="k-sch">Schedule impact?</label><select id="k-sch" name="sch">${opt('0', 'No', val('sch', 0) ? '1' : '0')}${opt('1', 'Yes', val('sch', 0) ? '1' : '0')}</select></div>
      <div class="f" id="k-sdf"><label for="k-schD">Estimated delay (days)</label><input id="k-schD" name="schD" type="number" min="0" value="${e(val('schD', ''))}"></div>
      <div class="f" id="k-cpf"><label for="k-cp">On the critical path?</label><select id="k-cp" name="cp">${opt('0', 'No', val('cp', 0) ? '1' : '0')}${opt('1', 'Yes', val('cp', 0) ? '1' : '0')}</select></div>
      <div class="f w"><label>Watchers (get notifications, take no action)</label><div class="row" style="flex-wrap:wrap;gap:4px 14px">${RACI_ROLES.map(([x, l]) => `<label class="sm" style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" name="w_${x}" ${watch0.includes(x) ? 'checked' : ''} style="width:auto;min-height:0"> ${e(l)}</label>`).join('')}</div></div>
      ${tAttBox('tcr', 'Documents at creation', '')}
      ${ed && (ed.att || []).filter(a => a.stage === 'creation').length ? `<div class="f w sm">Already attached: ${ed.att.filter(a => a.stage === 'creation').map(a => '📎 ' + e(a.name)).join(' · ')}</div>` : ''}
    </div><div class="rule" id="k-chk"></div>`,
    f => {
      f.pid = ed ? ed.pid : f.pid; if (!ed && f.pid !== pid) { taskForm(f.pid, { ...opts, keep: { ...f, wbs: '', ppar: '' } }); return false; }
      const draft = f.draft === '1'; const at = tNow(); const c = tCfg().cats.find(x => x.n === f.cat);
      const watch = RACI_ROLES.map(r => r[0]).filter(x => f['w_' + x]);
      const nv = { stage: +f.stage, cat: f.cat, prio: f.prio, t: (f.t || '').trim(), desc: (f.desc || '').trim(), who: f.who, start: f.start, due: f.due, loc: (f.loc || '').trim(), disc: f.disc || '', src: (f.src || '').trim(), cost: f.cost === '1' ? 1 : 0, costEst: f.cost === '1' ? +f.costEst || 0 : 0, sch: f.sch === '1' ? 1 : 0, schD: f.sch === '1' ? +f.schD || 0 : 0, cp: f.sch === '1' && f.cp === '1' ? 1 : 0, watch, align: f.align === '1' };
      const g = W && f.wbs && els.find(x => x.c === f.wbs); nv.urgent = f.wbs === '__hold' ? 1 : 0; nv.phase = g && g.lvl === 1 ? 1 : 0; nv.phWhy = nv.phase ? (f.phWhy || '').trim() : ''; nv.wbs = f.wbs === '__hold' ? '' : f.wbs === '__new' ? (f.ppar || '') : f.wbs || '';
      if (nv.phase || f.wbs === '__new' || nv.urgent) nv.align = false;
      let ver = f.ver || (c.qe ? 'QE' : ed ? tByK(ed) : meK()); if (ver === nv.who) ver = nv.who === 'PMCIV' ? 'MD' : 'PMCIV'; nv.ver = ver;
      if (!nv.t) { toast('Enter the title'); return false; }
      if (!draft) {
        const miss = [];
        if (!nv.desc) miss.push('description'); if (!nv.due) miss.push('due date'); if (nv.start && nv.due && nv.due < nv.start) miss.push('a due date after the start date');
        if (W && !f.wbs) miss.push('the WBS link'); if (nv.phase && !nv.phWhy) miss.push('the reason for a phase-level link');
        if (f.wbs === '__new' && !(f.pn || '').trim()) miss.push('the new node name');
        if (nv.cost && !(nv.costEst > 0)) miss.push('the estimated cost'); if (nv.sch && !(nv.schD > 0)) miss.push('the estimated delay');
        if (c.cr === 'M' && !(TATT.tcr || []).length && !(ed && tHasAtt(ed, 'creation'))) miss.push(c.crD + ' (document at creation)');
        if (f.ver && f.ver === nv.who) miss.push('a verifier other than the assignee');
        if (miss.length) { toast('Still needed: ' + miss.join(', ')); return false; }
      }
      let t = ed, msg;
      if (!ed) {
        const id = 'TSK-' + nextNo(S.tasks.map(x => x.id), 'TSK-', 101);
        t = { id, pid, ...nv, at, by: stWho() + ' (' + S.role + ')', byK: meK(), status: 'Open', done: null, rework: 0, att: [], log: [{ at, who: stWho() + ' (' + S.role + ')', what: 'Task created' + (draft ? ' as draft' : '') + ' — assigned to ' + tWhoTxt(pid, nv.who) }], v5: 1 };
        if (opts.parent) t.parent = opts.parent;
        if (f.wbs === '__new') t.prop = { parent: f.ppar, n: f.pn.trim(), d: (f.pd || '').trim(), type: f.ptype, code: tNextCode(pid, f.ppar), status: 'Proposed', by: stWho(), at };
        if (nv.urgent) t.urgAt = at; t.post = tPost(t) ? 1 : 0;
        tAttAdd(t, 'tcr', 'creation', c.crD); S.tasks.unshift(t); t.st = 'Draft';
        msg = draft ? `${id} saved as draft` : `${id}: ${tRoute(t)}`; log(`Created task ${id} – ${t.t}`, pid, 'Task');
      } else {
        const FL = [['stage', 'Stage', v => String(+v + 1).padStart(2, '0')], ['cat', 'Category'], ['prio', 'Priority'], ['t', 'Title'], ['desc', 'Description'], ['who', 'Assignee', v => tWhoTxt(pid, v)], ['ver', 'Verifier', v => tLabel(v)], ['start', 'Start', fds], ['due', 'Due date', fds], ['wbs', 'WBS link', v => v || '—'], ['loc', 'Location'], ['disc', 'Discipline'], ['src', 'Source ref.'], ['cost', 'Cost impact', v => v ? 'Yes' : 'No'], ['costEst', 'Estimated cost', v => inr(+v || 0)], ['sch', 'Schedule impact', v => v ? 'Yes' : 'No'], ['schD', 'Delay days'], ['cp', 'Critical path', v => v ? 'Yes' : 'No'], ['watch', 'Watchers', v => (v || []).map(tLabel).join(', ') || '—'], ['align', 'Date alignment', v => v ? 'aligned to WBS' : 'fixed'], ['phWhy', 'Phase-level reason']];
        const ch = FL.filter(([x]) => JSON.stringify(ed[x] ?? '') !== JSON.stringify(nv[x] ?? '') && !(ed[x] == null && !nv[x])).map(([x, l, fm]) => `${l}: ${fm ? fm(ed[x] ?? '') : (ed[x] ?? '—') || '—'} → ${fm ? fm(nv[x]) : nv[x] || '—'}`);
        if (f.wbs === '__new' && (!ed.prop || ed.prop.status !== 'Proposed' || ed.prop.n !== f.pn.trim() || ed.prop.parent !== f.ppar)) { ed.prop = { parent: f.ppar, n: f.pn.trim(), d: (f.pd || '').trim(), type: f.ptype, code: tNextCode(pid, f.ppar), status: 'Proposed', by: stWho(), at }; ch.push('Proposed new WBS node ' + ed.prop.code + ' ' + ed.prop.n); }
        else if (f.wbs !== '__new' && ed.prop && ed.prop.status === 'Proposed') { ed.prop.status = 'Discarded'; ch.push('Proposed node withdrawn'); }
        if (nv.urgent && !ed.urgent) ed.urgAt = at;
        const nAtt = tAttAdd(ed, 'tcr', 'creation', c.crD); if (nAtt) ch.push(nAtt + ' document(s) added');
        if (!ch.length && !(draft === false && ['Draft', 'Returned'].includes(tSt(ed)))) { toast('Nothing changed'); return; }
        Object.assign(ed, nv); ed.edits = (ed.edits || 0) + (ch.length ? 1 : 0); if (ch.length) tLog(ed, 'Edited by ' + stWho() + ' — ' + ch.join('; '));
        const st = tSt(ed);
        if (['Draft', 'Returned'].includes(st)) msg = draft ? 'Draft saved' : `${ed.id}: ${tRoute(ed)}`;
        else { const newTr = tTrig(ed).filter(x => !(ed.apK || []).includes(x[0])); if (newTr.length && !['Pending Approval'].includes(st)) { ed.preAp = st; msg = `${ed.id}: changes saved — ${tRoute(ed)}`; } else msg = `${ed.id}: changes saved and logged · ${tWhoTxt(ed.pid, ed.who)} notified`; }
        ed.editAt = at; ed.editBy = stWho();
      }
      toast(msg);
    }, ed && locked ? 'Save changes' : 'Submit');
  const fm = document.getElementById('mform'); if (!fm) return;
  if (!ed || ['Draft', 'Returned'].includes(tSt(ed))) { const ft = fm.querySelector('footer'); const sb = ft.querySelector('[type=submit]'); sb.insertAdjacentHTML('beforebegin', '<button type="submit" class="btn" id="k-draft">Save as draft</button>'); document.getElementById('k-draft').addEventListener('click', () => { fm.draft.value = '1'; }); sb.addEventListener('click', () => { fm.draft.value = '0'; }); }
  const show = (id, on) => { const el = document.getElementById(id); if (el) el.hidden = !on; };
  const upd = () => { const c = cfg.cats.find(x => x.n === fm.cat.value) || cfg.cats[0]; const wv = fm.wbs.value; const g = W && els.find(x => x.c === wv);
    show('k-phf', g && g.lvl === 1); ['k-pr1', 'k-pr2', 'k-pr3', 'k-pr4'].forEach(x => show(x, wv === '__new')); show('k-cef', fm.cost.value === '1'); show('k-sdf', fm.sch.value === '1'); show('k-cpf', fm.sch.value === '1');
    if (wv === '__new' && fm.ppar) document.getElementById('k-pcode').textContent = 'Provisional code ' + tNextCode(pid, fm.ppar.value) + ' — confirmed on approval';
    const aH = document.getElementById('tah-tcr'); if (aH) aH.innerHTML = c.cr === 'M' ? `<b>Required:</b> ${e(c.crD)}` : c.cr === 'O' ? `Optional: ${e(c.crD)}` : 'Not needed for this category';
    let ver = fm.ver.value || (c.qe ? 'QE' : ed ? tByK(ed) : meK()); const auto = !fm.ver.value; if (ver === fm.who.value) ver = fm.who.value === 'PMCIV' ? 'MD' : 'PMCIV';
    document.getElementById('k-verh').textContent = (auto ? 'Will be ' : '') + tLabel(ver) + (fm.ver.value && fm.ver.value === fm.who.value ? ' — the verifier cannot be the assignee' : '');
    const x = W && els.find(y => y.c === wv && y.lvl === 2); if (x && fm.align.value === '1') fm.due.value = x.rf;
    const tmp = { cat: fm.cat.value, prop: wv === '__new' ? { status: 'Proposed', code: tNextCode(pid, fm.ppar && fm.ppar.value), n: fm.pn.value || 'new node' } : null, cost: fm.cost.value === '1', costEst: +fm.costEst.value || 0, sch: fm.sch.value === '1', schD: +fm.schD.value || 0, cp: fm.sch.value === '1' && fm.cp.value === '1', phase: g && g.lvl === 1, phWhy: fm.phWhy.value, apK: ed ? ed.apK : [] };
    const tr = tTrig(tmp).filter(y => !(tmp.apK || []).includes(y[0])); const miss = [];
    if (!fm.t.value.trim()) miss.push('title'); if (!fm.desc.value.trim()) miss.push('description'); if (W && !wv) miss.push('WBS link'); if (g && g.lvl === 1 && !fm.phWhy.value.trim()) miss.push('phase-level reason'); if (wv === '__new' && !fm.pn.value.trim()) miss.push('new node name');
    if (tmp.cost && !(tmp.costEst > 0)) miss.push('estimated cost'); if (tmp.sch && !(tmp.schD > 0)) miss.push('estimated delay'); if (c.cr === 'M' && !(TATT.tcr || []).length && !(ed && tHasAtt(ed, 'creation'))) miss.push(c.crD);
    const role = tr.length ? (tr.every(y => y[0] === 'node') ? 'Project Planning Head' : 'PM – Civil') : '';
    document.getElementById('k-chk').innerHTML = `${miss.length ? `<b style="color:var(--bad)">Before you submit:</b> ${miss.map(e).join(', ')}` : '<b style="color:var(--good)">Ready to submit.</b>'}<br>${tr.length ? `Goes for approval to <b>${role}</b>${tNeedL2(tmp) ? ' and then <b>MD</b> (cost above ' + inr(cfg.thr) + ')' : ''}: ${tr.map(y => e(y[1])).join('; ')}.` : `No approval needed — it goes straight to ${e(tWhoTxt(pid, fm.who.value))}.`}${wv === '__hold' ? ' The Planning team must map it within ' + cfg.sla.map + ' h; it cannot be completed before that.' : ''}`; };
  fm.addEventListener('change', ev => { if (ev.target.name === 'pid') { taskForm(fm.pid.value, { ...opts, keep: { ...Object.fromEntries(new FormData(fm).entries()), wbs: '', ppar: '' } }); return; } upd(); });
  fm.addEventListener('input', ev => { if (['t', 'desc', 'phWhy', 'pn', 'costEst', 'schD'].includes(ev.target.name)) upd(); });
  const q = document.getElementById('k-wq'); if (q) q.addEventListener('input', () => { const s = q.value.trim().toLowerCase(); [...fm.wbs.options].forEach(o => { o.hidden = !!s && o.value && !o.value.startsWith('__') && !o.textContent.toLowerCase().includes(s); }); });
  tAttInit('tcr', upd); upd();
}
const tNextCode = (pid, g) => { const w = S.wbs[pid]; if (!w || !g) return ''; const kids = w.els.filter(x => x.lvl === 2 && x.c.split('.')[0] === g); return g + '.' + (kids.reduce((m, x) => Math.max(m, +x.c.split('.')[1] || 0), 0) + 1); };

/* ---------- task detail ---------- */
function taskDrawer(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return; const x = taskEl(t); const p = P(t.pid); const st = tSt(t); const c = tCat(t); const ap = tAp(t);
  const me = meK(), asg = me === t.who, ver = me === tVer(t), mgr = tCanManage(t), fin = T_FINAL.includes(st);
  const B = (act, l, cls) => `<button type="button" class="btn sm ${cls || ''}" data-act="${act}" data-id="${e(t.id)}">${l}</button>`; const A = [];
  if (st === 'Draft' && mgr) A.push(B('tEdit', 'Edit & submit', 'pri'));
  if (st === 'Returned' && mgr) A.push(B('tEdit', 'Edit & resubmit', 'pri'));
  if (st === 'Pending Approval' && ap && approvalRole(ap) === S.role) A.push(B('tAppr', 'Approve', 'good'), B('tRet', 'Return for clarification'), B('tRej', 'Reject', 'bad'));
  if (st === 'Assigned' && asg && !t.decl) A.push(B('tAccept', 'Accept', 'pri'), B('tDecline', 'Decline', 'bad'));
  if (['In Progress', 'Reopened'].includes(st) && asg) A.push(B('tProg', 'Update progress'), B('tHold', 'Put on hold'), B('tDone', 'Mark complete', 'good'));
  if (st === 'On Hold' && asg) A.push(B('tResume', 'Resume', 'pri'));
  if (['Assigned', 'In Progress', 'On Hold', 'Reopened'].includes(st) && asg) A.push(B('tExt', 'Ask for more time'), B('tReReq', 'Ask to reassign'));
  if (t.extReq && !t.extReq.dec && mgr) A.push(B('tExtOk', 'Approve new due date', 'good'), B('tExtNo', 'Refuse new due date'));
  if (['Assigned', 'In Progress', 'On Hold', 'Reopened'].includes(st) && mgr && (t.decl || t.reReq || tIsAssigner(t) || S.role === 'PM – Civil')) A.push(B('tReassign', 'Reassign'));
  if (['Assigned', 'In Progress', 'On Hold', 'Reopened', 'Pending Approval'].includes(st) && mgr) A.push(B('tEdit', 'Edit task'));
  if (st === 'Pending Verification' && ver && !asg) A.push(B('tVerify', 'Verify & close', 'good'), B('tReopen', 'Reopen (rework)', 'bad'));
  if (t.urgent && !t.wbs && !fin && ['Project Planning Head', 'PM – Civil', 'MD'].includes(S.role)) A.push(B('tMap', 'Map to WBS element', 'pri'));
  if (['Draft', 'Returned', 'Assigned', 'In Progress', 'On Hold'].includes(st) && mgr) A.push(B('tCancel', 'Cancel task', 'bad'));
  if (st === 'Closed' && S.role === 'PM – Civil') A.push(B('tReopenC', 'Reopen closed task', 'bad'));
  if (!fin && st !== 'Draft' && (mgr || asg)) A.push(B('tSub', '+ Sub-task'));
  const kv = (a, b) => b ? `<dt>${a}</dt><dd>${b}</dd>` : '';
  const stages = [['creation', 'At creation'], ['progress', 'Progress'], ['completion', 'At completion'], ['verification', 'At verification']];
  const att = t.att || []; const subs = S.tasks.filter(y => y.parent === t.id);
  drawer(`${t.id} · ${e(t.t)}`, `<div class="row" style="gap:6px;flex-wrap:wrap">${tStPill(t)} ${tPrioPill(t.prio)} ${t.cat ? pill(t.cat) : ''}${t.post || tPost(t) ? ' ' + pill('Post-baseline', 'warn') : ''}${t.rework ? ' ' + pill('Rework ×' + t.rework, t.rework >= tCfg().rework ? 'bad' : 'warn') : ''}${t.decl ? ' ' + pill('Declined — reassign', 'bad') : ''}</div>
    ${st === 'Returned' && t.retRem ? `<div class="rule" style="border-color:var(--bad)">Returned: ${e(t.retRem)}</div>` : ''}${t.decl ? `<div class="rule" style="border-color:var(--bad)">Declined by ${e(t.decl.by)}: ${e(t.decl.why)}</div>` : ''}${t.reReq ? `<div class="rule">Reassignment asked by ${e(t.reReq.by)}: ${e(t.reReq.why)}</div>` : ''}${t.extReq && !t.extReq.dec ? `<div class="rule">More time asked: due ${fds(t.due)} → <b>${fds(t.extReq.due)}</b> — ${e(t.extReq.why)} (${e(t.extReq.by)})</div>` : ''}${st === 'On Hold' && t.hold ? `<div class="rule" style="border-color:var(--warn)">On hold: ${e(t.hold.why)}${t.hold.note ? ' — ' + e(t.hold.note) : ''} · resume ${fds(t.hold.resume)}</div>` : ''}
    <dl class="kv">${kv('Project', e(p.name))}${kv('Stage', String(t.stage + 1).padStart(2, '0') + ' ' + e(p.ent === 'INH' ? STAGES[t.stage].inh : STAGES[t.stage].t))}${kv('WBS', tWbsTxt(t) + (x && x.lvl === 2 ? ` — finish ${fd(x.rf)} (${wbsElPct(S, t.pid, x).toFixed(0)}%)` : '') + (t.phase && t.phWhy ? `<div class="sm muted">Phase-level: ${e(t.phWhy)}</div>` : ''))}
      ${kv('Description', e(t.desc || ''))}${kv('Location / discipline', e([t.loc, t.disc].filter(Boolean).join(' · ')))}${kv('Source', e(t.src || ''))}
      ${kv('Assigner', e(t.by || '—') + ' · ' + fdt(t.at))}${kv('Assignee', e(tWhoTxt(t.pid, t.who)))}${kv('Verifier', e(tWhoTxt(t.pid, tVer(t))))}${kv('Watchers', e((t.watch || []).map(tLabel).join(', ')))}
      ${kv('Approval', (S.approvals.filter(a => a.kind === 'task' && a.ref === t.id).map(a => `L${a.lvl || 1} ${e(a.role)}: ${a.status === 'Pending' ? pill('Pending', 'warn') : e(a.status + (a.by ? ' by ' + a.by : '') + (a.remark ? ' — ' + a.remark : ''))}`).join('<br>')))}
      ${kv('Start / due', `${t.start ? fds(t.start) + ' → ' : ''}<b>${fd(t.due)}</b> ${fin || st === 'Pending Verification' ? '' : dueChip(t.due)} ${taskAlign(t)}`)}
      ${kv('Progress', t.prog != null ? `<b>${t.prog}%</b>` : '')}${kv('Cost impact', t.cost ? 'est. ' + inr(t.costEst || 0) + (t.costAct != null ? ' · actual ' + inr(t.costAct) : '') : '')}${kv('Schedule impact', t.sch ? (t.schD || 0) + ' days' + (t.cp ? ' · critical path' : '') + (t.delayAct != null ? ' · actual ' + t.delayAct + ' days' : '') : '')}
      ${kv('Completed', t.comp ? e(t.comp.note) + ' · ' + e(t.comp.by) + ' · ' + fdt(t.comp.at) : '')}${kv('Closed', st === 'Closed' && t.done ? fdt(t.done) + (t.vBy ? ' · verified by ' + e(t.vBy) : '') : '')}</dl>
    <div><div class="code" style="margin-bottom:6px">DOCUMENTS</div>${stages.map(([s, l]) => { const L = att.map((a, i) => ({ a, i })).filter(y => y.a.stage === s); const need = s === 'creation' ? c.cr : s === 'completion' ? c.co : s === 'verification' ? c.ve : 'O'; const doc = s === 'creation' ? c.crD : s === 'completion' ? c.coD : s === 'verification' ? c.veD : '';
      return L.length || need === 'M' ? `<div class="sm"><b>${l}</b>${need === 'M' && doc ? ` <span class="muted">(${e(doc)})</span>` : ''}: ${L.length ? L.map(y => `<a href="#" data-act="tAtt" data-id="${e(t.id)}" data-i="${y.i}">📎 ${e(y.a.name)}</a> <span class="muted">${e(y.a.by || '')} ${fdt(y.a.at || '')}</span>`).join(' · ') : '<span style="color:var(--warn)">not yet</span>'}</div>` : ''; }).join('') || '<span class="sm muted">None</span>'}</div>
    ${subs.length ? `<div><div class="code" style="margin-bottom:6px">SUB-TASKS</div>${subs.map(y => `<div class="spread sm" data-act="viewTask" data-id="${e(y.id)}" style="cursor:pointer"><span>${code(y.id)} ${e(y.t)}</span>${tStPill(y)}</div>`).join('')}</div>` : ''}${t.parent ? `<div class="sm">Sub-task of <a href="#" data-act="viewTask" data-id="${e(t.parent)}">${e(t.parent)}</a></div>` : ''}
    ${A.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">${A.join('')}</div>` : fin ? '<div class="sm muted">This task is closed and locked — only notes can be added.</div>' : `<div class="sm muted">Waiting for ${e(st === 'Pending Approval' && ap ? approvalRole(ap) : st === 'Pending Verification' ? tWhoTxt(t.pid, tVer(t)) : st === 'Draft' || st === 'Returned' ? t.by : tWhoTxt(t.pid, t.who))}.</div>`}
    <div class="row" style="flex-wrap:nowrap"><input type="text" id="tnote" placeholder="Add a comment…" style="flex:1" aria-label="Comment"><button class="btn" data-act="taskNote" data-id="${t.id}">Add</button></div>
    <div><div class="code" style="margin-bottom:6px">TASK LOG — every change with who and when</div><div class="timeline">${(t.log || []).slice().reverse().map(l => `<div class="tl"><b>${fdt(l.at)}</b><span>${e(l.what)}</span><small>${e(l.who)}</small></div>`).join('')}</div></div>`);
}
const tFind = id => S.tasks.find(x => x.id === id);
const tBack = id => setTimeout(() => { save(); closeOv(); rerender(); taskDrawer(id); }, 0);
Object.assign(ACT15, {
  newTask: d => taskForm(d.pid), viewTask: d => taskDrawer(d.id),
  tEdit: d => { const t = tFind(d.id); if (t) taskForm(t.pid, { edit: t }); },
  tSub: d => { const t = tFind(d.id); if (t) taskForm(t.pid, { parent: t.id, wbs: t.wbs, src: t.src }); },
  tAttRm: d => { (TATT[d.k] || []).splice(+d.i, 1); tAttDraw(d.k); },
  tAtt: d => { const t = tFind(d.id); const a = t && (t.att || [])[+d.i]; if (a) attOpen(a); },
  taskNote: d => { const v = ((document.getElementById('tnote') || {}).value || '').trim(); if (!v) return; const t = tFind(d.id); tLog(t, 'Comment: ' + v); save(); taskDrawer(t.id); },
  tAppr: d => { const t = tFind(d.id); const a = t && tAp(t); if (!a) return; decide(a.id, true); tBack(t.id); },
  tRet: d => { const t = tFind(d.id); const a = t && tAp(t); if (!a) return; modal('Return for clarification · ' + e(t.id), fields([{ k: 'c', l: 'What must be clarified (mandatory)', req: 1, w: 1 }]), f => { a.remark = f.c; decide(a.id, false); tBack(t.id); }, 'Return'); },
  tRej: d => { const t = tFind(d.id); const a = t && tAp(t); if (!a) return; modal('Reject task · ' + e(t.id), rule('Rejection is final. A proposed WBS node is discarded; the record stays for audit.') + fields([{ k: 'c', l: 'Reason (mandatory)', req: 1, w: 1 }]), f => { a.status = 'Returned'; a.remark = 'Rejected: ' + f.c; a.by = stWho(); a.decAt = tNow(); if (t.prop && t.prop.status === 'Proposed') t.prop.status = 'Discarded'; tSet(t, 'Rejected', f.c); tBack(t.id); }, 'Reject'); },
  tAccept: d => { const t = tFind(d.id); if (!t) return; t.accAt = tNow(); tSet(t, 'In Progress', 'accepted by ' + stWho()); t.prog = t.prog || 0; tBack(t.id); },
  tDecline: d => { const t = tFind(d.id); if (!t) return; modal('Decline · ' + e(t.id), fields([{ k: 'why', l: 'Reason', type: 'select', o: ['Wrong person', 'No capacity', 'Not my scope', 'Other'] }, { k: 'n', l: 'Details (mandatory)', req: 1, w: 1 }]), f => { t.decl = { why: f.why + ' — ' + f.n, by: stWho(), at: tNow() }; tLog(t, 'Declined: ' + t.decl.why); tBack(t.id); }, 'Decline'); },
  tReassign: d => { const t = tFind(d.id); if (!t) return; modal('Reassign · ' + e(t.id), fields([{ k: 'who', l: 'New assignee', type: 'select', o: RACI_ROLES.filter(r => r[0] !== t.who).map(([k, l]) => [k, tWhoTxt(t.pid, k) === l ? l : tWhoTxt(t.pid, k)]) }, { k: 'why', l: 'Reason', req: 1, w: 1 }]),
      f => { const old = t.who; t.who = f.who; if (tVer(t) === t.who) t.ver = t.who === 'PMCIV' ? 'MD' : 'PMCIV'; t.decl = null; t.reReq = null; const st = tSt(t); tLog(t, `Reassigned ${tWhoTxt(t.pid, old)} → ${tWhoTxt(t.pid, f.who)}: ${f.why}`); if (st !== 'Assigned') tSet(t, 'Assigned', 'new assignee must accept'); tBack(t.id); }, 'Reassign'); },
  tProg: d => { const t = tFind(d.id); if (!t) return; modal('Progress · ' + e(t.id), `<div class="form"><div class="f"><label for="f-pg">Progress %</label><input id="f-pg" name="pg" type="number" min="0" max="100" value="${t.prog || 0}"></div><div class="f w"><label for="f-pc">Comment</label><input id="f-pc" name="c"></div>${tAttBox('tpg', 'Progress photos (optional)')}</div>`,
      f => { const v = Math.max(0, Math.min(100, Math.round(+f.pg || 0))); const old = t.prog || 0; t.prog = v; const n = tAttAdd(t, 'tpg', 'progress'); tLog(t, `Progress ${old}% → ${v}%${f.c ? ' — ' + f.c : ''}${n ? ' · ' + n + ' photo(s)' : ''}`); tBack(t.id); }, 'Save'); tAttInit('tpg'); },
  tHold: d => { const t = tFind(d.id); if (!t) return; modal('On hold · ' + e(t.id), fields([{ k: 'why', l: 'Reason', type: 'select', o: T_HOLD }, { k: 'note', l: 'Details', w: 1 }, { k: 'resume', l: 'Expected resume date', type: 'date', v: addDays(TODAY, 3), req: 1 }]), f => { if (!f.resume || f.resume < TODAY) { toast('Give an expected resume date from today'); return false; } t.hold = { why: f.why, note: f.note || '', resume: f.resume, at: tNow() }; tSet(t, 'On Hold', f.why + (f.note ? ' — ' + f.note : '') + ' · resume ' + fds(f.resume)); tBack(t.id); }, 'Put on hold'); },
  tResume: d => { const t = tFind(d.id); if (!t) return; tSet(t, t.rework ? 'Reopened' : 'In Progress', 'resumed'); tBack(t.id); },
  tExt: d => { const t = tFind(d.id); if (!t) return; modal('Ask for more time · ' + e(t.id), rule('The assigner approves or refuses. A delay that pushes the work onto the critical path is a new schedule impact and goes to the Project Manager.') + fields([{ k: 'due', l: 'New due date', type: 'date', v: addDays(t.due, 3), req: 1 }, { k: 'why', l: 'Reason', req: 1, w: 1 }]), f => { if (f.due <= t.due) { toast('The new date must be after ' + fds(t.due)); return false; } t.extReq = { due: f.due, why: f.why, by: stWho(), at: tNow() }; tLog(t, `More time asked: ${fds(t.due)} → ${fds(f.due)} — ${f.why}`); tBack(t.id); }, 'Send'); },
  tExtOk: d => { const t = tFind(d.id); if (!t || !t.extReq) return; const old = t.due; t.due = t.extReq.due; t.align = false; t.extReq.dec = 'Approved'; tLog(t, `Due date ${fds(old)} → ${fds(t.due)} approved (asked by ${t.extReq.by})`); tBack(t.id); },
  tExtNo: d => { const t = tFind(d.id); if (!t || !t.extReq) return; t.extReq.dec = 'Refused'; tLog(t, `More time refused — due date stays ${fds(t.due)}`); tBack(t.id); },
  tReReq: d => { const t = tFind(d.id); if (!t) return; modal('Ask to reassign · ' + e(t.id), fields([{ k: 'why', l: 'Reason', req: 1, w: 1 }]), f => { t.reReq = { why: f.why, by: stWho(), at: tNow() }; tLog(t, 'Reassignment asked: ' + f.why); tBack(t.id); }, 'Send'); },
  tDone: d => { const t = tFind(d.id); if (!t) return; const c = tCat(t);
    if (t.urgent && !t.wbs) { toast('The task is still in the holding node — it must be mapped to a WBS element first'); return; }
    const subs = tOpenSubs(t); if (subs.length) { toast('Sub-tasks still open: ' + subs.map(x => x.id).join(', ')); return; }
    modal('Mark complete · ' + e(t.id), rule(`Add a completion note${c.co === 'M' ? ' and <b>' + e(c.coD) + '</b>' : ''}. The task goes to ${e(tWhoTxt(t.pid, tVer(t)))} for verification.`) + `<div class="form"><div class="f w"><label for="f-cn">Completion note</label><input id="f-cn" name="note"></div>${t.cost ? '<div class="f"><label for="f-ca">Actual cost ₹</label><input id="f-ca" name="ca" type="number" min="0"></div>' : ''}${t.sch ? '<div class="f"><label for="f-da">Actual delay (days)</label><input id="f-da" name="da" type="number" min="0"></div>' : ''}${tAttBox('tco', 'Documents at completion', c.co === 'M' ? 'Required: ' + c.coD : c.coD ? 'Optional: ' + c.coD : '')}</div>`,
      f => { if (!(f.note || '').trim()) { toast('Write the completion note'); return false; } if (c.co === 'M' && !(TATT.tco || []).length) { toast('Attach: ' + c.coD); return false; } if (t.cost && f.ca === '') { toast('Enter the actual cost'); return false; } if (t.sch && f.da === '') { toast('Enter the actual delay'); return false; }
        tAttAdd(t, 'tco', 'completion', c.coD); if (t.cost) t.costAct = +f.ca || 0; if (t.sch) t.delayAct = +f.da || 0; t.prog = 100; t.comp = { note: f.note.trim(), by: stWho(), at: tNow() }; tSet(t, 'Pending Verification', 'marked complete — ' + f.note.trim()); tBack(t.id); }, 'Mark complete'); tAttInit('tco'); },
  tVerify: d => { const t = tFind(d.id); if (!t) return; const c = tCat(t); if (meK() === t.who) { toast('You did this task — someone else must verify it'); return; }
    modal('Verify & close · ' + e(t.id), rule('Check the work on site or from the evidence. Closing locks the task.') + `<div class="form"><div class="f w"><label for="f-vr">Remark</label><input id="f-vr" name="rem"></div>${c.ve !== '-' ? tAttBox('tve', 'Documents at verification', c.ve === 'M' ? 'Required: ' + c.veD : 'Optional: ' + c.veD) : ''}</div>`,
      f => { if (c.ve === 'M' && !(TATT.tve || []).length) { toast('Attach: ' + c.veD); return false; } tAttAdd(t, 'tve', 'verification', c.veD); t.vBy = stWho(); tSet(t, 'Closed', 'verified by ' + stWho() + (f.rem ? ' — ' + f.rem : '')); tBack(t.id); }, 'Verify & close'); tAttInit('tve'); },
  tReopen: d => { const t = tFind(d.id); if (!t) return; modal('Reopen (rework) · ' + e(t.id), fields([{ k: 'why', l: 'What is not acceptable (mandatory)', req: 1, w: 1 }, { k: 'due', l: 'New due date', type: 'date', v: addDays(TODAY, 3), req: 1 }]), f => { if (!f.due || f.due < TODAY) { toast('Give a new due date from today'); return false; } t.rework = (t.rework || 0) + 1; t.due = f.due; t.align = false; t.comp = null; tSet(t, 'Reopened', `rework ${t.rework}: ${f.why} · new due ${fds(f.due)}`); tBack(t.id); }, 'Reopen'); },
  tReopenC: d => { const t = tFind(d.id); if (!t) return; modal('Reopen closed task · ' + e(t.id), rule('Only the Project Manager reopens a closed task.') + fields([{ k: 'why', l: 'Reason', req: 1, w: 1 }, { k: 'due', l: 'New due date', type: 'date', v: addDays(TODAY, 3), req: 1 }]), f => { t.rework = (t.rework || 0) + 1; t.due = f.due; t.align = false; t.comp = null; tSet(t, 'Reopened', 'closed task reopened by PM – Civil: ' + f.why); tBack(t.id); }, 'Reopen'); },
  tCancel: d => { const t = tFind(d.id); if (!t) return; modal('Cancel task · ' + e(t.id), rule('Tasks are never deleted. A cancelled task stays in the record with its reason.') + fields([{ k: 'why', l: 'Reason (mandatory)', req: 1, w: 1 }]), f => { const a = tAp(t); if (a) { a.status = 'Returned'; a.remark = 'Task cancelled'; a.decAt = tNow(); } if (t.prop && t.prop.status === 'Proposed') t.prop.status = 'Discarded'; tSet(t, 'Cancelled', f.why); tBack(t.id); }, 'Cancel task'); },
  tMap: d => { const t = tFind(d.id); const W = t && S.wbs[t.pid]; if (!W) return; modal('Map to WBS · ' + e(t.id), fields([{ k: 'c', l: 'WBS element', type: 'select', o: W.els.filter(x => x.lvl === 2).map(x => [x.c, x.c + ' ' + x.n]), w: 1 }]), f => { t.wbs = f.c; t.urgent = 0; t.mapAt = tNow(); tLog(t, `Mapped from the holding node to ${f.c} ${(taskEl(t) || {}).n || ''} (${Math.round(tHrs(t.urgAt))} h after raising)`); tBack(t.id); }, 'Map'); },
  taskSettings: () => taskSettings(),
  taskMine: () => { S.taskShowSel = S.taskShowSel === 'mine' ? '' : 'mine'; rerender(); },
  taskShow: d => { S.taskShowSel = d.v || ''; rerender(); },
});

/* ---------- settings (MD) ---------- */
function taskSettings() {
  if (S.role !== 'MD' && roleLocked()) { toast('Only the MD changes task settings'); return; }
  const c = tCfg(); const sel = (n, v, o) => `<select name="${n}" aria-label="${n}" style="min-width:0">${o.map(x => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
  modal('Task settings', rule('Defaults from the Late-Stage Task SOP. M = mandatory, O = optional, – = not used. Approval: the category always goes for approval. QE verifies: the Quality Engineer is the default verifier.') +
    `<div class="tbl"><table><thead><tr><th>Category</th><th>At creation</th><th>At completion</th><th>At verification</th><th>Approval</th><th>QE verifies</th></tr></thead><tbody>${c.cats.map((x, i) => `<tr><td><b>${e(x.n)}</b></td><td>${sel('cr' + i, x.cr, ['M', 'O', '-'])}<input name="crD${i}" value="${e(x.crD)}" aria-label="Document at creation"></td><td>${sel('co' + i, x.co, ['M', 'O', '-'])}<input name="coD${i}" value="${e(x.coD)}" aria-label="Document at completion"></td><td>${sel('ve' + i, x.ve, ['M', 'O', '-'])}<input name="veD${i}" value="${e(x.veD)}" aria-label="Document at verification"></td><td>${sel('ap' + i, x.ap ? 'Yes' : 'No', ['No', 'Yes'])}</td><td>${sel('qe' + i, x.qe ? 'Yes' : 'No', ['No', 'Yes'])}</td></tr>`).join('')}</tbody></table></div>` +
    fields([{ k: 'thr', l: 'Cost threshold for MD (second level) ₹', type: 'number', v: c.thr }, { k: 'rework', l: 'Reopen count flagged to PM', type: 'number', v: c.rework }, { k: 'map', l: 'Holding node — map within (h)', type: 'number', v: c.sla.map }, { k: 'ap', l: 'Approval within (h)', type: 'number', v: c.sla.ap }, { k: 'acc', l: 'Acceptance within (h)', type: 'number', v: c.sla.acc }, { k: 'ver', l: 'Verification within (h)', type: 'number', v: c.sla.ver }]),
    f => { S.taskCfg = { cats: c.cats.map((x, i) => ({ n: x.n, cr: f['cr' + i], crD: f['crD' + i], co: f['co' + i], coD: f['coD' + i], ve: f['ve' + i], veD: f['veD' + i], ap: f['ap' + i] === 'Yes' ? 1 : 0, qe: f['qe' + i] === 'Yes' ? 1 : 0 })), sla: { map: +f.map || 24, ap: +f.ap || 24, acc: +f.acc || 24, ver: +f.ver || 48 }, thr: +f.thr || 0, rework: +f.rework || 3 }; log('Task settings changed', '', 'Task'); toast('Task settings saved'); }, 'Save settings');
  const m = document.querySelector('.modal'); if (m) m.classList.add('wide');
}

/* ---------- Task manager page ---------- */
const T_COLS = [['Waiting', 'Open', s => ['Draft', 'Pending Approval', 'Returned', 'Assigned'].includes(s)], ['In progress', 'Inprogress', s => s === 'In Progress' || s === 'Reopened'], ['On hold', 'Blocked', s => s === 'On Hold'], ['For verification', 'Verify', s => s === 'Pending Verification'], ['Closed', 'Done', s => T_FINAL.includes(s)]];
/* phase 3 of the construction screens review (owner, 14 Dec 2026): two controls instead of one row of nine tabs — View (Board, List,
   By stage) and Show (whose tasks: all, assigned to me, created by me, to approve, to verify, watching). The late-stage register
   is a report now (Reports › Late-stage tasks, taskLateHtml) and the task settings are in Setup › Project templates › Task types. */
const T_SHOW = [['', 'All tasks'], ['mine', 'Assigned to me'], ['created', 'Created by me'], ['approve', 'To approve'], ['verify', 'To verify'], ['watch', 'Watching']];
V.tasks = () => {
  let view = S.taskView || 'board', show = S.taskShowSel || ''; const me = meK();
  if (T_SHOW.some(x => x[0] && x[0] === view)) { show = S.taskShowSel = view; view = S.taskView = 'list'; }   /* older links named the inbox as the view */
  if (!['board', 'list', 'stage'].includes(view)) view = 'board';   /* 'late' is a report now */
  if (!T_SHOW.some(x => x[0] === show)) show = '';
  let all = S.tasks.filter(t => entOk(P(t.pid)) && scopeOk(P(t.pid)) && (S.pf === 'ALL' || t.pid === S.pf));
  all = all.filter(t => tSt(t) !== 'Draft' || tIsAssigner(t));
  const fl0 = all.filter(t => (!S.taskCatSel || (t.cat || 'General / admin') === S.taskCatSel) && (!S.taskStSel || tSt(t) === S.taskStSel) && (!S.taskPrSel || t.prio === S.taskPrSel) && (!S.taskOdSel || taskOverdue(t)));
  const apMine = S.approvals.filter(a => a.kind === 'task' && a.status === 'Pending' && approvalRole(a) === S.role).map(a => a.ref);
  const inbox = { mine: ['Assigned to me', t => t.who === me && !T_FINAL.includes(tSt(t)) && tSt(t) !== 'Draft'], created: ['Created by me', t => tByK(t) === me], approve: ['To approve', t => apMine.includes(t.id)], verify: ['To verify', t => tSt(t) === 'Pending Verification' && tVer(t) === me], watch: ['Watching', t => (t.watch || []).includes(me)] };
  const fl = inbox[show] ? fl0.filter(inbox[show][1]) : fl0;
  const open = all.filter(t => !T_FINAL.includes(tSt(t)) && tSt(t) !== 'Draft'), closed = all.filter(t => tSt(t) === 'Closed');
  const card_ = t => { const x = taskEl(t); const s = tSt(t); return `<div class="tcard ${t.prio === 'Critical' ? 'High' : t.prio}" data-act="viewTask" data-id="${t.id}" role="button" tabindex="0"><div class="spread"><span class="code">${t.id}</span>${T_FINAL.includes(s) ? (s === 'Closed' && t.done ? pill('Closed ' + fds(t.done.slice(0, 10)), 'good') : pill(s)) : s === 'Pending Verification' ? pill('To verify', 'warn') : dueChip(t.due)}</div><b>${e(t.t)}</b><div class="sm muted">${e(pname(t.pid))}${t.cat ? ' · ' + e(t.cat) : ''}</div>${x ? `<div class="sm">${code(x.c)} ${e(x.n)}</div>` : t.urgent ? `<div class="sm">${pill('To be mapped', 'warn')}</div>` : ''}${['Draft', 'Pending Approval', 'Returned'].includes(s) || t.decl ? `<div>${t.decl ? pill('Declined', 'bad') : tStPill(t)}</div>` : ''}<div class="spread sm"><span>👤 ${e(tPerson(t.pid, t.who))}</span><span class="muted">${t.prog != null && !T_FINAL.includes(s) ? t.prog + '% · ' : ''}due ${fds(t.due)}</span></div></div>`; };
  const listT = L => card(`${L.length} task${L.length === 1 ? '' : 's'}`, table([{ t: 'Task', f: t => `${code(t.id)} <b>${e(t.t)}</b><div class="sm muted">${e(t.cat || 'General / admin')}${t.post ? ' · post-baseline' : ''}</div>` }, { t: 'Project / WBS', f: t => `${e(pname(t.pid))}<div class="sm">${tWbsTxt(t)}</div>` }, { t: 'Assignee', f: t => `${e(tPerson(t.pid, t.who))}<div class="sm muted">${e(tLabel(t.who))}</div>` }, { t: 'Priority', f: t => tPrioPill(t.prio) }, { t: 'Due', f: t => `${fds(t.due)} ${T_FINAL.includes(tSt(t)) || tSt(t) === 'Pending Verification' ? '' : dueChip(t.due)}` }, { t: 'Status', f: t => tStPill(t) + (t.rework ? ` <span class="sm" style="color:var(--bad)">rework ×${t.rework}</span>` : '') }], L.slice().sort((a, b) => a.due < b.due ? -1 : 1), { click: t => `data-act="viewTask" data-id="${t.id}"` }), '', true);
  const fsel = (k, l, o) => `<select data-bind="${k}" aria-label="${l}" style="width:auto">${[['', l + ': all'], ...o.map(x => Array.isArray(x) ? x : [x, x])].map(([v, t]) => `<option value="${e(v)}" ${(S[k] || '') === v ? 'selected' : ''}>${e(t)}</option>`).join('')}</select>`;
  const post = all.filter(t => t.post || tPost(t));
  let body;
  if (view === 'list') body = listT(fl);
  else if (view === 'stage') body = card('Tasks by project and lifecycle stage', `<div class="tbl"><table><thead><tr><th>Project</th>${STAGES.map((s, i) => `<th class="num">${String(i + 1).padStart(2, '0')}<div style="font-weight:400;text-transform:none;letter-spacing:0">${e(s.t.split(' ')[0])}</div></th>`).join('')}</tr></thead><tbody>${projs().filter(p => S.pf === 'ALL' || p.id === S.pf).map(p => `<tr><td><b>${e(p.short)}</b></td>${STAGES.map((s, i) => { const ts = fl.filter(t => t.pid === p.id && t.stage === i); const o = ts.filter(t => !T_FINAL.includes(tSt(t))).length, od = ts.filter(taskOverdue).length; return `<td class="num">${ts.length ? `<span class="pill ${od ? 'bad' : o ? 'info' : 'good'}">${o} open${od ? ' · ' + od + ' late' : ''}</span>` : '<span class="muted">·</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`, '', true);
  else body = `<div class="kanban">${T_COLS.map(([l, cls, fn]) => { const L = fl.filter(t => fn(tSt(t))).sort((a, b) => l === 'Closed' ? String(b.done || '').localeCompare(String(a.done || '')) : a.due < b.due ? -1 : 1); return `<div class="kcol"><div class="kh ${cls}"><b>${l}</b><span>${L.length}</span></div>${L.slice(0, l === 'Closed' ? 12 : 99).map(card_).join('') || '<div class="empty sm">None</div>'}${l === 'Closed' && L.length > 12 ? `<div class="sm muted">+${L.length - 12} more in the List view</div>` : ''}</div>`; }).join('')}</div>`;
  const cnt = k => fl0.filter(inbox[k][1]).length;
  return head('Task manager', 'Every task is linked to a WBS node, carries the documents its category needs, goes for approval when it changes scope, cost or time, and is verified by someone other than the doer before it closes. Every change is time-stamped in the task log.', `${pfSelect()}<button class="btn pri" data-act="newTask">+ New task</button>`) +
    `<div class="kpis">${kpi('Open tasks', open.length, open.filter(t => tSt(t) === 'On Hold').length + ' on hold')}${kpi('Overdue', open.filter(taskOverdue).length, 'past due date', open.some(taskOverdue) ? 'bad' : 'good')}${kpi('Waiting for approval', all.filter(t => tSt(t) === 'Pending Approval').length, apMine.length + ' with you', apMine.length ? 'warn' : '')}${kpi('Waiting for verification', all.filter(t => tSt(t) === 'Pending Verification').length, cnt('verify') + ' with you', cnt('verify') ? 'warn' : '')}${kpi('Completed on time', closed.length ? pct(closed.filter(t => String(t.done || '').slice(0, 10) <= t.due).length / closed.length * 100) : '—', closed.length + ' closed')}${kpi('Post-baseline cost impact', inr(post.reduce((s, t) => s + (t.cost ? +t.costEst || 0 : 0), 0)), post.length + ' late-stage tasks', 'warn')}</div>` +
    `<div class="tabs" role="tablist" aria-label="View">${[['board', 'Board'], ['list', 'List'], ['stage', 'By project & stage']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${view === k}" class="${view === k ? 'on' : ''}" data-act="taskView" data-v="${k}">${l}</button>`).join('')}</div>` +
    `<div class="tabs u17show" role="group" aria-label="Show"><span class="u17showl">Show</span>${T_SHOW.map(([k, l]) => `<button type="button" aria-pressed="${show === k}" class="${show === k ? 'on' : ''}" data-act="taskShow" data-v="${k}">${l}${k ? ` <span class="u17n">${cnt(k)}</span>` : ''}</button>`).join('')}<span class="u17tset">${canSee('reports') ? '<a class="u17lnk" href="#reports?repTab=late">Late-stage register ›</a>' : ''}${S.role === 'MD' || !roleLocked() ? '<a class="u17lnk" href="#setup?cfgTab=templates&amp;cfgSubTab=tasks">Task settings ›</a>' : ''}</span></div>` +
    (view === 'stage' ? '' : `<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">${fsel('taskCatSel', 'Category', tCfg().cats.map(c => c.n))}${fsel('taskStSel', 'Status', TST5)}${fsel('taskPrSel', 'Priority', T_PRIO)}${fsel('taskOdSel', 'Overdue', [['1', 'Overdue only']])}</div>`) + body;
};

/* Late-stage task register (Reports › Late-stage tasks): tasks raised after the baseline, by WBS node; the holding node; WBS changes
   proposed from tasks; rework. The same tasks the Task manager shows for the chosen project. */
function taskLateHtml() {
  let all = S.tasks.filter(t => entOk(P(t.pid)) && scopeOk(P(t.pid)) && (S.pf === 'ALL' || t.pid === S.pf));
  all = all.filter(t => tSt(t) !== 'Draft' || tIsAssigner(t));
  const post = all.filter(t => t.post || tPost(t)); let body = '';
    const W = (S.pf !== 'ALL' && S.wbs[S.pf]) ? [[S.pf, S.wbs[S.pf]]] : Object.entries(S.wbs).filter(([pid]) => P(pid) && entOk(P(pid)) && scopeOk(P(pid)));
    const byNode = {}; post.forEach(t => { const k = t.pid + '|' + (t.wbs || (t.urgent ? '(holding)' : '—')); const r = byNode[k] = byNode[k] || { pid: t.pid, c: t.wbs || (t.urgent ? '(holding node)' : '—'), n: 0, open: 0, ce: 0, ca: 0, sd: 0 }; r.n++; if (!T_FINAL.includes(tSt(t))) r.open++; r.ce += t.cost ? +t.costEst || 0 : 0; r.ca += +t.costAct || 0; r.sd += t.sch ? +t.schD || 0 : 0; });
    const hold = all.filter(t => t.urgent && !t.wbs && !T_FINAL.includes(tSt(t)));
    const props = all.filter(t => t.prop);
    const rw = all.filter(t => t.rework);
    body = card('Late-stage task register — by WBS node', table([{ t: 'Project', f: r => e(pname(r.pid)) }, { t: 'WBS node', f: r => { const x = S.wbs[r.pid] && S.wbs[r.pid].els.find(y => y.c === r.c); return `${code(r.c)} ${x ? e(x.n) : ''}${x && x.added ? ' ' + pill('Added later', 'warn') : ''}`; } }, { t: 'Tasks', num: 1, k: 'n' }, { t: 'Open', num: 1, k: 'open' }, { t: 'Cost impact (est.)', num: 1, f: r => r.ce ? inr(r.ce) : '—' }, { t: 'Cost (actual)', num: 1, f: r => r.ca ? inr(r.ca) : '—' }, { t: 'Schedule (days)', num: 1, f: r => r.sd || '—' }], Object.values(byNode)), `<span class="sm muted">tasks raised after the WBS baseline (${W.length} project${W.length === 1 ? '' : 's'})</span>`, true) +
      card('Holding node — urgent tasks to map', hold.length ? table([{ t: 'Task', f: t => `${code(t.id)} <b>${e(t.t)}</b>` }, { t: 'Project', f: t => e(pname(t.pid)) }, { t: 'Raised', f: t => fdt(t.urgAt || t.at) }, { t: 'Time left', f: t => { const h = tCfg().sla.map - tHrs(t.urgAt || t.at); return h > 0 ? pill(Math.floor(h) + ' h left', h < 12 ? 'warn' : 'info') : pill('Overdue ' + Math.floor(-h) + ' h', 'bad'); } }, { t: '', f: t => ['Project Planning Head', 'PM – Civil', 'MD'].includes(S.role) ? `<button class="btn sm" data-act="tMap" data-id="${e(t.id)}">Map to node</button>` : '' }], hold) : '<div class="empty">No task waiting to be mapped.</div>', '', true) +
      card('WBS change log — proposed and new nodes from tasks', props.length ? table([{ t: 'Node', f: t => `${code(t.prop.code)} ${e(t.prop.n)}` }, { t: 'Change type', f: t => e(t.prop.type) }, { t: 'Origin task', f: t => `<a href="#" data-act="viewTask" data-id="${e(t.id)}">${e(t.id)}</a>` }, { t: 'Status', f: t => pill(t.prop.status === 'Live' ? 'Live – post-baseline' : t.prop.status, t.prop.status === 'Live' ? 'good' : t.prop.status === 'Discarded' ? '' : 'warn') }, { t: 'Approved by', f: t => t.prop.apBy ? e(t.prop.apBy) + ' · ' + fdt(t.prop.apAt) : '—' }], props) : '<div class="empty">No node proposed from a task yet.</div>', '', true) +
      card('Rework — tasks reopened by the verifier', rw.length ? table([{ t: 'Task', f: t => `${code(t.id)} ${e(t.t)}` }, { t: 'Category', f: t => e(t.cat || 'General / admin') }, { t: 'Assignee', f: t => e(tWhoTxt(t.pid, t.who)) }, { t: 'Reopened', num: 1, f: t => `<b style="color:${t.rework >= tCfg().rework ? 'var(--bad)' : 'inherit'}">${t.rework}</b>` }], rw.sort((a, b) => b.rework - a.rework)) : '<div class="empty">No rework so far.</div>', '', true);
  return body;
}
/* ---------- notifications (SOP 6.4) ---------- */
NTF_HOOKS.push(out => { const me = meK(); const lim = addDays(TODAY, -14);
  const push = (t, k, txt, at) => out.push({ key: 'TSK|' + t.id + '|' + k, at: at || t.at, mine: 0, a: { id: t.id, pseudo: 1, kind: 'task', pid: t.pid, status: 'Pending', t: txt, from: t.by, at: at || t.at, ntfAct: `<button type="button" class="btn sm" data-act="viewTask" data-id="${e(t.id)}">Open task</button>` } });
  const lastAt = (t, re) => { const l = (t.log || []).slice().reverse().find(x => re.test(x.what)); return l ? l.at : null; };
  (S.tasks || []).filter(t => entOk(P(t.pid))).forEach(t => { const st = tSt(t); const watch = (t.watch || []).includes(me); const asr = tByK(t) === me;
    if (st === 'Assigned' && t.st && t.who === me && !t.decl) push(t, 'A|' + t.who + '|' + (t.rework || 0), `Task assigned to you: ${t.id} ${t.t}`, lastAt(t, /→ Assigned|created/) || t.at);
    if (t.decl && asr) push(t, 'D|' + t.decl.at, `${t.id} declined by ${t.decl.by} — reassign or cancel`, t.decl.at);
    if (t.reReq && asr) push(t, 'Q|' + t.reReq.at, `${t.id}: reassignment asked by ${t.reReq.by}`, t.reReq.at);
    if (t.extReq && !t.extReq.dec && asr) push(t, 'E|' + t.extReq.at, `${t.id}: more time asked — ${fds(t.extReq.due)}`, t.extReq.at);
    if (st === 'On Hold' && t.hold && (asr || watch)) push(t, 'H|' + t.hold.at, `${t.id} on hold: ${t.hold.why} · resume ${fds(t.hold.resume)}`, t.hold.at);
    if (st === 'Pending Verification' && t.comp && (tVer(t) === me || asr) && t.who !== me) push(t, 'V|' + t.comp.at, `${t.id} marked complete — ${tVer(t) === me ? 'verify it' : 'with ' + tLabel(tVer(t))}`, t.comp.at);
    if (st === 'Reopened' && (t.who === me || asr)) push(t, 'O|' + (t.rework || 0), `${t.id} reopened (rework ${t.rework || 0})`, lastAt(t, /→ Reopened/));
    if (st === 'Closed' && t.done && t.done.slice(0, 10) >= lim && t.vBy && (asr || t.who === me || watch) && t.vBy !== stWho()) push(t, 'X', `${t.id} verified and closed`, t.done);
    if (t.editAt && t.editAt.slice(0, 10) >= lim && t.who === me && !asr && !T_FINAL.includes(st)) push(t, 'U|' + t.editAt, `${t.id} changed by ${t.editBy} — see the task log`, t.editAt);
    if (['Rejected'].includes(st) && watch && t.done && t.done.slice(0, 10) >= lim) push(t, 'R', `${t.id} rejected`, t.done); });
});
/* ---------- SLA reminders and escalation (SOP section 5) ---------- */
ALERT_HOOKS.push(add => { const c = tCfg();
  (S.tasks || []).filter(t => entOk(P(t.pid)) && !T_FINAL.includes(tSt(t))).forEach(t => { const st = tSt(t); const nm = `${t.id} ${t.t.slice(0, 60)}`;
    if (t.urgent && !t.wbs) { const h = tHrs(t.urgAt || t.at); if (h > c.sla.map) add('high', t.pid, `${nm}: not mapped to the WBS ${Math.floor(h)} h after raising`, `Urgent task in the holding node — map within ${c.sla.map} h`, 'PM – Civil', 'TASK'); else if (h > c.sla.map / 2) add('medium', t.pid, `${nm}: map it to the WBS (${Math.floor(c.sla.map - h)} h left)`, 'Holding node reminder', 'Project Planning Head', 'TASK'); }
    if (st === 'Pending Approval') { const a = tAp(t); const h = tHrs(a ? a.at : t.subAt); if (h > c.sla.ap) add(h > 2 * c.sla.ap ? 'high' : 'medium', t.pid, `${nm}: waiting for approval ${Math.floor(h)} h (${a ? approvalRole(a) : ''})`, `Approval within ${c.sla.ap} h; escalates to the MD`, 'MD', 'TASK'); }
    if (st === 'Assigned' && t.st && !t.decl) { const h = tHrs(t.subAt || t.at); if (h > c.sla.acc) add('medium', t.pid, `${nm}: not accepted by ${tWhoTxt(t.pid, t.who)} in ${Math.floor(h)} h`, `Acceptance within ${c.sla.acc} h → assigner`, tLabel(tByK(t)), 'TASK'); }
    if (!['Draft', 'Pending Approval', 'Returned', 'Pending Verification'].includes(st) && t.due < TODAY && diff(t.due, TODAY) > 3) add('high', t.pid, `${nm}: ${diff(t.due, TODAY)} days past due (${tWhoTxt(t.pid, t.who)})`, 'Past due more than 3 days → PM', 'PM – Civil', 'TASK');
    if (st === 'On Hold' && t.hold && t.hold.resume < TODAY) add('medium', t.pid, `${nm}: on hold past the resume date ${fds(t.hold.resume)}`, 'On hold past resume date → assigner', tLabel(tByK(t)), 'TASK');
    if (st === 'Pending Verification' && t.comp && tHrs(t.comp.at) > c.sla.ver) add('medium', t.pid, `${nm}: waiting for verification ${Math.floor(tHrs(t.comp.at))} h`, `Verification within ${c.sla.ver} h → PM`, 'PM – Civil', 'TASK');
    if ((t.rework || 0) >= c.rework) add('high', t.pid, `${nm}: reopened ${t.rework} times`, `Rework count ${c.rework} → Project Manager`, 'PM – Civil', 'TASK'); });
});
