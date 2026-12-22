/* ================= Budget per BOQ line (owner, 22 Dec 2026: "Start with defaults" — budget per BOQ line, actual per line from
   existing records, a locked budget with revisions, overrun alert and forecast final cost). Cost control gets a second tab
   "By BOQ line" next to the cost heads (D-03 / D-04), for those who may open Cost control only.
   - Budget of a line (b25Draft): from the quotation's rate analysis (cost before profit: material, labour, other) when the
     project was made from an enquiry; otherwise the line value × (100 − margin approved with the quotation) %, and for a
     direct project (no margin) × S.doa.budPct % (default 88 %).
   - Locked budget: S.lineBud[pid] = {v, at, by, src, lines {BOQ no: {b, m, l, o}}, hist[], pend}. Locked once by the person who
     prepares budgets (S.doa.budPrep, default Project Planning Head) or the MD; a revision is prepared by them with a reason and
     approved by S.doa.budAppr (default MD; approval kind 'budrev') — prepared by the approver it applies at once. Lines added
     later by approved variations show their draft budget, marked "not in the locked budget", until a revision takes them in.
   - Actual of a line: material issued to its WBS element (DPR material rows and issue slips at the received rate, as in the
     material budget of the WBS) and subcontractor bills measured from the MB on that element; shared among the lines of one
     WBS element by their budgets. Plant hire, older subcontractor bills without MB lines and work on WBS elements without a
     BOQ line are shown on their own line "Not linked to a BOQ line".
   - Forecast final cost = spent + the budget of the work still to do, never below the budget (bills often come after the
     work). Over budget when the forecast is more than S.doa.budOver % (default 5 %) above the budget → alert to PM – Commercial. */

const b25N = (v, d) => v == null || v === '' || isNaN(+v) ? d : +v;
const b25Cfg = () => { const d = S.doa || {}; return { over: Math.max(0, b25N(d.budOver, 5)), pct: Math.min(100, Math.max(1, b25N(d.budPct, 88))), prep: d.budPrep || 'Project Planning Head', appr: d.budAppr || 'MD' }; };
const b25Prep = () => S.role === 'MD' || S.role === b25Cfg().prep;
const b25L = pid => { if (!S.lineBud) S.lineBud = {}; return S.lineBud[pid] || null; };

function b25Draft(pid, it) {
  const n = +it.qty || 0;
  if (typeof isQuoteProj === 'function' && isQuoteProj(pid)) {
    const qi = qEnqOf(pid).items.find(i => i.desc === it.desc && i.an);
    const c = qi && anCalc(qi.an);
    if (c && c.cost > 0) return { b: Math.round(c.cost * n), m: Math.round(c.M * n), l: Math.round(c.L * n), o: Math.round((c.O + c.adm) * n), src: 'ra' };
  }
  const p = P(pid), pc = p && p.margin != null && !p.direct ? 100 - (+p.margin || 0) : b25Cfg().pct;
  return { b: Math.round(n * (+it.rate || 0) * pc / 100), src: 'pct', pc };
}
/* actual cost by WBS element */
function b25Spent(pid) {
  const p = P(pid), mat = {}, lab = {}, add = (o, c, v) => { if (c && v > 0) o[c] = (o[c] || 0) + v; };
  const rate = (item, r) => +r > 0 ? +r : (typeof avgRate === 'function' ? avgRate(pid, item) : 0);
  S.dprs.filter(d => d.pid === pid).forEach(d => (d.iss || []).filter(i => !i.slip && +i.qty > 0).forEach(i => add(mat, i.wbs, i.qty * rate(i.item, i.rate))));
  (S.mis || []).filter(s => s.pid === pid && (typeof misLive === 'function' ? misLive(s) : s.status === 'Issued')).forEach(s => (s.lines || []).forEach(l => add(mat, s.wbs, (+l.qty || 0) * rate(l.item, l.rate))));
  S.contractorBills.filter(b => b.pid === pid && b.mb && !/^Returned/.test(b.status || '')).forEach(b => (b.lines || []).forEach(l => add(lab, l.c, (+l.qty || 0) * (+l.rate || 0))));
  const oldSub = S.contractorBills.filter(b => b.pid === pid && !b.mb && /Certified|Paid|Accounts/.test(b.status || '')).reduce((s, b) => s + (cbCalc(b).g || 0), 0);
  const plant = (S.equip || []).filter(q => q.pid === pid && q.own === 'Hired').reduce((s, q) => s + ((typeof eqHire === 'function' ? eqHire(q, p.start, TODAY).amt : 0) || 0), 0);
  return { mat, lab, oldSub, plant };
}
function b25Calc(pid) {
  const c = S.contracts[pid]; if (!c || !c.items || !c.items.length) return null;
  const L = b25L(pid), cfg = b25Cfg(), sp = b25Spent(pid);
  const rows = c.items.map((it, i) => { const d = b25Draft(pid, it), lk = L && L.lines ? L.lines[it.no] : null; const bud = lk || d;
    return { i, it, d, lk, inB: !!lk, B: +bud.b || 0, m: bud.m, l: bud.l, o: bud.o, src: lk ? (L.src || d.src) : d.src, pc: Math.max(0, Math.min(100, typeof itemPct === 'function' ? itemPct(pid, it) : 0)) }; });
  const byW = {}; rows.forEach(r => { (byW[r.it.wbs] = byW[r.it.wbs] || []).push(r); });
  rows.forEach(r => { const g = byW[r.it.wbs], tb = g.reduce((s, x) => s + x.B, 0), sh = tb > 0 ? r.B / tb : 1 / g.length;
    r.am = (sp.mat[r.it.wbs] || 0) * sh; r.al = (sp.lab[r.it.wbs] || 0) * sh; r.ac = r.am + r.al; r.ev = r.B * r.pc / 100;
    r.ffc = Math.max(r.B, r.ac + r.B - r.ev); r.ovP = r.B > 0 ? (r.ffc - r.B) / r.B * 100 : (r.ac > 0 ? 100 : 0); r.over = r.ovP > cfg.over; });
  const lost = [...new Set([...Object.keys(sp.mat), ...Object.keys(sp.lab)])].filter(k => !byW[k]).reduce((s, k) => s + (sp.mat[k] || 0) + (sp.lab[k] || 0), 0);
  const un = { plant: sp.plant, oldSub: sp.oldSub, lost, tot: sp.plant + sp.oldSub + lost };
  const T = k => rows.reduce((s, r) => s + (r[k] || 0), 0);
  return { c, L, cfg, rows, un, B: T('B'), AC: T('ac'), EV: T('ev'), FFC: T('ffc'), over: rows.filter(r => r.over), notIn: L ? rows.filter(r => !r.inB) : [] };
}
const b25Src = r => r.src === 'ra' ? 'rate analysis' : `${r.d.pc != null ? r.d.pc : b25Cfg().pct}% of value`;

function b25Tab(pid) {
  const p = P(pid), K = b25Calc(pid);
  if (!K) return card('Budget by BOQ line', `<div class="empty">${e(p ? p.short : 'This project')} has no contract BOQ yet — the budget per line is made from the contract BOQ.</div>`);
  const { L, cfg } = K, ver = L ? 'R' + L.v : 'Draft', canP = b25Prep();
  const pend = L && L.pend;
  const stat = L ? `<b>Locked ${ver}</b> · ${fdt(L.at)} by ${e(L.by)}${L.hist && L.hist.length > 1 ? ` · ${L.hist.length - 1} revision${L.hist.length > 2 ? 's' : ''}` : ''}`
    : `<b>Draft — not locked yet.</b> Made from ${K.rows.some(r => r.src === 'ra') ? 'the quotation\'s rate analysis' : 'the line values'}; lock it so actuals are compared with a fixed budget.`;
  const btn = !canP ? '' : !L ? `<button type="button" class="btn pri" data-act="b25Lock" data-pid="${e(pid)}">Lock this budget</button>`
    : pend ? '' : `<button type="button" class="btn" data-act="b25Rev" data-pid="${e(pid)}">Prepare a revision</button>`;
  const pendTxt = pend ? `<div class="b25pend">${pill('Waiting for ' + e(pend.to || cfg.appr), 'warn')} Revision R${L.v + 1} prepared by ${e(pend.by)} on ${fdt(pend.at)}: ${inr(pend.tot)} (now ${inr(K.B)}). Reason: ${e(pend.why)}</div>` : '';
  const kp = `<div class="kpis">${kpi('Budget ' + ver, inr(K.B), L ? 'locked' : 'draft — not locked')}${kpi('Spent so far', inr(K.AC), `budget for the work done ${inr(K.EV)}`, K.AC > K.EV * (1 + cfg.over / 100) && K.AC > 0 ? 'bad' : '')}${kpi('Forecast final cost', inr(K.FFC), `${K.FFC > K.B ? 'over by ' + inr(K.FFC - K.B) : 'within the budget'}`, K.FFC > K.B * (1 + cfg.over / 100) ? 'bad' : K.FFC > K.B ? 'warn' : 'good')}${kpi('Lines over budget', K.over.length, `forecast more than ${cfg.over}% over`, K.over.length ? 'bad' : 'good')}</div>`;
  const notIn = K.notIn.length ? `<div class="b25pend">${pill(K.notIn.length + ' line' + (K.notIn.length > 1 ? 's' : '') + ' not in the locked budget', 'warn')} Added after the budget was locked (approved variations) — shown with their draft budget until a revision takes them in.</div>` : '';
  const tbl = table([
    { t: 'BOQ', f: r => code(r.it.no) },
    { t: 'Item', f: r => `<b>${e(r.it.desc)}</b><div class="sm muted">${fq(r.it.qty, r.it.unit)} ${e(r.it.unit)} · WBS ${e(r.it.wbs || '—')}${r.inB || !L ? '' : ' · <span style="color:var(--warn)">not in the locked budget</span>'}</div>` },
    { t: 'Budget', num: 1, f: r => `<b>${inr(r.B)}</b><div class="sm muted">${r.m != null ? `material ${inr(r.m)} · labour ${inr(r.l)}` : e(b25Src(r))}</div>` },
    { t: 'Done', num: 1, f: r => `<div style="min-width:70px">${bar(r.pc)}<div class="sm muted">${Math.round(r.pc)}%</div></div>` },
    { t: 'Budget for work done', num: 1, f: r => inr(r.ev) },
    { t: 'Spent', num: 1, f: r => r.ac > 0 ? `${inr(r.ac)}<div class="sm muted">${r.am > 0 ? 'material ' + inr(r.am) : ''}${r.am > 0 && r.al > 0 ? ' · ' : ''}${r.al > 0 ? 'subcontract ' + inr(r.al) : ''}</div>` : '<span class="muted">—</span>' },
    { t: 'Forecast final', num: 1, f: r => `<b style="color:${r.over ? 'var(--bad)' : 'inherit'}">${inr(r.ffc)}</b>${r.ffc > r.B ? `<div class="sm" style="color:${r.over ? 'var(--bad)' : 'var(--warn)'}">+${r.ovP.toFixed(1)}%</div>` : ''}` },
  ], K.rows.slice().sort((x, y) => (y.over - x.over) || (y.ovP - x.ovP) || (x.i - y.i)));
  const unL = K.un.tot > 0 ? `<div class="b25un"><b>Not linked to a BOQ line: ${inr(K.un.tot)}</b><span class="sm muted">${[K.un.plant > 0 ? 'plant hire ' + inr(K.un.plant) : '', K.un.oldSub > 0 ? 'subcontractor bills without MB lines ' + inr(K.un.oldSub) : '', K.un.lost > 0 ? 'work on WBS elements without a BOQ line ' + inr(K.un.lost) : ''].filter(Boolean).join(' · ')} — counted in the cost heads, not in any line.</span></div>` : '';
  const how = `<details class="b25how"><summary>How these figures are worked out</summary><ul class="sm">
    <li><b>Budget</b> of a line: ${K.rows.some(r => r.src === 'ra') ? 'quantity × cost per unit from the quotation\'s rate analysis (material, labour, other — before profit)' : 'line value × ' + (p.margin != null && !p.direct ? (100 - p.margin) + '% (100 − the ' + p.margin + '% margin approved with the quotation)' : cfg.pct + '% (Setup › Approval rules)')}.</li>
    <li><b>Spent</b>: material issued to the line's WBS element (DPR material and issue slips, at the received rate) and subcontractor bills measured from the MB on that element; shared among the lines of one element by their budgets.</li>
    <li><b>Forecast final</b> = spent + the budget of the work still to do. It is never shown below the budget, because bills often come after the work.</li>
    <li><b>Over budget</b> when the forecast is more than ${cfg.over}% above the budget — PM – Commercial gets an alert. Revisions are prepared by ${e(cfg.prep)} and approved by ${e(cfg.appr)}.</li></ul></details>`;
  const hist = L && L.hist && L.hist.length ? card('Budget versions', table([{ t: 'Version', f: h => `<b>R${h.v}</b>` }, { t: 'Total', num: 1, f: h => inr(h.tot) }, { t: 'When', f: h => `<span class="sm">${fdt(h.at)}</span>` }, { t: 'Prepared by', f: h => e(h.by) }, { t: 'Approved by', f: h => e(h.apBy || '—') }, { t: 'Reason', f: h => `<span class="sm">${e(h.why || '')}</span>` }], L.hist.slice().reverse()), '', true) : '';
  return `<div class="b25st"><div>${stat}</div><div class="row">${btn}</div></div>${pendTxt}${notIn}${kp}` + card(`Budget by BOQ line · ${e(p.short)}`, tbl + unL, '', true) + how + hist;
}

/* ---------- lock and revise ---------- */
function b25Lines(pid, src) { const o = {}; (S.contracts[pid].items || []).forEach(it => { const d = src && src[it.no] != null ? { b: Math.round(+src[it.no]) } : b25Draft(pid, it); o[it.no] = { b: d.b, ...(d.m != null ? { m: d.m, l: d.l, o: d.o } : {}) }; }); return o; }
const b25Tot = lines => Object.values(lines || {}).reduce((s, x) => s + (+x.b || 0), 0);
function b25Apply(pid, P0, apBy) {
  const L = b25L(pid); if (!L || !P0) return; const old = b25Tot(L.lines);
  const lines = {}; Object.entries(P0.lines).forEach(([no, b]) => { const prev = L.lines[no]; const it = S.contracts[pid].items.find(x => x.no === no);
    lines[no] = prev && Math.round(prev.b) === Math.round(b) ? prev : { b: Math.round(b), ...(it ? (() => { const d = b25Draft(pid, it); return d.m != null && d.b > 0 ? { m: Math.round(d.m * b / d.b), l: Math.round(d.l * b / d.b), o: Math.round(d.o * b / d.b) } : {}; })() : {}) }; });
  L.v += 1; L.lines = lines; L.at = tsNow(); L.by = P0.by; delete L.pend;
  L.hist.push({ v: L.v, tot: b25Tot(lines), at: L.at, by: P0.by, apBy: apBy || '', why: P0.why });
  log(`Budget by BOQ line revised to R${L.v}: ${inr(old)} → ${inr(b25Tot(lines))} — ${P0.why}`, pid, 'Cost');
}
Object.assign(ACT15, {
  costTab: d => { S.costTab = d.v; rerender(); },
  b25Lock: d => { if (!b25Prep()) { toast(`Only ${b25Cfg().prep} or the MD can lock the budget`); return; } const pid = d.pid, p = P(pid); if (b25L(pid)) { toast('This budget is already locked'); return; }
    const lines = b25Lines(pid), tot = b25Tot(lines), src = (S.contracts[pid].items || []).some(it => b25Draft(pid, it).src === 'ra') ? 'ra' : 'pct';
    modal('Lock the budget by BOQ line', `<p>Lock the draft budget of <b>${e(p.short)}</b> as version <b>R0</b>: <b>${inr(tot)}</b> over ${Object.keys(lines).length} BOQ lines.</p><p class="sm muted">After this, the budget changes only through a revision prepared by ${e(b25Cfg().prep)} and approved by ${e(b25Cfg().appr)}.</p>`, () => {
      S.lineBud[pid] = { v: 0, at: tsNow(), by: whoNow(), src, lines, hist: [{ v: 0, tot, at: tsNow(), by: whoNow(), apBy: '', why: 'Budget locked from ' + (src === 'ra' ? 'the quotation\'s rate analysis' : 'the line values') }] };
      log(`Budget by BOQ line locked R0: ${inr(tot)}`, pid, 'Cost'); toast('Budget locked as R0'); }, 'Lock budget'); },
  b25Rev: d => { if (!b25Prep()) { toast(`Only ${b25Cfg().prep} or the MD can prepare a budget revision`); return; } const pid = d.pid, L = b25L(pid), p = P(pid); if (!L) return; if (L.pend) { toast('A revision is already waiting for approval'); return; }
    const cfg = b25Cfg(), items = S.contracts[pid].items || [];
    const rows = items.map((it, i) => { const lk = L.lines[it.no], dr = b25Draft(pid, it); return `<tr><td>${code(it.no)}</td><td><span class="sm">${e(it.desc)}</span>${lk ? '' : '<div class="sm" style="color:var(--warn)">not in the locked budget</div>'}</td><td class="num sm">${lk ? inr(lk.b) : '—'}</td><td class="num sm muted">${inr(dr.b)}</td><td class="num"><input type="number" min="0" step="1" name="b_${i}" value="${Math.round(lk ? lk.b : dr.b)}" aria-label="New budget for BOQ ${e(it.no)}" style="width:130px"></td></tr>`; }).join('');
    modal(`Budget revision R${L.v + 1} · ${p.short}`, `<p class="sm muted" style="margin-top:0">Change the lines that need it. ${S.role === cfg.appr ? 'You approve revisions, so it applies when you submit.' : `It goes to ${e(cfg.appr)} for approval; the locked R${L.v} stays in force until then.`}</p>
      <div class="b25rt"><table class="tbl"><thead><tr><th>BOQ</th><th>Item</th><th class="num">Locked R${L.v}</th><th class="num">Draft</th><th class="num">New budget (₹)</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${fields([{ k: 'why', l: 'Reason for the revision', type: 'textarea', w: 1, req: 1 }])}`, f => {
      const why = String(f.why || '').trim(); if (!why) { toast('Write the reason for the revision'); return false; }
      const nl = {}; items.forEach((it, i) => { const v = +f['b_' + i]; nl[it.no] = v >= 0 && f['b_' + i] !== '' ? Math.round(v) : Math.round((L.lines[it.no] || b25Draft(pid, it)).b); });
      const same = items.every(it => L.lines[it.no] && Math.round(L.lines[it.no].b) === nl[it.no]); if (same) { toast('No line was changed'); return false; }
      const P0 = { lines: nl, why, by: whoNow(), at: tsNow(), tot: Object.values(nl).reduce((s, v) => s + v, 0), to: cfg.appr };
      if (S.role === cfg.appr) { b25Apply(pid, P0, whoNow()); toast(`Budget revised to R${L.v}`); return; }
      L.pend = P0; const old = b25Tot(L.lines);
      P0.ap = newApproval({ kind: 'budrev', ref: pid, pid, t: `Budget revision R${L.v + 1} — ${p.short}: ${inr(old)} → ${inr(P0.tot)}`, amt: P0.tot, role: cfg.appr, rule: `Budget per BOQ line: revisions are prepared by ${cfg.prep} and approved by ${cfg.appr}`, why });
      log(`Budget revision R${L.v + 1} sent to ${cfg.appr}: ${inr(old)} → ${inr(P0.tot)} — ${why}`, pid, 'Cost'); toast(`Revision sent to ${cfg.appr}`); }, 'Submit revision'); },
});
DECIDE_HOOKS.push((a, ok) => {
  if (a.kind !== 'budrev') return; const L = b25L(a.pid); if (!L || !L.pend || L.pend.ap !== a.id) return;
  if (ok) b25Apply(a.pid, L.pend, PEOPLE[S.role] || S.role);
  else { log(`Budget revision R${L.v + 1} returned by ${PEOPLE[S.role] || S.role}`, a.pid, 'Cost'); delete L.pend; }
});
(() => { const g = typeof U17_APK !== 'undefined' && U17_APK.find(x => x[0] === 'chg'); if (g && !g[2].includes('budrev')) g[2].push('budrev'); })();

/* ---------- Cost control: tabs By cost head · By BOQ line ---------- */
const b25Pid = () => S.pf === 'ALL' || !S.budget[S.pf] ? firstP(p => S.budget[p.id]) : S.pf;
V.cost = (o => (...args) => {
  const s = o(...args); if (typeof s !== 'string') return s;
  try {
    const pid = b25Pid(); if (!pid || !S.contracts[pid]) return s;
    const tab = S.costTab === 'line' ? 'line' : 'head';
    const R = u15Dom(s), ph = u15Kid(R, x => x.classList && x.classList.contains('ph')); if (!ph) return s;
    ph.after(u15Dom(tabsHtml(tab, [['head', 'By cost head'], ['line', 'By BOQ line']], 'costTab')));
    if (tab === 'line') { let n = ph.nextElementSibling && ph.nextElementSibling.nextElementSibling; while (n) { const x = n.nextElementSibling; n.remove(); n = x; } R.appendChild(u15Dom(b25Tab(pid))); }
    return u15Html(R);
  } catch (x) { console.error('bud25 cost', x); return s; }
})(V.cost);

/* ---------- alert: lines forecast over budget ---------- */
ALERT_HOOKS.push(add => {
  if (!canSee('cost')) return;
  projs().filter(p => p.stage >= 4 && p.stage <= 9 && S.contracts[p.id]).forEach(p => { const K = b25Calc(p.id); if (!K || !K.over.length) return;
    const t = K.over.slice().sort((x, y) => y.ovP - x.ovP).slice(0, 3).map(r => `BOQ ${r.it.no} ${r.it.desc.slice(0, 40)} (+${r.ovP.toFixed(0)}%)`).join(', ') + (K.over.length > 3 ? ` and ${K.over.length - 3} more` : '');
    add('medium', p.id, `${K.over.length} BOQ line${K.over.length > 1 ? 's' : ''} forecast over budget — ${t}`, `Forecast final cost more than ${K.cfg.over}% above the line budget: find the cause and recover, or prepare a budget revision`, 'PM – Commercial', 'D-04');
  });
});

/* ---------- Setup › Approval rules: planning and budget rules ---------- */
function b25SetCard() {
  const c = b25Cfg(), md = S.role === 'MD', dis = md ? '' : ' disabled', R = ['Project Planning Head', 'PM – Commercial', 'PM – Civil', 'MD'];
  const sel = (id, k, v) => `<select id="${id}" data-b25="${k}"${dis}>${R.map(r => `<option ${v === r ? 'selected' : ''}>${r}</option>`).join('')}</select>`;
  return card('Planning and budget rules', `<p class="sm" style="margin:0 0 10px">Used on the schedule (status of each activity) and in Cost control › By BOQ line.${md ? '' : ' Only the MD can change these.'}</p><div class="form">
    <div class="f"><label for="b25-risk">"At risk" when the forecast is late by more than (days)</label><input id="b25-risk" type="number" min="0" step="1" value="${p25Risk()}" data-b25="riskDays"${dis}><span class="hint">Forecast at the current pace against the baseline finish.</span></div>
    <div class="f"><label for="b25-over">Budget overrun alert above (%)</label><input id="b25-over" type="number" min="0" step="0.5" value="${c.over}" data-b25="budOver"${dis}><span class="hint">A BOQ line whose forecast final cost is this much above its budget.</span></div>
    <div class="f"><label for="b25-pct">Budget of a line without a rate analysis (% of its value)</label><input id="b25-pct" type="number" min="1" max="100" step="0.5" value="${c.pct}" data-b25="budPct"${dis}><span class="hint">Direct projects. Projects from a quotation use its rate analysis, or 100 − the approved margin.</span></div>
    <div class="f"><label for="b25-prep">Budget revision prepared by</label>${sel('b25-prep', 'budPrep', c.prep)}<span class="hint">The MD can always prepare one.</span></div>
    <div class="f"><label for="b25-appr">Budget revision approved by</label>${sel('b25-appr', 'budAppr', c.appr)}</div></div>`);
}
document.addEventListener('change', ev => { const t = ev.target; if (!t || !t.dataset || !t.dataset.b25) return; if (S.role !== 'MD') { toast('Only the MD can change these rules'); return; }
  const k = t.dataset.b25; S.doa[k] = /^bud(Prep|Appr)$/.test(k) ? t.value : Math.max(0, +t.value || 0); log(`Planning and budget rule changed: ${k} = ${S.doa[k]}`, null, 'Settings'); save(); toast('Rule saved'); rerender(); });
cfgBody = (orig => function (k) { const b = orig.apply(this, arguments); if (k === 'rules' && b && typeof b.html === 'string') { try { b.html += b25SetCard(); } catch (x) { console.error('bud25 setup', x); } } return b; })(cfgBody);
CFG_KW.push(['rules', '', 'Planning and budget rules', 'at risk, forecast, schedule slip, budget overrun, BOQ line budget, budget revision']);
/* an approval of a budget revision opens Cost control › By BOQ line for that project */
apHref = (o => function (a) { if (a && a.kind === 'budrev') { S.costTab = 'line'; return '#cost'; } return o.apply(this, arguments); })(apHref);
