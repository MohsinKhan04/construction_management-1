/* ================= Vardan Sales & CRM — new project with its unit inventory (owner, 12 Dec 2026) =================
   Sales & CRM → "+ New project" (MD and Sales Manager) sets up a Vardan project for sale in one form:
   · the project: name, short name, location, RERA number, type, dates, pre-launch or launched, total number of units;
   · the inventory, built from the floor layout: block / tower, floors, numbering, and for each kind of unit on a floor
     its type (2 BHK, 3 BHK, Penthouse …), carpet area, basic rate per sq ft, facing (direction), parking (kind, slots,
     charge) and on which floors it is (a penthouse only on the top floor). The total must match the number of units typed;
   · the payment manner and the cost sheet the project starts with (both editable later in Settings → Masters).
   The same form sets up sales for an existing Vardan project that has no units yet, and adds units to a project.
   Each unit has its own cost sheet: carpet × basic rate + floor rise + parking = sale amount, then GST and the charges of
   the project's cost sheet (crm5.js). A unit that is on hold, booked or sold cannot be edited — its price is on the booking.
   Units: S.units[pid] = [{ no, pid, blk, floor, type, carpet, sba (super built-up), rate, facing, parkT, parkN, park (₹), status, bid }].
   The basic rate is quoted on the carpet area, or on the super built-up area when the project says so (p.rateOn = 'sba').
   Cost sheet layout = the client's "Offer Price Sheet" (Prerna Bliss, 12 Dec 2026): Basic price, charges payable before
   possession → Sub Total; agreement-stage charges, GST on the basic price, stamp duty / registration / DHC → Gross Total. */

/* the client's offer price sheet as a ready cost sheet (maintenance deposit ₹200 per sq ft of super built-up area) */
const CSM_PRESET = { n: 'Prerna Bliss offer price sheet (template)', gst: 5, frFrom: 0, frRate: 0, chg: [['Water + Electric Meter Charges', 'Fixed', '50000', '0', 'Before possession', 'Company'], ['Society Maintenance (Deposit) Charges', 'Per sq ft', '200', '0', 'Before possession', 'Company'], ['Transformer Charges', 'Fixed', '20000', '0', 'Before possession', 'Company'], ['Legal Documentation Charges (per document)', 'Fixed', '10000', '0', 'Agreement stage', 'Company'], ['Stamp duty', '% of value', '7', '0', 'Agreement registration', 'Customer direct'], ['Registration fee', '% of value', '1', '30000', 'Agreement registration', 'Customer direct'], ['DHC', 'Fixed', '1500', '0', 'Agreement registration', 'Customer direct']] };
/* the cost sheet lines in the client's order; the gross total equals C of costRows (crm2.js) */
/* u (optional, owner 12 Dec 2026 "we want to show only the basic price of a unit"): the sale amount is shown as its parts — basic price
   (area × rate, less any discount), floor rise and car parking — which add up to the same sale amount; GST and every total are unchanged.
   o.noFr (bookings): the floor rise stays inside the basic price, because the cost sheet's floor rise may have changed since the booking. */
function psParts(val, u, pid, o) { if (!u) return [['Basic price', val, '']]; o = o || {}; const park = Math.max(0, +u.park || 0); let fr = 0; try { fr = o.noFr ? 0 : Math.round(frOf(u, pid).amt); } catch (x) { fr = 0; }
  const basic = Math.round(val) - park - fr; if (!(basic > 0)) return [['Basic price', val, '']];
  const fx = fr ? frOf(u, pid) : null; return [['Basic price', basic, '']].concat(fr ? [[`Floor rise (${fx.n} floor${fx.n > 1 ? 's' : ''} above floor ${fx.c.frFrom} × ₹${fx.c.frRate}/sq ft)`, fr, '']] : []).concat(park ? [['Car parking' + (u.parkN > 1 ? ' (' + u.parkN + ')' : ''), park, '']] : []); }
function psOf(val, chg, gr, pid, u, o) { const pos = chg.filter(c => /possession/i.test(c.at)), rest = chg.filter(c => !/possession/i.test(c.at)); const rate = gr != null ? +gr : S.salesCfg.gst;
  const r1 = psParts(val, u, pid, o).concat(pos.map(c => [chgLbl(c, pid), c.amt, c.by !== 'Company' ? 'paid directly' : ''])); const sub = r1.reduce((s, x) => s + x[1], 0);
  const r2 = rest.filter(c => c.by === 'Company').map(c => [chgLbl(c, pid), c.amt, '']).concat([[`GST ${rate}% on ${Math.round(val).toLocaleString('en-IN')}`, gstOf(val, gr), '']]).concat(rest.filter(c => c.by !== 'Company').map(c => [chgLbl(c, pid), c.amt, 'paid directly by the purchaser']));
  return { r1, sub, r2, gross: sub + r2.reduce((s, x) => s + x[1], 0) }; }
/* the header row sits in the body so phones keep it a three-column table (labelTables turns tables with a thead into cards) */
costHtml = function (val, chg, list, disc, note, gr, pid, brk, u, o) { const X = psOf(val, chg, gr, pid, u, o), dp = +disc || 0; let k = 0;
  const row = (t, v, o) => { o = o || {}; return `<tr${o.b ? ' style="font-weight:600;background:var(--surface-2,transparent)"' : ''}><td class="num" style="width:2.6em">${o.b || o.x ? '' : ++k}</td><td style="white-space:normal;overflow-wrap:anywhere">${t}${o.s ? `<div class="sm muted">${o.s}</div>` : ''}</td><td class="num">${o.neg ? '− ' : ''}${rsF(v)}</td></tr>`; };
  const head = list ? (dp > 0 ? row('List price', list, { x: 1 }) + row(`Discount ${pct(dp, 2)} <span class="sm muted">(${e(note || 'approved')})</span>`, list - val, { x: 1, neg: 1 }) : list !== val ? row(`List price <span class="sm muted">— no discount entered; the agreed price differs from the list by ${inr(Math.abs(list - val))}</span>`, list, { x: 1 }) : '') : '';
  return `<div class="tbl"><table class="pstbl" style="width:100%;min-width:0;table-layout:fixed"><tbody><tr><th class="num" style="width:2.6em">Sn</th><th>Payment particular</th><th class="num" style="width:8.5em">Amount</th></tr>${head}${X.r1.map((x, i) => row(e(x[0]) + (x[2] ? ` <span class="sm muted">(${e(x[2])})</span>` : ''), x[1], { s: i === 0 && brk ? brk : '' })).join('')}${row('Sub Total', X.sub, { b: 1 })}${X.r2.map(x => row(e(x[0]) + (x[2] ? ` <span class="sm muted">(${e(x[2])})</span>` : ''), x[1])).join('')}${row('Gross Total (total payable)', X.gross, { b: 1 })}</tbody></table></div>`; };

const PRJ_TYPES = ['Apartments', 'Row houses', 'Villas', 'Plots', 'Commercial', 'Mixed use'];
const FACINGS = ['East', 'West', 'North', 'South', 'North-East', 'North-West', 'South-East', 'South-West', 'Garden', 'Road', 'Park', 'Pool', 'Corner'];
const PARK_T = [['None', 'No parking'], ['Covered', 'Covered car parking'], ['Open', 'Open car parking'], ['Stilt', 'Stilt car parking'], ['Basement', 'Basement car parking'], ['Two-wheeler', 'Two-wheeler parking']];
const UT_SUG = ['1 BHK', '2 BHK', '2.5 BHK', '3 BHK', '4 BHK', 'Penthouse', 'Duplex', 'Row House', 'Villa', 'Plot', 'Shop', 'Office'];
const INV_MAX = 2000;
const prjCan = () => crmMgr(); /* MD or Sales Manager */
const unitBusy = u => u.status === 'Hold' || uSold(u) || !!u.bid || S.bookings.some(b => b.pid === u.pid && b.unit === u.no && !b.cancel);
const unitEver = u => S.bookings.some(b => b.pid === u.pid && b.unit === u.no) || (S.leads || []).some(l => (l.units || []).some(x => x && (x.no || x) === u.no && l.pid === u.pid));
const parkTxt = u => !u.parkT || u.parkT === 'None' ? (u.park ? 'Parking ' + inr(u.park) : 'No parking') : `${u.parkN > 1 ? u.parkN + ' × ' : ''}${(PARK_T.find(x => x[0] === u.parkT) || [0, u.parkT])[1]}${u.park ? ' · ' + inr(u.park) : ' · included'}`;
function frOf(u, pid) { const c = csmOf(pid || u.pid, u); const n = Math.max(0, (+u.floor || 0) - c.frFrom); return { n, rate: n * c.frRate, amt: n * c.frRate * uArea(u), c }; }
const frTxt = u => { const f = frOf(u); return f.rate ? ` + floor rise ₹${f.rate.toLocaleString('en-IN')}/sq ft (${f.n} floor${f.n > 1 ? 's' : ''} above floor ${f.c.frFrom})` : ''; };
const floorLbl = f => +f === 0 ? 'Ground' : 'Floor ' + f;
const noPos = no => String(no).split('-').pop();
const vbProjs = () => S.projects.filter(p => p.ent === 'INH' && entOk(p));
const unsetProjs = () => vbProjs().filter(p => !(S.units && S.units[p.id] && S.units[p.id].length));

/* ---------- the floor layout: one row per kind of unit on a floor ---------- */
let INV_SEQ = 0;
function invRowHtml(r) { const i = ++INV_SEQ; r = r || { t: '2 BHK', q: 1, carpet: '', sba: '', rate: '', facing: 'East', pt: 'Covered', pn: 1, pc: '', ff: '', ft: '' };
  const opt = (o, v) => o.map(x => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${e(k)}" ${String(k) === String(v) ? 'selected' : ''}>${e(t)}</option>`; }).join('');
  return `<div class="invrowe" data-i="${i}" style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 8px"><div class="row" style="justify-content:space-between;gap:6px"><b class="sm invno"></b><button type="button" class="btn sm" data-act="invDel" data-i="${i}">Remove</button></div>
  <div class="form" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">
  <div class="f"><label>Unit type*</label><input data-k="t" list="ut-sug" value="${e(r.t)}" placeholder="e.g. 3 BHK, Penthouse"></div>
  <div class="f"><label>How many on each floor*</label><input data-k="q" type="number" min="1" step="1" value="${e(r.q)}"></div>
  <div class="f"><label>Carpet area (sq ft)*</label><input data-k="carpet" type="number" min="0" step="any" value="${e(r.carpet)}"></div>
 <div class="f"><label>Super built-up area (sq ft)</label><input data-k="sba" type="number" min="0" step="any" value="${e(r.sba || '')}"></div>
  <div class="f"><label>Basic rate (₹ / sq ft)*</label><input data-k="rate" type="number" min="0" step="any" value="${e(r.rate)}"></div>
  <div class="f"><label>Facing (direction)</label><select data-k="facing">${opt(FACINGS.includes(r.facing) ? FACINGS : FACINGS.concat([r.facing]), r.facing)}</select></div>
  <div class="f"><label>Parking</label><select data-k="pt">${opt(PARK_T, r.pt)}</select></div>
  <div class="f"><label>Parking slots</label><input data-k="pn" type="number" min="0" step="1" value="${e(r.pn)}"></div>
  <div class="f"><label>Parking charge ₹ (0 = included)</label><input data-k="pc" type="number" min="0" step="any" value="${e(r.pc)}"></div>
  <div class="f"><label>Only on floors — from</label><input data-k="ff" type="number" min="0" step="1" value="${e(r.ff)}" placeholder="all floors"></div>
  <div class="f"><label>to</label><input data-k="ft" type="number" min="0" step="1" value="${e(r.ft)}" placeholder="all floors"></div></div>
  <div class="sm muted inveg" style="margin-top:4px"></div></div>`; }
function invRead(form) {
  const v = n => { const x = form.querySelector(`[name="${n}"]`); return x ? String(x.value).trim() : ''; };
  const rows = [...form.querySelectorAll('.invrowe')].map(r => { const g = k => String(r.querySelector(`[data-k="${k}"]`).value).trim(); return { t: g('t'), q: +g('q') || 0, carpet: +g('carpet') || 0, sba: +g('sba') || 0, rate: +g('rate') || 0, facing: g('facing'), pt: g('pt'), pn: +g('pn') || 0, pc: +g('pc') || 0, ff: g('ff'), ft: g('ft') }; });
  return { blk: v('blk').replace(/[^\w]/g, '').toUpperCase(), f0: v('f0'), f1: v('f1'), num: v('num') || 'fp', rateOn: v('rateOn') || (form.dataset.pid && P(form.dataset.pid) ? P(form.dataset.pid).rateOn || 'carpet' : 'carpet'), rows };
}
/* the units the layout makes — or the reason it cannot */
function invGen(pid, sp, launched, have) {
  if (!/^\d+$/.test(sp.f0) || !/^\d+$/.test(sp.f1)) return 'Enter the floors (0 = ground floor).';
  const f0 = +sp.f0, f1 = +sp.f1; if (f1 < f0) return 'The last floor is below the first floor.'; if (f1 > 99) return 'Floors go up to 99.';
  if (!sp.rows.length) return 'Add at least one kind of unit.';
  for (let k = 0; k < sp.rows.length; k++) { const r = sp.rows[k], n = 'Unit kind ' + (k + 1);
    if (!r.t) return n + ': enter the unit type.'; if (!(r.q >= 1) || r.q !== Math.floor(r.q)) return n + ': how many on each floor (1 or more).';
    if (!(r.carpet > 0)) return n + ': enter the carpet area.'; if (r.sba && r.sba < r.carpet) return n + ': the super built-up area is smaller than the carpet area.'; if (sp.rateOn === 'sba' && !(r.sba > 0)) return n + ': enter the super built-up area — the basic rate is quoted on it.'; if (!(r.rate > 0)) return n + ': enter the basic rate per sq ft.';
    if ((r.ff !== '' && !/^\d+$/.test(r.ff)) || (r.ft !== '' && !/^\d+$/.test(r.ft))) return n + ': the floors must be whole numbers.';
    const a = r.ff === '' ? f0 : +r.ff, b = r.ft === '' ? f1 : +r.ft; if (b < a) return n + ': "to" floor is below the "from" floor.'; if (a > f1 || b < f0) return `${n}: floors ${a}–${b} are outside floors ${f0}–${f1}.`; }
  const out = [], pre = sp.blk ? sp.blk + '-' : ''; let run = 0;
  const per = sp.rows.reduce((s, r) => s + r.q, 0); if (sp.num === 'fp' && per > 99) return 'More than 99 units on a floor: use running numbers.';
  for (let f = f0; f <= f1; f++) { let pos = 0;
    sp.rows.forEach(r => { const a = r.ff === '' ? f0 : +r.ff, b = r.ft === '' ? f1 : +r.ft; const on = f >= a && f <= b;
      for (let j = 0; j < r.q; j++) { pos++; if (!on) continue; run++;
        const no = pre + (sp.num === 'fp' ? (f === 0 ? 'G' : String(f)) + String(pos).padStart(2, '0') : String(run).padStart(String(INV_MAX).length - 1, '0'));
        out.push({ no, pid, blk: sp.blk || '', floor: f, type: r.t, carpet: r.carpet, sba: r.sba || 0, rate: r.rate, facing: r.facing || '', parkT: r.pt || 'None', parkN: r.pt === 'None' ? 0 : Math.max(0, Math.round(r.pn)), park: r.pt === 'None' ? 0 : Math.round(r.pc), status: launched ? 'Available' : 'Not released', bid: null }); } }); }
  if (!out.length) return 'This layout makes no unit.'; if (out.length + (have || []).length > INV_MAX) return `At most ${INV_MAX} units in a project.`;
  const seen = new Set((have || []).map(u => u.no)); const dup = out.find(u => { if (seen.has(u.no)) return true; seen.add(u.no); return false; });
  if (dup) return `Unit number ${dup.no} already exists in this project — use another block name or numbering.`;
  return out;
}
const invVal = (u, fr, on) => { const A = on === 'sba' && u.sba > 0 ? u.sba : u.carpet; return Math.round(A * u.rate + Math.max(0, u.floor - fr.frFrom) * fr.frRate * A + (u.park || 0)); };
function invSumHtml(U, fr, total, on) { const by = {}; U.forEach(u => { const x = by[u.type] = by[u.type] || { n: 0, v: 0, a: 0 }; x.n++; x.v += invVal(u, fr, on); x.a += u.carpet; });
  const tv = U.reduce((s, u) => s + invVal(u, fr, on), 0); const nos = U.length > 6 ? U.slice(0, 3).map(u => u.no).join(', ') + ' … ' + U.slice(-2).map(u => u.no).join(', ') : U.map(u => u.no).join(', ');
  const bad = total != null && total !== U.length;
  return `<div class="${bad ? 'formerr' : 'rule'}" style="margin:0">${bad ? `<b>You entered ${total} units, but this layout makes ${U.length}.</b> Correct the layout or the total.<br>` : ''}<b>${U.length} units</b> — ${Object.entries(by).map(([t, x]) => `${e(t)} × ${x.n}`).join(' · ')}<br><span class="sm">Numbers ${e(nos)} · total list value ${rsF(tv)} (before GST and charges)</span></div>`; }
function invCalc() { const f = document.getElementById('mform'); if (!f || !f.querySelector('#invrows')) return; const sp = invRead(f);
  const pid = f.dataset.pid || '', have = pid && S.units[pid] ? S.units[pid] : []; const csp = (f.querySelector('[name="csm"]') || {}).value; const fr = csp === 'preset' ? CSM_PRESET : csmOf(csp || pid || null);
  [...f.querySelectorAll('.invrowe')].forEach((r, k) => { const x = sp.rows[k]; r.querySelector('.invno').textContent = 'Unit kind ' + (k + 1); const A = sp.rateOn === 'sba' && x.sba > 0 ? x.sba : x.carpet; const one = A * x.rate + (x.pt === 'None' ? 0 : x.pc); r.querySelector('.inveg').innerHTML = A > 0 && x.rate > 0 ? `Basic price ${rsF(A * x.rate)} (${A} sq ft ${sp.rateOn === 'sba' ? 'super built-up' : 'carpet'})${x.pt !== 'None' && x.pc ? ' + parking ' + rsF(x.pc) : ''} = <b>${rsF(one)}</b> before floor rise` : ''; });
  const U = invGen(pid || 'NEW', sp, true, have); const tot = f.querySelector('[name="total"]'); const box = f.querySelector('#invsum');
  if (box) box.innerHTML = typeof U === 'string' ? `<div class="formerr" style="margin:0">${e(U)}</div>` : invSumHtml(U, fr, tot ? +tot.value || 0 : null, sp.rateOn); }
function invHtml(sp) { INV_SEQ = 0; sp = sp || {};
  return `<datalist id="ut-sug">${[...new Set(UT_SUG.concat(col0('types')))].map(t => `<option value="${e(t)}">`).join('')}</datalist>` +
    fields([{ k: 'blk', l: 'Block / tower (start of unit numbers)', v: sp.blk || '' }, { k: 'f0', l: 'First floor* (0 = ground)', type: 'number', min: 0, v: sp.f0 != null ? sp.f0 : 1 }, { k: 'f1', l: 'Last floor*', type: 'number', min: 0, v: sp.f1 != null ? sp.f1 : 10 }, { k: 'num', l: 'Unit numbers', type: 'select', o: [['fp', 'Floor + position (A-601, A-602 …)'], ['seq', 'Running numbers (A-001, A-002 …)']], v: sp.num || 'fp' }]) +
    `<p class="sm muted" style="margin:6px 0">Describe one typical floor: one entry for each kind of unit on it. Use "only on floors" for units that are on some floors only, such as a penthouse on the top floor. For row houses or plots use floor 0 to 0 and the number of each kind.</p>
    <div id="invrows">${(sp.rows || [null]).map(r => invRowHtml(r)).join('')}</div><div class="row" style="gap:6px;margin:4px 0 10px"><button type="button" class="btn sm" data-act="invAdd">+ Add a kind of unit</button></div><div id="invsum"></div>`; }
function invWire() { const m = document.getElementById('mform'); if (m) { m.addEventListener('input', invCalc); m.addEventListener('change', invCalc); } invCalc(); }
function typesAdd(U) { const have = col0('types').map(x => x.toLowerCase()); const nw = [...new Set(U.map(u => u.type))].filter(t => !have.includes(t.toLowerCase()));
  if (nw.length) { S.crmCfg = S.crmCfg || {}; S.crmCfg.types = CM('types').concat(nw.map(t => [t])); } }

/* ---------- new project (or sales set-up of an existing Vardan project) ---------- */
function prjNew(o) {
  o = o || {}; if (!prjCan()) { toast('Only the MD or the Sales Manager sets up a project for sale'); return; } crmInit();
  const ex = o.pid ? P(o.pid) : null; const open = unsetProjs(); const pl = crmPlans();
  const pick = open.length ? fields([{ k: 'setup', l: 'Set up', type: 'select', w: 1, o: [['', 'A new project']].concat(open.map(p => [p.id, `${p.code} · ${p.short} (existing project, no units yet)`])), v: ex ? ex.id : '' }]) : '';
  const yy = fyOf(TODAY).slice(0, 2);
  const proj = ex ? rule(`<b>${e(ex.code)} · ${e(ex.name)}</b> — ${e(ex.loc || '')}. Its name, dates and team are edited on the project page; here you add its units for sale.`) + fields([{ k: 'launch', l: 'Sales status', type: 'select', o: [['pre', 'Pre-launch — units not released for sale yet'], ['launch', 'Launched — units open for booking']], v: ex.stage >= 6 ? 'launch' : 'pre' }, { k: 'rateOn', l: 'Basic rate is per sq ft of', type: 'select', o: [['carpet', 'Carpet area'], ['sba', 'Super built-up area']], v: ex.rateOn || 'carpet' }, { k: 'total', l: 'Total number of units*', type: 'number', min: 1, req: 1, v: '' }])
    : fields([{ k: 'name', l: 'Project name*', req: 1, w: 1, v: '' }, { k: 'short', l: 'Short name* (menus and lists)', req: 1, v: '' }, { k: 'loc', l: 'Location*', req: 1, v: '' }, { k: 'rera', l: 'RERA registration no.', v: '' }, { k: 'ptype', l: 'Project type', type: 'select', o: PRJ_TYPES, v: 'Apartments' }, { k: 'rateOn', l: 'Basic rate is per sq ft of', type: 'select', o: [['carpet', 'Carpet area'], ['sba', 'Super built-up area']], v: 'carpet' },
      { k: 'start', l: 'Start date*', type: 'date', req: 1, v: TODAY }, { k: 'end', l: 'Expected completion*', type: 'date', req: 1, v: addDays(TODAY, 730) }, { k: 'launch', l: 'Sales status', type: 'select', o: [['pre', 'Pre-launch — units not released for sale yet'], ['launch', 'Launched — units open for booking']], v: 'pre' }, { k: 'total', l: 'Total number of units*', type: 'number', min: 1, req: 1, v: '' }]);
  const pm = fields([{ k: 'plan', l: 'Payment manner', type: 'select', o: Object.entries(pl).map(([k, v]) => [k, `${v.n} (${k})`]), v: pl['PB-CLP'] ? 'PB-CLP' : Object.keys(pl)[0] }, { k: 'csm', l: 'Cost sheet (GST, floor rise, charges)', type: 'select', o: [['', 'Company default — set it later in Masters'], ['preset', CSM_PRESET.n]].concat(crmPids().filter(p => csmOf(p.id).own).map(p => [p.id, 'Copy from ' + p.short])), v: '' }]);
  const h = t => `<h4 style="margin:14px 0 6px">${t}</h4>`;
  modal(ex ? `Units for sale — ${e(ex.short)}` : 'New project — Sales & CRM', pick + h('1. Project') + proj + h('2. Inventory — units, sizes and prices') + invHtml(o.sp) + h('3. Payment manner and cost sheet') + pm +
    `<p class="sm muted">The cost sheet of each unit = carpet area × basic rate + floor rise + parking = sale amount, then GST and the charges of the project's cost sheet. Both masters can be changed later in Sales & CRM → Settings → Masters; bookings keep the figures they were made on. Construction-linked stages fall due from the project WBS, assigned by the planning team in Planning → Project WBS.</p>`,
    (f, form) => {
      if (!prjCan()) return false; const launched = f.launch === 'launch'; const total = +f.total || 0;
      if (!ex) { if (!String(f.name || '').trim() || !String(f.short || '').trim() || !String(f.loc || '').trim()) { toast('Enter the project name, short name and location'); return false; }
        if (S.projects.some(p => p.ent === 'INH' && (p.name.toLowerCase() === f.name.trim().toLowerCase() || p.short.toLowerCase() === f.short.trim().toLowerCase()))) { toast('A Vardan project with this name already exists'); return false; }
        if (!f.start || !f.end || f.end < f.start) { toast('Check the dates: completion must be after the start'); return false; } }
      if (!(total >= 1)) { toast('Enter the total number of units'); return false; }
      const pid = ex ? ex.id : projNextId(); if (ex) ex.rateOn = f.rateOn === 'sba' ? 'sba' : 'carpet'; const U = invGen(pid, invRead(form), launched && (!ex || ex.stage >= 6 || !ex), []); if (typeof U === 'string') { toast(U); return false; }
      if (U.length !== total) { toast(`You entered ${total} units, but the layout makes ${U.length}. Correct the layout or the total.`); return false; }
      if (!crmPlans()[f.plan]) { toast('Choose the payment manner'); return false; }
      const by = {}; U.forEach(u => { by[u.type] = (by[u.type] || 0) + 1; }); const mix = Object.entries(by).map(([t, n]) => `${t} × ${n}`).join(', ');
      let p = ex;
      if (!ex) { const codes = S.projects.map(x => x.code).concat(projBinCodes()); const code_ = 'VB-' + yy + String(nextNo(codes, 'VB-' + yy, 1)).padStart(2, '0'); const stage = launched ? 6 : 3;
        p = { id: pid, code: code_, name: f.name.trim(), short: f.short.trim().slice(0, 40), ent: 'INH', client: 'Vardan Buildcon (own project)', loc: f.loc.trim(), scope: `${U.length} units — ${mix}`, rera: String(f.rera || '').trim(), ptype: f.ptype, rateOn: f.rateOn === 'sba' ? 'sba' : 'carpet', value: 0, vars: 0, stage, start: f.start, end: f.end, fend: f.end, plan: 0, act: 0, pm: '—', se: '—', margin: null, from: 'Sales & CRM', at: tsNow(), by: meName() };
        S.projects.push(p); S.gates = S.gates || {}; S.gates[pid] = Array.from({ length: stage }, (_, i) => ({ i, date: TODAY, by: meName(), note: 'Project set up from Sales & CRM' }));
        if (S.raciT && S.raci) S.raci[pid] = JSON.parse(JSON.stringify(S.raciT)); if (S.team) S.team[pid] = Object.fromEntries(Object.keys(S.team.P2 || { PM: 1 }).map(k => [k, '—']));
        const u = curUser(); if (u && u.scope && u.scope !== 'all' && u.scope !== 'loc') u.pids = [...new Set((u.pids || []).concat([pid]))]; }
      else if (launched && ex.stage < 6) U.forEach(x => { x.status = 'Not released'; });
      p.value = p.value || U.reduce((s, x) => s + unitVal(x), 0);
      S.units[pid] = U; typesAdd(U);
      S.crmCfg = S.crmCfg || {}; S.crmCfg.planFor = Object.assign({}, CM('planFor') || {}, { [pid]: f.plan });
      const csFrom = f.csm === 'preset' ? CSM_PRESET : f.csm && csmOf(f.csm).own ? S.crmCfg.csm[f.csm] : null, csName = f.csm === 'preset' ? CSM_PRESET.n : f.csm ? P(f.csm).short : '';
      if (csFrom) { S.crmCfg.csm = Object.assign({}, S.crmCfg.csm || {}, { [pid]: { gst: csFrom.gst, frFrom: csFrom.frFrom, frRate: csFrom.frRate, chg: JSON.parse(JSON.stringify(csFrom.chg)), at: tsNow(), by: meName(), ver: 1, hist: [{ at: tsNow(), by: meName(), sum: 'copied from ' + csName }] } }); if (!ex) p.value = U.reduce((s, x) => s + unitVal(x), 0); }
      log(`${ex ? 'Sales set up for' : 'New project'} ${p.code} ${p.name} from Sales & CRM: ${U.length} units (${mix}), payment manner ${f.plan}${csName ? ', cost sheet from ' + csName : ''}`, pid, 'Sales');
      S.pf = pid; S.salesTab = 'prj'; S.spjOpen = pid; S.spjTab = 'cs'; S.mstSubTab = 'cs'; /* lands on the project's page in Sales & CRM → Projects, Cost sheets tab (crm7.js) */ toast(`${p.code} · ${U.length} units added — next: prepare the cost sheets, then assign them to the units${ex && launched && ex.stage < 6 ? ' — released for sale when the project passes the launch gate' : ''}`);
    }, ex ? 'Add units' : 'Create project');
  const m = document.getElementById('mform'); if (m) { m.dataset.pid = ex ? ex.id : ''; m.addEventListener('change', ev => { if (ev.target && ev.target.name === 'setup') { const v = ev.target.value; closeOv(); prjNew(v ? { pid: v } : {}); } }); }
  invWire();
}

/* ---------- add more units to a project (a new block or more floors) ---------- */
function invMore(pid) { if (!prjCan()) { toast('Only the MD or the Sales Manager adds units'); return; } const p = P(pid); const U0 = S.units[pid] || []; const launched = p.stage >= 6;
  modal(`Add units — ${e(p.short)}`, rule(`${U0.length} units today. The basic rate is per sq ft of ${p.rateOn === 'sba' ? 'super built-up' : 'carpet'} area. The new units are added as <b>${launched ? 'Available' : 'Not released'}</b>; a unit number may not repeat.`) + invHtml({ blk: '', f0: 1, f1: 1 }),
    (f, form) => { const U = invGen(pid, invRead(form), launched, U0); if (typeof U === 'string') { toast(U); return false; }
      S.units[pid] = U0.concat(U); typesAdd(U); log(`${U.length} units added to ${p.short} (${U[0].no} … ${U[U.length - 1].no})`, pid, 'Sales'); toast(U.length + ' units added'); }, 'Add units');
  const m = document.getElementById('mform'); if (m) m.dataset.pid = pid; invWire(); }

/* ---------- one unit: cost sheet, edit, remove; price revision for unsold units ---------- */
/* a unit's price in one line for drop-downs: the basic price first, then floor rise and parking (owner, 12 Dec 2026) */
function uPriceTxt(u) { const park = Math.max(0, +u.park || 0); let fr = 0; try { fr = Math.round(frOf(u, u.pid).amt); } catch (x) { fr = 0; } const v = unitVal(u), basic = v - park - fr;
  return basic > 0 ? `basic ${inr(basic)}${fr ? ' + floor rise ' + inr(fr) : ''}${park ? ' + parking ' + inr(park) : ''}` : 'price ' + inr(v); }
function unitCostHtml(pid, u) { const fr = frOf(u, pid), A = uArea(u), basic = Math.round(A * u.rate), val = unitVal(u);
  const brk = `${A.toLocaleString('en-IN')} sq ft ${P(pid).rateOn === 'sba' && +u.sba > 0 ? 'super built-up' : 'carpet'} × ₹${u.rate.toLocaleString('en-IN')} = ${rsF(basic)}`;
  return `<dl class="kv"><dt>Scheme</dt><dd>${e(P(pid).name)}</dd><dt>Flat no.</dt><dd><b>${e(u.no)}</b> · ${floorLbl(u.floor)} · facing ${e(u.facing || '—')}</dd><dt>Type</dt><dd>${e(u.type)}</dd><dt>Area</dt><dd>${u.sba ? `Super built-up ${(+u.sba).toLocaleString('en-IN')} sq ft · ` : ''}carpet ${u.carpet.toLocaleString('en-IN')} sq ft</dd><dt>Parking</dt><dd>${e(parkTxt(u))}</dd></dl>` +
    costHtml(val, chgCalc(val, pid, u), null, 0, '', gstR(pid, u), pid, brk, u) +
    `<p class="sm muted">Cost sheet: <b>${e(csmOf(pid, u).name)}</b>${csmOf(pid, u).own ? '' : ' (company default — the project has no cost sheet of its own yet)'} · payment manner ${e((crmPlans()[planIdFor(pid)] || {}).n || '—')}.</p>`; }
/* the cost sheet PDF in the client's layout ("Final Price Schedule") — for a unit, a lead's offer or a booking */
function schedPdf(d) { crmInit(); const l = d.lead ? LEADOF(d.lead) : null, b = d.bid ? BK(d.bid) : null; const pid = b ? b.pid : l ? l.pid : d.pid; if (!pid) return;
  const u = b ? UNITOF(b) : (S.units[pid] || []).find(x => x.no === d.no); if (!u) return;
  const list = b ? b.list || b.value : unitVal(u), disc = b ? +b.disc || 0 : +d.disc || 0, val = b ? b.value : discPrice(list, disc);
  const chg = b ? bkChg(b) : chgCalc(val, pid, u), gr = b ? bkGstR(b) : gstR(pid, u), X = psOf(val, chg, gr, pid, u, { noFr: !!b }), n = x => Math.round(x).toLocaleString('en-IN'), cs = (b && b.cs) || {}; let k = 0;
  const rows = X.r1.map(x => [++k, x[0], n(x[1])]).concat([Object.assign(['', 'Sub Total', n(X.sub)], { __b: 1 })]).concat(X.r2.map(x => [++k, x[0], n(x[1])])).concat([Object.assign(['', 'Gross Total', n(X.gross)], { __b: 1 })]);
  const who = b ? ((b.apps || []).map(a => a.name).filter(Boolean).join(' & ') || b.cust) : l ? l.name : '';
  const meta = [['Scheme name', '"' + P(pid).name.toUpperCase() + '"'], ['Purchaser name', who || ' '], ['Flat no.', flatTxt(u)], ['Type', u.type]].concat(u.sba ? [['Super built-up area', n(u.sba) + ' sq ft']] : []).concat([['Carpet area', n(u.carpet) + ' sq ft']]).concat(disc > 0 ? [['List price', 'Rs ' + n(list)], ['Discount', pct(disc, 2) + ' (Rs ' + n(list - val) + ')']] : []);
  pdfSave('Price_schedule_' + u.no, crmPdf({ title: 'FINAL PRICE SCHEDULE', no: (b ? b.id + ' · ' : '') + 'Date : ' + TODAY.split('-').reverse().join('/'), meta, tables: [{ cols: [{ t: 'Sn', w: .07 }, { t: 'Payment particular', w: .68 }, { t: 'Amount (Rs.)', w: .25, num: 1 }], rows }],
    notes: [`GST ${gr}% on the basic price. Stamp duty, registration and DHC are paid by the purchaser directly at registration, at the rates then in force. The payment stages are in the Annexure-I.`].concat(b ? ['Prepared by: ' + (cs.prep ? cs.prep.by : '________') + '    Checked by (Accounts): ' + (cs.chk ? cs.chk.by : '________') + '    Finalised by (Director): ' + (cs.fin ? cs.fin.by : '________')] : []), sign2: 'Purchaser' })); }
function unitEdit(pid, no) { const U = S.units[pid] || [], u = U.find(x => x.no === no); if (!u) return; if (!prjCan()) { toast('Only the MD or the Sales Manager edits units'); return; }
  if (unitBusy(u)) { toast(`${u.no} is ${uSt(u.status).toLowerCase()} — its price is fixed on the booking and cannot be edited`); return; }
  const types = [...new Set(UT_SUG.concat(col0('types')).concat([u.type]))]; const sts = [['Not released', 'Not released'], ['Available', 'Available'], ['Not for Sale', 'Not for sale (owner share)']].filter(s => s[0] !== 'Available' || P(pid).stage >= 6 || u.status === 'Available');
  modal(`Edit unit ${e(u.no)} — ${e(P(pid).short)}`, fields([{ k: 'no', l: 'Unit number*', v: u.no, req: 1 }, { k: 'floor', l: 'Floor (0 = ground)*', type: 'number', min: 0, v: u.floor }, { k: 'type', l: 'Unit type*', type: 'select', o: types, v: u.type }, { k: 'carpet', l: 'Carpet area (sq ft)*', type: 'number', min: 0, v: u.carpet }, { k: 'sba', l: 'Super built-up area (sq ft)', type: 'number', min: 0, v: u.sba || '' }, { k: 'rate', l: 'Basic rate (₹ / sq ft)*', type: 'number', min: 0, v: u.rate },
    { k: 'facing', l: 'Facing (direction)', type: 'select', o: FACINGS.includes(u.facing) ? FACINGS : FACINGS.concat([u.facing || '']), v: u.facing || '' }, { k: 'parkT', l: 'Parking', type: 'select', o: PARK_T, v: u.parkT || (u.park ? 'Covered' : 'None') }, { k: 'parkN', l: 'Parking slots', type: 'number', min: 0, v: u.parkN != null ? u.parkN : u.park ? 1 : 0 }, { k: 'park', l: 'Parking charge ₹ (0 = included)', type: 'number', min: 0, v: u.park || 0 },
    { k: 'status', l: 'Status', type: 'select', o: sts, v: u.status }, { k: 'cs', l: 'Cost sheet', type: 'select', o: csOpts(pid), v: u.cs && cslOf(pid)[u.cs] ? u.cs : '' }]) + `<div id="uesum" style="margin-top:8px"></div>`,
    f => { const no2 = String(f.no || '').trim().toUpperCase(); if (!no2) { toast('Enter the unit number'); return false; }
      if (no2 !== u.no && unitEver(u)) { toast('This unit has a booking or lead history — its number cannot change'); return false; } if (no2 !== u.no && U.some(x => x.no === no2)) { toast(no2 + ' already exists'); return false; }
      if (!(+f.carpet > 0) || !(+f.rate > 0) || !/^\d+$/.test(String(f.floor))) { toast('Check the floor, carpet area and rate'); return false; } if (+f.sba && +f.sba < +f.carpet) { toast('The super built-up area is smaller than the carpet area'); return false; } if (P(pid).rateOn === 'sba' && !(+f.sba > 0)) { toast('Enter the super built-up area — the basic rate is quoted on it'); return false; }
      const nw = { no: no2, floor: +f.floor, type: f.type, carpet: +f.carpet, sba: +f.sba || 0, rate: +f.rate, facing: f.facing, parkT: f.parkT, parkN: f.parkT === 'None' ? 0 : Math.max(0, Math.round(+f.parkN || 0)), park: f.parkT === 'None' ? 0 : Math.round(+f.park || 0), status: f.status, cs: f.cs && cslOf(pid)[f.cs] ? f.cs : '' };
      const old = unitVal(u); const ch = Object.keys(nw).filter(k => String(u[k] == null ? '' : u[k]) !== String(nw[k])).map(k => `${k} ${u[k] == null ? '—' : u[k]} → ${nw[k]}`); if (!ch.length) { toast('Nothing changed'); return; }
      Object.assign(u, nw); if (!u.cs) delete u.cs; log(`Unit ${no}${no2 !== no ? ' → ' + no2 : ''} of ${P(pid).short} edited: ${ch.join('; ')} · list price ${inr(old)} → ${inr(unitVal(u))}`, pid, 'Sales'); toast(`${u.no} saved — list price ${inr(unitVal(u))}`); }, 'Save');
  const m = document.getElementById('mform'); const calc = () => { const fm = Object.fromEntries(new FormData(m).entries()); const x = { pid, cs: fm.cs || undefined, floor: +fm.floor || 0, carpet: +fm.carpet || 0, sba: +fm.sba || 0, rate: +fm.rate || 0, park: fm.parkT === 'None' ? 0 : +fm.park || 0 }; const b = m.querySelector('#uesum'); if (b) b.innerHTML = `<div class="rule" style="margin:0">List price ${rsF(unitVal(u))} → <b>${rsF(unitVal(x))}</b> (basic ${rsF(uArea(x) * x.rate)}${frOf(x, pid).amt ? ' + floor rise ' + rsF(frOf(x, pid).amt) : ''}${x.park ? ' + parking ' + rsF(x.park) : ''})</div>`; };
  if (m) { m.addEventListener('input', calc); m.addEventListener('change', calc); calc(); } }
function priceRev(pid) { if (!prjCan()) return; const U = (S.units[pid] || []).filter(u => !unitBusy(u)); if (!U.length) { toast('No unsold unit to reprice'); return; } const types = [...new Set(U.map(u => u.type))];
  modal(`Change prices — ${e(P(pid).short)}`, rule('Changes the basic rate of units that are not on hold, booked or sold. Bookings already made keep their price. Every change is written to the activity log.') + fields([{ k: 'type', l: 'Units', type: 'select', o: [['', 'All unsold units']].concat(types.map(t => [t, 'Unsold ' + t + ' units'])), v: '' }, { k: 'how', l: 'Change', type: 'select', o: [['set', 'Set the basic rate to (₹ / sq ft)'], ['pct', 'Raise or lower by % (−5 lowers)'], ['add', 'Raise or lower by ₹ per sq ft']], v: 'set' }, { k: 'v', l: 'Value*', type: 'number', req: 1, v: '' }]) + `<div id="prsum" style="margin-top:8px"></div>`,
    f => { const L = U.filter(u => !f.type || u.type === f.type), v = +f.v; if (f.v === '' || isNaN(v)) { toast('Enter the value'); return false; } const nr = r => Math.round(f.how === 'set' ? v : f.how === 'pct' ? r * (1 + v / 100) : r + v); if (L.some(u => !(nr(u.rate) > 0))) { toast('The new rate must be above zero'); return false; }
      const b0 = L.reduce((s, u) => s + unitVal(u), 0); L.forEach(u => { u.rate = nr(u.rate); }); const b1 = L.reduce((s, u) => s + unitVal(u), 0);
      log(`Price change on ${P(pid).short}: ${L.length} unsold ${f.type || ''} units, ${f.how === 'set' ? 'basic rate set to ₹' + v + '/sq ft' : f.how === 'pct' ? (v > 0 ? '+' : '') + v + '%' : (v > 0 ? '+' : '') + '₹' + v + '/sq ft'} · list value ${inr(b0)} → ${inr(b1)}`, pid, 'Sales'); toast(`${L.length} units repriced`); }, 'Apply');
  const m = document.getElementById('mform'); const calc = () => { const fm = Object.fromEntries(new FormData(m).entries()); const L = U.filter(u => !fm.type || u.type === fm.type), v = +fm.v; const b = m.querySelector('#prsum'); if (!b) return; if (fm.v === '' || isNaN(v)) { b.innerHTML = `<span class="sm muted">${L.length} units · list value ${rsF(L.reduce((s, u) => s + unitVal(u), 0))}</span>`; return; }
    const nr = r => Math.round(fm.how === 'set' ? v : fm.how === 'pct' ? r * (1 + v / 100) : r + v); const b1 = L.reduce((s, u) => s + unitVal(Object.assign({}, u, { rate: nr(u.rate) })), 0); b.innerHTML = `<div class="rule" style="margin:0">${L.length} units · list value ${rsF(L.reduce((s, u) => s + unitVal(u), 0))} → <b>${rsF(b1)}</b></div>`; };
  if (m) { m.addEventListener('input', calc); m.addEventListener('change', calc); calc(); } }

/* ---------- Units tab: price list under the inventory grid ---------- */
function unitListCard(pid) { const U = S.units[pid] || []; if (!U.length) return ''; const can = prjCan(); const W = S.wbs && S.wbs[pid];
  const tb = table([{ t: 'Unit', f: u => `<b>${e(u.no)}</b><div class="sm muted">${floorLbl(u.floor)}</div>` }, { t: 'Type', f: u => `${e(u.type)}<div class="sm muted">facing ${e(u.facing || '—')}</div>` }, { t: 'Area sq ft', ml: 'Area sq ft', num: 1, f: u => `${u.carpet.toLocaleString('en-IN')}<div class="sm muted">${u.sba ? 'SBA ' + (+u.sba).toLocaleString('en-IN') : 'carpet'}</div>` }, { t: 'Basic rate', ml: 'Rate ₹/sq ft', num: 1, f: u => '₹' + u.rate.toLocaleString('en-IN') }, { t: 'Parking', f: u => `<span class="sm">${e(parkTxt(u))}</span>` }, { t: 'Cost sheet', f: u => `<span class="sm">${e(csmOf(pid, u).name)}</span>${can && !unitBusy(u) ? `<div><button type="button" class="btn sm" style="margin-top:4px" data-act="csAssign1" data-pid="${pid}" data-no="${e(u.no)}">Assign</button></div>` : unitBusy(u) ? '<div class="sm muted">fixed by booking</div>' : ''}` }, { t: 'List price', num: 1, f: u => `<b>${inr(unitVal(u))}</b>` }, { t: 'Status', f: u => pill(uSt(u.status), u.status === 'Available' ? 'good' : u.status === 'Hold' ? 'warn' : 'info') },
    { t: '', f: u => `<span class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm" data-act="unitCost" data-pid="${pid}" data-no="${e(u.no)}">Cost sheet</button>${can && !unitBusy(u) ? `<button class="btn sm" data-act="unitEdit" data-pid="${pid}" data-no="${e(u.no)}">Edit</button>` : ''}</span>` }], U);
  const by = {}; U.forEach(u => { const x = by[u.type] = by[u.type] || { n: 0, av: 0, lo: Infinity, hi: 0 }; x.n++; if (u.status === 'Available') x.av++; const v = unitVal(u); x.lo = Math.min(x.lo, v); x.hi = Math.max(x.hi, v); });
  const sum = `<div class="sm" style="margin:0 0 8px">${Object.entries(by).map(([t, x]) => `<b>${e(t)}</b> ${x.n} (${x.av} available) · ${inr(x.lo)}${x.hi !== x.lo ? '–' + inr(x.hi) : ''}`).join(' &nbsp;·&nbsp; ')}</div>`;
  const acts = can ? `<button class="btn sm" data-act="unitMore" data-pid="${pid}">+ Add units</button> <button class="btn sm" data-act="unitPrice" data-pid="${pid}">Change prices</button>` : '';
  return (W ? '' : rule(`<b>No WBS yet.</b> Construction-linked payment stages fall due from the project WBS. The planning team assigns it in Planning → Project WBS.`)) + card(`Price list · ${U.length} units`, sum + `<details${U.length <= 24 ? ' open' : ''}><summary class="sm" style="cursor:pointer;margin-bottom:6px">Show every unit with its price</summary>${tb}</details>`, acts); }

Object.assign(ACT15, {
  prjNew: () => prjNew({}),
  csPdf: d => schedPdf(d),
  invAdd: () => { const box = document.getElementById('invrows'); if (!box) return; box.insertAdjacentHTML('beforeend', invRowHtml(null)); invCalc(); },
  invDel: d => { const r = document.querySelector(`.invrowe[data-i="${d.i}"]`); if (r) r.remove(); invCalc(); },
  unitMore: d => invMore(d.pid),
  unitPrice: d => priceRev(d.pid),
  unitEdit: d => { closeOv(); unitEdit(d.pid, d.no); },
  unitCost: d => { const u = (S.units[d.pid] || []).find(x => x.no === d.no); if (!u) return; closeOv(); drawer(`Cost sheet — ${e(u.no)}`, unitCostHtml(d.pid, u) + `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn pri" data-act="csPdf" data-pid="${d.pid}" data-no="${e(u.no)}">Cost sheet PDF</button><button class="btn" data-act="annexPdf" data-pid="${d.pid}" data-no="${e(u.no)}">Annexure-I PDF</button><button class="btn" data-act="unitView" data-pid="${d.pid}" data-no="${e(u.no)}">Unit details</button></div>`); },
});
/* the unit drawer gets the cost sheet and edit buttons; the Annexure-I sample can be printed for one unit */
(() => { const uv = ACT15.unitView; ACT15.unitView = d => { uv(d); const u = (S.units[d.pid] || []).find(x => x.no === d.no); const dr = document.querySelector('.drawer'); if (!u || !dr) return; const box = dr.querySelector('.row'); if (!box) return;
  box.insertAdjacentHTML('beforeend', `<button class="btn" data-act="unitCost" data-pid="${d.pid}" data-no="${e(u.no)}">Cost sheet</button>${prjCan() && !unitBusy(u) ? `<button class="btn" data-act="unitEdit" data-pid="${d.pid}" data-no="${e(u.no)}">Edit unit</button>` : ''}`); };
  const ap = ACT15.annexPdf; ACT15.annexPdf = d => { if (d.pid && d.no && !d.bid && !d.lead) { crmInit(); const u = (S.units[d.pid] || []).find(x => x.no === d.no); if (!u) return; const v = unitVal(u); return annexPdfOf({ pid: d.pid, value: v, plan: planIdFor(d.pid), chg: chgCalc(v, d.pid), gstR: gstR(d.pid, u), cust: '', unit: u, ref: 'Price · ' + u.no }); } return ap(d); }; })();

/* ---------- several cost sheets per project, assigned unit by unit (owner, 12 Dec 2026) ----------
   Step 1 (MD): Sales & CRM → Settings → Masters → "+ New cost sheet" (e.g. one per unit type or size), kept in S.crmCfg.csl[pid].
   Step 2 (MD, Sales Manager): "Assign cost sheets" — in Sales & CRM → Units or Masters → Cost sheets — sets u.cs unit by unit or for a
   whole unit type. A unit without one uses the project's standard cost sheet. Units on hold, booked or sold keep theirs. */
const csUnits = (pid, sid) => (S.units[pid] || []).filter(u => (u.cs || '') === (sid || ''));
const csOpts = pid => [['', 'Standard']].concat(Object.entries(cslOf(pid)).map(([k, v]) => [k, v.n]));
function cslCard(pid) {
  const L = cslOf(pid), U = S.units[pid] || []; const rows = [{ id: '', n: 'Standard', m: csmOf(pid) }].concat(Object.keys(L).map(id => ({ id, n: L[id].n, m: csmOf(pid, { cs: id }) })));
  const tb = table([{ t: 'Cost sheet', f: r => `<b>${e(r.n)}</b><div class="sm muted">${r.id ? e(r.id) : 'for units with no other cost sheet'}</div>` },
    { t: 'GST · floor rise', f: r => `${r.m.gst}%<div class="sm muted">${r.m.frRate ? '₹' + r.m.frRate + '/sq ft above floor ' + r.m.frFrom : 'no floor rise'}</div>` },
    { t: 'Charges', f: r => `<span class="sm">${r.m.chg.map(c => e(c[0]) + ' ' + e(csFmt(c))).join(' · ')}</span>` },
    { t: 'Units', num: 1, f: r => csUnits(pid, r.id).length },
    { t: '', f: r => isAdm() ? `<span class="row" style="gap:4px;flex-wrap:nowrap">${r.id ? `<button class="btn sm" data-act="cslEdit" data-pid="${pid}" data-id="${e(r.id)}">Edit</button><button class="btn sm" data-act="cslDel" data-pid="${pid}" data-id="${e(r.id)}">Delete</button>` : `<button class="btn sm" data-act="csmEdit" data-pid="${pid}">Edit</button>`}</span>` : '' }], rows);
  const std = csUnits(pid, '').length;
  return card(`Cost sheets for units — ${e(P(pid).short)}`, rule(`<b>1.</b> Prepare a cost sheet for each kind of unit whose charges differ (by type, size, facing or anything else). <b>2.</b> Assign them to the units in Sales & CRM → Pre sales → Units. ${U.length ? `<b>${std} of ${U.length} units</b> use the standard cost sheet.` : 'This project has no units yet.'}`) + tb,
    (isAdm() ? `<button class="btn sm" data-act="cslNew" data-pid="${pid}">+ New cost sheet</button>` : '') + (prjCan() && U.length ? `<button class="btn sm pri" data-act="csAssign" data-pid="${pid}">Assign to units</button>` : ''));
}
csmCard = (orig => pid => orig(pid).replace('Cost sheet — ', 'Standard cost sheet — '))(csmCard);
/* Masters page under horizontal tabs (owner, 12 Dec 2026): the chosen project's payment plan, standard cost sheet and unit
   cost sheets, then the company-wide plan library, settings and drop-down lists. The open tab is screen-only (S.mstSubTab). */
function mstTabs(pid) { const pr = pid && P(pid); const n = pr ? Object.keys(cslOf(pid)).length : 0;
  return (pr ? [['pm', 'Payment plan'], ['cs', 'Cost sheets' + (n ? ` (${n + 1})` : '')]] : []).concat([['lib', 'Payment plan library'], ['set', 'Lead & collection settings'], ['lists', 'Drop-down lists']]); }
/* Masters → Cost sheets (owner, 12 Dec 2026): choose the project, see every cost sheet prepared for it (the standard one and
   the named ones), create a new one under that project, and open any of them in the client's price-sheet layout.
   The tab shows only the list; View opens a sheet in a side panel (owner, 12 Dec 2026). */
const csU0 = (pid, sid) => Object.assign({ pid }, PM_EG_U, sid ? { cs: sid } : {});
const csGross = (pid, sid) => { const u = csU0(pid, sid); return psOf(PM_EG, chgCalc(PM_EG, pid, u), gstR(pid, u), pid).gross; };
function csTplTab(pid) {
  const L = cslOf(pid), U = S.units[pid] || []; const ids = [''].concat(Object.keys(L));
  const psel = `<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 12px"><label for="cs-prj" class="sm muted" style="margin:0">Project</label><select id="cs-prj" data-bind="pf" aria-label="Project" style="min-width:240px;max-width:100%">${crmPids().map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${e(x.code + ' · ' + x.short)}</option>`).join('')}</select><span class="sm muted">${ids.length} cost sheet${ids.length > 1 ? 's' : ''} · ${U.length} unit${U.length === 1 ? '' : 's'}${U.length ? ` · ${csUnits(pid, '').length} on the standard sheet` : ''}</span></div>`;
  const rows = ids.map(id => ({ id, n: id ? L[id].n : 'Standard', m: csmOf(pid, csU0(pid, id)) }));
  const tb = table([{ t: 'Cost sheet', f: r => `<b>${e(r.n)}</b><div class="sm muted">${r.id ? e(r.id) : 'for units with no other cost sheet'}</div>` },
    { t: 'GST · floor rise', f: r => `${r.m.gst}%<div class="sm muted">${r.m.frRate ? '₹' + r.m.frRate + '/sq ft above floor ' + r.m.frFrom : 'no floor rise'}</div>` },
    { t: 'Charges', f: r => `<span class="sm">${r.m.chg.map(c => e(c[0]) + ' ' + e(csFmt(c))).join(' · ')}</span>` },
    { t: 'Units', num: 1, f: r => csUnits(pid, r.id).length },
    { t: 'Gross total of its units', ml: 'Gross total', num: 1, f: r => { const L = csUnits(pid, r.id); if (!L.length) return `<span class="sm muted">no unit yet</span>`; const g = L.map(u => { const v = unitVal(u); return psOf(v, chgCalc(v, pid, u), gstR(pid, u), pid).gross; }); const lo = Math.min(...g), hi = Math.max(...g); return lo === hi ? rsF(lo) : `${rsF(lo)} –<br>${rsF(hi)}`; } },
    { t: '', f: r => `<span class="row" style="gap:4px;flex-wrap:nowrap"><button type="button" class="btn sm pri" data-act="csView" data-pid="${pid}" data-id="${e(r.id)}">View</button>${isAdm() ? `<button type="button" class="btn sm" data-act="cslCopy" data-pid="${pid}" data-id="${e(r.id)}" title="New cost sheet filled from this one">Copy</button>` : ''}${isAdm() ? (r.id ? `<button type="button" class="btn sm" data-act="cslEdit" data-pid="${pid}" data-id="${e(r.id)}">Edit</button><button type="button" class="btn sm" data-act="cslDel" data-pid="${pid}" data-id="${e(r.id)}">Delete</button>` : `<button type="button" class="btn sm" data-act="csmEdit" data-pid="${pid}">Edit</button>`) : ''}</span>` }], rows);
  const list = card(`Cost sheets — ${e(P(pid).short)}`, psel + rule(`<b>1.</b> Prepare a cost sheet for each kind of unit whose charges differ (by type, size, facing or anything else) with <b>+ New cost sheet</b>. <b>2.</b> Assign them to the units with <b>Assign to units</b> here, or in Pre sales → Units (<b>Assign cost sheets</b>, the price list or Edit unit). Units without one use the standard cost sheet.${isAdm() ? '' : ' Only the Director prepares cost sheets.'}`) + tb,
    (isAdm() ? `<button type="button" class="btn sm pri" data-act="cslNew" data-pid="${pid}">+ New cost sheet</button>` : '') + (prjCan() && U.length ? `<button type="button" class="btn sm" data-act="csAssign" data-pid="${pid}">Assign to units</button>` : ''));
  return list;
}
function csDetail(pid, sid) {
  /* the example is a real unit of the project — one on this sheet, else the first unit (owner, 12 Dec 2026: "how is it taking 68 L") —
     and the ₹68,00,000 sample only while the project has no units */
  const UU = csUnits(pid, sid), eu0 = UU[0] || (S.units[pid] || [])[0]; const u = eu0 ? Object.assign({}, eu0, { cs: sid || undefined }) : csU0(pid, sid); const EGV = eu0 ? unitVal(u) : PM_EG;
  const m = csmOf(pid, u), ch = chgCalc(EGV, pid, u), X = psOf(EGV, ch, m.gst, pid, eu0 ? u : null); const last = m.hist && m.hist[m.hist.length - 1];
  const egTxt = eu0 ? `unit <b>${e(eu0.no)}</b> (${e(eu0.type)}, ${(+eu0.carpet).toLocaleString('en-IN')} sq ft carpet${eu0.sba ? ', ' + (+eu0.sba).toLocaleString('en-IN') + ' sq ft super built-up' : ''}) — ${e(uPriceTxt(u))}` : `basic price ${rsF(PM_EG)}, ${PM_EG_U.sba.toLocaleString('en-IN')} sq ft super built-up (a sample — this project has no units yet)`;
  const kv = `<dl class="kv"><dt>GST on the sale amount</dt><dd>${m.gst}%</dd><dt>Floor rise</dt><dd>${m.frRate ? inr(m.frRate) + ' per sq ft for each floor above floor ' + m.frFrom : 'None'}</dd><dt>Set</dt><dd>${m.own ? (sid ? 'Cost sheet ' + e(sid) : 'For this project') + (m.at ? ` · ${e(m.by || '')} ${fds(String(m.at).slice(0, 10))}` : '') + (last && last.sum ? `<div class="sm muted">Last change: ${e(last.sum)}</div>` : '') : '<b style="color:var(--warn)">Not set for this project yet: the company default charges apply</b>'}</dd><dt>Units on it</dt><dd>${UU.length ? `${UU.length} · <span class="sm">${e(UU.slice(0, 12).map(x => x.no).join(', '))}${UU.length > 12 ? ' …' : ''}</span>` : 'None yet'}</dd></dl>`;
  const tbl = table([{ t: 'Charge', f: c => `<b>${e(c[0])}</b>` }, { t: 'Basis', f: c => c[1] === 'Fixed' ? 'Fixed' : c[1] === PSF ? `₹${e(c[2])} per sq ft of super built-up area` : `${e(c[2])}% of sale amount${+c[3] ? '<div class="sm muted">maximum ' + inr(+c[3]) + '</div>' : ''}` }, { t: 'Payable at', f: c => `<span class="sm">${e(c[4])}</span>` }, { t: 'Collected by', f: c => `<span class="sm">${c[5] === 'Company' ? 'Company' : 'Paid directly by the customer'}</span>` }, { t: eu0 ? 'On ' + e(eu0.no) : 'On ' + rsF(PM_EG), num: 1, f: c => rsF((ch.find(x => x.n === c[0]) || {}).amt || 0) }], m.chg, { empty: 'No charges.' });
  const prev = `<div class="code" style="margin:0 0 6px">AS ON THE PRICE SHEET</div><p class="sm muted" style="margin:0 0 8px">Example: ${egTxt}.</p>${costHtml(EGV, ch, null, 0, '', m.gst, pid, '', eu0 ? u : null)}`;
  return `${kv}<div class="code" style="margin:14px 0 6px">CHARGES</div>${tbl}<div style="margin-top:16px">${prev}</div><p class="sm" style="margin:12px 0">Gross total of the example: <b>${rsF(X.gross)}</b>. Bookings already made keep their charges and GST.</p>` +
    `<div class="row" style="gap:6px;flex-wrap:wrap">${isAdm() ? `<button type="button" class="btn pri" data-act="csEditGo" data-pid="${pid}" data-id="${e(sid)}">Edit</button>` : ''}<button type="button" class="btn" data-act="close">Close</button></div>`;
}
/* on phones the tab row scrolls sideways: keep the open tab in view */
const mstSeen = () => setTimeout(() => { const b = document.querySelector('[data-act="mstSub"].on'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, 60);
mstTab = function (pid) { const T = mstTabs(pid); let t = S.mstSubTab === 'csu' ? 'cs' : S.mstSubTab; if (!T.some(x => x[0] === t)) t = T[0][0];
  const bar = `<div class="tabs" role="tablist" aria-label="Masters" style="margin:2px 0 14px">${T.map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === t}" class="${k === t ? 'on' : ''}" data-act="mstSub" data-v="${k}">${e(n)}</button>`).join('')}</div>`;
  const body = t === 'pm' ? pmCard(pid) : t === 'cs' ? csTplTab(pid) : t === 'lib' ? mstLibCard() : t === 'set' ? mstSetCard() : mstLists();
  return mstRule() + bar + body; };
function csAssign(pid) {
  if (!prjCan()) { toast('Only the MD or the Sales Manager assigns cost sheets'); return; } const U = S.units[pid] || []; if (!U.length) return;
  const O = csOpts(pid), opt = v => O.map(o => `<option value="${e(o[0])}" ${o[0] === v ? 'selected' : ''}>${e(o[1])}</option>`).join('');
  const types = [...new Set(U.map(u => u.type))];
  const byType = `<div class="form" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${types.map(t => `<div class="f"><label>All unsold ${e(t)} units (${U.filter(u => u.type === t && !unitBusy(u)).length})</label><select data-ty="${e(t)}"><option value="__">— choose to set them all —</option>${opt('__')}</select></div>`).join('')}</div>`;
  const row = u => `<tr data-no="${e(u.no)}" data-ty="${e(u.type)}"><td><b>${e(u.no)}</b><div class="sm muted">${floorLbl(u.floor)}<span class="mshow"> · ${e(u.type)}</span></div></td><td class="mhide">${e(u.type)}<div class="sm muted">${u.carpet.toLocaleString('en-IN')} sq ft${u.sba ? ' · SBA ' + (+u.sba).toLocaleString('en-IN') : ''}</div></td><td>${unitBusy(u) ? `${e(csmOf(pid, u).name)}<div class="sm muted">${e(uSt(u.status))} — kept</div>` : `<select name="u:${e(u.no)}" class="csu" aria-label="Cost sheet of ${e(u.no)}">${opt(u.cs && cslOf(pid)[u.cs] ? u.cs : '')}</select>`}<div class="sm mshow cstot"></div></td><td class="num mhide cstot"></td></tr>`;
  /* owner, 12 Dec 2026 ("no assign option in front of a unit"): the units that can take a cost sheet come first, each with its own choice;
     units on hold, booked or sold follow, folded, with the reason they cannot be changed */
  const free = U.filter(u => !unitBusy(u)), busy = U.filter(unitBusy);
  const thd = `<tr><th>Unit</th><th class="mhide">Type · area</th><th>Cost sheet<span class="mshow sm muted"> · gross total</span></th><th class="num mhide">Gross total</th></tr>`;
  const rows = (free.length ? `<div class="code" style="margin:12px 0 6px">UNSOLD UNITS — CHOOSE THE COST SHEET OF EACH (${free.length})</div><div class="tbl"><table style="width:100%;min-width:0"><tbody>${thd}${free.map(row).join('')}</tbody></table></div>` : `<div class="empty" style="margin-top:10px">Every unit is on hold, booked or sold — there is no unsold unit to assign.</div>`) +
    (busy.length ? `<details style="margin-top:12px"><summary class="sm" style="cursor:pointer">Units on hold, booked or sold (${busy.length}) — their cost sheet is fixed by the booking and cannot be changed here</summary><div class="tbl" style="margin-top:6px"><table style="width:100%;min-width:0"><tbody>${thd}${busy.map(row).join('')}</tbody></table></div></details>` : '');
  modal(`Assign cost sheets — ${e(P(pid).short)}`, rule(`Choose the cost sheet of each unit, or set all unsold units of a type at once. Units on hold, booked or sold keep theirs — their price is on the booking. ${Object.keys(cslOf(pid)).length ? '' : '<b>Only the standard cost sheet exists so far</b> — the MD prepares more in Sales & CRM → Projects & units → the project → Cost sheets.'}`) + byType +
    rows,
    f => { const ch = U.filter(u => !unitBusy(u)).map(u => [u, f['u:' + u.no] != null ? f['u:' + u.no] : (u.cs || '')]).filter(([u, v]) => (u.cs || '') !== v && (v === '' || cslOf(pid)[v]));
      if (!ch.length) { toast('Nothing changed'); return; } const by = {}; ch.forEach(([u, v]) => { if (v) u.cs = v; else delete u.cs; const n = v ? cslOf(pid)[v].n : 'Standard'; (by[n] = by[n] || []).push(u.no); });
      log(`Cost sheets assigned on ${P(pid).short}: ${Object.entries(by).map(([n, L]) => `${L.length} unit${L.length > 1 ? 's' : ''} → ${n} (${L.slice(0, 4).join(', ')}${L.length > 4 ? ' …' : ''})`).join('; ')}`, pid, 'Sales'); toast(`${ch.length} unit${ch.length > 1 ? 's' : ''} updated`); }, 'Save');
  const m = document.getElementById('mform'); if (!m) return;
  const calc = () => m.querySelectorAll('tr[data-no]').forEach(tr => { const u = U.find(x => x.no === tr.dataset.no); const s = tr.querySelector('.csu'); const t = s ? Object.assign({}, u, { cs: s.value || undefined }) : u; const v = unitVal(t); const g = rsF(psOf(v, chgCalc(v, pid, t), gstR(pid, t), pid).gross); tr.querySelectorAll('.cstot').forEach(c => { c.textContent = g; }); });
  m.addEventListener('change', ev => { const t = ev.target; if (t && t.dataset && t.dataset.ty && t.value !== '__') m.querySelectorAll(`tr[data-ty="${CSS.escape(t.dataset.ty)}"] .csu`).forEach(s => { s.value = t.value; }); calc(); }); calc(); }
/* Sales & CRM → Units (owner, 12 Dec 2026: cost sheets stay inside Sales & CRM, not on the Planning project page):
   which cost sheet each unit uses, with Assign cost sheets */
function unitCsCard(pid) { const U = S.units[pid] || []; const L = cslOf(pid); const ids = [''].concat(Object.keys(L));
  const rows = ids.map(id => ({ id, n: id ? L[id].n : 'Standard', U: csUnits(pid, id) })).filter(r => r.id || r.U.length);
  const tb = table([{ t: 'Cost sheet', f: r => `<b>${e(r.n)}</b>` }, { t: 'Units', num: 1, f: r => r.U.length }, { t: 'Unit types', f: r => `<span class="sm">${e([...new Set(r.U.map(u => u.type))].join(', ') || '—')}</span>` }, { t: 'Gross total range', num: 1, f: r => { if (!r.U.length) return '—'; const g = r.U.map(u => { const v = unitVal(u); return psOf(v, chgCalc(v, pid, u), gstR(pid, u), pid).gross; }); const lo = Math.min(...g), hi = Math.max(...g); return lo === hi ? rsF(lo) : `${rsF(lo)} – ${rsF(hi)}`; } }], rows);
  return card(`Units & cost sheets · ${U.length} units`, tb + (Object.keys(L).length ? '' : `<p class="sm muted" style="margin:8px 0 0">Only the standard cost sheet exists. The MD prepares more in Sales & CRM → Projects & units → the project → Cost sheets; then assign them here.</p>`),
    `${isAdm() ? `<button class="btn sm" data-act="salesGo" data-pid="${pid}" data-v="mst">Prepare cost sheets</button>` : ''}${prjCan() ? `<button class="btn sm pri" data-act="csAssign" data-pid="${pid}">Assign cost sheets</button>` : ''}`); }
/* the Units section of Sales & CRM shows it above the price list */
unitListCard = (orig => pid => ((S.units[pid] || []).length ? unitCsCard(pid) : '') + orig(pid))(unitListCard);
Object.assign(ACT15, {
  cslNew: d => csmEditor(d.pid, null, { isNew: 1 }),
  /* Copy: a new cost sheet of the same project filled from this one — change what differs and save */
  cslCopy: d => { const L = cslOf(d.pid); if (d.id && !L[d.id]) return; const base = 'Copy of ' + (d.id ? L[d.id].n : 'Standard'); const used = new Set(Object.values(L).map(x => x.n.toLowerCase())); let n = base, k = 2; while (used.has(n.toLowerCase())) n = `${base} (${k++})`;
    closeOv(); csmEditor(d.pid, d.id ? 'cs:' + d.id : 'std', { isNew: 1, n }); },
  cslEdit: d => csmEditor(d.pid, null, { sid: d.id }),
  cslDel: d => { if (!isAdm()) return; const L = cslOf(d.pid), x = L[d.id]; if (!x) return; const n = (S.units[d.pid] || []).filter(u => u.cs === d.id).length;
    if (n) { toast(`${n} unit${n > 1 ? 's use' : ' uses'} "${x.n}" — assign them another cost sheet first`); return; }
    modal(`Delete cost sheet "${e(x.n)}"?`, rule('No unit uses it. Bookings keep their own figures. The deletion is written to the activity log.'), () => { const c = Object.assign({}, L); delete c[d.id]; S.crmCfg.csl = Object.assign({}, S.crmCfg.csl, { [d.pid]: c }); log(`Cost sheet ${d.id} "${x.n}" of ${P(d.pid).short} deleted`, d.pid, 'Sales'); toast('Deleted'); }, 'Delete'); },
  csAssign: d => { closeOv(); csAssign(d.pid); },
  /* one unit: choose its cost sheet, with the gross total of each choice */
  csAssign1: d => { if (!prjCan()) return; const u = (S.units[d.pid] || []).find(x => x.no === d.no); if (!u) return; if (unitBusy(u)) { toast(`${u.no} is ${uSt(u.status).toLowerCase()} — its cost sheet is fixed by the booking`); return; }
    const v = unitVal(u), g = id => { const t = Object.assign({}, u, { cs: id || undefined }); const w = unitVal(t); return psOf(w, chgCalc(w, d.pid, t), gstR(d.pid, t), d.pid).gross; };
    closeOv(); modal(`Cost sheet of unit ${e(u.no)}`, `<p class="sm muted" style="margin:0 0 10px">${e(u.type)} · ${floorLbl(u.floor)} · ${u.carpet.toLocaleString('en-IN')} sq ft · basic price ${rsF(v)}</p>` + fields([{ k: 'cs', l: 'Cost sheet', type: 'select', w: 1, o: csOpts(d.pid).map(([k, n]) => [k, `${n} — gross total ${rsF(g(k))}`]), v: u.cs && cslOf(d.pid)[u.cs] ? u.cs : '' }]) + `<p class="sm muted">${Object.keys(cslOf(d.pid)).length ? 'The gross total shown is this unit\'s price on each cost sheet.' : 'Only the standard cost sheet exists so far — the MD prepares more on the Cost sheets tab.'}</p>`,
      f => { const nv = f.cs || ''; if ((u.cs || '') === nv) { toast('Nothing changed'); return; } if (nv && !cslOf(d.pid)[nv]) return; if (nv) u.cs = nv; else delete u.cs; log(`Cost sheet of unit ${u.no} (${P(d.pid).short}) set to ${nv ? cslOf(d.pid)[nv].n : 'Standard'}`, d.pid, 'Sales'); toast(`${u.no}: ${nv ? cslOf(d.pid)[nv].n : 'Standard'}`); }, 'Save'); },
  salesGo: d => { S.pf = d.pid; S.salesTab = d.v; if (d.v === 'mst') S.mstSubTab = 'cs'; location.hash = '#sales'; rerender(); mstSeen(); },
  mstSub: d => { S.mstSubTab = d.v; rerender(); mstSeen(); },
  csView: d => { const L = cslOf(d.pid); if (d.id && !L[d.id]) return; closeOv(); drawer(`${e(d.id ? L[d.id].n : 'Standard cost sheet')} — ${e(P(d.pid).short)}`, csDetail(d.pid, d.id || '')); const dr = document.querySelector('.drawer'); if (dr) dr.classList.add('wide'); },
  csEditGo: d => { closeOv(); if (d.id) csmEditor(d.pid, null, { sid: d.id }); else csmEditor(d.pid, null); },
});
