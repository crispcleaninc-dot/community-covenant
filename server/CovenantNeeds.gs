/******************************************************************************
 * COVENANT MEMBER CONNECTOR v3.0 (2026-12-25) — ADDITIVE. Nothing else is edited:
 * adds its own names to CCX.BRIDGE. Must stay AFTER CovenantConnect.gs and
 * CovenantPrefs.gs in the Apps Script file list (it uses ccxSheet_, ccxTeamOk_,
 * ccxHasCrisis_, cvpCount_, getRootFolder_ and GMAIL_ADDRESS from those files).
 *
 * "I have a need"   -> needSubmit   -> sheet "Covenant — Needs" (PRIVATE: team only)
 * "I want to help"  -> helperSubmit -> sheet "Covenant — Helpers" (PRIVATE: team only)
 * Public board      -> needsBoard   -> counts by type, plus (only when the member said yes) a line with a
 *                      random screen name, age range, country, type and amount. Never a name, contact or story.
 * Team page         -> teamNeeds / teamNeedUpdate (TEAM_PIN), plus teamHelpers.
 * Proof photos go to Drive folder "Covenant — Needs Proof" inside the app's root folder.
 * v2.0: MEMBERS ONLY TO ASK. The form can be filled out first; at Send the person joins or signs in.
 *   - New person: the need is held as "Awaiting sign-up" (not on the board) and goes to the team by
 *     itself once they tap the link in the verification email. Crisis wording is never held back.
 *   - Status emails to the member: at once when something changes, and one a day while it is open
 *     (daily, from 9 AM Eastern; "Stop daily updates" link; changes are still emailed).
 *   - Team approvals: Approve -> searching; Assign -> assigned; Met -> met. Nothing moves to a helper
 *     until the team approves it. An assigned helper is told only the type of need and the reference.
 *   - Once a day the team gets one summary of what is waiting on them.
 *   - Runs on the existing 5-minute covenantReplySweep timer (no new timer or permission).
 *   - Script property NEED_UPDATES = OFF pauses the daily member emails.
 * v3.0: SCREEN NAMES + VERIFY BEFORE HELP.
 *   - Board lines show a random screen name (like "Lily-4821"), age range, country (never the town), amount and currency.
 *     Age comes from the date of birth on the member's account; under 18 shows only "Under 18".
 *   - Nobody can be approved, assigned or helped until the team has checked identity, location and the
 *     bill / proof of need. "Met" also needs proof the money went to the need (paid to provider or receipt).
 *   - Checks are saved as "yes + date". ID pictures are not collected or stored by the app.
 * v4.0: PEOPLE FROM ANY COUNTRY.
 *   - needWords translates the form's wording (LanguageApp, free). What a person writes in another language is
 *     translated to English in its own column; their own words are never changed. Status emails go out in their
 *     language with the English under it. Crisis words are looked for in both the original and the English.
 *   - Voice message (up to 1 minute) saved privately in the Needs Proof folder. A computer has not listened to it: the team must.
 *   - teamNeedAdd: the team fills out a request for someone; that person gets a link to join, and it is released
 *     when they confirm their email, the same as any other request.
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
    'Proof (bill/invoice photo)', 'Who to pay (provider)', 'Signed in', 'Status', 'Amount met', 'Team notes', 'Last updated',
    'Assigned to', 'Last emailed', 'Emails sent', 'Daily emails', 'Status since',
    'Show on board', 'Identity checked', 'Location checked', 'Need checked (bill)', 'Money went to the need',
    'Language', 'In English (automatic)', 'Voice message', 'Filled out by'],
  LANGS: ['en', 'sw', 'fr', 'es', 'pt', 'ht', 'ar', 'am', 'so', 'rw', 'lg', 'ln', 'yo', 'ig', 'ha', 'zu', 'sn', 'ny', 'hi', 'ur', 'tl', 'zh-CN'],
  HELP_HEAD: ['Submitted', 'Name', 'Email', 'Phone / WhatsApp', 'Country', 'City / State', 'How I can help', 'Types of need I can help with',
    'Skills / job leads / connections', 'Notes', 'Signed in', 'Status', 'Team notes'],
  TYPES: ['Medical', 'Rent / housing', 'Food', 'Utilities', 'School fees', 'Transport', 'Loan / debt', 'Funeral', 'Work / income', 'Other'],
  STATUS: ['New', 'Reviewing', 'Verified', 'Assigned', 'Partly met', 'Met', 'Closed'],
  HOLD: 'Awaiting sign-up',
  HELP_WAYS: ['Pray', 'Give money', 'Job leads / work', 'Skills / services', 'Connections / referrals', 'Visit or call']
};
if (typeof CCX !== 'undefined' && CCX.BRIDGE) ['needSubmit', 'helperSubmit', 'needsBoard', 'teamNeeds', 'teamNeedUpdate', 'teamHelpers', 'myNeeds', 'needWords', 'needInvite', 'teamNeedAdd'].forEach(function (n) { if (CCX.BRIDGE.indexOf(n) === -1) CCX.BRIDGE.push(n); });

function ccnNeeds_() {
  var sh = ccxSheet_(CCN.NEEDS, CCN.NEED_HEAD), n = CCN.NEED_HEAD.length;
  if (sh.getLastColumn() < n) { // sheet made by v1.0: add the new column titles at the end, nothing else moves
    if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
    sh.getRange(1, 1, 1, n).setValues([CCN.NEED_HEAD]);
  }
  return sh;
}
/** Text a person typed is stored as text, never run as a spreadsheet formula (also keeps the + on phone numbers). */
function ccnCell_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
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

/** A short voice message. Only plain audio files are accepted; stays private. */
function ccnSaveVoice_(dataUrl, ref) {
  var m = /^data:(audio\/(webm|mp4|x-m4a|m4a|aac|mpeg|mp3|ogg|3gpp|amr|wav|x-wav));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m || m[3].length > 3000000) return '';
  var ext = { 'x-m4a': 'm4a', mp4: 'm4a', mpeg: 'mp3', '3gpp': '3gp', 'x-wav': 'wav' }[m[2]] || m[2];
  return ccnProofFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(m[3]), m[1], ref + '-voice.' + ext)).getUrl();
}

/* ======================= languages (v4.0) ===================== */
function ccnLang_(l) { l = String(l || ''); return CCN.LANGS.indexOf(l) !== -1 ? l : 'en'; }
/** Translate, remembering the answer for 6 hours. If translation is down, the original text comes back. */
function ccnTr_(text, from, to) {
  text = String(text || ''); if (!text || from === to) return text;
  var c = CacheService.getScriptCache(), k = 'ccntr:' + to + ':' + ccxHash_(from + '|' + text), hit = c.get(k); if (hit) return hit;
  try { var out = LanguageApp.translate(text, from, to); if (out) { try { c.put(k, out, 21600); } catch (e) {} return out; } } catch (e) { console.error('translate ' + to + ': ' + e); }
  return text;
}
/** The form's wording in another language. The page sends its own list of phrases and keeps the answer on the phone. */
function needWords(lang, keys) {
  lang = ccnLang_(lang); if (lang === 'en' || !Array.isArray(keys) || keys.length > 220) return { success: false };
  keys = keys.map(function (k) { return ccnStr_(k, 600); }); if (keys.join('').length > 16000) return { success: false };
  var c = CacheService.getScriptCache(), id = 'ccnw:' + lang + ':' + ccxHash_(keys.join('\n')), hit = c.get(id); if (hit) return { success: true, words: JSON.parse(hit) };
  if (cvpCount_('ccnw:all', 3600) > 600) return { success: false };
  var out = [];
  try {
    for (var i = 0; i < keys.length; i += 20) { // 20 phrases a time, one per line; if the lines do not match up, one by one
      var part = keys.slice(i, i + 20), t = String(LanguageApp.translate(part.join('\n'), 'en', lang)).split('\n').map(function (x) { return x.trim(); });
      if (t.length !== part.length || t.some(function (x) { return !x; })) t = part.map(function (p, n) { if (n) Utilities.sleep(80); try { return LanguageApp.translate(p, 'en', lang) || p; } catch (x) { Utilities.sleep(1200); return LanguageApp.translate(p, 'en', lang) || p; } });
      out = out.concat(t);
    }
  } catch (e) { console.error('needWords ' + lang + ': ' + e); return { success: false }; }
  if (out.join('|') === keys.join('|')) return { success: false };
  try { c.put(id, JSON.stringify(out), 21600); } catch (e) {}
  return { success: true, words: out };
}
/** What the person wrote, in English, for the team. '' when nothing needed translating. */
function ccnEnglish_(f) {
  var parts = [['Need', f.what], ['Prayer', f.prayer], ['Work', f.job], ['Skills', f.skills], ['Already asked', f.asked], ['How it grows', f.growsHow]], any = false;
  var out = parts.map(function (p) {
    var o = ccnStr_(p[1], 1500); if (!o) return ''; var e = ccnTr_(o, '', 'en'); // '' = work out the language by itself: people mix languages
    if (e.toLowerCase().replace(/\W/g, '') !== o.toLowerCase().replace(/\W/g, '')) any = true; return p[0] + ': ' + e;
  }).filter(String).join('\n');
  return any ? out.slice(0, 5000) : '';
}
function ccnInviteSig_(ref) { return String(ccxSig_('finish:' + ref)).replace(/[^\w-]/g, ''); }
/** Opens a request the team filled out, from the link in that person's email. */
function needInvite(ref, sig) {
  ref = ccnStr_(ref, 30); if (cvpPeek_('ccninv') > 200 || String(sig || '') !== ccnInviteSig_(ref)) { cvpCount_('ccninv', 3600); return { success: false }; }
  var sh = ccnNeeds_(), r = ccnFind_(sh, ref); if (!r) return { success: false };
  var row = sh.getRange(r, 1, 1, CCN.NEED_HEAD.length).getValues()[0]; if (row[24] !== CCN.HOLD) return { success: false };
  return { success: true, name: String(row[2]), email: ccxNorm_(row[3]), lang: ccnLang_(row[38]) };
}

/** Member: declare a need. Signed in: goes to the team. Not signed in: they join or sign in first (see v2.0 notes). */
function needSubmit(f, proof, voice) {
  var sentTok = arguments.length && cvpIsTok_(arguments[arguments.length - 1]);
  var x = ccxSession_(arguments), a = x.args, s = x.s;
  if (sentTok && !s) throw new Error('Please sign in again.'); // the app renews the sign-in quietly and tries again
  f = a[0] || {}; proof = a[1] || ''; voice = typeof a[2] === 'string' ? a[2] : '';
  if (!ccnStr_(f.what, 10) && /^data:audio\//.test(voice)) f.what = '(Voice message)';
  var email = s ? s.e : ccxNorm_(ccnStr_(f.email, 120)), phone = ccnStr_(f.phone, 40), name = ccnStr_(f.name, 80);
  if (!name) return { success: false, message: 'Please add your name so the team knows who to pray for.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { success: false, message: 'Please add your email. Your status updates are sent there.' };
  if (!ccnStr_(f.what, 10)) return { success: false, message: 'Please tell us what is needed.' };
  if (!f.agree) return { success: false, message: 'Please check the box to agree to how the Member Connector works.' };
  var english = ccnEnglish_(f), crisis = ccxHasCrisis_([f.what, f.prayer, f.asked, english].join(' ')), status = crisis ? 'URGENT' : 'New';
  if (!s && !crisis) {
    var acc = ccxAccount_(email);
    if (acc.verified.length) return { success: false, need: 'login', message: 'You already have an account with this email. Sign in to send your need.' };
    if (!acc.pending.length) return { success: false, need: 'join', message: 'Almost done. Join Community Covenant to send your need. It is free.' };
    status = CCN.HOLD;
  }
  if (cvpPeek_('ccn:' + email) >= 3 || cvpPeek_('ccn:all') >= 200) return { success: false, message: 'You have already sent a need today. The team will review it and reach out.' };
  var sh = ccnNeeds_(), lock = LockService.getScriptLock(), ref = ccnRef_(); lock.waitLock(20000);
  try {
    if (status === CCN.HOLD) { // a second tap while waiting updates the same request instead of making another
      var v = sh.getDataRange().getValues();
      for (var i = v.length - 1; i >= 1; i--) if (ccxNorm_(v[i][3]) === email && v[i][24] === CCN.HOLD && String(v[i][8]) === ccnStr_(f.what, 1500)) return { success: true, held: true, ref: v[i][0] };
    }
    cvpCount_('ccn:' + email, 86400); cvpCount_('ccn:all', 3600);
    var proofUrl = '', voiceUrl = ''; try { proofUrl = ccnSaveProof_(proof, ref); } catch (e) {}
    try { voiceUrl = ccnSaveVoice_(voice, ref); } catch (e) {}
    if (f.what === '(Voice message)' && !voiceUrl) return { success: false, message: 'Please tell us what is needed.' };
    sh.appendRow([ref, new Date(), name, email, phone, ccnStr_(f.country, 60), ccnStr_(f.city, 80), ccnType_(f.type), ccnStr_(f.what, 1500),
      ccnStr_(f.currency, 12).toUpperCase(), ccnNum_(f.amount), ccnNum_(f.usd), ccnStr_(f.due, 20), ccnStr_(f.grows, 10), ccnStr_(f.growsHow, 300),
      ccnNum_(f.household), ccnStr_(f.income, 80), ccnStr_(f.job, 200), ccnStr_(f.asked, 800), ccnStr_(f.skills, 500), ccnStr_(f.prayer, 1000),
      proofUrl, ccnStr_(f.payee, 300), s ? 'yes' : 'no', status, '', '', new Date(), '', '', 0, 'on', new Date(),
      f.showBoard === true ? 'yes' : 'no', '', '', '', '', ccnLang_(f.lang), english, voiceUrl, ''].map(ccnCell_));
  } finally { lock.releaseLock(); }
  CacheService.getScriptCache().remove('ccn:board5');
  f.english = english; f.voiceUrl = voiceUrl;
  if (status !== CCN.HOLD) ccnAlertTeam_(ref, name, email, phone, !!s, f, crisis);
  if (status === 'New') ccnMailRef_(ref, 'New');
  return { success: true, ref: ref, crisis: !!crisis, held: status === CCN.HOLD };
}
function ccnAlertTeam_(ref, name, email, phone, signed, f, crisis) {
  try {
    GmailApp.sendEmail(GMAIL_ADDRESS, (crisis ? 'URGENT — ' : '') + 'Member Connector — new need ' + ref + ' (' + ccnType_(f.type) + ')',
      name + ' (' + email + (phone ? ', ' + phone : '') + ', ' + (signed ? 'member' : 'not signed in') + ') declared a need.\n\nType: ' + ccnType_(f.type) +
      '\nAmount: ' + ccnStr_(f.currency, 12) + ' ' + ccnNum_(f.amount) + (f.usd ? ' (about US$' + ccnNum_(f.usd) + ')' : '') + '\nDue: ' + ccnStr_(f.due, 20) +
      '\n\nWhat is needed:\n' + ccnStr_(f.what, 1500) + (f.english ? '\n\nIN ENGLISH (automatic translation, may have mistakes):\n' + f.english : '') +
      (f.voiceUrl ? '\n\nVOICE MESSAGE. Please listen soon, nothing has checked it for danger:\n' + f.voiceUrl : '') + (crisis ? '\n\nTHIS MAY BE A CRISIS. They were shown 988 / Crisis Text Line. Please reach out personally now. No automatic emails go to them while it is marked URGENT.' : '\n\nIt is waiting for your approval.') +
      '\n\nReview it on the Team Desk (Member Connector): ' + ccxSite_() + 'team.html');
  } catch (e) {}
}
/** A signed-in member's own requests (status only). */
function myNeeds() {
  var s = ccxSession_(arguments).s; if (!s) throw new Error('Please sign in again.');
  var v = ccnNeeds_().getDataRange().getValues(), out = [];
  for (var i = 1; i < v.length; i++) if (ccxNorm_(v[i][3]) === ccxNorm_(s.e)) out.push({ ref: v[i][0], type: ccnType_(v[i][7]), status: ccnLabel_(v[i][24]), screen: ccnScreen_(v[i][0]), shown: v[i][33] === 'yes', missing: ccnMissing_(v[i]), at: v[i][1] instanceof Date ? v[i][1].toISOString() : '' });
  return { success: true, needs: out.reverse().slice(0, 20) };
}

/* ======================= screen names + checks (v3.0) ===================== */
var CCN_WORDS = ['Lily', 'Cedar', 'Olive', 'Sparrow', 'Dove', 'Vine', 'Palm', 'River', 'Rose', 'Fig', 'Wheat', 'Lamp', 'Myrrh', 'Cypress', 'Almond', 'Honey', 'Star', 'Spring', 'Harp', 'Eagle'];
/** Same request always gets the same screen name; it cannot be turned back into a person or a reference. */
function ccnScreen_(ref) {
  var h = ccxSig_('screen:' + ref), n = 0; for (var i = 0; i < h.length; i++) n = (n * 31 + h.charCodeAt(i)) % 1000003;
  return CCN_WORDS[n % CCN_WORDS.length] + '-' + (1000 + Math.floor(n / 20) % 9000);
}
/** What still has to be checked before this person can be helped. */
function ccnMissing_(row) {
  var m = []; if (!row[34]) m.push('identity'); if (!row[35]) m.push('location'); if (!row[36]) m.push('bill or proof of the need'); return m;
}
function ccnAge_(d) {
  if (!(d instanceof Date)) { var q = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); if (!q) return ''; d = new Date(+q[1], q[2] - 1, +q[3], 12); }
  var t = new Date(), a = t.getFullYear() - d.getFullYear(); if (t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) a--;
  return a < 0 || a > 120 ? '' : a < 18 ? 'Under 18' : String(a);
}
/** Town / state and country only: anything with a number in it (street, unit, ZIP) is left out. */
/** v5 (Dec 26 2026): the public board shows the COUNTRY only, never the town, state or county. Anything that is not a known country is left blank. */
var CCN_COUNTRIES = 'Kenya|Uganda|Tanzania|Rwanda|Burundi|Ethiopia|Eritrea|Djibouti|Somalia|South Sudan|DR Congo|Congo|Cameroon|Gabon|Chad|Central African Republic|Equatorial Guinea|Nigeria|Ghana|Togo|Benin|Senegal|Mali|Niger|Burkina Faso|C\u00F4te d\u2019Ivoire|Guinea|Guinea-Bissau|Liberia|Sierra Leone|Gambia|Cape Verde|Mauritania|Zambia|Zimbabwe|Malawi|Mozambique|Madagascar|Mauritius|Botswana|Namibia|Lesotho|Eswatini|South Africa|Angola|Egypt|Morocco|Algeria|Tunisia|Libya|Sudan|United States|Canada|United Kingdom|Ireland|France|Belgium|Netherlands|Germany|Switzerland|Austria|Spain|Italy|Portugal|Greece|Poland|Ukraine|Romania|Sweden|Norway|Denmark|Finland|Haiti|Jamaica|Dominican Republic|Trinidad and Tobago|Barbados|Bahamas|Guyana|Cuba|Mexico|Guatemala|Honduras|El Salvador|Nicaragua|Costa Rica|Panama|Belize|Colombia|Venezuela|Peru|Ecuador|Bolivia|Paraguay|Uruguay|Chile|Brazil|Argentina|India|Pakistan|Bangladesh|Nepal|Sri Lanka|Myanmar|Thailand|Vietnam|Cambodia|Malaysia|Singapore|Indonesia|Philippines|China|Japan|South Korea|Jordan|Lebanon|Israel|Iraq|Turkey|Saudi Arabia|United Arab Emirates|Qatar|Kuwait|Oman|Yemen|Afghanistan|Australia|New Zealand|Fiji|Papua New Guinea'.split('|');
function ccnPlace_(country) {
  var k = function (x) { return String(x || '').toLowerCase().replace(/[^a-z\u00e0-\u00ff]/g, ''); };
  var alias = { usa: 'United States', us: 'United States', america: 'United States', unitedstatesofamerica: 'United States', uk: 'United Kingdom', england: 'United Kingdom', scotland: 'United Kingdom', wales: 'United Kingdom', greatbritain: 'United Kingdom', drc: 'DR Congo', democraticrepublicofcongo: 'DR Congo', democraticrepublicofthecongo: 'DR Congo', ivorycoast: 'C\u00F4te d\u2019Ivoire', thegambia: 'Gambia', uae: 'United Arab Emirates' };
  var hit = ''; [String(country || '')].concat(String(country || '').split(',')).forEach(function (x) { if (hit) return; var q = k(x); if (!q) return; hit = alias[q] || CCN_COUNTRIES.filter(function (c) { return k(c) === q; })[0] || ''; });
  return hit;
}
/** v5: an age range ("40s"), never the exact age. */
function ccnAgeBand_(a) { return /^\d+$/.test(a) ? (+a < 30 ? '18 to 29' : +a >= 80 ? '80 or older' : Math.floor(+a / 10) * 10 + 's') : a; }

/* ======================= status emails (automatic) ======================= */
function ccnLabel_(st) {
  return { 'New': 'Received, in prayer and review', 'Reviewing': 'Being reviewed', 'Verified': 'Approved, searching for help', 'Assigned': 'Assigned to someone who is helping',
    'Partly met': 'Partly met, still searching', 'Met': 'Met', 'Closed': 'Closed', 'URGENT': 'With a person on our team' }[st] || 'Waiting for you to confirm your email';
}
var CCN_VERSES = [
  ['My help cometh from the Lord, which made heaven and earth.', 'Psalm 121:2'],
  ['God is our refuge and strength, a very present help in trouble.', 'Psalm 46:1'],
  ['Fear thou not; for I am with thee: be not dismayed; for I am thy God.', 'Isaiah 41:10'],
  ['Wait on the Lord: be of good courage, and he shall strengthen thine heart.', 'Psalm 27:14'],
  ['Ask, and it shall be given you; seek, and ye shall find; knock, and it shall be opened unto you.', 'Matthew 7:7'],
  ['The Lord is my shepherd; I shall not want.', 'Psalm 23:1'],
  ['Bear ye one another\u2019s burdens, and so fulfil the law of Christ.', 'Galatians 6:2']
];
var CCN_CHANGE = {
  'New': ['We received your need', 'Your request reached the Community Covenant team. It is waiting for review, and it is on our prayer list. Before any help can be given, we check three things: who you are, where you live, and the bill or other proof of the need. We will write to you to set that up. Please do not email pictures of your ID. You will hear from us once a day while it is open.'],
  'Reviewing': ['Your need is being reviewed', 'Someone on our team is reading your request now. We still need to check who you are, where you live, and the bill or other proof of the need. Please do not email pictures of your ID; we will tell you how we do it.'],
  'Verified': ['Your need is approved', 'The team checked your identity, location and need, and approved your request. We are now searching for someone who can help. When help comes, we pay the provider directly when possible, or ask you for the receipt.'],
  'Assigned': ['Your need has been assigned', 'Someone has taken on your request. The team is working with them, and we will tell you as soon as there is news.'],
  'Partly met': ['Part of your need has been met', 'Part of your request has been taken care of. We are still searching for the rest.'],
  'Met': ['Your need has been met', 'Your request has been marked as met. We thank God, and we thank the person who helped. If anything is still missing, reply to this email and tell us.'],
  'Closed': ['Your request has been closed', 'The team has closed this request. If you still need help, reply to this email or send a new request in the app.']
};
var CCN_DAILY = {
  'New': ['Still in prayer', 'Your request is still open and waiting for review. It is still on our prayer list.'],
  'Reviewing': ['Still in review and in prayer', 'Your request is still being reviewed. It is still on our prayer list.'],
  'Verified': ['Still searching', 'Your request is approved and still open. We have not found the right help yet, and we are still searching. It is still on our prayer list.'],
  'Assigned': ['Assigned, still in progress', 'Your request is still with the person who took it on. We will tell you when it is done.'],
  'Partly met': ['Still searching for the rest', 'Part of your need has been met. We are still searching for the rest, and it is still on our prayer list.']
};
function ccnStopSig_(ref) { return ccxSig_('need:' + ref); }
function ccnFrame_(title, inner, stopRef) {
  var app = ccxHome_(), stop = stopRef ? ccxExecUrl_() + '?needstop=' + encodeURIComponent(stopRef) + '&sig=' + ccnStopSig_(stopRef) : '';
  return '<div style="background:#faf6ee;padding:24px 12px;font-family:Georgia,serif;color:#3a3352"><div style="max-width:560px;margin:0 auto;background:#fffdf7;border:1px solid #e7ddc9;border-radius:14px;overflow:hidden">' +
    '<div style="background:#372b4e;color:#faf6ee;padding:18px 24px"><div style="font:600 11px Arial;letter-spacing:3px;text-transform:uppercase;color:#c9a961">Community Covenant</div><div style="font:600 22px Georgia;margin-top:4px">' + title + '</div></div>' +
    '<div style="padding:20px 24px;font-size:16px;line-height:1.6">' + inner + (app ? ccxButton_(app + '#connector', 'See my request') : '') +
    '<p style="margin-top:22px">' + CCX.TEAM_NAME + '</p></div>' +
    '<div style="padding:14px 24px;background:#f1e9d9;font:12px/1.5 Arial;color:#6b6280">This is an automatic status update. Help depends on what God provides through the members and is not promised. We never ask you to pay a fee to receive help. If this is an emergency, call your local emergency number; in the US you can call or text 988.' +
    (stop ? '<br><a style="color:#6b6280" href="' + stop + '">Stop daily updates for this request</a>' : '') + '</div></div></div>';
}
/** Sends one status email for a row. kind: 'change' or 'daily'. Returns true if sent. */
function ccnMail_(sh, r, row, kind, personal) {
  var st = String(row[24]), t = (kind === 'daily' ? CCN_DAILY : CCN_CHANGE)[st], email = ccxNorm_(row[3]);
  if (!t || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return false;
  if (MailApp.getRemainingDailyQuota() < (kind === 'daily' ? 20 : 8)) return false; // leave room for crisis and sign-up emails
  var n = Number(row[30]) || 0, vs = CCN_VERSES[n % CCN_VERSES.length], first = ccxFirst_(row[2]), open = !/^(Met|Closed)$/.test(st);
  var lang = ccnLang_(row[38]), T = function (x) { return ccnTr_(x, 'en', lang); }, other = lang !== 'en' && T(t[1]) !== t[1];
  var html = ccnFrame_(ccxEsc_(T(t[0])), '<p>' + (other ? '' : 'Hi ') + ccxEsc_(first) + ',</p><p>' + ccxEsc_(T(t[1])) + '</p>' +
    (personal ? '<div style="background:#f6efe2;border-radius:10px;padding:14px 16px;margin:16px 0"><b>' + ccxEsc_(T('A note from the team:')) + '</b><br>' + ccxEsc_(other ? ccnTr_(personal, '', lang) : personal) + '</div>' : '') +
    '<p style="color:#6b6280;font-size:14px">' + ccxEsc_(T('Request')) + ' ' + ccxEsc_(row[0]) + ' &middot; ' + ccxEsc_(T(ccnType_(row[7]))) + '<br>' + ccxEsc_(T('Status')) + ': <b>' + ccxEsc_(T(ccnLabel_(st))) + '</b></p>' +
    (other ? '<p style="color:#6b6280;font-size:13px;border-top:1px solid #e7ddc9;padding-top:12px">' + ccxEsc_(T('This message was translated by a computer. The English is below.')) + '<br><br><b>' + ccxEsc_(t[0]) + '.</b> ' + ccxEsc_(t[1]) + (personal ? ' ' + ccxEsc_(personal) : '') + ' ' + ccxEsc_(ccnLabel_(st)) + '.</p>' : '') +
    '<div style="border-left:3px solid #b8964f;padding:4px 0 4px 16px;margin:18px 0;font-style:italic;color:#4a3f66">&ldquo;' + ccxEsc_(vs[0]) + '&rdquo;<br><span style="font-style:normal;font-size:13px;color:#8a6d3b">' + vs[1] + ' (KJV)</span></div>', open ? row[0] : '');
  if (other) html = ['See my request', 'Stop daily updates for this request'].reduce(function (h, x) { return h.replace(x, ccxEsc_(T(x))); }, html);
  GmailApp.sendEmail(email, T(t[0]) + ' (' + row[0] + ')', (other ? first + ', ' + T(t[1]) + '\n\n' : '') + 'Hi ' + first + ', ' + t[1] + (personal ? '\n\nA note from the team: ' + personal : '') + '\n\nRequest ' + row[0] + '. Status: ' + ccnLabel_(st) + '.\n\n' + CCX.TEAM_NAME, { htmlBody: html, name: CCX.TEAM_NAME });
  sh.getRange(r, 30, 1, 2).setValues([[new Date(), n + 1]]);
  return true;
}
function ccnFind_(sh, ref) {
  var last = sh.getLastRow(), hit = last > 1 ? sh.getRange(2, 1, last - 1, 1).createTextFinder(ref).matchEntireCell(true).findNext() : null;
  return hit ? hit.getRow() : 0;
}
function ccnMailRef_(ref, status, personal) {
  try { var sh = ccnNeeds_(), r = ccnFind_(sh, ref); if (!r) return false; var row = sh.getRange(r, 1, 1, CCN.NEED_HEAD.length).getValues()[0];
    return String(row[24]) === status && ccnMail_(sh, r, row, 'change', personal); } catch (e) { return false; }
}
/** Every 5 minutes: release held needs whose owner confirmed their email; once a day: member updates + one team summary. */
function ccnSweep_() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return 'busy';
  try {
    var sh = ccnNeeds_(), v = sh.getDataRange().getValues(), now = new Date(), today = ccxToday_(), sent = 0, wait = [], stale = [];
    var hour = Number(Utilities.formatDate(now, 'America/New_York', 'H')), daily = hour >= 9 && ccxProp_('NEED_UPDATES').toUpperCase() !== 'OFF';
    for (var i = 1; i < v.length; i++) {
      var row = v[i], r = i + 1, st = String(row[24] || 'New'), email = ccxNorm_(row[3]); row[24] = st;
      try {
        if (st === CCN.HOLD) {
          if (!ccxAccount_(email).verified.length) continue;
          sh.getRange(r, 24, 1, 2).setValues([['yes', 'New']]); sh.getRange(r, 28).setValue(now); sh.getRange(r, 33).setValue(now);
          row[23] = 'yes'; row[24] = 'New'; CacheService.getScriptCache().remove('ccn:board5');
          ccnAlertTeam_(row[0], row[2], email, row[4], true, { type: row[7], currency: row[9], amount: row[10], usd: row[11], due: row[12] instanceof Date ? ccxRowDate_(row[12]) : row[12], what: row[8], english: String(row[39] || ''), voiceUrl: String(row[40] || '') }, '');
          ccnMail_(sh, r, row, 'change'); continue;
        }
        var since = row[32] instanceof Date ? row[32] : (row[1] instanceof Date ? row[1] : now), days = Math.floor((now - since) / 864e5);
        if (st === 'New' || st === 'Reviewing' || st === 'URGENT') wait.push([row[0], ccnType_(row[7]), st, days]);
        if (st === 'Assigned' && days >= 3) stale.push([row[0], ccnType_(row[7]), row[28], days]);
        if (!daily || sent >= 30 || !CCN_DAILY[st] || String(row[31]) === 'stopped') continue;
        if (row[29] instanceof Date && ccxRowDate_(row[29]) === today) continue;
        if (ccnMail_(sh, r, row, 'daily')) sent++;
      } catch (e) { console.error('need ' + row[0] + ': ' + e); }
    }
    var p = PropertiesService.getScriptProperties();
    if (hour >= 9 && (wait.length || stale.length) && p.getProperty('CCN_DIGEST') !== today) {
      p.setProperty('CCN_DIGEST', today);
      GmailApp.sendEmail(GMAIL_ADDRESS, 'Member Connector — ' + wait.length + ' waiting for approval, ' + stale.length + ' assigned 3+ days',
        (wait.length ? 'WAITING FOR YOU\n' + wait.map(function (w) { return w[0] + ' · ' + w[1] + ' · ' + w[2] + ' · ' + w[3] + ' day(s)'; }).join('\n') + '\n\n' : '') +
        (stale.length ? 'ASSIGNED, PLEASE CHECK ON THESE\n' + stale.map(function (w) { return w[0] + ' · ' + w[1] + ' · ' + w[2] + ' · ' + w[3] + ' day(s)'; }).join('\n') + '\n\n' : '') +
        'Open the Team Desk: ' + ccxSite_() + 'team.html');
    }
    return 'needs: ' + sent + ' daily updates';
  } finally { lock.releaseLock(); }
}
// Rides on the existing 5-minute timer. The original still runs first and still checks that the caller is allowed.
var _ccn_sweep = covenantReplySweep;
covenantReplySweep = function (e) {
  var out = _ccn_sweep.apply(this, arguments);
  if (e && e.triggerUid) try { ccnSweep_(); } catch (x) { console.error('ccnSweep_ ' + x); }
  return out;
};
// "Stop daily updates" link: shows a button first, so mail scanners that open links do not stop anyone's updates.
var _ccn_doGet = doGet;
doGet = function (e) {
  var p = (e && e.parameter) || {}; if (!p.needstop) return _ccn_doGet(e);
  var ref = ccnStr_(p.needstop, 30), ok = p.sig === ccnStopSig_(ref), msg;
  if (!ok) msg = '<p>This link is not valid.</p>';
  else if (p.go !== '1') msg = '<p>Stop the daily updates for request ' + ccxEsc_(ref) + '? We will still email you when its status changes.</p>' + ccxButton_(ccxExecUrl_() + '?needstop=' + encodeURIComponent(ref) + '&sig=' + ccnStopSig_(ref) + '&go=1', 'Stop daily updates').replace('<a ', '<a target="_top" ');
  else { var sh = ccnNeeds_(), r = ccnFind_(sh, ref); if (r) sh.getRange(r, 32).setValue('stopped'); msg = '<p>Done. No more daily updates for request ' + ccxEsc_(ref) + '. We will still email you when its status changes.</p>'; }
  return HtmlService.createHtmlOutput('<div style="font-family:Georgia,serif;background:#faf6ee;color:#372b4e;text-align:center;padding:60px 20px"><h2>Community Covenant</h2>' + msg + '</div>').setTitle('Community Covenant').addMetaTag('viewport', 'width=device-width, initial-scale=1');
};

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
    ccnStr_(f.skills, 800), ccnStr_(f.notes, 800), signed ? 'yes' : 'no', 'New', ''].map(ccnCell_));
  try { GmailApp.sendEmail(GMAIL_ADDRESS, 'Member Connector — new helper: ' + name, name + ' (' + (email || phone) + ') offered: ' + ways.join(', ') + (types.length ? '\nFor: ' + types.join(', ') : '') + '\n\n' + ccnStr_(f.skills, 800) + '\n\n' + ccxSite_() + 'team.html'); } catch (e) {}
  return { success: true };
}

/** Public board: counts by type, plus lines (screen name, age range, country, type, amount) for members who said yes. Cached 5 minutes. */
function needsBoard() {
  var c = CacheService.getScriptCache(), hit = c.get('ccn:board5');
  if (hit) return JSON.parse(hit);
  var v = ccnNeeds_().getDataRange().getValues(), by = {}, placed = 0, met = 0, progress = 0, recent = [], lines = [], dob = {};
  if (v.some(function (r, i) { return i && r[33] === 'yes'; })) getOrCreateUsersSheet_().getDataRange().getValues().forEach(function (u, i) { if (i && u[19] && ccxIsVer_(u[5])) dob[ccxNorm_(u[0])] = u[19]; });
  CCN.TYPES.forEach(function (t) { by[t] = { placed: 0, met: 0 }; });
  for (var i = 1; i < v.length; i++) {
    var st = String(v[i][24] || 'New'); if (st === 'Closed' || st === CCN.HOLD) continue;
    var t = ccnType_(v[i][7]); placed++; by[t].placed++;
    if (st === 'Met') { met++; by[t].met++; } else if (st === 'Partly met' || st === 'Verified' || st === 'Assigned') progress++;
    var when = v[i][27] instanceof Date ? v[i][27] : (v[i][1] instanceof Date ? v[i][1] : null);
    recent.push({ type: t, met: st === 'Met', at: when ? when.toISOString() : '' });
    if (v[i][33] === 'yes' && st !== 'URGENT') lines.push({ name: ccnScreen_(v[i][0]), age: ccnAgeBand_(ccnAge_(dob[ccxNorm_(v[i][3])])), place: ccnPlace_(v[i][5]), type: t,
      cur: String(v[i][9] || ''), amount: Number(v[i][10]) || 0, got: Number(v[i][25]) || 0, usd: Number(v[i][11]) || 0, checked: !ccnMissing_(v[i]).length,
      status: st === 'Met' ? 'Met' : st === 'Partly met' ? 'Partly met' : (st === 'Verified' || st === 'Assigned') ? 'In progress' : 'Placed' });
  }
  recent.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
  var out = { success: true, placed: placed, met: met, inProgress: progress, byType: by, recent: recent.slice(0, 12), lines: lines.reverse().slice(0, 40), types: CCN.TYPES };
  c.put('ccn:board5', JSON.stringify(out), 300);
  return out;
}

/* ============================== team page ================================= */
function teamNeeds(pin) {
  ccxTeamOk_(pin);
  var v = ccnNeeds_().getDataRange().getValues(), out = [], hv = ccnHelpers_().getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    var r = {}, ty = ccnType_(v[i][7]);
    r.matches = hv.slice(1).filter(function (h) { // helpers who offered more than prayer, for this type of need (or any type)
      return h[1] && /[^,\s]/.test(String(h[6]).replace(/Pray/, '')) && (!String(h[7]).trim() || String(h[7]).split(', ').indexOf(ty) !== -1);
    }).map(function (h) { return { name: String(h[1]), email: String(h[2]), ways: String(h[6]) }; }).slice(0, 25);
    r.screen = ccnScreen_(v[i][0]);
    CCN.NEED_HEAD.forEach(function (h, j) { var x = v[i][j]; r[h] = x instanceof Date ? x.toISOString() : String(x == null ? '' : x); });
    out.push(r);
  }
  out.reverse();
  return { success: true, needs: out.slice(0, 300), statuses: CCN.STATUS };
}
function teamNeedUpdate(pin, ref, status, amountMet, note, helper, personal, checks) {
  ccxTeamOk_(pin);
  ref = ccnStr_(ref, 30); status = ccnStr_(status, 20); helper = ccnStr_(helper, 160); personal = ccnStr_(personal, 800);
  if (CCN.STATUS.indexOf(status) === -1 && status !== 'URGENT') return { success: false, message: 'Pick a status.' };
  var sh = ccnNeeds_(), row = ccnFind_(sh, ref);
  if (!row) return { success: false, message: 'Need not found.' };
  var cur = sh.getRange(row, 1, 1, CCN.NEED_HEAD.length).getValues()[0], old = String(cur[24]);
  if (old === CCN.HOLD && status !== 'Closed') return { success: false, message: 'This person has not confirmed their email yet. It moves to New by itself once they do.' };
  if (status === 'Assigned' && !helper && !cur[28]) return { success: false, message: 'Pick or type who is helping.' };
  checks = checks || {};
  ['id', 'place', 'need', 'spent'].forEach(function (k, j) { // yes keeps the first date; unticking clears it
    if (checks[k] === undefined) return; var was = cur[34 + j], now = checks[k] ? (was || 'yes ' + ccxToday_()) : '';
    if (String(was) !== String(now)) { cur[34 + j] = now; sh.getRange(row, 35 + j).setValue(now); }
  });
  var miss = ccnMissing_(cur), msg = '';
  if (status !== old && /^(Verified|Assigned|Partly met|Met)$/.test(status) && miss.length) msg = 'Not yet: first check their ' + miss.join(', ') + ', and tick each box.';
  else if (status !== old && status === 'Met' && !cur[37]) msg = 'Not yet: tick "Money went to the need" after you pay the provider or see the receipt.';
  if (msg) { CacheService.getScriptCache().remove('ccn:board5'); return { success: false, checksSaved: true, message: msg }; }
  if (status !== old) { sh.getRange(row, 25).setValue(status); sh.getRange(row, 33).setValue(new Date()); }
  if (helper) sh.getRange(row, 29).setValue(ccnCell_(helper));
  if (amountMet !== '' && amountMet != null) sh.getRange(row, 26).setValue(ccnNum_(amountMet));
  if (ccnStr_(note, 10)) { var had = String(cur[26] || ''); sh.getRange(row, 27).setValue(ccnCell_((had ? had + '\n' : '') + Utilities.formatDate(new Date(), 'America/New_York', 'MMM d') + ': ' + ccnStr_(note, 600))); }
  sh.getRange(row, 28).setValue(new Date());
  CacheService.getScriptCache().remove('ccn:board5');
  var emailed = false, helperTold = false;
  if (old !== CCN.HOLD && (status !== old || personal)) emailed = ccnMailRef_(ref, status, personal);
  var hm = helper.match(/[^\s<>]+@[^\s<>]+\.[^\s<>]+/);
  if (status === 'Assigned' && hm && helper !== String(cur[28])) { // the helper learns the type and reference only
    var known = ccnHelpers_().getDataRange().getValues().some(function (h) { return ccxNorm_(h[2]) === ccxNorm_(hm[0]); });
    if (known) try {
      var ty = ccnType_(cur[7]);
      GmailApp.sendEmail(hm[0], 'A need you can help with (' + ref + ')', 'You offered to help through Community Covenant, and the team matched you with a need. Type: ' + ty + '. Reference: ' + ref + '. Reply to this email and the team will share the next step.',
        { name: CCX.TEAM_NAME, htmlBody: ccnFrame_('A need you can help with', '<p>Hello,</p><p>You offered to help through Community Covenant, and the team matched you with a need.</p><p>Type: <b>' + ccxEsc_(ty) + '</b><br>Reference: <b>' + ccxEsc_(ref) + '</b></p><p>To protect the member\u2019s privacy, we do not send names or details by email. Reply to this email and the team will share the next step, or tell us if you can\u2019t help this time.</p>', '').replace('See my request', 'Open Community Covenant') });
      helperTold = true;
    } catch (e) {}
  }
  return { success: true, emailed: emailed, helperTold: helperTold };
}
/** The team fills out a request for someone who asked for help with the form. They still join and confirm their own email. */
function teamNeedAdd(pin, f, by) {
  ccxTeamOk_(pin); f = f || {}; by = ccnStr_(by, 60) || 'Team';
  var name = ccnStr_(f.name, 80), email = ccxNorm_(ccnStr_(f.email, 120)), what = ccnStr_(f.what, 1500), lang = ccnLang_(f.lang);
  if (!name || !what) return { success: false, message: 'Add their name and what they need.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { success: false, message: 'Add their own email. They need it to join and to get updates.' };
  if (f.asked !== true) return { success: false, message: 'Tick the box to confirm they asked you to fill this out.' };
  if (cvpCount_('ccnadd', 3600) > 40) return { success: false, message: 'Too many at once. Please wait an hour.' };
  var g = { what: what, prayer: f.prayer, job: f.job, skills: f.skills }, english = ccnEnglish_(g), member = ccxAccount_(email).verified.length > 0;
  var ref = ccnRef_(), status = ccxHasCrisis_(what + ' ' + english) ? 'URGENT' : member ? 'New' : CCN.HOLD, lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    ccnNeeds_().appendRow([ref, new Date(), name, email, ccnStr_(f.phone, 40), ccnStr_(f.country, 60), ccnStr_(f.city, 80), ccnType_(f.type), what,
      ccnStr_(f.currency, 12).toUpperCase(), ccnNum_(f.amount), '', ccnStr_(f.due, 20), '', '', '', '', ccnStr_(f.job, 200), '', ccnStr_(f.skills, 500), ccnStr_(f.prayer, 1000),
      '', ccnStr_(f.payee, 300), member ? 'yes' : 'no', status, '', '', new Date(), '', '', 0, 'on', new Date(), 'no', '', '', '', '', lang, english, '', by].map(ccnCell_));
  } finally { lock.releaseLock(); }
  CacheService.getScriptCache().remove('ccn:board5');
  if (status === 'New') return { success: true, ref: ref, member: true, emailed: ccnMailRef_(ref, 'New') };
  if (status === 'URGENT') return { success: true, ref: ref, urgent: true };
  var link = ccxHome_() + '#connector-finish=' + ref + '.' + ccnInviteSig_(ref), T = function (x) { return ccnTr_(x, 'en', lang); }, sent = false;
  var a = 'Finish sending your request', b = 'You asked our team to help you fill out a request. We did. Tap the button, make a password, and confirm your email. Joining is free. Then your request goes to the team.', c = 'If you did not ask for this, you can ignore this email.';
  var body = function (U) { return '<p>' + ccxEsc_(ccxFirst_(name)) + ',</p><p>' + ccxEsc_(U(b)) + '</p>' + ccxButton_(link, ccxEsc_(U('Finish joining'))) + '<p style="color:#6b6280;font-size:14px">' + ccxEsc_(U(c)) + '</p>'; };
  try {
    GmailApp.sendEmail(email, T(a) + ' (' + ref + ')', (lang === 'en' ? '' : T(b) + '\n' + link + '\n\n') + b + '\n' + link + '\n\n' + c,
      { name: CCX.TEAM_NAME, htmlBody: ccnFrame_(ccxEsc_(T(a)), body(T) + (lang === 'en' ? '' : '<p style="color:#6b6280;font-size:13px;border-top:1px solid #e7ddc9;padding-top:12px">' + ccxEsc_(b) + ' ' + ccxEsc_(c) + '</p>'), '').replace(/<p style="text-align:center[^>]*><a [^>]*>See my request<\/a><\/p>/, '') }); sent = true;
  } catch (e) { console.error('invite ' + e); }
  return { success: true, ref: ref, emailed: sent, link: link };
}
function teamHelpers(pin) {
  ccxTeamOk_(pin);
  var v = ccnHelpers_().getDataRange().getValues(), out = [];
  for (var i = 1; i < v.length; i++) { var r = {}; CCN.HELP_HEAD.forEach(function (h, j) { var x = v[i][j]; r[h] = x instanceof Date ? x.toISOString() : String(x == null ? '' : x); }); out.push(r); }
  out.reverse();
  return { success: true, helpers: out.slice(0, 300) };
}
