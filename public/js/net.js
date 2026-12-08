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
  if (!r.ok) throw new Error(j.error || 'Fehler');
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
  constructor({ code, secret }) {
    this.mode = 'remote'; this.code = code; this.secret = secret;
    this.cb = () => {}; this.statusCb = () => {};
    this.fails = 0;
  }
  onSync(fn) { this.cb = fn; }
  onStatus(fn) { this.statusCb = fn; }
  connect() {
    this.close();
    const es = this.es = new EventSource(`api/stream?code=${encodeURIComponent(this.code)}&secret=${encodeURIComponent(this.secret)}`);
    es.onopen = () => { this.fails = 0; this.statusCb('open'); };
    es.onmessage = (e) => { try { this.cb(JSON.parse(e.data)); } catch (err) { console.error(err); } };
    es.onerror = async () => {
      this.statusCb('reconnecting');
      this.fails++;
      try {
        const r = await fetch(`api/room?code=${encodeURIComponent(this.code)}`, { cache: 'no-store' });
        if (r.status === 404) { es.close(); this.statusCb('gone'); }
      } catch { /* offline – EventSource versucht es erneut */ }
    };
  }
  async send(action) {
    try { await api('api/act', { code: this.code, secret: this.secret, action }); return { ok: true }; }
    catch (e) { return { error: e.message }; }
  }
  lobby(op, data = {}) { return api('api/lobby', { code: this.code, secret: this.secret, op, ...data }); }
  close() { if (this.es) { this.es.close(); this.es = null; } }
}
