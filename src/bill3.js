/* ================= SOP-BIL-001 phase 3: billing reports & subcontractor bills from the Measurement Book ================= */
function b3Init() {
  b2Init(); if (S.b3V === 1) return; S.b3V = 1;
  /* demo data: supply-and-install rates for two items (only where no bill has been raised in the app) */
  [['P4', '5.1', 4.5], ['P3', '4.1', 1.4]].forEach(([pid, w, f]) => { const c = S.contracts[pid]; if (!c || S.raBills.some(b => b.pid === pid && b.status !== 'Draft')) return; const it = c.items.find(i => i.wbs === w); if (it) { it.rate = Math.round(it.rate * f); if (/installation/.test(it.desc) && !/supply/i.test(it.desc)) it.desc = it.desc.replace('Workstations & furniture installation', 'Workstations & furniture – supply & installation'); c.value = Math.round(c.items.reduce((s, i) => s + i.qty * i.rate, 0)); } });
  const W = (id, pid, con, tds, ret, lines, opening) => ({ id, pid, con, tds, ret, cess: 1, opening: opening || '2026-10-31', lines: lines.map(([c, r]) => ({ c, rate: r })) });
  S.subWO = [
    W('WO/MG2601/03', 'P1', 'Shree Ganesh Constructions', 2, 5, [['3.1', 1850], ['3.2', 2100], ['4.1', 950], ['4.2', 95], ['4.3', 120]]),
    W('WO/MG2601/08', 'P1', 'Om Sai Electricals', 1, 5, [['5.1', 85]]),
    W('WO/MG2601/06', 'P1', 'Aqua Plumbing Works', 1, 5, [['5.2', 140]]),
    W('WO/MG2604/01', 'P3', 'Siddhi Infra', 2, 5, [['2.2', 9500], ['4.1', 2400]]),
    W('WO/MG2602/04', 'P4', 'Modern Interiors', 2, 5, [['5.1', 6500], ['6.1', 1200]]),
  ].filter(w => S.wbs[w.pid]);
}
const elByC = (pid, c) => S.wbs[pid] && S.wbs[pid].els.find(e => e.lvl === 2 && e.c === c);
const grpOf = c => String(c).split('.')[0];
const grpName = (pid, g) => { const x = S.wbs[pid] && S.wbs[pid].els.find(e => e.lvl === 1 && e.c === g); return x ? x.n : 'Group ' + g; };
const verEl = (pid, el, upto) => wbsBase(el) + wbsVActs(pid, el, upto);

/* ---------- subcontractor bills built from verified MB quantities ---------- */
const sbLive = b => b.mb && !/^Returned/.test(b.status);
function woBilled(w, c) { return S.contractorBills.filter(b => sbLive(b) && b.wo === w.id).reduce((s, b) => s + ((b.lines.find(l => l.c === c) || {}).qty || 0), 0); }
function woLines(w, to) {
  return w.lines.map(l => { const el = elByC(w.pid, l.c); if (!el || el.u === 'LS') return null; const ver = verEl(w.pid, el, to); const op = verEl(w.pid, el, w.opening); const prev = op + woBilled(w, l.c); const q = +(ver - prev).toFixed(el.u === 'MT' ? 3 : 2);
    return { c: l.c, desc: el.n, u: el.u, rate: l.rate, ver, prev, qty: Math.max(0, q), ncr: openNcr(w.pid, l.c) }; }).filter(Boolean);
}
function cbCalc(b) {
  if (b.mb) { const g = b.lines.reduce((s, l) => s + l.qty * l.rate, 0); const d = b.ded || {}; const ret = g * (d.ret || 0) / 100, tds = g * (d.tds || 0) / 100, cess = g * (d.cess || 0) / 100, adv = +d.adv || 0, mat = +d.mat || 0; return { g, ret, adv, tds, cess, mat, net: g - ret - adv - tds - cess - mat, cut: 0 }; }
  const g = b.measured ?? b.billed; const ret = g * S.doa.retention / 100, adv = b.advRec ? g * S.doa.advRecovery / 100 : 0, tds = g * S.doa.tds / 100;
  return { g, ret, adv, tds, cess: 0, mat: 0, net: g - ret - adv - tds, cut: b.measured != null ? b.billed - b.measured : 0 };
}
function subTab() {
  b3Init(); const ps = projs().filter(p => S.wbs[p.id] && p.ent === 'EPC'); const pid = ps.some(p => p.id === S.billP) ? S.billP : (ps[0] || {}).id; if (!pid) return card('Subcontractor bills', '<div class="empty">No project.</div>'); S.billP = pid;
  const to = S.sbTo || TODAY; const wos = S.subWO.filter(w => w.pid === pid); const bills = S.contractorBills.filter(b => b.mb && b.pid === pid);
  return rule('<b>SOP-BIL-001 scope — incoming bills.</b> Subcontractor quantities come from the same PM-verified Measurement Book as the client bill, priced at the work-order rate. No separate measurement and no quantity above what PM – Civil has verified. Retention, TDS u/s 194C, labour cess, material and advance recoveries are deducted.') +
    `<div class="billbar"><div class="f"><label for="sbp">Project</label><select id="sbp" data-bb="pid">${ps.map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${e(x.code + ' · ' + x.short)}</option>`).join('')}</select></div><div class="f"><label for="sbto">Bill up to</label><input id="sbto" type="date" value="${to}" data-sb="to"></div><div class="f"><span class="code">WORK ORDERS</span><b>${wos.length}</b></div><div><button class="btn" data-act="woNew" data-pid="${pid}">+ Work order</button></div></div>` +
    (wos.map(w => { const L = woLines(w, to); const val = L.reduce((s, l) => s + (l.ncr ? 0 : l.qty * l.rate), 0);
      return card(`${e(w.id)} · ${e(w.con)} · TDS ${w.tds}% · retention ${w.ret}% · cess ${w.cess}%`, table([
        { t: 'WBS', f: l => code(l.c) }, { t: 'Element', f: l => `<span class="sm">${e(l.desc)}</span>` }, { t: 'WO rate', num: 1, f: l => inrFull(l.rate) + '/' + e(l.u) },
        { t: 'Verified to date', num: 1, f: l => fq(l.ver, l.u) }, { t: 'Paid to sub before', num: 1, f: l => fq(l.prev, l.u) }, { t: 'This bill qty', num: 1, f: l => `<b>${fq(l.qty, l.u)}</b>` },
        { t: 'Amount', num: 1, f: l => l.ncr ? `<span class="pill bad">held – ${e(l.ncr.id)}</span>` : `<b>${inr(l.qty * l.rate)}</b>` },
      ], L), `<span class="sm">Payable from MB up to ${fds(to)}: <b>${inr(val)}</b></span>${val > 0 ? `<button class="btn pri sm" data-act="sbMake" data-id="${w.id}">Prepare sub bill from MB →</button>` : ''}`, true); }).join('') || card('Work orders', '<div class="empty">No subcontractor work orders on this project — add one.</div>')) +
    card('Subcontractor bills from the MB', table([
      { t: 'Bill', f: b => `<b>${e(b.id)}</b><div class="sm muted">${e(b.con)} · ${e(b.wo)}</div>` }, { t: 'Up to', f: b => fds(b.upto) }, { t: 'Gross', num: 1, f: b => inr(cbCalc(b).g) }, { t: 'Deductions', num: 1, f: b => { const c = cbCalc(b); return inr(c.ret + c.tds + c.cess + c.adv + c.mat); } }, { t: 'Net payable', num: 1, f: b => `<b>${inr(cbCalc(b).net)}</b>` },
      { t: 'Status', f: b => pill(b.status, /Certified|Paid/.test(b.status) ? 'good' : /Returned/.test(b.status) ? 'bad' : 'warn') }, { t: '', f: b => `<button class="btn sm" data-act="sbView" data-id="${e(b.id)}">Open</button>` },
    ], bills.slice().reverse(), { empty: 'No MB-based subcontractor bills yet.' }), '<span class="sm muted">PM – Civil certifies each bill in the Approvals inbox; Accounts then pays.</span>', true);
}

/* ---------- billing reports (SOP §10) ---------- */
const REPS = [['wip', 'Work done vs billed', 'Weekly'], ['cert', 'Billed vs certified', 'Per bill'], ['cost', 'Billed vs cost', 'Monthly'], ['age', 'Verification ageing', 'Daily'], ['recv', 'Receivables & retention', 'Monthly'], ['pvf', 'Physical vs financial', 'Monthly']];
function repData(k, pid, from, to) {
  const c = S.contracts[pid]; const p = P(pid); const R = (h, rows, kpis, note) => ({ h, rows, kpis: kpis || [], note: note || '' });
  if (k === 'wip') {
    const held = billCalc(pid, to).held; const rows = c.items.map((it, i) => { const cum = Math.min(cumQ(pid, it, to), capQ(it)); const bil = billedQty(pid, i); const phy = cumQ(pid, it, to, true); const hv = held.filter(h => h.i === i).reduce((s, h) => s + h.qty, 0) * it.rate; return [it.no, it.wbs, it.desc, it.unit, cum * it.rate, bil * it.rate, Math.max(0, cum - bil) * it.rate, hv, Math.max(0, phy - cumQ(pid, it, to)) * it.rate]; }).filter(r => r[4] || r[5] || r[7] || r[8]);
    const T = j => rows.reduce((s, r) => s + r[j], 0);
    return R(['Item', 'WBS', 'Description', 'Unit', 'Verified value', 'Billed / certified', 'Verified, not billed (WIP)', 'Held (VO / NCR)', 'Done on site, not verified'], rows, [['Verified, not billed', T(6), 'bill it in the next RA', T(6) > 0 ? 'warn' : 'good'], ['Held from billing', T(7), 'awaiting VO / NCR closure', T(7) ? 'bad' : ''], ['Not yet verified', T(8), 'in the PM – Civil queue', T(8) ? 'warn' : '']], `Values at BOQ rates as of ${fd(to)}.`);
  }
  if (k === 'cert') {
    const rows = []; S.raBills.filter(b => b.pid === pid && b.certAt).forEach(b => b.lines.forEach(l => { const it = c.items[l.i]; const cq = l.cq != null ? l.cq : l.qty; rows.push([b.no, it.no, it.desc, it.unit, l.qty, cq, l.qty - cq, (l.qty - cq) * it.rate, l.cr || '']); }));
    const leg = S.clientBills.filter(b => b.pid === pid && b.certAmt != null).map(b => [b.id, '—', 'Bill before the app (no line detail)', '', b.amt, b.certAmt, b.amt - b.certAmt, b.amt - b.certAmt, '']);
    const all = rows.concat(leg); const cut = all.reduce((s, r) => s + r[7], 0), bil = S.raBills.filter(b => b.pid === pid && b.certAt).reduce((s, b) => s + billTotals(b).gross, 0) + leg.reduce((s, r) => s + r[4], 0);
    return R(['Bill', 'Item', 'Description', 'Unit', 'Billed', 'Certified', 'Cut', 'Cut value ₹', 'Reason'], all, [['Total cut', cut, pct(cut / (bil || 1) * 100, 1) + ' of billed', cut ? 'warn' : 'good'], ['Lines cut', rows.filter(r => r[6] > 1e-9).length, 'in bills raised in the app', '']], 'Earlier bills show amount only (qty columns are ₹ for those rows).');
  }
  if (k === 'cost') {
    b3Init(); const dF = addDays(from, -1); const G = {};
    const g = c2 => (G[c2] = G[c2] || { g: c2, val: 0, bil: 0, mat: 0, sub: 0 });
    c.items.forEach((it, i) => { const v = (cumQ(pid, it, to, true) - cumQ(pid, it, dF, true)) * it.rate; g(grpOf(it.wbs)).val += v; });
    S.raBills.filter(b => b.pid === pid && b.status !== 'Draft' && b.to >= from && b.to <= to).forEach(b => b.lines.forEach(l => { g(grpOf(c.items[l.i].wbs)).bil += lineQ(b, l) * c.items[l.i].rate; }));
    S.dprs.filter(d => d.pid === pid && d.date >= from && d.date <= to).forEach(d => (d.iss || []).forEach(x => { const el = x.wbs ? elByC(pid, x.wbs) : S.wbs[pid].els.find(e => e.lvl === 2 && e.dpr === x.a); if (!el) return; g(grpOf(el.c)).mat += (+x.qty || 0) * (+x.rate || (MATINFO[x.item] || [0])[0] || ((S.mm[pid] || []).find(m => m.item === x.item) || {}).rate || 0); g(grpOf(el.c)).hm = 1; }));
    S.subWO.filter(w => w.pid === pid).forEach(w => w.lines.forEach(l => { const el = elByC(pid, l.c); if (!el || el.u === 'LS') return; g(grpOf(l.c)).sub += (wbsDone(S, pid, el, to) - wbsDone(S, pid, el, dF)) * l.rate; g(grpOf(l.c)).hs = 1; }));
    const rows = Object.values(G).filter(x => x.val || x.bil || x.mat || x.sub).sort((a, b) => a.g.localeCompare(b.g, undefined, { numeric: true })).map(x => { const cost = x.mat + x.sub; return [x.g, grpName(pid, x.g), x.val, x.bil, x.mat, x.sub, cost, x.val ? (x.val - cost) / x.val * 100 : 0, x.hm && x.hs ? 'Material + subcontract' : x.hm ? 'Material only — subcontract WO missing' : x.hs ? 'Subcontract only — no issue slips' : 'No cost captured']; });
    const T = j => rows.reduce((s, r) => s + r[j], 0); const full = rows.filter(r => r[8] === 'Material + subcontract'); const FV = full.reduce((s, r) => s + r[2], 0), FC = full.reduce((s, r) => s + r[6], 0); const m = FV ? (FV - FC) / FV * 100 : 0;
    return R(['Pkg', 'WBS package', 'Value of work done (BOQ rates)', 'Billed in period', 'Material issued', 'Subcontract (WO rate)', 'Direct cost', 'Gross margin %', 'Cost captured'], rows, [['Value of work', T(2), fds(from) + ' – ' + fds(to), ''], ['Direct cost', T(6), 'material + subcontract', ''], ['Gross margin on captured cost', m, full.length + ' of ' + rows.length + ' packages · costing margin ' + (p.margin != null ? p.margin + '%' : '—') + ' (after overheads)', m < (p.margin || 0) ? 'bad' : 'good', 1]], 'Value of work = DPR quantities in the period at BOQ rates. Direct cost = material issued from the site store (D-23) at standard rates + subcontract accrued on the same quantities at work-order rates. Staff, plant and overheads are tracked in Cost control. A package far above the costing margin usually has materials not yet issued through the store (e.g. wiring, fixtures) — check before relying on it.');
  }
  if (k === 'age') {
    const L = pendLines(null).filter(x => entOk(P(x.d.pid))); const by = {}; L.forEach(x => { const o = by[x.d.pid] = by[x.d.pid] || [x.d.pid, 0, 0, 0, 0, 0, 0]; const h = x.age; o[h < 24 ? 1 : h <= 48 ? 2 : h <= 72 ? 3 : 4]++; o[5]++; o[6] = Math.max(o[6], h); });
    const ms = []; projs().forEach(pp => (S.contracts[pp.id] ? S.contracts[pp.id].items : []).forEach(it => (it.ms || []).filter(m => m.st === 'Submitted').forEach(() => ms.push(pp.id))));
    const rows = Object.values(by).map(o => [P(o[0]).short, P(o[0]).pm || PEOPLE['PM – Civil'], o[1], o[2], o[3], o[4], o[5], o[6], ms.filter(x => x === o[0]).length]);
    return R(['Project', 'PM – Civil', '< 24 h', '24–48 h', '48–72 h', '> 72 h', 'Total lines', 'Oldest (h)', 'Milestones waiting'], rows, [['Lines waiting', L.length, 'all projects', L.length ? 'warn' : 'good'], ['Over 48 h', L.filter(x => x.age > 48).length, 'SOP: verify within 48 h', L.filter(x => x.age > 48).length ? 'bad' : 'good']], 'Escalate lines older than 48 hours to the Project Planning Head.');
  }
  if (k === 'recv') {
    const rows = projs().filter(pp => S.contracts[pp.id]).map(pp => { const C = S.contracts[pp.id]; const leg = S.clientBills.filter(b => b.pid === pp.id); const ab = S.raBills.filter(b => b.pid === pp.id && b.certAt);
      const cert = leg.reduce((s, b) => s + (b.certAmt || 0), 0) + ab.reduce((s, b) => s + certTotals(b).net, 0); const rec = leg.reduce((s, b) => s + (b.recAmt || 0), 0) + ab.reduce((s, b) => s + (+b.paidAmt || 0), 0);
      const od = leg.reduce((s, b) => { const a = ageBand(b); return s + (a && a.d > 0 ? a.bal : 0); }, 0) + ab.filter(b => !b.paidAt && diff(addDays(b.certAt.slice(0, 10), 15), TODAY) > 0).reduce((s, b) => s + certTotals(b).net, 0);
      const ret = ab.reduce((s, b) => s + certTotals(b).ret, 0); const adv = ab.reduce((s, b) => s + (b.adv || 0), 0);
      return [pp.short, cert, rec, cert - rec, od, ret, C.mobAdv, C.advRecovered + adv, Math.max(0, C.mobAdv - C.advRecovered - adv)]; });
    const T = j => rows.reduce((s, r) => s + r[j], 0);
    return R(['Project', 'Certified (net receivable)', 'Received', 'Outstanding', 'Overdue', 'Retention held (app bills)', 'Mobilisation advance', 'Advance recovered', 'Advance balance'], rows, [['Outstanding', T(3), 'all EPC projects', ''], ['Overdue', T(4), 'past due date', T(4) ? 'bad' : 'good'], ['Advance to recover', T(8), 'from future bills', '']], 'Bills before the app carry certified and received amounts only; their retention is inside the certified figure.');
  }
  if (k === 'pvf') {
    const w = S.wbs[pid]; const tot = c.items.reduce((s, it) => s + it.qty * it.rate, 0); const G = {};
    c.items.forEach((it, i) => { const o = G[grpOf(it.wbs)] = G[grpOf(it.wbs)] || { val: 0, phy: 0, ver: 0, bil: 0, cer: 0 }; const v = it.qty * it.rate; o.val += v; o.phy += Math.min(1, cumQ(pid, it, to, true) / it.qty) * v; o.ver += Math.min(1, cumQ(pid, it, to) / it.qty) * v; o.bil += billedQty(pid, i) * it.rate; o.cer += S.raBills.filter(b => b.pid === pid && b.certAt).reduce((s, b) => { const l = b.lines.find(x => x.i === i); return s + (l ? (l.cq != null ? l.cq : l.qty) : 0); }, 0) * it.rate; });
    const rows = Object.entries(G).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([g2, o]) => [g2, grpName(pid, g2), o.val, o.phy / o.val * 100, o.ver / o.val * 100, o.bil / o.val * 100, (o.phy - o.bil) / o.val * 100]);
    const S2 = j => Object.values(G).reduce((s, o) => s + o[j], 0);
    return R(['Pkg', 'WBS package', 'Contract value', 'Physical % (DPR)', 'Verified %', 'Billed %', 'Gap physical − billed'], rows, [['Physical progress', S2('phy') / tot * 100, 'by value', '', 1], ['Billed', S2('bil') / tot * 100, 'by value', '', 1], ['Under-billing', Math.max(0, S2('phy') - S2('bil')), 'done but not billed', S2('phy') - S2('bil') > tot * 0.03 ? 'warn' : 'good']], 'A gap above 10 points means work done is not reaching bills (verification or billing delay); billed above physical is an over-billing risk.');
  }
}
const RFMT = (k, j, v) => { if (typeof v !== 'number') return e(v); const money = { wip: [4, 5, 6, 7, 8], cert: [7], cost: [2, 3, 4, 5, 6], recv: [1, 2, 3, 4, 5, 6, 7, 8], pvf: [2] }[k] || []; const pc = { cost: [7], pvf: [3, 4, 5, 6] }[k] || []; if (money.includes(j)) return inr(v); if (pc.includes(j)) return `<span style="${k === 'pvf' && j === 6 && Math.abs(v) > 10 ? 'color:var(--bad);font-weight:600' : k === 'cost' && v < 0 ? 'color:var(--bad);font-weight:600' : ''}">${v.toFixed(1)}%</span>`; return (Math.round(v * 100) / 100).toLocaleString('en-IN'); };
function reportsTab() {
  b3Init(); const ps = projs().filter(p => S.contracts[p.id]); const pid = ps.some(p => p.id === S.billP) ? S.billP : (ps[0] || {}).id; if (!pid) return card('Reports', '<div class="empty">No contract.</div>'); S.billP = pid;
  const k = S.repK || 'wip'; const from = S.repFrom || '2026-11-01', to = S.repTo || TODAY; const D = repData(k, pid, from, to); const allP = k === 'age' || k === 'recv';
  return `<div class="secnav" style="grid-template-columns:repeat(6,1fr)">${REPS.map(([x, t, f], i) => `<button class="${k === x ? 'on' : ''}" data-act="repK" data-v="${x}"><span class="sn">${i + 1}</span><span class="st"><b>${t}</b><small>${f}</small></span></button>`).join('')}</div>` +
    `<div class="billbar">${allP ? '<div class="f"><span class="code">SCOPE</span><b>All EPC projects</b></div>' : `<div class="f"><label for="rp">Project</label><select id="rp" data-bb="pid">${ps.map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${e(x.code + ' · ' + x.short)}</option>`).join('')}</select></div>`}${k === 'cost' ? `<div class="f"><label for="rf">From</label><input id="rf" type="date" value="${from}" data-rp="from"></div>` : ''}<div class="f"><label for="rt">${k === 'cost' ? 'To' : 'As of'}</label><input id="rt" type="date" value="${to}" data-rp="to"></div><div><button class="btn" data-act="repXls">⬇ Download Excel</button></div></div>` +
    (D.kpis.length ? `<div class="kpis">${D.kpis.map(([l, v, s, t, isPct]) => kpi(l, isPct ? v.toFixed(1) + '%' : typeof v === 'number' && !Number.isInteger(v) || v > 999 ? inr(v) : v, s, t)).join('')}</div>` : '') +
    card(REPS.find(r => r[0] === k)[1] + (allP ? '' : ' · ' + e(P(pid).short)), D.rows.length ? `<div class="tbl"><table><thead><tr>${D.h.map((h, j) => `<th class="${j > 3 || (k === 'cost' && j > 1) || (k === 'recv' && j > 0) || (k === 'age' && j > 1) || (k === 'pvf' && j > 1) ? 'num' : ''}">${e(h)}</th>`).join('')}</tr></thead><tbody>${D.rows.map(r => `<tr>${r.map((v, j) => `<td class="${typeof v === 'number' ? 'num' : ''}">${j === 2 && k !== 'age' && k !== 'recv' && typeof v === 'string' ? `<span class="sm">${e(v)}</span>` : RFMT(k, j, v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nothing to report for this selection.</div>', `<span class="sm muted">${e(D.note)}</span>`, true);
}
async function repXls() {
  let X; try { X = await loadXLSX(); } catch (x) { toast('Could not load the Excel library — check the connection.'); return; }
  const k = S.repK || 'wip'; const pid = S.billP; const from = S.repFrom || '2026-11-01', to = S.repTo || TODAY; const D = repData(k, pid, from, to); const t = REPS.find(r => r[0] === k)[1];
  const aoa = [[ACCT[S.ent].n], [t + (k === 'age' || k === 'recv' ? ' · all EPC projects' : ' · ' + P(pid).name)], [k === 'cost' ? `Period ${fd(from)} – ${fd(to)}` : `As of ${fd(to)}`], [], D.h].concat(D.rows.map(r => r.map(v => typeof v === 'number' ? Math.round(v * 100) / 100 : v)), [[], [D.note]]);
  const ws = X.utils.aoa_to_sheet(aoa); ws['!cols'] = D.h.map((h, j) => ({ wch: j === 2 || j === 1 ? 34 : 16 })); const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, t.slice(0, 30));
  await saveFile(`${t.replace(/[^A-Za-z0-9]+/g, '_')}_${to}.xlsx`, new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })]));
}
document.addEventListener('change', ev => { const t = ev.target; if (!t.dataset) return; if (t.dataset.rp) { if (t.dataset.rp === 'from') S.repFrom = t.value; else S.repTo = t.value; later(); } else if (t.dataset.sb) { S.sbTo = t.value; later(); } });

/* ---------- billing page: add the two tabs ---------- */
const _vBillingB3 = V.billing;
V.billing = () => { b3Init(); let s = _vBillingB3(); if (S.ent !== 'EPC') return s; const tab = S.billTab || 'ra';
  const extra = [['subs', 'Subcontractor bills (MB)'], ['reports', 'Billing reports']].map(([k2, l]) => `<button class="${tab === k2 ? 'on' : ''}" data-act="billTab" data-v="${k2}">${l}</button>`).join('');
  const i = s.indexOf('<div class="tabs">'); const j = s.indexOf('</div>', i);
  s = s.slice(0, j) + extra + s.slice(j);
  if (tab === 'subs' || tab === 'reports') { const j2 = s.indexOf('</div>', i) + 6; s = s.slice(0, j2) + (tab === 'subs' ? subTab() : reportsTab()); }
  return s; };

Object.assign(ACT15, {
  repK: d => { S.repK = d.v; rerender(); },
  repXls: () => repXls(),
  sbMake: d => { b3Init(); const w = S.subWO.find(x => x.id === d.id); const to = S.sbTo || TODAY; const L = woLines(w, to).filter(l => l.qty > 0 && !l.ncr); if (!L.length) { toast('Nothing verified and unpaid'); return; }
    const g = L.reduce((s, l) => s + l.qty * l.rate, 0);
    modal(`Subcontractor bill from MB · ${e(w.con)}`, rule(`${L.length} WBS line(s) verified by PM – Civil up to ${fd(to)} · gross <b>${inr(g)}</b>. Quantities cannot be edited.`) + fields([{ k: 'mat', l: 'Material recovery ₹ (material issued free and to be recovered)', type: 'number', v: 0 }, { k: 'adv', l: 'Advance recovery ₹', type: 'number', v: 0 }, { k: 'ret', l: 'Retention %', type: 'number', v: w.ret }, { k: 'tds', l: 'TDS u/s 194C % (1% individual / HUF, 2% others)', type: 'select', o: [['1', '1%'], ['2', '2%']], v: String(w.tds) }, { k: 'cess', l: 'Labour welfare cess %', type: 'number', v: w.cess }]),
      f => { if (!['Billing Engineer', 'MD'].includes(S.role)) S.role = 'Billing Engineer'; const n = S.contractorBills.filter(b => b.wo === w.id).length + 1; const code2 = w.con.split(/\s+/).map(x => x[0]).join('').toUpperCase().slice(0, 3);
        const b = { id: `CB/${code2}/MB-${String(n).padStart(2, '0')}`, pid: w.pid, con: w.con, wo: w.id, period: 'up to ' + fds(to), upto: to, rec: TODAY, mb: true, lines: L.map(l => ({ c: l.c, desc: l.desc, u: l.u, qty: l.qty, rate: l.rate })), ded: { ret: +f.ret, tds: +f.tds, cess: +f.cess, mat: +f.mat || 0, adv: +f.adv || 0 }, advRec: (+f.adv || 0) > 0, status: 'With PM – Civil', stage: 3 };
        b.billed = b.measured = Math.round(cbCalc(b).g); S.contractorBills.unshift(b);
        const id = nextApId(); S.approvals.unshift({ id, kind: 'cbill', ref: b.id, pid: w.pid, t: `${b.id} · ${w.con} · MB up to ${fds(to)} · net ${inr(cbCalc(b).net)}`, amt: Math.round(cbCalc(b).net), gross: cbCalc(b).g, role: 'PM – Civil', rule: 'SOP-BIL-001: subcontractor bill from verified MB quantities at work-order rates; PM – Civil certifies', from: PEOPLE[S.role] + ' (' + S.role + ')', on: TODAY, at: TODAY + ' ' + nowHM(), due: addWorkDays(TODAY, 2), status: 'Pending' });
        log(`${b.id} prepared from MB for ${w.con}: ${inr(cbCalc(b).g)}`, w.pid, 'Billing'); toast(b.id + ' sent to PM – Civil (' + id + ')'); }, 'Prepare bill'); },
  sbView: d => { const b = S.contractorBills.find(x => x.id === d.id); const c = cbCalc(b); const ap = S.approvals.find(a => a.kind === 'cbill' && a.ref === b.id && a.status === 'Pending');
    const dd = b.ded || { ret: S.doa.retention, tds: S.doa.tds, cess: 0 };
    drawer(`Subcontractor bill · ${e(b.id)}`, `<div class="code">${e(b.con)} · ${e(b.wo)}${b.upto ? ` · MB up to ${fd(b.upto)}` : b.period ? ` · ${e(b.period)}` : ''}</div>${!b.lines ? `<dl class="kv" style="margin:10px 0"><dt>Billed by the subcontractor</dt><dd>${inrFull(b.billed)}</dd>${b.measured != null ? `<dt>Measured</dt><dd>${inrFull(b.measured)}</dd>` : ''}${b.hold ? `<dt>On hold because</dt><dd>${e(b.hold)}</dd>` : ''}</dl>` : `<div class="tbl" style="margin:10px 0"><table><thead><tr><th>WBS</th><th>Element</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody>${(b.lines || []).map(l => `<tr><td>${code(l.c)}</td><td class="sm">${e(l.desc)}</td><td class="num">${fq(l.qty, l.u)} ${e(l.u)}</td><td class="num">${inrFull(l.rate)}</td><td class="num">${inr(l.qty * l.rate)}</td></tr>`).join('')}</tbody></table></div>`}
      <dl class="kv"><dt>Gross</dt><dd>${inrFull(c.g)}</dd><dt>Retention ${dd.ret}%</dt><dd>− ${inrFull(c.ret)}</dd><dt>TDS u/s 194C ${dd.tds}%</dt><dd>− ${inrFull(c.tds)}</dd><dt>Labour cess ${dd.cess || 0}%</dt><dd>− ${inrFull(c.cess)}</dd><dt>Material recovery</dt><dd>− ${inrFull(c.mat)}</dd><dt>Advance recovery</dt><dd>− ${inrFull(c.adv)}</dd><dt><b>Net payable</b></dt><dd><b>${inrFull(c.net)}</b></dd><dt>Status</dt><dd>${e(b.status)}</dd></dl>${ap ? `<div class="row" style="margin-top:12px">${apButtons(ap)}</div>` : ''}`); },
  woNew: d => { const els = S.wbs[d.pid].els.filter(x => x.lvl === 2 && x.u !== 'LS');
    modal('New subcontractor work order', fields([{ k: 'con', l: 'Subcontractor', req: 1 }, { k: 'id', l: 'WO number', req: 1, v: 'WO/' + P(d.pid).code.replace('-', '') + '/' + String(10 + S.subWO.length).padStart(2, '0') }, { k: 'tds', l: 'TDS u/s 194C', type: 'select', o: [['2', '2% (company / firm)'], ['1', '1% (individual / HUF)']] }, { k: 'ret', l: 'Retention %', type: 'number', v: 5 },
      { k: 'c1', l: 'WBS element 1', type: 'select', o: els.map(x => [x.c, x.c + ' ' + x.n.slice(0, 40) + ' (' + x.u + ')']) }, { k: 'r1', l: 'Rate ₹ per unit (element 1)', type: 'number', req: 1 }, { k: 'c2', l: 'WBS element 2 (optional)', type: 'select', o: [['', '—']].concat(els.map(x => [x.c, x.c + ' ' + x.n.slice(0, 40)])) }, { k: 'r2', l: 'Rate ₹ (element 2)', type: 'number' }]),
      f => { b3Init(); const lines = [[f.c1, +f.r1]].concat(f.c2 && +f.r2 ? [[f.c2, +f.r2]] : []).map(([c, rate]) => ({ c, rate })); S.subWO.push({ id: f.id, pid: d.pid, con: f.con, tds: +f.tds, ret: +f.ret, cess: 1, opening: TODAY, lines }); log(`Work order ${f.id} issued to ${f.con}`, d.pid, 'Procurement'); toast('Work order added — bills will come from verified MB quantities after today'); }, 'Add work order'); },
});
