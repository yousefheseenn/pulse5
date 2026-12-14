(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var peer = null, conn = null, code = '', tries = 0, connected = false;

  function status(txt, ok) {
    $('#statusText').textContent = txt;
    var s = $('#status');
    s.classList.toggle('ok', !!ok);
    s.classList.toggle('wait', !ok);
  }
  function vibe(ms) { if (navigator.vibrate) { try { navigator.vibrate(ms || 12); } catch (e) {} } }
  function send(msg) {
    if (conn && conn.open) { try { conn.send(msg); } catch (e) {} }
    try { if (mq && mq.connected) mq.publish('pulse5/v1/' + code + '/ctl', JSON.stringify(msg)); } catch (e) {}
  }

  /* ---- قناة احتياطية (ريلاي) ---- */
  var mq = null;
  function startRelay() {
    if (!window.mqtt) return;
    try {
      mq = mqtt.connect('wss://broker.emqx.io:8084/mqtt', {
        clientId: 'p5c' + Math.random().toString(16).slice(2, 10),
        keepalive: 25, reconnectPeriod: 3000, connectTimeout: 9000, clean: true
      });
      mq.on('connect', function () {
        try { mq.subscribe('pulse5/v1/' + code + '/scr'); } catch (e) {}
        status('مستني الشاشة…', false);
        send(['hi']);
      });
      mq.on('message', function (t, p) {
        try {
          var d = JSON.parse(p.toString());
          connected = true;
          status('متوصل ✓', true);
          if (d[0] === 'st') {
            $('#gameName').textContent = d[1] === 'game' ? (d[2] || 'شغّال') : 'قائمة الألعاب';
          }
        } catch (e) {}
      });
      mq.on('error', function () {});
    } catch (e) {}
  }

  /* ---------- الأزرار ---------- */
  var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-btn]'));
  buttons.forEach(function (el) {
    var name = el.getAttribute('data-btn');
    var down = false;
    function press(e) {
      if (e) e.preventDefault();
      if (down) return;
      down = true;
      el.classList.add('active');
      send(['b', name, 1]);
      vibe(12);
    }
    function release(e) {
      if (e) e.preventDefault();
      if (!down) return;
      down = false;
      el.classList.remove('active');
      send(['b', name, 0]);
    }
    el.addEventListener('pointerdown', function (e) {
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      press(e);
    });
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });

  $('#quit').addEventListener('click', function () { send(['sys', 'home']); vibe(25); });

  /* ---------- الأنالوج ---------- */
  var stick = $('#stick'), knob = $('#knob');
  var stickPointer = null, lastX = 0, lastY = 0, pending = false, lastSent = 0;

  function flush() {
    pending = false;
    lastSent = Date.now();
    send(['a', Math.round(lastX * 100) / 100, Math.round(lastY * 100) / 100]);
  }
  function schedule() {
    if (pending) return;
    if (Date.now() - lastSent < 45) {
      pending = true;
      setTimeout(function () { pending = false; flush(); }, 45);
      return;
    }
    flush();
  }
  function stickAt(e) {
    var r = stick.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = (e.clientX - cx) / (r.width / 2);
    var dy = (e.clientY - cy) / (r.height / 2);
    var m = Math.sqrt(dx * dx + dy * dy);
    if (m > 1) { dx /= m; dy /= m; }
    var max = r.width * 0.29;
    knob.style.transform = 'translate(calc(-50% + ' + (dx * max) + 'px), calc(-50% + ' + (dy * max) + 'px))';
    var dz = 0.18;
    lastX = Math.abs(dx) < dz ? 0 : dx;
    lastY = Math.abs(dy) < dz ? 0 : dy;
    schedule();
  }
  function stickEnd() {
    stickPointer = null;
    stick.classList.remove('active');
    knob.style.transform = 'translate(-50%,-50%)';
    lastX = 0; lastY = 0;
    flush();
  }
  stick.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    stick.classList.add('active');
    stickPointer = e.pointerId;
    try { stick.setPointerCapture(e.pointerId); } catch (err) {}
    stickAt(e);
  });
  stick.addEventListener('pointermove', function (e) {
    if (stickPointer !== e.pointerId) return;
    e.preventDefault();
    stickAt(e);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
    stick.addEventListener(ev, function (e) {
      if (stickPointer !== null && e.pointerId !== stickPointer) return;
      stickEnd();
    });
  });

  /* ---------- الاتصال ---------- */
  function connect() {
    if (!peer || peer.destroyed) { status('مش قادر أشغّل الاتصال', false); return; }
    if (!connected) status(tries === 0 ? 'بجرّب أتصل…' : 'بحاول تاني… (' + tries + ')', false);
    var c = peer.connect('p5x-' + code, { reliable: true });
    conn = c;
    c.on('open', function () {
      connected = true; tries = 0;
      status('متوصل ✓', true);
      vibe(40);
      send(['hi']);
    });
    c.on('data', function (d) {
      if (Array.isArray(d) && d[0] === 'st') {
        var g = d[2] || '';
        $('#gameName').textContent = d[1] === 'game' ? (g || 'شغّال') : 'قائمة الألعاب';
      }
    });
    c.on('close', function () {
      connected = false;
      status('الاتصال اتقطع — بحاول تاني…', false);
      retry();
    });
    c.on('error', function () { retry(); });
  }
  function retry() {
    if (connected) return;
    if (tries > 40) { status('مش لاقي الشاشة — اتأكد إن الكود صح', false); return; }
    tries++;
    setTimeout(function () {
      if (!connected) connect();
    }, 3500);
  }

  function start() {
    status('بجرّب أتصل…', false);
    peer = new Peer({ debug: 0 });
    peer.on('open', function () { connect(); });
    peer.on('error', function (err) {
      var t = (err && err.type) || '';
      if (t === 'peer-unavailable') {
        status('مش لاقي الشاشة — بحاول تاني…', false);
        retry();
      } else if (t === 'network' || t === 'server-error' || t === 'socket-error') {
        status('مشكلة في الشبكة — بحاول تاني…', false);
        setTimeout(function () { try { peer.reconnect(); } catch (e) {} }, 3000);
      } else {
        status('خطأ: ' + t, false);
      }
    });
    peer.on('disconnected', function () {
      status('انقطع — بحاول أرجع…', false);
      try { peer.reconnect(); } catch (e) {}
    });
    startRelay();
  }

  /* ---------- الإقلاع ---------- */
  code = (location.hash || '').replace('#', '').trim().toUpperCase();
  if (code) {
    start();
  } else {
    $('#gate').classList.remove('hide');
    $('#go').addEventListener('click', function () {
      var v = ($('#codeInput').value || '').trim().toUpperCase();
      if (v.length < 4) { $('#codeInput').focus(); return; }
      code = v;
      location.hash = v;
      $('#gate').classList.add('hide');
      start();
    });
  }
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); });
})();
