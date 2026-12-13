/* ================= Sales & CRM — pre-sales requests of 13 Dec 2026 (owner) =================
   A. Import leads: an Excel template, and the import now takes the lead date, stage, requirement, budget, unit of interest,
      interest level, assigned person, next action (type and date), the site visit (date, time, status, feedback), the last call
      and the lost reason from the sheet — not only the name and mobile.
   B. The unit of interest of a lead can be changed at any stage while the lead is open ("Change" in the lead file).
   C. Next action type: Call, WhatsApp, Meeting or Visit. "Visit" opens the Schedule visit window for that date.
   D. Leads: the stages are tabs (with counts) instead of a drop-down; the checks (no next action, first call due …) stay in
      a small list next to them.
   E. Closing a site visit (visit report) needs a photo with the client — mandatory. Kept like the booking files: on the company
      server through /api/doc (reference "vs:<visit>"), in the browser-only copy in this browser. Visits taken over from an
      imported sheet are marked imported and have no photo.
   Loaded after ux12.js. Vardan (INH) only, like the rest of Sales & CRM. */

/* ---------- shared helpers ---------- */
const C11_NEXT = ['Call', 'WhatsApp', 'Meeting', 'Visit'];
const c11Units = pid => ((S.units && S.units[pid]) || []);
const c11Open = u => !uSold(u) && u.status !== 'Not for Sale';
const c11Uoi = l => (l && Array.isArray(l.uoi) ? l.uoi : []);
/* a date written in a sheet: Excel's day number, 2026-11-15, 15-11-2026, 15/11/26, 15 Nov 2026, 15-Nov-26; returns YYYY-MM-DD or '' */
function c11Date(v) {
  let s = String(v == null ? '' : v).trim(); if (!s) return '';
  if (/^\d{5}(\.\d+)?$/.test(s)) { const n = Math.floor(+s); if (n > 20000 && n < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + n * 864e5); return d.toISOString().slice(0, 10); } return ''; }
  s = s.replace(/T.*$/, '').replace(/\s+\d{1,2}:\d{2}(:\d{2})?\s*(am|pm)?$/i, '').trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s); if (m) return c11Ymd(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s); if (m) return c11Ymd(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  m = /^(\d{1,2})[\s-]+([A-Za-z]{3,9})[\s-,]+(\d{2,4})$/.exec(s); if (m) { const mo = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[2].slice(0, 3).toLowerCase()); if (mo >= 0) return c11Ymd(+m[3] < 100 ? 2000 + +m[3] : +m[3], mo + 1, +m[1]); }
  return '';
}
function c11Ymd(y, mo, d) { if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return ''; const t = new Date(Date.UTC(y, mo - 1, d)); if (t.getUTCMonth() !== mo - 1) return ''; return t.toISOString().slice(0, 10); }
function c11Time(v) { const s = String(v == null ? '' : v).trim(); if (!s) return ''; if (/^0?\.\d+$/.test(s)) { const m = Math.round(+s * 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  const m = /^(\d{1,2})[:.](\d{2})\s*(am|pm)?$/i.exec(s) || /^(\d{1,2})\s*(am|pm)$/i.exec(s); if (!m) return ''; let h = +m[1]; const mi = m[3] !== undefined && /^\d+$/.test(m[2]) ? +m[2] : /^\d+$/.test(m[2] || '') ? +m[2] : 0; const ap = (m[3] || (/(am|pm)/i.test(m[2] || '') ? m[2] : '') || '').toLowerCase();
  if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; if (h > 23 || mi > 59) return ''; return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0'); }
/* a stage as written in a sheet: the stage name or its label (Negotiation / To be closed), any case */
function c11Stage(v) { const s = String(v || '').trim().toLowerCase(); if (!s) return ''; const hit = LS.find(x => x.toLowerCase() === s || lsl(x).toLowerCase() === s) || LS.find(x => s.startsWith(x.toLowerCase())) || (/^(booked|booking|closed won)$/.test(s) ? 'Won' : /^(on hold|hold)$/.test(s) ? 'Nurture' : /^(visit done|site visit done)$/.test(s) ? 'Visited' : /^(visit planned|visit fixed)$/.test(s) ? 'Visit Scheduled' : ''); return hit || ''; }
const c11Pick = (v, list) => { const s = String(v || '').trim().toLowerCase(); return s ? list.find(x => String(x).toLowerCase() === s) || '' : ''; };

/* ---------- A. import: template and more columns ---------- */
Object.assign(IMP_RE, {
  time: [/^(created[ _-]?time|created[ _-]?at|submitted[ _-]?(on|at))$/],
  ldate: [/^(lead[ _-]?date|enquiry[ _-]?date|date[ _-]?of[ _-]?enquiry|lead[ _-]?created([ _-]?on)?|date)$/],
  src: [/^(lead[ _-]?)?source$/],
  need: [/^(requirement([ _-]?\(unit type\))?|unit[ _-]?type|configuration|flat[ _-]?type|bhk)$/],
  budget: [/^(budget([ _-]?range)?|budget[ _-]?\(.*\))$/],
  uoi: [/^(units?[ _-]?of[ _-]?interest|interested[ _-]?units?|unit[ _-]?no\.?|unit[ _-]?number|flat[ _-]?no\.?)$/],
  stage: [/^(lead[ _-]?)?stage$/, /^status$/],
  interest: [/^(interest([ _-]?level)?|lead[ _-]?temperature|temperature)$/],
  owner: [/^(assigned[ _-]?to|owner|lead[ _-]?owner|sales[ _-]?person|executive)$/],
  ntype: [/^next[ _-]?action([ _-]?type)?$/],
  ndate: [/^(next[ _-]?action[ _-]?date|next[ _-]?follow[ _-]?up([ _-]?date)?|follow[ _-]?up[ _-]?date)$/],
  vdate: [/^(site[ _-]?)?visit[ _-]?date$/], vtime: [/^(site[ _-]?)?visit[ _-]?time$/], vstatus: [/^(site[ _-]?)?visit[ _-]?status$/],
  vfb: [/^(site[ _-]?)?visit[ _-]?(feedback|remarks?)$/],
  cdate: [/^last[ _-]?call[ _-]?date$/], crem: [/^last[ _-]?call[ _-]?(remark|outcome|notes?)$/],
  lostr: [/^lost[ _-]?reason$/]
});
const C11_COLS = [
  ['Lead date', 'Date of the enquiry — DD-MM-YYYY, not in the future. Blank = today.', '15-11-2026'],
  ['Name', 'Required.', 'Amit Deshmukh'], ['Mobile', 'Required. 10 digits; +91 or 0 in front is fine.', '9822012345'],
  ['Alternate mobile', '', ''], ['Email', '', 'amit@example.in'], ['City', '', 'Nagpur'],
  ['Source', 'One of the lead sources (list on the next sheet). Blank = the source chosen in the Import window.', 'Walk-in'],
  ['Campaign', 'Campaign or list name.', ''],
  ['Requirement (unit type)', 'e.g. 2 BHK, 3 BHK.', '2 BHK'], ['Budget', 'A budget range from the list, e.g. 45–50 L, or an amount in rupees.', '45–50 L'],
  ['Unit of interest', 'Unit numbers of the project, separated by commas — e.g. B-304, B-504.', ''],
  ['Stage', 'New, Contacted, Qualified, Visit Scheduled, Visited, Negotiation, Nurture or Lost. Blank = New. (Won needs a booking — made in the app.)', 'Visited'],
  ['Interest level', 'Hot, Warm or Cold.', 'Warm'], ['Assigned to', 'A name exactly as on the Sales team list. Blank = as chosen in the Import window.', ''],
  ['Next action type', 'Call, WhatsApp, Meeting or Visit.', 'Call'], ['Next action date', 'DD-MM-YYYY, today or later.', ''],
  ['Visit date', 'Site visit date, DD-MM-YYYY.', '14-11-2026'], ['Visit time', 'e.g. 11:00 or 4 pm.', '11:00'],
  ['Visit status', 'Planned, Done, No-show or Cancelled. Blank = Done for a past date, Planned for a future one.', 'Done'],
  ['Visit feedback', 'What the customer said at the visit.', 'Liked the east-facing units'],
  ['Last call date', 'DD-MM-YYYY.', '13-11-2026'], ['Last call remark', 'What the customer said on the last call.', 'Will visit with family'],
  ['Lost reason', 'Needed when Stage is Lost — one of the lost reasons (next sheet).', ''], ['Remarks', 'Anything else — kept in the lead notes.', '']
];
ACT15.leadImpTpl = async () => {
  crmInit(); let X; try { X = await loadXLSX(); } catch (x) { toast('Could not prepare the Excel file'); return; }
  const pid = salesPid(), wb = X.utils.book_new();
  const ws = X.utils.aoa_to_sheet([C11_COLS.map(c => c[0]), C11_COLS.map(c => c[2])]); ws['!cols'] = C11_COLS.map(c => ({ wch: Math.max(14, c[0].length + 2) })); X.utils.book_append_sheet(wb, ws, 'Leads');
  const L = (t, a) => [[t]].concat(a.map(x => ['', x])).concat([[]]);
  const types = typesFor(pid, ''), units = c11Units(pid).filter(c11Open).map(u => u.no);
  const aoa = [['How to fill the lead import sheet'], ['Fill one row per lead on the sheet “Leads”. Keep the heading row as it is; delete the example row. Only Name and Mobile are required.'], ['Dates: DD-MM-YYYY (or an Excel date). At most 1,000 rows per import.'], [],
    ['Column', 'What to enter']].concat(C11_COLS.map(c => [c[0], c[1]])).concat([[]])
    .concat(L('Stage', LS.filter(s => s !== 'Won').map(lsl))).concat(L('Next action type', C11_NEXT)).concat(L('Visit status', ['Planned', 'Done', 'No-show', 'Cancelled'])).concat(L('Interest level', ['Hot', 'Warm', 'Cold']))
    .concat(L('Source', col0('src'))).concat(L('Budget', col0('budget'))).concat(L('Requirement (unit type) — ' + (P(pid) ? P(pid).short : ''), types)).concat(L('Assigned to (Sales team)', col0('team'))).concat(L('Lost reason', col0('lost')))
    .concat(units.length ? L('Units not yet sold — ' + (P(pid) ? P(pid).short : ''), units.slice(0, 400)) : []);
  const ws2 = X.utils.aoa_to_sheet(aoa); ws2['!cols'] = [{ wch: 28 }, { wch: 90 }]; X.utils.book_append_sheet(wb, ws2, 'How to fill');
  saveFile('Lead_import_template.xlsx', new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  toast('Template downloaded — fill the sheet “Leads” and choose it in Import leads');
};
/* the extra columns of each row, checked: what is used and what is not (and why) */
let C11_LAST = null;
impAnalyse = (o => function (rows) {
  const A = o(rows); C11_LAST = { A, rows }; if (!A.map || !rows) return A;
  const m = A.map, team = col0('team'), srcs = col0('src'), lost = col0('lost'), budgets = col0('budget');
  const get = (r, k) => m[k] >= 0 ? String(r[m[k]] == null ? '' : r[m[k]]).trim() : '';
  A.extraN = 0; A.warnN = 0;
  A.L.forEach(x => {
    const r = rows[x.row - 1] || [], X_ = {}, W = [];
    const pid = (document.querySelector('#mform #f-pid') || {}).value || salesPid();
    let v;
    if ((v = get(r, 'ldate') || get(r, 'time'))) { const d = c11Date(v); if (!d) W.push(`lead date “${v.slice(0, 20)}” not read`); else if (d > TODAY) W.push('lead date in the future — today used'); else X_.date = d; }
    if ((v = get(r, 'src'))) { const s = c11Pick(v, srcs); if (s) X_.src = s; else W.push(`source “${v.slice(0, 24)}” not on the list — the chosen source used`); }
    if ((v = get(r, 'need'))) X_.need = v.slice(0, 30);
    if ((v = get(r, 'budget'))) { const b = c11Pick(v.replace(/-/g, '–'), budgets); if (b) X_.brange = b; else { const n = +v.replace(/[,₹\s]/g, ''); if (n > 0) { X_.budget = n < 1000 ? n * 1e5 : n; } else W.push(`budget “${v.slice(0, 20)}” not read`); } }
    if ((v = get(r, 'uoi'))) { const U = c11Units(pid), want = v.split(/[,;/]+/).map(t => t.trim()).filter(Boolean); const ok = [], bad = []; want.forEach(t => { const u = U.find(y => y.no.toLowerCase() === t.toLowerCase()); if (u) ok.push(u.no); else bad.push(t); }); if (ok.length) X_.uoi = [...new Set(ok)]; if (bad.length) W.push(`unit${bad.length > 1 ? 's' : ''} ${bad.slice(0, 3).join(', ')} not in this project`); }
    if ((v = get(r, 'interest'))) { const t = c11Pick(v, ['Hot', 'Warm', 'Cold']); if (t) X_.interest = t; else W.push(`interest “${v}” not Hot, Warm or Cold`); }
    if ((v = get(r, 'owner'))) { const t = c11Pick(v, team); if (t && !leadOwnOnly()) X_.owner = t; else if (!t) W.push(`“${v.slice(0, 24)}” is not on the Sales team list — assigned as chosen`); }
    if ((v = get(r, 'stage'))) { const s = c11Stage(v); if (!s) W.push(`stage “${v.slice(0, 24)}” not known — New used`); else if (s === 'Won') { X_.stage = 'Negotiation'; W.push('Won needs a booking — imported as Negotiation; make the booking from the lead'); } else X_.stage = s; }
    if (X_.stage === 'Lost') { const lr = c11Pick(get(r, 'lostr'), lost); if (lr) X_.lostr = lr; else { X_.lostr = 'Not given (import)'; W.push('Lost without a reason from the list'); } }
    if ((v = get(r, 'ntype'))) { const t = c11Pick(v, C11_NEXT) || (/^re-?visit|site visit$/i.test(v) ? 'Visit' : /^phone|call back$/i.test(v) ? 'Call' : ''); if (t) X_.nt = t; else W.push(`next action “${v.slice(0, 20)}” not Call, WhatsApp, Meeting or Visit`); }
    if ((v = get(r, 'ndate'))) { const d = c11Date(v); if (!d) W.push(`next action date “${v.slice(0, 20)}” not read`); else if (d < TODAY) { X_.nd = TODAY; W.push('next action date passed — set for today'); } else X_.nd = d; }
    if ((v = get(r, 'vdate'))) { const d = c11Date(v); if (!d) W.push(`visit date “${v.slice(0, 20)}” not read`); else {
      let st = c11Pick(get(r, 'vstatus'), ['Planned', 'Done', 'No-show', 'Cancelled']) || (/^(completed|visited|yes)$/i.test(get(r, 'vstatus')) ? 'Done' : /^(scheduled|fixed)$/i.test(get(r, 'vstatus')) ? 'Planned' : /^(no show|not came|did not come)$/i.test(get(r, 'vstatus')) ? 'No-show' : '');
      if (!st) st = d <= TODAY ? 'Done' : 'Planned'; if (st === 'Planned' && d < TODAY) { W.push('planned visit date has passed — set for today'); }
      if (st === 'Done' && d > TODAY) { W.push('a visit in the future cannot be done — kept as Planned'); st = 'Planned'; }
      X_.visit = { date: st === 'Planned' && d < TODAY ? TODAY : d, time: c11Time(get(r, 'vtime')) || '11:00', st, fb: get(r, 'vfb').slice(0, 300) }; } }
    else if (get(r, 'vfb')) W.push('visit feedback without a visit date');
    if ((v = get(r, 'cdate'))) { const d = c11Date(v); if (d && d <= TODAY) X_.call = { date: d, rem: get(r, 'crem').slice(0, 300) }; else W.push(`last call date “${v.slice(0, 20)}” not read`); }
    if (Object.keys(X_).length) { x.x = X_; A.extraN++; } if (W.length && x.st === 'new') { x.w = W; A.warnN++; }
  });
  return A;
})(impAnalyse);
impColTxt = (o => A => { let h = o(A); if (!A.map) return h; const lbl = { ldate: 'Lead date', src: 'Source', need: 'Requirement', budget: 'Budget', uoi: 'Unit of interest', stage: 'Stage', interest: 'Interest', owner: 'Assigned to', ntype: 'Next action', ndate: 'Next action date', vdate: 'Visit date', vtime: 'Visit time', vstatus: 'Visit status', vfb: 'Visit feedback', cdate: 'Last call', crem: 'Last call remark', lostr: 'Lost reason' };
  const got = Object.keys(lbl).filter(k => A.map[k] >= 0).map(k => lbl[k]); if (!got.length) return h;
  return h.replace(/(Columns used — [\s\S]*?)( · also kept| · no heading|$)/, (mm, a, b) => `${a} · also read: <b>${e(got.join(', '))}</b>${b}`); })(impColTxt);
impPrevHtml = (o => (A, op) => { let h = o(A, op); if (A.err || !A.total || !A.L) return h; const W = A.L.filter(x => x.st === 'new' && x.w);
  if (W.length) h = h.replace(/<\/div>$/, `<details class="impd"><summary class="sm">Rows with something not used · ${W.length}</summary><ul class="sm">${W.slice(0, 60).map(x => `<li>Row ${x.row} · ${e(x.name)}: ${e(x.w.join('; '))}</li>`).join('')}${W.length > 60 ? `<li class="muted">… and ${W.length - 60} more</li>` : ''}</ul></details></div>`);
  return h; })(impPrevHtml);
/* after the import is saved: the details from the sheet go onto the new leads */
function c11ImpApply(id) {
  const r = CL('crmImports').find(x => x.id === id); if (!r || !C11_LAST || !C11_LAST.A || !C11_LAST.A.L) return;
  const me = meName(), Ls = S.leads.filter(l => l.imp === id), byPh = new Map(Ls.map(l => [digits(l.phone), l])); let n = 0;
  C11_LAST.A.L.filter(x => x.st === 'new' && x.x).forEach(x => {
    const l = byPh.get(digits(x.phone)); if (!l) return; const X_ = x.x, fu = CL('crmFu').find(f => f.lead === l.id && f.st === 'Open'); n++; l.impX = 1; if (fu) fu.imp = id;
    const act = (o) => { const a = crmAct(l, Object.assign({ imp: id }, o)); return a; };
    if (X_.date) { l.date = X_.date; if (X_.date < TODAY) l.at = X_.date + ' 10:00'; if (fu) fu.made = l.at; }
    if (X_.src) l.src = X_.src; if (X_.need) l.need = X_.need; if (X_.brange) { l.brange = X_.brange; l.budget = brVal(X_.brange); } else if (X_.budget) l.budget = X_.budget;
    if (X_.uoi) l.uoi = X_.uoi; if (X_.interest) l.interest = X_.interest;
    if (X_.owner && X_.owner !== l.owner) { l.owner = X_.owner; if (fu) fu.owner = X_.owner; }
    if (X_.call) act({ type: 'Call', out: '', conn: true, rem: 'From the import sheet' + (X_.call.rem ? ': ' + X_.call.rem : ''), at: X_.call.date + ' 12:00' });
    let vis = null;
    if (X_.visit) { const V = X_.visit; vis = { id: crmId('crmVisits', 'SV-'), lead: l.id, pid: l.pid, no: 1, date: V.date, time: V.time, type: 'First visit', sp: l.owner, people: 0, pickup: 'No', units: (l.uoi || []).join(', '), rem: 'From import ' + id, conf: V.st === 'Planned' ? 'Pending' : 'Yes', st: V.st, resch: [], prev: 'New', made: tsNow(), by: me, imp: id };
      if (V.st === 'Done') { vis.closedOn = V.date; vis.act = { date: V.date, by: l.owner, with: '', units: vis.units, interest: l.interest || '', obj: '', fb: V.fb, next: '', nextT: '', at: V.date + ' ' + V.time, imp: id }; act({ type: 'Visit', rem: `Visit done ${fd(V.date)} (from the import sheet)${V.fb ? ' — ' + V.fb : ''}`, at: V.date + ' ' + V.time }); }
      else if (V.st !== 'Planned') vis.closedOn = V.date;
      CW('crmVisits').unshift(vis); }
    /* stage: as written, but never below what the visit shows */
    let st = X_.stage || 'New'; if (vis && vis.st === 'Planned' && lRank(st) < lRank('Visit Scheduled') && st !== 'Nurture' && st !== 'Lost') st = 'Visit Scheduled'; if (vis && vis.st === 'Done' && lRank(st) < lRank('Visited') && st !== 'Nurture' && st !== 'Lost') st = 'Visited';
    if (st !== 'New') { (l.hist = l.hist || []).push({ st, from: 'New', at: tsNow(), by: me }); l.stage = st; act({ type: 'Stage', rem: `New → ${lsl(st)} · from the import sheet` }); if (st !== 'New' && !X_.call) act({ type: 'System', rem: 'Contacted before the import (stage from the sheet)' }); }
    if (st === 'Lost') { if (fu) { fu.st = 'Done'; fu.done = { at: tsNow(), by: me, out: 'Lost' }; } if (vis && vis.st === 'Planned') { vis.st = 'Cancelled'; vis.closedOn = TODAY; } l.lostReason = X_.lostr; l.lostNote = 'From import ' + id; l.next = null; return; }
    /* next action: a planned visit, else the sheet's next action, else the first call stays */
    if (vis && vis.st === 'Planned') { if (fu) { fu.st = 'Done'; fu.done = { at: tsNow(), by: me, out: 'Visit fixed (import)' }; } l.next = vis.date; l.nextT = 'Visit'; return; }
    if (X_.nt || X_.nd || st !== 'New') { const nd = X_.nd || TODAY, nt = X_.nt || 'Call';
      if (fu) { fu.date = nd; fu.type = nt; fu.purpose = st === 'New' ? fu.purpose : (nt === 'Visit' ? 'Fix the site visit' : 'Next action from the import sheet'); } l.next = nd; l.nextT = nt; }
  });
  if (n) { log(`Import ${id}: details from the sheet added to ${n} lead${n === 1 ? '' : 's'} (dates, stages, visits, next actions)`, r.pid, 'Sales'); save(); }
}
document.addEventListener('submit', ev => {
  const f = ev.target; if (!f || f.id !== 'mform' || !f.querySelector('#impPrev')) return; const before = (CL('crmImports')[0] || {}).id;
  setTimeout(() => { const top = CL('crmImports')[0]; if (top && top.id !== before) { try { c11ImpApply(top.id); } catch (x) { console.error(x); toast('Leads imported, but some details from the sheet could not be added'); } rerender(); } }, 0);
}, true);
/* the template button in the Import window */
ACT15.leadImport = (o => d => { o(d); const m = [...document.querySelectorAll('#mform')].pop(); if (!m || !m.querySelector('#impPrev')) return;
  const p = m.querySelector('.bd > p, p'); if (p) p.innerHTML = 'Bring in many leads at once — a Facebook lead download, a housing society list or our <b>Excel template</b>. Only the <b>name</b> and <b>mobile</b> are required; the template also takes the lead date, stage, requirement, unit of interest, next action, site visit and last call. Nothing is saved until you press Import.' +
    ' <button type="button" class="btn sm" data-act="leadImpTpl" style="margin-left:4px">⬇ Excel template</button>'; })(ACT15.leadImport);
/* undo of an import whose sheet gave details: a lead nobody has worked on since the import (only the import's own activities,
   visits and follow-ups) is removed with them; the rest stay, as for any import */
ACT15.leadImpUndo = (o => d => {
  const r = CL('crmImports').find(x => x.id === d.id); if (!r || r.undone || !S.leads.some(l => l.imp === r.id && l.impX)) return o(d);
  if (!(crmMgr() || r.by === meName())) { toast(`Only ${r.by || 'the person who imported it'} or the Sales Manager can undo import ${r.id}`); return; }
  const bk = new Set((S.bookings || []).map(b => b.lead).filter(Boolean)), aps = new Set((S.approvals || []).map(a => a.ref)), held = new Set(); Object.values(S.units || {}).forEach(U => (U || []).forEach(u => { if (u.holdLead) held.add(u.holdLead); }));
  const mine = S.leads.filter(l => l.imp === r.id), free = mine.filter(l => !CL('crmActs').some(a => a.lead === l.id && a.imp !== r.id) && !CL('crmVisits').some(v => v.lead === l.id && v.imp !== r.id) && !CL('crmFu').some(f => f.lead === l.id && f.imp !== r.id && f.st !== 'Open') && !bk.has(l.id) && !aps.has(l.id) && !held.has(l.id) && !(l.reenq || []).length && (l.impX || (lStage(l) === 'New' && !l.need && !l.brange)));
  const keep = mine.length - free.length, reL = S.leads.filter(l => (l.reenq || []).some(x => x.imp === r.id));
  if (!free.length && !reL.length) { toast(`Nothing to undo — work has started on all ${mine.length} leads of ${r.id}`); return; }
  modal(`Undo import ${e(r.id)}`, `<p>${free.length ? `<b>${free.length} lead${free.length === 1 ? '' : 's'}</b> that nobody has worked on since the import ${free.length === 1 ? 'is' : 'are'} removed, with the follow-ups, visits and history the sheet gave ${free.length === 1 ? 'it' : 'them'}.` : 'No lead is removed.'}${keep ? ` <b>${keep}</b> ${keep === 1 ? 'stays because work has started on it' : 'stay because work has started on them'}.` : ''}${reL.length ? ` The re-enquiry this import added to <b>${reL.length}</b> existing lead${reL.length === 1 ? '' : 's'} is taken off.` : ''}</p>`, () => {
    const ids = new Set(free.map(l => l.id)), cut = (k, f) => { const A = CW(k); for (let i = A.length - 1; i >= 0; i--) if (f(A[i])) A.splice(i, 1); };
    for (let i = S.leads.length - 1; i >= 0; i--) if (ids.has(S.leads[i].id)) S.leads.splice(i, 1);
    cut('crmFu', f => ids.has(f.lead)); cut('crmVisits', v => ids.has(v.lead)); cut('crmActs', a => a.imp === r.id && ids.has(a.lead) || (a.imp === r.id && a.type === 'System' && /^Re-enquiry/.test(a.rem || '')));
    reL.forEach(l => { l.reenq = l.reenq.filter(x => x.imp !== r.id); if (!l.reenq.length) delete l.reenq; });
    r.undone = { at: tsNow(), by: meName(), n: free.length, kept: keep };
    log(`Import ${r.id} undone: ${free.length} lead${free.length === 1 ? '' : 's'} removed${keep ? ', ' + keep + ' kept (work started)' : ''}`, r.pid, 'Sales');
    toast(`Import ${r.id} undone — ${free.length} lead${free.length === 1 ? '' : 's'} removed${keep ? `, ${keep} kept` : ''}`); }, 'Undo import');
})(ACT15.leadImpUndo);

/* ---------- B. unit of interest: shown in the lead file and changed at any open stage ---------- */
ACT15.uoiEdit = d => {
  const l = LEADOF(d.id); if (!l) return; if (!lOpen(l)) { toast('The lead is closed — reactivate it first'); return; }
  const U = c11Units(l.pid), cur = new Set(c11Uoi(l)), types = typesFor(l.pid, l.need || '');
  const box = U.length ? `<div class="f w"><label>Units of interest</label><input type="text" id="uoiQ" placeholder="Find a unit (number or type)" aria-label="Find a unit" autocomplete="off"><div class="uoil" id="uoiL">${U.filter(u => c11Open(u) || cur.has(u.no)).map(u => `<label class="uoiu" data-t="${e((u.no + ' ' + u.type).toLowerCase())}"><input type="checkbox" name="uoi" value="${e(u.no)}" ${cur.has(u.no) ? 'checked' : ''}> <b>${e(u.no)}</b> <span class="sm muted">${e(u.type)}${u.status !== 'Available' ? ' · ' + e(u.status) : ''}</span></label>`).join('')}</div><span class="hint">Tick one or more. Sold units are not listed.</span></div>` : `<p class="sm muted">This project has no units yet — the unit type is kept.</p>`;
  modal(`Unit of interest · ${e(l.name)}`, fields([{ k: 'need', l: 'Requirement (unit type)', type: 'select', o: [['', '— choose —']].concat(types), v: l.need || '' }]) + box + fields([{ k: 'why', l: 'Why it changed (optional)', w: 1, v: '' }]), (f, form) => {
    const pick = [...form.querySelectorAll('input[name=uoi]:checked')].map(x => x.value), was = c11Uoi(l), ch = [];
    if ((l.need || '') !== (f.need || '')) { ch.push(`unit type ${l.need || '—'} → ${f.need || '—'}`); l.need = f.need; }
    if (was.join(',') !== pick.join(',')) { ch.push(`units ${was.join(', ') || '—'} → ${pick.join(', ') || '—'}`); l.uoi = pick; }
    if (!ch.length) { toast('Nothing changed'); return; }
    crmAct(l, { type: 'Edit', rem: 'Unit of interest: ' + ch.join(' · ') + (f.why ? ' — ' + f.why : '') }); toast('Unit of interest updated'); setTimeout(() => ACT.leadView({ id: l.id }), 50); }, 'Save');
  const q = document.getElementById('uoiQ'); if (q) q.addEventListener('input', () => { const s = q.value.trim().toLowerCase(); document.querySelectorAll('#uoiL .uoiu').forEach(x => { x.hidden = !!s && !x.dataset.t.includes(s); }); });
};
GATE.uoiEdit = 'lead';
const c11UoiTxt = l => [l.need, c11Uoi(l).join(', ')].filter(Boolean).join(' · ') || '—';
/* a lead's chosen units count as strong interest on the unit's prospects list */
unitPros = (o => (pid, u) => { const X = o(pid, u), have = new Set(X.map(x => x.l.id));
  S.leads.filter(l => l.pid === pid && lOpen(l) && leadSeen(l) && c11Uoi(l).includes(u.no)).forEach(l => { const x = X.find(y => y.l.id === l.id); if (x) { x.sc += 35; x.why.unshift('marked interested'); } else if (!have.has(l.id)) X.push({ l, sc: 35, why: ['marked interested'] }); });
  return X.sort((a, b) => b.sc - a.sc || String(b.l.date).localeCompare(String(a.l.date))); })(unitPros);

/* ---------- lead file additions: unit of interest (with Change) and the visit photos ---------- */
ACT15.leadView = (o => d => { const r = o(d); try { c11LeadFile(d.id); } catch (x) { /* never stop the lead file */ } return r; })(ACT15.leadView);
function c11LeadFile(id) {
  const l = LEADOF(id); if (!l || S.ent !== 'INH') return; const sc = [...document.querySelectorAll('.scrim')].pop(); if (!sc) return; const dl = sc.querySelector('dl.kv'); if (!dl || dl.querySelector('[data-c11]')) return;
  const can = lOpen(l) && (typeof crmCan !== 'function' || crmCan('lead')) && leadSeen(l);
  dl.insertAdjacentHTML('beforeend', `<dt data-c11>Unit of interest</dt><dd>${e(c11UoiTxt(l))}${can ? ` <button type="button" class="btn sm" data-act="uoiEdit" data-id="${e(l.id)}">Change</button>` : ''}</dd>`);
  const ph = CL('crmVisits').filter(v => v.lead === l.id && v.act && (v.act.photo || []).length);
  if (ph.length) dl.insertAdjacentHTML('beforeend', `<dt>Visit photos</dt><dd>${ph.map(v => `<span class="sm muted">Visit ${v.no} · ${fds(v.act.date)}</span> ${cfChips(v.act.photo)}`).join('<br>')}</dd>`);
}

/* ---------- C. next action type: Call, WhatsApp, Meeting or Visit ---------- */
function c11NextOpts(root) { (root || document).querySelectorAll('#mform select#f-nt').forEach(s => { const has = [...s.options].map(o => o.value);
  if (!has.includes('Visit') && !has.includes('Revisit')) s.insertAdjacentHTML('beforeend', '<option value="Visit">Visit</option>');
  [...s.options].forEach(o => { if (o.value === 'Revisit') o.textContent = 'Visit'; }); }); }
['leadLog', 'visRep', 'fuDone', 'fuResch'].forEach(a => { const o = ACT15[a]; if (typeof o !== 'function') return; ACT15[a] = d => { const r = o(d); c11NextOpts(); return r; }; });
/* "Visit" chosen as the next action in Log activity: after saving, the Schedule visit window opens on that date */
let C11_VIS = null;
document.addEventListener('submit', ev => { const f = ev.target; if (!f || f.id !== 'mform') return; const nt = f.querySelector('select#f-nt'), nd = f.querySelector('#f-nd'); if (!nt || nt.value !== 'Visit' || !f.dataset.c11lead) return; C11_VIS = { id: f.dataset.c11lead, date: nd ? nd.value : '' }; setTimeout(() => { C11_VIS = null; }, 2000); }, true);
ACT15.leadLog = (o => d => { const r = o(d); const m = [...document.querySelectorAll('#mform')].pop(); if (m && d && d.id) m.dataset.c11lead = d.id; return r; })(ACT15.leadLog);
ACT15.leadView = (o => d => { if (C11_VIS && C11_VIS.id === d.id) { const v = C11_VIS; C11_VIS = null; const l = LEADOF(v.id); if (l && lOpen(l) && !visOpen(l)) { ACT.visNew({ id: v.id }); const dt = document.querySelector('#mform #f-date'); if (dt && v.date && v.date >= TODAY) dt.value = v.date; toast('Next action is a visit — fix its time and who will attend'); return; } } return o(d); })(ACT15.leadView);
/* the visit's own units field starts from the lead's unit of interest, and a unit typed there is kept on the lead */
ACT15.visNew = (o => d => { const r = o(d); const l = LEADOF(d.id); const u = document.querySelector('#mform #f-units'); if (l && u && !u.value) u.value = c11Uoi(l).join(', '); return r; })(ACT15.visNew);

/* ---------- D. lead stages as tabs ---------- */
const C11_TABS = ['Active', 'New', 'Contacted', 'Qualified', 'Visit Scheduled', 'Visited', 'Negotiation', 'Nurture', 'Won', 'Lost', 'All'];
const C11_CHECKS = ['Awaiting approval', 'Rescheduled 3+', 'No next action', 'First call due', 'Can be marked Lost'];
leadsTab = (o => pid => {
  let h = o(pid); if (S.ent !== 'INH') return h; const cur = S.crmLView || 'Active', all = S.leads.filter(l => l.pid === pid && leadSeen(l));
  const cnt = x => x === 'All' ? all.length : x === 'Active' ? all.filter(lOpen).length : leadRows(pid, x, '', '').length;
  const tabs = `<div class="c11tabs" role="tablist" aria-label="Lead stage">${C11_TABS.map(x => { const on = x === cur; return `<button type="button" role="tab" aria-selected="${on}" class="c11tab${on ? ' on' : ''}" data-act="crmLV" data-v="${e(x)}">${e(x === 'Negotiation' ? 'Negotiation' : x === 'Nurture' ? 'Nurture / On hold' : x)} <span class="cnt">${cnt(x)}</span></button>`; }).join('')}</div>`;
  const chk = `<select data-bind="crmLView" aria-label="Checks"><option value="${C11_TABS.includes(cur) ? e(cur) : 'Active'}"${C11_CHECKS.includes(cur) ? '' : ' selected'}>Checks: none</option>${C11_CHECKS.map(x => `<option value="${e(x)}"${x === cur ? ' selected' : ''}>${e(lsl(x))} · ${cnt(x)}</option>`).join('')}</select>`;
  h = h.replace(/<div class="row lvchips"[^>]*>[\s\S]*?<\/div>/, tabs);
  h = h.replace(/<select data-bind="crmLView"[^>]*>[\s\S]*?<\/select>/, chk);
  return h;
})(leadsTab);

/* ---------- E. visit report: a photo with the client is required ---------- */
const C11_PH = {};   // visit id → photos already stored for a report that was refused for another reason
ACT15.visRep = (o => d => { const r = o(d); const m = [...document.querySelectorAll('#mform')].pop(); const v = CL('crmVisits').find(x => x.id === d.id);
  if (!m || !v || m.querySelector('#cfin-vsph')) return r; m.dataset.c11vis = v.id;
  const fb = m.querySelector('#f-fb'); const at = (fb && fb.closest('.f')) || m.querySelector('.form');
  const html = cfBox('vsph', 'Photo with the client*', 'A photo of the customer at the site — take it with the phone camera or choose one. Required to close the visit.');
  if (at) at.insertAdjacentHTML(fb ? 'afterend' : 'beforeend', html);
  const inp = m.querySelector('#cfin-vsph'); if (inp) { inp.setAttribute('accept', 'image/*'); inp.removeAttribute('multiple'); inp.setAttribute('capture', 'environment'); inp.setAttribute('aria-required', 'true'); }
  if (C11_PH[v.id]) { const el = document.getElementById('cfl-vsph'); if (el) el.innerHTML = `<div class="sm">✅ Photo already stored: ${e(C11_PH[v.id].map(x => x.name).join(', '))}</div>`; }
  return r; })(ACT15.visRep);
/* the photo must be there; it is stored first, then the report is saved and the photo attached to it */
document.addEventListener('submit', ev => {
  const f = ev.target; if (!f || f.id !== 'mform' || !f.dataset.c11vis) return; const id = f.dataset.c11vis;
  if (f.dataset.c11go) { delete f.dataset.c11go; setTimeout(() => { const v = CL('crmVisits').find(x => x.id === id); if (v && v.st === 'Done' && v.act && C11_PH[id]) { v.act.photo = C11_PH[id]; delete C11_PH[id]; save(); } }, 0); return; }
  if (C11_PH[id]) { f.dataset.c11go = '1'; return; }
  ev.preventDefault(); ev.stopImmediatePropagation();
  const box = f.querySelector('#cfin-vsph'), err = (t) => { f.querySelectorAll('.c11err').forEach(x => x.remove()); if (box) { box.closest('.f').insertAdjacentHTML('beforeend', `<div class="uxfm c11err" role="alert">${e(t)}</div>`); box.closest('.f').scrollIntoView({ block: 'center', behavior: 'smooth' }); box.focus(); } else toast(t); };
  const files = (CF.vsph || []).filter(x => /^image\//.test(x.type || '') || /\.(jpe?g|png|webp|gif|heic)$/i.test(x.name || ''));
  if (!files.length) { err((CF.vsph || []).length ? 'Attach a photo (JPG or PNG), not a PDF.' : 'Attach a photo with the client — it is required to close the visit.'); return; }
  CF.vsph = files.slice(0, 1);
  const btn = f.querySelector('footer button[type=submit]'); if (btn) { btn.disabled = true; btn.dataset.l = btn.textContent; btn.textContent = 'Saving photo…'; }
  (async () => { try { C11_PH[id] = await cfSave('vsph', 'vs:' + id); f.querySelectorAll('.c11err').forEach(x => x.remove()); if (btn) { btn.disabled = false; btn.textContent = btn.dataset.l; } f.dataset.c11go = '1'; f.requestSubmit(btn || undefined); }
    catch (x) { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.l; } err((x && x.message) || 'The photo could not be saved — try again'); } })();
}, true);
