/* ================= Floor plans per unit type (owner's builder feedback, 13 Dec 2026) =================
   A Vardan project keeps one or more floor plans (PDF or image — unit plan, 3D view, furniture layout) for each unit type,
   in S.crmCfg.fp[pid][type] = [{ id, name, type, size, at, by }] (the file itself goes to /api/doc with ref "fp:<pid>",
   or to this browser in the browser-only copy — cfSave in crm4.js).
   Added in Sales & CRM → Projects → a project → Unit details (MD and Sales Manager, prjCan). Shown:
   - in the unit window (Pre sales → Units, Projects → units): "Floor plan";
   - in every form where a unit is picked from a list (booking, cost sheet …): "View floor plan" next to the list;
   - in the lead file next to the unit of interest.
   Loaded after mdp.js. */

const fpMap = pid => ((S.crmCfg && S.crmCfg.fp) || {})[pid] || {};
const fpOf = (pid, type) => (fpMap(pid)[type] || []).filter(Boolean);
const fpUnit = (pid, no) => ((S.units && S.units[pid]) || []).find(u => u.no === no);
const fpBtn = (pid, type, no, cls) => fpOf(pid, type).length ? `<button type="button" class="btn sm${cls ? ' ' + cls : ''}" data-act="fpView" data-pid="${e(pid)}" data-ty="${e(type)}"${no ? ` data-no="${e(no)}"` : ''}>▦ Floor plan</button>` : '';

/* ---------- the card on Unit details ---------- */
function fpCard(pid) {
  const U = (S.units && S.units[pid]) || []; if (!U.length) return '';
  const types = [...new Set(U.map(u => u.type))]; const can = prjCan();
  const done = types.filter(t => fpOf(pid, t).length).length;
  const rows = types.map(t => { const L = fpOf(pid, t);
    return `<tr><td><b>${e(t)}</b><div class="sm muted">${U.filter(u => u.type === t).length} units</div></td><td>${L.length ? L.map((a, i) => `<span class="fpf">${cfChips([a])}${can ? `<button type="button" class="btn sm" data-act="fpRm" data-pid="${e(pid)}" data-ty="${e(t)}" data-i="${i}" aria-label="Remove ${e(a.name || 'plan')}" title="Remove">✕</button>` : ''}</span>`).join('') : '<span class="sm muted">No floor plan yet</span>'}</td><td class="num"><div class="row" style="gap:6px;justify-content:flex-end;flex-wrap:wrap">${fpBtn(pid, t)}${can ? `<button type="button" class="btn sm" data-act="fpAdd" data-pid="${e(pid)}" data-ty="${e(t)}">+ Add</button>` : ''}</div></td></tr>`; }).join('');
  return card('Floor plans', `<p class="sm" style="margin:0 0 10px">One plan (or more — unit plan, 3D view, furniture layout) for each unit type. Sales people see it when they pick or open a unit. ${done} of ${types.length} type${types.length === 1 ? '' : 's'} have a plan.</p><div class="tbl"><table style="width:100%"><thead><tr><th>Unit type</th><th>Plans</th><th class="num"></th></tr></thead><tbody>${rows}</tbody></table></div>`);
}
udTab = (o => pid => fpCard(pid) + o(pid))(udTab);

/* ---------- viewer: every plan of the type, images shown in place ---------- */
function fpShow(pid, type, no) {
  const L = fpOf(pid, type); const u = no ? fpUnit(pid, no) : null; const p = P(pid);
  const sub = u ? `${e(u.no)} · ${e(u.type)} · ${(+u.carpet || 0).toLocaleString('en-IN')} sq ft carpet${u.sba ? ' · ' + (+u.sba).toLocaleString('en-IN') + ' sq ft super built-up' : ''}${u.facing ? ' · ' + e(u.facing) + ' facing' : ''}` : `${e(type)} · ${e(p ? p.short : '')}`;
  if (!L.length) { toast('No floor plan for ' + type + ' yet'); return; }
  drawer('Floor plan — ' + e(type), `<p class="sm muted" style="margin:0 0 10px">${sub}</p>` + L.map((a, i) => { const pdf = /pdf/.test(a.type || '') || /\.pdf$/i.test(a.name || '');
    return `<figure class="fpfig" style="margin:0 0 14px">${pdf ? `<div class="spread"><span>📄 ${e(a.name || 'Plan')}</span><button type="button" class="btn sm" data-act="cfOpen" data-id="${e(a.id)}" data-n="${e(a.name || '')}" data-t="${e(a.type || '')}">Open</button></div>` : `<button type="button" class="fpimg" data-act="cfOpen" data-id="${e(a.id)}" data-n="${e(a.name || '')}" data-t="${e(a.type || '')}" aria-label="Open ${e(a.name || 'plan')} full size"><img data-fpi="${i}" alt="${e(a.name || 'Floor plan')}"><span class="sm muted">Loading…</span></button><figcaption class="sm muted">${e(a.name || '')} — tap to open full size</figcaption>`}</figure>`; }).join(''));
  L.forEach(async (a, i) => { if (/pdf/.test(a.type || '') || /\.pdf$/i.test(a.name || '')) return; const img = document.querySelector(`.drawer img[data-fpi="${i}"]`); if (!img) return;
    const url = await cfUrl(a).catch(() => null); const msg = img.nextElementSibling;
    if (!url) { if (msg) msg.textContent = 'This plan was added in another browser — it opens on the company server.'; return; }
    img.onload = () => { if (msg) msg.remove(); }; img.onerror = () => { if (msg) msg.textContent = 'Could not load the plan — check the connection.'; }; img.src = url; });
}

/* ---------- "View floor plan" next to a unit list in a form ---------- */
function fpPidFor(sel) { const vals = [...sel.options].map(o => o.value).filter(Boolean); if (!vals.length) return null;
  const ids = Object.keys(S.units || {}).filter(pid => { const P_ = P(pid); return P_ && P_.ent === S.ent; });
  return ids.find(pid => vals.every(v => fpUnit(pid, v))) || ids.find(pid => fpUnit(pid, sel.value)) || null; }
function fpWire() { const f = document.getElementById('mform'); if (!f || route !== 'sales') return;
  f.querySelectorAll('select#f-unit, select#f-no').forEach(sel => { if (sel.dataset.fpw) return; sel.dataset.fpw = '1'; const pid = fpPidFor(sel); if (!pid) return; sel.dataset.fpPid = pid;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm fpsel'; b.textContent = '▦ View floor plan'; b.dataset.act = 'fpSel'; b.dataset.for = sel.id; b.style.marginTop = '6px';
    sel.insertAdjacentElement('afterend', b); const upd = () => { const u = fpUnit(pid, sel.value); b.hidden = !(u && fpOf(pid, u.type).length); }; sel.addEventListener('change', upd); upd(); }); }
modal = (o => function () { const r = o.apply(this, arguments); try { fpWire(); } catch (x) { /* never stop a form from opening */ } return r; })(modal);

/* ---------- unit window and lead file ---------- */
(() => { const uv = ACT15.unitView; ACT15.unitView = d => { uv(d); const u = fpUnit(d.pid, d.no); const dr = document.querySelector('.drawer'); if (!u || !dr) return; const box = dr.querySelector('.row'); const h = fpBtn(d.pid, u.type, u.no); if (box && h) box.insertAdjacentHTML('afterbegin', h); }; })();
if (typeof c11LeadFile === 'function') c11LeadFile = (o => function (id) { const r = o.apply(this, arguments); try { const l = LEADOF(id); const pid = l && l.pid; const sc = [...document.querySelectorAll('.scrim')].pop(); const dt = sc && sc.querySelector('dt[data-c11]'); const dd = dt && dt.nextElementSibling;
  const T = [...new Set(c11Uoi(l).map(no => fpUnit(pid, no)).filter(Boolean).map(u => u.type))].filter(t => fpOf(pid, t).length);
  if (dd && T.length && !dd.querySelector('[data-act="fpView"]')) dd.insertAdjacentHTML('beforeend', `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${T.map(t => fpBtn(pid, t).replace('▦ Floor plan', '▦ ' + e(t) + ' floor plan')).join('')}</div>`); } catch (x) { /* never stop the lead file */ } return r; })(c11LeadFile);

Object.assign(ACT15, {
  fpView: d => fpShow(d.pid, d.ty, d.no),
  fpSel: d => { const sel = document.getElementById(d.for); if (!sel) return; const pid = sel.dataset.fpPid, u = fpUnit(pid, sel.value); if (u) fpShow(pid, u.type, u.no); },
  fpAdd: d => { if (!prjCan()) { toast('The MD or the Sales Manager adds floor plans'); return; } const U = S.units[d.pid] || []; const types = [...new Set(U.map(u => u.type))];
    modal('Add floor plan', fields([{ k: 'ty', l: 'Unit type*', type: 'select', o: types, v: d.ty || types[0] }]) + cfBox('fp', 'Floor plan*', 'PDF or image, up to 10 MB each — you can pick several (unit plan, 3D view, furniture layout)'),
      f => { if (!(CF.fp || []).length) { toast('Pick the floor plan file'); return false; } const ty = f.ty;
        return cfBusy(async () => { const L = await cfSave('fp', 'fp:' + d.pid); crmInit(); S.crmCfg = S.crmCfg || {}; S.crmCfg.fp = Object.assign({}, S.crmCfg.fp || {}); const m = Object.assign({}, S.crmCfg.fp[d.pid] || {}); m[ty] = (m[ty] || []).concat(L); S.crmCfg.fp[d.pid] = m;
          log(`Floor plan added: ${P(d.pid) ? P(d.pid).short : d.pid} · ${ty} (${L.map(a => a.name).join(', ')})`, d.pid, 'Sales'); toast('Floor plan saved'); }); }, 'Save'); },
  fpRm: d => { if (!prjCan()) return; const L = fpOf(d.pid, d.ty); const a = L[+d.i]; if (!a || !confirm(`Remove the floor plan "${a.name || 'plan'}" from ${d.ty}?`)) return;
    S.crmCfg.fp = Object.assign({}, S.crmCfg.fp); const m = Object.assign({}, S.crmCfg.fp[d.pid]); m[d.ty] = L.filter((x, i) => i !== +d.i); if (!m[d.ty].length) delete m[d.ty]; S.crmCfg.fp[d.pid] = m;
    log(`Floor plan removed: ${P(d.pid) ? P(d.pid).short : d.pid} · ${d.ty} (${a.name || ''})`, d.pid, 'Sales'); save(); rerender(); }
});
