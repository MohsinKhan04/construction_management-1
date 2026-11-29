/* ================= extension hooks shared by the new modules ================= */
var DECIDE_HOOKS = [], ALERT_HOOKS = [];
const nid = (pre, arr, base = 1) => pre + String(base + arr.length).padStart(3, '0');
const tsNow = () => TODAY + ' ' + nowHM();
const whoNow = () => PEOPLE[S.role] + ' (' + S.role + ')';
function newApproval(o) { const id = 'AP-' + (1100 + S.approvals.length); S.approvals.unshift(Object.assign({ id, status: 'Pending', on: TODAY, at: tsNow(), from: whoNow(), due: addDays(TODAY, 2), amt: null }, o)); return id; }
const optsOf = (arr, v) => arr.map(o => Array.isArray(o) ? `<option value="${e(o[0])}" ${o[0] === v ? 'selected' : ''}>${e(o[1])}</option>` : `<option ${o === v ? 'selected' : ''}>${e(o)}</option>`).join('');
const tabsHtml = (cur, list, act) => `<div class="tabs">${list.map(([k, t]) => `<button class="${cur === k ? 'on' : ''}" data-act="${act}" data-v="${k}">${t}</button>`).join('')}</div>`;
const projOpts = (f = () => true) => projs().filter(f).map(p => [p.id, p.code + ' · ' + p.short]);

/* ================= Schedule: resource & cost loading, S-curve (EVM), crew histogram ================= */
const RES_RULES = [[/mobili|site setup/i, 10, 'JCB, site office', 0.4], [/excavat|earthwork|pcc/i, 18, 'Excavator, 4 tippers', 0.8], [/raft|footing|foundation|pile/i, 32, 'Transit mixers, concrete pump', 1.3], [/frame|slab|column|superstructure|rcc|structure|peb|erection/i, 42, 'Tower crane, transit mixers, pump', 1.6], [/masonry|block/i, 34, 'Mixer, material hoist', 0.9], [/plaster/i, 28, 'Mixer, material hoist', 0.7], [/mep|electric|plumb|hvac|gas|fire/i, 22, 'Chain blocks, welding sets', 1.4], [/finish|tile|floor|paint|joinery|ceiling|furniture|fit/i, 26, 'Cutting tools, scaffolding', 1.0], [/external|road|landscap|amenit/i, 20, 'Roller, JCB', 0.6], [/handover|snag|test|commission|oc\b/i, 12, 'Testing kits', 0.3]];
function resInit() {
  S.actRes = S.actRes || {};
  Object.entries(S.acts).forEach(([pid, acts]) => {
    if (S.actRes[pid]) return; const rows = S.budget[pid] || []; const bac = rows.filter(r => !/contingency/i.test(r[0])).reduce((s, r) => s + r[1], 0) || (P(pid).value * 0.85);
    const w = acts.map(a => { if (a.ms) return 0; const r = RES_RULES.find(x => x[0].test(a.n)) || [null, 20, 'General tools', 1]; return Math.max(1, diff(a.bs, a.bf)) * r[3]; }); const tw = w.reduce((s, x) => s + x, 0) || 1;
    S.actRes[pid] = {}; acts.forEach((a, i) => { const r = RES_RULES.find(x => x[0].test(a.n)) || [null, 20, 'General tools', 1]; S.actRes[pid][a.id] = { lab: a.ms ? 0 : r[1], eq: a.ms ? '' : r[2], cost: Math.round(bac * w[i] / tw / 1000) * 1000 }; });
  });
}
const clamp01 = v => Math.max(0, Math.min(1, v));
function evmSeries(pid) {
  resInit(); const acts = S.acts[pid], R = S.actRes[pid]; const start = acts.reduce((m, a) => a.bs < m ? a.bs : m, acts[0].bs);
  const end = acts.reduce((m, a) => { const f = a.af > a.bf ? a.af : a.bf; return f > m ? f : m; }, start);
  const evAt = (a, t) => { if (!a.as || t < a.as) return 0; const fin = a.pc >= 100 && a.af ? a.af : TODAY; const span = Math.max(1, diff(a.as, fin)); return clamp01(diff(a.as, t) / span) * (a.pc / 100); };
  const pvAt = (a, t) => clamp01(diff(a.bs, t) / Math.max(1, diff(a.bs, a.bf)));
  const bac = acts.reduce((s, a) => s + ((R[a.id] || {}).cost || 0), 0) || 1;
  const ev0 = acts.reduce((s, a) => s + (R[a.id].cost || 0) * evAt(a, TODAY), 0);
  const acTot = (S.budget[pid] || []).reduce((s, r) => s + r[3], 0) || ev0; const ratio = ev0 ? acTot / ev0 : 1;
  const pts = []; for (let t = start; t <= addDays(end, 7); t = addDays(t, 7)) { const pv = acts.reduce((s, a) => s + (R[a.id].cost || 0) * pvAt(a, t), 0); const past = t <= TODAY; const ev = past ? acts.reduce((s, a) => s + (R[a.id].cost || 0) * evAt(a, t), 0) : null; const f = clamp01(diff(start, t) / Math.max(1, diff(start, TODAY))); pts.push({ t, pv, ev, ac: past ? ev * (1 + (ratio - 1) * f) : null }); }
  const pv0 = acts.reduce((s, a) => s + (R[a.id].cost || 0) * pvAt(a, TODAY), 0);
  const spi = pv0 ? ev0 / pv0 : 1, cpi = acTot ? ev0 / acTot : 1;
  return { pts, bac, pv: pv0, ev: ev0, ac: acTot, spi, cpi, eac: bac / (cpi || 1), start, end };
}
function crewSeries(pid) {
  resInit(); const acts = S.acts[pid], R = S.actRes[pid]; const mon = t => addDays(t, -((dow(t) + 6) % 7)); const w0 = addDays(mon(TODAY), -56); const out = [];
  for (let k = 0; k < 13; k++) { const ws = addDays(w0, k * 7), we = addDays(ws, 6); const plan = acts.filter(a => !a.ms && a.bs <= we && a.bf >= ws).reduce((s, a) => s + (R[a.id].lab || 0), 0); const fc = acts.filter(a => !a.ms && a.pc < 100 && (a.as || a.bs) <= we && (a.af || a.bf) >= ws).reduce((s, a) => s + (R[a.id].lab || 0), 0); const ds = S.dprs.filter(d => d.pid === pid && d.date >= ws && d.date <= we); const act = ds.length ? Math.round(ds.reduce((s, d) => s + d.lab.reduce((x, l) => x + l.pres, 0), 0) / ds.length) : null; out.push({ ws, plan, fc, act: ws <= TODAY ? act : null }); }
  return out;
}
const crS = n => (n / 1e7).toFixed(n >= 1e9 ? 0 : 2);
const niceStep = r => { const p = Math.pow(10, Math.floor(Math.log10(r || 1))); const f = r / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
function sCurveSvg(E) {
  const W = 760, H = 300, L = 54, Rm = 92, T = 16, B = 34; const n = E.pts.length; const raw = Math.max(E.bac, E.eac, ...E.pts.map(p => Math.max(p.pv, p.ac || 0))) / 1e7; const stp = niceStep(raw / 4); const max = Math.ceil(raw / stp) * stp * 1e7;
  const x = i => L + i / Math.max(1, n - 1) * (W - L - Rm), y = v => T + (1 - v / max) * (H - T - B);
  const path = k => { let d = '', pen = false; E.pts.forEach((p, i) => { if (p[k] == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[k]).toFixed(1) + ' '; pen = true; }); return d; };
  const ti = E.pts.findIndex(p => p.t > TODAY); const tIdx = ti < 0 ? n - 1 : Math.max(0, ti - 1);
  const ticks = []; for (let v = 0; v <= max + 1; v += stp * 1e7) ticks.push(v); let s = `<svg viewBox="0 0 ${W} ${H}" class="vizsvg" role="img" aria-label="Cost S-curve: planned value, earned value and actual cost">`;
  ticks.forEach(v => { s += `<line x1="${L}" x2="${W - Rm}" y1="${y(v)}" y2="${y(v)}" class="vgrid"/><text x="${L - 8}" y="${y(v) + 4}" class="vtick" text-anchor="end">${+(v / 1e7).toFixed(2)}</text>`; });
  let lastM = ''; E.pts.forEach((p, i) => { const m = p.t.slice(0, 7); if (m !== lastM && (i === 0 || p.t.slice(8) <= '07')) { lastM = m; s += `<text x="${x(i)}" y="${H - 12}" class="vtick" text-anchor="middle">${MON[+p.t.slice(5, 7) - 1]}${p.t.slice(5, 7) === '01' || i === 0 ? ' ' + p.t.slice(2, 4) : ''}</text>`; } });
  s += `<line x1="${x(tIdx)}" x2="${x(tIdx)}" y1="${T}" y2="${H - B}" class="vtoday"/><text x="${x(tIdx) + 4}" y="${T + 10}" class="vtick">Today</text>`;
  [['pv', 1, 'Planned'], ['ev', 2, 'Earned'], ['ac', 3, 'Actual cost']].forEach(([k, c]) => { s += `<path d="${path(k)}" class="vline" style="stroke:var(--series-${c})${k === 'ac' ? ';stroke-dasharray:6 4' : ''}"/>`; });
  const lab = [['pv', 1, 'Planned value', E.pts[n - 1].pv, n - 1], ['ev', 2, 'Earned value', E.pts[tIdx].ev, tIdx], ['ac', 3, 'Actual cost', E.pts[tIdx].ac, tIdx]]; const used = [];
  lab.forEach(([k, c, t, v, i]) => { let yy = y(v); used.forEach(u => { if (Math.abs(u - yy) < 14) yy = u + 14; }); used.push(yy); s += `<circle cx="${x(i)}" cy="${y(v)}" r="4" style="fill:var(--series-${c})" class="vdot"/><text x="${x(i) + 8}" y="${yy + 4}" class="vlab">${t}</text>`; });
  E.pts.forEach((p, i) => { const w = (W - L - Rm) / Math.max(1, n - 1); s += `<rect x="${x(i) - w / 2}" y="${T}" width="${w}" height="${H - T - B}" class="vhit" data-tip="${e(`Week of ${fd(p.t)}|Planned ₹${crS(p.pv)} Cr${p.ev != null ? `|Earned ₹${crS(p.ev)} Cr|Actual ₹${crS(p.ac)} Cr` : '|(future)'}`)}" data-x="${x(i)}"/>`; });
  return s + `<line class="vcross" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/></svg>`;
}
function crewSvg(C) {
  const W = 760, H = 240, L = 44, Rm = 16, T = 14, B = 30; const n = C.length; const max = Math.max(...C.map(c => Math.max(c.plan, c.act || 0, c.fc))) * 1.12 || 10; const bw = (W - L - Rm) / n;
  const x = i => L + i * bw + bw / 2, y = v => T + (1 - v / max) * (H - T - B); let s = `<svg viewBox="0 0 ${W} ${H}" class="vizsvg" role="img" aria-label="Planned vs actual crew per week">`;
  (() => { const st = niceStep(max / 3); const o = []; for (let v = 0; v <= max; v += st) o.push(v); return o; })().forEach(v => { s += `<line x1="${L}" x2="${W - Rm}" y1="${y(v)}" y2="${y(v)}" class="vgrid"/><text x="${L - 6}" y="${y(v) + 4}" class="vtick" text-anchor="end">${v}</text>`; });
  C.forEach((c, i) => { const h = y(0) - y(c.plan); s += `<path d="M${x(i) - bw * 0.3} ${y(0)} V${y(c.plan) + 4} Q${x(i) - bw * 0.3} ${y(c.plan)} ${x(i) - bw * 0.3 + 4} ${y(c.plan)} H${x(i) + bw * 0.3 - 4} Q${x(i) + bw * 0.3} ${y(c.plan)} ${x(i) + bw * 0.3} ${y(c.plan) + 4} V${y(0)} Z" style="fill:var(--series-1);opacity:${c.ws > TODAY ? 0.45 : 0.85}" ${h < 4 ? 'display="none"' : ''}/>`; s += `<text x="${x(i)}" y="${H - 10}" class="vtick" text-anchor="middle">${fds(c.ws)}</text>`; });
  let d = '', pen = false; C.forEach((c, i) => { if (c.act == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i) + ' ' + y(c.act) + ' '; pen = true; }); s += `<path d="${d}" class="vline" style="stroke:var(--series-2)"/>`;
  C.forEach((c, i) => { if (c.act != null) s += `<circle cx="${x(i)}" cy="${y(c.act)}" r="4.5" class="vdot" style="fill:var(--series-2)"/>`; s += `<rect x="${x(i) - bw / 2}" y="${T}" width="${bw}" height="${H - T - B}" class="vhit" data-tip="${e(`Week of ${fd(c.ws)}|Planned crew ${c.plan}/day|Forecast ${c.fc}/day${c.act != null ? `|Actual ${c.act}/day (DPR)` : ''}`)}" data-x="${x(i)}"/>`; });
  return s + `<line class="vcross" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/></svg>`;
}
function resTab(p) {
  const E = evmSeries(p.id), C = crewSeries(p.id), R = S.actRes[p.id]; const acts = S.acts[p.id];
  const tone = v => v >= 0.98 ? 'good' : v >= 0.9 ? 'warn' : 'bad';
  return `<div class="kpis">${kpi('Budget at completion', inr(E.bac), 'cost loaded on the schedule')}${kpi('Planned value to date', inr(E.pv), 'baseline, as of ' + fds(TODAY))}${kpi('Earned value', inr(E.ev), 'budget × % complete')}${kpi('Actual cost', inr(E.ac), 'Cost control actuals (D-04)')}${kpi('SPI', E.spi.toFixed(2), E.spi < 1 ? 'behind schedule' : 'on or ahead', tone(E.spi))}${kpi('CPI', E.cpi.toFixed(2), 'forecast at completion ' + inr(E.eac), tone(E.cpi))}</div>` +
    card(`Cost S-curve · ${e(p.short)} <span class="sm muted">₹ crore</span>`, `<div class="viz" data-viz="1">${sCurveSvg(E)}<div class="vtip" hidden></div></div><div class="vlegend"><span><i style="background:var(--series-1)"></i>Planned value (baseline)</span><span><i style="background:var(--series-2)"></i>Earned value</span><span><i class="dash" style="--c:var(--series-3)"></i>Actual cost (dashed)</span></div><details class="vtable"><summary>Show as table</summary>${table([{ t: 'Week of', f: r => fds(r.t) }, { t: 'Planned ₹ Cr', num: 1, f: r => crS(r.pv) }, { t: 'Earned ₹ Cr', num: 1, f: r => r.ev == null ? '—' : crS(r.ev) }, { t: 'Actual ₹ Cr', num: 1, f: r => r.ac == null ? '—' : crS(r.ac) }], E.pts.filter((r, i) => i % 2 === 0 || r.t <= TODAY && E.pts[i + 1] && E.pts[i + 1].t > TODAY))}</details>`, pill(E.spi < 1 ? 'SPI ' + E.spi.toFixed(2) : 'On plan', tone(E.spi))) +
    card('Crew per week — planned vs actual', `<div class="viz" data-viz="1">${crewSvg(C)}<div class="vtip" hidden></div></div><div class="vlegend"><span><i style="background:var(--series-1)"></i>Planned crew (baseline, nos/day)</span><span><i style="background:var(--series-2)"></i>Actual from DPR attendance</span></div>`) +
    card('Resource & cost loading by activity', table([
      { t: 'Activity', f: a => `<b>${e(a.n)}</b><div class="sm muted">${code(a.id)} ${e(a.loc)}${a.crit ? ' · critical' : ''}</div>` }, { t: 'Baseline', f: a => `<span class="sm">${fds(a.bs)} – ${fds(a.bf)}</span>` },
      { t: 'Crew / day', num: 1, f: a => R[a.id].lab || '—' }, { t: 'Key equipment', f: a => `<span class="sm">${e(R[a.id].eq || '—')}</span>` }, { t: 'Budget', num: 1, f: a => R[a.id].cost ? inr(R[a.id].cost) : '—' },
      { t: 'Done', num: 1, f: a => pct(a.pc) }, { t: 'Earned', num: 1, f: a => R[a.id].cost ? inr(R[a.id].cost * a.pc / 100) : '—' }, { t: '', f: a => a.ms ? pill('Milestone', 'info') : `<button class="btn sm" data-act="resEdit" data-pid="${p.id}" data-id="${a.id}">Edit</button>` },
    ], acts), `<span class="sm muted">Total ${inr(E.bac)} · edits update the S-curve</span>`, true);
}
const _vSchedRes = V.schedule;
V.schedule = () => { const s = _vSchedRes(); if (!S.pf || !S.acts[S.pf]) return s; const tab = S.schTab || 'gantt'; const p = P(S.pf); const i = s.indexOf('<section class="card">'); if (i < 0) return s;
  return s.slice(0, i) + tabsHtml(tab, [['gantt', 'Gantt & look-ahead'], ['res', 'Resources & S-curve']], 'schTab') + (tab === 'res' ? resTab(p) : s.slice(i)); };
/* hover layer for every .viz chart */
document.addEventListener('mousemove', ev => { const h = ev.target.closest && ev.target.closest('.vhit'); document.querySelectorAll('.viz .vtip').forEach(t => { if (!h || !t.parentNode.contains(h)) { t.hidden = true; const c = t.parentNode.querySelector('.vcross'); if (c) c.style.display = 'none'; } }); if (!h) return; const v = h.closest('.viz'); const tip = v.querySelector('.vtip'); const svg = v.querySelector('svg'); const r = svg.getBoundingClientRect(); const sc = r.width / svg.viewBox.baseVal.width; const [t0, ...rest] = h.dataset.tip.split('|'); tip.innerHTML = `<b>${e(t0)}</b>` + rest.map(x => `<div>${e(x)}</div>`).join(''); tip.hidden = false; const cx = +h.dataset.x * sc; tip.style.left = Math.min(r.width - 170, Math.max(0, cx + 12)) + 'px'; tip.style.top = '8px'; const c = v.querySelector('.vcross'); if (c) { c.setAttribute('x1', h.dataset.x); c.setAttribute('x2', h.dataset.x); c.style.display = ''; } });
document.addEventListener('click', ev => { const h = ev.target.closest && ev.target.closest('.vhit'); if (h) { h.dispatchEvent(new MouseEvent('mousemove', { bubbles: true })); } });
Object.assign(ACT15, {
  schTab: d => { S.schTab = d.v; rerender(); },
  resEdit: d => { const a = S.acts[d.pid].find(x => x.id === d.id); const r = S.actRes[d.pid][d.id];
    modal(`Resource & cost loading · ${e(a.n)}`, fields([{ k: 'lab', l: 'Crew per day (nos)', type: 'number', v: r.lab }, { k: 'cost', l: 'Budget cost (₹)', type: 'number', v: r.cost }, { k: 'eq', l: 'Key equipment', v: r.eq, w: 1 }]) + `<p class="sm muted">Baseline ${fd(a.bs)} – ${fd(a.bf)} · ${pct(a.pc)} complete. Planned value spreads the cost evenly across the baseline dates.</p>`, f => { r.lab = +f.lab || 0; r.cost = +f.cost || 0; r.eq = f.eq; log(`Resource loading for ${a.id} ${a.n}: ${r.lab}/day, ${inr(r.cost)}`, d.pid, 'Schedule'); toast('Loading updated — S-curve recalculated'); }, 'Save'); },
});
