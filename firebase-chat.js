/* In-game chat for Chess and Draughts.
   After a player joins a room:  FirebaseChat.start(roomCode)
   Optional:                     FirebaseChat.start(roomCode, { path: 'games', config: {...} })
   Messages live at <path>/<room>/chat */
(() => {
  const CONFIG = {
    apiKey: 'AIzaSyDbjU4F7cz9mBnW578rW7Mg0wmwEAEI6Rg',
    authDomain: 'gich-chess-online.firebaseapp.com',
    databaseURL: 'https://gich-chess-online-default-rtdb.firebaseio.com',
    projectId: 'gich-chess-online',
    appId: '1:635563233147:web:43acfab558510e573ff7de'
  };
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
  const BTN = '#scoresBtn, #pastScores';

  //let room = '', uid = '', db, list, off, bypass = false, messages = [];
  let room = '', uid = '', db, list, off, bypass = false, messages = [], unread = false;

  document.head.insertAdjacentHTML('beforeend', `<style>
    html body .chat-new { animation: chatGlow 1.6s ease-in-out infinite !important; border-color: #22c55e !important }
    @keyframes chatGlow {
      0%, 100% { box-shadow: 0 0 4px 1px #22c55e }
      50% { box-shadow: 0 0 12px 5px #22c55e }
    }
    @media (prefers-reduced-motion: reduce) { html body .chat-new { animation: none !important; box-shadow: 0 0 10px 4px #22c55e !important } }
    #chat { position: fixed; top: 0; left: 0; width: 100%; height: 100%; z-index: 25; display: flex;
      align-items: center; justify-content: center; padding: 12px 28px; box-sizing: border-box; background: rgba(0,0,0,.45) }
    #chat[hidden] { display: none }
    #chat .card { display: flex; flex-direction: column; gap: 10px; width: 100%; max-width: 330px; height: 430px; max-height: 100%;
      box-sizing: border-box; padding: 14px; border-radius: 28px; background: var(--panel, #fff); color: var(--ink, #17243a) }
    #chat h2 { margin: 0; font-size: 1.1rem; text-align: center }
    #chatList { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y;
      display: flex; flex-direction: column; gap: 6px }
    #chatList p { margin: 0; max-width: 80%; align-self: flex-start; padding: 7px 12px; border-radius: 16px;
      background: rgba(128,128,128,.22); overflow-wrap: anywhere; white-space: pre-wrap; user-select: text }
    #chatList p.mine { align-self: flex-end; background: #15803d; color: #fff }
    #chatNote { margin: 0; font-size: .8rem; text-align: center }
    #chat .row { display: flex; gap: 8px }
    #chatInput { flex: 1; min-width: 0; font: 16px system-ui, sans-serif; padding: 9px 14px; border-radius: 999px;
      border: 1.5px solid #888; background: #fff; color: #111 }
    #chat button { font: 600 .9rem system-ui, sans-serif; padding: 8px 14px; border-radius: 999px; cursor: pointer }
    #chat .foot { padding: 0 20px }
    #chat .foot button { flex: 1 1 0; min-width: 0; height: 32px !important; margin: 0; padding: 0 8px !important; font-size: .8rem; white-space: nowrap }
  </style>`);

  document.body.insertAdjacentHTML('beforeend',
    '<div id="chat" role="dialog" aria-modal="true" aria-label="Chat" hidden><div class="card">' +
    '<h2>Chat with your friend</h2><div id="chatList" aria-live="polite"></div><p id="chatNote" role="status"></p>' +
    '<div class="row"><input id="chatInput" maxlength="300" placeholder="Type a message" autocomplete="off" enterkeyhint="send" aria-label="Message">' +
    '<button type="button" id="chatSend">Send</button></div>' +
    '<div class="row foot"><button type="button" id="chatScores">Past scores</button>' +
    '<button type="button" id="chatClose">Close</button></div></div></div>');

  const $c = id => document.getElementById(id);
  const box = $c('chat'), input = $c('chatInput'), view = $c('chatList');
  const seenKey = () => 'chat-seen-' + room;
  const seen = () => { try { return +localStorage.getItem(seenKey()) || 0; } catch (e) { return 0; } };
  const glow = on => document.querySelectorAll(BTN).forEach(b => {
    b.classList.toggle('chat-new', on);
    b.title = on ? 'New message' : '';
  });

  /* in Online mode the button reads "Messages", even if the game rewrites it */
  const relabel = () => document.querySelectorAll(BTN).forEach(b => {
    if (room) {
      if (b.textContent !== 'Messages') { b.dataset.label = b.textContent; b.textContent = 'Messages'; }
    } else if (b.dataset.label) {
      b.textContent = b.dataset.label;
      delete b.dataset.label;
    }
  });

  /* in Online mode the button reads "Messages", even if the game rewrites it */
  /*const relabel = () => document.querySelectorAll(BTN).forEach(b => {
   if (room) {
     if (!b.dataset.label) b.dataset.label = b.textContent;
     b.textContent = unread ? 'New chats' : 'Messages';
   } else if (b.dataset.label) {
     b.textContent = b.dataset.label;
     delete b.dataset.label;
   }
  }); */
  const watcher = new MutationObserver(relabel);
  document.querySelectorAll(BTN).forEach(b => watcher.observe(b, { childList: true, characterData: true, subtree: true }));

  function render() {
    view.replaceChildren(...messages.map(m => {
      const p = document.createElement('p');
      p.textContent = m.t;
      if (m.u === uid) p.className = 'mine';
      return p;
    }));
    if (!messages.length) view.textContent = 'No messages yet. Say hello.';
    const theirs = messages.filter(m => m.u !== uid);
    const newest = theirs.length ? theirs[theirs.length - 1].at : 0;
    if (!box.hidden) {
      view.scrollTop = view.scrollHeight;
      try { localStorage.setItem(seenKey(), Math.max(seen(), newest)); } catch (e) {}
    }
    //glow(box.hidden && newest > seen());
    unread = box.hidden && newest > seen();
    glow(unread);
    relabel();
  }

  /* keep the box above the phone keyboard */
  function fit() {
    const v = window.visualViewport;
    if (!v) return;
    box.style.height = v.height + 'px';
    box.style.top = v.offsetTop + 'px';
    view.scrollTop = view.scrollHeight;
  }
  if (window.visualViewport) {
    visualViewport.addEventListener('resize', fit);
    visualViewport.addEventListener('scroll', fit);
  }

  function open() {
    box.hidden = false;
    fit();
    render();
    input.focus();               // must happen during the tap to raise the keyboard
  }
  const close = () => { box.hidden = true; input.blur(); };

  async function send() {
    const text = input.value.trim();
    if (!text) return;
    if (!list) { $c('chatNote').textContent = 'Still connecting. Try again in a moment.'; return; }
    input.value = '';
    $c('chatNote').textContent = '';
    input.focus();
    try {
      await db.set(db.push(list), { u: uid, t: text, at: db.serverTimestamp() });
    } catch (e) {
      console.warn('Chat send failed:', e);
      input.value = input.value || text;
      $c('chatNote').textContent = 'Message not sent. Please try again.';
    }
  }

  $c('chatSend').onclick = send;
  $c('chatClose').onclick = close;
  $c('chatScores').onclick = () => {
    close();
    const b = document.querySelector(BTN);
    if (b) { bypass = true; b.click(); bypass = false; }
  };
  box.addEventListener('click', e => { if (e.target === box) close(); });
  box.addEventListener('keydown', e => {
    e.stopPropagation();         // typing must not trigger game shortcuts
    if (e.key === 'Enter' && !e.isComposing) send();
    if (e.key === 'Escape') close();
  });

  /* in an online game, the Past scores button opens the chat */
  document.addEventListener('click', e => {
    if (!room || bypass || !e.target.closest(BTN)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    open();
  }, true);

  async function start(code, opts = {}) {
    if (code === room) return;
    stop();
    room = code;
    relabel();
    try {
      const [app, auth, data] = await Promise.all(['app', 'auth', 'database'].map(n => import(SDK + n + '.js')));
      const a = app.getApps().length ? app.getApp() : app.initializeApp(opts.config || CONFIG);
      uid = (await auth.signInAnonymously(auth.getAuth(a))).user.uid;
      if (room !== code) return;
      db = data;
      list = data.ref(data.getDatabase(a), (opts.path || 'games') + '/' + code + '/chat');
      off = data.onValue(data.query(list, data.limitToLast(50)), s => {
        messages = Object.values(s.val() || {});
        render();
      }, e => {
        console.warn('Chat unavailable:', e);
        $c('chatNote').textContent = 'Chat is not available right now.';
      });
    } catch (e) {
      console.warn('Chat unavailable:', e);
      room = '';                 // Past scores works as usual again
      relabel();
    }
  }

  function stop() {
    if (off) off();
    off = list = null;
    room = '';
    relabel();
    messages = [];
    close();
    glow(false);
  }

  window.FirebaseChat = { start, stop };
})();
