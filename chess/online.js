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
  const ACTIVE = 'chess-online-active';   // set while in a game, so a refresh goes straight back
  const leaveRoom = () => { sessionStorage.removeItem(ACTIVE); location.reload(); };
  const SAVED = 'chess-online-room';     // lets Online friend resume your last game
  const PENDING = 'chess-online-unsent'; // a move the server hasn't confirmed yet
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';

  let room = null, live = false, me = 'w', ready = false, broken = false, fb = null;

  /* ---- small popup for messages and the invite link ---- */
  const box = document.createElement('div');
  box.id = 'confirmOnline';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.45)';
  
  box.innerHTML = '<div class="rules-card" style="width:min(290px,100%);padding:22px 24px 24px;text-align:center">' +
  '<p id="onText" style="margin:0 0 16px;font-size:1rem;font-weight:600;line-height:1.4;overflow-wrap:anywhere;user-select:text"></p>' +
  '<div class="score-actions" style="gap:12px;margin:0"><button type="button" id="onShare">Share link</button><button type="button" id="onClose">Close</button></div></div>';
  document.body.append(box);

  /* ---- "working on it" signal ---- */
  document.head.insertAdjacentHTML('beforeend', `<style>
    #busy{position:fixed;top:0;right:0;bottom:0;left:0;z-index:31;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.45)}
    #busy[hidden]{display:none}
    #busy p{display:flex;gap:12px;align-items:center;margin:0;padding:16px 22px;border-radius:999px;background:var(--panel);color:var(--ink);font-weight:600}
    #busy i{flex:none;width:18px;height:18px;border:3px solid var(--line);border-top-color:var(--user);border-radius:50%;animation:busySpin .8s linear infinite}
    @keyframes busySpin{to{transform:rotate(360deg)}}
    #away{margin:4px 0;text-align:center;font-size:.85rem;line-height:1.4;color:var(--mute)}
    body[data-theme=wallpapers] #away{color:var(--ink)}
    body.wall #away{color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.9),0 0 7px rgba(0,0,0,.7)}
    body.desktop-layout #away{grid-column:1/-1;grid-row:5;margin:0;font-size:.78rem}
    body.desktop-layout #away:not([hidden])~#dragTip{display:none}
    #confirmOnline[hidden]{display:none !important}
    #confirmOnline{z-index:1000 !important}
    #busy{z-index:1001 !important}
    /* Stop and "friend ended" buttons: separate rows, equal width */
    .score-actions.online-stacked{display:inline-grid;grid-auto-flow:row;grid-template-columns:max-content;gap:12px;width:max-content;max-width:100%;margin:0 auto}
    .score-actions.online-stacked button{width:100%;min-width:0;height:40px;padding:0 20px 2px;font-weight:600;white-space:nowrap;border-radius:999px !important}
    /* Stop carries no icon, whatever other stylesheets add */
    html body #undo.online-stop::before,html body #undo.online-stop::after{content:none !important;display:none !important}
    html body #undo.online-stop>*{display:none !important}
    /* Stop popups: compact card, long buttons */
    body .score-actions.online-stacked{display:grid;grid-auto-flow:row;grid-template-columns:minmax(0,1fr);gap:12px;width:100%;margin:0}
    body .score-actions.online-stacked button{width:100%;height:44px}

    /*text shimmer when waiting for online player*/
	#status .shimmer {
	  background-image: linear-gradient(100deg,
		rgba(127,127,127,.6) 42%, #fff 50%, rgba(127,127,127,.6) 58%);
	  background-image: linear-gradient(100deg,
		color-mix(in srgb, currentColor 45%, transparent) 42%,
		#fff 50%,
		color-mix(in srgb, currentColor 45%, transparent) 58%);
	  background-size: 300% 100%;
	  -webkit-background-clip: text;
	  background-clip: text;
	  -webkit-text-fill-color: transparent;
	  text-shadow: none;
	  animation: friendShine 2s linear infinite;
	}
	@keyframes friendShine {
	  from { background-position: 87% 0 }
	  to   { background-position: 13% 0 }
	}

	#confirmOnline .score-actions button{
	  height:40px;
	  min-height:0;
	  margin:0;
	  padding:0 12px 2px;
	  font-weight:600;
	  white-space:nowrap;
	  border-radius:999px !important;
	}
	/* Close on its own (Game resumed): slightly bigger */
	#confirmOnline #onShare[hidden] + #onClose{
	  height:48px;
	  font-size:1.1rem;
	}

    /*online player alert on absence*/
	#away .shimmer{
	  background-image:linear-gradient(100deg,
	    color-mix(in srgb, currentColor 45%, transparent) 42%,
	    #fff 50%,
	    color-mix(in srgb, currentColor 45%, transparent) 58%);
	  background-size:300% 100%;
	  -webkit-background-clip:text;
	  background-clip:text;
	  -webkit-text-fill-color:transparent;
	  text-shadow:none;
	  animation:awayShine 2s linear infinite;
	}
	body.wall #away .shimmer{ filter:drop-shadow(0 1px 3px rgba(0,0,0,.9)) }
	@keyframes awayShine{
	  from{background-position:87% 0}
	  to{background-position:13% 0}
	}
	@media (prefers-reduced-motion:reduce){
	  #away .shimmer{animation:none;background:none;-webkit-text-fill-color:currentColor}
	}
  </style>`);
  document.body.insertAdjacentHTML('beforeend',
    '<div id="busy" role="dialog" aria-modal="true" aria-label="Connecting" hidden><p role="status"><i></i><span></span></p></div>');

  //$('tip').insertAdjacentHTML('afterend', '<p id="away" role="status" hidden>Your friend has left for now.</p>');
  $('tip').insertAdjacentHTML('afterend', '<p id="away" role="status" hidden><span class="shimmer">Your friend has left for now.</span></p>');

  let busyTimers = [];
  function busy(text) {
    busyTimers.forEach(clearTimeout);
    busyTimers = [];
    $('busy').hidden = !text;
    if (!text) return;
    const label = $('busy').querySelector('span');
    label.textContent = text;
    busyTimers = [
      setTimeout(() => { label.textContent = 'Still trying. Please wait…'; }, 8000),
      setTimeout(() => say('Could not join: Check your internet connection'), 20000)
    ];
  }

  let sayTimer, invited = false, resharing = false;
  function say(text, link) {
    clearTimeout(sayTimer);
    $('onShare').parentNode.hidden = false;
    busy();                              // any message replaces the spinner
    $('onText').textContent = text;
    if (link) {
      const bold = document.createElement('b');
      bold.textContent = text;
      $('onText').replaceChildren(bold, document.createElement('br'), link);
    }
    $('onShare').hidden = !link;
    $('onShare').textContent = 'Share link';
    $('onShare').onclick = async () => {
      try {
        if (navigator.share) await navigator.share({ title: 'Play chess with me', url: link });
        else { await navigator.clipboard.writeText(link); $('onShare').textContent = 'Copied'; }
      } catch (e) {}
    };
    box.hidden = false;
  }
  $('onClose').onclick = () => { resharing = false; box.hidden = true; };

  /* ---- Firebase loads only when online play is used, so offline play is unaffected ---- */
  /* start downloading Firebase as soon as the level popup opens, before "Online friend" is tapped */
  const loadSDK = () => Promise.all(['app', 'auth', 'database'].map(n => import(SDK + n + '.js')));
  $('lvlBtn').addEventListener('click', () => { if (navigator.onLine) loadSDK().catch(() => {}); });

  async function connect() {
    if (fb) return fb;
    const [app, auth, db] = await loadSDK();
    const a = app.getApps().length ? app.getApp() : app.initializeApp(CONFIG);
    const user = (await auth.signInAnonymously(auth.getAuth(a))).user;
    const base = db.getDatabase(a);
    return fb = { uid: user.uid, at: p => db.ref(base, 'games/' + room + '/' + p), get: db.get, set: db.set, onValue: db.onValue,
      onDisconnect: db.onDisconnect, connected: () => db.ref(base, '.info/connected') };
  }

  const encode = () => game.history({ verbose: true }).map(m => m.from + m.to + (m.promotion || '-')).join('');

  /* ---- sending: the move is kept on this device until the server confirms it ---- */
  const unsent = () => {
    try {
      const p = JSON.parse(localStorage.getItem(PENDING));
      return p && p.room === room ? p.moves : '';
    } catch (e) { return ''; }
  };
  const forget = () => { localStorage.removeItem(PENDING); };
  const clearIfOver = () => { if (game.game_over() && !unsent()) localStorage.removeItem(SAVED); };

  function send(moves) {
    localStorage.setItem(PENDING, JSON.stringify({ room, moves }));
    fb.set(fb.at('moves'), moves).then(() => {
      if (unsent() === moves) forget();
      clearIfOver();
    }).catch(e => {
      console.warn(e);
      forget();
      say('That move was not accepted. Please reload the page and try again.');
    });
  }

  /* rebuild the board from the stored moves, checking each one with chess.js */
  function receive(text) {
    const mine = unsent();               // resend a move lost by closing or reloading
    if (mine && mine.length === text.length + 5 && mine.startsWith(text)) {
      send(mine);
      text = mine;
    }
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

  /* online clock: kept per game on this device, and held while the friend is away */
  let away = false, held = null, shared = null;
  const savedTime = () => {
    try {
      const t = JSON.parse(localStorage.getItem('chess-online-time'));
      return t && t.room === room ? t.secs : 0;
    } catch (e) { return 0; }
  };
  const holdClock = () => {
    if (!live) return;
    if (!ready || away) { if (held === null) held = secs; secs = held; }
    else held = null;
    if (shared && ready && !away) shared(secs);
    localStorage.setItem('chess-online-time', JSON.stringify({ room, secs }));
  };

  const localClock = renderClock;
  renderClock = () => { holdClock(); localClock(); };

  /* presence: each player marks "here"; the server marks them gone if the connection drops */
  function watchPresence(f) {
    /* one time for both phones: each sends its clock and takes the higher of the two */
    let sent = -1;
    shared = t => {
      if (t <= sent) return;
      sent = t;
      f.set(f.at('clock'), t).catch(() => {});   // refused if the friend is already ahead
    };
    f.onValue(f.at('clock'), s => {
      const t = s.val();
      if (t > secs) { secs = t; if (held !== null) held = t; renderClock(); }
    }, e => console.warn('Clock sync not available:', e));
    const mine = f.at('here/' + me);
    const warn = e => console.warn('Presence not available:', e);
    f.onValue(f.connected(), s => {
      if (s.val()) f.onDisconnect(mine).set(false)
        .then(() => f.set(mine, false))           // off then on, so the friend notices a re-open
        .then(() => f.set(mine, true)).catch(warn);
    });
    f.onValue(f.at('here/' + (me === 'w' ? 'b' : 'w')), s => {
      away = s.val() === false;
      $('away').hidden = !away;
      if (resharing && s.val() === true) {        // the friend opened the reshared link
        resharing = false;
        say('Your friend is back! The game is on! ♟️');
        $('onShare').parentNode.hidden = true;
        sayTimer = setTimeout(() => { box.hidden = true; }, 2000);
      }
      renderClock();
    }, warn);
  }

  function flipForBlack() {
    [...cells].reverse().forEach(c => $('flat').append(c));
    yaw = Math.PI;
    aim();
    $('view').addEventListener('click', () => { yaw = Math.PI; aim(); });
  }

  async function start(code, creating) {
    room = code;
    box.hidden = true;
    busy(creating ? 'Creating your game link…' : 'Joining the game…');
    try {
      const f = await connect();
      let white = creating ? null : (await f.get(f.at('white'))).val();   // a new room has nothing to read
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
      secs = savedTime();
      scoreSaved = false;
      live = true;
      $('mode').value = '0';              // no computer player
      $('lvlBtn').textContent = 'Online';
      $('lvlBtn').disabled = true;
      if (me === 'b') flipForBlack();
      localStorage.setItem(SAVED, code);
      sessionStorage.setItem(ACTIVE, code);
      window.FirebaseChat?.start(code);
      draw();

      const failed = e => {
        console.error(e);
        say('The connection to the game was lost. Please try again.');
      };
      f.onValue(f.at('black'), s => {
        ready = s.exists();
        busy();
        if (me === 'w') {
          if (!ready) {
            if (creating) {
              invited = true;
              say('Send this link to your friend:', location.origin + location.pathname + '?join=' + code);
            } else say('Game resumed. Waiting for your friend to return.');
          } else if (invited) {            // the friend has just joined
            invited = false;
            say('Your friend has accepted the challenge! The game is on! ♟️');
            $('onShare').parentNode.hidden = true;
            sayTimer = setTimeout(() => { box.hidden = true; }, 2000);
          } else box.hidden = true;
        } else box.hidden = true;
        draw();
      }, failed);
      f.onValue(f.at('moves'), s => receive(s.val() || ''), failed);
      watchPresence(f);
      watchStop(f);
    } catch (e) {
      room = null;
      console.warn('Join failed:', e);   // the technical details, for you only
      const detail = String((e && (e.code || e.message)) || e);
      const offline = !navigator.onLine || /network|offline|unavailable|timed?.?out|disconnected|failed to fetch|load failed/i.test(detail);
      if (!offline) localStorage.removeItem(SAVED);   // keep the game if it was only the connection
      say(offline
          ? 'Could not join: Check your internet connection'
          : 'Could not join: Please try again or ask for a new link');
    }
  }

  /* ---- hook into the existing game ---- */
  const localPick = pick;
  pick = square => {
    if (!room) return localPick(square);
    if (!live || !ready || broken || game.turn() !== me) return;
    const before = game.history().length;
    localPick(square);
    if (game.history().length > before) send(encode());
  };

  /* Replay becomes Reshare link during online play */
  const localReplayClick = $('replay').onclick;
  $('replay').onclick = e => {
    if (!live) return localReplayClick.call($('replay'), e);
    const code = localStorage.getItem(SAVED);
    if (!code || !/^[a-z0-9]{8}$/.test(code)) return say('Saved room details are no longer available.');
    resharing = ready;                  // "friend is back" only if they had already joined
    say('Reshare this link with your friend:', location.origin + location.pathname + '?join=' + code);
  };

  /* offline games survive a refresh */
  const LOCAL = 'chess-save-v1';
  function saveLocal() {
    if (room || replaying) return;
    try {
      if (!game.history().length || game.game_over()) localStorage.removeItem(LOCAL);
      else localStorage.setItem(LOCAL, JSON.stringify({ moves: encode(), secs, mode: $('mode').value }));
    } catch (e) {}
  }
  function restoreLocal() {
    try {
      const d = JSON.parse(localStorage.getItem(LOCAL));
      if (!d || !d.moves) return;
      game.reset();
      for (const m of d.moves.match(/.{5}/g) || [])
        game.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] === '-' ? undefined : m[4] });
      secs = d.secs || 0;
      $('mode').value = d.mode;
      $('lvlBtn').textContent = d.mode === '0' ? '2 players' : levelName[d.mode];
      maybeReply(600);                       // redraws, and lets the computer move if it is its turn
    } catch (e) { console.warn('Could not restore the game:', e); }
  }
  addEventListener('pagehide', saveLocal);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveLocal(); });

  const localDraw = draw;
  draw = () => {
    localDraw();
    if (!room) return saveLocal();
    $('replay').textContent = 'Reshare link';
    $('replay').disabled = !live;
    $('undo').textContent = 'Stop';
    $('undo').classList.add('online-stop');
    $('undo').disabled = !live || game.game_over();
    document.querySelector('#confirm .body p').textContent =
      'Your online game stays saved. Return to it with Resume online game.';
		if (!game.game_over()) {
		  if (!ready) {
		    $('status').innerHTML = '<span class="shimmer">Waiting for your friend</span>';
		  } else {
		    $('status').textContent = game.turn() === me ? 'Your move' : 'Friend’s move';
		  }
		}
  };

  /* online results are recorded from this player's side */
  const localRecord = recordResult;
  recordResult = () => {
    if (!live) return localRecord();
    if (scoreSaved || !game.game_over()) return;
    scoreSaved = true;
    const mate = game.in_checkmate();
    const won = mate && game.turn() !== me;
    const list = loadScores();
    list.unshift({ r: !mate ? 'Draw' : won ? 'Won' : 'Lost', m: 'Online', n: Math.ceil(game.history().length / 2), s: secs, t: Date.now() });
    saveScores(list);
    setTimeout(clearIfOver);             // after a winning move has been queued to send
    if (won) {
      launchConfetti();
      showWin('You win! 👌🏽');
    } else {
      $('winImg').hidden = true;
      $('winTitle').textContent = mate ? 'Your friend wins' : 'It’s a draw';
      openPopup('win');
    }
  };

  const localStart = startNewGame;
  startNewGame = () => {
    if (!room) localStorage.removeItem(LOCAL);
    if (room && !updateReady) {          // leave, but keep the game so it can be resumed
      leaveRoom();
    } else localStart();
  };

  /* difficulty popup: resume the saved game, or start a new link */
  const newLink = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');
  const addButton = (text, onclick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.onclick = onclick;
    document.querySelector('#levels .lvl-list').append(b);
    return b;
  };
  const friendBtn = addButton('Online friend', () => {
    openPopup();
    const saved = localStorage.getItem(SAVED);
    if (saved) return start(saved, false);
    start(newLink(), true);
  });
  const freshBtn = addButton('New online game', () => {
    openPopup();
    forget();
    start(newLink(), true);
  });
  const labels = () => {
    const saved = !!localStorage.getItem(SAVED);
    friendBtn.textContent = saved ? 'Resume online game' : 'Online friend';
    freshBtn.hidden = !saved;
  };
  $('lvlBtn').addEventListener('click', labels);
  labels();

  /* ---- Stop: leave an online game, saving it or not ---- */
  const NEXT = 'chess-invite-next';
  function ask(text, choices, canCancel) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:1002;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.45)';
    wrap.innerHTML = '<div class="rules-card" role="alertdialog" aria-modal="true" style="width:min(290px,100%);padding:22px 24px 24px;text-align:center"><p style="margin:0 0 16px;font-size:1rem;font-weight:600;line-height:1.4"></p><div class="score-actions online-stacked"></div></div>';
    wrap.querySelector('p').textContent = text;
    for (const [label, fn] of choices) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => { wrap.remove(); fn(); };
      wrap.querySelector('.score-actions').append(b);
    }
    if (canCancel) wrap.querySelector('.score-actions').classList.add('yes-no'); 
    if (canCancel) wrap.onclick = e => { if (e.target === wrap) wrap.remove(); };
    document.body.append(wrap);
  }
  const discard = () => [SAVED, 'chess-online-time', PENDING].forEach(k => localStorage.removeItem(k));

  async function stopOnline(save) {
    broken = true;                                   // no more moves from this screen
    if (!save) discard();
    const told = fb.set(fb.at('stop/' + me), save ? 'saved' : 'ended').catch(e => console.warn(e));
    await Promise.race([told, new Promise(done => setTimeout(done, 2000))]);
    leaveRoom();
  }

  const localStopClick = $('undo').onclick;
  $('undo').onclick = e => {
    if (!live) return localStopClick(e);
    ask('Would you prefer to save the game and continue with it later?',
      [['Yes', () => stopOnline(true)], ['No', () => stopOnline(false)]], true);
  };

  function watchStop(f) {
    f.set(f.at('stop/' + me), null).catch(() => {});      // I'm back
    let told = false, first = true;
    f.onValue(f.at('stop/' + (me === 'w' ? 'b' : 'w')), s => {
      const how = s.val();
      const earlier = first;            // saved before we opened the game: just wait, don't ask again
      first = false;
      if (!how || told || game.game_over() || (earlier && how === 'saved')) return;
      told = true;
      broken = true;
      away = true;
      if (how === 'ended') discard();
      $('away').hidden = true;
      const leave = () => { discard(); leaveRoom(); };
      const invite = ['Invite a friend', () => { discard(); sessionStorage.setItem(NEXT, '1'); leaveRoom(); }];
      if (how === 'saved') {
        ask('Your friend has saved the game to continue later.', [
          ['Play later', () => leaveRoom()],        // keeps the game, so both can resume it
          invite
        ]);
      } else {
        ask('Your friend has ended the game.', [
          ['Quit game', () => {                     // back to a new game against the computer on Medium
            discard();
            localStorage.removeItem(LOCAL);
            leaveRoom();
          }],
          invite
        ]);
      }
    }, e => console.warn('Stop notice not available:', e));
  }

  /* only an invite link connects by itself, and only once */
  const params = new URLSearchParams(location.search);
  const invite = params.get('join');
  if (invite || params.has('room')) history.replaceState(null, '', location.pathname);   // also clears old links
  if (invite && /^[a-z0-9]{8}$/.test(invite)) start(invite, false);
  const active = sessionStorage.getItem(ACTIVE);
  const rejoin = !invite && !sessionStorage.getItem(NEXT) && active && active === localStorage.getItem(SAVED);
  if (rejoin) start(active, false);          // the page was refreshed during an online game
  else if (!invite && !sessionStorage.getItem(NEXT)) restoreLocal();

  if (sessionStorage.getItem(NEXT)) {       // "Invite a friend" after the other player stopped
    sessionStorage.removeItem(NEXT);
    start(newLink(), true);
  }
})();
