// Kleine wiederverwendbare Bausteine: Figur, Avatar, Taler, Level-Balken, Mini-Häuser
import { h } from './dom.js';
import { tokArt, hasArt } from './tokart.js';
import { TOKENS } from './data.js';
import { HOUSE3D, HOTEL3D } from './art.js';
import { levelInfo, titleOf } from './profile.js';

export const tokOf = (id) => TOKENS.find((t) => t.id === id) || TOKENS[0];
export const num = (n) => Math.round(n).toLocaleString('de-DE');

export const tokBadge = (id, color, extra = {}) => h('div', { class: 'tok ' + (extra.cls || ''), style: `--c:${color || tokOf(id).color};${extra.style || ''}` }, tokOf(id).emoji, extra.avatar ? h('i', { class: 'tav' }, extra.avatar) : null);

// Silberne (oder veredelte) Spielfigur auf farbigem Sockel – wie auf dem Brett
export const pawn = (id, skin = 'silver', color, cls = '') => h('div', { class: `pawnprev skin-${skin} tk-${id} ${cls}`, style: `--c:${color || tokOf(id).color}` }, h('i', { class: 'base' }), h('i', { class: 'tfx' }), hasArt(id) ? h('span', { class: 'art3d', html: tokArt(id) }) : h('span', {}, tokOf(id).emoji));

export const avatar = (av, cls = '') => h('div', { class: 'ava ' + cls }, av || '🙂');
export const coinsEl = (n, cls = '') => h('span', { class: 'coins ' + cls }, h('i', { class: 'cn' }), h('b', {}, num(n)));

export function xpBar(xp, opts = {}) {
  const L = levelInfo(xp);
  return h('div', { class: 'xp' + (opts.big ? ' big' : '') },
    h('div', { class: 'xp-top' }, h('span', { class: 'lvl' }, `Level ${L.lvl}`), h('span', { class: 'ttl' }, titleOf(L.lvl)), opts.big ? h('span', { class: 'xpn' }, `${num(L.have)} / ${num(L.need)} XP`) : null),
    h('div', { class: 'xp-bar' }, h('i', { style: `width:${(L.pct * 100).toFixed(1)}%` })));
}

export const miniHouse = (cls = '') => h('i', { class: 'mini-b ' + cls, html: HOUSE3D });
export const miniHotel = (cls = '') => h('i', { class: 'mini-b hotel ' + cls, html: HOTEL3D });

// Bebauung einer Straße als Reihe: 4 Haus-Plätze + Hotel-Platz
export function buildSlots(level) {
  const row = h('div', { class: 'slots' });
  if (level === 5) { for (let i = 0; i < 4; i++) row.append(miniHouse('done')); row.append(miniHotel('on')); return row; }
  for (let i = 0; i < 4; i++) row.append(miniHouse(i < level ? 'on' : 'ghost'));
  row.append(miniHotel('ghost'));
  return row;
}

export function tabs(list, active, onPick) {
  return h('div', { class: 'tabs' }, list.map(([id, label]) => h('button', { class: id === active ? 'on' : '', onclick: () => onPick(id) }, label)));
}
