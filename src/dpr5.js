/* ================= DPR, revised to the owner's list of 5 Dec 2026 and the stores / safety / quality SOPs =================
   - quantity above the WBS scope is accepted with a reason (scope can grow); Billing sees it as "Over contract — raise VO"
     and the Billing Engineer is notified
   - plan for tomorrow is entered per WBS element; the next day's DPR shows it as "Plan today"
   - labour: planned and present are both typed by the Site Engineer; trades can be added
   - material received comes from that day's GRNs (against PO / without PO), material issued from that day's issue slips —
     both read-only here; "+ GRN" / "+ Issue slip" open the store forms on top of the DPR and come back to it
   - safety comes from the incident reports of that day and the daily safety report ("Safety report not submitted" if none);
     with no incident the Site Engineer ticks "No incident / near miss today"
   - quality tests of that day are listed with their test report
   - hindrances & escalations: each line names the person it is escalated to; it goes to the Hindrance Register and to
     that person's Alerts and notifications
   - at least DPR_MIN_PHOTOS photos; a remark under each photo is optional (owner, 6 Dec 2026: two photos, remark not mandatory)
   - the date list shows every date of the last 7 days, Sundays included (owner, 6 Dec 2026); older than 48 hours stay locked until PM – Civil unlocks
   - mandatory: work done, material received (or "none today"), material issued (or "none today"), labour planned and
     present, photos, plan for tomorrow */
const DPR_MIN_PHOTOS = 2;
const DPR_GSTATE = {};   /* per project: which WBS elements the user opened or closed in the DPR form (this browser only) */
const incDate = i => String(i.date || i.dt || '').slice(0, 10);
const incOn = (pid, date) => (S.incidents || []).filter(i => i.pid === pid && incDate(i) === date && i.status !== 'Cancelled');
const safRepOn = (pid, date) => (S.safDaily || []).find(r => r.pid === pid && r.date === date);
const testsOn = (pid, date) => (S.tests || []).filter(t => t.pid === pid && (t.date === date || t.r7On === date || t.r28On === date || t.resOn === date));
const LV_TONE = { L1: 'good', L2: 'warn', L3: 'warn', L4: 'bad', L5: 'bad' };
/* people a hindrance can be escalated to: the app's users, or the role holders in the browser-only copy */
function escPeople() {
  const us = (S.users || []).filter(u => u.active !== false && u.name);
  const L = us.length ? us.map(u => [u.name, u.role]) : Object.entries(PEOPLE).map(([r, n]) => [n, r]);
  const seen = new Set(); return L.filter(([n, r]) => { const k = n + '|' + r; if (seen.has(k)) return false; seen.add(k); return true; });
}

dprForm = function (pid, keep) {
  pid = pid || defP(); const p = P(pid); keep = keep || {};
  const W = S.wbs[pid]; if (!W) { toast('Assign a WBS to ' + (p ? p.short : 'this project') + ' first (Project WBS page)'); S.pf = pid; location.hash = '#wbs'; return; }
  const dates = [0, 1, 2, 3, 4, 5, 6].map(k => addDays(TODAY, -k)); if (keep.force && keep.ddate && !dates.includes(keep.ddate)) dates.push(keep.ddate);
  const lockd = x => dprLocked(pid, x) && !(keep.force && x === keep.ddate);
  const ddate = keep.ddate && dates.includes(keep.ddate) && !lockd(keep.ddate) ? keep.ddate : TODAY;
  const ex = S.dprs.find(d => d.pid === pid && d.date === ddate) || null; const exSt = dprSt(ex);
  const exA = {}; if (ex) ex.acts.forEach(a => { if (a.wbs) exA[a.wbs] = (exA[a.wbs] || 0) + (+a.act || 0); });
  const last = ex || S.dprs.filter(d => d.pid === pid && d.date < ddate).slice(-1)[0] || S.dprs.filter(d => d.pid === pid).slice(-1)[0] || firstDprTpl(p, W);
  const prevD = S.dprs.filter(d => d.pid === pid && d.date < ddate).slice(-1)[0];
  const isQ = isQuoteProj(pid); const q = isQ ? qEnqOf(pid) : null;
  const grp = c => W.els.find(x => x.lvl === 1 && x.c === c.split('.')[0]) || {};
  const els = W.els.filter(x => x.lvl === 2);
  const doneX = x => wbsDone(S, pid, x) - (exA[x.c] || 0);
  const pctX = x => x.u === 'LS' ? doneX(x) : doneX(x) / (x.qty || 1) * 100;
  const bal = x => x.u === 'LS' ? 100 - doneX(x) : x.qty - doneX(x);
  const isDone = x => pctX(x) >= 99.95;
  /* plan today = yesterday's plan for tomorrow (older DPRs: the plan typed that day) */
  const prev = {}; if (prevD && prevD.tom) Object.entries(prevD.tom).forEach(([c, v]) => { prev[c] = +v || 0; }); else (last.acts || []).forEach(a => { if (a.wbs) prev[a.wbs] = a.plan; });
  if (ex) ex.acts.forEach(a => { if (a.wbs && a.plan != null) prev[a.wbs] = a.plan; });
  const nOpen = els.filter(x => !isDone(x)).length; const nFin = els.length - nOpen;
  const projOpts = (execP().some(([k]) => k === pid) ? execP() : [[pid, p.code + ' · ' + p.short]].concat(execP()));
  const apprOn = x => { const d = S.dprs.find(y => y.pid === pid && y.date === x); return d && dprSt(d) === 'Approved'; };
  const mats = els.map(x => elMats(pid, x));
  const eq = (S.equip || []).filter(x => x.pid === pid); const eqDown = eq.filter(x => !/working|idle|available/i.test(x.status || 'Working'));
  const actV = x => ex ? (exA[x.c] || '') : '';
  /* plan for tomorrow (usability review: it started at 0): a saved DPR keeps what was typed; a new one is filled from the
     schedule — the element's balance spread over the days left to its finish date, for elements whose window includes tomorrow */
  const tomSched = x => { const t1 = addDays(ddate, 1), st = x.rs || x.ts || p.start, fin = x.rf || x.tf || p.end; if (isDone(x) || !fin || t1 < st || t1 > fin) return ''; const v = bal(x) / Math.max(1, diff(t1, fin) + 1); return v > 0 ? String(+v.toFixed(x.u === 'MT' ? 2 : 1)) : ''; };
  const tomV = x => ex && ex.tom ? (ex.tom[x.c] || '') : ex ? '' : tomSched(x);
  const exOver = {}; ((ex && ex.over) || []).forEach(o => { exOver[o.c] = o.why; });
  /* work rows */
  let rowsW = ''; let gPrev = null; const gOpen = {}, gPlan = {}, gVal = {}; els.forEach(x => { const gc = grp(x.c).c; gOpen[gc] = (gOpen[gc] || 0) + (isDone(x) ? 0 : 1); if (!isDone(x) && prev[x.c] > 0) gPlan[gc] = (gPlan[gc] || 0) + 1; if (+actV(x) > 0 || +tomV(x) > 0 || exOver[x.c]) gVal[gc] = 1; });
  /* elements are collapsed (owner, 6 Dec 2026 — not all work runs in parallel); an element opens by itself when it has work
     planned for today or values already entered; what the user opens or closes is kept while the form is redrawn */
  const gSt = DPR_GSTATE[pid] = DPR_GSTATE[pid] || {}; const gIsOpen = gc => gSt[gc] != null ? gSt[gc] : !!(gPlan[gc] || gVal[gc]);
  els.forEach((x, i) => {
    const g = grp(x.c); if (g.c !== gPrev) { gPrev = g.c; const op = gIsOpen(g.c); rowsW += `<tr class="dprg dprgh${gOpen[g.c] ? '' : ' dprgfin'}" data-g="${e(g.c || '')}" role="button" tabindex="0" aria-expanded="${op}" title="Tap to ${op ? 'hide' : 'show'} the sub-elements"><td class="mhide"><span class="dprarr" aria-hidden="true">${op ? '▾' : '▸'}</span> <b class="code">${e(g.c || '')}</b></td><td colspan="8"><span class="dprarr mshow" aria-hidden="true">${op ? '▾' : '▸'}</span> <b><span class="code mshow">${e(g.c || '')} </span>${e(g.n || '')}</b> <span class="sm muted dprgcnt">${gOpen[g.c] || 0} open${gPlan[g.c] ? ' · ' + gPlan[g.c] + ' planned today' : ''}</span></td></tr>`; }
    const dn = doneX(x), pc = pctX(x), u = x.u === 'LS' ? '%' : x.u, fin = isDone(x); const b = bal(x);
    const desc = x.full && x.full !== x.n ? `<div class="sm muted dprdesc" title="${e(x.full)}">${e(x.full.length > 140 ? x.full.slice(0, 140) + '…' : x.full)}</div>` : '';
    rowsW += `<tr class="dprsub${fin ? ' dprfin' : ''}${gIsOpen(g.c) ? '' : ' gshut'}" data-g="${e(g.c || '')}" data-wi="${i}"><td class="mhide">${code(x.c)}</td><td class="mtitle"><span class="mshow">${code(x.c)} </span>${e(x.n)}${x.boq ? ` <span class="pill">BOQ ${e(x.boq)}</span>` : x.src === 'template' ? ' <span class="pill">template step</span>' : ''}${desc}</td><td class="num m3">${x.u === 'LS' ? 'LS' : (+x.qty).toLocaleString('en-IN') + ' ' + e(x.u)}</td><td class="num m3">${x.u === 'LS' ? Math.min(100, pc).toFixed(0) + '%' : fq(dn, x.u)}</td><td class="num m3"><b style="color:${b < -1e-9 ? 'var(--bad)' : 'inherit'}">${x.u === 'LS' ? Math.max(0, 100 - pc).toFixed(0) + '%' : fq(b, x.u)}</b></td><td class="m3 mlast" style="min-width:80px">${bar(Math.min(100, pc))}<span class="sm muted">${pc.toFixed(0)}%</span>${fin ? ' ' + pill('Complete', 'good') : ''}</td><td class="num m4">${prev[x.c] ? prev[x.c] + ' ' + e(u) : '<span class="muted">—</span>'}</td>
      <td class="num m4"><input type="number" step="any" min="0" name="act${i}" data-bal="${x.u === 'LS' ? 100 - dn : b}" title="Balance ${fq(b, x.u)}" aria-label="Actual today ${e(x.n)}" value="${actV(x)}" placeholder="0" style="width:86px"> <span class="sm muted">${e(u)}</span><div class="dprover sm" hidden><span style="color:var(--bad)">Above scope by <b class="ovq"></b> ${e(u)}</span><input name="ovw${i}" placeholder="Reason (scope increased…)" value="${e(exOver[x.c] || '')}" aria-label="Reason for quantity above scope ${e(x.n)}"></div></td>
      <td class="num m4 mlast"><input type="number" step="any" min="0" name="tom${i}" aria-label="Plan for tomorrow ${e(x.n)}" value="${tomV(x)}" placeholder="0" style="width:86px"> <span class="sm muted">${e(u)}</span></td></tr>`;
  });
  /* labour */
  const labRows = (ex ? ex.lab : last.lab || []).map(l => ({ t: l.t, c: l.c, plan: l.plan, pres: ex ? l.pres : '' }));
  const labRow = (l, i) => `<tr><td class="mtitle">${l.t != null ? `${e(l.t)}<input type="hidden" name="labt${i}" value="${e(l.t)}"><div class="sm muted mshow">${e(l.c)}</div>` : `<input name="labt${i}" placeholder="Trade" aria-label="Trade"><div class="mshow"><input name="labc${i}" placeholder="Contractor" aria-label="Contractor"></div>`}</td><td class="sm mhide">${l.t != null ? `${e(l.c)}<input type="hidden" name="labc${i}" value="${e(l.c)}">` : `<input name="labc${i}" placeholder="Contractor" aria-label="Contractor">`}</td><td class="num m6"><input type="number" min="0" inputmode="numeric" name="labp${i}" aria-label="Planned ${e(l.t || 'trade')}" value="${l.plan != null ? l.plan : ''}" style="width:80px"></td><td class="num m6"><input type="number" min="0" inputmode="numeric" name="lab${i}" aria-label="Present ${e(l.t || 'trade')}" value="${l.pres != null ? l.pres : ''}" style="width:80px"></td></tr>`;
  /* hindrances & escalations */
  const ppl = escPeople(); const exH = (ex && ex.hindRows) || (ex && ex.hind ? [{ h: ex.hind, to: '', role: '', type: 'Hindrance' }] : []);
  const hRow = (h, i) => `<tr><td class="m12"><input name="hd${i}" value="${e(h.h || '')}" placeholder="Issue / hindrance" aria-label="Issue ${i + 1}" style="width:100%"></td><td class="m6"><select name="hto${i}" aria-label="Escalated to" style="width:100%"><option value="">— escalate to —</option>${ppl.map(([n, r]) => `<option value="${e(n + '|' + r)}" ${h.to === n && (!h.role || h.role === r) ? 'selected' : ''}>${e(n)} (${e(r)})</option>`).join('')}</select></td><td class="m6"><select name="hty${i}" aria-label="Type">${['Hindrance', 'Issue', 'Escalation'].map(t => `<option ${t === (h.type || 'Hindrance') ? 'selected' : ''}>${t}</option>`).join('')}</select></td></tr>`;
  const hRows = (exH.length ? exH : [{}, {}]);
  const srcNote = isQ ? `WBS built from quotation <b>${e(q.quote || q.id)}</b>${W.tname ? ' in the “' + e(W.tname) + '” structure' : ''} · ${els.filter(x => x.boq).length} BOQ items` : `WBS from template <b>${e(W.tname || W.tid || '')}</b>`;
  const exNote = !ex ? '' : exSt === 'Approved' ? `<br><b style="color:var(--bad)">The DPR for ${fd(ddate)} is approved by ${e(ex.apBy || PEOPLE[DPR_APPROVER] || DPR_APPROVER)} and locked. Pick another date.</b>` : exSt === 'Returned' ? `<br><b style="color:var(--bad)">Returned by ${e(ex.retBy || DPR_APPROVER)}${ex.retRem ? ': “' + e(ex.retRem) + '”' : ''}</b> — the returned report is loaded below; correct it and submit again for approval.` : `<br><b style="color:var(--warn)">A DPR for ${fd(ddate)} is awaiting approval — it is loaded below; submitting replaces it and goes back to ${DPR_APPROVER}.</b>`;
  const fv = (k, dflt) => ex && ex[k] != null ? ex[k] : dflt;
  const H = t => `<div class="code" style="margin-bottom:6px">${t}</div>`;
  const chk = (n, t, on) => `<label class="dprnil"><input type="checkbox" name="${n}" value="1" ${on ? 'checked' : ''}> ${t}</label>`;
  modal(`Daily Progress Report · D-08`, `${rule(`<b>${e(p.code)} · ${e(p.short)} · ${fd(ddate)}</b> — Site Engineer fills by 6:30 pm; ${DPR_APPROVER} approves (or returns with remarks) by 7 pm and forwards to MD. <b>Required:</b> work done, material received and issued (or tick “none today”), labour planned and present, at least ${DPR_MIN_PHOTOS} photos, plan for tomorrow.<br><span class="sm">${srcNote} · ${nOpen} open of ${els.length} elements.</span>${exNote}`)}
    <div class="form"><div class="f"><label for="f-pid">Project</label><select id="f-pid" name="pid">${projOpts.map(([k, t]) => `<option value="${k}" ${k === pid ? 'selected' : ''}>${e(t)}</option>`).join('')}</select></div><div class="f"><label for="f-ddate">DPR date</label><select id="f-ddate" name="ddate">${dates.map(x => `<option value="${x}" ${lockd(x) ? 'disabled' : ''} ${x === ddate ? 'selected' : ''}>${fd(x)}${apprOn(x) ? ' – approved' : x === TODAY ? ' (today)' : lockd(x) ? ' – locked (needs PM unlock)' : ' – late entry'}</option>`).join('')}</select></div><div class="f"><label for="f-weather">Weather</label><select id="f-weather" name="weather">${['Clear', 'Sunny', 'Cloudy', 'Rain (intermittent)', 'Heavy rain'].map(o => `<option ${o === (keep.weather || (ex && ex.weather)) ? 'selected' : ''}>${o}</option>`).join('')}</select></div></div>
    <div>${H(`1 · WORK DONE TODAY AND PLAN FOR TOMORROW — PROJECT WBS · ${nOpen} open element${nOpen === 1 ? '' : 's'}`)}<div class="tbl dprwbs dprc"><table><thead><tr><th>WBS</th><th>Element</th><th class="num">Scope</th><th class="num" data-ml="Done">Done to date</th><th class="num">Balance</th><th data-ml="Progress">% complete</th><th class="num" data-ml="Plan today">Plan today</th><th class="num">Actual today</th><th class="num" data-ml="Plan tomorrow">Plan for tomorrow</th></tr></thead><tbody>${rowsW}</tbody></table></div><button type="button" class="btn sm dprgall">Open all elements</button> ${nFin ? `<button type="button" class="btn sm dprfintog" aria-expanded="false">Show ${nFin} completed element${nFin === 1 ? '' : 's'}</button>` : ''}<div class="hint sm muted" style="margin-top:4px">A quantity above the balance is accepted with a reason — the extra quantity shows in Billing as “Over contract — raise VO”. Lump-sum (LS) elements take % progress. “Plan for tomorrow” becomes tomorrow's “Plan today”.</div>
      <div class="form" style="margin-top:8px"><div class="f w"><label for="f-tomorrow">Plan for tomorrow — notes (optional)</label><input id="f-tomorrow" name="tomorrow" value="${e(fv('tomNote', ''))}" placeholder="e.g. L5 slab shuttering, inspection by consultant at 11 am"></div><div class="f w">${chk('noTom', 'Site closed tomorrow (holiday / no work planned)', fv('noTom', 0))}</div></div></div>
    <div>${H('2 · LABOUR — PLANNED AND PRESENT (BOTH ENTERED BY THE SITE ENGINEER)')}<div class="tbl dprc"><table><thead><tr><th>Trade</th><th>Contractor</th><th class="num">Planned</th><th class="num">Present</th></tr></thead><tbody id="dprLab">${labRows.map(labRow).join('')}</tbody></table></div><button type="button" class="btn sm" id="dprLabAdd" style="margin-top:6px">+ Add trade</button></div>
    <div>${H('3 · MATERIAL RECEIVED TODAY — FROM GRNs (D-22)')}<div id="dprRcv"></div></div>
    <div>${H('4 · MATERIAL ISSUED TODAY — FROM ISSUE SLIPS (D-23) VS THEORETICAL CONSUMPTION')}<div id="dprIss"></div></div>
    <div>${H('5 · SITE PHOTOGRAPHS')}${phBox('dpr', `At least ${DPR_MIN_PHOTOS} dated photos (SOP D-08)`, 'JPEG/PNG · resized to 1024 px · a remark under each photo is optional')}</div>
    <div>${H('6 · SAFETY — FROM THE INCIDENT REPORTS AND THE DAILY SAFETY REPORT')}<div id="dprSaf"></div></div>
    <div>${H('7 · QUALITY — TESTS AND CHECKS OF THE DAY')}<div id="dprQa"></div></div>
    <div>${H('8 · HINDRANCES & ESCALATIONS — NAME THE PERSON IT IS ESCALATED TO')}<div class="tbl dprc"><table><thead><tr><th>Issue / hindrance</th><th>Escalated to</th><th>Type</th></tr></thead><tbody id="dprHind">${hRows.map(hRow).join('')}</tbody></table></div><button type="button" class="btn sm" id="dprHindAdd" style="margin-top:6px">+ Add line</button><div class="hint sm muted" style="margin-top:4px">Each line goes to the Hindrance Register (D-10) and to the chosen person's Alerts and notifications.</div></div>
    ${fields([{ k: 'short', l: 'Material short / needed in 3 days', v: fv('short', 'Nil') }, { k: 'equip', l: 'Equipment (available / breakdown)', v: fv('equip', eq.length ? `${eq.length - eqDown.length} of ${eq.length} working` + (eqDown.length ? '; ' + eqDown.map(x => x.name + ' – ' + x.status).join('; ') : '') : 'All available') }, { k: 'drawings', l: 'Drawings received / awaited', v: fv('drawings', 'Nil') }, { k: 'qnote', l: 'Other checks done today (optional)', v: fv('qnote', '') }])}`,
    f => {
      if (f.pid !== pid || f.ddate !== ddate) { dprForm(f.pid, { ddate: f.ddate, weather: f.weather }); return false; }
      if (exSt === 'Approved') { toast(`The DPR for ${fd(ddate)} is already approved and locked — ask ${DPR_APPROVER} if it needs a correction.`); return false; }
      const miss = [];
      const actOf = i => +f['act' + i] || 0; const tomOf = i => +f['tom' + i] || 0;
      const over = els.map((x, i) => ({ x, i, b: x.u === 'LS' ? 100 - doneX(x) : bal(x) })).filter(o => actOf(o.i) > Math.max(0, o.b) + 1e-6);
      const noWhy = over.find(o => !(f['ovw' + o.i] || '').trim()); if (noWhy) { toast(`${noWhy.x.c} ${noWhy.x.n}: today's quantity is above the scope balance — write the reason (e.g. scope increased) under the quantity`); return false; }
      if (!els.some((x, i) => actOf(i) > 0)) miss.push('work done today (at least one WBS quantity)');
      if (!f.noTom && !els.some((x, i) => tomOf(i) > 0)) miss.push('plan for tomorrow (quantity against at least one WBS element)');
      /* labour */
      const lab = []; for (let i = 0; f['labt' + i] != null || f['labp' + i] != null; i++) { const t = (f['labt' + i] || '').trim(), c = (f['labc' + i] || '').trim(); const pl = f['labp' + i], pr = f['lab' + i]; if (!t && !pl && !pr) continue; lab.push({ t: t || 'Trade', c: c || '—', plan: +pl || 0, pres: pr === '' || pr == null ? null : +pr || 0 }); }
      if (!lab.length || !lab.some(l => l.plan > 0)) miss.push('labour planned');
      if (lab.some(l => l.pres == null)) miss.push('labour present for every trade (type 0 if none came)');
      /* material */
      const grns = S.grns.filter(g => g.pid === pid && g.date === ddate); const slips = (S.mis || []).filter(s => s.pid === pid && s.date === ddate && s.status !== 'Returned');
      if (!grns.length && !f.noRcv) miss.push('material received (record the GRN, or tick “No material received today”)');
      if (!slips.length && !f.noIss) miss.push('material issued (make the issue slip, or tick “No material issued today”)');
      /* photos */
      const nPh = (PHS.dpr || []).length; if (nPh < DPR_MIN_PHOTOS) miss.push(`photos (${nPh} of at least ${DPR_MIN_PHOTOS})`);
      /* safety */
      const incs = incOn(pid, ddate); if (!incs.length && !f.noInc) miss.push('safety (tick “No incident / near miss today”, or report the incident)');
      if (miss.length) { toast('Still to fill: ' + miss.join('; ')); return false; }
      const hr = []; for (let i = 0; f['hd' + i] != null; i++) { const h = (f['hd' + i] || '').trim(); if (!h) continue; const [to, role] = (f['hto' + i] || '').split('|'); hr.push({ h, to: to || '', role: role || '', type: f['hty' + i] || 'Hindrance' }); }
      const hNo = hr.find(h => !h.to); if (hNo) { toast(`Choose who “${hNo.h.slice(0, 40)}” is escalated to`); return false; }
      /* theoretical consumption of today's work; issue slips fill the issued quantity, direct-to-pour material (RMC) is issued as consumed */
      const theo = els.flatMap((x, i) => mats[i].map(m => { const t = +(actOf(i) * (x.u === 'LS' ? 1 / 100 : 1) * m.n).toFixed(m.u === 'MT' ? 3 : 2); return { a: x.dpr || 'W' + x.c, item: m.item, u: m.u, theo: t, qty: m.direct ? t : 0, wbs: x.c, rate: m.rate, direct: m.direct ? 1 : 0 }; })).filter(r => r.theo > 0);
      const by = PEOPLE[S.role] || p.se; const at = TODAY + ' ' + nowHM();
      const tom = {}; els.forEach((x, i) => { if (tomOf(i) > 0) tom[x.c] = tomOf(i); });
      const tomTxt = f.noTom ? 'Site closed tomorrow' + (f.tomorrow ? ' – ' + f.tomorrow.trim() : '') : els.filter(x => tom[x.c]).map(x => `${x.c} ${x.n}: ${tom[x.c]} ${x.u === 'LS' ? '%' : x.u}`).join('; ') + (f.tomorrow.trim() ? ' · ' + f.tomorrow.trim() : '');
      const sr = safRepOn(pid, ddate);
      const safTxt = incs.length ? incs.map(i => `${i.id}: ${i.type}${i.lvl ? ' ' + i.lvl : ''} – ${String(i.d || '').slice(0, 150)}`).join('; ') : 'Nil';
      const tests = testsOn(pid, ddate); const qaTxt = tests.map(t => `${t.id} ${t.mat || t.type || ''} ${t.loc || ''}${t.res ? ' – ' + t.res : ''}`.replace(/\s+/g, ' ').trim()).concat(f.qnote.trim() ? [f.qnote.trim()] : []).join('; ') || 'Nil';
      const d = { id: ex ? ex.id : 'DPR-' + pid + '-' + f.ddate, v5: 1, pid, date: f.ddate, weather: f.weather, se: p.se && p.se !== '—' ? p.se : by,
        acts: els.map((x, i) => ({ a: x.dpr || 'W' + x.c, wbs: x.c, n: x.n, boq: x.boq || '', loc: grp(x.c).n || '', u: x.u === 'LS' ? '%' : x.u, plan: prev[x.c] || 0, act: actOf(i) })).filter(a => a.act > 0 || a.plan > 0),
        over: over.map(o => ({ c: o.x.c, n: o.x.n, boq: o.x.boq || '', u: o.x.u, bal: +Math.max(0, o.b).toFixed(3), act: actOf(o.i), extra: +(actOf(o.i) - Math.max(0, o.b)).toFixed(3), why: f['ovw' + o.i].trim() })),
        lab: lab.map(l => ({ ...l, pres: +l.pres || 0 })),
        mats: grns.map(g => ({ i: g.item, q: fq(g.qr, g.unit), u: g.unit, s: g.sup + (isNpo(g) ? ' (without PO)' : ''), po: g.po || '', grn: g.id, npo: isNpo(g) ? 1 : 0 })), noRcv: grns.length ? 0 : 1, noIss: slips.length ? 0 : 1,
        short: f.short || 'Nil', equip: f.equip, tests: qaTxt, testIds: tests.map(t => t.id), qnote: f.qnote.trim(), safety: safTxt, incIds: incs.map(i => i.id), noInc: incs.length ? 0 : 1, safRep: sr ? sr.id : '', drawings: f.drawings || 'Nil', crs: '',
        hind: hr.map(h => `${h.h} (escalated to ${h.to})`).join('; '), hindRows: hr, tom, tomorrow: tomTxt, tomNote: f.tomorrow.trim(), noTom: f.noTom ? 1 : 0,
        nophotos: '', imgs: phGet('dpr'), late: f.ddate < TODAY ? (ex && ex.late) || { at, by: p.se } : null, sub: ex ? ex.sub : (f.ddate < TODAY ? 'late entry' : nowHM()), status: 'Pending approval', subBy: by, subAt: at,
        hist: ((ex && ex.hist) || []).concat([{ at, by, ev: ex ? (exSt === 'Returned' ? 'Corrected and resubmitted' : 'Revised') : 'Submitted' }]) };
      d.photos = d.imgs.length; d.iss = misIntoIss(theo, pid, f.ddate);
      if (p.stage < 7) { log(`${p.short} moved from ${STAGES[p.stage].t} to Execution & Monitoring on its first DPR`, pid, 'Stage'); p.stage = 7; }
      S.approvals.filter(a => a.kind === 'dpr' && a.ref === d.id && a.status === 'Pending').forEach(a => { a.status = 'Superseded'; a.decAt = at; });
      const ap = dprApNew(d, by); d.ap = ap.id;
      S.dprs = S.dprs.filter(x => x.id !== d.id); S.dprs.push(d); p.act = Math.round(wbsPct(S, pid));
      /* hindrance register: the lines of this DPR replace the ones it raised before */
      S.hindrances = S.hindrances.filter(h => !(h.src === d.id && !h.to));
      hr.forEach((h, k) => S.hindrances.unshift({ id: 'H-' + pid + '-' + String(S.hindrances.length + 1 + k), pid, h: h.h, party: h.to + (h.role ? ' (' + h.role + ')' : ''), escTo: h.to, escRole: h.role, type: h.type, act: (d.acts.find(a => a.act > 0) || {}).wbs || '—', from: f.ddate, to: null, informed: h.to + ', ' + fds(TODAY), by, at, src: d.id }));
      if (over.length) log(`DPR ${fds(f.ddate)}: ${over.map(o => o.x.c + ' +' + fq(actOf(o.i) - Math.max(0, o.b), o.x.u) + ' ' + o.x.u).join(', ')} above scope — Billing to raise a quantity variation`, pid, 'DPR');
      log((ex ? 'Resubmitted DPR for ' + fds(f.ddate) : f.ddate < TODAY ? 'Late entry: DPR for ' + fds(f.ddate) + ' added' : 'Submitted DPR') + ' – ' + p.short + ' → ' + DPR_APPROVER + ' for approval (' + ap.id + ')', pid, 'DPR'); S.repTab = 'daily'; S.pf = pid; S.repDate = f.ddate;
      toast('DPR sent to ' + DPR_APPROVER + ' for approval · ' + d.photos + ' photos' + (over.length ? ' · ' + over.length + ' element(s) above scope sent to Billing' : '') + ' · WBS progress now ' + p.act + '%');
    }, ex ? 'Resubmit for approval' : 'Submit for approval');
  phInit('dpr', keep.keepPh ? PHS.dpr : ex ? (ex.imgs || []).map(x => ({ ...x, src: imgSrc(ex, x) })) : []);
  const fm = document.getElementById('mform'); if (!fm) return; fm.closest('.modal') && fm.closest('.modal').classList.add('dprm');
  if (exSt === 'Approved') { const sb = fm.querySelector('button[type=submit]'); if (sb) sb.disabled = true; }
  const reload = () => { const k = { ddate: fm.ddate.value, weather: fm.weather.value, force: keep.force && fm.ddate.value === keep.ddate ? 1 : 0, keepPh: fm.querySelector('#f-pid').value === pid && !ex ? 1 : 0 }; const np = fm.querySelector('#f-pid').value; closeOv(); dprForm(np, k); };
  fm.querySelector('#f-pid').addEventListener('change', reload); fm.querySelector('#f-ddate').addEventListener('change', reload);
  /* open / close an element's sub-elements */
  const gSet = (gc, op) => { gSt[gc] = op; fm.querySelectorAll(`.dprwbs tr[data-g="${CSS.escape(gc)}"]`).forEach(r => { if (r.classList.contains('dprgh')) { r.setAttribute('aria-expanded', op); r.title = `Tap to ${op ? 'hide' : 'show'} the sub-elements`; r.querySelectorAll('.dprarr').forEach(a => { a.textContent = op ? '▾' : '▸'; }); } else r.classList.toggle('gshut', !op); }); };
  const gAllBtn = fm.querySelector('.dprgall'); const gAllTxt = () => { if (gAllBtn) gAllBtn.textContent = fm.querySelector('.dprwbs tr.gshut') ? 'Open all elements' : 'Close all elements'; }; gAllTxt();
  fm.querySelector('.dprwbs').addEventListener('click', ev => { const h = ev.target.closest('tr.dprgh'); if (!h) return; gSet(h.dataset.g, h.getAttribute('aria-expanded') !== 'true'); gAllTxt(); });
  fm.querySelector('.dprwbs').addEventListener('keydown', ev => { const h = ev.target.closest && ev.target.closest('tr.dprgh'); if (!h || (ev.key !== 'Enter' && ev.key !== ' ')) return; ev.preventDefault(); h.click(); });
  if (gAllBtn) gAllBtn.addEventListener('click', () => { const op = !!fm.querySelector('.dprwbs tr.gshut'); fm.querySelectorAll('.dprwbs tr.dprgh').forEach(h => gSet(h.dataset.g, op)); gAllTxt(); });
  /* a quantity the browser refuses (e.g. below 0) inside a closed element: open it so the message can be shown */
  fm.addEventListener('invalid', ev => { const r = ev.target.closest && ev.target.closest('tr.gshut'); if (r) { gSet(r.dataset.g, true); gAllTxt(); } }, true);
  const ftg = fm.querySelector('.dprfintog'); if (ftg) ftg.addEventListener('click', () => { const on = fm.querySelector('.dprwbs').classList.toggle('showfin'); ftg.setAttribute('aria-expanded', on); ftg.textContent = on ? 'Hide completed elements' : `Show ${nFin} completed element${nFin === 1 ? '' : 's'}`; });
  let nLab = labRows.length; fm.querySelector('#dprLabAdd').addEventListener('click', () => { fm.querySelector('#dprLab').insertAdjacentHTML('beforeend', labRow({ plan: '', pres: '' }, nLab++)); if (typeof labelTables === 'function') labelTables(fm); });
  let nH = hRows.length; fm.querySelector('#dprHindAdd').addEventListener('click', () => { fm.querySelector('#dprHind').insertAdjacentHTML('beforeend', hRow({}, nH++)); if (typeof labelTables === 'function') labelTables(fm); });
  /* read-only sections drawn from the store, safety and quality records — redrawn when a sub-window adds one */
  const acts = () => els.map((x, i) => { const inp = fm.querySelector(`[name="act${i}"]`); return inp ? +inp.value || 0 : 0; });
  const rcvHtml = () => { const gs = S.grns.filter(g => g.pid === pid && g.date === ddate); const po = gs.filter(g => !isNpo(g)), npo = gs.filter(isNpo);
    const T = (L, cls) => `<div class="tbl dprc ${cls || ''}"><table><thead><tr><th>GRN</th><th>Material</th><th class="num">Accepted</th><th>Supplier / PO</th><th class="num">Photos</th></tr></thead><tbody>${L.map(g => `<tr><td class="m6"><a href="#" class="code" data-act="grnView" data-id="${e(g.id)}" style="color:var(--accent)">${e(g.id)}</a></td><td class="mtitle"><b>${e(g.item)}</b>${g.qrej ? `<div class="sm" style="color:var(--bad)">${fq(g.qrej, g.unit)} ${e(g.unit)} rejected</div>` : ''}</td><td class="num m6"><b>${fq(g.qr, g.unit)}</b> ${e(g.unit)}</td><td class="sm m12">${e(g.sup)}${g.po ? ' · ' + e(g.po) : ''}${isNpo(g) ? ' · ' + pill(g.reg === 'Regularised' ? 'Regularised' : 'Regularisation ' + (g.reg || 'pending').toLowerCase(), g.reg === 'Rejected' ? 'bad' : 'warn') : ''}</td><td class="num m6">${(g.imgs || []).length ? '📷 ' + g.imgs.length : '—'}</td></tr>`).join('')}</tbody></table></div>`;
    return (po.length ? `<div class="sm" style="margin:2px 0 4px"><b>Against purchase orders</b></div>` + T(po) : '') + (npo.length ? `<div class="sm" style="margin:8px 0 4px;color:var(--warn)"><b>Material received without PO</b> — PM – Commercial regularises within 3 working days</div>` + T(npo, 'dprnpo') : '') +
      (gs.length ? '' : `<div class="empty" style="padding:10px">No GRN recorded for ${p.short} on ${fd(ddate)}.</div>`) + `<div class="spread" style="margin-top:6px;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm pri" data-act="dprGrn">+ GRN (against PO or without PO)</button>${gs.length ? '' : chk('noRcv', 'No material received today', fv('noRcv', 0) && ex && !gs.length)}</div>`; };
  const issHtml = () => { const sl = (S.mis || []).filter(s => s.pid === pid && s.date === ddate && s.status !== 'Returned'); const a = acts();
    const th = {}; els.forEach((x, i) => mats[i].forEach(m => { const t = a[i] * (x.u === 'LS' ? 1 / 100 : 1) * m.n; if (t <= 0) return; const o = th[m.item] = th[m.item] || { u: m.u, t: 0, direct: m.direct }; o.t += t; }));
    const isd = {}; sl.filter(misLive).forEach(s => s.lines.forEach(l => { const o = isd[l.item] = isd[l.item] || { u: l.u, q: 0 }; o.q += +l.qty || 0; }));
    const items = [...new Set([...Object.keys(th), ...Object.keys(isd)])];
    const cmp = items.length ? `<div class="tbl dprc"><table><thead><tr><th>Material</th><th class="num">Theoretical</th><th class="num">Issued (slips)</th><th class="num">Variance</th></tr></thead><tbody>${items.map(it => { const t = th[it], s = isd[it]; const u = (t || s).u; const tq = t ? t.t : 0, iq = t && t.direct ? tq : s ? s.q : 0; const v = tq ? (iq - tq) / tq * 100 : null; const m = mmItem(pid, it);
      return `<tr><td class="mtitle">${e(it)}${t && t.direct ? ' <span class="pill">direct to pour</span>' : ''}</td><td class="num m4">${fqm(tq, u)} ${e(u)}</td><td class="num m4"><b>${fqm(iq, u)}</b> ${e(u)}</td><td class="num m4">${v == null ? '—' : `<span style="color:${m && v > m.allow ? 'var(--bad)' : 'inherit'}">${v >= 0 ? '+' : ''}${v.toFixed(1)}%</span>`}</td></tr>`; }).join('')}</tbody></table></div>` : '';
    const list = sl.length ? `<div class="stack" style="gap:4px;margin-top:6px">${sl.map(s => `<div class="sm"><a href="#" class="code" data-act="misView" data-id="${e(s.id)}" style="color:var(--accent)">${e(s.id)}</a> · ${code(s.wbs)} · ${s.lines.map(l => e(l.item) + ' ' + fq(l.qty, l.u) + ' ' + e(l.u)).join(', ')} → ${e(s.to)} ${misLive(s) ? '' : pill(s.status, 'warn')}</div>`).join('')}</div>` : `<div class="empty" style="padding:10px">No issue slip for ${p.short} on ${fd(ddate)}.</div>`;
    return cmp + list + `<div class="spread" style="margin-top:6px;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm pri" data-act="dprMis">+ Issue slip</button>${sl.length ? '' : chk('noIss', 'No material issued today', fv('noIss', 0) && ex && !sl.length)}</div>`; };
  const safHtml = () => { const L = incOn(pid, ddate); const sr = safRepOn(pid, ddate);
    const inc = L.length ? `<div class="tbl dprc"><table><thead><tr><th>Incident</th><th>Type / level</th><th>What happened</th><th>Status</th></tr></thead><tbody>${L.map(i => `<tr><td class="m6"><a href="#" class="code" data-act="incView" data-id="${e(i.id)}" style="color:var(--accent)">${e(i.id)}</a><div class="sm muted">${e(String(i.dt || '').slice(11, 16))}</div></td><td class="m6">${e(i.type)} ${i.lvl ? pill(i.lvl, LV_TONE[i.lvl]) : ''}</td><td class="sm m12">${e(String(i.d || '').slice(0, 150))}${i.loc ? ' · ' + e(i.loc) : ''}</td><td class="m12">${pill(i.closed ? 'Closed' : i.st || 'Reported', i.closed ? 'good' : 'warn')}</td></tr>`).join('')}</tbody></table></div>` : `<div class="sm" style="margin-bottom:6px">No incident or near miss reported for ${fd(ddate)}.</div>`;
    const rep = sr ? `<div class="sm">Daily safety report <b>${e(sr.id)}</b> by ${e(sr.by)} — toolbox talk: ${sr.tbt ? e(sr.tbtTopic || 'done') + ' (' + (sr.tbtN || 0) + ' attended)' : 'not held'} · PPE check ${e(sr.ppe || '—')} · permits ${sr.ptw || 0} · unsafe conditions ${sr.unsafe || 0}</div>` : `<div class="sm" style="color:var(--bad)"><b>Safety report not submitted</b> for ${fd(ddate)} — the daily safety report is filled in Safety management.</div>`;
    return inc + rep + `<div class="spread" style="margin-top:6px;gap:8px;flex-wrap:wrap"><span class="row" style="gap:6px"><button type="button" class="btn sm" data-act="dprInc">+ Report incident / near miss</button>${sr ? '' : '<button type="button" class="btn sm" data-act="dprSafRep">+ Daily safety report</button>'}</span>${L.length ? '' : chk('noInc', 'No incident / near miss today', ex && ex.noInc)}</div>`; };
  const qaHtml = () => { const L = testsOn(pid, ddate); const cl = (S.checklists || []).filter(c => c.pid === pid && c.date === ddate);
    return (L.length ? `<div class="tbl dprc"><table><thead><tr><th>Test</th><th>Material / location</th><th>Result</th><th>Report</th></tr></thead><tbody>${L.map(t => `<tr><td class="m6">${code(t.id)}<div class="sm muted">${e(t.type || 'Cube test')}</div></td><td class="sm m12">${e(t.mat || '')} · ${e(t.loc || '')}${t.sid ? ' · ' + e(t.sid) : ''}</td><td class="m6">${t.res ? pill(t.res, /fail/i.test(t.res) ? 'bad' : /pass/i.test(t.res) ? 'good' : '') : t.r28 != null ? pill(t.r28 >= t.req ? 'Pass' : 'Fail', t.r28 >= t.req ? 'good' : 'bad') : t.r7 != null ? pill('7-day ' + t.r7 + ' N/mm²', 'info') : pill('Awaiting result')}</td><td class="m6">${t.rep ? `<a href="#" data-act="testRep" data-id="${e(t.id)}">📎 ${e(t.rep.name)}</a>` : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table></div>` : `<div class="sm">No test recorded for ${fd(ddate)}.</div>`) +
      (cl.length ? `<div class="sm" style="margin-top:4px">Checklists: ${cl.map(c => code(c.id) + ' ' + e(c.type) + ' – ' + e(c.status)).join(' · ')}</div>` : '') + `<div style="margin-top:6px"><button type="button" class="btn sm" data-act="dprTest">+ Test / check with report</button></div>`; };
  const draw = (id, fn) => { const el = fm.querySelector('#' + id); if (!el) return; const was = el.querySelector('input[type=checkbox]'); const on = was && was.checked; el.innerHTML = fn(); const now = el.querySelector('input[type=checkbox]'); if (now && on) now.checked = true; if (typeof labelTables === 'function') labelTables(el); };
  const drawAll = () => { draw('dprRcv', rcvHtml); draw('dprIss', issHtml); draw('dprSaf', safHtml); draw('dprQa', qaHtml); };
  DPR5.redraw = drawAll; DPR5.pid = pid; DPR5.date = ddate; drawAll();
  /* quantity above scope: ask the reason under the quantity */
  const ovChk = inp => { const i = inp.name.slice(3); const b = +inp.dataset.bal; const v = +inp.value || 0; const box = inp.parentNode.querySelector('.dprover'); if (!box) return; const o = v - Math.max(0, b); box.hidden = !(o > 1e-6); if (o > 1e-6) box.querySelector('.ovq').textContent = fqm(o); };
  fm.querySelectorAll('[name^="act"]').forEach(ovChk);
  let tmr = null; fm.addEventListener('input', ev => { const t = ev.target; if (!t.name) return; if (/^act\d+$/.test(t.name)) { ovChk(t); clearTimeout(tmr); tmr = setTimeout(() => draw('dprIss', issHtml), 250); } });
};
const DPR5 = { redraw: null, pid: null, date: null };
/* sub-windows opened from the DPR come back to it with everything typed so far */
const dprBack = () => { if (DPR5.redraw) DPR5.redraw(); };
Object.assign(ACT15, {
  dprGrn: () => grnForm({ pid: DPR5.pid, date: DPR5.date, after: dprBack }),
  dprMis: () => misForm({ pid: DPR5.pid, date: DPR5.date, after: dprBack }),
  dprInc: () => (typeof sirForm === 'function' ? sirForm({ pid: DPR5.pid, date: DPR5.date, after: dprBack }) : incForm()),
  dprSafRep: () => (typeof safRepForm === 'function' ? safRepForm({ pid: DPR5.pid, date: DPR5.date, after: dprBack }) : toast('Fill the daily safety report in Safety management')),
  dprTest: () => (typeof testForm === 'function' ? testForm({ pid: DPR5.pid, date: DPR5.date, after: dprBack }) : toast('Record the test in Quality control')),
  testRep: d => { const t = (S.tests || []).find(x => x.id === d.id); if (t && t.rep) attOpen(t.rep); },
  hindDone: d => { const h = S.hindrances.find(x => x.id === d.id); if (!h || h.to) return; h.to = TODAY; h.clearedBy = PEOPLE[S.role] || S.role; log(`Hindrance ${h.id} cleared – ${h.h}`, h.pid, 'DPR'); toast(h.id + ' marked cleared'); rerender(); },
});

/* escalations: open hindrances named to a person show on the Alerts page and in that person's notifications */
ALERT_HOOKS.push(add => {
  (S.hindrances || []).filter(h => !h.to && h.escTo && entOk(P(h.pid))).forEach(h => add(diff(h.from, TODAY) > 3 ? 'high' : 'medium', h.pid, `${h.type || 'Hindrance'}: ${h.h} (raised ${fds(h.from)}${h.by ? ' by ' + h.by : ''})`, 'Escalated from the DPR — Hindrance Register D-10', h.escTo + (h.escRole ? ' (' + h.escRole + ')' : ''), 'D-10'));
  /* quantity executed above the contract: Billing raises the quantity variation */
  projs().filter(p => p.ent === 'EPC' && S.contracts && S.contracts[p.id] && typeof voRows === 'function').forEach(p => { try { voRows(p.id).filter(r => r.need && r.ex > r.it.qty).forEach(r => add('medium', p.id, `Item ${r.it.no} ${String(r.it.desc || '').slice(0, 60)}: executed ${fq(r.ex, r.it.unit)} vs contract ${fq(r.it.qty, r.it.unit)} ${r.it.unit} — raise the quantity variation`, 'DPR quantity above scope → Billing → Variations', 'Billing Engineer', 'D-37')); } catch (x) { /* contract without items */ } });
});
const myEscName = () => { const u = typeof curUser === 'function' ? curUser() : null; return (u && u.name) || PEOPLE[S.role]; };
NTF_HOOKS.push(out => {
  const me = myEscName(); const lim = addDays(TODAY, -30);
  (S.hindrances || []).filter(h => !h.to && h.escTo && nameEq(h.escTo, me) && (!h.escRole || h.escRole === S.role) && entOk(P(h.pid))).forEach(h => out.push({ key: 'H|' + h.id, at: h.at || h.from + ' 18:00', mine: 0,
    a: { id: h.id, pseudo: 1, kind: 'hind', pid: h.pid, status: 'Pending', t: `Escalated to you: ${h.h}`, from: h.by || 'Site Engineer', at: h.at || h.from + ' 18:00', ntfAct: `<button type="button" class="btn sm good" data-act="hindDone" data-id="${e(h.id)}">Mark cleared</button><a class="btn sm" href="#diary" data-act="close">Hindrance register</a>` } }));
  if (S.role === 'Billing Engineer' || S.role === 'MD') S.dprs.filter(d => (d.over || []).length && d.date >= lim && entOk(P(d.pid))).forEach(d => out.push({ key: 'OV|' + d.id, at: d.subAt || d.date + ' 18:00', mine: 0,
    a: { id: 'OV-' + d.id, pseudo: 1, kind: 'over', pid: d.pid, status: 'Pending', t: `DPR ${fds(d.date)}: quantity above scope — ${d.over.map(o => o.c + ' +' + o.extra + ' ' + (o.u === 'LS' ? '%' : o.u)).join(', ')}`, from: d.subBy || d.se, at: d.subAt || d.date + ' 18:00', ntfAct: `<button type="button" class="btn sm" data-act="ntfVo" data-pid="${e(d.pid)}">Open variations</button>` } }));
});
ACT15.ntfVo = d => { closeOv(); S.billTab = 'vos'; S.billP = d.pid; location.hash = '#billing'; rerender(); };

/* the DPR sheet and PDF: quantity above scope and plan for tomorrow per element */
dprSheet = (orig => d => { let s = orig(d); if (!d.v5) return s;
  const ov = (d.over || []).length ? sec('Quantity above scope (to Billing for variation)', table([{ t: 'WBS', f: o => code(o.c) }, { t: 'Element', k: 'n' }, { t: 'Balance before', num: 1, f: o => fq(o.bal, o.u) }, { t: 'Done today', num: 1, f: o => fq(o.act, o.u) }, { t: 'Above scope', num: 1, f: o => `<b style="color:var(--bad)">${fq(o.extra, o.u)}</b> ${e(o.u)}` }, { t: 'Reason', f: o => `<span class="sm">${e(o.why)}</span>` }], d.over)) : '';
  const hz = (d.hindRows || []).length ? sec('Hindrances & escalations', table([{ t: 'Issue', f: h => `<b>${e(h.h)}</b>` }, { t: 'Type', k: 'type' }, { t: 'Escalated to', f: h => `${e(h.to)}${h.role ? ' <span class="sm muted">(' + e(h.role) + ')</span>' : ''}` }], d.hindRows)) : null;
  const sr = d.safRep && (S.safDaily || []).find(r => r.id === d.safRep);
  const sf = `<div class="sm">${d.noInc ? '✓ No incident / near miss today (ticked by the Site Engineer)' : ''}${sr ? (d.noInc ? ' · ' : '') + 'Daily safety report ' + e(sr.id) : (d.noInc ? ' · ' : '') + '<b style="color:var(--bad)">Safety report not submitted</b>'}</div>`;
  if (hz) s = s.replace(/<section><h4>Hindrances & escalations<\/h4>[\s\S]*?<\/section>/, hz);
  return s.replace(/(Safety – incidents \/ near-misses[\s\S]*?<\/span>)/, '$1' + sf) + ov; })(dprSheet);

/* "the same photo repeats in every DPR": a DPR photo without an uploaded picture was drawn as the generated demo picture
   of the project's building, which looks the same every day. On the company server such a photo is now shown as
   "No picture" with its remark, so only real uploads look like photos. */
photoSVG = (orig => (pid, cap, k, date) => {
  if (typeof demoCopy === 'function' && demoCopy()) return orig(pid, cap, k, date);
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280"><rect width="400" height="280" fill="#EEF1F4"/><rect x="150" y="80" width="100" height="72" rx="8" fill="none" stroke="#9AA4AF" stroke-width="5"/><circle cx="200" cy="116" r="20" fill="none" stroke="#9AA4AF" stroke-width="5"/><text x="200" y="190" fill="#6B7280" font-family="Arial" font-size="16" text-anchor="middle">No picture uploaded</text><text x="200" y="214" fill="#6B7280" font-family="Arial" font-size="12" text-anchor="middle">${e(String(cap || '').slice(0, 50))}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
})(photoSVG);
