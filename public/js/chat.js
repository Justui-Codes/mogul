// Chat im Online-Raum: im Warteraum und während des Spiels. Schwebender Knopf mit Zähler, ausklappbares Fenster.
import { h, toast, notify } from './dom.js';
import { TOKENS } from './data.js';
import { sfx } from './sfx.js';
import { openStickers, stickerEl, stickerOf } from './sticker.js';

const QUICK = ['👍', '😂', '😮', '😡', '🎉', '💸', '🏠', 'GG!', 'Glück gehabt!', 'Nicht schon wieder 😩'];
const C = { session: null, me: -1, msgs: [], unread: 0, open: false, root: null, list: null, input: null, badge: null, inline: null, ilist: null, iinput: null };
const tok = (id) => TOKENS.find((t) => t.id === id) || TOKENS[0];
const time = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

function build() {
  C.badge = h('em', { class: 'badge', hidden: true });
  const fab = h('button', { class: 'chat-fab', 'aria-label': 'Chat', onclick: () => toggle() }, h('span', {}, '💬'), C.badge);
  C.list = h('div', { class: 'chat-list' });
  C.input = h('input', { class: 'chat-in', maxlength: 200, placeholder: 'Nachricht…', enterkeyhint: 'send', onkeydown: (e) => { if (e.key === 'Enter') send(); } });
  const panel = h('div', { class: 'chat-panel' },
    h('div', { class: 'chat-head' }, h('b', {}, '💬 Chat'), h('button', { class: 'icon-btn sm', onclick: () => toggle(false) }, '✕')),
    C.list,
    h('div', { class: 'chat-quick' }, h('button', { class: 'stk-btn', title: 'Sticker', onclick: () => openStickers((t) => send(t)) }, '🏷️'), QUICK.map((q) => h('button', { onclick: () => send(q) }, q))),
    h('div', { class: 'chat-send' }, C.input, h('button', { class: 'btn sm good', onclick: () => send() }, 'Senden')));
  C.root = h('div', { class: 'chat' }, panel, fab);
  document.body.append(C.root);
}

function row(m) {
  const mine = m.i === C.me;
  return h('div', { class: 'cmsg' + (mine ? ' me' : '') },
    h('div', { class: 'cav', style: `--c:${m.color}` }, m.avatar || tok(m.token).emoji),
    h('div', { class: 'cbody' }, h('small', {}, mine ? 'Du' : m.name, m.admin ? h('span', { class: 'admintag' }, '🛠 Admin') : null, ' · ', time(m.at)), stickerOf(m.text) ? stickerEl(stickerOf(m.text)) : h('div', { class: 'ctext' }, m.text)));
}
function draw() {
  if (!C.list) return;
  for (const L of [C.list, C.ilist]) {
    if (!L) continue;
    L.innerHTML = '';
    if (!C.msgs.length) L.append(h('div', { class: 'chat-empty' }, 'Noch keine Nachrichten. Sag Hallo! 👋'));
    for (const m of C.msgs) L.append(row(m));
    L.scrollTop = L.scrollHeight;
  }
  C.badge.hidden = !C.unread; C.badge.textContent = C.unread > 9 ? '9+' : C.unread;
}

function toggle(v = !C.open) {
  C.open = v; C.root?.classList.toggle('open', v);
  if (v) { C.unread = 0; draw(); setTimeout(() => C.input?.focus(), 150); }
  else C.input?.blur();
}

async function send(text, input = C.input) {
  const t = (text ?? input.value).trim();
  if (!t || !C.session) return;
  if (text === undefined) input.value = '';
  try { await C.session.chat(t); sfx.tap(); } catch (e) { toast(e.message, 'err'); if (text === undefined) input.value = t; }
}
const inlineShown = () => !!C.inline?.isConnected && !!C.inline.closest('.screen.on');

// Chat direkt im Warteraum (bleibt beim Neuzeichnen der Lobby erhalten, auch die angefangene Nachricht)
export function lobbyBox() {
  if (!C.inline) {
    C.ilist = h('div', { class: 'chat-list' });
    C.iinput = h('input', { class: 'chat-in', maxlength: 200, placeholder: 'Schreib den anderen etwas…', enterkeyhint: 'send', onkeydown: (e) => { if (e.key === 'Enter') send(undefined, C.iinput); } });
    C.inline = h('div', { class: 'lobby-chat' },
      h('div', { class: 'chat-head' }, h('b', {}, '💬 Chat im Warteraum')),
      C.ilist,
      h('div', { class: 'chat-quick' }, h('button', { class: 'stk-btn', title: 'Sticker', onclick: () => openStickers((t) => send(t)) }, '🏷️'), QUICK.map((q) => h('button', { onclick: () => send(q) }, q))),
      h('div', { class: 'chat-send' }, C.iinput, h('button', { class: 'btn sm good', onclick: () => send(undefined, C.iinput) }, 'Senden')));
  }
  C.unread = 0;
  setTimeout(draw, 0);
  return C.inline;
}

// Mit einem Online-Raum verbinden
export function attach(session) {
  if (!C.root) build();
  if (C.session !== session) { C.msgs = []; C.unread = 0; }
  C.session = session;
  C.root.hidden = false;
  session.onChat((list, reset) => {
    if (reset) { C.msgs = list.slice(); draw(); return; }
    for (const m of list) {
      if (C.msgs.some((x) => x.id === m.id)) continue;
      C.msgs.push(m);
      if (C.msgs.length > 80) C.msgs.shift();
      if (!C.open && !inlineShown() && m.i !== C.me) {
        C.unread++; sfx.pop();
        notify({ icon: '💬', title: `${m.name} im Spiel-Chat`, text: stickerOf(m.text) ? '🏷️ hat einen Sticker geschickt' : m.text.length > 80 ? m.text.slice(0, 80) + '…' : m.text, onclick: () => toggle(true) });
      }
    }
    if (inlineShown()) { const last = list[list.length - 1]; if (last && last.i !== C.me) sfx.pop(); }
    draw();
  });
  draw();
}
export const toggleChat = () => { if (C.root && !C.root.hidden) toggle(); return !!(C.root && !C.root.hidden); };
export function setMe(i) { if (C.me !== i) { C.me = i; draw(); } }
export function detach() { C.session = null; C.msgs = []; C.unread = 0; if (C.root) { toggle(false); C.root.hidden = true; } }
