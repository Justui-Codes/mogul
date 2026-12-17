// Stadt in der Brettmitte: gezeichnete Stadtkarte (Ringstraße, Park mit Teich, Platz mit Brunnen)
// und – abschaltbar über „Stadtleben“ im Menü – fahrende Autos, Fußgänger und vorbeifliegende Vögel.
import { ls } from './net.js';
import { isCalm, onCalm } from './power.js';

const R = { x: 7, y: 7, w: 86, h: 86, r: 9 }; // Ringstraße (in % der Brettmitte)
const CAR_COLORS = ['#e2231a', '#2f6fdf', '#f5b70a', '#1f9d55', '#7c3aed', '#f97316'];
const SKIN = ['#f6cfa6', '#e0ac69', '#c68642', '#8d5524'];
const SHIRT = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316', '#0ea5e9'];

export const cityOn = () => ls.get('mogul.city') !== false;

// Punkt auf dem Rechteck mit runden Ecken: d = Strecke ab oben links (nach dem Bogen), off = seitlicher Abstand
function pathLen(o = 0) { const r = R.r + o; return 2 * (R.w - 2 * R.r) + 2 * (R.h - 2 * R.r) + 2 * Math.PI * r; }
function ptAt(d, o = 0) {
  const r = R.r + o, sw = R.w - 2 * R.r, sh = R.h - 2 * R.r, arc = (Math.PI / 2) * r;
  const L = pathLen(o); d = ((d % L) + L) % L;
  const x0 = R.x + R.r, y0 = R.y + R.r, x1 = R.x + R.w - R.r, y1 = R.y + R.h - R.r;
  const seg = [
    [sw, (t) => [x0 + t, y0 - r, 0]],
    [arc, (t) => { const a = -Math.PI / 2 + t / r; return [x1 + r * Math.cos(a), y0 + r * Math.sin(a), (a + Math.PI / 2) * 180 / Math.PI]; }],
    [sh, (t) => [x1 + r, y0 + t, 90]],
    [arc, (t) => { const a = t / r; return [x1 + r * Math.cos(a), y1 + r * Math.sin(a), 90 + a * 180 / Math.PI]; }],
    [sw, (t) => [x1 - t, y1 + r, 180]],
    [arc, (t) => { const a = Math.PI / 2 + t / r; return [x0 + r * Math.cos(a), y1 + r * Math.sin(a), 180 + (t / r) * 180 / Math.PI]; }],
    [sh, (t) => [x0 - r, y1 - t, 270]],
    [arc, (t) => { const a = Math.PI + t / r; return [x0 + r * Math.cos(a), y0 + r * Math.sin(a), 270 + (t / r) * 180 / Math.PI]; }],
  ];
  for (const [len, f] of seg) { if (d <= len) return f(d); d -= len; }
  return seg[0][1](0);
}

const tree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="2.4" cy=".5" fill="rgba(0,0,0,.18)"/><circle r="2.2" fill="#4caf50"/><circle r="1.4" cx="-.6" cy="-.6" fill="#6fcf5e"/></g>`;
const block = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".6" fill="${c}" stroke="rgba(0,0,0,.18)" stroke-width=".25"/><rect x="${x + .6}" y="${y + .6}" width="${w - 1.2}" height="${h - 1.2}" rx=".4" fill="rgba(255,255,255,.22)"/>`;

const MAP = `<svg class="city-map" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
<rect x="${R.x}" y="${R.y}" width="${R.w}" height="${R.h}" rx="${R.r}" fill="none" stroke="#e8e2d4" stroke-width="7.4"/>
<rect x="${R.x}" y="${R.y}" width="${R.w}" height="${R.h}" rx="${R.r}" fill="none" stroke="#8d939c" stroke-width="5"/>
<rect x="${R.x}" y="${R.y}" width="${R.w}" height="${R.h}" rx="${R.r}" fill="none" stroke="#fff" stroke-width=".35" stroke-dasharray="1.6 1.6" opacity=".9"/>
<g opacity=".55">
${block(14, 14, 9, 6, '#f3c9a8')}${block(25, 13, 7, 8, '#cfe0f5')}${block(14, 23, 6, 7, '#f5e3a8')}
${block(70, 72, 8, 7, '#f3c9a8')}${block(80, 70, 6, 9, '#d8cff5')}${block(72, 81, 13, 5, '#cfe0f5')}
${block(62, 13, 6, 6, '#f5e3a8')}${block(13, 62, 6, 6, '#d8cff5')}
</g>
<g>
<ellipse cx="24" cy="78" rx="9" ry="6" fill="#8fd0f2" stroke="#5aa9d6" stroke-width=".5"/>
<ellipse cx="22" cy="76.6" rx="4" ry="1.6" fill="rgba(255,255,255,.45)"/>
<path d="M14 70 Q20 66 30 69" stroke="#d9cfb6" stroke-width="1.1" fill="none" stroke-linecap="round"/>
${tree(14, 86)}${tree(33, 84, .9)}${tree(13, 72, .8)}${tree(36, 73, .85)}
</g>
<g>
<circle cx="78" cy="24" r="7.5" fill="#e8e2d4" stroke="#cfc6b2" stroke-width=".4"/>
<circle cx="78" cy="24" r="3.4" fill="#8fd0f2" stroke="#9aa3ad" stroke-width=".7"/>
<circle cx="78" cy="24" r="1" fill="#fff"/>
${tree(68, 15, .8)}${tree(88, 33, .8)}${tree(88, 15, .75)}${tree(68, 33, .75)}
</g>
${tree(3.2, 3.2, .7)}${tree(96.8, 3.2, .7)}${tree(3.2, 96.8, .7)}${tree(96.8, 96.8, .7)}${tree(50, 2.6, .55)}${tree(50, 97.4, .55)}${tree(2.6, 50, .55)}${tree(97.4, 50, .55)}
</svg>`;

const carSvg = (c) => `<svg viewBox="0 0 20 10" aria-hidden="true"><rect x="1" y="1" width="18" height="8" rx="2.6" fill="${c}" stroke="rgba(0,0,0,.45)" stroke-width=".6"/><rect x="11" y="2.1" width="4.2" height="5.8" rx="1" fill="#cdeeff"/><rect x="4.4" y="2.4" width="3" height="5.2" rx=".8" fill="#9fd1ee"/><rect x="18" y="2" width="1.2" height="1.6" rx=".4" fill="#fff6b0"/><rect x="18" y="6.4" width="1.2" height="1.6" rx=".4" fill="#fff6b0"/></svg>`;
const walkerSvg = (skin, shirt) => `<svg viewBox="0 0 10 10" aria-hidden="true"><ellipse cx="5" cy="5" rx="3.6" ry="2.4" fill="${shirt}" stroke="rgba(0,0,0,.35)" stroke-width=".4"/><circle cx="5.4" cy="5" r="1.7" fill="${skin}" stroke="rgba(0,0,0,.3)" stroke-width=".3"/></svg>`;
const birdSvg = `<svg viewBox="0 0 20 12" aria-hidden="true"><path class="wing" d="M10 6 Q5 0 0 3 Q5 4 10 7 Q15 4 20 3 Q15 0 10 6 Z" fill="#33363d"/><ellipse cx="10" cy="6.6" rx="1.3" ry="2.4" fill="#2a2d33"/></svg>`;

const C = { root: null, layer: null, movers: [], raf: 0, last: 0, birdT: 0, W: 0, H: 0, ro: null };
const FRAME_MS = 33; // höchstens ~30 Bilder pro Sekunde – für Autos im Schritttempo reicht das, und der Akku dankt es
const measure = () => { if (C.layer) { C.W = C.layer.clientWidth; C.H = C.layer.clientHeight; } };

export function mountCity(center) {
  stopCity();
  const map = document.createElement('div');
  map.className = 'city';
  map.innerHTML = MAP;
  center.prepend(map);
  const layer = document.createElement('div');
  layer.className = 'city-life';
  map.append(layer);
  C.root = map; C.layer = layer; C.movers = [];
  C.ro = new ResizeObserver(measure); C.ro.observe(layer);
  const L0 = pathLen(0);
  const add = (cls, html, d, speed, off) => { const el = document.createElement('i'); el.className = cls; el.innerHTML = html; layer.append(el); C.movers.push({ el, d, speed, off }); };
  // Autos fahren in beiden Richtungen (rechts und links der Mittellinie)
  for (let i = 0; i < 6; i++) add('city-car', carSvg(CAR_COLORS[i]), (L0 / 6) * i + Math.random() * 6, (i % 2 ? -1 : 1) * (7 + Math.random() * 3), i % 2 ? -1.2 : 1.2);
  // Fußgänger auf dem Gehweg
  for (let i = 0; i < 7; i++) add('city-walker', walkerSvg(SKIN[i % SKIN.length], SHIRT[i % SHIRT.length]), Math.random() * L0, (Math.random() < .5 ? -1 : 1) * (1 + Math.random() * .7), (i % 2 ? 3.3 : -3.3));
  applyCity();
}

export function applyCity() {
  if (!C.root) return;
  const on = cityOn();
  C.root.classList.toggle('alive', on);
  cancelAnimationFrame(C.raf); C.raf = 0;
  if (on && !isCalm()) { C.last = performance.now(); C.raf = requestAnimationFrame(tick); }
}

export function stopCity() { cancelAnimationFrame(C.raf); C.raf = 0; C.ro?.disconnect(); C.ro = null; C.root = null; C.layer = null; C.movers = []; }

// Ruht das Spiel (Hintergrund, Fenster offen, lange keine Eingabe), steht auch der Verkehr still
onCalm((c) => {
  if (!C.root) return;
  for (const a of C.layer?.getAnimations() || []) { if (c) a.pause(); else a.play(); }
  if (c) { cancelAnimationFrame(C.raf); C.raf = 0; } else applyCity();
});

function tick(now) {
  if (!C.root || !C.root.isConnected) { stopCity(); return; }
  C.raf = requestAnimationFrame(tick);
  if (now - C.last < FRAME_MS) return;
  const dt = Math.min(0.1, (now - C.last) / 1000); C.last = now;
  if (!C.W) measure();
  const kx = C.W / 100, ky = C.H / 100;
  for (const m of C.movers) {
    m.d += m.speed * dt;
    const [x, y] = ptAt(m.d, m.off), [x2, y2] = ptAt(m.d + Math.sign(m.speed) * .5, m.off);
    const a = Math.atan2(y2 - y, x2 - x) * 180 / Math.PI;
    // nur transform (keine left/top): der Browser muss das Brett nicht jedes Mal neu berechnen
    m.el.style.transform = `translate(${(x * kx).toFixed(1)}px, ${(y * ky).toFixed(1)}px) translate(-50%, -50%) rotate(${a.toFixed(1)}deg)`;
  }
  C.birdT -= dt;
  if (C.birdT <= 0) { C.birdT = 14 + Math.random() * 16; flock(); }
}

// Ein kleiner Vogelschwarm fliegt quer über das Brett
function flock() {
  if (!C.layer) return;
  const fromLeft = Math.random() < .5, y0 = 15 + Math.random() * 70, y1 = 15 + Math.random() * 70;
  const ang = Math.atan2(y1 - y0, fromLeft ? 120 : -120) * 180 / Math.PI;
  const n = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const b = document.createElement('i');
    b.className = 'city-bird'; b.innerHTML = birdSvg;
    const dx = -i * 4, dy = (i % 2 ? 1 : -1) * i * 2.2;
    b.style.setProperty('--wing', (0.22 + Math.random() * .08) + 's');
    C.layer.append(b);
    const px = (v) => ((v / 100) * (C.W || 1)).toFixed(1) + 'px', py = (v) => ((v / 100) * (C.H || 1)).toFixed(1) + 'px';
    const a = b.animate([
      { transform: `translate(${px(fromLeft ? -8 + dx : 108 - dx)}, ${py(y0 + dy)}) translate(-50%,-50%) rotate(${ang + 90}deg)` },
      { transform: `translate(${px(fromLeft ? 108 + dx : -8 - dx)}, ${py(y1 + dy)}) translate(-50%,-50%) rotate(${ang + 90}deg)` },
    ], { duration: 7000 + Math.random() * 2000, delay: i * 140, easing: 'linear', fill: 'both' });
    a.onfinish = () => b.remove();
  }
}
