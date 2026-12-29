/* 8 boards in place of the 3D view. Load last, just before </body>. */
(function () {
  const $ = id => document.getElementById(id);
  const KEY = 'chess-board-v1';
  // id: [name, light, dark, kind, frame]
  const B = {
    maple:    ['Golden maple',    '#f1d6a2', '#b9813f', 'wood',  '#6e4319'],
    rosewood: ['Rosewood',        '#d9a27e', '#5e2320', 'wood',  '#2f100e'],
    marble:   ['Carrara marble',  '#f2f1ee', '#8b929c', 'stone', '#3d434c'],
    emerald:  ['Emerald malachite','#cfe8d2','#14664c', 'stone', '#07382a'],
    lapis:    ['Lapis night',     '#c5d3f0', '#22418f', 'stone', '#b9943f'],
    obsidian: ['Obsidian and gold','#d8b566','#25222b', 'stone', '#a8823a'],
    quartz:   ['Rose quartz',     '#fbe6e8', '#bd6f85', 'stone', '#6d2f44'],
    sand:     ['Desert sandstone','#f0ddb8', '#bd7447', 'sand',  '#70391f']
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
      } else {                                       // sandstone speckle
        for (let n = 0; n < 420; n++) {
          x.fillStyle = `rgba(${rnd() < .5 ? '90,45,20' : '255,245,220'},.22)`;
          x.fillRect(rnd() * S, rnd() * S, 2, 2);
        }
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

  const css = document.createElement('style');
  css.textContent = `
    #flat[data-board] { background: var(--art) 0 0 / 100% 100%; box-shadow: inset 0 0 0 3px var(--rim) }
    #flat[data-board] button, #flat[data-board] button.dark { background: transparent }
    #flat[data-board] small { color: #2b2018 }
    #flat[data-board] button.dark small { color: #fff }
    #boards .rules-card { max-width: 340px }
    #boards .body { overscroll-behavior: contain; padding: 4px }
    #boards .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px }
    #boards .grid button { padding: 6px; border-radius: 14px; font-size: .85rem; font-weight: 600 }
    #boards .grid img { display: block; width: 100%; border-radius: 6px; margin-bottom: 6px; border: 4px solid var(--rim) }
    #boards .grid button[aria-pressed=true] { outline: 3px solid var(--user) }
  `;
  document.head.append(css);

  document.body.insertAdjacentHTML('beforeend',
    '<div id="boards" role="dialog" aria-modal="true" aria-label="Choose a board" hidden>' +
    '<div class="rules-card"><h2>Choose a board</h2><div class="body"><div class="grid"></div></div>' +
    '<button type="button" class="close">Close</button></div></div>');

  // Retire 3D: stop drawing it and remove its canvas and controls
  renderer.setAnimationLoop(null);
  el.style.display = 'none';
  $('flat').style.display = 'grid';
  $('view').hidden = true;
  $('dragTip').hidden = true;
  document.title = 'Chess';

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

  const grid = document.querySelector('#boards .grid');

  function choose(id) {
    const flat = $('flat');
    flat.dataset.board = id;
    flat.style.setProperty('--art', `url(${image(id)})`);
    flat.style.setProperty('--rim', B[id][4]);
    grid.querySelectorAll('button').forEach(b =>
      b.setAttribute('aria-pressed', b.dataset.id === id));
    try { localStorage.setItem(KEY, id); } catch (e) {}
  }

  for (const id in B) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = id;
    b.style.setProperty('--rim', B[id][4]);
    b.innerHTML = `<img alt="">${B[id][0]}`;
    b.onclick = () => { choose(id); openPopup(); };
    grid.append(b);
  }

  popups.push('boards');
  $('boards').onclick = e => {
    if (e.target === $('boards') || e.target.classList.contains('close')) openPopup();
  };
  btn.onclick = () => {
    grid.querySelectorAll('button').forEach(b => b.querySelector('img').src = image(b.dataset.id));
    openPopup('boards');
  };

  let saved;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  choose(B[saved] ? saved : 'maple');
})();
