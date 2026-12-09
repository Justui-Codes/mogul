// Abstimmungen (Hauptmenü): Admins stellen Fragen, alle angemeldeten Spieler stimmen ab.
import { h, openModal, closeModal, isOpen, toast } from './dom.js';
import { api } from './net.js';
import * as PF from './profile.js';
import { sfx } from './sfx.js';

export const POLLS = { list: [], open: 0, admin: false, onCount: () => {} };
const token = () => { const p = PF.activeProfile(); return p ? PF.tokenOf(p.id) : null; };
const setOpen = (n) => { POLLS.open = Math.max(0, n | 0); POLLS.onCount(POLLS.open); };

export async function refreshPolls() {
  try { const r = await api('api/polls', { token: token() }); POLLS.list = r.list; POLLS.admin = r.admin; setOpen(r.open); } catch { /* offline */ }
  if (isOpen('polls')) draw();
}

// Live-Hinweis: neue Abstimmung
export function onPoll(m) {
  toast(`🗳️ Neue Abstimmung: ${m.q}`);
  sfx.pop();
  refreshPolls();
}

async function adminDo(op) {
  try { return await api('api/admin', { token: token(), ...op }); } catch (e) { toast(e.message, 'err'); return null; }
}

let form = null;
function draw() { if (isOpen('polls')) openModal('polls', render, { mw: 620 }); }

function pollCard(p) {
  const voted = p.mine !== null, show = voted || p.closed;
  const max = Math.max(1, ...p.counts);
  const box = h('div', { class: 'poll' + (p.closed ? ' closed' : '') },
    h('div', { class: 'poll-q' }, h('b', {}, p.q), h('small', {}, `${p.closed ? '🔒 beendet · ' : ''}${p.total} ${p.total === 1 ? 'Stimme' : 'Stimmen'} · von ${p.by}`)));
  p.opts.forEach((o, i) => {
    const pct = p.total ? Math.round((p.counts[i] / p.total) * 100) : 0;
    const lead = show && p.counts[i] === max && p.total > 0;
    box.append(h('button', {
      class: 'poll-opt' + (p.mine === i ? ' mine' : '') + (lead ? ' lead' : ''), disabled: p.closed,
      style: show ? `--w:${pct}%` : '--w:0%',
      onclick: async () => {
        if (!token()) { toast('Melde dich an, um abzustimmen.', 'err'); return; }
        try { const r = await api('api/polls/vote', { token: token(), id: p.id, opt: i }); Object.assign(p, r); sfx.tap(); setOpen(POLLS.list.filter((x) => !x.closed && x.mine === null).length); draw(); }
        catch (e) { toast(e.message, 'err'); }
      },
    }, h('span', { class: 'po-t' }, (p.mine === i ? '✓ ' : '') + o), show ? h('span', { class: 'po-n' }, `${pct} %`) : null));
  });
  if (!show) box.append(h('small', { class: 'poll-hint' }, 'Tippe auf eine Antwort – danach siehst du das Ergebnis. Du kannst deine Stimme noch ändern.'));
  if (POLLS.admin) box.append(h('div', { class: 'poll-admin' },
    h('button', { class: 'btn ghost sm', onclick: async () => { if (await adminDo({ op: 'pollClose', id: p.id })) refreshPolls(); } }, p.closed ? '🔓 Wieder öffnen' : '🔒 Beenden'),
    h('button', { class: 'btn ghost sm', onclick: async () => { if (!confirm('Abstimmung löschen?')) return; if (await adminDo({ op: 'pollDelete', id: p.id })) refreshPolls(); } }, '🗑 Löschen')));
  return box;
}

function newForm() {
  form ||= { q: '', opts: ['', ''] };
  const f = form;
  const box = h('div', { class: 'poll new' }, h('b', {}, '＋ Neue Abstimmung'),
    h('input', { class: 'nm', placeholder: 'Frage, z. B. „Welches Feature als Nächstes?“', maxlength: 200, value: f.q, oninput: (e) => { f.q = e.target.value; } }));
  f.opts.forEach((o, i) => box.append(h('div', { class: 'po-row' },
    h('input', { class: 'nm', placeholder: `Antwort ${i + 1}`, maxlength: 80, value: o, oninput: (e) => { f.opts[i] = e.target.value; } }),
    f.opts.length > 2 ? h('button', { class: 'icon-btn', onclick: () => { f.opts.splice(i, 1); draw(); } }, '✕') : null)));
  box.append(h('div', { class: 'row' },
    f.opts.length < 8 ? h('button', { class: 'btn ghost sm', onclick: () => { f.opts.push(''); draw(); } }, '＋ Antwort') : null,
    h('button', { class: 'btn good sm', onclick: async () => {
      const r = await adminDo({ op: 'pollCreate', q: f.q, opts: f.opts });
      if (r) { form = null; toast('🗳️ Abstimmung gestartet – alle Spieler werden benachrichtigt.'); refreshPolls(); }
    } }, '🚀 Starten')));
  return box;
}

function render(card) {
  card.innerHTML = '';
  card.append(h('h3', {}, '🗳️ Abstimmungen'), h('p', { class: 'sub', style: 'margin-top:-4px' }, 'Stimm mit ab, wie es mit Mogul weitergeht!'));
  if (POLLS.admin) card.append(newForm());
  if (!POLLS.list.length) card.append(h('div', { class: 'empty' }, 'Gerade gibt es keine Abstimmung.'));
  for (const p of POLLS.list) card.append(pollCard(p));
  card.append(h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('polls') }, 'Schließen')));
}

export async function openPolls() {
  sfx.tap();
  openModal('polls', render, { mw: 620 });
  await refreshPolls();
}
