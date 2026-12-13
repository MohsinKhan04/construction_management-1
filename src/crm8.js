/* =====================================================================================================
   Sales & CRM — fixes from the enquiry-to-collection test report (owner: "fix all the issues", 12 Dec 2026)
   Rules that were fixed in the code now live in Settings, with the SOP values as their defaults, so nothing
   changes until the Director edits them: grouped settings, new drop-down lists (payment modes, funding types,
   handover checklist, bounce reasons, change-request categories, ageing actions), "Who does what" (who may do
   each step and who approves each request), the RERA limit before the agreement, stricter entry checks and
   clearer navigation. Vardan (INH) only — Matri Globe never reaches these screens.
   ===================================================================================================== */

/* ---------- 1. settings: SOP values as defaults, shown in groups ---------- */
Object.assign(CRM_DEF.set, { reraPct: 10, discMax: 50, holdsPerLead: 1, appsMax: 3, nurtureAuto: 0, reschMax: 3, dupDays: 2, bounceChg: 500, bounceDays: 7, staleDays: 90, reraAcct: 70, agDue: 7, ag1: 30, ag2: 60, ag3: 90, ag4: 180, fuAlert: 2, visAlert: 1, chqAlert: 7, apHrs: 72 });
SET_LBL.forEach(x => { if (x[0] === 'cashLimit') x[1] = 'Cash limit per booking, in all (₹) — Income-tax Act s. 269ST'; if (x[0] === 'nurtureLost') x[1] = 'Nurture: call the lead again after (days)'; });
SET_LBL.push(['nurtureAuto', 'Nurture: mark Lost automatically after (days in Nurture, 0 = never)'], ['reschMax', 'Flag a follow-up or visit rescheduled (times)'], ['dupDays', 'Duplicate enquiry alert — look back (days)'], ['fuAlert', 'Alert when a follow-up is overdue by more than (days)'], ['visAlert', 'Alert when a visit is not closed after (days)'],
  ['holdsPerLead', 'Units one lead may hold at a time'], ['discMax', 'Highest discount that can be asked for (%)'], ['reraPct', 'RERA: most collected before the agreement is registered (% of price)'], ['appsMax', 'Applicants per booking (applicant + co-applicants)'],
  ['staleDays', 'Cheque older than (days) is refused as stale'], ['bounceChg', 'Cheque bounce charges (₹)'], ['bounceDays', 'Bounce charges due within (days)'], ['chqAlert', 'Alert when a cheque is not cleared after (days)'], ['reraAcct', 'Share of each instalment for the RERA account (%)'],
  ['agDue', 'Ageing: "due soon" — days before the due date'], ['ag1', 'Ageing bucket 1 ends at (days overdue)'], ['ag2', 'Ageing bucket 2 ends at (days overdue)'], ['ag3', 'Ageing bucket 3 ends at (days overdue)'], ['ag4', 'Ageing bucket 4 ends at (days overdue) — later is the last bucket'], ['apHrs', 'Alert when an approval waits more than (hours)']);
const SET_GRP = [
  ['Leads and follow-ups', ['slaHrs', 'pushFrom', 'pushTo', 'cnrN', 'cnrDays', 'nurtureLost', 'nurtureAuto', 'reschMax', 'dupDays', 'fuAlert', 'visAlert']],
  ['Units, discount and booking', ['holdHrs', 'holdsPerLead', 'discLimit', 'discMax', 'reraPct', 'agrDays', 'docD1', 'docD3', 'docD4', 'docD5', 'appsMax']],
  ['Demands and collections', ['credit', 'interest', 'cashLimit', 'staleDays', 'bounceChg', 'bounceDays', 'chqAlert', 'reraAcct', '#gst', '#bank']],
  ['Ageing buckets', ['agDue', 'ag1', 'ag2', 'ag3', 'ag4']],
  ['Approvals', ['apHrs']],
  ['Marketing, brokers and targets', ['brokerage', 'cplTarget', 'weeklyOff', 'wkndWeight', 'rLeadQual', 'rQualVisit', 'rVisitNeg', 'rNegBkg']]];
const setLbl = k => (SET_LBL.find(x => x[0] === k) || [k, k])[1];
mstSetCard = function () { const st = CSET(); const val = k => k === '#gst' ? S.salesCfg.gst + '%' : k === '#bank' ? e(S.salesCfg.bank) : e(String(st[k]));
  const lbl = k => k === '#gst' ? 'GST on instalments (%)' : k === '#bank' ? 'Collection bank account' : e(setLbl(k));
  return `<div class="grid g2">${SET_GRP.map(([t, K]) => card(e(t), `<dl class="kv">${K.map(k => `<dt>${lbl(k)}</dt><dd>${val(k)}</dd>`).join('')}</dl>`)).join('')}</div>` +
    `<div class="row" style="gap:6px;margin-top:4px">${isAdm() ? `<button type="button" class="btn pri" data-act="mstSet">Edit settings</button>` : '<span class="sm muted">Only the Director changes these settings.</span>'}</div>`; };
ACT15.mstSet = d => { if (!isAdm()) return; const st = CSET(); const html = SET_GRP.map(([t, K]) => `<div class="code" style="margin:14px 0 6px">${e(t.toUpperCase())}</div>` + fields(K.map(k => k === '#gst' ? { k: 'gst', l: 'GST on instalments (%) — new demands only', type: 'number', v: S.salesCfg.gst, min: 0 } : k === '#bank' ? { k: 'bank', l: 'Collection bank account (shown on demand letters)', w: 1, v: S.salesCfg.bank } : { k, l: e(setLbl(k)), type: 'number', v: st[k], min: 0 }))).join('');
  modal('Lead & collection settings', `<p class="sm muted">Every rule the Sales & CRM screens follow. The SOP values are filled in; change one only on a management decision — the change is logged.</p>` + html, f => {
    const o = {}, bad = []; for (const [k] of SET_LBL) { if (f[k] === '' || f[k] == null || isNaN(+f[k]) || +f[k] < 0) bad.push(setLbl(k)); else o[k] = +f[k]; }
    if (bad.length) { toast('Still to fill: ' + bad.join('; ')); return false; }
    const err = o.weeklyOff > 6 ? 'Weekly off is a day number from 0 (Sunday) to 6 (Saturday)' : o.holdHrs < 1 ? 'The unit hold period is at least 1 hour' : o.holdsPerLead < 1 ? 'A lead may hold at least 1 unit' : !(o.reraPct > 0 && o.reraPct <= 100) ? 'The RERA limit is a percentage from 1 to 100' : o.discLimit > o.discMax ? 'The discount without the Director cannot be above the highest discount' : o.discMax >= 100 ? 'The highest discount must be below 100%' : o.appsMax < 1 || o.appsMax > 6 ? 'Applicants per booking: 1 to 6' : o.reraAcct > 100 ? 'The RERA account share is at most 100%' : !(o.ag1 < o.ag2 && o.ag2 < o.ag3 && o.ag3 < o.ag4) ? 'Ageing buckets must end in increasing order (bucket 1 < 2 < 3 < 4)' : o.ag1 < 1 ? 'Ageing bucket 1 ends at 1 day or later' : o.staleDays < 1 ? 'Stale cheque days: at least 1' : '';
    if (err) { toast(err); return false; } if (isNaN(+f.gst) || f.gst === '' || +f.gst < 0) { toast('Enter the GST on instalments'); return false; }
    S.crmCfg = S.crmCfg || {}; const ch = SET_LBL.filter(([k]) => +st[k] !== o[k]).map(([k, l]) => `${l}: ${st[k]} → ${o[k]}`); S.crmCfg.set = o;
    if (+f.gst !== S.salesCfg.gst) { ch.push(`GST ${S.salesCfg.gst} → ${+f.gst}`); S.salesCfg.gst = +f.gst; } if (f.bank !== S.salesCfg.bank) { ch.push('collection bank account'); S.salesCfg.bank = f.bank; }
    if (ch.length) log('Sales & CRM settings changed: ' + ch.join('; '), null, 'Sales'); toast(ch.length ? 'Settings saved' : 'Nothing changed'); }, 'Save settings'); };

/* ---------- 2. ageing buckets from Settings ---------- */
const AG_ACT0 = ['Gentle reminder', 'Reminder 1 + call', 'Reminder 2 (letter) · interest notice', 'Meeting · Sales Head informed', 'Final notice · Director review', 'Legal / cancellation process'];
function agLim() { const s = CSET(); return [+s.agDue || 7, +s.ag1 || 30, +s.ag2 || 60, +s.ag3 || 90, +s.ag4 || 180]; }
function agSync() { const L = agLim(); const n = ['Due in ' + L[0] + ' days', '0–' + L[1], (L[1] + 1) + '–' + L[2], (L[2] + 1) + '–' + L[3], (L[3] + 1) + '–' + L[4], '>' + L[4]]; n.forEach((x, i) => { BUCKETS[i] = x; }); return BUCKETS; }
const agAct = i => { const r = CM('ageAct').find(x => +x[0] === i + 1); return r ? r[1] : AG_ACT0[i]; };

/* ---------- 3. new drop-down lists (Masters) ---------- */
const MODE_DEF = [['RTGS', 'Letters and digits', '22', '22', 'Y'], ['NEFT', 'Letters and digits', '16', '16', 'Y'], ['IMPS', 'Digits', '12', '12', 'Y'], ['UPI', 'Digits', '12', '12', 'Y'], ['Cheque', 'Digits', '6', '6', 'Y'], ['DD', 'Digits', '6', '6', 'Y'], ['Cash', 'None', '0', '0', 'Y'], ['Bank loan disbursement', 'Letters and digits', '12', '22', 'N'], ['TDS deducted by buyer', 'Letters, digits and /', '5', '30', 'N']];
Object.assign(CRM_DEF, {
  qualReq: [['City', 'Y'], ['Occupation', 'Y'], ['Purpose', 'Y'], ['Unit type', 'Y'], ['Budget range', 'Y']],
  modes: MODE_DEF,
  fund: [['Self', 'N'], ['Loan', 'Y']],
  poss: [['Keys handed over', 'Number', 'Y'], ['Electricity meter no. & reading', 'Text', 'Y'], ['Water meter no. & reading', 'Text', 'Y'], ['Fittings & fixtures list checked', 'Yes needed', 'Y'], ['Snag list closed', 'Yes needed', 'Y'], ['Society / maintenance details', 'Text', 'N']],
  bounce: [['Insufficient funds'], ['Exceeds arrangement'], ['Signature mismatch'], ['Payment stopped by drawer'], ['Account closed'], ['Stale / post-dated cheque'], ['Other']],
  crCats: CR_CATS.map(x => x.slice()),
  ageAct: AG_ACT0.map((a, i) => [String(i + 1), a]),
});
MASTERS.push(['qualReq', 'Needed to qualify a lead', ['Field (City / Occupation / Purpose / Unit type / Budget range)', 'Needed (Y/N)']], ['modes', 'Payment modes (receipts)', ['Mode', 'Reference (Digits / Letters and digits / Letters, digits and / / None)', 'Length from', 'Length to', 'On the booking form (Y/N)']],
  ['fund', 'Funding types', ['Funding type', 'Bank loan (Y/N)']],
  ['poss', 'Handover (possession) checklist', ['Item', 'Answer (Number / Text / Yes needed)', 'Mandatory (Y/N)']],
  ['bounce', 'Cheque bounce reasons', ['Reason']],
  ['crCats', 'Change-request categories', ['Category', 'Covers']],
  ['ageAct', 'Ageing — action per bucket', ['Bucket (1 = due soon … 6 = last)', 'Action']]);
const MODE_KIND = { 'Digits': '\\d', 'Letters and digits': '[A-Z0-9]', 'Letters, digits and /': '[A-Z0-9\\/]' };
const RC_REF0 = Object.assign({}, RC_REF), RC_MODES0 = RC_MODES.slice();
/* the receipt checks follow the Payment modes list; rows left as in the SOP keep their original wording */
function modesSync() { const M = CM('modes'); RC_MODES.splice(0, RC_MODES.length, ...M.map(r => r[0]));
  Object.keys(RC_REF).forEach(k => { if (!RC_MODES.includes(k)) delete RC_REF[k]; });
  M.forEach(r => { const d = MODE_DEF.find(x => x[0] === r[0]); if (d && d.slice(1, 4).join('|') === r.slice(1, 4).join('|') && RC_REF0[r[0]]) { RC_REF[r[0]] = RC_REF0[r[0]]; return; }
    const a = +r[2] || 0, b = Math.max(a, +r[3] || a), kd = MODE_KIND[r[1]]; const len = a === b ? String(a) : a + ' to ' + b;
    RC_REF[r[0]] = !kd ? [null, r[0] + ' — no reference needed'] : [new RegExp('^' + kd + '{' + a + ',' + b + '}$'), `${r[0]} reference — ${len} ${r[1].toLowerCase()}`]; }); }
const bkModes = () => { modesSync(); return CM('modes').filter(r => /^y/i.test(r[4] || '')).map(r => r[0]); };
const fundTypes = () => CM('fund').map(r => r[0]);
function fundCls(name) { const r = CM('fund').find(x => x[0] === name); return r ? (/^y/i.test(r[1]) ? 'Loan' : 'Self') : name === 'Loan' ? 'Loan' : 'Self'; }
const crCatsSync = () => { const C = CM('crCats'); if (C && C.length) CR_CATS.splice(0, CR_CATS.length, ...C.map(x => [x[0], x[1] || ''])); };
/* checks on the new lists when the Director saves them */
(() => { const o = ACT15.mstEdit; ACT15.mstEdit = d => { o(d); const prev = formSubmit; if (!prev) return;
  formSubmit = (f, form) => { const rows = String(f.txt || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => x.split('|').map(y => y.trim())); let err = '';
    if (d.k === 'modes') err = rows.map(r => r.length !== 5 ? '' : !(r[1] in MODE_KIND || r[1] === 'None') ? `${r[0]}: the reference is Digits, Letters and digits, Letters, digits and /, or None` : r[1] !== 'None' && !(+r[2] >= 1 && +r[3] >= +r[2]) ? `${r[0]}: lengths must be numbers, from ≤ to` : !/^(Y|N)$/i.test(r[4]) ? `${r[0]}: On the booking form is Y or N` : '').find(Boolean) || (!rows.some(r => /^y/i.test(r[4] || '')) ? 'At least one mode must be allowed on the booking form' : '');
    if (d.k === 'qualReq') err = rows.some(r => !QUAL_F[r[0]]) ? 'Fields are City, Occupation, Purpose, Unit type or Budget range' : rows.some(r => r.length === 2 && !/^(Y|N)$/i.test(r[1])) ? 'Needed is Y or N' : '';
    if (d.k === 'fund') err = rows.some(r => r.length === 2 && !/^(Y|N)$/i.test(r[1])) ? 'Bank loan is Y or N' : '';
    if (d.k === 'poss') err = rows.map(r => r.length === 3 && !/^(Number|Text|Yes needed)$/.test(r[1]) ? `${r[0]}: the answer is Number, Text or Yes needed` : r.length === 3 && !/^(Y|N)$/i.test(r[2]) ? `${r[0]}: Mandatory is Y or N` : '').find(Boolean) || '';
    if (d.k === 'ageAct') err = rows.length !== 6 || rows.some(r => !(+r[0] >= 1 && +r[0] <= 6)) || new Set(rows.map(r => +r[0])).size !== 6 ? 'Give one action for each bucket 1 to 6' : '';
    if (err) { toast(err); return false; } const r = prev(f, form); if (r !== false) { if (d.k === 'modes') modesSync(); if (d.k === 'crCats') crCatsSync(); } return r; }; }; })();

const QUAL_F = { City: 'city', Occupation: 'occ', Purpose: 'purpose', 'Unit type': 'need', 'Budget range': 'brange' };
const qualNeed = k => { const r = CM('qualReq').find(x => QUAL_F[x[0]] === k); return r ? /^y/i.test(r[1]) : true; };
/* ---------- 4. small helpers used by the screens ---------- */
const typeKey = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
/* a lead's "Row House" matches a unit type "3 BHK row house"; "2 BHK" matches "2 BHK" */
function needMatch(need, type) { const a = typeKey(need), b = typeKey(type); return !!a && !!b && (a === b || b.includes(a) || a.includes(b)); }
/* unit types for the lead form: the project's own types when its units are set up, else the master list */
function typesFor(pid, cur) { const U = (S.units && S.units[pid]) || []; const T = U.length ? [...new Set(U.map(u => u.type))] : col0('types'); if (cur && !T.includes(cur)) T.push(cur); return T; }
const crmProjLoc = pid => { const p = P(pid) || {}; return p.loc || p.location || p.city || ''; };
/* WhatsApp reminder with the date, time and site location (opens WhatsApp; nothing is sent by the app itself) */
function visWaHtml(v, l) { const ph = digits(l && l.phone || '').slice(-10); if (ph.length !== 10) return ''; const p = P(v.pid) || {};
  const msg = `Dear ${l.name}, this is to confirm your site visit to ${p.name || ''} on ${fd(v.date)}${v.time ? ' at ' + v.time : ''}.${crmProjLoc(v.pid) ? ' Location: ' + crmProjLoc(v.pid) + '.' : ''}${v.pickup === 'Yes' && v.pick ? ' Pick-up: ' + v.pick + (v.pickT ? ' at ' + v.pickT : '') + '.' : ''} ${v.sp ? v.sp + ' will meet you.' : ''} — ${p.name ? 'Vardan Buildcon' : ''}`;
  return `<p class="sm" style="margin-top:8px"><a class="btn sm" href="https://wa.me/91${ph}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp the customer the date, time and location</a></p>`; }

/* ---------- 5. who does what (Masters → Who does what); the Director can always do everything ---------- */
const PERM_ROLES = ['Sales Executive', 'Sales Manager', 'Accounts'];
const CRM_PERM = [
  ['lead', 'Add and edit leads, log calls, schedule and report visits', ['Sales Executive', 'Sales Manager']],
  ['book', 'Book a unit ("Won — allot flat", "+ Booking")', ['Sales Executive', 'Sales Manager']],
  ['disc', 'Ask for a discount above the limit', ['Sales Executive', 'Sales Manager']],
  ['react', 'Reactivate a Lost lead', ['Sales Manager']],
  ['csPrep', 'Prepare the booking\'s cost sheet', ['Sales Executive', 'Sales Manager']],
  ['docs', 'Mark booking documents received and attach files', ['Sales Executive', 'Sales Manager', 'Accounts']],
  ['allot', 'Issue the allotment letter', ['Sales Manager']],
  ['agr', 'Record the agreement, no-dues, sale deed and possession', ['Sales Manager']],
  ['dem', 'Raise demand letters and charge demands', ['Sales Manager', 'Accounts']],
  ['rc', 'Record receipts, cheque clearance, bounce and reversal', ['Accounts']],
  ['req', 'Raise change, name-transfer and cancellation requests', ['Sales Executive', 'Sales Manager']],
  ['coll', 'Log collection follow-ups', ['Sales Executive', 'Sales Manager', 'Accounts']],
  ['budget', 'Set the marketing budget', ['Sales Manager']],
  ['spend', 'Record marketing spend', ['Sales Manager', 'Accounts']],
  ['tgt', 'Set and send sales targets', ['Sales Manager']],
  ['brk', 'Add and edit brokers', ['Sales Executive', 'Sales Manager']],
  ['brkPay', 'Pay approved brokerage', ['Accounts']]];
const permOf = k => { const c = S.crmCfg && S.crmCfg.perm && S.crmCfg.perm[k]; return Array.isArray(c) ? c : ((CRM_PERM.find(x => x[0] === k) || [])[2] || []); };
function crmCan(k) { return S.role === 'MD' || permOf(k).includes(S.role); }
function crmWho(k) { const R = permOf(k).filter(r => r !== 'MD').map(r => 'the ' + r).concat(['the Director']); return R.length > 1 ? R.slice(0, -1).join(', ') + ' or ' + R[R.length - 1] : R[0]; }
const permName = k => ((CRM_PERM.find(x => x[0] === k) || [])[1]) || k;
/* buttons → step; a button the person may not use is hidden, and refused if it is reached another way */
const GATE = { leadNew: 'lead', leadEdit: 'lead', leadLog: 'lead', leadHold: 'lead', unitHoldFor: 'lead', visNew: 'lead', visConf: 'lead', visResch: 'lead', visRep: 'lead', visDone: 'lead', visNoShow: 'lead', fuResch: 'lead', leadLost: 'lead',
  leadWon: 'book', bkNew: 'book', csDisc: 'disc', leadReact: 'react', docMark: 'docs', docAttach: 'docs', bkAttach: 'docs', bkApps: 'docs', bkFund: 'docs', loanStep: 'docs', loanOffer: 'docs', bkAllot: 'allot', bkAgr: 'agr', bkNoDues: 'agr', bkDeed: 'agr', bkPoss: 'agr', bkStageClose: 'docs',
  demRaise: 'dem', demCharge: 'dem', rcptNew: 'rc', rcClear: 'rc', rcBounce: 'rc', rcRev: 'rc', reqNew: 'req', bkFollow: 'coll', mktBud: 'budget', mktSpend: 'spend', tgEdit: 'tgt', tgSend: 'tgt', brkEdit: 'brk', brkPay: 'brkPay' };
const gateKey = (a, d) => a === 'bkCs' ? (d.k === 'prep' ? 'csPrep' : null) : a === 'upAct' ? (d.k === 'book' ? 'book' : d.k === 'hold' ? 'lead' : null) : GATE[a] || null;
/* wrapped at the end of this file, after every replacement below */
const permWrap = () => Object.keys(GATE).concat(['bkCs', 'upAct']).forEach(a => { const o = ACT15[a]; if (typeof o !== 'function') return; ACT15[a] = d => { const k = gateKey(a, d || {}); if (k && !crmCan(k)) { toast(`Only ${crmWho(k)} can do this: ${permName(k).replace(/^./, c => c.toLowerCase())} (Masters → Who does what)`); return; } return o(d); }; });
function permHide(root) { if (!S.role || S.role === 'MD') return; (root || document).querySelectorAll('button[data-act], a[data-act]').forEach(el => { const a = el.dataset.act; if (!(a in GATE) && a !== 'bkCs' && a !== 'upAct') return; const k = gateKey(a, el.dataset); if (k && !crmCan(k)) el.style.display = 'none'; }); }
let PERM_T = 0; new MutationObserver(() => { if (PERM_T) return; PERM_T = requestAnimationFrame(() => { PERM_T = 0; if (route === 'sales' || document.querySelector('.scrim')) permHide(); }); }).observe(document.documentElement, { childList: true, subtree: true });

/* ---------- 6. who approves what (Masters → Who does what) ---------- */
const CRM_APK = [['crmdisc', 'Discount above the limit', 'MD', 0], ['crmreq:Change request', 'Change request (cost / time impact)', 'MD', 1], ['crmreq:Name addition / transfer', 'Name addition / transfer', 'MD', 0], ['crmreq:Cancellation', 'Cancellation and refund', 'MD', 1],
  ['crmwaive', 'Waiver of a balance before the sale deed', 'MD', 1], ['crmundo', 'Undo a booking made by mistake', 'MD', 0], ['crmlost', 'Mark a visited lead Lost', 'Sales Manager', 0], ['crmspend', 'Marketing spend', 'MD', 1], ['crmtgt', 'Sales targets', 'MD', 0],
  ['crmcs:chk', 'Booking cost sheet — check', 'Accounts', 0], ['crmcs:fin', 'Booking cost sheet — final sign-off', 'MD', 0], ['crmbrk', 'Brokerage payment', 'MD', 1]];
const AP_ROLES = [['MD', 'Director (MD)'], ['Sales Manager', 'Sales Manager'], ['Accounts', 'Accounts']];
const apCfg = k => { const d = CRM_APK.find(x => x[0] === k); const c = S.crmCfg && S.crmCfg.ap && S.crmCfg.ap[k]; return { r: (c && c.r) || (d ? d[2] : 'MD'), lim: +(c && c.lim) || 0 }; };
const roleTxt = r => r === 'MD' ? 'Director' : r === 'Accounts' ? 'Accounts team' : r;
const apKind = o => o.kind === 'crmreq' ? 'crmreq:' + (/^Cancellation/.test(o.t || '') ? 'Cancellation' : /^Name addition|^Transfer/.test(o.t || '') ? 'Name addition / transfer' : 'Change request') : o.kind === 'crmcs' ? 'crmcs:' + (o.step || 'chk') : o.kind;
newApproval = (o0 => o => { if (o && /^crm/.test(o.kind || '') && CRM_APK.some(x => x[0] === apKind(o))) { const c = apCfg(apKind(o)); let r = c.r; if (r === 'MD' && c.lim > 0 && o.amt != null && Math.abs(+o.amt) <= c.lim) r = 'Sales Manager'; if (r !== 'MD' && r === S.role && !/^crm(lost|cs)/.test(o.kind)) r = 'MD'; /* nobody approves their own request */ o = Object.assign({}, o, { role: r }); } return o0(o); })(newApproval);
function apRoleTxt(kind) { let r = apCfg(kind).r; if (r !== 'MD' && r === S.role && !/^crm(lost|cs)/.test(kind)) r = 'MD'; return roleTxt(r); }
function apWith(kind, ref) { const a = S.approvals.find(x => x.kind === kind && x.ref === ref && x.status === 'Pending'); return 'the ' + (a ? apRoleOf(a.id) : 'Director'); }
function apRoleOf(id) { const a = S.approvals.find(x => x.id === id); return roleTxt(a ? approvalRole(a) : 'MD'); }
function crmApCan(id) { const a = S.approvals.find(x => x.id === id); return a ? canApprove(a) : S.role === 'MD'; }

function permTab() { const ed = isAdm(); const P_ = S.crmCfg && S.crmCfg.perm || {}; const A_ = S.crmCfg && S.crmCfg.ap || {};
  const ph = `<tr><th>Step</th>${PERM_ROLES.map(r => `<th class="num" style="text-align:center">${e(r)}</th>`).join('')}<th class="num" style="text-align:center">Director</th></tr>`;
  const pr = CRM_PERM.map(([k, n]) => `<tr><td>${e(n)}${P_[k] ? ' <span class="sm muted">· changed</span>' : ''}</td>${PERM_ROLES.map(r => `<td style="text-align:center"><input type="checkbox" class="permck" data-k="${k}" data-r="${e(r)}" aria-label="${e(r)} — ${e(n)}" ${permOf(k).includes(r) ? 'checked' : ''} ${ed ? '' : 'disabled'}></td>`).join('')}<td style="text-align:center" class="muted">✓</td></tr>`).join('');
  const ar = CRM_APK.map(([k, n, , amt]) => { const c = apCfg(k); return `<tr><td>${e(n)}</td><td><select class="apsel" data-k="${e(k)}" aria-label="Approver — ${e(n)}" ${ed ? '' : 'disabled'}>${AP_ROLES.map(([v, t]) => `<option value="${v}" ${v === c.r ? 'selected' : ''}>${e(t)}</option>`).join('')}</select></td><td>${amt ? `<input type="number" min="0" class="aplim" data-k="${e(k)}" value="${c.lim || ''}" placeholder="0 = never" aria-label="Sales Manager may approve up to — ${e(n)}" style="max-width:150px" ${ed ? '' : 'disabled'}>` : '<span class="muted sm">—</span>'}</td></tr>`; }).join('');
  return rule('Who may do each step, and who approves each request. The Director can always do everything. A step someone may not do is hidden from them. Changes apply to new work; requests already waiting stay with the person they were sent to.') +
    card('Who does what', `<div class="tbl"><table style="width:100%;min-width:0"><tbody>${ph}${pr}</tbody></table></div>`) +
    card('Who approves what', `<div class="tbl"><table style="width:100%;min-width:0"><tbody><tr><th>Request</th><th>Approved by</th><th>Sales Manager may approve up to (₹)</th></tr>${ar}</tbody></table></div><p class="sm muted" style="margin-top:6px">Where the Director approves, an amount here lets the Sales Manager approve smaller requests (0 = always the Director).</p>`) +
    (ed ? `<div class="row" style="gap:6px"><button type="button" class="btn pri" data-act="permSave">Save who does what</button><button type="button" class="btn" data-act="permReset">Back to the SOP starting values</button></div>` : `<p class="sm muted">Only the Director changes these.</p>`); }
ACT15.permSave = () => { if (!isAdm()) return; const perm = {}; CRM_PERM.forEach(([k]) => { perm[k] = [...document.querySelectorAll(`.permck[data-k="${k}"]`)].filter(x => x.checked).map(x => x.dataset.r); });
  const ap = {}; CRM_APK.forEach(([k]) => { const s = document.querySelector(`.apsel[data-k="${CSS.escape(k)}"]`), l = document.querySelector(`.aplim[data-k="${CSS.escape(k)}"]`); ap[k] = { r: s ? s.value : apCfg(k).r, lim: l && +l.value > 0 ? Math.round(+l.value) : 0 }; });
  const none = CRM_PERM.filter(([k]) => !perm[k].length).map(x => x[1]); S.crmCfg = S.crmCfg || {}; S.crmCfg.perm = perm; S.crmCfg.ap = ap; log('Sales & CRM: who does what / who approves what changed', null, 'Sales'); save(); rerender();
  toast(none.length ? 'Saved — only the Director can now: ' + none.join('; ') : 'Saved'); };
ACT15.permReset = () => { if (!isAdm()) return; if (!confirm('Put who does what and who approves what back to the SOP starting values?')) return; if (S.crmCfg) { delete S.crmCfg.perm; delete S.crmCfg.ap; } log('Sales & CRM: who does what reset to the SOP values', null, 'Sales'); save(); rerender(); toast('Back to the SOP starting values'); };

/* ---------- 7. form helpers: show a field only when it applies ---------- */
function fShow(k, on, req) { const el = document.getElementById('f-' + k); if (!el) return; const r = el.closest('.f'); if (r) r.style.display = on ? '' : 'none'; if (req) { if (on) el.setAttribute('required', ''); else el.removeAttribute('required'); } }
const fOn = (k, fn) => { const el = document.getElementById('f-' + k); if (!el) return; el.addEventListener('change', fn); el.addEventListener('input', fn); fn(); };
const fVal = k => { const el = document.getElementById('f-' + k); return el ? el.value : ''; };
const fLbl = (k, t) => { const el = document.querySelector(`label[for="f-${k}"]`); if (el) el.textContent = t; };
const allDig = v => String(v || '').replace(/\D/g, '');
const mob10 = v => allDig(v).replace(/^(91|0)(?=\d{10}$)/, '').length === 10;
const isChq = m => /^(Cheque|DD)$/.test(m || '');

/* ---------- 8. RERA: no more than the set share of the price before the Agreement to Sell is registered ---------- */
const reraCap = b => Math.round(b.value * (+CSET().reraPct || 10) / 100);
function raiseSplit(pid) { const go = [], hold = [];
  S.bookings.filter(b => b.pid === pid && !b.cancel && bkSeen(b)).forEach(b => { let tot = S.demands.filter(d => d.bid === b.id && d.stage != null && !d.chg).reduce((s, d) => s + (+d.amt || 0), 0);
    bkPlan(b).st.forEach((st, k) => { if (!(st.trig === 'wbs' && planReached(pid, st) && !S.demands.some(d => d.bid === b.id && d.stage === k && !d.chg))) return; const a = stAmt(b, k);
      if (!b.agr && tot + a > reraCap(b) + 1) { hold.push({ b, k }); return; } tot += a; go.push({ b, k }); }); });
  return { go, hold }; }
toRaise = function (pid) { return raiseSplit(pid).go; };
rcCheck = (o => (b, f, noBal) => { modesSync(); const err = o(b, f, noBal); if (err || !b || b.id === '__new' || (b.agr && f.date >= b.agr) || /TDS/i.test(f.mode || '')) return err;
  const ln = f.for && schedOf(b, f.for); if (ln && !(ln.kind === 'stage' || (ln.kind === 'extra' && ln.gst))) return '';
  const g = bkGstAt(b) === 'deed' ? 0 : (b.gstR != null ? +b.gstR : +S.salesCfg.gst || 0) / 100, cap = Math.round(reraCap(b) * (1 + g));
  const got = S.receipts.filter(r => r.bid === b.id && rcLive(r) && !r.credit && (r.head || 'Instalment') === 'Instalment' && (!b.agr || r.date < b.agr)).reduce((s, r) => s + r.amt, 0);
  if (got + +f.amt > cap + 1) return `RERA: until the Agreement to Sell is registered, at most ${+CSET().reraPct || 10}% of the price (${inr(cap)}${g ? ' with GST' : ''}) may be collected — ${inr(got)} already received, so up to ${inr(Math.max(0, cap - got))} more. Record the rest after the agreement.`;
  return ''; })(rcCheck);

/* ---------- 9. booking form: RERA limit, configurable modes and funding, form number or scan, 10-digit mobile ---------- */
wonForm = function (l, pid, no) {
  pid = pid || (l && l.pid); const p = P(pid); if (p.stage < 6) { toast('Bookings open after RERA registration and launch'); return; }
  if (l && lStage(l) === 'New') { toast(`Call ${l.name} first — a lead is booked after the first contact`); return; }
  const av = (S.units[pid] || []).filter(u => u.status === 'Available' || holdMine(u, l)); if (!av.length) { toast('No unit is available'); return; }
  const u0 = no || (l && (av.find(u => u.holdLead === l.id) || {}).no) || av[0].no; const pl = crmPlans()[planIdFor(pid)]; const bk0 = pl.st[0] && pl.st[0].fixed ? pl.st[0].fixed : '';
  const crmEx = (CM('team').find(t => /crm/i.test(t[1])) || [meName()])[0]; const rp = +CSET().reraPct || 10, M = bkModes(), FT = fundTypes();
  modal(l ? `Won — allot flat to ${e(l.name)}` : 'New booking (walk-in)', (l ? `<p class="sm muted">${e(phoneTxt(l.phone))} · ${e(lSrc(l.src))} · lead ${e(l.id)}</p>` : '') + fields((l ? [] : [{ k: 'name', l: 'Customer name*', req: 1, v: '' }, { k: 'phone', l: 'Mobile* (10 digits)', req: 1, v: '' }, { k: 'src', l: 'Source*', type: 'select', o: col0('src'), v: 'Walk-in' }]).concat([
    { k: 'unit', l: 'Flat*', type: 'select', o: av.map(u => [u.no, `${u.no} · ${u.type} · ${u.carpet} sq ft · ${uPriceTxt(u)}${u.status === 'Hold' ? ' · held' : ''}`]), v: u0 }, { k: 'disc', l: 'Discount % — leave blank for no discount', type: 'number', v: '', min: 0, h: 'No discount: the agreed price is the list price' },
    { k: 'bdate', l: 'Booking date*', type: 'date', v: TODAY, max: TODAY }, { k: 'amt', l: 'Booking amount received (₹)*', type: 'number', req: 1, v: bk0, min: 0, h: `At most ${rp}% of the agreed price until the agreement is registered (RERA)` },
    { k: 'mode', l: 'Mode*', type: 'select', o: M, v: M.includes('Cheque') ? 'Cheque' : M[0] }, { k: 'ref', l: 'Cheque / UTR no.*', v: '', h: (RC_REF[M.includes('Cheque') ? 'Cheque' : M[0]] || ['', ''])[1] }, { k: 'drawee', l: 'Drawee bank*', v: '' },
    { k: 'fund', l: 'Funding*', type: 'select', o: FT, v: FT.find(x => fundCls(x) === 'Self') || FT[0] }, { k: 'bank', l: 'Loan bank*', v: '' }, { k: 'email', l: 'Email', v: l ? l.email || '' : '' }, { k: 'co', l: 'Co-applicant name (if any)', v: '', h: 'Mobile, PAN and address are added in the booking file → Applicants' }, { k: 'crm', l: 'CRM executive', type: 'select', o: col0('team'), v: crmEx },
    { k: 'formNo', l: 'Application form no. (or the scan below)*', v: '', h: 'Give the number on the signed form, attach its scan below, or both' }])) + cfBox('bkf', 'Signed application form — scan or photo') +
    `<p class="sm muted">Payment plan: <b>${e(pl.n)}</b>. Instalments for stages already reached on site are demanded at booking, up to ${rp}% of the price; the rest after the Agreement to Sell is registered (RERA).</p>`, f => {
    const miss = []; if (!l) { if (!String(f.name || '').trim()) miss.push('customer name'); if (!mob10(f.phone)) miss.push('a 10-digit mobile'); }
    if (!(+f.amt > 0)) miss.push('booking amount'); if (isChq(f.mode) && !String(f.drawee || '').trim()) miss.push('drawee bank of the ' + f.mode.toLowerCase());
    if (fundCls(f.fund) === 'Loan' && !String(f.bank || '').trim()) miss.push('loan bank'); if (!String(f.formNo || '').trim() && !(CF.bkf || []).length) miss.push('application form number or its scan');
    if (miss.length) { toast('Still to fill: ' + miss.join('; ')); return false; }
    const u = S.units[pid].find(x => x.no === f.unit); if (!u || !(u.status === 'Available' || holdMine(u, l))) { toast('That flat is no longer available'); return false; }
    const list = unitVal(u), disc = Math.round((+f.disc || 0) * 100) / 100, price = discPrice(list, disc), amt = +f.amt || 0, st = CSET(), mx = +st.discMax || 50;
    if (disc < 0 || disc >= mx) { toast(`Enter a discount from 0 to below ${mx}%`); return false; } if (f.bdate > TODAY) { toast('The booking date cannot be in the future'); return false; }
    { const rerr = rcCheck({ id: '__new', date: f.bdate }, { amt, mode: f.mode, ref: f.ref, drawee: f.drawee, date: f.bdate, rem: '-' }, 1); if (rerr) { toast(rerr); return false; } }
    if (amt > price * rp / 100 + 1) { toast(`The booking amount is more than ${rp}% of the agreed price (${inr(Math.round(price * rp / 100))}) — RERA allows no more until the agreement is registered`); return false; }
    let discAp = null; if (disc > st.discLimit + 1e-9) { discAp = l && S.approvals.find(a => a.kind === 'crmdisc' && a.ref === l.id && a.status === 'Approved' && a.unit === u.no && (a.disc != null ? +a.disc >= disc - 1e-9 : +a.price <= price + 0.5)); if (!discAp) { toast(`Discount ${disc.toFixed(2)}% is above the ${st.discLimit}% limit — request the ${apRoleTxt('crmdisc')}'s approval from the lead's cost sheet first`); return false; } }
    if (!l) { const dup = S.leads.find(x => digits(x.phone).slice(-10) === digits(f.phone).slice(-10)); if (dup && lOpen(dup)) { toast('This mobile belongs to open lead ' + dup.id + ' (' + dup.name + ')' + (leadSeen(dup) ? ' — book from that lead' : ', assigned to ' + (dup.owner || 'another person') + ' — ask them or the Sales Manager to book it')); return false; } }
    const code_ = pcode(pid), id = nextDoc(S.bookings.map(x => x.id), 'BK/' + code_ + '/', 3);
    const make = files => { if (!l) { l = { id: 'LD-' + nextNo(S.leads.map(x => x.id), 'LD-', 301), date: f.bdate, at: tsNow(), name: f.name.trim(), phone: f.phone.trim(), src: f.src, pid, need: u.type, stage: 'Negotiation', owner: meName(), notes: 'Walk-in booking', by: meName() }; S.leads.unshift(l); }
      const loan = fundCls(f.fund) === 'Loan';
      const b = { id, cid: nextDoc(S.bookings.map(x => x.cid || ''), 'CU/' + code_ + '/', 3), pid, unit: u.no, cust: l.name, phone: l.phone, email: f.email, date: f.bdate, value: price, list, disc, discAp: discAp ? discAp.id : null, agr: null, src: l.src, plan: planIdFor(pid), gstAt: planGstAt(planIdFor(pid)), loan: loan ? f.bank.trim() : '', fund: f.fund, lead: l.id, owner: l.owner, crm: f.crm, apps: [{ name: l.name, phone: l.phone, email: f.email }].concat(f.co && f.co.trim() ? [{ name: f.co.trim() }] : []), chg: chgCalc(price, pid, u), gstR: gstR(pid, u), csId: u.cs || '', docs: {}, pst: 0, at: tsNow(), by: meName() };
      S.bookings.push(b); u.status = 'Booked'; u.bid = b.id; u.holdBy = null; u.holdLead = null; u.holdUntil = null;
      let tot = 0, held = 0; bkPlan(b).st.forEach((s, k) => { if (s.trig === 'booking') { dmStage(b, k, f.bdate, f.bdate); tot += stAmt(b, k); } else if (s.trig === 'agreement') { dmStage(b, k, f.bdate, addDays(f.bdate, st.agrDays)); tot += stAmt(b, k); } else if (planReached(pid, s)) { const a = stAmt(b, k); if (tot + a <= reraCap(b) + 1) { dmStage(b, k, f.bdate, addDays(f.bdate, st.credit)); tot += a; } else held++; } });
      b.chg.filter(c => c.by === 'Company' && c.at === 'Agreement stage').forEach(c => dmMake(b, { chg: c.n, stage: null, date: f.bdate, amt: c.amt, gst: 0, due: addDays(f.bdate, st.agrDays) }));
      const r = { id: nextDoc(S.receipts.map(x => x.id), 'RC/' + code_ + '/', 4), bid: b.id, date: f.bdate, amt, mode: f.mode, ref: rcNorm(f.ref, f.mode), payer: /loan/i.test(f.mode) ? 'Bank' : 'Customer', head: 'Instalment', for: 's0', bk: 1, st: isChq(f.mode) ? 'Provisional' : 'Realised', inst: isChq(f.mode) ? { bank: f.drawee.trim(), date: f.bdate } : {}, by: meName(), at: tsNow() }; S.receipts.push(r);
      const dk = x => docKey(CM('docs').find(d => d[1] === x) || ['1', x]); b.docs[dk('Application / Booking form (signed)')] = { st: 'Received', by: meName(), at: tsNow(), rem: f.formNo ? 'Form no. ' + f.formNo.trim() : '', files }; b.docs[dk('Booking amount receipt')] = { st: 'Received', by: meName(), at: tsNow(), rem: r.id };
      fuClose(l, 'Won'); const v = visOpen(l); if (v) { v.st = 'Cancelled'; v.closedOn = TODAY; } lSet(l, 'Won', `${u.no} · ${b.id}`); l.wonOn = TODAY; l.bid = b.id; l.next = null;
      log(`Booking ${b.id}: ${u.no} to ${l.name} for ${inr(price)}${disc ? ' (discount ' + pct(disc, 2) + ' on list ' + inr(list) + ')' : ''} — moved to Post Sales`, pid, 'Sales'); S.salesTab = 'book';
      return () => { toast(`${u.no} booked — ${b.id}. Next: prepare the cost sheet (Cost sheet & plan tab).${held ? ` ${held} stage${held > 1 ? 's' : ''} already reached will be demanded after the agreement (RERA).` : ''}`); rerender(); setTimeout(() => ACT.bkView({ id: b.id }), 60); }; };
    if ((CF.bkf || []).length) return cfBusy(async () => make(await cfSave('bkf', 'bk:' + id)));
    const after = make([]); setTimeout(after, 0); }, 'Book flat');
  const mf = document.getElementById('mform'); if (mf) mf.dataset.pid = pid; wonWire();
  fOn('mode', () => fShow('drawee', isChq(fVal('mode')), 1)); fOn('fund', () => fShow('bank', fundCls(fVal('fund')) === 'Loan', 1));
};

/* ---------- 10. demand letters: preview before raising; stages held back by RERA are listed ---------- */
ACT15.demRaise = d => { const { go, hold } = raiseSplit(d.pid); const st = CSET(); const due = addDays(TODAY, st.credit);
  if (!go.length && !hold.length) { toast('No stage reached on site is waiting for a demand letter'); return; }
  const line = (x, i, ck) => `<label class="drrow" style="display:flex;gap:10px;align-items:flex-start;padding:9px 2px;border-bottom:1px solid var(--line);cursor:${ck ? 'pointer' : 'default'}">${ck ? `<input type="checkbox" name="r${i}" value="1" checked style="margin-top:3px;width:18px;height:18px;flex:none" aria-label="Raise for ${e(x.b.cust)}, ${e(x.b.unit)}">` : '<span aria-hidden="true" style="width:18px;flex:none">⏸</span>'}<span style="flex:1;min-width:0"><b>${e(x.b.cust)}</b> · ${e(x.b.unit)}<span class="sm muted" style="display:block">${e(bkPlan(x.b).st[x.k].n)} · ${e(x.b.id)}</span></span><b style="white-space:nowrap">${inr(stAmt(x.b, x.k) + stGst(x.b, x.k))}</b></label>`;
  const head = ck => ck ? `<label style="display:flex;gap:10px;align-items:center;padding:6px 2px;border-bottom:1px solid var(--line)"><input type="checkbox" id="drAll" checked style="width:18px;height:18px" aria-label="Tick or untick all"><span class="sm muted">All · amounts include GST</span></label>` : '';
  modal('Raise demand letters', (go.length ? `<p class="sm muted">Stages reached on site (WBS) with no demand yet. Untick any letter that should not go now. Due date <b>${fd(due)}</b> (${st.credit} days' credit, set in Settings).</p><div>${head(1)}${go.map((x, i) => line(x, i, 1)).join('')}</div>` : '<p>Nothing can be raised now.</p>') +
    (hold.length ? `<div class="code" style="margin:14px 0 6px">HELD UNTIL THE AGREEMENT IS REGISTERED (RERA ${+st.reraPct || 10}%) — ${hold.length}</div><div>${hold.map((x, i) => line(x, i, 0)).join('')}</div><p class="sm muted">These are raised here once the customer's Agreement to Sell is registered.</p>` : ''), f => {
    const pick = go.filter((x, i) => f['r' + i]); if (!go.length) return; if (!pick.length) { toast('Tick at least one letter'); return false; } let n = 0;
    pick.forEach(({ b, k }) => { dmStage(b, k, TODAY, due); n++; const pl = bkPlan(b); if (k === pl.st.length - 1 && b.chg) b.chg.filter(c => c.by === 'Company' && /possession/i.test(c.at) && !S.demands.some(x => x.bid === b.id && x.chg === c.n)).forEach(c => dmMake(b, { chg: c.n, stage: null, date: TODAY, amt: c.amt, gst: 0, due })); });
    log(`${n} demand letters raised (${[...new Set(pick.map(x => bkPlan(x.b).st[x.k].n))].join(', ')})`, d.pid, 'Sales'); toast(`${n} demand letter${n > 1 ? 's' : ''} raised — due ${fds(due)}. Print them from each booking's Demands tab.`); }, go.length ? `Raise ${go.length} letter${go.length > 1 ? 's' : ''}` : 'Close');
  const cks = () => [...document.querySelectorAll('#mform input[type=checkbox][name^=r]')], btn = document.querySelector('#mform footer button[type=submit]');
  const cnt = () => { const n = cks().filter(c => c.checked).length; if (btn && go.length) btn.textContent = n ? `Raise ${n} letter${n > 1 ? 's' : ''}` : 'Tick a letter'; const a = document.getElementById('drAll'); if (a) a.checked = n === cks().length; };
  const all = document.getElementById('drAll'); if (all) all.addEventListener('change', () => { cks().forEach(c => { c.checked = all.checked; }); cnt(); }); cks().forEach(c => c.addEventListener('change', cnt)); };

/* ---------- 11. documents: a scan or a reference is needed to mark one received ---------- */
ACT15.docMark = d => { const b = BK(d.id); modal('Document received', `<p><b>${e(d.k.split('|')[1])}</b></p>` + fields([{ k: 'rem', l: 'Reference / where the original is kept', w: 1, v: '', h: 'File number, folder or cupboard — or attach the scan below' }]) + cfBox('doc', 'Scan or photo of the document') + `<p class="sm muted">At least one is needed: the scan, or where the original is kept.</p>`, f => {
  if (!String(f.rem || '').trim() && !(CF.doc || []).length) { toast('Attach the scan or photo, or write where the original is kept'); return false; }
  return cfBusy(async () => { const files = await cfSave('doc', 'bk:' + b.id); (b.docs = b.docs || {})[d.k] = { st: 'Received', by: meName(), at: tsNow(), rem: String(f.rem || '').trim(), files }; return () => reopen(b.id); }); }, 'Mark received'); };

/* ---------- 12. applicants: address, Aadhaar (only the last 4 digits kept), date of birth, PAN ---------- */
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/, AAD_M = /^XXXX XXXX \d{4}$/;
const bkAddr = b => ((b.apps || [])[0] || {}).addr || '';
ACT15.bkApps = d => { const b = BK(d.id); const A = b.apps && b.apps.length ? b.apps : [{ name: b.cust, phone: b.phone, email: b.email }]; const mx = Math.max(1, +CSET().appsMax || 3);
  const blk = (a, i) => `<div class="code" style="margin:${i ? 16 : 4}px 0 6px">${i ? 'CO-APPLICANT ' + i : 'APPLICANT'}</div>` + fields([{ k: 'n' + i, l: 'Name', v: a.name || '' }, { k: 'p' + i, l: 'Mobile' + (i ? '' : '*') + ' (10 digits)', v: a.phone || '' }, { k: 'm' + i, l: 'Email', v: a.email || '' }, { k: 'k' + i, l: 'PAN', v: a.pan || '', h: '10 characters, e.g. ABCDE1234F' }, { k: 'a' + i, l: 'Aadhaar', v: a.aad || '', h: '12 digits — only the last 4 are kept' }, { k: 'd' + i, l: 'Date of birth', type: 'date', v: a.dob || '', max: TODAY }, { k: 'ad' + i, l: 'Address' + (i ? '' : '*'), type: 'textarea', w: 1, v: a.addr || '' }]);
  modal('Applicants · ' + e(b.unit), A.slice(0, mx).map(blk).join('') + `<p class="sm muted" style="margin-top:10px">Names change only through a Name addition / transfer request (approved by the ${e(apRoleTxt('crmreq:Name addition / transfer'))}). A booking may have up to ${mx} applicant${mx > 1 ? 's' : ''} (Settings). The address is printed on the allotment letter, demand letters, receipts and the statement.</p>`, f => {
    const bad = [], out = A.slice(0, mx).map((a, i) => { const who = i ? 'co-applicant ' + i : 'applicant'; const pan = String(f['k' + i] || '').trim().toUpperCase(), ph = String(f['p' + i] || '').trim(), em = String(f['m' + i] || '').trim(), ad = String(f['ad' + i] || '').trim(); let aad = String(f['a' + i] || '').trim();
      if (i === 0 && !ph) bad.push('mobile of the applicant'); else if (ph && !mob10(ph)) bad.push(`a 10-digit mobile for the ${who}`);
      if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) bad.push(`a valid email for the ${who}`); if (pan && !PAN_RE.test(pan)) bad.push(`PAN of the ${who} in the form ABCDE1234F`);
      if (aad && !AAD_M.test(aad)) { const dg = allDig(aad); if (dg.length !== 12) bad.push(`all 12 digits of the ${who}'s Aadhaar`); else aad = 'XXXX XXXX ' + dg.slice(-4); }
      if (f['d' + i] && f['d' + i] > TODAY) bad.push(`a date of birth not in the future for the ${who}`); if (i === 0 && !ad) bad.push("the applicant's address");
      return Object.assign({}, a, { phone: ph, email: em, pan, aad, dob: f['d' + i] || '', addr: ad }); });
    if (bad.length) { toast('Still to fill: ' + bad.join('; ')); return false; } b.apps = out.concat(A.slice(mx)); b.phone = out[0].phone; b.email = out[0].email; log(`${b.id}: applicant details updated`, b.pid, 'Sales'); reopen(b.id); }, 'Save');
  A.slice(0, mx).forEach((a, i) => { const el = document.getElementById('f-n' + i); if (el) { el.readOnly = true; el.title = 'Names change through a Name addition / transfer request'; } }); };
/* the address on the letters and receipts */
let CRM_PDF_B = null;
crmPdf = (o0 => o => { const b = CRM_PDF_B, ad = b && bkAddr(b); if (ad && o && Array.isArray(o.meta) && !o.meta.some(m => m[0] === 'Address')) o = Object.assign({}, o, { meta: o.meta.slice(0, 1).concat([['Address', ad.replace(/\s*\n\s*/g, ', ')]], o.meta.slice(1)) }); return o0(o); })(crmPdf);
const withB = (b, fn) => { CRM_PDF_B = b || null; try { return fn(); } finally { CRM_PDF_B = null; } };
demPdfBytes = (o => dm => withB(BK(dm.bid), () => o(dm)))(demPdfBytes);
['rcView', 'soaPdf', 'bkNoDues'].forEach(a => { const o = ACT15[a]; ACT15[a] = d => { const r = a === 'rcView' && S.receipts.find(x => x.id === d.id); return withB(BK(r ? r.bid : d.id), () => o(d)); }; });
(() => { const o = ACT15.bkAllot; ACT15.bkAllot = d => { const b = BK(d.id); if (!b) return; if (!b.allot) { const miss = []; if (!(b.cs && b.cs.fin)) miss.push('the cost sheet finalised (Cost sheet & plan tab)'); if (!bkAddr(b)) miss.push("the applicant's address (Booking tab → Applicants)"); if (miss.length) { toast('Before the allotment letter: ' + miss.join(' and ')); return; } } return withB(b, () => o(d)); }; })();
/* a name addition or transfer needs the new person's mobile; additions stop at the applicant limit */
(() => { const o = ACT15.reqNew; ACT15.reqNew = d => { const b = BK(d.id); if (d.k === 'Name addition / transfer' && b) { o(d); fLbl('phone', 'Mobile* (10 digits)'); const prev = formSubmit; if (!prev) return; formSubmit = (f, form) => { const mx = +CSET().appsMax || 3;
    if (!mob10(f.phone)) { toast('Enter the 10-digit mobile of ' + (f.to || 'the new applicant')); return false; } if (f.mode === 'Name addition' && (b.apps || [1]).length >= mx) { toast(`This booking already has ${mx} applicants — the most allowed (Settings)`); return false; } return prev(f, form); }; return; } return o(d); }; })();

/* ---------- 13. booking cost sheet: prepared → checked → finalised as approvals (each in the approver's inbox) ---------- */
const csAp = (b, step) => newApproval({ kind: 'crmcs', step, ref: b.id, pid: b.pid, amt: null, t: `${step === 'chk' ? 'Check' : 'Final sign-off of'} the cost sheet of ${b.unit} (${b.cust}) — booking ${b.id}, total payable ${inr(bkFig(b).contract)}` });
ACT15.bkCs = d => { const b = BK(d.id); if (!b) return; const cs = b.cs = b.cs || {}; const step = d.k;
  if (step === 'prep') { if (cs.prep) { toast('Already prepared — waiting for the ' + (cs.ap ? apRoleOf(cs.ap) : 'next step')); return; } cs.prep = { by: meName(), at: tsNow() }; cs.ret = null; cs.ap = csAp(b, 'chk'); log(`${b.id}: cost sheet prepared — sent to the ${apRoleOf(cs.ap)} to check`, b.pid, 'Sales'); toast(`Prepared — sent to the ${apRoleOf(cs.ap)} to check`); reopen(b.id); return; }
  if (step === 'chk' && !cs.prep) { toast('The cost sheet is prepared first'); return; } if (step === 'fin' && !cs.chk) { toast('The cost sheet is checked first'); return; } if (cs[step]) return;
  let a = S.approvals.find(x => x.id === cs.ap && x.status === 'Pending' && x.kind === 'crmcs'); if (!a) { cs.ap = csAp(b, step); a = S.approvals.find(x => x.id === cs.ap); }
  if (!canApprove(a)) { toast(`This is done by the ${apRoleOf(a.id)}`); return; } if (step === 'chk' && cs.prep.by === meName() && S.role !== 'MD') { toast('A different person checks the cost sheet'); return; }
  decide(a.id, true); save(); reopen(b.id); };
DECIDE_HOOKS.push((a, ok) => { if (a.kind !== 'crmcs') return; const b = BK(a.ref); if (!b) return; const cs = b.cs = b.cs || {}; const who = meName();
  if (!ok) { delete cs.prep; delete cs.chk; cs.ap = null; cs.ret = { step: a.step, by: who, at: tsNow() }; log(`${b.id}: cost sheet returned by ${who} — prepare it again`, b.pid, 'Sales'); return; }
  cs[a.step || 'chk'] = { by: who, at: tsNow() }; if (a.step === 'chk') { cs.ap = csAp(b, 'fin'); log(`${b.id}: cost sheet checked — sent to the ${apRoleOf(cs.ap)}`, b.pid, 'Sales'); } else { cs.ap = null; log(`${b.id}: cost sheet finalised`, b.pid, 'Sales'); } });
bkNeeds = (o => b => { const N = o(b); const cs = b.cs || {}; N.items.forEach(x => { if (/^Cost sheet approved/.test(x.t) && !cs.fin) x.how = cs.chk ? 'checked — waiting for the ' + (cs.ap ? apRoleOf(cs.ap) : apRoleTxt('crmcs:fin')) : cs.prep ? 'prepared — waiting for the ' + (cs.ap ? apRoleOf(cs.ap) : apRoleTxt('crmcs:chk')) : cs.ret ? 'returned by ' + cs.ret.by + ' — prepare it again' : 'not prepared'; }); return N; })(bkNeeds);

/* ---------- 14. closing a post-sales stage: everything still open is listed at once ---------- */
ACT15.bkStageClose = d => { const b = BK(d.id); const N = bkNeeds(b); const s = N.s; if (s > 5) return; const left = N.items.filter(x => !x.ok).map(x => x.t + (x.how ? ' (' + x.how + ')' : ''));
  if (left.length) { toast(`Stage ${s} cannot close yet. Still to fill: ${left.join('; ')}`); return; }
  b.pst = s; b.pstAt = Object.assign({}, b.pstAt, { [s]: TODAY }); log(`${b.id} ${b.unit}: post-sales stage ${s} (${PST[s - 1]}) closed`, b.pid, 'Sales'); toast(`Stage ${s} closed${s < 5 ? ' — next: ' + PST[s] : ' — the file is complete'}`); reopen(b.id); };

/* ---------- 15. receipts: cheque date and bank only for cheques, stale and post-dated cheques refused ---------- */
ACT15.rcptNew = d => { const B = S.bookings.filter(b => b.pid === d.pid && !b.cancel && bkSeen(b)); if (!B.length) { toast(leadOwnOnly() ? 'None of your customers has a booking in this project' : 'No bookings'); return; } modesSync(); const b0 = d.bid || (B.find(b => bkFig(b).od > 1) || B[0]).id; const bank = d.payer === 'Bank';
  const m0 = bank ? (RC_MODES.find(m => /loan/i.test(m)) || RC_MODES[0]) : RC_MODES.includes('RTGS') ? 'RTGS' : RC_MODES[0]; const st = CSET();
  modal(bank ? 'Bank disbursement (L8)' : 'Record receipt (T8)', fields([{ k: 'bid', l: 'Customer / unit*', type: 'select', o: B.map(b => [b.id, `${b.cust} · ${b.unit} · balance ${inr(Math.max(0, bkFig(b).balCo))}`]), v: b0 }, { k: 'for', l: 'Against payment stage', type: 'select', o: rcForOpts(BK(b0)), v: d.for || '', h: 'Leave on Automatic to settle the oldest due demand first' }, { k: 'date', l: 'Receipt date*', type: 'date', v: TODAY, max: TODAY }, { k: 'amt', l: 'Amount (₹)*', type: 'number', req: 1, v: '', min: 0 },
    { k: 'mode', l: 'Mode*', type: 'select', o: RC_MODES, v: m0 }, { k: 'ref', l: 'UTR / cheque / challan no.*', v: '', h: (RC_REF[m0] || ['', ''])[1] }, { k: 'idate', l: 'Date on the cheque / DD*', type: 'date', v: '', max: TODAY }, { k: 'drawee', l: 'Drawee bank*', v: '' }, { k: 'rem', l: 'Remark', v: '', h: 'Needed when cash of the same amount is already recorded on this date' }]) +
    `<p class="sm muted">The stage chosen is settled first; anything above it goes to the oldest due demand, then is held as an advance. Cheques and DDs stay provisional until cleared; a cheque older than ${st.staleDays} days is stale. Cash: no more than ₹${(+st.cashLimit).toLocaleString('en-IN')} in all for one booking (Income-tax Act s. 269ST). Until the agreement is registered, at most ${+st.reraPct || 10}% of the price (RERA).</p>`, f => {
    const b = BK(f.bid), amt = Math.round(+f.amt * 100) / 100, chq = isChq(f.mode), w = String(f.mode).toLowerCase();
    if (chq) { if (!f.idate) { toast(`Enter the date written on the ${w}`); return false; } if (f.idate > f.date) { toast(`The ${w} is dated ${fd(f.idate)}, after the receipt date — record a post-dated ${w} on or after its date`); return false; } if (diff(f.idate, f.date) > +st.staleDays) { toast(`The ${w} is dated ${fd(f.idate)} — more than ${st.staleDays} days before the receipt, so it is stale`); return false; } }
    const err = rcCheck(b, Object.assign({}, f, { amt, drawee: chq ? f.drawee : '' })); if (err) { toast(err); return false; } const ref = rcNorm(f.ref, f.mode);
    const ln = f.for && schedOf(b, f.for); const head = !ln ? 'Instalment' : ln.kind === 'stage' || (ln.kind === 'extra' && ln.gst) ? 'Instalment' : 'Charges';
    const r = { id: nextDoc(S.receipts.map(x => x.id), 'RC/' + pcode(b.pid) + '/', 4), bid: b.id, date: f.date, amt, mode: f.mode, ref, payer: /loan/i.test(f.mode) || bank ? 'Bank' : 'Customer', head, for: f.for || null, st: chq ? 'Provisional' : 'Realised', inst: chq ? { date: f.idate, bank: String(f.drawee || '').trim() } : {}, rem: f.rem, by: meName(), at: tsNow() };
    S.receipts.push(r); log(`Receipt ${r.id}: ${inr(amt)} from ${b.cust} (${b.unit}) · ${f.mode}${ln ? ' · against ' + ln.n : ''}${r.st === 'Provisional' ? ' — provisional until cleared' : ''}`, b.pid, 'Sales');
    const ra = +st.reraAcct; toast(`${r.id} recorded${r.st === 'Provisional' ? ' — provisional until the ' + w + ' clears' : head === 'Instalment' && ra > 0 ? ` — ${inr(Math.round(amt * ra / 100))} (${ra}%) to the RERA collection account` : ''}`); S.bkFileTab = 'rc'; if (d.bid) reopen(b.id); }, 'Save');
  rcFormWire(); fOn('mode', () => { const c = isChq(fVal('mode')); fShow('idate', c, 1); fShow('drawee', c, 1); }); };
ACT15.rcClear = d => { const r = S.receipts.find(x => x.id === d.id); modal('Cheque cleared · ' + e(r.id), fields([{ k: 'date', l: 'Clearance date*', type: 'date', req: 1, v: TODAY, min: r.date, max: TODAY }]), f => { if (!f.date || f.date > TODAY) { toast('The clearance date cannot be in the future'); return false; } if (f.date < r.date) { toast('The cheque cannot clear before the receipt date (' + fd(r.date) + ')'); return false; } r.st = 'Realised'; r.clr = { date: f.date, by: meName(), at: tsNow() }; log(`${r.id} cleared`, BK(r.bid).pid, 'Sales'); reopen(r.bid); }, 'Cleared'); };
ACT15.rcRev = d => { const r = S.receipts.find(x => x.id === d.id); modal('Reverse receipt · ' + e(r.id), `<p>Receipts are never deleted. The reversal stays in the register with its reason.</p>` + fields([{ k: 'why', l: 'Reason*', req: 1, w: 1, v: '' }]), f => { if (!String(f.why || '').trim()) { toast('Write the reason'); return false; } r.st = 'Reversed'; r.why = f.why; r.rev = { at: tsNow(), by: meName() }; log(`${r.id} reversed — ${f.why}`, BK(r.bid).pid, 'Sales'); reopen(r.bid); }, 'Reverse'); };
ACT15.rcBounce = d => { const r = S.receipts.find(x => x.id === d.id); const b = BK(r.bid); const st = CSET();
  modal('Cheque bounced · ' + e(r.id), fields([{ k: 'why', l: 'Reason*', type: 'select', o: [['', '— choose the reason —']].concat(col0('bounce')), v: '' }, { k: 'oth', l: 'Detail (needed for Other)', v: '' }, { k: 'chg', l: 'Bounce charges to the customer (₹)', type: 'number', v: +st.bounceChg || 0, min: 0, h: `Due within ${st.bounceDays} days · set in Settings` }]), f => {
    if (!f.why) { toast('Choose the reason the cheque bounced'); return false; } if (/^other$/i.test(f.why) && !String(f.oth || '').trim()) { toast('Write the reason in the detail'); return false; } const why = f.why + (String(f.oth || '').trim() ? ' — ' + f.oth.trim() : '');
    r.st = 'Bounced'; r.why = why; r.rev = { at: tsNow(), by: meName() }; if (+f.chg > 0) dmMake(b, { chg: 'Cheque bounce charges ' + r.id, stage: null, date: TODAY, amt: +f.chg, gst: 0, due: addDays(TODAY, +st.bounceDays || 7) }); log(`${r.id} bounced (${why}) — receipt reversed`, b.pid, 'Sales'); reopen(b.id); }, 'Record bounce'); };

/* ---------- 16. charge demand: choose the charge; GST rate entered (instalments use the Settings rate) ---------- */
ACT15.demCharge = d => { const b = BK(d.id); modal('Raise a charge demand', fields([{ k: 'n', l: 'Charge*', type: 'select', o: [['', '— choose —']].concat(bkChg(b).filter(c => c.by === 'Company').map(c => [c.n, c.n + ' · ' + inr(c.amt)])).concat([['Other', 'Other']]), v: '' }, { k: 'other', l: 'Name of the charge*', v: '' }, { k: 'amt', l: 'Amount (₹, before GST)*', type: 'number', req: 1, v: '', min: 0 }, { k: 'gst', l: 'GST rate (%)*', type: 'number', req: 1, v: '', min: 0, h: `0 if no GST · instalments use ${S.salesCfg.gst}%` }]), f => {
  const n = f.n === 'Other' ? String(f.other || '').trim() : f.n; const miss = []; if (!n) miss.push(f.n === 'Other' ? 'name of the charge' : 'the charge'); if (!(+f.amt > 0)) miss.push('amount'); if (f.gst === '' || isNaN(+f.gst) || +f.gst < 0 || +f.gst > 28) miss.push('GST rate from 0 to 28%');
  if (miss.length) { toast('Still to fill: ' + miss.join('; ')); return false; } if (S.demands.some(x => x.bid === b.id && x.chg === n)) { toast(n + ' is already demanded'); return false; }
  dmMake(b, { chg: n, stage: null, date: TODAY, amt: +f.amt, gst: gstOf(+f.amt, +f.gst), gstR: +f.gst, due: addDays(TODAY, CSET().credit) }); log(`${b.id}: ${n} demanded ${inr(+f.amt)}${+f.gst ? ' + GST ' + f.gst + '%' : ''}`, b.pid, 'Sales'); S.bkFileTab = 'dem'; reopen(b.id); }, 'Raise');
  const sync = () => { const c = bkChg(b).find(x => x.n === fVal('n')); fShow('other', fVal('n') === 'Other', 1); const a = document.getElementById('f-amt'); if (c && a && !a.value) a.value = c.amt; }; fOn('n', sync); };

/* ---------- 17. sale deed (dated after the agreement, scan attached) and handover checklist from Masters ---------- */
ACT15.bkDeed = d => { const b = BK(d.id); const F = bkFig(b); if (F.bal > 1 && !b.waive) { toast(`Sale deed is locked: balance ${inr(F.bal)} (nil balance or a waiver needed)`); return; } if (!b.nodues) { toast('Issue the no-dues certificate first'); return; }
  modal(`Sale deed · ${e(b.unit)}`, fields([{ k: 'date', l: 'Registration date*', type: 'date', req: 1, v: TODAY, min: b.agr || b.date, max: TODAY }, { k: 'no', l: 'Document number*', req: 1, v: '' }]) + cfBox('deed', 'Scanned registered sale deed', 'PDF or photos, up to 10 MB each'), f => {
    if (!f.date || f.date > TODAY) { toast('The registration date cannot be in the future'); return false; } if (f.date < (b.agr || b.date)) { toast('The sale deed cannot be dated before the agreement (' + fd(b.agr || b.date) + ')'); return false; } if (!String(f.no || '').trim()) { toast('Enter the document number'); return false; }
    return cfBusy(async () => { const files = await cfSave('deed', 'bk:' + b.id); b.deed = { date: f.date, no: f.no.trim(), files, at: tsNow(), by: meName() }; UNITOF(b).status = 'Sale Deed'; const k = docKey(CM('docs').find(x => /Sale deed registration/.test(x[1])) || ['5', 'Sale deed registration copy']); (b.docs = b.docs || {})[k] = { st: 'Received', by: meName(), at: tsNow(), rem: f.no.trim(), files }; log(`Sale deed registered: ${b.unit} – ${b.cust}`, b.pid, 'Sales'); return () => reopen(b.id); }); }, 'Save'); };
ACT15.bkPoss = d => { const b = BK(d.id); if (!b.deed) { toast('Enter the sale deed first'); return; } const C = CM('poss');
  modal(`Possession / handover checklist (T11) · ${e(b.unit)}`, fields([{ k: 'date', l: 'Handover date*', type: 'date', req: 1, v: TODAY, min: b.deed.date, max: TODAY }].concat(C.map((c, i) => { const mand = /^y/i.test(c[2] || ''); return c[1] === 'Yes needed' ? { k: 'c' + i, l: e(c[0]) + '*', type: 'select', o: [['', '— choose —'], 'Yes', 'No'], v: '' } : { k: 'c' + i, l: e(c[0]) + (mand ? '*' : ''), type: c[1] === 'Number' ? 'number' : 'text', req: mand ? 1 : 0, v: '', min: c[1] === 'Number' ? 0 : null, w: /society|maintenance|detail/i.test(c[0]) ? 1 : 0 }; }))), f => {
    if (!f.date || f.date > TODAY || f.date < b.deed.date) { toast('The handover date is between the sale deed (' + fd(b.deed.date) + ') and today'); return false; }
    const miss = C.filter((c, i) => /^y/i.test(c[2] || '') && c[1] !== 'Yes needed' && !String(f['c' + i] || '').trim()).map(c => c[0]); const no = C.filter((c, i) => c[1] === 'Yes needed' && f['c' + i] !== 'Yes').map(c => c[0]);
    if (miss.length) { toast('Still to fill: ' + miss.join('; ')); return false; } if (no.length) { toast('Before handover these must be Yes: ' + no.join('; ')); return false; }
    const items = C.map((c, i) => [c[0], String(f['c' + i] || '').trim()]); const pick = re => (items.find(x => re.test(x[0])) || [0, ''])[1];
    b.poss = { date: f.date, items, keys: pick(/key/i), elec: pick(/electric/i), water: pick(/water/i), snag: 1, fit: 1, soc: pick(/society|maintenance/i), at: tsNow(), by: meName() }; UNITOF(b).status = 'Possession';
    const k = docKey(CM('docs').find(x => /Possession letter/.test(x[1])) || ['5', 'Possession letter & handover checklist']); (b.docs = b.docs || {})[k] = { st: 'Received', by: meName(), at: tsNow() };
    log(`Possession given: ${b.unit} – ${b.cust}`, b.pid, 'Sales'); withB(b, () => pdfSave('Possession_' + b.unit, crmPdf({ title: 'POSSESSION LETTER & HANDOVER CHECKLIST', no: b.id + ' · ' + fd(f.date), meta: [['Customer', b.cust], ['Flat', b.unit + ' · ' + P(b.pid).name], ['No-dues certificate', fd(b.nodues)], ['Sale deed', fd(b.deed.date) + ' · ' + b.deed.no]].concat(items.map(x => [x[0], x[1] || '—'])), sign2: 'Customer' }))); reopen(b.id); }, 'Give possession'); };

/* ---------- 18. funding type from Masters; the bank only for a loan ---------- */
ACT15.bkFund = d => { const b = BK(d.id); const FT = fundTypes(); const cur = bkFund(b); modal('Funding type', fields([{ k: 'fund', l: 'Funding*', type: 'select', o: FT.includes(cur) ? FT : FT.concat([cur]), v: cur }, { k: 'bank', l: 'Loan bank*', v: b.loan || '' }]), f => { const loan = fundCls(f.fund) === 'Loan'; if (loan && !String(f.bank || '').trim()) { toast('Enter the loan bank'); return false; } b.fund = f.fund; b.loan = loan ? f.bank.trim() : ''; log(`${b.id}: funding ${f.fund}${b.loan ? ' (' + b.loan + ')' : ''}`, b.pid, 'Sales'); reopen(b.id); }, 'Save');
  fOn('fund', () => fShow('bank', fundCls(fVal('fund')) === 'Loan', 1)); };

/* ---------- 19. lead form: broker fields only for a broker source, "referred by" only for a reference; unit types follow the project ---------- */
const srcGrp = s => ((CM('src').find(x => x[0] === s) || [])[1] || '');
function leadFormWire() { if (!document.getElementById('f-src')) return;
  fOn('src', () => { const s = fVal('src'), g = srcGrp(s); const br = /broker/i.test(s + ' ' + g), rf = /referen/i.test(s + ' ' + g); fShow('broker', br); fShow('nbName', br); fShow('nbMob', br); fShow('refBy', rf); });
  const pe = document.getElementById('f-pid'), ne = document.getElementById('f-need'); if (pe && ne) pe.addEventListener('change', () => { const cur = ne.value, T = typesFor(pe.value, ''); ne.innerHTML = `<option value="">— choose —</option>` + T.map(t => `<option ${t === cur ? 'selected' : ''}>${e(t)}</option>`).join(''); }); }
['leadNew', 'leadEdit'].forEach(a => { const o = ACT15[a]; ACT15[a] = d => { o(d); leadFormWire(); }; });

/* ---------- 20. logging a call: remark marked required, closing date only for Negotiation, qualification captured in the same form ---------- */
(() => { const o = ACT15.leadLog; ACT15.leadLog = d => { o(d); const l = LEADOF(d.id); const se = document.getElementById('f-stage'); if (!l || !se || !document.getElementById('f-rem')) return;
  fLbl('rem', 'Remark — what the customer said*'); fLbl('close', 'Expected closing date*'); const rh = document.getElementById('f-rem').closest('.f'); if (rh && !rh.querySelector('.hint')) rh.insertAdjacentHTML('beforeend', '<span class="hint">Not needed when the call was not answered</span>');
  const st_ = k => qualNeed(k) ? '*' : ' (optional)'; const q = [{ k: 'q_city', l: 'City' + st_('city'), v: l.city || '' }, { k: 'q_occ', l: 'Occupation' + st_('occ'), type: 'select', o: [['', '— choose —']].concat(opts('occ', l.occ)), v: l.occ || '' }, { k: 'q_purpose', l: 'Purpose' + st_('purpose'), type: 'select', o: [['', '— choose —'], 'Self use', 'Investment'], v: l.purpose || '' }]
    .concat(l.need ? [] : [{ k: 'q_need', l: 'Unit type' + st_('need'), type: 'select', o: [['', '— choose —']].concat(typesFor(l.pid, '')), v: '' }]).concat(l.brange || l.budget ? [] : [{ k: 'q_brange', l: 'Budget range' + st_('brange'), type: 'select', o: [['', '— choose —']].concat(opts('budget', '')), v: '' }]);
  se.closest('.f').insertAdjacentHTML('afterend', fields(q).replace(/^<div class="form">/, '').replace(/<\/div>$/, ''));
  fOn('stage', () => { const ns = fVal('stage'); ['q_city', 'q_occ', 'q_purpose', 'q_need', 'q_brange'].forEach(k => fShow(k, ns === 'Qualified')); fShow('close', ns === 'Negotiation'); fShow('closeRem', ns === 'Negotiation'); });
  const prev = formSubmit; formSubmit = (f, form) => { if (f.stage === 'Qualified') { const v = { city: String(f.q_city || '').trim(), occ: f.q_occ, purpose: f.q_purpose, need: f.q_need || l.need, brange: f.q_brange || l.brange };
      const miss = [['city', 'city'], ['occ', 'occupation'], ['purpose', 'purpose'], ['need', 'unit type'], ['brange', 'budget range']].filter(([k]) => qualNeed(k) && !v[k] && !(k === 'brange' && l.budget)).map(x => x[1]); if (miss.length) { toast('To qualify the lead, still to fill: ' + miss.join('; ')); return false; }
      const ch = Object.keys(v).filter(k => v[k] && v[k] !== l[k]); ch.forEach(k => { l[k] = v[k]; }); if (v.brange && !l.budget) l.budget = brVal(v.brange); if (ch.length) crmAct(l, { type: 'Note', rem: 'Requirement captured: ' + ch.map(k => v[k]).join(' · ') }); }
    /* a field the Director marked "not needed" must not stop the built-in check: stand-in value only while it runs */
    const tmp = f.stage === 'Qualified' ? ['city', 'occ', 'purpose', 'need', 'brange'].filter(k => !l[k] && !(k === 'brange' && l.budget) && !qualNeed(k)) : []; tmp.forEach(k => { l[k] = '—'; });
    try { return prev(f, form); } finally { tmp.forEach(k => { if (l[k] === '—') delete l[k]; }); } }; }; })();

/* ---------- 21. visits: pick-up address and time; units of interest picked from the project's units ---------- */
function unitPicker(k, pid, need) { const inp = document.getElementById('f-' + k); if (!inp) return; const U = ((S.units && S.units[pid]) || []).filter(u => /^(Available|Hold)$/.test(u.status)); if (!U.length) return;
  const sel = new Set(String(inp.value || '').split(',').map(x => x.trim()).filter(Boolean)); const L = U.slice().sort((a, b) => (needMatch(need, b.type) - needMatch(need, a.type)) || String(a.no).localeCompare(String(b.no), undefined, { numeric: true }));
  inp.type = 'hidden'; const box = document.createElement('div'); box.className = 'upick'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Units of interest'); box.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;max-height:168px;overflow:auto;padding:2px 0';
  box.innerHTML = L.slice(0, 80).map(u => `<button type="button" class="btn sm${sel.has(u.no) ? ' pri' : ''}" aria-pressed="${sel.has(u.no)}" data-no="${e(u.no)}" title="${e(u.type)} · ${u.carpet} sq ft${u.status === 'Hold' ? ' · on hold' : ''}">${e(u.no)} <span class="sm" style="opacity:.75">${e(u.type)}</span></button>`).join('');
  inp.after(box); const h = document.createElement('span'); h.className = 'hint'; h.textContent = (need ? `${need} units first · ` : '') + 'tap to pick one or more'; box.after(h);
  box.addEventListener('click', ev => { const bt = ev.target.closest('button[data-no]'); if (!bt) return; ev.preventDefault(); const no = bt.dataset.no; if (sel.has(no)) sel.delete(no); else sel.add(no); bt.classList.toggle('pri', sel.has(no)); bt.setAttribute('aria-pressed', String(sel.has(no))); inp.value = [...sel].join(', '); }); }
(() => { const o = ACT15.visNew; ACT15.visNew = d => { const l = LEADOF(d.id); const before = document.getElementById('mform'); o(d); const mf = document.getElementById('mform'); if (!l || !mf || mf === before || !document.getElementById('f-pickup')) return;
  document.getElementById('f-pickup').closest('.f').insertAdjacentHTML('afterend', fields([{ k: 'pick', l: 'Pick-up address*', w: 1, v: l.city || '' }, { k: 'pickT', l: 'Pick-up time*', type: 'time', v: '' }]).replace(/^<div class="form">/, '').replace(/<\/div>$/, ''));
  fOn('pickup', () => { const y = fVal('pickup') === 'Yes'; fShow('pick', y, 1); fShow('pickT', y, 1); }); unitPicker('units', l.pid, l.need);
  const prev = formSubmit; formSubmit = (f, form) => { if (f.pickup === 'Yes' && (!String(f.pick || '').trim() || !f.pickT)) { toast('Enter the pick-up address and time'); return false; } const n0 = CL('crmVisits').length; const r = prev(f, form);
    if (r !== false && CL('crmVisits').length > n0 && f.pickup === 'Yes') { const v = CL('crmVisits').filter(x => x.lead === l.id).slice(-1)[0]; if (v) { v.pick = f.pick.trim(); v.pickT = f.pickT; } } return r; }; }; })();
(() => { const o = ACT15.visRep; ACT15.visRep = d => { const v = CL('crmVisits').find(x => x.id === d.id); o(d); const l = v && LEADOF(v.lead); if (l) unitPicker('units', v.pid || l.pid, l.need); }; })();

/* ---------- 22. lead file: "Next step" at the top; "Won — allot flat" only from the Negotiation stage (usability review 13 Dec 2026) ---------- */
function leadNext(l) { const st = lStage(l), v = visOpen(l), b = l.bid && BK(l.bid), launched = P(l.pid) && P(l.pid).stage >= 6;
  const N = { New: ['Call the customer', `First call within ${CSET().slaHrs} hours of the enquiry. Log what they said and fix the next follow-up.`, 'leadLog', l.id, 'Log the first call'],
    Contacted: ['Capture the requirement', 'Unit type, budget, city, occupation and purpose — choose "Qualified" in Log call / activity.', 'leadLog', l.id, 'Log call / qualify'],
    Qualified: ['Fix a site visit', 'Agree a date and time with the customer.', 'visNew', l.id, 'Schedule visit'],
    'Visit Scheduled': ['Confirm, then report the visit', v ? `Visit on ${fd(v.date)}${v.time ? ' at ' + v.time : ''}${v.conf === 'Confirmed' ? ' — confirmed' : ' — confirm it a day before'}. After the visit, write the visit report.` : 'Write the visit report after the visit.', v && v.conf !== 'Confirmed' ? 'visConf' : '', v ? v.id : '', 'Confirm visit'],
    Visited: ['Share the price and negotiate', 'Send the cost sheet of the unit they liked; then choose "Negotiation" in Log call / activity with the expected closing date.', 'leadCost', l.id, 'Cost sheet'],
    Negotiation: ['Close the deal', (l.closeDate ? `Expected closing ${fd(l.closeDate)}. ` : '') + (launched ? 'Book the unit once the booking amount is received.' : 'Bookings open after RERA registration and launch.'), launched ? 'leadWon' : '', l.id, 'Won — allot flat'],
    Nurture: ['Keep in touch', l.revive ? `Call again on ${fd(l.revive)}.` : 'Call again on the follow-up date.', 'leadLog', l.id, 'Log call'],
    Won: ['Booked', b ? `Booking ${b.id} — documents, cost sheet and collections are in the booking file.` : 'Everything after the sale is in the booking file.', b ? 'bkView' : '', b ? b.id : '', 'Open booking'],
    Lost: ['Lost', (l.lostReason ? 'Reason: ' + l.lostReason + '. ' : '') + 'Reactivate only if the customer comes back.', '', '', ''] }[st];
  if (!N) return ''; return `<div class="card bknext" style="margin:0 0 12px"><div class="spread" style="gap:8px;flex-wrap:wrap"><div><div class="sm muted">Next step · ${e(lsl(st))}</div><b>${e(N[0])}</b></div>${N[2] ? `<button type="button" class="btn pri sm" data-act="${N[2]}" data-id="${e(N[3])}">${e(N[4])}</button>` : ''}</div>${N[1] ? `<p class="sm muted" style="margin:6px 0 0">${e(N[1])}</p>` : ''}</div>`; }
leadFile = (o => l => { let h = o(l); if (lStage(l) !== 'Negotiation') h = h.replace(/<button class="btn good" data-act="leadWon"[^>]*>[^<]*<\/button>/, ''); return leadNext(l) + h; })(leadFile);
(() => { const o = ACT15.leadWon; ACT15.leadWon = d => { const l = LEADOF(d.id); if (l && lStage(l) !== 'Negotiation') { toast(lStage(l) === 'New' ? `Call ${l.name} first — a lead is booked after the first contact` : `Move ${l.name} to Negotiation first (Log call / activity) — a lead is marked Won only from the Negotiation stage`); return; } return o(d); }; })();

/* ---------- 22b. Sales team list ↔ sign-ins: a person who signs in with a sales role must be on the team list (exact spelling),
   or no lead is assigned to them and a Sales Executive sees no leads. Drop-down lists shows who is missing; one click adds them. ---------- */
const CRM_TEAM_R = ['Sales Executive', 'Sales Manager'];
const nmKey = x => String(x || '').trim().replace(/\s+/g, ' ').toLowerCase();
function teamGap() { const T = new Set(col0('team').map(String)); return (S.users || []).filter(u => u.active && CRM_TEAM_R.includes(u.role) && u.name && (!(u.ents && u.ents.length) || u.ents.includes('INH')) && !T.has(u.name)).filter((u, i, A) => A.findIndex(x => x.name === u.name) === i); }
mstLists = (o => () => { const g = teamGap(); if (!g.length) return o(); const near = u => col0('team').find(t => nmKey(t) === nmKey(u.name));
  return card('Sales team and sign-ins', `<p class="sm" style="margin:0 0 8px">These people sign in with a sales role but are not on the <b>Sales team</b> list below, so leads cannot be assigned to them${g.some(u => u.role === 'Sales Executive') ? ' and a Sales Executive sees no leads' : ''}:</p><ul class="sm" style="margin:0 0 8px 18px">${g.map(u => `<li>${e(u.name)} · ${e(u.role)}${near(u) ? ` — on the list as “${e(near(u))}”, spelt differently` : ''}</li>`).join('')}</ul>` + (isAdm() ? `<button type="button" class="btn sm pri" data-act="teamAdd">Add to the Sales team</button>` : '<p class="sm muted" style="margin:0">The Director adds them.</p>')) + o(); })(mstLists);
ACT15.teamAdd = () => { if (!isAdm()) return; const g = teamGap(); if (!g.length) return; const rows = CM('team').map(r => r.slice()); let fixed = 0, added = 0;
  g.forEach(u => { const r = rows.find(x => nmKey(x[0]) === nmKey(u.name)); if (r) { const old = r[0]; r[0] = u.name; S.leads.forEach(l => { if (l.owner === old) l.owner = u.name; }); fixed++; } else { rows.push([u.name, u.role === 'Sales Manager' ? 'Sales Manager' : 'Pre-sales']); added++; } });
  S.crmCfg = S.crmCfg || {}; S.crmCfg.team = rows; log(`Sales team list: ${added ? added + ' sign-in user' + (added > 1 ? 's' : '') + ' added' : ''}${added && fixed ? ', ' : ''}${fixed ? fixed + ' name' + (fixed > 1 ? 's' : '') + ' spelt as on the sign-in' : ''}`, null, 'Sales');
  toast(`Sales team list updated: ${g.map(u => u.name).join(', ')}`); save(); rerender(); };

/* ---------- 23. booking file: the next step above the tabs; the stage checklist at the top of the Booking tab ---------- */
(() => { const o = ACT15.bkView; ACT15.bkView = d => { o(d); const b = BK(d.id); const dr = document.querySelector('.drawer .bd'); if (!b || !dr || b.cancel || dr.querySelector('.bkban')) return; const N = bkNeeds(b);
  const nx = N.items.filter(x => !x.ok), tabs = dr.querySelector('.tabs');
  const h = N.s > 5 ? '' : `<div class="bkban card" role="status" style="margin:0 0 10px;padding:10px 12px"><div class="spread" style="gap:8px;flex-wrap:wrap"><div><div class="sm muted">Stage ${N.s} of 5 · ${e(PST[N.s - 1])}${nx.length ? ' · ' + nx.length + ' to do' : ''}</div><b>${nx.length ? 'Next: ' + e(nx[0].t) : 'Ready to close stage ' + N.s}</b>${nx.length && nx[0].how ? `<div class="sm muted">${e(nx[0].how)}</div>` : ''}</div><div class="row" style="gap:6px">${nx.length ? nx[0].btn || '' : `<button type="button" class="btn pri sm" data-act="bkStageClose" data-id="${b.id}">Close stage ${N.s}</button>`}</div></div></div>`;
  if (h && (S.bkFileTab || 'sum') !== 'sum') { if (tabs) tabs.insertAdjacentHTML('beforebegin', h); else dr.insertAdjacentHTML('afterbegin', h); }
  const bn = dr.querySelector('.bknext'), dl = bn && bn.parentElement && bn.parentElement.querySelector(':scope > dl.kv'); if (bn && dl) { dl.before(bn); bn.style.margin = '0 0 12px'; } permHide(dr); }; })();

/* ---------- 24. navigation: Reports gets its own section; Masters keeps company-wide lists, a project's plans and sheets live in Projects ---------- */
(() => { const st = SALES_SECS.find(s => s[0] === 'set'); if (st) { st[2] = st[2].filter(t => t !== 'rep'); st[3] = 'Sales targets and the CRM masters: settings, drop-down lists, payment plan library and who does what.'; }
  if (!SALES_SECS.some(s => s[0] === 'rep')) SALES_SECS.splice(SALES_SECS.findIndex(s => s[0] === 'set'), 0, ['rep', 'Reports', ['rep'], 'Every Sales & CRM report: leads, visits, bookings, collections and ageing — on screen and as Excel.']); })();
mstTabs = (o => pid => o(pid).filter(t => t[0] !== 'pm' && t[0] !== 'cs').concat([['who', 'Who does what']]))(mstTabs);
mstTab = function (pid) { const T = mstTabs(pid); let t = S.mstSubTab; if (!T.some(x => x[0] === t)) t = T[0][0];
  const bar = `<div class="tabs" role="tablist" aria-label="Masters" style="margin:2px 0 14px">${T.map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === t}" class="${k === t ? 'on' : ''}" data-act="mstSub" data-v="${k}">${e(n)}</button>`).join('')}</div>`;
  const body = t === 'lib' ? mstLibCard() : t === 'set' ? mstSetCard() : t === 'who' ? permTab() : mstLists();
  const pr = pid && P(pid); const ptr = rule(`A project's <b>payment manner</b> and <b>cost sheets</b> are prepared in <b>Projects</b> — open the project, then Cost sheets or Payment manner.${pr ? ` <button type="button" class="btn sm" data-act="spjOpen" data-pid="${pid}">Open ${e(pr.short)} in Projects</button>` : ''}`);
  return mstRule() + ptr + bar + body; };
ACT15.salesGo = d => { if (d.v === 'mst' && d.pid && P(d.pid)) { ACT.spjOpen({ pid: d.pid }); S.spjTab = 'cs'; rerender(); return; } S.pf = d.pid; S.salesTab = d.v; location.hash = '#sales'; rerender(); };
/* Pre sales → Units is for selling: prices, unit details and cost sheets are changed in Projects (one place for each job) */
const UNIT_MGMT = /<button[^>]*data-act="(unitEdit|unitPrice|unitMore|csAssign1?|salesGo|unitCost)"[^>]*>[\s\S]*?<\/button>/g;
unitListCard = (o => pid => { const h = o(pid); if (!(route === 'sales' && S.salesTab === 'inv' && !S.spjOpen)) return h; const pr = P(pid);
  return rule(`Units are sold from here. Prices, unit details and cost sheets are changed in <b>Projects › ${e(pr ? pr.short : '')}</b>.${prjCan() && pr ? ` <button type="button" class="btn sm" data-act="spjOpen" data-pid="${pid}">Open in Projects</button>` : ''}`) + h.replace(UNIT_MGMT, ''); })(unitListCard);
(() => { const o = ACT15.unitView; ACT15.unitView = d => { o(d); if (!(route === 'sales' && S.salesTab === 'inv' && !S.spjOpen)) return; const dr = document.querySelector('.drawer .bd'); if (dr) dr.querySelectorAll('button[data-act]').forEach(b => { if (/^(unitEdit|unitPrice|unitMore|csAssign1?|salesGo|unitCost)$/.test(b.dataset.act)) b.remove(); }); }; })();

/* ---------- 25. brokerage: payable on booking → approved → paid by Accounts ---------- */
const brkFee = b => { const l = b.lead && LEADOF(b.lead); const br = l && l.broker && CL('crmBrokers').find(x => x.id === l.broker); return br ? { br, fee: Math.round(b.value * (+br.rate || +CSET().brokerage) / 100) } : null; };
const brkRec = bid => CL('crmBrkPay').find(x => x.bid === bid);
brkTab = (o => pid => { const B = S.bookings.filter(b => b.pid === pid && !b.cancel && bkSeen(b)).map(b => Object.assign({ b }, brkFee(b))).filter(x => x.br);
  const stOf = x => { const r = brkRec(x.b.id); return !r ? 'Payable' : r.st; };
  const act = x => { const r = brkRec(x.b.id), s = stOf(x); return s === 'Payable' || s === 'Returned' ? `<button type="button" class="btn sm" data-act="brkReq" data-id="${x.b.id}">Send for approval</button>` : s === 'Pending approval' ? pill('With the ' + apRoleOf(r.ap), 'warn') : s === 'Approved' ? `<button type="button" class="btn sm pri" data-act="brkPay" data-id="${x.b.id}">Mark paid</button>` : s === 'Paid' ? `<span class="sm">Paid ${fds(r.paid.date)} · ${e(r.paid.mode)}${r.paid.ref ? ' ' + e(r.paid.ref) : ''}</span>` : ''; };
  const tb = table([{ t: 'Booking', f: x => `<b>${e(x.b.unit)}</b> · ${e(x.b.cust)}<div class="sm muted">${code(x.b.id)} · ${fds(x.b.date)}${x.b.agr ? ' · agreement ' + fds(x.b.agr) : ' · no agreement yet'}</div>` }, { t: 'Broker', f: x => e(x.br.name) }, { t: 'Brokerage', num: 1, f: x => `<b>${inr(x.fee)}</b><div class="sm muted">@ ${+x.br.rate || +CSET().brokerage}%</div>` }, { t: 'Status', f: x => { const s = stOf(x); return pill(s, s === 'Paid' ? 'good' : s === 'Approved' ? 'info' : s === 'Returned' ? 'bad' : 'warn'); } }, { t: '', f: act }], B, { empty: 'No booking from a broker yet.' });
  return o(pid) + card('Brokerage payments', tb + `<p class="sm muted" style="margin:8px 0 0">Brokerage is sent for approval (${e(apRoleTxt('crmbrk'))}), then paid by Accounts. Each payment is recorded once.</p>`); })(brkTab);
ACT15.brkReq = d => { const b = BK(d.id); const x = b && brkFee(b); if (!x) return; const r0 = brkRec(b.id); if (r0 && !/Returned/.test(r0.st)) { toast('Brokerage for ' + b.unit + ' is already ' + r0.st.toLowerCase()); return; }
  const r = r0 || { id: crmId('crmBrkPay', 'BP-'), bid: b.id, pid: b.pid, broker: x.br.id }; Object.assign(r, { amt: x.fee, st: 'Pending approval', by: meName(), at: tsNow() }); r.ap = newApproval({ kind: 'crmbrk', ref: r.id, pid: b.pid, amt: x.fee, t: `Brokerage ${inr(x.fee)} to ${x.br.name} for ${b.unit} (${b.cust}) — booking ${b.id}` }); if (!r0) CW('crmBrkPay').push(r);
  log(`${r.id}: brokerage ${inr(x.fee)} for ${b.unit} sent for approval`, b.pid, 'Sales'); toast('Sent to the ' + apRoleOf(r.ap) + ' for approval'); rerender(); };
ACT15.brkPay = d => { const b = BK(d.id), r = brkRec(d.id); if (!b || !r || r.st !== 'Approved') { toast('The brokerage is approved first'); return; } const M = bkModes().filter(m => !/cash/i.test(m));
  modal('Brokerage paid · ' + e(b.unit), `<p>${e((CL('crmBrokers').find(x => x.id === r.broker) || {}).name || '')} · <b>${inr(r.amt)}</b></p>` + fields([{ k: 'date', l: 'Payment date*', type: 'date', req: 1, v: TODAY, max: TODAY }, { k: 'mode', l: 'Mode*', type: 'select', o: M, v: M[0] }, { k: 'ref', l: 'UTR / cheque no.*', req: 1, v: '' }, { k: 'tds', l: 'TDS deducted (₹)', type: 'number', v: '', min: 0 }]), f => {
    if (!f.date || f.date > TODAY) { toast('The payment date cannot be in the future'); return false; } if (!String(f.ref || '').trim()) { toast('Enter the UTR or cheque number'); return false; } if (+f.tds > r.amt) { toast('TDS cannot be more than the brokerage'); return false; }
    r.st = 'Paid'; r.paid = { date: f.date, mode: f.mode, ref: f.ref.trim().toUpperCase(), tds: +f.tds || 0, by: meName(), at: tsNow() }; log(`${r.id}: brokerage ${inr(r.amt)} paid (${f.mode} ${r.paid.ref})`, b.pid, 'Sales'); }, 'Save'); };
DECIDE_HOOKS.push((a, ok) => { if (a.kind !== 'crmbrk') return; const r = CL('crmBrkPay').find(x => x.id === a.ref); if (r) { r.st = ok ? 'Approved' : 'Returned'; r.dec = { by: meName(), at: tsNow() }; } });

/* ---------- 26. alerts: agreement late, cost sheet not finalised, brokerage to pay ---------- */
ALERT_HOOKS.push(add => { if (!S.bookings || !S.units) return; crmPids().forEach(p => { if (!entOk(p) || p.ent !== 'INH') return; const pid = p.id, st = CSET(), B = S.bookings.filter(b => b.pid === pid && !b.cancel && bkSeen(b));
  const late = B.filter(b => !b.agr && diff(b.date, TODAY) > +st.agrDays); if (late.length) add('high', pid, `${late.length} booking${late.length > 1 ? 's' : ''} without a registered agreement after ${st.agrDays} days: ${late.slice(0, 3).map(b => b.unit).join(', ')}${late.length > 3 ? '…' : ''}`, `Agreement to Sell within ${st.agrDays} days of booking (Settings)`, 'Sales Manager', 'D-34');
  const cw = B.filter(b => !(b.cs && b.cs.fin) && diff(b.date, TODAY) >= 2); if (cw.length) add('medium', pid, `${cw.length} booking cost sheet${cw.length > 1 ? 's' : ''} not finalised: ${cw.slice(0, 3).map(b => b.unit).join(', ')}${cw.length > 3 ? '…' : ''}`, 'Prepared → checked → finalised soon after booking', 'Sales Manager', 'D-34');
  const bp = CL('crmBrkPay').filter(r => r.pid === pid && r.st === 'Approved' && bkSeen(BK(r.bid))).length; if (bp) add('medium', pid, `${bp} approved brokerage payment${bp > 1 ? 's' : ''} to make`, 'Pay approved brokerage and record the UTR', 'Accounts', 'D-36'); }); });

/* ---------- 27. Nurture leads with no response: Lost automatically after the set days (0 = never; leads that visited are left alone) ---------- */
function nurtureSweep() { const n = +CSET().nurtureAuto; if (!(n > 0) || !crmMgr() || !S.leads) return; const k = 'pm-nurture-' + TODAY; try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch (x) { /* runs again next time */ }
  const Lst = S.leads.filter(l => lStage(l) === 'Nurture' && !l.lostReq && !lReached(l, 'Visited')); let c = 0;
  Lst.forEach(l => { const h = (l.hist || []).filter(x => x.st === 'Nurture').slice(-1)[0]; const since = h ? String(h.at).slice(0, 10) : l.date; const last = CL('crmActs').filter(a => a.lead === l.id && a.type !== 'Stage' && a.conn).map(a => String(a.at).slice(0, 10)).sort().slice(-1)[0];
    const from = last && last > since ? last : since; if (from && diff(from, TODAY) > n) { lostApply(l, (CM('lost').find(x => /no response/i.test(x[0])) || ['No response'])[0], `marked Lost automatically — no response for ${n} days in Nurture (Settings)`); c++; } });
  if (c) { log(`${c} Nurture lead${c > 1 ? 's' : ''} marked Lost automatically (no response for ${n} days)`, null, 'Sales'); save(); } }
(() => { const o = V.sales; if (typeof o === 'function') V.sales = () => { try { nurtureSweep(); } catch (x) { /* never block the page */ } return o(); }; })();

/* ---------- 28. the new lists are read where they are used ---------- */
crCatsSync();
(() => { const o = ACT15.reqNew; ACT15.reqNew = d => { crCatsSync(); return o(d); }; })();

/* last: buttons are checked against "Who does what" (after every replacement above) */
permWrap();
