// Update-Menü: Was ist neu? Erscheint nach einem Update automatisch einmal.
import { h, openModal, closeModal } from './dom.js';
import { ls } from './net.js';
import { sfx } from './sfx.js';

export const VERSION = '1.10';
export const UPDATES = [
  {
    v: '1.10', name: 'Würfelfieber', icon: '🎲', date: 'Dezember 2026',
    intro: 'Würfel, Glanz und ganz viel Flex: Der Shop ist riesig geworden – und jeder würfelt jetzt mit seinen eigenen Würfeln.',
    items: [
      ['🎲', 'Eigene Würfel für jeden', 'Wer würfelt, würfelt mit seinen Würfeln – Robin mit Neon, Emil mit Casino-Rot. Alle am Tisch sehen es. Im Spieler-Menü steht, welche Würfel jemand hat.'],
      ['🛒', 'Riesiger Shop', 'Über 100 Gegenstände: 38 Figuren, 18 Oberflächen, 13 Bretter, 11 Tische und 23 Würfel – mit Filtern, Sammel-Fortschritt und Seltenheiten.'],
      ['💎', 'Legendäre & mythische Gegenstände', 'Neue Spezial-Items bis 100.000 Taler: Mogul-Imperial-Würfel, Mogul-Aura, Die Bank, Diamant-Brett, Goldtresor und viele mehr – mit Leuchten und Animationen.'],
      ['🏆', 'Rangliste', 'Wer ist der größte Mogul? Bestenlisten für Siege, Level, Reichtum, Sammlerwert, höchste Miete und längste Siegesserie.'],
      ['💸', 'Neue Preise', 'Alles ist deutlich wertvoller geworden. Was du schon gekauft hast, bleibt natürlich deins.'],
      ['💀', 'Automatische Pleite', 'Wer eine Schuld selbst mit allen Häusern und Straßen nicht mehr bezahlen kann, geht sofort pleite.'],
    ],
  },
  {
    v: '1.9', name: 'Spieleabend', icon: '👥',
    items: [
      ['👥', 'Bis zu 8 Spieler', ''], ['💡', 'Verbesserungen vorschlagen – mit Antworten', ''], ['🤝', 'Neues Handels- und Versteigerungsmenü', ''], ['🛡️', 'Konten und Räume überstehen Updates', ''],
    ],
  },
];
export const hasNew = () => ls.get('mogul.seenVersion') !== VERSION;

export function openUpdates() {
  sfx.pop();
  ls.set('mogul.seenVersion', VERSION);
  const [cur, ...old] = UPDATES;
  openModal('updates', (card) => {
    card.innerHTML = '';
    card.append(
      h('div', { class: 'upd-head' }, h('span', { class: 'upd-ver' }, `UPDATE ${cur.v}`), h('h2', {}, `${cur.icon} ${cur.name}`), h('p', { class: 'sub' }, cur.intro)),
      h('div', { class: 'upd-list' }, cur.items.map(([ic, t, d]) => h('div', { class: 'upd-item' }, h('span', { class: 'ic' }, ic), h('div', {}, h('b', {}, t), d ? h('small', {}, d) : null)))),
      h('details', { class: 'upd-old' }, h('summary', {}, '📜 Frühere Updates'),
        old.map((u) => h('div', {}, h('b', {}, `${u.icon} ${u.v} – ${u.name}`), h('ul', {}, u.items.map(([ic, t]) => h('li', {}, `${ic} ${t}`)))))),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn good', onclick: () => closeModal('updates') }, 'Los geht’s! 🎲')));
  }, { mw: 560 });
}
