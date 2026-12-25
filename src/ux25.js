/* ================= Back and "where am I" on every page (owner, 25 Dec 2026) =================
   The clean-up of 22 Dec (ux21.js) had hidden "‹ Back" on computers and replaced the path with the tabs of the menu item.
   On computers and tablets every page now starts with one line: ‹ Back, then the path Dashboard / menu item / page, each earlier
   part a link and the page itself in bold. The first page after sign-in has no Back (nothing to go back to).
   Phones keep their own header (‹ and the page name, mob26.js). Presentation only. */
function u25Loc() {
  if (m26Phone()) return;
  const ph = document.querySelector('#work .ph'); if (!ph || ph.querySelector('.u25loc')) return;
  const box = ph.firstElementChild || ph, h1 = box.querySelector('h1'), rk = u21Rk(), hub = u21Hub(rk);
  const h1t = h1 ? [...h1.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() : '';
  const parts = [];   /* [text, link or ''] */
  if (hub && hub[0] !== 'home') { const ks = hub[2].filter(u21Seen); parts.push([hub[1], ks.length ? '#' + ks[0] : '']); }
  const page = rk === 'dashboard' && !u21Seen('myprojects') ? h1t : U21_TAB[rk] || TITLES[rk] || h1t;   /* without My projects the page is simply the Dashboard (the Site Engineer's Today) */
  if (hub && hub[2].length > 1 && page && page !== hub[1]) parts.push([page, u21Seen(rk) || rk === 'dashboard' ? '#' + rk : '']);
  if (!hub && page) parts.push([page, '']);
  if (rk === 'sales' && typeof SALES_SECS !== 'undefined') { const on = document.querySelector('#nav .nsub.on'); if (on) parts.push([on.textContent.trim(), '']); }
  if (u21Sub()) { const p = route.startsWith('project-') && projs().find(x => 'project-' + x.id.toLowerCase() === route); parts.push([p ? p.short || p.name : h1t || route.slice(route.indexOf('-') + 1).toUpperCase(), '']); }
  const sep = '<span aria-hidden="true">/</span>', last = parts.length - 1;
  const html = `<div class="u25loc"><nav class="u25path" aria-label="You are here">${parts.length ? `<a href="#dashboard">${erpIc('home', 15)}Dashboard</a>` : '<b aria-current="page">Dashboard</b>'}${parts.map(([t, h], i) => sep + (i === last ? `<b aria-current="page">${e(t)}</b>` : h ? `<a href="${h}">${e(t)}</a>` : `<span>${e(t)}</span>`)).join('')}</nav></div>`;
  box.insertAdjacentHTML('afterbegin', html);
  const back = ph.querySelector('.pgback'); if (back) box.querySelector('.u25loc').prepend(back);
}
render = (o => function () { const r = o.apply(this, arguments); try { u25Loc(); } catch (x) { console.error('ux25', x); } return r; })(render);
