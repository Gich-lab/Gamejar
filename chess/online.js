/* Online two-player Chess with Firebase. Load LAST, just before </body>.
   Moves are stored as one growing string, 5 characters each: e2e4- or a7a8q */
(() => {
  const CONFIG = {
    apiKey: 'AIzaSyDbjU4F7cz9mBnW578rW7Mg0wmwEAEI6Rg',
    authDomain: 'gich-chess-online.firebaseapp.com',
    databaseURL: 'https://gich-chess-online-default-rtdb.firebaseio.com',
    projectId: 'gich-chess-online',
    appId: '1:635563233147:web:43acfab558510e573ff7de'
  };
  const SAVED = 'chess-online-room';   // lets Online friend resume your last game
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';

  let room = null, me = 'w', ready = false, broken = false, fb = null;

  /* ---- small popup for messages and the invite link ---- */
  const box = document.createElement('div');
  box.id = 'confirmOnline';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.45)';
  box.innerHTML = '<div class="rules-card" style="width:100%;max-width:330px;padding:20px;text-align:center"><p id="onText" style="margin:0 0 14px;font-size:1rem;line-height:1.5;overflow-wrap:anywhere;user-select:text"></p>' +
    '<div class="lvl-list" style="flex-direction:row;justify-content:center"><button type="button" id="onShare" style="flex:0 0 calc(50% - 4px);height:40px;padding:0 8px 2px;font-size:.95rem">Share link</button><button type="button" id="onClose" style="flex:0 0 calc(50% - 4px);height:40px;padding:0 8px 2px;font-size:.95rem">Close</button></div></div>';
  document.body.append(box);

  function say(text, link) {
    $('onText').textContent = text;
    if (link) {
      const bold = document.createElement('b');
      bold.textContent = text;
      $('onText').replaceChildren(bold, document.createElement('br'), link);
    }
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
      localStorage.setItem(SAVED, code);
      draw();

      const failed = () => say('Connection to the game was refused. Check the database rules.');
      f.onValue(f.at('black'), s => {
        ready = s.exists();
        if (me === 'w') {
          if (ready) box.hidden = true;
          else say('Send this link to your friend:', location.origin + location.pathname + '?join=' + code);
        }
        draw();
      }, failed);
      f.onValue(f.at('moves'), s => receive(s.val() || ''), failed);
    } catch (e) {
      console.error(e);
      room = null;
      localStorage.removeItem(SAVED);
      console.warn('Join failed:', e);   // the technical details, for you only
      const detail = String((e && (e.code || e.message)) || e);
      const offline = !navigator.onLine || /network|offline|unavailable|timed?.?out|disconnected|failed to fetch|load failed/i.test(detail);
      say(offline
          ? 'Could not join: Check your internet connection'
          : 'Could not join: Please try again or ask for a new link');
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
    if (room && !updateReady) {          // leave the online game
      localStorage.removeItem(SAVED);
      location.reload();
    } else localStart();
  };

  /* "Online friend" button in the difficulty popup */
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Online friend';
  btn.onclick = () => {
    openPopup();
    const saved = localStorage.getItem(SAVED);
    if (saved) return start(saved, false);   // resume
    const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');
    start(code, true);
  };
  document.querySelector('#levels .lvl-list').append(btn);

  /* only an invite link connects by itself, and only once */
  const params = new URLSearchParams(location.search);
  const invite = params.get('join');
  if (invite || params.has('room')) history.replaceState(null, '', location.pathname);   // also clears old links
  if (invite && /^[a-z0-9]{8}$/.test(invite)) start(invite, false);
})();
