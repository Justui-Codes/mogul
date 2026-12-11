// Spielbrett: DOM-Aufbau, Besitzer-Marken, Häuser, Spielfiguren und deren Hüpf-Animationen
import { mountCity } from './city.js';
import { tokArt, hasArt } from './tokart.js';
import { logoSvg } from './logo.js';
import { TILES, GROUPS, TOKENS, fmt } from './data.js';
import { speed, sleep, rand, dust } from './fx.js';
import { sfx } from './sfx.js';

import { HOUSE3D, HOTEL3D, CAR_SVG, COP_SVG, PRISONER_SVG, CHEST_SVG, TRAIN_SVG, BULB_SVG, TAP_SVG, GEM_SVG, RING_SVG, qmark } from './art.js';

// Wie bewegt sich welche Figur? (alles andere hüpft)
// Jede Figur hat ihre eigene Gangart (g), eigene Werte und eine eigene Spur (t)
const MOVE = {
  car:      { g: 'drive',  amp: .035, tilt: -3, per: 150, t: '💨', snd: 'vroom' },
  hat:      { g: 'flip',   h: .6, axis: 'Y', t: '✨' },
  dog:      { g: 'gallop', h: .34, t: '🐾' },
  ship:     { g: 'sail',   rock: 5, bob: .05, per: 640, t: '🌊' },
  rocket:   { g: 'waddle', deg: 14, h: .12, t: '❄️' },
  cat:      { g: 'pounce', h: .42, str: .22, t: '🐾' },
  duck:     { g: 'paddle', rock: 9, bob: .07, per: 380, t: '🫧' },
  boot:     { g: 'stomp',  h: .42, sq: .24, t: '👣' },
  bee:      { g: 'fly',    h: .42, zig: .2, wob: 9, buzz: true, t: '🌼' },
  guitar:   { g: 'spin',   h: .5, t: '🎵' },
  dino:     { g: 'stomp',  h: .26, sq: .34, heavy: true, t: '💥' },
  moto:     { g: 'drive',  amp: .05, tilt: -11, per: 120, t: '⚡', snd: 'vroom' },
  panda:    { g: 'roll',   h: .16, t: '🎋' },
  rakete:   { g: 'fly',    h: .78, wob: 2, boost: true, t: '☄️' },
  heli:     { g: 'fly',    h: .55, wob: 5, hover: true, t: '🌀' },
  lion:     { g: 'pounce', h: .56, str: .34, t: '💢' },
  octo:     { g: 'wiggle', h: .2, t: '🫧' },
  wolf:     { g: 'pounce', h: .3, str: .42, low: true, t: '🌙' },
  unicorn:  { g: 'gallop', h: .62, t: '🌈' },
  ufo:      { g: 'fly',    h: .5, wob: 3, t: '💫' },
  flamingo: { g: 'strut',  h: .3, t: '🌸' },
  eagle:    { g: 'fly',    h: .85, wob: 12, bank: true, t: '🪶' },
  pumpkin:  { g: 'roll',   h: .3, bounce: true, t: '🍂' },
  dragon:   { g: 'fly',    h: .7, wob: 7, flap: true, t: '🔥' },
  shark:    { g: 'sail',   rock: 3, bob: .02, per: 300, t: '💧' },
  sail:     { g: 'sail',   rock: 11, bob: .06, per: 760, t: '🌬️' },
  alien:    { g: 'phase',  h: .3, t: '💚' },
  robot:    { g: 'robot',  h: .2, t: '⚙️' },
  train:    { g: 'drive',  amp: .02, tilt: 0, per: 200, chug: true, t: '💭', snd: 'vroom' },
  ghost:    { g: 'phase',  h: .42, fade: true, t: '🌫️' },
  crown:    { g: 'float',  h: .32, spin: 180, t: '⭐' },
  plane:    { g: 'fly',    h: .9, wob: 4, bank: true, t: '☁️' },
  castle:   { g: 'stomp',  h: .16, sq: .16, heavy: true, t: '🧱' },
  yacht:    { g: 'sail',   rock: 4, bob: .04, per: 820, t: '💦' },
  trophy:   { g: 'float',  h: .38, spin: 360, t: '🎉' },
  gem:      { g: 'float',  h: .34, spin: 360, t: '💠' },
  money:    { g: 'bounce', h: .4, t: '💵' },
  bank:     { g: 'float',  h: .22, spin: 0, t: '🪙' },
  xtree:    { g: 'bounce', h: .36, t: '❄️' },
  snowman:  { g: 'roll',   h: .14, t: '❄️' },
  santa:    { g: 'fly',    h: .8, wob: 6, bank: true, t: '🎁' },
};
// Gangarten, die das ganze Stück am Stück zurücklegen (sonst: ein Schritt pro Feld)
const WHOLE = new Set(['drive', 'sail', 'paddle', 'fly', 'float', 'phase']);


const sideOf = (id) => (id % 10 === 0 ? 'corner' : id < 10 ? 'bottom' : id < 20 ? 'left' : id < 30 ? 'top' : 'right');
function gridPos(id) {
  if (id <= 10) return [11 - id, 11];
  if (id <= 20) return [1, 11 - (id - 10)];
  if (id <= 30) return [1 + (id - 20), 1];
  return [11, 1 + (id - 30)];
}

// Feld-Symbole (eigene Zeichnungen, siehe art.js)
export { CHEST_SVG };
const ARROW_SVG = '<svg class="go-arrow" viewBox="0 0 100 30"><path d="M2 15 L28 2 V9 H98 V21 H28 V28 Z" fill="#e2231a" stroke="#8a0e08" stroke-width="2" stroke-linejoin="round"/></svg>';
const QM_COLOR = { 7: '#d6246e', 22: '#1e74d8', 36: '#f07c1a' };
const UTIL_ICON = { 12: BULB_SVG, 28: TAP_SVG };
const TAX_ICON = { 4: GEM_SVG, 38: RING_SVG };

// Lage eines Feldes im Raster in Prozent (11×11 mit breiten Ecken: 1,5 + 9 + 1,5 = 12 Einheiten)
const U = 100 / 12;
const span = (c) => ({ a: c === 1 ? 0 : (1.5 + (c - 2)) * U, w: c === 1 || c === 11 ? 1.5 * U : U });
function tilePct(id) {
  const [c, r] = gridPos(id), X = span(c), Y = span(r);
  return { x: X.a, y: Y.a, w: X.w, h: Y.w };
}
// Mitte des Farbstreifens (dort stehen Häuser und Hotels) + Richtung, in der sie aufgereiht werden
function bandSpot(id) {
  const r = tilePct(id), side = sideOf(id), k = 0.22 / 2;
  if (side === 'bottom') return { x: r.x + r.w / 2, y: r.y + r.h * k, dir: 'h' };
  if (side === 'top') return { x: r.x + r.w / 2, y: r.y + r.h * (1 - k), dir: 'h' };
  if (side === 'left') return { x: r.x + r.w * (1 - k), y: r.y + r.h / 2, dir: 'v' };
  return { x: r.x + r.w * k, y: r.y + r.h / 2, dir: 'v' };
}

const tokenOf = (id) => TOKENS.find((t) => t.id === id) || TOKENS[0];

export const board = {
  els: [], tokens: new Map(), grid: null, layer: null, onTile: null, players: [],

  build(players, onTile) {
    this.onTile = onTile;
    const grid = this.grid = document.getElementById('grid');
    grid.innerHTML = '';
    this.els = []; this.tokens.clear();
    for (const t of TILES) {
      const el = document.createElement('div');
      const side = sideOf(t.id);
      el.className = `tile t-${t.type} side-${side}` + (side === 'corner' ? ' t-corner' : '');
      el.dataset.id = t.id;
      el.style.setProperty('--n', t.id);
      const [c, r] = gridPos(t.id);
      el.style.gridColumn = c; el.style.gridRow = r;
      el.innerHTML = this.tileHTML(t);
      el.addEventListener('click', () => this.onTile && this.onTile(t.id));
      grid.appendChild(el);
      this.els[t.id] = el;
    }
    const center = document.createElement('div');
    center.className = 'center';
    center.innerHTML = `<div class="slot chest-slot"></div><div class="slot chance-slot"></div>
      <div class="title logo" aria-label="Mogul">${logoSvg()}</div>
      <div class="deck chest"><i></i><i></i><i></i><b><span><em>${CHEST_SVG}</em>Gemeinschafts&shy;feld</span></b></div>
      <div class="deck chance"><i></i><i></i><i></i><b><span><em class="qm">?</em>Ereignis&shy;feld</span></b></div>
      <div class="pot" id="pot"></div><div class="xm-lights top"></div><div class="xm-lights bottom"></div>`;
    grid.appendChild(center);
    this.centerEl = center;
    mountCity(center);
    const bld = this.bld = document.createElement('div');
    bld.className = 'buildings';
    grid.appendChild(bld);
    this.sets = {};
    const layer = this.layer = document.createElement('div');
    layer.className = 'tokens';
    grid.appendChild(layer);
    for (const p of players) this.addToken(p);
    this.players = players;
    grid.classList.remove('intro'); void grid.offsetWidth; grid.classList.add('intro');
    setTimeout(() => grid.classList.remove('intro'), 2600);
  },

  tileHTML(t) {
    const g = t.group && GROUPS[t.group] ? GROUPS[t.group].color : '#888';
    const common = '<div class="mort">VER&shy;PFÄN&shy;DET</div>';
    const tin = (inner) => `<div class="tin">${inner}</div>`;
    switch (t.type) {
      case 'prop':
        return tin(`<div class="band" style="--g:${g}"></div><div class="tname">${t.label}</div><div class="tprice">${t.price} \uE000</div>`) + common;
      case 'rail':
        return tin(`<div class="tname">${t.label}</div><div class="ticon">${TRAIN_SVG}</div><div class="tprice">${t.price} \uE000</div>`) + common;
      case 'util':
        return tin(`<div class="tname">${t.label}</div><div class="ticon">${UTIL_ICON[t.id] || t.icon}</div><div class="tprice">${t.price} \uE000</div>`) + common;
      case 'tax':
        return tin(`<div class="tname">${t.label}</div><div class="ticon">${TAX_ICON[t.id] || GEM_SVG}</div><div class="tprice">Zahlen Sie<br>${t.amount} \uE000</div>`);
      case 'chest':
        return tin(`<div class="tname">${t.label}</div><div class="ticon big">${CHEST_SVG}</div><div class="tprice"></div>`);
      case 'chance':
        return tin(`<div class="tname">${t.label}</div><div class="ticon big">${qmark(QM_COLOR[t.id] || '#f07c1a')}</div><div class="tprice"></div>`);
      case 'go': return `<div class="cin"><div class="small">Sie erhalten<br>Los-Geld,<br>wenn Sie über Los gehen</div><div class="los">LOS</div></div>${ARROW_SVG}`;
      case 'jail': return `<div class="cell">${PRISONER_SVG}<div class="bars"></div><div class="lbl">Im<br>Gefängnis</div></div><div class="nur">Nur zu</div><div class="besuch">Besuch</div>`;
      case 'parking': return `<div class="cin"><div class="lbl">Frei</div><div class="ticon">${CAR_SVG}</div><div class="lbl">Parken</div></div>`;
      case 'gotojail': return `<div class="cin"><div class="lbl">Gehen Sie in das</div><div class="ticon">${COP_SVG}</div><div class="lbl">Gefängnis</div></div>`;
      default: return '';
    }
  },

  // ───── Zustand der Felder ─────
  setOwner(tile, owner, players, animate = true) {
    const el = this.els[tile]; if (!el) return;
    if (owner === null || owner === undefined) { el.classList.remove('owned'); return; }
    const p = players[owner];
    el.style.setProperty('--oc', p.color);
    el.style.setProperty('--oe', `"${tokenOf(p.token).emoji}"`);
    if (animate) { el.classList.remove('owned'); void el.offsetWidth; }
    el.classList.add('owned');
  },
  // Häuser & Hotels stehen aufrecht (3D) auf dem Farbstreifen der Straße
  setHouses(tile, h, animate = true) {
    if (!this.bld || TILES[tile].type !== 'prop') return;
    let set = this.sets[tile];
    const old = set ? Number(set.dataset.h) : 0;
    if (old === h) return;
    if (!set) {
      const b = bandSpot(tile);
      set = this.sets[tile] = document.createElement('div');
      set.className = 'bset dir-' + b.dir;
      set.style.left = b.x + '%'; set.style.top = b.y + '%';
      this.bld.appendChild(set);
    }
    set.dataset.h = h;
    const dir = set.classList.contains('dir-v') ? 'v' : 'h';
    const grow = animate && h > old && old !== 5 && h !== 5;
    const kids = [...set.children];
    if (!grow) set.innerHTML = '';
    if (h === 5) { set.innerHTML = `<i class="b hotel" style="--i:0;--dx:0;--dy:0">${HOTEL3D}</i>`; if (animate) set.firstChild.classList.add('drop'); return; }
    for (let i = grow ? kids.length : 0; i < h; i++) {
      const el = document.createElement('i');
      el.className = 'b' + (animate ? ' drop' : '');
      el.innerHTML = HOUSE3D;
      set.appendChild(el);
    }
    [...set.children].forEach((el, i) => {
      const k = (i - (h - 1) / 2) * 0.235;
      el.style.setProperty('--dx', dir === 'h' ? k : 0);
      el.style.setProperty('--dy', dir === 'v' ? k : 0);
      el.style.zIndex = dir === 'v' ? 10 + i : 10;
    });
  },
  setMortgaged(tile, m) { this.els[tile]?.classList.toggle('mortgaged', !!m); },
  pulse(tile) { const el = this.els[tile]; if (!el) return; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); },
  glow(tile, on) { this.els[tile]?.classList.toggle('glow', on); },
  setPot(v, on) { const el = document.getElementById('pot'); if (!el) return; el.textContent = 'Frei-Parken-Topf ' + fmt(v); el.classList.toggle('on', on && v > 0); },

  // ───── Geometrie ─────
  tileRect(id) {
    const e = this.els[id];
    return { x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight };
  },
  tileScreen(id) {
    const r = this.els[id].getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  },
  slotPos(id, i, n, jailed) {
    const r = this.tileRect(id);
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2, u = Math.min(r.w, r.h);
    if (id === 10) {
      if (jailed) { const k = [[0, 0], [-.14, -.1], [.14, .1], [-.14, .12], [.14, -.12], [0, .2], [-.18, 0], [.18, 0], [0, -.2]][i % 9]; return { x: cx + r.w * 0.16 + k[0] * u, y: cy - r.h * 0.17 + k[1] * u, s: n > 5 ? 0.52 : n > 3 ? 0.62 : 0.78 }; }
      const k = [[-.33, .06], [-.33, -.19], [-.33, -.44], [-.05, .08], [.2, .08], [.4, .08], [-.12, .3], [.22, .3], [.42, .3]][i % 9];
      return { x: cx + k[0] * u, y: cy + k[1] * u, s: n > 6 ? 0.58 : 0.7 };
    }
    const sets = {
      1: [[0, 0]], 2: [[-.27, 0], [.27, 0]], 3: [[-.27, -.2], [.27, -.2], [0, .26]],
      4: [[-.27, -.24], [.27, -.24], [-.27, .26], [.27, .26]],
      5: [[-.3, -.26], [.3, -.26], [0, 0], [-.3, .28], [.3, .28]],
      6: [[-.3, -.28], [.3, -.28], [-.3, 0], [.3, 0], [-.3, .28], [.3, .28]],
      7: [[-.32, -.3], [0, -.3], [.32, -.3], [-.16, 0], [.16, 0], [-.32, .3], [.32, .3]],
      8: [[-.32, -.3], [0, -.3], [.32, -.3], [-.32, 0], [.32, 0], [-.32, .3], [0, .3], [.32, .3]],
      9: [[-.32, -.3], [0, -.3], [.32, -.3], [-.32, 0], [0, 0], [.32, 0], [-.32, .3], [0, .3], [.32, .3]],
    };
    const k = sets[Math.min(n, 9)][i % 9];
    const wide = r.w > r.h;
    return { x: cx + k[0] * (wide ? r.w * 0.75 : u * 1.1), y: cy + k[1] * (wide ? u * 1.1 : r.h * 0.75), s: n > 1 ? (n > 8 ? 0.48 : n > 6 ? 0.52 : n > 3 ? 0.68 : 0.8) : 1 };
  },

  // ───── Figuren ─────
  addToken(p) {
    const el = document.createElement('div');
    el.className = 'token skin-' + (p.skin || 'silver') + ' tk-' + p.token;
    el.style.setProperty('--c', p.color);
    el.innerHTML = `<div class="shadow"></div><div class="base"></div><div class="pawn"><i class="tfx"></i>${hasArt(p.token) ? `<span class="art3d">${tokArt(p.token)}</span>` : `<span>${tokenOf(p.token).emoji}</span>`}</div>`;
    this.layer.appendChild(el);
    const rec = { el, pawn: el.querySelector('.pawn'), shadow: el.querySelector('.shadow'), token: p.token, x: 0, y: 0, s: 1 };
    el.dataset.move = MOVE[p.token]?.g || 'hop';
    el.style.transform = 'translate(0,0)';
    this.tokens.set(p.id, rec);
    return rec;
  },
  setTokenPos(pid, x, y, s = 1, animate = false) {
    const rec = this.tokens.get(pid); if (!rec) return;
    const moved = Math.abs(rec.x - x) + Math.abs(rec.y - y) > 1.5 || Math.abs(rec.s - s) > 0.01;
    const from = `translate(${rec.x}px, ${rec.y}px) scale(${rec.s})`;
    rec.x = x; rec.y = y; rec.s = s;
    const to = `translate(${x}px, ${y}px) scale(${s})`;
    rec.el.style.transform = to;
    if (animate && moved) rec.el.animate([{ transform: from }, { transform: to }], { duration: 380 / speed.f, easing: 'cubic-bezier(.3,1.3,.5,1)' });
  },
  // Alle Figuren auf ihre Felder setzen (sofort)
  place(players, instant = false) {
    this.players = players;
    const byTile = {};
    for (const p of players) if (!p.out) (byTile[p.pos] ||= []).push(p);
    for (const [tid, list] of Object.entries(byTile)) {
      const id = Number(tid);
      const inJail = list.filter((p) => id === 10 && p.jail > 0), vis = list.filter((p) => !(id === 10 && p.jail > 0));
      vis.forEach((p, i) => { const s = this.slotPos(id, i, vis.length, false); this.setTokenPos(p.id, s.x, s.y, s.s, !instant); });
      inJail.forEach((p, i) => { const s = this.slotPos(id, i, inJail.length, true); this.setTokenPos(p.id, s.x, s.y, s.s, !instant); });
    }
  },
  setActive(pid) { for (const [id, rec] of this.tokens) rec.el.classList.toggle('active', id === pid); },
  removeToken(pid) {
    const rec = this.tokens.get(pid); if (!rec) return;
    rec.el.classList.add('out');
    setTimeout(() => { rec.el.style.display = 'none'; }, 1000);
  },

  // Flüssige Bewegung: ein durchgehender Weg über alle Felder, darauf die eigene Gangart der Figur
  async hop(pid, path, { back = false } = {}) {
    const rec = this.tokens.get(pid); if (!rec || !path.length) return;
    const M = MOVE[rec.token] || { g: 'hop', h: .55, t: null };
    const n = path.length, whole = WHOLE.has(M.g);
    const cell = parseFloat(getComputedStyle(this.grid).getPropertyValue('--cell')) || 50;
    // Laufen bleibt immer gut sichtbar: Tempo-Einstellungen beschleunigen die Figuren nur ein wenig
    const mf = Math.min(speed.f, 1.25);
    const per = Math.max(whole ? 170 : 190, (whole ? 280 : 300) - n * 8) / mf;
    const air = M.g === 'fly' || M.g === 'float' ? 300 / mf : 0;
    const dur = per * n + air;
    const pts = [[rec.x, rec.y], ...path.map((tid) => { const r = this.tileRect(tid); return [r.x + r.w / 2, r.y + r.h / 2]; })];
    rec.el.style.zIndex = 20;
    rec.el.classList.add('moving', 'mv-' + M.g);
    // Weg: bei Schritt-Gangarten bremst die Figur auf jedem Feld kurz ab (passt zum Sprung), sonst gleichmäßig
    const ease = whole ? 'linear' : 'cubic-bezier(.42,0,.58,1)';
    const lead = air / 2 / dur;
    const frames = pts.map(([x, y], k) => ({ transform: `translate(${x}px, ${y}px) scale(1)`, offset: lead + (k / n) * (1 - 2 * lead), easing: ease }));
    if (lead) { frames.unshift({ ...frames[0], offset: 0 }); frames.push({ ...frames[frames.length - 1], offset: 1 }); }
    const a = rec.el.animate(frames, { duration: dur, easing: whole ? 'cubic-bezier(.4,0,.45,1)' : 'linear', fill: 'forwards' });
    const anims = [a, ...this.gait(rec, M, cell, per, n, dur, pts)];
    if (M.snd === 'vroom') sfx.vroom(); else if (M.g === 'sail' || M.g === 'paddle') sfx.splash(); else if (M.g === 'fly') sfx.wings(); else if (M.g === 'float' || M.g === 'phase') sfx.whoosh();
    const timers = path.map((tid, k) => setTimeout(() => {
      this.pulse(tid);
      if (M.t && (k % 2 === 0 || k === n - 1 || n < 4)) this.trail(pts[k + 1], M.t, cell);
      if (!whole) sfx.hop(k); else if (M.g === 'drive' && k % 2) sfx.hop(k);
    }, air / 2 + per * (k + 1) - 20));
    await a.finished.catch(() => {});
    timers.forEach(clearTimeout);
    const [tx, ty] = pts[n];
    rec.x = tx; rec.y = ty;
    rec.el.style.transform = `translate(${tx}px, ${ty}px) scale(1)`;
    anims.forEach((x) => x?.cancel());
    rec.el.classList.remove('moving', 'mv-' + M.g);
    // Landen: kurzes Nachfedern, Staub und Geräusch
    rec.pawn.animate([{ transform: `scale(${M.heavy ? 1.3 : 1.18},${M.heavy ? .7 : .82})` }, { transform: 'scale(.96,1.05)', offset: .5 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    sfx.land();
    if (!(M.g === 'sail' || M.g === 'paddle')) { const sb = (rec.shadow || rec.el).getBoundingClientRect(); if (sb.width) { dust(sb.left + sb.width / 2, sb.top + sb.height / 2); if (M.heavy) dust(sb.left + sb.width / 2, sb.top + sb.height / 2); } }
    rec.el.style.zIndex = '';
  },

  // Die Gangarten – liefert die laufenden Animationen für Figur und Schatten
  gait(rec, M, U, per, n, dur, pts) {
    const P = (frames, o) => rec.pawn.animate(frames, o);
    const Sh = (frames, o) => rec.shadow?.animate(frames, o);
    const step = { duration: per, iterations: n };
    const dir = Math.sign((pts[n][0] - pts[0][0]) || 1);
    const up = (k) => -U * (M.h ?? .5) * k;
    const shadowHop = () => Sh([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.55)', opacity: .4, offset: .45 }, { transform: 'scale(1)', opacity: 1 }], step);
    const shadowAir = (s = .45) => Sh([{ transform: 'scale(1)', opacity: 1 }, { transform: `scale(${s})`, opacity: .35, offset: .15 }, { transform: `scale(${s})`, opacity: .35, offset: .85 }, { transform: 'scale(1)', opacity: 1 }], { duration: dur });
    switch (M.g) {
      case 'drive': { // Fahrzeuge: rumpeln über die Straße, Motorrad mit Wheelie, Lok mit Dampfstößen
        const t = M.tilt;
        return [P([
          { transform: 'translateY(0) rotate(0deg)' }, { transform: `translateY(${-U * M.amp}px) rotate(${t * .8}deg)` },
          { transform: `translateY(0) rotate(${t * .3}deg)` }, { transform: `translateY(${-U * M.amp * .6}px) rotate(${t}deg)` }, { transform: 'translateY(0) rotate(0deg)' },
        ], { duration: M.per, iterations: Infinity }),
        M.chug ? P([{ scale: '1 1' }, { scale: '1.06 .95', offset: .2 }, { scale: '1 1' }], { duration: M.per * 2, iterations: Infinity }) : null];
      }
      case 'sail': case 'paddle': // Schiffe schaukeln, die Ente paddelt schneller
        return [P([
          { transform: `translateY(0) rotate(${-M.rock}deg)` }, { transform: `translateY(${-U * M.bob}px) rotate(${M.rock * .8}deg)` }, { transform: `translateY(0) rotate(${-M.rock}deg)` },
        ], { duration: M.per, iterations: Infinity, easing: 'ease-in-out' })];
      case 'fly': { // Flieger: abheben, gleiten, landen – je nach Figur mit Zickzack, Schräglage, Flügelschlag oder Drehung
        const h = up(1), wob = M.wob || 0, z = (M.zig || 0) * U;
        const kf = [0, .15, .3, .45, .6, .75, .87].map((o, k) => {
          if (!k) return { transform: 'translate(0,0) scale(1) rotate(0deg)', offset: 0 };
          const wave = k % 2 ? 1 : -1;
          const y = h * (M.hover ? (k % 2 ? 1 : .88) : k === 6 ? .9 : 1) + (M.boost && k === 1 ? h * .25 : 0);
          const x = z * wave;
          const rot = (M.bank ? dir * 10 : 0) + wob * wave * .5 + (M.boost ? -dir * 25 : 0);
          return { transform: `translate(${x}px, ${y}px) scale(1.16) rotate(${rot}deg)`, offset: o };
        });
        kf.push({ transform: 'translate(0,0) scale(1.15,.85) rotate(0deg)', offset: .95 }, { transform: 'translate(0,0) scale(1) rotate(0deg)', offset: 1 });
        return [P(kf, { duration: dur, easing: 'ease-in-out' }), shadowAir(),
          M.flap || M.buzz ? P([{ scale: '1 1' }, { scale: M.buzz ? '1.04 .97' : '1.1 .92' }, { scale: '1 1' }], { duration: M.buzz ? 90 : 300, iterations: Infinity }) : null];
      }
      case 'float': // Edle Stücke schweben würdevoll und drehen sich dabei
        return [P([
          { transform: 'translateY(0) rotate(0deg) scale(1)' }, { transform: `translateY(${up(1)}px) rotate(${-M.spin / 30}deg) scale(1.1)`, offset: .18 },
          { transform: `translateY(${up(.8)}px) rotate(${M.spin / 30}deg) scale(1.12)`, offset: .5 }, { transform: `translateY(${up(1)}px) rotate(${-M.spin / 30}deg) scale(1.1)`, offset: .82 },
          { transform: 'translateY(0) rotate(0deg) scale(1)' },
        ], { duration: dur, easing: 'ease-in-out' }), shadowAir(.6)];
      case 'phase': // Gespenst und Alien: halb durchsichtig dahinschweben und flackern
        return [P([
          { transform: 'translateY(0) scale(1)', opacity: 1 }, { transform: `translateY(${up(1)}px) scale(1.05,.95)`, opacity: M.fade ? .35 : .7, offset: .2 },
          { transform: `translateY(${up(.7)}px) scale(.95,1.05)`, opacity: M.fade ? .6 : .45, offset: .5 }, { transform: `translateY(${up(1)}px) scale(1.05,.95)`, opacity: M.fade ? .35 : .75, offset: .8 },
          { transform: 'translateY(0) scale(1)', opacity: 1 },
        ], { duration: dur, easing: 'ease-in-out' }), shadowAir(.6),
        M.fade ? null : P([{ scale: '1 1' }, { scale: '1.08 .94' }, { scale: '.95 1.06' }, { scale: '1 1' }], { duration: 260, iterations: Infinity })];
      case 'flip': // Zylinder: wird von Feld zu Feld geworfen und dreht sich dabei einmal
        return [P([{ transform: 'translateY(0) rotate(0deg)', easing: 'cubic-bezier(.2,.7,.35,1)' }, { transform: `translateY(${up(1)}px) rotate(${dir * -14}deg) scale(1.06)`, offset: .48, easing: 'cubic-bezier(.55,0,.85,.4)' }, { transform: 'translateY(0) rotate(0deg)' }], step), shadowHop()];
      case 'spin': // Gitarre: Rock'n'Roll-Drehung im Sprung
        return [P([{ transform: 'translateY(0) rotate(0deg)' }, { transform: `translateY(${up(1)}px) rotate(${dir * -18}deg) scale(1.06)`, offset: .35 }, { transform: `translateY(${up(.4)}px) rotate(${dir * 14}deg)`, offset: .7 }, { transform: 'translateY(0) rotate(0deg)' }], { ...step, easing: 'ease-in-out' }), shadowHop()];
      case 'roll': // Panda und Kürbis kugeln über das Brett
        return [P([{ transform: 'translateY(0) rotate(0deg)' }, { transform: `translateY(${up(1)}px) rotate(${dir * 22}deg)`, offset: .5 }, { transform: 'translateY(0) rotate(0deg)' }], { ...step, easing: 'ease-in-out' }),
          P([{ rotate: '0deg' }, { rotate: `${dir * 360}deg` }], { duration: per * n, easing: M.bounce ? 'cubic-bezier(.3,1.2,.6,1)' : 'ease-in-out' })];
      case 'waddle': // Pinguin watschelt
        return [P([{ transform: `translateY(0) rotate(${-M.deg}deg)` }, { transform: `translateY(${up(1)}px) rotate(0deg)`, offset: .25 }, { transform: `translateY(0) rotate(${M.deg}deg)`, offset: .5 }, { transform: `translateY(${up(1)}px) rotate(0deg)`, offset: .75 }, { transform: `translateY(0) rotate(${-M.deg}deg)` }], step)];
      case 'gallop': // Hund und Einhorn galoppieren: zwei Sätze pro Feld
        return [P([
          { transform: 'translateY(0) rotate(0deg) scale(1)' }, { transform: `translateY(${up(1)}px) rotate(${-dir * 8}deg) scale(1.05,.97)`, offset: .3 },
          { transform: `translateY(${up(.2)}px) rotate(0deg)`, offset: .55 }, { transform: `translateY(${up(.55)}px) rotate(${dir * 6}deg)`, offset: .75 }, { transform: 'translateY(0) rotate(0deg) scale(1.1,.9)', offset: .95 }, { transform: 'translateY(0) scale(1)' },
        ], step), shadowHop()];
      case 'pounce': // Katze, Löwe, Wolf: ducken, langer flacher Satz, weich landen
        return [P([
          { transform: 'translateY(0) scale(1.12,.84)' }, { transform: `translateY(${up(1)}px) scale(${1 + M.str},${1 - M.str * .5}) rotate(${dir * (M.low ? 4 : 10)}deg)`, offset: .45 },
          { transform: 'translateY(0) scale(1.1,.88)', offset: .85 }, { transform: 'translateY(0) scale(1)' },
        ], { ...step, easing: 'ease-in-out' }), shadowHop()];
      case 'stomp': // Stiefel, Dino, Schloss: schwer anheben und aufstampfen
        return [P([
          { transform: 'translateY(0) scale(1)', easing: 'cubic-bezier(.3,0,.4,1)' }, { transform: `translateY(${up(1)}px) scale(.95,1.08)`, offset: .55, easing: 'cubic-bezier(.7,0,1,.6)' },
          { transform: `translateY(0) scale(${1 + M.sq},${1 - M.sq})`, offset: .8 }, { transform: 'translateY(0) scale(1)' },
        ], step), shadowHop()];
      case 'wiggle': // Krake: schlängelt sich mit Dehnen und Stauchen voran
        return [P([
          { transform: 'translateY(0) scale(1,1) skewX(0deg)' }, { transform: `translateY(${up(.6)}px) scale(.8,1.25) skewX(${dir * -10}deg)`, offset: .35 },
          { transform: `translateY(${up(1)}px) scale(1.2,.85) skewX(${dir * 8}deg)`, offset: .65 }, { transform: 'translateY(0) scale(1,1) skewX(0deg)' },
        ], { ...step, easing: 'ease-in-out' })];
      case 'strut': // Flamingo stolziert auf langen Beinen
        return [P([{ transform: 'translateY(0) scale(1,1) rotate(0deg)' }, { transform: `translateY(${up(1)}px) scale(.9,1.2) rotate(${dir * 6}deg)`, offset: .4 }, { transform: `translateY(${up(.3)}px) scale(.95,1.1)`, offset: .7 }, { transform: 'translateY(0) scale(1)' }], { ...step, easing: 'ease-in-out' }), shadowHop()];
      case 'robot': // Roboter: abgehackte Schritte wie ein Automat
        return [P([{ transform: 'translateY(0) rotate(0deg)' }, { transform: `translateY(${up(1)}px) rotate(${dir * 5}deg)`, offset: .34 }, { transform: `translateY(${up(1)}px) rotate(${-dir * 5}deg)`, offset: .67 }, { transform: 'translateY(0) rotate(0deg)' }], { ...step, easing: 'ease-in-out' })];
      case 'bounce': // Geldsack: springt wie ein Gummiball
        return [P([{ transform: 'translateY(0) scale(1.2,.8)', easing: 'cubic-bezier(.1,.8,.3,1)' }, { transform: `translateY(${up(1)}px) scale(.9,1.12) rotate(${dir * 6}deg)`, offset: .5, easing: 'cubic-bezier(.7,0,.9,.3)' }, { transform: 'translateY(0) scale(1.2,.8)' }], step), shadowHop()];
      default: // klassischer Hüpfer
        return [P([
          { transform: 'translateY(0) scale(1.08,.92)', easing: 'cubic-bezier(.2,.7,.35,1)' }, { transform: `translateY(${up(1)}px) scale(.94,1.08) rotate(${dir * 7}deg)`, offset: .46, easing: 'cubic-bezier(.55,0,.85,.35)' },
          { transform: 'translateY(0) scale(1.14,.86)', offset: .86 }, { transform: 'translateY(0) scale(1)' },
        ], step), shadowHop()];
    }
  },
  trail([x, y], emo, cell) {
    const d = document.createElement('div');
    d.className = 'trail emo';
    d.textContent = emo;
    d.style.transform = `translate(${x + (Math.random() - 0.5) * cell * 0.2}px, ${y + cell * 0.12}px)`;
    this.layer.appendChild(d);
    setTimeout(() => d.remove(), 800);
  },

  // Direkter Flug im Bogen (z. B. ins Gefängnis)
  async warp(pid, tile, jailed = false) {
    const rec = this.tokens.get(pid); if (!rec) return;
    const s = this.slotPos(tile, 0, 1, jailed);
    rec.el.style.zIndex = 20;
    const dur = 900 / speed.f;
    const a = rec.el.animate([{ transform: `translate(${rec.x}px, ${rec.y}px) scale(1)` }, { transform: `translate(${s.x}px, ${s.y}px) scale(${s.s})` }], { duration: dur, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
    rec.pawn.animate([{ transform: 'translateY(0) scale(1) rotate(0)' }, { transform: `translateY(-200px) scale(1.7) rotate(200deg)`, offset: 0.5 }, { transform: 'translateY(0) scale(1.3,.7) rotate(360deg)', offset: 0.92 }, { transform: 'translateY(0) scale(1) rotate(360deg)' }], { duration: dur, easing: 'ease-in-out' });
    sfx.whoosh();
    await a.finished.catch(() => {});
    rec.x = s.x; rec.y = s.y; rec.s = s.s;
    rec.el.style.transform = `translate(${s.x}px, ${s.y}px) scale(${s.s})`;
    a.cancel();
    rec.el.style.zIndex = '';
  },
};

export { tokenOf };
