/* ================= Construction screens UI/UX pass — phase 2: step bars and "Next step" boxes =================
   Owner: "Yes, do all the phases" of the review "Construction modules UX review" (14 Dec 2026).
   - Where a page follows a process, its steps are one bar under the title, and the bar is also the tab bar: one row to
     read, not three (before: a strip of boxes, figures and tabs with other names). Each step shows how many items are in
     it and a short status; a step that is done shows ✓, the step the record is at is marked.
   - Under the bar a "Next step" box names what is waiting for the signed-in person, at most three lines, each with one
     button ("Show all" for more). Nothing waiting: one quiet line.
   - Procurement & stores: Indent · Quotes · Compare & approve · Purchase order · Receipt (GRN) · Issue & stock · Reconcile
     (the material-flow table is under Reconcile; Vendors stays at the end of the bar). A Site Engineer sees Indent,
     Receipt and Issue only.
   - Enquiry: Documents · BOQ check · Client queries · Rates (with the discrepancies found automatically — rate not filled,
     no analysis, unit or quantity) · Quotation · Submitted · Won, project created. "Mark won / lost" and "Record revised
     quotation" are only in the Next step box.
   Nothing here changes a figure, an approval chain or a record; the bars and boxes read the existing calculations. */

/* ---------- A. components ---------- */
/* steps: { k, l (label), n (count), s (status), tone ('bad'|'warn'|'good'), st ('done'|'cur'|'lost'), on, act, d (data-*), href, title } */
function u15Bar(steps, o = {}) {
  const one = (x, i) => {
    const mark = x.st === 'done' ? '<i class="u15ok" aria-hidden="true">✓</i>' : `<i class="u15i" aria-hidden="true">${i + 1}</i>`;
    const inner = `<span class="l">${mark}<span>${e(x.l)}</span></span><b>${x.n == null || x.n === '' ? '<span class="u15dash">—</span>' : e(String(x.n))}</b><span class="s ${x.tone || ''}">${x.s ? e(x.s) : '&nbsp;'}</span>`;
    const cls = `w9st u15st${x.on ? ' on' : ''}${x.st ? ' ' + x.st : ''}`;
    const tt = ` title="${e(x.title || (x.l + (x.s ? ' — ' + x.s : '')))}"` + (x.on ? ' aria-current="step"' : '');
    if (x.noLink) return `<div class="${cls} u15nol"${tt}>${inner}</div>`;
    if (x.href) return `<a class="${cls}" href="${e(x.href)}"${x.act ? ` data-act="${e(x.act)}" ${focData(x.d)}` : ''}${tt}>${inner}</a>`;
    return `<button type="button" class="${cls}" data-act="${e(x.act)}" ${focData(x.d)}${tt}>${inner}</button>`;
  };
  return `<nav class="w9strip u15bar${o.cls ? ' ' + o.cls : ''}" aria-label="${e(o.label || 'Steps')}">${steps.map(one).join('')}${o.tail || ''}</nav>`;
}
/* rows: { t (html), s (html), tone, btn, act, d, href } — the first row's button is the page's main (orange) button */
function u15Row(it, first) {
  const cls = `btn sm${first ? ' pri' : ''}`;
  const b = !it.btn ? '' : it.href ? `<a class="${cls}" href="${e(it.href)}"${it.act ? ` data-act="${e(it.act)}" ${focData(it.d)}` : ''}>${e(it.btn)}</a>` : `<button type="button" class="${cls}" data-act="${e(it.act)}" ${focData(it.d)}>${e(it.btn)}</button>`;
  return `<div class="fw ${it.tone || ''}"><span class="fwdot" aria-hidden="true"></span><div class="fwt"><b>${it.t}</b>${it.s ? `<div class="sm muted">${it.s}</div>` : ''}</div>${b}</div>`;
}
function u15Next(key, items, none, title) {
  if (!items.length) return none === false ? '' : `<div class="u15nxnone"><span aria-hidden="true">✓</span> ${none || 'Nothing is waiting for you here.'}</div>`;
  const open = S.u15nxOpen === key, max = 3, list = open ? items : items.slice(0, max);
  const tone = items.some(x => x.tone === 'bad') ? 'bad' : 'warn';
  const more = items.length > max ? `<button type="button" class="u15all" data-act="u15All" data-k="${e(key)}" aria-expanded="${open}">${open ? 'Show fewer' : `Show all ${items.length}`}</button>` : '';
  return card((title || 'Next step') + ' ' + pill(String(items.length), tone), `<div class="fwl">${list.map((x, i) => u15Row(x, i === 0)).join('')}</div>${more}`, '', true).replace('<section class="card">', '<section class="card u15nx">');
}
/* a page string → its top-level nodes in a template, so parts can be moved without re-drawing them */
function u15Dom(html) { const t = document.createElement('template'); t.innerHTML = html; return t.content; }
const u15Html = R => { const d = document.createElement('div'); d.appendChild(R); return d.innerHTML; };
const u15H3 = x => ((x && x.querySelector && x.querySelector('header h3')) || {}).textContent || '';
const u15Mine = a => a && a.status === 'Pending' && approvalRole(a) === S.role;
const u15Kid = (R, f) => [...R.children].find(f);   /* a top-level part of the page (":scope" does not work on a fragment) */
const N0 = q => !!(q && q.items && q.items.length);

/* ---------- B. Procurement & stores ---------- */
const U15_PROC = [['indents', 'Indent'], ['rfq', 'Quotes'], ['cs', 'Compare & approve'], ['po', 'Purchase order'], ['grn', 'Receipt (GRN)'], ['issue', 'Issue & stock'], ['recon', 'Reconcile']];
const U15_PROC_SE = ['indents', 'grn', 'issue'];
const u15SE = () => S.role === 'Site Engineer';
function u15ProcTab() {
  const se = u15SE(); let t = S.procTab;
  if (t === 'flow') t = 'recon';                         /* the material-flow table is shown under Reconcile */
  if (!t) t = se ? 'grn' : 'indents';
  if (t === 'vendors') return se ? 'grn' : t;
  if (!U15_PROC.some(x => x[0] === t) || (se && !U15_PROC_SE.includes(t))) t = se ? 'grn' : 'indents';
  return t;
}
function u15ProcFig(pid) {
  const ind = S.indents.filter(i => i.pid === pid), G = ind.map(i => [i, indStage(i)]);
  const lists = typeof plL === 'function' ? plL().filter(r => r.pid === pid && r.status !== 'Cancelled') : [];
  const rfqs = (S.rfqs || []).filter(r => r.pid === pid), open = r => r.status === 'Sent' || r.status === 'Quotes in', nq = r => Object.keys(r.quotes || {}).length;
  const pos = S.pos.filter(x => x.pid === pid), bal = x => x.qty - poRec(x) > 1e-9, mm = S.mm[pid] || [];
  const apP = k => S.approvals.filter(a => a.kind === k && a.status === 'Pending' && a.pid === pid);
  const toAppr = G.filter(([i]) => /Pending|Escalated/.test(i.status)), toBuy = G.filter(([, g]) => g.nx === 'rfq');
  const waitQ = rfqs.filter(r => open(r) && nq(r) < 3).length + lists.filter(r => /Sent|Quotes in/.test(r.status) && nq(r) < 3).length;
  const toCmp = rfqs.filter(r => open(r) && nq(r) >= 3).length + lists.filter(r => /Sent|Quotes in/.test(r.status) && nq(r) >= 3).length;
  const late = pos.filter(x => bal(x) && x.due && x.due < TODAY), soon = pos.filter(x => bal(x) && x.due && x.due >= TODAY && x.due <= addDays(TODAY, 2));
  const low = mm.filter(m => !isDirectMat(m.item, m.unit) && bookStock(pid, m.item) < m.min);
  const over = mm.filter(m => { const t = theoQty(pid, m.item); return t && (issQty(pid, m.item) - t) / t * 100 > (+m.allow || 0); });
  return {
    indents: (() => { const ret = G.filter(([i]) => /Returned/.test(i.status)).length, mine = toAppr.filter(([i]) => u15Mine(S.approvals.find(a => a.kind === 'indent' && a.ref === i.id))).length, buy = canBuy();
      return ret ? { n: ind.length, s: `${ret} returned`, tone: 'bad' } : mine ? { n: ind.length, s: `${mine} to approve`, tone: 'warn' } : buy && toBuy.length ? { n: ind.length, s: `${toBuy.length} to send for quotes`, tone: toBuy.some(([, g]) => g.late) ? 'bad' : 'warn' }
        : toAppr.length ? { n: ind.length, s: `${toAppr.length} waiting for approval`, tone: toAppr.some(([i]) => i.status === 'Escalated') ? 'bad' : 'warn' } : toBuy.length ? { n: ind.length, s: `${toBuy.length} being bought` } : { n: ind.length }; })(),
    rfq: { n: rfqs.length + lists.length, s: toCmp ? `${toCmp} ready to compare` : waitQ ? `${waitQ} waiting for quotes` : '', tone: rfqs.some(r => open(r) && nq(r) < 3 && r.due < TODAY) ? 'bad' : toCmp || waitQ ? 'warn' : '' },
    cs: (() => { const pend = apP('cs').length + apP('csl').length, apr = rfqs.filter(r => r.status === 'CS approved').length + lists.filter(r => r.status === 'CS approved').length;
      return { n: (S.cs || []).filter(c => c.pid === pid).length + lists.filter(r => r.cmp).length, s: apr ? `${apr} approved — raise the PO` : pend ? `${pend} with the approver` : '', tone: apr || pend ? 'warn' : '' }; })(),
    po: (() => { const ns = pos.filter(x => x.sent === '').length; return { n: pos.length, s: late.length ? `${late.length} delivery late` : ns ? `${ns} not sent to the vendor` : '', tone: late.length ? 'bad' : ns ? 'warn' : '' }; })(),
    grn: { n: S.grns.filter(g => g.pid === pid).length, s: late.length ? `${late.length} not yet received` : soon.length ? `${soon.length} due in 2 days` : '', tone: late.length ? 'bad' : soon.length ? 'warn' : '' },
    issue: { n: (S.mis || []).filter(x => x.pid === pid && misLive(x)).length + S.dprs.filter(d => d.pid === pid).reduce((t, d) => t + (d.iss || []).length, 0), s: low.length ? `${low.length} below re-order level` : '', tone: low.length ? 'bad' : '' },
    recon: { n: mm.length, s: over.length ? `${over.length} over the allowance` : mm.length ? 'within the allowance' : '', tone: over.length ? 'bad' : mm.length ? 'good' : '' }
  };
}
function u15ProcWait(pid) {
  const out = [];
  if (canBuy()) {
    purWait(pid).filter(x => x.act !== 'purCsView').forEach(x => out.push({ o: x.o, t: x.t, s: x.s, tone: x.tone, btn: x.btn, act: x.act, d: x.d }));
    if (typeof plL === 'function') plL().filter(r => r.pid === pid).forEach(r => { const n = Object.keys(r.quotes || {}).length;
      if (/Sent|Quotes in/.test(r.status)) out.push(n >= 3 ? { o: 1, tone: 'warn', t: `${e(r.id)} · ${r.lines.length} items — ${n} quotes in, compare and award`, s: `quotes from ${n} of ${r.vendors.length} vendors`, btn: 'Compare & award', act: 'plCmp', d: { id: r.id } }
        : { o: 2, tone: r.due < TODAY ? 'bad' : 'warn', t: `${e(r.id)} · ${r.lines.length} items — ${n} of ${r.vendors.length} quotes`, s: `quotes due ${fds(r.due)}${r.due < TODAY ? ' — overdue, chase the vendors' : ''}`, btn: 'Record quote', act: 'plQuote', d: { id: r.id } });
      else if (r.status === 'CS approved') out.push({ o: 0, tone: 'warn', t: `${e(r.id)} approved — raise the POs`, s: `${r.lines.length} items`, btn: 'Raise POs', act: 'plPos', d: { id: r.id } }); });
  }
  S.approvals.filter(a => u15Mine(a) && a.pid === pid && ['indent', 'cs', 'csl', 'mis'].includes(a.kind)).forEach(a => out.push({ o: -1, tone: apDue(a) < TODAY ? 'bad' : 'warn', t: `${e(a.ref)} — ${a.kind === 'indent' ? 'indent' : a.kind === 'mis' ? 'issue slip' : 'comparative'} waiting for your approval`, s: `${e(a.t)} · from ${e(a.from || '')}`, btn: 'Review', href: '#approvals?apTab=mine' }));
  return out.sort((a, b) => a.o - b.o);
}
V.procurement = (o => (...a) => {
  const t0 = S.procTab;
  try {
    const se = u15SE(), tab = u15ProcTab(), inner = tab === 'cs' ? 'po' : tab;
    S.procTab = inner; let s = o(...a); if (typeof s !== 'string') return s;
    const pid = S.pf; if (!P(pid) || !S.mm[pid]) return s;
    let flow = ''; if (tab === 'recon') { S.procTab = 'flow'; const f = u15Dom(o(...a)); const fc = [...f.querySelectorAll('section.card')].find(x => /^Material flow/.test(u15H3(x))); if (fc) flow = fc.outerHTML; }
    const R = u15Dom(s), tb = u15Kid(R, x => x.classList.contains('tabs')), ch = R.querySelector('.chain'); if (!tb) return s;
    if (ch) ch.remove();
    /* the two registers that shared one tab are now two steps */
    if (tab === 'cs' || tab === 'po') [...R.querySelectorAll('section.card')].forEach(c => { const h = u15H3(c); if ((tab === 'cs' && /^PO \/ Work Order Register/.test(h)) || (tab === 'po' && /^Comparative Statements/.test(h))) c.remove(); });
    const F = u15ProcFig(pid), steps = (se ? U15_PROC.filter(x => U15_PROC_SE.includes(x[0])) : U15_PROC).map(([k, l], i, L) => Object.assign({ k, l, on: k === tab, act: 'procTab', d: { v: k } }, F[k]));
    const nv = (S.vendors || []).length;
    const tail = se ? '' : `<button type="button" class="u15tail${tab === 'vendors' ? ' on' : ''}" data-act="procTab" data-v="vendors"${tab === 'vendors' ? ' aria-current="step"' : ''}><span class="l">Vendors &amp; subcontractors</span><b>${nv}</b></button>`;
    const bar = u15Dom(u15Bar(steps, { label: 'Procurement steps', tail }));
    /* Site Engineer: "Deliveries to receive" stays the box under the bar; others: what is waiting for them */
    const se1 = se ? [...R.children].find(x => x.matches && x.matches('section.card') && /^Deliveries to receive/.test(u15H3(x))) : null;
    tb.replaceWith(bar);
    const after = R.querySelector('.u15bar');
    if (se1) { const em = se1.querySelector('.empty'); after.after(em && !se1.querySelector('.fw') ? u15Dom(`<div class="u15nxnone"><span aria-hidden="true">✓</span> ${em.innerHTML}</div>`) : se1); if (em && !se1.querySelector('.fw')) se1.remove(); }
    else after.insertAdjacentHTML('afterend', u15Next('proc', u15ProcWait(pid), 'Nothing in purchasing is waiting for you on this project.'));
    /* figures under the bar and the box, before the list (no longer above the steps) */
    const kp = u15Kid(R, x => x.classList.contains('kpis')); if (kp) { if (tab === 'vendors') kp.remove(); else (u15Kid(R, x => x.matches('.u15nx,.u15nxnone')) || se1 || after).after(kp); }
    /* Reconcile opens with the material-flow table (indent → consumption), then the daily check and the D-24 statement */
    if (flow) { const first = u15Kid(R, x => x.matches('section.card') && x !== se1 && !x.classList.contains('u15nx')); if (first) first.before(u15Dom(flow)); else R.appendChild(u15Dom(flow)); }
    return u15Html(R);
  } catch (x) { console.error('ux15 procurement', x); S.procTab = t0; return o(...a); }
  finally { S.procTab = t0; }
})(V.procurement);
if (typeof TL_MAP !== 'undefined' && TL_MAP.procurement) TL_MAP.procurement.forEach(r => { if (r[1] === 'tab:procTab:flow') r[1] = 'tab:procTab:recon'; });

/* ---------- C. Enquiry workspace ---------- */
const U15_ENQ = [['docs', 'Documents'], ['check', 'BOQ check'], ['queries', 'Client queries'], ['rate', 'Rates'], ['quote', 'Quotation'], ['sub', 'Submitted'], ['contract', 'Won, project created']];
const U15_ENQ_STG = ['docs', 'docs', 'check', 'queries', 'queries', 'rate', 'quote', 'sub', 'contract'];   /* enquiry stage 0–8 → step */
const u15EnqDone = (q, k) => k === 'contract' ? !!q.pid : q.stg > U15_ENQ_STG.lastIndexOf(k);
function u15EnqTab(q) {
  let t = (S.enqTab || {})[enqKey(q)];
  if (t === 'disc') t = 'rate';                                             /* the discrepancies are rate issues: shown under Rates */
  if (!t || !U15_ENQ.some(x => x[0] === t)) t = q.stg === 7 ? 'sub' : enqDefaultTab(q);
  return t;
}
function u15EnqSteps(q, tab) {
  const N = q.items.length, k = enqKey(q), cur = U15_ENQ_STG[Math.min(8, Math.max(0, q.stg))];
  const chk = q.items.filter(i => i.chk && i.chk !== 'Pending').length, exc = q.items.filter(i => i.chk && !/OK|Pending/.test(i.chk)).length;
  const qo = (q.queries || []).filter(x => x.status !== 'Answered').length;
  const priced = q.items.filter(i => i.an && anCalc(i.an).rate > 0).length, disc = typeof raIssueCount === 'function' ? raIssueCount(q) : 0;
  const pr = enqPend(q, 'rates'), pq = enqPend(q, 'quote'), qc = N && q.stg >= 6 ? quoteCalc(q) : null;
  const age = q.submitted ? diff(String(q.submitted).slice(0, 10), TODAY) : 0;
  const F = {
    docs: { n: (q.docs || []).length, s: N ? `BOQ received · ${N} items` : q.stg <= 1 && !q.lost ? 'BOQ to upload' : '', tone: N || q.stg > 1 || q.lost ? '' : 'warn' },
    check: { n: N ? `${chk}/${N}` : '', s: !N ? '' : chk < N ? `${N - chk} to check` : exc ? `${exc} exceptions` : 'all OK', tone: N && chk < N ? 'warn' : '' },
    queries: { n: (q.queries || []).length, s: qo ? `${qo} open` : q.boqFinal ? 'BOQ finalised' : enqPend(q, 'boqfinal') ? 'BOQ with the approver' : (q.queries || []).length ? 'all answered' : '', tone: qo ? 'warn' : q.boqFinal ? 'good' : '' },
    rate: { n: N ? `${priced}/${N}` : '', s: q.rateAppr ? 'approved' : pr ? 'with ' + approvalRole(pr) : disc && (q.stg >= 5 || priced) ? `${disc} discrepanc${disc > 1 ? 'ies' : 'y'}` : N && priced === N ? 'all priced' : '', tone: q.rateAppr ? 'good' : disc && (q.stg >= 5 || priced) ? 'warn' : '' },
    quote: { n: qc ? inr(qc.value) : '', s: q.quoteAppr ? 'approved' : pq ? 'with ' + approvalRole(pq) : qc ? `margin ${qc.margin.toFixed(1)}%` : '', tone: q.quoteAppr ? 'good' : '' },
    sub: { n: q.submitted ? (q.rev ? 'R' + q.rev : 'R0') : '', s: q.lost ? 'lost' : q.submitted ? `sent ${fds(String(q.submitted).slice(0, 10))}${!q.won && age > 7 ? ' · follow up' : ''}` : '', tone: q.lost ? 'bad' : !q.won && q.submitted && age > 7 ? 'warn' : '' },
    contract: { n: q.pid && P(q.pid) ? P(q.pid).code : q.won ? 'Won' : '', s: q.pid ? 'project created' : q.won ? 'create the project' : q.lost ? 'Lost' : '', tone: q.pid ? 'good' : q.won ? 'warn' : q.lost ? 'bad' : '' }
  };
  return U15_ENQ.map(([s, l]) => Object.assign({ k: s, l, on: s === tab, st: u15EnqDone(q, s) ? 'done' : s === cur ? (q.lost ? 'lost' : 'cur') : '', act: 'enqTab', d: { k, v: s } }, F[s]));
}
V.enq = (o => k => {
  const q = S.ent === 'EPC' ? enqByKey(k) : null; if (!q) return o(k);
  S.enqTab = S.enqTab || {}; const has = Object.prototype.hasOwnProperty.call(S.enqTab, k), t0 = S.enqTab[k];
  try {
    enqInit(q); const tab = u15EnqTab(q), lock = q.stg >= 4;
    S.enqTab[k] = tab === 'sub' ? 'quote' : tab; const s = o(k);
    const R = u15Dom(s), es = u15Kid(R, x => x.classList.contains('estepper')), tb = u15Kid(R, x => x.classList.contains('tabs')); if (!es || !tb) return s;
    const body = []; for (let n = tb.nextSibling; n; n = n.nextSibling) body.push(n);
    const vc = typeof versionsCard === 'function' && N0(q) ? [/^Quotation versions/, /^Revision comparison/] : [];
    if (tab === 'quote') body.forEach(n => { if (n.matches && n.matches('section.card') && vc.some(r => r.test(u15H3(n)))) n.remove(); });
    if (tab === 'sub') { body.forEach(n => n.remove()); tb.after(u15Dom((typeof quoteSignoff === 'function' ? quoteSignoff(q) : '') + (N0(q) ? versionsCard(q) + revCompareCard(q) : '<div class="empty">No quotation yet.</div>'))); }
    if (tab === 'rate') { const D = u15Dom(enqTabBody(q, 'disc', lock)); const dk = u15Kid(D, x => x.classList.contains('kpis')); if (dk) dk.remove(); R.appendChild(D); }   /* its own tiles left out: the list says the same */
    /* won / lost / revised quotation: only in the Next step box */
    R.querySelectorAll('[data-act="enqWon"],[data-act="enqLost"],[data-act="quoteRev"]').forEach(b => { if (!b.closest('.nextbar')) b.remove(); });
    es.replaceWith(u15Dom(u15Bar(u15EnqSteps(q, tab), { label: 'Enquiry steps' })));
    tb.remove();
    return u15Html(R);
  } catch (x) { console.error('ux15 enquiry', x); if (has) S.enqTab[k] = t0; else delete S.enqTab[k]; return o(k); }
  finally { if (has) S.enqTab[k] = t0; else delete S.enqTab[k]; }
})(V.enq);

/* ---------- D. Project page: what must be in place before site starts (Overview tab, until site has started) ---------- */
const u15Has = v => !!v && v !== '—';
function u15StartSteps(p) {
  const pid = p.id, w = (S.wbs || {})[pid], els = (w && w.els) || [], L2 = els.filter(x => x.lvl === 2), pl = L2.filter(x => x.ts && x.tf).length;
  const tm = (S.team || {})[pid] || {}, raci = (S.raci || {})[pid], rb = raci ? raci.filter(raciCheck).length : -1;
  const c = (S.contracts || {})[pid], base = c && c.base, D = S.dprs.filter(d => d.pid === pid), d1 = D.map(d => d.date).sort()[0];
  const q = (S.enquiries || []).find(x => x.pid === pid), late = p.start && p.start <= TODAY;
  const miss = [['PMCIV', 'PM – Civil'], ['SE', 'Site Engineer']].filter(([k]) => !u15Has(tm[k])).map(x => x[1]), tmOk = !miss.length;
  const L = [
    { k: 'made', l: 'Project created', done: true, n: p.code, s: q ? 'from enquiry ' + q.id : '', noLink: true },
    { k: 'wbs', l: 'WBS assigned', done: els.length > 0, n: els.length || '', s: els.length ? 'elements' : 'not assigned', href: '#wbs', act: 'pfTo', d: { pid },
      nx: { t: 'Assign the WBS', s: 'Project Planning Head — from a WBS template or from the quotation', btn: 'Open Project WBS' } },
    { k: 'time', l: 'Timeline planned', done: L2.length > 0 && pl === L2.length, n: L2.length ? `${pl}/${L2.length}` : '', s: !L2.length ? '' : pl === L2.length ? (w.start && w.end ? `${fds(w.start)} – ${fds(w.end)}` : 'planned') : `${L2.length - pl} to plan`, href: '#wbs', act: 'pfTo', d: { pid },
      nx: { t: 'Plan the timeline', s: 'Project Planning Head — start, duration and finish for every WBS element', btn: 'Open Project WBS' } },
    { k: 'team', l: 'Team & RACI', done: tmOk && rb === 0, n: Object.values(tm).filter(u15Has).length || '', s: !tmOk ? miss.join(' and ') + ' to assign' : rb ? (rb < 0 ? 'RACI to set up' : `${rb} RACI rows to fix`) : 'complete', act: 'pTab', d: { pid, v: 'team' },
      nx: !tmOk ? { t: 'Assign the ' + miss.join(' and the '), s: 'MD — on the project’s Team tab', btn: 'Open Team' } : { t: rb < 0 ? 'Set up the RACI' : `Complete the RACI — ${rb} row${rb > 1 ? 's' : ''} need one A and at least one R`, s: 'Project Planning Head', btn: 'Open Team' } },
    c ? { k: 'base', l: 'Baseline locked', done: !!(base && base.locked), n: base ? 'v' + base.v : '', s: base && base.locked ? 'locked' : 'not locked', act: 'u15Bill', d: { pid, v: 'baseline' },
      nx: { t: 'Lock the contract baseline', s: 'PM – Commercial — quantities and rates bills are measured against', btn: 'Open contract baseline' } } : null,
    { k: 'site', l: 'Site started', done: D.length > 0, n: D.length || '', s: d1 ? 'first DPR ' + fds(d1) : p.start ? (late ? 'was due ' : 'starts ') + fds(p.start) : '', href: '#diary', act: 'pfTo', d: { pid },
      nx: { t: 'Submit the first daily report (DPR)', s: `Site Engineer${p.start ? ' — site start ' + fds(p.start) : ''}`, btn: dprOk(p) && canSee('diary') ? 'Open site diary' : '', tone: late ? 'bad' : '' } }
  ].filter(Boolean);
  const cur = L.find(x => !x.done); L.forEach(x => { x.st = x.done ? 'done' : x === cur ? 'cur' : ''; if (!x.done && x.k !== 'made' && !x.tone) x.tone = x === cur && late ? 'bad' : x === cur ? 'warn' : ''; });
  if (!canSee('wbs')) L.filter(x => x.k === 'wbs' || x.k === 'time').forEach(x => { x.noLink = true; });
  if (!canSee('billing')) L.filter(x => x.k === 'base').forEach(x => { x.noLink = true; });
  if (!canSee('diary')) L.filter(x => x.k === 'site').forEach(x => { x.noLink = true; });
  return L;
}
/* the start steps still open, as "Next step" rows (shown in the project's Next step box, ux17.js) */
const u15StartItems = L => L.filter(x => !x.done && x.nx).map(x => ({ t: x.nx.t, s: x.nx.s, tone: x.nx.tone || (x.st === 'cur' ? 'warn' : ''), btn: x.noLink ? '' : x.nx.btn, href: x.href, act: x.act, d: x.d }));
V.project = (o => id => {
  const s = o(id); if (typeof s !== 'string') return s;
  try {
    const p = P(String(id).toUpperCase()); if (!p || !entOk(p) || p.stage >= 8 || ((S.pTab || {})[p.id] || 'overview') !== 'overview') return s;
    const L = u15StartSteps(p); if (L.every(x => x.done)) return s;
    const R = u15Dom(s), body = R.querySelector('.ptab-body'); if (!body) return s;
    /* phase 3: what is missing is listed in the project's "Next step" box (ux17.js), so only the bar is added here */
    body.insertBefore(u15Dom(u15Bar(L, { label: 'Before site starts', cls: 'u15start' })), body.firstChild);
    return u15Html(R);
  } catch (x) { console.error('ux15 project', x); return s; }
})(V.project);

/* ---------- E. Site day to bill: Attendance · Site diary · DPR review · Measurement Book · Billing, linked ---------- */
function u15Unbilled(pid) {
  const c = (S.contracts || {})[pid]; if (!c || !c.items || typeof computeLines !== 'function') return 0;
  const open = (S.raBills || []).find(b => b.pid === pid && b.status === 'Draft');
  try { return computeLines(pid, null, TODAY, open && open.id).reduce((t, l) => t + l.qty * ((c.items[l.i] || {}).rate || 0), 0); } catch (x) { return 0; }
}
const u15RaProjs = ps => ps.filter(p => S.ent === 'EPC' && (S.contracts || {})[p.id] && p.stage >= 4 && p.stage <= 8);
function u15DaySteps(here) {
  const pf = S.pf && S.pf !== 'ALL' && P(S.pf) && entOk(P(S.pf)) ? S.pf : null;
  const ps = projs().filter(p => !pf || p.id === pf), ids = new Set(ps.map(p => p.id));
  const u = (typeof sessUser === 'function' && sessUser()) || (typeof curUser === 'function' && curUser()) || null;
  const us = (S.users || []).filter(x => x.active && x.role !== 'MD' && (x.ents || []).includes(S.ent));
  const pin = (S.punches || []).filter(x => x.date === TODAY && x.in && us.some(y => y.id === x.uid)).length;
  const me = u && typeof punchToday === 'function' ? punchToday(u.id) : null;
  const site = ps.filter(dprOk), filed = site.filter(p => S.dprs.some(d => d.pid === p.id && d.date === TODAY)).length;
  const rv = S.approvals.filter(a => a.kind === 'dpr' && a.status === 'Pending' && ids.has(a.pid));
  const pend = typeof pendLines === 'function' ? pendLines(pf).filter(x => ids.has(x.d.pid)) : [], old = pend.filter(x => x.age > 48).length;
  const ra = u15RaProjs(ps), unb = ra.reduce((t, p) => t + u15Unbilled(p.id), 0), dr = (S.raBills || []).filter(b => ids.has(b.pid) && b.status === 'Draft').length;
  const apr = rv.some(u15Mine);
  const L = [
    { k: 'attendance', l: 'Punch in', n: us.length ? `${pin}/${us.length}` : pin, s: me && me.in ? `you: in at ${me.in.t}` : 'you: not punched in', tone: me && me.in ? '' : 'warn', href: '#attendance' },
    { k: 'diary', l: 'DPR', n: site.length ? `${filed}/${site.length}` : '', s: site.length ? (filed < site.length ? `${site.length - filed} not filed today` : 'all filed today') : '', tone: site.length && filed < site.length ? 'warn' : site.length ? 'good' : '', href: '#diary' },
    { k: 'review', l: 'PM review', n: rv.length, s: rv.length ? (apr ? 'waiting for you' : `with ${DPR_APPROVER}`) : 'none waiting', tone: rv.length ? 'warn' : '', href: apr ? '#approvals?apTab=mine' : '#approvals?apTab=all' },
    { k: 'mb', l: 'Work verified (MB)', n: pend.length, s: pend.length ? `to verify${old ? ` · ${old} older than 48 h` : ''}` : 'nothing to verify', tone: old ? 'bad' : pend.length ? 'warn' : '', href: '#mb' },
    ra.length && canSee('billing') ? { k: 'billing', l: 'In the RA bill', n: unb > 1 ? inr(unb) : dr || '', s: unb > 1 ? 'verified, not yet billed' : dr ? `${dr} draft bill${dr > 1 ? 's' : ''}` : 'billed up to date', tone: unb > 1 ? 'warn' : '', href: '#billing?billTab=ra' } : null
  ].filter(Boolean);
  L.forEach(x => { x.on = x.k === here; const rk = x.k === 'review' ? 'approvals' : x.k; if (!canSee(rk)) x.noLink = true; });
  return L;
}
function u15DayWait() {
  const out = [], pf = S.pf && S.pf !== 'ALL' && P(S.pf) ? S.pf : null, ps = projs().filter(p => !pf || p.id === pf), ids = new Set(ps.map(p => p.id));
  if (S.role === 'Site Engineer' && typeof seWaitItems === 'function') seWaitItems(['dpr']).forEach(x => out.push(x));
  S.approvals.filter(a => a.kind === 'dpr' && u15Mine(a) && ids.has(a.pid)).sort((a, b) => String(a.on || '').localeCompare(String(b.on || ''))).forEach(a => { const d = S.dprs.find(x => x.id === a.ref);
    out.push({ o: 2, tone: apDue(a) < TODAY ? 'bad' : 'warn', t: `Daily report to review — ${e(pname(a.pid))}${d ? ' · ' + fds(d.date) : ''}`, s: `from ${e(a.from || '')} · approve it or return it with remarks`, btn: 'Review', act: 'viewDpr', d: { id: a.ref } }); });
  if (S.role === DPR_APPROVER) { const by = {}; (typeof pendLines === 'function' ? pendLines(pf) : []).filter(x => ids.has(x.d.pid)).forEach(x => { by[x.d.pid] = by[x.d.pid] || []; by[x.d.pid].push(x); });
    Object.entries(by).forEach(([pid, L]) => { const o48 = L.filter(x => x.age > 48).length; out.push({ o: 3, tone: o48 ? 'bad' : 'warn', t: `${L.length} DPR line${L.length > 1 ? 's' : ''} to verify — ${e(pname(pid))}`, s: o48 ? `${o48} older than 48 hours` : 'quantities reach the bill only after you verify them', btn: 'Verify', href: '#mb', act: 'pfTo', d: { pid } }); }); }
  if (S.role === 'Billing Engineer' || S.role === 'PM – Commercial') u15RaProjs(ps).forEach(p => { const v = u15Unbilled(p.id), dr = (S.raBills || []).find(b => b.pid === p.id && b.status === 'Draft');
    if (v > 1) out.push({ o: 4, tone: 'warn', t: `${inr(v)} of verified work not yet billed — ${e(p.short)}`, s: dr ? `draft ${e(dr.no)} is open` : 'prepare the next RA bill', btn: dr ? 'Open draft' : 'Prepare RA bill', act: 'billFor', d: { pid: p.id } }); });
  return out.sort((a, b) => (a.o || 0) - (b.o || 0));
}
const U15_DAY_ROLES = ['MD', 'Project Planning Head', 'PM – Civil', 'PM – Commercial', 'PMC', 'Site Engineer', 'Billing Engineer'];   /* the people in the site-to-bill flow */
function u15DayPage(o, here) {
  return (...a) => { const s = o(...a); if (typeof s !== 'string' || !U15_DAY_ROLES.includes(S.role)) return s;
    try { const R = u15Dom(s), ph = u15Kid(R, x => x.classList.contains('ph')); if (!ph) return s;
      ph.after(u15Dom(u15Bar(u15DaySteps(here), { label: 'Site day to bill', cls: 'u15day' }) + u15Next('day:' + here, u15DayWait(), false)));
      return u15Html(R); } catch (x) { console.error('ux15 ' + here, x); return s; } };
}
['attendance', 'diary', 'mb'].forEach(k => { if (V[k]) V[k] = u15DayPage(V[k], k); });

/* ---------- F. Billing: client RA bills (Work verified · RA bill drafted · Approved · Sent to client · Collected) and
              subcontractor bills (Work verified (MB) · Sub bill · Approved · Paid); a step shows the bills in it ---------- */
const U15_RA = { draft: b => b.status === 'Draft', appr: b => /^With /.test(b.status), sent: b => b.status === 'Submitted to client' || b.status === 'Certified', paid: b => b.status === 'Paid' };
const U15_SB = { prep: b => !/^Certified|Paid/.test(b.status || ''), cert: b => /^Certified/.test(b.status || ''), paid: b => b.status === 'Paid' };
function u15RaSteps(pid, tab) {
  const B = (S.raBills || []).filter(b => b.pid === pid), n = k => B.filter(U15_RA[k]).length, sel = tab === 'bills' ? 'paid' : (S.raStepSel || 'ver');
  const unb = u15Unbilled(pid), mine = B.filter(b => u15Mine(raPend(b))).length, cert = B.filter(b => b.status === 'Certified').length;
  const chase = B.filter(b => b.status === 'Submitted to client' && b.subAt && diff(String(b.subAt).slice(0, 10), TODAY) > 30).length;
  return [
    { k: 'ver', l: 'Work verified', n: unb > 1 ? inr(unb) : '', s: unb > 1 ? 'not yet billed' : 'billed up to date', tone: unb > 1 ? 'warn' : '', act: 'u15Ra', d: { v: 'ver' } },
    { k: 'draft', l: 'RA bill drafted', n: n('draft'), s: n('draft') ? B.find(U15_RA.draft).no + (B.find(U15_RA.draft).ret ? ' · returned' : ' · open') : '', tone: B.some(b => b.status === 'Draft' && b.ret) ? 'bad' : n('draft') ? 'warn' : '', act: 'u15Ra', d: { v: 'draft' } },
    { k: 'appr', l: 'Approved', n: n('appr'), s: mine ? 'waiting for you' : n('appr') ? 'with ' + approvalRole(raPend(B.find(U15_RA.appr)) || { role: B.find(U15_RA.appr).status.replace(/^With /, '') }) : '', tone: mine ? 'warn' : '', act: 'u15Ra', d: { v: 'appr' } },
    { k: 'sent', l: 'Sent to client', n: n('sent'), s: chase ? `${chase} to chase` : cert ? `${cert} certified` : n('sent') ? 'awaiting certification' : '', tone: chase ? 'bad' : '', act: 'u15Ra', d: { v: 'sent' } },
    { k: 'paid', l: 'Collected', n: n('paid'), s: cert ? `${cert} to collect` : '', tone: cert ? 'warn' : '', act: 'billTab', d: { v: 'bills' } }
  ].map(x => Object.assign(x, { on: x.k === sel }));
}
function u15RaWait(pid) {
  const out = [], B = (S.raBills || []).filter(b => b.pid === pid), p = P(pid);
  if (['Billing Engineer', 'MD'].includes(S.role)) {
    B.filter(b => b.status === 'Draft' && b.ret).forEach(b => out.push({ o: 0, tone: 'bad', t: `${e(b.no)} was returned — ${e(b.ret.stage || '')}`, s: e(b.ret.remark || 'correct it and send it again'), btn: 'Open bill', act: 'u15RaOpen', d: { id: b.id } }));
    if (S.role === 'Billing Engineer') { const v = u15Unbilled(pid), dr = B.find(b => b.status === 'Draft' && !b.ret);
      if (dr) out.push({ o: 1, tone: 'warn', t: `${e(dr.no)} is a draft — send it to PM – Civil for the check`, s: `up to ${fds(dr.to)}`, btn: 'Open bill', act: 'u15RaOpen', d: { id: dr.id } });
      else if (v > 1) out.push({ o: 1, tone: 'warn', t: `${inr(v)} of verified work not yet billed — ${e(p.short)}`, s: 'prepare the next RA bill from the Measurement Book', btn: 'Prepare RA bill', act: 'u15RaDraft', d: { pid } }); }
  }
  B.filter(b => u15Mine(raPend(b))).forEach(b => out.push({ o: 0, tone: apDue(raPend(b)) < TODAY ? 'bad' : 'warn', t: `${e(b.no)} waiting for your check`, s: `${inr(billTotals(b).gross)} gross · up to ${fds(b.to)}`, btn: 'Review', act: 'u15RaOpen', d: { id: b.id } }));
  if (['Accounts', 'Billing Engineer', 'PM – Commercial'].includes(S.role)) {
    B.filter(b => b.status === 'Submitted to client').forEach(b => { const age = b.subAt ? diff(String(b.subAt).slice(0, 10), TODAY) : 0;
      out.push({ o: 2, tone: age > 30 ? 'bad' : '', t: `${e(b.no)} with the client for ${age} day${age === 1 ? '' : 's'}${age > 30 ? ' — chase the certification' : ''}`, s: 'record the certification when it comes', btn: 'Record certification', act: 'raCert2', d: { id: b.id } }); });
    if (S.role === 'Accounts') B.filter(b => b.status === 'Certified').forEach(b => out.push({ o: 1, tone: 'warn', t: `${e(b.no)} certified — collect the payment`, s: `certified ${b.certAt ? fds(String(b.certAt).slice(0, 10)) : ''}`, btn: 'Record payment', act: 'raPaid', d: { id: b.id } }));
  }
  return out.sort((a, b) => a.o - b.o);
}
function u15SbSteps(pid) {
  const W = (S.subWO || []).filter(w => w.pid === pid), to = S.sbTo || TODAY, B = (S.contractorBills || []).filter(b => b.mb && b.pid === pid), n = k => B.filter(U15_SB[k]).length, sel = S.sbStepSel || 'ver';
  const val = W.reduce((t, w) => t + woLines(w, to).reduce((a, l) => a + (l.ncr ? 0 : l.qty * l.rate), 0), 0), mine = B.filter(b => u15Mine(S.approvals.find(a => a.kind === 'cbill' && a.ref === b.id && a.status === 'Pending'))).length;
  return [
    { k: 'ver', l: 'Work verified (MB)', n: val > 1 ? inr(val) : '', s: val > 1 ? 'ready to bill' : W.length ? 'nothing new to bill' : 'no work order', tone: val > 1 ? 'warn' : '' },
    { k: 'prep', l: 'Sub bill', n: n('prep'), s: mine ? 'waiting for you' : n('prep') ? 'with PM – Civil' : '', tone: mine ? 'warn' : B.some(b => /Returned/.test(b.status)) ? 'bad' : '' },
    { k: 'cert', l: 'Approved', n: n('cert'), s: n('cert') ? 'with Accounts to pay' : '', tone: n('cert') ? 'warn' : '' },
    { k: 'paid', l: 'Paid', n: n('paid'), s: '' }
  ].map(x => Object.assign(x, { on: x.k === sel, act: 'u15Sb', d: { v: x.k } }));
}
function u15SbWait(pid) {
  const out = [], to = S.sbTo || TODAY, B = (S.contractorBills || []).filter(b => b.mb && b.pid === pid);
  if (['Billing Engineer', 'MD'].includes(S.role)) (S.subWO || []).filter(w => w.pid === pid).forEach(w => { const v = woLines(w, to).reduce((a, l) => a + (l.ncr ? 0 : l.qty * l.rate), 0);
    if (v > 1) out.push({ o: 1, tone: 'warn', t: `${inr(v)} verified for ${e(w.con)} — prepare the sub bill`, s: `${e(w.id)} · from the Measurement Book up to ${fds(to)}`, btn: 'Prepare sub bill', act: 'sbMake', d: { id: w.id } }); });
  B.filter(b => u15Mine(S.approvals.find(a => a.kind === 'cbill' && a.ref === b.id && a.status === 'Pending'))).forEach(b => out.push({ o: 0, tone: 'warn', t: `${e(b.id)} · ${e(b.con)} — certify the bill`, s: `net ${inr(cbCalc(b).net)}`, btn: 'Review', act: 'sbView', d: { id: b.id } }));
  if (S.role === 'Accounts') B.filter(U15_SB.cert).forEach(b => out.push({ o: 2, tone: 'warn', t: `${e(b.id)} · ${e(b.con)} certified — to pay`, s: `net ${inr(cbCalc(b).net)}`, btn: 'Open', act: 'sbView', d: { id: b.id } }));
  return out.sort((a, b) => a.o - b.o);
}
/* keep only the rows of a register that are at the chosen step (rows are drawn newest first, as the list is) */
function u15Rows(R, title, list, keep, none) {
  const c = [...R.querySelectorAll('section.card')].find(x => title.test(u15H3(x))); if (!c) return null;
  const tr = [...c.querySelectorAll('tbody > tr')]; if (tr.length !== list.length) return null;
  tr.forEach((r, i) => { if (!keep(list[i])) r.remove(); });
  if (!c.querySelector('tbody > tr')) { const t = c.querySelector('.tbl'); if (t) t.outerHTML = `<div class="empty">${none || 'No bills at this step.'}</div>`; }
  return c;
}
V.billing = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string' || S.ent !== 'EPC') return s;
  try {
    const tab = S.billTab || 'ra'; if (!['ra', 'bills', 'subs'].includes(tab)) return s;
    const R = u15Dom(s), tb = u15Kid(R, x => x.classList.contains('tabs')); if (!tb) return s;
    const pid = S.billP; if (!P(pid)) return s;
    let html = '';
    if (tab === 'subs') {
      html = u15Bar(u15SbSteps(pid), { label: 'Subcontractor bill steps', cls: 'u15bill' }) + u15Next('sb:' + pid, u15SbWait(pid), false);
      const k = S.sbStepSel || 'ver'; if (k !== 'ver') u15Rows(R, /^Subcontractor bills from the MB/, (S.contractorBills || []).filter(b => b.mb && b.pid === pid).slice().reverse(), U15_SB[k]);
    } else {
      if (!(S.contracts || {})[pid]) return s;
      html = u15Bar(u15RaSteps(pid, tab), { label: 'Client bill steps', cls: 'u15bill' }) + u15Next('ra:' + pid, u15RaWait(pid), false);
      const fl = u15Kid(R, x => x.classList.contains('raflow')); if (fl) fl.remove();   /* the fixed strip of who checks: now the step bar */
      const k = S.raStepSel || 'ver'; if (tab === 'ra' && k !== 'ver' && U15_RA[k]) u15Rows(R, /^RA bills ·/, (S.raBills || []).filter(b => b.pid === pid).slice().reverse(), U15_RA[k]);
    }
    tb.after(u15Dom(html));
    return u15Html(R);
  } catch (x) { console.error('ux15 billing', x); return s; }
})(V.billing);

/* ---------- G. Quality: the NCR steps above the NCR register — Raised · Acknowledged · Disposition · CAPA · Rework ·
              Verification · Closed (the statuses of MG-SOP-QA-002, grouped); a step shows the NCRs at it. "Next step" = the NCRs
              waiting for the signed-in person, with the date due — the same rules as the buttons in the NCR window. ---------- */
const U15_NCR = [['raised', 'Raised', ['Raised']], ['ack', 'Acknowledged', ['Acknowledged']], ['disp', 'Disposition', ['Disposition decided']], ['capa', 'CAPA', ['CAPA submitted', 'CAPA accepted']], ['work', 'Rework', ['Rework in progress', 'Reopened']], ['ver', 'Verification', ['Ready for verification']], ['closed', 'Closed', ['Closed']]];
const u15NcrK = n => (U15_NCR.find(x => x[2].includes(ncrSt(n))) || U15_NCR[0])[0];
const u15NcrLate = n => !n.closed && n.target && n.target < TODAY;
const u15NcrHrs = n => { const at = n.at || (n.date ? n.date + ' 09:00' : ''); return at ? ncrHrs(at) : 0; };   /* hours since it was raised (older NCRs carry only the date) */
const u15NcrList = () => inPf(S.ncrs || []).slice().sort((a, b) => (!!a.closed - !!b.closed) || (a.date < b.date ? 1 : -1));   /* the register's own order */
function u15NcrSteps(sel) {
  const L = inPf(S.ncrs || []);
  const txt = {
    raised: G => { const l = G.filter(n => !n.ack && u15NcrHrs(n) > 24).length; return l ? [`${l} not acknowledged in 24 h`, 'bad'] : G.length ? ['to acknowledge', 'warn'] : ['', '']; },
    ack: G => G.length ? ['disposition to decide', 'warn'] : ['', ''],
    disp: G => { const c = G.filter(n => n.dispOk === 0).length; return c ? [`${c} concession with the MD`, 'warn'] : G.length ? ['root cause & CAPA due', 'warn'] : ['', '']; },
    capa: G => { const sub = G.filter(n => ncrSt(n) === 'CAPA submitted').length; return sub ? [`${sub} with the QE`, 'warn'] : G.length ? [`${G.length} rework to start`, 'warn'] : ['', '']; },
    work: G => { const ro = G.filter(n => ncrSt(n) === 'Reopened').length; return ro ? [`${ro} reopened`, 'bad'] : G.length ? ['in progress', 'warn'] : ['', '']; },
    ver: G => { const ph = G.filter(n => ncrSev(n) === 'Major' && !n.pph).length; return ph ? [`${ph} for the Planning Head`, 'warn'] : G.length ? ['QE to verify', 'warn'] : ['', '']; },
    closed: () => ['', '']
  };
  return U15_NCR.map(([k, l]) => { const G = L.filter(n => u15NcrK(n) === k), late = G.filter(u15NcrLate).length, [s, tone] = txt[k](G);
    return { k, l, n: G.length, s: late ? `${late} past the target date` : s, tone: late ? 'bad' : tone, on: k === sel, act: 'u15Ncr', d: { v: k === sel ? '' : k }, title: `${l}: ${G.length} NCR${G.length === 1 ? '' : 's'}${k === sel ? ' — click again to see every NCR' : ' — click to list them'}` }; });
}
function u15NcrDo(n) {
  if (n.closed) return '';
  const st = ncrSt(n), r = S.role, sev = ncrSev(n), ap = n.ap && S.approvals.find(a => a.id === n.ap);
  if (r === 'Site Engineer') return typeof seNcrAct === 'function' ? seNcrAct(n) : '';
  if (r === 'PM – Civil' && !n.ack && st === 'Raised' && u15NcrHrs(n) <= 24) return 'record the acknowledgement';   /* after 24 h it is treated as accepted */
  if ((r === 'PM – Civil' || r === 'Quality Engineer') && (st === 'Raised' || st === 'Acknowledged') && !n.disp) return 'decide the disposition';
  if (r === 'Quality Engineer' && st === 'CAPA submitted') return 'accept or return the root cause and CAPA';
  if (r === 'Project Planning Head' && st === 'Ready for verification' && sev === 'Major' && !n.pph) return 'review it before it is closed';
  if (r === 'Quality Engineer' && st === 'Ready for verification' && (sev !== 'Major' || n.pph)) return n.out ? 'verify the rework and close it' : 'verify the rework — the cost and outcome are still to be recorded';
  if ((r === 'PM – Commercial' || r === 'Billing Engineer') && !n.out && (st === 'Rework in progress' || st === 'Ready for verification')) return 'record the cost and outcome (needed before it is closed)';
  if (n.dispOk === 0 && u15Mine(ap)) return 'approve or reject the concession (use as is)';
  return '';
}
function u15NcrWait() {
  return inPf(S.ncrs || []).map(n => [n, u15NcrDo(n)]).filter(x => x[1]).map(([n, w]) => {
    const sev = ncrSev(n), resp = (NCR_SEV[sev] || {}).resp || 24, hrs = u15NcrHrs(n); let due = '', over = false;
    if (/acknowledgement/.test(w)) { over = hrs > 24; due = `due within 24 h of raising${over ? ' — overdue' : ''}`; }
    else if (/disposition/.test(w)) { over = hrs > resp; due = `due within ${resp} h of raising${over ? ' — overdue' : ''}`; }
    else if (n.target) { over = n.target < TODAY; due = `target ${fds(n.target)}${over ? ' — overdue' : ''}`; }
    return { o: over ? 0 : 1, tone: over ? 'bad' : 'warn', t: `${e(n.id)} — ${e(w)}`, s: `${e(sev)} · ${e(String(n.d || '').slice(0, 80))} · ${e(pname(n.pid))}${due ? ' · ' + due : ''}`, btn: 'Open', act: 'ncrView', d: { id: n.id } };
  }).sort((a, b) => a.o - b.o);
}
const U15_NCR_ROLES = ['MD', 'PM – Civil', 'Quality Engineer', 'Project Planning Head', 'PM – Commercial', 'Billing Engineer'];
/* the page has three parts, chosen at the end of the bar: NCRs (the steps), Inspections (checklists & pour cards), Tests */
const u15QualTab = () => ['insp', 'tests'].includes(S.qualTab) ? S.qualTab : 'ncr';
V.quality = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string') return s;
  try {
    const R = u15Dom(s), find = re => [...R.querySelectorAll('section.card')].find(x => re.test(u15H3(x))), nc = find(/^Non-Conformance Register/); if (!nc) return s;
    const se = typeof focusOn === 'function' && focusOn(), tab = se ? 'ncr' : u15QualTab(), sel = tab === 'ncr' ? S.ncrStepSel || '' : '';
    if (sel && U15_NCR.some(x => x[0] === sel)) { const c = u15Rows(R, /^Non-Conformance Register/, u15NcrList(), n => u15NcrK(n) === sel, 'No NCRs at this step.'); const row = c && c.querySelector('header .row'); if (row) row.insertAdjacentHTML('afterbegin', '<button type="button" class="btn sm" data-act="u15Ncr" data-v="">Show every NCR</button>'); }
    const steps = u15NcrSteps(sel);
    /* a Site Engineer's page keeps its own layout: "Waiting for you" (the same NCR rows), the register, the rest folded */
    if (se) { nc.before(u15Dom(u15Bar(steps, { label: 'NCR steps', cls: 'u15ncr' }))); return u15Html(R); }
    const ic = find(/^Inspection checklists/), tc = find(/^Test Register/), kp = u15Kid(R, x => x.classList.contains('kpis')), ph = u15Kid(R, x => x.classList.contains('ph')); if (!ph) return s;
    const T = inPf(S.tests || []), C = inPf(S.checklists || []), fail = T.filter(t => t.pass === 0 || (t.r28 != null && t.req != null && t.r28 < t.req)).length, held = C.filter(c => !/Signed|Approved/.test(c.status || '')).length;
    const tail = (k, l, n, st, tone) => `<button type="button" class="u15tail${tab === k ? ' on' : ''}" data-act="qualTab" data-v="${k}"${tab === k ? ' aria-current="step"' : ''}><span class="l">${l}</span><b>${n}</b><span class="s ${tone}">${st || '&nbsp;'}</span></button>`;
    const tails = tail('insp', 'Inspections', C.length, held ? `${held} awaiting sign-off` : '', held ? 'warn' : '') + tail('tests', 'Tests', T.length, fail ? `${fail} failed` : '', fail ? 'bad' : '');
    const part = tab === 'insp' ? ic : tab === 'tests' ? tc : nc;
    [nc, ic, tc].forEach(c => { if (c && c !== part) { const g = c.parentElement; c.remove(); if (g && g.classList && g.classList.contains('grid') && !g.children.length) g.remove(); } });
    if (part && part.parentElement && part.parentElement.classList.contains('grid')) { const g = part.parentElement; g.replaceWith(part); }
    const box = tab === 'ncr' ? u15Next('ncr', u15NcrWait(), U15_NCR_ROLES.includes(S.role) ? 'No NCR is waiting for you.' : false) : '';
    ph.after(u15Dom(u15Bar(steps, { label: 'Quality: NCR steps, inspections and tests', cls: 'u15ncr', tail: tails }) + box));
    if (kp) (u15Kid(R, x => x.matches('.u15nx,.u15nxnone')) || u15Kid(R, x => x.classList.contains('u15bar'))).after(kp);
    if (part) { const anchor = kp || u15Kid(R, x => x.matches('.u15nx,.u15nxnone')) || u15Kid(R, x => x.classList.contains('u15bar')); if (part.parentNode !== anchor.parentNode || part.previousElementSibling !== anchor) anchor.after(part); }
    return u15Html(R);
  } catch (x) { console.error('ux15 quality', x); return s; }
})(V.quality);
/* the main button follows the part: + Raise NCR, + Inspection checklist or + Test with report */
if (typeof U13_MAIN !== 'undefined') U13_MAIN.quality = () => (typeof focusOn === 'function' && focusOn()) ? '' : ({ insp: 'clUse', tests: 'newTest' })[u15QualTab()] || 'newNcr';
/* figure tiles that open a card on another part of the page (or a step of a bar) still work */
const U15_TL = { quality: [[/^non-conformance register/, 'ncr'], [/^test register/, 'tests'], [/^inspection checklists/, 'insp']] };
const u15TlPart = t => { const cd = String(t || '').split('|').find(p => p.startsWith('card:')), m = cd && (U15_TL[route] || []).find(x => x[0].test(cd.slice(5).toLowerCase())); return m ? m[1] : null; };
const u15TlBtn = t => { const tb = String(t || '').split('|').find(p => p.startsWith('tab:')); if (!tb) return null; const [, a, v] = tb.split(':'); return document.querySelector(`#work .u15bar [data-act="${a}"][data-v="${v}"]`); };
if (typeof tlOk === 'function') tlOk = (o => t => o(t) || !!u15TlPart(t) || !!u15TlBtn(t))(tlOk);
if (ACT15.tlGo) ACT15.tlGo = (o => d => {
  const q = u15TlPart(d.t); if (q && route === 'quality' && u15QualTab() !== q) { S.qualTab = q; S.ncrStepSel = ''; rerender(); return setTimeout(() => o(d), 60); }
  const b = u15TlBtn(d.t); if (b && !b.classList.contains('on')) { b.click(); return setTimeout(() => o(d), 60); }
  return o(d);
})(ACT15.tlGo);
if (typeof TL_MAP !== 'undefined' && TL_MAP.quality) TL_MAP.quality.forEach(r => { if (/Non-Conformance/.test(r[1])) r[1] = 'card:Non-Conformance Register'; });

/* ---------- H. Changes: one row — RFI · Change request · Cost & time impact · Approved · Variation · Baseline revised, then
              Submittals and Drawings at the end of the bar (it replaces the two tabs). A step shows its register: the change
              register filtered by where each change is; Variation = the client VO register (D-37) and the quantity variations from
              billing; Baseline revised = the contract baseline versions. "Next step" = changes waiting for the person's approval
              or impact, client decisions to record, overdue replies. Matri Globe only: Variation and Baseline (client contracts). ---------- */
const U15_CHG = ['rfi', 'cr', 'imp', 'appr', 'vo', 'base', 'sub', 'drg'];
const u15CrPend = c => /^Pending/.test(c.status || '');
const u15CrOk = c => /^Approved/.test(c.status || '');
const u15ChgPs = () => (S.pf === 'ALL' ? projs() : [P(S.pf)]).filter(p => p && entOk(p));
const u15Bases = () => S.ent !== 'EPC' ? [] : u15ChgPs().filter(p => ((S.contracts || {})[p.id] || {}).base).map(p => [p, S.contracts[p.id].base]);
function u15ChgTab() { let t = S.chgTab; if (!t || !U15_CHG.includes(t) || (S.ent !== 'EPC' && t === 'vo') || (t === 'base' && !u15Bases().length)) t = 'cr'; return t; }
function u15ChgSteps(tab) {
  const RF = inPf(S.rfis || []), CR = inPf(S.crs || []), VO = inPf(S.vos || []), QV = inPf(S.qvars || []);
  const open = RF.filter(r => r.status === 'Open'), wd = r => workDaysBetween(r.date, TODAY), l5 = open.filter(r => wd(r) > 5).length, l2 = open.filter(r => wd(r) > 2).length;
  const pend = CR.filter(u15CrPend), ok = CR.filter(u15CrOk), ret = CR.filter(c => /Returned/.test(c.status || '')).length;
  const mine = pend.filter(c => u15Mine(S.approvals.find(a => a.kind === 'cr' && a.ref === c.id && a.status === 'Pending'))).length;
  const sum = (L, k) => L.reduce((t, c) => t + (+c[k] || 0), 0), imp = L => { const d = sum(L, 'days'); return `${inr(sum(L, 'cost'))} · ${d} day${d === 1 ? '' : 's'}`; };
  const vCl = VO.filter(v => v.status === 'With client').length + QV.filter(v => v.status === 'With client').length, vMg = QV.filter(v => v.status === 'With manager').length;
  const B = u15Bases(), bP = S.approvals.filter(a => a.kind === 'baseline' && a.status === 'Pending' && B.some(([p]) => p.id === a.pid)).length, one = B.length === 1 ? B[0][1] : null;
  return [
    { k: 'rfi', l: 'RFI', n: RF.length, s: open.length ? `${open.length} open${l5 ? ` · ${l5} over 5 days` : ''}` : RF.length ? 'all answered' : '', tone: l5 ? 'bad' : l2 ? 'warn' : '', title: 'Technical queries to the client or consultant (D-16)' },
    { k: 'cr', l: 'Change request', n: CR.length, s: ret ? `${ret} returned` : '', tone: ret ? 'bad' : '', title: 'Every change request (D-38) in the change register (D-36)' },
    { k: 'imp', l: 'Cost & time impact', n: pend.length, s: mine ? `${mine} waiting for you` : pend.length ? imp(pend) : 'none waiting', tone: mine ? 'warn' : '', title: 'Change requests waiting for a decision, with their cost and time impact' },
    { k: 'appr', l: 'Approved', n: ok.length, s: ok.length ? imp(ok) : '', title: 'Approved change requests' },
    S.ent === 'EPC' ? { k: 'vo', l: 'Variation', n: VO.length + QV.length, s: vCl ? `${vCl} with the client` : vMg ? `${vMg} with the approver` : '', tone: vCl || vMg ? 'warn' : '', title: 'Variation orders to the client (D-37) and quantity variations from billing' } : null,
    B.length ? { k: 'base', l: 'Baseline revised', n: one ? 'v' + (one.v || 1) : B.reduce((t, [, b]) => t + Math.max(0, (b.v || 1) - 1), 0), s: bP ? `${bP} revision waiting` : one ? (one.locked ? 'locked' : 'not locked') : `${B.length} contracts`, tone: bP || (one && !one.locked) ? 'warn' : '', title: 'Contract baseline versions — a variation changes the contract only as a new version' } : null
  ].filter(Boolean).map(x => Object.assign(x, { on: x.k === tab, act: 'chgTab', d: { v: x.k } }));
}
function u15ChgTails(tab) {
  if (typeof subInit === 'function') subInit();
  const SU = inPf(S.submittals || []), DR = inPf(S.drawings || []);
  const od = SU.filter(x => x.status === 'Submitted' && x.due < TODAY).length, rs = SU.filter(x => x.status === 'Revise & resubmit').length, pa = DR.filter(d => !d.ack).length;
  const t = (k, l, n, s, tone) => `<button type="button" class="u15tail${tab === k ? ' on' : ''}" data-act="chgTab" data-v="${k}"${tab === k ? ' aria-current="step"' : ''}><span class="l">${l}</span><b>${n}</b><span class="s ${tone}">${s || '&nbsp;'}</span></button>`;
  return t('sub', 'Submittals', SU.length, od ? `${od} reply overdue` : rs ? `${rs} to resubmit` : '', od ? 'bad' : rs ? 'warn' : '') + t('drg', 'Drawings', DR.length, pa ? `${pa} to acknowledge` : '', pa ? 'warn' : '');
}
function u15QvCard() {
  const QV = inPf(S.qvars || []), w = QV.filter(v => v.status === 'With manager' || v.status === 'With client').length;
  return card('Quantity variations from billing', `<p class="sm" style="margin:0">${QV.length ? `${QV.length} raised from the Measurement Book${w ? ` — ${w} waiting for the approver or the client` : ''}.` : 'None raised yet.'} A quantity variation changes the contract quantity only after the client approves it, as a new baseline version.</p>`, canSee('billing') ? '<a class="btn sm" href="#billing?billTab=vos">Open quantity variations</a>' : '');
}
function u15BaseCard() {
  return u15Bases().map(([p, b]) => card(`Contract baseline · ${e(p.short)} · v${b.v || 1} ${b.locked ? pill('locked', 'good') : pill('not locked', 'warn')}`, table([
    { t: 'Version', f: h => `<b>v${e(String(h.v))}</b>` }, { t: 'Date', f: h => fdt(h.at || '') }, { t: 'By', f: h => e(h.by || '') }, { t: 'Reason', f: h => e(h.reason || '') },
    { t: 'What changed', f: h => (h.chg || []).length ? `<span class="sm">${h.chg.map(x => e(x)).join('<br>')}</span>` : '<span class="muted">—</span>' }
  ], (b.hist || []).slice().reverse(), { empty: 'No version recorded yet.' }), canSee('billing') ? `<button type="button" class="btn sm" data-act="u15Bill" data-pid="${e(p.id)}" data-v="baseline">Open contract baseline</button>` : '', true)).join('');
}
const U15_CHG_ROLES = ['MD', 'PM – Civil', 'PM – Commercial', 'Project Planning Head', 'Site Engineer', 'Billing Engineer'];
function u15ChgWait() {
  const out = [], ids = new Set(u15ChgPs().map(p => p.id));
  S.approvals.filter(a => ['cr', 'qv', 'baseline'].includes(a.kind) && ids.has(a.pid) && u15Mine(a)).forEach(a => { const c = a.kind === 'cr' ? (S.crs || []).find(x => x.id === a.ref) : null;
    out.push({ o: 0, tone: apDue(a) < TODAY ? 'bad' : 'warn', t: `${e(a.ref)} — ${a.kind === 'cr' ? `class ${e(c ? c.cls : '')} change` : a.kind === 'qv' ? 'quantity variation' : 'baseline revision'} waiting for your approval`, s: `${e(String(a.t || '').slice(0, 90))}${a.amt ? ' · ' + inr(a.amt) : ''}${c && c.days ? ` · ${c.days} day${c.days === 1 ? '' : 's'}` : ''}${a.from ? ' · from ' + e(a.from) : ''}`, btn: 'Review', href: '#approvals?apTab=mine' }); });
  if (['PM – Commercial', 'Billing Engineer', 'MD'].includes(S.role)) inPf(S.qvars || []).filter(v => v.status === 'With client').forEach(v => out.push({ o: 1, tone: 'warn', t: `${e(v.id)} — with the client: record the decision`, s: `${v.no ? 'item ' + e(v.no) + ' · ' : ''}${inr(v.amt || 0)}`, btn: 'Record decision', act: 'voClient', d: { id: v.id } }));
  if (S.role === 'PM – Commercial') inPf(S.vos || []).filter(v => v.status === 'With client').forEach(v => { const age = v.sent ? diff(v.sent, TODAY) : 0; out.push({ o: 2, tone: age > 14 ? 'bad' : '', t: `${e(v.id)} — with the client for ${age} day${age === 1 ? '' : 's'}`, s: `${e(v.d || '')} · ${inr(v.val || 0)} · chase the written approval; the work stays on hold` }); });
  if (S.role === 'PM – Civil' || S.role === 'MD') inPf(S.rfis || []).filter(r => r.status === 'Open').forEach(r => { const w = workDaysBetween(r.date, TODAY); if (S.role === 'MD' ? w > 5 : w > 2) out.push({ o: 3, tone: w > 5 ? 'bad' : 'warn', t: `${e(r.id)} — no reply for ${w} working days`, s: `${e(String(r.q || '').slice(0, 90))} · ${S.role === 'MD' ? 'speak to the ' : 'follow up with the '}${e(r.to || '')}` }); });
  if (S.role === 'PM – Civil' || S.role === 'Site Engineer') inPf(S.submittals || []).forEach(x => {
    if (x.status === 'Revise & resubmit' && S.role === 'Site Engineer') out.push({ o: 2, tone: 'warn', t: `${e(x.id)} — revise and submit again`, s: `${e(x.item || '')} · ${e(x.to || '')}`, btn: 'Resubmit', act: 'subRev', d: { id: x.id } });
    else if (x.status === 'Submitted' && x.due < TODAY && S.role === 'PM – Civil') out.push({ o: 3, tone: 'bad', t: `${e(x.id)} — reply overdue since ${fds(x.due)}`, s: `${e(x.item || '')} · follow up with the ${e(x.to || '')}`, btn: 'Record reply', act: 'subResp', d: { id: x.id } }); });
  return out.sort((a, b) => a.o - b.o);
}
V.changes = (o => (...a) => {
  const t0 = S.chgTab;
  try {
    const tab = u15ChgTab(); S.chgTab = 'reg'; const s = o(...a); if (typeof s !== 'string') return s;
    const R = u15Dom(s), tb = u15Kid(R, x => x.classList.contains('tabs')); if (!tb) return s;
    const pick = re => [...R.querySelectorAll('section.card')].find(x => re.test(u15H3(x)));
    if (tab === 'imp' || tab === 'appr') u15Rows(R, /^Change Register/, inPf(S.crs || []), tab === 'imp' ? u15CrPend : u15CrOk, tab === 'imp' ? 'No change request is waiting for a decision.' : 'No approved change request yet.');
    const part = { rfi: /^Technical Query \(RFI\) Register/, cr: /^Change Register/, imp: /^Change Register/, appr: /^Change Register/, vo: /^Commercial Variation Register/, drg: /^Drawing Register/ }[tab];
    const c = part ? pick(part) : null;
    const body = tab === 'sub' ? (typeof submTab === 'function' ? submTab() : '') : tab === 'base' ? u15BaseCard() : (c ? c.outerHTML : '') + (tab === 'vo' ? u15QvCard() : '');
    for (let n = tb.nextSibling; n;) { const x = n.nextSibling; n.remove(); n = x; }
    tb.replaceWith(u15Dom(u15Bar(u15ChgSteps(tab), { label: 'Change steps', cls: 'u15chg', tail: u15ChgTails(tab) }) + u15Next('chg', u15ChgWait(), U15_CHG_ROLES.includes(S.role) ? 'Nothing in changes is waiting for you.' : false) + body));
    return u15Html(R);
  } catch (x) { console.error('ux15 changes', x); S.chgTab = t0; return o(...a); }
  finally { S.chgTab = t0; }
})(V.changes);

/* ---------- I. Handover: Snag list · Snags closed · Handover documents · Handed over · DLP · Retention released, for the project
              the page shows; "Next step" = what is left before handover (or in the defect liability period) and who owns it.
              Retention release is not recorded in the app: the step says when it falls due. ---------- */
const u15HoP = () => { const ps = projs().filter(p => p.stage >= 8); return ps.find(x => x.id === S.pf) || ps.find(x => x.stage === 8) || ps[0]; };
const u15Fdy = s => s && String(s).slice(0, 4) !== String(TODAY).slice(0, 4) ? fd(s) : fds(s);   /* the year when it is not this year */
function u15HoSteps(p) {
  const pid = p.id, sn = S.snags.filter(s => s.pid === pid), open = sn.filter(s => !s.closed), late = open.filter(s => s.target && s.target < TODAY).length;
  const hf = S.hfile.filter(x => x.pid === pid), av = hf.filter(x => x.a === 'Y').length, dl = (S.dlp || []).filter(x => x.pid === pid), dlo = dl.filter(x => !x.closed).length;
  const h9 = p.stage >= 9, g = ((S.gates || {})[pid] || [])[8], ready = hf.length && av === hf.length && !open.length, end = p.dlpEnd, over = h9 && end && end <= TODAY;
  const L = [
    { k: 'snag', l: 'Snag list', done: sn.length > 0, n: sn.length, s: sn.length ? 'recorded' : h9 ? 'none recorded' : 'walk the site with the client', act: 'u15Go', d: { to: 'snag' } },
    { k: 'closed', l: 'Snags closed', done: sn.length > 0 && !open.length, n: sn.length ? `${sn.length - open.length}/${sn.length}` : '', s: open.length ? `${open.length} open${late ? ` · ${late} past target` : ''}` : sn.length ? 're-verified' : '', tone: late ? 'bad' : h9 && open.length ? 'warn' : '', act: 'u15Go', d: { to: 'snag' } },
    { k: 'docs', l: 'Handover documents', done: hf.length > 0 && av === hf.length, n: `${av}/${hf.length}`, s: av < hf.length ? `${hf.length - av} to collect` : 'all available', tone: h9 && av < hf.length ? 'warn' : '', act: 'u15Go', d: { to: 'hf' } },
    { k: 'ho', l: 'Handed over', done: h9, n: h9 && g && g.date ? u15Fdy(g.date) : '', s: h9 ? 'handover gate passed' : ready ? 'ready — pass the gate' : 'not ready', tone: !h9 && ready ? 'warn' : '', href: '#project/' + pid, act: 'pTab', d: { pid, v: 'lifecycle' }, noLink: !canSee('projects') },
    { k: 'dlp', l: 'DLP', done: !!over && !dlo, n: h9 ? dl.length : '', s: h9 ? `${end ? (over ? 'ended ' : 'ends ') + u15Fdy(end) : ''}${dlo ? `${end ? ' · ' : ''}${dlo} open` : ''}` : 'starts at handover', tone: dlo ? 'warn' : '', act: 'u15Go', d: { to: 'dlp' }, noLink: !h9 },
    { k: 'ret', l: 'Retention released', n: '', s: over ? 'due now' : end ? 'after ' + u15Fdy(end) : 'after the DLP', tone: over ? 'warn' : '', noLink: true, title: 'Retention is released after the defect liability period, with the final bill' }
  ];
  /* once handed over, the project is in the DLP: earlier steps are not "current" even when something there is still open */
  const cur = L.find(x => !x.done && (!h9 || x.k === 'dlp' || x.k === 'ret')); L.forEach(x => { x.st = x.done ? 'done' : x === cur ? 'cur' : ''; if (x === cur && !x.tone) x.tone = 'warn'; });
  return L;
}
function u15HoLeft(p) {
  const pid = p.id, out = [], sn = S.snags.filter(s => s.pid === pid), open = sn.filter(s => !s.closed), miss = S.hfile.filter(x => x.pid === pid && x.a !== 'Y');
  if (p.stage < 9) {
    if (!sn.length) out.push({ tone: 'warn', t: 'Walk the site with the client and record the snags', s: 'Site Engineer with PM – Civil · snag list (D-45), from one month before handover', btn: 'Add a snag', act: 'snagNew', d: { pid } });
    const by = {}; open.forEach(s => { const k = s.trade || 'trade not given'; (by[k] = by[k] || []).push(s); });
    Object.entries(by).forEach(([k, L]) => { const t0 = L.map(s => s.target).filter(Boolean).sort()[0], late = t0 && t0 < TODAY;
      out.push({ tone: late ? 'bad' : 'warn', t: `${L.length} snag${L.length > 1 ? 's' : ''} open — ${e(k)}`, s: `Site Engineer re-inspects and closes each one${t0 ? ` · ${late ? 'past the target' : 'target'} ${fds(t0)}` : ''}`, btn: 'Show the snags', act: 'u15Go', d: { to: 'snag' } }); });
    if (miss.length) out.push({ tone: 'warn', t: `${miss.length} handover document${miss.length > 1 ? 's' : ''} to collect`, s: `PM – Civil · ${miss.slice(0, 3).map(x => e(x.d)).join(', ')}${miss.length > 3 ? ' …' : ''} — a missing statutory document goes to the MD`, btn: 'Open the handover file', act: 'u15Go', d: { to: 'hf' } });
    if (!out.length) out.push({ tone: 'warn', t: 'Ready for handover — pass the handover gate', s: 'Project Planning Head or MD · on the project page', btn: canSee('projects') ? 'Open the project' : '', href: '#project/' + pid, act: 'pTab', d: { pid, v: 'lifecycle' } });
  } else {
    (S.dlp || []).filter(x => x.pid === pid && !x.closed).forEach(x => out.push({ tone: x.target && x.target < TODAY ? 'bad' : 'warn', t: `${e(x.id)} — ${e(String(x.d || '').slice(0, 80))}`, s: `PM – Civil${x.target ? ` · target ${fds(x.target)}${x.target < TODAY ? ' — overdue' : ''}` : ''}`, btn: 'Show', act: 'u15Go', d: { to: 'dlp' } }));
    if (open.length) out.push({ tone: 'warn', t: `${open.length} snag${open.length > 1 ? 's' : ''} from handover still open`, s: 'Site Engineer re-inspects and closes each one', btn: 'Show the snags', act: 'u15Go', d: { to: 'snag' } });
    if (miss.length) out.push({ tone: 'warn', t: `${miss.length} handover document${miss.length > 1 ? 's' : ''} still to collect`, s: `PM – Civil · ${miss.slice(0, 3).map(x => e(x.d)).join(', ')}${miss.length > 3 ? ' …' : ''}`, btn: 'Open the handover file', act: 'u15Go', d: { to: 'hf' } });
    if (p.dlpEnd && p.dlpEnd <= TODAY) out.push({ tone: 'warn', t: 'The defect liability period is over — release the retention', s: 'PM – Commercial with Accounts · with the final bill' });
  }
  return out;
}
V.handover = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string') return s;
  try { const p = u15HoP(); if (!p) return s; const R = u15Dom(s), ph = u15Kid(R, x => x.classList.contains('ph')); if (!ph) return s;
    ph.after(u15Dom(u15Bar(u15HoSteps(p), { label: 'Handover steps', cls: 'u15ho' }) + u15Next('ho:' + p.id, u15HoLeft(p), false, p.stage >= 9 ? 'In the defect liability period' : 'Before handover')));
    return u15Html(R); } catch (x) { console.error('ux15 handover', x); return s; }
})(V.handover);

/* ---------- J. My projects as the home page of PM – Civil, Project Planning Head and PM – Commercial (owner's approval of the
              review: "Offer it as the home page … for their own projects"). Own projects = the person is named on the project
              team (PM – Civil also as the project's PM); a person named on none sees every project they can open, with a note.
              Figures they cannot open elsewhere are left out: billing and collections without Billing (Vardan: without Sales &
              CRM), payments without Billing, finance and margins without Cost control. The MD's page is unchanged. ---------- */
const U15_MYP = ['PM – Civil', 'Project Planning Head', 'PM – Commercial'];
const U15_MYP_KEY = { 'PM – Civil': 'PMCIV', 'Project Planning Head': 'PPH', 'PM – Commercial': 'PMCOM' };
const u15MypMine = p => { const me = PEOPLE[S.role], t = (S.team || {})[p.id] || {}; return nameEq(t[U15_MYP_KEY[S.role]], me) || (S.role === 'PM – Civil' && nameEq(p.pm, me)); };
let u15OwnOnly = false;
scopeOk = (o => function (p) { if (!o.apply(this, arguments)) return false; return !u15OwnOnly || !p || !p.id || u15MypMine(p); })(scopeOk);
const u15MypOk = (k, p) => S.role === 'MD' || (k === 'fin' ? canSee('cost') : k === 'pay' ? canSee('billing') : (k === 'sales' || k === 'coll') ? canSee(p && p.ent === 'INH' ? 'sales' : 'billing') : true);
function u15MypOwn(fn) {   /* draws the page with only the person's own projects, when they are named on any */
  if (!U15_MYP.includes(S.role)) return fn();
  const any = S.projects.some(p => p.ent === S.ent && u15MypMine(p)); u15OwnOnly = any;
  try { const s = fn(); return any || typeof s !== 'string' ? s : s.replace(/(<\/div>\s*)(<div class="kpis")/, `$1<p class="sm muted" style="margin:-6px 0 12px">You are not named on a project team yet, so every project you can open is shown.</p>$2`); } finally { u15OwnOnly = false; }
}
mypList = (o => function () { return u15MypOwn(() => { const s = o(); if (S.role === 'MD') return s;
  const R = u15Dom(s), p0 = projs()[0], ent = S.ent;
  R.querySelectorAll('.mypm').forEach(m => { const l = ((m.querySelector('.l') || {}).textContent || '').trim(), k = /^(Sold|Billed)$/.test(l) ? 'sales' : /^(Received|Collected|To collect)$/.test(l) ? 'coll' : l === 'To pay' ? 'pay' : ''; if (k && !u15MypOk(k, { ent })) m.remove(); });
  [...R.querySelectorAll('.kpis > .kpi')].forEach(x => { const l = x.textContent || ''; if ((/^To collect/.test(l.trim()) && !u15MypOk('coll', p0 || { ent })) || (/^To pay/.test(l.trim()) && !u15MypOk('pay', p0))) x.remove(); });
  return u15Html(R); }); })(mypList);
mypPage = (o => function (pid) { return u15MypOwn(() => o(pid)); })(mypPage);
mypTile = (o => function (k, F) { return u15MypOk(k, F.p) ? o(k, F) : ''; })(mypTile);
mypDetail = (o => function (k, F) { return o(u15MypOk(k, F.p) ? k : 'plan', F); })(mypDetail);
canSee = (o => k => k === 'myprojects' && U15_MYP.includes(S.role) ? true : o(k))(canSee);
parseRoute = (o => function () { if (!(location.hash || '').replace('#', '') && U15_MYP.includes(S.role) && ACCT[S.ent]) { try { history.replaceState(history.state, '', '#myprojects'); } catch (x) { /* old browser */ } } return o.apply(this, arguments); })(parseRoute);
if (typeof ROLE_MENU !== 'undefined') U15_MYP.forEach(r => { if (ROLE_MENU[r] && !ROLE_MENU[r].includes('myprojects')) ROLE_MENU[r].unshift('myprojects'); });

Object.assign(ACT15, {
  u15All: d => { S.u15nxOpen = S.u15nxOpen === d.k ? '' : d.k; rerender(); },
  u15Ncr: d => { S.qualTab = 'ncr'; S.ncrStepSel = d.v || ''; rerender(); },
  qualTab: d => { S.qualTab = d.v; S.ncrStepSel = ''; rerender(); },
  u15Go: d => { const re = { snag: /^Snag List/, hf: /^Handover File/, dlp: /^Defect liability/ }[d.to], c = re && [...document.querySelectorAll('#work section.card')].find(x => re.test(u15H3(x))); if (!c) return;
    c.scrollIntoView({ behavior: 'smooth', block: 'start' }); c.classList.remove('u15flash'); void c.offsetWidth; c.classList.add('u15flash'); },
  u15RaOpen: d => { S.billTab = 'ra'; S.raStepSel = ''; S.raSel = d.id || null; rerender(); },
  u15RaDraft: d => { S.billP = d.pid; S.billTab = 'ra'; S.raStepSel = ''; if (ACT.raDraft) ACT.raDraft(d); else rerender(); },
  u15Ra: d => { S.billTab = 'ra'; S.raStepSel = d.v === 'ver' ? '' : d.v; rerender(); },
  u15Sb: d => { S.sbStepSel = d.v === 'ver' ? '' : d.v; rerender(); },
  u15Bill: d => { S.billP = d.pid; S.billTab = d.v || 'ra'; S.raSel = null; S.billFrom = null; save(); location.hash = '#billing'; render(); }
});

/* ---------- after each page is drawn: the chosen step stays in view on a narrow screen ---------- */
window.erpPost = (o => () => { if (o) o(); try { document.querySelectorAll('#work .u15bar').forEach(b => { const on = b.querySelector('.on'); if (on && b.scrollWidth > b.clientWidth + 2) b.scrollLeft = Math.max(0, on.offsetLeft - (b.clientWidth - on.offsetWidth) / 2); }); } catch (x) { console.error('ux15', x); } })(window.erpPost);
