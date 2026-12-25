/* Community Covenant — Member Connector (Dec 25 2026). Additive only: nothing existing is removed or changed.
 * One place to say "I have a need" or "I want to help", plus a public board of needs placed and needs met.
 *  - I have a need   : what it is, exact amount and currency, due date, whether it grows if unpaid, household,
 *                      income and work, what they already asked of family/church/programs, skills (so we can help
 *                      them find income), who to pay (provider), prayer request, photo of the bill. PRIVATE: only the
 *                      Community Covenant team sees it (server sheet "Covenant — Needs").
 *  - I want to help  : pray, give, job leads, skills, connections, visit/call; which kinds of need (sheet "Covenant — Helpers").
 *  - Needs board     : PUBLIC counts by type, plus (only if the member says yes) screen name, age, town, type and amount,
 *                      shown in the currency of the person in need and of the person looking. Never a real name or story.
 *                      v3: identity, location and the bill are checked by the team before any help is given.
 *  - Ticker          : a one-line scrolling board on the home screen ("Needs placed 12 · Needs met 5 · Medical · Rent ...").
 * Biblical frame shown in the sheet: Acts 4:35, Acts 6:3, 1 Tim 5:4,8, 2 Thess 3:10, 2 Cor 8:21, Psalm 121:1-2.
 * v2 (Dec 25 2026): fill out the need first; at Send the person joins (free) or signs in. Status emails follow automatically.
 * Server: server/CovenantNeeds.gs (needSubmit, helperSubmit, needsBoard, myNeeds). Opens from the home screen and #connector link. */
(function () {
  'use strict';
  var TYPES = ['Medical', 'Rent / housing', 'Food', 'Utilities', 'School fees', 'Transport', 'Loan / debt', 'Funeral', 'Work / income', 'Other'];
  var WAYS = ['Pray', 'Give money', 'Job leads / work', 'Skills / services', 'Connections / referrals', 'Visit or call'];
  var GROUP_URL = 'https://www.facebook.com/groups/faithandfindingsforum';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function $(id) { return document.getElementById(id); }
  function user() { try { return (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null; } catch (e) { return null; } }
  function run(fn, args, ok, fail) {
    try {
      var r = google.script.run.withSuccessHandler(ok).withFailureHandler(fail || function () { ok({ success: false, message: 'Could not reach the server. Check your connection and try again.' }); });
      r[fn].apply(r, args);
    } catch (e) { (fail || ok)({ success: false, message: 'Could not send from here.' }); }
  }

  /* ---------- styles (app colors: plum, cream, gold) ---------- */
  var css = document.createElement('style');
  css.textContent =
    '#mcSheet{position:fixed;inset:0;z-index:2147482000;display:none;background:#f6efe2;overflow-y:auto;-webkit-overflow-scrolling:touch;color:#2a2030;font-family:"Source Sans 3",sans-serif}' +
    '#mcSheet.on{display:block}' +
    '#mcSheet .top{position:sticky;top:0;background:#3d2b56;color:#f5efe4;padding:12px 16px;display:flex;align-items:center;gap:10px;z-index:2}' +
    '#mcSheet .top button{background:none;border:0;color:#f1d999;font:inherit;font-weight:700;font-size:1em;cursor:pointer;padding:6px 0}' +
    '#mcSheet .top b{font-family:"Cormorant Garamond",Georgia,serif;font-size:1.3em;font-weight:600}' +
    '#mcSheet .wrap{max-width:560px;margin:0 auto;padding:14px 16px 40px}' +
    '#mcSheet .verse{background:#3d2b56;color:#f5efe4;border-radius:16px;padding:14px;margin:4px 0 14px;font-family:"Cormorant Garamond",Georgia,serif;font-size:1.15em;font-style:italic;line-height:1.4}' +
    '#mcSheet .verse b{display:block;font-family:"Source Sans 3",sans-serif;font-style:normal;font-size:.62em;letter-spacing:2px;color:#f1d999;margin-top:6px;text-transform:uppercase}' +
    '#mcSheet .tabs{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin:0 0 12px}' +
    '#mcSheet .tabs button{border:1px solid #d9c9a8;background:#fffaf1;color:#3d2b56;border-radius:14px;padding:12px 6px;font:inherit;font-weight:700;font-size:.92em;cursor:pointer;min-height:52px}' +
    '#mcSheet .tabs button.on{background:#3d2b56;color:#f5efe4;border-color:#3d2b56}' +
    '#mcSheet .card{background:#fffaf1;border:1px solid #e8dcc6;border-radius:18px;padding:16px;margin:0 0 14px}' +
    '#mcSheet h3{font-family:"Cormorant Garamond",Georgia,serif;font-size:1.5em;margin:0 0 6px;color:#3d2b56}' +
    '#mcSheet .hint{font-size:.88em;color:#6b5c78;line-height:1.45}' +
    '#mcSheet label{display:block;font-weight:700;font-size:.92em;color:#3d2b56;margin:12px 0 4px}' +
    '#mcSheet input[type=text],#mcSheet input[type=email],#mcSheet input[type=tel],#mcSheet input[type=number],#mcSheet input[type=date],#mcSheet select,#mcSheet textarea{width:100%;box-sizing:border-box;border:1px solid #e0d4bd;border-radius:12px;padding:11px;font:inherit;font-size:16px;background:#fff;color:#2a2030}' +
    '#mcSheet textarea{min-height:76px;resize:vertical}' +
    '#mcSheet .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
    '#mcSheet .chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}' +
    '#mcSheet .chips button{border:1px solid #d9c9a8;background:#fff;border-radius:999px;padding:9px 14px;font:inherit;font-size:.92em;cursor:pointer;color:#3d2b56}' +
    '#mcSheet .chips button.on{background:#3d2b56;color:#fff;border-color:#3d2b56}' +
    '#mcSheet .agree{display:flex;gap:10px;align-items:flex-start;margin:14px 0 4px;font-size:.88em;line-height:1.45;color:#3d2b56}' +
    '#mcSheet .agree input{margin-top:3px;width:20px;height:20px;flex:none}' +
    '#mcSheet .go{width:100%;border:0;border-radius:999px;padding:15px;margin-top:14px;font:inherit;font-weight:700;font-size:1.05em;background:linear-gradient(135deg,#f1d999,#c9a961);color:#2a2040;cursor:pointer}' +
    '#mcSheet .out{margin-top:10px;font-weight:700;color:#3d2b56;line-height:1.45}' +
    '#mcSheet .stats{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:6px 0 12px}' +
    '#mcSheet .stats div{background:#3d2b56;color:#f5efe4;border-radius:14px;padding:12px 6px;text-align:center}' +
    '#mcSheet .stats b{display:block;font-size:1.7em;font-family:"Cormorant Garamond",Georgia,serif;color:#f1d999}' +
    '#mcSheet .stats span{font-size:.75em;letter-spacing:1px;text-transform:uppercase}' +
    '#mcSheet table{width:100%;border-collapse:collapse;font-size:.92em}' +
    '#mcSheet td,#mcSheet th{padding:8px 6px;border-bottom:1px solid #eadfca;text-align:left}' +
    '#mcSheet th{color:#3d2b56;font-size:.78em;letter-spacing:1px;text-transform:uppercase}' +
    '#mcSheet .need{border:1px solid #e8dcc6;border-radius:14px;padding:12px;margin-top:10px;background:#fff;color:#2a2030;font-size:1rem;line-height:1.45}' +
    '#mcSheet ul.how{padding-left:18px;margin:6px 0 0;line-height:1.5;font-size:.92em}' +
    '#mcSheet .join{background:#f6efe2;border:1px solid #d9c9a8;border-radius:14px;padding:14px;font-weight:400}' +
    '#mcSheet .join h4{margin:0 0 6px;font-size:1.15em;color:#3d2b56}#mcSheet .join p{margin:6px 0;line-height:1.45}#mcSheet #mjMsg{font-weight:700;margin-top:10px}' +
    '#mcSheet input[type=password]{width:100%;box-sizing:border-box;border:1px solid #e0d4bd;border-radius:12px;padding:11px;font:inherit;font-size:16px;background:#fff;color:#2a2030}' +
    '#mcSheet .lnk{background:none;border:0;padding:8px 0;font:inherit;font-weight:700;color:#7a5a1f;text-decoration:underline;cursor:pointer}' +
    '#mcSheet .warn{background:#fdecea;border:1px solid #f1b8b0;border-radius:12px;padding:10px;margin-top:10px;font-size:.9em;color:#7a2418}' +
    '#mcTicker{margin:14px 0 0;max-width:520px;border-radius:14px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.25);overflow:hidden;cursor:pointer}' +
    '#mcTicker .lab{font-size:.68em;letter-spacing:2px;text-transform:uppercase;color:#f1d999;font-weight:700;padding:8px 12px 0}' +
    '#mcTicker .run{white-space:nowrap;overflow:hidden;padding:4px 0 9px}' +
    '#mcTicker .run span{display:inline-block;padding-left:100%;animation:mcScroll 28s linear infinite;font-size:.9em;color:#fff}' +
    '@keyframes mcScroll{from{transform:translateX(0)}to{transform:translateX(-100%)}}' +
    '@media (prefers-reduced-motion: reduce){#mcTicker .run span{animation:none;padding-left:12px;white-space:normal}}';
  document.head.appendChild(css);

  /* ---------- keep what they typed (Dec 25 2026) ----------
   * Leaving for Messenger, a phone Back tap, switching tabs or a page reload used to empty the form.
   * Answers are now kept on THIS phone only (7 days), put back when the form opens, and erased once sent. */
  var DKEY = 'ccNeedDraft', DDAYS = 7;
  function draftAll() { try { return JSON.parse(localStorage.getItem(DKEY) || '{}') || {}; } catch (e) { return {}; } }
  function draftSave() {
    var body = $('mcBody'); if (!body || (tab !== 'need' && tab !== 'help')) return;
    var d = { at: Date.now(), f: {}, c: {} }, any = false;
    Array.prototype.forEach.call(body.querySelectorAll('input[id],textarea[id],select[id]'), function (e) {
      if (e.type === 'file' || e.type === 'password' || /^mj/.test(e.id)) return; /* never keep passwords or sign-up details */
      if (e.type === 'checkbox') { d.f[e.id] = e.checked; if (e.checked) any = true; return; }
      d.f[e.id] = e.value; if (String(e.value).trim()) any = true;
    });
    Array.prototype.forEach.call(body.querySelectorAll('.chips[id]'), function (b) { d.c[b.id] = picked(b.id); if (d.c[b.id].length) any = true; });
    var all = draftAll(); if (any) all[tab] = d; else delete all[tab];
    try { localStorage.setItem(DKEY, JSON.stringify(all)); } catch (e) {}
  }
  function draftClear(t) { var all = draftAll(); delete all[t]; try { localStorage.setItem(DKEY, JSON.stringify(all)); } catch (e) {} }
  function draftRestore() {
    var d = draftAll()[tab]; if (!d) return;
    if (Date.now() - d.at > DDAYS * 864e5) { draftClear(tab); return; }
    Object.keys(d.f || {}).forEach(function (id) { var e = $(id); if (!e) return; if (e.type === 'checkbox') e.checked = !!d.f[id]; else if (d.f[id]) e.value = d.f[id]; });
    Object.keys(d.c || {}).forEach(function (id) { var box = $(id); if (!box) return; Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) { if (d.c[id].indexOf(b.getAttribute('data-v')) !== -1) b.classList.add('on'); }); });
  }

  /* ---------- the sheet ---------- */
  var tab = 'need', board = null, sent = {}, touched = false; /* touched: a blank form that was only opened must never erase saved answers */
  function chips(id, list, multi) {
    return '<div class="chips" id="' + id + '" data-multi="' + (multi ? 1 : 0) + '">' + list.map(function (t) { return '<button type="button" data-v="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>';
  }
  function picked(id) { return Array.prototype.map.call(document.querySelectorAll('#' + id + ' button.on'), function (b) { return b.getAttribute('data-v'); }); }
  function wireChips(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.chips'), function (box) {
      box.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (box.getAttribute('data-multi') !== '1') Array.prototype.forEach.call(box.querySelectorAll('button'), function (x) { if (x !== b) x.classList.remove('on'); });
        b.classList.toggle('on');
      });
    });
  }
  function contactFields(pfx) {
    var u = user() || {};
    return '<label for="' + pfx + 'Name">Your name</label><input type="text" id="' + pfx + 'Name" autocomplete="name" value="' + esc(u.name || '') + '">' +
      '<div class="two"><div><label for="' + pfx + 'Email">Email</label><input type="email" id="' + pfx + 'Email" autocomplete="email" value="' + esc(u.email || '') + '"></div>' +
      '<div><label for="' + pfx + 'Phone">Phone / WhatsApp</label><input type="tel" id="' + pfx + 'Phone" autocomplete="tel"></div></div>' +
      '<div class="two"><div><label for="' + pfx + 'Country">Country</label><input type="text" id="' + pfx + 'Country" autocomplete="country-name"></div>' +
      '<div><label for="' + pfx + 'City">City / State / County</label><input type="text" id="' + pfx + 'City"></div></div>';
  }
  function needForm() {
    return '<div id="mnMine"></div><div class="card"><h3>I have a need</h3>' +
      '<div class="hint">Tell us exactly what is needed so we can pray, look for help where you live, and, when we can, pay the bill straight to the provider. Only the Community Covenant team sees these answers. The public board never shows your name, contact details or story.</div>' +
      '<div class="hint" style="margin-top:8px"><b>Before you can receive help,</b> the team must check who you are, where you live, and the bill or other proof of the need. When help comes, we pay the provider directly when possible, or ask for the receipt. Please do not upload a picture of your ID here.</div>' +
      '<div class="hint" style="margin-top:8px"><b>Fill this out first.</b> When you press Send, you will join Community Covenant (free) or sign in, so we can email you a status update every day. Your answers stay on this phone while you type, so you can leave and come back.</div>' +
      contactFields('mn') +
      '<label>What kind of need?</label>' + chips('mnType', TYPES, false) +
      '<label for="mnWhat">What exactly is needed?</label><textarea id="mnWhat" placeholder="Example: my mum needs treatment for kidney stones at the county hospital"></textarea>' +
      '<div class="two"><div><label for="mnCur">Currency</label><input type="text" id="mnCur" placeholder="KES, USD, NGN…" maxlength="8"></div>' +
      '<div><label for="mnAmt">Exact amount</label><input type="number" id="mnAmt" inputmode="decimal" min="0" step="any"></div></div>' +
      '<label for="mnUsd">About how much in US dollars? (if you know)</label><input type="number" id="mnUsd" inputmode="decimal" min="0" step="any">' +
      '<label for="mnDue">When is it due?</label><input type="date" id="mnDue">' +
      '<label>Will it grow if it isn\u2019t paid? (late fees, interest, daily hospital charges)</label>' + chips('mnGrows', ['Yes', 'No', 'Not sure'], false) +
      '<label for="mnGrowsHow">If yes, how much and how often?</label><input type="text" id="mnGrowsHow" placeholder="Example: 500 KES late fee every week">' +
      '<div class="two"><div><label for="mnHouse">People in your household</label><input type="number" id="mnHouse" inputmode="numeric" min="1"></div>' +
      '<div><label for="mnIncome">Monthly income (any)</label><input type="text" id="mnIncome" placeholder="0 is okay"></div></div>' +
      '<label for="mnJob">Do you work? What do you do?</label><input type="text" id="mnJob" placeholder="Example: part-time, selling, looking for work">' +
      '<label for="mnAsked">Who have you already asked? (family, church, chama, government or health programs)</label><textarea id="mnAsked"></textarea>' +
      '<label for="mnSkills">What work can you do? (so we can look for income for you)</label><input type="text" id="mnSkills" placeholder="Example: cooking, hair, social media, driving, teaching">' +
      '<label for="mnPayee">Who would be paid? (hospital, landlord, school, lender)</label><input type="text" id="mnPayee" placeholder="Name of the provider, if you know">' +
      '<label for="mnProof">Photo of the bill, invoice or notice</label><input type="file" id="mnProof" accept="image/*">' +
      '<label for="mnPrayer">What should we pray for?</label><textarea id="mnPrayer"></textarea>' +
      '<label class="agree"><input type="checkbox" id="mnAgree"><span>I understand: the team prays first, reviews every need, checks my identity, my location and proof of the need before any help is given, and pays the provider directly when possible. Help depends on what God provides through the members and is not promised. The team may also point me to help where I live.</span></label>' +
      '<label class="agree"><input type="checkbox" id="mnBoard"><span><b>Show my need on the public board.</b> People will see a random screen name (like Lily-4821), my age, my town and country, the type of need and the amount. Never my name. If you leave this empty, only the count goes up.</span></label>' +
      '<button type="button" class="go" id="mnGo">Send my need to the team</button><div class="out" id="mnOut" role="status"></div></div>';
  }
  function helpForm() {
    return '<div class="card"><h3>I want to help</h3>' +
      '<div class="hint">Thank you for being a destiny helper. The team matches verified needs with people who can help, and pays providers directly when possible, so your gift goes where it is meant to go.</div>' +
      '<div class="hint" style="margin-top:8px"><b>You do not need to join or sign in.</b> Your answers stay on this phone while you type, so you can leave and come back.</div>' +
      contactFields('mh') +
      '<label>How can you help? (pick all that fit)</label>' + chips('mhWays', WAYS, true) +
      '<label>Which kinds of need? (optional)</label>' + chips('mhTypes', TYPES, true) +
      '<label for="mhSkills">Skills, job leads or connections you can share</label><textarea id="mhSkills"></textarea>' +
      '<label for="mhNotes">Anything else?</label><textarea id="mhNotes"></textarea>' +
      '<button type="button" class="go" id="mhGo">Send my offer to the team</button><div class="out" id="mhOut" role="status"></div></div>';
  }
  function boardView() {
    return '<div class="card"><h3>Needs board</h3><div class="hint">What God is doing through this community. Each person has a random screen name. Real names and stories are never shown.</div>' +
      '<div id="mcBoard" class="hint" style="margin-top:10px">Loading\u2026</div></div>' +
      '<div class="card"><h3>How it works</h3><ul class="how">' +
      '<li><b>Measured need.</b> "Distribution was made unto every man according as he had need" (Acts 4:35). We ask for the exact amount and the bill.</li>' +
      '<li><b>Checked first.</b> Before anyone receives help, the team checks their identity, their location and the bill. The money goes to the provider when possible, or we ask for the receipt.</li>' +
      '<li><b>Appointed people.</b> Like the seven "of honest report" in Acts 6:3, a small team reviews each need.</li>' +
      '<li><b>Family, church and local help first.</b> 1 Timothy 5:4, 8. We help people find programs where they live.</li>' +
      '<li><b>Work is part of the plan.</b> 2 Thessalonians 3:10. We share job leads and skills.</li>' +
      '<li><b>Honest records.</b> "Providing for honest things, not only in the sight of the Lord, but also in the sight of men" (2 Corinthians 8:21). Every gift and payment is written down.</li>' +
      '<li><b>God is the source.</b> "My help cometh from the Lord" (Psalm 121:2).</li></ul></div>';
  }
  function paintBoard() {
    var box = $('mcBoard'); if (!box) return;
    if (!board || !board.success) { box.textContent = board ? 'The board will fill in as needs are placed and met. Check back soon.' : 'Loading\u2026'; return; }
    var rows = TYPES.map(function (t) { var b = board.byType[t] || { placed: 0, met: 0 }; return b.placed ? '<tr><td>' + esc(t) + '</td><td>' + b.placed + '</td><td>' + b.met + '</td></tr>' : ''; }).join('');
    box.innerHTML = '<div class="stats"><div><b>' + board.placed + '</b><span>Placed</span></div><div><b>' + board.inProgress + '</b><span>In progress</span></div><div><b>' + board.met + '</b><span>Met</span></div></div>' +
      (rows ? '<table><tr><th>Type</th><th>Placed</th><th>Met</th></tr>' + rows + '</table>' : '<div>No needs placed yet. Be the first to declare a need or offer to help.</div>') + linesHtml();
    if ($('mcCur')) $('mcCur').addEventListener('change', function () { try { localStorage.setItem('ccMyCur', this.value); } catch (e) {} paintBoard(); paintTicker(); });
  }
  /* ---------- both currencies (v3): the need in its own currency and in the money of the person looking ---------- */
  var CURS = ['USD', 'KES', 'NGN', 'GHS', 'UGX', 'TZS', 'ZAR', 'RWF', 'ETB', 'XAF', 'XOF', 'CDF', 'ZMW', 'EUR', 'GBP', 'CAD', 'AUD', 'JMD', 'HTG', 'MXN', 'BRL', 'INR', 'PHP', 'CNY'], rates = null;
  var REG = { US: 'USD', KE: 'KES', NG: 'NGN', GH: 'GHS', UG: 'UGX', TZ: 'TZS', ZA: 'ZAR', RW: 'RWF', ET: 'ETB', CM: 'XAF', SN: 'XOF', CI: 'XOF', CD: 'CDF', ZM: 'ZMW', GB: 'GBP', CA: 'CAD', AU: 'AUD', JM: 'JMD', HT: 'HTG', MX: 'MXN', BR: 'BRL', IN: 'INR', PH: 'PHP', FR: 'EUR', DE: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', IE: 'EUR' };
  function code(c) { c = String(c || '').toUpperCase().replace(/[^A-Z$\u20AC\u00A3\u20A6]/g, ''); return { '$': 'USD', 'US$': 'USD', 'US': 'USD', 'DOLLARS': 'USD', 'DOLLAR': 'USD', 'KSH': 'KES', 'KSHS': 'KES', 'SHILLINGS': 'KES', 'NAIRA': 'NGN', '\u20A6': 'NGN', '\u20AC': 'EUR', '\u00A3': 'GBP', 'CEDIS': 'GHS' }[c] || c; }
  function myCur() { try { var s = localStorage.getItem('ccMyCur'); if (s) return s; } catch (e) {} return REG[((navigator.language || '').split('-').pop() || '').toUpperCase()] || 'USD'; }
  function money(n, c) { return c + ' ' + Number(n).toLocaleString('en-US', { maximumFractionDigits: n < 100 ? 2 : 0 }); }
  function other(x) { /* the same amount in the viewer's currency, or '' if it can't be worked out */
    var a = code(x.cur), b = myCur(); if (!x.amount || !rates || a === b || !rates[a] || !rates[b]) return '';
    return 'about ' + money(x.amount / rates[a] * rates[b], b);
  }
  function loadRates() {
    if (rates) return;
    try { var k = JSON.parse(localStorage.getItem('ccRates') || 'null'); if (k && Date.now() - k.at < 432e5) { rates = k.r; return; } } catch (e) {}
    fetch('https://open.er-api.com/v6/latest/USD').then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.rates) return; rates = j.rates; try { localStorage.setItem('ccRates', JSON.stringify({ at: Date.now(), r: rates })); } catch (e) {}
      paintBoard(); paintTicker();
    }).catch(function () {});
  }
  function linesHtml() {
    var L = (board && board.lines) || []; if (!L.length) return '';
    return '<label for="mcCur">Show amounts in my currency too</label><select id="mcCur">' + CURS.concat(CURS.indexOf(myCur()) < 0 ? [myCur()] : []).map(function (c) { return '<option' + (c === myCur() ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
      L.map(function (x) {
        var o = other(x);
        return '<div class="need"><b>' + esc(x.name) + '</b>' + (x.age ? ' \u00B7 ' + (/^\d/.test(x.age) ? 'age ' : '') + esc(x.age) : '') + (x.place ? ' \u00B7 ' + esc(x.place) : '') +
          '<div class="amt">' + esc(x.type) + (x.amount ? ': <b>' + esc(money(x.amount, code(x.cur) || 'USD')) + '</b>' + (o ? ' <span class="hint">(' + esc(o) + ')</span>' : '') : '') + '</div>' +
          '<span class="hint">' + esc(x.status) + (x.got ? ', ' + esc(money(x.got, code(x.cur) || 'USD')) + ' met so far' : '') + ' \u00B7 ' + (x.checked ? '\u2713 Identity, location and need checked' : 'Not checked yet') + '</span></div>';
      }).join('') + '<div class="hint" style="margin-top:8px">Converted amounts are estimates. <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a></div>';
  }
  function loadBoard(cb) {
    run('needsBoard', [], function (r) { board = r; if (r && r.lines && r.lines.length) loadRates(); paintBoard(); paintTicker(); if (cb) cb(); });
  }
  function shrink(file, cb) {
    if (!file) return cb('');
    var rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        try { cb(c.toDataURL('image/jpeg', 0.8)); } catch (e) { cb(''); }
      };
      img.onerror = function () { cb(''); };
      img.src = rd.result;
    };
    rd.onerror = function () { cb(''); };
    rd.readAsDataURL(file);
  }
  function v(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function sendNeed() {
    var out = $('mnOut'), f = {
      name: v('mnName'), email: v('mnEmail'), phone: v('mnPhone'), country: v('mnCountry'), city: v('mnCity'),
      type: picked('mnType')[0] || 'Other', what: v('mnWhat'), currency: v('mnCur'), amount: v('mnAmt'), usd: v('mnUsd'), due: v('mnDue'),
      grows: picked('mnGrows')[0] || '', growsHow: v('mnGrowsHow'), household: v('mnHouse'), income: v('mnIncome'), job: v('mnJob'),
      asked: v('mnAsked'), skills: v('mnSkills'), payee: v('mnPayee'), prayer: v('mnPrayer'), agree: !!($('mnAgree') && $('mnAgree').checked), showBoard: !!($('mnBoard') && $('mnBoard').checked)
    };
    if (!f.name) { out.textContent = 'Please add your name.'; return; }
    if (user() && user().email) f.email = user().email;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) { out.textContent = 'Please add your email. Your status updates are sent there.'; return; }
    if (!f.what) { out.textContent = 'Please tell us what is needed.'; return; }
    if (!f.agree) { out.textContent = 'Please check the box to agree to how the Member Connector works.'; return; }
    var btn = $('mnGo'); btn.disabled = true; out.textContent = 'Sending\u2026';
    shrink(($('mnProof').files || [])[0], function (proof) { post(f, proof); });
  }
  /* ---------- send; join or sign in at the end ---------- */
  function post(f, proof) {
    var out = $('mnOut'), btn = $('mnGo'), u = user(), args = [f, proof]; if (!out) return;
    if (u && u.token) args.push(u.token);
    out.textContent = 'Sending\u2026'; btn.disabled = true;
    run('needSubmit', args, function (r) {
      btn.disabled = false; btn.style.display = '';
      if (r && r.success) {
        draftClear('need'); sent.need = true; btn.style.display = 'none';
        if (r.held) out.innerHTML = '<div class="join"><h4>One last step: check your email</h4><p>We saved your need. Your reference is <b>' + esc(r.ref) + '</b>.</p><p>Open the email we just sent to <b>' + esc(f.email) + '</b> and tap <b>Verify Email</b>. Your need then goes to the team by itself. You do not have to fill this out again.</p><p>No email? Check spam, or <button type="button" class="lnk" id="mjResend">send it again</button>.</p><div id="mjMsg" role="status"></div></div>';
        else out.innerHTML = 'Received. Your reference is <b>' + esc(r.ref) + '</b>. The team will review it and pray. ' + (r.crisis ? '' : 'We will email <b>' + esc(f.email) + '</b> every day with the status until it is met. ') +
          'For prayer with the whole community right away, post a prayer request in <a href="' + GROUP_URL + '" target="_blank" rel="noopener">Faith and Findings Forum</a> (leave out private details).' +
          (r.crisis ? '<div class="warn">You are not alone. If you are thinking about ending your life or are in danger, call or text 988 (US) or your local emergency number right now. A person from our team is being told.</div>' : '');
        if ($('mjResend')) $('mjResend').addEventListener('click', function () { resend(f.email); });
        loadBoard(); mine(); return;
      }
      if (r && (r.need === 'join' || r.need === 'login')) return gate(r.need, f, proof, r.message);
      out.textContent = (r && r.message) || 'Could not send. Your answers are saved on this phone. Please try again.';
    }, function (e) {
      btn.disabled = false; var m = String((e && e.message) || e);
      if (/sign in again/i.test(m)) return gate('login', f, proof, 'Please sign in again to send your need.');
      out.textContent = m + ' Your answers are saved on this phone.';
    });
  }
  function say(t) { var m = $('mjMsg'); if (m) m.textContent = t; }
  function resend(email) { say('Sending\u2026'); run('resendVerification', [email], function (r) { say((r && r.message) || 'Please try again.'); }); }
  function ageGroup(d) {
    var b = new Date(d + 'T12:00:00'), t = new Date(); if (isNaN(b) || b > t) return null;
    var a = t.getFullYear() - b.getFullYear(); if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) a--;
    return a < 12 ? 'Under 12' : a < 18 ? 'Teen (13-17)' : a < 28 ? 'Young Adult (18-27)' : a < 61 ? 'Adult (28-60)' : 'Senior (60+)'; /* same groups as the main sign-up page */
  }
  function gate(kind, f, proof, msg) {
    var out = $('mnOut'), join = kind === 'join', full = $('fullDisclosures'); $('mnGo').style.display = 'none';
    out.innerHTML = '<div class="join"><h4>' + (join ? 'Join to send your need' : 'Sign in to send your need') + '</h4><p>' + esc(msg || '') + '</p>' +
      '<p class="hint">Email: <b>' + esc(f.email) + '</b> <button type="button" class="lnk" id="mjEdit">change</button></p>' +
      (join ? '<label for="mjDob">Date of birth</label><input type="date" id="mjDob">' : '') +
      '<label for="mjPw">' + (join ? 'Make a password (8 or more characters)' : 'Password') + '</label><input type="password" id="mjPw" autocomplete="' + (join ? 'new' : 'current') + '-password">' +
      '<button type="button" class="lnk" id="mjShow">Show password</button>' +
      (join ? '<label class="agree"><input type="checkbox" id="mjAgree"><span>I have read and agree to the Privacy Notice and Terms of Service. I will get an email about my request each day while it is open, and I can stop the daily ones any time.</span></label>' +
        '<details class="hint"><summary>Read the Privacy Notice &amp; Terms</summary>' + (full ? full.innerHTML : '') + '</details>' : '') +
      '<button type="button" class="go" id="mjGo">' + (join ? 'Join and send my need' : 'Sign in and send my need') + '</button><div id="mjMsg" role="status"></div>' +
      '<p class="hint">' + (join ? 'Already a member? <button type="button" class="lnk" id="mjSwap">Sign in</button>' : '<button type="button" class="lnk" id="mjForgot">Forgot password?</button>') + '</p></div>';
    $('mjEdit').addEventListener('click', function () { out.innerHTML = ''; $('mnGo').style.display = ''; var e = $('mnEmail'); e.focus(); e.scrollIntoView({ block: 'center' }); });
    $('mjShow').addEventListener('click', function () { var p = $('mjPw'), h = p.type === 'password'; p.type = h ? 'text' : 'password'; this.textContent = h ? 'Hide password' : 'Show password'; });
    if ($('mjSwap')) $('mjSwap').addEventListener('click', function () { gate('login', f, proof, 'Sign in with the email you joined with.'); });
    if ($('mjForgot')) $('mjForgot').addEventListener('click', function () { say('Sending\u2026'); run('requestPasswordReset', [f.email], function (r) { say((r && r.message) || 'Please try again.'); }); });
    $('mjGo').addEventListener('click', function () {
      var b = this, pw = $('mjPw').value, fail = function (m) { b.disabled = false; say(m); };
      if (join) {
        var dob = $('mjDob').value, g = dob && ageGroup(dob);
        if (!g) return say('Please add your date of birth.');
        if (pw.length < 8) return say('Your password needs 8 or more characters.');
        if (!$('mjAgree').checked) return say('Please check the box to agree.');
        b.disabled = true; say('Creating your account. Please stay on this page\u2026');
        run('registerUser', [f.email, pw, f.name, dob, g, 'No', '', '', '', { browser: navigator.userAgent, timestamp: new Date().toISOString() }], function (r) {
          if (r && r.success) return post(f, proof);
          if (r && r.isDuplicate) return gate('login', f, proof, 'You already have an account with this email. Sign in to send your need.');
          fail((r && r.message) || 'Could not create your account. Please try again.');
        }, function (e) { fail(String((e && e.message) || e)); });
      } else {
        if (!pw) return say('Please type your password.');
        b.disabled = true; say('Signing you in\u2026');
        run('loginUser', [f.email, pw], function (r) {
          if (r && r.success) { signedIn(r); f.email = r.email || f.email; return post(f, proof); }
          if (r && r.unverified) return post(f, proof); /* joined but not confirmed yet: hold the need for them */
          fail((r && r.message) || 'Could not sign you in. Please try again.');
        }, function (e) { fail(String((e && e.message) || e)); });
      }
    });
    out.scrollIntoView({ block: 'start' });
  }
  function signedIn(res) { /* same steps as the main log in, behind this sheet */
    currentUser = res;
    [function () { switchPage('appPage'); }, function () { $('entryDate').valueAsDate = new Date(); }, function () { loadProfile(); }, function () { renderDay(); }, function () { renderCorner(); }, function () { renderWorkoutOfDay(); }, function () { loadMusic(); }]
      .forEach(function (fn) { try { fn(); } catch (e) {} });
  }
  function mine() { /* a member's own requests and where each one stands */
    var u = user(), box = $('mnMine'); if (!box || !u || !u.token) return;
    run('myNeeds', [u.token], function (r) {
      var n = (r && r.needs) || [], b = $('mnMine'); if (!b || !n.length) return;
      b.innerHTML = '<div class="card"><h3>My requests</h3><table><tr><th>Request</th><th>Status</th></tr>' + n.map(function (x) { return '<tr><td>' + esc(x.type) + '<br><span class="hint">' + esc(x.ref) + '</span>' + (x.shown && x.screen ? '<br><span class="hint">On the board as ' + esc(x.screen) + '</span>' : '') + '</td><td>' + esc(x.status) + (x.missing && x.missing.length && !/^(Met|Closed)$/.test(x.status) ? '<br><span class="hint">Still to check: ' + esc(x.missing.join(', ')) + '</span>' : '') + '</td></tr>'; }).join('') + '</table></div>';
    }, function () {});
  }
  function sendHelp() {
    var out = $('mhOut'), f = { name: v('mhName'), email: v('mhEmail'), phone: v('mhPhone'), country: v('mhCountry'), city: v('mhCity'), ways: picked('mhWays'), types: picked('mhTypes'), skills: v('mhSkills'), notes: v('mhNotes') };
    if (!f.name) { out.textContent = 'Please add your name.'; return; }
    if (!f.email && !f.phone) { out.textContent = 'Please add an email or a phone / WhatsApp number.'; return; }
    if (!f.ways.length) { out.textContent = 'Pick at least one way you can help.'; return; }
    var btn = $('mhGo'); btn.disabled = true; out.textContent = 'Sending\u2026';
    run('helperSubmit', [f], function (r) {
      btn.disabled = false; if (r && r.success) { draftClear('help'); sent.help = true; }
      out.textContent = (r && r.success) ? 'Thank you. The team will reach out when there is a verified need you can help with. "Bear ye one another\u2019s burdens" (Galatians 6:2).' : ((r && r.message) || 'Could not send. Please try again.');
    });
  }
  function paint() {
    var body = $('mcBody'); if (!body) return;
    Array.prototype.forEach.call(document.querySelectorAll('#mcSheet .tabs button'), function (b) { b.classList.toggle('on', b.getAttribute('data-t') === tab); });
    body.innerHTML = tab === 'need' ? needForm() : tab === 'help' ? helpForm() : boardView();
    wireChips(body); sent[tab] = false; touched = false; draftRestore();
    if (tab === 'need') { $('mnGo').addEventListener('click', sendNeed); mine(); }
    if (tab === 'help') $('mhGo').addEventListener('click', sendHelp);
    if (tab === 'board') { paintBoard(); loadBoard(); }
  }
  function open(t) {
    var sh = $('mcSheet');
    if (!sh) {
      sh = document.createElement('div'); sh.id = 'mcSheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', 'Member Connector');
      sh.innerHTML = '<div class="top"><button type="button" id="mcClose">\u2039 Back</button><b>Member Connector</b></div><div class="wrap">' +
        '<div class="verse">\u201CI will lift up mine eyes unto the hills, from whence cometh my help. My help cometh from the Lord.\u201D<b>Psalm 121:1\u20132</b></div>' +
        '<div class="tabs"><button type="button" data-t="need">I have a need</button><button type="button" data-t="help">I want to help</button><button type="button" data-t="board">Needs board</button></div>' +
        '<div id="mcBody"></div></div>';
      document.body.appendChild(sh);
      $('mcClose').addEventListener('click', close);
      var keep = function () { if (touched && !sent[tab]) draftSave(); };
      sh.addEventListener('input', function () { touched = true; sent[tab] = false; keep(); });
      sh.addEventListener('change', keep);
      sh.addEventListener('click', function (e) { if (e.target.closest('.chips button')) { touched = true; sent[tab] = false; setTimeout(keep, 0); } });
      window.addEventListener('pagehide', function () { if (sh.classList.contains('on')) keep(); });
      window.addEventListener('popstate', function () { if (sh.classList.contains('on')) hide(); });
      sh.querySelector('.tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { tab = b.getAttribute('data-t'); paint(); sh.scrollTop = 0; } });
    }
    if (t) tab = t;
    var was = sh.classList.contains('on');
    sh.classList.add('on'); sh.scrollTop = 0; paint();
    /* phone Back closes this sheet instead of leaving the app */
    if (!was) try { history.pushState({ mcSheet: 1 }, '', location.href); } catch (e) {}
  }
  function hide() { var sh = $('mcSheet'); if (sh) sh.classList.remove('on'); }
  function close() { hide(); try { if (history.state && history.state.mcSheet) history.back(); } catch (e) {} }

  /* ---------- home screen: button + ticker ---------- */
  function tickerText() {
    if (!board || !board.success) return 'Have a need, or want to help? Tap here. Real names are never shown.';
    var parts = ['Needs placed: ' + board.placed, 'In progress: ' + board.inProgress, 'Needs met: ' + board.met];
    TYPES.forEach(function (t) { var b = board.byType[t]; if (b && b.placed) parts.push(t + ': ' + b.placed + ' placed, ' + b.met + ' met'); });
    ((board.lines) || []).filter(function (x) { return x.status !== 'Met'; }).slice(0, 5).forEach(function (x) { var o = other(x); parts.push([x.name, x.age ? (/^\d/.test(x.age) ? 'age ' : '') + x.age : '', x.place, x.type, x.amount ? money(x.amount, code(x.cur) || 'USD') + (o ? ' (' + o + ')' : '') : ''].filter(String).join(', ')); });
    parts.push('Tap to declare a need or offer help');
    return parts.join('   \u2022   ');
  }
  function paintTicker() { var s = document.querySelector('#mcTicker .run span'); if (s) s.textContent = tickerText(); }
  function addHome() {
    var acts = document.querySelector('#ccWelcome .acts'); if (!acts) return false;
    if (!$('mcHomeBtn')) {
      var b = document.createElement('button'); b.type = 'button'; b.id = 'mcHomeBtn'; b.className = 'ccw-btn glass';
      b.textContent = '\uD83E\uDD1D Need help? Want to help?';
      b.addEventListener('click', function () { open('need'); });
      var after = document.querySelector('#ccWelcome .acts button[onclick="ccStudyOpen()"]');
      acts.insertBefore(b, after ? after.nextSibling : acts.firstChild ? acts.firstChild.nextSibling : null);
    }
    if (!$('mcTicker')) {
      var t = document.createElement('div'); t.id = 'mcTicker'; t.setAttribute('role', 'button'); t.setAttribute('aria-label', 'Needs board: needs placed and needs met. Tap to open.');
      t.innerHTML = '<div class="lab">Needs board \u00B7 Member Connector</div><div class="run"><span></span></div>';
      t.addEventListener('click', function () { open('board'); });
      acts.parentNode.insertBefore(t, acts.nextSibling);
      paintTicker();
    }
    return true;
  }
  window.ccConnector = { open: open, close: close, refresh: loadBoard };
  function fromLink() { if (/connector|need/i.test(location.hash || '')) setTimeout(function () { open(/help/i.test(location.hash) ? 'help' : /board/i.test(location.hash) ? 'board' : 'need'); }, 700); }
  function boot() {
    var n = 0, iv = setInterval(function () { if (addHome() || ++n > 60) clearInterval(iv); }, 800);
    fromLink();
    setTimeout(function () { if (navigator.onLine !== false) loadBoard(); }, 2500);
    setInterval(function () { if (document.visibilityState === 'visible' && navigator.onLine !== false) loadBoard(); }, 300000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
