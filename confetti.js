// Homemade confetti: no libraries. Call launchConfetti() after a correct player move.
function launchConfetti(count, duration = 3500) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  count = count || Math.min(700, Math.max(200, Math.round(window.innerWidth * window.innerHeight / 2000)));

  const old = document.getElementById("confetti");
  if (old) old.remove(); // only one burst at a time

  const canvas = document.createElement("canvas");
  canvas.id = "confetti";
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;z-index:9999";
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  const pieces = Array.from({ length: count }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height * 2 - canvas.height, // on screen and above it
    vx: (Math.random() - 0.5) * 3,
    vy: Math.random() * 5 + 4,
    size: Math.random() * 10 + 5,
    shape: Math.floor(Math.random() * 4), // rectangle, circle, triangle, ribbon
    sway: Math.random() * 2.5,
    phase: Math.random() * Math.PI * 2,
    flip: Math.random() * 0.2 + 0.05,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.3,
    color: `hsl(${Math.random() * 360}, ${70 + Math.random() * 30}%, ${45 + Math.random() * 25}%)`,
  }));

  const start = performance.now();
  let last = start;

  function frame(now) {
    if (!document.body.contains(canvas)) return; // replaced by a newer burst
    const step = Math.min((now - last) / 16.7, 3); // same speed on any screen
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = Math.max(0, Math.min(1, (duration - (now - start)) / 600)); // fade out

    for (const p of pieces) {
      p.phase += p.flip * step;
      p.x += (p.vx + Math.sin(p.phase) * p.sway) * step;
      p.y += p.vy * step;
      p.angle += p.spin * step;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.scale(1, Math.cos(p.phase)); // tumbling effect
      const r = p.size / 2;
      ctx.beginPath();
      if (p.shape === 0) ctx.rect(-r, -r / 2, p.size, r);
      else if (p.shape === 1) ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
      else if (p.shape === 2) { ctx.moveTo(0, -r); ctx.lineTo(r, r); ctx.lineTo(-r, r); }
      else ctx.rect(-r / 4, -p.size, r / 2, p.size * 2);
      ctx.fill();
      ctx.restore();
    }

    if (now - start < duration) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}
