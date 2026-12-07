/* Community Covenant — Hear the Word (Dec 7 2026). Additive only: nothing existing is removed or changed.
 * A card on the home screen (under the day's Scripture card) that reads the Bible aloud, chapter by chapter,
 * and shows the words on screen while it reads (the verse being read is highlighted; tap any verse to start there).
 *  - "Whole Bible"   : starts at Genesis 1 and keeps going, one chapter after another. Each member keeps their own place.
 *  - "Cover to Cover": reads today's Cover to Cover chapters (the day comes from app/covertocover.js).
 *  - Language        : one choice changes BOTH the voice and the words. English, French, Spanish, Hindi, Chinese,
 *                      Portuguese, Swahili. "Every Google language" is listed as coming soon.
 *  - My notes        : a box to type notes or questions on the chapter while it reads. Saved per chapter.
 * Voice: the phone's or computer's own voice for the chosen language (Web Speech). If the device has no voice for
 * a language, the words still show and the card says so.
 * Scripture text is fetched when needed and kept on the device afterwards (cache "cc-bible-v1"):
 *   api.getbible.net  — King James Version, Louis Segond 1910, Reina-Valera 1909, Chinese Union (Simplified), Almeida Atualizada
 *   bolls.life        — Hindi O.V. (BSI), Swahili Union Version
 * Settings save on the device and to the member's account (keys ccBRLang, ccBRMode, ccBRPos, ccBRNotes). */
(function () {
  'use strict';
  var NAMES = ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi', 'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation'];
  var CH = [50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22];
  var LANGS = [
    { k: 'en', name: 'English', src: 'gb', id: 'kjv', ver: 'King James Version', tts: 'en-US', w: { listen: 'Listen', pause: 'Pause', chapter: 'chapter', next: 'Next chapter', prev: 'Previous chapter' } },
    { k: 'fr', name: 'Français (French)', src: 'gb', id: 'ls1910', ver: 'Louis Segond 1910', tts: 'fr-FR', w: { listen: 'Écouter', pause: 'Pause', chapter: 'chapitre', next: 'Chapitre suivant', prev: 'Chapitre précédent' } },
    { k: 'es', name: 'Español (Spanish)', src: 'gb', id: 'valera', ver: 'Reina-Valera 1909', tts: 'es-US', w: { listen: 'Escuchar', pause: 'Pausa', chapter: 'capítulo', next: 'Capítulo siguiente', prev: 'Capítulo anterior' } },
    { k: 'hi', name: 'हिन्दी (Hindi)', src: 'bl', id: 'HIOV', ver: 'Hindi O.V. (BSI)', tts: 'hi-IN', w: { listen: 'सुनें', pause: 'रोकें', chapter: 'अध्याय', next: 'अगला अध्याय', prev: 'पिछला अध्याय' } },
    { k: 'zh', name: '中文 (Chinese)', src: 'gb', id: 'cus', ver: 'Chinese Union Version', tts: 'zh-CN', w: { listen: '聆听', pause: '暂停', chapter: '章', next: '下一章', prev: '上一章' } },
    { k: 'pt', name: 'Português (Portuguese)', src: 'gb', id: 'almeida', ver: 'Almeida Atualizada', tts: 'pt-BR', w: { listen: 'Ouvir', pause: 'Pausa', chapter: 'capítulo', next: 'Próximo capítulo', prev: 'Capítulo anterior' } },
    { k: 'sw', name: 'Kiswahili (Swahili)', src: 'bl', id: 'SUV', ver: 'Swahili Union Version', tts: 'sw-KE', w: { listen: 'Sikiliza', pause: 'Simamisha', chapter: 'sura', next: 'Sura inayofuata', prev: 'Sura iliyotangulia' } }
  ];
  var CACHE = 'cc-bible-v1';
  var synth = window.speechSynthesis || null;
  var st = { verses: [], names: {}, i: 0, playing: false, run: 0, loading: false, list: null, li: 0, err: '' };

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function changed() { try { if (window.ccPrefsChanged) window.ccPrefsChanged(); } catch (e) {} }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lang() { var k = ls('ccBRLang'); for (var n = 0; n < LANGS.length; n++) if (LANGS[n].k === k) return LANGS[n]; return LANGS[0]; }
  function mode() { return ls('ccBRMode') === 'c2c' ? 'c2c' : 'whole'; }
  function pos() { var m = /^(\d+)\.(\d+)$/.exec(ls('ccBRPos') || ''); var b = m ? +m[1] : 1, c = m ? +m[2] : 1; if (!(b >= 1 && b <= 66)) b = 1; if (!(c >= 1 && c <= CH[b - 1])) c = 1; return { b: b, c: c }; }
  function setPos(b, c) { ls('ccBRPos', b + '.' + c); changed(); }
  function notes() { try { return JSON.parse(ls('ccBRNotes') || '{}') || {}; } catch (e) { return {}; } }

  /* ---------- Cover to Cover: today's chapters ---------- */
  function bookNo(name) {
    var n = String(name).trim().toLowerCase().replace(/^psalm$/, 'psalms').replace('song of songs', 'song of solomon');
    for (var k = 0; k < 66; k++) if (NAMES[k].toLowerCase() === n) return k + 1;
    return 0;
  }
  function parseReading(r) {
    var out = [];
    String(r || '').split(';').forEach(function (p) {
      var m = /^\s*(.+?)\s+(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(p); if (!m) return;
      var b = bookNo(m[1]); if (!b) return;
      var a = +m[2], z = m[3] ? +m[3] : a;
      for (var c = a; c <= z && c <= CH[b - 1]; c++) out.push({ b: b, c: c });
    });
    return out;
  }
  function c2cToday() { try { if (window.ccC2CToday) return window.ccC2CToday(); } catch (e) {} return null; }
  function loadList() {
    var t = c2cToday(); st.list = t ? parseReading(t.reading) : []; st.day = t ? t.day : 0; st.reading = t ? t.reading : '';
    if (st.li >= st.list.length) st.li = 0;
  }
  function cur() { if (mode() === 'c2c') { if (!st.list) loadList(); return st.list[st.li] || { b: 1, c: 1 }; } return pos(); }

  /* ---------- Scripture text ---------- */
  function clean(t) { return String(t || '').replace(/<S>\d+<\/S>/gi, '').replace(/<sup>.*?<\/sup>/gi, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/[¶¶]/g, '').replace(/\s+/g, ' ').trim(); }
  function getJson(url) {
    function fromCache() { if (!window.caches) return Promise.reject(new Error('offline')); return caches.open(CACHE).then(function (c) { return c.match(url); }).then(function (r) { if (!r) throw new Error('offline'); return r.json(); }); }
    if (!window.fetch) return Promise.reject(new Error('nofetch'));
    return fromCache().catch(function () {
      return fetch(url).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        try { if (window.caches) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(url, copy); }).catch(function () {}); } } catch (e) {}
        return r.json();
      });
    });
  }
  function chapterUrl(L, b, c) { return L.src === 'gb' ? 'https://api.getbible.net/v2/' + L.id + '/' + b + '/' + c + '.json' : 'https://bolls.life/get-text/' + L.id + '/' + b + '/' + c + '/'; }
  function loadNames(L) {
    if (st.names[L.k]) return Promise.resolve(st.names[L.k]);
    var url = L.src === 'gb' ? 'https://api.getbible.net/v2/' + L.id + '/books.json' : 'https://bolls.life/get-books/' + L.id + '/';
    return getJson(url).then(function (j) {
      var a = NAMES.slice();
      if (L.src === 'gb') Object.keys(j).forEach(function (k) { var o = j[k]; if (o && o.nr >= 1 && o.nr <= 66 && o.name) a[o.nr - 1] = o.name; });
      else (j || []).forEach(function (o) { if (o && o.bookid >= 1 && o.bookid <= 66 && o.name) a[o.bookid - 1] = o.name; });
      if (L.k === 'en') a[65] = 'Revelation';
      st.names[L.k] = a; return a;
    }).catch(function () { return NAMES; });
  }
  function bookName(b) { var L = lang(); return (st.names[L.k] || NAMES)[b - 1]; }
  function loadChapter() {
    stopVoice();
    var L = lang(), p = cur(), my = ++st.run;
    st.loading = true; st.err = ''; st.verses = []; st.i = 0; paint();
    return Promise.all([getJson(chapterUrl(L, p.b, p.c)), loadNames(L)]).then(function (res) {
      if (my !== st.run) return false;
      var j = res[0], vs = L.src === 'gb' ? (j && j.verses) || [] : j || [];
      st.verses = vs.map(function (v) { return { n: v.verse, t: clean(v.text) }; }).filter(function (v) { return v.t; });
      st.loading = false; if (!st.verses.length) st.err = 'This chapter is not available in ' + L.name + ' right now.';
      paint(); return st.verses.length > 0;
    }).catch(function () {
      if (my !== st.run) return false;
      st.loading = false; st.err = 'Could not load this chapter. Check your internet connection and try again. Chapters you have already opened stay on this device.';
      paint(); return false;
    });
  }

  /* ---------- Voice ---------- */
  function voicesFor(L) { if (!synth) return []; var k = L.k; return synth.getVoices().filter(function (v) { return String(v.lang || '').toLowerCase().replace('_', '-').split('-')[0] === k; }); }
  function pickVoice(L) {
    var vs = voicesFor(L); if (!vs.length) return null;
    var want = L.tts.toLowerCase();
    var exact = vs.filter(function (v) { return String(v.lang).toLowerCase().replace('_', '-') === want; });
    var pool = exact.length ? exact : vs;
    return pool.filter(function (v) { return /natural|google|premium|enhanced/i.test(v.name); })[0] || pool[0];
  }
  function voiceState(L) { if (!synth) return 'none'; var all = synth.getVoices(); if (!all.length) return 'unknown'; return voicesFor(L).length ? 'ok' : 'missing'; }
  function duck(on) { try { if (window.ccDuck) window.ccDuck(on); else if (window.ccLive) window.ccLive.duck(on); } catch (e) {} }
  function stopVoice() { st.playing = false; st.run++; try { if (synth) synth.cancel(); } catch (e) {} duck(false); }
  /* long verses are spoken in short pieces: some browsers cut off a single long sentence part-way */
  function pieces(text) {
    var parts = String(text).match(/[^.;:!?,\u3002\uff1b\uff0c\uff01\uff1f\u3001\u0964]+[.;:!?,\u3002\uff1b\uff0c\uff01\uff1f\u3001\u0964]*\s*/g) || [String(text)], out = [], cur = '';
    parts.forEach(function (p) { if (cur && (cur + p).length > 190) { out.push(cur.trim()); cur = p; } else cur += p; });
    if (cur.trim()) out.push(cur.trim());
    return out.length ? out : [String(text)];
  }
  function say(text, L, my, done) {
    var ps = pieces(text), k = 0;
    (function nextPiece() { if (my !== st.run) return; if (k >= ps.length) return done(); sayOne(ps[k++], L, my, nextPiece); })();
  }
  function sayOne(text, L, my, done) {
    var u = new SpeechSynthesisUtterance(text), v = pickVoice(L);
    u.lang = v ? v.lang : L.tts; if (v) u.voice = v;
    u.rate = .95; u.volume = window.ccVolGet ? Math.max(0, Math.min(1, window.ccVolGet('scripture') / 100)) : 1;
    var fired = false;
    u.onend = function () { if (fired) return; fired = true; if (my === st.run) done(); };
    u.onerror = function (e) { if (fired) return; fired = true; if (my !== st.run) return; var er = e && e.error; if (er === 'interrupted' || er === 'canceled') return; pause(); st.err = 'The voice stopped on this device. Tap ' + L.w.listen + ' to try again.'; paint(); };
    st.utter = u; /* keep a reference so the browser does not drop it mid-sentence */
    synth.speak(u);
  }
  function speakFrom(i, announce) {
    var L = lang(), my = st.run, p = cur();
    if (!st.playing || my !== st.run) return;
    if (i >= st.verses.length) return chapterDone();
    st.i = i; mark();
    var go = function () { say(st.verses[i].t, L, my, function () { speakFrom(i + 1); }); };
    if (announce) say(bookName(p.b) + ' ' + L.w.chapter + ' ' + p.c + '.', L, my, go); else go();
  }
  function play(from) {
    var L = lang();
    if (!synth || !window.SpeechSynthesisUtterance) { st.err = 'This device cannot read aloud. The words are on screen for you to read.'; paint(); return; }
    if (voiceState(L) === 'missing') { st.err = 'This device has no ' + L.name + ' voice, so it cannot read this language aloud. The words are on screen. You can add a ' + L.name + ' voice in your device’s text-to-speech settings.'; paint(); return; }
    /* with the Scripture volume at 0 the browser finishes each verse instantly and would race through chapters */
    if (window.ccVolGet && !(window.ccVolGet('scripture') > 0)) { st.err = 'Your Scripture volume is turned all the way down. Turn it up in the sound settings, then tap ' + L.w.listen + '.'; paint(); return; }
    var start = function () {
      if (!st.verses.length) return;
      try { synth.cancel(); } catch (e) {}
      st.run++; st.playing = true; st.err = ''; duck(true); paint();
      var i = typeof from === 'number' ? from : st.i; if (i >= st.verses.length) i = 0;
      speakFrom(i, i === 0);
    };
    if (!st.verses.length && !st.loading) loadChapter().then(function (ok) { if (ok) start(); }); else start();
  }
  function pause() { st.playing = false; if (!st.loading) st.run++; try { if (synth) synth.cancel(); } catch (e) {} duck(false); paint(); }
  function chapterDone() {
    var m = mode();
    if (m === 'c2c') {
      if (st.li + 1 < st.list.length) { st.li++; advance(); }
      else { pause(); st.err = ''; st.msg = 'That is today’s Cover to Cover reading (Day ' + st.day + '). Mark it read in the card above.'; paint(); }
    } else {
      var p = pos();
      if (p.c < CH[p.b - 1]) setPos(p.b, p.c + 1); else if (p.b < 66) setPos(p.b + 1, 1); else { pause(); st.msg = 'You reached the end of Revelation. Glory to God!'; paint(); return; }
      advance();
    }
  }
  function advance() { var was = st.playing; loadChapter().then(function (ok) { if (ok && was && st.playing) { duck(true); paint(); speakFrom(0, true); } }); st.playing = was; paint(); }
  function step(d) {
    var was = st.playing; st.msg = '';
    if (mode() === 'c2c') { var n = st.li + d; if (n < 0 || n >= st.list.length) return; st.li = n; }
    else { var p = pos(), b = p.b, c = p.c + d; if (c < 1) { if (b === 1) return; b--; c = CH[b - 1]; } else if (c > CH[b - 1]) { if (b === 66) return; b++; c = 1; } setPos(b, c); }
    loadChapter().then(function (ok) { if (ok && was) play(0); });
  }

  /* ---------- The card ---------- */
  var css = document.createElement('style');
  css.textContent =
    '.br-card{background:#fffaf0;border:1px solid #e3d3a8;border-radius:18px;padding:18px 16px;margin:16px 0;color:#2a2040;box-shadow:0 2px 10px rgba(55,43,78,.08)}' +
    '.br-card .kick{font:700 .7em "Source Sans 3",Arial,sans-serif;letter-spacing:2px;text-transform:uppercase;color:#8a6d2a}' +
    '.br-card h3{font-family:"Cormorant Garamond",Georgia,serif;font-size:1.45em;margin:4px 0 10px;color:#372b4e}' +
    '.br-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}' +
    '.br-row button,.br-row select{font:inherit;font-size:.9em;border-radius:999px;border:1px solid #cbb983;background:#fff;color:#372b4e;padding:8px 14px;cursor:pointer;min-height:40px}' +
    '.br-row select{border-radius:12px;max-width:100%}' +
    '.br-row button.on{background:#372b4e;border-color:#372b4e;color:#fff;font-weight:700}' +
    '.br-row button.go{background:#b8964f;border-color:#b8964f;color:#fff;font-weight:700;padding:10px 22px;font-size:1em}' +
    '.br-row button:disabled{opacity:.45;cursor:default}' +
    '.br-where{font-weight:700;color:#372b4e;margin:10px 0 2px}' +
    '.br-sub{font-size:.82em;color:#6a5c7d}' +
    '.br-text{max-height:46vh;overflow-y:auto;background:#fff;border:1px solid #eadfc2;border-radius:14px;padding:12px 14px;margin:10px 0;line-height:1.75;font-size:1.08em;-webkit-overflow-scrolling:touch}' +
    '.br-text .v{display:block;padding:3px 6px;border-radius:8px;cursor:pointer}' +
    '.br-text .v sup{color:#8a6d2a;font-weight:700;margin-right:5px;font-size:.7em}' +
    '.br-text .v.on{background:#f6e7b8;box-shadow:inset 3px 0 0 #b8964f}' +
    '.br-note{background:#fdf0d6;border:1px solid #e6c98a;border-radius:12px;padding:10px 12px;margin:8px 0;font-size:.92em}' +
    '.br-card textarea{width:100%;box-sizing:border-box;min-height:84px;border:1px solid #cbb983;border-radius:12px;padding:10px;font:inherit;font-size:1em;background:#fff;color:#2a2040}' +
    '#brSheet{position:fixed;inset:0;z-index:9100;background:#1d1630;overflow-y:auto;-webkit-overflow-scrolling:touch;display:none;padding:10px 12px 110px}' +
    '#brSheet.on{display:block}' +
    '#brSheet .br-top{max-width:720px;margin:0 auto}' +
    '#brSheet #brHold{max-width:720px;margin:0 auto}' +
    '#brClose{background:transparent;border:1px solid rgba(255,255,255,.5);color:#fff;border-radius:999px;padding:9px 16px;font:700 .95em "Source Sans 3",Arial,sans-serif;cursor:pointer;min-height:40px}' +
    '.br-card label{font-weight:700;font-size:.9em;color:#372b4e;display:block;margin:12px 0 6px}';
  document.head.appendChild(css);

  function build() {
    if ($('brCard')) return true;
    var anchor = document.querySelector('#dayView .verse-card'); if (!anchor || !anchor.parentNode) return false;
    var d = document.createElement('div'); d.id = 'brCard'; d.className = 'br-card';
    var opts = LANGS.map(function (L) { return '<option value="' + L.k + '">' + esc(L.name) + '</option>'; }).join('') + '<option value="" disabled>More languages (all Google languages): coming soon</option>';
    var books = NAMES.map(function (n, k) { return '<option value="' + (k + 1) + '">' + esc(n) + '</option>'; }).join('');
    d.innerHTML =
      '<div class="kick">Hear the Word</div><h3>The Bible, read aloud</h3>' +
      '<div class="br-row" id="brModes"><button type="button" data-m="whole">Whole Bible from Genesis</button><button type="button" data-m="c2c">Today’s Cover to Cover</button></div>' +
      '<div class="br-row"><select id="brLang" aria-label="Language for the voice and the words">' + opts + '</select></div>' +
      '<div class="br-row" id="brPick"><select id="brBook" aria-label="Book">' + books + '</select><select id="brChap" aria-label="Chapter"></select></div>' +
      '<div class="br-where" id="brWhere"></div><div class="br-sub" id="brSub"></div>' +
      '<div class="br-row"><button type="button" class="go" id="brPlay"></button><button type="button" id="brPrev"></button><button type="button" id="brNext"></button></div>' +
      '<div class="br-note" id="brMsg" style="display:none"></div>' +
      '<div class="br-text" id="brText" aria-live="off"></div>' +
      '<label for="brNotes">My notes and questions on this chapter</label>' +
      '<textarea id="brNotes" placeholder="Type while it reads. Saved for this chapter."></textarea>' +
      '<div class="br-row"><button type="button" id="brShare">Share my note</button><span class="br-sub" id="brSaved"></span></div>';
    anchor.parentNode.insertBefore(d, anchor.nextSibling);
    $('brModes').addEventListener('click', function (e) { var t = e.target.closest('[data-m]'); if (!t) return; var m = t.getAttribute('data-m'); if (m === mode()) return; ls('ccBRMode', m); changed(); st.msg = ''; st.list = null; st.li = 0; loadChapter(); });
    $('brLang').addEventListener('change', function () { var was = st.playing, i = st.i; ls('ccBRLang', this.value); changed(); st.msg = ''; loadChapter().then(function (ok) { if (ok) { st.i = Math.min(i, st.verses.length - 1); mark(); if (was) play(st.i); } }); });
    $('brBook').addEventListener('change', function () { st.msg = ''; setPos(+this.value, 1); loadChapter(); });
    $('brChap').addEventListener('change', function () { st.msg = ''; setPos(pos().b, +this.value); loadChapter(); });
    $('brPlay').addEventListener('click', function () { st.msg = ''; if (st.playing) pause(); else play(); });
    $('brPrev').addEventListener('click', function () { step(-1); });
    $('brNext').addEventListener('click', function () { step(1); });
    $('brText').addEventListener('click', function (e) { var t = e.target.closest('.v'); if (!t) return; st.msg = ''; var i = +t.getAttribute('data-i'); st.i = i; mark(); play(i); });
    var nt = $('brNotes'), tm = null;
    /* a note belongs to the chapter that was open when typing began, even if the reading moves on to the next chapter */
    function saveNote() { var n = notes(), k = st.noteKey || (cur().b + '.' + cur().c), v = nt.value.trim(); if (v) n[k] = nt.value; else delete n[k]; ls('ccBRNotes', JSON.stringify(n)); changed(); var kk = k.split('.'), s = $('brSaved'); if (s) s.textContent = v ? 'Saved to ' + bookName(+kk[0]) + ' ' + kk[1] : ''; }
    nt.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(saveNote, 600); });
    nt.addEventListener('blur', function () { clearTimeout(tm); saveNote(); var p = cur(), k = p.b + '.' + p.c; if (st.noteKey !== k) { st.noteKey = k; nt.value = notes()[k] || ''; var s = $('brSaved'); if (s) s.textContent = ''; } });
    $('brShare').addEventListener('click', function () {
      var kk = (st.noteKey || (cur().b + '.' + cur().c)).split('.'), p = { b: +kk[0], c: +kk[1] }, v = nt.value.trim(); if (!v) { var s = $('brSaved'); if (s) s.textContent = 'Type a note first.'; return; }
      var text = bookName(p.b) + ' ' + p.c + ' — ' + v + '\n\nCommunity Covenant';
      if (navigator.share) navigator.share({ title: 'Community Covenant', text: text }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { var s = $('brSaved'); if (s) s.textContent = 'Copied. Paste it where you want to share it.'; });
    });
    return true;
  }
  function mark() {
    var box = $('brText'); if (!box) return;
    var on = box.querySelector('.v.on'); if (on) on.classList.remove('on');
    var el = box.querySelector('.v[data-i="' + st.i + '"]'); if (!el) return;
    if (st.playing || st.i > 0) el.classList.add('on');
    if (st.playing) box.scrollTop = Math.max(0, el.offsetTop - box.offsetTop - box.clientHeight / 3);
  }
  function paint() {
    if (!build()) return;
    var L = lang(), m = mode(), p = cur();
    $('brModes').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === m); });
    $('brLang').value = L.k;
    $('brPick').style.display = m === 'whole' ? '' : 'none';
    var names = st.names[L.k] || NAMES, bs = $('brBook');
    if (bs.getAttribute('data-l') !== L.k + (st.names[L.k] ? '1' : '0')) { bs.innerHTML = names.map(function (n, k) { return '<option value="' + (k + 1) + '">' + esc(n) + '</option>'; }).join(''); bs.setAttribute('data-l', L.k + (st.names[L.k] ? '1' : '0')); }
    bs.value = p.b;
    var cs = $('brChap'), h = ''; for (var c = 1; c <= CH[p.b - 1]; c++) h += '<option value="' + c + '">' + c + '</option>'; if (cs.getAttribute('data-b') !== String(p.b)) { cs.innerHTML = h; cs.setAttribute('data-b', p.b); } cs.value = p.c;
    $('brWhere').textContent = bookName(p.b) + ' ' + p.c;
    var sub = L.ver;
    if (m === 'c2c') sub = (st.list && st.list.length ? 'Cover to Cover Day ' + st.day + ': ' + st.reading + ' · chapter ' + (st.li + 1) + ' of ' + st.list.length : 'Cover to Cover') + ' · ' + L.ver;
    $('brSub').textContent = sub;
    $('brPlay').textContent = st.playing ? '❚❚ ' + L.w.pause : '▶ ' + L.w.listen;
    $('brPrev').textContent = '‹ ' + L.w.prev; $('brNext').textContent = L.w.next + ' ›';
    var atStart = m === 'c2c' ? st.li <= 0 : (p.b === 1 && p.c === 1), atEnd = m === 'c2c' ? !st.list || st.li >= st.list.length - 1 : (p.b === 66 && p.c === CH[65]);
    $('brPrev').disabled = atStart; $('brNext').disabled = atEnd;
    var msg = $('brMsg'), text = st.err || st.msg || '';
    if (!text && !st.loading && voiceState(L) === 'missing') text = 'This device has no ' + L.name + ' voice. The words are below for you to read.';
    msg.style.display = text ? '' : 'none'; msg.textContent = text;
    var box = $('brText'), key = L.k + ':' + p.b + ':' + p.c + ':' + st.verses.length + ':' + (st.loading ? 1 : 0);
    if (box.getAttribute('data-k') !== key) {
      box.setAttribute('data-k', key); box.setAttribute('lang', L.tts);
      box.innerHTML = st.loading ? '<span class="br-sub">Loading…</span>' : st.verses.map(function (v, i) { return '<span class="v" data-i="' + i + '"><sup>' + esc(v.n) + '</sup>' + esc(v.t) + '</span>'; }).join('');
      box.scrollTop = 0;
      var nt = $('brNotes'); if (nt && document.activeElement !== nt) { st.noteKey = p.b + '.' + p.c; nt.value = notes()[st.noteKey] || ''; var s = $('brSaved'); if (s) s.textContent = ''; }
    }
    mark();
  }

  /* ---------- Welcome (home) screen: a button that opens the same card full-screen ---------- */
  function openSheet() {
    if (!build()) return;
    var sh = $('brSheet');
    if (!sh) {
      sh = document.createElement('div'); sh.id = 'brSheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', 'The Bible, read aloud');
      sh.innerHTML = '<div class="br-top"><button type="button" id="brClose">\u2039 Back</button></div><div id="brHold"></div>';
      document.body.appendChild(sh);
      $('brClose').addEventListener('click', closeSheet);
    }
    $('brHold').appendChild($('brCard')); sh.classList.add('on'); sh.scrollTop = 0; paint();
  }
  function closeSheet() {
    var sh = $('brSheet'), card = $('brCard'), anchor = document.querySelector('#dayView .verse-card');
    if (card && anchor && anchor.parentNode) anchor.parentNode.insertBefore(card, anchor.nextSibling);
    if (sh) sh.classList.remove('on');
  }
  function addHomeButton() {
    if ($('brHomeBtn')) return true;
    var acts = document.querySelector('#ccWelcome .acts'); if (!acts) return false;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'brHomeBtn'; b.className = 'ccw-btn glass';
    b.textContent = '\uD83D\uDD0A Hear the Bible read aloud';
    b.addEventListener('click', openSheet);
    var study = acts.querySelector('button[onclick="ccStudyOpen()"]');
    acts.insertBefore(b, study ? study.nextSibling : null);
    return true;
  }

  window.ccBible = { open: openSheet, close: closeSheet, stop: pause, refresh: function () { st.list = null; if (mode() === 'c2c' && !st.playing) { st.li = 0; loadChapter(); } } };
  function start() {
    if (!build()) return false;
    addHomeButton();
    if (synth) { try { synth.addEventListener('voiceschanged', function () { paint(); }); } catch (e) {} }
    loadChapter();
    return true;
  }
  function boot() { var tries = 0; if (start()) return; var iv = setInterval(function () { if (start() || ++tries > 60) clearInterval(iv); }, 500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  /* stop reading if the page is being closed, so the voice does not carry on */
  window.addEventListener('pagehide', function () { try { if (synth) synth.cancel(); } catch (e) {} });
})();
