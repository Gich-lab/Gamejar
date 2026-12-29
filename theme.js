/* theme.js: theme picker (list + 3D dial), keyboard-only hint, clearer label. Load after the page's main script. */
(function () {
  const THEMES = [
    { id: 'wallpapers', name: 'Nature',      sw: 'radial-gradient(circle at 80% 20%,#facc15 0 10%,transparent 13%),radial-gradient(circle at 43% 27%,#4ade80 0 9%,transparent 14%),radial-gradient(circle at 50% 30%,#22c55e 0 20%,transparent 23%),radial-gradient(circle at 33% 46%,#16a34a 0 18%,transparent 21%),radial-gradient(circle at 67% 46%,#15803d 0 18%,transparent 21%),radial-gradient(circle at 50% 49%,#16a34a 0 19%,transparent 22%),linear-gradient(#78350f,#78350f) 50% 85%/13% 36% no-repeat,radial-gradient(ellipse 80% 30% at 50% 100%,#65a30d 95%,transparent 100%),linear-gradient(#7dd3fc,#e0f2fe)' },
    { id: 'ocean',      name: 'Ocean',       sw: 'linear-gradient(135deg,#0b4259,#126180)' },
    { id: 'night',      name: 'Night',       sw: 'linear-gradient(135deg,#050816,#7c6df2)' },
    { id: 'light',      name: 'Light',       sw: 'linear-gradient(135deg,#ffffff,#a5e8ee)' },
    { id: 'cyan',       name: 'Green',       sw: 'linear-gradient(135deg,#0c3002,#195905)' },
    { id: 'pink',       name: 'Pink',        sw: 'linear-gradient(135deg,#ffd0d8,#ffb6c1)' },
    { id: 'khaki',      name: 'Khaki',       sw: 'linear-gradient(135deg,#d3c4a5,#c3b091)' },
    { id: 'bluegreen',  name: 'Blue',        sw: 'linear-gradient(135deg,#0d98ba,#34b3d1)' },
    { id: 'peach',      name: 'Cream',       sw: 'linear-gradient(135deg,#fbceb1,#f3b48d)' },
    { id: 'brown',      name: 'Brown',       sw: 'linear-gradient(135deg,#654321,#432c15)' },
    { id: 'eggplant',   name: 'Eggplant',    sw: 'linear-gradient(135deg,#614051,#432a37)' },
    { id: 'mint',       name: 'Mint',        sw: 'linear-gradient(135deg,#c9ffe5,#9ff0cc)' },
    { id: 'sunflower',  name: 'Sunflower',   sw: 'linear-gradient(135deg,#f5c71a,#e0a800)' },
    { id: 'fuchsia',    name: 'Cerise',      sw: 'linear-gradient(135deg,#f400a1,#c80084)' },
    { id: 'lavender',   name: 'Lavender',    sw: 'linear-gradient(135deg,#b19cd9,#9479c9)' },
    { id: 'silver',     name: 'Silver',      sw: 'linear-gradient(135deg,#838996,#656b78)' },
    { id: 'copper',     name: 'Copper',      sw: 'linear-gradient(135deg,#d08a4e,#b87333)' },
    { id: 'rosybrown',  name: 'Rosy Brown',  sw: 'linear-gradient(135deg,#bc8f8f,#9f7070)' }
  ];

  // Exclude Nature from Chess on mobile devices
  const isChess = document.title === '3D Chess';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  
  if (isChess && isMobile) {
    const index = THEMES.findIndex(t => t.id === 'wallpapers');
    if (index !== -1) THEMES.splice(index, 1);
  }

  // Separate saved themes for Chess and Sudoku
  const THEME_KEY = document.title === '3D Chess'
    ? 'chess-theme-v1'
    : 'sudoku-theme-v2';

  let current;
  const DEFAULT_THEME = isChess ? 'silver' : 'pink';
  /*try {
    current = localStorage.getItem('sudoku-theme-v2') || 'pink';
  } catch (e) {
    current = 'pink';
  }*/

  try {
    current = localStorage.getItem(THEME_KEY) || DEFAULT_THEME;
  } catch (e) {
    current = DEFAULT_THEME;
  }

 /* try {
    current = localStorage.getItem(THEME_KEY) || 'pink';
  } catch (e) {
    current = 'pink';
  }*/
  
  // Prevent Nature from being used on mobile Chess
  if (isChess && isMobile && current === 'wallpapers') {
    current = DEFAULT_THEME;
    try {
      localStorage.setItem(THEME_KEY, DEFAULT_THEME);
    } catch (e) {}
  }
  
  /*make the html element and browser bar use the same color*/
  const startMeta = document.querySelector('meta[name="theme-color"]');
  const startColor = startMeta ? startMeta.content : null;   // your page's original bar color

  function paintEdges() {
    let m = document.querySelector('meta[name="theme-color"]');
    if (document.body.dataset.theme === 'wallpapers') {   // undo the color theme's paint
      document.documentElement.style.background = '';
      if (m) {
        if (startColor === null) m.remove();
        else m.content = startColor;
      }
      return;
    }

    const c = getComputedStyle(document.body).getPropertyValue('--bg').trim();
    if (!c) return;
    document.documentElement.style.background = c;   // overscroll + safe areas
    if (!m) {
      m = document.createElement('meta');
      m.name = 'theme-color';
      document.head.appendChild(m);
    }
    m.content = c;   // iPhone status bar / browser bar
  }
  
  function apply(id) {
    current = id;
    document.body.dataset.theme = id;
    paintEdges();
    // load a photo if Wallpapers is selected and none is showing
    if (id === 'wallpapers' && !document.body.classList.contains('wall'))
      setWallpaper(wallIdx);
    if (typeof updateTimerTint === 'function')
      updateTimerTint();
  }
  apply(current);

  /* keyboard hint: keep "Tap a cell, then a number." and show the keyboard part only on keyboard devices */
  const help = document.querySelector('.help');
  if (help) {
    help.innerHTML =
      '<span class="tap">Tap a cell, then a number.</span>' +
      '<span class="kbd">On a keyboard: 1-9 to fill, arrow keys to move, Backspace to clear a cell, U to undo, H for a hint.</span>';
  }

  /* theme button: thin bar between the timer and mistakes text */
  const btn = document.createElement('button');
  btn.id = 'themeBtn'; btn.type = 'button';
  btn.setAttribute('aria-label', 'Select color theme'); btn.setAttribute('aria-haspopup', 'dialog');
  btn.textContent = 'Select color';
  const stats = document.querySelector('.stats');
  stats.insertBefore(btn, document.getElementById('info'));

  /* does this device support the 3D dial? TVs and old browsers keep the plain list */
  const TV = /webOS|Tizen|SmartTV|NetCast|HbbTV|Android.*TV|BRAVIA|AFT/i.test(navigator.userAgent);
  if (TV) document.documentElement.classList.add('tv');
  let can3d = false;
  try {
    can3d = !TV && window.CSS && CSS.supports &&
      CSS.supports('transform-style', 'preserve-3d') &&
      CSS.supports('perspective', '1px') &&
      CSS.supports('backface-visibility', 'hidden');
  } catch (e) {}

  /* theme popup: the list is always built; the dial markup only when 3D is supported */
  /*const N = THEMES.length, STEP = 360 / N, R = 90;*/
  /*const N = THEMES.length, STEP = 360 / N, R = 126; /*increased the button radius to accommodate more themes*/
  const N = THEMES.length, STEP = 360 / N, R = 150;
  const FADE = STEP * 1.7;   // angle at which a button has faded out completely

  const box = document.createElement('div');
  box.id = 'themes'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'themesTitle');

  let html = '<div class="rules-card"><h2 id="themesTitle">Choose theme</h2>' +
    '<div class="lvl-list">' +
    THEMES.map(t => '<button type="button" data-theme-id="' + t.id + '"><span class="sw" style="background:' + t.sw + '"></span><span>' + t.name + '</span></button>').join('') +
    '</div>';
  if (can3d) {
    html += '<div class="dial"><div class="dial-wheel">' +
      THEMES.map((t, i) => '<button type="button" class="dial-item" data-dial-i="' + i + '"><span class="sw" style="background:' + t.sw + '"></span><span>' + t.name + '</span></button>').join('') +
      '</div></div>' +
      '<p class="dial-hint">Scroll and pick one.</p>';
    box.classList.add('dial-ok');   // hides the list
  }
  html += '</div>';
  box.innerHTML = html;
  document.querySelector('main').appendChild(box);

  /* dial state (all stay empty when 3D is not supported) */
  const dial = can3d ? box.querySelector('.dial') : null;
  const els  = can3d ? Array.prototype.slice.call(box.querySelectorAll('.dial-item')) : [];
  const mod  = n => ((n % N) + N) % N;
  const reduce = (() => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { return false; } })();
  let pos = 0;      // where the dial is heading (a whole number once it settles)
  let cur = 0;      // where the dial is now (fractions while it turns)
  let raf = 0, last = 0;

  /* every button gets its own angle: it turns toward the viewer and fades toward the horizon */
  function draw() {
    const c = mod(Math.round(cur));
    els.forEach((e, i) => {
      let d = i - cur;
      d = d - N * Math.round(d / N);                 // shortest way round, in steps
      const a = d * STEP;                            // angle in degrees
      const o = Math.max(0, 1 - Math.abs(a) / FADE); // 1 in the middle, 0 at the horizon
      e.style.transform = 'translateZ(' + (-R) + 'px) rotateX(' + (-a) + 'deg) translateZ(' + R + 'px)';
      e.style.opacity = o;
      e.style.visibility = o > 0.01 ? 'visible' : 'hidden';
      e.style.pointerEvents = o > 0.2 ? 'auto' : 'none';
      e.tabIndex = i === c ? 0 : -1;
      e.setAttribute('aria-hidden', i === c ? 'false' : 'true');
    });
  }

  function tick(t) {
    const dt = last ? Math.min(t - last, 50) : 16;
    last = t;
    const diff = pos - cur;
    if (reduce || Math.abs(diff) < 0.003) { cur = pos; draw(); raf = 0; last = 0; return; }
    cur += diff * (1 - Math.exp(-dt / 70));          // smooth ease-out, same speed on any refresh rate
    draw();
    raf = requestAnimationFrame(tick);
  }
  function settle() { if (!raf) raf = requestAnimationFrame(tick); }

  function go(s) {
    if (!can3d) return;
    pos = Math.round(pos) + s;
    settle();
    try { els[mod(pos)].focus({ preventScroll: true }); } catch (e) {}
  }

  if (can3d) {
    draw();

    /* scroll wheel */
    let lastW = 0;
    dial.addEventListener('wheel', e => {
      e.preventDefault();
      const n = Date.now(); if (n - lastW < 90) return; lastW = n;
      go(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });

    /* drag / swipe: the dial follows the finger, then settles on the nearest button */
    let sy = null, startCur = 0, moved = false;
    dial.addEventListener('pointerdown', e => { sy = e.clientY; startCur = cur; moved = false; });
    dial.addEventListener('pointermove', e => {
      if (sy === null) return;
      const dy = e.clientY - sy;
      if (!moved && Math.abs(dy) < 8) return;
      if (!moved) { moved = true; try { dial.setPointerCapture(e.pointerId); } catch (x) {} }
      // cur = startCur - dy / 30;  // drag up = next theme
      cur = startCur - dy / 50;  // drag up = next theme
      pos = cur;
      draw();
    });
    const endDrag = () => {
      sy = null;
      if (moved) {
        pos = Math.round(cur);
        settle();
        dial.dataset.dragged = '1';
        setTimeout(() => { delete dial.dataset.dragged; }, 60);
      }
      moved = false;
    };
    dial.addEventListener('pointerup', endDrag);
    dial.addEventListener('pointercancel', endDrag);
  }

  const mark = () => {
    box.querySelectorAll('[data-theme-id]').forEach(b => b.classList.toggle('on', b.dataset.themeId === current));
    els.forEach((e, i) => e.classList.toggle('cur', THEMES[i].id === current));
  };

  let timer;
  function show(open) {
    clearTimeout(timer);
    if (!open) {
      if (box.hidden) return;
      box.classList.add('fade');
      timer = setTimeout(() => { box.hidden = true; }, 250);
      return;
    }
    try { toggleRules(false); showScores(false); showLevels(false); } catch (e) {}  // one popup at a time
    box.classList.remove('fade');
    box.hidden = false;
    mark();
    if (can3d) {
      cancelAnimationFrame(raf); raf = 0; last = 0;
      pos = cur = THEMES.findIndex(t => t.id === current);   // dial opens on the current theme
      draw();
      try { els[mod(pos)].focus({ preventScroll: true }); } catch (e) {}
    } else {
      const on = box.querySelector('.on'); if (on) on.focus();
    }
  }

  function choose(id) {
    apply(id);
  
    try {
      localStorage.setItem(THEME_KEY, id);
    } catch (e) {}
  
    mark();
    show(false);
  }
  
  //function choose(id) { apply(id); mark(); show(false); }
  /*function choose(id) {
    apply(id);
    try { localStorage.setItem('sudoku-theme-v2', id); } catch (e) {}
    mark();
    show(false);
  }*/

  btn.addEventListener('click', () => show(true));
  box.addEventListener('click', e => {
    if (e.target === box) { show(false); return; }
    const d = e.target.closest('[data-dial-i]');
    if (d) {
      if (dial && dial.dataset.dragged) return;   // a drag is not a tap
      const i = +d.dataset.dialI;
      const c = mod(Math.round(pos));
      if (i === c) { choose(THEMES[i].id); return; }   // middle button: choose it
      let diff = i - c;                                // neighbour: turn the dial to it
      if (diff > N / 2) diff -= N;
      if (diff < -N / 2) diff += N;
      go(diff);
      return;
    }
    const b = e.target.closest('[data-theme-id]');
    if (!b) return;
    choose(b.dataset.themeId);
  });

  /* while the popup is open: Esc closes it, arrows turn the dial, keys don't reach the game behind it */
  document.addEventListener('keydown', e => {
    if (box.hidden) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') show(false);
    else if (can3d) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { go(1); e.preventDefault(); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
    }
  }, true);
})();

/* timer shimmer: one pass, then rest for GAP seconds */
(function(){
  const GAP = 5;   // <- seconds of rest between passes (change this)
  const el = document.getElementById('time');
  if(!el) return;

  function shine(){
    el.classList.remove('shine');
    void el.offsetWidth;            // restarts the animation
    el.classList.add('shine');
  }

  el.addEventListener('animationend', () => {
    el.classList.remove('shine');
    setTimeout(shine, GAP * 1000);
  });

  shine();   // first pass right away
})();

/*control the shimmer around theme button*/
(() => {
  const tb = document.querySelector('#themeBtn');
  if (!tb) return;
  // remove the old permanent flag, so players who already clicked see the shimmer again
  try { localStorage.removeItem('themeHintSeen'); } catch(e){}
  // stay quiet for the rest of this visit once the button has been used
  try { if (sessionStorage.getItem('themeHintSeen')) tb.classList.add('no-hint'); } catch(e){}
  tb.addEventListener('click', () => {
    tb.classList.add('no-hint');
    try { sessionStorage.setItem('themeHintSeen','1'); } catch(e){}
  });
})();

/* fallback: spin the glass-theme ring with JS on browsers without @property */
(function () {
  if (window.CSS && CSS.registerProperty) return;   // modern browsers use the CSS animation
  const f = document.querySelector('.sudoku-frame');
  if (!f) return;
  document.documentElement.classList.add('no-prop');
  let a = 0, last = performance.now();
  function tick(t) {
    const paused = document.hidden ||
      document.querySelector('#rules:not([hidden]),#scores:not([hidden]),#confirm:not([hidden]),#levels:not([hidden]),#win:not([hidden]),#themes:not([hidden])');
    if (!paused && document.body.dataset.theme !== 'wallpapers') {
      a = (a + (t - last) * 360 / 20000) % 360;   // one turn every 20s, same as the CSS
      f.style.setProperty('--ang', a + 'deg');
    }
    last = t;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();

/* lock the page behind any open popup */ /*
(function () {
  //const OPEN = '#rules:not([hidden]),#scores:not([hidden]),#confirm:not([hidden]),#levels:not([hidden]),#win:not([hidden]),#themes:not([hidden])';
  const OPEN = '#rules:not([hidden]),#scores:not([hidden]),#confirm:not([hidden]),#levels:not([hidden]),#promos:not([hidden]),#hints:not([hidden]),#win:not([hidden]),#themes:not([hidden])';
  function update() {
    document.documentElement.classList.toggle('popup-open', !!document.querySelector(OPEN));
  }
  try {
    new MutationObserver(update).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  } catch (e) {}
  update();
})();*/

/* lock the page behind any open popup (works for any page that loads theme.js) */
(function () {
  const OPEN = '[aria-modal="true"]:not([hidden])';

  /* the CSS lives here too, so no page needs its own copy */
  const st = document.createElement('style');
  st.textContent =
    'html{scrollbar-gutter:stable}' +
    'body::before{right:auto!important;width:100vw!important}' +
    'html.popup-open,html.popup-open body{overflow:hidden;overscroll-behavior:none}' +
    'html.popup-open body{position:static!important;top:auto!important}';
  document.head.appendChild(st);

  function update() {
    document.documentElement.classList.toggle('popup-open', !!document.querySelector(OPEN));
  }
  try {
    new MutationObserver(update).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  } catch (e) {}
  update();
})();

/* Level button hint */
(function () {
  const btn = document.getElementById('lvlBtn');
  if (!btn) return;
  const KEY = 'lvl-hint-done:' + location.pathname;
  try { if (sessionStorage.getItem(KEY)) return; } catch (e) {}

  let timer;
  btn.classList.add('show-level');                    // starts on "Level"

  function flip(showLevel) {
    btn.classList.add('flip');
    setTimeout(() => btn.classList.toggle('show-level', showLevel), 250);   // swap while edge-on
    setTimeout(() => btn.classList.remove('flip'), 500);
  }
  function next() {
    const showing = btn.classList.contains('show-level');
    if (btn.disabled) btn.classList.remove('show-level');        // e.g. "Online"
    else if (!document.hidden && !document.querySelector('[aria-modal="true"]:not([hidden])')) flip(!showing);
    timer = setTimeout(next, btn.classList.contains('show-level') || !showing ? 4000 : 5000);
  }
  timer = setTimeout(next, 4000);

  btn.addEventListener('click', () => {               // they've found it: stop hinting
    clearTimeout(timer);
    btn.classList.remove('show-level', 'flip');
    try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
  });
})();
