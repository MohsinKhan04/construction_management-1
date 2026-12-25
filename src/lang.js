/* ================= Hinglish (owner's builder feedback, 13 Dec 2026) =================
   Each person can switch the screens to Hinglish (Hindi in Roman letters, site and sales words kept in English).
   Per browser: localStorage "pm-lang" = "hi" (Hinglish) or absent (English). Switched from the foot of the side menu
   (also on phones, under More) and in Settings → Appearance.
   How it works: after the page or a pop-up is drawn, text that exactly matches a phrase below is shown in Hinglish
   (LANG_HI, then the patterns in LANG_RX). Only what is on the screen changes — the data, saved values, PDFs, Excel files,
   messages to customers and other people's screens stay in English. A drop-down option keeps its English value.
   First screens covered (owner, 13 Dec 2026): Site Engineer (Today, DPR, tasks, attendance, labour, stores)
   and Sales Executive (My work, leads, follow-ups, visits, lead file and its forms), plus the menu and common buttons.
   Loaded last. */

const LANG_KEY = 'pm-lang';
const langGet = () => { try { return localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en'; } catch (x) { return 'en'; } };
const LANG_HI = {
  /* menu, groups and common */
  'Your work': 'Aapka kaam', 'Overview': 'Overview', 'Dashboard': 'Dashboard', 'Approvals': 'Approvals', 'Projects': 'Projects',
  'Daily site diary': 'Daily site diary (DPR)', 'Labour': 'Labour / mazdoor', 'Procurement & stores': 'Kharidi & store', 'Task manager': 'Kaam ki list (Tasks)',
  'Attendance & punch-in': 'Haaziri & punch-in', 'Site execution': 'Site ka kaam', 'Billing & money': 'Billing & paisa', 'Before work starts': 'Kaam shuru hone se pehle',
  'Handover': 'Handover', 'Reports': 'Reports', 'Knowledge': 'Jaankari', 'Planning': 'Planning', 'Procurement': 'Kharidi', 'Admin': 'Admin',
  'Equipment & machinery': 'Machinery', 'Quality': 'Quality', 'Safety': 'Safety', 'Changes, RFIs & submittals': 'Badlav, RFI & submittals',
  'SOP library': 'SOP library', 'File library': 'File library', 'Support & issues': 'Madad & shikayat', 'Open all groups': 'Saare group kholein',
  'Fold all groups': 'Saare group band karein', 'Show full menu': 'Poora menu dikhayein', 'Show my menu': 'Mera menu dikhayein',
  'Change password': 'Password badlein', 'Sign out': 'Sign out', '⇄ Switch account': '⇄ Account badlein', 'Home': 'Home', 'Tasks': 'Tasks', 'More': 'Aur',
  'Ask': 'Poochein', 'Alerts & escalations': 'Alerts & escalations', 'My work': 'Mera kaam', 'Sales & CRM': 'Sales & CRM', 'Pre sales': 'Pre sales',
  'Post sales': 'Post sales', 'Projects & units': 'Projects & units', 'Sales reports': 'Sales reports', 'Setup': 'Setup', 'Marketing': 'Marketing',
  '‹ Back': '‹ Wapas', 'Back': 'Wapas', 'Cancel': 'Cancel', 'Open': 'Khula', 'Open ›': 'Kholein ›', 'Closed': 'Band', 'Details ›': 'Poori jaankari ›', 'View': 'Dekhein', 'Search': 'Khojein', 'Done': 'Ho gaya',
  'Yes': 'Haan', 'No': 'Nahi', 'All': 'Sab', 'None': 'Koi nahi', 'Nil': 'Kuch nahi', 'Other': 'Anya', '— choose —': '— chunein —', 'Remarks': 'Remarks / tippani',
  'Notes': 'Notes', 'Date': 'Tareekh', 'Time': 'Samay', 'Time*': 'Samay*', 'Status': 'Status', 'Type': 'Prakaar', 'Project': 'Project', 'Progress': 'Pragati',
  'Waiting for you': 'Aapke liye baaki kaam', 'Nothing is waiting for you.': 'Aapke liye abhi koi kaam baaki nahi hai.', 'Nothing waiting.': 'Kuch baaki nahi.',
  'Today': 'Aaj', 'Tomorrow': 'Kal', 'Overdue': 'Der ho gayi', 'Due today': 'Aaj karna hai', 'Overdue only': 'Sirf der wale', 'Waiting': 'Intezaar mein',
  'Your projects': 'Aapke projects', 'All projects': 'Saare projects', 'Needs your attention': 'Aapko dekhna hai', 'Pending approvals': 'Baaki approvals',
  'Your approvals': 'Aapke approvals', 'nothing waiting': 'kuch baaki nahi', 'Inbox': 'Inbox', 'Back to my own view': 'Apne view par wapas',
  'No project yet.': 'Abhi koi project nahi.', 'No project yet': 'Abhi koi project nahi', 'Nothing recorded yet.': 'Abhi kuch record nahi hua.',
  'Search projects, POs, vendors, modules': 'Project, PO, vendor khojein', 'Search leads, bookings, projects, modules': 'Lead, booking, project khojein',

  /* Site Engineer — Today */
  '+ Daily report': '+ Daily report', 'Fill now': 'Abhi bharein', 'Site today': 'Aaj site par', 'No DPR yet': 'Abhi koi DPR nahi', 'Site diary': 'Site diary', 'Your DPRs – last 7 days': 'Aapki DPR – pichhle 7 din',
  '+ DPR': '+ DPR', '+ New DPR': '+ Nayi DPR', '+ Enter DPR': '+ DPR bharein', 'No DPR': 'DPR nahi bhari', 'No DPRs yet.': 'Abhi koi DPR nahi.',
  'Daily Progress Reports': 'Daily Progress Reports (DPR)', 'Hindrance Register': 'Rukawat register (Hindrance)', 'Hindrance': 'Rukawat', 'Photos': 'Photos',
  'Received': 'Mila', 'Approval': 'Approval', 'Approved': 'Approve ho gaya', 'Work done vs plan': 'Kiya gaya kaam vs plan', 'Activity affected': 'Kaunsa kaam ruka',
  'Days lost': 'Din gaye', 'Informed': 'Kisko bataya', 'Ongoing': 'Abhi chal raha', 'Weather': 'Mausam', 'Clear': 'Saaf', 'Sunny': 'Dhoop', 'Cloudy': 'Baadal',
  'Rain (intermittent)': 'Beech-beech mein baarish', 'Heavy rain': 'Tez baarish', 'Near-miss': 'Near-miss (bal-bal bache)',
  'More — company overview, escalations, site today': 'Aur — company overview, escalations, aaj site par',
  'More — site today, cash position, all pending approvals': 'Aur — aaj site par, cash, saare baaki approvals',

  /* DPR form */
  'DPR date': 'DPR ki tareekh', 'Required:': 'Zaroori:', 'Element': 'Kaam (element)', 'Scope': 'Kul kaam', 'Done to date': 'Ab tak hua', 'Balance': 'Baaki',
  '% complete': '% poora', 'Plan today': 'Aaj ka plan', 'Actual today': 'Aaj asal mein hua', 'Plan for tomorrow': 'Kal ka plan', 'Complete': 'Poora',
  'Above scope by': 'Scope se zyada', 'Open all elements': 'Saare kaam kholein', 'Plan for tomorrow — notes (optional)': 'Kal ka plan — notes (zaroori nahi)',
  'Site closed tomorrow (holiday / no work planned)': 'Kal site band (chhutti / koi kaam nahi)', 'Present': 'Haazir', 'Planned': 'Plan kiye', '+ Add trade': '+ Trade jodein',
  'Trade': 'Trade', 'Contractor': 'Contractor', '+ GRN (against PO or without PO)': '+ GRN (PO ke saath ya bina PO)', 'No material received today': 'Aaj koi maal nahi aaya',
  'No material issued today': 'Aaj koi maal issue nahi hua', '📷 Add photos from camera or gallery': '📷 Camera ya gallery se photo jodein',
  'JPEG/PNG · resized to 1024 px · a remark under each photo is optional': 'JPEG/PNG · har photo ke neeche remark likhna zaroori nahi',
  'Safety report not submitted': 'Safety report nahi bheji', '+ Report incident / near miss': '+ Incident / near miss batayein', '+ Daily safety report': '+ Daily safety report',
  'No incident / near miss today': 'Aaj koi incident / near miss nahi', '+ Test / check with report': '+ Test / check report ke saath',
  'Issue / hindrance': 'Samasya / rukawat', 'Escalated to': 'Kisko escalate kiya', '— escalate to —': '— kisko escalate karein —', 'Issue': 'Samasya',
  'Escalation': 'Escalation', '+ Add line': '+ Line jodein', 'Material short / needed in 3 days': 'Maal kam hai / 3 din mein chahiye',
  'Equipment (available / breakdown)': 'Machinery (chalu / kharab)', 'Drawings received / awaited': 'Drawing mili / intezaar', 'Other checks done today (optional)': 'Aaj ke aur checks (zaroori nahi)',
  'Submit for approval': 'Approval ke liye bhejein', 'Reason (scope increased…)': 'Kaaran (scope badha…)', 'Show 6 completed elements': '6 poore kaam dikhayein',
  '1 · WORK DONE TODAY AND PLAN FOR TOMORROW — PROJECT WBS · 15 open elements': '1 · AAJ KA KAAM AUR KAL KA PLAN — PROJECT WBS',
  '2 · LABOUR — PLANNED AND PRESENT (BOTH ENTERED BY THE SITE ENGINEER)': '2 · LABOUR — PLAN AUR HAAZIR (DONO SITE ENGINEER BHAREGA)',
  '5 · SITE PHOTOGRAPHS': '5 · SITE KI PHOTOS', '6 · SAFETY — FROM THE INCIDENT REPORTS AND THE DAILY SAFETY REPORT': '6 · SAFETY — INCIDENT REPORT AUR DAILY SAFETY REPORT SE',
  '7 · QUALITY — TESTS AND CHECKS OF THE DAY': '7 · QUALITY — AAJ KE TEST AUR CHECKS', '8 · HINDRANCES & ESCALATIONS — NAME THE PERSON IT IS ESCALATED TO': '8 · RUKAWAT & ESCALATION — JISKO BATAYA USKA NAAM',
  'work done, material received and issued (or tick “none today”), labour planned and present, at least 2 photos, plan for tomorrow.': 'kiya gaya kaam, aaya aur issue hua maal (ya “aaj kuch nahi” tick karein), labour plan aur haazir, kam se kam 2 photo, kal ka plan.',
  '— Site Engineer fills by 6:30 pm; PM – Civil approves (or returns with remarks) by 7 pm and forwards to MD.': '— Site Engineer shaam 6:30 tak bharega; PM – Civil 7 baje tak approve karega (ya remark ke saath wapas) aur MD ko bhejega.',
  'To start, fill in today\'s DPR with “+ New DPR” at the end of the site day.': 'Shuru karne ke liye, site ka din khatam hone par “+ Nayi DPR” se aaj ki DPR bharein.',
  'older than 7 days — record the reason in the hindrance register': '7 din se purana — kaaran rukawat register mein likhein',

  /* tasks, attendance, labour, stores */
  '+ New task': '+ Naya task', 'Open tasks': 'Khule tasks', 'Waiting for approval': 'Approval ka intezaar', 'Waiting for verification': 'Verification ka intezaar',
  'Completed on time': 'Samay par poora', 'Assigned to me': 'Mujhe diye gaye', 'Created by me': 'Maine banaye', 'To approve': 'Approve karne hain', 'To verify': 'Verify karne hain',
  'Watching': 'Nazar mein', 'Board': 'Board', 'List': 'List', 'In progress': 'Chal raha hai', 'In Progress': 'Chal raha hai', 'On hold': 'Ruka hua', 'On Hold': 'Ruka hua',
  'For verification': 'Verification ke liye', 'Task settings': 'Task settings', 'past due date': 'tareekh nikal gayi',
  'My punch-in': 'Mera punch-in', 'Team attendance': 'Team ki haaziri', 'Sites & radius': 'Sites & doori', 'Not punched in yet': 'Abhi punch-in nahi kiya',
  'Not punched': 'Punch nahi kiya', 'Punch in': 'Punch in karein', 'Punch out': 'Punch out karein', 'Your sites': 'Aapki sites', 'Map': 'Naksha',
  'Your attendance': 'Aapki haaziri', 'No punches yet.': 'Abhi koi punch nahi.', 'Labour & work allotment': 'Labour & kaam ka bantwara', 'Attendance by trade': 'Trade ke hisaab se haaziri',
  'Worker timesheets & wages': 'Mazdoor timesheet & mazdoori', 'Attendance': 'Haaziri', 'Man-days this month': 'Is mahine ke man-days', 'Contractors on site': 'Site par contractors',
  'Procurement & site stores': 'Kharidi & site store', '+ Indent': '+ Indent (maal ki maang)', 'Deliveries to receive': 'Aane wala maal', 'Material flow': 'Maal ka hisaab',
  'GRN at site': 'Site par GRN', 'Issue & stock': 'Issue & stock', 'Material': 'Maal', 'Book stock': 'Kitabi stock', 'Re-order': 'Dobara mangayein', 'no stock': 'stock nahi',
  'Stock OK': 'Stock theek', '+ GRN': '+ GRN (maal aaya)', '+ Issue slip': '+ Issue slip (maal diya)',

  /* Sales Executive */
  'Calls to make': 'Karne wale calls', 'Call': 'Call', 'Log outcome': 'Natija likhein', 'All follow-ups': 'Saare follow-ups', 'Site visits': 'Site visits',
  'Fill visit report': 'Visit report bharein', 'No-show': 'Nahi aaye', 'All visits': 'Saare visits', 'Fresh leads against target': 'Target ke saamne naye leads',
  'Leads': 'Leads', 'Units': 'Units', 'Bookings': 'Bookings', 'Follow-ups': 'Follow-ups', 'Visits': 'Visits', '+ Lead': '+ Lead', 'Import leads': 'Leads import karein',
  'Show it': 'Dikhayein', 'Pipeline board': 'Pipeline board', 'click a lead to open it': 'lead kholne ke liye click karein', 'Lead': 'Lead', 'Mobile': 'Mobile',
  'Source': 'Source', 'Requirement': 'Zaroorat', 'Stage': 'Stage', 'Assigned to': 'Kisko diya', 'Next action': 'Agla kadam', 'Interest': 'Ruchi',
  'Search name, mobile, ID': 'Naam, mobile, ID khojein', 'Done today': 'Aaj kiye', 'First call': 'Pehla call', 'First call overdue': 'Pehle call mein der',
  'Reschedule': 'Tareekh badlein', 'Call-back date': 'Call-back tareekh', 'Time slot': 'Samay', 'Purpose / last remark': 'Kaaran / aakhri remark',
  'Start calling — ': 'Call shuru karein — ', 'a follow-up closes when an outcome is logged on the lead': 'lead par natija likhne se follow-up band hota hai',
  'Visits planned today': 'Aaj ke visits', 'No-shows this month': 'Is mahine nahi aaye', 'Missed': 'Chhoot gaye', 'date passed, not closed': 'tareekh nikal gayi, band nahi hua',
  'Planned vs done this month': 'Is mahine plan vs hua', 'No visits in this list.': 'Is list mein koi visit nahi.', 'Today visits': 'Aaj ke visits', 'click a unit': 'unit par click karein',
  'Your customers': 'Aapke customers', 'No bookings of your customers yet — a booking made from one of your leads shows here.': 'Aapke customers ki abhi koi booking nahi — aapke lead se booking hogi to yahan dikhegi.',
  'Log call / activity': 'Call / activity likhein', 'Schedule visit': 'Visit fix karein', 'Hold a unit': 'Unit hold karein', 'Edit details': 'Jaankari badlein',
  'Mark as Lost': 'Lost mark karein', 'Unit of interest': 'Pasand ka unit', 'Cost sheet': 'Cost sheet', 'Planned / actual': 'Plan / asal', 'Attended by': 'Kaun gaya',
  'Feedback': 'Feedback', 'Lead created': 'Lead bana', 'Requirement noted': 'Zaroorat likhi', 'Self-scheduled': 'Khud fix kiya', 'After visit': 'Visit ke baad',
  'Activity': 'Activity', 'Meeting': 'Meeting', 'Note': 'Note', 'Call outcome': 'Call ka natija', 'Remark — what the customer said*': 'Remark — customer ne kya kaha*',
  'Not needed when the call was not answered': 'Call nahi utha to zaroori nahi', 'Next follow-up / call-back date*': 'Agla follow-up / call-back tareekh*',
  'For “Call-back requested”, the date the customer gave': '“Call-back” ke liye customer ki di hui tareekh', 'Morning (10–12)': 'Subah (10–12)', 'Afternoon (12–4)': 'Dopahar (12–4)',
  'Evening (4–8)': 'Shaam (4–8)', 'Exact time': 'Sahi samay', 'Next action type': 'Agle kadam ka prakaar', 'Visit': 'Visit',
  'Purpose (e.g. discuss with spouse, after salary)': 'Kaaran (jaise family se baat, salary ke baad)', 'Move lead to': 'Lead ko yahan le jayein', 'City*': 'Shehar*', 'City': 'Shehar',
  'Occupation*': 'Kaam-dhanda*', 'Occupation': 'Kaam-dhanda', 'Purpose*': 'Kaaran*', 'Purpose': 'Kaaran', 'Self use': 'Khud ke liye', 'Investment': 'Investment',
  'Expected closing date*': 'Deal kab tak hogi*', 'Closing remark': 'Closing remark', 'Visit date*': 'Visit tareekh*', 'Visit type': 'Visit ka prakaar', 'First visit': 'Pehla visit',
  'Family visit': 'Family visit', 'Sample flat visit': 'Sample flat visit', 'Office meeting': 'Office meeting', 'Sales person who will attend*': 'Kaun sales person jayega*',
  'Number of people coming': 'Kitne log aayenge', 'Pick-up required': 'Pick-up chahiye', 'Pick-up address*': 'Pick-up pata*', 'Pick-up time*': 'Pick-up samay*',
  'Units of interest': 'Pasand ke units', 'New lead': 'Naya lead', 'Name*': 'Naam*', 'Mobile*': 'Mobile*', 'Alternate mobile': 'Doosra mobile',
  'Checked against every lead as you type': 'Type karte hi saare leads se milaya jata hai', 'Project*': 'Project*', 'Source*': 'Source*', 'Campaign / ad name': 'Campaign / ad ka naam',
  'Referred by*': 'Kisne bheja*', 'Assigned to*': 'Kisko diya*', 'Budget range*': 'Budget*', 'Not specified': 'Nahi bataya', 'Unit type*': 'Unit type*',
  'First call / next follow-up on*': 'Pehla call / agla follow-up*', 'Add lead': 'Lead jodein', 'Next step': 'Agla kadam', 'Share the price and negotiate': 'Price batayein aur baat karein',
  'Connected – Interested': 'Baat hui – ruchi hai', 'Connected – Call-back requested (date given)': 'Baat hui – baad mein call (tareekh di)', 'Connected – Not interested': 'Baat hui – ruchi nahi',
  'CNR': 'CNR (call nahi utha)', 'Busy': 'Busy', 'Switched off': 'Phone band', 'Out of service': 'Number band', 'Wrong number': 'Galat number',
  'From enquiry to booking: leads, calls and follow-ups, site visits and the unit inventory.': 'Enquiry se booking tak: leads, calls aur follow-ups, site visits aur units.',
  'After the booking: documents and loans, demand letters, receipts and ageing.': 'Booking ke baad: documents aur loan, demand letter, receipts aur ageing.',
  'confirmation call the day before · close every visit by the end of the next day': 'ek din pehle confirmation call · har visit agle din tak band karein',
  'The mobile numbers and the email are checked against every project. A mobile number or email already in the system is added to that lead as a re-enquiry.': 'Mobile aur email saare projects mein milaye jaate hain. Jo number ya email pehle se hai, woh usi lead mein re-enquiry ki tarah judta hai.',
  'Send the cost sheet of the unit they liked; then choose "Negotiation" in Log call / activity with the expected closing date.': 'Pasand ke unit ki cost sheet bhejein; phir Call / activity likhein mein "Negotiation" chunein aur deal ki tareekh dalein.',
  'Every open lead needs a next follow-up (usability review)': 'Har khule lead ka agla follow-up zaroori hai',

  /* second pass after the screen check */
  'At risk': 'Khatre mein', 'Delayed': 'Late', 'On track': 'Samay par', 'none over 7 days': '7 din se purana koi nahi', 'all received': 'sab mil gayi',
  'Category: all': 'Category: sab', 'Status: all': 'Status: sab', 'Priority: all': 'Priority: sab', 'Overdue: all': 'Der: sab', 'Low': 'Kam', 'Medium': 'Madhyam', 'High': 'Zyada', 'Critical': 'Bahut zaroori',
  'Returned': 'Wapas aaya', 'Rejected': 'Mana kiya', 'Assigned': 'Diya gaya', 'Reopened': 'Dobara khula', 'Cancelled': 'Radd', 'By project & stage': 'Project & stage ke hisaab se',
  'Punch in and out from your phone at the site gate. The app checks your GPS position against the site location; punches away from site or without location are flagged for your manager.': 'Site gate par apne phone se punch in aur punch out karein. App aapki GPS location site se milata hai; site se door ya bina location ke punch manager ko dikhte hain.',
  'Attendance by trade – last 6 working days': 'Trade ke hisaab se haaziri – pichhle 6 din', 'Mason': 'Mistri', 'Carpenter': 'Carpenter (badhai)', 'Helper': 'Helper (beldar)',
  'vs deployment plan': 'plan ke saamne', 'from attendance': 'haaziri se', 'compliance checked monthly': 'compliance har mahine check',
  'No delivery is due in the next two days. Record a GRN whenever material arrives (+ GRN at the top).': 'Agle do din mein koi maal nahi aana. Jab bhi maal aaye, GRN bharein (upar + GRN).',
  'Indents': 'Indents (maal ki maang)', 'Opening': 'Shuru ka stock', 'Ordered (': 'Order kiya (', 'Received (': 'Mila (', 'Issued (': 'Diya (', 'Direct to pour': 'Seedha dhalai mein',
  'More — procurement chain and store figures': 'Aur — kharidi aur store ke aankde', 'WBS from template': 'Template se WBS',
  'Sales person': 'Sales person', 'Due till today': 'Aaj tak hona tha', 'Leads got': 'Leads mile', 'Short by': 'Kitne kam', 'Needed per working day': 'Har din kitne chahiye',
  'from the approved targets (Setup → Targets)': 'approved targets se (Setup → Targets)', 'Checks: none': 'Checks: koi nahi', 'Awaiting approval': 'Approval ka intezaar',
  'Rescheduled 3+ times': '3+ baar tareekh badli', 'No next action': 'Agla kadam nahi', 'First call due': 'Pehla call baaki', 'Can be marked Lost': 'Lost ho sakte hain', 'Customer requested': 'Customer ne kaha',
  'This week': 'Is hafte', 'Rescheduled': 'Tareekh badli', 'Completed': 'Poore', 'Upcoming': 'Aane wale', 'Documents pending': 'Documents baaki', 'Before agreement': 'Agreement se pehle',
  'Agreement registered': 'Agreement register hua', 'Available': 'Available (khaali)', 'On Hold': 'Hold par', 'Customer call-backs kept on the day': 'Customer ke call-back usi din kiye',
  'Type / source': 'Prakaar / source', 'Resch.': 'Tareekh badli', 'feeds the funnel target report': 'funnel target report mein judta hai', 'click a booking for the customer file': 'customer file ke liye booking par click karein',
  'Search customer, unit, mobile': 'Customer, unit, mobile khojein', 'Sales booked': 'Booking hui', 'Collected': 'Paise mile', 'Demands to raise': 'Demand bhejni hai', 'nothing to raise': 'kuch nahi',
  'Customers overdue': 'Customer ke baaki paise', 'nothing overdue': 'kuch der nahi', 'documents up to date': 'documents poore', 'SITE VISITS (T3)': 'SITE VISITS (T3)', 'ACTIVITY TIMELINE': 'ACTIVITY KA HISAAB',
  'Salaried – Private': 'Naukri – private', 'Salaried – Govt': 'Naukri – sarkari', 'Business': 'Business / dhanda', 'To fix a visit use': 'Visit fix karne ke liye',
  '; for Won or Lost use those buttons on the lead.': '; Won ya Lost ke liye lead par wahi button dabayein.', 'Revisit': 'Dobara visit',
  'New broker — name (only if not in the list)': 'Naya broker — naam (agar list mein nahi)', 'New broker — mobile': 'Naya broker — mobile', '— choose, or add a new broker below —': '— chunein, ya neeche naya broker jodein —',
  'No project is assigned to you yet. Ask the administrator to tick your projects in Setup › People & access.': 'Aapko abhi koi project nahi diya gaya. Administrator se kahein ki Setup › People & access mein aapke projects tick karein.',
  'No project is assigned to you yet. Ask the administrator to tick your projects in Setup › People & access, or to name you as Site Engineer on the project.': 'Aapko abhi koi project nahi diya gaya. Administrator se kahein ki Setup › People & access mein aapke projects tick karein, ya project par aapko Site Engineer banayein.',
  /* My preferences (ux14.js): every person opens it from their name */
  'My preferences': 'Meri pasand', 'Change my password': 'Apna password badlein', 'Take the tour': 'App ka tour lein', 'Account': 'Account', 'Phone notifications': 'Phone par suchna', 'Open my preferences': 'Meri pasand kholein', 'Light or dark': 'Light ya dark',
  'Units are sold from here. Prices, unit details and cost sheets are changed in': 'Units yahan se bechte hain. Price, unit ki jaankari aur cost sheet badalne ke liye:',
  'Show every unit with its price': 'Har unit ki price dikhayein', 'Area sq ft': 'Area sq ft', 'List price': 'List price', 'fixed by booking': 'booking se fix',

  /* Hinglish switch */
  'Hinglish': 'Hinglish', 'Language': 'Bhasha',
  /* construction screens: plain intros and the main buttons (UX pass, 14 Dec 2026) */
  'How this works': 'Yeh kaise kaam karta hai', '+ DPR': '+ DPR (daily report)', 'Record receipt': 'Paisa aaya — darj karein', 'Review approvals': 'Approvals dekhein',
  'Punch in and out from your phone at the site gate.': 'Site gate par apne phone se punch in aur punch out karein.',
  'The daily progress report of each site, filled by the Site Engineer every evening.': 'Har site ki daily progress report, jo Site Engineer roz shaam bharta hai.',
  'Workers on site each day, the work given to each gang and their wages.': 'Roz site par mazdoor, har gang ko diya gaya kaam aur unki mazdoori.',
  'Buy material for site and follow it until it is used.': 'Site ke liye maal kharidein aur use hone tak uska hisaab rakhein.',
  'Tasks for you and your team, each linked to the project work it belongs to.': 'Aapke aur aapki team ke kaam — har kaam apne project ke kaam se juda hai.',
  'Inspections, material tests and quality problems (NCRs) on each site.': 'Har site ki jaanch, maal ke test aur quality ki problems (NCR).',
  'Daily safety checks, toolbox talks, work permits and incidents on each site.': 'Har site ki roz ki safety jaanch, toolbox talk, work permit aur haadse.',
  'Machines on each site: hours worked, idle time, fuel, servicing, breakdowns and hire charges.': 'Har site ki machines: kitne ghante chali, khali samay, diesel, servicing, kharabi aur kiraya.',
  'Questions to the client (RFIs), change requests, submittals and drawings.': 'Client se sawaal (RFI), badlav ki maang, submittals aur drawings.',
  'Check the quantities reported from site before they are billed.': 'Site se aayi quantity ko bill banne se pehle check karein.',
  'Everything waiting for a decision. Open an item, then approve it or return it with a remark.': 'Faisle ke liye ruki har cheez. Kholein, phir approve karein ya remark ke saath wapas bhejein.',

  /* step bars and "Next step" boxes (construction screens, phase 2) */
  'Show fewer': 'Kam dikhayein', 'Nothing is waiting for you here.': 'Yahan aapke liye kuch baaki nahi.', 'Receipt (GRN)': 'Maal aaya (GRN)',
  'Reconcile': 'Hisaab milayein', 'Purchase order': 'Purchase order (PO)', 'you: not punched in': 'aap: punch in nahi kiya', 'all filed today': 'aaj sab bhar di',
  'waiting for you': 'aapke liye baaki', 'none waiting': 'koi baaki nahi', 'Work verified (MB)': 'Kaam verify hua (MB)', 'to verify': 'verify karna hai',
  'nothing to verify': 'verify karne ko kuch nahi', 'In the RA bill': 'RA bill mein', 'Raised': 'Raise hua', 'Acknowledged': 'Maan liya (Acknowledged)',
  'Disposition': 'Disposition (faisla)', 'Rework': 'Rework (dobara kaam)', 'Verification': 'Verification (jaanch)', 'to acknowledge': 'acknowledge karna hai',
  'disposition to decide': 'faisla karna hai', 'root cause & CAPA due': 'root cause & CAPA dena hai', 'in progress': 'chal raha hai',
  'QE to verify': 'QE ko jaanch karni hai', 'Show every NCR': 'Saare NCR dikhayein', 'No NCR is waiting for you.': 'Aapke liye koi NCR baaki nahi.',
  'Inspections': 'Inspections (jaanch)', 'Change request': 'Change request (badlav)', 'Cost & time impact': 'Kharche aur samay par asar',
  'Baseline revised': 'Baseline badli', 'locked': 'lock hai', 'Nothing in changes is waiting for you.': 'Badlav mein aapke liye kuch baaki nahi.',
  'Before handover': 'Handover se pehle', 'In the defect liability period': 'Defect liability period mein', 'Snags closed': 'Snags band',
  'Handed over': 'Handover ho gaya', 'Retention released': 'Retention release', 'recorded': 'record hue', 'none recorded': 'koi record nahi',
  'walk the site with the client': 'client ke saath site par ghoomein', 're-verified': 'dobara check hue', 'all available': 'sab mil gaye', 'not ready': 'taiyaar nahi',
  'starts at handover': 'handover ke baad shuru', 'after the DLP': 'DLP ke baad', 'handover gate passed': 'handover gate paar', 'Show the snags': 'Snags dikhayein',
  'Open the handover file': 'Handover file kholein',

  /* menu and page layout (construction screens, phase 3) */
  'More ▾': 'Aur ▾', 'More actions': 'Aur options', 'Show fewer figures': 'Kam aankde dikhayein', 'Show more': 'Aur dikhayein', 'Show': 'Dikhayein',
  'Glossary': 'Shabdkosh (Glossary)', 'Words explained': 'Shabdon ka matlab', 'All tasks': 'Saare tasks', 'Money': 'Paisa',
  'Open on site': 'Site par baaki', 'See every stage': 'Saare stage dekhein', 'Act today': 'Aaj karein', 'Same-day attention': 'Aaj hi dekhna hai',
  'Late — escalated': 'Der — upar bheja gaya', 'Past the time the SOP allows; now with the next level': 'SOP ke samay se der; ab agle level ke paas',
  'Follow up': 'Follow up karein', 'Coming due or needs a follow-up': 'Jaldi karna hai ya follow-up chahiye', 'Addressed to me': 'Mere liye',
  'No open alerts.': 'Koi khula alert nahi.', 'Submitted': 'Bhej diya', 'Verified': 'Verify hua',
  'Last 14 days': 'Pichhle 14 din', 'all filed': 'sab bhari', 'due': 'aaj', 'approved': 'approve hui', 'waiting for approval': 'approval ka intezaar',
  'returned': 'wapas aayi', 'no DPR': 'DPR nahi', 'Click a day to open its DPR or to enter a missing one.': 'Din par click karein — uski DPR khulegi, ya chhooti DPR bharein.',
  'Latest daily reports': 'Haal ki daily reports', 'Show only the latest 7': 'Sirf latest 7 dikhayein', 'Days without a DPR — last 30 days': 'Pichhle 30 din — jin dinon DPR nahi bhari',
  'Daily reports': 'Roz ki reports', 'Incidents': 'Incidents (durghatna)', 'Report incident': 'Incident report karein', 'Points OK': 'Points theek', 'Result': 'Natija', 'Signed': 'Sign hua',
  'Daily log': 'Roz ka log', 'Breakdown / service': 'Kharabi / service', '+ Breakdown / service': '+ Kharabi / service', '+ Log entry': '+ Entry likhein',
  /* long pages and phone (construction screens, phase 4): quick DPR, long lists, "Sign in as" bar */
  'How this works ▾': 'Yeh kaise kaam karta hai ▾', 'Hide ▴': 'Chhupayein ▴', '✓ Everything required is filled': '✓ Sab zaroori bhar diya',
  'Submit for approval below.': 'Ab neeche approval ke liye bhejein.', 'Work done': 'Kaam hua', 'Material received': 'Maal aaya', 'Material issued': 'Maal issue hua',
  '+ Add a hindrance or escalation': '+ Rukawat ya escalation jodein', 'More details': 'Aur jaankari',
  '— quality checks, material short, equipment, drawings, notes (optional)': '— quality checks, maal kam, equipment, drawings, notes (zaroori nahi)',
  '7 · HINDRANCES & ESCALATIONS — NAME THE PERSON IT IS ESCALATED TO': '7 · RUKAWAT & ESCALATION — JISKO BATAYA USKA NAAM',
  '8 · QUALITY — TESTS AND CHECKS OF THE DAY': '8 · QUALITY — AAJ KE TEST AUR CHECKS', 'Back to me': 'Apne view par',
  /* alerts and path, 15 Dec 2026 */
  'Open NCR': 'NCR kholein', 'Open task': 'Task kholein', 'Open incident': 'Incident kholein', 'Open submittal': 'Submittal kholein', 'Open bill': 'Bill kholein',
  'Open indent': 'Indent kholein', 'Open approval': 'Approval kholein', 'Open enquiry': 'Enquiry kholein', 'Urgency': 'Kitna zaroori', 'With': 'Kiske paas', 'Rule': 'Niyam', 'Reference': 'Reference no.',
  'Go to the bill': 'Bill par jaayein', 'Go to the RFI': 'RFI par jaayein', 'Go to the cube tests': 'Cube test par jaayein', 'Go to the RFQ': 'RFQ par jaayein', 'Go to the schedule': 'Schedule par jaayein',
  'Go to Handover & DLP': 'Handover & DLP par jaayein', 'Nothing here. Choose another tab above.': 'Yahan kuch nahi. Upar doosra tab chunein.',
  'Open the full request': 'Poori request kholein', 'Raised by': 'Kisne bheja', 'Waiting for': 'Kiske paas ruka hai', 'Amount': 'Rakam'
};
/* words that mean an action on a button but a state elsewhere ("Open" button = Kholein, "Open" status = Khula) */
/* clean-up of 22 Dec 2026 (ux21.js): menu items and page tabs */
Object.assign(LANG_HI, { 'To do': 'Karne ke kaam', 'Site': 'Site', 'Quality & safety': 'Quality & safety', 'Changes': 'Badlav (Changes)', 'Billing': 'Billing', 'Finance': 'Paisa (Finance)',
  'Library': 'Library', 'Help': 'Madad', 'Settings': 'Settings', 'Site diary': 'Site diary (DPR)', 'Attendance': 'Haaziri', 'Equipment': 'Machine', 'Tasks': 'Kaam (Tasks)',
  'Alerts': 'Chetavni (Alerts)', 'Plan': 'Plan', 'Files': 'Files', 'Team': 'Team', 'Money collected': 'Paisa mila (collected)', 'Money received': 'Paisa mila (received)',
  'Status, this week and escalations ▾': 'Status, is hafte ka kaam aur escalations ▾', 'Hide details': 'Details band karein', 'Site location': 'Site location',
  'pending ↗': 'baaki ↗', 'for you ↗': 'aapke liye ↗', 'Punch in': 'Punch in', 'Full dashboard ›': 'Poora dashboard ›', 'Full Today page ›': 'Poora Today page ›', '‹ Simple home': '‹ Saral home', 'More actions': 'Aur kaam', 'ⓘ How this works': 'ⓘ Yeh kaise kaam karta hai', 'This page': 'Yeh page',
  'Not started': 'Shuru nahi hua', 'Activities': 'Activities', 'What it affects': 'Iska asar kis par', 'Forecast': 'Anumaan', 'Forecast finish': 'Anumaanit khatam', 'Days late': 'Kitne din late', 'Indent / PO': 'Indent / PO', 'No indent': 'Indent nahi', 'Show all': 'Sab dikhayein',
  'BOQ entered': 'BOQ daala gaya', 'Set site location': 'Site location set karein', 'Use my location for the site': 'Meri location ko site banayein', 'Set the site location for punch-in': 'Punch-in ke liye site location set karein',
  'Show figures': 'Aankde dikhayein', 'Hide figures': 'Aankde chhupayein', 'Sign out': 'Sign out', 'Company overview': 'Company ka haal',
  'Material management': 'Maal (Material)', 'Approved indents': 'Approved indent',
  'Ask for material, receive it at site, issue it to the work and keep the stock right.': 'Maal maangiye, site par receive kijiye, kaam ke liye issue kijiye aur stock sahi rakhiye.' });
const LANG_BTN = { 'Open': 'Kholein', 'Close': 'Band karein', 'Save': 'Save karein', 'Submit': 'Bhejein', 'Edit': 'Badlein', 'Delete': 'Hatayein', 'Change': 'Badlein',
  'View': 'Dekhein', 'Schedule': 'Fix karein', 'Clear': 'Clear', 'Call': 'Call karein', 'Done': 'Ho gaya', 'Reschedule': 'Tareekh badlein', 'Log': 'Likhein' };
/* patterns for text with a number or a name in it — the number / name is kept as it is */
const LANG_RX = [
  [/^Today's daily report — (.+)$/, 'Aaj ki daily report — $1'],
  [/^Not filed yet · due by (.+)$/, 'Abhi nahi bhari · $1 tak bharni hai'],
  [/^(.+) · (\d+) things? waiting for you$/, '$1 · aapke liye $2 kaam baaki'],
  [/^(.+) · nothing waiting for you$/, '$1 · aapke liye kuch baaki nahi'],
  [/^(\d+) things? waiting for you, across every project — the most urgent first\.$/, 'Saare projects mein $1 kaam baaki — sabse zaroori pehle.'],
  [/^Overdue (\d+) d$/, '$1 din der'], [/^(\d+) d left$/, '$1 din baaki'], [/^due (\d{1,2} \w{3}(?: \d{4})?)$/, '$1 tak'],
  [/^(\d+) due today$/, '$1 aaj karne hain'], [/^(\d+) first calls? overdue$/, '$1 pehle call mein der'], [/^(\d+) missed — not closed$/, '$1 chhoot gaye — band nahi'],
  [/^(\d+) of (\d+) working days reported$/, '$2 mein se $1 din ki DPR bhari'], [/^(\d+) missing$/, '$1 baaki'],
  [/^(\d+) reports · click a row to open$/, '$1 reports · kholne ke liye line par click karein'],
  [/^(\d+) leads? (?:is|are) waiting for the first call$/, '$1 lead pehle call ka intezaar kar rahe hain'],
  [/^— it is due within (\d+) hours of the enquiry\.$/, '— enquiry ke $1 ghante ke andar karna hai.'],
  [/^Start calling — (.+)$/, 'Call shuru karein — $1'], [/^Log activity · (.+)$/, 'Activity likhein · $1'], [/^Schedule visit · (.+)$/, 'Visit fix karein · $1'],
  [/^Visit was planned for (.+) — report it or mark a no-show$/, 'Visit $1 ko tha — report bharein ya "nahi aaye" mark karein'],
  [/^First call overdue — enquiry of (.+)$/, 'Pehle call mein der — enquiry $1 ki'], [/^Next step · (.+)$/, 'Agla kadam · $1'],
  [/^No GRN recorded for (.+) on (.+)\.$/, '$1 ke liye $2 ko koi GRN nahi.'], [/^No issue slip for (.+) on (.+)\.$/, '$1 ke liye $2 ko koi issue slip nahi.'],
  [/^No incident or near miss reported for (.+)\.$/, '$1 ko koi incident ya near miss nahi.'], [/^No test recorded for (.+)\.$/, '$1 ko koi test nahi.'],
  [/^Call (\d{1,2} \w{3}(?: \d{4})?)$/, 'Call $1'], [/^within (\d+) m$/, '$1 m ke andar'],
  [/^1 · WORK DONE TODAY AND PLAN FOR TOMORROW — PROJECT WBS · (\d+) open elements$/, '1 · AAJ KA KAAM AUR KAL KA PLAN — PROJECT WBS · $1 kaam baaki'],
  [/^(\d+) open$/, '$1 baaki'], [/^(\d+) open · (\d+) planned today$/, '$1 baaki · $2 aaj ke plan mein'], [/^(\d+) confirmed$/, '$1 pakke'],
  [/^ ?for (.+) — the daily safety report is filled in Safety management\.$/, ' $1 ke liye — daily safety report Safety management mein bharte hain.'],
  [/^— keep (.+) —$/, '— $1 hi rakhein —'], [/^(\d+) BHK units first · tap to pick one or more$/, 'Pehle $1 BHK units · ek ya zyada chunne ke liye tap karein'],
  [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) · (Clear|Sunny|Cloudy|Rain \(intermittent\)|Heavy rain)$/, (m, d, w) => d + ' · ' + LANG_HI[w]],
  /* step bars and "Next step" boxes (construction screens, phase 2) */
  [/^Show all (\d+)$/, 'Saare $1 dikhayein'], [/^(\d+) waiting for you$/, 'aapke liye $1 baaki'],
  [/^(\d+) waiting for approval$/, '$1 approval ke intezaar mein'], [/^(\d+) returned$/, '$1 wapas aaye'], [/^(\d+) being bought$/, '$1 ki kharidi chal rahi hai'], [/^(\d+) to approve$/, '$1 approve karne hain'],
  [/^(\d+) not yet received$/, '$1 abhi tak nahi aaye'], [/^(\d+) due in 2 days$/, '$1 do din mein aane hain'], [/^(\d+) below re-order level$/, '$1 re-order level se neeche'],
  [/^you: in at (.+)$/, 'aap: $1 par aaye'], [/^(\d+) not filed today$/, '$1 ki aaj nahi bhari'], [/^to verify · (\d+) older than 48 h$/, 'verify karna hai · $1 purane (48 ghante se zyada)'],
  [/^(\d+) not acknowledged in 24 h$/, '$1 ka 24 ghante mein jawab nahi'], [/^(\d+) past the target date$/, '$1 target date se der'], [/^(\d+) rework to start$/, '$1 rework shuru karna hai'],
  [/^(\d+) with the QE$/, '$1 QE ke paas'], [/^(\d+) concession with the MD$/, '$1 concession MD ke paas'], [/^(\d+) for the Planning Head$/, '$1 Planning Head ke paas'],
  [/^(\d+) open · (\d+) over (\d+) days$/, '$1 baaki · $2 ko $3 din se zyada'], [/^(\d+) with the client$/, '$1 client ke paas'], [/^(\d+) reply overdue$/, '$1 ka jawab der se'], [/^(\d+) to acknowledge$/, '$1 ko acknowledge karna hai'],
  [/^with (PM – Civil|MD|Project Planning Head|PM – Commercial|Quality Engineer)$/, '$1 ke paas'],
  /* menu and page layout (construction screens, phase 3) */
  [/^(\d+) days? missing$/, '$1 din ki DPR nahi'], [/^Show (\d+) more$/, '$1 aur dikhayein'], [/^Show (\d+) more figures?$/, '$1 aur aankde dikhayein'],
  [/^(\d+) of (\d+) · click a row to open$/, '$2 mein se $1 · kholne ke liye line par click karein'],
  /* long pages and phone (construction screens, phase 4) */
  [/^Required · (\d+) of (\d+)$/, 'Zaroori · $2 mein se $1'], [/^Next: (.+) ›$/, (m, a) => 'Agla: ' + (Object.prototype.hasOwnProperty.call(LANG_HI, a) ? LANG_HI[a] : a) + ' ›'], [/^Go to (.+)$/, (m, a) => (Object.prototype.hasOwnProperty.call(LANG_HI, a) ? LANG_HI[a] : a) + ' par jaayein'],
  [/^Plan today (.+?) · balance (.+?)(?: · (.+) done)?$/, (m, p, b, c) => 'Aaj ka plan ' + p + ' · baaki ' + b + (c ? ' · ' + c + ' hua' : '')],
  [/^(\d+) of (\d+)$/, '$2 mein se $1'], [/^All (\d+) shown$/, 'Saare $1 dikh rahe hain'], [/^Show the first (\d+)$/, 'Sirf pehle $1 dikhayein'],
  [/^Viewing as (.+)$/, '$1 ke roop mein dekh rahe hain'],
  [/^You are viewing the app as (.+)\. Anything you do here is recorded as done by you, (.+)\.$/, 'Aap app ko $1 ke roop mein dekh rahe hain. Yahan jo bhi karenge, woh aapke ($2) naam par darj hoga.'],
  [/^You are viewing the app as (.+)\.$/, 'Aap app ko $1 ke roop mein dekh rahe hain.'],
  [/^Anything you do here is recorded as done by you, (.+)\.$/, 'Yahan jo bhi karenge, woh aapke ($1) naam par darj hoga.'],
  [/^(.+?) · (\d+)$/, (m, a, n) => Object.prototype.hasOwnProperty.call(LANG_HI, a) ? LANG_HI[a] + ' · ' + n : m],
];

let LANG_ON = langGet() === 'hi';
function langTxt(t, btn) {
  const s = t.replace(/\s+/g, ' ').trim(); if (!s || s.length > 400) return null;
  if (btn && Object.prototype.hasOwnProperty.call(LANG_BTN, s)) return LANG_BTN[s] === s ? null : t.replace(s, LANG_BTN[s]);
  if (Object.prototype.hasOwnProperty.call(LANG_HI, s)) return LANG_HI[s] === s ? null : t.replace(s.trim(), LANG_HI[s]);
  if (s.endsWith('*') && LANG_HI[s.slice(0, -1)]) return t.replace(s, LANG_HI[s.slice(0, -1)] + '*');
  for (const [re, to] of LANG_RX) if (re.test(s)) { const r = s.replace(re, to); return r === s ? null : t.replace(s, r); }
  return null;
}
/* text typed by people (names, remarks) never matches a whole phrase above except by chance; inputs, text areas and what people type are never touched */
const LANG_SKIP = 'script,style,textarea,input,[contenteditable],code,.nolang,#chat,.chat';
function langApply(root) {
  if (!LANG_ON || !root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && !n.parentElement.closest(LANG_SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
  const L = []; let n; while ((n = w.nextNode())) L.push(n);
  L.forEach(x => { if (x.__hi === x.nodeValue) return; const p = x.parentElement; if (p && p.tagName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.textContent); /* the option keeps its English value */
    const r = langTxt(x.nodeValue, !!(p && p.closest('button,a.btn,.btn,[role=tab]'))); if (r != null) { x.nodeValue = r; } x.__hi = x.nodeValue; });
  (root.querySelectorAll ? root.querySelectorAll('[placeholder],[aria-label],[title]') : []).forEach(el => ['placeholder', 'title'].forEach(a => { const v = el.getAttribute(a); if (!v || el.dataset['hi' + a] === v) return; const r = langTxt(v, el.matches('button,a.btn,.btn')); if (r != null) el.setAttribute(a, r); el.dataset['hi' + a] = el.getAttribute(a); }));
}
const LANG_MO = typeof MutationObserver !== 'undefined' ? new MutationObserver(ms => { if (!LANG_ON) return; ms.forEach(m => m.addedNodes.forEach(x => { const el = x.nodeType === 1 ? x : x.parentElement; if (el && el.isConnected) langApply(el); })); }) : null;
function langSet(v) {
  try { if (v === 'hi') localStorage.setItem(LANG_KEY, 'hi'); else localStorage.removeItem(LANG_KEY); } catch (x) { /* private window: this visit only */ }
  LANG_ON = v === 'hi'; document.documentElement.lang = LANG_ON ? 'hi-Latn' : 'en';
  if (LANG_ON) { if (LANG_MO) LANG_MO.observe(document.body, { childList: true, subtree: true }); } else if (LANG_MO) LANG_MO.disconnect();
  render(); if (LANG_ON) langApply(document.body);
}

/* the switch: foot of the side menu (on phones the menu is under More) and Settings → Appearance */
const langBtn = () => `<button type="button" class="btn sm nolang" data-act="langSet" data-v="${LANG_ON ? 'en' : 'hi'}" title="${LANG_ON ? 'Show the screens in English' : 'Screens ko Hinglish mein dikhayein'}">${LANG_ON ? 'English' : 'Hinglish'}</button>`;
render = (o => function () { const r = o.apply(this, arguments); try { const ft = document.querySelector('.uxnavft'); if (ft && !ft.querySelector('[data-act=langSet]')) ft.insertAdjacentHTML('beforeend', langBtn()); if (LANG_ON) langApply(document.body); } catch (x) { console.warn('lang', x); } return r; })(render);
V.settings = (o => () => o() + card('Language · Bhasha', `<p class="sm" style="margin:0 0 10px">Show the screens in English or in Hinglish (Hindi in Roman letters, site and sales words stay in English). Only your screen on this device changes — saved records, PDFs, Excel files and other people's screens stay in English.</p><div class="row nolang" style="gap:8px;flex-wrap:wrap">${[['en', 'English'], ['hi', 'Hinglish']].map(([k, t]) => `<button type="button" class="btn${(LANG_ON ? 'hi' : 'en') === k ? ' sel' : ''}" data-act="langSet" data-v="${k}">${t}</button>`).join('')}</div>`))(V.settings);
ACT15.langSet = d => { langSet(d.v); toast(d.v === 'hi' ? 'Screens ab Hinglish mein' : 'Screens are in English'); };
if (LANG_ON) { document.documentElement.lang = 'hi-Latn'; if (LANG_MO && document.body) LANG_MO.observe(document.body, { childList: true, subtree: true }); }
