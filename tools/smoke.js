/* Browser smoke test: opens the built index.html with fresh demo data, signs in as the MD (user U1),
   visits every module and every billing tab, and fails if any page throws a JavaScript error.
   It also presses the buttons of one key flow: create a project from the won quotation, edit it, delete it and restore it.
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
  /* key flow: won quotation → Create project with this WBS → edit → delete → restore */
  const fails = [];
  /* a page-header button: in view, or under "More ▾" when the header has three or more buttons (opened first, as a person would) */
  const hd = async a => { if (!(await pg.isVisible(`main .acts [data-act=${a}]`))) await pg.click('main .acts .u16mb'); await pg.click(`[data-act=${a}]:visible`); };
  await pg.evaluate(() => { S.ent = 'EPC'; S.role = 'MD'; const q = S.enquiries.find(x => x.won && !x.pid); S.enqTab = { [enqKey(q)]: 'contract' }; save(); location.hash = '#enq-' + enqKey(q); }); await pg.waitForTimeout(400);
  await pg.click('button[data-act=createProj]'); await pg.waitForTimeout(300);
  if (await pg.evaluate(() => S.enquiries.some(x => x.won && x.pid))) fails.push('Create project worked without a project name');
  await pg.fill('#cp-name', 'Smoke Test Plant'); await pg.click('button[data-act=createProj]'); await pg.waitForTimeout(400);
  if (await pg.evaluate(() => { const q = S.enquiries.find(x => x.won && x.pid); return !q || P(q.pid).short !== 'Smoke Test Plant'; })) fails.push('Project name from Create project was not used');
  const pid = await pg.evaluate(() => (S.enquiries.find(x => x.won) || {}).pid);
  if (!pid) fails.push('Create project with this WBS did not create a project');
  else {
    await pg.evaluate(pid => { location.hash = '#project-' + pid.toLowerCase(); }, pid); await pg.waitForTimeout(400);
    await hd('projEdit'); await pg.fill('#f-short', 'Smoke test edit'); await pg.click('#mform footer .btn.pri'); await pg.waitForTimeout(200);
    if (await pg.evaluate(pid => P(pid).short, pid) !== 'Smoke test edit') fails.push('Edit project did not save');
    const code = await pg.evaluate(pid => P(pid).code, pid);
    await hd('projDel'); await pg.fill('#f-code', code); await pg.fill('#f-why', 'smoke test'); await pg.click('#mform footer .btn.pri'); await pg.waitForTimeout(300);
    if (await pg.evaluate(pid => !!P(pid), pid)) fails.push('Delete project did not delete');
    await pg.evaluate(() => { location.hash = '#projects'; }); await pg.waitForTimeout(300);
    await pg.click('[data-act=projRestore]'); await pg.click('#mform footer .btn.pri'); await pg.waitForTimeout(300);
    if (!(await pg.evaluate(pid => !!P(pid), pid))) fails.push('Restore project did not restore');
  }
  console.log('Flow create → edit → delete → restore project:', fails.length ? 'FAILED' : 'ok');
  errs.push(...fails);
  await b.close();
  if (errs.length) { console.error('JavaScript errors:\n' + errs.join('\n')); process.exit(1); }
  console.log('No JavaScript errors');
})();
