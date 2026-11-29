/* ================= AI check of BOQ against drawings (Claude via the page's `sample` capability) ================= */
const DRG = {};           // per enquiry key: [{ name, kind, pages: [{ blob, url }] , note }] — kept for this session only
const AI_STATE = {};      // per enquiry key: { busy, err, chars }

/* ---------- demo drawings for ENQ/26-27/037 (generated so the check can be tried straight away) ---------- */
function drawSheet(title, rev, draw) {
  const c = document.createElement('canvas'); c.width = 1700; c.height = 1150; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(20, 20, c.width - 40, c.height - 40);
  g.lineWidth = 2; g.strokeRect(1150, 960, 530, 170); g.fillStyle = '#111'; g.font = 'bold 26px Arial'; g.fillText(title, 1165, 1000); g.font = '20px Arial'; g.fillText('Rathi Textiles – Factory shed + ETP, Butibori', 1165, 1035); g.fillText('Rev ' + rev + '  ·  Scale NTS  ·  All dimensions in m', 1165, 1065); g.fillText('Client consultant: Arch. drawing for tender', 1165, 1095);
  draw(g); return c;
}
function tbl(g, x, y, cols, rows, w) { g.font = 'bold 20px Arial'; g.lineWidth = 1.5; const h = 34; let cx = x; cols.forEach((t, i) => { g.strokeRect(cx, y, w[i], h); g.fillText(t, cx + 8, y + 23); cx += w[i]; }); g.font = '20px Arial'; rows.forEach((r, j) => { cx = x; r.forEach((t, i) => { g.strokeRect(cx, y + h * (j + 1), w[i], h); g.fillText(String(t), cx + 8, y + h * (j + 1) + 23); cx += w[i]; }); }); }
function demoDrawings() {
  return [
    ['GA-01 General arrangement', 'R0', g => { g.font = 'bold 30px Arial'; g.fillText('GENERAL ARRANGEMENT – PEB FACTORY SHED', 60, 75); g.lineWidth = 3; g.strokeRect(120, 140, 900, 720); g.lineWidth = 1; g.setLineDash([12, 8]); for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(120 + i * 112.5, 140); g.lineTo(120 + i * 112.5, 860); g.stroke(); } for (let j = 1; j < 6; j++) { g.beginPath(); g.moveTo(120, 140 + j * 120); g.lineTo(1020, 140 + j * 120); g.stroke(); } g.setLineDash([]); g.font = '22px Arial'; 'ABCDEFGHI'.split('').forEach((l, i) => g.fillText(l, 112 + i * 112.5, 125)); g.fillText('80.0 m', 520, 900); g.save(); g.translate(1050, 520); g.rotate(-Math.PI / 2); g.fillText('65.0 m', 0, 0); g.restore();
      g.font = 'bold 24px Arial'; g.fillText('NOTES', 1120, 170); g.font = '22px Arial'; ['1. PEB shed 80 m × 65 m, eave height 9.0 m.', '2. Roof: colour-coated sheeting 0.5 mm', '    – 5,600 m² (incl. overlaps).', '3. Floor: trimix 150 mm thk M25 – 5,200 m².', '4. PEB structure tonnage as per PEB', '    vendor design (not shown).', '5. Refer STR-02 for foundations,', '    ETP-03 for effluent plant,', '    SITE-04 for external works.'].forEach((t, i) => g.fillText(t, 1120, 210 + i * 34)); }],
    ['STR-02 Foundation & structure', 'R0', g => { g.font = 'bold 30px Arial'; g.fillText('FOUNDATION LAYOUT & FOOTING SCHEDULE', 60, 75); for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) { const x = 120 + i * 110, y = 140 + j * 100; g.strokeRect(x - 18, y - 18, 36, 36); g.font = '16px Arial'; g.fillText((j === 0 || j === 5) ? 'F1' : 'F2', x - 12, y + 40); } g.font = 'bold 24px Arial'; g.fillText('FOOTING SCHEDULE', 120, 790);
      tbl(g, 120, 805, ['Type', 'Nos', 'Size L×B×D (m)', 'PCC M10 (m³)', 'RCC M25 (m³)'], [['F1', 18, '3.0 × 3.0 × 0.75', 18.0, 230], ['F2', 36, '2.6 × 2.6 × 0.6', 134.0, 380], ['TOTAL', 54, '', '152.0', '610 (incl. pedestals)']], [110, 90, 230, 190, 280]);
      g.font = 'bold 24px Arial'; g.fillText('QUANTITY NOTES', 1150, 170); g.font = '22px Arial'; ['• Earthwork excavation in all soils:', '   2,400 m³ incl. working space.', '• PCC M10 below footings: 152 m³.', '• RCC M25 footings & pedestals: 610 m³.', '• Reinforcement Fe500D: 68 MT.', '• Concrete grade for footings: M25.', '• Plinth beams: see revision R1 (to follow).'].forEach((t, i) => g.fillText(t, 1150, 210 + i * 34)); }],
    ['ETP-03 Effluent treatment plant', 'R1', g => { g.font = 'bold 30px Arial'; g.fillText('EFFLUENT TREATMENT PLANT – PLAN & SCHEDULE', 60, 75); g.lineWidth = 3; g.strokeRect(150, 170, 360, 240); g.strokeRect(560, 170, 450, 240); g.strokeRect(150, 460, 300, 200); g.font = '22px Arial'; g.fillText('EQUALISATION TANK', 190, 290); g.fillText('12.0 × 8.0 × 4.0 m', 210, 325); g.fillText('AERATION TANK', 680, 290); g.fillText('15.0 × 8.0 × 4.5 m', 680, 325); g.fillText('CLARIFIER Ø 7.0 m', 190, 560);
      g.font = 'bold 24px Arial'; g.fillText('CONCRETE SCHEDULE', 150, 740); tbl(g, 150, 755, ['Element', 'Grade', 'Qty (m³)'], [['Base slabs', 'M30', 96], ['Walls', 'M30', 118], ['Clarifier', 'M30', 22], ['TOTAL', 'M30', 236]], [260, 120, 160]);
      g.font = '22px Arial'; ['• Waterproofing: crystalline admixture', '  + external membrane to all tanks.', '• Rev R1: aeration tank depth increased', '  from 4.0 m to 4.5 m.'].forEach((t, i) => g.fillText(t, 1100, 210 + i * 34)); }],
    ['SITE-04 Site plan', 'R0', g => { g.font = 'bold 30px Arial'; g.fillText('SITE PLAN – EXTERNAL WORKS', 60, 75); g.lineWidth = 2; g.setLineDash([16, 10]); g.strokeRect(80, 120, 1020, 800); g.setLineDash([]); g.lineWidth = 3; g.strokeRect(220, 240, 600, 480); g.lineWidth = 1.5; g.strokeRect(200, 220, 640, 520); g.font = '22px Arial'; g.fillText('PEB SHED', 470, 480); g.fillText('APRON 1.2 m wide', 600, 212); g.strokeRect(880, 600, 180, 220); g.fillText('ETP', 945, 715); g.fillStyle = '#ddd'; g.fillRect(80, 860, 1020, 50); g.fillStyle = '#111'; g.fillText('INTERNAL ROAD (by client)', 420, 893);
      g.font = 'bold 24px Arial'; g.fillText('NOTES', 1150, 170); g.font = '22px Arial'; ['1. Plinth protection / apron 1.2 m wide', '   all round the shed, 100 mm PCC', '   on rubble soling – 640 m².', '2. Plot boundary shown dashed — existing', '   compound wall by client, NOT in', '   contractor scope.', '3. Internal road by client.'].forEach((t, i) => g.fillText(t, 1150, 210 + i * 34)); }],
  ];
}
function ensureDemo(k) {
  if (k !== '037' || DRG[k]) return;
  DRG[k] = demoDrawings().map(([name, rev, fn]) => { const c = drawSheet(name.toUpperCase(), rev, fn); return { name, kind: 'demo', pages: [{ canvas: c, url: c.toDataURL('image/png') }] }; });
}
const pageBlob = p => p.blob ? Promise.resolve(p.blob) : new Promise(res => p.canvas.toBlob(b => res(b), 'image/png'));

/* ---------- capturing uploaded drawings ---------- */
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
async function loadPdfJs() { if (window.pdfjsLib) return window.pdfjsLib; const base = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/'; await loadScript(base + 'pdf.worker.min.js'); await loadScript(base + 'pdf.min.js'); window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js'; return window.pdfjsLib; }
async function pdfPages(file, max = 6) {
  const lib = await loadPdfJs(); const pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; const out = [];
  for (let n = 1; n <= Math.min(pdf.numPages, max); n++) { const pg = await pdf.getPage(n); const vp0 = pg.getViewport({ scale: 1 }); const sc = Math.min(3, 2200 / Math.max(vp0.width, vp0.height)); const vp = pg.getViewport({ scale: sc }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; out.push({ canvas: c, url: c.toDataURL('image/jpeg', 0.7) }); }
  return { pages: out, total: pdf.numPages };
}
document.addEventListener('change', async ev => {
  const t = ev.target; if (!t.dataset || t.dataset.up !== 'drg') return; const k = t.dataset.k; DRG[k] = DRG[k] || []; const files = [...t.files];
  for (const f of files) {
    const ent = { name: f.name, kind: 'upload', pages: [], note: '' }; DRG[k].push(ent);
    try {
      if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) { ent.note = 'Reading PDF…'; later(); const r = await pdfPages(f); ent.pages = r.pages; ent.note = r.total > r.pages.length ? `first ${r.pages.length} of ${r.total} pages` : `${r.total} page${r.total > 1 ? 's' : ''}`; }
      else if (/^image\/(png|jpe?g|webp|gif)$/i.test(f.type)) { ent.pages = [{ blob: f, url: URL.createObjectURL(f) }]; ent.note = 'image'; }
      else ent.note = 'Not readable by AI — upload as PDF or image (DWG/DXF need export to PDF)';
    } catch (x) { ent.note = 'Could not read this PDF here — export the sheet as an image and upload it'; }
    later();
  }
});

/* ---------- the AI call ---------- */
function aiPrompt(q, names) {
  const boq = q.items.map(i => ({ no: i.no, description: i.desc, unit: i.unit, qty: +i.qty || 0 }));
  return `You are a senior quantity surveyor at an Indian EPC contractor checking a client's tender BOQ against the tender drawings before pricing. Units are metric.

The attached images are the drawings, in this order: ${names.map((n, i) => `(${i + 1}) ${n}`).join('; ')}.

Client BOQ (JSON):
${JSON.stringify(boq)}

Do this:
1. For every BOQ item, find the quantity the drawings show or that can be worked out from their schedules, notes and dimensions. Compare with the BOQ quantity using a ±2% tolerance.
   status must be one of: "OK" (matches within 2%), "Qty mismatch", "Not in drawing" (no drawing shows this item or it is marked out of scope), "Unclear" (the drawings do not give enough to confirm).
2. List items the drawings show that are missing from the BOQ.
3. List any other discrepancies that matter for pricing (grade or specification differences, revisions, items marked by client / not in scope, missing drawings, unreadable areas).
Only report what you can actually read. Never invent a quantity — use null when it cannot be read. Quote the drawing number you relied on.

Reply with only this JSON:
{"summary":"two-sentence overview","items":[{"no":"<BOQ item no>","status":"OK|Qty mismatch|Not in drawing|Unclear","drawing":"<drawing no or null>","drawingQty":<number or null>,"note":"<what the drawing shows>"}],"missing":[{"desc":"...","unit":"...","drawingQty":<number or null>,"drawing":"...","note":"..."}],"other":["..."]}`;
}
const AI_ERR = { not_granted: 'Claude access for this page was not allowed. Turn it on from the page\'s permissions to use the AI check.', sampling_disabled: 'Claude is not available for this account or organisation.', images_unavailable: 'This view cannot send drawings to Claude. Open the page in claude.ai or the Claude app.', image_rejected: 'A drawing was rejected (too large or unsupported). Export it as a smaller PNG/JPEG and try again.', rate_limited: 'Usage limit reached for now — try again a little later.', prompt_too_large: 'The BOQ is too large for one check — split it and try again.', invalid_json: 'The AI reply could not be read. Try again.', refused: 'Claude declined this request. Check the drawings uploaded and try again.', session_expired: 'Please sign in again and retry.', empty_completion: 'No answer came back — try again with fewer drawings.' };
async function runAiCheck(k) {
  const q = enqByKey(k); ensureDemo(k); const st = AI_STATE[k] = { busy: true, err: null, chars: 0 }; rerender();
  let sm = null; try { sm = window.claude && window.claude.use ? await window.claude.use('sample') : null; } catch (x) { sm = null; }
  if (!sm) { st.busy = false; st.err = 'The AI check runs when this page is opened in Claude (claude.ai or the Claude app).'; rerender(); return; }
  let lim = null; try { lim = await sm.limits(); } catch (x) { lim = null; }
  if (!lim || !lim.images) { st.busy = false; st.err = AI_ERR.images_unavailable; rerender(); return; }
  const pages = (DRG[k] || []).flatMap(d => d.pages.map((p, i) => ({ p, name: d.name + (d.pages.length > 1 ? ' – page ' + (i + 1) : '') })));
  if (!pages.length) { st.busy = false; st.err = 'Upload the drawings (PDF or image) first — the AI reads the drawing sheets themselves.'; rerender(); return; }
  if (!q.items.length) { st.busy = false; st.err = 'Upload the client BOQ first.'; rerender(); return; }
  const send = pages.slice(0, lim.images.maxCount || 10); const blobs = await Promise.all(send.map(x => pageBlob(x.p)));
  const tier = (lim.modelTiers || []).includes('complex') ? 'complex' : 'default';
  try {
    const res = await sm.json(aiPrompt(q, send.map(x => x.name)), { images: blobs, modelTier: tier, cache: false, onText: ({ text }) => { st.chars = text.length; const el = document.getElementById('aiprog-' + k); if (el) el.textContent = `Reading the drawings… ${text.length.toLocaleString('en-IN')} characters of findings so far`; } });
    if (!res || !Array.isArray(res.items)) throw { code: 'invalid_json' };
    q.ai = { at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role] + ' (' + S.role + ')', pages: send.map(x => x.name), skipped: pages.length - send.length, res: { summary: String(res.summary || ''), items: res.items.filter(x => x && x.no != null).map(x => ({ no: String(x.no), status: String(x.status || 'Unclear'), drawing: x.drawing || '', drawingQty: x.drawingQty == null || x.drawingQty === '' ? null : +x.drawingQty, note: String(x.note || ''), done: false })), missing: (res.missing || []).map(x => ({ desc: String(x.desc || ''), unit: String(x.unit || ''), drawingQty: x.drawingQty == null ? null : +x.drawingQty, drawing: x.drawing || '', note: String(x.note || ''), done: false })), other: (res.other || []).map(String) } };
    const r = q.ai.res; elog(q, `AI BOQ check on ${send.length} drawing sheet(s): ${r.items.filter(x => x.status !== 'OK').length} item discrepancies, ${r.missing.length} missing from BOQ, ${r.other.length} other notes`);
  } catch (x) { st.err = AI_ERR[x && x.code] || 'The AI check could not finish (' + ((x && x.code) || 'error') + '). Try again.'; }
  st.busy = false; later();
}

/* ---------- applying findings ---------- */
const AI_TO_CHK = { 'OK': 'OK', 'Qty mismatch': 'Qty mismatch', 'Not in drawing': 'Not in drawing', 'Unclear': 'Pending' };
function aiAccept(q, f) { const it = q.items.find(i => String(i.no) === f.no); if (!it || f.done) return false; if (f.drawingQty != null) it.drgQty = f.drawingQty; if (f.drawing) it.drg = String(f.drawing).split(' ')[0]; it.chk = AI_TO_CHK[f.status] || 'Pending'; it.remark = ('AI: ' + f.note).slice(0, 200); f.done = true; return true; }
function similarItem(q, desc) { const w = s => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(x => x.length > 3); const d = w(desc); return q.items.find(i => { const iw = w(i.desc); return d.filter(x => iw.some(y => y.startsWith(x.slice(0, 5)) || x.startsWith(y.slice(0, 5)))).length >= 2; }); }
function aiAddMissing(q, m) { if (m.done) return; const ex = similarItem(q, m.desc); if (ex) { if (m.drawingQty != null) ex.drgQty = m.drawingQty; if (!/OK/.test(ex.chk)) ex.chk = 'Missing in BOQ'; ex.remark = ('AI: ' + m.note).slice(0, 200); m.done = true; return; } q.items.push({ no: 'N' + (q.items.filter(i => /^N/.test(i.no)).length + 1), desc: m.desc, unit: m.unit, qty: 0, drgQty: m.drawingQty, chk: 'Missing in BOQ', drg: String(m.drawing || '').split(' ')[0], an: null, remark: ('AI: ' + m.note).slice(0, 200) }); m.done = true; }

/* ---------- UI ---------- */
function aiCard(q, lock) {
  const k = enqKey(q); ensureDemo(k); const st = AI_STATE[k] || {}; const dr = DRG[k] || []; const r = q.ai && q.ai.res; const pages = dr.reduce((s, d) => s + d.pages.length, 0);
  const tone = s => s === 'OK' ? 'good' : s === 'Unclear' ? '' : 'warn';
  const th = dr.length ? `<div class="drgs">${dr.map(d => `<figure>${d.pages[0] ? `<img src="${d.pages[0].url}" alt="${e(d.name)}" data-act="drgView" data-k="${k}" data-n="${dr.indexOf(d)}">` : '<div class="nodrg">—</div>'}<figcaption><b>${e(d.name)}</b><small>${d.kind === 'demo' ? 'demo drawing' : e(d.note || '')}</small></figcaption></figure>`).join('')}</div>` : `<div class="empty sm">No drawing sheets in this session yet. Upload drawings as PDF or images above — DWG/DXF files must be exported to PDF first.</div>`;
  const results = r ? `<div class="stack" style="padding:0 16px 16px"><div class="rule"><b>AI summary · ${fdt(q.ai.at)} · ${e(q.ai.by)}</b><br>${e(r.summary)}<div class="sm muted" style="margin-top:4px">Read ${q.ai.pages.length} sheet(s): ${e(q.ai.pages.join(', '))}${q.ai.skipped ? ` · ${q.ai.skipped} more not sent (limit per check)` : ''}</div></div>
    ${table([{ t: 'Item', f: f => `<b>${e(f.no)}</b>` }, { t: 'BOQ description', f: f => { const it = q.items.find(i => String(i.no) === f.no); return `<span class="sm">${e(it ? it.desc : '—')}</span>`; } }, { t: 'BOQ qty', num: 1, f: f => { const it = q.items.find(i => String(i.no) === f.no); return it ? (+it.qty).toLocaleString('en-IN') + ' ' + e(it.unit) : '—'; } }, { t: 'Drawing qty (AI)', num: 1, f: f => f.drawingQty == null ? '<span class="muted">not readable</span>' : `<b>${f.drawingQty.toLocaleString('en-IN')}</b>` }, { t: 'Diff', num: 1, f: f => { const it = q.items.find(i => String(i.no) === f.no); if (!it || f.drawingQty == null || !+it.qty) return ''; const d = (f.drawingQty - it.qty) / it.qty * 100; return `<span style="color:${Math.abs(d) > 2 ? 'var(--bad)' : 'inherit'}">${d >= 0 ? '+' : ''}${d.toFixed(1)}%</span>`; } }, { t: 'AI finding', f: f => pill(f.status, tone(f.status)) }, { t: 'Drawing', f: f => `<span class="code">${e(f.drawing || '—')}</span>` }, { t: 'What the drawing shows', f: f => `<span class="sm">${e(f.note)}</span>` }, { t: '', f: f => f.done ? pill('Applied', 'good') : lock ? '' : `<button class="btn sm" data-act="aiAcc" data-k="${k}" data-no="${e(f.no)}">Apply</button>` }], r.items.slice().sort((a, b) => (a.status === 'OK') - (b.status === 'OK')))}
    ${r.missing.length ? `<div><div class="code" style="margin:6px 0">SHOWN IN DRAWINGS, MISSING FROM BOQ</div>${table([{ t: 'Item', f: m => `<b>${e(m.desc)}</b>` }, { t: 'Qty (AI)', num: 1, f: m => m.drawingQty == null ? '—' : m.drawingQty.toLocaleString('en-IN') + ' ' + e(m.unit) }, { t: 'Drawing', f: m => `<span class="code">${e(m.drawing)}</span>` }, { t: 'Note', f: m => `<span class="sm">${e(m.note)}</span>` }, { t: '', f: m => m.done ? pill('Added', 'good') : lock ? '' : `<button class="btn sm" data-act="aiMiss" data-k="${k}" data-i="${r.missing.indexOf(m)}">Add to BOQ check</button>` }], r.missing)}</div>` : ''}
    ${r.other.length ? `<div><div class="code" style="margin:6px 0">OTHER DISCREPANCIES</div><ul class="sm" style="margin:0;padding-left:18px">${r.other.map(o => `<li>${e(o)}</li>`).join('')}</ul></div>` : ''}
    <div class="row">${lock ? '' : `<button class="btn pri" data-act="aiAccAll" data-k="${k}">Apply all findings to the BOQ check</button><button class="btn" data-act="aiRaise" data-k="${k}">Apply & raise client queries</button>`}<span class="sm muted">AI findings are suggestions — PM – Commercial verifies each before the BOQ is finalised. Applied findings are marked in the BOQ check with an "AI:" remark.</span></div></div>` : '';
  const btn = st.busy ? `<button class="btn" disabled>Checking…</button>` : `<button class="btn pri" data-act="aiRun" data-k="${k}" ${!q.items.length || !pages ? 'disabled' : ''}>✨ ${r ? 'Re-run' : 'Run'} AI check against drawings</button>`;
  return card('AI check — BOQ against drawings', `<div style="padding:14px 16px" class="stack">${th}${st.busy && st.what !== 'extract' ? `<div class="rule"><b>Claude is reading ${pages} drawing sheet(s) against ${q.items.length} BOQ items…</b><div class="sm" id="aiprog-${k}">Sending drawings…</div></div>` : ''}${st.err ? `<div class="rule" style="border-color:var(--bad)"><b style="color:var(--bad)">AI check not run.</b> ${e(st.err)}</div>` : ''}</div>${results}`, btn, true);
}
function drgViewer(k, n) { const d = DRG[k][+n]; drawer(e(d.name), d.pages.map((p, i) => `<figure style="margin:0"><img src="${p.url}" alt="${e(d.name)} page ${i + 1}" style="width:100%;border:1px solid var(--line);border-radius:4px"><figcaption class="sm muted">${d.pages.length > 1 ? 'Page ' + (i + 1) : ''}</figcaption></figure>`).join('')); }

/* ---------- wiring ---------- */
const _enqTabBodyRA = enqTabBody;
enqTabBody = (q, tab, lock) => tab === 'docs' ? _enqTabBodyRA(q, tab, lock) + aiCard(q, lock) : tab === 'check' ? aiCard(q, lock) + _enqTabBodyRA(q, tab, lock) : _enqTabBodyRA(q, tab, lock);
const _enqNext = enqNextAction;
enqNextAction = (q, pend) => { const r = _enqNext(q, pend); if (!pend && !q.lost && (q.stg === 1 || q.stg === 2)) r.btn = `<button class="btn" data-act="aiRun" data-k="${enqKey(q)}">✨ AI check against drawings</button>` + (r.btn || ''); return r; };
const ACT6 = {
  aiRun: d => { S.enqTab = S.enqTab || {}; S.enqTab[d.k] = 'check'; runAiCheck(d.k); },
  aiAcc: d => { const q = enqByKey(d.k); const f = q.ai.res.items.find(x => x.no === d.no); if (aiAccept(q, f)) elog(q, `AI finding applied to item ${f.no}: ${f.status}`); if (q.stg === 1) q.stg = 2; rerender(); },
  aiAccAll: d => { const q = enqByKey(d.k); let n = 0; q.ai.res.items.forEach(f => { if (aiAccept(q, f)) n++; }); q.ai.res.missing.forEach(m => aiAddMissing(q, m)); if (q.stg === 1) q.stg = 2; elog(q, `${n} AI findings applied; ${q.ai.res.missing.length} missing item(s) added`); toast(`${n} findings applied — review the BOQ check`); rerender(); },
  aiRaise: d => { ACT6.aiAccAll(d); ACT4.raiseQ(d); },
  aiMiss: d => { const q = enqByKey(d.k); aiAddMissing(q, q.ai.res.missing[+d.i]); elog(q, 'Item missing from BOQ added from AI finding'); rerender(); },
  drgView: d => drgViewer(d.k, d.n),
};
