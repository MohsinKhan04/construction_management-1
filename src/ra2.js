/* ================= Rate analysis engine (chart protocol) ================= */
function anCalc(a) {
  if (!a) return null;
  const rot = Math.max(1, +a.rot || 1);
  const mat = (a.mat || []).map(l => { const rr = l.gst ? (+l.r || 0) / 1.18 : (+l.r || 0); return { ...l, rr, amt: (+l.q || 0) * rr / (l.form ? rot : 1) }; });
  const matSub = mat.reduce((s, l) => s + l.amt, 0);
  const base = mat.filter(l => !l.form).reduce((s, l) => s + l.amt, 0); // wastage base: material cost without shuttering / formwork
  const stg = matSub * (+a.stg || 0) / 100;
  const wst = base * (+a.w || 0) / 100;
  const M = matSub + stg + wst;
  const lab = (a.lab || []).map(l => { const rr = l.pctM != null && l.pctM !== '' ? M * (+l.pctM) / 100 : (+l.r || 0); return { ...l, rr, amt: (+l.q || 0) * rr }; });
  const labSub = lab.reduce((s, l) => s + l.amt, 0);
  const lift = labSub * (+a.lift || 0) / 100, pf = (labSub + lift) * (+a.pf || 0) / 100, L = labSub + lift + pf;
  const oth = (a.oth || []).map(l => { const rr = l.gst ? (+l.r || 0) / 1.18 : (+l.r || 0); return { ...l, rr, amt: (+l.q || 0) * rr }; });
  const O = oth.reduce((s, l) => s + l.amt, 0);
  const adm = (M + L) * (+a.adm || 0) / 100;
  const cost = M + L + O + adm, profit = cost * (+a.profit || 0) / 100;
  return { rot, mat, matSub, base, stg, wst, M, lab, labSub, lift, pf, L, oth, O, adm, cost, profit, rate: cost + profit };
}
function geoFactor(g) { if (!g) return null; const L = +g.L || 0, W = +g.W || 0, D = +g.D || 0; const v = L * W * D; if (!v) return null; return g.shape === 'slab' ? (L * W) / v : g.shape === 'beam' ? ((2 * D + W) * L) / v : (2 * (L + W) * D) / v; }
function levelRules(a, rp) {
  const lvl = +a.level || 0; const lift = (rp.liftPer || 10) * Math.floor(lvl / (rp.step || 3));
  const hasForm = (a.mat || []).some(l => l.form); let stg = 0;
  if (hasForm) { const b = (rp.stgBands || []).find(x => lvl <= x[0]); stg = b ? b[1] : 0; }
  return { lift, stg, hasForm };
}
const libOf = code => (S.rateLib || []).find(l => l.code === code);
function cloneAn(a) { return JSON.parse(JSON.stringify(a)); }
function customAn(unit, mat, lab, level, lift, rp) { return { unit, level: level || 0, lib: '', mat: [{ d: 'Material (basic rate, ex-GST)', u: unit, q: 1, r: mat || 0, gst: false, base: 1 }], wOn: 'all', w: rp.wastage, stg: 0, rot: rp.rot || 1, lab: [{ d: 'Labour cost', u: unit, q: 1, r: lab || 0 }], lift: lift ? (rp.liftPer * Math.floor((level || 0) / rp.step)) : 0, pf: rp.pf, oth: [], adm: 0, profit: rp.profit, geo: null }; }
function guessLib(desc, unit) {
  const d = desc.toLowerCase(); const R = [[/hard|murum.*excav|excav.*murum/, 'L02'], [/excavat|earthwork/, 'L01'], [/murum.*fill|back ?fill.*murum/, 'L05'], [/soil.*fill/, 'L04'], [/soling|gsb|rubble/, 'L03'], [/pcc|m ?-?10/, 'L06'], [/trimix|plinth slab/, 'L08'], [/lintel|chajja/, 'L09'], [/grout|gp2/, 'L10'], [/footing|foundation|raft|pedestal/, 'L11'], [/column/, 'L12'], [/grade beam|plinth beam/, 'L17'], [/tie beam/, 'L18'], [/parabol/, 'L20'], [/slab|rcc|frame|beam/, 'L19'], [/reinforce|tmt|steel bar|rebar/, 'L22'], [/external plaster/, 'L28'], [/plaster/, 'L27'], [/solid.*block|concrete block|aac|block masonry|block work/, 'L29'], [/fly.?ash/, 'L30'], [/100 ?mm|4"|half brick/, 'L32'], [/brick/, 'L31']];
  const hit = R.find(([re]) => re.test(d)); return hit ? hit[1] : '';
}
function seedRA(S) {
  S.rateLib = JSON.parse(JSON.stringify(RATE_LIB));
  S.rateP = { ...RATE_DEFAULT };
  const rp = S.rateP; const L = code => cloneAn(S.rateLib.find(l => l.code === code).an);
  S.enquiries.forEach(q => { q.rp = { ...rp }; });
  const map034 = { '1.01': 'L01', '1.02': 'L06', '2.01': 'L11', '2.02': 'L22' };
  const map031 = { '2': 'L19', '3': 'L23', '4': 'L29', '5': 'L28' };
  const setLvl = (a, lvl) => { a.level = lvl; const r = levelRules(a, rp); a.lift = r.lift; if (r.hasForm) a.stg = r.stg; return a; };
  S.enquiries.forEach(q => (q.items || []).forEach(i => {
    if (q.id === 'ENQ/26-27/034') i.an = map034[i.no] ? L(map034[i.no]) : customAn(i.unit, i.mat, i.lab, i.h, i.lift, rp);
    else if (q.id === 'ENQ/26-27/031') i.an = map031[i.no] ? setLvl(L(map031[i.no]), i.no === '2' || i.no === '3' ? 6 : i.no === '4' ? 3 : 0) : customAn(i.unit, i.mat, i.lab, i.h, i.lift, rp);
    else if (q.id === 'ENQ/26-27/025') i.an = customAn(i.unit, i.mat, i.lab, 0, false, rp);
    else i.an = null;
    if (i.an) i.an.unit = i.unit;
  }));
}
function raRow(q, it) { const c = it && it.an ? anCalc(it.an) : null; return c ? { cost: c.cost, rate: Math.round(c.rate), M: c.M, L: c.L, O: c.O, profit: +it.an.profit || 0 } : { cost: 0, rate: 0, M: 0, L: 0, O: 0, profit: 0 }; }
function getAn(ctx) { const p = ctx.split(':'); if (p[0] === 'L') { const l = libOf(p[1]); return l && l.an; } const q = enqByKey(p[1]); return q && q.items[+p[2]] && q.items[+p[2]].an; }

/* ---------- analysis sheet editor (chart layout) ---------- */
function sheetEditor(a, ctx, ed, title, rp, extra) {
  const c = anCalc(a); const n = v => inrFull2(v); let sr = 0;
  const I = (path, val, w, type = 'number', step = 'any') => ed ? `<input type="${type}" ${type === 'number' ? `step="${step}"` : ''} value="${e(val ?? '')}" data-an="${ctx}~${path}" style="width:${w}px" aria-label="${e(path)}">` : `<span>${e(type === 'number' && val !== '' && val != null ? (+val).toLocaleString('en-IN', { maximumFractionDigits: 4 }) : (val ?? ''))}</span>`;
  const U = (path, val) => ed ? `<select data-an="${ctx}~${path}" aria-label="Unit">${unitOpts(val)}</select>` : `<span>${e(val || '')}</span>`;
  const cq = ctxQ(ctx); const mlink = l => { if (!l.m || !rmOf(l.m)) return ''; const m = rmOf(l.m), er = rmRateQ(m, cq), pj = rmHasQ(l.m, cq); return `<div class="sm muted">Basic rate ${e(l.m)} · ${e(m.name)}${pj ? ' · <b>project rate</b>' : ''}${Math.abs((+l.r || 0) - er) > 0.005 ? ` <span class="pill warn">${pj ? 'project' : 'master'} ${inrFull2(er)}</span>` : ''}</div>`; };
  const line = (list, l, i, amt) => `<tr><td>${++sr}</td><td>${I(list + '.' + i + '.d', l.d, 230, 'text')}${mlink(l)}${list === 'mat' ? (ed ? `<label class="sm muted" style="display:block"><input type="checkbox" ${l.form ? 'checked' : ''} data-an="${ctx}~mat.${i}.form"> Shuttering / formwork (÷ rotations, no wastage)</label>` : l.form ? '<div class="sm muted">Shuttering / formwork</div>' : '') : ''}</td><td>${U(list + '.' + i + '.u', l.u)}</td><td class="num">${I(list + '.' + i + '.q', l.q, 74)}</td><td class="num">${list === 'lab' && l.pctM != null && l.pctM !== '' ? `${I(list + '.' + i + '.pctM', l.pctM, 48)}% of M <div class="sm muted">${n(c.M * l.pctM / 100)}</div>` : I(list + '.' + i + '.r', l.r, 92)}${list !== 'lab' ? `<label class="sm muted" style="display:block">${ed ? `<input type="checkbox" ${l.gst ? 'checked' : ''} data-an="${ctx}~${list}.${i}.gst">` : ''} ${l.gst || ed ? 'incl. GST ÷1.18' : ''}</label>` : ''}${l.gst ? `<div class="sm muted">basic ${n(l.r / 1.18)}</div>` : ''}</td><td class="num">${n(amt)}${l.form ? `<div class="sm muted">÷ ${c.rot} rotation${c.rot > 1 ? 's' : ''}</div>` : ''}</td><td>${ed ? `<button class="x" style="font-size:16px" data-act="anDel" data-ctx="${ctx}" data-l="${list}" data-i="${i}" aria-label="Remove line">×</button>` : ''}</td></tr>`;
  const tot = (label, v, cls = '') => `<tr class="${cls}"><td></td><td colspan="4">${label}</td><td class="num"><b>${n(v)}</b></td><td></td></tr>`;
  const pctRow = (label, path, val, amt, extraHtml = '') => `<tr><td></td><td colspan="4">${label} ${I(path, val, 54, 'number', '0.5')}% ${extraHtml}</td><td class="num">${n(amt)}</td><td></td></tr>`;
  const add = list => ed ? `<tr><td></td><td colspan="6"><button class="btn sm" data-act="anAdd" data-ctx="${ctx}" data-l="${list}">+ ${list === 'mat' ? 'Material' : list === 'lab' ? 'Labour' : 'Sub-contract'} line</button>${list === 'lab' ? ` <button class="btn sm" data-act="anAddPct" data-ctx="${ctx}">+ Labour as % of material</button>` : ''}</td></tr>` : '';
  const rules = levelRules(a, rp); const g = a.geo; const gf = geoFactor(g);
  const rotRow = (a.mat || []).some(l => l.form) ? `<div class="geo"><b class="sm">♻ Shuttering rotations</b> <span class="sm">Number of times the shuttering is used: ${I('rot', a.rot || 1, 60, 'number', '1')} — the formwork cost above is divided by this number (${c.rot} → ${n(c.mat.filter(l => l.form).reduce((s2, l) => s2 + l.amt, 0))} per ${e(a.unit || 'unit')}).</span></div>` : '';
  const geo = (a.mat || []).some(l => l.form) ? `<div class="geo"><b class="sm">📐 Formwork per cum from member size</b><div class="row" style="gap:6px;margin-top:4px">${ed ? `<select data-an="${ctx}~geo.shape" aria-label="Member shape"><option value="sides" ${(!g || g.shape === 'sides') ? 'selected' : ''}>Footing / column / edge – 2(L+W)×D</option><option value="slab" ${g && g.shape === 'slab' ? 'selected' : ''}>Slab soffit – L×W</option><option value="beam" ${g && g.shape === 'beam' ? 'selected' : ''}>Beam – (2D+W)×L</option></select>` : ''}L ${I('geo.L', g && g.L, 58)} W ${I('geo.W', g && g.W, 58)} D ${I('geo.D', g && g.D, 58)} m → <b>${gf ? gf.toFixed(4) : '—'} sqm/cum</b>${ed && gf ? ` <button class="btn sm" data-act="anGeo" data-ctx="${ctx}">Use for formwork qty</button>` : ''}</div></div>` : '';
  return `<div class="sheethead"><div class="row" style="gap:14px"><span>Unit ${ed ? `<select data-an="${ctx}~unit" aria-label="Unit of the analysis">${unitOpts(a.unit)}</select>` : `<b>${e(a.unit || '')}</b>`}</span><span>Level / height ${I('level', a.level, 60, 'number', '0.1')} m</span><span class="sm muted">Level rules → lift ${rules.lift}%${rules.hasForm ? ', staging ' + rules.stg + '%' : ''}</span>${ed ? `<button class="btn sm" data-act="anLevel" data-ctx="${ctx}">Apply level rules</button>` : ''}</div>${extra || ''}</div>${geo}${rotRow}
  <div class="tbl"><table class="anl"><thead><tr><th>Sr</th><th>Description of item</th><th>Unit</th><th class="num">Qty</th><th class="num">Rate ₹</th><th class="num">Amount ₹</th><th></th></tr></thead><tbody>
  <tr class="sec"><td colspan="7">A. MATERIAL</td></tr>${(a.mat || []).map((l, i) => line('mat', l, i, c.mat[i].amt)).join('')}${add('mat')}
  ${tot('Sub total', c.matSub)}${pctRow('Add staging charges', 'stg', a.stg, c.stg, '<span class="sm muted">on material sub total</span>')}
  <tr><td></td><td colspan="4">Add wastage ${I('w', a.w, 54, 'number', '0.5')}% <span class="sm muted">on material cost ${n(c.base)} (shuttering / formwork excluded)</span></td><td class="num">${n(c.wst)}</td><td></td></tr>
  ${tot('Total amount (M)', c.M, 'subt')}
  <tr class="sec"><td colspan="7">B. LABOUR</td></tr>${(a.lab || []).map((l, i) => line('lab', l, i, c.lab[i].amt)).join('')}${add('lab')}
  ${tot('Labour sub total', c.labSub)}${pctRow('Add lift charges', 'lift', a.lift, c.lift, '<span class="sm muted">on labour</span>')}${pctRow('Add PF / ESIC charges', 'pf', a.pf, c.pf, '<span class="sm muted">on labour incl. lift</span>')}
  ${tot('Total amount (L)', c.L, 'subt')}
  <tr class="sec"><td colspan="7">C. SUB-CONTRACT / ALL-IN ITEMS <span class="muted" style="text-transform:none;letter-spacing:0;font-weight:400">no wastage or PF</span></td></tr>${(a.oth || []).map((l, i) => line('oth', l, i, c.oth[i].amt)).join('')}${add('oth')}
  ${pctRow('Add admin / overheads', 'adm', a.adm, c.adm, '<span class="sm muted">on (M + L)</span>')}
  ${tot('Sub total (M + L + C) — cost per ' + e(a.unit || 'unit'), c.cost, 'subt')}${pctRow('Add contractor profit', 'profit', a.profit, c.profit)}
  <tr class="net"><td></td><td colspan="4">Net rate per ${e(a.unit || 'unit')} in ₹</td><td class="num">${n(c.rate)}</td><td></td></tr></tbody></table></div>`;
}
const inrFull2 = v => '₹' + (+v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- enquiry rate-analysis tab ---------- */
function rateTab(q, lock) {
  const k = enqKey(q); const rp = q.rp; const ed = !(q.stg >= 7 || q.quoteAppr || q.rateAppr || enqPend(q, 'rates')) && canEditCom();
  const open = (S.raOpen || {})[k]; const it = open != null ? q.items[open] : null;
  const P_ = (f, l, h) => `<div class="f"><label for="rp-${k}-${f}">${l}</label>${ed ? `<input id="rp-${k}-${f}" type="number" step="${f === 'rot' ? 1 : 0.5}" min="${f === 'rot' ? 1 : 0}" value="${rp[f] ?? (f === 'rot' ? 1 : '')}" data-rq="${k}|${f}">` : `<b>${rp[f] ?? (f === 'rot' ? 1 : '')}</b>`}<span class="hint">${h}</span></div>`;
  const items = q.items; const noAn = items.filter(i => !i.an).length;
  const tot = items.reduce((s, i) => s + (+i.qty || 0) * raRow(q, i).rate, 0), cost = items.reduce((s, i) => s + (+i.qty || 0) * raRow(q, i).cost, 0);
  return (q.stg < 5 ? rule('<b>Rate analysis opens after the BOQ is finalised.</b> You can prepare analyses now; quoting starts at stage 06.') : '') +
    `<div class="kpis">${kpi('BOQ items', items.length, noAn ? noAn + ' without analysis' : 'all analysed', noAn ? 'warn' : 'good')}${kpi('Cost (M + L + C)', inr(cost), 'before profit')}${kpi('Quoted value', inr(tot), 'at net rates')}${kpi('Margin', tot ? pct((tot - cost) / tot * 100, 1) : '—', 'contractor profit share')}</div>` +
    raDiscBanner(q) + card('Rate analysis per BOQ item', boqScroll(table([
      { t: 'Item', f: i => `<b>${e(i.no)}</b>` }, { t: 'Description', f: i => `<span class="sm">${e(i.desc)}</span>` }, { t: 'Unit', k: 'unit' }, { t: 'Qty', num: 1, f: i => (+i.qty).toLocaleString('en-IN') },
      { t: 'Analysis', f: i => ed ? `<select data-anlib="${k}|${items.indexOf(i)}" aria-label="Standard analysis" style="max-width:170px"><option value="">— choose —</option><option value="custom" ${i.an && !i.an.lib ? 'selected' : ''}>Custom</option>${S.rateLib.map(l => `<option value="${l.code}" ${i.an && i.an.lib === l.code ? 'selected' : ''}>${l.code} ${e(l.name.slice(0, 38))}</option>`).join('')}</select>` : (i.an ? (i.an.lib || 'Custom') : '—') },
      { t: 'Level', num: 1, f: i => i.an ? (+i.an.level || 0) + ' m' : '' },
      { t: 'M / unit', num: 1, f: i => i.an ? inrFull(anCalc(i.an).M) : '' }, { t: 'L / unit', num: 1, f: i => i.an ? inrFull(anCalc(i.an).L) : '' }, { t: 'C / unit', num: 1, f: i => i.an && anCalc(i.an).O ? inrFull(anCalc(i.an).O) : '' },
      { t: 'Staging · lift', f: i => i.an ? `<span class="sm">${+i.an.stg || 0}% · ${+i.an.lift || 0}%</span>` : '' },
      { t: 'Profit', num: 1, f: i => i.an ? (+i.an.profit || 0) + '%' : '' },
      { t: 'Net rate', num: 1, f: i => i.an ? `<b>${inrFull(raRow(q, i).rate)}</b>` : pill('No analysis', 'warn') },
      { t: 'Amount', num: 1, f: i => i.an ? `<b>${inr(raRow(q, i).rate * i.qty)}</b>` : '' },
      { t: '', f: i => `<button class="btn sm" data-act="raOpenItem" data-k="${k}" data-i="${items.indexOf(i)}">${i.an ? 'Open sheet' : 'Set up'}</button>` },
    ], items)), `${ed ? `<button class="btn sm" data-act="raAuto" data-k="${k}" title="Standard analyses for unassigned items, then basic rates for every item — this project's own rates first, the company master for the rest">Auto-assign analyses & rates</button>` : ''}<button class="btn sm" data-act="prOpen" data-id="${e(q.id)}" title="Basic rates for this enquiry only">Project rates${Object.keys(q.prates || {}).filter(x => rmHasQ(x, q)).length ? ' (' + Object.keys(q.prates).filter(x => rmHasQ(x, q)).length + ')' : ''}</button><button class="btn sm" data-act="raXls" data-k="${k}">⬇ Download rate analysis (Excel)</button>${!q.rateAppr && !enqPend(q, 'rates') ? `<button class="btn sm pri" data-act="rateSubmit" data-k="${k}">Submit rate analysis for approval →</button>` : ''}`, true) +
    card('Defaults for new analyses (PM – Commercial)', `<div class="form" style="grid-template-columns:repeat(6,minmax(0,1fr))">${P_('rot', 'Shuttering rotations', 'formwork cost ÷ this')}${P_('wastage', 'Wastage %', 'on material, not shuttering')}${P_('pf', 'PF / ESIC % on labour', 'chart standard 8.5%')}${P_('profit', 'Contractor profit %', 'chart standard 20%')}${P_('liftPer', 'Lift % per step', 'on labour')}${P_('step', 'Height step (m)', '10% every 3 m')}</div>
      ${rule(`<b>Protocol (from your rate analysis chart):</b> Material sub total (GST-inclusive prices ÷ 1.18; 1 cum = 35.28 cft; 1 sqm = 10.764 sqft) + staging % on the material sub total for formwork items (≤3 m 0%, ≤6 m 15%, ≤11 m 30%, above 55%) + wastage ${rp.wastage}% on the material cost (shuttering / formwork excluded; shuttering cost is divided by the number of rotations) = <b>M</b>. Labour + lifting charges ${rp.liftPer}% <b>on labour</b> for every ${rp.step} m of height + PF/ESIC ${rp.pf}% = <b>L</b>. Basic rates come from the <a href="#ratelib" data-act="rlTabGo" data-v="master">basic rates master</a>. Sub-contract / all-in items <b>C</b>. (M + L + C) + contractor profit = net rate. Formwork sqm per cum is worked out from member size.`)}`);
}

/* ---------- rate library page ---------- */
V.ratelib = () => {
  const lib = S.rateLib; const ed = canEditCom(); const sel = libOf(S.libOpen);
  const devs = lib.filter(l => l.dev.length);
  return head('Rate analysis library', 'Standard rate analyses rebuilt from your Rate Analysis Chart. Each is calculated with the same protocol; where the chart\'s own formula differs from what its label says, the app follows the label and shows the chart figure beside it.', `<button class="btn" data-act="libXls">⬇ Download library (Excel)</button>`) +
    `<div class="kpis">${kpi('Standard analyses', lib.length, 'from the chart')}${kpi('Match the chart', lib.filter(l => Math.abs(anCalc(l.an).rate - l.chart) < 1).length, 'to the rupee', 'good')}${kpi('Chart sheets to review', devs.length, 'label and formula disagree', 'warn')}${kpi('Used in enquiries', S.enquiries.reduce((s, q) => s + (q.items || []).filter(i => i.an && i.an.lib).length, 0), 'BOQ items')}</div>` +
    rlTabs() + (S.rlTab === 'master' ? rmPage() : S.rlTab === 'proj' ? prPage() : S.rlTab === 'trend' ? rtPage() : '') + (['master', 'proj', 'trend'].includes(S.rlTab) ? '' : (false ? card(`${sel.code} · ${e(sel.name)}`, (sel.dev.length ? `<div class="rule" style="margin:12px 16px 0"><b>Chart review notes:</b><ul class="sm" style="margin:4px 0 0;padding-left:18px">${sel.dev.map(d => `<li>${e(d)}</li>`).join('')}</ul>Chart rate ${inrFull2(sel.chart)} (sheet row ${sel.row}) · app rate ${inrFull2(anCalc(sel.an).rate)}</div>` : `<div class="rule" style="margin:12px 16px 0"><b>Matches the chart</b> — ${inrFull2(sel.chart)} (sheet row ${sel.row}).</div>`) + sheetEditor(sel.an, 'L:' + sel.code, ed, sel.name, S.rateP), `${ed ? `<button class="btn sm" data-act="libReset" data-code="${sel.code}">Reset to chart values</button>` : ''}<button class="btn sm" data-act="libOpen" data-code="">Close</button>`, true) : '') +
    card('Library', table([
      { t: 'Code', f: l => `<b class="code">${l.code}</b>` }, { t: 'Analysis', f: l => `<b>${e(l.name)}</b>` }, { t: 'Unit', k: 'unit' }, { t: 'Level', num: 1, f: l => (+l.an.level || 0) + ' m' },
      { t: 'Staging · lift', f: l => `<span class="sm">${+l.an.stg || 0}% · ${+l.an.lift || 0}%</span>` }, { t: 'Profit', num: 1, f: l => l.an.profit + '%' },
      { t: 'App rate', num: 1, f: l => `<b>${inrFull2(anCalc(l.an).rate)}</b>` }, { t: 'Chart rate', num: 1, f: l => inrFull2(l.chart) },
      { t: 'Difference', num: 1, f: l => { const d = anCalc(l.an).rate - l.chart; return Math.abs(d) < 1 ? pill('Matches', 'good') : `<span style="color:${d > 0 ? 'var(--bad)' : 'var(--good)'}">${d > 0 ? '+' : ''}${inr(d)}</span>`; } },
      { t: 'Chart review', f: l => l.dev.length ? `<span class="pill warn" title="${e(l.dev.join(' · '))}">${l.dev.length} note${l.dev.length > 1 ? 's' : ''}</span>` : '' },
    ], lib, { click: l => `data-act="libOpen" data-code="${l.code}"` }), '<span class="sm muted">Click a row to open its analysis sheet</span>', true));
};

/* ---------- Excel: analysis sheets with live formulas ---------- */
function anSheetAoa(a, title) {
  const c = anCalc(a); const R = []; const push = r => { R.push(r); return R.length; };
  push([title]); push(['Unit: ' + (a.unit || '') + ' · Level: ' + (+a.level || 0) + ' m' + (a.lib ? ' · Standard analysis ' + a.lib : '') + ((a.mat || []).some(l => l.form) ? ' · Shuttering rotations: ' + Math.max(1, +a.rot || 1) : '')]); push([]);
  push(['Sr No', 'Description of item', 'Unit', 'Quantity', 'Rate', 'Amount']);
  push(['', 'A. MATERIAL']);
  const rot = Math.max(1, +a.rot || 1); const mRows = [], wRows = []; (a.mat || []).forEach((l, i) => { const r = R.length + 1; mRows.push(r); if (!l.form) wRows.push(r); push([i + 1, l.d + (l.gst ? ' (₹' + l.r + ' incl. GST)' : '') + (l.form ? ` (shuttering ÷ ${rot} rotation${rot > 1 ? 's' : ''})` : ''), l.u, +l.q || 0, l.gst ? { f: `${+l.r || 0}/1.18` } : (+l.r || 0), { f: l.form ? `D${r}*E${r}/${rot}` : `D${r}*E${r}` }]); });
  const sub = push(['', '', 'Sub total', '', '', { f: mRows.length ? `SUM(F${mRows[0]}:F${mRows[mRows.length - 1]})` : '0' }]);
  const stg = push(['', '', `Add staging charges ${+a.stg || 0}%`, '', '', { f: `F${sub}*${(+a.stg || 0) / 100}` }]);
  const wst = push(['', '', `Add ${+a.w || 0}% wastage on material (shuttering excluded)`, '', '', { f: wRows.length ? `(${wRows.map(r => 'F' + r).join('+')})*${(+a.w || 0) / 100}` : '0' }]);
  const M = push(['', '', 'Total amount (M)', '', '', { f: `F${sub}+F${stg}+F${wst}` }]);
  push(['', 'B. LABOUR']);
  const lRows = []; (a.lab || []).forEach((l, i) => { const r = R.length + 1; lRows.push(r); push([i + 1, l.d, l.u, +l.q || 0, l.pctM != null && l.pctM !== '' ? { f: `F${M}*${l.pctM / 100}` } : (+l.r || 0), { f: `D${r}*E${r}` }]); });
  const ls = push(['', '', 'Labour sub total', '', '', { f: lRows.length ? `SUM(F${lRows[0]}:F${lRows[lRows.length - 1]})` : '0' }]);
  const lift = push(['', '', `Add lift charges ${+a.lift || 0}%`, '', '', { f: `F${ls}*${(+a.lift || 0) / 100}` }]);
  const pf = push(['', '', `Add ${+a.pf || 0}% PF/ESIC charges`, '', '', { f: `(F${ls}+F${lift})*${(+a.pf || 0) / 100}` }]);
  const L = push(['', '', 'Total amount (L)', '', '', { f: `F${ls}+F${lift}+F${pf}` }]);
  push(['', 'C. SUB-CONTRACT / ALL-IN']);
  const oRows = []; (a.oth || []).forEach((l, i) => { const r = R.length + 1; oRows.push(r); push([i + 1, l.d, l.u, +l.q || 0, l.gst ? { f: `${+l.r || 0}/1.18` } : (+l.r || 0), { f: `D${r}*E${r}` }]); });
  const O = push(['', '', 'Total amount (C)', '', '', { f: oRows.length ? `SUM(F${oRows[0]}:F${oRows[oRows.length - 1]})` : '0' }]);
  const adm = push(['', '', `Add admin / overheads ${+a.adm || 0}%`, '', '', { f: `(F${M}+F${L})*${(+a.adm || 0) / 100}` }]);
  const cost = push(['', '', 'Sub total (M+L+C)', '', '', { f: `F${M}+F${L}+F${O}+F${adm}` }]);
  const pr = push(['', '', `Add ${+a.profit || 0}% contractor profit`, '', '', { f: `F${cost}*${(+a.profit || 0) / 100}` }]);
  const net = push(['', '', `Net rate per ${a.unit || 'unit'} in Rs`, '', '', { f: `F${cost}+F${pr}` }]);
  return { rows: R, net, money: [...mRows, sub, stg, wst, M, ...lRows, ls, lift, pf, L, ...oRows, O, adm, cost, pr, net] };
}
function aoaToWs(X, aoa, money) { const ws = X.utils.aoa_to_sheet(aoa.rows.map(r => r.map(v => v && typeof v === 'object' ? { t: 'n', f: v.f } : v))); ws['!cols'] = [6, 44, 18, 10, 12, 14].map(w => ({ wch: w })); (money || []).forEach(r => { ['E', 'F'].forEach(cl => { const cell = ws[cl + r]; if (cell) cell.z = '#,##0.00'; }); }); return ws; }
async function raXls(q) {
  let X; try { X = await loadXLSX(); } catch (x) { toast('Could not load the Excel library — check the connection and try again.'); return; }
  const wb = X.utils.book_new(); const sum = [[ACCT[S.ent].n + ' — Rate analysis'], [q.client + ' · ' + q.work + ' · ' + q.id], [], ['Item', 'Description', 'Unit', 'Quantity', 'Net rate (Rs)', 'Amount (Rs)', 'Analysis']];
  const sheets = []; const used = new Set();
  q.items.forEach((i, n) => { if (!i.an) { sum.push([i.no, i.desc, i.unit, +i.qty || 0, 0, 0, 'Not analysed']); return; } let nm = ('Item ' + i.no).replace(/[\\\/\?\*\[\]:]/g, '-').slice(0, 28); while (used.has(nm)) nm += '_'; used.add(nm); const a = anSheetAoa(i.an, `Item ${i.no} — ${i.desc}`); sheets.push([nm, a]); const r = sum.length + 1; sum.push([i.no, i.desc, i.unit, +i.qty || 0, { f: `'${nm}'!F${a.net}` }, { f: `D${r}*E${r}` }, i.an.lib || 'Custom']); });
  const r1 = 5, rl = sum.length; sum.push(['', 'TOTAL', '', '', '', { f: `SUM(F${r1}:F${rl})` }]);
  const ws = X.utils.aoa_to_sheet(sum.map(r => r.map(v => v && typeof v === 'object' ? { t: 'n', f: v.f } : v))); ws['!cols'] = [8, 50, 8, 12, 14, 16, 12].map(w => ({ wch: w }));
  for (let r = r1; r <= rl + 1; r++) ['E', 'F'].forEach(cl => { if (ws[cl + r]) ws[cl + r].z = '#,##0.00'; });
  X.utils.book_append_sheet(wb, ws, 'Summary'); sheets.forEach(([nm, a]) => X.utils.book_append_sheet(wb, aoaToWs(X, a, a.money), nm));
  await saveFile(`${q.id.replace(/\//g, '-')}_Rate_Analysis.xlsx`, new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })]));
}
async function libXls() {
  let X; try { X = await loadXLSX(); } catch (x) { toast('Could not load the Excel library.'); return; }
  const wb = X.utils.book_new(); const sum = [['Rate analysis library'], [], ['Code', 'Analysis', 'Unit', 'App rate (Rs)', 'Chart rate (Rs)', 'Chart review notes']];
  S.rateLib.forEach(l => { sum.push([l.code, l.name, l.unit, { f: `'${l.code}'!F${anSheetAoa(l.an, l.name).net}` }, l.chart, l.dev.join(' | ')]); });
  const ws = X.utils.aoa_to_sheet(sum.map(r => r.map(v => v && typeof v === 'object' ? { t: 'n', f: v.f } : v))); ws['!cols'] = [6, 52, 6, 14, 14, 80].map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, 'Library');
  S.rateLib.forEach(l => { const a = anSheetAoa(l.an, l.code + ' — ' + l.name); X.utils.book_append_sheet(wb, aoaToWs(X, a, a.money), l.code); });
  await saveFile('Rate_Analysis_Library.xlsx', new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })]));
}

/* ---------- wiring ---------- */
const _enqTabBodyOrig = enqTabBody;
enqTabBody = (q, tab, lock) => tab === 'rate' ? rateTab(q, lock) : _enqTabBodyOrig(q, tab, lock);
const ACT5 = {
  raOpenItem: d => { S.raOpen = S.raOpen || {}; S.raOpen[d.k] = d.i === '' ? null : +d.i; rerender(); },
  anAdd: d => { const a = getAn(d.ctx); a[d.l] = a[d.l] || []; a[d.l].push({ d: d.l === 'mat' ? 'New material' : d.l === 'lab' ? 'Labour' : 'Sub-contract item', u: a.unit || 'Cum', q: 1, r: 0, gst: false }); rerender(); },
  anAddPct: d => { const a = getAn(d.ctx); a.lab.push({ d: 'Machine / labour as % of material', u: a.unit || 'Cum', q: 1, r: 0, pctM: 30 }); rerender(); },
  anDel: d => { const a = getAn(d.ctx); a[d.l].splice(+d.i, 1); rerender(); },
  anGeo: d => { const a = getAn(d.ctx); const f = geoFactor(a.geo); const l = a.mat.find(x => x.form); if (f && l) { l.q = +f.toFixed(4); toast('Formwork qty set to ' + l.q + ' sqm per cum'); } rerender(); },
  anLevel: d => { const a = getAn(d.ctx); const rp = d.ctx.startsWith('L:') ? S.rateP : enqByKey(d.ctx.split(':')[1]).rp; const r = levelRules(a, rp); a.lift = r.lift; if (r.hasForm) a.stg = r.stg; toast(`Level ${a.level} m → lift ${r.lift}%${r.hasForm ? ', staging ' + r.stg + '%' : ''}`); rerender(); },
  raAuto: d => { const q = enqByKey(d.k); let n = 0; q.items.forEach(i => { if (i.an) return; const code = guessLib(i.desc, i.unit); i.an = code ? cloneAn(libOf(code).an) : customAn(i.unit, 0, 0, 0, false, q.rp); i.an.unit = i.unit; n++; }); elog(q, `${n} items given standard / custom analyses`); toast(n + ' items assigned — open each sheet to check rates and level'); rerender(); },
  raXls: d => raXls(enqByKey(d.k)), libXls: () => libXls(),
  libOpen: d => { S.libOpen = d.code || null; rerender(); },
  libReset: d => { const src = RATE_LIB.find(l => l.code === d.code); const l = libOf(d.code); l.an = cloneAn(src.an); toast(d.code + ' reset to chart values'); rerender(); },
};
document.addEventListener('change', ev => {
  const t = ev.target; const ds = t.dataset || {};
  if (ds.an) { const [ctx, path] = ds.an.split('~'); const a = getAn(ctx); if (!a) return; const parts = path.split('.'); let o = a; for (let i = 0; i < parts.length - 1; i++) { if (o[parts[i]] == null) o[parts[i]] = parts[i] === 'geo' ? { shape: 'sides' } : {}; o = o[parts[i]]; } const key = parts[parts.length - 1]; o[key] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? (t.value === '' ? '' : +t.value) : t.value; if (ctx.startsWith('E:')) { const q = enqByKey(ctx.split(':')[1]); if (['r', 'q', 'profit', 'stg', 'lift', 'w', 'pf'].includes(key)) elog(q, `Item ${q.items[+ctx.split(':')[2]].no}: ${path} = ${t.value}`); } later(); }
  else if (ds.anlib) { const [k, i] = ds.anlib.split('|'); const q = enqByKey(k); const it = q.items[+i]; if (t.value === 'custom') it.an = customAn(it.unit, 0, 0, 0, false, q.rp); else if (t.value) it.an = cloneAn(libOf(t.value).an); else it.an = null; if (it.an) it.an.unit = it.unit; elog(q, `Item ${it.no}: analysis ${t.value || 'cleared'}`); S.raOpen = S.raOpen || {}; S.raOpen[k] = it.an ? +i : null; later(); }
  else if (ds.rq) { const [k, f] = ds.rq.split('|'); enqByKey(k).rp[f] = +t.value || 0; later(); }
});
