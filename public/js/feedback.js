// Verbesserungsvorschläge: Formular für alle Spieler (auch ohne Konto). Landet beim Admin.
import { h, toast, openModal, closeModal } from './dom.js';
import { api } from './net.js';
import * as PF from './profile.js';
import { sfx } from './sfx.js';

export const CATS = [['idea', '💡', 'Idee'], ['bug', '🐞', 'Fehler'], ['look', '🎨', 'Aussehen'], ['other', '💬', 'Sonstiges']];
const draft = { cat: 'idea', text: '', name: '' };

export function openFeedback(where = '') {
  sfx.tap?.();
  const p = PF.activeProfile();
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
        draft.text = ''; closeModal('feedback'); sfx.kaching?.(); toast('💌 Danke! Dein Vorschlag ist angekommen.');
      } catch (x) { send.disabled = false; err.hidden = false; err.textContent = x.message; sfx.error?.(); }
    } }, '📨 Absenden');
    card.append(
      h('h3', {}, '💡 Verbesserung vorschlagen'),
      h('p', { class: 'sub' }, 'Was gefällt dir nicht, was fehlt, was klappt nicht? Schreib es hier – es landet direkt beim Admin.'),
      h('div', { class: 'fb-cats' }, CATS.map(([id, ic, label]) => h('button', { class: 'fb-cat' + (draft.cat === id ? ' on' : ''), onclick: () => { draft.cat = id; openFeedback(where); } }, h('span', {}, ic), label))),
      p ? h('div', { class: 'fb-from' }, 'Von: ', h('b', {}, p.name)) : h('div', { class: 'field' }, h('input', { class: 'nm', placeholder: 'Dein Name (freiwillig)', maxlength: 14, value: draft.name, oninput: (e) => { draft.name = e.target.value; } })),
      ta, count, err,
      h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('feedback') }, 'Abbrechen'), send));
    setTimeout(() => ta.focus(), 200);
  }, { mw: 560 });
}
const placeholder = (c) => ({ idea: 'z. B. „Es wäre cool, wenn man … könnte“', bug: 'Was ist passiert? Was hast du davor gemacht?', look: 'Was sieht komisch aus oder könnte schöner sein?', other: 'Was möchtest du uns sagen?' }[c]);
