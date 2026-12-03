/* ================= DPR built from the selected project's own WBS, quotation rate analysis and purchase orders =================
   - changing the project in the DPR reloads the form for that project
   - work rows are the project's WBS exactly as created from the quotation (groups, BOQ item, description, scope)
   - materials to issue come from the quotation's rate analysis of each BOQ item (template projects keep the consumption norms)
   - material received lists the project's open purchase orders and posts a GRN for what arrived */
const qEnqOf = pid => S.enquiries.find(q => q.pid === pid && Array.isArray(q.items));
const isQuoteProj = pid => { const W = S.wbs[pid]; return !!(W && W.src === 'quote' && qEnqOf(pid)); };
const matName = d => String(d || '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim() || 'Material';
const MAT_U = { cum: 'm³', sqm: 'm²', rmt: 'rm', mt: 'MT', nos: 'nos', no: 'nos', bag: 'bags', bags: 'bags', kg: 'kg', kgs: 'kg', ltr: 'ltr', litre: 'ltr', liter: 'ltr', l: 'ltr', point: 'nos', points: 'nos', pts: 'nos' };
const matUnit = u => MAT_U[unitNorm(u)] || String(u || '').trim();
/* materials consumed per unit of a WBS element: [{item, u, n, allow, rate, direct}] */
function elMats(pid, x) {
  if (!x || x.lvl !== 2) return [];
  if (isQuoteProj(pid)) {
    if (x.boq == null || x.boq === '') return [];
    const it = qEnqOf(pid).items.find(i => String(i.no) === String(x.boq)); if (!it || !it.an) return [];
    const c = anCalc(it.an); const out = [];
    c.mat.filter(l => !l.form && +l.q > 0).forEach(l => { const item = matName(l.d), u = matUnit(l.u); const o = out.find(m => m.item === item && m.u === u);
      if (o) o.n += +l.q; else out.push({ item, u, n: +l.q, allow: +it.an.w || 0, rate: Math.round(l.rr || 0), direct: isDirectMat(item, u) }); });
    return out;
  }
  return (NORMS[x.dpr] || []).map(([item, u, n]) => ({ item, u, n, allow: (MATINFO[item] || [0, 3])[1], rate: (MATINFO[item] || [0])[0], direct: isDirectMat(item, u) }));
}
/* total material needed for the whole WBS (material master and BOQ balance) */
function projNeed(pid, W) { const need = {}; W.els.filter(x => x.lvl === 2).forEach(x => elMats(pid, x).forEach(m => { const o = need[m.item] = need[m.item] || { u: m.u, q: 0, wbs: x.c, rate: m.rate, allow: m.allow }; o.q += (x.u === 'LS' ? 1 : (+x.qty || 0)) * m.n; })); return need; }
const fqm = (v, u) => u === 'MT' ? (+v || 0).toFixed(3) : Math.abs(+v || 0) < 100 ? String(+(+v || 0).toFixed(2)) : Math.round(v).toLocaleString('en-IN');
function isDirectMat(item, unit) { return /^RMC/.test(item) || (/concrete|\brmc\b/i.test(item) && /m³|cum|m3/i.test(unit || 'm³')); }
const matUsed = (pid, item) => S.pos.some(x => x.pid === pid && x.item === item) || S.grns.some(g => g.pid === pid && g.item === item) || (S.indents || []).some(x => x.pid === pid && x.item === item) || S.dprs.some(d => d.pid === pid && (d.iss || []).some(i => i.item === item));


/* ---------- DPR approval state ---------- */
const DPR_APPROVER = 'PM – Civil';
function dprSt(d) { if (!d) return ''; if (d.status === 'Approved' || d.status === 'Reviewed') return 'Approved'; if (d.status === 'Returned') return 'Returned'; return 'Pending'; }
function dprStPill(d) { const s = dprSt(d); return s === 'Approved' ? pill('Approved', 'good') : s === 'Returned' ? pill('Returned', 'bad') : pill('Awaiting approval', 'warn'); }
const dprApOf = d => S.approvals.find(a => a.kind === 'dpr' && a.ref === d.id && a.status === 'Pending');
function dprApNew(d, by) { const p = P(d.pid); const id = 'AP-' + (1050 + S.approvals.length); S.approvals.unshift({ id, kind: 'dpr', ref: d.id, pid: d.pid, t: `DPR ${p.short} – ${fd(d.date)}`, amt: null, role: DPR_APPROVER, rule: 'D-08: PM – Civil reviews the DPR by 7 pm (approve, or return with remarks) and forwards it to MD', from: by || d.se || PEOPLE['Site Engineer'], on: TODAY, at: TODAY + ' ' + nowHM(), status: 'Pending' }); return S.approvals[0]; }
const canDprDecide = () => S.role === DPR_APPROVER || S.role === 'MD';

dprForm = function (pid, keep) {
  pid = pid || defP(); const p = P(pid); keep = keep || {};
  const W = S.wbs[pid]; if (!W) { toast('Assign a WBS to ' + (p ? p.short : 'this project') + ' first (Project WBS page)'); S.pf = pid; location.hash = '#wbs'; return; }
  const dates = [0, 1, 2, 3, 4, 5, 6].map(k => addDays(TODAY, -k)).filter(x => dow(x) !== 0); if (keep.force && keep.ddate && !dates.includes(keep.ddate)) dates.push(keep.ddate);
  const lockd = x => dprLocked(pid, x) && !(keep.force && x === keep.ddate);
  const ddate = keep.ddate && dates.includes(keep.ddate) && !lockd(keep.ddate) ? keep.ddate : TODAY;
  /* an existing DPR for this date (returned or awaiting approval) is opened for correction */
  const ex = S.dprs.find(d => d.pid === pid && d.date === ddate) || null; const exSt = dprSt(ex);
  const exA = {}; if (ex) ex.acts.forEach(a => { if (a.wbs) exA[a.wbs] = (exA[a.wbs] || 0) + (+a.act || 0); });
  const exI = {}; if (ex) (ex.iss || []).forEach(r => { exI[r.item] = (exI[r.item] || 0) + (+r.qty || 0); });
  const stockX = it => Math.max(0, bookStock(pid, it) + (exI[it] || 0));
  const last = ex || S.dprs.filter(d => d.pid === pid && d.date < ddate).slice(-1)[0] || S.dprs.filter(d => d.pid === pid).slice(-1)[0] || firstDprTpl(p, W);
  const isQ = isQuoteProj(pid); const q = isQ ? qEnqOf(pid) : null;
  const grp = c => W.els.find(x => x.lvl === 1 && x.c === c.split('.')[0]) || {};
  const els = W.els.filter(x => x.lvl === 2);
  const doneX = x => wbsDone(S, pid, x) - (exA[x.c] || 0);
  const pctX = x => Math.min(100, x.u === 'LS' ? doneX(x) : doneX(x) / (x.qty || 1) * 100);
  const bal = x => x.u === 'LS' ? 100 - doneX(x) : x.qty - doneX(x);
  const isDone = x => pctX(x) >= 99.95;
  const prev = {}; (last.acts || []).forEach(a => { if (a.wbs) prev[a.wbs] = a.plan; });
  const nOpen = els.filter(x => !isDone(x)).length; DPR_IMGS = [];
  const projOpts = (execP().some(([k]) => k === pid) ? execP() : [[pid, p.code + ' · ' + p.short]].concat(execP()));
  const apprOn = x => { const d = S.dprs.find(y => y.pid === pid && y.date === x); return d && dprSt(d) === 'Approved'; };
  const mats = els.map(x => isDone(x) ? [] : elMats(pid, x));
  const pos = S.pos.filter(x => x.pid === pid && x.qty - poRec(x) > 1e-9);
  const grnToday = S.grns.filter(g => g.pid === pid && g.date === ddate);
  const need3 = {}; els.forEach((x, i) => { const pl = prev[x.c] || 0; if (!pl || isDone(x)) return; mats[i].filter(m => !m.direct).forEach(m => { const o = need3[m.item] = need3[m.item] || { u: m.u, q: 0 }; o.q += pl * (x.u === 'LS' ? 0.01 : 1) * m.n * 3; }); });
  const lowStock = Object.entries(need3).map(([item, o]) => ({ item, unit: o.u, need: o.q, stock: stockX(item) })).filter(m => m.stock < m.need).slice(0, 6);
  const eq = (S.equip || []).filter(x => x.pid === pid); const eqDown = eq.filter(x => !/working|idle|available/i.test(x.status || 'Working'));
  const actV = x => ex ? (exA[x.c] || 0) : Math.min(prev[x.c] || 0, Math.max(0, +bal(x).toFixed(1)));
  /* rows */
  let rowsW = ''; let gPrev = null; const gOpen = {}; els.forEach(x => { const gc = grp(x.c).c; gOpen[gc] = (gOpen[gc] || 0) + (isDone(x) ? 0 : 1); }); const nFin = els.length - nOpen;
  els.forEach((x, i) => {
    const g = grp(x.c); if (g.c !== gPrev) { gPrev = g.c; rowsW += `<tr class="dprg${gOpen[g.c] ? '' : ' dprgfin'}"><td class="mhide"><b class="code">${e(g.c || '')}</b></td><td colspan="7"><b><span class="code mshow">${e(g.c || '')} </span>${e(g.n || '')}</b></td></tr>`; }
    const dn = doneX(x), pc = pctX(x), u = x.u === 'LS' ? '%' : x.u, fin = isDone(x);
    const desc = x.full && x.full !== x.n ? `<div class="sm muted dprdesc" title="${e(x.full)}">${e(x.full.length > 140 ? x.full.slice(0, 140) + '…' : x.full)}</div>` : '';
    rowsW += `<tr class="${fin ? 'dprfin' : ''}"><td class="mhide">${code(x.c)}</td><td class="mtitle"><span class="mshow">${code(x.c)} </span>${e(x.n)}${x.boq ? ` <span class="pill">BOQ ${e(x.boq)}</span>` : x.src === 'template' ? ' <span class="pill">template step</span>' : ''}${desc}</td><td class="num m3">${x.u === 'LS' ? 'LS' : (+x.qty).toLocaleString('en-IN') + ' ' + e(x.u)}</td><td class="num m3">${x.u === 'LS' ? pc.toFixed(0) + '%' : fq(dn, x.u)}</td><td class="num m3"><b>${x.u === 'LS' ? Math.max(0, 100 - pc).toFixed(0) + '%' : fq(Math.max(0, bal(x)), x.u)}</b></td><td class="m6 mlast" style="min-width:90px">${bar(pc)}<span class="sm muted">${pc.toFixed(0)}%</span></td><td class="num m3">${fin ? '' : (prev[x.c] || 0) + ' ' + e(u)}</td><td class="num m6 mlast">${fin ? pill('Complete', 'good') : `<input type="number" step="any" min="0" name="act${i}" title="Balance ${fq(bal(x), x.u)}" aria-label="Actual today ${e(x.n)}" value="${actV(x)}" style="width:86px"> <span class="sm muted">${e(u)}</span>`}</td></tr>`;
  });
  const exIss = (c, it) => ex ? (ex.iss || []).filter(r => r.wbs === c && r.item === it).reduce((s, r) => s + (+r.qty || 0), 0) : null;
  const rowsM = els.flatMap((x, i) => mats[i].map((m, j) => { const v0 = exIss(x.c, m.item); return `<tr data-mrow="${i}"><td class="mhide">${code(x.c)}</td><td class="mtitle"><span class="mshow">${code(x.c)} </span>${e(m.item)} <span class="sm muted">${+m.n.toFixed(4)} ${e(m.u)}/${e(x.u === 'LS' ? 'LS' : x.u)}</span></td><td class="num m4"><span id="th_${i}_${j}">0</span> ${e(m.u)}</td><td class="num m4">${m.direct ? '<span class="muted">direct to pour</span>' : fqm(stockX(m.item), m.u)}</td><td class="num m4"><input type="number" step="any" min="0" name="iss_${i}_${j}" data-ix="${i}" data-n="${m.n}" data-u="${e(m.u)}" data-item="${e(m.item)}" data-direct="${m.direct ? 1 : ''}" ${v0 ? 'data-touched="1"' : ''} aria-label="Issue ${e(m.item)}" value="${v0 || 0}" style="width:90px"></td></tr>`; })).join('');
  const rowsR = pos.map((x, k) => `<tr><td class="mhide"><span class="code">${e(x.id)}</span></td><td class="mtitle">${e(x.item)}<div class="sm muted mshow"><span class="code">${e(x.id)}</span> · ${e(x.vendor || '')}</div></td><td class="sm mhide">${e(x.vendor || '')}</td><td class="num m4">${fq(x.qty, x.unit)} ${e(x.unit)}</td><td class="num m4">${fq(poRec(x), x.unit)}</td><td class="num m4"><b>${fq(x.qty - poRec(x), x.unit)}</b></td><td class="num m6"><input type="number" step="any" min="0" name="rcv_${k}" data-item="${e(x.item)}" aria-label="Received today ${e(x.item)}" value="0" style="width:86px"> <span class="sm muted">${e(x.unit)}</span></td><td class="m6"><input name="ch_${k}" aria-label="Challan no. ${e(x.item)}" placeholder="Challan no." style="width:110px"></td></tr>`).join('');
  const srcNote = isQ ? `WBS built from quotation <b>${e(q.quote || q.id)}</b>${W.tname ? ' in the “' + e(W.tname) + '” structure' : ''} · ${els.filter(x => x.boq).length} BOQ items` : `WBS from template <b>${e(W.tname || W.tid || '')}</b>`;
  const exNote = !ex ? '' : exSt === 'Approved' ? `<br><b style="color:var(--bad)">The DPR for ${fd(ddate)} is approved by ${e(ex.apBy || PEOPLE[DPR_APPROVER] || DPR_APPROVER)} and locked. Pick another date.</b>` : exSt === 'Returned' ? `<br><b style="color:var(--bad)">Returned by ${e(ex.retBy || DPR_APPROVER)}${ex.retRem ? ': “' + e(ex.retRem) + '”' : ''}</b> — the returned report is loaded below; correct it and submit again for approval.` : `<br><b style="color:var(--warn)">A DPR for ${fd(ddate)} is awaiting approval — it is loaded below; submitting replaces it and goes back to ${DPR_APPROVER}.</b>`;
  const exOther = ex ? (ex.mats || []).filter(m => !m.grn).map(m => [m.i, m.q, m.s].filter(Boolean).join(' – ')).join('\n') : '';
  const fv = (k, dflt) => ex && ex[k] != null ? ex[k] : dflt;
  const labRows = last.lab || [];
  modal(`Daily Progress Report · D-08`, `${rule(`<b>${e(p.code)} · ${e(p.short)} · ${fd(ddate)}</b> — Site Engineer fills by 6:30 pm; ${DPR_APPROVER} approves (or returns with remarks) by 7 pm and forwards to MD. Write "Nil" where nothing to report.<br><span class="sm">${srcNote} · ${nOpen} open of ${els.length} elements.</span>${exNote}`)}
    <div class="form"><div class="f"><label for="f-pid">Project</label><select id="f-pid" name="pid">${projOpts.map(([k, t]) => `<option value="${k}" ${k === pid ? 'selected' : ''}>${e(t)}</option>`).join('')}</select></div><div class="f"><label for="f-ddate">DPR date</label><select id="f-ddate" name="ddate">${dates.map(x => `<option value="${x}" ${lockd(x) ? 'disabled' : ''} ${x === ddate ? 'selected' : ''}>${fd(x)}${apprOn(x) ? ' – approved' : x === TODAY ? ' (today)' : lockd(x) ? ' – locked (needs PM unlock)' : ' – late entry'}</option>`).join('')}</select></div><div class="f"><label for="f-weather">Weather</label><select id="f-weather" name="weather">${['Clear', 'Sunny', 'Cloudy', 'Rain (intermittent)', 'Heavy rain'].map(o => `<option ${o === (keep.weather || (ex && ex.weather)) ? 'selected' : ''}>${o}</option>`).join('')}</select></div></div>
    <div><div class="code" style="margin-bottom:6px">WORK DONE TODAY AGAINST THE PROJECT WBS · ${nOpen} open element${nOpen === 1 ? '' : 's'}</div><div class="tbl dprwbs dprc"><table><thead><tr><th>WBS</th><th>Element</th><th class="num">Scope</th><th class="num" data-ml="Done">Done to date</th><th class="num">Balance</th><th data-ml="Progress">% complete</th><th class="num" data-ml="Plan">Plan today</th><th class="num">Actual today</th></tr></thead><tbody>${rowsW}</tbody></table></div>${nFin ? `<button type="button" class="btn sm mshow dprfintog" aria-expanded="false">Show ${nFin} completed element${nFin === 1 ? '' : 's'}</button>` : ''}<div class="hint sm muted" style="margin-top:4px">Same structure, codes and scope as the Project WBS. Quantity cannot exceed the balance; lump-sum (LS) elements take % progress today.</div></div>
    <div><div class="code" style="margin-bottom:6px">MATERIAL ISSUED FROM SITE STORE (D-23) — ${isQ ? 'FROM THE QUOTATION RATE ANALYSIS × TODAY\'S QUANTITY' : 'TODAY\'S QUANTITY × CONSUMPTION NORMS'}</div><div class="tbl dprc"><table><thead><tr><th>WBS</th><th>Material</th><th class="num">Theoretical</th><th class="num">Book stock</th><th class="num">Issue qty</th></tr></thead><tbody>${rowsM}<tr id="dprNoMat"><td colspan="5" class="muted">${rowsM ? 'Enter today\'s quantities above — the materials for those elements appear here.' : isQ ? 'No material lines in the rate analysis of the open BOQ items.' : 'No open element with material norms.'}</td></tr></tbody></table></div><div class="hint sm muted" style="margin-top:4px">${isQ ? 'Consumption per unit comes from the material lines of each BOQ item\'s rate analysis (shuttering excluded). ' : ''}The store can only issue what it holds — receipts entered below count. Issue above theoretical beyond allowed wastage is flagged.</div></div>
    <div><div class="code" style="margin-bottom:6px">MATERIAL RECEIVED AT SITE TODAY — AGAINST ${e(p.short.toUpperCase())} PURCHASE ORDERS (POSTS A GRN, D-22)</div>${grnToday.length ? `<div class="sm" style="margin-bottom:6px">Already recorded for this date: ${grnToday.map(g => `<span class="code">${e(g.id)}</span> ${e(g.item)} ${fq(g.qr, g.unit)} ${e(g.unit)}`).join(' · ')}</div>` : ''}<div class="tbl dprc"><table><thead><tr><th>PO</th><th>Item</th><th>Supplier</th><th class="num">Ordered</th><th class="num">Received</th><th class="num">Balance</th><th class="num">Received today</th><th>Challan</th></tr></thead><tbody>${rowsR || `<tr><td colspan="8" class="muted">No open purchase orders for ${e(p.short)}. Materials are ordered through Procurement (indent → PO); anything else received goes in the box below.</td></tr>`}</tbody></table></div></div>
    <div><div class="code" style="margin-bottom:6px">LABOUR BY TRADE (PLANNED VS PRESENT)</div><div class="tbl dprc"><table><thead><tr><th>Trade</th><th>Contractor</th><th class="num">Planned</th><th class="num">Present</th></tr></thead><tbody>${labRows.map((l, i) => `<tr><td class="mtitle">${e(l.t)}<div class="sm muted mshow">${e(l.c)}</div></td><td class="sm mhide">${e(l.c)}</td><td class="num m6">${l.plan}</td><td class="num m6"><input type="number" min="0" inputmode="numeric" name="lab${i}" aria-label="Present ${e(l.t)}" value="${ex ? (l.pres || 0) : l.plan}" style="width:80px"></td></tr>`).join('')}</tbody></table></div></div>
    <div><div class="code" style="margin-bottom:6px">SITE PHOTOGRAPHS — UPLOAD 4–6 DATED PHOTOS (SHOWN IN DAILY & WEEKLY REPORTS)</div><label class="upl" for="f-photos"><input type="file" id="f-photos" accept="image/*" multiple><span>📷 Add photos from camera or gallery</span><small>JPEG/PNG · resized to 1024 px · caption each photo</small></label><div class="gallery" id="pprev"></div></div>
    ${fields([{ k: 'mats', l: 'Other material received (not against a PO) — item – qty – supplier, one per line', type: 'textarea', v: exOther }, { k: 'short', l: 'Material short / needed in 3 days', v: fv('short', lowStock.length ? lowStock.map(m => `${m.item} – need ${fqm(m.need, m.unit)} ${m.unit} for 3 days, stock ${fqm(m.stock, m.unit)}`).join('; ') : 'Nil') }, { k: 'equip', l: 'Equipment (available / breakdown)', v: fv('equip', eq.length ? `${eq.length - eqDown.length} of ${eq.length} working` + (eqDown.length ? '; ' + eqDown.map(x => x.name + ' – ' + x.status).join('; ') : '') : 'All available') }, { k: 'tests', l: 'Checks & tests done', v: fv('tests', 'Nil') }, { k: 'safety', l: 'Safety – incidents / near-misses', v: fv('safety', 'Nil'), h: 'Anything other than "Nil" is logged to the incident register (S-07) and the Safety Officer is alerted.' }, { k: 'drawings', l: 'Drawings received / awaited', v: fv('drawings', 'Nil') }, { k: 'hind', l: 'Hindrances & escalations', type: 'textarea', v: fv('hind', ''), h: 'A hindrance is added to the Hindrance Register (D-10) the same day.', w: 1 }, { k: 'tomorrow', l: 'Plan for tomorrow', type: 'textarea', v: (ex ? ex.tomorrow : last.tomorrow) || '', w: 1 }, { k: 'nophotos', l: 'Photo remarks', v: fv('nophotos', ''), h: 'Upload the photos above — SOP asks for 4–6 dated photos.' }])}`,
    f => {
      if (f.pid !== pid || f.ddate !== ddate) { dprForm(f.pid, { ddate: f.ddate, weather: f.weather }); return false; }
      if (exSt === 'Approved') { toast(`The DPR for ${fd(ddate)} is already approved and locked — ask ${DPR_APPROVER} if it needs a correction.`); return false; }
      const actOf = i => +f['act' + i] || 0;
      const over = els.find((x, i) => !isDone(x) && actOf(i) > bal(x) + 1e-6); if (over) { toast(`${over.c} ${over.n}: today's quantity exceeds the balance (${fq(bal(over), over.u)} ${over.u === 'LS' ? '%' : over.u}). Raise a change request for extra quantity.`); return false; }
      const rcv = pos.map((x, k) => ({ po: x, q: +f['rcv_' + k] || 0, ch: (f['ch_' + k] || '').trim() })).filter(r => r.q > 0);
      const rOver = rcv.find(r => r.q > r.po.qty - poRec(r.po) + 1e-6); if (rOver) { toast(`${rOver.po.id}: received today (${fq(rOver.q, rOver.po.unit)} ${rOver.po.unit}) is more than the PO balance (${fq(rOver.po.qty - poRec(rOver.po), rOver.po.unit)}). Ask Procurement to amend the PO.`); return false; }
      const iss = els.flatMap((x, i) => mats[i].map((m, j) => ({ a: x.dpr || 'W' + x.c, item: m.item, u: m.u, theo: +(actOf(i) * (x.u === 'LS' ? 1 / 100 : 1) * m.n).toFixed(m.u === 'MT' ? 3 : 2), qty: +f['iss_' + i + '_' + j] || 0, wbs: x.c, rate: m.rate, direct: m.direct ? 1 : 0 }))).filter(r => r.qty > 0 || r.theo > 0);
      const want = {}; iss.filter(r => !r.direct).forEach(r => { want[r.item] = (want[r.item] || 0) + r.qty; });
      const avOf = it => stockX(it) + rcv.filter(r => r.po.item === it).reduce((s, r) => s + r.q, 0);
      const short = Object.entries(want).find(([it, qy]) => qy > avOf(it) + 1e-6);
      if (short) { const [it, qy] = short; toast(`${it}: issue ${fqm(qy)} is more than the store holds (${fqm(avOf(it))}). Record the receipt against its PO or reduce the issue.`); return false; }
      const grns = rcv.map(r => { const id = 'GRN/' + p.code.replace('-', '') + '/' + (500 + S.grns.length); const g = { id, date: f.ddate, pid, po: r.po.id, sup: r.po.vendor, ch: r.ch || 'From DPR', veh: '', item: r.po.item, unit: r.po.unit, qc: r.q, qr: r.q, sd: '', acc: 'Accepted', by: (S.team[pid] || {}).STORE || '—', ver: p.se, src: 'DPR' }; S.grns.unshift(g); return g; });
      const dprGrns = S.grns.filter(g => g.pid === pid && g.date === f.ddate && g.src === 'DPR').reverse();
      const other = f.mats.trim() ? f.mats.split('\n').filter(x => x.trim()).map(x => { const [i, qq, s] = x.split(/\s+[–-]\s+/).map(y => (y || '').trim()); return { i: i || x.trim(), q: qq || '', u: '', s: s || '' }; }) : [];
      const by = PEOPLE[S.role] || p.se; const at = TODAY + ' ' + nowHM();
      const d = { id: ex ? ex.id : 'DPR-' + pid + '-' + f.ddate, pid, date: f.ddate, weather: f.weather, se: p.se && p.se !== '—' ? p.se : by, acts: els.map((x, i) => isDone(x) ? null : ({ a: x.dpr || 'W' + x.c, wbs: x.c, n: x.n, boq: x.boq || '', loc: grp(x.c).n || '', u: x.u === 'LS' ? '%' : x.u, plan: prev[x.c] || 0, act: actOf(i) })).filter(a => a && (a.act > 0 || a.plan > 0)), lab: labRows.map((l, i) => ({ t: l.t, c: l.c, plan: l.plan, pres: +f['lab' + i] || 0 })),
        mats: dprGrns.map(g => ({ i: g.item, q: fq(g.qr, g.unit), u: g.unit, s: g.sup, po: g.po, grn: g.id })).concat(other), short: f.short || 'Nil', equip: f.equip, tests: f.tests, safety: f.safety || 'Nil', drawings: f.drawings || 'Nil', crs: '', hind: f.hind, tomorrow: f.tomorrow, nophotos: f.nophotos || '', photos: DPR_IMGS.length, imgs: DPR_IMGS.map(x => ({ ...x })), late: f.ddate < TODAY ? (ex && ex.late) || { at, by: p.se } : null, sub: ex ? ex.sub : (f.ddate < TODAY ? 'late entry' : nowHM()), status: 'Pending approval', subBy: by, subAt: at,
        hist: ((ex && ex.hist) || []).concat([{ at, by, ev: ex ? (exSt === 'Returned' ? 'Corrected and resubmitted' : 'Revised') : 'Submitted' }]) };
      d.iss = iss;
      if (p.stage < 7) { log(`${p.short} moved from ${STAGES[p.stage].t} to Execution & Monitoring on its first DPR`, pid, 'Stage'); p.stage = 7; }
      S.approvals.filter(a => a.kind === 'dpr' && a.ref === d.id && a.status === 'Pending').forEach(a => { a.status = 'Superseded'; a.decAt = at; });
      const ap = dprApNew(d, by); d.ap = ap.id;
      S.dprs = S.dprs.filter(x => x.id !== d.id); S.dprs.push(d); p.act = Math.round(wbsPct(S, pid));
      grns.forEach(g => log('Recorded ' + g.id + ' against ' + g.po + ' (from DPR)', pid, 'Store'));
      if (!ex && f.hind.trim()) S.hindrances.unshift({ id: 'H-' + pid + '-' + (S.hindrances.length + 1), pid, h: f.hind, party: 'To be confirmed', act: (d.acts[0] || {}).wbs || '—', from: TODAY, to: null, informed: 'PM – Civil, ' + fds(TODAY) });
      if (!ex && f.safety.trim() && f.safety.trim().toLowerCase() !== 'nil') S.incidents.unshift({ id: 'INC/' + p.code.replace('-', '') + '/' + String(S.incidents.length + 7).padStart(3, '0'), pid, dt: TODAY + ' (from DPR)', loc: '—', type: 'Near-miss', who: '—', d: f.safety, fa: '—', inf: 'Safety Officer (auto)', cause: 'Under investigation', ca: 'Investigation within 48 h', closed: null });
      log((ex ? 'Resubmitted DPR for ' + fds(f.ddate) : f.ddate < TODAY ? 'Late entry: DPR for ' + fds(f.ddate) + ' added' : 'Submitted DPR') + ' – ' + p.short + ' → ' + DPR_APPROVER + ' for approval (' + ap.id + ')', pid, 'DPR'); S.repTab = 'daily'; S.pf = pid; S.repDate = f.ddate;
      toast('DPR sent to ' + DPR_APPROVER + ' for approval · ' + d.iss.filter(r => r.qty > 0).length + ' issue slips' + (grns.length ? ' · ' + grns.length + ' GRN' + (grns.length > 1 ? 's' : '') + ' posted' : '') + ' · WBS progress now ' + p.act + '%');
    }, ex ? 'Resubmit for approval' : 'Submit for approval');
  DPR_IMGS = ex ? (ex.imgs || []).map(x => ({ ...x })) : []; dprPhotoInit(); if (DPR_IMGS.length) dprPrev();
  const fm = document.getElementById('mform'); if (!fm) return; fm.closest('.modal') && fm.closest('.modal').classList.add('dprm');
  if (exSt === 'Approved') { const sb = fm.querySelector('button[type=submit]'); if (sb) sb.disabled = true; }
  /* project or date change: reload the form, keeping date and weather */
  const reload = () => { const k = { ddate: fm.ddate.value, weather: fm.weather.value, force: keep.force && fm.ddate.value === keep.ddate ? 1 : 0 }; const np = fm.querySelector('#f-pid').value; closeOv(); dprForm(np, k); };
  fm.querySelector('#f-pid').addEventListener('change', reload); fm.querySelector('#f-ddate').addEventListener('change', reload);
  /* phones: completed elements are folded away; one tap shows them */
  const ftg = fm.querySelector('.dprfintog'); if (ftg) ftg.addEventListener('click', () => { const on = fm.querySelector('.dprwbs').classList.toggle('showfin'); ftg.setAttribute('aria-expanded', on); ftg.textContent = on ? 'Hide completed elements' : `Show ${nFin} completed element${nFin === 1 ? '' : 's'}`; });
  /* materials follow today's quantities; the store issues only what it holds (receipts entered today count) */
  const rcvd = it => [...fm.querySelectorAll('[name^="rcv_"]')].filter(x => x.dataset.item === it).reduce((s, x) => s + (+x.value || 0), 0);
  const refresh = () => {
    let any = false;
    els.forEach((x, i) => { const inp = fm.querySelector(`[name="act${i}"]`); const a = inp ? +inp.value || 0 : 0; const k = x.u === 'LS' ? a / 100 : a;
      fm.querySelectorAll(`tr[data-mrow="${i}"]`).forEach(tr => { tr.hidden = !(a > 0); if (a > 0) any = true; });
      fm.querySelectorAll(`[data-ix="${i}"]`).forEach(m => { const th = k * +m.dataset.n; const t = document.getElementById('th_' + m.name.slice(4)); if (t) t.textContent = fqm(th, m.dataset.u);
        let w = m.parentNode.querySelector('.isswarn');
        if (m.dataset.touched) { if (w) w.remove(); return; }
        let v = th; if (!m.dataset.direct) { const avail = stockX(m.dataset.item) + rcvd(m.dataset.item); if (th > avail + 1e-9) { v = avail; if (!w) { w = document.createElement('div'); w.className = 'isswarn sm'; m.parentNode.appendChild(w); } w.textContent = `store has ${fqm(avail, m.dataset.u)} — short ${fqm(th - avail, m.dataset.u)}`; } else if (w) w.remove(); } else if (w) w.remove();
        m.value = String(+v.toFixed(m.dataset.u === 'MT' ? 3 : 2)); }); });
    const nm = document.getElementById('dprNoMat'); if (nm) nm.hidden = any;
  };
  fm.addEventListener('input', ev => { const t = ev.target; if (!t.name) return; if (t.name.startsWith('iss_')) { t.dataset.touched = 1; const w = t.parentNode.querySelector('.isswarn'); if (w) w.remove(); return; } if (t.name.startsWith('act') || t.name.startsWith('rcv_')) refresh(); });
  refresh();
};

/* ---------- DPR approval by PM – Civil: approve, or return with remarks for correction ---------- */
DECIDE_HOOKS.push((a, ok) => {
  if (a.kind !== 'dpr') return; const d = S.dprs.find(x => x.id === a.ref); if (!d) return; const at = a.decAt || TODAY + ' ' + nowHM(); const by = a.by || PEOPLE[S.role];
  if (ok) Object.assign(d, { status: 'Approved', apBy: by, apRole: S.role, apAt: at, apRem: a.remark || '' }); else Object.assign(d, { status: 'Returned', retBy: by, retAt: at, retRem: a.remark || '' });
  d.hist = (d.hist || []).concat([{ at, by, ev: ok ? 'Approved' : 'Returned', rem: a.remark || '' }]);
});
function dprStText(x) {
  const s = dprSt(x);
  if (s === 'Approved') return `Approved by <b>${e(x.apBy || PEOPLE[DPR_APPROVER] || DPR_APPROVER)}</b>${x.apAt ? ' on ' + fdt(x.apAt) : ''}${x.apRem ? ' — “' + e(x.apRem) + '”' : ''}`;
  if (s === 'Returned') return `Returned by <b>${e(x.retBy || DPR_APPROVER)}</b>${x.retAt ? ' on ' + fdt(x.retAt) : ''}${x.retRem ? ' — “' + e(x.retRem) + '”' : ''}. The Site Engineer corrects it and submits again.`;
  return `Waiting for <b>${DPR_APPROVER}</b> to approve${x.subBy ? ' · submitted by ' + e(x.subBy) + (x.subAt ? ' on ' + fdt(x.subAt) : '') : ''}`;
}
function dprBar(x) {
  const s = dprSt(x); const can = canDprDecide() || !roleLocked();
  return `<div class="dprbar"><div>${dprStPill(x)} <span class="sm">${dprStText(x)}</span></div><div class="row">${s === 'Pending' && can ? `<button class="btn sm good" data-act="dprAppr" data-id="${e(x.id)}">Approve</button><button class="btn sm bad" data-act="dprRet" data-id="${e(x.id)}">Return with remarks</button>` : ''}${s === 'Returned' ? `<button class="btn sm pri" data-act="dprEdit" data-id="${e(x.id)}">Correct & resubmit</button>` : ''}<button class="btn sm" data-act="dprPdf" data-id="${e(x.id)}">⬇ Download PDF</button></div></div>${(x.hist || []).length > 1 ? `<div class="sm muted" style="margin:-6px 0 12px">${x.hist.map(h => `${fdt(h.at)} · ${e(h.ev)} by ${e(h.by || '—')}${h.rem ? ' (“' + e(h.rem) + '”)' : ''}`).join(' → ')}</div>` : ''}`;
}
function dprDecideForm(x, ok) {
  if (!canDprDecide()) { if (roleLocked()) { toast(`Only ${DPR_APPROVER} or MD can ${ok ? 'approve' : 'return'} a DPR`); return; } S.role = DPR_APPROVER; toast('Acting as ' + DPR_APPROVER); }
  if (dprSt(x) !== 'Pending') { toast('This DPR is already ' + dprSt(x).toLowerCase()); return; }
  const p = P(x.pid); const a = dprApOf(x) || dprApNew(x); const lab = x.lab.reduce((s, l) => s + (+l.pres || 0), 0);
  modal(`${ok ? 'Approve' : 'Return'} DPR · ${e(p.short)} · ${fd(x.date)}`, rule(`${x.acts.filter(y => y.act > 0).length} WBS elements progressed · ${lab} workers present · ${(x.iss || []).filter(y => y.qty > 0).length} issue slips · safety: ${e(x.safety || 'Nil')}${x.hind ? ' · hindrance: ' + e(x.hind) : ''}`) + fields([{ k: 'r', l: ok ? 'Remarks (optional)' : 'What the Site Engineer must correct', type: 'textarea', req: ok ? 0 : 1, w: 1 }]),
    f => { a.remark = (f.r || '').trim(); if (!canDprDecide()) S.role = DPR_APPROVER; decide(a.id, ok); if (!ok) log(`DPR ${fds(x.date)} returned to the Site Engineer – ${a.remark}`, x.pid, 'DPR'); }, ok ? 'Approve' : 'Return to Site Engineer');
}
dprSheet = (orig => d => { const s = dprSt(d); const sig = s === 'Approved' ? `Approved by ${e(d.apBy || PEOPLE[DPR_APPROVER] || DPR_APPROVER)} (PM – Civil)${d.apAt ? '<br>' + fdt(d.apAt) : ''}` : s === 'Returned' ? `<span style="color:var(--bad)">Returned by ${e(d.retBy || DPR_APPROVER)}${d.retAt ? ' · ' + fdt(d.retAt) : ''}</span>` : `<span style="color:var(--warn)">Awaiting approval – ${DPR_APPROVER}</span>`; return orig(d).replace('Reviewed by PM – Civil (7:00 pm)', sig); })(dprSheet);
const _rjDpr = ACT7.reject; ACT7.reject = d => { const a = S.approvals.find(x => x.id === d.id); if (a && a.kind === 'dpr') { const x = S.dprs.find(y => y.id === a.ref); if (x) { dprDecideForm(x, false); return; } } _rjDpr(d); };
ALERT_HOOKS.push(add => {
  const by = {}; S.dprs.filter(d => dprSt(d) === 'Pending' && d.ap && entOk(P(d.pid))).forEach(d => (by[d.pid] = by[d.pid] || []).push(d));
  Object.entries(by).forEach(([pid, ds]) => { const old = ds.filter(d => d.date < TODAY); if (old.length) add(old.length > 1 ? 'high' : 'medium', pid, `${old.length} DPR${old.length > 1 ? 's' : ''} awaiting ${DPR_APPROVER} approval — oldest ${fds(old[0].date)}`, 'D-08: PM – Civil reviews the DPR by 7 pm the same day', DPR_APPROVER, 'D-08'); });
  S.dprs.filter(d => dprSt(d) === 'Returned' && entOk(P(d.pid))).forEach(d => add('high', d.pid, `DPR ${fds(d.date)} returned by ${d.retBy || DPR_APPROVER}${d.retRem ? ': ' + d.retRem : ''} — correct and resubmit`, 'Returned DPR is corrected and resubmitted the same day', 'Site Engineer', 'D-08'));
});
Object.assign(ACT15, {
  viewDpr: d => { const x = S.dprs.find(y => y.id === d.id); if (!x) return; drawer('DPR · ' + e(pname(x.pid)) + ' · ' + fd(x.date), dprBar(x) + dprSheet(x)); },
  dprAppr: d => { const x = S.dprs.find(y => y.id === d.id); if (x) dprDecideForm(x, true); },
  dprRet: d => { const x = S.dprs.find(y => y.id === d.id); if (x) dprDecideForm(x, false); },
  dprEdit: d => { const x = S.dprs.find(y => y.id === d.id); if (!x) return; closeOv(); dprForm(x.pid, { ddate: x.date, weather: x.weather, force: 1 }); },
  dprPdf: async d => { const x = S.dprs.find(y => y.id === d.id); if (!x) return; toast('Preparing the PDF…'); let b; try { b = await dprPdfBytes(x); } catch (err) { console.error(err); toast('Could not build the PDF (' + err.message + ')'); return; } await saveFile(`DPR_${P(x.pid).code}_${x.date}.pdf`, new Blob([b], { type: 'application/pdf' })); },
});

/* ---------- DPR as a PDF (A4, built in the browser — no internet needed) ---------- */
function dprJpeg(src) {
  return new Promise(res => { let done = false; const fin = v => { if (!done) { done = true; res(v); } }; setTimeout(() => fin(null), 5000);
    const im = new Image(); im.onload = () => { try { const w0 = im.naturalWidth || 800, h0 = im.naturalHeight || 600; const k = Math.min(1, 900 / Math.max(w0, h0)); const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k)); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); fin({ bin: atob(c.toDataURL('image/jpeg', 0.8).split(',')[1]), w, h }); } catch (x) { fin(null); } };
    im.onerror = () => fin(null); im.src = src; });
}
async function dprPdfBytes(d) {
  const p = P(d.pid); const s = settingsOf(p.ent); const st = dprSt(d); const A = s.accent || (ACCT[p.ent] || {}).c || '#1F6FEB';
  const pdf = new MiniPDF(); const L = 36, R = pdf.W - 36, Wd = R - L; let y = 0, page = 1;
  const grey = '#6b7280', ink = '#1f2937', line = '#e5e7eb';
  const fit = (t, w, size, bold) => { t = String(t == null ? '' : t); if (pdf.width(t, size, bold) <= w) return t; while (t.length > 1 && pdf.width(t + '…', size, bold) > w) t = t.slice(0, -1); return t + '…'; };
  const foot = () => { pdf.line(L, pdf.H - 34, R, pdf.H - 34, line); pdf.text(L, pdf.H - 22, fit(`${s.company || (ACCT[p.ent] || {}).n || ''} · Daily Progress Report ${d.id}`, 300, 7), { size: 7, color: grey }); pdf.text(R, pdf.H - 22, 'Page ' + page, { size: 7, color: grey, align: 'right' }); if (st !== 'Approved') pdf.text(pdf.W / 2 + 40, pdf.H - 22, st === 'Returned' ? 'RETURNED - NOT APPROVED' : 'AWAITING APPROVAL', { size: 7, color: '#b91c1c', bold: 1, align: 'center' }); };
  const need = h => { if (y + h > pdf.H - 48) { foot(); pdf.add(); page++; y = 40; return true; } return false; };
  const title = t => { need(40); pdf.text(L, y + 10, t.toUpperCase(), { size: 8.5, bold: 1, color: A }); pdf.line(L, y + 14, R, y + 14, A, 0.8); y += 22; };
  const tbl = (t, cols, rows, o = {}) => {
    title(t); if (!rows.length) { pdf.text(L, y + 4, 'Nil', { size: 8.5 }); y += 16; return; }
    const head = () => { pdf.rect(L, y, Wd, 16, { fill: '#f1f5f9' }); let x = L; cols.forEach(c => { pdf.text(c.r ? x + c.w - 4 : x + 4, y + 11, c.t, { size: 7.2, bold: 1, color: '#475569', align: c.r ? 'right' : undefined }); x += c.w; }); y += 16; };
    head();
    rows.forEach(r => { const cells = cols.map(c => c.f(r)); const ls = cells.map((v, i) => cols[i].wrap ? pdf.wrap(String(v == null ? '' : v), 8, cols[i].w - 8).slice(0, 4) : [fit(v, cols[i].w - 8, 8)]); const h = Math.max(...ls.map(l => l.length)) * 10 + 6;
      if (need(h)) head(); const b = o.bold && o.bold(r); if (b) pdf.rect(L, y, Wd, h, { fill: '#f8fafc' });
      let x = L; ls.forEach((l, i) => { const c = cols[i]; l.forEach((tx, k) => pdf.text(c.r ? x + c.w - 4 : x + 4, y + 11 + k * 10, tx, { size: 8, bold: b, align: c.r ? 'right' : undefined, color: (c.col && c.col(r)) || ink })); x += c.w; });
      y += h; pdf.line(L, y, R, y, line); });
    y += 12;
  };
  const kv = (rows) => { rows.forEach(([k, v, col]) => { const ls = pdf.wrap(String(v || 'Nil'), 8.5, Wd - 150); need(ls.length * 11 + 6); pdf.text(L, y + 9, k, { size: 8, bold: 1, color: '#475569' }); ls.forEach((tx, i) => pdf.text(L + 150, y + 9 + i * 11, tx, { size: 8.5, color: col || ink })); y += ls.length * 11 + 6; pdf.line(L, y, R, y, '#f1f5f9'); y += 2; }); y += 8; };
  /* header */
  pdf.rect(0, 0, pdf.W, 8, { fill: A }); y = 26;
  let hx = L; if (s.logoJpg && s.logoW) { const h = 40, w = Math.min(120, s.logoW / s.logoH * h); try { pdf.image(atob(s.logoJpg.split(',')[1]), s.logoW, s.logoH, L, y, w, h); hx = L + w + 10; } catch (x) { /* logo skipped */ } }
  pdf.text(hx, y + 14, fit(s.company || (ACCT[p.ent] || {}).n || '', 300, 13, 1), { size: 13, bold: 1 }); if (s.address) pdf.text(hx, y + 27, fit(s.address, 300, 7.5), { size: 7.5, color: grey }); const ct = [s.phone, s.email].filter(Boolean).join(' · '); if (ct) pdf.text(hx, y + 37, fit(ct, 300, 7.5), { size: 7.5, color: grey });
  pdf.text(R, y + 12, 'DAILY PROGRESS REPORT', { size: 13, bold: 1, color: A, align: 'right' }); pdf.text(R, y + 25, 'Format D-08 · ' + d.id, { size: 7.5, color: grey, align: 'right' });
  const sc = st === 'Approved' ? ['#dcfce7', '#166534', 'APPROVED'] : st === 'Returned' ? ['#fee2e2', '#991b1b', 'RETURNED'] : ['#fef3c7', '#92400e', 'AWAITING APPROVAL']; const bw = pdf.width(sc[2], 7.5, 1) + 16; pdf.rect(R - bw, y + 31, bw, 14, { fill: sc[0] }); pdf.text(R - bw / 2, y + 41, sc[2], { size: 7.5, bold: 1, color: sc[1], align: 'center' });
  y += 54; pdf.line(L, y, R, y, A, 1.2); y += 10;
  const meta = [['Project', `${p.code} · ${p.name || p.short}`], ['Client', p.client || '—'], ['Date', fd(d.date) + ' (' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dow(d.date)] + ')'], ['Weather', d.weather || '—'], ['Site Engineer', d.se && d.se !== '—' ? d.se : d.subBy || '—'], ['Submitted', (d.subAt ? fdt(d.subAt) : d.sub || '—') + (d.late ? ' (late entry)' : '')], ['WBS progress', wbsPct(S, d.pid).toFixed(1) + '% overall'], ['Status', st === 'Approved' ? 'Approved by ' + (d.apBy || PEOPLE[DPR_APPROVER] || DPR_APPROVER) + (d.apAt ? ', ' + fdt(d.apAt) : '') : st === 'Returned' ? 'Returned by ' + (d.retBy || DPR_APPROVER) : 'Awaiting ' + DPR_APPROVER]];
  pdf.rect(L, y, Wd, 4 * 24 + 8, { fill: '#f8fafc', stroke: line }); meta.forEach(([k, v], i) => { const cx = L + 10 + (i % 2) * (Wd / 2), cy = y + 14 + Math.floor(i / 2) * 24; pdf.text(cx, cy, k.toUpperCase(), { size: 6.5, bold: 1, color: grey }); pdf.text(cx, cy + 11, fit(v, Wd / 2 - 20, 8.5, 1), { size: 8.5, bold: 1 }); }); y += 4 * 24 + 8 + 16;
  /* work */
  const el = c => wbsElOf(d.pid, c);
  tbl('Work done today against the WBS', [
    { t: 'WBS', w: 34, f: a => a.wbs || '—' }, { t: 'Element', w: 205, wrap: 1, f: a => a.n + (a.boq ? ' (BOQ ' + a.boq + ')' : '') }, { t: 'Unit', w: 34, f: a => a.u }, { t: 'Plan', w: 46, r: 1, f: a => a.plan }, { t: 'Actual', w: 46, r: 1, f: a => a.act, col: a => a.act < a.plan * 0.8 ? '#b91c1c' : null },
    { t: 'Cumulative / scope', w: 100, r: 1, f: a => { const x = el(a.wbs); return !x ? '—' : x.u === 'LS' ? 'LS' : fq(wbsDone(S, d.pid, x, d.date), x.u) + ' / ' + (+x.qty).toLocaleString('en-IN'); } }, { t: '% complete', w: 58, r: 1, f: a => { const x = el(a.wbs); return x ? wbsElPct(S, d.pid, x, d.date).toFixed(1) + '%' : '—'; } }], d.acts);
  const labT = d.lab.reduce((s2, l) => s2 + (+l.pres || 0), 0), labP = d.lab.reduce((s2, l) => s2 + (+l.plan || 0), 0);
  tbl('Labour by trade', [{ t: 'Trade', w: 170, f: l => l.t }, { t: 'Contractor', w: 213, f: l => l.c }, { t: 'Planned', w: 70, r: 1, f: l => l.plan }, { t: 'Present', w: 70, r: 1, f: l => l.pres, col: l => l.tot ? null : l.pres < l.plan * 0.8 ? '#b91c1c' : null }], d.lab.length ? d.lab.concat([{ t: 'Total', c: '', plan: labP, pres: labT, tot: 1 }]) : [], { bold: l => l.tot });
  tbl('Material issued from site store (D-23)', [{ t: 'WBS', w: 40, f: i => i.wbs || '—' }, { t: 'Material', w: 203, f: i => i.item }, { t: 'Theoretical', w: 90, r: 1, f: i => fqm(i.theo, i.u) + ' ' + i.u }, { t: 'Issued', w: 90, r: 1, f: i => i.direct ? fqm(i.qty, i.u) + ' ' + i.u + ' (direct)' : fqm(i.qty, i.u) + ' ' + i.u }, { t: 'Variance', w: 100, r: 1, f: i => i.theo ? ((i.qty - i.theo) / i.theo * 100).toFixed(1) + '%' : '—' }], (d.iss || []).filter(i => i.qty > 0 || i.theo > 0));
  tbl('Material received at site', [{ t: 'Item', w: 170, f: m => m.i }, { t: 'Quantity', w: 90, r: 1, f: m => [m.q, m.u].filter(Boolean).join(' ') }, { t: 'Supplier', w: 143, f: m => m.s || '—' }, { t: 'PO / GRN', w: 120, f: m => [m.po, m.grn].filter(Boolean).join(' / ') || '—' }], d.mats || []);
  title('Site notes'); kv([['Material short (3 days)', d.short], ['Equipment', d.equip], ['Checks & tests done', d.tests], ['Safety', d.safety, d.safety && d.safety !== 'Nil' ? '#b45309' : null], ['Drawings', d.drawings + (d.crs ? ' · ' + d.crs : '')], ['Hindrances & escalations', d.hind || 'Nil', d.hind ? '#b45309' : null], ['Plan for tomorrow', d.tomorrow || '—']].concat(d.nophotos ? [['Photo remarks', d.nophotos]] : []));
  /* photos */
  const ims = d.imgs || [];
  if (ims.length) { title(`Site photographs (${ims.length})`); const gw = (Wd - 20) / 3; let col = 0, rowH = 0;
    for (let i = 0; i < ims.length; i++) { const j = await dprJpeg(imgSrc(d, ims[i])); if (!j) continue; const h = Math.min(130, gw * j.h / j.w); const w = h * j.w / j.h; if (col === 0) { if (need(150)) { /* new page */ } rowH = 0; }
      const x = L + col * (gw + 10); pdf.image(j.bin, j.w, j.h, x, y, w, h); pdf.text(x, y + h + 10, fit(ims[i].cap || '', gw, 7.5), { size: 7.5, color: grey }); rowH = Math.max(rowH, h + 16);
      col++; if (col === 3) { col = 0; y += rowH + 6; } }
    if (col) y += rowH + 6; y += 6; }
  /* sign-off */
  need(96); title('Approval');
  const bx = [['Prepared by — Site Engineer', d.se && d.se !== '—' ? d.se : d.subBy || '—', d.subAt ? 'Submitted ' + fdt(d.subAt) : d.sub ? 'Submitted ' + fd(d.date) + ', ' + d.sub : ''],
    st === 'Approved' ? ['Approved by — PM – Civil', d.apBy || PEOPLE[DPR_APPROVER] || DPR_APPROVER, (d.apAt ? fdt(d.apAt) : '') + (d.apRem ? ' · ' + d.apRem : '')] : st === 'Returned' ? ['Returned by — PM – Civil', d.retBy || DPR_APPROVER, (d.retAt ? fdt(d.retAt) : '') + (d.retRem ? ' · ' + d.retRem : '')] : ['Approval — PM – Civil', 'Awaiting approval', ''],
    ['Forwarded to', 'MD & PMC', st === 'Approved' ? 'After approval' : 'On approval']];
  const bw3 = (Wd - 20) / 3; bx.forEach(([h, n, sub], i) => { const x = L + i * (bw3 + 10); pdf.rect(x, y, bw3, 64, { stroke: line }); pdf.text(x + 8, y + 13, h.toUpperCase(), { size: 6.5, bold: 1, color: grey }); pdf.text(x + 8, y + 32, fit(n, bw3 - 16, 10, 1), { size: 10, bold: 1, color: i === 1 && st === 'Returned' ? '#b91c1c' : i === 1 && st !== 'Approved' ? '#92400e' : ink }); pdf.wrap(sub, 7.5, bw3 - 16).slice(0, 2).forEach((t, k) => pdf.text(x + 8, y + 46 + k * 9, t, { size: 7.5, color: grey })); });
  y += 72; foot(); return pdf.output();
}
