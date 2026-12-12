# CLAUDE.md — Project Management (construction PM software)

Read this at the start of every session. For the full background — what the product is, who it is for, what has been built and why, and the history of the work — read **PROJECT_INTRO.md** once at the start of a new piece of work.

## What this is

A construction project management web app ("Project Management") for two accounts in one install:
**Matri Globe Turnkey** (EPC contractor, account code `EPC`) and **Vardan Buildcon** (developer, account code `INH`).
It is built from their SOP manuals and covers enquiry → estimate → quotation → contract → WBS → site execution (DPR) → billing → handover.
It is built and sold by Infinity Management Consultants (IMC), Nagpur.

- **Live app:** Railway, auto-deployed from `main` of `MohsinKhan04/construction_management-1`. Pushing to `main` deploys.
- **Database:** Neon PostgreSQL (`DATABASE_URL` on Railway).
- **Demo copy:** a Claude artifact on claude.ai that is built from the same source, `artifact/project-management.html` (details in PROJECT_INTRO.md).

## Repository layout

| Path | What it is |
|---|---|
| `src/*.js`, `src/head.html`, `src/sop.json` | **The app source. Edit here.** Plain browser JavaScript, no framework, no bundler. |
| `src/build.py` | Joins the source files in a fixed order into one page. Writes `index.html` (repo root) and `src/siteledger.html`. |
| `index.html` | **Generated** — the whole app in one file, served by the server. Never edit by hand; rebuild. |
| `src/all.js`, `src/siteledger.html` | Generated, git-ignored. |
| `artifact/project-management.html` | Copy of `src/siteledger.html` used for the Claude artifact. |
| `server/` | Node server (`server.js`), PostgreSQL access (`db.js`), schema (`schema.sql`), record merge (`merge.js`, also bundled into the page), date correction (`datefix.js`), full backup and restore (`backup.js`). |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installable app (PWA) files. |
| `test/` | Server tests (node:test). |
| `tools/smoke.js` | Browser smoke test: every module, both accounts, fails on any JavaScript error. |
| `BACKEND_SETUP.md` | Railway + Neon setup, env vars, password protection, AI key. |
| `DATA_MODEL.md` | Every collection in the shared data object `S` and its fields. |

## Build, test, deploy

```bash
cd src && python3 build.py && cd ..        # rebuild index.html after ANY change in src/
node tools/smoke.js                         # browser check: every module, both accounts, and the create → edit → delete → restore project flow (needs: npm i --no-save playwright && npx playwright install chromium)
node --test test/merge.test.js test/datefix.test.js   # no database needed
# test/api.test.js, test/lock.test.js, test/ai.test.js, test/datefix-api.test.js and test/backup.test.js each need a NEW, EMPTY PostgreSQL database
#   (see the comment at the top of each file)
npm start                                   # local server (needs DATABASE_URL); or open index.html directly for local-only mode
```

Release checklist:
1. Edit `src/`, then rebuild. Run the smoke test, and for anything with a flow (approvals, billing), drive it in a browser and check the numbers.
2. Bump the cache name in `sw.js` (`pm-app-vNN` → next number) so installed phones pick up the new version.
3. `cp src/siteledger.html artifact/project-management.html`
4. Commit (one commit per feature, message lists what changed for the user), push `main`. Railway deploys.

## How the code works (read before editing)

- **One global state object `S`**, loaded from `localStorage` key `siteledger-demo-v9` and synced to the server by `src/sync.js`. `save()` persists; `render()` / `rerender()` redraw.
- **Views:** `V[route] = () => html` (route = URL hash, e.g. `#billing`). Menu and titles: `NAV` in `src/shell.js`.
- **Actions:** buttons carry `data-act="name"` plus `data-*` values; handlers live in `ACT` objects (`ACT`, `ACT2` … `ACT15`, merged into `window.ACT`). Add new handlers to `ACT15` (`src/clean.js`) or a new `ACTn` in your file.
- **Extending behaviour:** later files override earlier functions by reassignment (`geoFactor = function …`, `dprForm = (orig => …)(dprForm)`). **File order in `build.py` matters**; new files go at the end of the list unless they must load earlier.
- **Approvals:** records in `S.approvals` (`kind`, `ref`, `pid`, …); `decide(id, ok)` runs `DECIDE_HOOKS`; `apButtons(a)` draws approve/return buttons. Alerts are added through `ALERT_HOOKS`.
- **UI helpers:** `modal(title, body, onSubmit, okLabel)`, `fields([...])`, `table(cols, rows)`, `card()`, `kpi()`, `pill()`, `toast()`, `inr()`, `e()` (HTML-escape — always escape user text).
- **Today's date:** `TODAY` is the real date when the app runs on the company server (`src/sync.js` sets it once the server answers and moves it on at midnight). The demo copy keeps `DEMO_DAY` (16 Nov 2026) so its sample data stays consistent. Never write a date, month or weekday into a screen — derive it from `TODAY`.
- **Records stamped 16 Nov 2026 on the live app** (before the real date was switched on, 3 Dec 2026) are corrected by the administrator from Settings → "Dates stamped 16 Nov 2026" (`server/datefix.js`, routes `/api/admin/datefix`; every change is backed up in `datefix_runs` and can be undone). Record numbers are never changed, so a record number may carry a different date than the record (e.g. `DPR-P1-2026-11-16` dated 1 Dec) — look DPRs up by project + date, and keep an existing record's id when it is revised.
- **Full backup and restore:** Settings → Full backup downloads everything (`GET /api/admin/backup`, streamed by `server/backup.js`: lists, users without hashes, support images, logs, date-correction runs; the file ends with `"complete": true`). Restore happens only into an **empty** database, from the first-load screen ("Load from a backup or export file"): `/api/bootstrap` with `restore: {from, created}`, then images and logs in parts through `POST /api/admin/restore` (only the administrator who did that first load, within 6 hours). `/api/sync` refuses every write while the database is empty, and the browser then shows the first-load screen (`bootEmpty` in `src/sync.js`).
- **Live vs demo:** `demoCopy()` is true only without the company server. Anything that replaces all data (reset to demo, import) must be allowed only there.
  A browser that has once reached the company server is marked (`pm-company-server` in localStorage); if the server cannot be reached later, `SYNC.mode` is `'offline'` and the app shows "No connection" — never the browser-only sign-in, which would open the company data cached on that phone.
- **Phone layout:** `PHONE_MQ` (in `data.js`) = narrow screens and phones turned sideways; use it for every `matchMedia` check, and the same media query in CSS (`@media (max-width:820px),(max-height:500px) and (pointer:coarse)`). On phones every table becomes cards (`labelTables` in `pwa.js`); a header's `data-ml` gives a shorter card label. `.mshow` / `.mhide` show or hide something on phones only. The DPR form uses compact card grids (`.dprc`, cells `m3`/`m4`/`m6` = quarter/third/half width). Inputs on phones are 16 px (smaller makes iPhones zoom) and at least 40 px tall; quantities with `min="0"` get a number pad automatically. The Ask and Alerts buttons sit in the phone header; nothing floats over the page.
- **Tablets and laptops** (desktop layout, 821 px and wider) are handled in the last section of `src/head.html` ("laptops and tablets"): 821–1099 px wide the side menu is a slide-out opened by the ☰ button in the top bar; `.g21` stacks below 1200 px; touch tablets get bigger controls through `(pointer:coarse) and (min-width:821px) and (min-height:501px)`; pop-ups scroll only their body (title and Submit bar stay in view). Tablets held upright (≤ 820 px) get the phone layout. Check new top-bar items at 821, 1100 and 1280 px — the top bar must never push the sign-out button off the screen.
- **Dashboard** (`src/dash6.js`, before `focus5.js`): tiles are buttons (`dashTile`, `data-act="dashTile"`) that open a details panel per project (`dashDetail`); keep each tile's figure and its details from the same calculation. The older dashboard's lower cards are reused, folded under "More". The Site Engineer keeps the "Today" page.
- **Clickable tiles elsewhere:** the project page (`src/proj6.js`) makes status tiles open `pjDim` panels and figure tiles open `pjKp` pop-ups (value, progress, handover, margin, team — owner: pop-up, not a jump to the tab); margin figures (`pjMarginHtml`, same calculation as Cost control) only for `canSee('cost')`, also as the first card of Contract & billing; module screens (`src/tiles6.js`) map tile labels to a tab, a card or a page in `TL_MAP` (decorated after each render through `erpPost`). A tile whose target is not on the screen for that user stays plain. When you add a tile, add its line to `TL_MAP`.
- **Looks:** **Modern** is the default (`body.erp.mod`; owner's UI samples of 6 Dec 2026; its own colours, light and dark; CSS in the last style block of `src/head.html`). **Professional (ERP)** (`body.erp`) and **Colourful** stay selectable in Settings → Appearance (`pm-look`: `mod` / `erp` / `classic`). Modern builds on the ERP chrome, so code that checks `body.erp` covers both. Modern has its own colour schemes (`body.mpal-<name>`, `MPALS` in `src/theme.js`, per browser in `pm-palette-mod`, default Terracotta = no class, light mode only; includes Midnight navy `#0F172A`). Modern in dark mode uses slate navy `#0F172A` (own block after the colour schemes in `src/head.html`).
- **Light or dark:** Settings → Appearance → Follow device (default) / Light / Dark (`pm-theme`, `modeGet/modeApply` in `src/theme.js`), set as `<html data-theme>`; every dark rule must exist twice — under `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) …}` and as `:root[data-theme="dark"] …` — and every light-only rule under `:root:not([data-theme="dark"])` plus `:root[data-theme="light"]`. "Follow device" never removes a `data-theme` the host page (claude.ai) set.
- **Colour schemes** of the Professional look (not used by Modern): `body.pal-<name>` (`PALS` in `src/theme.js`, CSS after the dark `body.erp` rules in `src/head.html`, light mode only; default `stone`, per browser in `pm-palette`). Use the colour variables (`--accent`, `--surface`, `--shell`, `--shell-box` …), never fixed colours, so every scheme and dark mode follow.
- **Desktop must stay pixel-identical** when you change phone or tablet styles — compare screenshots before and after (at 1536 and 1920 px).
- **Screen-only state is not shared:** keys of `S` ending in `Tab`, `Q`, `Sel`, `Open`, `Mode`, `View`, `From`, `To`, `Date`, `Month`, `Week` (and the list `UI_KEYS` in `sync.js`) stay on each person's computer. Name new screen-only keys accordingly; name shared data otherwise.
- **Buttons inside a `<form>` must have `type="button"`** unless they submit — otherwise they close the pop-up.
- **Focused screens** (`src/focus5.js`, pilot for `FOCUS_ROLES` = Site Engineer): a page starts with `focWait(items)` ("Waiting for you", one button per item), keeps the working list in view and folds the rest with `focReshape` / `focFoldHtml` (open state in the screen-only key `S.foldOpen`). A message raised while a pop-up form is submitted and refused stays at the top of that form (`.formerr`). Add other roles by extending `FOCUS_ROLES` and their own waiting items — never change what other roles see without the owner's approval.
- Excel downloads use the built-in writer in `src/xlsxw.js` (works without internet).
- AI features call `aiSampler()` (`src/aisrv.js`): Claude inside claude.ai, otherwise the server's `/api/ai` (needs `ANTHROPIC_API_KEY` on Railway), otherwise built-in rules.

## Rules that must not be broken

- **Passwords and secrets:** only salted hashes are stored (scrypt on the server, SHA-256 in the browser-only copy); never store, log, display or send a password or the API key. The owner asked for this explicitly.
- **`it.q0` (quoted quantity on a contract item) never changes.** `cumQ` uses it to turn WBS progress into contract units. Approved variations change `it.qty` / rate and create a new baseline version; `q0` stays as quoted.
- **Vardan Sales & CRM** follows the VB CRM and Sales SOP v1.2 (`src/crm.js`, `crm2.js`, `crm3.js`, loaded last; lists in DATA_MODEL.md). Only **realised** receipts count as paid (`rcReal`); a booking's payment plan comes from `planFor` (Vardan Tower B keeps `CLP`). It runs only for `INH` — keep Matri Globe untouched. Sign-in roles **Sales Manager** (whole team, approves CRM items, alerts) and **Sales Executive** (own leads) replaced "Sales / CRM" (owner decision, Dec 2026). The page is split into sections shown under "Sales & CRM" in the side menu (`SALES_SECS` in `src/crmdash.js`; owner, Dec 2026): Dashboard · Pre sales (Leads, Follow-ups, Visits, Units) · Post sales (Bookings, Demands, Collections) · Marketing (Brokers, Marketing) · Settings (Targets, Reports, Masters). It stays one route `#sales`; the section follows `S.salesTab`, so links that set a tab land in the right section; the menu item itself opens the Dashboard. The **Dashboard** (`src/crmdash.js`, after `crm3.js`) is for those two roles and the administrator: new leads by month, lead → booking (bookings made in the months ÷ new leads, owner's definition), cost per lead (approved spend ÷ new leads per source, no fixed target), source share, spend against budget, documents in process; Power BI-style click-to-filter kept on screen only. A Sales Executive sees only leads whose owner is their name and no spend figures.
- **Vardan money and files (Dec 2026, `src/crm4.js` after `crmdash.js`; owner's review of 10 Dec):** the **cost sheet is the single source**: C = A (agreed price + GST) + B (charges) = "Total payable" on the booking, the payment schedule, demands, ledger, ageing and statement. Paid-directly items (stamp duty, registration, DHC) use the actual amounts once the agreement is registered. Credits (approved reductions) are negative demands. A discount is a **percentage** (`b.disc`) — never derived from a typed price; up to `discLimit` (3 %) without the Director, above it the approved `crmdisc`. Receipts are recorded against a payment stage (`r.for`) and checked by `rcCheck`: cash per booking ≤ ₹1,99,999 (s.269ST), cheque/DD 6 digits + bank, NEFT 16, RTGS 22, IMPS/UPI 12, loan disbursement 12–22 characters; a UTR or cheque (per bank) is never used twice; no amount above the balance. Files (PDF / images, 10 MB) go to `POST /api/doc` with ref `bk:` / `ln:` / `cr:` (sales roles, Accounts, administrator; `cr:` files also the construction roles) or, in the browser-only copy, to IndexedDB. An approved **change request** (Director review of feasibility, cost, time) raises the demand or credit and a task for PM – Civil (verifier Project Planning Head) that shows its progress on the request. "Booking made by mistake" undoes a booking (MD directly, Sales Manager through the Director) until the agreement is registered.
- **Payment manner and cost sheet per project (owner, 12 Dec 2026; `src/crm5.js`):** Sales & CRM → Settings → Masters shows the chosen project's **payment manner** (Annexure-I stages: % or fixed, "including the booking amount", falls due at booking / agreement / WBS progress, RERA cap `cap`) and **cost sheet** (`S.crmCfg.csm[pid]`: GST %, floor rise, charges; read through `csmOf(pid)` in `crm2.js`). A plan that is built in, used by bookings or by another project is never changed in place — saving makes a new version (`<code>-PMn`) for that project. Bookings keep their plan (`b.plan`), charges (`b.chg`) and GST rate (`b.gstR`); a booking without stored charges uses the company default list. Annexure-I PDF (`annexPdf`) in the client's layout — the Prerna Bliss sample gives 68,00,000 → 77,42,500.
- **Client SOPs of 5 Dec 2026** are built in their own files, loaded last: stores `src/store5.js` (MG-SOP-MAT-001), DPR `src/dpr5.js`, safety `src/safety5.js` (MG-SOP-HSE-003), quality NCR `src/quality5.js` (MG-SOP-QA-002 R1), tasks `src/tasks5.js` (Late-Stage Task SOP; `t.st` is the SOP status, `t.status` keeps the old four values in step — set it through `tSet`), rate master per enquiry `src/rset5.js`. Assumptions still to confirm are listed in PROJECT_INTRO.md section 9.
- **Purchase chain** (`src/proc6.js`, loaded before `focus5.js`): approved indent → RFQ to vendors of that trade → quotes (rate, discount, freight, GST, delivery, validity) → comparative ranked by delivered cost with GST → approval (MD above `S.doa.contractMD`, otherwise `S.doa.csAppr`, default MD) → PO goes straight to the vendor (PDF, "Mark sent") → GRN. Below `S.doa.compStmt` (₹25,000) a Direct PO on one quote is allowed if `S.doa.oneQuote` is not '0'. Only `PM – Commercial` and `MD` buy (`BUY_ROLES`); the purchase rules in Settings are MD-only. Owner decisions of 6 Dec 2026 — ask before changing them.
- **`S.vos` belongs to the D-37 Commercial Variation Register** (from change requests). Quantity variations raised from billing live in **`S.qvars`** (ids `QV/<code>/NN`, approval kind `qv`). Don't mix them.
- **Deleting a project** moves it and every record carrying its `pid` (plus its bookings' demands and receipts) into `S.projBin` so the MD can restore it (`src/projadm.js`). New per-project collections are covered automatically if their records carry `pid` or the object is keyed by the project id. New project ids come from `projNextId()` — never `'P' + (S.projects.length + 1)`.
- **Locked baselines** change only through a revision (new version with history), never in place.
- Quotation discounts (item % and overall %) are editable only before the quotation is sent for approval.
- Keep both accounts working (`EPC` and `INH`) and keep the phone layout working (the app is installed on phones).
- Don't break offline/local mode: the page must still work when opened without the server.

## Working with the owner

- The owner is not a programmer. Explain results in plain business language (what changed on which screen), not code.
- Issues usually arrive as screenshots or short descriptions from site/office users. Reproduce in a browser before fixing, then verify the fix the same way.
- Approval chains, thresholds and document numbers come from the client's SOPs (see PROJECT_INTRO.md) — ask before changing any of them.
