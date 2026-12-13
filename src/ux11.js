/* ================= Usability review of 13 Dec 2026 — fixes that need their own code (loaded after crm10.js) =================
   The owner asked to fix everything in the usability report. Changes inside existing screens are made in their own files;
   this file keeps what runs across screens. */

/* ---- planned % follows today's date (report #15) ----
   A project's planned % was worked out when its schedule was built and then never moved, so a project created in the app
   showed "plan 0%" ten days into its schedule. Once a day (and when the date moves on) every project in execution whose
   schedule was built from its WBS gets its planned % for today; a project with no schedule yet gets the straight line
   between its start and contract completion dates (p.planBy = 'line', shown as "straight-line plan"). */
let _uxPlanDay = '';
function uxPlanRefresh() {
  if (_uxPlanDay === TODAY || !S || !Array.isArray(S.projects)) return; _uxPlanDay = TODAY;
  const c01 = v => Math.max(0, Math.min(1, v));
  S.projects.forEach(p => {
    if (!(p.stage >= 6 && p.stage < 9) || !p.start || !p.end) return;
    const acts = (S.acts && S.acts[p.id]) || [], work = acts.filter(a => !a.ms);
    let v, by;
    if (work.length && work.every(a => a.wbs)) { v = Math.round(work.reduce((s, a) => s + c01(diff(a.bs, TODAY) / Math.max(1, diff(a.bs, a.bf))), 0) / work.length * 100); by = 'schedule'; }
    else if (!work.length) { v = Math.round(c01(diff(p.start, TODAY) / Math.max(1, diff(p.start, p.end))) * 100); by = 'line'; }
    else return;   // a schedule entered by hand keeps the planned % it was given
    if (p.plan !== v) p.plan = v;
    if (by === 'line') { if (p.planBy !== 'line') p.planBy = 'line'; } else if (p.planBy) delete p.planBy;
  });
}
render = (orig => function () { try { uxPlanRefresh(); } catch (x) { /* never stop the page for this */ } return orig.apply(this, arguments); })(render);

/* ---- a booking cannot move on while its cost sheet is not finalised (report: P0 "block stage progress on unapproved cost
   sheets") ----  New bookings already need it before the first stage closes; bookings that passed that stage before the rule
   (B-106, B-1108 on the live data) now need it before ANY further stage closes, and the booking file lists it as still to do. */
if (typeof bkNeeds === 'function') bkNeeds = (o => b => { const N = o(b); const cs = b.cs || {};
  if (!cs.fin && N && Array.isArray(N.items) && !N.items.some(x => /^Cost sheet approved/.test(x.t))) N.items.unshift({ t: 'Cost sheet approved (prepared → checked → finalised)', ok: false, how: cs.chk ? 'checked — waiting for the final approval' : cs.prep ? 'prepared — waiting for the check' : 'not prepared yet — open Cost sheet & plan', btn: '<button type="button" class="btn sm" data-act="bkFileTab" data-v="cost">Cost sheet</button>' });
  return N; })(bkNeeds);

/* ---- each account sees only its own history (report: Matri Globe's audit trail listed Vardan bookings) ----
   Every new entry carries its account (ent). Older entries without one are placed by their project, or else by what they
   say (a Vardan booking, unit or project code → Vardan); entries with neither (sign-ins, passwords) are shown in both. */
const UX_INH_TXT = /BK\/VB|\bVB-?\d|Vardan|\bB-\d{2,4}\b|booking|lead|demand|receipt|cost sheet|brokerage/i;
function uxAudOk(x) {
  if (!x) return false;
  const p = x.pid ? P(x.pid) : null;
  if (p) return entOk(p);
  if (x.pid) return false;   // a project that is gone (deleted) — not shown in either account
  if (x.ent) return x.ent === S.ent;
  if (/^(Sign-in|Access)$/.test(x.type || '')) return true;
  return UX_INH_TXT.test(x.what || '') ? S.ent === 'INH' : S.ent === 'EPC';
}
/* ---- "Sign in as": the real person is recorded (report: impersonation easy and easy to miss) ---- */
log = (orig => function (what, pid, type) {
  const r = orig.apply(this, arguments); const x = S.audit && S.audit[0];
  if (x && x.what === what) {
    const p = pid ? P(pid) : null; x.ent = (p && p.ent) || S.ent || null;
    const su = typeof sessUser === 'function' ? sessUser() : null;
    if (su && su.id !== S.uid) { x.real = su.name; x.who += ' — done by ' + su.name + ' using "Sign in as"'; }
  }
  return r;
})(log);
const uxActingAs = () => { const su = typeof sessUser === 'function' ? sessUser() : null, cu = curUser(); return su && cu && su.id !== cu.id ? { su, cu } : null; };

/* ---- approving asks for confirmation (report: "Approve sits inline on every row, with no confirmation and no reason") ----
   Approve opens a short window with what is approved, the amount and the rule it falls under. A written reason is required
   when the amount is at or above Settings → Delegation of Authority → "Approval needing a written reason" (default ₹10 L)
   or when a discount is above the discount the Sales Manager may give (Lead & collection settings). The reason is kept on
   the approval (a.why) and written into the audit trail. */
function uxApNeedsWhy(a) {
  const lim = +((S.doa || {}).apReason ?? DOA_DEFAULT.apReason ?? 1000000), amt = +apAmt(a) || 0;
  if (lim > 0 && amt >= lim) return `the amount is ${inr(lim)} or more`;
  if (a.kind === 'crmdisc' && typeof CSET === 'function' && +a.disc > +CSET().discLimit) return `the discount is above ${CSET().discLimit}%`;
  return '';
}
function uxApConfirm(d, go) {
  const a = S.approvals.find(x => x.id === d.id); if (!a || a.status !== 'Pending' || d.sure) return go(d);
  const why = uxApNeedsWhy(a), amt = apAmt(a), p = a.pid ? P(a.pid) : null;
  const body = `<dl class="kv"><dt>Request</dt><dd><b>${e(a.t)}</b><div class="sm muted">${e(a.id)}${a.ref ? ' · ' + e(a.ref) : ''}</div></dd>` +
    (p ? `<dt>Project</dt><dd>${e(p.short || p.name)}</dd>` : '') + (amt ? `<dt>Amount</dt><dd><b>${inr(amt)}</b>${a.kind === 'cbill' ? ' <span class="sm muted">net payable on the bill</span>' : ''}</dd>` : '') +
    (a.rule ? `<dt>Rule</dt><dd class="sm">${e(a.rule)}</dd>` : '') + `<dt>Requested by</dt><dd>${e(a.from || '—')}${a.on ? ' · ' + fd(a.on) : ''}</dd><dt>Approver</dt><dd>${e(approvalRole(a))}</dd></dl>` +
    fields([{ k: 'why', l: why ? `Reason for approving (needed: ${why})` : 'Remarks (optional)', type: 'textarea', req: why ? 1 : 0, w: 1 }]);
  modal('Approve ' + e(a.id) + '?', body, f => { const w = (f.why || '').trim(); if (why && w.length < 5) { toast('Write the reason for approving (at least a few words)'); return false; } if (w) a.why = w; closeOv(); setTimeout(() => { go(Object.assign({}, d, { sure: 1 })); rerender(); }, 0); return false; }, '✓ Approve');
}
ACT15.enqApprove = d => uxApConfirm(d, ACT7.enqApprove);
ACT15.approve = d => uxApConfirm(d, x => { decide(x.id, true); rerender(); });

/* ---- who am I: no person switcher in the header; a banner while viewing as someone else ----
   Once someone is signed in, the user drop-downs in the top bar and the side menu are replaced by their name; the MD views the
   app as another user from Users & setup → Users → "Sign in as" (the report: the header drop-down looked like a profile
   label and switched the whole app). While doing so a banner says so on every page, with a button back to their own view. */
ACT15.uxBackToMe = () => { const su = sessUser(); if (su) ACT.userAs({ id: su.id }); };
function uxWhoPost() {
  const su = typeof sessUser === 'function' ? sessUser() : null; if (!su) return;
  const cu = curUser() || su;
  /* the account picker: no role drop-down once someone is signed in (report) */
  const l0 = document.getElementById('roleSel0'); if (l0) { const lb = document.querySelector('label[for="roleSel0"]'); if (lb) lb.remove(); l0.remove(); }
  document.querySelectorAll('select[data-user]').forEach(sel => {
    const lab = sel.id && document.querySelector(`label[for="${sel.id}"]`); if (lab) lab.remove();
    const span = document.createElement('span'); span.className = 'uxwho'; span.textContent = cu.name + ' · ' + S.role; span.title = 'Signed in as ' + su.name;
    sel.replaceWith(span);
  });
  const nu = document.querySelector('.navuser'); if (nu) nu.parentNode.querySelectorAll('.uxwho').forEach(x => { if (x.previousElementSibling === nu) x.remove(); });
  const A = uxActingAs(), w = document.getElementById('work');
  if (A && w && !w.querySelector('.uxasbar')) w.insertAdjacentHTML('afterbegin', `<div class="uxasbar" role="status"><b>You are viewing the app as ${e(A.cu.name)} (${e(A.cu.role)}).</b> <span>Anything you do here is recorded as done by you, ${e(A.su.name)}.</span><button type="button" class="btn sm" data-act="uxBackToMe">Back to my own view</button></div>`);
}
render = (orig => function () { const r = orig.apply(this, arguments); try { uxWhoPost(); } catch (x) { /* never stop the page */ } return r; })(render);

/* ---- document code on reports, per account (Settings) ---- */
(() => { const vs = V.settings; V.settings = (...a) => { const h = vs(...a); if (typeof h !== 'string' || (S.role !== 'MD' && !canSee('masters'))) return h;
  const inp = k => `<div class="f"><label for="dc-${k}">${e(ACCT[k].n)}</label><input id="dc-${k}" type="text" value="${e(docCodeOf(k))}" data-bind="docCodes.${k}" placeholder="none"><span class="hint">${k === 'EPC' ? 'Printed under the report number' : 'Leave empty if Vardan has no SOP code'}</span></div>`;
  return h + card('Document code on reports', `<p class="sm muted" style="margin:0 0 10px">The SOP code printed at the top right of DPRs and other reports, for each account.</p><div class="form">${inp('EPC')}${inp('INH')}</div>`); }; })();
ACT15.userAs = d => { const su = sessUser(), u = S.users.find(x => x.id === d.id); ACT12.userAs(d);
  if (su && u) S.audit.unshift({ t: TODAY + ' ' + nowHM(), who: su.name + ' (' + su.role + ')', what: u.id === su.id ? 'Back to own view' : `Started viewing the app as ${u.name} (${u.role})`, pid: null, type: 'Access', ent: S.ent }); save(); };
