// Simuliert komplette Partien (nur Computerspieler) und prüft Regel-Invarianten.
// Aufruf: node test/sim.js [anzahlSpiele]
import { createGame, apply, expectedActor, houseSupply, ownsAll } from '../public/js/engine.js';
import { botAction } from '../public/js/bot.js';
import { TILES, OWNABLE, GROUP_TILES, TOKENS } from '../public/js/data.js';

const N = Number(process.argv[2] || 200);
let errors = 0, finished = 0, stalled = 0, totalTurns = 0, maxTurns = 0, actions = 0;
const stats = { builds: 0, auctions: 0, jail: 0, bankrupt: 0, trades: 0, cards: 0, goPass: 0, debt: 0, autoBankrupt: 0, rounds: 0 };

function check(st, ctx) {
  const fail = (m) => { errors++; console.error(`✗ ${m} (${ctx})`); if (errors > 15) process.exit(1); };
  for (const p of st.players) {
    if (p.cash < 0) fail(`negatives Bargeld ${p.name}: ${p.cash}`);
    if (!Number.isInteger(p.cash)) fail(`Bargeld nicht ganzzahlig ${p.name}: ${p.cash}`);
    if (p.pos < 0 || p.pos > 39) fail('Position ungültig');
    if (p.out && (p.cash !== 0 || OWNABLE.some((id) => st.props[id].o === p.id))) fail('Pleitespieler besitzt noch etwas');
    if (p.jail > 0 && p.pos !== 10) fail('Im Gefängnis, aber nicht auf Feld 10');
  }
  const free = st.opts.freeBuild !== false;
  const sup = houseSupply(st);
  if (!free && (sup.houses < 0 || sup.hotels < 0)) fail('Mehr Gebäude als Vorrat');
  for (const id of OWNABLE) {
    const pr = st.props[id];
    if (pr.o !== null && st.players[pr.o].out) fail('Besitzer ist pleite');
    if (pr.m && pr.h > 0) fail('Verpfändet mit Gebäuden');
    if (pr.h > 0 && pr.o === null) fail('Gebäude ohne Besitzer');
    if (!free && pr.h > 0 && (pr.o === null || !ownsAll(st, pr.o, TILES[id].group))) fail('Gebäude ohne Farbgruppe');
  }
  for (const [g, ids] of Object.entries(GROUP_TILES)) {
    if (free || g === 'rail' || g === 'util') continue;
    const hs = ids.map((i) => st.props[i].h);
    if (Math.max(...hs) - Math.min(...hs) > 1) fail(`Ungleichmäßig gebaut in ${g}: ${hs}`);
  }
  // jede Jail-Karte genau einmal im Spiel
  const jcs = st.players.reduce((n, p) => n + p.jc.length, 0);
  if (jcs > 2) fail('Zu viele Freikarten');
}

for (let g = 0; g < N; g++) {
  const n = 2 + (g % 7); // 2–8 Spieler
  const defs = Array.from({ length: n }, (_, i) => ({ name: 'Bot' + (i + 1), token: TOKENS[i].id, color: TOKENS[i].color, bot: true }));
  const opts = { cash: [1000, 1500, 2500][g % 3], jackpot: g % 2 === 0, rounds: g % 7 === 0 ? 30 : 0, freeBuild: g % 3 !== 1, fast: g % 5 === 2 };
  let st = createGame(defs, opts, 1000 + g * 7919);
  let steps = 0;
  let ended = false;
  while (steps < 40000) {
    if (st.phase === 'gameover') { ended = true; break; }
    if (st.turnNo > 2500) break;
    const a = botAction(st);
    if (!a) { errors++; console.error(`✗ Bot hat keine Aktion in Phase ${st.phase} (Spiel ${g})`); break; }
    const r = apply(st, a);
    steps++; actions++;
    if (r.error) { errors++; console.error(`✗ Spiel ${g}: Aktion ${JSON.stringify(a)} abgelehnt: ${r.error} (phase ${st.phase})`); break; }
    for (const e of r.events) {
      if (e.t === 'build' && !e.sold) stats.builds++;
      if (e.t === 'auction' && e.kind === 'start') stats.auctions++;
      if (e.t === 'jail' && e.in) stats.jail++;
      if (e.t === 'bankrupt') stats.bankrupt++;
      if (e.t === 'trade' && e.kind === 'accept') stats.trades++;
      if (e.t === 'card') stats.cards++;
      if (e.t === 'pay' && e.why === 'Los') stats.goPass++;
      if (e.t === 'debt') stats.debt++;
      if (e.t === 'autoBankrupt') stats.autoBankrupt++;
      if (e.t === 'win' && e.reason === 'rounds') stats.rounds++;
    }
    st = r.state;
    check(st, `Spiel ${g}, Schritt ${steps}`);
    if (errors > 0 && errors > 15) process.exit(1);
  }
  if (ended) { finished++; totalTurns += st.turnNo; maxTurns = Math.max(maxTurns, st.turnNo); }
  else stalled++;
}

console.log(`\n${N} Spiele simuliert, ${actions} Aktionen.`);
console.log(`Beendet: ${finished}, nicht beendet (Limit): ${stalled}, Ø Züge bis Ende: ${finished ? Math.round(totalTurns / finished) : '-'}, max: ${maxTurns}`);
console.log('Ereignisse:', stats);
console.log(errors ? `✗ ${errors} FEHLER` : '✓ Keine Fehler');
process.exit(errors ? 1 : 0);
