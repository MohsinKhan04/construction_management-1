/* ================= Enquiry workflow, rate analysis, contract BOQ ↔ WBS, RA billing ================= */
const ENQ = id => S.enquiries.find(q => q.id === id);
/* short key of an enquiry for links and screens: '031' for ENQ/26-27/031; from the next financial year it carries the year ('27-28-005') so numbers can repeat each year */
const enqKey = q => { const p = String(q.id).split('/'); return p.length < 3 ? String(q.id) : p[1] === '26-27' ? p[2] : p[1] + '-' + p[2]; };
/* quotation number follows its enquiry: ENQ/26-27/031 → Q-26-031, ENQ/27-28/005 → Q-27-005 (revisions add -R1, -R2 …) */
const quoteBase = q => { const p = String(q.id).split('/'); return p.length < 3 ? 'Q-' + q.id : 'Q-' + p[1].slice(0, 2) + '-' + p[2]; };
const enqByKey = k => S.enquiries.find(q => enqKey(q) === k);
function enqInit(q) { ['docs', 'items', 'queries', 'mails', 'log'].forEach(k => { if (!q[k]) q[k] = []; }); if (q.stg == null) q.stg = 0; if (!q.rp) q.rp = { ...S.rateP }; if (q.disc == null) q.disc = 0; return q; }
const enqStatus = q => q.lost ? 'Lost' : ENQ_STAGES[q.stg];
const canEditCom = () => ['PM – Commercial', 'MD'].includes(S.role);
function elog(q, what) { q.log.unshift({ at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role] + ' (' + S.role + ')', what }); log(q.id + ': ' + what, null, 'Pre-construction'); }

/* ---------- rate analysis (per unit) ---------- */
function raRow(q, it) {
  const r = q.rp, M = +it.mat || 0, L = +it.lab || 0, H = +it.h || 0;
  const W = M * r.wastage / 100;
  const steps = Math.floor(H / r.step);
  const LIFT = it.lift ? L * r.lift / 100 * steps : 0;
  const ADM = (M + L) * r.admin / 100;
  const PF = (L + LIFT) * r.pf / 100;
  const cost = M + W + L + LIFT + ADM + PF;
  return { M, W, L, LIFT, ADM, PF, steps, cost, rate: Math.round(cost * (1 + r.op / 100)) };
}
const qNetRate = (q, i, d) => raRow(q, i).rate * (1 - (+i.disc || 0) / 100) * (1 - (d == null ? (+q.disc || 0) : d) / 100);
const qDiscEd = q => !q.quoteAppr && !enqPend(q, 'quote') && !q.submitted && q.stg < 8 && !q.won && !q.lost && canEditCom();
function quoteCalc(q) {
  const its = q.items.filter(i => (i.chk !== 'Not in drawing' || i.keep) && +i.qty > 0);
  const cost = its.reduce((s, i) => s + (+i.qty || 0) * raRow(q, i).cost, 0), gross = its.reduce((s, i) => s + (+i.qty || 0) * raRow(q, i).rate, 0);
  const afterItem = its.reduce((s, i) => s + (+i.qty || 0) * raRow(q, i).rate * (1 - (+i.disc || 0) / 100), 0);
  const value = afterItem * (1 - (+q.disc || 0) / 100);
  return { cost, gross, value, margin: value ? (value - cost) / value * 100 : 0, n: its.length, idisc: gross - afterItem, nIdisc: its.filter(i => +i.disc > 0).length, odisc: afterItem - value, profit: value - cost };
}
// overrides of the earlier single-estimate helpers so approvals & alerts follow the enquiry's own quotation
function boqCalc() { const q = ENQ('ENQ/26-27/034'); if (!q) return { net: 100, price: 0 }; const c = quoteCalc(q); return { net: c.margin, price: c.value, direct: c.cost, oh: 0, cost: c.cost, gross: c.margin }; }
function approvalRole(a) { if (a.kind === 'quote') { const q = ENQ(a.ref); return q && quoteCalc(q).margin < S.doa.minMargin ? 'MD' : 'Project Planning Head'; } if (a.kind === 'margin') return boqCalc().net < S.doa.minMargin ? 'MD' : 'Project Planning Head'; return a.role; }

/* ---------- seed ---------- */
function seedPre(S) {
  S.rateP = { ...RATE_DEFAULT };
  const it = (no, desc, unit, qty, drgQty, chk, drg, mat, lab, h, lift, extra) => Object.assign({ no, desc, unit, qty, drgQty, chk, drg, mat: mat || 0, lab: lab || 0, h: h || 0, lift: !!lift, remark: '' }, extra || {});
  const E = id => S.enquiries.find(q => q.id === id);
  S.enquiries.forEach(q => { q.docs = []; q.items = []; q.queries = []; q.mails = []; q.log = []; q.rp = { ...S.rateP }; q.disc = 0; q.email = 'projects@' + q.client.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14) + '.example'; });
  const docs = (q, boq, drgs, on) => { q.docs.push({ type: 'BOQ', name: boq, rev: 'R0', on, by: 'N. Agrawal', size: '84 KB' }); drgs.forEach(([n, r]) => q.docs.push({ type: 'Drawing', name: n, rev: r, on, by: 'N. Agrawal', size: '1.2 MB' })); };
  // 037 – BOQ vs drawing check in progress
  let q = E('ENQ/26-27/037'); q.stg = 2; docs(q, 'Rathi_Textiles_BOQ_R0.xlsx', [['GA-01 General arrangement', 'R0'], ['STR-02 Foundation & structure', 'R0'], ['ETP-03 Effluent treatment plant', 'R1'], ['SITE-04 Site plan', 'R0']], '2026-11-11');
  q.items = [it('1', 'Earthwork excavation in all soils incl. disposal', 'm³', 2400, 2400, 'OK', 'STR-02'), it('2', 'PCC M10 below footings', 'm³', 140, 152, 'Qty mismatch', 'STR-02'), it('3', 'RCC M25 footings & pedestals', 'm³', 610, 610, 'OK', 'STR-02'), it('4', 'TMT Fe500D reinforcement', 'MT', 68, 68, 'OK', 'STR-02'), it('5', 'PEB shed structure incl. erection', 'MT', 180, null, 'Pending', 'GA-01'), it('6', 'Colour-coated roof sheeting 0.5 mm', 'm²', 5600, 5600, 'OK', 'GA-01'), it('7', 'RCC M30 ETP tanks incl. waterproofing', 'm³', 220, null, 'Pending', 'ETP-03'), it('8', 'Trimix flooring 150 mm M25', 'm²', 5200, 5200, 'OK', 'GA-01'), it('8A', 'Plinth protection & apron (shown in drawing, not in BOQ)', 'm²', 0, 640, 'Missing in BOQ', 'SITE-04'), it('9', 'Boundary wall 2.4 m high', 'rm', 420, null, 'Not in drawing', '—')];
  q.queries = [{ id: 'Q1', item: '2', q: 'PCC M10 below footings: BOQ 140 m³ vs 152 m³ as per STR-02 R0. Please confirm the quantity to be quoted.', status: 'Open', raised: '2026-11-13 12:10' }];
  q.log = [{ at: '2026-11-13 12:10', by: 'N. Agrawal (PM – Commercial)', what: 'BOQ vs drawing check started; 1 query drafted' }, { at: '2026-11-11 16:30', by: 'N. Agrawal (PM – Commercial)', what: 'BOQ and 4 drawings received' }];
  // 036 – documents received, check not started
  q = E('ENQ/26-27/036'); q.stg = 1; docs(q, 'SVM_Auditorium_BOQ.xlsx', [['A-101 Auditorium plan', 'R0'], ['A-102 Sections', 'R0']], '2026-11-08');
  q.items = [it('1', 'Excavation for foundations', 'm³', 900, null, 'Pending', ''), it('2', 'RCC M25 footings & columns', 'm³', 420, null, 'Pending', ''), it('3', 'Long-span steel roof truss', 'MT', 46, null, 'Pending', ''), it('4', 'Acoustic false ceiling', 'm²', 1400, null, 'Pending', ''), it('5', 'Stepped seating RCC', 'm³', 85, null, 'Pending', ''), it('6', 'Sports hall wooden flooring', 'm²', 980, null, 'Pending', '')];
  q.log = [{ at: '2026-11-08 11:00', by: 'N. Agrawal (PM – Commercial)', what: 'BOQ and 2 of 3 drawings received (structural drawing awaited)' }];
  // 034 – rate analysis done, quotation awaiting MD approval (below margin)
  q = E('ENQ/26-27/034'); q.stg = 6; q.rp.op = 12; docs(q, 'NCC_ColdStorage_BOQ_R1.xlsx', [['CS-01 Layout', 'R1'], ['CS-02 PEB GA', 'R0'], ['CS-03 Insulation details', 'R0']], '2026-10-22');
  const hmap = { '3.01': 9, '3.02': 9 };
  q.items = S.boq.items.map(r => it(r[0], r[1], r[2], r[3], r[3], 'OK', 'CS-01', r[4] + r[6], r[5], hmap[r[0]] || 0, !!hmap[r[0]] || /RCC|reinforcement/i.test(r[1])));
  q.items[4].h = 6; q.items[3].h = 3;
  q.queries = [{ id: 'Q1', item: '3.02', q: 'PUF panel thickness: BOQ 100 mm vs 80 mm in CS-03. Please confirm.', status: 'Answered', raised: '2026-10-24 11:20', sentAt: '2026-10-24 11:45', reply: '100 mm confirmed for cold rooms.', repliedAt: '2026-10-27 15:10' }, { id: 'Q2', item: '5.02', q: 'Refrigeration & ammonia piping – confirm it is in our scope or by client nominated vendor.', status: 'Answered', raised: '2026-10-24 11:20', sentAt: '2026-10-24 11:45', reply: 'In your scope as provisional sum.', repliedAt: '2026-10-28 10:05' }];
  q.mails = [{ at: '2026-10-24 11:45', to: q.email, subj: 'Queries on BOQ – Cold storage 4,000 MT (ENQ/26-27/034)', n: 2 }];
  q.boqFinal = { at: '2026-10-30 17:20', by: 'S. Bhoyar (Project Planning Head)' };
  q.quotePrep = '2026-11-13 11:40';
  q.log = [{ at: '2026-11-13 11:40', by: 'N. Agrawal (PM – Commercial)', what: 'Rate analysis complete; quotation sent for approval (AP-1047)' }, { at: '2026-10-30 17:20', by: 'S. Bhoyar (Project Planning Head)', what: 'BOQ finalised (approved)' }, { at: '2026-10-24 11:45', by: 'N. Agrawal (PM – Commercial)', what: 'Query mail sent to client (2 queries)' }, { at: '2026-10-22 10:15', by: 'N. Agrawal (PM – Commercial)', what: 'BOQ R1 and 3 drawings received' }];
  const ap = S.approvals.find(a => a.id === 'AP-1047'); if (ap) { ap.kind = 'quote'; ap.ref = 'ENQ/26-27/034'; ap.t = 'Quotation approval – Nagpur Cold Chain cold storage (ENQ/26-27/034)'; ap.rule = 'Rate analysis & quotation: net margin below DOA minimum → MD; otherwise Project Planning Head'; }
  // 031 – submitted, under negotiation
  q = E('ENQ/26-27/031'); q.stg = 7; docs(q, 'LMMT_OPD_BOQ.xlsx', [['OPD-A1 Plans', 'R0'], ['OPD-S1 Structure', 'R0']], '2026-10-09');
  q.items = [it('1', 'Excavation & PCC', 'm³', 1800, 1800, 'OK', 'OPD-S1', 320, 140, 0, false), it('2', 'RCC M30 frame incl. shuttering', 'm³', 1450, 1450, 'OK', 'OPD-S1', 6200, 1450, 6, true), it('3', 'TMT reinforcement', 'MT', 175, 175, 'OK', 'OPD-S1', 61500, 7200, 6, true), it('4', 'AAC block masonry', 'm³', 820, 820, 'OK', 'OPD-A1', 5100, 1150, 6, true), it('5', 'Plaster internal & external', 'm²', 21000, 21000, 'OK', 'OPD-A1', 120, 135, 6, true), it('6', 'Flooring, doors, paint & MEP (provisional)', 'LS', 1, 1, 'OK', 'OPD-A1', 21000000, 4200000, 0, false)];
  q.rp.op = 15; q.disc = 3; q.boqFinal = { at: '2026-10-14 16:00', by: 'S. Bhoyar (Project Planning Head)' }; q.quoteAppr = { at: '2026-10-17 18:10', by: 'S. Bhoyar' }; q.submitted = '2026-10-19 12:30'; q.rev = 1;
  q.log = [{ at: '2026-10-27 17:00', by: 'N. Agrawal (PM – Commercial)', what: 'Revised quotation R1 submitted (3% discount after negotiation)' }, { at: '2026-10-19 12:30', by: 'N. Agrawal (PM – Commercial)', what: 'Quotation R0 submitted to client' }];
  E('ENQ/26-27/028').stg = 7; E('ENQ/26-27/028').lost = 'Price – competitor 8% lower';
  E('ENQ/26-27/025').stg = 8; E('ENQ/26-27/025').won = { wo: 'KAL/WO/112', on: '2026-09-11' };
  q = E('ENQ/26-27/025'); docs(q, 'KAL_Parking_BOQ.xlsx', [['P-01 Parking layout', 'R0']], '2026-08-29'); q.items = [it('1', 'WMM & GSB sub-base', 'm³', 1200, 1200, 'OK', 'P-01', 1650, 320), it('2', 'PQC M40 paving 250 mm', 'm²', 4200, 4200, 'OK', 'P-01', 1280, 260), it('3', 'Weighbridge pit RCC', 'm³', 60, 60, 'OK', 'P-01', 6400, 1500)]; q.rp.op = 14; q.boqFinal = { at: '2026-09-02 12:00', by: 'S. Bhoyar' }; q.quoteAppr = { at: '2026-09-05 10:00', by: 'S. Bhoyar' }; q.submitted = '2026-09-05 16:00';

  /* contract BOQs (final quotations) linked to WBS for live EPC projects */
  S.contracts = {};
  const mk = (pid, quoteNo, value, rows, opening, mobAdvPct, advRecPct) => {
    const w = S.wbs[pid]; const items = rows.map(([wbs, desc, unit, mul, base, extra]) => { const el = w.els.find(x => x.c === wbs); const qty = unit === 'LS' ? 1 : Math.round((el ? el.qty : 1) * mul); return { wbs, desc, unit, qty, base, vo: !!extra }; });
    const baseSum = items.filter(i => !i.vo).reduce((s, i) => s + i.qty * i.base, 0); const f = value / baseSum;
    items.forEach((i, k) => { i.no = String(k + 1).padStart(2, '0'); i.rate = i.vo ? i.base : Math.round(i.base * f * (i.unit === 'LS' ? 1 : 1)); delete i.base; });
    S.contracts[pid] = { pid, quoteNo, value, items, gst: 18, retention: 5, tds: 2, mobAdv: Math.round(value * mobAdvPct / 100), advRecPct, advRecovered: Math.round(value * mobAdvPct / 100 * 0.55), opening: opening, openingNote: 'Billed up to ' + fd(opening) + ' in earlier RA bills' };
  };
  mk('P1', 'Q-25-112-R2', 184000000, [['1.3', 'Mobilization, site establishment & temporary works', 'LS', 1, 2500000], ['2.1', 'Earthwork excavation in all soils incl. disposal', 'm³', 1, 260], ['2.1', 'PCC M10 below foundations', 'm³', 0.06, 5200], ['2.2', 'RCC M30 raft & footings', 'm³', 1, 7600], ['2.2', 'Reinforcement Fe500D – foundations', 'MT', 0.11, 72000], ['2.3', 'RCC M30 plinth beams & basement walls', 'm³', 1, 8200], ['3.1', 'RCC M30 columns, beams & slabs', 'm³', 1, 8400], ['3.1', 'Reinforcement Fe500D – superstructure', 'MT', 0.118, 72000], ['3.1', 'Shuttering for RCC incl. props & staging', 'm²', 6.5, 520], ['3.2', 'RCC staircase & lift core incl. shuttering', 'm³', 1, 11500], ['3.3', 'Modular OT civil & service provisions (VO/MG2601/06)', 'LS', 1, 4420000, 1], ['4.1', 'AAC block masonry 200 mm', 'm³', 1, 6900], ['4.2', 'Internal plaster 12 mm', 'm²', 1, 310], ['4.3', 'External plaster 20 mm, two coats', 'm²', 1, 420], ['5.1', 'Electrical conduiting & wiring', 'rm', 1, 260], ['5.2', 'Plumbing & drainage', 'rm', 1, 640], ['5.3', 'Medical gas, HVAC & fire fighting (provisional)', 'LS', 1, 26000000], ['6.1', 'Vitrified / anti-skid flooring', 'm²', 1, 1650], ['6.2', 'Doors, windows & joinery', 'nos', 1, 24000], ['6.3', 'Painting – internal & external', 'm²', 1, 140], ['7.1', 'Roads, paving & storm drainage', 'm²', 1, 1350], ['8.1', 'Testing & commissioning', 'LS', 1, 1200000], ['8.2', 'Snagging, as-built & handover documentation', 'LS', 1, 600000]], '2026-10-31', 10, 10);
  mk('P3', 'Q-26-019-R1', 92000000, [['1.1', 'Mobilization & survey', 'LS', 1, 900000], ['2.1', 'Excavation & RCC footings', 'm³', 1, 9800], ['2.2', 'Pedestals incl. anchor bolts', 'nos', 1, 52000], ['3.1', 'PEB structure supply', 'MT', 1, 98000], ['3.2', 'PEB erection', 'MT', 1, 14000], ['3.3', 'Roof & wall cladding', 'm²', 1, 1450], ['4.1', 'Admin block RCC frame (G+2)', 'm³', 1, 11800], ['4.2', 'Admin block masonry & finishes', 'm²', 1, 2900], ['4.3', 'Mezzanine floor – admin block (VO/MG2604/02)', 'm³', 1, 38500, 1], ['5.1', 'FM2 trimix flooring', 'm²', 1, 1350], ['6.1', 'Electrical & lighting', 'LS', 1, 5200000], ['6.2', 'Fire fighting', 'LS', 1, 2600000], ['7.1', 'Docks, roads & drainage', 'm²', 1, 1150], ['8.1', 'Snagging & handover', 'LS', 1, 600000]], '2026-10-31', 10, 10);
  mk('P4', 'Q-26-007-R1', 21000000, [['1.1', 'Demolition & site preparation', 'LS', 1, 450000], ['2.1', 'Gypsum & glass partitions', 'm²', 1, 1450], ['2.2', 'False ceiling', 'm²', 1, 210], ['3.1', 'Electrical & data points', 'pts', 1, 2100], ['3.2', 'HVAC', 'LS', 1, 2900000], ['4.1', 'Flooring', 'm²', 1, 220], ['4.2', 'Joinery & storage', 'nos', 1, 14500], ['5.1', 'Workstations & furniture installation', 'nos', 1, 11500], ['6.1', 'Snag rectification', 'nos', 1, 2500], ['6.2', 'Handover file & sign-off', 'LS', 1, 150000]], '2026-10-31', 0, 0);
  S.raBills = [];
}

/* ---------- contract helpers ---------- */
const elOf = (pid, c) => S.wbs[pid] && S.wbs[pid].els.find(x => x.c === c);
function itemPct(pid, it, date) { const el = elOf(pid, it.wbs); if (!el) return 0; return wbsElPct(S, pid, el, date); }
const itemQtyAt = (pid, it, date) => it.qty * itemPct(pid, it, date) / 100;
const workValueAt = (pid, date) => { const c = S.contracts[pid]; return c ? c.items.reduce((s, it) => s + itemQtyAt(pid, it, date) * it.rate, 0) : 0; };
function billedQty(pid, idx, excludeId) { const c = S.contracts[pid]; const it = c.items[idx]; const op = itemQtyAt(pid, it, c.opening); return op + S.raBills.filter(b => b.pid === pid && b.status !== 'Draft' && b.id !== excludeId).reduce((s, b) => s + ((b.lines.find(l => l.i === idx) || {}).qty || 0), 0); }
function lastBilledTo(pid) { const bs = S.raBills.filter(b => b.pid === pid && b.status !== 'Draft').map(b => b.to).sort(); return bs.length ? bs[bs.length - 1] : S.contracts[pid].opening; }
function nextBillNo(pid) { const nums = S.clientBills.filter(b => b.pid === pid).map(b => +(String(b.id).match(/\d+/) || [0])[0]).concat(S.raBills.filter(b => b.pid === pid).map(b => +b.no.slice(3))); return 'RA-' + String(Math.max(0, ...nums) + 1).padStart(2, '0'); }
function billTotals(b) {
  const c = S.contracts[b.pid]; const gross = b.lines.reduce((s, l) => s + l.qty * c.items[l.i].rate, 0);
  const gst = gross * c.gst / 100, ret = gross * c.retention / 100, advLeft = Math.max(0, c.mobAdv - c.advRecovered - S.raBills.filter(x => x.pid === b.pid && x.status !== 'Draft' && x.id !== b.id).reduce((s, x) => s + (x.adv || 0), 0));
  const adv = Math.min(advLeft, gross * c.advRecPct / 100), tds = gross * c.tds / 100;
  return { gross, gst, ret, adv, tds, invoice: gross + gst, net: gross + gst - ret - adv - tds };
}
function computeLines(pid, from, to) { const c = S.contracts[pid]; const dFrom = addDays(from, -1); return c.items.map((it, i) => { const auto = Math.max(0, itemQtyAt(pid, it, to) - itemQtyAt(pid, it, dFrom)); return { i, auto: +auto.toFixed(it.unit === 'MT' ? 3 : 2), qty: +auto.toFixed(it.unit === 'MT' ? 3 : 2), reason: '' }; }).filter(l => l.qty > 0); }

/* ---------- pre-construction: enquiry register (EPC) ---------- */
const STG_TONE = i => i >= 7 ? 'good' : i >= 5 ? 'info' : i >= 2 ? 'warn' : '';
const enqMini = q => `<div class="minilife" style="width:126px">${ENQ_STAGES.map((s, i) => `<i class="${q.lost && i === q.stg ? '' : i < q.stg || (i === q.stg && q.stg === 8) ? 'd' : i === q.stg ? 'c' : ''}" ${q.lost && i === q.stg ? 'style="background:var(--bad)"' : ''}></i>`).join('')}</div>`;
V.precon = () => {
  if (S.ent === 'INH') return preconINH();
  const qs = S.enquiries.map(enqInit); const won = qs.filter(x => x.won).length, lost = qs.filter(x => x.lost).length;
  const quoted = qs.filter(x => x.stg >= 7 && !x.lost);
  return head('Pre-construction', 'Enquiry → BOQ & drawings → BOQ vs drawing check → client queries → BOQ finalised → rate analysis → quotation approval → submission → won, then the project and its WBS are created and the quoted BOQ is linked to the WBS for billing.', `<button class="btn pri" data-act="newEnq">+ New enquiry</button>`) +
    `<div class="chain" style="grid-template-columns:repeat(9,minmax(0,1fr))">${ENQ_STAGES.map((s, i) => `<div class="lnk" style="cursor:default"><span class="code">${String(i + 1).padStart(2, '0')}</span><b>${e(s)}</b><span>${qs.filter(x => x.stg === i && !x.lost).length}</span></div>`).join('')}</div>` +
    `<div class="kpis">${kpi('Enquiries this year', qs.filter(x => String(x.id).startsWith('ENQ/' + fyOf(TODAY) + '/')).length, 'ENQ/' + fyOf(TODAY) + ' series')}${kpi('Quoted value', inr(quoted.reduce((s, x) => s + quoteCalc(x).value, 0)), quoted.length + ' quotations')}${kpi('Win rate', pct(won / ((won + lost) || 1) * 100), won + ' won · ' + lost + ' lost')}${kpi('Open client queries', qs.reduce((s, x) => s + x.queries.filter(y => y.status !== 'Answered').length, 0), 'awaiting reply', 'warn')}${kpi('Past target quote date', qs.filter(x => x.stg < 7 && !x.lost && x.target < TODAY).length, 'shown in red', 'bad')}</div>` +
    card('Enquiry & Quotation Register ' + code('D-01'), table([
      { t: 'Enquiry', f: x => `<span class="code">${x.id}</span><div class="sm muted">${fds(x.date)} · ${e(x.source)}</div>` },
      { t: 'Client / work', f: x => `<b>${e(x.client)}</b><div class="sm muted">${e(x.work)} · ${e(x.loc)}</div>` },
      { t: 'Stage', f: x => `${enqMini(x)}<div class="sm" style="margin-top:3px">${String(x.stg + 1).padStart(2, '0')} ${e(enqStatus(x))}</div>` },
      { t: 'BOQ check', f: x => x.items.length ? `<span class="sm">${x.items.filter(i => i.chk === 'OK' || i.chk === 'OK (revised)').length}/${x.items.length} OK${x.items.some(i => !/OK|Pending/.test(i.chk)) ? ' · <b style="color:var(--warn)">' + x.items.filter(i => !/OK|Pending/.test(i.chk)).length + ' exceptions</b>' : ''}</span>` : '<span class="muted sm">No BOQ yet</span>' },
      { t: 'Queries', f: x => x.queries.length ? `${x.queries.filter(y => y.status !== 'Answered').length} open / ${x.queries.length}` : '—' },
      { t: 'Target quote', f: x => `<span style="${x.stg < 7 && !x.lost && x.target < TODAY ? 'color:var(--bad);font-weight:600' : ''}">${fds(x.target)}</span>` },
      { t: 'Quotation', num: 1, f: x => x.stg >= 6 && x.items.length ? inr(quoteCalc(x).value) + `<div class="sm muted">margin ${quoteCalc(x).margin.toFixed(1)}%</div>` : inr(x.value) + '<div class="sm muted">indicative</div>' },
      { t: 'Status', f: x => pill(x.lost ? 'Lost' : x.won ? 'Won ' + x.won.wo : enqStatus(x), x.lost ? 'bad' : x.won ? 'good' : STG_TONE(x.stg)) },
    ], qs, { click: x => `data-href="#enq-${enqKey(x)}"` }), '<span class="sm muted">Click an enquiry to open its workspace</span>', true);
};

/* ---------- enquiry workspace ---------- */
const ENQ_TABS = [['docs', 'Documents & approvals'], ['check', 'BOQ vs drawing check'], ['queries', 'Client queries & mail'], ['rate', 'Rate analysis'], ['quote', 'Quotation'], ['contract', 'Project & WBS link']];
function enqDefaultTab(q) { return q.stg >= 8 ? 'contract' : q.stg >= 6 ? 'quote' : q.stg === 5 ? 'rate' : q.stg >= 3 ? 'queries' : q.stg === 2 ? 'check' : 'docs'; }
V.enq = k => {
  const q = enqByKey(k); if (!q) return '<div class="empty">Enquiry not found.</div>'; enqInit(q);
  const tab = (S.enqTab && S.enqTab[k]) || enqDefaultTab(q); const lock = q.stg >= 4;
  const pendAp = S.approvals.find(a => a.ref === q.id && a.status === 'Pending');
  const next = enqNextAction(q, pendAp);
  return head(`${e(q.client)} — ${e(q.work)}`, `<span class="code">${q.id}</span> · received ${fd(q.date)} · ${e(q.source)} · ${e(q.loc)} · target quote ${fd(q.target)} · contact ${e(q.contact)}`, `<a class="btn" href="#precon">← Register</a>`) +
    `<div class="estepper">${ENQ_STAGES.map((s, i) => `<div class="es ${i < q.stg || (q.stg === 8 && i === 8) ? 'done' : i === q.stg ? (q.lost ? 'lost' : 'cur') : ''}"><span>${String(i + 1).padStart(2, '0')}</span>${e(s)}</div>`).join('')}</div>` +
    (() => { const own = next.owner || STG_OWNER[q.stg]; let btn = next.btn || '';  return `<div class="nextbar ${q.lost ? 'lost' : next.appr ? 'appr' : ''}"><div><span class="code">NEXT STEP · ${next.appr ? 'APPROVER' : 'OWNER'}: ${e(own).toUpperCase()} (${e(PEOPLE[own] || '')}) · YOU ARE ${e(S.role).toUpperCase()}</span><b>${next.t}</b><span class="sm">${next.d}</span>${next.appr ? '' : retNote(q)}</div><div class="row">${btn}</div></div>`; })() +
    `<div class="tabs">${ENQ_TABS.map(([t, l]) => `<button class="${tab === t ? 'on' : ''}" data-act="enqTab" data-k="${k}" data-v="${t}">${l}</button>`).join('')}</div>` + enqTabBody(q, tab, lock);
};
function enqNextAction(q, pendAp) {
  const k = enqKey(q);
  if (q.lost) return { t: 'Lost', d: e(q.lost) };
  if (pendAp) return { appr: 1, owner: approvalRole(pendAp), t: `Awaiting approval — ${approvalRole(pendAp)} (${PEOPLE[approvalRole(pendAp)]}) · ${pendAp.id}`, d: `${e(pendAp.t)}<br>Requested ${fdt(apAt(pendAp))} by ${e(pendAp.from)} · target ${fd(apDue(pendAp))}`, btn: dueChip(apDue(pendAp)) + apButtons(pendAp) };
  const B = (act, label, pri = 1) => `<button class="btn ${pri ? 'pri' : ''}" data-act="${act}" data-k="${k}">${label}</button>`;
  switch (q.stg) {
    case 0: return { t: 'Receive the client BOQ', d: 'Upload the client BOQ (Excel / CSV is imported item by item).', btn: B('enqTabGo', 'Upload BOQ') };
    case 1: return { t: 'Start the BOQ vs drawing check', d: `${q.items.length} BOQ items imported. Enter the drawing quantity for each item by hand and mark the check.`, btn: B('enqAdv', 'Start check →') };
    case 2: { const p = q.items.filter(i => i.chk === 'Pending').length; return { t: 'Check every BOQ item against the drawings', d: p ? `${p} item(s) still pending. Mark each OK, qty mismatch, not in drawing, or add items missing from the BOQ.` : 'All items checked.', btn: p ? '' : B('enqAdv', q.items.some(i => !/OK/.test(i.chk)) ? 'Raise client queries →' : 'Send BOQ for finalisation →') }; }
    case 3: { const o = q.queries.filter(x => x.status !== 'Answered').length; return { t: 'Resolve client queries', d: o ? `${o} quer${o > 1 ? 'ies' : 'y'} open — mail them to the client and record the replies.` : 'All queries answered. The BOQ can be finalised.', btn: o ? B('enqTabGoQ', 'Compose query mail', 1) : B('boqFinal', 'Send BOQ for finalisation approval →') }; }
    case 4: return { t: 'Send the BOQ for finalisation', d: 'The Project Planning Head approves the final BOQ before rates are worked out.', btn: B('boqFinal', 'Send BOQ for finalisation approval →') };
    case 5: { const miss = q.items.filter(i => !(i.an && anCalc(i.an).rate > 0)).length; return { t: miss ? 'Prepare the rate analysis' : 'Submit the rate analysis for approval', d: miss ? `${miss} item(s) still need a rate analysis (choose a standard analysis or set up a custom sheet).` : `All ${q.items.length} items priced. The Project Planning Head approves the rates; the quotation is then prepared from them.`, btn: (miss ? B('enqTabGoR', 'Open rate analysis', 0) : '') + B('rateSubmit', 'Submit rate analysis for approval →') }; }
    case 6: return q.quoteAppr ? { t: 'Submit the approved quotation to the client', d: `Quotation ${inr(quoteCalc(q).value)} approved ${fdt(q.quoteAppr.at)}.`, btn: B('quoteSubmit', 'Submit to client →') } : { t: 'Send the quotation for approval', d: `Net margin ${quoteCalc(q).margin.toFixed(1)}% → ${quoteCalc(q).margin < S.doa.minMargin ? 'MD (below ' + S.doa.minMargin + '% minimum)' : 'Project Planning Head'}.`, btn: B('quoteAppr', 'Send for approval →') };
    case 7: return { t: 'Follow up and record the result', d: `Submitted ${fdt(q.submitted)}${q.rev ? ' · revision R' + q.rev : ''}. Follow up every 7 days.`, btn: B('enqWon', 'Mark won', 1) + B('enqLost', 'Mark lost', 0) + B('quoteRev', 'Record revised quotation', 0) };
    case 8: return q.pid ? { t: 'Project created and BOQ linked to WBS', d: `Project ${e(P(q.pid).code)} — progress from the DPR now drives billing.`, btn: `<a class="btn pri" href="#project-${q.pid.toLowerCase()}">Open project</a>` } : { t: 'Create the project and link the BOQ to its WBS', d: `Won — WO ${e(q.won.wo)} on ${fd(q.won.on)}.`, btn: B('enqTabGoC', 'Create project →') };
  }
  return { t: '', d: '' };
}
function enqTabBody(q, tab, lock) {
  const k = enqKey(q);
  if (tab === 'docs') return `<div class="grid g21">${card('Documents received', `${table([{ t: 'Type', f: d => pill(d.type, d.type === 'BOQ' ? 'info' : '') }, { t: 'File', f: d => `<b>${e(d.name)}</b>` }, { t: 'Rev', k: 'rev' }, { t: 'Received', f: d => fds(d.on) }, { t: 'By', k: 'by' }, { t: 'Size', k: 'size' }], q.docs, { empty: 'No documents yet.' })}
      <div style="padding:14px 16px"><label class="upl" for="up-boq-${k}"><input type="file" id="up-boq-${k}" data-up="boq" data-k="${k}" accept=".xlsx,.xls,.csv"><span>📑 Upload client BOQ</span><small>Excel or CSV — items are imported (Item, Description, Unit, Qty). Drawing quantities are entered by hand in the BOQ check.</small></label></div>`, '', true)}
      ${card('Stage log', `<div class="timeline">${q.log.map(l => `<div class="tl"><b>${fdt(l.at)}</b><span>${e(l.what)}</span><small>${e(l.by)}</small></div>`).join('') || '<div class="empty">No activity yet.</div>'}</div>`)}</div>`;
  if (tab === 'check') {
    const cnt = s => q.items.filter(i => i.chk === s).length;
    return `<div class="kpis">${kpi('BOQ items', q.items.length, 'drawing qty entered by hand')}${kpi('Checked OK', cnt('OK') + cnt('OK (revised)'), 'qty matches drawing', 'good')}${kpi('Qty mismatch', cnt('Qty mismatch'), 'BOQ ≠ drawing', cnt('Qty mismatch') ? 'warn' : '')}${kpi('Missing in BOQ', cnt('Missing in BOQ'), 'shown in drawing only', cnt('Missing in BOQ') ? 'bad' : '')}${kpi('Not in drawing', cnt('Not in drawing'), 'BOQ item without drawing', cnt('Not in drawing') ? 'warn' : '')}${kpi('Pending', cnt('Pending'), 'to be checked', cnt('Pending') ? 'warn' : 'good')}</div>` +
      card('BOQ vs drawing check — no item may be missed', boqScroll(table([
        { t: 'Item', f: i => `<b>${e(i.no)}</b>` }, { t: 'Description', f: i => `${e(i.desc)}` }, { t: 'Unit', k: 'unit' },
        { t: 'BOQ qty', num: 1, f: i => (+i.qty).toLocaleString('en-IN') },
        { t: 'Drawing ref', f: (i, x) => lock ? e(i.drg) : `<input type="text" value="${e(i.drg || '')}" data-qi="${k}|${q.items.indexOf(i)}|drg" style="width:80px" aria-label="Drawing ref">` },
        { t: 'Drawing qty', num: 1, f: i => lock ? (i.drgQty ?? '—') : `<input type="number" step="any" value="${i.drgQty ?? ''}" data-qi="${k}|${q.items.indexOf(i)}|drgQty" style="width:90px" aria-label="Drawing quantity">` },
        { t: 'Diff', num: 1, f: i => i.drgQty != null && i.qty ? (() => { const d = (i.drgQty - i.qty) / (i.qty || 1) * 100; return `<span style="color:${Math.abs(d) > 2 ? 'var(--bad)' : 'inherit'}">${d >= 0 ? '+' : ''}${d.toFixed(1)}%</span>`; })() : '' },
        { t: 'Check', f: i => lock ? pill(i.chk, /OK/.test(i.chk) ? 'good' : i.chk === 'Pending' ? '' : 'warn') : `<select data-qi="${k}|${q.items.indexOf(i)}|chk" aria-label="Check status">${['Pending', 'OK', 'Qty mismatch', 'Not in drawing', 'Missing in BOQ', 'OK (revised)'].map(s => `<option ${s === i.chk ? 'selected' : ''}>${s}</option>`).join('')}</select>` },
        { t: 'Remark', f: i => lock ? e(i.remark || '') : `<input type="text" value="${e(i.remark || '')}" data-qi="${k}|${q.items.indexOf(i)}|remark" aria-label="Remark">` },
        { t: 'Client query', f: i => qBtn(q, i, lock) },
      ], q.items, { empty: 'Upload the client BOQ first.' })), lock ? pill('BOQ finalised ' + (q.boqFinal ? fdt(q.boqFinal.at) : '') + ' — locked', 'good') : `<button class="btn sm" data-act="autoChk" data-k="${k}">Auto-check quantities (±2%)</button><button class="btn sm" data-act="addMissing" data-k="${k}">+ Item in drawing, missing in BOQ</button><button class="btn sm pri" data-act="raiseQ" data-k="${k}">Raise queries for exceptions</button>`, true);
  }
  if (tab === 'queries') {
    const open = q.queries.filter(x => x.status !== 'Answered');
    const body = `Dear ${q.contact || 'Sir/Madam'},\n\nThank you for enquiry ${q.id} for ${q.work}. While checking the BOQ against the drawings we need your clarification on the following points:\n\n${open.map((x, n) => `${n + 1}. Item ${x.item}: ${x.q}`).join('\n')}\n\nKindly confirm at the earliest so that we can finalise the BOQ and submit our quotation by ${fd(q.target)}.\n\nRegards,\n${PEOPLE['PM – Commercial']}\nPM – Commercial, Matri Globe Turnkey`;
    const subj = `Queries on BOQ – ${q.work} (${q.id})`;
    return `<div class="grid g21">${card('Queries to client', table([{ t: 'No.', f: x => `<b>${x.id}</b>` }, { t: 'Item', k: 'item' }, { t: 'Query', f: x => `<span class="sm">${e(x.q)}</span>${x.reply ? `<div class="sm" style="color:var(--good);margin-top:3px">Reply ${fdt(x.repliedAt)}: ${e(x.reply)}</div>` : ''}` }, { t: 'Raised / sent', f: x => `<span class="code">${fdt(x.raised)}</span>${x.sentAt ? `<div class="code">sent ${fdt(x.sentAt)}</div>` : ''}` }, { t: 'Status', f: x => pill(x.status, x.status === 'Answered' ? 'good' : x.status === 'Sent' ? 'info' : 'warn') }, { t: '', f: x => x.status !== 'Answered' ? `<button class="btn sm" data-act="qReply" data-k="${k}" data-id="${x.id}">Record reply</button>` : '' }], q.queries, { empty: 'No queries — all BOQ items matched the drawings.' }), `<button class="btn sm" data-act="addQ" data-k="${k}">+ Query</button>`, true)}
      ${card('Query mail to client', open.length ? `<div class="stack"><dl class="kv"><dt>To</dt><dd><input type="text" id="mailto-${k}" value="${e(q.email || '')}" data-qe="${k}" style="width:100%" aria-label="Client email"></dd><dt>Subject</dt><dd>${e(subj)}</dd></dl><textarea id="mailbody-${k}" style="min-height:220px;font-size:12.5px" aria-label="Mail body">${e(body)}</textarea><div class="row"><button class="btn" data-act="copyMail" data-k="${k}">Copy mail</button><a class="btn" href="mailto:${encodeURIComponent(q.email || '')}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}" target="_blank" rel="noopener">Open in mail app</a><button class="btn pri" data-act="mailSent" data-k="${k}">Mark as sent</button></div><span class="sm muted">Send from your mail, then click "Mark as sent" — the date and time are logged against every query.</span></div>` : '<div class="empty">No open queries.</div>')}</div>` +
      card('Mail log', table([{ t: 'Sent', f: m => `<span class="code">${fdt(m.at)}</span>` }, { t: 'To', k: 'to' }, { t: 'Subject', k: 'subj' }, { t: 'Queries', num: 1, k: 'n' }], q.mails, { empty: 'No mail sent yet.' }), '', true);
  }
  if (tab === 'rate') {
    const r = q.rp; const ed = !(q.stg >= 7 || q.quoteAppr) && q.stg >= 5 && canEditCom();
    const P_ = (f, l, h) => `<div class="f"><label for="rp-${k}-${f}">${l}</label>${ed ? `<input id="rp-${k}-${f}" type="number" step="0.25" value="${r[f]}" data-rp="${k}|${f}">` : `<b>${r[f]}</b>`}<span class="hint">${h}</span></div>`;
    return (q.stg < 5 ? rule('<b>Rate analysis opens after the BOQ is finalised.</b> Rates can be drafted, but quoting only starts at stage 06.') : '') +
      card('Rate analysis parameters (set by PM – Commercial)', `<div class="form" style="grid-template-columns:repeat(6,minmax(0,1fr))">${P_('wastage', 'Wastage % of material', 'Standard 2%')}${P_('lift', 'Lifting % of labour', 'per height step')}${P_('step', 'Height step (m)', '10% every 3 m')}${P_('admin', 'Admin / staging % on (material + labour)', 'site overheads')}${P_('pf', 'PF + ESIC % on labour', 'PF 12% + ESIC 3.25%')}${P_('op', 'Overheads & profit %', 'on cost')}</div>
      <div class="rule" style="margin-top:12px"><b>Formulas per unit:</b> Wastage = Material × ${r.wastage}% · Lifting = Labour × ${r.lift}% × ⌊height ÷ ${r.step} m⌋ (only where lifting applies, e.g. shuttering, RCC, masonry above ground) · Admin = (Material + Labour) × ${r.admin}% · PF/ESIC = (Labour + Lifting) × ${r.pf}% · Cost = M + W + L + Lifting + Admin + PF/ESIC · Quoted rate = Cost × (1 + ${r.op}%)</div>`) +
      card('Rate analysis per BOQ item', table([
        { t: 'Item', f: i => `<b>${e(i.no)}</b>` }, { t: 'Description', f: i => `<span class="sm">${e(i.desc)}</span>` }, { t: 'Unit', k: 'unit' }, { t: 'Qty', num: 1, f: i => (+i.qty).toLocaleString('en-IN') },
        { t: 'Material ₹', num: 1, f: i => ed ? `<input type="number" step="any" value="${i.mat}" data-qi="${k}|${q.items.indexOf(i)}|mat" style="width:96px" aria-label="Material rate">` : inrFull(i.mat) },
        { t: 'Wastage', num: 1, f: i => inrFull(raRow(q, i).W) },
        { t: 'Labour ₹', num: 1, f: i => ed ? `<input type="number" step="any" value="${i.lab}" data-qi="${k}|${q.items.indexOf(i)}|lab" style="width:86px" aria-label="Labour rate">` : inrFull(i.lab) },
        { t: 'Height m', num: 1, f: i => ed ? `<input type="number" step="0.5" value="${i.h}" data-qi="${k}|${q.items.indexOf(i)}|h" style="width:56px" aria-label="Height">` : i.h },
        { t: 'Lift?', f: i => ed ? `<input type="checkbox" ${i.lift ? 'checked' : ''} data-qi="${k}|${q.items.indexOf(i)}|lift" aria-label="Lifting applies">` : (i.lift ? 'Yes' : '—') },
        { t: 'Lifting', num: 1, f: i => { const x = raRow(q, i); return x.LIFT ? inrFull(x.LIFT) + `<div class="sm muted">${x.steps}×${r.lift}%</div>` : '—'; } },
        { t: 'Admin', num: 1, f: i => inrFull(raRow(q, i).ADM) }, { t: 'PF/ESIC', num: 1, f: i => inrFull(raRow(q, i).PF) },
        { t: 'Cost / unit', num: 1, f: i => inrFull(raRow(q, i).cost) }, { t: 'Quoted rate', num: 1, f: i => `<b>${inrFull(raRow(q, i).rate)}</b>` },
        { t: 'Amount', num: 1, f: i => `<b>${inr(raRow(q, i).rate * i.qty)}</b>` },
      ], q.items), ed ? `<span class="sm muted">Edits recalculate instantly</span>` : pill(canEditCom() ? 'Locked after quotation approval' : 'Switch role to PM – Commercial to edit', 'info'), true);
  }
  if (tab === 'quote') {
    const c = quoteCalc(q); const ok = c.margin >= S.doa.minMargin;
    return `<div class="kpis">${kpi('Cost (rate analysis)', inr(c.cost), c.n + ' items')}${kpi('Quotation before discount', inr(c.gross), 'profit as per rate analysis')}${kpi('Discounts', inr(c.idisc + c.odisc), (c.nIdisc ? c.nIdisc + ' item' + (c.nIdisc > 1 ? 's' : '') + ' ' + inr(c.idisc) + ' · ' : '') + 'overall ' + (q.disc || 0) + '%')}${kpi('Quotation value', inr(c.value), 'profit ' + inr(c.profit))}${kpi('Net margin', c.margin.toFixed(1) + '%', 'policy ≥ ' + S.doa.minMargin + '%', ok ? 'good' : 'bad')}${kpi('Status', q.quoteAppr ? 'Approved' : 'Draft', q.submitted ? 'submitted ' + fds(q.submitted.slice(0, 10)) : 'not submitted')}</div>` +
      `<div class="grid g21">${card('Quotation (priced BOQ)', table([{ t: 'Item', k: 'no' }, { t: 'Description', k: 'desc' }, { t: 'Unit', k: 'unit' }, { t: 'Qty', num: 1, f: i => (+i.qty).toLocaleString('en-IN') }, { t: 'Rate (analysis) ₹', num: 1, f: i => inrFull(raRow(q, i).rate) }, { t: 'Item disc. %', num: 1, f: i => qDiscEd(q) ? `<input type="number" min="0" max="50" step="0.5" value="${+i.disc || ''}" placeholder="0" data-qid="${k}|${q.items.indexOf(i)}" style="width:64px" aria-label="Discount % on item ${e(i.no)}">` : (+i.disc ? (+i.disc) + '%' : '') }, { t: 'Net rate ₹', num: 1, f: i => `${inrFull(qNetRate(q, i))}${+i.disc || +q.disc ? `<div class="sm muted">−${inrFull(raRow(q, i).rate - qNetRate(q, i))}</div>` : ''}` }, { t: 'Amount', num: 1, f: i => `<b>${inr(qNetRate(q, i) * i.qty)}</b>` }, { t: 'Margin', num: 1, f: i => { const r = qNetRate(q, i), co = raRow(q, i).cost; const m = r ? (r - co) / r * 100 : 0; return `<span style="color:${m < S.doa.minMargin ? 'var(--bad)' : 'inherit'}">${m.toFixed(1)}%</span>`; } }], q.items), `<b>${inr(c.value)}</b>`, true)}
      ${card('Approval & submission', `<div class="stack"><div class="f"><label for="disc-${k}">Negotiated discount %</label><input id="disc-${k}" type="number" step="0.5" value="${q.disc || 0}" data-qd="${k}" ${!qDiscEd(q) ? 'disabled' : ''}><span class="sm muted">${qDiscEd(q) ? 'On top of any item discounts in the table. Locked once the quotation is sent for approval — revise the quotation to change it.' : 'Locked: the quotation is ' + (q.quoteAppr ? 'approved' : enqPend(q, 'quote') ? 'with the approver' : 'closed') + '. Use “Revise quotation” to change discounts.'}</span></div>${rule(ok ? `<b>Within policy.</b> Margin ${c.margin.toFixed(1)}% ≥ ${S.doa.minMargin}% — Project Planning Head approves.` : `<b>Below minimum margin.</b> ${c.margin.toFixed(1)}% < ${S.doa.minMargin}% — MD approval required before the quotation goes out.`)}<dl class="kv"><dt>BOQ finalised</dt><dd>${q.boqFinal ? fdt(q.boqFinal.at) + ' · ' + e(q.boqFinal.by) : '—'}</dd><dt>Rate analysis approved</dt><dd>${q.rateAppr ? fdt(q.rateAppr.at) + ' · ' + e(q.rateAppr.by) : '—'}</dd><dt>Quotation approved</dt><dd>${q.quoteAppr ? fdt(q.quoteAppr.at) + ' · ' + e(q.quoteAppr.by) : '—'}</dd><dt>Submitted</dt><dd>${q.submitted ? fdt(q.submitted) + (q.rev ? ' · R' + q.rev : '') : '—'}</dd><dt>Result</dt><dd>${q.won ? 'Won · WO ' + e(q.won.wo) : q.lost ? 'Lost · ' + e(q.lost) : '—'}</dd></dl>${quoteActs(q)}</div>`)}</div>`;
  }
  if (tab === 'contract') {
    if (!q.won) return card('Project & WBS link', '<div class="empty">Available once the enquiry is won.</div>');
    if (q.pid) return contractCard(q.pid, true);
    const tpls = S.wbsT; const sugg = /PEB|warehouse|shed|cold/i.test(q.work) ? 'T-IND' : /interior|fit-out/i.test(q.work) ? 'T-FIT' : 'T-INST';
    return card('Create the project from this quotation', `<div class="stack">${rule('Creates the project at stage 05 (Contract & Work Order), assigns the WBS template scaled to the size, and links every quoted BOQ item to a WBS element (auto-matched, editable). From then on, DPR progress on each WBS element drives billing.')}<div class="form"><div class="f"><label for="cp-tpl">WBS template</label><select id="cp-tpl">${tpls.map(t => `<option value="${t.id}" ${t.id === sugg ? 'selected' : ''}>${e(t.name)}</option>`).join('')}</select></div><div class="f"><label for="cp-size">Project size (sq ft)</label><input id="cp-size" type="number" value="40000"></div><div class="f"><label for="cp-start">Planned start</label><input id="cp-start" type="date" value="${addDays(TODAY, 14)}"></div><div class="f"><label for="cp-end">Contract completion</label><input id="cp-end" type="date" value="${addDays(TODAY, 240)}"></div></div><div><button class="btn pri" data-act="createProj" data-k="${k}">Create project & link BOQ to WBS</button></div></div>`);
  }
  return '';
}

/* ---------- contract BOQ ↔ WBS card (project page & enquiry) ---------- */
function contractCard(pid, editable) {
  const c = S.contracts[pid]; const p = P(pid); if (!c) return '';
  const w = S.wbs[pid]; const l2 = w ? w.els.filter(x => x.lvl === 2) : [];
  const done = workValueAt(pid, TODAY); const billed = c.items.reduce((s, it, i) => s + billedQty(pid, i) * it.rate, 0); const tot = c.items.reduce((s, it) => s + it.qty * it.rate, 0);
  return card(`Contract BOQ linked to WBS · ${e(c.quoteNo)}`, `<div class="kpis" style="padding:12px 16px 0">${kpi('Contract BOQ value', inr(tot), c.items.length + ' items')}${kpi('Work done to date', inr(done), pct(done / tot * 100, 1) + ' of BOQ')}${kpi('Billed to date', inr(billed), pct(billed / tot * 100, 1) + ' of BOQ')}${kpi('Unbilled work', inr(done - billed), 'ready for next RA bill', done - billed > 0 ? 'warn' : 'good')}</div>` + table([
    { t: 'Item', f: it => `<b>${it.no}</b>` }, { t: 'Description', f: it => `<span class="sm">${e(it.desc)}</span>` }, { t: 'Unit', k: 'unit' }, { t: 'Qty', num: 1, f: it => it.qty.toLocaleString('en-IN') }, { t: 'Rate', num: 1, f: it => inrFull(it.rate) },
    { t: 'WBS element', f: it => editable && canEditCom() ? `<select data-cw="${pid}|${c.items.indexOf(it)}" aria-label="WBS element">${['<option value="">— not linked —</option>'].concat(l2.map(x => `<option value="${x.c}" ${x.c === it.wbs ? 'selected' : ''}>${x.c} ${e(x.n)}</option>`)).join('')}</select>` : (it.wbs ? code(it.wbs) + ' <span class="sm">' + e((elOf(pid, it.wbs) || {}).n || '') + '</span>' : pill('Not linked', 'bad')) },
    { t: 'Progress', f: it => `<div style="min-width:90px">${bar(itemPct(pid, it, TODAY))}<span class="sm">${itemPct(pid, it, TODAY).toFixed(0)}%</span></div>` },
    { t: 'Executed', num: 1, f: it => fq(itemQtyAt(pid, it, TODAY), it.unit) }, { t: 'Value done', num: 1, f: it => inr(itemQtyAt(pid, it, TODAY) * it.rate) },
  ], c.items), `<a class="btn sm" href="#billing" data-act="billFor" data-pid="${pid}">Prepare RA bill</a>`, true);
}
function projContractCard(p) { return S.contracts && S.contracts[p.id] ? contractCard(p.id, true) : ''; }

/* ---------- billing ---------- */
const V_billing_orig = V.billing;
V.billing = () => {
  const epc = S.ent === 'EPC'; const tab = S.billTab || (epc ? 'ra' : 'bills');
  const tabs = (epc ? [['ra', 'RA bill from progress'], ['work', 'Work done vs billing'], ['bills', 'Bills, collections & contractor bills']] : [['bills', 'Collections & contractor bills']]);
  const orig = V_billing_orig(); const origBody = orig.slice(orig.indexOf('<section'));
  const body = tab === 'ra' && epc ? raTab() : tab === 'work' && epc ? workTab() : origBody;
  return head('Billing & collections', epc ? 'SOP-BIL-001: RA bills are built only from DPR quantities verified by PM – Civil (Measurement Book), priced at the quoted rates with standard deductions. Billing Engineer prepares → PM – Civil checks → PM – Commercial checks → submitted to client → line-wise certification → invoice & payment.' : 'In-house projects have no client billing; contractor bills and statutory deductions are tracked here.') +
    `<div class="tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="billTab" data-v="${k}">${l}</button>`).join('')}</div>` + body;
};
function raTab() {
  const ps = projs().filter(p => S.contracts[p.id] && p.stage >= 4 && p.stage <= 8);
  if (!ps.length) return card('RA bill', '<div class="empty">No EPC project with a contract BOQ on site.</div>');
  const pid = ps.some(p => p.id === S.billP) ? S.billP : ps[0].id; S.billP = pid; const c = S.contracts[pid]; const p = P(pid);
  const lastTo = lastBilledTo(pid); const lastDpr = S.dprs.filter(d => d.pid === pid).map(d => d.date).sort().pop() || TODAY;
  if (!S.billFrom || S.billFrom.pid !== pid) S.billFrom = { pid, from: addDays(lastTo, 1), to: lastDpr };
  const { from, to } = S.billFrom; const bills = S.raBills.filter(b => b.pid === pid);
  const sel = bills.find(b => b.id === S.raSel);
  const nD = S.dprs.filter(d => d.pid === pid && d.date >= from && d.date <= to).length;
  const warn = from <= lastTo ? `<b style="color:var(--bad)">Overlap:</b> ${fd(from)} is on or before the last billed date ${fd(lastTo)} — quantities may be billed twice.` : diff(lastTo, from) > 1 ? `<b style="color:var(--warn)">Gap:</b> work between ${fd(addDays(lastTo, 1))} and ${fd(addDays(from, -1))} has not been billed (${inr(workValueAt(pid, addDays(from, -1)) - workValueAt(pid, lastTo))}).` : `<b style="color:var(--good)">Continuous:</b> starts the day after the last billed date (${fd(lastTo)}).`;
  const lines = computeLines(pid, from, to); const prevGross = lines.reduce((s, l) => s + l.qty * c.items[l.i].rate, 0);
  return `<div class="billbar"><div class="f"><label for="bp">Project</label><select id="bp" data-bb="pid">${ps.map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${e(x.code + ' · ' + x.short)}</option>`).join('')}</select></div><div class="f"><label for="bfrom">From</label><input id="bfrom" type="date" value="${from}" data-bb="from"></div><div class="f"><label for="bto">To</label><input id="bto" type="date" value="${to}" data-bb="to"></div><div class="f"><span class="code">FETCHED</span><b>${nD} DPRs · ${lines.length} BOQ items progressed</b></div><div class="f"><span class="code">VALUE OF WORK IN PERIOD</span><b style="font-size:18px">${inr(prevGross)}</b></div><div><button class="btn pri" data-act="raDraft" ${canEditCom() ? '' : 'disabled title="PM – Commercial prepares bills"'}>Create draft ${nextBillNo(pid)}</button></div></div>${rule(warn)}` +
    (sel ? raBillView(sel) : card(`Progress fetched for ${e(p.short)} · ${fd(from)} – ${fd(to)} (preview)`, table([
      { t: 'Item', f: l => `<b>${c.items[l.i].no}</b>` }, { t: 'WBS', f: l => code(c.items[l.i].wbs) }, { t: 'Description', f: l => `<span class="sm">${e(c.items[l.i].desc)}</span>` }, { t: 'Unit', f: l => c.items[l.i].unit },
      { t: '% at start', num: 1, f: l => itemPct(pid, c.items[l.i], addDays(from, -1)).toFixed(1) + '%' }, { t: '% at end', num: 1, f: l => itemPct(pid, c.items[l.i], to).toFixed(1) + '%' },
      { t: 'Qty in period', num: 1, f: l => fq(l.qty, c.items[l.i].unit) }, { t: 'Rate', num: 1, f: l => inrFull(c.items[l.i].rate) }, { t: 'Amount', num: 1, f: l => `<b>${inr(l.qty * c.items[l.i].rate)}</b>` },
    ], lines, { empty: 'No progress recorded on linked WBS elements in this period.' }), '', true)) +
    card(`RA bills · ${e(p.short)}`, table([{ t: 'Bill', f: b => `<b>${b.no}</b>` }, { t: 'Period', f: b => fds(b.from) + ' – ' + fds(b.to) }, { t: 'Gross', num: 1, f: b => inr(billTotals(b).gross) }, { t: 'Invoice (incl. GST)', num: 1, f: b => inr(billTotals(b).invoice) }, { t: 'Net receivable', num: 1, f: b => inr(billTotals(b).net) }, { t: 'Prepared', f: b => `<span class="code">${fdt(b.at)}</span>` }, { t: 'Status', f: b => pill(b.status, b.status === 'Paid' ? 'good' : b.status === 'Draft' ? 'warn' : 'info') }], bills.slice().reverse(), { click: b => `data-act="raOpen" data-id="${b.id}"`, empty: `No bills prepared in the app yet. ${e(c.openingNote)}.` }), sel ? `<button class="btn sm" data-act="raOpen" data-id="">Back to preview</button>` : '', true);
}
function raBillView(b) {
  const c = S.contracts[b.pid]; const p = P(b.pid); const T = billTotals(b); const ed = b.status === 'Draft' && canEditCom();
  const cumGross = c.items.reduce((s, it, i) => s + (billedQty(b.pid, i, b.id) + ((b.lines.find(l => l.i === i) || {}).qty || 0)) * it.rate, 0);
  return card(`${b.no} · ${e(p.name)} · ${fd(b.from)} – ${fd(b.to)}`, `<div class="tbl"><table class="rabill"><thead><tr><th>Item</th><th>WBS</th><th>Description</th><th>Unit</th><th class="num">BOQ qty</th><th class="num">Rate ₹</th><th class="num">Previous qty</th><th class="num">This bill qty</th><th class="num">Cumulative qty</th><th class="num">This bill ₹</th><th class="num">Cumulative ₹</th><th class="num">% of BOQ</th></tr></thead><tbody>${b.lines.map((l, n) => { const it = c.items[l.i]; const prev = billedQty(b.pid, l.i, b.id); const cum = prev + l.qty; const over = cum > it.qty * 1.0001; const edited = Math.abs(l.qty - l.auto) > 1e-6; return `<tr class="${edited ? 'edited' : ''}"><td><b>${it.no}</b></td><td>${code(it.wbs)}</td><td class="sm">${e(it.desc)}${edited ? `<div class="sm" style="color:var(--warn)">From progress ${fq(l.auto, it.unit)} · ${e(l.reason || 'reason not given')}</div>` : ''}</td><td>${it.unit}</td><td class="num">${it.qty.toLocaleString('en-IN')}</td><td class="num">${inrFull(it.rate)}</td><td class="num">${fq(prev, it.unit)}</td><td class="num">${ed ? `<input type="number" step="any" value="${l.qty}" data-rl="${b.id}|${n}" style="width:90px" aria-label="This bill quantity">` : `<b>${fq(l.qty, it.unit)}</b>`}</td><td class="num" style="${over ? 'color:var(--bad);font-weight:700' : ''}">${fq(cum, it.unit)}</td><td class="num"><b>${inr(l.qty * it.rate)}</b></td><td class="num">${inr(cum * it.rate)}</td><td class="num">${pct(cum / it.qty * 100, 1)}${over ? '<div class="sm" style="color:var(--bad)">over BOQ – needs VO</div>' : ''}</td></tr>`; }).join('')}</tbody></table></div>
    <div class="grid g2" style="padding:14px 16px;gap:18px"><dl class="kv billsum"><dt>Gross value of work – this bill</dt><dd>${inrFull(T.gross)}</dd><dt>Add GST @ ${c.gst}%</dt><dd>${inrFull(T.gst)}</dd><dt><b>Invoice value</b></dt><dd><b>${inrFull(T.invoice)}</b></dd><dt>Less retention @ ${c.retention}%</dt><dd>− ${inrFull(T.ret)}</dd><dt>Less mobilization advance recovery @ ${c.advRecPct}%</dt><dd>− ${inrFull(T.adv)}</dd><dt>Less TDS u/s 194C @ ${c.tds}%</dt><dd>− ${inrFull(T.tds)}</dd><dt><b>Net receivable</b></dt><dd><b style="font-size:16px">${inrFull(T.net)}</b></dd></dl>
    <div class="stack"><dl class="kv"><dt>Cumulative gross billed</dt><dd>${inr(cumGross)} (${pct(cumGross / c.items.reduce((s, it) => s + it.qty * it.rate, 0) * 100, 1)} of BOQ)</dd><dt>Prepared</dt><dd>${fdt(b.at)} · ${e(b.by)}</dd>${b.subAt ? `<dt>Submitted to client</dt><dd>${fdt(b.subAt)}</dd>` : ''}${b.certAt ? `<dt>Certified</dt><dd>${fdt(b.certAt)} · ${inr(b.certAmt)}</dd>` : ''}${b.paidAt ? `<dt>Payment received</dt><dd>${fdt(b.paidAt)} · ${inr(b.paidAmt)}</dd>` : ''}</dl>
    <div class="row"><button class="btn pri" data-act="raXlsx" data-id="${b.id}">⬇ Download Excel</button><button class="btn" data-act="raCopy" data-id="${b.id}">Copy table</button>${ed ? `<button class="btn good" data-act="raSubmit" data-id="${b.id}">Submit to client</button><button class="btn bad" data-act="raDel" data-id="${b.id}">Delete draft</button>` : ''}${b.status === 'Submitted' && canEditCom() ? `<button class="btn" data-act="raCert" data-id="${b.id}">Record client certification</button>` : ''}${b.status === 'Certified' && canEditCom() ? `<button class="btn" data-act="raPaid" data-id="${b.id}">Record payment</button>` : ''}</div>
    ${!canEditCom() ? '<span class="sm muted">Switch role to PM – Commercial to edit or submit.</span>' : b.status === 'Draft' ? '<span class="sm muted">Edit "This bill qty" where site measurement differs; the change and reason are logged.</span>' : ''}
    ${b.log.length ? `<div class="timeline">${b.log.slice().reverse().map(l => `<div class="tl"><b>${fdt(l.at)}</b><span>${e(l.what)}</span><small>${e(l.by)}</small></div>`).join('')}</div>` : ''}</div></div>`, pill(b.status, b.status === 'Draft' ? 'warn' : 'info'), true);
}
function workTab() {
  const from = S.mgFrom || '2026-11-01', to = S.mgTo || TODAY;
  const rows = projs().filter(p => S.contracts[p.id]).map(p => { const pid = p.id; const c = S.contracts[pid];
    const wd = workValueAt(pid, to) - workValueAt(pid, addDays(from, -1)); const wdCum = workValueAt(pid, to);
    const billedCum = c.items.reduce((s, it, i) => s + billedQty(pid, i) * it.rate, 0);
    const inPer = d => d && d >= from && d <= to;
    const billed = S.raBills.filter(b => b.pid === pid && b.status !== 'Draft' && inPer(b.subAt && b.subAt.slice(0, 10))).reduce((s, b) => s + billTotals(b).gross, 0) + S.clientBills.filter(b => b.pid === pid && !b.app && inPer(b.sub)).reduce((s, b) => s + b.amt, 0);
    const cert = S.clientBills.filter(b => b.pid === pid && inPer(b.cert)).reduce((s, b) => s + b.certAmt, 0); const rec = S.clientBills.filter(b => b.pid === pid && inPer(b.rec)).reduce((s, b) => s + b.recAmt, 0);
    return { p, wd, wdCum, billed, cert, rec, unbilled: wdCum - billedCum, tot: c.items.reduce((s, it) => s + it.qty * it.rate, 0) }; });
  const T = k => rows.reduce((s, r) => s + r[k], 0); const mx = Math.max(1, ...rows.flatMap(r => [r.wd, r.billed]));
  return `<div class="billbar"><div class="f"><label for="mfrom">From</label><input id="mfrom" type="date" value="${from}" data-mg="mgFrom"></div><div class="f"><label for="mto">To</label><input id="mto" type="date" value="${to}" data-mg="mgTo"></div><div class="f"><span class="code">PERIOD</span><b>${diff(from, to) + 1} days</b></div><div><button class="btn" data-act="mgXlsx">⬇ Download summary</button></div></div>` +
    `<div class="kpis">${kpi('Work done in period', inr(T('wd')), 'from DPR progress × quoted rates')}${kpi('Billed in period', inr(T('billed')), 'gross, excl. GST', T('billed') < T('wd') ? 'warn' : 'good')}${kpi('Certified in period', inr(T('cert')), 'by clients')}${kpi('Received in period', inr(T('rec')), 'collections')}${kpi('Unbilled work to date', inr(T('unbilled')), 'work done − billed', T('unbilled') > 0 ? 'warn' : 'good')}</div>` +
    `<div class="grid g21">${card('Work done vs billing by project', table([{ t: 'Project', f: r => `<b>${e(r.p.short)}</b><div class="code">${r.p.code}</div>` }, { t: 'Work done in period', num: 1, f: r => `<b>${inr(r.wd)}</b>` }, { t: 'Billed in period', num: 1, f: r => inr(r.billed) }, { t: 'Certified', num: 1, f: r => inr(r.cert) }, { t: 'Received', num: 1, f: r => inr(r.rec) }, { t: 'Work done to date', num: 1, f: r => inr(r.wdCum) + `<div class="sm muted">${pct(r.wdCum / r.tot * 100, 1)} of BOQ</div>` }, { t: 'Unbilled to date', num: 1, f: r => `<b style="color:${r.unbilled > 0 ? 'var(--warn)' : 'inherit'}">${inr(r.unbilled)}</b>` }, { t: '', f: r => `<button class="btn sm" data-act="billFor" data-pid="${r.p.id}">Bill now</button>` }], rows), '', true)}
    ${card('Work done vs billed in period', `<div class="stack">${rows.map(r => `<div><b class="sm">${e(r.p.short)}</b><div class="spread sm"><span>Work done</span><span class="num">${inr(r.wd)}</span></div><div class="bar" style="height:8px"><i style="width:${r.wd / mx * 100}%;background:var(--sec)"></i></div><div class="spread sm" style="margin-top:4px"><span>Billed</span><span class="num">${inr(r.billed)}</span></div><div class="bar" style="height:8px"><i style="width:${r.billed / mx * 100}%;background:var(--st-g)"></i></div></div>`).join('')}</div>`)}</div>`;
}

/* ---------- Excel export ---------- */
function loadXLSX() { return window.XLSX ? Promise.resolve(window.XLSX) : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = () => res(window.XLSX); s.onerror = () => rej(new Error('load')); document.head.appendChild(s); }); }
const shareFirst = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const mimeOf = n => ({ xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf', json: 'application/json', csv: 'text/csv', xml: 'application/xml', txt: 'text/plain', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' })[(n.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
async function saveFile(filename, data) {
  let dl = null; try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (x) { dl = null; }
  if (!dl) { try { const b = data instanceof Blob ? data : new Blob([data]);
    /* iPhone/iPad: a downloaded file often cannot be reached from the installed app, so offer the share sheet (Save to Files, WhatsApp, Mail…) */
    if (shareFirst()) { const f = new File([b], filename, { type: b.type || mimeOf(filename) }); if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: filename }); toast('Shared ' + filename); return; } catch (x) { if (x && x.name === 'AbortError') return; } } }
    const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Saved ' + filename); } catch (x) { toast('Could not save the file here'); } return; }
  try { await dl.save({ filename, data }); toast('Saved ' + filename); } catch (x) { if (x && x.code === 'declined') toast('Download cancelled'); else toast('Could not save the file (' + ((x && x.code) || 'error') + ')'); }
}
async function raXlsx(b) {
  let X; try { X = await loadXLSX(); } catch (x) { toast('Could not load the Excel library — check the connection and try again.'); return; }
  const c = S.contracts[b.pid]; const p = P(b.pid); const T = billTotals(b);
  const rows = [[ACCT[S.ent].n], ['RUNNING ACCOUNT BILL – ABSTRACT', '', '', '', '', '', '', '', '', '', '', b.no], ['Project', p.name], ['Client', p.client], ['Contract / quotation', c.quoteNo], ['Bill period', fd(b.from) + ' to ' + fd(b.to)], ['Prepared', fdt(b.at) + ' · ' + b.by], [],
    ['Item', 'WBS', 'Description', 'Unit', 'BOQ qty', 'Rate (₹)', 'Previous qty', 'This bill qty', 'Cumulative qty', 'Previous amount (₹)', 'This bill amount (₹)', 'Cumulative amount (₹)', '% of BOQ', 'Balance qty']];
  const r0 = rows.length + 1;
  b.lines.forEach((l, n) => { const it = c.items[l.i]; const r = r0 + n; rows.push([it.no, it.wbs, it.desc, it.unit, it.qty, it.rate, +billedQty(b.pid, l.i, b.id).toFixed(3), l.qty, { f: `G${r}+H${r}` }, { f: `G${r}*F${r}` }, { f: `H${r}*F${r}` }, { f: `I${r}*F${r}` }, { f: `I${r}/E${r}` }, { f: `E${r}-I${r}` }]); });
  const rl = r0 + b.lines.length - 1, rt = rl + 1;
  rows.push(['', '', 'TOTAL', '', '', '', '', '', '', { f: `SUM(J${r0}:J${rl})` }, { f: `SUM(K${r0}:K${rl})` }, { f: `SUM(L${r0}:L${rl})` }, '']);
  rows.push([]);
  const s0 = rows.length + 1;
  rows.push(['', '', 'Gross value of work – this bill', '', '', '', '', '', '', '', { f: `K${rt}` }]);
  rows.push(['', '', `Add GST @ ${c.gst}%`, '', '', '', '', '', '', '', { f: `K${s0}*${c.gst / 100}` }]);
  rows.push(['', '', 'Invoice value', '', '', '', '', '', '', '', { f: `K${s0}+K${s0 + 1}` }]);
  rows.push(['', '', `Less retention @ ${c.retention}%`, '', '', '', '', '', '', '', { f: `-K${s0}*${c.retention / 100}` }]);
  rows.push(['', '', `Less mobilization advance recovery`, '', '', '', '', '', '', '', -Math.round(T.adv)]);
  rows.push(['', '', `Less TDS u/s 194C @ ${c.tds}%`, '', '', '', '', '', '', '', { f: `-K${s0}*${c.tds / 100}` }]);
  rows.push(['', '', 'NET RECEIVABLE', '', '', '', '', '', '', '', { f: `K${s0 + 2}+K${s0 + 3}+K${s0 + 4}+K${s0 + 5}` }]);
  rows.push([]); rows.push(['', '', 'Prepared by: PM – Commercial', '', '', '', 'Checked by: Billing Supervisor', '', '', '', 'Certified by client:']);
  const ws = X.utils.aoa_to_sheet(rows.map(r => r.map(v => v && typeof v === 'object' ? { t: 'n', f: v.f } : v)));
  ws['!cols'] = [6, 7, 46, 6, 10, 11, 12, 12, 13, 16, 16, 16, 9].map(w => ({ wch: w }));
  for (let r = r0; r <= rt; r++) { ['F', 'J', 'K', 'L'].forEach(col => { const cell = ws[col + r]; if (cell) cell.z = '#,##0'; }); const pc = ws['M' + r]; if (pc) pc.z = '0.0%'; }
  for (let r = s0; r < s0 + 7; r++) { const cell = ws['K' + r]; if (cell) cell.z = '#,##0'; }
  const prog = [['WBS', 'Element', 'Unit', 'Scope', `% on ${fd(addDays(b.from, -1))}`, `% on ${fd(b.to)}`, 'Progress in period %', 'Source']].concat([...new Set(b.lines.map(l => c.items[l.i].wbs))].map(w => { const el = elOf(b.pid, w); const a = wbsElPct(S, b.pid, el, addDays(b.from, -1)), z = wbsElPct(S, b.pid, el, b.to); return [w, el.n, el.u, el.qty, +a.toFixed(2), +z.toFixed(2), +(z - a).toFixed(2), 'DPR (D-08) quantities']; }));
  const dpr = [['Date', 'WBS', 'Activity', 'Unit', 'Actual qty', 'DPR']].concat(S.dprs.filter(d => d.pid === b.pid && d.date >= b.from && d.date <= b.to).flatMap(d => d.acts.filter(a => a.act > 0).map(a => [d.date, a.wbs, a.n, a.u, a.act, d.id])));
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'RA Bill Abstract'); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(prog), 'WBS progress'); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(dpr), 'DPR measurements');
  const buf = X.write(wb, { bookType: 'xlsx', type: 'array' });
  await saveFile(`${p.code}_${b.no}_${b.to}.xlsx`, new Blob([buf]));
  b.log.push({ at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role], what: 'Excel downloaded' }); save();
}
async function mgXlsx() {
  let X; try { X = await loadXLSX(); } catch (x) { toast('Could not load the Excel library.'); return; }
  const from = S.mgFrom || '2026-11-01', to = S.mgTo || TODAY;
  const tmp = document.createElement('div'); tmp.innerHTML = workTab(); const t = tmp.querySelector('table');
  const rows = [['Work done vs billing', fd(from) + ' to ' + fd(to)], []].concat([...t.querySelectorAll('tr')].map(tr => [...tr.children].slice(0, 7).map(td => td.innerText.split('\n')[0])));
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(rows), 'Work vs billing'); await saveFile(`Work_vs_Billing_${from}_${to}.xlsx`, new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })]));
}

/* ---------- BOQ import ---------- */
function parseBoqRows(rows) {
  const hi = rows.findIndex(r => r.some(c => /desc/i.test(String(c))) && r.some(c => /qty|quantity/i.test(String(c)))); if (hi < 0) return [];
  const h = rows[hi].map(c => String(c).toLowerCase()); const ix = re => h.findIndex(c => re.test(c));
  const iNo = ix(/item|sr|s\.?no/), iD = ix(/desc/), iU = ix(/unit|uom/), iQ = ix(/qty|quantity/);
  return rows.slice(hi + 1).filter(r => r[iD] && String(r[iD]).trim()).map((r, n) => ({ no: String(iNo >= 0 && r[iNo] !== '' ? r[iNo] : n + 1), desc: String(r[iD]).trim(), unit: iU >= 0 ? String(r[iU] || '') : '', qty: +String(r[iQ] || 0).replace(/,/g, '') || 0, drgQty: null, chk: 'Pending', drg: '', mat: 0, lab: 0, h: 0, lift: false, remark: '' }));
}
async function onBoqUpload(q, file) {
  let rows = [];
  try {
    if (/\.csv$/i.test(file.name)) { const txt = await file.text(); rows = txt.split(/\r?\n/).map(l => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'))); }
    else { const X = await loadXLSX(); const wb = X.read(await file.arrayBuffer()); rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }); }
  } catch (x) { toast('Could not read ' + file.name); return; }
  const items = parseBoqRows(rows);
  q.docs.push({ type: 'BOQ', name: file.name, rev: 'R' + q.docs.filter(d => d.type === 'BOQ').length, on: TODAY, by: PEOPLE[S.role], size: Math.max(1, Math.round(file.size / 1024)) + ' KB' });
  if (items.length) { q.items = items; elog(q, `BOQ ${file.name} uploaded — ${items.length} items imported`); toast(items.length + ' BOQ items imported'); } else { elog(q, `BOQ ${file.name} uploaded (items not detected — add columns Item, Description, Unit, Qty)`); toast('File logged; no item table found (need Description and Qty columns)'); }
  if (q.stg === 0 && q.docs.some(d => d.type === 'Drawing')) q.stg = 1; rerender();
}

/* ---------- actions ---------- */
function mapWbs(desc, els) { const words = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3); const dw = words(desc); let best = null, bs = 0; els.forEach(x => { const s = words(x.n).filter(w => dw.some(d => d.startsWith(w.slice(0, 5)) || w.startsWith(d.slice(0, 5)))).length; if (s > bs) { bs = s; best = x.c; } }); if (!best && /rcc|reinforce|shutter|slab|column|concrete/i.test(desc)) { const r = els.find(x => /rcc|frame|footing/i.test(x.n)); best = r && r.c; } return best || ''; }
const ACT4 = {
  enqTab: d => { S.enqTab = S.enqTab || {}; S.enqTab[d.k] = d.v; rerender(); },
  enqTabGo: d => { S.enqTab = S.enqTab || {}; S.enqTab[d.k] = 'docs'; rerender(); }, enqTabGoQ: d => { S.enqTab = S.enqTab || {}; S.enqTab[d.k] = 'queries'; rerender(); }, enqTabGoC: d => { S.enqTab = S.enqTab || {}; S.enqTab[d.k] = 'contract'; rerender(); },
  enqAdv: d => { S.enqTab = S.enqTab || {}; const q = enqByKey(d.k); const from = q.stg; if (q.stg === 2) q.chkDone = { at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role] + ' (' + S.role + ')' }; if (q.stg === 2 && !q.items.some(i => !/OK/.test(i.chk))) { ACT4.boqFinal(d); return; } if (q.stg === 2) ACT4.raiseQ(d, true); q.stg++; elog(q, `Stage ${String(from + 1).padStart(2, '0')} ${ENQ_STAGES[from]} completed → ${ENQ_STAGES[q.stg]}`); S.enqTab[d.k] = enqDefaultTab(q); rerender(); },
  autoChk: d => { const q = enqByKey(d.k); let n = 0; q.items.forEach(i => { if (i.chk === 'Pending' && i.drgQty != null && i.drgQty !== '') { i.chk = Math.abs(i.drgQty - i.qty) / (i.qty || 1) <= 0.02 ? 'OK' : 'Qty mismatch'; n++; } }); elog(q, `Auto-check run on ${n} items`); toast(n ? n + ' items checked' : 'Enter drawing quantities first'); rerender(); },
  addMissing: d => { const q = enqByKey(d.k); q.items.push({ no: 'N' + (q.items.filter(i => /^N/.test(i.no)).length + 1), desc: 'New item seen in drawing – describe', unit: 'nos', qty: 0, drgQty: 0, chk: 'Missing in BOQ', drg: '', mat: 0, lab: 0, h: 0, lift: false, remark: '' }); rerender(); },
  raiseQ: (d, silent) => { S.enqTab = S.enqTab || {}; const q = enqByKey(d.k); let n = 0; q.items.filter(i => !/OK|Pending/.test(i.chk)).forEach(i => { if (q.queries.some(x => x.item === i.no)) return; const txt = i.chk === 'Qty mismatch' ? `${i.desc}: BOQ ${i.qty} ${i.unit} vs ${i.drgQty} ${i.unit} as per drawing ${i.drg || ''}. Please confirm the quantity to be quoted.` : i.chk === 'Missing in BOQ' ? `${i.desc}: shown in drawing ${i.drg || ''} (${i.drgQty || ''} ${i.unit}) but not in the BOQ. Please confirm whether it is in our scope.` : `${i.desc}: BOQ item not found in the drawings received. Please share the drawing or confirm the scope.`; q.queries.push({ id: 'Q' + (q.queries.length + 1), item: i.no, q: txt, status: 'Open', raised: TODAY + ' ' + nowHM() }); n++; }); if (n) elog(q, n + ' client queries raised from BOQ exceptions'); if (!silent) { toast(n ? n + ' queries raised' : 'No new exceptions to raise'); S.enqTab[d.k] = 'queries'; rerender(); } },
  addQ: d => { const q = enqByKey(d.k); modal('Add query', fields([{ k: 'item', l: 'BOQ item no.' }, { k: 'q', l: 'Query', type: 'textarea', req: 1, w: 1 }]), f => { q.queries.push({ id: 'Q' + (q.queries.length + 1), item: f.item, q: f.q, status: 'Open', raised: TODAY + ' ' + nowHM() }); elog(q, 'Query added'); }, 'Add'); },
  copyMail: d => { const el = document.getElementById('mailbody-' + d.k); const to = document.getElementById('mailto-' + d.k); const txt = 'To: ' + (to ? to.value : '') + '\n' + el.value; try { navigator.clipboard.writeText(txt).then(() => toast('Mail copied — paste into your mail'), () => { el.select(); toast('Text selected — press Ctrl/Cmd + C'); }); } catch (x) { el.select(); } },
  mailSent: d => { const q = enqByKey(d.k); const open = q.queries.filter(x => x.status === 'Open'); const at = TODAY + ' ' + nowHM(); const to = (document.getElementById('mailto-' + d.k) || {}).value || q.email; open.forEach(x => { x.status = 'Sent'; x.sentAt = at; }); q.mails.unshift({ at, to, subj: `Queries on BOQ – ${q.work} (${q.id})`, n: open.length }); elog(q, `Query mail sent to ${to} (${open.length} queries)`); toast('Mail logged as sent ' + fdt(at)); rerender(); },
  qReply: d => { const q = enqByKey(d.k); const x = q.queries.find(y => y.id === d.id); const it = q.items.find(i => i.no === x.item); modal('Record client reply · ' + x.id, rule(e(x.q)) + fields([{ k: 'reply', l: 'Client reply', type: 'textarea', req: 1, w: 1 }, { k: 'res', l: 'Resolution', type: 'select', o: [['keep', 'No change to BOQ'], ['qty', 'Revise BOQ quantity'], ['add', 'Add / keep item in scope'], ['drop', 'Remove item from scope']] }, { k: 'qty', l: 'Revised quantity (if revising)', type: 'number', v: it ? (it.drgQty ?? it.qty) : '' }]),
    f => { x.reply = f.reply; x.repliedAt = TODAY + ' ' + nowHM(); x.status = 'Answered'; if (it) { if (f.res === 'qty' || f.res === 'add') { it.qty = +f.qty || it.qty; it.chk = 'OK (revised)'; it.keep = true; } if (f.res === 'keep') it.chk = 'OK (revised)'; if (f.res === 'drop') { it.chk = 'Not in drawing'; it.keep = false; it.qty = 0; } it.remark = 'Client: ' + f.reply; } elog(q, `Reply recorded for ${x.id} — ${f.res === 'qty' ? 'quantity revised' : f.res === 'drop' ? 'item removed' : f.res === 'add' ? 'item added' : 'no change'}`); }, 'Save reply'); },
  boqFinal: d => { const q = enqByKey(d.k); if (S.approvals.some(a => a.ref === q.id && a.kind === 'boqfinal' && a.status === 'Pending')) return; const id = 'AP-' + (1100 + S.approvals.length); S.approvals.unshift({ id, kind: 'boqfinal', ref: q.id, pid: null, t: `Finalise BOQ – ${q.client} (${q.id}), ${q.items.length} items`, amt: null, role: 'Project Planning Head', rule: 'Pre-construction: BOQ finalised only after every item is checked against drawings and client queries are closed', from: PEOPLE[S.role] + ' (' + S.role + ')', on: TODAY, at: TODAY + ' ' + nowHM(), due: addWorkDays(TODAY, 1), status: 'Pending' }); q.stg = 4; q.ret = null; elog(q, `BOQ sent for finalisation approval (${id})`); toast(id + ' sent to Project Planning Head'); rerender(); },
  quoteAppr: d => { const q = enqByKey(d.k); const c = quoteCalc(q); const id = 'AP-' + (1100 + S.approvals.length); S.approvals.unshift({ id, kind: 'quote', ref: q.id, pid: null, t: `Quotation approval – ${q.client} (${q.id}) ${inr(c.value)}, margin ${c.margin.toFixed(1)}%${c.idisc + c.odisc > 0 ? `, discounts ${inr(c.idisc + c.odisc)} (${c.nIdisc ? c.nIdisc + ' items, ' : ''}overall ${q.disc || 0}%)` : ''}`, amt: c.value, role: 'Project Planning Head', rule: 'Rate analysis & quotation: net margin below DOA minimum → MD; otherwise Project Planning Head', from: PEOPLE[S.role] + ' (' + S.role + ')', on: TODAY, at: TODAY + ' ' + nowHM(), due: addWorkDays(TODAY, 2), status: 'Pending' }); q.quotePrep = TODAY + ' ' + nowHM(); q.ret = null; elog(q, `Quotation ${inr(c.value)} sent for approval (${id})`); toast(id + ' sent to ' + (c.margin < S.doa.minMargin ? 'MD' : 'Project Planning Head')); rerender(); },
  quoteSubmit: d => { const q = enqByKey(d.k); q.submitted = TODAY + ' ' + nowHM(); q.stg = 7; q.quote = quoteBase(q) + '-R0'; q.quoteVal = Math.round(quoteCalc(q).value); q.mails.unshift({ at: q.submitted, to: q.email, subj: `Quotation ${q.quote} – ${q.work}`, n: 0 }); if (S.enqTab) delete S.enqTab[d.k]; elog(q, `Quotation ${q.quote} for ${inr(q.quoteVal)} submitted to client (valid 30 days)`); toast('Quotation submitted ' + fdt(q.submitted)); rerender(); },
  quoteRev: d => { const q = enqByKey(d.k); modal('Record revised quotation', fields([{ k: 'disc', l: 'Negotiated discount %', type: 'number', v: q.disc || 0 }, { k: 'note', l: 'Negotiation note', type: 'textarea', w: 1 }]), f => { q.disc = +f.disc || 0; q.rev = (q.rev || 0) + 1; q.quoteVal = Math.round(quoteCalc(q).value); elog(q, `Revised quotation R${q.rev} submitted: ${inr(q.quoteVal)} (discount ${q.disc}%). ${f.note || ''}`); if (quoteCalc(q).margin < S.doa.minMargin) toast('Margin now below minimum — MD approval needed for this revision'); }, 'Save revision'); },
  enqWon: d => { const q = enqByKey(d.k); modal('Mark enquiry won', fields([{ k: 'wo', l: 'Client work order / LOI no.', req: 1 }, { k: 'on', l: 'Date', type: 'date', v: TODAY }]), f => { q.won = { wo: f.wo, on: f.on }; q.stg = 8; q.status = 'Won'; elog(q, `Won — WO ${f.wo}`); S.enqTab = S.enqTab || {}; S.enqTab[d.k] = 'contract'; }, 'Mark won'); },
  enqLost: d => { const q = enqByKey(d.k); modal('Mark enquiry lost', fields([{ k: 'r', l: 'Reason', type: 'select', o: ['Price', 'Technical', 'Delivery time', 'Client dropped project', 'Other'] }, { k: 'n', l: 'Detail', w: 1 }]), f => { q.lost = f.r + (f.n ? ' – ' + f.n : ''); q.status = 'Lost'; elog(q, 'Lost — ' + q.lost); }, 'Mark lost'); },
  createProj: d => {
    const q = enqByKey(d.k); const tid = document.getElementById('cp-tpl').value, size = +document.getElementById('cp-size').value || 40000, st = document.getElementById('cp-start').value, en = document.getElementById('cp-end').value;
    const n = S.projects.length + 1; const id = projNextId(); const yy = fyOf(TODAY).slice(0, 2); const code_ = 'MG-' + yy + String(nextNo(S.projects.map(p => p.code).concat(projBinCodes()), 'MG-' + yy, yy === '26' ? 10 + n : 1)).padStart(2, '0'); const c = quoteCalc(q); // project code takes the financial year: MG-26xx, from 1 April 2027 MG-2701 …
    S.projects.push({ id, code: code_, name: q.client + ' – ' + q.work, short: q.work.split(/[,(]/)[0].slice(0, 26), ent: 'EPC', client: q.client, loc: q.loc, scope: q.work, value: Math.round(c.value), vars: 0, stage: 4, start: st, end: en, fend: en, plan: 0, act: 0, pm: 'R. Deshmukh', se: '—', margin: +c.margin.toFixed(1) });
    const t = S.wbsT.find(x => x.id === tid); const p = P(id); S.wbs[id] = wbsBuild(t, id, size / t.basis, {}); S.wbs[id].by = PEOPLE[S.role]; datesGeneric(S, p); S.raci[id] = JSON.parse(JSON.stringify(S.raciT)); S.team[id] = { ...S.team.P1, SE: '—', SS: '—', STORE: '—', CON: '—' }; S.gates[id] = [0, 1, 2, 3].map(i => ({ i, date: TODAY, by: 'Project Planning Head' }));
    const els = S.wbs[id].els.filter(x => x.lvl === 2);
    S.contracts[id] = { pid: id, quoteNo: q.quote || quoteBase(q), value: Math.round(c.value), items: q.items.filter(i => +i.qty > 0).map((i, k) => ({ no: String(k + 1).padStart(2, '0'), wbs: mapWbs(i.desc, els), desc: i.desc, unit: i.unit, qty: +i.qty, rate: Math.round(qNetRate(q, i)) })), gst: 18, retention: S.doa.retention, tds: 2, mobAdv: 0, advRecPct: 0, advRecovered: 0, opening: addDays(st, -1), openingNote: 'New contract' };
    S.wbsLog.unshift({ at: TODAY + ' ' + nowHM(), pid: id, c: '', type: 'Assigned', what: `Project created from ${q.id}; WBS ${t.id} assigned; ${S.contracts[id].items.length} BOQ items linked to WBS`, by: PEOPLE[S.role], reason: 'Enquiry won – ' + q.won.wo });
    q.pid = id; elog(q, `Project ${code_} created; BOQ linked to WBS (${S.contracts[id].items.filter(x => x.wbs).length}/${S.contracts[id].items.length} auto-matched)`); toast(`${code_} created — check the BOQ ↔ WBS links on the project page`); rerender();
  },
  billTab: d => { S.billTab = d.v; rerender(); }, billFor: d => { S.billP = d.pid; S.billTab = 'ra'; S.raSel = null; S.billFrom = null; save(); location.hash = '#billing'; render(); },
  raOpen: d => { S.raSel = d.id || null; rerender(); },
  raDraft: () => { const pid = S.billP; const { from, to } = S.billFrom; const lines = computeLines(pid, from, to); if (!lines.length) { toast('No progress in this period to bill'); return; } const no = nextBillNo(pid); const b = { id: pid + '-' + no, pid, no, from, to, status: 'Draft', lines, at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role] + ' (' + S.role + ')', log: [{ at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role], what: `Draft created from DPR progress ${fds(from)} – ${fds(to)}` }] }; S.raBills.push(b); S.raSel = b.id; log(`Draft ${no} prepared for ${P(pid).short}`, pid, 'Billing'); toast(no + ' draft created'); rerender(); },
  raDel: d => { S.raBills = S.raBills.filter(b => b.id !== d.id); S.raSel = null; toast('Draft deleted'); rerender(); },
  raSubmit: d => { const b = S.raBills.find(x => x.id === d.id); const T = billTotals(b); b.status = 'Submitted'; b.subAt = TODAY + ' ' + nowHM(); b.adv = T.adv; b.log.push({ at: b.subAt, by: PEOPLE[S.role], what: `Submitted to client — invoice ${inr(T.invoice)}, net receivable ${inr(T.net)}` }); S.clientBills.unshift({ id: b.no, pid: b.pid, period: fds(b.from) + ' – ' + fds(b.to), sub: TODAY, amt: Math.round(T.invoice), cert: null, certAmt: 0, due: null, rec: null, recAmt: 0, app: 1 }); log(`${b.no} submitted to client ${inr(T.invoice)}`, b.pid, 'Billing'); toast(b.no + ' submitted ' + fdt(b.subAt)); rerender(); },
  raCert: d => { const b = S.raBills.find(x => x.id === d.id); const T = billTotals(b); modal('Record client certification · ' + b.no, fields([{ k: 'amt', l: 'Certified amount (invoice value ₹)', type: 'number', v: Math.round(T.invoice) }, { k: 'on', l: 'Certified on', type: 'date', v: TODAY }]), f => { b.status = 'Certified'; b.certAt = f.on + ' ' + nowHM(); b.certAmt = +f.amt; const cb = S.clientBills.find(x => x.id === b.no && x.pid === b.pid); if (cb) { cb.cert = f.on; cb.certAmt = +f.amt; cb.due = addDays(f.on, 15); } b.log.push({ at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role], what: `Certified by client ${inr(+f.amt)}${+f.amt < T.invoice ? ' (cut ' + inr(T.invoice - f.amt) + ')' : ''}` }); }, 'Save'); },
  raPaid: d => { const b = S.raBills.find(x => x.id === d.id); modal('Record payment · ' + b.no, fields([{ k: 'amt', l: 'Amount received ₹', type: 'number', v: Math.round(billTotals(b).net) }, { k: 'on', l: 'Received on', type: 'date', v: TODAY }]), f => { b.status = 'Paid'; b.paidAt = f.on + ' ' + nowHM(); b.paidAmt = +f.amt; const cb = S.clientBills.find(x => x.id === b.no && x.pid === b.pid); if (cb) { cb.rec = f.on; cb.recAmt = +f.amt; } b.log.push({ at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role], what: 'Payment received ' + inr(+f.amt) }); }, 'Save'); },
  raXlsx: d => raXlsx(S.raBills.find(x => x.id === d.id)), mgXlsx: () => mgXlsx(),
  raCopy: d => { const b = S.raBills.find(x => x.id === d.id); const c = S.contracts[b.pid]; const T = billTotals(b); const txt = [['Item', 'WBS', 'Description', 'Unit', 'BOQ qty', 'Rate', 'Previous qty', 'This bill qty', 'This bill amount']].concat(b.lines.map(l => { const it = c.items[l.i]; return [it.no, it.wbs, it.desc, it.unit, it.qty, it.rate, billedQty(b.pid, l.i, b.id).toFixed(2), l.qty, Math.round(l.qty * it.rate)]; })).concat([[], ['', '', 'Gross', '', '', '', '', '', Math.round(T.gross)], ['', '', 'GST', '', '', '', '', '', Math.round(T.gst)], ['', '', 'Retention', '', '', '', '', '', -Math.round(T.ret)], ['', '', 'Advance recovery', '', '', '', '', '', -Math.round(T.adv)], ['', '', 'TDS', '', '', '', '', '', -Math.round(T.tds)], ['', '', 'Net receivable', '', '', '', '', '', Math.round(T.net)]]).map(r => r.join('\t')).join('\n'); try { navigator.clipboard.writeText(txt).then(() => toast('Bill table copied — paste into Excel'), () => toast('Copy not allowed here')); } catch (x) { toast('Copy not allowed here'); } },
};
/* inline edits */
let _lt = null; const later = () => { clearTimeout(_lt); _lt = setTimeout(rerender, 0); };
document.addEventListener('change', ev => {
  const t = ev.target; const ds = t.dataset || {};
  if (ds.qi) { const [k, i, f] = ds.qi.split('|'); const q = enqByKey(k); const it = q.items[+i]; it[f] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? (t.value === '' ? null : +t.value) : t.value; if (f === 'chk' || f === 'drgQty') elog(q, `Item ${it.no}: ${f === 'chk' ? 'check → ' + it.chk : 'drawing qty ' + it.drgQty}`); later(); }
  else if (ds.rp) { const [k, f] = ds.rp.split('|'); const q = enqByKey(k); q.rp[f] = +t.value || 0; elog(q, `Rate parameter ${f} = ${t.value}`); later(); }
  else if (ds.qd) { const q = enqByKey(ds.qd); if (!qDiscEd(q)) return; q.disc = Math.max(0, Math.min(50, +t.value || 0)); later(); }
  else if (ds.qid) { const [kk, ix] = ds.qid.split('|'); const q = enqByKey(kk); const it = q && q.items[+ix]; if (!it || !qDiscEd(q)) return; const v = Math.max(0, Math.min(50, +t.value || 0)); if (v) it.disc = v; else delete it.disc; elog(q, `Item ${it.no} discount set to ${v}%`); later(); }
  else if (ds.qe) { const q = enqByKey(ds.qe); q.email = t.value; save(); }
  else if (ds.cw) { const [pid, i] = ds.cw.split('|'); const c = S.contracts[pid]; const old = c.items[+i].wbs; c.items[+i].wbs = t.value; S.wbsLog.unshift({ at: TODAY + ' ' + nowHM(), pid, c: t.value, type: 'BOQ link', what: `BOQ item ${c.items[+i].no} ${c.items[+i].desc} linked ${old || '—'} → ${t.value || '—'}`, by: PEOPLE[S.role], reason: '' }); later(); }
  else if (ds.bb) { if (ds.bb === 'pid') { S.billP = t.value; S.billFrom = null; S.raSel = null; } else { S.billFrom[ds.bb] = t.value; S.raSel = null; } later(); }
  else if (ds.mg) { S[ds.mg] = t.value; later(); }
  else if (ds.rl) { const [id, n] = ds.rl.split('|'); const b = S.raBills.find(x => x.id === id); const l = b.lines[+n]; const v = +t.value || 0; const it = S.contracts[b.pid].items[l.i]; l.qty = v; b.log.push({ at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role], what: `Item ${it.no} this-bill qty ${fq(l.auto, it.unit)} → ${fq(v, it.unit)}` }); if (Math.abs(v - l.auto) > 1e-6) { l.reason = 'Adjusted by ' + S.role + ' as per site measurement'; } else l.reason = ''; later(); }
  else if (ds.up && ds.k) { const q = enqByKey(ds.k); if (ds.up === 'boq' && t.files[0]) onBoqUpload(q, t.files[0]); if (ds.up === 'drg') { [...t.files].forEach(f => q.docs.push({ type: 'Drawing', name: f.name, rev: 'R0', on: TODAY, by: PEOPLE[S.role], size: (f.size / 1048576).toFixed(1) + ' MB' })); elog(q, t.files.length + ' drawing(s) uploaded'); if (q.stg === 0 && q.docs.some(d => d.type === 'BOQ')) q.stg = 1; later(); } }
});
function applyEnq(a, ok) {
  const q = ENQ(a.ref); if (!q) return; enqInit(q);
  if (S.enqTab) delete S.enqTab[enqKey(q)];
  const at = TODAY + ' ' + nowHM(), who = PEOPLE[S.role] + ' (' + S.role + ')';
  const ret = (def, label) => { const back = a.back != null ? +a.back : def; q.stg = back; q.ret = { at, by: who, kind: a.kind, id: a.id, remark: a.remark || '', to: ENQ_STAGES[back] }; elog(q, `${label} returned (${a.id}) → back to ${ENQ_STAGES[back]}${a.remark ? ': ' + a.remark : ''}`); };
  if (a.kind === 'boqfinal') { if (ok) { q.boqFinal = { at, by: who, id: a.id }; q.stg = 5; q.ret = null; q.items.forEach(i => { if (i.chk === 'Pending') i.chk = 'OK'; }); elog(q, 'BOQ finalised and locked (' + a.id + ')'); } else ret(3, 'BOQ finalisation'); }
  if (a.kind === 'rates') { if (ok) { q.rateAppr = { at, by: who, id: a.id }; q.stg = 6; q.ret = null; elog(q, 'Rate analysis approved and locked (' + a.id + ') — quotation can be prepared'); } else { q.rateAppr = null; ret(5, 'Rate analysis'); } }
  if (a.kind === 'quote') { if (ok) { q.quoteAppr = { at, by: who, id: a.id }; q.ret = null; if (q.id === 'ENQ/26-27/034') S.boq.approved = true; elog(q, 'Quotation approved (' + a.id + ')'); } else { if (a.back === 5) q.rateAppr = null; ret(6, 'Quotation'); } }
}
