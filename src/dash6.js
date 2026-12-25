/* ================= Dashboard, simpler (owner, 6 Dec 2026) =================
   Users found the dashboard confusing. It now shows: six tiles that open their details (by project),
   the projects with progress and one status, and "Needs your attention" (your approvals and the escalations
   addressed to you).
   Owner, 25 Dec 2026: below the tiles one row of tabs — Projects · Pending approvals · Site today · Needs your attention — shows
   one list at a time (screen-only S.dashTab); no "Details" text on the tiles (the whole tile still opens its details), no small
   print under approvals and escalations (a row opens its record, where project and dates are), no cash position card; workers,
   permits and safe days under Site today each open their own details.
   The Site Engineer keeps the "Today" page of focus5.js, which folds this dashboard under "More". */
const _vDashOld = V.dashboard;
const dashDay = () => { let d = addDays(TODAY, -1); if (dow(d) === 0) d = addDays(d, -1); return d; };   // last working day: DPRs are due by 6:30 pm
const dashAct = () => projs().filter(p => p.stage >= 5 && p.stage < 9);
const dashGoBtn = (h, t) => canSee(h.slice(1)) ? `<a class="btn sm" href="${h}">${t}</a>` : '';
const dashTile = (k, l, v, s, tone) => `<button type="button" class="kpi kgo ${tone || ''}" data-act="dashTile" data-k="${k}" aria-label="${e(l)} — show details"><span class="l">${e(l)}</span><span class="v">${v}</span>${s ? `<span class="s">${s}</span>` : ''}</button>`;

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
  const escMine = al.filter(x => x.to === S.role && x.sev !== 'medium').sort((x, y) => (x.sev === 'critical' ? 0 : 1) - (y.sev === 'critical' ? 0 : 1)), nAtt = mine.length + escMine.length;
  const byDue = (x, y) => (x.due || '9').localeCompare(y.due || '9');
  const items = mine.slice().sort(byDue).slice(0, DASH_N).map(x => ({ tone: x.due && x.due < TODAY ? 'bad' : 'warn', t: e(x.t), btn: 'Open', act: 'dashAp', d: { id: x.id } }));
  escMine.slice(0, Math.max(3, DASH_N - items.length)).forEach(x => { const r = u19Rec(x); items.push({ tone: x.sev === 'critical' ? 'bad' : 'warn', t: e(u19Subj(x, r)), btn: 'View', act: 'dashAl', d: { m: x.m, pid: x.pid || '' } }); });
  const att = card('Needs your attention', (items.length ? `<div class="fwl">${items.map(focRow).join('')}</div>` : `<div class="empty">Nothing is waiting for you.</div>`) +
    `<div class="row" style="gap:8px;padding:10px 14px;border-top:1px solid var(--line2)">${dashGoBtn('#approvals', `All approvals (${mine.length})`)}${dashGoBtn('#alerts', `All escalations (${al.length})`)}</div>`, '', true);
  const hi = old.indexOf('<div class="kpis">'), hd = hi >= 0 ? old.slice(0, hi) : '';
  if (isSE()) { const gi = old.indexOf('<div class="grid g3">'); return hd + tiles + `<div class="grid g21">${projTbl}${att}</div>` + (gi >= 0 ? focFoldHtml('dash6', 'More — site today, your DPRs, all pending approvals', old.slice(gi)) : ''); }   // folded inside the Site Engineer's Today page
  const pend = S.approvals.filter(a => a.status === 'Pending' && entOk(a.pid ? P(a.pid) : null)).sort((x, y) => (apDue(x) || '9').localeCompare(apDue(y) || '9'));
  const site = act.filter(p => S.safety[p.id]);
  const tabs = [['projects', 'Projects', ps.length, projTbl], ['approvals', 'Pending approvals', pend.length, dashPend(pend)], ['site', 'Site today', site.length, dashSite(site)], ['attention', 'Needs your attention', nAtt, att]];
  const cur = tabs.find(t => t[0] === S.dashTab) || tabs[0];
  return hd + tiles + `<div class="dashsec"><div class="tabs" role="tablist" aria-label="Dashboard lists">${tabs.map(([k, l, n]) => `<button type="button" role="tab" aria-selected="${k === cur[0]}" class="${k === cur[0] ? 'on' : ''}" data-act="dashTab" data-v="${k}">${l} <span class="u17n">${n}</span></button>`).join('')}</div>${cur[3]}</div>`;
};
const DASH_N = 10;   /* rows shown in a tab; the button under the list opens the whole list */
/* every approval still waiting, whoever decides it: subject, amount, how late, with whom */
const dashPend = L => card('Pending approvals', L.length ? L.slice(0, DASH_N).map(a => `<div class="alert"><span class="sev ${approvalRole(a) === 'MD' ? 'high' : 'medium'}"></span><div><button type="button" class="linkbtn" data-act="dashAp" data-id="${e(a.id)}"><b>${e(a.t)}</b></button>${apAmt(a) ? `<div class="r">${inr(apAmt(a))}</div>` : ''}</div><div class="row" style="gap:4px;flex-wrap:nowrap">${dueChip(apDue(a))}${pill(approvalRole(a))}</div></div>`).join('') : '<div class="empty">Nothing waiting.</div>',
  dashGoBtn('#approvals', L.length > DASH_N ? `All ${L.length} approvals` : 'Open approvals'), true);
const dashLastDpr = pid => S.dprs.filter(x => x.pid === pid).reduce((m, x) => !m || x.date >= m.date ? x : m, null);
const dashWorkers = d => d ? (d.lab || []).reduce((n, l) => n + (+l.pres || 0), 0) : 0;
const dashPl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function dashSite(L) {
  const b = (p, k, t) => `<button type="button" class="dashlk" data-act="dashSite" data-pid="${e(p.id)}" data-k="${k}">${t}</button>`;
  return card('Site today', L.length ? `<div class="stack">${L.map(p => { const s = S.safety[p.id], d = dashLastDpr(p.id);
    return `<div class="spread"><div><b>${e(p.short)}</b><div class="dashlks">${b(p, 'lab', dashPl(dashWorkers(d), 'worker', 'workers') + ' on last DPR')}${b(p, 'ptw', dashPl(s.permits || 0, 'permit', 'permits') + ' active')}${b(p, 'safe', dashPl(s.safeDays || 0, 'safe day', 'safe days'))}</div></div>${d ? pill('DPR ' + fds(d.date), d.date >= addDays(TODAY, -2) ? 'good' : 'bad') : pill('No DPR yet', 'bad')}</div>`; }).join('')}</div>` : '<div class="empty">No project is on site.</div>', dashGoBtn('#diary', 'Site diary'));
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
  dashAp: d => { const a = S.approvals.find(x => x.id === d.id); if (a) u19ApPop(a); },
  dashAl: d => { const a = alerts().find(x => x.m === d.m && (x.pid || '') === d.pid); if (a) u19AlPop(a); },
  dashSite: d => dashSiteDetail(d.pid, d.k),
  dashPj: d => { closeOv(); const [k, v] = d.tab.split(':'); u19Go(d.h, d.pid, k ? { [k]: v } : {}); } });
