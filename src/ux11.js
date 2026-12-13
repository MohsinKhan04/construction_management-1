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
