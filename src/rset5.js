/* ================= Rate master per enquiry (Dec 2026) =================
   Each enquiry has its own rate master, prepared in Rate library → "Enquiry rate masters" (the per-enquiry basic rates, q.prates;
   any basic rate left blank falls back to the company master). In the enquiry's Rate analysis the user picks a rate master —
   this enquiry's own, the company master, or another enquiry's — and "Assign all rates" puts every basic rate of the
   quotation from it. Choosing another master copies its rates into this enquiry (so later changes to the other enquiry never
   move this quotation), the previous set is kept so the change can be undone, and every rate change goes into the rate history.
   Rates stay frozen once the rate analysis is sent for approval (prLocked).
   Fields on the enquiry: rmSrc {v, name, at, by, edited}, prBak {at, by, name, rates}. */
const rsN = q => Object.keys((q && q.prates) || {}).filter(k => rmHasQ(k, q)).length;
const rsClone = o => JSON.parse(JSON.stringify(o || {}));
const rsWho = () => PEOPLE[S.role] || S.role;
const rsNow = () => TODAY + ' ' + nowHM();
/* the rate masters this enquiry can take its rates from */
function rsOptions(q) {
  const o = [{ v: 'own', l: `This enquiry's own rate master (${rsN(q)} own rate${rsN(q) === 1 ? '' : 's'})` },
    { v: 'M', l: 'Company basic rates master only' }];
  S.enquiries.filter(x => x !== q && !x.lost && rsN(x)).sort((a, b) => a.date < b.date ? 1 : -1)
    .forEach(x => o.push({ v: 'E:' + x.id, l: `Rate master of ${x.id} · ${qLabel(x)} (${rsN(x)} rate${rsN(x) === 1 ? '' : 's'})` }));
  if (q.prBak) o.push({ v: 'B', l: `Undo — rates before ${fdt(q.prBak.at)} (${Object.keys(q.prBak.rates || {}).length} own rates)` });
  return o;
}
/* the rates a choice gives: null = keep this enquiry's own rates as they are */
function rsRates(q, v) {
  if (v === 'own') return { name: 'this enquiry\'s own rate master', rates: null };
  if (v === 'M') return { name: 'the company basic rates master', rates: {} };
  if (v === 'B') return q.prBak ? { name: 'the rates before the last change', rates: rsClone(q.prBak.rates) } : null;
  if (String(v).startsWith('E:')) { const src = S.enquiries.find(x => x.id === v.slice(2)); if (!src) return null; const r = {}; Object.entries(src.prates || {}).forEach(([id, x]) => { if (x && x.rate > 0 && rmOf(id)) r[id] = { rate: +x.rate, note: (x.note ? x.note + ' · ' : '') + 'from ' + src.id }; }); return { name: 'the rate master of ' + src.id + ' · ' + qLabel(src), rates: r, src: src.id }; }
  return null;
}
/* what assigning would change: analysis lines, net cost, items still without an analysis */
function rsImpact(q, pr) {
  const t = { ...q, prates: pr == null ? (q.prates || {}) : pr }; let lines = 0, dv = 0, noAn = 0;
  (q.items || []).forEach(it => { if (!it.an) { noAn++; return; } const c0 = anCalc(it.an).rate; const a = cloneAn(it.an); const n = rmApply(a, it.desc, t); if (n) { lines += n; dv += (anCalc(a).rate - c0) * (+it.qty || 0); } });
  return { lines, dv, noAn };
}
/* analysis lines that are not tied to any basic rate (lump sums, typed lines) — these keep the rate typed in them */
const rsFree = q => (q.items || []).reduce((s, it) => s + (it.an ? ['mat', 'lab', 'oth'].reduce((t, L) => t + (it.an[L] || []).filter(l => (l.pctM == null || l.pctM === '') && +l.r > 0 && !lineMaster(L, l, it.desc)).length, 0) : 0), 0);
const rsMoney = v => (v >= 0 ? '+' : '−') + '₹' + Math.abs(Math.round(v)).toLocaleString('en-IN');
function rsSrcTxt(q) {
  const s = q.rmSrc; if (!s) return rsN(q) ? `this enquiry's own rate master (${rsN(q)} own rates, company master for the rest)` : 'the company basic rates master (no own rates set yet for this enquiry)';
  return `${e(s.name)} — assigned ${fdt(s.at)} by ${e(s.by || '')}${s.edited ? ` · own rates edited since (${fdt(s.edited)})` : ''}`;
}
/* the "Rate master" bar at the top of an enquiry's Rate analysis */
function rsBar(q) {
  if (!q || !Array.isArray(q.items)) return '';
  rmInit(); const k = enqKey(q); const ed = !prLocked(q) && canEditCom(); const imp = rsImpact(q, null);
  const info = `<div class="sm" style="padding:12px 16px 0">Rates now come from <b>${rsSrcTxt(q)}</b>.${imp.lines ? ` <span class="pill warn">${imp.lines} analysis line${imp.lines > 1 ? 's' : ''} not on these rates</span>` : (q.items.length && !imp.noAn ? ' ' + pill('all linked lines on these rates', 'good') : '')}${rsFree(q) ? `<div class="muted" style="margin-top:4px">${rsFree(q)} line${rsFree(q) > 1 ? 's are' : ' is'} not linked to a basic rate (rate typed in the sheet) — a rate master does not change ${rsFree(q) > 1 ? 'them' : 'it'}.</div>` : ''}</div>`;
  const body = ed ? `<div class="form" style="grid-template-columns:minmax(0,1fr);padding:12px 16px 4px"><div class="f"><label for="rs-${e(k)}">Rate master for this rate analysis</label><select id="rs-${e(k)}">${rsOptions(q).map(o => `<option value="${e(o.v)}">${e(o.l)}</option>`).join('')}</select><span class="hint">Prepare each enquiry's rate master in Rate library → Enquiry rate masters. “Assign all rates” then puts every basic rate in this quotation's analyses from the master you pick.</span></div></div>`
    : `<div class="sm muted" style="padding:6px 16px 12px">${prLocked(q) ? 'Rates are frozen — the rate analysis has been sent for approval or approved.' : 'Only PM – Commercial (or the MD) can change the rate master.'}</div>`;
  const btns = (ed ? `<button class="btn sm pri" data-act="rsAssign" data-k="${e(k)}">Assign all rates from the selected rate master</button>` : '') + `<button class="btn sm" data-act="prOpen" data-id="${e(q.id)}">${ed ? 'Prepare / edit' : 'View'} this enquiry's rate master${rsN(q) ? ' (' + rsN(q) + ')' : ''}</button>`;
  return card('Rate master', info + body, btns, true);
}
rateTab = (orig => function (q, lock) { return rsBar(q) + orig(q, lock); })(rateTab);
/* Rate library tab name follows the owner's wording */
rlTabs = (orig => function () { return orig().replace('>Project rates<', '>Enquiry rate masters<'); })(rlTabs);

Object.assign(ACT15, {
  rsAssign: d => {
    const q = enqByKey(d.k); if (!q) return; if (prLocked(q) || !canEditCom()) { toast('Rates are frozen for this enquiry'); return; }
    rmInit(); const el = document.getElementById('rs-' + d.k); const v = (el && el.value) || 'own'; const R = rsRates(q, v); if (!R) { toast('That rate master is no longer available'); return; }
    const imp = rsImpact(q, R.rates); const cur = q.prates || {};
    const changed = R.rates == null ? [] : [...new Set([...Object.keys(cur).filter(x => rmHasQ(x, q)), ...Object.keys(R.rates)])].filter(id => (cur[id] && cur[id].rate > 0 ? +cur[id].rate : null) !== (R.rates[id] ? +R.rates[id].rate : null));
    const noAnOpt = imp.noAn ? `<label class="chk" style="display:flex;gap:8px;align-items:flex-start;margin-top:10px"><input type="checkbox" name="setup" value="1" checked> <span>Also set up analyses for the <b>${imp.noAn}</b> BOQ item${imp.noAn > 1 ? 's' : ''} without one (standard analysis by description, otherwise from the basic rates master) and price them from this rate master</span></label>` : '';
    modal('Assign all rates', rule(`Every analysis line linked to a basic rate in <b>${e(q.id)} · ${e(q.client)}</b> will take its rate from <b>${e(R.name)}</b>${R.rates == null ? '' : ' (any basic rate it does not set comes from the company master)'}. Lines you typed without a basic rate are not touched.`) +
      `<div class="kpis" style="margin-top:12px">${kpi('Own rates changed', R.rates == null ? '—' : changed.length, R.rates == null ? 'kept as they are' : 'in this enquiry\'s rate master')}${kpi('Analysis lines updated', imp.lines, 'on items that have an analysis')}${kpi('Quotation change', rsMoney(imp.dv), 'net cost before margin', Math.abs(imp.dv) > 0.5 ? 'warn' : '')}</div>` +
      (R.rates != null && rsN(q) ? `<div class="sm muted" style="margin-top:8px">This enquiry's present ${rsN(q)} own rate${rsN(q) > 1 ? 's are' : ' is'} kept — you can go back to ${rsN(q) > 1 ? 'them' : 'it'} with “Undo — rates before the last change”.</div>` : '') + noAnOpt,
    f => {
      if (prLocked(q)) { toast('Rates are frozen for this enquiry'); return; }
      if (R.rates != null) {
        const old = rsClone(cur); const by = rsWho(), at = rsNow();
        changed.forEach(id => rhAdd(id, q.id, old[id] && old[id].rate > 0 ? old[id].rate : null, R.rates[id] ? R.rates[id].rate : null));
        q.prBak = { at, by, name: q.rmSrc ? q.rmSrc.name : 'this enquiry\'s own rate master', rates: Object.fromEntries(Object.entries(old).filter(([, x]) => x && x.rate > 0)) };
        q.prates = Object.fromEntries(Object.entries(R.rates).map(([id, x]) => [id, { ...x, at: x.at || at, by: x.by || by }]));
      }
      let na = 0, nd = 0, none = 0, nr = 0, ni = 0;
      q.items.forEach(i => {
        if (!i.an) { if (!f.setup) return; const dir = rmDirectAn(i, q.rp, q); const code = dir ? '' : guessLib(i.desc, i.unit); if (dir) { i.an = dir; nd++; } else if (code) { i.an = cloneAn(libOf(code).an); na++; } else { i.an = customAn(i.unit, 0, 0, 0, false, q.rp); none++; } i.an.unit = i.unit; if (i.an.rot == null) i.an.rot = q.rp.rot || 1; }
        const n = rmApply(i.an, i.desc, q); if (n) { nr += n; ni++; }
      });
      q.rmSrc = { v, name: v === 'B' ? 'the earlier rates (restored)' : R.name, at: rsNow(), by: rsWho() };
      elog(q, `Rate master assigned: ${q.rmSrc.name}${R.rates != null ? ` (${changed.length} own rates changed)` : ''} — ${nr} analysis line(s) in ${ni} item(s) updated${na + nd + none ? `; ${na + nd + none} new analyses (${na} standard, ${nd} from master, ${none} custom)` : ''}`);
      toast(`${nr} rate line${nr === 1 ? '' : 's'} in ${ni} item${ni === 1 ? '' : 's'} assigned from ${q.rmSrc.name}`);
    }, 'Assign all rates');
  },
});
/* editing a rate on the Enquiry rate masters tab after a master was assigned is shown on the bar */
document.addEventListener('change', ev => { const t = ev.target; if (!t.dataset || !t.dataset.pr || !t.dataset.pr.endsWith('|rate')) return; const q = S.enquiries.find(x => x.id === t.dataset.pr.split('|')[0]); if (q && q.rmSrc && !prLocked(q) && canEditCom()) q.rmSrc.edited = rsNow(); }, true);
