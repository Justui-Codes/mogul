// Profile auf diesem Gerät: Name, Avatar, Statistik, Taler, Level, gekaufte Gegenstände, Freunde.
// Alles liegt im Browser (localStorage) – der Server kennt nur den Freundescode für Einladungen.
import { TOKENS, SKINS, BOARDS, TABLES, DICE, AVATARS } from './data.js';
import { ranking, netWorth } from './engine.js';
import { ls } from './net.js';

const KEY = 'mogul.profiles';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rnd = (n, chars = CODE_CHARS) => { const a = new Uint32Array(n); crypto.getRandomValues(a); return [...a].map((x) => chars[x % chars.length]).join(''); };
export const newFriendCode = () => rnd(6);

export const CATALOG = {
  token: { title: 'Spielfiguren', icon: '♟️', items: TOKENS },
  skin: { title: 'Oberflächen', icon: '✨', items: SKINS },
  board: { title: 'Spielbretter', icon: '🗺️', items: BOARDS },
  table: { title: 'Tische', icon: '🪵', items: TABLES },
  dice: { title: 'Würfel', icon: '🎲', items: DICE },
};
export const itemOf = (cat, id) => CATALOG[cat]?.items.find((i) => i.id === id) || null;

export const emptyStats = () => ({
  games: 0, wins: 0, podium: 0, bankrupt: 0, bought: 0, houses: 0, hotels: 0, rentIn: 0, rentMax: 0,
  passGo: 0, jail: 0, cards: 0, trades: 0, auctions: 0, doubles: 0, bestWorth: 0, rounds: 0, streak: 0, bestStreak: 0, earned: 0,
});

function makeProfile({ name, avatar, token } = {}) {
  return {
    id: 'p' + rnd(10, 'abcdefghijklmnopqrstuvwxyz0123456789'),
    code: newFriendCode(), secret: rnd(24, 'abcdef0123456789'),
    name: (name || 'Spieler').slice(0, 14), avatar: avatar || AVATARS[0], token: token || 'car',
    created: Date.now(), coins: 300, xp: 0, stats: emptyStats(),
    owned: [], equip: { skin: 'silver', board: 'classic', table: 'wood', dice: 'white' },
    friends: [], history: [], done: [],
  };
}

// ───────── Speicher ─────────
let DB = null;
function load() {
  if (DB) return DB;
  DB = ls.get(KEY) || { list: [], active: null };
  // Altes Einzelprofil (vor Version 5) übernehmen
  if (!DB.list.length) {
    const old = ls.get('mogul.profile');
    if (old && old.name) { const p = makeProfile({ name: old.name, token: old.token }); DB.list.push(p); DB.active = p.id; save(); }
  }
  for (const p of DB.list) repair(p);
  return DB;
}
function repair(p) {
  p.stats = { ...emptyStats(), ...(p.stats || {}) };
  p.equip = { skin: 'silver', board: 'classic', table: 'wood', dice: 'white', ...(p.equip || {}) };
  p.owned ||= []; p.friends ||= []; p.history ||= []; p.done ||= [];
  if (typeof p.coins !== 'number') p.coins = 0;
  if (typeof p.xp !== 'number') p.xp = 0;
}
function save() { ls.set(KEY, DB); for (const fn of listeners) { try { fn(); } catch { /* */ } } }
const listeners = new Set();
export const onProfileChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export const profiles = () => load().list;
export const activeProfile = () => { const d = load(); return d.list.find((p) => p.id === d.active) || d.list[0] || null; };
export const profileById = (id) => load().list.find((p) => p.id === id) || null;
export function setActive(id) { const d = load(); if (d.list.some((p) => p.id === id)) { d.active = id; save(); } }
export function createProfile(data) {
  const d = load();
  const p = makeProfile(data);
  d.list.push(p); d.active = p.id; save();
  return p;
}
export function updateProfile(id, patch) {
  const p = profileById(id); if (!p) return null;
  Object.assign(p, patch); save(); return p;
}
export function deleteProfile(id) {
  const d = load();
  d.list = d.list.filter((p) => p.id !== id);
  if (d.active === id) d.active = d.list[0]?.id || null;
  save();
}
export const touch = () => save();

// ───────── Level ─────────
// Level n wird bei 50·n·(n−1) XP erreicht: 0, 100, 300, 600, 1000 …
export const levelOf = (xp) => { let n = 1; while (50 * (n + 1) * n <= xp) n++; return n; };
export function levelInfo(xp) {
  const lvl = levelOf(xp), from = 50 * lvl * (lvl - 1), to = 50 * (lvl + 1) * lvl;
  return { lvl, from, to, have: xp - from, need: to - from, pct: Math.max(0, Math.min(1, (xp - from) / (to - from))) };
}
export const TITLES = ['Mieter', 'Mieter', 'Kleinvermieter', 'Hausbesitzer', 'Bauherr', 'Investor', 'Immobilienhai', 'Großgrundbesitzer', 'Baulöwe', 'Tycoon', 'Magnat', 'Mogul'];
export const titleOf = (lvl) => TITLES[Math.min(TITLES.length - 1, lvl)] || 'Mogul';

// ───────── Shop ─────────
export function owns(p, cat, id) {
  const it = itemOf(cat, id);
  return !!it && (it.price === 0 || p.owned.includes(`${cat}:${id}`));
}
export function buy(p, cat, id) {
  const it = itemOf(cat, id);
  if (!it) return 'Gibt es nicht.';
  if (owns(p, cat, id)) return null;
  if (p.coins < it.price) return `Dir fehlen noch ${it.price - p.coins} Taler.`;
  p.coins -= it.price; p.owned.push(`${cat}:${id}`); save();
  return null;
}
export function equip(p, cat, id) {
  if (!owns(p, cat, id)) return 'Erst kaufen.';
  if (cat === 'token') p.token = id; else p.equip[cat] = id;
  save(); return null;
}
export const ownedTokens = (p) => TOKENS.filter((t) => !p || owns(p, 'token', t.id));

// ───────── Belohnungen nach dem Spiel ─────────
// Berechnet die Belohnung für Spieler `pid` in einem beendeten Spiel (rein, ohne Speichern)
export function rewardFor(st, pid) {
  const p = st.players[pid], s = p.st || {};
  const order = ranking(st), place = order.indexOf(pid) + 1, n = st.players.length;
  const humans = st.players.filter((q) => !q.bot).length;
  const rounds = st.opts?.rounds ? Math.min(st.round, st.opts.rounds) : st.round;
  const lines = [];
  const add = (label, coins) => { if (coins > 0) lines.push({ label, coins }); };
  add('Mitgespielt', Math.min(40, 10 + rounds * 3));
  if (place === 1) add('🏆 Sieg', 120 + n * 15);
  else if (place === 2) add('🥈 2. Platz', 50);
  else if (place === 3 && n >= 4) add('🥉 3. Platz', 25);
  add(`${s.bought || 0} Straßen gekauft`, (s.bought || 0) * 4);
  add(`${(s.houses || 0) + (s.hotels || 0)} Gebäude gebaut`, (s.houses || 0) * 2 + (s.hotels || 0) * 8);
  add('Miete kassiert', Math.floor((s.rentIn || 0) / 150));
  if (humans >= 2) add('👥 Mit Freunden gespielt', 25);
  const coins = lines.reduce((a, l) => a + l.coins, 0);
  const xp = 40 + (place === 1 ? 80 : place === 2 ? 35 : 10) + Math.min(60, rounds * 2) + Math.floor((s.rentIn || 0) / 400);
  return { pid, place, coins, xp, lines, rounds, worth: p.out ? 0 : netWorth(st, pid) };
}

// Belohnung einem Profil gutschreiben – jedes Spiel nur einmal (Spiel-ID). Liefert das Ergebnis (auch beim 2. Aufruf).
export function settle(profileId, st, pid) {
  const p = profileById(profileId); if (!p || !st.gid) return null;
  const done = p.done.find((d) => d.gid === st.gid);
  if (done) return { ...done.r, already: true, profile: p };
  const r = rewardFor(st, pid);
  const before = levelOf(p.xp);
  p.coins += r.coins; p.xp += r.xp;
  const after = levelOf(p.xp);
  r.levelUp = after > before ? after : 0;
  if (r.levelUp) { const bonus = 100 * (after - before); p.coins += bonus; r.lines.push({ label: `⭐ Level ${after} erreicht`, coins: bonus }); r.coins += bonus; }
  const S = p.stats, s = st.players[pid].st || {};
  S.games++; S.rounds += r.rounds; S.earned += r.coins;
  if (r.place === 1) { S.wins++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); } else S.streak = 0;
  if (r.place <= 3) S.podium++;
  if (st.players[pid].out) S.bankrupt++;
  for (const k of ['bought', 'houses', 'hotels', 'rentIn', 'passGo', 'jail', 'cards', 'trades', 'auctions', 'doubles']) S[k] += s[k] || 0;
  S.rentMax = Math.max(S.rentMax, s.rentMax || 0);
  S.bestWorth = Math.max(S.bestWorth, r.worth);
  p.history.unshift({ t: Date.now(), place: r.place, n: st.players.length, coins: r.coins, rounds: r.rounds, vs: st.players.filter((q) => q.id !== pid).map((q) => q.name).slice(0, 5) });
  p.history = p.history.slice(0, 20);
  p.done.unshift({ gid: st.gid, r }); p.done = p.done.slice(0, 15);
  save();
  return { ...r, profile: p };
}

// ───────── Freunde (lokale Liste) ─────────
export function addFriend(p, f) {
  const code = String(f.code || '').toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) return 'Ein Freundescode hat 6 Zeichen.';
  if (code === p.code) return 'Das ist dein eigener Code 😉';
  const ex = p.friends.find((x) => x.code === code);
  if (ex) { Object.assign(ex, { name: f.name || ex.name, avatar: f.avatar || ex.avatar }); save(); return null; }
  p.friends.push({ code, name: f.name || null, avatar: f.avatar || null, added: Date.now() });
  save(); return null;
}
export function removeFriend(p, code) { p.friends = p.friends.filter((f) => f.code !== code); save(); }
export function renameFriendsFromStatus(p, list) {
  let ch = false;
  for (const s of list) {
    const f = p.friends.find((x) => x.code === s.code);
    if (f && s.name && (f.name !== s.name || f.avatar !== s.avatar)) { f.name = s.name; f.avatar = s.avatar; ch = true; }
  }
  if (ch) save();
}
