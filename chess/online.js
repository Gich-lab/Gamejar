/* Online two-player Chess with Firebase. Load LAST, just before </body>.
   Moves are stored as one growing string, 5 characters each: e2e4- or a7a8q */
(() => {
  // 1. FIREBASE CONFIG HERE 
  const CONFIG = {
    apiKey: 'AIzaSyDbjU4F7cz9mBnW578rW7Mg0wmwEAEI6Rg',
    authDomain: 'gich-chess-online.firebaseapp.com',
    databaseURL: 'PASTE_YOUR_DATABASE_ADDRESS',
    projectId: 'gich-chess-online',
    appId: '1:635563233147:web:43acfab558510e573ff7de'
  };
  
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';

  let room = null, me = 'w', ready = false, broken = false, fb = null;

  /* ---- small popup for messages and the invite link ---- */
  const box = document.createElement('div');
  box.id = 'confirmOnline';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.45)';
  box.innerHTML = '<div class="rules-card" style="max-width:320px;text-align:center"><p id="onText" style="overflow-wrap:anywhere;user-select:text"></p>' +
    '<div class="lvl-list"><button type="button" id="onShare">Share link</button><button type="button" id="onClose">Close</button></div></div>';
  document.body.append(box);

  function say(text, link) {
    $('onText').textContent = link ? text + ' ' + link : text;
    $('onShare').hidden = !link;
    $('onShare').onclick = async () => {
      try {
        if (navigator.share) await navigator.share({ title: 'Play chess with me', url: link });
        else { await navigator.clipboard.writeText(link); $('onShare').textContent = 'Copied'; }
      } catch (e) {}
    };
    box.hidden = false;
  }
  $('onClose').onclick = () => { box.hidden = true; };

  /* ---- Firebase loads only when online play is used, so offline play is unaffected ---- */
  async function connect() {
    if (fb) return fb;
    const [app, auth, db] = await Promise.all(['app', 'auth', 'database'].map(n => import(SDK + n + '.js')));
    const a = app.initializeApp(CONFIG);
    const user = (await auth.signInAnonymously(auth.getAuth(a))).user;
    const base = db.getDatabase(a);
    return fb = { uid: user.uid, at: p => db.ref(base, 'games/' + room + '/' + p), get: db.get, set: db.set, onValue: db.onValue };
  }

  const encode = () => game.history({ verbose: true }).map(m => m.from + m.to + (m.promotion || '-')).join('');

  /* rebuild the board from the stored moves, checking each one with chess.js */
  function receive(text) {
    if (broken || text === encode()) return;
    game.reset();
    for (const s of text.match(/.{5}/g) || []) {
      const move = { from: s.slice(0, 2), to: s.slice(2, 4) };
      if (s[4] !== '-') move.promotion = s[4];
      if (!game.move(move)) {
        broken = true;
        say('The other phone sent an illegal move. Please start a new game.');
        break;
      }
    }
    selected = null;
    draw();
  }

  function flipForBlack() {
    [...cells].reverse().forEach(c => $('flat').append(c));
    yaw = Math.PI;
    aim();
    $('view').addEventListener('click', () => { yaw = Math.PI; aim(); });
  }

  async function start(code, creating) {
    room = code;
    try {
      const f = await connect();
      let white = (await f.get(f.at('white'))).val();
      if (!white) {
        if (!creating) throw new Error('missing');
        await f.set(f.at('white'), f.uid);
        white = f.uid;
      }
      if (white !== f.uid) {
        me = 'b';
        if ((await f.get(f.at('black'))).val() !== f.uid) await f.set(f.at('black'), f.uid);   // fails if taken
      }

      stop();
      game.reset();
      secs = 0;
      scoreSaved = false;
      $('mode').value = '0';              // no computer player
      $('lvlBtn').textContent = 'Online';
      $('lvlBtn').disabled = true;
      if (me === 'b') flipForBlack();
      draw();

      const failed = () => say('Connection to the game was refused. Check the database rules.');
      f.onValue(f.at('black'), s => {
        ready = s.exists();
        if (ready && me === 'w') box.hidden = true;
        draw();
      }, failed);
      f.onValue(f.at('moves'), s => receive(s.val() || ''), failed);

      if (creating) say('Send this link to your friend:', location.origin + location.pathname + '?room=' + code);
    } catch (e) {
      console.error(e);
      room = null;
      say('Could not join. The game may be full or missing, or you are offline.');
    }
  }

  /* ---- hook into the existing game ---- */
  const localPick = pick;
  pick = square => {
    if (!room) return localPick(square);
    if (!ready || broken || game.turn() !== me) return;
    const before = game.history().length;
    localPick(square);
    if (game.history().length > before) {
      fb.set(fb.at('moves'), encode()).catch(() => say('That move could not be sent. Check your connection.'));
    }
  };

  const localDraw = draw;
  draw = () => {
    localDraw();
    if (!room) return;
    $('undo').disabled = $('replay').disabled = true;
    if (!game.game_over()) {
      $('status').textContent = !ready ? 'Waiting for friend' : game.turn() === me ? 'Your move' : 'Friend’s move';
    }
  };

  const localStart = startNewGame;
  startNewGame = () => {
    if (room && !updateReady) location.href = location.pathname;   // leave the online game
    else localStart();
  };

  /* "Online friend" button in the difficulty popup */
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Online friend';
  btn.onclick = () => {
    openPopup();
    const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');
    history.replaceState(null, '', '?room=' + code);
    start(code, true);
  };
  document.querySelector('#levels .lvl-list').append(btn);

  const code = new URLSearchParams(location.search).get('room');
  if (code && /^[a-z0-9]{8}$/.test(code)) start(code, false);
})();
