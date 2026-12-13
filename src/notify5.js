/* ================= Notifications (owner's request, 5 Dec 2026) =================
   The bell in the top bar opens the notifications: approvals waiting for you, and the decision on every request you sent
   (approved or returned). Each one can be acted on from the notification itself — approve / return, view the DPR or its PDF,
   correct and resubmit a returned DPR, or open the record. Read marks stay on this device (S.ntfReadSel). */
const myName = () => PEOPLE[S.role] || (curUser() || {}).name || '';
const fromMe = a => { const n = myName(); const f = String(a.from || ''); return !!n && (f === n || f.startsWith(n + ' (') || a.fromUid === S.uid); };
function apHref(a) {
  const k = a.kind || '';
  if (ENQ_AP_KINDS.includes(k) && k !== 'rabill' && k !== 'baseline') { const q = S.enquiries.find(x => x.id === a.ref || x.quote === a.ref || (a.ref && String(a.ref).includes(x.id))); if (q) return '#enq-' + enqKey(q); return '#precon'; }
  if (k === 'rabill' || k === 'cbill' || k === 'qv' || k === 'baseline') return '#billing';
  if (k === 'indent' || k === 'cs' || k === 'vendor' || k === 'po' || k === 'grn' || k === 'npo' || k === 'mis') { S.procTab = k === 'mis' ? 'issue' : k === 'npo' ? 'grn' : S.procTab; return '#procurement'; }
  if (k === 'resched' || k === 'rebase') return '#wbs';
  if (k === 'cr') return '#changes';
  if (k === 'pour' || k === 'ncr' || k === 'ncrc') return '#quality';
  if (k === 'task') return '#tasks';
  if (k.startsWith('crm')) return '#sales';
  if (k === 'dpr') return '#diary';
  return a.pid ? '#project-' + String(a.pid).toLowerCase() : '#approvals';
}
function ntfList() {
  const ok = a => entOk(a.pid ? P(a.pid) : null); const lim = addDays(TODAY, -30); const out = [];
  S.approvals.filter(a => a.status === 'Pending' && approvalRole(a) === S.role && ok(a)).forEach(a => out.push({ key: a.id + '|P', a, at: apAt(a), mine: 0 }));
  S.approvals.filter(a => (a.status === 'Approved' || a.status === 'Returned') && fromMe(a) && ok(a) && String(a.decAt || '').slice(0, 10) >= lim).forEach(a => out.push({ key: a.id + '|' + a.status[0], a, at: a.decAt, mine: 1 }));
  NTF_HOOKS.forEach(h => { try { h(out); } catch (x) { console.error(x); } });
  return out.sort((x, y) => String(y.at || '') < String(x.at || '') ? -1 : 1);
}
const NTF_HOOKS = [];
const ntfRead = () => S.ntfReadSel || {};
const ntfUnread = () => { const r = ntfRead(); return ntfList().filter(n => !r[n.key]).length; };
function ntfMark(keys) { S.ntfReadSel = Object.assign({}, ntfRead()); keys.forEach(k => { S.ntfReadSel[k] = 1; }); const ks = Object.keys(S.ntfReadSel); if (ks.length > 600) ks.slice(0, ks.length - 600).forEach(k => delete S.ntfReadSel[k]); save(); }
/* buttons for one approval — used in notifications and on the Approvals page */
function apActs(a, where) {
  const b = []; const isD = a.kind === 'dpr' && S.dprs.some(x => x.id === a.ref);
  if (isD) b.push(`<button type="button" class="btn sm" data-act="ntfDpr" data-id="${e(a.ref)}">View DPR</button><button type="button" class="btn sm" data-act="dprPdf" data-id="${e(a.ref)}">⬇ PDF</button>`);
  else if (a.ntfAct) b.push(a.ntfAct);
  else b.push(`<button type="button" class="btn sm" data-act="ntfGo" data-id="${e(a.id)}">Open</button>`);
  if (where === 'ntf' && a.status === 'Pending' && approvalRole(a) === S.role) b.push(`<button type="button" class="btn sm good" data-act="ntfAp" data-id="${e(a.id)}">Approve</button><button type="button" class="btn sm bad" data-act="ntfRj" data-id="${e(a.id)}">Return</button>`);
  if (where === 'ntf' && a.status === 'Returned' && isD && fromMe(a)) { const d = S.dprs.find(x => x.id === a.ref); if (d && dprSt(d) === 'Returned') b.push(`<button type="button" class="btn sm pri" data-act="dprEdit" data-id="${e(d.id)}">Correct & resubmit</button>`); }
  return `<div class="row ntfacts" style="gap:6px;flex-wrap:wrap;margin-top:6px">${b.join('')}</div>`;
}
function ntfRow(n, rd) {
  const a = n.a; const st = a.status === 'Pending' ? pill('Waiting for you', 'warn') : a.status === 'Approved' ? pill('Approved', 'good') : pill('Returned', 'bad');
  const sub = a.status === 'Pending' ? `from ${e(a.from || '—')} · ${fdt(apAt(a))}${apAmt(a) ? ' · ' + inr(apAmt(a)) : ''}` : `${a.status === 'Approved' ? 'Approved' : 'Returned'} by ${e(a.by || approvalRole(a))} · ${fdt(a.decAt)}${a.remark ? ' — “' + e(a.remark) + '”' : ''}`;
  return `<div class="ntf${rd[n.key] ? '' : ' unread'}" data-key="${e(n.key)}"><div class="spread" style="align-items:flex-start;gap:8px"><div><b>${e(a.t)}</b><div class="sm muted">${a.pid ? e(pname(a.pid)) + ' · ' : ''}${sub}</div></div>${st}</div>${apActs(a, 'ntf')}</div>`;
}
function ntfDrawer() {
  const L = ntfList(); const rd = ntfRead(); const al = alerts().filter(x => x.sev === 'critical' || x.sev === 'high').length;
  const pend = L.filter(n => !n.mine), mine = L.filter(n => n.mine);
  drawer('Notifications', `<div class="stack">
    <div class="spread sm"><span>${L.length ? `${L.filter(n => !rd[n.key]).length} unread` : ''}</span><span class="row" style="gap:6px">${L.some(n => !rd[n.key]) ? '<button type="button" class="btn sm" data-act="ntfAll">Mark all read</button>' : ''}<a class="btn sm" href="#alerts" data-act="close">Alerts & escalations${al ? ' (' + al + ')' : ''}</a></span></div>
    <div class="code">WAITING FOR YOU — APPROVALS & ESCALATIONS (${pend.length})</div>${pend.map(n => ntfRow(n, rd)).join('') || '<div class="empty">Nothing waiting for you.</div>'}
    <div class="code">DECISIONS ON YOUR REQUESTS — LAST 30 DAYS (${mine.length})</div>${mine.map(n => ntfRow(n, rd)).join('') || '<div class="empty">No decisions yet.</div>'}
  </div>`);
}
function ntfBadge() { const t = document.getElementById('top'); if (!t) return; const n = ntfUnread(); t.querySelectorAll('[data-act="ntfOpen"]').forEach(b => { let c = b.querySelector('.tbc'); if (!n) { if (c) c.remove(); return; } if (!c) { c = document.createElement('span'); c.className = 'tbc'; b.appendChild(c); } c.textContent = n > 99 ? '99+' : n; b.setAttribute('aria-label', 'Notifications (' + n + ' unread)'); }); }
const ntfAp = (id, ok) => { const a = S.approvals.find(x => x.id === id); if (!a || a.status !== 'Pending') { toast('Already decided'); ntfDrawer(); return; } ntfMark([a.id + '|P']); closeOv();
  if (a.kind === 'dpr') { const x = S.dprs.find(y => y.id === a.ref); if (x) { dprDecideForm(x, ok); return; } }
  ACT[ok ? 'approve' : 'reject']({ id }); };
Object.assign(ACT15, {
  ntfOpen: () => ntfDrawer(),
  ntfAll: () => { ntfMark(ntfList().map(n => n.key)); ntfDrawer(); ntfBadge(); },
  ntfAp: d => ntfAp(d.id, true), ntfRj: d => ntfAp(d.id, false),
  ntfDpr: d => { const x = S.dprs.find(y => y.id === d.id); if (!x) return; S.approvals.filter(a => a.kind === 'dpr' && a.ref === x.id).forEach(a => ntfMark([a.id + '|P', a.id + '|' + (a.status || 'P')[0]])); drawer('DPR · ' + e(pname(x.pid)) + ' · ' + fd(x.date), dprBar(x) + dprSheet(x)); },
  ntfGo: d => { const a = S.approvals.find(x => x.id === d.id); if (!a) return; ntfMark([a.id + '|P', a.id + '|' + a.status[0]]); closeOv(); if (a.pid && P(a.pid)) S.pf = a.pid; location.hash = apHref(a); },
});
/* clicking anywhere on a notification marks it read */
document.addEventListener('click', ev => { const r = ev.target.closest && ev.target.closest('.ntf[data-key]'); if (r && r.classList.contains('unread')) { r.classList.remove('unread'); ntfMark([r.dataset.key]); ntfBadge(); } }, true);
