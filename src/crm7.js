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

const SPJ_TABS = [['sum', 'Sales progress'], ['ud', 'Unit details'], ['cs', 'Cost sheets'], ['as', 'Assign to units'], ['pm', 'Payment manner']];
/* units by sales status: sold = booked up to possession */
function spjFig(pid) { const U = (S.units && S.units[pid]) || [];
  const n = U.length, sold = U.filter(uSold).length, hold = U.filter(u => u.status === 'Hold').length, av = U.filter(u => u.status === 'Available').length, nr = U.filter(u => u.status === 'Not released').length, nfs = U.filter(u => u.status === 'Not for Sale').length;
  return { U, n, sold, hold, av, nr, nfs, rem: n - sold }; }
function spjBar(F, h) { if (!F.n) return ''; const w = x => (x / F.n * 100).toFixed(2) + '%';
  return `<div style="display:flex;height:${h || 8}px;border-radius:999px;overflow:hidden;background:var(--line2)" role="img" aria-label="${F.sold} of ${F.n} units sold, ${F.hold} on hold">${F.sold ? `<i style="width:${w(F.sold)};background:var(--good)"></i>` : ''}${F.hold ? `<i style="width:${w(F.hold)};background:var(--warn)"></i>` : ''}</div>`; }
const spjSt = p => { const r = rag(p); return pill(p.stage === 9 ? 'DLP' : ragTxt[r], p.stage === 9 ? 'info' : ragTone[r]); };
const spjLife = p => `<div class="minilife">${STAGES.map((s, i) => `<i class="${i < p.stage ? 'd' : i === p.stage ? 'c' : ''}"></i>`).join('')}</div><div class="sm"><b>${e(STAGES[p.stage].inh)}</b> · stage ${p.stage + 1} of 10</div>`;
const spjNums = p => `<div class="spread sm" style="flex-wrap:wrap;gap:4px 12px"><span>Value <b>${inr(p.value + (p.vars || 0))}</b></span><span>Progress <b>${p.act}%</b> / ${p.plan}%</span><span>Handover ${hoParts(p).main}</span></div><div class="sm muted">${hoParts(p).sub}</div>`;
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
  const last = B.filter(bkSeen).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 5);
  const lb = last.length ? card(leadOwnOnly() ? 'Latest bookings of your customers' : 'Latest bookings', table([{ t: 'Unit', f: b => `<b>${e(b.unit)}</b>` }, { t: 'Customer', f: b => e(b.cust) }, { t: 'Booked', f: b => fds(b.date) }, { t: 'Value', num: 1, f: b => inr(b.value) }], last, { click: b => `data-act="bkView" data-id="${b.id}"` })) : '';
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
  const body = t === 'cs' ? csTplTab(pid, { noSel: 1 }) : t === 'as' ? (F.n ? unitListCard(pid).replace(`data-act="salesGo" data-pid="${pid}" data-v="mst"`, 'data-act="spjSub" data-v="cs"').replace('<details><summary class="sm" style="cursor:pointer;margin-bottom:6px">Show every unit with its price</summary>', '<details open><summary class="sm" style="cursor:pointer;margin-bottom:6px">Every unit — its price and cost sheet (Assign to change one)</summary>') : card('Assign to units', `<div class="empty">No units yet.${prjCan() ? `<div style="margin-top:10px"><button type="button" class="btn pri" data-act="spjSetup" data-pid="${pid}">Set up units</button></div>` : ''}</div>`)) : t === 'pm' ? spjPm(pid) : t === 'ud' ? udTab(pid) : spjSum(pid);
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

/* ---------- Unit details (owner, 12 Dec 2026): after the project is created, the details of every unit are filled here —
   type (2 BHK, 3 BHK …), carpet area, super built-up area, basic rate, parking (kind, number of slots, charge), facing, floor.
   Basic price = area × basic rate (the area the project quotes on). Units on hold, booked or sold are locked: their price is on the
   booking. Changes are kept on the screen until "Save changes"; the unit list in Pre sales, the cost sheets and the price list use them. */
const udBasic = u => Math.round(uArea(u) * (+u.rate || 0));
function udRowVals(tr) { const g = k => { const x = tr.querySelector(`[data-k="${k}"]`); return x ? String(x.value).trim() : ''; };
  return { floor: g('floor'), type: g('type'), carpet: g('carpet'), sba: g('sba'), rate: g('rate'), parkT: g('parkT'), parkN: g('parkN'), park: g('park'), facing: g('facing') }; }
function udNew(u, v) { const pt = v.parkT || 'None'; return { floor: +v.floor, type: v.type, carpet: +v.carpet, sba: +v.sba || 0, rate: +v.rate, facing: v.facing, parkT: pt, parkN: pt === 'None' ? 0 : Math.max(0, Math.round(+v.parkN || 0)), park: pt === 'None' ? 0 : Math.round(+v.park || 0) }; }
const UD_KEYS = ['floor', 'type', 'carpet', 'sba', 'rate', 'facing', 'parkT', 'parkN', 'park'];
/* a unit's current details as the grid shows them (older units have no parking kind or slots stored) */
const udBase = u => { const pt = u.parkT || (u.park ? 'Covered' : 'None'); return { floor: +u.floor || 0, type: u.type || '', carpet: +u.carpet || 0, sba: +u.sba || 0, rate: +u.rate || 0, facing: u.facing || '', parkT: pt, parkN: pt === 'None' ? 0 : u.parkN != null ? +u.parkN : u.park ? 1 : 0, park: pt === 'None' ? 0 : Math.round(+u.park || 0) }; };
const udChanged = (u, nw) => { const b = udBase(u); return UD_KEYS.filter(k => String(b[k]) !== String(nw[k])); };
function udTab(pid) { const p = P(pid), U = S.units[pid] || [], can = prjCan();
  if (!U.length) return card('Unit details', `<div class="empty">No units yet.${can ? `<div style="margin-top:10px"><button type="button" class="btn pri" data-act="spjSetup" data-pid="${pid}">Set up units</button></div><p class="sm muted" style="margin-top:8px">Describe a typical floor once (kinds of unit, areas, rate, parking); the app makes every unit, and you then fill or correct each one here.</p>` : ' The MD or the Sales Manager sets up the units.'}</div>`);
  const types = [...new Set(U.map(u => u.type))]; let ty = S.udSel; if (ty && !types.includes(ty)) ty = ''; const L = U.filter(u => !ty || u.type === ty);
  const on = p.rateOn === 'sba' ? 'super built-up' : 'carpet';
  const opt = (o, v) => o.map(x => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${e(k)}" ${k === v ? 'selected' : ''}>${e(t)}</option>`; }).join('');
  const inp = (k, v, w, ty_) => `<input data-k="${k}" ${ty_ === 'n' ? 'type="number" min="0" step="any"' : ''} value="${e(v == null ? '' : v)}" style="width:${w}px;max-width:100%" aria-label="${k}">`;
  const row = u => { const busy = unitBusy(u) || !can; const fr = Math.round(frOf(u, pid).amt);
    const cells = busy ? [`${floorLbl(u.floor)}`, e(u.type), (+u.carpet).toLocaleString('en-IN'), u.sba ? (+u.sba).toLocaleString('en-IN') : '—', '₹' + (+u.rate).toLocaleString('en-IN'), `<span class="sm">${e(parkTxt(u))}</span>`, e(u.facing || '—')]
      : [inp('floor', u.floor, 52, 'n'), `<input data-k="type" list="ud-types" value="${e(u.type)}" style="width:84px;max-width:100%" aria-label="Type">`, inp('carpet', u.carpet, 78, 'n'), inp('sba', u.sba || '', 78, 'n'), inp('rate', u.rate, 78, 'n'),
        `<div class="row" style="gap:4px;flex-wrap:nowrap"><select data-k="parkT" style="width:118px;max-width:100%" aria-label="Parking">${opt(PARK_T.map(([k, t]) => [k, k === 'None' ? 'No parking' : k === 'Two-wheeler' ? t : k + ' car']), u.parkT || (u.park ? 'Covered' : 'None'))}</select><input data-k="parkN" type="number" min="0" step="1" value="${e(u.parkN != null ? u.parkN : u.park ? 1 : 0)}" style="width:52px" aria-label="Parking slots" title="Number of parking slots"><input data-k="park" type="number" min="0" step="any" value="${e(u.park || 0)}" style="width:80px" aria-label="Parking charge" title="Parking charge ₹ (0 = included)"></div>`,
        `<select data-k="facing" style="width:96px;max-width:100%" aria-label="Facing">${opt(FACINGS.includes(u.facing) || !u.facing ? [''].concat(FACINGS) : [''].concat(FACINGS, [u.facing]), u.facing || '')}</select>`];
    const bp = `<td class="num udbp"><b>${rsF(udBasic(u))}</b>${fr ? `<div class="sm muted">+ floor rise ${rsF(fr)}</div>` : ''}${u.park ? `<div class="sm muted">+ parking ${rsF(u.park)}</div>` : ''}</td>`;
    return `<tr class="udrow${busy ? '' : ' uded'}" data-no="${e(u.no)}"><td><b>${e(u.no)}</b><div class="sm muted">${e(uSt(u.status))}</div>${can && !unitBusy(u) ? `<button type="button" class="btn sm" style="margin-top:4px" data-act="unitEdit" data-pid="${pid}" data-no="${e(u.no)}" title="Unit number, status, cost sheet">More</button>` : ''}</td>${cells.slice(0, 5).map(c => `<td>${c}</td>`).join('')}${bp}${cells.slice(5).map(c => `<td>${c}</td>`).join('')}</tr>`; };
  const th = `<thead><tr><th>Unit</th><th>Floor</th><th>Type</th><th data-ml="Carpet sq ft">Carpet sq ft</th><th data-ml="Super built-up">Super built-up sq ft</th><th data-ml="Basic rate">Rate ₹/sq ft ${on}</th><th class="num" data-ml="Basic price">Basic price</th><th data-ml="Parking">Parking · slots · charge ₹</th><th>Facing</th></tr></thead>`;
  const chips = types.length > 1 ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin:0 0 10px">${[['', 'All · ' + U.length]].concat(types.map(t => [t, t + ' · ' + U.filter(u => u.type === t).length])).map(([k, n]) => `<button type="button" class="btn sm${(ty || '') === k ? ' pri' : ''}" data-act="udType" data-v="${e(k)}">${e(n)}</button>`).join('')}</div>` : '';
  const ed = can ? L.filter(u => !unitBusy(u)) : [], lk = L.filter(u => !ed.includes(u)), free = ed.length;
  const sum = `<p class="sm" style="margin:0 0 10px">${U.length} units · ${types.map(t => `${e(t)} ${U.filter(u => u.type === t).length}`).join(' · ')}. <b>Basic price</b> = ${on} area × basic rate${frOf(U[0], pid).c.frRate ? '; floor rise and parking are added on the price sheet' : '; parking is added on the price sheet'}.${can ? ` ${free} unit${free === 1 ? '' : 's'} on this list can be changed; units on hold, booked or sold are locked — their price is on the booking.` : ''}</p>`;
  const acts = can ? `<span class="sm muted" id="ud-dirty" style="align-self:center"></span><button type="button" class="btn sm" data-act="unitMore" data-pid="${pid}">+ Add units</button><button type="button" class="btn sm" data-act="unitPrice" data-pid="${pid}">Change prices</button>${free ? `<button type="button" class="btn sm pri" data-act="udSave" data-pid="${pid}">Save changes</button>` : ''}` : '';
  return card(`Unit details — ${e(p.short)}`, sum + chips + `<datalist id="ud-types">${[...new Set(UT_SUG.concat(col0('types')).concat(types))].map(t => `<option value="${e(t)}">`).join('')}</datalist>${ed.length ? `<div class="tbl udtbl"><table style="width:100%">${th}<tbody>${ed.map(row).join('')}</tbody></table></div>` : `<div class="empty">${can ? 'No unit on this list can be changed — every one is on hold, booked or sold.' : ''}</div>`}` +
    (lk.length ? `<details style="margin-top:12px"${ed.length ? '' : ' open'}><summary class="sm" style="cursor:pointer">${can ? `Units on hold, booked or sold (${lk.length}) — locked: their price is on the booking` : `All units (${lk.length})`}</summary><div class="tbl udtbl" style="margin-top:6px"><table style="width:100%">${th}<tbody>${lk.map(row).join('')}</tbody></table></div></details>` : '') +
    (can && free ? `<div class="row" style="justify-content:flex-end;gap:6px;margin-top:10px"><button type="button" class="btn pri" data-act="udSave" data-pid="${pid}">Save changes</button></div>` : ''), acts); }
/* live basic price while typing, and the count of rows changed but not saved */
document.addEventListener('input', ev => { const tr = ev.target && ev.target.closest && ev.target.closest('tr.uded'); if (!tr) return; udLive(tr); });
document.addEventListener('change', ev => { const tr = ev.target && ev.target.closest && ev.target.closest('tr.uded'); if (!tr) return; udLive(tr); });
function udLive(tr) { const pid = S.spjOpen, u = (S.units[pid] || []).find(x => x.no === tr.dataset.no); if (!u) return; const nw = udNew(u, udRowVals(tr)); const x = Object.assign({}, u, nw);
  const c = tr.querySelector('.udbp'); let fr = 0; try { fr = Math.round(frOf(x, pid).amt); } catch (er) { fr = 0; }
  if (c) c.innerHTML = `<b>${rsF(udBasic(x))}</b>${fr ? `<div class="sm muted">+ floor rise ${rsF(fr)}</div>` : ''}${x.park ? `<div class="sm muted">+ parking ${rsF(x.park)}</div>` : ''}`;
  const ch = udChanged(u, nw).length; tr.style.background = ch ? 'var(--sunk)' : ''; tr.dataset.dirty = ch ? '1' : '';
  const n = document.querySelectorAll('tr.uded[data-dirty="1"]').length, d = document.getElementById('ud-dirty'); if (d) d.textContent = n ? `${n} unit${n > 1 ? 's' : ''} changed — not saved yet` : ''; }
Object.assign(ACT15, {
  udType: d => { const n = document.querySelectorAll('tr.uded[data-dirty="1"]').length; if (n && !confirm(`${n} unit${n > 1 ? 's' : ''} changed but not saved. Leave without saving?`)) return; S.udSel = d.v; rerender(); },
  udSave: d => { const pid = d.pid; if (!prjCan()) { toast('Only the MD or the Sales Manager edits units'); return; } const U = S.units[pid] || []; const out = [];
    for (const tr of document.querySelectorAll('tr.uded')) { const u = U.find(x => x.no === tr.dataset.no); if (!u || unitBusy(u)) continue; const v = udRowVals(tr), nw = udNew(u, v); const ch = udChanged(u, nw); if (!ch.length) continue;
      const bad = !v.type ? 'enter the unit type' : !/^\d+$/.test(v.floor) ? 'check the floor' : !(nw.carpet > 0) ? 'enter the carpet area' : !(nw.rate > 0) ? 'enter the basic rate' : nw.sba && nw.sba < nw.carpet ? 'the super built-up area is smaller than the carpet area' : P(pid).rateOn === 'sba' && !(nw.sba > 0) ? 'enter the super built-up area (the basic rate is quoted on it)' : nw.parkT !== 'None' && !(nw.parkN > 0) ? 'enter the number of parking slots' : '';
      if (bad) { toast(`${u.no}: ${bad}`); tr.scrollIntoView && tr.scrollIntoView({ block: 'center' }); const f = tr.querySelector('input,select'); if (f) f.focus(); return; }
      out.push({ u, nw, ch, old: unitVal(u) }); }
    if (!out.length) { toast('Nothing changed'); return; }
    out.forEach(x => { Object.assign(x.u, x.nw); }); typesAdd(out.map(x => x.u));
    log(`Unit details of ${P(pid).short} saved — ${out.length} unit${out.length > 1 ? 's' : ''}: ${out.slice(0, 6).map(x => `${x.u.no} (${x.ch.map(k => k + ' → ' + x.nw[k]).join(', ')}; price ${inr(x.old)} → ${inr(unitVal(x.u))})`).join('; ')}${out.length > 6 ? ' …' : ''}`, pid, 'Sales');
    toast(`${out.length} unit${out.length > 1 ? 's' : ''} saved`); rerender(); },
});
