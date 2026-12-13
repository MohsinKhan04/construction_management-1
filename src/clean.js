/* ================= cleaner layout: tabbed project page, collapsible menu ================= */
const PTABS = [['overview', 'Overview'], ['schedule', 'Schedule'], ['wbs', 'WBS & tasks'], ['commercial', 'Contract & billing'], ['lifecycle', 'Lifecycle & SOP'], ['team', 'Team']];
function projSnapshot(p) {
  const d = S.dprs.filter(x => x.pid === p.id).slice(-1)[0];
  const tk = (S.tasks || []).filter(t => t.pid === p.id && t.status !== 'Done').sort((a, b) => String(a.due).localeCompare(String(b.due))).slice(0, 4);
  const ap = S.approvals.filter(a => a.pid === p.id && a.status === 'Pending');
  const ncr = (S.ncrs || []).filter(n => n.pid === p.id && !n.closed).length;
  const ph = !d ? 0 : (d.imgs || []).length || (+d.photos || 0);
  const row = (l, v, h) => `<div class="snap-r"><span>${l}</span><b>${v}</b>${h ? `<a class="lnk sm" href="${h}">open</a>` : ''}</div>`;
  return card('This week at a glance', `<div class="snap">
    ${row('Last DPR', d ? `${fds(d.date)} · ${d.lab.reduce((a, l) => a + (+l.pres || 0), 0)} workers · ${ph} photo${ph === 1 ? '' : 's'}` : 'None yet', '#diary')}
    ${row('Approvals waiting', ap.length ? ap.length + ' · ' + ap.map(a => a.id).slice(0, 3).join(', ') : 'None', ap.length ? '#approvals' : '')}
    ${row('Open NCRs', ncr || 'None', ncr ? '#quality' : '')}
    <div class="snap-t"><span class="code">NEXT TASKS</span>${tk.length ? tk.map(t => `<div class="spread sm"><span>${e(t.t || t.title || t.n || '')}</span><span class="${t.due < TODAY ? 'bad-t' : 'muted'}">${t.due ? fds(t.due) : ''}</span></div>`).join('') : '<div class="sm muted">No open tasks.</div>'}</div></div>`);
}
function projPage(p, P_) {
  S.pTab = S.pTab || {}; const tab = S.pTab[p.id] || 'overview';
  const esc = alerts().filter(a => a.pid === p.id).length; const late = (S.tasks || []).filter(t => t.pid === p.id && t.status !== 'Done' && t.due && t.due < TODAY).length;
  const badge = k => k === 'overview' && esc ? `<i>${esc}</i>` : k === 'wbs' && late ? `<i>${late}</i>` : '';
  const tabs = `<div class="ptabs" role="tablist">${PTABS.map(([k, t]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-act="pTab" data-pid="${p.id}" data-v="${k}">${t}${badge(k)}</button>`).join('')}</div>`;
  const body = tab === 'overview' ? P_.KP + P_.SS + `<div class="grid g2">${projSnapshot(p)}${P_.ESC}</div>`
    : tab === 'schedule' ? (P_.SC || card('Schedule', `<div class="empty">No activity schedule for this project yet — the WBS timeline is on <a href="#wbs" data-act="pfTo" data-pid="${p.id}">Project WBS</a>.</div>`))
    : tab === 'wbs' ? projWbsCard(p) + projTaskCard(p)
    : tab === 'commercial' ? projContractCard(p) || card('Contract', '<div class="empty">No contract linked to this project.</div>')
    : tab === 'lifecycle' ? P_.LC
    : raciTeamCard(p);
  return P_.H + tabs + `<div class="ptab-body">${body}</div>`;
}
const ACT15 = {
  pTab: d => { S.pTab = S.pTab || {}; S.pTab[d.pid] = d.v; rerender(); const w = document.getElementById('work'); if (w) w.scrollTop = 0; },
  navg: d => { S.navG = S.navG || {}; const ng = document.querySelector(`.ng h6[data-g="${d.g}"]`).parentElement; const on = !ng.classList.contains('open'); S.navG[d.g] = on; /* usability review: open or close the group in place — no redraw, nothing moves under the cursor */ ng.classList.toggle('open', on); const h6 = ng.querySelector('h6'); if (h6) h6.setAttribute('aria-expanded', on); save(); }, // opening a menu group keeps the slide-out menu open
  pfTo: d => { S.pf = d.pid; },
};

/* BOQ vs drawing check: one section at a time, with a summary bar to switch between them */
const CHK_SECS = [['items', 'BOQ items vs drawings'], ['takeoff', 'Trade take-off']];
const _enqTabBodyC = enqTabBody;
enqTabBody = function (q, tab, lock) {
  if (tab !== 'check' || !q.items.length) return _enqTabBodyC(q, tab, lock);
  const k = enqKey(q); S.chkSub = S.chkSub || {}; const sub = S.chkSub[k] === 'takeoff' ? 'takeoff' : 'items';
  if (q.id === 'ENQ/26-27/037') seedTko(q); q.tko = q.tko || [];
  const exc = q.items.filter(i => !/OK|Pending/.test(i.chk)).length, pend = q.items.filter(i => i.chk === 'Pending').length;
  const tMiss = q.tko.filter(x => tkStatus(q, x)[0] === 'Missing in BOQ').length, tMm = q.tko.filter(x => tkStatus(q, x)[0] === 'Qty mismatch').length; const tAdd = q.tko.filter(x => tkStatus(q, x)[0] === 'Added to BOQ as missing').length;
  const r = q.ai && q.ai.res; const aiN = r ? (r.items || []).filter(x => x.status && x.status !== 'OK').length + (r.missing || []).length : null;
  const info = {
    items: [`${q.items.length} items`, pend ? `${pend} to check` : exc ? `${exc} exception${exc > 1 ? 's' : ''}` : 'all checked', pend || exc ? 'warn' : 'good'],
    takeoff: [`${q.tko.length} line${q.tko.length === 1 ? '' : 's'}`, tMiss ? `${tMiss} missing in BOQ` : tMm ? `${tMm} mismatch` : tAdd ? `${tAdd} added to BOQ as missing` : q.tko.length ? 'all match' : 'plumbing · painting · electrical · windows', tMiss || tMm || tAdd ? 'warn' : q.tko.length ? 'good' : ''],
    ai: [r ? 'checked ' + fds(q.ai.at.slice(0, 10)) : 'not run yet', r ? (aiN ? `${aiN} finding${aiN > 1 ? 's' : ''}` : 'no discrepancies') : 'reads the drawings', r ? (aiN ? 'warn' : 'good') : ''],
  };
  const nav = `<div class="secnav" role="tablist" aria-label="Sections of the BOQ check">${CHK_SECS.map(([s, t], i) => `<button role="tab" aria-selected="${sub === s}" class="${sub === s ? 'on' : ''}" data-act="chkSub" data-k="${k}" data-v="${s}"><span class="sn">${i + 1}</span><span class="st"><b>${t}</b><small>${info[s][0]} · <em class="${info[s][2]}">${info[s][1]}</em></small></span></button>`).join('')}</div>`;
  const tLock = q.stg >= 4 || !!q.boqFinal;
  const body = sub === 'takeoff' ? tkoCard(q, tLock) : _enqTabBodyOrig(q, 'check', lock);
  const hint = sub === 'items' ? '' : `<div class="sm muted" style="margin:-6px 0 12px">Use “Apply take-off to BOQ check” to send these quantities to section 1.</div>`;
  return (q.stg >= 2 ? boqSignoff(q) : '') + nav + hint + body;
};
ACT15.chkSub = d => { S.chkSub = S.chkSub || {}; S.chkSub[d.k] = d.v; rerender(); };

/* raise a client query straight from a BOQ check row (or a take-off line) */
function qText(q, i) {
  const u = i.unit || ''; const ref = i.drg ? ' (drawing ' + i.drg + ')' : '';
  return i.chk === 'Qty mismatch' ? `Item ${i.no} – ${i.desc}: BOQ shows ${i.qty} ${u}, the drawings${ref} give ${i.drgQty ?? '?'} ${u}. Please confirm the quantity to be quoted.`
    : i.chk === 'Missing in BOQ' ? `${i.desc}: shown in the drawings${ref}${i.drgQty ? ' (' + i.drgQty + ' ' + u + ')' : ''} but not in the BOQ. Please confirm whether it is in our scope and the quantity to be quoted.`
    : i.chk === 'Not in drawing' ? `Item ${i.no} – ${i.desc}: we could not find this in the drawings received. Please share the drawing / location, or confirm it can be deleted.`
    : `Item ${i.no} – ${i.desc}: please clarify the specification / quantity (${i.qty} ${u}).`;
}
const qOf = (q, no) => q.queries.find(x => x.item === no);
function qBtn(q, i, lock) {
  const k = enqKey(q); const ex = qOf(q, i.no);
  if (ex) return `<button class="btn sm" data-act="qGo" data-k="${k}">${e(ex.id)} · ${e(ex.status)} →</button>`;
  if (lock) return '';
  const need = !/OK|Pending/.test(i.chk);
  return `<button class="btn sm ${need ? 'pri' : ''}" data-act="qRaise" data-k="${k}" data-i="${q.items.indexOf(i)}">Raise query</button>`;
}
function qBtnT(q, x, lock) {
  const k = enqKey(q); const it = tkItem(q, x); const ex = it && qOf(q, it.no);
  if (ex) return `<button class="btn sm" data-act="qGo" data-k="${k}">${e(ex.id)} · ${e(ex.status)} →</button>`;
  return lock ? '' : `<button class="btn sm pri" data-act="qRaiseT" data-k="${k}" data-id="${x.id}">Raise query</button>`;
}
function qModal(q, item, text, after) {
  const k = enqKey(q);
  modal('Raise client query · item ' + e(item), rule('The query goes to the <b>Client queries & mail</b> tab, where all open queries are sent to the client in one mail.') + fields([{ k: 'item', l: 'BOQ item no.', v: item }, { k: 'q', l: 'Query', type: 'textarea', v: text, req: 1, w: 1 }]),
    f => { const id = 'Q' + (q.queries.length + 1); q.queries.push({ id, item: f.item, q: f.q, status: 'Open', raised: TODAY + ' ' + nowHM() }); if (after) after(id); if (q.stg === 2) q.stg = 3; elog(q, `Query ${id} raised on item ${f.item}`); S.enqTab = S.enqTab || {}; S.enqTab[k] = 'queries'; toast(id + ' added — review and send the mail to the client'); }, 'Raise query & open queries');
}
Object.assign(ACT15, {
  qGo: d => { S.enqTab = S.enqTab || {}; S.enqTab[d.k] = 'queries'; rerender(); },
  qRaise: d => { const q = enqByKey(d.k); const i = q.items[+d.i]; qModal(q, i.no, qText(q, i)); },
  qRaiseT: d => {
    const q = enqByKey(d.k); const x = q.tko.find(y => y.id === d.id); const s = tkStatus(q, x); const it = s[4];
    const txt = s[0] === 'Qty mismatch' && it ? `Item ${it.no} – ${it.desc}: BOQ shows ${it.qty} ${it.unit}, our take-off from the drawings${x.drg ? ' (' + x.drg + ')' : ''} gives ${s[3]} ${x.unit}. Please confirm the quantity to be quoted.`
      : `${x.trade}: ${x.desc}${x.loc ? ' at ' + x.loc : ''} — ${tkQty(x)} ${x.unit} as per drawing ${x.drg || ''}, not found in the BOQ. Please confirm whether it is in our scope.`;
    qModal(q, it ? it.no : x.trade + ' – ' + x.desc.slice(0, 30), txt);
  },
});
