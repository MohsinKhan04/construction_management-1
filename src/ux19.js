/* ================= Navigation and Alerts & escalations (owner's review of 15 Dec 2026) =================
   A. "‹ Back" is bigger and easier to see (CSS block "ux19" at the end of head.html).
   B. The path above every page title can be clicked: the house opens the Dashboard, the menu group (e.g. "Overview ▾")
      opens a short list of that group's pages, and a sub-page shows its parent page as a link (Projects, Pre-construction,
      SOP library).
   C. "How this works" is a button on every page; it opens the SOP wording of that page in a pop-up.
   D. Alerts & escalations: "All" first (and chosen by default), then "Addressed to me"; Act today · Late — escalated ·
      Follow up are tabs; each line shows the subject and the project without the record number; a click on a line (or its
      button) opens that record's own window where it is handled (NCR, task, incident, submittal, subcontractor bill,
      indent, approval, enquiry), and for the others a pop-up with the rule, who it is with and a button to the exact page.
   Nothing is stored: the alert list, the records and the rules are the existing ones. */

/* ---------- B. clickable path ---------- */
const U19_SUB = { project: ['projects', 'Projects'], enq: ['precon', 'Pre-construction'], sop: ['sops', 'SOP library'] };
const u19Grp = name => NAV.find(g => g[0] === name);
const u19Seen = k => !(typeof U16_HIDE !== 'undefined' && U16_HIDE.includes(k)) && (k === 'glossary' || canSee(k));
function u19Crumb() {
  const ey = document.querySelector('#work .ph .eyebrow'); if (!ey || ey.dataset.u19) return; ey.dataset.u19 = '1';
  const home = ey.querySelector('a[href="#dashboard"]'); if (home) { home.classList.add('u19home'); home.setAttribute('title', 'Dashboard'); }
  /* the group name is a bare text node between the house and the page title */
  const tn = [...ey.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
  if (tn) {
    const name = tn.textContent.trim(), g = u19Grp(name);
    let html = '';
    if (g && g[2].filter(([k]) => u19Seen(k)).length) html = `<span class="u19dd"><button type="button" class="u19sec" data-act="u19Sec" aria-haspopup="true" aria-expanded="false" title="Pages in ${e(name)}">${e(name)}</button></span>`;
    else { const k = Object.keys(TITLES).find(x => TITLES[x] === name); if (k && u19Seen(k)) html = `<a class="u19lnk" href="#${k}">${e(name)}</a>`; }
    if (html) { const s = document.createElement('span'); s.innerHTML = html; tn.replaceWith(...s.childNodes); }
  }
  /* a sub-page: its parent page as a link before the title */
  const sub = U19_SUB[(route || '').split('-')[0]], b = ey.querySelector('b');
  if (sub && b && /-/.test(route) && u19Seen(sub[0]) && !ey.querySelector('.u19par')) b.insertAdjacentHTML('beforebegin', `<a class="u19lnk u19par" href="#${sub[0]}">${e(sub[1])}</a><span>/</span>`);
}
function u19SecClose() { document.querySelectorAll('.u19menu').forEach(m => m.remove()); document.querySelectorAll('.u19sec[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false')); }
document.addEventListener('click', ev => { if (!ev.target.closest || !ev.target.closest('.u19dd')) u19SecClose(); }, true);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && document.querySelector('.u19menu')) u19SecClose(); });

/* ---------- D. Alerts ---------- */
/* the record behind an alert: its number is the first word of the message */
const U19_KIND = [   /* [collection, word shown instead of the number, button, open] */
  ['ncrs', 'NCR', 'Open NCR', x => ACT.ncrView({ id: x.id })],
  ['tests', 'Cube test', null, null],
  ['rfis', 'RFI', null, null],
  ['clientBills', 'RA bill', null, null],
  ['approvals', 'Approval', 'Open approval', x => u19ApPop(x)],
  ['tasks', 'Task', 'Open task', x => ACT.viewTask({ id: x.id })],
  ['incidents', 'Incident', 'Open incident', x => ACT.incView({ id: x.id })],
  ['submittals', 'Submittal', 'Open submittal', x => ACT.subView({ id: x.id })],
  ['contractorBills', 'Subcontractor bill', 'Open bill', x => ACT.sbView({ id: x.id })],   /* its own window (bill3.js) */
  ['indents', 'Indent', 'Open indent', x => ACT.purTrack({ id: x.id })],
  ['rfqs', 'RFQ', null, null],
  ['enquiries', 'Enquiry', 'Open enquiry', x => { location.hash = '#enq-' + enqKey(x); }],
  ['dlp', '', null, null],
  ['eqMaint', '', null, null]
];
function u19Rec(a) {
  const m = String(a.m || '').match(/^(FINAL|[A-Z]\d{3}|[A-Z][A-Z0-9]*(?:[-/][A-Za-z0-9.-]+)+)(?=[:\s])/); if (!m) return null;
  const id = m[1];
  for (const [col, word, btn, open] of U19_KIND) { const L = S[col]; if (!Array.isArray(L)) continue; const x = L.find(y => y && y.id === id); if (x) return { id, x, col, word, btn, open }; }
  if (a.pid && S.acts && Array.isArray(S.acts[a.pid])) { const x = S.acts[a.pid].find(y => y.id === id); if (x) return { id, x, col: 'acts', word: '', btn: null, open: null }; }
  return { id, x: null, col: '', word: '', btn: null, open: null };
}
/* the subject without the record number */
function u19Subj(a, r) {
  let t = String(a.m || ''); if (!r) return t;
  t = t.slice(r.id.length);
  const w = r.word; if (!w) return t.replace(/^[:\s–-]+/, '');
  if (/^\s+[A-Z]/.test(t) && !/^\s+(DLP|Near-miss)/.test(t)) t = ':' + t;   /* "Task: Get consultant reply …" */
  return w + t;
}
/* where the record is handled, as a page with the right tab and project */
function u19Land(a, r) {
  const go = u17AlTo(a), pid = a.pid;
  const col = r && r.col;
  if (col === 'rfis') return ['Go to the RFI', '#changes', { chgTab: 'rfi' }];
  if (col === 'clientBills') { const rb = (S.raBills || []).find(b => b.id === r.id && b.pid === pid); return ['Go to the bill', '#billing', Object.assign({ billTab: 'bills' }, pid ? { billP: pid } : {}, rb ? { raSel: rb.id } : {})]; }
  if (col === 'tests') return ['Go to the cube tests', '#quality', { qualTab: 'tests' }];
  if (col === 'rfqs') return ['Go to the RFQ', '#procurement', { procTab: 'rfq' }];
  if (col === 'acts') return ['Go to the schedule', '#schedule', { schTab: 'gantt' }];
  if (col === 'dlp') return ['Go to Handover & DLP', '#handover', {}];
  if (/broken down|breakdown|service due|hour meter/i.test(a.m || '')) return ['Go to Equipment & machinery', '#equipment', { eqTab: 'maint' }];
  if (!go) return null;
  const k = go[1].slice(1).split('?')[0];
  return [TITLES[k] ? 'Go to ' + TITLES[k] : go[0].replace(/^Open (in )?/, 'Go to '), go[1], {}];
}
function u19Go(h, pid, tabs) {
  if (pid && P(pid) && entOk(P(pid))) S.pf = pid;
  Object.assign(S, tabs || {}); save();
  const ok = h.startsWith('#setup') ? canSee('setup') : canSee(h.slice(1).split('?')[0]);
  if (!ok) { toast('That page is not open to your role.'); return false; }
  if (location.hash === h) render(); else location.hash = h;
  return true;
}
/* an approval: what it is, who it waits for, Approve / Return in the pop-up (the same buttons as on Approvals) */
function u19ApPop(a) {
  const p = a.pid && P(a.pid), pend = a.status === 'Pending';
  const body = `<dl class="kv u19kv">${p ? `<dt>Project</dt><dd>${e(p.name || p.short)}</dd>` : ''}${a.amt ? `<dt>Amount</dt><dd>${inr(typeof apAmt === 'function' ? apAmt(a) : a.amt)}</dd>` : ''}<dt>Raised by</dt><dd>${e(a.from || '—')}${a.at ? ` <span class="muted">· ${e(fds(String(a.at).slice(0, 10)))}</span>` : ''}</dd><dt>Waiting for</dt><dd>${e(approvalRole(a))}${a.due ? ` <span class="muted">· target ${e(fds(a.due))}</span>` : ''}</dd>${a.rule ? `<dt>Rule</dt><dd>${e(a.rule)}</dd>` : ''}<dt>Status</dt><dd>${e(a.status)}</dd></dl>${pend ? `<div class="row u19apb">${apButtons(a)}</div>` : ''}`;
  modal(e(a.t || 'Approval'), body, () => { closeOv(); ACT.ntfGo({ id: a.id }); return false; }, 'Open the full request');
  const c = document.querySelector('#mform footer [data-act="close"]'); if (c) c.textContent = 'Close';
}
const U19_SEV = { critical: 'Act today', high: 'Late — escalated', medium: 'Follow up' };
function u19AlPop(a) {
  const r = u19Rec(a), p = a.pid && P(a.pid), land = u19Land(a, r);
  if (r && r.x && r.open) { r.open(r.x); return; }
  const body = `<dl class="kv u19kv">${p ? `<dt>Project</dt><dd>${e(p.name || p.short)}</dd>` : ''}<dt>Urgency</dt><dd><span class="u19sev ${e(a.sev)}"></span>${e(U19_SEV[a.sev] || a.sev)}</dd><dt>With</dt><dd>${e(a.to || '—')}</dd>${a.r ? `<dt>Rule</dt><dd>${e(a.r)}${a.doc ? ` <span class="muted">· ${docLink(a.doc)}</span>` : ''}</dd>` : ''}${r && r.id ? `<dt>Reference</dt><dd class="muted">${e(r.id)}</dd>` : ''}</dl>`;
  modal(e(u19Subj(a, r)), body, () => { if (!land) return true; closeOv(); u19Go(land[1], a.pid, land[2]); return false; }, land ? land[0] : 'Close');
  const f = document.querySelector('#mform footer'); if (f) { const c = f.querySelector('[data-act="close"]'); if (c) { if (land) c.textContent = 'Close'; else c.remove(); } }
}
let U19_AL = [];
V.alerts = () => {
  const al = alerts(), mineL = al.filter(a => a.to === S.role);
  const who = S.alWhoSel === 'mine' && mineL.length ? 'mine' : 'all', L = who === 'mine' ? mineL : al;
  U19_AL = L;
  const rules = [...new Map(al.map(a => [(a.doc || '') + '|' + (a.r || ''), a])).values()].sort((x, y) => String(x.doc).localeCompare(String(y.doc)));
  const how = `Generated automatically from the escalation clauses of each SOP; each alert names the rule and who it goes to (Issue & Escalation Log, D-41). Rules behind the alerts open now:<ul class="u17rules">${rules.map(a => `<li>${a.doc ? docLink(a.doc) + ' ' : ''}${e(a.r || '')} <span class="muted">→ ${e(a.to)}</span></li>`).join('')}</ul>`;
  const cnt = s => L.filter(a => a.sev === s).length;
  const tab = U17_ALG.some(([s]) => s === S.alSevTab && cnt(s)) ? S.alSevTab : ((U17_ALG.find(([s]) => cnt(s)) || U17_ALG[0])[0]);
  const row = (a, i) => { const r = u19Rec(a), p = a.pid && P(a.pid), land = u19Land(a, r), direct = r && r.x && r.open;
    const lab = direct ? r.btn : 'Open';
    return `<div class="u17al u19al" role="button" tabindex="0" data-act="u19AlOpen" data-i="${i}" aria-label="${e(u19Subj(a, r))}${p ? ' · ' + e(p.short || p.name) : ''}"><span class="sev ${a.sev}"></span><div class="u17alm">${e(u19Subj(a, r))}</div><span class="u17alp">${p ? e(p.short || p.name) : ''}</span><span class="u17alt">→ ${e(a.to)}</span><button type="button" class="btn sm" data-act="u19AlOpen" data-i="${i}">${e(lab)}</button></div>`; };
  const N = 8, open = S.alMoreOpen || {};
  const [, , sub] = U17_ALG.find(([s]) => s === tab);
  const g = L.map((a, i) => [a, i]).filter(([a]) => a.sev === tab), all = open[tab] || g.length <= N + 2, shown = all ? g : g.slice(0, N);
  const tabs = `<div class="tabs u19tabs" role="tablist" aria-label="How urgent">${U17_ALG.map(([s, t]) => `<button type="button" role="tab" aria-selected="${s === tab}" class="${s === tab ? 'on' : ''}" data-act="u19AlTab" data-v="${s}"><span class="u19sev ${s}"></span>${e(t)} <span class="u17n">${cnt(s)}</span></button>`).join('')}</div>`;
  const list = g.length ? card(`${e(U17_ALG.find(([s]) => s === tab)[1])} <span class="u17n">${g.length}</span>`, `<div class="u17als">${shown.map(([a, i]) => row(a, i)).join('')}</div>${g.length > N + 2 ? `<div class="u17more"><button type="button" class="u16km" data-act="u17AlMore" data-v="${tab}">${all ? 'Show fewer' : `Show ${g.length - N} more`}</button></div>` : ''}`, `<span class="sm muted">${sub}</span>`, true) : '';
  return head('Alerts & escalations', how) +
    u17Chips('alWhoSel', [['all', 'All', al.length], ['mine', 'Addressed to me', mineL.length]], who) +
    (L.length ? tabs + (list || card('Alerts', `<div class="empty">Nothing here. Choose another tab above.</div>`, '', true))
      : card('Alerts', `<div class="empty">${who === 'mine' ? 'Nothing is addressed to you. Choose “All” to see every open alert.' : 'No open alerts.'}</div>`, '', true));
};
Object.assign(ACT15, {
  u19AlTab: d => { if (!U17_ALG.some(([s]) => s === d.v)) return; S.alSevTab = d.v; rerender(); },
  u19AlOpen: d => { const a = U19_AL[+d.i]; if (a) u19AlPop(a); },
  u19Sec: (d, el) => {
    const b = el || document.querySelector('.u19sec'); if (!b) return; const wrap = b.closest('.u19dd');
    if (wrap.querySelector('.u19menu')) { u19SecClose(); return; }
    u19SecClose(); const g = u19Grp(b.textContent.trim()); if (!g) return;
    const cur = (route || '').split('-')[0];
    wrap.insertAdjacentHTML('beforeend', `<div class="u19menu" role="menu">${g[2].filter(([k]) => u19Seen(k)).map(([k, t]) => `<a role="menuitem" href="#${k}" class="${k === cur || k === route ? 'on' : ''}">${e(t)}</a>`).join('')}</div>`);
    b.setAttribute('aria-expanded', 'true'); const f = wrap.querySelector('.u19menu a'); if (f) f.focus();
  },
  /* C. "How this works" opens the page's SOP wording in a pop-up */
  u13How: () => {
    const ph = document.querySelector('#work .ph'), box = ph && ph.querySelector('.u13hw'); if (!box) return;
    const h = ph.querySelector('h1'); S.howOpen = '';
    modal('How this works' + (h ? ' · ' + e(h.textContent.trim()) : ''), `<div class="u19how">${box.innerHTML}</div>`, () => true, 'Close');
    const c = document.querySelector('#mform footer [data-act="close"]'); if (c) c.remove();
  }
});
/* after Approve / Return inside the approval pop-up, the pop-up shows the new status instead of the buttons */
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('.u19apb button[data-id]'); if (!b) return; const id = b.dataset.id;
  setTimeout(() => { const a = S.approvals.find(x => x.id === id), box = document.querySelector('.u19apb'); if (!a || !box || a.status === 'Pending') return;
    box.outerHTML = `<p class="u19done">${a.status === 'Approved' ? '✓ ' : ''}${e(a.status)}</p>`; }, 60); });
/* a line of the alert list opens with Enter or Space too */
document.addEventListener('keydown', ev => { const t = ev.target; if ((ev.key === 'Enter' || ev.key === ' ') && t && t.classList && t.classList.contains('u19al')) { ev.preventDefault(); ACT15.u19AlOpen({ i: t.dataset.i }); } });
/* the house, the group and the parent page are drawn after the page (theme.js writes the path first) */
window.erpPost = (o => () => { if (o) o(); try { u19Crumb(); } catch (x) { console.error('ux19 crumb', x); } })(window.erpPost);
