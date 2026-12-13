/* ================= Usability scores, round 2 (owner: "Do all four", 13 Dec 2026) =================
   A. Learnability — SOP codes explained, help on jargon, a first-day tour per role, what to do first on empty pages
   B. Forms — messages under each field instead of the browser's pop-ups, required fields marked, jump to the first problem
   C. Navigation — every tab has its own link (Back / bookmarks / sharing work), recently opened pages, Ctrl+K search
   (D. Figures — the automatic consistency check is tools/figures.js, run before every release.) */

/* ---------- A1. SOP form codes: small, explained on hover, open the form's page on click ---------- */
const uxSopDoc = c => (typeof SOP !== 'undefined' && SOP.docs || []).find(d => d.code === c);
function uxSopCodes(root) {
  root.querySelectorAll('.code:not([data-uxs])').forEach(el => {
    el.dataset.uxs = '1'; const cs = (el.textContent.match(/\bD-\d\d\b/g) || []).filter(uxSopDoc); if (!cs.length) return;
    if (el.closest('a,button')) { if (!el.title) el.title = cs.map(c => c + ' — ' + uxSopDoc(c).name).join('; '); return; }
    const d = uxSopDoc(cs[0]); el.classList.add('uxsop'); el.setAttribute('role', 'button'); el.tabIndex = 0; el.dataset.sop = cs[0];
    el.title = `SOP form ${cs.map(c => c + ' — ' + uxSopDoc(c).name).join('; ')}. Click to see what it is, who keeps it and when.`;
    el.setAttribute('aria-label', `SOP form ${cs[0]}, ${d.name}. Open its description.`);
  });
}
document.addEventListener('click', ev => { const el = ev.target.closest && ev.target.closest('.uxsop[data-sop]'); if (!el) return; ev.preventDefault(); ev.stopPropagation(); docDrawer(el.dataset.sop); }, true);
document.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('.uxsop[data-sop], .uxterm')) { ev.preventDefault(); ev.target.click(); } });

/* ---------- A2. Jargon: a dotted underline on the first use of a term on the page; a tap explains it in plain words ---------- */
const UX_TERMS = [
  ['WBS', 'Work breakdown structure', 'The project split into parts and activities. Progress, plans and bills are all measured against it.'],
  ['DPR', 'Daily progress report', 'What was done on site today: work done, labour, material used, problems and tomorrow\'s plan.'],
  ['BOQ', 'Bill of quantities', 'The list of items, quantities and rates the contract is priced on.'],
  ['GRN', 'Goods received note', 'The record that material arrived at site, checked against the purchase order.'],
  ['RFQ', 'Request for quotation', 'Asking vendors for their prices before buying.'],
  ['PO', 'Purchase order', 'The order sent to a vendor, with quantity, rate and delivery terms.'],
  ['Indent', 'Indent', 'A site\'s request for material, before it is bought.'],
  ['RA bill', 'Running account bill', 'A part bill to the client for the work done so far.'],
  ['Measurement Book', 'Measurement book (MB)', 'Quantities of work actually done, measured on site and checked before they are billed.'],
  ['MB', 'Measurement book', 'Quantities of work actually done, measured on site and checked before they are billed.'],
  ['NCR', 'Non-conformance report', 'A record of work that does not meet the specification, and how it will be put right.'],
  ['Non-Conformance', 'Non-conformance', 'Work that does not meet the specification; it is recorded and put right.'],
  ['RFI', 'Request for information', 'A technical question to the designer or client, with the answer recorded.'],
  ['MIS', 'Management information summary', 'The monthly report for management: progress, money, safety and quality.'],
  ['KRA', 'Key result areas', 'The targets each person is measured on.'],
  ['DLP', 'Defect liability period', 'After handover, the contractor must fix defects for this period.'],
  ['Retention', 'Retention', 'Part of each bill the client holds back until the defect liability period ends.'],
  ['Variation', 'Variation', 'An approved change to the contract\'s scope, quantity or rate.'],
  ['Baseline', 'Baseline', 'The approved plan or budget. It changes only through a revision, so the history is kept.'],
  ['Look-ahead', 'Look-ahead plan', 'A short plan of the next two weeks\' work, so material and labour are ready in time.'],
  ['Hindrance', 'Hindrance', 'Something that stops work on site and is not the contractor\'s fault — late drawings, payments, weather.'],
  ['Pour card', 'Pour card', 'The checklist signed before concrete is poured.'],
  ['Snag', 'Snag', 'A small defect found before handover that must be fixed.'],
  ['FAC', 'Forecast at completion', 'What the project is expected to cost in the end: spent so far plus what is still to come.'],
  ['Escalation', 'Escalation', 'A problem raised to a higher level because it is late or serious.'],
  ['Comparative', 'Comparative statement', 'A table comparing vendors\' quotes, landed cost with GST, to choose the best one.'],
  ['CLP', 'Construction-linked plan', 'The buyer pays in stages as construction reaches each milestone.'],
  ['RERA', 'RERA', 'The real-estate regulator. Until the agreement to sell is registered, only up to the allowed share of the price may be collected.'],
  ['Super built-up', 'Super built-up area', 'The carpet area plus a share of the walls and common areas.'],
  ['Carpet', 'Carpet area', 'The usable floor area inside the walls of the unit.'],
  ['Demand letter', 'Demand letter', 'The letter asking the buyer to pay the next stage.'],
  ['Ageing', 'Ageing', 'How long amounts have been overdue, in bands such as 0–30 and 31–60 days.'],
  ['Brokerage', 'Brokerage', 'The commission paid to a broker for a booking.'],
  ['CNR', 'Call not received', 'The lead did not answer the call.'],
  ['Nurture', 'Nurture', 'A lead not ready to buy now, kept for follow-up later.'],
  ['Cost sheet', 'Cost sheet', 'What the buyer pays, item by item: price, charges, GST, stamp duty and registration.'],
  ['Payment plan', 'Payment plan', 'The stages at which the buyer pays, and how much at each.'],
  ['Allotment', 'Allotment letter', 'The letter confirming the unit to the buyer after booking.'],
];
const UX_TERM_RE = UX_TERMS.map(([t]) => [t, new RegExp('(^|[^A-Za-z0-9-])(' + t.replace(/[-/]/g, m => '\\' + m) + (/^[A-Z]{2,4}$/.test(t) ? ')(?![A-Za-z0-9-])' : 's?)(?![A-Za-z0-9])'), /^[A-Z]{2,4}$/.test(t) ? '' : 'i')]);
function uxTerms(root) {
  const seen = new Set([...root.querySelectorAll('.uxterm')].map(x => x.dataset.term));
  const els = root.querySelectorAll('h1, h2, h3, th, .kpi .l, .ct, label, .tile-l, .dt-l');
  for (const el of els) {
    if (el.closest('a, button, select, option, .uxterm, .lx, [contenteditable]')) continue;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const nodes = []; let n; while ((n = walk.nextNode())) nodes.push(n);
    for (const tn of nodes) {
      if (tn.parentNode.closest('a, button, select, .uxterm, .code, input, textarea')) continue;
      for (const [t, re] of UX_TERM_RE) {
        if (seen.has(t)) continue; const m = re.exec(tn.nodeValue); if (!m) continue;
        const at = m.index + m[1].length, w = m[2]; const after = tn.splitText(at); after.nodeValue = after.nodeValue.slice(w.length);
        const sp = document.createElement('span'); sp.className = 'uxterm'; sp.dataset.term = t; sp.tabIndex = 0; sp.setAttribute('role', 'button'); sp.setAttribute('aria-label', w + ' — what does this mean?'); sp.textContent = w;
        tn.parentNode.insertBefore(sp, after); seen.add(t); break; // one term per text piece; the rest of the text is looked at on the next render
      }
    }
  }
}
function uxTipClose() { const t = document.getElementById('uxtip'); if (t) t.remove(); }
document.addEventListener('click', ev => {
  const el = ev.target.closest && ev.target.closest('.uxterm'); if (!el) { if (!(ev.target.closest && ev.target.closest('#uxtip'))) uxTipClose(); return; }
  ev.preventDefault(); ev.stopPropagation(); const T = UX_TERMS.find(x => x[0] === el.dataset.term); if (!T) return;
  const was = document.getElementById('uxtip'); if (was && was.dataset.term === T[0]) { uxTipClose(); return; } uxTipClose();
  const tip = document.createElement('div'); tip.id = 'uxtip'; tip.dataset.term = T[0]; tip.setAttribute('role', 'tooltip');
  tip.innerHTML = `<b>${e(T[1])}</b><p>${e(T[2])}</p>`; document.body.appendChild(tip);
  if (!matchMedia(PHONE_MQ).matches) { const r = el.getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px'; tip.style.top = (r.bottom + 8 + scrollY) + 'px'; }
}, true);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') uxTipClose(); });
window.addEventListener('hashchange', uxTipClose);

/* ---------- A3. Empty pages say what to do first ---------- */
const UX_EMPTY = {
  diary: 'To start, fill in today\'s DPR with “+ New DPR” at the end of the site day.', labour: 'To start, record today\'s labour from the DPR or “+ Add”.',
  procurement: 'To start, raise an indent for the material the site needs; it then goes for approval and purchase.', quality: 'To start, add an inspection or a test from the buttons at the top.',
  safety: 'To start, record the day\'s toolbox talk or an observation from the buttons at the top.', changes: 'To start, raise a change request when the client or site asks for a change.',
  billing: 'To start, prepare the RA bill from verified work (Work verification → Measurement Book).', mb: 'Work done in DPRs appears here for checking before billing.',
  tasks: 'To start, add a task with “+ New task” and assign it to a person.', approvals: 'Nothing is waiting for you. New requests appear here as soon as they are raised.',
  cost: 'Costs appear here once the budget is set and purchases or bills are recorded.', handover: 'Snags and handover documents are added when a project nears completion.',
  precon: 'To start, add an enquiry with “+ New enquiry”.', schedule: 'To start, create the schedule from the project\'s WBS.', documents: 'Documents appear here as forms are filled in.',
};
function uxEmpty(root) {
  const h = UX_EMPTY[route]; if (!h) return;
  const el = [...root.querySelectorAll('.empty')].find(x => /^Nothing recorded/.test(x.textContent) && !x.querySelector('.uxeh')); if (el) el.insertAdjacentHTML('beforeend', `<span class="uxeh">${e(h)}</span>`);
}

/* ---------- A4. A first-day tour for each role (once per person per device on the company server; any time from the menu) ---------- */
const UX_TOUR = {
  'Site Engineer': [['Your day starts on Today', 'The first page lists what is waiting for you: DPRs to fill, material to receive, tasks due.', 'dashboard'], ['Fill the DPR every evening', 'Site diary → “+ New DPR”: work done against the WBS, labour, material used, problems and tomorrow\'s plan. A half-filled DPR is kept as a draft on this phone.', 'diary'], ['Ask for material early', 'Procurement → raise an indent; you see it move through approval, purchase and delivery (GRN).', 'procurement'], ['Your tasks', 'Tasks assigned to you, with due dates. Mark them done when finished.', 'tasks']],
  'MD': [['Start with the dashboard', 'Each tile opens the details behind its number, project by project.', 'dashboard'], ['Approvals wait in one inbox', 'Approve or return with a reason. Large amounts ask for a written reason, recorded in the activity log.', 'approvals'], ['Problems come to you', 'Alerts & escalations list what is late or over budget, the most serious first.', 'alerts'], ['Money', 'Cost control shows budget against actual and the forecast margin; Billing shows what is billed and collected.', 'cost']],
  'Sales Executive': [['My work comes first', 'Calls to make, visits to report and documents to collect — the most urgent first.', 'sales'], ['Call new leads within the first-call time', 'Late first calls show in the bell and, if you switch them on, on your phone.', 'sales'], ['Every open lead needs a next step', 'After each call, log the outcome and set the next follow-up date.', 'sales']],
  'Sales Manager': [['My work and the team', 'Your own calls plus your team\'s late leads and items waiting for your approval.', 'sales'], ['Sales dashboard', 'Leads, conversions, cost per lead and spend against budget, for any period.', 'sales'], ['Approvals', 'Discounts, cost sheets and requests within your limit come to you.', 'approvals']],
  'Accounts': [['My work', 'Receipts to record and check, demands to raise and brokerage to pay.', 'sales'], ['Billing & collections', 'Client bills, contractor bills and what is overdue.', 'billing'], ['Approvals', 'Items that need Accounts to check before they go on.', 'approvals']],
};
const UX_TOUR_DEF = [['Your work is at the top of the menu', 'The pages you use most are listed first. “Show full menu” at the bottom shows everything.', 'dashboard'], ['Approvals', 'Anything waiting for you appears here and in the bell at the top.', 'approvals'], ['Need help?', 'Words with a dotted underline explain themselves when tapped. Grey codes like D-08 open the SOP form they come from. The ✦ button answers questions about the SOPs and your data.', null]];
const uxTourKey = () => 'pm-tour:' + ((typeof SYNC !== 'undefined' && SYNC.me && SYNC.me.id) || S.uid || S.role);
function uxTour(i = 0) {
  const T = UX_TOUR[S.role] || UX_TOUR_DEF, s = T[i]; if (!s) return; try { localStorage.setItem(uxTourKey(), '1'); } catch (x) { /* private mode */ }
  const last = i === T.length - 1;
  modal(`Getting started · ${i + 1} of ${T.length}`, `<div class="uxtour"><div class="uxtdots">${T.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div><h3>${e(s[0])}</h3><p>${e(s[1])}</p>${s[2] && canSee(s[2]) ? `<button type="button" class="btn sm" data-act="uxTourGo" data-r="${s[2]}">Show me this page</button>` : ''}${i ? `<div class="uxtnav"><button type="button" class="btn" data-act="uxTourStep" data-i="${i - 1}">‹ Previous</button></div>` : ''}</div>`,
    last ? () => { toast('You can take the tour again from the bottom of the menu.'); } : () => { setTimeout(() => uxTour(i + 1), 0); }, last ? 'Finish' : 'Next ›');
  const f = [...document.querySelectorAll('#mform')].pop(), c = f && [...f.querySelectorAll('footer button, footer .btn')].find(b => /^cancel$/i.test(b.textContent.trim())); if (c && !last) c.textContent = 'Skip the tour'; else if (c) c.remove();
}
Object.assign(ACT15, { uxTour: () => uxTour(0), uxTourStep: d => { closeOv(); uxTour(+d.i); }, uxTourGo: d => { closeOv(); location.hash = '#' + d.r; } });
function uxTourAuto() {
  if (typeof SYNC === 'undefined' || SYNC.mode !== 'server' || !SYNC.me || !SYNC.ready || document.querySelector('.scrim')) return;
  try { if (localStorage.getItem(uxTourKey())) return; } catch (x) { return; }
  setTimeout(() => { if (!document.querySelector('.scrim')) uxTour(0); }, 600);
}

/* after every render: explain codes and terms, empty-page hints, menu link to the tour */
function uxLearn() {
  const w = document.getElementById('work'); if (!w) return;
  try { uxSopCodes(w); uxTerms(w); uxEmpty(w); } catch (x) { /* never stop the page for help text */ }
  const ft = document.querySelector('.uxnavft'); if (ft && !ft.querySelector('[data-act=uxTour]')) ft.insertAdjacentHTML('beforeend', '<button type="button" class="btn sm" data-act="uxTour">Take the tour</button>');
}

/* ---------- B. Forms: a plain message under each field instead of the browser's pop-up; required fields marked ---------- */
const uxDate = v => { const d = new Date(v + 'T00:00'); return isNaN(d) ? v : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
function uxMsg(el) {
  const v = el.validity, t = (el.type || '').toLowerCase(), lim = x => t === 'date' ? uxDate(x) : x;
  if (v.valueMissing) return el.tagName === 'SELECT' ? 'Choose one.' : t === 'checkbox' ? 'Tick this to continue.' : t === 'file' ? 'Attach a file.' : 'Fill this in.';
  if (v.badInput) return t === 'date' ? 'Enter a full date.' : 'Enter a number.';
  if (v.typeMismatch) return t === 'email' ? 'Enter an email like name@company.com.' : t === 'url' ? 'Enter a web address starting with https://' : 'Check the format.';
  if (v.rangeUnderflow) return t === 'date' ? `Choose ${lim(el.min)} or later.` : `Must be ${el.min} or more.`;
  if (v.rangeOverflow) return t === 'date' ? `Choose ${lim(el.max)} or earlier.` : `Must be ${el.max} or less.`;
  if (v.stepMismatch) return el.step === '1' ? 'Use a whole number.' : 'Check the number.';
  if (v.tooShort) return `At least ${el.minLength} characters.`;
  if (v.tooLong) return `At most ${el.maxLength} characters.`;
  if (v.patternMismatch) return el.title || 'Check the format.';
  return el.validationMessage || 'Check this.';
}
const uxSpot = el => el.closest('.lxin, .pwrow, .row') && el.closest('.f, .lcard') ? (el.closest('.pwrow') || el.closest('.lxin') || el) : el;
function uxShow(el) {
  const msg = uxMsg(el); let m = el.uxMsgEl; if (!m || !m.isConnected) { m = document.createElement('div'); m.className = 'uxfm'; m.id = 'uxfm-' + Math.random().toString(36).slice(2, 9); uxSpot(el).insertAdjacentElement('afterend', m); el.uxMsgEl = m; }
  m.textContent = msg; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', m.id); el.classList.add('uxinv');
}
function uxClear(el) { if (el.uxMsgEl) { el.uxMsgEl.remove(); el.uxMsgEl = null; } el.removeAttribute('aria-invalid'); el.classList.remove('uxinv'); }
const uxCtrls = f => [...f.elements].filter(el => el.willValidate && !el.disabled);
document.addEventListener('submit', ev => {
  const f = ev.target; if (!(f instanceof HTMLFormElement)) return;
  if (ev.submitter && f.id === 'mform' && !ev.submitter.closest('footer')) return; // a button inside the body of a pop-up never submits it
  const bad = uxCtrls(f).filter(el => !el.checkValidity()); uxCtrls(f).forEach(el => { if (el.validity.valid) uxClear(el); });
  if (!bad.length) { const s = f.querySelector('.uxfsum'); if (s) s.remove(); return; }
  ev.preventDefault(); ev.stopImmediatePropagation(); bad.forEach(uxShow);
  if (bad.length > 1 && f.id === 'mform') { let s = f.querySelector('.uxfsum'); if (!s) { s = document.createElement('div'); s.className = 'uxfsum'; s.setAttribute('role', 'alert'); const bd = f.querySelector('.bd') || f; bd.insertAdjacentElement('afterbegin', s); } s.textContent = `${bad.length} fields need attention — they are marked below.`; }
  const first = bad[0]; let p = first.closest('details'); while (p) { p.open = true; p = p.parentElement && p.parentElement.closest('details'); }
  const fold = first.closest('[hidden]'); if (fold) fold.hidden = false;
  first.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => { try { first.focus({ preventScroll: true }); } catch (x) { first.focus(); } }, 0);
}, true);
['input', 'change'].forEach(t => document.addEventListener(t, ev => { const el = ev.target; if (el && el.getAttribute && el.getAttribute('aria-invalid') === 'true') { if (el.checkValidity()) { uxClear(el); const f = el.form, s = f && f.querySelector('.uxfsum'); if (s) { const n = f.querySelectorAll('[aria-invalid=true]').length; if (n < 2) s.remove(); else s.textContent = `${n} fields need attention — they are marked below.`; } } else uxShow(el); } }, true));
/* every form uses these messages (novalidate), and labels of required fields get a mark */
function uxFormPrep(root) {
  (root.matches && root.matches('form') ? [root] : [...root.querySelectorAll('form')]).forEach(f => { if (!f.noValidate) f.noValidate = true; });
  root.querySelectorAll('input[required], select[required], textarea[required]').forEach(el => {
    const lb = (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || (el.closest('.f') && el.closest('.f').querySelector('label')); if (lb && !lb.classList.contains('uxreq')) { lb.classList.add('uxreq'); if (!lb.querySelector('.uxrq') && !/(\*|\(mandatory\))\s*$/i.test(lb.textContent)) lb.insertAdjacentHTML('beforeend', '<span class="uxrq" aria-hidden="true"> *</span>'); el.setAttribute('aria-required', 'true'); }
  });
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.tagName === 'FORM' || n.querySelector && n.querySelector('form, [required]'))) uxFormPrep(n); }).observe(document.documentElement, { childList: true, subtree: true });

/* ---------- C. Navigation: each tab has its own link; Back goes to the previous tab; recently opened pages; Ctrl+K ---------- */
const UX_KEY_RE = /^[A-Za-z][A-Za-z0-9]{0,30}(Tab2?|Sec)$/;
let UX_RK = {}; try { UX_RK = JSON.parse(localStorage.getItem('pm-routekeys') || '{}') || {}; } catch (x) { UX_RK = {}; }
const uxBase = () => (location.hash || '#dashboard').replace(/^#/, '').split('?')[0];
const uxTabSnap = () => Object.fromEntries(Object.keys(S).filter(k => UX_KEY_RE.test(k)).map(k => [k, S[k]]));
function uxUrl(r, vals) {
  if (r === 'sales' || /^sales\//.test(r)) return null; // Sales keeps its own #sales/<tab> links
  const V_ = vals || S, ks = (UX_RK[r] || []).filter(k => V_[k] != null && V_[k] !== '' && typeof V_[k] !== 'object');
  return '#' + r + (ks.length ? '?' + ks.map(k => k + '=' + encodeURIComponent(V_[k])).join('&') : '');
}
let uxPop = false; window.addEventListener('popstate', () => { uxPop = true; });
parseRoute = (orig => function () {
  const h = location.hash || ''; const m = /^#([^?]+)\?(.+)$/.exec(h);
  if (m) {
    const got = {}; m[2].split('&').forEach(kv => { const [k, v] = kv.split('='); if (UX_KEY_RE.test(k || '') && v != null) { let s = ''; try { s = decodeURIComponent(v); } catch (x) { return; } if (!/^[\w .:-]{1,40}$/.test(s)) return; /* tab names only — nothing a link could use to inject text */ got[k] = /^-?\d+$/.test(s) && typeof S[k] === 'number' ? +s : s; } });
    if (uxPop) (UX_RK[m[1]] || []).forEach(k => { if (!(k in got)) delete S[k]; });
    Object.assign(S, got); UX_RK[m[1]] = [...new Set([...(UX_RK[m[1]] || []), ...Object.keys(got)])];
    try { history.replaceState(history.state, '', '#' + m[1]); } catch (x) { /* old browser */ }
  } else if (uxPop) { (UX_RK[uxBase()] || []).forEach(k => { delete S[k]; }); }
  uxPop = false; return orig.apply(this, arguments);
})(parseRoute);
/* a click that changes a tab on the same page: remember which keys belong to the page and add a history step */
let uxPre = null;
document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('[data-act], [data-bind]')) uxPre = { r: uxBase(), t: uxTabSnap() }; }, true);
document.addEventListener('change', ev => { if (ev.target && ev.target.dataset && ev.target.dataset.bind && UX_KEY_RE.test(ev.target.dataset.bind)) uxPre = uxPre || { r: uxBase(), t: Object.assign(uxTabSnap(), { [ev.target.dataset.bind]: undefined }) }; }, true);
function uxAfterAct() {
  if (!uxPre) return; const pre = uxPre; uxPre = null; if (uxBase() !== pre.r) return;
  const now = uxTabSnap(), ch = Object.keys(now).filter(k => now[k] !== pre.t[k] && typeof now[k] !== 'object'); if (!ch.length || pre.r === 'sales') return;
  UX_RK[pre.r] = [...new Set([...(UX_RK[pre.r] || []), ...ch])]; try { localStorage.setItem('pm-routekeys', JSON.stringify(UX_RK)); } catch (x) { /* private mode */ }
  const before = uxUrl(pre.r, pre.t), u = uxUrl(pre.r); if (!u || u === before) return;
  /* the redraw may already have rewritten this step's link to the new tab: put the old tab back on it, then add a step for the new one */
  try { history.replaceState(history.state, '', before); history.pushState(null, '', u); } catch (x) { /* old browser */ }
}
['click', 'change'].forEach(t => document.addEventListener(t, () => setTimeout(uxAfterAct, 0)));
/* recently opened pages (per browser and account) */
const uxRecKey = () => 'pm-recent:' + (S.ent || '') + ':' + (S.uid || S.role || '');
function uxRecNote() {
  const h1 = document.querySelector('#work h1'); if (!h1 || !S.ent) return; const tab = document.querySelector('#work .tabs .on, #work [role=tab][aria-selected=true], #work .ptabs .on');
  const t = h1.childNodes[0] ? h1.childNodes[0].textContent.trim() || h1.textContent.trim() : h1.textContent.trim(); const sub = tab && tab.textContent.trim().replace(/\s*\d+$/, '');
  const u = location.hash || '#dashboard'; let L = []; try { L = JSON.parse(localStorage.getItem(uxRecKey()) || '[]'); } catch (x) { L = []; }
  L = [{ u, t: t.slice(0, 60), s: sub && sub !== t ? sub.slice(0, 50) : '' }].concat(L.filter(x => x.u !== u && x.t !== t.slice(0, 60))).slice(0, 8); try { localStorage.setItem(uxRecKey(), JSON.stringify(L)); } catch (x) { /* private mode */ }
}
function uxRecShow(inp) {
  const r = inp.parentNode.querySelector('.gsr'); if (!r || inp.value.trim()) return; let L = []; try { L = JSON.parse(localStorage.getItem(uxRecKey()) || '[]'); } catch (x) { L = []; }
  L = L.filter(x => x.u !== (location.hash || '#dashboard')).slice(0, 6); if (!L.length) return;
  r.innerHTML = '<div class="gsh">Recently opened</div>' + L.map((x, i) => `<a href="${e(x.u)}" class="${i ? '' : 'on'}"><b>${e(x.t)}</b><small>${e(x.s || 'Page')}</small></a>`).join(''); r.hidden = false;
}
document.addEventListener('focusin', ev => { if (ev.target.id === 'gsq') uxRecShow(ev.target); });
document.addEventListener('input', ev => { if (ev.target.id === 'gsq' && !ev.target.value.trim()) uxRecShow(ev.target); });
document.addEventListener('keydown', ev => {
  if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'k' || ev.key === 'K')) { const g = document.getElementById('gsq'); if (g && g.offsetParent) { ev.preventDefault(); g.focus(); g.select(); } return; }
  if (ev.target.id !== 'gsq') return; const r = ev.target.parentNode.querySelector('.gsr'); if (!r || r.hidden) return; const A = [...r.querySelectorAll('a')]; if (!A.length) return;
  let i = A.findIndex(a => a.classList.contains('on'));
  if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); i = ev.key === 'ArrowDown' ? (i + 1) % A.length : (i - 1 + A.length) % A.length; A.forEach((a, j) => a.classList.toggle('on', j === i)); A[i].scrollIntoView({ block: 'nearest' }); return; }
  if (ev.key === 'Enter') { ev.preventDefault(); ev.stopImmediatePropagation(); (A[i] || A[0]).click(); r.hidden = true; ev.target.blur(); }
  if (ev.key === 'Escape') { r.hidden = true; ev.target.blur(); }
}, true);

/* after every render */
render = (orig => function () {
  const r = orig.apply(this, arguments);
  try { uxLearn(); uxFormPrep(document.getElementById('work') || document.body); } catch (x) { /* never stop the page */ }
  try { const b = uxBase(), u = uxUrl(b); if (u && u !== location.hash && route !== 'sales' && document.getElementById('app') && !document.getElementById('app').hidden) history.replaceState(history.state, '', u); uxRecNote(); } catch (x) { /* never stop the page */ }
  uxTourAuto(); return r;
})(render);
