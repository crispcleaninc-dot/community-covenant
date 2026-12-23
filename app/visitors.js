/* Community Covenant — visitor counter v1.0 (2026-12-23). Additive; nothing on screen changes.
 * Counts people who use the app without signing in, so the team can see how many come,
 * listen, start signing up and finish.
 *  Sent: a random number kept on this device, the internet (IP) address, and ONE of these steps:
 *        landing, open, listen, signup-start, signup-done, member.
 *  The server turns the IP address into a scrambled Visitor ID and does not keep the address.
 *  Never sent: names, emails, what was typed, what was listened to, or any use of A warm place
 *  tonight, Ask for Help or the team chat. If anything here fails, the app carries on as normal. */
(function () {
  var cfg = window.COVENANT_CONFIG || {};
  if (!cfg.API_URL || !/^https:$/.test(location.protocol)) return;
  if (/[?&]family=1/.test(location.search) || window.CC_FAMILY_MODE) return; // private Family Covenant app is not counted

  function device() {
    try {
      var d = localStorage.getItem('ccVisitor');
      if (/^[a-f0-9]{16}$/.test(d || '')) return d;
      d = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(8)), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      localStorage.setItem('ccVisitor', d);
      return localStorage.getItem('ccVisitor') === d ? d : '';
    } catch (e) { return ''; }
  }
  var id = device(); if (!id) return; // storage blocked: skip, or every page load would look like a new person

  var ip = null;
  function getIp() {
    if (!ip) ip = Promise.race([
      fetch('https://api.ipify.org?format=json', { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) { return r.json(); }).then(function (d) { return String(d.ip || ''); }),
      new Promise(function (res) { setTimeout(function () { res(''); }, 4000); })
    ]).catch(function () { return ''; });
    return ip;
  }

  var chain = Promise.resolve();
  function once(step) { // each step counts once per visit
    try { if (sessionStorage.getItem('ccV_' + step)) return; sessionStorage.setItem('ccV_' + step, '1'); } catch (e) { return; }
    chain = chain.then(getIp).then(function (addr) {
      return fetch(cfg.API_URL, { method: 'POST', redirect: 'follow', keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: 'visitorPing', args: [id, step, addr] }) });
    }).catch(function () {});
  }

  if (!/\/app\//.test(location.pathname)) { once('landing'); return; }
  once('open');

  // listening: reels and songs already report through ccTrack; Hear the Word and skits through their players
  var prevTrack = window.ccTrack;
  if (prevTrack) window.ccTrack = function (type) { if (type === 'reel' || type === 'song') once('listen'); return prevTrack.apply(this, arguments); };
  var prevOpen = window.ccOpenReels;
  if (prevOpen) window.ccOpenReels = function (withMusic) { if (withMusic) once('listen'); return prevOpen.apply(this, arguments); };
  document.addEventListener('play', function () { once('listen'); }, true);

  // sign-up: first thing typed or chosen in the form by the person, then the finished account
  var form = document.getElementById('registerPage');
  if (form) ['input', 'change'].forEach(function (ev) { form.addEventListener(ev, function (e) { if (e.isTrusted) once('signup-start'); }); });
  var prevDone = window.ccCallDone;
  window.ccCallDone = function (fn, good, res) {
    if (prevDone) prevDone.apply(this, arguments);
    if (fn === 'registerUser' && good && res && res.success && !res.reused) once('signup-done');
  };

  // signed in: only a yes, never who
  var t = setInterval(function () {
    try { if (typeof currentUser !== 'undefined' && currentUser && currentUser.email) { once('member'); clearInterval(t); } } catch (e) {}
  }, 5000);
})();
