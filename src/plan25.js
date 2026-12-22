/* ================= Planning: status counts, forecast at the current pace, what a slip affects, material on the look-ahead
   (owner, 22 Dec 2026: "Start with defaults" for the improvements proposed after the Onsite comparison, rows
   "Planning and schedule" / "BOQ, budget and cost"). Nothing new is stored: every figure comes from the schedule activities
   (S.acts), the WBS (predecessors, DPR progress), indents, purchase orders, GRNs and site stock.
   A. Forecast per activity at the current pace (p25Fc): percent done ÷ days since it started gives the pace; the rest of the
      work at that pace gives the forecast finish. "At risk" = forecast more than S.doa.riskDays (default 3) days after its
      baseline finish while that date is still ahead; "Delayed" = baseline finish passed and not done.
   B. Schedule page: status counts above the tabs (a click lists those activities) and a tab "Activities" with the
      forecast, days late and "What it affects".
   C. What a slip affects (p25Knock): the activities that follow it — from the WBS predecessors where the activity is tied to
      a WBS element, otherwise the activities planned to start after it finishes — and the handover when it is critical.
   D. Look-ahead: a column "Indent / PO" for each material the activity needs (open PO and its due date, indent with the
      approver, in stock, or "No indent"); with no look-ahead rows entered, the activities due in the two weeks are listed.
   E. Alert: critical activities at risk (not yet late) go to PM – Civil, so the slip is seen before the date passes. */

const p25Risk = () => { const v = (S.doa || {}).riskDays; return v == null || v === '' || isNaN(+v) ? 3 : Math.max(0, Math.round(+v)); };
const P25_ST = [['delayed', 'Delayed', 'bad'], ['risk', 'At risk', 'warn'], ['track', 'On track', 'good'], ['ns', 'Not started', ''], ['done', 'Done', 'info']];
const p25StName = k => (P25_ST.find(x => x[0] === k) || [, k])[1];
const p25StPill = k => { const s = P25_ST.find(x => x[0] === k) || [k, k, '']; return pill(s[1], s[2]); };

/* ---------- A. forecast at the current pace ---------- */
function p25Fc(a) {
  if (!a || a.ms) return null;
  const pc = Math.max(0, Math.min(100, +a.pc || 0)), bf = a.bf, dur = Math.max(1, diff(a.bs, a.bf));
  if (pc >= 100) return { st: 'done', fc: a.af || bf, late: Math.max(0, diff(bf, a.af || bf)), how: 'Finished' };
  let fc, how;
  if (a.as && pc > 0 && a.as <= TODAY) {
    const el = Math.max(1, diff(a.as, TODAY)), rate = pc / el;
    fc = addDays(TODAY, Math.max(1, Math.ceil((100 - pc) / rate)));
    how = `${pc}% done in ${el} days since it started (${fds(a.as)}) — about ${(rate * 7).toFixed(1)}% a week, so the remaining ${100 - pc}% needs about ${Math.ceil((100 - pc) / rate)} days`;
  } else if (a.as || a.bs < TODAY) {
    fc = addDays(TODAY, dur);
    how = a.as ? `Started ${fds(a.as)} with no progress reported yet — the planned ${dur} days of work from today` : `Not started — it was planned to start on ${fds(a.bs)}; the planned ${dur} days of work from today`;
  } else { fc = bf; how = `Not started yet — planned to start on ${fds(a.bs)}`; }
  const late = diff(bf, fc);
  const st = bf < TODAY ? 'delayed' : late > p25Risk() ? 'risk' : (pc > 0 || a.as) ? 'track' : 'ns';
  return { st, fc, late, how };
}
const p25Acts = pid => (S.acts[pid] || []).filter(a => !a.ms).map(a => ({ a, f: p25Fc(a) }));
function p25Counts(pid) { const o = { all: 0 }; P25_ST.forEach(([k]) => o[k] = 0); p25Acts(pid).forEach(x => { o.all++; o[x.f.st]++; }); return o; }

/* ---------- C. what a slip affects ---------- */
function p25ActWbs(pid, a) {
  if (a.wbs) return a.wbs;
  const r = S.dprs.filter(d => d.pid === pid).flatMap(d => d.acts || []).find(x => x.a === a.id && x.wbs);
  return r ? r.wbs : null;
}
const p25Preds = x => String(x.pred == null ? '' : x.pred).split(/[,;\s]+/).filter(Boolean);
function p25Knock(pid, a) {
  const f = p25Fc(a), acts = (S.acts[pid] || []), ms = acts.filter(x => x.ms).sort((x, y) => x.bf < y.bf ? 1 : -1)[0];
  const slip = Math.max(0, f ? f.late : 0); let next = [], via = '';
  const c = p25ActWbs(pid, a), W = S.wbs[pid];
  if (c && W) {
    const seen = new Set([c]), q = [c];
    while (q.length) { const k = q.shift(); W.els.filter(x => x.lvl === 2 && p25Preds(x).includes(k)).forEach(x => { if (!seen.has(x.c)) { seen.add(x.c); q.push(x.c); } }); }
    seen.delete(c);
    if (seen.size) {
      via = 'wbs';
      const byW = new Map(acts.filter(x => !x.ms).map(x => [p25ActWbs(pid, x), x]).filter(([k]) => k));
      next = [...seen].map(k => { const x = byW.get(k), el = W.els.find(y => y.c === k); return x ? { n: x.n, bs: x.bs, pc: x.pc, crit: x.crit, as: x.as } : { n: `WBS ${k} ${el ? el.n : ''}`, bs: el && (el.rs || el.ts), pc: el ? Math.round(wbsElPct(S, pid, el)) : 0, crit: /^[23]\./.test(k), as: el && el.as }; })
        .filter(x => x.pc < 100).sort((x, y) => (x.bs || '') < (y.bs || '') ? -1 : 1);
    }
  }
  if (!via) { via = 'time'; next = acts.filter(x => !x.ms && x !== a && x.bs >= a.bf && x.pc < 100 && (!a.crit || x.crit)).sort((x, y) => x.bs < y.bs ? -1 : 1).map(x => ({ n: x.n, bs: x.bs, pc: x.pc, crit: x.crit, as: x.as })); }
  const critW = a.crit || next.some(x => x.crit), critBy = a.crit ? '' : (next.find(x => x.crit) || {}).n || '';
  const ho = ms && critW && slip > 0 ? (addDays(ms.bf, slip) > (ms.af || ms.bf) ? addDays(ms.bf, slip) : (ms.af || ms.bf)) : null;
  return { f, slip, next, via, ms, ho, critW, critBy };
}
function p25KnockHtml(pid, a) {
  const k = p25Knock(pid, a), f = k.f; if (!f) return '';
  const head = `<p style="margin:0 0 8px"><b>${e(a.n)}</b>${a.loc && a.loc !== '—' ? ` <span class="muted">· ${e(a.loc)}</span>` : ''}</p>
    <dl class="kv"><dt>Baseline</dt><dd>${fds(a.bs)} – ${fd(a.bf)}</dd><dt>Done</dt><dd>${a.pc}%</dd>
    <dt>Forecast at the current pace</dt><dd><b>${fd(f.fc)}</b>${f.late > 0 ? ` — <b style="color:var(--bad)">${f.late} days</b> after the baseline` : f.late < 0 ? ` — ${-f.late} days early` : ' — on the baseline'}</dd>
    <dt>How</dt><dd class="sm">${e(f.how)}</dd></dl>`;
  if (!(k.slip > 0)) return head + `<p class="sm muted" style="margin-top:10px">At the current pace it finishes on time, so nothing that follows it moves.</p>`;
  const list = k.next.slice(0, 8).map(x => { const run = x.pc > 0 || x.as;
    const when = run ? (x.pc > 0 ? `already under way · ${x.pc}% done — its finish may move` : "started, no progress reported yet — its finish may move") : !x.bs ? 'start date not set' : x.bs < TODAY ? `was planned to start ${fd(x.bs)} — still waiting` : `planned to start ${fd(x.bs)} → about ${fd(addDays(x.bs, k.slip))}`;
    return `<li><b>${e(x.n)}</b>${x.crit ? ' <span class="sm muted">· critical</span>' : ''}<div class="sm muted">${when}</div></li>`; }).join('');
  const more = k.next.length > 8 ? `<p class="sm muted">and ${k.next.length - 8} more.</p>` : '';
  const nx = k.next.length ? `<h4 style="margin:14px 0 6px">${k.via === 'wbs' ? 'Work that follows it (from the WBS order of work)' : 'Activities planned to start after it finishes'}</h4><ul class="p25ul">${list}</ul>${more}
    <p class="sm muted">${k.via === 'wbs' ? `Each of these waits for it in the WBS, so work not yet started can start up to ${k.slip} days later unless the time is recovered.` : `The schedule has no links between activities here, so these are the ones planned to start after it — each may start up to ${k.slip} days later.`}</p>`
    : '<p class="sm muted" style="margin-top:10px">No unfinished work is planned after it.</p>';
  const hov = k.ms ? (k.critW ? `<div class="p25ho"><b>Handover:</b> ${a.crit ? 'it is on the critical path' : `${e(k.critBy)} waits for it and is on the critical path`}, so the handover (contract ${fd(k.ms.bf)}) could move to <b>${fd(k.ho)}</b> unless the time is recovered.</div>`
    : `<div class="p25ho"><b>Handover:</b> neither it nor the work that follows it is on the critical path, so the handover should not move.</div>`) : '';
  return head + nx + hov;
}

/* ---------- D. material for the look-ahead ---------- */
const p25W = s => String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w && !/^\d+(\.\d+)?$/.test(w) && !/^(m³|m3|m²|m2|cum|sqm|rmt|mt|kg|bags?|nos|ltr|and|for|of|the|lot)$/.test(w)).map(w => w.length > 3 ? w.replace(/s$/, '') : w);
function p25Items(pid) { const set = new Set(); (S.mm[pid] || []).forEach(m => set.add(m.item)); (S.indents || []).filter(x => x.pid === pid).forEach(x => set.add(x.item)); S.pos.filter(x => x.pid === pid).forEach(x => set.add(x.item)); (S.stock || []).filter(x => x.pid === pid).forEach(x => set.add(x.item)); return [...set].filter(Boolean); }
function p25MatchText(pid, txt) {
  const items = p25Items(pid), out = [];
  String(txt || '').split(/[,+;&/]| and /i).forEach(seg => { const w = p25W(seg); if (!w.length) return; let best = null, bs = 0;
    items.forEach(it => { const iw = p25W(it); if (!iw.length || iw[0] !== w[0]) return; const sc = 1 + iw.slice(1, 3).filter(x => w.includes(x)).length; if (sc > bs) { bs = sc; best = it; } });
    if (best && !out.includes(best)) out.push(best); });
  return out;
}
function p25ActMats(pid, a) {
  const c = p25ActWbs(pid, a), el = c && typeof wbsElOf === 'function' ? wbsElOf(pid, c) : null;
  let L = el ? elMats(pid, el).map(m => m.item) : [];
  if (!L.length) { const key = NORMS[a.id] ? a.id : ((NORM_RULES.find(([re]) => re.test(a.n)) || [])[1]); L = (NORMS[key] || []).map(m => m[0]); }
  return [...new Set(L)];
}
const p25Recd = po => S.grns.filter(g => g.po === po.id).reduce((s, g) => s + (+g.qr || 0), 0);
function p25MatSt(pid, item, need) {
  const open = S.pos.filter(x => x.pid === pid && x.item === item && !/Closed|Cancel|Short-closed/i.test(x.status || '') && p25Recd(x) < (+x.qty || 0) - 1e-6).sort((x, y) => (x.due || '9') < (y.due || '9') ? -1 : 1);
  if (open.length) { const x = open[0]; const lateD = x.due && need && x.due > need; return { t: `${x.id}${x.due ? ' · due ' + fds(x.due) : ''}${lateD ? ' — after the start' : ''}`, tone: lateD ? 'warn' : 'good', bad: false, late: lateD }; }
  const ind = (S.indents || []).filter(x => x.pid === pid && x.item === item && !/Rejected|Returned|Closed|Cancel|Received|PO raised/i.test(x.status || ''));
  if (ind.length) return { t: `Indent ${ind[0].id.split('/').pop()} · ${ind[0].status}`, tone: 'warn', bad: false };
  const st = (S.stock || []).find(x => x.pid === pid && x.item === item);
  if (st && +st.phys > (+st.min || 0)) return { t: `In stock ${fq(+st.phys, st.unit)} ${st.unit}`, tone: 'good', bad: false };
  const g = S.grns.filter(x => x.pid === pid && x.item === item && x.date && x.date >= addDays(TODAY, -14)).sort((x, y) => x.date < y.date ? 1 : -1)[0];
  if (g) return { t: `Received ${fds(g.date)}`, tone: 'good', bad: false };
  return { t: 'No indent', tone: 'bad', bad: true };
}
function p25MatCell(pid, items, need) {
  if (!items.length) return '<span class="sm muted">—</span>';
  return items.map(it => { const s = p25MatSt(pid, it, need); return `<div class="p25m"><span class="sm">${e(it)}</span> ${pill(s.t, s.tone)}</div>`; }).join('');
}
function p25LookRows(pid) {
  const man = S.lookahead.filter(r => r.pid === pid);
  if (man.length) return man.map(r => ({ act: r.act, loc: r.loc, ps: r.ps, pf: r.pf, lab: r.lab, mat: r.mat, items: p25MatchText(pid, r.mat), matOk: r.matOk, drgOk: r.drgOk, con: r.con, man: 1 }));
  const end = addDays(TODAY, 13), R = (S.actRes || {})[pid] || {};
  return (S.acts[pid] || []).filter(a => !a.ms && a.pc < 100 && a.bs <= end && (a.af || a.bf) >= TODAY).map(a => { const items = p25ActMats(pid, a);
    return { act: a.n, loc: a.loc, ps: a.bs < TODAY ? TODAY : a.bs, pf: (a.af || a.bf) < end ? (a.af || a.bf) : end, lab: R[a.id] && R[a.id].lab ? R[a.id].lab + ' per day' : '—', mat: items.join(', ') || '—', items, con: '' }; });
}
function p25LookCard(p) {
  const rows = p25LookRows(p.id), auto = rows.length && !rows[0].man;
  const flag = rows.filter(r => r.items.some(it => p25MatSt(p.id, it, r.ps).bad)).length, lateN = rows.filter(r => r.items.some(it => p25MatSt(p.id, it, r.ps).late)).length;
  const wd = (new Date(TODAY + 'T00:00:00').getDay() + 6) % 7, m1 = addDays(TODAY, -wd), m2 = addDays(m1, 7);
  const cols = [{ t: 'Activity', f: r => `<b>${e(r.act)}</b>${r.loc && r.loc !== '—' ? `<div class="sm muted">${e(r.loc)}</div>` : ''}` }, { t: 'Start', f: r => fds(r.ps) }, { t: 'Finish', f: r => fds(r.pf) },
    { t: 'Labour (trade × nos)', f: r => `<span class="sm">${e(r.lab || '—')}</span>` }, { t: 'Material', f: r => `<span class="sm">${e(r.mat || '—')}</span>` },
    { t: 'Indent / PO', f: r => p25MatCell(p.id, r.items, r.ps) }];
  if (!auto) cols.push({ t: 'Drg. ready', f: r => pill(r.drgOk, r.drgOk === 'Y' ? 'good' : 'bad') }, { t: 'Constraint', f: r => `<span class="sm">${e(r.con || '—')}</span>` });
  const note = auto ? `<p class="sm muted" style="margin:0;padding:12px 18px">No look-ahead rows have been entered for this project, so these are the schedule's activities due in the two weeks and the material their WBS work uses.</p>` : '';
  return card('2-Week Look-ahead Plan ' + code('D-06') + ` · weeks of ${fds(m1)} and ${fds(m2)}`, note + (rows.length ? table(cols, rows) : '<div class="empty">No activity is due in the next two weeks.</div>'),
    flag || lateN ? [flag ? pill(`${flag} need material with no indent`, 'bad') : '', lateN ? pill(`${lateN} with material due after the start`, 'warn') : ''].join(' ') : rows.length ? pill('Material ordered or in stock', 'good') : '', true);
}

/* ---------- B. schedule page ---------- */
function p25Strip(pid, cur) {
  const c = p25Counts(pid); if (!c.all) return '';
  const chip = (k, t, n, tone) => `<button type="button" class="p25c${cur === k ? ' on' : ''}${tone ? ' ' + tone : ''}" data-act="p25Sel" data-v="${k}" aria-pressed="${cur === k}"><b>${n}</b> ${t}</button>`;
  return `<div class="p25strip" role="group" aria-label="Activities by status">${chip('all', 'activities', c.all)}${P25_ST.map(([k, t, tone]) => chip(k, t, c[k], c[k] && (k === 'delayed' || k === 'risk') ? tone : '')).join('')}<span class="sm muted p25rule">At risk = forecast at the current pace more than ${p25Risk()} days after the baseline finish</span></div>`;
}
function p25ActsCard(p, sel) {
  const L = p25Acts(p.id).filter(x => sel === 'all' || !sel || x.f.st === sel);
  const ord = { delayed: 0, risk: 1, track: 2, ns: 3, done: 4 };
  L.sort((x, y) => ord[x.f.st] - ord[y.f.st] || y.f.late - x.f.late);
  return card(`Activities${sel && sel !== 'all' ? ' · ' + p25StName(sel) : ''}`, L.length ? table([
    { t: 'Activity', f: x => `<b>${e(x.a.n)}</b><div class="sm muted">${e(x.a.loc && x.a.loc !== '—' ? x.a.loc : '')}${x.a.crit ? (x.a.loc && x.a.loc !== '—' ? ' · ' : '') + 'critical' : ''}</div>` },
    { t: 'Baseline', f: x => `<span class="sm">${fds(x.a.bs)} – ${fds(x.a.bf)}</span>` },
    { t: 'Done', num: 1, f: x => `<div style="min-width:80px">${bar(x.a.pc)}<div class="sm muted">${x.a.pc}%</div></div>` },
    { t: 'Forecast finish', f: x => x.f.st === 'done' ? `<span class="sm">${fds(x.f.fc)}</span>` : `<b>${fds(x.f.fc)}</b><div class="sm muted">at the current pace</div>` },
    { t: 'Days late', num: 1, f: x => x.f.st === 'done' ? (x.f.late > 0 ? `<span class="sm muted">${x.f.late}</span>` : '—') : x.f.late > 0 ? `<b style="color:${x.f.st === 'delayed' || x.f.st === 'risk' ? 'var(--bad)' : 'inherit'}">${x.f.late}</b>` : '0' },
    { t: 'Status', f: x => p25StPill(x.f.st) },
    { t: '', f: x => x.f.st === 'delayed' || x.f.st === 'risk' ? `<button type="button" class="btn sm" data-act="p25Knock" data-pid="${e(p.id)}" data-id="${e(x.a.id)}">What it affects</button>` : `<button type="button" class="btn sm" data-act="p25Knock" data-pid="${e(p.id)}" data-id="${e(x.a.id)}" aria-label="Forecast of ${e(x.a.n)}">Forecast</button>` },
  ], L) : '<div class="empty">No activity has this status.</div>', sel && sel !== 'all' ? `<button type="button" class="btn sm" data-act="p25Sel" data-v="all">Show all</button>` : '', true);
}
const P25_SCH = [['look', 'Look-ahead'], ['acts', 'Activities'], ['gantt', 'Gantt & milestones'], ['res', 'Resources & S-curve']];
V.schedule = (o => (...args) => {
  const t0 = S.schTab, tab = P25_SCH.some(x => x[0] === t0) ? t0 : 'look';
  let s; if (tab === 'acts') S.schTab = 'look'; try { s = o(...args); } finally { S.schTab = t0; }
  if (typeof s !== 'string') return s;
  try {
    const R = u15Dom(s), tb = u15Kid(R, x => x.classList && x.classList.contains('tabs')); if (!tb || !S.pf || !S.acts[S.pf]) return s;
    const p = P(S.pf); if (!p) return s;
    tb.replaceWith(u15Dom(p25Strip(p.id, S.schSel || '') + tabsHtml(tab, P25_SCH, 'schTab')));
    const cs = [...R.children].filter(x => x.matches && x.matches('section.card')), la = cs.find(c => /Look-ahead/i.test(u15H3(c)));
    if (tab === 'acts') { cs.forEach(c => c.remove()); R.appendChild(u15Dom(p25ActsCard(p, S.schSel || 'all'))); }
    else if (tab === 'look' && la) la.replaceWith(u15Dom(p25LookCard(p)));
    return u15Html(R);
  } catch (x) { console.error('plan25 schedule', x); return s; }
})(V.schedule);

Object.assign(ACT15, {
  p25Sel: d => { S.schSel = d.v === 'all' ? '' : d.v; S.schTab = 'acts'; rerender(); },
  p25Knock: d => { const a = (S.acts[d.pid] || []).find(x => x.id === d.id); if (!a) { toast('That activity is no longer in the schedule'); return; }
    drawer(`What a slip affects · ${a.n}`, `<div class="p25k">${p25KnockHtml(d.pid, a)}</div>`); },
});

/* ---------- E. alert: critical activities at risk before their date passes ---------- */
ALERT_HOOKS.push(add => {
  projs().filter(p => p.stage >= 4 && p.stage <= 8 && S.acts[p.id]).forEach(p => {
    const L = p25Acts(p.id).filter(x => x.f.st === 'risk' && x.a.crit); if (!L.length) return;
    const t = L.slice(0, 3).map(x => `${x.a.n} (${x.f.late} days)`).join(', ') + (L.length > 3 ? ` and ${L.length - 3} more` : '');
    add('medium', p.id, `${L.length} critical ${L.length === 1 ? 'activity' : 'activities'} at risk at the current pace — ${t}`, `Forecast at the current pace is more than ${p25Risk()} days after the baseline finish: add resources or re-plan before the date passes`, 'PM – Civil', 'D-05');
  });
});
