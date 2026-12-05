# Project introduction and history

This file is for anyone (person or Claude Code) picking up this project for the first time. It explains what the product is, who it is for, how it is put together, what has been built so far and why, and what is still open. Working rules for code changes are in **CLAUDE.md**; database and hosting setup is in **BACKEND_SETUP.md**; every data collection is described in **DATA_MODEL.md**.

Last updated: 3 December 2026.

---

## 1. The product in one paragraph

**Project Management** is construction project management software that runs as an installable web app (phone, tablet, desktop). It follows the SOP manuals of two related companies and covers the whole life of a project: client enquiry and BOQ check, rate analysis and estimate, quotation with approval and revisions, contract baseline, WBS and schedule, daily progress reports (DPR) from site, verification and measurement book, RA billing to the client, subcontractor bills, procurement and stores, labour, quality, safety, cost control, accounts (Tally export), handover and defect liability, plus daily/weekly/monthly reports, an SOP library, a help desk and an AI assistant.

## 2. Who it is for and how it is sold

- **Built by:** Infinity Management Consultants (IMC Global / InfinityLab), a consulting firm in Nagpur.
- **First users (the two accounts in the app):**
  - **Matri Globe Turnkey** — EPC / turnkey contractor. Account code `EPC`. Most commercial features (quotation, RA billing, variations) are driven by their SOPs.
  - **Vardan Buildcon** — developer (in-house projects). Account code `INH`. Adds sales & CRM (units, bookings, demand letters, RERA 70% account).
- **How IMC plans to sell it:** not as software alone but as a consultancy program — the platform plus implementation hand-holding and business-process setup with proper checks and balances, because implementation is where builders struggle. Pitched to builders (e.g. at BNI). IMC has also been exploring the UAE market.
- The original idea was to show a demo and later rebuild in Base44; that was superseded — the app itself now runs in production on Railway with a shared PostgreSQL database.

## 3. Where everything lives

| What | Where |
|---|---|
| Source code | GitHub `MohsinKhan04/construction_management-1`, branch `main` |
| Live app | Railway service deployed automatically from `main` (the Railway URL is in the Railway dashboard) |
| Database | Neon PostgreSQL, connected through `DATABASE_URL` on Railway |
| Claude artifact (demo copy) | https://claude.ai/artifact/P7KGk4XgWeCyKRvsBoNQPX — private to the owner's claude.ai account; built from `artifact/project-management.html`; data stays in each viewer's browser |
| Earlier development chat | claude.ai chat "Construction project management software" (https://claude.ai/chat/96f9b13b-1e3d-42ff-b43e-fa6e930e17de) |

### Signing in

- **Live app (Railway):** the first administrator is `admin`, with the first-time password set in Railway's `ADMIN_INITIAL_PASSWORD` variable; it must be changed at first sign-in. After that the administrator issues each person their own temporary password in **Masters → Users**.
- **Artifact / local file without a server:** user `admin`, first-time password `Welcome@2026`, which must be changed at first sign-in. Each browser keeps its own copy of the data.
- Passwords are stored only as salted hashes (scrypt on the server). See "How passwords and data are protected" in BACKEND_SETUP.md.

## 4. Roles

MD (sees everything; can view the app as any role), Project Planning Head, PM – Commercial, PM – Civil, PMC, Site Engineer, Quality Engineer, Safety Officer, Billing Engineer, Accounts, Sales / CRM. Each role has default modules (`ROLE_DEF` in `src/admin.js`); the MD can give a user a custom module list. A signed-in user other than the MD is locked to their own role.

## 5. Module map (left menu)

| Group | Modules |
|---|---|
| Overview | Dashboard, Attendance & GPS punch-in, Status board, Approvals, Alerts & escalations, Activity log |
| Planning | Projects, Pre-construction (enquiry, BOQ check, discrepancies, rate analysis, quotation), Rate analysis library, WBS templates, Project WBS, Task manager, RACI matrix, Schedule & look-ahead (resources, S-curve) |
| Site execution | Daily site diary (DPR), Verification & MB, Labour (timesheets, wages), Quality (NCR), Safety, Changes / RFIs / submittals, Equipment & machinery |
| Procurement | Procurement & stores (indent, RFQ, comparative, PO, GRN, issues, stock, vendors) |
| Commercial | Cost control, Billing & collections (RA bills, baseline, subcontractor bills, reports, variations), Sales & CRM (Vardan), Accounts & Tally |
| Close-out | Handover & DLP |
| Reporting | Reports (daily, weekly, MIS), Report builder |
| Knowledge | SOP library, Document register, File library, Support & issues |
| Admin | Masters (users, roles, rates, delegation of authority), Settings |

Document numbers such as D-01 … D-46, S-01 … S-09 and SOP-BIL-001 refer to the clients' SOP manual formats; they are shown beside each module.

## 6. Key workflows and business rules

These come from the clients' SOPs and from decisions made with the owner. Ask before changing any of them.

**Delegation of authority** (`DOA_DEFAULT` in `src/data.js`, editable in Masters → Delegation of Authority): quotation margin below 12% → MD; contract / work order award above ₹25 L → MD; contractor RA bill payment above ₹10 L → MD; variation above ₹5 L → MD; orders above ₹25,000 need a comparative of 3 quotes; indent over BOQ balance tolerance 10%; retention 5%; TDS 1%; advance recovery 10%. The SOP manual marks all of these as **placeholders** to be replaced with the company's real values before go-live.

**Enquiry → quotation → project**
- Client BOQ is uploaded (Excel), checked item by item, with discrepancies listed (rate not filled, no analysis, unit differs, quantity missing, differs from master, level not set) and queries raised to the client.
- Each item gets a rate analysis (material with wastage, labour with lifting, shuttering divided by rotations, sub-contract). Rates come from the **basic rates master**, which can be set **per project**; the rate library shows **rate trends** across projects and time.
- **Formwork (shuttering) quantity per m³** is calculated from the member type — footing, PCC, raft, rectangular column, round column, beam, ground beam, slab (with/without edge), grid slab, wall — and the formula is shown with the numbers. If the saved quantity differs by more than 0.5% the screen flags it with a one-click fix.
- Quotation: item-wise discount % and overall discount % can be set **before** sending for approval; locked after. Approval goes to the Project Planning Head, or to the MD when the net margin is below the DOA minimum. Each revision (R0, R1, …) is frozen as a snapshot; a comparison table shows value, cost, profit and margin against the previous revision and R0, plus item-by-item comparison between any two revisions.
- Rate approval, quotation and project creation are blocked while any item is unpriced. A won quotation creates the project with its WBS, schedule activities, budget, material master and consumption norms.

**Site execution**
- DPR: Site Engineer fills progress against the project's WBS, materials (from the rate analysis), labour, and material receipts against open POs (which post GRNs). Issues are capped to store stock. The DPR goes to **PM – Civil for approval** (approve / return with remarks / resubmit) and downloads as PDF. DPRs older than 48 hours lock until PM – Civil unlocks them.
- Verification & MB: PM – Civil verifies, verifies with change or rejects each DPR line; verified quantities form the Measurement Book.

**RA billing (SOP-BIL-001, WBS-linked)**
- Contract baseline is validated and locked by the MD; any change is a revision (new version with history); bills record the baseline version they used.
- RA bill quantities come only from verified MB quantities (this bill = cumulative verified − previous). Approval chain: **Billing Engineer prepares → PM – Civil checks → PM – Commercial checks → client certifies line-wise → payment.**
- The bill shows contract qty, up to previous, this bill, up to date and **balance qty** (over-billing in red), with retention, advance and other recoveries.
- Per item: billing by quantity or milestone %; overrun tolerance (within → billed and flagged; beyond → held as "awaiting variation"); work under an open NCR is held until the NCR is closed; verified lines can be reversed with a reason.
- **Quantity variations** (Billing → Variations): quoted vs executed for every item; raise a VO → manager approval (**Project Planning Head up to ₹5 L, MD above** — confirmed by the owner on 3 Dec 2026) → client decision with reference → BOQ quantity/rate revised as a **new baseline version** → contract value and project variations updated; Excel summary in quantity and amount. Scope variations from the D-37 Commercial Variation Register (change requests) are shown alongside.
- Subcontractor bills are built from PM-verified MB quantities at work-order rates with retention, TDS 194C, labour cess, material and advance recovery.
- Billing reports: work done vs billed, billed vs certified, billed vs cost, verification ageing, receivables & retention, physical vs financial progress — each to Excel.

**Other**
- Attendance: GPS punch-in checked against the site radius; off-site punches flagged to the manager.
- Support & issues: every user raises and follows their own issues (with screenshots); the admin sees all, with recurring-issue analysis.
- AI assistant: answers from the SOPs, software guide and live project data. Inside claude.ai it uses Claude directly; on Railway it needs `ANTHROPIC_API_KEY` set on the server (key stays on the server, daily limit per user); without it, built-in search and rules are used.

## 7. How it is built (short version — details in CLAUDE.md)

- Plain browser JavaScript split across `src/*.js`, joined by `src/build.py` into one `index.html`. No framework, no npm build. Later files extend earlier ones by overriding functions, so file order matters.
- All data is one object `S`. In the browser it is kept in `localStorage`; with the server it is synced record by record (`src/sync.js` ↔ `server/server.js`, merge rules in `server/merge.js`). Screen-only keys (tabs, filters, selections) stay on each person's computer.
- Server: Node (no framework) + PostgreSQL. Sign-in with scrypt-hashed passwords, HttpOnly sessions, CSRF header check (`X-PM`), optional lock-out (`LOCK_MINUTES`), change/activity/auth logs, attachments table, `/api/ai` proxy.
- Railway variables: `DATABASE_URL`, `ADMIN_INITIAL_PASSWORD`, optional `ANTHROPIC_API_KEY`, `AI_MODEL`, `AI_DAILY_LIMIT`, `SESSION_HOURS`, `LOCK_MINUTES`, `LOCK_FAILS`, `PG_POOL_MAX`.

## 8. History of the work

All of the work so far was done with Claude in a claude.ai chat (it was meant to be done in Claude Code; the team started it in a chat by mistake). Claude built and tested the code in its own workspace, and the owner's team deployed it by unzipping Claude's zip into VS Code and pushing to GitHub — the commits named `version_04` … `version_12` are those pushes. From 2 December 2026 Claude could push to GitHub directly. Development now moves to Claude Code working on this repository.

| Date (2026) | What was done |
|---|---|
| Nov (first weeks) | First demo built as a Claude artifact from the Vardan Buildcon and Matri Globe SOP manuals: two accounts, roles, projects, WBS, DPR, approvals, procurement, quality, safety, billing, reports, SOP library. |
| 28 Nov | Mobile layout (tables as cards, compact views); tabbed project page; BOQ vs drawing check with trade take-off and client queries; **RA billing per SOP-BIL-001** in three phases (verification & MB, approval chain, baseline/milestones/tolerance/NCR hold/reversals/48 h lock, billing reports, subcontractor bills); detailed SOP pages and the Ask assistant; extra modules (resources & S-curve, submittals, file library, vendors & RFQs, equipment, timesheets, Vardan sales CRM, Tally export, report builder); professional ERP look; **sign-in with user ID and password**, role lock, per-user modules, GPS punch-in; end-to-end fixes from enquiry to handover. |
| 29–30 Nov | Source put in this repository; local setup notes. **Shared database**: Node server for Neon PostgreSQL with hashed passwords, sessions, sync and server logs. Per-person screen state; individual temporary passwords; no lock-out wait by default. **Support & issues** module with image attachments and admin analysis. |
| 1 Dec | Pre-construction rework: BOQ-only upload, basic rates master, discrepancies tab, sheet pop-up, shuttering rotations, built-in Excel writer. DPR rework: rows from the quotation WBS, materials from the rate analysis, GRNs against open POs, **PM – Civil approval and PDF**. **Project-wise rate library and rate trends.** Fix for blank bands when scrolling and other phone layout fixes. |
| 2 Dec | **AI through the company server** (`/api/ai`). Pop-up fix (buttons inside forms no longer close them). **Formwork formulas by member type; quotation item/overall discounts and revision comparison; RA bill balance qty; quantity variations with manager and client approval and BOQ revision.** |
| 3 Dec | CLAUDE.md, this file and `tools/smoke.js` added for the move to Claude Code. **Live app safety:** no "Reset demo data" or Import on the company server; a phone that cannot reach the server shows "No connection" instead of the browser-only sign-in (which would have opened its cached company data). **Real date** on the live app (reports follow the calendar). **Phone pass over every screen:** compact DPR form (half the length, completed elements folded), Gantt fits the screen, nothing wider than the screen, finger-sized buttons, no text under 11 px, no zoom-in on fields, number pads for quantities, Ask and Alerts in the header, tab bar hides while typing, share sheet for files on iPhone, phones turned sideways. **Faster loading:** the app and data are compressed (1.8 MB → about 0.4 MB on first open, nothing re-downloaded when unchanged) and on a weak network the saved copy opens after 3.5 s. **Tablets and laptops:** the top bar fits at every width (sign-out and punch-in were cut off below 1366 px); on screens 821–1099 px wide the side menu slides out from ☰ so pages get the full width; side-by-side panels stack and six summary tiles sit in two rows below 1200 px; the chat panel overlays instead of squeezing the page below 1360 px; finger-sized controls on touch tablets; pop-ups keep the title and Submit bar in view and scroll only the form; opening a menu section no longer closes the slide-out menu (phones too). **Quantity variations up to ₹5 L now go to the Project Planning Head** (owner's decision; MD above ₹5 L as before); variations already waiting with PM – Civil move to the Project Planning Head. **Document numbers follow the financial year** (owner's decision): from 1 April each year new enquiries, quotations, purchase orders and project codes take the new year and start again at 001 (ENQ/27-28/001, Q-27-001-R0, PO/27/0001, MG-2701); existing numbers never change; a quotation keeps its enquiry's year. **Dates stamped 16 Nov 2026** (records made on the live app before the real date was switched on): the administrator can correct them from **Settings → Dates stamped 16 Nov 2026** — Check shows every change, Apply makes it, Undo puts it back. The server works out each real day from when the change reached it (rules at the top of `server/datefix.js`); sample records and the first data are left alone; what cannot be dated with confidence is listed, not guessed. A DPR edited after its date was corrected keeps its number (no second report for the day). **Full backup and restore:** **Settings → Full backup** downloads one file with everything on the server (lists, users without passwords, support images, logs, date-correction history); the empty-database screen has **Load from a backup or export file** (administrator), which shows what is in the file before loading, adds images and logs in parts with progress, and can carry on after a dropped connection. A browser that still holds old data can no longer save into an empty database. |
| 4 Dec | **Vardan Sales & CRM rebuilt from the VB CRM and Sales SOP v1.2** (Vardan only; Matri Globe untouched). Twelve tabs on the Sales & CRM page. **Leads:** every lead gets an owner in turn among pre-sales, a first call due within 2 hours, a full history; a known mobile number becomes a repeat enquiry instead of a second lead; 9-stage pipeline board; Lost after a site visit needs the manager's approval; lost leads can be revived. **Follow-ups** (customer-requested and self-set; overdue and rescheduled 3+ times are flagged) and **Visits to be done** (one planned visit per lead, confirm, report, no-show, reschedule). **Units:** 72-hour hold for a lead, landowner flats "Not for Sale", sale deed and possession shown. **Won → booking:** checks the application form, booking amount (≤ 10% per RERA), cash limit, discount above 3% needs the Director; creates the booking, customer id, demands and charges. **Post sales file** per booking in five stages with the SOP document checklists, loan steps, cost sheet, allotment letter, agreement, no-dues, sale deed and possession; change, name-transfer and cancellation requests go to the Director. **Payments:** receipts are recorded by Accounts only, cheques stay provisional until cleared (bounce and reversal supported), money settles the oldest due demand first, each customer has a statement with ageing (0–30 … >180 days), demand and statement PDFs, collection follow-ups. **Payment plans:** the Prerna Bliss plan from the SOP for new projects; Vardan Tower B keeps its existing plan. **Marketing** budget vs actual by category with cost per lead / visit / booking, spend over budget goes to the Director; **Targets** with day-wise target vs actual, back-calculation from units, daily commitment and leaderboard (Director approves); **Reports** (calls, funnel, source, lost reasons, collection status) with Excel download; **Masters** (sources, lost reasons, team, documents, charges, holidays, settings, payment plans) editable by the MD. Checked against the SOP's worked examples (Flat 602: ₹12.20 L overdue, 64.1% collected; December target: 26 working days). |
| 5 Dec | **Create project with this WBS works again** — it had stopped working on 3 Dec (a slip in the financial-year numbering change); no data was affected, and the smoke test now presses this button (create → edit → delete → restore a project) so it cannot break unnoticed again. **Edit and delete a project:** the MD and the Project Planning Head can edit a project's name, short name, client, location, scope, dates, PM and site engineer (code and value never change; every change is logged); the MD can delete a project after typing its code and a reason — the project and all its records move to **Projects → Deleted projects**, from where the MD can restore it exactly as it was; a won enquiry is unlinked so the project can be created again; a deleted project's number and code are never reused. **Number fields** have no up/down arrows any more, and the mouse wheel no longer changes a number while the cursor is in it (it used to change quantities silently). |

Outside the code, the chat also produced sales material for IMC: a pitch for selling the software as a consultancy program, a comparison with the UAE market, a list of other target countries (including Europe), and customer personas. Those live in the chat, not in this repository.

## 9. Open items and things to know

- **Formwork library quantities to check:** item **L09 (lintel)** holds 9.36 m²/m³, the formula gives 13.70; item **L17 (grade beam)** holds 7.33, the formula gives 5.33. Use the "Use … for formwork qty" button on each after the owner confirms.
- The AI assistant on Railway works only after `ANTHROPIC_API_KEY` is set there (see BACKEND_SETUP.md, "Turning on the AI assistant").
- `test/api.test.js`, `test/lock.test.js`, `test/ai.test.js`, `test/datefix-api.test.js` and `test/backup.test.js` each need a fresh empty PostgreSQL database; `test/merge.test.js`, `test/datefix.test.js` and `tools/smoke.js` run anywhere.
- The Claude artifact does not update from GitHub. To refresh it, publish `artifact/project-management.html` again from a claude.ai session (or treat the Railway app as the real product and the artifact as a demo).
- Offered but not done: updating the SOP manual text to describe the newest screens (discounts, revision comparison, variations, formwork panel).
- Records created on the live app before 3 Dec 2026 were stamped with the demo date (16 Nov 2026), because the app's date was fixed until then. The correction tool is in Settings (administrator, company server only); it has to be run once by the administrator on the live app. Anything it lists under "Left as they are" needs a look by hand.
- **Backups:** Neon keeps its own history; the administrator's own copy is **Settings → Full backup** (steps for restoring in BACKEND_SETUP.md, "Backups"). Drawings and PDFs uploaded under Files are still kept only in the browser where they were uploaded and are not in any backup.
- Offered but not chosen yet: on the company server, **Export all data (JSON)** first adds the app's sample records for modules nobody has opened yet (equipment, vendors, timesheets, sales…), and those then get saved to the shared database; and Export is open to every role that sees Settings, not only the administrator.
- **Sales & CRM (Vardan) — decisions left open by SOP section 13.3** are now settings in Sales & CRM → Masters, set to the SOP's suggested values until the client decides: days to pay (15), interest on late payment (0%), cash limit (₹1,99,999), hold period (72 h), "could not reach" rule (5 tries in 10 days), discount limit (3%), weekly off (Tuesday), cost-per-lead target (₹250). Also to confirm with the client: money settles the oldest due demand first (an instalment's GST counted with it); spend categories map to lead sources (CME → Reference, Brokerage → Broker); targets are approved by the Director; manager approvals go to the Sales / CRM role (there is no separate Sales Manager login).
- **Sales & CRM not built yet:** uploading document files (documents are marked received / verified with a reference only); links to Facebook, property portals, WhatsApp, telephony or Tally; changing a single day's target by hand; a campaign master; the project sales-plan tracker. The 2-hour first-call rule counts plain hours, not working hours.
- The live app keeps working data on each phone between visits (for speed); signing out clears it. Without the server the app does not open company data at all (no offline data entry yet).
