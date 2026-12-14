/* ===== Clickable summary tiles on the module screens (owner request, 6 Dec 2026) =====
   Each tile opens the tab or jumps to the list on the same screen that holds its details, so the
   tile figure and its details always come from the same calculation. Status board and Alerts
   tiles open a short filtered list. Tiles with no clear details (a plain date or fact) stay as they are. */
const TL_MAP = {
  status: [[/^(Delayed|At risk|On track)$/, 'dr:rag'], [/^Escalations to MD/, 'dr:md']],
  alerts: [[/^(Critical|High|Medium)$/, 'dr:sev']],
  precon: [[/^(Enquiries this year|Quoted value|Win rate|Open client queries|Past target quote date)/, 'card:Enquiry & Quotation Register'],
    [/^Projects in pre-construction/, 'go:#projects'], [/^Budget under approval/, 'go:#approvals'], [/^Comparative statements/, 'card:Comparative statements'], [/^Open pre-construction tasks/, 'go:#tasks']],
  ratelib: [[/^(Standard analyses|Match the chart|Chart sheets to review)/, 'tab:rlTab:lib|card:Library'], [/^Used in enquiries/, 'tab:rlTab:lib|card:Enquiry rate analyses']],
  wbs: [[/^(WBS progress|Elements|Complete|In progress|Linked to DPR)/, 'tab:wbsTab:struct']],
  tasks: [[/^(Open tasks|Overdue|Completed on time|Due in 7 days|Beyond WBS finish)/, 'tab:taskView:list'], [/^Waiting for approval/, 'tab:taskShow:approve'], [/^Waiting for verification/, 'tab:taskShow:verify'], [/^Post-baseline cost impact/, 'go:#reports?repTab=late']],
  mb: [[/^Waiting verification/, 'tab:mbTab:queue'], [/^Verified (this week|with change)/, 'tab:mbTab:book'], [/^Returned to site/, 'tab:mbTab:returned']],
  labour: [[/^(Present|Attendance)/, 'tab:labTab:att'], [/^Man-days/, 'tab:labTab:ts'], [/^Contractors on site/, 'tab:labTab:att|card:Contract Labour']],
  quality: [[/^(Open NCRs|Rework cost)/, 'card:Non-Conformance Register'], [/^28-day cube/, 'card:Test Register'], [/^Checklists awaiting/, 'card:Inspection checklists']],
  safety: [[/^(Lost-time|Near-misses|First-aid)/, 'tab:safTab:inc'], [/^(Man-days|Toolbox talks|Active permits)/, 'tab:safTab:daily']],   /* Safety has tabs since phase 3 (ux17 O) */
  equipment: [[/^On site/, 'tab:eqTab:reg'], [/^(Utilisation|Hire charges)/, 'tab:eqTab:hire'], [/^(Idle hours|Fuel)/, 'tab:eqTab:log'], [/^Breakdowns/, 'tab:eqTab:maint']],
  procurement: [[/^Materials tracked/, 'tab:procTab:flow'], [/^Below re-order/, 'tab:procTab:issue'], [/^Open PO value/, 'tab:procTab:po'], [/^GRNs/, 'tab:procTab:grn'], [/^Issued vs theoretical/, 'tab:procTab:recon']],
  cost: [[/^(Budget|Actual to date|Committed|Forecast at completion|Forecast margin|Cost \/ progress)/, 'card:Budget vs Actual']],
  ledger: [[/^Vouchers/, 'tab:lgTab:day'], [/^(Debtors|Creditors|GST output|TDS deducted)/, 'tab:lgTab:tb']],
  handover: [[/^Snags/, 'card:Snag List'], [/^Handover file/, 'card:Handover File']],
  masters: [[/^(Users|Restricted users)/, 'tab:mTab:users'], [/^(Roles in use|Custom module access)/, 'tab:mTab:roles']],
  sales: [[/^Units sold/, 'tab:salesTab:inv'], [/^Open leads/, 'tab:salesTab:pipe'], [/^Follow-ups today/, 'tab:salesTab:fu'], [/^Visits today/, 'tab:salesTab:vis'], [/^Sales booked/, 'tab:salesTab:book'], [/^Collected/, 'tab:salesTab:coll'], [/^Overdue/, 'tab:salesTab:dem']]
};
const tlCard = (re, root) => [...(root || document).querySelectorAll('#work section.card')].find(c => { const h = c.querySelector(':scope > header > h3'); return h && h.textContent.trim().toLowerCase().startsWith(re.toLowerCase()); });
const tlTab = (a, v) => document.querySelector(`#work .tabs [data-act="${a}"][data-v="${v}"]`);
function tlOk(t) { // is the target on this screen for this user?
  return t.split('|').some(p => { const [k, a, v] = p.split(':'); return k === 'tab' ? !!tlTab(a, v) : k === 'card' ? !!tlCard(p.slice(5)) : k === 'go' ? canSee(p.slice(4)) : k === 'dr'; });
}
function tlDecorate() {
  const w = document.getElementById('work'); if (!w || !TL_MAP[route]) return;
  w.querySelectorAll('.kpi:not(.kgo)').forEach(k => {
    if (k.closest('.drawer, .modal, details:not([open])')) return;
    const l = (k.querySelector('.l') || k).textContent.trim(); const m = TL_MAP[route].find(x => x[0].test(l)); if (!m || !tlOk(m[1])) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = k.className + ' kgo';
    b.innerHTML = k.innerHTML + `<span class="kmore">${m[1].startsWith('dr:') ? 'Details' : 'Open'} ›</span>`;
    Object.assign(b.dataset, { act: 'tlGo', t: m[1], l }); b.setAttribute('aria-label', l + ' — show details'); k.replaceWith(b);
  });
}
(() => { const ep = window.erpPost; window.erpPost = () => { if (ep) ep(); try { tlDecorate(); } catch (x) { console.warn('tiles', x); } }; })();

function tlFlash(el) { if (!el) return; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.classList.remove('kflash'); void el.offsetWidth; el.classList.add('kflash'); setTimeout(() => el.classList.remove('kflash'), 1600); }
function tlDrawer(t, l) {
  if (t === 'dr:sev') { const s = l.toLowerCase(); const al = alerts().filter(a => a.sev === s);
    return drawer(e(l) + ' escalations — ' + al.length, al.map(alertRow).join('') || '<div class="empty">None open.</div>'); }
  if (t === 'dr:md') { const al = alerts().filter(a => a.to === 'MD');
    return drawer('Escalations to MD — ' + al.length, al.map(alertRow).join('') || '<div class="empty">None open.</div>'); }
  if (t === 'dr:rag') { const r = Object.keys(ragTxt).find(k => ragTxt[k] === l); const ps = projs().filter(p => pStatus(p).overall === r);
    return drawer(e(l) + ' — ' + ps.length + ' project' + (ps.length === 1 ? '' : 's'), ps.length ? table([
      { t: 'Project', f: p => `<b>${e(p.short || p.name)}</b><div class="code">${e(p.code)}</div>` },
      { t: 'Areas needing attention', f: p => { const s = pStatus(p); const bad = DIMS.filter(k => s.dims[k].r === 'R' || s.dims[k].r === 'A'); return bad.length ? bad.map(k => `<div class="sm"><b>${e(k)}</b> · ${e(RAGW[s.dims[k].r])} — ${e(s.dims[k].t)}</div>`).join('') : '<span class="muted sm">None</span>'; } }
    ], ps, { click: p => `data-href="#project-${p.id.toLowerCase()}"` }) + '<p class="sm muted" style="margin-top:10px">Click a project to open it.</p>' : '<div class="empty">No projects with this status.</div>'); }
}
Object.assign(ACT15, {
  tlGo: d => {
    const t = d.t; if (t.startsWith('dr:')) return tlDrawer(t, d.l);
    if (t.startsWith('go:')) { location.hash = t.slice(3); return; }
    const parts = t.split('|'); const tab = parts.find(p => p.startsWith('tab:')); const cd = parts.find(p => p.startsWith('card:'));
    const show = () => { const c = cd && tlCard(cd.slice(5)); if (c) return tlFlash(c); const tb = document.querySelector('#work .tabs'); if (tb) tb.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    if (tab) { const [, a, v] = tab.split(':'); const btn = tlTab(a, v); if (btn && !btn.classList.contains('on') && btn.getAttribute('aria-selected') !== 'true') { btn.click(); return setTimeout(show, 60); } }
    show();
  }
});
