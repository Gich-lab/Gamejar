/* 3D-looking pieces on the flat 2D board.
   Load after chess-polish.js. The board itself never tilts or moves. */
(function () {
  // Shading shared by every piece: light from the upper left, darker to the right
  const grad = (id, stops) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2=".35">` +
    stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('') +
    `</linearGradient>`;

  document.body.insertAdjacentHTML('beforeend',
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>` +
    grad('pc3dW', [[0, '#e8d9b5'], [.3, '#fffdf6'], [.65, '#e9d6a8'], [1, '#a88a55']]) +
    grad('pc3dB', [[0, '#35343d'], [.3, '#85838f'], [.65, '#34333b'], [1, '#0b0b0e']]) +
    grad('pc3dO', [[0, '#ff8a1f'], [.3, '#ffd08a'], [.65, '#ff7a00'], [1, '#a84300']]) +
    `</defs></svg>`);

  const css = document.createElement('style');
  css.textContent = `
    #flat button span { position: relative }

    /* contact shadow where the piece stands */
    #flat button span::before {
      content: "";
      position: absolute;
      left: 14%; right: 8%; bottom: 3%; height: 20%;
      border-radius: 50%;
      background: radial-gradient(closest-side, rgba(0,0,0,.55), transparent);
    }

    #flat button span svg {
      position: relative;
      height: 94%;
      transform: translateY(-4%);
      stroke-width: 1;
    }

    /* stacked shadows give each piece a solid side edge */
    #flat .w svg {
      fill: url(#pc3dW);
      stroke: #5c4522;
      filter: drop-shadow(1px 1px 0 #9c7f4c) drop-shadow(1px 1px 0 #76592c)
              drop-shadow(2px 4px 3px rgba(0,0,0,.4));
    }
    #flat .b svg {
      fill: url(#pc3dB);
      stroke: #b9b7c6;
      filter: drop-shadow(1px 1px 0 #1b1a20) drop-shadow(1px 1px 0 #050506)
              drop-shadow(2px 4px 3px rgba(0,0,0,.45));
    }

    /* last move: a rounded ring sweeps once around each square, then fades */
    @property --sweep { syntax: "<angle>"; inherits: false; initial-value: 0deg; }
    #flat button.last { animation: none; box-shadow: none }
    #flat button.last:not(.target)::before {
      content: "";
      position: absolute;
      inset: 3px;
      padding: 4px;
      border-radius: 24%;
      pointer-events: none;
      background: conic-gradient(from var(--sweep),
        transparent 0 30%, rgba(255,196,40,.35) 55%, #ffc92e 88%, #fff6c8 97%, transparent);
      -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
      -webkit-mask-composite: xor;
      mask-composite: exclude;
      animation: sweepA .9s cubic-bezier(.4,0,.2,1) both;
    }
    /* same motion under a second name, so it restarts on a recapture */
    #flat[data-ply="1"] button.last:not(.target)::before { animation-name: sweepB }
    @keyframes sweepA { 0% { --sweep: 0deg; opacity: 1 } 70% { opacity: 1 } 100% { --sweep: 360deg; opacity: 0 } }
    @keyframes sweepB { 0% { --sweep: 0deg; opacity: 1 } 70% { opacity: 1 } 100% { --sweep: 360deg; opacity: 0 } }

    /* the chosen piece is picked up; the board stays put */
    #flat button.sel::after { display: none }   /* no ring */
    #flat button.sel span svg {
      fill: url(#pc3dO);
      stroke: #5a2300;
      transform: translateY(-11%);
      filter: drop-shadow(0 0 3px #ffb347) drop-shadow(0 0 8px #ff7a00);
    }

  `;
  document.head.append(css);

  // tell the styles whether an odd or even number of moves has been played
  const flat = document.getElementById('flat');
  new MutationObserver(() => { flat.dataset.ply = game.history().length % 2; })
    .observe(flat, { childList: true, subtree: true });
})();

/* Winning message: a slow colour glimmer, left to right.
   3 s flow, 3 s rest, 4 times. It ends as soon as the message changes (new game or undo). */
(function () {
  const css = document.createElement('style');
  css.textContent = `
    .glim {
      background-image: linear-gradient(100deg, currentColor 0 34%,
        #ff9f1c 40%, #ff4d8d 45%, #8b5cf6 50%, #06b6d4 55%, #22c55e 60%, currentColor 66% 100%);
      background-size: 300% 100%;
      background-position: 100% 0;
      -webkit-background-clip: text;
      background-clip: text;
      -webkit-text-fill-color: transparent;
      text-shadow: none;
      animation: glimFlow 6s linear 4;
    }
    @keyframes glimFlow {
      0% { background-position: 100% 0 }
      50%, 100% { background-position: 0 0 }
    }
    @media (prefers-reduced-motion: reduce) { .glim { animation: none } }
  `;
  document.head.append(css);

  ['status'].forEach(id => {
    const el = document.getElementById(id);
    const wrap = () => {
      const text = el.textContent;
      if (el.querySelector('.glim') || !/\bwins?\b/i.test(text)) return;
      // the whole message glimmers; emoji stay outside so they keep their own colours
      const [, words, emoji = ''] = text.match(/^(.*?)(\s*\p{Extended_Pictographic}.*)?$/u);
      const span = document.createElement('span');
      span.className = 'glim';
      span.textContent = words;
      el.replaceChildren(span, emoji);
    };
    new MutationObserver(wrap).observe(el, { childList: true });
    wrap();
  });
})();

/* Waits for the game's own scripts, which load after this file */
document.addEventListener('DOMContentLoaded', function () {
/* Hints on/off, idle piece glow, steadier wallpaper. Part of chess-2d3d.js. */
(function () {
  const css = document.createElement('style');
  css.textContent = `
    /* keep the wallpaper on its own layer so animations above don't repaint it */
    body.wall::before { transform: translateZ(0); backface-visibility: hidden }

    /* no bottom text or hover tip unless hints are on */
    html:not(.hints-on) :is(#tip, #dragTip) { visibility: hidden }
    html:not(.hints-on) #peek { display: none }

    #flat button.gl span svg {
      fill: url(#pc3dO); stroke: #5a2300; transform: translateY(-11%);
      filter: drop-shadow(0 0 3px #ffb347) drop-shadow(0 0 8px #ff7a00);
    }
  `;
  document.head.append(css);

  /* ---- Hints switch (no popup) ---- */
  const btn = $('hintBtn');
  let on = false;
  try { on = localStorage.getItem('chess-hints') === '1'; } catch (e) {}

  function showInfo() {
    document.documentElement.classList.toggle('hints-on', on);
    btn.textContent = on ? 'Hints on' : 'Hints off';
    btn.setAttribute('aria-pressed', on);
    const o = on && selected && outlook(selected);
    if (o) $('tip').textContent = tips[game.get(selected).type] + ' ' + peekText(o, false);
  }

  btn.onclick = () => {
    on = !on;
    try { localStorage.setItem('chess-hints', on ? '1' : '0'); } catch (e) {}
    draw();
  };

  /* ---- Glow: your pieces light up one by one, bottom to top ---- */
  const STEP = 200;      // glow animation transition in milliseconds per piece
  const IDLE = 30000;    // repeat after 30 seconds without a click
  const orange = new THREE.MeshStandardMaterial({
    color: 0xff7a00, emissive: 0xff7a00, emissiveIntensity: .8
  });
  let stepTimer = null, idleTimer = null, undoLast = () => {};

  function light(square) {
    undoLast();
    const cell = cells.find(c => c.dataset.square === square);
    cell.classList.add('gl');
    const meshes = [];
    const piece = pieces.children.find(p => p.userData.square === square);
    if (piece) piece.traverse(m => {
      if (m.isMesh) { meshes.push([m, m.material]); m.material = orange; }
    });
    undoLast = () => {
      cell.classList.remove('gl');
      meshes.forEach(([m, old]) => { m.material = old; });
      undoLast = () => {};
    };
  }

  function stopGlow() {
    clearTimeout(stepTimer);
    undoLast();
  }

  function runGlow() {
    stopGlow();
    wait(IDLE);
    const ready = $('mode').value !== '0' && game.turn() === 'w' && !game.game_over() &&
      !selected && !replaying && !document.hidden &&
      !popups.some(p => !$(p).hidden);
    if (!ready) return;

    // rank 1 first, left to right, then upwards
    const queue = [];
    for (let r = 1; r <= 8; r++) {
      for (const f of 'abcdefgh') {
        const p = game.get(f + r);
        if (p && p.color === 'w') queue.push(f + r);
      }
    }
    (function next() {
      if (!queue.length) { undoLast(); return; }
      light(queue.shift());
      stepTimer = setTimeout(next, STEP);
    })();
  }

  function wait(ms) {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(runGlow, ms);
  }

  // any click or key press stops the glow and restarts the minute
  ['pointerdown', 'keydown'].forEach(type =>
    document.addEventListener(type, () => { stopGlow(); wait(IDLE); }, true));

  const drawBefore = draw;
  draw = function () {
    stopGlow();
    drawBefore();
    showInfo();
  };

  draw();
  wait(3000);   // first run shortly after the game opens
})();
});

/* Five 2D boards for the wallpaper/nature theme: a random one on selection and with each new wallpaper */
document.addEventListener('DOMContentLoaded', function () {
  // paints one square's texture once, then reuses it as an image
  function texture(base, streak, kind) {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const x = c.getContext('2d');
    x.fillStyle = base;
    x.fillRect(0, 0, 160, 160);
    x.strokeStyle = x.fillStyle = streak;

    if (kind === 'wood') {                       // long wavy grain
      for (let i = 0; i < 70; i++) {
        const gx = Math.random() * 170 - 5, sway = Math.random() * 7;
        x.globalAlpha = .08 + Math.random() * .3;
        x.lineWidth = .5 + Math.random() * 2.2;
        x.beginPath();
        x.moveTo(gx, 0);
        x.bezierCurveTo(gx + sway, 50, gx - sway, 110, gx + sway / 2, 160);
        x.stroke();
      }
    } else if (kind === 'marble') {              // thin branching veins
      for (let i = 0; i < 7; i++) {
        let px = Math.random() * 160, py = 0;
        x.globalAlpha = .12 + Math.random() * .3;
        x.lineWidth = .4 + Math.random() * 1.4;
        x.beginPath();
        x.moveTo(px, py);
        while (py < 160) {
          px += Math.random() * 30 - 15;
          py += 8 + Math.random() * 14;
          x.lineTo(px, py);
        }
        x.stroke();
      }
    } else {                                     // fine grain: felt, slate, leather
      for (let i = 0; i < 2600; i++) {
        x.globalAlpha = Math.random() * .22;
        x.fillRect(Math.random() * 160, Math.random() * 160, 1.6, 1.6);
      }
    }
    return `url(${c.toDataURL()})`;
  }

  // [kind, light, light streak, dark, dark streak, frame]
  const BOARDS = [
    ['wood',   '#dcb67e', '#8a5a2b', '#7a4a26', '#2e1606', '#3d2110'],   // maple and walnut
    ['marble', '#eeebe4', '#77787a', '#3f5a52', '#d5e2da', '#26332f'],   // white and green marble
    ['grain',  '#eeeed2', '#8d8d68', '#5f8a45', '#1f3a12', '#2f3d22'],   // tournament green
    ['grain',  '#c9cdd1', '#53585e', '#565d66', '#15181c', '#2a2e33'],   // slate
    ['grain',  '#ead9bd', '#8a6a42', '#7d2f35', '#2a080b', '#45161a']    // ivory and burgundy
  ];

  const css = document.createElement('style');
  css.textContent = `
    body.nb #flat {
      padding: 8px; border-radius: 10px; background: var(--frame);
      box-shadow: inset 0 0 0 2px rgba(255,255,255,.2);
    }
    body.nb #flat button { background: var(--sq-light) center / cover }
    body.nb #flat button.dark { background-image: var(--sq-dark) }
    /* vary the grain from square to square */
    body.nb #flat button:nth-child(3n) { background-position: 20% 0; background-size: 170% 170% }
    body.nb #flat button:nth-child(5n+1) { background-position: 80% 60%; background-size: 150% 150% }
    body.nb #flat small { color: #fff; text-shadow: 0 0 3px #000, 0 0 2px #000 }
  `;
  document.head.append(css);

  const nature = () => ['wallpapers', 'nature'].includes(document.body.dataset.theme);
  let last = -1;

  function pickBoard() {
    let n;
    do { n = Math.random() * BOARDS.length | 0; } while (n === last);
    last = n;
    const [kind, light, lightStreak, dark, darkStreak, frame] = BOARDS[n];
    const style = document.body.style;
    style.setProperty('--sq-light', texture(light, lightStreak, kind));
    style.setProperty('--sq-dark', texture(dark, darkStreak, kind));
    style.setProperty('--frame', frame);
  }

  function sync() {
    const active = nature();
    if (active && !document.body.classList.contains('nb')) pickBoard();
    document.body.classList.toggle('nb', active);
  }
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
  sync();

  // a new wallpaper brings a new board
  let wall = document.documentElement.style.getPropertyValue('--wall');
  new MutationObserver(() => {
    const now = document.documentElement.style.getPropertyValue('--wall');
    if (now && now !== wall && nature()) pickBoard();
    if (now) wall = now;
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
});

/* Finished games popup: same values theme.css gives Sudoku */
document.addEventListener('DOMContentLoaded', function () {
  const css = document.createElement('style');
  css.textContent = `
    #scores, #clearAsk { align-items: center; padding: 16px }

    #scores .rules-card {
      display: flex; flex-direction: column; overflow: hidden;
      width: min(300px, calc(100vw - 48px)); min-width: 0;
      max-height: calc(100dvh - 150px);
      padding: 18px 20px 14px; border-radius: 32px; text-align: center;
    }
    #scores h2 { flex: none }
    /* only the list scrolls; the buttons stay at the bottom */
    #scores .body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain }

    #scores .score-actions { flex-shrink: 0; gap: 10px; margin-top: 12px }
    #scores .score-actions button {
      height: 34px; padding: 0 10px 2px; font-size: .9rem; white-space: nowrap;
    }

    #clearAsk .rules-card { max-width: 340px; border-radius: 32px; text-align: center }
  `;
  document.head.append(css);

  // Esc closes the popup, as in Sudoku
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const ask = document.getElementById('clearAsk');
    const scores = document.getElementById('scores');
    if (ask && !ask.hidden) ask.hidden = true;
    else if (!scores.hidden) scores.hidden = true;
  });
});
