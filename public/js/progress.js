// Fortschritt eines Kontos: Level, Shop, Belohnungen, Freunde.
// Dieselben Regeln laufen im Browser (sofort sichtbar) und auf dem Server (verbindlich).
import { TOKENS, SKINS, BOARDS, TABLES, DICE, AVATARS, STICKERS } from './data.js';
import { placeOf, teamsOn, netWorth } from './engine.js';

export const CATALOG = {
  token: { title: 'Spielfiguren', icon: '♟️', items: TOKENS },
  skin: { title: 'Oberflächen', icon: '✨', items: SKINS },
  board: { title: 'Spielbretter', icon: '🗺️', items: BOARDS },
  table: { title: 'Tische', icon: '🪵', items: TABLES },
  dice: { title: 'Würfel', icon: '🎲', items: DICE },
  sticker: { title: 'Sticker', icon: '🏷️', items: STICKERS },
};
export const itemOf = (cat, id) => CATALOG[cat]?.items.find((i) => i.id === id) || null;

export const STAT_KEYS = ['games', 'wins', 'podium', 'bankrupt', 'bought', 'houses', 'hotels', 'rentIn', 'rentMax', 'passGo', 'jail', 'cards', 'trades', 'auctions', 'doubles', 'bestWorth', 'rounds', 'streak', 'bestStreak', 'earned'];
export const emptyStats = () => Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
export const START_COINS = 300;

export const cleanName = (n, fallback = '') => String(n ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || fallback;
export const isFriendCode = (c) => typeof c === 'string' && /^[A-Z2-9]{6}$/.test(c);

// Fehlende Felder ergänzen (ältere Stände)
export function repair(p) {
  p.stats = { ...emptyStats(), ...(p.stats || {}) };
  p.equip = { skin: 'silver', board: 'classic', table: 'wood', dice: 'white', ...(p.equip || {}) };
  p.owned ||= []; p.friends ||= []; p.history ||= []; p.done ||= []; p.inbox ||= [];
  if (typeof p.coins !== 'number') p.coins = 0;
  if (typeof p.xp !== 'number') p.xp = 0;
  if (!AVATARS.includes(p.avatar)) p.avatar = AVATARS[0];
  if (!TOKENS.some((t) => t.id === p.token)) p.token = 'car';
  return p;
}

// ───────── Level ─────────
// Level n wird bei 50·n·(n−1) XP erreicht: 0, 100, 300, 600, 1000 …
export const levelOf = (xp) => { let n = 1; while (50 * (n + 1) * n <= xp) n++; return n; };
export const xpForLevel = (n) => 50 * n * (n - 1);
export function levelInfo(xp) {
  const lvl = levelOf(xp), from = xpForLevel(lvl), to = xpForLevel(lvl + 1);
  return { lvl, from, to, have: xp - from, need: to - from, pct: Math.max(0, Math.min(1, (xp - from) / (to - from))) };
}
// Rang-Namen pro Level (Index = Level). Ab Level 11 ist man „Mogul“ – danach wird es absurd.
export const TITLES = ['Armer Schlucker',
  'Armer Schlucker', 'Pfandflaschen-Profi', 'Taschengeld-Tycoon', 'Untermieter', 'Kleinvermieter', 'Hausbesitzer',
  'Immobilienhai', 'Großgrundbesitzer', 'Baulöwe', 'Magnat', 'Mogul',
  'Goldbad-Schwimmer', 'Monopol-Monarch', 'Inselkäufer', 'Wolkenkratzer-Sammler', 'Mond-Makler',
  'Planeten-Vermieter', 'Galaxie-Großgrundbesitzer', 'Besitzer von allem', 'Erfinder des Geldes', 'Mogul-Legende'];
export const titleOf = (lvl) => TITLES[Math.min(TITLES.length - 1, lvl)] || 'Mogul';

// ───────── Shop ─────────
export function owns(p, cat, id) {
  const it = itemOf(cat, id);
  return !!it && (it.price === 0 || p.owned.includes(`${cat}:${id}`));
}
export const ownedTokens = (p) => TOKENS.filter((t) => !p || owns(p, 'token', t.id));
export const allPaidItems = () => Object.entries(CATALOG).flatMap(([cat, c]) => c.items.filter((i) => i.price > 0 && !i.eur).map((i) => `${cat}:${i.id}`));
// Geheime Figuren gibt es nur gegen Echtgeld – Preis in Cent
export const isSecret = (cat, id) => !!itemOf(cat, id)?.secret;
export const isPaid = (cat, id) => !!itemOf(cat, id)?.eur;
export const eurText = (cents) => (cents / 100).toFixed(2).replace('.', ',') + ' €';

// ───────── Belohnung nach dem Spiel ─────────
export const MAX_GAME_COINS = 50, MAX_GAME_XP = 400; // höchstens 50 Taler pro Partie
export function rewardFor(st, pid) {
  const p = st.players[pid], s = p.st || {};
  const place = placeOf(st, pid), n = teamsOn(st) ? new Set(st.players.map((q) => q.team)).size : st.players.length;
  const humans = st.players.filter((q) => !q.bot).length;
  const rounds = st.opts?.rounds ? Math.min(st.round, st.opts.rounds) : st.round;
  const lines = [];
  const add = (label, coins) => { if (coins > 0) lines.push({ label, coins }); };
  add('Mitgespielt', Math.min(8, 2 + Math.floor(rounds / 4)));
  if (place === 1) add(teamsOn(st) ? '🏆 Teamsieg' : '🏆 Sieg', 18 + st.players.length * 2);
  else if (place === 2) add('🥈 2. Platz', 9);
  else if (place === 3 && n >= 4) add('🥉 3. Platz', 4);
  add(`${s.bought || 0} Straßen gekauft`, Math.floor((s.bought || 0) / 2));
  add(`${(s.houses || 0) + (s.hotels || 0)} Gebäude gebaut`, Math.floor(((s.houses || 0) + (s.hotels || 0) * 4) / 5));
  add('Miete kassiert', Math.floor((s.rentIn || 0) / 1000));
  if (humans >= 2) add('👥 Mit Freunden gespielt', 5);
  // Deckel: höchstens MAX_GAME_COINS pro Partie (von hinten kürzen)
  let over = lines.reduce((a, l) => a + l.coins, 0) - MAX_GAME_COINS;
  for (let k = lines.length - 1; over > 0 && k >= 0; k--) { const cut = Math.min(over, lines[k].coins); lines[k].coins -= cut; over -= cut; }
  for (let k = lines.length - 1; k >= 0; k--) if (lines[k].coins <= 0) lines.splice(k, 1);
  const coins = lines.reduce((a, l) => a + l.coins, 0);
  const xp = 40 + (place === 1 ? 80 : place === 2 ? 35 : 10) + Math.min(60, rounds * 2) + Math.floor((s.rentIn || 0) / 400);
  const stats = {};
  for (const k of ['bought', 'houses', 'hotels', 'rentIn', 'rentMax', 'passGo', 'jail', 'cards', 'trades', 'auctions', 'doubles']) stats[k] = s[k] || 0;
  return {
    t: 'settle', gid: st.gid, place, n, coins, xp, lines, rounds, out: !!p.out, worth: p.out ? 0 : netWorth(st, pid), s: stats,
    vs: st.players.filter((q) => q.id !== pid).map((q) => q.name).slice(0, 5),
  };
}

// ───────── Änderungen ─────────
// Wendet eine Änderung auf ein Konto an. Rückgabe: Fehlertext oder null.
export function applyOp(p, op) {
  switch (op?.t) {
    case 'buy': {
      const it = itemOf(op.cat, op.id);
      if (!it) return 'Gibt es nicht.';
      if (owns(p, op.cat, op.id)) return null;
      if (it.eur) return 'Das gibt es nur im Shop gegen Echtgeld.';
      if (p.coins < it.price) return `Dir fehlen noch ${it.price - p.coins} Taler.`;
      p.coins -= it.price; p.owned.push(`${op.cat}:${op.id}`);
      return null;
    }
    case 'equip': {
      if (!owns(p, op.cat, op.id)) return 'Erst kaufen.';
      if (op.cat === 'token') p.token = op.id; else if (op.cat in p.equip) p.equip[op.cat] = op.id; else return 'Ungültig.';
      return null;
    }
    case 'patch': {
      if (op.name !== undefined) { const n = cleanName(op.name); if (!n) return 'Name fehlt.'; p.name = n; }
      if (op.avatar !== undefined) { if (!AVATARS.includes(op.avatar)) return 'Ungültiges Bild.'; p.avatar = op.avatar; }
      if (op.token !== undefined) { if (!owns(p, 'token', op.token)) return 'Erst kaufen.'; p.token = op.token; }
      return null;
    }
    case 'friendAdd': {
      const code = String(op.code || '').toUpperCase();
      if (!isFriendCode(code)) return 'Ein Freundescode hat 6 Zeichen.';
      if (code === p.code) return 'Das ist dein eigener Code 😉';
      p.inbox = p.inbox.filter((m) => !(m.t === 'friendreq' && m.from?.code === code));
      const ex = p.friends.find((x) => x.code === code);
      if (ex) { if (op.name) ex.name = cleanName(op.name, ex.name); if (AVATARS.includes(op.avatar)) ex.avatar = op.avatar; return null; }
      if (p.friends.length >= 200) return 'Maximal 200 Freunde.';
      p.friends.push({ code, name: cleanName(op.name) || null, avatar: AVATARS.includes(op.avatar) ? op.avatar : null, added: op.at || Date.now() });
      return null;
    }
    case 'friendDel': p.friends = p.friends.filter((f) => f.code !== op.code); return null;
    case 'reqDel': p.inbox = p.inbox.filter((m) => !(m.t === 'friendreq' && m.from?.code === op.code)); return null;
    case 'settle': {
      if (!op.gid || typeof op.gid !== 'string') return 'Ungültiges Spiel.';
      if (p.done.some((d) => d.gid === op.gid)) return null;
      const r = { place: op.place, n: op.n, coins: op.coins, xp: op.xp, lines: [...op.lines], rounds: op.rounds, worth: op.worth, levelUp: 0 };
      const before = levelOf(p.xp);
      p.coins += r.coins; p.xp += r.xp;
      const after = levelOf(p.xp);
      if (after > before) { const bonus = 100 * (after - before); r.levelUp = after; p.coins += bonus; r.coins += bonus; r.lines.push({ label: `⭐ Level ${after} erreicht`, coins: bonus }); }
      const S = p.stats, s = op.s || {};
      S.games++; S.rounds += r.rounds; S.earned += r.coins;
      if (r.place === 1) { S.wins++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); } else S.streak = 0;
      if (r.place <= 3) S.podium++;
      if (op.out) S.bankrupt++;
      for (const k of ['bought', 'houses', 'hotels', 'rentIn', 'passGo', 'jail', 'cards', 'trades', 'auctions', 'doubles']) S[k] += s[k] || 0;
      S.rentMax = Math.max(S.rentMax, s.rentMax || 0);
      S.bestWorth = Math.max(S.bestWorth, r.worth || 0);
      questAdvance(p, op, r);
      p.history.unshift({ t: op.at || Date.now(), place: r.place, n: r.n, coins: r.coins, rounds: r.rounds, vs: op.vs || [] });
      p.history = p.history.slice(0, 20);
      p.done.unshift({ gid: op.gid, r }); p.done = p.done.slice(0, 30);
      return null;
    }
    default: return 'Unbekannte Änderung.';
  }
}

// Server-seitig: Werte einer Änderung prüfen und begrenzen (der Browser könnte geschummelt haben)
const int = (v, min, max) => (Number.isFinite(+v) ? Math.max(min, Math.min(max, Math.floor(+v))) : min);
export function sanitizeOp(op) {
  if (!op || typeof op !== 'object' || typeof op.t !== 'string') return null;
  const at = int(op.at, 0, Date.now() + 60000) || Date.now();
  switch (op.t) {
    case 'buy': case 'equip': return { t: op.t, cat: String(op.cat || ''), id: String(op.id || '') };
    case 'patch': {
      const o = { t: 'patch' };
      for (const k of ['name', 'avatar', 'token']) if (op[k] !== undefined) o[k] = String(op[k]);
      return o;
    }
    case 'friendAdd': return { t: 'friendAdd', code: String(op.code || '').toUpperCase(), name: op.name ? String(op.name) : null, avatar: op.avatar ? String(op.avatar) : null, at };
    case 'friendDel': case 'reqDel': return { t: op.t, code: String(op.code || '').toUpperCase() };
    case 'settle': {
      const s = {};
      for (const k of ['bought', 'houses', 'hotels', 'rentIn', 'rentMax', 'passGo', 'jail', 'cards', 'trades', 'auctions', 'doubles']) s[k] = int(op.s?.[k], 0, 10_000_000);
      const lines = (Array.isArray(op.lines) ? op.lines : []).slice(0, 12).map((l) => ({ label: String(l?.label || '').slice(0, 40), coins: int(l?.coins, 0, MAX_GAME_COINS) }));
      let coins = Math.min(int(op.coins, 0, MAX_GAME_COINS), lines.reduce((a, l) => a + l.coins, 0));
      return {
        t: 'settle', gid: String(op.gid || '').slice(0, 40), place: int(op.place, 1, 8), n: int(op.n, 2, 8), coins, xp: int(op.xp, 0, MAX_GAME_XP),
        lines, rounds: int(op.rounds, 0, 1000), out: !!op.out, worth: int(op.worth, 0, 10_000_000), s, at,
        vs: (Array.isArray(op.vs) ? op.vs : []).slice(0, 5).map((n) => cleanName(n, '?')),
      };
    }
    default: return null;
  }
}

// ───────── Truhe (Beta) ─────────
// Einmal pro Tag (deutsche Zeit). Gezogen wird nur auf dem Server; hier stehen die Regeln, damit jeder die Chancen sieht.
// Chancen in „pro Million“ – zusammen genau 1.000.000.
export const CHEST_PPM = 1000000;
export const CHEST_TIERS = [
  { id: 'c5', kind: 'coins', coins: 5, ppm: 422000, name: '5 Taler', icon: '🪙' },
  { id: 'c15', kind: 'coins', coins: 15, ppm: 250000, name: '15 Taler', icon: '🪙' },
  { id: 'c40', kind: 'coins', coins: 40, ppm: 120000, name: '40 Taler', icon: '💰' },
  { id: 'common', kind: 'item', rarity: 'common', ppm: 120000, name: 'Gewöhnlicher Gegenstand', icon: '📦', dup: 20 },
  { id: 'rare', kind: 'item', rarity: 'rare', ppm: 60000, name: 'Seltener Gegenstand', icon: '🔷', dup: 60 },
  { id: 'epic', kind: 'item', rarity: 'epic', ppm: 25000, name: 'Epischer Gegenstand', icon: '🔮', dup: 200 },
  { id: 'c250', kind: 'coins', coins: 250, ppm: 2000, name: 'Taler-Jackpot: 250 Taler', icon: '🤑' },
  { id: 'legend', kind: 'item', rarity: 'legend', ppm: 999, name: 'Legendärer Gegenstand', icon: '🌟', dup: 1000 },
  { id: 'myth', kind: 'item', rarity: 'myth', ppm: 1, name: 'Mythischer Gegenstand', icon: '💎', dup: 10000 },
];
const RAR_MIN = { common: 1, rare: 1500, epic: 5000, legend: 20000, myth: 60000 }, RAR_ORDER = ['common', 'rare', 'epic', 'legend', 'myth'];
export function chestPool(rarity) {
  const i = RAR_ORDER.indexOf(rarity), lo = RAR_MIN[rarity], hi = RAR_MIN[RAR_ORDER[i + 1]] ?? Infinity;
  return Object.entries(CATALOG).flatMap(([cat, c]) => c.items.filter((it) => !it.eur && it.price >= lo && it.price < hi).map((it) => ({ cat, id: it.id, it })));
}
export const chestDay = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
export const chestReady = (p, t = Date.now()) => !p?.chest || p.chest.day !== chestDay(t);
// Ziehung: r = Zufallszahl 0 … 999.999 (vom Server), pick = Zufallszahl für die Auswahl im Pool
export function chestRoll(p, r, pick) {
  let acc = 0, tier = CHEST_TIERS[0];
  for (const t of CHEST_TIERS) { acc += t.ppm; if (r < acc) { tier = t; break; } }
  if (tier.kind === 'coins') return { tier: tier.id, coins: tier.coins };
  const pool = chestPool(tier.rarity), fresh = pool.filter((x) => !owns(p, x.cat, x.id));
  if (!fresh.length) return { tier: tier.id, coins: tier.dup, dup: true };
  const x = fresh[pick % fresh.length];
  return { tier: tier.id, cat: x.cat, id: x.id };
}
export function chestApply(p, prize, t = Date.now()) {
  if (prize.coins) p.coins += prize.coins;
  if (prize.cat && !p.owned.includes(`${prize.cat}:${prize.id}`)) p.owned.push(`${prize.cat}:${prize.id}`);
  const n = (p.chest?.n || 0) + 1;
  p.chest = { day: chestDay(t), n, last: { ...prize, at: t } };
}

// ───────── Tagesquests (Vorschlag) ─────────
// Jeden Tag (deutsche Zeit) drei Aufgaben – für alle gleich. Fortschritt zählt nach jeder Partie.
export const QUESTS = [
  { id: 'play', icon: '🎲', text: 'Spiele 2 Partien', n: 2, coins: 15, val: () => 1 },
  { id: 'win', icon: '🏆', text: 'Gewinne eine Partie', n: 1, coins: 30, val: (o) => (o.place === 1 ? 1 : 0) },
  { id: 'podium', icon: '🥈', text: 'Werde zweimal Erster oder Zweiter', n: 2, coins: 20, val: (o) => (o.place <= 2 ? 1 : 0) },
  { id: 'buy', icon: '🏘️', text: 'Kaufe 6 Straßen', n: 6, coins: 15, val: (o) => o.s.bought },
  { id: 'build', icon: '🏠', text: 'Baue 5 Häuser', n: 5, coins: 20, val: (o) => o.s.houses + o.s.hotels },
  { id: 'rent', icon: '💶', text: 'Kassiere 2.000 Miete', n: 2000, coins: 20, val: (o) => o.s.rentIn },
  { id: 'doubles', icon: '🎯', text: 'Würfle 4 Pasch', n: 4, coins: 15, val: (o) => o.s.doubles },
  { id: 'go', icon: '🏁', text: 'Zieh 5-mal über Los', n: 5, coins: 15, val: (o) => o.s.passGo },
  { id: 'trade', icon: '🤝', text: 'Schließe 2 Handel ab', n: 2, coins: 20, val: (o) => o.s.trades },
  { id: 'cards', icon: '🃏', text: 'Zieh 6 Karten', n: 6, coins: 15, val: (o) => o.s.cards },
];
export const QUEST_BONUS = 25;
export const questOf = (id) => QUESTS.find((q) => q.id === id);
export function questsFor(day) {
  let h = 2166136261;
  for (const c of String(day)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pool = QUESTS.map((q) => q.id), out = [];
  while (out.length < 3) { h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; out.push(pool.splice(h % pool.length, 1)[0]); }
  return out;
}
// Stand für heute (ohne zu speichern)
export function questsToday(p, t = Date.now()) {
  const day = chestDay(t);
  if (p?.quests?.day === day) return p.quests;
  return { day, list: questsFor(day).map((id) => ({ id, have: 0 })), bonus: false };
}
function questAdvance(p, op, r) {
  const day = chestDay(op.at || Date.now());
  if (p.quests?.day && day < p.quests.day) return; // alte Partie: zählt nicht für heute
  const q = questsToday(p, op.at || Date.now());
  const o = { place: op.place, s: { bought: 0, houses: 0, hotels: 0, rentIn: 0, doubles: 0, passGo: 0, trades: 0, cards: 0, ...(op.s || {}) } };
  let add = 0;
  for (const x of q.list) {
    const def = questOf(x.id); if (!def || x.have >= def.n) continue;
    x.have = Math.min(def.n, x.have + Math.max(0, Math.floor(+def.val(o) || 0)));
    if (x.have >= def.n) { add += def.coins; r.lines.push({ label: `${def.icon} Quest: ${def.text}`, coins: def.coins }); }
  }
  if (!q.bonus && q.list.every((x) => x.have >= (questOf(x.id)?.n || 0))) { q.bonus = true; add += QUEST_BONUS; r.lines.push({ label: '🎯 Alle Tagesquests geschafft', coins: QUEST_BONUS }); }
  p.quests = q;
  if (add) { p.coins += add; r.coins += add; p.stats.earned += add; }
}
