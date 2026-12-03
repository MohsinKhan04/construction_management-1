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

| Collection | Holds | Key fields |
|---|---|---|
| `projects` | Projects of both accounts | id, code, name, short, ent, client, loc, scope, value, vars, stage (0–9), start, end, fend (forecast end), plan, act (%), pm, se, margin, retentionPct |
| `users` | Sign-ins (one per person) | id, login (user ID), name, email, phone, role, ents[], scope (all / loc / proj), locs[], pids[], mods[] (modules for this user), active, mustChange, lastLogin. **On the server this is its own table; the password is kept only as an scrypt hash (`pw_hash`) and is never sent to the browser.** In the offline copy only, a local SHA-256 hash is kept in this browser. |
| `roleAcc` | Modules each role may open | role → [module keys] |
| `approvals` | One workflow table for every approval | id, kind (cr, indent, pour, rates, quote, boqfinal, rabill, baseline, cbill, cs, vendor, resched, rebase…), ref (record it approves), pid, t (title), amt, role (approver), rule, from, on, at, due, status (Pending / Approved / Returned), by, decAt, remark |
| `audit` | Activity log | t, who, what, pid, type |
| `doa` | Delegation of Authority thresholds | minMargin, contractMD, raBillMD, variationMD, compStmt, indentTol, scheduleSlipMD, stockTol, retention, tds, advRecovery |
| `settings` | Company letterhead and quotation format per account | ent → company, address, gstin, logo, terms… |
| `team` | Named people per project role | pid → {PPH, PMCOM, PMCIV, SE, …} |

## Pre-construction and contract

| Collection | Holds | Key fields |
|---|---|---|
| `enquiries` | Enquiry workspace | id, client, work, value, stg (0–8), status, items[] (BOQ lines with drawing qty, check, rate analysis), docs[], queries[], mails[], quote versions, log[] |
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
| `lookahead`, `tasks`, `raci`, `raciT` | Look-ahead, tasks, RACI | per screen |

## Site execution

| Collection | Holds | Key fields |
|---|---|---|
| `dprs` | Daily progress reports | id, pid, date, acts[] (a, n, wbs, u, plan, act, vs = verification status, q0), lab[] (t, c, plan, pres), mats[], iss[] (material issue slips), photos / imgs[], hind, status, sub |
| `hindrances` | Hindrance register (D-10) | id, pid, h, party, act, from, to |
| `checklists`, `clMaster`, `tests`, `ncrs` | Quality (D-25 to D-28) | ncrs: id, pid, wbs, d, sev, resp, closed, cost |
| `safety`, `incidents`, `permits` | Safety (S-01 to S-09) | per register |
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
| `rfqs` | **New.** Requests for quotation | id, pid, item, spec, qty, unit, need, due, vendors[], quotes {vendor: {rate, days, terms, at}}, status, cs, po, ind |
| `cs` | Comparative statements (D-20) | id, pid, item, qty, quotes [[vendor, rate]×3], rec, reason, appr, rfq |
| `pos` | Purchase orders (D-21) | id, pid, vendor, item, qty, unit, rate, ind, due, status |
| `grns` | Goods receipts (D-22) | id, pid, po, sup, item, qc, qr, sd, acc |
| `stock`, `recon`, `boqBal`, `physRatio` | Stock and reconciliation | per register |
| `vendors` | **New.** Vendor and subcontractor master | id, name, type, trades[], city, contact, phone, email, gst, docs {gst, pan, bank, lic}, status, since, review, rating {q, t, p, s}, notes |

## Billing, cost and accounts

| Collection | Holds | Key fields |
|---|---|---|
| `budget`, `fac` | Budget vs actual (D-03/04) | pid → [head, budget, committed, actual] |
| `raBills` | RA bills from verified quantities | id, pid, no, from, to, lines[] (i, qty, cq), status (Draft → With PM – Civil → With PM – Commercial → Submitted to client → Certified → Paid), log[] |
| `clientBills` | Client bills and collections (D-30/34) | id, pid, period, sub, amt, cert, certAmt, due, rec, recAmt |
| `subWO`, `contractorBills` | Subcontractor work orders and MB-based bills | id, pid, con, lines[], ded {ret, tds, cess, adv, mat}, status |
| `tallyMap` | **New.** Ledger name mapping to Tally | ledger → {as, grp} |
| `reports` | **New.** Saved report-builder definitions | id, name, ent, by, at, cfg {ds, cols[], pid, from, to, q, grp, sort, dir} |

Accounting vouchers are **not stored**. They are calculated from `clientBills`, `contractorBills`, `grns` + `pos`, `equip` + `eqLog`, `demands` and `receipts`, so keep those tables as the source.

## Sales & CRM (Vardan)

| Collection | Holds | Key fields |
|---|---|---|
| `units` | Unit inventory | pid → [no, floor, type, carpet, rate, park, facing, status (Available / Hold / Booked / Agreement / Registered / Not released), bid] |
| `leads` | Lead pipeline | id, date, name, phone, src, pid, need, budget, stage, next, owner, notes |
| `bookings` | Bookings | id, pid, unit, cust, phone, email, date, value, agr (agreement date), src, plan (CLP), loan |
| `demands` | Demand letters | id, bid → bookings.id, stage (index in the payment plan), date, amt, gst, due |
| `receipts` | Customer receipts | id, bid, date, amt, mode, ref |
| `salesCfg` | GST %, RERA bank account, days to pay | gst, bank, due |

The construction-linked payment plan (`CLP` in the code) links each stage to a WBS group and a % complete. A stage counts as reached only from **PM – Civil-verified** progress.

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
