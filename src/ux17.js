/* ================= Construction screens UI/UX pass — phase 3: page by page =================
   Owner: "Yes, do all the phases" (review "Construction modules UX review", 14 Dec 2026). Loaded after ux16.js, before lang.js.
   Each page keeps its records, rules and figures; only how they are shown changes. Sales & CRM is untouched. */

/* ---------- A. Approvals: chips by kind, one compact row per request (what · project · amount · waiting since · approve/return) ---------- */
const U17_APK = [
  ['bills', 'Bills', ['cbill', 'rabill']],
  ['buy', 'Purchases', ['indent', 'cs', 'csl', 'direct', 'npo', 'vendor', 'mis']],
  ['chg', 'Changes', ['cr', 'chg', 'qv', 'rebase', 'resched', 'baseline']],
  ['site', 'Site & tasks', ['task', 'hind', 'dpr', 'over', 'pour', 'ncr', 'ncrc', 'sir']],
  ['quote', 'Quotes & estimates', ['quote', 'margin', 'rates', 'boqfinal']],
  ['sales', 'Sales', []],
  ['other', 'Other', []]
];
const u17ApG = a => { const k = (a && a.kind) || ''; if (/^crm/.test(k)) return 'sales'; const g = U17_APK.find(x => x[2].includes(k)); return g ? g[0] : 'other'; };
const u17Chips = (key, opts, sel, act) => `<div class="row u17chips" role="group" aria-label="Filter">${opts.map(([k, l, n]) => `<button type="button" class="chip ${sel === k ? 'on' : ''}" aria-pressed="${sel === k}" data-act="${act || 'u17Chip'}" data-k="${e(key)}" data-v="${e(k)}">${e(l)}${n != null ? ` <span class="u17n">${n}</span>` : ''}</button>`).join('')}</div>`;
V.approvals = () => {
  const tab = S.apTab || 'mine'; const all = S.approvals.filter(a => entOk(a.pid ? P(a.pid) : null));
  const list0 = tab === 'mine' ? all.filter(a => a.status === 'Pending' && approvalRole(a) === S.role) : tab === 'all' ? all.filter(a => a.status === 'Pending') : all.filter(a => a.status !== 'Pending');
  const gs = U17_APK.map(([k, l]) => [k, l, list0.filter(a => u17ApG(a) === k).length]).filter(x => x[2]);
  const sel = gs.some(x => x[0] === S.apKindSel) ? S.apKindSel : '';
  const list = sel ? list0.filter(a => u17ApG(a) === sel) : list0;
  const pend = tab !== 'done', mine = tab === 'mine';
  const cols = [
    { t: 'What', f: a => `<b>${e(a.t)}</b><button type="button" class="aplk" data-act="apInfo" data-id="${e(a.id)}" title="Show the details"><span class="sm muted">${e(a.id)}${a.ref ? ' · ' + e(a.ref) : ''} · from ${e(a.from)}</span>${a.rule ? `<span class="sm muted u17rule">${e(a.rule)}</span>` : ''}</button>${a.kind === 'margin' ? `<div class="sm" style="margin-top:4px">Net margin now <b>${boqCalc().net.toFixed(1)}%</b> vs policy ${S.doa.minMargin}%</div>` : ''}${apActs(a, 'page').replace('data-act="ntfGo"', 'data-act="apRec"')}` },
    { t: 'Project', f: a => a.pid && P(a.pid) ? e(P(a.pid).short || pname(a.pid)) : '<span class="muted">—</span>' },
    { t: 'Amount', num: 1, f: a => apAmt(a) ? inr(apAmt(a)) : '<span class="muted">—</span>' },
    { t: pend ? 'Waiting since' : 'Decided', f: a => pend ? `<span class="code">${fdt(apAt(a))}</span>` : `<span class="code">${a.decAt ? fdt(a.decAt) : '—'}</span><div style="margin-top:3px">${a.decAt && a.decAt.slice(0, 10) > apDue(a) ? pill('Decided late', 'warn') : pill('Within target', 'good')}</div>` }
  ];
  if (!mine) cols.push({ t: 'Approver', f: a => pill(approvalRole(a), approvalRole(a) === 'MD' ? 'warn' : 'info') });
  cols.push({ t: '', f: a => a.status === 'Pending' ? (approvalRole(a) === S.role ? `<div class="row" style="flex-wrap:nowrap"><button type="button" class="btn sm good" data-act="approve" data-id="${a.id}">Approve</button><button type="button" class="btn sm bad" data-act="reject" data-id="${a.id}">Return</button></div>` : `<span class="sm muted">With ${e(approvalRole(a))}</span>`) : pill(a.status + (a.by ? ' · ' + a.by : ''), a.status === 'Approved' ? 'good' : 'bad') });
  return head('Approvals inbox', `Every gate in the SOPs routes here to the approver named in the Delegation of Authority. You are signed in as <b>${e(S.role)}</b>.`) +
    `<div class="tabs"><button class="${tab === 'mine' ? 'on' : ''}" data-act="apTab" data-v="mine">My Approvals (${pendingFor(S.role).length})</button><button class="${tab === 'all' ? 'on' : ''}" data-act="apTab" data-v="all">Pending Approvals (${all.filter(a => a.status === 'Pending').length})</button><button class="${tab === 'done' ? 'on' : ''}" data-act="apTab" data-v="done">Approved</button></div>` +
    (gs.length > 1 ? u17Chips('apKindSel', [['', 'All', list0.length]].concat(gs), sel) : '') +
    card(mine ? 'Waiting for ' + e(S.role) : tab === 'all' ? 'All pending approvals' : 'Approved', table(cols, list, { empty: mine ? 'Nothing is waiting for you.' : 'Nothing here.' }), '', true) +
    card('Audit trail', S.apTrailSel === 'off' ? '' : table([{ t: 'When', k: 't' }, { t: 'Who', k: 'who' }, { t: 'Action', k: 'what' }], S.audit.filter(uxAudOk).slice(0, 12)), `<button type="button" class="btn sm" aria-expanded="${S.apTrailSel !== 'off'}" data-act="apTrail">${S.apTrailSel === 'off' ? 'Show audit trail' : 'Hide audit trail'}</button><a class="btn sm" href="#activity">Activity log</a>`, true);
};
/* the details of one request, opened from the small lines under its title (owner, 25 Dec 2026) */
function apInfoPop(a) {
  const p = a.pid && P(a.pid), pend = a.status === 'Pending', late = !pend && a.decAt && a.decAt.slice(0, 10) > apDue(a);
  const kv = [['Approval no.', e(a.id)], ['For record', a.ref ? e(a.ref) : ''], ['Project', p ? e(p.name || p.short) : ''], ['Amount', apAmt(a) ? inr(apAmt(a)) : ''], ['Raised by', e(a.from || '—')], ['Raised on', fdt(apAt(a))], ['Target date', `${fds(apDue(a))}${pend ? ' ' + dueChip(apDue(a)) : ''}`],
    [pend ? 'Waiting for' : 'Approver', e(approvalRole(a))], ['Why it needs approval', a.rule ? e(a.rule) : ''], ['Status', e(a.status) + (!pend && a.by ? ' by ' + e(a.by) : '')], ['Decided on', !pend && a.decAt ? fdt(a.decAt) + (late ? ' (after the target date)' : '') : ''], ['Reason given', a.why ? e(a.why) : '']];
  apKvPop(e(a.t || 'Approval'), kv);
}
function apKvPop(title, kv) {
  modal(title, `<dl class="kv u19kv">${kv.filter(x => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`, () => true, 'Close');
  const c = document.querySelector('#mform footer [data-act="close"]'); if (c) c.remove();
}
/* "Open" on the Approvals page shows the record of that row itself, not the page it belongs to (owner, 25 Dec 2026):
   its own window where one exists, the enquiry or the RA bill on its page, otherwise the record's facts in a pop-up */
const AP_WIN = {   /* kind → [list that holds the record, action that opens its window, tab, id when it is not a.ref] */
  indent: () => [S.indents, 'purTrack'], cs: () => [S.cs, 'purCsView'], csl: () => [S.rfqLists, 'plView'], poc: () => [S.pos, 'purPoView'], vbill: () => [S.vbills, 'p8VbView'], vendor: () => [S.vendors, 'vView'],
  mis: () => [S.mis, 'misView'], npo: () => [S.grns, 'grnView'], cbill: () => [S.contractorBills, 'sbView'], ncr: () => [S.ncrs, 'ncrView'], ncrc: () => [S.ncrs, 'ncrView'], task: () => [S.tasks, 'viewTask'],
  crmlost: () => [S.leads, 'leadView'], crmdisc: () => [S.leads, 'leadView'],
  crmcs: () => [S.bookings, 'bkView', 'cost'], crmwaive: () => [S.bookings, 'bkView', 'soa'], crmundo: () => [S.bookings, 'bkView', 'sum'],
  crmreq: a => [S.bookings, 'bkView', 'req', ((S.crmReqs || []).find(x => x.id === a.ref) || {}).bid], crmbrk: a => [S.bookings, 'bkView', 'sum', ((S.crmBrkPay || []).find(x => x.id === a.ref) || {}).bid]
};
function apFacts(a) {   /* records without a window of their own: [title, [[label, html]]] */
  const k = a.kind, p = a.pid && P(a.pid), at = (L, id) => (L || []).find(x => x.id === (id || a.ref)), dys = n => `${n} day${Math.abs(n) === 1 ? '' : 's'}`;
  if (k === 'cr') { const c = at(S.crs); return c && ['Change request ' + c.id, [['Change', e(c.d)], ['Location', e(c.loc)], ['Type', e(c.type)], ['Class', e(c.cls)], ['Asked for by', e(c.src)], ['Cost impact', c.cost ? inr(c.cost) : 'None'], ['Time impact', c.days ? dys(c.days) : 'None'], ['Raised', `${e(c.by || '')} · ${fd(c.date)}`], ['Variation order', e(c.vo || '')], ['Status', e(c.status)]]]; }
  if (k === 'pour') { const c = at(S.checklists); return c && ['Pour card ' + c.id, [['Location', e(c.loc)], ['Drawing', e(c.drg || '')], ['Concrete', c.grade ? `${e(c.grade)} · ${fq(c.qty, 'm³')} m³` : ''], ['Pour date', fd(c.date)], ['Checks', e(c.items || '')], ['To put right', e(c.hold || '')], ['Status', e(c.status)]]]; }
  if (k === 'resched' && a.pay) { const y = a.pay, x = S.wbs[y.pid] && S.wbs[y.pid].els.find(z => z.c === y.c), was = a.status === 'Pending' && x; return x && ['Reschedule ' + x.c + ' ' + x.n, [['Dates now', was ? `${fd(x.rs)} – ${fd(x.rf)}` : ''], ['Dates asked for', `${fd(y.toS)} – ${fd(y.toF)}`], ['Finish moves by', was ? dys(diff(x.rf, y.toF)) : ''], ['Reason', e(y.reason || '')]]]; }
  if (k === 'rebase' && p) return ['Re-baseline ' + (p.short || p.name), a.status === 'Pending' ? [['Finish date now', fd(p.end)], ['New finish date', fd(p.fend)], ['Moves by', dys(diff(p.end, p.fend))], ['Request', e(a.t)]] : [['Request', e(a.t)], ['Finish date now', fd(p.end)]]];
  if (k === 'qv') { const v = at(S.qvars); return v && ['Quantity variation ' + v.id, [['Item', `${v.no ? e(v.no) + ' · ' : 'New item · '}${e(v.desc)}`], ['Quantity', `${fq(v.qFrom, v.unit)} → ${fq(v.qTo, v.unit)} ${e(v.unit)}`], ['Rate', v.rFrom && v.rFrom !== v.rTo ? `${inrFull(v.rFrom)} → ${inrFull(v.rTo)}` : inrFull(v.rTo)], ['Change in contract value', (v.amt < 0 ? '− ' : '+ ') + inr(Math.abs(v.amt))], ['Reason', e(v.reason || '')], ['Client reference', e(v.ref || '')], ['Status', e(v.status)]]]; }
  if (k === 'baseline') { const c = S.contracts[a.pid], h = a.chg; if (!c) return null; const it = h && h.no && c.items.find(i => i.no === h.no), was = a.status === 'Pending' && it;
    return [a.op === 'rev' ? 'Contract baseline revision' : 'Contract baseline', h ? [['Item', it ? `${e(it.no)} · ${e(it.desc)}` : 'New item · ' + e(h.desc || '')], ['Quantity', `${was ? fq(it.qty, it.unit) + ' → ' : ''}${fq(+h.qty, (it || h).unit)} ${e((it || h).unit || '')}`], ['Rate', `${was && it.rate !== +h.rate ? inrFull(it.rate) + ' → ' : ''}${inrFull(+h.rate)}`], ['Reason', e(h.reason || '')]] : [['Request', e(a.t)], ['Contract items', String(c.items.length)], ['Contract value', inr(c.value)]]]; }
  if (k === 'budrev') { const L = (S.lineBud || {})[a.pid], n = L && L.pend && L.pend.ap === a.id ? L.pend : null; if (!n) return null; const its = (S.contracts[a.pid] || { items: [] }).items, ch = its.filter(i => !L.lines[i.no] || Math.round(L.lines[i.no].b) !== n.lines[i.no]);
    return ['Budget revision R' + (L.v + 1), [['Total budget', `${inr(b25Tot(L.lines))} → ${inr(n.tot)}`], ['Lines changed', ch.map(i => `${e(i.no)} · ${e(i.desc)}: ${L.lines[i.no] ? inr(L.lines[i.no].b) : 'new'} → ${inr(n.lines[i.no])}`).join('<br>')], ['Reason', e(n.why || '')]]]; }
  if (k === 'crmspend') { const x = at(S.crmSpend); return x && ['Marketing spend ' + x.id, [['Category', e(x.cat)], ['Campaign', e(x.camp || '')], ['Vendor', e(x.vendor || '')], ['Invoice no.', e(x.inv || '')], ['Date', fd(x.date)], ['Amount before GST', inr(x.amt)], ['GST', x.gst ? inr(x.gst) : ''], ['Payment', e(x.pay || '')], ['Status', e(x.st)]]]; }
  if (k === 'crmtgt') { const x = at(S.crmTargets); return x && ['Sales target ' + x.id, [['Assigned to', e(x.user)], ['Period', `${fd(x.from)} – ${fd(x.to)}`]].concat(TM.filter(([t]) => x.t[t]).map(([t, n]) => [e(n), /₹/.test(n) ? inr(x.t[t]) : String(x.t[t])]), [['Status', e(x.st)]])]; }
  return null;
}
function apRecOpen(a) {
  const k = a.kind || '', tab0 = S.procTab, cost0 = S.costTab, pf0 = S.pf, href = apHref(a), page = href.slice(1).split('?')[0].split('-')[0];
  S.procTab = tab0; S.costTab = cost0; S.pf = pf0;   /* a window opens over Approvals: the pages behind keep their tab and project */
  if (page !== 'approvals' && !canSee({ enq: 'precon', project: 'projects' }[page] || page)) { apInfoPop(a); return; }
  if (href.startsWith('#enq-')) { ACT.ntfGo({ id: a.id }); return; }
  if (k === 'rabill') { const b = (S.raBills || []).find(x => x.id === a.ref); if (b) { Object.assign(S, { billTab: 'ra', raStepSel: '', billP: b.pid, raSel: b.id }); ACT.ntfGo({ id: a.id }); return; } }
  if (page === 'procurement') vendInit(); else if (page === 'billing') voInit(); else if (page === 'sales') crmInit();   /* the lists those pages prepare when they open */
  ntfMark([a.id + '|P', a.id + '|' + a.status[0]]);
  const w = AP_WIN[k] && AP_WIN[k](a);
  if (w) { const id = w[3] || a.ref; if ((w[0] || []).some(x => x.id === id)) { ACT[w[1]](Object.assign({ id }, w[2] ? { tab: w[2] } : {})); return; } }
  const f = apFacts(a); if (!f) { apInfoPop(a); return; }
  const p = a.pid && P(a.pid), pend = a.status === 'Pending';
  apKvPop(e(f[0]), (p ? [['Project', e(p.name || p.short)]] : []).concat(f[1], [['Sent for approval by', `${e(a.from || '—')} · ${fdt(apAt(a))}`], [pend ? 'Waiting for' : a.status + ' by', e(pend ? approvalRole(a) : a.by || approvalRole(a))]]));
}

Object.assign(ACT15, {
  apRec: d => { const a = S.approvals.find(x => x.id === d.id); if (a && entOk(a.pid ? P(a.pid) : null)) apRecOpen(a); },
  apInfo: d => { const a = S.approvals.find(x => x.id === d.id); if (a && entOk(a.pid ? P(a.pid) : null)) apInfoPop(a); },
  apTrail: () => { S.apTrailSel = S.apTrailSel === 'off' ? '' : 'off'; save(); rerender(); },   /* screen-only: the entries stay stored */
  u17Chip: d => { if (!/^[a-zA-Z0-9]+$/.test(d.k || '')) return; S[d.k] = d.v || ''; rerender(); }
});

/* ---------- B. Alerts: one line per alert with one button, grouped by how urgent it is, "Addressed to me" or "All";
              the rules and SOP codes are under "How this works" ---------- */
const U17_ALGO = [   /* [test on the SOP code or the message, button, page] — the first match wins */
  [/service due|hour meter|breakdown/i, 'Open equipment', '#equipment'],
  [/^D-08$/, 'Open diary', '#diary'], [/^D-2[78]$/, 'Open in Quality', '#quality'], [/^D-3[45]$/, 'Open bill', '#billing'],
  [/^D-37$/, 'Open variation', '#billing'], [/^D-1[5-8]$/, 'Open in Changes', '#changes'], [/^D-0[56]$/, 'Open schedule', '#schedule'],
  [/^D-(19|2[0-4])$/, 'Open in Procurement', '#procurement'], [/^D-41$/, 'Open approval', '#approvals'], [/^(TASK|D-13)$/, 'Open task', '#tasks'],
  [/^S-10$/, 'Open labour', '#labour'], [/^S-/, 'Open in Safety', '#safety'], [/^D-4[5-7]$/, 'Open handover', '#handover'],
  [/^D-0[1-4]$/, 'Open enquiry', '#precon'], [/^D-29$/, 'Open MB', '#mb'], [/^D-3[0-3]$/, 'Open bill', '#billing'], [/punch|attendance/i, 'Open attendance', '#attendance'],
  [/site location|GPS/i, 'Open sites', '#setup?cfgTab=sites'], [/^(CRM|VB|SAL)|lead|booking|demand|receipt/i, 'Open in Sales', '#sales'], [/issue|support/i, 'Open issue', '#support']
];
const u17AlTo = a => { for (const [re, l, h] of U17_ALGO) if (re.test(a.doc || '') || (re.source.length > 12 && re.test(a.m || ''))) return [l, h]; return null; };
const U17_ALG = [['critical', 'Act today', 'Same-day attention'], ['high', 'Late — escalated', 'Past the time the SOP allows; now with the next level'], ['medium', 'Follow up', 'Coming due or needs a follow-up']];
V.alerts = () => {
  const al = alerts(), mineL = al.filter(a => a.to === S.role);
  const who = S.alWhoSel === 'all' || (S.alWhoSel !== 'mine' && !mineL.length) ? 'all' : 'mine', L = who === 'mine' ? mineL : al;
  const rules = [...new Map(al.map(a => [(a.doc || '') + '|' + (a.r || ''), a])).values()].sort((x, y) => String(x.doc).localeCompare(String(y.doc)));
  const how = `Generated automatically from the escalation clauses of each SOP; each alert names the rule and who it goes to (Issue & Escalation Log, D-41). Rules behind the alerts open now:<ul class="u17rules">${rules.map(a => `<li>${a.doc ? docLink(a.doc) + ' ' : ''}${e(a.r || '')} <span class="muted">→ ${e(a.to)}</span></li>`).join('')}</ul>`;
  const row = a => { const go = u17AlTo(a), p = a.pid && P(a.pid);
    return `<div class="u17al" title="${e(a.r || '')}"><span class="sev ${a.sev}"></span><div class="u17alm">${e(a.m)}</div><span class="u17alp">${p ? e(p.short || p.name) : ''}</span><span class="u17alt">→ ${e(a.to)}</span>${go && (go[1].startsWith('#setup') ? canSee('setup') : canSee(go[1].slice(1))) ? `<button type="button" class="btn sm" data-act="u17AlGo" data-h="${go[1]}" data-pid="${e(a.pid || '')}">${go[0]}</button>` : '<span></span>'}</div>`; };
  const N = 8, open = S.alMoreOpen || {};   /* screen-only: which groups show every line */
  const groups = U17_ALG.map(([s, t, sub]) => { const g = L.filter(a => a.sev === s), all = open[s] || g.length <= N + 2, shown = all ? g : g.slice(0, N);
    return g.length ? card(`${t} <span class="u17n">${g.length}</span>`, `<div class="u17als">${shown.map(row).join('')}</div>${g.length > N + 2 ? `<div class="u17more"><button type="button" class="u16km" data-act="u17AlMore" data-v="${s}">${all ? 'Show fewer' : `Show ${g.length - N} more`}</button></div>` : ''}`, `<span class="sm muted">${sub}</span>`, true) : ''; }).join('');
  return head('Alerts & escalations', how) +
    u17Chips('alWhoSel', [['mine', 'Addressed to me', mineL.length], ['all', 'All', al.length]], who) +
    (groups || card('Alerts', `<div class="empty">${who === 'mine' ? 'Nothing is addressed to you. Choose “All” to see every open alert.' : 'No open alerts.'}</div>`, '', true));
};
Object.assign(ACT15, {
  u17AlGo: d => { if (d.pid && P(d.pid) && entOk(P(d.pid))) S.pf = d.pid; location.hash = d.h; },
  u17AlMore: d => { S.alMoreOpen = Object.assign({}, S.alMoreOpen); S.alMoreOpen[d.v] = !S.alMoreOpen[d.v]; rerender(); }
});

/* ---------- C. Activity log: newest 25 with "Show more"; chips for the kind of entry and the period, a person picker (the six tabs went) ---------- */
const U17_ACT_T = [['all', 'All'], ['later', 'Added later & late entries'], ['WBS', 'WBS changes'], ['Task', 'Tasks'], ['Approval', 'Approvals'], ['DPR', 'DPR']];
const U17_ACT_W = [['', 'Any time'], ['0', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days']];
V.activity = () => {
  const f = U17_ACT_T.some(x => x[0] === S.actTypeSel) ? S.actTypeSel : (S.actF && U17_ACT_T.some(x => x[0] === S.actF) ? S.actF : 'all');
  let rows = S.audit.map(a => ({ at: a.t, pid: a.pid, ent: a.ent, type: a.type || 'Update', what: a.what, by: a.who, flag: '' }))
    .concat((S.wbsLog || []).map(r => ({ at: r.at, pid: r.pid, type: 'WBS · ' + r.type, what: r.what + (r.reason ? ' — ' + r.reason : ''), by: r.by, flag: r.type === 'Added later' ? 'Added later' : '' })))
    .concat((S.tasks || []).flatMap(t => (t.log || []).map(l => ({ at: l.at, pid: t.pid, type: 'Task', what: `${t.id} ${t.t}: ${l.what}`, by: l.who === 'Created' ? (t.by || '') : roleName(l.who), flag: '' }))))   /* older task notes carry a role code or "Created" */
    .concat(S.dprs.filter(d => d.late).map(d => ({ at: d.late.at, pid: d.pid, type: 'DPR', what: `DPR for ${fd(d.date)} entered on ${fdt(d.late.at)}`, by: d.late.by, flag: 'Late entry' })))
    .concat(S.approvals.filter(a => a.decAt).map(a => ({ at: a.decAt, pid: a.pid, ent: a.ent || (/^crm/.test(a.kind || '') ? 'INH' : ''), type: 'Approval', what: `${a.id} ${a.status.toLowerCase()} – ${a.t} (requested ${fdt(apAt(a))}, target ${fds(apDue(a))})`, by: a.by, flag: a.decAt.slice(0, 10) > apDue(a) ? 'Decided late' : '' })));
  rows = rows.filter(r => uxAudOk(r) && (S.pf === 'ALL' || r.pid === S.pf || !r.pid));
  const typeN = k => k === 'all' ? rows.length : k === 'later' ? rows.filter(r => r.flag).length : rows.filter(r => r.type.startsWith(k)).length;
  if (f === 'later') rows = rows.filter(r => r.flag); else if (f !== 'all') rows = rows.filter(r => r.type.startsWith(f));
  const people = [...new Set(rows.map(r => r.by).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const by = people.includes(S.actBySel) ? S.actBySel : ''; if (by) rows = rows.filter(r => r.by === by);
  const w = U17_ACT_W.some(x => x[0] === S.actWhenSel) ? S.actWhenSel : '';
  if (w !== '') { const from = addDays(TODAY, -(+w)); rows = rows.filter(r => String(r.at || '').slice(0, 10) >= from); }
  rows.sort((a, b) => a.at < b.at ? 1 : -1);
  const n = 25 * (1 + (+S.actMoreOpen || 0)), shown = rows.slice(0, n);
  const filt = u17Chips('actTypeSel', U17_ACT_T.map(([k, l]) => [k, l, typeN(k)]).filter(x => x[0] === 'all' || x[2] || x[0] === f), f) +
    `<div class="row u17chips">${u17Chips('actWhenSel', U17_ACT_W, w).replace(/^<div class="row u17chips" role="group" aria-label="Filter">|<\/div>$/g, '')}<label class="u17by"><span class="sm muted">Person</span><select data-bind="actBySel" aria-label="Person"><option value="">Everyone</option>${people.map(p => `<option ${p === by ? 'selected' : ''}>${e(p)}</option>`).join('')}</select></label></div>`;
  return head('Activity log', 'Every entry and change with date, time and person — including activities added after the baseline, DPRs entered late and approvals decided after their target date.', pfSelect()) + filt +
    card(`${rows.length} entr${rows.length === 1 ? 'y' : 'ies'}${rows.length > shown.length ? ` · newest ${shown.length} shown` : ''}`, table([{ t: 'Date & time', f: r => `<span class="code">${fdt(r.at)}</span>` }, { t: 'Project', f: r => r.pid ? e(pname(r.pid)) : '<span class="muted">—</span>' }, { t: 'Type', f: r => pill(r.type, r.type.startsWith('WBS') ? 'info' : r.type === 'Task' ? '' : r.type === 'Approval' ? 'good' : '') }, { t: 'Activity', f: r => `<span class="sm">${e(r.what)}</span>` }, { t: 'By', f: r => `<span class="sm">${e(r.by || '—')}</span>` }, { t: '', f: r => r.flag ? pill(r.flag, 'warn') : '' }], shown, { empty: 'Nothing matches. Choose “All” or “Any time”.' }) +
      (rows.length > shown.length ? `<div class="u17more"><button type="button" class="u16km" data-act="u17ActMore">Show ${Math.min(25, rows.length - shown.length)} more</button> <span class="sm muted">${rows.length - shown.length} older</span></div>` : ''), '', true);
};
Object.assign(ACT15, {
  u17ActMore: () => { S.actMoreOpen = (+S.actMoreOpen || 0) + 1; rerender(); }
});
/* a new filter starts from the newest 25 again */
ACT15.u17Chip = (o => d => { if (/^act/.test(d.k || '')) S.actMoreOpen = 0; o(d); })(ACT15.u17Chip);
document.addEventListener('change', ev => { const t = ev.target; if (t && t.dataset && t.dataset.bind === 'actBySel') S.actMoreOpen = 0; }, true);

/* ---------- D. Pre-construction (Matri Globe): a click on a step shows only the enquiries at that step; the register shows the
              step and who has the enquiry now ("With": the owner of the step, or the approver while an approval is pending) ---------- */
V.precon = (o => () => {
  if (S.ent === 'INH') return o();
  const qs = S.enquiries.map(enqInit); const won = qs.filter(x => x.won).length, lost = qs.filter(x => x.lost).length;
  const quoted = qs.filter(x => x.stg >= 7 && !x.lost);
  const sel = /^[0-8]$/.test(String(S.enqStepSel)) ? +S.enqStepSel : -1, list = sel < 0 ? qs : qs.filter(x => x.stg === sel && !x.lost);
  const withOf = x => { if (x.lost || (x.won && x.stg >= 8 && x.pid)) return null; const ap = S.approvals.find(a => a.ref === x.id && a.status === 'Pending'); const nx = enqNextAction(x, ap); const own = nx.owner || STG_OWNER[x.stg]; return { own, appr: !!nx.appr, t: nx.appr ? 'approval pending' : nx.t }; };
  return head('Pre-construction', 'Enquiry → BOQ & drawings → BOQ vs drawing check → client queries → BOQ finalised → rate analysis → quotation approval → submission → won, then the project and its WBS are created and the quoted BOQ is linked to the WBS for billing.', `<button class="btn pri" data-act="newEnq">+ New enquiry</button>`) +
    `<div class="chain u17ch" style="grid-template-columns:repeat(9,minmax(0,1fr))">${ENQ_STAGES.map((s, i) => `<button type="button" class="lnk ${sel === i ? 'on' : ''}" aria-pressed="${sel === i}" data-act="u17EnqStep" data-v="${i}" title="${sel === i ? 'Show every enquiry' : 'Show only enquiries at this step'}"><span class="code">${String(i + 1).padStart(2, '0')}</span><b>${e(s)}</b><span>${qs.filter(x => x.stg === i && !x.lost).length}</span></button>`).join('')}</div>` +
    `<div class="kpis">${kpi('Enquiries this year', qs.filter(x => String(x.id).startsWith('ENQ/' + fyOf(TODAY) + '/')).length, 'ENQ/' + fyOf(TODAY) + ' series')}${kpi('Quoted value', inr(quoted.reduce((s, x) => s + quoteCalc(x).value, 0)), quoted.length + ' quotations')}${kpi('Win rate', pct(won / ((won + lost) || 1) * 100), won + ' won · ' + lost + ' lost')}${kpi('Open client queries', qs.reduce((s, x) => s + x.queries.filter(y => y.status !== 'Answered').length, 0), 'awaiting reply', 'warn')}${kpi('Past target quote date', qs.filter(x => x.stg < 7 && !x.lost && x.target < TODAY).length, 'shown in red', 'bad')}</div>` +
    card('Enquiry & Quotation Register ' + code('D-01'), (sel >= 0 ? `<div class="u17flt"><span class="sm">Step ${String(sel + 1).padStart(2, '0')} · ${e(ENQ_STAGES[sel])} — ${list.length} enquir${list.length === 1 ? 'y' : 'ies'}</span><button type="button" class="u16km" data-act="u17EnqStep" data-v="${sel}">Show all ${qs.length}</button></div>` : '') + table([
      { t: 'Enquiry', f: x => `<span class="code">${x.id}</span><div class="sm muted">${fds(x.date)} · ${e(x.source)}</div>` },
      { t: 'Client / work', f: x => `<b>${e(x.client)}</b><div class="sm muted">${e(x.work)} · ${e(x.loc)}</div>` },
      { t: 'Step', f: x => `${enqMini(x)}<div class="sm" style="margin-top:3px">${x.lost ? pill('Lost', 'bad') : x.won ? pill('Won ' + x.won.wo, 'good') : String(x.stg + 1).padStart(2, '0') + ' ' + e(enqStatus(x))}</div>` },
      { t: 'With', f: x => { const w = withOf(x); return w ? `<b class="sm">${e(w.own)}</b>${PEOPLE[w.own] ? `<span class="sm muted"> · ${e(PEOPLE[w.own])}</span>` : ''}<div class="sm muted">${w.appr ? pill('Approval pending', 'warn') : e(w.t)}</div>` : '<span class="muted">—</span>'; } },
      { t: 'BOQ check', f: x => x.items.length ? `<span class="sm">${x.items.filter(i => i.chk === 'OK' || i.chk === 'OK (revised)').length}/${x.items.length} OK${x.items.some(i => !/OK|Pending/.test(i.chk)) ? ' · <b style="color:var(--warn)">' + x.items.filter(i => !/OK|Pending/.test(i.chk)).length + ' exceptions</b>' : ''}</span>` : '<span class="muted sm">No BOQ yet</span>' },
      { t: 'Queries', f: x => x.queries.length ? `${x.queries.filter(y => y.status !== 'Answered').length} open / ${x.queries.length}` : '—' },
      { t: 'Target quote', f: x => `<span style="${x.stg < 7 && !x.lost && x.target < TODAY ? 'color:var(--bad);font-weight:600' : ''}">${fds(x.target)}</span>` },
      { t: 'Quotation', num: 1, f: x => x.stg >= 6 && x.items.length ? inr(quoteCalc(x).value) + `<div class="sm muted">margin ${quoteCalc(x).margin.toFixed(1)}%</div>` : inr(x.value) + '<div class="sm muted">indicative</div>' }
    ], list, { click: x => `data-href="#enq-${enqKey(x)}"`, empty: 'No enquiry is at this step.' }), '<span class="sm muted">Click an enquiry to open its workspace</span>', true);
})(V.precon);
Object.assign(ACT15, {
  u17EnqStep: d => { S.enqStepSel = String(S.enqStepSel) === String(d.v) ? '' : String(d.v); rerender(); }
});

/* ---------- E. Rate analysis library: the enquiries' rate approvals become the first tab; their row buttons are plain links ---------- */
const u17RlTab = () => ['enq', 'lib', 'master', 'proj', 'trend'].includes(S.rlTab) ? S.rlTab : (rateGatePanel() ? 'enq' : 'lib');
rlTabs = (o => function () {
  const s = o.apply(this, arguments), t = u17RlTab();
  if (t !== 'enq' && S.ent === 'INH' && !rateGatePanel()) return s;   /* Vardan has no enquiries to price */
  const out = s.replace('<div class="tabs">', `<div class="tabs"><button class="${t === 'enq' ? 'on' : ''}" data-act="rlTab" data-v="enq">Enquiries</button>`);
  return t === 'enq' ? out.replace(/<button class="on" data-act="rlTab" data-v="lib">/, '<button class="" data-act="rlTab" data-v="lib">') : out;
})(rlTabs);
V.ratelib = (o => () => {
  const t = u17RlTab(), keep = S.rlTab; if (t === 'enq') S.rlTab = 'lib';
  let s; try { s = o(); } finally { S.rlTab = keep; }
  try {
    const panel = rateGatePanel(); if (panel) s = s.replace(panel, '');
    const R = u15Dom(s), tabs = u15Kid(R, x => x.classList.contains('tabs')); if (!tabs) return s;
    if (t === 'enq') {
      tabs.querySelectorAll('button').forEach(b => { const on = b.dataset.v === 'enq'; b.classList.toggle('on', on); });
      while (tabs.nextSibling) tabs.nextSibling.remove();
      const kp = u15Kid(R, x => x.classList.contains('kpis')); if (kp) kp.remove();
      tabs.after(u15Dom(panel ? panel.replace(/<a class="btn sm pri" (href="#enq-[^"]*" data-tabto="rate")>Open rate analysis →<\/a>/g, '<a class="u17lnk" $1>Open rate analysis</a>') : card('Enquiry rate analyses', '<div class="empty">No enquiry is waiting for rates. Enquiries appear here from the BOQ check until the quotation is sent.</div>', '', true)));
    }
    return u15Html(R);
  } catch (x) { console.error('ux17 ratelib', x); return s; }
})(V.ratelib);

/* ---------- F. Projects: the same cards as My projects (figures only for people who may see them), a click opens the project;
              Matri Globe's button says what really happens — a new project starts as an enquiry ---------- */
V.projects = (o => () => {
  const s = o(); if (typeof s !== 'string') return s;
  try {
    const R = u15Dom(s), grid = R.querySelector('.grid.g3'); if (!grid) return s;
    const ent = S.ent, ok = k => S.role === 'MD' || (k === 'fin' ? canSee('cost') : k === 'pay' ? canSee('billing') : (k === 'sales' || k === 'coll') ? canSee(ent === 'INH' ? 'sales' : 'billing') : true);
    const C = u15Dom(projs().map(mypCard).join(''));
    C.querySelectorAll('.mypm').forEach(m => { const l = ((m.querySelector('.l') || {}).textContent || '').trim(), k = /^(Sold|Billed)$/.test(l) ? 'sales' : /^(Received|Collected|To collect)$/.test(l) ? 'coll' : l === 'To pay' ? 'pay' : ''; if (k && !ok(k)) m.remove(); });
    grid.innerHTML = ''; grid.classList.add('mypg');
    [...C.children].forEach(b => { const a = document.createElement('a'); a.className = b.className; a.href = '#project-' + String(b.dataset.pid || '').toLowerCase(); a.setAttribute('aria-label', b.getAttribute('aria-label') || ''); a.innerHTML = b.innerHTML; grid.appendChild(a); });
    const nb = R.querySelector('.ph .acts [data-act="newEnq"]');
    if (nb) { nb.textContent = '+ New project'; nb.title = 'A new project starts as an enquiry in Pre-construction'; const ph = R.querySelector('.ph'); if (ph) ph.insertAdjacentHTML('afterend', '<p class="sm muted u17help">A new project starts as an enquiry: it is priced and quoted in Pre-construction and becomes a project here when the client confirms the order.</p>'); }
    return u15Html(R);
  } catch (x) { console.error('ux17 projects', x); return s; }
})(V.projects);

/* ---------- G. Project page: six tabs — Overview · Plan (schedule, WBS and tasks) · Site (the latest daily reports and what is
              open on site) · Money (contract and bills, the margin for people who see Cost control) · Handover (the handover
              steps and every stage to handover) · Team (with the RACI). Each person sees the tabs they can use (Money: Billing or
              Cost control). The old tab names (Schedule, WBS & tasks, Contract & billing, Lifecycle & SOP) open the tab that now
              holds them. Overview starts with a "Next step" box: the stage, what the app sees still missing before its gate, who
              acts, and — for the MD and the Project Planning Head, who may edit a project — "Pass gate". Passing a gate now asks
              for a confirmation first; who may pass it is unchanged. ---------- */
const U17_PT = [['overview', 'Overview'], ['plan', 'Plan'], ['site', 'Site'], ['money', 'Money'], ['handover', 'Handover'], ['team', 'Team']];
const U17_PTA = { schedule: 'plan', wbs: 'plan', commercial: 'money', lifecycle: 'handover' };
PTABS.splice(0, PTABS.length, ...U17_PT, ...Object.keys(U17_PTA).map(k => [k, U17_PT.find(x => x[0] === U17_PTA[k])[1]]));   /* "Open the … tab" buttons name the new tab */
const u17PtOk = k => k !== 'money' || canSee('billing') || canSee('cost');
function u17PtOf(p) { let k = (S.pTab || {})[p.id] || 'overview'; k = U17_PTA[k] || k; return U17_PT.some(x => x[0] === k) && u17PtOk(k) ? k : 'overview'; }
const u17Re = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* the roles named before the first " — " or " · " of a row's second line ("Site Engineer with PM – Civil · …") */
const u17Who = s => { const h = String(s || '').replace(/<[^>]*>/g, '').split(/ — | · /)[0]; return ROLES.filter(r => new RegExp('(^|[^A-Za-z])' + u17Re(r) + '([^A-Za-z]|$)').test(h)); };
const u17StgName = (p, st) => st ? (p.ent === 'INH' ? st.inh : st.t) : '';
/* during execution: the work still to do, change requests not yet decided (variations are approved before the work) and open NCRs */
function u17ExecRows(p) {
  const pid = p.id, out = [], spi = p.plan ? p.act / p.plan : 1;
  if (p.act < 100) out.push({ t: `Work done ${p.act}% — plan ${p.plan}% by today`, s: `PM – Civil (${e(p.pm || '')}) · handover forecast ${u15Fdy(p.fend)}${p.fend > p.end ? ` — baseline ${u15Fdy(p.end)}` : ''}`, tone: spi < 0.8 ? 'bad' : spi < 0.95 ? 'warn' : '' });
  const crA = S.approvals.filter(a => a.kind === 'cr' && a.status === 'Pending' && a.pid === pid), cr = (S.crs || []).filter(c => c.pid === pid && !/Approved|Closed|Returned/.test(c.status || ''));
  if (cr.length) { const who = [...new Set(crA.map(approvalRole).filter(Boolean))];
    out.push({ t: `${cr.length} change request${cr.length > 1 ? 's' : ''} not yet decided`, s: `${who.length ? e(who.join(', ')) + ' · ' : ''}variations are approved before the work is done`, tone: crA.some(a => apDue(a) < TODAY) ? 'bad' : 'warn', btn: canSee('changes') ? 'Open Changes' : '', href: '#changes', act: 'pfTo', d: { pid }, who }); }
  const nc = (S.ncrs || []).filter(n => n.pid === pid && !n.closed), ncL = nc.filter(n => n.target && n.target < TODAY).length;
  if (nc.length) out.push({ t: `${nc.length} NCR${nc.length > 1 ? 's' : ''} open`, s: `Quality Engineer · closed once the rework is verified${ncL ? ` · ${ncL} past the target date` : ''}`, tone: ncL ? 'bad' : 'warn', btn: canSee('quality') ? 'Open Quality' : '', href: '#quality', act: 'pfTo', d: { pid } });
  return out;
}
function u17PjNext(p) {
  const st = STAGES[p.stage], nx = STAGES[p.stage + 1], gate = p.ent === 'INH' ? st.inhGate : st.gate;
  let rows = [];
  if (p.stage >= 8) rows = u15HoLeft(p).filter(x => !(x.d && x.d.v === 'lifecycle'));   /* "ready — pass the gate" is the gate line below */
  else if (p.stage >= 4) { const L = u15StartSteps(p); rows = L.every(x => x.done) ? (p.stage === 7 ? u17ExecRows(p) : []) : u15StartItems(L); }
  const key = 'pj:' + p.id, open = S.u15nxOpen === key, max = 3, list = open ? rows : rows.slice(0, max);
  let first = true; const mine = it => !!it.btn && (it.who || u17Who(it.s)).includes(S.role);   /* the orange button only on a row for the signed-in person */
  const rowsH = list.map(it => { const f = first && mine(it); if (f) first = false; return u15Row(it, f); }).join('');
  const gateBtn = p.stage < 9 && projCanEdit() ? `<button type="button" class="btn sm${!rows.length ? ' pri u13main' : ''}" data-act="u17Gate" data-pid="${e(p.id)}">Pass gate → ${e(u17StgName(p, nx))}</button>` : '';
  const body = (rows.length ? `<div class="fwl">${rowsH}</div>${rows.length > max ? `<button type="button" class="u15all" data-act="u15All" data-k="${e(key)}" aria-expanded="${open}">${open ? 'Show fewer' : `Show all ${rows.length}`}</button>` : ''}`
    : `<div class="u17none"><span aria-hidden="true">✓</span> ${p.stage >= 9 ? 'Nothing is open in the defect liability period.' : 'Nothing the app keeps track of is missing for this stage.'}</div>`) +
    `<div class="u17gate"><div class="sm"><b>${p.stage >= 9 ? 'To close the project' : 'Gate to ' + e(u17StgName(p, nx))}:</b> ${e(gate)}</div><div class="row">${gateBtn}<button type="button" class="u17lnk" data-act="pTab" data-pid="${e(p.id)}" data-v="handover">See every stage</button></div></div>`;
  return card('Next step' + (rows.length ? ' ' + pill(String(rows.length), rows.some(x => x.tone === 'bad') ? 'bad' : 'warn') : ''), body, `<span class="u17stg">Stage ${p.stage + 1} of ${STAGES.length} · ${e(u17StgName(p, st))}</span>`, true).replace('<section class="card">', '<section class="card u15nx u17pnx">');
}
/* Site: the latest daily reports, and what is open on site, each with a link to its page for this project */
function u17PjSite(p) {
  const pid = p.id, N = 7, D = S.dprs.filter(d => d.pid === pid).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  const wk = d => (d.lab || []).reduce((a, l) => a + (+l.pres || 0), 0), ph = d => (d.imgs || []).length || (+d.photos || 0), dn = d => (d.acts || []).filter(a => +a.act > 0).length;
  const go = (h, t) => canSee(h.slice(1)) ? `<a class="btn sm" href="${h}" data-act="pfTo" data-pid="${e(pid)}">${t}</a>` : '';
  const dprs = card(`Latest daily reports${D.length > N ? ` <span class="sm muted">· ${N} of ${D.length}</span>` : ''}`, table([
    { t: 'Date', f: d => `<b>${u15Fdy(d.date)}</b>` }, { t: 'Status', f: d => dprStPill(d) }, { t: 'Workers', num: 1, f: d => wk(d) },
    { t: 'Activities done', num: 1, f: d => dn(d) }, { t: 'Photos', num: 1, f: d => ph(d) },
    { t: '', f: d => `<button type="button" class="btn sm" data-act="viewDpr" data-id="${e(d.id)}">View</button>` }
  ], D.slice(0, N), { empty: dprOk(p) ? 'No daily report yet — the Site Engineer files one every working day.' : 'Daily reports start when the site is mobilised.' }), go('#diary', 'Open site diary'), true);
  const hi = (S.hindrances || []).filter(h => h.pid === pid && !h.to), nc = (S.ncrs || []).filter(n => n.pid === pid && !n.closed), inc = (S.incidents || []).filter(i => i.pid === pid && !i.closed);
  const rf = (S.rfis || []).filter(r => r.pid === pid && r.status === 'Open'), cr = (S.crs || []).filter(c => c.pid === pid && !/Approved|Closed|Returned/.test(c.status || ''));
  const pl = typeof pendLines === 'function' ? pendLines(pid).filter(x => x.d && x.d.pid === pid) : [], lt = (S.tasks || []).filter(t => t.pid === pid && t.status !== 'Done' && t.due && t.due < TODAY);
  const R = [['Hindrances open', hi.length, '#diary'], ['DPR lines to verify', pl.length, '#mb'], ['NCRs open', nc.length, '#quality'], ['Safety incidents open', inc.length, '#safety'], ['RFIs waiting for a reply', rf.length, '#changes'], ['Change requests not decided', cr.length, '#changes'], ['Tasks past their due date', lt.length, '#tasks']];
  const row = ([l, n, h]) => `<div class="snap-r"><span>${l}</span><b${n ? ' class="u17n0"' : ''}>${n || 'None'}</b>${n && canSee(h.slice(1)) ? `<a class="lnk sm" href="${h}" data-act="pfTo" data-pid="${e(pid)}">open</a>` : ''}</div>`;
  return `<div class="grid g21">${dprs}${card('Open on site', `<div class="snap">${R.map(row).join('')}</div>`).replace('<section class="card">', '<section class="card u17site">')}</div>`;
}
/* Handover: the handover steps once the project reaches completion (each opens Handover & DLP for this project) */
function u17PjHo(p) {
  if (p.stage < 8) return `<p class="sm muted u17help">The handover steps — snag list, handover documents, handover and the defect liability period — start at stage 9, ${e(u17StgName(p, STAGES[8]))}.</p>`;
  const ok = canSee('handover'), L = u15HoSteps(p).map(x => x.act === 'u15Go' ? Object.assign({}, x, { act: 'pfTo', d: { pid: p.id }, href: '#handover', noLink: x.noLink || !ok }) : x);
  return u15Bar(L, { label: 'Handover steps', cls: 'u15ho' }) + (ok ? `<p class="sm u17help"><a class="u17lnk" href="#handover" data-act="pfTo" data-pid="${e(p.id)}">Open Handover &amp; DLP for ${e(p.short)}</a></p>` : '');
}
projPage = (o => function (p, P_) {
  try {
    S.pTab = S.pTab || {}; const tab = u17PtOf(p), self = this;
    const part = k => { S.pTab[p.id] = k; const b = u15Dom(o.call(self, p, P_)).querySelector('.ptab-body'); return b ? b.innerHTML : ''; };
    let body;
    try {
      body = tab === 'plan' ? part('schedule') + part('wbs') : tab === 'money' ? part('commercial') : tab === 'team' ? part('team') : tab === 'site' ? u17PjSite(p)
        : tab === 'handover' ? u17PjHo(p) + part('lifecycle').replace(/data-act="advance"/g, 'data-act="u17Gate"') : u17PjNext(p) + part('overview');
    } finally { S.pTab[p.id] = tab; }
    const esc = alerts().filter(a => a.pid === p.id).length, late = (S.tasks || []).filter(t => t.pid === p.id && t.status !== 'Done' && t.due && t.due < TODAY).length;
    const badge = k => k === 'overview' && esc ? `<i>${esc}</i>` : k === 'plan' && late ? `<i>${late}</i>` : '';
    const tabs = `<div class="ptabs" role="tablist">${U17_PT.filter(([k]) => u17PtOk(k)).map(([k, t]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-act="pTab" data-pid="${e(p.id)}" data-v="${k}">${t}${badge(k)}</button>`).join('')}</div>`;
    return P_.H + tabs + `<div class="ptab-body">${body}</div>`;
  } catch (x) { console.error('ux17 project', x); return o.apply(this, arguments); }
})(projPage);
/* a figure pop-up's "Open the Money tab" goes only to someone who has that tab */
pjKp = (o => function (pid, k) { const r = o.apply(this, arguments); try { if (!u17PtOk('money')) document.querySelectorAll('.drawer [data-act="pjTabGo"][data-v="commercial"]').forEach(b => b.remove()); } catch (x) { } return r; })(pjKp);
Object.assign(ACT15, {
  pTab: (o => d => o(Object.assign({}, d, { v: U17_PTA[d.v] || d.v })))(ACT15.pTab),
  u17Gate: d => { const p = P(d.pid); if (!p || p.stage >= 9) return; const st = STAGES[p.stage], nx = STAGES[p.stage + 1];
    if (!confirm(`Move ${p.short} from “${u17StgName(p, st)}” to “${u17StgName(p, nx)}”?\n\nThe gate: ${p.ent === 'INH' ? st.inhGate : st.gate}\n\nThis is recorded in the project's history.`)) return;
    window.ACT.advance({ pid: p.id }); }
});

/* ---------- H. Project WBS: the rare, far-reaching actions — rebuild from the quotation, re-plan the timeline once it is planned,
              re-assign the template — sit under "More ▾" (each still opens its own window that explains what happens and asks
              before it changes anything); the warning banner says where the rebuild now is ---------- */
V.wbs = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string') return s;
  try {
    const R = u15Dom(s), acts = R.querySelector('.ph .acts'); if (!acts) return s;
    const p = P(S.pf), w = p && (S.wbs || {})[p.id], l2 = w ? w.els.filter(x => x.lvl === 2) : [], planned = l2.length > 0 && l2.every(x => x.ts);
    const mv = [], rb = R.querySelector('.signoff [data-act="wbsqRebuild"]');
    if (rb) { const so = rb.closest('.signoff'), row = rb.parentElement, t = so && so.querySelector('.sm'); rb.classList.remove('pri'); rb.textContent = 'Rebuild WBS from quotation'; mv.push(rb);
      if (t) t.insertAdjacentHTML('beforeend', ' Rebuild it from <b>More ▾</b> at the top.'); if (row) row.dataset.u17 = 'rb'; }
    const rp = planned ? R.querySelector('.signoff [data-act="tlReplan"]') : null;
    if (rp) { rp.classList.remove('pri'); rp.textContent = 'Re-plan the timeline'; mv.push(rp); }
    const ra = acts.querySelector('[data-act="assignTpl"]');
    mv.forEach(b => acts.appendChild(b)); if (ra) acts.appendChild(ra);
    R.querySelectorAll('[data-u17="rb"]').forEach(r => { if (!r.children.length) r.remove(); });
    return u15Html(R);
  } catch (x) { console.error('ux17 wbs', x); return s; }
})(V.wbs);

/* ---------- I. Schedule & look-ahead: opens on the look-ahead (the 2-week plan of the SOP, D-06); the full Gantt with the
              milestone tracker is the second tab, resources & S-curve the third. The look-ahead's title names this week and
              next from today's date (it named fixed dates). ---------- */
const U17_SCH = [['look', 'Look-ahead'], ['gantt', 'Gantt & milestones'], ['res', 'Resources & S-curve']];
V.schedule = (o => (...a) => {
  const t0 = S.schTab, tab = U17_SCH.some(x => x[0] === t0) ? t0 : 'look';
  let s; if (tab === 'look') S.schTab = 'gantt'; try { s = o(...a); } finally { S.schTab = t0; }
  if (typeof s !== 'string') return s;
  try {
    const R = u15Dom(s), tb = u15Kid(R, x => x.classList.contains('tabs')); if (!tb) return s;   /* no project with a schedule yet */
    tb.replaceWith(u15Dom(tabsHtml(tab, U17_SCH, 'schTab')));
    if (tab !== 'res') { const cs = [...R.children].filter(x => x.matches('section.card')), la = cs.find(c => /Look-ahead/i.test(u15H3(c)));
      cs.forEach(c => { if ((tab === 'look') !== (c === la)) c.remove(); }); }
    const h = R.querySelector('section.card header h3');
    if (h && /Look-ahead/i.test(h.textContent)) { const wd = (new Date(TODAY + 'T00:00:00').getDay() + 6) % 7, m1 = addDays(TODAY, -wd), m2 = addDays(m1, 7);
      [...h.childNodes].forEach(n => { if (n.nodeType === 3 && / · weeks of /.test(n.textContent)) n.textContent = n.textContent.replace(/ · weeks of .*$/, ` · weeks of ${fds(m1)} and ${fds(m2)}`); }); }
    return u15Html(R);
  } catch (x) { console.error('ux17 schedule', x); return s; }
})(V.schedule);

/* ---------- J. Task manager: a figure tile may lead to another page with a tab named in the link ("#reports?repTab=late") ---------- */
tlOk = (o => t => o(String(t || '').replace(/^go:#([a-z0-9-]+)\?[^|]*/i, 'go:#$1')))(tlOk);

/* ---------- K. Reports: a gallery — one card per report saying who it is for, when it is due and which is the latest. A report
              opens under "‹ All reports" with the same header every time: the project, then the date, week or month, then one
              "Share" (the phone's share sheet on a phone, otherwise the report text is copied for email or WhatsApp). The Task
              manager's late-stage register and Billing's reports (Matri Globe) are reports here too. The side menu opens the
              gallery; a link that names a report ("#reports?repTab=weekly") opens that report. ---------- */
const U17_RG = [['site', 'Site and progress'], ['month', 'Every month'], ['task', 'Tasks'], ['bill', 'Billing']];
const U17_RHOW = 'Each card says who the report is for, when it is due and which is the latest. Open one, choose the project and the date, week or month at the top, then Share copies the report text (on a phone it opens the share sheet). The reports follow the SOP forms: daily progress D-08, receipt log D-14, weekly progress D-11, monthly MIS D-40, KRA scorecard D-44, monthly safety S-09.';
function u17Reps() {
  const epc = S.ent === 'EPC';
  const L = [
    ['daily', 'site', 'Daily progress report (DPR)', 'PM – Civil, MD and PMC', 'Every day by 6:30 pm · Site Engineer'],
    ['receipt', 'site', 'Daily report receipt log', 'PM – Civil and MD', 'Next morning by 10 am · PMC'],
    ['weekly', 'site', 'Weekly progress report', epc ? 'the client and MD' : 'MD', 'Mondays by 11 am · PM – Civil'],
    ['monthly', 'month', 'Monthly MIS', 'MD — monthly review on the 7th', 'By the 5th · PM – Commercial'],
    ['portfolio', 'month', 'Portfolio MIS', 'MD', 'Every month · PMC'],
    ['kra', 'month', 'KRA scorecard', 'MD — monthly review on the 7th', 'Scores by the 5th · PMC'],
    ['safetym', 'month', 'Monthly safety report', 'PM – Civil and MD', 'By the 3rd of the next month · Safety Officer']
  ].map(([k, g, t, who, when]) => ({ k, g, t, who, when }));
  if (canSee('tasks')) L.push({ k: 'late', g: 'task', t: 'Late-stage tasks', who: 'MD and Project Planning Head', when: 'Any time · from the Task manager' });
  if (epc && canSee('billing') && typeof REPS !== 'undefined') REPS.forEach(([x, t, f]) => L.push({ k: 'bill-' + x, g: 'bill', x, t, who: 'PM – Commercial and MD', when: f + ' · from the billing records' }));
  return L;
}
/* the projects the daily, weekly and monthly reports offer (the same list as the report page itself) */
const u17RepEx = () => projs().filter(p => S.acts[p.id] && p.stage === 7 || p.id === 'P4' && entOk(p) || p.stage >= 4 && p.stage <= 8 && (S.wbs[p.id] || S.dprs.some(d => d.pid === p.id)));
/* the receipt log opens two days back; a Sunday is not in its list of days, so it opens on the Saturday before */
const u17RecDate = () => { const d = S.recDate || addDays(TODAY, -2); return dow(d) === 0 ? addDays(d, -1) : d; };
function u17RepLatest(r, p) {
  const mo = monthName(TODAY.slice(0, 7));
  if (r.k === 'daily') { const d = p && S.dprs.filter(x => x.pid === p.id).map(x => x.date).sort().pop(); return d ? 'Latest: ' + fds(d) : 'No DPR yet for this project'; }
  if (r.k === 'receipt') { const d = u17RecDate(), ps = S.projects.filter(x => x.stage === 7 || x.id === 'P4' || S.dprs.some(y => y.pid === x.id)).filter(entOk); return `${fds(d)}: ${ps.filter(x => S.dprs.some(y => y.pid === x.id && y.date === d)).length} of ${ps.length} received`; }
  if (r.k === 'weekly') return 'Latest: week ending ' + fds(repWeeks()[0]);
  if (r.k === 'monthly') return 'Latest: ' + monthName(repMonths()[1]);
  if (r.k === 'safetym') return p && S.safety[p.id] ? mo + ' so far' : 'No safety data for this project';
  if (r.k === 'portfolio' || r.k === 'kra') return mo + ' so far';
  if (r.k === 'late') { const n = S.tasks.filter(t => P(t.pid) && entOk(P(t.pid)) && scopeOk(P(t.pid)) && (tSt(t) !== 'Draft' || tIsAssigner(t)) && (t.post || tPost(t))).length; return n ? `${n} task${n > 1 ? 's' : ''} after the baseline` : 'No task after the baseline'; }
  return r.x === 'cost' ? 'For the dates you choose' : 'Up to today';
}
function u17RepGallery(L, p) {
  return U17_RG.map(([g, gt]) => { const R = L.filter(r => r.g === g); if (!R.length) return '';
    return `<div class="u17rg" role="group" aria-label="${e(gt)}"><h2 class="u17rgh">${e(gt)}</h2><div class="u17rgg">${R.map(r => `<button type="button" class="u17rc" data-act="repTab" data-v="${e(r.k)}"><span class="u17rct">${e(r.t)}</span><span class="u17rcm"><i>For</i>${e(r.who)}</span><span class="u17rcm"><i>When</i>${e(r.when)}</span><span class="u17rcl">${e(u17RepLatest(r, p))}</span></button>`).join('')}</div></div>`; }).join('');
}
const u17RepBar = r => `<div class="u17rbar"><button type="button" class="u17lnk" data-act="repTab" data-v="all">‹ All reports</button><div class="u17rbt"><b>${e(r.t)}</b><span>For ${e(r.who)} · ${e(r.when)}</span></div></div>`;
const U17_SHARE = '<button type="button" class="btn pri" data-act="u17Share" title="On a phone: share the report. On a computer: copy the report text to paste into email or WhatsApp.">Share</button>';
const u17Psel = (ps, cur, all) => `<select data-bind="pf" aria-label="Project">${all ? `<option value="ALL" ${cur === 'ALL' ? 'selected' : ''}>All projects</option>` : ''}${ps.map(p => `<option value="${p.id}" ${cur === p.id ? 'selected' : ''}>${e(p.code + ' · ' + p.short)}</option>`).join('')}</select>`;
/* a billing report (Matri Globe): its project, dates and Excel move into the page header; the project follows the project switch */
function u17BillRep(r) {
  b3Init(); S.repK = r.x;
  const ps = projs().filter(p => S.contracts[p.id]), allP = r.x === 'age' || r.x === 'recv';
  if (ps.some(p => p.id === S.pf)) S.billP = S.pf;
  const R = u15Dom(reportsTab()); [...R.children].filter(x => x.classList.contains('secnav')).forEach(x => x.remove());
  const bb = u15Kid(R, x => x.classList.contains('billbar')); let ctl = '';
  if (bb) {
    if (!allP && ps.length) ctl += u17Psel(ps, S.billP);
    bb.querySelectorAll('input[data-rp]').forEach(i => { const lb = bb.querySelector(`label[for="${i.id}"]`), t = lb ? lb.textContent.trim() : ''; ctl += `<label class="u17dl"><span>${e(t)}</span><input type="date" data-rp="${e(i.dataset.rp)}" value="${e(i.value)}"></label>`; });
    ctl += '<button type="button" class="btn" data-act="repXls">⬇ Excel</button>'; bb.remove();
  }
  return head('Reports', U17_RHOW, ctl + U17_SHARE) + u17RepBar(r) + `<div class="u17rbody">${u15Html(R)}</div>`;
}
V.reports = (o => (...a) => {
  const L = u17Reps(), r = L.find(x => x.k === S.repTab);
  try {
    if (!r) {   /* the gallery */
      const ex = u17RepEx(); if (!ex.find(p => p.id === S.pf)) S.pf = ex[0] ? ex[0].id : firstP();
      return head('Reports', U17_RHOW, ex.length ? u17Psel(ex, S.pf) : '') + u17RepGallery(L, P(S.pf));
    }
    if (r.k === 'late') {
      const ps = projs().filter(p => S.tasks.some(t => t.pid === p.id)); if (S.pf !== 'ALL' && !ps.some(p => p.id === S.pf)) S.pf = 'ALL';
      return head('Reports', U17_RHOW, u17Psel(ps, S.pf, true) + U17_SHARE) + u17RepBar(r) + `<div class="u17rbody">${taskLateHtml()}</div>`;
    }
    if (r.g === 'bill') return u17BillRep(r);
  } catch (x) { console.error('ux17 reports', x); }
  if (!r) return o(...a);
  const rd = S.recDate; if (r.k === 'receipt') S.recDate = u17RecDate();
  let s; try { s = o(...a); } finally { if (r.k === 'receipt') { if (rd === undefined) delete S.recDate; else S.recDate = rd; } }
  if (typeof s !== 'string') return s;
  try {
    const R = u15Dom(s), ph = u15Kid(R, x => x.classList.contains('ph')); if (!ph) return s;
    const tb = u15Kid(R, x => x.classList.contains('tabs')); if (tb) tb.remove();
    const cp = ph.querySelector('[data-act="copyRep"]'); if (cp) cp.replaceWith(u15Dom(U17_SHARE));
    const body = document.createElement('div'); body.className = 'u17rbody'; while (ph.nextSibling) body.appendChild(ph.nextSibling);
    R.appendChild(u15Dom(u17RepBar(r))); R.appendChild(body);
    return u15Html(R);
  } catch (x) { console.error('ux17 reports', x); return s; }
})(V.reports);
/* "where am I": Reports / the report's name */
function u17RepCrumb() {
  if (route !== 'reports') return; const r = u17Reps().find(x => x.k === S.repTab), ey = document.querySelector('#work .ph .eyebrow'); if (!r || !ey || ey.querySelector('.u17rcb')) return;
  const b = ey.querySelector('b'); if (b) b.outerHTML = `<a href="#" class="u17rcb" data-act="repTab" data-v="all">${e(b.textContent)}</a><span>/</span><b>${e(r.t)}</b>`;
}
/* the side menu and the phone bar open the gallery */
document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('#nav a[href="#reports"], #tabbar a[href="#reports"]')) S.repTab = 'all'; }, true);
Object.assign(ACT15, {
  u17Share: () => {
    const el = document.getElementById('sheet') || document.querySelector('#work .u17rbody'); if (!el) return;
    const r = u17Reps().find(x => x.k === S.repTab), txt = el.innerText;
    const sel = () => { selectEl(el); toast('Text selected — press Ctrl/Cmd + C'); };
    const copy = () => { try { navigator.clipboard.writeText(txt).then(() => toast('Report text copied — paste it into email or WhatsApp'), sel); } catch (x) { sel(); } };
    if (navigator.share && window.matchMedia && matchMedia(PHONE_MQ).matches) { navigator.share({ title: r ? r.t : 'Report', text: txt }).catch(err => { if (!err || err.name !== 'AbortError') copy(); }); return; }
    copy();
  }
});

/* ---------- L. Billing (Matri Globe): two groups and the contract — Client bills (the steps Work done · RA bill · Approved ·
              Sent to client · Collected are its tabs) · Subcontractor bills · Contract (baseline and variations). Billing
              reports are in Reports; an old link to them opens the report there. ---------- */
const U17_BG = [['client', 'Client bills', ['ra', 'work', 'bills']], ['subs', 'Subcontractor bills', ['subs']], ['contract', 'Contract', ['baseline', 'vos']]];
u15RaSteps = (o => function (pid, tab) {
  const L = o.apply(this, arguments), sel = tab === 'work' ? 'ver' : tab === 'bills' ? 'paid' : (['appr', 'sent'].includes(S.raStepSel) ? S.raStepSel : 'draft');
  return L.map(x => Object.assign(x, x.k === 'ver' ? { l: 'Work done', act: 'billTab', d: { v: 'work' } } : x.k === 'draft' ? { l: 'RA bill', act: 'u15Ra', d: { v: '' } } : {}, { on: x.k === sel }));
})(u15RaSteps);
V.billing = (o => (...a) => {
  if (S.ent !== 'EPC') return o(...a);
  if (S.billTab === 'reports') S.billTab = 'ra';
  if (S.raStepSel === 'draft' || S.raStepSel === 'ver') S.raStepSel = '';
  const s = o(...a); if (typeof s !== 'string') return s;
  try {
    const tab = S.billTab || 'ra', R = u15Dom(s), tb = u15Kid(R, x => x.classList.contains('tabs')); if (!tb) return s;
    const vos = tb.querySelector('[data-v="vos"]'), vosTxt = vos ? vos.textContent.trim() : 'Variations', vn = (/\((\d+)\)/.exec(vosTxt) || [])[1];
    const g = U17_BG.find(x => x[2].includes(tab)) || U17_BG[0];
    let h = `<div class="tabs" role="tablist" aria-label="Billing">${U17_BG.map(([k, l, ts]) => `<button type="button" role="tab" aria-selected="${g[0] === k}" class="${g[0] === k ? 'on' : ''}" data-act="billTab" data-v="${ts[0]}">${l}${k === 'contract' && vn ? ` <span class="u17n">${vn}</span>` : ''}</button>`).join('')}</div>`;
    if (g[0] === 'contract') h += `<div class="tabs u17show" role="group" aria-label="Contract">${[['baseline', 'Contract baseline'], ['vos', vosTxt]].map(([k, l]) => `<button type="button" aria-pressed="${tab === k}" class="${tab === k ? 'on' : ''}" data-act="billTab" data-v="${k}">${e(l)}</button>`).join('')}</div>`;
    const pid = S.billP;
    if (tab === 'work' && P(pid) && (S.contracts || {})[pid]) h += u15Bar(u15RaSteps(pid, 'work'), { label: 'Client bill steps', cls: 'u15bill' }) + u15Next('ra:' + pid, u15RaWait(pid), false);
    tb.replaceWith(u15Dom(h));
    return u15Html(R);
  } catch (x) { console.error('ux17 billing', x); return s; }
})(V.billing);
parseRoute = (o => function () {
  const r0 = o.apply(this, arguments);
  try { if (route === 'billing' && S.ent === 'EPC' && S.billTab === 'reports') { S.billTab = 'ra'; S.repTab = 'bill-' + (S.repK || 'wip'); if (canSee('reports')) { route = 'reports'; u16Rep('#reports'); } } } catch (x) { console.error('ux17 route', x); }
  return r0;
})(parseRoute);

window.erpPost = (o => () => { if (o) o(); try { u17RepCrumb(); } catch (x) { console.error('ux17 crumb', x); } })(window.erpPost);

/* ---------- M. Daily site diary: a 14-day strip on top (filed or missing, per project on site), then the latest 7 DPRs with
              "Show 7 more" (review: "A 14-day strip on top (filled or missing), then the latest 7 DPRs with 'Show more'").
              Same projects and days as "Days without a DPR" below: stages 6–8, from the project start, Sundays count
              (owner, 6 Dec 2026: the DPR date list includes Sundays). A missing day can be entered while the DPR form allows
              it (not locked by the 48-hour rule — PM – Civil unlocks older days on Work verification). ---------- */
const U17_DSTEP = 7;
function u17Strip() {
  const ps = projs().filter(p => p.stage >= 6 && p.stage <= 8 && (S.pf === 'ALL' || S.pf === p.id)); if (!ps.length) return '';
  const days = []; for (let k = 13; k >= 0; k--) days.push(addDays(TODAY, -k));
  const can = canSee('diary') && typeof dprForm === 'function';
  const hd = `<div class="u17sr u17sh" aria-hidden="true"><span class="u17sp"></span>${days.map(d => `<span class="u17sd${d === TODAY ? ' u17st' : ''}"><i>${WDAY[dow(d)].slice(0, 2)}</i><b>${+d.slice(8)}</b></span>`).join('')}</div>`;
  const rows = ps.map(p => {
    const by = {}; S.dprs.forEach(d => { if (d.pid === p.id) by[d.date] = d; }); let miss = 0;
    const cells = days.map(d => { const x = by[d], lab = `${fds(d)}, ${WDAY[dow(d)]}`, sm = `<small>${WDAY[dow(d)].slice(0, 2)} ${+d.slice(8)}</small>`;   /* the day, shown in the cell on phones */
      if (x) { const st = dprSt(x), cls = st === 'Approved' ? 'ok' : st === 'Returned' ? 'ret' : 'wait', w = st === 'Approved' ? 'approved' : st === 'Returned' ? 'returned' : 'waiting for approval';
        return `<button type="button" class="u17sc ${cls}" data-act="viewDpr" data-id="${e(x.id)}" title="DPR of ${lab} — ${w}" aria-label="DPR of ${lab}, ${w}">${sm}✓</button>`; }
      if (p.start && d < p.start) return `<span class="u17sc na" title="${lab} — before the site started">${sm}</span>`;
      if (d === TODAY) return can ? `<button type="button" class="u17sc due" data-act="uxDprDay" data-pid="${p.id}" data-date="${d}" title="Today's DPR is due by 6:30 pm — click to fill it" aria-label="Today's DPR, due by 6:30 pm">${sm}due</button>` : `<span class="u17sc due" title="Today's DPR is due by 6:30 pm">${sm}due</span>`;
      miss++;
      return can && !dprLocked(p.id, d) ? `<button type="button" class="u17sc miss" data-act="uxDprDay" data-pid="${p.id}" data-date="${d}" title="No DPR for ${lab} — click to enter it" aria-label="No DPR for ${lab}, enter it">${sm}✗</button>`
        : `<span class="u17sc miss" title="No DPR for ${lab} — locked after 48 hours; PM – Civil can unlock it">${sm}✗</span>`; });
    return `<div class="u17sr"><span class="u17sp"><b title="${e(p.short)}">${e(p.short)}</b><span class="u17sm${miss ? '' : ' ok'}">${miss ? `${miss} day${miss > 1 ? 's' : ''} missing` : 'all filed'}</span></span>${cells.join('')}</div>`; }).join('');
  return card('Last 14 days', `<div class="u17strip" role="group" aria-label="Daily reports of the last 14 days">${hd}${rows}</div>` +
    `<p class="u17slg"><span><i class="u17sc ok">✓</i>approved</span><span><i class="u17sc wait">✓</i>waiting for approval</span><span><i class="u17sc ret">✓</i>returned</span><span><i class="u17sc miss">✗</i>no DPR</span><span class="muted">Click a day to open its DPR or to enter a missing one.</span></p>`);
}
V.diary = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string') return s;
  try {
    const R = u15Dom(s), ls = [...R.children].find(x => x.matches('section.card') && x.querySelector('.dprlist')); if (!ls) return s;
    const st = u17Strip(); if (st) ls.before(u15Dom(st));
    const trs = [...ls.querySelectorAll('.dprlist tbody > tr')], n = Math.max(U17_DSTEP, +S.diaryOpen || 0), tot = inPf(S.dprs).length;
    trs.slice(n).forEach(x => x.remove());
    const sh = Math.min(n, trs.length), more = tot > sh;   /* the base list follows S.diaryOpen (app.js), so the next rows are there */
    const h3 = ls.querySelector(':scope > header h3'); if (h3) h3.textContent = 'Latest daily reports';
    const nt = ls.querySelector(':scope > header .row'); if (nt) nt.innerHTML = `<span class="sm muted">${sh} of ${tot} · click a row to open</span>`;
    if (more || n > U17_DSTEP) ls.querySelector(':scope > .bd').insertAdjacentHTML('beforeend', `<div class="u17lm">${more ? `<button type="button" class="btn sm" data-act="u17DiaryMore">Show ${Math.min(U17_DSTEP, tot - sh)} more</button>` : ''}${n > U17_DSTEP ? '<button type="button" class="u17lnk" data-act="u17DiaryMore" data-v="0">Show only the latest 7</button>' : ''}</div>`);
    return u15Html(R);
  } catch (x) { console.error('ux17 diary', x); return s; }
})(V.diary);
ACT15.u17DiaryMore = d => { S.diaryOpen = d.v === '0' ? 0 : Math.max(U17_DSTEP, +S.diaryOpen || 0) + U17_DSTEP; rerender(); };

/* ---------- N. Equipment & machinery: one orange button per tab (Register: + Equipment, Daily log: + Log entry, Maintenance:
              + Breakdown / service), one action per register row (Log; "Breakdown / service" under ⋯), and the 4 figures
              that belong to the tab first (the other two under "Show 2 more figures"). Figures unchanged. ---------- */
const U17_EQK = { reg: ['On site', 'Breakdowns', 'Utilisation', 'Hire'], log: ['Utilisation', 'Idle', 'Fuel', 'On site'], maint: ['Breakdowns', 'On site', 'Utilisation', 'Idle'], hire: ['Hire', 'Utilisation', 'Idle', 'Fuel'] };
U13_MAIN.equipment = () => ({ reg: 'eqNew', log: 'eqLogNew', maint: 'eqMaintNew' })[S.eqTab || 'reg'] || '';
V.equipment = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string') return s;
  try {
    const tab = S.eqTab || 'reg', R = u15Dom(s), ph = u15Kid(R, x => x.classList.contains('ph')), kp = u15Kid(R, x => x.classList.contains('kpis'));
    if (tab === 'maint' && ph) { const ac = ph.querySelector('.acts'); if (ac && !ac.querySelector('[data-act="eqMaintNew"]')) ac.insertAdjacentHTML('beforeend', '<button class="btn" data-act="eqMaintNew">+ Breakdown / service</button>'); }
    if (kp) { const ks = [...kp.children].filter(x => x.matches('.kpi')), lab = x => ((x.querySelector('.l') || {}).textContent || '').trim(), ord = U17_EQK[tab] || [];
      const rank = x => { const i = ord.findIndex(w => lab(x).startsWith(w)); return i < 0 ? 99 : i; };
      ks.map((x, i) => [x, i]).sort((p, q) => rank(p[0]) - rank(q[0]) || p[1] - q[1]).forEach(([x]) => kp.appendChild(x)); }
    if (tab === 'reg') u14Fold(R, 'td > .row', '[data-act="eqLogNew"]');
    return u15Html(R);
  } catch (x) { console.error('ux17 equipment', x); return s; }
})(V.equipment);

/* ---------- O. Safety: tabs Daily reports · Checklists · Incidents (review). Orange "+ Daily safety report" (on Checklists:
              "+ Safety checklist"); "Report incident" (was "+ Incident report") stays in view as a red outline button on
              every tab. The Checklists tab lists the checklists made from Safety templates (Setup › Project templates ›
              Checklists) — the same records as before, nothing new is stored. Open tab: screen-only S.safTab. ---------- */
const U17_SAFK = { daily: ['Toolbox talks', 'Active permits', 'Man-days', 'Lost-time'], chk: ['Toolbox talks', 'Active permits', 'Man-days', 'Lost-time'], inc: ['Lost-time', 'Near-misses', 'First-aid', 'Man-days'] };
const u17SafTab = () => ['daily', 'chk', 'inc'].includes(S.safTab) ? S.safTab : 'daily';
const u17SafChk = () => { const cat = id => (S.clMaster || []).find(m => m.id === id); return inPf(S.checklists || []).filter(x => (cat(x.tpl) || {}).cat === 'Safety'); };
const u17IncOpen = i => { const st = typeof sirSt === 'function' ? sirSt(i) : (i.closed ? 'Closed' : 'Open'); return st !== 'Closed' && st !== 'Cancelled'; };
U13_MAIN.safety = () => u17SafTab() === 'chk' ? 'clUse' : 'newSafRep';
V.safety = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string') return s;
  try {
    const tab = u17SafTab(), R = u15Dom(s), ph = u15Kid(R, x => x.classList.contains('ph')), kp = u15Kid(R, x => x.classList.contains('kpis'));
    const h3 = x => ((x.querySelector(':scope > header h3') || {}).textContent || '').trim();
    const kids = [...R.children], g2 = kids.find(x => x.matches('.grid.g2')), reg = kids.find(x => x.matches('section.card') && /^Incident register/.test(h3(x))), dr = kids.find(x => x.matches('section.card') && /^Daily safety reports/.test(h3(x)));
    R.querySelectorAll('[data-act="newSir"]').forEach(b => { b.textContent = 'Report incident'; if (b.closest('.ph')) b.classList.add('u16keep'); });
    if (kp) { const ks = [...kp.children].filter(x => x.matches('.kpi')), lab = x => ((x.querySelector('.l') || {}).textContent || '').trim(), ord = U17_SAFK[tab];
      const rank = x => { const i = ord.findIndex(w => lab(x).startsWith(w)); return i < 0 ? 99 : i; };
      ks.map((x, i) => [x, i]).sort((p, q) => rank(p[0]) - rank(q[0]) || p[1] - q[1]).forEach(([x]) => kp.appendChild(x)); }
    const CL = u17SafChk(), nOpen = inPf(S.incidents || []).filter(u17IncOpen).length;
    const tabs = `<div class="tabs" role="tablist" aria-label="Safety">${[['daily', 'Daily reports', 0, ''], ['chk', 'Checklists', CL.length, ''], ['inc', 'Incidents', nOpen, `${nOpen} open`]].map(([k, l, n, t]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-act="safTab" data-v="${k}"${t ? ` title="${t}"` : ''}>${l}${n ? ` <span class="u17n">${n}</span>` : ''}</button>`).join('')}</div>`;
    [g2, reg, dr].forEach(x => { if (x) x.remove(); });
    let body = '';
    if (tab === 'daily') body = (dr ? dr.outerHTML : '') + (g2 ? g2.outerHTML : '');
    else if (tab === 'inc') body = reg ? reg.outerHTML : '';
    else body = card('Safety checklists ' + code('S-04'), table([
      { t: 'Date', f: x => `<b>${fds(x.date)}</b><div class="sm muted">${code(x.id)}</div>` },
      { t: 'Checklist', f: x => `<b>${e(x.type)}</b><div class="sm muted">${e(pname(x.pid))} · ${e(x.loc || '')}</div>` },
      { t: 'Points OK', f: x => e(x.items || '') },
      { t: 'Result', f: x => x.status === 'Signed' ? pill('Signed', 'good') : pill(x.status || 'Rework', 'bad') + (x.hold ? `<div class="sm" style="color:var(--bad);white-space:normal;max-width:320px">Not OK: ${e(x.hold)}</div>` : '') },
    ], CL.slice(0, 100), { empty: 'No safety checklist yet — use “+ Safety checklist” for the daily inspection (S-04).' }), `<span class="sm muted">${CL.length} checklist${CL.length === 1 ? '' : 's'}${CL.length > 100 ? ' · latest 100 shown' : ''}</span>`, true);
    const at = kp || ph; if (at) at.after(u15Dom(tabs + body)); else R.appendChild(u15Dom(tabs + body));
    const ac = ph && ph.querySelector('.acts'), sir = ac && ac.querySelector(':scope > [data-act="newSir"]'), mn = ac && ac.querySelector(`:scope > [data-act="${U13_MAIN.safety()}"]`);
    if (sir) ac.appendChild(sir); if (mn) ac.appendChild(mn);   /* … · Report incident · main (orange) at the right, as on every page */
    return u15Html(R);
  } catch (x) { console.error('ux17 safety', x); return s; }
})(V.safety);
ACT15.safTab = d => { S.safTab = d.v; rerender(); };

/* ---------- P. Work verification (Measurement Book): one "Verify" per queue row (Verify with change / Reject under ⋯), tick
              several lines and "Verify selected" (each line verified exactly as its own Verify button does), and the
              Measurement Book grouped by WBS item with its BOQ item numbers — latest 3 entries per item, "Show all N
              entries", 20 items at a time. The project picker and "Unlock a back-dated DPR" move into the page header.
              Screen-only: S.mbgOpen (items shown), S.mbxOpen (items opened). ---------- */
const U17_MBG = 20, U17_MBE = 3;
function u17MbBook(pf) {
  const ver = allLines(pf).filter(x => VOK(vsOf(x.a))), G = {};
  ver.forEach(x => { const k = x.d.pid + '|' + (x.el ? x.el.c : '~' + (x.a.n || x.a.a || '')); (G[k] = G[k] || { k, pid: x.d.pid, el: x.el, n: x.a.n || x.a.a || '', L: [] }).L.push(x); });
  const gs = Object.values(G); gs.forEach(g => { g.L.sort((a, b) => b.d.date.localeCompare(a.d.date) || String(b.a.vat || '').localeCompare(String(a.a.vat || ''))); g.last = g.L[0].d.date; });
  gs.sort((a, b) => b.last.localeCompare(a.last) || String(a.el ? a.el.c : a.n).localeCompare(String(b.el ? b.el.c : b.n), undefined, { numeric: true }));
  const nG = Math.max(U17_MBG, +S.mbgOpen || 0), open = S.mbxOpen || {};
  const cols = [
    { t: 'Date', f: x => `<b>${fds(x.d.date)}</b><div class="sm muted">${WDAY[dow(x.d.date)]}</div>` },
    { t: 'Location', f: x => `<span class="sm">${e(x.a.loc || '—')}</span>` },
    { t: 'Submitted', num: 1, f: x => fq(+x.a.q0 || +x.a.act, x.a.u) },
    { t: 'Verified', num: 1, f: x => `<b>${fq(+x.a.act, x.a.u)}</b> ${e(x.a.u || '')}` },
    { t: 'Change reason', f: x => vsOf(x.a) === 'Verified with change' ? `<span class="sm">${e(x.a.vr || '')}</span>` : '' },
    { t: 'Verified by', f: x => `<span class="sm">${e(x.a.vby || '')}</span><div class="code">${fdt(x.a.vat)}</div>` },
    { t: '', f: x => `<button class="btn sm" data-act="mbRev" data-k="${lkey(x)}">Reverse</button>` }];
  const body = gs.slice(0, nG).map(g => { const c = (S.contracts || {})[g.pid], nos = g.el && c ? c.items.filter(it => it.wbs === g.el.c).map(it => it.no) : [], all = !!open[g.k];
    return `<div class="u17mbg"><div class="u17mbh"><b>${g.el ? `${code(g.el.c)} ${e(g.el.n)}` : e(g.n)}</b><span class="sm muted">${e(pname(g.pid))}${nos.length ? ` · BOQ item${nos.length > 1 ? 's' : ''} ${e(nos.join(', '))}` : g.el ? '' : ' · not linked to a WBS item'} · ${g.L.length} entr${g.L.length === 1 ? 'y' : 'ies'} · latest ${fds(g.last)}</span></div>` +
      table(cols, all ? g.L : g.L.slice(0, U17_MBE)) +
      (g.L.length > U17_MBE ? `<div class="u17lm"><button type="button" class="u17lnk" data-act="u17MbOpen" data-g="${e(g.k)}">${all ? 'Show the latest ' + U17_MBE : `Show all ${g.L.length} entries`}</button></div>` : '') + '</div>'; }).join('');
  const more = gs.length > nG ? `<div class="u17lm"><button type="button" class="btn sm" data-act="u17MbMore">Show ${Math.min(U17_MBG, gs.length - nG)} more items</button><span class="sm muted">${nG} of ${gs.length} items</span></div>` : '';
  return card('Measurement Book — verified quantities by item', ver.length ? body + more : '<div class="empty">No verified quantities yet.</div>',
    `<span class="sm muted">${ver.length} verified line${ver.length === 1 ? '' : 's'} in ${gs.length} item${gs.length === 1 ? '' : 's'} · totals per BOQ item: “MB abstract by BOQ item”. Corrections are made by PM – Civil with a reason; the original stays in the record.</span>`, true);
}
V.mb = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string') return s;
  try {
    const tab = S.mbTab || 'queue', pf = S.pf && S.pf !== 'ALL' ? S.pf : null, R = u15Dom(s), ph = u15Kid(R, x => x.classList.contains('ph')), ac = ph && ph.querySelector('.acts');
    const sel = u15Kid(R, x => x.matches('select[data-bind="pf"]')), un = u15Kid(R, x => x.matches('.row') && !!x.querySelector('[data-act="dprUnlock"]'));
    if (ac) { if (sel) ac.appendChild(sel);
      if (un) { const b = un.querySelector('[data-act="dprUnlock"]'); b.classList.remove('sm'); b.type = 'button'; b.textContent = 'Unlock a back-dated DPR'; b.title = 'DPRs older than 48 hours are filed only after PM – Civil unlocks them (SOP-BIL-001 §5)'; ac.appendChild(b); un.remove(); } }
    const tb = u15Kid(R, x => x.classList.contains('tabs')), kp = u15Kid(R, x => x.classList.contains('kpis'));
    if (tb && kp) kp.before(tb);   /* header · Site day to bill · Next step · tabs · figures · list */
    const cd = [...R.children].find(x => x.matches('section.card') && /^(DPR lines waiting|Measurement Book)/.test(((x.querySelector(':scope > header h3') || {}).textContent || '').trim()));
    if (tab === 'queue' && cd) {
      const trs = [...cd.querySelectorAll('tbody > tr')].filter(r => r.querySelector('[data-act="mbV"]'));
      if (trs.length) {
        trs.forEach(r => { const k = r.querySelector('[data-act="mbV"]').dataset.k; r.insertAdjacentHTML('afterbegin', `<td class="u17ckc"><input type="checkbox" class="u17ck" data-k="${e(k)}" aria-label="Select this line"></td>`); });
        const hr = cd.querySelector('thead > tr'); if (hr) hr.insertAdjacentHTML('afterbegin', '<th class="u17ckc" data-ml="Select"><input type="checkbox" class="u17cka" aria-label="Select every line shown"></th>');
        u14Fold(cd, 'td > .row', '[data-act="mbV"]');
        const all = cd.querySelector(':scope > header [data-act="mbVAll"]');
        const vs = '<button type="button" class="btn sm" data-act="u17VSel" disabled>✓ Verify selected</button>';
        if (all) all.insertAdjacentHTML('beforebegin', vs); else { const hrow = cd.querySelector(':scope > header .row'); if (hrow) hrow.insertAdjacentHTML('afterbegin', vs); }
      }
    }
    if (tab === 'book' && cd) cd.replaceWith(u15Dom(u17MbBook(pf)));
    return u15Html(R);
  } catch (x) { console.error('ux17 mb', x); return s; }
})(V.mb);
function u17VSelSync(root) {
  const bs = [...root.querySelectorAll('.u17ck')], n = bs.filter(b => b.checked).length, b = root.querySelector('[data-act="u17VSel"]'), a = root.querySelector('.u17cka');
  if (b) { b.disabled = !n; b.textContent = n ? `✓ Verify selected (${n})` : '✓ Verify selected'; }
  if (a) { a.checked = !!n && n === bs.length; a.indeterminate = !!n && n < bs.length; }
}
document.addEventListener('change', ev => {
  const t = ev.target; if (!t || !t.classList || !(t.classList.contains('u17ck') || t.classList.contains('u17cka'))) return;
  const root = t.closest('section.card') || document;
  if (t.classList.contains('u17cka')) root.querySelectorAll('.u17ck').forEach(b => { b.checked = t.checked; });
  u17VSelSync(root);
});
Object.assign(ACT15, {
  u17VSel: () => {
    const ks = [...document.querySelectorAll('#work .u17ck:checked')].map(b => b.dataset.k), L = ks.map(findLine).filter(x => x && vsOf(x.a) === 'Submitted'); if (!L.length) { toast('Tick the lines to verify first'); return; }
    asCivil(); L.forEach(x => { verifyLine(x); log(`Verified DPR ${fds(x.d.date)} · ${x.a.n || x.a.a}: ${x.a.act} ${x.a.u}`, x.d.pid, 'Verification'); });
    toast(`${L.length} line${L.length > 1 ? 's' : ''} verified → Measurement Book`); rerender();
  },
  u17MbOpen: d => { S.mbxOpen = Object.assign({}, S.mbxOpen); if (S.mbxOpen[d.g]) delete S.mbxOpen[d.g]; else S.mbxOpen[d.g] = 1; rerender(); },
  u17MbMore: () => { S.mbgOpen = Math.max(U17_MBG, +S.mbgOpen || 0) + U17_MBG; rerender(); },
});

/* ---------- Q. Accounts & Tally: one Day book table (date, voucher, project, particulars, amount) with a period row —
              Today · This week · This month · or From–To —, 20 vouchers at a time ("Show 20 more"), and the voucher's
              ledger lines in a side panel. "Tally XML" only on the Tally export tab (its own Masters / Vouchers buttons).
              Vouchers, trial balance and figures are unchanged (same vouchers() for the same period). ---------- */
const U17_LGN = 20, U17_LG0 = '2026-10-01';   /* U17_LG0: the page's own default start (acct.js), kept so the figures open as before */
const u17LgPer = () => { const f = S.lgFrom || U17_LG0, t = S.lgTo || TODAY, mon = addDays(TODAY, -((dow(TODAY) + 6) % 7)), m1 = TODAY.slice(0, 8) + '01';
  const R = { today: TODAY, week: mon, month: m1 }, c = S.lgPerSel;   /* the chip clicked wins when two give the same dates (a Monday, the 1st) */
  return { f, t, on: t !== TODAY ? '' : c && R[c] === f ? c : f === TODAY ? 'today' : f === mon ? 'week' : f === m1 ? 'month' : '' }; };
V.ledger = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string') return s;
  try {
    const tab = S.lgTab || 'day', R = u15Dom(s), ph = u15Kid(R, x => x.classList.contains('ph')), ac = ph && ph.querySelector('.acts');
    if (ac) { ac.querySelectorAll(':scope > label, :scope > input').forEach(x => x.remove()); const tx = ac.querySelector(':scope > [data-act="tallyX"]'); if (tx) tx.remove(); }
    const pr = u17LgPer(), tb = u15Kid(R, x => x.classList.contains('tabs'));
    const per = `<div class="tabs u17show u17per" role="group" aria-label="Period"><span class="u17showl">Period</span>${[['today', 'Today'], ['week', 'This week'], ['month', 'This month']].map(([k, l]) => `<button type="button" aria-pressed="${pr.on === k}" class="${pr.on === k ? 'on' : ''}" data-act="u17LgPer" data-v="${k}">${l}</button>`).join('')}` +
      `<label class="u17dl" for="lgf">From</label><input type="date" id="lgf" value="${pr.f}" max="${TODAY}" data-bind="lgFrom"><label class="u17dl" for="lgt">to</label><input type="date" id="lgt" value="${pr.t}" data-bind="lgTo"></div>`;
    const kp = u15Kid(R, x => x.classList.contains('kpis')); if (tb && kp) kp.before(tb);   /* tabs · period · figures of that period · list */
    if (tb) tb.after(u15Dom(per));
    if (tab === 'day') {
      const cd = [...R.children].find(x => x.matches('section.card') && x.querySelector('.vlist'));
      const VS = vouchers(pr.f, pr.t).slice().reverse(), n = Math.max(U17_LGN, +S.lgOpen || 0), sh = VS.slice(0, n);
      const amt = v => v.lines.reduce((t, l) => t + l.dr, 0);
      const h = card(`Day book · ${VS.length} voucher${VS.length === 1 ? '' : 's'}`, table([
        { t: 'Date', f: v => `<b>${fds(v.date)}</b><div class="sm muted">${WDAY[dow(v.date)]}</div>` },
        { t: 'Voucher', f: v => `${code(v.no)}<div class="sm muted">${e(v.type)}</div>` },
        { t: 'Project', f: v => `<span class="sm">${e(pname(v.pid))}</span>` },
        { t: 'Particulars', f: v => `<span class="sm">${e(v.narr)}</span>` },
        { t: 'Amount', num: 1, f: v => `<b>${inr(amt(v))}</b>` },
      ], sh, { empty: 'No vouchers in this period — pick another period above.', click: v => `data-act="u17Vch" data-no="${e(v.no)}" data-d="${v.date}"` }) +
        (VS.length > n ? `<div class="u17lm"><button type="button" class="btn sm" data-act="u17LgMore">Show ${Math.min(U17_LGN, VS.length - n)} more</button><span class="sm muted">${n} of ${VS.length} · Excel has every voucher</span></div>` : ''),
        `<span class="sm muted">${VS.length ? 'Newest first · click a voucher to see its entries' : ''}</span>`, true);
      if (cd) cd.replaceWith(u15Dom(h)); else R.appendChild(u15Dom(h));
    }
    return u15Html(R);
  } catch (x) { console.error('ux17 ledger', x); return s; }
})(V.ledger);
Object.assign(ACT15, {
  u17LgPer: d => { const mon = addDays(TODAY, -((dow(TODAY) + 6) % 7)); S.lgFrom = d.v === 'today' ? TODAY : d.v === 'week' ? mon : TODAY.slice(0, 8) + '01'; S.lgTo = TODAY; S.lgPerSel = d.v; S.lgOpen = 0; rerender(); },
  u17LgMore: () => { S.lgOpen = Math.max(U17_LGN, +S.lgOpen || 0) + U17_LGN; rerender(); },
  u17Vch: d => {
    const pr = u17LgPer(), v = vouchers(pr.f, pr.t).find(x => x.no === d.no && x.date === d.d); if (!v) { toast('This voucher is no longer in the period'); return; }
    const dr = v.lines.reduce((t, l) => t + l.dr, 0), cr = v.lines.reduce((t, l) => t + l.cr, 0), rs = n => n ? '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
    drawer(`${e(v.type)} voucher ${code(v.no)}`, `<div class="u17vh"><div><span class="sm muted">Date</span><b>${fd(v.date)}</b></div><div><span class="sm muted">Project</span><b>${e(pname(v.pid))}</b></div><div class="u17vhw"><span class="sm muted">Narration</span><span>${e(v.narr)}</span></div></div>` +
      `<div class="tbl"><table><thead><tr><th>Ledger</th><th>Group</th><th class="num">Debit</th><th class="num">Credit</th></tr></thead><tbody>${v.lines.map(l => `<tr><td>${l.dr ? '' : '<span class="muted">To </span>'}${e(l.led)}${(S.tallyMap || {})[l.led] && S.tallyMap[l.led].as ? `<div class="sm muted">Tally: ${e(S.tallyMap[l.led].as)}</div>` : ''}</td><td><span class="sm muted">${e(LGRP[l.g] || '')}</span></td><td class="num">${rs(l.dr)}</td><td class="num">${rs(l.cr)}</td></tr>`).join('')}</tbody>` +
      `<tfoot><tr><th>Total</th><th></th><th class="num">${rs(dr)}</th><th class="num">${rs(cr)}</th></tr></tfoot></table></div>` +
      `<p class="sm muted" style="margin:12px 0 0">Made from the project record — change the bill, receipt or GRN it comes from, not the voucher. It goes to Tally with the vouchers file (Tally export tab).</p>`);
  },
});

/* ---------- R. SOP library: only the signed-in company's SOPs (the other company's SOPs are read after "Switch account"),
              with the search box; "Approval limits" is read only here — they are changed in Setup › Approval rules (MD). ---------- */
V.sops = (o => (...a) => {
  const mine = S.ent === 'INH' ? 'INH' : 'EPC', cur = sopEntCur();
  if (cur !== 'DOA' && cur !== mine) { S.sopEnt = mine; S.sopEntSel = S.ent; }   /* a stale pick of the other company (screen-only) */
  const s = o(...a); if (typeof s !== 'string') return s;
  try {
    const R = u15Dom(s), tb = u15Kid(R, x => x.classList.contains('tabs'));
    if (tb) tb.querySelectorAll('[data-act="sopEnt"]').forEach(b => { const v = b.dataset.v;
      if (v === 'DOA') b.textContent = 'Approval limits';
      else if (v !== mine) b.remove();
      else { const n = (/·\s*(\d+)\s*$/.exec(b.textContent.trim()) || [])[1]; b.innerHTML = `${e(ACCT[mine].n)} SOPs${n ? ` <span class="u17n">${n}</span>` : ''}`; } });
    if (sopEntCur() === 'DOA') {
      const cd = [...R.children].find(x => x.matches('section.card') && x.querySelector('input[id^="doa-"]'));
      if (cd) { cd.querySelectorAll('input[id^="doa-"]').forEach(i => { i.removeAttribute('data-bind'); i.disabled = true; });
        const can = S.role === 'MD', r = cd.querySelector('.rule');
        if (r) r.innerHTML = can ? 'Read only here. The MD changes these limits in <b>Setup › Approval rules</b>; a change applies at once to every rule, alert and approval route.' : 'Set by the MD in Setup › Approval rules. Here you can read the limits that apply to you.';
        const hr = cd.querySelector(':scope > header .row'); if (can && hr) hr.insertAdjacentHTML('beforeend', '<a class="btn sm" href="#setup?cfgTab=rules">Change in Setup ›</a>'); }
    }
    return u15Html(R);
  } catch (x) { console.error('ux17 sops', x); return s; }
})(V.sops);

/* ---------- S. Document register: one searchable table (code as a column) with filters for stage (the menu group of the
              screen the document lives on), owner and how often (from the SOP's frequency text). Screen-only filters:
              S.docStageSel, S.docOwnSel, S.docFreqSel; the search stays S.docQ. ---------- */
const U17_DFQ = [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['start', 'At project start'], ['each', 'Each time it happens'], ['handover', 'At handover']];
const u17DocFreq1 = f => /\bdaily\b/i.test(f) ? 'daily' : /\bweekly\b/i.test(f) ? 'weekly' : /\bmonthly\b/i.test(f) ? 'monthly'
  : /\baward\b|project start|\bat start\b/i.test(f) ? 'start' : /^\s*(per|each|every|within|same day|at once|\d+ days? before)/i.test(f) ? 'each'
  : /\bby \d+(st|nd|rd|th)\b/i.test(f) ? 'monthly' : /handover/i.test(f) ? 'handover' : '';
const u17DocFreq = f => { f = String(f || ''); return u17DocFreq1(f.split(/[;,]/)[0]) || u17DocFreq1(f) || 'each'; };   /* the first phrase decides ("Each order; reviewed monthly" = each time) */
const u17DocStage = d => { const r = DOCROUTE[String(d.code).slice(0, 4)], g = r && NAV.find(x => x[2].some(y => y[0] === r)); return g ? g[0] : 'Other'; };
V.documents = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string') return s;
  try {
    const R = u15Dom(s), q = (S.docQ || '').toLowerCase();
    const stages = NAV.map(g => g[0]).filter(g => SOP.docs.some(d => u17DocStage(d) === g)).concat(SOP.docs.some(d => u17DocStage(d) === 'Other') ? ['Other'] : []);
    const owners = [...new Set(SOP.docs.map(d => d.owner))].sort();
    const st = stages.includes(S.docStageSel) ? S.docStageSel : '', ow = owners.includes(S.docOwnSel) ? S.docOwnSel : '', fq_ = U17_DFQ.some(x => x[0] === S.docFreqSel) ? S.docFreqSel : '';
    const L = SOP.docs.filter(d => (!q || (d.code + ' ' + d.name + ' ' + d.owner + ' ' + d.purpose).toLowerCase().includes(q)) && (!st || u17DocStage(d) === st) && (!ow || d.owner === ow) && (!fq_ || u17DocFreq(d.freq) === fq_));
    const sel = (k, lab, all, opts, v) => `<label class="u17dl" for="u17-${k}">${lab}</label><select id="u17-${k}" data-bind="${k}"><option value="">${all}</option>${opts.map(([x, l]) => `<option value="${e(x)}" ${x === v ? 'selected' : ''}>${e(l)}</option>`).join('')}</select>`;
    const filt = `<div class="u17df" role="group" aria-label="Filter documents">${sel('docStageSel', 'Stage', 'All stages', stages.map(x => [x, x]), st)}${sel('docOwnSel', 'Owner', 'Everyone', owners.map(x => [x, x]), ow)}${sel('docFreqSel', 'How often', 'Any', U17_DFQ, fq_)}${st || ow || fq_ ? '<button type="button" class="u17lnk" data-act="u17DocClr">Clear filters</button>' : ''}</div>`;
    const h = card(`${L.length} of ${SOP.docs.length} documents`, filt + table([
      { t: 'Code', f: d => docLink(d.code) },
      { t: 'Document', f: d => `<b>${e(d.name)}</b><div class="sm muted">${e(d.purpose)}</div>` },
      { t: 'Owner', f: d => `<span class="sm">${e(d.owner)}</span>` },
      { t: 'Checked by', f: d => `<span class="sm">${e(d.checker || '')}</span>` },
      { t: 'How often', f: d => `<span class="sm">${e(d.freq || '')}</span>` },
      { t: 'In this system', f: d => { const r = DOCROUTE[d.code.slice(0, 4)]; return r ? `<a class="btn sm" href="#${r}">${e(TITLES[r] || r)}</a>` : ''; } },
    ], L, { click: d => `data-act="doc" data-code="${d.code}"`, empty: 'No document matches — clear the filters or the search.' }), '<span class="sm muted">click a row for its step-by-step SOP</span>', true);
    [...R.children].filter(x => x.matches('section.card')).forEach((x, i) => { if (i === 0) x.replaceWith(u15Dom(h)); else x.remove(); });
    if (!R.querySelector('.u17df')) R.appendChild(u15Dom(h));
    return u15Html(R);
  } catch (x) { console.error('ux17 documents', x); return s; }
})(V.documents);
ACT15.u17DocClr = () => { S.docStageSel = S.docOwnSel = S.docFreqSel = ''; rerender(); };

/* ---------- T. File library: the kinds of file are filter chips, and a kind with no file is left out (the chosen one stays). ---------- */
V.files = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string') return s;
  try {
    const R = u15Dom(s), tb = u15Kid(R, x => x.classList.contains('tabs')); if (!tb) return s;
    const cat = S.fileCat || 'All', all = inPf(S.files || []), n = c => c === 'All' ? all.length : all.filter(f => f.cat === c).length;
    const cs = ['All', ...FILE_CATS].filter(c => c === 'All' || c === cat || n(c) > 0);
    tb.replaceWith(u15Dom(`<div class="tabs u17show" role="group" aria-label="Kind of file"><span class="u17showl">Show</span>${cs.map(c => `<button type="button" aria-pressed="${cat === c}" class="${cat === c ? 'on' : ''}" data-act="fileCat" data-v="${e(c)}">${e(c === 'All' ? 'All files' : c)} <span class="u17n">${n(c)}</span></button>`).join('')}</div>`));
    return u15Html(R);
  } catch (x) { console.error('ux17 files', x); return s; }
})(V.files);
