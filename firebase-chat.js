/* In-game chat for Chess and Draughts.
   After a player joins a room:  FirebaseChat.start(roomCode)
   Optional:                     FirebaseChat.start(roomCode, { path: 'games', config: {...} })
   Messages live at <path>/<room>/chat
   Ticks use      <path>/<room>/receipts/<uid> = { got, seen } */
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

  let room = '', uid = '', db, list, off, offReceipts, mineReceipt, bypass = false, messages = [], unread = false;
  let friend = { got: 0, seen: 0 }, published = '';
  const pending = new Set();        // messages the server has not confirmed yet

  document.head.insertAdjacentHTML('beforeend', `<style>
    html body .chat-new { animation: chatGlow 1.6s ease-in-out infinite !important; border-color: #22c55e !important }
    @keyframes chatGlow {
      0%, 100% { box-shadow: inset 0 0 6px 1px #22c55e }
      50% { box-shadow: inset 0 0 16px 6px #22c55e }
    }
    @media (prefers-reduced-motion: reduce) { html body .chat-new { animation: none !important; box-shadow: inset 0 0 12px 4px #22c55e !important } }
    #chat { position: fixed; top: 0; left: 0; width: 100%; height: 100%; z-index: 25; display: flex;
      align-items: center; justify-content: center; padding: 12px 28px; box-sizing: border-box; background: rgba(0,0,0,.45) }
    #chat[hidden] { display: none }
    #chat .card { position: relative; display: flex; flex-direction: column; gap: 10px; width: 100%; max-width: 330px; height: 430px; max-height: 100%;
      box-sizing: border-box; padding: 14px; border-radius: 28px; background: var(--panel, #fff); color: var(--ink, #17243a) }
    #chat h2 { margin: 0; padding: 0 34px; font-size: 1.1rem; text-align: center }
    #chat #chatClose { position: absolute; top: 9px; right: 10px; width: 30px; height: 30px; min-width: 0; margin: 0; padding: 0;
      border-radius: 50%; font-size: .95rem; line-height: 1 }
    #chatList { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y;
      display: flex; flex-direction: column; gap: 6px }
    #chatList p { margin: 0; max-width: 80%; align-self: flex-start; padding: 7px 12px; border-radius: 16px;
      background: rgba(128,128,128,.22); overflow-wrap: anywhere; white-space: pre-wrap; user-select: text }
    #chatList p.mine { align-self: flex-end; background: #15803d; color: #fff }
    #chatList .tick { display: inline-block; margin-left: 8px; vertical-align: -1px; color: rgba(255,255,255,.65) }
    #chatList .tick svg { display: block; height: 12px; width: auto; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round }
    #chatList .tick.blue { color: #7dd3fc }
    /* pointed corner, on the first bubble of each run */
    #chatList { padding: 0 9px }
    #chatList p { position: relative; flex: none; cursor: pointer }
    #chatList p.first { border-top-left-radius: 0 }
    #chatList p.first::before { content: ""; position: absolute; top: 0; right: 100%; border-top: 10px solid rgba(128,128,128,.22); border-left: 9px solid transparent }
    #chatList p.mine.first { border-top-left-radius: 16px; border-top-right-radius: 0 }
    #chatList p.mine.first::before { right: auto; left: 100%; border-top-color: #15803d; border-left: 0; border-right: 9px solid transparent }
    /* replies and emojis */
    #chatList .quote { display: block; margin-bottom: 4px; padding: 3px 8px; border-left: 3px solid #22c55e; border-radius: 6px; background: rgba(0,0,0,.18); font-size: .8rem; opacity: .85; max-height: 2.8em; overflow: hidden }
    #chatReply { display: flex; align-items: center; gap: 8px; font-size: .8rem; border-left: 3px solid #22c55e; padding-left: 8px }
    #chatReply[hidden], #chatEmojis[hidden] { display: none }
    #chatReply span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
    #chat #chatReply button { padding: 2px 8px }
    #chatEmojis { display: grid; grid-template-columns: repeat(8, 1fr) }
    #chat #chatEmojis button { padding: 4px 0; font-size: 1.35rem; border: 0; background: none; box-shadow: none }
    #chat #chatEmojiBtn { padding: 0 6px; font-size: 1.25rem; border: 0; background: none; box-shadow: none }
    #chatNote { margin: 0; font-size: .8rem; text-align: center }
    #chat .row { display: flex; gap: 8px }
    #chatInput { flex: 1; min-width: 0; font: 16px system-ui, sans-serif; padding: 9px 14px; border-radius: 999px;
      border: 1.5px solid #888; background: #fff; color: #111 }
    #chat button { font: 600 .9rem system-ui, sans-serif; padding: 8px 14px; border-radius: 999px; cursor: pointer }
    #chat .foot { justify-content: center }
    #chat .foot button { min-width: 140px; height: 32px !important; margin: 0; padding: 0 12px !important; font-size: .8rem; white-space: nowrap }
    #chat .card:has(#chatInput:focus) .foot { display: none }
  </style>`);

  document.body.insertAdjacentHTML('beforeend',
    '<div id="chat" role="dialog" aria-modal="true" aria-label="Chat" hidden><div class="card">' +
    '<h2>Chat with your friend</h2><button type="button" id="chatClose" aria-label="Close chat">✕</button>' +
    '<div id="chatList" aria-live="polite"></div><p id="chatNote" role="status"></p>' +
    '<div id="chatReply" hidden><span></span><button type="button" aria-label="Cancel reply">✕</button></div>' +
    '<div id="chatEmojis" hidden></div>' +
    '<div class="row"><button type="button" id="chatEmojiBtn" aria-label="Emojis">😊</button><input id="chatInput" maxlength="300" placeholder="Type a message" autocomplete="off" enterkeyhint="send" aria-label="Message">' +
    '<button type="button" id="chatSend">Send</button></div>' +
    '<div class="row foot"><button type="button" id="chatScores">Past scores</button></div></div></div>');

  const $c = id => document.getElementById(id);
  const box = $c('chat'), input = $c('chatInput'), view = $c('chatList');
  const seenKey = () => 'chat-seen-' + room;
  const seen = () => { try { return +localStorage.getItem(seenKey()) || 0; } catch (e) { return 0; } };
  const glow = on => document.querySelectorAll(BTN).forEach(b => {
    b.classList.toggle('chat-new', on);
    b.title = on ? 'New message' : '';
  });

  /* online, the button reads "Messages", or "New chats" while something is unread */
  const relabel = () => document.querySelectorAll(BTN).forEach(b => {
    if (room) {
      const want = unread ? 'New chats' : 'Messages';
      if (b.textContent === want) return;      // stops the observer looping
      if (b.textContent !== 'Messages' && b.textContent !== 'New chats') b.dataset.label = b.textContent;
      b.textContent = want;
    } else if (b.dataset.label) {
      b.textContent = b.dataset.label;
      delete b.dataset.label;
    }
  });
  const watcher = new MutationObserver(relabel);
  document.querySelectorAll(BTN).forEach(b => watcher.observe(b, { childList: true, characterData: true, subtree: true }));

  /* clock = sending, ✓ = sent, ✓✓ = friend's game has it, blue ✓✓ = friend opened the chat */
  function tick(m) {
    const s = document.createElement('span');
    const state = pending.has(m.key) ? 'Sending' : m.at <= friend.seen ? 'Seen'
      : m.at <= friend.got ? 'Delivered' : 'Sent';
    s.className = 'tick' + (state === 'Seen' ? ' blue' : '');
    if (state === 'Sending') s.textContent = '🕓';
    else s.innerHTML = state === 'Sent'
      ? '<svg viewBox="0 0 15 12"><path d="M1 6.5 5 10.5 14 1"/></svg>'
      : '<svg viewBox="0 0 20 12"><path d="M1 6.5 5 10.5 14 1"/><path d="M7.5 8 10 10.5 19 1"/></svg>';
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', state);
    return s;
  }

  /* tell the friend what has arrived here, and what has been looked at */
  function publish(got) {
    const value = { got, seen: seen() };
    const text = JSON.stringify(value);
    if (!mineReceipt || !got || text === published) return;
    published = text;
    db.set(mineReceipt, value).catch(e => {
      published = '';
      console.warn('Receipt not saved:', e);
    });
  }

  function render() {
    view.replaceChildren(...messages.map((m, i) => {
      const p = document.createElement('p');
      p.className = [m.u === uid && 'mine', (!i || messages[i - 1].u !== m.u) && 'first'].filter(Boolean).join(' ');
      if (m.r) {
        const q = document.createElement('span');
        q.className = 'quote';
        q.textContent = messages.find(x => x.key === m.r)?.t || 'Earlier message';
        p.append(q);
      }
      p.append(m.t);
      if (m.u === uid) p.append(tick(m));
      p.onclick = () => { if (!String(getSelection())) replyTo(m); };
      return p;
    }));
    if (!messages.length) view.textContent = 'No messages yet. Say hello.';
    const theirs = messages.filter(m => m.u !== uid);
    const newest = theirs.length ? theirs[theirs.length - 1].at : 0;
    if (!box.hidden) {
      view.scrollTop = view.scrollHeight;
      if (!document.hidden) {
        try { localStorage.setItem(seenKey(), Math.max(seen(), newest)); } catch (e) {}
      }
    }
    unread = box.hidden && newest > seen();
    glow(unread);
    relabel();
    publish(newest);
  }
  document.addEventListener('visibilitychange', () => { if (room && !document.hidden) render(); });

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

  /* tap a message to reply to it */
  let reply = '';
  function replyTo(m) {
    reply = m ? m.key : '';
    $c('chatReply').hidden = !m;
    $c('chatReply').querySelector('span').textContent = m ? m.t : '';
    if (m) input.focus();
  }
  const keepKeyboard = el => el.addEventListener('mousedown', e => e.preventDefault());
  $c('chatReply').querySelector('button').onclick = () => replyTo();
  for (const emoji of ['😀', '😂', '😉', '😍', '😎', '🤔', '😅', '😭', '😡', '👍🏽', '👏🏽', '🙏🏽', '🔥', '🎉', '♟️', '❤️']) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = emoji;
    b.onclick = () => {
      if (input.value.length + emoji.length > input.maxLength) return;
      input.setRangeText(emoji, input.selectionStart, input.selectionEnd, 'end');
    };
    keepKeyboard(b);
    $c('chatEmojis').append(b);
  }
  keepKeyboard($c('chatEmojiBtn'));
  $c('chatEmojiBtn').onclick = () => { $c('chatEmojis').hidden = !$c('chatEmojis').hidden; };

  /* nothing behind the popup may scroll */
  const lock = on => {
    document.documentElement.style.overflow = document.body.style.overflow = on ? 'hidden' : '';
  };
  const block = e => {
    if (!view.contains(e.target) || view.scrollHeight <= view.clientHeight) e.preventDefault();
    e.stopPropagation();
  };
  box.addEventListener('touchmove', block, { passive: false });
  box.addEventListener('wheel', block, { passive: false });

  function open() {
    lock(true);
    box.hidden = false;
    fit();
    render();
    input.focus();               // must happen during the tap to raise the keyboard
  }
  const close = () => { box.hidden = true; input.blur(); lock(false); $c('chatEmojis').hidden = true; replyTo(); };

  async function send() {
    const text = input.value.trim();
    if (!text) return;
    if (!list) { $c('chatNote').textContent = 'Still connecting. Try again in a moment.'; return; }
    input.value = '';
    $c('chatNote').textContent = '';
    input.focus();
    const msg = db.push(list);
    pending.add(msg.key);
    const value = { u: uid, t: text, at: db.serverTimestamp() };
    if (reply) value.r = reply;
    replyTo();
    $c('chatEmojis').hidden = true;
    try {
      await db.set(msg, value);
      pending.delete(msg.key);
      render();
    } catch (e) {
      pending.delete(msg.key);
      console.warn('Chat send failed:', e);
      input.value = input.value || text;
      $c('chatNote').textContent = 'Message not sent. Please try again.';
    }
  }

  $c('chatSend').addEventListener('pointerdown', e => e.preventDefault());   // keeps the keyboard up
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
      const base = data.getDatabase(a), path = (opts.path || 'games') + '/' + code;
      list = data.ref(base, path + '/chat');
      mineReceipt = data.ref(base, path + '/receipts/' + uid);
      offReceipts = data.onValue(data.ref(base, path + '/receipts'), s => {
        const other = Object.entries(s.val() || {}).find(([id]) => id !== uid);
        friend = other ? other[1] : { got: 0, seen: 0 };
        render();
      }, e => console.warn('Receipts unavailable:', e));
      off = data.onValue(data.query(list, data.limitToLast(50)), s => {
        messages = Object.entries(s.val() || {}).map(([key, m]) => ({ ...m, key }));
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
    if (offReceipts) offReceipts();
    off = offReceipts = list = mineReceipt = null;
    friend = { got: 0, seen: 0 };
    published = '';
    pending.clear();
    unread = false;
    room = '';
    relabel();
    messages = [];
    if (!box.hidden) close();
    glow(false);
  }

  window.FirebaseChat = { start, stop };
})();
