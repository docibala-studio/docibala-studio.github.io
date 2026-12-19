// Animated night sky behind the Docibala Studio logo: stars, rising embers,
// distant balloons and an occasional golden arrow that pops one of them.
(function () {
  var c = document.getElementById('sky');
  if (!c || !c.getContext) return;
  var x = c.getContext('2d');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W, H, D, stars = [], embers = [], balloons = [], sparks = [], arrow = null, nextArrow = 3;
  var COLORS = ['#e8505b', '#f2b134', '#4fb3e8', '#8bd17c', '#c17be8', '#ff8a3d'];

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function resize() {
    D = Math.min(window.devicePixelRatio || 1, 2);
    W = c.clientWidth; H = c.clientHeight;
    c.width = W * D; c.height = H * D;
    x.setTransform(D, 0, 0, D, 0, 0);
    stars = [];
    var n = Math.round(W * H / 5000);
    for (var i = 0; i < n; i++) stars.push({ x: rnd(0, W), y: rnd(0, H * 0.85), r: rnd(0.3, 1.4), p: rnd(0, 6.3), s: rnd(0.5, 2) });
  }

  function ember() {
    return { x: rnd(0, W), y: H + 10, vy: rnd(14, 40), vx: rnd(-6, 6), r: rnd(0.8, 2.6), life: 0, max: rnd(5, 12), w: rnd(0, 6.3) };
  }

  function balloon(initial) {
    var s = rnd(0.45, 1);
    return { x: rnd(W * 0.04, W * 0.96), y: initial ? rnd(H * 0.2, H) : H + 60, s: s, vy: 10 + 22 * s, w: rnd(0, 6.3), col: COLORS[(Math.random() * COLORS.length) | 0] };
  }

  function drawBalloon(b) {
    var r = 16 * b.s, bx = b.x + Math.sin(b.w) * 6 * b.s, by = b.y;
    x.globalAlpha = 0.35 + 0.45 * b.s;
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(bx, by + r * 1.15);
    x.quadraticCurveTo(bx + 5 * b.s, by + r * 1.8, bx - 2 * b.s, by + r * 2.6); x.stroke();
    var g = x.createRadialGradient(bx - r * 0.35, by - r * 0.4, r * 0.1, bx, by, r * 1.2);
    g.addColorStop(0, '#fff'); g.addColorStop(0.18, b.col); g.addColorStop(1, '#1a1030');
    x.fillStyle = g;
    x.beginPath(); x.ellipse(bx, by, r * 0.86, r, 0, 0, 6.2832); x.fill();
    x.beginPath(); x.moveTo(bx - 3 * b.s, by + r * 1.12); x.lineTo(bx + 3 * b.s, by + r * 1.12); x.lineTo(bx, by + r * 0.95); x.fill();
    x.globalAlpha = 1;
  }

  function pop(b) {
    for (var i = 0; i < 26; i++) {
      var a = rnd(0, 6.2832), v = rnd(30, 140);
      sparks.push({ x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(0.5, 1.1), col: i % 3 ? '#ffd57a' : b.col });
    }
  }

  function launchArrow() {
    var targets = balloons.filter(function (b) { return b.y > H * 0.15 && b.y < H * 0.8 && b.s > 0.6; });
    if (!targets.length) return;
    var t = targets[(Math.random() * targets.length) | 0];
    var fromLeft = t.x > W / 2 ? true : Math.random() < 0.3;
    var sx = fromLeft ? -40 : W + 40, sy = t.y + rnd(40, 120);
    var dx = t.x - sx, dy = (t.y - 10 * t.s) - sy, dist = Math.sqrt(dx * dx + dy * dy), sp = 900;
    arrow = { x: sx, y: sy, vx: dx / dist * sp, vy: dy / dist * sp, t: 0, hit: dist / sp, target: t, trail: [] };
  }

  function drawArrow(a) {
    var ang = Math.atan2(a.vy, a.vx);
    for (var i = 0; i < a.trail.length; i++) {
      var p = a.trail[i];
      x.fillStyle = 'rgba(255,214,120,' + (i / a.trail.length * 0.5) + ')';
      x.beginPath(); x.arc(p[0], p[1], 1.6, 0, 6.2832); x.fill();
    }
    x.save(); x.translate(a.x, a.y); x.rotate(ang);
    x.shadowColor = '#ffcf66'; x.shadowBlur = 14;
    x.strokeStyle = '#ffe3a1'; x.lineWidth = 2.2;
    x.beginPath(); x.moveTo(-34, 0); x.lineTo(6, 0); x.stroke();
    x.fillStyle = '#fff2c7';
    x.beginPath(); x.moveTo(12, 0); x.lineTo(2, -4.5); x.lineTo(2, 4.5); x.closePath(); x.fill();
    x.fillStyle = '#e8505b';
    x.beginPath(); x.moveTo(-34, 0); x.lineTo(-40, -5); x.lineTo(-28, 0); x.lineTo(-40, 5); x.closePath(); x.fill();
    x.restore();
  }

  var last = 0;
  function frame(now) {
    var dt = Math.min((now - last) / 1000 || 0, 0.05); last = now;
    var t = now / 1000;
    x.clearRect(0, 0, W, H);

    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      x.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * s.s + s.p));
      x.fillStyle = '#fff7e0';
      x.beginPath(); x.arc(s.x, s.y, s.r, 0, 6.2832); x.fill();
    }
    x.globalAlpha = 1;

    while (balloons.length < Math.max(5, Math.round(W / 140))) balloons.push(balloon(false));
    for (i = balloons.length - 1; i >= 0; i--) {
      var b = balloons[i];
      b.y -= b.vy * dt; b.w += dt * 1.3;
      if (b.y < -60 || b.dead) { balloons.splice(i, 1); continue; }
      drawBalloon(b);
    }

    if (embers.length < W / 9 && Math.random() < 0.6) embers.push(ember());
    x.globalCompositeOperation = 'lighter';
    for (i = embers.length - 1; i >= 0; i--) {
      var e = embers[i];
      e.life += dt; e.w += dt * 2;
      e.y -= e.vy * dt; e.x += (e.vx + Math.sin(e.w) * 10) * dt;
      var k = e.life / e.max;
      if (k >= 1 || e.y < -10) { embers.splice(i, 1); continue; }
      var al = Math.sin(k * Math.PI);
      var g = x.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 4);
      g.addColorStop(0, 'rgba(255,214,120,' + al + ')');
      g.addColorStop(1, 'rgba(255,140,40,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(e.x, e.y, e.r * 4, 0, 6.2832); x.fill();
    }

    for (i = sparks.length - 1; i >= 0; i--) {
      var p = sparks[i];
      p.life += dt; p.vy += 120 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life > p.max) { sparks.splice(i, 1); continue; }
      x.globalAlpha = 1 - p.life / p.max;
      x.fillStyle = p.col;
      x.beginPath(); x.arc(p.x, p.y, 2, 0, 6.2832); x.fill();
    }
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';

    nextArrow -= dt;
    if (!arrow && nextArrow <= 0) { launchArrow(); nextArrow = rnd(4, 7); }
    if (arrow) {
      arrow.t += dt;
      arrow.trail.push([arrow.x, arrow.y]); if (arrow.trail.length > 18) arrow.trail.shift();
      arrow.x += arrow.vx * dt; arrow.y += arrow.vy * dt;
      if (arrow.target && arrow.t >= arrow.hit - 0.02) {
        // keep the arrow on target even though the balloon kept rising
        arrow.target.dead = true; pop(arrow.target); arrow.target = null;
      }
      drawArrow(arrow);
      if (arrow.x < -80 || arrow.x > W + 80 || arrow.y < -80 || arrow.y > H + 80) arrow = null;
    }
    if (!reduce) requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
  for (var i = 0; i < Math.max(5, Math.round(W / 140)); i++) balloons.push(balloon(true));
  // with reduced motion: one still frame only
  if (reduce) frame(0); else requestAnimationFrame(frame);
})();
