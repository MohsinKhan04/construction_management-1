/* ================= Procurement chain, indent → RFQ → quotes → comparative → PO → GRN (owner decisions of 6 Dec 2026)
   - Every indent shows its stage and the next step; "Track" shows the whole history from indent to GRN.
   - PM – Commercial gets "Purchase — waiting for you" (procurement page and dashboard) and an alert when an approved
     indent has no RFQ after 1 working day (RFQ SOP).
   - Vendors are suggested by the material they supply (trade or past orders), empanelled first, with rating, last rate and on-time record.
   - A quote carries basic rate, discount, freight & loading, GST and validity; the comparative ranks the delivered cost with GST
     and shows it against the budget rate and the last purchase rate.
   - Comparatives go to the approver set in Settings → Purchase rules (MD by default); above the DOA limit the MD always approves.
   - Up to the single-quote limit (Settings, = DOA "compStmt") a PO can be placed on one quote, if Settings allow it.
   - The PO goes straight to the vendor: a PO document (PDF) and "Mark sent to vendor". An indent shows Received once its POs are fully received.
   Settings keys (shared, in S.doa): compStmt (limit), oneQuote ('1'/'0'), csAppr (role); PO terms per company in settingsOf().poTerms. ================= */
const BUY_ROLES = ['PM – Commercial', 'MD'];
const canBuy = () => BUY_ROLES.includes(S.role);
const PO_TERMS_DEF = 'Material as per the specification above and the approved sample / make.\nDeliver to the site address with a delivery challan quoting this PO number; test certificates with every lot where applicable.\nQuantity and quality accepted at site (GRN) are final; rejected material is taken back at the supplier\'s cost.\nInvoice must quote this PO number and the GRN number; payment as per the payment terms from the date of the GRN.\nDelivery after the date above may be refused or charged for delay.';
const purCfg = () => ({ lim: +S.doa.compStmt || 0, one: !(S.doa.oneQuote === '0' || S.doa.oneQuote === 0 || S.doa.oneQuote === false), csAppr: S.doa.csAppr || 'MD', md: +S.doa.contractMD || 0 });
const csApprover = val => val > purCfg().md ? 'MD' : purCfg().csAppr;
const qNet = q => (+q.rate || 0) * (1 - (+q.disc || 0) / 100) + (+q.frt || 0);   /* delivered rate per unit, before GST */
const qGross = q => qNet(q) * (1 + (+q.gst || 0) / 100);                          /* delivered rate per unit, with GST */
const pRs = n => { const v = Math.round((+n || 0) * 100) / 100; return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
const pRs2 = n => (+n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const purNo = () => { toast('Purchasing is done by PM – Commercial (or the MD)'); };

/* ---------- vendors who supply a material ---------- */
const P_TRADES_X = [[/binding wire|rebar|structural steel|ms (plate|angle|channel)/i, 'Steel'], [/granite|marble|kota/i, 'Finishes'], [/metal|grit|murum/i, 'Sand & aggregates'], [/wire|cable|switch|db\b|mcb/i, 'Electrical']];
const itemTrades = item => [...new Set(V_TRADES.concat(P_TRADES_X).filter(([r]) => r.test(item || '')).map(x => x[1]))];
function vendFor(item) {
  vendInit(); const tr = itemTrades(item);
  const past = new Set(S.pos.filter(p => p.item === item).map(p => p.vendor).concat(Object.values(S.mm).flat().filter(m => m.item === item).map(m => m.vendor)));
  const pool = S.vendors.filter(v => v.type === 'Supplier' && v.status !== 'Blacklisted' && v.status !== 'Inactive');
  const fit = v => past.has(v.name) || v.trades.some(t => tr.includes(t)); const rank = v => v.status === 'Empanelled' ? 0 : v.status === 'On watch' ? 1 : 2;
  const all = pool.slice().sort((a, b) => rank(a) - rank(b) || vRate(b) - vRate(a) || a.name.localeCompare(b.name));
  return { fit: all.filter(fit), other: all.filter(v => !fit(v)) };
}
const lastBuy = (vendor, item, not) => S.pos.filter(p => p.item === item && (!vendor || p.vendor === vendor) && p.id !== not).sort((a, b) => a.date < b.date ? 1 : -1)[0];
function vendLine(v, item) { const lp = lastBuy(v.name, item), pf = vPerf(v); return `${v.trades.map(e).join(', ')} · ${vRate(v).toFixed(1)}★${lp ? ` · last ${pRs(lp.rate)}/${e(lp.unit)} on ${fds(lp.date)}` : ''}${pf.onTime != null ? ' · on time ' + pct(pf.onTime) : ''}${v.status !== 'Empanelled' ? ' · ' + e(v.status) : ''}`; }
function vendPick(item, picked) {
  const { fit, other } = vendFor(item); const box = v => `<label class="sm vpk"><input type="checkbox" name="v" value="${e(v.name)}" ${picked.includes(v.name) ? 'checked' : ''}> <b>${e(v.name)}</b> <span class="muted">· ${vendLine(v, item)}</span></label>`;
  return (fit.length ? `<div class="sm vphd">Suggested for <b>${e(item)}</b> — vendors who supply it, empanelled first</div>${fit.map(box).join('')}` : `<div class="sm muted vphd">No vendor in the master supplies ${e(item)} yet — pick from the list below, or add one under Vendors & subcontractors.</div>`) +
    (other.length ? `<details class="vmore"${fit.length ? '' : ' open'}><summary class="sm">Other suppliers (${other.length})</summary>${other.map(box).join('')}</details>` : '');
}

/* ---------- where an indent stands ---------- */
function indChain(i) {
  const r = (S.rfqs || []).find(x => x.ind === i.id && x.status !== 'Cancelled'); const pos = S.pos.filter(p => p.ind === i.id || (i.po && p.id === i.po));
  const c = r && r.cs ? S.cs.find(x => x.id === r.cs) : null; const ap = S.approvals.find(a => a.kind === 'indent' && a.ref === i.id); const cap = c ? S.approvals.find(a => a.kind === 'cs' && a.ref === c.id) : null;
  return { r, pos, c, ap, cap };
}
function indStage(i) {
  const k = indChain(i);
  if (k.pos.length) {
    const oq = k.pos.reduce((s, p) => s + p.qty, 0), rq = k.pos.reduce((s, p) => s + poRec(p), 0), ids = k.pos.map(p => p.id).join(', ');
    if (rq >= oq - 1e-9) return { st: 'Received', tone: 'good', s: `${fq(rq, i.unit)} ${e(i.unit)} received · ${e(ids)}`, nx: 'po', k };
    const due = k.pos.map(p => p.due).sort()[0];
    return { st: rq > 0 ? 'Partly received' : 'PO raised', tone: due < TODAY ? 'bad' : 'info', s: `${rq > 0 ? fq(rq, i.unit) + ' of ' : ''}${fq(oq, i.unit)} ${e(i.unit)} · ${e(ids)} · delivery ${fds(due)}${due < TODAY ? ' — late' : ''}`, nx: 'po', k };
  }
  if (k.r) {
    const n = Object.keys(k.r.quotes).length;
    if (k.r.status === 'Comparative raised') return { st: 'Comparative with ' + (k.cap ? approvalRole(k.cap) : 'approver'), tone: 'warn', s: `${e(k.r.cs)} · waiting for approval`, nx: 'csv', k };
    if (k.r.status === 'CS approved') return { st: 'Comparative approved', tone: 'warn', s: `${e(k.r.cs)} · raise the PO`, nx: 'po1', k };
    if (k.r.status === 'Sent' || k.r.status === 'Quotes in') return { st: 'RFQ sent', tone: k.r.due < TODAY && n < 3 ? 'bad' : 'warn', s: `${e(k.r.id)} · ${n} of 3 quotes · due ${fds(k.r.due)}`, nx: n >= 3 ? 'cs' : 'quote', k };
  }
  if (/Returned/.test(i.status)) return { st: 'Returned', tone: 'bad', s: k.ap && k.ap.by ? 'by ' + e(k.ap.by) : '', k };
  if (/Pending|Escalated/.test(i.status)) return { st: 'Waiting for approval', tone: i.status === 'Escalated' ? 'bad' : 'warn', s: e(k.ap ? approvalRole(k.ap) : i.status === 'Escalated' ? 'Project Planning Head' : 'PM – Civil') + (i.esc ? ' · ' + e(i.esc) : ''), k };
  if (/Approved/.test(i.status)) { const at = k.ap && k.ap.decAt ? k.ap.decAt.slice(0, 10) : i.date; const late = workDaysBetween(at, TODAY) > 1; return { st: 'Approved — to buy', tone: late ? 'bad' : 'warn', s: `approved ${fds(at)}${k.ap && k.ap.by ? ' by ' + e(k.ap.by) : ''}${late ? ' · RFQ is due within 1 working day' : ''}`, nx: 'rfq', at, late, k }; }
  if (/RFQ sent/.test(i.status)) return { st: 'RFQ sent', tone: 'warn', s: '', k };
  return { st: i.status || '—', tone: '', s: '', k };
}
const pBtn = (t, act, d, pri) => `<button type="button" class="btn sm${pri ? ' pri' : ''}" data-act="${act}" ${focData(d)}>${t}</button>`;
function smallOk(i) { const c = purCfg(); if (!c.one) return false; const m = mmItem(i.pid, i.item), lp = lastBuy('', i.item); const r = (m && m.rate) || (lp && lp.rate) || 0; return !r || i.qty * r <= c.lim; }
function indNext(i, g) {
  if (!canBuy()) return '';
  if (g.nx === 'rfq') return pBtn('Send RFQ', 'purRfq', { ind: i.id, pid: i.pid }, 1) + (smallOk(i) ? pBtn('Direct PO', 'purDirect', { ind: i.id }) : '');
  if (g.nx === 'quote') return pBtn('Record quote', 'purQuote', { id: g.k.r.id }, 1);
  if (g.nx === 'cs') return pBtn('Make comparative', 'purCs', { id: g.k.r.id }, 1) + pBtn('Record quote', 'purQuote', { id: g.k.r.id });
  if (g.nx === 'csv') return pBtn('View comparative', 'purCsView', { id: g.k.r.cs });
  if (g.nx === 'po1') return pBtn('Raise PO', 'purPo', { id: g.k.r.id }, 1);
  return '';
}

/* ---------- Indents tab: stage and next step on every line ---------- */
function indTab(pid) {
  const ind = S.indents.filter(i => i.pid === pid);
  const loose = S.pos.filter(x => x.pid === pid && !ind.some(i => i.id === x.ind || i.po === x.id)).map(x => ({ id: x.ind || x.id, date: x.date, item: x.item, spec: x.spec || 'As per BOQ', qty: x.qty, unit: x.unit, pid, need: x.due, ref: String(x.ind || '').startsWith('RFQ') ? 'RFQ / planned purchase' : 'BOQ / look-ahead', status: 'PO raised', po: x.id, loose: 1 }));
  const rows = ind.concat(loose).map(i => ({ i, g: indStage(i) }));
  return card('Material Indents ' + code('D-19'), table([
    { t: 'Indent no.', f: r => `${code(r.i.id)}<div class="sm muted">${fds(r.i.date)}</div>` },
    { t: 'Item', f: r => `<b>${e(r.i.item)}</b><div class="sm muted">${e([r.i.spec, r.i.ref].filter(Boolean).join(' · '))}</div>` },
    { t: 'Qty', num: 1, f: r => fq(r.i.qty, r.i.unit) + ' ' + e(r.i.unit) },
    { t: 'BOQ balance', num: 1, ml: 'BOQ bal.', f: r => { const b = (S.boqBal[r.i.pid] || {})[r.i.item]; return b ? (b.boq - b.drawn) + ' ' + e(b.unit) : '—'; } },
    { t: 'Need by', f: r => fds(r.i.need) },
    { t: 'Stage', f: r => pill(r.g.st, r.g.tone) + (r.g.s ? `<div class="sm muted">${r.g.s}</div>` : '') },
    { t: '', f: r => `<div class="row" style="gap:4px;flex-wrap:wrap;justify-content:flex-end">${indNext(r.i, r.g)}${r.i.loose ? pBtn('View PO', 'purPoView', { id: r.i.po }) : pBtn('Track', 'purTrack', { id: r.i.id })}</div>` },
  ], rows, { empty: 'No indents for this project.' }), `<button class="btn sm pri" data-act="newIndent">+ Indent</button>`, true);
}

/* ---------- RFQ tab ---------- */
const qShow = q => `${pRs(qGross(q))}${q.gst != null ? ' <span class="muted">with GST</span>' : ''}`;
function rfqTab2(pid) {
  vendInit(); const L = S.rfqs.filter(r => r.pid === pid); const c = purCfg();
  return rule(`<b>Rule (D-20).</b> Orders above ${inr(c.lim)} need at least 3 quotes and a comparative; the lowest <b>delivered cost with GST</b> is L1. The comparative goes to the ${e(c.csAppr)}${c.csAppr !== 'MD' ? `, or to the MD above ${inr(c.md)}` : ''}; the PO is raised after approval and goes straight to the vendor.${c.one ? ` Orders up to ${inr(c.lim)} can be placed on one quote (Direct PO on the indent).` : ''}`) +
    card('Requests for quotation', table([
      { t: 'RFQ', f: r => `${code(r.id)}<div class="sm muted">${fds(r.date)} · quotes due ${r.due < TODAY && !/PO|Closed|Cancel/i.test(r.status || '') ? `<b style="color:var(--bad)">${fds(r.due)} — passed</b>` : fds(r.due)}${r.ind ? ' · ' + e(r.ind) : ''}</div>` },
      { t: 'Item', f: r => `<b>${e(r.item)}</b><div class="sm muted">${fq(r.qty, r.unit)} ${e(r.unit)} · need by ${fds(r.need)}</div>` },
      { t: 'Quotes', f: r => { const qs = Object.values(r.quotes); const lo = qs.length ? Math.min(...qs.map(qGross)) : 0; return `<div class="stack" style="gap:2px">${r.vendors.map(n => { const q = r.quotes[n]; return `<span class="sm">${e(n)}: ${q ? `<b style="${qGross(q) === lo ? 'color:var(--good)' : ''}">${qShow(q)}</b> · ${q.days} d` : '<span class="muted">awaited</span>'}</span>`; }).join('')}</div>`; } },
      { t: 'Status', f: r => pill(r.status, r.status === 'PO raised' ? 'good' : r.status === 'Cancelled' ? '' : /approved/i.test(r.status) ? 'good' : 'warn') + (r.cs ? `<div class="sm muted">${e(r.cs)}</div>` : '') + (r.po ? `<div class="sm muted">${e(r.po)}</div>` : '') },
      { t: '', f: r => { const n = Object.keys(r.quotes).length; let b = '';
        if (canBuy() && (r.status === 'Sent' || r.status === 'Quotes in')) b = pBtn('Record quote', 'purQuote', { id: r.id }, n < 3) + (n >= 3 ? pBtn('Make comparative', 'purCs', { id: r.id }, 1) : '');
        else if (r.status === 'Comparative raised' && r.cs) b = pBtn('View comparative', 'purCsView', { id: r.cs });
        else if (canBuy() && r.status === 'CS approved') b = pBtn('Raise PO', 'purPo', { id: r.id }, 1);
        else if (r.po) b = pBtn('View PO', 'purPoView', { id: r.po });
        return `<div class="row" style="gap:4px;flex-wrap:wrap;justify-content:flex-end">${b}</div>`; } },
    ], L, { empty: 'No RFQs for this project.' }), canBuy() ? `<button class="btn sm pri" data-act="purRfq">+ RFQ</button>` : '', true);
}

/* ---------- Comparative & POs tab ---------- */
const poSentPill = x => x.sent ? pill('Sent ' + fds(x.sent), 'good') : x.sent === '' ? pill('Not sent', 'warn') : '<span class="muted">—</span>';
function poTab(pid) {
  const pos = S.pos.filter(x => x.pid === pid), css = S.cs.filter(c => c.pid === pid);
  return card('Comparative Statements ' + code('D-20') + ` · 3 quotes for every order above ${inr(purCfg().lim)}`, table([
    { t: 'CS', f: c => `${code(c.id)}<div class="sm muted">${fds(c.date)}</div>` },
    { t: 'Item', f: c => `<b>${e(c.item)}</b><div class="sm muted">${fq(c.qty, c.unit)} ${e(c.unit)}</div>` },
    ...[0, 1, 2].map(k => ({ t: 'Vendor ' + 'ABC'[k], f: c => { const q = c.quotes[k]; return q ? `<span style="${q[0] === c.rec ? 'font-weight:700;color:var(--good)' : ''}">${e(q[0])}<br>${pRs(q[1])}${q[2] ? ` <span class="sm muted">· ${pRs(q[2])} with GST</span>` : ''}</span>` : '—'; } })),
    { t: 'Recommended', f: c => `${e(c.rec)}<div class="sm muted">${e(c.reason || '')}</div>` },
    { t: 'Approval', f: c => { const a = S.approvals.find(x => x.kind === 'cs' && x.ref === c.id && x.status === 'Pending'); return a ? pill('With ' + approvalRole(a), 'warn') : pill(c.appr, c.appr === 'Returned' ? 'bad' : c.appr === 'MD' ? 'warn' : 'info'); } },
    { t: '', f: c => pBtn('View', 'purCsView', { id: c.id }) },
  ], css, { empty: 'No comparatives for this project.' }), '', true) +
    card('PO / Work Order Register ' + code('D-21'), table([
      { t: 'PO', f: x => `${code(x.id)}<div class="sm muted">${fds(x.date)} · ${e(x.ind || '')}</div>` }, { t: 'Vendor', k: 'vendor' }, { t: 'Item', k: 'item' },
      { t: 'Ordered', num: 1, f: x => fq(x.qty, x.unit) + ' ' + e(x.unit) }, { t: 'Rate', num: 1, f: x => pRs(x.rate) }, { t: 'Value', num: 1, ml: 'Value (before GST)', f: x => inr(x.qty * x.rate) },
      { t: 'Received', num: 1, f: x => fq(poRec(x), x.unit) + ' ' + e(x.unit) }, { t: 'Balance', num: 1, f: x => `<b>${fq(Math.max(0, x.qty - poRec(x)), x.unit)}</b> ${e(x.unit)}` },
      { t: 'Delivery', f: x => x.qty - poRec(x) <= 1e-9 ? pill('Completed', 'good') : pill('Due ' + fds(x.due), x.due < TODAY ? 'bad' : 'warn') },
      { t: 'To vendor', f: poSentPill }, { t: '', f: x => pBtn('View PO', 'purPoView', { id: x.id }) },
    ], pos, { empty: 'No purchase orders for this project.' }), '', true);
}

/* ---------- what is waiting for PM – Commercial ---------- */
function purWait(pid) {
  vendInit(); const mine = projs().map(p => p.id); const ok = x => pid ? x === pid : mine.includes(x); const nm = x => pid ? '' : ' — ' + e(pname(x)); const out = [];
  S.indents.filter(i => ok(i.pid)).forEach(i => { const g = indStage(i); if (g.nx === 'rfq') out.push({ o: g.late ? 0 : 1, tone: g.late ? 'bad' : 'warn', t: `${e(i.id)} · ${e(i.item)} ${fq(i.qty, i.unit)} ${e(i.unit)} — send RFQ${nm(i.pid)}`, s: `${g.s} · need at site ${fds(i.need)}`, btn: 'Send RFQ', act: 'purRfq', d: { ind: i.id, pid: i.pid }, pri: 1 }); });
  S.rfqs.filter(r => ok(r.pid)).forEach(r => { const n = Object.keys(r.quotes).length, open = r.status === 'Sent' || r.status === 'Quotes in';
    if (open && n < 3) out.push({ o: 2, tone: r.due < TODAY ? 'bad' : 'warn', t: `${e(r.id)} · ${e(r.item)} — ${n} of 3 quotes${nm(r.pid)}`, s: `quotes due ${fds(r.due)}${r.due < TODAY ? ' — overdue, chase the vendors' : ''}`, btn: 'Record quote', act: 'purQuote', d: { id: r.id } });
    else if (open) out.push({ o: 1, tone: 'warn', t: `${e(r.id)} · ${e(r.item)} — ${n} quotes in, make the comparative${nm(r.pid)}`, s: 'L1 = lowest delivered cost with GST', btn: 'Make comparative', act: 'purCs', d: { id: r.id }, pri: 1 });
    else if (r.status === 'CS approved') out.push({ o: 0, tone: 'warn', t: `${e(r.cs)} approved — raise the PO for ${e(r.item)}${nm(r.pid)}`, s: `need at site ${fds(r.need)}`, btn: 'Raise PO', act: 'purPo', d: { id: r.id }, pri: 1 }); });
  S.pos.filter(x => ok(x.pid) && x.sent === '').forEach(x => out.push({ o: 1, tone: 'warn', t: `${e(x.id)} not sent to ${e(x.vendor)} yet${nm(x.pid)}`, s: `${e(x.item)} ${fq(x.qty, x.unit)} ${e(x.unit)} · download the PDF, send it, then mark it sent`, btn: 'Open PO', act: 'purPoView', d: { id: x.id } }));
  S.pos.filter(x => ok(x.pid) && x.due < TODAY && x.qty - poRec(x) > 1e-9).forEach(x => out.push({ o: 3, tone: 'bad', t: `${e(x.id)} delivery late — ${e(x.vendor)}${nm(x.pid)}`, s: `${e(x.item)} · balance ${fq(x.qty - poRec(x), x.unit)} ${e(x.unit)} · was due ${fds(x.due)}`, btn: 'Open PO', act: 'purPoView', d: { id: x.id } }));
  S.approvals.filter(a => a.kind === 'cs' && a.status === 'Pending' && ok(a.pid)).forEach(a => out.push({ o: 4, tone: '', t: `${e(a.ref)} with ${e(approvalRole(a))} for approval${nm(a.pid)}`, s: e(a.t), btn: 'View', act: 'purCsView', d: { id: a.ref } }));
  return out.sort((a, b) => a.o - b.o);
}

/* ---------- forms ---------- */
const QFIELDS = (unit, q = {}) => [
  { k: 'rate', l: `Basic rate (₹ per ${e(unit)})`, type: 'number', req: 1, v: q.rate || '' }, { k: 'disc', l: 'Discount %', type: 'number', v: q.disc || 0 },
  { k: 'frt', l: `Freight & loading (₹ per ${e(unit)})`, type: 'number', v: q.frt || 0, h: '0 if the rate is delivered at site' },
  { k: 'gst', l: 'GST %', type: 'select', o: ['0', '5', '12', '18', '28'], v: String(q.gst != null ? q.gst : 18) }];
const qFrom = f => ({ rate: +f.rate || 0, disc: +f.disc || 0, frt: +f.frt || 0, gst: +f.gst || 0 });
const qBad = q => !(q.rate > 0) ? 'Enter the basic rate' : q.disc < 0 || q.disc >= 100 ? 'Discount must be between 0 and 100%' : q.frt < 0 ? 'Freight cannot be negative' : '';
function qLive(fm, unit, qty, extra) { const out = document.getElementById('qcalc'); const run = () => { const q = qFrom({ rate: fm.rate.value, disc: fm.disc.value, frt: fm.frt.value, gst: fm.gst.value }); out.innerHTML = q.rate > 0 ? `Delivered rate <b>${pRs(qNet(q))}</b>/${e(unit)} before GST · <b>${pRs(qGross(q))}</b> with GST · order value <b>${pRs(qNet(q) * qty)}</b> + GST = <b>${pRs(qGross(q) * qty)}</b>${extra ? extra(q) : ''}` : 'Enter the basic rate to see the delivered cost.'; }; fm.addEventListener('input', run); fm.addEventListener('change', run); run(); }

function purRfqForm(o = {}) {
  if (!canBuy()) return purNo(); vendInit();
  const ind0 = o.ind ? S.indents.find(i => i.id === o.ind) : null; const pid = ind0 ? ind0.pid : (o.pid || S.pf); const p = P(pid); if (!p) { toast('Choose a project first'); return; }
  const mm = S.mm[pid] || []; const inds = S.indents.filter(i => i.pid === pid && /Approved/.test(i.status) && !i.po && !S.rfqs.some(r => r.ind === i.id && r.status !== 'Cancelled'));
  const items = [...new Set(mm.map(m => m.item).concat(Object.keys(S.boqBal[pid] || {})))]; if (ind0 && !items.includes(ind0.item)) items.unshift(ind0.item);
  modal(`Send RFQ · ${e(p.short)}`, rule(`<b>RFQ SOP:</b> send to at least 3 vendors within 1 working day of the indent approval. Orders above ${inr(purCfg().lim)} need 3 quotes and a comparative.`) + fields([
    { k: 'ind', l: 'Against approved indent', type: 'select', o: [['', '— no indent (planned purchase) —']].concat(inds.map(i => [i.id, `${i.id} · ${i.item} ${fq(i.qty, i.unit)} ${i.unit} · need ${fds(i.need)}`])), v: ind0 ? ind0.id : '', w: 1 },
    { k: 'item', l: 'Item', type: 'select', o: items.concat(['Other (type below)']), v: ind0 ? ind0.item : items[0] }, { k: 'other', l: 'Other item (if not in the list)' },
    { k: 'qty', l: 'Quantity', type: 'number', v: ind0 ? ind0.qty : '' }, { k: 'unit', l: 'Unit', v: ind0 ? ind0.unit : ((mm[0] || {}).unit || '') },
    { k: 'spec', l: 'Specification', w: 1, v: ind0 && ind0.spec ? ind0.spec : 'As per BOQ / approved submittal' },
    { k: 'need', l: 'Need at site by', type: 'date', v: ind0 ? ind0.need : addDays(TODAY, 10) }, { k: 'due', l: 'Quotes due by', type: 'date', v: addWorkDays(TODAY, 2) }]) +
    `<div class="form"><div class="f w"><label>Send to (at least 3 vendors)</label><div class="vpick" id="vpick"></div></div></div>`,
  (f, form) => {
    const vs = [...form.querySelectorAll('input[name=v]:checked')].map(x => x.value); const ind = inds.find(i => i.id === f.ind);
    const item = ind ? ind.item : f.item === 'Other (type below)' ? (f.other || '').trim() : f.item; const m = mm.find(x => x.item === item);
    const qty = ind ? ind.qty : +f.qty; const unit = ind ? ind.unit : String(f.unit || (m || {}).unit || '').trim();
    if (!item || !(qty > 0) || !unit) { toast('Item, quantity and unit are needed'); return false; }
    if (vs.length < 3) { toast('Select at least 3 vendors (D-20)'); return false; }
    if (!f.due || f.due < TODAY) { toast('The quote due date cannot be in the past'); return false; }
    const pre = 'RFQ/' + p.code.replace('-', '') + '/'; const id = pre + String(nextNo(S.rfqs.map(r => r.id), pre, 60)).padStart(3, '0');
    S.rfqs.unshift({ id, pid, date: TODAY, item, spec: f.spec, qty, unit, need: f.need || (ind && ind.need) || addDays(TODAY, 10), due: f.due, vendors: vs, quotes: {}, status: 'Sent', cs: null, ind: ind ? ind.id : '', by: whoNow() });
    if (ind) ind.status = 'RFQ sent'; S.pf = pid; if (location.hash === '#procurement') S.procTab = 'rfq';
    log(`${id} sent to ${vs.join(', ')} for ${item} ${qty} ${unit}`, pid, 'Procurement'); toast(`${id} sent to ${vs.length} vendors · quotes due ${fds(f.due)}`);
  }, 'Send RFQ');
  const fm = document.getElementById('mform'); const itemOf = () => fm.item.value === 'Other (type below)' ? fm.other.value.trim() : fm.item.value; let last = null;
  const draw = () => { const it = itemOf(); const cur = [...fm.querySelectorAll('input[name=v]:checked')].map(x => x.value); const pick = it === last ? cur : vendFor(it).fit.filter(v => v.status === 'Empanelled').slice(0, 3).map(v => v.name); last = it; document.getElementById('vpick').innerHTML = it ? vendPick(it, pick) : '<span class="sm muted">Choose the item first.</span>'; };
  const onInd = () => { const i = inds.find(x => x.id === fm.ind.value); if (i) { fm.item.value = i.item; fm.qty.value = i.qty; fm.unit.value = i.unit; fm.need.value = i.need; if (i.spec) fm.spec.value = i.spec; } ['item', 'other', 'qty', 'unit'].forEach(k => { fm[k].disabled = !!i; }); draw(); };
  fm.ind.addEventListener('change', onInd); fm.item.addEventListener('change', draw); fm.other.addEventListener('change', draw); onInd();
}

function purQuoteForm(id) {
  if (!canBuy()) return purNo(); const r = S.rfqs.find(x => x.id === id); if (!r) return; if (!(r.status === 'Sent' || r.status === 'Quotes in')) { toast(`${r.id} is past the quotes stage (${r.status})`); return; }
  const left = r.vendors.filter(n => !r.quotes[n]); const v0 = left[0] || r.vendors[0];
  modal(`Record quote · ${e(r.id)}`, `<p class="sm"><b>${e(r.item)}</b> · ${fq(r.qty, r.unit)} ${e(r.unit)} · need at site ${fds(r.need)}</p>` + fields([
    { k: 'v', l: 'Vendor', type: 'select', o: r.vendors.map(n => [n, n + (r.quotes[n] ? ' (quote in — replace it)' : '')]), v: v0, w: 1 }, ...QFIELDS(r.unit, r.quotes[v0] || {}),
    { k: 'days', l: 'Delivery (days from PO)', type: 'number', v: 7 }, { k: 'terms', l: 'Payment terms', v: '30 days credit' }, { k: 'valid', l: 'Quote valid till', type: 'date', v: addDays(TODAY, 15) }]) + `<div class="rule" id="qcalc"></div>`,
  f => { const q = qFrom(f), bad = qBad(q); if (bad) { toast(bad); return false; } if (f.valid && f.valid < TODAY) { toast('This quote has already expired — enter a valid date'); return false; }
    r.quotes[f.v] = Object.assign(q, { days: +f.days || 0, terms: f.terms, valid: f.valid, at: tsNow(), by: whoNow() }); r.status = 'Quotes in';
    const n = Object.keys(r.quotes).length; log(`${r.id}: quote from ${f.v} ${pRs(q.rate)}/${r.unit} basic, ${pRs(qGross(q))} delivered with GST`, r.pid, 'Procurement');
    toast(`Quote from ${f.v} recorded · ${n} of ${r.vendors.length}${n >= 3 ? ' — you can make the comparative now' : ''}`); }, 'Save quote');
  const fm = document.getElementById('mform'); qLive(fm, r.unit, r.qty);
  fm.v.addEventListener('change', () => { const q = r.quotes[fm.v.value]; if (!q) return; ['rate', 'disc', 'frt'].forEach(k => { fm[k].value = q[k] || 0; }); fm.gst.value = String(q.gst != null ? q.gst : 18); fm.days.value = q.days || 0; fm.terms.value = q.terms || ''; if (q.valid) fm.valid.value = q.valid; fm.dispatchEvent(new Event('input')); });
}

function csTable(qs, qty, rec, l1) {
  const exp = q => q.valid && q.valid < TODAY;
  return table([
    { t: 'Vendor', f: q => `<b>${e(q[0])}</b>${q[0] === l1 ? ' ' + pill('L1', 'good') : ''}${q[0] === rec && rec !== l1 ? ' ' + pill('recommended', 'warn') : ''}` },
    { t: 'Basic', num: 1, f: q => pRs(q[1].rate) }, { t: 'Disc.', num: 1, f: q => (q[1].disc || 0) + '%' }, { t: 'Freight', num: 1, f: q => pRs(q[1].frt || 0) },
    { t: 'Delivered', num: 1, ml: 'Delivered (before GST)', f: q => pRs(qNet(q[1])) }, { t: 'GST', num: 1, f: q => q[1].gst == null ? '—' : q[1].gst + '%' },
    { t: 'With GST', num: 1, ml: 'Delivered with GST', f: q => `<b>${pRs(qGross(q[1]))}</b>` }, { t: 'Order value', num: 1, ml: 'Order value with GST', f: q => inr(qGross(q[1]) * qty) },
    { t: 'Days', num: 1, ml: 'Delivery', f: q => (q[1].days != null ? q[1].days + ' d' : '—') }, { t: 'Terms', f: q => `<span class="sm">${e(q[1].terms || '')}</span>` },
    { t: 'Valid till', f: q => q[1].valid ? `<span style="white-space:nowrap;${exp(q[1]) ? 'color:var(--bad)' : ''}">${fds(q[1].valid)}${exp(q[1]) ? ' — expired' : ''}</span>` : '—' }], qs);
}
function csBench(pid, item, net, unit, notPo) {
  const m = mmItem(pid, item), bud = m && m.rate, lp = lastBuy('', item, notPo); const vs = b => `${net >= b ? '+' : '−'}${Math.abs((net / b - 1) * 100).toFixed(1)}%`;
  return `<div class="kpis">${kpi('L1 delivered rate', pRs(net), 'per ' + e(unit) + ' before GST')}${kpi('Budget rate', bud ? pRs(bud) : '—', bud ? vs(bud) + ' L1 against budget' : 'no rate in the material master', bud && net > bud ? 'bad' : '')}${kpi('Last purchase', lp ? pRs(lp.rate) : '—', lp ? `${vs(lp.rate)} · ${e(lp.vendor)}, ${fds(lp.date)}` : 'not bought before')}</div>`;
}
function purCsForm(id) {
  if (!canBuy()) return purNo(); const r = S.rfqs.find(x => x.id === id); if (!r) return; const p = P(r.pid);
  const qs = Object.entries(r.quotes).sort((a, b) => qGross(a[1]) - qGross(b[1])); if (qs.length < 3) { toast('3 quotes are needed for a comparative (D-20)'); return; }
  const l1 = qs[0]; const apTxt = n => { const val = qNet(n[1]) * r.qty; return `Order value ${inr(val)} before GST → approval by <b>${e(csApprover(val))}</b>${val > purCfg().md ? ` (above ${inr(purCfg().md)})` : ' (Settings → Purchase rules)'}.`; };
  modal(`Comparative statement · ${e(r.item)} ${fq(r.qty, r.unit)} ${e(r.unit)}`, csBench(r.pid, r.item, qNet(l1[1]), r.unit) + csTable(qs, r.qty, l1[0], l1[0]) +
    fields([{ k: 'rec', l: 'Recommended vendor', type: 'select', o: qs.map(q => q[0]), v: l1[0] }, { k: 'reason', l: 'Reason (needed if not L1)', w: 1, v: 'L1 on delivered cost with GST; delivery within the need date' }]) + `<p class="sm" id="csap">${apTxt(l1)}</p>`,
  f => { const rec = qs.find(q => q[0] === f.rec); if (rec !== l1 && String(f.reason || '').trim().length < 10) { toast('Give the reason for not choosing L1'); return false; }
    if (rec[1].valid && rec[1].valid < TODAY) { toast(`The quote from ${rec[0]} expired on ${fds(rec[1].valid)} — get it revalidated first`); return false; }
    const pre = 'CS/' + p.code.replace('-', '') + '/'; const cid = pre + nextNo(S.cs.map(c => c.id), pre, 40); const top = [rec].concat(qs.filter(q => q !== rec)).slice(0, 3); const val = qNet(rec[1]) * r.qty, role = csApprover(val);
    S.cs.unshift({ id: cid, pid: r.pid, date: TODAY, item: r.item, qty: r.qty, unit: r.unit, quotes: top.map(q => [q[0], +qNet(q[1]).toFixed(2), +qGross(q[1]).toFixed(2)]), det: qs.map(q => [q[0], Object.assign({}, q[1])]), l1: l1[0], rec: rec[0], reason: f.reason, appr: 'Pending approval', rfq: r.id, by: whoNow() });
    r.cs = cid; r.status = 'Comparative raised';
    newApproval({ kind: 'cs', ref: cid, pid: r.pid, t: `${cid} · ${r.item} ${fq(r.qty, r.unit)} ${r.unit} · ${rec[0]} ${pRs(qNet(rec[1]))}/${r.unit} + GST ${rec[1].gst || 0}% · ${inr(qGross(rec[1]) * r.qty)} with GST`, amt: Math.round(val), role,
      rule: `D-20: comparative of ${qs.length} quotes, L1 on delivered cost with GST${rec !== l1 ? ' — recommended vendor is not L1: ' + f.reason : ''}; ${val > purCfg().md ? 'above ' + inr(purCfg().md) + ' → MD' : 'approver per Settings → Purchase rules'}` });
    log(`${cid} raised from ${r.id} – recommended ${rec[0]}`, r.pid, 'Procurement'); toast(`${cid} sent to ${role} for approval`); }, 'Send for approval');
  const fm = document.getElementById('mform'); fm.rec.addEventListener('change', () => { document.getElementById('csap').innerHTML = apTxt(qs.find(q => q[0] === fm.rec.value)); });
}
function purCsView(id) {
  const c = S.cs.find(x => x.id === id); if (!c) { toast('Comparative not found'); return; } const a = S.approvals.find(x => x.kind === 'cs' && x.ref === id);
  const qs = c.det ? c.det.slice().sort((x, y) => qGross(x[1]) - qGross(y[1])) : c.quotes.map(q => [q[0], { rate: q[1] }]); const l1 = c.l1 || (qs[0] || [])[0]; const rq = qs.find(q => q[0] === c.rec);
  drawer('Comparative ' + e(c.id), `<dl class="kv"><dt>Item</dt><dd><b>${e(c.item)}</b> · ${fq(c.qty, c.unit)} ${e(c.unit)} · ${e(pname(c.pid))}</dd><dt>Prepared</dt><dd>${fd(c.date)}${c.by ? ' · ' + e(c.by) : ''}${c.rfq ? ' · from ' + e(c.rfq) : ''}</dd><dt>Recommended</dt><dd><b>${e(c.rec)}</b>${c.rec === l1 ? ' (L1)' : ' — not L1'}<div class="sm muted">${e(c.reason || '')}</div></dd><dt>Approval</dt><dd>${a ? (a.status === 'Pending' ? pill('With ' + approvalRole(a), 'warn') : pill(a.status + (a.by ? ' by ' + a.by : ''), a.status === 'Approved' ? 'good' : 'bad') + (a.decAt ? ` <span class="sm muted">${fdt(a.decAt)}</span>` : '')) : pill(c.appr, 'info')}</dd></dl>` +
    (rq && c.det ? csBench(c.pid, c.item, qNet(rq[1]), c.unit) : '') + csTable(qs, c.qty, c.rec, l1));
}

function poNextId() { const yy = fyOf(TODAY).slice(0, 2); const pre = 'PO/' + yy + '/'; return pre + String(nextNo(S.pos.map(x => x.id), pre, yy === '26' ? 860 : 1)).padStart(4, '0'); }
function purMakePo(o) {
  const id = poNextId(); const po = Object.assign({ date: TODAY, status: 'Open', sent: '', by: whoNow() }, o, { id }); S.pos.unshift(po);
  const ind = S.indents.find(x => x.id === po.ind); if (ind) { ind.status = 'PO raised'; ind.po = id; }
  if (!(S.mm[po.pid] || []).some(m => m.item === po.item)) (S.mm[po.pid] = S.mm[po.pid] || []).push({ item: po.item, unit: po.unit, rate: po.rate, allow: 3, open: 0, min: 0, wbs: '', vendor: po.vendor });
  log(`${id} raised on ${po.vendor} for ${po.item} ${po.qty} ${po.unit} @ ${pRs(po.rate)} + GST ${po.gst != null ? po.gst + '%' : ''}`, po.pid, 'Procurement'); return po;
}
function purPoFromCs(rid) {
  if (!canBuy()) return purNo(); const r = S.rfqs.find(x => x.id === rid); const c = r && S.cs.find(x => x.id === r.cs); if (!c) return;
  if (r.po) { purPoView(r.po); return; } if (r.status !== 'CS approved') { toast(`${c.id} is not approved yet`); return; }
  const dq = (c.det || []).find(q => q[0] === c.rec); const q = dq ? dq[1] : null; const rate = q ? +qNet(q).toFixed(2) : (c.quotes.find(x => x[0] === c.rec) || [])[1];
  const due = r.need && r.need >= TODAY ? r.need : addDays(TODAY, q && q.days ? q.days : 7);
  const po = purMakePo({ pid: r.pid, vendor: c.rec, item: r.item, unit: r.unit, qty: r.qty, rate, gst: q && q.gst != null ? q.gst : null, q: q ? { rate: q.rate, disc: q.disc || 0, frt: q.frt || 0, days: q.days, terms: q.terms } : null, spec: r.spec, ind: r.ind || r.id, rfq: r.id, cs: c.id, due });
  r.po = po.id; r.status = 'PO raised'; save(); toast(`${po.id} raised on ${c.rec} — download the PDF and send it to the vendor`); rerender(); purPoView(po.id);
}
function purDirectForm(indId) {
  if (!canBuy()) return purNo(); const i = S.indents.find(x => x.id === indId); if (!i) return; const c = purCfg();
  if (!c.one) { toast('POs on a single quote are switched off in Settings → Purchase rules'); return; }
  if (i.po) { purPoView(i.po); return; } const { fit, other } = vendFor(i.item);
  modal(`Direct PO on one quote · ${e(i.id)}`, rule(`Orders up to <b>${inr(c.lim)}</b> before GST can be placed on one quote, without a comparative (Settings → Purchase rules). Above that, send an RFQ to 3 vendors.`) + `<p class="sm"><b>${e(i.item)}</b> · ${fq(i.qty, i.unit)} ${e(i.unit)} · need at site ${fds(i.need)}</p>` + fields([
    { k: 'v', l: 'Vendor', type: 'select', o: fit.map(v => [v.name, `${v.name} · ${vRate(v).toFixed(1)}★${v.status !== 'Empanelled' ? ' · ' + v.status : ''}`]).concat(other.map(v => [v.name, v.name + ' (other trade)'])), v: (fit[0] || other[0] || {}).name, w: 1 },
    ...QFIELDS(i.unit), { k: 'due', l: 'Delivery at site by', type: 'date', v: i.need < TODAY ? addDays(TODAY, 3) : i.need }, { k: 'terms', l: 'Payment terms', v: '30 days credit' }]) + `<div class="rule" id="qcalc"></div>`,
  f => { const q = qFrom(f), bad = qBad(q); if (bad) { toast(bad); return false; } if (!f.v) { toast('Choose the vendor'); return false; }
    const val = qNet(q) * i.qty; if (val > c.lim) { toast(`Order value ${inr(val)} is above the single-quote limit of ${inr(c.lim)} — send an RFQ to 3 vendors`); return false; }
    if (!f.due || f.due < TODAY) { toast('The delivery date cannot be in the past'); return false; }
    const po = purMakePo({ pid: i.pid, vendor: f.v, item: i.item, unit: i.unit, qty: i.qty, rate: +qNet(q).toFixed(2), gst: q.gst, q: { rate: q.rate, disc: q.disc, frt: q.frt, terms: f.terms }, spec: i.spec, ind: i.id, due: f.due, direct: 1 });
    toast(`${po.id} raised on ${f.v} (single quote) — download the PDF and send it to the vendor`); setTimeout(() => purPoView(po.id), 80); }, 'Raise PO');
  qLive(document.getElementById('mform'), i.unit, i.qty, q => qNet(q) * i.qty > c.lim ? ` · <b style="color:var(--bad)">above the ${inr(c.lim)} single-quote limit</b>` : '');
}

/* ---------- purchase order: view, PDF, sent to vendor ---------- */
const poCalc = po => { const amt = po.qty * po.rate, gst = po.gst != null ? amt * po.gst / 100 : 0; return { amt, gst, tot: amt + gst }; };
function purPoView(id) {
  const po = S.pos.find(x => x.id === id); if (!po) { toast('PO not found'); return; } vendInit(); const v = S.vendors.find(x => x.name === po.vendor) || {}; const p = P(po.pid) || {}; const c = poCalc(po);
  const bal = Math.max(0, po.qty - poRec(po)), gr = S.grns.filter(g => g.po === po.id);
  const refs = [po.ind && 'Indent ' + po.ind, po.rfq && po.rfq !== po.ind && 'RFQ ' + po.rfq, po.cs && 'Comparative ' + po.cs, po.direct && 'single quote (up to ' + inr(purCfg().lim) + ')'].filter(Boolean);
  drawer('Purchase order ' + e(po.id), `<div class="row" style="gap:6px;flex-wrap:wrap">${po.sent ? pill('Sent to vendor ' + fds(po.sent), 'good') : po.sent === '' ? pill('Not sent to the vendor yet', 'warn') : ''}${bal <= 1e-9 ? pill('Fully received', 'good') : pill(`Balance ${fq(bal, po.unit)} ${po.unit} · due ${fds(po.due)}`, po.due < TODAY ? 'bad' : 'warn')}</div>
    <dl class="kv"><dt>Vendor</dt><dd><b>${e(po.vendor)}</b>${v.gst || v.phone ? `<div class="sm muted">${v.gst ? 'GSTIN ' + e(v.gst) : ''}${v.contact ? ' · ' + e(v.contact) : ''}${v.phone ? ' · ' + e(v.phone) : ''}</div>` : ''}</dd>
    <dt>Deliver to</dt><dd>${e(p.name || '')}${p.loc ? ', ' + e(p.loc) : ''}<div class="sm muted">Site Engineer ${e(p.se || '—')}</div></dd>
    <dt>References</dt><dd class="sm">${refs.map(e).join(' · ') || '—'}</dd><dt>Raised</dt><dd>${fd(po.date)}${po.by ? ' · ' + e(po.by) : ''}</dd>${po.q && po.q.terms ? `<dt>Payment terms</dt><dd>${e(po.q.terms)}</dd>` : ''}</dl>
    ${table([{ t: 'Item', f: () => `<b>${e(po.item)}</b>${po.spec ? `<div class="sm muted">${e(po.spec)}</div>` : ''}` }, { t: 'Qty', num: 1, f: () => fq(po.qty, po.unit) + ' ' + e(po.unit) },
      { t: 'Rate', num: 1, f: () => pRs(po.rate) + (po.q ? `<div class="sm muted">basic ${pRs(po.q.rate)}${po.q.disc ? ' less ' + po.q.disc + '%' : ''}${po.q.frt ? ' + freight ' + pRs(po.q.frt) : ''}</div>` : '') }, { t: 'Amount', num: 1, f: () => pRs(c.amt) }], [{}])}
    <dl class="kv"><dt>Before GST</dt><dd>${pRs(c.amt)}</dd>${po.gst != null ? `<dt>GST @ ${po.gst}%</dt><dd>${pRs(c.gst)}</dd><dt>Total</dt><dd><b>${pRs(c.tot)}</b></dd>` : '<dt>GST</dt><dd class="sm muted">extra as applicable</dd>'}</dl>
    ${gr.length ? '<div class="code" style="margin:4px 0">RECEIVED AT SITE</div>' + table([{ t: 'GRN', f: g => `${code(g.id)}<div class="sm muted">${fds(g.date)}</div>` }, { t: 'Received', num: 1, f: g => fq(g.qr, g.unit) + ' ' + e(g.unit) }, { t: 'Status', f: g => e(g.acc || '') }], gr) : '<p class="sm muted">Nothing received against this PO yet. The Site Engineer records the GRN when the material arrives.</p>'}
    <div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="btn pri" data-act="purPoPdf" data-id="${e(po.id)}">⬇ Download PO (PDF)</button>${canBuy() && po.sent === '' ? `<button type="button" class="btn" data-act="purPoSent" data-id="${e(po.id)}">Mark sent to vendor</button>` : ''}</div>`);
}
function poPdfBytes(po) {
  const p = P(po.pid) || {}; const s = settingsOf(p.ent); vendInit(); const v = S.vendors.find(x => x.name === po.vendor) || {};
  /* po.rows (proc7.js): one PO document for several items of one vendor; extra = lump-sum lines such as freight for the whole consignment */
  const ROWS = po.rows || [po]; const c = ROWS.map(poCalc).reduce((a, b) => ({ amt: a.amt + b.amt, gst: a.gst + b.gst, tot: a.tot + b.tot }), { amt: 0, gst: 0, tot: 0 });
  (po.extra || []).forEach(x => { c.amt += x.amt; c.tot += x.amt; });
  const A = s.accent || '#E9A23B'; const pdf = new MiniPDF(); const L = 40, R = pdf.W - 40, Wd = R - L; let y = 0, page = 1;
  const foot = () => { pdf.line(L, pdf.H - 42, R, pdf.H - 42, '#e5e7eb'); pdf.text(L, pdf.H - 30, 'Please quote this PO number on the delivery challan and the invoice.', { size: 7, color: '#6b7280' }); pdf.text(R, pdf.H - 18, `${po.id} · page ${page}`, { size: 7, color: '#6b7280', align: 'right' }); };
  const need = h => { if (y + h > pdf.H - 60) { foot(); pdf.add(); page++; y = 50; } };
  pdf.rect(0, 0, pdf.W, 8, { fill: A }); y = 28;
  if (s.logoJpg && s.logoW) { const h = 46, w = Math.min(140, s.logoW / s.logoH * h); pdf.image(atob(s.logoJpg.split(',')[1]), s.logoW, s.logoH, L, y, w, w / (s.logoW / s.logoH)); }
  else { pdf.rect(L, y, 46, 46, { fill: A }); pdf.text(L + 23, y + 29, (s.company || '').split(/\s+/).slice(0, 2).map(w => w[0]).join(''), { size: 16, bold: 1, color: '#ffffff', align: 'center' }); }
  let hy = y + 6; pdf.text(R, hy, s.company || '', { size: 13, bold: 1, align: 'right' }); hy += 13;
  [s.address, [s.phone, s.email, s.web].filter(Boolean).join(' · '), (s.gstin ? 'GSTIN ' + s.gstin : '') + (s.pan ? ' · PAN ' + s.pan : '')].filter(Boolean).forEach(t => { pdf.text(R, hy, t, { size: 7.5, color: '#4b5563', align: 'right' }); hy += 10; });
  y = Math.max(y + 56, hy + 4); pdf.line(L, y, R, y, A, 1.2); y += 22;
  pdf.text(L, y, 'PURCHASE ORDER', { size: 16, bold: 1, color: A }); y += 14;
  [['PO no.', po.id, 'Date', fd(po.date)], ['Indent ref.', po.ind || '-', 'Deliver by', fd(po.due)], ['Comparative', po.cs || (po.direct ? 'Single quote' : '-'), 'Payment terms', (po.q && po.q.terms) || 'As agreed']].forEach(r => { pdf.text(L, y, r[0], { size: 8, color: '#6b7280' }); pdf.text(L + 70, y, String(r[1]).slice(0, 50), { size: 8.5, bold: 1 }); pdf.text(L + 300, y, r[2], { size: 8, color: '#6b7280' }); pdf.text(L + 370, y, String(r[3]).slice(0, 40), { size: 8.5 }); y += 12; });
  y += 8; const bw = (Wd - 12) / 2; pdf.rect(L, y, bw, 58, { fill: '#f8fafc', stroke: '#e5e7eb' }); pdf.rect(L + bw + 12, y, bw, 58, { fill: '#f8fafc', stroke: '#e5e7eb' });
  pdf.text(L + 8, y + 12, 'TO (VENDOR)', { size: 7, color: '#6b7280', bold: 1 }); pdf.text(L + 8, y + 24, po.vendor, { size: 9.5, bold: 1 });
  [v.gst ? 'GSTIN ' + v.gst : '', [v.contact, v.phone].filter(Boolean).join(' · '), [v.city, v.email].filter(Boolean).join(' · ')].filter(Boolean).slice(0, 3).forEach((t, i) => pdf.text(L + 8, y + 35 + i * 10, t, { size: 7.5, color: '#374151' }));
  const X2 = L + bw + 20; pdf.text(X2, y + 12, 'DELIVER TO (SITE)', { size: 7, color: '#6b7280', bold: 1 });
  pdf.wrap(p.name || '', 9, bw - 16, 1).slice(0, 2).forEach((t, i) => pdf.text(X2, y + 24 + i * 11, t, { size: 9, bold: 1 })); pdf.text(X2, y + 47, [p.loc, p.se ? 'Site Engineer ' + p.se : ''].filter(Boolean).join(' · '), { size: 7.5, color: '#374151' });
  y += 74;
  const C = [{ t: 'Sr', w: 26 }, { t: 'Description', w: 233 }, { t: 'Unit', w: 40 }, { t: 'Qty', w: 60, r: 1 }, { t: 'Rate (Rs.)', w: 70, r: 1 }, { t: 'Amount (Rs.)', w: Wd - 429, r: 1 }];
  pdf.rect(L, y, Wd, 18, { fill: A }); let x = L; C.forEach(cc => { pdf.text(cc.r ? x + cc.w - 5 : x + 5, y + 12, cc.t, { size: 8, bold: 1, color: '#ffffff', align: cc.r ? 'right' : 'left' }); x += cc.w; }); y += 18;
  ROWS.forEach((ro, ri) => { const rc = poCalc(ro);
    const desc = [ro.item, ro.spec, ro.q ? `Basic Rs. ${pRs2(ro.q.rate)}${ro.q.disc ? ' less ' + ro.q.disc + '%' : ''}${ro.q.frt ? ' + freight & loading Rs. ' + pRs2(ro.q.frt) : ''} per ${ro.unit}, delivered at site` : '', po.rows ? `${ro.id}${ro.gst != null ? ' · GST ' + ro.gst + '%' : ''} · deliver by ${fd(ro.due)}` : ''].filter(Boolean).join('\n');
    const lines = pdf.wrap(desc, 8, C[1].w - 10); const h = 8 + lines.length * 10; need(h + 4); x = L;
    C.forEach((cc, i) => { if (i === 1) lines.forEach((t, j) => pdf.text(x + 5, y + 12 + j * 10, t, { size: 8, bold: j === 0 })); else pdf.text(cc.r ? x + cc.w - 5 : x + 5, y + 12, String([String(ri + 1), '', ro.unit, fq(ro.qty, ro.unit), pRs2(ro.rate), pRs2(rc.amt)][i]), { size: 8, align: cc.r ? 'right' : 'left' }); x += cc.w; });
    pdf.line(L, y + h, R, y + h, '#e5e7eb'); y += h + 4; });
  (po.extra || []).forEach((xr, xi) => { need(22); x = L; C.forEach((cc, i) => { pdf.text(cc.r ? x + cc.w - 5 : x + 5, y + 12, String([String(ROWS.length + xi + 1), xr.t, 'LS', '1', pRs2(xr.amt), pRs2(xr.amt)][i]), { size: 8, align: cc.r ? 'right' : 'left', bold: i === 1 }); x += cc.w; }); pdf.line(L, y + 18, R, y + 18, '#e5e7eb'); y += 22; });
  const trow = (label, val) => { need(18); pdf.text(R - C[5].w - 8, y + 12, label, { size: 8.5, align: 'right' }); pdf.text(R - 5, y + 12, val, { size: 8.5, align: 'right' }); y += 16; };
  trow('Value before GST', pRs2(c.amt)); if (po.rows) { if (c.gst) trow('GST (rate per item as above)', pRs2(c.gst)); } else if (po.gst != null) trow(`GST @ ${po.gst}%`, pRs2(c.gst));
  need(22); pdf.rect(R - 220, y, 220, 20, { fill: A }); pdf.text(R - 120, y + 13.5, 'PO total', { size: 9.5, bold: 1, color: '#ffffff', align: 'right' }); pdf.text(R - 5, y + 13.5, 'Rs. ' + pRs2(c.tot), { size: 10, bold: 1, color: '#ffffff', align: 'right' }); y += 30;
  pdf.wrap(`Amount in words: Rupees ${inWords(c.tot)} only${po.gst != null || (po.rows && c.gst) ? ' (including GST)' : ' (GST extra as applicable)'}.`, 8.5, Wd, 1).forEach(t => { need(12); pdf.text(L, y, t, { size: 8.5, bold: 1 }); y += 11; }); y += 8;
  need(30); pdf.text(L, y, 'TERMS & CONDITIONS', { size: 8, bold: 1, color: A }); y += 13;
  String(s.poTerms || PO_TERMS_DEF).split('\n').filter(t => t.trim()).forEach((tm, i) => { const ls = pdf.wrap(tm, 8, Wd - 16); need(ls.length * 10 + 3); pdf.text(L, y, (i + 1) + '.', { size: 8, color: '#6b7280' }); ls.forEach((t, j) => pdf.text(L + 14, y + j * 10, t, { size: 8, color: '#374151' })); y += ls.length * 10 + 3; });
  need(80); y += 22; pdf.text(L, y, 'Accepted by the vendor (sign & stamp)', { size: 8, color: '#6b7280' }); pdf.line(L, y + 38, L + 170, y + 38, '#9ca3af');
  pdf.text(R, y, 'For ' + (s.company || ''), { size: 8.5, bold: 1, align: 'right' }); pdf.line(R - 160, y + 38, R, y + 38, '#9ca3af'); pdf.text(R, y + 50, 'Authorised signatory', { size: 8.5, bold: 1, align: 'right' }); pdf.text(R, y + 61, String(po.by || '').slice(0, 60), { size: 8, color: '#6b7280', align: 'right' });
  foot(); return pdf.output();
}

/* ---------- indent history: indent → approval → RFQ → comparative → PO → GRN ---------- */
function indTrack(id) {
  const i = S.indents.find(x => x.id === id); if (!i) return; const g = indStage(i), k = g.k; const L = [];
  const st = (state, t, s) => L.push(`<li class="${state}"><i aria-hidden="true">${state === 'done' ? '✓' : ''}</i><div><b>${t}</b>${s ? `<div class="sm muted">${s}</div>` : ''}</div></li>`);
  st('done', `Indent raised — ${fq(i.qty, i.unit)} ${e(i.unit)} ${e(i.item)}`, `${fd(i.date)}${k.ap && k.ap.from ? ' · ' + e(k.ap.from) : ''} · need at site ${fds(i.need)}`);
  const apd = /Approved|RFQ sent|PO raised/.test(i.status) || k.pos.length;
  st(apd ? 'done' : /Returned/.test(i.status) ? 'bad' : 'now', apd ? 'Approved' : /Returned/.test(i.status) ? 'Returned' : 'Waiting for approval', k.ap ? (k.ap.status === 'Pending' ? 'with ' + e(approvalRole(k.ap)) : `${e(k.ap.by || '')}${k.ap.decAt ? ' · ' + fdt(k.ap.decAt) : ''}`) : '');
  const direct = k.pos.some(p => p.direct);
  if (direct) st('done', 'Single quote — no comparative needed', `order value up to ${inr(purCfg().lim)} (Settings → Purchase rules)`);
  else {
    const n = k.r ? Object.keys(k.r.quotes).length : 0;
    st(k.r ? (n >= 3 || k.r.cs ? 'done' : 'now') : apd && !k.pos.length ? 'now' : '', k.r ? `RFQ ${e(k.r.id)} — ${n} of 3 quotes` : 'RFQ to at least 3 vendors', k.r ? `${fd(k.r.date)} · ${k.r.vendors.map(e).join(', ')} · due ${fds(k.r.due)}` : apd && !k.pos.length ? 'PM – Commercial, within 1 working day of approval' : '');
    st(k.c ? (k.cap && k.cap.status === 'Approved' ? 'done' : k.cap && k.cap.status === 'Returned' ? 'bad' : 'now') : '', k.c ? `Comparative ${e(k.c.id)} — ${e(k.c.rec)}` : 'Comparative and approval', k.c ? (k.cap ? (k.cap.status === 'Pending' ? 'with ' + e(approvalRole(k.cap)) : `${e(k.cap.status)} by ${e(k.cap.by || '')}${k.cap.decAt ? ' · ' + fdt(k.cap.decAt) : ''}`) : e(k.c.appr)) : `approved by ${e(purCfg().csAppr)}${purCfg().csAppr !== 'MD' ? ' (MD above ' + inr(purCfg().md) + ')' : ''}`);
  }
  st(k.pos.length ? 'done' : '', k.pos.length ? `PO ${k.pos.map(p => e(p.id)).join(', ')} — ${e(k.pos[0].vendor)}` : 'Purchase order to the vendor', k.pos.map(p => `${fd(p.date)} · ${pRs(p.rate)}/${e(p.unit)} · ${p.sent ? 'sent ' + fds(p.sent) : p.sent === '' ? 'not sent yet' : ''}`).join(' · '));
  const gr = S.grns.filter(gg => k.pos.some(p => p.id === gg.po));
  st(g.st === 'Received' ? 'done' : gr.length ? 'now' : '', g.st === 'Received' ? 'Received at site' : gr.length ? 'Partly received' : 'Material received at site (GRN)', gr.map(gg => `${e(gg.id)} ${fds(gg.date)} ${fq(gg.qr, gg.unit)} ${e(gg.unit)}`).join(' · '));
  drawer('Indent ' + e(i.id), `<div class="row" style="gap:6px">${pill(g.st, g.tone)}</div><ol class="ptrk">${L.join('')}</ol><div class="row" style="gap:6px;flex-wrap:wrap">${indNext(i, g)}${k.pos.map(p => pBtn('View PO ' + e(p.id), 'purPoView', { id: p.id })).join('')}</div>`);
}

/* ---------- page wiring ---------- */
const _vProc7 = V.procurement;
V.procurement = (...a) => {
  vendInit(); let s = _vProc7(...a); if (typeof s !== 'string') return s; const tab = S.procTab || 'flow', pid = S.pf; if (!P(pid)) return s;
  const ci = s.indexOf('<div class="chain">'); if (ci >= 0) { const pi = s.indexOf('data-v="po"', ci), bi = pi > 0 ? s.lastIndexOf('<button', pi) : -1; if (bi > ci) s = s.slice(0, bi) + `<button class="lnk ${tab === 'rfq' ? 'on' : ''}" data-act="procTab" data-v="rfq"><span class="code">RFQ</span><b>Quotes</b><span>${S.rfqs.filter(r => r.pid === pid).length}</span></button>` + s.slice(bi); s = s.replace('<div class="chain">', '<div class="chain c8">'); }
  const rb = s.match(/<button class="[^"]*" data-act="procTab" data-v="rfq">RFQs<\/button>/), ib = s.match(/<button class="[^"]*" data-act="procTab" data-v="indents">Indents<\/button>/);
  if (rb && ib) { s = s.replace(rb[0], ''); s = s.replace(ib[0], ib[0] + rb[0]); }
  const ti = s.indexOf('<div class="tabs">'), tj = ti >= 0 ? s.indexOf('</div>', ti) + 6 : -1;
  if (tj > 0 && (tab === 'indents' || tab === 'rfq' || tab === 'po')) s = s.slice(0, tj) + (tab === 'indents' ? indTab(pid) : tab === 'rfq' ? rfqTab2(pid) : poTab(pid));
  return s;
};
/* 6 Dec: the owner asked to remove the "Purchase — waiting for you" list from the dashboard and the Procurement page; purWait() is kept unused */
(() => { const vs = V.settings; V.settings = (...a) => { const s = vs(...a); return typeof s === 'string' ? s + purSetCard() : s; }; })();
function purSetCard() {
  const c = purCfg(), md = S.role === 'MD', dis = md ? '' : ' disabled', st = settingsOf();
  return card('Purchase rules', `<p class="sm" style="margin:0 0 10px">Used in Procurement & stores for RFQs, comparatives and purchase orders.${md ? '' : ' Only the MD can change these.'}</p><div class="form">
    <div class="f"><label for="pur-lim">Single-quote limit (₹, before GST)</label><input id="pur-lim" type="number" min="0" step="any" value="${c.lim}" data-pur="compStmt"${dis}><span class="hint">Orders up to this value need one quote; above it, 3 quotes and a comparative (D-20). Same figure as in the Delegation of Authority.</span></div>
    <div class="f"><label for="pur-one">PO on a single quote</label><select id="pur-one" data-pur="oneQuote"${dis}><option value="1" ${c.one ? 'selected' : ''}>Allowed up to the limit</option><option value="0" ${c.one ? '' : 'selected'}>Not allowed — always 3 quotes</option></select></div>
    <div class="f"><label for="pur-cs">Comparative approved by</label><select id="pur-cs" data-pur="csAppr"${dis}>${['MD', 'Project Planning Head', 'PM – Commercial'].map(r => `<option ${c.csAppr === r ? 'selected' : ''}>${r}</option>`).join('')}</select><span class="hint">For orders up to ${inr(c.md)}; above that the MD always approves (limit in the Delegation of Authority).</span></div>
    <div class="f w"><label for="pur-terms">Terms printed on every purchase order (${e(ACCT[S.ent] ? ACCT[S.ent].n : '')})</label><textarea id="pur-terms" rows="6" data-set="poTerms"${dis}>${e(st.poTerms || PO_TERMS_DEF)}</textarea><span class="hint">One term per line.</span></div></div>`);
}
document.addEventListener('change', ev => { const t = ev.target; if (!t || !t.dataset || !t.dataset.pur) return; if (S.role !== 'MD') { toast('Only the MD can change purchase rules'); return; } const k = t.dataset.pur; S.doa[k] = k === 'compStmt' ? Math.max(0, +t.value || 0) : t.value; log(`Purchase rule changed: ${k} = ${S.doa[k]}`, null, 'Settings'); save(); toast('Purchase rule saved'); });
ALERT_HOOKS.push(add => S.indents.forEach(i => { const g = indStage(i); if (g.nx === 'rfq' && g.late) add('medium', i.pid, `${i.id} ${i.item} ${fq(i.qty, i.unit)} ${i.unit}: approved ${fds(g.at)}, no RFQ yet`, 'RFQ SOP: RFQ to at least 3 vendors within 1 working day of the indent approval', 'PM – Commercial', 'D-19'); }));
apActs = (orig => (a, w) => { const h = orig(a, w); return a.kind === 'cs' && S.cs.some(c => c.id === a.ref) ? h.replace('margin-top:6px">', `margin-top:6px"><button type="button" class="btn sm" data-act="purCsView" data-id="${e(a.ref)}">View comparative</button>`) : h; })(apActs);
Object.assign(ACT15, {
  purRfq: d => purRfqForm({ ind: d && d.ind, pid: d && d.pid }), purQuote: d => purQuoteForm(d.id), purCs: d => purCsForm(d.id), purPo: d => purPoFromCs(d.id), purDirect: d => purDirectForm(d.ind),
  purPoView: d => purPoView(d.id), purCsView: d => purCsView(d.id), purTrack: d => indTrack(d.id),
  purPoPdf: async d => { const po = S.pos.find(x => x.id === d.id); if (!po) return; let b; try { b = poPdfBytes(po); } catch (x) { toast('Could not build the PDF (' + x.message + ')'); return; } await saveFile(po.id.replace(/\//g, '-') + '.pdf', new Blob([b], { type: 'application/pdf' })); },
  purPoSent: d => { if (!canBuy()) return purNo(); const po = S.pos.find(x => x.id === d.id); if (!po || po.sent) return; po.sent = TODAY; po.sentBy = whoNow(); log(`${po.id} sent to ${po.vendor}`, po.pid, 'Procurement'); closeOv(); toast(`${po.id} marked as sent to ${po.vendor}`); rerender(); purPoView(po.id); },
  /* the RFQ buttons of the earlier screen open the new forms */
  rfqNew: () => purRfqForm({}), rfqQuote: d => purQuoteForm(d.id), rfqCs: d => purCsForm(d.id), rfqPo: d => purPoFromCs(d.id),
});
