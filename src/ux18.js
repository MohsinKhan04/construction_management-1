/* ================= Construction screens UI/UX pass — phase 4: long pages and phone (owner: "Yes, do all the phases",
   14 Dec 2026; review "Construction modules UX review", Phase 4: "Lists of 20 with 'Show more', Day book by date, MB by
   item, 44 px buttons on touch screens, slim 'Sign in as' bar, quick DPR"). The Day book (by date) and the Measurement
   Book (by item) were done with phase 3 (ux17.js Q and P). Sales & CRM (body.w9) is not touched. Nothing here changes a
   record, a figure or an approval chain. ================= */

/* ---------- A. Long lists: the first 20 rows, then "Show 20 more" (review: "newest 20 with 'Show more'").
              Applied after each render to any list on the page longer than 25 rows, in the order the page already uses
              (newest first, or oldest pending first). Left whole: tables in a pop-up or a document preview, tables with
              inputs (editable), grouped or tree tables (header rows, merged cells), tables with totals, statements and
              reports, and the money pages (billing, cost, accounts, MB) whose lists and totals are read together. ---------- */
const U18_N = 20, U18_MIN = 25;
const U18_SKIP = /^(reports|builder|sales|schedule|billing|cost|ledger|mb)$/;
let U18_OPEN = {}, U18_ROUTE = '';   /* rows shown per list on this page (this browser tab only) */
const u18Route = () => (typeof route === 'string' && route) || (location.hash || '#').slice(1).split(/[?/]/)[0];
function u18Caps() {
  if (document.body.classList.contains('w9')) return;
  const wrap = document.querySelector('#work > .wrap'); if (!wrap) return;
  const r = u18Route(); if (r !== U18_ROUTE) { U18_ROUTE = r; U18_OPEN = {}; }
  wrap.querySelectorAll('.u18lm').forEach(x => x.remove()); wrap.querySelectorAll('tr.u18x').forEach(x => x.classList.remove('u18x'));
  if (U18_SKIP.test(r)) return;
  let k = 0;
  wrap.querySelectorAll('.tbl > table').forEach(t => {
    if (t.closest('.modal, .qwrap, .qdoc, form, .nocap, .u17mbg, .dprlist, .u17strip') || t.tFoot || !t.tBodies[0]) return;
    const rows = [...t.tBodies[0].rows]; if (rows.length <= U18_MIN) return;
    if (rows.some(tr => tr.querySelector('th, td[colspan], input, select, textarea') || /tot|sum|grp|dprg/.test(tr.className))) return;
    if (/^\s*(grand\s+)?total/i.test(rows[rows.length - 1].textContent)) return;
    const card = t.closest('section.card'), ttl = card ? ((card.querySelector(':scope > header h3') || {}).textContent || '') : '';
    const key = r + '|' + (k++) + '|' + ttl.replace(/[\d,]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const n = Math.min(rows.length, Math.max(U18_N, U18_OPEN[key] || 0));
    rows.forEach((tr, i) => { if (i >= n) tr.classList.add('u18x'); });
    const box = t.closest('.tbl'); const left = rows.length - n;
    box.insertAdjacentHTML('afterend', `<div class="u17lm u18lm">${left > 0 ? `<button type="button" class="btn sm" data-act="u18More" data-k="${e(key)}" data-n="${n}">Show ${Math.min(U18_N, left)} more</button><span class="sm muted">${n} of ${rows.length}</span>`
      : `<span class="sm muted">All ${rows.length} shown</span><button type="button" class="u17lnk" data-act="u18More" data-k="${e(key)}" data-n="0">Show the first ${U18_N}</button>`}</div>`);
  });
}
window.erpPost = (o => () => { if (o) o(); try { u18Caps(); } catch (x) { console.error('ux18 lists', x); } })(window.erpPost);
ACT15.u18More = d => { U18_OPEN[d.k] = +d.n ? +d.n + U18_N : U18_N; u18Caps(); if (typeof langApply === 'function' && typeof LANG_ON !== 'undefined' && LANG_ON) try { langApply(document.getElementById('work')); } catch (x) { /* text stays English */ } };

/* ---------- B. "Sign in as": one slim line on phones (review: "It takes about 110 px at the top of every phone page; a slim
              one-line bar is enough"). The full sentence stays on wider screens and in the bar's hover text. ---------- */
function u18AsBar() {
  const b = document.querySelector('#work .uxasbar'); if (!b || b.dataset.u18) return; b.dataset.u18 = 1;
  const A = typeof uxActingAs === 'function' ? uxActingAs() : null; if (!A) return;
  b.title = `You are viewing the app as ${A.cu.name} (${A.cu.role}). Anything you do here is recorded as done by you, ${A.su.name}.`;
  b.insertAdjacentHTML('afterbegin', `<span class="u18as">Viewing as ${e(A.cu.name)} (${e(A.cu.role)})</span>`);
  const bt = b.querySelector('[data-act="uxBackToMe"]');
  if (bt) { bt.innerHTML = `<span class="u18asl">Back to my own view</span><span class="u18ass">Back to me</span>`; }
}
render = (o => function () { const r = o.apply(this, arguments); try { u18AsBar(); } catch (x) { /* never stop the page */ } return r; })(render);

/* ---------- C. 44 px on touch screens: CSS only (block "phase 4" at the end of head.html). ---------- */

/* ---------- D. Quick DPR (review: "A quick DPR with the few things the PM checks daily, and the rest folded, would make it
              quick to fill on site. It changes the D-08 form" — approved with the phases, 14 Dec 2026).
              The same form and the same record: every field is still there and the same checks run on Submit.
              - a "Required" line at the top, kept in view, ticks off what the SOP requires (work done, labour planned and
                present, material received and issued or "none today", at least DPR_MIN_PHOTOS photos, safety, plan for
                tomorrow) as it is filled; a click goes to that part
              - the instructions and the WBS source fold under "How this works"; a returned or pending report's note stays
              - hindrances: one "+ Add a hindrance or escalation" button until a line is entered (sections renumbered:
                7 hindrances, 8 quality)
              - quality checks, material short, equipment, drawings, other checks and the plan notes fold under
                "More details (optional)"; it opens by itself when one of them holds something
              - on phones: date and weather side by side; each WBS element shows plan today, balance and % done on one line
                and "Actual today" / "Plan for tomorrow" side by side; each trade is one row (planned, present). ---------- */
const U18_REQ = [['work', 'Work done'], ['lab', 'Labour'], ['rcv', 'Material received'], ['iss', 'Material issued'], ['ph', 'Photos'], ['saf', 'Safety'], ['tom', 'Plan for tomorrow']];
function u18DprState(fm) {
  const el = n => fm.querySelector(`[name="${n}"]`), val = n => { const x = el(n); return x ? x.value : null; }, on = n => { const x = el(n); return !!(x && x.checked); };
  const nums = re => [...fm.querySelectorAll('input')].filter(i => re.test(i.name)).map(i => +i.value || 0);
  const pid = DPR5.pid, d = DPR5.date;
  /* labour: the same rows the Submit check reads */
  const lab = []; for (let i = 0; el('labt' + i) || el('labp' + i); i++) { const t = (val('labt' + i) || '').trim(), pl = val('labp' + i), pr = val('lab' + i); if (!t && !pl && !pr) continue; lab.push({ plan: +pl || 0, pres: pr }); }
  const nPh = ((typeof PHS !== 'undefined' && PHS.dpr) || []).length;
  return { nPh,
    work: nums(/^act\d+$/).some(x => x > 0),
    lab: lab.some(l => l.plan > 0) && lab.every(l => l.pres != null && l.pres !== ''),
    rcv: (S.grns || []).some(g => g.pid === pid && g.date === d) || on('noRcv'),
    iss: (S.mis || []).some(s => s.pid === pid && s.date === d && s.status !== 'Returned') || on('noIss'),
    ph: nPh >= DPR_MIN_PHOTOS,
    saf: incOn(pid, d).length > 0 || on('noInc'),
    tom: on('noTom') || nums(/^tom\d+$/).some(x => x > 0) };
}
function u18DprTodo(fm) {
  const bx = fm.querySelector('.u18todo'); if (!bx) return;
  const s = u18DprState(fm), done = U18_REQ.filter(([k]) => s[k]).length, next = U18_REQ.find(([k]) => !s[k]);
  const lab = (k, t) => k === 'ph' ? `${t} ${Math.min(s.nPh, DPR_MIN_PHOTOS)}/${DPR_MIN_PHOTOS}` : t;
  bx.classList.toggle('all', !next);
  bx.innerHTML = `<span class="u18tl">${next ? `Required · ${done} of ${U18_REQ.length}` : '✓ Everything required is filled'}</span>` +
    U18_REQ.map(([k, t]) => `<button type="button" class="u18ti${s[k] ? ' ok' : ''}${next && next[0] === k ? ' nx' : ''}" data-k="${k}" aria-label="${e(lab(k, t))}: ${s[k] ? 'filled' : 'still to fill'}"><span aria-hidden="true">${s[k] ? '✓' : '○'}</span> ${e(lab(k, t))}</button>`).join('') +
    (next ? `<button type="button" class="u18ti u18nx" data-k="${next[0]}">Next: ${e(lab(next[0], next[1]))} ›</button>` : `<span class="u18ok">Submit for approval below.</span>`);
}
function u18DprGo(fm, k) {
  const at = { work: '.dprwbs', lab: '#dprLab', rcv: '#dprRcv', iss: '#dprIss', ph: '.u18ph', saf: '#dprSaf', tom: '[name="noTom"]' }[k];
  const x = at && fm.querySelector(at); if (!x) return;
  if (k === 'tom') { (x.closest('.f') || x).scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  else (x.closest('.bd > div, .bd > .form') || x).scrollIntoView({ block: 'start', behavior: 'smooth' });
  if (k === 'work' || k === 'tom') { const inp = [...fm.querySelectorAll(k === 'work' ? 'input[name^="act"]' : 'input[name^="tom"]')].find(i => /^(act|tom)\d+$/.test(i.name) && i.offsetParent); if (inp) setTimeout(() => inp.focus({ preventScroll: true }), 350); }
}
function u18Quick() {
  const fm = document.getElementById('mform'); const md = fm && fm.closest('.modal');
  if (!md || !md.classList.contains('dprm') || fm.dataset.u18) return; fm.dataset.u18 = 1; md.classList.add('u18q');
  const bd = fm.querySelector('.bd'); if (!bd) return;
  const secOf = re => [...bd.querySelectorAll(':scope > div')].find(d => { const h = d.querySelector(':scope > .code'); return h && re.test(h.textContent.trim()); });
  /* 1. the instructions fold under "How this works"; the title and a returned / pending note stay */
  const rl = bd.querySelector(':scope > .rule:not(.uxdraft)'), t = rl && rl.querySelector(':scope > b'), sm = rl && rl.querySelector(':scope > span.sm');
  if (t && sm) { const long = document.createElement('span'); long.className = 'u18long'; long.hidden = true;
    let n = t.nextSibling; const stop = sm.nextSibling; while (n && n !== stop) { const nx = n.nextSibling; long.appendChild(n); n = nx; }
    const s1 = secOf(/^1 ·/), hint = s1 && s1.querySelector(':scope > .hint'); if (hint) { hint.style.marginTop = '6px'; long.appendChild(hint); }   /* the note on quantities above the balance */
    t.after(long); t.insertAdjacentHTML('afterend', ' <button type="button" class="u18how" aria-expanded="false">How this works ▾</button>');
    const hb = rl.querySelector('.u18how'); hb.addEventListener('click', () => { long.hidden = !long.hidden; hb.setAttribute('aria-expanded', !long.hidden); hb.textContent = long.hidden ? 'How this works ▾' : 'Hide ▴'; }); }
  /* 2. the "Required" line, kept in view at the top of the form */
  const top = bd.querySelector(':scope > .form'); if (top) { top.classList.add('u18top'); top.insertAdjacentHTML('afterend', '<div class="u18todo" role="status" aria-live="polite"></div>'); }
  const ph = secOf(/^5 ·/); if (ph) ph.classList.add('u18ph');
  /* 3. hindrances (now 7): one button until a line is entered */
  const hz = secOf(/^8 ·/), qa = secOf(/^7 ·/);
  const hzHas = () => !!hz && [...hz.querySelectorAll('input[name^="hd"]')].some(i => i.value.trim());
  let hzOpen = null;   /* opens the folded hindrance lines: by the button, or by itself when a restored draft fills one */
  if (hz) { const h = hz.querySelector(':scope > .code'); h.textContent = h.textContent.replace(/^8 ·/, '7 ·');
    const box = document.createElement('div'); box.className = 'u18hz'; [...hz.children].filter(c => c !== h).forEach(c => box.appendChild(c)); hz.appendChild(box);
    if (!hzHas()) { box.hidden = true; h.insertAdjacentHTML('afterend', '<button type="button" class="btn sm u18hadd">+ Add a hindrance or escalation</button>');
      const ab = hz.querySelector('.u18hadd');
      hzOpen = focus => { hzOpen = null; box.hidden = false; ab.remove(); if (focus) { const i = hz.querySelector('input[name^="hd"]'); if (i) i.focus(); } };
      ab.addEventListener('click', () => { if (hzOpen) hzOpen(true); }); } }
  /* 4. quality (now 8), material short, equipment, drawings, other checks and the plan notes under "More details" */
  const more = document.createElement('details'); more.className = 'fold u18more';
  more.innerHTML = '<summary>More details <span class="sm u18ms">— quality checks, material short, equipment, drawings, notes (optional)</span></summary><div class="u18mb"></div>';
  const mb = more.querySelector('.u18mb');
  if (qa) { const h = qa.querySelector(':scope > .code'); h.textContent = h.textContent.replace(/^7 ·/, '8 ·'); mb.appendChild(qa); }
  const ext = [...bd.querySelectorAll(':scope > .form')].pop(); if (ext && ext !== top && ext.querySelector('[name="short"]')) mb.appendChild(ext);
  const tn = fm.querySelector('#f-tomorrow'); const tf = tn && tn.closest('.f'); if (tf) { const fw = document.createElement('div'); fw.className = 'form'; fw.appendChild(tf); mb.prepend(fw); }
  (hz || bd.lastElementChild).after(more);
  const filled = () => ['qnote', 'tomorrow'].some(n => (fm.querySelector(`[name="${n}"]`) || {}).value && fm.querySelector(`[name="${n}"]`).value.trim()) ||
    ['short', 'drawings'].some(n => { const x = fm.querySelector(`[name="${n}"]`); return x && x.value.trim() && !/^nil$/i.test(x.value.trim()); });
  if (filled()) more.open = true;
  /* 5. phones: one summary line per WBS element (plan today · balance · % done) */
  fm.querySelectorAll('.dprwbs tr.dprsub').forEach(tr => {
    const c = tr.children; if (c.length < 9) return; const tx = i => (c[i].textContent || '').replace(/\s+/g, ' ').trim();
    const u = ((c[7].querySelector('span.sm') || {}).textContent || '').trim(), bal = tx(4), pc = ((c[5].querySelector('span.sm') || {}).textContent || '').trim();
    const pl = tx(6); const ttl = c[1];
    ttl.insertAdjacentHTML('beforeend', `<div class="u18sum sm">Plan today ${pl && pl !== '—' ? e(pl) : '—'} · balance ${e(bal)}${/%$/.test(bal) || !u ? '' : ' ' + e(u)}${pc ? ' · ' + e(pc) + ' done' : ''}</div>`); });
  /* keep the Required line up to date */
  let tm = null; const upd = () => { clearTimeout(tm); tm = setTimeout(() => { if (document.body.contains(fm)) { u18DprTodo(fm); if (!more.open && filled()) more.open = true; if (hzOpen && hzHas()) hzOpen(false); } }, 60); };
  fm.addEventListener('input', upd); fm.addEventListener('change', upd);
  new MutationObserver(ms => { if (ms.some(m => !(m.target.closest && m.target.closest('.u18todo')))) upd(); }).observe(bd, { childList: true, subtree: true });
  bd.addEventListener('click', ev => { const b = ev.target.closest('.u18todo .u18ti'); if (b) u18DprGo(fm, b.dataset.k); });
  u18DprTodo(fm); setTimeout(upd, 450);   /* after a restored draft or the sections drawn just after opening */
  if (typeof labelTables === 'function') labelTables(fm);
}
dprForm = (o => function () { const r = o.apply(this, arguments); try { u18Quick(); } catch (x) { console.error('quick DPR', x); } return r; })(dprForm);

/* ---------- E. Found in the final check (14 Dec 2026): on Procurement the Site Engineer's orange button stayed "+ GRN" on
              every step, with "+ Indent" and "+ Issue slip" under "More ▾". It now follows the step chosen on the step bar
              (Indent → + Indent, Receipt (GRN) → + GRN, Issue & stock → + Issue slip); "+ GRN" stays the default. Other
              roles keep the "Next step" box's button. ---------- */
U13_MAIN.procurement = () => focusOn() ? ({ indents: 'newIndent', grn: 'newGrn', issue: 'newMis' })[u15ProcTab()] || 'newGrn' : '';
