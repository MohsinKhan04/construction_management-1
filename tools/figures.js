/* Figures check: the same figure must read the same everywhere it is shown.
   Opens the built index.html with the demo data and, for both accounts and the roles that see the dashboard,
   compares each dashboard tile with the details panel it opens, and the totals with the registers they come from.
   Fails (exit code 1) on any difference. Run before every release, after building:
     cd src && python3 build.py && cd .. && node tools/figures.js
   Needs Playwright (as tools/smoke.js). */
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage(); const errs = [];
  pg.on('pageerror', e => errs.push('JavaScript error: ' + e.message));
  await pg.addInitScript(() => { localStorage.setItem('pm-session', JSON.stringify({ uid: 'U1', at: Date.now() })); localStorage.setItem('pm-tour:U1', '1'); });
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html')); await pg.waitForTimeout(800);
  let checks = 0;
  for (const [ent, roles] of [['EPC', ['MD', 'Accounts', 'Project Manager']], ['INH', ['MD', 'Accounts']]]) {
    for (const role of roles) {
      const out = await pg.evaluate(([ent, role]) => {
        const bad = [], num = t => { const m = String(t || '').replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : NaN; };
        document.querySelectorAll('.scrim').forEach(s => s.remove()); S.ent = ent; S.role = role; S.pf = 'ALL'; location.hash = '#dashboard'; render();
        const tile = k => document.querySelector(`#work [data-act=dashTile][data-k="${k}"] .v`);
        const open = k => { document.querySelectorAll('.scrim').forEach(s => s.remove()); dashDetail(k); const d = [...document.querySelectorAll('.scrim')].pop(); return d; };
        const total = (d, col) => { const t = d && d.querySelector('table'); if (!t) return null; const hs = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim()); const i = hs.findIndex(h => col.test(h)); const rows = [...t.querySelectorAll('tbody tr')]; const last = rows.find(r => /^Total$/.test((r.cells[0] || {}).textContent || '').valueOf()) || (rows.length === 1 ? rows[0] : null); return i < 0 || !last ? null : last.cells[i].textContent.trim(); };
        const n = { c: 0 }; const eq = (what, a, b2) => { n.c++; if (String(a).trim() !== String(b2).trim()) bad.push(`${ent} · ${role} · ${what}: ${a} ≠ ${b2}`); };
        let x;
        /* order book / portfolio: tile = Total row of its details */
        if ((x = tile('book'))) { const d = open('book'); const t = total(d, /^Revised/); if (t != null) eq('Order book tile vs details total', x.textContent, t.replace(/\s+/g, ' ')); }
        /* receivables: tile = details total = the bills' own balances (Receivables ageing) */
        if ((x = tile('rec'))) {
          const R = dashRec(); eq('Receivables tile vs calculation', x.textContent, inr(R.tot));
          const d = open('rec'); const t = total(d, /^Outstanding/); if (t != null) eq('Receivables tile vs details total', x.textContent, t);
          if (ent === 'EPC') { const ids = new Set(projs().map(p => p.id)); const age = S.clientBills.filter(b => ids.has(b.pid)).reduce((s, b) => { const a = ageBand(b); return s + (a ? a.bal : 0); }, 0); eq('Receivables vs sum of ageing bands', Math.round(R.tot), Math.round(age)); }
        }
        /* escalations: tile = critical + high in the details */
        if ((x = tile('esc'))) { const d = open('esc'); const m = d && d.textContent.match(/Critical and high \((\d+)\)/); if (m) eq('Escalations tile vs details', num(x.textContent), +m[1]); const al = alerts(); eq('Escalations tile vs alert list', num(x.textContent), al.filter(a => a.sev !== 'medium').length); }
        /* approvals: tile = rows in the details; each amount = the amount the approver sees (net for contractor bills) */
        if ((x = tile('apr'))) { const d = open('apr'); const rows = d ? d.querySelectorAll('table tbody tr').length : 0; eq('Approvals tile vs details rows', num(x.textContent), d && d.querySelector('.empty') ? 0 : rows);
          pendingFor(S.role).filter(a => a.kind === 'cbill').forEach(a => { const bl = (S.contractorBills || []).find(y => y.id === a.ref); if (bl) eq(`Approval ${a.id} amount vs contractor bill net`, apAmt(a), Math.round(cbCalc(bl).net)); }); }
        /* open NCRs: tile = rows in the details */
        if ((x = tile('ncr'))) { const d = open('ncr'); const rows = d && !d.querySelector('table + .empty, .empty') ? d.querySelectorAll('table tbody tr').length : 0; eq('Open NCRs tile vs details rows', num(x.textContent), rows); }
        /* DPRs: received / due = pills in the details */
        if ((x = tile('dpr'))) { const d = open('dpr'); const got = d ? [...d.querySelectorAll('.pill')].filter(p => /^Received$/.test(p.textContent.trim())).length : 0; const due = d ? d.querySelectorAll('table tbody tr').length : 0; eq('DPRs tile vs details', x.textContent.replace(/\s/g, ''), `${got}/${due}`); }
        document.querySelectorAll('.scrim').forEach(s => s.remove());
        return { bad, c: n.c };
      }, [ent, role]);
      checks += out.c; errs.push(...out.bad);
    }
  }
  await b.close();
  console.log(`${checks} figures compared`);
  if (errs.length) { console.log('FAILED\n' + errs.join('\n')); process.exit(1); } else console.log('All figures agree');
})();
