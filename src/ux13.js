/* ================= Construction screens — UI/UX pass, phase 0 (owner: "Yes, do all the phases", 14 Dec 2026) =================
   From the review "Construction modules UX review" (every module except Sales & CRM, which has its own pass in crm9.js).
   - The page title is the menu name (11 pages were titled differently, so people were not sure they had landed right).
   - One plain sentence under the title; the SOP wording, codes and rules move under "How this works".
   - One orange button per page. Other orange buttons look plain (class dm — they keep .pri, so code that looks for them still
     works); a chosen option in a group (Light / Dark …) is shown dark, never orange.
   - A button repeated lower on the page with the same action as one in the page header is hidden.
   - The dashboard's main button follows the role: MD, PMC and Sales Manager "Review approvals", Accounts "Record receipt",
     everyone else "+ DPR".
   - Safety: "+ Daily safety report" is the main button; "+ Incident report" is a red outline button.
   - An enquiry link opened while signed in to Vardan shows a message (enquiries belong to Matri Globe).
   Body class u13 = every page except the Sales page of Vardan (w9). Loaded after proc7.js, before lang.js. */

const U13_OLD = { dashboard: 'Portfolio overview', approvals: 'Approvals inbox', status: 'Project status board', schedule: 'Planning & schedule', procurement: 'Procurement & site stores', labour: 'Labour & work allotment', quality: 'Quality control', safety: 'Safety management', changes: 'Changes, RFIs & drawings', mb: 'Verification & Measurement Book', handover: 'Completion, handover & DLP' };
/* one plain sentence per page; the old intro (codes and rules) goes under "How this works" */
const U13_INTRO = {
  approvals: 'Everything waiting for a decision. Open an item, then approve it or return it with a remark.',
  alerts: 'What is late or needs attention, and who should act on each.',
  status: 'Every project rated on track, at risk or critical from the latest site records.',
  activity: 'Every entry and change, with who made it and when.',
  precon: ent => ent === 'EPC' ? 'Enquiries from first contact to a won contract: check the BOQ, work out the rates and send the quotation.' : '',
  ratelib: 'Standard rate analyses and basic rates used to price quotations.',
  wbstemplates: 'Standard work breakdowns that a new project starts from.',
  schedule: 'The baseline plan and the coming weeks of work for each project.',
  raci: 'Who does, approves, is asked and is told for each process.',
  tasks: 'Tasks for you and your team, each linked to the project work it belongs to.',
  procurement: 'Buy material for site and follow it until it is used.',
  attendance: 'Punch in and out from your phone at the site gate.',
  diary: 'The daily progress report of each site, filled by the Site Engineer every evening.',
  labour: 'Workers on site each day, the work given to each gang and their wages.',
  equipment: 'Machines on each site: hours worked, idle time, fuel, servicing, breakdowns and hire charges.',
  quality: 'Inspections, material tests and quality problems (NCRs) on each site.',
  safety: 'Daily safety checks, toolbox talks, work permits and incidents on each site.',
  changes: 'Questions to the client (RFIs), change requests, submittals and drawings.',
  mb: 'Check the quantities reported from site before they are billed.',
  billing: ent => ent === 'EPC' ? 'Bills to the client from checked quantities, money received, and subcontractor bills.' : '',
  cost: 'Budget against actual cost for each project, and the expected final cost.',
  ledger: 'Accounting entries made from project transactions, ready for Tally.',
  handover: 'Snag list, handover documents and sign-off, then the defect-liability period.',
  reports: 'Daily, weekly and monthly reports made from the records in the app.',
  builder: 'Build your own report from any register and download it to Excel.',
  sops: 'The company\'s working procedures, and who approves what.',
  documents: 'Every project document, who prepares it and when.',
  files: 'Drawings, contracts, approvals and reports, with every earlier version kept.',
  masters: 'People who use the app, what each role can open, templates and checklists.',
  setup: 'What the company sets once and changes rarely. Each section says who can change it.'
};
const u13Route = () => { try { return route; } catch (x) { return ''; } };
const u13Title = r => { try { return TITLES[r] || ''; } catch (x) { return ''; } };
/* the dashboard's main button follows the role (MD's was "+ Daily Progress Report", a site job) */
function u13DashActs(acts) {
  if (dashNew()) return '';   /* the Director's dashboard of Matri Globe has no header buttons (owner, 25 Dec 2026) */
  const rep = '<a class="btn" href="#reports">Open reports</a>';
  if (['MD', 'PMC', 'Sales Manager'].includes(S.role)) { const n = pendingFor(S.role).length; return `<a class="btn pri" href="#approvals">Review approvals${n ? ' · ' + n : ''}</a>` + rep; }
  if (S.role === 'Accounts') return `<a class="btn pri" href="${S.ent === 'INH' ? '#sales/coll' : '#billing?billTab=bills'}">Record receipt</a>` + rep;
  return String(acts).replace('>+ Daily Progress Report<', '>+ DPR<');
}
head = (o => (h, p, acts = '') => {
  const r = u13Route(), t = u13Title(r);
  if (!t || (h !== t && h !== U13_OLD[r])) return o(h, p, acts);
  if (r === 'dashboard' && h === U13_OLD.dashboard) acts = u13DashActs(acts);
  h = t;
  let pl = U13_INTRO[r]; if (typeof pl === 'function') pl = pl(S.ent);
  if (!pl || !p || pl === p) return o(h, p, acts);
  const open = S.howOpen === r;   /* screen-only: stays open while this page is redrawn */
  const how = `<button type="button" class="u13hwb" data-act="u13How" aria-expanded="${open}">How this works</button>`;
  const out = o(h, pl + ' ' + how, acts), mark = `<p>${pl} ${how}</p>`;
  return out.includes(mark) ? out.replace(mark, `<p class="u13p">${pl} ${how}</p><div class="u13hw"${open ? '' : ' hidden'}>${p}</div>`) : out;
})(head);

/* an enquiry belongs to Matri Globe: a direct link opened while signed in to Vardan shows a message, not the enquiry */
V.enq = (o => k => S.ent === 'EPC' ? o(k) : head('Enquiry workspace', '') + `<div class="empty">Enquiries belong to Matri Globe Turnkey. Switch to that account (⇄ Switch account in the menu) to open this enquiry.</div>`)(V.enq);

/* ---------- after each page is drawn ---------- */
/* route → the header button that is the page's main action (the most common job on that page for the role) */
const U13_MAIN = { wbs: 'addLater', safety: 'newSafRep', procurement: () => focusOn() ? 'newGrn' : '' };
const U13_TWEAK = {
  safety: w => { const b = w.querySelector('.ph .acts [data-act="newSir"]'); if (b) { b.classList.remove('pri'); b.classList.add('u13red'); } }   /* "+ Incident report": red outline */
};
const u13Sig = b => (b.dataset.act || '') + '|' + Object.keys(b.dataset).filter(k => k !== 'act').sort().map(k => k + '=' + b.dataset[k]).join('&') + '|' + b.textContent.replace(/\s+/g, ' ').trim();
function u13Dedupe(w) {
  const hdr = [...w.querySelectorAll('.ph .acts [data-act]')]; if (!hdr.length) return;
  const want = new Set(hdr.map(u13Sig));
  w.querySelectorAll('button[data-act],a[data-act]').forEach(b => { if (!b.closest('.ph') && want.has(u13Sig(b))) b.classList.add('u13dup'); });
}
function u13OneOrange(w) {
  const all = [...w.querySelectorAll('.btn.pri')].filter(b => !b.classList.contains('u13dup'));
  /* a chosen option in a row of options is shown as chosen (dark), not as the main action */
  all.forEach(b => { const act = b.dataset.act, par = b.parentElement; if (b.dataset.v === undefined || !act || !par || b.closest('.ph')) return;
    if ([...par.children].some(x => x !== b && x.classList.contains('btn') && x.dataset.act === act && x.dataset.v !== undefined)) { b.classList.add('u13sel'); b.setAttribute('aria-pressed', 'true'); } });
  const r = u13Route(); let want = U13_MAIN[r]; if (typeof want === 'function') want = want();
  const main = want && w.querySelector(`.ph .acts [data-act="${want}"]`); if (main) main.classList.add('pri');
  const P = all.filter(b => !b.classList.contains('u13sel')).concat(main && !all.includes(main) ? [main] : []); const pj = /^project($|[-\/])/.test(r || '');   /* a project's header has no buttons (owner, 26 Dec 2026): the buttons of its tabs keep their quiet look */
  if (P.length < (pj ? 1 : 2)) return;
  const inRow = b => !!b.closest('td,li,.fw');
  const hdr = P.filter(b => b.closest('.ph .acts'));
  const keep = P.find(b => b.classList.contains('u13main')) || P.find(b => b.closest('.nextbar')) || P.find(b => b.closest('.fwl')) || main || hdr[hdr.length - 1] || (pj ? null : P.find(b => !inRow(b))) || null;   /* u13main: a page part marks its own main action */
  P.forEach(b => { if (b !== keep) b.classList.add('dm'); });
}
function u13Post() {
  const w9 = document.body.classList.contains('w9'); document.body.classList.toggle('u13', !w9);
  /* "Ask" in the top bar in every look (Modern and Professional get it from theme.js); the floating button then stays hidden on a laptop */
  const ctx = document.querySelector('#top .ctx');
  if (ctx && !ctx.querySelector('.tbask,.u13ask')) { const so = ctx.querySelector('[data-act="signOut"]'); const html = '<button type="button" class="btn sm u13ask" data-act="chatOpen" title="Ask the assistant — questions about the SOPs and your data" aria-label="Ask the assistant"><span class="spark" aria-hidden="true">✦</span> Ask</button>'; if (so) so.insertAdjacentHTML('beforebegin', html); else ctx.insertAdjacentHTML('beforeend', html); }
  document.body.classList.toggle('u13ask', !!(ctx && ctx.querySelector('.tbask,.u13ask')));
  const w = document.getElementById('work'); if (!w || w9) return;
  const r = u13Route(); if (U13_TWEAK[r]) U13_TWEAK[r](w);
  u13Dedupe(w); u13OneOrange(w);
}
window.erpPost = (o => () => { if (o) o(); try { u13Post(); } catch (x) { console.error('ux13', x); } })(window.erpPost);
Object.assign(ACT15, {
  u13How: () => { const ph = document.querySelector('#work .ph'); const box = ph && ph.querySelector('.u13hw'); if (!box) return; box.hidden = !box.hidden; S.howOpen = box.hidden ? '' : u13Route(); const b = ph.querySelector('.u13hwb'); if (b) b.setAttribute('aria-expanded', String(!box.hidden)); }
});
