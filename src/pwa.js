/* ================= installable app (PWA) + mobile app shell; desktop layout unchanged ================= */
let PWA_PROMPT = null;
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
window.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); PWA_PROMPT = ev; try { rerender(); } catch (x) {} });
window.addEventListener('appinstalled', () => { PWA_PROMPT = null; try { toast('Installed — open Project Management from your home screen'); rerender(); } catch (x) {} });
(function registerSW() { try { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !/claude\.ai|claudeusercontent|anthropic/.test(location.host)) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (x) {} })();

const TAB_ICONS = {
  dashboard: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  diary: '<path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M8.5 13h7M8.5 17h5"/>',
  tasks: '<path d="M4 6h2M4 12h2M4 18h2M9 6h11M9 12h11M9 18h11"/>',
  approvals: '<path d="M20 6 9 17l-5-5"/>',
  precon: '<path d="M4 20V8l8-4 8 4v12M9 20v-6h6v6"/>',
  quality: '<circle cx="12" cy="12" r="8"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  wbs: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/>',
  billing: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  reports: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  safety: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/>',
  projects: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 20V9"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
};
const TAB_LABEL = { dashboard: 'Home', diary: 'DPR', tasks: 'Tasks', approvals: 'Approvals', precon: 'Enquiries', quality: 'Quality', wbs: 'WBS', billing: 'Billing', reports: 'Reports', safety: 'Safety', projects: 'Projects' };
const svgI = k => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TAB_ICONS[k] || TAB_ICONS.more}</svg>`;

function mobileChrome(route, myq) {
  const app = document.getElementById('app'); if (!app) return;
  // bottom tab bar (shown on phones only, via CSS)
  const pref = ['dashboard', 'diary', 'tasks', 'approvals', 'precon', 'quality', 'wbs', 'billing', 'reports', 'safety', 'projects'];
  const tabs = pref.filter(k => canSee(k)).slice(0, 4);
  const on = k => route === k || (k === 'projects' && route.startsWith('project-')) || (k === 'precon' && route.startsWith('enq-'));
  let bar = document.getElementById('tabbar'); if (!bar) { bar = document.createElement('nav'); bar.id = 'tabbar'; bar.className = 'tabbar'; bar.setAttribute('aria-label', 'Quick navigation'); app.appendChild(bar); const sc = document.createElement('div'); sc.className = 'navscrim'; sc.dataset.act = 'menu'; app.appendChild(sc); }
  bar.innerHTML = tabs.map(k => `<a href="#${k}" class="${on(k) ? 'on' : ''}">${svgI(k)}<span>${TAB_LABEL[k]}</span>${k === 'approvals' && myq ? `<i class="tb-cnt">${myq}</i>` : ''}</a>`).join('') + `<button type="button" data-act="menu" class="${app.classList.contains('navopen') ? 'on' : ''}">${svgI('more')}<span>More</span></button>`;
  // signed-in user, account and install inside the drawer (phones)
  const nav = document.getElementById('nav'); const sw = nav && nav.querySelector('.acctsw');
  if (sw) {
    const u = curUser() || {}; const ini = (u.name || '?').split(/[\s.]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    sw.insertAdjacentHTML('afterend', `<div class="navuser"><div class="nu-av">${e(ini)}</div><div class="nu-who"><b>${e(u.name || '')}</b><small>${e(S.role)}</small></div></div><label class="nu-lab" for="userSel2">Switch user</label><select id="userSel2" class="nu-sel" data-user="1">${userOpts()}</select>${installBtn('nav')}`);
  }
  // compact app header avatar (phones)
  const top = document.getElementById('top');
  if (top && !top.querySelector('.tb-av')) { const u = curUser() || {}; const ini = (u.name || '?').split(/[\s.]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    let al = 0; try { al = alerts().filter(a => a.sev === 'critical' || a.sev === 'high').length; } catch (x) {}
    /* phones: alerts and the assistant sit in the header instead of floating over the page */
    top.querySelector('.crumb').insertAdjacentHTML('afterend', `${canSee('alerts') ? `<a class="tb-ic" href="#alerts" aria-label="Alerts${al ? ' (' + al + ')' : ''}">${typeof erpIc === 'function' ? erpIc('bell', 20) : '🔔'}${al ? `<span class="tbc">${al > 99 ? '99+' : al}</span>` : ''}</a>` : ''}<button type="button" class="tb-ic" data-act="chatOpen" aria-label="Ask the assistant"><span aria-hidden="true">✦</span></button><button class="tb-av" data-act="menu" aria-label="Account and menu" style="--ac:${ACCT[S.ent].c}">${e(ini)}</button>`); }
  // one-time install card on the dashboard (phones, when the browser offers install)
  if (route === 'dashboard' && !isStandalone() && (PWA_PROMPT || isIOS()) && !S.pwaHide) { const w = document.querySelector('#work .wrap'); if (w && !w.querySelector('.installcard')) w.insertAdjacentHTML('afterbegin', `<div class="installcard"><img src="${APP_ICON}" alt="" width="44" height="44"><div><b>Install Project Management</b><span class="sm">${PWA_PROMPT ? 'Add it to your home screen — opens full-screen like an app and works offline.' : 'On iPhone: tap Share, then “Add to Home Screen”.'}</span></div><div class="row">${PWA_PROMPT ? '<button class="btn pri sm" data-act="pwaInstall">Install</button>' : ''}<button class="btn sm" data-act="pwaHide">Not now</button></div></div>`); }
  document.documentElement.classList.toggle('standalone', isStandalone());
}
function installBtn(where) { if (isStandalone()) return `<div class="nu-inst sm">✓ Running as installed app</div>`; return PWA_PROMPT ? `<button class="btn pri nu-inst" data-act="pwaInstall">⤓ Install app</button>` : isIOS() ? `<div class="nu-inst sm">Install: Share → Add to Home Screen</div>` : ''; }
const ACT13 = {
  pwaInstall: async () => { if (!PWA_PROMPT) { toast('Use the browser menu → “Install app” / “Add to Home screen”'); return; } PWA_PROMPT.prompt(); try { const r = await PWA_PROMPT.userChoice; if (r && r.outcome === 'accepted') toast('Installing…'); } catch (x) {} PWA_PROMPT = null; rerender(); },
  pwaHide: () => { S.pwaHide = 1; save(); rerender(); },
};

/* phones: every data table becomes a list of cards — each cell is labelled with its column heading */
function labelTables(root) {
  (root || document).querySelectorAll('table:not([data-lb])').forEach(t => {
    t.setAttribute('data-lb', '1'); if (t.closest('.qdoc') || t.matches('.racc,.raci,.qmeta,.qkv')) return;
    const hs = [...t.querySelectorAll('thead th')].map(th => th.dataset.ml || th.textContent.replace(/\s*\([^)]*▏\)/, '').trim()); if (!hs.length) return;
    t.classList.add('mstack'); const rows = t.querySelectorAll('tbody tr'); if (rows.length > 5 && hs.length > 4 && !t.closest('.modal')) t.classList.add('mfold');
    t.querySelectorAll('tbody tr').forEach(tr => { let i = 0; [...tr.children].forEach(td => { if (td.colSpan > 1) { td.classList.add('mspan'); i += td.colSpan; return; } if (hs[i]) { td.setAttribute('data-label', hs[i]); if (td.childNodes.length && !(td.childNodes.length === 1 && td.firstChild.nodeType === 1 && td.firstChild.classList.contains('mv'))) { const w = document.createElement('div'); w.className = 'mv'; while (td.firstChild) w.appendChild(td.firstChild); td.appendChild(w); } } i++; }); });
  });
}
/* phones: quantities that cannot be negative get the number pad (whole numbers: digits only; otherwise digits and a decimal point) */
function numPads(root) { (root || document).querySelectorAll('input[type=number]:not([inputmode])').forEach(i => { const mn = i.getAttribute('min'); if (mn === null || mn === '' || +mn < 0) return; const st = i.getAttribute('step'); i.setAttribute('inputmode', st && st !== 'any' && Number.isInteger(+st) ? 'numeric' : 'decimal'); }); }
try { new MutationObserver(ms => { if (ms.some(m => m.addedNodes.length)) { labelTables(); numPads(); } }).observe(document.documentElement, { childList: true, subtree: true }); } catch (x) {}

/* phones: while the keyboard is up the bottom tab bar steps aside, and the field being typed in is kept in view */
(function phoneKeyboard() {
  const isPhone = () => matchMedia(PHONE_MQ).matches;
  const typing = el => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|file|color|range|image)$/.test(el.type)) || el.isContentEditable);
  let tOut = null;
  document.addEventListener('focusin', ev => {
    if (!isPhone() || !typing(ev.target)) return; clearTimeout(tOut); document.documentElement.classList.add('kbd');
    const el = ev.target; setTimeout(() => { if (document.activeElement !== el) return; const r = el.getBoundingClientRect(); const vv = window.visualViewport; const bottom = vv ? vv.offsetTop + vv.height : innerHeight; const foot = el.closest('.modal') ? ((el.closest('.modal').querySelector('footer') || {}).offsetHeight || 0) : 0; if (r.bottom > bottom - foot - 8 || r.top < 56) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 350);
  });
  document.addEventListener('focusout', () => { clearTimeout(tOut); tOut = setTimeout(() => { if (!typing(document.activeElement)) document.documentElement.classList.remove('kbd'); }, 120); });
})();

/* phones: long lists show 3 lines per card; tap a card to see all its fields */
document.addEventListener('click', ev => { if (!matchMedia(PHONE_MQ).matches) return; const tr = ev.target.closest && ev.target.closest('table.mfold tbody tr'); if (!tr || ev.target.closest('a,button,input,select,textarea,label') || tr.classList.contains('click')) return; tr.classList.toggle('mx'); }, true);

// Esc closes the slide-out menu (keyboard users on small laptops)
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { const app = document.getElementById('app'); if (app) app.classList.remove('navopen'); } });
