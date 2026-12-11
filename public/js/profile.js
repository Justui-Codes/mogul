// Konten auf diesem Gerät. Jedes Konto gehört zu einer E-Mail-Adresse und liegt auf dem Server.
// Das Gerät hält eine Kopie (sofort sichtbar, auch offline) und schickt Änderungen nach und nach an den Server.
// Der Server entscheidet verbindlich – seine Antwort ersetzt die Kopie.
import { ls, api } from './net.js';
import * as P from './progress.js';

export { CATALOG, CHEST_TIERS, CHEST_PPM, chestPool, chestReady, chestDay, questsToday, questOf, QUEST_BONUS, itemOf, levelOf, levelInfo, titleOf, owns, ownedTokens, TITLES } from './progress.js';

const KEY = 'mogul.accounts';
let DB = null;
const listeners = new Map(); // Ereignis → Set(fn)
export const on = (t, fn) => { if (!listeners.has(t)) listeners.set(t, new Set()); listeners.get(t).add(fn); return () => listeners.get(t).delete(fn); };
const emit = (t, d) => { for (const fn of listeners.get(t) || []) { try { fn(d); } catch (e) { console.error(e); } } };
export const onProfileChange = (fn) => on('change', fn);

function load() {
  if (DB) return DB;
  DB = ls.get(KEY) || { list: [], active: null };
  for (const e of DB.list) { e.queue ||= []; P.repair(e.doc); }
  return DB;
}
function save() { ls.set(KEY, DB); emit('change'); }

const entry = (id) => load().list.find((e) => e.id === id) || null;
export const profiles = () => load().list.map((e) => e.doc);
export const activeProfile = () => { const d = load(); return (d.list.find((e) => e.id === d.active) || d.list[0])?.doc || null; };
export const profileById = (id) => entry(id)?.doc || null;
export const tokenOf = (id) => entry(id)?.token || null;
export const isExpired = (id) => !!entry(id)?.expired;
export const pending = () => load().list.reduce((n, e) => n + e.queue.length, 0);
export function setActive(id) { const d = load(); if (d.list.some((e) => e.id === id)) { d.active = id; save(); } }

function addEntry({ token, doc, seal }) {
  const d = load();
  const old = d.list.find((e) => e.id === doc.id);
  if (old) { old.token = token; old.expired = false; if (seal) old.seal = seal; rebase(old, doc, false); }
  else d.list.push({ id: doc.id, token, seal: seal || null, doc: P.repair(doc), queue: [] });
  d.active = doc.id; save();
  return profileById(doc.id);
}

// ───────── Anmelden / Registrieren ─────────
export async function register(form, legacy) {
  const r = await api('api/auth/register', { ...form, import: legacy ? legacyData(legacy) : null });
  if (legacy) markMigrated(legacy);
  return addEntry(r);
}
export async function login(email, password) {
  try { return addEntry(await api('api/auth/login', { email, password })); }
  catch (x) {
    // Konto fehlt auf dem Server (z. B. nach einem Server-Neustart ohne Datenbank)?
    // Liegt eine Kopie auf diesem Gerät, wird das Konto damit neu angelegt – mit dem eingegebenen Passwort.
    const mail = String(email || '').trim().toLowerCase();
    const old = x.status === 404 && load().list.find((e) => String(e.doc.email || '').toLowerCase() === mail);
    if (!old) throw x;
    if (old.seal && await restoreEntry(old)) { const p = profileById(old.id); p.restored = true; return p; }
    const d = old.doc;
    const imp = { coins: d.coins, xp: d.xp, stats: d.stats, owned: d.owned, equip: d.equip, friends: d.friends, history: d.history, done: d.done, code: d.code, token: d.token };
    const r = await api('api/auth/register', { email, password, name: d.name, avatar: d.avatar, token: d.token, import: imp });
    const db = load();
    db.list = db.list.filter((e) => e !== old);
    const p = addEntry(r);
    p.restored = true;
    return p;
  }
}
export async function logout(id) {
  const e = entry(id); if (!e) return;
  try { await flush(); } catch { /* */ }
  try { await api('api/auth/logout', { token: e.token }); } catch { /* */ }
  const d = load();
  d.list = d.list.filter((x) => x.id !== id);
  if (d.active === id) d.active = d.list[0]?.id || null;
  save();
}
// Konto von diesem Gerät entfernen (bleibt auf dem Server) – ohne Abmelden beim Server, klappt auch offline/abgelaufen
export function forget(id) {
  const d = load();
  d.list = d.list.filter((x) => x.id !== id);
  if (d.active === id) d.active = d.list[0]?.id || null;
  save();
}
// Konto endgültig löschen (Server + Gerät). Ist die Anmeldung abgelaufen, braucht es das Passwort.
export async function deleteAccount(id, password) {
  const e = entry(id); if (!e) return;
  await api('api/auth/delete', password ? { email: e.doc.email, password } : { token: e.token });
  forget(id);
}
export const changePassword = (id, old, password) => api('api/auth/password', { token: tokenOf(id), old, password });
export const admin = (body) => api('api/admin', { token: tokenOf(activeProfile()?.id), ...body });

// ───────── Abgleich mit dem Server ─────────
function rebase(e, doc, store = true) {
  e.doc = P.repair(doc);
  for (const o of e.queue) P.applyOp(e.doc, o);
  if (store) save();
}
// Neuer Stand vom Server (Live-Verbindung)
export function onPush(doc, seal) { const e = entry(doc?.id); if (e) { if (seal) e.seal = seal; rebase(e, doc); } }

function expired(e) { if (!e.expired) { e.expired = true; save(); emit('expired', e.doc); } }

// Server kennt das Konto nicht mehr (Neustart ohne Datenbank)? → mit der versiegelten Sicherung zurückholen
async function restoreEntry(e) {
  if (!e.seal) return false;
  try {
    const r = await api('api/auth/restore', { seal: e.seal, token: e.token });
    e.token = r.token; e.seal = r.seal; e.expired = false; rebase(e, r.doc);
    emit('restored', e.doc);
    return true;
  } catch { return false; }
}
async function lost(e) { if (!(await restoreEntry(e))) expired(e); }

let flushing = null, flushT = null;
function scheduleFlush(ms = 250) { clearTimeout(flushT); flushT = setTimeout(() => flush().catch(() => {}), ms); }
export async function flush() {
  if (flushing) return flushing;
  flushing = (async () => {
    for (const e of load().list) {
      while (e.queue.length && !e.expired) {
        const ops = e.queue.slice(0, 40);
        let r;
        try { r = await api('api/me/ops', { token: e.token, ops }); }
        catch (x) {
          if (x.status === 401) { await lost(e); if (e.expired) break; continue; }
          scheduleFlush(x.status === 429 ? 8000 : 6000); return; // offline oder Server schläft – später nochmal
        }
        e.queue.splice(0, ops.length);
        if (r.seal) e.seal = r.seal;
        rebase(e, r.doc);
        const bad = r.results.filter(Boolean);
        if (bad.length) emit('rejected', bad[0]);
        if (r.friends) emit('friends', { id: e.id, list: r.friends });
      }
    }
  })();
  try { await flushing; } finally { flushing = null; }
}
export async function refreshAll() {
  await flush().catch(() => {});
  for (const e of load().list) {
    if (e.expired) continue;
    try { const r = await api('api/me', { token: e.token }); if (r.seal) e.seal = r.seal; rebase(e, r.doc); }
    catch (x) { if (x.status === 401) await lost(e); }
  }
}
addEventListener('online', () => scheduleFlush(500));

function op(id, o) {
  const e = entry(id); if (!e) return 'Kein Konto.';
  o.at = Date.now();
  const err = P.applyOp(e.doc, o);
  if (err) return err;
  e.queue.push(o); save(); scheduleFlush();
  return null;
}

// ───────── Aktionen (wirken sofort auf dem Gerät, der Server bestätigt) ─────────
export const buy = (p, cat, id) => op(p.id, { t: 'buy', cat, id });
export const equip = (p, cat, id) => op(p.id, { t: 'equip', cat, id });
export const updateProfile = (id, patch) => op(id, { t: 'patch', ...patch });
export const addFriend = (p, f) => op(p.id, { t: 'friendAdd', code: String(f.code || '').toUpperCase(), name: f.name || null, avatar: f.avatar || null });
export const removeFriend = (p, code) => op(p.id, { t: 'friendDel', code });
export const declineRequest = (p, code) => op(p.id, { t: 'reqDel', code });
export const requests = (p) => (p?.inbox || []).filter((m) => m.t === 'friendreq' && !p.friends.some((f) => f.code === m.from?.code));

// Belohnung nach dem Spiel gutschreiben – jedes Spiel nur einmal (Spiel-ID)
export function settle(profileId, st, pid) {
  const e = entry(profileId); if (!e || !st.gid) return null;
  const done = e.doc.done.find((d) => d.gid === st.gid);
  if (done) return { ...done.r, already: true, profile: e.doc };
  const o = P.rewardFor(st, pid);
  if (op(profileId, o)) return null;
  const r = e.doc.done.find((d) => d.gid === st.gid)?.r;
  return r ? { ...r, xp: o.xp, profile: e.doc } : null;
}

// ───────── Alte Geräte-Profile (vor den Konten) ─────────
export function legacyProfiles() {
  const old = ls.get('mogul.profiles');
  return (old?.list || []).filter((p) => p && p.name && !p.migrated);
}
function legacyData(id) {
  const p = legacyProfiles().find((x) => x.id === id); if (!p) return null;
  const { coins, xp, stats, owned, equip: eq, friends, history, done, code, token } = p;
  return { coins, xp, stats, owned, equip: eq, friends, history, done: (done || []).map((d) => ({ gid: d.gid, r: { place: d.r?.place, coins: d.r?.coins, xp: d.r?.xp, rounds: d.r?.rounds } })), code, token };
}
function markMigrated(id) {
  const old = ls.get('mogul.profiles'); if (!old) return;
  for (const p of old.list) if (p.id === id) p.migrated = true;
  ls.set('mogul.profiles', old);
}

// Truhe (Beta): der Server zieht, das Gerät übernimmt den neuen Stand
// Echtgeld-Kauf (nur geheime Figuren): Bezahlseite holen bzw. nach der Rückkehr freischalten
export async function payCheckout(id, cat, item, to = null) {
  const e = entry(id); if (!e) throw new Error('Kein Konto.');
  return api('api/me/pay', { token: e.token, cat, id: item, ...(to ? { to } : {}) });
}
// Geschenk mit Talern: der Server bucht ab und gibt es dem Freund
export async function giftBuy(id, to, cat, item) {
  const e = entry(id); if (!e) throw new Error('Kein Konto.');
  await flush().catch(() => {});
  const r = await api('api/me/gift', { token: e.token, to, cat, id: item });
  if (r.seal) e.seal = r.seal;
  rebase(e, r.doc);
  return r;
}
export async function giftCheck(id, to, key) {
  const e = entry(id); if (!e) throw new Error('Kein Konto.');
  return api('api/me/giftcheck', { token: e.token, to, key });
}
export async function payConfirm(session) {
  const ids = [load().active, ...load().list.map((x) => x.id)];
  let last = null;
  for (const id of [...new Set(ids)]) {
    const e = entry(id); if (!e?.token) continue;
    try {
      const r = await api('api/me/paid', { token: e.token, session });
      if (r.doc) { if (r.seal) e.seal = r.seal; rebase(e, r.doc); setActive(id); }
      return r;
    } catch (err) { last = err; if (!/anderen Konto/.test(err.message)) throw err; }
  }
  throw last || new Error('Bitte melde dich mit dem Konto an, mit dem du bezahlt hast.');
}
export async function openChest(id) {
  const e = entry(id); if (!e) throw new Error('Kein Konto.');
  await flush().catch(() => {});
  const r = await api('api/me/chest', { token: e.token });
  if (r.seal) e.seal = r.seal;
  rebase(e, r.doc);
  return r.prize;
}
