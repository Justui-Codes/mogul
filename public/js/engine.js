// Spiel-Engine: reine Regel-Logik ohne UI. Läuft im Browser (Hotseat) UND auf dem Server (Mehrspieler).
// apply(state, action) -> { state, events } | { error }
import {
  TILES, GROUPS, OWNABLE, GROUP_TILES, CARDS, BID_STEP, MAX_HOUSES, MAX_HOTELS, JAIL_TILE, JAIL_FINE, DEFAULT_OPTS, fmt,
} from './data.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const GO_SALARY = 200;

// ───────────────────────── Zustandsabfragen (für UI, Bots und Engine) ─────────────────────────

export const ownedBy = (st, pid) => OWNABLE.filter((id) => st.props[id].o === pid);
export const ownsAll = (st, pid, group) => GROUP_TILES[group].every((id) => st.props[id].o === pid);
export const unmortgageCost = (t) => Math.ceil((t.price / 2) * 1.1);

export function houseSupply(st) {
  let h = 0, ho = 0;
  for (const id of OWNABLE) {
    const n = st.props[id].h;
    if (n === 5) ho++; else h += n;
  }
  return { houses: MAX_HOUSES - h, hotels: MAX_HOTELS - ho };
}

export function expectedActor(st) {
  if (!st || st.phase === 'gameover') return null;
  if (st.trade) return st.trade.to;
  if (st.phase === 'auction') return st.auction.order[st.auction.idx];
  return st.cur;
}

export function rentFor(st, id, diceSum = 0) {
  const t = TILES[id], pr = st.props[id];
  if (!pr || pr.o === null || pr.m) return 0;
  if (t.type === 'prop') {
    if (pr.h > 0) return t.rent[pr.h];
    return t.rent[0] * (ownsAll(st, pr.o, t.group) ? 2 : 1);
  }
  if (t.type === 'rail') {
    const n = GROUP_TILES.rail.filter((i) => st.props[i].o === pr.o).length;
    return t.rent[n - 1];
  }
  if (t.type === 'util') {
    const n = GROUP_TILES.util.filter((i) => st.props[i].o === pr.o).length;
    return (n === 2 ? 10 : 4) * diceSum;
  }
  return 0;
}

// Freies Bauen (Standard): auf jeder eigenen Straße, ohne Häuser-Limit der Bank, nicht gleichmäßig
export const freeBuild = (st) => st.opts?.freeBuild !== false;

export function canBuild(st, pid, id) {
  const t = TILES[id], pr = st.props[id], p = st.players[pid];
  if (!pr || t.type !== 'prop') return 'Hier kann man nicht bauen.';
  if (pr.o !== pid) return 'Das gehört dir nicht.';
  if (freeBuild(st)) {
    if (pr.m) return 'Die Straße ist verpfändet – erst auslösen.';
    if (pr.h >= 5) return 'Mehr als ein Hotel geht nicht.';
    if (p.cash < t.house) return 'Zu wenig Geld.';
    return null;
  }
  if (!ownsAll(st, pid, t.group)) return 'Du brauchst die ganze Farbgruppe.';
  const grp = GROUP_TILES[t.group];
  if (grp.some((i) => st.props[i].m)) return 'Eine Straße dieser Gruppe ist verpfändet.';
  if (pr.h >= 5) return 'Mehr als ein Hotel geht nicht.';
  if (pr.h > Math.min(...grp.map((i) => st.props[i].h))) return 'Gleichmäßig bauen: erst die anderen Straßen ausbauen.';
  if (p.cash < t.house) return 'Zu wenig Geld.';
  const sup = houseSupply(st);
  if (pr.h < 4 && sup.houses <= 0) return 'Die Bank hat keine Häuser mehr.';
  if (pr.h === 4 && sup.hotels <= 0) return 'Die Bank hat keine Hotels mehr.';
  return null;
}

export function canSell(st, pid, id) {
  const t = TILES[id], pr = st.props[id];
  if (!pr || t.type !== 'prop') return 'Hier steht nichts.';
  if (pr.o !== pid) return 'Das gehört dir nicht.';
  if (pr.h <= 0) return 'Hier steht nichts.';
  if (freeBuild(st)) return null;
  const grp = GROUP_TILES[t.group];
  if (pr.h < Math.max(...grp.map((i) => st.props[i].h))) return 'Gleichmäßig abbauen: erst die höher bebauten Straßen.';
  if (pr.h === 5 && houseSupply(st).houses < 4) return 'Die Bank hat nicht genug Häuser für den Rückbau.';
  return null;
}

export function canMortgage(st, pid, id) {
  const t = TILES[id], pr = st.props[id];
  if (!pr) return 'Das kann man nicht verpfänden.';
  if (pr.o !== pid) return 'Das gehört dir nicht.';
  if (pr.m) return 'Schon verpfändet.';
  if (freeBuild(st) ? pr.h > 0 : t.group && GROUP_TILES[t.group].some((i) => st.props[i].h > 0)) return freeBuild(st) ? 'Erst die Gebäude auf dieser Straße verkaufen.' : 'Erst alle Gebäude der Gruppe verkaufen.';
  return null;
}

export function canUnmortgage(st, pid, id) {
  const t = TILES[id], pr = st.props[id];
  if (!pr) return 'Nicht möglich.';
  if (pr.o !== pid) return 'Das gehört dir nicht.';
  if (!pr.m) return 'Nicht verpfändet.';
  if (st.players[pid].cash < unmortgageCost(t)) return 'Zu wenig Geld.';
  return null;
}

export function netWorth(st, pid) {
  let w = st.players[pid].cash;
  for (const id of ownedBy(st, pid)) {
    const t = TILES[id], pr = st.props[id];
    w += pr.m ? t.price / 2 : t.price;
    w += pr.h * (t.house || 0);
  }
  return w;
}

// Was ein Spieler maximal flüssig machen kann (Bargeld + Hypotheken + Gebäudeverkauf)
export function liquidValue(st, pid) {
  let w = st.players[pid].cash;
  for (const id of ownedBy(st, pid)) {
    const t = TILES[id], pr = st.props[id];
    if (!pr.m) w += t.price / 2;
    w += (pr.h * (t.house || 0)) / 2;
  }
  return w;
}

export function tradable(st, pid, id) {
  const pr = st.props[id], t = TILES[id];
  if (!pr || pr.o !== pid) return false;
  if (t.group && GROUP_TILES[t.group].some((i) => st.props[i].h > 0)) return false;
  return true;
}

// Endplatzierung: Sieger, dann Vermögen der Übrigen, dann wer später pleiteging
export function ranking(st) {
  return st.players.map((p) => p.id).sort((a, b) => {
    const A = st.players[a], B = st.players[b];
    if (a === st.winner) return -1; if (b === st.winner) return 1;
    if (A.out !== B.out) return A.out ? 1 : -1;
    if (A.out) return (B.outAt || 0) - (A.outAt || 0);
    return netWorth(st, b) - netWorth(st, a);
  });
}

export const publicState = (st) => { const c = clone(st); delete c._s; return c; };

// Grobe Dauer der Animation eines Events (ms) – für Tempo der Computergegner
export function eventDuration(e) {
  switch (e.t) {
    case 'dice': return 1500;
    case 'move': return 300 + e.path.length * 240;
    case 'warp': return 1100;
    case 'pay': return e.amount > 0 ? 1000 : 0;
    case 'card': return 3000;
    case 'owner': return 900;
    case 'build': return 800;
    case 'mortgage': return 500;
    case 'jail': return 900;
    case 'auction': return e.kind === 'end' ? 1500 : 500;
    case 'trade': return 600;
    case 'bankrupt': return 2200;
    case 'win': return 4000;
    case 'turn': return 900;
    case 'offer': return 900;
    case 'debt': return 700;
    case 'group': return 1800;
    case 'double': return 700;
    default: return 0;
  }
}

// ───────────────────────── Spiel anlegen ─────────────────────────

let S = null; // aktueller (geklonter) Zustand während apply()
let E = null; // Events der laufenden Aktion

function rnd() {
  S._s.rng = (S._s.rng + 0x6d2b79f5) | 0;
  let t = S._s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const die = () => Math.floor(rnd() * 6) + 1;

function shuffled(n) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const newStats = () => ({ bought: 0, houses: 0, hotels: 0, rentIn: 0, rentMax: 0, passGo: 0, jail: 0, cards: 0, trades: 0, auctions: 0, doubles: 0, rentOut: 0, got: 0, paid: 0, maxCash: 0, jackpot: 0, taxes: 0 });
// Statistik eines Spielers erhöhen (alte Spielstände ohne Statistik werden still ergänzt)
function stat(p, key, n = 1) { if (!p) return; p.st ||= newStats(); p.st[key] = (p.st[key] || 0) + n; }

export function createGame(defs, opts = {}, seed = (Math.random() * 4294967296) >>> 0) {
  const o = { ...DEFAULT_OPTS, ...opts };
  o.freeBuild = o.freeBuild !== false;
  const st = {
    v: 1, seq: 0, opts: o, gid: (seed >>> 0).toString(36) + Date.now().toString(36),
    players: defs.map((d, i) => ({
      id: i, name: d.name, token: d.token, color: d.color, bot: !!d.bot,
      skin: d.skin || 'silver', dice: d.dice || 'white', avatar: d.avatar || null, pid: d.pid || null, lvl: d.lvl || 0, admin: !!d.admin,
      cash: o.cash, pos: 0, jail: 0, jc: [], out: false, tt: -99, st: newStats(),
    })),
    props: {}, cur: 0, first: 0, phase: 'roll', dbl: 0, again: false, dice: [0, 0],
    pot: 0, tile: null, auction: null, trade: null, debt: null,
    log: [], winner: null, round: 1, turnNo: 1,
    _s: { rng: seed | 0, chest: [], chance: [] },
  };
  for (const id of OWNABLE) st.props[id] = { o: null, h: 0, m: false };
  S = st; E = [];
  st._s.chest = shuffled(CARDS.chest.length);
  st._s.chance = shuffled(CARDS.chance.length);
  // Offizielle Regel: Jeder würfelt, wer die höchste Augenzahl hat, beginnt (bei Gleichstand erneut).
  let cand = defs.map((_, i) => i), rolls = [];
  for (let guard = 0; guard < 20 && cand.length > 1; guard++) {
    const r = cand.map((i) => ({ i, d: [die(), die()] }));
    rolls.push(r);
    const best = Math.max(...r.map((x) => x.d[0] + x.d[1]));
    cand = r.filter((x) => x.d[0] + x.d[1] === best).map((x) => x.i);
  }
  st.cur = st.first = cand[0];
  for (const r of rolls) log('Wer beginnt? ' + r.map((x) => `${defs[x.i].name} ${x.d[0] + x.d[1]}`).join(' · '));
  log(`${defs[cand[0]].name} hat die höchste Augenzahl und beginnt.`);
  S = null; E = null;
  return st;
}

// ───────────────────────── Hilfsfunktionen (intern) ─────────────────────────

const nm = (id) => S.players[id].name;
const cur = () => S.players[S.cur];
const active = () => S.players.filter((p) => !p.out);
const jackpotOrBank = () => (S.opts.jackpot ? 'pot' : 'bank');

function log(msg) {
  S.log.push(msg);
  if (S.log.length > 80) S.log.shift();
  E.push({ t: 'log', msg });
}

function transfer(from, to, amount, why) {
  if (amount <= 0) return;
  if (to === 'each') {
    const others = active().filter((p) => p.id !== from);
    const per = Math.floor(amount / others.length);
    for (const o of others) transfer(from, o.id, per, why);
    return;
  }
  const cash = {};
  if (from === 'pot') S.pot -= amount; else if (from !== 'bank') { S.players[from].cash -= amount; cash[from] = S.players[from].cash; }
  if (to === 'pot') S.pot += amount; else if (to !== 'bank') { S.players[to].cash += amount; cash[to] = S.players[to].cash; }
  E.push({ t: 'pay', from, to, amount, why, cash, pot: S.pot });
  // Statistik fürs Spielende
  const fp = typeof from === 'number' ? S.players[from] : null, tp = typeof to === 'number' ? S.players[to] : null;
  if (fp) { stat(fp, 'paid', amount); if (why === 'Miete') stat(fp, 'rentOut', amount); if (to === 'bank' || to === 'pot') stat(fp, 'taxes', amount); }
  if (tp) { stat(tp, 'got', amount); if (from === 'pot') stat(tp, 'jackpot', amount); if (tp.cash > (tp.st.maxCash || 0)) tp.st.maxCash = tp.cash; }
}
// Vermögensverlauf (eine Messung pro Runde) für die Kurve am Spielende
function snapHist() {
  S.hist ||= [];
  S.hist.push(S.players.map((p) => (p.out ? 0 : netWorth(S, p.id))));
  if (S.hist.length > 400) S.hist = S.hist.filter((_, i) => i % 2 === 0);
}

// Zahlung; wenn nicht genug Geld da ist, entsteht eine Schuld (Phase "debt").
function charge(p, amount, to, why, cont = null) {
  if (amount <= 0) return true;
  if (p.cash >= amount) { transfer(p.id, to, amount, why); return true; }
  S.debt = { pid: p.id, amount, to, why, cont };
  S.phase = 'debt';
  if (liquidValue(S, p.id) < amount) {
    // Selbst wenn alles verkauft und verpfändet wird, reicht es nicht → automatisch pleite
    log(`${p.name} muss ${fmt(amount)} zahlen (${why}), kann aber selbst mit allen Häusern und Straßen nur ${fmt(liquidValue(S, p.id))} aufbringen.`);
    E.push({ t: 'autoBankrupt', pid: p.id, amount, have: liquidValue(S, p.id) });
    bankrupt(p);
    return false;
  }
  E.push({ t: 'debt', pid: p.id, amount, to, why });
  log(`${p.name} muss ${fmt(amount)} zahlen (${why}), hat aber nur ${fmt(p.cash)}. Geld beschaffen oder Pleite gehen!`);
  return false;
}

function tryResolveDebt() {
  const d = S.debt;
  if (!d || S.phase !== 'debt') return;
  const p = S.players[d.pid];
  if (p.cash < d.amount) {
    // z. B. nach einem Handel: reicht auch das gesamte Vermögen nicht mehr → automatisch pleite
    if (liquidValue(S, p.id) < d.amount) {
      log(`${p.name} kann die ${fmt(d.amount)} auch mit dem gesamten Besitz nicht mehr aufbringen.`);
      E.push({ t: 'autoBankrupt', pid: p.id, amount: d.amount, have: liquidValue(S, p.id) });
      bankrupt(p);
    }
    return;
  }
  S.debt = null;
  transfer(d.pid, d.to, d.amount, d.why);
  log(`${p.name} zahlt ${fmt(d.amount)} (${d.why}).`);
  if (d.cont && d.cont.type === 'jailMove') { S.phase = 'roll'; stepForward(p, d.cont.steps); land(p, { sum: d.cont.steps }); }
  else endAction();
}

function endAction() {
  if (S.phase === 'gameover') return;
  const p = cur();
  if (p.out) { nextTurn(); return; }
  S.phase = (p.jail > 0 || !S.again) ? 'end' : 'roll';
}

function nextTurn() {
  const prev = S.cur;
  const n = S.players.length;
  let i = S.cur;
  do { i = (i + 1) % n; } while (S.players[i].out);
  S.cur = i;
  S.dbl = 0; S.again = false; S.phase = 'roll'; S.tile = null; S.turnNo++;
  if (i <= prev) {
    snapHist();
    S.round++;
    const lim = S.opts.rounds;
    if (lim > 0 && S.round > lim) { endByRounds(); return; }
  }
  E.push({ t: 'turn', pid: i, round: S.round });
}

function endByRounds() {
  let best = null, bw = -1;
  const scores = {};
  for (const p of active()) { const w = netWorth(S, p.id); scores[p.id] = w; if (w > bw) { bw = w; best = p.id; } }
  S.winner = best; S.phase = 'gameover'; snapHist();
  log(`Rundenlimit erreicht! ${nm(best)} gewinnt mit einem Vermögen von ${fmt(bw)}.`);
  E.push({ t: 'win', pid: best, reason: 'rounds', scores });
}

function setOwner(tile, owner) {
  S.props[tile].o = owner;
  E.push({ t: 'owner', tile, owner, h: S.props[tile].h, m: S.props[tile].m });
}

function sendToJail(p, why) {
  p.pos = JAIL_TILE; p.jail = 1; S.again = false; S.dbl = 0; stat(p, 'jail');
  E.push({ t: 'warp', pid: p.id, to: JAIL_TILE });
  E.push({ t: 'jail', pid: p.id, in: true });
  log(`${p.name} geht ins Gefängnis (${why}).`);
}

function releaseFromJail(p, how) {
  p.jail = 0;
  E.push({ t: 'jail', pid: p.id, in: false, how });
}

// Figur n Felder vorwärts ziehen; kassiert Los-Gehalt beim Überqueren.
function stepForward(p, steps) {
  let pos = p.pos, seg = [], from = pos;
  for (let i = 0; i < steps; i++) {
    pos = (pos + 1) % 40;
    seg.push(pos);
    if (pos === 0) {
      E.push({ t: 'move', pid: p.id, from, to: 0, path: seg });
      seg = []; from = 0;
      transfer('bank', p.id, GO_SALARY, 'Los'); stat(p, 'passGo');
      log(`${p.name} kommt über Los und zieht ${fmt(GO_SALARY)} ein.`);
    }
  }
  if (seg.length) E.push({ t: 'move', pid: p.id, from, to: pos, path: seg });
  p.pos = pos;
}

function stepBack(p, steps) {
  const from = p.pos, seg = [];
  let pos = from;
  for (let i = 0; i < steps; i++) { pos = (pos + 39) % 40; seg.push(pos); }
  E.push({ t: 'move', pid: p.id, from, to: pos, path: seg, back: true });
  p.pos = pos;
}

function land(p, ctx = {}) {
  const t = TILES[p.pos];
  switch (t.type) {
    case 'go': case 'jail': return endAction();
    case 'parking':
      if (S.opts.jackpot && S.pot > 0) {
        const pot = S.pot;
        transfer('pot', p.id, pot, 'Frei Parken');
        log(`${p.name} kassiert den Jackpot von ${fmt(pot)}!`);
      } else log(`${p.name} macht Pause auf Frei Parken.`);
      return endAction();
    case 'gotojail': sendToJail(p, 'Gehe ins Gefängnis'); return endAction();
    case 'tax':
      log(`${p.name} muss ${fmt(t.amount)} ${t.name} zahlen.`);
      if (!charge(p, t.amount, jackpotOrBank(), t.name)) return;
      return endAction();
    case 'chest': case 'chance': return drawCard(p, t.type);
    default: break;
  }
  const pr = S.props[p.pos];
  if (pr.o === null) {
    S.phase = 'buy'; S.tile = p.pos;
    E.push({ t: 'offer', pid: p.id, tile: p.pos });
    log(`${p.name} steht auf ${t.name} (${fmt(t.price)}).`);
    return;
  }
  if (pr.o === p.id) { log(`${p.name} besucht die eigene Straße ${t.name}.`); return endAction(); }
  if (pr.m) { log(`${t.name} ist verpfändet – keine Miete für ${nm(pr.o)}.`); return endAction(); }
  let rent;
  if (t.type === 'util') rent = ctx.utilMult ? ctx.utilMult * (ctx.sum || 0) : rentFor(S, p.pos, ctx.sum || (S.dice[0] + S.dice[1]));
  else rent = rentFor(S, p.pos) * (ctx.rentMult || 1);
  const dbl = t.type === 'prop' && pr.h === 0 && ownsAll(S, pr.o, t.group);
  if (dbl) E.push({ t: 'double', tile: p.pos, pid: pr.o });
  log(`${p.name} zahlt ${fmt(rent)} Miete an ${nm(pr.o)} (${t.name})${dbl ? ' – doppelte Miete, ganze Farbgruppe!' : ''}.`);
  const owner = S.players[pr.o];
  stat(owner, 'rentIn', rent); if (rent > (owner.st?.rentMax || 0)) owner.st.rentMax = rent;
  if (!charge(p, rent, pr.o, 'Miete')) return;
  endAction();
}

function nearest(pos, type) {
  for (let k = 1; k < 40; k++) { const id = (pos + k) % 40; if (TILES[id].type === type) return id; }
  return pos;
}

function drawCard(p, deck) {
  const arr = S._s[deck];
  const idx = arr.shift();
  const c = CARDS[deck][idx];
  if (c.a !== 'jailcard') arr.push(idx);
  E.push({ t: 'card', deck, idx, text: c.text, pid: p.id }); stat(p, 'cards');
  log(`${p.name} zieht eine Karte: „${c.text}“`);
  switch (c.a) {
    case 'cash':
      if (c.n >= 0) { transfer('bank', p.id, c.n, 'Karte'); return endAction(); }
      if (!charge(p, -c.n, jackpotOrBank(), 'Karte')) return;
      return endAction();
    case 'goto': {
      const steps = (c.tile - p.pos + 40) % 40;
      stepForward(p, steps);
      return land(p, { sum: S.dice[0] + S.dice[1] });
    }
    case 'nearestRail': {
      stepForward(p, (nearest(p.pos, 'rail') - p.pos + 40) % 40);
      return land(p, { rentMult: 2 });
    }
    case 'nearestUtil': {
      stepForward(p, (nearest(p.pos, 'util') - p.pos + 40) % 40);
      const d = [die(), die()];
      E.push({ t: 'dice', pid: p.id, d, extra: true });
      return land(p, { utilMult: 10, sum: d[0] + d[1] });
    }
    case 'back': stepBack(p, c.n); return land(p, {});
    case 'jail': sendToJail(p, 'Karte'); return endAction();
    case 'jailcard': p.jc.push({ deck, idx }); return endAction();
    case 'collect': {
      for (const o of active()) {
        if (o.id === p.id) continue;
        const n = Math.min(o.cash, c.n);
        transfer(o.id, p.id, n, 'Geburtstag');
      }
      return endAction();
    }
    case 'payEach': {
      const total = c.n * (active().length - 1);
      if (!charge(p, total, 'each', 'Vorsitzender')) return;
      return endAction();
    }
    case 'repairs': {
      let hs = 0, hos = 0;
      for (const id of ownedBy(S, p.id)) { const h = S.props[id].h; if (h === 5) hos++; else hs += h; }
      const cost = hs * c.house + hos * c.hotel;
      log(`${p.name}: ${hs} Häuser und ${hos} Hotels – Reparaturkosten ${fmt(cost)}.`);
      if (cost > 0 && !charge(p, cost, jackpotOrBank(), 'Reparaturen')) return;
      return endAction();
    }
    default: return endAction();
  }
}

// ───────────────────────── Aktionen ─────────────────────────

function doRoll(p) {
  const d1 = die(), d2 = die(), dbl = d1 === d2, sum = d1 + d2;
  S.dice = [d1, d2];
  E.push({ t: 'dice', pid: p.id, d: [d1, d2] });
  if (p.jail > 0) {
    if (dbl) {
      releaseFromJail(p, 'Pasch');
      log(`${p.name} würfelt einen Pasch und kommt frei!`);
      S.again = false; S.dbl = 0;
      stepForward(p, sum); return land(p, { sum });
    }
    S.again = false;
    if (p.jail >= 3) {
      log(`${p.name} würfelt ${sum} – kein Pasch. Nach drei Versuchen muss die Kaution von ${fmt(JAIL_FINE)} gezahlt werden.`);
      releaseFromJail(p, 'Kaution');
      if (!charge(p, JAIL_FINE, jackpotOrBank(), 'Kaution', { type: 'jailMove', steps: sum })) return;
      stepForward(p, sum); return land(p, { sum });
    }
    p.jail++;
    log(`${p.name} würfelt ${sum} – kein Pasch, bleibt im Gefängnis.`);
    return endAction();
  }
  S.dbl = dbl ? S.dbl + 1 : 0; if (dbl) stat(p, 'doubles');
  log(`${p.name} würfelt ${d1} + ${d2} = ${sum}${dbl ? ' (Pasch!)' : ''}.`);
  if (S.dbl >= 3) { sendToJail(p, 'drei Pasch in Folge'); return endAction(); }
  S.again = dbl;
  stepForward(p, sum);
  land(p, { sum });
}

function startAuction(p, tile) {
  const n = S.players.length;
  const order = [];
  for (let k = 1; k <= n; k++) { const q = S.players[(p.id + k) % n]; if (!q.out) order.push(q.id); }
  if (S.auctionQueue && S.auctionQueue.length) S.auctionQueue = S.auctionQueue.filter((x) => x !== tile);
  S.auction = { tile, order, idx: -1, bid: 0, bidder: null, folded: [] };
  S.phase = 'auction';
  E.push({ t: 'auction', kind: 'start', tile });
  log(`Versteigerung: ${TILES[tile].name}! Gebote ab ${fmt(BID_STEP)}, immer mindestens ${fmt(BID_STEP)} mehr.`);
  advanceAuction();
}

function advanceAuction() {
  const a = S.auction;
  const minNext = a.bid + BID_STEP;
  for (const pid of a.order) {
    if (!a.folded.includes(pid) && pid !== a.bidder && S.players[pid].cash < minNext) {
      a.folded.push(pid);
      log(`${nm(pid)} kann nicht mehr mitbieten.`);
    }
  }
  const act = a.order.filter((x) => !a.folded.includes(x));
  if (a.bidder !== null && act.length === 1) return finishAuction(true);
  if (a.bidder === null && act.length === 0) return finishAuction(false);
  for (let k = 1; k <= a.order.length; k++) {
    const j = (a.idx + k + a.order.length) % a.order.length;
    const pid = a.order[j];
    if (!a.folded.includes(pid) && pid !== a.bidder) { a.idx = j; return; }
  }
}

function finishAuction(sold) {
  const a = S.auction;
  const t = TILES[a.tile];
  if (sold) {
    transfer(a.bidder, 'bank', a.bid, 'Versteigerung');
    setOwner(a.tile, a.bidder); stat(S.players[a.bidder], 'auctions'); stat(S.players[a.bidder], 'bought');
    log(`${nm(a.bidder)} ersteigert ${t.name} für ${fmt(a.bid)}.`);
  } else log(`Niemand bietet auf ${t.name}. Die Straße bleibt bei der Bank.`);
  E.push({ t: 'auction', kind: 'end', tile: a.tile, winner: sold ? a.bidder : null, bid: a.bid });
  S.auction = null; S.tile = null;
  S.phase = 'roll';
  // Konkursmasse: weitere Straßen der Bank versteigern
  if (S.auctionQueue && S.auctionQueue.length) {
    const next = S.auctionQueue.shift();
    return startAuction(cur(), next);
  }
  S.auctionQueue = null;
  if (S.afterQueue === 'resume') { S.afterQueue = null; S.phase = 'roll'; return; }
  S.afterQueue = null;
  endAction();
}

function bankrupt(p) {
  const d = S.debt;
  const creditor = d && typeof d.to === 'number' ? d.to : null;
  // Gebäude gehen zurück an die Bank (halber Preis)
  for (const id of ownedBy(S, p.id)) {
    const pr = S.props[id], t = TILES[id];
    if (pr.h > 0) { p.cash += Math.floor((pr.h * t.house) / 2); pr.h = 0; E.push({ t: 'build', tile: id, h: 0, pid: p.id, sold: true }); }
  }
  const props = ownedBy(S, p.id);
  if (creditor !== null) {
    const c = S.players[creditor];
    const cash = p.cash;
    if (cash > 0) { c.cash += cash; E.push({ t: 'pay', from: p.id, to: creditor, amount: cash, why: 'Insolvenz', cash: { [creditor]: c.cash, [p.id]: 0 }, pot: S.pot }); }
    for (const id of props) setOwner(id, creditor);
    c.jc.push(...p.jc);
    log(`${p.name} ist pleite! Alles geht an ${c.name}.`);
    payMortgageFees(creditor, props);
  } else {
    for (const id of props) { S.props[id].m = false; setOwner(id, null); }
    for (const jc of p.jc) S._s[jc.deck].push(jc.idx);
    log(`${p.name} ist pleite! Die Bank versteigert ${props.length ? 'den gesamten Besitz' : 'nichts – es ist nichts mehr da'}.`);
  }
  p.cash = 0; p.jc = []; p.out = true; p.jail = 0; p.outAt = S.turnNo;
  S.debt = null;
  E.push({ t: 'bankrupt', pid: p.id, to: creditor });
  const left = active();
  if (left.length === 1) {
    S.winner = left[0].id; S.phase = 'gameover'; snapHist();
    log(`🏆 ${left[0].name} gewinnt das Spiel!`);
    E.push({ t: 'win', pid: left[0].id, reason: 'bankrupt' });
    return;
  }
  if (creditor === null && props.length) {
    // Offizielle Regel: Die Bank versteigert jede Straße an die übrigen Spieler
    if (S.cur === p.id) { nextTurn(); if (S.phase === 'gameover') return; S.afterQueue = 'resume'; }
    else S.afterQueue = 'end';
    S.auctionQueue = props.slice(1);
    return startAuction(S.players[S.cur], props[0]);
  }
  if (S.cur === p.id) nextTurn(); else endAction();
}

function validTradeSide(pid, side) {
  if (!side || !Number.isInteger(side.cash) || side.cash < 0) return false;
  if (!Array.isArray(side.props) || new Set(side.props).size !== side.props.length) return false;
  if (!Number.isInteger(side.jc) || side.jc < 0 || side.jc > S.players[pid].jc.length) return false;
  return side.props.every((id) => tradable(S, pid, id));
}

const mortgageFee = (ids) => ids.reduce((s, id) => s + (S.props[id].m ? Math.ceil(TILES[id].price / 2 * 0.1) : 0), 0);

function payMortgageFees(pid, ids) {
  const fee = mortgageFee(ids);
  if (fee <= 0) return;
  const q = S.players[pid];
  const n = Math.min(fee, q.cash);
  transfer(pid, 'bank', n, 'Hypothekenzinsen');
  log(`${q.name} übernimmt verpfändete Straßen und zahlt ${fmt(n)} Zinsen (10 %) an die Bank.`);
}

function execTrade() {
  const tr = S.trade;
  const A = S.players[tr.from], B = S.players[tr.to];
  stat(A, 'trades'); stat(B, 'trades');
  if (tr.give.cash > 0) transfer(A.id, B.id, tr.give.cash, 'Handel');
  if (tr.get.cash > 0) transfer(B.id, A.id, tr.get.cash, 'Handel');
  for (const id of tr.give.props) setOwner(id, B.id);
  for (const id of tr.get.props) setOwner(id, A.id);
  B.jc.push(...A.jc.splice(0, tr.give.jc));
  A.jc.push(...B.jc.splice(0, tr.get.jc));
  payMortgageFees(B.id, tr.give.props);
  payMortgageFees(A.id, tr.get.props);
}

const describeSide = (s) => {
  const parts = [];
  if (s.cash) parts.push(fmt(s.cash));
  for (const id of s.props) parts.push(TILES[id].name);
  if (s.jc) parts.push(`${s.jc}× Freikarte`);
  return parts.length ? parts.join(', ') : 'nichts';
};

function dispatch(a) {
  const by = a.by;
  const p = S.players[by];
  if (!p || p.out) return 'Ungültiger Spieler.';
  if (S.phase === 'gameover') return 'Das Spiel ist vorbei.';

  // Während ein Handelsangebot offen ist, passiert sonst nichts.
  if (S.trade && !['tradeAccept', 'tradeDecline', 'tradeCancel'].includes(a.type)) return 'Erst das Handelsangebot beantworten.';

  const manageOk = () => (S.phase !== 'auction' ? null : 'Während einer Versteigerung nicht möglich.');

  switch (a.type) {
    case 'roll': {
      if (S.phase !== 'roll' || by !== S.cur) return 'Du bist gerade nicht am Zug.';
      doRoll(p); return null;
    }
    case 'jailPay': {
      if (S.phase !== 'roll' || by !== S.cur || p.jail <= 0) return 'Nicht möglich.';
      if (p.cash < JAIL_FINE) return 'Zu wenig Geld für die Kaution.';
      transfer(p.id, jackpotOrBank(), JAIL_FINE, 'Kaution');
      releaseFromJail(p, 'Kaution');
      log(`${p.name} zahlt ${fmt(JAIL_FINE)} Kaution und kommt frei.`);
      return null;
    }
    case 'jailCard': {
      if (S.phase !== 'roll' || by !== S.cur || p.jail <= 0 || !p.jc.length) return 'Nicht möglich.';
      const c = p.jc.shift();
      S._s[c.deck].push(c.idx);
      releaseFromJail(p, 'Freikarte');
      log(`${p.name} benutzt die Karte „Sie kommen aus dem Gefängnis frei“.`);
      return null;
    }
    case 'buy': {
      if (S.phase !== 'buy' || by !== S.cur) return 'Du bist gerade nicht am Zug.';
      const t = TILES[S.tile];
      if (p.cash < t.price) return 'Zu wenig Geld.';
      transfer(p.id, 'bank', t.price, 'Kauf');
      setOwner(S.tile, p.id); stat(p, 'bought');
      log(`${p.name} kauft ${t.name} für ${fmt(t.price)}.`);
      S.tile = null; S.phase = 'roll'; endAction();
      return null;
    }
    case 'auctionStart': {
      if (S.phase !== 'buy' || by !== S.cur) return 'Du bist gerade nicht am Zug.';
      startAuction(p, S.tile); return null;
    }
    case 'bid': {
      if (S.phase !== 'auction' || by !== expectedActor(S)) return 'Du bist gerade nicht dran.';
      const a2 = S.auction, amt = a.amount;
      if (!Number.isInteger(amt) || amt < a2.bid + BID_STEP) return `Gebot zu niedrig – mindestens ${fmt(a2.bid + BID_STEP)}.`;
      if (amt > p.cash) return 'Zu wenig Geld.';
      a2.bid = amt; a2.bidder = by;
      E.push({ t: 'auction', kind: 'bid', pid: by, amount: amt });
      log(`${p.name} bietet ${fmt(amt)}.`);
      advanceAuction(); return null;
    }
    case 'fold': {
      if (S.phase !== 'auction' || by !== expectedActor(S)) return 'Du bist gerade nicht dran.';
      S.auction.folded.push(by);
      E.push({ t: 'auction', kind: 'fold', pid: by });
      log(`${p.name} steigt aus.`);
      advanceAuction(); return null;
    }
    case 'build': {
      const e = manageOk() || (S.phase === 'debt' ? 'Erst die Schulden begleichen.' : null) || canBuild(S, by, a.tile);
      if (e) return e;
      const t = TILES[a.tile], pr = S.props[a.tile];
      transfer(by, 'bank', t.house, 'Bau');
      pr.h++; stat(p, pr.h === 5 ? 'hotels' : 'houses');
      E.push({ t: 'build', tile: a.tile, h: pr.h, pid: by });
      log(`${p.name} baut ${pr.h === 5 ? 'ein Hotel' : 'ein Haus'} auf ${t.name}.`);
      return null;
    }
    case 'sell': {
      const e = manageOk() || canSell(S, by, a.tile);
      if (e) return e;
      const t = TILES[a.tile], pr = S.props[a.tile];
      const gain = t.house / 2;
      pr.h--; p.cash += gain;
      E.push({ t: 'build', tile: a.tile, h: pr.h, pid: by, sold: true });
      E.push({ t: 'pay', from: 'bank', to: by, amount: gain, why: 'Gebäudeverkauf', cash: { [by]: p.cash }, pot: S.pot });
      log(`${p.name} verkauft ein Gebäude auf ${t.name} für ${fmt(gain)}.`);
      tryResolveDebt(); return null;
    }
    case 'mortgage': {
      const e = manageOk() || canMortgage(S, by, a.tile);
      if (e) return e;
      const t = TILES[a.tile], pr = S.props[a.tile];
      pr.m = true; p.cash += t.price / 2;
      E.push({ t: 'mortgage', tile: a.tile, m: true, pid: by });
      E.push({ t: 'pay', from: 'bank', to: by, amount: t.price / 2, why: 'Hypothek', cash: { [by]: p.cash }, pot: S.pot });
      log(`${p.name} nimmt eine Hypothek auf ${t.name} auf (+${fmt(t.price / 2)}).`);
      tryResolveDebt(); return null;
    }
    case 'unmortgage': {
      const e = manageOk() || (S.phase === 'debt' ? 'Erst die Schulden begleichen.' : null) || canUnmortgage(S, by, a.tile);
      if (e) return e;
      const t = TILES[a.tile], pr = S.props[a.tile];
      transfer(by, 'bank', unmortgageCost(t), 'Hypothek getilgt');
      pr.m = false;
      E.push({ t: 'mortgage', tile: a.tile, m: false, pid: by });
      log(`${p.name} löst die Hypothek auf ${t.name} ab.`);
      return null;
    }
    case 'endTurn': {
      if (S.phase !== 'end' || by !== S.cur) return 'Du bist gerade nicht am Zug.';
      nextTurn(); return null;
    }
    case 'bankrupt': {
      if (S.phase !== 'debt' || by !== S.debt.pid) return 'Nicht möglich.';
      bankrupt(p); return null;
    }
    case 'tradePropose': {
      if (!['roll', 'end', 'debt'].includes(S.phase)) return 'Jetzt kann nicht gehandelt werden.';
      const q = S.players[a.to];
      if (!q || q.out || a.to === by) return 'Ungültiger Handelspartner.';
      const give = a.give, get = a.get;
      if (!validTradeSide(by, give) || !validTradeSide(a.to, get)) return 'Ungültiges Angebot.';
      if (give.cash > p.cash) return 'Du hast nicht genug Bargeld für dieses Angebot.';
      if (get.cash > q.cash) return `${q.name} hat nicht genug Bargeld.`;
      if (p.cash - give.cash + get.cash < mortgageFee(get.props)) return 'Du kannst die 10 % Zinsen für die verpfändeten Straßen nicht bezahlen.';
      if (q.cash - get.cash + give.cash < mortgageFee(give.props)) return `${q.name} könnte die 10 % Zinsen für die verpfändeten Straßen nicht bezahlen.`;
      if (!give.cash && !give.props.length && !give.jc && !get.cash && !get.props.length && !get.jc) return 'Leeres Angebot.';
      S.trade = { from: by, to: a.to, give, get };
      p.tt = S.turnNo;
      E.push({ t: 'trade', kind: 'propose', trade: S.trade });
      log(`${p.name} bietet ${q.name} einen Handel an: ${describeSide(give)} gegen ${describeSide(get)}.`);
      return null;
    }
    case 'tradeAccept': {
      const tr = S.trade;
      if (!tr || by !== tr.to) return 'Kein Angebot für dich.';
      const A = S.players[tr.from];
      if (!validTradeSide(tr.from, tr.give) || !validTradeSide(tr.to, tr.get) || tr.give.cash > A.cash || tr.get.cash > p.cash
        || A.cash - tr.give.cash + tr.get.cash < mortgageFee(tr.get.props) || p.cash - tr.get.cash + tr.give.cash < mortgageFee(tr.give.props)) {
        S.trade = null; E.push({ t: 'trade', kind: 'cancel', trade: tr });
        log('Das Angebot ist nicht mehr gültig.'); return null;
      }
      execTrade();
      S.trade = null;
      E.push({ t: 'trade', kind: 'accept', trade: tr });
      log(`${p.name} nimmt das Angebot von ${A.name} an. Handel abgeschlossen!`);
      tryResolveDebt(); return null;
    }
    case 'tradeDecline': {
      const tr = S.trade;
      if (!tr || by !== tr.to) return 'Kein Angebot für dich.';
      S.trade = null;
      E.push({ t: 'trade', kind: 'decline', trade: tr });
      log(`${p.name} lehnt das Angebot von ${nm(tr.from)} ab.`);
      return null;
    }
    case 'tradeCancel': {
      const tr = S.trade;
      if (!tr || by !== tr.from) return 'Kein Angebot von dir.';
      S.trade = null;
      E.push({ t: 'trade', kind: 'cancel', trade: tr });
      log(`${p.name} zieht das Angebot zurück.`);
      return null;
    }
    default: return 'Unbekannte Aktion.';
  }
}

function completeGroups(st) {
  const r = {};
  for (const g of Object.keys(GROUP_TILES)) {
    if (g === 'rail' || g === 'util') continue;
    const o = st.props[GROUP_TILES[g][0]].o;
    if (o !== null && ownsAll(st, o, g)) r[g] = o;
  }
  return r;
}

export function apply(state, action) {
  S = clone(state);
  E = [];
  try {
    const before = completeGroups(S);
    const err = dispatch(action);
    if (err) return { error: err };
    for (const [group, pid] of Object.entries(completeGroups(S))) {
      if (before[group] === pid || S.players[pid]?.out) continue;
      E.push({ t: 'group', group, pid });
      log(`🎉 ${S.players[pid].name} besitzt jetzt alle ${GROUPS[group].name}-Straßen – die Miete verdoppelt sich!`);
    }
    S.seq++;
    return { state: S, events: E };
  } catch (e) {
    return { error: 'Interner Fehler: ' + e.message };
  } finally {
    S = null; E = null;
  }
}
