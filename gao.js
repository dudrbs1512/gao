(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var PETAL_COLORS = ['#C7303A', '#B3262B', '#D9505A', '#E9A3A6', '#9E1F26'];

  function petalPath(ctx, s) { // plum petal: round with a small notch
    ctx.beginPath();
    ctx.moveTo(0, s);
    ctx.bezierCurveTo(s * 1.1, s * 0.6, s * 0.9, -s * 0.9, s * 0.15, -s * 0.75);
    ctx.lineTo(0, -s * 0.55);
    ctx.lineTo(-s * 0.15, -s * 0.75);
    ctx.bezierCurveTo(-s * 0.9, -s * 0.9, -s * 1.1, s * 0.6, 0, s);
  }

  /* ---------- header ---------- */
  var top = document.getElementById('top');

  /* ---------- ink reveal : section title first, its content after ---------- */
  var HEAD_SEL = '.sec-head.ink, .journey-head.ink, h2.ink';
  var HEAD_LEAD = 1600; // ms the title gets before the content below it starts (평소 속도일 때만)

  // 스크롤 속도 감지 : 빨리 내리면 기다림·차례 지연 없이 바로, 짧게 나타나도록
  var spd = 0, lastY = window.scrollY, lastT = performance.now();
  window.addEventListener('scroll', function () {
    var now = performance.now(), y = window.scrollY, dt = now - lastT;
    if (dt > 0) spd = spd * 0.6 + (Math.abs(y - lastY) / dt) * 0.4;
    lastY = y; lastT = now;
  }, { passive: true });
  var fast = function () { return performance.now() - lastT < 160 && spd > 0.9; }; // 초당 900px 이상

  // 깊이 대기 : 천천히 내릴 땐 요소 윗변이 화면의 line 지점(0=맨 위, 1=맨 아래)까지 올라와야 시작,
  // 빨리 내리는 중이면 화면에 들어오자마자 바로 시작
  var gates = [], gateTick = false;
  function checkGates() {
    gateTick = false;
    var vh = window.innerHeight, q = fast();
    gates = gates.filter(function (g) {
      if (q || g.el.getBoundingClientRect().top <= vh * g.line) { g.fn(); return false; }
      return true;
    });
  }
  function gate(el, line, fn) { gates.push({ el: el, line: line, fn: fn }); checkGates(); }
  window.addEventListener('scroll', function () {
    if (gates.length && !gateTick) { gateTick = true; requestAnimationFrame(checkGates); }
  }, { passive: true });

  function revealHead(head) {
    if (head.classList.contains('in')) return;
    if (fast()) head.classList.add('quick');
    head.classList.add('in');
    head._t = Date.now();
  }
  // run fn once the title of el's section has had its head start
  function afterHead(el, fn) {
    var sec = el.closest('section');
    var head = sec && sec.querySelector(HEAD_SEL);
    if (!head || head === el || head.contains(el) || el.contains(head)) { fn(); return; }
    revealHead(head);
    // 빨리 내리는 중이거나 제목이 이미 화면 위쪽으로 지나갔으면 기다리지 않음
    if (fast() || head.getBoundingClientRect().bottom < window.innerHeight * 0.3) { fn(); return; }
    var wait = head._t + HEAD_LEAD - Date.now();
    if (wait > 0) setTimeout(fn, wait); else fn();
  }
  function showInk(el, idx) {
    if (el.classList.contains('in')) return;
    var q = fast();
    if (q) el.classList.add('quick');
    el.style.transitionDelay = q ? '0s' : Math.min(idx, 4) * 0.22 + 's';
    el.classList.add('in');
  }

  var items = document.querySelectorAll('.ink');
  var pending = [];
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        io.unobserve(el);
        var idx = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
        gate(el, 0.82, function () { afterHead(el, function () { showInk(el, idx); }); });
      });
    }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    // titles start once they are well inside the screen (content can also pull them in first)
    var headIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var h = e.target; headIo.unobserve(h);
        gate(h, 0.8, function () { revealHead(h); });
      });
    }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) {
      if (el.closest('.hero')) return;
      pending.push(el);
      if (el.matches(HEAD_SEL)) headIo.observe(el); else io.observe(el);
    });
    // 스크롤이 멈추면 : 이미 지나쳐 버린(화면 위로 올라간) 요소는 바로 보여줌
    var settleT;
    window.addEventListener('scroll', function () {
      clearTimeout(settleT);
      settleT = setTimeout(function () {
        var vh = window.innerHeight;
        pending = pending.filter(function (el) {
          if (el.classList.contains('in')) return false;
          if (el.getBoundingClientRect().top < vh * 0.25) {
            el.classList.add('quick');
            if (el.matches(HEAD_SEL)) { revealHead(el); headIo.unobserve(el); } else { io.unobserve(el); el.style.transitionDelay = '0s'; el.classList.add('in'); }
            return false;
          }
          return true;
        });
      }, 120);
    }, { passive: true });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- one-shot reveals: hanging scroll unrolls, seals get stamped ---------- */
  // banners / letters: on desktop all open together; on phones each one opens as it scrolls into view
  var phone = window.matchMedia('(max-width: 760px)').matches;
  var kidsOf = function (el) { return el.querySelectorAll('.banner, .letter'); };
  var jokja = document.querySelector('.jokja'), seals = document.querySelector('.seals'), sealIo = null;
  var watchSeals = function () { if (sealIo && seals) sealIo.observe(seals.querySelector('ul') || seals); };
  var openAll = function (el) {
    el.classList.add('open');
    // 지역 도장은 족자가 다 펼쳐진 다음, 아래로 내려와 화면에 들어왔을 때 찍힘
    if (el === jokja) setTimeout(watchSeals, 1500);
    Array.prototype.forEach.call(kidsOf(el), function (k) { k.classList.add('show'); });
  };
  // 휴대폰·태블릿 : 두루마리·족자를 GPU 이동만으로 펼치도록 구조 준비 (style.css 휴대폰 블록과 짝)
  if (window.matchMedia('(hover:none),(max-width:1024px)').matches) {
    var sFrame = document.querySelector('.scroll-frame'), sClip = sFrame && sFrame.querySelector('.scroll-clip'),
        sTrack = sClip && sClip.querySelector('.scroll-track');
    if (sTrack) {
      var half = function (side, node) {
        var h = document.createElement('div'), m = document.createElement('div');
        h.className = 'sc-half sc-' + side; m.className = 'sc-mv'; m.appendChild(node); h.appendChild(m); return h;
      };
      var twin = sTrack.cloneNode(true); twin.setAttribute('aria-hidden', 'true');
      sClip.appendChild(half('l', sTrack)); sClip.appendChild(half('r', twin));
      sFrame.classList.add('split');
    }
    var jkBody = jokja && jokja.querySelector('.jk-body');
    if (jkBody) {
      var setJkh = function () { jokja.style.setProperty('--jkh', jkBody.offsetHeight + 'px'); };
      setJkh(); window.addEventListener('load', setJkh);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(setJkh);
      var jkW = window.innerWidth;
      window.addEventListener('resize', function () { if (window.innerWidth !== jkW) { jkW = window.innerWidth; setJkh(); } });
    }
  }
  var reveals = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !reduce) {
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        rio.unobserve(el);
        gate(el, 0.7, function () { afterHead(el, function () { openAll(el); }); });
      });
    }, { threshold: 0 });
    // phones: each banner / letter waits until it is well inside the screen
    var kio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        kio.unobserve(el);
        gate(el, 0.62, function () { afterHead(el, function () {
          if (el.matches('[data-reveal]')) { openAll(el); return; }
          el.classList.add('show'); el.parentElement.closest('[data-reveal]').classList.add('open');
        }); });
      });
    }, { threshold: 0 });
    sealIo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        sealIo.disconnect();
        gate(e.target, 0.75, function () { openAll(seals); });
      });
    }, { threshold: 0 });
    reveals.forEach(function (el) {
      if (el === seals) { if (!jokja) watchSeals(); return; }
      var kids = kidsOf(el);
      if (phone && kids.length) Array.prototype.forEach.call(kids, function (k) { kio.observe(k); });
      else if (phone && el.matches('.seals')) kio.observe(el);
      else rio.observe(el);
    });
  } else {
    reveals.forEach(openAll);
  }


  /* ---------- 화면 밖으로 나간 구역의 반복 애니메이션은 멈춤 (휴대폰 배터리·끊김 방지) ---------- */
  if ('IntersectionObserver' in window) {
    var idle = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('off', !e.isIntersecting); });
    });
    document.querySelectorAll('.hero, .banners').forEach(function (el) { idle.observe(el); });
  }

  /* ---------- scroll-driven: hero parallax, postcard stack, handscroll ---------- */
  var heroBg = document.querySelector('.hero-bg img');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  // sticky 여부는 화면 폭이 바뀔 때만 다시 확인 (스크롤마다 스타일을 읽으면 휴대폰에서 끊김)
  var stackOn = null;
  var cardsStack = function () { if (stackOn === null) stackOn = !!(cards.length && getComputedStyle(cards[0]).position === 'sticky'); return stackOn; };

  /* ---------- 휴대폰 : 매니저 라인 카드를 옆으로 넘길 때 점 표시 ---------- */
  var cardsBox = document.querySelector('.cards'), dotsBox = document.querySelector('.cards-dots');
  if (cardsBox && dotsBox) {
    cards.forEach(function () { dotsBox.appendChild(document.createElement('i')); });
    var dots = dotsBox.children, hint = document.querySelector('.cards-hint');
    var markDot = function () {
      var c = cardsBox.scrollLeft + cardsBox.clientWidth / 2, best = 0, bd = 1e9;
      cards.forEach(function (card, k) { var d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - c); if (d < bd) { bd = d; best = k; } });
      for (var k = 0; k < dots.length; k++) dots[k].classList.toggle('on', k === best);
      if (best > 0 && hint) hint.style.opacity = '0';
    };
    cardsBox.addEventListener('scroll', function () { requestAnimationFrame(markDot); }, { passive: true });
    markDot();
  }
  var ticking = false;

  // 화면 높이는 크기가 바뀔 때만 읽음 (스크롤마다 읽으면 레이아웃을 강제로 다시 계산)
  var vhCache = window.innerHeight;
  window.addEventListener('resize', function () { vhCache = window.innerHeight; });
  function update() {
    ticking = false;
    var vh = vhCache, y = window.scrollY;
    top.classList.toggle('solid', y > vh * 0.6);
    if (reduce) return;

    if (heroBg && !phone && y < vh * 1.2) heroBg.style.setProperty('--py', (y * 0.22) + 'px');

    // postcards: the card underneath shrinks and dims as the next one slides over it
    for (var i = 0; cardsStack() && i < cards.length - 1; i++) {
      var r = cards[i].getBoundingClientRect(), n = cards[i + 1].getBoundingClientRect();
      var over = clamp((r.bottom - n.top) / r.height, 0, 1);
      cards[i].style.setProperty('--s', (1 - over * 0.06).toFixed(4));
      cards[i].style.setProperty('--b', (1 - over * 0.14).toFixed(4));
    }

  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { stackOn = null; onScroll(); });
  var scrollImg = document.querySelector('.scroll-art');
  if (scrollImg && !scrollImg.complete) scrollImg.addEventListener('load', onScroll);
  update();

  /* ---------- petal typography: petals gather into “동행”, scatter under the cursor, return ---------- */
  var box = document.querySelector('.petal-type');
  var pc = box && box.querySelector('.petal-canvas');
  if (pc && pc.getContext && !reduce) {
    var pctx = pc.getContext('2d'), pdpr = Math.min(window.devicePixelRatio || 1, 2);
    var PW = 0, PH = 0, flock = [], running = false, started = false, lastGust = 0, asleep = false, ghost = null;
    var wake = function () { if (asleep && running) { asleep = false; requestAnimationFrame(tick); } };
    setInterval(function () { if (asleep && running && performance.now() - lastGust > 9000) wake(); }, 1000);
    var ptr = { x: -9999, y: -9999, vx: 0, vy: 0 };
    var WORD = box.getAttribute('aria-label') || '동행';
    var GAP = 0.16; // 글자 사이 반 칸 띄움 (글자 크기 대비)
    // 글자를 한 자씩, 사이를 띄워 그림 (fill 또는 stroke)
    function drawWord(g, fs, how) {
      var chars = WORD.split(''), n = chars.length, step = fs * (1 + GAP);
      for (var k = 0; k < n; k++) g[how](chars[k], PW / 2 + (k - (n - 1) / 2) * step, PH * 0.52);
    }

    function homes() {
      var off = document.createElement('canvas');
      off.width = PW; off.height = PH;
      var o = off.getContext('2d');
      // 휴대폰은 3/4 크기 (띄워도 폭에 여유가 있어 크기 유지), 넓은 화면은 띄운 만큼 폭에 맞춤
      var fs = PW < 600 ? Math.min(PH * 0.8, PW / (WORD.length * 0.98)) * 0.75
                        : Math.min(PH * 0.8, PW / (WORD.length * 0.98 + (WORD.length - 1) * GAP));
      o.fillStyle = '#000';
      o.textAlign = 'center'; o.textBaseline = 'middle';
      o.font = '400 ' + fs + 'px "Song Myung", "Gowun Batang", serif';
      drawWord(o, fs, 'fillText');
      if (PW < 600) { o.lineWidth = Math.max(2, fs * 0.022); drawWord(o, fs, 'strokeText'); } // 휴대폰 : 획을 굵혀 글자가 또렷하게
      var data = o.getImageData(0, 0, PW, PH).data;
      var limit = PW < 600 ? 560 : 720;
      var step = Math.max(5, Math.round(fs / 26)), pts;
      do {
        pts = [];
        for (var y = 0; y < PH; y += step) {
          for (var x = 0; x < PW; x += step) {
            if (data[(y * PW + x) * 4 + 3] > 140) pts.push([x + (Math.random() - 0.5) * step * 0.6, y + (Math.random() - 0.5) * step * 0.6]);
          }
        }
        step += 1;
      } while (pts.length > limit);
      ghost = { fs: fs, font: o.font };
      return { pts: pts, size: step * (PW < 600 ? 0.58 : 0.62) };
    }
    function build() {
      var r = box.getBoundingClientRect();
      PW = Math.round(r.width); PH = Math.round(r.height);
      pc.width = PW * pdpr; pc.height = PH * pdpr;
      pctx.setTransform(pdpr, 0, 0, pdpr, 0, 0);
      var h = homes(), old = flock;
      flock = h.pts.map(function (pt, i) {
        var prev = old[i];
        return {
          hx: pt[0], hy: pt[1],
          x: prev ? prev.x : -40 - Math.random() * PW * 0.6,          // blown in from the left
          y: prev ? prev.y : PH * (0.1 + Math.random() * 0.8),
          vx: prev ? prev.vx : 2 + Math.random() * 3, vy: prev ? prev.vy : (Math.random() - 0.5) * 2,
          s: h.size * (0.75 + Math.random() * 0.6),
          rot: Math.random() * 6.28, flip: Math.random() * 6.28, fs: 0.02 + Math.random() * 0.04,
          delay: prev ? 0 : Math.random() * 70 + (pt[0] / PW) * 60,
          c: PETAL_COLORS[(Math.random() * PETAL_COLORS.length) | 0], o: 0.7 + Math.random() * 0.3
        };
      });
    }
    function tick(now) {
      if (!running) return;
      pctx.clearRect(0, 0, PW, PH);
      if (ghost && PW < 600) { // 휴대폰 : 꽃잎 뒤에 옅은 먹 글씨를 깔아 '동행'이 바로 읽히게
        pctx.save(); pctx.globalAlpha = 0.1; pctx.fillStyle = '#141414';
        pctx.font = ghost.font; pctx.textAlign = 'center'; pctx.textBaseline = 'middle';
        drawWord(pctx, ghost.fs, 'fillText'); pctx.restore();
      }
      var R = Math.max(60, PW * 0.08), R2 = R * R;
      if (now - lastGust > 9000) { // occasional breeze ruffles the word
        lastGust = now;
        flock.forEach(function (p) { if (Math.random() < 0.28) { p.vx += 2 + Math.random() * 3; p.vy -= Math.random() * 2; } });
      }
      for (var i = 0; i < flock.length; i++) {
        var p = flock[i];
        if (p.delay > 0) { p.delay--; continue; }
        var dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          var d = Math.sqrt(d2) || 1, f = (1 - d / R) * 3.2;
          p.vx += dx / d * f + ptr.vx * 0.05; p.vy += dy / d * f + ptr.vy * 0.05;
        }
        p.vx += (p.hx - p.x) * 0.011; p.vy += (p.hy - p.y) * 0.011;
        p.vx *= 0.9; p.vy *= 0.9;
        p.x += p.vx; p.y += p.vy;
        var speed = Math.abs(p.vx) + Math.abs(p.vy);
        p.rot += 0.004 + speed * 0.02; p.flip += p.fs + speed * 0.03;
        pctx.save();
        pctx.translate(p.x, p.y); pctx.rotate(p.rot); pctx.scale(1, 0.35 + Math.abs(Math.cos(p.flip)) * 0.65);
        pctx.globalAlpha = p.o; pctx.fillStyle = p.c;
        petalPath(pctx, p.s); pctx.fill();
        pctx.restore();
      }
      ptr.vx *= 0.85; ptr.vy *= 0.85;
      // 꽃잎이 글자 자리에 다 모여 멈추면 그리기를 쉬고, 바람·터치가 오면 다시 깨움
      var moving = 0;
      for (var j = 0; j < flock.length; j++) { var q = flock[j]; if (q.delay > 0 || Math.abs(q.vx) + Math.abs(q.vy) > 0.05) { moving = 1; break; } }
      if (moving) requestAnimationFrame(tick); else { asleep = true; }

    }
    function setPtr(cx, cy) {
      var r = pc.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
      if (ptr.x > -9000) { ptr.vx = x - ptr.x; ptr.vy = y - ptr.y; }
      ptr.x = x; ptr.y = y;
    }
    pc.addEventListener('pointermove', function (e) { setPtr(e.clientX, e.clientY); wake(); });
    pc.addEventListener('pointerleave', function () { ptr.x = ptr.y = -9999; });
    pc.addEventListener('pointerdown', function (e) { // tap: burst outward
      setPtr(e.clientX, e.clientY); wake();
      flock.forEach(function (p) {
        var dx = p.x - ptr.x, dy = p.y - ptr.y, d = Math.sqrt(dx * dx + dy * dy) || 1, f = Math.max(0, 1 - d / (PW * 0.5)) * 18;
        p.vx += dx / d * f; p.vy += dy / d * f;
      });
    });
    var pio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) {
          if (!started) {
            started = true;
            var go = function () { build(); lastGust = performance.now(); running = true; requestAnimationFrame(tick); };
            if (document.fonts && document.fonts.load) document.fonts.load('400 100px "Song Myung"', WORD).then(go, go); else go();
          } else if (!running) { running = true; asleep = false; requestAnimationFrame(tick); }
        } else { running = false; }
      });
    }, { threshold: 0.15 });
    pio.observe(box);
    var rt;
    var pW = window.innerWidth;
    window.addEventListener('resize', function () {
      if (window.innerWidth === pW) return; // 주소창 높이 변화는 무시
      pW = window.innerWidth;
      clearTimeout(rt); rt = setTimeout(function () { if (started) build(); }, 200);
    });
  }

  /* ---------- 전체 메뉴 (오른쪽 위 세 줄 버튼) ---------- */
  var menuBtn = document.getElementById('menuBtn'), menuPanel = document.getElementById('menuPanel');
  if (menuBtn && menuPanel) {
    var menuItems = menuPanel.querySelectorAll('.menu-list li');
    for (var mi = 0; mi < menuItems.length; mi++) menuItems[mi].style.setProperty('--n', mi);
    var setMenu = function (open) {
      menuPanel.classList.toggle('open', open);
      menuPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('menu-lock', open);
      if (open) setTimeout(function () { menuPanel.querySelector('.menu-close').focus(); }, 60);
      else menuBtn.focus({ preventScroll: true });
    };
    menuBtn.addEventListener('click', function () { setMenu(true); });
    menuPanel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) setMenu(false);
      else if (e.target.closest('.menu-list a')) {
        menuPanel.classList.remove('open'); menuPanel.setAttribute('aria-hidden', 'true');
        menuBtn.setAttribute('aria-expanded', 'false'); document.body.classList.remove('menu-lock');
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuPanel.classList.contains('open')) setMenu(false);
    });
  }

  /* ---------- toast + KakaoTalk ---------- */
  var toast = document.querySelector('.toast'), tTimer;
  function say(msg) {
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(tTimer); tTimer = setTimeout(function () { toast.classList.remove('show'); }, 3200);
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (err) { rej(err); }
      document.body.removeChild(ta);
    });
  }
  // a personal KakaoTalk ID can't be added from a browser: copy the ID, then open the app on phones
  var isPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  // 카카오톡은 이제 오픈채팅 링크로 바로 연결 (ID 복사 방식은 data-id가 있는 버튼에만 남김)
  document.querySelectorAll('.kakao-btn[data-id]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-id');
      copy(id).then(function () {
        if (isPhone) {
          say('ID ' + id + ' 복사됨 · 카카오톡 친구추가 › ID 검색에 붙여넣어 주세요');
          setTimeout(function () { window.location.href = 'kakaotalk://launch'; }, 900);
        } else {
          say('ID ' + id + ' 복사됨 · 카카오톡 친구추가 › ID 검색에 붙여넣어 주세요');
          var lt = document.querySelector('#contact .letters');
          if (lt && !btn.closest('#contact')) lt.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, function () { say('카카오톡 ID: ' + id); });
    });
  });

  /* ---------- falling plum petals across the page (wind + cursor) ---------- */
  var cv = document.querySelector('.petals');
  if (!reduce && cv && cv.getContext) {
    var ctx = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.5 : 2);
    var W = 0, H = 0, petals = [], t = 0;
    var mouse = { x: -9999, y: -9999, vx: 0, vy: 0 };
    var MAX = window.innerWidth < 760 ? 6 : 11;
    function size() { W = window.innerWidth; H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function spawn(initial) {
      return {
        x: Math.random() * W * 1.2 - W * 0.1, y: initial ? Math.random() * H : -20 - Math.random() * 60,
        vx: 0, vy: 0.35 + Math.random() * 0.45, s: 5 + Math.random() * 6,
        rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.03,
        flip: Math.random() * 6.28, flipSpeed: 0.02 + Math.random() * 0.03,
        sway: Math.random() * 6.28, c: PETAL_COLORS[(Math.random() * 4) | 0], o: 0.55 + Math.random() * 0.35
      };
    }
    var skip = 0;
    function frameFall() {
      if (phone && (skip ^= 1)) { requestAnimationFrame(frameFall); return; } // 휴대폰은 30fps로 충분
      if (!document.hidden) {
        var steps = phone ? 2 : 1; // 30fps에서도 속도는 그대로
        ctx.clearRect(0, 0, W, H);
        for (var i = 0; i < petals.length; i++) {
          var p = petals[i];
          for (var st = 0; st < steps; st++) {
          if (i === 0) t += 0.006;
          var wind = Math.sin(t) * 0.35 + Math.sin(t * 2.7) * 0.15 + 0.12;
          p.sway += 0.02;
          var dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < 14400) {
            var f = (1 - Math.sqrt(d2) / 120) * 0.6;
            p.vx += (dx / 120) * f + mouse.vx * 0.04 * f; p.vy += (dy / 120) * f + mouse.vy * 0.04 * f;
            p.spin += (Math.random() - 0.5) * 0.02;
          }
          p.vx += (wind + Math.sin(p.sway) * 0.25 - p.vx) * 0.02;
          p.vy += (0.45 + p.s * 0.03 - p.vy) * 0.02;
          p.x += p.vx; p.y += p.vy;
          p.rot += p.spin + p.vx * 0.004; p.spin *= 0.99; p.flip += p.flipSpeed;
          if (p.y > H + 30 || p.x > W + 60 || p.x < -60) { petals[i] = p = spawn(false); }
          }
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.flip));
          ctx.globalAlpha = p.o; ctx.fillStyle = p.c; petalPath(ctx, p.s); ctx.fill(); ctx.restore();
        }
        mouse.vx *= 0.9; mouse.vy *= 0.9;
      }
      requestAnimationFrame(frameFall);
    }
    function move(x, y) { if (mouse.x > -9000) { mouse.vx = x - mouse.x; mouse.vy = y - mouse.y; } mouse.x = x; mouse.y = y; }
    window.addEventListener('pointermove', function (e) { move(e.clientX, e.clientY); }, { passive: true });
    window.addEventListener('touchmove', function (e) { var tt = e.touches[0]; if (tt) move(tt.clientX, tt.clientY); }, { passive: true });
    var fW = window.innerWidth, fH = window.innerHeight;
    window.addEventListener('resize', function () {
      // 폭이 같고 높이만 조금 바뀐 경우(주소창)는 캔버스를 새로 만들지 않음
      if (window.innerWidth === fW && Math.abs(window.innerHeight - fH) < 160) return;
      fW = window.innerWidth; fH = window.innerHeight; size();
    });
    size();
    setTimeout(function () { for (var i = 0; i < MAX; i++) petals.push(spawn(i < MAX / 3)); requestAnimationFrame(frameFall); }, 1500);
  }

  /* 이야기 마당 연결 설정 (supabase/이야기마당-설정방법.md 참고)
     가오 전용 Supabase 프로젝트의 값을 넣으면 바로 작동합니다. */
  var SUPABASE_URL = 'https://exgsdtmfrdhlhioxidei.supabase.co';   // 예: https://abcdefgh.supabase.co
  var SUPABASE_KEY = 'sb_publishable_r-xWxv2yAfuxS4KfQxzNng_OsCoq3Ni';   // anon 또는 sb_publishable_ 키 (service_role/secret 키는 절대 넣지 마세요)
  /* ---------- 이야기 마당 (Supabase 후기 게시판) ---------- */
  (function(){
    var PAGE = 6;
    var READY = !!(SUPABASE_URL && SUPABASE_KEY);
    var $ = function(id){ return document.getElementById(id); };
    var list = $('storyList'), more = $('moreStories'), count = $('boardCount');
    var panel = $('storyPanel'), form = $('storyForm'), openBtn = $('openStoryForm');
    var titleEl = $('storyFormTitle'), descEl = $('storyFormDesc'), statusEl = $('storyStatus');
    var submitBtn = $('submitStory'), deleteBtn = $('deleteStory');
    var f = { nickname:$('sNickname'), password:$('sPassword'), title:$('sTitle'), content:$('sContent'), website:$('sWebsite') };
    var offset = 0, total = 0, editing = null, busy = false, byId = {};

    /* ---------- API ---------- */
    function rpc(name, body){
      var headers = {'Content-Type':'application/json', 'apikey':SUPABASE_KEY};
      if(SUPABASE_KEY.indexOf('sb_') !== 0) headers.Authorization = 'Bearer ' + SUPABASE_KEY;
      var ctrl = ('AbortController' in window) ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function(){ ctrl.abort(); }, 15000) : null;
      var base = SUPABASE_URL.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
      return fetch(base + '/rest/v1/rpc/' + name, {
        method:'POST', headers:headers, body:JSON.stringify(body || {}), signal: ctrl ? ctrl.signal : undefined
      }).then(function(r){
        return r.text().then(function(t){
          clearTimeout(timer);
          var d = null; try { d = t ? JSON.parse(t) : null; } catch(e){}
          if(!r.ok){ var err = new Error((d && d.message) || 'request_failed'); err.code = d && d.code; throw err; }
          return d;
        });
      }, function(e){ clearTimeout(timer); throw e; });
    }
    function errorMessage(err){
      var m = (err && err.message) || '';
      if(m.indexOf('too_many_requests') > -1) return '지금 등록이 많아요. 1분 뒤에 다시 시도해 주세요.';
      if(m.indexOf('invalid_password') > -1) return '비밀번호는 4~20자로 입력해 주세요.';
      if(err && err.code === '23514') return '입력한 내용의 글자 수를 다시 확인해 주세요.';
      return '연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요.';
    }

    /* ---------- 목록 ---------- */
    function fmtDate(iso){
      try { return new Date(iso).toLocaleDateString('ko-KR', {year:'numeric', month:'long', day:'numeric'}); }
      catch(e){ return ''; }
    }
    function el(tag, cls, text){
      var n = document.createElement(tag);
      if(cls) n.className = cls;
      if(text != null) n.textContent = text;
      return n;
    }
    function stateBox(title, desc, withRetry){
      list.innerHTML = '';
      var box = el('div', 'board-state');
      var img = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); img.setAttribute('viewBox', '-60 -60 120 120'); img.setAttribute('aria-hidden', 'true');
      img.innerHTML = '<circle r="50" fill="none" stroke="#141414" stroke-width="5" stroke-dasharray="290 30" filter="url(#rough)"/><use href="#bloom" transform="scale(2.1)"/>';
      var t = el('p'); t.appendChild(el('strong', null, title)); t.appendChild(document.createTextNode(desc));
      box.appendChild(img); box.appendChild(t);
      if(withRetry){
        var b = el('button', 'yard-btn yard-btn-line', '다시 불러오기'); b.type = 'button';
        b.addEventListener('click', function(){ load(true); });
        box.appendChild(b);
      }
      list.appendChild(box);
    }
    function renderCard(row){
      byId[row.id] = row;
      var card = el('article', 'story-card');
      card.dataset.id = row.id;
      var head = el('div', 'story-head');
      head.appendChild(el('span', 'avatar', (row.nickname || '?').trim().charAt(0)));
      var who = el('div', 'who');
      who.appendChild(el('strong', null, row.nickname));
      var time = el('time', null, fmtDate(row.created_at) + (row.updated_at ? ' · 수정됨' : ''));
      time.dateTime = row.created_at;
      who.appendChild(time);
      head.appendChild(who);
      card.appendChild(head);
      card.appendChild(el('h3', null, row.title));
      var body = el('p', 'body', row.content);
      body.id = 'story-body-' + row.id;
      card.appendChild(body);
      var foot = el('div', 'story-foot');
      if(row.content.length > 140 || row.content.split('\n').length > 5){
        var toggle = el('button', 'link-btn', '더 보기');
        toggle.type = 'button';
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-controls', body.id);
        toggle.addEventListener('click', function(){
          var open = body.classList.toggle('is-open');
          toggle.textContent = open ? '접기' : '더 보기';
          toggle.setAttribute('aria-expanded', String(open));
        });
        foot.appendChild(toggle);
      } else {
        foot.appendChild(el('span'));
      }
      var edit = el('button', 'link-btn');
      edit.type = 'button';
      edit.textContent = '수정 · 삭제';
      edit.setAttribute('aria-label', '"' + row.title + '" 이야기 수정 또는 삭제');
      edit.addEventListener('click', function(){ openForm('edit', row, edit); });
      foot.appendChild(edit);
      card.appendChild(foot);
      return card;
    }
    function updateCount(){
      count.innerHTML = total > 0 ? '지금까지 <strong>' + total.toLocaleString('ko-KR') + '</strong>개의 이야기가 모였어요' : '아직 등록된 이야기가 없어요';
    }
    function load(reset){
      if(!READY){
        count.textContent = '이야기 마당 준비 중';
        openBtn.disabled = true;
        stateBox('이야기 마당을 준비하고 있어요', '곧 고객님의 이야기를 남기실 수 있어요.', false);
        return;
      }
      if(reset){ offset = 0; byId = {}; }
      if(reset){
        list.innerHTML = '';
        var loading = el('div', 'board-state');
        loading.appendChild(el('span', 'spinner'));
        loading.appendChild(el('p', null, '이야기를 불러오고 있어요'));
        list.appendChild(loading);
      }
      more.disabled = true;
      rpc('list_stories', {p_limit:PAGE, p_offset:offset}).then(function(rows){
        rows = rows || [];
        if(reset) list.innerHTML = '';
        total = rows.length ? Number(rows[0].total) : (reset ? 0 : total);
        if(reset && !rows.length){
          stateBox('첫 번째 이야기를 들려주세요', '가오와 함께한 시간, 어떠셨나요?', false);
        }
        rows.forEach(function(r){ list.appendChild(renderCard(r)); });
        offset += rows.length;
        more.hidden = offset >= total;
        more.disabled = false;
        updateCount();
      }).catch(function(){
        more.disabled = false;
        if(reset){
          count.textContent = '이야기를 불러오지 못했어요';
          stateBox('잠시 연결이 원활하지 않아요', '잠시 후 다시 시도해 주세요.', true);
        } else {
          say('이야기를 더 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
        }
      });
    }
    more.addEventListener('click', function(){ load(false); });

    /* ---------- 작성 폼 ---------- */
    var rules = {
      nickname: function(v){ v = v.trim(); return v.length < 2 || v.length > 12 ? '닉네임은 2~12자로 입력해 주세요.' : ''; },
      password: function(v){ return v.length < 4 || v.length > 20 ? (editing ? '작성할 때 정한 비밀번호를 입력해 주세요.' : '비밀번호는 4~20자로 입력해 주세요.') : ''; },
      title:    function(v){ v = v.trim(); return v.length < 2 || v.length > 40 ? '제목은 2~40자로 입력해 주세요.' : ''; },
      content:  function(v){ v = v.trim(); return v.length < 10 ? '내용을 10자 이상 들려주세요.' : (v.length > 1000 ? '내용은 1000자 이하로 입력해 주세요.' : ''); }
    };
    var errIds = {nickname:'sNicknameErr', password:'sPasswordErr', title:'sTitleErr', content:'sContentErr'};
    function setError(key, msg){
      $(errIds[key]).textContent = msg;
      f[key].setAttribute('aria-invalid', msg ? 'true' : 'false');
    }
    function validate(key){
      if(key === 'nickname' && editing) { setError(key, ''); return true; }
      var msg = rules[key](f[key].value);
      setError(key, msg);
      return !msg;
    }
    Object.keys(rules).forEach(function(k){
      f[k].addEventListener('blur', function(){ if(f[k].value) validate(k); });
      f[k].addEventListener('input', function(){ if(f[k].getAttribute('aria-invalid') === 'true') validate(k); });
    });
    f.content.addEventListener('input', function(){
      $('sContentCount').textContent = f.content.value.length.toLocaleString('ko-KR') + ' / 1000';
    });
    $('pwToggle').addEventListener('click', function(){
      var show = f.password.type === 'password';
      f.password.type = show ? 'text' : 'password';
      this.textContent = show ? '숨기기' : '보기';
      this.setAttribute('aria-pressed', String(show));
    });

    var returnFocus = null;
    function setBusy(on, label){
      busy = on;
      submitBtn.disabled = on; deleteBtn.disabled = on;
      submitBtn.innerHTML = on ? '<span class="spinner" aria-hidden="true"></span><span>' + label + '</span>' : '<span>' + label + '</span>';
    }
    function openForm(mode, row, trigger){
      returnFocus = trigger || openBtn;
      form.reset();
      statusEl.textContent = '';
      Object.keys(errIds).forEach(function(k){ setError(k, ''); });
      f.password.type = 'password'; $('pwToggle').textContent = '보기'; $('pwToggle').setAttribute('aria-pressed','false');
      editing = mode === 'edit' ? row : null;
      if(editing){
        titleEl.textContent = '이야기 수정하기';
        descEl.textContent = '작성할 때 정한 비밀번호를 입력하면 수정하거나 삭제할 수 있어요.';
        f.nickname.value = row.nickname; f.nickname.readOnly = true;
        f.title.value = row.title; f.content.value = row.content;
        f.password.setAttribute('autocomplete', 'current-password');
        $('sPasswordHint').textContent = '작성할 때 정한 비밀번호';
        deleteBtn.hidden = false;
        setBusy(false, '수정 완료');
      } else {
        titleEl.textContent = '이야기 남기기';
        descEl.textContent = '비밀번호는 나중에 이야기를 수정하거나 삭제할 때 필요해요.';
        f.nickname.readOnly = false;
        f.password.setAttribute('autocomplete', 'new-password');
        $('sPasswordHint').textContent = '4~20자 · 수정·삭제할 때 필요해요';
        deleteBtn.hidden = true;
        setBusy(false, '이야기 남기기');
      }
      $('sContentCount').textContent = f.content.value.length.toLocaleString('ko-KR') + ' / 1000';
      panel.hidden = false;
      openBtn.setAttribute('aria-expanded', 'true');
      panel.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start'});
      setTimeout(function(){ (editing ? f.password : f.nickname).focus({preventScroll:true}); }, 300);
    }
    function closeForm(){
      if(busy) return;
      panel.hidden = true;
      editing = null;
      openBtn.setAttribute('aria-expanded', 'false');
      if(returnFocus && document.body.contains(returnFocus)) returnFocus.focus();
    }
    openBtn.addEventListener('click', function(){
      if(!panel.hidden && !editing){ closeForm(); return; }
      openForm('create');
    });
    $('closeStoryForm').addEventListener('click', closeForm);
    $('cancelStory').addEventListener('click', closeForm);
    panel.addEventListener('keydown', function(e){ if(e.key === 'Escape') closeForm(); });

    function handleStatus(result){
      if(result === 'ok') return true;
      if(result === 'wrong_password'){ setError('password', '비밀번호가 맞지 않아요. 다시 확인해 주세요.'); f.password.focus(); }
      else if(result === 'locked'){ statusEl.textContent = '비밀번호를 여러 번 틀려 15분 동안 수정·삭제할 수 없어요. 잠시 후 다시 시도해 주세요.'; }
      else if(result === 'not_found'){ statusEl.textContent = '이미 삭제되었거나 찾을 수 없는 이야기예요.'; }
      else { statusEl.textContent = '처리하지 못했어요. 잠시 후 다시 시도해 주세요.'; }
      return false;
    }

    form.addEventListener('submit', function(e){
      e.preventDefault();
      if(busy) return;
      statusEl.textContent = '';
      var order = ['nickname','password','title','content'];
      var firstBad = null;
      order.forEach(function(k){ if(!validate(k) && !firstBad) firstBad = f[k]; });
      if(firstBad){ firstBad.focus(); return; }

      // 스팸 봇 함정: 사람에게는 보이지 않는 칸이 채워졌으면 조용히 종료
      if(f.website.value){ closeForm(); say('소중한 이야기 고마워요!'); return; }

      if(editing){
        setBusy(true, '수정하는 중');
        rpc('update_story', {p_id:editing.id, p_password:f.password.value, p_title:f.title.value.trim(), p_content:f.content.value.trim()})
          .then(function(result){
            setBusy(false, '수정 완료');
            if(handleStatus(result)){ closeForm(); say('이야기가 수정됐어요.'); load(true); }
          })
          .catch(function(err){ setBusy(false, '수정 완료'); statusEl.textContent = errorMessage(err); });
      } else {
        setBusy(true, '등록하는 중');
        rpc('create_story', {p_nickname:f.nickname.value.trim(), p_title:f.title.value.trim(), p_content:f.content.value.trim(), p_password:f.password.value})
          .then(function(){
            setBusy(false, '이야기 남기기');
            closeForm();
            say('이야기가 등록됐어요. 소중한 이야기 고마워요!');
            load(true);
          })
          .catch(function(err){ setBusy(false, '이야기 남기기'); statusEl.textContent = errorMessage(err); });
      }
    });

    deleteBtn.addEventListener('click', function(){
      if(busy || !editing) return;
      statusEl.textContent = '';
      if(!validate('password')){ f.password.focus(); return; }
      if(!window.confirm('이 이야기를 삭제할까요? 삭제하면 되돌릴 수 없어요.')) return;
      setBusy(true, '삭제하는 중');
      rpc('delete_story', {p_id:editing.id, p_password:f.password.value})
        .then(function(result){
          setBusy(false, '수정 완료');
          if(handleStatus(result)){ returnFocus = openBtn; closeForm(); say('이야기가 삭제됐어요.'); load(true); }
        })
        .catch(function(err){ setBusy(false, '수정 완료'); statusEl.textContent = errorMessage(err); });
    });

    load(true);
  })();
})();
