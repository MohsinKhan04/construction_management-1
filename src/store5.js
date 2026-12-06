/* ================= Site stores per MG-SOP-MAT-001 (owner's request, 5 Dec 2026) =================
   - GRN at site (T4): Against PO / Without PO – BOQ item / Without PO – Non-BOQ item; challan, received, accepted and rejected
     quantities, storage location, challan / invoice / vehicle / gate entry; a material photo and a challan or bill photo are
     mandatory; numbers GRN/<project>/<FY>/NNNN. Accepted quantity may exceed the PO balance only by the item's tolerance.
   - a GRN without PO goes into stock at once; PM – Commercial regularises it with a PO within 3 working days, or rejects it
     (approval kind 'npo'; approving raises the regularising PO).
   - Material Issue Slip (T6, MIS/<project>/<FY>/NNNN) in S.mis: issued to a Supervisor / Site Engineer / Contractor for one WBS
     activity; the quantity cannot exceed the stock; an issue that takes the WBS element above its material budget goes to
     PM – Civil first (approval kind 'mis') and leaves the store only when approved.
   - the day's GRNs and issue slips appear in that day's DPR, read-only (dpr5.js); stock = opening + GRN − issues (wbs.js issQty).
   Also here: photo sets with a remark on each photo (phBox) and a single attached file (fileBox), used by the GRN, the issue
   slip, the DPR, NCRs, incidents and tests. */

/* ---------- photo sets: each photo carries its own remark ---------- */
const PHS = {};
function phBox(key, label, hint) {
  return `<div class="f w phbox"><label>${label}</label><label class="upl" for="phin-${key}"><input type="file" id="phin-${key}" data-phin="${key}" accept="image/*" multiple><span>📷 Add photos from camera or gallery</span><small>${hint || 'JPEG/PNG · resized to 1024 px · write a remark under each photo'}</small></label><div class="gallery phset" id="ph-${key}"></div></div>`;
}
function phInit(key, list) { PHS[key] = (list || []).map(x => ({ ...x })); phDraw(key); }
function phDraw(key) {
  const el = document.getElementById('ph-' + key); if (!el) return;
  el.innerHTML = (PHS[key] || []).map((im, i) => `<figure><img src="${im.src}" alt="${e(im.cap || 'Photo ' + (i + 1))}"><input type="text" value="${e(im.cap || '')}" data-phc="${key}|${i}" placeholder="Remark for this photo" aria-label="Remark for photo ${i + 1}"><button type="button" class="btn sm bad" data-act="phRm" data-k="${key}" data-i="${i}">Remove</button></figure>`).join('');
}
const phGet = key => (PHS[key] || []).map(x => ({ src: x.src, cap: (x.cap || '').trim(), at: x.at || TODAY + ' ' + nowHM() }));
const phNoRemark = key => (PHS[key] || []).filter(x => !(x.cap || '').trim()).length;
/* one attached file (test report, certificate): an image or a PDF up to 1.5 MB, kept with the record */
const FILES = {};
function fileBox(key, label, hint) { return `<div class="f w"><label for="fin-${key}">${label}</label><input type="file" id="fin-${key}" data-fin="${key}" accept="image/*,application/pdf"><span class="hint" id="fh-${key}">${hint || 'Image or PDF, up to 1.5 MB'}</span></div>`; }
function fileInit(key, f) { FILES[key] = f || null; const h = document.getElementById('fh-' + key); if (h && f) h.innerHTML = `Attached: <b>${e(f.name)}</b>`; }
document.addEventListener('change', async ev => {
  const t = ev.target; if (!t || !t.dataset) return;
  if (t.dataset.phin) { const key = t.dataset.phin; PHS[key] = PHS[key] || [];
    for (const file of [...t.files]) { try { PHS[key].push({ src: await shrinkImg(file), cap: '', at: TODAY + ' ' + nowHM(), name: file.name }); } catch (x) { toast('Could not read ' + file.name + ' — use JPEG or PNG'); } }
    t.value = ''; phDraw(key); }
  if (t.dataset.fin) { const key = t.dataset.fin; const file = t.files[0]; const h = document.getElementById('fh-' + key); if (!file) return;
    if (file.size > 1.5 * 1024 * 1024 && !/^image\//.test(file.type)) { toast('The file is larger than 1.5 MB — save the report as a smaller PDF or take a photo of it'); t.value = ''; return; }
    try { const src = /^image\//.test(file.type) ? await shrinkImg(file) : await new Promise((res, rej) => { const fr = new FileReader(); fr.onerror = rej; fr.onload = () => res(fr.result); fr.readAsDataURL(file); });
      FILES[key] = { name: file.name, type: /^image\//.test(file.type) ? 'image/jpeg' : file.type || 'application/pdf', src, at: TODAY + ' ' + nowHM() }; if (h) h.innerHTML = `Attached: <b>${e(file.name)}</b>`; } catch (x) { toast('Could not read ' + file.name); } }
});
document.addEventListener('input', ev => { const t = ev.target; if (!t || !t.dataset || !t.dataset.phc) return; const [key, i] = t.dataset.phc.split('|'); if (PHS[key] && PHS[key][+i]) PHS[key][+i].cap = t.value; });
/* opening an attached file */
function attOpen(f) { if (!f || !f.src) return; if (/^image\//.test(f.type)) { drawer(e(f.name), `<img src="${f.src}" alt="${e(f.name)}" style="width:100%;border-radius:8px">`); return; }
  try { const b = atob(f.src.split(',')[1]); const u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i); saveFile(f.name || 'report.pdf', new Blob([u8], { type: f.type || 'application/pdf' })); } catch (x) { toast('Could not open the file'); } }

/* ---------- helpers ---------- */
const stCode = pid => String(P(pid) ? P(pid).code : pid).replace('-', '');
function stDocNo(kind, list, pid, date) { const pre = kind + '/' + stCode(pid) + '/' + fyOf(date) + '/'; return pre + String(nextNo(list.map(x => x.id), pre, 1)).padStart(4, '0'); }
const GRN_TYPES = [['PO', 'Against PO'], ['NPO', 'Without PO – BOQ item'], ['NB', 'Without PO – Non-BOQ item']];
const grnType = g => g.type || 'PO';
const grnTypeT = g => (GRN_TYPES.find(t => t[0] === grnType(g)) || GRN_TYPES[0])[1];
const isNpo = g => grnType(g) !== 'PO';
const npoOpen = g => isNpo(g) && g.reg === 'Pending';
/* the project's material pick-list: material master + materials of the BOQ rate analysis / norms */
function stMats(pid) {
  const out = (S.mm[pid] || []).map(m => ({ item: m.item, unit: m.unit, rate: +m.rate || 0, wbs: m.wbs || '', direct: isDirectMat(m.item, m.unit), nb: m.nb }));
  const W = S.wbs[pid]; if (W) Object.entries(projNeed(pid, W)).forEach(([item, o]) => { if (!out.some(m => m.item === item)) out.push({ item, unit: o.u, rate: +o.rate || 0, wbs: o.wbs || '', direct: isDirectMat(item, o.u) }); });
  return out;
}
/* GRN tolerance over the PO balance: +2% for RMC / direct-to-pour, 0% for everything else (SOP B5) — an item can carry its own (m.tol) */
function grnTol(pid, item, unit) { const m = mmItem(pid, item); if (m && m.tol != null && m.tol !== '') return +m.tol; return isDirectMat(item, unit) ? 2 : 0; }
/* weighted average rate of what was received (PO rate; the approximate rate for a GRN without PO) */
function avgRate(pid, item) { let q = 0, v = 0; S.grns.filter(g => g.pid === pid && g.item === item && g.qr > 0).forEach(g => { const po = g.po && S.pos.find(x => x.id === g.po); const r = po ? +po.rate : +g.rate || 0; if (r > 0) { q += g.qr; v += g.qr * r; } }); if (q > 0) return v / q; const m = mmItem(pid, item); return m ? +m.rate || 0 : 0; }
/* issue slips: only issued slips leave the store */
const misLive = s => s.status === 'Issued';
function slipQty(pid, item, from) { return (S.mis || []).filter(s => s.pid === pid && misLive(s) && (!from || s.date >= from)).reduce((t, s) => t + s.lines.filter(l => l.item === item).reduce((a, l) => a + (+l.qty || 0), 0), 0); }
/* material budget of one WBS element and what has been issued against it so far */
function wbsBudget(pid, x, item) { const m = elMats(pid, x).find(y => y.item === item); if (!m) return null; return m.n * (x.u === 'LS' ? 1 : (+x.qty || 0)) * (1 + (+m.allow || 0) / 100); }
function wbsIssued(pid, c, item, skip) { const a = S.dprs.filter(d => d.pid === pid).reduce((s, d) => s + (d.iss || []).filter(i => i.wbs === c && i.item === item && !i.slip).reduce((t, i) => t + (+i.qty || 0), 0), 0);
  return a + (S.mis || []).filter(s => s.pid === pid && s.wbs === c && s.id !== skip && (misLive(s) || s.status === 'Pending approval')).reduce((t, s) => t + s.lines.filter(l => l.item === item).reduce((u, l) => u + (+l.qty || 0), 0), 0); }
/* the day's issue slips as DPR material rows (rows the slips fill are tagged with the slip numbers) */
function misIntoIss(iss, pid, date) {
  const out = (iss || []).map(r => ({ ...r })).filter(r => !r.slip || r.theo > 0); out.forEach(r => { if (r.slip) { r.qty = 0; delete r.slip; delete r.to; } });
  (S.mis || []).filter(s => s.pid === pid && s.date === date && misLive(s)).forEach(s => s.lines.forEach(l => {
    let r = out.find(x => x.wbs === s.wbs && x.item === l.item && !x.direct && (x.slip || !(+x.qty > 0)));
    if (!r) { const x = wbsElOf(pid, s.wbs) || {}; r = { a: x.dpr || 'W' + s.wbs, item: l.item, u: l.u, theo: 0, qty: 0, wbs: s.wbs, rate: l.rate, direct: 0 }; out.push(r); }
    r.qty = +((+r.qty || 0) + (+l.qty || 0)).toFixed(3); r.slip = r.slip ? r.slip + ', ' + s.id : s.id; r.to = s.to; }));
  return out;
}
function misToDpr(s) { const d = S.dprs.find(x => x.pid === s.pid && x.date === s.date); if (d) d.iss = misIntoIss(d.iss, s.pid, s.date); }
const stDates = () => [0, 1, 2].map(k => addDays(TODAY, -k));
const stProjs = () => projs().filter(p => S.wbs[p.id] || (S.mm[p.id] || []).length);
const stPid = pid => pid && P(pid) && stProjs().some(p => p.id === pid) ? pid : S.mm[S.pf] && stProjs().some(p => p.id === S.pf) ? S.pf : (stProjs()[0] || {}).id;
const stWho = () => PEOPLE[S.role] || S.role;

/* ---------- GRN at site (T4) ---------- */
function grnForm(opts) {
  opts = opts || {}; const pid = stPid(opts.pid); if (!pid) { toast('No project with a material list yet'); return; }
  const p = P(pid), k = opts.keep || {}; const open = S.pos.filter(x => x.pid === pid && x.qty - poRec(x) > 1e-9); const mats = stMats(pid);
  const type = k.type || (open.length ? 'PO' : 'NPO'); const W = S.wbs[pid]; const els = W ? W.els.filter(x => x.lvl === 2) : [];
  const date = k.date && stDates().includes(k.date) ? k.date : opts.date && stDates().includes(opts.date) ? opts.date : TODAY;
  const opt = (v, t, cur) => `<option value="${e(v)}" ${v === cur ? 'selected' : ''}>${e(t)}</option>`;
  const v = (n, d) => e(k[n] != null ? k[n] : d != null ? d : '');
  const poInfo = x => `${x.id} · ${x.item} · balance ${fq(x.qty - poRec(x), x.unit)} ${x.unit}`;
  modal('Record GRN at site · D-22', rule(`<b>${e(p.code)} · ${e(p.short)}</b> — one GRN per vehicle / delivery, the same day. Check the challan against the PO for item, specification and quantity; record rejected quantity separately. <b>A material photo and the challan / bill photo are required.</b> The accepted quantity goes into stock and into that day's DPR automatically.`) +
    `<div class="form">
      <div class="f"><label for="g-pid">Project</label><select id="g-pid" name="pid">${stProjs().map(x => opt(x.id, x.code + ' · ' + x.short, pid)).join('')}</select></div>
      <div class="f"><label for="g-date">GRN date</label><select id="g-date" name="date">${stDates().map(x => opt(x, fd(x) + (x === TODAY ? ' (today)' : ' – late entry'), date)).join('')}</select></div>
      <div class="f"><label for="g-type">GRN type</label><select id="g-type" name="type">${GRN_TYPES.map(([a, b]) => opt(a, b, type)).join('')}</select></div>
      <div class="f w" data-gt="PO"><label for="g-po">Purchase order</label><select id="g-po" name="po">${open.length ? open.map(x => opt(x.id, poInfo(x), k.po)).join('') : '<option value="">No open PO for this project</option>'}</select><span class="hint" id="g-poh"></span></div>
      <div class="f w" data-gt="NPO"><label for="g-item">Material (from the project's BOQ material list)</label><select id="g-item" name="item">${mats.filter(m => !m.nb).map(m => opt(m.item, m.item + ' (' + m.unit + ')', k.item)).join('')}</select></div>
      <div class="f w" data-gt="NB"><label for="g-nbd">Non-BOQ item description</label><input id="g-nbd" name="nbd" value="${v('nbd')}" placeholder="e.g. Waterproofing compound 20 kg"></div>
      <div class="f" data-gt="NB"><label for="g-nbu">Unit</label><select id="g-nbu" name="nbu">${['nos', 'bags', 'kg', 'MT', 'm³', 'm²', 'rm', 'litre', 'set', 'LS'].map(u => opt(u, u, k.nbu)).join('')}</select></div>
      <div class="f" data-gt="NB"><label for="g-wbs">Nearest WBS element</label><select id="g-wbs" name="wbs">${els.map(x => opt(x.c, x.c + ' ' + x.n, k.wbs)).join('') || '<option value="">—</option>'}</select></div>
      <div class="f" data-gt="NPO NB"><label for="g-sup">Supplier</label><input id="g-sup" name="sup" value="${v('sup')}"></div>
      <div class="f" data-gt="NPO NB"><label for="g-rate">Approx. rate (₹ per unit, excl. GST)</label><input id="g-rate" name="rate" type="number" step="any" min="0" value="${v('rate')}"></div>
      <div class="f w" data-gt="NPO NB"><label for="g-why">Reason for no PO</label><input id="g-why" name="why" value="${v('why')}" placeholder="e.g. urgent requirement for slab casting"></div>
      <div class="f" data-gt="NPO NB"><label for="g-reqby">Requested by</label><input id="g-reqby" name="reqby" value="${v('reqby', stWho())}"></div>
      <div class="f"><label for="g-ch">Challan no.</label><input id="g-ch" name="ch" value="${v('ch')}"></div>
      <div class="f"><label for="g-chd">Challan date</label><input id="g-chd" name="chd" type="date" max="${TODAY}" value="${v('chd', date)}"></div>
      <div class="f"><label for="g-inv">Invoice no.</label><input id="g-inv" name="inv" value="${v('inv')}"></div>
      <div class="f"><label for="g-veh">Vehicle no.</label><input id="g-veh" name="veh" value="${v('veh')}"></div>
      <div class="f"><label for="g-gate">Gate entry no.</label><input id="g-gate" name="gate" value="${v('gate')}"></div>
      <div class="f"><label for="g-qc">Qty as per challan</label><input id="g-qc" name="qc" type="number" step="any" min="0" value="${v('qc')}"></div>
      <div class="f"><label for="g-qrcv">Qty received</label><input id="g-qrcv" name="qrcv" type="number" step="any" min="0" value="${v('qrcv')}"></div>
      <div class="f"><label for="g-qacc">Qty accepted</label><input id="g-qacc" name="qacc" type="number" step="any" min="0" value="${v('qacc')}"><span class="hint" id="g-unit"></span></div>
      <div class="f"><label>Qty rejected</label><input id="g-qrej" readonly tabindex="-1" value="0"></div>
      <div class="f w"><label for="g-rejwhy">Rejection reason (if any)</label><input id="g-rejwhy" name="rejwhy" value="${v('rejwhy')}"></div>
      <div class="f"><label for="g-loc">Storage location</label><input id="g-loc" name="loc" value="${v('loc', 'Site store')}"></div>
      <div class="f"><label for="g-qcok">QC – specification OK</label><select id="g-qcok" name="qcok">${['Yes', 'No', 'Not checked'].map(x => opt(x, x, k.qcok || 'Yes')).join('')}</select></div>
      <div class="f"><label for="g-sample">Test sample ID (if taken)</label><input id="g-sample" name="sample" value="${v('sample')}"></div>
      ${phBox('grnMat', 'Material photos — on the vehicle / unloaded (required)')}
      ${phBox('grnBill', 'Challan / tax invoice / weighbridge slip / delivery ticket photos (required)')}
    </div>`,
    f => {
      if (f.pid !== pid) return grnReload(opts, f);
      const t = f.type; const po = t === 'PO' ? S.pos.find(x => x.id === f.po) : null;
      if (t === 'PO' && !po) { toast('This project has no open PO — choose “Without PO”'); return false; }
      const m = t === 'NPO' ? mats.find(x => x.item === f.item) : null; if (t === 'NPO' && !m) { toast('Choose the material'); return false; }
      const item = po ? po.item : m ? m.item : (f.nbd || '').trim(); const unit = po ? po.unit : m ? m.unit : f.nbu;
      if (!item) { toast('Describe the non-BOQ item'); return false; }
      const qc = +f.qc || 0, qrcv = +f.qrcv || 0, qacc = +f.qacc || 0; const qrej = +(qrcv - qacc).toFixed(3);
      if (!(qc > 0) || !(qrcv > 0)) { toast('Enter the challan quantity and the quantity received'); return false; }
      if (qacc < 0 || qacc > qrcv + 1e-9) { toast('Accepted quantity must be between 0 and the quantity received'); return false; }
      if (qrej > 0 && !(f.rejwhy || '').trim()) { toast('Give the reason for the rejected quantity'); return false; }
      if (!(f.ch || '').trim()) { toast('Enter the challan number'); return false; }
      if (t === 'PO') { const bal = po.qty - poRec(po); const tol = grnTol(pid, po.item, po.unit); if (qacc > bal * (1 + tol / 100) + 1e-6) { toast(`${po.id}: accepted ${fq(qacc, unit)} ${unit} is more than the PO balance ${fq(bal, unit)}${tol ? ' + ' + tol + '% tolerance' : ''}. Accept up to the balance; return the excess or record it as a GRN without PO.`); return false; } }
      else { if (!(f.sup || '').trim()) { toast('Enter the supplier'); return false; } if (!(+f.rate > 0)) { toast('Enter the approximate rate — PM – Commercial needs it to raise the PO'); return false; } if (!(f.why || '').trim()) { toast('Give the reason there is no PO'); return false; } }
      if (!(PHS.grnMat || []).length) { toast('Add at least one photo of the material'); return false; }
      if (!(PHS.grnBill || []).length) { toast('Add the photo of the challan or bill'); return false; }
      const at = TODAY + ' ' + nowHM(); const id = stDocNo('GRN', S.grns, pid, f.date); const by = stWho();
      const sd = qc > qrcv + 1e-9 ? +(qc - qrcv).toFixed(3) + ' ' + unit + ' short' : '';
      const g = { id, date: f.date, at, pid, type: t, po: po ? po.id : '', sup: po ? po.vendor : f.sup.trim(), ch: f.ch.trim(), chd: f.chd || '', inv: (f.inv || '').trim(), veh: (f.veh || '').trim(), gate: (f.gate || '').trim(), item, unit, qc, qrcv, qr: qacc, qrej, rejWhy: qrej > 0 ? f.rejwhy.trim() : '', loc: (f.loc || '').trim(), sd,
        acc: qacc <= 0 ? 'Rejected' : qrej > 0 ? 'Accepted (part rejected)' : sd ? 'Accepted (short)' : 'Accepted', by, ver: p.se, qcOk: f.qcok, sample: (f.sample || '').trim(), imgs: phGet('grnMat').map(x => ({ ...x, k: 'mat' })).concat(phGet('grnBill').map(x => ({ ...x, k: 'bill' }))) };
      if (t !== 'PO') { Object.assign(g, { rate: +f.rate, why: f.why.trim(), reqBy: (f.reqby || '').trim(), reg: 'Pending', wbs: t === 'NB' ? f.wbs : (m.wbs || '') });
        if (t === 'NB' && !(S.mm[pid] || []).some(x => x.item === item)) (S.mm[pid] = S.mm[pid] || []).push({ item, unit, rate: +f.rate, allow: 0, open: 0, min: 0, wbs: f.wbs, vendor: g.sup, nb: 1 });
        S.approvals.unshift({ id: nextApId(), kind: 'npo', ref: id, pid, t: `GRN without PO – ${item}, ${fq(qacc, unit)} ${unit} from ${g.sup} (${p.short})`, amt: Math.round(qacc * (+f.rate)), role: 'PM – Commercial', rule: 'MG-SOP-MAT-001 C5: raise a regularising PO within 3 working days, or reject (material returned / debited to the vendor)', from: by, on: TODAY, at, due: addWorkDays(f.date, 3), status: 'Pending' });
        g.ap = S.approvals[0].id; }
      S.grns.unshift(g); if (po && poRec(po) >= po.qty - 1e-9) po.status = 'Completed';
      log(`Recorded ${id}${po ? ' against ' + po.id : ' without PO'} – ${item} ${fq(qacc, unit)} ${unit}`, pid, 'Store');
      toast(`${id}: ${fq(qacc, unit)} ${unit} ${item} accepted${t !== 'PO' ? ' · sent to PM – Commercial to regularise' : ''}${isDirectMat(item, unit) ? '' : ' · stock now ' + fq(bookStock(pid, item), unit)}`);
      if (opts.after) { save(); ovBack(); opts.after(g); return false; }
    }, 'Record GRN');
  if (!opts.keep || opts.keep.fresh) { phInit('grnMat', []); phInit('grnBill', []); } else { phDraw('grnMat'); phDraw('grnBill'); }
  const fm = document.getElementById('mform'); if (!fm) return;
  const show = () => { const t = fm.type.value; fm.querySelectorAll('[data-gt]').forEach(el => { el.hidden = !el.dataset.gt.split(' ').includes(t); });
    const po = S.pos.find(x => x.id === fm.po.value); const m = mats.find(x => x.item === fm.item.value); const unit = t === 'PO' ? (po || {}).unit : t === 'NPO' ? (m || {}).unit : fm.nbu.value;
    const ph = document.getElementById('g-poh'); if (ph) ph.textContent = po ? `${po.vendor} · ordered ${fq(po.qty, po.unit)} · received earlier ${fq(poRec(po), po.unit)} · balance ${fq(po.qty - poRec(po), po.unit)} ${po.unit}${grnTol(pid, po.item, po.unit) ? ' · tolerance +' + grnTol(pid, po.item, po.unit) + '%' : ''}` : '';
    document.getElementById('g-unit').textContent = unit ? 'in ' + unit : '';
    const rj = (+fm.qrcv.value || 0) - (+fm.qacc.value || 0); document.getElementById('g-qrej').value = rj > 0 ? +rj.toFixed(3) : 0; };
  /* against a PO the quantities start at what is still due on it: the full PO quantity on the first delivery, the balance on later ones (owner, 6 Dec 2026) */
  const QN = ['qc', 'qrcv', 'qacc']; QN.forEach(n => { if (k[n] != null && k[n] !== '') fm[n].dataset.touched = 1; });
  const autoQ = () => { const po = fm.type.value === 'PO' ? S.pos.find(x => x.id === fm.po.value) : null;
    QN.forEach(n => { const el = fm[n]; if (el.dataset.touched) return; if (po) { el.value = +Math.max(0, po.qty - poRec(po)).toFixed(3); el.dataset.auto = 1; } else if (el.dataset.auto) { el.value = ''; delete el.dataset.auto; } }); };
  fm.addEventListener('change', ev => { if (ev.target.name === 'pid') { grnReload(opts, Object.fromEntries(new FormData(fm).entries())); return; } if (ev.target.name === 'po' || ev.target.name === 'type') autoQ(); show(); });
  fm.addEventListener('input', ev => { const t = ev.target; if (t.name === 'qrcv' && !fm.qacc.dataset.touched) fm.qacc.value = t.value; if (t.name === 'qc' && !fm.qrcv.dataset.touched) { fm.qrcv.value = t.value; if (!fm.qacc.dataset.touched) fm.qacc.value = t.value; } if (t.name === 'qacc' || t.name === 'qrcv') t.dataset.touched = 1; show(); });
  autoQ(); show();
}
function grnReload(opts, f) { const keep = { ...f }; delete keep.pid; delete keep.po; delete keep.item; delete keep.wbs; grnForm({ ...opts, pid: f.pid, keep }); return false; }
/* one numbering for every approval: the next number after the highest in use (including approvals of deleted projects),
   so two approvals never share a number — the server keeps records by number, a shared number would lose one of them */
function nextApId() { const used = S.approvals.concat(typeof projBin === 'function' ? projBin().flatMap(x => (x.data && x.data.approvals && x.data.approvals.arr) || []) : []); let n = Math.max(1050 + S.approvals.length, ...used.map(a => +(String(a && a.id || '').match(/^AP-(\d+)$/) || [])[1] || 0).map(v => v + 1)); while (used.some(a => a && a.id === 'AP-' + n)) n++; return 'AP-' + n; }

/* GRN without PO: PM – Commercial regularises (a PO is raised for it) or rejects */
SLA.npo = 3; SLA.mis = 1;
DECIDE_HOOKS.push((a, ok) => {
  if (a.kind === 'npo') { const g = S.grns.find(x => x.id === a.ref); if (!g || !npoOpen(g)) return; const at = a.decAt || TODAY + ' ' + nowHM();
    if (ok) { const yy = fyOf(TODAY).slice(0, 2); const pre = 'PO/' + yy + '/'; const id = pre + String(nextNo(S.pos.map(x => x.id), pre, yy === '26' ? 860 : 1)).padStart(4, '0');
      S.pos.unshift({ id, pid: g.pid, date: TODAY, vendor: g.sup, item: g.item, unit: g.unit, qty: g.qr, rate: +g.rate || 0, ind: 'Regularises ' + g.id, due: g.date, status: 'Completed', reg: g.id });
      Object.assign(g, { po: id, reg: 'Regularised', regAt: at, regBy: a.by }); log(`${g.id} regularised with ${id}`, g.pid, 'Store'); }
    else { Object.assign(g, { reg: 'Rejected', regAt: at, regBy: a.by, regRem: a.remark || '', qrOrig: g.qr, qr: 0, acc: 'Rejected – return to vendor / debit note' }); log(`${g.id} (without PO) rejected – material to be returned or debited to ${g.sup}`, g.pid, 'Store'); }
  }
  if (a.kind === 'mis') { const s = (S.mis || []).find(x => x.id === a.ref); if (!s || s.status !== 'Pending approval') return; const at = a.decAt || TODAY + ' ' + nowHM();
    if (ok) { const short = s.lines.find(l => l.qty > bookStock(s.pid, l.item) + 1e-9); if (short) { Object.assign(s, { status: 'Returned', retAt: at, retBy: a.by, retRem: `Stock of ${short.item} is no longer enough` }); toast(`${s.id}: the store no longer holds enough ${short.item} — slip returned`); return; }
      Object.assign(s, { status: 'Issued', apBy: a.by, apAt: at }); misToDpr(s); log(`${s.id} approved and issued`, s.pid, 'Store'); }
    else Object.assign(s, { status: 'Returned', retAt: at, retBy: a.by, retRem: a.remark || '' });
  }
});
ALERT_HOOKS.push(add => {
  S.grns.filter(g => npoOpen(g) && entOk(P(g.pid))).forEach(g => { const due = addWorkDays(g.date, 3); if (TODAY > due) add('high', g.pid, `${g.id}: ${g.item} received without PO on ${fds(g.date)} — not regularised within 3 working days (due ${fds(due)})`, 'MG-SOP-MAT-001 C5: regularise with a PO or reject within 3 working days; Accounts do not pay until then', 'PM – Commercial', 'D-22'); });
  (S.mis || []).filter(s => s.status === 'Pending approval' && entOk(P(s.pid)) && s.date < TODAY).forEach(s => add('medium', s.pid, `${s.id}: issue above the WBS material budget waiting for PM – Civil since ${fds(s.date)}`, 'MG-SOP-MAT-001 E2: issues above the WBS budget need PM – Civil approval', 'PM – Civil', 'D-23'));
});

/* ---------- Material Issue Slip (T6) ---------- */
function misForm(opts) {
  opts = opts || {}; const pid = stPid(opts.pid); if (!pid) { toast('No project with a material list yet'); return; }
  const p = P(pid), k = opts.keep || {}; const W = S.wbs[pid]; if (!W) { toast('Assign a WBS to ' + p.short + ' first — every issue is booked to a WBS activity'); return; }
  const els = W.els.filter(x => x.lvl === 2 && wbsElPct(S, pid, x) < 99.95); if (!els.length) { toast('All WBS elements of ' + p.short + ' are complete'); return; }
  const wbs = els.some(x => x.c === k.wbs) ? k.wbs : opts.wbs && els.some(x => x.c === opts.wbs) ? opts.wbs : els[0].c; const x = wbsElOf(pid, wbs);
  const date = k.date && stDates().includes(k.date) ? k.date : opts.date && stDates().includes(opts.date) ? opts.date : TODAY;
  const own = elMats(pid, x).filter(m => !m.direct).map(m => m.item);
  const pick = stMats(pid).filter(m => !m.direct).map(m => ({ ...m, stock: bookStock(pid, m.item), mine: own.includes(m.item) })).filter(m => m.mine || m.stock > 1e-9).sort((a, b) => (b.mine - a.mine) || a.item.localeCompare(b.item));
  const opt = (v, t, cur) => `<option value="${e(v)}" ${v === cur ? 'selected' : ''}>${e(t)}</option>`; const v = (n, d) => e(k[n] != null ? k[n] : d != null ? d : '');
  const team = S.team[pid] || {}; const names = [...new Set([...(S.users || []).filter(u => u.active !== false).map(u => u.name), ...Object.values(team).filter(y => typeof y === 'string'), ...Object.values(PEOPLE)])].filter(n => n && n !== '—');
  const cons = [...new Set([...(S.contractorBills || []).filter(b => b.pid === pid).map(b => b.con), ...S.dprs.filter(d => d.pid === pid).slice(-5).flatMap(d => (d.lab || []).map(l => l.c)), ...(S.vendors || []).filter(y => /sub|contract/i.test(y.type || '')).map(y => y.name)])].filter(Boolean);
  const wos = [...new Set((S.contractorBills || []).filter(b => b.pid === pid && b.wo).map(b => b.wo))];
  const bud = m => { const b = wbsBudget(pid, x, m.item); return b == null ? null : b - wbsIssued(pid, wbs, m.item); };
  const rows = pick.map((m, i) => { const b = bud(m); return `<tr><td class="mtitle">${e(m.item)}${m.mine ? '' : ' <span class="pill">not in this element\'s rate analysis</span>'}</td><td class="num m4">${fq(m.stock, m.unit)} ${e(m.unit)}</td><td class="num m4">${b == null ? '<span class="muted">no budget</span>' : `<span style="color:${b < 0 ? 'var(--bad)' : 'inherit'}">${fq(b, m.unit)}</span>`}</td><td class="num m4"><input type="number" step="any" min="0" name="q${i}" value="${v('q' + i, 0)}" aria-label="Issue ${e(m.item)}" style="width:90px"></td><td class="num m6">₹${Math.round(avgRate(pid, m.item)).toLocaleString('en-IN')}</td></tr>`; }).join('');
  modal('Material issue slip · D-23', rule(`<b>${e(p.code)} · ${e(p.short)}</b> — material leaves the store only on an issue slip that names the receiver and the WBS activity. The quantity cannot exceed the stock. If the issue takes the element above its material budget, the slip goes to <b>PM – Civil</b> for approval first. Issued quantities appear in that day's DPR.`) +
    `<div class="form">
      <div class="f"><label for="m-pid">Project</label><select id="m-pid" name="pid">${stProjs().map(y => opt(y.id, y.code + ' · ' + y.short, pid)).join('')}</select></div>
      <div class="f"><label for="m-date">Issue date</label><select id="m-date" name="date">${stDates().map(y => opt(y, fd(y) + (y === TODAY ? ' (today)' : ' – late entry'), date)).join('')}</select></div>
      <div class="f w"><label for="m-wbs">WBS activity where the material will be used</label><select id="m-wbs" name="wbs">${els.map(y => opt(y.c, y.c + ' ' + y.n, wbs)).join('')}</select></div>
      <div class="f"><label for="m-tt">Issued to</label><select id="m-tt" name="tt">${['Supervisor', 'Site Engineer', 'Contractor'].map(y => opt(y, y, k.tt || 'Contractor')).join('')}</select></div>
      <div class="f"><label for="m-to">Receiver's name</label><input id="m-to" name="to" list="m-tol" value="${v('to')}"><datalist id="m-tol">${(k.tt === 'Contractor' || !k.tt ? cons : names).map(n => `<option value="${e(n)}">`).join('')}</datalist></div>
      <div class="f" id="m-wof"><label for="m-wo">Contractor work order no.</label><input id="m-wo" name="wo" list="m-wol" value="${v('wo')}"><datalist id="m-wol">${wos.map(n => `<option value="${e(n)}">`).join('')}</datalist></div>
      <div class="f"><label for="m-purp">Purpose / location</label><input id="m-purp" name="purp" value="${v('purp')}" placeholder="e.g. Block work L3"></div>
      ${(S.ncrs || []).some(n => n.pid === pid && !n.closed) ? `<div class="f"><label for="m-ncr">Rework for NCR (if any)</label><select id="m-ncr" name="ncr"><option value="">— not rework —</option>${S.ncrs.filter(n => n.pid === pid && !n.closed).map(n => opt(n.id, n.id + ' · ' + String(n.loc || '').slice(0, 30), k.ncr || '')).join('')}</select></div>` : ''}
    </div>
    <div><div class="code" style="margin:8px 0 6px">MATERIAL — ${e(wbs + ' ' + x.n)}</div><div class="tbl dprc"><table><thead><tr><th>Material</th><th class="num" data-ml="Stock">Current stock</th><th class="num" data-ml="WBS balance">WBS budget balance</th><th class="num">Qty to issue</th><th class="num" data-ml="Rate">Avg rate</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="muted">Nothing in stock for this project. Record the GRN first.</td></tr>'}</tbody></table></div></div>
    <div class="form"><div class="f w"><label for="m-why">Reason (needed only if the issue exceeds the WBS budget)</label><input id="m-why" name="why" value="${v('why')}"></div>
      <div class="f w"><label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="sign" value="1" style="width:auto;min-height:0" ${k.sign ? 'checked' : ''}> The receiver has checked the material and signed the slip</label></div>
      ${phBox('misSig', 'Photo of the signed slip (optional)')}</div>`,
    f => {
      if (f.pid !== pid || f.wbs !== wbs) return misReload(opts, f);
      const lines = pick.map((m, i) => ({ item: m.item, u: m.unit, qty: +f['q' + i] || 0, rate: Math.round(avgRate(pid, m.item)), stock: m.stock, bud: bud(m) })).filter(l => l.qty > 0);
      if (!lines.length) { toast('Enter the quantity to issue'); return false; }
      const neg = lines.find(l => l.qty > l.stock + 1e-9); if (neg) { toast(`${neg.item}: the store holds ${fq(neg.stock, neg.u)} ${neg.u} — you cannot issue ${fq(neg.qty, neg.u)}. Record the GRN first.`); return false; }
      if (!(f.to || '').trim()) { toast("Enter the receiver's name"); return false; }
      if (f.tt === 'Contractor' && !(f.wo || '').trim()) { toast("Enter the contractor's work order number"); return false; }
      if (!f.sign) { toast('The receiver must sign the slip (tick the box)'); return false; }
      const over = lines.filter(l => l.bud != null && l.qty > l.bud + 1e-9); if (over.length && !(f.why || '').trim()) { toast(`${over[0].item}: issue is above the WBS budget balance — give the reason; the slip goes to PM – Civil for approval`); return false; }
      const at = TODAY + ' ' + nowHM(); const id = stDocNo('MIS', S.mis = S.mis || [], pid, f.date); const by = stWho();
      const s = { id, pid, date: f.date, at, wbs, act: x.n, tt: f.tt, to: f.to.trim(), wo: f.tt === 'Contractor' ? f.wo.trim() : '', purp: (f.purp || '').trim(), ncr: f.ncr || '', lines: lines.map(l => ({ item: l.item, u: l.u, qty: l.qty, rate: l.rate, over: l.bud != null && l.qty > l.bud + 1e-9 ? 1 : 0 })), by, signed: 1, imgs: phGet('misSig'), why: (f.why || '').trim(), status: over.length ? 'Pending approval' : 'Issued' };
      S.mis.unshift(s);
      if (over.length) { S.approvals.unshift({ id: nextApId(), kind: 'mis', ref: id, pid, t: `Issue above WBS budget – ${over.map(l => l.item + ' ' + fq(l.qty, l.u) + ' ' + l.u).join(', ')} for ${wbs} ${x.n} (${p.short})`, amt: Math.round(lines.reduce((t, l) => t + l.qty * l.rate, 0)), role: 'PM – Civil', rule: 'MG-SOP-MAT-001 E2: an issue that takes the WBS element above its material budget needs PM – Civil approval — reason: ' + s.why, from: by, on: TODAY, at, status: 'Pending' }); s.ap = S.approvals[0].id; }
      else misToDpr(s);
      log(`${id}: ${lines.length} item(s) issued to ${s.to} for ${wbs}${over.length ? ' — waiting for PM – Civil (above budget)' : ''}`, pid, 'Store');
      toast(over.length ? `${id} sent to PM – Civil — above the WBS budget; the material leaves the store once approved` : `${id} issued · ${lines.map(l => l.item + ' ' + fq(l.qty, l.u) + ' ' + l.u).join(', ')}`);
      if (opts.after) { save(); ovBack(); opts.after(s); return false; }
    }, 'Issue material');
  if (!opts.keep) phInit('misSig', []); else phDraw('misSig');
  const fm = document.getElementById('mform'); if (!fm) return;
  const sh = () => { document.getElementById('m-wof').hidden = fm.tt.value !== 'Contractor'; document.getElementById('m-tol').innerHTML = (fm.tt.value === 'Contractor' ? cons : names).map(n => `<option value="${e(n)}">`).join(''); };
  fm.addEventListener('change', ev => { if (ev.target.name === 'pid' || ev.target.name === 'wbs') { misReload(opts, Object.fromEntries(new FormData(fm).entries())); return; } sh(); }); sh();
}
function misReload(opts, f) { const keep = { ...f }; const pid = f.pid; delete keep.pid; if (pid !== stPid(opts.pid)) { delete keep.wbs; Object.keys(keep).filter(y => /^q\d+$/.test(y)).forEach(y => delete keep[y]); } else Object.keys(keep).filter(y => /^q\d+$/.test(y)).forEach(y => delete keep[y]); misForm({ ...opts, pid, keep }); return false; }

/* ---------- view a GRN / issue slip ---------- */
function stImgs(list, kind, id) { return (list || []).length ? `<div class="gallery">${list.map((im, i) => `<figure><img src="${im.src}" alt="${e(im.cap || 'Photo')}" data-act="stImg" data-kind="${kind}" data-id="${e(id)}" data-i="${i}" loading="lazy"><figcaption>${e(im.cap || (im.k === 'bill' ? 'Challan / bill' : im.k === 'mat' ? 'Material' : 'Photo'))}<small>${fdt(im.at || '')}</small></figcaption></figure>`).join('')}</div>` : '<span class="sm muted">No photos</span>'; }
function grnView(g) {
  const kv = (a, b) => b ? `<div class="spread"><span class="sm muted">${a}</span><span class="sm" style="text-align:right">${b}</span></div>` : '';
  const ap = g.ap && S.approvals.find(a => a.id === g.ap);
  drawer('GRN ' + e(g.id), `<div class="stack">${rule(`<b>${e(grnTypeT(g))}</b> · ${e(pname(g.pid))} · ${fd(g.date)}${isNpo(g) ? ` · regularisation: <b>${e(g.reg || '—')}</b>${g.reg === 'Regularised' ? ' with ' + e(g.po) : ''}${g.reg === 'Pending' ? ' — due ' + fds(addWorkDays(g.date, 3)) : ''}` : ''}`)}
    ${kv('Material', `<b>${e(g.item)}</b>`)}${kv('Supplier', e(g.sup))}${kv('PO', e(g.po || '—'))}${kv('Challan', e([g.ch, g.chd ? fds(g.chd) : ''].filter(Boolean).join(' · ')))}${kv('Invoice', e(g.inv))}${kv('Vehicle', e(g.veh))}${kv('Gate entry', e(g.gate))}
    ${kv('Challan qty', fq(g.qc, g.unit) + ' ' + e(g.unit))}${kv('Received', g.qrcv != null ? fq(g.qrcv, g.unit) + ' ' + e(g.unit) : '')}${kv('Accepted', `<b>${fq(g.qrOrig != null ? g.qrOrig : g.qr, g.unit)} ${e(g.unit)}</b>`)}${kv('Rejected', g.qrej ? fq(g.qrej, g.unit) + ' ' + e(g.unit) + ' — ' + e(g.rejWhy) : '')}${kv('Shortage', e(g.sd))}
    ${kv('Storage', e(g.loc))}${kv('QC', e([g.qcOk && 'Specification ' + g.qcOk, g.sample && 'sample ' + g.sample].filter(Boolean).join(' · ')))}${kv('Rate (approx.)', g.rate ? '₹' + (+g.rate).toLocaleString('en-IN') : '')}${kv('Reason for no PO', e(g.why))}${kv('Requested by', e(g.reqBy))}
    ${kv('Received by / verified', e((g.by || '—') + ' / ' + (g.ver || '—')))}${kv('Status', pill(g.acc || 'Accepted', g.qr > 0 ? (g.sd || g.qrej ? 'warn' : 'good') : 'bad'))}
    ${ap && ap.status === 'Pending' ? `<div class="row">${apActs(ap, 'ntf')}</div>` : ''}
    <div class="code">PHOTOS</div>${stImgs(g.imgs, 'grn', g.id)}</div>`);
}
function misView(s) {
  const ap = s.ap && S.approvals.find(a => a.id === s.ap);
  drawer('Issue slip ' + e(s.id), `<div class="stack">${rule(`${e(pname(s.pid))} · ${fd(s.date)} · WBS <b>${e(s.wbs)}</b> ${e(s.act || '')} · ${pill(s.status, misLive(s) ? 'good' : s.status === 'Returned' ? 'bad' : 'warn')}`)}
    <div class="sm">Issued by <b>${e(s.by)}</b> to <b>${e(s.to)}</b> (${e(s.tt)}${s.wo ? ', work order ' + e(s.wo) : ''})${s.purp ? ' · ' + e(s.purp) : ''}${s.ncr ? ' · rework for <b>' + e(s.ncr) + '</b>' : ''} · ${s.signed ? 'signed by the receiver' : 'not signed'}</div>
    ${table([{ t: 'Material', f: l => `<b>${e(l.item)}</b>${l.over ? ' ' + pill('above WBS budget', 'warn') : ''}` }, { t: 'Qty', num: 1, f: l => fq(l.qty, l.u) + ' ' + e(l.u) }, { t: 'Avg rate', num: 1, f: l => '₹' + (+l.rate || 0).toLocaleString('en-IN') }, { t: 'Value', num: 1, f: l => inr(l.qty * (l.rate || 0)) }], s.lines)}
    ${s.why ? `<div class="sm">Reason: ${e(s.why)}</div>` : ''}${s.apBy ? `<div class="sm">Approved by ${e(s.apBy)} · ${fdt(s.apAt)}</div>` : ''}${s.retRem || s.retBy ? `<div class="sm" style="color:var(--bad)">Returned${s.retBy ? ' by ' + e(s.retBy) : ''}${s.retRem ? ': ' + e(s.retRem) : ''}</div>` : ''}
    ${ap && ap.status === 'Pending' ? `<div class="row">${apActs(ap, 'ntf')}</div>` : ''}
    ${(s.imgs || []).length ? '<div class="code">SIGNED SLIP</div>' + stImgs(s.imgs, 'mis', s.id) : ''}</div>`);
}

/* ---------- Procurement page: GRN register, issue register and live stock register ---------- */
function grnTab(pid) {
  const grns = S.grns.filter(g => g.pid === pid); const npo = grns.filter(npoOpen); const canReg = S.role === 'PM – Commercial' || S.role === 'MD' || !roleLocked();
  const pend = npo.length ? card(`GRNs without PO awaiting regularisation (${npo.length})`, table([{ t: 'GRN', f: g => `<a href="#" class="code" data-act="grnView" data-id="${e(g.id)}" style="color:var(--accent)">${e(g.id)}</a><div class="sm muted">${fds(g.date)} · due ${fds(addWorkDays(g.date, 3))}</div>` }, { t: 'Material', f: g => `<b>${e(g.item)}</b><div class="sm muted">${e(grnTypeT(g))} · ${e(g.sup)}</div>` }, { t: 'Accepted', num: 1, f: g => fq(g.qr, g.unit) + ' ' + e(g.unit) }, { t: 'Approx. value', num: 1, f: g => inr(g.qr * (+g.rate || 0)) }, { t: 'Reason', f: g => `<span class="sm">${e(g.why || '')}</span>` }, { t: '', f: g => { const a = S.approvals.find(x => x.id === g.ap && x.status === 'Pending'); return a && canReg ? `<button class="btn sm good" data-act="ntfAp" data-id="${a.id}">Regularise (raise PO)</button> <button class="btn sm bad" data-act="ntfRj" data-id="${a.id}">Reject</button>` : pill(addWorkDays(g.date, 3) < TODAY ? 'Overdue' : 'Pending', addWorkDays(g.date, 3) < TODAY ? 'bad' : 'warn'); } }], npo), '<span class="sm muted">PM – Commercial · 3 working days</span>', true) : '';
  return pend + card('Material Inward Register – GRN at site ' + code('D-22'), table([
    { t: 'GRN', f: r => `<a href="#" class="code" data-act="grnView" data-id="${e(r.id)}" style="color:var(--accent)">${e(r.id)}</a><div class="sm muted">${fds(r.date)} · ${e(r.ch)}${r.veh ? ' · ' + e(r.veh) : ''}</div>` },
    { t: 'Type / PO', f: r => isNpo(r) ? `${pill(grnTypeT(r), r.reg === 'Rejected' ? 'bad' : r.reg === 'Regularised' ? 'info' : 'warn')}<div class="sm muted">${e(r.reg || '')}${r.po ? ' · ' + e(r.po) : ''}</div>` : code(r.po) },
    { t: 'Supplier / item', f: r => `<b>${e(r.item)}</b><div class="sm muted">${e(r.sup)}</div>` }, { t: 'Challan qty', num: 1, f: r => fq(r.qc, r.unit) },
    { t: 'Accepted', num: 1, f: r => `<b>${fq(r.qr, r.unit)}</b> ${e(r.unit)}${r.qrej ? `<div class="sm" style="color:var(--bad)">${fq(r.qrej, r.unit)} rejected</div>` : ''}` },
    { t: 'Photos', num: 1, f: r => (r.imgs || []).length ? `<a href="#" data-act="grnView" data-id="${e(r.id)}">📷 ${r.imgs.length}</a>` : '<span class="muted">—</span>' },
    { t: 'Received by / verified', f: r => `<span class="sm">${e(r.by)} / ${e(r.ver)}</span>` },
    { t: 'Status', f: r => pill(r.acc || 'Accepted', r.qr > 0 ? (r.sd || r.qrej ? 'warn' : 'good') : 'bad') + (r.sd ? `<div class="sm" style="color:var(--warn)">${e(r.sd)}</div>` : '') }], grns.slice(0, 80)), `<button class="btn sm pri" data-act="newGrn">+ Record GRN</button>`, true);
}
function issueTab(pid) {
  const p = P(pid); const slips = (S.mis || []).filter(s => s.pid === pid);
  const old = S.dprs.filter(d => d.pid === pid).flatMap(d => (d.iss || []).filter(i => !i.slip && i.qty > 0 && !i.direct).map((i, k) => ({ ...i, date: d.date, dpr: d.id, no: 'IS/' + stCode(pid) + '/' + d.date.slice(5).replace('-', '') + '-' + (k + 1) }))).reverse();
  const reg = card('Material Issue Register ' + code('D-23') + ' – issue slips', table([
    { t: 'Slip', f: s => `<a href="#" class="code" data-act="misView" data-id="${e(s.id)}" style="color:var(--accent)">${e(s.id)}</a><div class="sm muted">${fds(s.date)}</div>` },
    { t: 'Material', f: s => s.lines.map(l => `<div><b>${e(l.item)}</b> ${fq(l.qty, l.u)} ${e(l.u)}</div>`).join('') },
    { t: 'For WBS / activity', f: s => `${code(s.wbs)} <span class="sm">${e(s.act || '')}</span>` }, { t: 'Issued to', f: s => `<span class="sm">${e(s.to)}<br><span class="muted">${e(s.tt)}${s.wo ? ' · ' + e(s.wo) : ''}</span></span>` },
    { t: 'Value', num: 1, f: s => inr(s.lines.reduce((t, l) => t + l.qty * (l.rate || 0), 0)) },
    { t: 'Status', f: s => { const a = s.ap && S.approvals.find(x => x.id === s.ap && x.status === 'Pending'); return pill(s.status, misLive(s) ? 'good' : s.status === 'Returned' ? 'bad' : 'warn') + (a && (S.role === 'PM – Civil' || S.role === 'MD' || !roleLocked()) ? `<div class="row" style="margin-top:4px"><button class="btn sm good" data-act="ntfAp" data-id="${a.id}">Approve</button><button class="btn sm bad" data-act="ntfRj" data-id="${a.id}">Return</button></div>` : ''); } }], slips.slice(0, 60), { empty: 'No issue slips yet. Use “+ Issue slip” to issue material from the store.' }), `<button class="btn sm pri" data-act="newMis">+ Issue slip</button>`, true);
  const legacy = old.length ? card('Earlier issues entered in the DPR (before issue slips)', table([{ t: 'Slip', f: i => `${code(i.no)}<div class="sm muted">${fds(i.date)}</div>` }, { t: 'Material', f: i => `<b>${e(i.item)}</b>` }, { t: 'Qty', num: 1, f: i => fq(i.qty, i.u) + ' ' + e(i.u) }, { t: 'For WBS / activity', f: i => `${code(i.wbs || '—')} <span class="sm">${e(i.a)}</span>` }, { t: 'DPR', f: i => `<a href="#" data-act="viewDpr" data-id="${e(i.dpr)}" class="code" style="color:var(--accent)">${fds(i.date)}</a>` }], old.slice(0, 30)), `<span class="sm muted">${old.length} lines</span>`, true) : '';
  return reg + stockCard(pid) + legacy;
}
/* T5 – live stock register */
function stockCard(pid) {
  const W = S.wbs[pid]; const need = W ? projNeed(pid, W) : {}; const bal = S.boqBal[pid] || {};
  const rows = stMats(pid).filter(m => !m.direct).map(m => { const budget = need[m.item] ? need[m.item].q * (1 + (+need[m.item].allow || 0) / 100) : bal[m.item] ? bal[m.item].boq : 0; const rec = grnQty(pid, m.item), iss = issQty(pid, m.item), st = bookStock(pid, m.item), ar = avgRate(pid, m.item); const mi = mmItem(pid, m.item) || {};
    return { ...m, budget, ord: ordered(pid, m.item), rec, iss, st, min: mi.min || 0, ar, val: Math.max(0, st) * ar, pc: budget ? iss / budget * 100 : null }; });
  return card('Live stock register ' + code('T5'), table([
    { t: 'Material', f: r => `<b>${e(r.item)}</b>${r.nb ? ' <span class="pill">non-BOQ</span>' : ''}` }, { t: 'Unit', k: 'unit' }, { t: 'Budget', num: 1, f: r => r.budget ? fq(r.budget, r.unit) : '—' }, { t: 'Ordered', num: 1, f: r => fq(r.ord, r.unit) },
    { t: 'Received', num: 1, f: r => fq(r.rec, r.unit) }, { t: 'Issued', num: 1, f: r => fq(r.iss, r.unit) }, { t: 'Current stock', num: 1, f: r => `<b style="color:${r.st < r.min ? 'var(--bad)' : 'inherit'}">${fq(r.st, r.unit)}</b>` },
    { t: 'Re-order', num: 1, f: r => r.min ? fq(r.min, r.unit) : '—' }, { t: 'Avg rate', num: 1, f: r => r.ar ? '₹' + Math.round(r.ar).toLocaleString('en-IN') : '—' }, { t: 'Stock value', num: 1, f: r => inr(r.val) },
    { t: '% budget used', num: 1, f: r => r.pc == null ? '—' : `<span style="color:${r.pc > 100 ? 'var(--bad)' : 'inherit'}">${r.pc.toFixed(0)}%</span>` }], rows), `<span class="sm muted">stock changes only through GRN and issue slip</span>`, true);
}
const _vProc5 = V.procurement;
V.procurement = () => {
  let s = _vProc5(); const tab = S.procTab || 'flow'; const pid = S.pf;
  s = s.replace('<button class="btn" data-act="newGrn">+ GRN</button>', '<button class="btn" data-act="newGrn">+ GRN</button><button class="btn" data-act="newMis">+ Issue slip</button>');
  if ((tab === 'grn' || tab === 'issue') && P(pid)) { const i = s.indexOf('<div class="tabs">'); if (i >= 0) { const j = s.indexOf('</div>', i) + 6; s = s.slice(0, j) + (tab === 'grn' ? grnTab(pid) : issueTab(pid)); } }
  return s;
};
Object.assign(ACT15, {
  newGrn: d => grnForm({ pid: d && d.pid }), newMis: d => misForm({ pid: d && d.pid }),
  grnView: d => { const g = S.grns.find(x => x.id === d.id); if (g) grnView(g); }, misView: d => { const s = (S.mis || []).find(x => x.id === d.id); if (s) misView(s); },
  phRm: d => { (PHS[d.k] || []).splice(+d.i, 1); phDraw(d.k); },
  stImg: d => { const r = d.kind === 'grn' ? S.grns.find(x => x.id === d.id) : (S.mis || []).find(x => x.id === d.id); const im = r && (r.imgs || [])[+d.i]; if (im) drawer(e(im.cap || 'Photo'), `<img src="${im.src}" alt="${e(im.cap || 'Photo')}" style="width:100%;border-radius:8px"><div class="sm muted" style="margin-top:6px">${fdt(im.at || '')}</div>`); },
});
