/* ================= Project-wise basic rates and rate trends =================
   Rate for a line = the project's own rate (set on the Project rates tab for that enquiry) → otherwise the company master.
   Trends compare, for each basic rate, the rates used in quotations, the rates actually paid on purchase orders and the master over time. */
const ctxQ = ctx => { ctx = String(ctx || ''); if (ctx.startsWith('W:')) return RA_EDIT && RA_EDIT.kind === 'E' ? enqByKey(RA_EDIT.k) : null; if (ctx.startsWith('E:')) return enqByKey(ctx.split(':')[1]); return null; };
const rmHasQ = (id, q) => !!(q && q.prates && q.prates[id] && q.prates[id].rate > 0);
function rmRateQ(m, q) { return m ? (rmHasQ(m.id, q) ? +q.prates[m.id].rate : m.rate) : 0; }
function rmGstQ(m, q) { return m ? !!m.gst : false; }
function rhAdd(id, scope, from, to) { if (!Array.isArray(S.rateHist)) S.rateHist = []; S.rateHist.push({ at: TODAY + ' ' + nowHM(), d: TODAY, id, scope, from: from === '' || from == null ? null : +from, to: to === '' || to == null ? null : +to, by: PEOPLE[S.role] || S.role }); }
const exGst = (r, g) => g ? (+r || 0) / 1.18 : (+r || 0);
const unitEq = (a, b) => unitNorm(a).replace(/s$/, '') === unitNorm(b).replace(/s$/, '');
const prLocked = q => !!(q.stg >= 7 || q.quoteAppr || q.rateAppr || enqPend(q, 'rates'));
const qDate = q => String((q.rateAppr && q.rateAppr.at) || (q.quoteAppr && q.quoteAppr.at) || q.submitted || q.date || TODAY).slice(0, 10);
const qLabel = q => (q.pid && P(q.pid) ? P(q.pid).code + ' · ' : '') + q.client;
const gradeClash = (a, b) => { const g = s => (String(s).match(/\bm\s?-?\s?(\d{2})\b/i) || [])[1]; const x = g(a), y = g(b); return !!(x && y && x !== y); };
/* which master entry an analysis line stands for */
function lineMaster(list, l, ctxText) {
  if (l.m && rmOf(l.m)) return rmOf(l.m); if (l.pctM != null && l.pctM !== '') return null;
  const cats = list === 'lab' ? ['Labour'] : list === 'oth' ? ['Sub-contract', 'Material'] : ['Material'];
  const m = rmMatch(cats, l.d, ctxText, l.u) || rmMatch(cats, l.d, ctxText, l.u, { direct: true }); return m && !gradeClash(l.d, m.name) ? m : null;
}
/* which master entry a purchase-order item stands for: the project's own quotation lines first, then the keywords */
function poMaster(po) {
  const q = S.enquiries.find(x => x.pid === po.pid && Array.isArray(x.items));
  if (q) for (const it of q.items) { if (!it.an) continue; for (const k of ['mat', 'oth']) for (const l of (it.an[k] || [])) { if (typeof matName === 'function' && matName(l.d) === po.item) { const m = lineMaster(k, l, it.desc); if (m && unitEq(m.unit, po.unit)) return m; } } }
  const m = rmMatch(['Material', 'Sub-contract'], po.item, '', '') || rmMatch(['Material', 'Sub-contract'], po.item, '', '', { direct: true });
  return m && unitEq(m.unit, po.unit) && !gradeClash(po.item, m.name) ? m : null;
}
/* all observations for one master entry, rates excl. GST */
function rtData(id) {
  const m = rmOf(id); if (!m) return { quotes: [], buys: [], master: [] };
  const quotes = []; (S.enquiries || []).filter(q => (q.items || []).length && !q.lost).forEach(q => { const rs = [];
    q.items.forEach(it => { if (!it.an) return; ['mat', 'lab', 'oth'].forEach(k => (it.an[k] || []).forEach(l => { const lm = lineMaster(k, l, it.desc); if (lm && lm.id === id && +l.r > 0) rs.push({ r: exGst(l.r, l.gst), it: it.no }); })); });
    if (rs.length) { const vals = [...new Set(rs.map(x => +x.r.toFixed(2)))]; quotes.push({ d: qDate(q), r: rs.reduce((s, x) => s + x.r, 0) / rs.length, min: Math.min(...vals), max: Math.max(...vals), n: rs.length, q, label: qLabel(q), proj: rmHasQ(id, q), stage: ENQ_STAGES[q.stg] || '' }); } });
  const buys = S.pos.filter(po => +po.rate > 0).map(po => ({ po, m: poMaster(po) })).filter(x => x.m && x.m.id === id).map(({ po }) => ({ d: String(po.date).slice(0, 10), r: +po.rate, qty: +po.qty || 0, po, label: (P(po.pid) || {}).code || po.pid, vendor: po.vendor, item: po.item }));
  const hist = (S.rateHist || []).filter(h => h.id === id && h.scope === 'master' && h.to != null).sort((a, b) => a.at < b.at ? -1 : 1);
  const master = hist.map(h => ({ d: h.d, r: exGst(h.to, m.gst), from: h.from == null ? null : exGst(h.from, m.gst), by: h.by }));
  return { m, quotes: quotes.sort((a, b) => a.d < b.d ? -1 : 1), buys: buys.sort((a, b) => a.d < b.d ? -1 : 1), master, now: exGst(m.rate, m.gst) };
}
const rtFmt = v => '₹' + (+v).toLocaleString('en-IN', { maximumFractionDigits: v < 100 ? 2 : 0 });
const pctTxt = (a, b) => b ? ((a - b) / b * 100 >= 0 ? '+' : '') + ((a - b) / b * 100).toFixed(1) + '%' : '—';
const dNum = d => Date.parse(d + 'T00:00:00Z') / 864e5;

/* ---------- Project rates tab ---------- */
function prPage() {
  rmInit(); const qs = S.enquiries.filter(q => !q.lost).sort((a, b) => a.date < b.date ? 1 : -1);
  if (!qs.length) return card('Enquiry rate masters', '<div class="empty">No enquiry yet. Each enquiry gets its own rate master here.</div>');
  const q = qs.find(x => x.id === S.prEnqSel) || qs.find(x => !prLocked(x)) || qs[0]; const lock = prLocked(q); const ed = canEditCom() && !lock;
  const pr = q.prates || {};
  const usedL = {}; (q.items || []).forEach(it => { if (!it.an) return; ['mat', 'lab', 'oth'].forEach(k => (it.an[k] || []).forEach(l => { const m = lineMaster(k, l, it.desc); if (!m) return; const u = usedL[m.id] = usedL[m.id] || { n: 0, rs: new Set() }; u.n++; u.rs.add(+l.r); })); });
  const f = S.prCatSel || (Object.keys(usedL).length ? 'Used' : 'All');
  const buys = {}; if (q.pid) S.pos.filter(po => po.pid === q.pid && +po.rate > 0).forEach(po => { const m = poMaster(po); if (!m) return; const b = buys[m.id] = buys[m.id] || { q: 0, v: 0, last: null }; b.q += +po.qty || 0; b.v += (+po.qty || 0) * po.rate; if (!b.last || po.date > b.last.date) b.last = po; });
  const list2 = S.rateMaster.filter(m => f === 'Used' ? usedL[m.id] : f === 'All' || m.cat === f);
  /* what applying the effective rates would do to this quotation */
  let lines = 0, dv = 0; (q.items || []).forEach(it => { if (!it.an) return; const c0 = anCalc(it.an).rate; const a = cloneAn(it.an); const n = rmApply(a, it.desc, q); if (n) { lines += n; dv += (anCalc(a).rate - c0) * (+it.qty || 0); } });
  const nOver = Object.keys(pr).filter(k => rmHasQ(k, q)).length;
  const pq = q.pid ? P(q.pid) : null;
  const opts = qs.map(x => `<option value="${e(x.id)}" ${x === q ? 'selected' : ''}>${e(x.id + ' · ' + qLabel(x) + ' · ' + (ENQ_STAGES[x.stg] || ''))}${prLocked(x) ? ' (rates frozen)' : ''}</option>`).join('');
  const copyOpts = qs.filter(x => x !== q && Object.keys(x.prates || {}).some(k => rmHasQ(k, x))).map(x => `<option value="${e(x.id)}">${e(x.id + ' · ' + qLabel(x))} (${Object.keys(x.prates).filter(k => rmHasQ(k, x)).length})</option>`).join('');
  const I = m => { const v = pr[m.id] && pr[m.id].rate > 0 ? pr[m.id].rate : ''; return ed ? `<input type="number" step="any" min="0" value="${v}" placeholder="master" data-pr="${e(q.id)}|${m.id}|rate" style="width:96px" aria-label="Project rate for ${e(m.name)}">` : v ? `<b>${(+v).toLocaleString('en-IN')}</b>` : '<span class="muted">master</span>'; };
  const N = m => { const v = (pr[m.id] && pr[m.id].note) || ''; return ed ? `<input value="${e(v)}" data-pr="${e(q.id)}|${m.id}|note" placeholder="source / reason" style="width:190px" aria-label="Note for ${e(m.name)}">` : e(v); };
  return rule(`<b>Each enquiry has its own rate master.</b> Prepare it here — it can be done before the BOQ is in. Leave a rate blank to use the company master; type a rate to use it for <b>this enquiry only</b> (site location, cartage, local dealers). In the enquiry's Rate analysis, pick the rate master and press “Assign all rates” (or use “Apply project rates to the quotation” below): the enquiry's own rate is used first, then the company master. Other projects are not touched. Rates freeze when the rate analysis is sent for approval.`) +
    `<div class="card" style="padding:12px 16px;margin-bottom:14px"><div class="form" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)"><div class="f"><label for="f-prq">Project / enquiry</label><select id="f-prq" data-prsel="1">${opts}</select></div><div class="f"><label>Status</label><div style="padding-top:6px">${lock ? pill('Rates frozen — ' + (q.stg >= 7 ? 'quotation submitted' : 'rate analysis approved / pending'), 'info') : pill('Open for rate setting', 'good')}${pq ? ' ' + pill(pq.code + ' · ' + pq.short, '') : ''}${q.rmSrc ? `<div class="sm muted" style="margin-top:4px">Last assigned from ${e(q.rmSrc.name)} · ${fdt(q.rmSrc.at)}</div>` : ''}</div></div></div></div>` +
    `<div class="kpis">${kpi('Project rates set', nOver, 'differ from the master')}${kpi('Basic rates used', Object.keys(usedL).length, 'in this quotation\'s analyses')}${kpi('Lines not on current rates', lines, lines ? 'press Apply to update' : 'all lines up to date', lines ? 'warn' : 'good')}${kpi('Quotation change on apply', (dv >= 0 ? '+' : '−') + '₹' + Math.abs(Math.round(dv)).toLocaleString('en-IN'), 'net cost before margin', Math.abs(dv) > 0.5 ? 'warn' : '')}</div>` +
    card(`Basic rates for ${e(q.id)} · ${e(q.client)}`, `<div class="row" style="gap:6px;flex-wrap:wrap;padding:12px 16px 0">${['Used', 'All', ...RM_CATS].map(c => `<button class="chip ${f === c ? 'on' : ''}" data-act="prCat" data-v="${c}">${c === 'Used' ? 'Used in this quotation' : c} (${c === 'Used' ? Object.keys(usedL).length : c === 'All' ? S.rateMaster.length : S.rateMaster.filter(m => m.cat === c).length})</button>`).join('')}</div>` + boqScroll(table([
      { t: 'Code', f: m => `<b class="code">${e(m.id)}</b>` }, { t: 'Item', f: m => e(m.name) + `<div class="sm muted">${e(m.cat)}${m.gst ? ' · rate incl. GST' : ''}</div>` }, { t: 'Unit', f: m => e(m.unit) },
      { t: 'Master ₹', num: 1, f: m => (+m.rate).toLocaleString('en-IN') }, { t: 'Project rate ₹', num: 1, f: I },
      { t: 'vs master', num: 1, f: m => rmHasQ(m.id, q) ? `<span style="color:${pr[m.id].rate > m.rate ? 'var(--bad)' : 'var(--good)'}">${pctTxt(pr[m.id].rate, m.rate)}</span>` : '' },
      { t: 'In quotation', f: m => { const u = usedL[m.id]; if (!u) return '<span class="muted">not used</span>'; const er = rmRateQ(m, q); const off = [...u.rs].some(r => Math.abs(r - er) > 0.005); return `${u.n} line${u.n > 1 ? 's' : ''}${off ? ` <span class="pill warn">at ₹${[...u.rs].map(r => r.toLocaleString('en-IN')).join(', ')}</span>` : ' ' + pill('current', 'good')}`; } },
      { t: 'Purchased (this project)', num: 1, f: m => { const b = buys[m.id]; if (!b) return ''; const avg = b.v / (b.q || 1); return `₹${Math.round(avg).toLocaleString('en-IN')}<div class="sm muted">${b.last.id} · ${fds(b.last.date)}${unitEq(m.unit, b.last.unit) ? ' · ' + pctTxt(avg, exGst(rmRateQ(m, q), m.gst)) + ' vs rate' : ''}</div>`; } },
      { t: 'Note / source', f: N },
      { t: 'Changed', f: m => pr[m.id] && pr[m.id].at ? `<span class="sm">${fdt(pr[m.id].at)}<br>${e(pr[m.id].by || '')}</span>` : '' },
    ], list2, { empty: f === 'Used' ? 'No analysis line of this quotation is linked to a basic rate yet — run “Auto-assign analyses & rates” in the enquiry.' : 'No basic rates in this category.' })),
    (ed ? `<button class="btn sm pri" data-act="prApply" data-id="${e(q.id)}">Apply project rates to the quotation${lines ? ' (' + lines + ' lines)' : ''}</button>${copyOpts ? `<select data-prcopy="${e(q.id)}" aria-label="Copy project rates from"><option value="">Copy rates from…</option>${copyOpts}</select>` : ''}${nOver ? `<button class="btn sm" data-act="prClear" data-id="${e(q.id)}">Clear project rates</button>` : ''}` : '') + `<button class="btn sm" data-act="prXls" data-id="${e(q.id)}">⬇ Excel</button><button class="btn sm" data-act="rlTab" data-v="trend">Rate trends</button>`, true);
}
document.addEventListener('change', ev => { const t = ev.target; if (!t.dataset) return;
  if (t.dataset.prsel) { S.prEnqSel = t.value; rerender(); return; }
  if (t.dataset.prcopy) { const q = S.enquiries.find(x => x.id === t.dataset.prcopy), src = S.enquiries.find(x => x.id === t.value); if (!q || !src || prLocked(q)) return; q.prates = q.prates || {}; let n = 0; Object.entries(src.prates || {}).forEach(([id, v]) => { if (!(v.rate > 0)) return; const old = q.prates[id] && q.prates[id].rate; q.prates[id] = { ...v, at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role], note: (v.note ? v.note + ' · ' : '') + 'copied from ' + src.id }; if (old !== v.rate) { rhAdd(id, q.id, old, v.rate); n++; } }); elog(q, `${n} project rates copied from ${src.id}`); toast(n + ' project rates copied from ' + src.id); rerender(); return; }
  if (!t.dataset.pr) return; const [qid, id, k] = t.dataset.pr.split('|'); const q = S.enquiries.find(x => x.id === qid); const m = rmOf(id); if (!q || !m || prLocked(q) || !canEditCom()) return;
  q.prates = q.prates || {}; const cur = q.prates[id] || {};
  if (k === 'rate') { const v = t.value === '' ? 0 : +t.value; const old = cur.rate > 0 ? cur.rate : null; if (!(v > 0)) { if (old != null) { delete q.prates[id]; rhAdd(id, q.id, old, null); elog(q, `Project rate ${id} ${m.name} cleared — master ₹${m.rate} applies`); } } else if (v !== old) { q.prates[id] = { ...cur, rate: v, at: TODAY + ' ' + nowHM(), by: PEOPLE[S.role] }; rhAdd(id, q.id, old, v); elog(q, `Project rate ${id} ${m.name}: ${old == null ? 'master ₹' + m.rate : '₹' + old} → ₹${v}`); } }
  else if (k === 'note') { if (!(cur.rate > 0)) { toast('Enter the project rate first'); t.value = ''; return; } q.prates[id] = { ...cur, note: t.value.trim() }; }
  later(); });

/* ---------- Rate trends tab ---------- */
function rtChart(D, from) {
  const W = 1040, H = 330, L = 70, Rm = 20, T = 16, B = 34; const pts = [...D.quotes.map(x => x.r), ...D.buys.map(x => x.r), ...D.master.map(x => x.r), ...D.master.map(x => x.from).filter(v => v != null), D.now];
  let lo = Math.min(...pts), hi = Math.max(...pts); if (hi - lo < hi * 0.05) { lo = lo * 0.95; hi = hi * 1.05; } const st = niceStep((hi - lo) / 4 || 1); lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st; if (lo < 0) lo = 0;
  const t0 = dNum(from), t1 = dNum(TODAY) + 3; const x = d => L + (Math.max(t0, dNum(d)) - t0) / (t1 - t0) * (W - L - Rm), y = v => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="vizsvg" role="img" aria-label="Rate trend for ${e(D.m.name)}: quoted, purchased and master rates over time">`;
  for (let v = lo; v <= hi + st / 2; v += st) s += `<line x1="${L}" x2="${W - Rm}" y1="${y(v)}" y2="${y(v)}" class="vgrid"/><text x="${L - 8}" y="${y(v) + 4}" class="vtick" text-anchor="end">${(+v.toFixed(2)).toLocaleString('en-IN')}</text>`;
  const months = []; { const d0 = new Date(from + 'T00:00:00Z'); d0.setUTCDate(1); for (let d = new Date(d0); d.toISOString().slice(0, 10) <= TODAY; d.setUTCMonth(d.getUTCMonth() + 1)) months.push(d.toISOString().slice(0, 10)); }
  if (t1 - t0 < 100) { const stepD = t1 - t0 < 30 ? 3 : 7; for (let d = from; d <= TODAY; d = addDays(d, stepD)) s += `<text x="${x(d)}" y="${H - 12}" class="vtick" text-anchor="middle">${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}</text>`; }
  else { const every = Math.ceil(months.length / 8); months.forEach((d, i) => { if (d < from || i % every) return; s += `<text x="${x(d)}" y="${H - 12}" class="vtick" text-anchor="middle">${MON[+d.slice(5, 7) - 1]} ${d.slice(2, 4)}</text>`; }); }
  /* master: step line from the change history, ending at today's master rate */
  const steps = D.master.filter(h => h.d >= from); const startR = (D.master.filter(h => h.d < from).slice(-1)[0] || {}).r ?? (steps.length && steps[0].from != null ? steps[0].from : D.now);
  let dm = `M${x(from)} ${y(startR)}`; let cur = startR; steps.forEach(h => { dm += ` L${x(h.d)} ${y(cur)} L${x(h.d)} ${y(h.r)}`; cur = h.r; }); dm += ` L${x(TODAY)} ${y(cur)}`;
  s += `<path d="${dm}" class="vline" style="stroke:var(--series-3);stroke-dasharray:6 4"/>`;
  const Q = D.quotes.filter(p => p.d >= from), Bq = D.buys.filter(p => p.d >= from);
  if (Q.length > 1) s += `<path d="${Q.map((p, i) => (i ? 'L' : 'M') + x(p.d).toFixed(1) + ' ' + y(p.r).toFixed(1)).join(' ')}" class="vline" style="stroke:var(--series-1)"/>`;
  Bq.forEach(p => { s += `<rect x="${x(p.d) - 4.5}" y="${y(p.r) - 4.5}" width="9" height="9" rx="1.5" class="vdot" style="fill:var(--series-2)"/>`; });
  Q.forEach(p => { s += `<circle cx="${x(p.d)}" cy="${y(p.r)}" r="5" class="vdot" style="fill:var(--series-1)"/>`; });
  s += `<circle cx="${x(TODAY)}" cy="${y(cur)}" r="4" class="vdot" style="fill:var(--series-3)"/>`;
  Bq.forEach(p => { s += `<circle cx="${x(p.d)}" cy="${y(p.r)}" r="11" class="vhit" data-x="${x(p.d)}" data-tip="${e(`Purchased · ${fd(p.d)}|${p.label} · ${p.po.id}|${p.item} · ${p.vendor}|${rtFmt(p.r)} per ${p.po.unit} × ${(+p.qty).toLocaleString('en-IN')}`)}"/>`; });
  Q.forEach(p => { s += `<circle cx="${x(p.d)}" cy="${y(p.r)}" r="11" class="vhit" data-x="${x(p.d)}" data-tip="${e(`Quoted · ${fd(p.d)}|${p.label}|${rtFmt(p.r)}${p.min !== p.max ? ' (range ' + rtFmt(p.min) + '–' + rtFmt(p.max) + ')' : ''} · ${p.n} line${p.n > 1 ? 's' : ''}|${p.proj ? 'Project rate' : 'Master rate'} · ${p.stage}`)}"/>`; });
  s += `<rect x="${x(TODAY) - 8}" y="${y(cur) - 8}" width="16" height="16" class="vhit" data-x="${x(TODAY)}" data-tip="${e(`Master today|${rtFmt(cur)} per ${D.m.unit} (excl. GST)`)}"/>`;
  return s + `<line class="vcross" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/></svg>`;
}
function rtPage() {
  rmInit(); const rng = S.rtRangeSel || 'fit';
  /* overview of every basic rate that has data */
  const all = S.rateMaster.map(m => ({ m, D: rtData(m.id) })).filter(x => x.D.quotes.length || x.D.buys.length || x.D.master.length);
  const f = S.rtCatSel || 'All'; const shown = all.filter(x => f === 'All' || x.m.cat === f);
  const sel = all.find(x => x.m.id === S.rtItemSel) || shown.find(x => x.D.buys.length) || shown[0];
  if (!sel) return card('Rate trends', '<div class="empty">No rates to trend yet. Trends build up from the rates used in quotations, the rates paid on purchase orders and changes to the basic rates master.</div>');
  const D = sel.D, m = sel.m; const first = [...D.quotes, ...D.buys, ...D.master].map(p => p.d).sort()[0] || TODAY;
  const from = rng === 'fit' ? (first < addDays(TODAY, -730) ? addDays(TODAY, -730) : addDays(first, -10)) : rng === 'all' ? first : addDays(TODAY, -Math.round(+rng * 30.4)); const inR = a => a.filter(p => p.d >= from);
  const Q = inR(D.quotes), Bq = inR(D.buys); const bAvg = Bq.length ? Bq.reduce((s, p) => s + p.r * (p.qty || 1), 0) / Bq.reduce((s, p) => s + (p.qty || 1), 0) : null;
  const chSrc = Bq.length >= 2 ? ['purchase rate', Bq] : ['quoted rate', Q]; const firstObs = chSrc[1][0]; const lastAny = chSrc[1][chSrc[1].length - 1];
  /* per project: quoted vs purchased */
  const byP = {}; D.quotes.forEach(p => { const k = p.q.pid || p.q.id; const o = byP[k] = byP[k] || { k, label: p.label, quotes: [], buys: [] }; o.quotes.push(p); }); D.buys.forEach(p => { const k = p.po.pid; const o = byP[k] = byP[k] || { k, label: (P(k) ? P(k).code + ' · ' + P(k).short : k), quotes: [], buys: [] }; o.buys.push(p); });
  const pRows = Object.values(byP).map(o => { const qr = o.quotes.length ? o.quotes[o.quotes.length - 1] : null; const bq = o.buys.reduce((s, p) => s + (p.qty || 1), 0); const ba = o.buys.length ? o.buys.reduce((s, p) => s + p.r * (p.qty || 1), 0) / bq : null; return { ...o, qr, ba, bq, last: [...o.quotes.map(p => p.d), ...o.buys.map(p => p.d)].sort().slice(-1)[0] }; }).sort((a, b) => a.last < b.last ? 1 : -1);
  const ovRows = shown.map(x => { const lq = x.D.quotes.slice(-1)[0], lb = x.D.buys.slice(-1)[0]; return { ...x, lq, lb, gap: lb ? (lb.r - x.D.now) / (x.D.now || 1) * 100 : null }; }).sort((a, b) => Math.abs(b.gap ?? -1) - Math.abs(a.gap ?? -1));
  return rule(`<b>How each rate has moved, across projects and over time.</b> All rates are <b>excluding GST</b>. Round points are the rate used in each quotation's rate analysis (project rate or master), square points the rate actually paid on each purchase order, and the dashed line the company master (each change to the master is recorded from now on). Hover a point to see the project and document.`) +
    `<div class="card" style="padding:12px 16px;margin-bottom:14px"><div class="form" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)"><div class="f"><label for="f-rti">Basic rate</label><select id="f-rti" data-rtsel="item">${all.map(x => `<option value="${x.m.id}" ${x === sel ? 'selected' : ''}>${e(x.m.id + ' · ' + x.m.name + ' (' + x.m.unit + ')')} — ${x.D.quotes.length} quotes, ${x.D.buys.length} POs</option>`).join('')}</select></div><div class="f"><label for="f-rtr">Period</label><select id="f-rtr" data-rtsel="range">${[['fit', 'Since the first record'], ['3', 'Last 3 months'], ['6', 'Last 6 months'], ['12', 'Last 12 months'], ['24', 'Last 24 months'], ['all', 'All time']].map(([v, t]) => `<option value="${v}" ${v === rng ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div></div>` +
    `<div class="kpis">${kpi('Master today', rtFmt(D.now), 'per ' + m.unit + (m.gst ? ' (₹' + m.rate + ' incl. GST)' : ''))}${kpi('Quoted in period', Q.length ? (Math.min(...Q.map(p => p.r)) === Math.max(...Q.map(p => p.r)) ? rtFmt(Q[0].r) : rtFmt(Math.min(...Q.map(p => p.r))) + '–' + rtFmt(Math.max(...Q.map(p => p.r)))) : '—', Q.length + ' quotation' + (Q.length === 1 ? '' : 's'))}${kpi('Paid on POs (avg)', bAvg != null ? rtFmt(bAvg) : '—', Bq.length ? Bq.length + ' PO' + (Bq.length > 1 ? 's' : '') + ' · ' + pctTxt(bAvg, D.now) + ' vs master' : 'no purchase in period', bAvg != null && Math.abs(bAvg - D.now) / (D.now || 1) > 0.05 ? 'warn' : '')}${kpi('Change in period', firstObs && lastAny && firstObs !== lastAny ? pctTxt(lastAny.r, firstObs.r) : '—', firstObs && lastAny && firstObs !== lastAny ? chSrc[0] + ', ' + fds(firstObs.d) + ' → ' + fds(lastAny.d) : 'needs two quotes or two POs', firstObs && lastAny && firstObs !== lastAny && Math.abs(lastAny.r - firstObs.r) / firstObs.r > 0.05 ? 'warn' : '')}</div>` +
    card(`${e(m.id)} · ${e(m.name)} <span class="sm muted">₹ per ${e(m.unit)}, excl. GST</span>`, `<div class="viz" data-viz="1">${rtChart(D, from)}<div class="vtip" hidden></div></div><div class="vlegend"><span><i style="background:var(--series-1)"></i>Quoted (rate analysis)</span><span><i style="background:var(--series-2)"></i>Purchased (PO rate)</span><span><i class="dash" style="--c:var(--series-3)"></i>Company master</span></div>`, `<button class="btn sm" data-act="rtXls" data-id="${m.id}">⬇ Excel</button>`) +
    card('Across projects', table([
      { t: 'Project / enquiry', f: o => e(o.label) }, { t: 'Quoted ₹', num: 1, f: o => o.qr ? rtFmt(o.qr.r) + `<div class="sm muted">${fds(o.qr.d)}${o.qr.proj ? ' · project rate' : ''}</div>` : '' },
      { t: 'Paid ₹ (avg)', num: 1, f: o => o.ba != null ? rtFmt(o.ba) + `<div class="sm muted">${o.buys.length} PO${o.buys.length > 1 ? 's' : ''} · ${(+o.bq.toFixed(2)).toLocaleString('en-IN')} ${e(m.unit)}</div>` : '' },
      { t: 'Paid vs quoted', num: 1, f: o => o.qr && o.ba != null ? `<b style="color:${o.ba > o.qr.r * 1.02 ? 'var(--bad)' : o.ba < o.qr.r * 0.98 ? 'var(--good)' : 'inherit'}">${pctTxt(o.ba, o.qr.r)}</b>` : '' },
      { t: 'vs master today', num: 1, f: o => { const v = o.ba != null ? o.ba : o.qr ? o.qr.r : null; return v != null ? pctTxt(v, D.now) : ''; } }, { t: 'Last', f: o => fds(o.last) },
    ], pRows, { empty: 'No project has used or bought this rate yet.' })) +
    card('All basic rates — movement', `<div class="row" style="gap:6px;flex-wrap:wrap;padding:12px 16px 0">${['All', ...RM_CATS].map(c => `<button class="chip ${f === c ? 'on' : ''}" data-act="rtCat" data-v="${c}">${c} (${c === 'All' ? all.length : all.filter(x => x.m.cat === c).length})</button>`).join('')}</div>` + table([
      { t: 'Code', f: x => `<b class="code">${e(x.m.id)}</b>` }, { t: 'Basic rate', f: x => e(x.m.name) + ` <span class="sm muted">${e(x.m.unit)}</span>` }, { t: 'Master ₹', num: 1, f: x => rtFmt(x.D.now) },
      { t: 'Last quoted', num: 1, f: x => x.lq ? rtFmt(x.lq.r) + `<div class="sm muted">${fds(x.lq.d)} · ${e(x.lq.label)}</div>` : '' },
      { t: 'Last purchased', num: 1, f: x => x.lb ? rtFmt(x.lb.r) + `<div class="sm muted">${fds(x.lb.d)} · ${e(x.lb.label)}</div>` : '' },
      { t: 'Purchase vs master', num: 1, f: x => x.gap == null ? '' : `<b style="color:${x.gap > 5 ? 'var(--bad)' : x.gap < -5 ? 'var(--good)' : 'inherit'}">${(x.gap >= 0 ? '+' : '') + x.gap.toFixed(1)}%</b>` },
      { t: 'Data', f: x => `${x.D.quotes.length} quotes · ${x.D.buys.length} POs${x.D.master.length ? ' · ' + x.D.master.length + ' master changes' : ''}` },
    ], ovRows, { click: x => `data-act="rtPick" data-id="${x.m.id}"`, empty: 'No data in this category.' }));
}
document.addEventListener('change', ev => { const t = ev.target; if (!t.dataset || !t.dataset.rtsel) return; if (t.dataset.rtsel === 'item') S.rtItemSel = t.value; else S.rtRangeSel = t.value; rerender(); });

Object.assign(ACT15, {
  prCat: d => { S.prCatSel = d.v; rerender(); }, rtCat: d => { S.rtCatSel = d.v; rerender(); },
  rtPick: d => { S.rtItemSel = d.id; rerender(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
  prOpen: d => { S.prEnqSel = d.id; S.rlTab = 'proj'; location.hash = '#ratelib'; },
  prApply: d => { const q = S.enquiries.find(x => x.id === d.id); if (!q || prLocked(q)) return; let n = 0, it0 = 0; (q.items || []).forEach(it => { if (!it.an) return; const k = rmApply(it.an, it.desc, q); if (k) { n += k; it0++; } }); elog(q, `Project rates applied — ${n} analysis lines in ${it0} items updated`); toast(n ? `${n} line${n > 1 ? 's' : ''} in ${it0} item${it0 > 1 ? 's' : ''} updated to the project / master rates` : 'All lines already on the current rates'); rerender(); },
  prClear: d => { const q = S.enquiries.find(x => x.id === d.id); if (!q || prLocked(q)) return; const ks = Object.keys(q.prates || {}).filter(k => rmHasQ(k, q)); modal('Clear project rates', rule(`Clear the ${ks.length} project rates of <b>${e(q.id)} · ${e(q.client)}</b>? The company master rate will apply to those items. Press “Apply project rates to the quotation” afterwards to update the analyses.`), () => { ks.forEach(k => rhAdd(k, q.id, q.prates[k].rate, null)); q.prates = {}; elog(q, ks.length + ' project rates cleared'); toast(ks.length + ' project rates cleared'); }, 'Clear project rates'); },
  prXls: async d => { const q = S.enquiries.find(x => x.id === d.id); if (!q) return; let X; try { X = await loadXLSX(); } catch (x) { toast('Could not prepare the Excel file'); return; } const rows = [['Code', 'Category', 'Item', 'Unit', 'Master rate', 'Project rate', 'Rate used', 'Incl. GST', 'Note', 'Changed', 'By']].concat(S.rateMaster.map(m => { const p = (q.prates || {})[m.id] || {}; return [m.id, m.cat, m.name, m.unit, m.rate, p.rate > 0 ? p.rate : '', rmRateQ(m, q), m.gst ? 'Yes' : 'No', p.note || '', p.at || '', p.by || '']; })); const wb = X.utils.book_new(); const ws = X.utils.aoa_to_sheet([[`Project rates — ${q.id} · ${q.client}`], [], ...rows]); ws['!cols'] = [8, 12, 34, 8, 12, 12, 12, 9, 30, 16, 20].map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, 'Project rates'); await saveFile(`Project_rates_${q.id.replace(/\//g, '-')}.xlsx`, new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); },
  rtXls: async d => { const D = rtData(d.id); if (!D.m) return; let X; try { X = await loadXLSX(); } catch (x) { toast('Could not prepare the Excel file'); return; } const rows = [['Date', 'Source', 'Project / enquiry', 'Document', 'Rate excl. GST', 'Quantity', 'Vendor / note']].concat(D.quotes.map(p => [p.d, 'Quoted', p.label, p.q.id, +p.r.toFixed(2), '', (p.proj ? 'Project rate' : 'Master rate') + (p.min !== p.max ? ` (range ${p.min}–${p.max})` : '')]), D.buys.map(p => [p.d, 'Purchased', p.label, p.po.id, p.r, p.qty, p.vendor + ' · ' + p.item]), D.master.map(p => [p.d, 'Master change', '', '', +p.r.toFixed(2), '', (p.from != null ? 'from ' + p.from.toFixed(2) + ' · ' : '') + (p.by || '')])).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    const wb = X.utils.book_new(); const ws = X.utils.aoa_to_sheet([[`Rate trend — ${D.m.id} ${D.m.name} (₹ per ${D.m.unit}, excl. GST)`], [], ...rows]); ws['!cols'] = [12, 14, 34, 18, 14, 10, 40].map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, 'Trend'); await saveFile(`Rate_trend_${D.m.id}.xlsx`, new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); },
});
