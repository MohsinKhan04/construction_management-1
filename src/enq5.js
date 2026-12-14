/* ================= Enquiry workspace fixes (5 Dec 2026) =================
   - The nine stage boxes at the top of an enquiry open the matching tab (owner's screenshots: pressing
     "BOQ vs drawing check" did nothing — the boxes were display-only).
   - Create project with this WBS checks the start and end dates first. A blank date used to add a half-made project
     (code taken, no dates, no WBS, not linked to the enquiry) and then stop without a message. */
const ENQ_STAGE_TAB = ['docs', 'docs', 'check', 'queries', 'check', 'rate', 'quote', 'quote', 'contract'];
V.enq = (orig => k => {
  const s = orig(k); let i = 0;
  return s.replace(/<div class="es((?: [^"]*)?)">/g, (m, c) => { const t = ENQ_STAGE_TAB[i++] || 'docs'; const l = (ENQ_TABS.find(x => x[0] === t) || [])[1] || ''; return `<div class="es${c}" role="button" tabindex="0" data-act="enqStage" data-k="${e(k)}" data-v="${t}" title="Open ${e(l)}" style="cursor:pointer">`; });
})(V.enq);
document.addEventListener('keydown', ev => { const t = ev.target; if ((ev.key === 'Enter' || ev.key === ' ') && t && t.dataset && t.dataset.act === 'enqStage') { ev.preventDefault(); t.click(); } });

const cpPrev = () => { for (const o of [ACT14, ACT13, ACT12, ACT11, ACT10, ACT10a, ACT9, ACT8, ACT7, ACT6, ACT5, ACT4, ACT3, ACT2]) if (o && typeof o.createProj === 'function') return o.createProj; return null; };
const cpDateOk = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !isNaN(Date.parse(v + 'T00:00:00Z'));
Object.assign(ACT15, {
  enqStage: d => { S.enqTab = S.enqTab || {}; S.enqTab[d.k] = d.v; rerender(); const tb = document.querySelector('main .tabs'); if (tb && tb.scrollIntoView) tb.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
  createProj: d => {
    const st = (document.getElementById('cp-start') || {}).value, en = (document.getElementById('cp-end') || {}).value;
    if (!cpDateOk(st)) { toast('Enter the project start date'); return; }
    if (!cpDateOk(en)) { toast('Enter the project end date'); return; }
    if (en <= st) { toast('The end date must be after the start date'); return; }
    const f = cpPrev(); if (f) return f(d);
  },
});

/* ================= Screens with no project to show (QA, 5 Dec 2026) =================
   A Site Engineer with no project assigned (e.g. a Vardan SE before the MD assigns a project) got a blank screen on
   Project WBS and Procurement — both assumed at least one project. */
['wbs', 'procurement'].forEach(k => { const f = V[k]; if (!f) return; V[k] = (...a) => projs().length || S.projects.some(entOk) ? f(...a) : head(TITLES[k] || 'Projects', '') + card('No project yet', `<div class="empty">No project is assigned to you in ${e(ACCT[S.ent].n)} yet. The MD assigns projects in Setup › People &amp; access or on the project page.</div>`); });

/* ================= A screen that fails shows a message, not the old page =================
   Before, a fault while drawing a screen left the previous screen in place, so the button or link that was pressed
   seemed to do nothing. Now the screen says so; the fault still reaches the error log and the automatic tests. */
const pageFail = (x, what) => { setTimeout(() => { throw x; }); return card('This page could not be shown', `<div class="empty">Something in <b>${e(what)}</b> could not be shown. Please send a screenshot of this message to the administrator through Support & issues.<div class="sm muted" style="margin-top:8px">${e(String(x && x.message || x))}</div><div style="margin-top:12px"><a class="btn" href="#dashboard">Go to the dashboard</a></div></div>`); };
Object.keys(V).forEach(k => { const f = V[k]; if (typeof f !== 'function' || f.__safe) return; const g = function (...a) { try { return f.apply(this, a); } catch (x) { return pageFail(x, k === 'project' ? 'this project' : k === 'enq' ? 'this enquiry' : (TITLES[k] || k)); } }; g.__safe = 1; V[k] = g; });
