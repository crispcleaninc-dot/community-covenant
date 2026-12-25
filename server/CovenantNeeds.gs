/******************************************************************************
 * COVENANT MEMBER CONNECTOR v1.0 (2026-12-25) — ADDITIVE. Nothing else is edited:
 * adds its own names to CCX.BRIDGE. Must stay AFTER CovenantConnect.gs and
 * CovenantPrefs.gs in the Apps Script file list (it uses ccxSheet_, ccxTeamOk_,
 * ccxHasCrisis_, cvpCount_, getRootFolder_ and GMAIL_ADDRESS from those files).
 *
 * "I have a need"   -> needSubmit   -> sheet "Covenant — Needs" (PRIVATE: team only)
 * "I want to help"  -> helperSubmit -> sheet "Covenant — Helpers" (PRIVATE: team only)
 * Public board      -> needsBoard   -> counts by type only. No names, places, amounts
 *                      or stories ever leave the sheet.
 * Team page         -> teamNeeds / teamNeedUpdate (TEAM_PIN), plus teamHelpers.
 * Proof photos go to Drive folder "Covenant — Needs Proof" inside the app's root folder.
 * Biblical guardrails built in: real need measured (Acts 4:35), handled by appointed
 * people (Acts 6:3), family/church/programs first (1 Tim 5:4,8), work part of the plan
 * (2 Thess 3:10), honest records (2 Cor 8:21). Pay the provider, not cash, when possible.
 ******************************************************************************/
var CCN = {
  NEEDS: 'Covenant — Needs',
  HELPERS: 'Covenant — Helpers',
  PROOF: 'Covenant — Needs Proof',
  NEED_HEAD: ['Ref', 'Submitted', 'Name', 'Email', 'Phone / WhatsApp', 'Country', 'City / State', 'Type of need', 'What is needed',
    'Currency', 'Amount', 'Amount in US$ (their estimate)', 'Due by', 'Grows if unpaid?', 'How it grows', 'People in household',
    'Monthly income', 'Work / job', 'Already asked (family, church, programs)', 'Skills / work they can do', 'Prayer request',
    'Proof (bill/invoice photo)', 'Who to pay (provider)', 'Signed in', 'Status', 'Amount met', 'Team notes', 'Last updated'],
  HELP_HEAD: ['Submitted', 'Name', 'Email', 'Phone / WhatsApp', 'Country', 'City / State', 'How I can help', 'Types of need I can help with',
    'Skills / job leads / connections', 'Notes', 'Signed in', 'Status', 'Team notes'],
  TYPES: ['Medical', 'Rent / housing', 'Food', 'Utilities', 'School fees', 'Transport', 'Loan / debt', 'Funeral', 'Work / income', 'Other'],
  STATUS: ['New', 'Reviewing', 'Verified', 'Partly met', 'Met', 'Closed'],
  HELP_WAYS: ['Pray', 'Give money', 'Job leads / work', 'Skills / services', 'Connections / referrals', 'Visit or call']
};
if (typeof CCX !== 'undefined' && CCX.BRIDGE) ['needSubmit', 'helperSubmit', 'needsBoard', 'teamNeeds', 'teamNeedUpdate', 'teamHelpers'].forEach(function (n) { if (CCX.BRIDGE.indexOf(n) === -1) CCX.BRIDGE.push(n); });

function ccnNeeds_() { return ccxSheet_(CCN.NEEDS, CCN.NEED_HEAD); }
function ccnHelpers_() { return ccxSheet_(CCN.HELPERS, CCN.HELP_HEAD); }
function ccnStr_(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n || 500); }
function ccnNum_(v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, '')); return isFinite(n) ? Math.round(n * 100) / 100 : ''; }
function ccnType_(t) { t = ccnStr_(t, 40); return CCN.TYPES.indexOf(t) !== -1 ? t : 'Other'; }
function ccnRef_() { return 'N' + Utilities.formatDate(new Date(), 'America/New_York', 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 4).toUpperCase(); }
function ccnProofFolder_() {
  var root = getRootFolder_(), it = root.getFoldersByName(CCN.PROOF);
  return it.hasNext() ? it.next() : root.createFolder(CCN.PROOF);
}
function ccnSaveProof_(dataUrl, ref) {
  var m = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m || m[3].length > 4000000) return '';
  var blob = Utilities.newBlob(Utilities.base64Decode(m[3]), m[1], ref + '-proof.' + (m[2] === 'jpeg' ? 'jpg' : m[2]));
  return ccnProofFolder_().createFile(blob).getUrl(); // stays private (not shared)
}

/** Member: declare a need. Works signed in or not (contact needed so the team can follow up). */
function needSubmit(f, proof) {
  var x = ccxSession_(arguments), a = x.args, s = x.s;
  f = a[0] || {}; proof = a[1] || '';
  var email = ccnStr_(f.email, 120).toLowerCase(), phone = ccnStr_(f.phone, 40), name = ccnStr_(f.name, 80);
  if (!name) return { success: false, message: 'Please add your name so the team knows who to pray for.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && phone.replace(/\D/g, '').length < 7) return { success: false, message: 'Please add an email or a phone / WhatsApp number so the team can reach you.' };
  if (!ccnStr_(f.what, 10)) return { success: false, message: 'Please tell us what is needed.' };
  if (!f.agree) return { success: false, message: 'Please check the box to agree to how the Member Connector works.' };
  var key = 'ccn:' + (email || phone.replace(/\D/g, ''));
  if (cvpCount_(key, 86400) > 3 || cvpCount_('ccn:all', 3600) > 200) return { success: false, message: 'You have already sent a need today. The team will review it and reach out.' };
  var ref = ccnRef_(), signed = !!(s && email && s.e === email);
  var text = [f.what, f.prayer, f.asked].join(' ');
  var crisis = ccxHasCrisis_(text);
  var proofUrl = ''; try { proofUrl = ccnSaveProof_(proof, ref); } catch (e) {}
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    ccnNeeds_().appendRow([ref, new Date(), name, email, phone, ccnStr_(f.country, 60), ccnStr_(f.city, 80), ccnType_(f.type), ccnStr_(f.what, 1500),
      ccnStr_(f.currency, 12).toUpperCase(), ccnNum_(f.amount), ccnNum_(f.usd), ccnStr_(f.due, 20), ccnStr_(f.grows, 10), ccnStr_(f.growsHow, 300),
      ccnNum_(f.household), ccnStr_(f.income, 80), ccnStr_(f.job, 200), ccnStr_(f.asked, 800), ccnStr_(f.skills, 500), ccnStr_(f.prayer, 1000),
      proofUrl, ccnStr_(f.payee, 300), signed ? 'yes' : 'no', crisis ? 'URGENT' : 'New', '', '', new Date()]);
  } finally { lock.releaseLock(); }
  try {
    GmailApp.sendEmail(GMAIL_ADDRESS, (crisis ? 'URGENT — ' : '') + 'Member Connector — new need ' + ref + ' (' + ccnType_(f.type) + ')',
      name + ' (' + (email || phone) + ', ' + (signed ? 'signed in' : 'not signed in') + ') declared a need.\n\nType: ' + ccnType_(f.type) +
      '\nAmount: ' + ccnStr_(f.currency, 12) + ' ' + ccnNum_(f.amount) + (f.usd ? ' (about US$' + ccnNum_(f.usd) + ')' : '') + '\nDue: ' + ccnStr_(f.due, 20) +
      '\n\nWhat is needed:\n' + ccnStr_(f.what, 1500) + (crisis ? '\n\nTHIS MAY BE A CRISIS. They were shown 988 / Crisis Text Line. Please reach out personally now.' : '') +
      '\n\nReview it on the team page (Member Connector): ' + ccxSite_() + 'team.html');
  } catch (e) {}
  return { success: true, ref: ref, crisis: !!crisis };
}

/** Member: offer to help. */
function helperSubmit(f) {
  var x = ccxSession_(arguments), a = x.args, s = x.s; f = a[0] || {};
  var email = ccnStr_(f.email, 120).toLowerCase(), phone = ccnStr_(f.phone, 40), name = ccnStr_(f.name, 80);
  if (!name) return { success: false, message: 'Please add your name.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && phone.replace(/\D/g, '').length < 7) return { success: false, message: 'Please add an email or a phone / WhatsApp number.' };
  var ways = (Array.isArray(f.ways) ? f.ways : []).filter(function (w) { return CCN.HELP_WAYS.indexOf(w) !== -1; });
  if (!ways.length) return { success: false, message: 'Pick at least one way you can help.' };
  if (cvpCount_('ccnh:' + (email || phone), 86400) > 3) return { success: false, message: 'Thank you — we already have your offer. The team will reach out.' };
  var types = (Array.isArray(f.types) ? f.types : []).map(ccnType_);
  var signed = !!(s && email && s.e === email);
  ccnHelpers_().appendRow([new Date(), name, email, phone, ccnStr_(f.country, 60), ccnStr_(f.city, 80), ways.join(', '), types.join(', '),
    ccnStr_(f.skills, 800), ccnStr_(f.notes, 800), signed ? 'yes' : 'no', 'New', '']);
  try { GmailApp.sendEmail(GMAIL_ADDRESS, 'Member Connector — new helper: ' + name, name + ' (' + (email || phone) + ') offered: ' + ways.join(', ') + (types.length ? '\nFor: ' + types.join(', ') : '') + '\n\n' + ccnStr_(f.skills, 800) + '\n\n' + ccxSite_() + 'team.html'); } catch (e) {}
  return { success: true };
}

/** Public board: counts by type only. No names, places, amounts or stories. Cached 5 minutes. */
function needsBoard() {
  var c = CacheService.getScriptCache(), hit = c.get('ccn:board');
  if (hit) return JSON.parse(hit);
  var v = ccnNeeds_().getDataRange().getValues(), by = {}, placed = 0, met = 0, progress = 0, recent = [];
  CCN.TYPES.forEach(function (t) { by[t] = { placed: 0, met: 0 }; });
  for (var i = 1; i < v.length; i++) {
    var st = String(v[i][24] || 'New'); if (st === 'Closed') continue;
    var t = ccnType_(v[i][7]); placed++; by[t].placed++;
    if (st === 'Met') { met++; by[t].met++; } else if (st === 'Partly met' || st === 'Verified') progress++;
    var when = v[i][27] instanceof Date ? v[i][27] : (v[i][1] instanceof Date ? v[i][1] : null);
    recent.push({ type: t, met: st === 'Met', at: when ? when.toISOString() : '' });
  }
  recent.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
  var out = { success: true, placed: placed, met: met, inProgress: progress, byType: by, recent: recent.slice(0, 12), types: CCN.TYPES };
  c.put('ccn:board', JSON.stringify(out), 300);
  return out;
}

/* ============================== team page ================================= */
function teamNeeds(pin) {
  ccxTeamOk_(pin);
  var v = ccnNeeds_().getDataRange().getValues(), out = [];
  for (var i = 1; i < v.length; i++) {
    var r = {}; CCN.NEED_HEAD.forEach(function (h, j) { var x = v[i][j]; r[h] = x instanceof Date ? x.toISOString() : String(x == null ? '' : x); });
    out.push(r);
  }
  out.reverse();
  return { success: true, needs: out.slice(0, 300), statuses: CCN.STATUS };
}
function teamNeedUpdate(pin, ref, status, amountMet, note) {
  ccxTeamOk_(pin);
  ref = ccnStr_(ref, 30); status = ccnStr_(status, 20);
  if (CCN.STATUS.indexOf(status) === -1 && status !== 'URGENT') return { success: false, message: 'Pick a status.' };
  var sh = ccnNeeds_(), last = sh.getLastRow();
  var hit = last > 1 ? sh.getRange(2, 1, last - 1, 1).createTextFinder(ref).matchEntireCell(true).findNext() : null;
  if (!hit) return { success: false, message: 'Need not found.' };
  var row = hit.getRow();
  sh.getRange(row, 25).setValue(status);
  if (amountMet !== '' && amountMet != null) sh.getRange(row, 26).setValue(ccnNum_(amountMet));
  if (ccnStr_(note, 10)) { var old = String(sh.getRange(row, 27).getValue() || ''); sh.getRange(row, 27).setValue((old ? old + '\n' : '') + Utilities.formatDate(new Date(), 'America/New_York', 'MMM d') + ': ' + ccnStr_(note, 600)); }
  sh.getRange(row, 28).setValue(new Date());
  CacheService.getScriptCache().remove('ccn:board');
  return { success: true };
}
function teamHelpers(pin) {
  ccxTeamOk_(pin);
  var v = ccnHelpers_().getDataRange().getValues(), out = [];
  for (var i = 1; i < v.length; i++) { var r = {}; CCN.HELP_HEAD.forEach(function (h, j) { var x = v[i][j]; r[h] = x instanceof Date ? x.toISOString() : String(x == null ? '' : x); }); out.push(r); }
  out.reverse();
  return { success: true, helpers: out.slice(0, 300) };
}
