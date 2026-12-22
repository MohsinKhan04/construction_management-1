/* ================= Project workspace (owner, 22 Dec 2026: "Build both" — the project page laid out like Onsite's, with our content) =================
   Presentation only. A project's page is its workspace:
   - the project name is a switcher (▾) to open another project on the same tab;
   - one row of tabs: Overview · Plan · Site · Material · Procurement · Quality & safety · Changes · Money · Handover · Files · Team.
     Material, Procurement, Quality & safety, Changes and Files are the existing pages shown inside the project, for this project only
     (S.pf), without their title and project picker; their buttons sit at the top right of the tab. Each tab shows only for
     people who may open that page (Procurement: those who buy or follow purchases, as in the menu).
   - Overview: Next step, then two or three boxes as on Onsite — Progress, Money (with Billing / Sales & CRM), Margin (with Cost
     control) — and the status tiles, this week and escalations folded under one line (screen-only S.u23stOpen).
   Figures come from the existing calculations (mypFig in mdp.js, the margin tile of the project page) — nothing new is worked out. */
const U23_PT = [['overview', 'Overview'], ['plan', 'Plan'], ['site', 'Site'], ['material', 'Material'], ['procurement', 'Procurement'], ['qs', 'Quality & safety'],
  ['changes', 'Changes'], ['money', 'Money'], ['handover', 'Handover'], ['files', 'Files'], ['team', 'Team']];
const U23_X = ['material', 'procurement', 'qs', 'changes', 'files'];
function u23Ok(k) {
  if (k === 'material') return canSee('procurement');
  if (k === 'procurement') return typeof u22Buyer === 'function' ? u22Buyer() : canSee('procurement');
  if (k === 'qs') return canSee('quality') || canSee('safety');
  if (k === 'changes' || k === 'files') return canSee(k);
  if (k === 'money') return u17PtOk('money');
  return true;
}
const u23QsTab = () => { const q = canSee('quality'), s = canSee('safety'); let t = S.pjQsTab === 'safety' ? 'safety' : 'quality'; if (t === 'quality' && !q) t = 'safety'; if (t === 'safety' && !s) t = 'quality'; return t; };
/* an existing page, for this project, without its title and project picker */
function u23Embed(k, p) {
  const t0 = S.procTab; let html = '';
  S.pf = p.id;
  try {
    if (k === 'material') html = V.materials();
    else if (k === 'procurement') { if (['grn', 'issue', 'recon', 'flow'].includes(S.procTab)) S.procTab = 'indents'; html = V.procurement(); }
    else if (k === 'qs') html = V[u23QsTab()]();
    else html = V[k]();
  } catch (x) { console.error('ux23 ' + k, x); html = `<div class="empty">This part could not be shown here — <a href="#${k === 'qs' ? 'quality' : k === 'material' ? 'materials' : k}" data-act="pfTo" data-pid="${e(p.id)}">open its page</a>.</div>`; }
  finally { if (k !== 'procurement') S.procTab = t0; }
  if (typeof html !== 'string') return '';
  const R = u15Dom(html), ph = [...R.children].find(x => x.classList && x.classList.contains('ph'));
  let acts = '';
  if (ph) { const a = ph.querySelector('.acts'); if (a) { a.querySelectorAll('select[data-bind="pf"]').forEach(x => x.remove());
      if (k === 'procurement') a.querySelectorAll('[data-act="newIndent"],[data-act="newGrn"],[data-act="newMis"]').forEach(x => x.remove());   /* receipts and issues are Material's */ acts = a.innerHTML.trim(); } ph.remove(); }
  R.querySelectorAll('select[data-bind="pf"]').forEach(s => { const l = s.closest('label'); (l && !l.querySelector('input,textarea') ? l : s).remove(); });
  const chips = k === 'qs' && canSee('quality') && canSee('safety') ? `<div class="chips u23qs">${[['quality', 'Quality'], ['safety', 'Safety']].map(([v, l]) => `<button type="button" class="chip${u23QsTab() === v ? ' on u13sel' : ''}" data-act="u23Qs" data-v="${v}">${l}</button>`).join('')}</div>` : '';
  /* one summary per tab, as on the full page: the step bar stays, the figure tiles fold under "Show figures" */
  const kp = [...R.children].find(x => x.classList && x.classList.contains('kpis'));
  if (kp && R.querySelector('.u15bar')) { const open = S.u21figOpen === 'y'; kp.insertAdjacentHTML('beforebegin', `<div class="u21figs"><button type="button" class="u21fb" data-act="u21Figs" aria-expanded="${open}">${open ? 'Hide figures' : 'Show figures'}</button></div>`); if (!open) kp.hidden = true; }
  return `<div class="u23bar">${chips}<div class="acts">${acts}</div></div>` + u15Html(R);
}
function u23Tabs(p, cur) {
  const esc = alerts().filter(a => a.pid === p.id).length, late = (S.tasks || []).filter(t => t.pid === p.id && t.status !== 'Done' && t.due && t.due < TODAY).length;
  const badge = k => k === 'overview' && esc ? `<i>${esc}</i>` : k === 'plan' && late ? `<i>${late}</i>` : '';
  return `<div class="ptabs u23tabs" role="tablist">${U23_PT.filter(([k]) => u23Ok(k)).map(([k, t]) => `<button type="button" role="tab" aria-selected="${cur === k}" class="${cur === k ? 'on' : ''}" data-act="pTab" data-pid="${e(p.id)}" data-v="${k}">${t}${badge(k)}</button>`).join('')}</div>`;
}
/* Overview: Next step, then Progress · Money · Margin, then everything else folded under one line */
function u23Overview(R, p) {
  const body = R.querySelector('.ptab-body'); if (!body) return;
  const kp = body.querySelector(':scope > .kpis'), st = body.querySelector(':scope > .stiles'), more = [...body.children].filter(x => x !== kp && x !== st && !x.classList.contains('u15nx'));
  let F = null; try { F = mypFig(p); } catch (x) { /* figures not available */ }
  const inh = p.ent === 'INH', moneyOk = S.role === 'MD' || (canSee(inh ? 'sales' : 'billing') && S.role !== 'Sales Executive'),   /* a Sales Executive sees only their own customers' money */ payOk = S.role === 'MD' || canSee('billing');
  const box = (cls, l, v, s, act) => `<button type="button" class="u23box ${cls}"${act}><span class="l">${l}</span><b>${v}</b><span class="s">${s}</span></button>`;
  let html = '';
  if (F) {
    const behind = F.gap < -5 ? ` · <span class="bad">${Math.abs(F.gap)}% behind</span>` : '';
    html += box('u23prog', 'Progress', `${F.act}% done`, `plan ${F.plan}%${behind} · handover ${u15Fdy(p.fend || p.end)}${p.fend > p.end ? ` <span class="bad">(contract ${u15Fdy(p.end)})</span>` : ''}`, ` data-act="pjKp" data-pid="${e(p.id)}" data-k="progress"`);
    if (moneyOk) {
      const order = inh ? (F.sale && F.sale.n ? `${F.sale.sold} of ${F.sale.n} units sold` : 'no units yet') : `billed ${inr(F.ob.cert)}${F.ob.rv ? ' of ' + inr(F.ob.rv) : ''}`;
      html += box('u23money', inh ? 'Money received' : 'Money collected', inr(F.rec.b), `${order} · to collect ${inr(F.rec.bal)}${F.rec.od > 0 ? ` (<span class="bad">${inr(F.rec.od)} overdue</span>)` : ''}${payOk ? ` · to pay ${inr(F.pay.dueAmt)}` : ''}`,
        u23Ok('money') ? ` data-act="pTab" data-pid="${e(p.id)}" data-v="money"` : '');
    }
  }
  const mg = kp && kp.querySelector('[data-k="margin"]');
  if (mg && canSee('cost')) {
    const v = mg.querySelector('.v, b'), s = mg.querySelector('.s, .sub, small'), nc = p.ent !== 'INH' && p.margin == null;   /* a direct order has no costing to show a margin from */
    html += box('u23margin', 'Margin', nc ? 'Not costed' : v ? e(v.textContent.trim()) : '', nc ? 'no costing with this order — cost against budget is in Cost control' : s ? e(s.textContent.trim()) : '', ` data-act="pjKp" data-pid="${e(p.id)}" data-k="margin"`);
  }
  if (html) { const sum = `<div class="u23sum">${html}</div>`; if (kp) kp.outerHTML = sum; else { const nx = body.querySelector(':scope > .u15nx'); if (nx) nx.insertAdjacentHTML('afterend', sum); else body.insertAdjacentHTML('afterbegin', sum); } }
  /* status tiles, this week and escalations: one line, open on request */
  const open = S.u23stOpen === p.id;
  const tiles = st ? [...st.querySelectorAll('.stile')] : [], ov = tiles.find(t => /Overall/.test(t.dataset.v || t.textContent)), rest = tiles.filter(t => t !== ov);
  const n = c => rest.filter(t => t.classList.contains(c)).length, parts = [n('G') && `${n('G')} on track`, n('A') && `${n('A')} at risk`, n('R') && `${n('R')} off track`].filter(Boolean).join(' · ');
  const ovTxt = ov ? ov.querySelector('b, .v, strong') : null;
  const line = `<button type="button" class="u23stl" data-act="u23St" data-pid="${e(p.id)}" aria-expanded="${open}"><span><b>Status${ovTxt ? ': ' + e(ovTxt.textContent.trim()) : ''}</b>${parts ? ' · ' + parts : ''}</span><span class="u23stm">${open ? 'Hide details' : 'Status, this week and escalations ▾'}</span></button>`;
  if (st) st.insertAdjacentHTML('beforebegin', line); else if (more.length) more[0].insertAdjacentHTML('beforebegin', line);
  if (!open) { if (st) st.hidden = true; more.forEach(x => { x.hidden = true; }); }
}
/* the project name opens another project on the same tab */
function u23Switch(R, p) {
  const h1 = R.querySelector('.ph h1'); if (!h1) return;
  const ps = projs(); if (ps.length < 2) return;
  const t = [...h1.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()); if (!t) return;
  const sel = document.createElement('select'); sel.className = 'u23sw'; sel.setAttribute('aria-label', 'Switch project'); sel.dataset.u23sw = '1';
  sel.innerHTML = ps.map(x => `<option value="${e(x.id)}"${x.id === p.id ? ' selected' : ''}>${e(x.id === p.id ? t.textContent.trim() : (x.name || x.short))}</option>`).join('');
  t.replaceWith(sel);
}
projPage = (o => function (p, P_) {
  try {
    S.pTab = S.pTab || {};
    let want = S.pTab[p.id] || 'overview';
    if (U23_X.includes(want) && !u23Ok(want)) want = 'overview';
    let html, cur;
    if (U23_X.includes(want)) { html = P_.H + '<div class="ptabs"></div>' + `<div class="ptab-body u23emb">${u23Embed(want, p)}</div>`; cur = want; }
    else { html = o.call(this, p, P_); cur = u17PtOf(p); }
    const R = u15Dom(html), tb = R.querySelector('.ptabs'); if (tb) tb.outerHTML = u23Tabs(p, cur);
    if (cur === 'overview') u23Overview(R, p);
    u23Switch(R, p);
    return u15Html(R);
  } catch (x) { console.error('ux23 project', x); return o.apply(this, arguments); }
})(projPage);
Object.assign(ACT15, {
  u23Qs: d => { S.pjQsTab = d.v; rerender(); },
  u23St: d => { S.u23stOpen = S.u23stOpen === d.pid ? '' : d.pid; rerender(); }
});
document.addEventListener('change', ev => {
  const s = ev.target; if (!s || !s.matches || !s.matches('select[data-u23sw]')) return;
  const cur = (route.match(/^project-(p\d+)$/i) || [])[1], id = s.value; if (!id) return;
  S.pTab = S.pTab || {}; if (cur) { const from = Object.keys(S.pTab).find(k => k.toLowerCase() === cur.toLowerCase()); if (from) S.pTab[id] = S.pTab[from]; }
  S.pf = id; location.hash = '#project-' + id.toLowerCase();
});

/* ================= Part B — a direct project (order in hand) on one screen (owner, 22 Dec 2026: "Build both") =================
   Matri Globe: the MD's "+ New project" on Projects asks how the project comes in. "From an enquiry (tender)" goes to
   Pre-construction as before (the SOP route). "Direct project (order in hand)" is one short form — name, client, location,
   dates, order value, project type (WBS template) and size, PM – Civil and Site Engineer, optionally the site pin for punch-in
   and the BOQ lines pasted from a sheet. The project is made the same way as from a won quotation (stage "Mobilisation", WBS
   from the template with generic dates, standard RACI, team, contract with the BOQ — q0 = the quantity entered), marked
   p.direct, and opens on its Overview, where Next step lists what is left: BOQ, site location, then the usual start steps.
   Vardan keeps "+ New project" in Sales & CRM. Other roles keep the current button. */
const u23Direct = () => S.ent === 'EPC' && S.role === 'MD';
const u23Names = role => { const L = (S.users || []).filter(u => u.active !== false && u.role === role && (!u.ents || u.ents.includes(S.ent))).map(u => u.name).filter(Boolean); const d = PEOPLE[role]; if (d && !L.includes(d)) L.push(d); return [...new Set(L)]; };
/* BOQ lines pasted from a sheet: Item no. (optional) · Description · Unit · Quantity · Rate */
function u23Boq(txt) {
  const out = [], bad = [];
  String(txt || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach((l, n) => {
    let c = l.split(/\t|\s*\|\s*|\s{2,}/).map(x => x.trim()).filter(x => x !== '');
    const num = x => +String(x).replace(/[₹,\s]/g, '');
    if (c.length >= 5 && !isNaN(num(c[c.length - 1])) && !isNaN(num(c[c.length - 2])) && isNaN(num(c[1]))) c = c.slice(1);   /* first column is the item number */
    if (c.length < 4) { bad.push(n + 1); return; }
    const rate = num(c[c.length - 1]), qty = num(c[c.length - 2]), unit = c[c.length - 3], desc = c.slice(0, c.length - 3).join(' ');
    if (!desc || !(qty > 0) || !(rate >= 0) || isNaN(rate)) { if (n || !/desc|item/i.test(l)) bad.push(n + 1); return; }
    out.push({ desc, unit, qty, rate });
  });
  return { items: out, bad };
}
function u23BoqSet(pid, items, why) {
  const c = S.contracts[pid], els = (S.wbs[pid] && S.wbs[pid].els || []).filter(x => x.lvl === 2), n0 = c.items.length;
  items.forEach((i, k) => c.items.push({ no: String(n0 + k + 1).padStart(2, '0'), wbs: mapWbs(i.desc, els), desc: i.desc, unit: i.unit, qty: i.qty, q0: i.qty, rate: Math.round(i.rate), method: 'qty', tol: 10 }));
  const tot = Math.round(c.items.reduce((s, i) => s + i.qty * i.rate, 0));
  S.wbsLog.unshift({ at: TODAY + ' ' + nowHM(), pid, c: '', type: 'Assigned', what: `${items.length} BOQ line${items.length > 1 ? 's' : ''} added (${inr(tot)} in all); ${c.items.filter(x => x.wbs).length}/${c.items.length} linked to the WBS`, by: PEOPLE[S.role], reason: why });
  return tot;
}
function u23Form() {
  const T = (S.wbsT || []).filter(t => t && t.id), pm = u23Names('PM – Civil'), se = u23Names('Site Engineer'), st = addDays(TODAY, 7);
  const body = `<p class="sm muted" style="margin:0 0 12px">For work that comes without a tender — a repeat client or an order in hand. Tendered work starts as an enquiry in Pre-construction.</p>` + fields([
    { k: 'name', l: 'Project name', req: 1, w: 1, v: '' },
    { k: 'client', l: 'Client', req: 1, v: '' },
    { k: 'loc', l: 'Location (city or area)', req: 1, v: '' },
    { k: 'scope', l: 'Scope of work (one line)', w: 1, v: '', h: 'e.g. G+3 RCC office building, 24,000 sq ft' },
    { k: 'start', l: 'Start date', type: 'date', req: 1, v: st },
    { k: 'end', l: 'Finish date', type: 'date', req: 1, v: addDays(st, 365) },
    { k: 'value', l: 'Order value ₹ (without GST)', type: 'number', min: 0, v: '', h: 'Left empty, it is the total of the BOQ lines below.' },
    { k: 'tpl', l: 'Project type', type: 'select', o: T.map(t => [t.id, t.name]), v: (T[0] || {}).id },
    { k: 'size', l: 'Built-up area (sq ft)', type: 'number', min: 1, v: 40000, h: 'Sizes the WBS quantities of the project type.' },
    { k: 'pm', l: 'PM – Civil', type: 'select', o: [['', 'Choose later']].concat(pm.map(x => [x, x])), v: pm[0] || '' },
    { k: 'se', l: 'Site Engineer', type: 'select', o: [['', 'Choose later']].concat(se.map(x => [x, x])), v: '' },
    { k: 'lat', l: 'Site latitude', type: 'number', v: '', h: 'For punch-in. Optional — can be set later.' },
    { k: 'lng', l: 'Site longitude', type: 'number', v: '' },
    { k: 'r', l: 'Punch-in radius (m)', type: 'number', min: 50, v: 200 },
    { k: 'boq', l: 'BOQ lines (optional)', type: 'textarea', w: 1, v: '', h: 'Paste from a sheet: Description · Unit · Quantity · Rate, one line per item (item number first is fine). Can be added later.' }
  ]) + `<div class="row" style="margin-top:6px"><button type="button" class="btn sm" data-act="u23Here">Use my location for the site</button></div>`;
  modal('New direct project', body, f => {
    const msg = t => { toast(t); return false; };
    const nm = String(f.name || '').trim(), cl = String(f.client || '').trim(), loc = String(f.loc || '').trim();
    if (!nm) return msg('Enter the project name'); if (!cl) return msg('Enter the client'); if (!loc) return msg('Enter the location');
    if (!cpDateOk(f.start)) return msg('Enter the start date'); if (!cpDateOk(f.end)) return msg('Enter the finish date'); if (f.end <= f.start) return msg('The finish date must be after the start date');
    if (S.projects.concat(S.projBin || []).some(p => p && String(p.name || '').trim().toLowerCase() === nm.toLowerCase())) return msg('A project with this name already exists');
    const B = u23Boq(f.boq); if (B.bad.length) return msg(`BOQ line${B.bad.length > 1 ? 's' : ''} ${B.bad.slice(0, 5).join(', ')} could not be read — each line needs a description, unit, quantity and rate`);
    const boqTot = B.items.reduce((s, i) => s + i.qty * Math.round(i.rate), 0), val = f.value !== '' && f.value != null ? +f.value : boqTot;
    if (!(val > 0)) return msg('Enter the order value or paste the BOQ lines');
    const lat = f.lat === '' ? null : +f.lat, lng = f.lng === '' ? null : +f.lng;
    if ((lat == null) !== (lng == null) || (lat != null && (Math.abs(lat) > 90 || Math.abs(lng) > 180))) return msg('Enter both the latitude and the longitude of the site, or neither');
    const t = S.wbsT.find(x => x.id === f.tpl) || S.wbsT[0]; if (!t) return msg('No project type is set up — add one in Settings › Project templates');
    const id = projNextId(), yy = fyOf(TODAY).slice(0, 2), n = S.projects.length + 1;
    const code = 'MG-' + yy + String(nextNo(S.projects.map(p => p.code).concat(projBinCodes()), 'MG-' + yy, yy === '26' ? 10 + n : 1)).padStart(2, '0');
    const pmN = f.pm || '—', seN = f.se || '—', by = PEOPLE[S.role];
    S.projects.push({ id, code, name: nm, short: nm.slice(0, 40), ent: 'EPC', client: cl, loc, scope: String(f.scope || '').trim() || nm, value: Math.round(val), vars: 0, stage: 4, start: f.start, end: f.end, fend: f.end, plan: 0, act: 0, pm: pmN, se: seN, margin: null, direct: { at: TODAY + ' ' + nowHM(), by } });
    const p = P(id); S.wbs[id] = wbsBuild(t, id, (+f.size || t.basis) / t.basis, {}); S.wbs[id].by = by; datesGeneric(S, p);
    S.raci[id] = JSON.parse(JSON.stringify(S.raciT || []));
    const tp = S.team.P1 || {}; S.team[id] = Object.fromEntries(Object.keys(tp).map(k => [k, typeof tp[k] === 'string' ? tp[k] : '—'])); Object.assign(S.team[id], { PMCIV: pmN, SE: seN, SS: '—', STORE: '—', CON: '—' });
    S.gates[id] = [0, 1, 2, 3].map(i => ({ i, date: TODAY, by: 'MD', note: 'Direct project — order in hand' }));
    S.contracts[id] = { pid: id, quoteNo: 'Direct order', value: Math.round(val), items: [], gst: 18, retention: S.doa.retention, tds: 2, mobAdv: 0, advRecPct: 0, advRecovered: 0, opening: addDays(f.start, -1), openingNote: 'New contract (direct order)' };
    S.wbsLog.unshift({ at: TODAY + ' ' + nowHM(), pid: id, c: '', type: 'Assigned', what: `Direct project created; WBS ${t.id} assigned`, by, reason: 'Order in hand — no tender' });
    if (B.items.length) u23BoqSet(id, B.items, 'Entered with the new project');
    if (lat != null) { sitesInit(); S.sites.push({ id: 'ST-' + id, pid: id, name: p.short, lat, lng, r: Math.max(50, +f.r || 200) }); }
    log(`${code} ${nm} created as a direct project (order in hand)`, id, 'Project');
    if (typeof projSync === 'function') try { projSync(id); } catch (x) { console.error('ux23 projSync', x); }
    S.pTab = S.pTab || {}; S.pTab[id] = 'overview'; S.pf = id; save();
    toast(`${code} created — Next step on the project shows what is left to set up`);
    setTimeout(() => { location.hash = '#project-' + id.toLowerCase(); }, 0);
  }, 'Create project');
}
/* what a direct project still needs before the usual start steps: BOQ and the site location */
u15StartSteps = (o => function (p) {
  const L = o.apply(this, arguments); if (!p || !p.direct) return L;
  try {
    const pid = p.id, c = (S.contracts || {})[pid], nB = c ? c.items.length : 0; sitesInit(); const site = S.sites.some(s => s.pid === pid);
    const can = S.role === 'MD' || canSee('billing'), lk = !!(c && c.base && c.base.locked);
    const add = [
      { k: 'boq', l: 'BOQ entered', done: nB > 0, n: nB || '', s: nB ? 'lines' : 'no BOQ yet', act: 'u23BoqAdd', d: { pid }, noLink: !can || lk,
        nx: { t: 'Enter the BOQ', s: 'PM – Commercial — paste the items, quantities and rates from the order', btn: can && !lk ? 'Add BOQ lines' : '' } },
      { k: 'loc', l: 'Site location', done: site, n: '', s: site ? 'set for punch-in' : 'not set', act: 'u23Site', d: { pid }, noLink: !u23SiteCan(),
        nx: { t: 'Set the site location for punch-in', s: 'MD — the pin and radius the team punches in at', btn: u23SiteCan() ? 'Set site location' : '' } }
    ];
    const i = L.findIndex(x => x.k === 'made'); L.splice(i + 1, 0, ...add);
    const cur = L.find(x => !x.done); L.forEach(x => { x.st = x.done ? 'done' : x === cur ? 'cur' : ''; });
  } catch (x) { console.error('ux23 start steps', x); }
  return L;
})(u15StartSteps);
const u23SiteCan = () => S.role === 'MD' || TEAM_ROLES.includes(S.role);
Object.assign(ACT15, {
  u23New: () => {
    if (!u23Direct()) { location.hash = '#precon'; return; }
    modal('New project', `<p class="sm" style="margin:0 0 12px">How does this project come in?</p><div class="u23ch">
      <button type="button" class="u23opt" data-act="u23FromEnq"><b>From an enquiry (tender)</b><span>The SOP route: the enquiry is priced and quoted in Pre-construction and becomes a project when the client confirms the order.</span></button>
      <button type="button" class="u23opt" data-act="u23DirectForm"><b>Direct project (order in hand)</b><span>One short form — name, client, dates, value, project type and team. BOQ and site location can be added now or later.</span></button></div>`, () => false, 'Close');
    const f = document.querySelector('#mform footer [type=submit]'); if (f) f.remove();
  },
  u23FromEnq: () => { closeOv(); if (ACT.newEnq) ACT.newEnq({}); else location.hash = '#precon'; },
  u23DirectForm: () => { closeOv(); u23Form(); },
  u23Here: () => {
    if (!navigator.geolocation) { toast('This device cannot give its location — type the latitude and longitude'); return; }
    toast('Finding your location…');
    navigator.geolocation.getCurrentPosition(pos => { const a = document.getElementById('f-lat'), b = document.getElementById('f-lng'); if (a) a.value = pos.coords.latitude.toFixed(6); if (b) b.value = pos.coords.longitude.toFixed(6); toast('Site location filled in from this device'); },
      () => toast('Location not available — type the latitude and longitude'), { enableHighAccuracy: true, timeout: 15000 });
  },
  u23BoqAdd: d => {
    const p = P(d.pid), c = p && S.contracts[p.id]; if (!c) return;
    if (c.base && c.base.locked) { toast('The contract baseline is locked — changes go through a variation'); return; }
    modal('Add BOQ lines · ' + e(p.short), fields([{ k: 'boq', l: 'BOQ lines', type: 'textarea', w: 1, v: '', h: 'Paste from a sheet: Description · Unit · Quantity · Rate, one line per item (item number first is fine).' }]), f => {
      const B = u23Boq(f.boq); if (B.bad.length) { toast(`Line${B.bad.length > 1 ? 's' : ''} ${B.bad.slice(0, 5).join(', ')} could not be read — each line needs a description, unit, quantity and rate`); return false; }
      if (!B.items.length) { toast('Paste at least one BOQ line'); return false; }
      const tot = u23BoqSet(p.id, B.items, 'Added on the project page'); if (!c.value || p.direct) { c.value = tot; p.value = tot; }
      if (typeof projSync === 'function') try { projSync(p.id); } catch (x) { console.error(x); }
      toast(`${B.items.length} BOQ line${B.items.length > 1 ? 's' : ''} added — contract value ${inr(c.value)}`);
    }, 'Add lines');
  },
  u23Site: d => {
    const p = P(d.pid); if (!p) return; sitesInit(); const s = S.sites.find(x => x.pid === p.id);
    modal('Site location · ' + e(p.short), fields([{ k: 'lat', l: 'Latitude', type: 'number', v: s ? s.lat : '' }, { k: 'lng', l: 'Longitude', type: 'number', v: s ? s.lng : '' }, { k: 'r', l: 'Punch-in radius (m)', type: 'number', min: 50, v: s ? s.r : 200 }]) +
      `<div class="row" style="margin-top:6px"><button type="button" class="btn sm" data-act="u23Here">Use my location for the site</button></div>`, f => {
      const lat = +f.lat, lng = +f.lng; if (f.lat === '' || f.lng === '' || isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) { toast('Enter the latitude and longitude of the site'); return false; }
      if (s) Object.assign(s, { lat, lng, r: Math.max(50, +f.r || 200) }); else S.sites.push({ id: 'ST-' + p.id, pid: p.id, name: p.short, lat, lng, r: Math.max(50, +f.r || 200) });
      toast('Site location saved — the team punches in within ' + Math.max(50, +f.r || 200) + ' m');
    }, 'Save');
  }
});
/* Projects page: the MD of Matri Globe chooses enquiry or direct project */
V.projects = (o => () => {
  const s = o(); if (typeof s !== 'string' || !u23Direct()) return s;
  try {
    const R = u15Dom(s), nb = R.querySelector('.ph .acts [data-act="newEnq"]');
    if (nb) { nb.dataset.act = 'u23New'; nb.title = 'From an enquiry (tender) or a direct project (order in hand)'; }
    const h = R.querySelector('.u17help'); if (h) h.textContent = 'A tendered project starts as an enquiry in Pre-construction; work with the order already in hand can be set up directly as a project.';
    return u15Html(R);
  } catch (x) { console.error('ux23 projects', x); return s; }
})(V.projects);
