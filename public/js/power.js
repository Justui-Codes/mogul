// Akku sparen: Deko-Animationen und Bildschirm-Sperre richten sich danach, ob wirklich jemand hinschaut.
//  - „ruhig“ (body.calm): App im Hintergrund, ein Fenster ist offen oder ~20 s ohne Eingabe → endlose Deko-Schleifen pausieren
//  - Bildschirm bleibt im Spiel nur wach, solange gespielt wird (nach 4 Minuten ohne Eingabe darf er ausgehen)
import { ls } from './net.js';

export const ecoOn = () => ls.get('mogul.eco') === true; // „Akku sparen“: Deko-Animationen komplett aus
export const setEco = (on) => { ls.set('mogul.eco', !!on); apply(); };

const IDLE_MS = 20000, WAKE_MS = 4 * 60000;
let idleT = 0, wakeT = 0, calm = false, modal = false, idle = false, wake = null, asking = false, inGame = () => false;
const subs = new Set();
export const isCalm = () => calm;
export const onCalm = (fn) => { subs.add(fn); return () => subs.delete(fn); };

function apply() {
  const b = document.body; if (!b) return;
  b.classList.toggle('eco', ecoOn());
  const c = document.hidden || modal || idle || ecoOn();
  if (c === calm) return;
  calm = c; b.classList.toggle('calm', c);
  for (const fn of subs) { try { fn(c); } catch { /* */ } }
}

// Auf dem Bildschirm tut sich etwas (z. B. Spielereignis): Deko wieder lebendig, Ruhe-Uhr neu starten.
// Verlängert NICHT die Bildschirm-Sperre – die richtet sich nur nach echten Eingaben.
export function poke() {
  if (idle) { idle = false; apply(); }
  clearTimeout(idleT); idleT = setTimeout(() => { idle = true; apply(); }, IDLE_MS);
}

// Eingabe des Spielers: wie poke(), außerdem bleibt der Bildschirm weiter wach
export function activity() {
  poke();
  clearTimeout(wakeT); wakeT = 0;
  if (wake) wakeT = setTimeout(releaseAwake, WAKE_MS);
  else if (inGame()) acquire();
}

async function acquire() {
  try {
    if (!('wakeLock' in navigator) || wake || asking || document.hidden) return;
    asking = true;
    wake = await navigator.wakeLock.request('screen');
    wake.addEventListener('release', () => { wake = null; });
    clearTimeout(wakeT); wakeT = setTimeout(releaseAwake, WAKE_MS);
  } catch { /* nicht verfügbar */ } finally { asking = false; }
}
export function keepAwake() { activity(); acquire(); }
export function releaseAwake() { clearTimeout(wakeT); wakeT = 0; try { wake?.release(); } catch { /* */ } wake = null; }

export function initPower(isInGame) {
  inGame = isInGame;
  for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, throttled, { passive: true });
  document.addEventListener('visibilitychange', () => { apply(); if (!document.hidden) { activity(); if (inGame()) acquire(); } });
  const host = document.getElementById('modals');
  if (host) new MutationObserver(() => { const m = !!host.querySelector('.modal:not(.closing)'); if (m !== modal) { modal = m; apply(); } }).observe(host, { childList: true });
  activity(); apply();
}
let lastMove = 0;
function throttled() { const t = performance.now(); if (t - lastMove < 400) return; lastMove = t; activity(); }
