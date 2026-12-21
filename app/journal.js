/* Community Covenant — Cover to Cover Journal (Dec 21 2026). Additive only: nothing existing is removed or changed.
 * Read the day's chapters, then write it down, all in one place:
 *  - Today's reading     : the day's Cover to Cover chapters (from app/covertocover.js), with "Read it" (KJV) and
 *                          "Hear it read aloud" (opens Hear the Word, app/biblereader.js).
 *  - Today's page        : What stood out / My prayer / How it applies to my life. Saves as you type, one page per day.
 *  - Prayer list         : add prayers, tap "Answered" when God answers (kept, marked with the date).
 *  - Verses to remember  : add a verse reference and its words; tap to look it up.
 *  - Daily reminder      : pick a time; adds a daily event to the member's own calendar (.ics file, free, any phone),
 *                          and shows a reminder when the app is open at that time.
 *  - My past pages       : every day written, newest first; tap to open.
 *  - Share my page       : shares the page as text with the Faith and Findings Forum link.
 * Opens from a button on the welcome (home) screen and as a card on the day page under Hear the Word.
 * Saves on the device and to the member's account (keys ccJournal, ccJPrayers, ccJVerses, ccJRemind). */
(function () {
  'use strict';
  var GROUP_URL = 'https://www.facebook.com/groups/faithandfindingsforum';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function getJ(k, d) { try { var v = JSON.parse(ls(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function setJ(k, v) { ls(k, JSON.stringify(v)); try { if (window.ccPrefsChanged) window.ccPrefsChanged(); } catch (e) {} }
  function $(id) { return document.getElementById(id); }
  function today() { try { if (window.ccC2CToday) return window.ccC2CToday(); } catch (e) {} return { day: 0, reading: '' }; }
  function bg(ref) { return 'https://www.biblegateway.com/passage/?search=' + encodeURIComponent(ref) + '&version=KJV'; }
  function nowDate() { var d = new Date(); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); }

  /* ---------- styles (app colors: plum, cream, gold) ---------- */
  var css = document.createElement('style');
  css.textContent =
    '.jr-card{background:#fffaf1;border:1px solid #e8dcc6;border-radius:18px;padding:18px 16px;margin:16px 0;color:#2a2030}' +
    '.jr-card .kick{font-size:.7em;letter-spacing:2px;text-transform:uppercase;color:#b8934a;font-weight:700}' +
    '.jr-card h3{font-family:"Cormorant Garamond",Georgia,serif;font-size:1.6em;margin:2px 0 8px;color:#3d2b56}' +
    '.jr-read{background:#3d2b56;color:#f5efe4;border-radius:14px;padding:12px 14px;margin:8px 0 12px}' +
    '.jr-read .r{font-family:"Cormorant Garamond",Georgia,serif;font-size:1.35em;font-style:italic}' +
    '.jr-read a,.jr-read button{color:#e9c983;font-weight:700;background:none;border:0;padding:0;margin:6px 16px 0 0;font:inherit;font-size:.9em;cursor:pointer;text-decoration:underline}' +
    '.jr-sec{margin:12px 0 4px;font-size:.75em;letter-spacing:1.5px;text-transform:uppercase;color:#3d2b56;font-weight:700;border-left:4px solid #b8934a;padding-left:8px}' +
    '.jr-card textarea,.jr-card input[type=text],.jr-card input[type=time]{width:100%;box-sizing:border-box;border:1px solid #e0d4bd;border-radius:12px;padding:10px;font:inherit;background:#fff;color:#2a2030}' +
    '.jr-card textarea{min-height:70px;resize:vertical}' +
    '.jr-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0}' +
    '.jr-row input[type=text]{flex:1;min-width:140px}' +
    '.jr-btn{background:#3d2b56;color:#f5efe4;border:0;border-radius:999px;padding:8px 14px;font:inherit;font-size:.85em;cursor:pointer}' +
    '.jr-btn.soft{background:#efe5d3;color:#3d2b56}' +
    '.jr-list{list-style:none;padding:0;margin:6px 0}' +
    '.jr-list li{display:flex;gap:8px;align-items:flex-start;justify-content:space-between;padding:8px 10px;border:1px solid #eee3cf;border-radius:12px;margin:5px 0;background:#fff}' +
    '.jr-list li.ans{opacity:.75}.jr-list li.ans .t{text-decoration:line-through}' +
    '.jr-list .t{flex:1}.jr-list small{color:#8a7a68;display:block}' +
    '.jr-list button{background:none;border:0;color:#3d2b56;font:inherit;font-size:.8em;cursor:pointer;text-decoration:underline;white-space:nowrap}' +
    '.jr-saved{font-size:.8em;color:#8a7a68}' +
    '.jr-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 4px}' +
    '.jr-tabs button{background:#efe5d3;color:#3d2b56;border:0;border-radius:999px;padding:7px 12px;font:inherit;font-size:.82em;cursor:pointer}' +
    '.jr-tabs button.on{background:#b8934a;color:#fff;font-weight:700}' +
    '#jrSheet{position:fixed;inset:0;z-index:9998;background:#f5efe4;overflow:auto;display:none;padding:10px 12px 40px}' +
    '#jrSheet.on{display:block}#jrSheet .jr-top button{background:none;border:0;font:inherit;color:#3d2b56;font-weight:700;padding:8px 0;cursor:pointer}' +
    '.jr-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#3d2b56;color:#f5efe4;padding:12px 16px;border-radius:14px;z-index:10000;max-width:90%;box-shadow:0 6px 20px rgba(0,0,0,.25)}';
  document.head.appendChild(css);

  var st = { tab: 'page', viewDay: null };
  function pages() { return getJ('ccJournal', {}); }
  function curDay() { return st.viewDay || today().day || 0; }

  function build() {
    if ($('jrCard')) return true;
    var anchor = $('brCard') || document.querySelector('#dayView .verse-card'); if (!anchor || !anchor.parentNode) return false;
    var d = document.createElement('div'); d.id = 'jrCard'; d.className = 'jr-card';
    d.innerHTML =
      '<div class="kick">Cover to Cover Journal</div><h3>Read it, then write it down</h3>' +
      '<div class="jr-tabs" id="jrTabs"><button type="button" data-t="page">Today’s page</button><button type="button" data-t="prayers">Prayer list</button><button type="button" data-t="verses">Verses to remember</button><button type="button" data-t="past">My past pages</button><button type="button" data-t="remind">Reminder</button></div>' +
      '<div id="jrBody"></div>';
    anchor.parentNode.insertBefore(d, anchor.nextSibling);
    $('jrTabs').addEventListener('click', function (e) { var t = e.target.closest('[data-t]'); if (!t) return; st.tab = t.getAttribute('data-t'); if (st.tab === 'page') st.viewDay = null; paint(); });
    $('jrBody').addEventListener('click', onClick);
    $('jrBody').addEventListener('input', onInput);
    return true;
  }

  function pageHtml() {
    var t = today(), n = curDay(), P = pages()[n] || {}, reading = (st.viewDay ? (P.reading || '') : t.reading) || '';
    var h = '<div class="jr-read"><div style="font-size:.7em;letter-spacing:2px;text-transform:uppercase;color:#e9c983;font-weight:700">' + (n ? 'Day ' + n : 'Today') + (P.date ? ' · ' + esc(P.date) : '') + '</div>' +
      '<div class="r">' + esc(reading || 'Today’s reading') + ' (KJV)</div>' +
      (reading ? '<a href="' + bg(reading) + '" target="_blank" rel="noopener">Read it</a>' : '') +
      (window.ccBible ? '<button type="button" data-a="hear">Hear it read aloud</button>' : '') + '</div>';
    if (st.viewDay) h += '<div class="jr-row"><button type="button" class="jr-btn soft" data-a="backToday">‹ Back to today</button></div>';
    h += '<div class="jr-sec">What stood out</div><textarea data-f="stood" placeholder="A verse, a person, a moment in today’s chapters…">' + esc(P.stood || '') + '</textarea>' +
      '<div class="jr-sec">My prayer</div><textarea data-f="prayer" placeholder="Talk to God about what you read…">' + esc(P.prayer || '') + '</textarea>' +
      '<div class="jr-sec">How it applies to my life</div><textarea data-f="apply" placeholder="What will I do differently because of this?">' + esc(P.apply || '') + '</textarea>' +
      '<div class="jr-row"><button type="button" class="jr-btn" data-a="share">Share my page</button><span class="jr-saved" id="jrSaved">' + (P.ts ? 'Saved' : 'Saves as you type') + '</span></div>';
    return h;
  }
  function prayersHtml() {
    var L = getJ('ccJPrayers', []);
    var h = '<div class="jr-row"><input type="text" id="jrPIn" placeholder="Who or what are you praying for?"><button type="button" class="jr-btn" data-a="addP">Add</button></div><ul class="jr-list">';
    if (!L.length) h += '<li><span class="t">Nothing here yet. Add the first person or need you are lifting up.</span></li>';
    L.forEach(function (p, i) { h += '<li class="' + (p.ans ? 'ans' : '') + '"><span class="t">' + esc(p.t) + '<small>Added ' + esc(p.d) + (p.ans ? ' · Answered ' + esc(p.ans) : '') + '</small></span><span><button type="button" data-a="ansP" data-i="' + i + '">' + (p.ans ? 'Still praying' : 'Answered') + '</button> <button type="button" data-a="delP" data-i="' + i + '">Remove</button></span></li>'; });
    return h + '</ul>';
  }
  function versesHtml() {
    var L = getJ('ccJVerses', []), t = today();
    var h = '<div class="jr-row"><input type="text" id="jrVRef" placeholder="Reference, e.g. Exodus 33:14"></div><div class="jr-row"><input type="text" id="jrVTxt" placeholder="The words (optional)"><button type="button" class="jr-btn" data-a="addV">Save verse</button></div><ul class="jr-list">';
    if (!L.length) h += '<li><span class="t">Save the verses you want to keep close.' + (t.reading ? ' Start with one from ' + esc(t.reading) + '.' : '') + '</span></li>';
    L.forEach(function (v, i) { h += '<li><span class="t"><b>' + esc(v.r) + '</b>' + (v.t ? '<br>“' + esc(v.t) + '”' : '') + '<small>Saved ' + esc(v.d) + '</small></span><span><a href="' + bg(v.r) + '" target="_blank" rel="noopener" style="font-size:.8em;color:#3d2b56">Look up</a> <button type="button" data-a="delV" data-i="' + i + '">Remove</button></span></li>'; });
    return h + '</ul>';
  }
  function pastHtml() {
    var P = pages(), keys = Object.keys(P).filter(function (k) { var p = P[k]; return p && (p.stood || p.prayer || p.apply); }).sort(function (a, b) { return b - a; });
    if (!keys.length) return '<p>Your pages will show here after you write your first one.</p>';
    return '<ul class="jr-list">' + keys.map(function (k) { var p = P[k]; return '<li><span class="t"><b>Day ' + esc(k) + (p.reading ? ' · ' + esc(p.reading) : '') + '</b><small>' + esc(p.date || '') + '</small>' + esc((p.stood || p.prayer || p.apply || '').slice(0, 90)) + '</span><button type="button" data-a="openDay" data-i="' + esc(k) + '">Open</button></li>'; }).join('') + '</ul>';
  }
  function remindHtml() {
    var r = ls('ccJRemind') || '19:30';
    return '<p>Pick a time to read and write each day. This adds a daily reminder to your own phone’s calendar (free), and the app reminds you if it is open at that time.</p>' +
      '<div class="jr-row"><input type="time" id="jrTime" value="' + esc(r) + '" style="max-width:160px"><button type="button" class="jr-btn" data-a="saveR">Save and add to my calendar</button></div><span class="jr-saved" id="jrRSaved"></span>';
  }
  function paint() {
    if (!build()) return;
    $('jrTabs').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === st.tab); });
    var f = { page: pageHtml, prayers: prayersHtml, verses: versesHtml, past: pastHtml, remind: remindHtml }[st.tab] || pageHtml;
    $('jrBody').innerHTML = f();
  }

  var tm = null;
  function onInput(e) {
    var f = e.target.getAttribute && e.target.getAttribute('data-f'); if (!f) return;
    clearTimeout(tm); var val = e.target.value;
    tm = setTimeout(function () {
      var P = pages(), n = curDay(), p = P[n] || {}; p[f] = val; p.ts = Date.now();
      if (!p.reading) p.reading = today().reading; if (!p.date) p.date = nowDate();
      P[n] = p; setJ('ccJournal', P); var s = $('jrSaved'); if (s) s.textContent = 'Saved';
    }, 500);
  }
  function toast(t) { var d = document.createElement('div'); d.className = 'jr-toast'; d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 6000); }
  function onClick(e) {
    var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a'), i = +b.getAttribute('data-i');
    if (a === 'hear') { try { closeSheet(); window.ccBible.open(); } catch (x) {} return; }
    if (a === 'backToday') { st.viewDay = null; paint(); return; }
    if (a === 'openDay') { st.viewDay = +b.getAttribute('data-i'); st.tab = 'page'; paint(); return; }
    if (a === 'addP') { var v = ($('jrPIn').value || '').trim(); if (!v) return; var L = getJ('ccJPrayers', []); L.unshift({ t: v, d: nowDate() }); setJ('ccJPrayers', L); paint(); return; }
    if (a === 'ansP') { var L2 = getJ('ccJPrayers', []); if (L2[i]) { L2[i].ans = L2[i].ans ? '' : nowDate(); setJ('ccJPrayers', L2); } paint(); return; }
    if (a === 'delP') { var L3 = getJ('ccJPrayers', []); L3.splice(i, 1); setJ('ccJPrayers', L3); paint(); return; }
    if (a === 'addV') { var r = ($('jrVRef').value || '').trim(); if (!r) return; var V = getJ('ccJVerses', []); V.unshift({ r: r, t: ($('jrVTxt').value || '').trim(), d: nowDate() }); setJ('ccJVerses', V); paint(); return; }
    if (a === 'delV') { var V2 = getJ('ccJVerses', []); V2.splice(i, 1); setJ('ccJVerses', V2); paint(); return; }
    if (a === 'saveR') { saveReminder(); return; }
    if (a === 'share') { sharePage(); return; }
  }
  function sharePage() {
    var n = curDay(), p = pages()[n] || {}, t = today();
    var txt = 'Cover to Cover Journal · Day ' + n + ': ' + (p.reading || t.reading) + ' (KJV)\n\n' +
      (p.stood ? 'What stood out: ' + p.stood + '\n\n' : '') + (p.prayer ? 'My prayer: ' + p.prayer + '\n\n' : '') + (p.apply ? 'How it applies: ' + p.apply + '\n\n' : '') +
      'Read the Bible cover to cover with us: ' + GROUP_URL;
    if (!p.stood && !p.prayer && !p.apply) { var s = $('jrSaved'); if (s) s.textContent = 'Write something first.'; return; }
    if (navigator.share) navigator.share({ title: 'Community Covenant', text: txt }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { var s = $('jrSaved'); if (s) s.textContent = 'Copied. Paste it where you want to share it.'; });
  }
  function saveReminder() {
    var v = ($('jrTime').value || '19:30'); ls('ccJRemind', v); try { if (window.ccPrefsChanged) window.ccPrefsChanged(); } catch (x) {}
    var hm = v.split(':'), d = new Date(); d.setHours(+hm[0], +hm[1], 0, 0);
    var pad = function (x) { return ('0' + x).slice(-2); };
    var dt = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00';
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Community Covenant//Journal//EN', 'BEGIN:VEVENT', 'UID:cc-journal-' + Date.now() + '@community-covenant',
      'DTSTAMP:' + dt, 'DTSTART:' + dt, 'DURATION:PT20M', 'RRULE:FREQ=DAILY', 'SUMMARY:Read and journal (Cover to Cover)',
      'DESCRIPTION:Open Community Covenant\\, read today’s chapters and write what stood out\\, your prayer and how it applies.',
      'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Time to read and journal', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    try {
      var blob = new Blob([ics], { type: 'text/calendar' }), url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = 'Community-Covenant-Journal-Reminder.ics'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
    } catch (x) {}
    var s = $('jrRSaved'); if (s) s.textContent = 'Saved for ' + v + '. Open the downloaded file to add it to your calendar.';
    armReminder();
  }
  var rt = null;
  function armReminder() {
    clearTimeout(rt); var v = ls('ccJRemind'); if (!v) return;
    var hm = v.split(':'), now = new Date(), d = new Date(); d.setHours(+hm[0], +hm[1], 0, 0); if (d <= now) d.setDate(d.getDate() + 1);
    rt = setTimeout(function () { var t = today(); toast('Time to read and journal: ' + (t.reading || 'today’s chapters') + '. Tap “My Bible Journal”.'); armReminder(); }, Math.min(d - now, 2147000000));
  }

  /* ---------- Welcome (home) screen button + full-screen sheet ---------- */
  function openSheet() {
    if (!build()) return;
    var sh = $('jrSheet');
    if (!sh) {
      sh = document.createElement('div'); sh.id = 'jrSheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', 'My Bible Journal');
      sh.innerHTML = '<div class="jr-top"><button type="button" id="jrClose">\u2039 Back</button></div><div id="jrHold"></div>';
      document.body.appendChild(sh); $('jrClose').addEventListener('click', closeSheet);
    }
    $('jrHold').appendChild($('jrCard')); sh.classList.add('on'); sh.scrollTop = 0; paint();
  }
  function closeSheet() {
    var sh = $('jrSheet'), card = $('jrCard'), anchor = $('brCard') || document.querySelector('#dayView .verse-card');
    if (card && anchor && anchor.parentNode && sh && sh.classList.contains('on')) anchor.parentNode.insertBefore(card, anchor.nextSibling);
    if (sh) sh.classList.remove('on');
  }
  function addHomeButton() {
    if ($('jrHomeBtn')) return true;
    var acts = document.querySelector('#ccWelcome .acts'); if (!acts) return false;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'jrHomeBtn'; b.className = 'ccw-btn glass';
    b.textContent = '\uD83D\uDCD6 My Bible Journal';
    b.addEventListener('click', openSheet);
    var after = $('brHomeBtn') || acts.querySelector('button[onclick="ccStudyOpen()"]');
    acts.insertBefore(b, after ? after.nextSibling : null);
    return true;
  }
  window.ccJournal = { open: openSheet, close: closeSheet, refresh: paint };
  /* deep link: ...app/#journal opens the journal (for sharing from the Bible groups) */
  function fromLink() { if (/journal/i.test(location.hash || '')) setTimeout(openSheet, 600); }

  function start() {
    if (!build()) return false;
    addHomeButton(); paint(); armReminder(); fromLink();
    return true;
  }
  function boot() { var tries = 0; if (start()) return; var iv = setInterval(function () { if (start() || ++tries > 60) clearInterval(iv); }, 500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  /* keep trying to add the home button (welcome screen may render after the day page) */
  var hb = 0, hiv = setInterval(function () { if (addHomeButton() || ++hb > 60) clearInterval(hiv); }, 1000);
})();
