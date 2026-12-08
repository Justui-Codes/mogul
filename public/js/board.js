// Spielbrett: DOM-Aufbau, Besitzer-Marken, Häuser, Spielfiguren und deren Hüpf-Animationen
import { TILES, GROUPS, TOKENS, fmt } from './data.js';
import { speed, sleep, rand } from './fx.js';
import { sfx } from './sfx.js';

const HOUSE = '<svg class="house" viewBox="0 0 20 20"><path d="M2 10 L10 2 L18 10 V18 H2 Z" fill="#2fb344" stroke="#0b5c1c" stroke-width="1.6" stroke-linejoin="round"/><rect x="8" y="12" width="4" height="6" fill="#0b5c1c"/></svg>';
const HOTEL = '<svg class="house hotel" viewBox="0 0 30 24"><rect x="2" y="3" width="26" height="19" rx="2.5" fill="#e5383b" stroke="#7a0f18" stroke-width="1.6"/><rect x="6" y="7" width="4" height="4" fill="#ffe9a8"/><rect x="13" y="7" width="4" height="4" fill="#ffe9a8"/><rect x="20" y="7" width="4" height="4" fill="#ffe9a8"/><rect x="12" y="14" width="6" height="8" fill="#7a0f18"/></svg>';

const sideOf = (id) => (id % 10 === 0 ? 'corner' : id < 10 ? 'bottom' : id < 20 ? 'left' : id < 30 ? 'top' : 'right');
function gridPos(id) {
  if (id <= 10) return [11 - id, 11];
  if (id <= 20) return [1, 11 - (id - 10)];
  if (id <= 30) return [1 + (id - 20), 1];
  return [11, 1 + (id - 30)];
}

// Klassische Feld-Symbole (eigene Zeichnungen)
export const CHEST_SVG = '<svg class="chest-ic" viewBox="0 0 40 32"><path d="M4 14 Q4 3 20 3 Q36 3 36 14 Z" fill="#2f6fd6" stroke="#0d2c66" stroke-width="2"/><rect x="4" y="14" width="32" height="15" rx="2" fill="#3b82f6" stroke="#0d2c66" stroke-width="2"/><rect x="4" y="12.5" width="32" height="3.5" fill="#f4c430" stroke="#0d2c66" stroke-width="1"/><rect x="17" y="11" width="6" height="9" rx="1" fill="#f4c430" stroke="#0d2c66" stroke-width="1.5"/><circle cx="20" cy="16" r="1.2" fill="#0d2c66"/><circle cx="11" cy="8" r="2.2" fill="#ffd84d" stroke="#a07800"/><circle cx="28" cy="7" r="2.2" fill="#ffd84d" stroke="#a07800"/></svg>';
const TRAIN_SVG = '<svg class="train-ic" viewBox="0 0 48 30"><rect x="16" y="6" width="22" height="14" rx="1.5" fill="#222"/><rect x="38" y="2" width="8" height="18" rx="1" fill="#222"/><rect x="40" y="5" width="4" height="5" fill="#cfe5d0"/><rect x="20" y="1" width="4" height="6" fill="#222"/><path d="M6 12 h10 v8 h-10 l-4 4 v-12 z" fill="#222"/><circle cx="12" cy="24" r="4" fill="#222" stroke="#cfe5d0" stroke-width="1.5"/><circle cx="24" cy="24" r="4.5" fill="#222" stroke="#cfe5d0" stroke-width="1.5"/><circle cx="36" cy="24" r="4.5" fill="#222" stroke="#cfe5d0" stroke-width="1.5"/></svg>';
const ARROW_SVG = '<svg class="go-arrow" viewBox="0 0 100 30"><path d="M2 15 L28 2 V9 H98 V21 H28 V28 Z" fill="#e2231a" stroke="#8a0e08" stroke-width="2" stroke-linejoin="round"/></svg>';
const ICONS = { chest: CHEST_SVG, chance: '<span class="qm">?</span>', rail: TRAIN_SVG };
const TAX_ICON = { 4: '<span class="dia">◆</span>', 38: '<span class="ring">💍</span>' };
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
        return tin(`<div class="band" style="--g:${g}"><div class="hs"></div></div><div class="tname">${t.label}</div><div class="tprice">${t.price} €</div>`) + common;
      case 'rail':
        return tin(`<div class="tname">${t.label}</div><div class="ticon">${ICONS.rail}</div><div class="tprice">${t.price} €</div>`) + common;
      case 'util':
        return tin(`<div class="tname">${t.label}</div><div class="ticon">${t.icon}</div><div class="tprice">${t.price} €</div>`) + common;
      case 'tax':
        return tin(`<div class="tname">${t.label}</div><div class="ticon">${TAX_ICON[t.id] || '◆'}</div><div class="tprice">Zahlen Sie<br>${t.amount} €</div>`);
      case 'chest': case 'chance':
        return tin(`<div class="tname">${t.label}</div><div class="ticon big">${ICONS[t.type]}</div><div class="tprice"></div>`);
      case 'go': return `<div class="cin"><div class="small">Sie erhalten<br>200 € Gehalt,<br>wenn Sie über Los gehen</div><div class="los">LOS</div></div>${ARROW_SVG}`;
      case 'jail': return '<div class="cell"><div class="bars"></div><div class="lbl">Im<br>Gefängnis</div></div><div class="nur">Nur zu</div><div class="besuch">Besuch</div>';
      case 'parking': return '<div class="cin"><div class="lbl">Frei</div><div class="ticon">🚗</div><div class="lbl">Parken</div></div>';
      case 'gotojail': return '<div class="cin"><div class="lbl">Gehen Sie in das</div><div class="ticon">👮</div><div class="lbl">Gefängnis</div></div>';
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
  setHouses(tile, h, animate = true) {
    const hs = this.els[tile]?.querySelector('.hs'); if (!hs) return;
    const old = Number(hs.dataset.h || 0);
    if (old === h) return;
    hs.dataset.h = h;
    if (h === 5) { hs.innerHTML = HOTEL; return; }
    if (old === 5 || h < old) { hs.innerHTML = HOUSE.repeat(h); return; }
    if (!animate) { hs.innerHTML = HOUSE.repeat(h); return; }
    hs.insertAdjacentHTML('beforeend', HOUSE.repeat(h - old));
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
      if (jailed) { const k = [[0, 0], [-.14, -.1], [.14, .1], [-.14, .12], [.14, -.12], [0, .2]][i % 6]; return { x: cx + r.w * 0.16 + k[0] * u, y: cy - r.h * 0.17 + k[1] * u, s: n > 3 ? 0.62 : 0.78 }; }
      const k = [[-.33, .06], [-.33, -.19], [-.33, -.44], [-.05, .08], [.2, .08], [.4, .08]][i % 6];
      return { x: cx + k[0] * u, y: cy + k[1] * u, s: 0.7 };
    }
    const sets = {
      1: [[0, 0]], 2: [[-.27, 0], [.27, 0]], 3: [[-.27, -.2], [.27, -.2], [0, .26]],
      4: [[-.27, -.24], [.27, -.24], [-.27, .26], [.27, .26]],
      5: [[-.3, -.26], [.3, -.26], [0, 0], [-.3, .28], [.3, .28]],
      6: [[-.3, -.28], [.3, -.28], [-.3, 0], [.3, 0], [-.3, .28], [.3, .28]],
    };
    const k = sets[Math.min(n, 6)][i % 6];
    const wide = r.w > r.h;
    return { x: cx + k[0] * (wide ? r.w * 0.75 : u * 1.1), y: cy + k[1] * (wide ? u * 1.1 : r.h * 0.75), s: n > 1 ? (n > 3 ? 0.68 : 0.8) : 1 };
  },

  // ───── Figuren ─────
  addToken(p) {
    const el = document.createElement('div');
    el.className = 'token';
    el.style.setProperty('--c', p.color);
    el.innerHTML = `<div class="shadow"></div><div class="base"></div><div class="pawn"><span>${tokenOf(p.token).emoji}</span></div>`;
    this.layer.appendChild(el);
    const rec = { el, pawn: el.querySelector('.pawn'), x: 0, y: 0, s: 1 };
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

  // Feld für Feld hüpfen
  async hop(pid, path, { back = false } = {}) {
    const rec = this.tokens.get(pid); if (!rec) return;
    const per = Math.max(110, 250 - path.length * 6) / speed.f;
    rec.el.style.zIndex = 20;
    let i = 0;
    for (const tid of path) {
      const r = this.tileRect(tid);
      const tx = r.x + r.w / 2, ty = r.y + r.h / 2;
      const hopH = parseFloat(getComputedStyle(this.grid).getPropertyValue('--cell')) || 50;
      const a = rec.el.animate([{ transform: `translate(${rec.x}px, ${rec.y}px) scale(1)` }, { transform: `translate(${tx}px, ${ty}px) scale(1)` }], { duration: per, easing: 'ease-in-out', fill: 'forwards' });
      rec.pawn.animate([
        { transform: 'translateY(0) scale(1,1)' },
        { transform: `translateY(${-hopH * 0.55}px) scale(.9,1.14)`, offset: 0.45 },
        { transform: 'translateY(0) scale(1.18,.82)', offset: 0.88 },
        { transform: 'translateY(0) scale(1,1)' },
      ], { duration: per, easing: 'ease-out' });
      sfx.hop(i++);
      await a.finished.catch(() => {});
      rec.x = tx; rec.y = ty;
      rec.el.style.transform = `translate(${tx}px, ${ty}px) scale(1)`;
      a.cancel();
      this.pulse(tid);
    }
    sfx.land();
    rec.el.style.zIndex = '';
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
