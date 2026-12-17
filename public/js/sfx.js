// Alle Klänge werden live per WebAudio synthetisiert – keine Audiodateien nötig (funktioniert offline).
const ls = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };

let ctx = null, master = null, musicBus = null, noiseBuf = null;
let sfxOn = ls('mogul.sfx', '1') === '1';
let musicOn = ls('mogul.music', '0') === '1';

export const isSfx = () => sfxOn;
export const isMusic = () => musicOn;

export function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      if (musicOn) startMusic();
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* Audio nicht verfügbar */ }
}

export function setSfx(on) { sfxOn = on; lsSet('mogul.sfx', on ? '1' : '0'); }
export function setMusic(on) {
  musicOn = on; lsSet('mogul.music', on ? '1' : '0');
  if (on) { unlock(); startMusic(); } else stopMusic();
}

// Ohne Ton legt sich die Audio-Hardware schlafen (spart Akku), beim nächsten Klang wacht sie wieder auf
let sleepT = 0;
function audioAwake() {
  clearTimeout(sleepT);
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  if (!musicOn) sleepT = setTimeout(() => { if (!musicOn && ctx) ctx.suspend().catch(() => {}); }, 8000);
}
function tone(freq, dur, o = {}) {
  if (!ctx || !sfxOn) return;
  audioAwake();
  const t = ctx.currentTime + (o.at || 0);
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t + (o.attack ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noise(dur, o = {}) {
  if (!ctx || !sfxOn) return;
  audioAwake();
  const t = ctx.currentTime + (o.at || 0);
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = o.type || 'bandpass'; f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.freq || 2000, t);
  if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(o.sweepTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}

const r = (a, b) => a + Math.random() * (b - a);

export const sfx = {
  tap: () => tone(660, 0.06, { type: 'triangle', vol: 0.12 }),
  pop: () => tone(480, 0.09, { type: 'sine', to: 900, vol: 0.16 }),
  dice() {
    for (let i = 0; i < 11; i++) noise(0.05, { at: i * 0.075 + r(0, 0.02), freq: r(1500, 4200), q: 2.5, vol: r(0.12, 0.28) });
    tone(110, 0.2, { at: 0.82, to: 45, vol: 0.4 });
    noise(0.05, { at: 0.8, freq: 3200, q: 3, vol: 0.35 });
    noise(0.05, { at: 0.95, freq: 2600, q: 3, vol: 0.2 });
  },
  hop: (i = 0) => tone(330 + Math.min(i, 14) * 24, 0.08, { type: 'triangle', vol: 0.17 }),
  land: () => { tone(170, 0.14, { to: 70, vol: 0.32 }); noise(0.06, { freq: 700, vol: 0.18 }); },
  vroom() { tone(65, 0.55, { type: 'sawtooth', to: 150, vol: 0.06 }); tone(98, 0.4, { at: 0.08, type: 'square', to: 180, vol: 0.03 }); noise(0.45, { freq: 260, vol: 0.07 }); },
  splash() { noise(0.4, { freq: 2200, sweepTo: 380, q: 0.8, vol: 0.11 }); },
  wings() { noise(0.55, { freq: 500, sweepTo: 2600, q: 0.7, vol: 0.1 }); tone(520, 0.3, { at: 0.05, type: 'triangle', to: 880, vol: 0.05 }); },
  coin() { tone(1568, 0.07, { type: 'square', vol: 0.05 }); tone(2093, 0.28, { at: 0.06, vol: 0.13 }); },
  coins(n = 5) { for (let i = 0; i < n; i++) setTimeout(() => this.coin(), i * 70 + r(0, 25)); },
  kaching() { noise(0.12, { freq: 6000, vol: 0.12 }); tone(1760, 0.5, { vol: 0.15, at: 0.06 }); tone(2637, 0.6, { vol: 0.1, at: 0.1 }); },
  pay() { tone(330, 0.2, { type: 'sawtooth', to: 160, vol: 0.1 }); tone(250, 0.28, { at: 0.16, type: 'sawtooth', to: 110, vol: 0.1 }); },
  gain() { tone(740, 0.1, { type: 'triangle', vol: 0.16 }); tone(988, 0.18, { at: 0.09, type: 'triangle', vol: 0.16 }); tone(1480, 0.3, { at: 0.18, vol: 0.1 }); },
  buy() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { at: i * 0.08, type: 'triangle', vol: 0.17 })); this.kaching(); },
  build() { tone(150, 0.14, { type: 'square', to: 55, vol: 0.18 }); noise(0.09, { freq: 900, vol: 0.32 }); tone(880, 0.18, { at: 0.1, type: 'triangle', vol: 0.12 }); tone(1320, 0.25, { at: 0.17, vol: 0.08 }); },
  sell() { tone(700, 0.12, { type: 'triangle', to: 300, vol: 0.14 }); noise(0.1, { freq: 500, vol: 0.2 }); },
  card() { noise(0.35, { freq: 400, sweepTo: 5000, q: 1.2, vol: 0.22 }); tone(660, 0.12, { at: 0.3, type: 'triangle', vol: 0.1 }); },
  jail() { tone(210, 0.6, { type: 'square', to: 100, vol: 0.14 }); noise(0.4, { freq: 600, q: 4, vol: 0.4 }); tone(900, 0.5, { at: 0.04, type: 'triangle', vol: 0.1 }); tone(1350, 0.4, { at: 0.08, type: 'triangle', vol: 0.07 }); },
  free() { [523, 659, 880].forEach((f, i) => tone(f, 0.2, { at: i * 0.1, type: 'triangle', vol: 0.16 })); },
  turn() { tone(784, 0.28, { vol: 0.13 }); tone(1175, 0.4, { at: 0.1, vol: 0.1 }); },
  gavel() { noise(0.06, { freq: 1200, q: 2, vol: 0.5 }); tone(190, 0.12, { to: 70, vol: 0.4 }); setTimeout(() => { noise(0.06, { freq: 1200, q: 2, vol: 0.5 }); tone(190, 0.12, { to: 70, vol: 0.4 }); }, 190); },
  bid: () => tone(1046, 0.1, { type: 'triangle', vol: 0.15 }),
  error() { tone(170, 0.2, { type: 'square', vol: 0.09 }); tone(130, 0.25, { at: 0.12, type: 'square', vol: 0.09 }); },
  bankrupt() { tone(440, 1.1, { type: 'sawtooth', to: 50, vol: 0.16 }); noise(0.8, { freq: 800, sweepTo: 100, vol: 0.2 }); },
  win() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, { at: i * 0.14, type: 'triangle', vol: 0.18 }));
    [523, 659, 784, 1047].forEach((f) => tone(f, 1.4, { at: 1.0, type: 'sine', vol: 0.1 }));
    for (let i = 0; i < 8; i++) setTimeout(() => this.coin(), 1000 + i * 120);
  },
  whoosh: () => noise(0.25, { freq: 800, sweepTo: 3000, q: 0.8, vol: 0.12 }),
};

// ─────────── Hintergrundmusik: kleine, sanfte Jazz-Schleife (generativ) ───────────
let musicTimer = null, nextT = 0, step = 0;
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const CHORDS = [[48, 55, 59, 64, 67], [45, 55, 60, 64, 67], [50, 57, 60, 65, 69], [43, 53, 59, 62, 67]]; // Cmaj7, Am7, Dm7, G7
const BPM = 96, SPB = 60 / BPM;

function mtone(freq, t, dur, type, vol) {
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(musicBus);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function scheduleStep(t, s) {
  const bar = Math.floor(s / 8) % 4, e = s % 8, ch = CHORDS[bar];
  if (e === 0) { // Pad + Bass
    for (const n of ch.slice(1)) mtone(midi(n), t, SPB * 3.8, 'sine', 0.05);
    mtone(midi(ch[0] - 12), t, SPB * 1.6, 'triangle', 0.22);
  }
  if (e === 4) mtone(midi(ch[0] - 12 + (bar === 3 ? 0 : 7)), t, SPB * 1.2, 'triangle', 0.16);
  const pat = [1, 2, 3, 4, 3, 2, 4, 3];
  if (Math.random() > 0.12) mtone(midi(ch[pat[e] % ch.length] + 12), t, SPB * 0.9, 'triangle', 0.08 + Math.random() * 0.04);
  if (e % 2 === 1) { // Hi-Hat
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(f); f.connect(g); g.connect(musicBus); src.start(t, Math.random()); src.stop(t + 0.07);
  }
}

function startMusic() {
  if (!ctx || musicTimer) return;
  nextT = ctx.currentTime + 0.1; step = 0;
  musicTimer = setInterval(() => {
    while (nextT < ctx.currentTime + 0.4) { scheduleStep(nextT, step); nextT += SPB / 2; step++; }
  }, 120);
}
function stopMusic() { clearInterval(musicTimer); musicTimer = null; if (ctx) { clearTimeout(sleepT); sleepT = setTimeout(() => { if (!musicOn && ctx) ctx.suspend().catch(() => {}); }, 3000); } }
