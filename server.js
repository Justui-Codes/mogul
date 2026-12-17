// Mogul – Mehrspieler-Server (keine Abhängigkeiten, nur Node ≥ 18).
// Alle Spieler verbinden sich mit DIESEM Server (kein Peer-to-Peer): Der Server hält den Spielstand,
// prüft jeden Zug mit derselben Engine wie im Browser und schickt Änderungen per Server-Sent-Events.
//
//   node server.js            → http://localhost:3000
//   PORT=8080 node server.js  → anderer Port
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createGame, apply, publicState, eventDuration } from './public/js/engine.js';
import { botAction, botPaBid } from './public/js/bot.js';
import { TOKENS, AVATARS, BOT_NAMES, BOT_DICE, DEFAULT_OPTS } from './public/js/data.js';
import { levelOf } from './public/js/progress.js';
import * as ACC from './accounts.js';
import * as PAY from './pay.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(__dirname, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PORT = Number(process.env.PORT || 3000);
const MAX_SEATS = 9;
const ROOM_TTL = 1000 * 60 * 60 * 24; // 24 h ohne Aktivität
const KEEP_MAX = 1000 * 60 * 60 * 24 * 30; // Wachhalten höchstens 30 Tage am Stück (außer „unbegrenzt“)

// Version der App = Prüfsumme aller Dateien in public/ – ändert sich mit jedem Update
function appVersion() {
  const h = crypto.createHash('sha1');
  const walk = (dir) => { for (const f of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const p = path.join(dir, f.name); if (f.isDirectory()) walk(p); else { h.update(f.name); h.update(fs.readFileSync(p)); } } };
  try { walk(PUBLIC); } catch { /* */ }
  return h.digest('hex').slice(0, 12);
}
const VERSION = appVersion();

const rooms = new Map();
const people = new Map();   // Freundescode → { code, conns:Set (offene Verbindungen), sent, rate, seen }
const watchers = new Map(); // Freundescode → Set(Codes, die diesen Code in ihrer Freundesliste haben)

// ───────────────────────── Hilfen ─────────────────────────

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function newCode() {
  for (let i = 0; i < 200; i++) {
    let c = '';
    for (let k = 0; k < 4; k++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
  throw new Error('Keine freien Raumcodes');
}
const secret = () => crypto.randomBytes(12).toString('hex');
const cleanName = (n, fallback) => String(n ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || fallback;

// Geheime (Echtgeld-)Figuren nur für Konten, die sie gekauft haben
const secretOk = (id, pcode) => { const t = TOKENS.find((x) => x.id === id); if (!t?.secret) return true; const a = pcode && ACC.findCode(pcode); return !!a && a.owned.includes('token:' + id); };
function freeToken(room, wanted, pcode = null) {
  const used = new Set(room.seats.map((s) => s.token));
  if (wanted && !used.has(wanted) && TOKENS.some((t) => t.id === wanted) && secretOk(wanted, pcode)) return wanted;
  return TOKENS.find((t) => !used.has(t.id) && !t.secret).id;
}
const tokenColor = (id) => TOKENS.find((t) => t.id === id).color;

// Profil-Angaben eines Spielers: mit Konto (Sitzungs-Token in `auth`) kommen sie vom Server, sonst Gast
function profileBits(b = {}) {
  const a = ACC.auth(b.auth);
  if (a) return { avatar: a.avatar, skin: a.equip.skin, dice: a.equip.dice || 'white', lvl: levelOf(a.xp), pcode: a.code, admin: ACC.isAdmin(a) };
  return { avatar: AVATARS.includes(b.avatar) ? b.avatar : null, skin: 'silver', dice: 'white', lvl: 0, pcode: null, admin: false };
}
function seatFromAccount(s) {
  const a = s.pcode && ACC.findCode(s.pcode); if (!a) return;
  s.avatar = a.avatar; s.skin = a.equip.skin; s.dice = a.equip.dice || 'white'; s.lvl = levelOf(a.xp); s.admin = ACC.isAdmin(a);
}

function addSeat(room, { name, token, bot = false, ...extra }) {
  const bits = bot ? { avatar: '🤖', skin: 'silver', dice: BOT_DICE[Math.floor(Math.random() * BOT_DICE.length)], lvl: 0, pcode: null } : profileBits(extra);
  const tk = freeToken(room, bot ? null : token, bits.pcode);
  const seat = { name, token: tk, color: tokenColor(tk), bot, secret: bot ? null : secret(), online: 0, ...bits };
  const nt = room.opts?.teams || 0;
  if (nt >= 2) { const cnt = (t) => room.seats.filter((x) => x.team === t).length; seat.team = [...Array(nt).keys()].sort((x, y) => cnt(x) - cnt(y))[0]; }
  room.seats.push(seat);
  return seat;
}

// ── Raum wachhalten ──
// Ein Raum läuft sonst nach 24 h ohne Aktivität (und ohne verbundene Geräte) ab. Er bleibt bestehen, wenn
//  - ein Admin am Raum teilnimmt (Platz mit Admin-Konto): dann unbegrenzt, solange das Spiel nicht vorbei ist, oder
//  - ein Admin ihn bewusst wachhält: bis zu einer Uhrzeit (room.keep = Zeitpunkt in ms) oder unbegrenzt (room.keep = -1) –
//    auch wenn niemand mehr online ist, nicht einmal der Admin.
function hasAdminSeat(room) {
  if (!room.started || room.state?.phase === 'gameover') return false; // Lobby und beendete Spiele laufen normal ab
  return room.seats.some((s) => {
    if (s.bot || !s.pcode) return false;
    const a = ACC.findCode(s.pcode);
    return a ? ACC.isAdmin(a) : !!s.admin; // Konten noch nicht geladen (Server-Start): gemerktes Kennzeichen
  });
}
const roomKept = (room, now = Date.now()) => room.keep === -1 || room.keep > now || hasAdminSeat(room);
// Nächste Uhrzeit hh:mm in deutscher Zeit (heute, sonst morgen) als Zeitpunkt in ms
function nextBerlinTime(hh, mm, now = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]));
  const cur = Number(p.hour) * 60 + Number(p.minute);
  let delta = (hh * 60 + mm - cur + 1440) % 1440;
  if (delta === 0) delta = 1440;
  return Math.floor(now / 60000) * 60000 + delta * 60000;
}

function roomView(room) {
  return {
    code: room.code, host: room.host, started: room.started, opts: room.opts,
    seats: room.seats.map((s) => ({ name: s.name, token: s.token, color: s.color, bot: s.bot, online: s.online > 0, avatar: s.avatar || null, skin: s.skin || 'silver', dice: s.dice || 'white', lvl: s.lvl || 0, pcode: s.pcode || null, admin: !!s.admin, team: Number.isInteger(s.team) ? s.team : null })),
    watchers: watcherList(room),
    keep: room.keep || 0, keepAuto: hasAdminSeat(room),
  };
}

// Wer schaut gerade zu? (Zuschauer ohne Platz; je Konto nur einmal, Admins als „Admin“ markiert)
function watcherList(room) {
  const out = new Map(); let anon = 0;
  for (const c of room.clients || []) {
    if (seatIndex(room, c.secret) >= 0) continue;
    if (c.viewer) out.set(c.viewer.code, c.viewer); else anon++;
  }
  return [...out.values(), ...Array.from({ length: Math.min(anon, 5) }, () => ({ code: null, name: 'Jemand', avatar: null, admin: false }))];
}
// nur die Zuschauerliste an alle schicken (ohne den Raum als verändert zu markieren)
function pushView(room) { for (const c of room.clients) sendTo(c, room, []); }

function seatIndex(room, sec) {
  if (!sec) return -1;
  return room.seats.findIndex((s) => s.secret && s.secret === sec);
}

// ───────────────────────── Senden ─────────────────────────

// Raum als Datensatz (ohne Verbindungen) – für Datei und versiegelte Sicherung
const roomData = (r) => ({ code: r.code, created: r.created, touched: r.touched, keep: r.keep || 0, host: r.host, seats: r.seats.map(({ chatRate, ...s }) => ({ ...s, online: 0 })), opts: r.opts, started: r.started, state: r.state, chat: (r.chat || []).slice(-40), chatSeq: r.chatSeq || 0 });
const roomSeal = (r) => (r._seal ||= ACC.seal({ k: 'room', r: roomData(r), at: Date.now() }));

function sendTo(client, room, events = [], first = false) {
  const you = seatIndex(room, client.secret);
  const msg = {
    ...(you >= 0 ? { seal: roomSeal(room) } : {}), // Zuschauer bekommen keine Raum-Sicherung

    ...(first ? { chat: (room.chat || []).slice(-40) } : {}),
    t: 'sync',
    room: roomView(room),
    you,
    state: room.state ? publicState(room.state) : null,
    events,
  };
  try { client.res.write(`data: ${JSON.stringify(msg)}\n\n`); } catch { /* Verbindung weg */ }
}

function broadcast(room, events = []) {
  room.touched = Date.now(); room._seal = null;
  schedulePa(room);
  for (const c of room.clients) sendTo(c, room, events);
  for (const s of room.seats) if (s.pcode) notifyStatus(s.pcode);
  saveSoon();
}

// ───────────────────────── Freunde & Anwesenheit ─────────────────────────
// Freunde gehören zu Konten (accounts.js). Hier: wer gerade online ist und was die Freunde davon sehen.

function person(code) {
  let p = people.get(code);
  if (!p) { p = { code, conns: new Set(), sent: new Map(), rate: [], seen: 0 }; people.set(code, p); }
  return p;
}
const isOnline = (a) => !!people.get(a.code)?.conns.size;

// Freundeslisten → wer beobachtet wen
const watchSets = new Map(); // Code → Set(Codes in seiner Freundesliste)
function setWatch(a, gone = false) {
  for (const c of watchSets.get(a.code) || []) watchers.get(c)?.delete(a.code);
  const set = new Set(gone ? [] : a.friends.map((f) => f.code));
  watchSets.set(a.code, set);
  for (const c of set) { if (!watchers.has(c)) watchers.set(c, new Set()); watchers.get(c).add(a.code); }
  people.get(a.code)?.sent.clear();
}

// Was sieht `viewer` von `code`? Den Raum nur, wenn beide sich gegenseitig als Freunde haben.
function statusFor(code, viewer) {
  const acc = ACC.findCode(code), p = people.get(code);
  const online = !!p && p.conns.size > 0;
  const out = { code, known: !!acc, online, name: acc?.name || null, avatar: acc?.avatar || null, lvl: acc ? levelOf(acc.xp) : 0, room: null, playing: false, joinable: false };
  if (!online) return out;
  let best = null;
  for (const r of rooms.values()) {
    if (!r.seats.some((s) => s.pcode === code && !s.bot)) continue;
    if (r.started && r.state?.phase === 'gameover') continue;
    if (!best || r.touched > best.touched) best = r;
  }
  if (best) {
    out.playing = best.started;
    if (best.started && acc.friends.some((f) => f.code === viewer)) out.watch = best.code; // Freunde dürfen zuschauen
    if (!best.started && acc.friends.some((f) => f.code === viewer)) { out.room = best.code; out.joinable = best.seats.length < MAX_SEATS; }
  }
  return out;
}
function pushTo(code, msg) {
  const p = people.get(code); if (!p) return;
  const line = `data: ${JSON.stringify(msg)}\n\n`;
  for (const res of p.conns) { try { res.write(line); } catch { /* */ } }
}
function notifyStatus(code) {
  const ws = watchers.get(code); if (!ws) return;
  for (const wc of ws) {
    const w = people.get(wc); if (!w || !w.conns.size) continue;
    const st = statusFor(code, wc), js = JSON.stringify(st);
    if (w.sent.get(code) === js) continue;
    w.sent.set(code, js);
    pushTo(wc, { t: 'status', s: st });
  }
}
function friendList(a) {
  const p = person(a.code);
  return a.friends.map((f) => { const s = statusFor(f.code, a.code); p.sent.set(f.code, JSON.stringify(s)); return s; });
}
function rateOk(p, max = 20) {
  const now = Date.now();
  p.rate = p.rate.filter((t) => now - t < 60000);
  if (p.rate.length >= max) return false;
  p.rate.push(now); return true;
}

// Konto hat sich auf dem Server geändert → alle Geräte dieses Kontos informieren
ACC.hooks.changed = (a) => {
  pushTo(a.code, { t: 'account', doc: ACC.pubDoc(a), seal: ACC.sealOf(a) }); notifyStatus(a.code);
  for (const r of rooms.values()) {
    const i = r.seats.findIndex((s) => s.pcode === a.code);
    if (i < 0) continue;
    seatFromAccount(r.seats[i]);
    if (r.state?.players[i]) r.state.players[i].admin = r.seats[i].admin;
    broadcast(r);
  }
};
ACC.hooks.gift = (a, coins, note) => pushTo(a.code, { t: 'gift', coins, note });
ACC.hooks.kicked = (a) => { pushTo(a.code, { t: 'kicked' }); const p = people.get(a.code); if (p) for (const res of p.conns) { try { res.end(); } catch { /* */ } } };
// Neuer Vorschlag → allen Admins, die gerade online sind, Bescheid geben
ACC.hooks.idea = (it) => { for (const a of ACC.all()) if (ACC.isAdmin(a) && a.code) pushTo(a.code, { t: 'idea', item: { id: it.id, cat: it.cat, text: it.text.slice(0, 80), from: it.from.name }, n: ACC.ideasNew() }); };
// Admin hat geantwortet → dem Spieler Bescheid geben (falls online; sonst sieht er es beim nächsten Start)
ACC.hooks.ideaReply = (a, it) => pushTo(a.code, { t: 'ideaReply', by: it.replyBy, q: it.text.slice(0, 60), reply: it.reply.slice(0, 120), n: ACC.unreadReplies(a) });
ACC.hooks.poll = (pl) => { for (const code of people.keys()) pushTo(code, { t: 'poll', q: pl.q, by: pl.by }); };
ACC.hooks.removed = (a) => { setWatch(a, true); notifyStatus(a.code); people.delete(a.code); };

// Neue Freunde: Anfrage beim anderen Konto hinterlegen (bleibt gespeichert, bis sie beantwortet ist)
function afterFriendChange(a, before) {
  const now = new Set(a.friends.map((f) => f.code));
  for (const code of now) {
    if (before.has(code)) continue;
    const b = ACC.findCode(code); if (!b) continue;
    if (b.friends.some((f) => f.code === a.code)) { notifyStatus(code); continue; }
    if (b.inbox.some((m) => m.t === 'friendreq' && m.from?.code === a.code)) continue;
    const msg = { t: 'friendreq', from: ACC.pubPerson(a), at: Date.now() };
    b.inbox = b.inbox.concat(msg).slice(-30);
    ACC.save(b);
    pushTo(b.code, msg); pushTo(b.code, { t: 'account', doc: ACC.pubDoc(b), seal: ACC.sealOf(b) });
  }
  setWatch(a);
  pushTo(a.code, { t: 'friends', list: friendList(a) });
  notifyStatus(a.code);
}

function presenceStream(req, res, url) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  if (!ACC.isReady()) { res.end('retry: 4000\n\n'); return; }
  const a = ACC.auth(String(url.searchParams.get('t') || ''));
  if (!a) { res.end(`data: ${JSON.stringify({ t: 'kicked' })}\n\n`); return; }
  const p = person(a.code);
  res.write('retry: 3000\n\n');
  p.conns.add(res); p.seen = Date.now();
  res.write(`data: ${JSON.stringify({ t: 'hello', doc: ACC.pubDoc(a), seal: ACC.sealOf(a), friends: friendList(a), ideas: ACC.isAdmin(a) ? ACC.ideasNew() : undefined, replies: ACC.unreadReplies(a) })}\n\n`);
  notifyStatus(a.code);
  const hb = setInterval(() => { try { res.write(': ♥\n\n'); } catch { /* */ } }, 20000);
  req.on('close', () => {
    clearInterval(hb);
    p.conns.delete(res); p.seen = Date.now();
    if (!p.conns.size) notifyStatus(p.code);
  });
}

// ───────────────────────── Computergegner ─────────────────────────

function scheduleBot(room, lastEvents = []) {
  clearTimeout(room.botTimer);
  room.botTimer = null;
  if (!room.state || room.state.phase === 'gameover') return;
  if (!botAction(room.state)) return;
  const fast = room.state.opts.fast; // im Schnellmodus nur Pausen kürzen, Bewegungen behalten ihr Tempo
  const dur = lastEvents.reduce((s, e) => s + eventDuration(e) * (fast && e.t !== 'move' ? 0.65 : 1), 0);
  room.botTimer = setTimeout(() => runBot(room), Math.min(9000, (fast ? 450 : 700) + dur));
}

function runBot(room) {
  room.botTimer = null;
  if (!room.state) return;
  const a = botAction(room.state);
  if (!a) return;
  const r = apply(room.state, a);
  if (r.error) { console.warn(`[${room.code}] Bot-Aktion abgelehnt:`, JSON.stringify(a), r.error); return; }
  room.state = r.state;
  broadcast(room, r.events);
  scheduleBot(room, r.events);
}

// Spieler-Auktion: Ende automatisch melden, Computergegner bieten lassen
function schedulePa(room) {
  clearTimeout(room.paEndT); clearTimeout(room.paBotT);
  const pa = room.state?.pa; if (!pa || room.state.phase === 'gameover') return;
  room.paEndT = setTimeout(() => paApply(room, { type: 'paEnd', by: pa.seller }), Math.max(0, pa.ends - Date.now()) + 60);
  room.paBotT = setTimeout(() => { const b = room.state && botPaBid(room.state); if (b) paApply(room, b); }, 1000 + Math.random() * 1800);
}
function paApply(room, a) {
  if (!room.state?.pa) return;
  const r = apply(room.state, a);
  if (r.error) return;
  room.state = r.state;
  broadcast(room, r.events);
  scheduleBot(room, r.events);
}

// ───────────────────────── Persistenz ─────────────────────────

let saveTimer = null;
function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const out = [];
      for (const r of rooms.values()) {
        out.push(roomData(r));
      }
      const tmp = path.join(DATA_DIR, 'rooms.json.tmp');
      fs.writeFileSync(tmp, JSON.stringify(out));
      fs.renameSync(tmp, path.join(DATA_DIR, 'rooms.json'));
    } catch (e) { console.warn('Speichern fehlgeschlagen:', e.message); }
  }, 1500);
}

function loadRooms() {
  try {
    const list = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'rooms.json'), 'utf8'));
    for (const r of list) {
      if (Date.now() - r.touched > ROOM_TTL && !roomKept(r)) continue;
      rooms.set(r.code, { ...r, clients: new Set(), botTimer: null });
      scheduleBot(rooms.get(r.code)); schedulePa(rooms.get(r.code));
    }
    if (rooms.size) console.log(`${rooms.size} gespeicherte Räume geladen.`);
  } catch { /* noch nichts gespeichert */ }
}

setInterval(() => {
  const now = Date.now();
  for (const [code, r] of rooms) {
    if (r.clients.size === 0 && now - r.touched > ROOM_TTL && !roomKept(r, now)) { clearTimeout(r.botTimer); rooms.delete(code); }
  }
}, 1000 * 60 * 30).unref();

// ───────────────────────── API ─────────────────────────

function readBody(req, max = 600000) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > max) { reject(new Error('zu groß')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch { reject(new Error('Ungültiges JSON')); } });
    req.on('error', reject);
  });
}

const json = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
};
const fail = (res, msg, code = 400) => json(res, code, { error: msg });

function getRoom(code) {
  return rooms.get(String(code || '').toUpperCase().trim());
}

async function handleApi(req, res, url) {
  const route = url.pathname;

  if (route === '/api/ping') return json(res, 200, { ok: true, rooms: rooms.size, accounts: ACC.isReady(), v: VERSION });
  if (route === '/api/version') return json(res, 200, { v: VERSION });
  if (route === '/api/room' && req.method === 'GET') {
    const r = getRoom(url.searchParams.get('code'));
    return r ? json(res, 200, { ok: true, started: r.started, seats: r.seats.length }) : fail(res, 'Raum nicht gefunden.', 404);
  }

  if (route === '/api/presence' && req.method === 'GET') return presenceStream(req, res, url);

  if (route === '/api/stream' && req.method === 'GET') {
    const room = getRoom(url.searchParams.get('code'));
    if (!room) return fail(res, 'Raum nicht gefunden.', 404);
    const sec = url.searchParams.get('secret') || '';
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
    });
    res.write('retry: 1500\n\n');
    const client = { res, secret: sec };
    const idx = seatIndex(room, sec);
    if (idx < 0) {
      // Zuschauer: mit Konto anmelden, damit die Spieler sehen, wer zuschaut
      const v = ACC.isReady() ? ACC.auth(url.searchParams.get('me') || '') : null;
      if (v && !room.seats.some((s) => s.pcode === v.code)) client.viewer = { code: v.code, name: v.name, avatar: v.avatar || null, admin: ACC.isAdmin(v) };
    }
    room.clients.add(client);
    if (idx >= 0) room.seats[idx].online++;
    sendTo(client, room, [], true);
    if (idx >= 0) broadcast(room); // Anwesenheit aktualisieren
    else pushView(room); // neuer Zuschauer
    const hb = setInterval(() => { try { res.write(': ♥\n\n'); } catch { /* */ } }, 15000);
    req.on('close', () => {
      clearInterval(hb);
      room.clients.delete(client);
      const i = seatIndex(room, sec);
      if (i >= 0) { room.seats[i].online = Math.max(0, room.seats[i].online - 1); broadcast(room); } else pushView(room);
    });
    return;
  }

  if (req.method !== 'POST') return fail(res, 'Nicht erlaubt.', 405);
  // Stripe-Webhook: braucht den unveränderten Text für die Signaturprüfung
  if (route === '/api/pay/webhook') {
    const raw = await new Promise((ok, no) => { let n = 0; const c = []; req.on('data', (d) => { n += d.length; if (n > 300000) { no(new Error('zu groß')); req.destroy(); } else c.push(d); }); req.on('end', () => ok(Buffer.concat(c).toString('utf8'))); req.on('error', no); }).catch(() => null);
    const ev = raw && PAY.verifyWebhook(raw, req.headers['stripe-signature']);
    if (!ev) return fail(res, 'Ungültige Signatur.', 400);
    if (ev.type === 'checkout.session.completed' || ev.type === 'checkout.session.async_payment_succeeded') {
      const o = ev.data?.object || {};
      if (o.payment_status === 'paid' && o.metadata?.acc && o.metadata?.item) ACC.grantPaid(o.metadata.to || o.metadata.acc, o.metadata.item, o.id, o.metadata.acc);
    }
    return json(res, 200, { received: true });
  }
  let body;
  try { body = await readBody(req, route === "/api/admin" ? 20_000_000 : 600000); } catch (e) { return fail(res, e.message); }

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';

  // ── Konten ──
  if (route === '/api/polls') { try { return json(res, 200, ACC.pollList(body.token)); } catch (e) { return fail(res, e.message); } }
  if (route.startsWith('/api/auth/') || route.startsWith('/api/me') || route.startsWith('/api/dm/') || route === '/api/polls/vote' || route === '/api/admin' || route === '/api/invite') {
    if (!ACC.isReady()) return fail(res, 'Der Server startet gerade – versuch es gleich noch einmal.', 503);
    const ua = req.headers['user-agent'];
    try {
      if (route === '/api/auth/register') { const r = await ACC.register(body, ip, ua); afterFriendChange(ACC.findCode(r.doc.code), new Set()); return json(res, 200, r); }
      if (route === '/api/auth/login') return json(res, 200, await ACC.login(body, ip, ua));
      if (route === '/api/auth/delete') return json(res, 200, await ACC.deleteSelf(body, ip));
      if (route === '/api/auth/restore') { const r = ACC.restore(body, ua); const a2 = ACC.findCode(r.doc.code); if (a2) afterFriendChange(a2, new Set()); return json(res, 200, r); }
    } catch (e) { return fail(res, e.message, e.status || 400); }
    const a = ACC.auth(body.token);
    if (!a) return fail(res, 'Du bist abgemeldet. Bitte melde dich neu an.', 401);
    try {
      if (route === '/api/auth/logout') { ACC.logout(a, body.token); return json(res, 200, { ok: true }); }
      if (route === '/api/auth/password') { await ACC.changePassword(a, body.old, body.password); return json(res, 200, { ok: true }); }
      if (route === '/api/me') return json(res, 200, { doc: ACC.pubDoc(a), seal: ACC.sealOf(a) });
      if (route === '/api/me/pay') { if (!rateOk(person(a.code), 20)) return fail(res, 'Bitte warte kurz.', 429); return json(res, 200, await PAY.createCheckout(a, String(body.cat || ''), String(body.id || ''), PAY.baseUrl(req), body.to ? ACC.giftTarget(a, body.to) : null)); }
      if (route === '/api/me/gift') { if (!rateOk(person(a.code), 30)) return fail(res, 'Bitte warte kurz.', 429); const r = ACC.giftBuy(a, body); return json(res, 200, { ...r, doc: ACC.pubDoc(a), seal: ACC.sealOf(a) }); }
      if (route === '/api/me/giftcheck') return json(res, 200, ACC.giftOwns(a, body.to, body.key));
      if (route === '/api/me/paid') {
        const s = await PAY.lookupSession(body.session);
        if (!s.paid) return json(res, 200, { ok: false, msg: 'Die Zahlung ist noch nicht abgeschlossen.' });
        if (s.acc !== a.id) return fail(res, 'Diese Zahlung gehört zu einem anderen Konto.', 403);
        const g = ACC.grantPaid(s.to || s.acc, s.item, s.id, s.acc);
        return json(res, 200, { ok: g.ok, item: s.item, name: g.it?.name, again: !!g.again, gift: s.to ? (ACC.accountById(s.to)?.name || 'deinem Freund') : null, doc: ACC.pubDoc(a), seal: ACC.sealOf(a) });
      }
      if (route === '/api/dm/list') return json(res, 200, ACC.dmOverview(a));
      if (route === '/api/polls/vote') return json(res, 200, ACC.pollVote(a, body));
      if (route === '/api/dm/thread') return json(res, 200, { list: ACC.dmThread(a, body.with) });
      if (route === '/api/dm/state') {
        // Vorschlag: sehen, ob der andere gerade im Chat ist oder schreibt (nur an Freunde, nichts wird gespeichert)
        const to = String(body.to || '').toUpperCase(), s = String(body.s || '');
        if (!['open', 'typing', 'closed'].includes(s) || !a.friends.some((f) => f.code === to)) return fail(res, 'Ungültig.');
        pushTo(to, { t: 'dmstate', from: a.code, s });
        return json(res, 200, { ok: true });
      }
      if (route === '/api/dm/send') {
        const { m, target } = ACC.dmSend(a, body);
        pushTo(target.code, { t: 'dm', m, from: { code: a.code, name: a.name, avatar: a.avatar }, n: ACC.dmUnread(target) });
        return json(res, 200, { m });
      }
      if (route === '/api/me/chest') {
        const prize = ACC.openChest(a);
        const doc = ACC.pubDoc(a), seal = ACC.sealOf(a);
        for (const res2 of person(a.code).conns) { try { res2.write(`data: ${JSON.stringify({ t: 'account', doc, seal })}\n\n`); } catch { /* */ } }
        return json(res, 200, { prize, doc, seal });
      }
      if (route === '/api/me/ops') {
        const p = person(a.code);
        if (!rateOk(p, 60)) return fail(res, 'Nicht so schnell – warte kurz.', 429);
        const before = new Set(a.friends.map((f) => f.code)), meta = JSON.stringify([a.name, a.avatar, a.xp, a.equip.skin, a.equip.dice]);
        const results = ACC.applyOps(a, body.ops);
        const after = a.friends.map((f) => f.code);
        if (after.length !== before.size || after.some((c) => !before.has(c))) afterFriendChange(a, before);
        else if (JSON.stringify([a.name, a.avatar, a.xp, a.equip.skin, a.equip.dice]) !== meta) notifyStatus(a.code);
        const doc = ACC.pubDoc(a);
        for (const res2 of p.conns) { try { res2.write(`data: ${JSON.stringify({ t: 'account', doc, seal: ACC.sealOf(a) })}\n\n`); } catch { /* */ } }
        return json(res, 200, { doc, seal: ACC.sealOf(a), results, friends: a.friends.map((f) => statusFor(f.code, a.code)) });
      }
      if (route === '/api/admin') {
        if (!ACC.isAdmin(a)) return fail(res, 'Nur für Admins.', 403);
        if (body.op === 'games') {
          // laufende Online-Spiele, damit Admins zuschauen können
          const list = [...rooms.values()].filter((r) => r.started && r.state && !r.state.over).map((r) => ({ code: r.code, round: r.state.round, players: r.seats.map((s) => ({ name: s.name, bot: !!s.bot, online: s.online > 0, avatar: s.avatar || null })), watchers: watcherList(r).length, touched: r.touched }))
            .sort((x, y) => y.touched - x.touched);
          return json(res, 200, { list });
        }
        if (body.op === 'roomKeep') {
          // Raum wachhalten: until = { time: 'HH:MM' } | { forever: true } | null (aus)
          const room = rooms.get(String(body.code || '').toUpperCase());
          if (!room) return fail(res, 'Den Raum gibt es nicht mehr.', 404);
          const u = body.until;
          if (!u) room.keep = 0;
          else if (u.forever === true) room.keep = -1;
          else {
            const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(u.time || ''));
            if (!m) return fail(res, 'Uhrzeit bitte als HH:MM angeben.');
            room.keep = Math.min(nextBerlinTime(Number(m[1]), Number(m[2])), Date.now() + KEEP_MAX);
          }
          console.log(`🛏 Raum ${room.code}: Wachhalten ${room.keep === -1 ? 'unbegrenzt' : room.keep ? 'bis ' + new Date(room.keep).toLocaleString('de-DE', { timeZone: 'Europe/Berlin' }) : 'aus'} (von ${a.name})`);
          saveSoon(); pushView(room);
          return json(res, 200, { keep: room.keep, keepAuto: hasAdminSeat(room) });
        }
        return json(res, 200, await ACC.admin(a, body, isOnline));
      }
      // Einladung in einen Raum
      if (!rateOk(person(a.code))) return fail(res, 'Nicht so schnell – warte kurz.', 429);
      const to = String(body.to || '').toUpperCase();
      const room = getRoom(body.room);
      if (!room) return fail(res, 'Raum nicht gefunden.', 404);
      if (room.started) return fail(res, 'Das Spiel läuft schon.');
      if (!room.seats.some((s) => s.pcode === a.code)) return fail(res, 'Du bist nicht in diesem Raum.');
      if (room.seats.some((s) => s.pcode === to)) return fail(res, 'Ist schon im Raum.');
      if (!people.get(to)?.conns.size) return fail(res, 'Dein Freund ist gerade nicht online.');
      pushTo(to, { t: 'invite', from: ACC.pubPerson(a), room: room.code, n: room.seats.length, at: Date.now() });
      return json(res, 200, { ok: true });
    } catch (e) { return fail(res, e.message); }
  }

  // Verbesserungsvorschlag (auch ohne Konto)
  if (route === '/api/idea/mine') {
    if (!ACC.isReady()) return fail(res, 'Der Server startet gerade – versuch es gleich noch einmal.', 503);
    try { return json(res, 200, ACC.myIdeas(body.token)); } catch (e) { return fail(res, e.message, e.status || 400); }
  }
  if (route === '/api/leaderboard') {
    if (!ACC.isReady()) return fail(res, 'Der Server startet gerade – versuch es gleich noch einmal.', 503);
    return json(res, 200, ACC.leaderboard(body.by, body.token));
  }
  if (route === '/api/idea') {
    if (!ACC.isReady()) return fail(res, 'Der Server startet gerade – versuch es gleich noch einmal.', 503);
    try { return json(res, 200, ACC.addIdea(body, ip, req.headers['user-agent'])); } catch (e) { return fail(res, e.message, 429); }
  }

  if (route === '/api/create') {
    const room = { code: newCode(), created: Date.now(), touched: Date.now(), host: 0, seats: [], opts: { ...DEFAULT_OPTS }, started: false, state: null, clients: new Set(), botTimer: null };
    const seat = addSeat(room, { ...body, bot: false, name: cleanName(body.name, 'Spieler 1'), token: body.token });
    rooms.set(room.code, room);
    saveSoon();
    return json(res, 200, { code: room.code, secret: seat.secret, you: 0 });
  }

  // Raum nach einem Server-Neustart aus der Sicherung eines Mitspielers wiederherstellen
  if (route === '/api/room/restore') {
    const s = ACC.unseal(body.seal);
    if (!s || s.k !== 'room' || !s.r?.code) return fail(res, 'Sicherung ungültig.');
    const ex = rooms.get(s.r.code);
    if (ex && (ex.touched || 0) >= (s.r.touched || 0)) return json(res, 200, { ok: true, code: ex.code });
    if (ex) { clearTimeout(ex.botTimer); for (const c of [...ex.clients]) { try { c.res.end(); } catch { /* */ } } }
    const r = { ...s.r, clients: new Set(), botTimer: null, touched: Math.max(s.r.touched || 0, Date.now() - 1000) };
    rooms.set(r.code, r);
    scheduleBot(r); saveSoon();
    console.log(`♻️  Raum ${r.code} wiederhergestellt.`);
    return json(res, 200, { ok: true, code: r.code });
  }

  const room = getRoom(body.code);
  if (!room) return fail(res, 'Raum nicht gefunden. Prüfe den Code.', 404);

  if (route === '/api/join') {
    const existing = seatIndex(room, body.secret);
    if (existing >= 0) return json(res, 200, { code: room.code, secret: body.secret, you: existing });
    if (room.started) return fail(res, 'Das Spiel läuft bereits.');
    if (room.seats.length >= MAX_SEATS) return fail(res, 'Der Raum ist voll.');
    const pc = profileBits(body).pcode;
    if (pc && room.seats.some((s) => s.pcode === pc && s.secret)) return fail(res, 'Du bist mit diesem Konto schon in diesem Raum.');
    const seat = addSeat(room, { ...body, bot: false, name: cleanName(body.name, `Spieler ${room.seats.length + 1}`), token: body.token });
    broadcast(room);
    return json(res, 200, { code: room.code, secret: seat.secret, you: room.seats.length - 1 });
  }

  const me = seatIndex(room, body.secret);
  if (me < 0) return fail(res, 'Du bist in diesem Raum nicht angemeldet.', 403);

  if (route === '/api/chat') {
    const s = room.seats[me], now = Date.now();
    s.chatRate = (s.chatRate || []).filter((t) => now - t < 10000);
    if (s.chatRate.length >= 6) return fail(res, 'Nicht so schnell – warte kurz.', 429);
    const text = String(body.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200);
    if (!text) return fail(res, 'Leere Nachricht.');
    const stk = /^\[sticker:([a-z0-9]+)\]$/.exec(text); // Sticker nur, wenn das Konto ihn gekauft hat
    if (stk) { const acc = s.pcode && ACC.findCode(s.pcode); if (!acc || !acc.owned.includes('sticker:' + stk[1])) return fail(res, 'Diesen Sticker musst du erst im Shop kaufen.', 403); }
    s.chatRate.push(now);
    room.chat ||= [];
    const m = { id: (room.chatSeq = (room.chatSeq || 0) + 1), at: now, i: me, name: s.name, admin: !!s.admin, color: s.color, token: s.token, avatar: s.avatar || null, text };
    room.chat.push(m); if (room.chat.length > 80) room.chat.splice(0, room.chat.length - 80);
    const line = `data: ${JSON.stringify({ t: 'chat', m })}\n\n`;
    for (const c of room.clients) { try { c.res.write(line); } catch { /* */ } }
    saveSoon();
    return json(res, 200, { ok: true });
  }

  if (route === '/api/lobby') {
    const isHost = me === room.host;
    switch (body.op) {
      case 'profile': {
        if (room.started) return fail(res, 'Das Spiel läuft schon.');
        const s = room.seats[me];
        if (body.name !== undefined) s.name = cleanName(body.name, s.name);
        seatFromAccount(s);
        if (body.token && body.token !== s.token) {
          const taken = room.seats.some((o, i) => i !== me && o.token === body.token);
          if (!taken && TOKENS.some((t) => t.id === body.token) && secretOk(body.token, s.pcode)) { s.token = body.token; s.color = tokenColor(body.token); }
        }
        break;
      }
      case 'addBot': {
        if (!isHost || room.started) return fail(res, 'Nur der Gastgeber kann das.');
        if (room.seats.length >= MAX_SEATS) return fail(res, 'Der Raum ist voll.');
        const used = new Set(room.seats.map((s) => s.name));
        addSeat(room, { name: BOT_NAMES.find((n) => !used.has(n)) || 'Bot', token: null, bot: true });
        break;
      }
      case 'preset': { // Schnellwahl: z. B. 2v2v2 – Teams einstellen, mit Bots auffüllen und gleichmäßig verteilen
        if (!isHost || room.started) return fail(res, 'Nur der Gastgeber kann das.');
        const T = Number(body.teams), size = Number(body.size);
        if (![2, 3].includes(T) || ![2, 3].includes(size) || T * size > MAX_SEATS) return fail(res, 'Ungültig.');
        const want = T * size;
        if (room.seats.filter((s) => !s.bot).length > want) return fail(res, `Zu viele Spieler im Raum für ${Array(T).fill(size).join('v')}.`);
        for (let i = room.seats.length - 1; i >= 0 && room.seats.length > want; i--) if (room.seats[i].bot) { room.seats.splice(i, 1); if (room.host > i) room.host--; }
        room.opts.teams = T;
        while (room.seats.length < want) { const used = new Set(room.seats.map((s) => s.name)); addSeat(room, { name: BOT_NAMES.find((n) => !used.has(n)) || 'Bot', token: null, bot: true }); }
        // Menschen zuerst auf verschiedene Teams verteilen, Bots füllen auf
        const order = [...room.seats.keys()].sort((a, b) => room.seats[a].bot - room.seats[b].bot);
        order.forEach((si, k) => { room.seats[si].team = k % T; });
        break;
      }
      case 'remove': {
        if (!isHost || room.started) return fail(res, 'Nur der Gastgeber kann das.');
        const i = Number(body.index);
        if (!Number.isInteger(i) || i === me || !room.seats[i]) return fail(res, 'Ungültig.');
        for (const c of [...room.clients]) if (c.secret && c.secret === room.seats[i].secret) { try { c.res.end(); } catch { /* */ } room.clients.delete(c); }
        const gone = room.seats.splice(i, 1)[0];
        if (room.host > i) room.host--;
        broadcast(room); if (gone.pcode) notifyStatus(gone.pcode);
        return json(res, 200, { ok: true });
      }
      case 'opts': {
        if (!isHost || room.started) return fail(res, 'Nur der Gastgeber kann das.');
        const o = body.opts || {};
        if ([1000, 1500, 2500].includes(o.cash)) room.opts.cash = o.cash;
        if (typeof o.jackpot === 'boolean') room.opts.jackpot = o.jackpot;
        if (typeof o.go200 === 'boolean') room.opts.go200 = o.go200;
        if ([0, 20, 40].includes(o.rounds)) room.opts.rounds = o.rounds;
        if (typeof o.freeBuild === 'boolean') room.opts.freeBuild = o.freeBuild;
        if (typeof o.special === 'boolean') room.opts.special = o.special;
        if (typeof o.fast === 'boolean') room.opts.fast = o.fast;
        if ([0, 2, 3, 4].includes(o.teams)) { room.opts.teams = o.teams; room.seats.forEach((s, k) => { if (!Number.isInteger(s.team) || s.team >= o.teams) s.team = o.teams ? k % o.teams : null; }); }
        break;
      }
      case 'team': { // Team wechseln: jeder für sich selbst, der Gastgeber für alle
        if (room.started) return fail(res, 'Das Spiel läuft schon.');
        const n = room.opts.teams || 0;
        if (n < 2) return fail(res, 'Teams sind aus.');
        const i = body.index === undefined ? me : Number(body.index);
        if (!room.seats[i]) return fail(res, 'Ungültig.');
        if (i !== me && !isHost) return fail(res, 'Nur der Gastgeber kann andere Spieler einteilen.');
        const t = Number(body.team);
        if (!Number.isInteger(t) || t < 0 || t >= n) return fail(res, 'Ungültiges Team.');
        room.seats[i].team = t;
        break;
      }
      case 'start': {
        if (!isHost || room.started) return fail(res, 'Nur der Gastgeber kann das.');
        if (room.seats.length < 2) return fail(res, 'Mindestens 2 Spieler nötig (Computergegner zählen mit).');
        if ((room.opts.teams || 0) >= 2 && new Set(room.seats.map((s, k) => (Number.isInteger(s.team) ? s.team : k % room.opts.teams))).size < 2) return fail(res, 'Im Teammodus braucht es mindestens zwei Teams mit Spielern.');
        for (const s of room.seats) seatFromAccount(s);
        room.state = createGame(room.seats.map((s) => ({ name: s.name, token: s.token, color: s.color, bot: s.bot, skin: s.skin, dice: s.dice, avatar: s.avatar, lvl: s.lvl, admin: !!s.admin, team: s.team })), room.opts);
        room.started = true;
        broadcast(room, [{ t: 'start' }, { t: 'turn', pid: room.state.cur, round: 1 }]);
        scheduleBot(room, [{ t: 'start' }]);
        return json(res, 200, { ok: true });
      }
      case 'botify': { // Spieler durch Computer ersetzen (Gastgeber oder man selbst)
        const i = body.index === undefined ? me : Number(body.index);
        if (!room.seats[i] || room.seats[i].bot) return fail(res, 'Ungültig.');
        if (i !== me && !isHost) return fail(res, 'Nur der Gastgeber kann das.');
        const s = room.seats[i];
        s.bot = true; s.secret = null;
        if (room.state) room.state.players[i].bot = true;
        if (room.host === i) { const h = room.seats.findIndex((x) => !x.bot); room.host = h >= 0 ? h : 0; }
        broadcast(room);
        scheduleBot(room);
        return json(res, 200, { ok: true });
      }
      case 'rematch': {
        if (!isHost || !room.state || room.state.phase !== 'gameover') return fail(res, 'Nur nach Spielende durch den Gastgeber.');
        room.started = false; room.state = null;
        break;
      }
      case 'leave': {
        const leaver = room.seats[me].pcode;
        setTimeout(() => leaver && notifyStatus(leaver), 50);
        if (!room.started) {
          if (me === room.host && room.seats.length > 1) { const h = room.seats.findIndex((s, i) => i !== me && !s.bot); room.host = h >= 0 ? (h > me ? h - 1 : h) : 0; room.seats.splice(me, 1); }
          else if (me === room.host) { clearTimeout(room.botTimer); rooms.delete(room.code); for (const c of [...room.clients]) { try { c.res.end(); } catch { /* */ } } return json(res, 200, { ok: true }); }
          else { room.seats.splice(me, 1); if (room.host > me) room.host--; }
        } else {
          room.seats[me].bot = true; room.seats[me].secret = null; room.state.players[me].bot = true;
          if (room.host === me) { const h = room.seats.findIndex((x) => !x.bot); room.host = h >= 0 ? h : 0; }
        }
        broadcast(room);
        scheduleBot(room);
        return json(res, 200, { ok: true });
      }
      default: return fail(res, 'Unbekannte Aktion.');
    }
    broadcast(room);
    return json(res, 200, { ok: true });
  }

  if (route === '/api/act') {
    if (!room.state) return fail(res, 'Das Spiel hat noch nicht begonnen.');
    const a = body.action;
    if (!a || typeof a.type !== 'string') return fail(res, 'Ungültige Aktion.');
    const r = apply(room.state, { ...a, by: me });
    if (r.error) return fail(res, r.error);
    room.state = r.state;
    broadcast(room, r.events);
    scheduleBot(room, r.events);
    return json(res, 200, { ok: true });
  }

  return fail(res, 'Unbekannte Route.', 404);
}

// ───────────────────────── Statische Dateien ─────────────────────────

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg']);
const gzCache = new Map();

// App-Bild zu Weihnachten: vom 1. Dezember bis 6. Januar (deutsche Zeit) kommen die Icons aus icons/xmas/
function xmasSeason(t = Date.now()) {
  const [, m, d] = new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }).split('-').map(Number);
  return m === 12 || (m === 1 && d <= 6);
}
function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  if (/^\/icons\/[a-z0-9-]+\.png$/.test(rel) && xmasSeason() && fs.existsSync(path.join(PUBLIC, 'icons', 'xmas', path.basename(rel)))) rel = '/icons/xmas/' + path.basename(rel);
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep) && file !== PUBLIC) { res.writeHead(403); return res.end('Forbidden'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Nicht gefunden'); }
    const ext = path.extname(file).toLowerCase();
    const etag = `"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', ETag: etag, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    const wantsGz = COMPRESSIBLE.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (wantsGz) {
      const hit = gzCache.get(file);
      if (hit && hit.etag === etag) { res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' }); return res.end(hit.buf); }
      return fs.readFile(file, (e, data) => {
        if (e) { res.writeHead(500); return res.end('Fehler'); }
        const buf = zlib.gzipSync(data);
        gzCache.set(file, { etag, buf });
        res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
        res.end(buf);
      });
    }
    res.writeHead(200, { ...headers, 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

// Umzug: Steht MOVED_TO (z. B. https://mogul.dein-tailnet.ts.net) in den Einstellungen, zeigt die
// Startseite nur noch einen Hinweis und leitet weiter. Die Schnittstellen laufen weiter, damit der
// Besitzer mit »/?bleiben« noch hineinkommt (z. B. um den Umzug erneut herunterzuladen).
const MOVED_TO = /^https:\/\/[a-z0-9.-]+(:\d{2,5})?\/?$/i.test(process.env.MOVED_TO || '') ? process.env.MOVED_TO.replace(/\/$/, '') : '';
if (process.env.MOVED_TO && !MOVED_TO) console.warn('⚠️  MOVED_TO ist keine gültige https-Adresse – Umleitung ist aus.');
if (MOVED_TO) console.log(`🚚 Umzugsmodus: Startseite leitet weiter nach ${MOVED_TO}`);
const movedPage = () => `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mogul ist umgezogen</title><meta http-equiv="refresh" content="6;url=${MOVED_TO}/">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:-apple-system,system-ui,sans-serif;background:radial-gradient(#3b2a6e,#160f2e);color:#fff;text-align:center}
.c{max-width:460px;padding:32px}h1{font-size:30px;margin:.2em 0}p{opacity:.85;line-height:1.5}a.b{display:inline-block;margin-top:14px;padding:14px 26px;border-radius:14px;background:linear-gradient(#34d399,#059669);color:#04231a;font-weight:800;text-decoration:none;font-size:18px}small{display:block;margin-top:18px;opacity:.6}</style></head>
<body><div class="c"><div style="font-size:64px">🚚🎲</div><h1>Mogul ist umgezogen!</h1>
<p>Das Spiel läuft jetzt auf einem neuen Server. Dein Konto ist schon dort – melde dich einfach mit deiner E-Mail und deinem Passwort an.</p>
<a class="b" href="${MOVED_TO}/">Zum neuen Mogul ➜</a>
<small>Tipp fürs iPad: Öffne die neue Seite in Safari und tippe auf »Teilen → Zum Home-Bildschirm«, damit Mogul wieder als App startet.</small></div>
<script>if('serviceWorker' in navigator)navigator.serviceWorker.getRegistrations().then(function(r){r.forEach(function(x){x.unregister()})});</script></body></html>`;

const server = http.createServer((req, res) => {
  try {
    // Führende Mehrfach-Slashes ("//") würde new URL() als Host deuten → auf einen Slash reduzieren
    const url = new URL((req.url || '/').replace(/^\/{2,}/, '/'), 'http://x');
    if (MOVED_TO && req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html') && !url.searchParams.has('bleiben')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(movedPage()); return;
    }
    if (url.pathname.startsWith('/api/')) {
      handleApi(req, res, url).catch((e) => { console.error(e); if (!res.headersSent) fail(res, 'Serverfehler', 500); });
    } else serveStatic(req, res, url);
  } catch (e) {
    // Kaputte Anfragen (ungültige URL, %-Kodierung …) dürfen niemals den Server beenden
    if (!res.headersSent) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); }
    res.end('Bad Request');
  }
});
server.on('clientError', (_e, socket) => { try { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); } catch { /* */ } });
process.on('uncaughtException', (e) => { console.error('Unerwarteter Fehler:', e); });
process.on('unhandledRejection', (e) => { console.error('Unbehandelte Zusage:', e); });

loadRooms();
ACC.init(DATA_DIR).then(() => { for (const a of ACC.all()) setWatch(a); }).catch((e) => console.error('Konten konnten nicht geladen werden:', e));
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🎲 Mogul läuft auf Port ${PORT} (Version ${VERSION})`);
  console.log(`   Lokal:   http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) console.log(`   Im WLAN: http://${i.address}:${PORT}   ← diese Adresse am iPad öffnen`);
  }
  console.log('');
});

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { saveSoon(); ACC.flushAll().catch(() => {}).finally(() => setTimeout(() => process.exit(0), 1700)); });
