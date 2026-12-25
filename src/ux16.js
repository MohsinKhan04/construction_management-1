/* ================= Construction screens UI/UX pass — phase 3: menu and page layout =================
   Owner: "Yes, do all the phases" (review "Construction modules UX review", 14 Dec 2026). Loaded after ux15.js, before lang.js.
   A. Menu of 33 items: Status board becomes a view inside Dashboard, WBS templates and the RACI template live in Setup, the
      project's RACI is on its Team tab, Activity log is under Admin (NAV in shell.js), Glossary under Knowledge. The three
      folded items stay module ticks (Roles & access) and their old links open the new place.
   Sales & CRM, the figures and the approval chains are untouched; Matri Globe and Vardan both keep working. */

/* ---------- A. menu ---------- */
const U16_HIDE = ['status', 'wbstemplates', 'raci'];   /* module ticks kept; content now in Dashboard › Status, Setup › Project templates, project › Team */
uxNav = (o => () => o().map(([g, c, it]) => [g, c, it.filter(x => !U16_HIDE.includes(x[0]))]))(uxNav);
canSee = (o => k => k === 'glossary' ? true : o(k))(canSee);   /* the glossary is for everyone */
const u16Rep = h => { try { history.replaceState(history.state, '', h); } catch (x) { /* old browser */ } };
let u16DashV = '';   /* open view of the Dashboard: '' = Overview, 'status'. Kept only while the page is open — coming back always starts on Overview (owner, 25 Dec 2026) */
parseRoute = (o => function () {
  const was = route, r0 = o.apply(this, arguments);
  try {
    if (route === 'dashboard' && was !== 'dashboard') u16DashV = '';
    if (route === 'status') { route = 'dashboard'; u16DashV = canSee('status') ? 'status' : ''; u16Rep('#dashboard'); }
    else if (route === 'raci') {
      const pid = S.pf && S.pf !== 'ALL' && (S.raci || {})[S.pf] && P(S.pf) && entOk(P(S.pf)) ? S.pf : null;
      if (pid && canSee('projects')) { S.pTab = S.pTab || {}; S.pTab[pid] = 'team'; route = 'project-' + pid.toLowerCase(); u16Rep('#' + route); }
      else if (canSee('setup')) { route = 'setup'; S.cfgTab = 'templates'; S.cfgSubTab = 'raci'; u16Rep('#setup'); }
    }
  } catch (x) { console.error('ux16 route', x); }
  return r0;
})(parseRoute);

/* the project's RACI on its Team tab (letters with one Edit per row, as the template in Setup) */
function u16RaciCard(p) {
  const M = (S.raci || {})[p.id]; if (!M) return card('Project RACI', `<div class="empty">The RACI is copied from the template when the project's WBS is assigned.</div>`);
  const ed = canSee('raci');
  return card('Project RACI · who does what', raciTbl(M, p.id, ed, (S.team || {})[p.id]), ed ? `<button type="button" class="btn sm" data-act="u16RaciReset" data-pid="${e(p.id)}">Reset to template</button>` : '<span class="sm muted">Read only for you.</span>', true);
}
raciTeamCard = (o => function (p) { const s = o.apply(this, arguments); if (typeof s !== 'string') return s;
  return s.replace(/<a class="btn sm" href="#raci" data-act="pfGo" data-pid="[^"]*">Open RACI<\/a>/, `<button type="button" class="btn sm" data-act="pTab" data-pid="${e(p.id)}" data-v="team">Open RACI</button>`); })(raciTeamCard);
projPage = (o => function (p, P_) { const s = o.apply(this, arguments); try { if (typeof s === 'string' && ((S.pTab || {})[p.id] === 'team')) return s.replace(/<button type="button" class="btn sm" data-act="pTab" data-pid="[^"]*" data-v="team">Open RACI<\/button>/, '').replace(/<\/div>\s*$/, u16RaciCard(p) + '</div>'); } catch (x) { console.error('ux16 team', x); } return s; })(projPage);

/* Glossary (Knowledge): the words the app uses, in plain language — the same list that explains a word on first use (ux12) */
const U16_TERMS = [
  ['CAPA', 'Corrective and preventive action', 'What will be done to put a problem right and to stop it happening again.'],
  ['Disposition', 'Disposition', 'The decision on work that is not to specification: rework, repair, use as is (concession) or reject.'],
  ['Concession', 'Concession (use as is)', 'Accepting work that is slightly off the specification, approved by the MD, without rework.'],
  ['Submittal', 'Submittal', 'A drawing, sample or product sent to the client or consultant for approval before it is used.'],
  ['Handover gate', 'Handover gate', 'The check that snags are closed and the handover documents are complete before the project is handed over.'],
  ['Gate', 'Stage gate', 'The check at the end of a project stage before the next stage starts.'],
  ['Landed cost', 'Landed cost', 'The price of material delivered to site: rate less discount, plus freight and GST.'],
  ['L1', 'Lowest quote (L1)', 'The vendor with the lowest price for an item.'],
  ['D-nn', 'SOP form number', 'D-08, D-29 and the like are the numbers of the forms in the company\'s SOP manual; click one to open its page.'],
  ['Punch in', 'Punch in', 'Marking your attendance at the site from your phone; the location is checked against the site\'s radius.'],
  ['Re-order level', 'Re-order level', 'The stock below which material should be indented again.']
];
const u16Terms = () => { const seen = new Set(), out = []; U16_TERMS.concat(typeof UX_TERMS !== 'undefined' ? UX_TERMS : []).forEach(([a, b, c]) => { const k = c.toLowerCase(); if (seen.has(k)) return; seen.add(k); out.push([a, b, c]); }); return out.sort((x, y) => x[0].localeCompare(y[0], 'en', { sensitivity: 'base' })); };
V.glossary = () => {
  const q = String(S.glossQ || '').trim().toLowerCase(), all = u16Terms(), L = q ? all.filter(t => t.join(' ').toLowerCase().includes(q)) : all;
  return head('Glossary', 'The words used in the app, in plain language.') +
    `<div class="row" style="gap:8px;flex-wrap:wrap;margin:0 0 12px"><input type="text" id="u16gq" class="u16gq" data-bind="glossQ" autocomplete="off" value="${e(S.glossQ || '')}" placeholder="Find a word" aria-label="Find a word" style="max-width:320px"><span class="sm muted">${L.length} of ${all.length} words</span></div>` +
    card('Words explained', L.length ? `<dl class="u16gl">${L.map(([a, b, c]) => `<div><dt><b>${e(a)}</b>${b && b !== a ? ` <span class="muted">· ${e(b)}</span>` : ''}</dt><dd>${e(c)}</dd></div>`).join('')}</dl>` : '<div class="empty">No word matches. Try a shorter word.</div>');
};

Object.assign(ACT15, {
  u16RaciReset: d => { const p = P(d.pid); if (!p || !canSee('raci') || !S.raciT) return; if (!confirm(`Replace the RACI of ${p.short} with the standard template? Changes made for this project are lost.`)) return;
    S.raci[p.id] = JSON.parse(JSON.stringify(S.raciT)); log(`RACI of ${p.code} reset to the template`, p.id, 'Planning'); toast('RACI reset to the template'); rerender(); }
});

/* ---------- B. one project switch in the top bar: the page's own project picker (data-bind "pf", the same choice on every
              page) moves into the top bar on screens 1280 px and wider (measured: below that the top bar has no room for it
              next to the name and sign-out); phones, tablets and small laptops keep it on the page. Sales & CRM keeps its own.
              While it is there, the company chip shows only its badge below 1440 px (the company name is in the side menu). ---------- */
const U16_TB_MQ = '(min-width:1280px)';
const u16Wide = () => !document.body.classList.contains('w9') && !!window.matchMedia && !matchMedia(PHONE_MQ).matches && matchMedia(U16_TB_MQ).matches;
function u16TopPf() {
  const ctx = document.querySelector('#top .ctx'), acts = document.querySelector('#work .ph .acts'); if (!ctx) return;
  const cr = document.querySelector('#top .crumb');   /* the page title gets "…" when there is no room (a bare text node cannot) */
  if (cr) [...cr.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { const sp = document.createElement('span'); sp.className = 'u16ct'; n.replaceWith(sp); sp.appendChild(n); } });
  const inTop = ctx.querySelector('.u16tbpf select[data-bind="pf"]'), inPage = acts && acts.querySelector(':scope > select[data-bind="pf"]');
  if (u16Wide()) { if (inPage && !inTop) { const w = document.createElement('span'); w.className = 'u16tbpf'; w.title = 'Project — the pages follow this choice'; w.appendChild(inPage); const gs = ctx.querySelector('.gs'); if (gs) gs.after(w); else ctx.prepend(w); } }
  else if (inTop) { if (acts) acts.prepend(inTop); else inTop.remove(); ctx.querySelectorAll('.u16tbpf').forEach(x => x.remove()); }
  const on = !!ctx.querySelector('.u16tbpf select'); document.body.classList.toggle('u16tb', on);
  const chip = ctx.querySelector('.acctchip'); if (chip && !chip.title) chip.title = [...chip.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() || chip.textContent.trim();
}
if (window.matchMedia) { const mq = matchMedia(U16_TB_MQ); const f = () => { try { u16TopPf(); } catch (x) { console.error('ux16 top', x); } }; if (mq.addEventListener) mq.addEventListener('change', f); else if (mq.addListener) mq.addListener(f); }

/* ---------- C. the same page layout everywhere (construction pages; Sales & CRM has its own):
              tabs directly under the title · at most 4 figure tiles, the rest behind "Show N more" · one main header button,
              the others under "More ▾" (a page header with three or more buttons) ---------- */
const U16_DASH_ORDER = { se: ['dpr', 'ncr', 'esc', 'Your projects', 'apr', 'book'], all: ['book', 'rec', 'esc', 'dpr', 'ncr', 'apr'] };   /* "Your approvals" repeats "Needs your attention" */
const u16Key = x => x.dataset.k || ((x.querySelector('.l') || {}).textContent || '').trim();
function u16Tiles(wrap) {
  const kp = wrap.querySelector(':scope > .kpis'); if (!kp) return;
  let ks = [...kp.children].filter(x => x.matches('.kpi')); if (ks.length <= 4) return;
  if (route === 'dashboard') { const ord = (typeof isSE === 'function' && isSE()) ? U16_DASH_ORDER.se : U16_DASH_ORDER.all; ks.sort((a, b) => { const i = ord.indexOf(u16Key(a)), j = ord.indexOf(u16Key(b)); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); }); ks.forEach(x => kp.appendChild(x)); if (dashNew()) { kp.classList.add('dashk'); return; } }   /* the Director's dashboard of Matri Globe shows all its figures at once, in smaller boxes (owner, 25 Dec 2026) */
  const open = !!(S.u16kOpen || {})[route], rest = ks.slice(4);
  rest.forEach(x => x.classList.toggle('u16kx', !open));
  kp.insertAdjacentHTML('afterend', `<div class="u16kmr"><button type="button" class="u16km" data-act="u16Kpi" aria-expanded="${open}">${open ? 'Show fewer figures' : `Show ${rest.length} more figure${rest.length > 1 ? 's' : ''}`}</button></div>`);
}
function u16Head(ph) {
  const acts = ph && ph.querySelector('.acts'); if (!acts || acts.querySelector('input:not([type=hidden]), .u16more')) return;
  const bs = [...acts.children].filter(x => x.matches('button, a.btn') && !x.hidden && getComputedStyle(x).display !== 'none'); if (bs.length < 3) return;
  const keep = bs.find(b => b.classList.contains('u13main')) || bs.find(b => b.classList.contains('pri') && !b.classList.contains('dm')) || bs.find(b => b.classList.contains('pri')) || bs[bs.length - 1];
  const rest = bs.filter(b => b !== keep && !b.classList.contains('u16keep')); if (!rest.length) return;   /* u16keep: stays in view (Safety's "Report incident") */
  rest.forEach(b => { b.classList.remove('btn', 'sm', 'pri', 'dm', 'u13dup'); b.setAttribute('role', 'menuitem'); if (b.tagName === 'BUTTON') b.type = 'button'; b.remove(); });
  const first = bs.find(b => b === keep || b.classList.contains('u16keep'));   /* "More ▾" before the buttons that stay in view */
  first.insertAdjacentHTML('beforebegin', `<span class="u14more u16more"><button type="button" class="btn u14mb u16mb" aria-haspopup="menu" aria-expanded="false" title="More actions">More ▾</button><span class="u14mm" role="menu" hidden>${rest.map(b => b.outerHTML).join('')}</span></span>`);
}
function u16Layout() {
  if (document.body.classList.contains('w9')) return;
  const wrap = document.querySelector('#work > .wrap'); if (!wrap) return;
  const ph = wrap.querySelector(':scope > .ph'), tabs = wrap.querySelector(':scope > .tabs'), kp = wrap.querySelector(':scope > .kpis');
  if (ph && tabs && kp && (kp.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING)) ph.after(tabs);
  u16Tiles(wrap); u16Head(ph);
}
window.erpPost = (o => () => { if (o) o(); try { u16Layout(); } catch (x) { console.error('ux16 layout', x); } try { u16TopPf(); } catch (x) { console.error('ux16 top', x); } })(window.erpPost);

/* ---------- D. Dashboard: "Overview" and "Status" (the status board of every project, formerly its own menu item) ---------- */
V.dashboard = (o => (...a) => {
  const s = o(...a); if (typeof s !== 'string' || !canSee('status') || (typeof isSE === 'function' && isSE())) return s;
  try {
    const st = u16DashV === 'status', R = u15Dom(s), ph = u15Kid(R, x => x.classList.contains('ph')); if (!ph) return s;
    const sw = `<div class="tabs u16dv" role="tablist" aria-label="Dashboard view"><button type="button" role="tab" aria-selected="${!st}" class="${st ? '' : 'on'}" data-act="u16DashView" data-v="">Overview</button><button type="button" role="tab" aria-selected="${st}" class="${st ? 'on' : ''}" data-act="u16DashView" data-v="status">Status of every project</button></div>`;
    if (!st) { ph.after(u15Dom(sw)); return u15Html(R); }
    const B = u15Dom(V.status()), bph = u15Kid(B, x => x.classList.contains('ph')); if (bph) bph.remove();
    while (ph.nextSibling) ph.nextSibling.remove();
    ph.after(u15Dom(sw + `<p class="sm muted u16dvp">Every project scored on seven dimensions from live register data. Red on schedule, or two reds anywhere, makes the project Critical; one red or two ambers makes it At risk.</p>`), B);
    return u15Html(R);
  } catch (x) { console.error('ux16 dashboard', x); return s; }
})(V.dashboard);

/* ---------- E. the project overview behind a row of the Status matrix (owner, 25 Dec 2026: "we should see overview of that details") ----------
   What is open on the project, from the records themselves and by the same rules as pStatus() / pjDim(): critical areas first, then at risk,
   then anything else still open. Details of an area show only to those who may open its page; the others keep the matrix's own words. */
const ST_TOP = 3;   /* rows per area; the rest is counted */
const stDays = n => `${n} day${n === 1 ? '' : 's'}`;
const stMoney = p => S.role === 'MD' || (canSee(p.ent === 'INH' ? 'sales' : 'billing') && S.role !== 'Sales Executive');   /* same rule as the project page's money box */
/* one area: { t: title, r: rating, h: the point in one line, rows: [[what, detail, figure, red?]] } or null when nothing is open */
function stArea(p, k, st) {
  const pid = p.id, r = st.dims[k].r, A = { t: k, r, h: '', rows: [] };
  if (k === 'Schedule') {
    if (!canSee('schedule') && !canSee('projects') || p.stage >= 9 || p.stage < 6) return null;
    const slip = diff(p.end, p.fend), gap = p.plan - p.act;
    A.rows = (S.acts[pid] || []).filter(a => !a.ms && a.pc < 100 && diff(a.bf, a.af) > 3).sort((x, y) => (y.crit ? 1 : 0) - (x.crit ? 1 : 0) || diff(y.bf, y.af) - diff(x.bf, x.af))
      .map(a => [a.n, `${a.pc}% done · planned finish ${fds(a.bf)}, now ${fds(a.af)}${a.crit ? ' · holds up the handover' : ''}`, stDays(diff(a.bf, a.af)) + ' late', 1]);
    A.h = [slip > 0 ? `Handover is ${stDays(slip)} late` : '', gap > 0 ? `work is ${gap}% behind plan` : '', A.rows.length ? `${A.rows.length} ${A.rows.length === 1 ? 'activity' : 'activities'} running late` : ''].filter(Boolean).join(' · ');
  } else if (k === 'Cost') {
    if (!canSee('cost')) return null; const F = pjFig(p); if (!F.rows.length) return null;
    A.rows = F.rows.filter(x => x.f > x.b).sort((x, y) => (y.f - y.b) - (x.f - x.b)).map(x => [x.h, `budget ${inr(x.b)} · forecast ${inr(x.f)}`, inr(x.f - x.b) + ' over', 1]);
    const o = F.f - F.b; A.h = `Forecast ${inr(F.f)} against a budget of ${inr(F.b)}${o > 0 ? ` — ${inr(o)} over` : ''}`;
  } else if (k === 'Quality') {
    if (!canSee('quality')) return null;
    const T = S.tests.filter(t => t.pid === pid && t.r28 != null && t.req && t.r28 < t.req), N = S.ncrs.filter(n => n.pid === pid && !n.closed).sort((x, y) => openNcrAge(y) - openNcrAge(x));
    A.rows = T.map(t => ['Cube test failed' + (t.loc ? ' — ' + t.loc : ''), `28-day strength ${t.r28}, needed ${t.req} N/mm²`, 'Failed', 1]).concat(N.map(n => [n.d, [n.loc, n.sev, n.resp ? 'with ' + n.resp : ''].filter(Boolean).join(' · '), `open ${stDays(openNcrAge(n))}`, openNcrAge(n) > 7]));
    A.h = [N.length ? `${N.length} quality defect${N.length === 1 ? '' : 's'} (NCR) open` : '', T.length ? `${T.length} failed cube test${T.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
  } else if (k === 'Safety') {
    if (!canSee('safety')) return null; const sf = S.safety[pid] || {}, I = S.incidents.filter(i => i.pid === pid && !i.closed), O = (sf.inspNotOk || []).slice().sort((x, y) => y.days - x.days);
    A.rows = I.map(i => [i.d || i.type || 'Incident', [i.type, i.loc, i.dt || i.date ? fds(String(i.dt || i.date).slice(0, 10)) : ''].filter(Boolean).join(' · '), 'Incident open', 1]).concat(O.map(x => [x.item, 'found "Not OK" at site inspection', `for ${stDays(x.days)}`, x.days >= 3]));
    A.h = [sf.lti ? `${sf.lti} lost-time injury` : '', I.length ? `${I.length} incident${I.length === 1 ? '' : 's'} not closed` : '', O.length ? `${O.length} unsafe item${O.length === 1 ? '' : 's'} at site` : ''].filter(Boolean).join(' · ');
  } else if (k === 'Procurement') {
    if (!canSee('procurement')) return null;
    A.t = 'Material';
    A.rows = (S.mm[pid] || []).filter(m => !isDirectMat(m.item, m.unit)).map(m => ({ m, s: bookStock(pid, m.item), po: openPoBal(pid, m.item), due: S.pos.filter(o => o.pid === pid && o.item === m.item && o.due && o.qty - poRec(o) > 0).map(o => o.due).sort()[0] }))
      .filter(x => x.s < x.m.min).sort((x, y) => (x.po > 0 ? 1 : 0) - (y.po > 0 ? 1 : 0) || String(x.due || '9').localeCompare(String(y.due || '9')))
      .map(x => [x.m.item, `${fq(x.s, x.m.unit)} ${x.m.unit} in stock, minimum ${fq(x.m.min, x.m.unit)}${x.po > 0 ? ` · ${fq(x.po, x.m.unit)} ${x.m.unit} on order` : ''}`, x.po > 0 ? (x.due ? (x.due < TODAY ? `delivery ${stDays(diff(x.due, TODAY))} late` : `due ${fds(x.due)}`) : 'on order') : 'not ordered', !(x.po > 0) || (x.due && x.due < TODAY)]);
    A.h = A.rows.length ? `${A.rows.length} material${A.rows.length === 1 ? '' : 's'} below minimum stock` : '';
  } else if (k === 'Cash') {
    if (!stMoney(p)) return null; const inh = p.ent === 'INH'; A.t = inh ? 'Customer payments' : 'Client payments';
    const it = dashRec().items.filter(x => x.p.id === pid);
    A.rows = inh ? it.sort((x, y) => y.od - x.od).map(x => [`Unit ${x.b.unit || x.b.id}`, x.b.cust || x.b.name || '', inr(x.od) + ' overdue', 1])
      : it.filter(x => x.a && x.a.d > 0).sort((x, y) => y.a.d - x.a.d).map(x => [`Bill ${x.bill.id}${x.bill.period ? ' — ' + x.bill.period : ''}`, `was due ${fds(x.bill.due)} · ${stDays(x.a.d)} overdue`, inr(x.a.bal), x.a.d > 30]);
    const od = inh ? it.reduce((s, x) => s + x.od, 0) : it.filter(x => x.a && x.a.d > 0).reduce((s, x) => s + x.a.bal, 0); A.h = od > 0 ? `${inr(od)} overdue from ${inh ? 'customers' : 'the client'}` : '';
  } else if (k === 'Reporting') {
    if (!canSee('diary') || p.stage !== 7) return null; A.t = 'Daily reports';
    const miss = []; let d = addDays(TODAY, -1); for (let i = 0; i < 6; i++) { if (dow(d) !== 0) { if (!S.dprs.some(x => x.pid === pid && x.date === d)) miss.push(d); else break; } d = addDays(d, -1); }
    if (!miss.length) return null; A.rows = [[`No daily report for ${miss.reverse().map(fds).join(', ')}`, p.se ? 'Site Engineer: ' + p.se : '', '', 0]]; A.h = `${miss.length} daily report${miss.length === 1 ? '' : 's'} missing`;
  }
  return A.rows.length || r === 'R' || r === 'A' ? A : null;
}
function stInfoPop(p) {
  const go = canSee('projects'), st = pStatus(p), inh = p.ent === 'INH', on = p.stage >= 6 && p.stage < 9, slip = diff(p.end, p.fend), gap = p.act - p.plan;
  const box = (l, v, s, bad) => `<div class="stbx"><span class="l">${l}</span><b>${v}</b><span class="s${bad ? ' bad' : ''}">${s}</span></div>`;
  const B = [];
  if (p.stage >= 6) B.push(box('Work done', p.act + '%', gap < 0 ? `${-gap}% behind plan (${p.plan}%)` : `plan ${p.plan}%`, gap < -5));
  B.push(p.stage >= 9 ? box('Handover', 'Handed over', fd(p.end)) : box('Handover', fd(on && p.fend ? p.fend : p.end), on && slip > 0 ? `${stDays(slip)} late · contract ${fd(p.end)}` : on ? 'on the contract date' : p.start ? 'starts ' + fd(p.start) : '', on && slip > 0));
  if (stMoney(p)) { const R = dashRec().rows.find(x => x.p.id === p.id) || { b: 0, bal: 0, od: 0 }; B.push(box(inh ? 'Received from customers' : 'Received from client', inr(R.b), R.bal > 0 ? `${inr(R.bal)} to collect${R.od > 0 ? ` · ${inr(R.od)} overdue` : ''}` : 'nothing to collect', R.od > 0)); }
  if (canSee('cost')) { const F = pjFig(p); if (F.rows.length) B.push(box('Forecast cost', inr(F.f), F.f > F.b ? `${inr(F.f - F.b)} over budget` : 'within budget', F.f > F.b)); }
  else if (canSee('projects') && p.value) B.push(box('Value', inr(p.value + (p.vars || 0)), ''));
  const li = ([a, b, c, bad]) => `<li><div><b>${e(a)}</b>${b ? `<span>${e(b)}</span>` : ''}</div>${c ? `<em class="${bad ? 'bad' : ''}">${e(c)}</em>` : ''}</li>`;
  const sec = (t, pl, h, rows) => `<section class="stsec"><header><h4>${t}</h4>${pl}${h ? `<p>${e(h)}</p>` : ''}</header>${rows.length ? `<ul>${rows.slice(0, ST_TOP).map(li).join('')}</ul>${rows.length > ST_TOP ? `<p class="sm muted stmr">and ${rows.length - ST_TOP} more</p>` : ''}` : ''}</section>`;
  const O = { R: 0, A: 1, G: 2, N: 3 }, all = DIMS.map(k => [k, stArea(p, k, st)]), open = all.filter(x => x[1]).sort((x, y) => O[x[1].r] - O[y[1].r]);
  const rest = all.filter(x => !x[1] && st.dims[x[0]].r !== 'N').map(([k]) => `<li><b>${k}</b> <span class="${{ R: 'bad', A: 'warn' }[st.dims[k].r] || ''}">${e(st.dims[k].t)}</span></li>`);
  const AP = canSee('approvals') ? S.approvals.filter(a => a.pid === p.id && a.status === 'Pending' && !(S.role === 'Sales Executive' && /^crm/.test(a.kind || ''))).sort((x, y) => String(apDue(x)).localeCompare(String(apDue(y)))) : [];
  const D = canSee('diary') ? S.dprs.filter(x => x.pid === p.id).sort((x, y) => x.date < y.date ? 1 : -1)[0] : null, L = D ? D.lab || [] : [];
  const pres = L.reduce((n, l) => n + (+l.pres || 0), 0), plan = L.reduce((n, l) => n + (+l.plan || 0), 0), ms = on ? (S.acts[p.id] || []).filter(a => a.ms && a.pc < 100).sort((x, y) => String(x.af || x.bf).localeCompare(String(y.af || y.bf)))[0] : null;
  const seN = ((S.team || {})[p.id] || {}).SE || p.se;
  const facts = [['Client', p.client], ['Location', p.loc], ['Scope', p.scope], ['Value', canSee('projects') && p.value ? inr(p.value + (p.vars || 0)) + (p.vars ? ` (includes ${inr(p.vars)} variations)` : '') : ''], ['Project manager', p.pm], ['Site engineer', seN && seN !== '—' ? seN : ''], ['Next milestone', ms ? `${ms.n} — ${fd(ms.af || ms.bf)}` : '']];
  modal(e(p.name || p.short), `<p class="sthd">${pill(p.stage === 9 ? 'DLP' : ragTxt[st.overall], p.stage === 9 ? 'info' : ragTone[st.overall])}<span class="muted">${e(p.code)} · ${e(inh ? STAGES[p.stage].inh : STAGES[p.stage].t)}</span></p><div class="stbxs">${B.join('')}</div>` +
    (open.length ? `<h3 class="sth3">Needs attention</h3>` + open.map(([, a]) => sec(a.t, pill(a.r === 'R' ? 'Critical' : a.r === 'A' ? 'At risk' : 'Open', a.r === 'R' ? 'bad' : a.r === 'A' ? 'warn' : 'info'), a.h, a.rows)).join('') : `<p class="stok">${p.stage < 6 ? 'Site work has not started yet.' : 'Nothing is open on this project.'}</p>`) +
    (AP.length ? sec('Waiting for approval', '', '', AP.map(a => [a.t, `${apAmt(a) ? inr(apAmt(a)) + ' · ' : ''}raised by ${a.from || '—'}`, `with ${approvalRole(a)}`, 0])) : '') +
    (D ? sec('Last daily report', '', `${fd(D.date)}${L.length ? ` · ${pres} of ${plan} planned workers present` : ''}`, (D.acts || []).filter(a => +a.act > 0).map(a => [a.n, a.loc || '', `${a.act} of ${a.plan} ${a.u || ''}`, 0])) : '') +
    (rest.length ? `<section class="stsec"><header><h4>${open.length ? 'Other areas' : 'Areas'}</h4></header><ul class="strest">${rest.join('')}</ul></section>` : '') +
    `<section class="stsec"><header><h4>Project</h4></header><dl class="kv u19kv">${facts.filter(x => x[1]).map(([a, b]) => `<dt>${a}</dt><dd>${e(b)}</dd>`).join('')}</dl></section>`, () => { if (!go) return true; closeOv(); location.hash = '#project-' + p.id.toLowerCase(); return false; }, go ? 'Open project' : 'Close');
  const c = document.querySelector('#mform footer [data-act="close"]'); if (c) { if (go) c.textContent = 'Close'; else c.remove(); }
}
Object.assign(ACT15, {
  u16Kpi: () => { S.u16kOpen = Object.assign({}, S.u16kOpen); S.u16kOpen[route] = !S.u16kOpen[route]; rerender(); },
  u16DashView: d => { u16DashV = d.v || ''; rerender(); },
  /* Status matrix: the project's details in a pop-up; the matrix stays open behind it (owner, 25 Dec 2026) */
  stInfo: d => { const p = P(d.pid); if (p && entOk(p)) stInfoPop(p); }
});
/* a link to the Dashboard clicked on the Dashboard itself (path, tab, menu) also goes back to Overview */
document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('a[href="#dashboard"]'); if (a && route === 'dashboard' && u16DashV) { u16DashV = ''; rerender(); } });
