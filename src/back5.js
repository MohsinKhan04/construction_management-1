/* ================= Back button on every page (owner's request, 5 Dec 2026) =================
   "‹ Back" in the page header returns to the previous screen: the previous page, or the previous tab / section
   on the same page. Pop-ups have their own "‹" in the title bar (shell.js, OV_STACK). */
const NAV_BACK = [];
const navTabKeys = () => Object.keys(S).filter(k => /(Tab2?|Sec)$/.test(k) && k !== 'pf');
const navHash = () => (location.hash || '#dashboard').split('?')[0];   /* a tab's own link (#billing?billTab=…) is the same page */
const navSnap = () => ({ h: navHash(), t: JSON.stringify(Object.fromEntries(navTabKeys().map(k => [k, S[k]]))) });
let navLast = null, navGoingBack = false;
function navNote() { const s = navSnap(); if (navLast && !navGoingBack && (s.h !== navLast.h || s.t !== navLast.t)) { NAV_BACK.push(navLast); if (NAV_BACK.length > 60) NAV_BACK.shift(); } navLast = s; navGoingBack = false; }
window.addEventListener('hashchange', () => setTimeout(navNote, 0));
document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('[data-act]')) setTimeout(() => { if (navLast && navHash() === navLast.h) navNote(); }, 0); });
function pgBackBtn() { if (!navLast) navLast = navSnap(); const home = (location.hash || '#dashboard') === '#dashboard'; if (!NAV_BACK.length && home) return ''; return `<button type="button" class="pgback" data-act="pgBack" title="Back to the previous screen" aria-label="Back to the previous screen">‹ Back</button>`; }
ACT15.pgBack = () => {
  const t = NAV_BACK.pop(); navGoingBack = true;
  if (!t) { location.hash = '#dashboard'; return; }
  const tabs = JSON.parse(t.t || '{}'); navTabKeys().forEach(k => { if (!(k in tabs)) delete S[k]; }); Object.assign(S, tabs); save();
  navLast = t;
  /* with the tab in the link: a plain link would open the page on its first tab (ux12.js clears the tab keys on a link without them) */
  if (navHash() !== t.h) location.hash = (typeof uxUrl === 'function' && uxUrl(t.h.slice(1), tabs)) || t.h; else { navGoingBack = false; render(); }
};
