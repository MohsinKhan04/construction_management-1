/* ---------- pre-construction approval flow: maker → approver at every gate ---------- */
const STG_OWNER = ['PM – Commercial', 'PM – Commercial', 'PM – Commercial', 'PM – Commercial', 'Project Planning Head', 'PM – Commercial', 'PM – Commercial', 'PM – Commercial', 'Project Planning Head'];
const ENQ_AP_KINDS = ['boqfinal', 'rates', 'quote', 'rabill', 'baseline'];
function enqPend(q, kind) { return S.approvals.find(a => a.ref === q.id && a.status === 'Pending' && (!kind || a.kind === kind)); }
function enqLastDec(q, kind) { return S.approvals.filter(a => a.ref === q.id && a.kind === kind && a.status !== 'Pending').sort((x, y) => String(y.decAt || '').localeCompare(String(x.decAt || '')))[0]; }
function canApprove(a) { return S.role === approvalRole(a); }
function quoteApprover(q) { return quoteCalc(q).margin < S.doa.minMargin ? 'MD' : 'Project Planning Head'; }
function canMake(role) { return S.role === role || S.role === 'MD'; }
function asRoleBtn(role, why) { return `<span class="sm muted">${why || 'This step is done by'} <b>${e(role)}</b></span><button class="btn" data-act="asRole" data-v="${e(role)}">Switch to ${e(role)}</button>`; }
function apButtons(a, sm) {
  const r = approvalRole(a); const s = sm ? ' sm' : '';
  return `${canApprove(a) ? '' : `<span class="sm muted">Approver: <b>${e(r)}</b></span>`}<button class="btn good${s}" data-act="enqApprove" data-id="${a.id}">✓ Approve${canApprove(a) ? '' : ' as ' + e(r)}</button><button class="btn bad${s}" data-act="enqReturn" data-id="${a.id}">↩ Return${canApprove(a) ? ' with remarks' : ' as ' + e(r)}</button>`;
}
function retNote(q, kinds) {
  const r = q.ret; if (!r || (kinds && !kinds.includes(r.kind))) return '';
  return `<div class="retnote">↩ <b>Returned ${fdt(r.at)}</b> by ${e(r.by)} — back to <b>${e(r.to)}</b>${r.remark ? `: “${e(r.remark)}”` : ''}. Revise and resubmit.</div>`;
}

/* the gate table shown on the Documents & approvals tab */
function enqGates(q) {
  const g = []; const now = q.stg;
  const st = (done, cur, extra) => done ? 'done' : extra || (cur ? 'current' : 'todo');
  const apRow = (stage, step, kind, maker, approver, doneObj) => {
    const p = enqPend(q, kind), l = enqLastDec(q, kind);
    const sub = p ? apAt(p) : l ? apAt(l) : (doneObj && doneObj.sub) || null;
    const s = doneObj ? 'done' : p ? 'pending' : (q.ret && q.ret.kind === kind) ? 'returned' : now === stage - 1 ? 'current' : 'todo';
    g.push({ stage, step, maker, approver: p ? approvalRole(p) : approver, s, sub, subBy: p ? p.from : l ? l.from : '', dec: doneObj ? doneObj.at : s === 'returned' ? q.ret.at : null, decBy: doneObj ? doneObj.by : s === 'returned' ? q.ret.by : '', note: s === 'returned' ? q.ret.remark : p ? `${p.id} · target ${fd(apDue(p))}` : doneObj && doneObj.id ? doneObj.id : '', due: p ? apDue(p) : null });
  };
  const d0 = q.docs[0];
  g.push({ stage: 2, step: 'BOQ & drawings received', maker: 'PM – Commercial', approver: '', s: st(now >= 1, now === 0), sub: d0 ? d0.on + ' 10:00' : null, subBy: d0 ? d0.by : '', note: q.docs.length ? `${q.docs.filter(d => d.type === 'BOQ').length} BOQ · ${q.docs.filter(d => d.type === 'Drawing').length} drawings` : '' });
  g.push({ stage: 3, step: 'BOQ checked against drawings', maker: 'PM – Commercial', approver: '', s: st(now >= 3, now === 2), sub: q.chkDone ? q.chkDone.at : null, subBy: q.chkDone ? q.chkDone.by : '', note: q.items.length ? `${q.items.filter(i => i.chk === 'Pending').length} pending · ${q.items.filter(i => !/OK|Pending/.test(i.chk)).length} exceptions` : '' });
  const oq = q.queries.filter(x => x.status !== 'Answered').length;
  g.push({ stage: 4, step: 'Client queries closed', maker: 'PM – Commercial', approver: 'Client reply', s: q.queries.length ? st(!oq && now >= 3, now === 3) : st(now >= 4, false, now >= 3 ? 'done' : 'todo'), sub: q.mails[0] ? q.mails[q.mails.length - 1].at : null, subBy: q.mails.length ? 'mail to ' + (q.email || 'client') : '', note: q.queries.length ? `${q.queries.length - oq}/${q.queries.length} answered` : 'No queries' });
  apRow(5, 'BOQ finalisation', 'boqfinal', 'PM – Commercial', 'Project Planning Head', q.boqFinal);
  apRow(6, 'Rate analysis', 'rates', 'PM – Commercial', 'Project Planning Head', q.rateAppr);
  apRow(7, 'Quotation', 'quote', 'PM – Commercial', quoteApprover(q), q.quoteAppr);
  g.push({ stage: 8, step: 'Quotation submitted to client', maker: 'PM – Commercial', approver: '', s: st(!!q.submitted, now === 6 && !!q.quoteAppr), sub: q.submitted, subBy: q.submitted ? 'PM – Commercial' : '', note: q.quote ? q.quote + (q.rev ? ' · R' + q.rev : '') : '' });
  g.push({ stage: 9, step: 'Result recorded (won / lost)', maker: 'PM – Commercial', approver: 'MD informed', s: q.lost ? 'lost' : st(!!q.won, now === 7), sub: q.won ? q.won.on + ' 10:00' : null, subBy: '', note: q.won ? 'WO ' + q.won.wo : q.lost || '' });
  g.push({ stage: 9, step: 'Project created, BOQ linked to WBS', maker: 'Project Planning Head', approver: '', s: st(!!q.pid, now === 8), sub: null, subBy: '', note: q.pid ? P(q.pid).code : '' });
  return g;
}
const GATE_PILL = { done: ['Done', 'good'], pending: ['Awaiting approval', 'warn'], returned: ['Returned', 'bad'], current: ['In progress', 'info'], todo: ['Not started', ''], lost: ['Lost', 'bad'] };
function gatesCard(q) {
  const rows = enqGates(q);
  return card('Approval route & sign-offs', `${rule('<b>Maker → approver.</b> PM – Commercial prepares each step. BOQ finalisation and the rate analysis are approved by the Project Planning Head. The quotation is approved by the Project Planning Head, or by the MD when the net margin is below the DOA minimum of ' + S.doa.minMargin + '%. A returned step goes back to the stage named in the remark and must be resubmitted.')}` +
    table([
      { t: 'Stage', f: r => `<span class="code">${String(r.stage).padStart(2, '0')}</span>` },
      { t: 'Step', f: r => `<b>${e(r.step)}</b>` },
      { t: 'Prepared by', f: r => `<span class="sm">${e(r.maker)}</span>` },
      { t: 'Approved by', f: r => r.approver ? `<span class="sm"><b>${e(r.approver)}</b></span>` : '<span class="sm muted">—</span>' },
      { t: 'Status', f: r => pill(r.s === 'pending' ? 'Awaiting ' + r.approver : GATE_PILL[r.s][0], GATE_PILL[r.s][1]) + (r.due ? ' ' + dueChip(r.due) : '') },
      { t: 'Submitted', f: r => r.sub ? `<span class="code">${fdt(r.sub)}</span>${r.subBy ? `<div class="sm muted">${e(r.subBy)}</div>` : ''}` : '<span class="muted">—</span>' },
      { t: 'Decision', f: r => r.dec ? `<span class="code">${fdt(r.dec)}</span><div class="sm muted">${e(r.decBy)}</div>` : '<span class="muted">—</span>' },
      { t: 'Remarks / ref', f: r => `<span class="sm">${e(r.note || '')}</span>` },
    ], rows, { rowCls: r => r.s === 'current' || r.s === 'pending' ? 'hl' : '' }), '', true);
}

/* step tracker used inside sign-off strips */
function miniSteps(list) { return `<div class="msteps">${list.map(([l, s], n) => `<span class="ms ${s}"><i>${s === 'done' ? '✓' : n + 1}</i>${l}</span>`).join('<span class="msar">→</span>')}</div>`; }
const goTab = (k, tab, label, pri) => `<button class="btn ${pri ? 'pri' : ''}" data-act="enqTabTo" data-k="${k}" data-v="${tab}">${label}</button>`;
function signoff(cls, title, steps, msg, act) { return `<div class="signoff ${cls}"><div><span class="code">${title}</span>${miniSteps(steps)}<div class="sm">${msg}</div></div><div class="row">${act}</div></div>`; }

/* sign-off strip on the Rate analysis tab */
function rateSignoff(q) {
  const pend = enqPend(q, 'rates'); const k = enqKey(q);
  const unp = q.items.filter(i => !(i.an && anCalc(i.an).rate > 0)); const miss = unp.length; const N = q.items.length;
  const val = q.items.reduce((s, i) => s + (+i.qty || 0) * raRow(q, i).rate, 0);
  const steps = [[`Price every item (${N - miss}/${N})`, miss ? (q.stg >= 5 ? 'cur' : 'todo') : 'done'], ['Submit for approval', pend || q.rateAppr ? 'done' : !miss && q.stg >= 5 ? 'cur' : 'todo'], ['Project Planning Head approves', q.rateAppr ? 'done' : pend ? 'cur' : 'todo'], ['Move to quotation', q.stg >= 6 ? 'done' : 'todo']];
  const T = 'RATE ANALYSIS · PREPARED BY PM – COMMERCIAL → APPROVED BY PROJECT PLANNING HEAD';
  if (q.rateAppr) return signoff('ok', T, steps, `<b>Rates approved ${fdt(q.rateAppr.at)}</b> by ${e(q.rateAppr.by)}${q.rateAppr.id ? ' (' + q.rateAppr.id + ')' : ''} — locked; quoted value ${inr(val)}. The enquiry has moved to the quotation stage.`, goTab(k, 'quote', 'Go to quotation →', 1));
  if (pend) return signoff('wait', T, steps, `<b>Submitted ${fdt(apAt(pend))}</b> by ${e(pend.from)} — awaiting <b>${e(approvalRole(pend))}</b> · ${pend.id} · target ${fd(apDue(pend))} ${dueChip(apDue(pend))}. Rates are locked while under approval. On approval the enquiry moves to the quotation automatically.`, apButtons(pend));
  const SUB = `<button class="btn pri" data-act="rateSubmit" data-k="${k}">Submit rate analysis for approval →</button>`;
  if (q.stg < 5) return signoff('go', T, steps, `Analyses can be prepared now (${N - miss}/${N} priced). The BOQ must be finalised before the rates are approved — submitting will first send the BOQ to the Project Planning Head for finalisation.`, (miss ? `<button class="btn" data-act="raAuto" data-k="${k}">Auto-assign standard analyses</button>` : '') + SUB);
  if (miss) return signoff('go', T, steps, `<b>${miss} of ${N} item(s) not yet priced:</b> ${unp.slice(0, 6).map(i => e(i.no)).join(', ')}${miss > 6 ? '…' : ''}. Choose a standard analysis or open the sheet and enter material and labour. Items with a zero rate are flagged to the approver if you submit now.`, `<button class="btn" data-act="raAuto" data-k="${k}">Auto-assign standard analyses</button><button class="btn" data-act="raOpenItem" data-k="${k}" data-i="${q.items.indexOf(unp[0])}">Price item ${e(unp[0].no)}</button>` + SUB);
  return signoff('go', T, steps, `All ${N} items priced — quoted value <b>${inr(val)}</b>. Submit to the Project Planning Head; once approved the enquiry moves to the quotation.`, SUB);
}
/* sign-off strip on the Quotation tab */
function quoteSignoff(q) {
  const pend = enqPend(q, 'quote'); const k = enqKey(q); const appr = quoteApprover(q);
  const steps = [['Send for approval', pend || q.quoteAppr ? 'done' : q.stg === 6 ? 'cur' : 'todo'], [`${appr === 'MD' ? 'MD' : 'Project Planning Head'} approves`, q.quoteAppr ? 'done' : pend ? 'cur' : 'todo'], ['Submit to client', q.submitted ? 'done' : q.quoteAppr ? 'cur' : 'todo'], ['Record won / lost', q.won || q.lost ? 'done' : q.submitted ? 'cur' : 'todo'], ['Create project & link BOQ to WBS', q.pid ? 'done' : q.won ? 'cur' : 'todo']];
  const T = `QUOTATION · PREPARED BY PM – COMMERCIAL → APPROVED BY ${appr === 'MD' ? 'MD' : 'PROJECT PLANNING HEAD'} → PROJECT & WBS`;
  const mk = html => html;
  if (q.pid) return signoff('ok', T, steps, `<b>Project ${e(P(q.pid).code)} created</b> from this quotation — BOQ items are linked to the project WBS; DPR progress now drives RA billing.`, goTab(k, 'contract', 'View BOQ ↔ WBS link') + `<a class="btn pri" href="#project-${q.pid.toLowerCase()}">Open project →</a>`);
  if (q.won) return signoff('go', T, steps, `<b>Won</b> — WO ${e(q.won.wo)} on ${fd(q.won.on)}. Create the project: choose the WBS template and dates, and the quoted BOQ is linked to the WBS.`, goTab(k, 'contract', 'Create project & link WBS →', 1));
  if (q.lost) return signoff('', T, steps, `<b>Lost</b> — ${e(q.lost)}.`, '');
  if (q.submitted) return signoff('go', T, steps, `<b>Submitted to client ${fdt(q.submitted)}</b>${q.quote ? ' · ' + e(q.quote) : ''}${q.rev ? ' · revision R' + q.rev : ''}. Follow up every 7 days and record the result — when won, the project and WBS link are created next.`, mk(`<button class="btn" data-act="quoteRev" data-k="${k}">Record revised quotation</button><button class="btn" data-act="enqLost" data-k="${k}">Mark lost</button><button class="btn pri" data-act="enqWon" data-k="${k}">Mark won →</button>`));
  if (q.quoteAppr) return signoff('go', T, steps, `<b>Approved ${fdt(q.quoteAppr.at)}</b> by ${e(q.quoteAppr.by)} — ${inr(quoteCalc(q).value)}. Submit the quotation to the client.`, mk(`<button class="btn pri" data-act="quoteSubmit" data-k="${k}">Submit to client →</button>`));
  if (pend) return signoff('wait', T, steps, `<b>Submitted ${fdt(apAt(pend))}</b> by ${e(pend.from)} — awaiting <b>${e(approvalRole(pend))}</b> · ${pend.id} · target ${fd(apDue(pend))} ${dueChip(apDue(pend))}.`, apButtons(pend));
  if (!q.rateAppr) return signoff('go', T, steps, enqPend(q, 'rates') ? `The rate analysis is with the Project Planning Head (${enqPend(q, 'rates').id}). The quotation can be sent for approval once the rates are approved.` : 'The rate analysis must be approved before the quotation goes for approval. Sending now submits the rate analysis first.', enqPend(q, 'rates') ? apButtons(enqPend(q, 'rates')) + goTab(k, 'rate', 'Open rate analysis') : `<button class="btn pri" data-act="quoteAppr" data-k="${k}">Send quotation for approval →</button>`);
  return signoff('go', T, steps, `Quotation <b>${inr(quoteCalc(q).value)}</b> · net margin <b>${quoteCalc(q).margin.toFixed(1)}%</b> → approval by <b>${appr}</b>${appr === 'MD' ? ` (below the ${S.doa.minMargin}% minimum)` : ''}. Set the discount below, then send for approval.`, mk(`<button class="btn pri" data-act="quoteAppr" data-k="${k}">Send quotation for approval →</button>`));
}
/* sign-off strip on the BOQ check / queries tabs */
function boqSignoff(q) {
  const pend = enqPend(q, 'boqfinal'); let cls = '', msg, act = '';
  if (q.boqFinal) { cls = 'ok'; msg = `<b>BOQ finalised ${fdt(q.boqFinal.at)}</b> by ${e(q.boqFinal.by)} — locked for rate analysis.`; }
  else if (pend) { cls = 'wait'; msg = `<b>Sent for finalisation ${fdt(apAt(pend))}</b> by ${e(pend.from)} — awaiting <b>Project Planning Head</b> · ${pend.id} · target ${fd(apDue(pend))} ${dueChip(apDue(pend))}.`; act = apButtons(pend); }
  else { const p = q.items.filter(i => i.chk === 'Pending').length, o = q.queries.filter(x => x.status !== 'Answered').length; msg = p ? `${p} item(s) still to be checked against the drawings.` : o ? `${o} client quer${o > 1 ? 'ies' : 'y'} still open.` : 'Check complete and no open queries — send the BOQ to the Project Planning Head for finalisation.'; if (!p && !o && q.stg >= 2) { cls = 'go'; act = canMake('PM – Commercial') ? `<button class="btn pri" data-act="boqFinal" data-k="${enqKey(q)}">Send BOQ for finalisation approval →</button>` : asRoleBtn('PM – Commercial'); } }
  return `<div class="signoff ${cls}"><div><span class="code">BOQ FINALISATION · PREPARED BY PM – COMMERCIAL → APPROVED BY PROJECT PLANNING HEAD</span><div class="sm">${msg}</div></div><div class="row">${act}</div></div>`;
}

/* tab wrapper: gates on the docs tab, sign-off strips on the working tabs */
const _enqTabBodyF = enqTabBody;
enqTabBody = function (q, tab, lock) {
  const body = _enqTabBodyF(q, tab, lock);
  if (tab === 'docs') return gatesCard(q) + body;
  if (tab === 'check' || tab === 'queries') return (q.stg >= 2 ? boqSignoff(q) : '') + body;
  if (tab === 'rate') return rateSignoff(q) + body;
  if (tab === 'quote') return quoteSignoff(q) + body;
  return body;
};

const ACT7 = {
  asRole: d => { S.role = d.v; toast('Now working as ' + d.v + ' (' + PEOPLE[d.v] + ')'); rerender(); },
  enqTabTo: d => { S.enqTab = S.enqTab || {}; S.enqTab[d.k] = d.v; rerender(); window.scrollTo && window.scrollTo(0, 0); },
  enqTabGoR: d => { S.enqTab = S.enqTab || {}; S.enqTab[d.k] = 'rate'; rerender(); },
  rateSubmit: (d, force) => {
    const q = enqByKey(d.k); const pr = enqPend(q, 'rates'); if (pr) { toast('Rate analysis is already with ' + approvalRole(pr) + ' (' + pr.id + ')'); return; } if (q.rateAppr) { toast('Rate analysis already approved'); return; }
    if (!q.items.length) { toast('Upload the client BOQ first'); return; }
    if (!canMake('PM – Commercial')) { S.role = 'PM – Commercial'; toast('Acting as PM – Commercial (' + PEOPLE['PM – Commercial'] + ')'); }
    if (!q.boqFinal) { const pb = enqPend(q, 'boqfinal'); if (pb) { toast('BOQ finalisation ' + pb.id + ' is with the Project Planning Head — rates go for approval after it'); rerender(); return; } modal('BOQ not finalised yet', rule('Rates are approved against a <b>finalised BOQ</b>. Send the BOQ to the Project Planning Head for finalisation now; once it is approved, submit the rate analysis.') + `<p class="sm">${q.items.filter(i => i.chk === 'Pending').length} item(s) still unchecked · ${q.queries.filter(x => x.status !== 'Answered').length} open client queries.</p>`, () => { ACT4.boqFinal(d); }, 'Send BOQ for finalisation'); return; }
    if (q.stg < 5) q.stg = 5;
    const unp = q.items.filter(i => !(i.an && anCalc(i.an).rate > 0)); const miss = unp.length;
    if (miss && !force) { modal('Some items have no rate', rule(`<b>${miss} of ${q.items.length} item(s)</b> have no rate yet: ${unp.map(i => e(i.no) + ' ' + e(i.desc.slice(0, 40))).join('; ')}.`) + '<p class="sm">Price them first, or submit now and these items are flagged to the Project Planning Head.</p>', () => { setTimeout(() => ACT7.rateSubmit(d, true), 0); }, 'Submit with items flagged'); return; }
    const val = q.items.reduce((s, i) => s + (+i.qty || 0) * raRow(q, i).rate, 0), cost = q.items.reduce((s, i) => s + (+i.qty || 0) * raRow(q, i).cost, 0);
    const id = 'AP-' + (1100 + S.approvals.length); const at = TODAY + ' ' + nowHM();
    S.approvals.unshift({ id, kind: 'rates', ref: q.id, pid: null, t: `Rate analysis – ${q.client} (${q.id}), ${q.items.length} items${miss ? ' (' + miss + ' without rate)' : ''}, cost ${inr(cost)}, quoted ${inr(val)}`, amt: val, role: 'Project Planning Head', rule: 'Pre-construction: every BOQ item priced with a rate analysis (material, labour, lift, staging, PF/ESIC, wastage, profit) before the quotation is prepared', from: PEOPLE[S.role] + ' (' + S.role + ')', on: TODAY, at, due: addWorkDays(TODAY, 1), status: 'Pending' });
    q.rateSub = at; q.ret = null; elog(q, `Rate analysis sent for approval (${id}) — quoted ${inr(val)}`); toast(id + ' sent to Project Planning Head'); rerender();
  },
  enqApprove: d => { const a = S.approvals.find(x => x.id === d.id); if (!a) return; if (!canApprove(a)) { S.role = approvalRole(a); toast('Signed in as ' + S.role + ' (' + PEOPLE[S.role] + ')'); } decide(d.id, true); rerender(); },
  quoteAppr: d => {
    const q = enqByKey(d.k); const pq = enqPend(q, 'quote'); if (pq) { toast('Quotation is already with ' + approvalRole(pq) + ' (' + pq.id + ')'); return; }
    if (!q.rateAppr) { const pr = enqPend(q, 'rates'); if (pr) { toast('Rate analysis ' + pr.id + ' must be approved first — it is with ' + approvalRole(pr)); return; } ACT7.rateSubmit(d); return; }
    if (!canMake('PM – Commercial')) { S.role = 'PM – Commercial'; toast('Acting as PM – Commercial'); }
    if (q.stg < 6) q.stg = 6; ACT4.quoteAppr(d);
  },
  quoteSubmit: d => { if (!canMake('PM – Commercial')) S.role = 'PM – Commercial'; ACT4.quoteSubmit(d); },
  boqFinal: d => { if (!canMake('PM – Commercial')) S.role = 'PM – Commercial'; ACT4.boqFinal(d); },
  enqReturn: d => {
    const a = S.approvals.find(x => x.id === d.id); if (!a) return; if (!canApprove(a)) { S.role = approvalRole(a); rerender(); }
    const opts = a.kind === 'boqfinal' ? [['3', 'Client queries (raise / re-check queries)'], ['2', 'BOQ vs drawing check']] : a.kind === 'rates' ? [['5', 'Rate analysis']] : a.kind === 'quote' ? [['6', 'Quotation (revise discount / terms)'], ['5', 'Rate analysis (revise rates — re-approval needed)']] : null;
    modal('Return ' + a.id + ' with remarks', rule(e(a.t)) + fields([{ k: 'r', l: 'Remarks for the preparer', type: 'textarea', req: 1, w: 1 }].concat(opts ? [{ k: 'back', l: 'Send back to stage', type: 'select', o: opts, w: 1 }] : [])), f => { a.remark = f.r; if (f.back != null) a.back = +f.back; decide(a.id, false); }, 'Return');
  },
  reject: d => { const a = S.approvals.find(x => x.id === d.id); if (a && ENQ_AP_KINDS.includes(a.kind)) { ACT7.enqReturn(d); return; } decide(d.id, false); rerender(); },
};

/* demo data: one enquiry waiting at the rate-analysis gate, approval history on the others */
function seedFlow(S) {
  const E = id => S.enquiries.find(q => q.id === id); const rp = S.rateP;
  const q = E('ENQ/26-27/036');
  if (q) {
    q.stg = 5; q.docs.push({ type: 'Drawing', name: 'S-201 Structural', rev: 'R0', on: '2026-11-09', by: 'N. Agrawal', size: '1.4 MB' });
    const ref = ['A-101', 'S-201', 'S-201', 'A-101', 'A-102', 'A-101'];
    const cost = [[0, 260, 0, false], [5600, 1500, 6, true], [78000, 9000, 9, true], [1450, 320, 9, true], [5900, 1700, 3, true], [3800, 450, 0, false]];
    q.items.forEach((i, n) => { i.chk = 'OK'; i.drgQty = i.qty; i.drg = ref[n]; const [m, l, h, lift] = cost[n]; i.mat = m; i.lab = l; i.h = h; i.lift = lift; i.an = customAn(i.unit, m, l, h, lift, rp); i.an.unit = i.unit; });
    q.chkDone = { at: '2026-11-10 17:30', by: 'N. Agrawal (PM – Commercial)' };
    q.boqFinal = { at: '2026-11-12 12:15', by: 'S. Bhoyar (Project Planning Head)', id: 'AP-1052' };
    q.log = [{ at: '2026-11-14 18:05', by: 'N. Agrawal (PM – Commercial)', what: 'Rate analysis prepared for all 6 items — ready for approval' }, { at: '2026-11-12 12:15', by: 'S. Bhoyar (Project Planning Head)', what: 'BOQ finalised and locked (AP-1052)' }, { at: '2026-11-10 17:30', by: 'N. Agrawal (PM – Commercial)', what: 'BOQ vs drawing check complete — all 6 items match' }, { at: '2026-11-09 15:00', by: 'N. Agrawal (PM – Commercial)', what: 'Structural drawing S-201 received' }, { at: '2026-11-08 11:00', by: 'N. Agrawal (PM – Commercial)', what: 'BOQ and 2 of 3 drawings received (structural drawing awaited)' }];
  }
  const h = { 'ENQ/26-27/034': ['2026-11-12 19:00', 'S. Bhoyar (Project Planning Head)'], 'ENQ/26-27/031': ['2026-10-16 17:40', 'S. Bhoyar (Project Planning Head)'], 'ENQ/26-27/025': ['2026-09-08 16:20', 'S. Bhoyar (Project Planning Head)'] };
  Object.entries(h).forEach(([id, [at, by]]) => { const x = E(id); if (x) x.rateAppr = { at, by }; });
  const x = E('ENQ/26-27/037'); if (x) x.chkDone = null;
  ['ENQ/26-27/034', 'ENQ/26-27/031', 'ENQ/26-27/025'].forEach(id => { const y = E(id); if (y && !y.chkDone) y.chkDone = { at: (y.boqFinal ? y.boqFinal.at.slice(0, 10) : y.date) + ' 10:00', by: 'N. Agrawal (PM – Commercial)' }; });
}

/* rate-analysis library: where each enquiry stands at the rate-approval gate */
function rateGatePanel() {
  const qs = S.enquiries.filter(q => entOk({ ent: q.ent || 'EPC' }) && !q.lost && (q.items || []).length && q.stg >= 2 && q.stg <= 7);
  if (!qs.length) return '';
  const st = q => { const p = enqPend(q, 'rates'); const miss = q.items.filter(i => !(i.an && anCalc(i.an).rate > 0)).length; return q.rateAppr ? pill('Approved ' + fds(q.rateAppr.at.slice(0, 10)), 'good') : p ? pill('Awaiting ' + approvalRole(p), 'warn') + ' ' + dueChip(apDue(p)) : q.stg < 5 ? pill('BOQ not final', '') : miss ? pill(miss + ' item(s) unpriced', 'warn') : pill('Ready to submit', 'info'); };
  return card('Enquiry rate analyses — approval status', rule('Rates are approved per enquiry: PM – Commercial prices every BOQ item in the enquiry\'s <b>Rate analysis</b> tab and submits it; the Project Planning Head approves, and the enquiry moves to the quotation. This library supplies the standard analyses.') + table([
    { t: 'Enquiry', f: q => `<b>${e(q.id)}</b><div class="sm">${e(q.client)}</div>` }, { t: 'Work', f: q => `<span class="sm">${e(q.work)}</span>` }, { t: 'Stage', f: q => `<span class="sm">${String(q.stg + 1).padStart(2, '0')} ${e(ENQ_STAGES[q.stg])}</span>` },
    { t: 'Rate approval', f: st }, { t: '', f: q => `<a class="btn sm pri" href="#enq-${enqKey(q)}" data-tabto="rate">Open rate analysis →</a>` },
  ], qs), '', true);
}
const _vRatelib = V.ratelib; V.ratelib = () => { const s = _vRatelib(); const i = s.indexOf('<div class="kpis">'); return i > 0 ? s.slice(0, i) + rateGatePanel() + s.slice(i) : rateGatePanel() + s; };
document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('[data-tabto]'); if (!a) return; const k = (a.getAttribute('href') || '').replace('#enq-', ''); S.enqTab = S.enqTab || {}; S.enqTab[k] = a.dataset.tabto; }, true);

/* action buttons inside the Quotation tab's "Approval & submission" card */
function quoteActs(q) {
  const k = enqKey(q); const pq = enqPend(q, 'quote'), pr = enqPend(q, 'rates'); const B = (a, l, c = 'pri') => `<button class="btn ${c}" data-act="${a}" data-k="${k}">${l}</button>`;
  let h = '';
  if (q.pid) h = `<a class="btn pri" href="#project-${q.pid.toLowerCase()}">Open project →</a>`;
  else if (q.won) h = `<button class="btn pri" data-act="enqTabTo" data-k="${k}" data-v="contract">Create project & link WBS →</button>`;
  else if (q.lost) h = '';
  else if (q.submitted) h = B('enqWon', 'Mark won →') + B('enqLost', 'Mark lost', '') + B('quoteRev', 'Revised quotation', '');
  else if (q.quoteAppr) h = B('quoteSubmit', 'Submit to client →');
  else if (pq) h = apButtons(pq, 1);
  else if (pr) h = `<span class="sm muted">Rate analysis ${pr.id} is with ${e(approvalRole(pr))}</span>` + apButtons(pr, 1);
  else if (!q.rateAppr) h = B('rateSubmit', 'Submit rate analysis for approval →');
  else h = B('quoteAppr', 'Send quotation for approval →');
  return h ? `<div class="row" style="gap:8px;flex-wrap:wrap">${h}</div>` : '';
}
