// Computergegner: entscheidet immer genau EINE Aktion für den Spieler, der gerade handeln muss.
import { TILES, GROUP_TILES, OWNABLE } from './data.js';
import {
  expectedActor, ownedBy, teamOwned, ownsAll, canBuild, canSell, canMortgage, canUnmortgage, unmortgageCost, tradable, allied, mates, teamsOn,
} from './engine.js';

const BUILD_ORDER = ['orange', 'red', 'yellow', 'pink', 'lightblue', 'green', 'darkblue', 'brown'];

// Wie wertvoll ist eine Straße für einen bestimmten Spieler?
function worth(st, pid, id, ownerAfter = (i) => st.props[i].o) {
  const t = TILES[id];
  let v = st.props[id].m ? t.price / 2 : t.price;
  const grp = GROUP_TILES[t.group];
  const mine = grp.filter((i) => allied(st, ownerAfter(i), pid)).length;
  if (t.type === 'prop') {
    if (mine === grp.length) v *= 2.2;
    else if (mine === grp.length - 1 && grp.every((i) => allied(st, ownerAfter(i), pid) || ownerAfter(i) === null)) v *= 1.35;
  } else if (t.type === 'rail') v *= 1 + 0.25 * mine;
  return v;
}

function bestBuild(st, p, reserve) {
  for (const g of BUILD_ORDER) {
    if (!ownsAll(st, p.id, g)) continue;
    const cands = GROUP_TILES[g].filter((id) => canBuild(st, p.id, id) === null && p.cash - TILES[id].house >= reserve);
    if (cands.length) return cands.sort((a, b) => st.props[a].h - st.props[b].h)[0];
  }
  if (st.opts?.freeBuild !== false) { // freies Bauen: auch einzelne Straßen, aber vorsichtiger
    const c = teamOwned(st, p.id).filter((id) => TILES[id].type === 'prop' && canBuild(st, p.id, id) === null && p.cash - TILES[id].house >= reserve * 2 + 150);
    if (c.length) return c.sort((a, b) => TILES[b].rent[st.props[b].h + 1] - TILES[a].rent[st.props[a].h + 1])[0];
  }
  return null;
}

function bestUnmortgage(st, p, reserve) {
  const c = teamOwned(st, p.id)
    .filter((id) => canUnmortgage(st, p.id, id) === null && p.cash - unmortgageCost(TILES[id]) >= reserve)
    .sort((a, b) => TILES[b].price - TILES[a].price);
  return c.length ? c[0] : null;
}

function evalTrade(st, p) {
  const tr = st.trade;
  const after = (id) => (tr.give.props.includes(id) ? tr.to : tr.get.props.includes(id) ? tr.from : st.props[id].o);
  let gain = tr.give.cash + 60 * tr.give.jc;
  let lose = tr.get.cash + 60 * tr.get.jc;
  for (const id of tr.give.props) gain += worth(st, p.id, id, after);
  for (const id of tr.get.props) {
    lose += worth(st, p.id, id, (i) => st.props[i].o);
    const grp = GROUP_TILES[TILES[id].group];
    if (TILES[id].type === 'prop' && grp.every((i) => after(i) === tr.from)) lose += TILES[id].price * 1.5; // Gegner würde Monopol komplettieren
  }
  return gain >= lose * 1.15 + 30 && p.cash - tr.get.cash >= 0;
}

// Der Bot versucht, ein Monopol zu vervollständigen, indem er die fehlende Straße kauft.
function proposeTrade(st, p) {
  if (st.trade || st.turnNo - p.tt < 10) return null;
  let best = null;
  for (const [g, ids] of Object.entries(GROUP_TILES)) {
    if (g === 'rail' || g === 'util') continue;
    const mine = ids.filter((i) => allied(st, st.props[i].o, p.id));
    const missing = ids.filter((i) => !allied(st, st.props[i].o, p.id));
    if (mine.length !== ids.length - 1 || missing.length !== 1) continue;
    const id = missing[0], q = st.props[id].o;
    if (q === null || st.players[q].out || mates(st, p.id, q) || !tradable(st, q, id)) continue;
    if (!best || TILES[id].price > TILES[best.id].price) best = { id, q };
  }
  if (!best) return null;
  const price = TILES[best.id].price;
  const target = Math.ceil((price * 2.9) / 10) * 10 + 40;
  const cash = Math.min(Math.max(0, p.cash - 100), target);
  let rest = target - cash;
  const props = [];
  if (rest > 0) {
    const spare = ownedBy(st, p.id)
      .filter((id) => tradable(st, p.id, id) && !GROUP_TILES[TILES[id].group].every((i) => st.props[i].o === p.id || i === best.id))
      .filter((id) => !(TILES[id].type === 'prop' && GROUP_TILES[TILES[id].group].filter((i) => st.props[i].o === p.id).length >= GROUP_TILES[TILES[id].group].length - 1))
      .sort((a, b) => TILES[a].price - TILES[b].price);
    for (const id of spare) { if (rest <= 0) break; props.push(id); rest -= st.props[id].m ? TILES[id].price / 2 : TILES[id].price; }
  }
  if (rest > 0) return null;
  // Der Partner muss die 10 % Zinsen für verpfändete Straßen bezahlen können
  const fee = props.reduce((s, id) => s + (st.props[id].m ? Math.ceil(TILES[id].price / 2 * 0.1) : 0), 0);
  if (st.players[best.q].cash + cash < fee) return null;
  return { type: 'tradePropose', to: best.q, give: { cash, props, jc: 0 }, get: { cash: 0, props: [best.id], jc: 0 } };
}

function auctionAction(st, p) {
  const a = st.auction, t = TILES[a.tile];
  if (a.bidder !== null && a.bidder !== undefined && mates(st, p.id, a.bidder)) return { type: 'fold' }; // Teamkollegen nicht überbieten
  const maxBid = Math.min(p.cash - 20, Math.floor(worth(st, p.id, a.tile) * 0.95));
  const min = a.bid + 10;
  if (min > maxBid) return { type: 'fold' };
  const step = Math.max(10, Math.round(t.price / 100) * 10);
  const amount = Math.min(maxBid, Math.max(min, a.bid + step));
  return { type: 'bid', amount };
}

function debtAction(st, p) {
  const mort = teamOwned(st, p.id)
    .filter((id) => canMortgage(st, p.id, id) === null)
    .sort((a, b) => worth(st, p.id, a) - worth(st, p.id, b));
  if (mort.length) return { type: 'mortgage', tile: mort[0] };
  const sell = teamOwned(st, p.id)
    .filter((id) => canSell(st, p.id, id) === null)
    .sort((a, b) => st.props[b].h - st.props[a].h);
  if (sell.length) return { type: 'sell', tile: sell[0] };
  return { type: 'bankrupt' };
}

// Teamkollegen mit wenig Geld unterstützen
function teamGift(st, p) {
  if (!teamsOn(st) || p.cash < 700) return null;
  const poor = st.players.filter((q) => !q.out && mates(st, p.id, q.id) && q.cash < 150).sort((a, b) => a.cash - b.cash)[0];
  if (!poor) return null;
  return { type: 'gift', to: poor.id, amount: Math.min(300, Math.floor((p.cash - 400) / 10) * 10) };
}

function decide(st, p) {
  switch (st.phase) {
    case 'roll': {
      if (p.jail > 0) {
        if (p.jc.length) return { type: 'jailCard' };
        const unowned = OWNABLE.filter((id) => st.props[id].o === null).length;
        if (p.cash >= 350 && unowned > 6) return { type: 'jailPay' };
      }
      const tg = teamGift(st, p);
      if (tg) return tg;
      const tp = proposeTrade(st, p);
      if (tp) return tp;
      const b = bestBuild(st, p, 150);
      if (b !== null) return { type: 'build', tile: b };
      const u = bestUnmortgage(st, p, 500);
      if (u !== null) return { type: 'unmortgage', tile: u };
      return { type: 'roll' };
    }
    case 'buy': {
      const t = TILES[st.tile];
      if (p.cash >= t.price) {
        const w = worth(st, p.id, st.tile);
        const reserve = w > t.price * 1.3 ? 60 : 200;
        if (p.cash - t.price >= reserve) return { type: 'buy' };
      }
      return { type: 'auctionStart' };
    }
    case 'auction': return auctionAction(st, p);
    case 'debt': return debtAction(st, p);
    case 'end': {
      const b = bestBuild(st, p, 150);
      if (b !== null) return { type: 'build', tile: b };
      const u = bestUnmortgage(st, p, 500);
      if (u !== null) return { type: 'unmortgage', tile: u };
      return { type: 'endTurn' };
    }
    default: return null;
  }
}

export function botAction(st) {
  // Offenes Angebot an einen Computergegner: sofort beantworten (das Spiel läuft nebenbei weiter)
  if (st.trade && st.phase !== 'gameover') {
    const q = st.players[st.trade.to];
    if (q && q.bot && !q.out) return { type: evalTrade(st, q) ? 'tradeAccept' : 'tradeDecline', by: q.id };
  }
  const who = expectedActor(st);
  if (who === null || who === undefined) return null;
  const p = st.players[who];
  if (!p || !p.bot) return null;
  const a = decide(st, p);
  if (a) a.by = who;
  return a;
}

// Spieler-Auktion: Bietet ein Computer mit? Höchstens einer pro Aufruf; Grenze = Wert der Straße für ihn.
export function botPaBid(st, now = Date.now()) {
  const pa = st.pa; if (!pa || now >= pa.ends) return null;
  const need = pa.bidder === null ? pa.min : pa.bid + 10;
  let best = null;
  for (const q of st.players) {
    if (!q.bot || q.out || q.id === pa.seller || q.id === pa.bidder || mates(st, q.id, pa.seller)) continue;
    const limit = Math.min(Math.floor(worth(st, q.id, pa.tile, (i) => (i === pa.tile ? q.id : st.props[i].o)) * 0.95), q.cash - 150);
    if (limit >= need && (!best || limit > best.limit)) best = { q, limit };
  }
  if (!best) return null;
  const step = 10 * (1 + Math.floor(Math.random() * 3));
  return { type: 'paBid', by: best.q.id, amount: Math.min(best.limit, need + step - 10) };
}
