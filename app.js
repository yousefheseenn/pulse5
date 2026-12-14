(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));

  const state = {
    filter: 'all', sel: 0, list: [], soundOn: true,
    inGame: false, game: null, pending: null,
    peer: null, conn: null, code: '', paired: false, tries: 0,
    detailOpen: false, held: {}
  };

  /* ---------------- الصوت ---------------- */
  let ac = null;
  function actx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended') { ac.resume(); }
    return ac;
  }
  function beep(freq, dur, type, vol, to) {
    if (!state.soundOn) return;
    const c = actx(); if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (to) { o.frequency.exponentialRampToValueAtTime(to, t + dur); }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol == null ? 0.05 : vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.03);
  }
  const sfx = {
    move: () => beep(720, 0.055, 'triangle', 0.035),
    ok: () => { beep(620, 0.08, 'sine', 0.055); setTimeout(() => beep(980, 0.11, 'sine', 0.045), 65); },
    back: () => beep(420, 0.09, 'sine', 0.045, 250),
    launch: () => { beep(300, 0.2, 'sine', 0.05, 900); setTimeout(() => beep(1350, 0.22, 'sine', 0.035), 150); },
    boot: () => { beep(180, 0.5, 'sine', 0.05, 620); setTimeout(() => beep(640, 0.7, 'sine', 0.03, 1000), 220); }
  };

  /* ---------------- المساعدة ---------------- */
  function toast(msg, ms) {
    const el = $('#toast'); el.textContent = msg; el.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), ms || 2200);
  }
  function clock() {
    const d = new Date();
    const hh = d.getHours(), mm = String(d.getMinutes()).padStart(2, '0');
    const h12 = ((hh + 11) % 12) + 1;
    $('#clock').textContent = h12 + ':' + mm + (hh < 12 ? ' ص' : ' م');
  }

  /* ---------------- الواجهة ---------------- */
  const FILTERS = [
    { id: 'all', label: 'كل الألعاب' },
    { id: 'nes', label: 'NES' },
    { id: 'snes', label: 'سوبر نينتندو' },
    { id: 'gen', label: 'ميجا درايف' },
    { id: 'gba', label: 'جيم بوي أدفانس' }
  ];

  function buildChips() {
    const box = $('#chips'); box.innerHTML = '';
    FILTERS.forEach(f => {
      const b = document.createElement('button');
      b.className = 'chip' + (state.filter === f.id ? ' sel' : '');
      b.textContent = f.label;
      b.addEventListener('click', () => {
        if (state.filter === f.id) return;
        state.filter = f.id; state.sel = 0;
        sfx.ok(); buildChips(); buildRail();
      });
      box.appendChild(b);
    });
  }

  function buildRail() {
    state.list = state.filter === 'all' ? GAMES.slice() : GAMES.filter(g => g.sys === state.filter);
    const rail = $('#rail'); rail.innerHTML = '';
    state.list.forEach((g, i) => {
      const t = document.createElement('button');
      t.type = 'button';
      t.className = 'tile';
      t.style.setProperty('--g1', g.g1);
      t.style.setProperty('--g2', g.g2);
      t.innerHTML = '<span class="glyph">' + g.glyph + '</span>' +
        '<span class="meta"><span class="sys">' + SYSTEMS[g.sys].name + '</span>' +
        '<span class="title">' + g.title + '</span></span>';
      t.addEventListener('click', () => {
        if (state.sel !== i) { select(i); } else { openDetail(); }
      });
      rail.appendChild(t);
    });
    if (state.sel >= state.list.length) state.sel = 0;
    select(state.sel, true);
  }

  function select(i, silent) {
    const list = state.list;
    if (!list.length) return;
    state.sel = ((i % list.length) + list.length) % list.length;
    const tiles = $$('.tile');
    tiles.forEach((el, k) => el.classList.toggle('sel', k === state.sel));
    const g = list[state.sel];
    $('#rowLabel').textContent = g.title;
    $('#subLabel').textContent = SYSTEMS[g.sys].label + ' • ' + g.genre + ' • ' + g.year;
    const root = document.documentElement.style;
    root.setProperty('--g1', g.g1);
    root.setProperty('--g2', g.g2);
    const el = tiles[state.sel];
    if (el && el.scrollIntoView) {
      try { el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: silent ? 'auto' : 'smooth' }); } catch (e) {}
    }
    if (!silent) sfx.move();
  }

  function step(dir) { select(state.sel + dir); }

  /* ---------------- تفاصيل اللعبة ---------------- */
  function openDetail() {
    const g = state.list[state.sel];
    if (!g) return;
    state.pending = g;
    $('#dArt').textContent = g.glyph;
    $('#dArt').style.background = 'linear-gradient(155deg,' + g.g1 + ',' + g.g2 + ')';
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
    const g = state.pending;
    if (!g) return;
    state.inGame = true;
    state.game = g;
    $('#detail').classList.remove('on');
    state.detailOpen = false;
    $('#app').classList.add('hidden');
    $('#frame').src = 'play.html?g=' + encodeURIComponent(g.id);
    $('#frameWrap').classList.add('on');
    $('#exitBtn').classList.add('on');
    $('#padState').classList.toggle('on', state.paired);
    sfx.launch();
    tell(['st', 'game', g.title]);
  }
  function exitGame() {
    if (!state.inGame) return;
    state.inGame = false; state.game = null;
    $('#frame').src = 'about:blank';
    $('#frameWrap').classList.remove('on');
    $('#exitBtn').classList.remove('on');
    $('#padState').classList.remove('on');
    $('#app').classList.remove('hidden');
    tell(['st', 'menu']);
    sfx.back();
  }
  function inject(i, v) {
    const f = $('#frame');
    try {
      if (f.contentWindow && typeof f.contentWindow.__inject === 'function') f.contentWindow.__inject(i, v);
    } catch (e) {}
  }

  /* ---------------- ربط الموبايل ---------------- */
  function controllerURL() {
    let p = location.pathname.replace(/index\.html$/i, '');
    if (!/\/$/.test(p)) p = p.replace(/[^/]*$/, '');
    return location.origin + p + 'controller.html#' + state.code;
  }
  function setPairStatus(txt, ok) {
    const el = $('#pairStatus');
    el.textContent = txt;
    el.style.color = ok ? '#9fe3b0' : '#ffd28a';
    const pill = $('#pairBtn');
    pill.classList.toggle('on', !!ok);
    $('#pairBtnText').textContent = ok ? 'الموبايل متوصل' : 'اربط الموبايل';
    $('#padState').textContent = ok ? 'الدراع: متوصل ✓' : 'الدراع: مش متوصل';
    $('#setPadState').textContent = ok ? 'متوصل ✓' : 'مش متوصل';
  }
  function genCode() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  }
  function drawQR() {
    const el = $('#qr');
    const url = controllerURL();
    $('#pairUrl').textContent = url;
    el.innerHTML = '';
    try {
      const qr = qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      el.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 1, scalable: true });
    } catch (e) {
      el.textContent = 'QR مش متاح — افتح اللينك تحت';
    }
  }
  function startPeer() {
    if (!window.Peer) { setPairStatus('مكتبة الاتصال مش محمّلة', false); return; }
    if (state.peer) { try { state.peer.destroy(); } catch (e) {} state.peer = null; }
    state.code = genCode();
    state.paired = false;
    state.conn = null;
    $('#codeText').textContent = state.code;
    drawQR();
    setPairStatus('بجهّز الاتصال…', false);

    const peer = new Peer('p5x-' + state.code, { debug: 0 });
    state.peer = peer;

    peer.on('open', () => { setPairStatus('مستني الموبايل يصوّر الكود…', false); });
    peer.on('connection', (conn) => {
      state.conn = conn;
      conn.on('open', () => {
        state.paired = true;
        setPairStatus('الموبايل اتوصل ✓', true);
        $('#padState').classList.toggle('on', state.inGame);
        sfx.ok();
        tell(['st', state.inGame ? 'game' : 'menu', state.game ? state.game.title : '']);
      });
      conn.on('data', onPhoneData);
      conn.on('close', () => {
        state.paired = false; state.conn = null;
        setPairStatus('الموبايل فصل — اعمل كود جديد', false);
        $('#padState').classList.remove('on');
      });
      conn.on('error', () => setPairStatus('في مشكلة في الاتصال', false));
    });
    peer.on('error', (err) => {
      const t = (err && err.type) || 'unknown';
      if (t === 'unavailable-id' && state.tries < 3) {
        state.tries++;
        startPeer();
        return;
      }
      if (t === 'peer-unavailable') return;
      setPairStatus('خطأ في الشبكة: ' + t + ' — جرّب "كود جديد"', false);
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    startRelay();
  }
  function tell(msg) {
    try { if (state.conn && state.conn.open) state.conn.send(msg); } catch (e) {}
    try { if (mq && mq.connected) mq.publish(topic('scr'), JSON.stringify(msg)); } catch (e) {}
  }

  /* ---- قناة احتياطية (ريلاي) لما WebRTC ميتوصلش ---- */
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

  /* ---------------- إدخال الموبايل ---------------- */
  const MAP = {
    nes:  { cross: 8, circle: 0 },
    snes: { cross: 0, circle: 8, square: 1, triangle: 9 },
    gen:  { cross: 8, circle: 0, square: 1, triangle: 9 },
    gba:  { cross: 8, circle: 0 }
  };
  function gameButton(name) {
    const g = state.game; if (!g) return null;
    const m = MAP[g.sys] || MAP.nes;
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
    const h = state.held[name];
    if (h) { clearTimeout(h.t); clearInterval(h.i); delete state.held[name]; }
  }
  function menuAction(name) {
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
    const kind = d[0];
    if (kind === 'b') {
      const name = d[1], down = !!d[2];
      if (state.inGame) {
        const idx = gameButton(name);
        if (idx == null) return;
        inject(idx, down ? 1 : 0);
        return;
      }
      if (!down) { clearHold(name); return; }
      if (menuAction(name)) {
        if (name === 'left' || name === 'right') {
          clearHold(name);
          const h = { t: null, i: null };
          h.t = setTimeout(() => {
            h.i = setInterval(() => { step(name === 'left' ? 1 : -1); }, 150);
          }, 420);
          state.held[name] = h;
        }
      }
    } else if (kind === 'a') {
      onAnalog(d[1], d[2]);
    } else if (kind === 'sys') {
      if (d[1] === 'home') { exitGame(); }
    } else if (kind === 'hi') {
      tell(['st', state.inGame ? 'game' : 'menu', state.game ? state.game.title : '']);
    }
  }
  function onAnalog(x, y) {
    if (!state.inGame) return;
    const T = 0.4;
    const ax = Math.round(Math.abs(x) * 0x7fff), ay = Math.round(Math.abs(y) * 0x7fff);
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
    else drawQR();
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
    $('#newCode').addEventListener('click', () => { state.tries = 0; startPeer(); });
    $('#settingsBtn').addEventListener('click', () => { $('#settings').classList.add('on'); sfx.ok(); });
    $('#closeSettings').addEventListener('click', closeSheets);
    $('#aboutBtn').addEventListener('click', () => window.open('about.html', '_blank'));
    $('#closeDetail').addEventListener('click', closeDetail);
    $('#playBtn').addEventListener('click', launch);
    $('#exitBtn').addEventListener('click', exitGame);

    $('#swSound').addEventListener('click', (e) => {
      state.soundOn = !state.soundOn;
      e.currentTarget.classList.toggle('on', state.soundOn);
      if (state.soundOn) sfx.ok();
    });
    $('#swVibe').addEventListener('click', (e) => {
      const el = e.currentTarget;
      el.classList.toggle('on');
      if (navigator.vibrate) navigator.vibrate(30);
    });

    document.addEventListener('keydown', (e) => {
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

    const boot = $('#boot');
    const go = () => {
      if (boot.classList.contains('gone')) return;
      actx(); sfx.boot();
      boot.classList.add('gone');
      setTimeout(() => { $('#app').classList.remove('hidden'); }, 50);
    };
    boot.addEventListener('click', go);
    document.addEventListener('pointerdown', go, { once: true });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.conn && !state.conn.open && state.peer && !state.peer.destroyed) {
        setPairStatus('بجرّب أعيد الاتصال…', false);
      }
    });
  }

  /* ---------------- بدء ---------------- */
  function init() {
    $('#app').classList.add('hidden');
    $('#setCount').textContent = GAMES.length + ' لعبة';
    buildChips();
    buildRail();
    clock(); setInterval(clock, 20000);
    setPairStatus('مش متوصل', false);
    bind();
  }
  init();
})();
