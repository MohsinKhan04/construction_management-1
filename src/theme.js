/* ================= appearance: Professional (ERP) by default, previous colourful look optional ================= */
const THEME_KEY = 'pm-look';
function lookGet() { let v = 'mod'; try { v = localStorage.getItem(THEME_KEY) || 'mod'; } catch (x) { /* default */ } return ['mod', 'erp', 'classic'].includes(v) ? v : 'mod'; }
function lookSet(v) { try { localStorage.setItem(THEME_KEY, v); } catch (x) { /* per-browser preference only */ } lookApply(v); }
// Modern (owner's sample, 6 Dec 2026) is the default; it builds on the Professional look (body.erp) and adds body.mod. Each look keeps its own colour scheme.
function lookApply(v) { document.body.classList.toggle('erp', v === 'erp' || v === 'mod'); document.body.classList.toggle('mod', v === 'mod'); try { palApply(palGet()); mpalApply(mpalGet()); } catch (x) { /* colour schemes load just below */ } }
lookApply(lookGet());
/* colour scheme of the Professional look (owner, 6 Dec 2026: softer, eye-soothing colours; Warm stone by default). Per browser; dark mode follows the device. */
const PAL_KEY = 'pm-palette', PALS = [['stone', 'Warm stone', '#F2EEE8', '#3E5F7D'], ['sage', 'Sage green', '#EDF1EE', '#2F6D58'], ['teal', 'Calm teal', '#EAF2F3', '#18727C'], ['indigo', 'Soft indigo', '#EFF0F6', '#4655A6'], ['blue', 'Professional blue', '#EEF1F4', '#2459A8']];
function palGet() { let v = 'stone'; try { v = localStorage.getItem(PAL_KEY) || 'stone'; } catch (x) { /* default */ } return PALS.some(p => p[0] === v) ? v : 'stone'; }
function palApply(v) { const on = lookGet() === 'erp'; PALS.forEach(p => document.body.classList.toggle('pal-' + p[0], on && p[0] === v)); }
function palSet(v) { try { localStorage.setItem(PAL_KEY, v); } catch (x) { /* per-browser preference only */ } palApply(v); }
palApply(palGet());
/* colour scheme of the Modern look (owner, 6 Dec 2026: keep colour options). Own key, so a Professional choice does not carry over; Terracotta (the sample) by default; light mode only, like Professional. */
const MPAL_KEY = 'pm-palette-mod', MPALS = [['terra', 'Terracotta', '#F6F1EA', '#D0612D'], ['stone', 'Warm stone', '#F4F1EC', '#3E5F7D'], ['sage', 'Sage green', '#EFF3F0', '#2F6D58'], ['teal', 'Calm teal', '#EDF4F5', '#18727C'], ['indigo', 'Soft indigo', '#F1F2F8', '#4655A6'], ['blue', 'Professional blue', '#F0F3F7', '#2459A8'], ['navy', 'Midnight navy', '#F4F6F9', '#0F172A']];
function mpalGet() { let v = 'terra'; try { v = localStorage.getItem(MPAL_KEY) || 'terra'; } catch (x) { /* default */ } return MPALS.some(p => p[0] === v) ? v : 'terra'; }
function mpalApply(v) { const on = lookGet() === 'mod'; MPALS.forEach(p => document.body.classList.toggle('mpal-' + p[0], on && p[0] === v && p[0] !== 'terra')); }
function mpalSet(v) { try { localStorage.setItem(MPAL_KEY, v); } catch (x) { /* per-browser preference only */ } mpalApply(v); }
mpalApply(mpalGet());
/* light or dark (owner, 6 Dec 2026): follow the device (default), or always light / always dark. Per browser; all looks. The styles read <html data-theme>. */
const MODE_KEY = 'pm-theme', MODES = [['auto', 'Follow device'], ['light', 'Light'], ['dark', 'Dark']];
function modeGet() { let v = 'auto'; try { v = localStorage.getItem(MODE_KEY) || 'auto'; } catch (x) { /* default */ } return MODES.some(m => m[0] === v) ? v : 'auto'; }
function modeApply(v) { const r = document.documentElement; if (v === 'light' || v === 'dark') r.dataset.theme = v; else if (r.dataset.theme && r.dataset.pmTheme) delete r.dataset.theme; if (v === 'light' || v === 'dark') r.dataset.pmTheme = '1'; else delete r.dataset.pmTheme; }
function modeSet(v) { try { localStorage.setItem(MODE_KEY, v); } catch (x) { /* per-browser preference only */ } modeApply(v); }
modeApply(modeGet());
const palPick = (list, cur, act, def) => `<div class="sm" style="margin:14px 0 6px;font-weight:600">Colour scheme</div><div class="row" style="gap:8px;flex-wrap:wrap">${list.map(([k, t, bg, ac]) => `<button type="button" class="btn ${cur === k ? 'pri' : ''}" data-act="${act}" data-v="${k}"><span aria-hidden="true" style="display:inline-block;width:22px;height:14px;border-radius:3px;border:1px solid rgba(0,0,0,.18);background:linear-gradient(90deg,${bg} 50%,${ac} 50%)"></span>${t}${k === def ? ' (default)' : ''}</button>`).join('')}</div>`;
const _vSettingsLook = V.settings;
V.settings = () => _vSettingsLook() + card('Appearance', `<div class="row" style="gap:8px;flex-wrap:wrap">${[['mod', 'Modern'], ['erp', 'Professional (ERP)'], ['classic', 'Colourful']].map(([k, t]) => `<button class="btn ${lookGet() === k ? 'pri' : ''}" data-act="lookSet" data-v="${k}">${t}</button>`).join('')}</div><div class="sm" style="margin:14px 0 6px;font-weight:600">Light or dark</div><div class="row" style="gap:8px;flex-wrap:wrap">${MODES.map(([k, t]) => `<button type="button" class="btn ${modeGet() === k ? 'pri' : ''}" data-act="modeSet" data-v="${k}">${k === 'dark' ? '☾ ' : k === 'light' ? '☀ ' : ''}${t}${k === 'auto' ? ' (default)' : ''}</button>`).join('')}</div>${lookGet() === 'erp' ? palPick(PALS, palGet(), 'palSet', 'stone') : lookGet() === 'mod' ? palPick(MPALS, mpalGet(), 'mpalSet', 'terra') : ''}<p class="sm muted" style="margin:8px 0 0">Status colours — red, amber and green tiles, pills, alerts and counts — stay the same in every look and scheme. Colour schemes apply in light mode; dark mode has its own colours. Saved for this browser.</p>`);
Object.assign(ACT15, { lookSet: d => { lookSet(d.v); rerender(); }, palSet: d => { palSet(d.v); rerender(); }, mpalSet: d => { mpalSet(d.v); rerender(); }, modeSet: d => { modeSet(d.v); rerender(); } });

/* ---------- ERP chrome: module icons, global search, help button, compact page headers ---------- */
const IC = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', check: 'M20 6L9 17l-5-5', bell: 'M18 16V11a6 6 0 0 0-12 0v5l-2 2h16zM10 21h4', clock: 'M12 7v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z',
  folder: 'M3 6h6l2 2h10v11H3z', clip: 'M9 4h6v3H9zM6 6h12v15H6zM9 11h6M9 15h6', calc: 'M6 3h12v18H6zM9 7h6M9 11h1M12 11h1M15 11h0M9 15h1M12 15h1M15 15v3', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', tree: 'M12 4v4M6 12h12M6 12v4M18 12v4M12 8v4M4 16h4v4H4zM16 16h4v4h-4zM10 2h4v4h-4z',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', users: 'M16 20v-2a4 4 0 0 0-8 0v2M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM20 20v-2a3 3 0 0 0-3-3M4 20v-2a3 3 0 0 1 3-3', cal: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11', ruler: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2', helmet: 'M4 16h16v3H4zM6 16a6 6 0 0 1 12 0M12 6v4', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', swap: 'M7 7h13l-3-3M17 17H4l3 3', truck: 'M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', cart: 'M3 4h2l2 11h11l2-8H6M9 20h.01M17 20h.01',
  rupee: 'M7 4h10M7 8h10M7 4c5 0 5 8 0 8l8 8', receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', key: 'M15 7a4 4 0 1 1-3.9 5H3v3h3v-2h3', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', sliders: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  doc: 'M7 3h7l5 5v13H7zM14 3v5h5', files: 'M8 3h7l4 4v11H8zM5 7v14h11', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .3-1.3-1.3.3-2-3-1-1 2h-2l-1-2-3 1 .3 2L6.4 7.3 4.4 7l-1 3 2 1v2l-2 1 1 3 2-.3 1.3 1.3-.3 2 3 1 1-2h2l1 2 3-1-.3-2 1.3-1.3 2 .3 1-3-2-1z', crane: 'M5 21V5h12M5 9l12-4M14 5v6M14 11a2 2 0 1 1-2 2M3 21h6', search: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM21 21l-5-5', help: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01', info: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM12 11v6M12 7h.01',
};
const NAV_IC = { support: 'help', dashboard: 'home', status: 'grid', approvals: 'check', alerts: 'bell', activity: 'clock', projects: 'folder', precon: 'clip', ratelib: 'calc', wbstemplates: 'layers', wbs: 'tree', tasks: 'list', raci: 'users', schedule: 'cal', diary: 'book', mb: 'ruler', labour: 'helmet', quality: 'star', safety: 'shield', changes: 'swap', equipment: 'crane', procurement: 'cart', cost: 'rupee', billing: 'receipt', sales: 'key', ledger: 'calc', handover: 'key', reports: 'chart', builder: 'sliders', sops: 'book', documents: 'doc', files: 'files', masters: 'users', settings: 'gear' };
const erpIc = (k, s = 16) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[k] || IC.doc}"/></svg>`;
function gsearch(q) { q = q.trim().toLowerCase(); if (q.length < 2) return []; const out = []; const add = (t, sub, href) => out.length < 12 && out.push({ t, sub, href });
  Object.entries(TITLES).filter(([k, t]) => canSee(k) && t.toLowerCase().includes(q)).forEach(([k, t]) => add(t, 'Module', '#' + k));
  projs().filter(p => (p.code + ' ' + p.name + ' ' + p.client).toLowerCase().includes(q)).forEach(p => add(p.code + ' ' + p.short, 'Project · ' + p.client, '#project-' + p.id.toLowerCase()));
  if (S.ent === 'EPC') S.enquiries.filter(x => (x.id + ' ' + x.client + ' ' + x.work).toLowerCase().includes(q)).forEach(x => add(x.client, 'Enquiry ' + x.id, '#enq-' + enqKey(x)));
  byP(S.pos).filter(x => (x.id + ' ' + x.vendor + ' ' + x.item).toLowerCase().includes(q)).slice(0, 4).forEach(x => add(x.id + ' ' + x.item, 'Purchase order · ' + x.vendor, '#procurement'));
  if (S.vendors) S.vendors.filter(v => v.name.toLowerCase().includes(q)).slice(0, 3).forEach(v => add(v.name, 'Vendor · ' + v.type, '#procurement'));
  byP(S.ncrs).filter(x => (x.id + ' ' + x.d).toLowerCase().includes(q)).slice(0, 3).forEach(x => add(x.id, 'NCR · ' + x.d, '#quality'));
  if (S.bookings && S.ent === 'INH') S.bookings.filter(b => bkSeen(b) && (b.cust + ' ' + b.unit).toLowerCase().includes(q)).slice(0, 4).forEach(b => add(b.cust + ' · ' + b.unit, 'Booking ' + b.id, '#sales'));
  return out; }
window.erpPost = () => {
  if (!document.body.classList.contains('erp')) return;
  document.querySelectorAll('#nav .ngi a').forEach(a => { if (a.querySelector('.ic')) return; const k = (a.getAttribute('href') || '').slice(1); a.insertAdjacentHTML('afterbegin', erpIc(NAV_IC[k] || 'doc')); });
  const top = document.getElementById('top'); if (top && !top.querySelector('.gs')) { const ctx = top.querySelector('.ctx'); const al = alerts().filter(a => a.sev === 'critical' || a.sev === 'high').length;
    ctx.insertAdjacentHTML('afterbegin', `<div class="gs"><span class="gsi">${erpIc('search', 15)}</span><input type="search" id="gsq" placeholder="Search projects, POs, vendors, modules" aria-label="Search" autocomplete="off"><div class="gsr" hidden></div></div>`);
    ctx.insertAdjacentHTML('beforeend', `<a class="tbi" href="#" data-act="ntfOpen" title="Notifications" aria-label="Notifications">${erpIc('bell', 18)}${ntfUnread() ? `<span class="tbc">${ntfUnread()}</span>` : ''}</a><button class="tbi" data-act="chatOpen" title="Help & assistant" aria-label="Help">${erpIc('help', 18)}</button>`);
    const lab = ctx.querySelector('label[for=userSel]'); if (lab) lab.remove(); }
  const ph = document.querySelector('#work .ph'); if (ph && !ph.querySelector('.phi')) { const p = ph.querySelector('p'); const h = ph.querySelector('h1'); const ey = ph.querySelector('.eyebrow');
    if (ey) ey.innerHTML = `<a href="#dashboard" aria-label="Dashboard" title="Dashboard">${erpIc('home', 13)}</a><span>/</span>${e(ey.textContent)}<span>/</span><b>${e(h ? h.textContent : '')}</b>`;
    if (p && h && p.textContent.length > 70) { p.classList.add('phd'); h.insertAdjacentHTML('beforeend', ` <button class="phi" data-act="phInfo" title="About this page" aria-label="About this page" aria-expanded="false">${erpIc('info', 16)}</button>`); } }
};
document.addEventListener('input', ev => { if (ev.target.id !== 'gsq') return; const r = ev.target.parentNode.querySelector('.gsr'); const L = gsearch(ev.target.value); r.hidden = !ev.target.value.trim(); r.innerHTML = L.length ? L.map((x, i) => `<a href="${x.href}" class="${i ? '' : 'on'}"><b>${e(x.t)}</b><small>${e(x.sub)}</small></a>`).join('') : '<div class="gsn">No matches</div>'; });
document.addEventListener('keydown', ev => { if (ev.target.id === 'gsq' && ev.key === 'Enter') { const a = ev.target.parentNode.querySelector('.gsr a'); if (a) location.hash = a.getAttribute('href'); } if (ev.key === '/' && document.body.classList.contains('erp') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { const g = document.getElementById('gsq'); if (g) { ev.preventDefault(); g.focus(); } } });
document.addEventListener('click', ev => { if (!ev.target.closest('.gs')) document.querySelectorAll('.gsr').forEach(r => r.hidden = true); });
Object.assign(ACT15, { phInfo: d => { const ph = document.querySelector('#work .ph'); const p = ph && ph.querySelector('p.phd'); if (!p) return; const on = p.classList.toggle('show'); const b = ph.querySelector('.phi'); if (b) b.setAttribute('aria-expanded', on); } });
