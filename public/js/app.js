// Start, Einrichtung, Lobby, Beitreten – und das Zusammenspiel mit dem Spielbildschirm
import { TOKENS, BOT_NAMES, DEFAULT_OPTS, fmt } from './data.js';
import { createGame } from './engine.js';
import { h, $, toast, closeAllModals } from './dom.js';
import { ls, api, serverAvailable, LocalSession, RemoteSession } from './net.js';
import { game } from './game.js';
import { sfx, unlock } from './sfx.js';

const A = { server: false, remote: null, local: null, room: null, you: -1, inGame: false, typing: false, dirty: false, conn: null };
const tokOf = (id) => TOKENS.find((t) => t.id === id) || TOKENS[0];

addEventListener('pointerdown', () => unlock(), { once: false, passive: true });

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id);
  if (id === 'game') requestAnimationFrame(() => game.layout());
}

// ═════════════════════════ Startbildschirm ═════════════════════════

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

function floaters() {
  const em = ['🎩', '🏎️', '🐕', '🏠', '🏨', '💵', '🎲', '🚂', '🔑', '🐧', '🦆', '👢', '🚢', '🐈'];
  return h('div', { class: 'floaters' }, Array.from({ length: 16 }, (_, i) => h('i', {
    style: `--s:${30 + Math.random() * 46}px;--x:${(i / 16) * 100 + Math.random() * 5}%;--d:${16 + Math.random() * 18}s;--dl:${-Math.random() * 30}s;--r:${(Math.random() - 0.5) * 540}deg`,
  }, em[i % em.length])));
}

function renderHome() {
  const el = $('#home'); el.innerHTML = '';
  const saved = ls.get('mogul.local');
  const online = ls.get('mogul.online');
  const hero = h('div', { class: 'hero' },
    h('h1', { class: 'logo' }, [...'MOGUL'].map((c, i) => h('span', { style: `--i:${i}` }, c))),
    h('p', { class: 'tagline' }, 'Kaufen · Bauen · Kassieren'));
  const stack = h('div', { class: 'stack' });
  if (online && A.server) stack.append(h('button', { class: 'btn good', onclick: () => resumeOnline() }, h('span', { class: 'ic' }, '↩️'), `Zurück in Raum ${online.code}`));
  if (saved && saved.state && saved.state.phase !== 'gameover') {
    const st = saved.state;
    stack.append(h('button', { class: 'btn good', onclick: () => resumeLocal(saved.state) }, h('span', { class: 'ic' }, '▶️'), 'Spiel fortsetzen', h('small', {}, `${st.players.filter((p) => !p.out).length} Spieler · Runde ${st.round}`)));
  }
  stack.append(
    h('button', { class: 'btn', onclick: () => renderLocalSetup() }, h('span', { class: 'ic' }, '🎲'), 'Neues Spiel an diesem iPad'),
    h('button', { class: 'btn blue' + (A.server ? '' : ' dim'), onclick: () => A.server ? renderCreate() : toast('Online-Spiel braucht den Mogul-Server (siehe README).', 'err') }, h('span', { class: 'ic' }, '🌐'), 'Online-Raum erstellen'),
    h('button', { class: 'btn ghost' + (A.server ? '' : ' dim'), onclick: () => A.server ? renderJoin() : toast('Online-Spiel braucht den Mogul-Server (siehe README).', 'err') }, h('span', { class: 'ic' }, '🔑'), 'Raum beitreten'));
  hero.append(stack);
  if (!A.server) hero.append(h('div', { class: 'hint-card' }, h('b', {}, 'Offline-Modus: '), 'Spielen am gleichen iPad (mit Computergegnern) geht jederzeit. Für Spiele mit mehreren Geräten läuft Mogul auf einem Server – siehe README.'));
  if (isIOS && !standalone && !ls.get('mogul.hintHidden')) {
    hero.append(h('div', { class: 'hint-card' }, h('b', {}, '📲 Als App installieren: '), 'Tippe in Safari auf ', h('b', {}, 'Teilen ⬆︎'), ' und dann auf ', h('b', {}, '„Zum Home-Bildschirm“'), '. Dann startet Mogul im Vollbild wie eine echte App.',
      h('button', { class: 'btn ghost sm', style: 'margin-top:10px;width:100%', onclick: () => { ls.set('mogul.hintHidden', true); renderHome(); } }, 'Verstanden')));
  }
  el.append(floaters(), hero, h('div', { class: 'ver' }, 'Mogul · ein Brettspiel für 2–6 Spieler'));
  show('home');
}

// ═════════════════════════ Lokales Spiel (ein iPad) ═════════════════════════

let L = null;
function defaultLocal() {
  const prof = ls.get('mogul.profile') || {};
  return {
    players: [{ name: prof.name || 'Spieler 1', token: prof.token || 'car', bot: false }, { name: 'Spieler 2', token: 'hat', bot: false }],
    opts: { ...DEFAULT_OPTS },
  };
}

const segment = (opts, value, onPick, lock = false) => h('div', { class: 'seg' + (lock ? ' lock' : '') }, opts.map(([v, label]) => h('button', { class: v === value ? 'on' : '', onclick: () => { sfx.tap(); onPick(v); } }, label)));

function optionsBlock(o, onChange, lock = false) {
  return h('div', { class: 'opts' },
    h('div', { class: 'opt' }, h('label', {}, 'Startkapital'), segment([[1000, '1.000 €'], [1500, '1.500 €'], [2500, '2.500 €']], o.cash, (v) => onChange({ cash: v }), lock)),
    h('div', { class: 'opt' }, h('label', {}, 'Spieldauer'), segment([[0, 'Bis zur Pleite'], [20, '20 Runden'], [40, '40 Runden']], o.rounds, (v) => onChange({ rounds: v }), lock)),
    h('div', { class: 'opt' }, h('label', {}, 'Frei Parken'), segment([[false, 'Klassisch'], [true, 'Jackpot']], o.jackpot, (v) => onChange({ jackpot: v }), lock)));
}

function renderLocalSetup() {
  if (!L) L = defaultLocal();
  const el = $('#setup'); el.innerHTML = '';
  const sheet = h('div', { class: 'sheet' },
    h('button', { class: 'icon-btn back', onclick: () => renderHome() }, '✕'),
    h('h2', {}, 'Neues Spiel'), h('p', { class: 'sub' }, 'Alle spielen an diesem iPad – reiche es einfach herum. Mit 🤖 machst du einen Platz zum Computergegner.'));
  L.players.forEach((p, i) => {
    const used = new Set(L.players.map((q) => q.token));
    sheet.append(h('div', { class: 'seat', style: `--c:${tokOf(p.token).color}` },
      h('button', { class: 'tok', style: `--c:${tokOf(p.token).color}`, 'aria-label': 'Figur wechseln', onclick: () => { sfx.pop(); const free = TOKENS.filter((t) => !used.has(t.id) || t.id === p.token); const k = free.findIndex((t) => t.id === p.token); p.token = free[(k + 1) % free.length].id; renderLocalSetup(); } }, tokOf(p.token).emoji),
      h('input', { class: 'nm', value: p.name, maxlength: 14, 'aria-label': 'Name', oninput: (e) => { p.name = e.target.value; } }),
      h('button', { class: 'icon-btn' + (p.bot ? '' : ' off'), title: 'Computergegner', style: 'width:54px', onclick: () => { p.bot = !p.bot; if (p.bot && /^Spieler \d$/.test(p.name)) p.name = BOT_NAMES.find((n) => !L.players.some((q) => q.name === n)) || 'Bot'; if (!p.bot && BOT_NAMES.includes(p.name)) p.name = `Spieler ${i + 1}`; sfx.tap(); renderLocalSetup(); } }, p.bot ? '🤖' : '👤'),
      L.players.length > 2 ? h('button', { class: 'icon-btn', onclick: () => { L.players.splice(i, 1); renderLocalSetup(); } }, '🗑') : null));
  });
  const addPlayer = (bot) => {
    const used = new Set(L.players.map((q) => q.token));
    const name = bot ? (BOT_NAMES.find((n) => !L.players.some((q) => q.name === n)) || 'Bot') : `Spieler ${L.players.length + 1}`;
    L.players.push({ name, token: TOKENS.find((t) => !used.has(t.id)).id, bot }); sfx.pop(); renderLocalSetup();
  };
  if (L.players.length < 6) sheet.append(h('div', { style: 'display:flex;gap:10px;margin-top:6px' },
    h('button', { class: 'btn ghost sm', style: 'flex:1', onclick: () => addPlayer(false) }, '＋ 👤 Spieler'),
    h('button', { class: 'btn ghost sm', style: 'flex:1', onclick: () => addPlayer(true) }, '＋ 🤖 Computergegner')));
  else sheet.append(h('p', { class: 'sub', style: 'text-align:center;margin-top:6px' }, 'Maximal 6 Spieler'));
  sheet.append(optionsBlock(L.opts, (patch) => { Object.assign(L.opts, patch); renderLocalSetup(); }));
  sheet.append(h('div', { class: 'row-actions' }, h('button', { class: 'btn good xl', onclick: () => startLocal() }, h('span', { class: 'ic' }, '🎲'), 'Los geht’s!')));
  el.append(sheet);
  show('setup');
}

function startLocal() {
  const defs = L.players.map((p, i) => ({ name: (p.name || '').trim() || `Spieler ${i + 1}`, token: p.token, color: tokOf(p.token).color, bot: p.bot }));
  if (defs.every((d) => d.bot)) { toast('Mindestens ein Mensch muss mitspielen 😉', 'err'); return; }
  ls.set('mogul.profile', { name: defs[0].name, token: defs[0].token });
  const st = createGame(defs, L.opts);
  ls.set('mogul.local', { state: st, t: Date.now() });
  launchLocal(st);
}

function resumeLocal(state) { launchLocal(state); }

function launchLocal(state) {
  A.local = new LocalSession(state);
  A.local.onSync((msg) => game.onSync(msg));
  A.inGame = true;
  show('game');
  game.start({ session: A.local, onExit: () => exitGame(), onRematch: () => { exitGame(); renderLocalSetup(); } });
  setTimeout(() => A.local && A.local.start(), 60);
  keepAwake();
}

function exitGame() {
  A.inGame = false;
  game.stop();
  A.local = null;
  if (A.remote) { A.remote.close(); A.remote = null; ls.del('mogul.online'); }
  closeAllModals();
  renderHome();
}

// ═════════════════════════ Online: Erstellen / Beitreten ═════════════════════════

function profileForm(state, withCode) {
  const prof = ls.get('mogul.profile') || {};
  state.name ??= prof.name || ''; state.token ??= prof.token || 'car';
  const wrap = h('div', {});
  if (withCode) {
    wrap.append(h('div', { class: 'field' }, h('label', {}, 'Raumcode'), h('input', { class: 'code-input', maxlength: 4, autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', value: state.code || '', inputmode: 'text', placeholder: 'ABCD',
      oninput: (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); state.code = e.target.value; } })));
  }
  wrap.append(h('div', { class: 'field' }, h('label', {}, 'Dein Name'), h('input', { class: 'nm', value: state.name, maxlength: 14, placeholder: 'z. B. Anna', oninput: (e) => { state.name = e.target.value; } })));
  const row = h('div', { class: 'tokrow' });
  for (const t of TOKENS) row.append(h('button', { class: 'tok' + (t.id === state.token ? ' sel' : ''), style: `--c:${t.color}`, onclick: () => { state.token = t.id; sfx.pop(); [...row.children].forEach((b, i) => b.classList.toggle('sel', TOKENS[i].id === t.id)); } }, t.emoji));
  wrap.append(h('div', { class: 'field' }, h('label', {}, 'Deine Spielfigur'), row));
  return wrap;
}

function renderCreate() {
  const form = {};
  const el = $('#setup'); el.innerHTML = '';
  const err = h('div', { class: 'err', hidden: true });
  el.append(h('div', { class: 'sheet', style: 'max-width:560px' },
    h('button', { class: 'icon-btn back', onclick: () => renderHome() }, '✕'),
    h('h2', {}, 'Online-Raum erstellen'), h('p', { class: 'sub' }, 'Du bekommst einen Code, den deine Mitspieler auf ihrem iPad eingeben.'),
    profileForm(form, false), err,
    h('div', { class: 'row-actions' }, h('button', { class: 'btn blue xl', onclick: async (e) => {
      e.target.disabled = true;
      try {
        const r = await api('api/create', { name: form.name, token: form.token });
        ls.set('mogul.profile', { name: form.name, token: form.token });
        ls.set('mogul.online', { code: r.code, secret: r.secret });
        enterRoom(r);
      } catch (x) { err.hidden = false; err.textContent = x.message; e.target.disabled = false; }
    } }, 'Raum öffnen'))));
  show('setup');
}

function renderJoin(code = '') {
  const form = { code };
  const el = $('#setup'); el.innerHTML = '';
  const err = h('div', { class: 'err', hidden: true });
  el.append(h('div', { class: 'sheet', style: 'max-width:560px' },
    h('button', { class: 'icon-btn back', onclick: () => renderHome() }, '✕'),
    h('h2', {}, 'Raum beitreten'), h('p', { class: 'sub' }, 'Frag den Gastgeber nach dem 4-stelligen Code.'),
    profileForm(form, true), err,
    h('div', { class: 'row-actions' }, h('button', { class: 'btn blue xl', onclick: async (e) => {
      if ((form.code || '').length !== 4) { err.hidden = false; err.textContent = 'Der Code hat 4 Buchstaben.'; return; }
      e.target.disabled = true;
      try {
        const r = await api('api/join', { code: form.code, name: form.name, token: form.token });
        ls.set('mogul.profile', { name: form.name, token: form.token });
        ls.set('mogul.online', { code: r.code, secret: r.secret });
        enterRoom(r);
      } catch (x) { err.hidden = false; err.textContent = x.message; e.target.disabled = false; }
    } }, 'Beitreten'))));
  show('setup');
}

function resumeOnline() { const o = ls.get('mogul.online'); if (o) enterRoom(o); }

function enterRoom({ code, secret }) {
  A.remote?.close();
  A.room = null; A.you = -1;
  const r = A.remote = new RemoteSession({ code, secret });
  r.onSync(onRoomSync);
  r.onStatus((s) => {
    if (s === 'reconnecting') { if (!A.conn) { A.conn = h('div', { class: 'conn' }, 'Verbindung wird wiederhergestellt…'); document.body.append(A.conn); } }
    else { A.conn?.remove(); A.conn = null; }
    if (s === 'gone') { toast('Dieser Raum existiert nicht mehr.', 'err'); leaveRoom(); }
  });
  r.connect();
  renderLobby(true);
  keepAwake();
}

function leaveRoom() {
  A.conn?.remove(); A.conn = null;
  A.inGame = false; game.stop(); closeAllModals();
  A.remote?.close(); A.remote = null; ls.del('mogul.online');
  renderHome();
}

function onRoomSync(msg) {
  A.room = msg.room; A.you = msg.you;
  if (msg.you < 0) { toast('Du bist in diesem Raum nicht mehr angemeldet.', 'err'); return leaveRoom(); }
  if (msg.room.started && msg.state) {
    if (!A.inGame) {
      A.inGame = true; show('game');
      game.start({ session: A.remote, onExit: () => leaveRoom(), onRematch: () => {} });
    }
    game.onSync(msg);
  } else {
    if (A.inGame) { A.inGame = false; game.stop(true); closeAllModals(); }
    renderLobby();
  }
}

function renderLobby(force = false) {
  if (A.typing && !force) { A.dirty = true; return; }
  A.dirty = false;
  const r = A.room, el = $('#setup');
  if (!r) { el.innerHTML = ''; el.append(h('div', { class: 'sheet', style: 'max-width:420px;text-align:center' }, h('h2', {}, 'Verbinde…'), h('p', { class: 'sub' }, h('span', { class: 'spinner' }), 'Einen Moment bitte'))); show('setup'); return; }
  const me = A.you, isHost = r.host === me;
  el.innerHTML = '';
  const link = location.origin + location.pathname + '?r=' + r.code;
  const sheet = h('div', { class: 'sheet' },
    h('button', { class: 'icon-btn back', onclick: async () => { try { await A.remote.lobby('leave'); } catch { /* */ } leaveRoom(); } }, '✕'),
    h('h2', {}, 'Warteraum'), h('p', { class: 'sub' }, isHost ? 'Teile den Code mit deinen Mitspielern und starte, sobald alle da sind.' : 'Warte, bis der Gastgeber das Spiel startet.'),
    h('div', { class: 'code-big' }, r.code),
    h('div', { style: 'display:flex;gap:10px;justify-content:center;margin:6px 0 14px' },
      h('button', { class: 'btn ghost sm', onclick: async () => {
        try { if (navigator.share) await navigator.share({ title: 'Mogul', text: `Spiel mit mir Mogul! Raumcode: ${r.code}`, url: link }); else { await navigator.clipboard.writeText(link); toast('Link kopiert!'); } }
        catch { toast(`Code: ${r.code}`); }
      } }, '🔗 Einladung teilen')));
  r.seats.forEach((s, i) => {
    const mine = i === me;
    const row = h('div', { class: 'seat' + (mine ? ' me' : ''), style: `--c:${s.color}` });
    row.append(h('div', { class: 'tok', style: `--c:${s.color}` }, tokOf(s.token).emoji));
    if (mine) {
      const inp = h('input', { class: 'nm', value: s.name, maxlength: 14, 'aria-label': 'Dein Name' });
      let t; inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => A.remote.lobby('profile', { name: inp.value }).catch(() => {}), 450); });
      inp.addEventListener('focus', () => { A.typing = true; }); inp.addEventListener('blur', () => { A.typing = false; if (A.dirty) renderLobby(); });
      row.append(inp);
    } else row.append(h('div', { class: 'who' }, s.name, h('small', {}, s.bot ? 'Computergegner' : s.online ? 'online' : 'offline')));
    if (i === r.host) row.append(h('span', { class: 'tag host' }, 'Gastgeber'));
    if (!s.bot && s.online) row.append(h('span', { class: 'tag on' }, '●'));
    if (isHost && !mine) row.append(h('button', { class: 'icon-btn', onclick: () => A.remote.lobby('remove', { index: i }).catch((e) => toast(e.message, 'err')) }, '🗑'));
    sheet.append(row);
  });
  // Figur wählen
  const taken = new Set(r.seats.map((s, i) => (i === me ? null : s.token)));
  const picker = h('div', { class: 'tokrow', style: 'margin:12px 0 4px' }, TOKENS.map((t) => h('button', { class: 'tok' + (t.id === r.seats[me]?.token ? ' sel' : '') + (taken.has(t.id) ? ' taken' : ''), style: `--c:${t.color}`, onclick: () => { sfx.pop(); A.remote.lobby('profile', { token: t.id }).catch(() => {}); } }, t.emoji)));
  sheet.append(h('div', { class: 'field' }, h('label', {}, 'Deine Spielfigur'), picker));
  if (isHost && r.seats.length < 6) sheet.append(h('button', { class: 'btn ghost sm block', onclick: () => A.remote.lobby('addBot').catch((e) => toast(e.message, 'err')) }, '🤖 Computergegner hinzufügen'));
  sheet.append(optionsBlock(r.opts, (patch) => A.remote.lobby('opts', { opts: { ...r.opts, ...patch } }).catch((e) => toast(e.message, 'err')), !isHost));
  if (isHost) sheet.append(h('div', { class: 'row-actions' }, h('button', { class: 'btn good xl' + (r.seats.length < 2 ? ' dim' : ''), onclick: async () => {
    try { await A.remote.lobby('start'); } catch (e) { toast(e.message, 'err'); }
  } }, h('span', { class: 'ic' }, '🎲'), r.seats.length < 2 ? 'Mindestens 2 Spieler' : 'Spiel starten')));
  el.append(sheet);
  show('setup');
}

// ═════════════════════════ Start ═════════════════════════

let wake = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch { /* nicht verfügbar */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && A.inGame) keepAwake(); });

async function boot() {
  renderHome();
  A.server = await serverAvailable();
  // Einladungslink ?r=ABCD
  const code = new URLSearchParams(location.search).get('r');
  if (A.server && code && /^[A-Za-z]{4}$/.test(code)) { history.replaceState({}, '', location.pathname); renderJoin(code.toUpperCase()); return; }
  renderHome();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
boot();
