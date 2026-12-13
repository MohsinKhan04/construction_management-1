/* ================= Vardan Sales & CRM — Conversion dashboard (tab "Dashboard" in Sales & CRM) =================
   Who sees it: Sales Manager, Sales Executive and the administrator (MD, or anyone whose access includes Masters).
   A Sales Executive sees only the leads assigned to them (lead owner = their name in the sales team list) and no
   marketing spend; everyone else sees the whole team and can pick one person.
   Counting (owner's decision, Dec 2026): a lead is a new person who enquired (a repeat enquiry from a known mobile is
   not a new lead), counted in the month it came in, from any source. Each lead is followed to the furthest stage it
   reached. Cost per lead = approved spend on a source ÷ that source's new leads; lead → booking = of the new leads in the
   period, those that have booked so far (usability review, 13 Dec 2026: the same group of leads, never above 100 %); bookings
   made in the period are shown separately (they carry their own source and sales person, so bookings without a lead still count).
   Documents in process = every booking not yet at possession (only those booked in the picked months when months are picked).
   Period: the picker at the top (preset or From–To dates, default the last 6 months); leads, bookings and spend are counted by date inside it.
   There is no fixed cost-per-lead target. Filters work like Power BI: click a bar, column, point or row to filter the
   whole tab; click it again to remove it; Ctrl+click adds more in the same chart. Filters are kept only on this
   screen (not saved, not shared). Reads the CRM lists only — it never changes a record. */

const CD_ROLES = ['Sales Manager', 'Sales Executive', 'MD'];
const cdAdmin = () => { const u = curUser(); return S.role === 'MD' || !!(u && u.role === S.role && modsOf(u).includes('masters')); };
const cdCan = pid => { const p = pid && P(pid); return !!(p && p.ent === 'INH') && (CD_ROLES.includes(S.role) || cdAdmin()); };
const cdOwn = () => S.role === 'Sales Executive';
const CD = { month: new Set(), source: new Set(), stage: null, reason: new Set(), doc: new Set(), multi: false, tbl: new Set(), pid: null };
const CD_ST = ['Leads received', 'Contacted', 'Qualified', 'Site visit scheduled', 'Site visit done', 'Negotiation', 'Booked'];
const CD_LS = ['New', 'Contacted', 'Qualified', 'Visit Scheduled', 'Visited', 'Negotiation', 'Won'];
const CD_SOP = { 2: [0, 'rLeadQual', 'Lead → qualified'], 4: [2, 'rQualVisit', 'Qualified → visit done'], 5: [4, 'rVisitNeg', 'Visit → negotiation'], 6: [5, 'rNegBkg', 'Negotiation → booking'] };
const CD_DIM = { month: 'Month', source: 'Source', stage: 'Reached', reason: 'Lost reason', doc: 'Booking stage' };

const cdL = n => '₹' + (n / 1e5).toFixed(2) + ' L';
const cdCr = n => '₹' + (n / 1e7).toFixed(2) + ' Cr';
const cdP = (a, b, d = 1) => b ? (a / b * 100).toFixed(d) + '%' : '—';
const cdN = n => Number(n).toLocaleString('en-IN');
const cdSum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const cdMon = k => MON[+k.slice(5, 7) - 1];
/* the period shown (owner, 13 Dec 2026): a preset or From–To dates, kept on this screen only (S.cdRangeSel, S.cdFrom, S.cdTo);
   default the last 6 months up to today. Financial year = April to March. At most 36 months. */
const CD_RANGES = [['6m', 'Last 6 months'], ['tm', 'This month'], ['lm', 'Last month'], ['3m', 'Last 3 months'], ['12m', 'Last 12 months'], ['fy', 'This financial year'], ['lfy', 'Last financial year'], ['custom', 'Custom dates']];
const cdYM = (y, m) => { while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + '-' + String(m).padStart(2, '0'); };
const cdEnd = ym => ym + '-' + String(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate()).padStart(2, '0');
const cdOkD = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
function cdRange() {
  const k = CD_RANGES.some(r => r[0] === S.cdRangeSel) ? S.cdRangeSel : '6m', y = +TODAY.slice(0, 4), m = +TODAY.slice(5, 7), fy = m >= 4 ? y : y - 1;
  const back = n => [cdYM(y, m - n + 1) + '-01', TODAY];
  let [a, b] = k === 'tm' ? back(1) : k === 'lm' ? [cdYM(y, m - 1) + '-01', cdEnd(cdYM(y, m - 1))] : k === '3m' ? back(3) : k === '12m' ? back(12) : k === 'fy' ? [fy + '-04-01', TODAY] : k === 'lfy' ? [(fy - 1) + '-04-01', fy + '-03-31'] : k === 'custom' ? [cdOkD(S.cdFrom) ? S.cdFrom : back(6)[0], cdOkD(S.cdTo) ? S.cdTo : TODAY] : back(6);
  if (b > TODAY) b = TODAY; if (a > b) [a, b] = [b, a];
  const lo = cdYM(+b.slice(0, 4), +b.slice(5, 7) - 35) + '-01'; if (a < lo) a = lo;
  return { k, a, b };
}
const cdIn = d => { const R = cdRange(); return !!d && d >= R.a && d <= R.b; };
function cdMonths() { const R = cdRange(), out = []; let y = +R.a.slice(0, 4), m = +R.a.slice(5, 7); const last = R.b.slice(0, 7); for (let i = 0; i < 36; i++) { const ym = cdYM(y, m + i); out.push(ym); if (ym >= last) break; } return out; }
const cdSel = () => CD.month.size ? cdMonths().filter(m => CD.month.has(m)) : cdMonths();
/* whole months (the last one may run to today) read as "Jul 2026 – Dec 2026"; other ranges show the dates */
const cdWhole = () => { const R = cdRange(); return R.a.slice(8) === '01' && (R.b === TODAY || R.b === cdEnd(R.b.slice(0, 7))); };
const cdMY = ym => cdMon(ym) + ' ' + ym.slice(0, 4);
const cdPer = () => { const s = cdSel(), R = cdRange(); if (CD.month.size) return s.map(cdMon).join(', ') + ' ' + s[s.length - 1].slice(0, 4);
  if (!cdWhole()) return R.a === R.b ? fd(R.a) : `${fd(R.a)} – ${fd(R.b)}`; const a = R.a.slice(0, 7), b = R.b.slice(0, 7); return a === b ? cdMY(a) : `${cdMY(a)} – ${cdMY(b)}`; };
/* month labels on the charts: every month up to 12, then every 2nd or 3rd; the year is added when the range crosses a year */
const cdMLab = (ms, i) => { const k = Math.ceil(ms.length / 12); if (i % k && i !== ms.length - 1) return ''; const yrs = ms[0].slice(0, 4) !== ms[ms.length - 1].slice(0, 4); return cdMon(ms[i]) + (yrs && ms.length > 6 ? ' ' + ms[i].slice(2, 4) : ''); };
/* the period picker: changing a date switches to "Custom dates" (capture phase runs before the page redraws) */
document.addEventListener('change', ev => { const t = ev.target; if (!t || !t.id) return; if (t.id === 'cdFrom' || t.id === 'cdTo') { const R = cdRange(); if (R.k !== 'custom' || !cdOkD(S.cdFrom)) S.cdFrom = R.a; if (R.k !== 'custom' || !cdOkD(S.cdTo)) S.cdTo = R.b; S.cdRangeSel = 'custom'; CD.month.clear(); }
  else if (t.id === 'cdRange') { if (t.value === 'custom') { const R = cdRange(); S.cdFrom = R.a; S.cdTo = R.b; } CD.month.clear(); } }, true);

/* ---------- the records, read once per screen ---------- */
function cdDoc(b) {
  const pst = bkPst(b); if (pst >= 5) return null;
  const pend = docPend(b, pst + 1), ds = diff(b.date, TODAY);
  return { st: pst, pend: pend.length, docs: pend.map(x => x[1]), ds, over: !!docLate(b), late: docLate(b) };
}
function cdRows(pid) {
  const bkOf = {}; S.bookings.filter(b => b.pid === pid && !b.cancel && b.lead).forEach(b => { bkOf[b.lead] = b; });
  const lostCat = Object.fromEntries(CM('lost').map(x => [x[0], x[1]]));
  const me = meName();
  return S.leads.filter(l => l.pid === pid && cdIn(l.date) && (!cdOwn() || l.owner === me)).map(l => {
    const b = bkOf[l.id] || null, st = lStage(l);
    let r = 0; for (let i = CD_LS.length - 1; i > 0; i--) if (lReached(l, CD_LS[i])) { r = i; break; }
    if (b) r = 6;
    const status = b || st === 'Won' ? 'Booked' : st === 'Lost' ? 'Lost' : st === 'Nurture' ? 'Nurture' : 'Open';
    const reason = status === 'Lost' ? (lostCat[l.lostReason] || l.lostReason || 'Not recorded') : status === 'Nurture' ? 'On hold (Nurture)' : '';
    return { l, m: l.date.slice(0, 7), src: srcGroup(l.src), owner: l.owner || '—', r, status, reason, b, d: b ? cdDoc(b) : null };
  });
}
function cdPass(x, ex) {
  if (ex !== 'month' && CD.month.size && !CD.month.has(x.m)) return false;
  if (ex !== 'source' && CD.source.size && !CD.source.has(x.src)) return false;
  if (ex !== 'stage' && CD.stage != null && x.r < CD.stage) return false;
  if (ex !== 'reason' && CD.reason.size && !CD.reason.has(x.reason)) return false;
  if (!cdOwn() && S.cdWhoSel && x.owner !== S.cdWhoSel) return false;
  return true;
}
/* bookings (not cancelled) with their source and sales person — from the lead when the booking came from one */
function cdBks(pid) {
  const lo = {}; S.leads.forEach(l => { if (l.pid === pid) lo[l.id] = l; }); const me = meName();
  return S.bookings.filter(b => b.pid === pid && !b.cancel && b.date && b.date <= TODAY).map(b => { const l = b.lead && lo[b.lead]; return { b, m: b.date.slice(0, 7), src: srcGroup((l && l.src) || b.src || ''), owner: (l && l.owner) || b.crm || '—', d: cdDoc(b) }; }).filter(x => !cdOwn() || x.owner === me);
}
/* allTime: documents in process look at every open booking unless months are picked; everything else counts bookings made in the period */
function cdBPass(x, ex, allTime) {
  if (ex !== 'month' && CD.month.size) { if (!CD.month.has(x.m) || !cdIn(x.b.date)) return false; } else if (!allTime && !cdIn(x.b.date)) return false;
  if (ex !== 'source' && CD.source.size && !CD.source.has(x.src)) return false;
  if (ex !== 'reason' && CD.reason.size) return false;
  if (ex !== 'doc' && CD.doc.size && !(x.d && CD.doc.has(String(x.d.st)))) return false;
  if (!cdOwn() && S.cdWhoSel && x.owner !== S.cdWhoSel) return false;
  return true;
}
const cdDim = (dim, v) => dim === 'stage' ? (CD.stage != null && +v !== CD.stage) : (CD[dim].size > 0 && !CD[dim].has(String(v)));
/* spend categories → the source group they buy leads for ('' = supporting spend, not tied to one source) */
function cdCats() { return CM('spendCat').map(c => { const s = catSrc(c); return { c: c[0], k: c[1], g: s.length ? srcGroup(s[0]) : '' }; }); }
function cdSpend(pid, months) {
  const inM = d => months.includes(String(d).slice(0, 7)) && cdIn(String(d).slice(0, 10));
  return cdCats().map(x => ({ ...x,
    b: cdSum(CL('crmBudget').filter(b => b.pid === pid && b.cat === x.c && months.includes(b.month)), b => +b.amt || 0),
    a: cdSum(CL('crmSpend').filter(s => s.pid === pid && s.cat === x.c && spendOk(s) && inM(s.date)), s => +s.amt || 0),
    pend: cdSum(CL('crmSpend').filter(s => s.pid === pid && s.cat === x.c && s.st === 'Pending approval' && inM(s.date)), s => +s.amt || 0) }));
}

/* ---------- small builders ---------- */
const cdTip = (t, click = true) => `data-cdt="${e(t)}${click ? '|~Click to filter · Ctrl+click to add' : ''}"`;
const cdMark = (dim, v, t) => `data-act="cdPick" data-f="${dim}" data-v="${e(String(v))}" role="button" tabindex="0" ${cdTip(t)}`;
const cdW = (v, max, lw = 72) => `width:calc((100% - ${lw}px) * ${max ? (v / max).toFixed(4) : 0})`;
const cdIc = (tone, ch) => `<span class="cdic ${tone}" aria-hidden="true">${ch}</span>`;
function cdStat(diffPts) { return diffPts >= 0 ? `<span class="cdst">${cdIc('good', '✓')}On or above SOP</span>` : diffPts > -5 ? `<span class="cdst">${cdIc('warn', '!')}Slightly below SOP</span>` : `<span class="cdst">${cdIc('bad', '!')}Well below SOP</span>`; }
function cdTbl(cols, rows, tot, attr) {
  if (!rows.length) return `<div class="empty">Nothing for this selection.</div>`;
  return `<div class="tbl"><table><thead><tr>${cols.map(c => `<th class="${c.n ? 'num' : ''}">${c.t}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr ${attr ? attr(i) : ''}>${r.map((v, j) => `<td class="${cols[j].n ? 'num' : ''}">${v}</td>`).join('')}</tr>`).join('')}${tot ? `<tr class="cdtot">${tot.map((v, j) => `<td class="${cols[j].n ? 'num' : ''}">${v}</td>`).join('')}</tr>` : ''}</tbody></table></div>`;
}
const cdRowAttr = (dim, v, t) => `class="click${cdDim(dim, v) ? ' dim' : ''}" ${cdMark(dim, v, t)}`;
function cdCard(id, title, sub, chart, tableHtml) {
  const on = CD.tbl.has(id);
  return card(title, `<p class="sm muted" style="margin:0 0 10px">${sub}</p>${on && tableHtml ? tableHtml : chart}`, tableHtml ? `<button type="button" class="btn sm" data-act="cdTbl" data-v="${id}">${on ? 'Chart view' : 'Table view'}</button>` : '');
}

/* ---------- the tab ---------- */
function cdTab(pid) {
  if (CD.pid !== pid) { CD.month.clear(); CD.source.clear(); CD.reason.clear(); CD.doc.clear(); CD.stage = null; CD.pid = pid; }
  const ms = cdMonths(); [...CD.month].forEach(m => { if (!ms.includes(m)) CD.month.delete(m); });
  const own = cdOwn(), me = meName(), sel = cdSel(), st = CSET(), RG = cdRange();
  const ROWS = cdRows(pid), BROWS = cdBks(pid);
  const team = [...new Set(col0('team').concat(S.leads.filter(l => l.pid === pid && l.owner).map(l => l.owner), BROWS.map(x => x.owner).filter(n => n !== '—')))];
  if (own && !col0('team').includes(me)) return rule(`<b>Your name is not in the sales team list.</b> The dashboard shows the leads assigned to you, and leads are assigned by the names in Sales & CRM → Masters → Sales team. Ask the Sales Manager or the administrator to add <b>${e(me)}</b> there (spelled exactly as your user name).`);
  const A = ROWS.filter(x => cdPass(x));
  const BK = BROWS.filter(x => cdBPass(x)), N = A.length, B = BK.length, BV = cdSum(BK, x => +x.b.value || 0);
  const bks = BROWS.filter(x => x.d && cdBPass(x, null, true)), docPend = bks.filter(x => x.d.pend).length, docOver = bks.filter(x => x.d.over).length;
  const SP = own ? [] : cdSpend(pid, sel).filter(x => !CD.source.size || CD.source.has(x.g));
  const spent = cdSum(SP, x => x.a), budget = cdSum(SP, x => x.b), pend = CD.source.size ? 0 : cdSum(SP, x => x.pend);
  const leadGen = cdSum(SP.filter(x => x.g), x => x.a);
  const cplLeads = S.leads.filter(l => l.pid === pid && cdIn(l.date) && sel.includes(l.date.slice(0, 7)) && (!CD.source.size || CD.source.has(srcGroup(l.src)))).length;
  const reach = CD_ST.map((_, i) => A.filter(x => x.r >= i).length);
  /* usability review 13 Dec 2026: conversion is measured on the same group of leads — of the new leads in the period, how many have booked so far (never above 100 %); bookings made in the period are a separate figure */
  const LB = reach[CD_ST.length - 1], pn = (P(pid) || {}).short || (P(pid) || {}).name || '';
  const steps = Object.entries(CD_SOP).map(([i, [j, key, lbl]]) => ({ lbl, sop: +st[key], r: reach[j] ? reach[i] / reach[j] * 100 : null })).filter(s => s.r != null);
  const weakest = steps.slice().sort((a, b) => (a.r - a.sop) - (b.r - b.sop))[0];
  const aim = steps.length === 4 ? ['rLeadQual', 'rQualVisit', 'rVisitNeg', 'rNegBkg'].reduce((p, k) => p * (+st[k] || 0) / 100, 1) * 100 : null;
  const aimTxt = aim != null ? aim.toFixed(1) + '%' : '—';
  const groups = [...new Set(col0('groups').concat(ROWS.map(x => x.src), BROWS.map(x => x.src)))];

  /* filter bar */
  const chips = [];
  ['month', 'source', 'reason', 'doc'].forEach(d => { if (CD[d].size) chips.push([d, [...CD[d]].map(v => d === 'month' ? cdMon(v) : d === 'doc' ? PST[+v] : v).join(', ')]); });
  if (CD.stage != null) chips.push(['stage', CD_ST[CD.stage] + ' or further']);
  const who = own ? `<span class="sm muted">Your leads only (${e(me)})</span>` : `<label class="sm muted" for="cdWho">Sales person</label><select id="cdWho" data-bind="cdWhoSel"><option value="">Everyone</option>${team.map(n => `<option ${n === S.cdWhoSel ? 'selected' : ''}>${e(n)}</option>`).join('')}</select>`;
  const fbar = `<div class="cdfbar">${chips.length ? `<span class="sm muted">Filtered by</span>${chips.map(([d, t]) => `<span class="cdchip">${CD_DIM[d]}: <b>${e(t)}</b><button type="button" data-act="cdClear" data-v="${d}" aria-label="Remove ${CD_DIM[d]} filter">✕</button></span>`).join('')}<button type="button" class="btn sm" data-act="cdClear" data-v="all">Clear all</button>` : `<span class="sm muted">Click any bar, column, point or row to filter the whole dashboard. Click it again to remove it; Ctrl+click picks more than one.</span>`}<span style="flex:1"></span>${who}<span class="cdper" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap"><label class="sm muted" for="cdRange">Period</label><select id="cdRange" data-bind="cdRangeSel">${CD_RANGES.map(([k, t]) => `<option value="${k}" ${k === RG.k ? 'selected' : ''}>${t}</option>`).join('')}</select><input type="date" id="cdFrom" data-bind="cdFrom" value="${RG.a}" max="${TODAY}" aria-label="From date"><span class="sm muted">to</span><input type="date" id="cdTo" data-bind="cdTo" value="${RG.b}" max="${TODAY}" aria-label="To date"></span></div>`;

  /* story */
  const bySrc = groups.map(g => { const ls = A.filter(x => x.src === g); return { g, n: ls.length, q: ls.filter(x => x.r >= 2).length, b: BK.filter(x => x.src === g).length }; });
  const best = bySrc.filter(s => s.n >= 2).sort((a, b) => b.q / b.n - a.q / a.n || b.n - a.n)[0];
  const SPg = own ? [] : cdSpend(pid, sel);
  const waste = own ? [] : bySrc.filter(s => s.n >= 5 && !s.b && cdSum(SPg.filter(x => x.g === s.g), x => x.a) > 0);
  const over = SP.filter(x => x.b && x.a > x.b);
  let story = `<p><b>${e(cdPer())}${chips.filter(c => c[0] !== 'month').length ? ' · ' + chips.filter(c => c[0] !== 'month').map(c => e(c[1])).join(' · ') : ''}${!own && S.cdWhoSel ? ' · ' + e(S.cdWhoSel) : ''}${pn ? ' · ' + e(pn) : ''}.</b> ${cdN(N)} new lead${N === 1 ? '' : 's'} came in; ${LB} of them ${LB === 1 ? 'has' : 'have'} booked so far (<b>${cdP(LB, N)}</b> lead → booking${N && aim != null ? `, ${LB / N * 100 >= aim ? 'at or above' : 'below'} the ${aimTxt} the SOP funnel ratios give` : ''}). Bookings made in the period, from leads of any month: <b>${B}</b>${BV ? `, worth <b>${cdCr(BV)}</b>` : ''}.</p>`;
  if (N && weakest) story += `<p>${weakest.r < weakest.sop ? `The biggest leak is <b>${e(weakest.lbl.toLowerCase())}</b>: ${weakest.r.toFixed(1)}% against the SOP's ${weakest.sop}%.` : 'Every funnel step is at or above the SOP ratio.'}${best && !CD.source.size ? ` <b>${e(best.g)}</b> has the best qualify rate (${best.q} of ${best.n} leads, ${cdP(best.q, best.n, 0)}).` : ''}${waste.length && !CD.source.size ? ` ${e(cdAnd(waste.map(w => w.g)))} brought ${cdSum(waste, w => w.n)} leads and no booking.` : ''}</p>`;
  story += `<p>${own ? '' : budget ? `Marketing used <b>${cdP(spent, budget, 0)} of the budget</b>${over.length ? `; ${e(cdAnd(over.map(o => o.c)))} went over` : ''}. ` : spent ? `Marketing spend ${cdL(spent)} (no budget set for these months). ` : ''}${bks.length ? `<b>${docPend} of ${bks.length} booking${bks.length === 1 ? '' : 's'} in process waiting for documents</b>${docOver ? `, ${docOver} past the stage's time limit` : ''}.` : 'No booking in process.'}</p>`;

  /* KPIs */
  const nm = sel.length, nd = diff(RG.a, RG.b) + 1; let leadSub = !CD.month.size && !cdWhole() && nd < 60 ? `${nd} day${nd > 1 ? 's' : ''}` : nm > 1 ? `${nm} months · ${Math.round(N / nm)} a month on average` : `${cdPer()}`;
  if (CD.month.size === 1) { const i = ms.indexOf(sel[0]); if (i > 0) { const prev = ROWS.filter(x => x.m === ms[i - 1] && cdPass(x, 'month')).length; if (prev) leadSub = `${N >= prev ? 'up' : 'down'} ${Math.abs(Math.round((N - prev) / prev * 100))}% on ${cdMon(ms[i - 1])} (${prev})`; } }
  const conv = N ? LB / N * 100 : 0;
  const tiles = [kpi('Lead → booking', N ? conv.toFixed(1) + '%' : '—', N ? `${LB} of ${cdN(N)} new leads booked${aim != null ? ` · SOP ratios give ${aimTxt}` : ''}` : 'No leads in this selection', N && aim != null ? (conv >= aim ? 'good' : 'bad') : ''),
    kpi('New leads', cdN(N), leadSub),
    kpi('Bookings made', B, B ? `${cdCr(BV)} · average ${cdL(BV / B)} · leads of any month` : 'In this period')];
  if (own) tiles.push(kpi('Still open', A.filter(x => x.status === 'Open').length, 'leads to follow up'), kpi('Site visits done', reach[4], cdP(reach[4], N, 0) + ' of your leads'));
  else tiles.push(kpi('Cost per lead', cplLeads && leadGen ? inr(Math.round(leadGen / cplLeads)) : '—', `${cdL(leadGen)} spend ÷ ${cdN(cplLeads)} new leads`), kpi('Marketing spend', cdL(spent), budget ? `${cdP(spent, budget, 0)} of ${cdL(budget)} budget${pend ? ' · ' + inr(pend) + ' awaiting approval' : ''}` : 'No budget set', budget && spent > budget ? 'bad' : ''));
  tiles.push(kpi('Documents in process', `${docPend}<span class="sm muted" style="font-weight:400"> of ${bks.length}</span>`, docOver ? `${docOver} past their stage's time limit` : 'None past its time limit', docOver ? 'bad' : ''));

  /* 1a new leads by month (columns) */
  const Mset = ROWS.filter(x => cdPass(x, 'month'));
  const MB = BROWS.filter(x => cdBPass(x, 'month')); const mr = ms.map(m => ({ m, n: Mset.filter(x => x.m === m).length, c: Mset.filter(x => x.m === m && x.r >= CD_ST.length - 1).length, b: MB.filter(x => x.m === m).length }));
  const months = (() => {
    const W = 560, H = 260, L = 40, R = 12, T = 22, Bm = 24, top = cdNice(Math.max(...mr.map(r => r.n)) * 1.1);
    const step = (W - L - R) / mr.length, cw = Math.min(44, step * .55), y = v => T + (H - T - Bm) * (1 - v / top.max);
    let g = ''; for (let v = 0; v <= top.max + 1e-9; v += top.step) g += `<line class="vgrid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="vtick" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`;
    mr.forEach((r, i) => {
      const cx = L + step * i + step / 2, tp = y(r.n), h = y(0) - tp, rr = Math.min(4, h / 2);
      g += `<g class="${cdDim('month', r.m) ? 'dim' : ''}">${r.n ? `<path class="cdcol" d="M${cx - cw / 2} ${y(0)} V${tp + rr} Q${cx - cw / 2} ${tp} ${cx - cw / 2 + rr} ${tp} H${cx + cw / 2 - rr} Q${cx + cw / 2} ${tp} ${cx + cw / 2} ${tp + rr} V${y(0)} Z"/>` : ''}<text class="vlab" x="${cx}" y="${tp - 6}" text-anchor="middle">${r.n}</text></g><text class="vtick" x="${cx}" y="${H - 6}" text-anchor="middle">${cdMLab(ms, i)}</text>`;
      g += `<rect class="cdhit" x="${L + step * i}" y="${T - 18}" width="${step}" height="${H - T - Bm + 18}" ${cdMark('month', r.m, `${cdMon(r.m)} ${r.m.slice(0, 4)}|${r.n} new leads · ${r.c} of them booked (${cdP(r.c, r.n)})|${r.b} booking${r.b === 1 ? '' : 's'} made in the month`)}/>`;
    });
    return cdCard('mon', 'New leads, month by month', 'Every new person who enquired, by the month they came in. Click a month to see only that month.', `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="New leads by month">${g}</svg>`,
      cdTbl([{ t: 'Month' }, { t: 'New leads', n: 1 }, { t: 'Of them booked', n: 1 }, { t: 'Lead → booking', n: 1 }, { t: 'Bookings made', n: 1 }], mr.map(r => [cdMon(r.m) + ' ' + r.m.slice(0, 4), r.n, r.c, cdP(r.c, r.n), r.b]), null, i => cdRowAttr('month', mr[i].m, cdMon(mr[i].m))));
  })();

  /* 1b lead → booking by month (one line, one axis) */
  const trend = (() => {
    const W = 560, H = 260, L = 40, R = 14, T = 14, Bm = 24, cv = mr.map(r => r.n ? r.c / r.n * 100 : null);
    const top = cdNice(Math.max(aim || 0, 1, ...cv.filter(v => v != null)) * 1.15), step = (W - L - R) / Math.max(1, mr.length - 1);
    const x = i => mr.length === 1 ? (L + W - R) / 2 : L + i * step, y = v => T + (H - T - Bm) * (1 - v / top.max);
    let g = ''; mr.forEach((r, i) => { if (CD.month.has(r.m)) g += `<rect class="cdsel" x="${x(i) - step / 2}" y="${T}" width="${step}" height="${H - T - Bm}"/>`; });
    for (let v = 0; v <= top.max + 1e-9; v += top.step) g += `<line class="vgrid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="vtick" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${+v.toFixed(1)}%</text>`;
    if (aim != null) g += `<line class="cdref" x1="${L}" x2="${W - R}" y1="${y(aim)}" y2="${y(aim)}"/><text class="vtick" x="${L + 6}" y="${y(aim) - 6}">SOP aim ${aimTxt}</text>`;
    g += mr.map((r, i) => `<text class="vtick" x="${x(i)}" y="${H - 6}" text-anchor="middle">${cdMLab(ms, i)}</text>`).join('');
    const pts = cv.map((v, i) => v == null ? null : [x(i), y(v)]);
    g += `<path class="vline" style="stroke:var(--series-1)" d="${pts.map((p, i) => p ? ((i && pts[i - 1] ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)) : '').join(' ')}"/>`;
    pts.forEach((p, i) => { if (p) g += `<circle class="vdot${cdDim('month', mr[i].m) ? ' dim' : ''}" style="fill:var(--series-1)" cx="${p[0]}" cy="${p[1]}" r="5"/>`; });
    g += mr.map((r, i) => `<rect class="cdhit" x="${x(i) - step / 2}" y="${T}" width="${step}" height="${H - T - Bm}" ${cdMark('month', r.m, `${cdMon(r.m)} ${r.m.slice(0, 4)}|Lead → booking ${cv[i] == null ? '—' : cv[i].toFixed(1) + '%'}|${r.c} of ${r.n} new leads booked`)}/>`).join('');
    return cdCard('trend', 'Lead → booking, month by month', `Of each month's new leads, the share that has booked so far. The flat line is what the SOP funnel ratios give (${['rLeadQual', 'rQualVisit', 'rVisitNeg', 'rNegBkg'].map(k => st[k] + '%').join(' × ')}).`, `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Lead to booking by month">${g}</svg>`,
      cdTbl([{ t: 'Month' }, { t: 'New leads', n: 1 }, { t: 'Of them booked', n: 1 }, { t: 'Lead → booking', n: 1 }], mr.map((r, i) => [cdMon(r.m) + ' ' + r.m.slice(0, 4), r.n, r.c, cv[i] == null ? '—' : cv[i].toFixed(1) + '%']), null, i => cdRowAttr('month', mr[i].m, cdMon(mr[i].m))));
  })();

  /* 1c funnel */
  const funnel = (() => {
    const S_ = ROWS.filter(x => cdPass(x, 'stage')), rc = CD_ST.map((_, i) => S_.filter(x => x.r >= i).length), max = rc[0] || 1, open = S_.filter(x => x.status === 'Open').length;
    const rows = CD_ST.map((n, i) => {
      const s = CD_SOP[i]; let right = '<span></span>', t = `${n}|${cdN(rc[i])} leads · ${cdP(rc[i], rc[0])} of all leads`;
      if (s) { if (rc[s[0]]) { const r = rc[i] / rc[s[0]] * 100, sop = +st[s[1]]; right = `<div><div class="sm" style="white-space:nowrap">${s[2]}: <b>${r.toFixed(1)}%</b> <span class="muted">· SOP ${sop}%</span></div>${cdStat(r - sop)}</div>`; t += `|${s[2]}: ${r.toFixed(1)}% against SOP ${sop}%`; } else right = '<span class="sm muted">—</span>'; }
      return `<div class="cdbr f3${cdDim('stage', i) ? ' dim' : ''}" ${cdMark('stage', i, t + (i ? '|Filters to leads that reached this stage' : ''))}><div class="cdbl">${n}</div><div class="cdbt"><div class="cdbf" style="${cdW(rc[i], max)}"></div><span class="cdbv">${cdN(rc[i])} · ${cdP(rc[i], rc[0], 0)}</span></div>${right}</div>`;
    }).join('');
    return cdCard('fun', 'Lead funnel', `New leads followed to the furthest stage each one reached; Booked = the lead became a booking. ${open} still open, so recent months can still improve. SOP ratios from Masters.`, `<div class="cdrows">${rows}</div>`,
      cdTbl([{ t: 'Stage' }, { t: 'Leads', n: 1 }, { t: '% of leads', n: 1 }, { t: 'Step conversion', n: 1 }, { t: 'SOP', n: 1 }], CD_ST.map((n, i) => { const s = CD_SOP[i]; return [n, cdN(rc[i]), cdP(rc[i], rc[0]), s ? cdP(rc[i], rc[s[0]]) : '—', s ? st[s[1]] + '%' : '—']; }), null, i => cdRowAttr('stage', i, CD_ST[i])));
  })();

  /* 1d lost reasons */
  const lost = (() => {
    const S_ = ROWS.filter(x => cdPass(x, 'reason')), L_ = S_.filter(x => x.reason);
    const names = [...new Set(L_.map(x => x.reason))], rs = names.map(n => [n, L_.filter(x => x.reason === n).length]).sort((a, b) => b[1] - a[1]);
    const tot = L_.length, max = Math.max(1, ...rs.map(r => r[1]));
    const detail = n => { const c = {}; L_.filter(x => x.reason === n && x.l.lostReason).forEach(x => { c[x.l.lostReason] = (c[x.l.lostReason] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k}: ${v}`).join('|'); };
    const rows = rs.map(([n, v]) => `<div class="cdbr${cdDim('reason', n) ? ' dim' : ''}" ${cdMark('reason', n, `${n}|${v} leads · ${cdP(v, tot)} of lost or on hold${detail(n) ? '|' + detail(n) : ''}`)}><div class="cdbl">${e(n)}</div><div class="cdbt"><div class="cdbf" style="${cdW(v, max)}"></div><span class="cdbv">${v} · ${cdP(v, tot, 0)}</span></div></div>`).join('');
    return cdCard('lost', 'Why leads were lost', `${cdN(tot)} of ${cdN(S_.length)} leads were lost or put on hold (Nurture). Lost reasons grouped as in Masters.`, rows ? `<div class="cdrows">${rows}</div>` : '<div class="empty">No lost leads in this selection.</div>',
      cdTbl([{ t: 'Reason' }, { t: 'Leads', n: 1 }, { t: 'Share', n: 1 }], rs.map(([n, v]) => [e(n), v, cdP(v, tot)]), rs.length ? ['Total', tot, '100%'] : null, i => cdRowAttr('reason', rs[i][0], rs[i][0])));
  })();

  /* 2a source performance (cost per lead, lead → booking per source) */
  const srcPerf = (() => {
    const S_ = ROWS.filter(x => cdPass(x, 'source')), SB = BROWS.filter(x => cdBPass(x, 'source')), spM = own ? [] : cdSpend(pid, sel);
    const rs = groups.map(g => { const ls = S_.filter(x => x.src === g); const sp = cdSum(spM.filter(x => x.g === g), x => x.a); const cl = S.leads.filter(l => l.pid === pid && cdIn(l.date) && sel.includes(l.date.slice(0, 7)) && srcGroup(l.src) === g).length; return { g, n: ls.length, q: ls.filter(x => x.r >= 2).length, b: SB.filter(x => x.src === g).length, sp, cpl: cl && sp ? sp / cl : null }; }).filter(r => r.n || r.sp || r.b);
    const tn = cdSum(rs, r => r.n), tq = cdSum(rs, r => r.q), tb = cdSum(rs, r => r.b), ts = cdSum(rs, r => r.sp);
    const cols = [{ t: 'Source' }, { t: 'New leads', n: 1 }, { t: 'Share', n: 1 }, { t: 'Qualified', n: 1 }].concat(own ? [] : [{ t: 'Spend', n: 1 }, { t: 'Cost per lead', n: 1 }]).concat([{ t: 'Bookings', n: 1 }, { t: 'Lead → booking', n: 1 }]).concat(own ? [] : [{ t: 'Cost per booking', n: 1 }]);
    const row = r => [e(r.g), cdN(r.n), cdP(r.n, tn), cdP(r.q, r.n, 0)].concat(own ? [] : [r.sp ? cdL(r.sp) : '—', r.cpl ? inr(Math.round(r.cpl)) : '—']).concat([r.b, cdP(r.b, r.n)]).concat(own ? [] : [r.b && r.sp ? inr(Math.round(r.sp / r.b)) : r.sp ? '<span class="muted">no booking</span>' : '—']);
    const tot = ['All sources', cdN(tn), '100%', cdP(tq, tn, 0)].concat(own ? [] : [cdL(ts), cplLeads && leadGen ? inr(Math.round(leadGen / cplLeads)) : '—']).concat([tb, cdP(tb, tn)]).concat(own ? [] : [tb && ts ? inr(Math.round(ts / tb)) : '—']);
    const t = cdTbl(cols, rs.map(row), rs.length ? tot : null, i => cdRowAttr('source', rs[i].g, `${rs[i].g}|${rs[i].n} new leads · ${rs[i].b} bookings`));
    return card(own ? 'Your leads by source' : 'What each source brings and costs', `<p class="sm muted" style="margin:0 0 10px">${own ? 'Qualified = share of the leads that reached Qualified. Lead → booking = bookings ÷ new leads in the same months.' : 'Cost per lead = approved spend on that source ÷ its new leads (e.g. ₹5 L ÷ 20 leads = ₹25,000). Lead → booking = its bookings ÷ its new leads in the same months (2 ÷ 20 = 10%). Click a row to filter.'}</p>${t}`);
  })();

  /* 2b where leads come from (share) */
  const share = (() => {
    const S_ = ROWS.filter(x => cdPass(x, 'source')), rs = groups.map(g => [g, S_.filter(x => x.src === g).length]).filter(r => r[1]).sort((a, b) => b[1] - a[1]);
    const tn = cdSum(rs, r => r[1]), max = Math.max(1, ...rs.map(r => r[1]));
    const rows = rs.map(([g, n]) => `<div class="cdbr${cdDim('source', g) ? ' dim' : ''}" ${cdMark('source', g, `${g}|${n} new leads · ${cdP(n, tn)} of all`)}><div class="cdbl">${e(g)}</div><div class="cdbt"><div class="cdbf" style="${cdW(n, max)}"></div><span class="cdbv">${cdP(n, tn, 0)} · ${n}</span></div></div>`).join('');
    return cdCard('share', 'Where leads come from', `Share of the ${cdN(tn)} new leads, by source group (Masters).`, rows ? `<div class="cdrows">${rows}</div>` : '<div class="empty">No leads in this selection.</div>',
      cdTbl([{ t: 'Source' }, { t: 'New leads', n: 1 }, { t: 'Share', n: 1 }], rs.map(([g, n]) => [e(g), n, cdP(n, tn)]), rs.length ? ['Total', tn, '100%'] : null, i => cdRowAttr('source', rs[i][0], rs[i][0])));
  })();

  /* 3 marketing spend against budget (not for a Sales Executive) */
  const spend = own ? '' : (() => {
    const rs = cdSpend(pid, sel).filter(x => x.a || x.b), max = Math.max(1, ...rs.map(r => Math.max(r.a, r.b)));
    const dimC = r => CD.source.size ? !(r.g && CD.source.has(r.g)) : false;
    const rows = rs.map(r => {
      const ov = r.b > 0 && r.a > r.b, inb = r.b > 0 ? Math.min(r.a, r.b) : r.a; const w = v => (v / max * 100).toFixed(2) + '%';
      const meter = `<div class="cdmt"><i style="width:${w(r.b)};background:var(--cd-track)"></i><i style="width:${w(inb)};background:var(--series-1)"></i>${ov ? `<i style="left:calc(${w(r.b)} + 2px);width:calc(${w(r.a - r.b)} - 2px);background:var(--bad)"></i>` : ''}</div>`;
      const fig = `${cdL(r.a)} <span class="muted">of ${r.b ? cdL(r.b) : 'no budget'}</span>${ov && r.b ? `<div class="cdst" style="justify-content:flex-end">${cdIc('bad', '!')}${cdP(r.a - r.b, r.b, 0)} over budget</div>` : ''}`;
      const t = `${r.c} (${r.k})|Spent ${inr(r.a)} of ${r.b ? inr(r.b) : 'no budget'}${ov && r.b ? '|Over budget — MD approval needed' : ''}`;
      const attr = r.g ? cdMark('source', r.g, t + `|Filters to ${r.g} leads`) : `tabindex="0" ${cdTip(t + '|~Supporting spend — not tied to one source', false)}`;
      return `<div class="cdmr${dimC(r) ? ' dim' : ''}" ${attr}><div><div class="cdbl">${e(r.c)}</div><div class="sm muted">${e(r.k)}${r.g ? ' · ' + e(r.g) : ''}</div></div>${meter}<div class="cdmf">${fig}</div></div>`;
    }).join('');
    const ts = cdSum(rs, r => r.a), tb = cdSum(rs, r => r.b), tp = cdSum(rs, r => r.pend);
    return cdCard('spend', `Marketing spend against budget · ${e(cdPer())}`, `${cdL(ts)} spent${tb ? ` of ${cdL(tb)} (${cdP(ts, tb, 0)})` : ''}.${tp ? ` A further ${inr(tp)} is awaiting approval and not counted.` : ''} Light bar = budget, dark = spent, red = over budget. Click a lead-generating line to filter to its source.`, rows ? `<div class="cdrows">${rows}</div>` : '<div class="empty">No budget or spend recorded for these months (Marketing tab).</div>',
      cdTbl([{ t: 'Category' }, { t: 'Type' }, { t: 'Budget', n: 1 }, { t: 'Spent', n: 1 }, { t: 'Used', n: 1 }, { t: 'Over by', n: 1 }], rs.map(r => [e(r.c), e(r.k), r.b ? inr(r.b) : '—', inr(r.a), cdP(r.a, r.b, 0), r.b && r.a > r.b ? inr(r.a - r.b) : '—']), rs.length ? ['Total', '', inr(tb), inr(ts), cdP(ts, tb, 0), ''] : null, i => rs[i].g ? cdRowAttr('source', rs[i].g, rs[i].c) : ''));
  })();

  /* 4 bookings and documents in process */
  const docs = (() => {
    const S_ = BROWS.filter(x => x.d && cdBPass(x, 'doc', true));
    const rs = PST.map((n, i) => { const b = S_.filter(x => x.d.st === i); return { n, i, all: b.length, pend: b.filter(x => x.d.pend).length, over: b.filter(x => x.d.over).length }; });
    const max = Math.max(1, ...rs.map(r => r.all));
    const rows = rs.map(r => { const ok = r.all - r.pend;
      const seg = `<div class="cdseg" style="${cdW(r.all, max, 110)}">${ok ? `<span style="flex:${ok};background:var(--series-1)"></span>` : ''}${r.pend ? `<span style="flex:${r.pend};background:var(--series-2)"></span>` : ''}</div>`;
      return `<div class="cdbr fd${cdDim('doc', r.i) ? ' dim' : ''}" ${cdMark('doc', r.i, `${r.n}|${r.all} bookings · ${ok} with all documents in|${r.pend} waiting for documents${r.over ? `|${r.over} past the stage's time limit` : ''}`)}><div class="cdbl">${e(r.n)}</div><div class="cdbt">${seg}<span class="cdbv">${r.pend} of ${r.all} waiting</span></div>${r.over ? `<span class="cdst">${cdIc('bad', '!')}${r.over} overdue</span>` : `<span class="cdst">${cdIc('good', '✓')}None overdue</span>`}</div>`; }).join('');
    const W_ = bks.filter(x => x.d.pend).sort((a, b) => b.d.over - a.d.over || b.d.ds - a.d.ds).slice(0, 8);
    const wait = W_.length ? cdTbl([{ t: 'Booking' }, { t: 'Customer' }, { t: 'Unit' }, { t: 'Stage' }, { t: 'Waiting for' }, { t: 'Days since booking', n: 1 }], W_.map(x => [code(x.b.id), e(x.b.cust), e(x.b.unit), e(PST[x.d.st]), e(x.d.docs.slice(0, 2).join(', ')) + (x.d.docs.length > 2 ? ` <span class="muted">+${x.d.docs.length - 2}</span>` : '') + (x.d.over ? ' ' + cdIc('bad', '!') + `<div class="sm" style="color:var(--bad)">${e(docLateTxt(x.d.late))}</div>` : ''), x.d.ds]), null, i => `class="click" data-act="bkView" data-id="${W_[i].b.id}" data-tab="docs"`) : '<div class="empty">No booking in process is waiting for documents.</div>';
    const tA = cdSum(rs, r => r.all), tP = cdSum(rs, r => r.pend), tO = cdSum(rs, r => r.over);
    return cdCard('docs', 'Bookings and documents in process', `${tA} booking${tA === 1 ? '' : 's'} not yet at possession${CD.month.size ? ', booked in the picked months' : ''}, by post-sales stage. Orange = documents still to come. Click a stage to filter; click a booking to open its documents.`,
      `<div><div><div class="vlegend" style="margin:0 0 8px"><span><i style="background:var(--series-1)"></i>All documents in</span><span><i style="background:var(--series-2)"></i>Waiting for documents</span></div><div class="cdrows">${rows}</div></div><div style="margin-top:16px"><div class="sm muted" style="margin:0 0 6px">Waiting longest${tO ? ' (overdue first)' : ''}</div>${wait}</div></div>`,
      cdTbl([{ t: 'Stage' }, { t: 'Bookings', n: 1 }, { t: 'All documents in', n: 1 }, { t: 'Waiting', n: 1 }, { t: 'Overdue', n: 1 }], rs.map(r => [e(r.n), r.all, r.all - r.pend, r.pend, r.over]), ['Total', tA, tA - tP, tP, tO], i => cdRowAttr('doc', i, PST[i])) + wait);
  })();

  if (!ROWS.length && !BROWS.length) return `<div class="viz cdash">${fbar}${rule('<b>No new leads or bookings in ' + e(cdPer()) + (own ? ' assigned to you' : ' for this project') + '.</b> Pick another period above, or add leads in the Leads tab.')}</div>`;
  return `<div class="viz cdash">${fbar}<div class="cdstory">${story}</div><div class="kpis">${tiles.join('')}</div>
    <div class="cdsec">1 · New leads and conversion</div><div class="cdg2">${months}${trend}</div><div class="cdg32">${funnel}${lost}</div>
    <div class="cdsec">2 · Lead sources${own ? '' : ': where leads come from and what each costs'}</div>${srcPerf}${share}
    ${own ? '' : `<div class="cdsec">3 · Marketing spend against budget</div>${spend}`}
    <div class="cdsec">${own ? 3 : 4} · Bookings and documents in process</div>${docs}
    <p class="sm muted">${own ? 'Your leads only: leads assigned to you in the period chosen. ' : ''}New leads = every new person who enquired (a repeat enquiry is not a new lead), counted in the month they came in. Lead → booking = of the new leads in these months, the share that has booked so far (the same group of leads, so never above 100%). Bookings made = bookings made in these months from leads of any month, with their own source and sales person. ${own ? '' : 'Marketing spend responds to the month and source filters only (spend is not recorded per person or per lead); spend awaiting approval is not counted.'}</p></div>`;
}
const cdAnd = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function cdNice(max) { const m = Math.max(max, 1), raw = m / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), s = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw); return { step: s, max: Math.ceil(m / s) * s }; }

/* ---------- clicks (Ctrl+click adds), keyboard, tooltip ---------- */
document.addEventListener('click', ev => { CD.multi = !!(ev.ctrlKey || ev.metaKey); }, true);
document.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.closest && ev.target.closest('.cdash [data-act]') && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) { ev.preventDefault(); CD.multi = !!(ev.ctrlKey || ev.metaKey); const k = ev.target.dataset.f + '|' + ev.target.dataset.v; ACT.cdPick(ev.target.dataset); const n = [...document.querySelectorAll('.cdash [data-act="cdPick"]')].find(x => x.dataset.f + '|' + x.dataset.v === k); if (n) n.focus(); } });
let cdTipEl = null;
function cdTipShow(t, x, y) {
  if (!cdTipEl) { cdTipEl = document.createElement('div'); cdTipEl.className = 'cdtip'; document.body.appendChild(cdTipEl); }
  const parts = t.getAttribute('data-cdt').split('|');
  cdTipEl.innerHTML = parts.map((p, i) => p.startsWith('~') ? `<span class="k">${e(p.slice(1))}</span>` : i ? `<div>${e(p)}</div>` : `<b>${e(p)}</b>`).join(''); cdTipEl.hidden = false;
  const r = cdTipEl.getBoundingClientRect(); let l = x + 14, tp = y + 14; if (l + r.width > innerWidth - 8) l = x - r.width - 14; if (tp + r.height > innerHeight - 8) tp = y - r.height - 14;
  cdTipEl.style.left = Math.max(4, l) + 'px'; cdTipEl.style.top = Math.max(4, tp) + 'px';
}
const cdTipHide = () => { if (cdTipEl) cdTipEl.hidden = true; };
document.addEventListener('mousemove', ev => { const t = ev.target.closest && ev.target.closest('.cdash [data-cdt]'); t ? cdTipShow(t, ev.clientX, ev.clientY) : cdTipHide(); });
document.addEventListener('focusin', ev => { const t = ev.target.closest && ev.target.closest('.cdash [data-cdt]'); if (!t) return cdTipHide(); const r = t.getBoundingClientRect(); cdTipShow(t, r.left + Math.min(r.width, 200), r.top + r.height / 2); });
document.addEventListener('focusout', cdTipHide);

Object.assign(ACT15, {
  cdPick: d => {
    const dim = d.f; let v = d.v; cdTipHide();
    if (dim === 'stage') { v = +v; CD.stage = (CD.stage === v || v === 0) ? null : v; }
    else if (CD[dim] instanceof Set) { const s = CD[dim]; if (CD.multi) { s.has(v) ? s.delete(v) : s.add(v); } else if (s.size === 1 && s.has(v)) s.clear(); else { s.clear(); s.add(v); } }
    CD.multi = false; rerender();
  },
  cdClear: d => { if (d.v === 'all') { CD.month.clear(); CD.source.clear(); CD.reason.clear(); CD.doc.clear(); CD.stage = null; } else if (d.v === 'stage') CD.stage = null; else if (CD[d.v] instanceof Set) CD[d.v].clear(); cdTipHide(); rerender(); },
  cdTbl: d => { CD.tbl.has(d.v) ? CD.tbl.delete(d.v) : CD.tbl.add(d.v); rerender(); },
});

/* approvals raised for the old 'Sales / CRM' role before the split go to the Sales Manager */
approvalRole = (orig => a => a && a.role === 'Sales / CRM' ? 'Sales Manager' : orig(a))(approvalRole);

/* ---------- Sales & CRM sections (owner, Dec 2026): Dashboard · Pre sales · Post sales · Marketing · Settings ----------
   One page (#sales); the section follows the tab (S.salesTab), so every older link that opens a tab still lands in the
   right section. The side menu shows the sections under "Sales & CRM" while it is open. */
const SALES_SECS = [
  ['dash', 'Dashboard', ['dash'], 'Conversion, lead sources, marketing spend and documents in process at a glance. Click any chart to filter.'],
  ['pre', 'Pre sales', ['pipe', 'fu', 'vis', 'inv'], 'From enquiry to booking: leads, calls and follow-ups, site visits and the unit inventory.'],
  ['post', 'Post sales', ['book', 'dem', 'coll'], 'After the booking: documents and loans, demand letters, receipts and ageing.'],
  ['mkt', 'Marketing', ['brk', 'mkt'], 'Channel partners (brokers) and their commission; marketing spend against budget.'],
  ['set', 'Settings', ['tgt', 'rep', 'mst'], 'Sales targets, reports and the CRM masters (sources, lost reasons, team, documents, charges).'],
];
const SALES_TABN = { dash: 'Dashboard', pipe: 'Leads', fu: 'Follow-ups', vis: 'Visits to be done', inv: 'Units', book: 'Bookings', dem: 'Demands', coll: 'Collections', brk: 'Brokers', mkt: 'Marketing', tgt: 'Targets', rep: 'Reports', mst: 'Masters' };
const salesSecOf = t => SALES_SECS.find(s => s[2].includes(t)) || SALES_SECS[1];
const salesDashOk = () => { try { return cdCan(salesPid()); } catch (x) { return false; } };
function salesSubNav() {
  if (route !== 'sales') return '';
  const ok = salesDashOk(); let t = S.salesTab || (ok ? 'dash' : 'pipe'); if (!SALES_TABN[t] || (t === 'dash' && !ok)) t = 'pipe'; const cur = salesSecOf(t)[0];
  return `<div class="nsubw" role="group" aria-label="Sales & CRM sections">${SALES_SECS.filter(s => s[0] !== 'dash' || ok).map(([k, n]) => `<button type="button" class="nsub${k === cur ? ' on' : ''}" data-act="salesSec" data-v="${k}"${k === cur ? ' aria-current="page"' : ''}>${n}</button>`).join('')}</div>`;
}
/* "Sales & CRM" in the menu always opens the dashboard (Pre sales for roles without it) */
document.addEventListener('click', ev => {
  const a = ev.target.closest && ev.target.closest('#nav a[href="#sales"]'); if (!a) return;
  S.salesTab = salesDashOk() ? 'dash' : 'pipe'; if (location.hash === '#sales') { ev.preventDefault(); render(); }
}, true);
Object.assign(ACT15, {
  salesSec: d => { const s = SALES_SECS.find(x => x[0] === d.v); if (!s) return; S.salesTab = s[2][0]; save(); if (location.hash !== '#sales') location.hash = '#sales'; else render(); },
});
