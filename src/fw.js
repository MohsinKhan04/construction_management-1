/* ================= Formwork (shuttering) area per m³ of concrete, by type of member =================
   Each member type has its own inputs and formula; the sheet shows the working with the numbers filled in.
   Contact area only (faces that touch concrete). Older sheets stored three shapes (sides / slab / beam) with L, W, D;
   they are read into the matching member type the first time the sheet is opened for editing. */
const FW_N = v => (+v || 0);
const fwNum = v => (+(+v).toFixed(4)).toLocaleString('en-IN', { maximumFractionDigits: 4 });
const FW_TYPES = {
  footing: { t: 'Isolated footing – vertical sides only', f: [['L', 'Length L'], ['B', 'Width B'], ['D', 'Depth D']],
    calc: g => ({ area: 2 * (FW_N(g.L) + FW_N(g.B)) * FW_N(g.D), vol: FW_N(g.L) * FW_N(g.B) * FW_N(g.D), af: '2 × (L + B) × D', an: `2 × (${fwNum(g.L)} + ${fwNum(g.B)}) × ${fwNum(g.D)}`, vf: 'L × B × D', vn: `${fwNum(g.L)} × ${fwNum(g.B)} × ${fwNum(g.D)}` }) },
  pcc: { t: 'PCC bed below footing / floor – edges only', f: [['L', 'Length L'], ['B', 'Width B'], ['t', 'Thickness t']],
    calc: g => ({ area: 2 * (FW_N(g.L) + FW_N(g.B)) * FW_N(g.t), vol: FW_N(g.L) * FW_N(g.B) * FW_N(g.t), af: '2 × (L + B) × t', an: `2 × (${fwNum(g.L)} + ${fwNum(g.B)}) × ${fwNum(g.t)}`, vf: 'L × B × t', vn: `${fwNum(g.L)} × ${fwNum(g.B)} × ${fwNum(g.t)}` }) },
  raft: { t: 'Raft / slab on grade – edges only (cast on PCC)', f: [['L', 'Length L'], ['B', 'Width B'], ['D', 'Thickness D']],
    calc: g => ({ area: 2 * (FW_N(g.L) + FW_N(g.B)) * FW_N(g.D), vol: FW_N(g.L) * FW_N(g.B) * FW_N(g.D), af: '2 × (L + B) × D', an: `2 × (${fwNum(g.L)} + ${fwNum(g.B)}) × ${fwNum(g.D)}`, vf: 'L × B × D', vn: `${fwNum(g.L)} × ${fwNum(g.B)} × ${fwNum(g.D)}` }) },
  column: { t: 'Column – rectangular (4 sides)', f: [['b', 'Width b'], ['d', 'Depth d'], ['H', 'Height H']],
    calc: g => ({ area: 2 * (FW_N(g.b) + FW_N(g.d)) * FW_N(g.H), vol: FW_N(g.b) * FW_N(g.d) * FW_N(g.H), af: '2 × (b + d) × H', an: `2 × (${fwNum(g.b)} + ${fwNum(g.d)}) × ${fwNum(g.H)}`, vf: 'b × d × H', vn: `${fwNum(g.b)} × ${fwNum(g.d)} × ${fwNum(g.H)}` }) },
  colr: { t: 'Column – circular', f: [['dia', 'Diameter'], ['H', 'Height H']],
    calc: g => ({ area: Math.PI * FW_N(g.dia) * FW_N(g.H), vol: Math.PI * FW_N(g.dia) ** 2 / 4 * FW_N(g.H), af: 'π × Dia × H', an: `3.1416 × ${fwNum(g.dia)} × ${fwNum(g.H)}`, vf: 'π × Dia² ÷ 4 × H', vn: `3.1416 × ${fwNum(g.dia)}² ÷ 4 × ${fwNum(g.H)}` }) },
  beam: { t: 'Beam / lintel – soffit + 2 sides', f: [['b', 'Width b'], ['D', 'Depth below slab D'], ['L', 'Length L']],
    calc: g => ({ area: (FW_N(g.b) + 2 * FW_N(g.D)) * FW_N(g.L), vol: FW_N(g.b) * FW_N(g.D) * FW_N(g.L), af: '(b + 2 × D) × L', an: `(${fwNum(g.b)} + 2 × ${fwNum(g.D)}) × ${fwNum(g.L)}`, vf: 'b × D × L', vn: `${fwNum(g.b)} × ${fwNum(g.D)} × ${fwNum(g.L)}` }) },
  gbeam: { t: 'Plinth / grade / tie beam on PCC – 2 sides only', f: [['b', 'Width b'], ['D', 'Depth D'], ['L', 'Length L']],
    calc: g => ({ area: 2 * FW_N(g.D) * FW_N(g.L), vol: FW_N(g.b) * FW_N(g.D) * FW_N(g.L), af: '2 × D × L', an: `2 × ${fwNum(g.D)} × ${fwNum(g.L)}`, vf: 'b × D × L', vn: `${fwNum(g.b)} × ${fwNum(g.D)} × ${fwNum(g.L)}` }) },
  slab: { t: 'Slab / chajja – soffit (+ edges if ticked)', f: [['L', 'Length L'], ['W', 'Width W'], ['t', 'Thickness t']], edge: 1,
    calc: g => { const e2 = !!g.edge; return { area: FW_N(g.L) * FW_N(g.W) + (e2 ? 2 * (FW_N(g.L) + FW_N(g.W)) * FW_N(g.t) : 0), vol: FW_N(g.L) * FW_N(g.W) * FW_N(g.t), af: e2 ? 'L × W + 2 × (L + W) × t' : 'L × W', an: e2 ? `${fwNum(g.L)} × ${fwNum(g.W)} + 2 × (${fwNum(g.L)} + ${fwNum(g.W)}) × ${fwNum(g.t)}` : `${fwNum(g.L)} × ${fwNum(g.W)}`, vf: 'L × W × t', vn: `${fwNum(g.L)} × ${fwNum(g.W)} × ${fwNum(g.t)}` }; } },
  grid: { t: 'Grid / waffle slab – per grid module', f: [['s', 'Rib spacing c/c s'], ['bw', 'Rib width bw'], ['dr', 'Rib depth below slab dr'], ['t', 'Top slab t']],
    calc: g => { const s = FW_N(g.s), bw = FW_N(g.bw), dr = FW_N(g.dr), t = FW_N(g.t); return { area: s * s + 4 * Math.max(0, s - bw) * dr, vol: s * s * t + dr * (2 * bw * s - bw * bw), af: 's² + 4 × (s − bw) × dr', an: `${fwNum(s)}² + 4 × (${fwNum(s)} − ${fwNum(bw)}) × ${fwNum(dr)}`, vf: 's² × t + dr × (2 × bw × s − bw²)', vn: `${fwNum(s)}² × ${fwNum(t)} + ${fwNum(dr)} × (2 × ${fwNum(bw)} × ${fwNum(s)} − ${fwNum(bw)}²)` }; } },
  wall: { t: 'Wall / retaining wall – both faces', f: [['L', 'Length L'], ['H', 'Height H'], ['t', 'Thickness t']],
    calc: g => ({ area: 2 * FW_N(g.L) * FW_N(g.H), vol: FW_N(g.L) * FW_N(g.H) * FW_N(g.t), af: '2 × L × H', an: `2 × ${fwNum(g.L)} × ${fwNum(g.H)}`, vf: 'L × H × t', vn: `${fwNum(g.L)} × ${fwNum(g.H)} × ${fwNum(g.t)}` }) },
};
/* member type from the analysis / item name, for sheets made before the member types existed */
function fwGuess(hint) {
  const h = String(hint || '').toLowerCase();
  return /waffle|grid slab|ribbed/.test(h) ? 'grid' : /circular col|round col/.test(h) ? 'colr' : /column|pedestal|pier/.test(h) ? 'column' : /grade beam|plinth beam|tie beam|ground beam/.test(h) ? 'gbeam' : /beam|lintel/.test(h) ? 'beam' : /chajja|slab|sunshade|landing|waist/.test(h) && !/plinth slab|slab on grade|on grade/.test(h) ? 'slab' : /raft|mat found|plinth slab|on grade/.test(h) ? 'raft' : /pcc|lean|blinding|1:4:8|1:5:10/.test(h) ? 'pcc' : /wall|retaining/.test(h) ? 'wall' : 'footing';
}
function geoNorm(g, hint) {
  const old = g && ((g.shape === 'slab' && g.t == null && g.D != null) || (g.shape === 'beam' && g.b == null && g.W != null));
  if (g && FW_TYPES[g.shape] && !old) return g;
  const L = FW_N(g && g.L), W = FW_N(g && g.W), D = FW_N(g && g.D);
  if (g && g.shape === 'slab') return { shape: 'slab', L, W, t: D, edge: false };
  if (g && g.shape === 'beam') return { shape: 'beam', b: W, D, L };
  const k = fwGuess(hint);
  if (!g) return { shape: k };
  return k === 'column' ? { shape: 'column', b: L, d: W, H: D } : k === 'gbeam' || k === 'beam' ? { shape: k, b: W, D, L } : k === 'pcc' ? { shape: 'pcc', L, B: W, t: D } : k === 'slab' ? { shape: 'slab', L, W, t: D, edge: false } : k === 'wall' ? { shape: 'wall', L, H: D, t: W } : k === 'colr' ? { shape: 'colr', dia: L, H: D } : k === 'grid' ? { shape: 'grid' } : { shape: k === 'raft' ? 'raft' : 'footing', L, B: W, D };
}
function fwCalc(g) { const T = g && FW_TYPES[g.shape]; if (!T) return null; const r = T.calc(g); r.ok = r.area > 0 && r.vol > 0; r.f = r.ok ? r.area / r.vol : null; return r; }
geoFactor = function (g) { const r = fwCalc(geoNorm(g, '')); return r && r.ok ? r.f : null; };
const fwHint = a => { const l = a && a.lib && (S.rateLib || []).find(x => x.code === a.lib); return (l ? l.name : '') + ' ' + (a && a.fwHint || ''); };
function fwPanel(a, ctx, ed, I, title) {
  let g = geoNorm(a.geo, fwHint(a) + ' ' + (title || ''));
  if (ed && g !== a.geo) a.geo = g; /* store in the new form so later edits land on the right fields */
  const T = FW_TYPES[g.shape]; const r = fwCalc(g); const fl = (a.mat || []).find(l => l.form); const cur = fl ? +fl.q || 0 : 0;
  const diff = r && r.ok && cur ? (cur - r.f) / r.f * 100 : null;
  const sel = ed ? `<select data-an="${ctx}~geo.shape" aria-label="Type of member">${Object.entries(FW_TYPES).map(([k, x]) => `<option value="${k}" ${k === g.shape ? 'selected' : ''}>${e(x.t)}</option>`).join('')}</select>` : `<b>${e(T.t)}</b>`;
  const ins = T.f.map(([k, lab]) => `<label class="fwin"><span>${e(lab)}</span>${I('geo.' + k, g[k], 70, 'number', 'any')} <span class="muted">m</span></label>`).join('') + (T.edge ? `<label class="fwin"><span>Edges</span>${ed ? `<input type="checkbox" data-an="${ctx}~geo.edge" ${g.edge ? 'checked' : ''} aria-label="Include edge formwork">` : (g.edge ? 'yes' : 'no')} <span class="muted">include</span></label>` : '');
  const work = r && r.ok ? `<div class="fwwork"><div>Shuttering area = ${T && r.af} = ${r.an} = <b>${fwNum(r.area)} m²</b></div><div>Concrete volume = ${r.vf} = ${r.vn} = <b>${fwNum(r.vol)} m³</b></div><div>Shuttering per m³ = ${fwNum(r.area)} ÷ ${fwNum(r.vol)} = <b>${fwNum(r.f)} m²/m³</b></div></div>` : `<div class="fwwork muted">Formula: shuttering area = ${(T.calc({ shape: g.shape })).af}; concrete volume = ${(T.calc({ shape: g.shape })).vf}. Enter the sizes in metres.</div>`;
  const cmp = r && r.ok && fl ? `<div class="sm" style="margin-top:6px">Formwork line in this sheet: <b>${fwNum(cur)} m²/m³</b>${Math.abs(diff) > 0.5 ? ` <span class="pill warn">differs by ${diff > 0 ? '+' : ''}${diff.toFixed(1)}% from the calculation</span>` : ' ' + pill('matches', 'good')}${ed && Math.abs(diff) > 0.5 ? ` <button type="button" class="btn sm pri" data-act="anGeo" data-ctx="${ctx}">Use ${fwNum(r.f)} for formwork qty</button>` : ''}</div>` : '';
  return `<div class="geo"><b class="sm">📐 Formwork (shuttering) per m³ of concrete</b><div class="row" style="gap:8px;margin-top:6px;flex-wrap:wrap;align-items:flex-end">${sel}${ins}</div>${work}${cmp}</div>`;
}
