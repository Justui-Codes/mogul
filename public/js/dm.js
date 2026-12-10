// Nachrichten an Freunde (Hauptmenü): Liste der Unterhaltungen + Chatverlauf.
import { h, openModal, closeModal, isOpen, toast, notify } from './dom.js';
import { api } from './net.js';
import * as PF from './profile.js';
import { sfx } from './sfx.js';
import { avatar } from './ui.js';

const QUICK = ['👋', '👍', '😂', '🎲 Runde?', 'Bin gleich online!', 'GG!'];
export const DM = { unread: 0, list: [], with: null, msgs: [], draft: '', busy: false, onUnread: () => {} };
const time = (t) => {
  const d = new Date(t), today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
};
const token = () => { const p = PF.activeProfile(); return p ? PF.tokenOf(p.id) : null; };
const me = () => PF.activeProfile();
const setUnread = (n) => { DM.unread = Math.max(0, n | 0); DM.onUnread(DM.unread); };

export async function refreshUnread() {
  const t = token(); if (!t) return setUnread(0);
  try { const r = await api('api/dm/list', { token: t }); DM.list = r.list; setUnread(r.unread); } catch { /* offline */ }
}

// Live: neue Nachricht von einem Freund
export function onIncoming(msg) {
  const m = msg.m;
  if (isOpen('dm') && DM.with === m.from) {
    DM.msgs.push(m); sfx.pop(); redraw(true);
    api('api/dm/thread', { token: token(), with: m.from }).catch(() => {}); // als gelesen markieren
    return;
  }
  setUnread(msg.n ?? DM.unread + 1);
  sfx.pop();
  notify({ icon: msg.from?.avatar ? avatar(msg.from.avatar) : '💬', title: msg.from?.name || 'Freund', text: m.text.slice(0, 90) + (m.text.length > 90 ? '…' : ''), onclick: () => openMessages(m.from) });
  if (isOpen('dm')) loadList().then(redraw);
}

async function loadList() {
  const r = await api('api/dm/list', { token: token() });
  DM.list = r.list; setUnread(r.unread);
}
async function openThread(code) {
  DM.with = code; DM.msgs = []; redraw();
  try { DM.msgs = (await api('api/dm/thread', { token: token(), with: code })).list; } catch (e) { toast(e.message, 'err'); }
  const it = DM.list.find((x) => x.code === code); if (it) { setUnread(DM.unread - it.unread); it.unread = 0; }
  redraw(true);
}
async function send(text) {
  const t = String(text ?? DM.draft).trim(); if (!t || DM.busy) return;
  DM.busy = true;
  try {
    const r = await api('api/dm/send', { token: token(), to: DM.with, text: t });
    DM.msgs.push(r.m); if (text === undefined) DM.draft = '';
    const it = DM.list.find((x) => x.code === DM.with); if (it) it.last = { text: t.slice(0, 80), at: r.m.at, mine: true };
    sfx.tap();
  } catch (e) { sfx.error(); toast(e.message, 'err'); }
  DM.busy = false; redraw(true);
}

let M = null;
function redraw(scroll) { if (!M) return; M.refresh(); if (scroll) requestAnimationFrame(() => { const l = M.card.querySelector('.dm-msgs'); if (l) l.scrollTop = l.scrollHeight; M.card.querySelector('.dm-in')?.focus(); }); }

export async function openMessages(withCode = null) {
  if (!me()) return toast('Dafür brauchst du ein Konto.', 'err');
  DM.with = null; DM.msgs = []; DM.draft = '';
  M = openModal('dm', draw, { mw: 760, cls: 'dm-modal', onClose: () => { M = null; DM.with = null; } });
  try { await loadList(); } catch (e) { toast(e.message, 'err'); }
  if (withCode) await openThread(withCode); else redraw();
}

function draw(card) {
  const p = me();
  card.append(h('h2', {}, '💬 Nachrichten'));
  if (!DM.list.length) {
    card.append(h('div', { class: 'dm-empty' }, h('div', { class: 'big' }, '👥'), h('b', {}, 'Noch keine Freunde'), h('p', { class: 'sub' }, 'Füge Freunde über ihren Freundescode hinzu (oben rechts „Freunde“) – dann kannst du ihnen hier schreiben.')));
    return;
  }
  const side = h('div', { class: 'dm-side' }, DM.list.map((f) => h('button', { class: 'dm-conv' + (DM.with === f.code ? ' on' : '') + (f.unread ? ' new' : ''), onclick: () => { sfx.tap(); openThread(f.code); } },
    avatar(f.avatar, 'sm'),
    h('div', { class: 'dm-ci' }, h('b', {}, f.name), h('small', {}, f.last ? (f.last.mine ? 'Du: ' : '') + f.last.text : 'Noch keine Nachrichten')),
    f.unread ? h('em', { class: 'badge' }, f.unread) : null)));
  let main;
  if (!DM.with) main = h('div', { class: 'dm-main dm-pick' }, h('div', { class: 'big' }, '💬'), h('p', { class: 'sub' }, 'Wähle links einen Freund aus.'));
  else {
    const f = DM.list.find((x) => x.code === DM.with) || { name: 'Freund' };
    const msgs = h('div', { class: 'dm-msgs' }, DM.msgs.length ? DM.msgs.map((m) => h('div', { class: 'dm-msg' + (m.from === p.code ? ' mine' : '') }, h('div', { class: 'bub' }, m.text), h('small', {}, time(m.at))))
      : h('p', { class: 'sub dm-hint' }, `Schreib ${f.name} die erste Nachricht! 👋`));
    const input = h('input', { class: 'dm-in', maxlength: 500, placeholder: `Nachricht an ${f.name}…`, value: DM.draft, enterkeyhint: 'send',
      oninput: (e) => { DM.draft = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } } });
    main = h('div', { class: 'dm-main' },
      h('div', { class: 'dm-top' }, h('button', { class: 'icon-btn sm dm-back', onclick: () => { DM.with = null; redraw(); } }, '‹'), avatar(f.avatar, 'sm'), h('b', {}, f.name)),
      msgs,
      h('div', { class: 'dm-quick' }, QUICK.map((q) => h('button', { onclick: () => send(q) }, q))),
      h('div', { class: 'dm-send' }, input, h('button', { class: 'btn sm good' + (DM.busy ? ' dim' : ''), onclick: () => send() }, 'Senden')));
  }
  card.append(h('div', { class: 'dm-wrap' + (DM.with ? ' thread' : '') }, side, main));
}

export const closeMessages = () => closeModal('dm');
