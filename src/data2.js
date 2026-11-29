/* WBS phases (used by the quotation-built WBS and the timeline planner) */
// phase: key, canonical group name, matches a template group name, matches a BOQ item
const PHASES = [
  ['PRE', 'Pre-construction & mobilization', /pre-?construction|mobili[sz]|approval|site prep|survey/i, /survey|mobili[sz]|site clear|temporary|hoarding|design|approval|soil investigation|setting out|demolition/i],
  ['SUB', 'Substructure', /substructure|foundation/i, /excavat|earth ?work|\bpcc\b|p\.c\.c|footing|raft|plinth beam|foundation|\bpile|anti.?termite|back ?fill|soling|pedestal|anchor bolt|basement|retaining/i],
  ['SUP', 'Superstructure', /superstructure|frame|peb structure|structure/i, /\brcc\b|r\.c\.c|concrete|column|beam|slab|stair|lift core|reinforce|\btmt\b|steel|shutter|formwork|centering|\bpeb\b|truss|purlin|roof sheet|cladding|structur/i],
  ['MAS', 'Masonry & plaster', /masonry|plaster/i, /masonry|\bblock|brick|plaster|\baac\b/i],
  ['MEP', 'MEP services', /\bmep\b|services/i, /electric|wiring|conduit|cable|lighting|\bpanel\b|plumb|sanitary|water supply|drainage pipe|cpvc|upvc|hvac|air.?condition|duct|fire|sprinkler|hydrant|\blift\b|elevator|\bstp\b|solar|dg set|transformer|substation|\bdata\b|cctv|refrigerat|ammonia|medical gas/i],
  ['FIN', 'Finishes', /finish|flooring|joinery|partition|ceiling|furniture/i, /floor|tile|tiling|granite|marble|kota|trimix|\bvdf\b|epoxy|door|window|joinery|paint|false ceiling|ceiling|partition|glaz|fa[cç]ade|\bacp\b|waterproof|railing|furniture|workstation|\bpuf\b|insulat/i],
  ['EXT', 'External works', /external|amenit|road/i, /\broad|paving|paver|compound|boundary wall|landscap|external|apron|plinth protection|\bgate\b|storm|culvert|parking|\bdock/i],
  ['OTH', 'Other quoted works', /^$/, /^$/],
  ['HAND', 'Testing, commissioning & handover', /handover|testing|commission|possession|\boc\b|snag/i, /testing|commission|handover|snag|as.?built|o&m manual/i],
];
const PH_KEYS = PHASES.map(p => p[0]);
const CLASS_ORDER = ['HAND', 'EXTX', 'PRE', 'SUB', 'SUPX', 'MAS', 'FIN', 'EXT', 'MEP', 'SUP'];
const EXTX = /\broad|paving|paver|compound wall|boundary wall|landscap|apron|plinth protection|\bgate\b|storm water|culvert|parking/i;
const SUPX = /\brcc\b|r\.c\.c|reinforce|\btmt\b|shutter|formwork|\bpeb\b|truss|structur/i;
// window of each phase as a fraction of the project duration (standard building sequence, with overlaps)
const PH_WIN = { PRE: [0, 0.08], SUB: [0.05, 0.28], SUP: [0.18, 0.62], MAS: [0.38, 0.74], MEP: [0.42, 0.88], FIN: [0.58, 0.93], EXT: [0.72, 0.95], OTH: [0.25, 0.9], HAND: [0.92, 1] };
const PH_NAME = { PRE: 'Pre-construction', SUB: 'Substructure', SUP: 'Superstructure', MAS: 'Masonry & plaster', MEP: 'Services', FIN: 'Finishes', EXT: 'External works', OTH: 'Other works', HAND: 'Handover' };
/* ================= WBS templates, RACI, material norms, procurement chain ================= */
/* consumption norms per DPR activity: [item, unit, qty per unit of work] */
const NORMS = {
  A050: [['RMC M30', 'm³', 1.0], ['TMT Fe500D 12mm', 'MT', 0.118], ['Binding wire', 'kg', 1.2]],
  A060: [['AAC blocks 200mm', 'm³', 1.0], ['Block jointing mortar', 'bags', 0.6]],
  A070: [['PVC conduit 25mm', 'nos', 0.35]],
  A080: [['Cement OPC 53', 'bags', 0.11], ['Plaster sand', 'm³', 0.02]],
  B030: [['RMC M30', 'm³', 1.0], ['TMT Fe500D 10mm', 'MT', 0.125]],
  B040: [['Fly-ash bricks', 'nos', 500], ['Cement PPC', 'bags', 1.3]],
  B050: [['CPVC pipes 25mm', 'rm', 1.05]],
  B060: [['Cement PPC', 'bags', 0.11]],
  C030: [['RMC M25', 'm³', 1.6], ['Anchor bolts M24', 'sets', 1]],
  C040: [['RMC M25', 'm³', 1.0], ['TMT Fe500D 16mm', 'MT', 0.135]],
  D050: [['Workstation modules', 'nos', 1]],
  D060: [['Touch-up paint', 'ltr', 0.5]],
};
const MATINFO = {
  'RMC M30': [5900, 2, ['UltraTech RMC', 'Nuvoco RMC', 'ACC RMC']], 'RMC M25': [5500, 2, ['UltraTech RMC', 'Nuvoco RMC', 'ACC RMC']],
  'TMT Fe500D 12mm': [61500, 3, ['Jindal Steel dealer', 'SAIL dealer', 'Tata Tiscon dealer']], 'TMT Fe500D 10mm': [62000, 3, ['SAIL dealer', 'Jindal Steel dealer', 'Tata Tiscon dealer']], 'TMT Fe500D 16mm': [61000, 3, ['Jindal Steel dealer', 'SAIL dealer', 'Tata Tiscon dealer']],
  'Binding wire': [85, 5, ['Shree Hardware', 'Om Traders', 'Nagpur Steel Mart']], 'AAC blocks 200mm': [4800, 3, ['Magicrete', 'Biltech', 'Siporex']], 'Block jointing mortar': [420, 3, ['Magicrete', 'UltraTech Building Solutions', 'Saint-Gobain Weber']],
  'PVC conduit 25mm': [68, 3, ['Finolex dealer', 'Polycab dealer', 'Precision Pipes']], 'Cement OPC 53': [380, 2, ['ACC dealer', 'UltraTech dealer', 'Ambuja dealer']], 'Cement PPC': [360, 2, ['UltraTech dealer', 'ACC dealer', 'Ambuja dealer']],
  'Plaster sand': [2200, 5, ['Kanhan Sand Supply', 'Wainganga Minerals', 'Shree Sand']], 'Fly-ash bricks': [6.2, 5, ['Shri Bricks', 'Vidarbha Fly-ash Products', 'Om Bricks']], 'CPVC pipes 25mm': [145, 3, ['Astral dealer', 'Ashirvad dealer', 'Supreme dealer']],
  'Anchor bolts M24': [2400, 0, ['PEB vendor', 'Fastener House', 'Steelfab']], 'Workstation modules': [38000, 0, ['Featherlite', 'Godrej Interio', 'Durian Office']], 'Touch-up paint': [420, 5, ['Asian Paints dealer', 'Berger dealer', 'Nerolac dealer']],
};
/* WBS templates: [code, name, unit, typical qty at basis, weight %, tag] — tag links an element to a DPR activity on the project */
const WBS_T = [
  { id: 'T-INST', name: 'Institutional / hospital building – RCC G+N', type: 'EPC building', basis: 50000, ver: 'v2', by: 'Project Planning Head', on: '2026-01-12', els: [
    ['1', 'Pre-construction & mobilization'], ['1.1', 'Design & GFC drawings', 'LS', 1, 1], ['1.2', 'Statutory approvals & NOCs', 'LS', 1, 1], ['1.3', 'Mobilization & site setup', 'LS', 1, 1],
    ['2', 'Substructure'], ['2.1', 'Excavation & PCC', 'm³', 6500, 3], ['2.2', 'Raft & footings – RCC', 'm³', 1900, 7], ['2.3', 'Plinth & basement walls', 'm³', 850, 4],
    ['3', 'Superstructure'], ['3.1', 'RCC frame – columns, beams, slabs', 'm³', 2900, 22, 'RCC'], ['3.2', 'Staircase & lift core', 'm³', 320, 4],
    ['4', 'Masonry & plaster'], ['4.1', 'Block masonry', 'm³', 1330, 6, 'MAS'], ['4.2', 'Internal plaster', 'm²', 30000, 4, 'PLA'], ['4.3', 'External plaster', 'm²', 9000, 2],
    ['5', 'MEP services'], ['5.1', 'Electrical conduiting & wiring', 'rm', 21000, 8, 'CON'], ['5.2', 'Plumbing & drainage', 'rm', 7500, 6], ['5.3', 'Medical gas, HVAC & fire fighting', 'LS', 1, 6],
    ['6', 'Finishes'], ['6.1', 'Flooring & tiling', 'm²', 15000, 6], ['6.2', 'Doors, windows & joinery', 'nos', 420, 4], ['6.3', 'Painting', 'm²', 42000, 5],
    ['7', 'External works'], ['7.1', 'Roads, paving & drainage', 'm²', 6000, 5],
    ['8', 'Testing, commissioning & handover'], ['8.1', 'Testing & commissioning', 'LS', 1, 3], ['8.2', 'Snagging & handover file', 'LS', 1, 2]] },
  { id: 'T-RES', name: 'Residential tower – RCC with basements', type: 'In-house residential', basis: 100000, ver: 'v1', by: 'Project Planning Head', on: '2025-06-20', els: [
    ['1', 'Approvals & mobilization'], ['1.1', 'RERA, plan approval & NOCs', 'LS', 1, 2], ['1.2', 'Mobilization & site setup', 'LS', 1, 1],
    ['2', 'Substructure'], ['2.1', 'Excavation & shoring', 'm³', 22000, 4], ['2.2', 'Raft & basement RCC', 'm³', 5200, 9],
    ['3', 'Superstructure'], ['3.1', 'RCC frame – stilt to terrace', 'm³', 8800, 24, 'RCC'],
    ['4', 'Masonry & plaster'], ['4.1', 'Brick masonry', 'm³', 3100, 8, 'MAS'], ['4.2', 'Internal plaster', 'm²', 52000, 6, 'PLA'], ['4.3', 'External plaster', 'm²', 14000, 3],
    ['5', 'MEP services'], ['5.1', 'Concealed plumbing', 'rm', 14000, 6, 'PLB'], ['5.2', 'Electrical conduiting & wiring', 'rm', 30000, 6], ['5.3', 'Lifts, fire & STP', 'LS', 1, 4],
    ['6', 'Finishes'], ['6.1', 'Flooring & tiling', 'm²', 42000, 9], ['6.2', 'Doors & windows', 'nos', 880, 4], ['6.3', 'Painting', 'm²', 95000, 6],
    ['7', 'External & amenities'], ['7.1', 'Roads, landscape & clubhouse', 'LS', 1, 5],
    ['8', 'OC & possession'], ['8.1', 'OC, snagging & Ready for Possession', 'LS', 1, 3]] },
  { id: 'T-IND', name: 'Industrial PEB warehouse + admin block', type: 'EPC industrial', basis: 50000, ver: 'v1', by: 'Project Planning Head', on: '2026-04-02', els: [
    ['1', 'Pre-construction'], ['1.1', 'Survey & mobilization', 'LS', 1, 2],
    ['2', 'Foundations'], ['2.1', 'Excavation & footings', 'm³', 1600, 8], ['2.2', 'Pedestals & anchor bolts', 'nos', 140, 5, 'PED'],
    ['3', 'PEB structure'], ['3.1', 'PEB supply', 'MT', 260, 18], ['3.2', 'PEB erection', 'MT', 260, 8], ['3.3', 'Roof & wall cladding', 'm²', 7800, 10],
    ['4', 'Admin block'], ['4.1', 'RCC frame (G+2)', 'm³', 560, 9, 'ADM'], ['4.2', 'Masonry & finishes', 'm²', 1800, 8],
    ['5', 'Industrial flooring'], ['5.1', 'FM2 trimix flooring', 'm²', 4500, 12],
    ['6', 'Services'], ['6.1', 'Electrical & lighting', 'LS', 1, 8], ['6.2', 'Fire fighting', 'LS', 1, 4],
    ['7', 'External works'], ['7.1', 'Docks, roads & drainage', 'm²', 5000, 6],
    ['8', 'Handover'], ['8.1', 'Snagging & handover', 'LS', 1, 2]] },
  { id: 'T-FIT', name: 'Commercial interior fit-out', type: 'EPC interiors', basis: 15000, ver: 'v1', by: 'Project Planning Head', on: '2026-03-01', els: [
    ['1', 'Site preparation'], ['1.1', 'Demolition & site prep', 'LS', 1, 3],
    ['2', 'Partitions & ceiling'], ['2.1', 'Partitions (gypsum & glass)', 'm²', 2600, 14], ['2.2', 'False ceiling', 'm²', 13000, 10],
    ['3', 'Services'], ['3.1', 'Electrical & data points', 'pts', 1400, 14], ['3.2', 'HVAC', 'LS', 1, 14],
    ['4', 'Flooring & joinery'], ['4.1', 'Flooring', 'm²', 13500, 12], ['4.2', 'Joinery & storage', 'nos', 160, 8],
    ['5', 'Furniture'], ['5.1', 'Workstations & furniture installation', 'nos', 300, 15, 'FUR'],
    ['6', 'Handover'], ['6.1', 'Snag rectification', 'nos', 120, 6, 'SNG'], ['6.2', 'Handover file & sign-off', 'LS', 1, 4]] },
];
const TAGMAP = { P1: { RCC: 'A050', MAS: 'A060', CON: 'A070', PLA: 'A080' }, P2: { RCC: 'B030', MAS: 'B040', PLB: 'B050', PLA: 'B060' }, P3: { PED: 'C030', ADM: 'C040' }, P4: { FUR: 'D050', SNG: 'D060' } };

/* RACI */
const RACI_ROLES = [['MD', 'MD'], ['PPH', 'Project Planning Head'], ['PMCOM', 'PM – Commercial'], ['PMCIV', 'PM – Civil'], ['PMC', 'PMC'], ['SE', 'Site Engineer'], ['SS', 'Site Supervisor'], ['QE', 'Quality Engineer'], ['SO', 'Safety Officer'], ['BILL', 'Billing Supervisor'], ['STORE', 'Store Keeper'], ['ACC', 'Accounts'], ['CON', 'Contractor']];
const RACI_T = [
  ['Pre-construction', 'Enquiry registration & go / no-go', 'D-01', { PMCOM: 'R', PPH: 'A', MD: 'C', PMCIV: 'C' }],
  ['Pre-construction', 'Estimate & BOQ', 'D-02', { PMCOM: 'R', PMCIV: 'C', PPH: 'A', MD: 'I' }],
  ['Pre-construction', 'Costing & margin approval', 'D-02', { PMCOM: 'R', PPH: 'A', MD: 'C' }],
  ['Pre-construction', 'Contract & work order', 'D-21', { PMCOM: 'R', MD: 'A', PPH: 'C', ACC: 'I' }],
  ['Planning', 'WBS assignment from template', 'D-05', { PMCIV: 'R', PPH: 'A', PMC: 'C', SE: 'I', PMCOM: 'C' }],
  ['Planning', 'Baseline schedule & re-baseline', 'D-05', { PMCIV: 'R', MD: 'A', PMC: 'C', SE: 'I' }],
  ['Planning', '2-week look-ahead plan', 'D-06', { SE: 'R', PMCIV: 'A', PMC: 'C', STORE: 'I' }],
  ['Site reporting', 'Daily Progress Report', 'D-08', { SE: 'R', PMCIV: 'A', SS: 'C', PMC: 'I', MD: 'I' }],
  ['Site reporting', 'Labour attendance & work allotment', 'D-09', { SS: 'R', SE: 'A', CON: 'C' }],
  ['Site reporting', 'Weekly progress report', 'D-11', { PMCIV: 'A/R', PMC: 'C', MD: 'I' }],
  ['Site reporting', 'Monthly project MIS', 'D-40', { PMCOM: 'A/R', PMCIV: 'C', PMC: 'C', MD: 'I' }],
  ['Procurement & stores', 'Material indent against BOQ', 'D-19', { SE: 'R', PMCIV: 'A', STORE: 'C', PMCOM: 'I' }],
  ['Procurement & stores', 'Comparative statement & PO', 'D-20/21', { PMCOM: 'A/R', MD: 'C', STORE: 'I', PMCIV: 'C' }],
  ['Procurement & stores', 'GRN at site', 'D-22', { STORE: 'R', SS: 'C', SE: 'A', PMCOM: 'I' }],
  ['Procurement & stores', 'Material issue against DPR work', 'D-23', { STORE: 'R', SE: 'A', CON: 'I', SS: 'C' }],
  ['Procurement & stores', 'Material reconciliation', 'D-24', { BILL: 'R', PMCIV: 'A', SE: 'C', MD: 'I' }],
  ['Quality', 'Inspection checklist & pour card', 'D-25/26', { SE: 'R', PMCIV: 'A', QE: 'C', CON: 'I' }],
  ['Quality', 'Material testing & NCR', 'D-27/28', { QE: 'R', PMCIV: 'A', PMC: 'C', CON: 'I' }],
  ['Safety', 'Induction, toolbox talk & permit to work', 'S-01–05', { SO: 'R', SE: 'A', CON: 'C', PMCIV: 'I' }],
  ['Safety', 'Incident reporting & investigation', 'S-07', { SO: 'R', PMCIV: 'A', SE: 'C', MD: 'I' }],
  ['Changes', 'Change request & classification', 'D-38', { SE: 'R', PMCIV: 'A', PMCOM: 'C', PMC: 'C', MD: 'C' }],
  ['Changes', 'Variation order to client', 'D-37', { PMCOM: 'R', MD: 'A', PMCIV: 'C' }],
  ['Billing', 'Measurement book & contractor bill', 'D-29/31', { BILL: 'R', PMCOM: 'A', PMCIV: 'C', CON: 'C', ACC: 'I' }],
  ['Billing', 'Client RA bill & collection', 'D-30/34', { BILL: 'R', PMCOM: 'A', ACC: 'C', MD: 'I' }],
  ['Close-out', 'Snag list & handover file', 'D-45/46', { SE: 'R', PMCIV: 'A', PMC: 'C', PMCOM: 'C', MD: 'I' }],
];

function wbsBuild(tpl, pid, scale, pcMap, resp) {
  const tags = TAGMAP[pid] || {}; const els = []; tplTiming(tpl);
  tpl.els.forEach(([c, n, u, tq, w, tag, sd, du]) => {
    if (!u) { els.push({ c, n, lvl: 1, resp: (resp || {})[c] || '' }); return; }
    const qty = u === 'LS' ? 1 : Math.round(tq * scale);
    els.push({ c, n, lvl: 2, u, qty, w, tag: tag || '', dpr: tag && tags[tag] ? tags[tag] : '', pc0: (pcMap || {})[c] || 0, done0: 0, tsd: sd, tdur: du });
  });
  return { tid: tpl.id, tname: tpl.name, ver: tpl.ver, scale, on: TODAY, by: 'PM – Civil', els, tdays: tpl.days };
}
function seedExtra(S) {
  S.wbsT = JSON.parse(JSON.stringify(WBS_T));
  S.raciT = JSON.parse(JSON.stringify(RACI_T));
  S.wbs = {}; S.raci = {}; S.team = {};
  const T = id => S.wbsT.find(t => t.id === id);
  const assign = (pid, tid, scale, pc, on) => { S.wbs[pid] = wbsBuild(T(tid), pid, scale, pc); S.wbs[pid].on = on; S.wbs[pid].by = 'PM – Civil'; S.raci[pid] = JSON.parse(JSON.stringify(S.raciT)); };
  assign('P1', 'T-INST', 1.24, { '1.1': 100, '1.2': 100, '1.3': 100, '2.1': 100, '2.2': 100, '2.3': 100, '3.1': 78, '3.2': 62, '4.1': 45, '4.2': 6, '5.1': 30, '5.2': 22 }, '2026-02-20');
  assign('P2', 'T-RES', 1.18, { '1.1': 100, '1.2': 100, '2.1': 100, '2.2': 100, '3.1': 82, '4.1': 58, '4.2': 22, '5.1': 41, '5.2': 35, '4.3': 5 }, '2025-09-05');
  assign('P3', 'T-IND', 0.96, { '1.1': 100, '2.1': 100, '2.2': 64, '4.1': 38, '3.1': 20 }, '2026-06-29');
  assign('P4', 'T-FIT', 0.97, { '1.1': 100, '2.1': 100, '2.2': 100, '3.1': 100, '3.2': 100, '4.1': 100, '4.2': 100, '5.1': 85, '6.1': 30, '6.2': 40 }, '2026-05-26');
  assign('P6', 'T-INST', 0.62, Object.fromEntries(T('T-INST').els.filter(x => x[2]).map(x => [x[0], 100])), '2025-09-22');
  // resp per L1
  const RESP = { P1: { '2': 'Shree Ganesh Constructions', '3': 'Shree Ganesh Constructions', '4': 'Patil Labour Contractors', '5': 'Om Sai Electricals / Aqua Plumbing', '6': 'To be tendered', '7': 'To be tendered', '1': 'MG in-house', '8': 'MG in-house' }, P2: { '3': 'Bhole Shuttering Works', '4': 'Vardan direct gang', '5': 'Aqua Plumbing Services', '2': 'Bhole Shuttering Works', '1': 'Vardan in-house' }, P3: { '2': 'Siddhi Infra', '3': 'PEB vendor', '4': 'Siddhi Infra', '1': 'MG in-house' }, P4: { '2': 'Interio Works', '3': 'Om Sai Electricals', '4': 'Interio Works', '5': 'Interio Works', '6': 'Interio Works', '1': 'MG in-house' } };
  Object.entries(RESP).forEach(([pid, m]) => S.wbs[pid].els.forEach(e => { const r = m[e.c.split('.')[0]]; if (r) e.resp = r; }));
  S.projects.forEach(p => { S.team[p.id] = { MD: 'Director', PPH: 'S. Bhoyar', PMCOM: 'N. Agrawal', PMCIV: p.pm, PMC: 'P. Wankhede', SE: p.se, SS: { P1: 'D. Ingle', P2: 'H. Lanjewar', P3: 'L. Bawane', P4: 'R. Pande' }[p.id] || '—', QE: 'V. Thakre', SO: 'M. Shaikh', BILL: 'Y. Chafle', STORE: { P1: 'D. Ingle', P2: 'H. Lanjewar', P3: 'L. Bawane', P4: 'K. Kale' }[p.id] || '—', ACC: 'K. Joshi', CON: { P1: 'Shree Ganesh Constructions', P2: 'Bhole Shuttering Works', P3: 'Siddhi Infra', P4: 'Interio Works', P6: 'Shree Ganesh Constructions' }[p.id] || '—' }; });
  S.raci.P1[11][3].PMC = 'C'; // a project-level tweak to show it differs from template

  /* --- tag DPR work with its WBS element; keep sample quantities within each element's scope --- */
  S.dprs.forEach(d => d.acts.forEach(a => { a.wbs = wbsCodeFor(S, d.pid, a.a); delete a.cum; }));
  Object.entries(S.wbs).forEach(([pid, w]) => w.els.filter(e => e.dpr).forEach(e => { const acts = S.dprs.filter(d => d.pid === pid).flatMap(d => d.acts.filter(a => a.a === e.dpr)); const sum = acts.reduce((s, a) => s + a.act, 0), cap = e.qty * e.pc0 / 100 * 0.8; if (sum > cap && sum > 0) { const f = cap / sum; acts.forEach(a => { a.act = Math.round(a.act * f * 10) / 10; a.plan = Math.max(1, Math.round(a.plan * f)); }); } }));
  /* --- material issue on every DPR (D-23 aligned with D-08) --- */
  const R = rng(7);
  const over = { 'P1|Cement OPC 53': 0.05, 'P3|TMT Fe500D 16mm': 0.06 };
  S.dprs.forEach(d => { d.iss = []; d.acts.forEach(a => (NORMS[a.a] || []).forEach(([item, u, n]) => { const theo = a.act * n; const ov = over[d.pid + '|' + item] ?? (R() * 0.045 - 0.008); const q = theo * (1 + ov); const rd = u === 'MT' ? 2 : u === 'nos' && item !== 'Fly-ash bricks' ? 0 : item === 'Fly-ash bricks' ? -1 : 1; const round = v => rd < 0 ? Math.round(v / 10) * 10 : +v.toFixed(rd); d.iss.push({ a: a.a, item, u, theo: round(theo), qty: round(q), wbs: wbsCodeFor(S, d.pid, a.a) }); })); });
  /* WBS done0 so that cumulative = planned % at today */
  Object.entries(S.wbs).forEach(([pid, w]) => w.els.forEach(e => { if (e.dpr) { const sum = S.dprs.filter(d => d.pid === pid).reduce((s, d) => s + d.acts.filter(a => a.a === e.dpr).reduce((x, a) => x + a.act, 0), 0); e.done0 = Math.max(0, Math.round(e.qty * e.pc0 / 100 - sum)); } }));
  S.projects.forEach(p => { if (S.wbs[p.id] && p.stage >= 6) p.act = Math.round(wbsPct(S, p.id)); });

  /* --- material master, POs, comparative statements, GRNs --- */
  S.mm = {}; S.pos = []; S.cs = []; S.grns = []; let po = 790, grn = 400;
  const dates = [...new Set(S.dprs.map(d => d.date))].sort();
  ['P1', 'P2', 'P3', 'P4'].forEach(pid => {
    const items = {}; S.dprs.filter(d => d.pid === pid).forEach(d => d.iss.forEach(i => { items[i.item] = items[i.item] || { item: i.item, unit: i.u, iss: 0, wbs: new Set() }; items[i.item].iss += i.qty; items[i.item].wbs.add(i.wbs); }));
    const code = P2code(S, pid);
    S.mm[pid] = Object.values(items).map(it => {
      const [rate, allow, vend] = MATINFO[it.item]; const daily = it.iss / 22; const rmc = /^RMC/.test(it.item);
      const min = rmc ? 0 : +(daily * 4).toFixed(it.unit === 'MT' ? 1 : 0); const open = rmc ? 0 : +(daily * 6).toFixed(it.unit === 'MT' ? 2 : 0);
      let close = rmc ? 0 : daily * (3 + R() * 5); if (['P1|TMT Fe500D 12mm', 'P3|TMT Fe500D 16mm', 'P1|Binding wire'].includes(pid + '|' + it.item)) close = min * 0.45;
      const G = Math.max(0, it.iss + close - open); const step = rmc ? 2 : 5; const gd = dates.filter((_, i) => i % step === 1); const n = Math.max(1, gd.length);
      const poNo = 'PO/26/0' + (po++); const poQty = +(G * (rmc ? 1.25 : 1.15)).toFixed(it.unit === 'MT' ? 2 : 0);
      S.cs.push({ id: 'CS/' + code + '/' + (S.cs.length + 31), pid, date: '2026-10-14', item: it.item, qty: poQty, unit: it.unit, quotes: vend.map((v, k) => [v, Math.round(rate * (1 + (k ? 0.03 + R() * 0.06 : 0)))]), rec: vend[0], reason: 'L1 rate, delivery within 48 h', appr: poQty * rate > 2500000 ? 'MD' : 'PM – Commercial' });
      S.pos.push({ id: poNo, pid, date: '2026-10-15', vendor: vend[0], item: it.item, unit: it.unit, qty: poQty, rate, ind: 'IND/' + code + '/' + (60 + S.pos.length), due: '2026-11-25', status: 'Open' });
      let left = G; gd.forEach((dt, k) => { const last = k === n - 1; let q = last ? left : G / n * (0.8 + R() * 0.4); q = it.unit === 'MT' ? +q.toFixed(2) : Math.round(q); left -= q; const short = pid === 'P3' && it.item.startsWith('TMT') && k % 2 === 1 ? +(q * 0.04).toFixed(2) : 0; S.grns.push({ id: 'GRN/' + code + '/' + (grn++), date: dt, pid, po: poNo, sup: vend[0], ch: vend[0].slice(0, 3).toUpperCase() + '-' + (20000 + Math.floor(R() * 9000)), veh: 'MH40 ' + ['AK', 'BL', 'FC', 'Z'][k % 4] + ' ' + (1000 + Math.floor(R() * 8999)), item: it.item, unit: it.unit, qc: +(q + short).toFixed(2), qr: q, sd: short ? short + ' ' + it.unit + ' short' : '', acc: short ? 'Accepted (short)' : 'Accepted', by: S.team[pid].STORE }); });
      return { item: it.item, unit: it.unit, rate, allow, open, min, wbs: [...it.wbs].filter(Boolean).join(', '), vendor: vend[0] };
    });
  });
  S.grns.sort((a, b) => a.date < b.date ? 1 : -1);
  S.grns.forEach(g => g.ver = S.projects.find(p => p.id === g.pid).se);
  // the pending TMT 12mm PO for P1 already in indents (PO/26/0841): open balance, nothing received yet
  S.pos.push({ id: 'PO/26/0841', pid: 'P1', date: '2026-11-14', vendor: 'Jindal Steel dealer', item: 'TMT Fe500D 12mm', unit: 'MT', qty: 28, rate: 61500, ind: 'IND/MG2601/118', due: '2026-11-20', status: 'Open' });
  S.pos.push({ id: 'PO/26/0836', pid: 'P2', date: '2026-11-13', vendor: 'SAIL dealer', item: 'TMT Fe500D 10mm', unit: 'MT', qty: 24, rate: 62000, ind: 'IND/VB2501/233', due: '2026-11-19', status: 'Open' });
  S.physRatio = { 'P1|Cement OPC 53': 0.982, 'P3|TMT Fe500D 16mm': 0.975, 'P2|Fly-ash bricks': 0.993 };
  S.physDate = '2026-11-14';
  planSeed(S);
  seedPre(S);
  seedRA(S); seedFlow(S);
}
function P2code(S, pid) { return S.projects.find(p => p.id === pid).code.replace('-', ''); }
function wbsCodeFor(S, pid, dpr) { const w = S.wbs[pid]; if (!w) return ''; const e = w.els.find(x => x.dpr === dpr); return e ? e.c : ''; }
function wbsActs(S, pid, e, upto) { return S.dprs.filter(d => d.pid === pid && (!upto || d.date <= upto)).reduce((s, d) => s + d.acts.filter(a => a.wbs ? a.wbs === e.c : (e.dpr && a.a === e.dpr)).reduce((x, a) => x + a.act, 0), 0); }
function wbsBase(e) { return e.u === 'LS' ? e.pc0 : (e.dpr ? e.done0 : e.qty * e.pc0 / 100); }
function wbsDone(S, pid, e, upto) { return wbsBase(e) + wbsActs(S, pid, e, upto); }
function wbsElPct(S, pid, e, upto) { const d = wbsDone(S, pid, e, upto); return Math.min(100, e.u === 'LS' ? d : d / e.qty * 100); }
function wbsPct(S, pid) { const w = S.wbs[pid]; if (!w) return 0; const l2 = w.els.filter(e => e.lvl === 2); const tw = l2.reduce((s, e) => s + e.w, 0); return l2.reduce((s, e) => s + e.w * wbsElPct(S, pid, e), 0) / (tw || 1); }

const SLA = { cr: 2, cbill: 5, indent: 1, pour: 1, margin: 2, rebase: 1, resched: 2 };
const _PMAP = {
  P1: { '1.3': 'A010', '2.1': 'A020', '2.2': 'A030', '2.3': 'A040', '3.1': 'A050', '3.2': 'A050', '4.1': 'A060', '4.2': 'A080', '4.3': 'A080', '5.1': 'A070', '5.2': 'A070', '5.3': 'A090', '6.1': 'A100', '6.2': 'A100', '6.3': 'A100', '7.1': 'A110', '8.1': 'A120', '8.2': 'A120' },
  P2: { '1.2': 'B010', '2.1': 'B010', '2.2': 'B020', '3.1': 'B030', '4.1': 'B040', '4.2': 'B060', '4.3': 'B060', '5.1': 'B050', '5.2': 'B050', '5.3': 'B080', '6.1': 'B070', '6.2': 'B070', '6.3': 'B090', '7.1': 'B090', '8.1': 'M990' },
  P3: { '1.1': 'C010', '2.1': 'C020', '2.2': 'C030', '3.1': 'C050', '3.2': 'C050', '3.3': 'C060', '4.1': 'C040', '4.2': 'C040', '5.1': 'C070', '6.1': 'C080', '6.2': 'C080', '7.1': 'C080', '8.1': 'M300' },
  P4: { '1.1': 'D010', '2.1': 'D020', '2.2': 'D020', '3.1': 'D030', '3.2': 'D030', '4.1': 'D040', '4.2': 'D040', '5.1': 'D050', '6.1': 'D060', '6.2': 'D060' },
};

const ENQ_STAGES = ['Enquiry registered', 'BOQ & drawings received', 'BOQ vs drawing check', 'Client queries', 'BOQ finalisation', 'Rate analysis', 'Quotation & approval', 'Submitted to client', 'Won – project & WBS'];
const RATE_DEFAULT = { wastage: 2, pf: 8.5, profit: 20, liftPer: 10, step: 3, stgBands: [[3, 0], [6, 15], [11, 30], [999, 55]] };
