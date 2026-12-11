// Darstellungs-Schalter, die überall gelten: Figuren-Effekte (Vorschlag) und Weihnachtsthema (Vorschlag).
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
    const n = 46;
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
}
applyTheme();
