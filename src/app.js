/* ================= state ================= */
let S;
const KEY = 'siteledger-demo-v9';
function load() { try { const r = localStorage.getItem(KEY); if (r) { const o = JSON.parse(r); if (o && o.v === 9) return o; } } catch (e) {} return seed(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
S = entBind(load());

const e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const P = id => S.projects.find(p => p.id === id);
const pname = id => { const p = P(id); return p ? p.short : '—'; };
const entOk = p => p ? p.ent === S.ent && scopeOk(p) : S.ent === 'EPC';
const firstP = (f = () => true) => (S.projects.filter(entOk).find(f) || {}).id;
/* the SOP code printed on reports, per account (usability review: the Vardan DPR carried Matri's MIPL/OPS/SOP-04); set in Settings */
const DOC_CODE_DEF = { EPC: 'MIPL/OPS/SOP-04', INH: '' };
const docCodeOf = ent => { const c = S.docCodes && S.docCodes[ent]; return c != null ? String(c).trim() : DOC_CODE_DEF[ent] || ''; };
const ACCT = { EPC: { n: 'Matri Globe Turnkey', s: 'EPC contracting', m: 'MG', c: '#E9A23B' }, INH: { n: 'Vardan Buildcon', s: 'In-house developments', m: 'VB', c: '#10B981' } };
const projs = () => S.projects.filter(entOk);
const byP = arr => arr.filter(x => entOk(x.pid ? P(x.pid) : null));
const inPf = arr => S.pf === 'ALL' ? byP(arr) : arr.filter(x => x.pid === S.pf);
const ENT = { EPC: 'Matri Globe Turnkey (EPC)', INH: 'Vardan Buildcon (In-house)' };
const pill = (t, tone = '') => `<span class="pill ${tone}">${e(t)}</span>`;
const code = c => `<span class="code">${e(c)}</span>`;
const docLink = c => `<a href="#" class="code" data-act="doc" data-code="${c}" style="color:var(--accent);text-decoration:none">${c}</a>`;
const kpi = (l, v, s = '', tone = '') => `<div class="kpi ${tone}"><span class="l">${e(l)}</span><span class="v">${v}</span>${s ? `<span class="s">${s}</span>` : ''}</div>`;
const card = (title, body, right = '', flush = false) => `<section class="card"><header><h3>${title}</h3><div class="row">${right}</div></header><div class="bd ${flush ? 'flush' : ''}">${body}</div></section>`;
function table(cols, rows, opt = {}) {
  if (!rows.length) return `<div class="empty">${opt.empty || (S.pf && S.pf !== 'ALL' && P(S.pf) ? `Nothing recorded for ${e(P(S.pf).short)} yet. Choose “All projects” at the top to see every project.` : 'Nothing recorded yet.')}</div>`;
  return `<div class="tbl"><table><thead><tr>${cols.map(c => `<th class="${c.num ? 'num' : ''}">${c.t}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr ${opt.click ? `class="click" ${opt.click(r)}` : ''}>${cols.map(c => `<td class="${c.num ? 'num' : ''}">${c.f ? c.f(r) : e(r[c.k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const bar = (v, mark) => `<div class="bar"><i style="width:${Math.min(100, Math.max(0, v))}%"></i>${mark != null ? `<b style="left:${Math.min(100, mark)}%"></b>` : ''}</div>`;
const rag = p => pStatus(p).overall;
const ragTxt = { G: 'On track', A: 'At risk', R: 'Delayed' };
const ragTone = { G: 'good', A: 'warn', R: 'bad' };
function pfSelect(all = true) {
  return `<select data-bind="pf" aria-label="Project">${all ? `<option value="ALL" ${S.pf === 'ALL' ? 'selected' : ''}>All projects</option>` : ''}${projs().filter(p => p.stage >= 4 || !all).map(p => `<option value="${p.id}" ${S.pf === p.id ? 'selected' : ''}>${e(p.code + ' · ' + p.short)}</option>`).join('')}</select>`;
}
let head = (h, p, acts = '') => `<div class="ph"><div>${pgBackBtn()}<div class="eyebrow">${e(window.SECNAME || '')}</div><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div><div class="acts">${acts}</div></div>`;
const rule = (txt) => `<div class="rule">${txt}</div>`;

/* ================= calculations ================= */
function boqCalc() {
  const b = S.boq; const direct = b.items.reduce((s, r) => s + r[3] * (r[4] + r[5] + r[6]), 0);
  const oh = direct * b.overheadPct / 100, cost = direct + oh, price = cost * (1 + b.markupPct / 100);
  return { direct, oh, cost, price, gross: (price - direct) / price * 100, net: (price - cost) / price * 100 };
}
function cbCalc(b) {
  const g = b.measured ?? b.billed; const ret = g * S.doa.retention / 100, adv = b.advRec ? g * S.doa.advRecovery / 100 : 0, tds = g * S.doa.tds / 100;
  return { g, ret, adv, tds, net: g - ret - adv - tds, cut: b.measured != null ? b.billed - b.measured : 0 };
}
function sCurve(p, t) { const x = Math.max(0, Math.min(1, t)); const a = 2.2; return Math.pow(x, a) / (Math.pow(x, a) + Math.pow(1 - x, a)); }
function planPct(p, date) {
  const T = diff(p.start, p.end), t = diff(p.start, date) / T, t0 = diff(p.start, TODAY) / T; if (t <= 0) return 0; if (t >= 1) return 100;
  const s = sCurve(p, t), s0 = sCurve(p, t0);
  if (t <= t0) return s0 ? s * p.plan / s0 : 0; return p.plan + (100 - p.plan) * (s - s0) / (1 - s0 || 1);
}
const actPct = (p, date) => date > TODAY ? null : (p.plan ? planPct(p, date) * p.act / p.plan : 0);
function ageBand(b) { const bal = b.certAmt - b.recAmt; if (bal <= 0) return null; const d = diff(b.due, TODAY); return { bal, d, band: d <= 0 ? 'Not due' : d <= 30 ? '0–30' : d <= 60 ? '31–60' : d <= 90 ? '61–90' : '>90' }; }
const openNcrAge = n => diff(n.date, n.closed || TODAY);

/* ================= escalation engine (rules from the SOPs) ================= */
function alerts() {
  const A = []; const add = (sev, pid, m, r, to, doc) => { if (entOk(pid ? P(pid) : null)) A.push({ sev, pid, m, r, to, doc }); };
  S.ncrs.filter(n => !n.closed && openNcrAge(n) > 7).forEach(n => add('high', n.pid, `${n.id} open ${openNcrAge(n)} days – ${n.d}`, 'NCR open beyond 7 days → MD', 'MD', 'D-28'));
  S.rfis.filter(r => r.status === 'Open').forEach(r => { const w = workDaysBetween(r.date, TODAY); if (w > 5) add('high', r.pid, `${r.id} unanswered for ${w} working days – ${r.q}`, 'RFI open more than 5 working days → MD speaks to the consultant', 'MD', 'D-16'); else if (r.due < TODAY) add('medium', r.pid, `${r.id} reply overdue (due ${fds(r.due)})`, 'Reply due in 2 working days', 'PMC', 'D-16'); });
  S.projects.filter(p => p.stage === 7 && p.stage < 9).forEach(p => {
    let miss = 0, d = addDays(TODAY, -1); const missed = [];
    for (let i = 0; i < 6; i++) { if (p.start && d < p.start) break; if (dow(d) !== 0) { if (!S.dprs.some(x => x.pid === p.id && x.date === d)) { miss++; missed.push(fds(d)); } else break; } d = addDays(d, -1); }
    if (miss >= 3) add('critical', p.id, `No DPR for ${miss} consecutive working days (${missed.reverse().join(', ')})`, 'Three consecutive days of no report triggers an automatic flag to the Project Manager', 'PM – Civil', 'D-08');
    else if (miss) add('medium', p.id, `DPR missing for ${missed.join(', ')}`, 'DPR missing → PMC flags at 10 am next day', 'PMC', 'D-08');
  });
  Object.entries(S.acts).forEach(([pid, acts]) => acts.filter(a => a.crit && !a.ms && a.pc < 100 && diff(a.bf, a.af) > 3).forEach(a => add(diff(a.bf, a.af) > 20 ? 'high' : 'medium', pid, `${a.id} ${a.n}: forecast finish ${fds(a.af)} vs baseline ${fds(a.bf)} (+${diff(a.bf, a.af)} d)`, 'Critical-path activity late more than 3 days → recovery plan to MD within 1 working day', 'MD', 'D-05')));
  S.tests.filter(t => t.r28 != null && t.req && t.r28 < t.req).forEach(t => add('critical', t.pid, `${t.id}: 28-day strength ${t.r28} N/mm² < ${t.req} required at ${t.loc}`, 'Failed 28-day result → MD informed same day; structural test failure escalates to Project Planning Head and structural consultant', 'MD', 'D-27'));
  S.clientBills.forEach(b => { const a = ageBand(b); if (a && a.band === '>90') add('critical', b.pid, `${b.id} ${inr(a.bal)} outstanding ${a.d} days past due`, 'Any amount over 90 days → MD decision on legal notice or other recovery step', 'MD', 'D-35'); else if (a && a.d > 30) add('high', b.pid, `${b.id} ${inr(a.bal)} overdue ${a.d} days`, 'Overdue beyond 30 days → MD contacts client management', 'MD', 'D-34'); });
  S.indents.filter(i => i.status === 'Escalated').forEach(i => add('high', i.pid, `${i.id}: ${i.qty} ${i.unit} ${i.item} — ${i.esc}`, 'Indent quantity exceeding BOQ balance by more than 10% escalates to the Project Planning Head', 'Project Planning Head', 'D-19'));
  procAlerts(add); planAlerts(add); ALERT_HOOKS.forEach(h => { try { h(add); } catch (x) { /* hook error ignored */ } });
  S.recon.forEach(r => { const v = (r.act - r.theo) / r.theo * 100; if (v > r.allow) add('medium', r.pid, `${r.item}: consumption ${v.toFixed(1)}% over theoretical (allowed ${r.allow}%)`, 'Excess beyond allowed wastage for 2 months → MD informed', 'PM – Civil', 'D-24'); });
  Object.entries(S.safety).forEach(([pid, s]) => s.inspNotOk.filter(x => x.days >= 3).forEach(x => add('high', pid, `Safety item "Not OK" ${x.days} days running: ${x.item}`, 'Same Not OK item 3 days running → PM – Civil', 'PM – Civil', 'S-04')));
  S.incidents.filter(i => !i.closed).forEach(i => add('high', i.pid, `${i.id} ${i.type} open – ${i.d}`, 'Investigation within 48 h; corrective action communicated site-wide', 'Safety Officer', 'S-07'));
  S.contractorBills.filter(b => b.hold).forEach(b => add('medium', b.pid, `${b.id} on hold: ${b.hold}`, 'Non-compliance triggers a hold on contractor payment until resolved', 'PM – Civil', 'S-10'));
  const bc = boqCalc(); if (bc.net < S.doa.minMargin && !S.boq.approved) add('high', null, `${S.boq.estNo} (${S.boq.ref}) net margin ${bc.net.toFixed(1)}% below ${S.doa.minMargin}% policy`, 'Margin below minimum threshold requires MD approval before the proposal is sent', 'MD', 'D-02');
  S.projects.filter(p => p.stage === 8).forEach(p => { const open = S.snags.filter(s => s.pid === p.id && !s.closed).length; if (open && diff(TODAY, p.end) < 21) add('high', p.id, `${open} snags open, ${diff(TODAY, p.end)} days to contract handover`, 'Snags blocking handover date → PM – Civil adds resources; MD informed', 'MD', 'D-45'); });
  S.enquiries.filter(q => (q.stg == null ? 0 : q.stg) < 7 && !q.lost && q.target < TODAY).forEach(q => add('medium', null, `${q.id} ${q.client}: quote past target date ${fds(q.target)}`, 'Quote not sent by target date → PM – Commercial informs MD the same day with a new date', 'MD', 'D-01'));
  S.dlp.filter(d => !d.closed).forEach(d => add('medium', d.pid, `${d.id} DLP defect open: ${d.d}`, 'Unresolved defect near DLP expiry escalates to Project Planning Head', 'Project Planning Head', 'D-46'));
  const o = { critical: 0, high: 1, medium: 2 }; return A.sort((a, b) => o[a.sev] - o[b.sev]);
}
function approvalRole(a) { if (a.kind === 'margin') return boqCalc().net < S.doa.minMargin ? 'MD' : 'Project Planning Head'; return a.role; }
/* the amount an approval is for: a contractor bill is approved for its NET payable (after retention, advance, TDS), read from the bill itself so the request and the bill always agree */
function apAmt(a) { if (a && a.kind === 'cbill' && typeof cbCalc === 'function') { const b = (S.contractorBills || []).find(x => x.id === a.ref); if (b) return Math.round(cbCalc(b).net); } return a ? a.amt : 0; }
const pendingFor = r => S.approvals.filter(a => a.status === 'Pending' && (approvalRole(a) === r) && entOk(a.pid ? P(a.pid) : null));

/* ================= charts ================= */
function gantt(acts) {
  const ds = acts.flatMap(a => [a.bs, a.bf, a.as, a.af].filter(Boolean)); const min = addDays(ds.reduce((a, b) => a < b ? a : b), -10), max = addDays(ds.reduce((a, b) => a > b ? a : b), 14);
  /* phones: each activity name sits above its bars and the chart fits the screen width, so nothing needs sideways scrolling */
  const ph = window.matchMedia && matchMedia(PHONE_MQ).matches;
  const W = ph ? 360 : 1060, L = ph ? 4 : 290, rh = ph ? 42 : 28, top = 30, H = top + acts.length * rh + 10, span = diff(min, max); const x = d => L + diff(min, d) / span * (W - L - (ph ? 34 : 12));
  const yb = ph ? 17 : 5, ya = ph ? 24 : 12; const nameMax = ph ? 44 : 34;
  let s = `<svg class="gantt" viewBox="0 0 ${W} ${H}" ${ph ? `width="100%" preserveAspectRatio="xMinYMin meet"` : `width="${W}" height="${H}"`} role="img" aria-label="Baseline vs forecast schedule">`;
  let m = D(min); m.setUTCDate(1); m.setUTCMonth(m.getUTCMonth() + 1); let labEnd = -99;
  while (iso(m) < max) { const xi = x(iso(m)); const lab = MON[m.getUTCMonth()] + (m.getUTCMonth() === 0 ? " '" + String(m.getUTCFullYear()).slice(2) : ''); s += `<line x1="${xi}" x2="${xi}" y1="${top - 6}" y2="${H}" style="stroke:var(--line2)"/>`; if (!ph || xi + 3 >= labEnd + 6) { s += `<text class="ax" x="${xi + 3}" y="${top - 10}">${lab}</text>`; labEnd = xi + 3 + lab.length * 6.4; } m.setUTCMonth(m.getUTCMonth() + 1); }
  acts.forEach((a, i) => {
    const y = top + i * rh; if (i % 2) s += `<rect x="0" y="${y}" width="${W}" height="${rh}" style="fill:var(--sunk);opacity:.5"/>`; s += `<text class="lbl" x="${ph ? 4 : 8}" y="${y + (ph ? 13 : 17)}"><tspan style="font-family:var(--f-mono);font-size:${ph ? 11 : 10.5}px;fill:var(--muted)">${a.id}</tspan>  ${e(a.n.length > nameMax ? a.n.slice(0, nameMax - 1) + '…' : a.n)}</text>`;
    
    if (a.ms) { const d1 = x(a.bf), d2 = x(a.af), yd = ph ? y + 19 : y + 7; s += `<path d="M${d1} ${yd}l7 7-7 7-7-7z" style="fill:none;stroke:var(--muted);stroke-width:1.5"/><path d="M${d2} ${yd}l7 7-7 7-7-7z" style="fill:${a.af > a.bf ? 'var(--bad)' : 'var(--good)'}"/>`; if (a.af > a.bf) s += `<text class="ax" x="${d2 + 10}" y="${yd + 11}">+${diff(a.bf, a.af)} d</text>`; return; }
    s += `<rect x="${x(a.bs)}" y="${y + yb}" width="${Math.max(2, x(a.bf) - x(a.bs))}" height="5" rx="2" style="fill:var(--muted);opacity:.45"/>`;
    const st = a.as || a.bs; const w = Math.max(3, x(a.af) - x(st)); const late = a.af > a.bf && diff(a.bf, a.af) > 3;
    s += `<rect x="${x(st)}" y="${y + ya}" width="${w}" height="11" rx="2" style="fill:var(--accent-soft);stroke:${a.crit && late ? 'var(--bad)' : 'var(--accent)'};stroke-width:1"/>`;
    if (a.pc) s += `<rect x="${x(st)}" y="${y + ya}" width="${w * a.pc / 100}" height="11" rx="2" style="fill:var(--accent)"/>`;
    s += `<text class="ax" x="${x(st) + w + 5}" y="${y + ya + 9}">${a.pc}%</text>`;
  });
  const tx = x(TODAY); s += `<line x1="${tx}" x2="${tx}" y1="${top - 6}" y2="${H}" style="stroke:var(--hivis);stroke-width:2"/><text class="ax" x="${tx + 4}" y="${H - 4}" style="fill:var(--warn)">Today</text></svg>`;
  return `<div class="tbl">${s}</div><div class="legend" style="padding:10px 16px"><span><i style="background:var(--muted);opacity:.5"></i>Baseline (D-05)</span><span><i style="background:var(--accent)"></i>Actual / forecast, filled to % complete</span><span><i style="background:var(--bad)"></i>Critical activity late > 3 days</span><span><i style="background:var(--hivis)"></i>Today</span></div>`;
}
function scurve(p, w = 640, h = 230) {
  const L = 40, B = 26, T = 12, R = 14; const T0 = p.start, T1 = p.fend > p.end ? p.fend : p.end, span = diff(T0, T1);
  const x = d => L + diff(T0, d) / span * (w - L - R), y = v => T + (100 - v) / 100 * (h - T - B);
  const pts = (f, lim) => { const a = []; for (let i = 0; i <= 60; i++) { const d = addDays(T0, Math.round(span * i / 60)); if (lim && d > lim) break; const v = f(d); if (v != null) a.push(x(d).toFixed(1) + ',' + y(v).toFixed(1)); } if (lim) { const v = f(lim); a.push(x(lim).toFixed(1) + ',' + y(v).toFixed(1)); } return a.join(' '); };
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;display:block" role="img" aria-label="S-curve planned vs actual">`;
  [0, 25, 50, 75, 100].forEach(v => s += `<line x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line2)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" style="font-size:10px;fill:var(--muted)">${v}%</text>`);
  let m = D(T0); m.setUTCDate(1); let k = 0; const step = span > 500 ? 3 : 2;
  while (iso(m) <= T1) { if (iso(m) >= T0 && k % step === 0) s += `<text x="${x(iso(m))}" y="${h - 8}" text-anchor="middle" style="font-size:10px;fill:var(--muted)">${MON[m.getUTCMonth()]} ${String(m.getUTCFullYear()).slice(2)}</text>`; k++; m.setUTCMonth(m.getUTCMonth() + 1); }
  s += `<polygon points="${x(T0)},${y(0)} ${pts(d => actPct(p, d), TODAY)} ${x(TODAY)},${y(0)}" style="fill:var(--accent);opacity:.12"/>`;
  s += `<polyline points="${pts(d => planPct(p, d))}" style="fill:none;stroke:var(--muted);stroke-width:1.6;stroke-dasharray:5 4"/>`;
  s += `<polyline points="${pts(d => actPct(p, d), TODAY)}" style="fill:none;stroke:var(--accent);stroke-width:2.4"/>`;
  s += `<line x1="${x(TODAY)}" x2="${x(TODAY)}" y1="${T}" y2="${h - B}" style="stroke:var(--hivis);stroke-width:1.5"/><circle cx="${x(TODAY)}" cy="${y(p.act)}" r="4.5" style="fill:var(--accent);stroke:var(--surface);stroke-width:2"/>`;
  s += `<text x="${x(TODAY) + 7}" y="${y(p.act) + 14}" style="font-size:11px;font-weight:600;fill:var(--accent)">Actual ${p.act}%</text><text x="${x(TODAY) + 7}" y="${y(p.plan) - 6}" style="font-size:11px;fill:var(--muted)">Plan ${p.plan}%</text></svg>`;
  return s + `<div class="legend" style="margin-top:6px"><span><i style="background:var(--muted)"></i>Planned (baseline)</span><span><i style="background:var(--accent)"></i>Actual</span></div>`;
}
function hbars(rows) { // [label, value, max, tone, valueLabel]
  return `<div class="stack">${rows.map(([l, v, mx, tone, vl]) => `<div><div class="spread sm"><span>${e(l)}</span><span class="num" style="font-weight:600">${vl}</span></div><div class="bar" style="height:8px;margin-top:3px"><i style="width:${Math.min(100, v / mx * 100)}%;background:var(--${tone || 'accent'})"></i></div></div>`).join('')}</div>`;
}

/* ================= views ================= */
const V = {};
V.dashboard = () => {
  const ps = projs(); const act = ps.filter(p => p.stage >= 5 && p.stage < 9); const al = alerts();
  const tv = ps.reduce((s, p) => s + p.value + p.vars, 0); const rec = byP(S.clientBills).reduce((s, b) => s + Math.max(0, b.certAmt - b.recAmt), 0);
  const od = byP(S.clientBills).reduce((s, b) => { const a = ageBand(b); return s + (a && a.d > 0 ? a.bal : 0); }, 0);
  const myq = pendingFor(S.role).length; const ncrOpen = byP(S.ncrs).filter(n => !n.closed).length;
  const lastDay = addDays(TODAY, -2); const dprsY = S.dprs.filter(d => d.date === lastDay && entOk(P(d.pid)));
  return head('Portfolio overview', `${ACCT[S.ent].n} · ${act.length} projects in execution · status as of ${fd(TODAY)}, ${nowHM()}`, `<button class="btn pri" data-act="newDpr">+ Daily Progress Report</button><a class="btn" href="#reports">Open reports</a>`) +
    `<div class="kpis">${kpi(S.ent === 'INH' ? 'Development portfolio (budget)' : 'Order book (revised value)', inr(tv), ps.length + ' projects incl. variations')}${isSE() ? kpi('Your projects', ps.length, act.length + ' in execution') : kpi('Receivables', inr(rec), inr(od) + ' past due', od > 0 ? 'warn' : '')}${kpi('Open escalations', al.filter(a => a.sev !== 'medium').length, al.filter(a => a.sev === 'critical').length + ' critical', 'bad')}${kpi('Your approvals', myq, 'as ' + S.role, myq ? 'warn' : 'good')}${kpi('Open NCRs', ncrOpen, 'target closure 7 days')}${kpi('DPRs received ' + fds(lastDay), dprsY.length + ' / ' + act.filter(p => p.id !== 'P4' || true).length, 'due 6:30 pm, to MD by 7 pm')}</div>` +
    `<div class="grid g21">${card('Projects', table([
      { t: 'Project', f: p => `<a href="#project-${p.id.toLowerCase()}" style="color:inherit;font-weight:600;text-decoration:none">${e(p.short)}</a><div class="code">${p.code} · ${p.ent === 'EPC' ? 'EPC' : 'In-house'} · ${e(p.loc)}</div>` },
      { t: 'Lifecycle', f: p => `<div class="minilife" style="width:120px" title="${STAGES[p.stage].t}">${STAGES.map((s, i) => `<i class="${i < p.stage ? 'd' : i === p.stage ? 'c' : ''}"></i>`).join('')}</div><div class="sm muted" style="margin-top:3px">${e(p.ent === 'INH' ? STAGES[p.stage].inh : STAGES[p.stage].t)}</div>` },
      { t: 'Progress (plan ▏)', f: p => p.stage >= 6 ? `<div style="min-width:120px">${bar(p.act, p.plan)}<div class="sm muted" style="margin-top:3px">${p.act}% vs ${p.plan}%</div></div>` : '<span class="muted sm">Pre-construction</span>' },
      { t: 'Handover', f: p => hoTxt(p) },
      { t: 'Status', f: p => statusChips(p) },
    ], ps, { click: p => `data-href="#project-${p.id.toLowerCase()}"` }), `<a class="btn sm" href="#projects">All projects</a>`, true) +
    card('Escalations raised by SOP rules', `<div class="compactal">${al.slice(0, 4).map(alertRow).join('')}</div>`, `<a class="btn sm" href="#alerts">View all ${al.length}</a>`, true)}</div>` +
    `<div class="grid g3">${card('Pending approvals', pendingList(S.approvals.filter(a => a.status === 'Pending' && entOk(a.pid ? P(a.pid) : null)).slice(0, 5)), `<a class="btn sm" href="#approvals">Inbox</a>`, true)}
     ${card('Site today', `<div class="stack">${act.filter(p => S.safety[p.id]).map(p => { const s = S.safety[p.id]; const d = S.dprs.filter(x => x.pid === p.id).slice(-1)[0]; const lab = d ? d.lab.reduce((a, l) => a + l.pres, 0) : 0; return `<div class="spread"><div><b>${e(p.short)}</b><div class="sm muted">${lab} workers on last DPR · ${s.permits} permits active · ${s.safeDays} safe days</div></div>${d ? pill('DPR ' + fds(d.date), d.date >= addDays(TODAY, -2) ? 'good' : 'bad') : ''}</div>`; }).join('')}</div>`, `<a class="btn sm" href="#diary">Site diary</a>`)}
     ${isSE() ? seDprCard() : card('Cash position – EPC billing', (() => { const bills = byP(S.clientBills); const billed = bills.reduce((s, b) => s + b.certAmt, 0), got = bills.reduce((s, b) => s + b.recAmt, 0); const bands = ['Not due', '0–30', '31–60', '61–90', '>90'].map(b => [b, bills.reduce((s, x) => { const a = ageBand(x); return s + (a && a.band === b ? a.bal : 0); }, 0)]); const mx = Math.max(...bands.map(b => b[1]), 1); return `<div class="spread" style="margin-bottom:12px"><div><div class="code">CERTIFIED</div><b>${inr(billed)}</b></div><div><div class="code">COLLECTED</div><b>${inr(got)}</b></div><div><div class="code">COLLECTION</div><b>${pct(got / billed * 100)}</b></div></div>` + hbars(bands.map(([b, v]) => [b === 'Not due' ? 'Not yet due' : b + ' days overdue', v, mx, b === '>90' ? 'bad' : b === '61–90' || b === '31–60' ? 'warn' : 'accent', inr(v)])); })(), `<a class="btn sm" href="#billing">Billing</a>`)}</div>`;
};
const alertRow = a => `<div class="alert"><span class="sev ${a.sev}"></span><div><div class="m">${e(a.m)}</div><div class="r">${a.pid ? e(pname(a.pid)) + ' · ' : ''}${docLink(a.doc)} · ${e(a.r)}</div></div><div>${pill('→ ' + a.to, a.sev === 'critical' ? 'bad' : a.sev === 'high' ? 'warn' : 'info')}</div></div>`;
const pendingList = list => list.length ? list.map(a => `<div class="alert"><span class="sev ${approvalRole(a) === 'MD' ? 'high' : 'medium'}"></span><div><div class="m">${e(a.t)}</div><div class="r">${apAmt(a) ? inr(apAmt(a)) + ' · ' : ''}requested ${fdt(apAt(a))} · target ${fds(apDue(a))}</div>${a.kind === 'dpr' ? apActs(a, 'page') : ''}</div><div class="row" style="gap:4px;flex-wrap:nowrap">${dueChip(apDue(a))}${pill(approvalRole(a))}</div></div>`).join('') : `<div class="empty">Nothing waiting.</div>`;

V.alerts = () => { const al = alerts(); return head('Alerts & escalations', 'Generated automatically from the escalation clauses of each SOP. Each line names the rule and who it goes to (Issue & Escalation Log, D-41).') +
  `<div class="kpis">${kpi('Critical', al.filter(a => a.sev === 'critical').length, 'same-day MD attention', 'bad')}${kpi('High', al.filter(a => a.sev === 'high').length, 'escalated to next level', 'warn')}${kpi('Medium', al.filter(a => a.sev === 'medium').length, 'PMC follow-up')}</div>` + card('All open escalations', al.map(alertRow).join('') || '<div class="empty">No escalations.</div>', '', true); };

V.approvals = () => {
  const tab = S.apTab || 'mine'; const all = S.approvals.filter(a => entOk(a.pid ? P(a.pid) : null));
  const list = tab === 'mine' ? all.filter(a => a.status === 'Pending' && approvalRole(a) === S.role) : tab === 'all' ? all.filter(a => a.status === 'Pending') : all.filter(a => a.status !== 'Pending');
  return head('Approvals inbox', `Every gate in the SOPs routes here to the approver named in the Delegation of Authority. You are signed in as <b>${e(S.role)}</b> — switch role at the top to see each approver's queue.`) +
    `<div class="tabs"><button class="${tab === 'mine' ? 'on' : ''}" data-act="apTab" data-v="mine">My queue (${pendingFor(S.role).length})</button><button class="${tab === 'all' ? 'on' : ''}" data-act="apTab" data-v="all">All pending (${all.filter(a => a.status === 'Pending').length})</button><button class="${tab === 'done' ? 'on' : ''}" data-act="apTab" data-v="done">Decided</button></div>` +
    card(tab === 'mine' ? 'Waiting for ' + e(S.role) : tab === 'all' ? 'All pending approvals' : 'Decided', table([
      { t: 'Ref', f: a => `<span class="code">${a.id}</span><div class="sm">${e(a.ref)}</div>` },
      { t: 'Request', f: a => `<b>${e(a.t)}</b><div class="sm muted">${a.pid ? e(pname(a.pid)) + ' · ' : ''}from ${e(a.from)}</div>${a.kind === 'margin' ? `<div class="sm" style="margin-top:4px">Net margin now <b>${boqCalc().net.toFixed(1)}%</b> vs policy ${S.doa.minMargin}%</div>` : ''}${apActs(a, 'page')}` },
      { t: 'Value', num: 1, f: a => apAmt(a) ? inr(apAmt(a)) : '—' },
      { t: 'Requested on', f: a => `<span class="code">${fdt(apAt(a))}</span>` },
      { t: 'Target approval date', f: a => `<b>${fd(apDue(a))}</b><div>${a.status === 'Pending' ? dueChip(apDue(a)) : a.decAt && a.decAt.slice(0, 10) > apDue(a) ? pill('Decided late', 'warn') : pill('Within target', 'good')}</div>` },
      { t: 'Rule applied', f: a => `<span class="sm">${e(a.rule)}</span>` },
      { t: 'Approver', f: a => pill(approvalRole(a), approvalRole(a) === 'MD' ? 'warn' : 'info') },
      { t: '', f: a => a.status === 'Pending' ? (approvalRole(a) === S.role ? `<div class="row" style="flex-wrap:nowrap"><button class="btn sm good" data-act="approve" data-id="${a.id}">Approve</button><button class="btn sm bad" data-act="reject" data-id="${a.id}">Return</button></div>` : `<span class="sm muted">Switch role to ${e(approvalRole(a))}</span>`) : pill(a.status + (a.by ? ' · ' + a.by : ''), a.status === 'Approved' ? 'good' : 'bad') + (a.decAt ? `<div class="code" style="margin-top:3px">${fdt(a.decAt)}</div>` : '') },
    ], list, { empty: tab === 'mine' ? 'Nothing waiting for ' + e(S.role) + '. Try switching role to MD or PM – Civil.' : 'Nothing here.' }), '', true) +
    card('Audit trail', table([{ t: 'When', k: 't' }, { t: 'Who', k: 'who' }, { t: 'Action', k: 'what' }], S.audit.filter(uxAudOk).slice(0, 12)), '', true);
};

V.projects = () => head('Projects', 'Every project from enquiry to handover. Click a project for its lifecycle, baseline schedule and S-curve.', (S.ent === 'EPC' && canSee('precon') ? `<button class="btn" data-act="newEnq">+ New enquiry</button>` : '')) +
  `<div class="grid g3">${projs().map(p => { const r = rag(p); return `<a class="card" href="#project-${p.id.toLowerCase()}" style="text-decoration:none;color:inherit;display:block"><div class="bd stack"><div class="spread"><span class="code">${p.code} · ${p.ent === 'EPC' ? 'Matri Globe EPC' : 'Vardan In-house'}</span>${pill(p.stage === 9 ? 'DLP' : ragTxt[r], p.stage === 9 ? 'info' : ragTone[r])}</div><div><div style="font:700 17px var(--f-display)">${e(p.name)}</div><div class="sm muted">${e(p.client)} · ${e(p.loc)}</div></div><div class="minilife">${STAGES.map((s, i) => `<i class="${i < p.stage ? 'd' : i === p.stage ? 'c' : ''}"></i>`).join('')}</div><div class="sm"><b>${e(p.ent === 'INH' ? STAGES[p.stage].inh : STAGES[p.stage].t)}</b> · stage ${p.stage + 1} of 10</div><div class="spread sm"><span>Value <b>${inr(p.value + p.vars)}</b></span><span>Progress <b>${p.act}%</b> / ${p.plan}%</span><span>Handover ${hoParts(p).main}</span></div><div class="sm muted">${hoParts(p).sub}</div></div></a>`; }).join('')}</div>` +
  (S.ent === 'EPC' && canSee('precon') ? card('Enquiry & quotation pipeline (D-01)', enqTable(), `<a class="btn sm" href="#precon">Pre-construction</a>`, true) : '');

V.project = id => {
  const p = P(id.toUpperCase()); if (!p) return '<div class="empty">Project not found.</div>';
  const sel = S.stageSel && S.stageSel[p.id] != null ? S.stageSel[p.id] : p.stage; const st = STAGES[sel];
  const wfs = SOP.workflows.filter(w => w.ent === p.ent && (p.ent === 'EPC' ? st.epcWf : st.inhWf).includes(w.n));
  const g = (S.gates[p.id] || [])[sel]; const r = rag(p); const acts = S.acts[p.id];
  const H = head(e(p.name), `${p.code} · ${ENT[p.ent]} · ${e(p.client)} · ${e(p.scope)}`, `<a class="btn" href="#reports" data-act="repFor" data-pid="${p.id}">Reports</a><button class="btn pri" data-act="newDpr" data-pid="${p.id}">+ DPR</button>`);
    const KP = `<div class="kpis">${kpi('Contract / budget value', inr(p.value), p.vars ? '+' + inr(p.vars) + ' approved variations' : 'no variations')}${kpi('Physical progress', p.act + '%', 'plan ' + p.plan + '%' + (p.planBy === 'line' ? ' (straight line, no schedule yet)' : '') + ' · SPI ' + (p.plan ? (p.act / p.plan).toFixed(2) : '—'), ragTone[r])}${kpi('Handover', fds(p.fend), p.fend > p.end ? 'baseline ' + fds(p.end) + ' (+' + diff(p.end, p.fend) + ' d)' : 'on baseline', p.fend > p.end ? 'warn' : 'good')}${kpi('Margin at costing', p.margin != null ? p.margin + '%' : 'Own project', p.margin != null && p.margin < S.doa.minMargin ? 'below ' + S.doa.minMargin + '% – MD approved' : p.ent === 'INH' ? 'capital at risk' : 'within policy', p.margin != null && p.margin < S.doa.minMargin ? 'warn' : '')}${kpi('Team', e(p.pm), 'PM · SE ' + e(p.se))}</div>`;
    const SS = statusStrip(p); const LC = card('Project lifecycle — estimation to handover', `<div class="life">${STAGES.map((s, i) => `<div class="st ${i < p.stage ? 'done' : i === p.stage ? 'cur' : ''} ${i === sel ? 'sel' : ''}" data-act="stage" data-pid="${p.id}" data-i="${i}" role="button" tabindex="0"><div class="n">${String(i + 1).padStart(2, '0')} ${i < p.stage ? '✓' : i === p.stage ? '● now' : ''}</div><div class="t">${e(p.ent === 'INH' ? s.inh : s.t)}</div></div>`).join('')}</div>
      <div class="grid g21" style="margin-top:16px"><div class="stack">${wfs.map(w => `<div><div class="spread"><b style="font-family:var(--f-display);font-size:15px">${e(w.title)}</b><span class="code">${p.ent === 'EPC' ? 'Part B' : 'Part A'} · WF ${w.n}</span></div><p class="sm muted" style="margin:4px 0 8px">${e(w.purpose)}</p><div class="flow">${w.flow.map(f => `<span>${e(f)}</span>`).join('')}</div><div class="row sm" style="margin-top:8px">${w.sops.map(s => `<button class="btn sm" data-act="sop" data-ent="${w.ent}" data-n="${w.n}" data-s="${e(s.name)}">${e(s.name)}</button>`).join('')}</div></div>`).join('<hr style="border:0;border-top:1px solid var(--line2);margin:4px 0">')}</div>
      <div class="stack"><div class="rule"><b>Stage gate</b><br>${e(p.ent === 'INH' ? st.inhGate : st.gate)}<div style="margin-top:8px">${sel < p.stage ? pill('Passed ' + (g ? fd(g.date) + ' · ' + g.by : ''), 'good') : sel === p.stage ? pill('In progress', 'info') : pill('Not started')}</div></div>
      <div><div class="code" style="margin-bottom:6px">DOCUMENTS IN THIS STAGE</div><div class="stack" style="gap:4px">${st.docs.map(c => { const d = SOP.docs.find(x => x.code === c); return `<div class="spread sm">${docLink(c)} <span style="flex:1;margin-left:8px">${e(d ? d.name : c)}</span><span class="muted">${e(d ? d.owner.replace('Project Manager', 'PM') : '')}</span></div>`; }).join('')}</div></div>
      ${sel === p.stage && p.stage < 9 ? `<button class="btn pri" data-act="advance" data-pid="${p.id}">Pass gate → ${e(p.ent === 'INH' ? STAGES[sel + 1].inh : STAGES[sel + 1].t)}</button>` : ''}</div></div>`);
    const SC = (acts ? `<div class="grid g21">${card('Baseline vs forecast schedule (D-05)', gantt(acts), pill('Baseline R0 · locked'), true)}${card('S-curve – planned vs actual', scurve(p, 420, 240) + `<div class="stack sm" style="margin-top:12px">${['Masonry', 'MEP'].length ? '' : ''}<div class="spread"><span class="muted">Critical activities late</span><b>${acts.filter(a => a.crit && a.pc < 100 && diff(a.bf, a.af) > 3).length}</b></div><div class="spread"><span class="muted">Open NCRs</span><b>${S.ncrs.filter(n => n.pid === p.id && !n.closed).length}</b></div><div class="spread"><span class="muted">Open RFIs</span><b>${S.rfis.filter(n => n.pid === p.id && n.status === 'Open').length}</b></div><div class="spread"><span class="muted">CRs pending</span><b>${S.crs.filter(n => n.pid === p.id && !/Approved|Closed|Returned/.test(n.status)).length}</b></div></div>`)}</div>` : '');
    const ESC = card('Escalations on this project', alerts().filter(a => a.pid === p.id).map(alertRow).join('') || '<div class="empty">No open escalations.</div>', '', true);
    return projPage(p, { H, KP, SS, LC, SC, ESC });
};

const enqTable = () => table([
  { t: 'Enq. no.', f: q => `<span class="code">${q.id}</span><div class="sm muted">${fds(q.date)} · ${e(q.source)}</div>` },
  { t: 'Client / work', f: q => `<b>${e(q.client)}</b><div class="sm muted">${e(q.work)} · ${e(q.loc)}</div>` },
  { t: 'Indicative', num: 1, f: q => inr(q.value) },
  { t: 'Target quote', f: q => `<span style="${['Open', 'Survey', 'Costing'].includes(q.status) && q.target < TODAY ? 'color:var(--bad);font-weight:600' : ''}">${fds(q.target)}</span>` },
  { t: 'Quote', f: q => q.quote ? `${e(q.quote)}<div class="sm">${inr(q.quoteVal)}</div>` : '—' },
  { t: 'Status', f: q => pill(q.status, q.status === 'Won' ? 'good' : q.status === 'Lost' ? 'bad' : q.status === 'Quoted' ? 'info' : '') + (q.reason ? `<div class="sm muted">${e(q.reason)}</div>` : q.wo ? `<div class="sm muted">WO ${e(q.wo)}</div>` : '') },
], S.enquiries);

V.precon = () => {
  if (S.ent === 'INH') return preconINH();
  const b = boqCalc(); const ok = b.net >= S.doa.minMargin; const q = S.enquiries;
  const won = q.filter(x => x.status === 'Won'), lost = q.filter(x => x.status === 'Lost'), quoted = q.filter(x => x.quote);
  return head('Pre-construction', 'Enquiry → site survey → estimate & BOQ → costing & margin approval → proposal (EPC Workflows 1–4, documents D-01, D-02).', `<button class="btn pri" data-act="newEnq">+ New enquiry</button>`) +
    `<div class="kpis">${kpi('Enquiries this year', q.filter(x => String(x.id).startsWith('ENQ/' + fyOf(TODAY) + '/')).length, 'ENQ/' + fyOf(TODAY) + ' series')}${kpi('Quoted value', inr(quoted.reduce((s, x) => s + x.quoteVal, 0)), quoted.length + ' quotes')}${kpi('Win rate', pct(won.length / (won.length + lost.length) * 100), won.length + ' won · ' + lost.length + ' lost')}${kpi('Past target quote date', q.filter(x => ['Open', 'Survey', 'Costing'].includes(x.status) && x.target < TODAY).length, 'shown in red', 'warn')}</div>` +
    card('Enquiry & Quotation Register ' + code('D-01'), enqTable(), '', true) +
    `<div class="grid g21">${card(`Estimate & BOQ ${code('D-02')} · ${e(S.boq.estNo)} · Nagpur Cold Chain LLP`, table([
      { t: 'Item', k: 0 }, { t: 'Description', k: 1 }, { t: 'Unit', k: 2 }, { t: 'Qty', num: 1, f: r => r[3].toLocaleString('en-IN') }, { t: 'Material', num: 1, f: r => r[4].toLocaleString('en-IN') }, { t: 'Labour', num: 1, f: r => r[5].toLocaleString('en-IN') }, { t: 'Other', num: 1, f: r => r[6].toLocaleString('en-IN') }, { t: 'Amount ₹', num: 1, f: r => inr(r[3] * (r[4] + r[5] + r[6])) },
    ], S.boq.items.map(r => Object.assign([], r))), pill('Rev R0'), true)}
    ${card('Costing & margin approval', `<div class="stack"><div class="form"><div class="f"><label for="oh">Site & HO overheads %</label><input id="oh" type="number" step="0.5" value="${S.boq.overheadPct}" data-bind="boq.overheadPct"></div><div class="f"><label for="mk">Mark-up on cost %</label><input id="mk" type="number" step="0.5" value="${S.boq.markupPct}" data-bind="boq.markupPct"></div></div>
      <dl class="kv"><dt>Direct cost</dt><dd class="num">${inr(b.direct)}</dd><dt>Overheads</dt><dd class="num">${inr(b.oh)}</dd><dt>Total cost</dt><dd class="num">${inr(b.cost)}</dd><dt><b>Quote price</b></dt><dd class="num"><b>${inr(b.price)}</b></dd><dt>Gross margin</dt><dd class="num">${b.gross.toFixed(1)}%</dd><dt><b>Net margin</b></dt><dd class="num"><b style="color:var(--${ok ? 'good' : 'bad'})">${b.net.toFixed(1)}%</b></dd></dl>
      ${rule(ok ? `<b>Within policy.</b> Net margin ≥ ${S.doa.minMargin}% — Project Planning Head approves the costing; proposal can be drafted.` : `<b>Below minimum margin (${S.doa.minMargin}%).</b> Costing escalated to MD with justification. Sending a proposal without margin approval is a policy breach (Costing & Margin Approval SOP).`)}
      <div class="row">${S.boq.approved ? pill('Costing approved', 'good') : pill('Approval AP-1047 → ' + (ok ? 'Project Planning Head' : 'MD'), ok ? 'info' : 'warn')}<button class="btn sm" data-act="proposal" ${S.boq.approved ? '' : 'disabled title="Costing must be approved first"'}>Generate proposal</button></div></div>`)}</div>`;
};

V.schedule = () => {
  if (S.pf === 'ALL' || !S.acts[S.pf]) S.pf = firstP(p => S.acts[p.id]); if (!S.pf) return head('Planning & schedule', 'No project in execution on this account yet.');  const p = P(S.pf); const acts = S.acts[p.id];
  return head('Planning & schedule', 'Baseline schedule (D-05), 2-week look-ahead (D-06) and Master Project Tracker (D-07). Re-baselining needs MD approval.', pfSelect(false)) +
    card(`Baseline vs forecast · ${e(p.short)}`, gantt(acts), pill('Baseline R0'), true) +
    card('2-Week Look-ahead Plan ' + code('D-06') + ' · weeks of 16 & 23 Nov', table([
      { t: 'Activity', f: r => `<b>${e(r.act)}</b><div class="sm muted">${e(r.loc)}</div>` }, { t: 'Start', f: r => fds(r.ps) }, { t: 'Finish', f: r => fds(r.pf) }, { t: 'Labour (trade × nos)', k: 'lab' }, { t: 'Material', k: 'mat' },
      { t: 'Mat. ready', f: r => pill(r.matOk, r.matOk === 'Y' ? 'good' : 'bad') }, { t: 'Drg. ready', f: r => pill(r.drgOk, r.drgOk === 'Y' ? 'good' : 'bad') }, { t: 'Constraint', f: r => `<span class="sm">${e(r.con)}</span>` },
    ], S.lookahead.filter(r => r.pid === p.id)), '', true) +
    card('Master Project Tracker ' + code('D-07') + ' – milestones', table([
      { t: 'Project', f: r => e(pname(r.pid)) }, { t: 'Milestone', k: 'n' }, { t: 'Baseline', f: r => fds(r.bf) }, { t: 'Forecast', f: r => fds(r.af) }, { t: 'Delay (d)', num: 1, f: r => diff(r.bf, r.af) }, { t: 'G / A / R', f: r => { const d = diff(r.bf, r.af); const t = d > 25 ? 'R' : d > 7 ? 'A' : 'G'; return `<span class="rag ${t}"></span>`; } },
    ], Object.entries(S.acts).filter(([pid]) => entOk(P(pid))).flatMap(([pid, a]) => a.filter(x => x.ms || x.crit && x.pc > 0 && x.pc < 100).map(x => ({ ...x, pid })))), '', true);
};

V.diary = () => {
  const list = inPf(S.dprs).slice().reverse();
  return head('Daily site diary', 'Daily Progress Report (D-08) by the Site Engineer — due 6:30 pm to PM – Civil, forwarded to MD by 7 pm. Hindrance Register (D-10) alongside.', `${pfSelect()}<button class="btn pri" data-act="newDpr">+ New DPR</button>`) +
    card('Daily Progress Reports', '<div class="dprlist">' + table([
      { t: 'Date', f: d => `<b>${fds(d.date)}</b><div class="sm muted">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dow(d.date)]} · ${e(d.weather)}</div>` },
      { t: 'Project', f: d => e(pname(d.pid)) },
      { t: 'Work done vs plan', f: d => d.acts.map(a => `<div class="sm">${e(a.n)}: <span style="white-space:nowrap"><b>${a.act}</b> / ${a.plan} ${e(a.u)}</span></div>`).join('') },
      { t: 'Labour', num: 1, f: d => `${d.lab.reduce((s, l) => s + l.pres, 0)} / ${d.lab.reduce((s, l) => s + l.plan, 0)}` },
      { t: 'Safety', f: d => d.safety === 'Nil' ? pill('Nil', 'good') : pill(d.safety.split(':')[0], 'warn') },
      { t: 'Hindrance', f: d => d.hind ? `<span class="sm" style="color:var(--warn)">${e(d.hind)}</span>` : '<span class="muted">—</span>' },
      { t: 'Photos', num: 1, f: d => (d.imgs || []).length ? `<b style="color:var(--sec)">${d.imgs.length}</b> 📷` : (d.photos || 0) },
      { t: 'Received', f: d => d.late ? pill('Late entry', 'warn') + `<div class="sm muted" style="margin-top:4px">${fdt(d.late.at)}</div>` : `<span class="code" style="color:${d.sub > '18:30' ? 'var(--bad)' : 'inherit'}">${e(d.sub)}</span>` },
      { t: 'Approval', f: d => dprStPill(d) + (dprSt(d) === 'Approved' && d.apBy ? `<div class="sm muted">${e(d.apBy)}</div>` : dprSt(d) === 'Returned' && d.retRem ? `<div class="sm" style="color:var(--bad);max-width:180px;white-space:normal">${e(d.retRem)}</div>` : '') },
      { t: 'PDF', f: d => `<button class="btn sm" data-act="dprPdf" data-id="${e(d.id)}" aria-label="Download PDF of DPR ${fds(d.date)}">⬇ PDF</button>` },
    ], list.slice(0, Math.max(40, +S.diaryOpen || 0)), { click: d => `data-act="viewDpr" data-id="${d.id}"` }) + '</div>', `<span class="sm muted">${list.length} reports · click a row to open</span>`, true) +
    card('Hindrance Register ' + code('D-10'), table([
      { t: 'No.', f: r => code(r.id) }, { t: 'Project', f: r => e(pname(r.pid)) }, { t: 'Hindrance', f: r => `<b>${e(r.h)}</b><div class="sm muted">${e(r.party)}</div>` }, { t: 'Activity affected', k: 'act' }, { t: 'From', f: r => fds(r.from) }, { t: 'To', f: r => r.to ? fds(r.to) : pill('Ongoing', 'warn') }, { t: 'Days lost', num: 1, f: r => diff(r.from, r.to || TODAY) + 1 }, { t: 'Informed', k: 'informed' },
    ], inPf(S.hindrances)), '', true);
};

V.labour = () => {
  const pid = S.pf === 'ALL' ? firstP(p => S.dprs.some(d => d.pid === p.id)) : S.pf; const ds = S.dprs.filter(d => d.pid === pid); const last = ds[ds.length - 1];
  const trades = last ? last.lab : []; const days = ds.slice(-6);
  return head('Labour & work allotment', 'Daily Labour Attendance & Work Allotment (D-09): 8 am attendance, 5 pm output. Gang output below 80% for 3 days → SE informs PM – Civil.', pfSelect(false)) +
    (last ? `<div class="kpis">${kpi('Present on ' + fds(last.date), trades.reduce((s, l) => s + l.pres, 0), 'planned ' + trades.reduce((s, l) => s + l.plan, 0))}${kpi('Attendance', pct(trades.reduce((s, l) => s + l.pres, 0) / trades.reduce((s, l) => s + l.plan, 0) * 100), 'vs deployment plan')}${kpi('Man-days this month', S.safety[pid] ? S.safety[pid].manDays.toLocaleString('en-IN') : '—', 'from attendance')}${kpi('Contractors on site', new Set(trades.map(t => t.c)).size, 'compliance checked monthly')}</div>` +
      card('Attendance by trade – last 6 working days', table([{ t: 'Trade', k: 't' }, { t: 'Contractor', k: 'c' }, { t: 'Planned', num: 1, k: 'plan' }, ...days.map(d => ({ t: fds(d.date), num: 1, f: r => { const l = d.lab.find(x => x.t === r.t && x.c === r.c); const v = l ? l.pres : 0; return `<span style="color:${v / r.plan < 0.8 ? 'var(--bad)' : 'inherit'}">${v}</span>`; } }))], trades), `<span class="legend"><span><i style="background:var(--bad)"></i>below 80% of plan</span></span>`, true) +
      card('Contract Labour & Statutory Compliance ' + code('S-10'), table([{ t: 'Contractor', k: 'con' }, { t: 'Labour licence', k: 'lic' }, { t: 'PF', k: 'pf' }, { t: 'ESI', k: 'esi' }, { t: 'Registers', k: 'reg' }, { t: 'Status', f: r => pill(r.status, /Non/.test(r.status) ? 'bad' : /Obs/.test(r.status) ? 'warn' : 'good') }], S.compliance), '', true) : '<div class="empty">No DPRs yet.</div>');
};

V.quality = () => {
  const n = inPf(S.ncrs), t = inPf(S.tests), c = inPf(S.checklists);
  const tested = t.filter(x => x.r28 != null); const pass = tested.filter(x => x.r28 >= x.req);
  return head('Quality control', 'Quality plan & inspection checklists (D-25), pour cards (D-26), test register (D-27) and NCRs (D-28). No stage proceeds without quality sign-off.', `${pfSelect()}<button class="btn pri" data-act="newNcr">+ Raise NCR</button>`) +
    `<div class="kpis">${kpi('Open NCRs', n.filter(x => !x.closed).length, n.filter(x => !x.closed && openNcrAge(x) > 7).length + ' beyond 7-day target', n.some(x => !x.closed && openNcrAge(x) > 7) ? 'bad' : '')}${kpi('28-day cube pass rate', tested.length ? pct(pass.length / tested.length * 100) : '—', pass.length + ' of ' + tested.length + ' sets', pass.length < tested.length ? 'warn' : 'good')}${kpi('Rework cost (open + closed)', inr(n.reduce((s, x) => s + x.cost, 0)), 'charged to responsible party')}${kpi('Checklists awaiting sign-off', c.filter(x => !/Signed|Approved/.test(x.status)).length, 'hold points')}</div>` +
    card('Inspection checklists & pour cards ' + code('D-25 / D-26'), table([{ t: 'Ref', f: r => `${code(r.id)}<div class="sm muted">${e(r.type)}</div>` }, { t: 'Location / element', f: r => `<b>${e(r.loc)}</b><div class="sm muted">${e(pname(r.pid))} · ${e(r.drg)}${r.grade ? ' · ' + r.grade + ' ' + r.qty + ' m³' : ''}</div>` }, { t: 'Date', f: r => fds(r.date) }, { t: 'Checks', k: 'items' }, { t: 'Status', f: r => pill(r.status, /Signed|Approved/.test(r.status) ? 'good' : /Rework/.test(r.status) ? 'bad' : 'warn') + (r.hold ? `<div class="sm" style="color:var(--warn)">${e(r.hold)}</div>` : '') }], c), '', true) +
    `<div class="grid g2">${card('Test Register ' + code('D-27'), table([{ t: 'Test', f: r => `${code(r.id)}<div class="sm muted">${fds(r.date)} · ${e(r.loc)}</div>` }, { t: 'Grade', k: 'mat' }, { t: '7-day', num: 1, f: r => r.r7 ?? '—' }, { t: '28-day', num: 1, f: r => r.r28 != null ? `<b style="color:${r.r28 < r.req ? 'var(--bad)' : 'var(--good)'}">${r.r28}</b>` : r.res ? '' : `<span class="sm muted">due ${fds(r.due28)}</span>` }, { t: 'Result', f: r => r.res ? `<span class="sm">${e(r.res)}</span>` : r.r28 == null ? pill('Pending') : r.r28 >= r.req ? pill('Pass', 'good') : pill('Fail → ' + r.ncr, 'bad') }], t), `<span class="sm muted">N/mm²</span>`, true)}
    ${card('Non-Conformance Register ' + code('D-28'), table([{ t: 'NCR', f: r => `${code(r.id)}<div class="sm muted">${fds(r.date)} · ${e(r.sev)}</div>` }, { t: 'Defect', f: r => `<b>${e(r.d)}</b><div class="sm muted">${e(r.loc)} · cause: ${e(r.cause)}</div>` }, { t: 'Age', num: 1, f: r => `<span style="color:${!r.closed && openNcrAge(r) > 7 ? 'var(--bad)' : 'inherit'}">${openNcrAge(r)} d</span>` }, { t: '', f: r => r.closed ? pill('Closed ' + fds(r.closed), 'good') : `<button class="btn sm" data-act="closeNcr" data-id="${r.id}">Verify & close</button>` }], n), '', true)}</div>`;
};

V.safety = () => {
  const ids = S.pf === 'ALL' ? projs().filter(p => S.safety[p.id]).map(p => p.id) : [S.pf].filter(i => S.safety[i]);
  const sum = k => ids.reduce((s, i) => s + S.safety[i][k], 0);
  return head('Safety management', 'Induction (S-01), toolbox talks (S-02), PPE (S-03), daily inspection (S-04), permit to work (S-05), incidents (S-07) and monthly safety report (S-09). Safety Officer holds stop-work authority.', `${pfSelect()}<button class="btn pri" data-act="newInc">+ Report incident</button>`) +
    `<div class="kpis">${kpi('Lost-time injuries (month)', sum('lti'), 'LTI', 'good')}${kpi('Near-misses', sum('nm'), 'investigated within 48 h', sum('nm') ? 'warn' : '')}${kpi('First-aid cases', sum('fa'), 'S-08')}${kpi('Man-days (month)', sum('manDays').toLocaleString('en-IN'), 'YTD ' + sum('ytdManDays').toLocaleString('en-IN'))}${kpi('Toolbox talks held', sum('toolbox') + ' / ' + sum('toolboxDue'), 'daily 8:30 am', sum('toolbox') < sum('toolboxDue') ? 'warn' : 'good')}${kpi('Active permits', inPf(S.permits).length, 'valid one shift')}</div>` +
    `<div class="grid g2">${card('Permits to work – today ' + code('S-05'), table([{ t: 'Permit', f: r => code(r.id) }, { t: 'Work', f: r => `<b>${e(r.work)}</b><div class="sm muted">${e(pname(r.pid))} · ${e(r.loc)}</div>` }, { t: 'Type', f: r => pill(r.type, 'info') }, { t: 'Valid', f: r => r.from + '–' + r.to }], inPf(S.permits)), '', true)}
    ${card('Daily safety inspection – open "Not OK" items ' + code('S-04'), table([{ t: 'Project', f: r => e(pname(r.pid)) }, { t: 'Item', k: 'item' }, { t: 'Days running', num: 1, f: r => `<b style="color:${r.days >= 3 ? 'var(--bad)' : 'var(--warn)'}">${r.days}</b>` }], ids.flatMap(i => S.safety[i].inspNotOk.map(x => ({ ...x, pid: i })))), '', true)}</div>` +
    card('Incident & Near-miss Register ' + code('S-07'), table([{ t: 'No.', f: r => `${code(r.id)}<div class="sm muted">${e(r.dt)}</div>` }, { t: 'Type', f: r => pill(r.type, r.type === 'Near-miss' ? 'warn' : 'bad') }, { t: 'What happened', f: r => `<b>${e(r.d)}</b><div class="sm muted">${e(pname(r.pid))} · ${e(r.loc)}</div>` }, { t: 'Root cause → corrective action', f: r => `<span class="sm">${e(r.cause)} → ${e(r.ca)}</span>` }, { t: 'Status', f: r => r.closed ? pill('Closed ' + fds(r.closed), 'good') : pill('Open', 'bad') }], inPf(S.incidents)), '', true);
};

V.changes = () => {
  return head('Changes, RFIs & drawings', 'Change Request (D-38) → Change Register (D-36) → client Variation Order (D-37). Class C: PM – Civil approves; Class B and A: MD. No work proceeds on a change until approved.', `${pfSelect()}<button class="btn" data-act="newRfi">+ RFI</button><button class="btn pri" data-act="newCr">+ Change request</button>`) +
    card('Change Register ' + code('D-36'), table([{ t: 'CR no.', f: r => `${code(r.id)}<div class="sm muted">${fds(r.date)}</div>` }, { t: 'Change', f: r => `<b>${e(r.d)}</b><div class="sm muted">${e(pname(r.pid))} · ${e(r.loc)} · ${e(r.type)} · source ${e(r.src)}</div>` }, { t: 'Class', f: r => pill('Class ' + r.cls, r.cls === 'A' ? 'bad' : r.cls === 'B' ? 'warn' : 'info') }, { t: 'Cost impact', num: 1, f: r => inr(r.cost) }, { t: 'Time', num: 1, f: r => r.days + ' d' }, { t: 'Approver', f: r => r.cls === 'C' ? 'PM – Civil' : 'MD' }, { t: 'Status', f: r => pill(r.status, /Approved/.test(r.status) ? 'good' : /Returned/.test(r.status) ? 'bad' : 'warn') + (r.vo ? `<div class="sm muted">${e(r.vo)}</div>` : '') }], inPf(S.crs)), '', true) +
    `<div class="grid g2">${card('Commercial Variation Register ' + code('D-37'), table([{ t: 'VO', f: r => `${code(r.id)}<div class="sm muted">${e(r.cr)}</div>` }, { t: 'Description', f: r => `<b>${e(r.d)}</b><div class="sm muted">${e(pname(r.pid))}</div>` }, { t: 'Proposed', num: 1, f: r => inr(r.val) }, { t: 'Approved', num: 1, f: r => r.valAppr ? inr(r.valAppr) : '—' }, { t: 'Status', f: r => pill(r.status, /Approved/.test(r.status) ? 'good' : 'warn') }], inPf(S.vos)), '', true)}
    ${card('Technical Query (RFI) Register ' + code('D-16'), table([{ t: 'RFI', f: r => `${code(r.id)}<div class="sm muted">${fds(r.date)} → ${e(r.to)}</div>` }, { t: 'Query', f: r => `<span class="sm">${e(r.q)}</span>${r.sum ? `<div class="sm muted">Reply: ${e(r.sum)}</div>` : ''}` }, { t: 'Age', num: 1, f: r => { const w = workDaysBetween(r.date, r.rep || TODAY); return `<span style="color:${r.status === 'Open' && w > 5 ? 'var(--bad)' : r.status === 'Open' && w > 2 ? 'var(--warn)' : 'inherit'}">${w} wd</span>`; } }, { t: '', f: r => pill(r.status, r.status === 'Open' ? 'warn' : 'good') }], inPf(S.rfis)), '', true)}</div>` +
    card('Drawing Register & Transmittals ' + code('D-15'), table([{ t: 'Drawing', f: r => `<b>${e(r.no)}</b> ${pill(r.rev)}<div class="sm muted">${e(r.t)}</div>` }, { t: 'Discipline', k: 'disc' }, { t: 'From', k: 'from' }, { t: 'GFC', f: r => pill(r.gfc, r.gfc === 'Y' ? 'good' : 'warn') }, { t: 'Transmittal', f: r => `${code(r.tr)}<div class="sm muted">issued ${fds(r.iss)}</div>` }, { t: 'Acknowledged', f: r => r.ack ? fds(r.ack) : pill('Pending', 'warn') }, { t: 'Old rev. withdrawn', k: 'wd' }], inPf(S.drawings)), '', true);
};

V.cost = () => {
  const pid = S.pf === 'ALL' || !S.budget[S.pf] ? firstP(p => S.budget[p.id]) : S.pf; const p = P(pid); const rows = S.budget[pid].map(([h, b, c, a]) => { const fac = (S.fac[pid] || {})[h] ?? b; return { h, b, c, a, ac: a + c, fac, v: b - fac }; });
  const T = k => rows.reduce((s, r) => s + r[k], 0); const rev = p.value + p.vars;
  return head('Cost control', 'Project Budget (D-03) and Budget vs Actual (D-04): committed + actual against budget, forecast at completion, variance with reason. A forecast loss of margin goes to MD immediately.', pfSelect(false)) +
    `<div class="kpis">${kpi('Budget', inr(T('b')), 'R' + (p.vars ? '1 incl. approved CRs' : '0'))}${kpi('Actual to date', inr(T('a')), pct(T('a') / T('b') * 100) + ' of budget')}${kpi('Committed (open POs/WOs)', inr(T('c')), 'D-21')}${kpi('Forecast at completion', inr(T('fac')), 'variance ' + inr(T('b') - T('fac')), T('fac') > T('b') ? 'bad' : 'good')}${p.ent === 'EPC' ? kpi('Forecast margin', pct((rev - T('fac')) / rev * 100, 1), '(' + inr(rev) + ' revised value − ' + inr(T('fac')) + ' forecast cost) ÷ ' + inr(rev) + ' · at costing ' + p.margin + '% (margin approved with the quotation)', (rev - T('fac')) / rev * 100 < p.margin ? 'warn' : 'good') : kpi('Cost / progress', pct(T('a') / T('b') * 100) + ' / ' + p.act + '%', 'spend vs physical')}</div>` +
    `<div class="grid g21">${card(`Budget vs Actual ${code('D-04')} · ${e(p.short)} · ${MON[+TODAY.slice(5, 7) - 1]} ${TODAY.slice(0, 4)}`, table([{ t: 'Cost head', k: 'h' }, { t: 'Budget', num: 1, f: r => inr(r.b) }, { t: 'Committed', num: 1, f: r => inr(r.c) }, { t: 'Actual', num: 1, f: r => inr(r.a) }, { t: 'Spent + committed', f: r => `<div style="min-width:110px">${bar(r.ac / r.b * 100)}<div class="sm muted">${pct(r.ac / r.b * 100)}</div></div>` }, { t: 'FAC', num: 1, f: r => inr(r.fac) }, { t: 'Variance', num: 1, f: r => `<b style="color:${r.v < 0 ? 'var(--bad)' : 'inherit'}">${inr(r.v)}</b>` }], rows), '', true)}
    ${card('Heads forecast over budget', rows.filter(r => r.v < 0).map(r => `<div class="stack" style="gap:2px;margin-bottom:12px"><b>${e(r.h)}</b><span class="sm">Over by <b style="color:var(--bad)">${inr(-r.v)}</b> (${pct(-r.v / r.b * 100, 1)})</span><span class="sm muted">Reason & action owner recorded in D-04; MD informed.</span></div>`).join('') || '<div class="empty">All heads within budget.</div>')}</div>`;
};

V.billing = () => {
  const cb = byP(S.clientBills), kb = inPf(S.contractorBills);
  return head('Billing & collections', 'Client RA / milestone bills (D-30) ready by 23rd, submitted by 25th; Billing & Collection Tracker (D-34); Receivables Ageing (D-35); contractor bill check (D-31) with retention, advance recovery and TDS.', pfSelect()) +
    card('Client bills & collections ' + code('D-30 / D-34'), table([{ t: 'Bill', f: r => `<b>${e(r.id)}</b><div class="sm muted">${e(pname(r.pid))} · ${e(r.period)}</div>` }, { t: 'Submitted', f: r => fds(r.sub) }, { t: 'Billed', num: 1, f: r => inr(r.amt) }, { t: 'Certified', num: 1, f: r => inr(r.certAmt) + (r.amt - r.certAmt > 0 ? `<div class="sm" style="color:${(r.amt - r.certAmt) / r.amt > 0.05 ? 'var(--bad)' : 'var(--muted)'}">cut ${pct((r.amt - r.certAmt) / r.amt * 100, 1)}</div>` : '') }, { t: 'Due', f: r => fds(r.due) }, { t: 'Received', num: 1, f: r => inr(r.recAmt) }, { t: 'Balance', num: 1, f: r => { const a = ageBand(r); return a ? `<b>${inr(a.bal)}</b><div class="sm" style="color:${a.d > 90 ? 'var(--bad)' : a.d > 30 ? 'var(--warn)' : 'var(--muted)'}">${a.d > 0 ? a.d + ' d overdue' : 'not due'}</div>` : pill('Paid', 'good'); } }], cb), '', true) +
    `<div class="grid g2">${card('Receivables Ageing ' + code('D-35'), (() => { const rows = projs().map(p => { const o = { p: p.short }; ['Not due', '0–30', '31–60', '61–90', '>90'].forEach(b => o[b] = S.clientBills.filter(x => x.pid === p.id).reduce((s, x) => { const a = ageBand(x); return s + (a && a.band === b ? a.bal : 0); }, 0)); o.tot = ['Not due', '0–30', '31–60', '61–90', '>90'].reduce((s, b) => s + o[b], 0); return o; }).filter(o => o.tot); return table([{ t: 'Project', k: 'p' }, ...['Not due', '0–30', '31–60', '61–90', '>90'].map(b => ({ t: b, num: 1, f: r => r[b] ? `<span style="color:${b === '>90' ? 'var(--bad)' : 'inherit'};font-weight:${b === '>90' ? 700 : 400}">${inr(r[b])}</span>` : '—' })), { t: 'Total', num: 1, f: r => `<b>${inr(r.tot)}</b>` }], rows); })(), '', true)}
    ${card('Contractor bills ' + code('D-29 / D-31 / D-32'), table([{ t: 'Bill', f: r => `<b>${e(r.con)}</b><div class="sm muted">${e(r.id)} · ${e(r.period)}</div>` }, { t: 'Billed → measured', num: 1, f: r => `${inr(r.billed)}<div class="sm muted">${r.measured != null ? 'MB ' + inr(r.measured) : 'MB pending'}</div>` }, { t: 'Net payable', num: 1, f: r => `<b>${inr(cbCalc(r).net)}</b>` }, { t: 'Status', f: r => pill(r.status, r.status === 'Paid' ? 'good' : /hold/.test(r.status) ? 'bad' : 'warn') }], kb, { click: r => `data-act="viewCb" data-id="${r.id}"` }), `<span class="sm muted">click for deduction sheet</span>`, true)}</div>`;
};

V.handover = () => {
  if (!projs().some(p => p.stage >= 8)) { const nx = projs().filter(p => p.stage >= 6).sort((x, y) => x.fend < y.fend ? -1 : 1)[0]; return head('Completion, handover & DLP', 'Snag List (D-45), Handover File (D-46), OC and Ready for Possession, then defect-liability tracking.') + card('No project in completion yet', `<div class="empty">${nx ? `Next handover: <b>${e(nx.name)}</b> — forecast ${fd(nx.fend)} (${nx.act}% complete). The snag list opens one month before handover.` : 'No project on site.'}</div>`); }
  const sn = S.snags, open = sn.filter(s => !s.closed); const p4 = P('P4'), p6 = P('P6'); const hf = S.hfile;
  return head('Completion, handover & DLP', 'Snag List (D-45) from one month before handover, Handover File (D-46), client sign-off, final bill and retention release, then defect-liability tracking.') +
    `<div class="kpis">${kpi('Snags – ' + p4.short, open.length + ' open', sn.length - open.length + ' of ' + sn.length + ' closed & re-verified', open.length ? 'warn' : 'good')}${kpi('Contract handover', fds(p4.end), diff(TODAY, p4.end) + ' days left · forecast ' + fds(p4.fend), 'warn')}${kpi('Handover file', hf.filter(x => x.a === 'Y').length + ' / ' + hf.length, 'documents available')}${kpi('DLP – ' + p6.short, diff(TODAY, p6.dlpEnd) + ' days left', 'ends ' + fd(p6.dlpEnd))}</div>` +
    `<div class="grid g21">${card('Snag List ' + code('D-45') + ' · ' + e(p4.short) + ' · joint walk 9 Nov', table([{ t: 'No.', f: r => code(r.id) }, { t: 'Location', k: 'loc' }, { t: 'Defect', f: r => `<b>${e(r.d)}</b>` }, { t: 'Trade', k: 'trade' }, { t: 'Target', f: r => `<span style="color:${!r.closed && r.target < TODAY ? 'var(--bad)' : 'inherit'}">${fds(r.target)}</span>` }, { t: '', f: r => r.closed ? pill('Closed ' + fds(r.closed), 'good') : `<button class="btn sm" data-act="closeSnag" data-id="${r.id}">Re-inspect & close</button>` }], sn), `<div style="width:160px">${bar((sn.length - open.length) / sn.length * 100)}</div>`, true)}
    ${card('Handover File ' + code('D-46'), `<div class="stack" style="gap:6px">${hf.map((x, i) => `<label class="spread sm" style="cursor:pointer"><span><input type="checkbox" id="hf${i}" data-act="hf" data-i="${i}" ${x.a === 'Y' ? 'checked' : ''}> ${e(x.d)}</span>${pill(x.a === 'Y' ? 'Available' : 'Pending', x.a === 'Y' ? 'good' : 'warn')}</label>`).join('')}${rule(hf.every(x => x.a === 'Y') && !open.length ? '<b>Ready for handover.</b> All documents available and snags 100% re-verified.' : '<b>Not ready.</b> Missing statutory documents → MD decides whether handover proceeds. Snag list closes only after 100% re-verification.')}</div>`)}</div>` +
    card('Defect Liability Period tracker · ' + e(p6.name), `<div class="spread" style="margin-bottom:10px"><span class="sm">DLP ${fd(p6.dlpStart)} → ${fd(p6.dlpEnd)}</span><div style="flex:1;max-width:400px">${bar(diff(p6.dlpStart, TODAY) / diff(p6.dlpStart, p6.dlpEnd) * 100)}</div><span class="sm">Retention held: <b>${inr(p6.value * 0.05)}</b></span></div>` + table([{ t: 'Defect', f: r => `${code(r.id)} <b>${e(r.d)}</b>` }, { t: 'Reported', f: r => fds(r.date) }, { t: 'Target', f: r => fds(r.target) }, { t: 'Status', f: r => r.closed ? pill('Closed ' + fds(r.closed), 'good') : pill('Open', 'warn') }], S.dlp));
};

/* ---------- reports ---------- */
function sheet(code_, title, meta, body, sign) {
  return `<div class="sheet" id="sheet"><div class="sh"><div><div class="co">${ACCT[S.ent].n}</div><h2>${title}</h2></div><div class="docno">${code_}${docCodeOf(S.ent) ? '<br>' + e(docCodeOf(S.ent)) : ''}<br>Rev R0</div></div><div class="meta">${meta.map(([k, v]) => `<div><span>${k}</span>${v}</div>`).join('')}</div>${body}<div class="sign">${sign.map(s => `<div>${s}</div>`).join('')}</div></div>`;
}
const sec = (h, b) => `<section><h4>${h}</h4>${b}</section>`;
function weekDprs(pid, we) { const ws = addDays(we, -5); return S.dprs.filter(d => d.pid === pid && d.date >= ws && d.date <= we); }

V.reports = () => {
  const tab = S.repTab || 'daily';
  const tabs = [['daily', 'Daily (DPR)'], ['receipt', 'Daily report receipt log'], ['weekly', 'Weekly progress'], ['monthly', 'Monthly MIS'], ['portfolio', 'Portfolio MIS'], ['kra', 'KRA scorecard'], ['safetym', 'Monthly safety']];
  let ctl = '', body = '';
  const ex = projs().filter(p => S.acts[p.id] && p.stage === 7 || p.id === 'P4' && entOk(p) || p.stage >= 4 && p.stage <= 8 && (S.wbs[p.id] || S.dprs.some(d => d.pid === p.id)));
  if (!ex.find(p => p.id === S.pf)) S.pf = ex[0] ? ex[0].id : firstP();
  const psel = `<select data-bind="pf" aria-label="Project">${ex.map(p => `<option value="${p.id}" ${S.pf === p.id ? 'selected' : ''}>${e(p.code + ' · ' + p.short)}</option>`).join('')}</select>`;
  const p = P(S.pf);
  if (tab === 'daily') {
    const ds = S.dprs.filter(d => d.pid === p.id).sort((x, y) => x.date.localeCompare(y.date)); const date = ds.find(d => d.date === S.repDate) ? S.repDate : ((S.repDate ? ds.filter(d => d.date <= S.repDate).pop() : null) || ds[ds.length - 1] || {}).date;
    /* a calendar instead of a list of dates (usability review); a day without a DPR shows the nearest earlier one, and says so */
    ctl = psel + `<input type="date" data-bind="repDate" aria-label="Date" value="${date || ''}"${ds.length ? ` min="${ds[0].date}" max="${ds[ds.length - 1].date}"` : ''}>${S.repDate && date && S.repDate !== date ? `<span class="sm" style="color:var(--warn)">No DPR on ${fd(S.repDate)} — showing ${fd(date)}</span>` : ''}`;
    const d = ds.find(x => x.date === date); body = d ? dprBar(d) + dprSheet(d) : '<div class="empty">No DPR for this project.</div>';
  } else if (tab === 'receipt') {
    const date = S.recDate || addDays(TODAY, -2); const days = []; let c = TODAY; for (let i = 0; i < 8; i++) { c = addDays(c, -1); if (dow(c) !== 0) days.push(c); }
    ctl = `<select data-bind="recDate" aria-label="Date">${days.map(x => `<option value="${x}" ${x === date ? 'selected' : ''}>${fd(x)}</option>`).join('')}</select>`;
    const rows = S.projects.filter(x => x.stage === 7 || x.id === 'P4' || S.dprs.some(d => d.pid === x.id)).filter(entOk).map(x => { const d = S.dprs.find(y => y.pid === x.id && y.date === date); return { p: x, d }; });
    body = sheet('D-14', 'Report Receipt Log', [['Date', fd(date)], ['Checked by', 'PMC – P. Wankhede'], ['Due', 'DPR 6:30 pm · log by 10 am next day'], ['Sites', rows.length]],
      sec('Reports received', table([{ t: 'Project', f: r => `<b>${e(r.p.short)}</b><div class="sm muted">SE ${e(r.p.se)}</div>` }, { t: 'DPR (time received)', f: r => r.d ? `<span style="color:${r.d.sub > '18:30' ? 'var(--bad)' : 'inherit'}">${r.d.sub}${r.d.sub > '18:30' ? ' · late' : ''}</span>` : pill('Missing', 'bad') }, { t: 'Labour sheet (D-09)', f: r => r.d ? '✓' : '✗' }, { t: 'Safety checklist (S-04)', f: r => r.d ? '✓' : '✗' }, { t: 'Material registers', f: r => r.d ? (r.d.mats.length ? '✓ updated' : '✓ no receipts') : '✗' }, { t: 'Informed to / time', f: r => r.d ? '—' : 'PM – Civil, 10:00' }], rows)) +
      sec('Summary', `<p class="sm">${rows.filter(r => r.d).length} of ${rows.length} DPRs received; ${rows.filter(r => r.d && r.d.sub > '18:30').length} late. Same report missing 3 times in a month → MD informed.</p>`), ['Compiled by PMC', 'Seen by PM – Civil', 'MD']);
  } else if (tab === 'weekly') {
    const weeks = repWeeks(); const we = weeks.includes(S.repWeek) ? S.repWeek : weeks[0];
    ctl = psel + `<select data-bind="repWeek" aria-label="Week ending">${weeks.map(w => `<option value="${w}" ${w === we ? 'selected' : ''}>Week ending ${fd(w)}</option>`).join('')}</select>`;
    body = weeklySheet(p, we);
  } else if (tab === 'monthly') {
    const months = repMonths(); const m = months.includes(S.repMonth) ? S.repMonth : months[1]; ctl = psel + `<select data-bind="repMonth" aria-label="Month">${months.map(x => `<option value="${x}" ${x === m ? 'selected' : ''}>${monthName(x)}${x === months[0] ? ' (to date)' : ''}</option>`).join('')}</select>`;
    body = mis(p, m);
  } else if (tab === 'portfolio') body = portfolioMis();
  else if (tab === 'kra') body = kraSheet();
  else if (tab === 'safetym') { ctl = psel; body = safetySheet(p); }
  return head('Reports', 'Daily, weekly and monthly reports generated from the registers — in the formats the SOPs prescribe, with the due time and the checker on each.', `${ctl}<button class="btn" data-act="copyRep">Copy report text</button>`) +
    `<div class="tabs">${tabs.map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-act="repTab" data-v="${k}">${t}</button>`).join('')}</div>` + body;
};
function dprSheet(d) {
  const p = P(d.pid);
  return sheet('D-08', 'Daily Progress Report', [['Project', e(p.code + ' · ' + p.short)], ['Date', fd(d.date)], ['Weather', e(d.weather)], ['Prepared by (SE)', e(d.se) + ' · sent ' + d.sub]],
    sec('Work done vs plan – by WBS element', table([{ t: 'WBS', f: a => code(a.wbs || '—') }, { t: 'Activity', f: a => `<b>${e(a.n)}</b><div class="sm muted">${e(a.loc)}</div>` }, { t: 'Planned', num: 1, k: 'plan' }, { t: 'Actual', num: 1, f: a => `<b style="color:${a.act < a.plan * 0.8 ? 'var(--bad)' : 'inherit'}">${a.act}</b>` }, { t: 'Unit', k: 'u' }, { t: 'Cumulative / scope', num: 1, f: a => { const el = wbsElOf(d.pid, a.wbs); return !el ? '—' : el.u === 'LS' ? '' : fq(wbsDone(S, d.pid, el, d.date), el.u) + ' / ' + el.qty.toLocaleString('en-IN'); } }, { t: '% complete (WBS)', f: a => { const el = wbsElOf(d.pid, a.wbs); if (!el) return '—'; const v = wbsElPct(S, d.pid, el, d.date); return `<div style="min-width:100px">${bar(v)}<span class="sm">${v.toFixed(1)}%</span></div>`; } }], d.acts)) +
    sec('Labour by trade / contractor', table([{ t: 'Trade', k: 't' }, { t: 'Contractor', k: 'c' }, { t: 'Planned', num: 1, k: 'plan' }, { t: 'Present', num: 1, f: l => `<span style="color:${l.pres < l.plan * 0.8 ? 'var(--bad)' : 'inherit'}">${l.pres}</span>` }], d.lab) + `<p class="sm" style="margin:8px 0 0">Total present <b>${d.lab.reduce((s, l) => s + l.pres, 0)}</b> of ${d.lab.reduce((s, l) => s + l.plan, 0)} planned.</p>`) +
    `<div class="grid g2" style="gap:0">${sec('Material received', d.mats.length ? d.mats.map(m => `<div class="sm">${e(m.i)} — ${m.q} ${m.u} (${e(m.s)})</div>`).join('') : '<span class="sm">Nil</span>')}${sec('Material short / needed in 3 days', `<span class="sm">${e(d.short)}</span>`)}${sec('Equipment', `<span class="sm">${e(d.equip)}</span>`)}${sec('Checks & tests done', `<span class="sm">${e(d.tests || 'Nil')}</span>`)}${sec('Safety – incidents / near-misses', `<span class="sm" style="color:${d.safety !== 'Nil' ? 'var(--warn)' : 'inherit'}">${e(d.safety)}</span>`)}${sec('Drawings received / awaited · CRs', `<span class="sm">${e(d.drawings)}${d.crs ? ' · ' + e(d.crs) : ''}</span>`)}</div>` +
    dprIssueSec(d) + sec('Hindrances & escalations', `<span class="sm">${e(d.hind || 'Nil')}</span>`) + sec('Plan for tomorrow', `<span class="sm">${e(d.tomorrow)}</span>`) + photoSec(d), ['Site Engineer – ' + e(d.se), 'Reviewed by PM – Civil (7:00 pm)', 'Forwarded to MD & PMC']);
}
function weeklySheet(p, we) {
  const ds = weekDprs(p.id, we); const prevPlan = planPct(p, addDays(we, -7)), plan = planPct(p, we), act = actPct(p, we) ?? p.act, actPrev = actPct(p, addDays(we, -7));
  const agg = {}; ds.forEach(d => d.acts.forEach(a => { const k = a.n; agg[k] = agg[k] || { n: a.n, loc: a.loc, u: a.u, plan: 0, act: 0 }; agg[k].plan += a.plan; agg[k].act += a.act; }));
  const md = ds.reduce((s, d) => s + d.lab.reduce((a, l) => a + l.pres, 0), 0); const inc = ds.filter(d => d.safety !== 'Nil');
  const acts = S.acts[p.id] || []; const ms = acts.filter(a => a.crit && a.pc < 100).slice(0, 5);
  return sheet('D-11', 'Weekly Progress Report', [['Project', e(p.code + ' · ' + p.short)], ['Week ending', fd(we)], ['Report no.', 'WPR-' + p.code + '-' + we.slice(5).replace('-', '')], ['Prepared by', 'PM – Civil · due Mon 11 am']],
    sec('Overall progress', `<div class="grid g4" style="gap:12px">${kpi('Planned %', plan.toFixed(1) + '%', '+' + (plan - prevPlan).toFixed(1) + ' this week')}${kpi('Actual %', act.toFixed(1) + '%', '+' + (act - actPrev).toFixed(1) + ' this week')}${kpi('Variance', (act - plan).toFixed(1) + '%', act - plan < -5 ? 'behind plan' : 'within tolerance', act - plan < -5 ? 'bad' : 'warn')}${kpi('DPRs received', ds.length + ' / 6', ds.length < 6 ? 'missing days flagged' : 'complete', ds.length < 6 ? 'bad' : 'good')}</div><div style="margin-top:12px">${scurve(p, 760, 220)}</div>`) +
    sec('Milestones – baseline vs forecast', table([{ t: 'Milestone / critical activity', f: a => `${a.id} ${e(a.n)}` }, { t: 'Baseline', f: a => fd(a.bf) }, { t: 'Forecast', f: a => fd(a.af) }, { t: 'Status / remarks', f: a => { const d = diff(a.bf, a.af); return d > 3 ? pill('+' + d + ' days – recovery plan', d > 20 ? 'bad' : 'warn') : pill('On time', 'good'); } }], ms)) +
    sec('Work done this week', table([{ t: 'Activity', k: 'n' }, { t: 'Location', k: 'loc' }, { t: 'Planned', num: 1, f: a => a.plan.toFixed(0) + ' ' + a.u }, { t: 'Done', num: 1, f: a => `<b>${a.act.toFixed(0)}</b> ${a.u}` }, { t: '% of plan', num: 1, f: a => `<span style="color:${a.act / a.plan < 0.8 ? 'var(--bad)' : 'inherit'}">${pct(a.act / a.plan * 100)}</span>` }], Object.values(agg))) +
    weeklyWbsSec(p, we) + weeklyPhotos(p, we) + sec('Plan for next week (from 2-week look-ahead, D-06)', table([{ t: 'Activity', k: 'act' }, { t: 'Location', k: 'loc' }, { t: 'Start', f: r => fds(r.ps) }, { t: 'Finish', f: r => fds(r.pf) }, { t: 'Constraint', k: 'con' }], S.lookahead.filter(r => r.pid === p.id))) +
    sec('Issues / hindrances', table([{ t: 'Issue', k: 'h' }, { t: 'Impact', k: 'act' }, { t: 'Action / by whom', f: r => e(r.party) + (r.to ? ' · cleared ' + fds(r.to) : ' · open') }], S.hindrances.filter(h => h.pid === p.id && (!h.to || h.to >= addDays(we, -6))))) +
    `<div class="grid g3" style="gap:0">${sec('Drawings / RFIs pending', `<span class="sm">${S.rfis.filter(r => r.pid === p.id && r.status === 'Open').map(r => e(r.id)).join(', ') || 'Nil'}</span>`)}${sec('CRs pending', `<span class="sm">${S.crs.filter(r => r.pid === p.id && !/Approved|Closed/.test(r.status)).map(r => e(r.id) + ' (' + e(r.status) + ')').join('<br>') || 'Nil'}</span>`)}${sec('Safety', `<span class="sm">${md.toLocaleString('en-IN')} man-days · ${inc.length ? inc.map(d => e(d.safety.split(':')[0])).join(', ') : 'no incidents'} · photos ${ds.reduce((s, d) => s + d.photos, 0)}</span>`)}</div>`,
    ['PM – Civil', 'Checked by PMC', 'MD review (Monday)']);
}
/* report periods counted back from today: weeks end on Saturday; months run up to the current one (to date) */
const FULL_MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = m => FULL_MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
const monthEnd = m => m === TODAY.slice(0, 7) ? TODAY : iso(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)));
function repWeeks(n = 8) { let d = TODAY; while (dow(d) !== 6) d = addDays(d, -1); return Array.from({ length: n }, (_, i) => addDays(d, -7 * i)); }
function repMonths(n = 6) { const out = []; let y = +TODAY.slice(0, 4), mo = +TODAY.slice(5, 7); for (let i = 0; i < n; i++) { out.push(y + '-' + String(mo).padStart(2, '0')); if (--mo === 0) { mo = 12; y--; } } return out; }
function mis(p, m) {
  const mEnd = monthEnd(m); const mName = monthName(m) + (m === TODAY.slice(0, 7) ? ' (to ' + fds(TODAY) + ')' : '');
  const bud = S.budget[p.id] || []; const B = bud.reduce((s, r) => s + r[1], 0), Ac = bud.reduce((s, r) => s + r[3], 0), Co = bud.reduce((s, r) => s + r[2], 0); const fac = bud.reduce((s, r) => s + ((S.fac[p.id] || {})[r[0]] ?? r[1]), 0);
  const bills = S.clientBills.filter(b => b.pid === p.id); const billM = bills.filter(b => b.sub.startsWith(m)); const recM = bills.filter(b => b.rec && b.rec.startsWith(m));
  const ncrM = S.ncrs.filter(n => n.pid === p.id && n.date.startsWith(m)); const sf = S.safety[p.id] || {}; const rev = p.value + p.vars;
  const pl = planPct(p, mEnd), ac = actPct(p, mEnd);
  const decisions = S.approvals.filter(a => a.pid === p.id && a.status === 'Pending' && approvalRole(a) === 'MD');
  const iss = alerts().filter(a => a.pid === p.id && a.sev !== 'medium').slice(0, 6);
  return sheet('D-40', 'Monthly Project MIS', [['Project', e(p.code + ' · ' + p.short)], ['Month', mName], ['Client', e(p.client)], ['Prepared by', 'PM – Commercial · by 5th, presented 7th']],
    sec('Contract summary', `<div class="grid g4" style="gap:12px">${kpi('Contract value', inr(p.value))}${kpi('Approved variations', inr(p.vars))}${kpi('Revised value', inr(rev))}${kpi('Handover (contract / forecast)', fds(p.end) + ' / ' + fds(p.fend), p.fend > p.end ? '+' + diff(p.end, p.fend) + ' days' : 'on time', p.fend > p.end ? 'warn' : 'good')}</div>`) +
    sec('Key measures – plan vs actual', table([{ t: 'Measure', k: 0 }, { t: 'Plan', num: 1, k: 1 }, { t: 'Actual', num: 1, k: 2 }, { t: 'Variance', num: 1, f: r => `<b style="color:${r[4] ? 'var(--bad)' : 'inherit'}">${r[3]}</b>` }, { t: 'Remarks', k: 5 }], [
      ['Physical progress (cumulative)', pl.toFixed(1) + '%', ac.toFixed(1) + '%', (ac - pl).toFixed(1) + '%', ac - pl < -3, 'S-curve below plan from frame cycle delays'],
      ['Billing this month', inr(rev * 0.07), inr(billM.reduce((s, b) => s + b.amt, 0)), inr(billM.reduce((s, b) => s + b.amt, 0) - rev * 0.07), billM.reduce((s, b) => s + b.amt, 0) < rev * 0.07, billM.map(b => b.id).join(', ') || 'No bill this month'],
      ['Collection this month', inr(billM.reduce((s, b) => s + b.certAmt, 0) * 0.9), inr(recM.reduce((s, b) => s + b.recAmt, 0)), '', false, recM.map(b => b.id + ' received ' + fds(b.rec)).join(', ') || '—'],
      ['Cost – actual to date vs budget', inr(B * pl / 100), inr(Ac), inr(B * pl / 100 - Ac), Ac > B * pl / 100, 'Committed ' + inr(Co)],
      ['Forecast at completion', inr(B), inr(fac), inr(B - fac), fac > B, p.ent === 'EPC' ? 'Forecast margin ' + pct((rev - fac) / rev * 100, 1) + ' vs ' + p.margin + '% at costing' : 'Own capital'],
      ['NCRs raised / closed', '—', ncrM.length + ' / ' + ncrM.filter(n => n.closed).length, '', ncrM.some(n => !n.closed && openNcrAge(n) > 7), 'Rework ' + inr(ncrM.reduce((s, n) => s + n.cost, 0))],
      ['Safety – LTI / near-miss / first aid', '0 / – / –', (sf.lti ?? 0) + ' / ' + (sf.nm ?? 0) + ' / ' + (sf.fa ?? 0), '', false, (sf.manDays || 0).toLocaleString('en-IN') + ' man-days · ' + (sf.safeDays || 0) + ' safe days'],
    ])) +
    sec('Cost by head (D-04)', table([{ t: 'Cost head', k: 0 }, { t: 'Budget', num: 1, f: r => inr(r[1]) }, { t: 'Actual', num: 1, f: r => inr(r[3]) }, { t: 'Committed', num: 1, f: r => inr(r[2]) }, { t: '% spent', num: 1, f: r => pct((r[2] + r[3]) / r[1] * 100) }], bud)) +
    sec('Issues', table([{ t: 'Issue', k: 'm' }, { t: 'Rule', f: a => `<span class="sm">${e(a.r)}</span>` }, { t: 'Owner', k: 'to' }], iss, { empty: 'No major issues.' })) +
    sec('Decisions needed from MD', decisions.length ? `<ol class="sm" style="margin:0;padding-left:18px">${decisions.map(a => `<li><b>${e(a.t)}</b>${a.amt ? ' – ' + inr(a.amt) : ''} <span class="muted">(${e(a.ref)})</span></li>`).join('')}</ol>` : '<span class="sm">None this month.</span>'),
    ['PM – Commercial', 'PM – Civil · PMC', 'MD (monthly review, 7th)']);
}
function portfolioMis() {
  const ps = projs();
  return sheet('D-40 / D-07', 'Portfolio MIS – all projects', [['Month', monthName(TODAY.slice(0, 7)) + ' (to date)'], ['Account', ACCT[S.ent].n], ['Projects', ps.length], ['Compiled by', 'PMC']],
    sec('Project status', table([{ t: 'Project', f: p => `<b>${e(p.short)}</b><div class="code">${p.code}</div>` }, { t: 'Stage', f: p => e(p.ent === 'INH' ? STAGES[p.stage].inh : STAGES[p.stage].t) }, { t: 'Value', num: 1, f: p => inr(p.value + p.vars) }, { t: 'Plan / actual', num: 1, f: p => p.plan + '% / ' + p.act + '%' }, { t: 'Handover', f: p => fds(p.fend) + (p.fend > p.end ? ` <span style="color:var(--bad)">+${diff(p.end, p.fend)}d</span>` : '') }, { t: 'Receivable', num: 1, f: p => inr(S.clientBills.filter(b => b.pid === p.id).reduce((s, b) => s + Math.max(0, b.certAmt - b.recAmt), 0)) }, { t: 'Open NCR / RFI', num: 1, f: p => S.ncrs.filter(n => n.pid === p.id && !n.closed).length + ' / ' + S.rfis.filter(n => n.pid === p.id && n.status === 'Open').length }, { t: 'G/A/R', f: p => `<span class="rag ${rag(p)}"></span>` }], ps)) +
    sec('Escalations for MD', table([{ t: 'Project', f: a => e(a.pid ? pname(a.pid) : 'Pre-construction') }, { t: 'Issue', k: 'm' }, { t: 'Source', f: a => code(a.doc) }], alerts().filter(a => a.to === 'MD'))) +
    sec('Approvals waiting for MD', pendingList(pendingFor('MD'))), ['PMC', 'PM – Civil / PM – Commercial', 'MD']);
}
function kraSheet() {
  const ds = byP(S.dprs).filter(d => d.date >= '2026-11-01'); const onTime = ds.filter(d => d.sub <= '18:30').length;
  const ncr = byP(S.ncrs); const ncrOk = ncr.filter(n => n.closed && openNcrAge(n) <= 7).length; const rf = byP(S.rfis).filter(r => r.rep); const rfOk = rf.filter(r => workDaysBetween(r.date, r.rep) <= 2).length;
  const sf = Object.entries(S.safety).filter(([k]) => entOk(P(k))); const tb = sf.reduce((s, [, v]) => s + v.toolbox, 0), tbd = sf.reduce((s, [, v]) => s + v.toolboxDue, 0);
  const ind = [['DPR received by 6:30 pm', 95, onTime / ds.length * 100], ['NCRs closed within 7 days', 90, ncr.length ? ncrOk / ncr.length * 100 : 100], ['RFIs replied within 2 working days', 90, rf.length ? rfOk / rf.length * 100 : 100], ['Toolbox talks held', 100, tb / tbd * 100], ['Client bills submitted by 25th', 100, 100], ['Weekly reports by Monday 11 am', 100, 75]];
  const kra = [['R. Deshmukh', 'PM – Civil', [['Schedule adherence', 30, 3], ['Quality – NCR closure', 25, 3], ['Report discipline', 20, 4], ['Safety', 25, 4]]], ['N. Agrawal', 'PM – Commercial', [['Billing by 25th', 30, 5], ['Collections ≤ 30 days', 30, 3], ['Quotes by target date', 20, 3], ['Budget vs actual on time', 20, 4]]], ['A. Kulkarni', 'Site Engineer', [['DPR on time', 30, 4], ['Checklists before cover', 30, 4], ['Material indent 7 days ahead', 20, 3], ['Hindrance logging', 20, 5]]], ['T. Gajbhiye', 'Site Engineer', [['DPR on time', 30, 1], ['Checklists before cover', 30, 2], ['Material indent 7 days ahead', 20, 2], ['Hindrance logging', 20, 4]]]];
  return sheet('D-44', 'Monthly Compliance & KRA Scorecard', [['Month', monthName(TODAY.slice(0, 7)) + ' (to date)'], ['Compiled by', 'PMC'], ['Data by', '3rd · scores by 5th'], ['Review', 'MD, 7th']],
    sec('Compliance indicators', table([{ t: 'Indicator', k: 0 }, { t: 'Target', num: 1, f: r => r[1] + '%' }, { t: 'Actual', num: 1, f: r => `<b style="color:${r[2] < r[1] ? 'var(--bad)' : 'var(--good)'}">${r[2].toFixed(0)}%</b>` }, { t: '', f: r => `<div style="min-width:120px">${bar(r[2], r[1])}</div>` }], ind)) +
    sec('KRA scores (0–5, weighted to 100)', table([{ t: 'Employee', f: r => `<b>${r[0]}</b><div class="sm muted">${r[1]}</div>` }, { t: 'KRAs (weight · score)', f: r => r[2].map(k => `<div class="sm">${k[0]} · ${k[1]}% · <b>${k[2]}</b></div>`).join('') }, { t: 'Weighted score', num: 1, f: r => { const s = r[2].reduce((a, k) => a + k[1] * k[2] / 5, 0); return `<b style="font-size:16px;color:${s < 55 ? 'var(--bad)' : s < 70 ? 'var(--warn)' : 'var(--good)'}">${s.toFixed(0)}</b>`; } }, { t: 'Comment', f: r => { const s = r[2].reduce((a, k) => a + k[1] * k[2] / 5, 0); return `<span class="sm">${s < 55 ? 'Below 55 → formal improvement plan' : s < 70 ? 'Watch – two months below 70 triggers improvement plan' : 'Good'}</span>`; } }], kra)), ['PMC', 'PM – Civil', 'MD']);
}
function safetySheet(p) { const s = S.safety[p.id]; if (!s) return '<div class="empty">No safety data.</div>';
  return sheet('S-09', 'Monthly Safety Report', [['Project', e(p.short)], ['Month', monthName(TODAY.slice(0, 7)) + ' (to date)'], ['Prepared by', 'Safety Supervisor'], ['Due', '3rd of next month']],
    sec('Measures', table([{ t: 'Measure', k: 0 }, { t: 'This month', num: 1, k: 1 }, { t: 'Year to date', num: 1, k: 2 }], [['Man-days worked', s.manDays.toLocaleString('en-IN'), s.ytdManDays.toLocaleString('en-IN')], ['Lost-time injuries', s.lti, 0], ['Near-misses', s.nm, s.nm + 3], ['First-aid cases', s.fa, s.fa + 6], ['Workers inducted (S-01)', s.inducted, s.inducted * 9], ['Toolbox talks held / due', s.toolbox + ' / ' + s.toolboxDue, '—'], ['Permits issued (S-05)', s.permits * 9, s.permits * 70], ['Safe days since last LTI', s.safeDays, '—']])) +
    sec('Main issues and actions', table([{ t: 'Issue', k: 'd' }, { t: 'Action', k: 'ca' }], S.incidents.filter(i => i.pid === p.id), { empty: 'No incidents this month.' }) + s.inspNotOk.map(x => `<p class="sm">Open inspection item: <b>${e(x.item)}</b> (${x.days} days)</p>`).join('')) + sec('Focus for next month', '<span class="sm">Edge protection & toe boards on all slab peripheries; ELCB on every DB; PPE audit at bar-bending yard.</span>'), ['Safety Supervisor', 'Site Engineer', 'PM – Civil']);
}

/* ---------- SOP library & documents ---------- */
const sopEntCur = () => (S.sopEnt && S.sopEntSel === S.ent) ? S.sopEnt : (S.ent === 'INH' ? 'INH' : 'EPC');   /* the signed-in company, unless a tab was picked while signed in to it (UX review, 14 Dec 2026) */
V.sops = () => {
  const ent = sopEntCur(); const q = (S.sopQ || '').toLowerCase();
  const wfs = SOP.workflows.filter(w => w.ent === ent && (!q || JSON.stringify(w).toLowerCase().includes(q)));
  return head('SOP library', `${SOP.workflows.length} workflows and ${SOP.workflows.reduce((s, w) => s + w.sops.length, 0)} SOPs from the Construction Management Workflow & SOP Manual, plus the Delegation of Authority that drives every approval rule.`, `<input type="text" id="sopq" placeholder="Search SOPs…" value="${e(S.sopQ || '')}" data-bind="sopQ" style="width:200px">`) +
    `<div class="tabs"><button class="${ent === 'EPC' ? 'on' : ''}" data-act="sopEnt" data-v="EPC">Part B · Matri Globe Turnkey (EPC) · 12</button><button class="${ent === 'INH' ? 'on' : ''}" data-act="sopEnt" data-v="INH">Part A · Vardan Buildcon (In-house) · 11</button><button class="${ent === 'DOA' ? 'on' : ''}" data-act="sopEnt" data-v="DOA">Delegation of Authority</button></div>` +
    (ent === 'DOA' ? doaView() : wfs.map(w => card(`<span class="code">WF ${w.n}</span> ${e(w.title)}`, `<p class="muted" style="margin:0 0 10px">${e(w.purpose)}</p><div class="flow">${w.flow.map(f => `<span>${e(f)}</span>`).join('')}</div><dl class="kv" style="margin-top:12px"><dt>Responsibility</dt><dd>${e(w.resp)}</dd><dt>Approval</dt><dd>${e(w.approval)}</dd><dt>Key documents</dt><dd>${e(w.docs)}</dd></dl><div class="row" style="margin-top:12px">${w.sops.map(s => `<button class="btn sm" data-act="sop" data-ent="${w.ent}" data-n="${w.n}" data-s="${e(s.name)}">${e(s.name)} →</button>`).join('')}</div>`)).join(''));
};
function doaView() {
  const f = [['minMargin', 'Minimum net margin on costing (%)', 'Below this → MD approval (Costing & Margin Approval SOP)'], ['contractMD', 'Contract / work order value needing MD (₹)', 'Contract award above threshold → MD'], ['raBillMD', 'Contractor RA bill payment needing MD (₹)', 'Accounts up to threshold, MD above'], ['apReason', 'Approval needing a written reason (₹)', 'Approving anything of this value or more asks the approver to write why (usability review)'], ['variationMD', 'Variation value needing MD (₹)', 'Project Planning Head up to threshold'], ['compStmt', 'Order value needing comparative statement (₹)', 'D-20: 3 quotes for every order above'], ['indentTol', 'Indent over BOQ balance tolerance (%)', 'Above → Project Planning Head'], ['scheduleSlipMD', 'Schedule slippage needing MD (%)', 'Execution Schedule (WBS) SOP'], ['stockTol', 'Stock difference tolerance (%)', 'D-23: over → PM – Civil investigates'], ['retention', 'Retention on contractor bills (%)', 'Released after DLP'], ['advRecovery', 'Mobilization advance recovery (%)', 'Per running bill'], ['tds', 'TDS on contractor bills (%)', 'As applicable']];
  const can = S.role === 'MD';   /* read-only for everyone except the MD (UX review, 14 Dec 2026); the company server also accepts a change only from the administrator */
  return card('Delegation of Authority – approval thresholds', `${rule(can ? 'Only the MD can change these limits. A change applies at once to every rule, alert and approval route.' : 'Set by the MD. You can read the limits that apply to you here; only the MD can change them.')}<div class="form" style="margin-top:14px">${f.map(([k, l, h]) => `<div class="f"><label for="doa-${k}">${l}</label><input id="doa-${k}" type="number" value="${S.doa[k] ?? DOA_DEFAULT[k]}" ${can ? `data-bind="doa.${k}"` : 'disabled'}><span class="hint">${h}</span></div>`).join('')}</div>`);
}
V.documents = () => {
  const q = (S.docQ || '').toLowerCase(); const groups = {}; SOP.docs.filter(d => !q || (d.code + d.name + d.owner).toLowerCase().includes(q)).forEach(d => (groups[d.owner] = groups[d.owner] || []).push(d));
  return head('Document register', `All ${SOP.docs.length} project documents from Document SOPs MIPL/OPS/SOP-04, grouped by owner. Each opens its step-by-step SOP: who does what and by when, what to record, escalation and control points.`, `<input type="text" id="docq" placeholder="Search D-08, snag, bill…" value="${e(S.docQ || '')}" data-bind="docQ" style="width:220px">`) +
    rule('File naming: <b>ProjectCode_DocCode_Date_Rev</b> (e.g. VB_D08_2026-11-07_R0), saved in the project folder the same day. The PMC keeps the master copy of every SOP.') +
    Object.entries(groups).map(([o, ds]) => card(e(o) + ` <span class="code">${ds.length} documents</span>`, table([{ t: 'Code', f: d => docLink(d.code) }, { t: 'Document', f: d => `<b>${e(d.name)}</b><div class="sm muted">${e(d.purpose)}</div>` }, { t: 'Checked by', k: 'checker' }, { t: 'Frequency / due', k: 'freq' }, { t: 'In this system', f: d => DOCROUTE[d.code.slice(0, 4)] ? `<a class="btn sm" href="#${DOCROUTE[d.code.slice(0, 4)]}">${TITLES[DOCROUTE[d.code.slice(0, 4)]]}</a>` : '' }], ds, { click: d => `data-act="doc" data-code="${d.code}"` }), '', true)).join('');
};
const DOCROUTE = { 'D-01': 'precon', 'D-02': 'precon', 'D-03': 'cost', 'D-04': 'cost', 'D-05': 'schedule', 'D-06': 'schedule', 'D-07': 'schedule', 'D-08': 'diary', 'D-09': 'labour', 'D-10': 'diary', 'D-11': 'reports', 'D-12': 'reports', 'D-13': 'approvals', 'D-14': 'reports', 'D-15': 'changes', 'D-16': 'changes', 'D-17': 'diary', 'D-18': 'changes', 'D-19': 'procurement', 'D-20': 'precon', 'D-21': 'procurement', 'D-22': 'procurement', 'D-23': 'procurement', 'D-24': 'procurement', 'D-25': 'quality', 'D-26': 'quality', 'D-27': 'quality', 'D-28': 'quality', 'D-29': 'billing', 'D-30': 'billing', 'D-31': 'billing', 'D-32': 'billing', 'D-33': 'changes', 'D-34': 'billing', 'D-35': 'billing', 'D-36': 'changes', 'D-37': 'changes', 'D-38': 'changes', 'D-39': 'changes', 'D-40': 'reports', 'D-41': 'alerts', 'D-42': 'alerts', 'D-43': 'handover', 'D-44': 'reports', 'D-45': 'handover', 'D-46': 'handover', 'S-01': 'safety', 'S-02': 'safety', 'S-03': 'safety', 'S-04': 'safety', 'S-05': 'safety', 'S-06': 'safety', 'S-07': 'safety', 'S-08': 'safety', 'S-09': 'reports', 'S-10': 'labour' };

function preconINH() {
  const ps = projs().filter(p => p.stage <= 5); const cs = S.cs.filter(c => entOk(P(c.pid)));
  return head('Pre-construction', 'In-house development path for Vardan Buildcon: project concept & DPR → design approval → BOQ & tendering → statutory approvals & RERA → contractor award (Part A, Workflows 1, 2 and 10).') +
    `<div class="kpis">${kpi('Projects in pre-construction', ps.length, ps.map(p => p.short).join(', ') || '—')}${kpi('Budget under approval', inr(ps.reduce((s, p) => s + p.value, 0)), 'capital outlay')}${kpi('Comparative statements', cs.length, 'min. 3 bids per award (D-20)')}${kpi('Open pre-construction tasks', S.tasks.filter(t => ps.some(p => p.id === t.pid) && t.status !== 'Done').length, 'see Task manager')}</div>` +
    (ps.map(p => card(`${e(p.name)} <span class="code">${p.code}</span>`, `<div class="minilife" style="margin-bottom:10px">${STAGES.map((s, i) => `<i class="${i < p.stage ? 'd' : i === p.stage ? 'c' : ''}"></i>`).join('')}</div><dl class="kv"><dt>Current stage</dt><dd><b>${String(p.stage + 1).padStart(2, '0')} ${e(STAGES[p.stage].inh)}</b></dd><dt>Stage gate</dt><dd>${e(STAGES[p.stage].inhGate)}</dd><dt>Scope</dt><dd>${e(p.scope)} · ${e(p.loc)}</dd><dt>Budget</dt><dd>${inr(p.value)}</dd><dt>Planned start</dt><dd>${fd(p.start)}</dd><dt>WBS</dt><dd>${S.wbs[p.id] ? e(S.wbs[p.id].tname) : 'Not assigned yet'}</dd></dl>`, `<a class="btn sm pri" href="#project-${p.id.toLowerCase()}">Open project</a>`)).join('') || card('Pre-construction', '<div class="empty">No projects in pre-construction.</div>')) +
    card('Comparative statements for contractor / vendor award ' + code('D-20'), table([{ t: 'CS', f: c => code(c.id) }, { t: 'Project', f: c => e(pname(c.pid)) }, { t: 'Item', k: 'item' }, { t: 'Bidders', f: c => c.quotes.map(q => `${e(q[0])} ₹${q[1].toLocaleString('en-IN')}`).join('<br>') }, { t: 'Recommended', k: 'rec' }, { t: 'Approved by', f: c => pill(c.appr, 'info') }], cs), '', true);
}
