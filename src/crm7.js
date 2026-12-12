/* ================= Vardan Sales & CRM — Projects section (owner, 12 Dec 2026) =================
   Sales & CRM → Projects: every Vardan project as a card in the same layout as Planning → Projects (code, status, name,
   client · location, stage bar, value, progress, handover) plus its sales progress (units sold and remaining).
   Clicking a card opens the project inside Sales & CRM (screen-only S.spjOpen) with horizontal tabs (screen-only S.spjTab):
   · Sales progress — units sold / remaining by status and by unit type, sales booked, unsold stock, the unit inventory
   · Cost sheets — prepare (new, copy, edit) the project's cost sheets (csTplTab, crm6.js)
   · Assign to units — which cost sheet each unit uses, "Assign cost sheets", the price list (unitListCard, crm6.js)
   · Payment manner — the project's payment manner, and the standard payment manners of the library with
     "Copy & edit" (a new plan filled from that one, used for this project once saved) and "Use as is".
   Nothing here goes on the Planning → Projects page (owner, 12 Dec 2026). */

SALES_SECS.splice(1, 0, ['prj', 'Projects', ['prj'], 'Every project for sale: its stage and sales progress. Open a project to prepare its cost sheets, assign them to units and set its payment manner.']);
SALES_TABN.prj = 'Projects';

const SPJ_TABS = [['sum', 'Sales progress'], ['cs', 'Cost sheets'], ['as', 'Assign to units'], ['pm', 'Payment manner']];
/* units by sales status: sold = booked up to possession */
function spjFig(pid) { const U = (S.units && S.units[pid]) || [];
  const n = U.length, sold = U.filter(uSold).length, hold = U.filter(u => u.status === 'Hold').length, av = U.filter(u => u.status === 'Available').length, nr = U.filter(u => u.status === 'Not released').length, nfs = U.filter(u => u.status === 'Not for Sale').length;
  return { U, n, sold, hold, av, nr, nfs, rem: n - sold }; }
function spjBar(F, h) { if (!F.n) return ''; const w = x => (x / F.n * 100).toFixed(2) + '%';
  return `<div style="display:flex;height:${h || 8}px;border-radius:999px;overflow:hidden;background:var(--line2)" role="img" aria-label="${F.sold} of ${F.n} units sold, ${F.hold} on hold">${F.sold ? `<i style="width:${w(F.sold)};background:var(--good)"></i>` : ''}${F.hold ? `<i style="width:${w(F.hold)};background:var(--warn)"></i>` : ''}</div>`; }
const spjSt = p => { const r = rag(p); return pill(p.stage === 9 ? 'DLP' : ragTxt[r], p.stage === 9 ? 'info' : ragTone[r]); };
const spjLife = p => `<div class="minilife">${STAGES.map((s, i) => `<i class="${i < p.stage ? 'd' : i === p.stage ? 'c' : ''}"></i>`).join('')}</div><div class="sm"><b>${e(STAGES[p.stage].inh)}</b> · stage ${p.stage + 1} of 10</div>`;
const spjNums = p => `<div class="spread sm" style="flex-wrap:wrap;gap:4px 12px"><span>Value <b>${inr(p.value + (p.vars || 0))}</b></span><span>Progress <b>${p.act}%</b> / ${p.plan}%</span><span>Handover <b>${fds(p.fend)}</b></span></div>`;
function spjCard(p) { const F = spjFig(p.id);
  const sales = F.n ? `<div style="border-top:1px solid var(--line);padding-top:10px" class="stack"><div class="spread sm"><span><b>Sales</b> · ${F.sold} of ${F.n} units sold</span><b>${Math.round(F.sold / F.n * 100)}%</b></div>${spjBar(F)}<div class="sm muted">${F.rem} remaining — ${F.av} available${F.hold ? ' · ' + F.hold + ' on hold' : ''}${F.nr ? ' · ' + F.nr + ' not released' : ''}${F.nfs ? ' · ' + F.nfs + ' not for sale' : ''}</div></div>`
    : `<div style="border-top:1px solid var(--line);padding-top:10px" class="sm muted"><b>No units for sale yet.</b>${prjCan() ? ' Open the project to set up its units.' : ''}</div>`;
  return `<div class="card spjc" role="button" tabindex="0" data-act="spjOpen" data-pid="${p.id}" aria-label="Open ${e(p.name)}" style="cursor:pointer"><div class="bd stack"><div class="spread"><span class="code">${e(p.code)} · Vardan In-house</span>${spjSt(p)}</div><div><div style="font:700 17px var(--f-display)">${e(p.name)}</div><div class="sm muted">${e(p.client || '')}${p.loc ? ' · ' + e(p.loc) : ''}</div></div>${spjLife(p)}${spjNums(p)}${sales}</div></div>`; }

function spjList() { const ps = vbProjs();
  const T = ps.reduce((a, p) => { const F = spjFig(p.id); a.n += F.n; a.sold += F.sold; a.hold += F.hold; a.av += F.av; return a; }, { n: 0, sold: 0, hold: 0, av: 0 });
  const B = S.bookings.filter(b => !b.cancel && ps.some(p => p.id === b.pid));
  const k = `<div class="kpis">${kpi('Projects', ps.length, ps.filter(p => spjFig(p.id).n).length + ' with units for sale')}${kpi('Sold — all projects', T.sold + ' / ' + T.n, T.n ? Math.round(T.sold / T.n * 100) + '% of all units' : 'no units yet', T.sold ? 'good' : '')}${kpi('Remaining — all projects', T.n - T.sold, T.av + ' available · ' + T.hold + ' on hold')}${kpi('Booked value — all projects', inr(B.reduce((s, b) => s + b.value, 0)), B.length + ' booking' + (B.length === 1 ? '' : 's'))}</div>`;
  return k + (ps.length ? `<div class="grid g3">${ps.map(spjCard).join('')}</div>` : `<div class="empty">No Vardan project yet.${prjCan() ? ' Create one with “+ New project”.' : ''}</div>`); }

/* ---------- one project ---------- */
function spjSum(pid) { const p = P(pid), F = spjFig(pid);
  if (!F.n) return card('Sales progress', `<div class="empty">${e(p.short)} has no units for sale yet.${prjCan() ? `<div style="margin-top:10px"><button type="button" class="btn pri" data-act="spjSetup" data-pid="${pid}">Set up units</button></div>` : ' The MD or the Sales Manager sets up its units.'}</div>`);
  const B = S.bookings.filter(b => b.pid === pid && !b.cancel); let dem = 0, rec = 0; B.forEach(b => { const x = bkFig(b); dem += x.dem; rec += x.rec; });
  const stock = F.U.filter(u => u.status === 'Available' || u.status === 'Hold' || u.status === 'Not released').reduce((s, u) => s + unitVal(u), 0);
  const k = `<div class="kpis">${kpi('Total units', F.n, [...new Set(F.U.map(u => u.type))].length + ' unit types')}${kpi('Units sold', F.sold + ' / ' + F.n, Math.round(F.sold / F.n * 100) + '% sold · booked to possession', F.sold ? 'good' : '')}${kpi('Units remaining', F.rem, F.av + ' available · ' + F.hold + ' on hold' + (F.nr ? ' · ' + F.nr + ' not released' : '') + (F.nfs ? ' · ' + F.nfs + ' not for sale' : ''))}${kpi('Sales booked', inr(B.reduce((s, b) => s + b.value, 0)), B.length + ' booking' + (B.length === 1 ? '' : 's'))}${kpi('Unsold stock', inr(stock), 'at today\'s list prices')}${kpi('Collected', inr(rec), dem ? Math.round(rec / dem * 100) + '% of demanded' : 'nothing demanded yet')}</div>`;
  const leg = [['Sold', F.sold, 'var(--good)'], ['On hold', F.hold, 'var(--warn)'], ['Available', F.av, 'var(--line2)']].concat(F.nr ? [['Not released', F.nr, 'var(--line2)']] : []).concat(F.nfs ? [['Not for sale', F.nfs, 'var(--line2)']] : []);
  const prog = card(`Sales progress — ${F.sold} of ${F.n} units sold`, `<div class="spread sm" style="margin:0 0 6px"><b>${Math.round(F.sold / F.n * 100)}% sold</b><span>${F.rem} remaining</span></div>${spjBar(F, 12)}<div class="row sm" style="gap:6px 16px;flex-wrap:wrap;margin-top:8px">${leg.map(([l, n, c]) => `<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${c};vertical-align:-1px;margin-right:5px"></i>${l} <b>${n}</b></span>`).join('')}</div>`);
  const types = [...new Set(F.U.map(u => u.type))].map(t => { const U = F.U.filter(u => u.type === t); const s = U.filter(uSold); return { t, n: U.length, sold: s.length, hold: U.filter(u => u.status === 'Hold').length, av: U.filter(u => u.status === 'Available').length, oth: U.filter(u => u.status === 'Not released' || u.status === 'Not for Sale').length, val: B.filter(b => U.some(u => u.bid === b.id || u.no === b.unit)).reduce((x, b) => x + b.value, 0) }; });
  const tb = table([{ t: 'Unit type', f: r => `<b>${e(r.t)}</b>` }, { t: 'Units', num: 1, f: r => r.n }, { t: 'Sold', num: 1, f: r => r.sold }, { t: 'On hold', num: 1, f: r => r.hold }, { t: 'Available', num: 1, f: r => r.av }, { t: 'Not released / not for sale', ml: 'Not released', num: 1, f: r => r.oth || '—' },
    { t: '% sold', f: r => `<div class="row" style="gap:8px;align-items:center;flex-wrap:nowrap"><div style="flex:1;min-width:60px">${spjBar({ n: r.n, sold: r.sold, hold: r.hold }, 6)}</div><span class="sm num">${Math.round(r.sold / r.n * 100)}%</span></div>` }, { t: 'Sales booked', num: 1, f: r => r.val ? inr(r.val) : '—' }], types);
  const last = B.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 5);
  const lb = last.length ? card('Latest bookings', table([{ t: 'Unit', f: b => `<b>${e(b.unit)}</b>` }, { t: 'Customer', f: b => e(b.cust) }, { t: 'Booked', f: b => fds(b.date) }, { t: 'Value', num: 1, f: b => inr(b.value) }], last, { click: b => `data-act="bkView" data-id="${b.id}"` })) : '';
  return k + prog + card('Units by type', tb) + lb + card(`Unit inventory · ${e(p.short)}`, crmInv(pid) + (p.stage < 6 ? rule('<b>Not released.</b> Units can be booked only after RERA registration and launch.') : ''), `<span class="sm muted">click a unit</span>`);
}
function spjPm(pid) { const pl = crmPlans(), cur = planIdFor(pid);
  const lib = Object.entries(pl).filter(([k]) => k !== cur);
  const tb = table([{ t: 'Payment manner', f: x => `<b>${e(x[1].n)}</b><div class="sm muted">${code(x[0])}${PLAN_DEF[x[0]] ? ' · standard (built in)' : ''}${x[1].pid && P(x[1].pid) ? ' · made for ' + e(P(x[1].pid).short) : ''}</div>` }, { t: 'Stages', f: x => `<span class="sm">${x[1].st.map(s => e(s.n.replace(/^On \/ before /, '')) + ' ' + (s.fixed ? inr(s.fixed) : s.pct + '%')).join(' · ')}</span>` },
    { t: '', f: x => isAdm() ? `<span class="row" style="gap:4px;flex-wrap:nowrap"><button type="button" class="btn sm pri" data-act="spjPmCopy" data-pid="${pid}" data-id="${e(x[0])}" title="New payment manner filled from this one, for ${e(P(pid).short)}">Copy &amp; edit</button><button type="button" class="btn sm" data-act="spjPmUse" data-pid="${pid}" data-id="${e(x[0])}">Use as is</button></span>` : '' }], lib, { empty: 'No other payment manner in the library.' });
  return pmCard(pid) + card('Standard payment manners — copy one and edit it for this project', (isAdm() ? rule(`<b>Copy &amp; edit</b> opens a new payment manner filled from that one: change the stages, percentages or GST timing and save — it is used for ${e(P(pid).short)} at once and added to the library. The standard one stays as it is. Bookings already made keep theirs.`) : rule('Only the Director chooses or changes the payment manner.')) + tb);
}
function spjPage(pid) { const p = P(pid); let t = S.spjTab; if (!SPJ_TABS.some(x => x[0] === t)) t = 'sum'; const F = spjFig(pid);
  const top = `<div class="card"><div class="bd stack"><div class="spread" style="flex-wrap:wrap;gap:6px"><span class="code">${e(p.code)} · Vardan In-house</span>${spjSt(p)}</div><div class="sm muted">${e(p.client || '')}${p.loc ? ' · ' + e(p.loc) : ''}${p.rera ? ' · RERA ' + e(p.rera) : ''}</div>${spjLife(p)}${spjNums(p)}${F.n ? `<div class="stack" style="gap:6px"><div class="spread sm"><span><b>Sales</b> · ${F.sold} of ${F.n} units sold · ${F.rem} remaining</span><b>${Math.round(F.sold / F.n * 100)}%</b></div>${spjBar(F)}</div>` : ''}</div></div>`;
  const bar = `<div class="tabs" role="tablist" aria-label="${e(p.short)}" style="margin:14px 0">${SPJ_TABS.map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === t}" class="${k === t ? 'on' : ''}" data-act="spjSub" data-v="${k}">${e(n)}</button>`).join('')}</div>`;
  const body = t === 'cs' ? csTplTab(pid, { noSel: 1 }) : t === 'as' ? (F.n ? unitListCard(pid).replace(`data-act="salesGo" data-pid="${pid}" data-v="mst"`, 'data-act="spjSub" data-v="cs"') : card('Assign to units', `<div class="empty">No units yet.${prjCan() ? `<div style="margin-top:10px"><button type="button" class="btn pri" data-act="spjSetup" data-pid="${pid}">Set up units</button></div>` : ''}</div>`)) : t === 'pm' ? spjPm(pid) : spjSum(pid);
  return top + bar + body; }

V.sales = (orig => () => {
  if (S.salesTab !== 'prj') return orig(); crmInit(); if (typeof holdTick === 'function') holdTick();
  const pid = S.spjOpen && P(S.spjOpen) && vbProjs().some(p => p.id === S.spjOpen) ? S.spjOpen : null; const p = pid && P(pid);
  const sn0 = window.SECNAME; window.SECNAME = 'Sales & CRM';
  const h = pid ? head(e(p.name), 'Sales progress, cost sheets for its units and its payment manner.', `<button type="button" class="btn" data-act="spjBack">← All projects</button>` + (prjCan() && spjFig(pid).n ? `<button type="button" class="btn" data-act="unitMore" data-pid="${pid}">+ Add units</button>` : '') + (p.stage >= 6 && spjFig(pid).n ? `<button type="button" class="btn pri" data-act="bkNew" data-pid="${pid}">+ Booking</button>` : ''))
    : head('Projects', 'Every project for sale with its stage and sales progress. Click a project to prepare its cost sheets, assign them to units and set its payment manner.', prjCan() ? `<button type="button" class="btn pri" data-act="prjNew">+ New project</button>` : '');
  window.SECNAME = sn0;
  return h + (pid ? spjPage(pid) : spjList());
})(V.sales);

/* the cost sheets list inside a project page has no project drop-down */
csTplTab = (orig => (pid, o) => { const h = orig(pid); if (!o || !o.noSel) return h; return h.replace(/<label for="cs-prj"[^>]*>Project<\/label><select id="cs-prj"[\s\S]*?<\/select>/, ''); })(csTplTab);

Object.assign(ACT15, {
  spjOpen: d => { if (!P(d.pid)) return; S.spjOpen = d.pid; S.spjTab = 'sum'; if (S.units && S.units[d.pid] && S.units[d.pid].length) S.pf = d.pid; S.salesTab = 'prj'; if (location.hash !== '#sales') location.hash = '#sales'; else rerender(); window.scrollTo && window.scrollTo(0, 0); },
  spjBack: () => { S.spjOpen = ''; rerender(); },
  spjSub: d => { S.spjTab = d.v; rerender(); },
  spjSetup: d => prjNew({ pid: d.pid }),
  spjPmCopy: d => { if (!isAdm()) { toast('Only the Director changes the payment manner'); return; } const pl = crmPlans()[d.id]; if (!pl) return; const used = new Set(Object.values(crmPlans()).map(x => x.n.toLowerCase()));
    const base = P(d.pid).short + ' — ' + pl.n.replace(/\s*\(.*\)\s*$/, ''); let n = base, k = 2; while (used.has(n.toLowerCase())) n = `${base} (${k++})`; pmEditor(d.id, null, { isNew: 1, n, usefor: d.pid }); },
  spjPmUse: d => { if (!isAdm()) return; const pl = crmPlans()[d.id]; if (!pl) return; modal(`Use "${e(pl.n)}" for ${e(P(d.pid).short)}?`, rule(`New bookings of ${e(P(d.pid).short)} take <b>${e(pl.n)}</b> ${code(d.id)} as it is. Bookings already made keep the payment manner they were made on.`), () => { S.crmCfg = S.crmCfg || {}; S.crmCfg.planFor = Object.assign({}, CM('planFor') || {}, { [d.pid]: d.id }); log(`Payment manner of ${P(d.pid).short} set to ${d.id} "${pl.n}"`, d.pid, 'Sales'); toast('Payment manner set'); }, 'Use it'); },
});
/* "Projects" in the section bar always opens the list of projects */
(() => { const ss = ACT15.salesSec; ACT15.salesSec = d => { if (d.v === 'prj') S.spjOpen = ''; return ss(d); }; })();
/* a project card opens with Enter or Space too */
document.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.matches && ev.target.matches('.spjc')) { ev.preventDefault(); ev.target.click(); } });
