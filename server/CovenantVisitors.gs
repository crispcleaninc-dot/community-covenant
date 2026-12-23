/******************************************************************************
 * COVENANT VISITORS v1.0 (2026-12-23) — ADDITIVE. Nothing else is edited:
 * adds visitorPing to CCX.BRIDGE and a "Visitors" tab to the Team Summary.
 * Must stay AFTER CovenantConnect.gs and CovenantPrefs.gs in the file list.
 *
 * Sheet "Covenant — Visitors": one row per phone/computer.
 *  Visitor ID = scrambled code made from the IP address at the first visit,
 *  plus 4 characters of the device number (many people share one IP).
 *  The IP address itself is never written down. The code uses the project's
 *  private key, so it cannot be turned back into an address from the sheet.
 ******************************************************************************/
var CCV = {
  SHEET: 'Covenant — Visitors',
  HEAD: ['Visitor ID', 'Device number', 'First seen', 'Last seen', 'Days visited', 'Times opened the app', 'Saw the home page', 'Listened', 'Started sign-up', 'Finished sign-up', 'Has an account'],
  STEP: { landing: 7, open: 6, listen: 8, 'signup-start': 9, 'signup-done': 10, member: 11 }
};
if (typeof CCX !== 'undefined' && CCX.BRIDGE && CCX.BRIDGE.indexOf('visitorPing') === -1) CCX.BRIDGE.push('visitorPing');

function ccvBook_() {
  var sh = ccxSheet_(CCV.SHEET, CCV.HEAD), ss = sh.getParent();
  if (!ss.getSheetByName('Visitors')) {
    sh.setName('Visitors'); sh.getRange(1, 1, 1, CCV.HEAD.length).setFontWeight('bold').setBackground('#372b4e').setFontColor('#ffffff');
    ss.setSpreadsheetTimeZone('America/New_York');
    var g = ss.insertSheet('At a glance', 1);
    g.getRange(1, 1, 11, 2).setValues([
      ['Measure (always up to date)', 'Count'],
      ['Visitors today', '=COUNTIF(Visitors!D2:D,">="&TODAY())'],
      ['Visitors in the last 7 days', '=COUNTIF(Visitors!D2:D,">="&TODAY()-6)'],
      ['New visitors in the last 7 days', '=COUNTIF(Visitors!C2:C,">="&TODAY()-6)'],
      ['Visitors since counting began', '=COUNTA(Visitors!A2:A)'],
      ['Without an account', '=COUNTA(Visitors!A2:A)-COUNTIF(Visitors!K2:K,"Yes")'],
      ['Came back on another day', '=COUNTIF(Visitors!E2:E,">1")'],
      ['Opened the app', '=COUNTIF(Visitors!F2:F,">0")'],
      ['Listened', '=COUNTIF(Visitors!H2:H,"Yes")'],
      ['Started sign-up but did not finish', '=COUNTIFS(Visitors!I2:I,"Yes",Visitors!J2:J,"<>Yes",Visitors!K2:K,"<>Yes")'],
      ['Finished sign-up', '=COUNTIF(Visitors!J2:J,"Yes")']
    ]);
    g.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#372b4e').setFontColor('#ffffff'); g.setColumnWidth(1, 270);
  }
  return ss.getSheetByName('Visitors');
}
function ccvCode_(s) {
  return Utilities.computeHmacSha256Signature('visitor-ip:' + s, ccxSecret_()).slice(0, 4).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').toUpperCase();
}

/** Public, no sign-in: one step of one visit. Stores no name, email or IP address. */
function visitorPing(device, step, ip) {
  device = String(device || ''); step = String(step || ''); ip = String(ip || '');
  var col = Object.prototype.hasOwnProperty.call(CCV.STEP, step) ? CCV.STEP[step] : 0;
  if (!/^[a-f0-9]{16}$/.test(device) || !col) return { success: false };
  if (!/^[0-9a-fA-F:.]{3,45}$/.test(ip)) ip = '';
  if (cvpCount_('ccv:' + device, 3600) > 40 || cvpCount_('ccv:all', 3600) > 3000) return { success: false };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { success: false };
  try {
    var sh = ccvBook_(), now = new Date(), last = sh.getLastRow();
    var hit = last > 1 ? sh.getRange(2, 2, last - 1, 1).createTextFinder(device).matchEntireCell(true).findNext() : null;
    var row = hit ? hit.getRow() : last + 1, v;
    if (hit) v = sh.getRange(row, 1, 1, 11).getValues()[0];
    else {
      v = ['', device, now, now, 1, 0, '', '', '', '', ''];
      sh.getRange(row, 1, 1, 2).setNumberFormat('@');
    }
    if (!v[0] || (/^V-NOADDR/.test(v[0]) && ip)) v[0] = 'V-' + (ip ? ccvCode_(ip) : 'NOADDR') + '-' + device.slice(-4).toUpperCase();
    var day = function (d) { return Utilities.formatDate(new Date(d), 'America/New_York', 'yyyy-MM-dd'); };
    if (day(v[3]) !== day(now)) v[4] = (+v[4] || 0) + 1;
    v[3] = now;
    if (step === 'open') v[5] = (+v[5] || 0) + 1; else v[col - 1] = 'Yes';
    sh.getRange(row, 1, 1, 11).setValues([v]);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { success: true };
}

/* Team Summary: a "Visitors" tab, rebuilt with the rest every morning. */
var _ccv_build = ccpBuildSummary_;
ccpBuildSummary_ = function () { _ccv_build(); try { ccvSummaryTab_(); } catch (x) { Logger.log('visitors tab: ' + x); } };
function ccvSummaryTab_() {
  var src = ccvBook_(), v = src.getDataRange().getValues().slice(1), wk = Date.now() - 7 * 864e5;
  function n(f) { return v.filter(f).length; }
  var rows = [['Measure', 'Count'],
    ['Visitors in the last 7 days', n(function (r) { return new Date(r[3]).getTime() >= wk; })],
    ['New visitors in the last 7 days', n(function (r) { return new Date(r[2]).getTime() >= wk; })],
    ['Visitors since counting began (Dec 23, 2026)', v.length],
    ['Without an account', n(function (r) { return r[10] !== 'Yes'; })],
    ['Came back on another day', n(function (r) { return r[4] > 1; })],
    ['Opened the app', n(function (r) { return r[5] > 0; })],
    ['Listened', n(function (r) { return r[7] === 'Yes'; })],
    ['Started sign-up but did not finish', n(function (r) { return r[8] === 'Yes' && r[9] !== 'Yes' && r[10] !== 'Yes'; })],
    ['Finished sign-up', n(function (r) { return r[9] === 'Yes'; })],
    ['Live numbers', src.getParent().getUrl()]];
  var it = getRootFolder_().getFilesByName(CCP.SUMMARY); if (!it.hasNext()) return;
  var ss = SpreadsheetApp.openById(it.next().getId()), sh = ss.getSheetByName('Visitors') || ss.insertSheet('Visitors', 1);
  sh.clear(); sh.getRange(1, 1, rows.length, 2).setValues(rows);
  sh.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#372b4e').setFontColor('#ffffff'); sh.setFrozenRows(1); sh.autoResizeColumns(1, 1);
}
