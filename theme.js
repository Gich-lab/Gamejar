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
