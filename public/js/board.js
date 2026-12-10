// Spielbrett: DOM-Aufbau, Besitzer-Marken, Häuser, Spielfiguren und deren Hüpf-Animationen
import { mountCity } from './city.js';
import { TILES, GROUPS, TOKENS, fmt } from './data.js';
import { speed, sleep, rand, dust } from './fx.js';
import { sfx } from './sfx.js';

import { HOUSE3D, HOTEL3D, CAR_SVG, COP_SVG, PRISONER_SVG, CHEST_SVG, TRAIN_SVG, BULB_SVG, TAP_SVG, GEM_SVG, RING_SVG, qmark } from './art.js';

// Wie bewegt sich welche Figur? (alles andere hüpft)
const MOVE = {
  car: 'drive', moto: 'drive', train: 'drive',
  ship: 'sail', sail: 'sail', yacht: 'sail', shark: 'sail', octo: 'sail',
  plane: 'fly', heli: 'fly', rakete: 'fly', ufo: 'fly', dragon: 'fly', eagle: 'fly', bee: 'fly', ghost: 'fly', unicorn: 'fly',
};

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
      <div class="title"><span>MOGUL</span></div>
      <div class="deck chest"><i></i><i></i><i></i><b><span><em>${CHEST_SVG}</em>Gemeinschafts&shy;feld</span></b></div>
      <div class="deck chance"><i></i><i></i><i></i><b><span><em class="qm">?</em>Ereignis&shy;feld</span></b></div>
      <div class="pot" id="pot"></div>`;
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
      case 'go': return `<div class="cin"><div class="small">Sie erhalten<br>200 \uE000 Gehalt,<br>wenn Sie über Los gehen</div><div class="los">LOS</div></div>${ARROW_SVG}`;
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
      if (jailed) { const k = [[0, 0], [-.14, -.1], [.14, .1], [-.14, .12], [.14, -.12], [0, .2], [-.18, 0], [.18, 0]][i % 8]; return { x: cx + r.w * 0.16 + k[0] * u, y: cy - r.h * 0.17 + k[1] * u, s: n > 5 ? 0.52 : n > 3 ? 0.62 : 0.78 }; }
      const k = [[-.33, .06], [-.33, -.19], [-.33, -.44], [-.05, .08], [.2, .08], [.4, .08], [-.12, .3], [.22, .3]][i % 8];
      return { x: cx + k[0] * u, y: cy + k[1] * u, s: n > 6 ? 0.58 : 0.7 };
    }
    const sets = {
      1: [[0, 0]], 2: [[-.27, 0], [.27, 0]], 3: [[-.27, -.2], [.27, -.2], [0, .26]],
      4: [[-.27, -.24], [.27, -.24], [-.27, .26], [.27, .26]],
      5: [[-.3, -.26], [.3, -.26], [0, 0], [-.3, .28], [.3, .28]],
      6: [[-.3, -.28], [.3, -.28], [-.3, 0], [.3, 0], [-.3, .28], [.3, .28]],
      7: [[-.32, -.3], [0, -.3], [.32, -.3], [-.16, 0], [.16, 0], [-.32, .3], [.32, .3]],
      8: [[-.32, -.3], [0, -.3], [.32, -.3], [-.32, 0], [.32, 0], [-.32, .3], [0, .3], [.32, .3]],
    };
    const k = sets[Math.min(n, 8)][i % 8];
    const wide = r.w > r.h;
    return { x: cx + k[0] * (wide ? r.w * 0.75 : u * 1.1), y: cy + k[1] * (wide ? u * 1.1 : r.h * 0.75), s: n > 1 ? (n > 6 ? 0.52 : n > 3 ? 0.68 : 0.8) : 1 };
  },

  // ───── Figuren ─────
  addToken(p) {
    const el = document.createElement('div');
    el.className = 'token skin-' + (p.skin || 'silver') + ' tk-' + p.token;
    el.style.setProperty('--c', p.color);
    el.innerHTML = `<div class="shadow"></div><div class="base"></div><div class="pawn"><i class="tfx"></i><span>${tokenOf(p.token).emoji}</span></div>`;
    this.layer.appendChild(el);
    const rec = { el, pawn: el.querySelector('.pawn'), shadow: el.querySelector('.shadow'), token: p.token, x: 0, y: 0, s: 1 };
    el.dataset.move = MOVE[p.token] || 'hop';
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

  // Feld für Feld hüpfen – Fahrzeuge fahren, Flieger fliegen, Schiffe schippern
  async hop(pid, path, { back = false } = {}) {
    const rec = this.tokens.get(pid); if (!rec) return;
    const mode = MOVE[rec.token];
    if (mode && !back && path.length > 1) return this.glide(rec, path, mode);
    const per = Math.max(110, 250 - path.length * 6) / speed.f;
    rec.el.style.zIndex = 20;
    let i = 0;
    for (const tid of path) {
      const r = this.tileRect(tid);
      const tx = r.x + r.w / 2, ty = r.y + r.h / 2;
      const hopH = parseFloat(getComputedStyle(this.grid).getPropertyValue('--cell')) || 50;
      const a = rec.el.animate([{ transform: `translate(${rec.x}px, ${rec.y}px) scale(1)` }, { transform: `translate(${tx}px, ${ty}px) scale(1)` }], { duration: per, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' });
      // Echter Bogen: schnell hoch, oben kurz schweben, beschleunigt runter – mit Neigung in Laufrichtung und Stauchen beim Landen
      const lean = Math.abs(tx - rec.x) > 2 ? Math.sign(tx - rec.x) * 7 : 0, last = i === path.length - 1, up = -hopH * (last ? 0.68 : 0.55);
      rec.pawn.animate([
        { transform: 'translateY(0) scale(1.08,.92) rotate(0deg)', easing: 'cubic-bezier(.2,.7,.35,1)' },
        { transform: `translateY(${up}px) scale(.94,1.08) rotate(${lean}deg)`, offset: 0.46, easing: 'cubic-bezier(.55,0,.85,.35)' },
        { transform: `translateY(0) scale(${last ? 1.24 : 1.14},${last ? .78 : .86}) rotate(0deg)`, offset: 0.86, easing: 'cubic-bezier(.2,.9,.3,1.3)' },
        { transform: 'translateY(0) scale(1,1) rotate(0deg)' },
      ], { duration: per * (last ? 1.12 : 1) });
      rec.shadow?.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.5)', opacity: .35, offset: 0.46 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.86 }, { transform: 'scale(1)', opacity: 1 }], { duration: per });
      sfx.hop(i++);
      await a.finished.catch(() => {});
      rec.x = tx; rec.y = ty;
      rec.el.style.transform = `translate(${tx}px, ${ty}px) scale(1)`;
      a.cancel();
      this.pulse(tid);
    }
    sfx.land();
    // Landen: Staubwölkchen unter der Figur
    const sb = (rec.shadow || rec.el).getBoundingClientRect();
    if (sb.width) dust(sb.left + sb.width / 2, sb.top + sb.height / 2);
    rec.el.style.zIndex = '';
  },

  // Durchgehende Fahrt über alle Felder (ein einziger, flüssiger Weg)
  async glide(rec, path, mode) {
    const n = path.length;
    const per = Math.max(mode === 'fly' ? 120 : 105, 230 - n * 7) / speed.f;
    const dur = per * n + (mode === 'fly' ? 260 / speed.f : 0);
    const cell = parseFloat(getComputedStyle(this.grid).getPropertyValue('--cell')) || 50;
    const pts = [[rec.x, rec.y], ...path.map((tid) => { const r = this.tileRect(tid); return [r.x + r.w / 2, r.y + r.h / 2]; })];
    rec.el.style.zIndex = 20;
    rec.el.classList.add('moving', 'mv-' + mode);
    const a = rec.el.animate(pts.map(([x, y], k) => ({ transform: `translate(${x}px, ${y}px) scale(1)`, offset: k / n })), { duration: dur, easing: mode === 'fly' ? 'cubic-bezier(.45,0,.4,1)' : 'cubic-bezier(.35,0,.45,1)', fill: 'forwards' });
    const anims = [a];
    if (mode === 'drive') {
      sfx.vroom();
      anims.push(rec.pawn.animate([
        { transform: 'translateY(0) rotate(0deg)' }, { transform: `translateY(${-cell * 0.035}px) rotate(-2.5deg)` },
        { transform: 'translateY(0) rotate(0deg)' }, { transform: `translateY(${-cell * 0.02}px) rotate(1.5deg)` }, { transform: 'translateY(0) rotate(0deg)' },
      ], { duration: 170, iterations: Infinity }));
    } else if (mode === 'sail') {
      sfx.splash();
      anims.push(rec.pawn.animate([
        { transform: 'translateY(0) rotate(-6deg)' }, { transform: `translateY(${-cell * 0.06}px) rotate(5deg)` }, { transform: 'translateY(0) rotate(-6deg)' },
      ], { duration: 520, iterations: Infinity, easing: 'ease-in-out' }));
    } else {
      sfx.wings();
      const up = -cell * 0.62;
      anims.push(rec.pawn.animate([
        { transform: 'translateY(0) scale(1)' },
        { transform: `translateY(${up}px) scale(1.16) rotate(-6deg)`, offset: 0.16 },
        { transform: `translateY(${up * 0.82}px) scale(1.16) rotate(3deg)`, offset: 0.4 },
        { transform: `translateY(${up}px) scale(1.16) rotate(-3deg)`, offset: 0.65 },
        { transform: `translateY(${up * 0.9}px) scale(1.14) rotate(2deg)`, offset: 0.84 },
        { transform: 'translateY(0) scale(1.15,.85)', offset: 0.95 },
        { transform: 'translateY(0) scale(1)' },
      ], { duration: dur, easing: 'ease-in-out' }));
      anims.push(rec.shadow?.animate([
        { transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.45)', opacity: .35, offset: 0.16 },
        { transform: 'scale(.5)', opacity: .4, offset: 0.84 }, { transform: 'scale(1)', opacity: 1, offset: 0.95 }, { transform: 'scale(1)', opacity: 1 },
      ], { duration: dur, easing: 'ease-in-out' }));
    }
    // Felder beim Überfahren aufleuchten lassen, Spuren hinterlassen
    const timers = path.map((tid, k) => setTimeout(() => {
      this.pulse(tid);
      if (mode !== 'fly') this.trail(pts[k + 1], mode, cell);
      if (mode === 'drive' && k % 2) sfx.hop(k);
    }, (dur * (k + 1)) / n - 20));
    await a.finished.catch(() => {});
    timers.forEach(clearTimeout);
    const [tx, ty] = pts[n];
    rec.x = tx; rec.y = ty;
    rec.el.style.transform = `translate(${tx}px, ${ty}px) scale(1)`;
    anims.forEach((x) => x?.cancel());
    rec.el.classList.remove('moving', 'mv-' + mode);
    sfx.land();
    rec.el.style.zIndex = '';
  },
  trail([x, y], mode, cell) {
    const d = document.createElement('div');
    d.className = 'trail ' + mode;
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
