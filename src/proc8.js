/* ================= Procurement after the purchase order (owner, 22 Dec 2026: "Build all four") =================
   1. Delivery — a step after Purchase order: open POs that are late, due in 2 days, short-supplied or rejected at site,
      not sent to the vendor, and the POs closed or cancelled. Read from the POs and GRNs; nothing new is stored for it.
   2. PO changes — Amend (quantity, rate, delivery date), Cancel (nothing received yet) and Close short (the vendor will not
      supply the rest). A change to quantity or rate, a cancellation and a close-short go to the PO's approver (the same
      route as the purchase: csApprover(value)); a new delivery date alone is applied at once. Every change is kept on the PO
      (po.chg) and in the activity log; an amended PO goes back to "not sent" so the vendor gets the amended copy.
      Close short sets the ordered quantity to what was received (po.qOrd keeps the first figure), cancel sets it to 0, so
      every balance, open-PO value and stock figure that reads po.qty - poRec(po) follows without change.
   3. Sent to vendor — an unsent PO is in the Next step box (purWait) and, from the next day, an alert to PM – Commercial.
   4. Vendor bills (S.vbills) — the supplier's invoice is entered against the PO and the GRNs it covers, compared with the PO
      rate, the quantity accepted at site and the GST rate (three-way match), approved (PM – Commercial; the MD when it
      differs — Setup › Approval rules) and marked paid by Accounts. Accounts & Tally then books the purchase from the bill
      (with input GST) instead of from those GRNs, and each payment as a payment voucher. */

/* ---------- settings (Setup › Approval rules, MD) ---------- */
const P8_DEF = { vbAppr: 'PM – Commercial', vbDiffAppr: 'MD', vbTol: 0, vbCredit: 30 };
const p8Cfg = () => { const d = S.doa || {}, g = k => d[k] != null && d[k] !== '' ? d[k] : P8_DEF[k]; return { appr: g('vbAppr'), diff: g('vbDiffAppr'), tol: Math.max(0, +g('vbTol') || 0), credit: Math.max(0, +g('vbCredit') || 0) }; };
const P8_ENTER = ['Accounts', 'PM – Commercial', 'MD'], P8_PAY = ['Accounts', 'MD'];
const p8CanEnter = () => P8_ENTER.includes(S.role), p8CanPay = () => P8_PAY.includes(S.role);
const p8VB = () => (S.vbills = S.vbills || []);
const p8Me = () => PEOPLE[S.role] || S.role;
const p8Days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/* ---------- PO state ---------- */
const p8Ord = po => po.qOrd != null ? po.qOrd : po.qty;                 /* ordered before a close-short / cancellation */
const p8Bal = po => Math.max(0, po.qty - poRec(po));
const p8Dead = po => po.status === 'Cancelled' || po.status === 'Closed short';
const p8PendCh = po => (po.chg || []).find(c => c.st === 'Pending');
const p8PoPill = po => po.status === 'Cancelled' ? pill('Cancelled', '') : po.status === 'Closed short' ? pill('Closed short', 'info') : null;
const p8Rej = po => S.grns.filter(g => g.po === po.id).reduce((s, g) => s + (+g.qrej || 0), 0);
const p8Short = po => S.grns.filter(g => g.po === po.id && (g.sd || (+g.qrej || 0) > 0));
const p8Late = po => !p8Dead(po) && p8Bal(po) > 1e-9 && po.due && po.due < TODAY;
const p8Soon = po => !p8Dead(po) && p8Bal(po) > 1e-9 && po.due && po.due >= TODAY && po.due <= addDays(TODAY, 2);
const p8Unsent = po => !p8Dead(po) && po.sent === '';

/* a cancelled PO no longer belongs to its indent */
indChain = (o => function (i) { const k = o.apply(this, arguments); if (k && k.pos) k.pos = k.pos.filter(p => p.status !== 'Cancelled'); return k; })(indChain);
indStage = (o => function (i) {
  const g = o.apply(this, arguments);
  if (i.status === 'Closed') return Object.assign({}, g, { st: 'Closed', tone: '', s: e(i.closeWhy || 'PO cancelled — material not needed'), nx: '' });
  if (i.rebuy && g.nx === 'rfq') { const late = workDaysBetween(i.rebuy, TODAY) > 1; return Object.assign({}, g, { at: i.rebuy, late, tone: late ? 'bad' : 'warn', s: `PO cancelled ${fds(i.rebuy)} — buy again${late ? ' · RFQ is due within 1 working day' : ''}` }); }
  return g;
})(indStage);

/* ---------- 2. PO changes ---------- */
function p8ChangeForm(id) {
  if (!canBuy()) return purNo();
  const po = S.pos.find(x => x.id === id); if (!po) return;
  if (p8Dead(po)) { toast(`${po.id} is ${po.status.toLowerCase()} — it cannot be changed`); return; }
  if (p8PendCh(po)) { toast(`A change to ${po.id} is already waiting for approval`); return; }
  const rec = poRec(po), bal = p8Bal(po), c = purCfg();
  const kinds = [['amend', 'Amend — quantity, rate or delivery date']].concat(rec > 1e-9 ? (bal > 1e-9 ? [['close', `Close short — the vendor will not supply the balance ${fq(bal, po.unit)} ${po.unit}`]] : []) : [['cancel', 'Cancel the PO — nothing received yet']]);
  modal(`Change purchase order · ${e(po.id)}`, rule(`A change to the quantity or the rate, a cancellation and a close-short go to the PO's approver (${e(csApprover(po.qty * po.rate))} for this value). A new delivery date alone is applied at once. The vendor gets the amended PO again.`) +
    `<p class="sm"><b>${e(po.item)}</b> · ${e(po.vendor)} · ordered ${fq(po.qty, po.unit)} ${e(po.unit)} @ ${pRs(po.rate)} · received ${fq(rec, po.unit)} ${e(po.unit)} · due ${fds(po.due)}</p>` +
    fields([{ k: 'kind', l: 'Change', type: 'select', o: kinds, v: 'amend', w: 1 }]) +
    `<div id="p8am">${fields([{ k: 'qty', l: `Quantity (${e(po.unit)})`, type: 'number', v: po.qty, min: 0, h: rec > 0 ? `at least the ${fq(rec, po.unit)} ${e(po.unit)} already received` : '' }, { k: 'rate', l: 'Rate (delivered, before GST)', type: 'number', v: po.rate, min: 0, h: 'applies to the whole order, also to material already received' }, { k: 'due', l: 'Delivery at site by', type: 'date', v: po.due }])}</div>` +
    `<div id="p8cn" hidden>${fields([{ k: 'need', l: 'Is the material still needed?', type: 'select', o: [['yes', 'Yes — send the indent back to Procurement to buy again'], ['no', 'No — close the indent']], v: 'yes', w: 1 }])}</div>` +
    fields([{ k: 'why', l: 'Reason', type: 'textarea', req: 1, w: 1 }]) + `<div class="rule" id="p8calc"></div>`,
  f => {
    const why = String(f.why || '').trim(); if (!why) { toast('Write the reason for the change'); return false; }
    const kind = f.kind; const ch = { n: (po.chg || []).length + 1, kind, u: po.unit, at: TODAY, by: whoNow(), why, from: { qty: po.qty, rate: po.rate, due: po.due } };
    if (kind === 'amend') {
      const qty = +f.qty, rate = +f.rate, due = f.due || po.due;
      if (!(qty > 0)) { toast('Enter the quantity'); return false; }
      if (qty < rec - 1e-9) { toast(`The quantity cannot be less than the ${fq(rec, po.unit)} ${po.unit} already received — use Close short instead`); return false; }
      if (!(rate > 0)) { toast('Enter the rate'); return false; }
      if (due !== po.due && due < TODAY) { toast('The delivery date cannot be in the past'); return false; }
      if (Math.abs(qty - po.qty) < 1e-9 && Math.abs(rate - po.rate) < 1e-9 && due === po.due) { toast('Nothing is changed'); return false; }
      if (po.direct && qty * rate > c.lim + 1e-6) { toast(`This PO was placed on one quote; at ${inr(qty * rate)} it would be above the single-quote limit of ${inr(c.lim)} — send an RFQ to 3 vendors for the extra`); return false; }
      ch.to = { qty, rate, due };
    } else if (kind === 'cancel') { if (rec > 1e-9) { toast('Material has been received against this PO — use Close short'); return false; } ch.need = f.need === 'no' ? 'no' : 'yes'; ch.to = { qty: 0, rate: po.rate, due: po.due }; }
    else if (kind === 'close') { if (!(bal > 1e-9)) { toast('Nothing is left to receive on this PO'); return false; } ch.to = { qty: rec, rate: po.rate, due: po.due }; }
    else return false;
    po.chg = po.chg || []; po.chg.push(ch);
    const money = kind !== 'amend' || Math.abs(ch.to.qty - po.qty) > 1e-9 || Math.abs(ch.to.rate - po.rate) > 1e-9;
    const role = csApprover(Math.max(po.qty * po.rate, ch.to.qty * ch.to.rate));
    if (!money || S.role === 'MD' || S.role === role) { p8Apply(po, ch, p8Me()); toast(`${po.id}: ${p8ChTxt(ch)} — done`); }
    else {
      ch.st = 'Pending';
      ch.ap = newApproval({ kind: 'poc', ref: po.id, pid: po.pid, t: `${po.id} · ${po.item} · ${po.vendor} — ${p8ChTxt(ch)}`, amt: Math.round(kind === 'amend' ? ch.to.qty * ch.to.rate : p8Bal(po) * po.rate), role, rule: 'Purchase order changes are approved like the purchase: comparative approver for the value, the MD above the contract limit', why });
      log(`${po.id} change sent to ${role}: ${p8ChTxt(ch)} — ${why}`, po.pid, 'Procurement'); toast(`Change sent to ${role} for approval`);
    }
    save(); setTimeout(() => purPoView(po.id), 80);
  }, 'Submit change');
  const fm = document.getElementById('mform'), am = document.getElementById('p8am'), cn = document.getElementById('p8cn'), out = document.getElementById('p8calc');
  const run = () => { const k = fm.kind.value; am.hidden = k !== 'amend'; cn.hidden = k !== 'cancel';
    if (k === 'amend') { const q = +fm.qty.value || 0, r = +fm.rate.value || 0, nv = q * r, ov = po.qty * po.rate; out.innerHTML = `Value before GST ${inr(ov)} → <b>${inr(nv)}</b>${nv > ov + 0.5 ? ` · <b>+${inr(nv - ov)}</b>` : nv < ov - 0.5 ? ` · ${inr(nv - ov)}` : ''}${po.direct && nv > c.lim ? ` · <b style="color:var(--bad)">above the ${inr(c.lim)} single-quote limit</b>` : ''}`; }
    else if (k === 'cancel') out.innerHTML = `Open value ${inr(po.qty * po.rate)} is released. The vendor must be told that the order is cancelled.`;
    else out.innerHTML = `${fq(bal, po.unit)} ${e(po.unit)} (${inr(bal * po.rate)}) will not be supplied; the PO is closed at the ${fq(rec, po.unit)} ${e(po.unit)} received.`; };
  ['change', 'input'].forEach(t => fm.addEventListener(t, run)); run();
}
const p8ChTxt = ch => ch.kind === 'cancel' ? 'cancel the PO' : ch.kind === 'close' ? `close short at ${fq(ch.to.qty, ch.u || '')} ${ch.u || ''} received` :
  [Math.abs(ch.to.qty - ch.from.qty) > 1e-9 && `quantity ${fq(ch.from.qty, ch.u || '')} → ${fq(ch.to.qty, ch.u || '')} ${ch.u || ''}`, Math.abs(ch.to.rate - ch.from.rate) > 1e-9 && `rate ${pRs(ch.from.rate)} → ${pRs(ch.to.rate)}`, ch.to.due !== ch.from.due && `delivery ${fds(ch.from.due)} → ${fds(ch.to.due)}`].filter(Boolean).join(', ');
function p8Apply(po, ch, by) {
  ch.st = 'Done'; ch.okBy = by; ch.okAt = TODAY;
  if (ch.kind === 'amend') { po.qty = ch.to.qty; po.rate = ch.to.rate; po.due = ch.to.due; po.rev = (po.rev || 0) + 1; if (po.sent !== undefined || true) po.sent = ''; if (po.status === 'Completed' && p8Bal(po) > 1e-9) po.status = 'Open'; }
  if (ch.kind === 'close') { po.qOrd = p8Ord(po); po.qty = poRec(po); po.status = 'Closed short'; }
  if (ch.kind === 'cancel') {
    po.qOrd = p8Ord(po); po.qty = 0; po.status = 'Cancelled';
    const i = S.indents.find(x => x.id === po.ind);
    if (i && !S.pos.some(x => x !== po && x.status !== 'Cancelled' && (x.ind === i.id || x.id === i.po))) {
      if (ch.need === 'no') { i.status = 'Closed'; i.po = ''; i.closeWhy = `${po.id} cancelled — ${ch.why}`; delete i.rebuy; }
      else { i.status = 'Approved'; i.po = ''; i.rebuy = TODAY; }
    }
    /* the RFQ or purchase list that led to it no longer holds the indent, so it can be bought again */
    const r = (S.rfqs || []).find(x => x.po === po.id); if (r && r.ind === po.ind) { r.ind0 = r.ind; r.ind = ''; }
    const L = typeof plOf === 'function' && po.grp ? plOf(po.rfq) : null; if (L) L.lines.forEach(l => { if (l.ind && l.ind === po.ind) { l.ind0 = l.ind; delete l.ind; } });
  }
  log(`${po.id} changed (${ch.kind === 'amend' ? 'amendment ' + po.rev : ch.kind === 'cancel' ? 'cancelled' : 'closed short'}): ${p8ChTxt(ch)} — ${ch.why} · approved by ${by}`, po.pid, 'Procurement');
}
DECIDE_HOOKS.push((a, ok) => {
  if (a.kind === 'poc') { const po = S.pos.find(x => x.id === a.ref); const ch = po && (po.chg || []).find(c => c.ap === a.id); if (!ch || ch.st !== 'Pending') return;
    if (ok) p8Apply(po, ch, p8Me()); else { ch.st = 'Returned'; ch.okBy = p8Me(); ch.okAt = TODAY; log(`${po.id} change returned: ${p8ChTxt(ch)}`, po.pid, 'Procurement'); } }
  if (a.kind === 'vbill') { const b = p8VB().find(x => x.id === a.ref); if (!b || b.ap !== a.id) return;
    b.status = ok ? 'Approved — to pay' : 'Returned'; b.okBy = p8Me(); b.okAt = TODAY;
    log(`${b.id} (${b.vendor} invoice ${b.inv}) ${ok ? 'approved for payment' : 'returned'}`, b.pid, 'Procurement'); }
});
(() => { const g = typeof U17_APK !== 'undefined' && U17_APK.find(x => x[0] === 'buy'); if (g) ['poc', 'vbill'].forEach(k => { if (!g[2].includes(k)) g[2].push(k); }); })();
apHref = (o => function (a) { if (a && (a.kind === 'poc' || a.kind === 'vbill')) { S.procTab = a.kind === 'poc' ? 'dlv' : 'bill'; if (a.pid) S.pf = a.pid; return '#procurement'; } return o.apply(this, arguments); })(apHref);

/* the PO window: status, change history, vendor bills, and the buttons for them */
purPoView = (o => function (id) {
  o.apply(this, arguments);
  const po = S.pos.find(x => x.id === id); const d = [...document.querySelectorAll('.drawer')].pop(); if (!po || !d) return;
  const bd = d.querySelector('.bd'); const pend = p8PendCh(po), st = p8PoPill(po);
  const top = bd && bd.querySelector('.row'); if (top) { if (st) top.insertAdjacentHTML('afterbegin', st); if (po.rev) top.insertAdjacentHTML('beforeend', pill('Amendment ' + po.rev, 'info')); if (pend) top.insertAdjacentHTML('beforeend', pill('Change waiting for ' + (S.approvals.find(a => a.id === pend.ap) ? approvalRole(S.approvals.find(a => a.id === pend.ap)) : 'approval'), 'warn')); }
  if (p8Dead(po) && bd) { const kv = bd.querySelector('dl.kv'); if (kv) kv.insertAdjacentHTML('beforeend', `<dt>Ordered first</dt><dd>${fq(p8Ord(po), po.unit)} ${e(po.unit)} · ${po.status === 'Cancelled' ? 'cancelled' : 'closed at ' + fq(po.qty, po.unit) + ' ' + e(po.unit) + ' received'}</dd>`); }
  const pa = pend && S.approvals.find(a => a.id === pend.ap);
  if (pa && pa.status === 'Pending' && canApprove(pa) && top) top.insertAdjacentHTML('afterend', `<div class="rule" style="margin:8px 0"><b>Change waiting for your approval:</b> ${e(p8ChTxt(pend))}<div class="sm">${e(pend.why)} · ${e(pend.by)}</div><div class="row" style="gap:6px;margin-top:6px">${apButtons(pa, 1)}</div></div>`);
  const H = (po.chg || []).slice().reverse();
  const hist = H.length ? `<div class="code" style="margin:10px 0 4px">CHANGES TO THIS PO</div>` + table([{ t: 'Change', f: c => `<b>${e(p8ChTxt(c))}</b><div class="sm muted">${e(c.why)}</div>` }, { t: 'By', f: c => `<span class="sm">${e(c.by)} · ${fds(c.at)}</span>` }, { t: 'Status', f: c => c.st === 'Done' ? pill('Done', 'good') + `<div class="sm muted">${e(c.okBy || '')}</div>` : c.st === 'Returned' ? pill('Returned', 'bad') : pill('With approver', 'warn') }], H) : '';
  const B = p8VB().filter(b => b.po === po.id);
  const bills = B.length ? `<div class="code" style="margin:10px 0 4px">VENDOR BILLS</div>` + table([{ t: 'Bill', f: b => `${code(b.id)}<div class="sm muted">invoice ${e(b.inv)} · ${fds(b.invDate)}</div>` }, { t: 'Amount', num: 1, f: b => inr(b.tot) }, { t: 'Status', f: b => p8BillPill(b) }, { t: '', f: b => pBtn('View', 'p8VbView', { id: b.id }) }], B) : '';
  const btns = d.querySelectorAll('.bd > .row'); const box = btns[btns.length - 1];
  if (bd && (hist || bills)) (box || bd.lastElementChild).insertAdjacentHTML('beforebegin', hist + bills);
  if (box) {
    if (canBuy() && !p8Dead(po) && !pend) box.insertAdjacentHTML('beforeend', `<button type="button" class="btn" data-act="p8Change" data-id="${e(po.id)}">Change PO</button>`);
    if (p8CanEnter() && p8FreeGrns(po).length) box.insertAdjacentHTML('beforeend', `<button type="button" class="btn" data-act="p8VbNew" data-po="${e(po.id)}">+ Vendor bill</button>`);
  }
})(purPoView);
/* the PO document says which amendment it is */
poPdfBytes = (o => function (po) { return po && po.rev && !po.rows ? o.call(this, Object.assign({}, po, { id: po.id + ' Amd ' + po.rev })) : o.apply(this, arguments); })(poPdfBytes);

/* ---------- 1. the Delivery step ---------- */
const P8_DLV = [['open', 'All open'], ['late', 'Late'], ['soon', 'Due in 2 days'], ['issue', 'Short or rejected'], ['unsent', 'Not sent'], ['closed', 'Closed or cancelled']];
function p8DlvRows(pid) {
  const pos = S.pos.filter(x => x.pid === pid), open = pos.filter(x => !p8Dead(x) && p8Bal(x) > 1e-9), m30 = addDays(TODAY, -30);
  return { open, late: open.filter(p8Late), soon: open.filter(p8Soon), issue: pos.filter(x => p8Short(x).some(g => !p8Dead(x) && (p8Bal(x) > 1e-9 || g.date >= m30))), unsent: pos.filter(x => p8Unsent(x)), closed: pos.filter(p8Dead) };
}
function p8DlvCard(pid) {
  const R = p8DlvRows(pid); let sel = S.dlvSel; if (!R[sel]) sel = R.late.length ? 'late' : 'open';
  const chips = `<div class="chips" role="group" aria-label="Show">${P8_DLV.map(([k, l]) => `<button type="button" class="chip${k === sel ? ' on' : ''}" data-act="p8DlvSel" data-v="${k}" aria-pressed="${k === sel}">${l} <span class="muted">${R[k].length}</span></button>`).join('')}</div>`;
  const L = R[sel].slice().sort((a, b) => String(a.due || '').localeCompare(String(b.due || '')));
  const v = name => (S.vendors || []).find(x => x.name === name) || {};
  const due = x => p8Dead(x) ? p8PoPill(x) : p8Bal(x) <= 1e-9 ? pill('Completed', 'good') : x.due < TODAY ? pill(`Late ${p8Days(x.due, TODAY)} d`, 'bad') + `<div class="sm muted">was due ${fds(x.due)}</div>` : pill(x.due === TODAY ? 'Due today' : 'Due ' + fds(x.due), p8Soon(x) ? 'warn' : 'info');
  const site = x => { const G = p8Short(x); if (!G.length) return '<span class="muted">—</span>'; const rj = p8Rej(x); return `<span class="sm">${rj > 0 ? `<b style="color:var(--bad)">${fq(rj, x.unit)} ${e(x.unit)} rejected</b>` : ''}${G.filter(g => g.sd).map(g => `<div>${e(g.sd)}</div>`).join('')}${G.filter(g => g.rejWhy).map(g => `<div class="muted">${e(g.rejWhy)}</div>`).join('')}</span>`; };
  return card('Deliveries to follow up', chips + table([
    { t: 'PO', f: x => `${code(x.id)}${x.rev ? ' <span class="sm muted">Amd ' + x.rev + '</span>' : ''}<div class="sm muted">${fds(x.date)}${x.sent ? ' · sent ' + fds(x.sent) : x.sent === '' ? ' · <b style="color:var(--warn)">not sent</b>' : ''}</div>` },
    { t: 'Vendor', f: x => { const w = v(x.vendor); return `<b>${e(x.vendor)}</b>${w.phone ? `<div class="sm"><a href="tel:${e(String(w.phone).replace(/[^\d+]/g, ''))}">${e(typeof phoneTxt === 'function' ? phoneTxt(w.phone) : w.phone)}</a></div>` : ''}`; } },
    { t: 'Item', f: x => e(x.item) }, { t: 'Ordered', num: 1, f: x => fq(p8Ord(x), x.unit) + ' ' + e(x.unit) }, { t: 'Received', num: 1, f: x => fq(poRec(x), x.unit) + ' ' + e(x.unit) },
    { t: 'Balance', num: 1, f: x => `<b>${fq(p8Bal(x), x.unit)}</b> ${e(x.unit)}` }, { t: 'Delivery', f: due }, { t: 'At site', ml: 'Short / rejected', f: site },
    { t: '', f: x => pBtn('Open PO', 'purPoView', { id: x.id }) }], L, { empty: sel === 'late' ? 'No delivery is late.' : sel === 'unsent' ? 'Every PO has been sent to its vendor.' : 'Nothing here.' }),
    '', true) + `<p class="sm muted" style="margin:-4px 0 14px">Receipts are recorded by the site in Material management (GRN). From a PO you can change its quantity, rate or date, cancel it, or close it short.</p>`;
}

/* ---------- 4. vendor bills ---------- */
const p8Billed = b => b.status !== 'Returned';
const p8FreeGrns = po => S.grns.filter(g => g.po === po.id && (+g.qr || 0) > 0 && !p8VB().some(b => p8Billed(b) && (b.grns || []).includes(g.id)));
const p8Paid = b => (b.pays || []).reduce((s, p) => s + p.amt, 0);
const p8Left = b => Math.max(0, Math.round((b.tot - p8Paid(b)) * 100) / 100);
const p8Credit = po => { const m = /(\d+)\s*days?/i.exec((po && po.q && po.q.terms) || ''); return m ? +m[1] : p8Cfg().credit; };
const p8Over = b => /to pay/.test(b.status) && p8Left(b) > 0.5 && b.due && b.due < TODAY;
function p8BillPill(b) {
  if (b.status === 'Paid') return pill('Paid', 'good');
  if (b.status === 'Returned') return pill('Returned', 'bad');
  if (/to pay/.test(b.status)) return pill(p8Paid(b) > 0 ? 'Part paid' : 'To pay', p8Over(b) ? 'bad' : 'warn') + `<div class="sm muted">${p8Over(b) ? 'overdue since ' : 'due '}${fds(b.due)}</div>`;
  const a = S.approvals.find(x => x.id === b.ap); return pill('With ' + (a ? approvalRole(a) : 'approver'), 'warn');
}
function p8Match(po, o) {   /* o: {qty, rate, gst, oth, grns[]} → rows of the three-way check */
  const c = p8Cfg(), G = S.grns.filter(g => (o.grns || []).includes(g.id)), acc = G.reduce((s, g) => s + (+g.qr || 0), 0), rows = [];
  const rd = po.rate ? (o.rate - po.rate) / po.rate * 100 : 0;
  rows.push({ k: 'Rate', po: pRs(po.rate) + ' / ' + e(po.unit), bill: pRs(o.rate), ok: Math.abs(rd) <= c.tol + 1e-9, d: Math.abs(o.rate - po.rate) > 1e-9 ? `${o.rate > po.rate ? 'higher' : 'lower'} by ${pRs(Math.abs(o.rate - po.rate))} (${Math.abs(rd).toFixed(2)}%)` : '' });
  rows.push({ k: 'Quantity', po: `${fq(acc, po.unit)} ${e(po.unit)} accepted at site`, bill: `${fq(o.qty, po.unit)} ${e(po.unit)}`, ok: Math.abs(o.qty - acc) <= 1e-6, d: o.qty > acc + 1e-6 ? `billed ${fq(o.qty - acc, po.unit)} ${e(po.unit)} more than accepted` : o.qty < acc - 1e-6 ? `billed ${fq(acc - o.qty, po.unit)} ${e(po.unit)} less than accepted` : '' });
  const pg = po.gst != null ? +po.gst : null;
  rows.push({ k: 'GST rate', po: pg != null ? pg + '%' : 'not on the PO', bill: (+o.gst || 0) + '%', ok: pg == null || Math.abs(pg - (+o.gst || 0)) < 1e-9, d: pg != null && Math.abs(pg - (+o.gst || 0)) >= 1e-9 ? `PO says ${pg}%` : '' });
  if ((+o.oth || 0) > 0) rows.push({ k: 'Other charges', po: 'not on the PO', bill: pRs(o.oth), ok: false, d: 'charges not in the PO' });
  return rows;
}
const p8Amt = o => { const amt = Math.round(((+o.qty || 0) * (+o.rate || 0) + (+o.oth || 0)) * 100) / 100, gstAmt = Math.round(amt * (+o.gst || 0)) / 100; return { amt, gstAmt, tot: Math.round((amt + gstAmt) * 100) / 100 }; };
const p8MatchHtml = rows => table([{ t: 'Check', f: r => `<b>${r.k}</b>` }, { t: 'PO / site', f: r => r.po }, { t: 'Bill', f: r => r.bill }, { t: '', f: r => r.ok ? pill('Matches', 'good') : pill(r.d || 'Differs', 'bad') }], rows);
function p8VbNextId(pid) { const p = P(pid); const pre = 'VB/' + String(p ? p.code : pid).replace('-', '') + '/'; return pre + String(nextNo(p8VB().map(x => x.id), pre, 1)).padStart(3, '0'); }
function p8VbForm(poId) {
  if (!p8CanEnter()) { toast('Vendor bills are entered by Accounts, PM – Commercial or the MD'); return; }
  const pid = S.pf !== 'ALL' && P(S.pf) ? S.pf : null;
  let po = poId ? S.pos.find(x => x.id === poId) : null;
  if (!po) { const L = S.pos.filter(x => (!pid || x.pid === pid) && entOk(P(x.pid)) && p8FreeGrns(x).length);
    if (!L.length) { toast('No material received is waiting for a bill' + (pid ? ' on this project' : '')); return; }
    modal('Vendor bill — choose the purchase order', fields([{ k: 'po', l: 'Purchase order (material received, not yet billed)', type: 'select', o: L.map(x => [x.id, `${x.id} · ${x.vendor} · ${x.item} · ${pname(x.pid)}`]), w: 1 }]), f => { setTimeout(() => p8VbForm(f.po), 60); }, 'Next');
    return; }
  const G = p8FreeGrns(po); if (!G.length) { toast(`Everything received against ${po.id} has been billed`); return; }
  const acc = G.reduce((s, g) => s + (+g.qr || 0), 0), cfg = p8Cfg();
  modal(`Vendor bill · ${e(po.vendor)} · ${e(po.id)}`, rule(`Enter the supplier's invoice. It is checked against the PO rate, the quantity accepted at site (GRN) and the GST rate. A bill that matches goes to ${e(cfg.appr)}; a bill that differs needs a reason and goes to ${e(cfg.diff)}. Accounts pays it once approved.`) +
    `<p class="sm"><b>${e(po.item)}</b> · PO ${pRs(po.rate)} / ${e(po.unit)} before GST${po.gst != null ? ' · GST ' + po.gst + '%' : ''}${po.q && po.q.terms ? ' · ' + e(po.q.terms) : ''}</p>` +
    fields([{ k: 'inv', l: 'Invoice no.', req: 1 }, { k: 'invDate', l: 'Invoice date', type: 'date', v: TODAY, max: TODAY, req: 1 }]) +
    `<div class="f w" style="margin:8px 0"><label>Goods receipts this bill covers</label><div class="stack" style="gap:4px">${G.map(g => `<label class="sm"><input type="checkbox" name="g:${e(g.id)}" data-q="${+g.qr || 0}" checked> ${e(g.id)} · ${fds(g.date)} · ${fq(g.qr, g.unit)} ${e(g.unit)} accepted${g.inv ? ' · challan/invoice ' + e(g.inv) : ''}</label>`).join('')}</div></div>` +
    fields([{ k: 'qty', l: `Quantity billed (${e(po.unit)})`, type: 'number', v: +acc.toFixed(3), min: 0, req: 1 }, { k: 'rate', l: 'Rate billed (before GST)', type: 'number', v: po.rate, min: 0, req: 1 }, { k: 'gst', l: 'GST %', type: 'number', v: po.gst != null ? po.gst : 18, min: 0 }, { k: 'oth', l: 'Other charges not in the PO (₹, before GST)', type: 'number', v: 0, min: 0 }, { k: 'why', l: 'Reason, if the bill differs', type: 'textarea', w: 1 }]) +
    `<div id="p8vbchk"></div>`,
  f => {
    const inv = String(f.inv || '').trim(); if (!inv) { toast('Enter the invoice number'); return false; }
    if (!f.invDate || f.invDate > TODAY) { toast('The invoice date cannot be in the future'); return false; }
    if (p8VB().some(b => p8Billed(b) && b.vendor === po.vendor && String(b.inv).trim().toLowerCase() === inv.toLowerCase())) { toast(`Invoice ${inv} of ${po.vendor} is already entered`); return false; }
    const grns = Object.keys(f).filter(k => k.startsWith('g:')).map(k => k.slice(2)); if (!grns.length) { toast('Tick the goods receipts this bill covers'); return false; }
    const o = { qty: +f.qty || 0, rate: +f.rate || 0, gst: +f.gst || 0, oth: +f.oth || 0, grns };
    if (!(o.qty > 0) || !(o.rate > 0)) { toast('Enter the quantity and the rate billed'); return false; }
    if (o.gst < 0 || o.gst > 28) { toast('GST must be between 0 and 28%'); return false; }
    const M = p8Match(po, o), diff = M.filter(r => !r.ok), why = String(f.why || '').trim();
    if (diff.length && !why) { toast('The bill differs from the PO or the GRN — write the reason'); return false; }
    const A = p8Amt(o), id = p8VbNextId(po.pid);
    const b = Object.assign({ id, pid: po.pid, vendor: po.vendor, po: po.id, item: po.item, unit: po.unit, inv, invDate: f.invDate, at: tsNow(), by: whoNow(), why, diffs: diff.map(r => `${r.k}: ${r.d || 'differs'}`), due: addDays(f.invDate, p8Credit(po)), pays: [] }, o, A);
    let role = diff.length ? cfg.diff : cfg.appr; if (role === S.role && S.role !== 'MD') role = 'MD';
    if (S.role === 'MD') { b.status = 'Approved — to pay'; b.okBy = p8Me(); b.okAt = TODAY; }
    else { b.status = 'With approver'; b.ap = newApproval({ kind: 'vbill', ref: id, pid: po.pid, t: `${id} · ${po.vendor} invoice ${inv} · ${po.item} · ${inr(A.tot)} with GST${diff.length ? ' · ' + diff.length + ' difference' + (diff.length > 1 ? 's' : '') : ' · matches PO and GRN'}`, amt: Math.round(A.tot), role, rule: diff.length ? 'Vendor bill that differs from the PO or the GRN' : 'Vendor bill matching the PO and the GRN', why: why || undefined }); }
    p8VB().unshift(b);
    log(`${id} entered: ${po.vendor} invoice ${inv} for ${po.item} ${o.qty} ${po.unit} · ${inr(A.tot)}${diff.length ? ' · differs: ' + b.diffs.join('; ') : ' · matches'}${b.ap ? ' · sent to ' + role : ' · approved by the MD'}`, po.pid, 'Procurement');
    save(); toast(b.ap ? `${id} sent to ${role} for approval` : `${id} approved — Accounts can pay it`);
  }, 'Save bill');
  const fm = document.getElementById('mform'), out = document.getElementById('p8vbchk');
  const run = ev => { const grns = [...fm.querySelectorAll('input[type=checkbox][name^="g:"]')].filter(x => x.checked); if (ev && ev.target && ev.target.type === 'checkbox') fm.qty.value = +grns.reduce((s, x) => s + +x.dataset.q, 0).toFixed(3);
    const o = { qty: +fm.qty.value || 0, rate: +fm.rate.value || 0, gst: +fm.gst.value || 0, oth: +fm.oth.value || 0, grns: grns.map(x => x.name.slice(2)) }, M = p8Match(po, o), A = p8Amt(o), n = M.filter(r => !r.ok).length;
    out.innerHTML = `<div class="code" style="margin:6px 0 4px">CHECK AGAINST PO AND GRN</div>${p8MatchHtml(M)}<p class="sm" style="margin:6px 0 0">Before GST <b>${inr(A.amt)}</b> · GST ${inr(A.gstAmt)} · <b>Total ${inr(A.tot)}</b> · ${n ? `<b style="color:var(--bad)">${n} difference${n > 1 ? 's' : ''} — goes to ${e(cfg.diff)} with your reason</b>` : `<b style="color:var(--good)">matches — goes to ${e(cfg.appr)}</b>`}</p>`; };
  ['change', 'input'].forEach(t => fm.addEventListener(t, run)); run();
}
function p8VbView(id) {
  const b = p8VB().find(x => x.id === id); if (!b) return; const po = S.pos.find(x => x.id === b.po) || { rate: 0, unit: b.unit };
  const a = b.ap && S.approvals.find(x => x.id === b.ap); const M = p8Match(po, b);
  drawer('Vendor bill ' + e(b.id), `<div class="row" style="gap:6px;flex-wrap:wrap">${p8BillPill(b)}${b.diffs && b.diffs.length ? pill(b.diffs.length + ' difference' + (b.diffs.length > 1 ? 's' : ''), 'bad') : pill('Matches PO and GRN', 'good')}</div>
    <dl class="kv"><dt>Vendor</dt><dd><b>${e(b.vendor)}</b></dd><dt>Invoice</dt><dd>${e(b.inv)} · ${fd(b.invDate)}</dd><dt>Project</dt><dd>${e(pname(b.pid))}</dd><dt>Purchase order</dt><dd><a href="javascript:void 0" data-act="purPoView" data-id="${e(b.po)}" class="clink">${e(b.po)}</a> · ${e(b.item)}</dd><dt>Goods receipts</dt><dd class="sm">${(b.grns || []).map(e).join(', ')}</dd>
    <dt>Before GST</dt><dd>${inr(b.amt)}</dd><dt>GST ${b.gst}%</dt><dd>${inr(b.gstAmt)}</dd><dt>Total</dt><dd><b>${inr(b.tot)}</b></dd><dt>Due</dt><dd>${fd(b.due)}${p8Over(b) ? ' · <b style="color:var(--bad)">overdue</b>' : ''}</dd>
    <dt>Entered</dt><dd>${e(b.by)}</dd>${b.why ? `<dt>Reason given</dt><dd>${e(b.why)}</dd>` : ''}${b.okBy ? `<dt>${b.status === 'Returned' ? 'Returned' : 'Approved'} by</dt><dd>${e(b.okBy)} · ${fds(b.okAt)}</dd>` : ''}</dl>
    <div class="code" style="margin:4px 0">CHECK AGAINST PO AND GRN</div>${p8MatchHtml(M)}
    ${(b.pays || []).length ? '<div class="code" style="margin:10px 0 4px">PAYMENTS</div>' + table([{ t: 'Date', f: p => fds(p.date) }, { t: 'Mode', f: p => `${e(p.mode)}${p.ref ? ' · ' + e(p.ref) : ''}` }, { t: 'Amount', num: 1, f: p => inr(p.amt) }, { t: 'By', f: p => `<span class="sm">${e(p.by)}</span>` }], b.pays) : ''}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px">${a && a.status === 'Pending' && canApprove(a) ? apButtons(a) : ''}${p8CanPay() && /to pay/.test(b.status) && p8Left(b) > 0.5 ? `<button type="button" class="btn pri" data-act="p8VbPay" data-id="${e(b.id)}">Record payment</button>` : ''}</div>`);
}
const P8_MODES = ['NEFT', 'RTGS', 'Cheque', 'UPI', 'Cash'];
function p8PayForm(id) {
  if (!p8CanPay()) { toast('Payments are recorded by Accounts or the MD'); return; }
  const b = p8VB().find(x => x.id === id); if (!b || !/to pay/.test(b.status)) return; const left = p8Left(b);
  modal(`Record payment · ${e(b.id)}`, `<p class="sm"><b>${e(b.vendor)}</b> · invoice ${e(b.inv)} · total ${inr(b.tot)} · paid ${inr(p8Paid(b))} · <b>balance ${inr(left)}</b></p>` +
    fields([{ k: 'amt', l: 'Amount paid (₹)', type: 'number', v: left, min: 0, req: 1 }, { k: 'date', l: 'Paid on', type: 'date', v: TODAY, max: TODAY, req: 1 }, { k: 'mode', l: 'Mode', type: 'select', o: P8_MODES, v: 'NEFT' }, { k: 'ref', l: 'UTR / cheque no.', h: 'not needed for cash' }]),
  f => { const amt = Math.round((+f.amt || 0) * 100) / 100, ref = String(f.ref || '').trim();
    if (!(amt > 0)) { toast('Enter the amount paid'); return false; } if (amt > left + 0.5) { toast(`The balance is ${inr(left)} — the payment cannot be more`); return false; }
    if (!f.date || f.date > TODAY) { toast('The payment date cannot be in the future'); return false; } if (f.date < b.invDate) { toast('The payment date cannot be before the invoice date'); return false; }
    if (f.mode !== 'Cash' && !ref) { toast('Enter the UTR or cheque number'); return false; }
    if (ref && p8VB().some(x => x.vendor === b.vendor && (x.pays || []).some(p => p.mode === f.mode && String(p.ref).toLowerCase() === ref.toLowerCase()))) { toast(`${f.mode} ${ref} is already recorded for ${b.vendor}`); return false; }
    b.pays = b.pays || []; b.pays.push({ date: f.date, amt, mode: f.mode, ref, by: whoNow(), at: tsNow() });
    if (p8Left(b) <= 0.5) { b.status = 'Paid'; b.paidAt = f.date; }
    log(`${b.id} ${b.vendor}: paid ${inr(amt)} by ${f.mode}${ref ? ' ' + ref : ''}${b.status === 'Paid' ? ' — fully paid' : ' — balance ' + inr(p8Left(b))}`, b.pid, 'Accounts'); save(); toast(b.status === 'Paid' ? `${b.id} fully paid` : `Payment recorded — balance ${inr(p8Left(b))}`); }, 'Save payment');
}
const P8_VBS = [['appr', 'With approver'], ['pay', 'To pay'], ['over', 'Overdue'], ['paid', 'Paid'], ['all', 'All']];
function p8VbCard(pids, o = {}) {
  const L0 = p8VB().filter(b => pids.includes(b.pid)), G = { appr: L0.filter(b => b.status === 'With approver'), pay: L0.filter(b => /to pay/.test(b.status)), over: L0.filter(p8Over), paid: L0.filter(b => b.status === 'Paid'), all: L0 };
  let sel = S.vbSel; if (!G[sel]) sel = p8CanPay() && G.pay.length ? 'pay' : G.appr.length ? 'appr' : 'all';
  const chips = `<div class="chips" role="group" aria-label="Show">${P8_VBS.map(([k, l]) => `<button type="button" class="chip${k === sel ? ' on' : ''}" data-act="p8VbSel" data-v="${k}" aria-pressed="${k === sel}">${l} <span class="muted">${G[k].length}</span></button>`).join('')}</div>`;
  const tot = a => inr(a.reduce((s, b) => s + p8Left(b), 0));
  const head = `<div class="kpis">${kpi('With approver', G.appr.length, inr(G.appr.reduce((s, b) => s + b.tot, 0)), G.appr.length ? 'warn' : '')}${kpi('To pay', tot(G.pay), G.pay.length + ' bill' + (G.pay.length === 1 ? '' : 's'), G.pay.length ? 'warn' : 'good')}${kpi('Overdue', tot(G.over), G.over.length + ' bill' + (G.over.length === 1 ? '' : 's'), G.over.length ? 'bad' : 'good')}${kpi('Received, not billed', inr(S.pos.filter(x => pids.includes(x.pid)).reduce((s, x) => s + p8FreeGrns(x).reduce((t, g) => t + g.qr * x.rate, 0), 0)), 'material at the PO rate, before GST')}</div>`;
  return (o.noKpi ? '' : head) + card('Vendor bills', chips + table([
    { t: 'Bill', f: b => `${code(b.id)}<div class="sm muted">invoice ${e(b.inv)} · ${fds(b.invDate)}</div>` }, { t: 'Vendor', f: b => `<b>${e(b.vendor)}</b>${pids.length > 1 ? `<div class="sm muted">${e(pname(b.pid))}</div>` : ''}` },
    { t: 'Item', f: b => `${e(b.item)}<div class="sm muted">${e(b.po)} · ${fq(b.qty, b.unit)} ${e(b.unit)}</div>` }, { t: 'Total', num: 1, f: b => `<b>${inr(b.tot)}</b>${p8Paid(b) > 0 && b.status !== 'Paid' ? `<div class="sm muted">balance ${inr(p8Left(b))}</div>` : ''}` },
    { t: 'Check', f: b => b.diffs && b.diffs.length ? pill(b.diffs.length + ' difference' + (b.diffs.length > 1 ? 's' : ''), 'bad') : pill('Matches', 'good') }, { t: 'Status', f: p8BillPill },
    { t: '', f: b => `<div class="row" style="gap:4px;justify-content:flex-end">${p8CanPay() && /to pay/.test(b.status) ? pBtn('Pay', 'p8VbPay', { id: b.id }) : ''}${pBtn('View', 'p8VbView', { id: b.id })}</div>` }],
    G[sel], { empty: sel === 'all' ? 'No vendor bills yet. Enter one when the supplier\'s invoice arrives: "+ Vendor bill", or from the purchase order.' : 'Nothing here.' }),
    p8CanEnter() ? `<button type="button" class="btn sm" data-act="p8VbNew">+ Vendor bill</button>` : '', true);
}

/* ---------- the two new steps on Procurement ---------- */
(() => { const i = U15_PROC.findIndex(x => x[0] === 'po'); const add = [['dlv', 'Delivery'], ['bill', 'Vendor bills']];
  if (i >= 0 && !U15_PROC.some(x => x[0] === 'dlv')) { U15_PROC.splice(i + 1, 0, ...add); if (typeof U22_ALL !== 'undefined') { const j = U22_ALL.findIndex(x => x[0] === 'po'); U22_ALL.splice(j + 1, 0, ...add.map(x => x.slice())); } }
  if (typeof U22_BUY !== 'undefined') ['dlv', 'bill'].forEach(k => { if (!U22_BUY.includes(k)) U22_BUY.push(k); }); })();
u15ProcFig = (o => function (pid) {
  const F = o.apply(this, arguments); const R = p8DlvRows(pid), B = p8VB().filter(b => b.pid === pid);
  F.dlv = { n: R.open.length, s: R.late.length ? `${R.late.length} late` : R.unsent.length ? `${R.unsent.length} not sent to the vendor` : R.issue.length ? `${R.issue.length} short or rejected` : R.soon.length ? `${R.soon.length} due in 2 days` : R.open.length ? 'on time' : '', tone: R.late.length ? 'bad' : R.unsent.length || R.issue.length || R.soon.length ? 'warn' : R.open.length ? 'good' : '' };
  const ap = B.filter(b => b.status === 'With approver').length, pay = B.filter(b => /to pay/.test(b.status)), ov = B.filter(p8Over).length, nb = S.pos.filter(x => x.pid === pid && p8FreeGrns(x).length).length;
  F.bill = { n: B.length, s: ov ? `${ov} overdue` : pay.length ? `${pay.length} to pay` : ap ? `${ap} with the approver` : nb ? `${nb} PO${nb > 1 ? 's' : ''} received, not billed` : '', tone: ov ? 'bad' : pay.length || ap || nb ? 'warn' : '' };
  if (F.po && R.late.length && /delivery late/.test(F.po.s || '')) F.po = Object.assign({}, F.po, { s: R.unsent.length ? `${R.unsent.length} not sent to the vendor` : '', tone: R.unsent.length ? 'warn' : '' });
  return F;
})(u15ProcFig);
u15ProcWait = (o => function (pid) {
  const L = o.apply(this, arguments);
  S.approvals.filter(a => u15Mine(a) && a.pid === pid && (a.kind === 'poc' || a.kind === 'vbill')).forEach(a => L.push({ o: -1, tone: apDue(a) < TODAY ? 'bad' : 'warn', t: `${e(a.ref)} — ${a.kind === 'poc' ? 'PO change' : 'vendor bill'} waiting for your approval`, s: `${e(a.t)} · from ${e(a.from || '')}`, btn: 'Review', act: a.kind === 'vbill' ? 'p8VbView' : 'purPoView', d: { id: a.ref } }));
  if (p8CanPay()) p8VB().filter(b => b.pid === pid && /to pay/.test(b.status)).forEach(b => L.push({ o: p8Over(b) ? 0 : 3, tone: p8Over(b) ? 'bad' : 'warn', t: `${e(b.id)} · ${e(b.vendor)} — ${inr(p8Left(b))} to pay`, s: `invoice ${e(b.inv)} · due ${fds(b.due)}${p8Over(b) ? ' — overdue' : ''}`, btn: 'Pay', act: 'p8VbPay', d: { id: b.id } }));
  return L.sort((a, b) => a.o - b.o);
})(u15ProcWait);
V.procurement = (o => function (...a) {
  const t = S.procTab;
  if ((t !== 'dlv' && t !== 'bill') || route === 'materials' || (typeof U22_MODE !== 'undefined' && U22_MODE === 'mat')) return p8PoMarks(o.apply(this, a));
  S.procTab = 'po'; let s; try { s = o.apply(this, a); } finally { S.procTab = t; }
  if (typeof s !== 'string' || !s.includes('u15bar')) return s;
  const pid = S.pf; if (!P(pid)) return s;
  try {
    const R = u15Dom(s);
    R.querySelectorAll('.u15bar .w9st').forEach(x => { const on = x.dataset && x.dataset.v === t; x.classList.toggle('on', on); if (on) x.setAttribute('aria-current', 'step'); else x.removeAttribute('aria-current'); });
    R.querySelectorAll('section.card').forEach(c => { if (/^PO \/ Work Order Register/.test(u15H3(c))) c.remove(); });
    const kp = u15Kid(R, x => x.classList && x.classList.contains('kpis'));
    if (t === 'bill') { if (kp) kp.remove(); R.appendChild(u15Dom(p8VbCard([pid]))); }
    else R.appendChild(u15Dom(p8DlvCard(pid)));
    return u15Html(R);
  } catch (x) { console.error('proc8', x); return s; }
})(V.procurement);
/* the PO register: cancelled and closed POs say so */
function p8PoMarks(s) {
  if (typeof s !== 'string' || !s.includes('Work Order Register') || !S.pos.some(p8Dead)) return s;
  try { const R = u15Dom(s); R.querySelectorAll('section.card').forEach(c => { if (!/^PO \/ Work Order Register/.test(u15H3(c))) return;
      c.querySelectorAll('tbody tr').forEach(tr => { const id = (tr.querySelector('.code') || {}).textContent; const po = id && S.pos.find(x => x.id === id.trim()); if (!po || !p8Dead(po)) return; const td = tr.children[8]; if (td) td.innerHTML = p8PoPill(po); }); });
    return u15Html(R); } catch (x) { return s; }
}

/* ---------- Accounts & Tally: a Vendor bills tab; vouchers from the bills ---------- */
V.ledger = (o => function (...a) {
  if (S.lgTab !== 'vb') { const s = o.apply(this, a); return typeof s === 'string' ? s.replace(/(<button class="[^"]*" data-act="lgTab" data-v="tally">Tally export<\/button>)/, `$1<button class="" data-act="lgTab" data-v="vb">Vendor bills</button>`) : s; }
  S.lgTab = 'day'; let s; try { s = o.apply(this, a); } finally { S.lgTab = 'vb'; }
  if (typeof s !== 'string') return s;
  try { const R = u15Dom(s), tb = R.querySelector('.tabs'); if (!tb) return s;
    tb.querySelectorAll('button').forEach(b => b.classList.remove('on')); tb.insertAdjacentHTML('beforeend', '<button class="on" data-act="lgTab" data-v="vb">Vendor bills</button>');
    let n = tb.nextElementSibling; while (n) { const x = n.nextElementSibling; n.remove(); n = x; }
    const kp = u15Kid(R, x => x.classList && x.classList.contains('kpis')); if (kp) kp.remove();
    tb.insertAdjacentHTML('afterend', p8VbCard(projs().filter(entOk).map(p => p.id)));
    return u15Html(R); } catch (x) { console.error('proc8 ledger', x); return s; }
})(V.ledger);
vouchers = (o => function (from, to) {
  const V_ = o.apply(this, arguments);
  const B = p8VB().filter(b => /to pay|Paid/.test(b.status) && entOk(P(b.pid))); if (!B.length) return V_;
  const billed = new Set(B.flatMap(b => b.grns || []));
  const out = V_.filter(v => !(v.type === 'Purchase' && /^PUR\//.test(v.no) && billed.has(v.no.slice(4))));
  const bank = S.ent === 'EPC' ? 'HDFC Bank – Current a/c' : 'HDFC Bank – Vardan current a/c';
  const add = (date, type, no, narr, pid, lines) => { if (date < from || date > to) return; const r = n => Math.round((n || 0) * 100) / 100; lines = lines.map(l => ({ ...l, dr: r(l.dr), cr: r(l.cr) })); const dr = lines.reduce((s, l) => s + l.dr, 0), cr = lines.reduce((s, l) => s + l.cr, 0); if (Math.abs(dr - cr) > 0.004) lines.push({ led: 'Rounding off', g: 'direct', dr: dr < cr ? r(cr - dr) : 0, cr: dr > cr ? r(dr - cr) : 0 }); out.push({ no, date, type, narr, pid, lines: lines.filter(l => l.dr + l.cr > 0.004) }); };
  B.forEach(b => { const p = P(b.pid); const half = b.gstAmt / 2;
    add(b.invDate, 'Purchase', 'PB/' + b.id, `${b.vendor} invoice ${b.inv} – ${b.item} ${b.qty} ${b.unit} against ${b.po} (${(b.grns || []).join(', ')})`, b.pid, [{ led: 'Material purchases – ' + p.code, g: 'purch', dr: b.amt }, { led: `Input CGST ${b.gst / 2}%`, g: 'tax', dr: half }, { led: `Input SGST ${b.gst / 2}%`, g: 'tax', dr: b.gstAmt - half }, { led: b.vendor, g: 'creditor', cr: b.tot }]);
    (b.pays || []).forEach((y, i) => add(y.date, 'Payment', `PAY/${b.id}/${i + 1}`, `Paid ${b.vendor} – invoice ${b.inv} (${y.mode}${y.ref ? ' ' + y.ref : ''})`, b.pid, [{ led: b.vendor, g: 'creditor', dr: y.amt }, { led: y.mode === 'Cash' ? 'Cash in hand' : bank, g: y.mode === 'Cash' ? 'asset' : 'bank', cr: y.amt }])); });
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.no.localeCompare(b.no));
})(vouchers);

/* ---------- My projects › Payments to make: vendor bills too ---------- */
mypFig = (o => function (p) {
  const F = o.apply(this, arguments); if (!F || !F.pay) return F;
  const B = p8VB().filter(b => b.pid === p.id), vb = b => ({ con: b.vendor, id: b.id, period: 'invoice ' + b.inv, status: b.status, vb: b });
  const due = B.filter(b => /to pay/.test(b.status)), inAp = B.filter(b => b.status === 'With approver'), paidM = B.filter(b => b.status === 'Paid' && String(b.paidAt || '').startsWith(typeof mypMonth === 'function' ? mypMonth() : TODAY.slice(0, 7)));
  const net0 = F.pay.net; F.pay.net = x => x.vb ? Math.round(x.vb.status === 'Paid' ? x.vb.tot : p8Left(x.vb)) : net0(x);
  F.pay.due = F.pay.due.concat(due.map(vb)); F.pay.inAp = F.pay.inAp.concat(inAp.map(vb)); F.pay.paidM = F.pay.paidM.concat(paidM.map(vb));
  F.pay.dueAmt += due.reduce((s, b) => s + Math.round(p8Left(b)), 0); F.pay.apAmt += inAp.reduce((s, b) => s + Math.round(b.tot), 0); F.pay.paidAmt += paidM.reduce((s, b) => s + Math.round(b.tot), 0);
  return F;
})(mypFig);
mypDetail = (o => function (k, F) {
  const s = o.apply(this, arguments); if (k !== 'pay' || typeof s !== 'string') return s;
  return s.replace(/ contractor bills? certified/, m => m.replace('contractor ', '').replace('certified', 'to pay')).replace(/>Contractor<\/th>/, '>Contractor / vendor</th>').replace('No contractor bill is waiting.', 'No contractor or vendor bill is waiting.')
    .replace('Material bills are paid through Tally and are not listed here; open', 'Vendor bills are listed once entered against their purchase order; open');
})(mypDetail);

/* ---------- 3. a PO not sent to its vendor, and vendor bills overdue: alerts ---------- */
ALERT_HOOKS.push(add => {
  S.pos.forEach(x => { if (p8Unsent(x) && x.date < TODAY && entOk(P(x.pid))) add('medium', x.pid, `${x.id} ${x.item} raised ${fds(x.date)}, not sent to ${x.vendor} yet`, 'A purchase order goes to the vendor the day it is raised (D-21)', 'PM – Commercial', 'D-21'); });
  p8VB().forEach(b => { if (p8Over(b) && entOk(P(b.pid))) add('medium', b.pid, `${b.id} ${b.vendor} invoice ${b.inv}: ${inr(p8Left(b))} overdue since ${fds(b.due)}`, 'Vendor bills are paid by their due date (invoice date + credit days on the PO)', 'Accounts', 'D-21'); });
});

/* ---------- Setup › Approval rules ---------- */
function p8SetCard() {
  const c = p8Cfg(), md = S.role === 'MD', dis = md ? '' : ' disabled', R = ['PM – Commercial', 'Project Planning Head', 'Accounts', 'MD'];
  const sel = (id, k, v) => `<select id="${id}" data-p8="${k}"${dis}>${R.map(r => `<option ${v === r ? 'selected' : ''}>${r}</option>`).join('')}</select>`;
  return card('Vendor bill rules', `<p class="sm" style="margin:0 0 10px">Used when a supplier's invoice is entered against its purchase order (Procurement › Vendor bills).${md ? '' : ' Only the MD can change these.'}</p><div class="form">
    <div class="f"><label for="p8-ap">A bill that matches the PO and GRN is approved by</label>${sel('p8-ap', 'vbAppr', c.appr)}</div>
    <div class="f"><label for="p8-dp">A bill that differs is approved by</label>${sel('p8-dp', 'vbDiffAppr', c.diff)}</div>
    <div class="f"><label for="p8-tol">Rate difference allowed (%)</label><input id="p8-tol" type="number" min="0" step="0.1" value="${c.tol}" data-p8="vbTol"${dis}><span class="hint">0 = any difference from the PO rate is flagged.</span></div>
    <div class="f"><label for="p8-cr">Credit days when the PO does not say (days)</label><input id="p8-cr" type="number" min="0" step="1" value="${c.credit}" data-p8="vbCredit"${dis}><span class="hint">Due date = invoice date + the credit days on the PO.</span></div></div>`);
}
document.addEventListener('change', ev => { const t = ev.target; if (!t || !t.dataset || !t.dataset.p8) return; if (S.role !== 'MD') { toast('Only the MD can change these rules'); return; }
  const k = t.dataset.p8; S.doa[k] = /Appr$/.test(k) ? t.value : Math.max(0, +t.value || 0); log(`Vendor bill rule changed: ${k} = ${S.doa[k]}`, null, 'Settings'); save(); toast('Rule saved'); rerender(); });
cfgBody = (orig => function (k) { const b = orig.apply(this, arguments); if (k === 'rules' && b && typeof b.html === 'string') { try { b.html += p8SetCard(); } catch (x) { console.error('proc8 setup', x); } } return b; })(cfgBody);
if (typeof CFG_KW !== 'undefined') CFG_KW.push(['rules', '', 'Vendor bill rules', 'vendor bill, supplier invoice, three-way match, rate difference, credit days, purchase bill approval']);

Object.assign(ACT15, {
  p8Change: d => { closeOv(); p8ChangeForm(d.id); },
  p8DlvSel: d => { S.dlvSel = d.v; rerender(); }, p8VbSel: d => { S.vbSel = d.v; rerender(); },
  p8VbNew: d => { closeOv(); p8VbForm(d && d.po); }, p8VbView: d => p8VbView(d.id), p8VbPay: d => { closeOv(); p8PayForm(d.id); },
});
