/* ================= Project page: tiles open their details, calmer status colours, shorter escalation list (owner, 6 Dec 2026) =================
   - The eight status tiles (Overall, Schedule, Cost, Quality, Safety, Procurement, Cash, Reporting) are buttons; each opens a panel with the
     figures behind its rating, worked out by the same rules as pStatus().
   - The first tile row (value, progress, handover, margin, team) opens the matching project tab.
   - "Escalations on this project" shows the first four; the rest fold under "Show N more". */
const PJ_ESC_SHOW = 4;
statusStrip = function (p) {
  const s = pStatus(p); const t = (k, r, head, sub, big) => `<button type="button" class="stile ${big ? 'big ' : ''}${r}" data-act="pjDim" data-pid="${e(p.id)}" data-k="${k}" aria-label="${e(k)} — show details"><span class="k">${e(k === 'Overall' ? 'Overall status' : k)}</span><b>${head}</b><span>${sub}</span></button>`;
  return `<div class="stiles">${t('Overall', s.overall, p.stage === 9 ? 'In DLP' : ragTxt[s.overall], e(p.ent === 'INH' ? STAGES[p.stage].inh : STAGES[p.stage].t) + ' · ' + p.act + '% done', 1)}${DIMS.map(k => t(k, s.dims[k].r, RAGW[s.dims[k].r], e(s.dims[k].t))).join('')}</div>`;
};
/* Figure tiles open a pop-up on the overview (owner, 6 Dec 2026); closing it leaves the user where they were. Each pop-up has a button to the full tab. */
const PJ_KP = [[/^Contract|budget value/i, 'value', 'commercial'], [/^Physical progress/i, 'progress', 'wbs'], [/^Handover/i, 'handover', 'schedule'], [/^Margin/i, 'margin', 'commercial'], [/^Team/i, 'team', 'team']];
const pjCanMargin = () => canSee('cost');
function pjKpClick(p, html) {
  const box = document.createElement('div'); box.innerHTML = html;
  box.querySelectorAll('.kpi').forEach(k => { const l = (k.querySelector('.l') || k).textContent.trim(); const m = PJ_KP.find(x => x[0].test(l)); if (!m || (m[1] === 'margin' && !pjCanMargin())) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = k.className + ' kgo'; b.innerHTML = k.innerHTML + '<span class="kmore">Details ›</span>';
    Object.assign(b.dataset, { act: 'pjKp', pid: p.id, k: m[1] }); b.setAttribute('aria-label', l + ' — show details'); k.replaceWith(b); });
  return box.innerHTML;
}
function pjEscCard(p) {
  const al = alerts().filter(a => a.pid === p.id); const sev = { critical: 0, high: 1, medium: 2 }; al.sort((x, y) => (sev[x.sev] ?? 3) - (sev[y.sev] ?? 3));
  const first = al.slice(0, PJ_ESC_SHOW).map(alertRow).join(''), rest = al.slice(PJ_ESC_SHOW);
  return card('Escalations on this project' + (al.length ? ' ' + pill(String(al.length), al.some(a => a.sev === 'critical') ? 'bad' : 'warn') : ''),
    al.length ? first + (rest.length ? `<details class="pjmore"><summary>Show ${rest.length} more</summary>${rest.map(alertRow).join('')}</details>` : '') : '<div class="empty">No open escalations.</div>', al.length ? `<a class="btn sm" href="#alerts">All escalations</a>` : '', true);
}
projPage = (orig => (p, P_) => orig(p, Object.assign({}, P_, { KP: pjKpClick(p, P_.KP || ''), ESC: pjEscCard(p) })))(projPage);

/* ---------- details behind each status tile ---------- */
const pjLink = (h, t) => canSee(h.slice(1)) ? `<a class="btn sm" href="${h}">${t}</a>` : '';
const pjFoot = (...b) => { const h = b.filter(Boolean).join(''); return h ? `<div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap">${h}</div>` : ''; };
const pjRag = r => pill(RAGW[r] || r, r === 'R' ? 'bad' : r === 'A' ? 'warn' : r === 'G' ? 'good' : '');
const pjRule = t => `<div class="rule" style="margin-bottom:12px">${t}</div>`;
const PJ_RULES = {
  Overall: '<b>Delayed</b> when the schedule is critical or two areas are critical; <b>At risk</b> when one area is critical or two are at risk.',
  Schedule: '<b>Critical</b> when progress is below 80% of plan (SPI &lt; 0.80) or handover is more than 25 days late; <b>At risk</b> below 95% of plan or more than 7 days late.',
  Cost: '<b>Critical</b> when the forecast at completion is more than 3% over budget; <b>At risk</b> when it is over budget at all.',
  Quality: '<b>Critical</b> when a 28-day cube test failed or two NCRs are open more than 7 days; <b>At risk</b> with one NCR over 7 days or more than one open NCR.',
  Safety: '<b>Critical</b> with a lost-time injury; <b>At risk</b> with an open incident or a site inspection item "Not OK" for 3 days or more.',
  Procurement: '<b>Critical</b> when two or more materials are below re-order level with no open PO; <b>At risk</b> with one such material, or material below re-order level awaiting delivery.',
  Cash: '<b>Critical</b> when a client bill is more than 90 days overdue; <b>At risk</b> more than 30 days overdue.',
  Reporting: '<b>Critical</b> when the DPR is missing 3 or more of the last working days; <b>At risk</b> when one is missing.',
};
function pjDim(pid, k) {
  const p = P(pid); if (!p) return; const s = pStatus(p); const r = k === 'Overall' ? s.overall : s.dims[k].r;
  const title = `${e(p.short)} — ${k === 'Overall' ? 'overall status' : e(k.toLowerCase())}`;
  const top = `<div class="spread" style="margin-bottom:10px"><b style="font-size:16px">${k === 'Overall' ? (p.stage === 9 ? 'In DLP' : ragTxt[s.overall]) : RAGW[r]}</b>${k === 'Overall' ? '' : `<span class="sm muted">${e(s.dims[k].t)}</span>`}</div>` + pjRule(PJ_RULES[k]);
  let body = '';
  if (k === 'Overall') body = table([{ t: 'Area', f: x => `<b>${e(x)}</b>` }, { t: 'Status', f: x => pjRag(s.dims[x].r) }, { t: 'Why', f: x => `<span class="sm">${e(s.dims[x].t)}</span>` }, { t: '', f: x => `<button type="button" class="btn sm" data-act="pjDim" data-pid="${e(pid)}" data-k="${x}">Details</button>` }], DIMS);
  else if (k === 'Schedule') {
    const spi = p.plan ? p.act / p.plan : 1, slip = diff(p.end, p.fend), A = (S.acts[pid] || []).filter(a => !a.ms && a.pc < 100 && diff(a.bf, a.af) > 3).sort((x, y) => diff(y.bf, y.af) - diff(x.bf, x.af));
    body = `<dl class="kv"><dt>Work done</dt><dd>${p.act}% against plan ${p.plan}% (SPI ${spi.toFixed(2)})</dd><dt>Handover — baseline</dt><dd>${fd(p.end)}</dd><dt>Handover — forecast</dt><dd>${fd(p.fend)}${slip > 0 ? ` <b style="color:var(--bad)">(${slip} days late)</b>` : ''}</dd></dl>` +
      `<h4 style="margin:16px 0 8px">Activities finishing more than 3 days late (${A.length})</h4>` + table([{ t: 'Activity', f: a => `<b>${e(a.n)}</b><div class="sm muted">${e(a.id)}${a.crit ? ' · critical path' : ''}</div>` }, { t: 'Baseline finish', f: a => fds(a.bf) }, { t: 'Forecast finish', f: a => fds(a.af) }, { t: 'Late by', num: 1, f: a => `<span style="color:var(--bad);font-weight:600">${diff(a.bf, a.af)} d</span>` }, { t: 'Done', num: 1, f: a => a.pc + '%' }], A, { empty: 'No activity is more than 3 days late.' }) +
      pjFoot(`<button type="button" class="btn sm" data-act="pjTabGo" data-pid="${e(pid)}" data-v="schedule">Open the project schedule</button>`, pjLink('#schedule', 'Schedule & look-ahead'));
  } else if (k === 'Cost') {
    const B = S.budget[pid] || [], F = S.fac[pid] || {}; const rows = B.map(x => ({ h: x[0], b: x[1], c: x[2], a: x[3], f: F[x[0]] ?? x[1] }));
    const T = rows.reduce((o, x) => ({ b: o.b + x.b, f: o.f + x.f, a: o.a + (+x.a || 0) }), { b: 0, f: 0, a: 0 });
    body = table([{ t: 'Cost head', f: x => x.h ? `<b>${e(x.h)}</b>` : '<b>Total</b>' }, { t: 'Budget', num: 1, f: x => inr(x.b) }, { t: 'Actual to date', num: 1, f: x => x.a != null ? inr(+x.a || 0) : '' }, { t: 'Forecast at completion', num: 1, f: x => inr(x.f) }, { t: 'Over / under', num: 1, f: x => { const v = x.f - x.b; return v > 0 ? `<b style="color:var(--bad)">+${inr(v)} (${(v / x.b * 100).toFixed(1)}%)</b>` : v < 0 ? `<span style="color:var(--good)">−${inr(-v)}</span>` : '—'; } }], rows.length ? rows.concat([{ h: '', b: T.b, a: T.a, f: T.f }]) : [], { empty: 'No budget for this project yet.' }) + pjFoot(pjLink('#cost', 'Open cost control'));
  } else if (k === 'Quality') {
    const N = S.ncrs.filter(n => n.pid === pid && !n.closed).sort((x, y) => openNcrAge(y) - openNcrAge(x)), T = S.tests.filter(t => t.pid === pid && t.r28 != null && t.req && t.r28 < t.req);
    body = `<h4 style="margin:0 0 8px">Open NCRs (${N.length})</h4>` + table([{ t: 'NCR', f: n => `<b>${e(n.id)}</b>` }, { t: 'Description', f: n => `<span class="sm">${e(n.d)}</span>` }, { t: 'Severity', f: n => n.sev ? pill(n.sev, n.sev === 'Critical' ? 'bad' : n.sev === 'Major' ? 'warn' : 'info') : '—' }, { t: 'Open for', num: 1, f: n => { const d = openNcrAge(n); return `<span style="${d > 7 ? 'color:var(--bad);font-weight:600' : ''}">${d} days</span>`; } }], N, { empty: 'No open NCR.' }) +
      `<h4 style="margin:16px 0 8px">Failed 28-day cube tests (${T.length})</h4>` + table([{ t: 'Test', f: t => `<b>${e(t.id)}</b><div class="sm muted">${e(t.loc || '')}</div>` }, { t: 'Result', num: 1, f: t => `<b style="color:var(--bad)">${t.r28} N/mm²</b>` }, { t: 'Required', num: 1, f: t => t.req + ' N/mm²' }], T, { empty: 'No failed cube test.' }) + pjFoot(pjLink('#quality', 'Open quality'));
  } else if (k === 'Safety') {
    const sf = S.safety[pid], I = S.incidents.filter(i => i.pid === pid && !i.closed);
    body = (sf ? `<dl class="kv"><dt>Safe days</dt><dd>${sf.safeDays}</dd><dt>Lost-time injuries</dt><dd>${sf.lti ? `<b style="color:var(--bad)">${sf.lti}</b>` : 0}</dd><dt>Permits active</dt><dd>${sf.permits}</dd><dt>Near-misses / first-aid</dt><dd>${sf.nm || 0} / ${sf.fa || 0}</dd></dl>` +
      `<h4 style="margin:16px 0 8px">Inspection items "Not OK"</h4>` + table([{ t: 'Item', f: x => e(x.item) }, { t: 'Days running', num: 1, f: x => `<span style="${x.days >= 3 ? 'color:var(--bad);font-weight:600' : ''}">${x.days}</span>` }], sf.inspNotOk || [], { empty: 'None.' }) : '<div class="empty">No site safety register for this project yet.</div>') +
      `<h4 style="margin:16px 0 8px">Open incidents (${I.length})</h4>` + table([{ t: 'Incident', f: i => `<b>${e(i.id)}</b><div class="sm muted">${fds(i.date)}${i.type ? ' · ' + e(i.type) : ''}</div>` }, { t: 'What happened', f: i => `<span class="sm">${e(i.d || '')}</span>` }], I, { empty: 'No open incident.' }) + pjFoot(pjLink('#safety', 'Open safety'));
  } else if (k === 'Procurement') {
    const M = (S.mm[pid] || []).filter(m => !isDirectMat(m.item, m.unit)).map(m => ({ m, st: bookStock(pid, m.item), po: openPoBal(pid, m.item) })).filter(x => x.st < x.m.min);
    body = table([{ t: 'Material', f: x => `<b>${e(x.m.item)}</b>` }, { t: 'In stock', num: 1, f: x => fq(x.st, x.m.unit) + ' ' + e(x.m.unit) }, { t: 'Re-order level', num: 1, f: x => fq(x.m.min, x.m.unit) + ' ' + e(x.m.unit) }, { t: 'On order (open PO)', num: 1, f: x => x.po > 0 ? fq(x.po, x.m.unit) + ' ' + e(x.m.unit) : '—' }, { t: 'Status', f: x => x.po > 0 ? pill('awaiting delivery', 'warn') : pill('needs a PO', 'bad') }], M, { empty: 'Every material is above its re-order level.' }) + pjFoot(pjLink('#procurement', 'Open procurement & stores'));
  } else if (k === 'Cash') {
    const bills = S.clientBills.filter(b => b.pid === pid).map(b => ({ b, a: ageBand(b) })).filter(x => x.a).sort((x, y) => y.a.d - x.a.d);
    body = (p.ent === 'INH' && !bills.length ? '<div class="empty">Own funding — customer collections are on Sales &amp; CRM and on the dashboard tile "Customer dues".</div>' :
      table([{ t: 'Bill', f: x => `<b>${e(x.b.id)}</b><div class="sm muted">${e(x.b.period || '')}</div>` }, { t: 'Due', f: x => fds(x.b.due) }, { t: 'Outstanding', num: 1, f: x => `<b>${inr(x.a.bal)}</b>` }, { t: 'Status', f: x => x.a.d > 0 ? pill(x.a.d + ' days overdue', x.a.d > 90 ? 'bad' : x.a.d > 30 ? 'warn' : 'info') : pill('not yet due', 'info') }], bills, { empty: 'No bill is outstanding.' })) + pjFoot(pjLink(p.ent === 'INH' ? '#sales' : '#billing', p.ent === 'INH' ? 'Open Sales & CRM' : 'Open billing & collections'));
  } else if (k === 'Reporting') {
    const days = []; let d = addDays(TODAY, -1); while (days.length < 6) { if (dow(d) !== 0 && (!p.start || d >= p.start)) days.push(d); d = addDays(d, -1); if (p.start && d < p.start) break; }
    body = table([{ t: 'Working day', f: x => fd(x) }, { t: 'DPR', f: x => S.dprs.some(r => r.pid === pid && r.date === x) ? pill('Received', 'good') : pill('Missing', 'bad') }], days, { empty: 'No working day yet.' }) + `<p class="sm muted" style="margin:8px 0 0">Site Engineer: ${e(p.se || '—')}. The DPR is due by 6:30 pm the same day.</p>` + pjFoot(pjLink('#diary', 'Open daily site diary'));
  }
  drawer(title, top + body);
}
Object.assign(ACT15, { pjDim: d => { closeOv(); pjDim(d.pid, d.k); }, pjTabGo: d => { closeOv(); ACT15.pTab({ pid: d.pid, v: d.v }); } });

/* ---------- pop-ups behind the figure tiles, and the margin section on Contract & billing ---------- */
const pjTabBtn = (pid, v) => `<button type="button" class="btn sm" data-act="pjTabGo" data-pid="${e(pid)}" data-v="${v}">Open the ${e((PTABS.find(t => t[0] === v) || [, v])[1])} tab</button>`;
const pjPc = (a, b, d = 1) => b ? pct(a / b * 100, d) : '—';
// same figures as Cost control (V.cost): revenue = contract value + approved variations; forecast = FAC per head, else budget
function pjFig(p) {
  const B = S.budget[p.id] || [], F = S.fac[p.id] || {}; const rows = B.map(x => ({ h: x[0], b: x[1], c: +x[2] || 0, a: +x[3] || 0, f: F[x[0]] ?? x[1] }));
  const T = k => rows.reduce((s, r) => s + r[k], 0); return { rows, b: T('b'), c: T('c'), a: T('a'), f: T('f'), rev: p.value + (p.vars || 0) };
}
// a three-column figure table: what · amount · percentage
const pjFigTable = (rows, pctHead, amtHead = 'Amount') => `<div class="tbl"><table><thead><tr><th>Item</th><th class="num">${amtHead}</th><th class="num" data-ml="%">${e(pctHead)}</th></tr></thead><tbody>${rows.map(r => r ? `<tr${r.b ? ' style="font-weight:600"' : ''}><td>${r.l}${r.s ? `<div class="sm muted" style="font-weight:400">${r.s}</div>` : ''}</td><td class="num">${r.v}</td><td class="num"${r.c ? ` style="color:var(--${r.c})"` : ''}>${r.p}</td></tr>` : '').join('')}</tbody></table></div>`;
function pjMarginHtml(p) {
  const F = pjFig(p);
  if (p.ent === 'INH') {
    let sold = '';
    try { crmInit(); const B = (S.bookings || []).filter(b => b.pid === p.id && !b.cancel); if (B.length) sold = `<p class="sm" style="margin:12px 0 0">Sales booked so far: <b>${inr(B.reduce((s, b) => s + (+b.value || 0), 0))}</b> on ${B.length} unit${B.length === 1 ? '' : 's'} (details on Sales &amp; CRM).</p>`; } catch (x) { }
    return pjRule('Own project — there is no contract margin. What protects the return is keeping cost within the approved budget.') + (F.rows.length ? pjFigTable([
      { l: 'Approved cost budget', v: inr(F.b), p: '100%' },
      { l: 'Actual cost to date', v: inr(F.a), p: pjPc(F.a, F.b), s: 'of budget · physical progress ' + p.act + '%' },
      { l: 'Committed (open POs / WOs)', v: inr(F.c), p: pjPc(F.c, F.b) },
      { l: 'Forecast cost at completion', v: inr(F.f), p: pjPc(F.f, F.b), b: 1 },
      { l: F.f > F.b ? 'Forecast over budget' : 'Forecast saving', v: inr(Math.abs(F.f - F.b)), p: pjPc(Math.abs(F.f - F.b), F.b), b: 1, c: F.f > F.b ? 'bad' : 'good' }], 'of budget') : '<div class="empty">No cost budget for this project yet.</div>') + sold + pjOverHeads(F);
  }
  const R = F.rev, costM = p.margin != null ? p.value * p.margin / 100 : null;
  if (!F.rows.length) return pjFigTable([{ l: 'Contract value', s: 'incl. approved variations', v: inr(R), p: '100%' }, costM != null ? { l: 'Margin at costing (estimate)', v: inr(costM), p: pct(p.margin, 1), b: 1 } : null], 'of contract value') + '<div class="empty" style="margin-top:10px">No cost budget for this project yet, so the forecast margin cannot be worked out.</div>';
  const bm = R - F.b, fm = R - F.f, fmP = fm / R * 100, ch = p.margin != null ? fmP - p.margin : null;
  return pjRule('Margin = contract value − cost. The forecast uses the forecast at completion from Cost control; a forecast margin below the costing margin goes to the MD.') + pjFigTable([
    { l: 'Contract value', s: inr(p.value) + ' as awarded' + (p.vars ? ' + ' + inr(p.vars) + ' approved variations' : ''), v: inr(R), p: '100%' },
    costM != null ? { l: 'Margin at costing (estimate)', s: 'as approved with the quotation', v: inr(costM), p: pct(p.margin, 1) } : null,
    { l: 'Budget cost', v: inr(F.b), p: pjPc(F.b, R) },
    { l: 'Budget margin', v: inr(bm), p: pjPc(bm, R), c: bm < 0 ? 'bad' : '' },
    { l: 'Actual cost to date', s: 'physical progress ' + p.act + '%', v: inr(F.a), p: pjPc(F.a, R) },
    { l: 'Committed (open POs / WOs)', v: inr(F.c), p: pjPc(F.c, R) },
    { l: 'Forecast cost at completion', v: inr(F.f), p: pjPc(F.f, R) },
    { l: 'Forecast margin', v: inr(fm), p: pct(fmP, 1), b: 1, c: fm < 0 || (ch != null && ch < 0) ? (fm < 0 ? 'bad' : 'warn') : 'good' },
    ch != null ? { l: 'Change against costing', s: ch < 0 ? 'margin is being eroded' : 'margin is holding', v: inr(fm - (costM || 0)), p: (ch >= 0 ? '+' : '−') + Math.abs(ch).toFixed(1) + ' pts', b: 1, c: ch < 0 ? 'bad' : 'good' } : null
  ], 'of contract value') + pjOverHeads(F, R);
}
function pjOverHeads(F, R) {
  const O = F.rows.filter(r => r.f > r.b).sort((x, y) => (y.f - y.b) - (x.f - x.b)); if (!O.length) return F.rows.length ? '<p class="sm muted" style="margin:12px 0 0">Every cost head is forecast within its budget.</p>' : '';
  return `<h4 style="margin:16px 0 8px">Cost heads forecast over budget (${O.length})</h4>` + table([{ t: 'Cost head', f: r => `<b>${e(r.h)}</b>` }, { t: 'Budget', num: 1, f: r => inr(r.b) }, { t: 'Forecast', num: 1, f: r => inr(r.f) }, { t: 'Over by', num: 1, f: r => `<b style="color:var(--bad)">${inr(r.f - r.b)}</b><div class="sm muted">${pjPc(r.f - r.b, r.b)} of head</div>` }].concat(R ? [{ t: 'Margin lost', num: 1, f: r => (r.f - r.b) / R * 100 >= 0.05 ? '−' + ((r.f - r.b) / R * 100).toFixed(1) + ' pts' : '< 0.1 pts' }] : []), O);
}
function pjValueHtml(p) {
  const F = pjFig(p);
  if (p.ent === 'INH') return pjFigTable([{ l: 'Project budget value', v: inr(p.value), p: '100%' }].concat(F.rows.length ? [
    { l: 'Cost budget (by cost head)', v: inr(F.b), p: pjPc(F.b, p.value) }, { l: 'Actual cost to date', v: inr(F.a), p: pjPc(F.a, p.value) }, { l: 'Forecast cost at completion', v: inr(F.f), p: pjPc(F.f, p.value), b: 1, c: F.f > F.b ? 'warn' : '' }] : []), 'of budget value') + `<p class="sm muted" style="margin:10px 0 0">Physical progress ${p.act}% against plan ${p.plan}%.</p>`;
  const R = F.rev, c = (S.contracts || {})[p.id], bills = S.clientBills.filter(b => b.pid === p.id);
  const billed = bills.reduce((s, b) => s + (+b.amt || 0), 0), cert = bills.reduce((s, b) => s + (+b.certAmt || 0), 0), rec = bills.reduce((s, b) => s + (+b.recAmt || 0), 0);
  const done = c ? workValueAt(p.id, TODAY) : null, boq = c ? c.items.reduce((t, it) => t + it.qty * it.rate, 0) : 0;
  const V = S.vos.filter(v => v.pid === p.id);
  return pjFigTable([
    { l: 'Contract value as awarded', v: inr(p.value), p: '100%' },
    { l: 'Approved variations', v: (p.vars ? '+' : '') + inr(p.vars || 0), p: (p.vars ? '+' : '') + pjPc(p.vars || 0, p.value), c: p.vars ? 'warn' : '' },
    { l: 'Revised contract value', v: inr(R), p: pjPc(R, p.value), b: 1 },
    done != null ? { l: 'Work done to date', s: 'from DPR progress · % of the contract BOQ (' + inr(boq) + ')', v: inr(done), p: pjPc(done, boq) } : { l: 'Physical progress', v: '—', p: p.act + '%' },
    { l: 'Billed to the client', s: bills.length + ' bill' + (bills.length === 1 ? '' : 's'), v: inr(billed), p: pjPc(billed, R) },
    { l: 'Certified by the client', v: inr(cert), p: pjPc(cert, R) },
    { l: 'Received', v: inr(rec), p: pjPc(rec, R), c: 'good' },
    { l: 'Still to bill', v: inr(Math.max(0, R - billed)), p: pjPc(Math.max(0, R - billed), R), b: 1 }
  ], 'of value') + `<p class="sm muted" style="margin:6px 0 0">Percentages of the revised contract value; variations as a share of the value as awarded.</p>` +
    `<h4 style="margin:16px 0 8px">Variation orders (D-37)</h4>` + table([{ t: 'VO', f: v => `<b>${e(v.id)}</b><div class="sm muted">${e(v.d)}</div>` }, { t: 'Proposed', num: 1, f: v => inr(v.val) }, { t: 'Approved', num: 1, f: v => v.valAppr ? inr(v.valAppr) : '—' }, { t: '% of awarded value', num: 1, f: v => pjPc(v.valAppr || v.val, p.value, 2) }, { t: 'Status', f: v => pill(v.status, /Approved/.test(v.status) ? 'good' : 'warn') }], V, { empty: 'No variation order on record.' });
}
function pjProgHtml(p) {
  const w = S.wbs[p.id], spi = p.plan ? p.act / p.plan : 1;
  let rows = []; if (w) { const l1 = w.els.filter(x => x.lvl === 1), l2 = w.els.filter(x => x.lvl === 2); rows = l1.map(g => { const ch = l2.filter(x => x.c.split('.')[0] === g.c); const tw = ch.reduce((s, x) => s + x.w, 0); return { g, w: tw, pc: ch.reduce((s, x) => s + x.w * wbsElPct(S, p.id, x), 0) / (tw || 1) }; }); }
  return pjFigTable([{ l: 'Work done', v: p.act + '%', p: '' }, { l: 'Planned by today', v: p.plan + '%', p: '' }, { l: 'Ahead / behind plan', v: (p.act - p.plan >= 0 ? '+' : '−') + Math.abs(p.act - p.plan) + ' pts', p: 'SPI ' + spi.toFixed(2), b: 1, c: spi < 0.8 ? 'bad' : spi < 0.95 ? 'warn' : 'good' }], 'Index', 'Value') +
    `<h4 style="margin:16px 0 8px">Progress by WBS element</h4>` + (w ? table([{ t: 'WBS', f: r => code(r.g.c) }, { t: 'Element', f: r => `<b>${e(r.g.n)}</b>` }, { t: 'Weight', num: 1, f: r => r.w + '%' }, { t: '% complete', f: r => `<div class="row" style="flex-wrap:nowrap;min-width:120px"><div style="flex:1">${bar(r.pc)}</div><span class="sm num" style="width:38px">${r.pc.toFixed(0)}%</span></div>` }], rows) : '<div class="empty">No WBS assigned yet.</div>');
}
function pjKp(pid, k) {
  const p = P(pid); if (!p) return; const m = PJ_KP.find(x => x[1] === k); const tab = m ? m[2] : 'overview';
  if (k === 'handover') return pjDim(pid, 'Schedule');
  if (k === 'margin' && !pjCanMargin()) return;
  const T = { value: p.ent === 'INH' ? 'budget value' : 'contract value', progress: 'physical progress', margin: p.ent === 'INH' ? 'cost against budget' : 'profit margin', team: 'team' };
  const body = k === 'value' ? pjValueHtml(p) : k === 'progress' ? pjProgHtml(p) : k === 'margin' ? pjMarginHtml(p) : raciTeamCard(p);
  drawer(`${e(p.short)} — ${T[k]}`, body + pjFoot(pjTabBtn(pid, tab), k === 'margin' || (k === 'value' && p.ent === 'INH') ? pjLink('#cost', 'Open cost control') : k === 'value' ? pjLink('#billing', 'Open billing & collections') : ''));
}
// Contract & billing tab: profit margin first (people who see Cost control only)
projContractCard = (orig => p => { const c = orig(p); const m = pjCanMargin() ? card(p.ent === 'INH' ? 'Cost against budget' : 'Profit margin', pjMarginHtml(p), pjLink('#cost', 'Cost control')) : ''; return m ? m + (c || card('Contract', '<div class="empty">No contract linked to this project.</div>')) : c; })(projContractCard);
Object.assign(ACT15, { pjKp: d => { closeOv(); pjKp(d.pid, d.k); } });
