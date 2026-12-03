/* Browser smoke test: opens the built index.html with fresh demo data, signs in as the MD (user U1),
   visits every module and every billing tab, and fails if any page throws a JavaScript error.
   Needs Playwright once:  npm i --no-save playwright && npx playwright install chromium
   Run after building:     cd src && python3 build.py && cd .. && node tools/smoke.js */
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage(); const errs = [];
  pg.on('pageerror', e => errs.push(`${pg.url().split('#')[1] || ''}: ${e.message}`));
  await pg.addInitScript(() => localStorage.setItem('pm-session', JSON.stringify({ uid: 'U1', at: Date.now() })));
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html')); await pg.waitForTimeout(800);
  for (const ent of ['EPC', 'INH']) {
    await pg.evaluate(ent => { S.ent = ent; S.pf = 'ALL'; save(); }, ent);
    const routes = await pg.evaluate(() => NAV.flatMap(g => g[2].map(x => x[0])));
    for (const r of routes) { await pg.evaluate(r => { location.hash = '#' + r; }, r); await pg.waitForTimeout(250); }
    for (const t of ['ra', 'baseline', 'subs', 'reports', 'vos']) { await pg.evaluate(t => { S.billTab = t; location.hash = '#billing'; rerender(); }, t); await pg.waitForTimeout(250); }
    console.log(ent, routes.length, 'modules visited');
  }
  await b.close();
  if (errs.length) { console.error('JavaScript errors:\n' + errs.join('\n')); process.exit(1); }
  console.log('No JavaScript errors');
})();
