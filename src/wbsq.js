/* ---------- WBS built from the finalised quotation, in the structure of a WBS template ---------- */
function classifyItem(desc) {
  for (const k of CLASS_ORDER) { const re = k === 'SUPX' ? SUPX : k === 'EXTX' ? EXTX : PHASES.find(p => p[0] === k)[3]; if (re.test(desc)) return k === 'SUPX' ? 'SUP' : k === 'EXTX' ? 'EXT' : k; }
  return 'OTH';
}
function groupPhase(name) { const p = PHASES.find(p => p[0] !== 'OTH' && p[2].test(name)); return p ? p[0] : null; }
function dprTagFor(desc, unit) {
  if (/m³|cum/i.test(unit) && /\brcc\b|r\.c\.c|concrete m?\d/i.test(desc) && !/pcc|p\.c\.c/i.test(desc)) return ['RCC', 'A050'];
  if (/m³|cum/i.test(unit) && /masonry|block|brick/i.test(desc)) return ['MAS', 'A060'];
  if (/rm|rmt/i.test(unit) && /conduit|wiring|electric/i.test(desc)) return ['CON', 'A070'];
  if (/m²|sqm/i.test(unit) && /plaster/i.test(desc)) return ['PLA', 'A080'];
  return ['', ''];
}
const shortName = d => { let s = String(d).replace(/\s+/g, ' ').trim(); if (s.length > 64) { const c = s.slice(0, 64); s = c.slice(0, Math.max(c.lastIndexOf(' '), 40)) + '…'; } return s; };

/* items: [{no, desc, unit, qty, rate, ph?, name?}] */
function buildQuoteWbs(t, items, how, notes) {
  tplTiming(t); const tGroups = t.els.filter(x => !x[2]).map(([c, n]) => ({ c, n, ph: groupPhase(n) }));
  const tWin = gc => { const ch = t.els.filter(x => x[2] && String(x[0]).split('.')[0] === String(gc)); if (!ch.length) return null; const s = Math.min(...ch.map(x => +x[6])), f = Math.max(...ch.map(x => +x[6] + +x[7])); return [s / t.days, Math.min(1, f / t.days)]; };
  const tEl = n => t.els.find(x => x[2] === 'LS' && x[1] === n);
  const tLS = ph => { const gs = tGroups.filter(g => g.ph === ph).map(g => g.c); return t.els.filter(x => x[2] === 'LS' && gs.includes(String(x[0]).split('.')[0])).map(x => x[1]); };
  const by = {}; items.forEach(i => { const ph = PH_KEYS.includes(i.ph) ? i.ph : classifyItem(i.desc); (by[ph] = by[ph] || []).push(i); });
  const total = items.reduce((s, i) => s + (+i.qty || 0) * (+i.rate || 0), 0) || 1;
  const els = []; let g = 0; const used = new Set();
  PHASES.forEach(([ph, canon]) => {
    const boq = by[ph] || []; const tg = tGroups.find(x => x.ph === ph);
    let ls = ph === 'PRE' ? (tLS('PRE').length ? tLS('PRE') : ['Mobilization & site setup', 'GFC drawings & approvals']) : ph === 'HAND' ? (tLS('HAND').length ? tLS('HAND') : ['Testing & commissioning', 'Snagging & handover file']) : [];
    if (!boq.length && !ls.length) return;
    g++; if (tg) used.add(tg.c);
    els.push({ c: String(g), n: tg ? tg.n : canon, lvl: 1, resp: '', ph, win: tg ? tWin(tg.c) : null });
    let k = 0;
    ls.forEach(n => { const te = tEl(n); els.push({ c: g + '.' + (++k), n, lvl: 2, u: 'LS', qty: 1, w: 0.5, tag: '', dpr: '', pc0: 0, done0: 0, src: 'template', tsd: te ? te[6] : undefined, tdur: te ? te[7] : undefined }); });
    boq.forEach(i => {
      const amt = (+i.qty || 0) * (+i.rate || 0); const [tag, dpr] = dprTagFor(i.desc, i.unit); const ls_ = /^ls$|lump/i.test(i.unit);
      els.push({ c: g + '.' + (++k), n: i.name || shortName(i.desc), full: i.desc, lvl: 2, u: ls_ ? 'LS' : i.unit, qty: ls_ ? 1 : +i.qty, w: Math.max(0.1, +(amt / total * 100).toFixed(2)), tag, dpr, pc0: 0, done0: 0, boq: i.no, rate: ls_ ? amt : +i.rate, amt, src: 'boq' });
    });
  });
  const excluded = t.els.filter(x => x[2] && x[2] !== 'LS').filter(x => { const gc = String(x[0]).split('.')[0]; const gg = tGroups.find(y => y.c === gc); return !gg || !gg.ph || !(by[gg.ph] || []).length; }).map(x => x[1]);
  return { tid: t.id, tname: t.name, ver: t.ver, scale: 1, on: TODAY, by: PEOPLE[S.role], els, tdays: t.days, src: 'quote', how: how || 'Rules', notes: notes || [], excluded, total };
}
function templateFit(t, items) {
  const l2 = t.els.filter(x => x[2] && x[2] !== 'LS').map(x => ({ c: x[0], n: x[1], u: x[2] }));
  let m = 0; items.forEach(i => { const c = mapWbs(i.desc, l2); const el = l2.find(x => x.c === c); if (el && normUnit(el.u) === normUnit(i.unit)) m++; });
  return { m, n: items.length };
}
function quoteItems(q) { return q.items.filter(i => +i.qty > 0).map(i => ({ no: i.no, desc: i.desc, unit: i.unit, qty: +i.qty, rate: Math.round(qNetRate(q, i)) })); }
function contractItemsOf(pid) { return (S.contracts[pid] ? S.contracts[pid].items : []).map(i => ({ no: i.no, desc: i.desc, unit: i.unit, qty: +i.qty, rate: +i.rate })); }

/* proposal state for an enquiry before the project is created */
function cpState(q) {
  const k = enqKey(q); S.cpf = S.cpf || {}; const f = S.cpf[k] = S.cpf[k] || {};
  if (!f.tid) f.tid = /PEB|warehouse|shed|cold/i.test(q.work) ? 'T-IND' : /interior|fit-out/i.test(q.work) ? 'T-FIT' : /tower|residen|apartment/i.test(q.work) ? 'T-RES' : 'T-INST';
  if (!f.method) f.method = 'quote'; if (!f.size) f.size = 40000; if (!f.start) f.start = addDays(TODAY, 14); if (!f.end) f.end = addDays(TODAY, 240);
  const t = S.wbsT.find(x => x.id === f.tid) || S.wbsT[0];
  if (!f.prop || f.prop.tid !== t.id) f.prop = buildQuoteWbs(t, quoteItems(q), 'Rules');
  return { k, f, t };
}
const WBSQ_AI = {};
async function aiWbs(src, t, items, done) {
  const st = WBSQ_AI[src] = { busy: true, err: null }; rerender();
  let sm = null; try { sm = await aiSampler(); } catch (x) { sm = null; }
  if (!sm) { st.busy = false; st.err = 'AI is not available in this view — the WBS below was prepared by the built-in rules.'; rerender(); return; }
  const groups = t.els.filter(x => !x[2]).map(([c, n]) => `${c} ${n}`).join('; ');
  const prompt = `You are a planning engineer at an Indian construction contractor. Build the work breakdown structure (WBS) for a project from its finalised, priced quotation, following the structure of the company's WBS template.

WBS template "${t.name}" level-1 groups: ${groups}.
Allowed phase keys (put every BOQ item in exactly one): ${PHASES.map(p => p[0] + ' = ' + p[1]).join('; ')}.

Quoted BOQ items (no | description | unit | qty | rate ₹):
${items.map(i => `${i.no} | ${i.desc} | ${i.unit} | ${i.qty} | ${i.rate}`).join('\n')}

Rules: keep every BOQ item as its own WBS element (quantities and rates stay as quoted — do not change them). Give each a short site-friendly element name (max 60 characters) that keeps the key spec (grade, thickness, size). Put foundations/footings/pedestals/plinth in SUB, frame/slabs/steel/PEB in SUP, services in MEP, floors/doors/paint/ceilings/glazing/waterproofing in FIN, site-wide items in EXT. Use OTH only if nothing fits.
Reply with JSON only: {"items":[{"no":"<BOQ no>","phase":"<key>","name":"<element name>"}],"notes":["<up to 4 short observations, e.g. scope in the template that is not in the quotation>"]}`;
  try {
    const r = await sm.json(prompt, { modelTier: 'default' });
    const map = {}; (r && r.items || []).forEach(x => { if (x && x.no != null) map[String(x.no)] = x; });
    const merged = items.map(i => { const a = map[String(i.no)]; return { ...i, ph: a && PH_KEYS.includes(a.phase) ? a.phase : undefined, name: a && a.name ? String(a.name).slice(0, 70) : undefined }; });
    done(buildQuoteWbs(t, merged, 'AI', (r && Array.isArray(r.notes) ? r.notes : []).map(String).slice(0, 4)));
    st.busy = false;
  } catch (x) { st.busy = false; st.err = (AI_ERR[x && x.code] || 'The AI could not prepare the WBS (' + ((x && x.code) || 'error') + ').') + ' The rules-based WBS is shown instead.'; }
  rerender();
}

/* preview table */
function wbsPreview(prop) {
  const l2 = prop.els.filter(x => x.lvl === 2); const amt = l2.reduce((s, x) => s + (x.amt || 0), 0);
  const gAmt = c => l2.filter(x => x.c.split('.')[0] === c).reduce((s, x) => s + (x.amt || 0), 0);
  return table([
    { t: 'Code', f: x => x.lvl === 1 ? `<b class="code" style="color:var(--sec)">${x.c}</b>` : `<span class="code" style="padding-left:12px">${x.c}</span>` },
    { t: 'WBS element', f: x => x.lvl === 1 ? `<b>${e(x.n)}</b>` : `<span style="padding-left:12px">${e(x.n)}</span>${x.src === 'template' ? ' <span class="pill">from template</span>' : ''}` },
    { t: 'BOQ item', f: x => x.boq ? `<span class="code">${e(x.boq)}</span>` : '' },
    { t: 'Qty', num: 1, f: x => x.lvl === 2 ? (x.u === 'LS' ? 'LS' : (+x.qty).toLocaleString('en-IN') + ' ' + e(x.u)) : '' },
    { t: 'Rate', num: 1, f: x => x.rate && x.u !== 'LS' ? inrFull(x.rate) : '' },
    { t: 'Amount', num: 1, f: x => x.lvl === 1 ? `<b>${gAmt(x.c) ? inr(gAmt(x.c)) : ''}</b>` : x.amt ? inr(x.amt) : '' },
    { t: 'Weight', num: 1, f: x => x.lvl === 1 ? `<b>${l2.filter(y => y.c.split('.')[0] === x.c).reduce((s, y) => s + y.w, 0).toFixed(1)}</b>` : x.w },
    { t: 'DPR link', f: x => x.tag ? pill(x.tag, 'info') : '' },
  ], prop.els) + `<div class="spread" style="padding:10px 16px"><span class="sm">Total in WBS <b>${inr(amt)}</b></span><span class="sm muted">Weights = each item's share of the quotation value; template LS steps carry 0.5</span></div>`;
}

/* create-project card on the enquiry's "Project & WBS link" tab */
function createProjCard(q) {
  const { k, f, t } = cpState(q); const items = quoteItems(q); const fit = templateFit(t, items); const val = items.reduce((s, i) => s + i.qty * i.rate, 0);
  const ai = WBSQ_AI['E' + k] || {}; const prop = f.prop; const good = fit.m / (fit.n || 1) >= 0.7;
  return card('Create the project from the finalised quotation', `<div class="stack">
    ${rule(`Quotation <b>${e(q.quote || '')}</b> · ${items.length} BOQ items · <b>${inr(val)}</b> after ${q.disc || 0}% discount. The project WBS is built from these quantities, rates and amounts, in the structure of the chosen WBS template; every BOQ item becomes its own WBS element, so DPR progress bills exactly against the quotation.`)}
    <div class="form"><div class="f w"><label for="cp-name">Project name</label><input id="cp-name" value="${e(f.name ?? q.pname ?? '')}" data-cpf="${k}|name" placeholder="Name of the project or site, e.g. Sai Hospital – New Wing" maxlength="120"><span class="hint">Shown in every project list (DPR, site diary, reports) — the work description stays as the scope.</span></div><div class="f"><label for="cp-tpl">WBS template (structure)</label><select id="cp-tpl" data-cpf="${k}|tid">${S.wbsT.map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${e(x.name)}</option>`).join('')}</select></div>
      <div class="f"><label for="cp-method">How to build the WBS</label><select id="cp-method" data-cpf="${k}|method"><option value="quote" ${f.method === 'quote' ? 'selected' : ''}>From the quotation, in the template structure (recommended)</option><option value="template" ${f.method === 'template' ? 'selected' : ''}>Template as-is, scaled by size; BOQ auto-linked</option></select></div>
      <div class="f"><label for="cp-size">Project size (sq ft)</label><input id="cp-size" type="number" value="${f.size}" data-cpf="${k}|size"></div>
      <div class="f"><label for="cp-start">Planned start</label><input id="cp-start" type="date" value="${f.start}" data-cpf="${k}|start"></div>
      <div class="f"><label for="cp-end">Contract completion</label><input id="cp-end" type="date" value="${f.end}" data-cpf="${k}|end"></div></div>
    <div class="signoff ${good ? 'ok' : 'wait'}"><div><span class="code">TEMPLATE FIT</span><div class="sm"><b>${fit.m} of ${fit.n}</b> quoted items match an element of “${e(t.name)}”. ${good ? 'Good fit.' : 'The template does not match the quotation well — prepare the WBS from the quotation (AI recommended).'}</div></div><div class="row"><button class="btn ${good ? '' : 'pri'}" data-act="wbsqAi" data-k="${k}" ${ai.busy ? 'disabled' : ''}>${ai.busy ? 'Preparing…' : '✨ Prepare WBS with AI'}</button><button class="btn" data-act="wbsqRules" data-k="${k}">Rebuild with rules</button></div></div>
    ${ai.err ? `<div class="retnote">${e(ai.err)}</div>` : ''}
  </div>`, '', true) +
    (f.method === 'quote' ? card(`Proposed project WBS — ${prop.how === 'AI' ? '✨ prepared by AI' : 'prepared by rules'} in “${e(t.name)}” structure`, (prop.notes.length ? `<div style="padding:10px 16px">${prop.notes.map(n => `<div class="sm">• ${e(n)}</div>`).join('')}</div>` : '') + wbsPreview(prop, f.start, f.end, 'Q:' + k) + (prop.excluded.length ? `<div class="sm muted" style="padding:0 16px 12px">Template elements not in the quotation (left out): ${prop.excluded.map(e).join(', ')}.</div>` : ''), `<button class="btn pri" data-act="createProj" data-k="${k}">Create project with this WBS →</button>`, true)
      : (() => { if (!f.tprop || f.tprop.tid !== t.id || f.tprop.size !== f.size) { f.tprop = wbsBuild(t, 'TMP', (+f.size || t.basis) / t.basis, {}); f.tprop.size = f.size; } return card(`Proposed project WBS — template “${e(t.name)}” scaled to ${(+f.size).toLocaleString('en-IN')} sq ft`, `<div class="sm muted" style="padding:10px 16px">Template quantities scaled by size; each quoted BOQ item is auto-linked to the nearest element after creation. Set the planned start, end or days of any element now — they become the baseline.</div>` + wbsPreview(f.tprop, f.start, f.end, 'T:' + k), `<button class="btn pri" data-act="createProj" data-k="${k}">Create project with this WBS →</button>`, true); })());
}

/* rebuild an existing project's WBS from its contract (quotation) items */
function rebuildCard(p) {
  const w = S.wbs[p.id]; const c = S.contracts[p.id]; if (!w || !c || w.src === 'quote' || !c.items.length) return '';
  const linked = c.items.filter(i => i.wbs).length; const qty = w.els.filter(x => x.lvl === 2 && x.u !== 'LS').length;
  return `<div class="signoff wait"><div><span class="code">WBS NOT BUILT FROM THE QUOTATION</span><div class="sm">This WBS comes from template quantities (${qty} elements); the contract has <b>${c.items.length} quoted BOQ items worth ${inr(c.items.reduce((s, i) => s + i.qty * i.rate, 0))}</b>, ${linked} of them loosely linked. Rebuild so each quoted item becomes a WBS element with its quantity, rate and amount.</div></div><div class="row"><button class="btn pri" data-act="wbsqRebuild" data-pid="${p.id}">Rebuild WBS from quotation →</button></div></div>`;
}
function applyQuoteWbs(pid, prop, reason) {
  const p = P(pid); const c = S.contracts[pid]; const old = S.wbs[pid];
  const remap = {}; if (old && c) c.items.forEach(i => { const ne = prop.els.find(x => x.boq === i.no); if (i.wbs && ne && !remap[i.wbs]) remap[i.wbs] = ne.c; });
  S.wbs[pid] = JSON.parse(JSON.stringify({ ...prop, on: TODAY, by: PEOPLE[S.role] }));
  datesGeneric(S, p);
  if (c) c.items.forEach(i => { const ne = S.wbs[pid].els.find(x => x.boq === i.no); i.wbs = ne ? ne.c : ''; });
  let moved = 0; S.dprs.filter(d => d.pid === pid).forEach(d => d.acts.forEach(a => { if (a.wbs && remap[a.wbs]) { a.wbs = remap[a.wbs]; moved++; } }));
  p.act = Math.round(wbsPct(S, pid));
  S.wbsLog.unshift({ at: TODAY + ' ' + nowHM(), pid, c: '', type: 'Assigned', what: `WBS built from quotation ${c ? c.quoteNo : ''} (${prop.how}) in ${prop.tid} structure — ${prop.els.filter(x => x.boq).length} BOQ items, ${inr(prop.total)}${moved ? '; ' + moved + ' DPR entries re-pointed' : ''}`, by: PEOPLE[S.role], reason: reason || '' });
  return moved;
}

/* events */
document.addEventListener('change', ev => {
  const t = ev.target; if (!t.dataset || !t.dataset.cpf) return; const [k, fld] = t.dataset.cpf.split('|'); S.cpf = S.cpf || {}; const f = S.cpf[k] = S.cpf[k] || {};
  f[fld] = t.type === 'number' ? +t.value : t.value; if (fld === 'tid') f.prop = null; save(); if (fld === 'tid' || fld === 'method') later();
});
const ACT8 = {
  wbsqAi: d => { const q = enqByKey(d.k); const { f, t } = cpState(q); aiWbs('E' + d.k, t, quoteItems(q), prop => { f.prop = prop; save(); }); },
  wbsqRules: d => { const q = enqByKey(d.k); const { f, t } = cpState(q); f.prop = buildQuoteWbs(t, quoteItems(q), 'Rules'); WBSQ_AI['E' + d.k] = {}; toast('WBS rebuilt from the quotation'); rerender(); },
  createProj: d => {
    const q = enqByKey(d.k); const { f } = cpState(q);
    if (!canMake('Project Planning Head')) { S.role = 'Project Planning Head'; toast('Acting as Project Planning Head'); }
    const nmEl = document.getElementById('cp-name'); const nm = String((nmEl ? nmEl.value : f.name) || '').trim(); if (!nm) { toast('Enter the project name first'); if (nmEl) nmEl.focus(); return; }
    const qi = quoteItems(q); ACT4.createProj(d); const pid = q.pid; if (!pid) return;
    P(pid).name = nm; P(pid).short = nm.slice(0, 40); q.pname = nm;
    const ct = S.contracts[pid]; if (ct) { ct.items.forEach((it, n) => { if (qi[n]) it.no = qi[n].no; }); ct.value = Math.round(ct.items.reduce((s, i) => s + i.qty * i.rate, 0)); P(pid).value = ct.value; }
    if (f.method !== 'quote' && f.tprop) { const w = S.wbs[pid]; w.els.forEach(x => { const y = f.tprop.els.find(z => z.c === x.c); if (y && y.ts) Object.assign(x, { ts: y.ts, tf: y.tf, rs: y.ts, rf: y.tf, ds: y.ds, dd: y.dd, pred: y.pred, man: y.man, basis: y.basis, revs: [] }); }); w.planOn = TODAY + ' ' + nowHM(); }
    if (f.method === 'quote') { applyQuoteWbs(pid, f.prop, 'Created from ' + q.id); elog(q, `Project WBS built from the quotation (${f.prop.how}): ${f.prop.els.filter(x => x.boq).length} BOQ items as WBS elements, ${inr(f.prop.total)}`); toast(P(pid).code + ' created — WBS carries the quoted quantities, rates and amounts'); }
    rerender();
  },
  wbsqRebuild: d => {
    const p = P(d.pid); const w = S.wbs[p.id]; const nD = S.dprs.filter(x => x.pid === p.id).length; const items = contractItemsOf(p.id);
    const t = S.wbsT.find(x => x.id === w.tid) || S.wbsT[0]; const st = WBSQ_AI['P' + p.id] = WBSQ_AI['P' + p.id] || {}; st.prop = st.prop && st.prop.tid === t.id ? st.prop : buildQuoteWbs(t, items, 'Rules');
    modal('Rebuild WBS from the quotation · ' + e(p.short), rule(`Each of the <b>${items.length}</b> quoted BOQ items becomes a WBS element with its quantity, rate and amount, grouped in the “${e(t.name)}” structure. Weights follow the amounts.${nD ? ` <b>${nD} DPR(s)</b> already exist — entries are re-pointed to the matching new element where the BOQ link allows; review the WBS after rebuilding.` : ''} The change is logged.`) + `<div style="max-height:46vh;overflow:auto">${wbsPreview(st.prop, p.start, p.end)}</div>`, () => { applyQuoteWbs(p.id, st.prop, 'Rebuilt from quotation'); toast('WBS rebuilt from the quotation'); }, 'Rebuild WBS');
  },
};

/* hook into the enquiry tab and the Project WBS page */
const _enqTabBodyQ = enqTabBody;
enqTabBody = function (q, tab, lock) { if (tab === 'contract' && q.won && !q.pid) return createProjCard(q); return _enqTabBodyQ(q, tab, lock); };
const _vWbsQ = V.wbs;
V.wbs = () => { const s = _vWbsQ(); const p = P(S.pf); if (!p) return s; const rb = rebuildCard(p); const i = s.indexOf('<div class="kpis">'); return rb && i > 0 ? s.slice(0, i) + rb + s.slice(i) : s; };
