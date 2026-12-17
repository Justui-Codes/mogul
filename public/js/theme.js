// Darstellungs-Schalter, die überall gelten: Figuren-Effekte (Vorschlag) und Wintermodus (Vorschlag).
import { ls } from './net.js';

export const tfxOn = () => ls.get('mogul.tfx') !== false;
export const setTfx = (on) => { ls.set('mogul.tfx', !!on); applyTheme(); };

// Weihnachten: 'auto' = vom 1. Dezember bis 6. Januar, sonst fest an oder aus
export const isXmasSeason = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
export const xmasOn = () => { const m = ls.get('mogul.xmas') || 'auto'; return m === 'on' || (m === 'auto' && isXmasSeason()); };
// Entspricht die Wahl der Jahreszeit, bleibt es bei „auto“ – sonst wäre nach einmal Aus/An das ganze Jahr Weihnachten
export const setXmas = (on) => { ls.set('mogul.xmas', !!on === isXmasSeason() ? 'auto' : on ? 'on' : 'off'); applyTheme(); };

export function applyTheme() {
  const b = document.body; if (!b) return;
  b.classList.toggle('no-tfx', !tfxOn());
  const x = xmasOn();
  b.classList.toggle('xmas', x);
  let snow = document.getElementById('snow');
  if (x && !snow) {
    snow = document.createElement('div'); snow.id = 'snow'; snow.setAttribute('aria-hidden', 'true');
    const n = 28;
    for (let i = 0; i < n; i++) {
      const f = document.createElement('i');
      f.textContent = i % 5 === 0 ? '❄' : '•';
      // gleichmäßig über die Breite, Startzeiten über die ganze Fallzeit verteilt
      f.style.cssText = `--x:${((i + 0.5) / n) * 100}%;--s:${i % 5 === 0 ? 12 + (i % 3) * 4 : 6 + (i % 4) * 2}px;--d:${9 + ((i * 7) % 8)}s;--dl:${-(((i * 0.618) % 1) * 17).toFixed(2)}s;--w:${10 + (i % 6) * 6}px`;
      snow.append(f);
    }
    // vor #app einhängen: #app ist position:fixed und bildet eine eigene Ebene – so fällt der Schnee hinter allen Knöpfen
    b.insertBefore(snow, document.getElementById('app'));
  } else if (!x && snow) snow.remove();
  // Wintermodus: verschneite Landschaft mit Tannen und Lichterketten hinter allem
  let sc = document.getElementById('xmscene');
  if (x && !sc) {
    sc = document.createElement('div'); sc.id = 'xmscene'; sc.setAttribute('aria-hidden', 'true');
    sc.innerHTML = winterScene();
    b.insertBefore(sc, document.getElementById('snow') || document.getElementById('app'));
  } else if (!x && sc) sc.remove();
}

// Eine Tanne mit Schnee auf den Zweigen, Lichtern und Stern
function tree(x, y, s, k) {
  const tiers = [[0, 46, 34], [30, 62, 46], [62, 80, 58]]; // [Spitze, Breite unten, Höhe]
  let g = `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-9" y="150" width="18" height="26" rx="3" fill="#5b3415"/>`;
  tiers.forEach(([top, w, hgt], i) => {
    const t = top, bt = top + hgt + 30;
    g += `<path d="M0 ${t} L${w} ${bt} Q0 ${bt + 12} ${-w} ${bt} Z" fill="${i % 2 ? '#166534' : '#14532d'}"/>`;
    g += `<path d="M${-w} ${bt} Q${-w * 0.5} ${bt - 9} ${-w * 0.25} ${bt + 3} Q0 ${bt - 8} ${w * 0.25} ${bt + 3} Q${w * 0.5} ${bt - 9} ${w} ${bt} Q0 ${bt + 13} ${-w} ${bt} Z" fill="#f8fbff"/>`;
    g += `<path d="M0 ${t} L${w * 0.32} ${t + hgt * 0.42} Q0 ${t + hgt * 0.32} ${-w * 0.32} ${t + hgt * 0.42} Z" fill="#f8fbff"/>`;
  });
  const cols = ['#ef4444', '#facc15', '#38bdf8', '#f472b6', '#4ade80'], grp = ['', '', ''];
  for (let i = 0; i < 11; i++) {
    const r = i / 10, yy = 34 + r * 116, ww = (12 + r * 66) * (i % 2 ? 0.55 : -0.5);
    grp[(i + k) % 3] += `<circle cx="${ww.toFixed(1)}" cy="${yy.toFixed(1)}" r="4.2" fill="${cols[(i + k) % cols.length]}"/>`;
  }
  // Lichter in 3 Gruppen, die abwechselnd blinken (statt jedes Lämpchen einzeln zu animieren – das spart viel Rechenzeit)
  g += grp.map((c, n) => `<g class="xlg l${n}">${c}</g>`).join('');
  g += `<path class="xstar" d="M0 -14 L4.5 -4 L15 -3.5 L7 3.5 L9.5 14 L0 8.5 L-9.5 14 L-7 3.5 L-15 -3.5 L-4.5 -4 Z" fill="#fde047"/></g>`;
  return g;
}
function winterScene() {
  const bulbs = ['', '', ''];
  const cols = ['#ef4444', '#facc15', '#38bdf8', '#f472b6', '#4ade80'];
  for (let i = 0; i < 26; i++) { const x = 20 + i * 38.4, y = 14 + Math.sin((i / 25) * Math.PI * 6) * 6 + 10; bulbs[i % 3] += `<rect x="${x - 2}" y="${y - 6}" width="4" height="5" fill="#334155"/><ellipse cx="${x}" cy="${y + 4}" rx="5" ry="7" fill="${cols[i % cols.length]}"/>`; }
  return `<svg class="xm-garland" viewBox="0 0 1000 40" preserveAspectRatio="none"><path d="M0 18 Q 83 38 166 18 T 333 18 T 500 18 T 666 18 T 833 18 T 1000 18" fill="none" stroke="#14532d" stroke-width="3"/>${bulbs.map((c, n) => `<g class="xlg l${n}">${c}</g>`).join('')}</svg>`
    + `<svg class="xm-trees left" viewBox="0 0 300 260" preserveAspectRatio="xMinYMax meet">${tree(80, 40, 1.15, 0)}${tree(210, 110, .72, 1)}</svg>`
    + `<svg class="xm-trees right" viewBox="0 0 300 260" preserveAspectRatio="xMaxYMax meet">${tree(220, 40, 1.15, 2)}${tree(92, 110, .72, 0)}</svg>`
    + `<svg class="xm-ground" viewBox="0 0 1000 80" preserveAspectRatio="none"><path d="M0 40 Q 120 10 260 34 T 520 30 T 780 26 T 1000 34 V80 H0 Z" fill="#e8f1ff"/><path d="M0 56 Q 160 36 330 52 T 680 48 T 1000 54 V80 H0 Z" fill="#fff"/></svg>`;
}
applyTheme();
