// Fortschritt eines Kontos: Level, Shop, Belohnungen, Freunde.
// Dieselben Regeln laufen im Browser (sofort sichtbar) und auf dem Server (verbindlich).
import { TOKENS, SKINS, BOARDS, TABLES, DICE, AVATARS } from './data.js';
import { ranking, netWorth } from './engine.js';

export const CATALOG = {
  token: { title: 'Spielfiguren', icon: '♟️', items: TOKENS },
  skin: { title: 'Oberflächen', icon: '✨', items: SKINS },
  board: { title: 'Spielbretter', icon: '🗺️', items: BOARDS },
  table: { title: 'Tische', icon: '🪵', items: TABLES },
  dice: { title: 'Würfel', icon: '🎲', items: DICE },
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
export const TITLES = ['Mieter', 'Mieter', 'Kleinvermieter', 'Hausbesitzer', 'Bauherr', 'Investor', 'Immobilienhai', 'Großgrundbesitzer', 'Baulöwe', 'Tycoon', 'Magnat', 'Mogul'];
export const titleOf = (lvl) => TITLES[Math.min(TITLES.length - 1, lvl)] || 'Mogul';

// ───────── Shop ─────────
export function owns(p, cat, id) {
  const it = itemOf(cat, id);
  return !!it && (it.price === 0 || p.owned.includes(`${cat}:${id}`));
}
export const ownedTokens = (p) => TOKENS.filter((t) => !p || owns(p, 'token', t.id));
export const allPaidItems = () => Object.entries(CATALOG).flatMap(([cat, c]) => c.items.filter((i) => i.price > 0).map((i) => `${cat}:${i.id}`));

// ───────── Belohnung nach dem Spiel ─────────
export const MAX_GAME_COINS = 50, MAX_GAME_XP = 400; // höchstens 50 Taler pro Partie
export function rewardFor(st, pid) {
  const p = st.players[pid], s = p.st || {};
  const order = ranking(st), place = order.indexOf(pid) + 1, n = st.players.length;
  const humans = st.players.filter((q) => !q.bot).length;
  const rounds = st.opts?.rounds ? Math.min(st.round, st.opts.rounds) : st.round;
  const lines = [];
  const add = (label, coins) => { if (coins > 0) lines.push({ label, coins }); };
  add('Mitgespielt', Math.min(8, 2 + Math.floor(rounds / 4)));
  if (place === 1) add('🏆 Sieg', 18 + n * 2);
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
