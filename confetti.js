// Homemade confetti, no libraries.
//   launchSmall(element)  small burst from a button or cell
//   launchConfetti()      full-screen show in a random style
let lastShow = "";

function launchSmall(el) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  runConfetti(1100, 28, () => {
    const a = Math.random() * Math.PI * 2, speed = Math.random() * 3.5 + 1.5;
    return piece("paper", x, y, Math.cos(a) * speed, Math.sin(a) * speed - 3, Math.random() * 4 + 4, 0.22);
  });
}

function launchConfetti(count, duration = 4000) {
  const shows = ["ribbons", "foil", "stars", "mix"].filter(s => s !== lastShow);
  const show = shows[Math.floor(Math.random() * shows.length)];
  lastShow = show;
  const W = window.innerWidth, H = window.innerHeight;
  count = count || Math.min(500, Math.max(150, Math.round(W * H / 3000)));
  if (show === "ribbons") count = Math.round(count / 3);

  runConfetti(duration, count, () => {
    const kind = show === "mix" ? ["paper", "foil", "ribbons", "stars"][Math.floor(Math.random() * 4)] : show;
    return piece(kind, Math.random() * W, Math.random() * H * 2 - H,
      (Math.random() - 0.5) * 2, Math.random() * 4 + 3.5, Math.random() * 9 + 7, 0);
  });
}

function piece(kind, x, y, vx, vy, size, gravity) {
  // foil uses metallic tones: gold, silver-blue, pink, emerald, violet
  const hue = kind === "foil" ? [45, 210, 330, 150, 265][Math.floor(Math.random() * 5)] : Math.random() * 360;
  return { kind, x, y, vx, vy, size, gravity, hue,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.25,
    phase: Math.random() * Math.PI * 2,
    flip: Math.random() * 0.18 + 0.06 };
}

function runConfetti(duration, count, make) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const old = document.getElementById("confetti");
  if (old) old.remove(); // only one burst at a time

  const canvas = document.createElement("canvas");
  canvas.id = "confetti";
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;z-index:9999";
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const pieces = Array.from({ length: count }, make);
  const start = performance.now();
  let last = start;

  function frame(now) {
    if (!document.body.contains(canvas)) return; // replaced by a newer burst
    const step = Math.max(0, Math.min((now - last) / 16.7, 3));
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = Math.max(0, Math.min(1, (duration - (now - start)) / 500));

    for (const p of pieces) {
      p.vy += p.gravity * step;
      p.phase += p.flip * step;
      p.angle += p.spin * step;
      p.x += (p.vx + Math.sin(p.phase) * (p.gravity ? 0.3 : 1.5)) * step;
      p.y += p.vy * step;
      drawPiece(ctx, p);
    }

    if (now - start < duration) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}

function drawPiece(ctx, p) {
  const s = p.size;
  // foil flashes bright as it turns toward the "light"
  const light = p.kind === "foil" ? 45 + 50 * Math.pow(Math.abs(Math.cos(p.phase)), 6) : 58;
  const color = `hsl(${p.hue}, 90%, ${light}%)`;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = ctx.strokeStyle = color;

  if (p.kind === "ribbons") {
    ctx.rotate(Math.sin(p.phase / 2) * 0.4);
    ctx.lineWidth = s / 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) ctx.lineTo(Math.sin(p.phase + i * 0.8) * s * 0.7, i * s * 0.5);
    ctx.stroke();
  } else {
    ctx.rotate(p.angle);
    ctx.scale(1, Math.cos(p.phase)); // tumbling
    ctx.beginPath();
    if (p.kind === "stars") {
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 ? s * 0.3 : s * 0.7, a = i * Math.PI / 5;
        ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      }
    } else ctx.rect(-s / 2, -s / 3, s, s * 2 / 3);
    ctx.fill();
  }
  ctx.restore();
}
