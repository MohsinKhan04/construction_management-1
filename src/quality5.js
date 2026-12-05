/* ================= Quality per MG-SOP-QA-002 R1 — Non-conformance (owner's request, 5 Dec 2026) =================
   - NCR (D-28) keeps its number format NCR/<project>/<serial>. New fields (N-02): category, reference, responsible party
     (type + name), immediate action, disposition, target date by severity, WBS element on hold (billing held while open)
   - Critical severity (N-01) with an immediate MD alert; at least 2 photos with date and time (N-04); PM – Civil,
     PM – Commercial and QE are notified on saving (MD too for Critical)
   - status flow (N-10): Raised → Acknowledged → Disposition decided → CAPA submitted → CAPA accepted → Rework in progress
     → Ready for verification → Closed (Reopened). CAPA form with 5-Why and category (N-03); QE accepts or returns it
   - escalation (N-07): response time missed → PM – Civil; target date missed → Project Planning Head; open > 7 days → MD
     (already in app.js); Critical → MD while open
   - only the QE verifies and closes; only PM – Civil lowers the severity (N-11). A Major NCR needs the Project Planning
     Head's review before closure. Closure records the cost outcome (N-08) and after-photos; a closed NCR can be reopened (N-09)
   - rework material: issue slips can carry the NCR number (N-06, store5.js) and their value shows on the NCR
   - Test register (D-27): tests are entered with their report (image or PDF); a failed result raises the NCR
     automatically; tests appear in the DPR of the day they were taken or their result came in (dpr5.js) */
const NCR_SEV = {
  Minor: { resp: 48, days: 3, t: 'Cosmetic or easily corrected; cost below ₹50,000', tone: 'warn' },
  Major: { resp: 24, days: 7, t: 'Needs rework or repair; affects durability, function or finish; cost ₹50,000 – ₹5 lakh', tone: 'bad' },
  Critical: { resp: 4, days: 7, t: 'Affects structural safety, statutory compliance or client acceptance; or rework cost above ₹5 lakh — MD is alerted at once', tone: 'bad' },
};
const NCR_RANK = { Minor: 1, Major: 2, Critical: 3 };
const NCR_CATS = ['Workmanship', 'Material', 'Test failure', 'Not as per drawing / without approval', 'Documentation', 'Client / consultant observation', 'Repeat observation'];
const NCR_RTYPES = ['Contractor', 'Vendor', 'In-house', 'Designer'];
const NCR_DISP = { 'Rework': 'PM – Civil', 'Repair': 'PM – Civil; structural consultant for structural elements', 'Use-as-is (concession)': 'Structural consultant + MD; client if the contract requires', 'Reject / replace': 'PM – Civil; PM – Commercial for return / debit' };
const NCR_CAUSE = ['Man', 'Material', 'Method', 'Machine', 'Supervision', 'Drawing / information'];
const NCR_OUT = ['Recovered', 'Partly recovered', 'Borne by company', 'Claimed from client'];
const NCR_ST = ['Raised', 'Acknowledged', 'Disposition decided', 'CAPA submitted', 'CAPA accepted', 'Rework in progress', 'Ready for verification', 'Closed'];
const ncrSt = n => n.closed ? 'Closed' : n.st || 'Raised';
const ncrStep = n => { const s = ncrSt(n); return s === 'Reopened' ? 5 : Math.max(0, NCR_ST.indexOf(s)); };
const ncrSev = n => NCR_SEV[n.sev] ? n.sev : 'Major';
const ncrHrs = at => (new Date(TODAY + 'T' + nowHM()) - new Date(String(at).replace(' ', 'T'))) / 36e5;
const ncrRole = (...r) => r.includes(S.role);
const ncrHist = (n, ev) => { n.hist = (n.hist || []).concat([{ at: TODAY + ' ' + nowHM(), by: stWho() + ' (' + S.role + ')', ev }]); };
const ncrNo = pid => { const pre = 'NCR/' + stCode(pid) + '/'; return pre + String(nextNo(S.ncrs.map(x => x.id), pre, 1)).padStart(3, '0'); };
const ncrMat = n => (S.mis || []).filter(s => s.ncr === n.id && misLive(s)).reduce((t, s) => t + s.lines.reduce((x, l) => x + l.qty * (l.rate || 0), 0), 0);
const ncrStPill = n => { const s = ncrSt(n); return pill(s === 'Closed' ? 'Closed ' + fds(n.closed) : s, s === 'Closed' ? 'good' : s === 'Reopened' ? 'bad' : s === 'Ready for verification' ? 'info' : 'warn'); };
const ncrNext = n => ({ Raised: 'PM – Civil records the acknowledgement and the disposition', Acknowledged: 'PM – Civil and QE decide the disposition', 'Disposition decided': n.dispOk === 0 ? 'Concession waiting for the MD' : 'Root cause and CAPA from the responsible party (within 48 h)', 'CAPA submitted': 'QE accepts or returns the CAPA', 'CAPA accepted': 'Site starts the rework', 'Rework in progress': 'Site uploads after-photos → ready for verification', 'Ready for verification': ncrSev(n) === 'Major' && !n.pph ? 'Project Planning Head review, then QE verifies' : 'QE verifies and closes', Reopened: 'Rework again, then verification', Closed: '' })[ncrSt(n)] || '';
const ncrOpen = pid => (S.ncrs || []).filter(n => n.pid === pid && !n.closed);
function ncrGallery(list, id, set) { return (list || []).length ? `<div class="gallery">${list.map((im, i) => `<figure><img src="${im.src}" alt="${e(im.cap || 'Photo')}" data-act="ncrImg" data-id="${e(id)}" data-set="${set}" data-i="${i}" loading="lazy"><figcaption>${e(im.cap || '')}<small>${fdt(im.at || '')}</small></figcaption></figure>`).join('')}</div>` : '<span class="sm muted">No photos</span>'; }

/* ---------- raise an NCR (Procedure A) ---------- */
function ncrForm5(opts) {
  opts = opts && typeof opts === 'object' && !opts.act ? opts : {};
  const ps = projs().filter(p => p.stage >= 5); const pid = opts.pid && P(opts.pid) ? opts.pid : (P(S.pf) && P(S.pf).stage >= 5 ? S.pf : (ps[0] || {}).id); if (!pid) { toast('No project on site yet'); return; }
  const p = P(pid); const W = S.wbs[pid]; const els = W ? W.els.filter(x => x.lvl === 2) : []; const k = opts.keep || {};
  const opt = (v, t, cur) => `<option value="${e(v)}" ${v === cur ? 'selected' : ''}>${e(t)}</option>`; const v = (n, d) => e(k[n] != null ? k[n] : d != null ? d : '');
  const refs = [...(S.drawings || []).filter(d => d.pid === pid).map(d => d.no ? (d.no + ' ' + (d.rev || '')).trim() : d.id), ...(S.checklists || []).filter(c => c.pid === pid).map(c => c.id), ...(S.tests || []).filter(t => t.pid === pid).map(t => t.id), ...(S.grns || []).filter(g => g.pid === pid).slice(0, 30).map(g => g.id)].filter(Boolean);
  const parties = [...new Set([...(S.contractorBills || []).filter(b => b.pid === pid).map(b => b.con), ...(S.vendors || []).map(x => x.name), ...S.ncrs.filter(n => n.pid === pid).map(n => n.resp)])].filter(Boolean);
  modal('Raise NCR · D-28', rule(`<b>${e(p.code)} · ${e(p.short)}</b> — raise it the same day, with a clear found-vs-required description, the location and <b>at least 2 photos</b> (wide shot + close-up with scale). Stop and protect first: no work may cover or build on the defect. PM – Civil, PM – Commercial and the QE are notified on saving${' '}(the MD too for Critical). While it is open, the linked WBS element is held from billing.`) +
    `<div class="form">
      <div class="f"><label for="n-pid">Project</label><select id="n-pid" name="pid">${ps.map(x => opt(x.id, x.code + ' · ' + x.short, pid)).join('')}</select></div>
      <div class="f"><label for="n-date">Date found</label><input id="n-date" name="date" type="date" max="${TODAY}" value="${v('date', TODAY)}"></div>
      <div class="f"><label for="n-sev">Severity</label><select id="n-sev" name="sev">${Object.keys(NCR_SEV).map(s => opt(s, s, k.sev || 'Minor')).join('')}</select><span class="hint" id="n-sevh"></span></div>
      <div class="f"><label for="n-cat">Category</label><select id="n-cat" name="cat">${NCR_CATS.map(s => opt(s, s, k.cat || 'Workmanship')).join('')}</select></div>
      <div class="f w"><label for="n-wbs">WBS element (held from billing until the NCR is closed)</label><select id="n-wbs" name="wbs"><option value="">— not linked —</option>${els.map(x => opt(x.c, x.c + ' ' + x.n, k.wbs || '')).join('')}</select></div>
      <div class="f w"><label for="n-loc">Location — tower / floor / grid / element</label><input id="n-loc" name="loc" value="${v('loc')}" placeholder="e.g. Slab L3 grid C-D/4-5" required></div>
      <div class="f w"><label for="n-d">Description — found vs required, with measurements</label><textarea id="n-d" name="d" required placeholder="e.g. Bottom cover 15 mm at 6 points vs 25 mm required (STR-L3 R2, IS 456 Cl. 26.4)">${v('d')}</textarea></div>
      <div class="f w"><label for="n-ref">Reference — drawing &amp; revision, specification clause, checklist / pour card, test no., PO / GRN</label><input id="n-ref" name="ref" list="n-refl" value="${v('ref', opts.ref || '')}" required><datalist id="n-refl">${refs.map(r => `<option value="${e(r)}">`).join('')}</datalist></div>
      <div class="f"><label for="n-rtype">Responsible party</label><select id="n-rtype" name="rtype">${NCR_RTYPES.map(s => opt(s, s, k.rtype || 'Contractor')).join('')}</select></div>
      <div class="f"><label for="n-resp">Name of the contractor / vendor / team</label><input id="n-resp" name="resp" list="n-respl" value="${v('resp')}" required><datalist id="n-respl">${parties.map(r => `<option value="${e(r)}">`).join('')}</datalist></div>
      <div class="f w"><label for="n-cause">Cause — first assessment</label><input id="n-cause" name="cause" value="${v('cause')}" placeholder="Under investigation"></div>
      <div class="f w"><label for="n-imm">Immediate action taken</label><input id="n-imm" name="imm" value="${v('imm')}" placeholder="Work stopped, area cordoned, hold tag, material quarantined" required></div>
      <div class="f"><label for="n-cost">Estimated cost of the NCR ₹ (optional)</label><input id="n-cost" name="cost" type="number" min="0" value="${v('cost', '')}"></div>
      ${phBox('ncr', 'Photos — wide shot and close-up with scale (at least 2)')}
      ${fileBox('ncrRep', 'Test report / supporting document (optional)')}
    </div>`,
    f => {
      if (f.pid !== pid) { ncrForm5({ ...opts, pid: f.pid, keep: { ...f, wbs: '' } }); return false; }
      if (!f.date || f.date > TODAY) { toast('The date found cannot be in the future'); return false; }
      const miss = [['loc', 'the location'], ['d', 'the description'], ['ref', 'the reference'], ['resp', 'the responsible party'], ['imm', 'the immediate action']].find(([x]) => !(f[x] || '').trim()); if (miss) { toast('Enter ' + miss[1]); return false; }
      if ((PHS.ncr || []).length < 2) { toast(`Add at least 2 photos (${(PHS.ncr || []).length} so far)`); return false; }
      const sev = f.sev, S0 = NCR_SEV[sev]; const at = TODAY + ' ' + nowHM(); const by = stWho(); const id = ncrNo(pid);
      const n = { id, pid, date: f.date, at, by, byRole: S.role, sev, cat: f.cat, wbs: f.wbs || '', loc: f.loc.trim(), d: f.d.trim(), ref: f.ref.trim(), rtype: f.rtype, resp: f.resp.trim(), cause: (f.cause || '').trim() || 'Under investigation', imm: f.imm.trim(), action: '', target: addDays(f.date, S0.days), closed: null, cost: +f.cost || 0, imgs: phGet('ncr'), att: FILES.ncrRep || null, st: 'Raised', v5: 1, hist: [] };
      ncrHist(n, 'Raised (' + sev + ')'); S.ncrs.unshift(n);
      log(`Raised ${id} – ${sev} ${f.cat}: ${n.d.slice(0, 80)}`, pid, 'Quality');
      toast(`${id} raised · PM – Civil, PM – Commercial and QE notified${sev === 'Critical' ? ' · MD alerted' : ''} · response within ${S0.resp} h · target ${fds(n.target)}`);
      if (opts.after) { save(); ovBack(); opts.after(n); return false; }
    }, 'Raise NCR');
  if (opts.keep) { phDraw('ncr'); } else { phInit('ncr', []); fileInit('ncrRep', null); }
  const fm = document.getElementById('mform'); if (!fm) return;
  const sh = () => { const s = NCR_SEV[fm.sev.value]; document.getElementById('n-sevh').textContent = `${s.t}. PM – Civil responds within ${s.resp} h · target ${s.days} days${fm.sev.value === 'Critical' ? ' (or as agreed with the structural consultant)' : ''}`; };
  fm.sev.addEventListener('change', sh); sh();
  fm.pid.addEventListener('change', () => ncrForm5({ ...opts, pid: fm.pid.value, keep: { ...Object.fromEntries(new FormData(fm).entries()), wbs: '' } }));
}
/* a failed test raises the NCR automatically (no photos needed — the test report is attached) */
function ncrAuto(t, d, date) {
  if (t.ncr && S.ncrs.some(n => n.id === t.ncr)) return t.ncr;
  const id = ncrNo(t.pid); const at = TODAY + ' ' + nowHM();
  const n = { id, pid: t.pid, date: date || TODAY, at, by: stWho(), byRole: S.role, sev: 'Major', cat: 'Test failure', wbs: t.wbs || '', loc: t.loc || '', d, ref: t.id, rtype: t.sup ? 'Vendor' : 'Contractor', resp: t.sup || '', cause: 'Under investigation', imm: 'Hold on the element; structural consultant informed', action: '', target: addDays(date || TODAY, 7), closed: null, cost: 0, imgs: [], att: t.rep || null, st: 'Raised', v5: 1, auto: 1, hist: [] };
  ncrHist(n, 'Raised automatically from failed test ' + t.id); S.ncrs.unshift(n); t.ncr = id;
  log(`Raised ${id} automatically – failed test ${t.id}`, t.pid, 'Quality'); return id;
}

/* ---------- NCR record: the whole flow ---------- */
function ncrView(n) {
  const st = ncrSt(n), sev = ncrSev(n), S0 = NCR_SEV[sev]; const kv = (a, b) => b ? `<div class="spread"><span class="sm muted">${a}</span><span class="sm" style="text-align:right;max-width:70%">${b}</span></div>` : '';
  const el = n.wbs ? wbsElOf(n.pid, n.wbs) : null; const mat = ncrMat(n); const ap = n.ap && S.approvals.find(a => a.id === n.ap);
  const B = (act, t, cls) => `<button type="button" class="btn sm ${cls || ''}" data-act="${act}" data-id="${e(n.id)}">${t}</button>`;
  const ackLate = !n.ack && n.at && ncrHrs(n.at) > 24;
  const acts = [];
  if (!n.closed) {
    if (!n.ack && ncrRole('PM – Civil', 'MD')) acts.push(B('ncrAck', 'Record acknowledgement'));
    if (['Raised', 'Acknowledged', 'Disposition decided'].includes(st) && n.dispOk !== 0 && ncrRole('PM – Civil', 'Quality Engineer', 'MD')) acts.push(B('ncrDisp', n.disp ? 'Change disposition' : 'Decide disposition', 'pri'));
    if ((st === 'Disposition decided' && n.dispOk !== 0 || st === 'Reopened') && ncrRole('Site Engineer', 'Quality Engineer', 'PM – Civil')) acts.push(B('ncrCapa', n.capa ? 'Resubmit root cause & CAPA' : 'Root cause & CAPA', 'pri'));
    if (st === 'CAPA submitted' && ncrRole('Quality Engineer')) acts.push(B('ncrCapaOk', 'Accept CAPA', 'good'), B('ncrCapaRet', 'Return CAPA', 'bad'));
    if (st === 'CAPA accepted' && ncrRole('Site Engineer', 'PM – Civil')) acts.push(B('ncrWork', 'Start rework'));
    if (['CAPA accepted', 'Rework in progress'].includes(st) && ncrRole('Site Engineer', 'PM – Civil')) acts.push(B('ncrReady', 'Ready for verification (after-photos)', 'pri'));
    if (st === 'Ready for verification' && sev !== 'Minor' && !n.pph && ncrRole('Project Planning Head')) acts.push(B('ncrPph', 'Record review (Project Planning Head)', 'pri'));
    if (st === 'Ready for verification' && ncrRole('Quality Engineer')) acts.push(B('ncrClose', 'Verify & close', 'good'), B('ncrRejV', 'Not accepted — rework again', 'bad'));
    if (ncrRole('PM – Commercial', 'Billing Engineer', 'MD')) acts.push(B('ncrCost', n.out ? 'Update cost & outcome' : 'Cost & outcome'));
    if (ncrRole('PM – Civil', 'Quality Engineer')) acts.push(B('ncrSev', 'Change severity'));
  } else if (ncrRole('Quality Engineer', 'PM – Civil')) acts.push(B('ncrReopen', 'Reopen (same defect again)', 'bad'));
  const c = n.capa;
  drawer('NCR ' + e(n.id), `<div class="stack">${rule(`${pill(sev, S0.tone)} ${e(n.cat || '')} · ${e(pname(n.pid))} · found ${fd(n.date)} · ${ncrStPill(n)}${n.auto ? ' ' + pill('from failed test', 'info') : ''}${!n.closed && n.target < TODAY ? ' ' + pill('target missed', 'bad') : ''}`)}
    <div class="minilife">${NCR_ST.map((s, i) => `<i class="${i < ncrStep(n) || n.closed ? 'd' : i === ncrStep(n) ? 'c' : ''}"></i>`).join('')}</div>
    <div class="sm">${NCR_ST.map((s, i) => i === ncrStep(n) && !n.closed ? `<b>${s}</b>` : s).join(' → ')}${ncrNext(n) ? `<div class="muted">Next: ${e(ncrNext(n))}</div>` : ''}</div>
    ${kv('Found vs required', `<b>${e(n.d)}</b>`)}${kv('Location', e(n.loc))}${kv('WBS element', el ? `${code(el.c)} ${e(el.n)} ${n.closed ? '' : pill('Held from billing', 'warn')}` : '')}${kv('Reference', e(n.ref || ''))}
    ${kv('Responsible party', e([n.rtype, n.resp].filter(Boolean).join(' · ')))}${kv('Acknowledged', n.ack ? e(n.ack.who + ' · ' + fdt(n.ack.at) + (n.ack.by ? ' — recorded by ' + n.ack.by : '')) : ackLate ? '<span style="color:var(--warn)">Not acknowledged in 24 h — treated as accepted</span>' : '')}
    ${kv('Cause', e(n.cause || ''))}${kv('Immediate action', e(n.imm || ''))}${kv('Raised by', e((n.by || '—') + (n.at ? ' · ' + fdt(n.at) : '')))}${kv('Response due', !n.disp && n.at ? `${S0.resp} h from raising` : '')}${kv('Target closure', `${fd(n.target)}${n.tgtWhy ? ' — ' + e(n.tgtWhy) : ''}`)}
    ${n.disp ? `<div class="code">DISPOSITION</div>${kv('Decision', `<b>${e(n.disp)}</b>${n.dispOk === 0 ? ' ' + pill('waiting for MD', 'warn') : n.dispOk === 1 && n.disp === 'Use-as-is (concession)' ? ' ' + pill('MD approved', 'good') : ''}`)}${kv('Method / basis', e(n.dispNote || ''))}${kv('Approval', e(NCR_DISP[n.disp] || ''))}${kv('Decided by', e((n.dispBy || '') + (n.dispAt ? ' · ' + fdt(n.dispAt) : '')))}` : ''}
    ${ap && ap.status === 'Pending' ? `<div class="row">${apActs(ap, 'ntf')}</div>` : ''}
    ${c ? `<div class="code">ROOT CAUSE &amp; CAPA ${c.ok ? pill('accepted by QE', 'good') : c.ret ? pill('returned', 'bad') : pill('with QE', 'warn')}</div>${kv('5-Why', c.why.map((w, i) => `${i + 1}. ${e(w)}`).join('<br>'))}${kv('Cause category', e(c.cat))}${kv('Root cause', `<b>${e(c.root)}</b>`)}${kv('Corrective action', e(c.ca))}${kv('Preventive action', e(c.pa))}${kv('Owner / target', e(c.own + ' · ' + fds(c.due)))}${kv('Task', c.task ? code(c.task) : '')}${kv('QE remark', e(c.ret || c.okRem || ''))}` : ''}
    ${n.pph ? `<div class="code">PROJECT PLANNING HEAD REVIEW</div>${kv('Review', e(n.pph.rem) + ' · ' + e(n.pph.by) + ' · ' + fdt(n.pph.at))}` : ''}
    <div class="code">COST</div>${kv('Estimated / total cost', inr(n.cost || 0))}${kv('Rework material issued (issue slips with this NCR)', mat ? inr(mat) : '')}${n.costs ? kv('Break-up', Object.entries(n.costs).filter(([, x]) => x).map(([h, x]) => e(h) + ' ' + inr(x)).join(' · ')) : ''}${kv('Outcome', n.out ? `<b>${e(n.out)}</b>${n.rec ? ' · recovered ' + inr(n.rec) : ''}${n.recRef ? ' · ' + e(n.recRef) : ''}` : '<span class="muted">not recorded yet (needed before closure)</span>')}
    ${n.att ? `<div class="sm">📎 <a href="#" data-act="ncrAtt" data-id="${e(n.id)}">${e(n.att.name)}</a></div>` : ''}
    <div class="code">PHOTOS — BEFORE</div>${ncrGallery(n.imgs, n.id, 'imgs')}
    ${(n.after || []).length || n.ready ? `<div class="code">PHOTOS — AFTER</div>${ncrGallery(n.after, n.id, 'after')}${n.ready ? `<div class="sm">${e(n.ready.note || '')} · ${e(n.ready.by)} · ${fdt(n.ready.at)}</div>` : ''}` : ''}
    ${n.closed ? `<div class="sm">Verified and closed by <b>${e(n.closedBy || '—')}</b> on ${fd(n.closed)}${n.closeRem ? ' — ' + e(n.closeRem) : ''}</div>` : ''}
    ${(n.hist || []).length ? `<div class="sm muted">${n.hist.map(h => `${fdt(h.at)} · ${e(h.ev)} — ${e(h.by || '')}`).join('<br>')}</div>` : ''}
    ${acts.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">${acts.join('')}</div>` : `<div class="sm muted">${n.closed ? '' : 'Your role has no step to do on this NCR now.'}</div>`}</div>`);
}
const ncrById = id => S.ncrs.find(x => x.id === id);
const ncrReopenView = id => { const n = ncrById(id); if (n) { save(); closeOv(); rerender(); ncrView(n); } };
const ncrAfter = id => setTimeout(() => ncrReopenView(id), 0);

Object.assign(ACT15, {
  newNcr: () => ncrForm5({}),
  ncrView: d => { const n = ncrById(d.id); if (n) ncrView(n); },
  closeNcr: d => { const n = ncrById(d.id); if (n) ncrView(n); },
  ncrImg: d => { const n = ncrById(d.id); const im = n && (n[d.set] || [])[+d.i]; if (im) drawer(e(im.cap || 'Photo'), `<img src="${im.src}" alt="${e(im.cap || 'Photo')}" style="width:100%;border-radius:8px">`); },
  ncrAtt: d => { const n = ncrById(d.id); if (n && n.att) attOpen(n.att); },
  ncrAck: d => { const n = ncrById(d.id); if (!n) return;
    modal('Acknowledgement · ' + e(n.id), rule('The contractor or vendor acknowledges within 24 hours. They are not software users, so PM – Civil records it here. Not acknowledged in 24 h = treated as accepted.') + fields([{ k: 'who', l: 'Acknowledged by (name, firm)', req: 1, v: n.resp, w: 1 }, { k: 'how', l: 'How', type: 'select', o: ['Signed copy', 'Email', 'WhatsApp', 'In person at site'] }]),
      f => { n.ack = { who: f.who + ' (' + f.how + ')', at: TODAY + ' ' + nowHM(), by: stWho() }; if (ncrSt(n) === 'Raised') n.st = 'Acknowledged'; ncrHist(n, 'Acknowledged by ' + f.who); log(`${n.id}: acknowledged by ${f.who}`, n.pid, 'Quality'); ncrAfter(n.id); }, 'Save'); },
  ncrDisp: d => { const n = ncrById(d.id); if (!n) return; const sev = ncrSev(n);
    modal('Disposition · ' + e(n.id), rule(`PM – Civil and the QE decide within the response time (${NCR_SEV[sev].resp} h for ${sev}). For structural NCRs the repair method comes <b>in writing</b> from the structural consultant. <b>Use-as-is (concession)</b> goes to the MD for approval.`) +
      fields([{ k: 'disp', l: 'Disposition', type: 'select', o: Object.keys(NCR_DISP).map(x => [x, x + ' — ' + NCR_DISP[x]]), v: n.disp || 'Rework', w: 1 }, { k: 'note', l: 'Method / basis (repair method, consultant letter ref.)', v: n.dispNote || '', req: 1, w: 1 }, { k: 'target', l: 'Target closure date', type: 'date', v: n.target, req: 1 }, { k: 'tgtWhy', l: 'Reason if the target date changes', v: '' }]),
      f => { if (f.target !== n.target && !(f.tgtWhy || '').trim() && n.disp) { toast('Give the reason for the new target date — the missed date still counts for escalation'); return false; }
        if (f.target < n.date) { toast('The target date cannot be before the date found'); return false; }
        const at = TODAY + ' ' + nowHM(); if (f.target !== n.target) { n.tgt0 = n.tgt0 || n.target; n.target = f.target; n.tgtWhy = (f.tgtWhy || '').trim(); }
        n.disp = f.disp; n.dispNote = f.note.trim(); n.dispBy = stWho() + ' (' + S.role + ')'; n.dispAt = at; n.action = f.disp + ' – ' + n.dispNote; n.st = 'Disposition decided';
        if (f.disp === 'Use-as-is (concession)') { n.dispOk = 0; S.approvals.unshift({ id: nextApId(), kind: 'ncrc', ref: n.id, pid: n.pid, t: `Concession (use-as-is) – ${n.id}: ${n.d.slice(0, 70)}`, amt: n.cost || null, role: 'MD', rule: 'MG-SOP-QA-002 C1: use-as-is (concession) needs the structural consultant and the MD; the client too if the contract requires — basis: ' + n.dispNote, from: stWho(), on: TODAY, at, status: 'Pending' }); n.ap = S.approvals[0].id; }
        else { n.dispOk = 1; const old = n.ap && S.approvals.find(a => a.id === n.ap && a.status === 'Pending'); if (old) { old.status = 'Withdrawn'; n.ap = null; } }
        ncrHist(n, 'Disposition: ' + f.disp + (n.dispOk === 0 ? ' — sent to MD' : '')); log(`${n.id}: disposition ${f.disp}`, n.pid, 'Quality'); toast(n.dispOk === 0 ? 'Concession sent to the MD for approval' : 'Disposition recorded · root cause and CAPA due within 48 h'); ncrAfter(n.id); }, 'Save disposition'); },
  ncrSev: d => { const n = ncrById(d.id); if (!n) return;
    modal('Severity · ' + e(n.id), rule('Only <b>PM – Civil</b> can lower the severity. Raising it to Critical alerts the MD at once.') + fields([{ k: 'sev', l: 'Severity', type: 'select', o: Object.keys(NCR_SEV).map(s => [s, s + ' — ' + NCR_SEV[s].t]), v: ncrSev(n), w: 1 }, { k: 'why', l: 'Reason', req: 1, w: 1 }]),
      f => { if (NCR_RANK[f.sev] < NCR_RANK[ncrSev(n)] && S.role !== 'PM – Civil') { toast('Only PM – Civil can lower the severity'); return false; } if (f.sev === ncrSev(n)) return; const old = ncrSev(n); n.sev = f.sev; ncrHist(n, `Severity ${old} → ${f.sev}: ${f.why}`); log(`${n.id}: severity ${old} → ${f.sev}`, n.pid, 'Quality'); ncrAfter(n.id); }, 'Save'); },
  ncrCapa: d => { const n = ncrById(d.id); if (!n) return; const c = n.capa || {}; const w = c.why || [];
    modal('Root cause & CAPA · ' + e(n.id), rule('The responsible party gives the root cause within 48 hours of the disposition; enter it here. Ask “why?” until you reach a <b>process</b> cause. The preventive action changes the system where possible: a check added to the checklist master, a toolbox-talk topic, the vendor on watch, or a revised method statement.') +
      fields([{ k: 'w1', l: 'Why 1', v: w[0] || '', req: 1, w: 1 }, { k: 'w2', l: 'Why 2', v: w[1] || '', req: 1, w: 1 }, { k: 'w3', l: 'Why 3', v: w[2] || '', w: 1 }, { k: 'w4', l: 'Why 4', v: w[3] || '', w: 1 }, { k: 'w5', l: 'Why 5', v: w[4] || '', w: 1 }, { k: 'cat', l: 'Cause category', type: 'select', o: NCR_CAUSE, v: c.cat || 'Method' }, { k: 'root', l: 'Root cause', v: c.root || '', req: 1, w: 1 }, { k: 'ca', l: 'Corrective action (fix this defect)', v: c.ca || '', req: 1, w: 1 }, { k: 'pa', l: 'Preventive action (stop it happening again)', v: c.pa || '', req: 1, w: 1 }, { k: 'own', l: 'Owner of the corrective action', type: 'select', o: RACI_ROLES.map(([x, l]) => [x, l]), v: c.ownK || 'SE' }, { k: 'due', l: 'Target date', type: 'date', v: c.due || n.target, req: 1 }, { k: 'task', l: 'Corrective-action task in Task manager', type: 'select', o: [['1', 'Create / keep a linked task'], ['0', 'No task']], v: c.task || !n.capa ? '1' : '0' }]),
      f => { const at = TODAY + ' ' + nowHM(); const why = [f.w1, f.w2, f.w3, f.w4, f.w5].map(x => (x || '').trim()).filter(Boolean);
        n.capa = { why, cat: f.cat, root: f.root.trim(), ca: f.ca.trim(), pa: f.pa.trim(), ownK: f.own, own: (S.team[n.pid] || {})[f.own] || roleName(f.own), due: f.due, by: stWho(), at, task: c.task || '' };
        if (f.task === '1') { let t = c.task && S.tasks.find(x => x.id === c.task);
          if (!t) { const p = P(n.pid); const tid = 'TSK-' + nextNo(S.tasks.map(x => x.id), 'TSK-', 101); t = { id: tid, pid: n.pid, stage: p.stage, wbs: n.wbs || '', t: `${n.capa.ca.slice(0, 80)} (${n.id})`, desc: 'Corrective action for ' + n.id + ': ' + n.capa.ca + ' — root cause: ' + n.capa.root, cat: 'NCR / rework', src: n.id, who: f.own, ver: f.own === 'QE' ? 'PMCIV' : 'QE', byK: typeof meK === 'function' ? meK() : '', prio: ncrSev(n) === 'Minor' ? 'Medium' : 'High', at, start: TODAY, by: stWho() + ' (' + S.role + ')', due: f.due, align: false, status: 'Open', st: 'Assigned', done: null, ncr: n.id, rework: 0, att: (n.imgs || []).map(im => ({ name: 'NCR photo', type: 'image/jpeg', src: im.src, at: im.at, by: n.by, stage: 'creation', doc: 'Defect photo + NCR form' })), log: [{ at, who: stWho(), what: 'Corrective-action task for ' + n.id }] }; S.tasks.unshift(t); n.capa.task = tid; }
          else { t.due = f.due; t.who = f.own; (t.log = t.log || []).push({ at, who: stWho(), what: 'CAPA resubmitted — owner / target updated' }); n.capa.task = t.id; } }
        n.cause = n.capa.root; n.st = 'CAPA submitted'; ncrHist(n, 'Root cause & CAPA submitted' + (n.capa.task ? ' · task ' + n.capa.task : '')); log(`${n.id}: CAPA submitted`, n.pid, 'Quality'); toast('CAPA sent to the QE for acceptance'); ncrAfter(n.id); }, 'Submit CAPA'); },
  ncrCapaOk: d => { const n = ncrById(d.id); if (!n || !n.capa) return; modal('Accept CAPA · ' + e(n.id), fields([{ k: 'rem', l: 'Remark (optional)', w: 1 }]), f => { n.capa.ok = TODAY + ' ' + nowHM(); n.capa.okRem = f.rem || ''; delete n.capa.ret; n.st = 'CAPA accepted'; ncrHist(n, 'CAPA accepted by QE'); log(`${n.id}: CAPA accepted`, n.pid, 'Quality'); ncrAfter(n.id); }, 'Accept'); },
  ncrCapaRet: d => { const n = ncrById(d.id); if (!n || !n.capa) return; modal('Return CAPA · ' + e(n.id), rule('Returned root causes are resubmitted within 24 hours.') + fields([{ k: 'rem', l: 'What is missing', req: 1, w: 1 }]), f => { n.capa.ret = f.rem; n.capa.ok = null; n.st = 'Disposition decided'; ncrHist(n, 'CAPA returned: ' + f.rem); log(`${n.id}: CAPA returned`, n.pid, 'Quality'); ncrAfter(n.id); }, 'Return'); },
  ncrWork: d => { const n = ncrById(d.id); if (!n) return; n.st = 'Rework in progress'; n.workAt = TODAY + ' ' + nowHM(); ncrHist(n, 'Rework started'); const t = n.capa && n.capa.task && S.tasks.find(x => x.id === n.capa.task); if (t && ['Open'].includes(t.status) && typeof tSet === 'function') tSet(t, 'In Progress', 'rework started on ' + n.id); log(`${n.id}: rework started`, n.pid, 'Quality'); ncrReopenView(n.id); },
  ncrReady: d => { const n = ncrById(d.id); if (!n) return;
    modal('Ready for verification · ' + e(n.id), rule('Upload the after-photos (same views as the before-photos) and any test results. The QE inspects within 24 hours.') + `<div class="form"><div class="f w"><label for="f-note">What was done</label><input id="f-note" name="note" required></div>${phBox('ncrAft', 'After-photos (at least 1)')}</div>`,
      f => { if (!(PHS.ncrAft || []).length) { toast('Add at least one after-photo'); return false; } n.after = phGet('ncrAft'); n.ready = { note: f.note, by: stWho(), at: TODAY + ' ' + nowHM() }; n.st = 'Ready for verification'; const t = n.capa && n.capa.task && S.tasks.find(x => x.id === n.capa.task); if (t && t.status !== 'Done' && typeof tSet === 'function') { t.prog = 100; t.comp = { note: 'NCR ready for verification — ' + f.note, by: stWho(), at: n.ready.at }; tSet(t, 'Pending Verification', n.id + ' ready for verification'); } ncrHist(n, 'Ready for verification'); log(`${n.id}: ready for verification`, n.pid, 'Quality'); toast('The QE has been notified to verify'); ncrAfter(n.id); }, 'Send for verification');
    phInit('ncrAft', n.after || []); },
  ncrPph: d => { const n = ncrById(d.id); if (!n) return; modal('Review · ' + e(n.id), rule(`${ncrSev(n)} NCR: the Project Planning Head reviews before the QE closes it.`) + fields([{ k: 'rem', l: 'Review remark', req: 1, w: 1 }]), f => { n.pph = { rem: f.rem, by: stWho(), at: TODAY + ' ' + nowHM() }; ncrHist(n, 'Reviewed by Project Planning Head'); log(`${n.id}: reviewed by Project Planning Head`, n.pid, 'Quality'); ncrAfter(n.id); }, 'Save review'); },
  ncrCost: d => { const n = ncrById(d.id); if (!n) return; const c = n.costs || {}; const mat = Math.round(ncrMat(n));
    modal('Cost & outcome · ' + e(n.id), rule(`Cost of the NCR: rework labour, rework material, wasted material, testing, equipment and provable delay. Contractor responsible → deduction in the Contractor Bill Check Sheet (D-31) on their next bill; vendor responsible → debit note against the GRN / invoice; internal or design cause → booked to the project.${mat ? ` Rework material issued against this NCR so far: <b>${inr(mat)}</b>.` : ''}`) +
      fields([{ k: 'lab', l: 'Rework labour ₹', type: 'number', v: c['Labour'] || 0 }, { k: 'mat', l: 'Rework material ₹', type: 'number', v: c['Material'] != null ? c['Material'] : mat }, { k: 'waste', l: 'Wasted material ₹', type: 'number', v: c['Wasted material'] || 0 }, { k: 'test', l: 'Testing ₹', type: 'number', v: c['Testing'] || 0 }, { k: 'eq', l: 'Equipment ₹', type: 'number', v: c['Equipment'] || 0 }, { k: 'delay', l: 'Provable delay ₹', type: 'number', v: c['Delay'] || 0 }, { k: 'out', l: 'Outcome', type: 'select', o: NCR_OUT, v: n.out || 'Recovered' }, { k: 'rec', l: 'Amount recovered / claimed ₹', type: 'number', v: n.rec || 0 }, { k: 'ref', l: 'Deduction / debit note / claim ref.', v: n.recRef || '', w: 1 }]),
      f => { n.costs = { 'Labour': +f.lab || 0, 'Material': +f.mat || 0, 'Wasted material': +f.waste || 0, 'Testing': +f.test || 0, 'Equipment': +f.eq || 0, 'Delay': +f.delay || 0 }; n.cost = Object.values(n.costs).reduce((s, x) => s + x, 0); n.out = f.out; n.rec = +f.rec || 0; n.recRef = f.ref || ''; ncrHist(n, `Cost ${inr(n.cost)} · ${f.out}`); log(`${n.id}: cost ${inr(n.cost)} – ${f.out}`, n.pid, 'Quality'); ncrAfter(n.id); }, 'Save'); },
  ncrClose: d => { const n = ncrById(d.id); if (!n) return; const sev = ncrSev(n);
    if (S.role !== 'Quality Engineer') { toast('Only the Quality Engineer verifies and closes an NCR'); return; }
    if (!n.capa || !n.capa.ok) { toast('The CAPA must be accepted first'); return; }
    if (sev === 'Major' && !n.pph) { toast('Major NCR: the Project Planning Head reviews it before closure'); return; }
    if (!n.out) { toast('The cost outcome must be recorded first (PM – Commercial)'); return; }
    modal('Verify & close · ' + e(n.id), rule('Check the result against the original requirement. Closing releases the billing hold on the WBS element.' + (sev === 'Critical' ? ' <b>Critical: joint verification by QE, PM – Civil and the structural consultant</b>; attach the client sign-off if the contract requires it.' : '')) + fields([{ k: 'rem', l: 'Verification remark', req: 1, w: 1 }, { k: 'pa', l: 'Preventive action is in place', type: 'select', o: ['Yes', 'No'] }].concat(sev === 'Critical' ? [{ k: 'joint', l: 'Joint verification done (QE, PM – Civil, structural consultant)', type: 'select', o: ['Yes', 'No'] }] : [])),
      f => { if (f.pa !== 'Yes') { toast('The preventive action must be in place before closure'); return false; } if (sev === 'Critical' && f.joint !== 'Yes') { toast('Critical NCR: joint verification is needed'); return false; }
        n.closed = TODAY; n.closedBy = stWho(); n.closeRem = f.rem; n.st = 'Closed'; const tk = n.capa && n.capa.task && S.tasks.find(x => x.id === n.capa.task); if (tk && typeof tSet === 'function' && !T_FINAL.includes(tSt(tk))) { tk.vBy = stWho(); tSet(tk, 'Closed', 'verified with ' + n.id); } ncrHist(n, 'Verified & closed'); log(`Verified & closed ${n.id}`, n.pid, 'Quality'); toast(`${n.id} closed${n.wbs ? ' · billing hold on ' + n.wbs + ' released' : ''}`); ncrAfter(n.id); }, 'Close NCR'); },
  ncrRejV: d => { const n = ncrById(d.id); if (!n) return; modal('Not accepted · ' + e(n.id), rule('The NCR stays open and goes back to rework.') + fields([{ k: 'rem', l: 'What is still not as required', req: 1, w: 1 }]), f => { n.st = 'Rework in progress'; n.ready = null; const t = n.capa && n.capa.task && S.tasks.find(x => x.id === n.capa.task); if (t && typeof tSet === 'function') { t.rework = (t.rework || 0) + 1; t.comp = null; tSet(t, 'Reopened', n.id + ' verification not accepted'); } ncrHist(n, 'Verification not accepted: ' + f.rem); log(`${n.id}: verification not accepted`, n.pid, 'Quality'); ncrAfter(n.id); }, 'Send back'); },
  ncrReopen: d => { const n = ncrById(d.id); if (!n) return; modal('Reopen · ' + e(n.id), rule('If the same defect reappears on the same element (also during the defect liability period) the original NCR is reopened — not a new one.') + fields([{ k: 'why', l: 'What reappeared', req: 1, w: 1 }, { k: 'target', l: 'New target date', type: 'date', v: addDays(TODAY, NCR_SEV[ncrSev(n)].days), req: 1 }]),
      f => { n.reopened = (n.reopened || 0) + 1; n.closed = null; n.st = 'Reopened'; n.target = f.target; n.ready = null; ncrHist(n, 'Reopened: ' + f.why); log(`${n.id} reopened – ${f.why}`, n.pid, 'Quality'); ncrAfter(n.id); }, 'Reopen'); },
});

/* concession approved / returned by the MD */
DECIDE_HOOKS.push((a, ok) => { if (a.kind !== 'ncrc') return; const n = ncrById(a.ref); if (!n) return;
  if (ok) { n.dispOk = 1; ncrHist(n, 'Concession approved by MD'); } else { n.dispOk = null; n.disp = null; n.st = n.ack ? 'Acknowledged' : 'Raised'; ncrHist(n, 'Concession returned by MD' + (a.rem ? ': ' + a.rem : '')); } });

/* escalation (N-07): L1 response time → PM – Civil; L2 target missed → Project Planning Head; Critical → MD */
ALERT_HOOKS.push(add => {
  (S.ncrs || []).filter(n => !n.closed && entOk(P(n.pid))).forEach(n => { const sev = ncrSev(n), S0 = NCR_SEV[sev];
    if (sev === 'Critical') add('critical', n.pid, `${n.id}: CRITICAL NCR open – ${String(n.d).slice(0, 80)}`, 'MG-SOP-QA-002 N-01: Critical NCR → MD on raising; reviewed every 48 h', 'MD', 'D-28');
    if (n.at && !n.disp && ncrHrs(n.at) > S0.resp) add('high', n.pid, `${n.id}: no disposition ${Math.floor(ncrHrs(n.at))} h after raising (${sev}: ${S0.resp} h) – ${String(n.d).slice(0, 60)}`, 'NCR L1: response time missed → PM – Civil reminded', 'PM – Civil', 'D-28');
    if (n.target < TODAY) add('high', n.pid, `${n.id}: target ${fds(n.target)} missed – ${ncrSt(n)} – ${String(n.d).slice(0, 60)}`, 'NCR L2: target date missed → Project Planning Head (Monday review, revised date with reason)', 'Project Planning Head', 'D-28');
    if (ncrSt(n) === 'Ready for verification' && n.ready && ncrHrs(n.ready.at) > 24) add('medium', n.pid, `${n.id}: waiting for verification since ${fdt(n.ready.at)}`, 'QE inspects within 24 hours of “ready for verification”', 'Quality Engineer', 'D-28');
    if (ncrSt(n) === 'Disposition decided' && n.dispOk !== 0 && !n.capa && n.dispAt && ncrHrs(n.dispAt) > 48) add('medium', n.pid, `${n.id}: root cause & CAPA not given within 48 h of the disposition`, 'Responsible party gives root cause within 48 hours', 'PM – Civil', 'D-28'); });
});
/* notifications (N-04 and the SOP's notification list) */
NTF_HOOKS.push(out => { const lim = addDays(TODAY, -7); const me = myEscName();
  const push = (n, k, t) => out.push({ key: 'NCR|' + n.id + '|' + k, at: (n.hist || []).slice(-1)[0] ? n.hist.slice(-1)[0].at : n.at || n.date, mine: 0, a: { id: n.id, pseudo: 1, kind: 'ncr', pid: n.pid, status: 'Pending', t, from: n.by, at: n.at || n.date, ntfAct: `<button type="button" class="btn sm" data-act="ncrView" data-id="${e(n.id)}">Open NCR</button>` } });
  (S.ncrs || []).filter(n => n.v5 && entOk(P(n.pid))).forEach(n => { const st = ncrSt(n), sev = ncrSev(n);
    if (!n.closed && n.date >= lim && !nameEq(n.by, me) && (['PM – Civil', 'PM – Commercial', 'Quality Engineer'].includes(S.role) || (sev === 'Critical' && S.role === 'MD'))) push(n, 'R', `NCR ${n.id} raised – ${sev} ${n.cat || ''}: ${String(n.d).slice(0, 80)}`);
    if (st === 'CAPA submitted' && S.role === 'Quality Engineer') push(n, 'C', `NCR ${n.id}: root cause & CAPA submitted — accept or return`);
    if (st === 'Ready for verification' && S.role === 'Quality Engineer') push(n, 'V', `NCR ${n.id} ready for verification`);
    if (st === 'Ready for verification' && sev !== 'Minor' && !n.pph && S.role === 'Project Planning Head') push(n, 'P', `NCR ${n.id} (${sev}) — your review is needed before closure`);
    if (st === 'Reopened' && ['PM – Civil', 'Quality Engineer'].includes(S.role)) push(n, 'O' + (n.reopened || 1), `NCR ${n.id} reopened`);
    if (n.closed && n.closed >= lim && (['PM – Civil', 'PM – Commercial'].includes(S.role) || nameEq(n.by, me)) && !nameEq(n.closedBy, me)) push(n, 'X', `NCR ${n.id} closed${n.wbs ? ' — billing hold on ' + n.wbs + ' released' : ''}`); });
});

/* ---------- Test register (D-27): test with its report ---------- */
const TEST_TYPES = ['Concrete cubes (7 / 28-day)', 'Slump', 'Steel – tensile / bend', 'Bricks / blocks', 'Soil – field density', 'Water / admixture', 'Other'];
const isCube = t => /cube/i.test(t.type || '') || (t.type == null && t.req != null);
function testForm(opts) {
  opts = opts || {}; const ps = projs().filter(dprOk); const pid = opts.pid && P(opts.pid) ? opts.pid : (P(S.pf) && dprOk(P(S.pf)) ? S.pf : (ps[0] || {}).id); if (!pid) { toast('No project on site yet'); return; }
  const p = P(pid); const W = S.wbs[pid]; const els = W ? W.els.filter(x => x.lvl === 2) : []; const k = opts.keep || {};
  const date = opts.date && stDates().includes(opts.date) ? opts.date : TODAY;
  const opt = (v, t, cur) => `<option value="${e(v)}" ${v === cur ? 'selected' : ''}>${e(t)}</option>`; const v = (n, d) => e(k[n] != null ? k[n] : d != null ? d : '');
  modal('Test / check with report · D-27', rule(`<b>${e(p.code)} · ${e(p.short)}</b> — every test is recorded with its report (photo of the site register or the lab report, image or PDF). Concrete cubes: record the set when it is cast; enter the 7- and 28-day results with the lab report when they come. <b>A failed result raises an NCR automatically.</b> The test shows in the DPR of the day.`) +
    `<div class="form">
      <div class="f"><label for="t-pid">Project</label><select id="t-pid" name="pid">${ps.map(x => opt(x.id, x.code + ' · ' + x.short, pid)).join('')}</select></div>
      <div class="f"><label for="t-date">Date</label><select id="t-date" name="date">${stDates().map(y => opt(y, fd(y) + (y === TODAY ? ' (today)' : ''), k.date || date)).join('')}</select></div>
      <div class="f"><label for="t-type">Test</label><select id="t-type" name="type">${TEST_TYPES.map(x => opt(x, x, k.type || TEST_TYPES[0])).join('')}</select></div>
      <div class="f"><label for="t-mat">Material / grade</label><input id="t-mat" name="mat" value="${v('mat')}" placeholder="e.g. M30, Fe500D, AAC block" required></div>
      <div class="f w"><label for="t-loc">Location / element / lot</label><input id="t-loc" name="loc" value="${v('loc')}" placeholder="e.g. L4 slab Wing A, TMT lot JS-2219" required></div>
      <div class="f"><label for="t-wbs">WBS element</label><select id="t-wbs" name="wbs"><option value="">—</option>${els.map(x => opt(x.c, x.c + ' ' + x.n, k.wbs || '')).join('')}</select></div>
      <div class="f"><label for="t-sid">Sample / set no.</label><input id="t-sid" name="sid" value="${v('sid')}" placeholder="e.g. CB-201 (6 nos)"></div>
      <div class="f"><label for="t-lab">Tested at</label><select id="t-lab" name="lab">${['Site lab', 'External lab (NABL)', 'Supplier test certificate'].map(x => opt(x, x, k.lab || 'Site lab')).join('')}</select></div>
      <div class="f"><label for="t-sup">Supplier / contractor (for an NCR)</label><input id="t-sup" name="sup" value="${v('sup')}"></div>
      <div class="f" id="t-reqf"><label for="t-req">Required strength N/mm²</label><input id="t-req" name="req" type="number" step="any" min="0" value="${v('req')}"></div>
      <div class="f w" id="t-valf"><label for="t-val">Result (values)</label><input id="t-val" name="val" value="${v('val')}" placeholder="e.g. Slump 110 mm vs 100 ± 25; YS 548 N/mm²"></div>
      <div class="f" id="t-outf"><label for="t-out">Outcome</label><select id="t-out" name="out">${['Pass', 'Fail'].map(x => opt(x, x, k.out || 'Pass')).join('')}</select></div>
      ${fileBox('test', 'Test report', 'Image or PDF — required for a result; for cubes, the cube register photo is optional')}
    </div>`,
    f => {
      if (f.pid !== pid) { testForm({ ...opts, pid: f.pid, keep: { ...f, wbs: '' } }); return false; }
      if (!(f.mat || '').trim() || !(f.loc || '').trim()) { toast('Enter the material and the location'); return false; }
      const cube = /cube/i.test(f.type); const rep = FILES.test || null;
      if (cube && !(+f.req > 0)) { toast('Enter the required strength (e.g. 30 for M30)'); return false; }
      if (!cube && !(f.val || '').trim()) { toast('Enter the result values'); return false; }
      if (!cube && !rep) { toast('Attach the test report'); return false; }
      const pre = 'T-' + stCode(pid) + '-'; const id = pre + String(nextNo(S.tests.map(x => x.id), pre, 1)).padStart(3, '0'); const at = TODAY + ' ' + nowHM();
      const t = { id, pid, date: f.date, at, by: stWho(), type: f.type, mat: f.mat.trim(), loc: f.loc.trim(), wbs: f.wbs || '', sid: (f.sid || '').trim(), lab: f.lab, sup: (f.sup || '').trim(), rep, reps: rep ? [{ ...rep, k: cube ? 'Cast' : 'Result' }] : [] };
      if (cube) Object.assign(t, { req: +f.req, r7: null, r28: null, due7: addDays(f.date, 7), due28: addDays(f.date, 28) });
      else Object.assign(t, { req: null, r7: null, r28: null, res: f.val.trim() + ' – ' + f.out, pass: f.out === 'Pass' ? 1 : 0, resOn: f.date });
      S.tests.unshift(t);
      if (!cube && f.out === 'Fail') ncrAuto(t, `${t.type} failed: ${f.val.trim()} (${t.mat}, ${t.loc})`, f.date);
      log(`Test ${id} – ${t.type} ${t.mat} at ${t.loc}${t.res ? ': ' + t.res : ''}`, pid, 'Quality');
      toast(t.ncr ? `${id} failed → ${t.ncr} raised automatically` : cube ? `${id} recorded · 7-day due ${fds(t.due7)}, 28-day due ${fds(t.due28)}` : `${id} recorded`);
      if (opts.after) { save(); ovBack(); opts.after(t); return false; }
    }, 'Save test');
  if (!opts.keep) fileInit('test', null);
  const fm = document.getElementById('mform'); if (!fm) return;
  const sh = () => { const c = /cube/i.test(fm.type.value); document.getElementById('t-reqf').hidden = !c; document.getElementById('t-valf').hidden = c; document.getElementById('t-outf').hidden = c; };
  fm.type.addEventListener('change', sh); sh();
  fm.pid.addEventListener('change', () => testForm({ ...opts, pid: fm.pid.value, keep: { ...Object.fromEntries(new FormData(fm).entries()), wbs: '' } }));
}
/* 7- / 28-day cube result with the lab report */
function testResult(t) {
  const need7 = t.r7 == null, need28 = t.r28 == null;
  modal('Cube result · ' + e(t.id), rule(`${e(t.mat)} at ${e(t.loc)} — required <b>${t.req} N/mm²</b> at 28 days. Attach the lab report. A 28-day result below the requirement raises an NCR automatically and alerts the MD the same day.`) +
    `<div class="form">
      <div class="f"><label for="r-date">Result date</label><select id="r-date" name="date">${stDates().map(y => `<option value="${y}">${fd(y)}${y === TODAY ? ' (today)' : ''}</option>`).join('')}</select></div>
      ${need7 ? `<div class="f"><label for="r-r7">7-day N/mm²</label><input id="r-r7" name="r7" type="number" step="any" min="0"></div>` : `<div class="f"><label>7-day</label><div class="sm">${t.r7} N/mm²</div></div>`}
      ${need28 ? `<div class="f"><label for="r-r28">28-day N/mm²</label><input id="r-r28" name="r28" type="number" step="any" min="0"></div>` : ''}
      ${fileBox('testRes', 'Lab report (required)')}
    </div>`,
    f => { const r7 = f.r7 !== undefined && f.r7 !== '' ? +f.r7 : null, r28 = f.r28 !== undefined && f.r28 !== '' ? +f.r28 : null;
      if (r7 == null && r28 == null) { toast('Enter the 7-day or the 28-day result'); return false; }
      const rep = FILES.testRes; if (!rep) { toast('Attach the lab report'); return false; }
      const k = r28 != null ? '28-day' : '7-day'; t.rep = rep; t.reps = (t.reps || []).concat([{ ...rep, k }]);
      if (r7 != null) { t.r7 = r7; t.r7On = f.date; } if (r28 != null) { t.r28 = r28; t.r28On = f.date; }
      if (r28 != null && r28 < t.req) ncrAuto(t, `28-day cube strength ${r28} N/mm² vs ${t.req} required (${t.mat}, ${t.loc})`, f.date);
      log(`Test ${t.id}: ${k} result ${r28 != null ? r28 : r7} N/mm²`, t.pid, 'Quality');
      toast(t.ncr && r28 != null && r28 < t.req ? `${t.id} failed → ${t.ncr} raised · MD alerted` : r7 != null && r28 == null && r7 < 0.65 * t.req ? `${t.id}: 7-day result is low (${r7} vs about ${Math.round(0.65 * t.req)} expected) — watch the 28-day result` : `${t.id}: ${k} result saved`); }, 'Save result');
  fileInit('testRes', null);
}
Object.assign(ACT15, {
  newTest: () => testForm({}),
  testRes: d => { const t = S.tests.find(x => x.id === d.id); if (t) testResult(t); },
  testRep: d => { const t = (S.tests || []).find(x => x.id === d.id); const r = t && (d.i != null ? (t.reps || [])[+d.i] : t.rep); if (r) attOpen(r); },
});

/* ---------- Quality page: test register with reports, NCR register with the flow ---------- */
const _vQuality5 = V.quality;
V.quality = () => {
  let s = _vQuality5().replace('<button class="btn pri" data-act="newNcr">', '<button class="btn" data-act="newTest">+ Test with report</button><button class="btn pri" data-act="newNcr">');
  const T = inPf(S.tests), N = inPf(S.ncrs).slice().sort((a, b) => (!!a.closed - !!b.closed) || (a.date < b.date ? 1 : -1));
  const res = t => t.res ? pill(t.res.length > 40 ? (t.pass === 0 || /fail/i.test(t.res) ? 'Fail' : 'Pass') : t.res, t.pass === 0 || /fail/i.test(t.res) ? 'bad' : 'good') + (t.res.length > 40 ? `<div class="sm muted">${e(t.res)}</div>` : '') : t.r28 == null ? (t.r7 != null ? pill('7-day done') : pill('Pending')) : t.r28 >= t.req ? pill('Pass', 'good') : pill('Fail → ' + (t.ncr || 'NCR'), 'bad');
  const tc = card('Test Register ' + code('D-27'), table([
    { t: 'Test', f: r => `${code(r.id)}<div class="sm muted">${fds(r.date)} · ${e(r.type || (r.req != null ? 'Concrete cubes' : 'Material test'))}</div>` },
    { t: 'Material / location', f: r => `<b>${e(r.mat || '')}</b><div class="sm muted">${e(r.loc || '')}${r.sid ? ' · ' + e(r.sid) : ''}</div>` },
    { t: '7-day', num: 1, f: r => r.r7 ?? (isCube(r) ? `<span class="sm muted">${r.due7 ? 'due ' + fds(r.due7) : '—'}</span>` : '—') },
    { t: '28-day', num: 1, f: r => r.r28 != null ? `<b style="color:${r.r28 < r.req ? 'var(--bad)' : 'var(--good)'}">${r.r28}</b>` : r.res ? '' : `<span class="sm muted">due ${fds(r.due28)}</span>` },
    { t: 'Result', f: res },
    { t: 'Report', f: r => (r.reps || []).length ? r.reps.map((x, i) => `<a href="#" data-act="testRep" data-id="${e(r.id)}" data-i="${i}">📎 ${e(x.k || 'Report')}</a>`).join('<br>') : r.rep ? `<a href="#" data-act="testRep" data-id="${e(r.id)}">📎 Report</a>` : '<span class="muted">—</span>' },
    { t: '', f: r => isCube(r) && r.r28 == null ? `<button class="btn sm" data-act="testRes" data-id="${e(r.id)}">Enter result</button>` : '' }], T), `<span class="sm muted">N/mm²</span> <button class="btn sm" data-act="newTest">+ Test with report</button>`, true);
  const nc = card('Non-Conformance Register ' + code('D-28') + ' · MG-SOP-QA-002', table([
    { t: 'NCR', f: r => `<a href="#" class="code" data-act="ncrView" data-id="${e(r.id)}" style="color:var(--accent)">${e(r.id)}</a><div class="sm muted">${fds(r.date)} · ${pill(ncrSev(r), NCR_SEV[ncrSev(r)].tone)}</div>` },
    { t: 'Defect', f: r => `<b>${e(String(r.d || '').slice(0, 110))}</b><div class="sm muted">${e(r.loc || '')}${r.cat ? ' · ' + e(r.cat) : ''}${r.wbs && !r.closed ? ' · WBS ' + e(r.wbs) + ' held' : ''}</div>` },
    { t: 'Responsible', f: r => `<span class="sm">${e(r.resp || '—')}${r.rtype ? `<div class="muted">${e(r.rtype)}</div>` : ''}</span>` },
    { t: 'Status', f: r => ncrStPill(r) + (ncrNext(r) ? `<div class="sm muted">${e(ncrNext(r))}</div>` : '') },
    { t: 'Target', f: r => r.closed ? '' : `<span class="sm" style="color:${r.target < TODAY ? 'var(--bad)' : 'inherit'}">${fds(r.target)}</span>` },
    { t: 'Age', num: 1, f: r => `<span style="color:${!r.closed && openNcrAge(r) > 7 ? 'var(--bad)' : 'inherit'}">${openNcrAge(r)} d</span>` },
    { t: 'Cost', num: 1, f: r => r.cost ? inr(r.cost) + (r.out ? `<div class="sm muted">${e(r.out)}</div>` : '') : '—' },
    { t: '', f: r => `<button class="btn sm" data-act="ncrView" data-id="${e(r.id)}">Open</button>` }], N), `<button class="btn sm pri" data-act="newNcr">+ Raise NCR</button>`, true);
  const i = s.lastIndexOf('<div class="grid g2">');
  return (i >= 0 ? s.slice(0, i) : s) + tc + nc;
};
/* N-05 (warning): starting a checklist on a project with open NCRs shows the elements on hold */
const _clUse5 = ACT12.clUse;
ACT15.clUse = d => { _clUse5(d); const m = document.getElementById('mform'); if (!m || !m.pid) return;
  const warn = () => { let b = document.getElementById('ncrHoldW'); const L = ncrOpen(m.pid.value).filter(n => n.wbs || n.loc); if (!b) { m.insertAdjacentHTML('afterbegin', '<div class="rule" id="ncrHoldW" style="border-color:var(--warn)"></div>'); b = document.getElementById('ncrHoldW'); }
    b.hidden = !L.length; b.innerHTML = L.length ? `<b>Open NCRs on this project</b> — do not sign a checklist or pour card on these elements until the NCR is closed or PM – Civil lifts the hold with QE consent:<br>${L.map(n => `${e(n.id)} · ${e(n.wbs ? n.wbs + ' · ' : '')}${e(n.loc)}`).join('<br>')}` : ''; };
  m.pid.addEventListener('change', warn); warn(); };
