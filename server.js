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
import { botAction } from './public/js/bot.js';
import { TOKENS, SKINS, AVATARS, BOT_NAMES, DEFAULT_OPTS } from './public/js/data.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(__dirname, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PORT = Number(process.env.PORT || 3000);
const MAX_SEATS = 6;
const ROOM_TTL = 1000 * 60 * 60 * 24; // 24 h ohne Aktivität

const rooms = new Map();
const people = new Map();   // Freundescode → { code, key, name, avatar, lvl, conns:Set, watch:Set, inbox:[], seen }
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

function freeToken(room, wanted) {
  const used = new Set(room.seats.map((s) => s.token));
  if (wanted && !used.has(wanted) && TOKENS.some((t) => t.id === wanted)) return wanted;
  return TOKENS.find((t) => !used.has(t.id)).id;
}
const tokenColor = (id) => TOKENS.find((t) => t.id === id).color;

const isCode = (c) => typeof c === 'string' && /^[A-Z2-9]{6}$/.test(c);
// Profil-Angaben eines Spielers (Avatar, Figuren-Oberfläche, Level, Freundescode) prüfen
function profileBits(b = {}) {
  return {
    avatar: AVATARS.includes(b.avatar) ? b.avatar : null,
    skin: SKINS.some((k) => k.id === b.skin) ? b.skin : 'silver',
    lvl: Number.isInteger(b.lvl) && b.lvl >= 0 && b.lvl < 1000 ? b.lvl : 0,
    pcode: isCode(b.pcode) ? b.pcode : null,
  };
}

function addSeat(room, { name, token, bot = false, ...extra }) {
  const tk = freeToken(room, token);
  const seat = { name, token: tk, color: tokenColor(tk), bot, secret: bot ? null : secret(), online: 0, ...(bot ? { avatar: '🤖', skin: 'silver', lvl: 0, pcode: null } : profileBits(extra)) };
  room.seats.push(seat);
  return seat;
}

function roomView(room) {
  return {
    code: room.code, host: room.host, started: room.started, opts: room.opts,
    seats: room.seats.map((s) => ({ name: s.name, token: s.token, color: s.color, bot: s.bot, online: s.online > 0, avatar: s.avatar || null, skin: s.skin || 'silver', lvl: s.lvl || 0, pcode: s.pcode || null })),
  };
}

function seatIndex(room, sec) {
  if (!sec) return -1;
  return room.seats.findIndex((s) => s.secret && s.secret === sec);
}

// ───────────────────────── Senden ─────────────────────────

function sendTo(client, room, events = []) {
  const msg = {
    t: 'sync',
    room: roomView(room),
    you: seatIndex(room, client.secret),
    state: room.state ? publicState(room.state) : null,
    events,
  };
  try { client.res.write(`data: ${JSON.stringify(msg)}\n\n`); } catch { /* Verbindung weg */ }
}

function broadcast(room, events = []) {
  room.touched = Date.now();
  for (const c of room.clients) sendTo(c, room, events);
  for (const s of room.seats) if (s.pcode) notifyStatus(s.pcode);
  saveSoon();
}

// ───────────────────────── Freunde & Anwesenheit ─────────────────────────

const hashKey = (sec) => crypto.createHash('sha256').update(String(sec)).digest('hex');
function auth(code, sec) {
  if (!isCode(code) || typeof sec !== 'string' || sec.length < 16 || sec.length > 64) return null;
  let p = people.get(code);
  const key = hashKey(sec);
  if (p && p.key !== key) return null;
  if (!p) { p = { code, key, name: null, avatar: null, lvl: 0, conns: new Set(), watch: new Set(), inbox: [], seen: Date.now(), sent: new Map(), rate: [] }; people.set(code, p); }
  return p;
}
const pub = (p) => ({ code: p.code, name: p.name, avatar: p.avatar, lvl: p.lvl });

// Was sieht `viewer` von `code`? Den Raum nur, wenn beide sich gegenseitig als Freunde haben.
function statusFor(code, viewer) {
  const p = people.get(code);
  const online = !!p && p.conns.size > 0;
  const out = { code, online, name: p?.name || null, avatar: p?.avatar || null, lvl: p?.lvl || 0, room: null, playing: false, joinable: false };
  if (!online) return out;
  let best = null;
  for (const r of rooms.values()) {
    if (!r.seats.some((s) => s.pcode === code && !s.bot)) continue;
    if (r.started && r.state?.phase === 'gameover') continue;
    if (!best || r.touched > best.touched) best = r;
  }
  if (best) {
    out.playing = best.started;
    if (!best.started && p.watch.has(viewer)) { out.room = best.code; out.joinable = best.seats.length < MAX_SEATS; }
  }
  return out;
}
function pushTo(p, msg) {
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
    pushTo(w, { t: 'status', s: st });
  }
}
function setWatch(p, list) {
  for (const c of p.watch) watchers.get(c)?.delete(p.code);
  p.watch = new Set((Array.isArray(list) ? list : []).filter(isCode).slice(0, 200));
  for (const c of p.watch) { if (!watchers.has(c)) watchers.set(c, new Set()); watchers.get(c).add(p.code); }
  p.sent.clear();
}
function rateOk(p, max = 20) {
  const now = Date.now();
  p.rate = p.rate.filter((t) => now - t < 60000);
  if (p.rate.length >= max) return false;
  p.rate.push(now); return true;
}
function presenceStream(req, res, url) {
  const q = url.searchParams;
  const p = auth(String(q.get('code') || ''), String(q.get('secret') || ''));
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  if (!p) { res.end(`data: ${JSON.stringify({ t: 'conflict' })}\n\n`); return; }
  p.name = cleanName(q.get('name'), p.name || 'Spieler');
  p.avatar = AVATARS.includes(q.get('avatar')) ? q.get('avatar') : p.avatar;
  const lvl = Number(q.get('lvl')); if (Number.isInteger(lvl) && lvl >= 0 && lvl < 1000) p.lvl = lvl;
  setWatch(p, String(q.get('friends') || '').split(',').filter(Boolean));
  res.write('retry: 3000\n\n');
  p.conns.add(res); p.seen = Date.now();
  const now = Date.now();
  p.inbox = p.inbox.filter((m) => now - m.at < 1000 * 60 * 60 * 24 * 3);
  pushTo(p, { t: 'hello', you: pub(p), friends: [...p.watch].map((c) => statusFor(c, p.code)), inbox: p.inbox });
  p.inbox = [];
  for (const c of p.watch) p.sent.set(c, JSON.stringify(statusFor(c, p.code)));
  notifyStatus(p.code);
  const hb = setInterval(() => { try { res.write(': ♥\n\n'); } catch { /* */ } }, 20000);
  req.on('close', () => {
    clearInterval(hb);
    p.conns.delete(res); p.seen = Date.now();
    if (!p.conns.size) { notifyStatus(p.code); }
  });
}

setInterval(() => {
  const now = Date.now();
  for (const [code, p] of people) {
    if (!p.conns.size && now - p.seen > 1000 * 60 * 60 * 24 * 14) { setWatch(p, []); people.delete(code); }
  }
}, 1000 * 60 * 60).unref();

// ───────────────────────── Computergegner ─────────────────────────

function scheduleBot(room, lastEvents = []) {
  clearTimeout(room.botTimer);
  room.botTimer = null;
  if (!room.state || room.state.phase === 'gameover') return;
  if (!botAction(room.state)) return;
  const dur = lastEvents.reduce((s, e) => s + eventDuration(e), 0);
  room.botTimer = setTimeout(() => runBot(room), Math.min(9000, 700 + dur));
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
        out.push({ code: r.code, created: r.created, touched: r.touched, host: r.host, seats: r.seats.map((s) => ({ ...s, online: 0 })), opts: r.opts, started: r.started, state: r.state });
      }
      const tmp = path.join(DATA_DIR, 'rooms.json.tmp');
      fs.writeFileSync(tmp, JSON.stringify(out));
      fs.renameSync(tmp, path.join(DATA_DIR, 'rooms.json'));
      const ppl = [...people.values()].map((p) => ({ code: p.code, key: p.key, name: p.name, avatar: p.avatar, lvl: p.lvl, inbox: p.inbox, seen: p.seen }));
      fs.writeFileSync(path.join(DATA_DIR, 'people.json.tmp'), JSON.stringify(ppl));
      fs.renameSync(path.join(DATA_DIR, 'people.json.tmp'), path.join(DATA_DIR, 'people.json'));
    } catch (e) { console.warn('Speichern fehlgeschlagen:', e.message); }
  }, 1500);
}

function loadRooms() {
  try {
    const list = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'rooms.json'), 'utf8'));
    for (const r of list) {
      if (Date.now() - r.touched > ROOM_TTL) continue;
      rooms.set(r.code, { ...r, clients: new Set(), botTimer: null });
      scheduleBot(rooms.get(r.code));
    }
    if (rooms.size) console.log(`${rooms.size} gespeicherte Räume geladen.`);
  } catch { /* noch nichts gespeichert */ }
  try {
    for (const p of JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'people.json'), 'utf8'))) {
      if (isCode(p.code)) people.set(p.code, { ...p, inbox: p.inbox || [], conns: new Set(), watch: new Set(), sent: new Map(), rate: [] });
    }
  } catch { /* */ }
}

setInterval(() => {
  const now = Date.now();
  for (const [code, r] of rooms) {
    if (r.clients.size === 0 && now - r.touched > ROOM_TTL) { clearTimeout(r.botTimer); rooms.delete(code); }
  }
}, 1000 * 60 * 30).unref();

// ───────────────────────── API ─────────────────────────

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 30000) { reject(new Error('zu groß')); req.destroy(); } else chunks.push(c); });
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

  if (route === '/api/ping') return json(res, 200, { ok: true, rooms: rooms.size });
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
    room.clients.add(client);
    const idx = seatIndex(room, sec);
    if (idx >= 0) room.seats[idx].online++;
    sendTo(client, room);
    if (idx >= 0) broadcast(room); // Anwesenheit aktualisieren
    const hb = setInterval(() => { try { res.write(': ♥\n\n'); } catch { /* */ } }, 15000);
    req.on('close', () => {
      clearInterval(hb);
      room.clients.delete(client);
      const i = seatIndex(room, sec);
      if (i >= 0) { room.seats[i].online = Math.max(0, room.seats[i].online - 1); broadcast(room); }
    });
    return;
  }

  if (req.method !== 'POST') return fail(res, 'Nicht erlaubt.', 405);
  let body;
  try { body = await readBody(req); } catch (e) { return fail(res, e.message); }

  // ── Freunde ──
  if (route === '/api/watch' || route === '/api/friend' || route === '/api/invite') {
    const me = auth(body.code, body.secret);
    if (!me) return fail(res, 'Dein Profil ist auf dem Server nicht bekannt. Bitte App neu laden.', 403);
    if (route === '/api/watch') {
      setWatch(me, body.friends);
      return json(res, 200, { ok: true, friends: [...me.watch].map((c) => statusFor(c, me.code)) });
    }
    if (!rateOk(me)) return fail(res, 'Nicht so schnell – warte kurz.', 429);
    const to = String(body.to || '').toUpperCase();
    if (!isCode(to) || to === me.code) return fail(res, 'Ungültiger Freundescode.');
    const target = people.get(to);
    if (route === '/api/friend') {
      me.watch.add(to); if (!watchers.has(to)) watchers.set(to, new Set()); watchers.get(to).add(me.code);
      if (target && body.notify !== false && !target.watch.has(me.code)) {
        const msg = { t: 'friendreq', from: pub(me), at: Date.now() };
        if (target.conns.size) pushTo(target, msg); else { target.inbox = target.inbox.filter((m) => !(m.t === 'friendreq' && m.from.code === me.code)).concat(msg).slice(-30); saveSoon(); }
      }
      if (target) notifyStatus(me.code);
      return json(res, 200, { ok: true, known: !!target, status: statusFor(to, me.code) });
    }
    // Einladung in einen Raum
    const room = getRoom(body.room);
    if (!room) return fail(res, 'Raum nicht gefunden.', 404);
    if (room.started) return fail(res, 'Das Spiel läuft schon.');
    if (!room.seats.some((s) => s.pcode === me.code)) return fail(res, 'Du bist nicht in diesem Raum.');
    if (room.seats.some((s) => s.pcode === to)) return fail(res, 'Ist schon im Raum.');
    if (!target || !target.conns.size) return fail(res, 'Dein Freund ist gerade nicht online.');
    pushTo(target, { t: 'invite', from: pub(me), room: room.code, n: room.seats.length, at: Date.now() });
    return json(res, 200, { ok: true });
  }

  if (route === '/api/create') {
    const room = { code: newCode(), created: Date.now(), touched: Date.now(), host: 0, seats: [], opts: { ...DEFAULT_OPTS }, started: false, state: null, clients: new Set(), botTimer: null };
    const seat = addSeat(room, { ...body, bot: false, name: cleanName(body.name, 'Spieler 1'), token: body.token });
    rooms.set(room.code, room);
    saveSoon();
    return json(res, 200, { code: room.code, secret: seat.secret, you: 0 });
  }

  const room = getRoom(body.code);
  if (!room) return fail(res, 'Raum nicht gefunden. Prüfe den Code.', 404);

  if (route === '/api/join') {
    const existing = seatIndex(room, body.secret);
    if (existing >= 0) return json(res, 200, { code: room.code, secret: body.secret, you: existing });
    if (room.started) return fail(res, 'Das Spiel läuft bereits.');
    if (room.seats.length >= MAX_SEATS) return fail(res, 'Der Raum ist voll.');
    if (isCode(body.pcode) && room.seats.some((s) => s.pcode === body.pcode && s.secret)) return fail(res, 'Du bist mit diesem Profil schon in diesem Raum.');
    const seat = addSeat(room, { ...body, bot: false, name: cleanName(body.name, `Spieler ${room.seats.length + 1}`), token: body.token });
    broadcast(room);
    return json(res, 200, { code: room.code, secret: seat.secret, you: room.seats.length - 1 });
  }

  const me = seatIndex(room, body.secret);
  if (me < 0) return fail(res, 'Du bist in diesem Raum nicht angemeldet.', 403);

  if (route === '/api/lobby') {
    const isHost = me === room.host;
    switch (body.op) {
      case 'profile': {
        if (room.started) return fail(res, 'Das Spiel läuft schon.');
        const s = room.seats[me];
        if (body.name !== undefined) s.name = cleanName(body.name, s.name);
        if (body.skin !== undefined || body.avatar !== undefined || body.lvl !== undefined) {
          const b = profileBits({ avatar: body.avatar ?? s.avatar, skin: body.skin ?? s.skin, lvl: body.lvl ?? s.lvl, pcode: s.pcode });
          s.avatar = b.avatar; s.skin = b.skin; s.lvl = b.lvl;
        }
        if (body.token && body.token !== s.token) {
          const taken = room.seats.some((o, i) => i !== me && o.token === body.token);
          if (!taken && TOKENS.some((t) => t.id === body.token)) { s.token = body.token; s.color = tokenColor(body.token); }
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
        if ([0, 20, 40].includes(o.rounds)) room.opts.rounds = o.rounds;
        break;
      }
      case 'start': {
        if (!isHost || room.started) return fail(res, 'Nur der Gastgeber kann das.');
        if (room.seats.length < 2) return fail(res, 'Mindestens 2 Spieler nötig (Computergegner zählen mit).');
        room.state = createGame(room.seats.map((s) => ({ name: s.name, token: s.token, color: s.color, bot: s.bot, skin: s.skin, avatar: s.avatar, lvl: s.lvl })), room.opts);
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
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg']);
const gzCache = new Map();

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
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

const server = http.createServer((req, res) => {
  try {
    // Führende Mehrfach-Slashes ("//") würde new URL() als Host deuten → auf einen Slash reduzieren
    const url = new URL((req.url || '/').replace(/^\/{2,}/, '/'), 'http://x');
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
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🎲 Mogul läuft auf Port ${PORT}`);
  console.log(`   Lokal:   http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) console.log(`   Im WLAN: http://${i.address}:${PORT}   ← diese Adresse am iPad öffnen`);
  }
  console.log('');
});

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { saveSoon(); setTimeout(() => process.exit(0), 1700); });
