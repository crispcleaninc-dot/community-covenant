/* Live / Stream-safe music (Nov 30 2026).
 * Turn it on before going live (screen share on Facebook or YouTube). While it is on, the music player plays only
 * tracks that are cleared for streaming on any platform, instead of the regular gospel playlist (commercial songs,
 * which Facebook and YouTube can mute or block on a live). Turn it off and the regular playlist comes back.
 * Music: Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0
 * (https://creativecommons.org/licenses/by/4.0/). The credit shows under each song while it plays.
 * The setting is saved on this device. Nothing in the regular playlist is changed or removed. */
(function () {
  var KEY = 'ccLiveSafe', LIST = '../assets/streamsafe/streamsafe.json';
  var tracks = null, order = [], i = 0, audio = null, ducked = false;

  function on() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function vol() { var v = window.ccVolGet ? ccVolGet('music') : 65; return Math.max(0, Math.min(1, (ducked ? v * (window.CC_DUCK_LVL || .15) : v) / 100)); }
  function $(id) { return document.getElementById(id); }
  function toast(t) { try { if (window.toast) return window.toast(t); } catch (e) {} var d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);background:#372b4e;color:#fff;padding:10px 16px;border-radius:12px;z-index:9700;font:600 14px Source Sans 3,Arial'; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }

  function load(cb) {
    if (tracks) return cb();
    fetch(LIST, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      tracks = j.tracks || [];
      order = tracks.map(function (_, k) { return k; });
      for (var k = order.length - 1; k > 0; k--) { var m = Math.floor(Math.random() * (k + 1)); var t = order[k]; order[k] = order[m]; order[m] = t; }
      cb();
    }).catch(function () { tracks = []; cb(); });
  }
  function label() {
    var t = tracks && tracks[order[i]];
    var k = document.querySelector('#ccRadio .meta .k'); if (k) k.textContent = on() ? 'LIVE · Stream-safe music' : 'Gospel radio';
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
      audio.addEventListener('error', function () { setTimeout(next, 400); });
      audio.addEventListener('play', function () { var m = $('ccTMusic'); if (m) m.classList.add('on'); });
      audio.addEventListener('pause', function () { var m = $('ccTMusic'); if (m) m.classList.remove('on'); });
    }
    audio.src = '../assets/streamsafe/' + t.file; audio.volume = vol();
    label(); show(true);
    var p = audio.play(); if (p && p.catch) p.catch(function () {});
    try { if (window.ccMediaNow) ccMediaNow(t.title, 'Stream-safe music'); } catch (e) {}
  }
  function next() { if (!tracks || !tracks.length) return; i = (i + 1) % order.length; play(); }
  function prev() { if (!tracks || !tracks.length) return; i = (i - 1 + order.length) % order.length; play(); }
  function stopAudio() { if (audio) { audio.pause(); } }

  window.ccLive = {
    on: on,
    start: function () { load(play); },
    next: next, prev: prev,
    toggle: function () { if (!audio || !audio.src) return load(play); if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); } else audio.pause(); },
    stop: function () { stopAudio(); show(false); },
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
  function paint() {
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
    var ctl = document.querySelector('#ccRadio .ctl');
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
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButtons); else addButtons();
  /* Wisdom Reels is built when first opened, so add its button then too. */
  var tries = 0, iv = setInterval(function () { if (document.querySelector('#ccReels .tbtns')) { addButtons(); clearInterval(iv); } if (++tries > 120) clearInterval(iv); }, 1000);
})();
