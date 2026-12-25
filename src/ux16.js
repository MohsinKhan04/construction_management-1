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

function stInfoPop(p) {
  const st = pStatus(p), pr = (S.team || {})[p.id] || {}, seN = pr.SE || p.se, w = p.stage === 9 ? 'DLP' : ragTxt[st.overall];
  const kv = [['Project code', e(p.code)], ['Client', e(p.client || '')], ['Location', e(p.loc || '')], ['Scope', e(p.scope || '')],
    ['Stage', `${e(p.ent === 'INH' ? STAGES[p.stage].inh : STAGES[p.stage].t)} <span class="muted">· stage ${p.stage + 1} of 10</span>`],
    ['Value', canSee('projects') && p.value ? inr(p.value + (p.vars || 0)) + (p.vars ? ` <span class="muted">· includes ${inr(p.vars)} approved variations</span>` : '') : ''],
    ['Start date', p.start ? fd(p.start) : ''], ['Handover', hoTxt(p)], ['Progress', p.stage >= 6 ? `${p.act}% done <span class="muted">· plan ${p.plan}%</span>` : ''],
    ['Project manager', e(p.pm || '')], ['Site engineer', seN && seN !== '—' ? e(seN) : ''], ['Overall status', pill(w, p.stage === 9 ? 'info' : ragTone[st.overall])]];
  modal(e(p.name || p.short), `<dl class="kv u19kv">${kv.filter(x => x[1]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><h4 style="margin:16px 0 8px">Status by area</h4><dl class="kv u19kv">${DIMS.map(x => `<dt>${x}</dt><dd>${pill(RAGW[st.dims[x].r], ragTone[st.dims[x].r])} ${e(st.dims[x].t)}</dd>`).join('')}</dl>`, () => true, 'Close');
  const c = document.querySelector('#mform footer [data-act="close"]'); if (c) c.remove();
}
Object.assign(ACT15, {
  u16Kpi: () => { S.u16kOpen = Object.assign({}, S.u16kOpen); S.u16kOpen[route] = !S.u16kOpen[route]; rerender(); },
  u16DashView: d => { u16DashV = d.v || ''; rerender(); },
  /* Status matrix: the project's details in a pop-up; the matrix stays open behind it (owner, 25 Dec 2026) */
  stInfo: d => { const p = P(d.pid); if (p && entOk(p)) stInfoPop(p); }
});
/* a link to the Dashboard clicked on the Dashboard itself (path, tab, menu) also goes back to Overview */
document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('a[href="#dashboard"]'); if (a && route === 'dashboard' && u16DashV) { u16DashV = ''; rerender(); } });
