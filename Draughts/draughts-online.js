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
  const SAVED = 'draughts-online-room';

  let room = null, on = false, me = 'b', ready = false, broken = false, done = 0, latest = '', fb = null, timers = [], invited = false;

  document.head.insertAdjacentHTML('beforeend', `<style>
    .net{position:fixed;top:0;right:0;bottom:0;left:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.45)}
    .net .rules-card{max-width:330px;text-align:center;overflow-wrap:anywhere;user-select:text;border-radius:32px}
    .net .row{display:flex;gap:8px;justify-content:center;margin-top:14px}
    .net .row button{flex:0 0 calc(50% - 4px);min-width:0;height:40px;margin:0;padding:0 8px 2px;font-size:.95rem;font-weight:600;white-space:nowrap;border-radius:999px}
    .net i{display:inline-block;width:16px;height:16px;margin-right:10px;vertical-align:-3px;border:3px solid var(--line);border-top-color:var(--user);border-radius:50%;animation:netSpin .8s linear infinite}
    @keyframes netSpin{to{transform:rotate(360deg)}}
  </style>`);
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
  $('#netClose').onclick = () => popup();

  async function connect() {
    if (fb) return fb;
    const [app, auth, db] = await Promise.all(['app', 'auth', 'database'].map(n => import(SDK + n + '.js')));
    const a = app.getApps().length ? app.getApp() : app.initializeApp(CONFIG);
    const uid = (await auth.signInAnonymously(auth.getAuth(a))).user.uid;
    const base = db.getDatabase(a);
    return fb = { uid, at: p => db.ref(base, 'draughts/' + room + '/' + p), get: db.get, set: db.set, onValue: db.onValue };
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
    b.classList.add('wide');
    b.style.setProperty('--p', '0%');
    if (b.textContent !== 'Messages') b.textContent = 'Past scores';   // the chat renames it
  };

  play = m => {
    const mine = on && turn === me;
    local.play(m);
    if (!mine) return;
    done++;
    latest += encode(m);
    fb.set(fb.at('moves'), latest).catch(() => popup('That move could not be sent. Check your connection.'));
  };

  top_ = () => {
    local.top_();
    if (!on || over) return;
    const left = Math.ceil((DRAW_PLIES - quiet) / 2);
    $('#info').textContent = !ready ? 'Waiting for friend' :
      note || (turn === me ? 'Your move' : 'Friend’s move') + (left <= 10 ? ' · draw in ' + left : '');
  };

  render = () => {
    local.render();
    if (!on) return;
    $('#undo').disabled = $('#erase').disabled = $('#lvlBtn').disabled = true;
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
    if (list[0]) { list[0].res = draw ? 'Draw' : won ? 'Won' : 'Lost'; localStorage.setItem(SKEY, JSON.stringify(list)); }
    localStorage.removeItem(SAVED);
  };

  newGame = () => {
    if (on && !updateReady) {                     // leave the online game
      localStorage.removeItem(SAVED);
      location.reload();
    } else local.newGame();
  };

  /* block touches when it is not this player's turn */
  $('.sudoku-frame').addEventListener('pointerdown', e => {
    if (on && (!ready || broken || turn !== me)) e.stopPropagation();
  }, true);

  function receive(text) {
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
      let host = (await f.get(f.at('white'))).val();     // "white" = the player who moves first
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
      initBoard(); hist = []; over = false; secs = 0;
      clearTimeout(winTimer); $('#win').hidden = true;
      if (me === 'o') [...sqs].reverse().forEach(s => boardEl.appendChild(s));
      startTimer();
      localStorage.setItem(SAVED, code);
      window.FirebaseChat?.start(code, { path: 'draughts' });
      render();

      const failed = e => { console.warn(e); popup('The connection to the game was lost. Please try again.'); };
      f.onValue(f.at('black'), s => {
        ready = s.exists();
        if (me === 'b' && !ready) {
          invited = true;
          popup('Send this link to your friend:', location.origin + location.pathname + '?join=' + code);
        } else if (invited) {                // the friend has just joined
          invited = false;
          popup('Your friend has accepted the challenge! The game is on! 🏁');
          $('#netRow').hidden = true;
          timers = [setTimeout(() => popup(), 2000)];
        } else popup();
        render();
      }, failed);
      f.onValue(f.at('moves'), s => receive(s.val() || ''), failed);
    } catch (e) {
      console.warn('Join failed:', e);
      const offline = !navigator.onLine || /network|offline|unavailable|timed?.?out|disconnected|failed to fetch|load failed/i.test(String(e.code || e.message));
      room = null;
      if (!offline) localStorage.removeItem(SAVED);      // keep the game if it was only the connection
      popup(offline ? offlineText : 'Could not join: Please try again or ask for a new link');
    }
  }

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Online friend';
  btn.onclick = () => {
    showLevels(false);
    if (on) return;
    const saved = localStorage.getItem(SAVED);
    if (saved) return start(saved, false);
    start(Array.from(crypto.getRandomValues(new Uint8Array(8)), n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join(''), true);
  };
  $('#levels .lvl-list').append(btn);

  const invite = new URLSearchParams(location.search).get('join');
  if (invite) history.replaceState(null, '', location.pathname);
  if (/^[a-z0-9]{8}$/.test(invite || '')) start(invite, false);
})();
