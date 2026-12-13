/* ================= Sales & CRM: own bookings, leads in bulk, the first call within the set hours (owner, 13 Dec 2026) =================
   Loaded last of the feature files (after notify5.js, whose notification list it adds to, and after every file that adds booking actions).
   A. A Sales Executive works only on the bookings of their own customers (the rule is bkSeen in crm.js — lists, counts,
      search, reports and alerts already leave the others out); this guard stops another person's booking, its demand
      letters and receipts being opened from a link.
   B. "Import leads": many leads at once — a Facebook lead download, a housing society list, any Excel / CSV file or rows
      pasted from a sheet — with only the name and the mobile number; the requirement and budget are asked on the first
      call. Rows that are already leads get a re-enquiry (as on the New lead form) or are left alone; repeated and invalid
      rows are left out and listed. Every import is kept in S.crmImports and can be undone while its leads are untouched.
   C. A lead not called within the first-call time (Settings: slaHrs, default 2 hours) raises a notification for its owner
      and for the Sales Manager (leads of one import together), the alert names the leads, and the bell is refreshed every
      minute while the app is open. */

/* ---------- A. bookings of other sales persons' customers stay closed to a Sales Executive ---------- */
function bkOfRef(d) {
  if (!d || !S.bookings) return null; if (d.bid) return BK(d.bid) || null; const id = typeof d.id === 'string' ? d.id : ''; if (!id) return null;
  const b = BK(id); if (b) return b; const dm = (S.demands || []).find(x => x.id === id); if (dm) return BK(dm.bid) || null;
  const r = (S.receipts || []).find(x => x.id === id); return r ? BK(r.bid) || null : null;
}
Object.keys(ACT15).filter(a => /^(bk|doc|loan|dem|rc|soa|annex|sched|csPdf|reqNew|brk)/.test(a) && a !== 'bkNew').forEach(a => {
  const o = ACT15[a]; if (typeof o !== 'function') return;
  ACT15[a] = d => { if (!leadOwnOnly()) return o(d); const b = bkOfRef(d); if (!b || bkSeen(b)) return o(d);
    const l = b.lead && LEADOF(b.lead), who = b.owner || (l && l.owner) || b.crm || '';
    toast(`Booking ${b.id} is ${who ? 'a customer of ' + who : 'another sales person\u2019s customer'} — it is not in your list. ${who ? 'Only ' + who + ', the' : 'The'} Sales Manager and Accounts can open it.`); };
});

/* ---------- B. import leads in bulk ---------- */
CRM_PERM.splice(1, 0, ['import', 'Import leads in bulk (Facebook downloads, society lists, Excel)', ['Sales Executive', 'Sales Manager']]);
GATE.leadImport = 'import';
const IMP_MAX = 1000;
const IMP_MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const IMP_NAME = /^[\p{L}][\p{L} .'’-]*$/u;
/* headings that name a column (Facebook: full_name, phone_number, email, city, campaign_name …); first match wins */
const IMP_RE = {
  name: [/^(full[ _-]?name|name|customer[ _-]?name|client[ _-]?name|lead[ _-]?name|contact[ _-]?name|member[ _-]?name|resident[ _-]?name|owner[ _-]?name|applicant[ _-]?name|naam)$/],
  first: [/^first[ _-]?name$/], last: [/^(last|sur)[ _-]?name$/],
  phone: [/^(phone[ _-]?number|mobile[ _-]?number|mobile|phone|mobile[ _-]?no\.?|mob\.?[ _-]?no\.?|mob|phone[ _-]?no\.?|contact[ _-]?number|contact[ _-]?no\.?|contact|cell|cell[ _-]?no\.?|whats[ _-]?app([ _-]?(number|no\.?))?|telephone|tel)$/],
  alt: [/^(alt(ernate)?[ _-]?(phone|mobile|number|no\.?|contact)([ _-]?(number|no\.?))?|other[ _-]?(phone|mobile)|phone[ _-]?2|mobile[ _-]?2)$/],
  email: [/^(e-?mail([ _-]?(id|address))?)$/],
  city: [/^(city|location|area|locality|town|place)$/],
  camp: [/^campaign[ _-]?name$/, /^campaign$/, /^ad[ _-]?name$/, /^form[ _-]?name$/, /^ad[ _-]?set[ _-]?name$/],
  notes: [/^(notes?|remarks?|comments?|message)$/],
  time: [/^(created[ _-]?time|created[ _-]?at|submitted[ _-]?(on|at)|date)$/]
};
/* columns of a Facebook download that are only reference numbers — not copied into the notes */
const IMP_SKIP = /^(id|lead[ _-]?id|ad[ _-]?id|ad[ _-]?set[ _-]?id|adset[ _-]?id|campaign[ _-]?id|form[ _-]?id|is[ _-]?organic|platform|lead[ _-]?status|inbox[ _-]?url|retailer[ _-]?item[ _-]?id|vehicle|home[ _-]?listing|sr\.? ?no\.?|s\.? ?no\.?|serial( no\.?)?)$/;
/* a mobile number: Indian numbers become "+91 98xxxxxxxx" (from p:+91…, 0…, 91…); other countries are kept as written */
function impPhone(v) {
  const raw = String(v == null ? '' : v).replace(/^\s*p:\s*/i, '').trim(); let d = raw.replace(/\D/g, ''); if (!d) return '';
  if (d.length === 13 && d.startsWith('091')) d = d.slice(3); else if (d.length === 12 && d.startsWith('91')) d = d.slice(2); else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (/^[6-9]\d{9}$/.test(d)) return '+91 ' + d;
  return /^(\+|00)/.test(raw) && !/^(\+|00)\s*91/.test(raw) && raw.replace(/\D/g, '').length >= 10 && raw.replace(/\D/g, '').length <= 15 ? raw.replace(/^00/, '+') : '';
}
/* text of a file: UTF-8, or UTF-16 as Facebook writes its lead downloads */
function impText(buf) {
  const u = new Uint8Array(buf); let enc = 'utf-8', off = 0;
  if (u[0] === 0xFF && u[1] === 0xFE) { enc = 'utf-16le'; off = 2; } else if (u[0] === 0xFE && u[1] === 0xFF) { enc = 'utf-16be'; off = 2; } else if (u[0] === 0xEF && u[1] === 0xBB && u[2] === 0xBF) off = 3;
  else if (u.length > 3 && u[0] && !u[1] && u[2] && !u[3]) enc = 'utf-16le';
  return new TextDecoder(enc).decode(u.subarray(off));
}
/* rows of delimited text — tabs (Excel, Google Sheets, Facebook), commas or semicolons; quoted cells may hold commas and line breaks */
function impSplit(txt) {
  txt = String(txt || '').replace(/^\uFEFF/, ''); const first = txt.split(/\r?\n/).find(x => x.trim()) || ''; const cnt = c => first.split(c).length - 1;
  const dl = cnt('\t') ? '\t' : cnt(';') > cnt(',') ? ';' : ','; const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < txt.length; i++) { const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
    if (c === '"' && !cur.trim()) { q = true; cur = ''; continue; }
    if (c === dl) { row.push(cur); cur = ''; continue; }
    if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; continue; }
    cur += c; }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.map(r => r.map(x => String(x).trim())).filter(r => r.some(x => x));
}
async function impReadFile(f) {
  const buf = await f.arrayBuffer(), u = new Uint8Array(buf.slice(0, 4)), nm = String(f.name || '').toLowerCase();
  if ((u[0] === 0x50 && u[1] === 0x4B) || (u[0] === 0xD0 && u[1] === 0xCF) || /\.xlsx?$/.test(nm)) {
    let X = null; try { X = await loadXLSX(); } catch (x) { X = null; }
    if (!X || X.mini || typeof X.read !== 'function') throw new Error('An Excel file can be read only with an internet connection. Save it as CSV (File → Save as → CSV), or copy the rows in Excel and paste them below.');
    const wb = X.read(buf, { type: 'array' }), ws = wb.Sheets[wb.SheetNames[0]];
    return X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }).map(r => r.map(v => v == null ? '' : String(v).trim())).filter(r => r.some(x => x));
  }
  return impSplit(impText(buf));
}
/* existing leads by mobile (or alternate mobile) and by email — the same match as the New lead form (leadDup) */
function impIndex() {
  const ph = new Map(), em = new Map();
  S.leads.forEach(l => { [l.phone, l.alt].forEach(p => { const d = digits(p); if (d.length === 10 && !ph.has(d)) ph.set(d, l); }); const m = String(l.email || '').trim().toLowerCase(); if (m && !em.has(m)) em.set(m, l); });
  return (p, a, m) => { for (const x of [p, a]) { const d = digits(x); if (d.length === 10 && ph.has(d)) return ph.get(d); } const k = String(m || '').trim().toLowerCase(); return (k && em.get(k)) || null; };
}
/* which column is which, then each row: new / already a lead / repeated in the list / left out */
function impAnalyse(rows) {
  const A = { err: '', head: false, map: null, extra: [], L: [], n: { new: 0, dup: 0, rep: 0, bad: 0 }, mailBad: 0, total: 0 };
  if (!rows || !rows.length) return A;
  const H = rows[0].map(h => String(h || '').trim().toLowerCase().replace(/^["']+|["']+$/g, '').replace(/\s+/g, ' '));
  const find = k => { for (const re of IMP_RE[k]) { const i = H.findIndex(h => re.test(h)); if (i >= 0) return i; } return -1; };
  const m = {}; Object.keys(IMP_RE).forEach(k => { m[k] = find(k); });
  const w = Math.max(...rows.map(r => r.length)), body = rows.slice(1, 41), share = (R, i, f) => R.length ? R.filter(r => f(r[i])).length / R.length : 0;
  if (m.phone < 0) { for (let i = 0; i < w; i++) if (share(body.length ? body : rows, i, v => impPhone(v)) >= 0.6) { m.phone = i; break; } }
  if (m.phone < 0) { A.err = 'No column of mobile numbers was found. Give the sheet a heading row (for example Name, Mobile) or check the numbers.'; return A; }
  /* the first row is headings when it names a known column, or when its cell in the mobile column is not a number */
  A.head = Object.keys(m).some(k => k !== 'phone' && m[k] >= 0) || find('phone') >= 0 || (!impPhone(rows[0][m.phone]) && share(body, m.phone, v => impPhone(v)) >= 0.6);
  if (!A.head) Object.keys(m).forEach(k => { if (k !== 'phone') m[k] = -1; });
  const D = A.head ? rows.slice(1) : rows, D40 = D.slice(0, 40);
  if (m.name < 0 && m.first < 0) { for (let i = 0; i < w; i++) if (i !== m.phone && share(D40, i, v => IMP_NAME.test(String(v || '').replace(/\s+/g, ' ').trim())) >= 0.6) { m.name = i; break; } }
  if (m.email < 0) { for (let i = 0; i < w; i++) if (i !== m.phone && share(D40, i, v => IMP_MAIL.test(String(v || '').trim())) >= 0.5) { m.email = i; break; } }
  if (m.name < 0 && m.first < 0) { A.err = 'No column of names was found. Give the sheet a heading row (for example Name, Mobile).'; return A; }
  const used = new Set(Object.values(m).filter(i => i >= 0));
  if (A.head) A.extra = H.map((h, i) => ({ h, i })).filter(x => x.h && !used.has(x.i) && !IMP_SKIP.test(x.h));
  A.map = m; A.H = H;
  const find_ = impIndex(), seenP = new Map(), seenM = new Map(), col = i => r => i >= 0 ? String(r[i] == null ? '' : r[i]).trim() : '';
  const gName = m.name >= 0 ? col(m.name) : r => [col(m.first)(r), col(m.last)(r)].filter(Boolean).join(' ');
  D.forEach((r, k) => {
    const row = k + (A.head ? 2 : 1), name = gName(r).replace(/\s+/g, ' ').trim().slice(0, 80), praw = col(m.phone)(r), phone = impPhone(praw), alt0 = m.alt >= 0 ? impPhone(col(m.alt)(r)) : '';
    let email = col(m.email)(r); if (!name && !praw && !email) return;
    if (email && !IMP_MAIL.test(email)) { A.mailBad++; email = ''; }
    const tm = col(m.time)(r), notes = A.extra.map(x => { const v = String(r[x.i] == null ? '' : r[x.i]).trim(); return v ? x.h.replace(/[_?]+/g, ' ').trim() + ': ' + v : ''; }).filter(Boolean);
    if (tm) notes.unshift('Enquiry ' + tm.replace('T', ' ').slice(0, 16));
    const x = { row, name, phone, alt: alt0 && alt0 !== phone ? alt0 : '', email, city: col(m.city)(r).slice(0, 40), camp: col(m.camp)(r).slice(0, 80), notes: notes.join(' · ').slice(0, 500) };
    A.total++;
    if (!name || !/\p{L}/u.test(name)) { x.st = 'bad'; x.why = 'no name'; }
    else if (!phone) { x.st = 'bad'; x.why = praw ? `“${praw.slice(0, 24)}” is not a mobile number` : 'no mobile number'; }
    else { const d = digits(phone), mk = email.toLowerCase(); const of = seenP.get(d) || (mk && seenM.get(mk));
      if (of) { x.st = 'rep'; x.of = of; } else { seenP.set(d, row); if (mk) seenM.set(mk, row); const dup = find_(phone, x.alt, email); if (dup) { x.st = 'dup'; x.dup = dup; } else x.st = 'new'; } }
    A.L.push(x); A.n[x.st]++;
  });
  return A;
}
/* who gets each new lead: the Sales Executive themself; otherwise one person, or shared over the pre-sales team, fewest open leads first (as nextOwner) */
function impPool() { const pre = CM('team').filter(t => /pre-sales/i.test(t[1])).map(t => t[0]); return pre.length ? pre : col0('team'); }
function impOwners(who, n) {
  if (leadOwnOnly()) return Array(n).fill(meName()); if (who && who !== '*') return Array(n).fill(who);
  const L = impPool(); if (!L.length) return Array(n).fill(meName()); const c = {}; L.forEach(x => { c[x] = 0; }); S.leads.filter(lOpen).forEach(l => { if (l.owner in c) c[l.owner]++; });
  const out = []; for (let i = 0; i < n; i++) { let best = L[0]; L.forEach(x => { if (c[x] < c[best]) best = x; }); c[best]++; out.push(best); } return out;
}
const impCount = arr => { const c = {}; arr.forEach(x => { c[x] = (c[x] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
function impColTxt(A) {
  if (!A.map) return ''; const m = A.map, nm = i => A.head ? `“${A.H[i]}”` : 'column ' + (i + 1);
  const P_ = [['Name', m.name >= 0 ? nm(m.name) : [m.first, m.last].filter(i => i >= 0).map(nm).join(' + ')], ['Mobile', nm(m.phone)], ['Alternate', m.alt >= 0 ? nm(m.alt) : ''], ['Email', m.email >= 0 ? nm(m.email) : ''], ['City', m.city >= 0 ? nm(m.city) : ''], ['Campaign', m.camp >= 0 ? nm(m.camp) : '']].filter(x => x[1]);
  return `Columns used — ${P_.map(x => `${x[0]}: <b>${e(x[1])}</b>`).join(' · ')}${A.extra.length ? ` · also kept in the notes: ${e(A.extra.slice(0, 6).map(x => x.h).join(', '))}${A.extra.length > 6 ? '…' : ''}` : ''}${A.head ? '' : ' · no heading row'}`;
}
function impPrevHtml(A, o) {
  if (A.err) return `<div class="impv bad"><b>${e(A.err)}</b></div>`;
  if (!A.total) return `<div class="impv"><span class="sm muted">Choose a file or paste the rows — what will be imported is shown here before anything is saved.</span></div>`;
  const re = o.dupAct !== 'skip', P2 = [];
  if (A.total > IMP_MAX) return `<div class="impv bad"><b>${A.total} rows — at most ${IMP_MAX.toLocaleString('en-IN')} can be imported at a time.</b> Split the list into parts and import them one after the other.</div>`;
  const pills = `<div class="row" style="gap:6px;flex-wrap:wrap;margin:0 0 8px">${pill(A.n.new + ' new lead' + (A.n.new === 1 ? '' : 's'), A.n.new ? 'good' : '')}${A.n.dup ? pill(A.n.dup + ' already lead' + (A.n.dup === 1 ? '' : 's') + (re ? ' — re-enquiry' : ' — left as they are'), 'info') : ''}${A.n.rep ? pill(A.n.rep + ' repeated in the list', 'warn') : ''}${A.n.bad ? pill(A.n.bad + ' left out', 'bad') : ''}</div>`;
  const NW = A.L.filter(x => x.st === 'new'), own = NW.length ? impOwners(o.who, NW.length) : [];
  if (NW.length) P2.push(table([{ t: 'Row', f: x => x.row }, { t: 'Name', f: x => `<b>${e(x.name)}</b>` }, { t: 'Mobile', f: x => e(x.phone) + (x.alt ? `<div class="sm muted">${e(x.alt)}</div>` : '') }, { t: 'Email', f: x => e(x.email || '—') }, { t: 'City', f: x => e(x.city || '—') }], NW.slice(0, 5)) + (NW.length > 5 ? `<p class="sm muted" style="margin:6px 0 0">… and ${NW.length - 5} more</p>` : ''));
  const det = (t, L, f) => L.length ? `<details class="impd"><summary class="sm">${e(t)} · ${L.length}</summary><ul class="sm">${L.slice(0, 50).map(x => `<li>${f(x)}</li>`).join('')}${L.length > 50 ? `<li class="muted">… and ${L.length - 50} more</li>` : ''}</ul></details>` : '';
  const D = A.L.filter(x => x.st === 'dup'), R = A.L.filter(x => x.st === 'rep'), B = A.L.filter(x => x.st === 'bad');
  P2.push(det(re ? 'Already leads — a re-enquiry is added and the owner told' : 'Already leads — left as they are', D, x => `Row ${x.row}: ${e(x.name)} — ${leadSeen(x.dup) ? e(x.dup.name) + ' (' + e(x.dup.id) + '), ' : ''}${e(x.dup.owner || 'unassigned')}, ${e(lsl(lStage(x.dup)))}`));
  P2.push(det('Repeated in the list — only the first row is used', R, x => `Row ${x.row}: ${e(x.name)} — same as row ${x.of}`));
  P2.push(det('Left out', B, x => `Row ${x.row}${x.name ? ' · ' + e(x.name) : ''}: ${e(x.why)}`));
  const who = NW.length ? `<p class="sm" style="margin:8px 0 0">${leadOwnOnly() ? 'Assigned to you' : 'Assigned to'}: ${impCount(own).map(([n, c]) => `<b>${e(n)}</b> ${c}`).join(' · ')}</p>` : '';
  return `<div class="impv">${pills}<p class="sm muted" style="margin:0 0 8px">${impColTxt(A)}${A.mailBad ? ` · ${A.mailBad} email${A.mailBad === 1 ? '' : 's'} not valid, left blank` : ''}</p>${P2.join('')}${who}</div>`;
}
function impBtn(pid) { return S.ent === 'INH' && pid ? `<button type="button" class="btn" data-act="leadImport" data-pid="${e(pid)}">Import leads</button>` : ''; }
function impHist() {
  const I = CL('crmImports').filter(r => entOk(P(r.pid))).slice(0, 8); if (!I.length) return '';
  return `<details class="impd" style="margin-top:12px"><summary class="sm">Earlier imports · ${CL('crmImports').length}</summary>${table([{ t: 'Import', f: r => `<b>${e(r.id)}</b><div class="sm muted">${fdt(r.at)} · ${e(r.by || '')}</div>` }, { t: 'List', f: r => `${e(lSrc(r.src))}${r.camp ? ' · ' + e(r.camp) : ''}<div class="sm muted">${e(P(r.pid) ? P(r.pid).short : '')}${r.file ? ' · ' + e(r.file) : ''}</div>` },
    { t: 'Leads', num: 1, f: r => `${r.n}${r.re ? `<div class="sm muted">${r.re} re-enquir${r.re === 1 ? 'y' : 'ies'}</div>` : ''}` },
    { t: '', f: r => r.undone ? `<span class="sm muted">Undone ${fds(r.undone.at.slice(0, 10))}: ${r.undone.n} removed</span>` : (crmMgr() || r.by === meName()) ? `<button type="button" class="btn sm" data-act="leadImpUndo" data-id="${e(r.id)}">Undo</button>` : '' }], I)}</details>`;
}
ACT15.leadImport = d => {
  crmInit(); if (!crmCan('import')) { toast(`Only ${crmWho('import')} can import leads (Setup → Who does what)`); return; }
  const me = meName(), se = leadOwnOnly(); if (se && !col0('team').includes(me)) { toast(`Your name (${me}) is not on the Sales team list, so leads cannot be assigned to you — ask the Sales Manager to add you (Setup → Drop-down lists → Sales team)`); return; }
  const srcs = col0('src'), team = col0('team'), pid0 = d.pid && crmPids().some(p => p.id === d.pid) ? d.pid : salesPid();
  const st = { rows: null, from: '', A: impAnalyse(null) };
  modal('Import leads', `<p class="sm muted" style="margin:0 0 10px">Bring in many leads at once — a Facebook lead download, a housing society list or any Excel sheet. Only the <b>name</b> and <b>mobile number</b> are needed; the requirement and budget are asked on the first call. Nothing is saved until you press Import.</p>` + fields([
    { k: 'pid', l: 'Project*', type: 'select', o: crmPids().map(p => [p.id, p.short]), v: pid0 },
    { k: 'src', l: 'Source*', type: 'select', o: srcs, v: srcs.includes('Facebook') ? 'Facebook' : srcs[0] },
    { k: 'camp', l: 'List or campaign name', v: '', h: 'Kept on every lead — e.g. “FB lead ads – December” or “Shivaji Nagar society”. A campaign column in the file is used where this is blank.' },
    se ? null : { k: 'who', l: 'Assign to*', type: 'select', o: [['*', 'Share among the pre-sales team — fewest open leads first']].concat(team.map(t => [t, t])), v: '*' },
    { k: 'dupAct', l: 'Rows that are already leads', type: 'select', o: [['re', 'Add a re-enquiry to that lead and tell its owner'], ['skip', 'Leave the existing lead as it is']], v: 're' },
    { k: 'file', l: 'Facebook or Excel file (.csv, .xlsx)', type: 'file', w: 1 },
    { k: 'paste', l: 'Or paste the rows — copy them in Excel or Google Sheets, heading row included', type: 'textarea', w: 1 }].filter(Boolean)) +
    (se ? `<p class="sm" style="margin:4px 0 0">The new leads are assigned to you (<b>${e(me)}</b>).</p>` : '') + `<div id="impPrev" aria-live="polite">${impPrevHtml(st.A, {})}</div>` + impHist(), f => {
    if (!crmCan('import')) { toast(`Only ${crmWho('import')} can import leads`); return false; }
    const A = st.A; if (A.err) { toast(A.err); return false; } if (!A.total) { toast('Choose a file or paste the rows first'); return false; }
    if (A.total > IMP_MAX) { toast(`At most ${IMP_MAX.toLocaleString('en-IN')} rows at a time — split the list into parts`); return false; }
    if (!f.pid || !P(f.pid)) { toast('Choose the project'); return false; } if (!f.src) { toast('Choose the source'); return false; }
    const re = f.dupAct !== 'skip', NW = A.L.filter(x => x.st === 'new'), DU = re ? A.L.filter(x => x.st === 'dup') : [];
    if (!NW.length && !DU.length) { toast(A.n.dup ? 'Nothing new to import — every row is already a lead, repeated or left out' : 'Nothing to import — every row is repeated or left out'); return false; }
    /* the lists changed since the preview (another person added a lead): check again before saving */
    const again = impAnalyse(st.rows); if (again.n.new !== A.n.new || again.n.dup !== A.n.dup) { st.A = again; impShow(st); toast('The leads changed while this window was open — check the preview again, then press Import'); return false; }
    const camp = String(f.camp || '').trim().slice(0, 80), at = tsNow(), own = impOwners(se ? me : f.who, NW.length), id = 'IM-' + nextNo(CL('crmImports').map(x => x.id), 'IM-');
    let no = nextNo(S.leads.map(x => x.id), 'LD-', 301), fno = nextNo(CL('crmFu').map(x => x.id), 'FU-'); const sla = +CSET().slaHrs || 2, FU = CW('crmFu');
    NW.forEach((x, i) => {
      const l = { id: 'LD-' + (no++), date: TODAY, at, name: x.name, phone: x.phone, alt: x.alt, email: x.email, src: f.src, pid: f.pid, need: '', brange: '', budget: 0, stage: 'New', next: TODAY, nextT: 'Call', owner: own[i], notes: x.notes, camp: camp || x.camp, broker: '', refBy: '', city: x.city, occ: '', purpose: '', qual: 'No', by: me, imp: id };
      S.leads.unshift(l);
      FU.unshift({ id: 'FU-' + (fno++), lead: l.id, pid: l.pid, date: TODAY, slot: '', time: '', type: 'Call', purpose: 'First call (within ' + sla + ' hours)', src: 'Self-scheduled', owner: l.owner, st: 'Open', resch: [], made: at, by: me });
    });
    DU.forEach(x => { const l = x.dup; (l.reenq = l.reenq || []).push({ date: TODAY, at, src: f.src, pid: f.pid, by: me, camp: camp || x.camp, imp: id }); l.reAt = at;
      crmAct(l, { type: 'System', rem: `Re-enquiry via ${f.src}${camp ? ' (' + camp + ')' : ''} — import ${id}${f.pid !== l.pid ? ' for ' + P(f.pid).short : ''}; owner ${l.owner || '—'} alerted`, imp: id }); });
    const oc = impCount(own); CW('crmImports').unshift({ id, at, by: me, pid: f.pid, src: f.src, camp, file: st.from, rows: A.total, n: NW.length, re: DU.length, skip: re ? 0 : A.n.dup, rep: A.n.rep, bad: A.n.bad, own: Object.fromEntries(oc) });
    log(`Import ${id}: ${NW.length} lead${NW.length === 1 ? '' : 's'} from ${f.src}${camp ? ' (' + camp + ')' : ''}${oc.length ? ' → ' + oc.map(([n, c]) => n + ' ' + c).join(', ') : ''}${DU.length ? '; ' + DU.length + ' re-enquir' + (DU.length === 1 ? 'y' : 'ies') : ''}${A.n.rep + A.n.bad ? '; ' + (A.n.rep + A.n.bad) + ' rows left out' : ''}`, f.pid, 'Sales');
    S.pf = f.pid; S.salesTab = 'pipe';
    toast(`${NW.length} lead${NW.length === 1 ? '' : 's'} imported${oc.length ? ' — ' + oc.map(([n, c]) => n + ' ' + c).join(', ') : ''}.${DU.length ? ' ' + DU.length + ' already lead' + (DU.length === 1 ? '' : 's') + ' got a re-enquiry.' : ''}${A.n.rep + A.n.bad ? ' ' + (A.n.rep + A.n.bad) + ' row' + (A.n.rep + A.n.bad === 1 ? '' : 's') + ' left out.' : ''} First calls are due within ${sla} hours.`);
  }, 'Import');
  const m = document.getElementById('mform'); if (!m) return; const fi = m.querySelector('#f-file'), ta = m.querySelector('#f-paste'), sub = m.querySelector('footer button[type="submit"]');
  if (fi) fi.setAttribute('accept', '.csv,.tsv,.txt,.xlsx,.xls,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel');
  if (ta) { ta.rows = 5; ta.setAttribute('placeholder', 'Name\tMobile\tEmail\nAmit Deshmukh\t98220 12345\tamit@example.in'); ta.setAttribute('autocomplete', 'off'); ta.setAttribute('spellcheck', 'false'); }
  const opt = () => ({ who: (m.querySelector('#f-who') || {}).value || '*', dupAct: (m.querySelector('#f-dupAct') || {}).value || 're' });
  st.show = () => { const b = m.querySelector('#impPrev'); if (b) b.innerHTML = impPrevHtml(st.A, opt()); if (sub) { const A = st.A, k = A.n.new + (opt().dupAct !== 'skip' ? A.n.dup : 0); sub.textContent = A.total && !A.err && A.total <= IMP_MAX && k ? (A.n.new ? `Import ${A.n.new} lead${A.n.new === 1 ? '' : 's'}` : 'Add the re-enquiries') : 'Import'; } };
  if (fi) fi.addEventListener('change', async () => { const fl = fi.files && fi.files[0]; if (!fl) return; const b = m.querySelector('#impPrev');
    if (fl.size > 8 * 1024 * 1024) { st.rows = null; st.A = Object.assign(impAnalyse(null), { err: 'The file is larger than 8 MB — split the list into parts.' }); st.show(); return; }
    if (b) b.innerHTML = '<div class="impv"><span class="sm muted">Reading the file…</span></div>';
    try { st.rows = await impReadFile(fl); st.from = String(fl.name || '').slice(0, 80); if (ta) ta.value = ''; st.A = impAnalyse(st.rows); } catch (x) { st.rows = null; st.A = Object.assign(impAnalyse(null), { err: x && x.message && !/^load$/.test(x.message) ? x.message : 'The file could not be read — save it as CSV, or copy the rows and paste them below.' }); }
    st.show(); });
  let tT = 0; if (ta) ta.addEventListener('input', () => { clearTimeout(tT); tT = setTimeout(() => { st.rows = impSplit(ta.value); st.from = ta.value.trim() ? 'pasted rows' : ''; if (fi && ta.value.trim()) fi.value = ''; st.A = impAnalyse(st.rows); st.show(); }, 250); });
  ['#f-who', '#f-dupAct'].forEach(s => { const el = m.querySelector(s); if (el) el.addEventListener('change', () => st.show()); });
  st.show();
};
function impShow(st) { if (st && st.show) st.show(); }
/* undo an import: the leads nobody has worked on yet go, with their first-call follow-ups; re-enquiries it added come off */
ACT15.leadImpUndo = d => {
  const r = CL('crmImports').find(x => x.id === d.id); if (!r || r.undone) { toast('This import is already undone'); return; }
  if (!(crmMgr() || r.by === meName())) { toast(`Only ${r.by || 'the person who imported it'} or the Sales Manager can undo import ${r.id}`); return; }
  const acts = new Set(CL('crmActs').filter(a => a.imp !== r.id).map(a => a.lead)), vis = new Set(CL('crmVisits').map(v => v.lead)), bk = new Set((S.bookings || []).map(b => b.lead).filter(Boolean)), aps = new Set((S.approvals || []).map(a => a.ref)), held = new Set();
  Object.values(S.units || {}).forEach(U => (U || []).forEach(u => { if (u.holdLead) held.add(u.holdLead); }));
  const mine = S.leads.filter(l => l.imp === r.id), free = mine.filter(l => lStage(l) === 'New' && !acts.has(l.id) && !vis.has(l.id) && !bk.has(l.id) && !aps.has(l.id) && !held.has(l.id) && !(l.reenq || []).length && !l.need && !l.brange && !CL('crmFu').some(f => f.lead === l.id && f.st !== 'Open'));
  const keep = mine.length - free.length, reL = S.leads.filter(l => (l.reenq || []).some(x => x.imp === r.id));
  if (!free.length && !reL.length) { toast(`Nothing to undo — work has started on all ${mine.length} leads of ${r.id}`); return; }
  modal(`Undo import ${e(r.id)}`, `<p>${free.length ? `<b>${free.length} lead${free.length === 1 ? '' : 's'}</b> that nobody has called or changed yet ${free.length === 1 ? 'is' : 'are'} removed, with ${free.length === 1 ? 'its' : 'their'} first-call follow-up${free.length === 1 ? '' : 's'}.` : 'No lead is removed.'}${keep ? ` <b>${keep}</b> ${keep === 1 ? 'stays because work has started on it' : 'stay because work has started on them'}.` : ''}${reL.length ? ` The re-enquiry this import added to <b>${reL.length}</b> existing lead${reL.length === 1 ? '' : 's'} is taken off.` : ''}</p><p class="sm muted">${e(lSrc(r.src))}${r.camp ? ' · ' + e(r.camp) : ''} · imported ${fdt(r.at)} by ${e(r.by || '—')}. This cannot be reversed.</p>`, () => {
    const ids = new Set(free.map(l => l.id));
    for (let i = S.leads.length - 1; i >= 0; i--) if (ids.has(S.leads[i].id)) S.leads.splice(i, 1);
    const F = CW('crmFu'); for (let i = F.length - 1; i >= 0; i--) if (ids.has(F[i].lead)) F.splice(i, 1);
    const AC = CW('crmActs'); for (let i = AC.length - 1; i >= 0; i--) if (AC[i].imp === r.id) AC.splice(i, 1);
    reL.forEach(l => { l.reenq = l.reenq.filter(x => x.imp !== r.id); if (!l.reenq.length) delete l.reenq; });
    r.undone = { at: tsNow(), by: meName(), n: free.length, kept: keep };
    log(`Import ${r.id} undone: ${free.length} lead${free.length === 1 ? '' : 's'} removed${keep ? ', ' + keep + ' kept (work started)' : ''}${reL.length ? ', ' + reL.length + ' re-enquir' + (reL.length === 1 ? 'y' : 'ies') + ' taken off' : ''}`, r.pid, 'Sales');
    toast(`Import ${r.id} undone — ${free.length} lead${free.length === 1 ? '' : 's'} removed${keep ? `, ${keep} kept` : ''}`);
  }, 'Undo import');
};
/* an imported lead: the first call is also when the requirement is asked */
leadNext = (o => l => { const h = o(l); if (!l || !l.imp || lStage(l) !== 'New' || (l.need && l.brange)) return h;
  return h.replace(/<\/div>$/, `<p class="sm" style="margin:6px 0 0">Imported with the name and mobile only — on this call ask for the unit type, budget, city and purpose.</p></div>`); })(leadNext);

/* ---------- C. the first call not made in time: a notification for the lead's owner and the Sales Manager ---------- */
function slaNtf() {
  const out = []; if (S.ent !== 'INH' || !S.leads || !S.role || typeof canSee !== 'function' || !canSee('sales')) return out;
  const me = meName(), sm = S.role === 'Sales Manager', h = +CSET().slaHrs || 2, lim = addDays(TODAY, -7);
  const late = S.leads.filter(l => l.at && String(l.at).slice(0, 10) >= lim && (sm || l.owner === me) && entOk(P(l.pid)) && slaLate(l)); if (!late.length) return out;
  const due = l => tsAdd(l.at, h * 60), hrs = `${h} hour${h === 1 ? '' : 's'}`;
  const push = (key, at, t, pid, from, act) => out.push({ key, at, mine: 0, a: { id: key, pseudo: 1, kind: 'sla', pid, status: 'Pending', t, from, at, ntfAct: act } });
  const one = l => push('SLA|' + l.id, due(l), `First call overdue — ${l.name} · ${phoneTxt(l.phone)}${l.owner !== me ? ' (' + (l.owner || 'unassigned') + ')' : ''}`, l.pid, `${lSrc(l.src)}, logged ${String(l.at).slice(0, 10) === TODAY ? 'today ' + String(l.at).slice(11, 16) : fdt(String(l.at).slice(0, 16))} — not called within ${hrs}`,
    `${w9Tel(l.phone)}<button type="button" class="btn sm" data-act="leadLog" data-id="${e(l.id)}">Log the call</button><button type="button" class="btn sm" data-act="leadView" data-id="${e(l.id)}">Open lead</button>`);
  const many = (key, L, t) => { const last = L.reduce((a, l) => due(l) > a ? due(l) : a, '');
    push(key, last, t, L[0].pid, `${L.length} lead${L.length === 1 ? '' : 's'} not called within ${hrs} — ${L.slice(0, 3).map(l => l.name).join(', ')}${L.length > 3 ? '…' : ''}`, `<button type="button" class="btn sm" data-act="slaList" data-pid="${e(L[0].pid)}">Open the list</button>`); };
  /* the owner: one notification per lead, the leads of one import together */
  const mine = late.filter(l => l.owner === me), byImp = {};
  mine.forEach(l => { if (l.imp) (byImp[l.imp] = byImp[l.imp] || []).push(l); else one(l); });
  Object.entries(byImp).forEach(([k, L]) => { const r = CL('crmImports').find(x => x.id === k); if (L.length === 1) return one(L[0]); many('SLA|I|' + k + '|' + me, L, `First call overdue — ${L.length} imported leads${r ? ' (' + lSrc(r.src) + (r.camp ? ' · ' + r.camp : '') + ')' : ''}`); });
  /* the Sales Manager: the other people's late leads, one notification per person — unread again when another lead turns late */
  if (sm) { const by = {}; late.filter(l => l.owner !== me).forEach(l => { (by[l.owner || '—'] = by[l.owner || '—'] || []).push(l); });
    Object.entries(by).forEach(([o, L]) => { L.sort((a, b) => String(due(a)).localeCompare(String(due(b)))); if (L.length === 1) return one(L[0]); many('SLA|M|' + o + '|' + L[L.length - 1].id, L, `First call overdue — ${L.length} leads of ${o}`); }); }
  return out;
}
NTF_HOOKS.push(out => { slaNtf().forEach(n => out.push(n)); });
/* drawn as a reminder, not as an approval: what to do, the lead's source and when it was logged, and the buttons to act */
ntfRow = (o => (n, rd) => { const a = n.a; if (!a || a.kind !== 'sla') return o(n, rd);
  return `<div class="ntf${rd[n.key] ? '' : ' unread'}" data-key="${e(n.key)}"><div class="spread" style="align-items:flex-start;gap:8px"><div><b>${e(a.t)}</b><div class="sm muted">${a.pid && P(a.pid) ? e(pname(a.pid)) + ' · ' : ''}${e(a.from)}</div></div>${pill('Call now', 'bad')}</div><div class="row ntfacts" style="gap:6px;flex-wrap:wrap;margin-top:6px">${a.ntfAct || ''}</div></div>`; })(ntfRow);
ACT15.slaList = d => { closeOv(); ACT.w9Go({ t: 'pipe', k: 'crmLView', v: 'First call due', pid: d.pid }); };
/* while the app is open: the bell is brought up to date every minute, with a short message when a lead has just turned late */
let SLA_SEEN = null;
function slaTick() {
  try { if (S.ent !== 'INH' || !S.leads || !S.role) return; const N = slaNtf(), keys = N.map(n => n.key);
    if (SLA_SEEN === null) { SLA_SEEN = new Set(keys); return; }
    const fresh = N.filter(n => !SLA_SEEN.has(n.key)); SLA_SEEN = new Set(keys); if (!fresh.length) return;
    if (typeof ntfBadge === 'function') ntfBadge();
    if (document.visibilityState === 'visible' && !document.querySelector('.scrim')) toast(fresh.length === 1 ? fresh[0].a.t.replace(/^First call overdue — /, 'First call overdue: ') + ' — see the bell' : `${fresh.length} first calls overdue — see the bell`);
  } catch (x) { /* never stop the app for a reminder */ }
}
setInterval(slaTick, 60000);
