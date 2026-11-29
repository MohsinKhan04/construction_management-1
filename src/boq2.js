/* ================= BOQ Excel extraction → automatic AI check against drawings ================= */
const BOQRAW = {};   // per enquiry key: { file, sheets: { name: rows[][] } } — this session only
const HDR = { desc: /desc|particular|item of work|specification|name of (the )?item|scope|work item/i, qty: /^\s*(qty|quantity|qnty|quan|tender qty|boq qty)/i, unit: /^\s*(unit|uom|u\.?o\.?m)/i, no: /^\s*(sr|s\.?\s?no|sl\.?\s?no|item\s?no|item\s?code|no\.?|item|code|ref)\b/i, rate: /rate/i, amt: /amount|amt|value/i };
const UNITMAP = [[/^(cum|cu\.?\s?m|m3|m³|cubic\s?m)/i, 'm³'], [/^(sqm|sq\.?\s?m|m2|m²|square\s?m)/i, 'm²'], [/^(rmt|r\.?m|rm|mtr|metre|meter|lm|running)/i, 'rm'], [/^(mt|m\.t|ton|tonne|t)$/i, 'MT'], [/^(kg|kgs)/i, 'kg'], [/^(nos?|nr|each|ea|no\.)/i, 'nos'], [/^(ls|l\.s|lump|job|lot)/i, 'LS'], [/^(sqft|sft|sq\.?\s?ft)/i, 'sqft'], [/^(cft|cu\.?\s?ft)/i, 'cft'], [/^(pts?|points?)/i, 'pts'], [/^(bags?)/i, 'bags'], [/^(ltr|litre|l)$/i, 'ltr']];
const normUnit = u => { const s = String(u || '').trim(); const m = UNITMAP.find(([re]) => re.test(s)); return m ? m[1] : s; };
const num = v => { if (typeof v === 'number') return v; const s = String(v || '').replace(/[,₹\s]/g, ''); return /^-?\d+(\.\d+)?$/.test(s) ? +s : NaN; };
function findHeader(rows) {
  let best = null;
  for (let r = 0; r < Math.min(rows.length, 40); r++) {
    const cells = rows[r].map(c => String(c || '').trim()); const ix = {};
    cells.forEach((c, i) => { if (!c || c.length > 40) return; for (const k of ['qty', 'unit', 'desc', 'rate', 'amt', 'no']) { if (ix[k] == null && HDR[k].test(c) && !(k === 'no' && HDR.desc.test(c)) && !(k === 'desc' && HDR.qty.test(c))) { ix[k] = i; break; } } });
    const score = (ix.desc != null) * 3 + (ix.qty != null) * 3 + (ix.unit != null) + (ix.no != null) + (ix.rate != null);
    if (ix.desc != null && ix.qty != null && (!best || score > best.score)) best = { r, ix, score };
  }
  return best;
}
function extractRows(rows, sheet) {
  const h = findHeader(rows); if (!h) return null;
  const { ix } = h; const items = [], skipped = []; let section = '', last = null, secN = 0, n = 0, ptext = '', pno = '', lastRow = -9;
  for (let r = h.r + 1; r < rows.length; r++) {
    const row = rows[r] || []; const desc = String(row[ix.desc] ?? '').replace(/\s+/g, ' ').trim(); const qty = num(row[ix.qty]); const unit = ix.unit != null ? String(row[ix.unit] ?? '').trim() : ''; const no = ix.no != null ? String(row[ix.no] ?? '').trim() : '';
    if (!desc && !(qty > 0)) continue;
    if (/^(sub[\s-]?total|grand total|total\b|carried (over|forward)|brought forward|c\/f|b\/f)/i.test(desc) || (!desc && qty > 0)) { skipped.push({ row: r + 1, text: desc || '(number only)', why: 'total / carry-forward row' }); continue; }
    if (qty > 0) { n++; if (ptext && no && !(pno && no.startsWith(pno + '.'))) { ptext = ''; pno = ''; } const full = ptext && desc.length < 60 ? ptext.replace(/\.$/, '') + ' – ' + desc : desc; last = { no: no || pno || String(n), desc: full, unit: normUnit(unit), qty, section, src: `${sheet}!${r + 1}`, rate: ix.rate != null ? num(row[ix.rate]) : NaN }; lastRow = r; items.push(last); continue; }
    if (qty === 0) { skipped.push({ row: r + 1, text: desc, why: 'quantity is zero' }); continue; }
    if (no) { ptext = desc.replace(/:$/, ''); pno = no; continue; }
    const upper = desc === desc.toUpperCase() && /[A-Z]{3}/.test(desc);
    if (!unit && (upper || /:$/.test(desc))) { section = desc.replace(/:$/, ''); ptext = ''; pno = ''; secN++; continue; }
    if (last && r - lastRow <= 3) { last.desc += ' ' + desc; continue; }
    section = desc; ptext = ''; pno = ''; secN++;
  }
  return { sheet, header: h.r + 1, cols: ix, items, skipped, sections: secN };
}
function extractWorkbook(sheets) {
  let best = null; for (const [name, rows] of Object.entries(sheets)) { const r = extractRows(rows, name); if (r && (!best || r.items.length > best.items.length)) best = r; } return best;
}
async function readSheets(file) {
  if (/\.csv$/i.test(file.name)) { const txt = await file.text(); return { [file.name.replace(/\.csv$/i, '')]: txt.split(/\r?\n/).map(l => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'))) }; }
  const X = await loadXLSX(); const wb = X.read(await file.arrayBuffer()); const out = {};
  wb.SheetNames.forEach(n => { out[n] = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true, blankrows: true }); }); return out;
}
function toItems(ext) { return ext.items.map(i => ({ no: i.no, desc: i.section && !i.desc.toLowerCase().includes(i.section.toLowerCase().slice(0, 12)) ? i.desc : i.desc, section: i.section, unit: i.unit, qty: i.qty, drgQty: null, chk: 'Pending', drg: '', an: null, remark: '', src: i.src, clientRate: isNaN(i.rate) ? null : i.rate })); }

/* ---------- AI extraction (when the layout is not recognised) ---------- */
async function aiExtract(k) {
  const q = enqByKey(k); const raw = BOQRAW[k]; if (!raw) { toast('Upload the BOQ file again — the file is kept only for this session.'); return; }
  const st = AI_STATE[k] = { busy: true, err: null, what: 'extract' }; rerender();
  let sm = null; try { sm = window.claude && window.claude.use ? await window.claude.use('sample') : null; } catch (x) { sm = null; }
  if (!sm) { st.busy = false; st.err = 'AI extraction runs when this page is opened in Claude (claude.ai or the Claude app).'; rerender(); return; }
  const text = Object.entries(raw.sheets).map(([n, rows]) => `### Sheet "${n}"\n` + rows.map((r, i) => (r.some(c => String(c).trim()) ? `R${i + 1}: ` + r.map(c => String(c).replace(/\s+/g, ' ').trim()).join(' | ') : '')).filter(Boolean).join('\n')).join('\n\n').slice(0, 200000);
  try {
    const res = await sm.json(`Below is a client's Bill of Quantities (BOQ) spreadsheet from an Indian construction tender, dumped row by row (R<n> = sheet row, cells separated by " | ").
Extract every measurable BOQ item. Join descriptions that run over several rows. Keep the section heading each item falls under. Skip totals, sub-totals, carried-forward rows, notes and headings without a quantity. Use the item number as written in the sheet; units as written (e.g. Cum, Sqm, Rmt, MT, Nos, LS). Quantities as plain numbers.
Reply with only JSON: {"items":[{"no":"1.01","section":"Earthwork","desc":"...","unit":"Cum","qty":2400,"row":"Sheet1!12"}],"notes":["anything ambiguous"]}

${text}`, { modelTier: 'default', cache: false, onText: ({ text }) => { const el = document.getElementById('aiprog-' + k); if (el) el.textContent = `Reading the BOQ… ${text.length.toLocaleString('en-IN')} characters`; } });
    const items = (res.items || []).filter(i => i && i.desc && num(i.qty) > 0).map((i, n) => ({ no: String(i.no || n + 1), desc: String(i.desc), section: String(i.section || ''), unit: normUnit(i.unit), qty: num(i.qty), drgQty: null, chk: 'Pending', drg: '', an: null, remark: '', src: String(i.row || ''), clientRate: null }));
    if (!items.length) throw { code: 'empty' };
    q.items = items; q.boqImport = { ...(q.boqImport || {}), at: TODAY + ' ' + nowHM(), method: 'AI', count: items.length, notes: (res.notes || []).map(String), sections: new Set(items.map(i => i.section)).size };
    elog(q, `BOQ re-extracted with AI — ${items.length} items`); st.busy = false; toast(items.length + ' items extracted by AI'); afterExtract(q);
  } catch (x) { st.busy = false; st.err = x && x.code === 'empty' ? 'AI found no measurable items in this file.' : (AI_ERR[x && x.code] || 'AI extraction could not finish — try again.'); }
  later();
}

/* ---------- upload → extract → auto-check ---------- */
function afterExtract(q) {
  const k = enqKey(q); ensureDemo(k); const pages = (DRG[k] || []).reduce((s, d) => s + d.pages.length, 0);
  if (q.stg < 2 && q.docs.some(d => d.type === 'Drawing')) q.stg = 2;
  S.enqTab = S.enqTab || {}; S.enqTab[k] = 'check';
  if (pages) { toast(`BOQ extracted (${q.items.length} items) — checking against ${pages} drawing sheet(s)…`); setTimeout(() => runAiCheck(k), 50); }
  else toast(`BOQ extracted (${q.items.length} items). Upload the drawings to run the AI check.`);
}
onBoqUpload = async (q, file) => {
  const k = enqKey(q);
  let sheets; try { sheets = await readSheets(file); } catch (x) { toast('Could not open ' + file.name + (x && x.message === 'load' ? ' — the Excel reader did not load; check the connection' : '')); return; }
  BOQRAW[k] = { file: file.name, sheets };
  const rev = 'R' + q.docs.filter(d => d.type === 'BOQ').length;
  q.docs.push({ type: 'BOQ', name: file.name, rev, on: TODAY, by: PEOPLE[S.role], size: Math.max(1, Math.round(file.size / 1024)) + ' KB' });
  const ext = extractWorkbook(sheets);
  if (ext && ext.items.length) {
    const prev = q.items.length; q.items = toItems(ext);
    q.boqImport = { file: file.name, rev, at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role], method: 'Rules', sheet: ext.sheet, header: ext.header, cols: Object.keys(ext.cols).join(', '), count: ext.items.length, sections: ext.sections, skipped: ext.skipped.slice(0, 30), skippedN: ext.skipped.length, sheets: Object.keys(sheets).length, notes: [] };
    q.ai = null;
    elog(q, `BOQ ${file.name} (${rev}) extracted — ${ext.items.length} items from sheet "${ext.sheet}"${prev ? ` (replaced ${prev} earlier items)` : ''}`);
    afterExtract(q); rerender();
  } else {
    q.boqImport = { file: file.name, rev, at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role], method: 'none', count: 0, sheets: Object.keys(sheets).length, skipped: [], notes: ['No header row with Description and Quantity columns was found.'] };
    elog(q, `BOQ ${file.name} uploaded — layout not recognised, extracting with AI`); rerender(); aiExtract(k);
  }
};

/* ---------- extraction report card ---------- */
function boqImportCard(q, lock) {
  const k = enqKey(q); const b = q.boqImport; if (!b) return '';
  const st = AI_STATE[k] || {}; const secs = [...new Set(q.items.map(i => i.section).filter(Boolean))];
  return card(`BOQ extracted from ${e(b.file || 'file')}`, `<div class="stack" style="padding:14px 16px">
    <div class="row" style="gap:18px"><span><span class="code">METHOD</span><br><b>${b.method === 'AI' ? '✨ AI extraction' : b.method === 'Rules' ? 'Column detection' : 'Not recognised'}</b></span>${b.sheet ? `<span><span class="code">SHEET · HEADER ROW</span><br><b>${e(b.sheet)} · row ${b.header}</b></span>` : ''}${b.cols ? `<span><span class="code">COLUMNS FOUND</span><br><b>${e(b.cols)}</b></span>` : ''}<span><span class="code">ITEMS</span><br><b>${q.items.length}</b>${secs.length ? ` in ${secs.length} section(s)` : ''}</span><span><span class="code">ROWS SKIPPED</span><br><b>${b.skippedN || 0}</b> totals / zero qty</span><span><span class="code">EXTRACTED</span><br><b>${fdt(b.at)}</b></span></div>
    ${(b.notes || []).length ? rule(b.notes.map(e).join('<br>')) : ''}
    ${q.items.length ? table([{ t: 'Item', f: i => `<b>${e(i.no)}</b>` }, { t: 'Section', f: i => `<span class="sm muted">${e(i.section || '')}</span>` }, { t: 'Description', f: i => `<span class="sm">${e(i.desc)}</span>` }, { t: 'Unit', k: 'unit' }, { t: 'Qty', num: 1, f: i => (+i.qty).toLocaleString('en-IN') }, { t: 'Source', f: i => `<span class="code">${e(i.src || '')}</span>` }], q.items.slice(0, 8)) + (q.items.length > 8 ? `<div class="sm muted">… and ${q.items.length - 8} more items in the BOQ check.</div>` : '') : ''}
    ${(b.skipped || []).length ? `<details><summary class="sm">Rows skipped (${b.skippedN})</summary><ul class="sm">${b.skipped.map(s => `<li>Row ${s.row}: ${e(s.text)} — ${e(s.why)}</li>`).join('')}</ul></details>` : ''}
    ${st.busy && st.what === 'extract' ? `<div class="rule"><b>Claude is reading the BOQ file…</b><div class="sm" id="aiprog-${k}"></div></div>` : ''}</div>`,
    lock ? '' : `<button class="btn sm" data-act="aiExtract" data-k="${k}" ${BOQRAW[k] ? '' : 'disabled title="Upload the file again to re-extract"'}>✨ Re-extract with AI</button><button class="btn sm pri" data-act="enqTab" data-k="${k}" data-v="check">Open BOQ check</button>`, true);
}
const _enqTabBodyAI = enqTabBody;
enqTabBody = (q, tab, lock) => tab === 'docs' ? (() => { const s = _enqTabBodyAI(q, tab, lock); const i = s.indexOf('<section class="card"><header><h3>AI check'); return i > 0 ? s.slice(0, i) + boqImportCard(q, lock) + s.slice(i) : s + boqImportCard(q, lock); })() : _enqTabBodyAI(q, tab, lock);
ACT6.aiExtract = d => aiExtract(d.k);
