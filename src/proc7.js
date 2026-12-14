/* ================= Purchase list: several items to several vendors, best-value comparison (owner, 14 Dec 2026) =================
   Owner's question: 50 items, RFQ to 4 vendors, each quotes different prices, credit periods and delivery — which vendor is best?
   Owner's answers: show both the lowest price (L1) and the best value; value credit at an interest rate (default 12 % a year);
   a list may be split between any number of vendors; a vendor who cannot deliver by the need date is ranked lower, not ruled out.

   S.rfqLists (shared): { id 'RFQL/<code>/NN', pid, date, due, vendors: [names], lines: [{ ind, item, spec, qty, unit, need }],
     quotes: { vendor: { l: { <line no>: { rate, disc, frt, gst, days } }, credit (days), lump (₹ freight for the whole consignment, incl. GST), valid, note, at, by } },
     status: Sent | Quotes in | Comparative raised | CS approved | PO raised | Cancelled,
     cmp: { date, by, award: { <line no>: vendor }, opt, reason, l1Tot, priceTot, valTot }, pos: { vendor: base PO no. } }
   Per line and vendor (all with GST, for the line quantity):
     price  = delivered rate with GST × qty                                   (what is paid)
     credit = price × rate % × credit days ÷ 365                              (what paying later is worth — Settings: credRate)
     late   = price × lateRate % × days later than the need date              (ranking only — Settings: lateRate, per day)
     record = price × ratingW % × (5 − vendor rating)                         (ranking only — Settings: ratingW, per star below 5)
     best-value cost = price − credit + late + record; a vendor's lump-sum freight is added once when it gets any item.
   L1 = the lowest price item by item (D-20 as before). The approval shows both; a reason is needed when the award is not L1.
   One RFQ line per approved indent; POs: one PO number per vendor (PO/26/0871), one PO record per item (PO/26/0871/1 …) so GRN,
   stores and the indent chain work as before; "PO for all items" prints the vendor's whole PO. Loaded after fp.js. */

const PL_DEF = { credRate: 12, lateRate: 0.5, ratingW: 1 };
const plCfg = () => ({ credRate: S.doa.credRate != null && S.doa.credRate !== '' ? +S.doa.credRate : PL_DEF.credRate, lateRate: S.doa.lateRate != null && S.doa.lateRate !== '' ? +S.doa.lateRate : PL_DEF.lateRate, ratingW: S.doa.ratingW != null && S.doa.ratingW !== '' ? +S.doa.ratingW : PL_DEF.ratingW });
const plL = () => (S.rfqLists = S.rfqLists || []);
const plOf = id => plL().find(x => x.id === id);
const plInds = pid => S.indents.filter(i => i.pid === pid && /Approved/.test(i.status) && !i.po && !(S.rfqs || []).some(r => r.ind === i.id && r.status !== 'Cancelled') && !plL().some(r => r.status !== 'Cancelled' && r.lines.some(l => l.ind === i.id)));
const plVend = name => (S.vendors || []).find(v => v.name === name);

/* ---------- the figures ---------- */
function plCell(r, v, i) {
  const q = r.quotes[v], l = q && q.l && q.l[i], ln = r.lines[i]; if (!l || !(l.rate > 0)) return null; const c = plCfg();
  const price = qGross(l) * ln.qty, cr = price * c.credRate / 100 * (+q.credit || 0) / 365;
  const arrive = addDays(TODAY, +l.days || 0), lateD = ln.need && arrive > ln.need ? diff(ln.need, arrive) : 0;
  const vd = plVend(v), rt = vd && vd.rating ? vRate(vd) : null; const late = price * c.lateRate / 100 * lateD, rec = rt != null ? price * c.ratingW / 100 * Math.max(0, 5 - rt) : 0;
  return { price, cr, late, rec, val: price - cr + late + rec, lateD, arrive, rt };
}
function plCalc(r) {
  const V_ = r.vendors.filter(v => r.quotes[v]); const N = r.lines.length; const M = {}; V_.forEach(v => { M[v] = r.lines.map((l, i) => plCell(r, v, i)); });
  const lump = v => +(r.quotes[v] || {}).lump || 0;
  const tot = (award, k) => { let t = 0; const used = new Set(); award.forEach((v, i) => { if (v && M[v][i]) { t += M[v][i][k]; used.add(v); } }); used.forEach(v => { t += lump(v); }); return t; };
  const argmin = (i, k, not) => V_.filter(v => v !== not && M[v][i]).sort((a, b) => M[a][i][k] - M[b][i][k])[0] || null;
  const l1 = r.lines.map((l, i) => argmin(i, 'price'));
  /* best split: cheapest best-value per item, then drop a vendor when its lump-sum freight costs more than moving its items */
  let best = r.lines.map((l, i) => argmin(i, 'val'));
  for (let pass = 0; pass < 10; pass++) { let better = false; [...new Set(best.filter(Boolean))].forEach(u => { const alt = best.map((v, i) => v === u ? argmin(i, 'val', u) || u : v); if (alt.every((v, i) => v || !best[i]) && tot(alt, 'val') < tot(best, 'val') - 0.5) { best = alt; better = true; } }); if (!better) break; }
  const one = V_.map(v => ({ v, n: M[v].filter(Boolean).length, price: tot(r.lines.map(() => v), 'price'), val: tot(r.lines.map(() => v), 'val') })).sort((a, b) => (b.n === N) - (a.n === N) || a.val - b.val);
  const allIn = one.filter(o => o.n === N);
  const opts = [];
  if (allIn.length) opts.push({ k: 'one', t: `All to one vendor — ${allIn[0].v}`, award: r.lines.map(() => allIn[0].v), price: allIn[0].price, val: allIn[0].val, n: 1 });
  opts.push({ k: 'best', t: 'Best value, item by item', award: best, price: tot(best, 'price'), val: tot(best, 'val'), n: new Set(best.filter(Boolean)).size });
  opts.push({ k: 'l1', t: 'Lowest price (L1), item by item', award: l1, price: tot(l1, 'price'), val: tot(l1, 'val'), n: new Set(l1.filter(Boolean)).size });
  /* best value may itself be 'all to one vendor' — show it once */
  const same = (a, b) => a.award.every((v, i) => v === b.award[i]); const o1 = opts.find(o => o.k === 'one'), ob = opts.find(o => o.k === 'best');
  if (o1 && same(o1, ob)) { opts.splice(opts.indexOf(o1), 1); ob.t = `Best value — all to ${o1.award[0]}`; }
  const ol = opts.find(o => o.k === 'l1'); if (same(ol, ob)) { opts.splice(opts.indexOf(ol), 1); ob.t += ' (also the lowest price)'; ob.k1 = 1; }
  const rec = opts.slice().sort((a, b) => a.val - b.val)[0];
  const nq = r.lines.map((l, i) => V_.filter(v => M[v][i]).length);
  return { V: V_, M, lump, tot, l1, best, one, allIn, opts, rec, nq };
}
const plRs = n => inr(Math.round(n));
function plWhy(r, C, award) {
  const out = []; const dif = award.map((v, i) => v && C.l1[i] && v !== C.l1[i] ? i : -1).filter(i => i >= 0);
  if (!dif.length) return 'L1 on every item (lowest delivered price with GST).';
  const byV = {}; dif.forEach(i => { (byV[award[i]] = byV[award[i]] || []).push(i); });
  Object.entries(byV).forEach(([v, L]) => { const a = L.reduce((s, i) => s + C.M[v][i].price - C.M[C.l1[i]][i].price, 0), q = r.quotes[v], cr = L.reduce((s, i) => s + C.M[v][i].cr, 0);
    const lt = L.filter(i => C.M[C.l1[i]][i].lateD > C.M[v][i].lateD).length;
    out.push(`${v} on ${L.length} item${L.length > 1 ? 's' : ''}: ${plRs(a)} dearer than L1 but ${q.credit ? q.credit + ' days credit (worth ' + plRs(cr) + ')' : 'no credit'}${lt ? `; delivers ${lt} of them by the need date where L1 is late` : ''}`); });
  return 'Best value over lowest price — ' + out.join('; ') + '.';
}

/* ---------- RFQ for several items ---------- */
function plNew(pid) {
  if (!canBuy()) return purNo(); vendInit(); const p = P(pid || S.pf); if (!p) { toast('Choose a project first'); return; }
  const inds = plInds(p.id); if (inds.length < 2) { toast(inds.length ? 'Only one approved indent is waiting — use "Send RFQ" on it' : 'No approved indent is waiting for an RFQ on this project'); return; }
  const tr = [...new Set(inds.flatMap(i => itemTrades(i.item)))];
  const pool = S.vendors.filter(v => v.type === 'Supplier' && v.status !== 'Blacklisted' && v.status !== 'Inactive').sort((a, b) => (b.trades.some(t => tr.includes(t)) - a.trades.some(t => tr.includes(t))) || (a.status === 'Empanelled' ? -1 : 1) || vRate(b) - vRate(a));
  modal(`RFQ for several items · ${e(p.short)}`, rule(`One request with all the items goes to every vendor you tick; each vendor may quote all or some of the items. The comparison then shows the lowest price (L1) and the <b>best value</b> — taking credit period, delivery against the need date and the vendor's record into account (Settings → Purchase rules).`) +
    `<div class="form"><div class="f w"><label>Items — approved indents waiting for an RFQ (${inds.length})</label><div class="pllist">${inds.map(i => `<label class="sm vpk"><input type="checkbox" name="ind" value="${e(i.id)}" checked> <b>${e(i.item)}</b> <span class="muted">· ${fq(i.qty, i.unit)} ${e(i.unit)} · need ${fds(i.need)} · ${e(i.id)}</span></label>`).join('')}</div></div>
    <div class="f w"><label>Send to (at least 3 vendors)</label><div class="pllist">${pool.map((v, k) => `<label class="sm vpk"><input type="checkbox" name="v" value="${e(v.name)}" ${k < 4 && v.trades.some(t => tr.includes(t)) ? 'checked' : ''}> <b>${e(v.name)}</b> <span class="muted">· ${v.trades.map(e).join(', ')} · ${vRate(v).toFixed(1)}★${v.status !== 'Empanelled' ? ' · ' + e(v.status) : ''}</span></label>`).join('')}</div></div></div>` +
    fields([{ k: 'due', l: 'Quotes due by', type: 'date', v: addWorkDays(TODAY, 2) }]),
  (f, form) => {
    const ids = [...form.querySelectorAll('input[name=ind]:checked')].map(x => x.value), vs = [...form.querySelectorAll('input[name=v]:checked')].map(x => x.value);
    if (ids.length < 2) { toast('Tick at least 2 items (for one item use "Send RFQ" on the indent)'); return false; }
    if (vs.length < 3) { toast('Select at least 3 vendors (D-20)'); return false; } if (!f.due || f.due < TODAY) { toast('The quote due date cannot be in the past'); return false; }
    const pre = 'RFQL/' + p.code.replace('-', '') + '/'; const id = pre + String(nextNo(plL().map(r => r.id), pre)).padStart(2, '0');
    const lines = ids.map(x => S.indents.find(i => i.id === x)).map(i => ({ ind: i.id, item: i.item, spec: i.spec || '', qty: i.qty, unit: i.unit, need: i.need }));
    plL().unshift({ id, pid: p.id, date: TODAY, due: f.due, vendors: vs, lines, quotes: {}, status: 'Sent', by: whoNow() });
    lines.forEach(l => { const i = S.indents.find(x => x.id === l.ind); if (i) i.status = 'RFQ sent'; });
    S.pf = p.id; S.procTab = 'rfq'; log(`${id} sent to ${vs.join(', ')} for ${lines.length} items`, p.id, 'Procurement'); toast(`${id} — ${lines.length} items sent to ${vs.length} vendors · quotes due ${fds(f.due)}`);
  }, 'Send RFQ');
}

/* ---------- a vendor's quote for the list ---------- */
function plQuote(id, v0) {
  if (!canBuy()) return purNo(); const r = plOf(id); if (!r) return; if (!/Sent|Quotes in/.test(r.status)) { toast(`${r.id} is past the quotes stage (${r.status})`); return; }
  const v = v0 || r.vendors.find(n => !r.quotes[n]) || r.vendors[0]; const q = r.quotes[v] || { l: {}, credit: 30, lump: 0, valid: addDays(TODAY, 15) };
  const row = (l, i) => { const x = q.l[i] || {}; return `<tr><td><b>${e(l.item)}</b><div class="sm muted">${fq(l.qty, l.unit)} ${e(l.unit)} · need ${fds(l.need)}</div></td>
    <td><input type="number" min="0" step="any" name="rate_${i}" value="${x.rate || ''}" aria-label="Basic rate ${e(l.item)}" style="width:96px"></td><td><input type="number" min="0" max="99" step="any" name="disc_${i}" value="${x.disc || ''}" aria-label="Discount %" style="width:64px"></td>
    <td><input type="number" min="0" step="any" name="frt_${i}" value="${x.frt || ''}" aria-label="Freight per unit" style="width:72px"></td><td><select name="gst_${i}" aria-label="GST %">${[0, 5, 12, 18, 28].map(g => `<option ${(x.gst != null ? +x.gst : 18) === g ? 'selected' : ''}>${g}</option>`).join('')}</select></td>
    <td><input type="number" min="0" step="1" name="days_${i}" value="${x.days != null ? x.days : ''}" aria-label="Delivery days" style="width:60px"></td></tr>`; };
  modal(`Quote · ${e(r.id)}`, fields([{ k: 'v', l: 'Vendor', type: 'select', o: r.vendors.map(n => [n, n + (r.quotes[n] ? ' (quote in — change it)' : '')]), v, w: 1 }]) +
    `<p class="sm muted" style="margin:4px 0 8px">Leave the rate empty for an item the vendor does not quote. Rates per unit, before GST; freight per unit only if not included. <button type="button" class="btn sm" data-act="plPaste">Paste rates from a sheet</button></p>
    <div class="tbl plq plwrap"><table style="width:100%"><thead><tr><th>Item</th><th data-ml="Basic ₹">Basic rate ₹</th><th>Disc. %</th><th data-ml="Freight ₹">Freight ₹/unit</th><th>GST %</th><th data-ml="Delivery">Delivery (days)</th></tr></thead><tbody>${r.lines.map(row).join('')}</tbody></table></div>` +
    fields([{ k: 'credit', l: 'Credit period (days)', type: 'number', v: q.credit != null ? q.credit : 30, h: 'Days after delivery the vendor allows before payment; 0 = advance / cash' },
      { k: 'lump', l: 'Freight for the whole consignment (₹, incl. GST)', type: 'number', v: q.lump || 0, h: '0 if freight is in the rates above' },
      { k: 'valid', l: 'Quote valid till', type: 'date', v: q.valid || addDays(TODAY, 15) }, { k: 'note', l: 'Other terms (optional)', v: q.note || '', w: 1 }]),
  (f, form) => {
    const l = {}; let n = 0, bad = '';
    r.lines.forEach((ln, i) => { const rate = +f['rate_' + i] || 0; if (!rate) return; const x = { rate, disc: +f['disc_' + i] || 0, frt: +f['frt_' + i] || 0, gst: +f['gst_' + i] || 0, days: +f['days_' + i] || 0 };
      const b = qBad(x); if (b && !bad) bad = `${ln.item}: ${b}`; l[i] = x; n++; });
    if (bad) { toast(bad); return false; } if (!n) { toast('Enter the rate for at least one item'); return false; }
    if (!(+f.credit >= 0)) { toast('Credit period cannot be negative'); return false; } if (f.valid && f.valid < TODAY) { toast('This quote has already expired — enter a valid date'); return false; }
    r.quotes[f.v] = { l, credit: +f.credit || 0, lump: Math.max(0, +f.lump || 0), valid: f.valid, note: f.note, at: tsNow(), by: whoNow() }; r.status = 'Quotes in';
    log(`${r.id}: quote from ${f.v} for ${n} of ${r.lines.length} items, ${+f.credit || 0} days credit`, r.pid, 'Procurement');
    const k = Object.keys(r.quotes).length; toast(`Quote from ${f.v} saved — ${n} of ${r.lines.length} items · ${k} of ${r.vendors.length} vendors in${k >= 3 ? ' — you can compare now' : ''}`);
  }, 'Save quote');
  const fm = document.getElementById('mform'); fm.v.addEventListener('change', () => { closeOv(); plQuote(id, fm.v.value); });
}
/* rows copied from Excel: rate, discount %, freight, GST %, delivery days — one row per item, in the list's order */
ACT15.plPaste = () => { const fm = document.getElementById('mform'); if (!fm) return; const t = prompt('Paste the rows from the vendor\'s sheet — columns: basic rate, discount %, freight per unit, GST %, delivery days (one row per item, same order as the list). Empty rate = not quoted.'); if (!t) return;
  const rows = t.replace(/\r/g, '').split('\n').filter(x => x.trim() !== '' || true); let n = 0;
  rows.forEach((row, i) => { if (!fm['rate_' + i]) return; const c = row.split(/\t|;|,(?=\s*\d)/).map(x => x.replace(/[₹,\s%]/g, '')); if (c[0] !== undefined) { fm['rate_' + i].value = c[0] || ''; if (c[0]) n++; } if (c[1]) fm['disc_' + i].value = c[1]; if (c[2]) fm['frt_' + i].value = c[2]; if (c[3] && [...fm['gst_' + i].options].some(o => o.value === String(+c[3]))) fm['gst_' + i].value = String(+c[3]); if (c[4]) fm['days_' + i].value = c[4]; });
  toast(`${n} rate${n === 1 ? '' : 's'} filled — check them, then Save quote`); };

/* ---------- comparison and award ---------- */
function plSummary(r, C) {
  const c = plCfg();
  return '<div class="plwrap">' + table([{ t: 'Vendor', f: o => `<b>${e(o.v)}</b>${o.rt != null ? `<div class="sm muted">${o.rt.toFixed(1)}★ record</div>` : ''}` },
    { t: 'Items quoted', num: 1, ml: 'Items', f: o => `${o.n} of ${r.lines.length}` },
    { t: 'Price (all items quoted)', num: 1, ml: 'Price', f: o => plRs(o.p) },
    { t: 'Credit', num: 1, f: o => `${o.cd} days<div class="sm muted">worth ${plRs(o.cr)}</div>` },
    { t: 'Freight lump-sum', num: 1, ml: 'Freight', f: o => o.lump ? plRs(o.lump) : '—' },
    { t: 'Late items', num: 1, ml: 'Late', f: o => o.late ? `<b style="color:var(--bad)">${o.late}</b>` : '0' },
    { t: 'Valid till', f: o => o.valid ? `<span style="${o.valid < TODAY ? 'color:var(--bad)' : ''}">${fds(o.valid)}${o.valid < TODAY ? ' — expired' : ''}</span>` : '—' }],
    C.V.map(v => { const L = C.M[v].filter(Boolean), q = r.quotes[v], vd = plVend(v); return { v, n: L.length, p: L.reduce((s, x) => s + x.price, 0), cr: L.reduce((s, x) => s + x.cr, 0), cd: +q.credit || 0, lump: +q.lump || 0, late: L.filter(x => x.lateD > 0).length, valid: q.valid, rt: vd && vd.rating ? vRate(vd) : null }; })) +
    `<p class="sm muted" style="margin:6px 0 0">Credit is valued at ${c.credRate}% a year. For ranking only: ${c.lateRate}% of the item value for each day later than the need date, and ${c.ratingW}% for each star below 5 in the vendor's record (Settings → Purchase rules).</p></div>`;
}
function plCmp(id) {
  const r = plOf(id); if (!r) return; const C = plCalc(r); const p = P(r.pid);
  if (C.V.length < 3) { toast('Quotes from at least 3 vendors are needed to compare (D-20)'); return; }
  const can = canBuy() && /Quotes in/.test(r.status); const lim = purCfg().lim;
  const optHtml = `<div class="kpis plopts plwrap">${C.opts.map(o => kpi(o.t, plRs(o.price), `best-value cost ${plRs(o.val)} · ${o.n} vendor${o.n === 1 ? '' : 's'}${o === C.rec ? ' · <b>recommended</b>' : ''}`, o === C.rec ? 'good' : o.k === 'l1' ? 'info' : '')).join('')}</div>` +
    `<p class="sm" style="margin:6px 0 10px">Price = what you pay, with GST and freight. <b>Best-value cost</b> = price less what the credit period is worth, plus the ranking adjustments for late delivery and vendor record. ${(() => { const L1 = { price: C.tot(C.l1, 'price'), val: C.tot(C.l1, 'val') }; const sv = L1.val - C.rec.val; return sv < 1 ? 'The lowest price is also the best value.' : `Best value saves <b>${plRs(sv)}</b> against L1 on best-value cost${C.rec.price > L1.price ? ` while paying ${plRs(C.rec.price - L1.price)} more` : ''}.`; })()}</p>`;
  const cell = (v, i) => { const x = C.M[v][i]; if (!x) return '<span class="muted">—</span>'; const isL1 = C.l1[i] === v, isB = C.best[i] === v;
    return `<span class="plc${isB ? ' b' : ''}">${plRs(x.price)}${isL1 ? ' ' + pill('L1', 'good') : ''}${isB && !isL1 ? ' ' + pill('best value', 'warn') : ''}<span class="sm muted"> · ${r.quotes[v].l[i].days} d${x.lateD ? ` · <b style="color:var(--bad)">${x.lateD} d late</b>` : ''}</span></span>`; };
  const award0 = (r.cmp && r.cmp.award) ? r.lines.map((l, i) => r.cmp.award[i] || null) : C.rec.award;
  const lineTbl = `<div class="tbl plwrap"><table style="width:100%"><thead><tr><th>Item</th>${C.V.map(v => `<th>${e(v)}</th>`).join('')}${can ? '<th>Award to</th>' : (r.cmp ? '<th>Awarded</th>' : '')}</tr></thead><tbody>${r.lines.map((l, i) => `<tr><td><b>${e(l.item)}</b><div class="sm muted">${fq(l.qty, l.unit)} ${e(l.unit)} · need ${fds(l.need)}${C.nq[i] < 3 ? ` · <b style="color:var(--warn)">${C.nq[i]} quote${C.nq[i] === 1 ? '' : 's'}</b>` : ''}</div></td>${C.V.map(v => `<td>${cell(v, i)}</td>`).join('')}${can ? `<td><select name="aw_${i}" aria-label="Award ${e(l.item)}">${C.V.filter(v => C.M[v][i]).map(v => `<option ${award0[i] === v ? 'selected' : ''}>${e(v)}</option>`).join('')}</select></td>` : r.cmp ? `<td><b>${e(r.cmp.award[i] || '—')}</b></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
  const head_ = `<p class="sm"><b>${e(p ? p.short : '')}</b> · ${r.lines.length} items · ${C.V.length} of ${r.vendors.length} vendors quoted · ${e(r.id)}</p>`;
  if (!can) { drawer('Comparison ' + e(r.id), head_ + optHtml + card('Vendors', plSummary(r, C), '', true) + (r.cmp ? `<dl class="kv"><dt>Awarded</dt><dd>${plRs(r.cmp.priceTot)} with GST · ${e(r.cmp.opt || '')}<div class="sm muted">${e(r.cmp.reason || '')}</div></dd></dl>` : '') + lineTbl); return; }
  modal(`Compare & award · ${e(r.id)}`, head_ + optHtml +
    `<div class="row" style="gap:6px;flex-wrap:wrap;margin:0 0 10px">${C.opts.map(o => `<button type="button" class="btn sm" data-act="plUse" data-k="${o.k}">Use: ${e(o.t)}</button>`).join('')}</div>` +
    plSummary(r, C) + `<h4 style="margin:14px 0 6px">Item by item</h4>` + lineTbl +
    `<div class="rule" id="pltot" style="margin-top:10px"></div>` + fields([{ k: 'reason', l: 'Reason (needed when an item is not given to L1)', w: 1, v: '' }]),
  (f, form) => {
    const award = r.lines.map((l, i) => f['aw_' + i] || null); if (award.some(v => !v)) { toast('Every item needs a vendor'); return false; }
    const few = r.lines.filter((l, i) => C.nq[i] < 3 && C.M[award[i]][i].price > lim); if (few.length) { toast(`D-20: ${few.map(l => l.item).join(', ')} — above ${inr(lim)} with fewer than 3 quotes. Get more quotes or take them out of this list.`); return false; }
    const exp = [...new Set(award)].filter(v => r.quotes[v].valid && r.quotes[v].valid < TODAY); if (exp.length) { toast(`Quote of ${exp.join(', ')} has expired — get it revalidated first`); return false; }
    const notL1 = award.some((v, i) => v !== C.l1[i]); if (notL1 && String(f.reason || '').trim().length < 10) { toast('Give the reason for not choosing L1 on every item'); return false; }
    const priceTot = C.tot(award, 'price'), valTot = C.tot(award, 'val'), l1Tot = C.tot(C.l1, 'price');
    const basic = award.reduce((s, v, i) => s + qNet(r.quotes[v].l[i]) * r.lines[i].qty, 0) + [...new Set(award)].reduce((s, v) => s + C.lump(v), 0);
    const opt = (C.opts.find(o => o.award.every((v, i) => v === award[i])) || { t: award.every((v, i) => v === C.l1[i]) ? 'Lowest price (L1), item by item' : 'Chosen item by item' }).t; const role = csApprover(basic);
    r.cmp = { date: TODAY, by: whoNow(), award: Object.assign({}, award), opt, reason: f.reason || '', l1Tot, priceTot, valTot }; r.status = 'Comparative raised';
    const vs = [...new Set(award)];
    newApproval({ kind: 'csl', ref: r.id, pid: r.pid, t: `${r.id} · ${r.lines.length} items to ${vs.join(', ')} · ${plRs(priceTot)} with GST (L1 ${plRs(l1Tot)}; best-value cost ${plRs(valTot)})`, amt: Math.round(basic), role,
      rule: `D-20: comparison of ${C.V.length} quotes for ${r.lines.length} items. Option: ${opt}.${notL1 ? ' Not L1 on every item: ' + f.reason : ''} Credit valued at ${plCfg().credRate}% a year; ${basic > purCfg().md ? 'above ' + inr(purCfg().md) + ' → MD' : 'approver per Settings → Purchase rules'}` });
    log(`${r.id}: comparison sent for approval — ${opt}, ${plRs(priceTot)} with GST`, r.pid, 'Procurement'); toast(`${r.id} sent to ${role} for approval`);
  }, 'Send for approval');
  const fm = document.getElementById('mform');
  const upd = () => { const aw = r.lines.map((l, i) => fm['aw_' + i] ? fm['aw_' + i].value : null); const pt = C.tot(aw, 'price'), vt = C.tot(aw, 'val'), l1o = { price: C.tot(C.l1, 'price'), val: C.tot(C.l1, 'val') };
    document.getElementById('pltot').innerHTML = `Your award: <b>${plRs(pt)}</b> with GST to ${[...new Set(aw)].length} vendor(s) · best-value cost ${plRs(vt)} · L1 would be ${plRs(l1o.price)} (best-value cost ${plRs(l1o.val)}).`;
    const notL1 = aw.some((v, i) => v !== C.l1[i]); if (!fm.reason.dataset.typed) fm.reason.value = notL1 ? plWhy(r, C, aw) : ''; };
  fm.reason.addEventListener('input', () => { fm.reason.dataset.typed = '1'; }); fm.addEventListener('change', ev => { if (/^aw_/.test(ev.target.name || '')) upd(); });
  fm.__plUse = k => { const o = C.opts.find(x => x.k === k); if (!o) return; o.award.forEach((v, i) => { if (fm['aw_' + i] && v) fm['aw_' + i].value = v; }); upd(); };
  upd();
}
ACT15.plUse = d => { /* 'l1' button may be merged into best */ const fm = document.getElementById('mform'); if (fm && fm.__plUse) fm.__plUse(d.k); };

/* ---------- approval and purchase orders ---------- */
DECIDE_HOOKS.push((a, ok) => { if (a.kind !== 'csl') return; const r = plOf(a.ref); if (r) r.status = ok ? 'CS approved' : 'Quotes in'; });
apActs = (orig => (a, w) => { const h = orig(a, w); return a.kind === 'csl' && plOf(a.ref) ? h.replace('margin-top:6px">', `margin-top:6px"><button type="button" class="btn sm" data-act="plView" data-id="${e(a.ref)}">View comparison</button>`) : h; })(apActs);
function plPos(id) {
  if (!canBuy()) return purNo(); const r = plOf(id); if (!r || !r.cmp) return; if (r.status === 'PO raised') { plView(id); return; } if (r.status !== 'CS approved') { toast(`${r.id} is not approved yet`); return; }
  const by = {}; r.lines.forEach((l, i) => { const v = r.cmp.award[i]; (by[v] = by[v] || []).push(i); }); r.pos = {};
  Object.entries(by).forEach(([v, L]) => { const base = poNextId(); r.pos[v] = base; const q = r.quotes[v];
    L.forEach((i, k) => { const l = r.lines[i], x = q.l[i]; const due = addDays(TODAY, +x.days || 0); const pid_ = base + '/' + (k + 1);
      const po = Object.assign({ date: TODAY, status: 'Open', sent: '', by: whoNow() }, { pid: r.pid, vendor: v, item: l.item, unit: l.unit, qty: l.qty, rate: +qNet(x).toFixed(2), gst: x.gst, q: { rate: x.rate, disc: x.disc || 0, frt: x.frt || 0, days: x.days, terms: `${q.credit || 0} days credit` + (q.note ? ' · ' + q.note : '') }, spec: l.spec, ind: l.ind, rfq: r.id, cs: r.id, due: l.need && l.need > due ? l.need : due, grp: base, lump: k === 0 ? +q.lump || 0 : 0 }, { id: pid_ });
      S.pos.unshift(po); const ind = S.indents.find(z => z.id === l.ind); if (ind) { ind.status = 'PO raised'; ind.po = pid_; }
      if (!(S.mm[r.pid] || []).some(m => m.item === l.item)) (S.mm[r.pid] = S.mm[r.pid] || []).push({ item: l.item, unit: l.unit, rate: po.rate, allow: 3, open: 0, min: 0, wbs: '', vendor: v }); });
    log(`${base} raised on ${v} for ${L.length} item${L.length > 1 ? 's' : ''} from ${r.id}`, r.pid, 'Procurement'); });
  r.status = 'PO raised'; save(); rerender(); toast(`${Object.keys(by).length} purchase order${Object.keys(by).length > 1 ? 's' : ''} raised — download each PDF and send it to the vendor`); plView(id);
}
const plGroup = base => S.pos.filter(x => x.grp === base).sort((a, b) => +a.id.split('/').pop() - +b.id.split('/').pop());
function plGroupPdf(base) { const L = plGroup(base); if (!L.length) return null; const f = L[0]; const lump = L.reduce((s, x) => s + (+x.lump || 0), 0);
  return poPdfBytes(Object.assign({}, f, { id: base, rows: L, ind: [...new Set(L.map(x => x.ind))].length > 1 ? 'Several — see each item' : f.ind, due: L.map(x => x.due).sort()[0], extra: lump ? [{ t: 'Freight & loading — whole consignment (incl. GST)', amt: lump }] : [] })); }
function plView(id) {
  const r = plOf(id); if (!r) return; const a = S.approvals.find(x => x.kind === 'csl' && x.ref === id);
  const st = r.status === 'Comparative raised' && a && a.status === 'Pending' ? 'With ' + approvalRole(a) : r.status;
  const qs = r.vendors.map(v => `${e(v)}: ${r.quotes[v] ? `<b>${Object.keys(r.quotes[v].l).length}</b> of ${r.lines.length} items · ${r.quotes[v].credit} d credit` : '<span class="muted">awaited</span>'}`).join('<br>');
  drawer('Purchase list ' + e(r.id), `<div class="row" style="gap:6px">${pill(st, /PO raised|approved/i.test(st) ? 'good' : 'warn')}</div>
    <dl class="kv"><dt>Project</dt><dd>${e(pname(r.pid))}</dd><dt>Sent</dt><dd>${fd(r.date)} · quotes due ${fds(r.due)}${r.by ? ' · ' + e(r.by) : ''}</dd><dt>Quotes</dt><dd class="sm">${qs}</dd>
    ${r.cmp ? `<dt>Award</dt><dd>${plRs(r.cmp.priceTot)} with GST · ${e(r.cmp.opt)}<div class="sm muted">L1 ${plRs(r.cmp.l1Tot)} · best-value cost ${plRs(r.cmp.valTot)}${r.cmp.reason ? ' · ' + e(r.cmp.reason) : ''}</div></dd>` : ''}
    ${a ? `<dt>Approval</dt><dd>${a.status === 'Pending' ? pill('With ' + approvalRole(a), 'warn') : pill(a.status + (a.by ? ' by ' + a.by : ''), a.status === 'Approved' ? 'good' : 'bad')}</dd>` : ''}</dl>` +
    table([{ t: 'Item', f: l => `<b>${e(l.item)}</b><div class="sm muted">${e(l.ind)}</div>` }, { t: 'Qty', num: 1, f: l => fq(l.qty, l.unit) + ' ' + e(l.unit) }, { t: 'Need by', f: l => fds(l.need) }, { t: 'Vendor', f: (l, i) => r.cmp ? e(r.cmp.award[r.lines.indexOf(l)] || '—') : '—' }], r.lines) +
    (r.pos ? `<h4 style="margin:12px 0 6px">Purchase orders</h4>${Object.entries(r.pos).map(([v, b]) => `<div class="spread" style="margin-bottom:6px"><span><b>${e(b)}</b> · ${e(v)} · ${plGroup(b).length} item(s)</span><span class="row" style="gap:4px"><button type="button" class="btn sm pri" data-act="plPdf" data-id="${e(b)}">⬇ PO (PDF)</button>${plGroup(b).some(x => x.sent === '') && canBuy() ? `<button type="button" class="btn sm" data-act="plSent" data-id="${e(b)}">Mark sent</button>` : plGroup(b).every(x => x.sent) ? pill('Sent', 'good') : ''}</span></div>`).join('')}` : '') +
    `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px">${plNext(r)}${C3(r) ? `<button type="button" class="btn sm" data-act="plCmp" data-id="${e(r.id)}">${r.cmp ? 'View comparison' : 'Compare'}</button>` : ''}</div>`);
}
const C3 = r => Object.keys(r.quotes).length >= 3;
function plNext(r) {
  if (!canBuy()) return ''; const n = Object.keys(r.quotes).length;
  if (/Sent|Quotes in/.test(r.status)) return pBtn('Record quote', 'plQuote', { id: r.id }, n < 3) + (n >= 3 ? pBtn('Compare & award', 'plCmp', { id: r.id }, 1) : '');
  if (r.status === 'CS approved') return pBtn('Raise POs', 'plPos', { id: r.id }, 1);
  return '';
}

/* ---------- on the Procurement page: RFQ tab, indents, PO view ---------- */
rfqTab2 = (o => pid => { const L = plL().filter(r => r.pid === pid); const n = plInds(pid).length;
  const c = card('Purchase lists — several items, several vendors', (L.length ? table([
    { t: 'List', f: r => `${code(r.id)}<div class="sm muted">${fds(r.date)} · quotes due ${fds(r.due)}</div>` },
    { t: 'Items', f: r => `<b>${r.lines.length} items</b><div class="sm muted">${e(r.lines.slice(0, 3).map(l => l.item).join(', '))}${r.lines.length > 3 ? ' …' : ''}</div>` },
    { t: 'Quotes', f: r => `${Object.keys(r.quotes).length} of ${r.vendors.length} vendors` },
    { t: 'Status', f: r => { const a = S.approvals.find(x => x.kind === 'csl' && x.ref === r.id && x.status === 'Pending'); return pill(a ? 'With ' + approvalRole(a) : r.status, /PO raised|approved/i.test(r.status) ? 'good' : 'warn') + (r.cmp ? `<div class="sm muted">${plRs(r.cmp.priceTot)} · ${e(r.cmp.opt)}</div>` : ''); } },
    { t: '', f: r => `<div class="row" style="gap:4px;flex-wrap:wrap;justify-content:flex-end">${plNext(r)}${pBtn('View', 'plView', { id: r.id })}</div>` }], L) : `<div class="empty">When several items are to be bought together, send them as one list: every vendor quotes the whole list, and the comparison shows the lowest price and the best value — credit period, delivery and vendor record included.${n >= 2 ? '' : ' Needs 2 or more approved indents waiting for an RFQ.'}</div>`),
    canBuy() && n >= 2 ? `<button class="btn sm pri" data-act="plNew">+ RFQ for several items (${n})</button>` : '', true);
  return c + o(pid); })(rfqTab2);
indStage = (o => i => { const g = o(i); if (g.k && (g.k.pos.length || g.k.r)) return g; const r = plL().find(x => x.status !== 'Cancelled' && x.lines.some(l => l.ind === i.id)); if (!r) return g;
  const a = S.approvals.find(x => x.kind === 'csl' && x.ref === r.id && x.status === 'Pending'); const n = Object.keys(r.quotes).length;
  return Object.assign({}, g, { st: r.status === 'Comparative raised' ? 'Comparison with ' + (a ? approvalRole(a) : 'approver') : r.status === 'CS approved' ? 'Comparison approved' : 'RFQ sent', tone: 'warn', s: `${e(r.id)} · list of ${r.lines.length} items · ${n} of ${r.vendors.length} quotes`, nx: 'pl', pl: r.id }); })(indStage);
indNext = (o => (i, g) => g.nx === 'pl' ? (canBuy() ? pBtn('Open list', 'plView', { id: g.pl }) : '') : o(i, g))(indNext);
purPoView = (o => id => { o(id); const po = S.pos.find(x => x.id === id); if (!po || !po.grp) return; const box = [...document.querySelectorAll('.drawer .row')].pop(); if (box) box.insertAdjacentHTML('beforeend', `<button type="button" class="btn" data-act="plPdf" data-id="${e(po.grp)}">⬇ PO for all ${plGroup(po.grp).length} items of ${e(po.vendor)}</button>`); })(purPoView);

/* ---------- Settings → Purchase rules ---------- */
purSetCard = (o => () => { const h = o(); const c = plCfg(), dis = S.role === 'MD' ? '' : ' disabled';
  /* inputs carry data-pur, so the purchase-rules change listener in proc6.js saves them (MD only) */
  const x = `<div class="form" style="margin-top:12px"><div class="f w"><b>Best-value comparison (purchase lists)</b><span class="hint">Used to rank vendors when several items are compared together; the lowest price (L1) is always shown as well.</span></div>
    <div class="f"><label for="pur-cr">Value of credit (% a year)</label><input id="pur-cr" type="number" min="0" step="any" value="${c.credRate}" data-pur="credRate"${dis}><span class="hint">60 days credit at 12% is worth about 2% of the order.</span></div>
    <div class="f"><label for="pur-lt">Late delivery (% of item value per day late)</label><input id="pur-lt" type="number" min="0" step="any" value="${c.lateRate}" data-pur="lateRate"${dis}><span class="hint">For ranking only — a late vendor is ranked lower, not ruled out.</span></div>
    <div class="f"><label for="pur-rw">Vendor record (% per star below 5)</label><input id="pur-rw" type="number" min="0" step="any" value="${c.ratingW}" data-pur="ratingW"${dis}><span class="hint">From the vendor rating (quality, timeliness, price, service). For ranking only.</span></div></div>`;
  return h.replace(/<\/div><\/section>$/, x + '</div></section>'); })(purSetCard);

Object.assign(ACT15, {
  plNew: d => plNew(d && d.pid), plQuote: d => plQuote(d.id), plCmp: d => { closeOv(); plCmp(d.id); }, plPos: d => { closeOv(); plPos(d.id); }, plView: d => plView(d.id),
  plPdf: async d => { let b; try { b = plGroupPdf(d.id); } catch (x) { toast('Could not build the PDF (' + x.message + ')'); return; } if (!b) return; await saveFile(d.id.replace(/\//g, '-') + '.pdf', new Blob([b], { type: 'application/pdf' })); },
  plSent: d => { if (!canBuy()) return purNo(); const L = plGroup(d.id); L.forEach(x => { if (!x.sent) { x.sent = TODAY; x.sentBy = whoNow(); } }); if (L[0]) log(`${d.id} sent to ${L[0].vendor}`, L[0].pid, 'Procurement'); save(); toast(`${d.id} marked as sent`); closeOv(); rerender(); const r = plL().find(x => x.pos && Object.values(x.pos).includes(d.id)); if (r) plView(r.id); }
});
