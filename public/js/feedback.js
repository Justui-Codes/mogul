// Verbesserungsvorschläge: Formular für alle Spieler (auch ohne Konto). Landet beim Admin.
import { h, toast, openModal, closeModal } from './dom.js';
import { api } from './net.js';
import * as PF from './profile.js';
import { sfx } from './sfx.js';

export const CATS = [['idea', '💡', 'Idee'], ['bug', '🐞', 'Fehler'], ['look', '🎨', 'Aussehen'], ['other', '💬', 'Sonstiges']];
const draft = { cat: 'idea', text: '', name: '' };
export const fb = { onSeen: null, unread: 0 }; // Zähler ungelesener Antworten (von app.js gesetzt)
const when = (t) => new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

// Eigene Vorschläge mit den Antworten des Admins
async function drawMine(card, where) {
  const p = PF.activeProfile();
  card.innerHTML = '';
  card.append(h('h3', {}, '💡 Verbesserungen'), tabsRow('mine', where));
  const box = h('div', { class: 'ideas' }, h('div', { class: 'empty' }, h('span', { class: 'spinner' }), ' Lade…'));
  card.append(box, h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('feedback') }, 'Schließen')));
  try {
    const r = await api('api/idea/mine', { token: PF.tokenOf(p.id) });
    box.innerHTML = '';
    if (!r.list.length) box.append(h('div', { class: 'empty' }, 'Du hast noch nichts vorgeschlagen.'));
    for (const it of r.list) {
      box.append(h('div', { class: 'idea mine' + (it.unread ? ' new' : '') + (it.done ? ' done-ok' : '') },
        h('small', { class: 'im' }, `${CATS.find((c) => c[0] === it.cat)?.[1] || '💡'} ${when(it.at)}${it.done ? ' · ✅ erledigt' : ''}`),
        h('div', { class: 'it' }, it.text),
        it.reply ? h('div', { class: 'reply' }, h('small', {}, `💬 ${it.replyBy || 'Admin'} antwortet · ${when(it.replyAt)}`, it.unread ? h('span', { class: 'tag on' }, 'neu') : null), h('div', {}, it.reply))
          : h('small', { class: 'noreply' }, 'Noch keine Antwort.')));
    }
    fb.unread = 0; fb.onSeen?.();
  } catch (x) { box.innerHTML = ''; box.append(h('div', { class: 'err' }, x.message)); }
}
function tabsRow(active, where) {
  const p = PF.activeProfile();
  if (!p) return null;
  return h('div', { class: 'tabs' },
    h('button', { class: active === 'new' ? 'on' : '', onclick: () => openFeedback(where, 'new') }, '✏️ Neuer Vorschlag'),
    h('button', { class: active === 'mine' ? 'on' : '', onclick: () => openFeedback(where, 'mine') }, '📬 Meine Vorschläge', fb.unread ? h('em', { class: 'badge' }, fb.unread) : null));
}

export function openFeedback(where = '', tab = 'new') {
  sfx.tap?.();
  const p = PF.activeProfile();
  if (tab === 'mine' && p) { openModal('feedback', (card) => drawMine(card, where), { mw: 600 }); return; }
  openModal('feedback', (card) => {
    const err = h('div', { class: 'err', hidden: true });
    const ta = h('textarea', { class: 'fb-text', maxlength: 1500, rows: 6, placeholder: placeholder(draft.cat), oninput: (e) => { draft.text = e.target.value; count.textContent = `${draft.text.length} / 1500`; } }, draft.text);
    ta.value = draft.text;
    const count = h('small', { class: 'fb-count' }, `${draft.text.length} / 1500`);
    const send = h('button', { class: 'btn good', onclick: async () => {
      if (draft.text.trim().length < 3) { err.hidden = false; err.textContent = 'Schreib bitte, was wir verbessern können.'; sfx.error?.(); return; }
      send.disabled = true;
      try {
        await api('api/idea', { text: draft.text, cat: draft.cat, where, token: p ? PF.tokenOf(p.id) : null, name: p ? null : draft.name });
        draft.text = ''; closeModal('feedback'); sfx.kaching?.(); toast(p ? '💌 Danke! Dein Vorschlag ist angekommen. Antworten findest du unter »Meine Vorschläge«.' : '💌 Danke! Dein Vorschlag ist angekommen.');
      } catch (x) { send.disabled = false; err.hidden = false; err.textContent = x.message; sfx.error?.(); }
    } }, '📨 Absenden');
    card.append(
      h('h3', {}, '💡 Verbesserung vorschlagen'), tabsRow('new', where),
      h('p', { class: 'sub' }, 'Was gefällt dir nicht, was fehlt, was klappt nicht? Schreib es hier – es landet direkt beim Admin.'),
      h('div', { class: 'fb-cats' }, CATS.map(([id, ic, label]) => h('button', { class: 'fb-cat' + (draft.cat === id ? ' on' : ''), onclick: () => { draft.cat = id; openFeedback(where, 'new'); } }, h('span', {}, ic), label))),
      p ? h('div', { class: 'fb-from' }, 'Von: ', h('b', {}, p.name)) : h('div', { class: 'field' }, h('input', { class: 'nm', placeholder: 'Dein Name (freiwillig)', maxlength: 14, value: draft.name, oninput: (e) => { draft.name = e.target.value; } })),
      ta, count, err,
      h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('feedback') }, 'Abbrechen'), send));
    setTimeout(() => ta.focus(), 200);
  }, { mw: 560 });
}
const placeholder = (c) => ({ idea: 'z. B. „Es wäre cool, wenn man … könnte“', bug: 'Was ist passiert? Was hast du davor gemacht?', look: 'Was sieht komisch aus oder könnte schöner sein?', other: 'Was möchtest du uns sagen?' }[c]);
