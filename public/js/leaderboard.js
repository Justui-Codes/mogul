// Rangliste: die besten Spieler des Servers in mehreren Kategorien
import { h, openModal, closeModal, isOpen } from './dom.js';
import { api } from './net.js';
import * as PF from './profile.js';
import { sfx } from './sfx.js';
import { avatar, num } from './ui.js';

const LB = { by: 'wins', data: null };
const unit = { wins: ' Siege', level: '', rich: ' Taler', collect: ' Taler', rent: ' ', streak: ' in Folge' };
const medal = (r) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r);

export function openLeaderboard() {
  sfx.tap();
  openModal('leaderboard', draw, { mw: 560 });
  load();
}
async function load() {
  LB.data = null; LB.err = null; redraw();
  try { const p = PF.activeProfile(); LB.data = await api('api/leaderboard', { by: LB.by, token: p ? PF.tokenOf(p.id) : null }); }
  catch (x) { LB.err = x.message || 'Rangliste ist gerade nicht erreichbar.'; }
  redraw();
}
function redraw() { if (isOpen('leaderboard')) openModal('leaderboard', draw, { mw: 560 }); }

function row(r, cls = '') {
  return h('div', { class: 'lb-row' + (r.me ? ' me' : '') + (r.rank && r.rank <= 3 ? ' top top' + r.rank : '') + cls },
    h('span', { class: 'lb-rank' }, r.rank ? medal(r.rank) : '–'),
    avatar(r.avatar || '👤'),
    h('span', { class: 'lb-name' }, h('b', {}, r.name, r.admin ? ' 🛠' : ''), r.lvl ? h('small', {}, `Level ${r.lvl}`) : null),
    h('span', { class: 'lb-val' }, `${LB.by === 'level' ? 'Lv. ' : ''}${num(r.value)}${unit[LB.by] || ''}`));
}

function draw(card) {
  card.innerHTML = '';
  const boards = LB.data?.boards || { wins: { icon: '🏆', name: 'Siege' }, level: { icon: '⭐', name: 'Level' }, rich: { icon: '💰', name: 'Reichste' }, collect: { icon: '💎', name: 'Sammlerwert' }, rent: { icon: '🏨', name: 'Höchste Miete' }, streak: { icon: '🔥', name: 'Siegesserie' } };
  card.append(h('h3', {}, '🏆 Rangliste'),
    h('div', { class: 'tabs lb-tabs' }, Object.entries(boards).map(([k, b]) => h('button', { class: LB.by === k ? 'on' : '', onclick: () => { if (LB.by !== k) { LB.by = k; sfx.tap(); load(); } } }, `${b.icon} ${b.name}`))));
  const box = h('div', { class: 'lb-list' });
  if (LB.err) box.append(h('div', { class: 'err' }, LB.err));
  else if (!LB.data) box.append(h('div', { class: 'empty' }, h('span', { class: 'spinner' }), ' Lade…'));
  else {
    if (!LB.data.list.length) box.append(h('div', { class: 'empty' }, 'Noch niemand auf der Liste – spiel eine Partie! 🎲'));
    for (const r of LB.data.list) box.append(row(r));
    const m = LB.data.mine;
    if (m && !LB.data.list.some((r) => r.me)) box.append(LB.data.list.length ? h('div', { class: 'lb-sep' }, '· · ·') : '', row({ ...m, me: true }));
    if (!m) box.append(h('p', { class: 'sub', style: 'text-align:center' }, 'Melde dich mit einem Konto an, um mitzumachen.'));
  }
  card.append(box,
    LB.data ? h('p', { class: 'sub', style: 'text-align:center;margin:8px 0 0' }, `${num(LB.data.total)} Spieler in dieser Wertung`) : null,
    h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('leaderboard') }, 'Schließen')));
}
