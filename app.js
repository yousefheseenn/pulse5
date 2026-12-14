(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var BUILD = '14';
  var state = {
    filter: 'all', sel: 0, list: [], soundOn: true, fx: true,
    inGame: false, game: null, pending: null, revealed: false, launchAt: 0, launchTimer: null,
    peer: null, conn: null, code: '', paired: false, wasPaired: false, tries: 0,
    detailOpen: false, held: {}, labelToken: 0, padHidden: false
  };

  /* ---------------- الصوت ---------------- */
  var ac = null;
  function actx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended') { ac.resume(); }
    return ac;
  }
  function tone(freq, dur, type, vol, to, delay) {
    if (!state.soundOn) return;
    var c = actx(); if (!c) return;
    var t = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol == null ? 0.05 : vol, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.04);
  }
  var sfx = {
    move: function () { tone(1180, 0.045, 'triangle', 0.022); },
    tick: function () { tone(1500, 0.03, 'sine', 0.016); },
    ok: function () { tone(660, 0.07, 'sine', 0.045); tone(990, 0.1, 'sine', 0.038, null, 0.06); },
    back: function () { tone(520, 0.09, 'sine', 0.04, 300); },
    launch: function () { tone(180, 0.5, 'sine', 0.05, 900); tone(1200, 0.32, 'sine', 0.028, 1800, 0.16); },
    boot: function () { tone(110, 1.1, 'sine', 0.045, 220); tone(330, 1.3, 'sine', 0.022, 660, 0.12); tone(660, 0.9, 'sine', 0.018, 1320, 0.4); },
    link: function () { tone(880, 0.09, 'sine', 0.04); tone(1174, 0.09, 'sine', 0.036, null, 0.09); tone(1568, 0.16, 'sine', 0.03, null, 0.18); }
  };

  function toast(msg, ms) {
    var el = $('#toast'); el.textContent = msg; el.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove('on'); }, ms || 2200);
  }
  function clock() {
    var d = new Date(), hh = d.getHours(), mm = String(d.getMinutes()).padStart(2, '0');
    var h12 = ((hh + 11) % 12) + 1;
    $('#clock').textContent = h12 + ':' + mm + (hh < 12 ? ' ص' : ' م');
  }
  function initBattery() {
    if (!navigator.getBattery) return;
    navigator.getBattery().then(function (b) {
      function upd() {
        var p = Math.round(b.level * 100);
        $('#battFill').style.width = p + '%';
        $('#battText').textContent = p + '%';
        $('#batt').classList.toggle('low', p < 20 && !b.charging);
      }
      upd();
      b.addEventListener('levelchange', upd);
      b.addEventListener('chargingchange', upd);
    }).catch(function () {});
  }

  /* ---------------- جزيئات الخلفية ---------------- */
  function initFx() {
    var c = $('#fx'); if (!c) return;
    var ctx = c.getContext('2d'), w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), dots = [];
    function resize() {
      w = c.clientWidth; h = c.clientHeight;
      c.width = Math.floor(w * dpr); c.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function seed() {
      dots = [];
      var n = w < 620 ? 20 : 46;
      for (var i = 0; i < n; i++) {
        dots.push({
          x: Math.random() * w, y: Math.random() * h,
          r: Math.random() * 1.5 + 0.4,
          vx: (Math.random() - 0.5) * 0.09,
          vy: -(Math.random() * 0.16 + 0.03),
          a: Math.random() * 0.3 + 0.06
        });
      }
    }
    resize(); seed();
    window.addEventListener('resize', function () { resize(); seed(); });
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    (function loop() {
      requestAnimationFrame(loop);
      if (!state.fx) { ctx.clearRect(0, 0, w, h); return; }
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i];
        d.x += d.vx; d.y += d.vy;
        if (d.y < -12) { d.y = h + 12; d.x = Math.random() * w; }
        if (d.x < -12) d.x = w + 12; else if (d.x > w + 12) d.x = -12;
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.2832);
        ctx.fillStyle = 'rgba(255,255,255,' + d.a + ')'; ctx.fill();
      }
    })();
  }

  /* ---------------- الواجهة ---------------- */
  function filterList() {
    var used = {};
    GAMES.forEach(function (g) { used[g.sys] = true; });
    var out = [{ id: 'all', label: 'كل الألعاب' }];
    Object.keys(SYSTEMS).forEach(function (k) {
      if (used[k]) out.push({ id: k, label: SYSTEMS[k].label });
    });
    return out;
  }

  function buildChips() {
    var box = $('#chips'); box.innerHTML = '';
    filterList().forEach(function (f) {
      var b = document.createElement('button');
      b.className = 'chip' + (state.filter === f.id ? ' sel' : '');
      b.textContent = f.label;
      b.addEventListener('click', function () {
        if (state.filter === f.id) return;
        state.filter = f.id; state.sel = 0;
        sfx.ok(); buildChips(); buildRail();
      });
      box.appendChild(b);
    });
  }

  function buildRail() {
    state.list = state.filter === 'all' ? GAMES.slice() : GAMES.filter(function (g) { return g.sys === state.filter; });
    var rail = $('#rail'); rail.innerHTML = '';
    state.list.forEach(function (g, i) {
      var t = document.createElement('button');
      t.type = 'button';
      t.className = 'tile';
      t.style.setProperty('--tg1', g.g1);
      t.style.setProperty('--tg2', g.g2);
      t.innerHTML = '<span class="halo"></span><span class="glyph">' + g.glyph + '</span>' +
        '<span class="meta2"><span class="sys">' + SYSTEMS[g.sys].name + '</span>' +
        '<span class="title">' + g.title + '</span></span>';
      t.addEventListener('click', function () {
        if (state.sel !== i) select(i); else openDetail();
      });
      rail.appendChild(t);
    });
    if (state.sel >= state.list.length) state.sel = 0;
    select(state.sel, true);
  }

  function setLabels(g) {
    var a = $('#rowLabel'), b = $('#subLabel');
    state.labelToken++;
    var tok = state.labelToken;
    a.classList.add('swap'); b.classList.add('swap');
    setTimeout(function () {
      if (tok !== state.labelToken) return;
      a.textContent = g.title;
      b.textContent = SYSTEMS[g.sys].label + ' • ' + g.genre + ' • ' + g.year;
      a.classList.remove('swap'); b.classList.remove('swap');
    }, 130);
  }

  function select(i, silent) {
    var list = state.list;
    if (!list.length) return;
    state.sel = ((i % list.length) + list.length) % list.length;
    var tiles = $$('.tile');
    tiles.forEach(function (el, k) { el.classList.toggle('sel', k === state.sel); });
    var g = list[state.sel];
    setLabels(g);
    var root = document.documentElement.style;
    root.setProperty('--g1', g.g1);
    root.setProperty('--g2', g.g2);
    var el = tiles[state.sel];
    if (el && el.scrollIntoView) {
      try { el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: silent ? 'auto' : 'smooth' }); } catch (e) {}
    }
    if (!silent) sfx.move();
  }
  function step(dir) { select(state.sel + dir); }

  /* ---------------- تفاصيل اللعبة ---------------- */
  function openDetail() {
    var g = state.list[state.sel];
    if (!g) return;
    state.pending = g;
    var art = $('#dArt');
    art.textContent = g.glyph;
    art.style.background = 'linear-gradient(155deg,' + g.g1 + ',' + g.g2 + ')';
    $('#dTitle').textContent = g.title;
    $('#dSub').textContent = g.ar + ' — ' + SYSTEMS[g.sys].label;
    $('#dSys').textContent = SYSTEMS[g.sys].name;
    $('#dGenre').textContent = g.genre;
    $('#dYear').textContent = g.year;
    $('#dPlayers').textContent = g.players;
    $('#dBy').textContent = g.by;
    $('#dLic').textContent = g.lic;
    $('#srcBtn').href = g.src;
    state.detailOpen = true;
    $('#detail').classList.add('on');
    sfx.ok();
  }
  function closeDetail() {
    state.detailOpen = false;
    $('#detail').classList.remove('on');
    sfx.back();
  }

  /* ---------------- تشغيل اللعبة ---------------- */
  function launch() {
    var g = state.pending;
    if (!g) return;
    state.inGame = true; state.game = g; state.revealed = false; state.launchAt = Date.now();
    $('#detail').classList.remove('on');
    $('#closeGame').classList.remove('on');
    state.detailOpen = false;
    $('#app').classList.remove('ready');
    updatePad();
    $('#lTitle').textContent = g.title;
    $('#launch').classList.add('on');
    $('#frameWrap').classList.add('on');
    $('#frameWrap').classList.remove('vis');
    $('#exitBtn').classList.remove('on');
    var f = $('#frame');
    f.src = 'about:blank';
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { f.src = 'play.html?g=' + encodeURIComponent(g.id) + '&v=' + BUILD; });
    });
    sfx.launch();
    tell(['st', 'game', g.title]);
    clearTimeout(state.launchTimer);
    state.launchTimer = setTimeout(revealGame, 22000);
  }
  function revealGame() {
    if (!state.inGame || state.revealed) return;
    state.revealed = true;
    clearTimeout(state.launchTimer);
    var wait = Math.max(0, 650 - (Date.now() - state.launchAt));
    setTimeout(function () {
      $('#launch').classList.remove('on');
      $('#frameWrap').classList.add('vis');
      $('#exitBtn').classList.add('on');
      $('#padState').classList.toggle('on', state.paired);
      updatePad();
      setTimeout(function () { toast('المس الشاشة مرة واحدة عشان اللعبة تبدأ و يشتغل الصوت'); }, 900);
    }, wait);
  }
  function exitGame() {
    if (!state.inGame) return;
    state.inGame = false; state.game = null; state.revealed = false;
    clearTimeout(state.launchTimer);
    $('#frame').src = 'about:blank';
    $('#frameWrap').classList.remove('vis');
    $('#frameWrap').classList.remove('on');
    $('#launch').classList.remove('on');
    $('#exitBtn').classList.remove('on');
    $('#padState').classList.remove('on');
    updatePad();
    $('#app').classList.add('ready');
    tell(['st', 'menu']);
    sfx.back();
  }
  function inject(i, v) {
    var f = $('#frame');
    try {
      if (f.contentWindow && typeof f.contentWindow.__inject === 'function') f.contentWindow.__inject(i, v);
    } catch (e) {}
  }

  /* ---------------- ربط الموبايل ---------------- */
  function controllerURL() {
    var p = location.pathname.replace(/index\.html$/i, '');
    if (!/\/$/.test(p)) p = p.replace(/[^/]*$/, '');
    return location.origin + p + 'controller.html#' + state.code;
  }
  function renderCode() {
    var el = $('#codeText'); el.innerHTML = '';
    state.code.split('').forEach(function (c, i) {
      var s = document.createElement('span');
      s.textContent = c;
      s.style.animationDelay = (i * 45) + 'ms';
      el.appendChild(s);
    });
  }
  function setPairStatus(txt, ok) {
    var el = $('#pairStatus');
    el.textContent = txt;
    el.style.color = ok ? '#9fe3b0' : '#ffd28a';
    $('#pairBtn').classList.toggle('on', !!ok);
    $('#pairBtnText').textContent = ok ? 'الموبايل متوصل' : 'اربط الموبايل';
    $('#padState').textContent = ok ? 'الدراع: متوصل ✓' : 'الدراع: مش متوصل';
    $('#setPadState').textContent = ok ? 'متوصل ✓' : 'مش متوصل';
    $('#pair').classList.toggle('linked', !!ok);
    updatePad();
    if (ok && !state.wasPaired) { state.wasPaired = true; sfx.link(); }
    if (!ok) state.wasPaired = false;
  }
  function genCode() {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  }
  function drawQR() {
    var el = $('#qr');
    var url = controllerURL();
    $('#pairUrl').textContent = url;
    el.innerHTML = '';
    try {
      var qr = qrcode(0, 'M');
      qr.addData(url); qr.make();
      el.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 1, scalable: true });
    } catch (e) { el.textContent = 'QR مش متاح — افتح اللينك تحت'; }
  }
  function startPeer() {
    if (!window.Peer) { setPairStatus('مكتبة الاتصال مش محمّلة', false); return; }
    if (state.peer) { try { state.peer.destroy(); } catch (e) {} state.peer = null; }
    state.code = genCode();
    state.paired = false; state.wasPaired = false; state.conn = null;
    renderCode();
    drawQR();
    setPairStatus('بجهّز الاتصال…', false);

    var peer = new Peer('p5x-' + state.code, { debug: 0 });
    state.peer = peer;
    peer.on('open', function () { setPairStatus('مستني الموبايل يصوّر الكود…', false); });
    peer.on('connection', function (conn) {
      state.conn = conn;
      conn.on('open', function () {
        state.paired = true;
        setPairStatus('الموبايل اتوصل ✓', true);
        $('#padState').classList.toggle('on', state.inGame);
        tell(['st', state.inGame ? 'game' : 'menu', state.game ? state.game.title : '']);
      });
      conn.on('data', onPhoneData);
      conn.on('close', function () {
        state.paired = false; state.conn = null;
        setPairStatus('الموبايل فصل — اعمل كود جديد', false);
        $('#padState').classList.remove('on');
      });
      conn.on('error', function () { setPairStatus('في مشكلة في الاتصال', false); });
    });
    peer.on('error', function (err) {
      var t = (err && err.type) || 'unknown';
      if (t === 'unavailable-id' && state.tries < 3) { state.tries++; startPeer(); return; }
      if (t === 'peer-unavailable') return;
      setPairStatus('خطأ في الشبكة: ' + t + ' — جرّب «كود جديد»', false);
    });
    peer.on('disconnected', function () { try { peer.reconnect(); } catch (e) {} });
    startRelay();
  }
  function tell(msg) {
    try { if (state.conn && state.conn.open) state.conn.send(msg); } catch (e) {}
    try { if (mq && mq.connected) mq.publish(topic('scr'), JSON.stringify(msg)); } catch (e) {}
  }
  var mq = null, mqTimer = null;
  function topic(kind) { return 'pulse5/v1/' + state.code + '/' + kind; }
  function startRelay() {
    if (!window.mqtt) return;
    try { if (mq) { clearInterval(mqTimer); mq.end(true); } } catch (e) {}
    mq = null;
    try {
      mq = mqtt.connect('wss://broker.emqx.io:8084/mqtt', {
        clientId: 'p5x' + Math.random().toString(16).slice(2, 10),
        keepalive: 25, reconnectPeriod: 3000, connectTimeout: 9000, clean: true
      });
      mq.on('connect', function () {
        try { mq.subscribe(topic('ctl')); } catch (e) {}
        clearInterval(mqTimer);
        mqTimer = setInterval(function () {
          try { mq.publish(topic('scr'), JSON.stringify(['hello'])); } catch (e) {}
        }, 2500);
      });
      mq.on('message', function (t, payload) {
        try {
          var d = JSON.parse(payload.toString());
          if (d[0] === 'hi') setPairStatus('الموبايل اتوصل ✓', true);
          onPhoneData(d);
        } catch (e) {}
      });
      mq.on('error', function () {});
    } catch (e) {}
  }

  /* ---------------- ألعاب الويب (عالم مفتوح) ---------------- */
  var WEBMAP = {
    up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
    cross: 'Space', circle: 'KeyJ', square: 'KeyE', triangle: 'KeyK',
    l: 'ShiftLeft', r: 'KeyF', l2: 'KeyH', r2: 'KeyQ',
    start: 'A_start', select: 'KeyM'
  };
  function webKey(name, down) {
    var code = WEBMAP[name]; if (!code) return;
    var f = $('#frame');
    try { if (f && f.contentWindow && f.contentWindow.__webKey) f.contentWindow.__webKey(code, down); } catch (e) {}
  }

  /* ---------------- دراع الشاشة الكبيرة ---------------- */
  function updatePad() {
    var el = $('#tpad'), showBtn = $('#padShow');
    if (!el) return;
    var inGame = !!(state.inGame && state.revealed);
    var show = inGame && !state.padHidden;
    el.classList.toggle('on', show);
    el.setAttribute('aria-hidden', show ? 'false' : 'true');
    if (showBtn) showBtn.classList.toggle('on', inGame && !!state.padHidden);
    var fs = $('#fsBtn'); if (fs) fs.classList.toggle('on', inGame);
  }
  function bindPad() {
    var el = $('#tpad'); if (!el) return;
    $$('[data-btn]', el).forEach(function (b) {
      var name = b.getAttribute('data-btn'), down = false;
      function press(e) {
        if (e) e.preventDefault();
        if (down) return;
        down = true; b.classList.add('act');
        onPhoneData(['b', name, 1]);
      }
      function release(e) {
        if (e) e.preventDefault();
        if (!down) return;
        down = false; b.classList.remove('act');
        onPhoneData(['b', name, 0]);
      }
      b.addEventListener('pointerdown', function (e) {
        try { b.setPointerCapture(e.pointerId); } catch (err) {}
        press(e);
      });
      b.addEventListener('pointerup', release);
      b.addEventListener('pointercancel', release);
      b.addEventListener('lostpointercapture', release);
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });

    var stick = $('#tp-stick'), knob = $('#tp-knob');
    if (stick && knob) {
      var sid = null, sx = 0, sy = 0, pend = false, lastT = 0;
      function flush() {
        pend = false; lastT = Date.now();
        onPhoneData(['a', Math.round(sx * 100) / 100, Math.round(sy * 100) / 100]);
      }
      function sched() {
        if (pend) return;
        if (Date.now() - lastT < 45) { pend = true; setTimeout(function () { pend = false; flush(); }, 45); return; }
        flush();
      }
      function at(e) {
        var r = stick.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        var m = Math.sqrt(dx * dx + dy * dy); if (m > 1) { dx /= m; dy /= m; }
        var max = r.width * 0.29;
        knob.style.transform = 'translate(calc(-50% + ' + (dx * max) + 'px), calc(-50% + ' + (dy * max) + 'px))';
        var dz = 0.18;
        sx = Math.abs(dx) < dz ? 0 : dx; sy = Math.abs(dy) < dz ? 0 : dy;
        sched();
      }
      function end() {
        sid = null; stick.classList.remove('act');
        knob.style.transform = 'translate(-50%,-50%)';
        sx = 0; sy = 0; flush();
      }
      stick.addEventListener('pointerdown', function (e) {
        e.preventDefault(); stick.classList.add('act'); sid = e.pointerId;
        try { stick.setPointerCapture(e.pointerId); } catch (err) {}
        at(e);
      });
      stick.addEventListener('pointermove', function (e) {
        if (sid !== e.pointerId) return; e.preventDefault(); at(e);
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
        stick.addEventListener(ev, function (e) {
          if (sid !== null && e.pointerId !== sid) return; end();
        });
      });
    }

    var hide = $('#padHide'), show = $('#padShow');
    if (hide) hide.addEventListener('click', function (e) {
      e.preventDefault(); state.padHidden = true; updatePad(); sfx.tick();
    });
    if (show) show.addEventListener('click', function (e) {
      e.preventDefault(); state.padHidden = false; updatePad(); sfx.tick();
    });
  }

  /* ---------------- إدخال الموبايل ---------------- */
  var MAP = {
    nes: { cross: 8, circle: 0 },
    snes: { cross: 0, circle: 8, square: 1, triangle: 9 },
    gen: { cross: 8, circle: 0, square: 1, triangle: 9 },
    gba: { cross: 8, circle: 0 }
  };
  function gameButton(name) {
    var g = state.game; if (!g) return null;
    var m = MAP[g.sys] || MAP.nes;
    if (name === 'up') return 4;
    if (name === 'down') return 5;
    if (name === 'left') return 6;
    if (name === 'right') return 7;
    if (name === 'start') return 3;
    if (name === 'select') return 2;
    if (name === 'l') return 10;
    if (name === 'r') return 11;
    if (name === 'l2') return 12;
    if (name === 'r2') return 13;
    return (name in m) ? m[name] : null;
  }
  function clearHold(name) {
    var h = state.held[name];
    if (h) { clearTimeout(h.t); clearInterval(h.i); delete state.held[name]; }
  }
  function menuAction(name) {
    if (state.inGame) {
      if (name === 'circle') { return false; }
      return false;
    }
    if (state.detailOpen) {
      if (name === 'cross') { launch(); return true; }
      if (name === 'circle') { closeDetail(); return true; }
      if (name === 'left') { step(1); return true; }
      if (name === 'right') { step(-1); return true; }
      return false;
    }
    if ($('#pair').classList.contains('on') || $('#settings').classList.contains('on')) {
      if (name === 'circle') { closeSheets(); return true; }
      return false;
    }
    if (name === 'left') { step(1); return true; }
    if (name === 'right') { step(-1); return true; }
    if (name === 'cross' || name === 'start') { openDetail(); return true; }
    if (name === 'select') { openPair(); return true; }
    return false;
  }
  function onPhoneData(d) {
    if (!Array.isArray(d)) return;
    var kind = d[0];
    if (kind === 'b') {
      var name = d[1], down = !!d[2];
      if (state.inGame) {
        if (state.game && state.game.sys === 'web') { webKey(name, down); return; }
        var idx = gameButton(name);
        if (idx == null) return;
        inject(idx, down ? 1 : 0);
        return;
      }
      if (!down) { clearHold(name); return; }
      if (menuAction(name)) {
        if (name === 'left' || name === 'right') {
          clearHold(name);
          var h = { t: null, i: null };
          h.t = setTimeout(function () {
            h.i = setInterval(function () { step(name === 'left' ? 1 : -1); }, 150);
          }, 420);
          state.held[name] = h;
        }
      }
    } else if (kind === 'a') {
      onAnalog(d[1], d[2]);
    } else if (kind === 'sys') {
      if (d[1] === 'home') exitGame();
    } else if (kind === 'hi') {
      tell(['st', state.inGame ? 'game' : 'menu', state.game ? state.game.title : '']);
    }
  }
  function onAnalog(x, y) {
    if (!state.inGame) return;
    if (state.game && state.game.sys === 'web') {
      var T = 0.35;
      webKey('up', y < -T); webKey('down', y > T);
      webKey('left', x < -T); webKey('right', x > T);
      return;
    }
    var T = 0.4;
    var ax = Math.round(Math.abs(x) * 0x7fff), ay = Math.round(Math.abs(y) * 0x7fff);
    inject(16, x > 0 ? ax : 0);
    inject(17, x < 0 ? ax : 0);
    inject(18, y > 0 ? ay : 0);
    inject(19, y < 0 ? ay : 0);
    inject(4, y < -T ? 1 : 0);
    inject(5, y > T ? 1 : 0);
    inject(6, x < -T ? 1 : 0);
    inject(7, x > T ? 1 : 0);
  }

  /* ---------------- لوحات ---------------- */
  function openPair() {
    $('#pair').classList.add('on');
    if (!state.peer || !state.code) startPeer();
    else { drawQR(); renderCode(); }
    sfx.ok();
  }
  function closeSheets() {
    $('#pair').classList.remove('on');
    $('#settings').classList.remove('on');
    sfx.back();
  }

  /* ---------------- الأحداث ---------------- */
  function bind() {
    $('#pairBtn').addEventListener('click', openPair);
    $('#pairBtn2').addEventListener('click', openPair);
    $('#closePair').addEventListener('click', closeSheets);
    $('#newCode').addEventListener('click', function () { state.tries = 0; startPeer(); });
    $('#settingsBtn').addEventListener('click', function () { $('#settings').classList.add('on'); sfx.ok(); });
    $('#closeSettings').addEventListener('click', closeSheets);
    $('#aboutBtn').addEventListener('click', function () { window.open('about.html', '_blank'); });
    $('#closeDetail').addEventListener('click', closeDetail);
    $('#playBtn').addEventListener('click', launch);
    $('#exitBtn').addEventListener('click', function () {
      if (!state.inGame) return;
      $('#closeGame').classList.add('on');
      sfx.back();
    });
    $('#cgCancel').addEventListener('click', function () {
      $('#closeGame').classList.remove('on');
      sfx.tick();
    });
    $('#cgClose').addEventListener('click', function () {
      $('#closeGame').classList.remove('on');
      exitGame();
    });
    $('#fsBtn').addEventListener('click', function () {
      var d = document, el = d.documentElement;
      var req = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
      if (req) {
        try { req.call(el); } catch (e) { toast('مش قادر أشغّل ملء الشاشة'); }
        return;
      }
      toast('على الآيفون/الآيباد: زرار المشاركة ← «إضافة إلى الشاشة الرئيسية» و بتفتح بملء الشاشة', 4200);
    });

    $('#swSound').addEventListener('click', function (e) {
      state.soundOn = !state.soundOn;
      e.currentTarget.classList.toggle('on', state.soundOn);
      if (state.soundOn) sfx.ok();
    });
    $('#swFx').addEventListener('click', function (e) {
      state.fx = !state.fx;
      e.currentTarget.classList.toggle('on', state.fx);
      $('#fx').style.opacity = state.fx ? '.55' : '0';
      $('#grain').style.opacity = state.fx ? '.18' : '.08';
      sfx.tick();
    });

    document.addEventListener('keydown', function (e) {
      if (state.inGame) return;
      if (e.key === 'ArrowLeft') { step(1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { step(-1); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ') {
        if (state.detailOpen) launch(); else openDetail();
        e.preventDefault();
      } else if (e.key === 'Escape') {
        if (state.detailOpen) closeDetail(); else closeSheets();
      }
    });

    var boot = $('#boot'), started = false;
    function go() {
      if (started) return;
      started = true;
      actx(); sfx.boot();
      boot.classList.add('gone');
      setTimeout(function () { $('#app').classList.add('ready'); }, 240);
    }
    boot.addEventListener('click', go);
    document.addEventListener('pointerdown', go, { once: true });

    window.addEventListener('message', function (e) {
      if (!e.data) return;
      if (e.data.t === 'ready') revealGame();
    });
  }

  function init() {
    $('#setCount').textContent = GAMES.length + ' لعبة';
    buildChips();
    buildRail();
    clock(); setInterval(clock, 20000);
    initBattery();
    initFx();
    setPairStatus('مش متوصل', false);
    bind();
    bindPad();
  }
  init();
})();
