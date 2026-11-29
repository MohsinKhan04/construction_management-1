/* ================= SOP-BIL-001 phase 2: baseline lock & versions, milestone billing, tolerance & variation hold,
   NCR billing hold, reversal entries, 48-hour DPR lock ================= */
const MS_DEF = [['Supply of equipment / material', 60], ['Installation / erection', 30], ['Testing & commissioning', 10]];
function b2Init() {
  mbInit(); Object.values(S.contracts).forEach(c => { c.items.forEach(it => { if (it.q0 == null) it.q0 = it.qty; if (!it.method) it.method = 'qty'; if (it.tol == null) it.tol = 10; }); if (S.b2V === 1 && !c.base) c.base = { v: 1, locked: false, hist: [] }; });
  if (S.b2V === 1) return; S.b2V = 1;
  Object.values(S.contracts).forEach(c => {
    c.items.forEach(it => { if (it.q0 == null) it.q0 = it.qty; if (!it.method) it.method = 'qty'; if (it.tol == null) it.tol = 10; });
    const seeded = ['P1', 'P3', 'P4'].includes(c.pid);
    if (!c.base) c.base = seeded ? { v: 1, locked: true, at: addDays(c.opening, -60) + ' 17:00', by: 'Director (MD) – Project Director', hist: [{ v: 1, at: addDays(c.opening, -60) + ' 17:00', by: 'Director (MD)', reason: 'Baseline v1 from the contract quotation ' + c.quoteNo, chg: [] }] } : { v: 1, locked: false, hist: [] };
  });
  const C = (pid, no) => S.contracts[pid] && S.contracts[pid].items.find(i => i.no === no);
  let it = C('P1', '17'); if (it) { it.method = 'ms'; it.ms = [['Supply of equipment & piping', 50], ['Installation', 35], ['Testing & commissioning', 15]].map(([n, w]) => ({ n, w, st: 'Pending' })); it.ms[0].st = 'Submitted'; it.ms[0].at = '2026-11-14 17:40'; it.ms[0].by = 'A. Kulkarni (Site Engineer)'; }
  it = C('P1', '11'); if (it) { it.method = 'ms'; it.ms = [['Design approval', 10], ['Panels supplied to site', 50], ['Installation', 30], ['Validation (ISO 14644)', 10]].map(([n, w]) => ({ n, w, st: 'Pending' })); Object.assign(it.ms[0], { st: 'Verified', at: '2026-11-07 16:00', by: 'A. Kulkarni (Site Engineer)', vat: '2026-11-08 11:15', vby: 'R. Deshmukh (PM – Civil)' }); }
  it = C('P3', '11'); if (it) { it.method = 'ms'; it.ms = [['Cabling & conduits', 50], ['Panels & fittings', 35], ['Testing', 15]].map(([n, w]) => ({ n, w, st: 'Pending' })); }
  it = C('P4', '08'); if (it) { it.qty = 215; it.tol = 10; }
  it = C('P4', '09'); if (it) { it.qty = 28; it.tol = 10; }
  Object.values(S.contracts).forEach(c => { c.value = Math.round(c.items.reduce((s, i) => s + i.qty * i.rate, 0)); });
  const N = id => S.ncrs.find(n => n.id === id); if (N('NCR/MG2604/009')) N('NCR/MG2604/009').wbs = '4.1'; if (N('NCR/MG2604/007')) N('NCR/MG2604/007').wbs = '2.2'; if (N('NCR/MG2601/021')) N('NCR/MG2601/021').wbs = '3.1';
  S.dprUnlock = S.dprUnlock || {};
}
const itQ0 = it => (it.q0 != null ? it.q0 : it.qty);
const msPct = (it, date, all) => (it.ms || []).filter(m => (all ? m.st !== 'Pending' && m.st !== 'Rejected' : m.st === 'Verified') && (!date || (m.vat || m.at || '').slice(0, 10) <= date)).reduce((s, m) => s + (+m.w || 0), 0);
/* cumulative verified quantity in contract units (no 100% cap — overruns are visible) */
function cumQ(pid, it, date, phys) {
  if (it.method === 'ms') return it.qty * msPct(it, date, phys) / 100;
  const el = elOf(pid, it.wbs); if (!el) return 0;
  const done = phys ? wbsDone(S, pid, el, date) : wbsBase(el) + wbsVActs(pid, el, date);
  return el.u === 'LS' ? it.qty * Math.min(100, done) / 100 : done * itQ0(it) / (el.qty || 1);
}
function itemPct(pid, it, date) { b2Init(); return it.qty ? cumQ(pid, it, date) / it.qty * 100 : 0; }
function itemPctPhys(pid, it, date) { return it.qty ? cumQ(pid, it, date, true) / it.qty * 100 : 0; }
const capQ = it => it.qty * (1 + (+it.tol || 0) / 100);
function billedQty(pid, idx, excludeId) { const c = S.contracts[pid]; const it = c.items[idx]; const op = Math.min(capQ(it), cumQ(pid, it, c.opening, true)); return op + S.raBills.filter(b => b.pid === pid && b.status !== 'Draft' && b.id !== excludeId).reduce((s, b) => { const l = b.lines.find(x => x.i === idx); return s + (l ? lineQ(b, l) : 0); }, 0); }
const openNcr = (pid, wbs) => S.ncrs.find(n => n.pid === pid && !n.closed && n.wbs && n.wbs === wbs);
/* the bill engine: billable lines + held quantities with reasons */
function billCalc(pid, to, excludeId) {
  b2Init(); const c = S.contracts[pid]; const lines = [], held = [];
  c.items.forEach((it, i) => {
    const dp = it.unit === 'MT' ? 3 : 2; const cum = cumQ(pid, it, to); const cap = capQ(it); const capped = Math.min(cum, cap); const prev = billedQty(pid, i, excludeId);
    if (cum - cap > 1e-6) held.push({ i, qty: +(cum - cap).toFixed(dp), why: 'var', note: `Verified ${fq(cum, it.unit)} is above contract ${fq(it.qty, it.unit)} + ${it.tol}% tolerance — awaiting variation order` });
    let q = +(capped - prev).toFixed(dp); if (Math.abs(q) < 1e-9) return;
    const n = q > 0 && openNcr(pid, it.wbs); if (n) { held.push({ i, qty: q, why: 'ncr', ncr: n.id, note: `${n.id} open on WBS ${it.wbs}: ${n.d}` }); return; }
    lines.push({ i, auto: q, qty: q, reason: '', minus: q < 0, over: capped > it.qty + 1e-6 ? +((capped / it.qty - 1) * 100).toFixed(1) : 0 });
  });
  return { lines, held };
}
function computeLines(pid, from, to, excludeId) { return billCalc(pid, to, excludeId).lines; }

/* ---------- baseline: lock, validate, revise by version ---------- */
function baseChecks(c) {
  const out = [];
  out.push([c.items.every(i => i.unit && i.qty > 0 && i.rate > 0), 'Every item has unit, contract quantity and rate']);
  out.push([c.items.every(i => elOf(c.pid, i.wbs)), 'Every item is linked to a WBS element']);
  const msBad = c.items.filter(i => i.method === 'ms' && (i.ms || []).reduce((s, m) => s + (+m.w || 0), 0) !== 100);
  out.push([!msBad.length, msBad.length ? `Milestone weightages must total 100% (items ${msBad.map(i => i.no).join(', ')})` : 'Milestone weightages total 100%']);
  const sum = c.items.reduce((s, i) => s + i.qty * i.rate, 0); out.push([Math.abs(sum - c.value) <= Math.max(10, c.value * 0.0001), `Sum of item amounts ${inr(sum)} = contract value ${inr(c.value)}`]);
  return out;
}
const basePend = pid => S.approvals.find(a => a.kind === 'baseline' && a.pid === pid && a.status === 'Pending');
function baseApproval(pid, t, payload) { const id = 'AP-' + (1100 + S.approvals.length); S.approvals.unshift(Object.assign({ id, kind: 'baseline', ref: pid, pid, t, role: 'MD', rule: 'SOP-BIL-001 §4: the baseline is approved by the Project Director; any change creates a new version with reason and approval', from: PEOPLE[S.role] + ' (' + S.role + ')', on: TODAY, at: TODAY + ' ' + nowHM(), due: addWorkDays(TODAY, 2), status: 'Pending' }, payload)); return id; }
function applyBaseline(a, ok) {
  const c = S.contracts[a.pid]; if (!c) return; const at = TODAY + ' ' + nowHM(), who = PEOPLE[S.role] + ' (' + S.role + ')';
  if (!ok) { log(`Baseline request ${a.id} returned${a.remark ? ': ' + a.remark : ''}`, a.pid, 'Billing'); return; }
  if (a.op === 'lock') { c.base.locked = true; c.base.at = at; c.base.by = who; c.base.hist.push({ v: c.base.v, at, by: who, reason: 'Baseline approved and locked', chg: [] }); c.items.forEach(i => { if (i.q0 == null) i.q0 = i.qty; }); log(`Baseline v${c.base.v} locked for ${P(a.pid).short}`, a.pid, 'Billing'); return; }
  if (a.op === 'rev') {
    const ch = a.chg; let it = ch.no ? c.items.find(i => i.no === ch.no) : null; const before = it ? { qty: it.qty, rate: it.rate, method: it.method, tol: it.tol } : null;
    if (!it) { it = { no: String(c.items.length + 1).padStart(2, '0'), wbs: ch.wbs, desc: ch.desc, unit: ch.unit, qty: +ch.qty, q0: +ch.qty, rate: +ch.rate, vo: true, method: 'qty', tol: 10 }; c.items.push(it); }
    else { it.qty = +ch.qty; it.rate = +ch.rate; it.tol = +ch.tol; if (ch.method) it.method = ch.method; if (it.method === 'ms' && !(it.ms || []).length) it.ms = MS_DEF.map(([n, w]) => ({ n, w, st: 'Pending' })); }
    c.value = Math.round(c.items.reduce((s, i) => s + i.qty * i.rate, 0)); c.base.v++; c.base.at = at; c.base.by = who;
    c.base.hist.push({ v: c.base.v, at, by: who, reason: ch.reason, chg: [before ? `Item ${it.no}: qty ${before.qty} → ${it.qty}${before.rate !== it.rate ? `, rate ${before.rate} → ${it.rate}` : ''}${before.tol !== it.tol ? `, tolerance ${before.tol}% → ${it.tol}%` : ''}${before.method !== it.method ? `, method → ${it.method === 'ms' ? 'milestone' : 'quantity'}` : ''}` : `New item ${it.no} ${it.desc} – ${it.qty} ${it.unit} @ ${it.rate}`] });
    log(`Baseline v${c.base.v} for ${P(a.pid).short}: ${ch.reason}`, a.pid, 'Billing');
  }
}
function baselineTab() {
  b2Init(); const ps = projs().filter(p => S.contracts[p.id]); if (!ps.length) return card('Contract baseline', '<div class="empty">No contract BOQ.</div>');
  const pid = ps.some(p => p.id === S.billP) ? S.billP : ps[0].id; S.billP = pid; const c = S.contracts[pid]; const B = c.base; const pend = basePend(pid); const chk = baseChecks(c); const okAll = chk.every(x => x[0]); const ed = !B.locked && !pend;
  return rule('<b>SOP-BIL-001 §4.</b> The contract BOQ baseline is the single source of rates and quantities for every bill. It is locked before the first DPR is verified; any change — quantity, rate, tolerance, billing method or a new (extra) item — creates a new version with reason and Project Director (MD) approval. Earlier bills stay tied to the version they were raised on.') +
    `<div class="billbar"><div class="f"><label for="bp2">Project</label><select id="bp2" data-bb="pid">${ps.map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${e(x.code + ' · ' + x.short)}</option>`).join('')}</select></div><div class="f"><span class="code">BASELINE</span><b style="font-size:18px">v${B.v} ${B.locked ? '🔒 Locked' : '— not locked'}</b><span class="sm muted">${B.at ? fdt(B.at) + ' · ' + e(B.by || '') : 'not approved yet'}</span></div><div class="f"><span class="code">CONTRACT VALUE</span><b style="font-size:18px">${inr(c.value)}</b><span class="sm muted">${c.items.length} items · ${c.items.filter(i => i.vo).length} variation items</span></div><div class="row">${pend ? apButtons(pend) : B.locked ? `<button class="btn pri" data-act="baseRev" data-pid="${pid}">Revise baseline → v${B.v + 1}</button>` : `<button class="btn pri" data-act="baseLock" data-pid="${pid}" ${okAll ? '' : 'disabled'}>Send baseline v${B.v} for lock approval</button>`}</div></div>` +
    `<div class="signoff ${okAll ? 'ok' : 'wait'}"><div><span class="code">VALIDATION</span>${chk.map(([o, t]) => `<div class="sm">${o ? '✓' : '✗'} ${t}</div>`).join('')}</div></div>` +
    card(`Contract BOQ · baseline v${B.v}`, table([
      { t: 'Item', f: i => `<b>${e(i.no)}</b>${i.vo ? ' <span class="pill info">VO</span>' : ''}` }, { t: 'WBS', f: i => code(i.wbs) }, { t: 'Description', f: i => `<span class="sm">${e(i.desc)}</span>` }, { t: 'Unit', f: i => e(i.unit) },
      { t: 'Contract qty', num: 1, f: i => fq(i.qty, i.unit) }, { t: 'Rate ₹', num: 1, f: i => inrFull(i.rate) }, { t: 'Amount', num: 1, f: i => inr(i.qty * i.rate) },
      { t: 'Billing method', f: i => ed ? `<select data-bl="${pid}|${c.items.indexOf(i)}|method" aria-label="Billing method ${e(i.no)}"><option value="qty" ${i.method !== 'ms' ? 'selected' : ''}>Quantity</option><option value="ms" ${i.method === 'ms' ? 'selected' : ''}>Milestone %</option></select>` : i.method === 'ms' ? pill('Milestone', 'info') : '<span class="sm">Quantity</span>' },
      { t: 'Milestones', f: i => i.method === 'ms' ? `<span class="sm">${(i.ms || []).map(m => `${e(m.n)} ${m.w}%`).join(' · ')}</span>${ed ? ` <button class="lnk" data-act="msEdit" data-pid="${pid}" data-i="${c.items.indexOf(i)}">edit</button>` : ''}` : '' },
      { t: 'Tolerance', num: 1, f: i => ed ? `<input type="number" min="0" step="1" value="${i.tol}" style="width:60px" data-bl="${pid}|${c.items.indexOf(i)}|tol" aria-label="Tolerance ${e(i.no)}">%` : i.tol + '%' },
    ], c.items), ed ? '<span class="sm muted">Set the billing method, milestones and overrun tolerance per item, then send the baseline for lock approval.</span>' : '<span class="sm muted">Locked — read-only. Use “Revise baseline” to change any item; it needs MD approval and becomes a new version.</span>', true) +
    card('Baseline versions', table([{ t: 'Version', f: h => `<b>v${h.v}</b>` }, { t: 'Approved', f: h => `<span class="code">${fdt(h.at)}</span><div class="sm muted">${e(h.by)}</div>` }, { t: 'Reason', f: h => `<span class="sm">${e(h.reason)}</span>` }, { t: 'Changes', f: h => `<span class="sm">${(h.chg || []).map(e).join('<br>') || '—'}</span>` }, { t: 'Bills on this version', f: h => { const bs = S.raBills.filter(b => b.pid === pid && (b.bv || 1) === h.v).map(b => b.no); return bs.length ? bs.join(', ') : '—'; } }], (B.hist || []).slice().reverse(), { empty: 'Not approved yet.' }), '', true);
}
document.addEventListener('change', ev => { const t = ev.target; if (!t.dataset || !t.dataset.bl) return; const [pid, i, f] = t.dataset.bl.split('|'); const it = S.contracts[pid].items[+i]; if (f === 'tol') it.tol = Math.max(0, +t.value || 0); else { it.method = t.value; if (it.method === 'ms' && !(it.ms || []).length) it.ms = MS_DEF.map(([n, w]) => ({ n, w, st: 'Pending' })); } save(); later(); });

/* ---------- milestones (verification page tab) ---------- */
function msTab(pf) {
  const rows = []; projs().filter(p => S.contracts[p.id] && (!pf || p.id === pf)).forEach(p => S.contracts[p.id].items.forEach((it, i) => { if (it.method === 'ms') rows.push({ p, it, i }); }));
  if (!rows.length) return card('Milestone items', '<div class="empty">No lump-sum items billed by milestone. Set the billing method in Billing → Contract baseline.</div>');
  return rows.map(({ p, it, i }) => card(`${e(p.short)} · item ${e(it.no)} — ${e(it.desc)} · lump sum ${inr(it.qty * it.rate)}`, `<div class="stack" style="padding:12px 16px">${(it.ms || []).map((m, k) => `<div class="msrow"><span class="msw">${m.w}%</span><div><b>${e(m.n)}</b><div class="sm muted">${m.st === 'Pending' ? 'Not reached' : m.st === 'Submitted' ? `Reached ${fdt(m.at)} · ${e(m.by || '')} — waiting for PM – Civil` : m.st === 'Verified' ? `Verified ${fdt(m.vat)} · ${e(m.vby || '')} · billable ${inr(it.qty * it.rate * m.w / 100)}` : `Rejected ${fdt(m.vat)}: ${e(m.vr || '')}`}</div></div><div class="row" style="gap:6px">${m.st === 'Pending' || m.st === 'Rejected' ? `<button class="btn sm" data-act="msReach" data-pid="${p.id}" data-i="${i}" data-k="${k}">Mark reached</button>` : m.st === 'Submitted' ? `<button class="btn sm good" data-act="msVer" data-pid="${p.id}" data-i="${i}" data-k="${k}">✓ Verify</button><button class="btn sm bad" data-act="msRej" data-pid="${p.id}" data-i="${i}" data-k="${k}">Reject</button>` : pill('Verified', 'good')}</div></div>`).join('')}</div>`, `<span class="sm">Verified: <b>${msPct(it)}%</b> = ${inr(it.qty * it.rate * msPct(it) / 100)}</span>`, true)).join('');
}

/* ---------- 48-hour DPR lock ---------- */
const dprLocked = (pid, date) => diff(date, TODAY) > 2 && !(S.dprUnlock || {})[pid + '|' + date];

/* ---------- hooks into existing pages ---------- */
const _vMbB2 = V.mb;
V.mb = () => { b2Init(); const tab = S.mbTab || 'queue'; const s = _vMbB2(); const pf = S.pf && S.pf !== 'ALL' ? S.pf : null;
  const msN = projs().reduce((n, p) => n + (S.contracts[p.id] ? S.contracts[p.id].items.filter(i => i.method === 'ms').reduce((x, i) => x + (i.ms || []).filter(m => m.st === 'Submitted').length, 0) : 0), 0);
  let out = s.replace('<button class="" data-act="mbTab" data-v="abstract">', `<button class="${tab === 'ms' ? 'on' : ''}" data-act="mbTab" data-v="ms">Milestones${msN ? ` (${msN})` : ''}</button><button class="" data-act="mbTab" data-v="abstract">`).replace('<button class="on" data-act="mbTab" data-v="abstract">', `<button class="" data-act="mbTab" data-v="ms">Milestones${msN ? ` (${msN})` : ''}</button><button class="on" data-act="mbTab" data-v="abstract">`);
  if (tab === 'ms') { const i = out.indexOf('</div>', out.indexOf('<div class="tabs">')); const tabsEnd = i + 6; const bodyStart = tabsEnd; out = out.slice(0, bodyStart) + msTab(pf); }
  return out.replace('<div class="kpis">', `<div class="row" style="justify-content:flex-end;margin:-6px 0 8px"><button class="btn sm" data-act="dprUnlock">Unlock a back-dated DPR (48 h rule)</button></div><div class="kpis">`);
};
const _raTabB2 = raTab;
raTab = function () { b2Init(); const pid = S.billP; const c = pid && S.contracts[pid]; let s = _raTabB2(); const c2 = S.contracts[S.billP];
  if (c2 && !c2.base.locked) s = s.replace('<div class="billbar">', `<div class="retnote" style="margin-bottom:12px">Baseline v${c2.base.v} is not locked. Lock it in <b>Contract baseline</b> before billing — bills can only be raised on a locked baseline. <button class="btn sm" data-act="billTab" data-v="baseline">Open baseline</button></div><div class="billbar">`);
  const H = c2 ? billCalc(S.billP, (S.billFrom || {}).to || TODAY, (S.raBills.find(b => b.pid === S.billP && b.status === 'Draft') || {}).id).held : [];
  if (H.length && !(S.raSel && S.raBills.some(b => b.id === S.raSel && b.status === 'Draft'))) s += heldCard(S.billP, H);
  return s; };
function heldCard(pid, H) { const c = S.contracts[pid]; return card('Held from billing — not billable yet', table([
  { t: 'Item', f: h => `<b>${e(c.items[h.i].no)}</b> ${code(c.items[h.i].wbs)}` }, { t: 'Description', f: h => `<span class="sm">${e(c.items[h.i].desc)}</span>` }, { t: 'Qty held', num: 1, f: h => `<b>${fq(h.qty, c.items[h.i].unit)}</b> ${e(c.items[h.i].unit)}` }, { t: 'Value', num: 1, f: h => inr(h.qty * c.items[h.i].rate) },
  { t: 'Reason', f: h => `${pill(h.why === 'ncr' ? 'NCR open' : 'Awaiting variation', h.why === 'ncr' ? 'bad' : 'warn')}<div class="sm">${e(h.note)}</div>` },
  { t: '', f: h => h.why === 'ncr' ? `<a class="btn sm" href="#quality">Open ${e(h.ncr)}</a>` : `<button class="btn sm pri" data-act="baseRev" data-pid="${pid}" data-no="${e(c.items[h.i].no)}">Raise variation (VO)</button>` },
], H), '<span class="sm muted">Quantities above contract + tolerance are released automatically when the VO is approved; NCR-held work is billed once the NCR is closed.</span>', true); }
const _raBillViewB2 = raBillView;
raBillView = function (b) { const c = S.contracts[b.pid]; if (b.status === 'Draft' || !b.bv) b.bv = b.bv && b.status !== 'Draft' ? b.bv : c.base.v; let s = _raBillViewB2(b);
  s = s.replace(/<tr><td><b>(\d+)<\/b><\/td>/g, (m, no) => { const l = b.lines.find(x => c.items[x.i].no === no); if (!l) return m; const tag = l.minus ? ' <span class="pill bad">minus entry</span>' : l.over ? ` <span class="pill warn">+${l.over}% over BOQ</span>` : c.items[l.i].method === 'ms' ? ' <span class="pill info">milestone</span>' : ''; return `<tr><td><b>${no}</b>${tag}</td>`; });
  s = s.replace('<div class="grid g2" style="padding:14px 16px;gap:18px">', `<div class="sm muted" style="padding:6px 16px">Raised on baseline <b>v${b.bv || c.base.v}</b>.</div><div class="grid g2" style="padding:14px 16px;gap:18px">`);
  if (b.status === 'Draft') { const H = billCalc(b.pid, b.to, b.id).held; if (H.length) s += heldCard(b.pid, H); }
  return s; };
const _vBillingB2 = V.billing;
V.billing = () => { b2Init(); const s = _vBillingB2(); if (S.ent !== 'EPC') return s; const tab = S.billTab || 'ra';
  let out = s.replace('<button class="" data-act="billTab" data-v="work">', '<button class="' + (tab === 'baseline' ? 'on' : '') + '" data-act="billTab" data-v="baseline">Contract baseline</button><button class="" data-act="billTab" data-v="work">').replace('<button class="on" data-act="billTab" data-v="work">', '<button class="" data-act="billTab" data-v="baseline">Contract baseline</button><button class="on" data-act="billTab" data-v="work">');
  if (tab === 'baseline') { const i = out.indexOf('<div class="tabs">'); const j = out.indexOf('</div>', i) + 6; out = out.slice(0, j) + baselineTab(); }
  return out; };

Object.assign(ACT15, {
  baseLock: d => { const c = S.contracts[d.pid]; if (!baseChecks(c).every(x => x[0])) { toast('Fix the validation items first'); return; } if (!['PM – Commercial', 'MD', 'Project Planning Head'].includes(S.role)) S.role = 'PM – Commercial'; const id = baseApproval(d.pid, `Baseline v${c.base.v} lock – ${P(d.pid).short} · ${c.items.length} items · ${inr(c.value)}`, { op: 'lock' }); toast(id + ' sent to MD for approval'); rerender(); },
  baseRev: d => { const c = S.contracts[d.pid]; const it0 = d.no ? c.items.find(i => i.no === d.no) : c.items[0]; const H = d.no ? billCalc(d.pid, TODAY).held.find(h => c.items[h.i].no === d.no) : null;
    modal(`Revise baseline v${c.base.v} → v${c.base.v + 1} · ${e(P(d.pid).short)}`, rule('A variation order (VO) or scope change. MD (Project Director) approves; the new version applies to bills raised after approval. Held quantities post to the next bill automatically.') + fields([
      { k: 'no', l: 'Item', type: 'select', o: c.items.map(i => [i.no, `${i.no} · ${i.desc.slice(0, 44)} (${i.qty} ${i.unit})`]).concat([['new', '+ New extra item (non-BOQ)']]), v: it0 ? it0.no : 'new' },
      { k: 'qty', l: 'Revised contract quantity', type: 'number', v: H ? Math.ceil(cumQ(d.pid, it0, TODAY)) : it0 ? it0.qty : '' }, { k: 'rate', l: 'Rate ₹ (rate changes only by VO / rate analysis)', type: 'number', v: it0 ? it0.rate : '' }, { k: 'tol', l: 'Tolerance %', type: 'number', v: it0 ? it0.tol : 10 },
      { k: 'method', l: 'Billing method', type: 'select', o: [['qty', 'Quantity'], ['ms', 'Milestone %']], v: it0 ? it0.method : 'qty' },
      { k: 'desc', l: 'New item description (extra items only)' }, { k: 'unit', l: 'New item unit', type: 'select', o: ['m³', 'm²', 'rm', 'MT', 'nos', 'LS'] }, { k: 'wbs', l: 'New item WBS code', type: 'select', o: (S.wbs[d.pid] ? S.wbs[d.pid].els.filter(x => x.lvl === 2).map(x => [x.c, x.c + ' ' + x.n.slice(0, 40)]) : []) },
      { k: 'reason', l: 'Reason / VO reference (mandatory)', type: 'textarea', req: 1, w: 1, v: H ? `VO – ${it0.desc}: verified quantity exceeds contract + tolerance` : '' }]),
      f => { if (!f.reason) { toast('Give the reason / VO reference'); return false; } if (f.no === 'new' && !f.desc) { toast('Describe the new item'); return false; } if (!['PM – Commercial', 'MD', 'Project Planning Head'].includes(S.role)) S.role = 'PM – Commercial';
        const it = c.items.find(i => i.no === f.no); const chg = f.no === 'new' ? { desc: f.desc, unit: f.unit, wbs: f.wbs, qty: +f.qty, rate: +f.rate, reason: f.reason } : { no: f.no, qty: +f.qty, rate: +f.rate, tol: +f.tol, method: f.method, reason: f.reason };
        const id = baseApproval(d.pid, `Baseline v${c.base.v + 1} – ${f.no === 'new' ? 'new item ' + f.desc : 'item ' + f.no + ' ' + it.desc.slice(0, 30) + ': qty ' + it.qty + ' → ' + f.qty}`, { op: 'rev', chg, amt: Math.abs((+f.qty * +f.rate) - (it ? it.qty * it.rate : 0)) }); toast(id + ' sent to MD'); }, 'Send for approval'); },
  msEdit: d => { const it = S.contracts[d.pid].items[+d.i]; modal('Milestones · item ' + e(it.no), rule('One stage per line as “Name = weight%”. Weightages must total 100%.') + fields([{ k: 'm', l: 'Stages', type: 'textarea', w: 1, v: (it.ms || []).map(m => `${m.n} = ${m.w}`).join('\n') }]), f => { const ms = f.m.split('\n').map(x => x.trim()).filter(Boolean).map(x => { const [n, w] = x.split('='); return { n: n.trim(), w: +(w || '').replace('%', '').trim() || 0, st: 'Pending' }; }); const t = ms.reduce((s, m) => s + m.w, 0); if (t !== 100) { toast('Weightages total ' + t + '% — must be 100%'); return false; } it.ms = ms; }, 'Save'); },
  msReach: d => { const m = S.contracts[d.pid].items[+d.i].ms[+d.k]; if (!['Site Engineer', 'MD'].includes(S.role)) S.role = 'Site Engineer'; m.st = 'Submitted'; m.at = TODAY + ' ' + nowHM(); m.by = PEOPLE[S.role] + ' (' + S.role + ')'; m.vr = ''; log(`Milestone reached: ${m.n}`, d.pid, 'DPR'); toast('Sent to PM – Civil for verification'); rerender(); },
  msVer: d => { asCivil(); const m = S.contracts[d.pid].items[+d.i].ms[+d.k]; m.st = 'Verified'; m.vat = TODAY + ' ' + nowHM(); m.vby = PEOPLE[S.role] + ' (' + S.role + ')'; log(`Milestone verified: ${m.n}`, d.pid, 'Verification'); toast('Milestone verified — posts to the open RA bill'); rerender(); },
  msRej: d => { const m = S.contracts[d.pid].items[+d.i].ms[+d.k]; modal('Reject milestone', fields([{ k: 'r', l: 'Reason', type: 'textarea', req: 1, w: 1 }]), f => { asCivil(); m.st = 'Rejected'; m.vr = f.r; m.vat = TODAY + ' ' + nowHM(); m.vby = PEOPLE[S.role] + ' (' + S.role + ')'; }, 'Reject'); },
  mbRev: d => { const x = findLine(d.k); modal('Reverse verified quantity', rule(`${e(x.a.n || x.a.a)} · DPR ${fd(x.d.date)} · verified ${x.a.act} ${e(x.a.u)}. Quantities are never deleted or made negative: the line is reversed with a reason. If it was already billed, the next RA bill carries a minus entry.`) + fields([{ k: 'r', l: 'Reason', type: 'textarea', req: 1, w: 1 }]), f => { asCivil(); const a = x.a; a.rq = a.act; a.act = 0; a.vs = 'Reversed'; a.vr = f.r; a.vby = PEOPLE[S.role] + ' (' + S.role + ')'; a.vat = TODAY + ' ' + nowHM(); P(x.d.pid).act = Math.round(wbsPct(S, x.d.pid)); log(`Reversed verified DPR line ${a.n || a.a} (${a.rq} ${a.u}): ${f.r}`, x.d.pid, 'Verification'); toast('Reversed — open bill updated'); }, 'Reverse'); },
  dprUnlock: () => { const ps = execP(); modal('Unlock a back-dated DPR', rule('SOP-BIL-001 §5: DPRs older than 48 hours need PM – Civil unlock. The unlock is logged.') + fields([{ k: 'pid', l: 'Project', type: 'select', o: ps, v: defP() }, { k: 'date', l: 'DPR date', type: 'select', o: [3, 4, 5, 6].map(k => addDays(TODAY, -k)).filter(x => dow(x) !== 0).map(x => [x, fd(x)]) }, { k: 'r', l: 'Reason', req: 1, w: 1 }]), f => { asCivil(); S.dprUnlock = S.dprUnlock || {}; S.dprUnlock[f.pid + '|' + f.date] = { by: PEOPLE[S.role], at: TODAY + ' ' + nowHM(), r: f.r }; log(`Back-dated DPR unlocked: ${P(f.pid).short} ${fd(f.date)} (${f.r})`, f.pid, 'DPR'); toast('Unlocked — the Site Engineer can now file the ' + fds(f.date) + ' DPR'); }, 'Unlock'); },
});

const _raDraftB2 = ACT15.raDraft; ACT15.raDraft = d => { b2Init(); const c = S.contracts[S.billP]; if (!c.base.locked) { toast('Lock the contract baseline first (Billing → Contract baseline)'); S.billTab = 'baseline'; rerender(); return; } _raDraftB2(d); };
