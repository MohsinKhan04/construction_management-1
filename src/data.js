/* ================= SOP reference (parsed from the two manuals) ================= */
const SOP = __SOP__;
/* "Today" for the whole app. On the company server it is the real date (this device's calendar date) — sync.js switches
   to it as soon as the server answers, and moves it on at midnight. The demo copy (Claude artifact, a file opened without
   the server) stays on the day its sample data was made, so the sample DPRs, bills and alerts keep making sense. */
/* the phone layout: narrow screens, and phones turned sideways (short screen, touch) */
const PHONE_MQ = '(max-width:820px),(max-height:500px) and (pointer:coarse)';
const DEMO_DAY = '2026-11-16';
const realDay = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
let TODAY = DEMO_DAY;
/* financial year (1 April – 31 March): fyOf('2026-11-16') = '26-27', fyOf('2027-04-01') = '27-28'. Documents numbered by year
   (enquiries ENQ/26-27/…, quotations Q-26-…, purchase orders PO/26/…) take the year of the day they are created; old numbers never change. */
const fyOf = d => { const y = +String(d).slice(0, 4), m = +String(d).slice(5, 7); const s = m >= 4 ? y : y - 1; return String(s % 100).padStart(2, '0') + '-' + String((s + 1) % 100).padStart(2, '0'); };
/* next number in a series = highest number already used with this prefix + 1 (a number is never given twice, even after a deletion) */
const nextNo = (ids, prefix, first = 1) => { let m = first - 1; ids.forEach(id => { id = String(id || ''); if (id.startsWith(prefix)) { const n = parseInt(id.slice(prefix.length), 10); if (n > m) m = n; } }); return m + 1; };
const WDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* ---------- date + number helpers ---------- */
const D = s => new Date(s + 'T00:00:00Z');
const iso = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const diff = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fd = s => { if (!s) return '—'; const d = D(s); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
const fds = s => { if (!s) return '—'; const d = D(s); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
const dow = s => D(s).getUTCDay();
const workDaysBetween = (a, b) => { let n = 0, c = a; while (c < b) { c = addDays(c, 1); if (dow(c) !== 0) n++; } return n; };
const addWorkDays = (s, n) => { let c = s; while (n > 0) { c = addDays(c, 1); if (dow(c) !== 0 && dow(c) !== 6) n--; } return c; };
const inr = n => { if (n == null || isNaN(n)) return '—'; const a = Math.abs(n), s = n < 0 ? '−' : '';
  if (a >= 1e7) return s + '₹' + (a / 1e7).toFixed(2) + ' Cr'; if (a >= 1e5) return s + '₹' + (a / 1e5).toFixed(2) + ' L';
  return s + '₹' + Math.round(a).toLocaleString('en-IN'); };
const inrFull = n => '₹' + Math.round(n).toLocaleString('en-IN');
const pct = (n, d = 0) => (n == null || isNaN(n)) ? '—' : n.toFixed(d) + '%';
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- Delegation of Authority (placeholders per manual — replace with actual DOA) ---------- */
const DOA_DEFAULT = { minMargin: 12, contractMD: 2500000, raBillMD: 1000000, variationMD: 500000, compStmt: 25000, indentTol: 10, scheduleSlipMD: 10, stockTol: 1, retention: 5, tds: 1, advRecovery: 10, apReason: 1000000 };

const ROLES = ['MD', 'Project Planning Head', 'PM – Commercial', 'PM – Civil', 'PMC', 'Site Engineer', 'Quality Engineer', 'Safety Officer', 'Billing Engineer', 'Accounts', 'Sales Manager', 'Sales Executive'];
const PEOPLE = { 'MD': 'Director', 'Project Planning Head': 'S. Bhoyar', 'PM – Commercial': 'N. Agrawal', 'PM – Civil': 'R. Deshmukh', 'PMC': 'P. Wankhede', 'Site Engineer': 'A. Kulkarni', 'Quality Engineer': 'V. Thakre', 'Safety Officer': 'M. Shaikh', 'Billing Engineer': 'R. Kale', 'Accounts': 'K. Joshi', 'Sales Manager': 'Yogesh Chaudhari', 'Sales Executive': 'Sandesh Kamble' };

/* ---------- lifecycle (estimation → handover), mapped to both entities' workflows ---------- */
const STAGES = [
  { k: 'enq', t: 'Enquiry & Qualification', inh: 'Project Concept & DPR', epcWf: [1], inhWf: [1], docs: ['D-01'], gate: 'Go / no-go recorded — Project Planning Head (MD above value threshold)', inhGate: 'DPR & budget approved by MD / Board' },
  { k: 'survey', t: 'Site Survey', inh: 'Design Approval', epcWf: [2], inhWf: [1], docs: ['D-01'], gate: 'Survey report reviewed by Project Planning Head before costing', inhGate: 'Drawing set signed off by Project Planning Head' },
  { k: 'boq', t: 'Estimate, BOQ & Costing', inh: 'BOQ & Tendering', epcWf: [3], inhWf: [2], docs: ['D-02', 'D-20'], gate: 'Margin at or above policy minimum, else MD approval', inhGate: 'Min. 3 bids; comparative statement approved' },
  { k: 'proposal', t: 'Proposal & Negotiation', inh: 'Statutory Approvals & RERA', epcWf: [4], inhWf: [1, 10], docs: ['D-01', 'D-12'], gate: 'Client written acceptance / LOI; concessions re-approved', inhGate: 'RERA, building plan, EC and fire NOC logged' },
  { k: 'contract', t: 'Contract & Work Order', inh: 'Contractor Award', epcWf: [5], inhWf: [2], docs: ['D-03', 'D-21'], gate: 'Signed contract matches proposal; MD above threshold', inhGate: 'Work order + contract signed; BG received' },
  { k: 'plan', t: 'Planning & Baseline', inh: 'Planning & Baseline', epcWf: [7], inhWf: [4], docs: ['D-05', 'D-06', 'D-25', 'D-15'], gate: 'Baseline schedule locked & shared with client', inhGate: 'Baseline approved by Project Planning Head' },
  { k: 'mob', t: 'Mobilization', inh: 'Site Mobilization', epcWf: [6], inhWf: [3, 10], docs: ['S-01', 'S-10'], gate: 'Mobilization plan approved; kick-off with client', inhGate: 'Site handover certificate; labour compliance verified' },
  { k: 'exec', t: 'Execution & Monitoring', inh: 'Execution & Monitoring', epcWf: [7, 8, 9, 10, 11], inhWf: [4, 5, 6, 7, 8, 9], docs: ['D-08', 'D-09', 'D-11', 'D-19', 'D-22', 'D-23', 'D-26', 'D-27', 'D-28', 'D-29', 'D-30', 'D-31', 'D-36', 'D-38', 'S-02', 'S-04', 'S-05'], gate: 'Milestones certified; variations approved before work', inhGate: 'Stage quality sign-off unlocks next stage' },
  { k: 'complete', t: 'Completion & Snagging', inh: 'Completion & OC', epcWf: [12], inhWf: [11], docs: ['D-45', 'D-24'], gate: 'Joint inspection; punch list agreed', inhGate: 'OC obtained; snag list 100% re-verified' },
  { k: 'handover', t: 'Handover & DLP', inh: 'Handover & Retention', epcWf: [12], inhWf: [11], docs: ['D-46', 'D-35'], gate: 'Client sign-off; DLP tracked; retention released', inhGate: 'Final bill settled; unit Ready for Possession' },
];

/* ---------- seed data (demo) ---------- */
function seed() {
  const S = { v: 9, role: 'MD', ent: null, pf: 'ALL', doa: { ...DOA_DEFAULT }, audit: [] };
  S.projects = [
    { id: 'P1', code: 'MG-2601', name: 'Sai Multispeciality Hospital – New Wing', short: 'Sai Hospital Wing', ent: 'EPC', client: 'Sai Healthcare Trust', loc: 'Wardha', scope: 'G+4 RCC hospital block, 62,000 sq ft, with medical gas & HVAC', value: 184000000, vars: 6200000, stage: 7, start: '2026-03-02', end: '2027-05-31', fend: '2027-06-21', plan: 52, act: 46, pm: 'R. Deshmukh', se: 'A. Kulkarni', margin: 14.2, retentionPct: 5 },
    { id: 'P2', code: 'VB-2501', name: 'Vardan Residency – Tower B (G+11)', short: 'Vardan Tower B', ent: 'INH', client: 'Vardan Buildcon (own project)', loc: 'Besa, Nagpur', scope: '88 apartments, 2 basements, RERA registered', value: 325000000, vars: 0, stage: 7, start: '2025-09-15', end: '2027-09-30', fend: '2027-10-08', plan: 47, act: 46, pm: 'G. Raut', se: 'S. Meshram', margin: null },
    { id: 'P3', code: 'MG-2604', name: 'Warehouse & Admin Block – MIDC Butibori', short: 'Butibori Warehouse', ent: 'EPC', client: 'Kesar Agro Logistics', loc: 'MIDC Butibori', scope: 'PEB warehouse 48,000 sq ft + G+2 admin block', value: 92000000, vars: 1850000, stage: 7, start: '2026-07-06', end: '2027-03-31', fend: '2027-04-28', plan: 31, act: 21, pm: 'R. Deshmukh', se: 'T. Gajbhiye', margin: 11.4 },
    { id: 'P4', code: 'MG-2602', name: 'Corporate Office Interiors – Civil Lines', short: 'Orbit Office Fit-out', ent: 'EPC', client: 'Orbit Fintech Pvt Ltd', loc: 'Civil Lines, Nagpur', scope: '14,500 sq ft office fit-out, 3 floors', value: 21000000, vars: 940000, stage: 8, start: '2026-06-01', end: '2026-11-30', fend: '2026-12-05', plan: 97, act: 94, pm: 'K. Bhagat', se: 'R. Pande', margin: 16.8 },
    { id: 'P5', code: 'VB-2602', name: 'Vardan Greens – Row Houses Phase 1', short: 'Vardan Greens Ph-1', ent: 'INH', client: 'Vardan Buildcon (own project)', loc: 'Wardha Road, Nagpur', scope: '46 row houses, internal roads & amenities', value: 148000000, vars: 0, stage: 3, start: '2027-01-15', end: '2028-06-30', fend: '2028-06-30', plan: 0, act: 0, pm: 'G. Raut', se: '—', margin: null },
    { id: 'P6', code: 'MG-2509', name: 'Shanti Vidya Mandir – G+3 School Block', short: 'Hingna School Block', ent: 'EPC', client: 'Shanti Education Society', loc: 'Hingna', scope: 'G+3 school block, 24 classrooms', value: 64000000, vars: 2300000, stage: 9, start: '2025-10-01', end: '2026-08-14', fend: '2026-08-14', plan: 100, act: 100, pm: 'K. Bhagat', se: 'R. Pande', margin: 13.1, dlpStart: '2026-08-14', dlpEnd: '2027-08-13' },
  ];
  /* stage gate history */
  S.gates = {};
  const gd = { P1: ['2025-11-04', '2025-11-12', '2025-12-02', '2026-01-10', '2026-02-06', '2026-02-20', '2026-03-02'], P2: ['2024-12-10', '2025-02-18', '2025-05-30', '2025-07-21', '2025-08-25', '2025-09-05', '2025-09-15'], P3: ['2026-03-18', '2026-03-26', '2026-04-20', '2026-05-28', '2026-06-15', '2026-06-29', '2026-07-06'], P4: ['2026-03-05', '2026-03-09', '2026-03-24', '2026-04-22', '2026-05-12', '2026-05-26', '2026-06-01', '2026-11-09'], P5: ['2026-04-02', '2026-07-15', '2026-09-30'], P6: ['2025-06-02', '2025-06-10', '2025-07-01', '2025-08-04', '2025-09-01', '2025-09-22', '2025-10-01', '2026-07-20', '2026-08-14'] };
  for (const p in gd) S.gates[p] = gd[p].map((d, i) => ({ i, date: d, by: i === 2 ? 'MD' : 'Project Planning Head' }));

  S.enquiries = [
    { id: 'ENQ/26-27/031', date: '2026-10-08', client: 'Lata Mangeshkar Medical Trust', contact: 'Dr. P. Shende', work: 'OPD block extension, G+2', loc: 'Hingna Road', source: 'Referral', value: 74000000, target: '2026-10-19', status: 'Quoted', quote: 'Q-26-031-R1', quoteVal: 76500000, stage: 3, follow: ['2026-10-22', '2026-10-27'] },
    { id: 'ENQ/26-27/034', date: '2026-10-21', client: 'Nagpur Cold Chain LLP', contact: 'M. Jaiswal', work: 'Cold storage 4,000 MT, PEB', loc: 'Kalmeshwar', source: 'New client', value: 128000000, target: '2026-11-02', status: 'Costing', quote: '', quoteVal: null, stage: 2, follow: [] },
    { id: 'ENQ/26-27/036', date: '2026-11-03', client: 'Shanti Education Society', contact: 'A. Dhote', work: 'Auditorium & sports hall', loc: 'Hingna', source: 'Existing client', value: 38000000, target: '2026-11-12', status: 'Survey', quote: '', quoteVal: null, stage: 1, follow: [] },
    { id: 'ENQ/26-27/037', date: '2026-11-10', client: 'Rathi Textiles', contact: 'S. Rathi', work: 'Factory shed + ETP civil works', loc: 'Butibori', source: 'Tender', value: 56000000, target: '2026-11-19', status: 'Open', quote: '', quoteVal: null, stage: 0, follow: [] },
    { id: 'ENQ/26-27/028', date: '2026-09-15', client: 'Metro Diagnostics', contact: 'R. Kale', work: 'Diagnostic centre interiors', loc: 'Dharampeth', source: 'Referral', value: 18000000, target: '2026-09-24', status: 'Lost', quote: 'Q-26-028', quoteVal: 19200000, stage: 3, reason: 'Price – competitor 8% lower', follow: ['2026-09-27'] },
    { id: 'ENQ/26-27/025', date: '2026-08-28', client: 'Kesar Agro Logistics', contact: 'V. Kesar', work: 'Truck parking & weighbridge', loc: 'Butibori', source: 'Existing client', value: 9500000, target: '2026-09-08', status: 'Won', quote: 'Q-26-025', quoteVal: 9850000, stage: 4, wo: 'KAL/WO/112', follow: ['2026-09-11'] },
  ];
  /* Estimate & BOQ for ENQ 034 (cold storage) — D-02 */
  S.boq = {
    ref: 'ENQ/26-27/034', estNo: 'EST-26-034-R0', overheadPct: 6, markupPct: 14,
    items: [
      ['1.01', 'Earthwork excavation in all soils incl. disposal', 'm³', 3800, 165, 95, 20],
      ['1.02', 'PCC M10 below footings', 'm³', 210, 3950, 650, 120],
      ['2.01', 'RCC M25 footings, pedestals & plinth beams', 'm³', 920, 5600, 1150, 260],
      ['2.02', 'TMT Fe500D reinforcement', 'MT', 112, 61500, 6200, 900],
      ['3.01', 'PEB structure incl. erection (primary + secondary)', 'MT', 265, 92000, 9500, 1800],
      ['3.02', 'PUF insulated roof & wall panels 100 mm', 'm²', 7800, 2150, 180, 60],
      ['4.01', 'Insulated cold-room floor with vapour barrier', 'm²', 3900, 1850, 320, 90],
      ['5.01', 'Electrical works incl. HT panel (provisional)', 'LS', 1, 9200000, 750000, 0],
      ['5.02', 'Refrigeration & ammonia piping (subcontract)', 'LS', 1, 21500000, 0, 650000],
      ['6.01', 'External paving, drainage & boundary wall', 'm²', 5200, 980, 260, 40],
    ]
  };

  /* ---------- baseline schedules (D-05) ---------- */
  const A = (id, n, loc, bs, bf, as, af, pc, crit, ms) => ({ id, n, loc, bs, bf, as, af, pc, crit: !!crit, ms: !!ms });
  S.acts = {
    P1: [
      A('A010', 'Mobilization & site setup', 'Site', '2026-03-02', '2026-03-21', '2026-03-02', '2026-03-24', 100),
      A('A020', 'Excavation & PCC', 'Footprint', '2026-03-16', '2026-04-18', '2026-03-23', '2026-04-29', 100, 1),
      A('A030', 'Raft & footings', 'Footprint', '2026-04-13', '2026-05-30', '2026-04-27', '2026-06-12', 100, 1),
      A('A040', 'Plinth & basement walls', 'Basement', '2026-05-25', '2026-07-04', '2026-06-10', '2026-07-18', 100, 1),
      A('A050', 'RCC frame – G to 4th slab', 'Wing A', '2026-06-29', '2026-11-28', '2026-07-15', '2026-12-19', 78, 1),
      A('A060', 'AAC block masonry', 'G–3rd', '2026-08-24', '2027-01-16', '2026-09-07', '2027-02-06', 45),
      A('A070', 'MEP rough-in (electrical, plumbing)', 'G–2nd', '2026-09-14', '2027-02-13', '2026-10-05', '2027-03-06', 30),
      A('A080', 'Internal plaster', 'G–1st', '2026-10-26', '2027-02-27', '2026-11-09', '2027-03-20', 6, 1),
      A('A090', 'Medical gas, HVAC & fire fighting', 'All floors', '2026-12-07', '2027-03-27', null, '2027-04-10', 0, 1),
      A('A100', 'Flooring, doors & finishes', 'All floors', '2027-01-11', '2027-04-24', null, '2027-05-12', 0, 1),
      A('A110', 'External works & drainage', 'Site', '2027-02-15', '2027-04-30', null, '2027-05-14', 0),
      A('A120', 'Testing, commissioning & snagging', 'All', '2027-04-19', '2027-05-24', null, '2027-06-14', 0, 1),
      A('M900', 'Handover to client (contract milestone)', '—', '2027-05-31', '2027-05-31', null, '2027-06-21', 0, 1, 1),
    ],
    P2: [
      A('B010', 'Excavation & shoring – 2 basements', 'Plot', '2025-09-15', '2025-11-30', '2025-09-15', '2025-12-06', 100, 1),
      A('B020', 'Raft & basement structure', 'B2–B1', '2025-11-24', '2026-03-14', '2025-12-01', '2026-03-21', 100, 1),
      A('B030', 'Superstructure – stilt to 11th slab', 'Tower B', '2026-03-09', '2026-12-26', '2026-03-16', '2027-01-02', 82, 1),
      A('B040', 'Masonry – all floors', 'Tower B', '2026-06-01', '2027-02-27', '2026-06-08', '2027-03-06', 58),
      A('B050', 'Plumbing & electrical concealed work', 'Tower B', '2026-07-06', '2027-04-17', '2026-07-13', '2027-04-24', 41),
      A('B060', 'Plaster – internal & external', 'Tower B', '2026-09-07', '2027-05-29', '2026-09-21', '2027-06-05', 22, 1),
      A('B070', 'Flooring, tiling & doors', 'Tower B', '2027-01-04', '2027-07-17', null, '2027-07-24', 0, 1),
      A('B080', 'Lifts, fire & STP', 'Tower B', '2027-03-01', '2027-08-14', null, '2027-08-21', 0),
      A('B090', 'Painting & finishing', 'Tower B', '2027-05-03', '2027-09-04', null, '2027-09-11', 0, 1),
      A('M990', 'OC & Ready for Possession', '—', '2027-09-30', '2027-09-30', null, '2027-10-08', 0, 1, 1),
    ],
    P3: [
      A('C010', 'Mobilization & survey', 'Site', '2026-07-06', '2026-07-18', '2026-07-06', '2026-07-25', 100),
      A('C020', 'Excavation & foundations – warehouse', 'Grid A–H', '2026-07-13', '2026-09-12', '2026-07-27', '2026-10-17', 100, 1),
      A('C030', 'Pedestals & anchor bolts', 'Grid A–H', '2026-09-07', '2026-10-10', '2026-10-12', '2026-11-28', 64, 1),
      A('C040', 'Admin block RCC (G+2)', 'Admin', '2026-08-17', '2026-12-19', '2026-09-14', '2027-01-30', 38),
      A('C050', 'PEB erection', 'Warehouse', '2026-10-12', '2026-12-26', null, '2027-01-30', 0, 1),
      A('C060', 'Roof & wall cladding', 'Warehouse', '2026-12-07', '2027-02-06', null, '2027-03-06', 0, 1),
      A('C070', 'FM2 flooring (trimix)', 'Warehouse', '2027-01-11', '2027-03-06', null, '2027-04-03', 0, 1),
      A('C080', 'External works, docks & drainage', 'Site', '2027-01-18', '2027-03-20', null, '2027-04-17', 0),
      A('M300', 'Handover (contract milestone)', '—', '2027-03-31', '2027-03-31', null, '2027-04-28', 0, 1, 1),
    ],
    P4: [
      A('D010', 'Demolition & site prep', 'Floors 3–5', '2026-06-01', '2026-06-13', '2026-06-01', '2026-06-13', 100),
      A('D020', 'Partitions & false ceiling', 'Floors 3–5', '2026-06-15', '2026-08-15', '2026-06-15', '2026-08-22', 100, 1),
      A('D030', 'Electrical, data & HVAC', 'Floors 3–5', '2026-07-01', '2026-09-30', '2026-07-01', '2026-10-06', 100, 1),
      A('D040', 'Flooring & joinery', 'Floors 3–5', '2026-08-17', '2026-10-31', '2026-08-24', '2026-11-07', 100, 1),
      A('D050', 'Furniture installation', 'Floors 3–5', '2026-10-05', '2026-11-14', '2026-10-12', '2026-11-21', 85, 1),
      A('D060', 'Snagging & handover', 'Floors 3–5', '2026-11-16', '2026-11-30', '2026-11-09', '2026-12-05', 30, 1),
      A('M400', 'Handover to Orbit Fintech', '—', '2026-11-30', '2026-11-30', null, '2026-12-05', 0, 1, 1),
    ],
  };

  /* ---------- 2-week look-ahead (D-06) ---------- */
  S.lookahead = [
    { pid: 'P1', act: '4th floor slab – Wing A pour', loc: 'Wing A L4', ps: '2026-11-18', pf: '2026-11-19', lab: 'Carpenter×12, Bar bender×10, Helper×20', mat: 'RMC M30 145 m³', matOk: 'Y', drgOk: 'Y', con: '—' },
    { pid: 'P1', act: 'Masonry 3rd floor', loc: 'L3', ps: '2026-11-16', pf: '2026-11-28', lab: 'Mason×10, Helper×14', mat: 'AAC blocks 95 m³', matOk: 'Y', drgOk: 'Y', con: '—' },
    { pid: 'P1', act: 'OT complex conduiting', loc: 'L2', ps: '2026-11-20', pf: '2026-11-27', lab: 'Electrician×6', mat: 'PVC conduits', matOk: 'N', drgOk: 'N', con: 'RFI-014 OT layout revision awaited (consultant)' },
    { pid: 'P1', act: 'Plaster ground floor corridors', loc: 'G', ps: '2026-11-16', pf: '2026-11-25', lab: 'Mason×6, Helper×8', mat: 'Cement 220 bags, sand', matOk: 'Y', drgOk: 'Y', con: '—' },
    { pid: 'P3', act: 'Pedestal casting grid E–H', loc: 'Grid E–H', ps: '2026-11-16', pf: '2026-11-21', lab: 'Carpenter×8, Bar bender×6', mat: 'RMC M25 60 m³', matOk: 'Y', drgOk: 'Y', con: 'Anchor bolt template from PEB vendor' },
    { pid: 'P3', act: 'PEB primary frame delivery', loc: 'Warehouse', ps: '2026-11-25', pf: '2026-11-30', lab: 'Erection crew (vendor)', mat: 'PEB lot-1', matOk: 'N', drgOk: 'Y', con: 'Vendor dispatch delayed — revised date 28 Nov' },
    { pid: 'P2', act: '10th floor slab', loc: 'Tower B L10', ps: '2026-11-20', pf: '2026-11-21', lab: 'Carpenter×16, Bar bender×12', mat: 'RMC M30 118 m³', matOk: 'Y', drgOk: 'Y', con: '—' },
    { pid: 'P4', act: 'Snag closure – floor 4 & 5', loc: 'F4–F5', ps: '2026-11-16', pf: '2026-11-27', lab: 'Carpenter×4, Electrician×3, Painter×4', mat: 'Touch-up', matOk: 'Y', drgOk: 'Y', con: 'Client furniture vendor access' },
  ];

  /* ---------- Daily Progress Reports (D-08) — generated ---------- */
  const DAILY = {
    P1: { acts: [['A050', 'RCC – 4th floor columns, beams & slab', 'Wing A, L4', 'm³', 16], ['A060', 'AAC block masonry', 'L2–L3', 'm³', 9], ['A070', 'Electrical conduiting', 'L1', 'rm', 140], ['A080', 'Internal plaster', 'Ground floor', 'm²', 85]],
      lab: [['Mason', 'Shree Ganesh Constructions', 16], ['Carpenter', 'Shree Ganesh Constructions', 12], ['Bar bender', 'Patil Labour Contractors', 10], ['Helper', 'Patil Labour Contractors', 30], ['Electrician', 'Om Sai Electricals', 6], ['Plumber', 'Aqua Plumbing Services', 4]] },
    P2: { acts: [['B030', 'RCC – 10th floor shuttering & reinforcement', 'Tower B L10', 'm³', 14], ['B040', 'Brick masonry', 'L6–L7', 'm³', 12], ['B050', 'Concealed plumbing', 'L4', 'rm', 120], ['B060', 'Internal plaster', 'L2–L3', 'm²', 160]],
      lab: [['Mason', 'Vardan direct gang', 22], ['Carpenter', 'Bhole Shuttering Works', 16], ['Bar bender', 'Bhole Shuttering Works', 12], ['Helper', 'Vardan direct gang', 34], ['Plumber', 'Aqua Plumbing Services', 6]] },
    P3: { acts: [['C030', 'Pedestals & anchor bolts', 'Grid C–E', 'nos', 6], ['C040', 'Admin block – 1st floor columns', 'Admin L1', 'm³', 7]],
      lab: [['Carpenter', 'Siddhi Infra', 8], ['Bar bender', 'Siddhi Infra', 6], ['Mason', 'Siddhi Infra', 6], ['Helper', 'Siddhi Infra', 18]] },
    P4: { acts: [['D050', 'Workstation & furniture installation', 'Floor 5', 'nos', 22], ['D060', 'Snag rectification', 'Floor 4', 'nos', 14]],
      lab: [['Carpenter', 'Interio Works', 8], ['Electrician', 'Om Sai Electricals', 3], ['Painter', 'Interio Works', 4], ['Helper', 'Interio Works', 6]] },
  };
  const R = rng(42);
  const MATS = { P1: [['RMC M30', 'm³', 'UltraTech RMC'], ['TMT 12mm', 'MT', 'Jindal Steel dealer'], ['AAC blocks', 'm³', 'Magicrete'], ['Cement OPC 53', 'bags', 'ACC dealer'], ['PVC conduits 25mm', 'nos', 'Finolex dealer']], P2: [['RMC M30', 'm³', 'Nuvoco RMC'], ['TMT 10mm', 'MT', 'SAIL dealer'], ['Fly-ash bricks', 'nos', 'Shri Bricks'], ['Cement PPC', 'bags', 'UltraTech dealer']], P3: [['RMC M25', 'm³', 'UltraTech RMC'], ['Anchor bolts M24', 'sets', 'PEB vendor'], ['TMT 16mm', 'MT', 'Jindal Steel dealer']], P4: [['Gypsum boards', 'nos', 'Saint-Gobain dealer'], ['Laminates', 'sheets', 'Merino dealer']] };
  S.dprs = []; let dn = 1;
  const cum = {};
  for (let k = 26; k >= 1; k--) {
    const date = addDays(TODAY, -k); if (dow(date) === 0) continue;
    for (const pid of ['P1', 'P2', 'P3', 'P4']) {
      if (pid === 'P3' && ['2026-11-12', '2026-11-13', '2026-11-14'].includes(date)) continue; // missing DPRs → escalation
      if (pid === 'P4' && date < '2026-10-26') continue;
      const cfg = DAILY[pid]; const rain = R() < 0.12;
      const acts = cfg.acts.map(([a, n, loc, u, p]) => { const f = rain ? 0.45 + R() * 0.3 : (pid === 'P3' ? 0.55 + R() * 0.35 : 0.75 + R() * 0.38); const act = Math.round(p * f * 10) / 10; cum[pid + a] = (cum[pid + a] || 0) + act; return { a, n, loc, u, plan: p, act, cum: Math.round(cum[pid + a]) }; });
      const lab = cfg.lab.map(([t, c, p]) => ({ t, c, plan: p, pres: Math.max(0, Math.round(p * (pid === 'P3' ? 0.6 + R() * 0.3 : 0.82 + R() * 0.2))) }));
      const mats = MATS[pid].filter(() => R() < 0.35).map(([i, u, s]) => ({ i, q: u === 'm³' ? Math.round(20 + R() * 120) : u === 'MT' ? Math.round(4 + R() * 18) : Math.round(50 + R() * 450), u, s }));
      let safety = 'Nil', hind = '', tests = '';
      if (pid === 'P1' && date === '2026-11-10') safety = 'Near-miss: unsecured shuttering plank fell from L4 edge; area barricaded, toolbox talk held';
      if (pid === 'P2' && date === '2026-11-05') safety = 'First aid: minor hand cut to helper (bar bending yard), treated on site';
      if (pid === 'P3' && R() < 0.4) hind = ['Anchor bolt template not received from PEB vendor', 'MSEDCL power shutdown 4 hrs', 'Labour shortage – Siddhi Infra gang left for festival'][Math.floor(R() * 3)];
      if (pid === 'P1' && date === '2026-11-07') hind = 'RFI-014: OT layout revision awaited from consultant';
      if (rain) hind = (hind ? hind + '; ' : '') + 'Rain – concreting stopped for 3 hrs';
      if (R() < 0.3) tests = pid === 'P4' ? 'Electrical IR test – Floor 4 DBs' : 'Cube cast ' + (3 + Math.floor(R() * 6)) + ' nos; slump 110 mm';
      const late = R() < 0.15; const hh = late ? 19 : 18, mm = late ? 10 + Math.floor(R() * 40) : 5 + Math.floor(R() * 25);
      S.dprs.push({ id: 'DPR-' + pid + '-' + date, pid, date, weather: rain ? 'Rain (intermittent)' : ['Clear', 'Clear', 'Sunny', 'Cloudy'][Math.floor(R() * 4)], se: S.projects.find(p => p.id === pid).se, acts, lab, mats, short: R() < 0.25 ? (pid === 'P1' ? 'Binding wire 200 kg needed by ' + fds(addDays(date, 3)) : 'Cement 150 bags needed in 3 days') : 'Nil', equip: R() < 0.1 ? 'Transit mixer breakdown 2 hrs' : 'All available', tests, safety, drawings: R() < 0.15 ? 'Received STR-L5 R2' : 'Nil', crs: '', hind, tomorrow: acts.map(x => x.n).slice(0, 2).join('; '), photos: 4 + Math.floor(R() * 3), sub: (hh + ':' + String(mm).padStart(2, '0')), status: 'Reviewed' });
      dn++;
    }
  }
  /* Hindrance register (D-10) */
  S.hindrances = [
    { id: 'H-P1-07', pid: 'P1', h: 'OT complex layout revision awaited (RFI-014)', party: 'Client consultant', act: 'A070 MEP rough-in', from: '2026-11-04', to: null, informed: 'PM – Civil, 04 Nov' },
    { id: 'H-P1-06', pid: 'P1', h: 'Heavy rain – excavation dewatering', party: 'Weather', act: 'A110', from: '2026-09-12', to: '2026-09-15', informed: 'PM – Civil, 12 Sep' },
    { id: 'H-P3-04', pid: 'P3', h: 'PEB anchor bolt template not received', party: 'PEB vendor (Kirby-type supplier)', act: 'C030 Pedestals', from: '2026-10-20', to: null, informed: 'PM – Civil, PM – Commercial, 20 Oct' },
    { id: 'H-P3-03', pid: 'P3', h: 'Admin block structural drawings revision (column grid shift)', party: 'Client architect', act: 'C040 Admin RCC', from: '2026-09-01', to: '2026-09-14', informed: 'MD, 02 Sep' },
    { id: 'H-P2-05', pid: 'P2', h: 'RMC plant shutdown', party: 'RMC supplier', act: 'B030', from: '2026-10-28', to: '2026-10-29', informed: 'PM – Civil' },
  ];

  /* ---------- Materials ---------- */
  S.boqBal = { // BOQ balance per item per project (for indent check)
    P1: { 'TMT Fe500D 12mm': { unit: 'MT', boq: 420, drawn: 352 }, 'RMC M30': { unit: 'm³', boq: 4200, drawn: 3420 }, 'AAC blocks 200mm': { unit: 'm³', boq: 1650, drawn: 760 }, 'Cement OPC 53': { unit: 'bags', boq: 18000, drawn: 11800 }, 'PVC conduit 25mm': { unit: 'nos', boq: 9000, drawn: 2650 } },
    P2: { 'TMT Fe500D 10mm': { unit: 'MT', boq: 610, drawn: 498 }, 'RMC M30': { unit: 'm³', boq: 6800, drawn: 5630 }, 'Fly-ash bricks': { unit: 'nos', boq: 820000, drawn: 455000 } },
    P3: { 'RMC M25': { unit: 'm³', boq: 1450, drawn: 610 }, 'TMT Fe500D 16mm': { unit: 'MT', boq: 132, drawn: 61 } },
  };
  S.indents = [
    { id: 'IND/MG2601/118', date: '2026-11-13', pid: 'P1', need: '2026-11-20', item: 'TMT Fe500D 12mm', spec: 'IS 1786', unit: 'MT', qty: 28, stock: 6, ref: 'BOQ 2.02 / STR-L4', status: 'PO raised', po: 'PO/26/0841' },
    { id: 'IND/MG2601/119', date: '2026-11-14', pid: 'P1', need: '2026-11-18', item: 'RMC M30', spec: 'Pump placed, slump 120±20', unit: 'm³', qty: 145, stock: 0, ref: 'BOQ 2.01 / L4 slab', status: 'Approved' },
    { id: 'IND/MG2601/120', date: '2026-11-15', pid: 'P1', need: '2026-11-25', item: 'AAC blocks 200mm', spec: '600×200×200', unit: 'm³', qty: 120, stock: 18, ref: 'BOQ 4.01', status: 'Pending PM' },
    { id: 'IND/VB2501/233', date: '2026-11-12', pid: 'P2', need: '2026-11-19', item: 'TMT Fe500D 10mm', spec: 'IS 1786', unit: 'MT', qty: 24, stock: 5, ref: 'BOQ S-3', status: 'PO raised', po: 'PO/26/0836' },
    { id: 'IND/MG2604/041', date: '2026-11-11', pid: 'P3', need: '2026-11-17', item: 'TMT Fe500D 16mm', spec: 'IS 1786', unit: 'MT', qty: 82, stock: 2, ref: 'BOQ 2.02', status: 'Escalated', esc: 'Exceeds BOQ balance (71 MT) by 15.5% → Project Planning Head' },
  ];
  S.grns = [
    { id: 'GRN/MG2601/412', date: '2026-11-14', pid: 'P1', po: 'PO/26/0822', sup: 'UltraTech RMC', ch: 'UTR-77812', veh: 'MH40 BL 2231', item: 'RMC M30', qc: 42, qr: 42, sd: '', acc: 'Accepted', by: 'D. Ingle', ver: 'A. Kulkarni' },
    { id: 'GRN/MG2601/411', date: '2026-11-13', pid: 'P1', po: 'PO/26/0830', sup: 'Magicrete', ch: 'MGC-5521', veh: 'MH31 FC 9087', item: 'AAC blocks 200mm', qc: 36, qr: 34.5, sd: '1.5 m³ broken', acc: 'Accepted (short)', by: 'D. Ingle', ver: 'A. Kulkarni' },
    { id: 'GRN/MG2604/118', date: '2026-11-11', pid: 'P3', po: 'PO/26/0811', sup: 'Jindal Steel dealer', ch: 'JS-22091', veh: 'MH40 AK 7781', item: 'TMT 16mm', qc: 12, qr: 11.6, sd: '0.4 MT short', acc: 'Accepted (short)', by: 'L. Bawane', ver: 'T. Gajbhiye' },
    { id: 'GRN/MG2604/117', date: '2026-10-29', pid: 'P3', po: 'PO/26/0790', sup: 'Jindal Steel dealer', ch: 'JS-21877', veh: 'MH40 AK 7781', item: 'TMT 16mm', qc: 10, qr: 9.5, sd: '0.5 MT short', acc: 'Accepted (short)', by: 'L. Bawane', ver: 'T. Gajbhiye' },
    { id: 'GRN/VB2501/509', date: '2026-11-14', pid: 'P2', po: 'PO/26/0828', sup: 'Shri Bricks', ch: 'SB-1180', veh: 'MH49 Z 4410', item: 'Fly-ash bricks', qc: 12000, qr: 12000, sd: '', acc: 'Accepted', by: 'H. Lanjewar', ver: 'S. Meshram' },
  ];
  S.stock = [
    { pid: 'P1', item: 'Cement OPC 53', unit: 'bags', open: 640, rec: 1200, iss: 1395, phys: 438, min: 300 },
    { pid: 'P1', item: 'TMT Fe500D 12mm', unit: 'MT', open: 14.2, rec: 22, iss: 30.1, phys: 6.1, min: 8 },
    { pid: 'P1', item: 'AAC blocks 200mm', unit: 'm³', open: 40, rec: 70.5, iss: 92, phys: 18.5, min: 25 },
    { pid: 'P1', item: 'Binding wire', unit: 'kg', open: 420, rec: 0, iss: 330, phys: 84, min: 150 },
    { pid: 'P2', item: 'Cement PPC', unit: 'bags', open: 900, rec: 1500, iss: 1720, phys: 655, min: 400 },
    { pid: 'P2', item: 'TMT Fe500D 10mm', unit: 'MT', open: 9, rec: 18, iss: 21.5, phys: 5.5, min: 6 },
    { pid: 'P3', item: 'Cement OPC 53', unit: 'bags', open: 300, rec: 400, iss: 520, phys: 172, min: 150 },
    { pid: 'P3', item: 'TMT Fe500D 16mm', unit: 'MT', open: 4, rec: 21.1, iss: 23.2, phys: 1.9, min: 5 },
  ];
  S.recon = [ // D-24 (Oct 2026)
    { pid: 'P1', item: 'Cement OPC 53', unit: 'bags', work: '612 m³ RCC + 1,480 m² plaster', theo: 4210, act: 4395, allow: 2 },
    { pid: 'P1', item: 'TMT Fe500D (all dia)', unit: 'MT', work: '612 m³ RCC @ 0.118 MT/m³', theo: 72.2, act: 74.1, allow: 3 },
    { pid: 'P1', item: 'AAC blocks', unit: 'm³', work: '298 m³ masonry', theo: 298, act: 309, allow: 3 },
    { pid: 'P2', item: 'Cement PPC', unit: 'bags', work: '540 m³ RCC + 3,200 m² plaster', theo: 4920, act: 5010, allow: 2 },
    { pid: 'P3', item: 'TMT Fe500D 16mm', unit: 'MT', work: '148 m³ RCC @ 0.135', theo: 20.0, act: 21.6, allow: 3 },
  ];

  /* ---------- Quality ---------- */
  S.checklists = [
    { id: 'PC/MG2601/L4-01', type: 'Pour card (D-26)', pid: 'P1', loc: 'Wing A – L4 slab & beams', drg: 'STR-L4 R2', grade: 'M30', qty: 145, date: '2026-11-18', items: '14/15 OK', status: 'Awaiting PM – Civil approval', hold: 'Cover blocks at cantilever edge — rectify' },
    { id: 'IC/MG2601/ML3-04', type: 'Inspection checklist (D-25)', pid: 'P1', loc: 'L3 masonry – OT wing', drg: 'ARC-L3 R4', date: '2026-11-14', items: '12/12 OK', status: 'Signed' },
    { id: 'PC/VB2501/L10-01', type: 'Pour card (D-26)', pid: 'P2', loc: 'Tower B – L10 slab', drg: 'S-B-L10 R1', grade: 'M30', qty: 118, date: '2026-11-21', items: 'In progress', status: 'Draft' },
    { id: 'IC/MG2604/PED-E', type: 'Inspection checklist (D-25)', pid: 'P3', loc: 'Pedestals grid E', drg: 'FND-03 R1', date: '2026-11-11', items: '9/11 OK', status: 'Rework', hold: 'Anchor bolt projection out of tolerance (±3 mm)' },
    { id: 'IC/MG2602/F4-EL', type: 'Inspection checklist (D-25)', pid: 'P4', loc: 'Floor 4 – electrical', drg: 'EL-F4 R3', date: '2026-11-12', items: '18/18 OK', status: 'Signed' },
  ];
  S.tests = [
    { id: 'T-MG2601-188', pid: 'P1', date: '2026-10-17', loc: 'L3 slab Wing A', mat: 'M30', sid: 'CB-188 (6 nos)', r7: 22.4, r28: 39.1, req: 30 },
    { id: 'T-MG2601-192', pid: 'P1', date: '2026-10-24', loc: 'L4 columns', mat: 'M30', sid: 'CB-192 (6 nos)', r7: 21.8, r28: null, req: 30, due28: '2026-11-21' },
    { id: 'T-MG2601-195', pid: 'P1', date: '2026-11-09', loc: 'L4 beams (part)', mat: 'M30', sid: 'CB-195 (6 nos)', r7: 20.6, r28: null, req: 30, due28: '2026-12-07' },
    { id: 'T-MG2604-061', pid: 'P3', date: '2026-10-16', loc: 'Admin block L1 columns', mat: 'M25', sid: 'CB-061 (6 nos)', r7: 14.2, r28: 23.1, req: 25, ncr: 'NCR/MG2604/009' },
    { id: 'T-VB2501-402', pid: 'P2', date: '2026-10-19', loc: 'L9 slab', mat: 'M30', sid: 'CB-402 (6 nos)', r7: 23.0, r28: 38.4, req: 30 },
    { id: 'T-MG2601-STL-14', pid: 'P1', date: '2026-11-06', loc: 'TMT 12mm lot JS-2219', mat: 'Fe500D', sid: 'ST-14', r7: null, r28: null, req: null, res: 'YS 548, UTS 641 N/mm² – Pass' },
  ];
  S.ncrs = [
    { id: 'NCR/MG2604/009', pid: 'P3', date: '2026-11-14', loc: 'Admin block L1 columns C4–C7', d: '28-day cube strength 23.1 N/mm² vs 25 required', by: 'V. Thakre', cause: 'Excess water added at site to RMC (slump 160 mm recorded)', action: 'Core test + structural consultant review; RMC supplier notified', resp: 'Siddhi Infra / RMC supplier', target: '2026-11-21', closed: null, cost: 85000, sev: 'Major' },
    { id: 'NCR/MG2604/007', pid: 'P3', date: '2026-11-03', loc: 'Pedestals grid C', d: 'Anchor bolt projection 12 mm short', by: 'V. Thakre', cause: 'Template set incorrectly', action: 'Chemical anchor extension per PEB vendor', resp: 'Siddhi Infra', target: '2026-11-10', closed: null, cost: 42000, sev: 'Minor' },
    { id: 'NCR/MG2601/021', pid: 'P1', date: '2026-11-06', loc: 'L3 beam B3-12', d: 'Honeycombing at beam soffit', by: 'V. Thakre', cause: 'Inadequate vibration near congested reinforcement', action: 'Polymer-modified mortar repair after chipping', resp: 'Shree Ganesh Constructions', target: '2026-11-13', closed: '2026-11-12', cost: 9500, sev: 'Minor' },
    { id: 'NCR/MG2601/022', pid: 'P1', date: '2026-11-12', loc: 'L2 OT wing masonry', d: 'Wall out of plumb by 14 mm', by: 'V. Thakre', cause: 'No line & level check after 1.2 m lift', action: 'Dismantle & rebuild 6 m length', resp: 'Shree Ganesh Constructions', target: '2026-11-19', closed: null, cost: 18000, sev: 'Minor' },
    { id: 'NCR/VB2501/044', pid: 'P2', date: '2026-10-30', loc: 'L8 shaft wall', d: 'Plumbing sleeve missed before pour', by: 'QE Vardan', cause: 'Pour card MEP check not signed', action: 'Core cut with structural approval', resp: 'Bhole Shuttering Works', target: '2026-11-06', closed: '2026-11-05', cost: 6000, sev: 'Minor' },
  ];

  /* ---------- Safety ---------- */
  S.safety = {
    P1: { manDays: 2140, ytdManDays: 24120, safeDays: 112, inducted: 18, toolbox: 21, toolboxDue: 22, permits: 3, nm: 1, fa: 2, lti: 0, inspNotOk: [{ item: 'Edge protection – L4 slab periphery', days: 2 }] },
    P2: { manDays: 2610, ytdManDays: 31550, safeDays: 204, inducted: 9, toolbox: 22, toolboxDue: 22, permits: 2, nm: 0, fa: 1, lti: 0, inspNotOk: [] },
    P3: { manDays: 820, ytdManDays: 6880, safeDays: 133, inducted: 4, toolbox: 15, toolboxDue: 22, permits: 1, nm: 1, fa: 0, lti: 0, inspNotOk: [{ item: 'Electrical DB without ELCB – batching area', days: 3 }] },
    P4: { manDays: 460, ytdManDays: 3980, safeDays: 168, inducted: 2, toolbox: 20, toolboxDue: 22, permits: 1, nm: 0, fa: 0, lti: 0, inspNotOk: [] },
  };
  S.incidents = [
    { id: 'INC/MG2601/006', pid: 'P1', dt: '2026-11-10 15:40', loc: 'Wing A L4 edge', type: 'Near-miss', who: '—', d: 'Unsecured shuttering plank fell from L4 edge to L3 walkway; no one hurt', fa: 'N/A', inf: 'Safety Officer 15:55; PM – Civil 16:10', cause: 'Material stacked at edge without toe board', ca: 'Toe boards on full periphery; edge stacking banned; toolbox talk 11 Nov', closed: '2026-11-12' },
    { id: 'INC/VB2501/011', pid: 'P2', dt: '2026-11-05 11:20', loc: 'Bar bending yard', type: 'First aid', who: 'Helper – Vardan gang', d: 'Minor cut on left hand while handling cut bars', fa: 'First aid on site', inf: 'Safety Officer 11:30', cause: 'Gloves not worn', ca: 'PPE spot-check every 2 hrs at yard', closed: '2026-11-06' },
    { id: 'INC/MG2604/003', pid: 'P3', dt: '2026-11-13 10:05', loc: 'Batching area', type: 'Near-miss', who: '—', d: 'Mixer cable insulation damaged; worker felt tingling', fa: 'Checked – no injury', inf: 'Safety Officer 10:20', cause: 'DB without ELCB, cable on wet ground', ca: 'ELCB to be installed; cables on stands', closed: null },
  ];
  S.permits = [
    { id: 'PTW/MG2601/0311', pid: 'P1', date: '2026-11-16', loc: 'Wing A L4 periphery', work: 'Work at height – edge shuttering', type: 'Height', from: '08:30', to: '17:30', status: 'Active' },
    { id: 'PTW/MG2601/0312', pid: 'P1', date: '2026-11-16', loc: 'L2 OT wing', work: 'Hot work – MS frame welding', type: 'Hot work', from: '09:00', to: '13:00', status: 'Active' },
    { id: 'PTW/VB2501/0520', pid: 'P2', date: '2026-11-16', loc: 'Tower B L10', work: 'Tower crane lifting – reinforcement', type: 'Lifting', from: '08:00', to: '18:00', status: 'Active' },
  ];

  /* ---------- Changes, RFIs, drawings ---------- */
  S.crs = [
    { id: 'CR/MG2601/014', pid: 'P1', date: '2026-11-05', loc: 'L2 OT complex', d: 'OT layout revision – 2 OTs re-planned to modular OT with laminar flow', type: 'Scope', cls: 'A', src: 'Client', by: 'A. Kulkarni', cost: 3850000, days: 18, status: 'Awaiting client VO approval', vo: 'VO/MG2601/06', stage: 'Client approval' },
    { id: 'CR/MG2601/015', pid: 'P1', date: '2026-11-11', loc: 'Terrace', d: 'Additional 2 m³/hr RO plant platform on terrace', type: 'Structural', cls: 'B', src: 'Client', by: 'A. Kulkarni', cost: 420000, days: 3, status: 'Pending MD', vo: '', stage: 'MD approval' },
    { id: 'CR/MG2601/016', pid: 'P1', date: '2026-11-14', loc: 'Ground floor toilets', d: 'Change of WC make to approved alternate (same rate)', type: 'Specification', cls: 'C', src: 'Contractor', by: 'A. Kulkarni', cost: 0, days: 0, status: 'Pending PM – Civil', vo: '', stage: 'PM – Civil approval' },
    { id: 'CR/MG2604/006', pid: 'P3', date: '2026-10-22', loc: 'Admin block', d: 'Mezzanine floor addition in admin block (client request)', type: 'Scope', cls: 'A', src: 'Client', by: 'T. Gajbhiye', cost: 1850000, days: 12, status: 'Approved', vo: 'VO/MG2604/02', stage: 'Closed' },
    { id: 'CR/VB2501/031', pid: 'P2', date: '2026-11-09', loc: 'Clubhouse terrace', d: 'Terrace garden waterproofing upgrade to crystalline + membrane', type: 'Specification', cls: 'B', src: 'Management', by: 'S. Meshram', cost: 640000, days: 0, status: 'Pending MD', vo: '', stage: 'MD approval' },
  ];
  S.vos = [
    { id: 'VO/MG2601/06', cr: 'CR/MG2601/014', pid: 'P1', date: '2026-11-07', d: 'Modular OT conversion', val: 4420000, days: 18, sent: '2026-11-08', appr: null, valAppr: null, status: 'With client' },
    { id: 'VO/MG2601/05', cr: 'CR/MG2601/011', pid: 'P1', date: '2026-09-18', d: 'Additional lift pit & machine room', val: 2150000, days: 6, sent: '2026-09-19', appr: '2026-10-03', valAppr: 2080000, status: 'Approved – billed RA-07' },
    { id: 'VO/MG2604/02', cr: 'CR/MG2604/006', pid: 'P3', date: '2026-10-23', d: 'Mezzanine in admin block', val: 1850000, days: 12, sent: '2026-10-23', appr: '2026-11-02', valAppr: 1850000, status: 'Approved' },
  ];
  S.rfis = [
    { id: 'RFI/MG2601/014', pid: 'P1', date: '2026-11-04', by: 'A. Kulkarni', drg: 'ARC-L2-OT R3', q: 'Confirm OT layout — modular vs conventional; affects conduit and gas outlet positions', to: 'Client consultant (Arch.)', due: '2026-11-06', rep: null, status: 'Open' },
    { id: 'RFI/MG2601/015', pid: 'P1', date: '2026-11-12', by: 'A. Kulkarni', drg: 'STR-L5 R1', q: 'Beam depth clash with HVAC duct at grid 7–8', to: 'Structural consultant', due: '2026-11-16', rep: null, status: 'Open' },
    { id: 'RFI/MG2604/008', pid: 'P3', date: '2026-10-27', by: 'T. Gajbhiye', drg: 'FND-03 R1', q: 'Anchor bolt layout for PEB columns E1–H6 – vendor drawing awaited', to: 'PEB vendor', due: '2026-10-29', rep: '2026-11-10', status: 'Closed', sum: 'Revised template drawing issued; FND-03 R2' },
    { id: 'RFI/VB2501/052', pid: 'P2', date: '2026-11-11', by: 'S. Meshram', drg: 'P-B-L4 R2', q: 'Shaft size vs plumbing riser count', to: 'MEP consultant', due: '2026-11-13', rep: '2026-11-13', status: 'Closed', sum: 'Riser count reduced to 3; shaft unchanged' },
  ];
  S.drawings = [
    { no: 'STR-L4', t: 'Structural – 4th floor slab & beams', disc: 'Structural', rev: 'R2', rec: '2026-10-30', from: 'Structural consultant', gfc: 'Y', tr: 'TR/MG2601/088', iss: '2026-10-31', ack: '2026-10-31', wd: 'Y', pid: 'P1' },
    { no: 'ARC-L2-OT', t: 'Architectural – OT complex layout', disc: 'Architectural', rev: 'R3', rec: '2026-09-22', from: 'Client architect', gfc: 'N', tr: 'TR/MG2601/079', iss: '2026-09-23', ack: '2026-09-23', wd: 'Y', pid: 'P1' },
    { no: 'EL-L1', t: 'Electrical – 1st floor conduit layout', disc: 'MEP', rev: 'R1', rec: '2026-10-04', from: 'MEP consultant', gfc: 'Y', tr: 'TR/MG2601/082', iss: '2026-10-05', ack: '2026-10-06', wd: 'Y', pid: 'P1' },
    { no: 'STR-L5', t: 'Structural – terrace slab', disc: 'Structural', rev: 'R1', rec: '2026-11-08', from: 'Structural consultant', gfc: 'Y', tr: 'TR/MG2601/091', iss: '2026-11-09', ack: null, wd: 'N/A', pid: 'P1' },
    { no: 'FND-03', t: 'Pedestal & anchor bolt layout', disc: 'Structural', rev: 'R2', rec: '2026-11-10', from: 'PEB vendor', gfc: 'Y', tr: 'TR/MG2604/033', iss: '2026-11-11', ack: '2026-11-11', wd: 'Y', pid: 'P3' },
    { no: 'S-B-L10', t: 'Tower B – 10th floor slab', disc: 'Structural', rev: 'R1', rec: '2026-11-02', from: 'Structural consultant', gfc: 'Y', tr: 'TR/VB2501/140', iss: '2026-11-03', ack: '2026-11-03', wd: 'Y', pid: 'P2' },
  ];

  /* ---------- Cost & billing ---------- */
  S.budget = { // D-04 cost heads: [head, budget, committed, actual]
    P1: [['Civil material (cement, aggregates, blocks)', 31800000, 2400000, 16900000], ['Reinforcement steel', 21500000, 1720000, 15400000], ['RMC', 18200000, 1150000, 12100000], ['Labour & civil subcontract', 26400000, 3100000, 13050000], ['MEP subcontract', 30500000, 18400000, 4600000], ['Medical gas & HVAC', 14800000, 9600000, 0], ['Finishes & joinery', 12100000, 1800000, 0], ['Site overheads & staff', 7400000, 0, 3950000], ['Contingency', 2800000, 0, 0]],
    P2: [['Civil material', 52000000, 4100000, 27200000], ['Reinforcement steel', 38600000, 2950000, 30100000], ['RMC', 31200000, 2100000, 25600000], ['Labour & subcontract', 48500000, 5200000, 22900000], ['MEP', 36000000, 12000000, 9100000], ['Lifts, fire & STP', 21000000, 14500000, 0], ['Finishes', 44000000, 3000000, 1200000], ['Overheads', 14000000, 0, 6100000], ['Contingency', 6500000, 0, 0]],
    P3: [['Civil material', 11200000, 900000, 4100000], ['Reinforcement steel', 7800000, 600000, 3600000], ['RMC', 6100000, 420000, 2500000], ['Labour & subcontract', 9400000, 1500000, 2650000], ['PEB structure & cladding', 31500000, 30900000, 0], ['FM2 flooring', 6200000, 0, 0], ['Electrical', 4400000, 0, 0], ['Overheads', 3100000, 0, 1180000], ['Contingency', 1700000, 0, 0]],
    P4: [['Civil & partitions', 3600000, 0, 3540000], ['Electrical, data & HVAC', 6400000, 120000, 6250000], ['Flooring & joinery', 4100000, 210000, 3960000], ['Furniture', 2700000, 380000, 2050000], ['Overheads', 900000, 0, 820000], ['Contingency', 250000, 0, 60000]],
  };
  S.fac = { P1: { 'MEP subcontract': 31200000, 'Labour & civil subcontract': 27600000, 'Reinforcement steel': 22300000 }, P3: { 'PEB structure & cladding': 32600000, 'Labour & subcontract': 10600000, 'Civil material': 11900000 }, P2: { 'Reinforcement steel': 39900000 } };
  S.clientBills = [
    { id: 'RA-07', pid: 'P1', period: 'Oct 2026', sub: '2026-10-24', amt: 14200000, cert: '2026-11-04', certAmt: 13650000, due: '2026-11-19', rec: null, recAmt: 0 },
    { id: 'RA-06', pid: 'P1', period: 'Sep 2026', sub: '2026-09-25', amt: 12800000, cert: '2026-10-06', certAmt: 12450000, due: '2026-10-21', rec: '2026-10-30', recAmt: 12450000 },
    { id: 'RA-05', pid: 'P1', period: 'Aug 2026', sub: '2026-08-25', amt: 11900000, cert: '2026-09-04', certAmt: 11900000, due: '2026-09-19', rec: '2026-09-18', recAmt: 11900000 },
    { id: 'RA-04', pid: 'P1', period: 'Jul 2026', sub: '2026-07-24', amt: 9800000, cert: '2026-08-05', certAmt: 9650000, due: '2026-08-20', rec: '2026-08-20', recAmt: 9650000 },
    { id: 'RA-03', pid: 'P3', period: 'Oct 2026', sub: '2026-10-26', amt: 6400000, cert: '2026-11-09', certAmt: 5980000, due: '2026-11-24', rec: null, recAmt: 0 },
    { id: 'RA-02', pid: 'P3', period: 'Sep 2026', sub: '2026-09-25', amt: 5200000, cert: '2026-10-08', certAmt: 5200000, due: '2026-10-23', rec: '2026-11-06', recAmt: 3000000 },
    { id: 'RA-01', pid: 'P3', period: 'Aug 2026', sub: '2026-08-26', amt: 3900000, cert: '2026-09-07', certAmt: 3900000, due: '2026-09-22', rec: '2026-10-01', recAmt: 3900000 },
    { id: 'MB-04', pid: 'P4', period: 'Milestone 4 – Furniture', sub: '2026-10-27', amt: 4200000, cert: '2026-11-03', certAmt: 4200000, due: '2026-11-18', rec: null, recAmt: 0 },
    { id: 'MB-03', pid: 'P4', period: 'Milestone 3 – MEP', sub: '2026-09-28', amt: 5250000, cert: '2026-10-05', certAmt: 5250000, due: '2026-10-20', rec: '2026-10-22', recAmt: 5250000 },
    { id: 'FINAL', pid: 'P6', period: 'Final bill', sub: '2026-08-20', amt: 7800000, cert: '2026-08-29', certAmt: 7450000, due: '2026-09-13', rec: '2026-09-30', recAmt: 4400000 },
    { id: 'RA-09', pid: 'P6', period: 'Jun 2026', sub: '2026-06-24', amt: 6100000, cert: '2026-07-03', certAmt: 6100000, due: '2026-07-18', rec: '2026-07-20', recAmt: 3400000 },
  ];
  S.contractorBills = [
    { id: 'CB/SGC/RA-09', pid: 'P1', con: 'Shree Ganesh Constructions', wo: 'WO/MG2601/03', period: 'Oct 2026', rec: '2026-11-03', billed: 4860000, measured: 4620000, advRec: true, status: 'Pending MD', stage: 3 },
    { id: 'CB/PLC/RA-07', pid: 'P1', con: 'Patil Labour Contractors', wo: 'WO/MG2601/05', period: 'Oct 2026', rec: '2026-11-04', billed: 1380000, measured: 1340000, advRec: false, status: 'Certified – with Accounts', stage: 4 },
    { id: 'CB/OSE/RA-03', pid: 'P1', con: 'Om Sai Electricals', wo: 'WO/MG2601/08', period: 'Oct 2026', rec: '2026-11-12', billed: 920000, measured: null, advRec: true, status: 'MB verification', stage: 1 },
    { id: 'CB/SIN/RA-04', pid: 'P3', con: 'Siddhi Infra', wo: 'WO/MG2604/01', period: 'Oct 2026', rec: '2026-11-02', billed: 2240000, measured: 1960000, advRec: true, status: 'On hold – labour compliance', stage: 2, hold: 'PF/ESI challan for Oct not submitted (Contract Labour SOP)' },
    { id: 'CB/BSW/RA-12', pid: 'P2', con: 'Bhole Shuttering Works', wo: 'WO/VB2501/02', period: 'Oct 2026', rec: '2026-11-05', billed: 3120000, measured: 3065000, advRec: false, status: 'Paid', stage: 5, paid: '2026-11-13' },
  ];
  S.compliance = [
    { con: 'Shree Ganesh Constructions', lic: 'Valid to Mar 2027', pf: 'Oct paid', esi: 'Oct paid', reg: 'OK', status: 'Compliant' },
    { con: 'Patil Labour Contractors', lic: 'Valid to Jan 2027', pf: 'Oct paid', esi: 'Oct paid', reg: 'OK', status: 'Compliant' },
    { con: 'Om Sai Electricals', lic: 'Valid to Aug 2027', pf: 'Oct paid', esi: 'Oct paid', reg: 'Wage register late', status: 'Observation' },
    { con: 'Siddhi Infra', lic: 'Valid to Dec 2026', pf: 'Oct pending', esi: 'Oct pending', reg: 'Attendance mismatch', status: 'Non-compliant – payment on hold' },
    { con: 'Bhole Shuttering Works', lic: 'Valid to Jun 2027', pf: 'Oct paid', esi: 'Oct paid', reg: 'OK', status: 'Compliant' },
  ];

  /* ---------- Handover ---------- */
  S.snags = [
    ['F5 – Conference room', 'Glass partition edge chipped', 'Interio Works', '2026-11-20', null],
    ['F5 – Workstations bay B', 'Power outlet not working at 6 desks', 'Om Sai Electricals', '2026-11-18', null],
    ['F4 – Pantry', 'Sink leakage under counter', 'Aqua Plumbing Services', '2026-11-17', '2026-11-14'],
    ['F4 – Cabins', 'Door closer missing – 3 doors', 'Interio Works', '2026-11-19', null],
    ['F3 – Reception', 'Laminate peeling at counter edge', 'Interio Works', '2026-11-21', null],
    ['F3 – Server room', 'Precision AC drain line not insulated', 'HVAC vendor', '2026-11-22', null],
    ['F4 – Toilets', 'Tile hollowness 4 nos', 'Interio Works', '2026-11-18', '2026-11-13'],
    ['F5 – Ceiling', 'Gypsum joint crack near AC grill', 'Interio Works', '2026-11-20', null],
    ['F3 – Lobby', 'Paint touch-up after furniture', 'Interio Works', '2026-11-25', null],
    ['F4 – Electrical', 'DB labelling incomplete', 'Om Sai Electricals', '2026-11-16', '2026-11-15'],
  ].map((r, i) => ({ id: 'SN-' + String(i + 1).padStart(3, '0'), pid: 'P4', loc: r[0], d: r[1], trade: r[2], target: r[3], closed: r[4], acc: r[4] ? 'Y' : 'N', walk: '2026-11-09' }));
  S.hfile = [['Completion certificate', 'N'], ['As-built drawings (arch, elec, HVAC, data)', 'Y'], ['O&M manuals – HVAC, UPS, access control', 'Y'], ['Warranties & guarantees', 'Y'], ['Test certificates (IR, earthing, HVAC balancing)', 'Y'], ['Fire NOC (tenant fit-out)', 'N'], ['Keys & access cards register', 'N'], ['Spare parts list', 'Y'], ['Final measurement & final bill', 'N'], ['Client handover sign-off', 'N']].map(([d, a]) => ({ pid: 'P4', d, a }));
  S.dlp = [
    { id: 'DLP-MG2509-07', pid: 'P6', date: '2026-10-21', d: 'Seepage at 3rd floor terrace – classroom 3B ceiling', target: '2026-11-04', closed: '2026-11-02', by: 'Shanti Education Society' },
    { id: 'DLP-MG2509-08', pid: 'P6', date: '2026-11-09', d: 'Main gate sliding track misaligned', target: '2026-11-20', closed: null, by: 'Shanti Education Society' },
  ];

  /* ---------- Approvals inbox ---------- */
  S.approvals = [
    { id: 'AP-1041', kind: 'cr', ref: 'CR/MG2601/015', pid: 'P1', t: 'Change Request – Class B: RO plant platform on terrace', amt: 420000, role: 'MD', rule: 'D-38: Class B and A change requests are approved by MD', from: 'A. Kulkarni (SE)', on: '2026-11-11', status: 'Pending' },
    { id: 'AP-1042', kind: 'cr', ref: 'CR/VB2501/031', pid: 'P2', t: 'Change Request – Class B: terrace waterproofing upgrade', amt: 640000, role: 'MD', rule: 'Variation above threshold requires MD approval (Variation & Change Order SOP)', from: 'S. Meshram (SE)', on: '2026-11-09', status: 'Pending' },
    { id: 'AP-1043', kind: 'cr', ref: 'CR/MG2601/016', pid: 'P1', t: 'Change Request – Class C: alternate WC make (no cost)', amt: 0, role: 'PM – Civil', rule: 'D-38: PM – Civil approves Class C', from: 'A. Kulkarni (SE)', on: '2026-11-14', status: 'Pending' },
    { id: 'AP-1044', kind: 'cbill', ref: 'CB/SGC/RA-09', pid: 'P1', t: 'Contractor RA bill payment – Shree Ganesh Constructions RA-09', amt: 3925000, role: 'MD', rule: 'RA Bill Certification & Payment SOP: payment above delegated limit → MD', from: 'R. Deshmukh (PM)', on: '2026-11-10', status: 'Pending' },
    { id: 'AP-1045', kind: 'indent', ref: 'IND/MG2604/041', pid: 'P3', t: 'Indent exceeds BOQ balance by 15.5% – TMT 16mm 82 MT', amt: 5200000, role: 'Project Planning Head', rule: 'Site Material Indent SOP: indent > BOQ balance by more than 10% escalates to Project Planning Head', from: 'T. Gajbhiye (SE)', on: '2026-11-11', status: 'Pending' },
    { id: 'AP-1046', kind: 'pour', ref: 'PC/MG2601/L4-01', pid: 'P1', t: 'Approval to pour – Wing A L4 slab (145 m³ M30)', amt: null, role: 'PM – Civil', rule: 'D-26: PM – Civil gives approval to pour; pour without approval is a major non-compliance', from: 'V. Thakre (QE)', on: '2026-11-15', status: 'Pending' },
    { id: 'AP-1047', kind: 'margin', ref: 'EST-26-034-R0', pid: null, t: 'Costing – Nagpur Cold Chain cold storage (ENQ/26-27/034)', amt: null, role: 'MD', rule: 'Costing & Margin Approval SOP: margin below minimum threshold → MD', from: 'N. Agrawal (PM – Commercial)', on: '2026-11-13', status: 'Pending', dynamic: true },
    { id: 'AP-1048', kind: 'indent', ref: 'IND/MG2601/120', pid: 'P1', t: 'Material indent – AAC blocks 120 m³', amt: 576000, role: 'PM – Civil', rule: 'Site Material Indent SOP: PM approves indent against budget', from: 'A. Kulkarni (SE)', on: '2026-11-15', status: 'Pending' },
    { id: 'AP-1049', kind: 'rebase', ref: 'D-05 P3 R1', pid: 'P3', t: 'Re-baseline request – Butibori Warehouse (+28 days)', amt: null, role: 'MD', rule: 'D-05: re-baseline only with MD approval; >10% slippage needs MD', from: 'R. Deshmukh (PM – Civil)', on: '2026-11-14', status: 'Pending' },
  ];
  S.audit = [
    { t: '2026-11-15 18:22', who: 'A. Kulkarni', what: 'Submitted DPR – Sai Hospital Wing, 15 Nov' },
    { t: '2026-11-15 17:05', who: 'V. Thakre', what: 'Raised pour card PC/MG2601/L4-01 for approval' },
    { t: '2026-11-14 16:40', who: 'V. Thakre', what: 'Raised NCR/MG2604/009 – cube failure, Admin block L1' },
    { t: '2026-11-14 11:02', who: 'P. Wankhede (PMC)', what: 'Weekly Progress Reports received – 3 of 4 by 11 am' },
  ];
  seedExtra(S);
  return S;
}
