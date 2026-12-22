/* ================= Onsite-style pass (owner, 22 Dec 2026: "can you make the UI and UX like Onsite software", with screenshots of
   Onsite's Reports, Procurement and project pages). Presentation only — no record, rule or figure changes.
   A. The Clean look (theme.js, CSS block "ux24" in head.html) is the default: dark indigo side menu, white pages, underlined tabs,
      tables with a light header in small capitals, one indigo main button. Modern, Professional and Colourful stay in My preferences.
   B. Reports: one card per group (Site and progress, Every month, Tasks, Billing), each a plain list of its reports with the
      latest one under the name and an "open" eye on the right — the same reports and the same links as the gallery before.
   C. Project page header: a tile with the project's initials, the name with its ▾ switcher and the stage as a status, and the
      tabs on the line below the name.
   D. The foot of the side menu (computer only): quick tiles DPR · To do · Alerts · Ask — each only for those who may use it. */
Object.assign(IC, {
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  dprq: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4'
});
/* ---------- B. Reports as grouped lists ---------- */
const U24_RGI = { site: 'chart', month: 'cal', task: 'list', bill: 'receipt' };
u17RepGallery = function (L, p) {
  const groups = U17_RG.map(([g, gt]) => {
    const R = L.filter(r => r.g === g); if (!R.length) return '';
    return `<section class="u24rg" aria-label="${e(gt)}"><header>${erpIc(U24_RGI[g] || 'doc', 18)}<h2>${e(gt)}</h2></header>${R.map(r => {
      let latest = ''; try { latest = u17RepLatest(r, p); } catch (x) { /* a report without a latest line */ }
      return `<button type="button" class="u24rr" data-act="repTab" data-v="${e(r.k)}" title="For ${e(r.who)} · ${e(r.when)}"><span class="u24rn"><b>${e(r.t)}</b>${latest ? `<small>${e(latest)}</small>` : ''}</span><span class="u24eye" aria-hidden="true">${erpIc('eye', 18)}</span><span class="sr-only">Open</span></button>`;
    }).join('')}</section>`;
  }).join('');
  return `<div class="u24rgs">${groups}</div>`;
};
/* ---------- C. Project page header ---------- */
const u24Ini = p => { const w = String(p.short || p.name || '').replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(x => x && !/^(the|of|and|at|for)$/i.test(x)); return ((w[0] || '?')[0] + ((w[1] || '')[0] || (w[0] || '')[1] || '')).toUpperCase(); };
projPage = (o => function (p, P_) {
  const s = o.apply(this, arguments);
  if (typeof s !== 'string' || !p) return s;
  try {
    const R = u15Dom(s), ph = R.querySelector('.ph'), tabs = R.querySelector('.ptabs'); if (!ph || !tabs) return s;
    const left = ph.firstElementChild, h1 = left && left.querySelector('h1'); if (!h1) return s;
    const st = STAGES[p.stage] || {}, stn = p.ent === 'INH' ? st.inh : st.t, tone = p.stage >= 9 ? 'done' : p.stage >= 4 ? 'on' : 'pre';
    h1.insertAdjacentHTML('beforeend', stn ? `<span class="u24st u24st-${tone}"><i aria-hidden="true"></i>${e(stn)}</span>` : '');
    const box = document.createElement('div'); box.className = 'u24ph';
    box.innerHTML = `<div class="u24av" aria-hidden="true">${e(u24Ini(p))}</div><div class="u24phb"></div>`;
    const body = box.querySelector('.u24phb');
    [...left.children].filter(c => !/(^| )(pgback|u21up|eyebrow|u21hub)( |$)/.test(c.className || '')).forEach(c => body.appendChild(c));
    const acts = [...ph.children].find(c => c.classList && c.classList.contains('acts')), h = body.querySelector('h1');
    if (acts && h) { const row = document.createElement('div'); row.className = 'u24h1r'; h.replaceWith(row); row.appendChild(h); row.appendChild(acts); }
    body.appendChild(tabs);
    left.appendChild(box);
    return u15Html(R);
  } catch (x) { console.error('ux24 project header', x); return s; }
})(projPage);
/* ---------- D. Quick tiles at the foot of the side menu ---------- */
function u24Tiles() {
  const nav = document.getElementById('nav'); if (!nav || nav.querySelector('.u24qt')) return;
  const L = [];
  try { if (canSee('diary') && typeof execP === 'function' && execP().length && !/^(Accounts|Sales Executive|Sales Manager|Billing Engineer)$/.test(S.role)) L.push(`<button type="button" data-act="newDpr" data-pid="${e(defP())}">${erpIc('dprq', 20)}<span>DPR</span></button>`); } catch (x) { /* no project to report on */ }
  if (canSee('approvals')) L.push(`<a href="#approvals">${erpIc('check', 20)}<span>To do</span></a>`);
  if (canSee('alerts')) L.push(`<a href="#alerts">${erpIc('bell', 20)}<span>Alerts</span></a>`);
  L.push(`<button type="button" data-act="chatOpen">${erpIc('help', 20)}<span>Ask</span></button>`);
  nav.insertAdjacentHTML('beforeend', `<div class="u24qt" role="group" aria-label="Quick actions">${L.join('')}</div>`);
}
render = (o => function () {
  const r = o.apply(this, arguments);
  try { if (document.body.classList.contains('cln')) u24Tiles(); } catch (x) { console.error('ux24 render', x); }
  return r;
})(render);
