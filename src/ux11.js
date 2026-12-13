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

/* ---- forms: no silent loss of what was typed (report: "Cancel and Escape throw the entry away without asking") ----
   Cancel, ×, Back and Escape on a pop-up form in which something was typed first ask "Discard what you entered?" (shown inside
   the form, so it works on phones and in the claude.ai copy). The Daily Progress Report is also saved as a draft in this
   browser every few seconds and when a field changes — works without a connection — and offered back ("Restore the draft")
   the next time the same project and date are opened. A submitted DPR removes its draft. */
const UX_SNAP = new WeakMap();
const uxFormVals = f => { const o = {}; f.querySelectorAll('input[name],select[name],textarea[name]').forEach(el => { if (el.type === 'file' || el.type === 'button' || el.type === 'submit') return; const k = el.name; if (el.type === 'checkbox' || el.type === 'radio') { if (el.checked) o[k] = (o[k] ? o[k] + '\u0001' : '') + el.value; else if (!(k in o)) o[k] = ''; } else o[k] = el.value; }); return o; };
const uxTopForm = () => { const all = document.querySelectorAll('.scrim form#mform'); return all[all.length - 1] || null; };
function uxDirty(f) { f = f || uxTopForm(); if (!f || !UX_SNAP.has(f)) return false; const a = UX_SNAP.get(f), b = uxFormVals(f); return Object.keys(b).some(k => (a[k] || '') !== (b[k] || '')) || f.querySelectorAll('input[type=file]').length && [...f.querySelectorAll('input[type=file]')].some(x => x.files && x.files.length); }
function uxDiscardOk(go) {
  const f = uxTopForm(); if (!f || !uxDirty(f)) return go();
  let bar = f.querySelector('.uxdisc'); if (bar) { bar.querySelector('[data-k=keep]').focus(); return; }
  const foot = f.querySelector('footer') || f;
  foot.insertAdjacentHTML('beforebegin', `<div class="uxdisc formerr" role="alert"><b>Discard what you entered?</b><span class="sm">${UX_DRAFT.key(f) ? 'A draft of this report is kept in this browser.' : 'It has not been saved.'}</span><button type="button" class="btn sm" data-k="keep">Keep editing</button><button type="button" class="btn sm bad" data-k="go">Discard</button></div>`);
  bar = f.querySelector('.uxdisc');
  bar.querySelector('[data-k=keep]').onclick = () => bar.remove(); bar.querySelector('[data-k=go]').onclick = () => { bar.remove(); UX_SNAP.delete(f); go(); };
  bar.querySelector('[data-k=keep]').focus();
}
const UX_DRAFT = {
  key: f => { const t = (f.getAttribute('aria-label') || ''); if (!/Daily Progress Report/.test(t)) return ''; const b = f.querySelector('.bd b'); return 'pm-draft:' + (S.ent || '') + ':' + t + ':' + (b ? b.textContent.trim() : ''); },
  mine: new Set(),   // drafts written while this page is open: the form being re-drawn is not offered its own draft
  save(f) { const k = UX_DRAFT.key(f); if (!k || !uxDirty(f)) return; UX_DRAFT.mine.add(k); try { localStorage.setItem(k, JSON.stringify({ at: TODAY + ' ' + nowHM(), v: uxFormVals(f) })); } catch (x) { /* storage full or blocked */ } },
  get(f) { const k = UX_DRAFT.key(f); if (!k) return null; try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (x) { return null; } },
  drop(f) { const k = UX_DRAFT.key(f); if (k) try { localStorage.removeItem(k); } catch (x) { /* blocked */ } },
  fill(f, v) { Object.entries(v || {}).forEach(([k, val]) => { const els = f.querySelectorAll(`[name="${CSS.escape(k)}"]`); els.forEach(el => { if (el.type === 'file') return; if (el.type === 'checkbox' || el.type === 'radio') el.checked = String(val).split('\u0001').includes(el.value); else el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); }); }); }
};
modal = (orig => function (title, body, onSubmit, ok) {
  const sub = typeof onSubmit === 'function' ? function (fd_, form) { const r = onSubmit.apply(this, arguments); if (r !== false) { const f = form || uxTopForm(); if (f) UX_DRAFT.drop(f); } return r; } : onSubmit;
  const r = orig.call(this, title, body, sub, ok); const f = uxTopForm();
  if (f) { UX_SNAP.set(f, uxFormVals(f));
    /* forms that fill themselves in just after opening are not "changed": take the snapshot again until the person types */
    let touched = false; f.addEventListener('input', ev => { if (ev.isTrusted) touched = true; }, true); f.addEventListener('change', ev => { if (ev.isTrusted) touched = true; }, true);
    [0, 400].forEach(ms => setTimeout(() => { if (!touched && document.body.contains(f)) UX_SNAP.set(f, uxFormVals(f)); }, ms));
    const d = UX_DRAFT.mine.has(UX_DRAFT.key(f)) ? null : UX_DRAFT.get(f);
    if (d && d.v) { const bd = f.querySelector('.bd'); if (bd) bd.insertAdjacentHTML('afterbegin', `<div class="uxdraft rule"><b>A draft of this report was saved ${e(fdt(d.at))}.</b> <button type="button" class="btn sm" data-k="rs">Restore the draft</button> <button type="button" class="btn sm" data-k="rm">Delete the draft</button></div>`);
      const bar = f.querySelector('.uxdraft'); if (bar) { bar.querySelector('[data-k=rs]').onclick = () => { UX_DRAFT.fill(f, d.v); bar.remove(); toast('Draft restored — check it and submit'); }; bar.querySelector('[data-k=rm]').onclick = () => { UX_DRAFT.drop(f); bar.remove(); }; } }
    if (UX_DRAFT.key(f)) { const save = () => UX_DRAFT.save(f); f.addEventListener('input', save); f.addEventListener('change', save); const t = setInterval(() => { if (!document.body.contains(f)) { clearInterval(t); return; } save(); }, 5000); }
  }
  return r;
})(modal);
ACT15.close = () => uxDiscardOk(() => closeOv());
ACT15.ovBack = () => uxDiscardOk(() => ovBack());
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && uxTopForm() && uxDirty()) { ev.stopImmediatePropagation(); ev.preventDefault(); uxDiscardOk(() => closeOv()); } }, true);

/* ---- Sales & CRM sections have their own address (report: "Sales dashboard, Pre sales and Post sales all sit on #sales") ----
   #sales/<section> (e.g. #sales/pipe, #sales/book, #sales/dash) opens that section and can be bookmarked or shared; the
   address follows the section shown. Plain #sales keeps opening the person's first section. */
parseRoute = (orig => function () { const m = /^#sales\/(\w+)$/.exec(location.hash || ''); orig(); if (m && typeof SALES_TABN !== 'undefined' && SALES_TABN[m[1]]) { S.salesTab = m[1]; route = 'sales'; } })(parseRoute);
render = (orig => function () { const r = orig.apply(this, arguments);
  try { if (route === 'sales' && S.ent === 'INH' && S.salesTab && typeof SALES_TABN !== 'undefined' && SALES_TABN[S.salesTab] && /^#sales(\/\w+)?$/.test(location.hash || '#sales') && location.hash !== '#sales/' + S.salesTab) history.replaceState(null, '', '#sales/' + S.salesTab); } catch (x) { /* address bar not writable (sandbox) */ }
  return r; })(render);

/* ---- each role's own short menu (report: "show each role its own 5–8 items and put everything else under More") ----
   The side menu starts with "Your work" — the pages that role uses every day — open; every other group stays in the menu,
   folded, without repeating those pages. "Show full menu" (bottom of the menu) brings back the full grouped menu for this
   browser (screen-only S.navAllMode). Roles without a list keep the full menu. */
const ROLE_MENU = {
  'MD': ['dashboard', 'approvals', 'alerts', 'projects', 'sales', 'cost', 'billing', 'reports'],
  'Project Planning Head': ['dashboard', 'approvals', 'projects', 'precon', 'wbs', 'schedule', 'tasks', 'reports'],
  'PM – Commercial': ['dashboard', 'approvals', 'procurement', 'cost', 'billing', 'changes', 'reports'],
  'PM – Civil': ['dashboard', 'approvals', 'projects', 'schedule', 'diary', 'mb', 'tasks', 'quality'],
  'PMC': ['dashboard', 'approvals', 'projects', 'diary', 'quality', 'safety', 'reports'],
  'Site Engineer': ['dashboard', 'diary', 'labour', 'procurement', 'tasks', 'attendance'],
  'Quality Engineer': ['dashboard', 'quality', 'diary', 'tasks', 'approvals'],
  'Safety Officer': ['dashboard', 'safety', 'diary', 'tasks', 'approvals'],
  'Billing Engineer': ['dashboard', 'mb', 'billing', 'diary', 'approvals', 'reports'],
  'Accounts': ['dashboard', 'billing', 'ledger', 'cost', 'sales', 'approvals', 'reports'],
  'Sales Manager': ['sales', 'dashboard', 'approvals', 'tasks', 'reports'],
  'Sales Executive': ['sales', 'tasks', 'attendance']
};
const uxRoleList = () => S.navAllMode === 'all' ? null : (ROLE_MENU[S.role] || null);
const uxNavHome = () => uxRoleList() ? 'Your work' : 'Overview';
function uxNav() {
  const L = uxRoleList(); if (!L) return NAV;
  const all = Object.fromEntries(NAV.flatMap(g => g[2].map(it => [it[0], it])));
  const mine = L.filter(k => all[k] && canSee(k)); if (mine.length < 3) return NAV;
  return [['Your work', 'var(--accent)', mine.map(k => all[k])]].concat(NAV.map(([g, c, it]) => [g, c, it.filter(x => !mine.includes(x[0]))]));
}
ACT15.uxNavAll = () => { S.navAllMode = S.navAllMode === 'all' ? '' : 'all'; S.navG = {}; save(); render(); };
ACT15.uxNavOpenAll = () => { S.navG = S.navG || {}; const gs = [...document.querySelectorAll('#nav .ng')]; const on = gs.some(g => !g.classList.contains('open')); gs.forEach(g => { g.classList.toggle('open', on); const h = g.querySelector('h6'); if (h) { h.setAttribute('aria-expanded', on); S.navG[h.dataset.g] = on; } }); save(); const b = document.querySelector('[data-act="uxNavOpenAll"]'); if (b) b.textContent = on ? 'Fold all groups' : 'Open all groups'; };
function uxNavPost() {
  const nav = document.getElementById('nav'); if (!nav || nav.querySelector('.uxnavft')) return;
  const last = [...nav.querySelectorAll('.ng')].pop(); if (!last) return;
  const allOpen = [...nav.querySelectorAll('.ng')].every(g => g.classList.contains('open'));
  last.insertAdjacentHTML('afterend', `<div class="uxnavft"><button type="button" class="btn sm" data-act="uxNavOpenAll">${allOpen ? 'Fold all groups' : 'Open all groups'}</button>${ROLE_MENU[S.role] ? `<button type="button" class="btn sm" data-act="uxNavAll">${S.navAllMode === 'all' ? 'Short menu for my role' : 'Show full menu'}</button>` : ''}</div>`);
}
render = (orig => function () { const r = orig.apply(this, arguments); try { uxNavPost(); } catch (x) { /* never stop the page */ } return r; })(render);

/* ---- Daily site diary: days without a DPR are listed in red (report: "the list does not show the 29 days without a DPR") ----
   For every project on site (stages 6–8) in the project filter, each day of the last 30 (from the project start) without a
   DPR is listed, newest first, with "+ Enter DPR" while the day can still be entered (the DPR form allows the last 7 days). */
(() => { const vd = V.diary; V.diary = (...a) => { const h = vd(...a); if (typeof h !== 'string') return h;
  const ps = projs().filter(p => p.stage >= 6 && p.stage <= 8 && (S.pf === 'ALL' || S.pf === p.id));
  const miss = []; ps.forEach(p => { const got = new Set(S.dprs.filter(d => d.pid === p.id).map(d => d.date)); for (let k = 1; k <= 30; k++) { const d = addDays(TODAY, -k); if (p.start && d < p.start) break; if (!got.has(d)) miss.push({ p, d, k }); } });
  if (!miss.length) return h;
  miss.sort((x, y) => y.d.localeCompare(x.d) || x.p.short.localeCompare(y.p.short));
  const rows = miss.slice(0, 60).map(m => `<tr class="uxmiss"><td><b>${fds(m.d)}</b><div class="sm">${WDAY[dow(m.d)]}</div></td><td>${e(m.p.short)}</td><td><b>No DPR</b></td><td>${m.k <= 6 && canSee('diary') ? `<button type="button" class="btn sm" data-act="uxDprDay" data-pid="${m.p.id}" data-date="${m.d}">+ Enter DPR</button>` : '<span class="sm muted">older than 7 days — record the reason in the hindrance register</span>'}</td></tr>`).join('');
  const box = card(`Days without a DPR — last 30 days ${pill(String(miss.length), 'bad')}`, `<div class="tbl"><table><thead><tr><th>Date</th><th>Project</th><th>DPR</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${miss.length > 60 ? `<p class="sm muted">Showing the latest 60 of ${miss.length}.</p>` : ''}`, '', true);
  const i = h.indexOf('<div class="card'); return i >= 0 ? h.slice(0, i) + box + h.slice(i) : h + box; }; })();
ACT15.uxDprDay = d => dprForm(d.pid, { ddate: d.date });

/* ---- Billing for Vardan: customer dues live in Sales & CRM (report: "₹5.59 Cr in customer dues but the ageing table here is empty") ---- */
(() => { const vb = V.billing; V.billing = (...a) => { const h = vb(...a); if (typeof h !== 'string' || S.ent !== 'INH') return h;
  let dues = 0; try { dues = dashRec().tot; } catch (x) { /* sales data not loaded */ }
  const box = `<div class="rule" style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-bottom:14px"><span><b>Customer dues ${dues ? inr(dues) : ''} are kept in Sales & CRM → Post sales</b> — demands, receipts and ageing per booking. This page holds contractor bills and client RA bills, which Vardan's own projects mostly do not have.</span>${canSee('sales') ? '<a class="btn sm" href="#sales/coll">Open Post sales → Collections</a>' : ''}</div>`;
  return uxAfterHead(h, box); }; })();
/* puts html right after the page heading (before the first tiles, tabs, grid or card) */
function uxAfterHead(h, html) { const m = /<div class="(?:kpis|tabs|grid|card|rule|billbar)[^"]*"/.exec(h); return m ? h.slice(0, m.index) + html + h.slice(m.index) : h + html; }

/* ---------- phone notifications (first-call reminders) — needs the company server; server/push.js sends them ----------
   A person switches them on for each phone ("Turn on notifications on this phone"); on an iPhone the app must first be
   added to the Home Screen (iOS 16.4 or later). A tap on a notification opens the lead (#sales/lead/<id>). */
const PUSH = { st: null, busy: false, synced: false };
const pushCan = () => typeof SYNC !== 'undefined' && SYNC.mode === 'server' && 'serviceWorker' in navigator && 'Notification' in window;
const pushIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
const pushU8 = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pushReg() { const r = await Promise.race([navigator.serviceWorker.ready, new Promise(ok => setTimeout(() => ok(null), 4000))]); if (!r || !r.pushManager) throw new Error('nosupport'); return r; }
async function pushCheck() {
  let st = 'nosupport';
  try { if (pushCan()) { if (!('PushManager' in window)) st = pushIos() ? 'ios' : 'nosupport'; else if (Notification.permission === 'denied') st = 'blocked'; else { const r = await pushReg(); st = (await r.pushManager.getSubscription()) ? 'on' : 'off'; } } } catch (x) { st = pushIos() ? 'ios' : 'nosupport'; }
  if (st !== PUSH.st) { PUSH.st = st; if (typeof rerender === 'function') rerender(); }
  return st;
}
async function pushSubscribe() { const r = await pushReg(); const k = await api('/push/key'); let s = await r.pushManager.getSubscription(); if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushU8(k.key) }); await api('/push/sub', { sub: s.toJSON() }); try { localStorage.setItem('pm-push-want', '1'); } catch (x) { /* private mode */ } }
/* after signing in on a phone that had them on: the subscription is tied to whoever is signed in now */
async function pushResync() { if (PUSH.synced || !pushCan() || !SYNC.me) return; PUSH.synced = true; try { if (localStorage.getItem('pm-push-want') === '1' && Notification.permission === 'granted' && 'PushManager' in window) await pushSubscribe(); } catch (x) { /* tried again at the next sign-in */ } pushCheck(); }
const pushForSales = () => ['Sales Executive', 'Sales Manager'].includes(S.role) && S.ent === 'INH';
function pushCard(nudge) {
  if (!pushCan()) return ''; if (PUSH.st === null) { pushCheck(); return ''; }
  const st = PUSH.st; if (nudge && st !== 'off' && st !== 'ios') return '';
  const what = pushForSales() ? 'A lead not called within ' + (+CSET().slaHrs || 2) + ' hours of being added reaches your phone, even when the app is closed' + (S.role === 'Sales Manager' ? ' (your team\'s late leads too)' : '') + '. Nothing is sent between ' + (+CSET().pushTo || 21) + ':00 and ' + (+CSET().pushFrom || 8) + ':00.' : 'Reminders for your work reach this phone even when the app is closed.';
  const body = st === 'on' ? `<span class="pill good">On for this phone</span> <button type="button" class="btn sm" data-act="pushTest">Send a test</button> <button type="button" class="btn sm" data-act="pushOff">Turn off</button>`
    : st === 'off' ? `<button type="button" class="btn ${nudge ? '' : 'pri'}" data-act="pushOn">Turn on notifications on this phone</button>`
    : st === 'blocked' ? '<span class="pill warn">Blocked</span> <span class="sm muted">Notifications for this app are blocked in the browser. Allow them in the phone\'s settings for this site, then reopen the app.</span>'
    : st === 'ios' ? '<span class="sm muted">On an iPhone: tap Share → <b>Add to Home Screen</b>, open the app from the Home Screen and sign in, then switch them on here (iOS 16.4 or later).</span>'
    : '<span class="sm muted">This browser cannot receive notifications. Use Chrome on Android, or the app added to the Home Screen on an iPhone.</span>';
  return `<div class="rule uxpush" style="display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin-bottom:14px"><span><b>Phone notifications.</b> <span class="sm">${what}</span></span><span class="row" style="gap:8px;flex-wrap:wrap;align-items:center">${body}</span></div>`;
}
Object.assign(ACT15, {
  pushOn: async () => { if (PUSH.busy) return; PUSH.busy = true; try { const p = await Notification.requestPermission(); if (p !== 'granted') { toast(p === 'denied' ? 'Notifications were blocked. Allow them in the phone\'s settings for this site.' : 'Notifications were not allowed.'); } else { await pushSubscribe(); toast('Notifications are on for this phone'); log('Phone notifications switched on', null, 'Sign-in'); } } catch (x) { toast(x.message === 'nosupport' ? 'This browser cannot receive notifications. Use Chrome on Android, or the app added to the Home Screen on an iPhone.' : 'Could not switch them on. Check the phone is online and try again. (' + x.message + ')'); } PUSH.busy = false; pushCheck(); },
  pushOff: async () => { try { const r = await pushReg(); const s = await r.pushManager.getSubscription(); if (s) { await api('/push/unsub', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } localStorage.removeItem('pm-push-want'); toast('Notifications are off for this phone'); } catch (x) { toast('Could not switch them off: ' + x.message); } pushCheck(); },
  pushTest: async () => { try { const r = await api('/push/test', {}); toast(r.sent ? 'Test sent — it should appear in a few seconds' : 'No phone answered. Turn notifications off and on again.'); } catch (x) { toast(x.message); } },
});
(() => { const vs = V.settings; V.settings = (...a) => { const h = vs(...a); return typeof h === 'string' && pushCan() ? uxAfterHead(h, pushCard()) : h; }; })();
if (typeof w9Work === 'function') w9Work = (orig => function () { const h = orig.apply(this, arguments); if (pushForSales() && h && typeof h.html === 'string') h.html = pushCard(true) + h.html; return h; })(w9Work);
/* a tapped notification: #sales/lead/<id> opens that lead's file in Sales & CRM */
parseRoute = (orig => function () { const m = /^#sales\/lead\/([A-Za-z0-9_-]{1,40})$/.exec(location.hash || ''); orig(); if (m) { S.salesTab = 'pipe'; route = 'sales'; PUSH.lead = decodeURIComponent(m[1]); try { history.replaceState(null, '', '#sales/pipe'); } catch (x) { /* old browser */ } } })(parseRoute);
render = (orig => function () { const r = orig.apply(this, arguments); if (PUSH.lead && S.ent === 'INH' && S.leads) { const id = PUSH.lead; PUSH.lead = null; setTimeout(() => { const l = LEADOF(id); if (!l) toast('That lead is no longer in the list'); else if (typeof leadSeen === 'function' && !leadSeen(l)) toast('That lead belongs to ' + l.owner); else ACT.leadView({ id }); }, 50); } if (typeof SYNC !== 'undefined' && SYNC.me && !PUSH.synced) pushResync(); return r; })(render);
try { if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', ev => { const u = ev.data && ev.data.pmOpen; if (u && typeof u === 'string' && new URL(u).origin === location.origin) { location.hash = new URL(u).hash || '#sales'; } }); } catch (x) { /* no service worker */ }
