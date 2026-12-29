/* 8 boards in place of the 3D view. Load last, just before </body>. */
(function () {
  const $ = id => document.getElementById(id);
  const KEY = 'chess-board-v1';
  // id: [name, light, dark, kind, frame]
  const B = {
    teak:     ['Teak',             '#cf9a58', '#7a4a22', 'teak',  '#3f230f'],
    rosewood: ['Rosewood',         '#d9a27e', '#5e2320', 'wood',  '#2f100e'],
    marble:   ['Marble',           '#f2f1ee', '#8b929c', 'stone', '#3d434c'],
    emerald:  ['Emerald',          '#cfe8d2','#14664c', 'stone', '#07382a'],
    lapis:    ['Blue',             '#c5d3f0', '#22418f', 'stone', '#b9943f'],
    obsidian: ['Gold',             '#d8b566','#25222b', 'stone', '#a8823a'],
    mono:     ['Black & white',    '#f6f6f3', '#242426', 'stone', '#0c0c0d'],
    amethyst: ['Amethyst',         '#e6dcf5', '#5b3a8c', 'stone', '#2e1a4d']
  };

  function paint(id) {
    const [, light, dark, kind] = B[id];
    const S = 100, c = document.createElement('canvas');
    c.width = c.height = S * 8;
    const x = c.getContext('2d');
    let seed = 7;                                    // same grain on every visit
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

    for (let i = 0; i < 64; i++) {
      const col = i % 8, row = i / 8 | 0, d = (col + row) % 2;
      x.save();
      x.translate(col * S, row * S);
      x.beginPath(); x.rect(0, 0, S, S); x.clip();
      x.fillStyle = d ? dark : light;
      x.fillRect(0, 0, S, S);
      const ink = d ? '255,225,190' : '110,65,25';

      if (kind === 'wood') {                         // long, soft flowing grain
        if (d) { x.translate(S, 0); x.rotate(Math.PI / 2); }
        for (let n = 0; n < 22; n++) {
          const y = rnd() * S, a = 1 + rnd() * 4, p = rnd() * 6;
          x.strokeStyle = `rgba(${rnd() < .6 ? ink : '40,15,5'},${.05 + rnd() * .11})`;
          x.lineWidth = .6 + rnd() * 3;
          x.beginPath();
          for (let t = 0; t <= S; t += 5) x.lineTo(t, y + Math.sin(t / 38 + p) * a);
          x.stroke();
        }
      } else if (kind === 'stone') {                 // wandering veins
        const vein = d ? (id === 'obsidian' ? '230,190,100' : '255,255,255') : '70,70,90';
        for (let n = 0; n < 5; n++) {
          let px = rnd() * S, py = -5;
          x.strokeStyle = `rgba(${vein},${.07 + rnd() * .2})`;
          x.lineWidth = .4 + rnd() * 1.8;
          x.beginPath(); x.moveTo(px, py);
          while (py < S) x.lineTo(px += rnd() * 26 - 11, py += rnd() * 16);
          x.stroke();
        }
      } else {                                       // teak
        if (d) { x.translate(S, 0); x.rotate(Math.PI / 2); }
        for (let n = 0; n < 60; n++) {
          const y = rnd() * S, p = rnd() * 6, streak = n < 7;
          x.strokeStyle = streak ? `rgba(45,22,6,${.18 + rnd() * .22})`
            : `rgba(${rnd() < .65 ? '70,36,10' : '245,200,130'},${.08 + rnd() * .16})`;
          x.lineWidth = streak ? 1.2 + rnd() * 3 : .4 + rnd() * .9;
          x.beginPath();
          for (let t = 0; t <= S; t += 4) x.lineTo(t, y + Math.sin(t / 55 + p) * 2.5 + Math.sin(t / 17 + p) * .7);
          x.stroke();
        }
        x.fillStyle = 'rgba(40,18,4,.35)';
        for (let n = 0; n < 160; n++) x.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3, .8);
      }
      x.restore();

      const g = x.createLinearGradient(col * S, row * S, col * S + S, row * S + S);
      g.addColorStop(0, 'rgba(255,255,255,.14)');    // polished sheen
      g.addColorStop(.5, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(0,0,0,.12)');
      x.fillStyle = g;
      x.fillRect(col * S, row * S, S, S);
    }
    return c.toDataURL('image/jpeg', .9);
  }

  const art = {};
  const image = id => art[id] || (art[id] = paint(id));

  // Same overlay, card and dial as the Choose theme popup
  document.body.insertAdjacentHTML('beforeend',
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="woodW"><stop offset="0" stop-color="#a5732f"/><stop offset="0.3" stop-color="#ffe9b8"/><stop offset="0.55" stop-color="#e4b96f"/><stop offset="1" stop-color="#8a5a24"/></linearGradient><linearGradient id="woodB"><stop offset="0" stop-color="#1f0d04"/><stop offset="0.3" stop-color="#9a5a2c"/><stop offset="0.55" stop-color="#5c2f12"/><stop offset="1" stop-color="#170902"/></linearGradient></defs></svg>');

  const css = document.createElement('style');
  css.textContent = `
    #game[data-board=teak] :is(#flat, .cap) .w svg { fill: url(#woodW); stroke: #4a2a0c }
    #game[data-board=teak] :is(#flat, .cap) .b svg { fill: url(#woodB); stroke: #e0b47a; stroke-width: 1.1 }
    #game[data-board=teak] #flat :is(.w, .b) svg { filter: drop-shadow(2px 3px 2px rgba(25,10,0,.6)) }
    #flat[data-board] { background: var(--art) 0 0 / 100% 100%; box-shadow: inset 0 0 0 3px var(--rim) }
    #flat[data-board] button, #flat[data-board] button.dark { background: transparent !important }
    #flat[data-board] small { color: #2b2018 }
    #flat[data-board] button.dark small { color: #fff }
    #boards { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 20; display: flex;
      align-items: flex-start; justify-content: center; padding: 150px 16px 16px; background: rgba(0,0,0,.45);
      -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); overscroll-behavior: contain; touch-action: none }
    #boards .rules-card { width: fit-content; max-width: 260px; max-height: calc(100dvh - 180px);
      overflow-y: auto; padding: 14px 16px; touch-action: pan-y; overscroll-behavior: contain }
    #boards h2 { font-size: 1.05rem; margin: 0 0 8px; text-align: center }
    #boards .lvl-list button { display: flex; align-items: center; gap: 10px; padding: 0 12px 2px }
    #boards.dial-ok .lvl-list { display: none }
    #boards .sw { width: 22px; height: 22px; border-radius: 50%; flex: none; border: 1px solid rgba(0,0,0,.35) }
    #boards .dial { position: relative; flex: none; height: 150px; width: 228px; perspective: 600px; overflow: hidden;
      touch-action: none; cursor: grab; -webkit-user-select: none; user-select: none;
      -webkit-mask-image: linear-gradient(transparent, #000 30%, #000 70%, transparent);
      mask-image: linear-gradient(transparent, #000 30%, #000 70%, transparent) }
    #boards .dial-wheel { position: absolute; left: 50%; top: 53px; width: 220px; height: 44px; margin-left: -110px; transform-style: preserve-3d }
    #boards .dial-item { position: absolute; top: 0; left: 0; width: 100%; height: 44px; display: flex; align-items: center;
      justify-content: center; gap: 8px; padding: 0 10px 2px; font-size: .9rem; font-weight: 600; white-space: nowrap;
      border-radius: 999px; transition: none !important; -webkit-backface-visibility: hidden; backface-visibility: hidden }
    #boards .dial-item.cur { background-color: var(--on); background-image: none; color: var(--onfg); border-color: var(--on) }
    #boards .dial-item.cur::after { content: "✓" }
    #boards .dial-hint { margin: 6px 0 0; text-align: center; font-size: .8rem }
    @media (orientation: landscape) and (max-height: 750px) {
      #boards { align-items: center; padding: 12px 16px }
      #boards .rules-card { max-height: calc(100dvh - 24px) }
    }
  `;
  document.head.append(css);

  const TV = /webOS|Tizen|SmartTV|NetCast|HbbTV|Android.*TV|BRAVIA|AFT/i.test(navigator.userAgent);
  const can3d = !TV && !!(window.CSS && CSS.supports && CSS.supports('transform-style', 'preserve-3d') &&
    CSS.supports('backface-visibility', 'hidden'));
  const ids = Object.keys(B);
  const items = (cls) => ids.map(id =>
    `<button type="button" class="${cls}" data-id="${id}"><span class="sw"></span><span>${B[id][0]}</span></button>`).join('');

  document.body.insertAdjacentHTML('beforeend',
    '<div id="boards" role="dialog" aria-modal="true" aria-label="Choose a board" hidden>' +
    '<div class="rules-card"><h2>Choose a board</h2><div class="lvl-list">' + items('') + '</div>' +
    (can3d ? '<div class="dial"><div class="dial-wheel">' + items('dial-item') +
      '</div></div><p class="dial-hint">Scroll and pick one.</p>' : '') +
    '</div></div>');
  if (can3d) $('boards').classList.add('dial-ok');

  // Retire 3D: stop drawing it and remove its canvas and controls
  renderer.setAnimationLoop(null);
  el.style.display = 'none';
  $('flat').style.display = 'grid';
  $('view').hidden = true;
  $('dragTip').hidden = true;

  // A fresh copy of the button drops the old 2D/3D click handler
  const old = $('dim'), btn = old.cloneNode(false);
  btn.textContent = 'Boards';
  btn.classList.remove('pressed');
  old.replaceWith(btn);
  btn.onpointerdown = () => btn.classList.add('pressed');
  btn.onpointerup = btn.onpointerleave = btn.onpointercancel = () => btn.classList.remove('pressed');

  // Replay keeps the old Top view slot on phones
  window.placeActions = function () {
    const desktop = document.body.classList.contains('desktop-layout');
    const stats = document.querySelector('.stats'), bottom = $('bottom');
    const r = $('replay'), sc = $('scoresBtn');
    if (desktop) {
      if (r.parentNode !== stats) stats.append(r, sc);
    } else {
      if (sc.parentNode !== bottom) bottom.append(sc);
      $('side').insertBefore(r, $('view'));
    }
    bottom.hidden = desktop;
  };
  placeActions();

  const box = $('boards'), dial = box.querySelector('.dial');
  const els = [...box.querySelectorAll('.dial-item')];
  const N = ids.length, STEP = 20, R = 150, FADE = STEP * 1.7;   // same curve as the theme dial
  const mod = n => ((n % N) + N) % N;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let pos = 0, cur = 0, raf = 0, last = 0, current = 'teak';

  function choose(id) {
    const flat = $('flat');
    current = id;
    $('game').dataset.board = id;
    flat.dataset.board = id;
    flat.style.setProperty('--art', `url(${image(id)})`);
    flat.style.setProperty('--rim', B[id][4]);
    box.querySelectorAll('[data-id]').forEach(b => {
      b.classList.toggle(b.classList.contains('dial-item') ? 'cur' : 'on', b.dataset.id === id);
    });
    const DEFAULT_THEME = isChess ? 'silver' : 'pink';
    try { localStorage.setItem(KEY, id); } catch (e) {}

  function draw3d() {
    const c = mod(Math.round(cur));
    els.forEach((e, i) => {
      let d = i - cur;
      d -= N * Math.round(d / N);
      const a = d * STEP, o = Math.max(0, 1 - Math.abs(a) / FADE);
      e.style.transform = `translateZ(${-R}px) rotateX(${-a}deg) translateZ(${R}px)`;
      e.style.opacity = o;
      e.style.visibility = o > .01 ? 'visible' : 'hidden';
      e.style.pointerEvents = o > .2 ? 'auto' : 'none';
      e.tabIndex = i === c ? 0 : -1;
    });
  }
  function tick(t) {
    const dt = last ? Math.min(t - last, 50) : 16;
    last = t;
    if (reduce || Math.abs(pos - cur) < .003) { cur = pos; draw3d(); raf = last = 0; return; }
    cur += (pos - cur) * (1 - Math.exp(-dt / 70));
    draw3d();
    raf = requestAnimationFrame(tick);
  }
  const settle = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const go = s => {
    pos = Math.round(pos) + s;
    settle();
    els[mod(pos)].focus({ preventScroll: true });
  };

  let sy = null, start = 0, moved = false, dragged = false, lastWheel = 0;
  if (dial) {
    dial.addEventListener('wheel', e => {
      e.preventDefault();
      if (Date.now() - lastWheel < 90) return;
      lastWheel = Date.now();
      go(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
    dial.addEventListener('pointerdown', e => { sy = e.clientY; start = cur; moved = false; });
    dial.addEventListener('pointermove', e => {
      if (sy === null) return;
      const dy = e.clientY - sy;
      if (!moved && Math.abs(dy) < 8) return;
      if (!moved) { moved = true; try { dial.setPointerCapture(e.pointerId); } catch (x) {} }
      pos = cur = start - dy / 50;
      draw3d();
    });
    const end = () => {
      sy = null;
      if (moved) { pos = Math.round(cur); settle(); dragged = true; setTimeout(() => dragged = false, 60); }
      moved = false;
    };
    dial.addEventListener('pointerup', end);
    dial.addEventListener('pointercancel', end);
  }

  popups.push('boards');
  box.onclick = e => {
    if (e.target === box) return openPopup();
    const b = e.target.closest('[data-id]');
    if (!b || dragged) return;
    if (b.classList.contains('dial-item')) {
      let diff = els.indexOf(b) - mod(Math.round(pos));   // side pill: turn to it first
      if (diff > N / 2) diff -= N;
      if (diff < -N / 2) diff += N;
      if (diff) return go(diff);
    }
    choose(b.dataset.id);
    openPopup();
  };
  document.addEventListener('keydown', e => {
    if (box.hidden) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') openPopup();
    else if (dial && /^Arrow/.test(e.key)) { e.preventDefault(); go(/Down|Right/.test(e.key) ? 1 : -1); }
  }, true);

  btn.onclick = () => {
    box.querySelectorAll('[data-id]').forEach(b =>
      b.querySelector('.sw').style.background = `url(${image(b.dataset.id)}) 0 0 / 400% 400%`);
    openPopup('boards');
    if (dial) {
      cancelAnimationFrame(raf); raf = last = 0;
      pos = cur = ids.indexOf(current);
      draw3d();
      els[cur].focus({ preventScroll: true });
    }
  };

 /* let saved;
  //try { saved = localStorage.getItem(KEY); } catch (e) {}
  const DEFAULT_THEME = isChess ? 'silver' : 'pink';
  let current;

  try {
    current = localStorage.getItem(THEME_KEY) || DEFAULT_THEME;
  } catch (e) {
    current = DEFAULT_THEME;
  }*/

  let saved;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  choose(B[saved] ? saved : 'teak');
  })();

// Prevent Nature from being used on mobile Chess
if (isChess && isMobile && current === 'wallpapers') {
  current = DEFAULT_THEME;
  try {
    localStorage.setItem(THEME_KEY, DEFAULT_THEME);
  } catch (e) {}
}
  choose(B[saved] ? saved : 'teak');
})();
