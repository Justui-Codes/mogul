// Partikel (Konfetti, Münzen, Funken) auf einem Canvas + DOM-Effekte (schwebende Zahlen, fliegende Münzen, Stempel)
export const speed = { f: 1 };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms / speed.f));
export const rand = (a, b) => a + Math.random() * (b - a);

const cv = document.getElementById('fx');
const g = cv.getContext('2d');
let dpr = 1, parts = [], running = false, last = 0, VW = innerWidth, VH = innerHeight;

// Größe nach der echten Canvas-Fläche richten (iPad-Home-Bildschirm-Apps melden innerHeight beim Start oft falsch)
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  VW = cv.clientWidth || innerWidth; VH = cv.clientHeight || innerHeight;
  cv.width = Math.floor(VW * dpr); cv.height = Math.floor(VH * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
const fit = () => { if (Math.abs((cv.clientWidth || innerWidth) - VW) > 1 || Math.abs((cv.clientHeight || innerHeight) - VH) > 1) resize(); };
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 300));
window.visualViewport?.addEventListener('resize', resize);
resize(); setTimeout(resize, 500);

const CONFETTI = ['#ff4d6d', '#ffcc33', '#34d98a', '#4d8dff', '#c77dff', '#ff9d1c', '#2ad4ff', '#fff'];

function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
  if (!parts.length || t - (loop.chk || 0) > 500) { loop.chk = t; fit(); }
  g.clearRect(0, 0, VW, VH);
  for (const p of parts) {
    p.life -= dt;
    p.vy += p.g * dt * 60; p.vx *= p.drag; p.vy *= p.drag;
    p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.rot += p.vr * dt * 60;
    const a = Math.max(0, Math.min(1, p.life / (p.max * 0.35)));
    g.globalAlpha = a;
    g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
    switch (p.shape) {
      case 'coin': {
        const sx = Math.abs(Math.cos(p.rot * 2.2));
        g.scale(Math.max(0.15, sx), 1);
        g.beginPath(); g.arc(0, 0, p.size, 0, 7); g.fillStyle = '#ffcc33'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#b27300'; g.stroke();
        g.fillStyle = '#b27300'; g.font = `900 ${p.size * 1.2}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', 0, 1);
        break;
      }
      case 'note': {
        const sx = Math.max(0.25, Math.abs(Math.cos(p.rot * 1.3)));
        g.scale(1, sx);
        g.fillStyle = p.color; g.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.strokeRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
        g.strokeRect(-p.size * 0.8, -p.size * 0.38, p.size * 1.6, p.size * 0.76);
        break;
      }
      case 'circle': g.beginPath(); g.arc(0, 0, p.size, 0, 7); g.fillStyle = p.color; g.fill(); break;
      case 'star':
        g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? p.size * 0.35 : p.size; g.lineTo(Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r); }
        g.closePath(); g.fillStyle = p.color; g.fill(); break;
      case 'spark': g.fillStyle = p.color; g.fillRect(-p.size * 2, -1, p.size * 4, 2); break;
      default: g.fillStyle = p.color; g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
    }
    g.restore();
  }
  g.globalAlpha = 1;
  parts = parts.filter((p) => p.life > 0 && p.y < VH + 80);
  if (parts.length) requestAnimationFrame(loop); else { running = false; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(dpr, 0, 0, dpr, 0, 0); }
}
function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }

export function burst(x, y, o = {}) {
  const { n = 30, colors = CONFETTI, speed: sp = 7, gravity = 0.22, life = 1.4, size = 8, shape = 'rect', spread = Math.PI * 2, angle = -Math.PI / 2, drag = 0.985 } = o;
  for (let i = 0; i < n; i++) {
    const a = angle + (Math.random() - 0.5) * spread, v = sp * (0.35 + Math.random() * 0.75);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.35, size: size * (0.7 + Math.random() * 0.6),
      life: life * (0.7 + Math.random() * 0.6), max: life, color: colors[(Math.random() * colors.length) | 0], shape, g: gravity, drag });
  }
  if (parts.length > 700) parts.splice(0, parts.length - 700);
  kick();
}
export const confetti = (x, y, n = 60) => burst(x, y, { n, speed: 11, spread: Math.PI * 1.3, life: 2.2, size: 11 });
export const coinBurst = (x, y, n = 16) => burst(x, y, { n, shape: 'note', speed: 9, spread: Math.PI * 1.1, gravity: 0.25, size: 14, life: 1.8, colors: ['#efe2b8', '#9fd49a', '#7fb4e8', '#f6a04d'] });
export const sparkle = (x, y, n = 14, colors = ['#fff', '#ffe066', '#9be7ff']) => burst(x, y, { n, shape: 'star', speed: 5, gravity: 0.03, size: 7, life: 0.9, colors, drag: 0.94 });
export const dust = (x, y) => burst(x, y, { n: 10, shape: 'circle', speed: 3, spread: Math.PI, angle: -Math.PI / 2, gravity: 0.05, size: 5, life: 0.7, colors: ['#e8dcc4', '#cbbd9c'], drag: 0.93 });
export function confettiRain(ms = 4000) {
  const t0 = performance.now();
  const iv = setInterval(() => {
    if (performance.now() - t0 > ms) return clearInterval(iv);
    for (let i = 0; i < 3; i++) burst(rand(0, VW), -10, { n: 4, speed: 2, spread: 1, angle: Math.PI / 2, gravity: 0.08, life: 4, size: 11, drag: 0.995 });
  }, 90);
}
export function fireworks(n = 6) {
  for (let i = 0; i < n; i++) setTimeout(() => {
    const x = rand(VW * 0.15, VW * 0.85), y = rand(VH * 0.12, VH * 0.5);
    const c = [['#ff4d6d', '#ffb3c1'], ['#ffcc33', '#fff3b0'], ['#2ad4ff', '#b9f0ff'], ['#c77dff', '#e6c8ff']][i % 4];
    burst(x, y, { n: 46, shape: 'circle', speed: 7.5, gravity: 0.07, size: 4, life: 1.5, colors: c, drag: 0.955 });
    burst(x, y, { n: 14, shape: 'star', speed: 4, gravity: 0.05, size: 8, life: 1.2, colors: ['#fff'], drag: 0.95 });
  }, i * 380 / speed.f);
}

// ───────── DOM-Effekte ─────────
export function floatText(x, y, text, cls = '') {
  const el = document.createElement('div');
  el.className = 'floattxt ' + cls; el.textContent = text;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}

export function center(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// Münzen fliegen im Bogen von A nach B
// Spielgeld wie im Original: Scheine in den klassischen Farben
export const NOTES = [
  { v: 500, c: '#f6a04d' }, { v: 100, c: '#efe2b8' }, { v: 50, c: '#7fb4e8' },
  { v: 20, c: '#9fd49a' }, { v: 10, c: '#fff08a' }, { v: 5, c: '#f7b7c8' }, { v: 1, c: '#f4f4f0' },
];
export function notesFor(amount, max = 8) {
  const out = []; let rest = Math.max(0, Math.round(amount || 0));
  for (const n of NOTES) { while (rest >= n.v && out.length < max) { out.push(n); rest -= n.v; } }
  return out.length ? out : [NOTES[6]];
}
export function flyCoins(a, b, n = 6, onArrive, amount) {
  const done = [];
  const cx = (a.x + b.x) / 2 + rand(-60, 60), cy = Math.min(a.y, b.y) - rand(60, 140);
  const notes = amount ? notesFor(amount, Math.max(1, n)) : null;
  const cnt = notes ? notes.length : n;
  for (let i = 0; i < cnt; i++) {
    const el = document.createElement('div');
    if (notes) { el.className = 'note'; el.style.setProperty('--nc', notes[i].c); el.textContent = notes[i].v; }
    else el.className = 'coin';
    document.body.appendChild(el);
    const frames = [];
    const ox = rand(-14, 14), oy = rand(-14, 14), r0 = rand(-25, 25);
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, u = 1 - t;
      const spin = notes ? `rotate(${r0 + Math.sin(t * Math.PI * 2) * 22}deg) rotateX(${Math.sin(t * Math.PI) * 45}deg)` : `rotateY(${t * 720}deg)`;
      frames.push({ transform: `translate(${u * u * (a.x + ox) + 2 * u * t * cx + t * t * b.x}px, ${u * u * (a.y + oy) + 2 * u * t * cy + t * t * b.y}px) ${spin} scale(${0.6 + Math.sin(t * Math.PI) * 0.6})`, opacity: k === 0 ? 0 : 1 });
    }
    const dur = (700 + i * 90) / speed.f;
    const an = el.animate(frames, { duration: dur, delay: (i * 80) / speed.f, easing: 'ease-in-out', fill: 'both' });
    done.push(an.finished.then(() => { el.remove(); onArrive && onArrive(i); }).catch(() => el.remove()));
  }
  return Promise.all(done);
}

export function stamp(text, color = '#e5383b') {
  const el = document.createElement('div');
  el.className = 'stamp'; el.textContent = text; el.style.setProperty('--sc', color);
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1700);
}

export function shake(el, cls = 'shake') {
  if (!el) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 600);
}

export function tweenNumber(el, from, to, ms, fmt) {
  const t0 = performance.now();
  const run = (t) => {
    const k = Math.min(1, (t - t0) / (ms / speed.f));
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(run); else el.textContent = fmt(to);
  };
  requestAnimationFrame(run);
}
