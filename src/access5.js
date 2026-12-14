/* ================= Site Engineer access (owner's request, 5 Dec 2026) =================
   - a Site Engineer sees only the projects assigned to him: the projects ticked for him in Settings → Users,
     or the projects that name him as Site Engineer (project record or project team)
   - no cash position on his dashboard
   - project dates (project start / completion, WBS timeline planning) cannot be changed by a Site Engineer */
function isSE() { return S.role === 'Site Engineer'; }
const nameEq = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase() && String(a || '').trim() !== '';
function seAssigned(u, p) { if (!u || !p) return false; const t = (S.team || {})[p.id] || {}; return (u.pids || []).includes(p.id) || nameEq(p.se, u.name) || nameEq(t.SE, u.name); }
const _scopeOk5 = scopeOk;
scopeOk = function (p) {
  if (!_scopeOk5(p)) return false;
  if (!p || !p.id || !S.users || !S.uid) return true;
  const u = curUser(); if (!u || u.role !== 'Site Engineer' || u.scope !== 'all') return true;
  return seAssigned(u, p);
};
/* dashboard card shown to a Site Engineer in place of the cash position: his DPRs of the last 7 days */
function seDprCard() {
  const ps = projs().filter(p => dprOk(p)); const days = [0, 1, 2, 3, 4, 5, 6].map(k => addDays(TODAY, -k)).filter(x => dow(x) !== 0);
  if (!projs().length) return card('Your projects', `<div class="empty">No project is assigned to you yet. Ask the administrator to tick your projects in Setup › People & access, or to name you as Site Engineer on the project.</div>`);
  const rows = ps.map(p => { const ds = days.map(x => S.dprs.find(d => d.pid === p.id && d.date === x)); const miss = ds.filter(d => !d).length; const ret = ds.filter(d => d && dprSt(d) === 'Returned').length; const pend = ds.filter(d => d && dprSt(d) === 'Pending').length;
    return `<div class="spread"><div><b>${e(p.short)}</b><div class="sm muted">${days.length - miss} of ${days.length} working days reported${pend ? ' · ' + pend + ' awaiting approval' : ''}</div></div>${ret ? pill(ret + ' returned', 'bad') : miss ? pill(miss + ' missing', 'warn') : pill('Up to date', 'good')}</div>`; }).join('');
  return card('Your DPRs – last 7 days', `<div class="stack">${rows || '<div class="empty">None of your projects is in execution yet.</div>'}</div>`, `<button class="btn sm pri" data-act="newDpr">+ DPR</button>`);
}
/* project dates: blocked for a Site Engineer (buttons are hidden too) */
Object.assign(ACT15, Object.fromEntries(['tlDates', 'tlReplan', 'tlEdit'].map(k => [k, d => { if (isSE()) { toast('Project dates are planned by the Project Manager. A Site Engineer cannot change them — ask for a reschedule if a date must move.'); return; } ACT9[k](d); }])));
