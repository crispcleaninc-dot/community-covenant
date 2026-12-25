/* Community Covenant — simpler home screen (Dec 25 2026). Additive only: no button or feature is removed.
 * The welcome (home) screen had 8+ buttons and people didn't know where to start. This shows a short
 * "Start here" path with 4 choices, and keeps every other button one tap away under "More ways in".
 * Nothing is moved in the page (other add-ons insert their buttons next to existing ones), so it only
 * changes the display order with CSS and hides the extra buttons until "More ways in" is tapped.
 * New buttons that other add-ons add later go under "More ways in" automatically. */
(function () {
  'use strict';
  /* Start here, in this order. Matched by id or by the button's words, so it keeps working if labels shift a little. */
  var START = [
    { id: '', re: /watch\s*&?\s*(and\s*)?listen/i, step: '1' },
    { id: '', re: /today'?s bible study/i, step: '2' },
    { id: 'mcHomeBtn', re: /member connector|need help\? want to help/i, step: '' },
    { id: '', re: /enter my covenant/i, step: '' }
  ];
  var css = document.createElement('style');
  css.textContent =
    '#ccWelcome .acts > .cch-more{display:none}' +
    '#ccWelcome .acts.cch-open > .cch-more{display:flex}' +
    '#ccWelcome .acts > *{order:20}' +
    '#cchStart{order:0 !important;font-size:.72em;letter-spacing:2.5px;text-transform:uppercase;color:#f1d999;font-weight:700;margin:2px 0 -2px}' +
    '#cchToggle{order:10 !important;background:none !important;border:1px dashed rgba(255,255,255,.4) !important;color:#f1d999 !important;font-weight:700}' +
    '#ccWelcome .acts.cch-open #cchToggle{border-style:solid !important}';
  document.head.appendChild(css);

  function words(b) { return String(b.textContent || '').replace(/\s+/g, ' ').trim(); }
  function rank(b) {
    for (var i = 0; i < START.length; i++) if ((START[i].id && b.id === START[i].id) || START[i].re.test(words(b))) return i;
    return -1;
  }
  function tidy() {
    var acts = document.querySelector('#ccWelcome .acts'); if (!acts) return false;
    if (!document.getElementById('cchStart')) {
      var lab = document.createElement('div'); lab.id = 'cchStart'; lab.textContent = 'Start here';
      acts.insertBefore(lab, acts.firstChild);
    }
    var tg = document.getElementById('cchToggle');
    if (!tg) {
      tg = document.createElement('button'); tg.type = 'button'; tg.id = 'cchToggle'; tg.className = 'ccw-btn glass';
      tg.setAttribute('aria-expanded', 'false');
      tg.addEventListener('click', function () {
        var open = acts.classList.toggle('cch-open');
        tg.setAttribute('aria-expanded', open ? 'true' : 'false');
        label();
      });
      acts.appendChild(tg);
    }
    var extra = 0;
    Array.prototype.forEach.call(acts.children, function (el) {
      if (el.id === 'cchStart' || el.id === 'cchToggle') return;
      var r = el.tagName === 'BUTTON' ? rank(el) : -1;
      if (r >= 0) { el.classList.remove('cch-more'); el.style.order = String(r + 1); }
      else if (el.tagName === 'BUTTON' || el.tagName === 'A') { el.classList.add('cch-more'); el.style.order = '30'; extra++; }
    });
    tg.style.display = extra ? '' : 'none';
    tg.setAttribute('data-n', String(extra));
    label();
    return true;
  }
  function label() {
    var acts = document.querySelector('#ccWelcome .acts'), tg = document.getElementById('cchToggle'); if (!acts || !tg) return;
    var n = tg.getAttribute('data-n') || '';
    tg.textContent = acts.classList.contains('cch-open') ? 'Show fewer \u25B4' : 'More ways in (' + n + ') \u25BE';
  }
  var obs = null;
  function watch() {
    var acts = document.querySelector('#ccWelcome .acts'); if (!acts || obs) return !!obs;
    var busy = false;
    obs = new MutationObserver(function () { if (busy) return; busy = true; setTimeout(function () { tidy(); busy = false; }, 50); });
    obs.observe(acts, { childList: true });
    return true;
  }
  function boot() {
    var n = 0, iv = setInterval(function () { if (tidy()) watch(); if (++n > 40) clearInterval(iv); }, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.ccHomeTidy = tidy;
})();
