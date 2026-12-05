/* ================= Safety per MG-SOP-HSE-003 (owner's request, 5 Dec 2026) =================
   - Safety Incident Report (SIR/<project>/<FY>/NNN): type, criticality L1–L5, location / activity / PTW, persons involved,
     witnesses, immediate action, work stopped, at least 3 photos. The people informed follow the level.
   - the report posts to the DPR of the incident date (dpr5.js reads S.incidents); reported after that DPR was submitted
     it is marked "Late reported" on that DPR and PM – Civil is told
   - investigation (immediate / underlying / root cause), CAPA actions with owner, due date and evidence, closure sign-off
     by level; overdue investigations and CAPAs escalate on Alerts
   - daily safety report (S.safDaily): toolbox talk, PPE check, permits, safety walk — the DPR shows "Safety report not
     submitted" when there is none for the day
   Roles: the app's Safety Officer is the SOP's HSE Officer; the Site Engineer does those duties where no Safety Officer
   is named. Head – HSE and Cluster Head are not roles in the app: their steps go to the MD (to confirm with the owner). */
const SIR_TYPES = ['Near miss', 'Unsafe act', 'Unsafe condition', 'First aid', 'Medical treatment', 'Lost time injury', 'Dangerous occurrence', 'Fatality', 'Property damage', 'Fire', 'Environmental'];
const SIR_LV = {
  L1: { t: 'Low', rep: 24, inv: 3, inf: ['Site Engineer', 'Safety Officer'], close: 'Safety Officer', rev: 'PM – Civil', what: 'Unsafe act / condition, low-potential near miss, first aid' },
  L2: { t: 'Moderate', rep: 12, inv: 5, inf: ['Site Engineer', 'Safety Officer', 'PM – Civil', 'PM – Commercial'], close: 'Safety Officer', rev: 'PM – Civil', what: 'Medical treatment; damage < ₹50,000; moderate-potential near miss' },
  L3: { t: 'High', rep: 4, inv: 7, inf: ['Site Engineer', 'Safety Officer', 'PM – Civil', 'PM – Commercial', 'MD'], close: 'PM – Civil', rev: 'MD', what: 'Lost time injury; damage ₹50,000–₹5 lakh; high-potential near miss — the activity stops' },
  L4: { t: 'Major', rep: 2, inv: 7, inf: ['Site Engineer', 'Safety Officer', 'PM – Civil', 'PM – Commercial', 'MD'], close: 'MD', rev: 'MD', what: 'Serious injury; dangerous occurrence; damage > ₹5 lakh — the area stops; client informed' },
  L5: { t: 'Critical', rep: 2, inv: 15, inf: ['Site Engineer', 'Safety Officer', 'PM – Civil', 'PM – Commercial', 'MD'], close: 'MD', rev: 'MD', what: 'Fatality / multiple serious injuries / collapse — site stops; client, authorities and police informed' },
};
const sirLvOf = i => i.lvl || (/Lost|Injury/.test(i.type || '') ? 'L3' : /First aid/.test(i.type || '') ? 'L1' : 'L1');
const sirSt = i => i.status === 'Cancelled' ? 'Cancelled' : i.closed ? 'Closed' : (i.capa || []).length ? 'CAPA open' : i.inv ? 'Under investigation' : 'Reported';
const sirInvDue = i => addDays(incDate(i), SIR_LV[sirLvOf(i)].inv);
const canHse = () => ['Safety Officer', 'Site Engineer', 'PM – Civil', 'MD'].includes(S.role) || !roleLocked();
const lvPill = l => pill(l + ' ' + SIR_LV[l].t, LV_TONE[l]);

function sirForm(opts) {
  opts = opts || {}; const ps = projs().filter(p => p.stage >= 5); const pid = opts.pid && P(opts.pid) ? opts.pid : (dprOk(P(S.pf)) ? S.pf : (ps[0] || {}).id); if (!pid) { toast('No project on site yet'); return; }
  const p = P(pid); const W = S.wbs[pid]; const els = W ? W.els.filter(x => x.lvl === 2) : []; const date = opts.date || TODAY;
  const opt = (v, t, cur) => `<option value="${e(v)}" ${v === cur ? 'selected' : ''}>${e(t)}</option>`;
  const prow = i => `<tr><td class="m12"><input name="pn${i}" placeholder="Name" aria-label="Name"></td><td class="m6"><input name="pe${i}" placeholder="Employer / contractor" aria-label="Employer"></td><td class="m6"><input name="pt${i}" placeholder="Trade" aria-label="Trade"></td><td class="m6"><input name="pi${i}" placeholder="Injury & body part" aria-label="Injury"></td><td class="m6"><input name="ph${i}" placeholder="Treatment / hospital" aria-label="Treatment"></td></tr>`;
  modal('Safety incident report · SIR', rule(`<b>${e(p.code)} · ${e(p.short)}</b> — people first, then the scene, then the report. Choose the criticality by the actual or worst credible outcome; <b>when in doubt, one level higher</b>. The report posts to the DPR of the incident date and informs the people for its level.`) +
    `<div class="form">
      <div class="f"><label for="s-pid">Project</label><select id="s-pid" name="pid">${ps.map(x => opt(x.id, x.code + ' · ' + x.short, pid)).join('')}</select></div>
      <div class="f"><label for="s-date">Date of incident</label><input id="s-date" name="date" type="date" max="${TODAY}" value="${date}"></div>
      <div class="f"><label for="s-time">Time</label><input id="s-time" name="time" type="time" value="${nowHM()}"></div>
      <div class="f"><label for="s-type">Incident type</label><select id="s-type" name="type">${SIR_TYPES.map(t => opt(t, t, 'Near miss')).join('')}</select></div>
      <div class="f"><label for="s-lvl">Criticality</label><select id="s-lvl" name="lvl">${Object.entries(SIR_LV).map(([k, v]) => opt(k, k + ' – ' + v.t, 'L1')).join('')}</select><span class="hint" id="s-lvh"></span></div>
      <div class="f"><label for="s-wbs">Location – WBS element</label><select id="s-wbs" name="wbs"><option value="">—</option>${els.map(x => opt(x.c, x.c + ' ' + x.n, '')).join('')}</select></div>
      <div class="f"><label for="s-loc">Tower / floor / zone / grid</label><input id="s-loc" name="loc" required></div>
      <div class="f"><label for="s-act">Activity at the time</label><input id="s-act" name="act" placeholder="e.g. Shuttering removal, L5 slab"></div>
      <div class="f"><label for="s-ptw">PTW no. (if any)</label><input id="s-ptw" name="ptw"></div>
      <div class="f w"><label for="s-d">What happened — in sequence, facts only</label><textarea id="s-d" name="d" required></textarea></div>
      <div class="f w"><label>Person(s) involved</label><div class="tbl dprc"><table><thead><tr><th>Name</th><th>Employer</th><th>Trade</th><th>Injury / body part</th><th>Treatment / hospital</th></tr></thead><tbody id="s-pers">${prow(0)}</tbody></table></div><button type="button" class="btn sm" id="s-padd" style="margin-top:6px">+ Add person</button></div>
      <div class="f w"><label for="s-wit">Witnesses (name, employer, phone)</label><input id="s-wit" name="wit"></div>
      <div class="f w"><label for="s-fa">Immediate action taken</label><input id="s-fa" name="fa" placeholder="First aid, hospital, area cordoned, power isolated" required></div>
      <div class="f"><label for="s-stop">Work stopped?</label><select id="s-stop" name="stop">${['No', 'Yes – activity', 'Yes – area', 'Yes – whole site'].map(t => opt(t, t, 'No')).join('')}</select></div>
      <div class="f"><label for="s-stopa">Area / time stopped</label><input id="s-stopa" name="stopa"></div>
      ${phBox('sir', 'Photos — scene wide, close-up of the cause, equipment / PPE condition (at least 3)')}
    </div>`,
    f => {
      if (f.pid !== pid) { sirForm({ ...opts, pid: f.pid }); return false; }
      if (!f.date || f.date > TODAY) { toast('The incident date cannot be in the future'); return false; }
      if ((PHS.sir || []).length < 3) { toast(`Add at least 3 photos (${(PHS.sir || []).length} so far)`); return false; }
      const pers = []; for (let i = 0; f['pn' + i] != null; i++) { if (!(f['pn' + i] || '').trim()) continue; pers.push({ n: f['pn' + i].trim(), emp: (f['pe' + i] || '').trim(), trade: (f['pt' + i] || '').trim(), inj: (f['pi' + i] || '').trim(), tr: (f['ph' + i] || '').trim() }); }
      if (/injury|aid|treatment|fatal/i.test(f.type) && !pers.length) { toast('Enter the injured person'); return false; }
      const lv = SIR_LV[f.lvl]; const at = TODAY + ' ' + nowHM(); const by = stWho();
      const pre = 'SIR/' + stCode(pid) + '/' + fyOf(f.date) + '/'; const id = pre + String(nextNo(S.incidents.map(x => x.id), pre, 1)).padStart(3, '0');
      const el = f.wbs ? wbsElOf(pid, f.wbs) : null; const dt = f.date + ' ' + (f.time || '00:00');
      const hrs = (new Date(TODAY + 'T' + nowHM()) - new Date(dt.replace(' ', 'T'))) / 36e5; const onTime = hrs <= lv.rep;
      const dpr = S.dprs.find(d => d.pid === pid && d.date === f.date);
      const inc = { id, pid, date: f.date, dt, at, lvl: f.lvl, type: f.type, loc: [f.loc, el ? el.c + ' ' + el.n : ''].filter(Boolean).join(' · '), wbs: f.wbs || '', act: f.act || '', ptw: f.ptw || '', d: f.d.trim(), persons: pers, who: pers.map(x => x.n + (x.emp ? ' / ' + x.emp : '')).join('; ') || '—', wit: f.wit || '', fa: f.fa, stop: f.stop + (f.stopa ? ' – ' + f.stopa : ''),
        inf: lv.inf.map(r => r + (PEOPLE[r] ? ' (' + PEOPLE[r] + ')' : '')).join(', ') + ' · ' + nowHM(), cause: 'Under investigation', ca: 'Investigation within ' + lv.inv + ' days', closed: null, by, onTime, imgs: phGet('sir'), capa: [], hist: [{ at, by, ev: 'Reported (' + f.lvl + ')' }], lateRep: dpr && dpr.subAt ? 1 : 0 };
      S.incidents.unshift(inc);
      if (dpr) { dpr.incIds = [...new Set([...(dpr.incIds || []), id])]; dpr.noInc = 0; dpr.safety = incOn(pid, f.date).map(i => `${i.id}: ${i.type}${i.lvl ? ' ' + i.lvl : ''} – ${String(i.d || '').slice(0, 150)}`).join('; ') + (inc.lateRep ? ' (late reported)' : ''); }
      const sf = S.safety[pid]; if (sf) { if (f.type === 'Near miss') sf.nm++; if (f.type === 'First aid') sf.fa++; if (f.type === 'Lost time injury') { sf.lti++; sf.safeDays = 0; } }
      log(`Safety incident ${id} reported – ${f.type} ${f.lvl}${inc.lateRep ? ' (late — after the DPR of ' + fds(f.date) + ')' : ''}${onTime ? '' : ' (reported after the ' + lv.rep + ' h limit)'}`, pid, 'Safety');
      toast(`${id} reported · informed: ${lv.inf.join(', ')}${inc.lateRep ? ' · posted to the DPR of ' + fds(f.date) + ' as late reported' : ''}`);
      if (opts.after) { save(); ovBack(); opts.after(inc); return false; }
    }, 'Submit report');
  phInit('sir', []);
  const fm = document.getElementById('mform'); if (!fm) return;
  const lh = () => { const v = SIR_LV[fm.lvl.value]; document.getElementById('s-lvh').textContent = `${v.what}. Report within ${v.rep} h · informs ${v.inf.join(', ')} · investigation ${v.inv} days`; }; fm.lvl.addEventListener('change', lh); lh();
  let n = 1; fm.querySelector('#s-padd').addEventListener('click', () => { fm.querySelector('#s-pers').insertAdjacentHTML('beforeend', prow(n++)); if (typeof labelTables === 'function') labelTables(fm); });
  fm.pid.addEventListener('change', () => sirForm({ ...opts, pid: fm.pid.value }));
}

/* incident record: investigation, CAPA and closure */
function sirView(i) {
  const lv = sirLvOf(i); const L = SIR_LV[lv]; const st = sirSt(i); const kv = (a, b) => b ? `<div class="spread"><span class="sm muted">${a}</span><span class="sm" style="text-align:right;max-width:70%">${b}</span></div>` : '';
  const capa = i.capa || []; const allDone = capa.length && capa.every(c => c.done);
  const can = canHse(); const canClose = S.role === L.close || S.role === 'MD' || !roleLocked();
  drawer('Incident ' + e(i.id), `<div class="stack">${rule(`${lvPill(lv)} ${e(i.type)} · ${e(pname(i.pid))} · ${fdt(i.dt)} · ${pill(st, st === 'Closed' ? 'good' : st === 'Cancelled' ? '' : 'warn')}${i.lateRep ? ' ' + pill('Late reported', 'bad') : ''}`)}
    ${kv('What happened', e(i.d))}${kv('Location', e(i.loc))}${kv('Activity', e(i.act))}${kv('PTW', e(i.ptw))}${kv('Person(s)', e(i.who))}${kv('Witnesses', e(i.wit))}${kv('Immediate action', e(i.fa))}${kv('Work stopped', e(i.stop))}${kv('Informed', e(i.inf))}${kv('Reported by', e((i.by || '—') + (i.at ? ' · ' + fdt(i.at) : '')) + (i.onTime === false ? ' ' + pill('after the time limit', 'bad') : ''))}
    ${(i.persons || []).length ? table([{ t: 'Name', k: 'n' }, { t: 'Employer', k: 'emp' }, { t: 'Trade', k: 'trade' }, { t: 'Injury', k: 'inj' }, { t: 'Treatment', k: 'tr' }], i.persons) : ''}
    <div class="code">INVESTIGATION ${i.inv ? '' : '— due ' + fds(sirInvDue(i))}</div>
    ${i.inv ? `${kv('Immediate cause', e(i.inv.imm))}${kv('Underlying causes', e(i.inv.und))}${kv('Root cause', e(i.inv.root))}${kv('PTW / JSA in place', e(i.inv.ptw))}${kv('PPE provided and used', e(i.inv.ppe))}${kv('Conclusions', e(i.inv.conc))}${kv('By', e(i.inv.by + ' · ' + fdt(i.inv.at)) + ' · review: ' + e(L.rev))}` : `<div class="sm muted">Not investigated yet. Led by ${lv === 'L1' || lv === 'L2' ? 'the Safety Officer' : 'PM – Civil with the Safety Officer'}; reviewed by ${e(L.rev)}.</div>`}
    <div class="code">CORRECTIVE & PREVENTIVE ACTIONS (CAPA)</div>
    ${capa.length ? table([{ t: 'Action', f: c => `<b>${e(c.a)}</b><div class="sm muted">${e(c.type)} · ${e(c.ctl)}</div>` }, { t: 'Owner / due', f: c => `<span class="sm">${e(c.own)}<br>${fds(c.due)}</span>` }, { t: '', f: c => c.done ? pill('Done ' + fds(c.done), 'good') + (c.ev ? `<div class="sm muted">${e(c.ev)}</div>` : '') : (can && st !== 'Closed' ? `<button class="btn sm" data-act="capaDone" data-id="${e(i.id)}" data-i="${capa.indexOf(c)}">Mark done</button>` : pill(c.due < TODAY ? 'Overdue' : 'Open', c.due < TODAY ? 'bad' : 'warn')) }], capa) : '<div class="sm muted">No actions yet.</div>'}
    ${(i.imgs || []).length ? '<div class="code">PHOTOS</div>' + `<div class="gallery">${i.imgs.map((im, k) => `<figure><img src="${im.src}" alt="${e(im.cap || 'Photo')}" data-act="incImg" data-id="${e(i.id)}" data-i="${k}"><figcaption>${e(im.cap || '')}<small>${fdt(im.at || '')}</small></figcaption></figure>`).join('')}</div>` : ''}
    ${(i.hist || []).length ? `<div class="sm muted">${i.hist.map(h => `${fdt(h.at)} · ${e(h.ev)} by ${e(h.by || '—')}`).join(' → ')}</div>` : ''}
    ${st === 'Closed' || st === 'Cancelled' ? '' : `<div class="row" style="gap:6px;flex-wrap:wrap">${can ? `<button class="btn sm pri" data-act="sirInv" data-id="${e(i.id)}">${i.inv ? 'Update investigation' : 'Record investigation'}</button><button class="btn sm" data-act="capaAdd" data-id="${e(i.id)}">+ CAPA action</button>` : ''}${allDone && canClose ? `<button class="btn sm good" data-act="sirClose" data-id="${e(i.id)}">Close incident (${e(L.close)})</button>` : capa.length && !allDone ? '<span class="sm muted">Closes when every action is done.</span>' : ''}${(S.role === 'Safety Officer' || S.role === 'MD' || !roleLocked()) ? `<button class="btn sm bad" data-act="sirCancel" data-id="${e(i.id)}">Cancel (logged wrongly)</button>` : ''}</div>`}</div>`);
}
const sirReopen = id => { const i = S.incidents.find(x => x.id === id); if (i) { save(); closeOv(); sirView(i); } };
Object.assign(ACT15, {
  newInc: () => sirForm({}), newSir: () => sirForm({}), newSafRep: () => safRepForm({}),
  incView: d => { const i = S.incidents.find(x => x.id === d.id); if (i) sirView(i); },
  incImg: d => { const i = S.incidents.find(x => x.id === d.id); const im = i && (i.imgs || [])[+d.i]; if (im) drawer(e(im.cap || 'Photo'), `<img src="${im.src}" alt="${e(im.cap || 'Photo')}" style="width:100%;border-radius:8px">`); },
  sirInv: d => { const i = S.incidents.find(x => x.id === d.id); if (!i) return; const v = i.inv || {};
    modal('Investigation · ' + e(i.id), rule(`Find causes at three levels. ${sirLvOf(i) === 'L1' || sirLvOf(i) === 'L2' ? 'Use 5-Why.' : 'Use 5-Why and fishbone.'} Reviewed by ${SIR_LV[sirLvOf(i)].rev}.`) + fields([{ k: 'imm', l: 'Immediate cause (unsafe act / condition)', v: v.imm, req: 1, w: 1 }, { k: 'und', l: 'Underlying causes (supervision, training, equipment, method, planning)', v: v.und, w: 1 }, { k: 'root', l: 'Root cause (system or management gap)', v: v.root, req: 1, w: 1 }, { k: 'ptw', l: 'Was a PTW / JSA required and in place?', v: v.ptw }, { k: 'ppe', l: 'Was PPE provided and used?', v: v.ppe }, { k: 'conc', l: 'Conclusions', type: 'textarea', v: v.conc, w: 1 }]),
      f => { i.inv = { imm: f.imm, und: f.und, root: f.root, ptw: f.ptw, ppe: f.ppe, conc: f.conc, by: stWho(), at: TODAY + ' ' + nowHM() }; i.cause = f.root; i.hist = (i.hist || []).concat([{ at: i.inv.at, by: i.inv.by, ev: 'Investigation recorded' }]); log(`${i.id}: investigation recorded`, i.pid, 'Safety'); setTimeout(() => sirReopen(i.id), 0); }, 'Save investigation'); },
  capaAdd: d => { const i = S.incidents.find(x => x.id === d.id); if (!i) return; const hi = !['L1', 'L2'].includes(sirLvOf(i));
    modal('CAPA action · ' + e(i.id), rule('Each action has an owner, a due date and the evidence that proves it. Follow the control order: eliminate → substitute → engineering → administrative → PPE.' + (hi ? ' <b>For L3 and above, PPE-only or “worker counselled” actions are not accepted alone.</b>' : '')) + fields([{ k: 'a', l: 'Action', req: 1, w: 1 }, { k: 'type', l: 'Type', type: 'select', o: ['Corrective', 'Preventive'] }, { k: 'ctl', l: 'Control level', type: 'select', o: ['Eliminate', 'Substitute', 'Engineering', 'Administrative', 'PPE'] }, { k: 'own', l: 'Owner', req: 1, v: PEOPLE['Site Engineer'] }, { k: 'due', l: 'Due date', type: 'date', req: 1, v: addDays(TODAY, 3) }, { k: 'ev', l: 'Evidence needed', v: 'Photo of the action on site' }]),
      f => { const capa = i.capa = i.capa || []; const next = capa.concat([{ a: f.a, type: f.type, ctl: f.ctl }]);
        if (hi && next.every(c => c.ctl === 'PPE' || /counsel/i.test(c.a))) { toast('L3 and above: add an engineering or administrative action as well — PPE or counselling alone is not accepted'); }
        capa.push({ a: f.a, type: f.type, ctl: f.ctl, own: f.own, due: f.due, evReq: f.ev, done: null }); i.ca = capa.map(c => c.a).join('; '); i.hist = (i.hist || []).concat([{ at: TODAY + ' ' + nowHM(), by: stWho(), ev: 'CAPA added' }]); log(`${i.id}: CAPA added – ${f.a}`, i.pid, 'Safety'); setTimeout(() => sirReopen(i.id), 0); }, 'Add action'); },
  capaDone: d => { const i = S.incidents.find(x => x.id === d.id); const c = i && (i.capa || [])[+d.i]; if (!c) return;
    modal('Action done · ' + e(i.id), rule(`<b>${e(c.a)}</b> — verify on site and attach the evidence (${e(c.evReq || 'photo')}).`) + `<div class="form"><div class="f w"><label for="f-ev">Evidence note</label><input id="f-ev" name="ev" required></div>${phBox('capa', 'Evidence photo (required)')}</div>`,
      f => { if (!(PHS.capa || []).length) { toast('Add the evidence photo'); return false; } c.done = TODAY; c.ev = f.ev; c.evImgs = phGet('capa'); c.by = stWho(); i.hist = (i.hist || []).concat([{ at: TODAY + ' ' + nowHM(), by: c.by, ev: 'CAPA done – ' + c.a }]); setTimeout(() => sirReopen(i.id), 0); }, 'Mark done'); phInit('capa', []); },
  sirClose: d => { const i = S.incidents.find(x => x.id === d.id); if (!i) return; if (!i.inv) { toast('Record the investigation first'); return; } if (!(i.capa || []).length || i.capa.some(c => !c.done)) { toast('Every CAPA action must be done first'); return; }
    i.closed = TODAY; i.closedBy = stWho(); i.hist = (i.hist || []).concat([{ at: TODAY + ' ' + nowHM(), by: i.closedBy, ev: 'Closed' }]); log(`${i.id} closed`, i.pid, 'Safety'); toast(i.id + ' closed' + (['L3', 'L4', 'L5'].includes(sirLvOf(i)) ? ' · issue the safety alert to all projects within 7 days' : '')); closeOv(); rerender(); },
  sirCancel: d => { const i = S.incidents.find(x => x.id === d.id); if (!i) return; modal('Cancel incident · ' + e(i.id), rule('Incidents are never deleted. A wrongly logged entry is cancelled with a reason and stays visible in history.') + fields([{ k: 'r', l: 'Reason', req: 1, w: 1 }]), f => { i.status = 'Cancelled'; i.cancel = f.r; i.hist = (i.hist || []).concat([{ at: TODAY + ' ' + nowHM(), by: stWho(), ev: 'Cancelled – ' + f.r }]); log(`${i.id} cancelled – ${f.r}`, i.pid, 'Safety'); }, 'Cancel incident'); },
});

/* daily safety report */
function safRepForm(opts) {
  opts = opts || {}; const ps = projs().filter(dprOk); const pid = opts.pid && P(opts.pid) ? opts.pid : (dprOk(P(S.pf)) ? S.pf : (ps[0] || {}).id); if (!pid) { toast('No project on site yet'); return; }
  const date = opts.date || TODAY; const ex = safRepOn(pid, date); const v = (k, dflt) => ex && ex[k] != null ? ex[k] : dflt;
  modal('Daily safety report · ' + e(P(pid).short) + ' · ' + fd(date), rule('Toolbox talk before the shift, PPE check at the gate, permits, and the daily safety walk. It feeds the safety summary of the DPR.') + fields([
    { k: 'tbt', l: 'Toolbox talk held?', type: 'select', o: ['Yes', 'No'], v: v('tbt', 1) ? 'Yes' : 'No' }, { k: 'tbtTopic', l: 'Topic', v: v('tbtTopic', '') }, { k: 'tbtN', l: 'Attendance (nos)', type: 'number', v: v('tbtN', '') },
    { k: 'ppe', l: 'PPE check at gate', type: 'select', o: ['OK', 'Issues found'], v: v('ppe', 'OK') }, { k: 'ptw', l: 'Permits issued today', type: 'number', v: v('ptw', 0) }, { k: 'ptwC', l: 'Permits closed today', type: 'number', v: v('ptwC', 0) },
    { k: 'walk', l: 'Safety walk done?', type: 'select', o: ['Yes', 'No'], v: v('walk', 1) ? 'Yes' : 'No' }, { k: 'unsafe', l: 'Unsafe acts / conditions found (nos)', type: 'number', v: v('unsafe', 0) }, { k: 'notes', l: 'Notes (unsafe conditions are logged as L1 incidents)', type: 'textarea', v: v('notes', ''), w: 1 }]) + `<div class="form">${phBox('saf', 'Toolbox talk photo (optional)')}</div>`,
    f => { if (f.tbt === 'Yes' && !(f.tbtTopic || '').trim()) { toast('Enter the toolbox talk topic'); return false; }
      const r = { id: 'SDR/' + stCode(pid) + '/' + date, pid, date, by: stWho(), at: TODAY + ' ' + nowHM(), tbt: f.tbt === 'Yes' ? 1 : 0, tbtTopic: f.tbtTopic || '', tbtN: +f.tbtN || 0, ppe: f.ppe, ptw: +f.ptw || 0, ptwC: +f.ptwC || 0, walk: f.walk === 'Yes' ? 1 : 0, unsafe: +f.unsafe || 0, notes: f.notes || '', imgs: phGet('saf') };
      S.safDaily = (S.safDaily || []).filter(x => x.id !== r.id); S.safDaily.unshift(r); const sf = S.safety[pid]; if (sf && r.tbt && !ex) sf.toolbox++;
      log(`Daily safety report ${fds(date)} – ${P(pid).short}`, pid, 'Safety'); toast('Daily safety report saved' + (r.unsafe ? ' · log the unsafe conditions as L1 incidents' : ''));
      if (opts.after) { save(); ovBack(); opts.after(r); return false; } }, ex ? 'Update' : 'Save report');
  phInit('saf', ex ? ex.imgs : []);
}

/* alerts: late investigations and overdue CAPAs escalate (owner → PM – Civil after 1 day → Head – HSE (MD) after 7 → Director after 15) */
ALERT_HOOKS.push(add => {
  (S.incidents || []).filter(i => !i.closed && i.status !== 'Cancelled' && entOk(P(i.pid))).forEach(i => { const lv = sirLvOf(i);
    if (['L4', 'L5'].includes(lv)) add('critical', i.pid, `${i.id}: ${lv} ${i.type} – ${String(i.d).slice(0, 80)} — open`, 'MG-SOP-HSE-003: L4–L5 — area stops; restart needs written clearance', 'MD', 'S-07');
    if (!i.inv && TODAY > sirInvDue(i)) add(['L1', 'L2'].includes(lv) ? 'medium' : 'high', i.pid, `${i.id}: investigation overdue (due ${fds(sirInvDue(i))}) – ${i.type} ${lv}`, `Investigation within ${SIR_LV[lv].inv} days for ${lv}`, ['L1', 'L2'].includes(lv) ? 'Safety Officer' : 'PM – Civil', 'S-07');
    (i.capa || []).filter(c => !c.done && c.due < TODAY).forEach(c => { const late = diff(c.due, TODAY); add(late > 15 ? 'critical' : late > 7 ? 'high' : 'medium', i.pid, `${i.id}: CAPA “${c.a}” overdue ${late} day${late > 1 ? 's' : ''} (owner ${c.own})`, 'Overdue CAPA: owner → PM – Civil after 1 day → Head – HSE after 7 → Director after 15', late > 15 ? 'MD' : late > 7 ? 'MD' : 'PM – Civil', 'S-07'); }); });
  projs().filter(p => p.stage === 7).forEach(p => { const y = addDays(TODAY, -1); if (dow(y) !== 0 && S.dprs.some(d => d.pid === p.id && d.date === y) && !safRepOn(p.id, y) && (S.safDaily || []).some(r => r.pid === p.id)) add('medium', p.id, `Daily safety report not submitted for ${fds(y)}`, 'Toolbox talk, PPE check and safety walk recorded daily', 'Safety Officer', 'S-04'); });
});
/* the people informed for the level get the report in their notifications */
NTF_HOOKS.push(out => { const lim = addDays(TODAY, -7);
  (S.incidents || []).filter(i => i.lvl && i.status !== 'Cancelled' && !i.closed && incDate(i) >= lim && entOk(P(i.pid)) && SIR_LV[i.lvl].inf.includes(S.role) && i.by !== myEscName()).forEach(i => out.push({ key: 'SIR|' + i.id, at: i.at, mine: 0,
    a: { id: i.id, pseudo: 1, kind: 'sir', pid: i.pid, status: 'Pending', t: `Safety incident ${i.id}: ${i.type} ${i.lvl}${i.lateRep ? ' (late reported)' : ''} – ${String(i.d).slice(0, 80)}`, from: i.by, at: i.at, ntfAct: `<button type="button" class="btn sm" data-act="incView" data-id="${e(i.id)}">Open report</button>` } })); });

/* Safety page: new buttons, incident register (T4) and daily safety reports */
const _vSafety5 = V.safety;
V.safety = () => {
  let s = _vSafety5().replace('<button class="btn pri" data-act="newInc">+ Report incident</button>', '<button class="btn" data-act="newSafRep">+ Daily safety report</button><button class="btn pri" data-act="newSir">+ Incident report</button>');
  const L = inPf(S.incidents || []);
  const reg = card('Incident register ' + code('S-07') + ' · MG-SOP-HSE-003', table([
    { t: 'No.', f: i => `<a href="#" class="code" data-act="incView" data-id="${e(i.id)}" style="color:var(--accent)">${e(i.id)}</a><div class="sm muted">${fdt(i.dt)}</div>` },
    { t: 'Type / level', f: i => `${e(i.type)}<div>${i.lvl ? lvPill(i.lvl) : ''}${i.lateRep ? ' ' + pill('Late reported', 'bad') : ''}</div>` },
    { t: 'What happened', f: i => `<b>${e(String(i.d || '').slice(0, 120))}</b><div class="sm muted">${e(pname(i.pid))} · ${e(i.loc || '')}${i.who && i.who !== '—' ? ' · ' + e(i.who) : ''}</div>` },
    { t: 'Root cause → action', f: i => `<span class="sm">${e(i.cause || '—')} → ${e(i.ca || '—')}</span>` },
    { t: 'CAPA', num: 1, f: i => (i.capa || []).length ? `${i.capa.filter(c => !c.done).length} / ${i.capa.length}` : '—' },
    { t: 'Status', f: i => { const st = sirSt(i); return pill(st, st === 'Closed' ? 'good' : st === 'Cancelled' ? '' : 'warn') + (!i.inv && !i.closed && i.status !== 'Cancelled' && i.lvl ? `<div class="sm ${TODAY > sirInvDue(i) ? '' : 'muted'}" style="${TODAY > sirInvDue(i) ? 'color:var(--bad)' : ''}">investigation due ${fds(sirInvDue(i))}</div>` : ''); } }], L), `<button class="btn sm pri" data-act="newSir">+ Incident report</button>`, true);
  const days = [0, 1, 2, 3, 4, 5, 6].map(k => addDays(TODAY, -k)).filter(x => dow(x) !== 0);
  const ps = projs().filter(p => p.stage === 7 && (S.pf === 'ALL' || p.id === S.pf));
  const dr = card('Daily safety reports — last 7 days ' + code('S-04'), table([{ t: 'Project', f: p => `<b>${e(p.short)}</b>` }, ...days.map(x => ({ t: fds(x), f: p => { const r = safRepOn(p.id, x); return r ? `<span title="${e(r.tbtTopic)}" style="color:var(--good)">✓</span>${r.unsafe ? ` <span class="sm" style="color:var(--warn)">${r.unsafe}</span>` : ''}` : '<span class="muted">—</span>'; } }))], ps), `<button class="btn sm" data-act="newSafRep">+ Daily safety report</button>`, true);
  const i = s.indexOf('<section class="card"><header><h3>Incident &amp; Near-miss Register'); const j = i >= 0 ? i : s.indexOf('<section class="card"><header><h3>Incident & Near-miss Register');
  return j >= 0 ? s.slice(0, j) + reg + dr : s + reg + dr;
};
