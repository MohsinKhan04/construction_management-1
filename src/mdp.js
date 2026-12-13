/* ================= My projects — the MD's project-first page (owner, 13 Dec 2026, from a builder / EPC contractor's feedback) =================
   "The MD sees a lot of tabs. He wants: the project list; click a project and see its plan, sales, finance, collections and
   payments to be made, and pick the one he wants to go into."
   - #myprojects: one card per project of the account (progress against plan, sales or billing, to collect, to pay).
   - A click opens the project's five tiles: Project plan · Sales (Vardan) or Order book & billing (Matri) · Finance ·
     Collections · Payments to make. A tile shows its figures below; "Open …" goes to the full page filtered to the project.
   - Every figure comes from the same calculation as the page it links to (pStatus, spjFig, pjFig, dashRec, cbCalc).
   - Payments to make: contractor bills (certified and waiting for payment, in approval, on hold). Material bills are paid in
     Tally; the open purchase orders are shown as committed, not as payable.
   Screen-only keys: S.mypProjTab (open project id — "Tab" so it gets its own link and Back works), S.mypTab (open tile).
   Shown to the MD only; first item of the MD's "Your work". */

const MYP_TILES = [['plan', 'Project plan'], ['sales', 'Sales'], ['fin', 'Finance'], ['coll', 'Collections'], ['pay', 'Payments to make']];
const mypLbl = (k, p) => k === 'sales' && p.ent !== 'INH' ? 'Order book & billing' : (MYP_TILES.find(x => x[0] === k) || [])[1];
const mypGo = (h, t, pid, extra) => canSee(/^#project-/.test(h) ? 'projects' : h.replace(/^#/, '').split('?')[0]) ? `<button type="button" class="btn sm" data-act="mypGo" data-h="${e(h)}" data-pid="${e(pid)}"${extra ? ` data-x="${e(extra)}"` : ''}>${t} ›</button>` : '';
const mypMonth = () => TODAY.slice(0, 7);

/* ---------- figures of one project (one place, used by the card, the tiles and their details) ---------- */
function mypFig(p) {
  const F = { p }, inh = p.ent === 'INH';
  /* plan */
  const st = pStatus(p) || { dims: {} }; F.st = st; F.act = +p.act || 0; F.plan = +p.plan || 0; F.gap = F.act - F.plan; F.ho = hoParts(p);
  F.dpr = S.dprs.filter(x => x.pid === p.id).map(x => x.date).sort().pop() || '';
  F.tasksLate = (S.tasks || []).filter(t => t.pid === p.id && t.due && t.due < TODAY && !/Closed|Done|Cancel/i.test(String(t.st || t.status || ''))).length;
  F.esc = alerts().filter(a => a.pid === p.id); F.crit = F.esc.filter(a => a.sev === 'critical').length;
  /* sales (Vardan) or order book & billing (Matri) */
  if (inh) { let S_ = { n: 0, sold: 0, av: 0, hold: 0, rem: 0 }; try { crmInit(); S_ = spjFig(p.id); } catch (x) { /* no sales data */ }
    const B = (S.bookings || []).filter(b => b.pid === p.id && !b.cancel);
    F.sale = { n: S_.n, sold: S_.sold, av: S_.av, hold: S_.hold, rem: S_.rem, val: B.reduce((s, b) => s + (+b.value || 0), 0), month: B.filter(b => String(b.date || '').startsWith(mypMonth())).length,
      leads: (S.leads || []).filter(l => l.pid === p.id && lOpen(l)).length, newLeads: (S.leads || []).filter(l => l.pid === p.id && String(l.date || '').startsWith(mypMonth())).length,
      visits: (typeof CL === 'function' ? CL('crmVisits') : []).filter(v => v.pid === p.id && v.st === 'Done' && String((v.act && v.act.date) || v.date || '').startsWith(mypMonth())).length }; }
  else { const bills = S.clientBills.filter(b => b.pid === p.id), rv = (+p.value || 0) + (+p.vars || 0), cert = bills.reduce((s, b) => s + (+b.certAmt || 0), 0);
    F.ob = { rv, value: +p.value || 0, vars: +p.vars || 0, cert, left: Math.max(0, rv - cert), bills: bills.length, ra: (S.raBills || []).filter(b => b.pid === p.id && !/Certified|Paid/.test(b.status || '')).length }; }
  /* finance */
  F.fin = pjFig(p);
  /* collections — the dashboard's own calculation, this project's row */
  const R = dashRec(); F.rec = R.rows.find(r => r.p.id === p.id) || { a: 0, b: 0, bal: 0, od: 0 }; F.recItems = R.items.filter(x => x.p.id === p.id);
  /* payments to make — contractor bills */
  const CB = (S.contractorBills || []).filter(b => b.pid === p.id), net = b => Math.round(cbCalc(b).net);
  const due = CB.filter(b => /^Certified/.test(b.status || '') && !b.hold), inAp = CB.filter(b => !/^Certified|Paid|Returned|Rejected/.test(b.status || '') && !b.hold && !/hold/i.test(b.status || '')), hold = CB.filter(b => b.hold || /hold/i.test(b.status || ''));
  const paidM = CB.filter(b => b.status === 'Paid' && String(b.paid || b.paidAt || '').startsWith(mypMonth()));
  F.pay = { due, inAp, hold, paidM, dueAmt: due.reduce((s, b) => s + net(b), 0), apAmt: inAp.reduce((s, b) => s + net(b), 0), holdAmt: hold.reduce((s, b) => s + net(b), 0), paidAmt: paidM.reduce((s, b) => s + Math.round(b.paidAmt || net(b)), 0), net, committed: F.fin.c };
  return F;
}

/* ---------- the list of projects ---------- */
function mypCard(p) {
  const F = mypFig(p), inh = p.ent === 'INH', bar = (a, pl) => `<div class="mypbar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, a))}%"></i><b style="left:${Math.max(0, Math.min(100, pl))}%"></b></div>`;
  const rag = String(F.st.overall || 'G').toLowerCase(), late = F.gap < -5;
  const m = (l, v, s, tone) => `<div class="mypm"><span class="l">${l}</span><b class="${tone || ''}">${v}</b>${s ? `<span class="s">${s}</span>` : ''}</div>`;
  const sale = inh ? m('Sold', F.sale.n ? `${F.sale.sold} / ${F.sale.n}` : '—', F.sale.n ? `${F.sale.av} available` : 'no units yet') : m('Billed', inr(F.ob.cert), F.ob.rv ? Math.round(F.ob.cert / F.ob.rv * 100) + '% of order' : '');
  return `<button type="button" class="card mypc rag-${rag}" data-act="mypOpen" data-pid="${e(p.id)}" aria-label="Open ${e(p.short)}"><div class="spread"><span><b class="mypn">${e(p.short)}</b><span class="sm muted"> · ${e(p.code)}</span></span>${pill(inh ? STAGES[p.stage].inh : STAGES[p.stage].t, rag === 'r' ? 'bad' : rag === 'a' ? 'warn' : rag === 'n' ? '' : 'good')}</div>
    <div class="sm" style="margin:10px 0 4px"><b>${F.act}% done</b> <span class="muted">· plan ${F.plan}%</span>${late ? ` <span style="color:var(--bad)">· ${Math.abs(F.gap)}% behind</span>` : ''}</div>${bar(F.act, F.plan)}
    <div class="mypms">${sale}${m(inh ? 'Received' : 'Collected', inr(F.rec.b), '')}${m('To collect', inr(F.rec.bal), F.rec.od > 0 ? inr(F.rec.od) + ' overdue' : 'nothing overdue', F.rec.od > 0 ? 'bad' : '')}${m('To pay', inr(F.pay.dueAmt), F.pay.inAp.length ? F.pay.inAp.length + ' bill' + (F.pay.inAp.length > 1 ? 's' : '') + ' in approval' : '', F.pay.dueAmt ? 'warn' : '')}</div>
    ${F.crit ? `<div class="sm" style="color:var(--bad);margin-top:8px">⚠ ${F.crit} critical escalation${F.crit > 1 ? 's' : ''}</div>` : ''}</button>`;
}
function mypList() {
  const ps = projs().filter(p => p.stage < 10); const live = ps.filter(p => p.stage >= 4), pre = ps.filter(p => p.stage < 4);
  const T = ps.map(mypFig).reduce((a, F) => { a.coll += F.rec.bal; a.od += F.rec.od; a.pay += F.pay.dueAmt; return a; }, { coll: 0, od: 0, pay: 0 });
  const k = `<div class="kpis">${kpi('Projects', ps.length, live.length + ' on site · ' + pre.length + ' before start')}${kpi('To collect — all projects', inr(T.coll), T.od > 0 ? inr(T.od) + ' overdue' : 'nothing overdue', T.od > 0 ? 'warn' : '')}${kpi('To pay — all projects', inr(T.pay), 'contractor bills certified, not yet paid', T.pay ? 'warn' : '')}${kpi('Waiting for you', pendingFor(S.role).length, 'approvals', pendingFor(S.role).length ? 'warn' : 'good')}</div>`;
  const grid = L => `<div class="grid g3 mypg">${L.map(mypCard).join('')}</div>`;
  return head('My projects', 'Every project on one page. Click a project to see its plan, ' + (S.ent === 'INH' ? 'sales' : 'order book') + ', finance, collections and payments.') + k +
    (live.length ? `<h3 class="myph">On site</h3>` + grid(live) : '') + (pre.length ? `<h3 class="myph">Before start</h3>` + grid(pre) : '') + (ps.length ? '' : '<div class="empty">No project yet.</div>');
}

/* ---------- one project: five tiles and the open one's details ---------- */
function mypTile(k, F) {
  const p = F.p, on = (S.mypTab || 'plan') === k, inh = p.ent === 'INH'; let v = '', s = '', tone = '';
  if (k === 'plan') { v = F.act + '% done'; s = `plan ${F.plan}% · ${F.ho.main}`; tone = F.gap < -10 ? 'bad' : F.gap < -5 ? 'warn' : 'good'; }
  if (k === 'sales') { if (inh) { v = F.sale.n ? `${F.sale.sold} of ${F.sale.n} sold` : 'No units yet'; s = `${F.sale.month} booking${F.sale.month === 1 ? '' : 's'} this month · ${F.sale.leads} open leads`; } else { v = inr(F.ob.rv); s = `billed ${inr(F.ob.cert)} · ${inr(F.ob.left)} to bill`; } }
  if (k === 'fin') { if (!canSee('cost')) return ''; const fb = F.fin; if (!fb.rows.length) { v = 'No budget'; s = 'cost budget not set'; } else if (inh) { v = inr(fb.f); s = `forecast cost · budget ${inr(fb.b)}`; tone = fb.f > fb.b ? 'bad' : 'good'; } else { const fm = fb.rev - fb.f; v = pct(fb.rev ? fm / fb.rev * 100 : 0, 1); s = `forecast margin · ${inr(fm)}`; tone = fm < 0 ? 'bad' : p.margin != null && fm / fb.rev * 100 < p.margin ? 'warn' : 'good'; } }
  if (k === 'coll') { v = inr(F.rec.bal); s = F.rec.od > 0 ? inr(F.rec.od) + ' overdue' : 'nothing overdue'; tone = F.rec.od > 0 ? 'bad' : ''; }
  if (k === 'pay') { v = inr(F.pay.dueAmt); s = `${F.pay.due.length} bill${F.pay.due.length === 1 ? '' : 's'} to pay · ${F.pay.inAp.length} in approval`; tone = F.pay.dueAmt ? 'warn' : ''; }
  return `<button type="button" role="tab" aria-selected="${on}" class="kpi kgo mypt ${tone}${on ? ' on' : ''}" data-act="mypTab" data-v="${k}"><span class="l">${e(mypLbl(k, p))}</span><span class="v">${v}</span><span class="s">${s}</span></button>`;
}
function mypDetail(k, F) {
  const p = F.p, inh = p.ent === 'INH', pid = p.id;
  if (k === 'plan') {
    const dims = ['Schedule', 'Quality', 'Safety', 'Procurement', 'Reporting'].filter(d => F.st.dims[d]);
    return card('Project plan', `<div class="kpis">${kpi('Work done', F.act + '%', 'plan ' + F.plan + '%' + (F.gap ? ' · ' + (F.gap > 0 ? F.gap + '% ahead' : Math.abs(F.gap) + '% behind') : ''), F.gap < -5 ? 'warn' : 'good')}${kpi('Handover', F.ho.main, F.ho.sub || '')}${kpi('Last daily report', F.dpr ? fds(F.dpr) : 'none', F.dpr && F.dpr < addDays(TODAY, -1) ? 'not filed since' : '', F.dpr && F.dpr >= addDays(TODAY, -1) ? 'good' : 'warn')}${kpi('Tasks overdue', F.tasksLate, '', F.tasksLate ? 'warn' : 'good')}</div>` +
      table([{ t: 'Area', f: d => `<b>${e(d)}</b>` }, { t: 'Status', f: d => pill(RAGW[F.st.dims[d].r] || '—', F.st.dims[d].r === 'R' ? 'bad' : F.st.dims[d].r === 'A' ? 'warn' : F.st.dims[d].r === 'N' ? '' : 'good') }, { t: 'Why', f: d => `<span class="sm">${e(F.st.dims[d].t)}</span>` }], dims) +
      (F.esc.length ? `<h4 style="margin:16px 0 8px">Escalations (${F.esc.length})</h4><div class="compactal">${F.esc.slice(0, 5).map(alertRow).join('')}</div>` : ''),
      `<div class="row" style="gap:6px;flex-wrap:wrap">${mypGo('#project-' + pid.toLowerCase(), 'Open project', pid)}${mypGo('#schedule', 'Schedule', pid)}${mypGo('#diary', 'Daily reports', pid)}${mypGo('#tasks', 'Tasks', pid)}</div>`);
  }
  if (k === 'sales') {
    if (inh) { const s = F.sale; const B = (S.bookings || []).filter(b => b.pid === pid && !b.cancel).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6);
      return card('Sales', `<div class="kpis">${kpi('Units sold', s.n ? `${s.sold} / ${s.n}` : '—', s.n ? Math.round(s.sold / s.n * 100) + '% sold' : 'no units set up', s.sold ? 'good' : '')}${kpi('Available', s.av, s.hold + ' on hold')}${kpi('Booked value', inr(s.val), '')}${kpi('This month', s.month + ' booking' + (s.month === 1 ? '' : 's'), s.newLeads + ' new leads · ' + s.visits + ' site visits')}</div>` +
        (B.length ? `<h4 style="margin:0 0 8px">Latest bookings</h4>` + table([{ t: 'Unit', f: b => `<b>${e(b.unit)}</b>` }, { t: 'Customer', f: b => e(b.cust) }, { t: 'Date', f: b => fds(b.date) }, { t: 'Value', num: 1, f: b => inr(b.value) }], B) : '<div class="empty">No booking yet.</div>'),
        `<div class="row" style="gap:6px;flex-wrap:wrap">${mypGo('#sales', 'Open sales of this project', pid, 'spj')}${mypGo('#sales', 'Leads', pid, 'pipe')}</div>`); }
    const o = F.ob, RB = (S.raBills || []).filter(b => b.pid === pid).slice(-5).reverse();
    return card('Order book & billing', `<div class="kpis">${kpi('Order value', inr(o.rv), o.vars ? inr(o.value) + ' + ' + inr(o.vars) + ' variations' : 'no variations')}${kpi('Billed (certified)', inr(o.cert), o.rv ? Math.round(o.cert / o.rv * 100) + '% of order' : '')}${kpi('Still to bill', inr(o.left), '')}${kpi('Bills in progress', o.ra, 'RA bills not yet certified', o.ra ? 'warn' : '')}</div>` +
      (RB.length ? table([{ t: 'RA bill', f: b => `<b>${e(b.no || b.id)}</b>` }, { t: 'Up to', f: b => fds(b.to) }, { t: 'Status', f: b => pill(b.status || '—', /Certified|Paid/.test(b.status || '') ? 'good' : 'warn') }], RB) : ''),
      `<div class="row" style="gap:6px;flex-wrap:wrap">${mypGo('#billing', 'Open billing', pid)}</div>`);
  }
  if (k === 'fin') { if (!canSee('cost')) return ''; return card('Finance', pjMarginHtml(p), `<div class="row" style="gap:6px;flex-wrap:wrap">${mypGo('#cost', 'Open cost control', pid)}</div>`); }
  if (k === 'coll') {
    const r = F.rec, its = F.recItems.slice().sort((x, y) => inh ? y.od - x.od : (y.a.d - x.a.d) || (y.a.bal - x.a.bal));
    const list = inh ? table([{ t: 'Customer', f: x => `<b>${e(x.b.cust)}</b><div class="sm muted">${e(x.b.unit)}</div>` }, { t: 'Overdue', num: 1, f: x => `<b style="color:var(--bad)">${inr(x.od)}</b>` }], its.slice(0, 15), { empty: 'No customer is overdue.' })
      : table([{ t: 'Bill', f: x => `<b>${e(x.bill.id)}</b>${x.bill.period ? `<div class="sm muted">${e(x.bill.period)}</div>` : ''}` }, { t: 'Due', f: x => fds(x.bill.due) }, { t: 'Outstanding', num: 1, f: x => `<b>${inr(x.a.bal)}</b>` }, { t: 'Status', f: x => x.a.d > 0 ? pill(x.a.d + ' days overdue', x.a.d > 60 ? 'bad' : 'warn') : pill('not yet due', 'info') }], its, { empty: 'Every bill is fully received.' });
    return card('Collections', `<div class="kpis">${kpi(inh ? 'Demanded' : 'Certified', inr(r.a), '')}${kpi('Received', inr(r.b), inh ? 'realised receipts' : '')}${kpi('To collect', inr(r.bal), '', r.bal ? 'warn' : 'good')}${kpi('Overdue', inr(r.od), '', r.od > 0 ? 'bad' : 'good')}</div><h4 style="margin:0 0 8px">${inh ? 'Customers with overdue amounts' : 'Bills not fully received'}</h4>` + list,
      `<div class="row" style="gap:6px;flex-wrap:wrap">${inh ? mypGo('#sales', 'Open collections', pid, 'coll') : mypGo('#billing', 'Open billing & collections', pid)}</div>`);
  }
  if (k === 'pay') {
    const P_ = F.pay, row = (b, why) => ({ b, why }), L = P_.due.map(b => row(b, 'to pay')).concat(P_.inAp.map(b => row(b, 'in approval'))).concat(P_.hold.map(b => row(b, 'on hold')));
    return card('Payments to make', `<div class="kpis">${kpi('To pay now', inr(P_.dueAmt), P_.due.length + ' contractor bill' + (P_.due.length === 1 ? '' : 's') + ' certified', P_.dueAmt ? 'warn' : 'good')}${kpi('Coming up', inr(P_.apAmt), P_.inAp.length + ' bill' + (P_.inAp.length === 1 ? '' : 's') + ' in checking / approval')}${kpi('On hold', inr(P_.holdAmt), P_.hold.length ? P_.hold.length + ' bill' + (P_.hold.length === 1 ? '' : 's') + ' held' : 'none', P_.hold.length ? 'bad' : '')}${kpi('Paid this month', inr(P_.paidAmt), P_.paidM.length + ' bill' + (P_.paidM.length === 1 ? '' : 's'))}</div>` +
      table([{ t: 'Contractor', f: x => `<b>${e(x.b.con)}</b><div class="sm muted">${e(x.b.id)}${x.b.period ? ' · ' + e(x.b.period) : ''}</div>` }, { t: 'Status', f: x => pill(x.why === 'to pay' ? 'To pay' : x.why === 'on hold' ? 'On hold' : 'In approval', x.why === 'to pay' ? 'warn' : x.why === 'on hold' ? 'bad' : 'info') + `<div class="sm muted">${e(x.b.hold || x.b.status || '')}</div>` }, { t: 'Net payable', num: 1, f: x => `<b>${inr(P_.net(x.b))}</b>` }], L, { empty: 'No contractor bill is waiting.' }) +
      `<p class="sm muted" style="margin:10px 0 0">Net payable = certified amount less retention, advance recovery and TDS. Material bills are paid through Tally and are not listed here; open purchase and work orders on this project come to <b>${inr(P_.committed)}</b> (committed, from Cost control).</p>`,
      `<div class="row" style="gap:6px;flex-wrap:wrap">${mypGo('#billing', 'Open contractor bills', pid, 'subs')}${mypGo('#procurement', 'Open purchase', pid)}</div>`);
  }
  return '';
}
function mypPage(pid) {
  const p = P(pid); if (!p || !entOk(p)) { delete S.mypProjTab; return mypList(); }
  const F = mypFig(p); let k = S.mypTab || 'plan'; if (k === 'fin' && !canSee('cost')) k = 'plan';
  const tiles = MYP_TILES.map(([t]) => mypTile(t, F)).join('');
  return head(e(p.name || p.short), `${e(p.code)} · ${e(p.loc || '')} · ${e(p.ent === 'INH' ? STAGES[p.stage].inh : STAGES[p.stage].t)}`, `<select data-act="mypPick" aria-label="Another project"><option value="">‹ All projects</option>${projs().map(x => `<option value="${x.id}"${x.id === pid ? ' selected' : ''}>${e(x.short)}</option>`).join('')}</select>`) +
    `<div class="kpis mypts" role="tablist" aria-label="${e(p.short)}">${tiles}</div>` + mypDetail(k, F);
}
V.myprojects = () => { const pid = S.mypProjTab; return pid && P(pid) ? mypPage(pid) : mypList(); };

/* ---------- actions ---------- */
Object.assign(ACT15, {
  mypOpen: d => { if (d.pid) { S.mypProjTab = d.pid; S.mypTab = S.mypTab || 'plan'; } else delete S.mypProjTab; if ((location.hash || '').split('?')[0] !== '#myprojects') location.hash = '#myprojects'; rerender(); window.scrollTo(0, 0); },
  mypTab: d => { S.mypTab = d.v; rerender(); },
  /* opens the full page already filtered to this project */
  mypGo: d => { const p = P(d.pid); if (p) S.pf = p.id; const h = d.h;
    if (h === '#sales' && p) { if (d.x === 'spj') { S.salesTab = 'prj'; S.spjOpen = p.id; S.spjTab = 'sum'; } else if (d.x) { S.salesTab = d.x; S.spjOpen = ''; } }
    if (h === '#billing' && d.x) S.billTab = d.x;
    save(); if (location.hash === h) rerender(); else location.hash = h; }
});
document.addEventListener('change', ev => { const s = ev.target; if (s && s.dataset && s.dataset.act === 'mypPick') { S.mypProjTab = s.value; rerender(); } });

/* only the MD has this page (owner's request); it is the MD's first item and landing page */
canSee = (o => k => k === 'myprojects' ? S.role === 'MD' : o(k))(canSee);
/* the MD lands on My projects when the app opens without a page in the link */
parseRoute = (o => function () { if (!(location.hash || '').replace('#', '') && S.role === 'MD' && ACCT[S.ent]) { try { history.replaceState(history.state, '', '#myprojects'); } catch (x) { /* old browser */ } } return o.apply(this, arguments); })(parseRoute);
if (typeof ROLE_MENU !== 'undefined' && ROLE_MENU.MD && !ROLE_MENU.MD.includes('myprojects')) ROLE_MENU.MD.unshift('myprojects');
