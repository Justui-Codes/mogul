// Verbindung zur Spiel-Logik: entweder lokal (ein iPad, Hotseat) oder über den Server (Mehrspieler, kein Peer-to-Peer)
import { apply, expectedActor } from './engine.js';

const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } },
};
export { ls };

export async function api(path, body) {
  let r;
  try {
    r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch { throw new Error('Keine Verbindung zum Server.'); }
  const j = await r.json().catch(() => ({ error: 'Ungültige Antwort vom Server.' }));
  if (!r.ok) { const e = new Error(j.error || 'Fehler'); e.status = r.status; throw e; }
  return j;
}

export async function serverAvailable() {
  try {
    const r = await fetch('api/ping', { cache: 'no-store' });
    if (!r.ok) return false;
    const j = await r.json();
    return j && j.ok === true;
  } catch { return false; }
}

// ───────── Lokal: alles läuft im Browser ─────────
export class LocalSession {
  constructor(state) { this.mode = 'local'; this.state = state; this.cb = () => {}; }
  onSync(fn) { this.cb = fn; }
  start() { this.cb({ state: this.state, events: [], snapshot: true, you: null }); }
  async send(action) {
    const r = apply(this.state, { ...action, by: action.by ?? expectedActor(this.state) });
    if (r.error) return { error: r.error };
    this.state = r.state;
    ls.set('mogul.local', { state: r.state, t: Date.now() });
    this.cb({ state: r.state, events: r.events, you: null });
    return { ok: true };
  }
  close() {}
}

// ───────── Online: Server hält den Spielstand, Server-Sent-Events liefern Änderungen ─────────
export class RemoteSession {
  constructor({ code, secret, me = '' }) {
    this.mode = 'remote'; this.code = code; this.secret = secret; this.me = me; // me: Konto-Token, nur für Zuschauer
    this.cb = () => {}; this.statusCb = () => {}; this.chatCb = () => {};
    this.fails = 0;
  }
  onSync(fn) { this.cb = fn; }
  onStatus(fn) { this.statusCb = fn; }
  onChat(fn) { this.chatCb = fn; }
  chat(text) { return api('api/chat', { code: this.code, secret: this.secret, text }); }
  connect() {
    this.close();
    const es = this.es = new EventSource(`api/stream?code=${encodeURIComponent(this.code)}&secret=${encodeURIComponent(this.secret)}${this.me ? '&me=' + encodeURIComponent(this.me) : ''}`);
    es.onopen = () => { this.fails = 0; this.statusCb('open'); };
    es.onmessage = (e) => {
      try {
        const m = JSON.parse(e.data);
        if (m.t === 'chat') { this.chatCb([m.m], false); return; }
        if (m.chat) this.chatCb(m.chat, true);
        if (m.seal) { this.seal = m.seal; if (Date.now() - (this.sealSaved || 0) > 2000 || !m.state) this.saveSeal(); else { clearTimeout(this.sealT); this.sealT = setTimeout(() => this.saveSeal(), 2100); } }
        this.cb(m);
      } catch (err) { console.error(err); }
    };
    es.onerror = async () => {
      this.statusCb('reconnecting');
      this.fails++;
      try {
        const r = await fetch(`api/room?code=${encodeURIComponent(this.code)}`, { cache: 'no-store' });
        if (r.status === 404) {
          es.close();
          // Server wurde neu gestartet und kennt den Raum nicht mehr → aus unserer Sicherung wiederherstellen
          if (await this.restore()) { this.statusCb('restored'); this.connect(); return; }
          this.statusCb('gone');
        }
      } catch { /* offline – EventSource versucht es erneut */ }
    };
  }
  saveSeal() { this.sealSaved = Date.now(); if (this.seal) ls.set('mogul.roomseal', { code: this.code, seal: this.seal, at: Date.now() }); }
  async restore() {
    const saved = ls.get('mogul.roomseal');
    const seal = this.seal || (saved?.code === this.code ? saved.seal : null);
    if (!seal) return false;
    for (let i = 0; i < 3; i++) {
      try { await api('api/room/restore', { seal }); return true; }
      catch (e) { if (e.status && e.status < 500) return false; await new Promise((r) => setTimeout(r, 1500)); }
    }
    return false;
  }
  async send(action) {
    try { await api('api/act', { code: this.code, secret: this.secret, action }); return { ok: true }; }
    catch (e) { return { error: e.message }; }
  }
  lobby(op, data = {}) { return api('api/lobby', { code: this.code, secret: this.secret, op, ...data }); }
  close() { if (this.es) { this.es.close(); this.es = null; } }
}

// ───────── Konto live: Anwesenheit der Freunde, Anfragen, Einladungen, Änderungen durch den Admin ─────────
export class Presence {
  constructor() { this.es = null; this.fns = {}; this.status = new Map(); this.token = null; this.up = false; }
  on(t, fn) { (this.fns[t] ||= new Set()).add(fn); return () => this.fns[t].delete(fn); }
  emit(t, d) { for (const fn of this.fns[t] || []) { try { fn(d); } catch (e) { console.error(e); } } }
  connect(token) {
    this.close();
    this.status.clear();
    if (!token) { this.emit('status', null); return; }
    this.token = token;
    const es = this.es = new EventSource('api/presence?t=' + encodeURIComponent(token));
    es.onopen = () => { this.up = true; this.emit('up', true); };
    es.onerror = () => { this.up = false; this.emit('up', false); };
    es.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'kicked') { this.close(); this.emit('kicked', m); return; }
      if (m.t === 'hello' || m.t === 'friends') {
        this.status.clear(); for (const s of m.friends || m.list) this.status.set(s.code, s);
        if (m.doc) this.emit('account', m);
        this.emit('status', null); return;
      }
      if (m.t === 'status') { this.status.set(m.s.code, m.s); this.emit('status', m.s); return; }
      if (m.t === 'account') { this.emit('account', m); return; }
      if (m.t === 'idea') { this.emit('idea', m); return; }
      if (m.t === 'ideaReply') { this.emit('ideaReply', m); return; }
      this.emit(m.t, m);
    };
  }
  close() { if (this.es) { this.es.close(); this.es = null; } this.up = false; this.token = null; }
  setFriends(list) { this.status.clear(); for (const s of list || []) this.status.set(s.code, s); this.emit('status', null); }
  invite(to, room) { return api('api/invite', { token: this.token, to, room }); }
}
