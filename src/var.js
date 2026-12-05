/* ================= Quantity variations (VO): quoted vs executed, manager + client approval, BOQ revision, summary =================
   Quoted (original) quantity = it.q0, current contract quantity = it.qty, executed = PM-verified Measurement Book quantity.
   A variation is raised by the Billing Engineer / PM – Commercial → approved by the manager (Project Planning Head up to the DOA
   variation limit, MD above) → approved by the client (letter / email / MoM reference) → only then the contract BOQ
   quantity changes, as a new baseline version. */
function voInit() { b3Init(); if (!Array.isArray(S.qvars)) S.qvars = [];
  Object.values(S.contracts).forEach(c => c.items.forEach(it => { if (it.r0 == null) it.r0 = it.rate; if (it.q0 == null) it.q0 = it.qty;
  })); }
/* quoted quantity: the contract quantity at quotation; extra (VO) items were not quoted. it.q0 also converts WBS progress to contract units, so it is never changed */
/* who raises a quantity variation and records the client's decision on it (it revises the contract BOQ): PM – Commercial, Billing Engineer, MD.
   In the demo copy (no sign-in) another role is switched to PM – Commercial, as before. */
const voClientOk = () => ['PM – Commercial', 'Billing Engineer', 'MD'].includes(S.role) || !roleLocked();
const qtdQ = it => it.vo ? 0 : it.q0;
const VO_OPEN = ['With manager', 'With client'];
const voOpenFor = (pid, no) => (S.qvars || []).find(v => v.pid === pid && v.no === no && VO_OPEN.includes(v.status));
const voMgrRole = amt => Math.abs(amt) > S.doa.variationMD ? 'MD' : 'Project Planning Head';
// variations raised before 3 Dec 2026 and still waiting were addressed to PM – Civil; the owner decided the Project Planning Head approves up to the DOA limit
const voRole = v => !v.mgr && v.role === 'PM – Civil' ? voMgrRole(v.amt) : v.role;
approvalRole = (orig => a => a.kind === 'qv' && a.status === 'Pending' && a.role === 'PM – Civil' ? voMgrRole(a.amt) : orig(a))(approvalRole);
/* one row per contract item: quoted, approved change, contract, executed, balance and what to do */
function voRows(pid) {
  voInit(); const c = S.contracts[pid]; if (!c) return [];
  return c.items.map((it, i) => {
    const ex = cumQ(pid, it, TODAY); const el = elOf(pid, it.wbs); const done = el ? wbsElPct(S, pid, el) >= 99.95 : false;
    const dp = it.unit === 'MT' ? 3 : 2; const tiny = Math.pow(10, -dp);
    const vQ = ex - qtdQ(it), vA = ex * it.rate - qtdQ(it) * it.r0; const apQ = it.qty - qtdQ(it), apA = it.qty * it.rate - qtdQ(it) * it.r0;
    const open = voOpenFor(pid, it.no);
    const st = open ? ['VO ' + open.status.toLowerCase(), 'info'] : it.method === 'ms' ? ['Milestone item', ''] : ex > it.qty + tiny ? ['Over contract — raise VO', 'bad'] : done && ex < it.qty - tiny ? ['Complete below contract — raise VO (−)', 'warn'] : ['Within contract', 'good'];
    return { it, i, ex, done, bal: it.qty - ex, vQ, vA, apQ, apA, open, st, need: !open && it.method !== 'ms' && (ex > it.qty + tiny || (done && ex < it.qty - tiny)) };
  });
}
function voTotals(pid) {
  const c = S.contracts[pid]; const R = voRows(pid);
  const orig = c.items.reduce((s, it) => s + qtdQ(it) * it.r0, 0), cur = c.items.reduce((s, it) => s + it.qty * it.rate, 0);
  const vos = (S.qvars || []).filter(v => v.pid === pid);
  const scope = (Array.isArray(S.vos) ? S.vos : []).filter(v => v.pid === pid && v.id);
  return { R, scope, scopeAppr: scope.filter(v => v.appr).reduce((t, v) => t + (+v.valAppr || +v.val || 0), 0), scopePend: scope.filter(v => !v.appr).reduce((t, v) => t + (+v.val || 0), 0), orig, cur, appr: cur - orig, pend: vos.filter(v => VO_OPEN.includes(v.status)).reduce((s, v) => s + v.amt, 0), exec: R.reduce((s, r) => s + r.ex * r.it.rate, 0), need: R.filter(r => r.need).length, vos };
}
const sgn = (v, f) => (v < 0 ? '−' : v > 0 ? '+' : '') + f(Math.abs(v));
function voTab() {
  voInit(); const ps = projs().filter(p => S.contracts[p.id]); if (!ps.length) return card('Variations', '<div class="empty">No contract BOQ.</div>');
  const pid = ps.some(p => p.id === S.billP) ? S.billP : ps[0].id; S.billP = pid; const c = S.contracts[pid]; const T = voTotals(pid);
  const flow = ['Quoted quantity', 'Executed (verified MB)', 'Variation raised', 'Manager approves', 'Client approves', 'Contract BOQ revised'];
  return rule(`<b>Quantity variations.</b> Every item compares the quantity in the quotation with the quantity actually executed (verified in the Measurement Book). Where they differ, raise a variation; the manager (Project Planning Head up to ${inr(S.doa.variationMD)}, MD above) approves it, then the client. Only then does the contract BOQ quantity change — as a new baseline version — and any held quantity becomes billable.`) +
    `<div class="raflow" style="margin:0 0 12px">${flow.map(s => `<span>${s}</span>`).join('<i>→</i>')}</div>` +
    `<div class="billbar"><div class="f"><label for="vop">Project</label><select id="vop" data-bb="pid">${ps.map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${e(x.code + ' · ' + x.short)}</option>`).join('')}</select></div><div class="f"><span class="code">BASELINE</span><b>v${c.base.v}</b></div><div class="f" style="margin-left:auto;flex-direction:row;gap:8px;align-items:flex-end"><button class="btn" data-act="voXls" data-pid="${pid}">⬇ Variation summary (Excel)</button><button class="btn pri" data-act="voNew" data-pid="${pid}">+ Raise quantity variation</button></div></div>` +
    `<div class="kpis">${kpi('Original (quoted) value', inr(T.orig), c.items.filter(i => !i.vo).length + ' BOQ items' + (c.items.some(i => i.vo) ? ' + ' + c.items.filter(i => i.vo).length + ' extra' : ''))}${kpi('Approved variations', sgn(T.appr, inr), T.vos.filter(v => v.status === 'Approved').length + ' VOs approved', T.appr ? (T.appr > 0 ? 'good' : 'warn') : '')}${kpi('Revised contract value', inr(T.cur), T.orig ? sgn((T.cur - T.orig) / T.orig * 100, x => x.toFixed(1) + '%') + ' vs quoted' : '')}${kpi('Pending variations', sgn(T.pend, inr), T.vos.filter(v => VO_OPEN.includes(v.status)).length + ' with manager / client', T.pend ? 'warn' : '')}${kpi('Items needing a variation', T.need, 'executed differs from contract', T.need ? 'bad' : 'good')}</div>` +
    card('Quoted vs executed — item by item', table([
      { t: 'Item', f: r => `<b>${e(r.it.no)}</b>${r.it.vo ? ' <span class="pill info">extra</span>' : ''}<div>${code(r.it.wbs)}</div>` }, { t: 'Description', f: r => `<span class="sm">${e(r.it.desc)}</span>` }, { t: 'Unit', f: r => e(r.it.unit) },
      { t: 'Quoted qty', num: 1, f: r => r.it.vo ? '<span class="muted">not quoted</span>' : fq(r.it.q0, r.it.unit) }, { t: 'Change since quotation', num: 1, f: r => Math.abs(r.apQ) > 1e-9 ? `<b>${sgn(r.apQ, v => fq(v, r.it.unit))}</b>` : '—' }, { t: 'Contract qty', num: 1, f: r => `<b>${fq(r.it.qty, r.it.unit)}</b>` },
      { t: 'Executed (verified)', num: 1, f: r => fq(r.ex, r.it.unit) + (r.done ? '<div class="sm muted">element complete</div>' : '') },
      { t: 'Balance to execute', num: 1, f: r => `<span style="color:${r.bal < -1e-6 ? 'var(--bad)' : 'inherit'}">${r.bal < -1e-6 ? '−' + fq(-r.bal, r.it.unit) + ' over' : fq(r.bal, r.it.unit)}</span>` },
      { t: 'Variation vs quoted', num: 1, f: r => Math.abs(r.vQ) > 1e-9 ? `<b style="color:${r.vQ > 0 ? 'var(--warn)' : 'var(--good)'}">${sgn(r.vQ, v => fq(v, r.it.unit))}</b><div class="sm">${qtdQ(r.it) ? sgn(r.vQ / qtdQ(r.it) * 100, v => v.toFixed(1) + '%') + ' · ' : ''}${sgn(r.vA, inr)}</div>` : '—' },
      { t: 'Status', f: r => pill(r.st[0], r.st[1]) },
      { t: '', f: r => r.need ? `<button type="button" class="btn sm pri" data-act="voNew" data-pid="${pid}" data-no="${e(r.it.no)}">Raise VO</button>` : r.open ? `<button type="button" class="btn sm" data-act="voView" data-id="${e(r.open.id)}">${e(r.open.id)}</button>` : '' },
    ], T.R), `<span class="sm muted">Executed = quantity verified by PM – Civil in the Measurement Book up to today. Variation amount = executed × current rate − quoted qty × quoted rate.</span>`, true) +
    card('Quantity variations — register', table([
      { t: 'QV', f: v => `<b class="code">${e(v.id)}</b><div class="sm muted">${fds(String(v.at).slice(0, 10))}</div>` }, { t: 'Item', f: v => `<b>${e(v.no || 'new')}</b> <span class="sm">${e(String(v.desc).slice(0, 50))}</span>` },
      { t: 'Quantity', num: 1, f: v => `${fq(v.qFrom, v.unit)} → <b>${fq(v.qOk != null ? v.qOk : v.qTo, v.unit)}</b> ${e(v.unit)}${v.qOk != null && v.qOk !== v.qTo ? `<div class="sm muted">asked ${fq(v.qTo, v.unit)}</div>` : ''}` },
      { t: 'Rate ₹', num: 1, f: v => v.rFrom !== v.rTo && v.rFrom ? `${inrFull(v.rFrom)} → ${inrFull(v.rTo)}` : inrFull(v.rTo) },
      { t: 'Amount', num: 1, f: v => `<b>${sgn(v.amtOk != null ? v.amtOk : v.amt, inr)}</b>` },
      { t: 'Reason', f: v => `<span class="sm">${e(v.reason)}</span>` },
      { t: 'Manager', f: v => v.mgr ? `<span class="sm">${v.mgr.ok ? '✓' : '↩'} ${e(v.mgr.by)}<br>${fdt(v.mgr.at)}${v.mgr.rem ? '<br>“' + e(v.mgr.rem) + '”' : ''}</span>` : `<span class="sm muted">${e(voRole(v))}</span>` },
      { t: 'Client', f: v => v.cli ? `<span class="sm">${v.cli.ok ? '✓' : '✗'} ${e(v.cli.who)}<br>${e(v.cli.ref)} · ${fds(v.cli.on)}</span>` : '<span class="sm muted">—</span>' },
      { t: 'Status', f: v => pill(v.status, v.status === 'Approved' ? 'good' : /Returned|Rejected/.test(v.status) ? 'bad' : 'warn') },
      { t: '', f: v => { const ap = S.approvals.find(a => a.kind === 'qv' && a.ref === v.id && a.status === 'Pending'); return ap ? `<div class="row" style="gap:4px;flex-wrap:nowrap">${apButtons(ap, true)}</div>` : v.status === 'With client' && voClientOk() ? `<button type="button" class="btn sm pri" data-act="voClient" data-id="${e(v.id)}">Record client decision</button>` : ''; } },
    ], T.vos.slice().reverse(), { empty: 'No quantity variation raised yet.' }), '', true) +
    (T.scope.length ? card('Scope variation orders from change requests (D-37)', table([{ t: 'VO', f: v => `<b class="code">${e(v.id)}</b><div class="sm muted">${e(v.cr || '')}</div>` }, { t: 'Description', f: v => e(v.d) }, { t: 'Value', num: 1, f: v => inr(v.val) }, { t: 'Approved value', num: 1, f: v => v.valAppr ? inr(v.valAppr) : '—' }, { t: 'Status', f: v => pill(v.status, /Approved/.test(v.status) ? 'good' : 'warn') }], T.scope), `<span class="sm muted">Approved ${inr(T.scopeAppr)} · pending ${inr(T.scopePend)}. These come from the change register (Changes page) and are added to the contract as new items when billed.</span>`, true) : '');
}
function voApply(v) {
  const c = S.contracts[v.pid]; const p = P(v.pid); const at = TODAY + ' ' + nowHM(); const who = PEOPLE[S.role] + ' (' + S.role + ')';
  const q = v.qOk != null ? v.qOk : v.qTo; let it = v.no ? c.items.find(i => i.no === v.no) : null; const before = it ? { qty: it.qty, rate: it.rate } : null;
  if (!it) { it = { no: String(c.items.length + 1).padStart(2, '0'), wbs: v.wbs, desc: v.desc, unit: v.unit, qty: q, q0: q, r0: v.rTo, rate: v.rTo, vo: true, method: 'qty', tol: 10 }; c.items.push(it); v.no = it.no; }
  else { it.qty = q; it.rate = v.rTo; }
  const amt = before ? q * it.rate - before.qty * before.rate : q * it.rate; v.amtOk = amt;
  c.value = Math.round(c.items.reduce((s, i) => s + i.qty * i.rate, 0)); c.base.v++; c.base.at = at; c.base.by = who;
  c.base.hist.push({ v: c.base.v, at, by: who, reason: `${v.id} approved by client (${v.cli.ref})`, chg: [before ? `Item ${it.no}: qty ${fq(before.qty, it.unit)} → ${fq(q, it.unit)}${before.rate !== it.rate ? `, rate ${before.rate} → ${it.rate}` : ''}` : `New item ${it.no} ${it.desc} – ${q} ${it.unit} @ ${it.rate}`] });
  if (p) p.vars = Math.round((+p.vars || 0) + amt);
  log(`${v.id} approved by client — contract BOQ item ${it.no} revised to ${fq(q, it.unit)} ${it.unit} (baseline v${c.base.v}, ${sgn(amt, inr)})`, v.pid, 'Billing');
}
DECIDE_HOOKS.push((a, ok) => {
  if (a.kind !== 'qv') return; const v = (S.qvars || []).find(x => x.id === a.ref); if (!v) return;
  v.mgr = { ok, by: a.by || PEOPLE[S.role], at: a.decAt || TODAY + ' ' + nowHM(), rem: a.remark || '' }; v.status = ok ? 'With client' : 'Returned by manager';
  log(`${v.id} ${ok ? 'approved by manager — send to client' : 'returned by manager'}`, v.pid, 'Billing');
});
async function voXls(pid) {
  const T = voTotals(pid); const p = P(pid); let X; try { X = await loadXLSX(); } catch (x) { toast('Could not prepare the Excel file'); return; }
  const n2 = v => Math.round(v * 1000) / 1000;
  const a1 = [[ACCT[S.ent].n], [`Variation summary — ${p.code} · ${p.name}`], [`As of ${fd(TODAY)} · baseline v${S.contracts[pid].base.v}`], [],
    ['Original (quoted) value', Math.round(T.orig)], ['Approved variations', Math.round(T.appr)], ['Revised contract value', Math.round(T.cur)], ['Pending variations (with manager / client)', Math.round(T.pend)], ['Executed value to date (verified)', Math.round(T.exec)], [],
    ['Item', 'WBS', 'Description', 'Unit', 'Quoted qty', 'Quoted rate', 'Approved change qty', 'Contract qty', 'Rate', 'Executed qty', 'Balance qty', 'Variation qty vs quoted', 'Variation % vs quoted', 'Variation amount vs quoted', 'Status']]
    .concat(T.R.map(r => [r.it.no, r.it.wbs, r.it.desc, r.it.unit, n2(qtdQ(r.it)), r.it.r0, n2(r.apQ), n2(r.it.qty), r.it.rate, n2(r.ex), n2(r.bal), n2(r.vQ), qtdQ(r.it) ? +(r.vQ / qtdQ(r.it) * 100).toFixed(2) : '', Math.round(r.vA), r.st[0]]));
  const a2 = [['QV', 'Date', 'Item', 'Description', 'Unit', 'Qty from', 'Qty asked', 'Qty approved', 'Rate from', 'Rate to', 'Amount', 'Reason', 'Manager', 'Manager date', 'Client', 'Client ref', 'Client date', 'Status']]
    .concat(T.vos.map(v => [v.id, v.at.slice(0, 10), v.no || 'new', v.desc, v.unit, n2(v.qFrom), n2(v.qTo), v.qOk != null ? n2(v.qOk) : '', v.rFrom || '', v.rTo, Math.round(v.amtOk != null ? v.amtOk : v.amt), v.reason, v.mgr ? v.mgr.by : voRole(v), v.mgr ? v.mgr.at : '', v.cli ? v.cli.who : '', v.cli ? v.cli.ref : '', v.cli ? v.cli.on : '', v.status]));
  const wb = X.utils.book_new(); const w1 = X.utils.aoa_to_sheet(a1); w1['!cols'] = [8, 8, 46, 7, 12, 12, 14, 12, 12, 12, 12, 14, 12, 16, 28].map(w => ({ wch: w })); X.utils.book_append_sheet(wb, w1, 'Quoted vs executed');
  const w2 = X.utils.aoa_to_sheet(a2); w2['!cols'] = [16, 11, 6, 40, 6, 10, 10, 11, 10, 10, 14, 36, 22, 16, 22, 18, 11, 18].map(w => ({ wch: w })); X.utils.book_append_sheet(wb, w2, 'VO register');
  await saveFile(`Variation_summary_${p.code}_${TODAY}.xlsx`, new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}
Object.assign(ACT15, {
  voNew: d => {
    if (!voClientOk()) { toast('Quantity variations are raised by the Billing Engineer, PM – Commercial or the MD'); return; }
    voInit(); const c = S.contracts[d.pid]; const R = voRows(d.pid); const r0 = d.no ? R.find(r => r.it.no === d.no) : R.find(r => r.need) || null; const it0 = r0 ? r0.it : null;
    if (it0 && voOpenFor(d.pid, it0.no)) { toast('A variation for this item is already with the manager / client'); return; }
    const dp = it0 && it0.unit === 'MT' ? 3 : 2; const sug = r0 && r0.need ? +r0.ex.toFixed(dp) : it0 ? it0.qty : '';
    modal(`Raise variation · ${e(P(d.pid).short)}`, rule(`The variation goes to the manager (Project Planning Head up to ${inr(S.doa.variationMD)}, MD above), then to the client. The contract BOQ changes only after the client approves.${r0 ? `<br>Item ${e(it0.no)}: quoted ${fq(qtdQ(it0), it0.unit)}, contract ${fq(it0.qty, it0.unit)}, executed ${fq(r0.ex, it0.unit)} ${e(it0.unit)}.` : ''}`) + fields([
      { k: 'no', l: 'Item', type: 'select', o: c.items.filter(i => i.method !== 'ms').map(i => [i.no, `${i.no} · ${i.desc.slice(0, 48)} (contract ${fq(i.qty, i.unit)} ${i.unit})`]).concat([['new', '+ New extra item (not in BOQ)']]), v: it0 ? it0.no : 'new' },
      { k: 'qty', l: 'Revised contract quantity', type: 'number', v: sug, req: 1 }, { k: 'rate', l: 'Rate ₹ (keep the contract rate unless agreed otherwise)', type: 'number', v: it0 ? it0.rate : '' },
      { k: 'desc', l: 'New item description (extra item only)' }, { k: 'unit', l: 'New item unit', type: 'select', o: ['m³', 'm²', 'rm', 'MT', 'nos', 'kg', 'LS'] }, { k: 'wbs', l: 'New item WBS element', type: 'select', o: S.wbs[d.pid] ? S.wbs[d.pid].els.filter(x => x.lvl === 2).map(x => [x.c, x.c + ' ' + x.n.slice(0, 40)]) : [] },
      { k: 'ref', l: 'Client instruction / drawing reference (if any)' }, { k: 'reason', l: 'Reason for the variation', type: 'textarea', req: 1, w: 1, v: r0 && r0.need ? (r0.ex > it0.qty ? `Executed quantity ${fq(r0.ex, it0.unit)} exceeds contract ${fq(it0.qty, it0.unit)} ${it0.unit}` : `Element complete at ${fq(r0.ex, it0.unit)} — below contract ${fq(it0.qty, it0.unit)} ${it0.unit}`) : '' }]),
      f => {
        const nu = f.no === 'new'; const it = nu ? null : c.items.find(i => i.no === f.no); const qTo = +f.qty, rTo = +f.rate;
        if (!(qTo >= 0) || f.qty === '') { toast('Enter the revised quantity'); return false; } if (!(rTo > 0)) { toast('Enter the rate'); return false; }
        if (nu && (!f.desc || !f.wbs)) { toast('Describe the new item and pick its WBS element'); return false; }
        if (!nu && voOpenFor(d.pid, it.no)) { toast('A variation for item ' + it.no + ' is already open'); return false; }
        if (!nu && Math.abs(qTo - it.qty) < 1e-9 && rTo === it.rate) { toast('Nothing changes — the quantity and rate are the same as the contract'); return false; }
        if (!['Billing Engineer', 'PM – Commercial', 'MD'].includes(S.role) && !roleLocked()) S.role = 'PM – Commercial';
        const amt = qTo * rTo - (it ? it.qty * it.rate : 0); const role = voMgrRole(amt); const n = (S.qvars || []).filter(v => v.pid === d.pid).length + 1;
        const v = { id: `QV/${P(d.pid).code.replace('-', '')}/${String(n).padStart(2, '0')}`, pid: d.pid, no: it ? it.no : '', desc: it ? it.desc : f.desc, unit: it ? it.unit : f.unit, wbs: it ? it.wbs : f.wbs, qFrom: it ? it.qty : 0, qTo, rFrom: it ? it.rate : 0, rTo, amt, reason: f.reason, ref: f.ref || '', role, status: 'With manager', at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role] + ' (' + S.role + ')' };
        S.qvars.push(v);
        const id = nextApId(); S.approvals.unshift({ id, kind: 'qv', ref: v.id, pid: d.pid, t: `Variation ${v.id} – ${it ? 'item ' + it.no + ' ' + it.desc.slice(0, 30) : 'new item ' + f.desc.slice(0, 30)}: ${fq(v.qFrom, v.unit)} → ${fq(qTo, v.unit)} ${v.unit} (${sgn(amt, inr)})`, amt: Math.abs(amt), role, rule: `Variation: Project Planning Head approves up to ${inr(S.doa.variationMD)}, MD above; then the client approves before the contract BOQ changes`, from: v.by, on: TODAY, at: v.at, due: addWorkDays(TODAY, 2), status: 'Pending' });
        log(`${v.id} raised: ${v.desc.slice(0, 40)} ${fq(v.qFrom, v.unit)} → ${fq(qTo, v.unit)} ${v.unit} (${sgn(amt, inr)}) → ${role}`, d.pid, 'Billing'); toast(`${v.id} sent to ${role} for approval (${id})`);
        S.billTab = 'vos'; S.billP = d.pid;
      }, 'Send to manager');
  },
  voClient: d => {
    const v = S.qvars.find(x => x.id === d.id); if (!v || v.status !== 'With client') return;
    if (!voClientOk()) { toast('Only PM – Commercial, the Billing Engineer or the MD record the client\'s decision'); return; }
    modal(`Client decision · ${e(v.id)}`, rule(`${e(v.desc)} — ${fq(v.qFrom, v.unit)} → <b>${fq(v.qTo, v.unit)} ${e(v.unit)}</b> @ ${inrFull(v.rTo)} (${sgn(v.amt, inr)}). Approved by ${e(v.mgr.by)}. Record what the client approved; on approval the contract BOQ is revised.`) + fields([
      { k: 'dec', l: 'Client decision', type: 'select', o: [['ok', 'Approved'], ['no', 'Rejected']] }, { k: 'qty', l: 'Quantity approved by the client', type: 'number', v: v.qTo },
      { k: 'who', l: 'Approved by (client / PMC officer)', req: 1 }, { k: 'ref', l: 'Letter / email / MoM reference', req: 1 }, { k: 'on', l: 'Date', type: 'date', v: TODAY }, { k: 'rem', l: 'Remarks', type: 'textarea', w: 1 }]),
      f => {
        if (!f.who || !f.ref) { toast('Record who approved and the reference'); return false; }
        if (!['PM – Commercial', 'Billing Engineer', 'MD'].includes(S.role) && !roleLocked()) S.role = 'PM – Commercial';
        v.cli = { ok: f.dec === 'ok', who: f.who, ref: f.ref, on: f.on || TODAY, rem: f.rem || '', by: PEOPLE[S.role] };
        if (f.dec !== 'ok') { v.status = 'Rejected by client'; log(`${v.id} rejected by client (${f.ref})`, v.pid, 'Billing'); toast(v.id + ' recorded as rejected — the contract BOQ is unchanged'); return; }
        const q = +f.qty; if (!(q >= 0) || f.qty === '') { toast('Enter the approved quantity'); return false; }
        v.qOk = q; v.status = 'Approved'; voApply(v); toast(`${v.id} approved — contract BOQ revised (baseline v${S.contracts[v.pid].base.v})`);
      }, 'Save client decision');
  },
  voView: d => { const v = S.qvars.find(x => x.id === d.id); if (!v) return; S.billTab = 'vos'; S.billP = v.pid; rerender(); },
  voXls: d => voXls(d.pid),
});
/* billing page: Variations tab; held-quantity button raises a VO through the same flow */
const _vBillingVO = V.billing;
V.billing = () => { voInit(); let s = _vBillingVO(); if (S.ent !== 'EPC') return s; const tab = S.billTab || 'ra'; const pid = S.billP; const n = pid && S.contracts[pid] ? voTotals(pid).need : 0;
  const i = s.indexOf('<div class="tabs">'); const j = s.indexOf('</div>', i);
  s = s.slice(0, j) + `<button class="${tab === 'vos' ? 'on' : ''}" data-act="billTab" data-v="vos">Variations${n ? ` (${n})` : ''}</button>` + s.slice(j);
  if (tab === 'vos') { const j2 = s.indexOf('</div>', i) + 6; s = s.slice(0, j2) + voTab(); }
  return s.replace(/data-act="baseRev" data-pid="([^"]+)" data-no="([^"]*)">Raise variation \(VO\)/g, 'data-act="voNew" data-pid="$1" data-no="$2">Raise variation (VO)'); };
