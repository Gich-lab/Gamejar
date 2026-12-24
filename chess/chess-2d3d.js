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
  const STEP = 120;      // milliseconds per piece
  const IDLE = 60000;    // repeat after a minute without a click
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
