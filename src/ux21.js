/* ================= Clean-up after the owner's comparison with Onsite Teams (owner, 22 Dec 2026: "Build the clean-up") =================
   Presentation only: no page, record, permission or approval changes. Every old link still opens its page.
   A. The side menu is one plain list of about 15 items, grouped by thin lines, always open, each page reachable once
      (no "Your work" copy, no folding groups, no links at the foot). Pages that belong together sit under one item
      (U21_MENU); the item opens the first of its pages the person may open, and each of those pages shows the others
      as tabs above its title. The menu still shows only what the person may open (canSee, as before).
   B. The top of a page: hub tabs (or, on a page opened from another, one "‹ Projects" link) instead of Back + path;
      the title once, with a small "i" for "How this works", which now also holds the sentence that stood under the
      title. On phones the ‹ Back button stays (an installed iPhone app has no back button of its own).
   C. Top bar: the page name is not repeated next to the menu button (desktop); Sign out is in My preferences, opened
      from the name in the top bar.
   D. One summary per page: where a page has a step bar, its figure tiles fold under "Show figures".
   E. Setup: one line per section in the left list (✓ / ! with the status as a hover text), one line saying whose
      settings these are and who changes them, no box title repeating the section name; "Reset demo data" (demo copy
      only) moved here from the foot of the menu. */

/* ---------- A. the menu ---------- */
const U21_MENU = [
  [['home', 'Dashboard', ['myprojects', 'dashboard'], 'home'], ['todo', 'To do', ['approvals', 'alerts'], 'check']],
  [['projects', 'Projects', ['projects', 'wbs', 'schedule', 'tasks', 'handover'], 'folder'], ['precon', 'Pre-construction', ['precon', 'ratelib'], 'clip'],
    ['sales', 'Sales & CRM', ['sales'], 'key'], ['procurement', 'Procurement & stores', ['procurement'], 'cart']],
  [['site', 'Site', ['diary', 'attendance', 'labour', 'equipment'], 'helmet'], ['qs', 'Quality & safety', ['quality', 'safety'], 'shield'], ['changes', 'Changes', ['changes'], 'swap']],
  [['billing', 'Billing', ['mb', 'billing'], 'receipt'], ['finance', 'Finance', ['cost', 'ledger'], 'rupee'], ['reports', 'Reports', ['reports', 'builder'], 'chart']],
  [['library', 'Library', ['sops', 'documents', 'files', 'glossary'], 'book'], ['help', 'Help', ['support'], 'help'], ['settings', 'Settings', ['setup', 'activity'], 'gear']]
];
/* short names for the tabs above a page (the page title keeps its full name) */
const U21_TAB = { myprojects: 'My projects', dashboard: 'Company overview', approvals: 'Approvals', alerts: 'Alerts', projects: 'Projects', wbs: 'WBS', schedule: 'Schedule',
  tasks: 'Tasks', handover: 'Handover', precon: 'Enquiries', ratelib: 'Rate library', diary: 'Site diary', attendance: 'Attendance', labour: 'Labour', equipment: 'Equipment',
  quality: 'Quality', safety: 'Safety', mb: 'Work verification', billing: 'Bills & collections', cost: 'Cost control', ledger: 'Accounts & Tally', reports: 'Reports',
  builder: 'Report builder', sops: 'SOPs', documents: 'Documents', files: 'Files', glossary: 'Glossary', setup: 'Setup', activity: 'Activity log' };
const u21Seen = k => (k !== 'procurement' || typeof u22Buyer !== 'function' || u22Buyer()) && (typeof u19Seen === 'function' ? u19Seen(k) : canSee(k));
const u21Rk = () => route.startsWith('project-') ? 'projects' : route.startsWith('enq-') ? 'precon' : route.startsWith('sop-') ? 'sops' : route;
const u21Sub = () => /^(project|enq|sop)-/.test(route);
const u21Hub = k => { for (const g of U21_MENU) for (const it of g) if (it[2].includes(k)) return it; return null; };
const u21Items = () => U21_MENU.map(g => g.map(([id, t, ks, ic]) => [id, t, ks.filter(u21Seen), ic]).filter(x => x[2].length || x[0] === 'help')).filter(g => g.length);
function u21NavHtml() {
  const rk = u21Rk(), myq = pendingFor(S.role).length; let crit = 0; try { crit = alerts().filter(a => a.sev === 'critical').length; } catch (x) { /* alerts not ready */ }
  const mbN = () => { try { return typeof mbPendN === 'function' ? mbPendN() : 0; } catch (x) { return 0; } };
  const icon = ic => document.body.classList.contains('erp') ? erpIc(ic) : '';
  return u21Items().map(g => `<div class="ng open u21g"><div class="ngi">` + g.map(([id, t, ks, ic]) => {
    const n = id === 'todo' ? (ks.includes('approvals') ? myq : 0) + (ks.includes('alerts') ? crit : 0) : id === 'billing' && ks.includes('mb') ? mbN() : 0;
    const on = ks.includes(rk), cnt = n ? `<span class="cnt">${n}</span>` : '';
    if (!ks.length) return `<a href="#" data-act="uxTour" class="u21tour">${icon(ic)}<span>${t}</span></a>`; /* Help without the support desk: the tour */
    return `<a href="#${ks[0]}" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''}>${icon(ic)}<span>${t}</span>${cnt}</a>${id === 'sales' && window.salesSubNav ? salesSubNav() : ''}`;
  }).join('') + '</div></div>').join('');
}
function u21Nav() {
  const nav = document.getElementById('nav'); if (!nav || !ACCT[S.ent]) return;
  nav.querySelectorAll(':scope > .ng, :scope > .navreset, :scope > .uxnavft').forEach(x => x.remove());
  const sw = nav.querySelector(':scope > .acctsw'), html = u21NavHtml();
  if (sw) sw.insertAdjacentHTML('afterend', html); else nav.insertAdjacentHTML('beforeend', html);
}

/* ---------- B. the top of a page ---------- */
function u21Head() {
  const ph = document.querySelector('#work .wrap > .ph'); if (!ph || ph.dataset.u21) return; ph.dataset.u21 = '1';
  const box = ph.firstElementChild || ph, ey = box.querySelector(':scope > .eyebrow'), h1 = box.querySelector(':scope > h1');
  const rk = u21Rk();
  if (u21Sub()) { /* opened from another page: one link back to its parent page */
    const par = { projects: ['projects', 'Projects'], precon: ['precon', 'Pre-construction'], sops: ['sops', 'SOP library'] }[rk];
    const html = par && u21Seen(par[0]) ? `<div class="u21up"><a href="#${par[0]}">‹ ${e(par[1])}</a></div>` : '';
    if (ey) ey.outerHTML = html; else if (html) box.insertAdjacentHTML('afterbegin', html);
  } else {
    const hub = u21Hub(rk), ks = hub ? hub[2].filter(u21Seen) : [];
    const html = ks.length > 1 ? `<nav class="u21hub" aria-label="${e(hub[1])}">${ks.map(k => `<a href="#${k}" class="${k === rk ? 'on' : ''}"${k === rk ? ' aria-current="page"' : ''}>${e(U21_TAB[k] || TITLES[k] || k)}</a>`).join('')}</nav>` : '';
    if (ey) ey.outerHTML = html; else if (html) box.insertAdjacentHTML('afterbegin', html);
  }
  document.body.classList.toggle('u21sub', u21Sub());
  /* the sentence under the title goes into "How this works"; the button becomes a small "i" next to the title */
  const p = box.querySelector(':scope > p.u13p'), hw = box.querySelector(':scope > .u13hw');
  if (p && h1) {
    const btn = p.querySelector('.u13hwb'); if (btn) btn.remove();
    const intro = p.textContent.trim(); p.remove();
    let how = hw; if (!how) { how = document.createElement('div'); how.className = 'u13hw'; how.hidden = true; h1.after(how); }
    if (intro) how.insertAdjacentHTML('afterbegin', `<p class="u21intro"><b>${e(intro)}</b></p>`);
    if (!h1.querySelector('.u21i, .phi')) h1.insertAdjacentHTML('beforeend', ` <button type="button" class="u21i" data-act="u13How" title="How this works" aria-label="How this works">${typeof erpIc === 'function' ? erpIc('info', 18) : 'i'}</button>`);
  }
}

/* ---------- D. one summary per page ---------- */
function u21Figs() {
  const w = document.querySelector('#work .wrap'); if (!w || !w.querySelector(':scope > .u15bar, :scope > nav.u15bar') || w.querySelector('.u21figs')) return;
  const kp = w.querySelector(':scope > .kpis'); if (!kp) return;
  const more = w.querySelector(':scope > .u16kmr'), open = S.u21figOpen === 'y';
  kp.insertAdjacentHTML('beforebegin', `<div class="u21figs"><button type="button" class="u21fb" data-act="u21Figs" aria-expanded="${open}">${open ? 'Hide figures' : 'Show figures'}</button></div>`);
  if (!open) { kp.hidden = true; if (more) more.hidden = true; }
}

/* ---------- E. Setup ---------- */
function u21Setup() {
  if (route !== 'setup') return; const w = document.querySelector('#work .u14setup'); if (!w || w.dataset.u21) return; w.dataset.u21 = '1';
  w.querySelectorAll('.w9rail .w9ri').forEach(b => { const d = (b.querySelector('.w9rt small') || {}).textContent || '', s = (b.querySelector('.w9rs') || {}).textContent || ''; b.title = [d, s].filter(Boolean).join(' — '); });
  const body = w.querySelector('.cfgbody'), strip = body && body.querySelector(':scope > .entstrip'), who = body && body.querySelector(':scope > .cfgwho');
  if (strip && who) { const span = strip.querySelector(':scope > span.sm'); if (span) span.insertAdjacentHTML('beforeend', ' ' + who.innerHTML); who.remove(); }
  const h2 = w.querySelector('.w9ph'), first = body && body.querySelector('section.card > header h3');
  if (h2 && first && first.textContent.trim().toLowerCase() === h2.textContent.trim().toLowerCase()) first.closest('header').classList.add('u21nohd');
}
cfgBody = (orig => function (k) { const b = orig.apply(this, arguments);
  if (k === 'data' && b && typeof demoCopy === 'function' && demoCopy()) b.html = (b.html || '') + card('Demo data', '<p class="sm" style="margin:0 0 10px">Puts back the original sample data in this browser. Anything entered here is lost.</p><button type="button" class="btn" data-act="reset">Reset demo data</button>');
  return b; })(cfgBody);

/* ---------- C. Sign out in My preferences ---------- */
u14PrefsHtml = (orig => function () { const h = orig.apply(this, arguments);
  const su = typeof sessUser === 'function' ? sessUser() : null; if (!su && !(typeof SYNC !== 'undefined' && SYNC.me)) return h;
  return h.replace(/(data-act="uxTour">Take the tour<\/button>)/, '$1<button type="button" class="btn" data-act="signOut">Sign out</button>'); })(u14PrefsHtml);

Object.assign(ACT15, {
  u21Figs: () => { S.u21figOpen = S.u21figOpen === 'y' ? '' : 'y'; save(); render.keep = true; render(); }
});
render = (orig => function () { const r = orig.apply(this, arguments);
  try { if (ACCT[S.ent] && document.getElementById('app') && !document.getElementById('app').hidden) { document.body.classList.add('u21'); u21Nav(); u21Head(); u21Figs(); u21Setup(); } } catch (x) { console.error('ux21', x); }
  return r; })(render);
