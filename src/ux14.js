/* ================= Construction screens — UI/UX pass, phase 1: one Setup page, and My preferences
   (owner: "Yes, do all the phases", 14 Dec 2026; review "Construction modules UX review").
   Setup (#setup, menu Admin) gathers what the company sets once and changes rarely, in the order a new company fills it in:
   Company & documents · People & access · Approval rules · Project templates · Rates · Sites & attendance ·
   Vendors & equipment · Notifications · Data & backup.
   - Each section reuses the screen that held the setting before (same inputs, same handlers, same records), so nothing is
     stored differently. Who may change a setting does not change: approval limits and purchase rules only the MD, users and
     roles the administrator, and so on; each section says who changes it and is read-only for everyone else.
   - Who can open Setup: the MD, the administrator (Users & setup) and anyone who could change a setting that moved here
     (Settings, WBS templates, RACI, Sites & radius). Each person sees only the sections they could see before, plus
     Approval rules and Notifications to read ("everyone can read the limits that apply to them").
   - The rail marks each section ✓ (set) or ! (still at starting values, or a gap such as a site without a GPS location),
     and "Find a setting" searches every setting by its plain name. Vendors, equipment and rates stay daily lists in
     Procurement, Equipment and the Rate library; Setup links to them.
   - #settings and #masters open the matching section of Setup; Attendance → Sites & radius moved here too.
   - Personal choices (look, light or dark, colour scheme, language, phone notifications, password, tour) are in
     "My preferences" under your name, top right (on phones in the side menu).
   Screen-only keys: S.cfgTab, S.cfgSubTab, S.cfgQ. Loaded after ux13.js, before lang.js. */

const CFG_SECS = [
  ['company', 'Company & documents', 'Logo, address, quotation layout, codes on reports'],
  ['people', 'People & access', 'Users, roles and what each role can open'],
  ['rules', 'Approval rules', 'Who approves what, from which amount'],
  ['templates', 'Project templates', 'WBS, RACI, checklists, task types'],
  ['rates', 'Rates', 'Defaults for rate analyses, basic rates, standard analyses'],
  ['sites', 'Sites & attendance', 'Site locations and the GPS radius for punch-in'],
  ['vendors', 'Vendors & equipment', 'Approved vendors and the equipment register'],
  ['notify', 'Notifications', 'Alerts, time limits and phone notifications'],
  ['data', 'Data & backup', 'Export, full backup and server logs'],
];
const cfgAdm = () => S.role === 'MD' || canSee('masters');
const cfgTeam = () => typeof TEAM_ROLES !== 'undefined' && TEAM_ROLES.includes(S.role);
const CFG_SEE = {
  company: () => cfgAdm() || canSee('settings'), people: () => cfgAdm(), rules: () => true, templates: () => true,
  rates: () => cfgAdm() || canSee('ratelib'), sites: () => cfgAdm() || cfgTeam(), vendors: () => cfgAdm() || canSee('procurement') || canSee('equipment'),
  notify: () => true, data: () => cfgAdm() || canSee('settings'),
};
const CFG_SUBS = {
  people: [['users', 'Users', () => true], ['roles', 'Roles & access', () => true]],
  templates: [['wbs', 'WBS templates', () => cfgAdm() || canSee('wbstemplates')], ['raci', 'RACI template', () => cfgAdm() || canSee('raci')], ['cl', 'Checklists', () => true], ['tasks', 'Task types', () => true]],
};
/* Setup can be opened by anyone who can change at least one setting that lives in it */
canSee = (o => k => k === 'setup' ? (!S.users || S.role === 'MD' || ['masters', 'settings', 'wbstemplates', 'raci'].some(x => o(x)) || cfgTeam()) : o(k))(canSee);
/* the menu shows Setup; "Users & setup" and "Settings" stay as module ticks (Roles & access) and old links, not as menu items */
uxNav = (o => () => o().map(([g, c, it]) => [g, c, it.filter(x => x[0] !== 'masters' && x[0] !== 'settings')]))(uxNav);

/* roles that can change something, for the "Changed by" line (MD always) */
const cfgRoles = keys => ['MD'].concat(ROLES.filter(r => r !== 'MD' && ((S.roleAcc && S.roleAcc[r]) || []).some(k => keys.includes(k))));
const cfgList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const cfgWho = (txt, can) => `<p class="sm cfgwho">${txt}${can ? '' : ' <span class="pill">Read only for you</span>'}</p>`;
/* render HTML into a detached element, to pick cards out of an existing screen */
const cfgDom = h => { const d = document.createElement('div'); d.innerHTML = typeof h === 'string' ? h : ''; return d; };
const cfgCardsOf = h => { const o = {}; cfgDom(h).querySelectorAll('section.card').forEach(c => { const t = c.querySelector(':scope > header h3'); if (t) o[t.textContent.trim()] = c.outerHTML; }); return o; };
/* the same screen without its page header; the header's buttons come back separately */
function cfgEmbed(fn, tmp) {
  const old = {}; Object.keys(tmp || {}).forEach(k => { old[k] = S[k]; S[k] = tmp[k]; });
  let h = ''; try { h = fn(); } finally { Object.keys(old).forEach(k => { if (old[k] === undefined) delete S[k]; else S[k] = old[k]; }); }
  const d = cfgDom(h), ph = d.querySelector('.ph'), a = ph && ph.querySelector('.acts'); const acts = a ? a.innerHTML : ''; if (ph) ph.remove();
  return { html: d.innerHTML, acts };
}
/* read-only copy: inputs disabled, buttons that change something removed (links stay) */
function cfgLock(h) { const d = cfgDom(h); d.querySelectorAll('input,select,textarea').forEach(x => { x.setAttribute('disabled', ''); x.removeAttribute('data-bind'); }); d.querySelectorAll('button[data-act],label.btn').forEach(x => x.remove()); return d.innerHTML; }
let CFG_SET = null; /* the Settings screen, drawn once per Setup render */
const cfgSettings = () => CFG_SET || (CFG_SET = cfgCardsOf(V.settings()));

/* ---------- each section: state for the rail, and its page ---------- */
const doaAtStart = () => { const d = S.doa || {}; return !Object.keys(DOA_DEFAULT).some(k => d[k] != null && +d[k] !== +DOA_DEFAULT[k]); };
const cfgEntSites = () => { sitesInit(); return S.sites.filter(s => s.pid ? (P(s.pid) && (entOk(P(s.pid)) || P(s.pid).ent === S.ent)) : s.ent === S.ent); };
function cfgStat(k) {
  try {
    if (k === 'company') { const s = settingsOf(); const miss = [!s.logo && 'logo', !s.gstin && 'GSTIN', !s.address && 'address'].filter(Boolean); return miss.length ? { st: 'todo', t: 'No ' + cfgList(miss) + ' yet' } : { st: 'ok', t: 'Logo, quotation layout, codes' }; }
    if (k === 'people') { const us = (S.users || []).filter(u => u.active && (u.ents || []).includes(S.ent)); const np = us.filter(u => u.pwNone).length; return np ? { st: 'todo', t: `${np} ${np > 1 ? 'people have' : 'person has'} no password yet` } : { st: 'ok', t: `${us.length} users, ${new Set(us.map(u => u.role)).size} roles` }; }
    if (k === 'rules') { const d = S.doa || {}; if (d.okAt) return { st: 'ok', t: 'Confirmed by the MD' }; if (doaAtStart()) return { st: 'todo', t: 'Limits still at starting values' }; const n = Object.keys(DOA_DEFAULT).filter(x => d[x] != null && +d[x] !== +DOA_DEFAULT[x]).length; return { st: 'ok', t: `${n} limit${n > 1 ? 's' : ''} set by the MD` }; }
    if (k === 'templates') { const n = (S.wbsT || []).length, bad = (S.raciT || []).filter(raciCheck).length; return !n ? { st: 'todo', t: 'No WBS template yet' } : bad ? { st: 'todo', t: `${bad} RACI row${bad > 1 ? 's' : ''} to fix` } : { st: 'ok', t: `${n} WBS, ${(S.clMaster || []).length} checklists, ${tCfg().cats.length} task types` }; }
    if (k === 'rates') { rmInit(); const z = S.rateMaster.filter(m => !(+m.rate > 0)).length; return z ? { st: 'todo', t: `${z} basic rate${z > 1 ? 's' : ''} without a rate` } : { st: 'ok', t: `${S.rateMaster.length} basic rates, ${(S.rateLib || []).length} analyses` }; }
    if (k === 'sites') { const L = cfgEntSites(), u = L.filter(s => s.unset || !(+s.r > 0)).length; return u ? { st: 'todo', t: `${u} site${u > 1 ? 's' : ''} without a GPS location` } : { st: 'ok', t: `${L.length} sites with a GPS radius` }; }
    if (k === 'vendors') { if (typeof vendInit === 'function') vendInit(); const n = (S.vendors || []).filter(v => v.status !== 'Inactive').length; return n ? { st: 'ok', t: `${n} vendors, ${(S.equip || []).filter(q => entOk(P(q.pid))).length} machines` } : { st: 'todo', t: 'No vendor yet' }; }
    if (k === 'notify') return { st: 'ok', t: 'Alerts from the SOP rules' };
    if (k === 'data') return { st: 'ok', t: typeof SYNC !== 'undefined' && SYNC.mode === 'server' ? 'Shared database, full backup' : 'This browser only — export often' };
  } catch (x) { console.error('setup', k, x); }
  return { st: '', t: '' };
}
function cfgCompany() {
  const C = cfgSettings(), can = cfgAdm() || canSee('settings');
  return cfgWho(`Changed by ${cfgList(cfgRoles(['settings', 'masters']))}. Printed on quotations, purchase orders and reports of ${e(ACCT[S.ent].n)}.`, can) +
    ['Company & logo', 'Quotation format', 'Additional fields', 'Document code on reports', 'Live preview'].map(t => C[t] || '').join('');
}
/* one action per row, the rest under ⋯ (review). The menu opens over the page at the button, so a scrolling table never cuts it off. */
const u14More = items => items.length ? `<span class="u14more"><button type="button" class="btn sm u14mb" aria-haspopup="menu" aria-expanded="false" aria-label="More actions" title="More actions">⋯</button><span class="u14mm" role="menu" hidden>${items.join('')}</span></span>` : '';
function u14Fold(root, cellSel, keepSel) {
  root.querySelectorAll(cellSel).forEach(c => {
    const bs = [...c.querySelectorAll(':scope > button, :scope > a.btn')]; if (bs.length < 2) return;
    const keep = (keepSel && bs.find(b => b.matches(keepSel))) || bs[0], rest = bs.filter(b => b !== keep);
    rest.forEach(b => { b.classList.remove('btn', 'sm', 'pri', 'dm'); b.setAttribute('role', 'menuitem'); if (b.tagName === 'BUTTON') b.type = 'button'; b.remove(); });
    c.insertAdjacentHTML('beforeend', u14More(rest.map(b => b.outerHTML))); c.style.flexWrap = 'nowrap';
  });
}
/* while open, a menu is moved to the page body and placed at its ⋯ button (fixed), so no table or card can clip or shift it; it goes back when it closes */
function u14MenuClose(except) {
  document.querySelectorAll('.u14mm:not([hidden])').forEach(m => { if (m === except) return; m.hidden = true; const b = m._u14b; if (!b) return; b.setAttribute('aria-expanded', 'false'); if (b.isConnected) b.after(m); else m.remove(); });
}
document.addEventListener('click', ev => {
  const mb = ev.target.closest && ev.target.closest('.u14mb'); const m = mb && (mb._u14m || (mb._u14m = mb.nextElementSibling)); u14MenuClose(m);
  if (!mb || !m) return; ev.preventDefault(); ev.stopPropagation(); if (!m.hidden) { u14MenuClose(); return; }
  m._u14b = mb; m.style.visibility = 'hidden'; m.style.left = '0px'; m.style.top = '0px'; document.body.appendChild(m); m.hidden = false; mb.setAttribute('aria-expanded', 'true');
  const r = mb.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight; let left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)), top = r.bottom + 4; if (top + h > innerHeight - 8 && r.top - h - 4 > 8) top = r.top - h - 4;
  m.style.left = left + 'px'; m.style.top = top + 'px'; m.style.visibility = ''; const f = m.querySelector('button,a'); if (f) f.focus({ preventScroll: true });
}, true);
document.addEventListener('keydown', ev => { if (ev.key !== 'Escape') return; const open = document.querySelector('.u14mm:not([hidden])'); if (!open) return; ev.stopPropagation(); const b = open._u14b; u14MenuClose(); if (b && b.isConnected) b.focus(); }, true);
['scroll', 'resize'].forEach(t => window.addEventListener(t, () => u14MenuClose(), true));
/* People table in the Setup panel: the user ID and password state sit under the name, the company accounts under the role, and Status goes
   (the active and inactive people are already two lists), so a row fits the panel on a laptop without a side scroll */
function u14Slim(d) {
  d.querySelectorAll('table').forEach(t => {
    const hs = [...t.querySelectorAll('thead th')], ix = n => hs.findIndex(h => h.textContent.trim() === n), ui = ix('User'), ii = ix('User ID'), ri = ix('Role'), ai = ix('Accounts'), si = ix('Status');
    if (ui < 0 || ri < 0 || ai < 0) return;
    const gone = [ii, ai, si].filter(i => i >= 0).sort((x, y) => y - x);
    t.querySelectorAll('tbody tr').forEach(tr => { const c = [...tr.children]; if (c.length !== hs.length) return;
      if (ii >= 0) { c[ui].insertAdjacentHTML('beforeend', `<div class="u14uid"><span class="sm muted">User ID</span> ${c[ii].innerHTML}</div>`); const st = c[ui].querySelector('.u14uid .sm.muted:last-child'); if (st && /^no password yet/.test(st.textContent)) { st.classList.remove('muted'); st.classList.add('w9warn'); st.textContent = st.textContent.replace(/^no password yet/, 'no password yet — ⋯ › Issue password'); } }
      const a = c[ai].innerHTML.trim(); if (a) c[ri].insertAdjacentHTML('beforeend', `<div class="u14acc">${a}</div>`); gone.forEach(i => c[i].remove()); });
    gone.forEach(i => hs[i].remove());
  });
}
function cfgPeople(sub) {
  if (sub === 'roles') return cfgWho('Changed by the administrator (MD, or anyone with Users & setup). A tick lets everyone with that role open the module; a user can also have their own set.', true) + mRoles();
  const d = cfgDom(mUsers()); const k = d.querySelector('.kpis'); if (k) k.remove(); u14Fold(d, 'td > .row', '[data-act="userEdit"]'); u14Slim(d);
  return cfgWho('Changed by the administrator. Add each person once, with the company accounts, projects and modules they need.', true) + d.innerHTML;
}
function cfgRules() {
  const md = S.role === 'MD', d = S.doa || {};
  const conf = d.okAt ? rule(`Confirmed by ${e(d.okBy || 'the MD')} on ${fd(d.okAt)}. A later change is recorded in the Activity log.`)
    : md && doaAtStart() ? `<div class="rule u14ok"><span><b>These limits are still the starting values from the SOP.</b> Check each one; when they are right for the company, confirm them.</span><button type="button" class="btn pri u13main" data-act="u14DoaOk">These limits are right</button></div>` : '';
  const sales = S.ent === 'INH' && canSee('sales') ? rule('Sales & CRM approvals (discounts, cost sheets, refunds…) have their own rules in <a href="#sales/setup">Sales & CRM › Setup</a>.') : '';
  return cfgWho('Changed by the MD only. Everyone can read the limits that apply to them.', md) + conf + doaView() + purSetCard() + sales;
}
const RC_TXT = { R: 'Responsible – does the work', A: 'Accountable – approves, one per row', 'A/R': 'Accountable and does it', C: 'Consulted', I: 'Informed' };
/* RACI as letters with one Edit per row (review: "RACI becomes letters plus Edit per row"); ctx 'T' = template, else a project id */
function raciTbl(M, ctx, ed, team) {
  let lastG = ''; const bad = M.filter(raciCheck).length;
  return `<div class="row" style="gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px"><span class="legend">${['R', 'A', 'A/R', 'C', 'I'].map(x => `<span><span class="rc ${x.replace('/', '')}">${x}</span> ${RC_TXT[x]}</span>`).join('')}</span>${pill(bad ? bad + ' rows need fixing' : 'All rows valid: one A, at least one R', bad ? 'bad' : 'good')}</div>` +
    `<div class="tbl"><table class="raci u14raci"><thead><tr><th>Process</th><th>Doc</th>${RACI_ROLES.map(([k, l]) => `<th class="rh" title="${e(l)}"><span>${e(l)}</span>${team && team[k] ? `<small>${e(team[k])}</small>` : ''}</th>`).join('')}<th>Check</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>${M.map((row, i) => { const g = row[0] !== lastG ? `<tr class="grp"><td colspan="${RACI_ROLES.length + (ed ? 4 : 3)}">${e(row[0])}</td></tr>` : ''; lastG = row[0]; const c = raciCheck(row);
      return g + `<tr><td>${e(row[1])}</td><td>${docLink(String(row[2]).slice(0, 4))}</td>${RACI_ROLES.map(([k]) => `<td class="rcell">${row[3][k] ? `<span class="rc ${row[3][k].replace('/', '')}">${row[3][k]}</span>` : '<span class="muted">·</span>'}</td>`).join('')}<td>${c ? pill(c, 'bad') : '<span style="color:var(--good)">✓</span>'}</td>${ed ? `<td><button type="button" class="btn sm" data-act="u14RaciEdit" data-ctx="${e(ctx)}" data-i="${i}">Edit</button></td>` : ''}</tr>`; }).join('')}</tbody></table></div>`;
}
function cfgTasks() {
  const c = tCfg(), ed = S.role === 'MD' || !roleLocked(), MOC = { M: 'Needed', O: 'Optional', '-': '—' };
  return cfgWho('Changed by the MD. Defaults from the Late-Stage Task SOP: what each kind of task needs when it is created, done and checked.', ed) +
    card('Task types', table([{ t: 'Kind of task', f: x => `<b>${e(x.n)}</b>` }, { t: 'When created', f: x => `<span class="sm">${MOC[x.cr] || x.cr}${x.crD ? ' · ' + e(x.crD) : ''}</span>` }, { t: 'When done', f: x => `<span class="sm">${MOC[x.co] || x.co}${x.coD ? ' · ' + e(x.coD) : ''}</span>` }, { t: 'When checked', f: x => `<span class="sm">${MOC[x.ve] || x.ve}${x.veD ? ' · ' + e(x.veD) : ''}</span>` }, { t: 'Approval', f: x => x.ap ? pill('Yes', 'info') : '—' }, { t: 'Checked by QE', f: x => x.qe ? pill('Yes', 'info') : '—' }], c.cats), '', true) +
    card('Time limits', `<dl class="kv"><dt>Second level (MD) from a cost of</dt><dd>${inr(c.thr)}</dd><dt>Reopened more than</dt><dd>${c.rework} times → flagged to the PM</dd><dt>Holding node mapped within</dt><dd>${c.sla.map} h</dd><dt>Approval within</dt><dd>${c.sla.ap} h</dd><dt>Acceptance within</dt><dd>${c.sla.acc} h</dd><dt>Verification within</dt><dd>${c.sla.ver} h</dd></dl>`);
}
function cfgTemplates(sub) {
  if (sub === 'wbs') { const ed = canSee('wbstemplates'), T = S.wbsT || [];
    return { acts: ed ? '<button type="button" class="btn pri u13main" data-act="newTpl">+ New template</button>' : '', html: cfgWho(`Changed by ${cfgList(cfgRoles(['wbstemplates']))}. A template is scaled to each new project; changing it later does not change projects already planned.`, ed) +
      card('WBS templates', table([{ t: 'Template', f: t => `<b>${e(t.name)}</b><div class="sm muted">${e(t.id)} ${e(t.ver || '')} · ${e(t.type || '')}</div>` }, { t: 'Elements', num: 1, f: t => (t.els || []).filter(x => x[2]).length },
        { t: 'Standard duration', num: 1, f: t => { try { return tplTiming(t).days + ' d'; } catch (x) { return '—'; } } }, { t: 'Used on', num: 1, f: t => { const n = Object.entries(S.wbs || {}).filter(([pid, w]) => w.tid === t.id && entOk(P(pid))).length; return n + (n === 1 ? ' project' : ' projects'); } },
        { t: '', f: t => ed ? `<button type="button" class="btn sm" data-act="u14TplOpen" data-id="${e(t.id)}">Open</button>` : '' }], T), ed ? '<span class="sm muted">Open a template to change its elements, weights and standard days, or to assign it to a project.</span>' : '', true) }; }
  if (sub === 'raci') { const ed = cfgAdm() || canSee('raci'); return { acts: '', html: cfgWho(`Changed by ${cfgList(cfgRoles(['raci', 'masters']))}. Copied to a project when its WBS is assigned; each project can then be adjusted on its own.`, ed) + card('Standard RACI', raciTbl(S.raciT || [], 'T', ed), '', false) }; }
  if (sub === 'cl') { const ed = cfgAdm(); const h = mChecklists(); return { acts: ed ? '<button type="button" class="btn pri u13main" data-act="clEdit">+ New checklist</button>' : '', html: cfgWho('Changed by the administrator. Site teams pick these on the Quality and Safety pages (“+ Inspection checklist”).', ed) + (ed ? h : cfgLock(h)) }; }
  return { acts: (S.role === 'MD' || !roleLocked()) ? '<button type="button" class="btn pri u13main" data-act="taskSettings">Edit task settings</button>' : '', html: cfgTasks() };
}
const RP_F = [['rot', 'Shuttering rotations', 'formwork cost ÷ this', 1], ['wastage', 'Wastage %', 'on material, not shuttering', 0.5], ['pf', 'PF / ESIC % on labour', 'chart standard 8.5%', 0.5], ['profit', 'Contractor profit %', 'chart standard 20%', 0.5], ['liftPer', 'Lift % per step', 'on labour', 0.5], ['step', 'Height step (m)', '10% every 3 m', 0.5]];
function cfgRates() {
  rmInit(); const ed = canEditCom(), rp = S.rateP || {}; const n = S.rateMaster.length, z = S.rateMaster.filter(m => !(+m.rate > 0)).length;
  const lnk = canSee('ratelib');
  return cfgWho(`Changed by ${cfgList(['MD', 'PM – Commercial'])}. The defaults are copied into each new enquiry; an enquiry already started keeps its own (change those in its Rate analysis tab).`, ed) +
    card('Defaults for new rate analyses', `<div class="form" id="cfg-rp">${RP_F.map(([k, l, h, st]) => `<div class="f"><label for="u14rp-${k}">${l}</label>${ed ? `<input id="u14rp-${k}" type="number" step="${st}" min="${k === 'rot' ? 1 : 0}" value="${rp[k] ?? (k === 'rot' ? 1 : '')}" data-u14rp="${k}">` : `<b>${e(String(rp[k] ?? (k === 'rot' ? 1 : '—')))}</b>`}<span class="hint">${h}</span></div>`).join('')}</div>`) +
    `<div class="grid g3 cfglinks">${card('Basic rates', `<p class="sm" style="margin:0 0 10px"><b>${n}</b> material, labour and sub-contract rates${z ? ` · <span class="w9warn">${z} without a rate</span>` : ''}. Entered once and put into every analysis that matches.</p>${lnk ? '<a class="btn sm" href="#ratelib?rlTab=master">Open basic rates ›</a>' : ''}`)}${card('Standard analyses', `<p class="sm" style="margin:0 0 10px"><b>${(S.rateLib || []).length}</b> standard rate analyses from the Rate Analysis Chart.</p>${lnk ? '<a class="btn sm" href="#ratelib?rlTab=lib">Open the library ›</a>' : ''}`)}${card('Project rates', `<p class="sm" style="margin:0 0 10px">Basic rates that differ for one enquiry only.</p>${lnk ? '<a class="btn sm" href="#ratelib?rlTab=proj">Open project rates ›</a>' : ''}`)}</div>`;
}
function cfgSites() {
  const ed = cfgTeam() || S.role === 'MD', L = cfgEntSites();
  const ps = projs().filter(p => p.stage >= 4 && p.stage <= 9 && !L.some(s => s.pid === p.id));
  const t = card('Sites & allowed radius', `<p class="sm muted" style="margin:0 0 10px">A punch counts as “at site” within the radius. Stand at the site gate and use “Set to my location”, or type the coordinates.</p>` + table([
    { t: 'Site', f: s => `<b>${e(s.name)}</b><div class="sm muted">${s.pid ? e(P(s.pid).code) : 'Office'}${s.unset ? ' · ' + pill('Location not set', 'warn') : ''}</div>` },
    { t: 'Latitude', f: s => `<input type="number" step="0.0001" data-site="${s.id}|lat" value="${s.lat}" aria-label="Latitude for ${e(s.name)}" style="width:110px">` },
    { t: 'Longitude', f: s => `<input type="number" step="0.0001" data-site="${s.id}|lng" value="${s.lng}" aria-label="Longitude for ${e(s.name)}" style="width:110px">` },
    { t: 'Radius (m)', f: s => `<input type="number" step="10" data-site="${s.id}|r" value="${s.r}" aria-label="Radius for ${e(s.name)}" style="width:80px">` },
    { t: '', f: s => `<div class="row" style="gap:4px"><button type="button" class="btn sm" data-act="siteHere" data-id="${s.id}">Set to my location</button><a class="btn sm" href="https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lng}#map=17/${s.lat}/${s.lng}" target="_blank" rel="noopener">Map</a></div>` }], L), '', true);
  return cfgWho(`Changed by ${cfgList(TEAM_ROLES)}. Staff see their sites in Attendance & punch-in.`, ed) + (ps.length ? rule(`No site location yet for ${ps.map(p => e(p.code)).join(', ')}: it is added when the project is set up.`) : '') + (ed ? t : cfgLock(t));
}
function cfgVendors() {
  if (typeof vendInit === 'function') vendInit(); if (typeof eqInit === 'function') eqInit();
  const V_ = S.vendors || [], st = s => V_.filter(v => (v.status || 'Approved') === s).length, eq = (S.equip || []).filter(q => entOk(P(q.pid)));
  return cfgWho('These are daily lists, so they stay in Procurement & stores and Equipment & machinery; this page shows where they are.', true) + `<div class="grid g2 cfglinks">` +
    card('Vendors & subcontractors', `<p class="sm" style="margin:0 0 10px"><b>${V_.length}</b> on the list${st('On watch') ? ` · ${st('On watch')} on watch` : ''}${st('Inactive') ? ` · ${st('Inactive')} inactive` : ''}. Empanelment, trades and rating.</p>${canSee('procurement') ? '<a class="btn sm" href="#procurement?procTab=vendors">Open vendors ›</a>' : ''}`) +
    card('Equipment register', `<p class="sm" style="margin:0 0 10px"><b>${eq.length}</b> machines on ${new Set(eq.map(q => q.pid)).size} sites — owned and hired, with hire rates.</p>${canSee('equipment') ? '<a class="btn sm" href="#equipment?eqTab=reg">Open the register ›</a>' : ''}`) + '</div>';
}
function cfgNotify() {
  const c = tCfg(); const sales = S.ent === 'INH' && canSee('sales') && typeof CSET === 'function';
  return cfgWho('The rules come from the SOPs and the limits in Approval rules; each person sees their own under the bell.', true) +
    card('Alerts & escalations', `<p class="sm" style="margin:0 0 10px">Raised automatically when something is late or crosses a limit — a daily report not filed, an approval waiting, stock below the minimum, a safety finding — and sent to the person who must act.</p>${canSee('alerts') ? '<a class="btn sm" href="#alerts">Open alerts & escalations ›</a>' : ''}`) +
    card('Time limits for tasks', `<dl class="kv"><dt>Approval</dt><dd>${c.sla.ap} h</dd><dt>Acceptance</dt><dd>${c.sla.acc} h</dd><dt>Verification</dt><dd>${c.sla.ver} h</dd></dl><p class="sm muted" style="margin:8px 0 0">Changed in Project templates › Task types.</p>`) +
    card('Phone notifications', `<p class="sm" style="margin:0 0 10px">Each person switches them on for their own phone, in <b>My preferences</b> under their name (top right; on a phone in the menu).</p><button type="button" class="btn sm" data-act="u14Prefs">Open my preferences</button>`) +
    (sales ? card('Sales & CRM reminders', `<p class="sm" style="margin:0">A lead not called within ${+CSET().slaHrs || 2} hours reaches its owner and the Sales Manager; nothing is sent between ${+CSET().pushTo || 21}:00 and ${+CSET().pushFrom || 8}:00. Set in <a href="#sales/setup">Sales & CRM › Setup › Rules</a>.</p>`) : '');
}
function cfgData() {
  const C = cfgSettings();
  return cfgWho('Export: anyone who can open this section. Full backup, server logs and date correction: the administrator.', true) +
    ['Data for the shared database', 'Full backup', 'Server logs', 'Dates stamped 16 Nov 2026', 'Shared database'].map(t => C[t] || '').join('');
}
function cfgBody(k, sub) {
  if (k === 'company') return { html: cfgCompany() }; if (k === 'people') return { html: cfgPeople(sub), acts: '<button type="button" class="btn pri u13main" data-act="userEdit">+ Add user</button>' };
  if (k === 'rules') return { html: cfgRules() }; if (k === 'templates') return cfgTemplates(sub); if (k === 'rates') return { html: cfgRates() }; if (k === 'sites') return { html: cfgSites() };
  if (k === 'vendors') return { html: cfgVendors() }; if (k === 'notify') return { html: cfgNotify() }; return { html: cfgData() };
}
const cfgSecs = () => CFG_SECS.filter(([k]) => CFG_SEE[k]());
const cfgSubs = k => (CFG_SUBS[k] || []).filter(x => x[2]());

/* ---------- Find a setting: every label, card and section by its plain name ---------- */
const CFG_KW = [['sites', '', 'GPS radius', 'site location, punch-in, attendance, latitude, longitude'], ['rules', '', 'Approval limits', 'delegation of authority, DOA, threshold, MD approval'], ['company', '', 'Logo', 'letterhead, quotation logo'],
  ['templates', 'wbs', 'WBS templates', 'work breakdown structure'], ['templates', 'raci', 'RACI template', 'responsible, accountable, consulted, informed'], ['templates', 'cl', 'Checklists', 'inspection, quality, safety, handover checklist'], ['templates', 'tasks', 'Task types', 'task categories, task settings, time limits'],
  ['people', 'users', 'Users', 'add user, password, reset password, sign in as, modules'], ['people', 'roles', 'Roles & access', 'permissions, what each role can open'],
  ['rates', '', 'Basic rates', 'rate master, material rate, labour rate'], ['rates', '', 'Standard analyses', 'rate analysis library'], ['vendors', '', 'Vendors & subcontractors', 'empanelment, rating, supplier'], ['vendors', '', 'Equipment register', 'machinery, plant, hire'],
  ['notify', '', 'Alerts & escalations', 'notifications, reminders'], ['data', '', 'Export all data', 'JSON, move data'], ['data', '', 'Full backup', 'download backup, restore'],
  ['prefs', '', 'Look and colours', 'appearance, Modern, Professional, Colourful, colour scheme, theme'], ['prefs', '', 'Light or dark', 'dark mode, night'], ['prefs', '', 'Language', 'Hinglish, Hindi, English, bhasha'], ['prefs', '', 'Phone notifications', 'push, notifications on this phone'], ['prefs', '', 'Change my password', 'password']];
let CFG_IDX = null;
function cfgIndex() {
  const key = S.ent + '|' + S.role + '|' + S.uid; if (CFG_IDX && CFG_IDX.key === key && Date.now() - CFG_IDX.at < 8000) return CFG_IDX.I;
  const I = [], secs = cfgSecs(), name = Object.fromEntries(CFG_SECS.map(x => [x[0], x[1]])), seen = new Set();
  const add = (v, sub, t, g, sel, kw) => { const id = v + '|' + t.toLowerCase(); if (!t || seen.has(id)) return; seen.add(id); I.push({ v, sub: sub || '', t, g, sel: sel || '', kw: kw || '' }); };
  secs.forEach(([k, t]) => { add(k, '', t, 'Setup'); const subs = cfgSubs(k);
    (subs.length ? subs.map(x => x[0]) : ['']).forEach(sub => { let b; try { b = cfgBody(k, sub); } catch (x) { return; } const d = cfgDom(b.html), g = name[k] + (sub ? ' › ' + (subs.find(x => x[0] === sub) || [, ''])[1] : '');
      d.querySelectorAll('section.card > header h3').forEach(h => add(k, sub, h.textContent.trim(), g));
      d.querySelectorAll('label[for]').forEach(l => { const t2 = l.textContent.replace(/\s+/g, ' ').trim(); if (t2.length > 2 && t2.length < 80) add(k, sub, t2, g, '#' + l.getAttribute('for')); }); }); });
  const ok = new Set(secs.map(x => x[0]).concat(['prefs']));
  CFG_KW.forEach(([v, sub, t, kw]) => { if (ok.has(v)) add(v, sub, t, v === 'prefs' ? 'My preferences' : name[v], '', kw); });
  CFG_IDX = { key, at: Date.now(), I }; return I;
}
function cfgFindHtml(q) { const qq = q.toLowerCase(); let R = cfgIndex().filter(x => (x.t + ' ' + x.g + ' ' + x.kw).toLowerCase().includes(qq));
  /* a built-in keyword entry ("Logo") is left out when a setting found on the page itself already says it ("Company & logo") */
  R = R.filter(x => !(x.kw && !x.sel && R.some(y => y !== x && !y.kw && y.v === x.v && y.t.toLowerCase().includes(x.t.toLowerCase())))).slice(0, 12);
  return `<div class="w9fres" aria-label="Settings found">${R.length ? R.map(x => `<button type="button" data-act="cfgGo" data-v="${x.v}" data-s="${e(x.sub)}" data-k="${e(x.sel)}" data-t="${e(x.t)}"><span>${e(x.t)}</span><small>${e(x.g)}</small></button>`).join('') : '<div class="sm muted" style="padding:10px 12px">Nothing found — try another word.</div>'}</div>`; }

/* ---------- the page ---------- */
let cfgHl = null;
V.setup = () => {
  CFG_SET = null; const secs = cfgSecs(); const stat = Object.fromEntries(secs.map(([x]) => [x, cfgStat(x)]));
  let k = S.cfgTab; const pick = secs.some(x => x[0] === k); if (!pick) k = ((secs.find(([x]) => stat[x].st === 'todo') || secs[0]) || [''])[0];
  const q = String(S.cfgQ || '').trim(), done = secs.filter(([x]) => stat[x].st === 'ok').length;
  const rail = `<nav class="w9rail" aria-label="Setup sections"><div class="w9find"><input type="text" id="cfgq" data-bind="cfgQ" value="${e(S.cfgQ || '')}" placeholder="Find a setting: approval limit, GPS radius, logo…" aria-label="Find a setting" autocomplete="off"></div>${q.length >= 2 ? cfgFindHtml(q) : ''}<div class="cfgprog sm"><b>${done} of ${secs.length}</b> sections checked</div>${secs.map(([x, t, d], i) => { const s = stat[x]; return `<button type="button" class="w9ri${x === k ? ' on' : ''}" data-act="cfgTab" data-v="${x}"${x === k ? ' aria-current="page"' : ''}><span class="w9n ${s.st}" aria-hidden="true">${s.st === 'ok' ? '✓' : s.st === 'todo' ? '!' : i + 1}</span><span class="w9rt"><b>${e(t)}</b><small>${e(d)}</small></span><span class="sm ${s.st === 'todo' ? 'w9warn' : 'muted'} w9rs">${e(s.t)}</span></button>`; }).join('')}</nav>`;
  const subs = cfgSubs(k); let sub = S.cfgSubTab; if (subs.length && !subs.some(x => x[0] === sub)) sub = subs[0][0];
  let b = { html: '' }; try { b = cfgBody(k, sub) || b; } catch (x) { console.error('setup', k, x); b = { html: `<div class="empty">This section could not be shown (${e(x.message)}).</div>` }; }
  const cur = CFG_SECS.find(x => x[0] === k) || ['', 'Setup'];
  return head('Setup', 'The sections follow the order in which a new company fills them in: company details, people, approval rules, templates, rates, sites, vendors, notifications and backup. A ✓ means the section is set; ! means it is still at the starting values or has a gap. Approval limits and purchase rules are changed by the MD only; everything else by the people named at the top of each section. Personal choices — look, language, phone notifications — are in My preferences under your name, top right.') +
    `<div class="w9setup u14setup${pick ? ' pick' : ''}">${rail}<div class="w9panel"><button type="button" class="btn sm w9back" data-act="cfgTab" data-v="">‹ All of Setup</button><div class="cfghd"><h2 class="w9ph">${e(cur[1])}</h2>${b.acts ? `<div class="row cfgacts">${b.acts}</div>` : ''}</div>` +
    (subs.length > 1 ? `<div class="tabs">${subs.map(([x, t]) => `<button type="button" class="${x === sub ? 'on' : ''}" data-act="cfgSub" data-v="${x}">${t}</button>`).join('')}</div>` : '') + `<div class="cfgbody">${b.html}</div></div></div>`;
};
/* old places open the matching section: Settings, Users & setup, Attendance → Sites & radius */
parseRoute = (o => function () {
  const r0 = o.apply(this, arguments); let to = null;
  if (route === 'settings') to = ['company', ''];
  else if (route === 'masters') { const t = S.mTab || 'users'; to = t === 'roles' ? ['people', 'roles'] : t === 'templates' ? ['templates', 'wbs'] : t === 'checklists' ? ['templates', 'cl'] : ['people', 'users']; }
  else if (route === 'attendance' && S.atTab === 'sites') { to = ['sites', '']; S.atTab = 'team'; }
  if (to) { route = 'setup'; S.cfgTab = to[0]; S.cfgSubTab = to[1]; try { history.replaceState(history.state, '', '#setup'); } catch (x) { /* old browser */ } }
  return r0;
})(parseRoute);
const _u14Att = V.attendance;
V.attendance = (...a) => { if (S.atTab === 'sites') S.atTab = 'team'; let h = _u14Att(...a); if (typeof h !== 'string') return h;
  h = h.replace(/<button class="[^"]*" data-act="atTab" data-v="sites">Sites &amp; radius<\/button>|<button class="[^"]*" data-act="atTab" data-v="sites">Sites & radius<\/button>/, '');
  if (S.atTab === 'team' && canSee('setup')) h = h.replace(/(<div class="tabs">[\s\S]*?<\/div>)/, `$1<p class="sm muted u14note">Site locations and the GPS radius are set in <a href="#setup?cfgTab=sites">Setup › Sites &amp; attendance</a>.</p>`);
  return h; };

/* ---------- My preferences: look, light or dark, colour scheme, language, phone notifications, password, tour ---------- */
function u14PrefsHtml() {
  const C = cfgCardsOf(V.settings()), su = typeof sessUser === 'function' ? sessUser() : null, cu = curUser() || su || {};
  const push = typeof pushCan === 'function' && pushCan() ? pushCard() : '';
  return `<p class="sm" style="margin:0 0 12px">Signed in as <b>${e(cu.name || PEOPLE[S.role] || '')}</b> · ${e(S.role)} · ${e(ACCT[S.ent] ? ACCT[S.ent].n : '')}. These choices change only your screen on this device.</p>` +
    (C['Appearance'] || '') + (C['Language · Bhasha'] || '') + (push ? card('Phone notifications', push.replace(/^<div class="rule uxpush"[^>]*>/, '<div class="uxpush" style="display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center">')) : '') +
    card('Account', `<div class="row" style="gap:8px;flex-wrap:wrap">${su ? '<button type="button" class="btn" data-act="pwMine">Change my password</button>' : ''}<button type="button" class="btn" data-act="uxTour">Take the tour</button></div>`);
}
const u14PrefsOpen = () => !!document.querySelector('.scrim [role=dialog][aria-label="My preferences"]');
/* the chosen option in a row of options is shown as chosen (dark), as on the pages (ux13.js), not as an orange main action */
function u14Sel(root) { if (!root) return; root.querySelectorAll('.btn.pri[data-act][data-v]').forEach(b => { const par = b.parentElement; if (par && [...par.children].some(x => x !== b && x.classList.contains('btn') && x.dataset.act === b.dataset.act && x.dataset.v !== undefined)) { b.classList.add('u13sel'); b.setAttribute('aria-pressed', 'true'); } }); }
const u14PrefsBd = () => document.querySelector('.scrim [role=dialog][aria-label="My preferences"] .bd');
function u14PrefsRefresh() { const bd = u14PrefsBd(); if (bd) { bd.innerHTML = u14PrefsHtml(); u14Sel(bd); } }
/* the name in the top bar opens My preferences; in the browser-only copy (no sign-in) a button next to the user picker */
function u14Who() {
  const top = document.getElementById('top'); if (!top) return;
  const w = top.querySelector('span.uxwho'); if (w) { const b = document.createElement('button'); b.type = 'button'; b.className = 'uxwho u14who'; b.dataset.act = 'u14Prefs'; b.title = 'My preferences — look, language, notifications, password'; b.setAttribute('aria-haspopup', 'dialog'); b.innerHTML = `<span>${e(w.textContent)}</span><span class="u14car" aria-hidden="true">▾</span>`; w.replaceWith(b); }
  else if (!top.querySelector('.u14who,.u14pref')) { const sel = top.querySelector('select[data-user]'); if (sel) sel.insertAdjacentHTML('afterend', '<button type="button" class="tbi u14pref" data-act="u14Prefs" title="My preferences — look, language, notifications" aria-label="My preferences"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1-3.8 4-6 7.5-6s6.5 2.2 7.5 6"/></svg></button>'); }
  const nu = document.querySelector('#nav .navuser'); if (nu && !nu.querySelector('.nupref')) { const pw = nu.querySelector('.nupw,.nuout'); const h = '<button type="button" class="btn sm nupref" data-act="u14Prefs">My preferences</button>'; if (pw) pw.insertAdjacentHTML('beforebegin', h); else nu.insertAdjacentHTML('beforeend', h); }
}
render = (o => function () { try { u14MenuClose(); } catch (x) { } const r = o.apply(this, arguments); try { u14Who(); if (u14PrefsOpen()) u14PrefsRefresh(); } catch (x) { console.error('ux14', x); } return r; })(render);
/* after a Setup page is drawn: the found setting is shown and flashed */
function u14Post() {
  if (route !== 'setup' || !cfgHl) return; const h = cfgHl; cfgHl = null; const w = document.querySelector('#work .w9panel'); if (!w) return; let el = null;
  try { el = h.k ? w.querySelector(h.k) : null; } catch (x) { el = null; }
  if (!el && h.t) el = [...w.querySelectorAll('label, section.card > header h3, th, dt, b')].find(x => x.textContent.replace(/\s+/g, ' ').trim() === h.t) || null;
  if (!el) return; const box = el.closest('.f') || el.closest('tr') || el.closest('section.card') || el; box.classList.add('w9hl'); if (box.scrollIntoView) box.scrollIntoView({ block: 'center' });
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !el.disabled) el.focus();
}
window.erpPost = (o => () => { if (o) o(); try { u14Post(); } catch (x) { console.error('ux14', x); } })(window.erpPost);
/* the top search also finds settings */
gsearch = (o => q => { const out = o(q); const qq = String(q || '').trim().toLowerCase(); if (qq.length < 2 || !canSee('setup')) return out;
  try { cfgIndex().filter(x => x.v !== 'prefs' && (x.t + ' ' + x.kw).toLowerCase().includes(qq)).slice(0, 4).forEach(x => { const href = '#setup?cfgTab=' + x.v + (x.sub ? '&cfgSubTab=' + x.sub : ''); if (out.length < 14 && !out.some(y => y.href === href && y.t === x.t)) out.push({ t: x.t, sub: 'Setup · ' + x.g, href }); }); } catch (x) { /* search stays as it was */ }
  return out; })(gsearch);

document.addEventListener('change', ev => { const t = ev.target; if (!t || !t.dataset || !t.dataset.u14rp) return; if (!canEditCom()) { toast('Only the MD or PM – Commercial can change the rate defaults'); return; }
  const k = t.dataset.u14rp; S.rateP = S.rateP || {}; const v = Math.max(k === 'rot' ? 1 : 0, +t.value || 0); const was = S.rateP[k]; S.rateP[k] = v; log(`Rate analysis default changed: ${(RP_F.find(x => x[0] === k) || [k, k])[1]} ${was ?? '—'} → ${v} (new enquiries)`, null, 'Settings'); save(); toast('Saved — used for new enquiries'); });
Object.assign(ACT15, {
  cfgTab: d => { S.cfgTab = d.v || ''; S.cfgSubTab = ''; S.cfgQ = ''; rerender(); if (d.v) { const w = document.getElementById('work'); if (w) w.scrollTop = 0; } },
  cfgSub: d => { S.cfgSubTab = d.v; rerender(); },
  cfgGo: d => { if (d.v === 'prefs') { S.cfgQ = ''; rerender(); ACT15.u14Prefs(); return; } S.cfgTab = d.v; S.cfgSubTab = d.s || ''; S.cfgQ = ''; cfgHl = { k: d.k || '', t: d.t || '' }; render.keep = false; save(); render(); },
  u14Prefs: () => { drawer('My preferences', u14PrefsHtml()); u14Sel(u14PrefsBd()); },
  u14TplOpen: d => { S.tplSel = d.id; save(); location.hash = '#wbstemplates'; },
  u14DoaOk: () => { if (S.role !== 'MD') { toast('Only the MD confirms the approval limits'); return; } S.doa.okAt = TODAY; S.doa.okBy = (curUser() || {}).name || PEOPLE.MD; log('Approval limits confirmed by the MD (Setup › Approval rules)', null, 'Settings'); toast('Approval limits confirmed'); rerender(); },
  u14RaciEdit: d => {
    const tpl = d.ctx === 'T', M = tpl ? S.raciT : (S.raci || {})[d.ctx], row = M && M[+d.i]; if (!row) return;
    if (!(tpl ? (cfgAdm() || canSee('raci')) : canSee('raci'))) { toast('You can read the RACI; changing it is for the planning team'); return; }
    modal(`RACI · ${e(row[1])}`, `<p class="sm muted" style="margin:0 0 10px">${e(row[0])}${tpl ? ' · standard template' : ' · ' + e((P(d.ctx) || {}).code || '')}. Each row needs exactly one A (accountable) and at least one R (responsible).</p><div class="form">${RACI_ROLES.map(([k, l]) => `<div class="f"><label for="f-rc-${k}">${e(l)}</label><select id="f-rc-${k}" name="rc_${k}">${['', 'R', 'A', 'A/R', 'C', 'I'].map(v => `<option value="${v}" ${(row[3][k] || '') === v ? 'selected' : ''}>${v ? v + ' · ' + RC_TXT[v].split(' – ')[0] : '—'}</option>`).join('')}</select></div>`).join('')}</div>`,
      f => { const m = {}; RACI_ROLES.forEach(([k]) => { if (f['rc_' + k]) m[k] = f['rc_' + k]; }); const err = raciCheck([row[0], row[1], row[2], m]); if (err) { toast(err + ' — each row needs one A and at least one R.'); return false; }
        row[3] = m; log(`RACI ${tpl ? 'template' : (P(d.ctx) || {}).code}: ${row[1]} changed`, tpl ? null : d.ctx, 'Planning'); toast('RACI saved'); }, 'Save');
  },
});
