# Project Management — data model for the shared database

The app currently keeps all data in each browser's `localStorage` under the key `siteledger-demo-v9`, as one JSON object `S`. **Settings → Data for the shared database → Export all data (JSON)** downloads that object as `{ format, version, exported, by, data }`. Each collection below becomes one table (or document collection) in the shared database.

With the company server, **Settings → Full backup** (administrator) downloads `{ format: "project-management-backup", version: 1, created, by, data: { <collection>: … }, users: [ … no passwords … ], attachments: [ { id, owner_id, ticket_id, name, mime, size, created_at, data (base64) } ], logs: { change, activity, auth, datefix }, counts, complete: true }`. Both files can be loaded into an empty database from the first-load screen ("Load from a backup or export file").

**Conventions**

- Every list record has an `id` string, which is the primary key. Exceptions: `drawings` uses `no` + `pid`; `units` uses `no` + `pid`; `ts` uses `wid` + `date`.
- `pid` is the project id (`P1`, `P2`…) and points to `projects.id`.
- `ent` is the account: `EPC` = Matri Globe Turnkey, `INH` = Vardan Buildcon. A project's account is `projects.ent`.
- Dates are `YYYY-MM-DD` strings. Timestamps are `YYYY-MM-DD HH:MM` in local time (IST).
- Amounts are in rupees as plain numbers.
- "By project → list" means an object keyed by `pid` whose values are lists. It should become a table with a `pid` column.

## Core

**Settings kept per company (22 Dec 2026, `src/entcfg.js`).** `doa`, `roleAcc`, `wbsT`, `raciT`, `clMaster`, `taskCfg`, `rateP`, `rateLib`, `rateMaster` and `vendors` are stored once per company as `<name>_<company code>` (`doa_EPC`, `doa_INH`, `vendors_INH` …). In the browser `S.doa` etc. read and write the copy of the open company (`S.ent`); `entGet(name, ent)` reads another company's. The old shared collections (`doa`, `roleAcc` …) stay on the server untouched and are no longer synced: on the first load after the update each company got an exact copy of them. `doa_*` and `roleAcc_*` are administrator-only on the server, like `doa` / `roleAcc`. The tables below describe the fields of each copy.

| Collection | Holds | Key fields |
|---|---|---|
| `projects` | Projects of both accounts | id, code, name, short, ent, client, loc, scope, value, vars, stage (0–9), start, end, fend (forecast end), plan, act (%), pm, se, margin, retentionPct; Vardan projects set up from Sales & CRM also carry rera, ptype, rateOn (carpet / sba), from ('Sales & CRM'), at, by; *22 Dec 2026 (`src/ux23.js`):* direct {at, by} — made as a direct project (order in hand) from the MD's short form, not from an enquiry; margin null (no costing) |
| `projBin` | **New.** Deleted projects (MD can restore; `src/projadm.js`) | id DEL-<pid>-<date><time>, pid, code, name, short, ent, at, by, why, proj (the project record), enq[] (enquiries that were linked), sum[[label, count]], data {collection: {arr: [records]} or {key: value}} — every record with that pid, every object keyed by it, and the demands / receipts of its bookings. The activity log is never moved. A project id or code in here is never given to a new project |
| `users` | Sign-ins (one per person) | id, login (user ID), name, email, phone, role, ents[], scope (all / loc / proj), locs[], pids[], mods[] (modules for this user), active, mustChange, lastLogin. **On the server this is its own table; the password is kept only as an scrypt hash (`pw_hash`) and is never sent to the browser.** In the offline copy only, a local SHA-256 hash is kept in this browser. |
| `roleAcc` | Modules each role may open | role → [module keys] |
| `approvals` | One workflow table for every approval | id, kind (cr, indent, pour, rates, quote, boqfinal, rabill, baseline, cbill, cs, vendor, resched, rebase…), ref (record it approves), pid, t (title), amt, role (approver), rule, from, on, at, due, status (Pending / Approved / Returned), by, decAt, remark |
| `audit` | Activity log | t, who, what, pid, type |
| `doa` | Delegation of Authority thresholds | minMargin, contractMD, raBillMD, variationMD, compStmt (single-quote limit, ₹25,000), oneQuote ('0' = PO on one quote not allowed), csAppr (comparative approver up to contractMD: MD / Project Planning Head / PM – Commercial; above it always MD), indentTol, scheduleSlipMD, stockTol, retention, tds, advRecovery; okAt / okBy (14 Dec 2026, `src/ux14.js`: date and name when the MD confirmed the limits in Setup › Approval rules — only shown, nothing reads it); planning and budget (22 Dec 2026, `src/plan25.js` / `src/bud25.js`, MD only, Setup › Approval rules): riskDays ("At risk" when the forecast at the current pace is more than this many days after the baseline finish, default 3), budOver (overrun alert above this %, default 5), budPct (budget of a line without a rate analysis, % of its value, default 88), budPrep (who prepares a budget revision, default Project Planning Head), budAppr (who approves it, default MD) |
| `settings` | Company letterhead and quotation format per account | ent → company, address, gstin, logo, terms, poTerms (terms printed on the PO)… |
| `team` | Named people per project role | pid → {PPH, PMCOM, PMCIV, SE, …} |

## Pre-construction and contract

| Collection | Holds | Key fields |
|---|---|---|
| `enquiries` | Enquiry workspace | id, client, work, value, stg (0–8), status, items[] (BOQ lines with drawing qty, check, rate analysis), docs[], queries[], mails[], quote versions, log[]; **rate master of the enquiry:** prates {basic rate id → {rate, note, at, by}} (blank = company master), rmSrc {v (own / M / E:<enquiry id> / B), name, at, by, edited} = the rate master last assigned in Rate analysis, prBak {at, by, name, rates} = the rates before that (for Undo) |
| `rateLib`, `rateP` | Rate analysis library and default parameters | code, name, unit, analysis {mat[], lab[], oth[] (d, u, q, r, gst, form = shuttering, m = basic rate code), w (wastage % on material excluding shuttering), stg, lift (% on labour), pf, adm, profit, level, rot (shuttering rotations)}; rateP and each enquiry's rp: wastage, pf, profit, liftPer, step, rot |
| `rateMaster` | Basic rates master — entered once, used by auto-assign | id (BRxx material, BLxx labour, BSxx sub-contract), cat, name, unit, rate, gst (rate includes GST), kw (keywords), direct (item becomes its own analysis), pair (fixing labour id) |
| `contracts` | Contract BOQ baseline per project | pid → quoteNo, value, items[] (no, desc, unit, qty, rate, wbs, method, tol, ms[]), gst, retention, tds, mobAdv, base {v, locked, hist[]} |

## Planning

| Collection | Holds | Key fields |
|---|---|---|
| `wbsT` | WBS templates | id, name, type, els[] (c, n, lvl, w, sd, days), days |
| `wbs` | Project WBS | pid → els[] (c, n, lvl, w, qty, unit, ps, pe, days, rev…), start, end |
| `wbsLog` | WBS and timeline changes | at, pid, c, type, what, by, reason |
| `acts` | Schedule activities | pid → [id, n, loc, bs, bf (baseline), as, af (actual / forecast), pc, crit, ms] |
| `actRes` | **New.** Resource and cost loading per activity | pid → actId → {lab (crew/day), eq, cost} |
| `lookahead`, `raci`, `raciT` | Look-ahead, RACI | per screen |
| `tasks` | Task manager (Late-Stage Task SOP, `src/tasks5.js`) | id (TSK-NNN), pid, t, who (role key of the assignee), due, prio, status (legacy: Open / In progress / Blocked / Done — kept in step), **st** (Draft, Pending Approval, Returned, Assigned, Accepted, In Progress, On Hold, Pending Verification, Reopened, Closed, Cancelled), cat, desc, ver (verifier role), byK (assigner role), watch[], start, loc, disc, src, wbs, cost, costEst, costAct, sch, schD, cp, delayAct, prop (proposed new WBS node), urgent, urgAt, phase, phWhy, att[] (stage, name, type, data, at, by), prog, hold, extReq, reReq, decl, comp, rework, parent, apK, edits[] (at, by, changes [field, old, new]), editAt, editBy, post, log[] |
| `taskCfg` | Task categories and limits (MD, Tasks → Settings) | cats[] (n, cr/crD, co/coD, ve/veD: M / O / -, ap, qe), sla {map, ap, acc, ver} hours, thr (₹ for MD approval), rework |

## Site execution

| Collection | Holds | Key fields |
|---|---|---|
| `dprs` | Daily progress reports | id, pid, date, acts[] (a, n, wbs, u, plan, act, vs = verification status, q0, over + reason when above the WBS scope), lab[] (t, c, plan, pres), mats[], iss[] (material issue slips), photos / imgs[] (each with its remark), hind, hindRows[] (h, to = person escalated to), tom[] (plan for tomorrow per WBS element), tomorrow, tomNote, noTom, noRcv, noIss, tests, testIds[], qnote, safety, incIds[], noInc, safRep, status, sub |
| `hindrances` | Hindrance register (D-10) | id, pid, h, party, act, from, to |
| `checklists`, `clMaster` | Quality checklists (D-25/26) | per register |
| `tests` | Tests (D-27, `src/quality5.js`) | id (T-<code>-NNN), pid, date, at, by, type, mat, loc, wbs, sid, lab, sup, rep (report file), reps[] (k = Cast / Result / 7-day / 28-day), req, res, pass, resOn, r7, r7On, due7, r28, r28On, due28, ncr (auto-raised NCR) |
| `ncrs` | NCRs per MG-SOP-QA-002 R1 (D-28) | id (NCR/<code>/<nnn>), pid, wbs, d, sev (Minor / Major / Critical), resp, closed, cost, **st** (8 statuses), cat, ref, rtype, imm, disp, capa {why[], cat, root, ca, pa, ownK, own, due, by, at, task (linked task id), accepted / returned}, after (photos), out (cost outcome), costs, pph (Project Planning Head review), hist[], att[] |
| `safety`, `permits` | Safety registers (S-01 to S-09) | per register |
| `incidents` | Site incident reports per MG-SOP-HSE-003 (`src/safety5.js`) | id (SIR/…), pid, date, dt, at, lvl (L1–L5), type, loc, wbs, act, ptw, d, persons[], who, wit, fa, stop, inf, cause, ca, closed, by, onTime, lateRep, imgs[], capa[], hist[] |
| `safDaily` | Daily safety report | id (SDR/<code>/<date>), pid, date, by, at, tbt, tbtTopic, tbtN, ppe, ptw, ptwC, walk, unsafe, notes, imgs[] |
| `crs`, `vos`, `rfis`, `drawings` | Changes, variations, RFIs, drawing register | drawings: no, pid, t, rev, gfc, tr, iss, ack, wd |
| `submittals` | **New.** Material / make / shop-drawing approvals | id, pid, type, item, spec, make, wbs, to, date, due, rev, status, hist[] (v, at, by, st, rm) |
| `equip` | **New.** Equipment register | id, pid, name, type, reg, own (Owned / Hired), vendor, rate, basis (hour / day / month), svcEvery, meter, lastSvc, status, fuel |
| `eqLog` | **New.** Daily equipment log | id, eid → equip.id, pid, date, open, close, hrs, idle, fuel, op, work, rm |
| `eqMaint` | **New.** Services and breakdowns | id, eid, pid, date, type, d, down (h), cost, status |
| `workers` | **New.** Worker register | id, pid, name, trade, con (contractor), rate (₹/day), uan, active |
| `ts` | **New.** Daily timesheet | wid → workers.id, date, st (P / A / H), hrs, ot |
| `compliance` | Contractor statutory compliance (S-10) | con, lic, pf, esi, reg, status |
| `snags`, `hfile`, `dlp` | Handover and DLP | per register |

## Procurement

| Collection | Holds | Key fields |
|---|---|---|
| `mm` | Material master per project | pid → [item, unit, rate, allow (wastage %), open, min, wbs, vendor] |
| `indents` | Indents (D-19) | id, pid, item, qty, unit, need, status, po |
| `rfqs` | **New.** Requests for quotation | id, pid, item, spec, qty, unit, need, due, vendors[], quotes {vendor: {rate, disc %, frt (freight per unit), gst %, days, terms, valid, at, by}}, status (Sent / Quotes in / Comparative raised / CS approved / PO raised), cs, po, ind, by |
| `rfqLists` | **New (14 Dec 2026, `src/proc7.js`).** Purchase list — one RFQ for several items to several vendors | id `RFQL/<code>/NN`, pid, date, due, vendors[], lines [{ind, item, spec, qty, unit, need}], quotes {vendor: {l {line no: {rate, disc, frt, gst, days}}, credit (days), lump (₹ freight for the whole consignment incl. GST), valid, note, at, by}}, status (Sent / Quotes in / Comparative raised / CS approved / PO raised), cmp {date, by, award {line no: vendor}, opt, reason, l1Tot, priceTot, valTot}, pos {vendor: base PO no.}, by. Approval kind `csl`. Its POs are one record per item (`PO/26/0871/1` …) with `grp` = the vendor's PO number and `lump` on the first line. Settings in `S.doa`: `credRate`, `lateRate`, `ratingW` |
| `cs` | Comparative statements (D-20) | id, pid, item, qty, unit, quotes [[vendor, delivered rate before GST, with GST]×3, ranked], det [[vendor, quote]] (full quotes), l1, rec, reason, appr, rfq, by. Approval kind `cs`, to the role from `csApprover` (`src/proc6.js`) |
| `pos` | Purchase orders (D-21) | id, pid, vendor, item, qty, unit, rate (delivered, before GST), ind, due, status; from `src/proc6.js` also gst, q {rate, disc, frt, days, terms}, spec, rfq, cs, by, sent (date sent to the vendor, '' = not yet), sentBy, direct (1 = single-quote PO below the limit); from `src/proc8.js` (22 Dec 2026) also status `Cancelled` / `Closed short`, qOrd (quantity first ordered, kept when a PO is closed short — qty becomes the quantity received — or cancelled — qty 0), rev (amendment number), chg [{n, kind amend / cancel / close, u, at, by, why, from {qty, rate, due}, to {…}, need (cancel: yes = buy again / no = close the indent), st Pending / Done / Returned, ap (approval id, kind `poc`), okBy, okAt}]. An amendment sets sent back to '' |
| `vbills` | **New (22 Dec 2026, `src/proc8.js`).** Vendor bills — the supplier's invoice against a PO and its GRNs (three-way match) | id `VB/<code>/NNN`, pid, vendor, po, item, unit, inv (invoice no., unique per vendor), invDate, grns[] (GRN ids it covers — a GRN is billed once), qty, rate, gst (%), oth (charges not in the PO), amt (before GST), gstAmt, tot, diffs[] (differences found: rate beyond `S.doa.vbTol` %, quantity ≠ accepted at site, GST % ≠ PO, other charges), why (reason, needed when it differs), due (invoice date + credit days from the PO terms, else `S.doa.vbCredit`), status `With approver` / `Approved — to pay` / `Paid` / `Returned`, ap (approval kind `vbill`, to `S.doa.vbAppr` or, when it differs, `S.doa.vbDiffAppr`; never the maker's own role), okBy, okAt, pays [{date, amt, mode, ref, by, at}], paidAt, by, at. Accounts & Tally books an approved bill as Purchase `PB/<id>` (with input CGST/SGST) instead of the GRN vouchers `PUR/<grn>` it covers, and each payment as `PAY/<id>/n` |
| `grns` | Goods receipts (D-22) per MG-SOP-MAT-001 | id, pid, po, sup, item, qc, qr, sd, acc; date, at, type (PO / without PO / NB = new item), ch, chd, inv, veh, gate, unit, qrcv, qrej, rejWhy, loc, by, ver, qcOk, sample, imgs[] (k = mat / bill); without PO: rate, why, reqBy, reg, wbs (approval kind `npo`) |
| `mis` | Material issue slips (T6) | id (MIS/<code>/<FY>/NNNN), pid, date, at, wbs, act, tt (issued to: Supervisor / Site Engineer / Contractor), to, wo, purp, ncr (rework for NCR), lines[] (item, u, qty, rate, over), by, signed, imgs[], why, status |
| `stock`, `recon`, `boqBal`, `physRatio` | Stock and reconciliation | per register |
| `vendors` | **New.** Vendor and subcontractor master | id, name, type, trades[], city, contact, phone, email, gst, docs {gst, pan, bank, lic}, status, since, review, rating {q, t, p, s}, notes |

## Billing, cost and accounts

| Collection | Holds | Key fields |
|---|---|---|
| `budget`, `fac` | Budget vs actual (D-03/04) | pid → [head, budget, committed, actual] |
| `lineBud` | **New (22 Dec 2026, `src/bud25.js`).** Locked budget per BOQ line, per project | pid → {v (version, R0 = first lock), at, by, src (`ra` rate analysis / `pct` % of value), lines {BOQ no: {b, m, l, o}} (budget; material / labour / other when from the rate analysis), hist [{v, tot, at, by, apBy, why}], pend (revision waiting: {lines {no: amount}, why, by, at, tot, to, ap (approval id)})}. Approval kind `budrev` (ref = pid). Lines added later by variations have no entry until a revision. |
| `raBills` | RA bills from verified quantities | id, pid, no, from, to, lines[] (i, qty, cq), status (Draft → With PM – Civil → With PM – Commercial → Submitted to client → Certified → Paid), log[] |
| `clientBills` | Client bills and collections (D-30/34) | id, pid, period, sub, amt, cert, certAmt, due, rec, recAmt |
| `subWO`, `contractorBills` | Subcontractor work orders and MB-based bills | id, pid, con, lines[], ded {ret, tds, cess, adv, mat}, status |
| `tallyMap` | **New.** Ledger name mapping to Tally | ledger → {as, grp} |
| `reports` | **New.** Saved report-builder definitions | id, name, ent, by, at, cfg {ds, cols[], pid, from, to, q, grp, sort, dir} |

Accounting vouchers are **not stored**. They are calculated from `clientBills`, `contractorBills`, `grns` + `pos`, `equip` + `eqLog`, `demands` and `receipts`, so keep those tables as the source.

## Sales & CRM (Vardan)

Built from the **VB CRM and Sales SOP v1.2** (code in `src/sales.js` — base — then `src/crm.js` leads, `src/crm2.js` post sales and payments, `src/crm3.js` marketing, targets, reports, masters and the page). Fields marked *new* were added for the SOP; old records without them still work (missing values are read as the old behaviour).

| Collection | Holds | Key fields |
|---|---|---|
| `units` | Unit inventory | pid → [no, *blk* (block / tower), floor, type, carpet, *sba* (super built-up area, sq ft), rate (₹ / sq ft of carpet, or of sba when the project's `rateOn` is `sba`), park (₹ parking charge, 0 = included), *parkT* (None / Covered / Open / Stilt / Basement / Two-wheeler), *parkN* (slots), facing, status (Available / Hold / Booked / Agreement / Registered / Sale Deed / Possession / Not for Sale / Not released), bid, *cs* (id of the cost sheet assigned to the unit from `crmCfg.csl[pid]`; missing = the project's standard cost sheet `crmCfg.csm[pid]`), *holdBy, holdLead, holdUntil* ('YYYY-MM-DD HH:MM', 72 h by default)] |
| `leads` | Lead pipeline (SOP 6) | id, date, name, phone, src, pid, need, budget, stage, next, owner, notes; *new:* at (time received), hist[] (stage history), reenq[] (repeat enquiries — a known mobile never makes a second lead), brange, alt, email, city, occ, purpose, qual, camp, broker, refBy, interest, closeDate, closeRem, revive, lostReason, lostNote, lostReq, wonOn, bid, nextT. Old stage names are read as new ones ('Site visit' → Visited, 'Booked' → Won) |
| `bookings` | Bookings and post sales (SOP 9) | id, pid, unit, cust, phone, email, date, value, agr, src, plan, loan; *new:* cid (customer id), list (list price), fund (Self / Loan), lead, owner, crm, apps[] (applicants), chg[] (charges as on the cost sheet), docs{'stage\|doc': {st, ref, by, at}}, pst (post-sales stages closed, 0–5), cs (cost sheet prep/check/final), loanT{L1..L7}, allot, ats, nodues, waive, deed, poss, cfu[] (collection follow-ups), cancel; *Dec 2026 (`src/crm4.js`):* disc (discount % on the list price — the price is `discPrice(list, disc)`; empty = no discount), discAp (approval id when above the limit), direct{charge name: amount actually paid to the Government at registration}, ats {no, stamp, fee, files[], at, by}, docs[k].files[], loanT[k].files[], gstR (GST rate % the booking was made on; missing = `S.salesCfg.gst`), chg[].pc / chg[].cap (rate and maximum of a %-based charge, for the Annexure-I wording), loanOff[] (loan offers: bank, date, off, amt, roi, tenure, fee, valid, st Received / Under review / Accepted / Rejected / Expired, rem, files[] — one Accepted at a time, which sets `loan`), allot.files[], gstAt ('deed' = GST falls due with the last stage, 'each' = with every instalment; copied from the plan when booked; missing = 'each', bookings made before 12 Dec 2026), csId (id of the unit's assigned cost sheet when booked, '' = standard; not to be confused with `cs`, the cost sheet approval), voided (booking undone because it was made by mistake; `cancel.undo` = 1). A file entry is {id, name, type, size} — `id` is the server's `/api/doc/<id>` on the company server, or an id starting with `L` kept in the browser (IndexedDB) in the browser-only copy |
| `demands` | Demand letters | id, bid, stage (index in the booking's payment plan; null for a charge), date, amt, gst, due; *new:* chg (charge name, for charge demands) |
| `receipts` | Customer receipts | id, bid, date, amt, mode, ref; *new:* st (Provisional / Realised / Bounced / Reversed — missing means realised), payer, head (Instalment / Charges), inst, alloc[{dm, amt}] (manual allocation), ovr, clr (clearing date), why, rev; *Dec 2026:* for (payment stage the receipt is paid against: `s<n>` plan stage, `c:<name>` company charge, `x:<demand id>` addition such as a change request — paid-directly items are never receipted by the company, empty = oldest due first), bk (1 = the booking-amount receipt), drawee (cheque / DD bank). Only realised receipts count as paid anywhere (sales, accounts) |
| `salesCfg` | GST %, RERA bank account, days to pay | gst, bank, due |
| `crmActs` | *New.* Calls and activities (T2) | id AC-n, lead, pid, at, by, type (Call / WhatsApp / Meeting …), out (outcome), conn (connected), rem |
| `crmFu` | *New.* Follow-ups (T13) | id FU-n, lead, pid, date, slot, time, type, purpose, src (Customer requested / Self-scheduled), owner, st (Open / Done / Cancelled), resch[] (each reschedule with reason), made, by |
| `crmVisits` | *New.* Site visits (T3, T14) | id SV-n, lead, pid, no, date, time, type, sp (sales person), people, pickup, units, rem, conf, st (Planned / Done / Missed / Cancelled), resch[], prev (lead stage before), act {date, by, with, units, interest, obj, fb, next, nextT} (visit report) |
| `crmBrokers` | *New.* Channel partners (T15) | id BR-n, name, firm, mobile, rera, office, area, meet, svisit, rate (brokerage %) |
| `crmSpend` | *New.* Marketing spend (7) | id MS-n, pid, cat, camp, date, vendor, inv, amt, gst, pay, st (Recorded / Pending approval / Returned), ver {by, at} (verified by accounts), by, at. Pending or returned spend is not counted |
| `crmBudget` | *New.* Monthly marketing budget | id MB-<pid>-<YYYY-MM>-<cat no>, pid, month, cat, amt |
| `crmTargets` | *New.* Sales targets (8) | id TG-n, user, pid (or All), from, to, t{leads, calls, qual, visits, neg, units, value, coll}, split (Even / Weighted), st (Draft / Pending approval / Approved), rev, prev (target it revises), ap |
| `crmCommit` | *New.* Daily commitment | id CM-<user>-<date>, user, date, and one number per measure (leads, calls, qual, visits, neg, units) |
| `crmReqs` | *New.* Change / name / cancellation requests (9.6) | id RQ-n, bid, pid, kind (Change request / Name addition or transfer / Cancellation), date, desc, to, phone, mode, cost, ded (cancellation deduction), refund, st, by, at, ap; *Dec 2026 change requests:* cat (Structural / Civil-Construction / Cosmetic-Finishing / Electrical / Plumbing / Other), loc, impact (Extra cost / Reduction / No cost), days, feas (Feasible / Feasible with conditions / Not feasible), feasRem, files[], dm (demand or credit raised on approval), task (task id sent to the construction team), dRem (Director's remarks). Approval kinds added: `crmundo` (undo a booking made by mistake), and `crmdisc` now stores `disc` (%). A task made from a change request carries `crq` |
| `crmCfg` | *New.* Settings and master lists edited by the MD | set {slaHrs, holdHrs, cnrN, cnrDays, nurtureLost, discLimit, credit, agrDays, interest, cashLimit, brokerage, cplTarget, weeklyOff, wkndWeight, rLeadQual, rQualVisit, rVisitNeg, rNegBkg}, plans {code: plan}, planFor {pid: plan code}, and any master (src, groups, lost, team, docs, chg, holidays, spendCat …) that differs from the SOP default; *12 Dec 2026 (`src/crm5.js`):* plans[id].st[] also carry full (wording printed on Annexure-I) and cap (RERA "not more than X% of total", cumulative %); plans[id] carry pid, from (plan it was copied from), at, by, gstAt ('deed' default — GST with the last stage / sale deed — or 'each'). csm{pid: {gst, frFrom, frRate, chg[[charge, basis (Fixed / % of value / Per sq ft — ₹ per sq ft of the unit's super built-up area, carpet when none), rate, cap, payable at, collected by]], at, by, ver, hist[{at, by, sum}]}} = the project's cost sheet master (no entry = company default `chg` list and `S.salesCfg.gst`, floor rise ₹40 / sq ft above floor 3); *12 Dec 2026 (`src/crm6.js`):* csl{pid: {'CS-n': {n (name, unique, not "Standard"), gst, frFrom, frRate, chg[…], at, by, ver, hist[]}}} = further cost sheets of a project, assigned to units through `units[].cs`; read through `csmOf(pid, u)` / `gstR(pid, u)`. A sheet used by a unit cannot be deleted |
| `crmCfg` (13 Dec 2026, `src/crm8.js`) | Configuration instead of customisation | set also holds reraPct (10), discMax (50), holdsPerLead (1), appsMax (3), nurtureAuto (0 = never), reschMax (3), dupDays (2), fuAlert (2), visAlert (1), chqAlert (7), apHrs (72), staleDays (90), bounceChg (500), bounceDays (7), reraAcct (70), agDue (7), ag1–ag4 (30 / 60 / 90 / 180) — SOP values as defaults. New masters: qualReq [[field, Y/N]] (fields needed to qualify a lead), modes [[mode, reference kind, length from, length to, on booking form Y/N]] (drives `RC_MODES` / `RC_REF` through `modesSync`), fund [[funding type, bank loan Y/N]] (`fundCls`), poss [[item, Number / Text / Yes needed, mandatory Y/N]] (handover checklist), bounce [[reason]], crCats [[category, covers]], ageAct [[bucket 1–6, action]]. perm {step: [roles]} (who may do each step; MD always; steps in `CRM_PERM`), ap {kind: {r: approver role, lim: ₹ the Sales Manager may approve instead of the Director}} (kinds in `CRM_APK`, e.g. `crmreq:Cancellation`, `crmcs:chk`) |
| Screen-only keys of Sales & CRM (13 Dec 2026, `src/crm9.js`) | Kept on each person's computer, never shared | `setupTab` (open part of Setup: company / people / projects / plans / rules / lists / targets), `setupQ` (Find a setting), `lstSel` (open drop-down list), `bkQ` and `bkStSel` (Bookings search and view), `bkAllOpen` (show all bookings), `spjPrjTab` (the project open in Projects & units, mirrored from `spjOpen` so ‹ Back returns to the list). `salesTab` gains `work` (My work) and `setup` (Setup); `tgt` and `mst` still open Setup |
| Screen-only keys of Admin › Setup (14 Dec 2026, `src/ux14.js`) | Kept on each person's computer, never shared | `cfgTab` (open section: company / people / rules / templates / rates / sites / vendors / notify / data), `cfgSubTab` (users / roles; wbs / raci / cl / tasks), `cfgQ` (Find a setting), `howOpen` ("How this works" open per page, phase 0) |
| Screen-only keys of the step bars (14 Dec 2026, `src/ux15.js`) | Kept on each person's computer, never shared | `u15nxOpen` (which "Next step" box shows all its rows), `raStepSel` / `sbStepSel` (step chosen on the client RA bill / subcontractor bill bar), `ncrStepSel` (NCR step chosen on Quality), `qualTab` (part of Quality: ncr / insp / tests); `chgTab` takes the step values rfi / cr / imp / appr / vo / base / sub / drg (the old value reg opens Change request) |
| Screen-only keys of the construction page layout (14 Dec 2026, `src/ux16.js`, `src/ux17.js`, phase 3) | Kept on each person's computer, never shared | `apTrailSel` (audit trail on Approvals hidden = `off`) (Dashboard: overview, or `status` = the status board), `u16kOpen` (pages showing all their figure tiles, by route), `apKindSel` (Approvals: kind chip), `alWhoSel` (Alerts: `all` (default since 15 Dec 2026) / `mine` = addressed to me), `alSevTab` (Alerts: open tab — `critical` Act today / `high` Late — escalated / `medium` Follow up) and `alMoreOpen` (alert groups showing every alert), `actTypeSel` / `actWhenSel` / `actBySel` (Activity log: kind, period, person) and `actMoreOpen` (times "Show more" was pressed, 25 rows each), `enqStepSel` (Pre-construction: step chosen), `rlTab` gains `enq` (the enquiries' rate approvals), `glossQ` (Glossary search), `diaryOpen` (Daily site diary: number of DPRs shown, 7 more each time), `eqTab` (Equipment: reg / log / maint), `safTab` (Safety: daily / chk / inc), `mbgOpen` (Measurement Book: number of items shown) and `mbxOpen` (items showing all their entries), `lgPerSel` (Day book period: today / week / month, or From–To in `lgFrom` / `lgTo`) and `lgOpen` (number of vouchers shown), `docStageSel` / `docOwnSel` / `docFreqSel` (Document register filters); `u21figOpen` (22 Dec 2026, `src/ux21.js`: figure tiles shown on pages with a step bar), `matTab` (22 Dec 2026, `src/ux22.js`: open step of Material management — indents / grn / issue / recon); project workspace (22 Dec 2026, `src/ux23.js`): `pjQsTab` (Quality or Safety inside a project), `u23stOpen` (project whose status, this week and escalations are open) |
| Screen-only keys of planning and budget (22 Dec 2026, `src/plan25.js`, `src/bud25.js`) | Kept on each person's computer, never shared | `schSel` (Schedule: status chosen in the status counts — delayed / risk / track / ns / done, empty = all; `schTab` gains `acts` = Activities), `costTab` (Cost control: `head` by cost head / `line` by BOQ line) |
| Screen-only keys of the phone layout (22 Dec 2026, `src/mob26.js`) | Kept on each person's computer, never shared | `m26DashMode` (`'full'` = the full Dashboard / Today page on a phone instead of the simple Home), `m26fOpen` (Tasks: filters unfolded on a phone) |
| Screen-only keys of procurement after the PO (22 Dec 2026, `src/proc8.js`) | Kept on each person's computer, never shared | `dlvSel` (Procurement › Delivery chip: open / late / soon / issue / unsent / closed), `vbSel` (Vendor bills chip: appr / pay / over / paid / all); `procTab` gains `dlv` and `bill`, `lgTab` gains `vb` |
| Long lists, phase 4 (14 Dec 2026, `src/ux18.js`) | Not stored | Lists longer than 25 rows show 20 at a time; how many are open is kept only while the page is open (`U18_OPEN`, reset when another page opens) |
| `crmBrkPay` | *New 13 Dec 2026.* Brokerage payments | id BP-n, bid, pid, broker, amt, st (Pending approval / Approved / Returned / Paid), ap (approval kind `crmbrk`), dec {by, at}, paid {date, mode, ref, tds, by, at}, by, at |
| (bookings, visits, approvals — 13 Dec 2026) | Added fields | bookings: apps[].addr, apps[].dob, apps[].pan, apps[].aad (stored masked `XXXX XXXX 1234` — the full Aadhaar number is never kept); cs.ap (approval waiting for the next cost-sheet step), cs.ret {step, by, at} (returned); deed.files[]; poss.items [[item, answer]] (from the `poss` master; keys, elec, water, soc kept for older screens); docs[…].rem may hold the application form number. crmVisits: pick (pick-up address), pickT. demands: gstR on a charge demand. Approval kinds `crmcs` (with step `chk` / `fin`) and `crmbrk` |
| `crmImports` | *New 13 Dec 2026* (`src/crm10.js`). Leads imported in bulk — Pre sales → Leads → "Import leads" (a Facebook lead download, a society list, any Excel / CSV file or pasted rows) | id IM-n, at, by, pid, src (lead source, e.g. Facebook / Society database), camp (list or campaign name), file (file name, or "pasted rows"), rows (rows read), n (leads created), re (re-enquiries added to existing leads), skip (existing leads left as they were), rep (rows repeated in the list), bad (rows left out — no name or no valid mobile), own {person: leads assigned}, undone {at, by, n (leads removed), kept (leads kept because work had started)} |
| `crmCfg` (13 Dec 2026, usability review, `src/ux11.js`) | More settings | set also holds docD1 (7), docD3 (15), docD4 (30), docD5 (30) — days allowed for each document stage after the one before (stage 2 uses agrDays); pushFrom (8) / pushTo (21) — hours (India time) between which phone reminders are sent |
| `bookings` (13 Dec 2026) | More fields | pstAt {stage: date the stage closed} — the start of the next stage's time limit (`docStart` / `docLate` in `crm2.js`) |
| `approvals` (13 Dec 2026) | More fields | why (the approver's written reason — needed when the amount is at or above `S.doa.apReason`, default ₹10,00,000, or a discount is above the limit); a client RA bill's `amt` is its net payable (`cbCalc(bill).net`), `gross` kept beside it |
| `crmWaive` approvals | Approved waivers | an approved waiver (kind `crmwaive`) shows as a credit line on the booking's schedule and ledger (`bkWaive`) |
| `docCodes` | Document code printed on reports, per account | {EPC: 'MIPL/OPS/SOP-04', INH: ''} — Settings → "Document code on reports" (`docCodeOf`) |
| `audit` (13 Dec 2026) | More fields | ent (account the entry belongs to); entries made while the MD uses "Sign in as" name the real person (`— done by X using "Sign in as"`) |
| (leads, activities — 13 Dec 2026, `src/crm10.js`) | Added fields | leads: imp (the import IM-n that created the lead; it starts with need, brange and budget blank — they are asked on the first call); reenq[].imp and reenq[].camp (a re-enquiry added by an import); crmActs: imp (the System activity written for that re-enquiry — removed with it when the import is undone). Lead source list (`src` master): *Society database* (group Offline Marketing) added |
| `crmSeeded` | Demo copy only: sample CRM records added once | true |

Approval kinds: `crmlost` (Lost after a visit → Sales Manager; approvals raised before Dec 2026 carry role `Sales / CRM` and are routed to the Sales Manager by `approvalRole`), `crmdisc` (discount above the limit → MD), `crmreq` (change, name addition/transfer, cancellation → MD), `crmwaive` (interest waiver → MD), `crmspend` (spend over budget → MD), `crmtgt` (targets → MD).

Payment plans: `CLP` is the original plan (still used by Vardan Tower B, `planFor: {P2: 'CLP'}`); `PB-CLP` is the Prerna Bliss plan from the SOP (fixed ₹1,00,000 booking amount deducted from the 10% agreement instalment, then WBS-linked stages) and is the default for other projects. A WBS stage counts as reached only from **PM – Civil-verified** progress. Receipts settle the oldest due demand first within their head (instalments or charges); anything left over is an advance.

## Attendance (GPS punch-in)

| Collection | Holds | Key fields |
|---|---|---|
| `sites` | Site and office locations | id, pid (or null for an office), ent, name, lat, lng, r (allowed radius in metres) |
| `punches` | Punch in / out | id, uid → users.id, date, in {t, lat, lng, acc, site, dist, ok, src (gps / none), acc2 (accepted by)}, out {…}, note |



## Support & issues

| Collection | Holds | Key fields |
|---|---|---|
| `tickets` | Issues raised by the team | id, uid → users.id, by, role, ent, pid, mod (module key), type, pri (Low / Medium / High / Critical), title, desc, steps, page, at, upd, status (Open / In progress / Waiting for you / Resolved / Closed), asg (handled by), cause (root cause), res (resolution), resAt, closedAt, reopen (count), att[] (id, name, type, size, by, at), log[] (at, who, t, k = c comment / s status, a = image ids) |

**Private per person on the server:** a user receives only the rows where `uid` is their own. The server stamps the owner and author on every change. It refuses any change to someone else's issue, to the history, to the resolution or root cause, and any deletion. Only the administrator (MD or Masters module) sees and manages all issues.

**Images** are stored in the server table `attachments` (id, owner_id, ticket_id, name, mime, size, data), not inside the issue. They can be opened only through `/api/att/<id>` and only by the uploader, the person who raised the issue, or the administrator. Only JPG, PNG, WebP or GIF are accepted, up to 3 MB each after the app makes them smaller. In the offline copy they are kept in the browser's file store (IndexedDB `pm-files`, key `sup|<id>`).

## Files

| Collection | Holds | Key fields |
|---|---|---|
| `files` | **New.** File register with versions | id, pid, cat, name, ref, vers[] (v, at, by, note, size, type, fname) |

File bytes are kept in the browser's IndexedDB (database `pm-files`, store `blobs`, key `fileId|version`). They should move to object storage with the same key. The JSON export carries only the register, not the file contents.

## UI-only keys (do not need tables)

`role`, `uid`, `ent`, `pf`, and every `*Tab`, `*Q`, `*From`, `*To`, `navG`, `rb`, `sopEnt`, `sopQ`… are per-user screen state. The `accV*`, `mbV`, `b2V`, `b3V` and `v` keys are migration flags.

## On the server (PostgreSQL / Neon)

`server/schema.sql` creates these tables. The server creates them by itself at start.

| Table | Holds |
|---|---|
| `collections` | One row per collection above (`name`, `data` as JSONB, `version`, `updated_by`, `updated_at`) |
| `users` | Sign-ins. `pw_hash` is scrypt (N=16384, r=8, p=1, 64-byte key, own random salt per user) |
| `sessions` | Signed-in devices. Only the SHA-256 of the session token is stored; the token lives in an HttpOnly cookie |
| `change_log` | Every data change: when, user, collection, what changed, record ids, IP |
| `activity_log` | Every activity-log entry the app writes (the `audit` list), with the signed-in user |
| `auth_log` | Every sign-in, failed sign-in, lock-out, password change and reset, user created or changed |
| `ip_attempts` | Failed sign-ins per IP, for blocking guessing |
| `datefix_runs` | Each run of the 16 Nov 2026 date correction: who, when, how many values, every changed value (old and new) so it can be undone |
| `push_subs` | *13 Dec 2026* (`server/push.js`). One row per phone or browser that switched on phone notifications: endpoint (only Google / Apple / Mozilla / Microsoft push services are accepted), user_id, its two public keys (p256dh, auth), ua, created_at, last_ok, fails. A phone the push service says is gone is removed; a deactivated user's rows are removed |
| `push_sent` | Which first-call reminder went to whom (`sla:<lead id>:<user id>`), so each is sent once; kept 30 days |
| `push_keys` | The server's VAPID key pair for phone notifications, made once when `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` are not set on Railway. Never sent to a browser, logged or put in a backup |

## Per-browser keys (not shared, not in the export)

| Key | What it holds |
|---|---|
| `pm-tour:<user id>` | `1` once that person has seen the first-day tour on this device |
| `pm-routekeys` | per page, which screen-only tab keys belong in its link (`#billing?billTab=…`) |
| `pm-recent:<account>:<user id>` | the last 8 pages opened (title, tab, link) for "Recently opened" in the top search |
