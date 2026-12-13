/* ================= planning dates, revisions, tasks, photos, activity log ================= */
function nowHM() { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); }
function fdt(s) { if (!s) return '—'; const [d, t] = s.split(' '); return fds(d) + (t ? ', ' + t : ''); }
function apDue(a) { return a.due || addWorkDays(a.on, SLA[a.kind] || 2); }
function apAt(a) { return a.at || a.on + ' 10:00'; }
function dueChip(due, done) { if (done) return ''; const d = diff(TODAY, due); return d < 0 ? pill('Overdue ' + (-d) + ' d', 'bad') : d === 0 ? pill('Due today', 'warn') : pill(d + ' d left', d <= 2 ? 'warn' : 'info'); }

/* ---------- seed: WBS dates & revisions, added-later items, tasks, photos ---------- */
function datesGeneric(S, p) {
  const w = S.wbs[p.id]; const T = Math.max(60, diff(p.start, p.end)); const groups = w.els.filter(x => x.lvl === 1).map(x => x.c); const G = groups.length;
  w.els.filter(x => x.lvl === 2).forEach(x => {
    const g = groups.indexOf(x.c.split('.')[0]); const kids = w.els.filter(y => y.lvl === 2 && y.c.split('.')[0] === x.c.split('.')[0]); const k = kids.indexOf(x); let s, f;
    if (g === 0) { s = -0.15 + 0.04 * k; f = 0.01 + 0.04 * k; } else { const gs = (g - 1) / Math.max(1, G - 1) * 0.8, gf = Math.min(1, g / Math.max(1, G - 1) * 0.95 + 0.05); s = gs + (gf - gs) * 0.3 * k / kids.length; f = gf - (gf - gs) * 0.2 * (kids.length - 1 - k) / kids.length; }
    x.ts = addDays(p.start, Math.round(T * s)); x.tf = addDays(p.start, Math.round(T * f)); if (x.tf <= x.ts) x.tf = addDays(x.ts, 10);
    x.rs = x.ts; x.rf = x.tf; x.revs = [];
  });
}
function planSeed(S) {
  const R = rng(11); S.wbsLog = [];
  const REAS = { P1: ['RFI-014 OT layout revision awaited from consultant', 'Frame cycle slower – shuttering material shortage', 'Monsoon dewatering at excavation'], P2: ['RMC plant shutdown & slab cycle loss', 'Lift shaft redesign by consultant'], P3: ['PEB anchor bolt template delayed by vendor', 'Admin block structural drawing revision', 'Labour shortage – Siddhi Infra'], P4: ['Client furniture vendor access restricted', 'Additional snags at client walk-through'], P6: ['Monsoon – external works'] };
  Object.entries(S.wbs).forEach(([pid, w]) => {
    const p = S.projects.find(x => x.id === pid); const acts = S.acts[pid] || []; const map = _PMAP[pid] || {}; const reasons = REAS[pid] || ['Resource constraint'];
    S.wbsLog.push({ at: w.on + ' 11:30', pid, c: '', type: 'Assigned', what: `WBS template ${w.tid} ${w.ver} assigned (scale ${w.scale.toFixed(2)}) — baseline R0 locked`, by: 'PM – Civil', reason: '' });
    datesGeneric(S, p);
    w.els.filter(x => x.lvl === 2).forEach((x, idx) => {
      const pc = wbsElPct(S, pid, x); const a = acts.find(y => y.id === map[x.c]);
      const rev = (on, toS, toF, why, appr) => { x.revs.push({ n: x.revs.length + 1, on: on + ' ' + ['10:20', '15:10', '17:45', '12:05'][x.revs.length % 4], fromS: x.rs, fromF: x.rf, toS, toF, reason: why, by: 'PM – Civil', appr, apprOn: addDays(on, 1) }); S.wbsLog.push({ at: on + ' 15:10', pid, c: x.c, type: 'Rescheduled', what: `${x.c} ${x.n}: finish ${fds(x.rf)} → ${fds(toF)} (R${x.revs.length})`, by: 'PM – Civil', reason: why }); x.rs = toS; x.rf = toF; };
      if (a) {
        const k = w.els.filter(y => y.lvl === 2 && map[y.c] === a.id).indexOf(x);
        x.ts = addDays(a.bs, k * 6); x.tf = a.bf; x.rs = x.ts; x.rf = x.tf; x.revs = [];
        const delta = diff(a.bf, a.af);
        if (delta > 3) { const n = delta > 40 ? 3 : delta > 15 ? 2 : 1; const t0 = a.as && a.as < TODAY ? a.as : addDays(TODAY, -40); for (let i = 1; i <= n; i++) { const on = addDays(t0, Math.round(diff(t0, addDays(TODAY, -4)) * i / (n + 0.4))); if (on > TODAY) break; rev(on < x.ts ? x.ts : on, x.rs, addDays(a.bf, Math.round(delta * i / n)), reasons[(i - 1 + idx) % reasons.length], delta * i / n > 14 ? 'MD' : 'PM – Civil'); } }
        if (a.as) x.as = addDays(a.as, k * 6);
      } else if (pc > 0 && pc < 100 && x.rf < TODAY) { const fc = addDays(TODAY, 20 + Math.round(R() * 30)); rev(addDays(TODAY, -9), x.rs, fc, reasons[idx % reasons.length], 'PM – Civil'); }
      if (pc >= 100) { x.as = x.as || x.ts; let fin = x.rf; if (fin >= TODAY) fin = addDays(TODAY, -4 - Math.round(R() * 10)); if (fin <= x.as) fin = addDays(x.as, 5); x.afin = fin; }
      else if (pc > 0) { x.as = x.as && x.as < TODAY ? x.as : addDays(TODAY, -12); if (x.rf <= TODAY) rev(addDays(TODAY, -3), x.rs, addDays(TODAY, 21), reasons[0], 'PM – Civil'); }
      else if (x.rs < TODAY) { const sh = diff(x.rs, TODAY) + 7; rev(addDays(TODAY, -8), addDays(x.rs, sh), addDays(x.rf, sh), reasons[(idx + 1) % reasons.length], sh > 14 ? 'MD' : 'PM – Civil'); }
    });
  });
  /* elements added after the baseline */
  const addLater = (pid, grp, n, u, qty, wgt, ts, tf, on, reason, ref) => { const w = S.wbs[pid]; const kids = w.els.filter(x => x.lvl === 2 && x.c.split('.')[0] === grp); const c = grp + '.' + (kids.length + 1); const at = w.els.indexOf(kids[kids.length - 1]) + 1; w.els.splice(at, 0, { c, n, lvl: 2, u, qty, w: wgt, tag: '', dpr: '', pc0: 0, done0: 0, ts, tf, rs: ts, rf: tf, revs: [], added: { at: on, by: 'PM – Civil', reason, ref } }); S.wbsLog.push({ at: on, pid, c, type: 'Added later', what: `${c} ${n} added after baseline (${u === 'LS' ? 'LS' : qty + ' ' + u}, weight ${wgt}%)`, by: 'PM – Civil', reason: reason + (ref ? ' · ' + ref : '') }); };
  addLater('P1', '3', 'Modular OT – civil & service provisions', 'LS', 1, 2, '2026-12-01', '2027-01-30', '2026-11-09 16:40', 'Client scope change – modular OT', 'CR/MG2601/014');
  addLater('P3', '4', 'Mezzanine floor – admin block', 'm³', 48, 2, '2026-12-07', '2027-01-16', '2026-11-03 12:25', 'Client request, VO approved', 'CR/MG2604/006');
  S.wbsLog.sort((a, b) => a.at < b.at ? 1 : -1);
  /* approval request times & targets */
  const times = ['16:05', '12:40', '11:15', '18:10', '17:35', '17:05', '14:20', '19:02', '16:20'];
  S.approvals.forEach((a, i) => { a.at = a.on + ' ' + times[i % times.length]; a.due = addWorkDays(a.on, SLA[a.kind] || 2); });
  const ped = S.wbs.P3.els.find(x => x.c === '2.2');
  S.approvals.push({ id: 'AP-1050', kind: 'resched', ref: 'WBS P3 · 2.2', pid: 'P3', t: `Reschedule WBS 2.2 Pedestals & anchor bolts – finish ${fds(ped.rf)} → ${fds(addDays(ped.rf, 14))}`, amt: null, role: 'MD', rule: 'D-05: revision on a critical element or beyond 14 days → MD', from: 'R. Deshmukh (PM – Civil)', on: '2026-11-14', at: '2026-11-14 16:20', due: '2026-11-16', status: 'Pending', pay: { pid: 'P3', c: '2.2', toS: ped.rs, toF: addDays(ped.rf, 14), reason: 'PEB anchor bolt template – vendor dispatch delayed again' } });
  ped.pend = 'AP-1050'; S.wbsLog.unshift({ at: '2026-11-14 16:20', pid: 'P3', c: '2.2', type: 'Revision requested', what: `2.2 Pedestals & anchor bolts: finish ${fds(ped.rf)} → ${fds(addDays(ped.rf, 14))} sent to MD (AP-1050)`, by: 'PM – Civil', reason: 'PEB anchor bolt template – vendor dispatch delayed again' });
  /* tasks */
  const T = (pid, st, wbs, t, who, prio, at, due, status, done) => ({ id: 'TSK-' + String(101 + S.tasks.length), pid, stage: st, wbs, t, who, prio, at, by: who === 'SE' ? 'PM – Civil' : 'MD', due, align: false, status, done: done || null, log: [{ at, who: 'Created', what: 'Task created and assigned' }].concat(status === 'In progress' ? [{ at: addDays(at.slice(0, 10), 1) + ' 09:40', who: who, what: 'Status → In progress' }] : []).concat(status === 'Blocked' ? [{ at: addDays(at.slice(0, 10), 2) + ' 11:05', who: who, what: 'Status → Blocked: contractor has not shared challans' }] : []).concat(done ? [{ at: done, who: who, what: 'Status → Done' }] : []) });
  S.tasks = [];
  [['P1', 7, '3.1', 'Approve pour card – Wing A L4 slab', 'PMCIV', 'High', '2026-11-15 17:10', '2026-11-17', 'Open'],
   ['P1', 7, '4.1', 'Rebuild out-of-plumb wall, L2 OT wing (NCR/MG2601/022)', 'SE', 'Medium', '2026-11-12 16:00', '2026-11-19', 'In progress'],
   ['P1', 7, '5.1', 'Get consultant reply on RFI-014 (OT layout)', 'PMC', 'High', '2026-11-06 10:15', '2026-11-10', 'Open'],
   ['P1', 7, '', 'Prepare client RA-08 bill (November) by 23rd', 'BILL', 'Medium', '2026-11-14 12:00', '2026-11-23', 'Open'],
   ['P1', 7, '3.3', 'Prepare modular OT BOQ for VO/MG2601/06', 'PMCOM', 'High', '2026-11-09 15:40', '2026-11-18', 'In progress'],
   ['P1', 7, '4.2', 'Plaster mock-up panel approval by client', 'QE', 'Low', '2026-11-03 10:00', '2026-11-08', 'Done', '2026-11-07 16:30'],
   ['P2', 7, '3.1', 'Plan 10th floor slab pour & RMC booking', 'SE', 'Medium', '2026-11-14 18:30', '2026-11-19', 'Open'],
   ['P2', 7, '5.1', 'Shaft riser revision per RFI/VB2501/052', 'SE', 'Low', '2026-11-13 11:00', '2026-11-21', 'Done', '2026-11-15 17:00'],
   ['P3', 7, '2.2', 'Submit pedestal recovery plan to MD', 'PMCIV', 'High', '2026-11-10 09:30', '2026-11-12', 'Open'],
   ['P3', 7, '', 'Collect October PF/ESI challans from Siddhi Infra', 'PMC', 'High', '2026-11-05 11:20', '2026-11-10', 'Blocked'],
   ['P3', 7, '4.1', 'Core test & consultant review – NCR/MG2604/009', 'QE', 'High', '2026-11-14 16:50', '2026-11-21', 'In progress'],
   ['P4', 8, '6.1', 'Close open snags before client walk-through', 'SE', 'High', '2026-11-09 18:00', '2026-11-25', 'In progress'],
   ['P4', 8, '6.2', 'Obtain tenant fire NOC for handover file', 'PMCOM', 'High', '2026-11-02 10:00', '2026-11-20', 'Open'],
   ['P5', 3, '', 'RERA registration – reply to authority query', 'PPH', 'Medium', '2026-11-11 14:30', '2026-11-18', 'Open'],
   ['P6', 9, '', 'Fix main gate sliding track (DLP-MG2509-08)', 'PMCIV', 'Low', '2026-11-09 12:10', '2026-11-20', 'Open'],
  ].forEach(r => S.tasks.push(T(...r)));
  /* photos on recent DPRs; one late entry */
  S.dprs.forEach(d => { if (d.date >= addDays(TODAY, -9)) d.imgs = d.acts.slice(0, 3).map((a, k) => ({ gen: 1, k, cap: a.n + ' – ' + a.loc, at: d.date + ' ' + ['11:20', '14:05', '16:40'][k] })); });
  const late = S.dprs.find(d => d.pid === 'P2' && d.date === '2026-11-11'); if (late) { late.late = { at: '2026-11-12 10:40', by: 'S. Meshram' }; late.sub = 'late entry'; }
}

/* ---------- generated site photo (stand-in for camera images in the demo) ---------- */
function photoSVG(pid, cap, k, date) {
  const R = rng((pid.charCodeAt(1) * 97 + k * 31 + +date.slice(8, 10) * 7) | 0); const W = 400, H = 280; const sky = ['#9CC3E6', '#B9D3EA', '#C9D2DA', '#A8C8E8'][Math.floor(R() * 4)];
  const c = cap.toLowerCase(); const inside = /plaster|conduit|plumbing|furniture|snag|workstation/.test(c);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${inside ? '#D8D2C6' : sky}"/>`;
  if (inside) {
    s += `<polygon points="0,0 400,0 330,60 70,60" fill="#ECE8E0"/><polygon points="70,60 330,60 330,210 70,210" fill="#E2DCD0"/><polygon points="0,0 70,60 70,210 0,280" fill="#CFC7B8"/><polygon points="400,0 330,60 330,210 400,280" fill="#C8BFAF"/><polygon points="0,280 70,210 330,210 400,280" fill="#A79C88"/>`;
    if (/conduit|plumbing/.test(c)) for (let i = 0; i < 5; i++) s += `<path d="M${90 + i * 45} 60 V${150 + R() * 40} H${110 + i * 45}" stroke="${/plumbing/.test(c) ? '#E8A33D' : '#3C6E9F'}" stroke-width="5" fill="none"/>`;
    if (/plaster/.test(c)) s += `<rect x="70" y="60" width="${120 + R() * 80}" height="150" fill="#F2EFE9"/><rect x="200" y="150" width="40" height="60" fill="#8A7B66"/><line x1="220" y1="150" x2="200" y2="100" stroke="#5A4A3A" stroke-width="3"/>`;
    if (/furniture|workstation|snag/.test(c)) for (let i = 0; i < 4; i++) s += `<rect x="${90 + i * 60}" y="170" width="50" height="14" fill="#F4F4F2"/><rect x="${95 + i * 60}" y="184" width="4" height="22" fill="#555"/><rect x="${98 + i * 60}" y="150" width="30" height="20" fill="#2E3B48"/>`;
  } else {
    s += `<rect y="215" width="${W}" height="65" fill="#9C8A6E"/>`; const floors = pid === 'P2' ? 9 : pid === 'P3' ? 2 : 5; const fh = Math.min(30, 170 / floors); const bx = 70, bw = 230;
    if (pid === 'P3' && /pedestal/.test(c)) { for (let i = 0; i < 6; i++) s += `<rect x="${40 + i * 58}" y="190" width="26" height="30" fill="#A9A9A4"/><line x1="${48 + i * 58}" y1="190" x2="${48 + i * 58}" y2="178" stroke="#444" stroke-width="3"/><line x1="${58 + i * 58}" y1="190" x2="${58 + i * 58}" y2="178" stroke="#444" stroke-width="3"/>`; }
    else { for (let f = 0; f < floors; f++) { const y = 215 - (f + 1) * fh; const top = f === floors - 1; s += `<rect x="${bx}" y="${y}" width="${bw}" height="${fh}" fill="${top && /rcc|slab|column/.test(c) ? '#C98A3E' : f < floors * 0.5 && /masonry|brick/.test(c) ? '#B5623F' : '#B8B6AE'}" stroke="#7D7A72" stroke-width="1.5"/>`; for (let i = 1; i < 6; i++) s += `<line x1="${bx + i * bw / 6}" y1="${y}" x2="${bx + i * bw / 6}" y2="${y + fh}" stroke="#7D7A72" stroke-width="2"/>`; }
      const ty = 215 - floors * fh; s += `<line x1="330" y1="215" x2="330" y2="${ty - 50}" stroke="#E9A23B" stroke-width="6"/><line x1="230" y1="${ty - 45}" x2="390" y2="${ty - 45}" stroke="#E9A23B" stroke-width="5"/><line x1="260" y1="${ty - 45}" x2="260" y2="${ty - 5}" stroke="#333" stroke-width="1.5"/>`;
      if (/rcc|slab|column/.test(c)) for (let i = 0; i < 10; i++) s += `<line x1="${bx + 10 + i * 22}" y1="${ty}" x2="${bx + 10 + i * 22}" y2="${ty - 12}" stroke="#555" stroke-width="2"/>`; }
    for (let i = 0; i < 3; i++) s += `<circle cx="${40 + R() * 320}" cy="${235 + R() * 25}" r="5" fill="#F2C230"/><rect x="${36 + R() * 320}" y="245" width="8" height="18" fill="#1F4E79"/>`;
  }
  s += `<rect y="246" width="${W}" height="34" fill="rgba(0,0,0,.55)"/><text x="10" y="268" fill="#fff" font-family="Arial" font-size="13">${e(cap.slice(0, 46))}</text><text x="390" y="20" fill="#fff" font-family="Arial" font-size="12" text-anchor="end" stroke="#000" stroke-width=".4">${date.split('-').reverse().join('/')} · GPS ✓</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}
const imgSrc = (d, im) => im.src || photoSVG(d.pid, im.cap, im.k || 0, d.date);
function gallery(items) { return `<div class="gallery">${items.map(([d, im, i]) => `<figure><img src="${imgSrc(d, im)}" alt="${e(im.cap)}" data-act="viewImg" data-id="${d.id}" data-i="${i}" loading="lazy"><figcaption>${e(im.cap)}<small>${fdt(im.at || d.date)}${im.src ? ' · uploaded' : ''}</small></figcaption></figure>`).join('')}</div>`; }
function photoSec(d) { const ims = d.imgs || []; return sec(`Site photographs (${ims.length || d.photos})`, ims.length ? gallery(ims.map((im, i) => [d, im, i])) : `<span class="sm">${d.photos} dated photos on file</span>`); }
function weeklyPhotos(p, we) { const ws = addDays(we, -5); const items = S.dprs.filter(d => d.pid === p.id && d.date >= ws && d.date <= we).flatMap(d => (d.imgs || []).map((im, i) => [d, im, i])); const tot = S.dprs.filter(d => d.pid === p.id && d.date >= ws && d.date <= we).reduce((s, d) => s + Math.max(d.photos || 0, (d.imgs || []).length), 0); return sec(`Site photographs this week (${tot})`, items.length ? gallery(items.slice(-9).reverse()) : '<span class="sm">No photos uploaded this week.</span>'); }

/* ---------- WBS dates & revisions ---------- */
function elStatus(pid, x) {
  const pc = wbsElPct(S, pid, x);
  if (pc >= 99.95) { const late = x.afin && x.tf ? diff(x.tf, x.afin) : 0; return late > 0 ? ['Completed late (+' + late + ' d)', 'warn'] : ['Completed on time', 'good']; }
  if (!x.rf) return ['No dates', ''];
  if (pc > 0) return TODAY > x.rf ? ['Overdue', 'bad'] : x.rf > x.tf ? ['Delayed +' + diff(x.tf, x.rf) + ' d', 'warn'] : ['On track', 'good'];
  return TODAY > x.rs ? ['Start overdue', 'bad'] : x.rf > x.tf ? ['Rescheduled +' + diff(x.tf, x.rf) + ' d', 'warn'] : ['Not started', ''];
}
function wbsTabs(p) { const t = S.wbsTab || 'struct'; return `<div class="tabs">${[['struct', 'Structure & progress'], ['dates', 'Target vs rescheduled dates'], ['gantt', 'WBS Gantt'], ['log', 'Change log']].map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-act="wbsTab" data-v="${k}">${l}</button>`).join('')}</div>`; }
function wbsTabBody(p) {
  const t = S.wbsTab, w = S.wbs[p.id], l2 = w.els.filter(x => x.lvl === 2);
  if (t === 'dates') {
    const revd = l2.filter(x => x.revs && x.revs.length), totRev = l2.reduce((s, x) => s + (x.revs || []).length, 0), maxSlip = Math.max(0, ...l2.map(x => x.rf && x.tf ? diff(x.tf, x.rf) : 0)), od = l2.filter(x => elStatus(p.id, x)[1] === 'bad').length;
    return `<div class="kpis">${kpi('Elements rescheduled', revd.length + ' / ' + l2.length, 'at least one revision', revd.length ? 'warn' : 'good')}${kpi('Total date revisions', totRev, 'R1, R2… per element')}${kpi('Max finish slip', maxSlip + ' d', 'current vs target', maxSlip > 30 ? 'bad' : maxSlip ? 'warn' : 'good')}${kpi('Overdue elements', od, 'past current dates', od ? 'bad' : 'good')}${kpi('Revisions awaiting approval', l2.filter(x => x.pend).length, 'see Approvals')}</div>` +
      card('Planning dates – target (baseline R0) vs rescheduled', table([
        { t: 'WBS', f: x => code(x.c) }, { t: 'Element', f: x => `${e(x.n)}${x.added ? ' ' + pill('Added later', 'warn') : ''}` },
        { t: 'Target start', f: x => fds(x.ts) }, { t: 'Target finish', f: x => `<b>${fds(x.tf)}</b>` },
        { t: 'Current start', f: x => `<span style="${x.rs !== x.ts ? 'color:var(--warn);font-weight:600' : ''}">${fds(x.rs)}</span>` }, { t: 'Current finish', f: x => `<span style="${x.rf !== x.tf ? 'color:var(--bad);font-weight:600' : ''}">${fds(x.rf)}</span>` },
        { t: 'Revisions', num: 1, f: x => `<button class="revbtn ${(x.revs || []).length ? 'has' : ''}" data-act="revHist" data-pid="${p.id}" data-c="${x.c}" title="Revision history">${(x.revs || []).length ? 'R' + x.revs.length : 'R0'}</button>` },
        { t: 'Slip', num: 1, f: x => { const d = diff(x.tf, x.rf); return d > 0 ? `<b style="color:var(--bad)">+${d} d</b>` : d < 0 ? `<span style="color:var(--good)">${d} d</span>` : '0'; } },
        { t: 'Actual', f: x => `<span class="sm">${x.as ? fds(x.as) : '—'} → ${x.afin ? fds(x.afin) : '…'}</span>` },
        { t: '%', num: 1, f: x => wbsElPct(S, p.id, x).toFixed(0) + '%' },
        { t: 'Status', f: x => { const [s, tn] = elStatus(p.id, x); return pill(s, tn); } },
        { t: '', f: x => x.pend ? pill('Revision pending ' + x.pend, 'warn') : wbsElPct(S, p.id, x) < 99.95 ? `<button class="btn sm" data-act="resched" data-pid="${p.id}" data-c="${x.c}">Reschedule</button>` : '' },
      ], l2), `<span class="sm muted">Target dates never change; every reschedule is a numbered revision with reason and approver.</span>`, true);
  }
  if (t === 'gantt') return card('WBS Gantt – target vs current dates', gantt(l2.filter(x => x.ts).map(x => { const pc = wbsElPct(S, p.id, x); return { id: x.c, n: x.n + ((x.revs || []).length ? ' (R' + x.revs.length + ')' : ''), bs: x.ts, bf: x.tf, as: x.as || x.rs, af: pc >= 99.95 ? (x.afin || x.rf) : x.rf, pc: Math.round(pc), crit: true }; })).replace('Baseline (D-05)', 'Target dates (R0)').replace('Actual / forecast', 'Current / rescheduled').replace('Critical activity late > 3 days', 'Finishing > 3 days after target'), '', true);
  return card('WBS change log', table([{ t: 'Date & time', f: r => `<span class="code">${fdt(r.at)}</span>` }, { t: 'Type', f: r => pill(r.type, r.type === 'Added later' ? 'warn' : r.type === 'Rescheduled' ? 'bad' : r.type === 'Revision requested' ? 'info' : r.type === 'Returned' ? 'bad' : 'good') }, { t: 'WBS', f: r => code(r.c || '—') }, { t: 'Change', f: r => e(r.what) }, { t: 'Reason', f: r => `<span class="sm">${e(r.reason || '—')}</span>` }, { t: 'By', k: 'by' }], S.wbsLog.filter(r => r.pid === p.id)), '', true);
}
function revHist(pid, c) {
  const x = S.wbs[pid].els.find(y => y.c === c); const ap = x.pend ? S.approvals.find(a => a.id === x.pend) : null;
  drawer(`${c} · ${e(x.n)} — date revisions`, `<dl class="kv"><dt>Target (R0)</dt><dd>${fd(x.ts)} → <b>${fd(x.tf)}</b></dd><dt>Current</dt><dd>${fd(x.rs)} → <b>${fd(x.rf)}</b> ${diff(x.tf, x.rf) > 0 ? pill('+' + diff(x.tf, x.rf) + ' d', 'bad') : ''}</dd><dt>Times revised</dt><dd><b>${(x.revs || []).length}</b></dd>${x.added ? `<dt>Added later</dt><dd>${fdt(x.added.at)} by ${e(x.added.by)} — ${e(x.added.reason)} ${e(x.added.ref || '')}</dd>` : ''}</dl>
  <div class="timeline"><div class="tl"><b>R0 · Baseline</b><span>${fd(x.ts)} → ${fd(x.tf)}</span><small>Locked on WBS assignment</small></div>${(x.revs || []).map(r => `<div class="tl rev"><b>R${r.n} · ${fdt(r.on)}</b><span>${fds(r.fromF)} → <b>${fd(r.toF)}</b> (${diff(r.fromF, r.toF) >= 0 ? '+' : ''}${diff(r.fromF, r.toF)} d)</span><small>${e(r.reason)} · requested by ${e(r.by)} · approved by ${e(r.appr)}${r.apprOn ? ' on ' + fdt(r.apprOn) : ''}</small></div>`).join('')}${ap ? `<div class="tl pend"><b>Pending · ${ap.id}</b><span>→ ${fd(ap.pay.toF)}</span><small>Requested ${fdt(apAt(ap))} · approver ${e(approvalRole(ap))} · target ${fd(apDue(ap))}</small></div>` : ''}</div>
  ${!x.pend && wbsElPct(S, pid, x) < 99.95 ? `<button class="btn pri" data-act="resched" data-pid="${pid}" data-c="${c}">Request reschedule</button>` : ''}`);
}
function reschedForm(pid, c) {
  const x = S.wbs[pid].els.find(y => y.c === c); const p = P(pid);
  modal(`Reschedule ${c} · ${e(x.n)}`, rule(`Target (R0) <b>${fd(x.ts)} → ${fd(x.tf)}</b> · current <b>${fd(x.rs)} → ${fd(x.rf)}</b> · revised ${(x.revs || []).length} time(s). A change of more than 14 days or beyond the target by more than 14 days goes to <b>MD</b>; otherwise <b>PM – Civil</b> approves. Target date for the approval: ${SLA.resched} working days.`) +
    fields([{ k: 'rs', l: 'New start', type: 'date', v: x.rs }, { k: 'rf', l: 'New finish', type: 'date', v: addDays(x.rf, 7), req: 1 }, { k: 'reason', l: 'Reason for revision', type: 'select', o: ['Drawing / RFI awaited', 'Material delivery delay', 'Labour shortage', 'Client change (CR/VO)', 'Weather', 'Quality rework (NCR)', 'Predecessor delayed', 'Other'] }, { k: 'detail', l: 'Details', type: 'textarea', req: 1, w: 1 }]),
    f => { const toMD = Math.abs(diff(x.rf, f.rf)) > 14 || diff(x.tf, f.rf) > 14; const id = nextApId(); const at = TODAY + ' ' + nowHM();
      S.approvals.unshift({ id, kind: 'resched', ref: 'WBS ' + pid + ' · ' + c, pid, t: `Reschedule WBS ${c} ${x.n} – finish ${fds(x.rf)} → ${fds(f.rf)}`, amt: null, role: toMD ? 'MD' : 'PM – Civil', rule: toMD ? 'D-05: change > 14 days → MD' : 'D-05: minor revision → PM – Civil', from: PEOPLE[S.role] + ' (' + S.role + ')', on: TODAY, at, due: addWorkDays(TODAY, SLA.resched), status: 'Pending', pay: { pid, c, toS: f.rs, toF: f.rf, reason: f.reason + ' – ' + f.detail } });
      x.pend = id; S.wbsLog.unshift({ at, pid, c, type: 'Revision requested', what: `${c} ${x.n}: finish ${fds(x.rf)} → ${fds(f.rf)} sent to ${toMD ? 'MD' : 'PM – Civil'} (${id})`, by: PEOPLE[S.role], reason: f.reason + ' – ' + f.detail });
      log(`Requested reschedule of ${c} ${x.n} (${id})`, pid, 'WBS'); toast(`${id} sent to ${toMD ? 'MD' : 'PM – Civil'} · target approval ${fds(addWorkDays(TODAY, SLA.resched))}`); }, 'Send for approval');
}
function applyResched(a, ok) {
  const { pid, c, toS, toF, reason } = a.pay; const x = S.wbs[pid].els.find(y => y.c === c); if (!x) return; x.pend = null; const at = TODAY + ' ' + nowHM();
  if (!ok) { S.wbsLog.unshift({ at, pid, c, type: 'Returned', what: `Revision ${a.id} for ${c} returned – dates unchanged`, by: PEOPLE[S.role], reason: '' }); return; }
  x.revs = x.revs || []; x.revs.push({ n: x.revs.length + 1, on: apAt(a), fromS: x.rs, fromF: x.rf, toS, toF, reason, by: a.from, appr: PEOPLE[S.role], apprOn: at });
  S.wbsLog.unshift({ at, pid, c, type: 'Rescheduled', what: `${c} ${x.n}: finish ${fds(x.rf)} → ${fds(toF)} (R${x.revs.length}, ${a.id})`, by: PEOPLE[S.role], reason });
  x.rs = toS; x.rf = toF;
  S.tasks.filter(t => t.pid === pid && t.wbs === c && t.align && t.status !== 'Done').forEach(t => { t.log.push({ at, who: 'System', what: `Target ${fds(t.due)} → ${fds(toF)} realigned to WBS revision R${x.revs.length}` }); t.due = toF; });
}
function addLaterForm(pid) {
  const w = S.wbs[pid]; const groups = w.els.filter(x => x.lvl === 1);
  modal('Add activity to project WBS (after baseline)', rule('Activities added after the WBS was assigned are flagged <b>Added later</b>, kept in the change log with date, time, person and reason, and shown on the planning sheets. Weighted progress recalculates on the new total weight.') +
    fields([{ k: 'g', l: 'WBS group', type: 'select', o: groups.map(g => [g.c, g.c + ' ' + g.n]) }, { k: 'n', l: 'Activity name', req: 1, w: 1 }, { k: 'u', l: 'Unit', type: 'select', o: ['m³', 'm²', 'rm', 'MT', 'nos', 'LS'] }, { k: 'qty', l: 'Scope quantity', type: 'number', v: 1 }, { k: 'w', l: 'Weight %', type: 'number', v: 1 }, { k: 'ref', l: 'Reference (CR / VO / instruction)' }, { k: 'ts', l: 'Target start', type: 'date', v: addDays(TODAY, 7) }, { k: 'tf', l: 'Target finish', type: 'date', v: addDays(TODAY, 37) }, { k: 'reason', l: 'Why is it being added?', type: 'textarea', req: 1, w: 1 }]),
    f => { const kids = w.els.filter(x => x.lvl === 2 && x.c.split('.')[0] === f.g); const c = f.g + '.' + (kids.length + 1); const at = TODAY + ' ' + nowHM(); const idx = kids.length ? w.els.indexOf(kids[kids.length - 1]) + 1 : w.els.findIndex(x => x.c === f.g) + 1;
      w.els.splice(idx, 0, { c, n: f.n, lvl: 2, u: f.u, qty: f.u === 'LS' ? 1 : +f.qty || 1, w: +f.w || 0, tag: '', dpr: '', pc0: 0, done0: 0, ts: f.ts, tf: f.tf, rs: f.ts, rf: f.tf, revs: [], added: { at, by: PEOPLE[S.role] + ' (' + S.role + ')', reason: f.reason, ref: f.ref } });
      S.wbsLog.unshift({ at, pid, c, type: 'Added later', what: `${c} ${f.n} added after baseline (${f.u === 'LS' ? 'LS' : f.qty + ' ' + f.u}, weight ${f.w}%)`, by: PEOPLE[S.role], reason: f.reason + (f.ref ? ' · ' + f.ref : '') });
      log(`Added WBS activity ${c} ${f.n} after baseline`, pid, 'WBS'); toast(`${c} added and logged as "Added later"`); }, 'Add activity');
}

/* ---------- tasks ---------- */
const TSTAT = ['Open', 'In progress', 'Blocked', 'Done'];
const roleName = k => (RACI_ROLES.find(r => r[0] === k) || [k, k])[1];
function stageGroups(p, st) { const w = S.wbs[p.id]; if (!w) return []; const g = w.els.filter(x => x.lvl === 1).map(x => x.c); if (st <= 6) return [g[0]]; if (st === 7) return g.slice(1, -1); return [g[g.length - 1]]; }
function stageEls(p, st) { const w = S.wbs[p.id]; if (!w) return []; const gs = stageGroups(p, st); return w.els.filter(x => x.lvl === 2 && gs.includes(x.c.split('.')[0])); }
const taskEl = t => t.wbs && S.wbs[t.pid] ? S.wbs[t.pid].els.find(x => x.c === t.wbs) : null;
function taskAlign(t) { const x = taskEl(t); if (!x) return t.wbs ? '' : '<span class="sm muted">Stage-level</span>'; return t.due > x.rf ? pill('After WBS finish ' + fds(x.rf), 'bad') : t.align ? pill('Aligned to WBS', 'info') : `<span class="sm muted">WBS finish ${fds(x.rf)}</span>`; }
const taskOverdue = t => t.status !== 'Done' && !['Draft', 'Pending Approval', 'Returned', 'Pending Verification'].includes(t.st) && t.due < TODAY;
V.tasks = () => {
  const view = S.taskView || 'board'; let list = S.tasks.filter(t => entOk(P(t.pid)) && (S.pf === 'ALL' || t.pid === S.pf)); if (S.taskMine) list = list.filter(t => roleName(t.who) === S.role || t.who === S.role);
  const open = list.filter(t => t.status !== 'Done'), done = list.filter(t => t.status === 'Done');
  const card_ = t => { const x = taskEl(t); return `<div class="tcard ${t.prio}" data-act="viewTask" data-id="${t.id}" role="button" tabindex="0"><div class="spread"><span class="code">${t.id}</span>${t.status === 'Done' ? pill('Done ' + fds(t.done.slice(0, 10)), 'good') : dueChip(t.due)}</div><b>${e(t.t)}</b><div class="sm muted">${e(pname(t.pid))} · ${e(P(t.pid).ent === 'INH' ? STAGES[t.stage].inh : STAGES[t.stage].t)}</div>${x ? `<div class="sm">${code(x.c)} ${e(x.n)}</div>` : ''}<div class="spread sm"><span>👤 ${e((S.team[t.pid] || {})[t.who] || roleName(t.who))}</span><span class="muted">target ${fds(t.due)}</span></div></div>`; };
  return head('Task manager', 'Tasks are allotted by project and lifecycle stage, linked to a WBS element of that stage, and carry a target date. Tasks kept aligned to the WBS move automatically when the element is rescheduled. Every change is time-stamped in the task log.', `${pfSelect()}<label class="row sm" style="gap:4px"><input type="checkbox" id="tmine" data-act="taskMine" ${S.taskMine ? 'checked' : ''}> My tasks (${e(S.role)})</label><button class="btn pri" data-act="newTask">+ New task</button>`) +
    `<div class="kpis">${kpi('Open tasks', open.length, open.filter(t => t.status === 'Blocked').length + ' blocked')}${kpi('Overdue', open.filter(taskOverdue).length, 'past target date', open.some(taskOverdue) ? 'bad' : 'good')}${kpi('Due in 7 days', open.filter(t => t.due >= TODAY && t.due <= addDays(TODAY, 7)).length, 'upcoming')}${kpi('Completed on time', done.length ? pct(done.filter(t => t.done.slice(0, 10) <= t.due).length / done.length * 100) : '—', done.length + ' done')}${kpi('Beyond WBS finish', open.filter(t => { const x = taskEl(t); return x && t.due > x.rf; }).length, 'target after element finish', 'warn')}</div>` +
    `<div class="tabs"><button class="${view === 'board' ? 'on' : ''}" data-act="taskView" data-v="board">Board</button><button class="${view === 'list' ? 'on' : ''}" data-act="taskView" data-v="list">List</button><button class="${view === 'stage' ? 'on' : ''}" data-act="taskView" data-v="stage">By project & stage</button></div>` +
    (view === 'board' ? `<div class="kanban">${TSTAT.map(s => `<div class="kcol"><div class="kh ${s.replace(' ', '')}"><b>${s}</b><span>${list.filter(t => t.status === s).length}</span></div>${list.filter(t => t.status === s).sort((a, b) => a.due < b.due ? -1 : 1).map(card_).join('') || '<div class="empty sm">None</div>'}</div>`).join('')}</div>` :
      view === 'list' ? card('All tasks', table([{ t: 'Task', f: t => `${code(t.id)} <b>${e(t.t)}</b>` }, { t: 'Project / stage', f: t => `${e(pname(t.pid))}<div class="sm muted">${e(STAGES[t.stage].t)}</div>` }, { t: 'WBS', f: t => { const x = taskEl(t); return x ? code(x.c) + ' <span class="sm">' + e(x.n) + '</span>' : '—'; } }, { t: 'Assigned to', f: t => `${e((S.team[t.pid] || {})[t.who] || '—')}<div class="sm muted">${e(roleName(t.who))}</div>` }, { t: 'Priority', f: t => pill(t.prio, t.prio === 'High' ? 'bad' : t.prio === 'Medium' ? 'warn' : '') }, { t: 'Created', f: t => `<span class="code">${fdt(t.at)}</span>` }, { t: 'Target', f: t => `${fds(t.due)} ${t.status === 'Done' ? '' : dueChip(t.due)}` }, { t: 'WBS alignment', f: taskAlign }, { t: 'Status', f: t => pill(t.status, t.status === 'Done' ? 'good' : t.status === 'Blocked' ? 'bad' : t.status === 'In progress' ? 'info' : '') }], list.sort((a, b) => a.due < b.due ? -1 : 1), { click: t => `data-act="viewTask" data-id="${t.id}"` }), '', true) :
      card('Tasks by project and lifecycle stage', `<div class="tbl"><table><thead><tr><th>Project</th>${STAGES.map((s, i) => `<th class="num">${String(i + 1).padStart(2, '0')}<div style="font-weight:400;text-transform:none;letter-spacing:0">${e(s.t.split(' ')[0])}</div></th>`).join('')}</tr></thead><tbody>${projs().filter(p => S.pf === 'ALL' || p.id === S.pf).map(p => `<tr><td><b>${e(p.short)}</b></td>${STAGES.map((s, i) => { const ts = list.filter(t => t.pid === p.id && t.stage === i); const o = ts.filter(t => t.status !== 'Done').length, od = ts.filter(taskOverdue).length; return `<td class="num">${ts.length ? `<span class="pill ${od ? 'bad' : o ? 'info' : 'good'}">${o} open${od ? ' · ' + od + ' late' : ''}</span>` : '<span class="muted">·</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`, '', true));
};
function taskForm(pid) {
  pid = pid || (S.pf !== 'ALL' ? S.pf : firstP()); const p0 = P(pid);
  modal('New task', rule('Pick the project and lifecycle stage; the WBS list shows the elements of that stage. With <b>Keep aligned</b> on, the target date follows the element\'s current finish date and moves when the element is rescheduled.') +
    fields([{ k: 'pid', l: 'Project', type: 'select', o: S.projects.filter(entOk).map(p => [p.id, p.code + ' · ' + p.short]), v: pid }, { k: 'stage', l: 'Lifecycle stage', type: 'select', o: STAGES.map((s, i) => [String(i), String(i + 1).padStart(2, '0') + ' ' + s.t]), v: String(p0.stage) }, { k: 'wbs', l: 'WBS element', type: 'select', o: [['', '— Stage-level (no element)']], w: 1 }, { k: 't', l: 'Task', req: 1, w: 1 }, { k: 'who', l: 'Assign to', type: 'select', o: RACI_ROLES.map(([k, l]) => [k, l]) , v: 'SE' }, { k: 'prio', l: 'Priority', type: 'select', o: ['High', 'Medium', 'Low'], v: 'Medium' }, { k: 'due', l: 'Target date', type: 'date', v: addDays(TODAY, 7), req: 1 }, { k: 'align', l: 'Date alignment', type: 'select', o: [['1', 'Keep aligned to WBS finish date'], ['0', 'Fixed target date']] }]) + `<div class="rule" id="tskChk"></div>`,
    f => { const p = P(f.pid); const at = TODAY + ' ' + nowHM(); const id = 'TSK-' + (101 + S.tasks.length); const t = { id, pid: p.id, stage: +f.stage, wbs: f.wbs, t: f.t, who: f.who, prio: f.prio, at, by: PEOPLE[S.role] + ' (' + S.role + ')', due: f.due, align: f.align === '1' && !!f.wbs, status: 'Open', done: null, log: [{ at, who: PEOPLE[S.role], what: 'Task created and assigned to ' + roleName(f.who) }] };
      S.tasks.unshift(t); log(`Created task ${id} – ${f.t}`, p.id, 'Task'); toast(`${id} assigned to ${(S.team[p.id] || {})[f.who] || roleName(f.who)} · target ${fds(f.due)}`); }, 'Create task');
  const fm = document.getElementById('mform'); const upd = ev => { const p = P(fm.pid.value); const st = +fm.stage.value; const els = stageEls(p, st);
    if (!ev || ev.target.name !== 'wbs' && ev.target.name !== 'due' && ev.target.name !== 'align') fm.wbs.innerHTML = `<option value="">— Stage-level (no element)</option>` + els.map(x => `<option value="${x.c}">${x.c} ${e(x.n)} · finish ${fds(x.rf)} · ${wbsElPct(S, p.id, x).toFixed(0)}%</option>`).join('');
    const x = els.find(y => y.c === fm.wbs.value); if (x && fm.align.value === '1' && (!ev || ev.target.name !== 'due')) fm.due.value = x.rf;
    document.getElementById('tskChk').innerHTML = !S.wbs[p.id] ? '<b>No WBS on this project</b> — task will be stage-level.' : !els.length ? 'No WBS elements mapped to this stage — task will be stage-level.' : x ? (fm.due.value > x.rf ? `<b style="color:var(--bad)">Target ${fds(fm.due.value)} is after the WBS finish ${fds(x.rf)}</b> — it will be flagged.` : `<b style="color:var(--good)">Aligned:</b> WBS ${x.c} finishes ${fd(x.rf)} (target ${fd(x.tf)}, revised ${(x.revs || []).length}×).`) : `${els.length} WBS elements in this stage.`; };
  fm.addEventListener('change', upd); upd();
}
function taskDrawer(id) {
  const t = S.tasks.find(x => x.id === id); const x = taskEl(t); const p = P(t.pid);
  drawer(`${t.id} · ${e(t.t)}`, `<dl class="kv"><dt>Project</dt><dd>${e(p.name)}</dd><dt>Stage</dt><dd>${String(t.stage + 1).padStart(2, '0')} ${e(p.ent === 'INH' ? STAGES[t.stage].inh : STAGES[t.stage].t)}</dd><dt>WBS element</dt><dd>${x ? `${x.c} ${e(x.n)} — finish ${fd(x.rf)} (${wbsElPct(S, t.pid, x).toFixed(0)}%)` : 'Stage-level'}</dd><dt>Assigned to</dt><dd>${e((S.team[t.pid] || {})[t.who] || '—')} · ${e(roleName(t.who))}</dd><dt>Created</dt><dd>${fdt(t.at)} by ${e(t.by)}</dd><dt>Target date</dt><dd><b>${fd(t.due)}</b> ${t.status === 'Done' ? '' : dueChip(t.due)} ${taskAlign(t)}</dd><dt>Status</dt><dd>${pill(t.status, t.status === 'Done' ? 'good' : t.status === 'Blocked' ? 'bad' : 'info')}${t.done ? ' · completed ' + fdt(t.done) : ''}</dd></dl>
    <div class="row">${TSTAT.filter(s => s !== t.status).map(s => `<button class="btn sm ${s === 'Done' ? 'good' : ''}" data-act="taskStatus" data-id="${t.id}" data-v="${s}">Mark ${s}</button>`).join('')}</div>
    <div class="row" style="flex-wrap:nowrap"><input type="text" id="tnote" placeholder="Add a note or update…" style="flex:1"><button class="btn" data-act="taskNote" data-id="${t.id}">Add</button></div>
    <div><div class="code" style="margin-bottom:6px">TASK LOG</div><div class="timeline">${t.log.slice().reverse().map(l => `<div class="tl"><b>${fdt(l.at)}</b><span>${e(l.what)}</span><small>${e(l.who)}</small></div>`).join('')}</div></div>`);
}
function projTaskCard(p) { const ts = S.tasks.filter(t => t.pid === p.id && t.status !== 'Done').sort((a, b) => a.due < b.due ? -1 : 1); return card(`Open tasks (${ts.length})`, ts.length ? ts.map(t => `<div class="alert" data-act="viewTask" data-id="${t.id}" style="cursor:pointer"><span class="sev ${taskOverdue(t) ? 'critical' : t.prio === 'High' ? 'high' : 'medium'}"></span><div><div class="m">${e(t.t)}</div><div class="r">${t.id} · ${e(roleName(t.who))} · ${t.wbs ? 'WBS ' + t.wbs + ' · ' : ''}target ${fds(t.due)}</div></div><div>${dueChip(t.due)}</div></div>`).join('') : '<div class="empty">No open tasks.</div>', `<button class="btn sm" data-act="newTask" data-pid="${p.id}">+ Task</button>`, true); }

/* ---------- alerts for plan, approvals, tasks ---------- */
function planAlerts(add) {
  S.approvals.filter(a => a.status === 'Pending' && apDue(a) < TODAY).forEach(a => add('high', a.pid, `${a.id} awaiting ${approvalRole(a)} since ${fdt(apAt(a))} – target was ${fds(apDue(a))}: ${a.t}`, 'Approval past its target date → escalate to next level (D-41)', approvalRole(a), 'D-41'));
  (S.tasks || []).filter(taskOverdue).forEach(t => add('medium', t.pid, `${t.id} overdue (target ${fds(t.due)}): ${t.t}`, 'Task past target date', roleName(t.who), 'D-13'));
  Object.entries(S.wbs || {}).forEach(([pid, w]) => w.els.filter(x => x.lvl === 2 && x.rf && x.rf < TODAY && wbsElPct(S, pid, x) < 99.95).forEach(x => add('medium', pid, `WBS ${x.c} ${x.n} past current finish ${fds(x.rf)} at ${wbsElPct(S, pid, x).toFixed(0)}%`, 'Reschedule with reason or recover — every revision is counted', 'PM – Civil', 'D-05')));
}

/* ---------- activity log ---------- */
V.activity = () => {
  const f = S.actF || 'all';
  let rows = S.audit.map(a => ({ at: a.t, pid: a.pid, ent: a.ent, type: a.type || 'Update', what: a.what, by: a.who, flag: '' }))
    .concat((S.wbsLog || []).map(r => ({ at: r.at, pid: r.pid, type: 'WBS · ' + r.type, what: r.what + (r.reason ? ' — ' + r.reason : ''), by: r.by, flag: r.type === 'Added later' ? 'Added later' : '' })))
    .concat((S.tasks || []).flatMap(t => t.log.map(l => ({ at: l.at, pid: t.pid, type: 'Task', what: `${t.id} ${t.t}: ${l.what}`, by: l.who, flag: '' }))))
    .concat(S.dprs.filter(d => d.late).map(d => ({ at: d.late.at, pid: d.pid, type: 'DPR', what: `DPR for ${fd(d.date)} entered on ${fdt(d.late.at)}`, by: d.late.by, flag: 'Late entry' })))
    .concat(S.approvals.filter(a => a.decAt).map(a => ({ at: a.decAt, pid: a.pid, ent: a.ent || (/^crm/.test(a.kind || '') ? 'INH' : ''), type: 'Approval', what: `${a.id} ${a.status.toLowerCase()} – ${a.t} (requested ${fdt(apAt(a))}, target ${fds(apDue(a))})`, by: a.by, flag: a.decAt.slice(0, 10) > apDue(a) ? 'Decided late' : '' })));
  rows = rows.filter(r => uxAudOk(r) && (S.pf === 'ALL' || r.pid === S.pf || !r.pid));
  if (f === 'later') rows = rows.filter(r => r.flag); else if (f !== 'all') rows = rows.filter(r => r.type.startsWith(f));
  rows.sort((a, b) => a.at < b.at ? 1 : -1);
  return head('Activity log', 'Every entry and change with date, time and person — including activities added after the baseline, DPRs entered late and approvals decided after their target date.', pfSelect()) +
    `<div class="tabs">${[['all', 'All'], ['later', 'Added later & late entries'], ['WBS', 'WBS changes'], ['Task', 'Tasks'], ['Approval', 'Approvals'], ['DPR', 'DPR']].map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-act="actF" data-v="${k}">${l}</button>`).join('')}</div>` +
    card(`${rows.length} entries`, table([{ t: 'Date & time', f: r => `<span class="code">${fdt(r.at)}</span>` }, { t: 'Project', f: r => r.pid ? e(pname(r.pid)) : '<span class="muted">—</span>' }, { t: 'Type', f: r => pill(r.type, r.type.startsWith('WBS') ? 'info' : r.type === 'Task' ? '' : r.type === 'Approval' ? 'good' : '') }, { t: 'Activity', f: r => `<span class="sm">${e(r.what)}</span>` }, { t: 'By', f: r => `<span class="sm">${e(r.by || '—')}</span>` }, { t: '', f: r => r.flag ? pill(r.flag, 'warn') : '' }], rows.slice(0, 150)), '', true);
};

const ACT3 = {
  wbsTab: d => { S.wbsTab = d.v; rerender(); }, revHist: d => revHist(d.pid, d.c), resched: d => reschedForm(d.pid, d.c), addLater: d => addLaterForm(d.pid),
  newTask: d => taskForm(d.pid), viewTask: d => taskDrawer(d.id), taskView: d => { S.taskView = d.v; rerender(); }, taskMine: () => { S.taskMine = !S.taskMine; rerender(); },
  taskStatus: d => { const t = S.tasks.find(x => x.id === d.id); const at = TODAY + ' ' + nowHM(); t.log.push({ at, who: PEOPLE[S.role], what: 'Status ' + t.status + ' → ' + d.v }); t.status = d.v; t.done = d.v === 'Done' ? at : null; log(`${t.id} → ${d.v}`, t.pid, 'Task'); save(); taskDrawer(t.id); render.keep = true; render(); },
  taskNote: d => { const v = (document.getElementById('tnote') || {}).value; if (!v) return; const t = S.tasks.find(x => x.id === d.id); t.log.push({ at: TODAY + ' ' + nowHM(), who: PEOPLE[S.role], what: 'Note: ' + v }); save(); taskDrawer(t.id); },
  actF: d => { S.actF = d.v; rerender(); },
  viewImg: d => { const x = S.dprs.find(y => y.id === d.id); const im = x.imgs[+d.i]; drawer(e(im.cap), `<img src="${imgSrc(x, im)}" alt="${e(im.cap)}" style="width:100%;border-radius:6px"><dl class="kv"><dt>Project</dt><dd>${e(pname(x.pid))}</dd><dt>DPR date</dt><dd>${fd(x.date)}</dd><dt>Taken / uploaded</dt><dd>${fdt(im.at)}${im.src ? ' · uploaded from site' : ''}</dd></dl>`); },
};

/* ---------- DPR photo upload ---------- */
let DPR_IMGS = [];
function shrinkImg(file) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onerror = rej; fr.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => { const k = Math.min(1, 1024 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.72)); }; im.src = fr.result; }; fr.readAsDataURL(file); }); }
function dprPrev() { const el = document.getElementById('pprev'); if (el) el.innerHTML = DPR_IMGS.map((im, i) => `<figure><img src="${im.src}" alt="${e(im.cap)}"><input type="text" value="${e(im.cap)}" data-pc="${i}" aria-label="Caption for photo ${i + 1}"><button type="button" class="btn sm bad" data-act="rmPhoto" data-i="${i}">Remove</button></figure>`).join(''); }
function dprPhotoInit() {
  const fi = document.getElementById('f-photos'); if (!fi) return;
  fi.addEventListener('change', async () => { for (const file of [...fi.files]) { try { DPR_IMGS.push({ src: await shrinkImg(file), cap: file.name.replace(/\.[^.]+$/, ''), at: TODAY + ' ' + nowHM() }); } catch (x) { toast('Could not read ' + file.name + ' — use JPEG or PNG'); } } fi.value = ''; dprPrev(); });
  document.getElementById('pprev').addEventListener('input', ev => { const i = ev.target.dataset.pc; if (i != null) DPR_IMGS[+i].cap = ev.target.value; });
}
ACT3.rmPhoto = d => { DPR_IMGS.splice(+d.i, 1); dprPrev(); };
