/* ================= Dashboard, simpler (owner, 6 Dec 2026) =================
   Users found the dashboard confusing. It now shows: six tiles that open their details (by project),
   the projects with progress and one status, and "Needs your attention" (your approvals and the escalations
   addressed to you). Site today, cash position and all pending approvals are folded under "More".
   Owner, 25 Dec 2026 — only the Director's dashboard of Matri Globe (dashNew); every other role and Vardan keep the layout above:
   the six tiles in one row without "Details" (a tile still opens its details), then one row of tabs — Projects · Pending approvals ·
   Site today · Needs your attention — showing one list at a time (screen-only S.dashTab); no header buttons, no small print under
   approvals and escalations, no cash position; workers, permits and safe days under Site today each open their details.
   The Site Engineer keeps the "Today" page of focus5.js, which folds this dashboard under "More". */
const _vDashOld = V.dashboard;
const dashNew = () => S.ent === 'EPC' && S.role === 'MD';
const dashDay = () => { let d = addDays(TODAY, -1); if (dow(d) === 0) d = addDays(d, -1); return d; };   // last working day: DPRs are due by 6:30 pm
const dashAct = () => projs().filter(p => p.stage >= 5 && p.stage < 9);
const dashGoBtn = (h, t) => canSee(h.slice(1)) ? `<a class="btn sm" href="${h}">${t}</a>` : '';
const dashTile = (k, l, v, s, tone) => `<button type="button" class="kpi kgo ${tone || ''}" data-act="dashTile" data-k="${k}" aria-label="${e(l)} — show details"><span class="l">${e(l)}</span><span class="v">${v}</span>${s ? `<span class="s">${s}</span>` : ''}${dashNew() ? '' : '<span class="kmore">Details ›</span>'}</button>`;

/* receivables: EPC = client bills; Vardan = customer demands not yet realised */
function dashRec() {
  const out = { tot: 0, od: 0, rows: [], items: [] };
  if (S.ent === 'INH') {
    try { crmInit(); } catch (x) { return out; }
    projs().forEach(p => { const B = (S.bookings || []).filter(b => b.pid === p.id && !b.cancel && bkSeen(b)); if (!B.length) return;
      let dem = 0, rec = 0, od = 0; B.forEach(b => { const F = bkFig(b); dem += F.dem; rec += F.rec; od += F.od; if (F.od > 0.5) out.items.push({ p, b, od: F.od }); });
      out.rows.push({ p, a: dem, b: rec, bal: Math.max(0, dem - rec), od }); });
  } else {
    projs().forEach(p => { const bills = S.clientBills.filter(b => b.pid === p.id); if (!bills.length) return;
      const cert = bills.reduce((s, b) => s + b.certAmt, 0), got = bills.reduce((s, b) => s + b.recAmt, 0); let od = 0, old = 0;
      bills.forEach(b => { const a = ageBand(b); if (!a) return; if (a.d > 0) { od += a.bal; old = Math.max(old, a.d); } out.items.push({ p, bill: b, a }); });
      /* the open balance is the sum of the bills' own balances — the same rows the Receivables Ageing table adds up (a bill paid in excess does not reduce another bill's balance) */
      const open = bills.reduce((s, b) => { const a = ageBand(b); return s + (a ? a.bal : 0); }, 0);
      out.rows.push({ p, a: cert, b: got, bal: open, od, old }); });
  }
  out.tot = out.rows.reduce((s, r) => s + r.bal, 0); out.od = out.rows.reduce((s, r) => s + r.od, 0); return out;
}
const dashDprs = () => { const d = dashDay(); return dashAct().map(p => ({ p, got: S.dprs.find(x => x.pid === p.id && x.date === d), last: S.dprs.filter(x => x.pid === p.id).map(x => x.date).sort().pop() })); };

/* handover dates, labelled (usability review 13 Dec 2026): the contract date and the forecast, both with the year; a forecast
   that has passed, or one earlier than the contract while the schedule is red, is flagged instead of shown as good news */
function hoTxt(p) { const h = hoParts(p); return h.sub ? `${h.main}<div class="sm muted">${h.sub}</div>` : h.main; }
function hoParts(p) {
  if (!p || !p.end) return { main: '—', sub: '' };
  if (p.stage >= 9) return { main: 'Handed over', sub: `contract ${fd(p.end)}` };
  const f = p.fend || p.end, late = diff(p.end, f), sr = (((pStatus(p) || {}).dims || {}).Schedule || {}).r;
  const bad = t => `<span style="color:var(--bad)">${t}</span>`;
  const sub = p.stage < 6 ? 'not started' : f < TODAY ? bad(`forecast ${fd(f)} has passed — update the schedule`) : late > 0 ? bad(`forecast ${fd(f)} · ${late} days late`) : late < 0 && sr === 'R' ? bad(`behind plan — forecast ${fd(f)} not updated`) : late < 0 ? `forecast ${fd(f)} · ${-late} days early` : 'forecast on the contract date';
  return { main: `contract ${fd(p.end)}`, sub };
}
V.dashboard = (...a) => {
  const old = _vDashOld(...a); if (typeof old !== 'string') return old;
  const R = isSE() ? null : dashRec();   // first: for Vardan this loads the sales data, which the escalation rules also read
  const ps = projs(), act = dashAct(), al = alerts(), inh = S.ent === 'INH';
  const tv = ps.reduce((s, p) => s + p.value + p.vars, 0);
  const esc = al.filter(x => x.sev !== 'medium'), crit = al.filter(x => x.sev === 'critical').length;
  const mine = pendingFor(S.role), late = mine.filter(x => x.due && x.due < TODAY).length;
  const ncr = byP(S.ncrs).filter(n => !n.closed), ncrLate = ncr.filter(n => openNcrAge(n) > 7).length;
  const D = dashDprs(), got = D.filter(x => x.got).length;
  const tiles = `<div class="kpis">${dashTile('book', inh ? 'Development portfolio' : 'Order book', inr(tv), `${ps.length} project${ps.length === 1 ? '' : 's'} incl. variations`)}` +
    (isSE() ? kpi('Your projects', ps.length, act.length + ' in execution') : dashTile('rec', inh ? 'Customer dues' : 'Receivables', inr(R.tot), R.od > 0 ? inr(R.od) + ' overdue' : 'nothing overdue', R.od > 0 ? 'warn' : '')) +
    dashTile('esc', 'Escalations — critical & high', esc.length, `${crit ? crit + ' critical' : 'none critical'} · ${al.length} open in all`, crit ? 'bad' : '') +
    dashTile('apr', 'Your approvals', mine.length, mine.length ? (late ? late + ' overdue' : 'waiting for you') : 'nothing waiting', late ? 'bad' : mine.length ? 'warn' : 'good') +
    dashTile('ncr', 'Open NCRs', ncr.length, ncrLate ? ncrLate + ' open over 7 days' : 'none over 7 days', ncrLate ? 'warn' : '') +
    dashTile('dpr', 'DPRs ' + fds(dashDay()), `${got} / ${D.length}`, D.length - got ? (D.length - got) + ' missing' : 'all received', D.length - got ? 'bad' : 'good') + `</div>`;
  const projTbl = card('Projects', table([
    { t: 'Project', f: p => `<b>${e(p.short)}</b><div class="sm muted">${e(p.code)} · ${e((STAGES[p.stage] || {})[p.ent === 'INH' ? 'inh' : 't'] || '')}</div>` },
    { t: 'Progress', f: p => p.stage >= 6 ? `<div style="min-width:130px">${bar(p.act, p.plan)}<div class="sm muted" style="margin-top:3px">${p.act}% done · plan ${p.plan}%</div></div>` : '<span class="muted sm">Pre-construction</span>' },
    { t: 'Handover', f: p => hoTxt(p) },
    { t: 'Status', f: p => { const s = pStatus(p).overall; return pill(p.stage === 9 ? 'DLP' : ragTxt[s], p.stage === 9 ? 'info' : s === 'R' ? 'bad' : s === 'A' ? 'warn' : 'good'); } },
  ], ps, { click: p => `data-href="#project-${p.id.toLowerCase()}"`, empty: 'No project yet.' }), `<a class="btn sm" href="#projects">All projects</a>`, true);
  const items = mine.slice().sort((x, y) => (x.due || '9').localeCompare(y.due || '9')).slice(0, 3).map(x => ({ tone: x.due && x.due < TODAY ? 'bad' : 'warn', t: e(x.t), s: `${x.pid ? e(pname(x.pid)) + ' · ' : ''}approval${x.due ? (x.due < TODAY ? ' · overdue since ' + fds(x.due) : ' · due ' + fds(x.due)) : ''}`, btn: 'Open', act: 'dashGo', d: { h: '#approvals' } }))
    .concat(al.filter(x => x.to === S.role && x.sev !== 'medium').sort((x, y) => (x.sev === 'critical' ? 0 : 1) - (y.sev === 'critical' ? 0 : 1)).slice(0, 2).map(x => ({ tone: x.sev === 'critical' ? 'bad' : 'warn', t: e(x.m), s: `${x.pid ? e(pname(x.pid)) + ' · ' : ''}escalation`, btn: 'View', act: 'dashGo', d: { h: '#alerts' } })));
  const escMine = al.filter(x => x.to === S.role && x.sev !== 'medium').length, nAtt = mine.length + escMine;
  /* usability review 13 Dec 2026: every count says what it counts, so the panel, the tile and the buttons can be compared */
  const att = card('Needs your attention' + (nAtt ? ' ' + pill(String(nAtt), items.some(x => x.tone === 'bad') ? 'bad' : 'warn') : ''),
    (nAtt ? `<div class="sm muted" style="padding:8px 14px 0">${mine.length} approval${mine.length === 1 ? '' : 's'} waiting for you · ${escMine} critical or high escalation${escMine === 1 ? '' : 's'} sent to your role${items.length < nAtt ? ` · showing the first ${items.length}` : ''}</div>` : '') +
    (items.length ? `<div class="fwl">${items.map(focRow).join('')}</div>` : `<div class="empty">Nothing is waiting for you.</div>`) +
    `<div class="row" style="gap:8px;padding:10px 14px;border-top:1px solid var(--line2)">${dashGoBtn('#approvals', `All approvals (${mine.length})`)}${dashGoBtn('#alerts', `All escalations (${esc.length} critical & high · ${al.length} in all)`)}</div>`, '', true);
  if (dashNew()) return dashTabbed(old, tiles, projTbl, items, nAtt, { act, mine, esc, al });
  const gi = old.indexOf('<div class="grid g3">'); let more = gi >= 0 ? old.slice(gi) : '';
  if (more && inh) { const box = document.createElement('div'); box.innerHTML = more; box.querySelectorAll('.card').forEach(c => { if (/Cash position – EPC billing/.test(c.textContent)) c.remove(); }); more = box.innerHTML; }   // Vardan has no client bills
  const hi = old.indexOf('<div class="kpis">'), hd = hi >= 0 ? old.slice(0, hi) : '';
  return hd + tiles + `<div class="grid g21">${projTbl}${att}</div>` + (more ? focFoldHtml('dash6', 'More — site today, cash position, all pending approvals', more) : '');
};

/* ---------- the Director's dashboard of Matri Globe: one list at a time ---------- */
function dashTabbed(old, tiles, projTbl, items, nAtt, { act, mine, esc, al }) {
  const pend = S.approvals.filter(a => a.status === 'Pending' && entOk(a.pid ? P(a.pid) : null)).slice(0, 5);
  const pendCard = () => card('Pending approvals', pend.length ? pend.map(a => `<div class="alert"><span class="sev ${approvalRole(a) === 'MD' ? 'high' : 'medium'}"></span><div><div class="m">${e(a.t)}</div>${apAmt(a) ? `<div class="r">${inr(apAmt(a))}</div>` : ''}${a.kind === 'dpr' ? apActs(a, 'page') : ''}</div><div class="row" style="gap:4px;flex-wrap:nowrap">${dueChip(apDue(a))}${pill(approvalRole(a))}</div></div>`).join('') : '<div class="empty">Nothing waiting.</div>', '<a class="btn sm" href="#approvals">Inbox</a>', true);
  const attCard = () => card('Needs your attention' + (nAtt ? ' ' + pill(String(nAtt), items.some(x => x.tone === 'bad') ? 'bad' : 'warn') : ''),
    (items.length ? `<div class="fwl">${items.map(x => focRow(Object.assign({}, x, { s: '' }))).join('')}</div>` : '<div class="empty">Nothing is waiting for you.</div>') +
    `<div class="row" style="gap:8px;padding:10px 14px;border-top:1px solid var(--line2)">${dashGoBtn('#approvals', `All approvals (${mine.length})`)}${dashGoBtn('#alerts', `All escalations (${esc.length} critical & high · ${al.length} in all)`)}</div>`, '', true);
  const T = [['projects', 'Projects', () => projTbl], ['approvals', 'Pending approvals', pendCard], ['site', 'Site today', () => dashSite(act.filter(p => S.safety[p.id]))], ['attention', 'Needs your attention', attCard]];
  const cur = T.find(t => t[0] === S.dashTab) || T[0], hi = old.indexOf('<div class="kpis">');
  return (hi >= 0 ? old.slice(0, hi) : '') + tiles + `<div class="dashsec"><div class="tabs" role="tablist" aria-label="Dashboard lists">${T.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === cur[0]}" class="${k === cur[0] ? 'on' : ''}" data-act="dashTab" data-v="${k}">${l}</button>`).join('')}</div>${cur[2]()}</div>`;
}
const dashLastDpr = pid => S.dprs.filter(x => x.pid === pid).slice(-1)[0];
const dashWorkers = d => d ? d.lab.reduce((n, l) => n + l.pres, 0) : 0;
const dashPl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function dashSite(L) {
  const b = (p, k, t) => `<button type="button" class="dashlk" data-act="dashSite" data-pid="${e(p.id)}" data-k="${k}">${t}</button>`;
  return card('Site today', `<div class="stack">${L.map(p => { const s = S.safety[p.id], d = dashLastDpr(p.id);
    return `<div class="spread"><div><b>${e(p.short)}</b><div class="dashlks">${b(p, 'lab', `${dashWorkers(d)} workers on last DPR`)}${b(p, 'ptw', `${s.permits} permits active`)}${b(p, 'safe', `${s.safeDays} safe days`)}</div></div>${d ? pill('DPR ' + fds(d.date), d.date >= addDays(TODAY, -2) ? 'good' : 'bad') : ''}</div>`; }).join('')}</div>`, '<a class="btn sm" href="#diary">Site diary</a>');
}
/* what is behind the three figures of a project under Site today */
function dashSiteDetail(pid, k) {
  const p = P(pid); if (!p) return;
  if (k === 'safe') return pjDim(pid, 'Safety');
  const go = (h, tab, t) => canSee(h.slice(1)) ? `<button type="button" class="btn sm" data-act="dashPj" data-h="${h}" data-pid="${e(pid)}" data-tab="${tab}">${t}</button>` : '';
  if (k === 'lab') {
    const d = dashLastDpr(pid), L = d ? d.lab || [] : [], T = { tot: 1, plan: L.reduce((n, l) => n + (+l.plan || 0), 0), pres: dashWorkers(d) };
    return drawer(`${e(p.short)} — workers on the last DPR`, d ? `<p class="sm muted" style="margin:0 0 10px">Daily report of ${fd(d.date)}${d.se ? ' by ' + e(d.se) : ''}</p>` + table([{ t: 'Trade', f: l => l.tot ? '<b>Total</b>' : `<b>${e(l.t)}</b>` }, { t: 'Contractor', f: l => e(l.c || '') }, { t: 'Planned', num: 1, f: l => +l.plan || 0 }, { t: 'Present', num: 1, f: l => `<b>${+l.pres || 0}</b>` }], L.length ? L.concat([T]) : [], { empty: 'No labour was entered in this report.' }) +
      dashFoot(`<button type="button" class="btn sm" data-act="viewDpr" data-id="${e(d.id)}">Open the full DPR</button>`, go('#labour', '', 'Open labour')) : '<div class="empty">No daily report has been filed for this project yet.</div>');
  }
  const n = (S.safety[pid] || {}).permits || 0, L = (S.permits || []).filter(x => x.pid === pid), R = (S.safDaily || []).filter(r => r.pid === pid && (r.ptw || r.ptwC)).sort((x, y) => x.date < y.date ? 1 : -1).slice(0, 7);
  drawer(`${e(p.short)} — permits to work`, `<p class="sm muted" style="margin:0 0 10px">${dashPl(n, 'permit', 'permits')} active${n > L.length ? ` · ${L.length ? `details are recorded for ${L.length} of them` : 'no permit details are recorded'}` : ''}</p>` +
    table([{ t: 'Permit', f: x => `<b>${e(x.work)}</b><div class="sm muted">${e(x.id)}</div>` }, { t: 'Place', f: x => e(x.loc || '') }, { t: 'Type', f: x => pill(x.type, 'info') }, { t: 'Date', f: x => fds(x.date) }, { t: 'Valid', f: x => `${e(x.from)}–${e(x.to)}` }], L, { empty: 'No permit details recorded.' }) +
    (R.length ? '<h4 style="margin:18px 0 8px">From the daily safety reports</h4>' + table([{ t: 'Date', f: r => fds(r.date) }, { t: 'Issued', num: 1, f: r => r.ptw || 0 }, { t: 'Closed', num: 1, f: r => r.ptwC || 0 }], R) : '') + dashFoot(go('#safety', 'safTab:daily', 'Open safety')));
}

/* ---------- tile details ---------- */
const dashTot = (rows, ks) => { const o = {}; ks.forEach(k => o[k] = rows.reduce((s, r) => s + (+r[k] || 0), 0)); return o; };
const dashFoot = (...b) => { const h = b.filter(Boolean).join(''); return h ? `<div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap">${h}</div>` : ''; };
const dashPLink = p => `<a href="#project-${p.id.toLowerCase()}" style="color:inherit;font-weight:600">${e(p.short)}</a><div class="sm muted">${e(p.code)}</div>`;
function dashDetail(k) {
  const inh = S.ent === 'INH', ps = projs();
  if (k === 'book') {
    const rows = ps.map(p => { const billed = S.clientBills.filter(b => b.pid === p.id).reduce((s, b) => s + b.certAmt, 0); return { p, v: p.value, vr: p.vars, rv: p.value + p.vars, billed, left: Math.max(0, p.value + p.vars - billed) }; });
    const T = dashTot(rows, ['v', 'vr', 'rv', 'billed', 'left']);
    const cols = [{ t: 'Project', f: r => r.p ? dashPLink(r.p) : '<b>Total</b>' }, { t: inh ? 'Budget' : 'Contract value', num: 1, f: r => inr(r.v) }, { t: 'Variations', num: 1, f: r => inr(r.vr) }, { t: inh ? 'Revised budget' : 'Revised value', num: 1, f: r => `<b>${inr(r.rv)}</b>` }, { t: 'Work done', num: 1, f: r => r.p ? (r.p.stage >= 6 ? r.p.act + '%' : '—') : '' }]
      .concat(inh ? [] : [{ t: 'Billed (certified)', num: 1, f: r => inr(r.billed) }, { t: 'Still to bill', num: 1, f: r => inr(r.left) }]);
    return drawer(inh ? 'Development portfolio — by project' : 'Order book — by project', table(cols, rows.concat([Object.assign({ p: null }, T)])) + dashFoot(dashGoBtn('#projects', 'Open projects'), inh ? '' : dashGoBtn('#billing', 'Open billing')));
  }
  if (k === 'rec') {
    const R = dashRec(); const T = dashTot(R.rows, ['a', 'b', 'bal', 'od']);
    const sum = table([{ t: 'Project', f: r => r.p ? dashPLink(r.p) : '<b>Total</b>' }, { t: inh ? 'Demanded' : 'Certified', num: 1, f: r => inr(r.a) }, { t: inh ? 'Received (realised)' : 'Received', num: 1, f: r => inr(r.b) }, { t: 'Outstanding', num: 1, f: r => `<b>${inr(r.bal)}</b>` }, { t: 'Overdue', num: 1, f: r => r.od > 0 ? `<b style="color:var(--bad)">${inr(r.od)}</b>` : '—' }]
      .concat(inh ? [] : [{ t: 'Oldest overdue', num: 1, f: r => r.old ? r.old + ' days' : '' }]), R.rows.concat(R.rows.length > 1 ? [Object.assign({ p: null }, T)] : []), { empty: inh ? 'No bookings yet.' : 'No client bills yet.' });
    const its = R.items.slice().sort((x, y) => inh ? y.od - x.od : (y.a.d - x.a.d) || (y.a.bal - x.a.bal));
    const list = inh
      ? table([{ t: 'Customer', f: x => `<b>${e(x.b.cust)}</b><div class="sm muted">${e(x.b.unit)} · ${e(x.p.short)}</div>` }, { t: 'Overdue', num: 1, f: x => `<b style="color:var(--bad)">${inr(x.od)}</b>` }], its.slice(0, 25), { empty: 'No customer is overdue.' })
      : table([{ t: 'Bill', f: x => `<b>${e(x.bill.id)}</b><div class="sm muted">${e(x.p.short)}${x.bill.period ? ' · ' + e(x.bill.period) : ''}</div>` }, { t: 'Due', f: x => fds(x.bill.due) }, { t: 'Outstanding', num: 1, f: x => `<b>${inr(x.a.bal)}</b>` }, { t: 'Status', f: x => x.a.d > 0 ? pill(x.a.d + ' days overdue', x.a.d > 60 ? 'bad' : 'warn') : pill('not yet due', 'info') }], its, { empty: 'No bill is outstanding.' });
    return drawer((inh ? 'Customer dues' : 'Receivables') + ' — by project', sum + `<h4 style="margin:18px 0 8px">${inh ? 'Customers with overdue amounts' : 'Bills not fully received'}</h4>` + list + dashFoot(inh ? dashGoBtn('#sales', 'Open Sales & CRM') : dashGoBtn('#billing', 'Open billing & collections')));
  }
  if (k === 'esc') {
    const al = alerts(); const by = ps.map(p => { const x = al.filter(a => a.pid === p.id); return { p, c: x.filter(a => a.sev === 'critical').length, h: x.filter(a => a.sev === 'high').length, m: x.filter(a => a.sev === 'medium').length }; }).filter(r => r.c + r.h + r.m);
    const top = al.filter(a => a.sev !== 'medium');
    return drawer('Escalations — by project', table([{ t: 'Project', f: r => dashPLink(r.p) }, { t: 'Critical', num: 1, f: r => r.c ? `<b style="color:var(--bad)">${r.c}</b>` : '—' }, { t: 'High', num: 1, f: r => r.h || '—' }, { t: 'Medium', num: 1, f: r => r.m || '—' }], by, { empty: 'No escalation.' }) +
      `<h4 style="margin:18px 0 8px">Critical and high (${top.length})</h4><div class="compactal">${top.slice(0, 20).map(alertRow).join('') || '<div class="empty">None.</div>'}</div>` + dashFoot(dashGoBtn('#alerts', `Open all escalations (${al.length})`)));
  }
  if (k === 'apr') {
    const mine = pendingFor(S.role).slice().sort((x, y) => (x.due || '9').localeCompare(y.due || '9'));
    return drawer('Your approvals — ' + e(S.role), table([{ t: 'Request', f: a => `<b>${e(a.t)}</b><div class="sm muted">${e(a.id)}${a.from ? ' · from ' + e(a.from) : ''}</div>` }, { t: 'Project', f: a => a.pid ? e(pname(a.pid)) : '—' }, { t: 'Amount', num: 1, f: a => apAmt(a) ? inr(apAmt(a)) : '—' }, { t: 'Due', f: a => a.due ? (a.due < TODAY ? pill('overdue since ' + fds(a.due), 'bad') : fds(a.due)) : '—' }], mine, { empty: 'Nothing is waiting for your approval.' }) + dashFoot(dashGoBtn('#approvals', 'Open approvals to decide')));
  }
  if (k === 'ncr') {
    const ncr = byP(S.ncrs).filter(n => !n.closed).sort((x, y) => openNcrAge(y) - openNcrAge(x));
    return drawer('Open NCRs — by project', table([{ t: 'NCR', f: n => `<b>${e(n.id)}</b><div class="sm muted">${e(pname(n.pid))}</div>` }, { t: 'Description', f: n => `<span class="sm">${e(n.d)}</span>` }, { t: 'Severity', f: n => n.sev ? pill(n.sev, n.sev === 'Critical' ? 'bad' : n.sev === 'Major' ? 'warn' : 'info') : '—' }, { t: 'Open for', num: 1, f: n => { const d = openNcrAge(n); return `<span style="${d > 7 ? 'color:var(--bad);font-weight:600' : ''}">${d} days</span>`; } }, { t: 'Status', f: n => `<span class="sm">${e(n.st || 'Open')}</span>` }], ncr, { empty: 'No open NCR.' }) + dashFoot(dashGoBtn('#quality', 'Open quality')));
  }
  if (k === 'dpr') {
    const d = dashDay(), D = dashDprs();
    return drawer('Daily progress reports — ' + fd(d), `<p class="sm muted" style="margin:0 0 10px">Projects on site. The DPR is due by 6:30 pm the same day and goes to the MD by 7 pm.</p>` + table([{ t: 'Project', f: x => dashPLink(x.p) }, { t: 'Site Engineer', f: x => e(x.p.se || '—') }, { t: fds(d), f: x => x.got ? pill('Received', 'good') : pill('Missing', 'bad') }, { t: 'Last DPR', f: x => x.last ? fds(x.last) : 'none yet' }], D, { empty: 'No project is on site.' }) + dashFoot(dashGoBtn('#diary', 'Open daily site diary')));
  }
}
Object.assign(ACT15, { dashTile: d => dashDetail(d.k), dashGo: d => { closeOv(); location.hash = d.h; },
  dashTab: d => { S.dashTab = d.v; rerender(); },
  dashSite: d => dashSiteDetail(d.pid, d.k),
  dashPj: d => { closeOv(); const [k, v] = d.tab.split(':'); u19Go(d.h, d.pid, k ? { [k]: v } : {}); } });
