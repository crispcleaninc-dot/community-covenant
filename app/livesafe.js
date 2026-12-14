/* Live / Stream-safe music (Nov 30 2026).
 * Turn it on before going live (screen share on Facebook or YouTube). While it is on, the music player plays only
 * tracks that are cleared for streaming on any platform, instead of the regular gospel playlist (commercial songs,
 * which Facebook and YouTube can mute or block on a live). Turn it off and the regular playlist comes back.
 * Music: Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0
 * (https://creativecommons.org/licenses/by/4.0/). The credit shows under each song while it plays.
 * The setting is saved on this device. Nothing in the regular playlist is changed or removed.
 * Dec 11 2026 (additive):
 *  - Screen off / app in the background: YouTube can't play there, so while gospel music is on the app switches to
 *    Community Covenant's own music files (this same list) and switches back to the gospel songs on return.
 *  - Thumbs up / thumbs down on our own music. Up: plays more often for that member. Down: never plays for that member.
 *    Saved to the member's account (ccOwnUp / ccOwnDown) and logged in song feedback. A thumbs-down from the owner's
 *    account is logged as "owner-remove" so the track can be moved to "resting" for everyone. */
(function () {
  var KEY = 'ccLiveSafe', LIST = '../assets/streamsafe/streamsafe.json';
  var tracks = null, order = [], i = 0, audio = null, ducked = false, BG = false, priming = false, primed = false;
  var OWNERS = ['crispcleaninc@gmail.com', 'ccyars26@gmail.com'];
  function votes(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function saveVotes(k, o) { try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} try { if (window.ccPrefsChanged) ccPrefsChanged(); } catch (e) {} }
  function who() { try { return (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null; } catch (e) { return null; } }
  function isOwner() { var u = who(); return !!(u && u.email && OWNERS.indexOf(String(u.email).toLowerCase()) >= 0); }
  function active() { return on() || BG; }
  function setState(st) { try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = st; } catch (e) {} }
  /* play order: shuffled, without this member's thumbs-down tracks; thumbs-up tracks come up twice as often */
  function buildOrder(keepFile) {
    var dn = votes('ccOwnDown'), up = votes('ccOwnUp'), o = [];
    tracks.forEach(function (t, k) { if (dn[t.file]) return; o.push(k); if (up[t.file]) o.push(k); });
    for (var k = o.length - 1; k > 0; k--) { var m = Math.floor(Math.random() * (k + 1)); var x = o[k]; o[k] = o[m]; o[m] = x; }
    order = o; i = 0;
    if (keepFile) for (var n = 0; n < o.length; n++) if (tracks[o[n]].file === keepFile) { i = n; break; }
  }

  function on() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function vol() { var v = window.ccVolGet ? ccVolGet('music') : 65; return Math.max(0, Math.min(1, (ducked ? v * (window.CC_DUCK_LVL || .15) : v) / 100)); }
  function $(id) { return document.getElementById(id); }
  function toast(t) { try { if (window.toast) return window.toast(t); } catch (e) {} var d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);background:#372b4e;color:#fff;padding:10px 16px;border-radius:12px;z-index:9700;font:600 14px Source Sans 3,Arial'; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }

  function load(cb) {
    if (tracks) return cb();
    fetch(LIST, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      tracks = j.tracks || [];
      buildOrder();
      cb();
    }).catch(function () { tracks = []; cb(); });
  }
  function label() {
    var t = tracks && tracks[order[i]];
    var k = document.querySelector('#ccRadio .meta .k'); if (k) k.textContent = on() ? 'LIVE · Stream-safe music' : (BG ? 'Community Covenant music' : 'Gospel radio');
    thumbs(); var rr = $('ccRadio'); if (rr) rr.classList.toggle('cc-own', active());
    if (!t) { if ($('ccRT')) $('ccRT').textContent = 'Stream-safe music needs the internet'; return; }
    if ($('ccRT')) $('ccRT').textContent = t.title;
    if ($('ccRA')) $('ccRA').textContent = t.mood + ' · ' + t.credit;
    var x = $('ccRX'); if (x) { x.textContent = ''; x.classList.remove('on'); }
  }
  function show(v) {
    var r = $('ccRadio'); if (!r) return;
    r.classList.toggle('on', v); document.body.classList.toggle('cc-radio-on', v);
    var vid = r.querySelector('.vid'); if (vid) vid.style.display = on() ? 'none' : '';
    var m = $('ccTMusic'); if (m) m.classList.toggle('on', v && audio && !audio.paused);
  }
  function play() {
    var t = tracks && tracks[order[i]]; if (!t) { label(); return; }
    if (!audio) {
      audio = new Audio(); audio.preload = 'auto';
      audio.addEventListener('ended', function () { next(); });
      audio.addEventListener('error', function () { if (!priming) setTimeout(next, 400); });
      audio.addEventListener('play', function () { if (priming) return; var m = $('ccTMusic'); if (m) m.classList.add('on'); setState('playing'); });
      audio.addEventListener('pause', function () { if (priming) return; var m = $('ccTMusic'); if (m) m.classList.remove('on'); setState('paused'); });
    }
    priming = false; audio.muted = false;
    audio.src = '../assets/streamsafe/' + t.file; audio.volume = vol();
    label(); if (!BG) show(true);
    var p = audio.play(); if (p && p.catch) p.catch(function () { if (BG) setState('paused'); });
    try { if (window.ccMediaNow) ccMediaNow(t.title, on() ? 'Stream-safe music' : 'Community Covenant music'); } catch (e) {}
  }
  function next() { if (!order.length) return; i = (i + 1) % order.length; play(); }
  function prev() { if (!order.length) return; i = (i - 1 + order.length) % order.length; play(); }
  function stopAudio() { if (audio) { audio.pause(); } }

  /* ---------- thumbs up / down on our own music ---------- */
  function cur() { return active() && tracks && tracks[order[i]] || null; }
  function thumbs() {
    var t = cur(), up = votes('ccOwnUp');
    var u = $('ccRUp'); if (u) { u.classList.toggle('on', !!(t && up[t.file])); u.title = t ? 'I like this one: play it more often' : 'I like this song'; }
  }
  function log(t, kind) {
    try { var u = who(), w = u ? ((u.name || '') + ' <' + (u.email || '') + '>') : ''; google.script.run.withFailureHandler(function () {}).logSongFeedback(t.title, 'Community Covenant music', 'own:' + t.file, kind, w); } catch (e) {}
  }
  function vote(dir) {
    var t = cur(); if (!t) return false;
    var up = votes('ccOwnUp'), dn = votes('ccOwnDown');
    if (dir > 0) {
      if (up[t.file]) { delete up[t.file]; saveVotes('ccOwnUp', up); log(t, 'unup'); toast('Thumbs-up taken off.'); }
      else { up[t.file] = 1; delete dn[t.file]; saveVotes('ccOwnUp', up); saveVotes('ccOwnDown', dn); log(t, 'up'); toast('Thumbs up. We\u2019ll play this one more often.'); }
      buildOrder(t.file); thumbs(); downList(); return true;
    }
    dn[t.file] = 1; delete up[t.file]; saveVotes('ccOwnDown', dn); saveVotes('ccOwnUp', up);
    var own = isOwner(); log(t, own ? 'owner-remove' : 'down');
    toast(own ? 'Thumbs down. It won\u2019t play again, and it\u2019s marked to come off the app for everyone.' : 'Got it. We won\u2019t play that one for you again.');
    downList(); buildOrder(); if (!order.length) { stopAudio(); toast('No music left to play. You can put tracks back from your profile.'); return true; }
    i = 0; play(); return true;
  }

  window.ccLive = {
    on: on,
    active: active,
    bgOn: function () { return BG; },
    vote: vote,
    /* called while the member taps to start gospel music, so the phone lets this player start later with the screen off */
    prime: function () {
      if (primed || on() || BG) return;
      if (!audio) { audio = new Audio(); audio.preload = 'auto';
        audio.addEventListener('ended', function () { next(); });
        audio.addEventListener('error', function () { if (!priming) setTimeout(next, 400); });
        audio.addEventListener('play', function () { if (priming) return; var m = $('ccTMusic'); if (m) m.classList.add('on'); setState('playing'); });
        audio.addEventListener('pause', function () { if (priming) return; var m = $('ccTMusic'); if (m) m.classList.remove('on'); setState('paused'); }); }
      priming = true; audio.muted = true;
      if (!audio.src) audio.src = '../assets/streamsafe/flute-drum-birds-wind.mp3';
      var p = audio.play();
      var done = function () { try { audio.pause(); } catch (e) {} audio.muted = false; priming = false; };
      if (p && p.then) p.then(function () { primed = true; done(); }).catch(done); else done();
    },
    /* screen off / app hidden: true = start our own music in place of YouTube; false = stop it */
    bg: function (v) {
      if (v) { if (on() || BG) return; BG = true; load(function () { if (!BG) return; if (!order.length) { BG = false; setState('paused'); return; } play(); }); }
      else if (BG) { BG = false; stopAudio(); thumbs(); var k = document.querySelector('#ccRadio .meta .k'); if (k) k.textContent = on() ? 'LIVE · Stream-safe music' : 'Gospel radio'; }
    },
    start: function () { load(play); },
    next: next, prev: prev,
    toggle: function () { if (!audio || !audio.src) return load(play); if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); } else audio.pause(); },
    stop: function () { BG = false; stopAudio(); show(false); },
    duck: function (d) { ducked = !!d; if (audio) audio.volume = vol(); },
    applyVol: function () { if (audio) audio.volume = vol(); },
    set: function (v) {
      var was = on();
      try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {}
      paint();
      var radioOn = $('ccRadio') && $('ccRadio').classList.contains('on');
      if (v && !was) {
        try { if (window.ccRadioStopYT) ccRadioStopYT(); } catch (e) {}
        toast('Live mode on: only stream-safe music will play.');
        if (radioOn) load(play);
      } else if (!v && was) {
        stopAudio(); toast('Live mode off: your regular playlist is back.');
        var vid = document.querySelector('#ccRadio .vid'); if (vid) vid.style.display = '';
        label();
        if (radioOn && window.ccToggleMusic) { show(false); ccToggleMusic(); }
      }
    }
  };

  /* The LIVE switch: a small button in the music player, plus a floating one at the top of Wisdom Reels. */
  /* ---------- Dec 14 2026: clear Keep / Remove buttons + "turned down" list in the profile ---------- */
  function voteBtns(where, cls) {
    var w = document.createElement('span'); w.className = cls;
    w.innerHTML = '<button type="button" data-v="1" title="I like this one: play it more often">\uD83D\uDC4D Keep</button><button type="button" data-v="-1" title="Not for me: remove it">\uD83D\uDC4E Remove</button>';
    w.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (b) vote(+b.getAttribute('data-v')); });
    return w;
  }
  function downList() {
    var host = document.getElementById('settingsView'); if (!host) return;
    var card = $('ccOwnDownCard');
    if (!card) {
      card = document.createElement('div'); card.id = 'ccOwnDownCard'; card.className = 'card';
      var legal = null; host.querySelectorAll('.card h3').forEach(function (h) { if (/Legal/.test(h.textContent)) legal = h.parentNode; });
      if (legal) host.insertBefore(card, legal); else host.appendChild(card);
      card.addEventListener('click', function (e) {
        var b = e.target.closest('[data-back]'); if (!b) return;
        var dn = votes('ccOwnDown'), f = b.getAttribute('data-back'); delete dn[f]; saveVotes('ccOwnDown', dn);
        var t = (tracks || []).filter(function (x) { return x.file === f; })[0]; if (t) log(t, 'putback');
        if (tracks) buildOrder(cur() && cur().file); downList(); toast('Put back. It can play again.');
      });
    }
    var dn = votes('ccOwnDown'), files = Object.keys(dn), own = isOwner();
    var name = function (f) { var t = (tracks || []).filter(function (x) { return x.file === f; })[0]; return t ? t.title : f.replace(/\.mp3$/, '').replace(/-/g, ' '); };
    card.innerHTML = '<h3>' + (own ? 'Music marked for removal' : 'Music I turned down') + '</h3>' +
      '<p class="hint">' + (own ? 'You turned these down in Live music. They no longer play, and they come off the app for everyone at the next update.' : 'You turned these down. They won\u2019t play for you.') + '</p>' +
      (files.length ? files.map(function (f) { return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid rgba(0,0,0,.08)"><span>' + name(f).replace(/[<>&]/g, '') + '</span><button class="btn ghost small" data-back="' + f.replace(/"/g, '') + '">Put back</button></div>'; }).join('') : '<p class="hint" style="margin:6px 0 0">Nothing yet. While Live music plays, tap \uD83D\uDC4E Remove on a track you don\u2019t want.</p>');
  }
  function paint() {
    var r = $('ccRadio'); if (r) r.classList.toggle('cc-own', active());
    document.querySelectorAll('.cc-live-vote').forEach(function (v) { v.style.display = on() ? '' : 'none'; });
    document.querySelectorAll('.cc-live-btn').forEach(function (b) {
      b.classList.toggle('lv', on()); b.setAttribute('aria-pressed', on() ? 'true' : 'false');
      b.title = on() ? 'Live mode is ON: stream-safe music only. Tap to turn off.' : 'Going live? Tap for stream-safe music only.';
    });
    var k = document.querySelector('#ccRadio .meta .k'); if (k) k.textContent = on() ? 'LIVE · Stream-safe music' : 'Gospel radio';
  }
  function addButtons() {
    var css = document.createElement('style');
    css.textContent = '.cc-live-btn{border:1px solid rgba(255,255,255,.5);background:transparent;color:#fff;border-radius:999px;font:800 11px Source Sans 3,Arial;letter-spacing:.06em;padding:4px 9px;cursor:pointer;margin-left:4px}' +
      '.cc-live-btn.lv{background:#d33;border-color:#d33}' +
      '.cc-live-btn.lv::before{content:"\\25CF ";}';
    document.head.appendChild(css);
    css.textContent += '.cc-vote{display:none;gap:6px;width:100%;margin-top:6px}#ccRadio.cc-own .cc-vote{display:flex}' +
      '.cc-vote button,.cc-live-vote button{width:auto!important;padding:0 12px;border-radius:999px;border:0;background:rgba(255,255,255,.16);color:#fff;font:700 13px "Source Sans 3",Arial,sans-serif;height:32px;cursor:pointer}' +
      '#ccRadio.cc-own #ccRUp,#ccRadio.cc-own button[onclick="ccRadioDown()"]{display:none}' +
      '.cc-live-vote{display:inline-flex;gap:4px;margin-left:4px;pointer-events:auto}.cc-live-vote button{height:28px;font-size:12px;padding:0 9px;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.5)}';
    var ctl = document.querySelector('#ccRadio .ctl');
    if (ctl && !ctl.querySelector('.cc-vote')) ctl.appendChild(voteBtns(ctl, 'cc-vote'));
    if (ctl && !ctl.querySelector('.cc-live-btn')) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'cc-live-btn'; b.textContent = 'LIVE';
      b.onclick = function () { ccLive.set(!on()); }; ctl.appendChild(b);
    }
    var tb = document.querySelector('#ccReels .tbtns');
    if (tb && !tb.querySelector('.cc-live-btn')) {
      var c = document.createElement('button'); c.type = 'button'; c.className = 'cc-live-btn'; c.textContent = 'LIVE';
      c.onclick = function () { ccLive.set(!on()); if (on() && !($('ccRadio') && $('ccRadio').classList.contains('on'))) ccLive.start(); };
      tb.insertBefore(c, tb.firstChild);
    }
    /* Keep / Remove live in the music bar (it shows over the reels too); the reels top bar has no room on phones */
    downList();
    var sv = document.getElementById('settingsView');
    if (sv && window.MutationObserver && !sv.__ccObs) { sv.__ccObs = 1; new MutationObserver(function () { if (sv.classList.contains('active')) { if (!tracks) load(downList); else downList(); } }).observe(sv, { attributes: true, attributeFilter: ['class'] }); }
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButtons); else addButtons();
  /* Wisdom Reels is built when first opened, so add its button then too. */
  var tries = 0, iv = setInterval(function () { if (document.querySelector('#ccReels .tbtns')) { addButtons(); clearInterval(iv); } if (++tries > 120) clearInterval(iv); }, 1000);
})();
