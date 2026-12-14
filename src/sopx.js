/* ================= detailed SOP pack: who · when · how-in-the-software for every step ================= */
// key = ENT|workflow no.|SOP name → r: screens, d: formats, s: per manual step [who, when, how in the software], k: KPIs, t: watch-outs
const SOPX = {
/* ---------- Part A · Vardan Buildcon (in-house) ---------- */
'INH|1|Project Planning & DPR SOP': { r: ['projects', 'precon', 'cost'], d: ['D-03'], k: ['DPR approved before any design spend', 'Budget variance at completion within ±5%'], t: ['Do not start drawings on an unapproved DPR — later changes cost more.'], s: [
  ['Planning team (Project Planning Head)', 'Week 1 of the concept', 'Pre-construction → Vardan feasibility list: record land, FSI, unit mix and cost inputs on the project card.'],
  ['Project Planning Head', 'Week 2', 'Projects → open the project → Lifecycle & SOP tab: attach the draft DPR; Cost control holds the budget by cost head (D-03).'],
  ['Finance / Accounts', 'Within 3 working days of draft', 'Cost control → check margin and cash-flow; record comments in the Activity log.'],
  ['MD / Board', 'Next management review', 'Approvals inbox: budget approval request; MD approves or returns with remarks.'],
  ['Project Planning Head', 'On approval', 'Cost control budget is locked as R0; any change later goes through Changes & RFIs → Change request (D-38).']] },
'INH|1|Design Approval SOP': { r: ['changes', 'documents'], d: ['D-15', 'D-18'], k: ['Drawing comments closed within 7 days', 'No construction from unapproved drawings'], t: ['Mark superseded drawings at site the same day the revision is issued.'], s: [
  ['Architect / consultants', 'As per design schedule', 'Changes & RFIs → Drawing register (D-15): log each drawing with revision R0.'],
  ['Internal technical team', 'Within 5 working days', 'Review against DPR; raise RFIs (D-16) for every query.'],
  ['Structural consultant', 'Within 7 working days', 'Record the structural review as a transmittal against the drawing.'],
  ['Design coordinator', 'Same day as comments', 'Send consolidated comments; the RFI register tracks reply due dates.'],
  ['Project Planning Head', 'On final set', 'Mark drawings Approved for construction (GFC) in the drawing register; site display board (D-18) updated.']] },
'INH|1|Statutory Approval & RERA Registration SOP': { r: ['documents', 'tasks'], d: ['D-46'], k: ['Approvals received before site start', 'Zero lapsed approvals'], t: ['Put every renewal due date into the Task manager with a 30-day reminder.'], s: [
  ['Compliance / Legal coordinator', 'Week 1 after DPR approval', 'Document register: collect title, drawings, DPR and cost estimate into the project folder.'],
  ['Compliance coordinator', 'Within 2 weeks', 'Task manager: create a task "RERA filing" with target date; update status as queries come.'],
  ['Compliance coordinator', 'In parallel', 'Task manager: separate tasks for municipal plan approval.'],
  ['Compliance coordinator', 'As applicable', 'Tasks for environmental clearance and fire NOC with owners and dates.'],
  ['Compliance coordinator', 'On each approval', 'Record approval numbers, validity and renewal dates; renewal tasks created automatically by you in Task manager.']] },
'INH|2|Contractor Empanelment SOP': { r: ['procurement', 'masters'], d: ['D-21'], k: ['At least 3 empanelled contractors per trade', 'Annual review done for 100% of the list'], t: [], s: [
  ['Contractor', 'On application', 'Collect profile, references and financials; store in the Document register.'],
  ['Procurement Head', 'Within 2 weeks', 'Site / reference visits; note findings.'],
  ['Procurement Head', 'After visits', 'Score technical and financial capability against criteria.'],
  ['Procurement Head (MD ratifies high value)', 'On approval', 'Add to the empanelment list with trade and capacity rating.'],
  ['Procurement Head', 'Every April', 'Review the list; remove poor performers (NCR and delay history from Quality and Schedule).']] },
'INH|2|Tender Evaluation SOP': { r: ['procurement'], d: ['D-20'], k: ['3 quotes on every order above the DOA limit', 'Tender-to-award ≤ 21 days'], t: ['A single-source award needs written reason and MD approval.'], s: [
  ['Procurement Head', 'Tender day 0', 'Procurement & stores → Comparative & POs: create the enquiry to at least 3 empanelled contractors.'],
  ['Procurement Head', 'By due date', 'Record bids received (sealed / locked).'],
  ['Technical team', 'Within 3 days', 'Evaluate technical bids first; disqualify non-compliant bids with reason.'],
  ['Procurement Head', 'Next day', 'Comparative statement (D-20) prepared in Comparative & POs: rate, terms, technical score.'],
  ['Procurement Head', 'Within 5 days', 'Negotiate with L1 / top two; record final rates.'],
  ['Procurement Head', 'After negotiation', 'Approvals inbox: recommendation routed per DOA (Project Planning Head / MD).']] },
'INH|2|Work Order & Contract Agreement SOP': { r: ['procurement', 'billing'], d: ['D-21'], k: ['Work order issued before work starts', 'Agreement signed within 15 days of LOI'], t: [], s: [
  ['Contracts coordinator', 'On approval', 'Procurement → PO / Work Order register (D-21): issue WO with scope, rate and schedule.'],
  ['Contracts coordinator', 'Within 7 days', 'Draft agreement: payment terms, retention %, penalty and DLP.'],
  ['Contractor', 'Before mobilisation', 'Collect performance bank guarantee; record BG number and validity.'],
  ['MD / Project Planning Head per DOA', 'On finalisation', 'Approvals inbox: contract approval; sign.'],
  ['Contracts coordinator', 'Same day', 'File agreement in Document register; for MB-based bills add the WO under Billing → Subcontractor bills (MB) → + Work order.']] },
'INH|3|Site Mobilization & Handover SOP': { r: ['projects', 'safety'], d: ['S-01'], k: ['Safety induction before first work day: 100%'], t: [], s: [
  ['Site Engineer + contractor', 'Day 0', 'Record existing site condition with dated photos in the first DPR.'],
  ['Project Manager', 'Day 0', 'Upload the signed site handover certificate to the Document register.'],
  ['Project Manager', 'Within 3 days', 'Review contractor mobilisation plan (labour, machinery, storage).'],
  ['Accounts + Project Manager', 'Against BG', 'Release mobilisation advance; it is recovered automatically in bills (Billing → Contract baseline / RA bill deductions).'],
  ['Safety Officer', 'Before any work', 'Safety → induction register (S-01) for every worker.']] },
'INH|4|Execution Schedule (WBS) SOP': { r: ['wbstemplates', 'wbs', 'schedule'], d: ['D-05', 'D-06'], k: ['Schedule slip < 5% (else MD)', 'Look-ahead refreshed every week'], t: ['Never overwrite the baseline — reschedules are revisions with a count.'], s: [
  ['Contractor / Planning', 'Before start', 'WBS templates: pick the template; Project WBS → assign it to the project.'],
  ['Project Manager', 'Within 3 days', 'Project WBS: set Planned start / end / days for every element; check against milestones.'],
  ['Project Planning Head', 'Before first DPR', 'Lock the baseline (WBS timeline panel shows Baseline R0).'],
  ['Project Manager', 'On any change', 'Project WBS → reschedule… on the element: new dates + reason → approval; revision count increases.'],
  ['Project Manager', 'Continuous', 'Project WBS shows target vs current finish and revision count side by side; Schedule & look-ahead for the 2-week plan.']] },
'INH|4|Daily Progress Reporting SOP': { r: ['diary', 'mb', 'reports'], d: ['D-08', 'D-10'], k: ['DPR by 6:30 pm daily', 'PM – Civil verifies every line within 48 h'], t: ['DPRs older than 48 h are locked — ask PM – Civil to unlock with a reason.'], s: [
  ['Site Engineer', 'By 6:30 pm daily', 'Daily site diary → + New DPR: quantity against each open WBS element, labour by trade, material issued.'],
  ['Site Engineer', 'Same DPR', 'Weather and hindrances fields; a hindrance goes to the Hindrance Register (D-10) automatically.'],
  ['Site Engineer', 'Same DPR', 'Add 4–6 dated photos from camera or gallery.'],
  ['Site Engineer → PM – Civil', 'Same day', 'Submit; lines go to Verification & MB queue for PM – Civil.'],
  ['PM – Civil', 'Weekly', 'Reports → Weekly: actual vs planned by WBS with photos.']] },
'INH|5|Site Material Indent SOP': { r: ['procurement'], d: ['D-19'], k: ['Indent raised ≥ 3 days before need', 'No indent above BOQ balance without approval'], t: [], s: [
  ['Site Engineer', 'Before raising', 'Procurement & stores → Indents shows BOQ balance per item.'],
  ['Site Engineer', '3+ days before need', '+ Indent: item, qty, required-by date, WBS element.'],
  ['Project Manager', 'Within 1 working day', 'Approvals inbox: approve against budget; above tolerance goes to Project Planning Head.'],
  ['Purchase / central store', 'On approval', 'Comparative & POs → PO raised, or issue from central store.']] },
'INH|5|Site GRN & Issue SOP': { r: ['procurement'], d: ['D-22', 'D-23'], k: ['GRN same day as delivery', 'Issue matches DPR theoretical within wastage'], t: [], s: [
  ['Site store keeper', 'On delivery', 'Check against PO / challan for quantity and quality.'],
  ['Site store keeper', 'Same day', 'Procurement & stores → GRN at site → + GRN (D-22).'],
  ['Site store keeper', 'Same day', 'Store properly (cement on pallets, steel off the ground).'],
  ['Site store keeper', 'Daily', 'Issue is recorded from the DPR (material issued per WBS element) — Issue & stock (D-23).'],
  ['Site store keeper', 'Same day', 'Record rejections / shortages on the GRN; inform purchase.']] },
'INH|5|Site Stock Reconciliation SOP': { r: ['procurement'], d: ['D-24'], k: ['Monthly reconciliation for 100% of key materials', 'Variance within tolerance'], t: [], s: [
  ['Site store keeper', 'Last working day of month', 'Physical count of cement, steel, blocks, RMC tickets.'],
  ['Site store keeper', 'Same day', 'Procurement & stores → DPR vs issue: book stock = GRN − issue.'],
  ['PM – Civil', 'Within 2 days', 'Investigate variance beyond tolerance (wastage, theft, measurement).'],
  ['Project Manager', 'On approval', 'Adjustment entry with approval and reason.'],
  ['Project Manager', 'Monthly', 'Repeated variance → corrective action in the Issue & Escalation log.']] },
'INH|6|Stage-wise Quality Checklist SOP': { r: ['quality', 'masters'], d: ['D-25', 'D-26'], k: ['No pour without a signed pour card', 'Checklist rework rate < 10%'], t: [], s: [
  ['Quality Engineer', 'Before each stage', 'Quality → + Inspection checklist: pick the master checklist (Setup › Project templates › Checklists).'],
  ['Quality Engineer', 'During inspection', 'Untick points that fail; they are recorded as not OK.'],
  ['Contractor', 'Before sign-off', 'Rectify; re-inspect.'],
  ['Quality Engineer', 'On pass', 'Checklist status Signed — next stage can proceed (pour card for RCC).'],
  ['Quality Engineer', 'Same day', 'Checklist filed against the project, location and drawing.']] },
'INH|6|Material Testing SOP': { r: ['quality'], d: ['D-27'], k: ['Cube results logged on day 7 and 28', 'Failed test → NCR same day'], t: [], s: [
  ['Quality Engineer', 'Per IS frequency', 'Draw samples (cubes, steel, blocks).'],
  ['Quality Engineer', 'Same day', 'Send to the approved lab; record in Quality → Test register (D-27).'],
  ['Quality Engineer', 'On result', 'Log result against batch and location.'],
  ['Quality Engineer', 'Same day as failure', 'Quality → + NCR linked to the WBS element — billing of that element is held until closure.'],
  ['Quality Engineer', 'On receipt', 'Archive certificates in the Document register.']] },
'INH|6|Non-Conformance (NCR) SOP': { r: ['quality', 'billing'], d: ['D-28'], k: ['NCR closed within 7 days', 'Open NCRs > 7 days escalate to MD'], t: ['Always link the NCR to its WBS element — that is what holds the bill.'], s: [
  ['Quality Engineer', 'On finding', 'Quality → + NCR: description, location, responsible contractor, WBS element.'],
  ['Quality Engineer + contractor', 'Within 2 days', 'Record root cause on the NCR.'],
  ['Quality Engineer', 'Within 2 days', 'Corrective action and target date.'],
  ['Quality Engineer', 'After rework', 'Re-inspect.'],
  ['Quality Engineer', 'On pass', 'Close the NCR — held billing on the element is released automatically.']] },
'INH|7|Safety Induction & PPE SOP': { r: ['safety'], d: ['S-01', 'S-03', 'S-04'], k: ['100% inducted before work', 'PPE compliance ≥ 95%'], t: [], s: [
  ['Safety Officer', 'Before first work day', 'Safety → induction: hazards, emergency procedure, PPE.'],
  ['Worker / Safety Officer', 'Same time', 'Induction register (S-01) signed.'],
  ['Safety Officer', 'Daily', 'Safety → + Safety checklist (daily inspection, S-04).'],
  ['Safety Officer', 'Immediately', 'Stop non-compliant worker; record in the checklist.']] },
'INH|7|Incident / Accident Reporting SOP': { r: ['safety'], d: ['S-07', 'S-08'], k: ['Reported within 2 h', 'Investigation within 48 h'], t: ['Any serious incident: MD and legal counsel immediately.'], s: [
  ['Site team', 'Immediately', 'First aid / medical response; First-aid register (S-08).'],
  ['Site Engineer', 'Within 2 hours', 'Safety → Report incident (S-07).'],
  ['Safety Officer', 'If serious', 'Secure the site; photographs.'],
  ['Safety Officer', 'Within 48 h', 'Root-cause investigation recorded on the incident.'],
  ['Safety Officer', 'Next toolbox talk', 'Corrective action communicated site-wide.'],
  ['HR / Admin', 'As required by law', 'Statutory reporting filed.']] },
'INH|7|Safety Audit SOP': { r: ['safety', 'reports'], d: ['S-04', 'S-09'], k: ['Monthly audit score trend', 'Findings closed before re-audit'], t: [], s: [
  ['Safety Officer', 'Monthly', 'Safety → + Safety checklist covering PPE, scaffolding, electrical, housekeeping, fire.'],
  ['Safety Officer', 'Same day', 'Score findings.'],
  ['Safety Officer', 'Within 2 days', 'Corrective action plan to the contractor with dates (Task manager).'],
  ['Safety Officer', 'By target date', 'Re-audit; close tasks.'],
  ['Safety Officer', 'Monthly', 'Monthly safety report (S-09) to the Project Planning Head.']] },
'INH|8|Measurement Book Verification SOP': { r: ['mb', 'billing'], d: ['D-29'], k: ['DPR lines verified within 48 h', 'Zero bill quantity outside the MB'], t: ['Quantities are never typed into a bill — fix them in the MB.'], s: [
  ['PM – Civil / Site Engineer', 'Within 48 h of DPR', 'Verification & MB → Verification queue: check against drawings, photos, checklists.'],
  ['PM – Civil', 'Same', 'Verify / Verify with change (reason) / Reject — verified lines are written to the Measurement Book.'],
  ['PM – Civil + contractor', 'Before bill cut-off', 'MB abstract by BOQ item: resolve differences jointly.'],
  ['Site Engineer + contractor rep', 'At joint measurement', 'Sign the MB abstract; corrections only by Reverse with reason.']] },
'INH|8|RA Bill Certification & Payment SOP': { r: ['billing', 'approvals'], d: ['D-31', 'D-32'], k: ['Contractor bill certified within 5 working days', 'Payments within DOA'], t: [], s: [
  ['Billing Engineer', 'At cut-off', 'Billing → Subcontractor bills (MB) → Prepare sub bill from MB: quantities from the MB × WO rate.'],
  ['Billing Engineer', 'Same', 'Retention, TDS 194C (1%/2%), labour cess, material and advance recovery applied.'],
  ['PM – Civil', 'Within 2 working days', 'Approvals inbox → certify the bill.'],
  ['Accounts / MD per DOA', 'After certification', 'Payment approved — Accounts up to the DOA limit, MD above.'],
  ['Accounts', 'On payment', 'Bill status Paid; contractor ledger updated.']] },
'INH|9|Variation & Change Order Approval SOP': { r: ['changes', 'billing'], d: ['D-36', 'D-37', 'D-38'], k: ['No work on a change before approval', 'CR decided within 2 working days'], t: [], s: [
  ['Site Engineer / originator', 'On request', 'Changes & RFIs → + Change request (D-38) with reason and originator.'],
  ['Project Manager', 'Within 2 days', 'Estimate cost and schedule impact on the CR.'],
  ['Project Planning Head', 'Next', 'Review impact.'],
  ['Project Planning Head / MD per value', 'Before site work', 'Approvals inbox: decision per threshold.'],
  ['Project Manager', 'On approval', 'Update drawing / BOQ; notify contractor in writing.'],
  ['Contracts', 'If value changes', 'Amend the contract; Billing → Contract baseline → Revise baseline (new version).']] },
'INH|10|Contract Labour & Statutory Compliance SOP': { r: ['labour', 'billing'], d: ['S-10', 'D-09'], k: ['PF/ESI challans collected monthly', 'Zero payments to non-compliant contractors'], t: [], s: [
  ['Compliance coordinator', 'Before work start', 'Verify labour licence, PF/ESI registration.'],
  ['Compliance coordinator', 'Monthly by 15th', 'Collect PF/ESI challans; record against the contractor.'],
  ['Compliance coordinator', 'Monthly', 'Labour → attendance (D-09) and wage register spot-check.'],
  ['Compliance coordinator', 'On inspection', 'Log statutory inspections and findings.'],
  ['Project Manager', 'On non-compliance', 'Hold contractor bill (status On hold – labour compliance).']] },
'INH|11|Completion & Occupancy Certificate SOP': { r: ['handover'], d: ['D-46'], k: ['OC within 90 days of completion'], t: [], s: [
  ['Project Planning Head', 'At completion', 'Handover & DLP: internal completion inspection against drawings.'],
  ['Compliance coordinator', 'Within 7 days', 'File completion application; task in Task manager.'],
  ['Compliance coordinator', 'On issue', 'Record OC number and date.'],
  ['Compliance coordinator', 'Same day', 'Archive OC and completion certificate in the Handover file (D-46).'],
  ['Sales / CRM', 'Same week', 'Update unit inventory status.']] },
'INH|11|Snag Rectification SOP': { r: ['handover'], d: ['D-45'], k: ['Snags closed within 15 days', '100% re-verified'], t: [], s: [
  ['Site Engineer + client / QA', 'At completion', 'Handover & DLP → Snag list (D-45) by location.'],
  ['Site Engineer', 'Same day', 'Assign each snag to the responsible contractor with a date.'],
  ['Contractor', 'By date', 'Rectify.'],
  ['Site Engineer', 'On completion', 'Re-inspect and close each snag.'],
  ['Project Manager', 'When all closed', 'Close the snag list only after 100% re-verification.']] },
'INH|11|Final Bill & Retention Release SOP': { r: ['billing', 'handover'], d: ['D-29', 'D-31'], k: ['Final bill within 30 days of completion'], t: [], s: [
  ['PM – Civil + contractor', 'At completion', 'Verification & MB → MB abstract: final joint measurement.'],
  ['Billing Engineer', 'Within 7 days', 'Final sub bill from the MB with all deductions and recoveries.'],
  ['PM – Civil', 'Within 5 days', 'Certify in the Approvals inbox.'],
  ['Accounts', 'After DLP / against BG', 'Release retention per contract.'],
  ['Accounts', 'On release', 'Close the contractor account.']] },
/* ---------- Part B · Matri Globe Turnkey (EPC) ---------- */
'EPC|1|Enquiry Registration & Qualification SOP': { r: ['precon'], d: ['D-01'], k: ['Every enquiry registered the same day', 'Go / no-go within 5 days', 'Win rate tracked monthly'], t: ['A high-value enquiry with no decision in 5 days goes to the MD.'], s: [
  ['PM – Commercial / BD', 'Same day as enquiry', 'Pre-construction → + New enquiry: client, contact, location, scope, indicative value, target quote date (D-01).'],
  ['Project Planning Head', 'Within 2 days', 'Check capability and capacity; note on the enquiry log.'],
  ['PM – Commercial', 'Within 2 days', 'Client credibility / payment-risk check; note on the enquiry.'],
  ['Project Planning Head (MD above threshold)', 'Within 5 days', 'Record go / no-go with reason; no-go closes the enquiry as Lost with reason.'],
  ['PM – Commercial', 'On go', 'Upload BOQ & drawings in the enquiry workspace → Documents & approvals.']] },
'EPC|2|Site Survey & Technical Assessment SOP': { r: ['precon'], d: ['D-02'], k: ['Survey report within 3 days of visit'], t: [], s: [
  ['Site survey engineer', 'Within 3 days of go', 'Schedule visit with the client contact (Task manager).'],
  ['Site survey engineer', 'At visit', 'Record measurements and site constraints.'],
  ['Site survey engineer', 'At visit', 'Photographs and sketches.'],
  ['Project Planning Head', 'Within 3 days', 'Review the survey report.'],
  ['Survey engineer → Commercial', 'On review', 'Attach the report in the enquiry workspace → Documents & approvals; it is the basis for the BOQ check.']] },
'EPC|3|BOQ Preparation SOP': { r: ['precon'], d: ['D-02'], k: ['No BOQ item missed vs drawings', 'BOQ finalised within 5 days of documents'], t: ['Use the Trade take-off for plumbing, painting, electrical and windows — they are the usual misses.'], s: [
  ['PM – Commercial', 'On documents', 'Upload the client BOQ Excel — items are extracted automatically.'],
  ['PM – Commercial', 'Within 3 days', 'BOQ vs drawing check → 1 BOQ items vs drawings (drawing qty) and 2 Trade take-off.'],
  ['PM – Commercial', 'Same', '3 AI drawing check against uploaded drawings; Raise query on any exception → Client queries & mail.'],
  ['Project Planning Head', 'Within 1 working day', 'BOQ finalisation approval (sign-off strip / Approvals inbox).'],
  ['System', 'On approval', 'BOQ locked as the costing input; rate analysis opens.']] },
'EPC|3|Costing & Margin Approval SOP': { r: ['precon', 'ratelib'], d: ['D-02', 'D-03'], k: ['Every item priced with a rate analysis', 'Margin ≥ DOA minimum or MD approval'], t: [], s: [
  ['PM – Commercial', 'After BOQ finalised', 'Rate analysis tab: standard analyses from the Rate analysis library (material, labour, lift, staging, PF/ESIC, wastage, profit).'],
  ['System', 'Live', 'Gross and net margin computed on the Quotation tab.'],
  ['System', 'Live', 'Margin compared with the minimum margin in Setup › Approval rules.'],
  ['PM – Commercial', 'If below minimum', 'Quotation approval routes to MD automatically with justification.'],
  ['Project Planning Head', 'Within 1 working day', 'Submit rate analysis for approval → approval locks the rates.']] },
'EPC|4|Proposal Submission & Negotiation SOP': { r: ['precon', 'settings'], d: ['D-01'], k: ['Quote submitted by target date', 'Every revision recorded (R0, R1…)'], t: ['Discount beyond policy goes back through margin approval.'], s: [
  ['PM – Commercial', 'After rate approval', 'Quotation tab: set discount; Send quotation for approval.'],
  ['PM – Commercial', 'After approval', 'Submit to client; download the designed PDF / Excel (Settings holds logo, terms, validity).'],
  ['PM – Commercial', 'As received', 'Client queries & mail: log and answer client questions.'],
  ['PM – Commercial', 'On negotiation', 'Revise quotation → R1: new discount / rates; approval again before sending.'],
  ['PM – Commercial', 'On award', 'Mark won with WO / LOI number.']] },
'EPC|5|Work Order Acceptance & Contract Agreement SOP': { r: ['precon', 'billing'], d: ['D-21'], k: ['Baseline locked before first DPR'], t: [], s: [
  ['Contracts / PM – Commercial', 'On PO receipt', 'Compare client PO with the approved quotation version.'],
  ['Contracts', 'Within 7 days', 'Draft contract: scope, price, milestones, penalty, DLP.'],
  ['Legal', 'Within 5 days', 'Legal review.'],
  ['MD / Project Planning Head per DOA', 'On finalisation', 'Sign.'],
  ['Project Planning Head', 'Same week', 'Project & WBS link → Create project with this WBS; Billing → Contract baseline → lock baseline v1 (MD approves).']] },
'EPC|6|Project Mobilization SOP': { r: ['projects', 'raci', 'wbs'], d: ['D-05', 'S-01'], k: ['Kick-off within 7 days of award'], t: [], s: [
  ['Project Planning Head', 'Award + 2 days', 'Projects → Team tab / RACI matrix: assign PM, Site Engineer, Billing Engineer.'],
  ['Project Manager', 'Award + 5 days', 'Mobilisation plan for manpower, machinery and subcontractors (work orders).'],
  ['Site team', 'Before start', 'Site office, store, safety signage; Safety induction (S-01).'],
  ['Project Manager', 'Within 7 days', 'Kick-off meeting with client; MoM in Reports (D-12).'],
  ['Project Manager', 'Before first DPR', 'Project WBS: timeline planned and baseline shared with the client.']] },
'EPC|7|Execution Schedule SOP': { r: ['wbs', 'schedule'], d: ['D-05', 'D-06'], k: ['SPI ≥ 0.95', 'Slip > threshold escalates to MD'], t: [], s: [
  ['Project Manager', 'Mobilisation', 'Project WBS: planned start / end / days per element against contract milestones.'],
  ['Project Manager', 'Before start', 'Share the baseline with the client (export from Reports).'],
  ['Project Planning Head', 'Before first DPR', 'Baseline locked (R0).'],
  ['Project Manager', 'On change', 'reschedule… with reason; approval; client informed.'],
  ['Project Manager', 'Weekly', 'Schedule & look-ahead: baseline vs forecast and the 2-week plan.']] },
'EPC|7|Progress Reporting SOP': { r: ['diary', 'reports'], d: ['D-08', 'D-11', 'D-12'], k: ['DPR received daily', 'Weekly report to client on time'], t: [], s: [
  ['Site Engineer', 'Daily 6:30 pm', 'Daily site diary → + New DPR with photos.'],
  ['PM – Civil', 'Weekly', 'Reports → Weekly: actual vs baseline by WBS.'],
  ['PM – Civil', 'Per contract', 'Client-facing report from Reports (copy / export).'],
  ['Project Manager', 'Before submission', 'Review; PM – Civil verifies quantities in Verification & MB.'],
  ['Project Manager', 'After meeting', 'Client meeting MoM (D-12) and actions in Task manager.']] },
'EPC|8|Quality Control SOP': { r: ['quality'], d: ['D-25', 'D-26', 'D-27', 'D-28'], k: ['Pour cards for 100% of pours', 'NCR closure ≤ 7 days'], t: [], s: [
  ['Quality Engineer', 'Each checkpoint', 'Quality → + Inspection checklist from the master.'],
  ['Quality Engineer', 'Where contractual', 'Coordinate client / third-party inspection; note on the checklist.'],
  ['Quality Engineer', 'On finding', '+ NCR linked to the WBS element (holds billing).'],
  ['Quality Engineer / client', 'On pass', 'Sign-off recorded.'],
  ['Quality Engineer', 'Continuous', 'Records filed for close-out (Handover file).']] },
'EPC|8|Safety Management SOP': { r: ['safety'], d: ['S-01', 'S-04', 'S-07'], k: ['Zero lost-time injuries', 'Daily inspection done'], t: [], s: [
  ['Safety Engineer', 'Before site entry', 'Induction (S-01).'],
  ['Safety Engineer', 'Daily', '+ Safety checklist (S-04).'],
  ['Site team', 'Within 2 h', 'Report incident (S-07); investigation within 48 h.'],
  ['Safety Engineer', 'Monthly', 'Safety audit with score.'],
  ['Safety Engineer', 'Always', 'Apply client rules where stricter.']] },
'EPC|9|Client Variation & Change Order SOP': { r: ['changes', 'billing'], d: ['D-33', 'D-36', 'D-37'], k: ['No variation work before written approval', 'Approved VOs billed in the next RA'], t: ['Work above contract + tolerance is held from billing until the VO is approved.'], s: [
  ['Project Manager', 'On request', 'Changes & RFIs → + Change request with description and origin.'],
  ['PM – Commercial', 'Within 2 days', 'Cost & schedule impact using the same margin policy (rate analysis).'],
  ['PM – Commercial', 'Next', 'Variation quote to the client for written approval.'],
  ['Project Manager', 'Until approval', 'Do not start; extra quantities appear as Held – awaiting variation in Billing.'],
  ['MD / Project Planning Head', 'On client approval', 'Billing → Contract baseline → Revise baseline (VO) — held quantity posts to the next RA bill.']] },
'EPC|10|Milestone Certification SOP': { r: ['mb', 'billing'], d: ['D-29', 'D-30'], k: ['Milestones verified within 48 h of being reached'], t: [], s: [
  ['Site Engineer → PM – Civil', 'When reached', 'Verification & MB → Milestones: Mark reached; PM – Civil verifies against the contract definition.'],
  ['PM – Civil', 'Within 48 h', 'Verify (or reject with reason) — the weighted % of the lump sum posts to the open RA bill.'],
  ['PM / client', 'Per contract', 'Joint certification recorded on the RA bill (client certification).'],
  ['Billing Engineer → Accounts', 'On certification', 'RA bill moves to Certified for invoicing.']] },
'EPC|10|Client Invoicing SOP': { r: ['billing'], d: ['D-30', 'D-34'], k: ['Invoice within 1 day of certification', 'RA bill to client within 3 working days of cut-off'], t: [], s: [
  ['Billing Engineer', 'Cut-off + 2 days', 'Billing → RA bill → Prepare draft (verified MB only); add other recoveries.'],
  ['Billing Engineer', 'Same', 'Download Excel / attach MB abstract and photos.'],
  ['PM – Civil → PM – Commercial', 'Cut-off + 3 days', 'Send to PM – Civil for check → PM – Commercial check → submitted to client.'],
  ['PM – Commercial', 'On submission', 'Bill status Submitted to client.'],
  ['Accounts', 'Certification + 1 day', 'Record client certification line-wise; raise GST invoice; Billing reports → Receivables.']] },
'EPC|11|Client Collection Follow-up SOP': { r: ['billing'], d: ['D-34', 'D-35'], k: ['DSO ≤ 45 days', 'Nothing > 90 days without MD action'], t: [], s: [
  ['Accounts', 'From invoice', 'Billing → Receivables ageing (D-35) tracks due dates.'],
  ['Accounts', '5 days before due', 'Reminder to client.'],
  ['Accounts → PM / MD', 'At 30 / 60 / 90 days', 'Escalation per ageing bucket (Alerts & escalations).'],
  ['Project Manager', 'On dispute', 'Log dispute; resolve; certification cut reasons in Billing reports → Billed vs certified.'],
  ['Accounts', 'On receipt', 'Record payment on the bill; receivables update.']] },
'EPC|12|Completion & Client Sign-off SOP': { r: ['handover', 'billing'], d: ['D-45', 'D-46'], k: ['Punch list closed within 15 days'], t: [], s: [
  ['Project Manager', 'At completion', 'Verification & MB → MB abstract: every BOQ item complete?'],
  ['Project Manager + client', 'Within 7 days', 'Joint inspection.'],
  ['Project Manager', 'Same day', 'Handover & DLP → Snag list with dates.'],
  ['Client', 'On closure', 'Completion certificate recorded.'],
  ['Project Manager', 'At handover', 'Handover file (D-46): as-built, manuals, warranties.'],
  ['Billing Engineer', 'On completion', 'Final RA bill from the MB.']] },
'EPC|12|Defect Liability / Warranty SOP': { r: ['handover', 'billing'], d: ['D-46'], k: ['Defects closed within 7 days in DLP', 'Retention released on time'], t: [], s: [
  ['Project Manager', 'At handover', 'Record DLP start / end on the project.'],
  ['Aftercare / PM', 'On complaint', 'Complaint tracker (D-43) — assign and date.'],
  ['PM', 'On rectification', 'Verify and close.'],
  ['Accounts (PPH approves)', 'At DLP end', 'Billing reports → Receivables & retention: release retention.'],
  ['PMC coordinator', 'After release', 'Archive the project.']] },
};

/* the user's billing SOP (SOP-BIL-001), added to Part B as its own workflow */
const SOP_BIL = { tag: 'billing', ent: 'EPC', n: '10A', title: 'WBS-Linked RA Billing (SOP-BIL-001)', purpose: 'Every rupee billed in an RA bill traces to a WBS item frozen at project start, a DPR quantity entered by site, and a verification by PM – Civil. No quantity reaches a bill without all three.', flow: ['Contract BOQ baseline locked', 'Site Engineer files DPR against WBS', 'PM – Civil verifies (Measurement Book)', 'Verified lines post to the open RA bill', 'Billing Engineer prepares → PM – Civil → PM – Commercial', 'Client certifies line-wise', 'Invoice, receipt, retention ledger'], resp: 'Billing Engineer prepares; PM – Civil verifies and checks; PM – Commercial checks; MD approves baseline and variations.', approval: 'Baseline and VOs: MD (Project Director). Bill: PM – Civil then PM – Commercial.', docs: 'D-29 Measurement Book, D-30 RA bill, D-33 variation measurement, D-34 / D-35 trackers.',
  sops: [{ name: 'RA Billing from Verified Quantities SOP', objective: 'Standardise how verified site work becomes a certified RA bill with no manual re-keying of quantities or rates.', trigger: 'Monthly cut-off (last day of the period) or a contract milestone.', resp: 'Billing Engineer.', approval: 'PM – Civil (quantities) → PM – Commercial (rates, deductions, value) → client certification.', records: 'Contract baseline versions, DPR lines, Measurement Book, RA bill with three-column summary, certification cuts, invoice.', escalation: 'DPR lines unverified > 48 h, bill not with the client within 3 working days of cut-off, or certification cut > 5% → Project Planning Head.',
    steps: ['Baseline locked: every BOQ item with unit, quantity, rate, billing method, tolerance', 'Site Engineer files the DPR against WBS items by 6:30 pm', 'PM – Civil verifies each line within 48 h (verify / with change / reject) — writes the MB', 'Billing Engineer prepares the RA bill from the MB at cut-off; adds deductions', 'PM – Civil checks, then PM – Commercial checks, then submit to client', 'Client certifies line-wise; cuts recorded with reason; invoice and payment tracked'] }] };
SOPX['EPC|10A|RA Billing from Verified Quantities SOP'] = { r: ['billing', 'mb'], d: ['D-29', 'D-30', 'D-33', 'D-34', 'D-35'], k: ['DPR verification within 48 h', 'Bill to client within 3 working days of cut-off', 'Certification cuts < 2%', 'Physical vs billed gap < 10 points'], t: ['No manual quantity or rate in a bill — correct the MB instead.', 'Certified bills are read-only; corrections go in the next bill as a minus entry.', 'The recorder, verifier and rate owner are always different people.'], s: [
  ['PM – Commercial → MD', 'Before the first DPR', 'Billing → Contract baseline: set billing method, milestones and tolerance; Send baseline for lock approval.'],
  ['Site Engineer', 'Daily by 6:30 pm', 'Daily site diary → + New DPR (DPRs older than 48 h need PM – Civil unlock).'],
  ['PM – Civil', 'Within 48 h', 'Verification & MB → Verify / Verify with change / Reject; milestones on the Milestones tab.'],
  ['Billing Engineer', 'Cut-off + 2 working days', 'Billing → RA bill → Prepare draft; Other recoveries / remarks; check Held from billing (VO / NCR).'],
  ['PM – Civil → PM – Commercial', 'Cut-off + 3 working days', 'Send to PM – Civil for check → approve → PM – Commercial approves → Submitted to client.'],
  ['Client / Accounts', 'Per contract; invoice + 1 day', 'Record client certification (line-wise cuts with reason) → Record payment; Billing reports for WIP, cuts, receivables.']] };

/* module guide used by the assistant and the SOP pages */
const APPGUIDE = {
  dashboard: 'Portfolio overview: order book, receivables, escalations, your approvals, open NCRs, DPRs received; project list and top escalations.',
  approvals: 'Approvals inbox: every request with requested time, target date and days left; approve or return with remarks. Items route by the approval limits in Setup › Approval rules (also shown in SOP library → Delegation of Authority).',
  alerts: 'Alerts & escalations raised automatically from SOP escalation clauses (who it goes to and why).',
  projects: 'Projects list and project page with tabs: Overview, Schedule, WBS & tasks, Contract & billing, Lifecycle & SOP, Team.',
  precon: 'Pre-construction: enquiry register and enquiry workspace — Documents & approvals, BOQ vs drawing check (items, trade take-off, AI check), Client queries & mail, Rate analysis, Quotation (versions, PDF/Excel), Project & WBS link.',
  ratelib: 'Rate analysis library: standard analyses with material, labour, lift (10% per 3 m), staging, PF/ESIC, wastage and profit.',
  wbstemplates: 'WBS templates with standard start day and days per element; assign to projects.',
  wbs: 'Project WBS: elements with quantity, planned start/end/days, revisions, progress; rebuild from quotation; plan / re-plan timeline.',
  tasks: 'Task manager: tasks by project and stage linked to WBS, with target dates.',
  raci: 'RACI matrix per project.', schedule: 'Schedule & look-ahead: baseline vs forecast Gantt and 2-week look-ahead (D-05/06).',
  diary: 'Daily site diary: + New DPR — quantities against open WBS elements, labour, material issue, photos, hindrances.',
  mb: 'Verification & MB: PM – Civil verification queue, returned lines, Measurement Book, milestones, MB abstract; unlock back-dated DPRs.',
  labour: 'Labour attendance and work allotment (D-09).', quality: 'Quality: inspection checklists from masters, test register, NCRs (link to WBS element to hold billing).',
  safety: 'Safety: inspections, permits, incidents (S-01 to S-09).', changes: 'Changes & RFIs: change requests (D-38), RFIs (D-16), drawing register (D-15).',
  procurement: 'Procurement & stores: indents, comparative statements & POs, GRN, issue & stock, DPR vs issue reconciliation.',
  cost: 'Cost control: budget vs actual by cost head, forecast at completion (D-03/04).',
  billing: 'Billing & collections: RA bill from verified MB, Contract baseline, Work done vs billing, client & contractor bills, Subcontractor bills (MB), Billing reports.',
  handover: 'Handover & DLP: snag list (D-45) and handover file (D-46).', reports: 'Reports: daily, weekly and monthly MIS with photos.',
  sops: 'SOP library: every workflow and SOP with detailed steps; Delegation of Authority thresholds.', documents: 'Document register: all 56 formats with step-by-step procedure.',
  masters: 'Masters: users, roles & access, templates, checklists.', settings: 'Settings: logo, company details, quotation format and extra fields.',
};

/* ---------- detailed SOP page ---------- */
const SOP_EXTRA = [SOP_BIL];
const sopAll = () => SOP.workflows.concat(SOP_EXTRA);
const sopKey = (w, s) => `${w.ent}|${w.n}|${s.name}`;
const sopSlug = k => btoa(unescape(encodeURIComponent(k))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const sopUnslug = s => { try { return decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))); } catch (x) { return ''; } };
function sopFind(k) { for (const w of sopAll()) for (const s of w.sops) if (sopKey(w, s) === k) return { w, s, x: SOPX[k] || { r: [], d: [], s: [], k: [], t: [] } }; return null; }
function sopText(k) { const f = sopFind(k); if (!f) return ''; const { w, s, x } = f; return `${s.name} (${w.ent === 'EPC' ? 'Matri Globe EPC' : 'Vardan in-house'}, WF ${w.n} ${w.title})\nObjective: ${s.objective}\nTrigger: ${s.trigger}\nResponsible: ${s.resp}\nApproval: ${s.approval}\nSteps:\n${s.steps.map((t, i) => { const d = x.s[i] || []; return `${i + 1}. ${t}${d.length ? ` — who: ${d[0]}; when: ${d[1]}; in the software: ${d[2]}` : ''}`; }).join('\n')}\nRecords: ${s.records}\nFormats: ${(x.d || []).join(', ')}\nEscalation: ${s.escalation}\nKPIs: ${(x.k || []).join('; ')}\nWatch-outs: ${(x.t || []).join(' ')}`; }
function sopPage(slug) {
  const k = sopUnslug(slug); const f = sopFind(k); if (!f) return head('SOP not found', '') + '<div class="empty">This SOP could not be found. <a href="#sops">Back to the SOP library</a></div>';
  const { w, s, x } = f; const sec = (id, t, body) => `<section class="sopsec" id="sx-${id}"><h3>${t}</h3>${body}</section>`;
  const roles = [...new Set((x.s || []).map(r => r[0]))];
  const ctl = (x.d || []).flatMap(c => { const d = SOP.docs.find(y => y.code === c); return d ? d.ctl.slice(0, 2).map(t => [c, t]) : []; });
  const others = w.sops.filter(y => y.name !== s.name);
  return `<div class="sopnav-top"><a href="#sops" class="backlnk">← SOP library</a></div>` + head(e(s.name), `${w.ent === 'EPC' ? 'Part B · Matri Globe Turnkey (EPC)' : 'Part A · Vardan Buildcon (in-house)'} · WF ${e(String(w.n))} ${e(w.title)}`, `${(x.r || []).slice(0, 2).map(r => `<a class="btn ${r === x.r[0] ? 'pri' : ''}" href="#${r}">Open ${e(TITLES[r] || r)}</a>`).join('')}<button class="btn" data-act="askSop" data-k="${e(k)}">Ask about this SOP</button>`) +
    `<div class="soplayout"><nav class="soptoc" aria-label="Sections">${[['at', 'At a glance'], ['flow', 'Process flow'], ['steps', 'Step-by-step'], ['roles', 'Roles'], ['records', 'Records & formats'], ['esc', 'Timelines & escalation'], ['ctl', 'Controls & KPIs'], ['rel', 'Related']].map(([a, t]) => `<a href="javascript:void 0" data-act="sopGo" data-v="${a}">${t}</a>`).join('')}</nav><div class="sopbody">` +
    sec('at', 'At a glance', `<dl class="kv"><dt>Objective</dt><dd>${e(s.objective)}</dd><dt>When it starts</dt><dd>${e(s.trigger)}</dd><dt>Responsible</dt><dd>${e(s.resp)}</dd><dt>Approves</dt><dd>${e(s.approval)}</dd><dt>Done in the software</dt><dd>${(x.r || []).map(r => `<a href="#${r}">${e(TITLES[r] || r)}</a>`).join(' · ') || '—'}</dd></dl>`) +
    sec('flow', 'Process flow', `<div class="sopflow">${s.steps.map((t, i) => `<div class="sf"><span class="sfn">${i + 1}</span><div><b>${e(t)}</b>${x.s[i] ? `<span class="sfw">${e(x.s[i][0])}</span>` : ''}</div></div>`).join('<i class="sfa" aria-hidden="true">↓</i>')}</div>`) +
    sec('steps', 'Step-by-step — who, when and how', `<ol class="sopsteps">${s.steps.map((t, i) => { const d = x.s[i]; return `<li><div class="ss-h"><b>${e(t)}</b></div>${d ? `<div class="ss-g"><div><span class="code">WHO</span>${e(d[0])}</div><div><span class="code">WHEN</span>${e(d[1])}</div><div class="ss-how"><span class="code">HOW IN THE SOFTWARE</span>${e(d[2])}</div></div>` : ''}</li>`; }).join('')}</ol>`) +
    sec('roles', 'Roles', `<div class="row" style="gap:6px;flex-wrap:wrap">${roles.map(r => `<span class="pill info">${e(r)}</span>`).join('') || '<span class="muted">See responsible / approves above.</span>'}</div><p class="sm muted" style="margin-top:8px">Full responsibility split per project: <a href="#raci">RACI matrix</a>. Approval limits: SOP library → Delegation of Authority.</p>`) +
    sec('records', 'Records & formats', `<p>${e(s.records)}</p><div class="stack" style="gap:6px">${(x.d || []).map(c => { const d = SOP.docs.find(y => y.code === c); return d ? `<div class="spread"><span><b>${e(c)}</b> ${e(d.name)} <span class="sm muted">· ${e(d.owner)} · ${e(d.freq)}</span></span><button class="btn sm" data-act="doc" data-code="${c}">Format & procedure</button></div>` : ''; }).join('')}</div>`) +
    sec('esc', 'Timelines & escalation', `${rule('<b>Escalation.</b> ' + e(s.escalation))}<ul class="sm">${(x.s || []).map((d, i) => `<li><b>Step ${i + 1}</b> — ${e(d[1])} (${e(d[0])})</li>`).join('')}</ul>`) +
    sec('ctl', 'Controls & KPIs', `<div class="grid g2"><div><span class="code">CONTROL POINTS</span><ul class="sm">${ctl.map(([c, t]) => `<li>${e(t)} <span class="muted">(${c})</span></li>`).join('') || '<li>Approval before the next step; records filed the same day.</li>'}${(x.t || []).map(t => `<li><b>${e(t)}</b></li>`).join('')}</ul></div><div><span class="code">KPIs</span><ul class="sm">${(x.k || []).map(t => `<li>${e(t)}</li>`).join('') || '<li>—</li>'}</ul></div></div>`) +
    sec('rel', 'Related', `<div class="row" style="gap:6px;flex-wrap:wrap">${others.map(y => `<a class="btn sm" href="#sop-${sopSlug(sopKey(w, y))}">${e(y.name)} →</a>`).join('')}<a class="btn sm" href="#sops">All SOPs</a></div><p class="sm muted" style="margin-top:8px">Workflow: ${w.flow.map(e).join(' → ')}</p>`) +
    `</div></div>`;
}
/* library cards and every other "sop" button open the full page */
const sopHref = (ent, n, name) => '#sop-' + sopSlug(ent + '|' + n + '|' + name);
const _vSopsX = V.sops;
V.sops = () => { const ent = sopEntCur(); const q = (S.sopQ || '').toLowerCase(); let s = _vSopsX();
  ['EPC', 'INH'].forEach(en => { const n0 = SOP.workflows.filter(w => w.ent === en).length; s = s.replace(new RegExp('(\\(' + (en === 'EPC' ? 'EPC' : 'In-house') + '\\) · )' + n0), '$1' + (n0 + SOP_EXTRA.filter(w => w.ent === en).length)); });
  SOP_EXTRA.filter(w => w.ent === ent && (!q || JSON.stringify(w).toLowerCase().includes(q) || w.sops.some(x => JSON.stringify(SOPX[sopKey(w, x)] || {}).toLowerCase().includes(q)))).forEach(w => {
    s += card(`<span class="code">WF ${w.n}</span> ${e(w.title)} <span class="pill info">${e(w.tag || 'new')}</span>`, `<p class="muted" style="margin:0 0 10px">${e(w.purpose)}</p><div class="flow">${w.flow.map(f => `<span>${e(f)}</span>`).join('')}</div><dl class="kv" style="margin-top:12px"><dt>Responsibility</dt><dd>${e(w.resp)}</dd><dt>Approval</dt><dd>${e(w.approval)}</dd><dt>Key documents</dt><dd>${e(w.docs)}</dd></dl><div class="row" style="margin-top:12px">${w.sops.map(x => `<button class="btn sm" data-act="sop" data-ent="${w.ent}" data-n="${w.n}" data-s="${e(x.name)}">${e(x.name)} →</button>`).join('')}</div>`); });
  return s.replace(/(<button class="btn sm") (data-act="sop")/g, '$1 title="Open the detailed SOP" $2'); };
Object.assign(ACT15, {
  sop: d => { location.hash = sopHref(d.ent, d.n, d.s); },
  sopGo: d => { const el = document.getElementById('sx-' + d.v); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
});
