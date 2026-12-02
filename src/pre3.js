/* ================= Pre-construction: basic rates master, auto-assign from it, discrepancies, sheet pop-up ================= */
const UNITS = ['Cum', 'Sqm', 'Rmt', 'MT', 'Kg', 'Nos', 'Bag', 'Ltr', 'Cft', 'Sqft', 'Rft', 'Set', 'Pair', 'Day', 'Hour', 'Month', 'LS', '%'];
const unitNorm = u => String(u || '').trim().toLowerCase().replace(/[.\s]/g, '').replace(/^(m3|cu\.?m|cmt)$/, 'cum').replace(/^(m2|sq\.?m)$/, 'sqm').replace(/^(no|nos\.?|number)$/, 'nos').replace(/^(rm|rmt|r\.?m\.?)$/, 'rmt').replace(/^(t|tonne|ton|mt)$/, 'mt');
function unitOpts(v) { const has = UNITS.some(u => unitNorm(u) === unitNorm(v)); return (v && !has ? `<option selected>${e(v)}</option>` : '') + (!v ? '<option value="" selected>— unit —</option>' : '') + UNITS.map(u => `<option ${has && unitNorm(u) === unitNorm(v) ? 'selected' : ''}>${u}</option>`).join(''); }
const boqScroll = h => String(h).replace('<div class="tbl">', '<div class="tbl boqscroll">');

/* ---------- basic rates master (entered once, used by auto-assign) ---------- */
const RM_CATS = ['Material', 'Labour', 'Sub-contract'];
const RM_SEED = [
  ['BR01', 'Material', 'Cement OPC 53 grade', 'Bag', 300, 1, 'cement', 0, ''], ['BR02', 'Material', 'Sand (plaster / masonry)', 'Cum', 2822.4, 0, 'sand', 0, ''], ['BR03', 'Material', 'Crush sand', 'Cum', 1058.4, 0, 'crush sand', 0, ''],
  ['BR04', 'Material', 'GSB / rubble 80–100 mm', 'Cum', 1270.08, 0, 'gsb, rubble', 0, ''], ['BR05', 'Material', 'Murum', 'Cum', 599.76, 0, 'murum', 0, ''], ['BR06', 'Material', 'Soil for filling', 'Cum', 282.24, 0, 'soil', 0, ''],
  ['BR07', 'Material', 'Concrete M-10 (RMC)', 'Cum', 3700, 0, 'm-10, m10, pcc', 0, ''], ['BR08', 'Material', 'Concrete M-25 (RMC)', 'Cum', 4150, 0, 'm-25, m25, concrete', 0, ''], ['BR09', 'Material', 'Concrete M-25 (RMC) with pump', 'Cum', 4400, 0, 'm-25, pump', 0, ''],
  ['BR10', 'Material', 'TMT steel Fe 500D', 'MT', 60000, 1, 'tmt, steel, reinforcement', 0, ''], ['BR11', 'Material', 'Solid concrete block', 'Nos', 95, 0, 'concrete block, solid', 0, ''], ['BR12', 'Material', 'Fly-ash brick', 'Nos', 7, 0, 'fly-ash, fly ash', 0, ''],
  ['BR13', 'Material', 'Red clay brick', 'Nos', 7, 0, 'clay brick, red clay, brick', 0, ''], ['BR14', 'Material', 'GP2 non-shrink grout', 'Kg', 16, 0, 'gp2, grout', 0, ''], ['BR15', 'Material', 'Shuttering / formwork (plywood, props)', 'Sqm', 500, 0, 'formwork, shuttering', 0, ''],
  ['BR16', 'Material', 'Door — flush door shutter with frame', 'Nos', 7500, 0, 'door, flush door, door shutter', 1, 'BL07'], ['BR17', 'Material', 'Window — aluminium sliding with glass', 'Sqm', 4200, 0, 'window', 1, 'BL08'],
  ['BR18', 'Material', 'MS grill', 'Kg', 95, 0, 'grill, ms grill', 1, 'BL09'], ['BR19', 'Material', 'Rolling shutter (MS)', 'Sqm', 3200, 0, 'rolling shutter, rolling', 1, 'BL10'], ['BR20', 'Material', 'Scaffolding (hire)', 'Sqm', 45, 0, 'scaffold, scaffolding', 1, 'BL11'],
  ['BL01', 'Labour', 'RCC / PCC labour (place, vibrate, cure)', 'Cum', 1200, 0, 'labour cost, rcc, pcc, concrete, m25, m10, slab, column, beam, footing', 0, ''], ['BL02', 'Labour', 'Steel fixing labour (cut, bend, tie)', 'MT', 15000, 0, 'labour cost, labour, steel, tmt, reinforcement', 0, ''],
  ['BL03', 'Labour', 'Masonry labour (block / brick work)', 'Cum', 1600, 0, 'labour cost, labour, block, brick, masonry', 0, ''], ['BL04', 'Labour', 'Internal plaster labour 12 mm', 'Sqm', 269.1, 0, 'labour, plaster, internal', 0, ''],
  ['BL05', 'Labour', 'External plaster labour 20 mm', 'Sqm', 484.38, 0, 'labour, plaster, external', 0, ''], ['BL06', 'Labour', '100 mm brick work labour', 'Sqm', 322.95, 0, 'labour, brick, 100 mm', 0, ''],
  ['BL07', 'Labour', 'Door fixing labour', 'Nos', 900, 0, 'door, fixing', 0, ''], ['BL08', 'Labour', 'Window fixing labour', 'Sqm', 350, 0, 'window, fixing', 0, ''], ['BL09', 'Labour', 'Grill fabrication & fixing labour', 'Kg', 25, 0, 'grill, fixing', 0, ''],
  ['BL10', 'Labour', 'Rolling shutter fixing labour', 'Sqm', 300, 0, 'rolling shutter, fixing', 0, ''], ['BL11', 'Labour', 'Scaffolding erection & dismantling', 'Sqm', 25, 0, 'scaffold, erection', 0, ''],
  ['BS01', 'Sub-contract', 'Excavation by machine — soft soil', 'Cum', 120, 0, 'excavation', 0, ''], ['BS02', 'Sub-contract', 'Excavation by machine — hard murum', 'Cum', 150, 0, 'excavation, hard murum, murum', 0, ''],
  ['BS03', 'Sub-contract', 'Dressing', 'Sqm', 50, 0, 'dressing', 0, ''], ['BS04', 'Sub-contract', 'De-watering', 'Sqm', 20, 0, 'de-watering, dewatering', 0, ''], ['BS05', 'Sub-contract', 'Machine pit back filling', 'Cum', 65, 0, 'back filling, backfilling', 0, ''],
  ['BS06', 'Sub-contract', 'Groove cutting + trimix', 'Cum', 1400, 0, 'trimix, groove', 0, ''],
].map(([id, cat, name, unit, rate, gst, kw, direct, pair]) => ({ id, cat, name, unit, rate, gst: !!gst, kw, direct: !!direct, pair }));
function rmInit() { if (!Array.isArray(S.rateMaster)) S.rateMaster = JSON.parse(JSON.stringify(RM_SEED)); }
const rmOf = id => (S.rateMaster || []).find(m => m.id === id);
const rmKw = m => String(m.kw || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
/* best master entry for a line: the keyword must appear in the line text; the analysis name breaks ties; unit must match */
const RM_GENERIC = ['labour', 'labour cost', 'fixing', 'labour charges'];
function rmMatch(cats, lineText, ctxText, unit, opt = {}) {
  const lt = String(lineText || '').toLowerCase(), ct = String(ctxText || '').toLowerCase(); let best = null, bs = 0;
  (S.rateMaster || []).filter(m => cats.includes(m.cat) && (!unit || unitNorm(m.unit) === unitNorm(unit)) && (opt.direct ? m.direct : !m.direct)).forEach(m => {
    const kws = rmKw(m); const sl = kws.filter(k => lt.includes(k)).reduce((a, k) => a + k.length, 0); if (!sl) return;
    const cs = kws.filter(k => !RM_GENERIC.includes(k) && ct.includes(k)).reduce((a, k) => a + k.length, 0);
    const lineOnlyGeneric = kws.filter(k => lt.includes(k)).every(k => RM_GENERIC.includes(k)); if (lineOnlyGeneric && !cs) return; // a plain "Labour" line needs the item to say what kind of work it is
    const sc = sl * 10 + cs; if (sc > bs) { bs = sc; best = m; } });
  return best;
}
/* put master rates into an analysis; returns the number of lines updated */
function rmApply(an, ctxText, q) {
  if (!an) return 0; let n = 0; const ctx = ctxText + ' ' + (an.lib ? (libOf(an.lib) || {}).name || '' : '');
  [['mat', ['Material']], ['lab', ['Labour']], ['oth', ['Sub-contract', 'Material']]].forEach(([list, cats]) => (an[list] || []).forEach(l => {
    if (l.pctM != null && l.pctM !== '') return;
    const m = (l.m && rmOf(l.m)) || rmMatch(cats, l.d, ctx, l.u); if (!m) return;
    const r = rmRateQ(m, q), g = rmGstQ(m, q); if (l.m !== m.id || +l.r !== +r || !!l.gst !== !!g) n++; l.m = m.id; l.r = r; l.gst = g; if (/formwork|shuttering/i.test(m.name)) l.form = true;
  }));
  return n;
}
/* item with no standard analysis: build one straight from the master (doors, windows, grills, shutters, scaffolding …) */
function rmDirectAn(it, rp, q) {
  const m = rmMatch(['Material', 'Sub-contract'], it.desc, '', '', { direct: true }); if (!m) return null;
  const a = customAn(it.unit, 0, 0, 0, false, rp); a.mat = [{ d: m.name, u: m.unit, q: 1, r: rmRateQ(m, q), gst: rmGstQ(m, q), m: m.id, base: 1 }]; const lb = m.pair && rmOf(m.pair);
  a.lab = lb ? [{ d: lb.name, u: lb.unit, q: 1, r: rmRateQ(lb, q), m: lb.id }] : [{ d: 'Labour cost', u: it.unit, q: 1, r: 0 }]; a.unit = it.unit; a.direct = m.id; return a;
}
function rlTabs() { const t = ['master', 'proj', 'trend'].includes(S.rlTab) ? S.rlTab : 'lib'; return `<div class="tabs">${[['lib', 'Standard analyses'], ['master', 'Basic rates master'], ['proj', 'Project rates'], ['trend', 'Rate trends']].map(([v, l]) => `<button class="${t === v ? 'on' : ''}" data-act="rlTab" data-v="${v}">${l}</button>`).join('')}</div>`; }
function rmPage() {
  rmInit(); const ed = canEditCom(); const f = S.rmCat || 'All';
  const list = S.rateMaster.filter(m => f === 'All' || m.cat === f);
  const I = (m, k, w, type = 'text') => ed ? `<input type="${type}" ${type === 'number' ? 'step="any" min="0"' : ''} value="${e(m[k] ?? '')}" data-rm="${m.id}|${k}" style="width:${w}px" aria-label="${k}">` : e(m[k] ?? '');
  const used = id => S.enquiries.reduce((s, q) => s + (q.items || []).filter(i => i.an && ['mat', 'lab', 'oth'].some(k => (i.an[k] || []).some(l => l.m === id))).length, 0);
  return rule('<b>Enter each basic rate once.</b> “Auto-assign analyses & rates” in an enquiry\'s Rate analysis puts these rates into every analysis line that matches (by the keywords, with the same unit). Doors, windows, MS grills, rolling shutters and scaffolding marked <i>Direct item</i> become an analysis of their own — material + the paired fixing labour. Rates are copied into the enquiry when assigned, so a change here never alters a quotation already prepared or approved; press auto-assign again in an open enquiry to refresh it. For rates that differ for one site, use the <b>Project rates</b> tab — they apply to that enquiry only. Every change to a master rate is recorded for the <b>Rate trends</b> tab.') +
    card('Basic rates master', `<div class="row" style="gap:6px;flex-wrap:wrap;padding:12px 16px 0">${['All', ...RM_CATS].map(c => `<button class="chip ${f === c ? 'on' : ''}" data-act="rmCat" data-v="${c}">${c} (${c === 'All' ? S.rateMaster.length : S.rateMaster.filter(m => m.cat === c).length})</button>`).join('')}</div>` + boqScroll(table([
      { t: 'Code', f: m => `<b class="code">${e(m.id)}</b>` },
      { t: 'Category', f: m => ed ? `<select data-rm="${m.id}|cat" aria-label="Category">${RM_CATS.map(c => `<option ${c === m.cat ? 'selected' : ''}>${c}</option>`).join('')}</select>` : e(m.cat) },
      { t: 'Item', f: m => I(m, 'name', 240) }, { t: 'Unit', f: m => ed ? `<select data-rm="${m.id}|unit" aria-label="Unit">${unitOpts(m.unit)}</select>` : e(m.unit) },
      { t: 'Rate ₹', num: 1, f: m => I(m, 'rate', 96, 'number') }, { t: 'Incl. GST', f: m => ed ? `<input type="checkbox" ${m.gst ? 'checked' : ''} data-rm="${m.id}|gst" aria-label="Rate includes GST">` : (m.gst ? 'Yes' : '') },
      { t: 'Keywords for auto-assign', f: m => I(m, 'kw', 210) },
      { t: 'Direct item', f: m => m.cat === 'Labour' ? '' : ed ? `<input type="checkbox" ${m.direct ? 'checked' : ''} data-rm="${m.id}|direct" aria-label="Direct item">` : (m.direct ? 'Yes' : '') },
      { t: 'Fixing labour', f: m => m.cat === 'Labour' || !m.direct ? '' : ed ? `<select data-rm="${m.id}|pair" aria-label="Fixing labour"><option value="">—</option>${S.rateMaster.filter(x => x.cat === 'Labour').map(x => `<option value="${x.id}" ${x.id === m.pair ? 'selected' : ''}>${e(x.id + ' ' + x.name)}</option>`).join('')}</select>` : e(m.pair || '') },
      { t: 'Used', num: 1, f: m => used(m.id) || '' },
      { t: '', f: m => ed && !used(m.id) ? `<button class="x" data-act="rmDel" data-id="${m.id}" aria-label="Delete ${e(m.name)}">×</button>` : '' },
    ], list, { empty: 'No basic rates in this category.' })), ed ? `<button class="btn sm pri" data-act="rmNew">+ Add basic rate</button><button class="btn sm" data-act="rmXls">⬇ Excel</button>` : `<button class="btn sm" data-act="rmXls">⬇ Excel</button>`, true);
}
document.addEventListener('change', ev => { const t = ev.target; if (!t.dataset || !t.dataset.rm) return; rmInit(); const [id, k] = t.dataset.rm.split('|'); const m = rmOf(id); if (!m) return; const old = m[k]; m[k] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? (+t.value || 0) : t.value.trim(); if (k === 'rate' && old !== m[k]) { log(`Basic rate ${id} ${m.name}: ₹${old} → ₹${m[k]}`, null, 'Rates'); rhAdd(id, 'master', old, m[k]); } later(); });

/* ---------- discrepancies (found automatically) ---------- */
function raIssues(q) {
  const out = []; (q.items || []).forEach((it, idx) => {
    const iss = [];
    if (!(+it.qty > 0)) iss.push(['Quantity missing', 'BOQ quantity is zero or blank', 'bad']);
    if (!it.an) iss.push(['No rate analysis', 'Choose a standard analysis, Custom, or use auto-assign', 'bad']);
    else {
      const c = anCalc(it.an); const zero = [];
      [['mat', 'Material'], ['lab', 'Labour'], ['oth', 'Sub-contract']].forEach(([k, lab]) => (it.an[k] || []).forEach(l => { if ((l.pctM == null || l.pctM === '') && !(+l.r > 0)) zero.push(`${lab}: ${l.d || 'line'}`); if (!(+l.q > 0)) zero.push(`${lab}: ${l.d || 'line'} (qty 0)`); }));
      if (!(c.rate > 0)) iss.push(['Rate not filled', 'Net rate is zero', 'bad']);
      else if (zero.length) iss.push(['Rate not filled', zero.slice(0, 3).join(' · ') + (zero.length > 3 ? ` · +${zero.length - 3} more` : ''), 'bad']);
      if (it.an.unit && it.unit && unitNorm(it.an.unit) !== unitNorm(it.unit)) iss.push(['Unit differs', `BOQ ${it.unit} · analysis ${it.an.unit}`, 'warn']);
      const off = ['mat', 'lab', 'oth'].flatMap(k => (it.an[k] || []).filter(l => l.m && rmOf(l.m) && Math.abs((+l.r || 0) - rmRateQ(rmOf(l.m), q)) > 0.005).map(l => `${l.d}: ₹${l.r} vs ${rmHasQ(l.m, q) ? 'project' : 'master'} ₹${rmRateQ(rmOf(l.m), q)}`));
      if (off.length) iss.push([off.some(x => / vs project /.test(x)) ? 'Differs from project rate' : 'Differs from master', off.slice(0, 2).join(' · '), 'info']);
      if ((it.an.mat || []).some(l => l.form) && !(+it.an.level > 0) && /column|beam|slab|lintel|chajja/i.test(it.desc)) iss.push(['Level not set', 'RCC above ground — set the level for lift / staging', 'warn']);
    }
    if (iss.length) out.push({ it, idx, iss });
  });
  return out;
}
const raIssueCount = q => raIssues(q).filter(x => x.iss.some(i => i[2] !== 'info')).length;
function raDiscBanner(q) { const n = raIssueCount(q); return n ? `<div class="rule warn" style="margin-bottom:12px"><b>${n} item${n > 1 ? 's' : ''} with discrepancies</b> — rate not filled, no analysis, unit or quantity problems. <button class="btn sm" data-act="enqTab" data-k="${enqKey(q)}" data-v="disc">Open the Discrepancies tab →</button></div>` : ''; }
function discTab(q, lock) {
  const k = enqKey(q); const L = raIssues(q); const cnt = t => L.filter(x => x.iss.some(i => i[0] === t)).length;
  const ed = !(q.stg >= 7 || q.quoteAppr || q.rateAppr || enqPend(q, 'rates')) && canEditCom();
  return `<div class="kpis">${kpi('Items with issues', L.filter(x => x.iss.some(i => i[2] !== 'info')).length, q.items.length + ' BOQ items', L.length ? 'warn' : 'good')}${kpi('Rate not filled', cnt('Rate not filled'), 'zero or blank rate', cnt('Rate not filled') ? 'bad' : 'good')}${kpi('No rate analysis', cnt('No rate analysis'), 'not yet priced', cnt('No rate analysis') ? 'bad' : 'good')}${kpi('Unit differs', cnt('Unit differs'), 'BOQ vs analysis', cnt('Unit differs') ? 'warn' : '')}${kpi('Quantity missing', cnt('Quantity missing'), 'in the BOQ', cnt('Quantity missing') ? 'bad' : '')}${kpi('Differs from master', cnt('Differs from master'), 'rate edited by hand')}</div>` +
    card('Discrepancies — found automatically', L.length ? boqScroll(table([
      { t: 'Item', f: x => `<b>${e(x.it.no)}</b>` }, { t: 'Description', f: x => `<span class="sm">${e(x.it.desc)}</span>` }, { t: 'Unit', f: x => e(x.it.unit) }, { t: 'Qty', num: 1, f: x => (+x.it.qty || 0).toLocaleString('en-IN') },
      { t: 'Issue', f: x => x.iss.map(i => pill(i[0], i[2])).join(' ') }, { t: 'Detail', f: x => `<span class="sm">${x.iss.map(i => e(i[1])).join('<br>')}</span>` },
      { t: 'Net rate', num: 1, f: x => x.it.an ? inrFull(raRow(q, x.it).rate) : '—' },
      { t: '', f: x => `<button class="btn sm pri" data-act="raOpenItem" data-k="${k}" data-i="${x.idx}">${x.it.an ? 'Open sheet' : 'Set up'}</button>` },
    ], L)) : '<div class="empty">No discrepancies — every item has a quantity, an analysis and all rates filled.</div>', `${ed ? `<button class="btn sm" data-act="raAuto" data-k="${k}">Auto-assign analyses & rates</button>` : ''}<button class="btn sm" data-act="raXls" data-k="${k}">⬇ Download rate analysis (Excel)</button>`, true);
}
ENQ_TABS.splice(ENQ_TABS.findIndex(t => t[0] === 'rate') + 1, 0, ['disc', 'Discrepancies']);
const _enqTabBodyD = enqTabBody;
enqTabBody = (q, tab, lock) => tab === 'disc' ? discTab(q, lock) : _enqTabBodyD(q, tab, lock);
const _vEnqD = V.enq;
V.enq = k => { const q = enqByKey(k); const n = q ? raIssueCount(q) : 0; const t = ENQ_TABS.find(x => x[0] === 'disc'); t[1] = n ? `Discrepancies (${n})` : 'Discrepancies'; return _vEnqD(k); };

/* ---------- analysis sheet as a pop-up: edit a working copy, Save writes it back ---------- */
let RA_EDIT = null;
const _getAnBase = getAn;
getAn = ctx => ctx.startsWith('W:') ? (RA_EDIT && RA_EDIT.an) : _getAnBase(ctx);
function raRp() { return RA_EDIT && RA_EDIT.kind === 'E' ? enqByKey(RA_EDIT.k).rp : S.rateP; }
function raSheetBody() {
  const R = RA_EDIT; const a = R.an; const c = anCalc(a); const ctx = 'W:' + R.kind;
  if (R.kind === 'E') { const q = enqByKey(R.k); const it = q.items[R.i]; return `<div class="row sm" style="gap:14px;margin-bottom:8px;flex-wrap:wrap"><span><b>Item ${e(it.no)}</b> — ${e(it.desc)}</span><span>BOQ ${(+it.qty || 0).toLocaleString('en-IN')} ${e(it.unit)}</span><span>Net rate <b>${inrFull2(c.rate)}</b> → amount <b>${inr((+it.qty || 0) * c.rate)}</b></span>${a.unit && unitNorm(a.unit) !== unitNorm(it.unit) ? pill('Unit differs from BOQ (' + e(it.unit) + ')', 'warn') : ''}</div>` + sheetEditor(a, ctx, R.ed, it.desc, raRp(), a.lib ? `<span class="sm">Standard analysis <b>${a.lib}</b> — ${e((libOf(a.lib) || {}).name || '')}</span>` : `<span class="sm muted">${a.direct ? 'From basic rates master ' + e(a.direct) : 'Custom analysis'}</span>`); }
  const l = libOf(R.code); return (l.dev.length ? `<div class="rule" style="margin-bottom:10px"><b>Chart review notes:</b> ${l.dev.map(e).join(' · ')}<br>Chart rate ${inrFull2(l.chart)} (sheet row ${l.row}) · this sheet ${inrFull2(c.rate)}</div>` : `<div class="rule" style="margin-bottom:10px">Chart rate ${inrFull2(l.chart)} (sheet row ${l.row}) · this sheet <b>${inrFull2(c.rate)}</b></div>`) + sheetEditor(a, ctx, R.ed, l.name, S.rateP);
}
function raSheetModal() {
  const R = RA_EDIT; const title = R.kind === 'E' ? `Rate analysis — item ${e(enqByKey(R.k).items[R.i].no)}` : `${e(R.code)} · ${e(libOf(R.code).name)}`;
  modal(title, `<div id="rasheet">${raSheetBody()}</div>`, () => raSheetSave(), R.ed ? 'Save' : 'Close');
  const m = document.querySelector('.scrim .modal'); if (m) { m.classList.add('wide', 'rasheetm'); const ft = m.querySelector('footer'); if (ft) ft.insertAdjacentHTML('afterbegin', `<button type="button" class="btn" data-act="raSheetXls">⬇ Excel (this sheet)</button><span style="flex:1"></span>`); if (!R.ed) { const c = ft.querySelector('[data-act=close]'); if (c) c.remove(); } }
  m && m.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); ev.target.blur(); } });
}
function raSheetRefresh() { const box = document.getElementById('rasheet'); if (!box || !RA_EDIT) return; const bd = box.closest('.bd'); const st = bd ? bd.scrollTop : 0; const tw = box.querySelector('.tbl'); const sl = tw ? tw.scrollLeft : 0; box.innerHTML = raSheetBody(); if (bd) bd.scrollTop = st; const tw2 = box.querySelector('.tbl'); if (tw2) tw2.scrollLeft = sl; }
function raSheetSave() {
  const R = RA_EDIT; if (!R || !R.ed) { RA_EDIT = null; return true; }
  if (R.kind === 'E') { const q = enqByKey(R.k); const it = q.items[R.i]; const before = it.an ? Math.round(anCalc(it.an).rate) : 0; it.an = R.an; const after = Math.round(anCalc(it.an).rate); elog(q, `Item ${it.no}: rate analysis saved — net rate ₹${before.toLocaleString('en-IN')} → ₹${after.toLocaleString('en-IN')}`); toast(`Item ${it.no} saved — net rate ${inrFull2(anCalc(it.an).rate)}`); }
  else { const l = libOf(R.code); l.an = R.an; log(`Rate analysis library ${R.code} updated`, null, 'Rates'); toast(R.code + ' saved'); }
  RA_EDIT = null; return true;
}
document.addEventListener('change', ev => { const t = ev.target; if (t.dataset && t.dataset.an && t.dataset.an.startsWith('W:')) setTimeout(raSheetRefresh, 0); });
['anAdd', 'anAddPct', 'anDel', 'anGeo'].forEach(n => { const f = ACT5[n]; ACT5[n] = d => { f(d); if (String(d.ctx).startsWith('W:')) setTimeout(raSheetRefresh, 0); }; });
Object.assign(ACT5, {
  raOpenItem: d => { if (d.i === '' || d.i == null) { closeOv(); RA_EDIT = null; return; } const q = enqByKey(d.k); const it = q.items[+d.i]; const ed = !(q.stg >= 7 || q.quoteAppr || q.rateAppr || enqPend(q, 'rates')) && canEditCom();
    if (!it.an) { if (!ed) { toast('No rate analysis for this item yet'); return; } const dir = rmDirectAn(it, q.rp, q); it.an = dir || customAn(it.unit, 0, 0, 0, false, q.rp); it.an.unit = it.unit; if (!dir) rmApply(it.an, it.desc, q); elog(q, `Item ${it.no}: ${dir ? 'analysis from basic rates master' : 'custom analysis started'}`); save(); }
    RA_EDIT = { kind: 'E', k: d.k, i: +d.i, an: cloneAn(it.an), ed }; raSheetModal(); },
  libOpen: d => { if (!d.code) { closeOv(); return; } RA_EDIT = { kind: 'L', code: d.code, an: cloneAn(libOf(d.code).an), ed: canEditCom() }; raSheetModal(); },
  anLevel: d => { const a = getAn(d.ctx); if (!a) return; const rp = String(d.ctx).startsWith('W:') ? raRp() : d.ctx.startsWith('L:') ? S.rateP : enqByKey(d.ctx.split(':')[1]).rp; const r = levelRules(a, rp); a.lift = r.lift; if (r.hasForm) a.stg = r.stg; toast(`Level ${a.level || 0} m → lift ${r.lift}% on labour${r.hasForm ? ', staging ' + r.stg + '%' : ''}`); if (String(d.ctx).startsWith('W:')) raSheetRefresh(); else rerender(); },
  raSheetXls: () => { if (!RA_EDIT) return; const R = RA_EDIT; const title = R.kind === 'E' ? (() => { const it = enqByKey(R.k).items[R.i]; return `Item ${it.no} — ${it.desc}`; })() : `${R.code} — ${libOf(R.code).name}`; anOneXls(R.an, title, (R.kind === 'E' ? enqByKey(R.k).id.replace(/\//g, '-') + '_Item_' + enqByKey(R.k).items[R.i].no : R.code) + '_Rate_Analysis.xlsx'); },
  raAuto: d => { rmInit(); const q = enqByKey(d.k); let na = 0, nd = 0, nr = 0, none = 0;
    q.items.forEach(i => {
      if (!i.an) { const dir = rmDirectAn(i, q.rp, q); const code = dir ? '' : guessLib(i.desc, i.unit); if (dir) { i.an = dir; nd++; } else if (code) { i.an = cloneAn(libOf(code).an); na++; } else { i.an = customAn(i.unit, 0, 0, 0, false, q.rp); none++; } i.an.unit = i.unit; if (i.an.rot == null) i.an.rot = q.rp.rot || 1; }
      nr += rmApply(i.an, i.desc, q);
    });
    elog(q, `Auto-assign: ${na} standard, ${nd} from master, ${none} custom; ${nr} rate line(s) from the basic rates master`); const bad = raIssueCount(q);
    toast(`${na + nd + none} item(s) assigned, ${nr} rate line(s) set from the master${bad ? ` — ${bad} item(s) need attention in Discrepancies` : ''}`); rerender(); },
  rlTab: d => { S.rlTab = d.v; rerender(); }, rlTabGo: d => { S.rlTab = d.v || 'master'; location.hash = '#ratelib'; },
  rmCat: d => { S.rmCat = d.v; rerender(); },
  rmNew: () => { rmInit(); modal('Add basic rate', fields([{ k: 'cat', l: 'Category', type: 'select', o: RM_CATS, v: 'Material' }, { k: 'name', l: 'Item', req: 1, w: 1 }, { k: 'unit', l: 'Unit', type: 'select', o: UNITS, v: 'Nos' }, { k: 'rate', l: 'Rate ₹', type: 'number', req: 1 }, { k: 'gst', l: 'Rate includes GST?', type: 'select', o: [['', 'No — basic rate'], ['1', 'Yes — ÷ 1.18 in analyses']] }, { k: 'kw', l: 'Keywords for auto-assign (comma separated)', w: 1, h: 'Words that appear in BOQ item or analysis line descriptions, e.g. door, flush door' }, { k: 'direct', l: 'Direct item (becomes an analysis of its own)?', type: 'select', o: [['', 'No'], ['1', 'Yes — doors, windows, grills, shutters, scaffolding …']] }]), f => {
    const pre = f.cat === 'Labour' ? 'BL' : f.cat === 'Sub-contract' ? 'BS' : 'BR'; const n = Math.max(0, ...S.rateMaster.filter(m => m.id.startsWith(pre)).map(m => +m.id.slice(2) || 0)) + 1; const id = pre + String(n).padStart(2, '0');
    S.rateMaster.push({ id, cat: f.cat, name: f.name.trim(), unit: f.unit, rate: +f.rate || 0, gst: !!f.gst, kw: (f.kw || f.name).toLowerCase(), direct: !!f.direct && f.cat !== 'Labour', pair: '' }); log(`Basic rate ${id} ${f.name} added: ₹${f.rate}/${f.unit}`, null, 'Rates'); toast(id + ' added'); }, 'Add'); },
  rmDel: d => { S.rateMaster = S.rateMaster.filter(m => m.id !== d.id); toast(d.id + ' removed'); rerender(); },
  rmXls: async () => { let X; try { X = await loadXLSX(); } catch (x) { toast('Could not load the Excel library — check the connection and try again.'); return; } const rows = [['Code', 'Category', 'Item', 'Unit', 'Rate (Rs)', 'Rate includes GST', 'Keywords', 'Direct item', 'Fixing labour']].concat(S.rateMaster.map(m => [m.id, m.cat, m.name, m.unit, +m.rate || 0, m.gst ? 'Yes' : 'No', m.kw, m.direct ? 'Yes' : '', m.pair || ''])); const ws = X.utils.aoa_to_sheet(rows); ws['!cols'] = [8, 14, 44, 8, 12, 10, 40, 10, 10].map(w => ({ wch: w })); const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Basic rates'); await saveFile('Basic_Rates_Master.xlsx', new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })])); },
});
async function anOneXls(a, title, file) { let X; try { X = await loadXLSX(); } catch (x) { toast('Could not load the Excel library — check the connection and try again.'); return; } const wb = X.utils.book_new(); const s = anSheetAoa(a, title); X.utils.book_append_sheet(wb, aoaToWs(X, s, s.money), 'Rate analysis'); await saveFile(file.replace(/[\\/:*?"<>|]/g, '-'), new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })])); }
/* migration: rotations default; master available */
ALERT_HOOKS.push(() => { rmInit(); (S.enquiries || []).forEach(q => { if (q.rp && q.rp.rot == null) q.rp.rot = 1; }); if (S.rateP && S.rateP.rot == null) S.rateP.rot = 1; });
