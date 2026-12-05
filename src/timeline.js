/* ---------- WBS timeline: every element planned in days from the project start ---------- */
function grpPhase(g, i, G) { return g.ph || groupPhase(g.n) || null; }

/* plan the baseline: start day, duration and finish for every element */
function planWbs(w, start, end, keepRevised) {
  const T = Math.max(30, diff(start, end)); const groups = w.els.filter(x => x.lvl === 1); const G = groups.length; const sc = w.tdays ? T / w.tdays : null;
  let prevLast = null;
  groups.forEach((g, gi) => {
    const ph = grpPhase(g, gi, G); let [s, f] = g.win ? g.win : ph ? PH_WIN[ph] : [0.05 + 0.85 * gi / G, Math.min(1, 0.05 + 0.85 * gi / G + 1.6 * 0.85 / G)];
    const ws = Math.round(T * s), wf = Math.max(ws + 5, Math.round(T * f)), D = wf - ws;
    const kids = w.els.filter(x => x.lvl === 2 && x.c.split('.')[0] === g.c); const n = kids.length; if (!n) return;
    const wt = x => x.amt || x.w || 1; const tot = kids.reduce((a, x) => a + wt(x), 0) || 1;
    g.ph = ph || g.ph;
    kids.forEach((x, k) => {
      const share = wt(x) / tot; const seq = ph === 'HAND' || ph === 'PRE';
      let dd = seq ? Math.max(3, Math.round(D * share)) : Math.max(5, Math.min(D, Math.round(D * (0.35 + 0.65 * share))));
      let ds = seq ? ws + Math.round(D * kids.slice(0, k).reduce((a, y) => a + wt(y), 0) / tot) : ws + (n > 1 ? Math.round((D - dd) * k / (n - 1)) : 0);
      if (ds + dd > T) dd = Math.max(1, T - ds);
      if (keepRevised && (x.revs || []).length) return;
      if (x.man && x.ts) { x.ds = diff(start, x.ts); x.dd = diff(x.ts, x.tf); if (!(x.revs || []).length) { x.rs = x.ts; x.rf = x.tf; } return; }
      if (sc && x.tsd != null) { ds = Math.round(x.tsd * sc); dd = Math.max(1, Math.round(x.tdur * sc)); if (ds + dd > T) dd = Math.max(1, T - ds); }
      x.ds = ds; x.dd = dd; x.ts = addDays(start, ds); x.tf = addDays(start, ds + dd);
      x.pred = k > 0 ? kids[k - 1].c : prevLast; x.basis = sc && x.tsd != null ? 'template standard days' : g.win ? 'template group window' : ph ? PH_NAME[ph] + ' window, day ' + (ws + 1) + '–' + wf : 'group order';
      if (!keepRevised || !(x.revs || []).length) { x.rs = x.ts; x.rf = x.tf; x.revs = x.revs && keepRevised ? x.revs : []; }
    });
    prevLast = kids[n - 1].c;
  });
  w.start = start; w.end = end; w.T = T; w.planOn = TODAY + ' ' + nowHM();
}
/* standard start day & duration on every template element (reference duration t.days) */
function tplTiming(t) {
  if (!t.days) t.days = 300;
  if (t.els.every(x => !x[2] || (x[6] != null && x[7] != null))) return t;
  const fake = { els: t.els.map(([c, n, u, tq, w]) => u ? { c: String(c), n, lvl: 2, u, w: +w || 1 } : { c: String(c), n, lvl: 1 }) };
  planWbs(fake, '2026-01-01', addDays('2026-01-01', t.days));
  t.els.forEach(x => { if (!x[2]) return; const f = fake.els.find(y => y.c === String(x[0])); if (x[6] == null) x[6] = f.ds; if (x[7] == null) x[7] = f.dd; while (x.length < 6) x.push(''); });
  return t;
}
function datesGeneric(S, p) { const w = S.wbs[p.id]; if (w) planWbs(w, p.start, p.end); }

/* timeline helpers for display */
const elDay = (p, d) => diff(p.start, d) + 1;
function grpSpan(p, w, g) { const ch = w.els.filter(x => x.lvl === 2 && x.c.split('.')[0] === g.c && x.ts); if (!ch.length) return null; const ts = ch.map(x => x.ts).sort()[0], tf = ch.map(x => x.tf).sort().slice(-1)[0], rf = ch.map(x => x.rf || x.tf).sort().slice(-1)[0]; return { ts, tf, rf }; }
function tlBar(p, ts, tf, rf, done) {
  const T = Math.max(1, diff(p.start, p.end)); const L = v => Math.max(0, Math.min(100, diff(p.start, v) / T * 100));
  const a = L(ts), b = L(tf), c = L(rf || tf), t = L(TODAY);
  return `<div class="tlbar" title="${fds(ts)} → ${fds(tf)}"><i class="tlb" style="left:${a}%;width:${Math.max(1, b - a)}%"></i>${c > b + 0.5 ? `<i class="tlr" style="left:${b}%;width:${c - b}%"></i>` : ''}${done ? `<i class="tld" style="left:${a}%;width:${Math.max(1, (b - a) * done / 100)}%"></i>` : ''}<i class="tlt" style="left:${t}%"></i></div>`;
}
function tlCell(p, w, x, pc) {
  if (x.lvl === 1) { const s = grpSpan(p, w, x); if (!s) return ''; const d = diff(s.ts, s.tf); return `<div class="sm"><b>${fds(s.ts)} → ${fds(s.tf)}</b>${s.rf > s.tf ? ` <span style="color:var(--bad)">→ ${fds(s.rf)}</span>` : ''}</div><div class="sm muted">Day ${elDay(p, s.ts)}–${elDay(p, s.tf)} · ${d} d</div>${tlBar(p, s.ts, s.tf, s.rf)}`; }
  if (!x.ts) return '<span class="muted sm">not planned</span>';
  const d = diff(x.ts, x.tf), slip = diff(x.tf, x.rf || x.tf);
  return `<button class="tlcell" data-act="tlEdit" data-pid="${p.id}" data-c="${x.c}" title="Edit timeline"><div class="sm">${fds(x.ts)} → ${fds(x.tf)}${slip > 0 ? ` <b style="color:var(--bad)">→ ${fds(x.rf)} (+${slip} d)</b>` : ''}</div><div class="sm muted">Day ${elDay(p, x.ts)}–${elDay(p, x.tf)} · <b>${d} d</b>${x.pred ? ' · after ' + x.pred : ''}</div>${tlBar(p, x.ts, x.tf, x.rf, pc)}</button>`;
}
function timelineStrip(p, w) {
  const T = diff(p.start, p.end), day = diff(p.start, TODAY) + 1, el = Math.max(0, Math.min(100, (day - 1) / T * 100));
  const l2 = w.els.filter(x => x.lvl === 2); const planned = l2.filter(x => x.ts).length;
  const late = l2.filter(x => x.ts && x.tf < TODAY && wbsElPct(S, p.id, x) < 99.95).length;
  const lastF = l2.filter(x => x.rf).map(x => x.rf).sort().slice(-1)[0];
  return `<div class="signoff ${late ? 'wait' : 'ok'}"><div><span class="code">PROJECT TIMELINE · ${T} DAYS · BASELINE ${w.planOn ? 'PLANNED ' + fdt(w.planOn) : 'R0'}</span>
    <div class="tlhead"><div><span class="sm muted">Project start</span><b>${fd(p.start)}</b><span class="sm muted">Day 1</span></div><div><span class="sm muted">Contract completion</span><b>${fd(p.end)}</b><span class="sm muted">Day ${T}</span></div><div><span class="sm muted">Today</span><b>${day < 1 ? 'Starts in ' + (1 - day) + ' d' : day > T ? 'Day ' + day + ' (beyond end)' : 'Day ' + day}</b><span class="sm muted">${el.toFixed(0)}% of time elapsed</span></div><div><span class="sm muted">Elements planned</span><b>${planned} / ${l2.length}</b><span class="sm muted">${late ? late + ' past target finish' : 'none past target finish'}</span></div><div><span class="sm muted">Forecast finish</span><b style="${lastF > p.end ? 'color:var(--bad)' : ''}">${lastF ? fd(lastF) : '—'}</b><span class="sm muted">${lastF ? (lastF > p.end ? diff(p.end, lastF) + ' d late' : 'on time') : ''}</span></div></div></div>
    ${isSE() ? '<span class="sm muted">Project dates are set by the Project Manager.</span>' : `<div class="row"><button class="btn" data-act="tlDates" data-pid="${p.id}">Edit project dates</button><button class="btn pri" data-act="tlReplan" data-pid="${p.id}">Plan / re-plan timeline</button></div>`}</div>`;
}

/* actions */
const projStarted = pid => S.dprs.some(d => d.pid === pid);
const ACT9 = {
  tlEdit: d => {
    const p = P(d.pid); const w = S.wbs[p.id]; const x = w.els.find(y => y.c === d.c); if (!x) return;
    if (projStarted(p.id) && x.ts) { ACT.resched(d); return; }
    const l2 = w.els.filter(y => y.lvl === 2 && y.c !== x.c);
    modal(`Plan timeline · ${e(x.c)} ${e(x.n)}`, rule(`Baseline planning (no DPR filed yet on ${e(p.short)}). Project runs ${fd(p.start)} → ${fd(p.end)} (${diff(p.start, p.end)} days). After work starts, date changes become numbered reschedule revisions with approval.`) +
      fields([{ k: 'start', l: 'Planned start', type: 'date', v: x.ts || p.start }, { k: 'days', l: 'Duration (days)', type: 'number', v: x.ts ? diff(x.ts, x.tf) : 15 }, { k: 'pred', l: 'Starts after (predecessor)', type: 'select', o: [['', '— none —']].concat(l2.map(y => [y.c, y.c + ' ' + y.n.slice(0, 40) + (y.tf ? ' (ends ' + fds(y.tf) + ')' : '')])), v: x.pred || '' }, { k: 'lag', l: 'Lag after predecessor (days)', type: 'number', v: 0 }]),
      f => {
        let st = f.start; if (f.pred) { const pr = w.els.find(y => y.c === f.pred); if (pr && pr.tf) st = addDays(pr.tf, +f.lag || 0); }
        const days = Math.max(1, +f.days || 1); const old = x.ts ? `${fds(x.ts)}–${fds(x.tf)}` : 'unplanned';
        x.ts = st; x.tf = addDays(st, days); x.rs = x.ts; x.rf = x.tf; x.ds = diff(p.start, st); x.dd = days; x.pred = f.pred || ''; x.basis = 'set manually';
        S.wbsLog.unshift({ at: TODAY + ' ' + nowHM(), pid: p.id, c: x.c, type: 'Baseline edited', what: `${x.c} ${x.n}: ${old} → ${fds(x.ts)}–${fds(x.tf)} (Day ${elDay(p, x.ts)}–${elDay(p, x.tf)}, ${days} d)${f.pred ? ', after ' + f.pred : ''}`, by: PEOPLE[S.role], reason: 'Baseline planning' });
        if (x.tf > p.end) toast('Note: ' + x.c + ' now finishes after the contract completion date');
      }, 'Save timeline');
  },
  tlReplan: d => {
    const p = P(d.pid); const w = S.wbs[p.id]; const started = projStarted(p.id);
    modal('Plan the WBS timeline · ' + e(p.short), rule(`Every element gets a planned start, finish and duration in days from the project start (${fd(p.start)}) to completion (${fd(p.end)}, ${diff(p.start, p.end)} days), following the standard sequence: pre-construction → substructure → superstructure → masonry → services → finishes → external works → handover, with overlaps. Longer/high-value items get more days within their phase.`) +
      (started ? `<p class="sm"><b>Work has started on this project.</b> Elements that already have reschedule revisions keep their dates; the rest get a new baseline. The re-plan is logged.</p>` : '<p class="sm">No DPR yet — this sets the baseline (R0). You can then adjust any element by clicking its timeline.</p>'),
      () => { planWbs(w, p.start, p.end, started); S.wbsLog.unshift({ at: TODAY + ' ' + nowHM(), pid: p.id, c: '', type: 'Re-planned', what: `Timeline planned for ${w.els.filter(x => x.lvl === 2 && x.ts).length} elements over ${diff(p.start, p.end)} days (${fd(p.start)} → ${fd(p.end)})`, by: PEOPLE[S.role], reason: started ? 'Re-plan during execution' : 'Baseline' }); toast('Timeline planned'); }, 'Plan timeline');
  },
  tlDates: d => {
    const p = P(d.pid);
    modal('Project dates · ' + e(p.short), fields([{ k: 's', l: 'Project start', type: 'date', v: p.start }, { k: 'e', l: 'Contract completion', type: 'date', v: p.end }, { k: 'rp', l: 'Re-plan the WBS timeline to the new dates', type: 'select', o: [['1', 'Yes — re-plan elements'], ['0', 'No — keep element dates']], v: '1' }]),
      f => { if (f.e <= f.s) { toast('Completion must be after the start'); return false; } const was = `${fd(p.start)} → ${fd(p.end)}`; p.start = f.s; p.end = f.e; if (f.rp === '1' && S.wbs[p.id]) planWbs(S.wbs[p.id], p.start, p.end, projStarted(p.id)); S.wbsLog.unshift({ at: TODAY + ' ' + nowHM(), pid: p.id, c: '', type: 'Project dates', what: `Project dates ${was} → ${fd(p.start)} → ${fd(p.end)} (${diff(p.start, p.end)} days)${f.rp === '1' ? '; timeline re-planned' : ''}`, by: PEOPLE[S.role], reason: '' }); toast('Project dates updated'); }, 'Save');
  },
};

/* WBS page: timeline strip above the KPIs; preview in create-project shows days */
const _vWbsT = V.wbs;
V.wbs = () => { const s = _vWbsT(); const p = P(S.pf); const w = p && S.wbs[p.id]; if (!w) return s; const i = s.indexOf('<div class="kpis">'); return i > 0 ? s.slice(0, i) + timelineStrip(p, w) + s.slice(i) : s; };
const _wbsPreviewT = wbsPreview;
wbsPreview = function (prop, start, end, key) {
  if (start && end) { planWbs(prop, start, end); const T = diff(start, end); const P0 = { start, end };
    const l2 = prop.els.filter(x => x.lvl === 2);
    return table([
      { t: 'Code', f: x => x.lvl === 1 ? `<b class="code" style="color:var(--sec)">${x.c}</b>` : `<span class="code" style="padding-left:12px">${x.c}</span>` },
      { t: 'WBS element', f: x => x.lvl === 1 ? `<b>${e(x.n)}</b>` : `<span style="padding-left:12px">${e(x.n)}</span>${x.src === 'template' ? ' <span class="pill">from template</span>' : ''}` },
      { t: 'BOQ', f: x => x.boq ? `<span class="code">${e(x.boq)}</span>` : '' },
      { t: 'Qty', num: 1, f: x => x.lvl === 2 ? (x.u === 'LS' ? 'LS' : (+x.qty).toLocaleString('en-IN') + ' ' + e(x.u)) : '' },
      { t: 'Amount', num: 1, f: x => x.lvl === 1 ? `<b>${inr(l2.filter(y => y.c.split('.')[0] === x.c).reduce((s, y) => s + (y.amt || 0), 0)) || ''}</b>` : x.amt ? inr(x.amt) : '' },
      { t: 'Weight', num: 1, f: x => x.lvl === 1 ? `<b>${l2.filter(y => y.c.split('.')[0] === x.c).reduce((s, y) => s + y.w, 0).toFixed(1)}</b>` : x.w },
      { t: 'Planned start', f: x => { if (x.lvl === 1) { const s = grpSpan(P0, prop, x); return s ? `<b class="sm">${fds(s.ts)}</b>` : ''; } return key ? `<input class="tlin" type="date" value="${x.ts || ''}" data-tlp="${key}|${x.c}|ts" aria-label="Planned start ${e(x.c)}">` : `<span class="sm">${fds(x.ts)}</span>`; } },
      { t: 'Planned end', f: x => { if (x.lvl === 1) { const s = grpSpan(P0, prop, x); return s ? `<b class="sm">${fds(s.tf)}</b>` : ''; } return key ? `<input class="tlin" type="date" value="${x.tf || ''}" data-tlp="${key}|${x.c}|tf" aria-label="Planned end ${e(x.c)}">` : `<span class="sm">${fds(x.tf)}</span>`; } },
      { t: 'Days', f: x => { const s = x.lvl === 1 ? grpSpan(P0, prop, x) : x; if (!s || !s.ts) return ''; const lab = `<div class="sm muted">Day ${elDay(P0, s.ts)}–${elDay(P0, s.tf)}${x.man ? ' · <b>set</b>' : x.basis === 'template standard days' ? ' · std' : ''}</div>`; return x.lvl === 2 && key ? `<input class="tlin num" type="number" min="1" value="${diff(x.ts, x.tf)}" data-tlp="${key}|${x.c}|days" aria-label="Days ${e(x.c)}">` + lab : `<b class="sm">${diff(s.ts, s.tf)} d</b>` + lab; } },
      { t: 'Timeline', f: x => { const s = x.lvl === 1 ? grpSpan(P0, prop, x) : x; return s && s.ts ? `<div style="min-width:160px">${tlBar(P0, s.ts, s.tf)}</div>` : ''; } },
    ], prop.els) + `<div class="spread" style="padding:10px 16px"><span class="sm">Total in WBS <b>${inr(l2.reduce((s, x) => s + (x.amt || 0), 0))}</b> · project ${fds(start)} → ${fds(end)} = <b>${T} days</b></span><span class="sm muted">Days follow the standard phase sequence with overlaps; high-value items get longer within their phase. Every element is editable after creation.</span></div>`;
  }
  return _wbsPreviewT(prop);
};

/* explicit start / end / days inputs in the WBS table */
const elEditable = (p, x) => !isSE() && !(x.revs || []).length && wbsElPct(S, p.id, x) <= 0;
function tlCols(p, w) {
  const span = x => x.lvl === 1 ? grpSpan(p, w, x) : x;
  return [
    { t: 'Planned start', f: x => { if (x.lvl === 1) { const s = span(x); return s ? `<b class="sm">${fds(s.ts)}</b>` : ''; } return elEditable(p, x) ? `<input class="tlin" type="date" value="${x.ts || ''}" data-tl="${p.id}|${x.c}|ts" aria-label="Planned start ${e(x.c)}">` : `<span class="sm">${x.ts ? fds(x.ts) : '—'}</span>${x.as ? `<div class="sm muted">actual ${fds(x.as)}</div>` : ''}`; } },
    { t: 'Planned end', f: x => { if (x.lvl === 1) { const s = span(x); return s ? `<b class="sm">${fds(s.tf)}</b>${s.rf > s.tf ? `<div class="sm" style="color:var(--bad)">now ${fds(s.rf)}</div>` : ''}` : ''; } const slip = x.tf && x.rf ? diff(x.tf, x.rf) : 0; return (elEditable(p, x) ? `<input class="tlin" type="date" value="${x.tf || ''}" data-tl="${p.id}|${x.c}|tf" aria-label="Planned end ${e(x.c)}">` : `<span class="sm">${x.tf ? fds(x.tf) : '—'}</span>`) + (slip > 0 ? `<div class="sm" style="color:var(--bad)">now ${fds(x.rf)} (+${slip} d, R${(x.revs || []).length})</div>` : ''); } },
    { t: 'Days', f: x => { if (x.lvl === 1) { const s = span(x); return s ? `<b class="sm">${diff(s.ts, s.tf)} d</b><div class="sm muted">Day ${elDay(p, s.ts)}–${elDay(p, s.tf)}</div>` : ''; } return (elEditable(p, x) ? `<input class="tlin num" type="number" min="1" value="${x.ts ? diff(x.ts, x.tf) : ''}" data-tl="${p.id}|${x.c}|days" aria-label="Duration days ${e(x.c)}">` : `<b class="sm">${x.ts ? diff(x.ts, x.tf) + ' d' : '—'}</b>`) + (x.ts ? `<div class="sm muted">Day ${elDay(p, x.ts)}–${elDay(p, x.tf)}${x.pred ? ' · after ' + x.pred : ''}</div>` : ''); } },
    { t: 'Timeline', f: x => { const s = span(x); if (!s || !s.ts) return x.lvl === 2 && !isSE() ? `<button class="btn sm" data-act="tlEdit" data-pid="${p.id}" data-c="${x.c}">Plan</button>` : ''; return `<div style="min-width:150px">${tlBar(p, s.ts, s.tf, s.rf, x.lvl === 2 ? wbsElPct(S, p.id, x) : 0)}</div>${x.lvl === 2 ? (elEditable(p, x) ? `<button class="lnk sm" data-act="tlEdit" data-pid="${p.id}" data-c="${x.c}">predecessor…</button>` : wbsElPct(S, p.id, x) < 99.95 && !x.pend ? `<button class="lnk sm" data-act="resched" data-pid="${p.id}" data-c="${x.c}">reschedule…</button>` : '') : ''}`; } },
  ];
}
document.addEventListener('change', ev => {
  const t = ev.target; if (!t.dataset || !t.dataset.tl) return; const [pid, c, fld] = t.dataset.tl.split('|');
  const p = P(pid); const w = S.wbs[pid]; const x = w && w.els.find(y => y.c === c); if (!x || !t.value) return;
  const old = x.ts ? `${fds(x.ts)}–${fds(x.tf)}` : 'unplanned'; const dur = x.ts ? Math.max(1, diff(x.ts, x.tf)) : 15;
  if (fld === 'ts') { x.ts = t.value; x.tf = addDays(x.ts, dur); }
  else if (fld === 'tf') { if (!x.ts) x.ts = addDays(t.value, -dur); if (t.value <= x.ts) { toast('End date must be after the start date'); later(); return; } x.tf = t.value; }
  else { const n = Math.max(1, Math.round(+t.value || 1)); if (!x.ts) x.ts = p.start; x.tf = addDays(x.ts, n); }
  if (`${fds(x.ts)}–${fds(x.tf)}` === old) return;
  x.rs = x.ts; x.rf = x.tf; x.ds = diff(p.start, x.ts); x.dd = diff(x.ts, x.tf); x.basis = 'set manually'; if (fld === 'ts') x.pred = '';
  S.wbsLog.unshift({ at: TODAY + ' ' + nowHM(), pid, c, type: 'Baseline edited', what: `${c} ${x.n}: ${old} → ${fds(x.ts)}–${fds(x.tf)} (Day ${elDay(p, x.ts)}–${elDay(p, x.tf)}, ${diff(x.ts, x.tf)} d)`, by: PEOPLE[S.role], reason: 'Baseline planning' });
  if (x.ts < p.start || x.tf > p.end) toast(`${c} is outside the project dates (${fds(p.start)} – ${fds(p.end)})`); else toast(`${c} planned ${fds(x.ts)} → ${fds(x.tf)} · ${diff(x.ts, x.tf)} days`);
  save(); later();
});

/* editing dates in the create-project WBS preview (before the WBS is assigned) */
function propOf(key) { const [kind, k] = key.split(':'); const f = (S.cpf || {})[k]; return f ? (kind === 'T' ? f.tprop : f.prop) : null; }
document.addEventListener('change', ev => {
  const t = ev.target; if (!t.dataset || !t.dataset.tlp || !t.value) return; const [key, c, fld] = t.dataset.tlp.split('|'); const prop = propOf(key); if (!prop) return;
  const x = prop.els.find(y => y.c === c); if (!x) return; const dur = x.ts ? Math.max(1, diff(x.ts, x.tf)) : 15;
  if (fld === 'ts') { x.ts = t.value; x.tf = addDays(x.ts, dur); }
  else if (fld === 'tf') { if (t.value <= x.ts) { toast('End date must be after the start date'); later(); return; } x.tf = t.value; }
  else { x.tf = addDays(x.ts, Math.max(1, Math.round(+t.value || 1))); }
  x.rs = x.ts; x.rf = x.tf; x.man = 1; x.pred = fld === 'ts' ? '' : x.pred; save(); later();
});

/* template standard timeline edits */
document.addEventListener('change', ev => {
  const el = ev.target; if (!el.dataset || !el.dataset.tt) return; const [tid, c, idx] = el.dataset.tt.split('|'); const t = S.wbsT.find(x => x.id === tid); if (!t) return;
  if (idx === 'days') { t.days = Math.max(30, Math.round(+el.value || 300)); toast(`${t.id}: standard days are now relative to a ${t.days}-day project`); }
  else { const x = t.els.find(y => String(y[0]) === c); if (!x) return; x[+idx] = idx === '6' ? Math.max(0, Math.round(+el.value || 1) - 1) : Math.max(1, Math.round(+el.value || 1)); }
  save(); later();
});
const ACT10a = { tplReplan: d => { const t = S.wbsT.find(x => x.id === d.id); t.els.forEach(x => { if (x[2]) { x[6] = null; x[7] = null; } }); tplTiming(t); toast('Standard days reset from the phase sequence'); rerender(); } };
