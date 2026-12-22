/* ================= Settings kept per company (owner, 22 Dec 2026: "Keep Settings company wise") =================
   Before this, Matri Globe and Vardan shared one copy of these settings, so a change for one changed the other.
   Now each company keeps its own copy, stored as "<key>_<company code>" (e.g. doa_EPC, doa_INH), and the old name
   (S.doa, S.roleAcc …) reads and writes the copy of the company that is open (S.ent). All existing code keeps
   using S.doa etc. unchanged.

   First run after the update: each company gets an exact copy of the shared value it had, so nothing changes on
   day one. The old shared value stays untouched on the server (older app versions still read it) and is no longer
   synced by this version.

   The settings that follow the company:
     doa        approval limits and purchase rules             roleAcc     which pages each role can open
     wbsT       WBS templates                                  raciT       standard RACI
     clMaster   inspection / safety / handover checklists      taskCfg     task types and time limits
     rateP      defaults for a new rate analysis               rateLib     standard rate analyses
     rateMaster basic rates                                    vendors     vendors & subcontractors
   Already per company before: company details and document codes (settings[ent], docCodes), punch-in sites,
   Sales & CRM settings (Vardan only). Equipment belongs to a project, so it already follows the project's company.
   Users stay one list: a person can work for both companies; their companies are set on the user. */
const ENT_KEYS = ['doa', 'roleAcc', 'wbsT', 'raciT', 'clMaster', 'taskCfg', 'rateP', 'rateLib', 'rateMaster', 'vendors'];
const ENT_ADMIN = ['doa', 'roleAcc']; // only the administrator may change these (also checked on the server)
let ENT_LEGACY = null; // on the company server: the old shared values, used once to give each company its first copy
const entCodes = () => { try { return Object.keys(ACCT); } catch (x) { return ['EPC', 'INH']; } };
const entKey = (k, ent) => k + '_' + ent;
const entCur = o => (o && o.ent && /^[A-Z][A-Z0-9]{0,9}$/.test(o.ent)) ? o.ent : entCodes()[0];
const entClone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
function entBind(o) {
  if (!o || typeof o !== 'object') return o;
  ENT_KEYS.forEach(k => {
    const d = Object.getOwnPropertyDescriptor(o, k);
    if (d && d.get) return; // already in place
    const legacy = d ? d.value : (ENT_LEGACY && Object.prototype.hasOwnProperty.call(ENT_LEGACY, k) ? ENT_LEGACY[k] : undefined);
    if (d) delete o[k];
    const codes = entCodes();
    /* a company without its own copy starts from the old shared value, or else from the first company that has one */
    const from = legacy !== undefined ? legacy : (codes.map(c => o[entKey(k, c)]).find(v => v !== undefined));
    if (from !== undefined) codes.forEach(c => { if (o[entKey(k, c)] === undefined) o[entKey(k, c)] = entClone(from); });
    Object.defineProperty(o, k, { configurable: true, enumerable: false,
      get() { return this[entKey(k, entCur(this))]; },
      set(v) { this[entKey(k, entCur(this))] = v; } });
  });
  return o;
}
/* the value of a setting for a given company, whichever company is open */
const entGet = (k, ent) => S[entKey(k, ent || entCur(S))];
