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
const PJ_KP_TAB = [[/^Contract|budget value/i, 'commercial'], [/^Physical progress/i, 'wbs'], [/^Handover/i, 'schedule'], [/^Margin/i, 'commercial'], [/^Team/i, 'team']];
function pjKpClick(p, html) {
  const box = document.createElement('div'); box.innerHTML = html;
  box.querySelectorAll('.kpi').forEach(k => { const l = (k.querySelector('.l') || k).textContent.trim(); const m = PJ_KP_TAB.find(x => x[0].test(l)); if (!m) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = k.className + ' kgo'; b.innerHTML = k.innerHTML + '<span class="kmore">Open ›</span>';
    Object.assign(b.dataset, { act: 'pTab', pid: p.id, v: m[1] }); b.setAttribute('aria-label', l + ' — open ' + (PTABS.find(t => t[0] === m[1]) || [, ''])[1]); k.replaceWith(b); });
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
