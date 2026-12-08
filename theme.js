/* theme.js: theme picker, keyboard-only hint, clearer label. Load after the page's main script. */
(function () {
  const THEMES = [
    { id: 'wallpapers', name: 'Wallpapers',  sw: 'linear-gradient(135deg,#34d399,#38bdf8,#f59e0b)' },
    { id: 'ocean',      name: 'Ocean',       sw: 'linear-gradient(135deg,#0b4259,#126180)' },
    { id: 'night',      name: 'Night',       sw: 'linear-gradient(135deg,#050816,#7c6df2)' },
    { id: 'light',      name: 'Light',       sw: 'linear-gradient(135deg,#ffffff,#a5e8ee)' },
    { id: 'cyan',       name: 'Green',       sw: 'linear-gradient(135deg,#0c3002,#195905)' },
    { id: 'pink',       name: 'Pink',        sw: 'linear-gradient(135deg,#ffd0d8,#ffb6c1)' },
    { id: 'khaki',      name: 'Khaki',       sw: 'linear-gradient(135deg,#d3c4a5,#c3b091)' },
    { id: 'bluegreen',  name: 'Blue',        sw: 'linear-gradient(135deg,#0d98ba,#34b3d1)' },
    { id: 'peach',      name: 'Cream',       sw: 'linear-gradient(135deg,#fbceb1,#f3b48d)' }
  ];
  
  let current = 'wallpapers';   // always start on Wallpapers

  /*function apply(id) {
    current = id;
    document.body.dataset.theme = id;
  }
  apply(current);*/

  function apply(id) {
    current = id;
    document.body.dataset.theme = id;
    if (typeof updateTimerTint === 'function') updateTimerTint();
  }

  /* keyboard hint: keep "Tap a cell, then a number." and show the keyboard part only on keyboard devices */
  const help = document.querySelector('.help');
  if (help) {
    help.innerHTML =
      '<span class="tap">Tap a cell, then a number.</span>' +
      '<span class="kbd">On a keyboard: 1-9 to fill, arrow keys to move, Backspace to clear a cell, U to undo, H for a hint.</span>';
  }

  /* theme button: thin bar between the timer and mistakes text */
  const header = document.querySelector('header');
  const btn = document.createElement('button');
  btn.id = 'themeBtn'; btn.type = 'button';
  btn.setAttribute('aria-label', 'Select color theme'); btn.setAttribute('aria-haspopup', 'dialog');
  btn.textContent = 'Select color';
  const stats = document.querySelector('.stats');
  stats.insertBefore(btn, document.getElementById('info'));
  
  /* theme popup */
  const box = document.createElement('div');
  box.id = 'themes'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'themesTitle');
  box.innerHTML = '<div class="rules-card"><h2 id="themesTitle">Choose theme</h2><div class="lvl-list">' +
    THEMES.map(t => '<button type="button" data-theme-id="' + t.id + '"><span class="sw" style="background:' + t.sw + '"></span><span>' + t.name + '</span></button>').join('') +
    '</div></div>';
  document.querySelector('main').appendChild(box);

  const mark = () => box.querySelectorAll('[data-theme-id]').forEach(b => b.classList.toggle('on', b.dataset.themeId === current));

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
    const on = box.querySelector('.on'); if (on) on.focus();
  }

  btn.addEventListener('click', () => show(true));
  box.addEventListener('click', e => {
    if (e.target === box) { show(false); return; }
    const b = e.target.closest('[data-theme-id]');
    if (!b) return;
    apply(b.dataset.themeId);
    mark();
    show(false);
  });

  /* while the theme popup is open: Esc closes it and keys don't reach the game behind it */
  document.addEventListener('keydown', e => {
    if (box.hidden) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') show(false);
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

/*------------------------------------------------------------------------------------------------------------------------------------------*/
/* theme.js: theme picker (list + 3D dial), keyboard-only hint, clearer label. Load after the page's main script. */
(function () {
  if (window.__themePicker) return;   // script loaded twice: build only once
  window.__themePicker = true;
  const THEMES = [
    { id: 'wallpapers', name: 'Wallpapers',  sw: 'linear-gradient(135deg,#34d399,#38bdf8,#f59e0b)' },
    { id: 'ocean',      name: 'Ocean',       sw: 'linear-gradient(135deg,#0b4259,#126180)' },
    { id: 'night',      name: 'Night',       sw: 'linear-gradient(135deg,#050816,#7c6df2)' },
    { id: 'light',      name: 'Light',       sw: 'linear-gradient(135deg,#ffffff,#a5e8ee)' },
    { id: 'cyan',       name: 'Green',       sw: 'linear-gradient(135deg,#0c3002,#195905)' },
    { id: 'pink',       name: 'Pink',        sw: 'linear-gradient(135deg,#ffd0d8,#ffb6c1)' },
    { id: 'khaki',      name: 'Khaki',       sw: 'linear-gradient(135deg,#d3c4a5,#c3b091)' },
    { id: 'bluegreen',  name: 'Blue',        sw: 'linear-gradient(135deg,#0d98ba,#34b3d1)' },
    { id: 'peach',      name: 'Cream',       sw: 'linear-gradient(135deg,#fbceb1,#f3b48d)' }
  ];

  let current = 'wallpapers';   // always start on Wallpapers

  function apply(id) {
    current = id;
    document.body.dataset.theme = id;
    if (typeof updateTimerTint === 'function') updateTimerTint();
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
  let can3d = false;
  try {
    can3d = !TV && window.CSS && CSS.supports &&
      CSS.supports('transform-style', 'preserve-3d') &&
      CSS.supports('perspective', '1px') &&
      CSS.supports('backface-visibility', 'hidden');
  } catch (e) {}

  /* theme popup: the list is always built; the dial markup only when 3D is supported */
  const N = THEMES.length, STEP = 360 / N, R = 90;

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
      '<p class="dial-hint">Swipe or scroll. Tap the middle to choose.</p>';
    box.classList.add('dial-ok');   // hides the list
  }
  html += '</div>';
  box.innerHTML = html;
  document.querySelector('main').appendChild(box);

  /* dial state (all stay empty when 3D is not supported) */
  const wheel = can3d ? box.querySelector('.dial-wheel') : null;
  const dial  = can3d ? box.querySelector('.dial') : null;
  const els   = can3d ? Array.prototype.slice.call(box.querySelectorAll('.dial-item')) : [];
  let pos = 0;
  const idx = () => ((pos % N) + N) % N;

  function drawDial() {
    if (!can3d) return;
    wheel.style.transform = 'translateZ(' + (-R) + 'px) rotateX(' + (pos * STEP) + 'deg)';
    const c = idx();
    els.forEach((e, i) => {
      let d = Math.abs(i - c); d = Math.min(d, N - d);
      e.style.opacity = d === 0 ? 1 : d === 1 ? 0.35 : 0;   // only the two neighbours show, faintly
      e.style.pointerEvents = d <= 1 ? 'auto' : 'none';
      e.tabIndex = d === 0 ? 0 : -1;
      e.setAttribute('aria-hidden', d === 0 ? 'false' : 'true');
    });
  }
  function go(s) {
    if (!can3d) return;
    pos += s; drawDial();
    try { els[idx()].focus({ preventScroll: true }); } catch (e) {}
  }

  if (can3d) {
    els.forEach((e, i) => { e.style.transform = 'rotateX(' + (-i * STEP) + 'deg) translateZ(' + R + 'px)'; });

    /* dial input: scroll wheel, drag / swipe */
    let lastW = 0;
    dial.addEventListener('wheel', e => {
      e.preventDefault();
      const n = Date.now(); if (n - lastW < 120) return; lastW = n;
      go(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });

    let sy = null, applied = 0, moved = false;
    dial.addEventListener('pointerdown', e => { sy = e.clientY; applied = 0; moved = false; });
    dial.addEventListener('pointermove', e => {
      if (sy === null) return;
      const dy = e.clientY - sy;
      if (!moved && Math.abs(dy) < 8) return;
      if (!moved) { moved = true; try { dial.setPointerCapture(e.pointerId); } catch (x) {} }
      const steps = Math.trunc(-dy / 30);   // drag up = next theme
      if (steps !== applied) { go(steps - applied); applied = steps; }
    });
    const endDrag = () => {
      sy = null;
      if (moved) { dial.dataset.dragged = '1'; setTimeout(() => { delete dial.dataset.dragged; }, 60); }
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
      pos = THEMES.findIndex(t => t.id === current);   // dial opens on the current theme
      drawDial();
      try { els[idx()].focus({ preventScroll: true }); } catch (e) {}
    } else {
      const on = box.querySelector('.on'); if (on) on.focus();
    }
  }

  function choose(id) { apply(id); mark(); show(false); }

  btn.addEventListener('click', () => show(true));
  box.addEventListener('click', e => {
    if (e.target === box) { show(false); return; }
    const d = e.target.closest('[data-dial-i]');
    if (d) {
      if (dial && dial.dataset.dragged) return;   // a drag is not a tap
      const i = +d.dataset.dialI;
      if (i === idx()) { choose(THEMES[i].id); return; }   // middle button: choose it
      let diff = i - idx();                                // neighbour: turn the dial to it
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
