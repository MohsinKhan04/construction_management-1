/* ================= trade-wise quantity take-off from drawings (BOQ vs drawing check) ================= */
// measurement modes: nos = count · len = nos × L · area = nos × L × B · wall = nos × 2(L+B) × H − deductions · ceil = nos × L × B · vol = nos × L × B × H
const TRADES = {
  Plumbing: { col: '#0EA5E9', items: [
    ['CPVC pipe 15 mm (hot & cold water)', 'rm', 'len'], ['CPVC pipe 20 mm', 'rm', 'len'], ['CPVC pipe 25 mm', 'rm', 'len'], ['UPVC SWR pipe 110 mm (soil & waste)', 'rm', 'len'], ['UPVC SWR pipe 75 mm', 'rm', 'len'], ['UPVC rainwater pipe 110 mm', 'rm', 'len'],
    ['European WC with flush valve', 'nos', 'nos'], ['Indian WC', 'nos', 'nos'], ['Wash basin with pillar cock', 'nos', 'nos'], ['Urinal with sensor', 'nos', 'nos'], ['Kitchen sink (SS)', 'nos', 'nos'], ['Floor trap / nahani trap', 'nos', 'nos'], ['Health faucet', 'nos', 'nos'], ['Overhead water tank (PVC) 1000 L', 'nos', 'nos'], ['Inspection chamber 450×450', 'nos', 'nos'], ['Gully trap chamber', 'nos', 'nos']] },
  Painting: { col: '#EC4899', items: [
    ['Internal wall – acrylic emulsion (2 coats over putty & primer)', 'm²', 'wall'], ['Ceiling – acrylic emulsion', 'm²', 'ceil'], ['External wall – weatherproof exterior emulsion', 'm²', 'wall'], ['Wall putty 2 coats', 'm²', 'wall'], ['Enamel paint on doors & frames', 'm²', 'area'], ['Enamel paint on MS grills / railings', 'm²', 'area'], ['Texture paint (feature wall)', 'm²', 'area'], ['Epoxy floor coating', 'm²', 'area']] },
  Electrical: { col: '#F59E0B', items: [
    ['Light point wiring (1.5 sq mm FRLS)', 'nos', 'nos'], ['Fan point wiring', 'nos', 'nos'], ['6 A socket point', 'nos', 'nos'], ['16 A power point (AC / geyser)', 'nos', 'nos'], ['PVC conduit 25 mm concealed', 'rm', 'len'], ['Cable 4C × 16 sq mm Al armoured', 'rm', 'len'], ['Distribution board 8-way TPN', 'nos', 'nos'], ['LED panel light 2×2', 'nos', 'nos'], ['LED downlight 12 W', 'nos', 'nos'], ['Earthing pit (chemical)', 'nos', 'nos'], ['Data / CCTV point', 'nos', 'nos'], ['Street light pole with fixture', 'nos', 'nos']] },
  'Windows & doors': { col: '#8B5CF6', items: [
    ['Aluminium sliding window with glass (W1)', 'm²', 'area'], ['UPVC casement window (W2)', 'm²', 'area'], ['Ventilator with louvres (V1)', 'm²', 'area'], ['MS grill for windows', 'm²', 'area'], ['Flush door shutter 35 mm with frame (D1)', 'nos', 'nos'], ['Main door – teak frame & shutter', 'nos', 'nos'], ['FRP toilet door (D2)', 'nos', 'nos'], ['Rolling shutter (MS)', 'm²', 'area'], ['Granite window sill', 'rm', 'len']] },
};
const TK_MODE = { nos: 'Count', len: 'Nos × length', area: 'Nos × width × height', wall: 'Room walls: nos × 2(L+B) × H − openings', ceil: 'Nos × L × B', vol: 'Nos × L × B × H' };
function tkQty(x) {
  const n = +x.nos || 0, L = +x.l || 0, B = +x.b || 0, H = +x.h || 0, D = +x.ded || 0;
  if (x.direct) return +x.qty || 0;
  const v = x.mode === 'nos' ? n : x.mode === 'len' ? n * L : x.mode === 'area' || x.mode === 'ceil' ? n * L * B : x.mode === 'wall' ? n * 2 * (L + B) * H - D : n * L * B * H;
  return Math.max(0, Math.round(v * 100) / 100);
}
const unitN = u => (typeof normUnit === 'function' ? normUnit(u) : String(u || '').toLowerCase());
function tkAutoMatch(q, x) {
  const words = s => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !/^(with|and|for|the|over|nos|mm)$/.test(w));
  const tw = words(x.desc + ' ' + (x.trade === 'Painting' ? 'paint painting' : x.trade === 'Electrical' ? 'electrical wiring point' : x.trade === 'Plumbing' ? 'plumbing pipe sanitary' : 'window door'));
  let best = null, bs = 0;
  q.items.forEach(i => { if (i.tkoId || unitN(i.unit) !== unitN(x.unit)) return; const iw = words(i.desc); const s = tw.filter(w => iw.some(y => y.startsWith(w.slice(0, 5)) || w.startsWith(y.slice(0, 5)))).length; if (s > bs) { bs = s; best = i; } });
  return bs >= 2 ? best : null;
}
function tkItem(q, x) { if (x.boq === '-') return null; if (x.boq) return q.items.find(i => i.no === x.boq) || null; return tkAutoMatch(q, x); }
function tkStatus(q, x) {
  const it = tkItem(q, x); const qty = tkQty(x); if (!it) return ['Missing in BOQ', 'bad', null];
  if (it.tkoId === x.id) return ['Added to BOQ as missing', 'warn', null, qty, it];
  const tot = (q.tko || []).filter(y => tkItem(q, y) === it).reduce((s, y) => s + tkQty(y), 0);
  const d = it.qty ? (tot - it.qty) / it.qty * 100 : 100; return [Math.abs(d) <= 2 ? 'Matches BOQ' : 'Qty mismatch', Math.abs(d) <= 2 ? 'good' : 'warn', d, tot, it];
}

function tkoCard(q, lock) {
  const k = enqKey(q); q.tko = q.tko || []; const tr = (S.tkTrade || {})[k] || 'All';
  const rows = q.tko.filter(x => tr === 'All' || x.trade === tr);
  const sumT = t => { const L = q.tko.filter(x => x.trade === t); return { n: L.length, miss: L.filter(x => tkStatus(q, x)[0] === 'Missing in BOQ').length, mm: L.filter(x => tkStatus(q, x)[0] === 'Qty mismatch').length }; };
  const inp = (x, f, w, type) => lock ? (x[f] ?? '') : `<input class="tkin" type="${type || 'number'}" step="any" value="${x[f] ?? ''}" data-tk="${k}|${x.id}|${f}" style="width:${w}px" aria-label="${f}">`;
  const opts = x => `<select class="tkin" style="max-width:190px" data-tk="${k}|${x.id}|boq" aria-label="Matched BOQ item" ${lock ? 'disabled' : ''}><option value="">Auto${!x.boq && tkAutoMatch(q, x) ? ' → ' + e(tkAutoMatch(q, x).no) : ''}</option><option value="-" ${x.boq === '-' ? 'selected' : ''}>Not in BOQ</option>${q.items.filter(i => unitN(i.unit) === unitN(x.unit)).map(i => `<option value="${e(i.no)}" ${x.boq === i.no ? 'selected' : ''}>${e(i.no)} · ${e(i.desc.slice(0, 38))}</option>`).join('')}</select>`;
  return card('Trade quantity take-off from drawings — plumbing, painting, electrical, windows & doors',
    `<div class="tktrades">${['All'].concat(Object.keys(TRADES)).map(t => { const s = t === 'All' ? null : sumT(t); return `<button class="tkchip ${tr === t ? 'on' : ''}" style="--tc:${t === 'All' ? 'var(--sec)' : TRADES[t].col}" data-act="tkTrade" data-k="${k}" data-v="${t}"><b>${t}</b><span>${t === 'All' ? q.tko.length + ' lines' : s.n + ' lines' + (s.miss ? ` · ${s.miss} missing` : '') + (s.mm ? ` · ${s.mm} mismatch` : '')}</span></button>`; }).join('')}</div>` +
    (rows.length ? table([
      { t: 'Trade', f: x => `<span class="tkdot" style="--tc:${TRADES[x.trade].col}"></span><span class="sm">${e(x.trade)}</span>` },
      { t: 'Item / location', f: x => `${lock ? `<b class="sm">${e(x.desc)}</b>` : `<input class="tkin" type="text" value="${e(x.desc)}" data-tk="${k}|${x.id}|desc" style="width:180px" aria-label="Description">`}<div class="sm muted">${lock ? e(x.loc || '') : `<input class="tkin" type="text" placeholder="Location / room / mark" value="${e(x.loc || '')}" data-tk="${k}|${x.id}|loc" style="width:180px;margin-top:3px" aria-label="Location">`}</div>` },
      { t: 'Drg', f: x => lock ? e(x.drg || '') : `<input class="tkin" type="text" value="${e(x.drg || '')}" data-tk="${k}|${x.id}|drg" style="width:62px" aria-label="Drawing ref">` },
      { t: 'Measurement', f: x => x.direct ? `<span class="sm muted">direct qty</span>` : `<div class="tkmeas">${inp(x, 'nos', 52)}${x.mode !== 'nos' ? `<span>×</span>${inp(x, 'l', 58)}` : ''}${/area|wall|ceil|vol/.test(x.mode) ? `<span>${x.mode === 'wall' ? '+' : '×'}</span>${inp(x, 'b', 58)}` : ''}${/wall|vol/.test(x.mode) ? `<span>×H</span>${inp(x, 'h', 52)}` : ''}${x.mode === 'wall' ? `<span>−</span>${inp(x, 'ded', 58)}` : ''}</div><div class="sm muted">${TK_MODE[x.mode]}</div>` },
      { t: 'Drawing qty', num: 1, f: x => x.direct && !lock ? `${inp(x, 'qty', 80)} <span class="sm">${e(x.unit)}</span>` : `<b>${tkQty(x).toLocaleString('en-IN')}</b> <span class="sm">${e(x.unit)}</span>` },
      { t: 'BOQ item', f: x => opts(x) },
      { t: 'BOQ qty', num: 1, f: x => { const s = tkStatus(q, x); return s[4] ? `${(+s[4].qty).toLocaleString('en-IN')}${s[3] !== tkQty(x) ? `<div class="sm muted">take-off total ${s[3].toLocaleString('en-IN')}</div>` : ''}` : '—'; } },
      { t: 'Result', f: x => { const s = tkStatus(q, x); return pill(s[0], s[1]) + (s[2] != null && s[0] !== 'Matches BOQ' ? `<div class="sm" style="color:var(--bad)">${s[2] >= 0 ? '+' : ''}${s[2].toFixed(1)}%</div>` : '') + (s[0] !== 'Matches BOQ' ? `<div style="margin-top:4px">${qBtnT(q, x, lock)}</div>` : ''); } },
      { t: '', f: x => lock ? '' : `<button class="x" data-act="tkDel" data-k="${k}" data-id="${x.id}" aria-label="Remove line">×</button>` },
    ], rows) : `<div class="empty" style="padding:18px">No ${tr === 'All' ? '' : tr.toLowerCase() + ' '}take-off lines yet. Add the quantities measured from the drawings — they are compared with the BOQ automatically.</div>`),
    lock ? pill('BOQ finalised — take-off locked', 'good') : `<button class="btn sm pri" data-act="tkAdd" data-k="${k}" data-v="${tr === 'All' ? 'Plumbing' : tr}">+ Add ${tr === 'All' ? '' : tr.toLowerCase() + ' '}quantity</button>${q.tko.length ? `<button class="btn sm" data-act="tkApply" data-k="${k}">Apply take-off to BOQ check →</button>` : ''}<span class="sm muted">Lines matched to a BOQ item are summed and compared (±2%). Lines not in the BOQ can be added as “Missing in BOQ” items for a client query.</span>`, true);
}

document.addEventListener('change', ev => {
  const t = ev.target; if (!t.dataset || !t.dataset.tk) return; const [k, id, f] = t.dataset.tk.split('|'); const q = enqByKey(k); const x = (q.tko || []).find(y => y.id === id); if (!x) return;
  x[f] = ['desc', 'loc', 'drg', 'boq'].includes(f) ? t.value : (t.value === '' ? '' : +t.value); save(); later();
});
const ACT14 = {
  tkTrade: d => { S.tkTrade = S.tkTrade || {}; S.tkTrade[d.k] = d.v; rerender(); },
  tkDel: d => { const q = enqByKey(d.k); q.tko = q.tko.filter(x => x.id !== d.id); rerender(); },
  tkAdd: d => {
    const q = enqByKey(d.k); const trade = TRADES[d.v] ? d.v : 'Plumbing'; const lib = TRADES[trade].items;
    const drgs = q.docs.filter(x => x.type === 'Drawing').map(x => x.name.split(' ')[0]);
    modal(`Add ${trade.toLowerCase()} quantity from drawing`, fields([
      { k: 'trade', l: 'Trade', type: 'select', o: Object.keys(TRADES), v: trade },
      { k: 'item', l: 'Item', type: 'select', o: lib.map((x, i) => [String(i), `${x[0]} (${x[1]})`]).concat([['custom', 'Other — type below']]) },
      { k: 'custom', l: 'Other item description' }, { k: 'cunit', l: 'Unit (other item)', type: 'select', o: ['nos', 'rm', 'm²', 'm³', 'kg', 'LS'] },
      { k: 'loc', l: 'Location / room / mark (e.g. Ground floor toilets, W1)' }, { k: 'drg', l: 'Drawing ref', type: drgs.length ? 'select' : 'text', o: drgs.length ? [''].concat(drgs) : undefined },
      { k: 'nos', l: 'Nos', type: 'number', v: 1 }, { k: 'l', l: 'Length / width (m)', type: 'number' }, { k: 'b', l: 'Breadth / height (m)', type: 'number' }, { k: 'h', l: 'Height (m) — walls / volume', type: 'number' }, { k: 'ded', l: 'Deduct openings (m²) — walls', type: 'number' }, { k: 'qty', l: 'Or enter total quantity directly', type: 'number' },
    ]) + `<p class="sm muted" id="tk-hint" style="margin-top:8px"></p>`,
      f => {
        const tl = TRADES[f.trade].items; const li = f.item === 'custom' ? null : tl[+f.item] || tl[0];
        const x = { id: 'T' + Date.now().toString(36) + Math.floor(Math.random() * 99), trade: f.trade, desc: li ? li[0] : (f.custom || 'Item from drawing'), unit: li ? li[1] : f.cunit, mode: li ? li[2] : (f.cunit === 'nos' ? 'nos' : f.cunit === 'rm' ? 'len' : f.cunit === 'm³' ? 'vol' : 'area'), loc: f.loc, drg: f.drg, nos: f.nos === '' ? 1 : +f.nos, l: f.l === '' ? '' : +f.l, b: f.b === '' ? '' : +f.b, h: f.h === '' ? '' : +f.h, ded: f.ded === '' ? '' : +f.ded, boq: '' };
        if (f.qty !== '' && f.qty != null && +f.qty > 0) { x.direct = true; x.qty = +f.qty; }
        q.tko = q.tko || []; q.tko.push(x); S.tkTrade = S.tkTrade || {}; S.tkTrade[d.k] = f.trade;
        const s = tkStatus(q, x); elog(q, `Take-off: ${x.trade} – ${x.desc} ${tkQty(x)} ${x.unit}${x.loc ? ' at ' + x.loc : ''} → ${s[0]}`); toast(`${tkQty(x)} ${x.unit} added · ${s[0]}`);
      }, 'Add quantity');
    // live hint & item list per trade
    const tSel = document.getElementById('f-trade'), iSel = document.getElementById('f-item'), hint = document.getElementById('tk-hint');
    const fill = () => { const tl = TRADES[tSel.value].items; iSel.innerHTML = tl.map((x, i) => `<option value="${i}">${e(x[0])} (${x[1]})</option>`).join('') + '<option value="custom">Other — type below</option>'; show(); };
    const show = () => { const tl = TRADES[tSel.value].items; const li = iSel.value === 'custom' ? null : tl[+iSel.value]; hint.textContent = li ? 'Measured as: ' + TK_MODE[li[2]] + ' → ' + li[1] : 'Other item: enter measurements or the total quantity.'; };
    if (tSel && iSel) { tSel.addEventListener('change', fill); iSel.addEventListener('change', show); show(); }
  },
  tkApply: d => {
    const q = enqByKey(d.k); let upd = 0, add = 0; const by = new Map();
    (q.tko || []).forEach(x => { const it = tkItem(q, x); if (it && it.tkoId === x.id) { it.drgQty = tkQty(x); return; } if (it) { by.set(it, (by.get(it) || 0) + tkQty(x)); return; }
      if (x.added) return; q.items.push({ no: 'N' + (q.items.filter(i => /^N/.test(i.no)).length + 1), desc: `${x.desc}${x.loc ? ' – ' + x.loc : ''} (${x.trade})`, unit: x.unit, qty: 0, drgQty: tkQty(x), chk: 'Missing in BOQ', drg: x.drg || '', mat: 0, lab: 0, h: 0, lift: false, remark: 'From drawing take-off', tkoId: x.id }); x.boq = q.items[q.items.length - 1].no; x.added = 1; add++; });
    by.forEach((tot, it) => { it.drgQty = Math.round(tot * 100) / 100; const dv = it.qty ? Math.abs(tot - it.qty) / it.qty * 100 : 100; it.chk = dv <= 2 ? 'OK' : 'Qty mismatch'; it.remark = (it.remark && !/take-off/.test(it.remark) ? it.remark + ' · ' : '') + 'Qty from drawing take-off'; upd++; });
    elog(q, `Take-off applied to BOQ check: ${upd} BOQ item(s) updated, ${add} missing item(s) added`); toast(`${upd} BOQ item(s) updated · ${add} missing item(s) added — raise queries for the exceptions`); rerender();
  },
};

/* demo take-off on the Rathi Textiles enquiry */
function seedTko(q) {
  if (q.tko) return; const L = (trade, i, o) => { const li = TRADES[trade].items[i]; return Object.assign({ id: 'T' + trade[0] + i + (o.loc || '').length, trade, desc: li[0], unit: li[1], mode: li[2], boq: '' }, o); };
  q.tko = [L('Plumbing', 6, { loc: 'Admin block toilets', drg: 'GA-01', nos: 8 }), L('Plumbing', 3, { loc: 'Admin block – soil stack & lines', drg: 'GA-01', nos: 6, l: 14 }), L('Painting', 0, { loc: 'Admin block – 6 rooms 6×5 m', drg: 'GA-01', nos: 6, l: 6, b: 5, h: 3.2, ded: 32 }), L('Painting', 2, { loc: 'Factory shed – side walls', drg: 'GA-01', nos: 1, l: 140, b: 40, h: 8, ded: 120 }), L('Electrical', 0, { loc: 'Admin block', drg: 'GA-01', nos: 64 }), L('Electrical', 4, { loc: 'Admin block conduiting', drg: 'GA-01', nos: 1, l: 820 }), L('Windows & doors', 0, { loc: 'W1 – admin block 1.5 × 1.2', drg: 'GA-01', nos: 18, l: 1.5, b: 1.2 }), L('Windows & doors', 4, { loc: 'D1 – admin block', drg: 'GA-01', nos: 14 })];
}
const _enqTabBodyT = enqTabBody;
enqTabBody = function (q, tab, lock) { const b = _enqTabBodyT(q, tab, lock); if (tab !== 'check' || !q.items.length) return b; if (q.id === 'ENQ/26-27/037') seedTko(q); return b + tkoCard(q, q.stg >= 4 || !!q.boqFinal); };
