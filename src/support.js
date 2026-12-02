/* ================= Support & issues: everyone raises and follows their own issues; the administrator sees all and the analysis =================
   Records live in S.tickets. On the company server, a user only ever receives their own issues (the server filters and checks every change). */
const SUP_TYPES = ['Bug / error message', 'Wrong figure or calculation', 'Cannot see or open something', 'Slow or not loading', 'How do I…? (help)', 'New feature or change', 'Other'];
const SUP_PRI = [['Low', 'Low — can wait'], ['Medium', 'Medium — slows my work'], ['High', 'High — blocks my work'], ['Critical', 'Critical — work stopped for many people']];
const SUP_ST = ['Open', 'In progress', 'Waiting for you', 'Resolved', 'Closed'];
const SUP_CAUSE = ['Software bug — fixed', 'Software bug — fix planned', 'Data entry error — corrected', 'Training / how-to — explained', 'Access or setting — changed', 'Feature request — planned', 'Feature request — not planned', 'Duplicate of another issue', 'Could not reproduce', 'Works as intended'];
const SUP_TONE = { 'Open': 'warn', 'In progress': 'info', 'Waiting for you': 'bad', 'Resolved': 'good', 'Closed': '' };
const SUP_PTONE = { Low: '', Medium: 'info', High: 'warn', Critical: 'bad' };
const supStamp = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
const supDays = (a, b) => { const t = s => new Date(String(s).replace(' ', 'T')).getTime(); const x = (t(b || supStamp()) - t(a)) / 864e5; return isFinite(x) ? Math.max(0, x) : 0; };
const supId = () => { const c = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; const a = new Uint8Array(4); try { crypto.getRandomValues(a); } catch (x) { a.forEach((v, i) => a[i] = Math.random() * 256); } const d = new Date(); return 'ISS-' + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + '-' + [...a].map(b => c[b % c.length]).join(''); };
const supMe = () => (typeof sessUser === 'function' && sessUser()) || curUser();
/* administrator = the MD or anyone with the Masters module; when the MD views the app as another user, that user's view is shown */
const supAdmin = () => { const u = curUser(); return !!u && (u.role === 'MD' || modsOf(u).includes('masters')); };
const supModName = k => k === 'other' ? 'Whole app / other' : (TITLES[k] || k || '—');
function supInit(force) {
  if (S.tickets && !force) return;
  if (!S.tickets) S.tickets = [];
  if (!force && typeof SYNC !== 'undefined' && SYNC.mode === 'server') return; // the shared database starts empty; the administrator can load samples
  const keep = S.tickets.filter(t => !/^ISS-DEMO-/.test(t.id));
  const U = r => (S.users || []).find(u => u.role === r) || {}; const ago = (d, h) => supStamp(new Date(Date.now() - d * 864e5 - (h || 0) * 36e5));
  const T = (n, role, mod, type, pri, title, desc, status, d, extra) => { const u = U(role); const t = Object.assign({ id: 'ISS-DEMO-' + n, uid: u.id, by: u.name, role, ent: (u.ents || ['EPC'])[0], pid: null, mod, type, pri, title, desc, steps: '', page: '#' + mod, at: ago(d, 3), status, asg: status === 'Open' ? '' : 'Director', cause: '', res: '', reopen: 0, log: [{ at: ago(d, 3), who: u.name, t: 'Raised the issue', k: 's' }] }, extra || {}); t.upd = t.log[t.log.length - 1].at; return t; };
  S.tickets = [
    T(1, 'Site Engineer', 'diary', 'Bug / error message', 'High', 'DPR will not submit after adding a photo', 'I add the day\'s photos and press Submit; nothing happens. Works without photos.', 'Resolved', 12, { cause: 'Software bug — fixed', res: 'Large photos are now reduced before saving. Please try again.', resAt: ago(10), log: [{ at: ago(12, 3), who: U('Site Engineer').name, t: 'Raised the issue', k: 's' }, { at: ago(11), who: 'Director', t: 'Status: In progress', k: 's' }, { at: ago(10), who: 'Director', t: 'Fixed: large photos are now reduced before saving. Please try again.', k: 'c' }, { at: ago(10), who: 'Director', t: 'Status: Resolved', k: 's' }] }),
    T(2, 'Site Engineer', 'diary', 'Bug / error message', 'Medium', 'DPR photo upload slow on site 4G', 'Takes more than a minute for 5 photos.', 'Closed', 9, { cause: 'Software bug — fixed', res: 'Photos compressed on the phone now.', resAt: ago(8), closedAt: ago(7) }),
    T(3, 'PM – Commercial', 'procurement', 'Wrong figure or calculation', 'High', 'Stock of cement shows negative at P1', 'Store balance shows −35 bags after today\'s issue slip.', 'Resolved', 6, { cause: 'Data entry error — corrected', res: 'GRN-0412 was entered under the wrong project. Corrected; balance is now 115 bags.', resAt: ago(5) }),
    T(4, 'PM – Commercial', 'procurement', 'Wrong figure or calculation', 'Medium', 'Steel balance does not match physical count', 'Book says 12.4 MT, yard has 11.9 MT.', 'In progress', 3),
    T(5, 'Billing Engineer', 'billing', 'How do I…? (help)', 'Low', 'How to add a deduction to a contractor bill?', 'Need to deduct material issued to the contractor.', 'Closed', 15, { cause: 'Training / how-to — explained', res: 'Billing → Contractor bills → open the bill → Deductions → Material.', resAt: ago(15), closedAt: ago(14) }),
    T(6, 'Quality Engineer', 'quality', 'Cannot see or open something', 'Medium', 'Cannot see the NCR register for P3', 'The Quality page shows only P1 and P2.', 'Resolved', 4, { cause: 'Access or setting — changed', res: 'P3 added to your projects in Masters → Users.', resAt: ago(4) }),
    T(7, 'PM – Civil', 'mb', 'Wrong figure or calculation', 'High', 'MB quantity for slab does not match DPR', 'Measured 92.4 m³ but DPR total is 96 m³.', 'Waiting for you', 2, { log: [{ at: ago(2, 3), who: U('PM – Civil').name, t: 'Raised the issue', k: 's' }, { at: ago(1), who: 'Director', t: 'Please share the DPR dates you compared; two DPRs may still be unverified.', k: 'c' }, { at: ago(1), who: 'Director', t: 'Status: Waiting for you', k: 's' }] }),
    T(8, 'Sales / CRM', 'sales', 'New feature or change', 'Low', 'Send demand letters by WhatsApp', 'Customers ask for the demand letter on WhatsApp.', 'Open', 1),
    T(10, 'Project Planning Head', 'diary', 'Bug / error message', 'Medium', 'Daily diary: labour count resets after saving', 'Entered 42 workers, after Save it shows 0.', 'In progress', 2),
    T(9, 'Site Engineer', 'attendance', 'Bug / error message', 'Medium', 'Punch-in says "outside site" while I am at the gate', 'GPS shows 260 m away.', 'Open', 0),
  ].filter(t => t.uid).concat(keep);
}
const supVisible = () => { supInit(); const me = supMe(); return supAdmin() ? S.tickets : S.tickets.filter(t => me && t.uid === me.id); };
const supStatus = t => pill(t.status, SUP_TONE[t.status]);
const supLast = t => (t.log || [])[t.log.length - 1] || {};
function supTable(list, admin) {
  const cols = [
    { t: 'Issue', f: t => `<button class="linkbtn" data-act="supOpen" data-id="${e(t.id)}"><b>${e(t.title)}</b></button><div class="sm muted">${code(t.id)} ${e(t.type)} · ${e(supModName(t.mod))}${t.pid && P(t.pid) ? ' · ' + e(P(t.pid).short) : ''}${(t.att || []).length ? ' · ' + t.att.length + (t.att.length === 1 ? ' image' : ' images') : ''}</div>` },
    admin ? { t: 'Raised by', f: t => `${e(t.by || '—')}<div class="sm muted">${e(t.role || '')}</div>` } : null,
    { t: 'Raised', f: t => `<span class="sm">${e(fds(t.at.slice(0, 10)))} ${e(t.at.slice(11))}</span><div class="sm muted">${t.status === 'Closed' || t.status === 'Resolved' ? '' : (supDays(t.at) < 1 ? 'opened today' : Math.floor(supDays(t.at)) + ' d open')}</div>` },
    { t: 'Priority', f: t => pill(t.pri, SUP_PTONE[t.pri]) },
    { t: 'Status', f: t => `${supStatus(t)}${t.reopen ? `<div class="sm muted">reopened ${t.reopen}×</div>` : ''}` },
    { t: 'Latest', f: t => { const l = supLast(t); return `<span class="sm">${e(String(l.t || '').slice(0, 90))}</span><div class="sm muted">${e(l.who || '')}</div>`; } },
    { t: '', f: t => `<button class="btn sm" data-act="supOpen" data-id="${e(t.id)}">Open</button>` },
  ].filter(Boolean);
  return list.length ? table(cols, list) : `<p class="muted sm" style="padding:14px">No issues here.</p>`;
}
const supSort = list => list.slice().sort((a, b) => (a.status === 'Closed') - (b.status === 'Closed') || String(b.upd || b.at).localeCompare(String(a.upd || a.at)));
function supBars(title, rows, total, note) { // rows: [label, count, extra]
  const max = Math.max(1, ...rows.map(r => r[1]));
  return card(title, rows.length ? `<div class="supbars">${rows.map(([l, n, x]) => `<div class="sb"><span class="sbl" title="${e(l)}">${e(l)}</span><span class="bar"><i style="width:${(n / max * 100).toFixed(1)}%"></i></span><span class="sbn">${n}${total ? ` <span class="muted">${Math.round(n / total * 100)}%</span>` : ''}</span>${x ? `<span class="sm muted sbx">${x}</span>` : ''}</div>`).join('')}</div>${note ? `<p class="sm muted" style="margin:10px 0 0">${note}</p>` : ''}` : '<p class="muted sm">No issues yet.</p>');
}
const supCount = (list, key) => { const m = new Map(); list.forEach(t => { const k = key(t); if (k) m.set(k, (m.get(k) || 0) + 1); }); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
function supAnalysis() {
  const all = S.tickets; const since = d => supStamp(new Date(Date.now() - d * 864e5));
  const recent = all.filter(t => t.at >= since(90)); const open = all.filter(t => !['Resolved', 'Closed'].includes(t.status));
  const solved = all.filter(t => t.resAt); const avg = solved.length ? solved.reduce((s, t) => s + supDays(t.at, t.resAt), 0) / solved.length : 0; const fast = solved.filter(t => supDays(t.at, t.resAt) <= 2).length;
  const reo = all.filter(t => t.reopen > 0).length; const old = open.filter(t => supDays(t.at) > 3);
  /* recurring: same area + same kind of issue, raised 2+ times in 90 days */
  const grp = new Map(); recent.forEach(t => { const k = t.mod + '|' + t.type; const g = grp.get(k) || { mod: t.mod, type: t.type, n: 0, open: 0, people: new Set(), last: '', titles: [], causes: new Map() }; g.n++; if (!['Resolved', 'Closed'].includes(t.status)) g.open++; g.people.add(t.by); if (t.at > g.last) g.last = t.at; g.titles.push(t.title); if (t.cause) g.causes.set(t.cause, (g.causes.get(t.cause) || 0) + 1); grp.set(k, g); });
  const rec = [...grp.values()].filter(g => g.n >= 2).sort((a, b) => b.n - a.n || b.last.localeCompare(a.last));
  const recTbl = rec.length ? table([
    { t: 'Area', f: g => `<b>${e(supModName(g.mod))}</b><div class="sm muted">${e(g.type)}</div>` },
    { t: 'Times', num: 1, f: g => `<b>${g.n}</b>${g.n >= 3 ? ' ' + pill('Recurring', 'bad') : ' ' + pill('Repeated', 'warn')}` },
    { t: 'Still open', num: 1, f: g => g.open || '—' },
    { t: 'People', num: 1, f: g => g.people.size },
    { t: 'Main cause so far', f: g => { const c = [...g.causes.entries()].sort((a, b) => b[1] - a[1])[0]; return `<span class="sm">${c ? e(c[0]) : '<span class="muted">not yet analysed</span>'}</span>`; } },
    { t: 'Examples', f: g => `<span class="sm">${g.titles.slice(0, 3).map(x => e(x)).join('<br>')}</span>` },
    { t: 'Last raised', f: g => `<span class="sm">${fds(g.last.slice(0, 10))}</span>` },
  ], rec) : '<p class="muted sm">No area has had the same kind of issue twice in the last 90 days.</p>';
  /* weekly raised vs resolved, last 8 weeks */
  const wk = []; for (let i = 7; i >= 0; i--) { const a = since((i + 1) * 7), b = since(i * 7); wk.push([`${fds(a.slice(0, 10))}`, all.filter(t => t.at >= a && t.at < b).length, all.filter(t => t.resAt && t.resAt >= a && t.resAt < b).length]); }
  const wmax = Math.max(1, ...wk.map(w => Math.max(w[1], w[2])));
  const trend = `<div class="suptrend" role="img" aria-label="Issues raised and resolved per week">${wk.map(([l, r, s]) => `<div class="stw"><div class="stc">${r ? `<i class="r" style="height:${(r / wmax * 100).toFixed(0)}%" title="${r} raised"></i>` : ''}${s ? `<i class="s" style="height:${(s / wmax * 100).toFixed(0)}%" title="${s} resolved"></i>` : ''}</div><span class="sm muted">${e(l)}</span><span class="sm">${r} / ${s}</span></div>`).join('')}</div><div class="suplegend sm"><span><i class="r"></i>Raised</span><span><i class="s"></i>Resolved</span><span class="muted">week starting · raised / resolved</span></div>`;
  const byPerson = supCount(recent, t => t.by).slice(0, 8).map(([n, c]) => { const u = (S.users || []).find(x => x.name === n); const top = supCount(recent.filter(t => t.by === n), t => supModName(t.mod))[0]; return [n, c, `${u ? e(u.role) + ' · ' : ''}mostly ${e(top ? top[0] : '—')}`]; });
  return `<div class="kpis">${kpi('Raised (90 days)', recent.length, all.length + ' in total')}${kpi('Open now', open.length, old.length + ' older than 3 days · ' + all.filter(t => t.status === 'Waiting for you').length + ' waiting on the user', old.length ? 'warn' : '')}${kpi('Average time to resolve', solved.length ? avg.toFixed(1) + ' days' : '—', solved.length ? Math.round(fast / solved.length * 100) + '% within 2 days' : '')}${kpi('Reopened', reo, 'fix did not hold', reo ? 'warn' : '')}${kpi('Recurring areas', rec.filter(g => g.n >= 3).length, rec.length + ' repeated', rec.some(g => g.n >= 3) ? 'bad' : '')}</div>` +
    card('Recurring issues — same area, same kind of problem (last 90 days)', recTbl, '<span class="sm muted">3 or more = recurring; fix the cause, not each issue</span>', true) +
    `<div class="grid g2">${supBars('By kind of issue (90 days)', supCount(recent, t => t.type), recent.length)}${supBars('By area of the software (90 days)', supCount(recent, t => supModName(t.mod)), recent.length)}${supBars('By root cause (resolved issues)', supCount(all.filter(t => t.cause), t => t.cause), all.filter(t => t.cause).length, 'Many “Training / how-to” → plan a session or update the SOP; many “Data entry error” → add a check in that screen.')}${supBars('Who raises most (90 days)', byPerson, recent.length)}</div>` +
    card('Raised and resolved per week', trend);
}
V.support = () => {
  supInit(); const admin = supAdmin(); const me = supMe(); let tab = S.supTab || (admin ? 'all' : 'mine'); if (!admin) tab = 'mine';
  const mine = supSort(S.tickets.filter(t => me && t.uid === me.id)); const f = S.supF || 'active';
  const filt = list => f === 'active' ? list.filter(t => t.status !== 'Closed') : f === 'all' ? list : list.filter(t => t.status === f);
  const filters = `<div class="row" style="gap:6px;flex-wrap:wrap;margin:0 0 10px">${[['active', 'Not closed'], ...SUP_ST.map(s => [s, s]), ['all', 'All']].map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-act="supF" data-v="${e(k)}">${e(l)}</button>`).join('')}</div>`;
  let body = '';
  if (tab === 'mine') { const wait = mine.filter(t => t.status === 'Waiting for you').length, res = mine.filter(t => t.status === 'Resolved').length;
    body = `<div class="kpis">${kpi('My open issues', mine.filter(t => !['Resolved', 'Closed'].includes(t.status)).length, mine.length + ' raised in total')}${kpi('Waiting for my reply', wait, 'answer the question asked', wait ? 'bad' : '')}${kpi('Resolved — please confirm', res, 'close it, or reopen if not fixed', res ? 'warn' : '')}</div>` + card('My issues', filters + supTable(filt(mine), false), '<span class="sm muted">Only you and the administrator can see your issues</span>', true); }
  else if (tab === 'all') { const all = supSort(S.tickets); body = card('All issues', filters + supTable(filt(all), true), `<span class="sm muted">${all.filter(t => !['Resolved', 'Closed'].includes(t.status)).length} open · ${all.length} total</span>`, true); }
  else body = supAnalysis();
  const demoN = S.tickets.filter(t => /^ISS-DEMO-/.test(t.id)).length;
  const demoBar = admin && tab !== 'mine' ? `<div class="supdemo sm">${demoN ? `${demoN} sample issues are loaded for a demo; their people see them under My issues. <button class="btn sm" data-act="supDemo" data-v="off">Remove sample issues</button>` : `No issues yet? To show the team how this works, <button class="btn sm" data-act="supDemo" data-v="on">Load sample issues</button>. They can be removed in one click.`}</div>` : '';
  return head('Support & issues', admin ? 'Every issue raised by the team, its status and resolution, and the analysis of what keeps recurring.' : 'Report a bug or ask for help. You will see the progress and the answer here.', `<button class="btn pri" data-act="supNew">+ Raise an issue</button>`) + demoBar +
    (admin ? tabsHtml(tab, [['all', 'All issues'], ['analysis', 'Analysis'], ['mine', 'My issues']], 'supTab') : '') + body;
};
/* ---------- images (screenshots, site photos) ----------
   Company server: uploaded to the database; only the person who raised the issue and the administrator can open them.
   This browser only (offline copy): kept in this browser's file store. */
const SUP_IMG = { pend: [], max: 6 };
const supSrv = () => typeof SYNC !== 'undefined' && SYNC.mode === 'server';
const supImgField = () => `<div class="f w"><label for="sup-img">Images — screenshots or photos (optional)</label><input type="file" id="sup-img" accept="image/png,image/jpeg,image/webp,image/gif" multiple><div class="supthumbs" id="sup-prev" aria-live="polite"></div><span class="hint">Up to ${SUP_IMG.max} images. Large photos are made smaller before upload. You can also paste a screenshot with Ctrl+V.</span></div>`;
const supRand = n => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'; const a = new Uint8Array(n); try { crypto.getRandomValues(a); } catch (x) { a.forEach((v, i) => a[i] = Math.random() * 256); } return [...a].map(b => c[b % c.length]).join(''); };
async function supShrink(file) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error(`${file.name || 'This file'} is not a JPG, PNG, WebP or GIF image.`);
  if (file.type === 'image/gif') { if (file.size > 3e6) throw new Error('GIF images must be under 3 MB.'); return file; }
  const url = URL.createObjectURL(file); try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(`${file.name || 'The image'} could not be read.`)); i.src = url; });
    const max = 1600, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); if (k === 1 && file.size <= 700e3) return file;
    const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k); const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    const out = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.82)); if (!out) return file; const b = out.size < file.size ? out : file; if (b.size > 3e6) throw new Error('This image is still larger than 3 MB after making it smaller.'); return b;
  } finally { URL.revokeObjectURL(url); }
}
function supPrev() { const el = document.getElementById('sup-prev'); if (!el) return; el.innerHTML = SUP_IMG.pend.map((p, i) => `<span class="supth"><img src="${p.url}" alt="${e(p.name)}"><button type="button" class="x" data-act="supImgRm" data-i="${i}" aria-label="Remove ${e(p.name)}">×</button><small>${Math.max(1, Math.round(p.blob.size / 1024))} KB</small></span>`).join('') + (SUP_IMG.busy ? '<span class="sm muted">Preparing…</span>' : ''); }
async function supAddFiles(files) {
  for (const f of files) { if (SUP_IMG.pend.length >= SUP_IMG.max) { toast(`Up to ${SUP_IMG.max} images at a time`); break; } SUP_IMG.busy = true; supPrev();
    try { const b = await supShrink(f); const nm = (f.name && f.name !== 'image.png' ? f.name : 'screenshot-' + supStamp().replace(/[: ]/g, '-')).replace(/\.(png|webp|jpe?g|gif)$/i, '') + (b.type === 'image/jpeg' ? '.jpg' : b.type === 'image/png' ? '.png' : b.type === 'image/gif' ? '.gif' : '.webp'); SUP_IMG.pend.push({ blob: b, name: nm.slice(0, 120), type: b.type, url: URL.createObjectURL(b) }); } catch (x) { toast(x.message); } }
  SUP_IMG.busy = false; supPrev();
}
const supImgReset = () => { SUP_IMG.pend.forEach(p => URL.revokeObjectURL(p.url)); SUP_IMG.pend = []; SUP_IMG.busy = false; };
document.addEventListener('change', ev => { if (ev.target && ev.target.id === 'sup-img') { const fl = [...ev.target.files]; ev.target.value = ''; supAddFiles(fl); } });
document.addEventListener('paste', ev => { if (!document.getElementById('sup-img')) return; const fl = [...((ev.clipboardData && ev.clipboardData.items) || [])].filter(i => i.kind === 'file' && /^image\//.test(i.type)).map(i => i.getAsFile()).filter(Boolean); if (fl.length) { ev.preventDefault(); supAddFiles(fl); } });
const b64of = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
/* uploads the pending images; returns the references to keep on the issue */
async function supUpload(ticketId, who) {
  const out = []; const at = supStamp();
  for (const p of SUP_IMG.pend) {
    if (supSrv()) { const r = await api('/att', { ticket: ticketId, name: p.name, type: p.type, data: await b64of(p.blob) }); out.push({ id: r.id, name: r.name, type: r.type, size: r.size, by: who, at }); }
    else { const id = 'L' + supRand(23); try { await blobPut('sup|' + id, p.blob); } catch (x) { throw new Error('This browser could not store the image.'); } out.push({ id, name: p.name, type: p.type, size: p.blob.size, by: who, at }); }
  }
  return out;
}
/* runs a save that needs uploads: keeps the form open and the button disabled until done */
function supBusySubmit(work) { const btn = document.querySelector('.scrim .modal button[type=submit]'); if (btn) { btn.disabled = true; btn.dataset.l = btn.textContent; btn.textContent = SUP_IMG.pend.length ? 'Uploading images…' : 'Saving…'; }
  (async () => { try { await work(); supImgReset(); closeOv(); } catch (x) { toast((x && x.message) || 'Could not save — try again'); if (btn) { btn.disabled = false; btn.textContent = btn.dataset.l; } } })(); return false; }
const supThumbs = ids => ids && ids.length ? `<div class="supthumbs">${ids.map(a => { const id = typeof a === 'string' ? a : a.id; const nm = typeof a === 'string' ? 'image' : a.name; return `<button type="button" class="supth" data-act="supImg" data-id="${e(id)}" title="${e(nm)}"><img data-supimg="${e(id)}" alt="${e(nm)}"></button>`; }).join('')}</div>` : '';
function supHydrate(root) { (root || document).querySelectorAll('img[data-supimg]').forEach(async img => { if (img.getAttribute('src')) return; const id = img.dataset.supimg;
  if (/^L/.test(id) || !supSrv()) { let b = null; try { b = await blobGet('sup|' + id); } catch (x) { b = null; } if (b) img.src = URL.createObjectURL(b); else { img.closest('.supth') && img.closest('.supth').classList.add('gone'); img.alt = 'Not stored in this browser'; } }
  else { img.src = '/api/att/' + encodeURIComponent(id); img.onerror = () => { const t = img.closest('.supth'); if (t) t.classList.add('gone'); img.alt = 'Image not available'; }; } }); }
/* ---------- detail drawer ---------- */
function supDrawer(id) {
  const t = S.tickets.find(x => x.id === id); if (!t) return; const admin = supAdmin(); const me = supMe(); const own = me && t.uid === me.id;
  const acts = [];
  if (admin) acts.push(`<button class="btn pri" data-act="supUpd" data-id="${e(t.id)}">Update status & reply</button>`);
  if (own && t.status === 'Resolved') acts.push(`<button class="btn pri" data-act="supUser" data-v="confirm" data-id="${e(t.id)}">Fixed — close it</button><button class="btn" data-act="supUser" data-v="reopen" data-id="${e(t.id)}">Not fixed — reopen</button>`);
  if (own && t.status === 'Open') acts.push(`<button class="btn" data-act="supEdit" data-id="${e(t.id)}">Edit</button>`);
  if (t.status !== 'Closed') acts.push(`<button class="btn" data-act="supCmt" data-id="${e(t.id)}">${own && t.status === 'Waiting for you' ? 'Reply' : 'Add a comment'}</button>`);
  if (own && !['Resolved', 'Closed'].includes(t.status)) acts.push(`<button class="btn" data-act="supUser" data-v="withdraw" data-id="${e(t.id)}">Withdraw</button>`);
  drawer(`${e(t.id)} · ${e(t.title)}`, `<div class="row" style="gap:6px;flex-wrap:wrap">${supStatus(t)}${pill(t.pri, SUP_PTONE[t.pri])}${pill(t.type, 'info')}</div>
    <div class="kv2"><span>Area</span><b>${e(supModName(t.mod))}</b>${t.pid && P(t.pid) ? `<span>Project</span><span>${e(P(t.pid).code)} · ${e(P(t.pid).short)}</span>` : ''}<span>Raised by</span><span>${e(t.by)} · ${e(t.role)} · ${e(t.at)}</span>${t.asg ? `<span>Handled by</span><span>${e(t.asg)}</span>` : ''}${t.cause ? `<span>Root cause</span><span>${e(t.cause)}</span>` : ''}</div>
    <h4 style="margin:14px 0 4px">What happened</h4><p class="supdesc">${e(t.desc || '—')}</p>${t.steps ? `<h4 style="margin:10px 0 4px">Steps to repeat it</h4><p class="supdesc">${e(t.steps)}</p>` : ''}
    ${(t.att || []).length ? `<h4 style="margin:12px 0 4px">Images (${t.att.length})</h4>${supThumbs(t.att)}` : ''}
    ${t.res ? `<div class="supres"><b>Resolution</b><p>${e(t.res)}</p></div>` : ''}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:14px 0">${acts.join('')}</div>
    <h4 style="margin:6px 0">History</h4><ol class="supthread">${(t.log || []).slice().reverse().map(l => `<li class="${l.k === 's' ? 'st' : 'cm'}"><div class="sm muted">${e(l.at)} · ${e(l.who)}</div><div>${e(l.t)}</div>${supThumbs(l.a)}</li>`).join('')}</ol>`);
  supHydrate(document.querySelector('.drawer'));
}
function supPush(t, who, text, kind, att) { t.log = t.log || []; const at = supStamp(); const l = { at, who, t: text, k: kind }; if (att && att.length) { l.a = att.map(a => a.id); t.att = (t.att || []).concat(att); } t.log.push(l); t.upd = at; }
function supSetStatus(t, st, who) { if (t.status === st) return; t.status = st; supPush(t, who, 'Status: ' + st, 's'); if (st === 'Resolved') t.resAt = t.upd; if (st === 'Closed') t.closedAt = t.upd; if (st !== 'Resolved' && st !== 'Closed') { delete t.closedAt; } }
const supModOpts = () => [['other', 'Whole app / other'], ...MOD_ALL().filter(k => k !== 'support' && canSee(k)).map(k => [k, TITLES[k] || k])];
function supForm(t) {
  const area = t.mod || ((location.hash || '').slice(1).split('/')[0].replace(/^project-.*/, 'projects')) || 'other';
  return fields([{ k: 'title', l: 'Short title', v: t.title || '', req: 1, w: 1, h: 'e.g. "DPR will not submit after adding photos"' }, { k: 'type', l: 'Kind of issue', type: 'select', o: SUP_TYPES, v: t.type || SUP_TYPES[0] }, { k: 'mod', l: 'Where in the software', type: 'select', o: supModOpts(), v: supModOpts().some(o => o[0] === area) ? area : 'other' }, { k: 'pri', l: 'How urgent', type: 'select', o: SUP_PRI, v: t.pri || 'Medium' }, { k: 'pid', l: 'Project (if it is about one)', type: 'select', o: [['', '— not about one project —'], ...projs().map(p => [p.id, p.code + ' · ' + p.short])], v: t.pid || '' }, { k: 'desc', l: 'What happened, and what did you expect?', type: 'textarea', v: t.desc || '', req: 1, w: 1 }, { k: 'steps', l: 'Steps to repeat it (optional)', type: 'textarea', v: t.steps || '', w: 1, h: 'e.g. 1. Open Daily site diary  2. Add 3 photos  3. Press Submit' }]);
}
Object.assign(ACT15, {
  supDemo: d => { if (!supAdmin()) return; if (d.v === 'on') { supInit(true); toast('Sample issues loaded'); } else { const n = S.tickets.length; S.tickets = S.tickets.filter(t => !/^ISS-DEMO-/.test(t.id)); toast((n - S.tickets.length) + ' sample issues removed'); } save(); rerender(); },
  supTab: d => { S.supTab = d.v; save(); rerender(); },
  supImgRm: d => { const p = SUP_IMG.pend.splice(+d.i, 1)[0]; if (p) URL.revokeObjectURL(p.url); supPrev(); },
  supImg: d => { const src = (document.querySelector(`img[data-supimg="${CSS.escape(d.id)}"]`) || {}).src; if (!src) { toast('This image is not available'); return; } const lb = document.createElement('div'); lb.className = 'suplb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-label', 'Image'); lb.innerHTML = `<img src="${src}" alt=""><button type="button" class="btn">Close</button>`; const close = () => { lb.remove(); document.removeEventListener('keydown', esc, true); }; const esc = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } }; lb.addEventListener('click', close); document.addEventListener('keydown', esc, true); document.body.appendChild(lb); lb.querySelector('button').focus(); },
  supF: d => { S.supF = d.v; save(); rerender(); },
  supOpen: d => supDrawer(d.id),
  supNew: () => { supInit(); const me = supMe(); if (!me) { toast('Sign in first'); return; } const page = location.hash || '#dashboard';
    supImgReset(); modal('Raise an issue', `<p class="sm" style="margin:0 0 10px">Only you and the administrator will see this issue. You will be able to follow its progress under Support & issues.</p>` + supForm({}) + supImgField(), f => {
      if (!f.title.trim() || !f.desc.trim()) { toast('Give a short title and say what happened'); return false; } if (SUP_IMG.busy) { toast('Wait — the images are still being prepared'); return false; }
      const id = supId(); return supBusySubmit(async () => { const att = await supUpload(id, me.name);
      const at = supStamp(); const t = { id, uid: me.id, by: me.name, role: me.role, ent: S.ent || (me.ents || [])[0] || '', pid: f.pid || null, mod: f.mod, type: f.type, pri: f.pri, title: f.title.trim().slice(0, 160), desc: f.desc.trim().slice(0, 4000), steps: (f.steps || '').trim().slice(0, 4000), page: page.slice(0, 80), at, upd: at, status: 'Open', asg: '', cause: '', res: '', reopen: 0, att, log: [{ at, who: me.name, t: 'Raised the issue', k: 's' }] }; if (att.length) t.log[0].a = att.map(a => a.id);
      S.tickets.unshift(t); save(); toast(`Issue ${t.id} raised`); location.hash = '#support'; rerender(); setTimeout(() => supDrawer(t.id), 120); }); }, 'Raise issue'); },
  supEdit: d => { const t = S.tickets.find(x => x.id === d.id); if (!t || t.status !== 'Open') return; modal('Edit issue ' + e(t.id), supForm(t), f => { if (!f.title.trim() || !f.desc.trim()) { toast('Give a short title and say what happened'); return false; } Object.assign(t, { title: f.title.trim().slice(0, 160), type: f.type, mod: f.mod, pri: f.pri, pid: f.pid || null, desc: f.desc.trim().slice(0, 4000), steps: (f.steps || '').trim().slice(0, 4000) }); supPush(t, supMe().name, 'Edited the details', 's'); save(); toast('Saved'); rerender(); setTimeout(() => supDrawer(t.id), 50); }, 'Save'); },
  supCmt: d => { const t = S.tickets.find(x => x.id === d.id); if (!t) return; const me = supMe(); const own = me && t.uid === me.id;
    supImgReset(); modal((own && t.status === 'Waiting for you' ? 'Reply on ' : 'Comment on ') + e(t.id), fields([{ k: 'c', l: 'Message', type: 'textarea', req: 1, w: 1 }]) + supImgField(), f => { if (!f.c.trim()) return false; if (SUP_IMG.busy) { toast('Wait — the images are still being prepared'); return false; }
      return supBusySubmit(async () => { const att = await supUpload(t.id, me.name); supPush(t, me.name, f.c.trim().slice(0, 2000), 'c', att); if (own && t.status === 'Waiting for you') supSetStatus(t, 'Open', me.name); save(); toast('Added'); rerender(); setTimeout(() => supDrawer(t.id), 120); }); }, 'Add'); },
  supUser: d => { const t = S.tickets.find(x => x.id === d.id); const me = supMe(); if (!t || !me || t.uid !== me.id) return;
    if (d.v === 'confirm') { supSetStatus(t, 'Closed', me.name); toast('Thanks — issue closed'); }
    else if (d.v === 'withdraw') { supPush(t, me.name, 'Withdrawn by the person who raised it', 'c'); supSetStatus(t, 'Closed', me.name); toast('Issue withdrawn'); }
    else if (d.v === 'reopen') { supImgReset(); modal('Reopen ' + e(t.id), fields([{ k: 'c', l: 'What is still not working?', type: 'textarea', req: 1, w: 1 }]) + supImgField(), f => { if (!f.c.trim()) return false; if (SUP_IMG.busy) { toast('Wait — the images are still being prepared'); return false; }
      return supBusySubmit(async () => { const att = await supUpload(t.id, me.name); t.reopen = (t.reopen || 0) + 1; supPush(t, me.name, f.c.trim().slice(0, 2000), 'c', att); supSetStatus(t, 'Open', me.name); save(); toast('Reopened'); rerender(); setTimeout(() => supDrawer(t.id), 120); }); }, 'Reopen'); return; }
    save(); rerender(); setTimeout(() => supDrawer(t.id), 50); },
  supUpd: d => { const t = S.tickets.find(x => x.id === d.id); if (!t || !supAdmin()) return; const me = supMe();
    const handlers = [...new Set(['', me.name, ...(S.users || []).filter(u => u.active && (u.role === 'MD' || modsOf(u).includes('masters'))).map(u => u.name), t.asg].filter(x => x !== undefined))];
    supImgReset(); modal('Update ' + e(t.id), `<p class="sm" style="margin:0 0 8px"><b>${e(t.title)}</b> — raised by ${e(t.by)}</p>` + fields([{ k: 'status', l: 'Status', type: 'select', o: SUP_ST, v: t.status }, { k: 'pri', l: 'Priority', type: 'select', o: SUP_PRI, v: t.pri }, { k: 'asg', l: 'Handled by', type: 'select', o: handlers.map(h => [h, h || '— nobody yet —']), v: t.asg || '' }, { k: 'cause', l: 'Root cause (needed to resolve)', type: 'select', o: [['', '— not known yet —'], ...SUP_CAUSE.map(c => [c, c])], v: t.cause || '' }, { k: 'res', l: 'Resolution — what was done (needed to resolve)', type: 'textarea', v: t.res || '', w: 1 }, { k: 'msg', l: 'Message to ' + (t.by || 'the user') + ' (optional)', type: 'textarea', w: 1, h: 'Choose “Waiting for you” when you need an answer from them.' }]) + supImgField(), f => {
      if (f.status === 'Resolved' && (!f.cause || !f.res.trim())) { toast('To resolve, choose the root cause and write what was done'); return false; }
      if (f.status === 'Waiting for you' && !f.msg.trim()) { toast('Write the question for the user'); return false; }
      if (SUP_IMG.busy) { toast('Wait — the images are still being prepared'); return false; }
      return supBusySubmit(async () => { const att = await supUpload(t.id, me.name);
      if (f.msg.trim() || att.length) supPush(t, me.name, f.msg.trim().slice(0, 2000) || 'Added ' + att.length + (att.length === 1 ? ' image' : ' images'), 'c', att);
      if (f.res.trim() && f.res.trim() !== t.res) { t.res = f.res.trim().slice(0, 2000); if (f.status === 'Resolved') supPush(t, me.name, 'Resolution: ' + t.res, 'c'); }
      if (f.pri !== t.pri) { supPush(t, me.name, 'Priority: ' + f.pri, 's'); t.pri = f.pri; } if ((f.asg || '') !== (t.asg || '')) { t.asg = f.asg; supPush(t, me.name, 'Handled by: ' + (f.asg || 'nobody'), 's'); }
      t.cause = f.cause || ''; supSetStatus(t, f.status, me.name); log(`${t.id} ${t.status}: ${t.title}`, t.pid, 'Support'); save(); toast('Updated'); rerender(); setTimeout(() => supDrawer(t.id), 120); }); }, 'Save'); },
});
/* everyone can raise issues, whatever modules they have */
canSee = (orig => k => k === 'support' ? true : orig(k))(canSee);
/* alerts: the administrator sees issues not attended to; each person sees issues waiting for them */
ALERT_HOOKS.push(add => { supInit(); const me = supMe(); if (!me) return;
  if (supAdmin()) { S.tickets.filter(t => t.status === 'Open' && (t.pri === 'Critical' || supDays(t.at) > 2)).forEach(t => add(t.pri === 'Critical' ? 'high' : 'medium', null, `${t.id} ${t.pri === 'Critical' ? 'critical issue' : 'not picked up for ' + supDays(t.at).toFixed(0) + ' days'} — ${t.title} (${t.by})`, 'Support: pick up every issue within 2 days; critical at once', 'MD', 'Support')); }
  S.tickets.filter(t => t.uid === me.id && (t.status === 'Waiting for you' || t.status === 'Resolved')).forEach(t => add('medium', null, `${t.id} ${t.status === 'Waiting for you' ? 'needs your reply' : 'resolved — please confirm or reopen'}: ${t.title}`, 'Support: reply or confirm so the issue can be closed', me.role, 'Support'));
});
docDrawer = (orig => c => c === 'Support' ? (location.hash = '#support') : orig(c))(docDrawer);
