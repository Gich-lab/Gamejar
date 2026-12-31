/* Online two-player Draughts. Load LAST, after firebase-chat.js.
   Each turn is 28 characters: from, to, captured squares (2 digits each), padded with x.
   An ignored capture (huff) is: from, to, h, removed square. */
(() => {
  const CONFIG = {
    apiKey: 'AIzaSyDbjU4F7cz9mBnW578rW7Mg0wmwEAEI6Rg',
    authDomain: 'gich-chess-online.firebaseapp.com',
    databaseURL: 'https://gich-chess-online-default-rtdb.firebaseio.com',
    projectId: 'gich-chess-online',
    appId: '1:635563233147:web:43acfab558510e573ff7de'
  };
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
  const ACTIVE = 'draughts-online-active';   // set while in a game, so a refresh goes straight back
  const leaveRoom = () => { sessionStorage.removeItem(ACTIVE); location.reload(); };
  const SAVED = 'draughts-online-room';
  LV.online = ['2 online players'];   // label for Finished games

  let room = null, on = false, me = 'b', ready = false, broken = false, done = 0, latest = '', fb = null, timers = [], invited = false, resharing = false;
  const PENDING = 'draughts-online-unsent';   // a move the server hasn't confirmed yet

  document.head.insertAdjacentHTML('beforeend', `<style>
    .net{position:fixed;top:0;right:0;bottom:0;left:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.45)}
    .net .rules-card{max-width:330px;text-align:center;overflow-wrap:anywhere;user-select:text;border-radius:32px}
    .net .row{display:flex;gap:8px;justify-content:center;margin-top:14px}
    .net .row button{flex:0 0 calc(50% - 4px);min-width:0;height:40px;margin:0;padding:0 8px 2px;font-size:.95rem;font-weight:600;white-space:nowrap;border-radius:999px}
    .net i{display:inline-block;width:16px;height:16px;margin-right:10px;vertical-align:-3px;border:3px solid var(--line);border-top-color:var(--user);border-radius:50%;animation:netSpin .8s linear infinite}
    @keyframes netSpin{to{transform:rotate(360deg)}}
    #away{margin:6px 0 0;text-align:center;font-size:.82rem;line-height:1.2;color:var(--mute)}
    body.wall #away{color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.9),0 0 8px rgba(0,0,0,.6)}
    /* Stop carries no icon, whatever other stylesheets add */
    html body #undo.online-stop::before,html body #undo.online-stop::after{content:none !important;display:none !important}
    html body #undo.online-stop>*{display:none !important}
    .score-actions.online-stacked{display:inline-grid;grid-auto-flow:row;grid-template-columns:max-content;gap:12px;width:max-content;max-width:100%}
    .score-actions.online-stacked button{width:100%;min-width:0;height:40px;padding:0 20px 2px;font-weight:600;white-space:nowrap;border-radius:999px}
    /* Stop popups: compact card, long buttons */
    body .score-actions.online-stacked{display:grid;grid-auto-flow:row;grid-template-columns:minmax(0,1fr);gap:12px;width:100%;margin:0}
    body .score-actions.online-stacked button{width:100%;height:44px}
  </style>`);
  $('.help').insertAdjacentHTML('afterend', '<p id="away" role="status" hidden>Your friend has left for now.</p>');
  document.body.insertAdjacentHTML('beforeend',
    '<div id="net" class="net" role="dialog" aria-modal="true" aria-label="Online game" hidden><div class="rules-card">' +
    '<div role="status"><i id="netSpin"></i><b id="netText"></b></div><div id="netLink"></div>' +
    '<div class="row" id="netRow"><button type="button" id="netShare">Share link</button><button type="button" id="netClose">Close</button></div></div></div>');

  function popup(text, link, spin) {
    timers.forEach(clearTimeout);
    timers = [];
    $('#net').hidden = !text;
    if (!text) return;
    $('#netText').textContent = text;
    $('#netLink').textContent = link || '';
    $('#netSpin').hidden = !spin;
    $('#netRow').hidden = !!spin;
    $('#netShare').hidden = !link;
    $('#netShare').textContent = 'Share link';
    $('#netShare').onclick = async () => {
      try {
        if (navigator.share) await navigator.share({ title: 'Play draughts with me', url: link });
        else { await navigator.clipboard.writeText(link); $('#netShare').textContent = 'Copied'; }
      } catch (e) {}
    };
  }
  const offlineText = 'Could not join: Check your internet connection';
  $('#netClose').onclick = () => { resharing = false; popup(); };

  /* start downloading Firebase as soon as the level popup opens, before "Online friend" is tapped */
  const loadSDK = () => Promise.all(['app', 'auth', 'database'].map(n => import(SDK + n + '.js')));
  $('#lvlBtn').addEventListener('click', () => { if (navigator.onLine) loadSDK().catch(() => {}); });

  async function connect() {
    if (fb) return fb;
    const [app, auth, db] = await loadSDK();
    const a = app.getApps().length ? app.getApp() : app.initializeApp(CONFIG);
    const uid = (await auth.signInAnonymously(auth.getAuth(a))).user.uid;
    const base = db.getDatabase(a);
    return fb = { uid, at: p => db.ref(base, 'draughts/' + room + '/' + p), get: db.get, set: db.set, onValue: db.onValue,
      onDisconnect: db.onDisconnect, connected: () => db.ref(base, '.info/connected') };
  }

  const two = n => String(n).padStart(2, '0');
  const encode = m => (m.huff != null
    ? two(m.from) + two(m.to) + 'h' + two(m.huff)
    : [m.from, m.to, ...m.caps].map(two).join('')).padEnd(28, 'x');

  /* rebuild an ignored-capture move and check it follows the rule; undefined if it doesn't */
  function huffMove(code) {
    const from = +code.slice(0, 2), to = +code.slice(2, 4), p = board[from];
    const caps = legal(board, turn).filter(m => m.caps.length);
    if (!caps.length || !p || p.c !== turn || to > 63 || board[to]) return;
    const dr = (to >> 3) - (from >> 3), dc = (to & 7) - (from & 7);
    if (Math.abs(dc) !== 1 || !dirsOf(p).some(d => d[0] === dr && d[1] === dc)) return;
    const best = caps.find(m => m.from === from) || caps.reduce((a, b) => b.caps.length > a.caps.length ? b : a);
    const m = { from, to, caps: [], path: [to], huff: best.from === from ? to : best.from };
    return encode(m) === code ? m : undefined;
  }
  const decode = code => code[4] === 'h' ? huffMove(code) : legal(board, turn).find(m => encode(m) === code);

  /* online clock: kept per game on this device, and held while the friend is away */
  let away = false, held = null, shared = null;
  const savedTime = () => {
    try {
      const t = JSON.parse(localStorage.getItem('draughts-online-time'));
      return t && t.room === room ? t.secs : 0;
    } catch (e) { return 0; }
  };
  const holdClock = () => {
    if (!on) return;
    if (!ready || away) { if (held === null) held = secs; secs = held; }
    else held = null;
    if (shared && ready && !away) shared(secs);
    localStorage.setItem('draughts-online-time', JSON.stringify({ room, secs }));
  };

  /* ---- hooks into the game ---- */
  const local = { play, pos, cellAt, render, top_, newGame, undo, aiTurn, finish, save, updateProgress };

  pos = (el, i) => local.pos(el, on && me === 'o' ? 63 - i : i);
  cellAt = (x, y) => { const i = local.cellAt(x, y); return on && me === 'o' && i >= 0 ? 63 - i : i; };
  undo = () => { if (!on) local.undo(); };
  aiTurn = () => { if (!on) local.aiTurn(); };
  removeEventListener('pagehide', local.save);
  save = () => { if (!on) local.save(); };        // never overwrite the offline game
  addEventListener('pagehide', save);
  updateProgress = no => {
    if (!on) return local.updateProgress(no);
    const b = $('#scoresBtn');                    // online: no progress bar or messages
    b.classList.remove('wide');               // stay compact online
    b.style.setProperty('--p', '0%');
    if (!/^(Messages|New chats)$/.test(b.textContent)) b.textContent = 'Past scores';   // the chat renames it
  };

  play = m => {
    const mine = on && turn === me;
    local.play(m);
    if (!mine) return;
    done++;
    latest += encode(m);
    send(latest);
  };

  const unsent = () => {
    try {
      const p = JSON.parse(localStorage.getItem(PENDING));
      return p && p.room === room ? p.moves : '';
    } catch (e) { return ''; }
  };
  function send(moves) {
    localStorage.setItem(PENDING, JSON.stringify({ room, moves }));
    fb.set(fb.at('moves'), moves).then(() => {
      if (unsent() === moves) localStorage.removeItem(PENDING);
      if (over && !unsent()) localStorage.removeItem(SAVED);
    }).catch(e => {
      console.warn(e);
      localStorage.removeItem(PENDING);
      popup('That move was not accepted. Please reload the page and try again.');
    });
  }

  top_ = () => {
    holdClock();
    local.top_();
    if (!on || over) return;
    const left = Math.ceil((DRAW_PLIES - quiet) / 2);
    $('#info').textContent = !ready ? 'Waiting for friend' :
      note || (turn === me ? 'Your move' : 'Friend’s move') + (left <= 10 ? ' · draw in ' + left : '');
  };

  render = () => {
    local.render();
    if (!on) return;
    $('#lvlBtn').disabled = true;
    $('#erase').textContent = 'Reshare link';
    $('#erase').disabled = false;
    $('#undo').textContent = 'Stop';
    $('#undo').classList.add('online-stop');
    $('#undo').disabled = over;
    $('#lvlBtn').textContent = 'Online';
    $('#lbY').textContent = me === 'b' ? 'You' : 'Friend';
    $('#lbC').textContent = me === 'o' ? 'You' : 'Friend';
  };

  finish = winner => {
    if (!on) return local.finish(winner);
    const draw = winner === null, won = winner === me, party = window.launchConfetti;
    if (!won) window.launchConfetti = () => {};
    local.finish(winner);
    window.launchConfetti = party;
    if (!draw) {
      $('#winTitle').textContent = won ? 'You win! 👌🏽' : 'Your friend wins';
      $('#wintxt').textContent = 'Game finished in ' + fmt(secs) + '.';
    }
    const list = getScores();
    //if (list[0]) { list[0].res = draw ? 'Draw' : won ? 'Won' : 'Lost'; localStorage.setItem(SKEY, JSON.stringify(list)); }
    if (list[0]) {list[0].res = draw ? 'Draw' : won ? 'Won' : 'Lost'; list[0].lvl = 'online'; localStorage.setItem(SKEY, JSON.stringify(list));} 
    if (!unsent()) localStorage.removeItem(SAVED);
  };

  newGame = () => {
    if (on) {
      sessionStorage.removeItem(ACTIVE);
      lvl = 'medium';                             // online play uses 'two'; don't carry it over
    }
    if (on && !updateReady) {                     // leave, but keep the game so it can be resumed
      leaveRoom();
    } else local.newGame();
  };

  const localAsk = askConfirm;
  askConfirm = (title, msg, yesText, cb) => localAsk(title,
    on && yesText === 'New game' ? 'Your online game stays saved. Return to it with Resume online game.' : msg,
    yesText, cb);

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
      if (t > secs) { secs = t; if (held !== null) held = t; top_(); }
    }, e => console.warn('Clock sync not available:', e));
    const mine = f.at('here/' + (me === 'b' ? 'w' : 'b'));      // w = host, b = friend
    const warn = e => console.warn('Presence not available:', e);
    f.onValue(f.connected(), s => {
      if (s.val()) f.onDisconnect(mine).set(false)
        .then(() => f.set(mine, false))
        .then(() => f.set(mine, true)).catch(warn);
    });
    f.onValue(f.at('here/' + (me === 'b' ? 'b' : 'w')), s => {
      away = s.val() === false;
      top_();
      $('#away').hidden = !away;
      if (resharing && s.val() === true) {
        resharing = false;
        flash('Your friend is back! The game is on! 🏁');
      }
    }, warn);
  }

  const localReset = $('#erase').onclick;
  $('#erase').onclick = e => {
    if (!on) return localReset(e);
    const code = localStorage.getItem(SAVED);
    if (!code || !/^[a-z0-9]{8}$/.test(code)) return popup('Saved room details are no longer available.');
    resharing = ready;                   // "friend is back" only if they had already joined
    popup('Reshare this link with your friend:', location.origin + location.pathname + '?join=' + code);
  };

  const flash = text => {                // message that closes by itself
    popup(text);
    $('#netRow').hidden = true;
    timers = [setTimeout(() => popup(), 2000)];
  };

  /* block touches when it is not this player's turn */
  $('.sudoku-frame').addEventListener('pointerdown', e => {
    if (on && (!ready || broken || turn !== me)) e.stopPropagation();
  }, true);

  function receive(text) {
    const mine = unsent();               // resend a move lost by closing or reloading
    if (mine && mine.length === text.length + 28 && mine.startsWith(text)) {
      send(mine);
      text = mine;
    }
    const all = text.match(/.{28}/g) || [];
    if (broken || over || all.length <= done) return;
    if (busy) return setTimeout(receive, 350, text);
    while (done < all.length && !over) {
      const m = decode(all[done]);
      if (!m) {
        broken = true;
        return popup('The other phone sent an illegal move. Please start a new game.');
      }
      latest += all[done];
      done++;
      if (done === all.length) return local.play(m);     // newest move: animate it
      hist.push({ b: clone(board), t: turn, q: quiet }); // older moves: catch up quietly
      quiet = m.caps.length || m.huff != null ? 0 : quiet + 1;
      apply(board, m);
      turn = opp(turn);
      render();
    }
  }

  async function start(code, creating) {
    room = code;
    popup(creating ? 'Creating your game link…' : 'Joining the game…', '', true);
    timers = [setTimeout(() => popup(offlineText), 20000)];
    try {
      const f = await connect();
      let host = creating ? null : (await f.get(f.at('white'))).val();     // "white" = the player who moves first
      if (!host) {
        if (!creating) throw new Error('missing');
        await f.set(f.at('white'), f.uid);
        host = f.uid;
      }
      if (host !== f.uid) {
        me = 'o';
        if ((await f.get(f.at('black'))).val() !== f.uid) await f.set(f.at('black'), f.uid);   // fails if taken
      }
      on = true;
      lvl = 'two';
      initBoard(); hist = []; over = false; secs = savedTime();
      clearTimeout(winTimer); $('#win').hidden = true;
      if (me === 'o') [...sqs].reverse().forEach(s => boardEl.appendChild(s));
      startTimer();
      localStorage.setItem(SAVED, code);
      sessionStorage.setItem(ACTIVE, code);
      window.FirebaseChat?.start(code, { path: 'draughts' });
      render();

      const failed = e => { console.warn(e); popup('The connection to the game was lost. Please try again.'); };
      f.onValue(f.at('black'), s => {
        ready = s.exists();
        if (me === 'b' && !ready) {
          if (creating) {
            invited = true;
            popup('Send this link to your friend:', location.origin + location.pathname + '?join=' + code);
          } else popup('Game resumed. Waiting for your friend to return.');
        } else if (invited) {                // the friend has just joined
          invited = false;
          flash('Your friend has accepted the challenge! The game is on! 🏁');
        } else popup();
        render();
      }, failed);
      f.onValue(f.at('moves'), s => receive(s.val() || ''), failed);
      watchPresence(f);
      watchStop(f);
    } catch (e) {
      console.warn('Join failed:', e);
      const offline = !navigator.onLine || /network|offline|unavailable|timed?.?out|disconnected|failed to fetch|load failed/i.test(String(e.code || e.message));
      room = null;
      if (!offline) localStorage.removeItem(SAVED);      // keep the game if it was only the connection
      popup(offline ? offlineText : 'Could not join: Please try again or ask for a new link');
    }
  }

  /* difficulty popup: resume the saved game, or start a new link */
  const newLink = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');
  const addButton = (text, onclick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.onclick = () => { showLevels(false); if (!on) onclick(); };
    $('#levels .lvl-list').append(b);
    return b;
  };
  const friendBtn = addButton('Online friend', () => {
    const saved = localStorage.getItem(SAVED);
    if (saved) return start(saved, false);
    start(newLink(), true);
  });
  const freshBtn = addButton('New online game', () => start(newLink(), true));
  const labels = () => {
    const saved = !!localStorage.getItem(SAVED);
    friendBtn.textContent = saved ? 'Resume online game' : 'Online friend';
    freshBtn.hidden = !saved;
  };
  $('#lvlBtn').addEventListener('click', labels);
  labels();

  /* ---- Stop: leave an online game, saving it or not ---- */
  const NEXT = 'draughts-invite-next';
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
      wrap.querySelector('.online-stacked').append(b);
    }
    if (canCancel) wrap.querySelector('.score-actions').classList.add('yes-no'); 
    if (canCancel) wrap.onclick = e => { if (e.target === wrap) wrap.remove(); };
    document.body.append(wrap);
  }
  const discard = () => [SAVED, 'draughts-online-time', PENDING].forEach(k => localStorage.removeItem(k));

  async function stopOnline(save) {
    broken = true;                                   // no more moves from this screen
    if (!save) discard();
    const told = fb.set(fb.at('stop/' + (me === 'b' ? 'w' : 'b')), save ? 'saved' : 'ended').catch(e => console.warn(e));
    await Promise.race([told, new Promise(done => setTimeout(done, 2000))]);
    leaveRoom();
  }

  const localStopClick = $('#undo').onclick;
  $('#undo').onclick = e => {
    if (!on) return localStopClick(e);
    ask('Would you prefer to save the game and continue with it later?',
      [['Yes', () => stopOnline(true)], ['No', () => stopOnline(false)]], true);
  };

  function watchStop(f) {
    f.set(f.at('stop/' + (me === 'b' ? 'w' : 'b')), null).catch(() => {});      // I'm back
    let told = false, first = true;
    f.onValue(f.at('stop/' + (me === 'b' ? 'b' : 'w')), s => {
      const how = s.val();
      const earlier = first;            // saved before we opened the game: just wait
      first = false;
      if (!how || told || over || (earlier && how === 'saved')) return;
      told = true;
      broken = true;
      away = true;
      if (how === 'ended') discard();
      $('#away').hidden = true;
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
            localStorage.removeItem('draughts-save-v1');
            leaveRoom();
          }],
          invite
        ]);
      }
    }, e => console.warn('Stop notice not available:', e));
  }

  /* Medium is the default: an untouched Two players board goes back to it */
  if (lvl === 'two' && !hist.length) {
    lvl = 'medium';
    local.newGame();
  }

  const invite = new URLSearchParams(location.search).get('join');
  if (invite) history.replaceState(null, '', location.pathname);
  if (/^[a-z0-9]{8}$/.test(invite || '')) start(invite, false);
  const active = sessionStorage.getItem(ACTIVE);
  const rejoin = !invite && !sessionStorage.getItem(NEXT) && active && active === localStorage.getItem(SAVED);
  if (rejoin) start(active, false);          // the page was refreshed during an online game
  if (sessionStorage.getItem(NEXT)) {       // "Invite a friend" after the other player stopped
    sessionStorage.removeItem(NEXT);
    start(newLink(), true);
  }
})();
