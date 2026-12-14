/* ================= quotation: versions R0/R1…, designed format, Excel & PDF, company settings ================= */

/* ---------- company & quotation settings (per account) ---------- */
const SET_DEF = {
  EPC: { company: 'Matri Globe Turnkey Pvt. Ltd.', tagline: 'EPC · Design & Build · Hospitals, Industrial & Commercial', address: 'Plot 14, Ramdaspeth, Nagpur 440010, Maharashtra', gstin: '27AAKCM4821P1Z6', pan: 'AAKCM4821P', phone: '+91 712 254 8800', email: 'tenders@matriglobe.in', web: 'www.matriglobe.in', accent: '#E9A23B' },
  INH: { company: 'Vardan Buildcon LLP', tagline: 'Residential & Commercial Developments', address: 'Vardan House, Besa Road, Nagpur 440037, Maharashtra', gstin: '27AAQFV2210K1Z3', pan: 'AAQFV2210K', phone: '+91 712 296 4400', email: 'projects@vardanbuildcon.in', web: 'www.vardanbuildcon.in', accent: '#10B981' },
};
const SET_COMMON = {
  logo: '', logoJpg: '', logoW: 0, logoH: 0, validity: 30, gst: 18, showGst: '1', currency: 'INR',
  intro: 'With reference to your enquiry and the drawings and BOQ shared, we are pleased to submit our quotation for the works described below. Rates are based on the finalised BOQ and the site conditions known to us at this stage.',
  terms: 'Rates are exclusive of GST, which will be charged extra as applicable.\nPayment: 10% mobilisation advance against bank guarantee; running bills monthly as per measured work, payable within 15 days.\nRetention of 5% from each bill, released after the defect liability period of 12 months.\nQuantities are as per the client BOQ; actual work will be measured and billed.\nCement, steel and RMC price variation beyond ±5% of the quoted base rate will be adjusted on actuals.\nWater and electricity at one point at site to be provided by the client free of cost.\nThis quotation is valid for the validity period stated above.',
  signatory: 'Authorised Signatory', designation: 'For the company', footer: 'Thank you for the opportunity. We look forward to working with you.',
  extra: [{ label: 'Payment terms', value: 'As per terms & conditions below', at: 'body' }, { label: 'Completion period', value: 'As agreed in the work order', at: 'body' }, { label: 'Bank', value: 'HDFC Bank, Ramdaspeth, Nagpur · A/c details on request', at: 'footer' }],
};
function settingsOf(ent) { ent = ent || S.ent; S.settings = S.settings || {}; S.settings[ent] = Object.assign({}, SET_COMMON, SET_DEF[ent] || SET_DEF.EPC, S.settings[ent] || {}); return S.settings[ent]; }

/* ---------- amount in words (Indian system) ---------- */
function inWords(n) {
  n = Math.round(n); if (!n) return 'Zero';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : '');
  const three = x => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  const parts = []; const cr = Math.floor(n / 1e7); n %= 1e7; const lk = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1e3); n %= 1e3;
  if (cr) parts.push(inWords(cr) + ' Crore'); if (lk) parts.push(two(lk) + ' Lakh'); if (th) parts.push(two(th) + ' Thousand'); if (n) parts.push(three(n));
  return parts.join(' ');
}

/* ---------- versions ---------- */
const qvNo = (q, r) => quoteBase(q) + '-R' + r;
function quoteLines(q, disc) { const d = disc == null ? (+q.disc || 0) : disc; return q.items.filter(i => (i.chk !== 'Not in drawing' || i.keep) && +i.qty > 0).map(i => { const rate = Math.round(qNetRate(q, i, d)); return { no: i.no, desc: i.desc, unit: i.unit, qty: +i.qty, rate, amt: rate * +i.qty, c: Math.round(raRow(q, i).cost * 100) / 100, idisc: +i.disc || 0 }; }); }
function snap(q, disc) { const L = quoteLines(q, disc); const value = L.reduce((s, x) => s + x.amt, 0); const cost = L.reduce((s, x) => s + x.c * x.qty, 0); return { items: L, value, cost, margin: value ? (value - cost) / value * 100 : 0, disc: disc == null ? (+q.disc || 0) : disc }; }
function qvInit(q) {
  if (q.qv && q.qv.length) return q.qv;
  q.qv = []; const n = q.rev || 0; const sub = q.submitted;
  for (let r = 0; r <= n; r++) {
    const last = r === n; const d = last ? (+q.disc || 0) : Math.max(0, (+q.disc || 0) - 2 * (n - r));
    const v = { rev: r, no: qvNo(q, r), created: last && !sub ? TODAY + ' ' + nowHM() : addDays((sub || TODAY).slice(0, 10), -12 * (n - r)) + ' 11:00', by: PEOPLE['PM – Commercial'], reason: r === 0 ? 'Original quotation' : 'Client negotiation — revised discount', disc: d };
    if (!last) Object.assign(v, { frozen: snap(q, d), subAt: addDays(sub.slice(0, 10), -12 * (n - r) + 2) + ' 16:30', apprBy: 'S. Bhoyar (Project Planning Head)', status: 'Superseded' });
    else if (sub) Object.assign(v, { frozen: snap(q, d), subAt: sub, apprBy: q.quoteAppr ? q.quoteAppr.by : '' });
    q.qv.push(v);
  }
  return q.qv;
}
const curQv = q => { const v = qvInit(q); return v[v.length - 1]; };
function qvStatus(q, v) {
  if (v.status === 'Superseded') return ['Superseded', ''];
  if (v !== curQv(q)) return [v.status || 'Superseded', ''];
  if (q.won && v.subAt) return ['Accepted · won', 'good']; if (q.lost && v.subAt) return ['Lost', 'bad'];
  if (v.subAt) return ['Submitted to client', 'info']; if (q.quoteAppr) return ['Approved', 'good']; if (enqPend(q, 'quote')) return ['Awaiting approval', 'warn'];
  return ['Draft', ''];
}
const qvData = (q, v) => v.frozen || snap(q, v.disc);

/* ---------- designed quotation document (HTML) ---------- */
function quoteDoc(q, v, opt) {
  const s = settingsOf(); const d = qvData(q, v); const [st] = qvStatus(q, v); const draft = !v.subAt && st !== 'Approved';
  const date = (v.subAt || v.created || TODAY).slice(0, 10); const gst = s.showGst === '1' ? d.value * (+s.gst || 0) / 100 : 0; const tot = d.value + gst;
  const ex = at => (s.extra || []).filter(x => x.at === at && (x.label || x.value));
  const hist = qvInit(q).filter(x => x.rev < v.rev);
  return `<div class="qdoc" style="--qa:${e(s.accent || '#E9A23B')}">${draft ? '<div class="qwm">DRAFT</div>' : ''}
  <div class="qhd"><div class="qlogo">${s.logo ? `<img src="${s.logo}" alt="${e(s.company)} logo">` : `<div class="qmono">${e((s.company || '').split(/\s+/).slice(0, 2).map(w => w[0]).join(''))}</div>`}</div>
    <div class="qco"><b>${e(s.company)}</b><span>${e(s.tagline || '')}</span><span>${e(s.address || '')}</span><span>${[s.phone, s.email, s.web].filter(Boolean).map(e).join(' · ')}</span><span>${s.gstin ? 'GSTIN ' + e(s.gstin) : ''}${s.pan ? ' · PAN ' + e(s.pan) : ''}</span>${ex('header').map(x => `<span>${e(x.label)}${x.label && x.value ? ': ' : ''}${e(x.value)}</span>`).join('')}</div></div>
  <div class="qtitle"><h2>QUOTATION</h2><table class="qmeta"><tr><td>Quotation no.</td><td><b>${e(v.no)}</b></td><td>Date</td><td>${fd(date)}</td></tr><tr><td>Revision</td><td>R${v.rev}${v.rev ? ' — ' + e(v.reason || '') : ''}</td><td>Valid till</td><td>${fd(addDays(date, +s.validity || 30))}</td></tr><tr><td>Enquiry ref.</td><td>${e(q.id)}</td><td>Status</td><td>${e(st)}</td></tr></table></div>
  <div class="qto"><div><span class="qlab">To</span><b>${e(q.client)}</b><span>Kind attn: ${e(q.contact || '—')}</span><span>${e(q.loc || '')}</span></div><div><span class="qlab">Subject</span><b>Quotation for ${e(q.work)}</b></div></div>
  <p class="qintro">${e(s.intro || '')}</p>
  <table class="qitems"><thead><tr><th>Sr</th><th>Description of work</th><th>Unit</th><th class="n">Qty</th><th class="n">Rate (₹)</th><th class="n">Amount (₹)</th></tr></thead><tbody>${d.items.map((x, n) => `<tr><td>${e(x.no)}</td><td>${e(x.desc)}</td><td>${e(x.unit)}</td><td class="n">${x.qty.toLocaleString('en-IN')}</td><td class="n">${x.rate.toLocaleString('en-IN')}</td><td class="n">${Math.round(x.amt).toLocaleString('en-IN')}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td colspan="5">Sub-total${d.disc ? ` (rates net of ${d.disc}% discount)` : ''}</td><td class="n">${Math.round(d.value).toLocaleString('en-IN')}</td></tr>${gst ? `<tr><td colspan="5">GST @ ${+s.gst}%</td><td class="n">${Math.round(gst).toLocaleString('en-IN')}</td></tr>` : ''}<tr class="qtot"><td colspan="5">Grand total</td><td class="n">₹${Math.round(tot).toLocaleString('en-IN')}</td></tr></tfoot></table>
  <p class="qwords"><b>Amount in words:</b> Rupees ${inWords(tot)} only${gst ? ' (including GST)' : ''}.</p>
  ${ex('body').length ? `<table class="qkv">${ex('body').map(x => `<tr><td>${e(x.label)}</td><td>${e(x.value)}</td></tr>`).join('')}</table>` : ''}
  <div class="qterms"><span class="qlab">Terms & conditions</span><ol>${String(s.terms || '').split('\n').filter(x => x.trim()).map(x => `<li>${e(x)}</li>`).join('')}</ol></div>
  ${hist.length ? `<div class="qterms"><span class="qlab">Revision history</span><table class="qkv">${hist.map(h => `<tr><td>R${h.rev} · ${fd((h.subAt || h.created).slice(0, 10))}</td><td>₹${Math.round(qvData(q, h).value).toLocaleString('en-IN')} · ${e(h.reason || '')}</td></tr>`).join('')}<tr><td><b>R${v.rev} (this)</b></td><td><b>₹${Math.round(d.value).toLocaleString('en-IN')}</b></td></tr></table></div>` : ''}
  <div class="qsign"><div><span class="qlab">${e(s.footer || '')}</span></div><div class="qsig"><span>For ${e(s.company)}</span><i></i><b>${e(s.signatory || '')}</b><span>${e(s.designation || '')}</span></div></div>
  ${ex('footer').length ? `<div class="qfoot">${ex('footer').map(x => `<span>${e(x.label)}${x.label && x.value ? ': ' : ''}${e(x.value)}</span>`).join(' · ')}</div>` : ''}
</div>`;
}

/* ---------- minimal PDF writer (no external library) ---------- */
class MiniPDF {
  constructor() { this.W = 595.28; this.H = 841.89; this.pages = []; this.imgs = []; this.ctx = document.createElement('canvas').getContext('2d'); this.add(); }
  add() { this.cur = []; this.pages.push(this.cur); }
  col(c) { const h = String(c || '#000000').replace('#', ''); return [0, 2, 4].map(i => (parseInt(h.substr(i, 2), 16) / 255 || 0).toFixed(3)).join(' '); }
  clean(s) { return String(s).replace(/₹/g, 'Rs. ').replace(/–/g, '\x96').replace(/—/g, '\x97').replace(/•/g, '\x95').replace(/‘/g, '\x91').replace(/’/g, '\x92').replace(/“/g, '\x93').replace(/”/g, '\x94').replace(/…/g, '\x85').replace(/[^\x00-\xff]/g, '?'); }
  esc(s) { return this.clean(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  width(s, size, bold) { this.ctx.font = (bold ? 'bold ' : '') + size + 'px Helvetica, Arial, sans-serif'; return this.ctx.measureText(String(s).replace(/₹/g, 'Rs. ')).width; }
  text(x, y, s, o = {}) { const size = o.size || 9; let xx = x; const w = this.width(s, size, o.bold); if (o.align === 'right') xx = x - w; else if (o.align === 'center') xx = x - w / 2; this.cur.push(`BT /F${o.bold ? 2 : 1} ${size} Tf ${this.col(o.color || '#1f2937')} rg ${xx.toFixed(2)} ${(this.H - y).toFixed(2)} Td (${this.esc(s)}) Tj ET`); }
  rect(x, y, w, h, o = {}) { this.cur.push(`${o.fill ? this.col(o.fill) + ' rg ' : ''}${o.stroke ? this.col(o.stroke) + ' RG ' : ''}${o.lw || 0.5} w ${x.toFixed(2)} ${(this.H - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S'}`); }
  line(x1, y1, x2, y2, c, lw) { this.cur.push(`${this.col(c || '#cbd5e1')} RG ${lw || 0.5} w ${x1.toFixed(2)} ${(this.H - y1).toFixed(2)} m ${x2.toFixed(2)} ${(this.H - y2).toFixed(2)} l S`); }
  image(bin, pw, ph, x, y, w, h) { const i = this.imgs.length; this.imgs.push({ bin, pw, ph }); this.cur.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${(this.H - y - h).toFixed(2)} cm /Im${i} Do Q`); }
  wrap(s, size, maxW, bold) { const out = []; String(s).split('\n').forEach(par => { let line = ''; par.split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (this.width(t, size, bold) > maxW && line) { out.push(line); line = w; } else line = t; }); out.push(line); }); return out; }
  output() {
    const objs = []; const add = s => { objs.push(s); return objs.length; };
    const cat = add(null), pagesId = add(null), f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'), f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const imIds = this.imgs.map(im => add(`<< /Type /XObject /Subtype /Image /Width ${im.pw} /Height ${im.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bin.length} >>\nstream\n${im.bin}\nendstream`));
    const xo = imIds.length ? `/XObject << ${imIds.map((id, i) => `/Im${i} ${id} 0 R`).join(' ')} >>` : '';
    const kids = this.pages.map(p => { const body = p.join('\n'); const cid = add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`); return add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> ${xo} >> /Contents ${cid} 0 R >>`); });
    objs[cat - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`; objs[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
    let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const off = [];
    objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 0xff; return u;
  }
}

function quotePdfBytes(q, v) {
  const s = settingsOf(); const d = qvData(q, v); const [st] = qvStatus(q, v); const draft = !v.subAt && st !== 'Approved';
  const date = (v.subAt || v.created || TODAY).slice(0, 10); const gst = s.showGst === '1' ? d.value * (+s.gst || 0) / 100 : 0; const tot = d.value + gst;
  const A = s.accent || '#E9A23B'; const pdf = new MiniPDF(); const L = 40, R = pdf.W - 40, Wd = R - L; let y = 0; let page = 1;
  const ex = at => (s.extra || []).filter(x => x.at === at && (x.label || x.value));
  const foot = () => { pdf.line(L, pdf.H - 42, R, pdf.H - 42, '#e5e7eb'); const ft = ex('footer').map(x => (x.label ? x.label + ': ' : '') + x.value).join('  ·  '); if (ft) pdf.text(L, pdf.H - 30, ft.slice(0, 140), { size: 7, color: '#6b7280' }); pdf.text(R, pdf.H - 18, `${v.no} · page ${page}`, { size: 7, color: '#6b7280', align: 'right' }); if (draft) pdf.text(pdf.W / 2, pdf.H - 18, 'DRAFT - not for submission', { size: 7, color: '#b91c1c', align: 'center', bold: 1 }); };
  const need = h => { if (y + h > pdf.H - 60) { foot(); pdf.add(); page++; y = 50; return true; } return false; };
  // header
  pdf.rect(0, 0, pdf.W, 8, { fill: A }); y = 28;
  if (s.logoJpg && s.logoW) { const h = 46, w = Math.min(140, s.logoW / s.logoH * h); pdf.image(atob(s.logoJpg.split(',')[1]), s.logoW, s.logoH, L, y, w, w / (s.logoW / s.logoH)); }
  else { pdf.rect(L, y, 46, 46, { fill: A }); pdf.text(L + 23, y + 29, (s.company || '').split(/\s+/).slice(0, 2).map(w => w[0]).join(''), { size: 16, bold: 1, color: '#ffffff', align: 'center' }); }
  let hy = y + 6; pdf.text(R, hy, s.company, { size: 13, bold: 1, align: 'right' }); hy += 13;
  [s.tagline, s.address, [s.phone, s.email, s.web].filter(Boolean).join(' · '), (s.gstin ? 'GSTIN ' + s.gstin : '') + (s.pan ? ' · PAN ' + s.pan : '')].concat(ex('header').map(x => (x.label ? x.label + ': ' : '') + x.value)).filter(Boolean).forEach(t => { pdf.text(R, hy, t, { size: 7.5, color: '#4b5563', align: 'right' }); hy += 10; });
  y = Math.max(y + 56, hy + 4); pdf.line(L, y, R, y, A, 1.2); y += 22;
  pdf.text(L, y, 'QUOTATION', { size: 16, bold: 1, color: A }); y += 14;
  const meta = [['Quotation no.', v.no, 'Date', fd(date)], ['Revision', 'R' + v.rev + (v.rev ? ' - ' + (v.reason || '') : ''), 'Valid till', fd(addDays(date, +s.validity || 30))], ['Enquiry ref.', q.id, 'Status', st]];
  meta.forEach(r => { pdf.text(L, y, r[0], { size: 8, color: '#6b7280' }); pdf.text(L + 70, y, String(r[1]).slice(0, 60), { size: 8.5, bold: 1 }); pdf.text(L + 330, y, r[2], { size: 8, color: '#6b7280' }); pdf.text(L + 390, y, r[3], { size: 8.5 }); y += 12; });
  y += 8; pdf.rect(L, y, Wd, 46, { fill: '#f8fafc', stroke: '#e5e7eb' });
  pdf.text(L + 8, y + 12, 'TO', { size: 7, color: '#6b7280', bold: 1 }); pdf.text(L + 8, y + 24, q.client, { size: 9.5, bold: 1 }); pdf.text(L + 8, y + 36, `Kind attn: ${q.contact || '-'} · ${q.loc || ''}`, { size: 8, color: '#374151' });
  pdf.text(L + 280, y + 12, 'SUBJECT', { size: 7, color: '#6b7280', bold: 1 }); pdf.wrap('Quotation for ' + q.work, 9, Wd - 290, 1).slice(0, 2).forEach((t, i) => pdf.text(L + 280, y + 24 + i * 11, t, { size: 9, bold: 1 }));
  y += 62; pdf.wrap(s.intro || '', 8.5, Wd).forEach(t => { pdf.text(L, y, t, { size: 8.5, color: '#374151' }); y += 11; }); y += 6;
  // items table
  const C = [{ t: 'Sr', w: 28 }, { t: 'Description of work', w: 235 }, { t: 'Unit', w: 38 }, { t: 'Qty', w: 55, r: 1 }, { t: 'Rate (Rs.)', w: 64, r: 1 }, { t: 'Amount (Rs.)', w: Wd - 420, r: 1 }];
  const th = () => { pdf.rect(L, y, Wd, 18, { fill: A }); let x = L; C.forEach(c => { pdf.text(c.r ? x + c.w - 5 : x + 5, y + 12, c.t, { size: 8, bold: 1, color: '#ffffff', align: c.r ? 'right' : 'left' }); x += c.w; }); y += 18; };
  th();
  d.items.forEach((it, n) => {
    const lines = pdf.wrap(it.desc, 8, C[1].w - 10); const h = 8 + lines.length * 10;
    if (need(h)) th();
    if (n % 2) pdf.rect(L, y, Wd, h, { fill: '#f9fafb' });
    let x = L; const cells = [it.no, null, it.unit, it.qty.toLocaleString('en-IN'), it.rate.toLocaleString('en-IN'), Math.round(it.amt).toLocaleString('en-IN')];
    C.forEach((c, i) => { if (i === 1) lines.forEach((t, j) => pdf.text(x + 5, y + 12 + j * 10, t, { size: 8 })); else pdf.text(c.r ? x + c.w - 5 : x + 5, y + 12, String(cells[i]), { size: 8, align: c.r ? 'right' : 'left' }); x += c.w; });
    pdf.line(L, y + h, R, y + h, '#e5e7eb'); y += h;
  });
  const trow = (label, val, bold) => { need(18); pdf.text(R - C[5].w - 8, y + 12, label, { size: 8.5, bold, align: 'right' }); pdf.text(R - 5, y + 12, val, { size: bold ? 9.5 : 8.5, bold, align: 'right' }); y += 16; };
  y += 4; trow('Sub-total' + (d.disc ? ` (rates net of ${d.disc}% discount)` : ''), Math.round(d.value).toLocaleString('en-IN'));
  if (gst) trow(`GST @ ${+s.gst}%`, Math.round(gst).toLocaleString('en-IN'));
  need(22); pdf.rect(R - 220, y, 220, 20, { fill: A }); pdf.text(R - 120, y + 13.5, 'Grand total', { size: 9.5, bold: 1, color: '#ffffff', align: 'right' }); pdf.text(R - 5, y + 13.5, 'Rs. ' + Math.round(tot).toLocaleString('en-IN'), { size: 10, bold: 1, color: '#ffffff', align: 'right' }); y += 30;
  pdf.wrap(`Amount in words: Rupees ${inWords(tot)} only${gst ? ' (including GST)' : ''}.`, 8.5, Wd, 1).forEach(t => { need(12); pdf.text(L, y, t, { size: 8.5, bold: 1 }); y += 11; }); y += 6;
  if (ex('body').length) { ex('body').forEach(x => { const ls = pdf.wrap(x.value, 8.5, Wd - 140); need(ls.length * 11 + 4); pdf.text(L, y, x.label, { size: 8.5, color: '#6b7280' }); ls.forEach((t, i) => pdf.text(L + 140, y + i * 11, t, { size: 8.5 })); y += ls.length * 11 + 4; }); y += 6; }
  need(30); pdf.text(L, y, 'TERMS & CONDITIONS', { size: 8, bold: 1, color: A }); y += 13;
  String(s.terms || '').split('\n').filter(x => x.trim()).forEach((tm, i) => { const ls = pdf.wrap(tm, 8, Wd - 16); need(ls.length * 10 + 3); pdf.text(L, y, (i + 1) + '.', { size: 8, color: '#6b7280' }); ls.forEach((t, j) => pdf.text(L + 14, y + j * 10, t, { size: 8, color: '#374151' })); y += ls.length * 10 + 3; });
  const hist = qvInit(q).filter(x => x.rev < v.rev);
  if (hist.length) { y += 8; need(20 + hist.length * 11); pdf.text(L, y, 'REVISION HISTORY', { size: 8, bold: 1, color: A }); y += 13; hist.concat([v]).forEach(h => { pdf.text(L, y, `R${h.rev} · ${fd((h.subAt || h.created).slice(0, 10))}`, { size: 8, bold: h === v }); pdf.text(L + 140, y, `Rs. ${Math.round(qvData(q, h).value).toLocaleString('en-IN')}  ·  ${h === v ? 'this revision' : (h.reason || '')}`, { size: 8, bold: h === v }); y += 11; }); }
  need(80); y += 18; pdf.text(L, y + 30, (s.footer || '').slice(0, 90), { size: 8, color: '#6b7280' });
  pdf.text(R, y, 'For ' + s.company, { size: 8.5, bold: 1, align: 'right' }); pdf.line(R - 160, y + 38, R, y + 38, '#9ca3af'); pdf.text(R, y + 50, s.signatory || '', { size: 8.5, bold: 1, align: 'right' }); pdf.text(R, y + 61, s.designation || '', { size: 8, color: '#6b7280', align: 'right' });
  foot();
  return pdf.output();
}

/* ---------- Excel ---------- */
async function quoteXlsx(q, v) {
  let X; try { X = await loadXLSX(); } catch (x) { toast('Could not load the Excel library — check the connection and try again.'); return; }
  const s = settingsOf(); const d = qvData(q, v); const date = (v.subAt || v.created || TODAY).slice(0, 10); const [st] = qvStatus(q, v);
  const rows = [[s.company], [s.tagline], [s.address], [[s.phone, s.email, s.web].filter(Boolean).join(' · ')], [(s.gstin ? 'GSTIN ' + s.gstin : '') + (s.pan ? ' · PAN ' + s.pan : '')]];
  (s.extra || []).filter(x => x.at === 'header').forEach(x => rows.push([(x.label ? x.label + ': ' : '') + x.value]));
  rows.push([], ['QUOTATION'], ['Quotation no.', v.no, '', 'Date', fd(date)], ['Revision', 'R' + v.rev + (v.rev ? ' — ' + (v.reason || '') : ''), '', 'Valid till', fd(addDays(date, +s.validity || 30))], ['Enquiry ref.', q.id, '', 'Status', st], [], ['To', q.client], ['Kind attn', q.contact || ''], ['Location', q.loc || ''], ['Subject', 'Quotation for ' + q.work], [], [s.intro || ''], []);
  const h0 = rows.length; rows.push(['Sr', 'Description of work', 'Unit', 'Qty', 'Rate (₹)', 'Amount (₹)']);
  d.items.forEach(x => rows.push([x.no, x.desc, x.unit, x.qty, x.rate, null]));
  const i0 = h0 + 2, i1 = h0 + 1 + d.items.length; const sub = rows.length + 1;
  rows.push(['', 'Sub-total' + (d.disc ? ` (rates net of ${d.disc}% discount)` : ''), '', '', '', null]);
  const gstOn = s.showGst === '1'; if (gstOn) rows.push(['', `GST @ ${+s.gst}%`, '', '', '', null]); const totR = rows.length + 1; rows.push(['', 'Grand total', '', '', '', null]);
  const gst = gstOn ? d.value * (+s.gst || 0) / 100 : 0;
  rows.push([], ['Amount in words', `Rupees ${inWords(d.value + gst)} only${gstOn ? ' (including GST)' : ''}`], []);
  (s.extra || []).filter(x => x.at === 'body').forEach(x => rows.push([x.label, x.value])); rows.push([], ['Terms & conditions']);
  String(s.terms || '').split('\n').filter(x => x.trim()).forEach((t, i) => rows.push([i + 1, t]));
  const hist = qvInit(q).filter(x => x.rev < v.rev); if (hist.length) { rows.push([], ['Revision history']); hist.forEach(h => rows.push(['R' + h.rev, fd((h.subAt || h.created).slice(0, 10)), '', '', Math.round(qvData(q, h).value), h.reason || ''])); }
  rows.push([], ['', '', '', '', 'For ' + s.company], [], ['', '', '', '', s.signatory || ''], ['', '', '', '', s.designation || '']);
  (s.extra || []).filter(x => x.at === 'footer').forEach(x => rows.push([(x.label ? x.label + ': ' : '') + x.value]));
  const ws = X.utils.aoa_to_sheet(rows);
  for (let r = i0; r <= i1; r++) ws['F' + r] = { t: 'n', f: `D${r}*E${r}`, z: '#,##0' };
  ws['F' + sub] = { t: 'n', f: `SUM(F${i0}:F${i1})`, z: '#,##0' }; if (gstOn) ws['F' + (sub + 1)] = { t: 'n', f: `ROUND(F${sub}*${+s.gst}/100,0)`, z: '#,##0' }; ws['F' + totR] = { t: 'n', f: gstOn ? `F${sub}+F${sub + 1}` : `F${sub}`, z: '#,##0' };
  ws['!cols'] = [{ wch: 12 }, { wch: 70 }, { wch: 8 }, { wch: 12 }, { wch: 14 }, { wch: 18 }];
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }, { s: { r: h0 - 2, c: 0 }, e: { r: h0 - 2, c: 5 } }];
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Quotation R' + v.rev);
  await saveFile(`${v.no}.xlsx`, new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })]));
}
async function quotePdf(q, v) { let b; try { b = quotePdfBytes(q, v); } catch (x) { toast('Could not build the PDF (' + x.message + ')'); return; } await saveFile(`${v.no}.pdf`, new Blob([b], { type: 'application/pdf' })); }

/* ---------- quotation tab: versions card ---------- */
function versionsCard(q) {
  const k = enqKey(q); const vs = qvInit(q); const cur = curQv(q); const canRev = q.stg >= 6 && !q.won && !q.lost && (cur.subAt || q.quoteAppr);
  return card('Quotation versions & downloads', table([
    { t: 'Version', f: v => `<b class="code">${e(v.no)}</b>${v === cur ? ' <span class="pill info">current</span>' : ''}` },
    { t: 'Created', f: v => `<span class="sm">${fdt(v.created)}</span><div class="sm muted">${e(v.by || '')}</div>` },
    { t: 'Reason', f: v => `<span class="sm">${e(v.reason || '')}</span>` },
    { t: 'Discount', num: 1, f: v => (qvData(q, v).disc || 0) + '%' },
    { t: 'Value', num: 1, f: (v, i) => { const val = qvData(q, v).value; const prev = vs[vs.indexOf(v) - 1]; const dv = prev ? val - qvData(q, prev).value : 0; return `<b>${inr(val)}</b>${dv ? `<div class="sm" style="color:${dv < 0 ? 'var(--bad)' : 'var(--good)'}">${dv < 0 ? '−' : '+'}${inr(Math.abs(dv))} vs R${prev.rev}</div>` : ''}`; } },
    { t: 'Profit', num: 1, f: v => { const d = qvData(q, v); return inr(d.value - d.cost); } },
    { t: 'Margin', num: 1, f: v => qvData(q, v).margin.toFixed(1) + '%' },
    { t: 'Status', f: v => { const [t, c] = qvStatus(q, v); return pill(t, c) + (v.subAt ? `<div class="sm muted">sent ${fdt(v.subAt)}</div>` : ''); } },
    { t: 'Documents', f: v => `<div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn sm" data-act="qvView" data-k="${k}" data-r="${v.rev}">View</button><button class="btn sm" data-act="qvXls" data-k="${k}" data-r="${v.rev}">Excel</button><button class="btn sm pri" data-act="qvPdf" data-k="${k}" data-r="${v.rev}">PDF</button></div>` },
  ], vs.slice().reverse()), `<span class="sm muted">Each revision keeps its own number, values and downloads. The format, logo and terms come from <a href="#setup?cfgTab=company">Setup › Company &amp; documents</a>.</span>${canRev ? `<button class="btn pri" data-act="quoteRev" data-k="${k}">Revise quotation → R${cur.rev + 1}</button>` : ''}`, true);
}

const ACT10 = {
  qvView: d => { const q = enqByKey(d.k); const v = qvInit(q).find(x => x.rev === +d.r); modal(`${e(v.no)} — quotation`, `<div class="qwrap">${quoteDoc(q, v)}</div>`, () => { quotePdf(q, v); return false; }, '⬇ Download PDF'); const m = document.querySelector('.ov .modal, .modal'); if (m) m.classList.add('wide'); },
  qvXls: d => { const q = enqByKey(d.k); quoteXlsx(q, qvInit(q).find(x => x.rev === +d.r)); },
  qvPdf: d => { const q = enqByKey(d.k); quotePdf(q, qvInit(q).find(x => x.rev === +d.r)); },
  quoteRev: d => {
    const q = enqByKey(d.k); const cur = curQv(q);
    modal(`Revise quotation ${e(cur.no)} → R${cur.rev + 1}`, rule(`R${cur.rev} is kept as it was (value ${inr(qvData(q, cur).value)}) and marked superseded. R${cur.rev + 1} opens as a draft and goes through approval again before it is sent.`) +
      fields([{ k: 'why', l: 'Reason for revision', type: 'select', o: ['Client negotiation', 'Scope change by client', 'Rate revision (material prices)', 'Drawing / BOQ revision', 'Other'] }, { k: 'disc', l: 'Discount % for the revision', type: 'number', v: q.disc || 0 }, { k: 'rates', l: 'Rates', type: 'select', o: [['keep', 'Keep approved rates (revise discount / terms only)'], ['redo', 'Revise the rate analysis (needs rate approval again)']] }, { k: 'note', l: 'Note', type: 'textarea', w: 1 }]),
      f => {
        if (!cur.frozen) cur.frozen = snap(q, cur.disc); cur.status = 'Superseded';
        const r = cur.rev + 1; q.rev = r; q.disc = +f.disc || 0;
        q.qv.push({ rev: r, no: qvNo(q, r), created: TODAY + ' ' + nowHM(), by: PEOPLE[S.role], reason: f.why + (f.note ? ' — ' + f.note : ''), disc: q.disc });
        q.quoteAppr = null; q.submitted = null; q.quote = qvNo(q, r);
        if (f.rates === 'redo') { q.rateAppr = null; q.stg = 5; } else q.stg = 6;
        if (S.enqTab) delete S.enqTab[d.k];
        elog(q, `Quotation revised: ${cur.no} superseded → ${qvNo(q, r)} draft (${f.why}${f.rates === 'redo' ? ', rates to be revised' : ''}; discount ${q.disc}%)`);
        toast(`${qvNo(q, r)} created as a draft — send it for approval`);
      }, 'Create revision');
  },
  quoteSubmit: d => { const q = enqByKey(d.k); const cur = curQv(q); ACT7.quoteSubmit(d); q.quote = cur.no; cur.subAt = q.submitted; cur.frozen = snap(q, +q.disc || 0); cur.disc = +q.disc || 0; cur.apprBy = q.quoteAppr ? q.quoteAppr.by : ''; q.quoteVal = Math.round(cur.frozen.value); if (q.mails[0]) q.mails[0].subj = `Quotation ${cur.no} – ${q.work}`; const l = (q.log || [])[0]; if (l && /Quotation Q-/.test(l.what)) l.what = l.what.replace(/Q-[\w-]+-R\d+/, cur.no); rerender(); },
};

/* ---------- settings page ---------- */
V.settings = () => {
  const s = settingsOf(); const q = S.enquiries.find(x => x.items && x.items.length && x.ent !== 'INH' && quoteCalc(x).value > 0) || S.enquiries[0];
  const inp = (k, l, type, w) => `<div class="f ${w ? 'w' : ''}"><label for="st-${k}">${l}</label>${type === 'textarea' ? `<textarea id="st-${k}" data-set="${k}" rows="${k === 'terms' ? 8 : 3}">${e(s[k] || '')}</textarea>` : `<input id="st-${k}" type="${type || 'text'}" value="${e(s[k] ?? '')}" data-set="${k}">`}</div>`;
  return head('Settings', `Company details, logo and quotation format for ${e(ACCT[S.ent].n)}. Used on quotations (view, Excel and PDF) and printed reports.`, '') +
    `<div class="grid g21"><div class="stack">${card('Company & logo', `<div class="stack"><div class="logobox">${s.logo ? `<img src="${s.logo}" alt="Logo">` : '<span class="muted sm">No logo uploaded</span>'}<div class="row"><label class="btn pri" for="st-logo">Upload logo</label><input id="st-logo" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" data-up="logo" hidden>${s.logo ? '<button class="btn" data-act="setLogoDel">Remove</button>' : ''}<span class="sm muted">PNG/JPG, resized to 360 px wide</span></div></div>
      <div class="form">${inp('company', 'Company name', 'text', 1)}${inp('tagline', 'Tagline', 'text', 1)}${inp('address', 'Address', 'text', 1)}${inp('phone', 'Phone')}${inp('email', 'Email')}${inp('web', 'Website')}${inp('gstin', 'GSTIN')}${inp('pan', 'PAN')}<div class="f"><label for="st-accent">Accent colour</label><input id="st-accent" type="color" value="${e(s.accent)}" data-set="accent"></div></div></div>`)}
      ${card('Quotation format', `<div class="form">${inp('validity', 'Validity (days)', 'number')}<div class="f"><label for="st-showGst">GST line</label><select id="st-showGst" data-set="showGst"><option value="1" ${s.showGst === '1' ? 'selected' : ''}>Show GST on quotation</option><option value="0" ${s.showGst !== '1' ? 'selected' : ''}>Rates only, no GST line</option></select></div>${inp('gst', 'GST %', 'number')}${inp('intro', 'Opening paragraph', 'textarea', 1)}${inp('terms', 'Terms & conditions (one per line)', 'textarea', 1)}${inp('signatory', 'Signatory name')}${inp('designation', 'Designation')}${inp('footer', 'Closing line', 'text', 1)}</div>`)}
      ${card('Additional fields', `<div class="stack">${rule('Add any fields your quotation needs — e.g. CIN, MSME/Udyam no., bank details, payment terms, completion period. Choose where each appears.')}${(s.extra || []).map((x, i) => `<div class="exrow"><input aria-label="Field label" placeholder="Label" value="${e(x.label)}" data-ex="${i}|label"><input aria-label="Field value" placeholder="Value" value="${e(x.value)}" data-ex="${i}|value"><select aria-label="Placement" data-ex="${i}|at">${[['header', 'Header (under company)'], ['body', 'Body (after totals)'], ['footer', 'Footer (every page)']].map(([v, l]) => `<option value="${v}" ${x.at === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="x" data-act="exDel" data-i="${i}" aria-label="Remove field">×</button></div>`).join('')}<div><button class="btn" data-act="exAdd">+ Add field</button></div></div>`)}</div>
      <div class="stack" style="position:sticky;top:12px;align-self:start">${card('Live preview', q ? `<div class="qwrap">${quoteDoc(q, curQv(q))}</div>` : '<div class="empty">No enquiry to preview.</div>', q ? `<span class="sm muted">Preview with ${e(q.id)}</span><button class="btn sm pri" data-act="qvPdf" data-k="${enqKey(q)}" data-r="${curQv(q).rev}">Test PDF</button>` : '', true)}</div></div>`;
};
document.addEventListener('change', ev => {
  const t = ev.target; if (!t.dataset) return;
  if (t.dataset.set) { const s = settingsOf(); s[t.dataset.set] = t.type === 'number' ? +t.value : t.value; save(); later(); }
  else if (t.dataset.ex) { const [i, f] = t.dataset.ex.split('|'); const s = settingsOf(); s.extra[+i][f] = t.value; save(); later(); }
  else if (t.dataset.up === 'logo' && t.files && t.files[0]) {
    const fr = new FileReader(); fr.onload = () => { const img = new Image(); img.onload = () => { const W = Math.min(360, img.naturalWidth || 360), H = Math.round(W * (img.naturalHeight || 1) / (img.naturalWidth || 1)); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(img, 0, 0, W, H); const png = c.toDataURL('image/png'); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H); const s = settingsOf(); s.logo = png; s.logoJpg = c.toDataURL('image/jpeg', 0.92); s.logoW = W; s.logoH = H; save(); toast('Logo updated'); rerender(); }; img.onerror = () => toast('Could not read that image'); img.src = fr.result; }; fr.readAsDataURL(t.files[0]);
  }
});
const ACT11 = {
  setLogoDel: () => { const s = settingsOf(); s.logo = ''; s.logoJpg = ''; s.logoW = 0; s.logoH = 0; rerender(); },
  exAdd: () => { const s = settingsOf(); s.extra.push({ label: '', value: '', at: 'body' }); rerender(); },
  exDel: d => { const s = settingsOf(); s.extra.splice(+d.i, 1); rerender(); },
};

/* ---------- revision comparison: value, cost, profit and margin per revision, and item by item ---------- */
const pctCh = (a, b) => b ? ((a - b) / Math.abs(b) * 100) : 0;
const chTxt = (a, b, money = true) => { const d = a - b; if (Math.abs(d) < (money ? 0.5 : 0.05)) return '<span class="muted">no change</span>'; const c = d < 0 ? 'var(--bad)' : 'var(--good)'; return `<span style="color:${c}">${d < 0 ? '−' : '+'}${money ? inr(Math.abs(d)) : Math.abs(d).toFixed(1) + ' pts'}</span>${money && b ? `<div class="sm muted">${d < 0 ? '−' : '+'}${Math.abs(pctCh(a, b)).toFixed(1)}%</div>` : ''}`; };
function revCompareCard(q) {
  const k = enqKey(q); const vs = qvInit(q); if (vs.length < 2) return card('Revision comparison', `<div class="empty">Only ${e(vs[0].no)} so far. When the quotation is revised, each revision is compared here: value, cost, profit and margin, in amount and %.</div>`);
  const D = vs.map(v => { const d = qvData(q, v); return { v, value: d.value, cost: d.cost, profit: d.value - d.cost, margin: d.margin, disc: d.disc || 0, nid: (d.items || []).filter(x => x.idisc > 0).length, items: d.items || [], live: !v.frozen }; });
  const head = D.map(x => `<th class="num">R${x.v.rev}${x.live ? ' <span class="sm muted">(draft)</span>' : ''}</th>`).join('');
  const row = (label, f, cls = '') => `<tr class="${cls}"><td>${label}</td>${D.map((x, i) => `<td class="num">${f(x, i)}</td>`).join('')}</tr>`;
  const prev = i => D[Math.max(0, i - 1)];
  const tbl = `<div class="tbl"><table><thead><tr><th></th>${head}</tr></thead><tbody>
    ${row('Quoted value', x => `<b>${inr(x.value)}</b>`)}${row('Cost (rate analysis)', x => inr(x.cost))}${row('Profit', x => inr(x.profit))}${row('Margin', x => `<span style="color:${x.margin < S.doa.minMargin ? 'var(--bad)' : 'inherit'}">${x.margin.toFixed(1)}%</span>`)}${row('Overall discount', x => x.disc + '%')}${row('Items with own discount', x => x.nid || '—')}
    ${row('<b>Value change vs previous</b>', (x, i) => i ? chTxt(x.value, prev(i).value) : '—', 'sec2')}${row('Cost change vs previous', (x, i) => i ? chTxt(x.cost, prev(i).cost) : '—')}${row('Profit change vs previous', (x, i) => i ? chTxt(x.profit, prev(i).profit) : '—')}${row('Margin change vs previous', (x, i) => i ? chTxt(x.margin, prev(i).margin, false) : '—')}
    ${row('<b>Value change vs R0</b>', (x, i) => i ? chTxt(x.value, D[0].value) : '—', 'sec2')}${row('Profit change vs R0', (x, i) => i ? chTxt(x.profit, D[0].profit) : '—')}
  </tbody></table></div>`;
  const sel = (S.qvCmpSel || {})[k] || [D[0].v.rev, D[D.length - 1].v.rev]; const A = D.find(x => x.v.rev === +sel[0]) || D[0], B = D.find(x => x.v.rev === +sel[1]) || D[D.length - 1];
  const nos = [...new Set([...A.items.map(x => x.no), ...B.items.map(x => x.no)])];
  const rows = nos.map(no => { const a = A.items.find(x => x.no === no), b = B.items.find(x => x.no === no); const aa = a ? a.amt : 0, bb = b ? b.amt : 0; return { no, desc: (b || a).desc, unit: (b || a).unit, a, b, d: bb - aa }; }).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  const changed = rows.filter(r => Math.abs(r.d) >= 1);
  const opt = (i, cur) => D.map(x => `<option value="${x.v.rev}" ${x.v.rev === cur ? 'selected' : ''}>R${x.v.rev}</option>`).join('');
  const sum = `<b>R${A.v.rev} → R${B.v.rev}:</b> value ${chTxt(B.value, A.value).replace(/<div[^>]*>/, ' (').replace('</div>', ')')} · cost ${chTxt(B.cost, A.cost).replace(/<div[^>]*>/, ' (').replace('</div>', ')')} · profit ${chTxt(B.profit, A.profit).replace(/<div[^>]*>/, ' (').replace('</div>', ')')} · margin ${A.margin.toFixed(1)}% → ${B.margin.toFixed(1)}%`;
  const items = table([
    { t: 'Item', f: r => `<b class="code">${e(r.no)}</b>` }, { t: 'Description', f: r => `<span class="sm">${e(String(r.desc).slice(0, 70))}</span>` },
    { t: `Qty R${A.v.rev} → R${B.v.rev}`, num: 1, f: r => `${r.a ? (+r.a.qty).toLocaleString('en-IN') : '—'} → ${r.b ? (+r.b.qty).toLocaleString('en-IN') : '—'}` },
    { t: `Rate R${A.v.rev} → R${B.v.rev}`, num: 1, f: r => `${r.a ? inrFull(r.a.rate) : '—'} → ${r.b ? inrFull(r.b.rate) : '—'}${r.b && r.b.idisc ? `<div class="sm muted">item disc. ${r.b.idisc}%</div>` : ''}` },
    { t: 'Amount change', num: 1, f: r => r.a && r.b ? chTxt(r.b.amt, r.a.amt) : r.b ? '<span class="pill info">added</span>' : '<span class="pill warn">removed</span>' },
  ], changed.slice(0, 80), { empty: 'No item changed between these two revisions.' });
  return card('Revision comparison — value, cost, profit and margin', `<div class="stack" style="padding:12px 16px">${tbl}<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b class="sm">Item by item:</b><select data-qvcmp="${k}|0" aria-label="Compare from revision">${opt(0, A.v.rev)}</select><span class="sm">→</span><select data-qvcmp="${k}|1" aria-label="Compare to revision">${opt(1, B.v.rev)}</select><span class="sm">${changed.length} of ${rows.length} items changed</span></div><div class="sm">${sum}</div></div>${items}`, `<span class="sm muted">Cost is the rate-analysis cost frozen when each revision was sent; a draft revision uses today's rates.</span>`, true);
}
document.addEventListener('change', ev => { const t = ev.target; if (!t.dataset || !t.dataset.qvcmp) return; const [k, i] = t.dataset.qvcmp.split('|'); S.qvCmpSel = S.qvCmpSel || {}; const q = enqByKey(k); const vs = qvInit(q); const cur = S.qvCmpSel[k] || [vs[0].rev, vs[vs.length - 1].rev]; cur[+i] = +t.value; S.qvCmpSel[k] = cur; rerender(); });

/* hook versions card into the Quotation tab */
const _enqTabBodyV = enqTabBody;
enqTabBody = function (q, tab, lock) { const b = _enqTabBodyV(q, tab, lock); return tab === 'quote' && q.items.length ? b + versionsCard(q) + revCompareCard(q) : b; };
