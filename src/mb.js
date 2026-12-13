/* ================= SOP-BIL-001: DPR verification → Measurement Book → RA bill (Phase 1) ================= */
const VOK = s => s === 'Verified' || s === 'Verified with change';
const vsOf = a => a.vs || 'Submitted';
function mbInit() {
  if (S.mbV === 1) return; S.mbV = 1; const cut = addDays(TODAY, -4);
  S.dprs.forEach(d => d.acts.forEach(a => { if (a.vs) return; a.q0 = a.act; if (d.date <= cut) { a.vs = 'Verified'; a.vq = a.act; a.vby = PEOPLE['PM – Civil'] + ' (PM – Civil)'; a.vat = addDays(d.date, 1) + ' 10:30'; } else a.vs = 'Submitted'; }));
  (S.raBills || []).forEach(b => { if (b.status === 'Submitted') b.status = 'Submitted to client'; });
}
/* the WBS element a DPR line belongs to */
function lineEl(pid, a) { const w = S.wbs[pid]; if (!w) return null; return w.els.find(e => e.lvl === 2 && (a.wbs ? a.wbs === e.c : (e.dpr && a.a === e.dpr))) || null; }
/* verified quantity on a WBS element up to a date (Measurement Book) */
function wbsVActs(pid, e, upto) { return S.dprs.filter(d => d.pid === pid && (!upto || d.date <= upto)).reduce((s, d) => s + d.acts.filter(a => VOK(vsOf(a)) && (a.wbs ? a.wbs === e.c : (e.dpr && a.a === e.dpr))).reduce((x, a) => x + (+a.act || 0), 0), 0); }
/* billing reads verified progress only (overrides pre2 itemPct) */
function itemPct(pid, it, date) { const el = elOf(pid, it.wbs); if (!el) return 0; const d = wbsBase(el) + wbsVActs(pid, el, date); return Math.min(100, el.u === 'LS' ? d : d / el.qty * 100); }
/* previous quantity = certified where the client has certified, else billed (overrides pre2) */
const lineQ = (b, l) => b.status === 'Certified' || b.status === 'Paid' ? (l.cq != null ? l.cq : l.qty) : l.qty;
function billedQty(pid, idx, excludeId) { const c = S.contracts[pid]; const it = c.items[idx]; const op = it.qty * itemPctPhys(pid, it, c.opening) / 100; return op + S.raBills.filter(b => b.pid === pid && b.status !== 'Draft' && b.id !== excludeId).reduce((s, b) => { const l = b.lines.find(x => x.i === idx); return s + (l ? lineQ(b, l) : 0); }, 0); }
function itemPctPhys(pid, it, date) { const el = elOf(pid, it.wbs); return el ? wbsElPct(S, pid, el, date) : 0; }
/* this bill = cumulative verified up to the bill date − previous (SOP §7); late-verified lines roll in automatically */
function computeLines(pid, from, to, excludeId) { const c = S.contracts[pid]; return c.items.map((it, i) => { const cum = it.qty * itemPct(pid, it, to) / 100; const q = Math.max(0, cum - billedQty(pid, i, excludeId)); const r = +q.toFixed(it.unit === 'MT' ? 3 : 2); return { i, auto: r, qty: r, reason: '' }; }).filter(l => l.qty > 0); }
function billTotals(b) {
  const c = S.contracts[b.pid]; const gross = b.lines.reduce((s, l) => s + (b._cert ? (l.cq != null ? l.cq : l.qty) : l.qty) * c.items[l.i].rate, 0);
  const gst = gross * c.gst / 100, ret = gross * c.retention / 100, advLeft = Math.max(0, c.mobAdv - c.advRecovered - S.raBills.filter(x => x.pid === b.pid && x.status !== 'Draft' && x.id !== b.id && x.no < b.no).reduce((s, x) => s + (x.adv || 0), 0));
  const adv = b.adv != null && b.status !== 'Draft' ? Math.min(b.adv, advLeft) : Math.min(advLeft, gross * c.advRecPct / 100), tds = gross * c.tds / 100, oth = +b.other || 0;
  return { gross, gst, ret, adv, tds, oth, invoice: gross + gst, net: gross + gst - ret - adv - tds - oth };
}
const certTotals = b => billTotals(Object.assign({}, b, { _cert: true }));

/* ---------- RA bill approval chain: Billing Engineer → PM – Civil → PM – Commercial → client ---------- */
const RA_FLOW = ['Draft', 'With PM – Civil', 'With PM – Commercial', 'Submitted to client', 'Certified', 'Paid'];
function raApproval(b, role) {
  const T = billTotals(b); const id = nextApId(); const at = TODAY + ' ' + nowHM();
  S.approvals.unshift({ id, kind: 'rabill', ref: b.id, pid: b.pid, t: `${b.no} · ${P(b.pid).short} · ${fds(b.from)}–${fds(b.to)} · gross ${inr(T.gross)}, net ${inr(T.net)}`, amt: T.gross, role, rule: role === 'PM – Civil' ? 'SOP-BIL-001: PM – Civil checks the bill quantities against the Measurement Book and site' : 'SOP-BIL-001: PM – Commercial checks rates, deductions and the bill value before it goes to the client', from: PEOPLE[S.role] + ' (' + S.role + ')', on: TODAY, at, due: addWorkDays(TODAY, 1), status: 'Pending' });
  return id;
}
function applyRaBill(a, ok) {
  const b = S.raBills.find(x => x.id === a.ref); if (!b) return; const at = TODAY + ' ' + nowHM(); const who = PEOPLE[S.role] + ' (' + S.role + ')';
  if (!ok) { b.status = 'Draft'; b.ret = { at, by: who, remark: a.remark || '', stage: a.role }; b.log.push({ at, by: who, what: `Returned by ${a.role}${a.remark ? ': ' + a.remark : ''}` }); return; }
  if (b.status === 'With PM – Civil') { b.civAt = at; b.civBy = who; b.status = 'With PM – Commercial'; b.log.push({ at, by: who, what: 'Checked by PM – Civil (quantities vs MB) — sent to PM – Commercial' }); raApproval(b, 'PM – Commercial'); }
  else if (b.status === 'With PM – Commercial') { const T = billTotals(b); b.comAt = at; b.comBy = who; b.adv = T.adv; b.status = 'Submitted to client'; b.subAt = at; b.log.push({ at, by: who, what: `Checked by PM – Commercial — submitted to client (${inr(T.invoice)} incl. GST)` }); log(`${b.no} submitted to client for ${P(b.pid).short}`, b.pid, 'Billing'); }
}
const raPend = b => S.approvals.find(a => a.kind === 'rabill' && a.ref === b.id && a.status === 'Pending');

/* ---------- RA bill tab ---------- */
function raTab() {
  mbInit();
  const ps = projs().filter(p => S.contracts[p.id] && p.stage >= 4 && p.stage <= 8);
  if (!ps.length) return card('RA bill', '<div class="empty">No EPC project with a contract BOQ on site.</div>');
  const pid = ps.some(p => p.id === S.billP) ? S.billP : ps[0].id; S.billP = pid; const c = S.contracts[pid]; const p = P(pid);
  const lastTo = lastBilledTo(pid);
  if (!S.billFrom || S.billFrom.pid !== pid) S.billFrom = { pid, from: addDays(lastTo, 1), to: TODAY };
  const { to } = S.billFrom; const bills = S.raBills.filter(b => b.pid === pid); const open = bills.find(b => b.status === 'Draft');
  const sel = bills.find(b => b.id === S.raSel);
  const lines = computeLines(pid, null, to, open && open.id); const val = lines.reduce((s, l) => s + l.qty * c.items[l.i].rate, 0);
  const pend = pendLines(pid), pend48 = pend.filter(x => x.age > 48).length;
  const pendVal = pend.reduce((s, x) => { const it = c.items.find(i => i.wbs === (x.el && x.el.c)); return s + (it ? (+x.a.act || 0) * it.rate * (it.qty / (x.el.qty || it.qty)) : 0); }, 0);
  const flow = `<div class="raflow">${['Billing Engineer prepares', 'PM – Civil checks', 'PM – Commercial checks', 'Client certifies', 'Invoice & payment'].map((t, i) => `<span>${i + 1}. ${t}</span>`).join('<i>→</i>')}</div>`;
  return rule('<b>SOP-BIL-001.</b> Only quantities verified by PM – Civil (Measurement Book) reach a bill. This bill qty = cumulative verified qty up to the bill date − quantity in previous bills (certified quantity where the client has certified). Nobody types quantities or rates into the bill.') + flow +
    `<div class="billbar"><div class="f"><label for="bp">Project</label><select id="bp" data-bb="pid">${ps.map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${e(x.code + ' · ' + x.short)}</option>`).join('')}</select></div><div class="f"><span class="code">LAST BILLED UP TO</span><b>${fd(lastTo)}</b></div><div class="f"><label for="bto">Bill up to (cut-off)</label><input id="bto" type="date" value="${to}" data-bb="to"></div><div class="f">${val < -1 ? `<span class="code" style="color:var(--bad)">BILLED MORE THAN VERIFIED</span><b style="font-size:18px;color:var(--bad)">${inr(-val)}</b><span class="sm" style="color:var(--bad)">over-billing — a minus entry goes in the next bill</span>` : `<span class="code">VERIFIED, NOT YET BILLED</span><b style="font-size:18px">${inr(val)}</b>`}<span class="sm muted">${lines.length} BOQ items</span></div><div class="f"><span class="code">AWAITING VERIFICATION</span><b style="color:${pend48 ? 'var(--bad)' : 'inherit'}">${pend.length} DPR lines${pend48 ? ` · ${pend48} > 48 h` : ''}</b><span class="sm muted">≈ ${inr(pendVal)} — not billable yet · <a href="#mb">open queue</a></span></div>
    <div>${open ? `<button class="btn" data-act="raOpen" data-id="${open.id}">Open draft ${open.no}</button>` : `<button class="btn pri" data-act="raDraft">Prepare ${nextBillNo(pid)} (draft)</button>`}</div></div>` +
    (sel ? raBillView(sel) : '') +
    card(`RA bills · ${e(p.short)}`, table([{ t: 'Bill', f: b => `<b>${b.no}</b>` }, { t: 'Up to', f: b => fds(b.to) }, { t: 'Gross', num: 1, f: b => inr(billTotals(b).gross) }, { t: 'Certified', num: 1, f: b => b.certAt ? inr(certTotals(b).gross) : '—' }, { t: 'Net', num: 1, f: b => inr((b.certAt ? certTotals(b) : billTotals(b)).net) }, { t: 'Status', f: b => pill(b.status, b.status === 'Paid' ? 'good' : b.status === 'Draft' ? 'warn' : 'info') + (raPend(b) ? `<div class="sm muted">with ${e(raPend(b).role)} · ${fds(apDue(raPend(b)))}</div>` : '') }], bills.slice().reverse(), { click: b => `data-act="raOpen" data-id="${b.id}"`, empty: `No bills prepared in the app yet. ${e(c.openingNote || '')}` }), '', true);
}

function raBillView(b) {
  const c = S.contracts[b.pid]; const p = P(b.pid);
  if (b.status === 'Draft') b.lines = computeLines(b.pid, b.from, b.to, b.id);
  const T = billTotals(b); const CT = b.certAt ? certTotals(b) : null; const pend = raPend(b);
  const prevBills = S.raBills.filter(x => x.pid === b.pid && x.status !== 'Draft' && x.id !== b.id && x.no < b.no);
  const sumT = bs => bs.reduce((a, x) => { const t = x.certAt ? certTotals(x) : billTotals(x); Object.keys(t).forEach(k => a[k] = (a[k] || 0) + t[k]); return a; }, {});
  /* usability review 13 Dec 2026: "up to previous" also holds the bills raised before this app (work up to the contract's opening date),
     the same quantities the line items already show — so up to date, retention held and advance recovered are cumulative */
  const OPV = (() => { const og = c.opening && typeof capQ === 'function' ? c.items.reduce((s, it) => s + Math.min(capQ(it), cumQ(b.pid, it, c.opening, true)) * it.rate, 0) : 0; if (!(og > 0)) return {};
    const gst = og * c.gst / 100, ret = og * c.retention / 100, adv = +c.advRecovered || 0, tds = og * c.tds / 100; return { gross: og, gst, invoice: og + gst, ret, adv, tds, oth: 0, net: og + gst - ret - adv - tds }; })();
  const PV = sumT(prevBills); Object.keys(OPV).forEach(k => PV[k] = (PV[k] || 0) + OPV[k]); const TH = CT || T; const UD = {}; Object.keys(TH).forEach(k => UD[k] = (PV[k] || 0) + TH[k]);
  const r3 = (l, k, neg, bold) => `<tr class="${bold ? 'tot' : ''}"><td>${l}</td>${[PV, TH, UD].map(o => `<td class="num">${neg ? '− ' : ''}${inrFull(o[k] || 0)}</td>`).join('')}</tr>`;
  const step = RA_FLOW.indexOf(b.status);
  const who = b.status === 'Draft' ? 'Billing Engineer' : pend ? pend.role : b.status === 'Submitted to client' ? 'Client / PMC (record certification)' : b.status === 'Certified' ? 'Accounts (invoice & payment)' : '—';
  const acts = b.status === 'Draft' ? `<button class="btn" data-act="raOther" data-id="${b.id}">Other recoveries / remarks</button><button class="btn pri" data-act="raSend" data-id="${b.id}">Send to PM – Civil for check →</button><button class="btn bad" data-act="raDel" data-id="${b.id}">Delete draft</button>`
    : pend ? apButtons(pend) : b.status === 'Submitted to client' ? `<button class="btn pri" data-act="raCert2" data-id="${b.id}">Record client certification (line-wise)</button>` : b.status === 'Certified' ? `<button class="btn pri" data-act="raPaid" data-id="${b.id}">Record payment</button>` : '';
  return card(`${b.no} · ${e(p.name)} · up to ${fd(b.to)}`, `
    <div class="raflow stepped">${RA_FLOW.map((s, i) => `<span class="${i < step ? 'done' : i === step ? 'cur' : ''}">${i < step ? '✓ ' : ''}${s}</span>`).join('<i>→</i>')}</div>
    ${b.ret && b.status === 'Draft' ? `<div class="retnote">↩ Returned ${fdt(b.ret.at)} by ${e(b.ret.by)}${b.ret.remark ? ': “' + e(b.ret.remark) + '”' : ''}. Quantities refresh from the MB; fix verification or deductions and send again.</div>` : ''}
    <div class="signoff ${b.status === 'Draft' ? 'go' : pend ? 'wait' : 'ok'}" style="margin:12px 16px"><div><span class="code">NOW WITH: ${e(who).toUpperCase()}</span><div class="sm">${b.status === 'Draft' ? 'Draft is live: newly verified DPR lines up to the cut-off post automatically. Quantities are read-only.' : pend ? `Sent ${fdt(apAt(pend))} by ${e(pend.from)} · target ${fd(apDue(pend))} ${dueChip(apDue(pend))}` : b.status === 'Submitted to client' ? 'Frozen — awaiting client / PMC certification.' : b.status === 'Certified' ? `Certified ${fdt(b.certAt)} — raise the GST invoice on the certified value.` : `Paid ${fdt(b.paidAt)}.`}</div></div><div class="row">${acts}</div></div>
    <div class="tbl"><table class="rabill"><thead><tr><th>Item</th><th>WBS</th><th>Description</th><th>Unit</th><th class="num">Contract qty</th><th class="num">Rate ₹</th><th class="num">Up to previous</th><th class="num">This bill qty</th><th class="num">Up to date</th><th class="num" title="Contract quantity minus quantity billed up to date">Balance qty</th><th class="num">This bill ₹</th>${CT ? '<th class="num">Certified qty</th><th>Cut reason</th>' : ''}<th class="num">% of BOQ</th></tr></thead><tbody>${b.lines.map(l => { const it = c.items[l.i]; const prev = billedQty(b.pid, l.i, b.id); const cum = prev + l.qty; return `<tr><td><b>${e(it.no)}</b></td><td>${code(it.wbs)}</td><td class="sm">${e(it.desc)}</td><td>${e(it.unit)}</td><td class="num">${fq(it.qty, it.unit)}</td><td class="num">${inrFull(it.rate)}</td><td class="num">${fq(prev, it.unit)}</td><td class="num"><b>${fq(l.qty, it.unit)}</b></td><td class="num">${fq(cum, it.unit)}</td><td class="num">${it.qty - cum < -1e-6 ? `<span style="color:var(--bad);font-weight:600">−${fq(cum - it.qty, it.unit)} over</span>` : fq(it.qty - cum, it.unit)}</td><td class="num"><b>${inr(l.qty * it.rate)}</b></td>${CT ? `<td class="num" style="${l.cq != null && l.cq < l.qty ? 'color:var(--bad);font-weight:600' : ''}">${fq(l.cq != null ? l.cq : l.qty, it.unit)}</td><td class="sm">${e(l.cr || '')}</td>` : ''}<td class="num">${(cum / it.qty * 100).toFixed(1)}%</td></tr>`; }).join('') || `<tr><td colspan="13" class="muted">Nothing verified and unbilled up to ${fd(b.to)}.</td></tr>`}</tbody></table></div>
    <div class="grid g2" style="padding:14px 16px;gap:18px"><div class="tbl"><table class="sum3"><thead><tr><th>Bill summary ${CT ? '(certified)' : ''}</th><th class="num">Up to previous</th><th class="num">This bill</th><th class="num">Up to date</th></tr></thead><tbody>
      ${r3('Gross value of work', 'gross', 0, 1)}${r3(`Add GST @ ${c.gst}%`, 'gst')}${r3('Invoice value', 'invoice', 0, 1)}${r3(`Less retention @ ${c.retention}%`, 'ret', 1)}${r3(`Less mobilisation advance recovery @ ${c.advRecPct}%`, 'adv', 1)}${r3(`Less TDS u/s 194C @ ${c.tds}%`, 'tds', 1)}${r3('Less other recoveries', 'oth', 1)}${r3('Net payable', 'net', 0, 1)}</tbody></table></div>
    <div class="stack">${OPV.gross ? `<p class="sm muted" style="margin:0">Up to previous includes the bills raised before this app (work up to ${fd(c.opening)}): ${inr(OPV.gross)} gross.</p>` : ''}<dl class="kv"><dt>Retention held to date</dt><dd>${inr(UD.ret || 0)}</dd><dt>Mobilisation advance still to recover</dt><dd>${inr(Math.max(0, c.mobAdv - (OPV.gross ? 0 : +c.advRecovered || 0) - (UD.adv || 0)))} of ${inr(c.mobAdv)}</dd><dt>Prepared</dt><dd>${fdt(b.at)} · ${e(b.by)}</dd>${b.civAt ? `<dt>Checked – PM – Civil</dt><dd>${fdt(b.civAt)} · ${e(b.civBy)}</dd>` : ''}${b.comAt ? `<dt>Checked – PM – Commercial</dt><dd>${fdt(b.comAt)} · ${e(b.comBy)}</dd>` : ''}${b.certAt ? `<dt>Certified by client</dt><dd>${fdt(b.certAt)} · ${inr(CT.invoice)}</dd>` : ''}${b.paidAt ? `<dt>Payment received</dt><dd>${fdt(b.paidAt)} · ${inr(b.paidAmt)}</dd>` : ''}${b.remarks ? `<dt>Remarks</dt><dd>${e(b.remarks)}</dd>` : ''}</dl>
    <div class="row"><button class="btn" data-act="raXlsx" data-id="${b.id}">⬇ Download Excel</button><button class="btn" data-act="raCopy" data-id="${b.id}">Copy table</button></div>
    ${b.log.length ? `<div class="timeline">${b.log.slice().reverse().map(l => `<div class="tl"><b>${fdt(l.at)}</b><span>${e(l.what)}</span><small>${e(l.by)}</small></div>`).join('')}</div>` : ''}</div></div>`, pill(b.status, b.status === 'Draft' ? 'warn' : 'info'), true);
}

/* ---------- verification queue & Measurement Book ---------- */
function allLines(pid) { const out = []; S.dprs.filter(d => (!pid || d.pid === pid) && entOk(P(d.pid))).forEach(d => d.acts.forEach((a, i) => { if (!(+a.q0 || +a.act) && vsOf(a) !== 'Rejected') return; const el = lineEl(d.pid, a); const age = Math.round((diff(d.date, TODAY) * 24 + (+nowHM().slice(0, 2) - 19))); out.push({ d, a, i, el, age }); })); return out; }
const pendLines = pid => allLines(pid).filter(x => vsOf(x.a) === 'Submitted').sort((a, b) => a.d.date.localeCompare(b.d.date));
const lineDesc = x => x.el ? `${code(x.el.c)} ${e(x.el.n)}` : `<span class="sm">${e(x.a.n || x.a.a)}</span>`;
const lkey = x => `${x.d.id}|${x.i}`;
V.mb = () => {
  mbInit(); const tab = S.mbTab || 'queue'; const pf = S.pf && S.pf !== 'ALL' ? S.pf : null;
  const L = allLines(pf); const pend = L.filter(x => vsOf(x.a) === 'Submitted').sort((a, b) => a.d.date.localeCompare(b.d.date)); const rej = L.filter(x => vsOf(x.a) === 'Rejected'); const ver = L.filter(x => VOK(vsOf(x.a)));
  const wk = addDays(TODAY, -7);
  const tabs = [['queue', `Verification queue (${pend.length})`], ['returned', `Returned to site (${rej.length})`], ['book', 'Measurement Book'], ['abstract', 'MB abstract by BOQ item']];
  const body = tab === 'queue' ? card('DPR lines waiting for PM – Civil verification — oldest first', table([
      { t: 'DPR date', f: x => `<b>${fds(x.d.date)}</b><div class="sm muted">${e(P(x.d.pid).short)}</div>` },
      { t: 'WBS item', f: x => lineDesc(x) + `<div class="sm muted">${e(x.a.loc || '')}</div>` },
      { t: 'Quantity', num: 1, f: x => `<b>${fq(+x.a.act, x.a.u)}</b> ${e(x.a.u || '')}` },
      { t: 'Evidence', f: x => { const n = (x.d.imgs || []).length || (+x.d.photos || 0); return `<span class="sm">${n ? n + ' photo' + (n > 1 ? 's' : '') : '<span style="color:var(--warn)">no photos</span>'} · SE ${e(x.d.se || '')}</span>`; } },
      { t: 'Waiting', f: x => `<span class="${x.age > 48 ? 'bad-t' : 'sm'}">${x.age > 0 ? x.age + ' h' : 'today'}</span>${x.age > 48 ? '<div class="sm" style="color:var(--bad)">over 48 h SLA</div>' : ''}` },
      { t: '', f: x => `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm good" data-act="mbV" data-k="${lkey(x)}">✓ Verify</button><button class="btn sm" data-act="mbVC" data-k="${lkey(x)}">Verify with change</button><button class="btn sm bad" data-act="mbR" data-k="${lkey(x)}">Reject</button></div>` },
    ], pend, { empty: 'Nothing waiting — every DPR line is verified.' }), pend.length ? `<button class="btn sm" data-act="mbVAll">✓ Verify all ${pend.length} shown</button><span class="sm muted">Check drawings, photos and checklists before verifying. Only verified quantities reach the RA bill.</span>` : '', true)
    : tab === 'returned' ? card('Lines rejected by PM – Civil — Site Engineer corrects and resubmits', table([
      { t: 'DPR date', f: x => `<b>${fds(x.d.date)}</b><div class="sm muted">${e(P(x.d.pid).short)}</div>` }, { t: 'WBS item', f: lineDesc }, { t: 'Submitted', num: 1, f: x => `${fq(+x.a.q0 || 0, x.a.u)} ${e(x.a.u || '')}` },
      { t: 'Reason', f: x => `<span class="sm">${e(x.a.vr || '')}</span><div class="sm muted">${e(x.a.vby || '')} · ${fdt(x.a.vat)}</div>` },
      { t: '', f: x => `<button class="btn sm pri" data-act="mbRe" data-k="${lkey(x)}">Correct & resubmit</button>` },
    ], rej, { empty: 'No lines returned to site.' }), '', true)
    : tab === 'book' ? card('Measurement Book — verified quantities (read-only record)', table([
      { t: 'Date', f: x => `<b>${fds(x.d.date)}</b><div class="sm muted">${e(P(x.d.pid).short)}</div>` }, { t: 'WBS item', f: x => lineDesc(x) + `<div class="sm muted">${e(x.a.loc || '')}</div>` },
      { t: 'Submitted', num: 1, f: x => fq(+x.a.q0 || +x.a.act, x.a.u) }, { t: 'Verified', num: 1, f: x => `<b>${fq(+x.a.act, x.a.u)}</b> ${e(x.a.u || '')}` },
      { t: 'Change reason', f: x => vsOf(x.a) === 'Verified with change' ? `<span class="sm">${e(x.a.vr || '')}</span>` : '' }, { t: 'Verified by', f: x => `<span class="sm">${e(x.a.vby || '')}</span><div class="code">${fdt(x.a.vat)}</div>` },
      { t: '', f: x => `<button class="btn sm" data-act="mbRev" data-k="${lkey(x)}">Reverse</button>` },
    ], ver.slice().sort((a, b) => b.d.date.localeCompare(a.d.date)).slice(0, 200), { empty: 'No verified quantities yet.' }), `<span class="sm muted">${ver.length} verified lines${ver.length > 200 ? ' · latest 200 shown' : ''}. Corrections are made by PM – Civil with a reason; the original stays in the record.</span>`, true)
    : mbAbstract(pf);
  return head('Verification & Measurement Book', 'SOP-BIL-001 stages 3–4: PM – Civil verifies every DPR quantity within 48 hours. Verified lines are written to the Measurement Book and post automatically to the open RA bill; rejected lines go back to the Site Engineer.', '') + pfSelect(true) +
    `<div class="kpis">${kpi('Waiting verification', pend.length, pend.filter(x => x.age > 48).length + ' over 48 h', pend.filter(x => x.age > 48).length ? 'bad' : pend.length ? 'warn' : 'good')}${kpi('Verified this week', ver.filter(x => x.a.vat && x.a.vat >= wk).length, 'lines into the MB', 'good')}${kpi('Verified with change', ver.filter(x => vsOf(x.a) === 'Verified with change').length, 'quantity corrected by PM')}${kpi('Returned to site', rej.length, 'to be corrected', rej.length ? 'warn' : '')}</div>` +
    `<div class="tabs">${tabs.map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-act="mbTab" data-v="${k}">${t}</button>`).join('')}</div>` + body;
};
function mbAbstract(pf) {
  const ps = projs().filter(p => S.contracts[p.id] && (!pf || p.id === pf));
  return ps.map(p => { const c = S.contracts[p.id];
    return card(`MB abstract · ${e(p.short)} — for joint measurement with the client / PMC`, table([
      { t: 'Item', f: r => `<b>${e(r.it.no)}</b> ${code(r.it.wbs)}` }, { t: 'Description', f: r => `<span class="sm">${e(r.it.desc)}</span>` }, { t: 'Contract qty', num: 1, f: r => fq(r.it.qty, r.it.unit) + ' ' + e(r.it.unit) },
      { t: 'Verified to date', num: 1, f: r => `<b>${fq(r.ver, r.it.unit)}</b>` }, { t: 'Billed / certified', num: 1, f: r => fq(r.bil, r.it.unit) }, { t: 'Verified, not billed', num: 1, f: r => r.ver - r.bil > 0.001 ? `<b style="color:var(--warn)">${fq(r.ver - r.bil, r.it.unit)}</b>` : '—' },
      { t: 'Physical (DPR)', num: 1, f: r => fq(r.phy, r.it.unit) }, { t: '% verified', num: 1, f: r => (r.ver / r.it.qty * 100).toFixed(1) + '%' },
    ], c.items.map((it, i) => ({ it, ver: it.qty * itemPct(p.id, it, TODAY) / 100, bil: billedQty(p.id, i), phy: it.qty * itemPctPhys(p.id, it, TODAY) / 100 })).filter(r => r.ver > 0 || r.phy > 0)), '', true); }).join('') || card('MB abstract', '<div class="empty">No project with a contract BOQ.</div>');
}
function findLine(k) { const [id, i] = k.split('|'); const d = S.dprs.find(x => x.id === id); return d ? { d, a: d.acts[+i] } : null; }
function asCivil() { if (!['PM – Civil', 'MD'].includes(S.role)) { S.role = 'PM – Civil'; toast('Verifying as PM – Civil (' + PEOPLE['PM – Civil'] + ')'); } }
function verifyLine(x, qty, reason) { const a = x.a; if (a.q0 == null) a.q0 = a.act; const ch = qty != null && Math.abs(qty - a.q0) > 1e-9; a.act = ch ? qty : +a.q0; a.vq = a.act; a.vs = ch ? 'Verified with change' : 'Verified'; a.vr = ch ? reason : ''; a.vby = PEOPLE[S.role] + ' (' + S.role + ')'; a.vat = TODAY + ' ' + nowHM(); P(x.d.pid).act = Math.round(wbsPct(S, x.d.pid)); }
Object.assign(ACT15, {
  mbTab: d => { S.mbTab = d.v; rerender(); },
  mbV: d => { asCivil(); const x = findLine(d.k); verifyLine(x); log(`Verified DPR ${fds(x.d.date)} · ${x.a.n || x.a.a}: ${x.a.act} ${x.a.u}`, x.d.pid, 'Verification'); toast('Verified → Measurement Book'); rerender(); },
  mbVAll: () => { asCivil(); const pf = S.pf && S.pf !== 'ALL' ? S.pf : null; const L = pendLines(pf); L.forEach(x => verifyLine(x)); log(`Verified ${L.length} DPR lines`, pf, 'Verification'); toast(L.length + ' lines verified'); rerender(); },
  mbVC: d => { const x = findLine(d.k); modal('Verify with change', rule(`${e(x.a.n || x.a.a)} · DPR ${fd(x.d.date)} · submitted <b>${x.a.q0 != null ? x.a.q0 : x.a.act} ${e(x.a.u)}</b>. The original value stays in the record.`) + fields([{ k: 'q', l: 'Verified quantity (' + x.a.u + ')', type: 'number', v: x.a.act, req: 1 }, { k: 'r', l: 'Reason (mandatory)', type: 'textarea', req: 1, w: 1, v: '' }]), f => { if (!f.r) { toast('Give a reason'); return false; } asCivil(); verifyLine(x, Math.max(0, +f.q), f.r); log(`Verified with change: ${x.a.n || x.a.a} ${x.a.q0} → ${x.a.act} ${x.a.u} (${f.r})`, x.d.pid, 'Verification'); toast('Verified with change'); }, 'Verify'); },
  mbR: d => { const x = findLine(d.k); modal('Reject DPR line', rule(`${e(x.a.n || x.a.a)} · DPR ${fd(x.d.date)} · ${x.a.act} ${e(x.a.u)}. It goes back to the Site Engineer.`) + fields([{ k: 'r', l: 'Reason', type: 'textarea', req: 1, w: 1 }]), f => { asCivil(); const a = x.a; if (a.q0 == null) a.q0 = a.act; a.act = 0; a.vs = 'Rejected'; a.vr = f.r; a.vby = PEOPLE[S.role] + ' (' + S.role + ')'; a.vat = TODAY + ' ' + nowHM(); P(x.d.pid).act = Math.round(wbsPct(S, x.d.pid)); log(`Rejected DPR line ${a.n || a.a} (${f.r})`, x.d.pid, 'Verification'); toast('Returned to Site Engineer'); }, 'Reject'); },
  mbRe: d => { const x = findLine(d.k); modal('Correct & resubmit', rule(`Rejected: “${e(x.a.vr || '')}”`) + fields([{ k: 'q', l: 'Corrected quantity (' + x.a.u + ')', type: 'number', v: x.a.q0, req: 1 }, { k: 'n', l: 'Note to PM – Civil', type: 'textarea', w: 1 }]), f => { if (!['Site Engineer', 'MD'].includes(S.role)) S.role = 'Site Engineer'; const a = x.a; a.q0 = Math.max(0, +f.q); a.act = a.q0; a.vs = 'Submitted'; a.vr = ''; a.note = f.n; P(x.d.pid).act = Math.round(wbsPct(S, x.d.pid)); log(`Resubmitted DPR line ${a.n || a.a}: ${a.q0} ${a.u}`, x.d.pid, 'DPR'); toast('Resubmitted for verification'); }, 'Resubmit'); },
  raDraft: () => { mbInit(); const pid = S.billP; const to = S.billFrom.to; if (S.raBills.some(b => b.pid === pid && b.status === 'Draft')) { toast('A draft is already open for this project'); return; } const lines = computeLines(pid, null, to); if (!lines.length) { toast('Nothing verified and unbilled up to ' + fd(to)); return; } if (!['Billing Engineer', 'MD'].includes(S.role)) { S.role = 'Billing Engineer'; toast('Preparing as Billing Engineer (' + PEOPLE['Billing Engineer'] + ')'); } const no = nextBillNo(pid); const b = { id: pid + '-' + no, pid, no, from: addDays(lastBilledTo(pid), 1), to, status: 'Draft', lines, at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role] + ' (' + S.role + ')', log: [{ at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role], what: `Draft created from the Measurement Book up to ${fds(to)}` }] }; S.raBills.push(b); S.raSel = b.id; log(`Draft ${no} prepared for ${P(pid).short}`, pid, 'Billing'); toast(no + ' draft created'); rerender(); },
  raSend: d => { const b = S.raBills.find(x => x.id === d.id); b.lines = computeLines(b.pid, b.from, b.to, b.id); if (!b.lines.length) { toast('Nothing to bill'); return; } if (!['Billing Engineer', 'MD'].includes(S.role)) S.role = 'Billing Engineer'; const at = TODAY + ' ' + nowHM(); b.status = 'With PM – Civil'; b.frozenAt = at; b.ret = null; const id = raApproval(b, 'PM – Civil'); b.log.push({ at, by: PEOPLE[S.role] + ' (' + S.role + ')', what: `Frozen at cut-off ${fds(b.to)} and sent to PM – Civil (${id})` }); toast(b.no + ' sent to PM – Civil'); rerender(); },
  raOther: d => { const b = S.raBills.find(x => x.id === d.id); modal('Other recoveries & remarks · ' + b.no, fields([{ k: 'o', l: 'Other recoveries ₹ (material issued by client, water/power, penalties)', type: 'number', v: b.other || 0 }, { k: 'r', l: 'Remarks on the bill', type: 'textarea', v: b.remarks || '', w: 1 }]), f => { b.other = Math.max(0, +f.o || 0); b.remarks = f.r; b.log.push({ at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role], what: `Other recoveries ${inr(b.other)}${f.r ? ' · ' + f.r : ''}` }); }, 'Save'); },
  raCert2: d => { const b = S.raBills.find(x => x.id === d.id); const c = S.contracts[b.pid];
    modal('Client certification · ' + b.no, rule('Enter the quantity the client / PMC certified for each line. Any cut needs a reason; it flows back to the Measurement Book and can be re-claimed in the next bill if justified.') + `<div class="tbl"><table><thead><tr><th>Item</th><th class="num">Billed</th><th class="num">Certified</th><th>Reason for cut</th></tr></thead><tbody>${b.lines.map((l, n) => { const it = c.items[l.i]; return `<tr><td><b>${e(it.no)}</b> <span class="sm">${e(it.desc.slice(0, 50))}</span></td><td class="num">${fq(l.qty, it.unit)} ${e(it.unit)}</td><td class="num"><input type="number" step="any" name="cq${n}" value="${l.qty}" style="width:100px" aria-label="Certified ${e(it.no)}"></td><td><input type="text" name="cr${n}" placeholder="only if cut" aria-label="Cut reason ${e(it.no)}"></td></tr>`; }).join('')}</tbody></table></div>`,
      f => { let cut = 0; for (let n = 0; n < b.lines.length; n++) { const q = Math.max(0, Math.min(b.lines[n].qty, +f['cq' + n])); if (q < b.lines[n].qty - 1e-9 && !f['cr' + n]) { toast('Give a reason for each cut'); return false; } } b.lines.forEach((l, n) => { l.cq = Math.max(0, Math.min(l.qty, +f['cq' + n])); l.cr = l.cq < l.qty ? f['cr' + n] : ''; if (l.cr) cut++; }); b.status = 'Certified'; b.certAt = TODAY + ' ' + nowHM(); const CT = certTotals(b); b.certAmt = Math.round(CT.invoice); b.log.push({ at: b.certAt, by: PEOPLE[S.role], what: `Certified by client: ${inr(CT.gross)} gross${cut ? ' · ' + cut + ' line(s) cut' : ' · no cuts'}` }); log(`${b.no} certified ${inr(CT.invoice)}`, b.pid, 'Billing'); toast(b.no + ' certified'); }, 'Save certification');
    const m = document.querySelector('.modal'); if (m) m.classList.add('wide'); },
});

function mbPendN() { mbInit(); return pendLines(null).length; }
