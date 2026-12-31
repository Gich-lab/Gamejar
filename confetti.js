// Fireworks in place of confetti. No libraries.
// Same calls as before:
//   launchSmall(element)              small pop from a button or cell
//   launchConfetti(count, duration)   full-screen show for a winner
//     count sets how dense each burst is (optional)

function launchSmall(el) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  runFireworks({ duration: 1100, small: { x: r.left + r.width / 2, y: r.top + r.height / 2 } });
}

function launchConfetti(count, duration = 6000) {
  runFireworks({ duration, count });
}

function runFireworks({ duration, count, small }) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const old = document.getElementById("confetti");
  if (old) old.remove(); // only one show at a time

  const W = window.innerWidth, H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.id = "confetti";
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;z-index:9999`;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  const rand = (a, b) => a + Math.random() * (b - a);
  const HUES = [350, 25, 48, 130, 190, 220, 280, 320];
  const size = Math.min(W, H);
  const perBurst = count ? Math.max(60, Math.min(130, Math.round(count / 3))) : 90; // sparks per burst
  const rockets = [], sparks = [], flashes = [];

  function burst(x, y, n, radius) {
    const hue = HUES[Math.floor(Math.random() * HUES.length)];
    const second = (hue + rand(40, 120)) % 360;
    const speed = radius * 0.055; // drag 0.945 makes speed/0.055 the travel distance
    flashes.push({ x, y, r: radius * 1.1, hue, life: 1 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.1, 0.1);
      const v = speed * (i % 3 === 0 ? rand(0.35, 0.65) : rand(0.85, 1.05));
      sparks.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        hue: i % 3 === 0 ? second : hue,
        life: 1, fade: rand(0.011, 0.018), trail: []
      });
    }
  }

  function rocket() {
    const x = rand(W * 0.15, W * 0.85), top = rand(H * 0.12, H * 0.72);
    rockets.push({ x, y: H, top, vx: rand(-0.6, 0.6), vy: -(H - top) / 38, trail: [] });
  }

  function streak(p, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x, y] of p.trail) ctx.lineTo(x, y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  function remember(p, length) {
    p.trail.push([p.x, p.y]);
    if (p.trail.length > length) p.trail.shift();
  }

  if (small) burst(small.x, small.y, 26, 55);
  else burst(W / 2, H * 0.3, perBurst, size * 0.34); // opening bang

  const STEP = 1000 / 60;
  const start = performance.now();
  let last = start, lag = 0, nextLaunch = 0;

  function update(elapsed) {
    // stop launching early so the last bursts can finish
    if (!small && elapsed > nextLaunch && elapsed < duration - 2000) {
      rocket();
      if (Math.random() < 0.3) rocket();
      nextLaunch = elapsed + rand(280, 520);
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      remember(r, 7);
      r.x += r.vx;
      r.y += r.vy;
      if (r.y <= r.top) {
        burst(r.x, r.y, perBurst, size * rand(0.2, 0.36));
        rockets.splice(i, 1);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      remember(s, 6);
      s.vx *= 0.945;
      s.vy = s.vy * 0.945 + (small ? 0.06 : 0.07);
      s.x += s.vx;
      s.y += s.vy;
      s.life -= s.fade;
      if (s.life <= 0) sparks.splice(i, 1);
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      flashes[i].life -= 0.05;
      if (flashes[i].life <= 0) flashes.splice(i, 1);
    }
  }

  function draw(elapsed) {
    const fade = Math.max(0, Math.min(1, (duration - elapsed) / 600));
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = fade;
    if (!small) { // night sky, fading in
      ctx.fillStyle = `rgba(4,6,18,${0.55 * Math.min(1, elapsed / 350)})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalCompositeOperation = "lighter"; // overlapping light glows
    ctx.lineCap = ctx.lineJoin = "round";

    for (const f of flashes) {
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
      g.addColorStop(0, `hsla(${f.hue},100%,70%,${0.45 * f.life})`);
      g.addColorStop(1, `hsla(${f.hue},100%,50%,0)`);
      ctx.fillStyle = g;
      ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    for (const r of rockets) streak(r, "rgba(255,225,170,.9)", 2.5);
    for (const s of sparks) {
      const twinkle = s.life < 0.4 && Math.random() < 0.3 ? 0.2 : 1;
      ctx.globalAlpha = fade * Math.min(1, s.life * 1.6) * twinkle;
      streak(s, `hsl(${s.hue},100%,62%)`, small ? 2 : 2.8);
      ctx.fillStyle = `hsl(${s.hue},100%,88%)`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, small ? 1.2 : 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    if (!document.body.contains(canvas)) return; // replaced by a newer show
    const elapsed = now - start;
    if (elapsed >= duration) return canvas.remove();
    // fixed time step: same speed on 60Hz and 120Hz screens
    lag = Math.min(lag + now - last, 100);
    last = now;
    for (; lag >= STEP; lag -= STEP) update(elapsed);
    draw(elapsed);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
