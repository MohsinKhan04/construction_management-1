/* ================= Vardan Sales & CRM — payment manner and cost sheet per project (owner, 12 Dec 2026) =================
   Sales & CRM → Settings → Masters shows, for the project chosen at the top of the page:
   · Payment manner (Annexure-I): stages with % or a fixed amount, "including the booking amount", when each falls due
     and the RERA cap ("not more than X% of total contribution"). Plans are kept in S.crmCfg.plans and linked to a project
     in S.crmCfg.planFor. A plan that is built in, already used by bookings or used by another project is never changed
     in place: saving makes a new version for this project. Bookings keep the plan they were made on.
   · Cost sheet: GST %, floor rise and the charges, in S.crmCfg.csm[pid] (read through csmOf in crm2.js). Bookings keep the
     charges (b.chg) and GST rate (b.gstR) they were made on; cost sheets issued from then on use the new master.
   · Annexure-I PDF in the client's layout (the Prerna Bliss sample: 68,00,000 → 77,42,500) from a lead's cost sheet,
     a booking, or the master as a sample. */

const PM_EG = 6800000;
const PM_EG_U = { carpet: 1422, sba: 1422 }; /* example unit area for charges per sq ft (the client's offer price sheet: 1,422 sq ft) */
const rsF = n => '₹' + Math.round(n).toLocaleString('en-IN'); /* example sale amount for the previews (the client's Annexure-I sample) */
const PM_TRIG = [['booking', 'At booking'], ['agreement', 'At agreement'], ['wbs', 'On construction progress (WBS)']];
const CSM_AT = ['Agreement stage', 'Agreement registration', 'Before possession', 'Sale deed registration'];
const pmUsedBy = id => S.bookings.filter(b => b.plan === id).length;
const pmOwn = pid => !!(CM('planFor') || {})[pid];
const pmProjs = id => crmPids().filter(p => (CM('planFor') || {})[p.id] === id);
const pmCum = pl => { let c = 0; return pl.st.map(s => (c += +s.pct || 0)); };
const pmWbs = pid => { const W = S.wbs && S.wbs[pid]; return W ? W.els.filter(x => x.lvl === 1).map(x => [x.c, x.c + ' · ' + x.n]) : []; };
function pmTrigTxt(pid, s) { if (s.trig === 'wbs') { const W = S.wbs && S.wbs[pid]; const g = W && W.els.find(x => x.c === s.g); return `${g ? g.n : 'WBS ' + s.g} ≥ ${s.gp}% complete`; } return s.trig === 'agreement' ? `At agreement (within ${CSET().agrDays} days of booking)` : 'At booking'; }
/* stage amounts of any plan object — the same rule as stAmt: fixed amounts, "less the booking amount", the last stage takes the rounding */
function pmAmts(pl, v) { const out = [], sum = crmPlanPct(pl); pl.st.forEach((s, k) => { let a; if (s.fixed) a = Math.round(s.fixed); else if (k === pl.st.length - 1 && Math.abs(sum - 100) < 0.01) a = Math.max(0, Math.round(v) - out.reduce((x, y) => x + y, 0)); else { a = Math.round(v * s.pct / 100); if (s.less) a -= pl.st.slice(0, k).filter(x => x.fixed).reduce((x, y) => x + y.fixed, 0); a = Math.max(0, a); } out.push(a); }); return out; }
/* the checks a payment manner must pass before it is saved */
function pmCheck(st) {
  if (!st.length) return 'Add at least one stage.';
  for (let k = 0; k < st.length; k++) { const s = st[k], n = 'Stage ' + (k + 1);
    if (!s.n) return n + ': enter the stage name.';
    if (s.fixed != null ? !(s.fixed > 0) : !(s.pct > 0 && s.pct <= 100)) return n + ': enter ' + (s.fixed != null ? 'the fixed amount.' : 'a percentage between 0 and 100.');
    if (s.trig === 'wbs' && (!s.g || !(s.gp > 0 && s.gp <= 100))) return n + ': choose the WBS group and the % complete at which it falls due.';
    if (s.less && !st.slice(0, k).some(x => x.fixed)) return n + ': "less the booking amount" needs a fixed booking amount in an earlier stage.';
    if (s.cap != null && !(s.cap > 0 && s.cap <= 100)) return n + ': the cap must be between 0 and 100%.'; }
  const sum = crmPlanPct({ st }); if (Math.abs(sum - 100) > 0.01) return `The percentages add up to ${+sum.toFixed(2)}%, not 100%.`;
  const cum = pmCum({ st }); for (let k = 0; k < st.length; k++) if (st[k].cap != null && cum[k] > st[k].cap + 0.001) return `Stage ${k + 1}: ${+cum[k].toFixed(2)}% is due by this stage, more than the ${st[k].cap}% allowed.`;
  return '';
}

/* ---------- Masters: this project's payment manner and cost sheet ---------- */
function pmCard(pid) {
  const id = planIdFor(pid), pl = crmPlans()[id] || PLAN_DEF.CLP, pr = P(pid); const am = pmAmts(pl, PM_EG), cum = pmCum(pl);
  const nb = S.bookings.filter(b => b.pid === pid && !b.cancel && b.plan === id).length, ob = S.bookings.filter(b => b.pid === pid && !b.cancel && b.plan !== id).length;
  const head = `<p class="sm" style="margin:0 0 10px"><b>${e(pl.n)}</b> ${code(id)}${PLAN_DEF[id] ? ' · built in' : ''} — ${pmOwn(pid) ? 'chosen for this project' : '<b style="color:var(--warn)">not chosen for this project yet: the company default applies</b>'}. New bookings of ${e(pr.short)} take this payment manner; ${nb} booking${nb === 1 ? ' is' : 's are'} on it${ob ? `, ${ob} earlier booking${ob === 1 ? ' keeps its' : 's keep theirs'}` : ''}.</p>`;
  const R = pl.st.map((s, k) => ({ k, s, a: am[k], c: cum[k] })).concat([{ __t: 1 }]);
  const tbl = table([{ t: '#', f: r => r.__t ? '' : r.k + 1 }, { t: 'Stage of payment', f: r => r.__t ? '<b>Total = sale amount</b>' : `<b>${e(r.s.n)}</b>${r.s.full && r.s.full.toLowerCase() !== r.s.n.toLowerCase() ? `<div class="sm muted">${e(r.s.full)}</div>` : ''}` }, { t: '% age', num: 1, f: r => r.__t ? `<b>${pct(crmPlanPct(pl), 0)}</b>` : r.s.fixed ? 'Fixed' : r.s.pct + '%' + (r.s.less ? '<div class="sm muted">incl. booking amount</div>' : '') }, { t: 'Not more than', num: 1, f: r => r.__t || !r.s.cap ? '' : `${r.s.cap}%<div class="sm muted">${+r.c.toFixed(2)}% by then</div>` }, { t: 'Falls due', f: r => r.__t ? '' : `<span class="sm">${e(pmTrigTxt(pid, r.s))}</span>` }, { t: 'On basic ' + rsF(PM_EG), num: 1, f: r => r.__t ? `<b>${rsF(am.reduce((x, y) => x + y, 0))}</b>` : rsF(r.a) }], R);
  const gr = csmOf(pid).gst, gl = `<p class="sm" style="margin:10px 0 0">Stage amounts are on the <b>basic price</b> (sale amount). <b>GST ${gr}%</b> (${rsF(gstOf(PM_EG, gr))} on the example) ${(pl.gstAt || 'deed') === 'deed' ? 'is collected <b>at the last stage — possession / sale deed</b>' : 'is collected with each instalment'}. Charges follow the cost sheet. Bookings keep the rule they were made on.</p>`;
  return card(`Payment manner (Annexure-I) — ${e(pr.short)}`, head + tbl + gl, `<button class="btn sm" data-act="annexPdf" data-pid="${pid}">Sample Annexure-I</button>` + (isAdm() ? `<button class="btn sm" data-act="pmPick" data-pid="${pid}">Use another</button><button class="btn sm pri" data-act="pmEdit" data-pid="${pid}">Edit</button>` : ''));
}
function csmCard(pid) {
  const m = csmOf(pid), pr = P(pid), ch = chgCalc(PM_EG, pid, PM_EG_U), r = costRows(PM_EG, ch, null, m.gst); const last = m.hist[m.hist.length - 1];
  const head = `<dl class="kv"><dt>GST on the sale amount</dt><dd>${m.gst}%</dd><dt>Floor rise</dt><dd>${m.frRate ? inr(m.frRate) + ' per sq ft for each floor above floor ' + m.frFrom : 'None'}</dd><dt>Set</dt><dd>${m.own ? 'For this project' + (m.at ? ` · ${e(m.by || '')} ${fds(m.at.slice(0, 10))}` : '') + (last && last.sum ? `<div class="sm muted">Last change: ${e(last.sum)}</div>` : '') : '<b style="color:var(--warn)">Not set for this project yet: the company default charges apply</b>'}</dd></dl>`;
  const tbl = table([{ t: 'Charge', f: c => `<b>${e(c[0])}</b>` }, { t: 'Basis', f: c => c[1] === 'Fixed' ? 'Fixed' : c[1] === PSF ? `₹${e(c[2])} per sq ft of super built-up area` : `${e(c[2])}% of sale amount${+c[3] ? '<div class="sm muted">maximum ' + inr(+c[3]) + '</div>' : ''}` }, { t: 'Payable at', f: c => `<span class="sm">${e(c[4])}</span>` }, { t: 'Collected by', f: c => `<span class="sm">${c[5] === 'Company' ? 'Company' : 'Paid directly by the customer'}</span>` }, { t: 'On ' + rsF(PM_EG), num: 1, f: c => rsF((ch.find(x => x.n === c[0]) || {}).amt || 0) }], m.chg, { empty: 'No charges.' });
  const tot = `<p class="sm" style="margin:10px 0 0">On a sale amount of ${rsF(PM_EG)}: GST ${rsF(gstOf(PM_EG, m.gst))} + charges ${rsF(ch.reduce((x, c) => x + c.amt, 0))} = <b>total payable ${rsF(r.C)}</b>. Bookings already made keep their charges and GST.</p>`;
  return card(`Cost sheet — ${e(pr.short)}`, head + tbl + tot, isAdm() ? `<button class="btn sm pri" data-act="csmEdit" data-pid="${pid}">Edit</button>` : '');
}
/* the Masters page shows these cards under tabs — see mstTab in crm6.js */

/* ---------- payment manner editor ---------- */
let PM_SEQ = 0;
function pmRowHtml(pid, s) { const i = ++PM_SEQ, W = pmWbs(pid); s = s || { trig: 'wbs' };
  const opt = (o, v) => o.map(x => `<option value="${e(x[0])}" ${x[0] === v ? 'selected' : ''}>${e(x[1])}</option>`).join('');
  return `<div class="pmrow" data-i="${i}" style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 8px"><div class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><b class="sm">Stage <span class="pmno"></span></b><span class="row" style="gap:4px"><button type="button" class="btn sm" data-act="pmMove" data-i="${i}" data-dir="-1" aria-label="Move up">↑</button><button type="button" class="btn sm" data-act="pmMove" data-i="${i}" data-dir="1" aria-label="Move down">↓</button><button type="button" class="btn sm" data-act="pmDel" data-i="${i}">Remove</button></span></div>
  <div class="form" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))"><div class="f w"><label>Stage name (shown on demands and the ledger)*</label><input data-k="n" value="${e(s.n || '')}"></div><div class="f w"><label>Wording on Annexure-I</label><input data-k="full" value="${e(s.full || '')}" placeholder="Leave empty to print the stage name"></div>
  <div class="f"><label>Basis</label><select data-k="bs">${opt([['pct', '% of basic price'], ['fixed', 'Fixed amount (₹)']], s.fixed ? 'fixed' : 'pct')}</select></div><div class="f"><label>% or amount*</label><input data-k="v" type="number" min="0" step="any" value="${s.fixed || s.pct || ''}"></div>
  <div class="f"><label>Including the booking amount</label><select data-k="less">${opt([['', 'No'], ['1', 'Yes — less the fixed booking amount']], s.less ? '1' : '')}</select></div><div class="f"><label>Not more than (% of total, cumulative)</label><input data-k="cap" type="number" min="0" max="100" step="any" value="${s.cap || ''}" placeholder="No cap"></div>
  <div class="f"><label>Falls due</label><select data-k="trig">${opt(PM_TRIG, s.trig)}</select></div>
  <div class="f pmw"><label>WBS group</label>${W.length ? `<select data-k="g">${opt([['', '— choose —']].concat(W), s.g || '')}</select>` : `<input data-k="g" value="${e(s.g || '')}" placeholder="WBS code, e.g. 3">`}</div><div class="f pmw"><label>when complete (%)</label><input data-k="gp" type="number" min="1" max="100" step="any" value="${s.gp || ''}"></div></div>
  <div class="sm muted pmeg" style="margin-top:4px"></div></div>`; }
function pmRead(form) { return [...form.querySelectorAll('.pmrow')].map(r => { const g = k => { const x = r.querySelector(`[data-k="${k}"]`); return x ? String(x.value).trim() : ''; }; const v = +g('v'), fx = g('bs') === 'fixed', trig = g('trig');
  return Object.assign({ n: g('n'), trig }, g('full') && g('full') !== g('n') ? { full: g('full') } : {}, fx ? { fixed: v } : { pct: v }, !fx && g('less') ? { less: 1 } : {}, g('cap') !== '' ? { cap: +g('cap') } : {}, trig === 'wbs' ? { g: g('g'), gp: +g('gp') } : {}); }); }
function pmCalc() { const f = document.getElementById('mform'); if (!f || !f.querySelector('#pmrows')) return; const st = pmRead(f), eg = +((f.querySelector('[name="egv"]') || {}).value) || PM_EG;
  const ok = st.every(s => s.fixed != null ? s.fixed > 0 : s.pct > 0); const am = ok ? pmAmts({ st }, eg) : st.map(() => 0), cum = pmCum({ st });
  [...f.querySelectorAll('.pmrow')].forEach((r, k) => { r.querySelector('.pmno').textContent = k + 1; const s = st[k]; r.querySelectorAll('.pmw').forEach(x => { x.style.display = s.trig === 'wbs' ? '' : 'none'; }); const lv = r.querySelector('[data-k="less"]'); if (lv) lv.disabled = s.fixed != null;
    r.querySelector('.pmeg').innerHTML = ok ? `On ${rsF(eg)}: <b>${rsF(am[k])}</b>${s.fixed == null ? ` · ${+cum[k].toFixed(2)}% due by this stage` : ''}` : ''; });
  const err = pmCheck(st), sum = crmPlanPct({ st }); const box = f.querySelector('#pmsum');
  if (box) box.innerHTML = err ? `<div class="formerr" style="margin:0">${e(err)}</div>` : `<div class="rule" style="margin:0">Adds up to ${+sum.toFixed(2)}% · every cap is met · total on ${rsF(eg)} = <b>${rsF(am.reduce((x, y) => x + y, 0))}</b></div>`; }
/* o.isNew (owner, 12 Dec 2026: "+ New payment plan" in the library): a new plan filled from plan `id` (the template), saved as PM<n>,
   optionally chosen for a project at once */
function pmEditor(id, pid, o) {
  if (!isAdm()) { toast('Only the Director changes the payment manner'); return; } o = o || {}; const isNew = !!o.isNew; if (isNew) pid = null;
  const pl = crmPlans()[id] || PLAN_DEF['PB-CLP'], others = pmProjs(id).filter(p => p.id !== pid);
  const keep = !isNew && id && !PLAN_DEF[id] && crmPlans()[id] && !pmUsedBy(id) && !others.length && (!pid || pmOwn(pid));
  const why = PLAN_DEF[id] ? 'it is built in' : pmUsedBy(id) ? `${pmUsedBy(id)} booking${pmUsedBy(id) === 1 ? ' is' : 's are'} on it` : others.length ? 'other projects use it (' + others.map(p => p.short).join(', ') + ')' : pid && !pmOwn(pid) ? 'it is the company default' : '';
  PM_SEQ = 0;
  const newHead = isNew ? rule(`<b>New payment plan</b> — filled from <b>${e(pl.n)}</b>. Change the name and the stages, then save. It goes into the payment plan library; choose a project below to use it there now, or later with "Use another" on the Payment plan tab.`) +
    fields([{ k: 'from', l: 'Fill from', type: 'select', o: Object.entries(crmPlans()).map(([k, v]) => [k, `${v.n} (${k})`]), v: id || 'PB-CLP' }, { k: 'usefor', l: 'Use it for project (optional)', type: 'select', o: [['', '— not now —']].concat(crmPids().map(p => [p.id, p.code + ' · ' + p.short])), v: o.usefor || '' }]) : '';
  modal(isNew ? 'New payment plan' : `Payment manner${pid ? ' — ' + e(P(pid).short) : ''}`, isNew ? newHead + fields([{ k: 'n', l: 'Name of the payment plan*', w: 1, v: o.n != null ? o.n : '' }, { k: 'egv', l: 'Example sale amount — basic price (₹)', type: 'number', v: PM_EG }, { k: 'gstAt', l: 'GST is collected', type: 'select', o: [['deed', 'At the last stage (possession / sale deed) — instalments on the basic price only'], ['each', 'With each instalment']], v: pl.gstAt || 'deed', w: 1 }]) + `<div id="pmrows" style="margin-top:10px">${pl.st.map(s => pmRowHtml(null, s)).join('')}</div><div class="row" style="gap:6px;margin:4px 0 10px"><button type="button" class="btn sm" data-act="pmAdd" data-pid="">+ Add stage</button></div><div id="pmsum"></div>` : rule(keep ? `Editing <b>${e(pl.n)}</b> ${code(id)}. No booking uses it yet.` : `Saving makes a <b>new version</b>${pid ? ' for ' + e(P(pid).short) : ''}, because ${e(why)}. Bookings already made keep the payment manner they were made on.`) +
    (isNew ? '' : fields([{ k: 'n', l: 'Name of the payment manner*', w: 1, v: keep || !pid || pl.n.startsWith(P(pid).short + ' — ') ? pl.n : P(pid).short + ' — ' + pl.n }, { k: 'egv', l: 'Example sale amount — basic price (₹)', type: 'number', v: PM_EG }, { k: 'gstAt', l: 'GST is collected', type: 'select', o: [['deed', 'At the last stage (possession / sale deed) — instalments on the basic price only'], ['each', 'With each instalment']], v: pl.gstAt || 'deed', w: 1 }]) +
    `<div id="pmrows" style="margin-top:10px">${pl.st.map(s => pmRowHtml(pid, s)).join('')}</div><div class="row" style="gap:6px;margin:4px 0 10px"><button type="button" class="btn sm" data-act="pmAdd" data-pid="${pid || ''}">+ Add stage</button></div><div id="pmsum"></div>
    `) + `<p class="sm muted">Stages fall due at booking, at the agreement, or when the WBS group reaches the % complete verified by PM – Civil. "Not more than" is the RERA cap on the total due by that stage. The last %-stage takes any rounding, so the stages always add up to the sale amount.</p>`,
    (f, form) => { const st = pmRead(form), err = pmCheck(st); if (err) { toast(err); return false; } if (!String(f.n || '').trim()) { toast('Enter a name'); return false; }
      if (isNew && Object.values(crmPlans()).some(x => x.n.toLowerCase() === String(f.n).trim().toLowerCase())) { toast('A payment plan with this name already exists'); return false; }
      if (isNew && f.usefor) pid = f.usefor;
      let nid = id; if (!keep) { const base = pid && !isNew ? pcode(pid) + '-PM' : 'PM'; let k = 1; while (crmPlans()[base + k]) k++; nid = base + k; }
      const plan = { n: String(f.n).trim(), st, gstAt: f.gstAt === 'each' ? 'each' : 'deed', pid: isNew ? null : pid || pl.pid || null, from: keep ? pl.from || null : id, at: tsNow(), by: meName() };
      S.crmCfg = S.crmCfg || {}; S.crmCfg.plans = Object.assign({}, CM('plans') || {}, { [nid]: plan }); if (pid) S.crmCfg.planFor = Object.assign({}, CM('planFor') || {}, { [pid]: nid });
      log(`Payment manner ${nid} "${plan.n}" saved (${st.length} stages)${pid ? ' for ' + P(pid).short : ''}${keep ? '' : ' — new version of ' + id}`, pid || null, 'Sales'); if (isNew) { toast(`Payment plan ${nid} "${plan.n}" added to the library${pid ? ' — new bookings of ' + P(pid).short + ' take it' : ''}`); return; } toast(keep ? 'Payment manner saved' : `Saved as ${nid}${pid ? ' — new bookings of ' + P(pid).short + ' take it' : ''}`); }, 'Save');
  const m = document.getElementById('mform'); if (m) { m.addEventListener('input', pmCalc); m.addEventListener('change', ev => { if (isNew && ev.target && ev.target.name === 'from') { const nn = m.querySelector('[name="n"]'), uf = m.querySelector('[name="usefor"]'); const v = ev.target.value; closeOv(); pmEditor(v, null, { isNew: 1, n: nn ? nn.value : '', usefor: uf ? uf.value : '' }); return; } pmCalc(); }); } pmCalc();
}

/* ---------- cost sheet editor ---------- */
let CS_SEQ = 0;
function csRowHtml(c) { const i = ++CS_SEQ; c = c || ['', 'Fixed', '', '0', 'Before possession', 'Company'];
  const opt = (o, v) => o.map(x => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${e(k)}" ${k === v ? 'selected' : ''}>${e(t)}</option>`; }).join('');
  return `<div class="csrow" data-i="${i}" style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 8px"><div class="row" style="justify-content:space-between;gap:6px"><b class="sm csno"></b><button type="button" class="btn sm" data-act="csDel" data-i="${i}">Remove</button></div>
  <div class="form" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))"><div class="f w"><label>Charge*</label><input data-k="n" value="${e(c[0])}" placeholder="e.g. Maintenance"></div><div class="f"><label>Basis</label><select data-k="bs">${opt([['Fixed', 'Fixed amount'], ['% of value', '% of sale amount'], [PSF, '₹ per sq ft (super built-up area)']], c[1] === 'Fixed' || c[1] === PSF ? c[1] : '% of value')}</select></div><div class="f"><label>Amount, % or ₹ per sq ft*</label><input data-k="r" type="number" min="0" step="any" value="${e(c[2])}"></div>
  <div class="f"><label>Maximum ₹ (0 = none)</label><input data-k="cap" type="number" min="0" step="any" value="${e(c[3] || '0')}"></div><div class="f"><label>Payable at</label><select data-k="at">${opt(CSM_AT.includes(c[4]) ? CSM_AT : CSM_AT.concat([c[4]]), c[4])}</select></div><div class="f"><label>Collected by</label><select data-k="by">${opt([['Company', 'Company'], ['Customer direct', 'Paid directly by the customer (to the Government)']], c[5] === 'Company' ? 'Company' : 'Customer direct')}</select></div></div>
  <div class="sm muted cseg" style="margin-top:4px"></div></div>`; }
function csRead(form) { return [...form.querySelectorAll('.csrow')].map(r => { const g = k => String(r.querySelector(`[data-k="${k}"]`).value).trim(); return [g('n'), g('bs'), String(+g('r') || 0), String(+g('cap') || 0), g('at'), g('by')]; }); }
function csCheck(f, rows) { const gst = +f.gst; if (!(gst >= 0 && gst <= 28)) return 'GST must be between 0 and 28%.'; if (!(+f.frFrom >= 0) || !(+f.frRate >= 0)) return 'Check the floor rise.';
  const seen = {}; for (let k = 0; k < rows.length; k++) { const c = rows[k], n = 'Charge ' + (k + 1); if (!c[0]) return n + ': enter its name.'; const key = c[0].toLowerCase(); if (seen[key]) return `"${c[0]}" is listed twice.`; seen[key] = 1; if (!(+c[2] > 0)) return `${c[0]}: enter the amount or %.`; if (c[1] !== 'Fixed' && c[1] !== PSF && +c[2] > 100) return `${c[0]}: a percentage cannot be above 100.`; }
  return ''; }
const csAmt = (c, v) => { const r = +c[2] || 0, cap = +c[3] || 0; let a = c[1] === 'Fixed' ? r : c[1] === PSF ? Math.round(r * PM_EG_U.sba) : Math.round(v * r / 100); if (cap) a = Math.min(a, cap); return a; };
const csFmt = c => c[1] === 'Fixed' ? '₹' + c[2] : c[1] === PSF ? '₹' + c[2] + '/sq ft' : c[2] + '%';
function csCalc() { const f = document.getElementById('mform'); if (!f || !f.querySelector('#csrows')) return; const rows = csRead(f), v = PM_EG, g = +(f.querySelector('[name="gst"]') || {}).value || 0;
  [...f.querySelectorAll('.csrow')].forEach((r, k) => { r.querySelector('.csno').textContent = 'Charge ' + (k + 1); r.querySelector('.cseg').innerHTML = `On ${rsF(v)}${rows[k][1] === PSF ? ' and ' + PM_EG_U.sba.toLocaleString('en-IN') + ' sq ft' : ''}: <b>${rsF(csAmt(rows[k], v))}</b>`; });
  const fd_ = Object.fromEntries(new FormData(f).entries()); const err = csCheck(fd_, rows); const tot = v + gstOf(v, g) + rows.reduce((x, c) => x + csAmt(c, v), 0);
  const box = f.querySelector('#cssum'); if (box) box.innerHTML = err ? `<div class="formerr" style="margin:0">${e(err)}</div>` : `<div class="rule" style="margin:0">On a sale amount of ${rsF(v)}: GST ${rsF(gstOf(v, g))} + charges ${rsF(tot - v - gstOf(v, g))} = <b>total payable ${rsF(tot)}</b></div>`; }
function csDiff(a, b) { const o = []; if (a.gst !== b.gst) o.push(`GST ${a.gst}% → ${b.gst}%`); if (a.frFrom !== b.frFrom || a.frRate !== b.frRate) o.push(`floor rise ₹${a.frRate} above floor ${a.frFrom} → ₹${b.frRate} above floor ${b.frFrom}`);
  const name = c => c[0].toLowerCase(), A = new Map(a.chg.map(c => [name(c), c])), B = new Map(b.chg.map(c => [name(c), c]));
  b.chg.forEach(c => { const x = A.get(name(c)); if (!x) o.push('+ ' + c[0]); else if (x.slice(1).join('|') !== c.slice(1).join('|')) o.push(`${c[0]} ${csFmt(x)} → ${csFmt(c)}${x[4] !== c[4] || x[5] !== c[5] || x[3] !== c[3] ? ' (terms changed)' : ''}`); });
  a.chg.forEach(c => { if (!B.has(name(c))) o.push('− ' + c[0]); }); return o.join('; '); }
/* source of "Fill from": the preset, this project's standard sheet ('std'), one of its named sheets ('cs:<id>') or another project's standard sheet */
const csSrc = (pid, from) => from === 'preset' ? CSM_PRESET : from === 'std' ? csmOf(pid) : String(from).startsWith('cs:') ? csmOf(pid, { cs: from.slice(3) }) : csmOf(from);
const csSrcName = (pid, from) => from === 'preset' ? CSM_PRESET.n : from === 'std' ? 'the standard cost sheet' : String(from).startsWith('cs:') ? '"' + ((cslOf(pid)[from.slice(3)] || {}).n || from) + '"' : P(from).short;
/* o: { sid } edits a named cost sheet, { isNew: 1 } makes one, nothing edits the project's standard cost sheet */
function csmEditor(pid, from, o) {
  if (!isAdm()) { toast('Only the Director prepares cost sheets'); return; } o = o || {}; const L = cslOf(pid), sid = o.sid || '', named = !!(sid || o.isNew); if (sid && !L[sid]) return;
  const std = csmOf(pid), m = sid ? csmOf(pid, { cs: sid }) : o.isNew ? Object.assign({}, std, { own: false, ver: 0, hist: [] }) : std, src = from ? csSrc(pid, from) : m; CS_SEQ = 0;
  const copyOpts = [['', '—'], ['preset', CSM_PRESET.n]].concat(named ? [['std', 'Standard cost sheet of this project']] : []).concat(Object.entries(L).filter(([k]) => k !== sid).map(([k, v]) => ['cs:' + k, `"${v.n}" (this project)`])).concat(crmPids().filter(p => p.id !== pid && csmOf(p.id).own).map(p => [p.id, p.short]));
  const nm = o.n != null ? o.n : sid ? L[sid].n : '';
  modal(named ? (o.isNew ? `New cost sheet — ${e(P(pid).short)}` : `Cost sheet "${e(L[sid].n)}" — ${e(P(pid).short)}`) : `Standard cost sheet — ${e(P(pid).short)}`, rule(`${from ? `Filled from <b>${e(csSrcName(pid, from))}</b>. ` : ''}${named ? 'A named cost sheet applies to the units it is assigned to (Sales & CRM → Pre sales → Units → Assign cost sheets). ' : 'The standard cost sheet applies to every unit that has no other cost sheet assigned. '}<b>Bookings already made keep their charges and GST.</b> A change to the floor rise changes the list price of unsold flats.`) +
    fields((named ? [{ k: 'n', l: 'Cost sheet name* (e.g. 3 BHK, Penthouse, Garden facing)', v: nm, w: 1 }] : []).concat([{ k: 'gst', l: 'GST on the sale amount (%)*', type: 'number', v: src.gst }, { k: 'frFrom', l: 'Floor rise starts above floor', type: 'number', v: src.frFrom }, { k: 'frRate', l: 'Floor rise ₹ per sq ft for each floor', type: 'number', v: src.frRate }]).concat(copyOpts.length > 1 ? [{ k: 'copy', l: 'Fill from', type: 'select', o: copyOpts, v: '' }] : [])) +
    `<div id="csrows" style="margin-top:10px">${src.chg.map(c => csRowHtml(c)).join('')}</div><div class="row" style="gap:6px;margin:4px 0 10px"><button type="button" class="btn sm" data-act="csAdd">+ Add charge</button></div><div id="cssum"></div>
    <p class="sm muted">"Paid directly by the customer" means stamp duty, registration and similar Government charges: they appear on the cost sheet and Annexure-I but are not receipted by the company. Charges payable before possession come before the Sub Total; the rest after it.</p>`,
    (f, form) => { const rows = csRead(form), err = csCheck(f, rows); if (err) { toast(err); return false; }
      const n = String(f.n || '').trim(); if (named) { if (!n) { toast('Enter the cost sheet name'); return false; } if (/^standard$/i.test(n) || Object.entries(L).some(([k, v]) => k !== sid && v.n.toLowerCase() === n.toLowerCase())) { toast(`A cost sheet named "${n}" already exists in this project`); return false; } }
      const nw = { gst: +f.gst, frFrom: +f.frFrom || 0, frRate: +f.frRate || 0, chg: rows }; let sum = csDiff({ gst: m.gst, frFrom: m.frFrom, frRate: m.frRate, chg: m.chg }, nw);
      if (named && sid && n !== L[sid].n) sum = [`name "${L[sid].n}" → "${n}"`].concat(sum ? [sum] : []).join('; ');
      if (o.isNew) { const d2 = csDiff({ gst: src.gst, frFrom: src.frFrom, frRate: src.frRate, chg: src.chg }, nw); sum = 'created' + (from ? ' from ' + csSrcName(pid, from) : ' from the standard cost sheet') + (d2 ? ' then ' + d2 : ''); } else if (!sum) { if (m.own) { toast('Nothing changed'); return; } sum = 'set for this project'; }
      const rec = Object.assign(nw, named ? { n } : {}, { at: tsNow(), by: meName(), ver: (m.ver || 0) + 1, hist: (m.hist || []).concat([{ at: tsNow(), by: meName(), sum }]).slice(-20) });
      S.crmCfg = S.crmCfg || {};
      if (named) { const id = sid || 'CS-' + nextNo(Object.keys(L), 'CS-', 1); S.crmCfg.csl = Object.assign({}, S.crmCfg.csl || {}, { [pid]: Object.assign({}, L, { [id]: rec }) }); log(`Cost sheet ${id} "${n}" of ${P(pid).short} ${o.isNew ? 'created' : 'saved'}: ${sum}`, pid, 'Sales'); toast(o.isNew ? `Cost sheet "${n}" created — now assign it to units` : `Cost sheet "${n}" saved`); }
      else { S.crmCfg.csm = Object.assign({}, S.crmCfg.csm || {}, { [pid]: rec }); log(`Cost sheet master of ${P(pid).short} saved: ${sum}`, pid, 'Sales'); toast('Standard cost sheet saved for ' + P(pid).short); } }, 'Save');
  const fm = document.getElementById('mform'); if (fm) { fm.addEventListener('input', csCalc); fm.addEventListener('change', ev => { if (ev.target && ev.target.name === 'copy' && ev.target.value) { const p2 = ev.target.value, nn = fm.querySelector('[name="n"]'); closeOv(); csmEditor(pid, p2, Object.assign({}, o, { n: nn ? nn.value : undefined })); return; } csCalc(); }); } csCalc();
}

/* ---------- Annexure-I (schedule of payment) in the client's layout ---------- */
const FLOOR_W = ['Ground', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth', 'Sixteenth', 'Seventeenth', 'Eighteenth', 'Nineteenth', 'Twentieth'];
const flatTxt = u => !u ? '—' : u.floor > 0 ? `${u.no} / ${FLOOR_W[u.floor] || u.floor + 'th'} Floor` : u.no;
function chgLbl(c, pid) { if (c.psf != null) return `${c.n} @ Rs ${c.psf} per sq ft`; let pc = c.pc, cap = c.cap; if (pc == null) { const row = csmOf(pid).chg.find(x => x[0] === c.n); if (row && row[1] === '% of value') { pc = +row[2]; cap = +row[3] || 0; } }
  return pc != null ? `${c.n} @ ${pc}%${cap ? ` or maximum of Rs ${Math.round(cap).toLocaleString('en-IN')}/- whichever is less` : ''}` : c.n; }
function annexData(o) { const pb = { value: o.value, plan: o.plan, gstR: o.gstR }, pl = bkPlan(pb);
  const st = pl.st.map((s, k) => ({ n: s.full || s.n, c: s.cap ? s.cap + '%' : '', p: s.fixed ? '' : s.pct + '%', a: stAmt(pb, k) }));
  const tot = st.reduce((x, s) => x + s.a, 0), g = gstOf(o.value, o.gstR), ch = o.chg.map(c => ({ n: chgLbl(c, o.pid), a: c.amt }));
  return { pl, st, tot, g, ch, sub: tot + g + ch.reduce((x, c) => x + c.a, 0) }; }
function annexPdfOf(o) { const D = annexData(o), n = x => Math.round(x).toLocaleString('en-IN');
  const t1 = D.st.map((s, k) => [k + 1, s.n, s.c, s.p, n(s.a)]).concat([Object.assign(['', 'Total', '', '', n(D.tot)], { __b: 1 })]);
  const t2 = [['GST @ ' + (o.gstR != null ? o.gstR : S.salesCfg.gst) + '%', n(D.g)]].concat(D.ch.map(c => [c.n, n(c.a)])).concat([Object.assign(['Sub Total', n(D.sub)], { __b: 1 })]);
  pdfSave('Annexure-I_' + (o.unit ? o.unit.no : P(o.pid).short), crmPdf({ title: 'ANNEXURE-I · SCHEDULE OF PAYMENT', no: o.ref || '', meta: [['Scheme name', '"' + P(o.pid).name.toUpperCase() + '"'], ['Purchaser name', o.cust || '—'], ['Flat no.', flatTxt(o.unit)], ['Sale amount (Rs.)', n(o.value)], ['Payment plan', 'Construction linked — ' + D.pl.n]],
    tables: [{ cols: [{ t: 'Sn', w: .05 }, { t: 'Stages of payment', w: .58 }, { t: 'Not more than', w: .11, num: 1 }, { t: '% age', w: .09, num: 1 }, { t: 'Amount (Rs.)', w: .17, num: 1 }], rows: t1 }, { cols: [{ t: 'Taxes and charges', w: .75 }, { t: 'Amount (Rs.)', w: .25, num: 1 }], rows: t2 }],
    notes: ['"Not more than" is the most that may be due by that stage, as a share of the total contribution. Stamp duty, registration and DHC are paid by the purchaser directly at registration. GST at the rate in force on each demand.'], sign2: 'Purchaser' })); }

Object.assign(ACT15, {
  pmEdit: d => pmEditor(planIdFor(d.pid), d.pid),
  mstPlan: d => { const pl = crmPlans()[d.id]; if (!pl) return; if (PLAN_DEF[d.id] || pmUsedBy(d.id)) pmEditor(d.id, null, { isNew: 1, n: 'Copy of ' + pl.n }); else pmEditor(d.id, null); },
  pmNew: d => pmEditor(d.id || 'PB-CLP', null, { isNew: 1 }),
  pmAdd: d => { const box = document.getElementById('pmrows'); if (!box) return; box.insertAdjacentHTML('beforeend', pmRowHtml(d.pid || null, null)); pmCalc(); },
  pmDel: d => { const r = document.querySelector(`.pmrow[data-i="${d.i}"]`); if (r) r.remove(); pmCalc(); },
  pmMove: d => { const r = document.querySelector(`.pmrow[data-i="${d.i}"]`); if (!r) return; const o = +d.dir < 0 ? r.previousElementSibling : r.nextElementSibling; if (!o) return; if (+d.dir < 0) o.before(r); else o.after(r); pmCalc(); },
  pmPick: d => { if (!isAdm()) return; const pid = d.pid, pl = crmPlans(); modal(`Payment manner for ${e(P(pid).short)}`, fields([{ k: 'id', l: 'Payment manner', type: 'select', w: 1, o: Object.entries(pl).map(([k, v]) => [k, `${v.n} (${k})${v.pid && v.pid !== pid && P(v.pid) ? ' — made for ' + P(v.pid).short : ''}`]), v: planIdFor(pid) }]) + `<p class="sm muted">New bookings of ${e(P(pid).short)} take the payment manner chosen here. Bookings already made keep theirs.</p>`,
    f => { if (!pl[f.id]) return false; S.crmCfg = S.crmCfg || {}; S.crmCfg.planFor = Object.assign({}, CM('planFor') || {}, { [pid]: f.id }); log(`Payment manner of ${P(pid).short} set to ${f.id} (${pl[f.id].n})`, pid, 'Sales'); toast('Saved'); }, 'Save'); },
  csmEdit: d => csmEditor(d.pid, null),
  csAdd: () => { const box = document.getElementById('csrows'); if (!box) return; box.insertAdjacentHTML('beforeend', csRowHtml(null)); csCalc(); },
  csDel: d => { const r = document.querySelector(`.csrow[data-i="${d.i}"]`); if (r) r.remove(); csCalc(); },
  annexPdf: d => { crmInit();
    if (d.bid) { const b = BK(d.bid); if (!b) return; return annexPdfOf({ pid: b.pid, value: b.value, plan: b.plan, chg: bkChg(b), gstR: bkGstR(b), cust: (b.apps || []).map(a => a.name).filter(Boolean).join(' & ') || b.cust, unit: UNITOF(b), ref: b.id }); }
    if (d.lead) { const l = LEADOF(d.lead); if (!l) return; const u = (S.units[l.pid] || []).find(x => x.no === d.no); if (!u) return; const v = discPrice(unitVal(u), +d.disc || 0); return annexPdfOf({ pid: l.pid, value: v, plan: planIdFor(l.pid), chg: chgCalc(v, l.pid, u), gstR: gstR(l.pid, u), cust: l.name, unit: u, ref: 'Offer · ' + l.id }); }
    if (d.pid) return annexPdfOf({ pid: d.pid, value: PM_EG, plan: planIdFor(d.pid), chg: chgCalc(PM_EG, d.pid, PM_EG_U), gstR: gstR(d.pid), cust: 'Sample', unit: null, ref: 'Sample' }); },
});
