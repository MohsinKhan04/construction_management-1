/* ================= masters: users, roles & access, templates, checklists ================= */
const MOD_ALL = () => NAV.flatMap(g => g[2].map(([k]) => k));
const ROLE_DEF = {
  'MD': '*',
  'Project Planning Head': ['dashboard', 'status', 'approvals', 'alerts', 'activity', 'projects', 'precon', 'ratelib', 'wbstemplates', 'wbs', 'tasks', 'raci', 'schedule', 'diary', 'mb', 'labour', 'quality', 'safety', 'changes', 'procurement', 'cost', 'billing', 'handover', 'reports', 'sops', 'documents', 'masters'],
  'Billing Engineer': ['dashboard', 'approvals', 'projects', 'wbs', 'diary', 'mb', 'billing', 'reports', 'documents'],
  'PM – Commercial': ['dashboard', 'status', 'approvals', 'alerts', 'activity', 'projects', 'precon', 'ratelib', 'wbstemplates', 'wbs', 'mb', 'cost', 'billing', 'reports', 'sops', 'documents', 'settings'],
  'PM – Civil': ['dashboard', 'status', 'approvals', 'alerts', 'activity', 'projects', 'wbstemplates', 'wbs', 'tasks', 'raci', 'schedule', 'diary', 'mb', 'billing', 'labour', 'quality', 'safety', 'changes', 'procurement', 'handover', 'reports', 'sops', 'documents'],
  'PMC': ['dashboard', 'status', 'approvals', 'alerts', 'projects', 'wbs', 'schedule', 'diary', 'mb', 'quality', 'safety', 'changes', 'reports', 'sops', 'documents'],
  'Site Engineer': ['dashboard', 'approvals', 'projects', 'wbs', 'tasks', 'diary', 'mb', 'labour', 'quality', 'safety', 'changes', 'procurement', 'sops'],
  'Quality Engineer': ['dashboard', 'approvals', 'projects', 'wbs', 'tasks', 'diary', 'quality', 'reports', 'sops', 'documents'],
  'Safety Officer': ['dashboard', 'approvals', 'projects', 'tasks', 'diary', 'safety', 'reports', 'sops'],
  'Accounts': ['dashboard', 'approvals', 'projects', 'procurement', 'cost', 'billing', 'reports', 'documents'],
};
const ACC_V4 = { 'Project Planning Head': ['equipment', 'sales', 'ledger', 'builder', 'files'], 'PM – Commercial': ['procurement', 'sales', 'ledger', 'builder', 'files'], 'PM – Civil': ['equipment', 'builder', 'files'], 'PMC': ['equipment', 'builder', 'files'], 'Site Engineer': ['equipment', 'files'], 'Quality Engineer': ['files'], 'Billing Engineer': ['builder', 'files'], 'Accounts': ['ledger', 'sales', 'equipment', 'builder', 'files'] };
Object.entries(ACC_V4).forEach(([r, ks]) => { if (Array.isArray(ROLE_DEF[r])) ks.forEach(k => { if (!ROLE_DEF[r].includes(k)) ROLE_DEF[r].push(k); }); });
ROLE_DEF['Sales / CRM'] = ['dashboard', 'approvals', 'projects', 'sales', 'reports', 'builder', 'sops', 'documents', 'files'];
/* Dec 2026: the single 'Sales / CRM' sign-in role is split into Sales Manager (whole team, approves CRM items) and Sales Executive (own leads). 'Sales / CRM' stays only as the old key, read for access lists and pending approvals made before the split. */
const SALES_ROLES = ['Sales Manager', 'Sales Executive'];
SALES_ROLES.forEach(r => { ROLE_DEF[r] = ROLE_DEF['Sales / CRM'].slice(); });
function seedAdmin() {
  if (!S.roleAcc) { S.roleAcc = {}; ROLES.forEach(r => { S.roleAcc[r] = ROLE_DEF[r] === '*' ? MOD_ALL() : (ROLE_DEF[r] || ['dashboard']).slice(); }); }
  if (!S.accV2) { const a = S.roleAcc['PM – Commercial']; if (a && !a.includes('wbstemplates')) a.push('wbstemplates'); S.accV2 = 1; }
  if (!S.accV3) { ['Project Planning Head', 'PM – Commercial', 'PM – Civil', 'PMC', 'Site Engineer'].forEach(r => { const x = S.roleAcc[r]; if (x && !x.includes('mb')) x.push('mb'); }); { const x = S.roleAcc['PM – Civil']; if (x && !x.includes('billing')) x.push('billing'); } if (!S.roleAcc['Billing Engineer']) S.roleAcc['Billing Engineer'] = ROLE_DEF['Billing Engineer'].slice(); S.accV3 = 1; }
  if (S.users && !S.users.some(u => u.role === 'Billing Engineer')) S.users.push({ id: 'U' + (S.users.reduce((m, x) => Math.max(m, +x.id.slice(1)), 0) + 1), name: PEOPLE['Billing Engineer'], email: 'r.kale@matriglobe.in', phone: '+91 9822 307 415', role: 'Billing Engineer', ents: ['EPC'], scope: 'all', locs: [], pids: [], mods: null, active: true });
  if (!S.accV4 && S.roleAcc && S.roleAcc['MD']) { Object.entries(ACC_V4).forEach(([r, ks]) => { const x = S.roleAcc[r]; if (x) ks.forEach(k => { if (!x.includes(k)) x.push(k); }); }); ['equipment', 'sales', 'ledger', 'builder', 'files'].forEach(k => { if (!S.roleAcc['MD'].includes(k)) S.roleAcc['MD'].push(k); }); if (!S.roleAcc['Sales / CRM']) S.roleAcc['Sales / CRM'] = ROLE_DEF['Sales / CRM'].slice(); S.accV4 = 1; }
  if (typeof demoCopy === 'function' && demoCopy() && S.roleAcc && !S.accV5) { SALES_ROLES.forEach(r => { if (!S.roleAcc[r]) S.roleAcc[r] = (S.roleAcc['Sales / CRM'] || ROLE_DEF[r]).slice(); }); delete S.roleAcc['Sales / CRM']; (S.users || []).forEach(u => { if (u.role === 'Sales / CRM') { u.role = 'Sales Manager'; if (u.name === 'P. Sonkusare') { u.name = PEOPLE['Sales Manager']; u.email = 'yogesh.chaudhari@vardanbuildcon.in'; } } }); if (S.role === 'Sales / CRM') S.role = 'Sales Manager'; S.accV5 = 1; }
  if (S.users && typeof demoCopy === 'function' && demoCopy()) [['Sales Manager', 'yogesh.chaudhari', '+91 9890 772 104'], ['Sales Executive', 'sandesh.kamble', '+91 9890 772 118']].forEach(([r, m, ph]) => { if (!S.users.some(u => u.role === r)) S.users.push({ id: 'U' + (S.users.reduce((mx, x) => Math.max(mx, +x.id.slice(1)), 0) + 1), name: PEOPLE[r], email: m + '@vardanbuildcon.in', phone: ph, role: r, ents: ['INH'], scope: 'all', locs: [], pids: [], mods: null, active: true }); });
  if (!S.users) {
    const dom = { EPC: 'matriglobe.in', INH: 'vardanbuildcon.in' };
    const mail = n => n.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '') + '@' + dom.EPC;
    S.users = ROLES.map((r, i) => ({ id: 'U' + (i + 1), name: PEOPLE[r], email: mail(PEOPLE[r]), phone: '+91 98' + String(22000000 + i * 137531).slice(0, 8), role: r, ents: ['EPC', 'INH'], scope: 'all', locs: [], pids: [], mods: null, active: true }));
    S.users.filter(u => SALES_ROLES.includes(u.role)).forEach(u => { u.ents = ['INH']; u.email = u.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@vardanbuildcon.in'; });
    const se = S.users.find(u => u.role === 'Site Engineer'); se.scope = 'proj'; se.pids = ['P1', 'P4']; se.ents = ['EPC'];
    S.users.push({ id: 'U' + (S.users.length + 1), name: 'D. Meshram', email: 'd.meshram@matriglobe.in', phone: '+91 9822 114 506', role: 'Site Engineer', ents: ['EPC'], scope: 'loc', locs: ['MIDC Butibori'], pids: [], mods: null, active: true });
    S.users.push({ id: 'U' + (S.users.length + 1), name: 'S. Rao', email: 's.rao@vardanbuildcon.in', phone: '+91 9890 551 220', role: 'Site Engineer', ents: ['INH'], scope: 'all', locs: [], pids: [], mods: null, active: true });
    S.users.push({ id: 'U' + (S.users.length + 1), name: 'T. Gawande', email: 't.gawande@matriglobe.in', phone: '+91 9764 002 318', role: 'Accounts', ents: ['EPC', 'INH'], scope: 'all', locs: [], pids: [], mods: ['dashboard', 'approvals', 'billing', 'reports'], active: true });
  }
  if (!S.clMaster) S.clMaster = [
    { id: 'CL-01', name: 'Pre-pour inspection – RCC', cat: 'Quality', doc: 'D-25/26', phase: 'Superstructure', items: ['Shuttering line, level & plumb checked', 'Shuttering joints sealed, props & bracing adequate', 'Reinforcement as per BBS – dia, spacing, laps', 'Cover blocks of correct size placed', 'Embedded conduits / sleeves fixed', 'Construction joints prepared', 'Vibrators & standby available', 'RMC delivery challan / mix design approved', 'Slump & cube moulds ready', 'Curing arrangement planned'] },
    { id: 'CL-02', name: 'Excavation & foundation', cat: 'Quality', doc: 'D-25', phase: 'Substructure', items: ['Centre line & levels checked against drawing', 'Founding strata approved by consultant', 'Dewatering arranged', 'PCC thickness & level checked', 'Anti-termite treatment done'] },
    { id: 'CL-03', name: 'Block masonry', cat: 'Quality', doc: 'D-25', phase: 'Masonry & plaster', items: ['Blocks soaked / AAC dry as specified', 'Line, level & plumb', 'Joint thickness ≤ 10 mm', 'Lintel / sill bands provided', 'Curing 7 days'] },
    { id: 'CL-04', name: 'Internal plaster', cat: 'Quality', doc: 'D-25', phase: 'Masonry & plaster', items: ['Surface hacked & cleaned', 'Chicken mesh at RCC–masonry joints', 'Thickness & line as specified', 'Corners & edges true', 'Curing done'] },
    { id: 'CL-05', name: 'Waterproofing – terrace / toilets', cat: 'Quality', doc: 'D-25', phase: 'Finishes', items: ['Surface prepared & cracks treated', 'Primer & membrane as per spec', 'Coving at junctions', '48-hour ponding test passed', 'Protection screed laid'] },
    { id: 'CL-06', name: 'Electrical conduiting before slab', cat: 'Quality', doc: 'D-25', phase: 'Services', items: ['Conduit size & route as per drawing', 'Junction boxes fixed & sealed', 'Fish wire inserted', 'MEP sign-off before pour'] },
    { id: 'CL-07', name: 'Scaffolding inspection', cat: 'Safety', doc: 'S-04', phase: 'All', items: ['Base plates & sole boards', 'Ledgers, transoms & bracing complete', 'Toe boards & guard rails', 'Access ladder secured', 'Green tag displayed'] },
    { id: 'CL-08', name: 'Work at height permit', cat: 'Safety', doc: 'S-05', phase: 'All', items: ['Full-body harness with double lanyard', 'Anchor point identified', 'Safety net / barricading', 'Supervisor present', 'Permit closed at end of shift'] },
    { id: 'CL-09', name: 'Handover snag inspection', cat: 'Handover', doc: 'D-45', phase: 'Handover', items: ['Finishes free of damage', 'Doors & windows operate', 'All fixtures working', 'Testing certificates attached', 'As-built drawings handed over'] },
  ];
  if (!S.uid) { const u = S.users.find(x => x.role === S.role) || S.users[0]; S.uid = u.id; }
}
const curUser = () => (S.users || []).find(u => u.id === S.uid);
function modsOf(u) { if (!u) return MOD_ALL(); if (u.role === 'MD') return MOD_ALL(); return u.mods || (S.roleAcc && (S.roleAcc[u.role] || (SALES_ROLES.includes(u.role) && S.roleAcc['Sales / CRM']))) || (SALES_ROLES.includes(u.role) ? ROLE_DEF[u.role].slice() : MOD_ALL()); }
function canSee(k) { if (!S.users) return true; return modsOf(curUser()).includes(k); }
function scopeOk(p) {
  if (!p || !p.id || !S.users || !S.uid) return true; const u = curUser(); if (!u || u.scope === 'all') return true;
  return u.scope === 'loc' ? (u.locs || []).includes(p.loc) : (u.pids || []).includes(p.id);
}
function syncUser() {
  seedAdmin(); let u = curUser();
  const ok = x => x && x.active && x.role === S.role && (x.ents || []).includes(S.ent);
  if (!ok(u)) { const v = S.users.find(ok) || S.users.find(x => x.active && x.role === S.role) || u; if (v) { S.uid = v.id; u = v; } }
  if (u) { S.role = u.role; PEOPLE[u.role] = u.name; }
}
function userOpts() { return S.users.filter(u => u.active && (u.ents || []).includes(S.ent)).map(u => `<option value="${u.id}" ${u.id === S.uid ? 'selected' : ''}>${e(u.name)} · ${e(u.role)}</option>`).join(''); }
function scopeText(u) { return u.scope === 'all' ? 'All projects' : u.scope === 'loc' ? 'Location: ' + (u.locs || []).join(', ') : 'Projects: ' + (u.pids || []).map(id => (P(id) || {}).code || id).join(', '); }
function noAccess(k) { const rs = ROLES.filter(r => r === 'MD' || (S.roleAcc[r] || []).includes(k)); return head(TITLES[k] || 'No access', '') + card('No access to this module', `<div class="stack" style="padding:6px 0">${rule(`<b>${e(curUser().name)} (${e(S.role)})</b> is not allowed to open <b>${e(TITLES[k] || k)}</b>. Access is set by the administrator in Setup › People & access.`)}<p class="sm">Roles with access: ${rs.map(e).join(', ')}.</p></div>`); }

document.addEventListener('change', ev => {
  const t = ev.target; if (!t.dataset) return;
  if (t.dataset.user) { S.uid = t.value; const u = curUser(); S.role = u.role; PEOPLE[u.role] = u.name; toast('Signed in as ' + u.name + ' (' + u.role + ')'); rerender(); }
  else if (t.dataset.racc) { const [r, k] = t.dataset.racc.split('|'); const a = S.roleAcc[r] = S.roleAcc[r] || []; const i = a.indexOf(k); if (t.checked && i < 0) a.push(k); if (!t.checked && i >= 0) a.splice(i, 1); log(`Access: ${r} ${t.checked ? 'can now see' : 'can no longer see'} ${TITLES[k] || k}`, null, 'Access'); save(); later(); }
});

/* ---------- masters page ---------- */
const MTABS = [['users', 'Users'], ['roles', 'Roles & access'], ['templates', 'Templates'], ['checklists', 'Checklists']];
V.masters = () => {
  seedAdmin(); const tab = S.mTab || 'users';
  return head('Users & setup', 'Users and their access, role permissions, templates and checklists — maintained by the administrator.', tab === 'users' ? '<button class="btn pri" data-act="userEdit">+ Add user</button>' : tab === 'checklists' ? '<button class="btn pri" data-act="clEdit">+ New checklist</button>' : '') +
    `<div class="tabs">${MTABS.map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-act="mTab" data-v="${k}">${t}</button>`).join('')}</div>` + (tab === 'users' ? mUsers() : tab === 'roles' ? mRoles() : tab === 'templates' ? mTemplates() : mChecklists());
};
function mUsers() {
  const us = S.users;
  return `<div class="kpis">${kpi('Users', us.filter(u => u.active).length, us.filter(u => !u.active).length + ' inactive')}${kpi('Roles in use', new Set(us.map(u => u.role)).size, 'of ' + ROLES.length)}${kpi('Restricted users', us.filter(u => u.scope !== 'all').length, 'by location / project')}${kpi('Custom module access', us.filter(u => u.mods).length, 'override the role default')}</div>` +
    (() => { const C = [
      { t: 'User', f: u => `<b>${e(u.name)}</b>${u.id === S.uid ? ' <span class="pill info">you</span>' : ''}<div class="sm muted">${e(u.email)} · ${e(u.phone || '')}</div>` },
      { t: 'Role', f: u => `<span class="sm"><b>${e(u.role)}</b></span>` },
      { t: 'Accounts', f: u => (u.ents || []).map(x => `<span class="pill">${ACCT[x].m}</span>`).join(' ') },
      { t: 'Projects / locations', f: u => `<span class="sm">${e(scopeText(u))}</span>` },
      { t: 'Modules', f: u => `<span class="sm">${modsOf(u).length} of ${MOD_ALL().length}</span><div class="sm muted">${u.role === 'MD' ? 'full access' : u.mods ? 'custom' : 'role default'}</div>` },
      { t: 'Status', f: u => u.active ? pill('Active', 'good') : pill('Inactive') },
      { t: '', f: u => `<div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn sm" data-act="userEdit" data-id="${u.id}">Edit</button>${u.active && u.id !== S.uid && (u.ents || []).includes(S.ent) ? `<button class="btn sm" data-act="userAs" data-id="${u.id}">Sign in as</button>` : ''}</div>` },
    ]; const act = us.filter(u => u.active), ina = us.filter(u => !u.active);
      /* usability review: inactive users are listed on their own, below the active ones */
      return card('Users', table(C, act), '<span class="sm muted">Sign in as a user to see the app exactly as they will: only their modules and their projects.</span>', true) + (ina.length ? card(`Inactive users (${ina.length})`, table(C, ina), '<span class="sm muted">They cannot sign in. Edit a user to make them active again.</span>', true) : ''); })();
}
function modChecks(sel, prefix) {
  return NAV.map(([g, col, items]) => `<fieldset class="modset"><legend style="color:${col}">${g}</legend>${items.filter(([k]) => k !== 'setup' && k !== 'glossary').map(([k, t]) => `<label><input type="checkbox" name="${prefix}${k}" ${sel.includes(k) ? 'checked' : ''}> ${e(t)}</label>`).join('')}</fieldset>`).join('');
}
function mRoles() {
  const mods = NAV.flatMap(([g, col, items]) => items.filter(([k]) => k !== 'setup' && k !== 'glossary').map(([k, t]) => ({ g, col, k, t })));  /* Setup opens for whoever has one of its parts */
  return rule('Tick the modules each role can see. Users get their role’s modules unless a custom set is given on the user. MD always has full access. Project visibility is set per user (all projects, by location or by project).') +
    card('Role access matrix', `<div class="tbl"><table class="racc"><thead><tr><th>Module</th>${ROLES.map(r => `<th><span>${e(r)}</span><div class="sm muted">${S.users.filter(u => u.role === r && u.active).length} user(s)</div></th>`).join('')}</tr></thead><tbody>${mods.map((m, i) => `${i === 0 || mods[i - 1].g !== m.g ? `<tr class="grp"><td colspan="${ROLES.length + 1}" style="color:${m.col}"><span class="grpl">${e(m.g)}</span></td></tr>` : ''}<tr><td>${e(m.t)}</td>${ROLES.map(r => `<td><input type="checkbox" aria-label="${e(r)} – ${e(m.t)}" data-racc="${e(r)}|${m.k}" ${r === 'MD' || (S.roleAcc[r] || []).includes(m.k) ? 'checked' : ''} ${r === 'MD' ? 'disabled' : ''}></td>`).join('')}</tr>`).join('')}</tbody></table></div>`, '', true);
}
function mTemplates() {
  return `<div class="grid g2">${card('WBS templates', table([
    { t: 'Template', f: t => `<b>${e(t.name)}</b><div class="sm muted">${t.id} ${t.ver} · ${e(t.type)}</div>` },
    { t: 'Elements', num: 1, f: t => t.els.filter(x => x[2]).length },
    { t: 'Standard duration', num: 1, f: t => (tplTiming(t).days) + ' d' },
    { t: 'Used on', num: 1, f: t => Object.values(S.wbs).filter(w => w.tid === t.id).length + ' projects' },
    { t: '', f: t => `<a class="btn sm" href="#wbstemplates" data-tpl="${t.id}">Open</a>` },
  ], S.wbsT), '<a class="btn sm pri" href="#wbstemplates">Manage WBS templates →</a>', true)}
  ${card('Other templates', `<div class="stack">${[['Rate analysis library', S.rateLib ? S.rateLib.length : (typeof RATE_LIB !== 'undefined' ? RATE_LIB.length : 0), 'standard analyses (material, labour, lift, staging, PF/ESIC, wastage)', '#ratelib'], ['Quotation format', 1, 'designed layout with logo, terms and additional fields', '#settings'], ['Checklists', S.clMaster.length, 'quality, safety and handover checklists', null]].map(([n, c, d, h]) => `<div class="spread"><div><b>${n}</b><div class="sm muted">${c} · ${d}</div></div>${h ? `<a class="btn sm" href="${h}">Open</a>` : '<button class="btn sm" data-act="mTab" data-v="checklists">Open</button>'}</div>`).join('')}</div>`)}</div>`;
}
function mChecklists() {
  return card('Checklist templates', table([
    { t: 'ID', f: c => `<span class="code">${c.id}</span>` }, { t: 'Checklist', f: c => `<b>${e(c.name)}</b><div class="sm muted">${e(c.doc || '')}</div>` },
    { t: 'Category', f: c => pill(c.cat, c.cat === 'Safety' ? 'warn' : c.cat === 'Quality' ? 'info' : '') }, { t: 'Applies to', f: c => `<span class="sm">${e(c.phase)}</span>` },
    { t: 'Check points', f: c => `<span class="sm">${c.items.length} — ${e(c.items.slice(0, 2).join('; '))}${c.items.length > 2 ? '…' : ''}</span>` },
    { t: 'Used', num: 1, f: c => S.checklists.filter(x => x.tpl === c.id).length },
    { t: '', f: c => `<div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn sm" data-act="clEdit" data-id="${c.id}">Edit</button><button class="x" data-act="clDel" data-id="${c.id}" aria-label="Delete ${e(c.name)}">×</button></div>` },
  ], S.clMaster), '<span class="sm muted">Site teams pick these on the Quality and Safety pages (“+ Inspection checklist”).</span>', true);
}

const ACT12 = {
  mTab: d => { S.mTab = d.v; rerender(); },
  userAs: d => { const u = S.users.find(x => x.id === d.id); S.uid = u.id; S.role = u.role; PEOPLE[u.role] = u.name; toast('Signed in as ' + u.name + ' (' + u.role + ')'); location.hash = canSee('dashboard') ? 'dashboard' : modsOf(u)[0]; rerender(); },
  userEdit: d => {
    const u = d.id ? S.users.find(x => x.id === d.id) : { name: '', email: '', phone: '', role: 'Site Engineer', ents: [S.ent], scope: 'all', locs: [], pids: [], mods: null, active: true };
    const locs = [...new Set(S.projects.map(p => p.loc))].sort(); const sel = modsOf(u);
    modal(d.id ? 'Edit user · ' + e(u.name) : 'Add user', fields([{ k: 'name', l: 'Name', v: u.name, req: 1 }, { k: 'email', l: 'Email', v: u.email, type: 'email', req: 1 }, { k: 'phone', l: 'Mobile', v: u.phone }, { k: 'role', l: 'Role', type: 'select', o: ROLES, v: u.role }, { k: 'scope', l: 'Projects visible', type: 'select', o: [['all', 'All projects'], ['loc', 'Only selected locations'], ['proj', 'Only selected projects']], v: u.scope }, { k: 'active', l: 'Status', type: 'select', o: [['1', 'Active'], ['0', 'Inactive']], v: u.active ? '1' : '0' }]) +
      `<div class="stack" style="margin-top:12px"><fieldset class="modset"><legend>Company accounts</legend>${Object.entries(ACCT).map(([k, a]) => `<label><input type="checkbox" name="ent_${k}" ${(u.ents || []).includes(k) ? 'checked' : ''}> ${e(a.n)}</label>`).join('')}</fieldset>
      <fieldset class="modset"><legend>Locations (when “selected locations”)</legend>${locs.map((l, i) => `<label><input type="checkbox" name="loc_${i}" ${(u.locs || []).includes(l) ? 'checked' : ''}> ${e(l)}</label>`).join('')}</fieldset>
      <fieldset class="modset"><legend>Projects (when “selected projects”)</legend>${S.projects.map(p => `<label><input type="checkbox" name="p_${p.id}" ${(u.pids || []).includes(p.id) ? 'checked' : ''}> ${e(p.code)} · ${e(p.short)}</label>`).join('')}</fieldset>
      <div class="f"><label for="f-mmode">Modules</label><select id="f-mmode" name="mmode"><option value="role" ${!u.mods ? 'selected' : ''}>Use the role's modules (Roles & access)</option><option value="custom" ${u.mods ? 'selected' : ''}>Custom set — tick below</option></select></div>${modChecks(sel, 'm_')}</div>`,
      f => {
        if (!f.name || !f.email) { toast('Name and email are required'); return false; }
        const ents = Object.keys(ACCT).filter(k => f['ent_' + k]); if (!ents.length) { toast('Give access to at least one company account'); return false; }
        const nu = Object.assign(u, { name: f.name, email: f.email, phone: f.phone, role: f.role, scope: f.scope, active: f.active === '1', ents, locs: locs.filter((l, i) => f['loc_' + i]), pids: S.projects.filter(p => f['p_' + p.id]).map(p => p.id), mods: f.mmode === 'custom' ? MOD_ALL().filter(k => f['m_' + k]) : null });
        if (nu.scope === 'loc' && !nu.locs.length) { toast('Pick at least one location'); return false; } if (nu.scope === 'proj' && !nu.pids.length) { toast('Pick at least one project'); return false; }
        if (!d.id) { nu.id = 'U' + (S.users.reduce((m, x) => Math.max(m, +x.id.slice(1)), 0) + 1); S.users.push(nu); }
        log(`User ${d.id ? 'updated' : 'added'}: ${nu.name} (${nu.role}) · ${scopeText(nu)} · ${modsOf(nu).length} modules`, null, 'Access'); toast('User saved');
      }, 'Save user');
    const m = document.querySelector('.modal'); if (m) m.classList.add('wide');
  },
  clEdit: d => {
    const c = d.id ? S.clMaster.find(x => x.id === d.id) : { id: 'CL-' + String(S.clMaster.length + 1).padStart(2, '0'), name: '', cat: 'Quality', doc: 'D-25', phase: 'All', items: [] };
    modal(d.id ? 'Edit checklist · ' + e(c.id) : 'New checklist', fields([{ k: 'name', l: 'Checklist name', v: c.name, req: 1, w: 1 }, { k: 'cat', l: 'Category', type: 'select', o: ['Quality', 'Safety', 'Handover', 'Other'], v: c.cat }, { k: 'doc', l: 'SOP / format ref.', v: c.doc }, { k: 'phase', l: 'Applies to (WBS phase)', type: 'select', o: ['All'].concat(Object.values(PH_NAME)), v: c.phase }, { k: 'items', l: 'Check points (one per line)', type: 'textarea', v: c.items.join('\n'), req: 1, w: 1 }]),
      f => { Object.assign(c, { name: f.name, cat: f.cat, doc: f.doc, phase: f.phase, items: f.items.split('\n').map(x => x.trim()).filter(Boolean) }); if (!d.id) S.clMaster.push(c); toast('Checklist saved'); }, 'Save checklist');
  },
  clDel: d => { const i = S.clMaster.findIndex(x => x.id === d.id); if (i >= 0) { S.clMaster.splice(i, 1); toast('Checklist removed'); rerender(); } },
  clUse: d => {
    const ps = projs().filter(p => p.stage >= 4 && p.stage <= 9); const cat = d.cat || 'Quality'; const list = S.clMaster.filter(c => cat === 'all' || c.cat === cat || c.cat === 'Handover');
    if (!list.length) { toast('No checklist templates — add them in Setup › Project templates › Checklists'); return; }
    const c0 = list[0];
    modal('Inspection checklist from master', fields([{ k: 'tpl', l: 'Checklist', type: 'select', o: list.map(c => [c.id, c.id + ' · ' + c.name]), v: c0.id }, { k: 'pid', l: 'Project', type: 'select', o: ps.map(p => [p.id, p.code + ' · ' + p.short]), v: S.pf !== 'ALL' ? S.pf : (ps[0] || {}).id }, { k: 'loc', l: 'Location / element', req: 1 }, { k: 'drg', l: 'Drawing ref.' }]) +
      `<div class="stack" style="margin-top:10px"><span class="sm muted">Tick the points that are OK (all points of the chosen checklist are listed when you save; unticked points are recorded as not OK).</span>${list.map(c => `<fieldset class="modset" data-cl="${c.id}"><legend>${e(c.id)} · ${e(c.name)}</legend>${c.items.map((it, i) => `<label><input type="checkbox" name="ck_${c.id}_${i}" checked> ${e(it)}</label>`).join('')}</fieldset>`).join('')}</div>`,
      f => { const c = S.clMaster.find(x => x.id === f.tpl); const ok = c.items.filter((x, i) => f[`ck_${c.id}_${i}`]).length; const p = P(f.pid); const id = `IC/${p.code.replace('-', '')}/${String(S.checklists.length + 1).padStart(2, '0')}`;
        S.checklists.unshift({ id, type: `${c.name} (${c.doc})`, pid: p.id, loc: f.loc, drg: f.drg || '—', date: TODAY, items: `${ok}/${c.items.length} OK`, status: ok === c.items.length ? 'Signed' : 'Rework', tpl: c.id, hold: ok === c.items.length ? undefined : c.items.filter((x, i) => !f[`ck_${c.id}_${i}`]).join('; ') });
        log(`Checklist ${id} (${c.name}) at ${f.loc}: ${ok}/${c.items.length} OK`, p.id, 'Quality'); toast(id + ' saved'); }, 'Save checklist');
    const m = document.querySelector('.modal'); if (m) m.classList.add('wide');
    const sel = document.getElementById('f-tpl'); const show = () => document.querySelectorAll('fieldset[data-cl]').forEach(fs => fs.hidden = fs.dataset.cl !== sel.value); if (sel) { sel.addEventListener('change', show); show(); }
  },
};

/* add the master checklist button to Quality and Safety pages */
const _vQualityA = V.quality; V.quality = () => _vQualityA().replace('<button class="btn pri" data-act="newNcr">', '<button class="btn" data-act="clUse" data-cat="Quality">+ Inspection checklist</button><button class="btn pri" data-act="newNcr">');
const _vSafetyA = V.safety; V.safety = () => { const s = _vSafetyA(); const i = s.indexOf('<div class="acts">'); return i > 0 ? s.slice(0, i + 18) + '<button class="btn" data-act="clUse" data-cat="Safety">+ Safety checklist</button>' + s.slice(i + 18) : s; };

/* Sales & CRM lives in the Vardan account: explain instead of 'no access' when opened from Matri Globe */
noAccess = (orig => k => k === 'sales' && S.ent !== 'INH' ? head('Sales & CRM', '') + card('Sales & CRM is in the Vardan Buildcon account', `<div class="stack" style="padding:6px 0">${rule('Bookings, unit inventory and customer demand letters are kept for Vardan\'s own projects. Switch account to Vardan Buildcon to open it.')}<div><button class="btn pri" data-act="pickAcct" data-v="INH" data-to="#sales">Switch to Vardan Buildcon</button></div></div>`) : orig(k))(noAccess);
