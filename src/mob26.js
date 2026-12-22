/* ================= Phone app clean-up (owner, 22 Dec 2026: "Our mobile software is very cluttered … it needs to be clean and
   clear. Make mobile app properly", after Onsite's phone screenshots). Phones only — body.m26 is set only when PHONE_MQ matches,
   so the computer and tablet layouts do not change. Presentation only: the same pages, records, rules and permissions.
   A. Header: on Home the company name (⇅ switches company when the person has more than one); on other pages ‹ and the
      page name — with ▾ when the page has sibling pages or a "How this works" text, which open in a sheet. The page's own
      Back button, its repeated title, the row of sibling tabs, the intro sentence and SOP rule boxes leave the page.
   B. Page top: the project picker and the page's buttons share one row; with three or more buttons the main one stays
      and the rest go under ⋯. Figure tiles become one row of small counters. The install card shows only on Home, slim.
   C. Bottom bar per role (Sales Executive and Sales Manager of Vardan keep their own bar from crm9.js).
   D. Home (#dashboard on a phone): three counters (Approvals · Material · To do pending), round shortcuts, "Waiting for
      you" (Site Engineer), one card per project with progress and ₹ In / ₹ Out (only for those who may see money:
      the MD, or Billing for Matri Globe / Sales & CRM for Vardan — never a Sales Executive; ₹ Out also needs Billing),
      and "Full dashboard" for the page as before (screen-only S.m26DashMode).
   E. Tasks: list view by default, the inbox chips on one line, filters behind "Filters" (screen-only S.m26fOpen). */

const m26Phone = () => { try { return matchMedia(PHONE_MQ).matches; } catch (x) { return false; } };
const m26On = () => document.body.classList.contains('m26');
let M26_CTX = { hub: [], how: null, about: [] };

/* ---------- small sheet that rises from the bottom ---------- */
function m26Sheet(title, html) {
  m26ShClose(); const s = document.createElement('div'); s.className = 'm26sh';
  s.innerHTML = `<div class="m26shs" data-m26close="1"></div><div class="m26shp" role="dialog" aria-label="${e(title)}"><div class="m26shh"><b>${e(title)}</b><button type="button" class="m26x0" data-m26close="1" aria-label="Close">×</button></div><div class="m26shb">${html}</div></div>`;
  document.body.appendChild(s); const f = s.querySelector('.m26shp'); f.tabIndex = -1; try { f.focus({ preventScroll: true }); } catch (x) { /* old browser */ }
}
const m26ShClose = () => document.querySelectorAll('.m26sh').forEach(x => x.remove());
document.addEventListener('click', ev => { const t = ev.target; if (t && t.closest && t.closest('[data-m26close]')) { m26ShClose(); return; } if (t && t.closest && t.closest('.m26sh a[href]')) setTimeout(m26ShClose, 0); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && document.querySelector('.m26sh')) m26ShClose(); });
window.addEventListener('hashchange', m26ShClose);

/* ---------- A. header ---------- */
const m26SalesRole = () => S.ent === 'INH' && ['Sales Executive', 'Sales Manager'].includes(S.role) && canSee('sales');
const m26Home = () => route === 'dashboard' || route === 'today' || (route === 'sales' && m26SalesRole() && typeof w9Tab === 'function' && w9Tab() === 'work');
function m26Top() {
  const top = document.getElementById('top'), cr = top && top.querySelector('.crumb'); if (!cr) return;
  const t = (cr.querySelector('.u16ct') || {}).textContent || (TITLES && TITLES[route]) || '';
  const acc = ACCT[S.ent] || { n: '', m: '' }; let many = false; try { many = typeof entCodes === 'function' ? entCodes().length > 1 : false; } catch (x) { /* one company */ }
  let html;
  if (m26Home()) html = `<button type="button" class="m26co"${many ? ' data-act="switchAcct" aria-label="Switch company"' : ' tabindex="-1"'}><b>${e(acc.n)}</b>${many ? '<span class="m26sw" aria-hidden="true">⇅</span>' : ''}</button>`;
  else {
    const more = M26_CTX.hub.length > 1 || M26_CTX.how || M26_CTX.about.length;
    html = `<button type="button" class="m26bk" data-act="pgBack" aria-label="Back">‹</button>` + (more ? `<button type="button" class="m26t" data-act="m26Pages" aria-haspopup="dialog"><b>${e(t)}</b><span aria-hidden="true">▾</span></button>` : `<span class="m26t"><b>${e(t)}</b></span>`);
  }
  let box = cr.querySelector('.m26hd'); if (!box) { box = document.createElement('div'); box.className = 'm26hd'; cr.appendChild(box); }
  box.innerHTML = html;
}

/* ---------- B. page top ---------- */
function m26Page() {
  const w = document.querySelector('#work > .wrap'); M26_CTX = { hub: [], how: null, about: [] }; if (!w) return;
  const ph = w.querySelector(':scope > .ph');
  if (ph) {
    ph.querySelectorAll('.u21hub a').forEach(a => M26_CTX.hub.push({ t: a.textContent.trim(), h: a.getAttribute('href'), on: a.classList.contains('on') }));
    const hb = ph.querySelector('.u21i, .phi'); if (hb) { M26_CTX.how = hb; }
    const keepH1 = ph.querySelector('h1 select, h1 .u23sw, .u24ph');
    ph.querySelectorAll('.pgback, .u21hub, .u21up, .u13hw, .phd, .eyebrow').forEach(x => x.classList.add('m26x'));
    if (!keepH1) ph.querySelectorAll('h1').forEach(x => x.classList.add('m26x'));
    m26Acts(ph.querySelector('.acts'));
    /* a step bar wider than the phone: bring the chosen step into view, and say there is more to the right */
    w.querySelectorAll('.u15bar').forEach(bar => { if (bar.scrollWidth <= bar.clientWidth + 4) return; bar.classList.add('m26more');
      const on = bar.querySelector('.on'); if (on && on.offsetLeft + on.offsetWidth > bar.clientWidth) bar.scrollLeft = on.offsetLeft - 16;
      const tip = () => bar.classList.toggle('m26end', bar.scrollLeft + bar.clientWidth >= bar.scrollWidth - 4); tip(); bar.addEventListener('scroll', tip, { passive: true }); });
    ph.classList.add('m26ph');
    const vis = el => !el.classList.contains('m26x') && (el.children.length ? [...el.children].some(vis) : el.textContent.trim() !== '' || el.matches('select,input,button,img,svg'));
    [...ph.children].forEach(c => { if (!vis(c)) c.classList.add('m26x'); }); if (![...ph.children].some(vis)) ph.classList.add('m26x');
  }
  /* page-level notes and SOP rule boxes go into the ▾ sheet */
  for (let x = ph ? ph.nextElementSibling : w.firstElementChild; x; x = x.nextElementSibling) {
    if (x.matches('section.card, .card, .grid, .kpis, table, .tbl, .m26home, .kanban, form')) break;
    if (x.matches('.rule, p.sm.muted, p.u21intro')) { M26_CTX.about.push(x.innerHTML); x.classList.add('m26x'); }
  }
  w.querySelectorAll(':scope > .installcard').forEach(x => { if (!m26Home()) x.classList.add('m26x'); });
}
function m26Acts(acts) {
  if (!acts || acts.dataset.m26) return; acts.dataset.m26 = '1';
  const bs = [...acts.children].filter(x => x.matches('.btn, a.btn') && !x.closest('.u14more'));
  const more = acts.querySelector(':scope > .u16more');
  if (more) { const b = more.querySelector('.u16mb'); if (b) { b.textContent = '⋯'; b.setAttribute('aria-label', 'More actions'); b.classList.add('m26dots'); } return; }
  if (bs.length < 3) return;
  const keep = bs.find(x => x.classList.contains('pri') && !x.classList.contains('dm')) || bs.find(x => x.classList.contains('u13main')) || bs[0];
  const rest = bs.filter(x => x !== keep); rest.forEach((x, i) => { x.dataset.m26i = i; x.classList.add('m26x'); });
  acts.insertAdjacentHTML('beforeend', `<button type="button" class="btn m26dots" data-act="m26Acts" aria-label="More actions">⋯</button>`);
}

/* ---------- C. bottom bar per role ---------- */
Object.assign(TAB_ICONS, {
  materials: '<path d="M3 8l9-5 9 5-9 5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
  procurement: '<path d="M4 5h2l2.2 10.2a1.5 1.5 0 001.5 1.2h7.6a1.5 1.5 0 001.5-1.1L21 8H7"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
  cost: '<path d="M7 5h10M7 9h10M10 5c3 0 5 1.6 5 4s-2 4-5 4H7l7 7"/>',
  ledger: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  sales: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  schedule: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  mb: '<path d="M4 20h16M6 16l9-9 3 3-9 9H6z"/>',
});
const M26_LBL = { dashboard: 'Home', projects: 'Projects', approvals: 'Approvals', tasks: 'Tasks', diary: 'DPR', materials: 'Material', procurement: 'Purchase', billing: 'Billing', cost: 'Finance', ledger: 'Accounts', sales: 'Sales', schedule: 'Schedule', quality: 'Quality', safety: 'Safety', mb: 'Verify', reports: 'Reports' };
const M26_BAR = {
  'MD': ['dashboard', 'projects', 'approvals', 'billing', 'sales'],
  'Site Engineer': ['dashboard', 'diary', 'materials', 'tasks'],
  'PM – Civil': ['dashboard', 'projects', 'approvals', 'tasks'],
  'Project Planning Head': ['dashboard', 'projects', 'schedule', 'approvals'],
  'PM – Commercial': ['dashboard', 'projects', 'procurement', 'approvals'],
  'Accounts': ['dashboard', 'billing', 'approvals', 'ledger'],
  'Billing Engineer': ['dashboard', 'billing', 'mb', 'approvals'],
  'Quality Engineer': ['dashboard', 'quality', 'tasks', 'approvals'],
  'Safety Officer': ['dashboard', 'safety', 'tasks', 'approvals'],
};
const M26_FILL = ['dashboard', 'projects', 'tasks', 'approvals', 'diary', 'materials', 'billing', 'reports'];
function m26BarKeys() {
  const ok = k => k === 'materials' ? canSee('procurement') && typeof V.materials === 'function' : k === 'sales' ? S.ent === 'INH' && canSee('sales') : k === 'billing' ? canSee('billing') && !(S.ent === 'INH' && S.role === 'MD') : canSee(k);
  const out = []; [...(M26_BAR[S.role] || []), ...M26_FILL].forEach(k => { if (out.length < 4 && !out.includes(k) && ok(k)) out.push(k); });
  return out;
}
mobileChrome = (o => (r, myq) => {
  o(r, myq);
  if (!m26Phone()) return;
  if (S.ent === 'INH' && ['Sales Executive', 'Sales Manager'].includes(S.role) && canSee('sales')) return;
  const bar = document.getElementById('tabbar'), app = document.getElementById('app'); if (!bar) return;
  const on = k => r === k || (k === 'dashboard' && r === 'today') || (k === 'projects' && (r.startsWith('project-') || r === 'myprojects')) || (k === 'diary' && r === 'dpr');
  bar.innerHTML = m26BarKeys().map(k => `<a href="#${k}" class="${on(k) ? 'on' : ''}"${on(k) ? ' aria-current="page"' : ''}>${svgI(k)}<span>${M26_LBL[k] || TAB_LABEL[k] || k}</span>${k === 'approvals' && myq ? `<i class="tb-cnt">${myq}</i>` : ''}</a>`).join('')
    + `<button type="button" data-act="menu" class="${app && app.classList.contains('navopen') ? 'on' : ''}">${svgI('more')}<span>More</span></button>`;
})(mobileChrome);
/* on a phone the app opens on Home, not on a page further in */
parseRoute = (o => function () { if (!(location.hash || '').replace('#', '') && m26Phone() && ACCT[S.ent] && !(S.ent === 'INH' && ['Sales Executive', 'Sales Manager'].includes(S.role))) { try { history.replaceState(history.state, '', '#dashboard'); } catch (x) { /* old browser */ } } return o.apply(this, arguments); })(parseRoute);

/* ---------- D. Home ---------- */
function m26MyProjs() {
  const L = projs().filter(p => scopeOk(p) && p.stage <= 9);
  const me = PEOPLE[S.role], mine = ['PM – Civil', 'Project Planning Head', 'PM – Commercial', 'Site Engineer'].includes(S.role) ? L.filter(p => (p.team && Object.values(p.team).some(v => v === me)) || p.pm === me) : [];
  return (mine.length ? mine : L).sort((a, b) => ((a.stage >= 4 && a.stage <= 8) ? 0 : 1) - ((b.stage >= 4 && b.stage <= 8) ? 0 : 1) || String(a.code).localeCompare(String(b.code)));
}
const m26Ic = (k, ic) => `<span class="m26ic m26ic-${k}" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ic}</svg></span>`;
const M26_SC = {
  dpr: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
  punch: '<circle cx="12" cy="10" r="3"/><path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/>',
  alerts: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>',
  ask: '<path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z"/><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  reports: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  tasks: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17"/>',
};
function m26HomeHtml(orig) {
  const myq = pendingFor(S.role).length, me = typeof meK === 'function' ? meK() : '';
  const myT = (S.tasks || []).filter(t => entOk(P(t.pid)) && t.who === me && !T_FINAL.includes(tSt(t)) && tSt(t) !== 'Draft').length;
  const pids = new Set(projs().filter(scopeOk).map(p => p.id));
  const mat = canSee('procurement') ? (S.indents || []).filter(i => pids.has(i.pid) && !/PO raised|Received|Closed|Rejected|Returned|Cancel|Issued/i.test(i.status || '')).length : null;
  let al = 0; try { al = alerts().filter(a => !a.to || a.to === S.role).length; } catch (x) { /* alerts not ready */ }
  const cnt = (l1, l2, n, act, extra) => `<button type="button" class="m26c" data-act="m26Go" ${act}${extra || ''}><span><b>${l1}</b><small>${l2} ↗</small></span><em>${n}</em></button>`;
  let html = `<div class="m26cnts">${cnt('Approvals', 'pending', myq, 'data-h="#approvals"')}${mat != null ? cnt('Material', 'pending', mat, 'data-h="#materials"') : cnt('Alerts', 'for you', al, 'data-h="#alerts"')}${cnt('To do', 'pending', myT, 'data-h="#tasks" data-mine="1"')}</div>`;
  /* shortcuts */
  const sc = [];
  if (canSee('diary') && execP().length && !['Accounts', 'Sales Executive', 'Sales Manager', 'Billing Engineer'].includes(S.role)) sc.push(['dpr', 'DPR', 'data-act="newDpr"']);
  if (canSee('attendance')) sc.push(['punch', 'Punch in', 'data-act="m26Go" data-h="#attendance"']);
  if (canSee('reports')) sc.push(['reports', 'Reports', 'data-act="m26Go" data-h="#reports"']);
  sc.push(['alerts', 'Alerts', 'data-act="m26Go" data-h="#alerts"']); sc.push(['ask', 'Ask', 'data-act="chatOpen"']);
  html += `<div class="m26scs">${sc.slice(0, 4).map(([k, l, a]) => `<button type="button" class="m26s" ${a}>${m26Ic(k, M26_SC[k])}<span>${l}</span></button>`).join('')}</div>`;
  /* "Waiting for you" from the page as it was (Site Engineer's Today) */
  if (orig) { try { const R = u15Dom(orig); const wf = [...R.querySelectorAll('section.card')].find(c => /^Waiting for you/.test(u15H3(c))); if (wf) html += `<div class="m26wf">${wf.outerHTML}</div>`; } catch (x) { /* page without it */ } }
  /* projects */
  const L = m26MyProjs(), inhAny = S.ent === 'INH';
  const moneyOk = S.role === 'MD' || (canSee(inhAny ? 'sales' : 'billing') && S.role !== 'Sales Executive'), payOk = S.role === 'MD' || canSee('billing');
  let R = { rows: [] }; if (moneyOk) try { R = dashRec(); } catch (x) { /* no money figures */ }
  const outAmt = p => (S.contractorBills || []).filter(b => b.pid === p.id && b.status === 'Paid').reduce((s, b) => s + Math.round(b.paidAmt || cbCalc(b).net || 0), 0);
  const newBtn = S.ent === 'EPC' && S.role === 'MD' ? `<button type="button" class="btn m26np" data-act="u23New">+ Project</button>` : S.ent === 'INH' && typeof prjCan === 'function' && prjCan() ? `<button type="button" class="btn m26np" data-act="m26Go" data-h="#sales/prj">+ Project</button>` : '';
  const card_ = p => { const pc = Math.max(0, Math.min(100, Math.round(+p.act || 0))), rw = (R.rows || []).find(r => r.p.id === p.id), stg = (STAGES[p.stage - 1] || {}).t || '';
    return `<a class="m26pc" href="#project-${e(p.id.toLowerCase())}"><div class="m26pt"><b>${e(p.short || p.name)}</b><span>${pc}%</span></div><div class="m26ps">${e(p.loc || '')}${p.loc ? ' · ' : ''}${e(p.code)}${stg ? ' · ' + e(stg) : ''}</div>
      <div class="m26pb" aria-hidden="true"><i style="width:${pc}%"></i></div>
      ${moneyOk ? `<div class="m26io"><span class="in">${inr(rw ? rw.b : 0)} In</span>${payOk ? `<span class="out">${inr(outAmt(p))} Out</span>` : '<span></span>'}<span class="go" aria-hidden="true">›</span></div>` : ''}</a>`; };
  html += `<div class="m26plh"><h2>Projects <span>(${L.length})</span></h2>${newBtn}</div>` + (L.length ? L.slice(0, 12).map(card_).join('') + (L.length > 12 ? `<a class="btn m26all" href="#projects">All ${L.length} projects ›</a>` : '') : `<div class="empty">No project yet.</div>`);
  if (orig) html += `<button type="button" class="m26full" data-act="m26Full">${S.role === 'Site Engineer' ? 'Full Today page' : 'Full dashboard'} ›</button>`;
  return `<div class="m26home">${html}</div>`;
}
['dashboard', 'today'].forEach(k => { if (typeof V[k] !== 'function') return; V[k] = (o => (...a) => {
  const s = o(...a); if (!m26Phone() || S.m26DashMode === 'full' || typeof s !== 'string') return s;
  if (S.ent === 'INH' && ['Sales Executive', 'Sales Manager'].includes(S.role)) return s;
  try { return m26HomeHtml(s); } catch (x) { console.error('mob26 home', x); return s; }
})(V[k]); });

/* ---------- E. Tasks ---------- */
if (typeof V.tasks === 'function') V.tasks = (o => (...a) => {
  if (!m26Phone()) return o(...a);
  const v0 = S.taskView; if (!v0 || v0 === 'board') S.taskView = 'list';
  let s; try { s = o(...a); } finally { if (!v0) delete S.taskView; else S.taskView = v0; }
  return s;
})(V.tasks);
function m26Tasks(w) {
  if (route !== 'tasks') return;
  [...w.children].filter(x => x.matches('.kpis, .u16kmr')).forEach(x => x.classList.add('m26x'));   /* the chips show the counts */
  const rows = [...w.children].filter(x => x.matches('div.row') && x.querySelector('select'));
  rows.forEach(r => { r.classList.add('m26filt'); if (!S.m26fOpen) r.classList.add('m26x'); });
  if (rows.length && !w.querySelector('.m26fbtn')) { const n = rows.reduce((c, r) => c + [...r.querySelectorAll('select')].filter(s => s.value).length, 0);
    rows[0].insertAdjacentHTML('beforebegin', `<button type="button" class="btn m26fbtn" data-act="m26Filt" aria-expanded="${!!S.m26fOpen}">⛉ Filters${n ? ` · ${n} on` : ''}</button>`); }
}

/* ---------- actions ---------- */
Object.assign(ACT15, {
  m26Go: d => { if (d.mine) { S.taskShowSel = 'mine'; S.taskView = 'list'; } const h = d.h || '#dashboard'; if (/^#sales\//.test(h) && typeof w9GoLink === 'function') { location.hash = h; return; } location.hash = h; },
  m26Full: () => { S.m26DashMode = 'full'; rerender(); },
  m26Simple: () => { S.m26DashMode = ''; rerender(); },
  m26Filt: () => { S.m26fOpen = !S.m26fOpen; rerender(); },
  m26Acts: () => { const acts = document.querySelector('#work .m26ph .acts'); if (!acts) return; const hid = [...acts.querySelectorAll('[data-m26i]')];
    m26Sheet('More actions', hid.map(b => `<button type="button" class="m26si" data-m26p="${e(b.dataset.m26i)}">${e(b.textContent.trim())}</button>`).join('')); },
  m26Pages: () => { const c = M26_CTX;
    const hub = c.hub.length > 1 ? `<div class="m26sg">${c.hub.map(x => `<a class="m26si${x.on ? ' on' : ''}" href="${e(x.h)}"${x.on ? ' aria-current="page"' : ''}>${e(x.t)}${x.on ? ' <span aria-hidden="true">✓</span>' : ''}</a>`).join('')}</div>` : '';
    const how = c.how ? `<button type="button" class="m26si" data-m26how="1">ⓘ How this works</button>` : '';
    const ab = c.about.length ? `<div class="m26about">${c.about.map(t => `<div>${t}</div>`).join('')}</div>` : '';
    m26Sheet((document.querySelector('#top .m26t b') || {}).textContent || 'This page', hub + how + ab); },
});
document.addEventListener('click', ev => { const t = ev.target; if (!t || !t.closest) return;
  const p = t.closest('[data-m26p]'); if (p) { const b = document.querySelector(`#work .m26ph .acts [data-m26i="${p.dataset.m26p}"]`); m26ShClose(); if (b) b.click(); return; }
  if (t.closest('[data-m26how]')) { m26ShClose(); if (M26_CTX.how && document.body.contains(M26_CTX.how)) M26_CTX.how.click(); } });

/* ---------- after every render ---------- */
render = (o => function () {
  const r = o.apply(this, arguments);
  try {
    const on = m26Phone(); document.body.classList.toggle('m26', on);
    if (on) { m26Page(); m26Top(); const w = document.querySelector('#work > .wrap'); if (w) { m26Tasks(w); if (m26Home() && S.m26DashMode === 'full' && !w.querySelector('.m26simple')) w.insertAdjacentHTML('afterbegin', `<button type="button" class="btn m26simple" data-act="m26Simple">‹ Simple home</button>`); } }
  } catch (x) { console.error('mob26', x); }
  return r;
})(render);
try { matchMedia(PHONE_MQ).addEventListener('change', () => { try { render(); } catch (x) { /* not ready */ } }); } catch (x) { /* old browser */ }
