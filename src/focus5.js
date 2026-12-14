/* ================= Focused screens — pilot for the Site Engineer (owner's request, 6 Dec 2026) =================
   The owner: "each screen has a lot of information that is not used; the user focuses on the flow — what to do next".
   - A screen starts with "Waiting for you": only the items this person has to act on, each with its own button.
   - Figures, full registers and history stay on the page, folded under "More …" (opened once, it stays open for that
     person — screen-only key S.foldOpen).
   - Pilot role: Site Engineer — home (Today), Procurement & stores, Quality. Other roles see their screens as before.
   - Every form (all roles): a message about something missing or wrong stays at the top of the form until the next Submit,
     as a list; in the DPR each item jumps to its section. Before, it showed for 4 seconds in a box covering the form.
   - DPR form: completed WBS elements are hidden on every screen size ("Show n completed elements" brings them back). */
const FOCUS_ROLES = ['Site Engineer'];
const focusOn = () => FOCUS_ROLES.includes(S.role);
const focData = d => Object.entries(d || {}).map(([k, v]) => `data-${k}="${e(v)}"`).join(' ');
const focRow = it => `<div class="fw ${it.tone || ''}"><span class="fwdot" aria-hidden="true"></span><div class="fwt"><b>${it.t}</b>${it.s ? `<div class="sm muted">${it.s}</div>` : ''}</div>${it.btn ? `<button type="button" class="btn sm${it.pri ? ' pri' : ''}" data-act="${it.act}" ${focData(it.d)}>${e(it.btn)}</button>` : ''}</div>`;
function focWait(items, none, title) {
  const n = items.length, tone = items.some(x => x.tone === 'bad') ? 'bad' : 'warn';
  return card((title || 'Waiting for you') + (n ? ' ' + pill(String(n), tone) : ''), n ? `<div class="fwl">${items.map(focRow).join('')}</div>` : `<div class="empty">${none}</div>`, '', true);
}
const focFoldHtml = (key, title, inner) => `<details class="fold" data-fold="${e(key)}"${(S.foldOpen || {})[key] ? ' open' : ''}><summary>${title}</summary><div class="foldin">${inner}</div></details>`;
document.addEventListener('toggle', ev => { const d = ev.target; if (!d || !d.dataset || !d.dataset.fold) return; S.foldOpen = S.foldOpen || {}; if (!!S.foldOpen[d.dataset.fold] === d.open) return; S.foldOpen[d.dataset.fold] = d.open; save(); }, true);
/* page html → page header, "waiting" card, the parts kept in view, then everything else folded */
function focReshape(html, o) {
  if (typeof html !== 'string') return html;
  const t = document.createElement('template'); t.innerHTML = html; const root = t.content;
  const kids = [...root.children]; const ph = kids.find(x => x.classList.contains('ph'));
  const keep = kids.filter(x => x !== ph && o.keep(x)), fold = kids.filter(x => x !== ph && !keep.includes(x));
  const box = document.createElement('div');
  if (ph) box.appendChild(ph);
  box.insertAdjacentHTML('beforeend', o.wait || '');
  keep.forEach(x => box.appendChild(x));
  if (fold.length) { box.insertAdjacentHTML('beforeend', focFoldHtml(o.key, o.title, '')); const inn = box.lastElementChild.querySelector('.foldin'); fold.forEach(x => inn.appendChild(x)); }
  return box.innerHTML;
}

/* ---------- what is waiting for the Site Engineer ---------- */
const FOC_TASK_DONE = ['Closed', 'Cancelled', 'Rejected', 'Draft', 'Pending Approval', 'Pending Verification'];
function seNcrAct(n) { const s = ncrSt(n); return (s === 'Disposition decided' && n.dispOk !== 0) || s === 'Reopened' ? 'send the root cause and corrective action (CAPA)' : s === 'CAPA accepted' ? 'start the rework' : s === 'Rework in progress' ? 'finish the rework and upload the after-photos' : ''; }
function seWaitItems(kinds) {
  const ps = projs(), mine = id => ps.some(p => p.id === id), out = [], want = k => !kinds || kinds.includes(k);
  const days = [0, 1, 2, 3, 4, 5, 6].map(k => addDays(TODAY, -k)).filter(x => dow(x) !== 0);
  if (want('dpr')) ps.filter(dprOk).forEach(p => {
    const locked = [];
    days.forEach(x => { const d = S.dprs.find(y => y.pid === p.id && y.date === x); const st = dprSt(d);
      if (st === 'Returned') { const lk = dprLocked(p.id, x), rem = d.retRem ? `“${e(d.retRem)}” — ${e(d.retBy || DPR_APPROVER)}` : 'Correct it and submit again';
        out.push(lk ? { o: 0, tone: 'bad', t: `Daily report of ${fds(x)} was returned — ${e(p.short)}`, s: `${rem} · older than 48 hours — ask ${e(DPR_APPROVER)} to unlock it, then correct it` }
          : { o: 0, tone: 'bad', t: `Daily report of ${fds(x)} was returned — ${e(p.short)}`, s: rem, btn: 'Correct it', act: 'focDpr', d: { pid: p.id, date: x }, pri: 1 }); }
      else if (!d && x === TODAY) out.push({ o: 1, tone: 'warn', t: `Today's daily report — ${e(p.short)}`, s: 'Not filed yet · due by 6:30 pm', btn: 'Fill now', act: 'focDpr', d: { pid: p.id, date: x }, pri: 1 });
      else if (!d && !dprLocked(p.id, x)) out.push({ o: 1, tone: 'bad', t: `Daily report of ${fds(x)} not filed — ${e(p.short)}`, s: 'You can still file it as a late entry', btn: 'Fill', act: 'focDpr', d: { pid: p.id, date: x } });
      else if (!d) locked.push(x); });
    if (locked.length) out.push({ o: 1, tone: 'bad', t: `${locked.length === 1 ? 'Daily report of ' + fds(locked[0]) : locked.length + ' daily reports'} missing — ${e(p.short)}`, s: `${locked.length > 1 ? locked.slice().reverse().map(fds).join(', ') + ' · ' : ''}older than 48 hours — ask ${e(DPR_APPROVER)} to unlock, then file it` });
  });
  if (want('ncr')) S.ncrs.filter(n => !n.closed && mine(n.pid)).forEach(n => { const w = seNcrAct(n); if (w) out.push({ o: 2, tone: n.target && n.target < TODAY ? 'bad' : 'warn', t: `${e(n.id)} — ${e(w)}`, s: `${e(String(n.d || '').slice(0, 90))} · ${e(pname(n.pid))}${n.target ? ' · target ' + fds(n.target) : ''}`, btn: 'Open', act: 'ncrView', d: { id: n.id } }); });
  if (want('task')) S.tasks.filter(t => (roleName(t.who) === S.role || t.who === S.role) && mine(t.pid) && t.status !== 'Done' && !FOC_TASK_DONE.includes(t.st) && (t.due <= addDays(TODAY, 7) || ['Assigned', 'Reopened'].includes(t.st)))
    .sort((a, b) => a.due < b.due ? -1 : 1).forEach(t => out.push({ o: 3, tone: t.due < TODAY ? 'bad' : t.due <= addDays(TODAY, 2) ? 'warn' : '', t: `Task: ${e(t.t)}`, s: `${e(pname(t.pid))} · due ${fds(t.due)}${t.due < TODAY ? ' — overdue' : ''}${t.st === 'Assigned' ? ' · accept or decline it' : ''}`, btn: 'Open', act: 'viewTask', d: { id: t.id } }));
  if (want('grn')) S.pos.filter(x => mine(x.pid) && x.status !== 'Closed' && x.qty - poRec(x) > 1e-9 && x.due && x.due <= addDays(TODAY, 2)).sort((a, b) => a.due < b.due ? -1 : 1)
    .forEach(x => out.push({ o: 4, tone: x.due < TODAY ? 'warn' : '', t: `Material ${x.due < TODAY ? 'not yet received' : 'expected'}: ${e(x.item)} — ${fq(x.qty - poRec(x), x.unit)} ${e(x.unit)}`, s: `${e(x.vendor || '')} · ${e(x.id)} · ${e(pname(x.pid))} · ${x.due < TODAY ? 'was due' : 'due'} ${fds(x.due)}`, btn: 'Record GRN', act: 'focGrn', d: { pid: x.pid, po: x.id } }));
  return out.sort((a, b) => a.o - b.o);
}
Object.assign(ACT15, {
  focDpr: d => dprForm(d.pid, { ddate: d.date }),
  focGrn: d => grnForm({ pid: d.pid, keep: { po: d.po, type: 'PO' } }),
});

/* ---------- Site Engineer home: Today ---------- */
const _vDash6 = V.dashboard;
V.dashboard = (...a) => {
  const full = _vDash6(...a); if (!focusOn()) return full;
  const i = full.indexOf('<div class="kpis">'); const rest = i >= 0 ? full.slice(i) : '';
  const ps = projs(), items = seWaitItems(), me = (curUser() || {}).name || PEOPLE[S.role] || S.role;
  const stg = p => (STAGES[p.stage] || {})[p.ent === 'INH' ? 'inh' : 't'] || '';
  const projCard = ps.length ? card('Your projects', `<div class="fwl">${ps.map(p => { const d = S.dprs.filter(x => x.pid === p.id).slice(-1)[0];
    return `<a class="fw fwp" href="#project-${p.id.toLowerCase()}"><div class="fwt"><b>${e(p.short)}</b><div class="sm muted">${e(p.code)} · ${e(stg(p))}${d ? ' · last report ' + fds(d.date) : ''}</div></div>${p.stage >= 6 ? `<div class="fwbar">${bar(p.act, p.plan)}<div class="sm muted">${p.act}% done · plan ${p.plan}%</div></div>` : ''}</a>`; }).join('')}</div>`, '', true) : '';
  return head('Today', `${e(me)} · ${fd(TODAY)} · ${items.length ? items.length + (items.length === 1 ? ' thing' : ' things') + ' waiting for you' : 'nothing waiting for you'}`,
    `<button class="btn pri" data-act="newDpr">+ Daily report</button><button class="btn" data-act="newGrn">+ GRN</button><button class="btn" data-act="newMis">+ Issue slip</button>`) +
    focWait(items, ps.length ? 'Nothing is waiting for you — the daily reports are filed and nothing is due.' : 'No project is assigned to you yet. Ask the administrator to tick your projects in Setup › People & access.') +
    projCard + (rest ? focFoldHtml('dash', 'More — company overview, escalations, site today', rest) : '');
};

/* ---------- Procurement & stores: deliveries to receive first; chain and figures folded ---------- */
const _vProc6 = V.procurement;
V.procurement = (...a) => {
  const s = _vProc6(...a); if (!focusOn()) return s;
  const items = seWaitItems(['grn']);
  return focReshape(s, { wait: focWait(items, 'No delivery is due in the next two days. Record a GRN whenever material arrives (+ GRN at the top).', 'Deliveries to receive'), keep: x => !x.classList.contains('chain') && !x.classList.contains('kpis'), key: 'proc', title: 'More — procurement chain and store figures' });
};

/* ---------- Quality: the NCRs that need you first; checklists, tests and figures folded ---------- */
const _vQual6 = V.quality;
V.quality = (...a) => {
  const s = _vQual6(...a); if (!focusOn()) return s;
  const items = seWaitItems(['ncr']);
  return focReshape(s, { wait: focWait(items, 'No NCR needs your action now.'), keep: x => /Non-Conformance Register/.test((x.querySelector('header h3') || {}).textContent || ''), key: 'qual', title: 'More — inspection checklists, test register and figures' });
};

/* ---------- forms: a "missing / wrong" message stays at the top of the form ---------- */
let focSubForm = null, focSubMsgs = [];
toast = (orig => m => { orig(m); if (focSubForm) focSubMsgs.push(String(m)); })(toast);
const FOC_SEC = [[/work done|plan for tomorrow|WBS element/i, 1], [/labour/i, 2], [/material received|GRN/i, 3], [/material issued|issue slip/i, 4], [/photo/i, 5], [/safety|incident/i, 6], [/quality|test/i, 7], [/hindrance|escalat/i, 8]];
function focErrShow(f, m) {
  const bd = f.querySelector('.bd') || f; const mm = String(m).match(/^Still to fill:\s*([\s\S]*)$/);
  const secHead = n => [...f.querySelectorAll('.bd .code')].find(x => x.textContent.trim().startsWith(n + ' ·'));
  const secOf = t => { const r = FOC_SEC.find(([re]) => re.test(t)); return r && secHead(r[1]) ? r[1] : 0; };
  const list = mm ? mm[1].split(/;\s+/).filter(Boolean) : null;
  const html = list ? `<b>Still to fill (${list.length})</b><ul>${list.map(t => { const n = secOf(t); return `<li>${n ? `<a href="#" data-fsec="${n}">${e(t)}</a>` : e(t)}</li>`; }).join('')}</ul>${list.some(secOf) ? '<div class="sm muted">Tap an item to go to it.</div>' : ''}` : `<b>${e(m)}</b>`;
  bd.insertAdjacentHTML('afterbegin', `<div class="formerr" role="alert">${html}</div>`); const box = bd.querySelector('.formerr');
  box.addEventListener('click', ev => { const a = ev.target.closest('[data-fsec]'); if (!a) return; ev.preventDefault(); const h = secHead(a.dataset.fsec); if (h) h.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
  if (box.scrollIntoView) box.scrollIntoView({ block: 'nearest' }); bd.scrollTop = 0;
}
document.addEventListener('submit', ev => {
  const f = ev.target; if (!f || f.id !== 'mform') return; focSubForm = f; focSubMsgs = []; f.querySelectorAll('.formerr').forEach(x => x.remove());
  setTimeout(() => { const msgs = focSubMsgs; focSubForm = null; focSubMsgs = [];
    const top = [...document.querySelectorAll('#mform')].pop();
    if (!msgs.length || top !== f || !document.body.contains(f) || !f.offsetParent) return;   /* closed, replaced or covered by another window: the message stays a toast */
    const m = msgs[msgs.length - 1]; focErrShow(f, m); document.querySelectorAll('.toast').forEach(t => { if (t.textContent === m) t.remove(); }); }, 0);
}, true);
