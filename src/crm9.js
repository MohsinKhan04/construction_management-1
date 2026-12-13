/* ================= Sales & CRM: UI/UX pass (owner: "do all the phase", 13 Dec 2026) =================
   Vardan (INH) only; Matri Globe (EPC) and the construction modules are not touched.
   Phase 1  quick fixes: unit legend, lead filters, follow-ups order, one orange button per page, the top search finds
            leads and opens records, phone bar for sales roles, demand progress bars, an Edit per settings group, unique
            menu names, "Edit details" (RERA no.) on the sales project page.
   Phase 2  Setup: a checklist rail with "Find a setting" — company, people & access, project setup tracker, payment
            plans, rules, drop-down lists (two panes), targets.
   Phase 3  My work (first page for Sales Executive, Sales Manager and Accounts), the process strip as the tab bar of
            Pre sales and Post sales, Bookings / Demands / Collections as to-do lists, the booking file in four groups
            with a stage tracker, a stage tracker in the lead file.
   Phase 4  visual pass (CSS under body.w9, last block of head.html): orange only for the one thing to do, a neutral
            selected state, status colours only for status, grey-blue notes, one type scale, bigger buttons, no SOP form
            codes in titles, "payment plan" on every screen, the Ask button out of the way.
   Screen-only keys added: S.setupTab, S.setupQ, S.lstSel, S.bkQ, S.bkStSel, S.spjPrjTab. */

/* ---------- A. sections: My work first, Settings becomes Setup, names that appear only once in the menu ---------- */
(() => {
  const nm = { dash: 'Sales dashboard', prj: 'Projects & units', rep: 'Sales reports' };
  SALES_SECS.forEach(s => { if (nm[s[0]]) s[1] = nm[s[0]]; });
  const st = SALES_SECS.find(s => s[0] === 'set');
  if (st) { st[1] = 'Setup'; st[2] = ['setup', 'tgt', 'mst']; st[3] = 'Everything Sales & CRM needs: company details, people and access, projects, payment plans, rules, drop-down lists and targets.'; }
  const pj = SALES_SECS.find(s => s[0] === 'prj'); if (pj) pj[3] = 'Every project for sale with its stage and sales progress. Open a project to set up its units, cost sheets and payment plan.';
  if (!SALES_SECS.some(s => s[0] === 'work')) SALES_SECS.unshift(['work', 'My work', ['work'], 'What needs you today, across every project.']);
  Object.assign(SALES_TABN, { work: 'My work', setup: 'Setup', dash: 'Sales dashboard', prj: 'Projects & units', rep: 'Sales reports' });
})();
const W9_WORK_FIRST = ['Sales Executive', 'Sales Manager', 'Accounts'];
const W9_SET_TABS = ['setup', 'tgt', 'mst'];
const salesHome = () => W9_WORK_FIRST.includes(S.role) || !salesDashOk() ? 'work' : 'dash';
function w9Tab() { let t = S.salesTab || salesHome(); if (!SALES_TABN[t] || (t === 'dash' && !salesDashOk())) t = 'work'; return t; }
salesSubNav = function () {
  if (route !== 'sales') return '';
  const ok = salesDashOk(), cur = salesSecOf(w9Tab())[0];
  return `<div class="nsubw" role="group" aria-label="Sales & CRM sections">${SALES_SECS.filter(s => s[0] !== 'dash' || ok).map(([k, n]) => `<button type="button" class="nsub${k === cur ? ' on' : ''}" data-act="salesSec" data-v="${k}"${k === cur ? ' aria-current="page"' : ''}>${e(n)}</button>`).join('')}</div>`;
};
/* "Sales & CRM" in the menu opens each person's first page (runs after the older listener in crmdash.js) */
document.addEventListener('click', ev => {
  const a = ev.target.closest && ev.target.closest('#nav a[href="#sales"]'); if (!a || S.ent !== 'INH') return;
  S.salesTab = salesHome(); if (location.hash === '#sales') { ev.preventDefault(); render(); }
}, true);

/* ---------- small building blocks ---------- */
const w9Row = o => `<div class="w9it${o.tone ? ' ' + o.tone : ''}"><span class="w9dot" aria-hidden="true"></span><div class="w9b">${o.t}${o.s ? `<div class="sm muted">${o.s}</div>` : ''}</div>${o.a ? `<div class="w9a">${o.a}</div>` : ''}</div>`;
const w9Card = (title, rows, more) => card(`${e(title)} <span class="w9cnt">${rows.length}</span>`, `<div class="w9list">${rows.slice(0, 5).map(w9Row).join('')}</div>${rows.length > 5 || more ? `<div class="w9foot">${rows.length > 5 ? `<span class="sm muted">${rows.length - 5} more</span>` : ''}${more || ''}</div>` : ''}`, '', true);
const w9Fold = (title, body, open) => `<details class="w9fold card"${open ? ' open' : ''}><summary>${title}</summary><div class="bd flush">${body}</div></details>`;
const w9Mini = s => `<span class="w9mini" aria-hidden="true">${PST.map((x, i) => `<i class="${i < s ? 'd' : i === s ? 'c' : ''}"></i>`).join('')}</span>`;
const w9Lnk = (act, id, txt, extra) => `<button type="button" class="w9lnk" data-act="${act}" data-id="${e(id)}"${extra || ''}>${txt}</button>`;
const w9Tel = ph => ph ? `<a class="btn sm" href="tel:${e(ph)}">Call</a>` : '';
const w9Psel = pid => `<select data-bind="pf" aria-label="Project">${crmPids().map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${e(x.code + ' · ' + x.short)}</option>`).join('')}</select>`;
const w9Worst = F => BUCKETS.slice(1).filter(k => F.bk[k] > 1).pop() || BUCKETS[1];

/* ---------- B. the page ---------- */
let w9Mir = null;
/* the open project is mirrored into a screen-only "…Tab" key, so "‹ Back" returns from a project to the list */
function w9Mirror() { const o = S.spjOpen || ''; if (o !== w9Mir) { w9Mir = o; S.spjPrjTab = o; return; } if ((S.spjPrjTab || '') !== o) { S.spjOpen = S.spjPrjTab || ''; w9Mir = S.spjOpen; } }
const w9InvPage = pid => { const p = P(pid); return card(`Unit inventory · ${e(p.short)}`, crmInv(pid) + (p.stage < 6 ? rule('<b>Not released.</b> Units can be booked only after RERA registration and launch. Leads stay in the pipeline until then.') : ''), `<span class="sm muted">click a unit</span>`) + unitListCard(pid); };
V.sales = (prev => () => {
  if (S.ent !== 'INH') return prev();
  crmInit(); const tab = w9Tab(); if (S.salesTab !== tab) S.salesTab = tab;
  if (tab === 'prj') { w9Mirror(); let h = prev(); const op = S.spjOpen && P(S.spjOpen);
    if (op && prjCan()) h = h.replace('data-act="spjBack">← All projects</button>', `data-act="spjBack">← All projects</button><button type="button" class="btn" data-act="w9PrjEdit" data-pid="${e(op.id)}">Edit details</button>`);
    if (op) { /* one orange button: the tab's own main action; "+ Booking" leads only on Sales progress */
      if (SPJ_TABS.some(x => x[0] === S.spjTab) && S.spjTab !== 'sum') h = h.replace(`<button type="button" class="btn pri" data-act="bkNew" data-pid="${op.id}">+ Booking</button>`, `<button type="button" class="btn" data-act="bkNew" data-pid="${op.id}">+ Booking</button>`);
      h = h.replace(/class="btn sm pri" data-act="(csView|spjPmCopy)"/g, 'class="btn sm" data-act="$1"').replace(/class="btn sm pri" data-act="udType"/g, 'class="btn sm sel" data-act="udType"').replace('<button type="button" class="btn pri" data-act="udSave"', '<button type="button" class="btn" data-act="udSave"'); }
    return h; }
  try { nurtureSweep(); } catch (x) { /* never block the page */ }
  if (typeof holdTick === 'function') holdTick();
  const pid = salesPid(), p = pid && P(pid), setT = W9_SET_TABS.includes(tab);
  if (!pid && tab !== 'work' && !setT) return prev();
  const [sk, sn, tabs, sd] = salesSecOf(tab);
  const launched = p && p.stage >= 6;
  const bLead = pri => `<button type="button" class="btn${pri ? ' pri' : ''}" data-act="leadNew" data-pid="${pid}">+ Lead</button>`;
  const bBk = pri => launched ? `<button type="button" class="btn${pri ? ' pri' : ''}" data-act="bkNew" data-pid="${pid}">+ Booking</button>` : '';
  const psel = pid ? w9Psel(pid) : '';
  const acts = tab === 'work' || setT ? '' : tab === 'pipe' ? psel + bLead(1) + impBtn(pid) + bBk(0) : tab === 'fu' || tab === 'vis' || tab === 'dash' ? psel + bLead(0)
    : tab === 'inv' ? psel + bBk(1) + bLead(0) : tab === 'book' ? psel + bBk(1) : tab === 'coll' ? psel + `<button type="button" class="btn pri" data-act="rcptNew" data-pid="${pid}">Record a receipt</button>` : psel;
  let body, desc = sd;
  if (tab === 'work') { const W = w9Work(); body = W.html; desc = W.n ? `${W.n} thing${W.n === 1 ? '' : 's'} waiting for you, across every project — the most urgent first.` : 'Nothing is waiting for you right now.'; }
  else body = setT ? w9Setup(pid) : tab === 'dash' ? cdTab(pid) : tab === 'pipe' ? leadsTab(pid) : tab === 'fu' ? fuTab(pid) : tab === 'vis' ? visTab(pid) : tab === 'inv' ? w9InvPage(pid) : tab === 'book' ? bookTab(pid) : tab === 'dem' ? demTab(pid) : tab === 'coll' ? collTab(pid) : tab === 'brk' ? brkTab(pid) : tab === 'mkt' ? mktTab(pid) : tab === 'rep' ? repTab(pid) : leadsTab(pid);
  const sn0 = window.SECNAME; window.SECNAME = 'Sales & CRM'; const h = head(e(sn), desc, acts); window.SECNAME = sn0;
  const nav = sk === 'pre' || sk === 'post' ? w9Strip(pid, sk, tab) : tabs.length > 1 && sk !== 'set' ? tabsHtml(tab, tabs.map(t => [t, SALES_TABN[t]]), 'salesTab') : '';
  return h + nav + body;
})(V.sales);

/* ---------- C. the process strip: the tab bar of Pre sales and Post sales, with what needs attention ---------- */
function w9Strip(pid, sk, tab) {
  const L = S.leads.filter(l => l.pid === pid && leadSeen(l)), own = leadSeenIds(), U = (S.units && S.units[pid]) || [], B = S.bookings.filter(b => b.pid === pid && !b.cancel && bkSeen(b)); let st;
  if (sk === 'pre') {
    const open = L.filter(lOpen).length, late = L.filter(slaLate).length, neg = L.filter(l => lStage(l) === 'Negotiation').length;
    const fu = fuAll(pid).filter(f => f.st === 'Open'), fod = fu.filter(f => f.date < TODAY).length, ftd = fu.filter(f => f.date === TODAY).length;
    const vis = CL('crmVisits').filter(v => v.pid === pid && v.st === 'Planned' && (!own || own.has(v.lead))), vtd = vis.filter(v => v.date === TODAY).length, vmi = vis.filter(v => v.date < TODAY).length, vtm = vis.filter(v => v.date === addDays(TODAY, 1)).length;
    const av = U.filter(u => u.status === 'Available').length, hd = U.filter(u => u.status === 'Hold').length, sold = U.filter(uSold).length;
    st = [['pipe', 'Leads', open, late ? [late + ' first call overdue', 'bad'] : [neg + ' in negotiation', '']],
      ['fu', 'Follow-ups', fod + ftd, fod ? [fod + ' overdue' + (ftd ? ' · ' + ftd + ' today' : ''), 'bad'] : [ftd ? ftd + ' due today' : 'none due today', ftd ? 'warn' : '']],
      ['vis', 'Visits', vtd, vmi ? [vmi + ' missed — not closed', 'bad'] : [vtd ? 'planned today' : vtm ? vtm + ' tomorrow' : 'none planned today', '']],
      ['inv', 'Units', av, [`available · ${hd} on hold · ${sold} sold`, '']]];
  } else {
    let docs = 0, late = 0, od = 0, odN = 0; B.forEach(b => { const s = bkPst(b); if (s < 5 && docPend(b, s + 1).length) docs++; if (docLate(b)) late++; const F = bkFig(b); if (F.od > 1) { od += F.od; odN++; } });
    const R = toRaise(pid).length, Bs = new Set(B.map(b => b.id)); const dOd = S.demands.filter(d => Bs.has(d.bid) && demStatus(d).st === 'Overdue').length; const prov = S.receipts.filter(r => r.st === 'Provisional' && Bs.has(r.bid)).length;
    /* usability review 13 Dec 2026: "to raise" and "overdue" are separate figures; documents count as late at every stage (docLate) */
    st = [['book', 'Bookings', B.length, late ? [late + ' past the document time limit' + (docs > late ? ` · ${docs} waiting in all` : ''), 'bad'] : docs ? [docs + ' with documents pending', 'warn'] : ['documents up to date', '']],
      ['dem', 'Demands to raise', R, [R ? 'milestones reached — raise the letters' : 'nothing to raise', R ? 'warn' : '']],
      ['coll', 'Customers overdue', odN, odN ? [inr(od) + ' overdue' + (dOd ? ` · ${dOd} demand${dOd > 1 ? 's' : ''} past due` : '') + (prov ? ` · ${prov} cheque${prov > 1 ? 's' : ''} to clear` : ''), 'bad'] : [prov ? `${prov} cheque${prov > 1 ? 's' : ''} to clear` : 'nothing overdue', prov ? 'warn' : '']]];
  }
  let money = ''; if (sk === 'post') { let dem = 0, rec = 0, od = 0, val = 0; B.forEach(b => { const F = bkFig(b); dem += F.dem; rec += F.rec; od += F.od; val += +b.value || 0; });
    money = `<div class="w9stats">${leadOwnOnly() ? '<span class="muted">Your customers</span>' : ''}<span>Sales booked <b>${inr(val)}</b></span><span>Collected <b>${inr(rec)}</b> · ${pct(dem ? rec / dem * 100 : 0)} of demanded</span><span${od > 1 ? ' class="bad"' : ''}>Overdue <b>${inr(od)}</b></span><span>RERA account ${e(String(CSET().reraAcct))}% <b>${inr(rec * (+CSET().reraAcct || 0) / 100)}</b></span></div>`; }
  return money + `<div class="w9strip" role="tablist" aria-label="${sk === 'pre' ? 'Pre sales' : 'Post sales'}">${st.map(([k, l, n, [s, tone]]) => `<button type="button" role="tab" aria-selected="${k === tab}" class="w9st${k === tab ? ' on' : ''}" data-act="w9Go" data-t="${k}"><span class="l">${e(l)}</span><b>${n}</b><span class="s${tone ? ' ' + tone : ''}">${e(s)}</span></button>`).join('')}</div>`;
}

/* ---------- D. My work: what needs this person today, across every project ---------- */
function w9Work() {
  const me = meName(), r = S.role, se = r === 'Sales Executive', sm = r === 'Sales Manager', acc = r === 'Accounts', md = r === 'MD', sales = se || sm;
  const PS = crmPids(), pids = new Set(PS.map(p => p.id)), many = PS.length > 1, CS = CSET();
  const pn = pid => many && P(pid) ? ' · ' + e(P(pid).short) : '';
  const mine = l => !se || l.owner === me;
  const L = S.leads.filter(l => pids.has(l.pid) && mine(l)), B = S.bookings.filter(b => pids.has(b.pid) && !b.cancel && bkSeen(b));
  const bkMine = b => !se || bkSeen(b);
  const C = {}; let n = 0; const put = (k, title, rows, more) => { if (!rows.length) return; n += rows.length; C[k] = w9Card(title, rows, more); };
  const goBtn = (t, k, v, txt, pid) => `<button type="button" class="btn sm" data-act="w9Go" data-t="${t}"${k ? ` data-k="${k}" data-v="${e(v)}"` : ''}${pid ? ` data-pid="${e(pid)}"` : ''}>${e(txt)}</button>`;
  /* approvals waiting for this role */
  const AP = pendingFor(r).filter(a => /^crm/.test(a.kind || '')).sort((a, b) => String(a.on || a.at || '').localeCompare(String(b.on || b.at || '')));
  put('ap', 'Approvals waiting for you', AP.map(a => ({ tone: 'warn', t: `<b>${e(a.t || a.kind)}</b>`, s: `${e(a.from || '')} ${typeof apWait === 'function' ? apWait(a.id) : ''}`, a: apButtons(a, 1) })), canSee('approvals') ? '<a class="btn sm" href="#approvals">All approvals</a>' : '');
  if (sales) {
    /* calls: first calls overdue, follow-ups overdue, then today's */
    const FU = fuAll().filter(f => f.st === 'Open' && pids.has(f.pid) && f.date <= TODAY), seen = new Set(), calls = [];
    L.filter(slaLate).forEach(l => { seen.add(l.id); calls.push({ l, tone: 'bad', why: 'First call overdue — enquiry of ' + fds(l.date), o: 0, d: String(l.at || l.date) }); });
    FU.forEach(f => { const l = LEADOF(f.lead); if (!l || !mine(l) || !lOpen(l) || seen.has(l.id)) return; seen.add(l.id); const late = f.date < TODAY;
      calls.push({ l, tone: late ? 'bad' : 'warn', why: late ? `Follow-up overdue by ${diff(f.date, TODAY)} day${diff(f.date, TODAY) === 1 ? '' : 's'}` : f.src === 'Customer requested' ? `Customer asked for a call today${f.time ? ' at ' + f.time : f.slot ? ' (' + f.slot + ')' : ''}` : 'Follow-up due today', p: f.purpose, o: late ? 1 : f.src === 'Customer requested' ? 2 : 3, d: f.date + (f.time || '') }); });
    calls.sort((a, b) => a.o - b.o || String(a.d).localeCompare(String(b.d)));
    const c0 = calls[0];
    put('calls', 'Calls to make', calls.map(c => ({ tone: c.tone, t: `${w9Lnk('leadView', c.l.id, e(c.l.name))} <span class="sm muted">${e(phoneTxt(c.l.phone))}${pn(c.l.pid)}${sm && c.l.owner ? ' · ' + e(c.l.owner) : ''}</span>`, s: e(c.why) + (c.p ? ' · ' + e(String(c.p).slice(0, 90)) : ''), a: w9Tel(c.l.phone) + `<button type="button" class="btn sm" data-act="leadLog" data-id="${e(c.l.id)}">Log outcome</button>` })),
      c0 ? goBtn('fu', 'crmFuView', calls.some(c => c.o === 1) ? 'Overdue' : 'Today', 'All follow-ups', c0.l.pid) : '');
    /* visits today and visits not closed */
    const VI = CL('crmVisits').filter(v => pids.has(v.pid) && v.st === 'Planned' && v.date <= TODAY).filter(v => { const l = LEADOF(v.lead); return l && mine(l); }).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    put('vis', 'Site visits', VI.map(v => { const l = LEADOF(v.lead), miss = v.date < TODAY; return { tone: miss ? 'bad' : 'warn', t: `${w9Lnk('leadView', l.id, e(l.name))} <span class="sm muted">${e(phoneTxt(l.phone))}${pn(v.pid)}</span>`, s: miss ? `Visit was planned for ${fds(v.date)} — report it or mark a no-show` : `Visit today${v.time ? ' at ' + e(v.time) : ''}${/^(Yes|Confirmed)$/.test(v.conf || '') ? ' · confirmed' : ''}${v.sp ? ' · with ' + e(v.sp) : ''}`, a: `<button type="button" class="btn sm" data-act="visRep" data-id="${e(v.id)}">Fill visit report</button><button type="button" class="btn sm" data-act="visNoShow" data-id="${e(v.id)}">No-show</button>` }; }),
      VI.length ? goBtn('vis', 'crmVisView', VI.some(v => v.date < TODAY) ? 'Missed' : 'Today', 'All visits', VI[0].pid) : '');
    /* units on hold */
    const HO = []; PS.forEach(p => ((S.units && S.units[p.id]) || []).forEach(u => { if (u.status === 'Hold' && (sm || u.holdBy === me)) HO.push({ p, u }); }));
    put('hold', 'Units on hold', HO.map(({ p, u }) => { const l = u.holdLead && LEADOF(u.holdLead), left = typeof holdLeft === 'function' ? holdLeft(u) : ''; return { tone: /expired/.test(left) ? 'bad' : 'warn', t: `<b>Unit ${e(u.no)}</b> <span class="sm muted">${e(u.type || '')}${pn(p.id)}</span>`, s: `Held${l ? ' for ' + e(l.name) : ''}${u.holdBy && sm ? ' by ' + e(u.holdBy) : ''}${left ? ' · ' + e(left) : ''}`, a: `${p.stage >= 6 ? `<button type="button" class="btn sm" data-act="bkNew" data-pid="${p.id}" data-no="${e(u.no)}"${u.holdLead ? ` data-lead="${e(u.holdLead)}"` : ''}>Book</button>` : ''}<button type="button" class="btn sm" data-act="unitRel" data-pid="${p.id}" data-no="${e(u.no)}">Release</button>` }; }), '');
    /* open leads without any next step */
    const NA = L.filter(l => lOpen(l) && (!l.next || l.next < TODAY) && !visOpen(l) && !seen.has(l.id)); /* as the Leads view "No next action" */
    put('na', 'Leads with no next step', NA.map(l => ({ tone: '', t: `${w9Lnk('leadView', l.id, e(l.name))} <span class="sm muted">${e(lsl(lStage(l)))}${pn(l.pid)}${sm && l.owner ? ' · ' + e(l.owner) : ''}</span>`, s: 'No follow-up date and no visit planned — every open lead needs one', a: `<button type="button" class="btn sm" data-act="leadLog" data-id="${e(l.id)}">Log call</button>` })), NA.length ? goBtn('pipe', 'crmLView', 'No next action', 'See them in Leads', NA[0].pid) : '');
    /* bookings: cost sheet to prepare, documents pending */
    const CSP = B.filter(bkMine).filter(b => bkPst(b) === 0 && !(b.cs && b.cs.prep)); /* needed to close stage 1 (allotment) */
    put('csp', 'Booking cost sheets to prepare', CSP.map(b => ({ tone: diff(b.date, TODAY) >= 2 ? 'bad' : 'warn', t: `${w9Lnk('bkView', b.id, e(b.unit + ' · ' + b.cust), ' data-tab="cost"')}<span class="sm muted">${pn(b.pid)}</span>`, s: `Booked ${fds(b.date)} — prepare the cost sheet, then Accounts checks it`, a: `<button type="button" class="btn sm" data-act="bkView" data-id="${e(b.id)}" data-tab="cost">Open</button>` })), '');
    const DP = B.filter(bkMine).map(b => { const s = bkPst(b); return { b, s, p: s < 5 ? docPend(b, s + 1) : [] }; }).filter(x => x.p.length).sort((a, c) => String(a.b.date).localeCompare(String(c.b.date)));
    put('docs', 'Bookings waiting for documents', DP.map(x => ({ tone: docLate(x.b) ? 'bad' : 'warn', t: `${w9Lnk('bkView', x.b.id, e(x.b.unit + ' · ' + x.b.cust), ' data-tab="docs"')}<span class="sm muted">${pn(x.b.pid)}</span>`, s: `Stage ${x.s + 1} · ${e(PST[x.s])} — ${x.p.length} pending: ${e(x.p.slice(0, 2).map(d => d[1]).join(', '))}${x.p.length > 2 ? '…' : ''}`, a: `<button type="button" class="btn sm" data-act="bkView" data-id="${e(x.b.id)}" data-tab="docs">Open</button>` })), DP.length ? goBtn('book', 'bkStSel', 'docs', 'All bookings', DP[0].b.pid) : '');
    /* requests this person sent that wait for someone else */
    const MR = S.approvals.filter(a => a.status === 'Pending' && /^crm/.test(a.kind || '') && String(a.from || '').indexOf(me) === 0 && entOk(a.pid ? P(a.pid) : null));
    put('mr', 'Your requests waiting for approval', MR.map(a => ({ tone: '', t: e(a.t || a.kind), s: `With the ${e(roleTxt(approvalRole(a)))} ${typeof apWait === 'function' ? apWait(a.id) : ''}` })), '');
  }
  if (acc || md || sm) {
    const OD = B.map(b => ({ b, F: bkFig(b) })).filter(x => x.F.od > 1).sort((a, c) => c.F.od - a.F.od);
    if (acc) {
      const PR = S.receipts.filter(x => x.st === 'Provisional' && B.some(b => b.id === x.bid)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
      put('chq', 'Cheques to clear', PR.map(x => { const b = BK(x.bid); return { tone: diff(x.date, TODAY) > +CS.chqAlert ? 'bad' : 'warn', t: `<b>${inr(x.amt)}</b> <span class="sm muted">${e(x.mode || '')} · ${e(x.id)}</span>`, s: `${e(b.cust)} · ${e(b.unit)}${pn(b.pid)} · received ${fds(x.date)}`, a: `<button type="button" class="btn sm" data-act="rcClear" data-id="${e(x.id)}">Cleared</button><button type="button" class="btn sm" data-act="rcBounce" data-id="${e(x.id)}">Bounced</button>` }; }), PR.length ? goBtn('coll', '', '', 'Collections', BK(PR[0].bid).pid) : '');
      const DR = PS.map(p => ({ p, n: toRaise(p.id).length })).filter(x => x.n);
      put('dem', 'Demand letters to raise', DR.map(x => ({ tone: 'warn', t: `<b>${e(x.p.short)}</b>`, s: `${x.n} demand letter${x.n === 1 ? '' : 's'} ready — milestones reached as per the verified progress`, a: `<button type="button" class="btn sm" data-act="demRaise" data-pid="${x.p.id}">Raise</button>` })), '');
      const BP = CL('crmBrkPay').filter(x => x.st === 'Approved' && pids.has(x.pid));
      put('brk', 'Brokerage to pay', BP.map(x => { const b = BK(x.bid) || {}, br = CL('crmBrokers').find(y => y.id === x.broker) || {}; return { tone: 'warn', t: `<b>${inr(x.amt)}</b> to ${e(br.name || 'broker')}`, s: `${e(b.unit || '')} · ${e(b.cust || '')}${pn(x.pid)} — approved`, a: `<button type="button" class="btn sm" data-act="brkPay" data-id="${e(x.bid)}">Mark paid</button>` }; }), '');
    }
    const odRows = list => list.map(x => { const c = (x.b.cfu || []).slice(-1)[0]; return { tone: 'bad', t: `${w9Lnk('bkView', x.b.id, e(x.b.unit + ' · ' + x.b.cust), ' data-tab="soa"')}<span class="sm muted">${pn(x.b.pid)}</span>`, s: `<b class="w9bad">${inr(x.F.od)}</b> overdue · ${e(w9Worst(x.F))} days${c ? ' · last follow-up ' + fds(c.date) + (c.exp ? ', promised ' + fds(c.exp) : '') : ' · no follow-up yet'}`, a: w9Tel(x.b.phone) + `<button type="button" class="btn sm" data-act="bkFollow" data-id="${e(x.b.id)}">Log follow-up</button>` }; });
    if (md) { const k90 = BUCKETS.slice(4); put('od', 'Dues in the oldest ageing buckets', odRows(OD.filter(x => k90.some(k => x.F.bk[k] > 1))), OD.length ? goBtn('coll', '', '', 'Collections', OD[0].b.pid) : ''); }
    else put('od', 'Overdue — call today', odRows(OD), OD.length ? goBtn('coll', '', '', 'Collections', OD[0].b.pid) : '');
    if (md || sm) { const AL = B.filter(b => !b.agr && diff(b.date, TODAY) > +CS.agrDays).sort((a, b) => String(a.date).localeCompare(String(b.date)));
      put('agr', 'Agreements to Sell overdue', AL.map(b => ({ tone: 'bad', t: `${w9Lnk('bkView', b.id, e(b.unit + ' · ' + b.cust), ' data-tab="legal"')}<span class="sm muted">${pn(b.pid)}</span>`, s: `Booked ${fds(b.date)} — ${diff(b.date, TODAY)} days ago; the agreement is due within ${e(String(CS.agrDays))} days`, a: `<button type="button" class="btn sm" data-act="bkView" data-id="${e(b.id)}" data-tab="legal">Open</button>` })), ''); }
  }
  const order = se ? ['calls', 'vis', 'hold', 'na', 'csp', 'docs', 'mr'] : sm ? ['ap', 'calls', 'vis', 'na', 'csp', 'docs', 'agr', 'od', 'hold', 'mr'] : acc ? ['ap', 'chq', 'dem', 'brk', 'od'] : md ? ['ap', 'od', 'agr'] : ['ap'];
  const got = order.filter(k => C[k]);
  let html = got.length ? `<div class="w9work">${got.map(k => C[k]).join('')}</div>` : `<div class="card"><div class="bd w9empty"><b>Nothing is waiting for you right now.</b><p class="sm muted">Calls, visits, approvals, documents and payments appear here as they fall due.</p>${sales ? `<div class="row" style="gap:6px;justify-content:center">${goBtn('pipe', '', '', 'Leads')}${goBtn('inv', '', '', 'Units')}</div>` : ''}</div></div>`;
  if (md && salesDashOk()) html += card('Sales dashboard', '<p class="sm muted" style="margin:0">Conversion, lead sources, marketing spend against budget and documents in process.</p>', `<button type="button" class="btn sm" data-act="salesSec" data-v="dash">Open the dashboard</button>`);
  if (sales && typeof lTgtHtml === 'function') html += PS.map(p => lTgtHtml(p.id)).join('');
  return { html, n };
}
/* how many things wait for this person (the phone bar badge) */
function w9Count() {
  try { const me = meName(), pids = new Set(crmPids().map(p => p.id)); const L = S.leads.filter(l => pids.has(l.pid) && l.owner === me), ids = new Set(L.map(l => l.id));
    return pendingFor(S.role).filter(a => /^crm/.test(a.kind || '')).length + L.filter(slaLate).length + fuAll().filter(f => f.st === 'Open' && f.date <= TODAY && ids.has(f.lead)).length; } catch (x) { return 0; }
}

/* ---------- E. Leads: status chips with a neutral selected state, one "narrow down" list for stages and checks ---------- */
leadsTab = (o => pid => {
  let h = o(pid); if (S.ent !== 'INH') return h;
  const tg = typeof lTgtHtml === 'function' ? lTgtHtml(pid) : ''; if (tg) h = h.replace(tg, ''); /* the target card is on My work */
  const cur = S.crmLView || 'Active', CHIPS = ['Active', 'Awaiting approval', 'Rescheduled 3+', 'Nurture', 'Lost', 'Won', 'All'];
  const NARROW = ['New', 'Contacted', 'Qualified', 'Visit Scheduled', 'Visited', 'Negotiation', 'No next action', 'First call due', 'Can be marked Lost'];
  const chipOn = CHIPS.includes(cur) ? cur : 'Active';
  h = h.replace(/<button type="button" class="btn sm (?:pri)?" data-act="crmLV" data-v="([^"]*)">/g, (m, v) => `<button type="button" class="btn sm${v === e(chipOn) ? ' sel' : ''}" aria-pressed="${v === e(chipOn)}" data-act="crmLV" data-v="${v}">`);
  const cnt = x => leadRows(pid, x, '', '').length;
  const sel = `<select data-bind="crmLView" aria-label="Narrow down by stage or check"><option value="${e(chipOn)}"${NARROW.includes(cur) ? '' : ' selected'}>Any stage</option>${NARROW.map(x => `<option value="${e(x)}"${x === cur ? ' selected' : ''}>${e(lsl(x))} · ${cnt(x)}</option>`).join('')}</select>`;
  h = h.replace(/<select data-bind="crmLView"[^>]*>[\s\S]*?<\/select>/, sel);
  h = h.replace(/<button class="btn sm (pri)?" data-act="crmBoard" data-v="(list|board)">/g, (m, p1, v) => `<button type="button" class="btn sm${p1 ? ' sel' : ''}" aria-pressed="${!!p1}" data-act="crmBoard" data-v="${v}">`);
  const late = cur === 'First call due' ? 0 : S.leads.filter(l => l.pid === pid && leadSeen(l) && slaLate(l)).length;
  return (late ? `<div class="w9alert"><span><b>${late} lead${late === 1 ? ' is' : 's are'} waiting for the first call</b> — it is due within ${e(String(CSET().slaHrs))} hours of the enquiry.</span><button type="button" class="btn sm" data-act="crmLV" data-v="First call due">Show ${late === 1 ? 'it' : 'them'}</button></div>` : '') + h;
})(leadsTab);

/* ---------- F. Follow-ups: overdue first, one line of figures, "Start calling" ---------- */
fuTab = function (pid) {
  const all = fuAll(pid), open = all.filter(f => f.st === 'Open'), rmax = +CSET().reschMax, fa = +CSET().fuAlert;
  const doneToday = all.filter(f => f.st === 'Done' && f.done && String(f.done.at).slice(0, 10) === TODAY);
  const custDone = all.filter(f => f.st === 'Done' && f.src === 'Customer requested' && f.done); const hon = custDone.filter(f => String(f.done.at).slice(0, 10) <= f.date).length;
  const byTime = (a, b) => (a.src === 'Customer requested' ? 0 : 1) - (b.src === 'Customer requested' ? 0 : 1) || String(a.time).localeCompare(String(b.time));
  const views = { Overdue: open.filter(f => f.date < TODAY).sort((a, b) => a.date.localeCompare(b.date)), Today: open.filter(f => f.date === TODAY).sort(byTime), Upcoming: open.filter(f => f.date > TODAY).sort((a, b) => a.date.localeCompare(b.date)),
    'Customer requested': open.filter(f => f.src === 'Customer requested').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), 'Self-scheduled': open.filter(f => f.src === 'Self-scheduled').sort((a, b) => a.date.localeCompare(b.date)),
    'Rescheduled 3+': open.filter(f => f.resch.length >= rmax).sort((a, b) => b.resch.length - a.resch.length), Completed: all.filter(f => f.st === 'Done' && f.done).sort((a, b) => String(b.done.at).localeCompare(String(a.done.at))).slice(0, 100) };
  let lst = S.crmFuView; if (!views[lst]) lst = views.Overdue.length ? 'Overdue' : 'Today'; const R = views[lst];
  const stat = f => f.st === 'Done' ? pill('Done', 'good') : f.date < TODAY ? pill('Overdue (' + diff(f.date, TODAY) + ' d)', 'bad') : f.date === TODAY ? pill('Today', 'warn') : pill('Upcoming');
  const od = views.Overdue.length, odLate = views.Overdue.filter(f => diff(f.date, TODAY) > fa).length;
  const stats = `<div class="w9stats"><span${od ? ' class="bad"' : ''}>Overdue <b>${od}</b>${odLate ? ` · ${odLate} over ${fa} days (Sales Manager alerted)` : ''}</span><span>Due today <b>${views.Today.length}</b>${views.Today.length ? ' · ' + views.Today.filter(f => f.src === 'Customer requested').length + ' customer-requested' : ''}</span><span>Done today <b>${doneToday.length}</b></span><span>Customer call-backs kept on the day <b>${custDone.length ? pct(hon / custDone.length * 100) : '—'}</b></span><span>Rescheduled ${rmax}+ times <b>${views['Rescheduled 3+'].length}</b></span></div>`;
  const first = /^(Overdue|Today|Customer requested)$/.test(lst) && R.find(f => f.st === 'Open' && LEADOF(f.lead));
  const start = first ? `<button type="button" class="btn pri" data-act="leadView" data-id="${e(first.lead)}">Start calling — ${e(LEADOF(first.lead).name)}</button>` : '';
  return stats + `<div class="w9bar-row">${tabsHtml(lst, Object.keys(views).map(k => [k, `${e(lsl(k))} · ${views[k].length}`]), 'crmFuList')}${start}</div>` + card(`${e(lsl(lst))} · ${R.length}`, table([
      { t: 'Lead', f: f => { const l = LEADOF(f.lead); return `<b>${e(l ? l.name : f.lead)}</b><div class="sm muted">${e(l ? l.phone : '')}</div>`; } },
      { t: 'Assigned to', f: f => `<span class="sm">${e(f.owner || '—')}</span>` }, { t: 'Stage', f: f => { const l = LEADOF(f.lead); return l ? `<span class="sm">${e(lsl(lStage(l)))}</span>` : ''; } },
      { t: 'Call-back date', f: f => `<b>${fds(f.date)}</b> <span class="sm muted">${e(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][D(f.date).getUTCDay()])}</span>` }, { t: 'Time slot', f: f => `<span class="sm">${e(f.time || f.slot || '—')}</span>` },
      { t: 'Type / source', f: f => `<span class="sm">${e(f.type)} · ${e(f.src)}</span>` }, { t: 'Purpose / last remark', f: f => `<span class="sm">${e(f.purpose || '')}${f.st === 'Done' && f.done.out ? ' → ' + e(f.done.out) : ''}</span>` },
      { t: 'Resch.', num: 1, f: f => f.resch.length ? (f.resch.length >= rmax ? `<b class="w9bad">${f.resch.length}</b>` : f.resch.length) : '0' }, { t: 'Status', f: stat },
      { t: '', f: f => { const l = LEADOF(f.lead); if (!l || f.st !== 'Open') return ''; return `<span class="row" style="gap:4px;flex-wrap:nowrap"><a class="btn sm" href="tel:${e(l.phone)}" title="Call">Call</a><a class="btn sm" href="https://wa.me/91${digits(l.phone)}" target="_blank" rel="noopener" title="WhatsApp">WA</a><button type="button" class="btn sm" data-act="leadLog" data-id="${e(l.id)}">Log outcome</button>${f.virtual ? '' : `<button type="button" class="btn sm" data-act="fuResch" data-id="${e(f.id)}">Reschedule</button>`}</span>`; } }], R, { click: f => `data-act="leadView" data-id="${e(f.lead)}"`, empty: lst === 'Overdue' ? 'Nothing overdue.' : 'Nothing in this list.' }), `<span class="sm muted">a follow-up closes when an outcome is logged on the lead</span>`, true) +
    rule('<b>Rules.</b> Outcome “Call-back requested” needs the date the customer gave (not in the past); it is listed under Customer requested. Not attempted by the end of the day → Overdue; overdue more than ' + fa + ' days → alert to the Sales Manager; rescheduled ' + rmax + ' or more times → flagged for review (both set in Setup → Rules).');
};

/* ---------- G. Units: one legend entry per status, colours that mean one thing each ---------- */
crmInv = function (pid) { const U = S.units[pid] || []; const floors = [...new Set(U.map(u => u.floor))].sort((a, b) => b - a);
  const col = s => ({ Available: 'av', Hold: 'hd', Booked: 'bk', Agreement: 'ag', Registered: 'ag', 'Sale Deed': 'rg', Possession: 'ps', 'Not released': 'nr', 'Not for Sale': 'nf' }[s] || 'nr');
  const leg = []; ['Available', 'Hold', 'Booked', 'Agreement', 'Registered', 'Sale Deed', 'Possession', 'Not for Sale', 'Not released'].forEach(s => { const c = U.filter(u => u.status === s).length; if (!c) return; const l = uSt(s), g = leg.find(x => x.l === l); if (g) g.n += c; else leg.push({ l, n: c, c: col(s) }); });
  return `<div class="invleg">${leg.map(x => `<span><i class="unit ${x.c}"></i>${e(x.l)} · ${x.n}</span>`).join('')}</div><div class="invgrid">${floors.map(f => `<div class="invrow"><span class="invf">${f ? 'Floor ' + f : U.every(x => !x.floor) ? 'Plots' : 'Ground'}</span><div class="invu">${U.filter(u => u.floor === f).map(u => `<button class="unit ${col(u.status)}" data-act="unitView" data-pid="${pid}" data-no="${u.no}" title="${e(u.no + ' · ' + u.type + ' · ' + uSt(u.status))}"><b>${e(noPos(u.no))}</b><small>${e(u.type.replace(' BHK', 'BHK').replace(' row house', ' RH').replace(/^Penthouse$/i, 'PH').replace(/^Duplex$/i, 'DPX'))}</small></button>`).join('')}</div></div>`).join('')}</div>`; };
/* the sales bar: sold in slate, on hold in amber, available in green (as on the unit grid) */
spjBar = function (F, h) { if (!F.n) return ''; const w = x => (x / F.n * 100).toFixed(2) + '%'; const av = +F.av || 0;
  return `<div style="display:flex;height:${h || 8}px;border-radius:999px;overflow:hidden;background:var(--line2)" role="img" aria-label="${F.sold} of ${F.n} units sold, ${F.hold} on hold${F.av != null ? ', ' + av + ' available' : ''}">${F.sold ? `<i style="width:${w(F.sold)};background:var(--w9-s3,var(--good))"></i>` : ''}${F.hold ? `<i style="width:${w(F.hold)};background:var(--warn)"></i>` : ''}${av ? `<i style="width:${w(av)};background:var(--good)"></i>` : ''}</div>`; };
spjSum = (o => pid => o(pid).replace(/background:var\(--good\)(;vertical-align:-1px;margin-right:5px"><\/i>Sold )/, 'background:var(--w9-s3,var(--good))$1').replace(/background:var\(--line2\)(;vertical-align:-1px;margin-right:5px"><\/i>Available )/, 'background:var(--good)$1'))(spjSum);

/* ---------- H. Bookings: search, stage chips, one line per booking with its next step ---------- */
bookTab = function (pid) {
  const A = S.bookings.filter(b => b.pid === pid && !b.cancel && bkSeen(b)).slice().reverse(), C = S.bookings.filter(b => b.pid === pid && b.cancel && bkSeen(b));
  const q = String(S.bkQ || '').trim().toLowerCase(); const Q = q ? A.filter(b => (b.cust + ' ' + b.unit + ' ' + b.id + ' ' + (b.phone || '')).toLowerCase().includes(q)) : A;
  const X = Q.map(b => { const s = bkPst(b); return { b, s, F: bkFig(b), pend: s < 5 ? docPend(b, s + 1).length : 0 }; });
  const CH = [['all', 'All', () => true], ['docs', 'Documents pending', x => x.pend > 0], ['pre', 'Before agreement', x => x.s < 2], ['agr', 'Agreement registered', x => x.s >= 2 && x.s < 4], ['deed', 'Sale deed & possession', x => x.s >= 4], ['od', 'Overdue', x => x.F.od > 1]];
  let cur = S.bkStSel; if (!CH.some(c => c[0] === cur)) cur = 'all'; const R = X.filter(CH.find(c => c[0] === cur)[2]);
  const bar_ = `<div class="row w9filt">${CH.map(([k, l, f]) => `<button type="button" class="btn sm${k === cur ? ' sel' : ''}" aria-pressed="${k === cur}" data-act="w9BkSt" data-v="${k}">${e(l)} · ${X.filter(f).length}</button>`).join('')}<span style="flex:1"></span><input type="text" id="w9bkq" data-bind="bkQ" value="${e(S.bkQ || '')}" placeholder="Search customer, unit, mobile" aria-label="Search bookings"></div>`;
  const tb = table([
    { t: 'Unit', f: x => { const u = UNITOF(x.b) || {}; return `<b>${e(x.b.unit)}</b><div class="sm muted">${e(u.type || '')}${u.type ? ' · ' : ''}booked ${fds(x.b.date)}</div>`; } },
    { t: 'Customer', f: x => `<b>${e(x.b.cust)}</b><div class="sm muted">${e(x.b.phone || '')}</div>` },
    { t: 'Stage', f: x => `${w9Mini(x.s)}<div class="sm">${x.s >= 5 ? 'All five stages closed' : `${x.s + 1} of 5 · ${e(PST[x.s])}`}</div>${x.pend ? `<div class="sm w9warn">${x.pend} document${x.pend > 1 ? 's' : ''} pending</div>` : ''}` },
    { t: 'Balance due', num: 1, f: x => `<b>${inr(Math.max(0, x.F.bal))}</b>${x.F.od > 1 ? `<div class="sm w9bad">${inr(x.F.od)} overdue</div>` : `<div class="sm muted">of ${inr(x.F.contract)}</div>`}` },
    { t: 'Next step', f: x => { if (x.s >= 5) return '<span class="sm muted">—</span>'; const nx = bkNeeds(x.b).items.find(i => !i.ok); return `<span class="sm">${nx ? e(nx.t) : 'Ready to close stage ' + (x.s + 1)}</span>`; } }],
    R.length > 25 && !S.bkAllOpen ? R.slice(0, 25) : R, { click: x => `data-act="bkView" data-id="${x.b.id}"`, empty: q ? 'No booking matches the search.' : leadOwnOnly() && !A.length ? 'No bookings of your customers yet — a booking made from one of your leads shows here.' : 'No bookings in this view.' });
  const more = R.length > 25 ? `<div class="w9foot"><span class="sm muted">${S.bkAllOpen ? 'All ' + R.length + ' shown' : 'The latest 25 of ' + R.length + ' — search or pick a view to find one'}</span><button type="button" class="btn sm" data-act="w9BkAll">${S.bkAllOpen ? 'Show the latest 25' : 'Show all ' + R.length}</button></div>` : '';
  return bar_ + card(`Bookings · ${R.length}`, tb + more, `<span class="sm muted">click a booking for the customer file</span>`, true) +
    (C.length ? w9Fold(`Cancelled bookings · ${C.length}`, table([{ t: 'Booking', f: b => code(b.id) }, { t: 'Customer', f: b => e(b.cust) }, { t: 'Unit', f: b => e(b.unit) }, { t: 'Cancelled', f: b => fds(b.cancel.date) }, { t: 'Refund', num: 1, f: b => inr(b.cancel.refund || 0) }], C, { click: b => `data-act="bkView" data-id="${b.id}"` })) : '');
};

/* ---------- I. Demands: ready to raise → overdue → raised, not yet due; the plan and the register folded ---------- */
demTab = function (pid) {
  const { go, hold } = raiseSplit(pid), CS = CSET(); const Bs = new Set(S.bookings.filter(b => b.pid === pid && bkSeen(b)).map(b => b.id)); const D_ = S.demands.filter(d => Bs.has(d.bid));
  const pl = crmPlans()[planIdFor(pid)] || PLAN_DEF.CLP, W = S.wbs[pid];
  const grp = {}; go.forEach(({ b, k }) => { const n = (bkPlan(b).st[k] || {}).n || 'Stage ' + (k + 1); const g = grp[n] = grp[n] || { n, c: 0, amt: 0 }; g.c++; g.amt += +stAmt(b, k) || 0; });
  const ready = go.length ? card(`Ready to raise · ${go.length} demand letter${go.length === 1 ? '' : 's'}`, table([{ t: 'Milestone reached', f: g => `<b>${e(g.n)}</b>` }, { t: 'Bookings', num: 1, f: g => g.c }, { t: 'Amount before GST', num: 1, f: g => inr(g.amt) }], Object.values(grp)) + `<p class="sm muted" style="margin:10px 16px 12px">Milestones reached as per the verified WBS progress. Each letter is due ${e(String(CS.credit))} days from its date; the preview lets you untick any letter.</p>`, `<button type="button" class="btn pri" data-act="demRaise" data-pid="${pid}">Raise ${go.length} demand letter${go.length === 1 ? '' : 's'}</button>`, true)
    : `<div class="w9okl">${pill('All demands raised', 'good')}<span class="sm muted">Nothing new to raise — milestones are checked against the verified WBS progress.</span></div>`;
  const held = hold.length ? rule(`<b>${hold.length} demand${hold.length === 1 ? ' is' : 's are'} held back</b> — the booking has no registered Agreement to Sell yet, and RERA allows at most ${e(String(CS.reraPct))}% of the price before it. ${hold.length === 1 ? 'It is' : 'They are'} raised once the agreement is registered.`) : '';
  const cols = [{ t: 'Customer / unit', f: d => { const b = BK(d.bid); return b ? `<b>${e(b.cust)}</b><div class="sm muted">${e(b.unit)} · ${e(d.id)}</div>` : code(d.id); } }, { t: 'Milestone / charge', f: d => `<span class="sm">${e(dmName(d))}</span>` }, { t: 'Amount + GST', num: 1, f: d => inr(d.amt + (d.gst || 0)) },
    { t: 'Due', f: d => fds(d.due) }, { t: 'Days overdue', num: 1, ml: 'Overdue', f: d => d.due < TODAY && demStatus(d).bal > 1 ? `<b class="w9bad">${diff(d.due, TODAY)}</b>` : '—' }, { t: 'Balance', num: 1, f: d => { const s = demStatus(d); return `<b>${inr(s.bal)}</b>${s.part ? '<div class="sm muted">part paid</div>' : ''}`; } },
    { t: '', f: d => `<span class="row" style="gap:4px;flex-wrap:nowrap"><button type="button" class="btn sm" data-act="bkView" data-id="${d.bid}" data-tab="dem">Open</button><button type="button" class="btn sm" data-act="demLetter" data-id="${d.id}">PDF</button></span>` }];
  const od = D_.filter(d => demStatus(d).st === 'Overdue').sort((a, b) => String(a.due).localeCompare(String(b.due)));
  const due = D_.filter(d => demStatus(d).st === 'Due').sort((a, b) => String(a.due).localeCompare(String(b.due)));
  const odCard = od.length ? card(`Overdue · ${od.length}`, table(cols, od.slice(0, 25)), `<span class="sm muted">oldest first${od.length > 25 ? ' · first 25 — Collections has every customer' : ''}</span>`, true) : '';
  const dueCard = due.length ? card(`Raised, not yet due · ${due.length}`, table(cols, due.slice(0, 10)), due.length > 10 ? '<span class="sm muted">the next 10 by due date</span>' : '', true) : '';
  const planT = table([{ t: 'Stage', f: s => `<b>${e(s.n)}</b>` }, { t: '%', num: 1, f: s => s.fixed ? inr(s.fixed) : s.pct + '%' }, { t: 'Falls due', f: s => s.trig === 'wbs' ? `${code(s.g)} ${e(((W && W.els.find(x => x.c === s.g)) || {}).n || '')} at ${s.gp}%` : s.trig === 'agreement' ? 'Agreement (booking + ' + CS.agrDays + ' days)' : 'At booking' },
    { t: 'Progress', f: s => { if (s.trig !== 'wbs') return '—'; const g = gPct(pid, s.g); return `<div style="min-width:150px">${bar(s.gp > 0 ? Math.min(100, g / s.gp * 100) : 100)}<span class="sm muted">${pct(g)} done · needs ${s.gp}%</span></div>`; } }, { t: 'Reached', f: s => planReached(pid, s) ? pill('Reached', 'good') : pill('Not yet') }], pl.st);
  const reg = D_.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 150);
  const regT = table([{ t: 'Demand', f: d => `${code(d.id)}<div class="sm muted">${fds(d.date)}</div>` }, { t: 'Customer / unit', f: d => { const b = BK(d.bid); return b ? `<b>${e(b.cust)}</b><div class="sm muted">${e(b.unit)}</div>` : ''; } }, { t: 'Milestone / charge', f: d => `<span class="sm">${e(dmName(d))}</span>` }, { t: 'Amount + GST', num: 1, f: d => inr(d.amt + (d.gst || 0)) }, { t: 'Due', f: d => fds(d.due) },
    { t: 'Status', f: d => { const s = demStatus(d); return pill(s.st + (s.part && s.st !== 'Paid' ? ' (part)' : ''), s.st === 'Paid' ? 'good' : s.st === 'Overdue' ? 'bad' : 'warn') + (s.bal ? `<div class="sm muted">bal ${inr(s.bal)}</div>` : ''); } }, { t: '', f: d => `<button type="button" class="btn sm" data-act="demLetter" data-id="${d.id}">PDF</button>` }], reg, { click: d => `data-act="bkView" data-id="${d.bid}" data-tab="dem"`, empty: 'No demand letters yet.' });
  return ready + held + odCard + dueCard + w9Fold(`Payment plan · ${e(pl.n)} — stages and progress`, planT) + w9Fold(`All demand letters · ${D_.length}${D_.length > 150 ? ' (latest 150)' : ''}`, regT);
};

/* ---------- J. Collections: ageing in one row, cheques to clear, who to call today ---------- */
collTab = function (pid) {
  const B = S.bookings.filter(b => b.pid === pid && !b.cancel && bkSeen(b)), Bs = new Set(B.map(b => b.id)); const F = B.map(b => ({ b, F: bkFig(b) }));
  agSync(); const act = BUCKETS.map((k, i) => agAct(i)); const T = k => F.reduce((s, x) => s + (x.F.bk[k] || 0), 0);
  const age = `<div class="w9age" role="list" aria-label="Ageing">${BUCKETS.map((k, i) => { const v = T(k); return `<div role="listitem" class="w9ag${v > 1 ? (i >= 4 ? ' bad' : i >= 1 ? ' warn' : '') : ''}"><span class="l">${i ? e(k) + ' days late' : e(k)}</span><b>${inr(v)}</b><span class="s" title="${e(act[i])}">${e(act[i])}</span></div>`; }).join('')}</div>`;
  const prov = S.receipts.filter(r => r.st === 'Provisional' && Bs.has(r.bid)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const chq = prov.length ? card(`Cheques to clear · ${prov.length}`, table([{ t: 'Receipt', f: r => `${code(r.id)}<div class="sm muted">${fds(r.date)} · ${e(r.mode)}</div>` }, { t: 'Customer', f: r => { const b = BK(r.bid); return b ? `<b>${e(b.cust)}</b><div class="sm muted">${e(b.unit)}</div>` : ''; } }, { t: 'Amount', num: 1, f: r => inr(r.amt) },
    { t: 'Waiting', f: r => { const d = diff(r.date, TODAY); return `<span class="sm${d > +CSET().chqAlert ? ' w9bad' : ''}">${d} day${d === 1 ? '' : 's'}</span>`; } }, { t: '', f: r => `<span class="row" style="gap:4px;flex-wrap:nowrap"><button type="button" class="btn sm" data-act="rcClear" data-id="${r.id}">Cleared</button><button type="button" class="btn sm" data-act="rcBounce" data-id="${r.id}">Bounced</button></span>` }], prov), '', true) : '';
  const rows = F.filter(x => x.F.od > 1).sort((a, c) => c.F.od - a.F.od);
  const odCard = card(`Overdue — call today · ${rows.length}`, table([
    { t: 'Customer', f: x => `<b>${e(x.b.cust)}</b><div class="sm muted">${e(x.b.unit)} · ${e(bkFund(x.b))}</div>` },
    { t: 'Overdue', num: 1, f: x => `<b class="w9bad">${inr(x.F.od)}</b><div class="sm muted">${e(w9Worst(x.F))} days</div>` },
    { t: 'Last follow-up', f: x => { const c = (x.b.cfu || []).slice(-1)[0]; return c ? `<span class="sm">${fds(c.date)}: ${e(c.note)}${c.exp ? ' · promised ' + fds(c.exp) : ''}</span>` : '<span class="sm muted">none yet</span>'; } },
    { t: 'What to do', f: x => `<span class="sm">${e(act[BUCKETS.indexOf(w9Worst(x.F))] || '')}</span>` },
    { t: '', f: x => `<span class="row" style="gap:4px;flex-wrap:nowrap">${w9Tel(x.b.phone)}<button type="button" class="btn sm" data-act="bkFollow" data-id="${x.b.id}">Log follow-up</button><button type="button" class="btn sm" data-act="bkView" data-id="${x.b.id}" data-tab="soa">Ledger</button></span>` }], rows, { empty: 'Nothing overdue.' }), '', true);
  const soon = F.filter(x => x.F.od <= 1 && x.F.bk[BUCKETS[0]] > 1);
  const soonF = soon.length ? w9Fold(`Falling due soon · ${soon.length}`, table([{ t: 'Customer', f: x => `<b>${e(x.b.cust)}</b><div class="sm muted">${e(x.b.unit)}</div>` }, { t: BUCKETS[0], num: 1, f: x => inr(x.F.bk[BUCKETS[0]]) }, { t: 'What to do', f: () => `<span class="sm">${e(act[0])}</span>` }, { t: '', f: x => `<button type="button" class="btn sm" data-act="bkFollow" data-id="${x.b.id}">Log follow-up</button>` }], soon)) : '';
  const Rc = S.receipts.filter(r => Bs.has(r.bid)).slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 40);
  const rcF = w9Fold(`Latest receipts · ${Rc.length}`, table([{ t: 'Receipt', f: r => `${code(r.id)}<div class="sm muted">${fds(r.date)} · ${e(r.mode)}</div>` }, { t: 'Customer', f: r => { const b = BK(r.bid); return b ? `${e(b.cust)}<div class="sm muted">${e(b.unit)}${r.payer === 'Bank' ? ' · Bank' : ''}</div>` : ''; } }, { t: 'Amount', num: 1, f: r => inr(r.amt) }, { t: 'Status', f: r => pill(r.st || 'Realised', !r.st || r.st === 'Realised' ? 'good' : r.st === 'Provisional' ? 'warn' : 'bad') }, { t: '', f: r => `<button type="button" class="btn sm" data-act="rcView" data-id="${r.id}">Receipt</button>` }], Rc, { empty: 'No receipts.' }));
  return age + chq + odCard + soonF + rcF + rule('<b>Allocation.</b> Each receipt goes to the oldest unpaid demand first (by due date) within its head; one receipt can close several demands and any excess is held as an advance for the next demand. <b>RERA:</b> ' + CSET().reraAcct + '% of every instalment collected goes to the project\'s designated account; before the Agreement to Sell is registered no more than ' + CSET().reraPct + '% of the agreed price is demanded or received.');
};

/* ---------- K. the booking file: four groups instead of nine tabs, with the five stages on top ---------- */
const W9_BK_TABS = [['sum', 'Booking'], ['docs', 'Documents'], ['fund', 'Funding & loan'], ['cost', 'Cost sheet & plan'], ['dem', 'Demands'], ['rc', 'Receipts'], ['soa', 'Ledger & ageing'], ['legal', 'Agreement & possession'], ['req', 'Requests']];
const W9_BK_GRP = [['Booking & documents', ['sum', 'docs']], ['Money', ['dem', 'rc', 'soa', 'cost']], ['Agreement & possession', ['legal']], ['Loan & requests', ['fund', 'req']]];
function w9BkTrack(b) { if (b.cancel) return ''; const s = bkPst(b);
  return `<ol class="w9trk" aria-label="Booking stages">${PST.map((x, i) => `<li class="${i < s ? 'd' : i === s ? 'c' : ''}"${i === s ? ' aria-current="step"' : ''}><span>${i + 1}. ${e(x)}</span></li>`).join('')}</ol>`; }
bkFile = (o => b => {
  let h = o(b); const tab = S.bkFileTab || 'sum'; const old = tabsHtml(tab, W9_BK_TABS, 'bkFileTab'); if (!h.includes(old)) return h;
  const g = W9_BK_GRP.find(x => x[1].includes(tab)) || W9_BK_GRP[0]; const nm = k => (W9_BK_TABS.find(x => x[0] === k) || [k, k])[1];
  const top = `<div class="tabs w9gt" role="tablist" aria-label="Customer file">${W9_BK_GRP.map(x => `<button type="button" role="tab" aria-selected="${x === g}" class="${x === g ? 'on' : ''}" data-act="bkFileTab" data-v="${x[1][0]}">${e(x[0])}</button>`).join('')}</div>`;
  const sub = g[1].length > 1 ? `<div class="w9seg" role="tablist" aria-label="${e(g[0])}">${g[1].map(k => `<button type="button" role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" data-act="bkFileTab" data-v="${k}">${e(nm(k))}</button>`).join('')}</div>` : '';
  return w9BkTrack(b) + h.replace(old, top + sub);
})(bkFile);

/* ---------- L. the lead file: where the lead stands, one main action, rarely used actions under "More" ---------- */
const W9_LT = ['New', 'Contacted', 'Qualified', 'Visit Scheduled', 'Visited', 'Negotiation', 'Won'];
function w9LdTrack(l) { const st = lStage(l), off = st === 'Nurture' || st === 'Lost'; let cur = W9_LT.indexOf(st); if (cur < 0) cur = W9_LT.reduce((m, s, i) => lReached(l, s) ? i : m, 0);
  return `<ol class="w9trk${off ? ' off' : ''}" aria-label="Lead stage">${W9_LT.map((s, i) => `<li class="${i < cur || (st === 'Won' && i === cur) ? 'd' : i === cur && !off ? 'c' : ''}"${i === cur && !off ? ' aria-current="step"' : ''}><span>${e(lsl(s))}</span></li>`).join('')}</ol>${off ? `<div class="sm w9offl">${pill(lsl(st), st === 'Lost' ? 'bad' : 'warn')} <span class="muted">after ${e(lsl(W9_LT[cur]))}</span></div>` : ''}`; }
leadFile = (o => l => {
  let h = o(l); if (S.ent !== 'INH') return h; const id = e(l.id);
  const nb = typeof leadNext === 'function' ? leadNext(l) : ''; const m = /data-act="([^"]+)"/.exec(nb); const nx = m ? m[1] : '';
  const B = { log: `<button class="btn pri" data-act="leadLog" data-id="${id}">Log call / activity</button>`, vis: `<button class="btn" data-act="visNew" data-id="${id}">Schedule visit</button>`, cost: `<button class="btn" data-act="leadCost" data-id="${id}">Cost sheet</button>`, won: `<button class="btn good" data-act="leadWon" data-id="${id}">Won — allot flat</button>`, lost: `<button class="btn bad" data-act="leadLost" data-id="${id}">Lost</button>`, edit: `<button class="btn" data-act="leadEdit" data-id="${id}">Edit details</button>` };
  if (nx) { h = h.replace(B.log, nx === 'leadLog' ? '' : `<button class="btn" data-act="leadLog" data-id="${id}">Log call / activity</button>`); if (nx === 'visNew') h = h.replace(B.vis, ''); if (nx === 'leadCost') h = h.replace(B.cost, ''); if (nx === 'leadWon') h = h.replace(B.won, ''); }
  if (nx === 'bkView') h = h.replace(/<button class="btn pri" data-act="bkView" data-id="[^"]*">Open booking[^<]*<\/button>/, '');
  if (h.includes(B.edit)) { const lost = h.includes(B.lost); h = h.replace(B.lost, '').replace(B.edit, `<details class="w9more"><summary class="btn">More</summary><div class="w9menu">${B.edit}${lost ? `<button class="btn w9danger" data-act="leadLost" data-id="${id}">Mark as Lost</button>` : ''}</div></details>`); }
  return w9LdTrack(l) + h;
})(leadFile);

/* ---------- M. the sales project page: setup order before launch, a lighter top card, "Edit details" ---------- */
SPJ_TABS.forEach(t => { if (t[0] === 'pm') t[1] = 'Payment plan'; });
function w9PrjSteps(pid) { const p = P(pid) || {}, U = (S.units && S.units[pid]) || [];
  const noPrice = U.filter(u => !(+u.rate > 0) || !(+u.carpet > 0)).length, csl = Object.keys(cslOf(pid) || {}).length, own = !!(S.crmCfg && S.crmCfg.csm && S.crmCfg.csm[pid]);
  const pf = (CM('planFor') || {})[pid], pl = crmPlans()[planIdFor(pid)];
  return { det: !!(p.name && p.loc && p.rera && p.start && p.end), units: U.length > 0, n: U.length, prices: U.length > 0 && !noPrice, noPrice, cs: own || csl > 0, own, csl, pm: !!pf, pmName: pl ? pl.n : planIdFor(pid), rel: p.stage >= 6 && U.some(u => u.status !== 'Not released') }; }
const w9PrjReady = pid => { const s = w9PrjSteps(pid); return s.det && s.units && s.prices; };
const w9PrjLine = p => `<div class="sm muted">Construction ${+p.act || 0}% complete${p.fend ? ' · handover ' + fds(p.fend) : ''}${p.stage < 6 ? ' · pre-launch' : ''}</div>`;
const w9PrjSt = p => `<span class="row" style="gap:6px;align-items:center;flex-wrap:nowrap"><span class="sm muted">Construction</span>${spjSt(p)}</span>`;
spjCard = (o => p => o(p).replace(spjSt(p), w9PrjSt(p)).replace(spjLife(p), '').replace(spjNums(p), w9PrjLine(p)))(spjCard);
spjPage = (o => pid => {
  const p = P(pid); if (!p) return o(pid); const keep = SPJ_TABS.slice();
  if (p.stage < 6) { const ord = ['ud', 'cs', 'as', 'pm', 'sum']; SPJ_TABS.sort((a, b) => ord.indexOf(a[0]) - ord.indexOf(b[0])); }
  let h; try { h = o(pid); } finally { SPJ_TABS.length = 0; keep.forEach(x => SPJ_TABS.push(x)); }
  const F = spjFig(pid), t = SPJ_TABS.some(x => x[0] === S.spjTab) ? S.spjTab : 'sum';
  h = h.replace(spjSt(p), w9PrjSt(p)).replace(spjLife(p), '').replace(spjNums(p), w9PrjLine(p));
  if (t === 'sum' && F.n) h = h.replace(`<div class="stack" style="gap:6px"><div class="spread sm"><span><b>Sales</b> · ${F.sold} of ${F.n} units sold · ${F.rem} remaining</span><b>${Math.round(F.sold / F.n * 100)}%</b></div>${spjBar(F)}</div>`, '');
  return h.replace('<details open><summary class="sm" style="cursor:pointer;margin-bottom:6px">Every unit — its price and cost sheet (Assign to change one)</summary>', '<details><summary class="sm" style="cursor:pointer;margin-bottom:6px">Every unit — its price and cost sheet (Assign to change one)</summary>');
})(spjPage);
/* a project before launch opens on the first setup step still to do */
(() => { const o = ACT15.spjOpen; ACT15.spjOpen = d => { o(d); const p = P(d.pid); if (!p || p.stage >= 6) return; const s = w9PrjSteps(d.pid); const t = !s.units || !s.prices ? 'ud' : !s.cs ? 'cs' : !s.pm ? 'pm' : ''; if (t && S.spjTab !== t) { S.spjTab = t; rerender(); } }; })();

/* ---------- N. Setup: a checklist on the left, the chosen part on the right, "Find a setting" ---------- */
const W9_SET = [['company', 'Company details', 'Name, address, GSTIN, logo and the collection bank account'], ['people', 'People & access', 'Sales team, sign-ins, who does what and who approves'], ['projects', 'Projects', 'Units, prices, cost sheets and payment plan of each project'],
  ['plans', 'Payment plans', 'The library of payment plans'], ['rules', 'Rules', 'Leads, holds, discounts, demands, collections and ageing'], ['lists', 'Drop-down lists', 'Lead sources, lost reasons, documents, charges and more'], ['targets', 'Targets', 'Sales targets per person and period']];
const W9_LGRP = [['Leads', ['src', 'groups', 'budget', 'types', 'occ', 'qualReq', 'outcomes', 'vtypes', 'resch', 'slots', 'objections', 'lost']], ['People', ['team']], ['Bookings & handover', ['docs', 'fund', 'poss', 'crCats']], ['Money', ['chg', 'modes', 'bounce', 'ageAct']], ['Marketing & targets', ['spendCat', 'holidays']]];
const W9_CO = [['company', 'Company name', 1], ['address', 'Address', 1], ['phone', 'Phone'], ['email', 'Email'], ['web', 'Website'], ['gstin', 'GSTIN'], ['pan', 'PAN']];
function w9SetStat(k) {
  if (k === 'company') { const s = settingsOf(); const m = ['company', 'address', 'gstin', 'pan'].filter(x => !String(s[x] || '').trim()).length + (String((S.salesCfg || {}).bank || '').trim() ? 0 : 1); return m ? { st: 'todo', t: m + ' to fill' } : { st: 'ok', t: 'Done' }; }
  if (k === 'people') { const g = teamGap().length; return g ? { st: 'todo', t: g + ' not on the team' } : { st: 'ok', t: col0('team').length + ' on the team' }; }
  if (k === 'projects') { const ps = vbProjs(), r = ps.filter(p => w9PrjReady(p.id)).length; return { st: ps.length && r === ps.length ? 'ok' : 'todo', t: ps.length ? `${r} of ${ps.length} ready` : 'none yet' }; }
  if (k === 'plans') return { st: 'ok', t: Object.keys(crmPlans()).length + ' plans' };
  if (k === 'rules') { const d = CRM_DEF.set || {}, c = S.crmCfg && S.crmCfg.set ? SET_LBL.filter(([x]) => d[x] != null && S.crmCfg.set[x] != null && +S.crmCfg.set[x] !== +d[x]).length : 0; return { st: 'ok', t: c ? c + ' changed from the SOP' : 'SOP values' }; }
  if (k === 'lists') { const ed = MASTERS.filter(([x]) => S.crmCfg && S.crmCfg[x]).length; return { st: 'ok', t: MASTERS.length + ' lists' + (ed ? ' · ' + ed + ' edited' : '') }; }
  const n = CL('crmTargets').filter(t => t.st === 'Approved' && t.from <= TODAY && t.to >= TODAY).length; return n ? { st: 'ok', t: n + ' running' } : { st: 'todo', t: 'none running' };
}
const w9MstCard = k => { const M_ = MASTERS.find(x => x[0] === k); if (!M_) return ''; const [, t, c] = M_;
  return card(e(t) + (S.crmCfg && S.crmCfg[k] ? ' <span class="sm muted">· edited</span>' : ''), table(c.map((hd, i) => ({ t: e(hd), f: r => e(String(r[i] == null ? '' : r[i])) })), CM(k), { empty: 'None.' }), isAdm() ? `<button type="button" class="btn sm" data-act="mstEdit" data-k="${k}">Edit</button>` : '', true); };
function w9SetCompany() { const s = settingsOf(), ed = canSee('settings');
  const inp = ([k, l, w]) => `<div class="f${w ? ' w' : ''}"><label for="st-${k}">${l}</label><input id="st-${k}" type="text" value="${e(s[k] ?? '')}" data-set="${k}"${ed ? '' : ' disabled'}></div>`;
  const logo = `<div class="logobox">${s.logo ? `<img src="${s.logo}" alt="Logo">` : '<span class="muted sm">No logo uploaded</span>'}${ed ? `<div class="row"><label class="btn" for="st-logo">Upload logo</label><input id="st-logo" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" data-up="logo" hidden>${s.logo ? '<button type="button" class="btn" data-act="setLogoDel">Remove</button>' : ''}</div>` : ''}</div>`;
  return card('Company details', `<p class="sm muted" style="margin:0 0 12px">Printed on demand letters, allotment letters, receipts and price sheets. ${ed ? 'Each box is saved when you leave it.' : 'Only the administrator changes these.'}</p>${logo}<div class="form" style="margin-top:12px">${W9_CO.map(inp).join('')}</div>`) +
    card('Collection bank account', `<p style="margin:0 0 6px">${e((S.salesCfg || {}).bank || '—')}</p><p class="sm muted" style="margin:0">Printed on every demand letter — customers pay into this account.</p>`, isAdm() ? `<button type="button" class="btn sm" data-act="w9Bank">Edit</button>` : ''); }
function w9SetPeople() { const g = teamGap(), team = new Set(col0('team').map(String));
  const U = (S.users || []).filter(u => u.active && u.name && ['Sales Executive', 'Sales Manager', 'Accounts'].includes(u.role) && (!(u.ents && u.ents.length) || u.ents.includes('INH')));
  const gap = g.length ? card('Not on the Sales team list', `<p class="sm" style="margin:0 0 8px">These people sign in with a sales role but are not on the Sales team list, so leads cannot be assigned to them:</p><ul class="sm" style="margin:0 0 10px 18px">${g.map(u => `<li>${e(u.name)} · ${e(u.role)}</li>`).join('')}</ul>${isAdm() ? '<button type="button" class="btn sm pri" data-act="teamAdd">Add to the Sales team</button>' : '<p class="sm muted" style="margin:0">The Director adds them.</p>'}`) : '';
  const users = card(`Sign-ins with a sales or accounts role · ${U.length}`, table([{ t: 'Name', f: u => `<b>${e(u.name)}</b>` }, { t: 'Role', f: u => e(u.role) }, { t: 'On the Sales team list', f: u => u.role === 'Accounts' ? '<span class="sm muted">not needed</span>' : team.has(u.name) ? '<span class="w9y">✓</span>' : '<span class="w9t">not on the list</span>' }], U, { empty: 'No one signs in with these roles yet.' }), canSee('masters') ? '<a class="btn sm" href="#masters">Manage sign-ins</a>' : '', true);
  return gap + users + w9MstCard('team') + permTab(); }
function w9SetProjects() { const ps = vbProjs(); const mk = (ok, txt) => `<span class="${ok ? 'w9y' : 'w9t'}" aria-hidden="true">${ok ? '✓' : '○'}</span> <span class="sm">${txt}</span>`;
  return card(`Project setup · ${ps.length} project${ps.length === 1 ? '' : 's'}`, table([
    { t: 'Project', f: p => `${w9Lnk('spjOpen', p.id, e(p.name), ` data-pid="${p.id}"`)}<div class="sm muted">${e(p.code)} · ${p.stage >= 6 ? 'launched' : 'pre-launch'}</div>` },
    { t: 'Details', f: p => { const s = w9PrjSteps(p.id); return mk(s.det, s.det ? 'RERA ' + e(p.rera) : !p.rera ? 'RERA no. missing' : 'location or dates missing'); } },
    { t: 'Units', f: p => { const s = w9PrjSteps(p.id); return mk(s.units, s.units ? s.n + ' units' : 'not set up'); } },
    { t: 'Prices', f: p => { const s = w9PrjSteps(p.id); return s.units ? mk(s.prices, s.prices ? 'all priced' : s.noPrice + ' without price or area') : '<span class="sm muted">—</span>'; } },
    { t: 'Cost sheets', f: p => { const s = w9PrjSteps(p.id); return mk(true, s.own ? 'own sheet' + (s.csl ? ' + ' + s.csl + ' more' : '') : s.csl ? s.csl + ' named' : 'company default'); } },
    { t: 'Payment plan', f: p => { const s = w9PrjSteps(p.id); return mk(true, e(s.pmName) + (s.pm ? '' : ' (standard)')); } },
    { t: 'For sale', f: p => { const s = w9PrjSteps(p.id); return mk(s.rel, s.rel ? 'released' : 'not yet'); } },
    { t: '', f: p => `<button type="button" class="btn sm" data-act="spjOpen" data-pid="${p.id}">Open</button>` }], ps, { empty: 'No Vardan project yet.' }), prjCan() ? '<button type="button" class="btn sm pri" data-act="prjNew">+ New project</button>' : '', true) +
    rule('A project is <b>ready</b> when its details (with the RERA number), units and unit prices are in. Cost sheets and the payment plan fall back to the company standard until the project gets its own. Open a project to set up each part.'); }
function w9SetRules() { const st = CSET(), d = CRM_DEF.set || {};
  const val = k => k === '#gst' ? S.salesCfg.gst + '%' : k === '#bank' ? e(S.salesCfg.bank) : e(String(st[k])); const lbl = k => k === '#gst' ? 'GST on instalments (%)' : k === '#bank' ? 'Collection bank account' : e(setLbl(k));
  return rule(`The SOP values are filled in; change one only on a management decision — every change is logged.${isAdm() ? '' : ' Only the Director changes them.'}`) + `<div class="grid g2">${SET_GRP.map(([t, K], i) => card(e(t), `<dl class="kv">${K.map(k => `<dt data-k="${e(k)}">${lbl(k)}</dt><dd data-k="${e(k)}">${val(k)}${k[0] !== '#' && d[k] != null && +st[k] !== +d[k] ? ` <span class="sm muted">· SOP ${e(String(d[k]))}</span>` : ''}</dd>`).join('')}</dl>`, isAdm() ? `<button type="button" class="btn sm" data-act="w9SetGrp" data-g="${i}">Edit</button>` : '')).join('')}</div>`; }
function w9SetLists() { const all = MASTERS.map(m => m[0]); let k = S.lstSel; if (!all.includes(k)) k = all[0];
  const grp = W9_LGRP.map(([g, ks]) => [g, ks.filter(x => all.includes(x))]).concat([['Other', all.filter(x => !W9_LGRP.some(([, ks]) => ks.includes(x)))]]).filter(x => x[1].length); const nm = x => (MASTERS.find(m => m[0] === x) || [x, x])[1];
  const nav = `<div class="w9lnav" role="tablist" aria-label="Drop-down lists">${grp.map(([g, ks]) => `<div class="w9lg">${e(g)}</div>` + ks.map(x => `<button type="button" role="tab" aria-selected="${x === k}" class="${x === k ? 'on' : ''}" data-act="w9Lst" data-v="${x}"><span>${e(nm(x))}</span><small>${CM(x).length}${S.crmCfg && S.crmCfg[x] ? ' · edited' : ''}</small></button>`).join('')).join('')}</div>`;
  const sel = `<label class="w9lsel"><span class="sm muted">List</span><select data-bind="lstSel" aria-label="Drop-down list">${grp.map(([g, ks]) => `<optgroup label="${e(g)}">${ks.map(x => `<option value="${x}"${x === k ? ' selected' : ''}>${e(nm(x))} (${CM(x).length})</option>`).join('')}</optgroup>`).join('')}</select></label>`;
  return `<div class="w9lists">${nav}<div class="w9lmain">${sel}${w9MstCard(k)}</div></div>`; }
function w9SetIndex() { const I = [];
  W9_SET.forEach(([v, t, d]) => I.push({ v, k: '', t, g: d }));
  SET_GRP.forEach(([g, K]) => K.forEach(k => I.push({ v: 'rules', k, t: k === '#gst' ? 'GST on instalments (%)' : k === '#bank' ? 'Collection bank account' : setLbl(k), g: 'Rules · ' + g })));
  MASTERS.forEach(([k, t]) => I.push({ v: 'lists', k, t, g: 'Drop-down lists' }));
  CRM_PERM.forEach(([, t]) => I.push({ v: 'people', k: '', t, g: 'People & access · who does what' }));
  CRM_APK.forEach(([, t]) => I.push({ v: 'people', k: '', t, g: 'People & access · who approves' }));
  W9_CO.forEach(([k, t]) => I.push({ v: 'company', k: 'st-' + k, t, g: 'Company details' })); I.push({ v: 'company', k: '', t: 'Logo', g: 'Company details' });
  Object.values(crmPlans()).forEach(pl => I.push({ v: 'plans', k: '', t: pl.n, g: 'Payment plans' }));
  vbProjs().forEach(p => I.push({ v: 'projects', k: '', t: p.name, g: 'Projects' }));
  return I; }
function w9FindHtml(q) { const qq = q.toLowerCase(); const R = w9SetIndex().filter(x => (x.t + ' ' + x.g).toLowerCase().includes(qq)).slice(0, 12);
  return `<div class="w9fres" aria-label="Settings found">${R.length ? R.map(x => `<button type="button" data-act="w9SetGo" data-v="${x.v}" data-k="${e(x.k)}" data-t="${e(x.t)}"><span>${e(x.t)}</span><small>${e(x.g)}</small></button>`).join('') : '<div class="sm muted" style="padding:10px 12px">Nothing found — try another word.</div>'}</div>`; }
function w9SetTargets(pid) { if (!pid) return '<div class="empty">Targets are set once a project has units for sale.</div>';
  return (crmPids().length > 1 ? `<div class="row" style="margin:0 0 12px;gap:8px;align-items:center"><span class="sm muted">Project</span>${w9Psel(pid)}</div>` : '') + tgtTab(pid); }
function w9Setup(pid) {
  let k = S.setupTab; if (S.salesTab === 'tgt') k = 'targets'; else if (S.salesTab === 'mst' && !W9_SET.some(x => x[0] === k)) k = { lib: 'plans', set: 'rules', lists: 'lists', who: 'people', pm: 'projects', cs: 'projects', csu: 'projects' }[S.mstSubTab] || 'rules';
  const stat = Object.fromEntries(W9_SET.map(([x]) => [x, w9SetStat(x)])); const pick = W9_SET.some(x => x[0] === k);
  if (!pick) k = (W9_SET.find(([x]) => stat[x].st === 'todo') || W9_SET[0])[0];
  const q = String(S.setupQ || '').trim();
  const rail = `<nav class="w9rail" aria-label="Setup"><div class="w9find"><input type="text" id="w9setq" data-bind="setupQ" value="${e(S.setupQ || '')}" placeholder="Find a setting…" aria-label="Find a setting" autocomplete="off"></div>${q.length >= 2 ? w9FindHtml(q) : ''}${W9_SET.map(([x, t, d], i) => { const s = stat[x]; return `<button type="button" class="w9ri${x === k ? ' on' : ''}" data-act="w9SetTab" data-v="${x}"${x === k ? ' aria-current="page"' : ''}><span class="w9n ${s.st}" aria-hidden="true">${s.st === 'ok' ? '✓' : s.st === 'todo' ? '!' : i + 1}</span><span class="w9rt"><b>${e(t)}</b><small>${e(d)}</small></span><span class="sm ${s.st === 'todo' ? 'w9warn' : 'muted'} w9rs">${e(s.t)}</span></button>`; }).join('')}</nav>`;
  const body = k === 'company' ? w9SetCompany() : k === 'people' ? w9SetPeople() : k === 'projects' ? w9SetProjects() : k === 'plans' ? mstLibCard() : k === 'rules' ? w9SetRules() : k === 'lists' ? w9SetLists() : w9SetTargets(pid);
  const cur = W9_SET.find(x => x[0] === k);
  return `<div class="w9setup${pick ? ' pick' : ''}">${rail}<div class="w9panel"><button type="button" class="btn sm w9back" data-act="w9SetTab" data-v="">‹ All of Setup</button><h2 class="w9ph">${e(cur[1])}</h2>${body}</div></div>`;
}

/* ---------- O. the top search finds leads, bookings, Sales & CRM pages and settings, and opens them ---------- */
let w9After = null, w9Hl = null;
gsearch = (o => q => {
  let out = o(q); if (S.ent !== 'INH' || !S.leads || !canSee('sales')) return out; const qq = q.trim().toLowerCase(); if (qq.length < 2) return out;
  out = out.map(x => x.href === '#sales' && /^Booking /.test(x.sub) ? Object.assign({}, x, { href: '#w9:bk:' + encodeURIComponent(x.sub.slice(8)) }) : x);
  const add = (t, sub, href) => { if (out.length < 14 && !out.some(y => y.href === href)) out.push({ t, sub, href }); }; const qd = qq.replace(/\D/g, ''), me = meName(), pids = new Set(crmPids().map(p => p.id));
  S.leads.filter(l => pids.has(l.pid) && leadSeen(l) && ((l.name + ' ' + l.id).toLowerCase().includes(qq) || (qd.length >= 4 && String(l.phone || '').replace(/\D/g, '').includes(qd)))).sort((a, b) => (b.owner === me) - (a.owner === me)).slice(0, 5)
    .forEach(l => add(l.name, `Lead ${l.id} · ${lsl(lStage(l))}${P(l.pid) ? ' · ' + P(l.pid).short : ''}`, '#w9:ld:' + encodeURIComponent(l.id)));
  S.bookings.filter(b => pids.has(b.pid) && bkSeen(b) && (String(b.id).toLowerCase().includes(qq) || (qd.length >= 4 && String(b.phone || '').replace(/\D/g, '').includes(qd)))).slice(0, 3).forEach(b => add(b.cust + ' · ' + b.unit, 'Booking ' + b.id, '#w9:bk:' + encodeURIComponent(b.id)));
  [['work', 'My work'], ['pipe', 'Leads'], ['fu', 'Follow-ups'], ['vis', 'Site visits'], ['inv', 'Units'], ['book', 'Bookings'], ['dem', 'Demand letters'], ['coll', 'Collections'], ['brk', 'Brokers'], ['mkt', 'Marketing'], ['rep', 'Sales reports'], ['prj', 'Projects & units'], ['setup', 'Setup']]
    .filter(([, n]) => n.toLowerCase().includes(qq)).forEach(([k, n]) => add(n, 'Sales & CRM', '#w9:tab:' + k));
  w9SetIndex().filter(x => x.t.toLowerCase().includes(qq)).slice(0, 4).forEach(x => add(x.t, 'Setup · ' + x.g, '#w9:set:' + encodeURIComponent(x.v) + ':' + encodeURIComponent(x.k) + ':' + encodeURIComponent(x.t)));
  return out;
})(gsearch);
function w9GoLink(h, fromHash) {
  const [, kind, a0, b0, c0] = String(h).split(':'); const a = decodeURIComponent(a0 || ''), b = decodeURIComponent(b0 || ''), c = decodeURIComponent(c0 || ''); let after = null;
  if (kind === 'ld') { const l = LEADOF(a); if (!l) return; if (S.units && S.units[l.pid]) S.pf = l.pid; S.salesTab = 'pipe'; after = () => ACT.leadView({ id: a }); }
  else if (kind === 'bk') { const x = BK(a); if (!x) return; S.pf = x.pid; S.salesTab = 'book'; after = () => ACT.bkView({ id: a }); }
  else if (kind === 'tab') { if (!SALES_TABN[a]) return; S.salesTab = a; if (a === 'prj') S.spjOpen = ''; }
  else if (kind === 'set') { S.salesTab = 'setup'; S.setupTab = a; S.setupQ = ''; if (a === 'lists' && b) S.lstSel = b; w9Hl = { v: a, k: b, t: c }; }
  else return;
  w9After = after; save(); if (fromHash) return; if (location.hash !== '#sales') location.hash = '#sales'; else render();
}
document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('.gsr a'); if (!a || !/^#w9:/.test(a.getAttribute('href') || '')) return; ev.preventDefault(); ev.stopPropagation();
  document.querySelectorAll('.gsr').forEach(r => { r.hidden = true; }); const g = document.getElementById('gsq'); if (g) { g.value = ''; g.blur(); } w9GoLink(a.getAttribute('href')); }, true);
document.addEventListener('keydown', ev => { if (ev.key !== 'Enter' || !ev.target || ev.target.id !== 'gsq') return; const a = ev.target.parentNode.querySelector('.gsr a'); if (!a || !/^#w9:/.test(a.getAttribute('href') || '')) return; ev.preventDefault(); ev.stopPropagation();
  ev.target.parentNode.querySelector('.gsr').hidden = true; ev.target.value = ''; ev.target.blur(); w9GoLink(a.getAttribute('href')); }, true);
window.addEventListener('hashchange', () => { const h = location.hash || ''; if (!/^#w9:/.test(h)) return; history.replaceState(null, '', '#sales'); w9GoLink(h, true); });

/* ---------- P. the phone bar for the sales roles: My work · Leads · Units · Bookings · More ---------- */
Object.assign(TAB_ICONS, { w9work: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17"/>', w9pipe: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.8-3.2 3.2-5 6-5s5.2 1.8 6 5"/><path d="M16 5a3 3 0 010 6M18 14.6c1.6.8 2.6 2.4 3 4.9"/>',
  w9inv: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>', w9book: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>' });
mobileChrome = (o => (r, myq) => { o(r, myq); if (S.ent !== 'INH' || !['Sales Executive', 'Sales Manager'].includes(S.role) || !canSee('sales')) return;
  const bar = document.getElementById('tabbar'), app = document.getElementById('app'); if (!bar) return; const cur = r === 'sales' ? w9Tab() : '', n = w9Count();
  bar.innerHTML = [['work', 'My work', 'w9work'], ['pipe', 'Leads', 'w9pipe'], ['inv', 'Units', 'w9inv'], ['book', 'Bookings', 'w9book']].map(([k, l, ic]) => `<button type="button" data-act="w9Tab" data-v="${k}" class="${cur === k ? 'on' : ''}"${cur === k ? ' aria-current="page"' : ''}>${svgI(ic)}<span>${l}</span>${k === 'work' && n ? `<i class="tb-cnt">${n > 99 ? '99+' : n}</i>` : ''}</button>`).join('') + `<button type="button" data-act="menu" class="${app && app.classList.contains('navopen') ? 'on' : ''}">${svgI('more')}<span>More</span></button>`;
})(mobileChrome);

/* ---------- Q. after every render: the Sales page look, words, the Ask button, search, highlights ---------- */
const W9_TX = [[/(?:Sales & CRM → )?Settings → Masters → Cost sheets/g, 'Projects & units → the project → Cost sheets'], [/(?:Sales & CRM → )?(?:Settings → )?Masters → Who does what/g, 'Setup → People & access'], [/Sales & CRM → Masters → Sales team/g, 'Setup → People & access'],
  [/Sales & CRM → Settings → Masters/g, 'Sales & CRM → Setup'], [/Settings → Masters/g, 'Setup'], [/Sales & CRM → Masters/g, 'Sales & CRM → Setup'], [/Settings → Targets/g, 'Setup → Targets'], [/\(Settings\)/g, '(Setup → Rules)'], [/\bset in Settings\b/g, 'set in Setup → Rules'], [/\bin Settings\b/g, 'in Setup'],
  [/\b(in|from|as in) Masters\b/g, '$1 Setup'], [/Payment manners/g, 'Payment plans'], [/payment manners/g, 'payment plans'], [/Payment manner/g, 'Payment plan'], [/payment manner/g, 'payment plan'], [/PAYMENT MANNER/g, 'PAYMENT PLAN']];
function w9Txt(root) { if (!root) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const R = /Settings|Masters|manner|MANNER|\(T\d/; const list = []; let n;
  while ((n = w.nextNode())) { const p = n.parentNode; if (!R.test(n.nodeValue) || !p || /^(SCRIPT|STYLE|TEXTAREA|OPTION|INPUT)$/.test(p.nodeName) || (p.closest && p.closest('.qwrap,[contenteditable]'))) continue; list.push(n); }
  list.forEach(t => { let v = t.nodeValue; W9_TX.forEach(([r, s]) => { v = v.replace(r, s); }); if (t.parentNode.closest && t.parentNode.closest('h1,h2,h3,h4')) v = v.replace(/\s*\(T\d+\)/g, ''); if (v !== t.nodeValue) t.nodeValue = v; }); }
function w9Post() {
  const on = route === 'sales' && S.ent === 'INH'; document.body.classList.toggle('w9', on);
  const g = document.getElementById('gsq'); if (g && S.ent === 'INH') g.placeholder = 'Search leads, bookings, projects, modules';
  if (!on) { w9Hl = null; return; }
  const tb = document.querySelector('#top .tbi[data-act="chatOpen"]'); if (tb) { tb.title = 'Ask the assistant'; tb.setAttribute('aria-label', 'Ask the assistant'); tb.innerHTML = '<span class="w9spark" aria-hidden="true">✦</span>'; }
  w9Txt(document.getElementById('work'));
  const s = document.querySelector('#work .w9strip'), o = s && s.querySelector('.w9st.on'); if (o && s.scrollWidth > s.clientWidth + 4) s.scrollLeft = Math.max(0, o.offsetLeft - 12);
  if (w9Hl) { const h = w9Hl; w9Hl = null; let el = null;
    try { el = h.v === 'rules' && h.k ? document.querySelector(`#work dt[data-k="${CSS.escape(h.k)}"]`) : h.v === 'company' && h.k ? document.getElementById(h.k) : h.v === 'lists' ? document.querySelector('#work .w9lmain .card') : h.t ? [...document.querySelectorAll('#work .w9panel td, #work .w9panel dt, #work .w9panel b')].find(x => x.textContent.trim() === h.t) : null; } catch (x) { el = null; }
    if (el) { const r = el.closest('tr') || el; r.classList.add('w9hl'); if (el.tagName === 'DT' && el.nextElementSibling) el.nextElementSibling.classList.add('w9hl'); if (r.scrollIntoView) r.scrollIntoView({ block: 'center' }); if (el.tagName === 'INPUT' && !el.disabled) el.focus(); } }
  if (w9After) { const f = w9After; w9After = null; setTimeout(f, 0); }
}
window.erpPost = (o => () => { if (o) o(); try { w9Post(); } catch (x) { console.error(x); } })(window.erpPost);
/* pop-ups and messages opened on the Sales page use the same words */
let W9_T = 0; new MutationObserver(() => { if (W9_T || route !== 'sales' || S.ent !== 'INH') return; W9_T = requestAnimationFrame(() => { W9_T = 0; document.querySelectorAll('body > .scrim, body > .toast').forEach(w9Txt); }); }).observe(document.body, { childList: true });

/* ---------- actions ---------- */
Object.assign(ACT15, {
  w9Go: d => { if (d.t && SALES_TABN[d.t]) S.salesTab = d.t; if (d.k && /^(crmLView|crmFuView|crmVisView|bkStSel)$/.test(d.k)) S[d.k] = d.v; if (d.pid && S.units && S.units[d.pid]) S.pf = d.pid; if (d.t === 'prj') S.spjOpen = '';
    save(); if (location.hash !== '#sales') location.hash = '#sales'; else render(); if (window.scrollTo) window.scrollTo(0, 0); },
  w9Tab: d => { if (!SALES_TABN[d.v]) return; S.salesTab = d.v; if (d.v === 'prj') S.spjOpen = ''; save(); if (location.hash !== '#sales') location.hash = '#sales'; else render(); if (window.scrollTo) window.scrollTo(0, 0); },
  w9BkSt: d => { S.bkStSel = d.v; rerender(); },
  w9BkAll: () => { S.bkAllOpen = !S.bkAllOpen; rerender(); },
  w9Lst: d => { S.lstSel = d.v; rerender(); },
  w9SetTab: d => { S.salesTab = 'setup'; S.setupTab = d.v || ''; S.setupQ = ''; save(); render(); if (window.scrollTo) window.scrollTo(0, 0); },
  w9SetGo: d => { S.salesTab = 'setup'; S.setupTab = d.v; S.setupQ = ''; if (d.v === 'lists' && d.k) S.lstSel = d.k; w9Hl = { v: d.v, k: d.k || '', t: d.t || '' }; save(); render(); },
  w9SetGrp: d => { if (!isAdm()) return; const g = SET_GRP[+d.g]; if (!g) return; ACT.mstSet({}); const m = document.getElementById('mform'); if (!m) return; const want = g[0].toUpperCase();
    m.querySelectorAll('.bd > .code').forEach(c => { const on = c.textContent.trim() === want; c.style.display = on ? '' : 'none'; const f = c.nextElementSibling; if (f && f.classList.contains('form')) f.style.display = on ? '' : 'none'; if (on) c.style.marginTop = '4px'; });
    const h3 = m.querySelector('header h3'); if (h3) h3.textContent = g[0]; },
  w9Bank: () => { if (!isAdm()) return; modal('Collection bank account', fields([{ k: 'bank', l: 'Bank, branch, account number and IFSC — printed on demand letters', w: 1, v: (S.salesCfg || {}).bank || '' }]), f => {
    const v = String(f.bank || '').trim(); if (!v) { toast('Enter the bank account'); return false; } if (v === S.salesCfg.bank) return; S.salesCfg.bank = v; log('Sales & CRM: collection bank account changed', null, 'Sales'); toast('Bank account saved'); }, 'Save'); },
  w9PrjEdit: d => { if (!prjCan()) { toast('Only the MD or the Sales Manager edits a project'); return; } const p = P(d.pid); if (!p) return;
    modal(`Edit details · ${e(p.code)}`, fields([{ k: 'name', l: 'Project name*', v: p.name, req: 1, w: 1 }, { k: 'short', l: 'Short name* (menus and lists)', v: p.short, req: 1 }, { k: 'loc', l: 'Location', v: p.loc || '' }, { k: 'rera', l: 'RERA registration no.', v: p.rera || '' },
      { k: 'ptype', l: 'Type of project', type: 'select', o: PRJ_TYPES, v: p.ptype || PRJ_TYPES[0] }, { k: 'start', l: 'Start date', type: 'date', v: p.start || '' }, { k: 'end', l: 'Handover date (planned)', type: 'date', v: p.end || '' }]) + '<p class="sm muted" style="margin:10px 0 0">Units, prices, cost sheets and the payment plan are changed in their own tabs. Every change is written to the activity log.</p>', f => {
      const name = String(f.name || '').trim(), short = String(f.short || '').trim(); if (!name || !short) { toast('Enter the project name and short name'); return false; }
      if (f.start && f.end && f.end < f.start) { toast('The handover date cannot be before the start date'); return false; }
      const nv = { name, short: short.slice(0, 40), loc: String(f.loc || '').trim(), rera: String(f.rera || '').trim(), ptype: f.ptype, start: f.start || p.start, end: f.end || p.end };
      const lbl = { name: 'name', short: 'short name', loc: 'location', rera: 'RERA no.', ptype: 'type', start: 'start', end: 'handover' };
      const ch = Object.keys(nv).filter(k => String(nv[k] ?? '') !== String(p[k] ?? '')); if (!ch.length) { toast('Nothing changed'); return; }
      if (ch.includes('end') && (!p.fend || p.fend === p.end)) nv.fend = nv.end;
      log(`Project ${p.code} edited in Sales & CRM: ` + ch.map(k => `${lbl[k]} “${p[k] ?? ''}” → “${nv[k]}”`).join('; '), p.id, 'Sales'); Object.assign(p, nv); toast(p.code + ' updated'); }, 'Save changes'); },
});

/* ---------- R. a Sales Executive works only on their own leads (owner, 13 Dec 2026; the rule is leadSeen in crm.js) ----------
   Lists, counts, search, follow-ups, visits and pickers already leave other people's leads out; this guard also stops a
   lead of someone else being opened or changed from a link (a booking, an old message, a re-enquiry on a lead of another
   person, a lead just assigned to someone else). The Sales Manager and the Director keep every lead. */
['leadView', 'leadEdit', 'leadLog', 'leadLost', 'leadReact', 'leadHold', 'leadCost', 'leadWon', 'visNew', 'csDisc'].forEach(a => {
  const o = ACT15[a]; if (typeof o !== 'function') return;
  ACT15[a] = d => { const l = d && d.id ? LEADOF(d.id) : null; if (!l || leadSeen(l)) return o(d);
    const who = l.owner || 'another person', re = (l.reenq || []).slice(-1)[0];
    toast(re && re.by === meName() && re.at === tsNow() ? `Already a lead — ${l.name} (${l.id}), assigned to ${who}. Added to that lead as a re-enquiry and ${who} is alerted.`
      : l.by === meName() && l.at === tsNow() ? `Lead ${l.id} (${l.name}) added and assigned to ${who} — it is in their list now, not yours.`
      : `${l.name} (${l.id}) is assigned to ${who} — the lead is in their list, not yours. Only ${who} and the Sales Manager can open it.`); };
});
