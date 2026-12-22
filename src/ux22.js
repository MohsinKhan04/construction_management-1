/* ================= Material management and Procurement as two pages (owner, 22 Dec 2026: "separate Material Management and
   Procurement — keep the process simple and sorted as the Onsite software") =================
   Presentation only: the records, the approval chains, the permission tick (module `procurement`) and the forms do not change.
   - Material management (#materials, site side): Indent · Receipt (GRN) · Issue & stock · Reconcile. Open step: screen-only S.matTab.
   - Procurement (#procurement, office side): Approved indents · Quotes · Compare & approve · Purchase order, then Vendors.
     Open step: S.procTab as before. The Site Engineer does not buy, so Procurement is not in their menu and its link opens
     Material management.
   Both pages are drawn by the same Procurement page (ux15.js) with its list of steps narrowed; old links to a material step of
   #procurement (notifications, alerts, tiles, "#procurement?procTab=grn") open Material management on that step. */
const U22_MAT = ['indents', 'grn', 'issue', 'recon'], U22_BUY = ['indents', 'rfq', 'cs', 'po'];
const U22_ALL = U15_PROC.map(x => x.slice());
let U22_MODE = '';
function u22Buyer() { return canSee('procurement') && S.role !== 'Site Engineer'; }
function u22With(mode, fn) {
  const keep = mode === 'mat' ? U22_MAT : U22_BUY, old = U15_PROC.map(x => x.slice()), m0 = U22_MODE;
  U15_PROC.splice(0, U15_PROC.length, ...U22_ALL.filter(x => keep.includes(x[0])).map(([k, l]) => [k, mode === 'buy' && k === 'indents' ? 'Approved indents' : l]));
  U22_MODE = mode;
  try { return fn(); } finally { U15_PROC.splice(0, U15_PROC.length, ...old); U22_MODE = m0; }
}
/* on Material management the Indent step says where the indents stand, not what the buyer must do */
u15ProcFig = (o => function () { const F = o.apply(this, arguments); if (U22_MODE === 'mat' && F.indents && / to send for quotes$/.test(F.indents.s || '')) F.indents = Object.assign({}, F.indents, { s: F.indents.s.replace(' to send for quotes', ' with purchase'), tone: '' }); return F; })(u15ProcFig);
/* the "Next step" box of each page lists only its own work */
const u22MatItem = x => /— (indent|issue slip) waiting for your approval/.test(x.t || '');
u15ProcWait = (o => function () { const L = o.apply(this, arguments); return U22_MODE === 'mat' ? L.filter(u22MatItem) : U22_MODE === 'buy' ? L.filter(x => !u22MatItem(x)) : L; })(u15ProcWait);

V.procurement = (o => (...a) => {
  if (U22_MODE) return o(...a);
  const t = S.procTab;
  if (t === 'grn' || t === 'issue' || t === 'recon' || t === 'flow' || !u22Buyer()) {   /* a material step asked for on this page: open it on Material management */
    if (t !== undefined && t !== 'vendors') S.matTab = t === 'flow' ? 'recon' : U22_MAT.includes(t) ? t : S.matTab;
    S.procTab = 'indents'; route = 'materials'; try { history.replaceState(history.state, '', '#materials'); } catch (x) { /* ignore */ }
    return V.materials(...a);
  }
  return u22With('buy', () => {
    let s = o(...a); if (typeof s !== 'string' || !s.includes('u15bar')) return s;
    const R = u15Dom(s);
    /* the site's jobs — raise an indent, receive material (GRN), issue it — are done on Material management, not here
       (owner, 22 Dec 2026: "why does Procurement have a GRN button?"); the buyer's own header button is "+ RFQ" */
    const acts = R.querySelector('.ph .acts');
    if (acts) {
      acts.querySelectorAll('[data-act="newIndent"], [data-act="newGrn"], [data-act="newMis"]').forEach(b => b.remove());
      if (!acts.querySelector('[data-act="rfqNew"]')) acts.insertAdjacentHTML('beforeend', '<button type="button" class="btn pri" data-act="rfqNew">+ RFQ</button>');
    }
    if ((S.procTab || 'indents') !== 'indents' && S.procTab !== undefined) return u15Html(R);
    /* Approved indents: what the buyer works on — the ones still with the approver or returned stay in Material management */
    R.querySelectorAll('section.card').forEach(c => { if (!/Indents/.test(u15H3(c))) return;
      c.querySelectorAll('header [data-act="newIndent"]').forEach(b => b.remove());
      c.querySelectorAll('tbody tr').forEach(tr => { const p = [...tr.querySelectorAll('.pill')].map(x => x.textContent.trim()).join(' '); if (/^(Waiting for approval|Returned)/.test(p)) tr.remove(); }); });
    return u15Html(R);
  });
})(V.procurement);
V.materials = (...a) => {
  u22Init();
  const t0 = S.procTab; let t = S.matTab || '';
  if (!U22_MAT.includes(t)) t = S.role === 'Site Engineer' ? 'grn' : 'indents';
  S.procTab = t;
  try {
    let s = u22With('mat', () => V.procurement(...a)); if (typeof s !== 'string') return s;
    s = s.replace('Nothing in purchasing is waiting for you on this project.', 'Nothing in materials is waiting for you on this project.');
    const R = u15Dom(s);
    R.querySelectorAll('.u15tail').forEach(x => x.remove());
    R.querySelectorAll('[data-act="procTab"]').forEach(b => b.dataset.act = 'matTab');
    const h1 = R.querySelector('.ph h1'); if (h1) h1.firstChild.textContent = 'Material management';
    return u15Html(R);
  } finally { S.procTab = t0; }
};
Object.assign(ACT15, { matTab: d => { S.matTab = d.v; save(); rerender(); } });

/* menu, titles, access (same tick as Procurement), old links */
let U22_INIT = false;   /* TITLES is made in shell.js, at the end of the page: set the names on first use */
function u22Init() { if (U22_INIT) return; U22_INIT = true; TITLES.materials = 'Material management'; TITLES.procurement = 'Procurement'; }
if (typeof U13_OLD !== 'undefined') U13_OLD.materials = U13_OLD.procurement;
canSee = (o => function (k) { if (k === 'materials') return o.call(this, 'procurement'); return o.apply(this, arguments); })(canSee);
(() => { const g = U21_MENU[1], i = g.findIndex(x => x[0] === 'procurement'); if (i >= 0) g[i] = ['procurement', 'Procurement', ['procurement'], 'cart'];
  U21_MENU[2].splice(1, 0, ['materials', 'Material management', ['materials'], 'truck']); })();
U21_TAB.materials = 'Material management';
if (typeof NAV_IC !== 'undefined') { NAV_IC.materials = 'truck'; }
if (typeof U13_INTRO !== 'undefined') { U13_INTRO.materials = 'Ask for material, receive it at site, issue it to the work and keep the stock right.'; U13_INTRO.procurement = 'Buy the approved indents: quotes, comparison, approval and the purchase order to the vendor.'; }
if (typeof UX_EMPTY !== 'undefined') UX_EMPTY.materials = UX_EMPTY.procurement;
if (typeof U13_MAIN !== 'undefined') U13_MAIN.materials = () => focusOn() ? ({ indents: 'newIndent', grn: 'newGrn', issue: 'newMis' })[S.matTab || 'grn'] || 'newGrn' : '';
if (typeof TL_MAP !== 'undefined' && TL_MAP.procurement) TL_MAP.materials = TL_MAP.procurement.map(r => [r[0], String(r[1]).replace('tab:procTab:', 'tab:matTab:')]);
parseRoute = (o => function () {
  u22Init();
  o.apply(this, arguments);
  if (route === 'procurement' && ACCT[S.ent]) {
    const t = S.procTab;
    if (!u22Buyer() || t === 'grn' || t === 'issue' || t === 'recon' || t === 'flow') {
      S.matTab = t === 'flow' ? 'recon' : U22_MAT.includes(t) ? t : S.matTab; if (U22_MAT.includes(t) || t === 'flow') S.procTab = 'indents';
      route = 'materials'; try { history.replaceState(history.state, '', '#materials'); } catch (x) { /* ignore */ }
    }
  }
})(parseRoute);
