// Spielbildschirm: Zustand → Oberfläche, Ereignis-Animationen, Seitenleiste, Dialoge
import { poke, ecoOn, setEco } from './power.js';
import { cityOn, applyCity } from './city.js';
import { tfxOn, setTfx, xmasOn, setXmas } from './theme.js';
import { TILES, GROUPS, GROUP_TILES, OWNABLE, fmt, BOT_NAMES, DICE } from './data.js';
import {
  expectedActor, rentFor, canBuild, canSell, canMortgage, canUnmortgage, unmortgageCost, ownedBy, ownsAll,
  houseSupply, netWorth, liquidValue, tradable, ranking, TEAMS, teamsOn, mates, allied, teamWorth, fastLeft,
  goSalary, paCanStart, paMinNext,
} from './engine.js';
import { botAction, botPaBid } from './bot.js';
import { board, tokenOf, CHEST_SVG } from './board.js';
import { qmark } from './art.js';
import { settle, levelInfo, titleOf, activeProfile, admin as adminCall } from './profile.js';
import { tokBadge, avatar, coinsEl, xpBar, miniHouse, miniHotel, buildSlots, num } from './ui.js';
import { sfx, setSfx, setMusic, isSfx, isMusic, unlock } from './sfx.js';
import * as fx from './fx.js';
import { openFeedback } from './feedback.js';
import { $, h, toast, openModal, closeModal, isOpen, refreshModals, closeAllModals } from './dom.js';
import { ls } from './net.js';
import { toggleChat } from './chat.js';

const G = {
  session: null, me: null, room: null, cur: null, lastSeq: -1, queue: [], playing: false, lock: false,
  disp: { owner: {}, h: {}, m: {}, cash: {}, out: {} }, activePid: null, cards: {}, botT: null, exit: null, tradeDraft: null, winShown: false, tilt: 14,
};
export const game = { start, stop, onSync, layout, get running() { return !!G.session; } };

const GROUP_ORDER = ['brown', 'lightblue', 'pink', 'orange', 'red', 'yellow', 'green', 'darkblue', 'rail', 'util'];
const DECK = { chest: { c1: '#ffe27a', c2: '#f2b705', title: 'Gemeinschaftsfeld', icon: 'chest' }, chance: { c1: '#ffb14d', c2: '#f07c1a', title: 'Ereignisfeld', icon: '?' } };

// ═════════════════════════ Start / Stop ═════════════════════════

function start({ session, onExit, onRematch, credits, social, spectator = false }) {
  stop();
  G.spectator = spectator;
  $('#game').classList.toggle('spectating', spectator);
  $('#game .spec-badge')?.remove();
  if (spectator) $('#game').append(h('div', { class: 'spec-badge' }, h('span', {}, '👀 Zuschauermodus'), h('button', { class: 'btn sm ghost', onclick: () => { const ex = G.exit; ex && ex(); } }, 'Verlassen')));
  G.session = session; G.exit = onExit; G.rematch = onRematch;
  G.credits = credits || (() => []); G.social = social || null; G.rewards = null;
  G.me = null; G.cur = null; G.lastSeq = -1; G.queue = []; G.playing = false; G.lock = false; G.focus = false; G.winShown = false; G.room = null;
  G.tilt = Number(ls.get('mogul.tilt') ?? 11);
  fx.speed.f = baseSpeed();
  $('#log').innerHTML = '';
  $('#overlay').innerHTML = '';
  layout();
}

function stop(keepSession = false) {
  clearTimeout(G.botT);
  if (G.session && !keepSession) G.session.close();
  paClear();
  G.session = null; G.cur = null; G.queue = []; G.playing = false; G.focus = false; clearTimeout(G.focusT); applyFocus();
  if (!keepSession) { G.spectator = false; $('#game')?.classList.remove('spectating'); $('#game .spec-badge')?.remove(); }
  $('#game .watch-badge')?.remove(); G.watchSeen = null; G.watchKeys = null;
  closeAllModals();
}

export function layout() {
  const game = $('#game'); if (!game.classList.contains('on') && !G.cur) return;
  const W = game.clientWidth, H = game.clientHeight;
  const portrait = H > W * 1.02;
  let size, panelW = 0;
  if (!portrait) {
    panelW = Math.round(Math.min(400, Math.max(330, W * 0.31)));
    size = Math.min(H - 14, W - panelW - 14);
  } else {
    const panelH = Math.max(300, H * 0.36);
    size = Math.min(W - 10, H - panelH);
  }
  size = Math.max(280, Math.floor(size));
  game.classList.toggle('portrait', portrait);
  game.classList.toggle('many', (G.cur?.players.length || 0) > 6);
  game.style.setProperty('--bs', size + 'px');
  game.style.setProperty('--panel-w', panelW + 'px');
  document.documentElement.style.setProperty('--bs', size + 'px');
  $('#board').style.setProperty('--tilt', (portrait ? Math.min(G.tilt, 10) : G.tilt) + 'deg');
  G.base = { W, H, size, portrait };
  applyFocus();
  if (G.cur) requestAnimationFrame(() => board.place(G.cur.players, true));
  setTimeout(fitBoard, 60);
}
// Durch die 3D-Neigung ragt die vordere Brettkante über die berechnete Größe hinaus – nachmessen und verkleinern
function fitBoard() {
  const game = $('#game'), b = $('#board');
  if (!G.base || G.focus || !game.classList.contains('on') || !b) return;
  const gr = game.getBoundingClientRect(), br = b.getBoundingClientRect();
  if (!gr.height || !br.height) return;
  const over = Math.max(0, br.bottom - (gr.bottom - 6), (gr.top + 6) - br.top, br.right - gr.right, gr.left - br.left);
  if (over < 2) return;
  const size = Math.max(280, Math.floor(G.base.size - over * 1.15));
  if (size >= G.base.size) return;
  G.base.size = size;
  game.style.setProperty('--bs', size + 'px');
  document.documentElement.style.setProperty('--bs', size + 'px');
  if (G.cur) requestAnimationFrame(() => board.place(G.cur.players, true));
}

// ───── Fokus beim Würfeln: Brett groß, Seitenleiste weg – nach dem Zug wieder normal ─────
const zoomOn = () => ls.get('mogul.zoom') === true; // standardmäßig aus – im Menü einschaltbar
function applyFocus() {
  const game = $('#game'), stage = $('#stage');
  if (!game || !stage) return;
  const on = !!G.focus && zoomOn() && !!G.base;
  game.classList.toggle('focus', on);
  if (!on) { stage.style.translate = ''; stage.style.scale = ''; return; }
  const { W, H, size } = G.base;
  const target = Math.min(W, H) - 16;
  const k = Math.max(1, target / size);
  const cx = stage.offsetLeft + stage.offsetWidth / 2, cy = stage.offsetTop + stage.offsetHeight / 2;
  stage.style.translate = `${Math.round(W / 2 - cx)}px ${Math.round(H / 2 - cy)}px`;
  stage.style.scale = String(k.toFixed(3));
}
function setFocus(on) {
  clearTimeout(G.focusT);
  if (on) { if (!G.focus) { G.focus = true; applyFocus(); } return; }
  if (!G.focus) return;
  // Muss ein Mensch entscheiden, kommt die Leiste schnell zurück; bei Computergegnern bleibt das Brett groß
  const who = G.cur ? expectedActor(G.cur) : null;
  const human = who !== null && who !== undefined && !G.cur.players[who]?.bot;
  G.focusT = setTimeout(() => { G.focus = false; applyFocus(); }, human ? 350 : 1400);
}
addEventListener('resize', () => game.layout());
addEventListener('orientationchange', () => setTimeout(() => game.layout(), 300));
window.visualViewport?.addEventListener('resize', () => game.layout());
// Home-Bildschirm-App auf dem iPad: die Maße stimmen erst kurz nach dem Start
addEventListener('pageshow', () => { setTimeout(() => game.layout(), 250); setTimeout(() => game.layout(), 1000); });
addEventListener('orientationchange', () => setTimeout(() => game.layout(), 250));

// ═════════════════════════ Synchronisierung ═════════════════════════

// ───── Wer schaut zu? Für Spieler oben ein Hinweis; Admins erscheinen als „Der Admin schaut dir zu“ ─────
const watchText = (w) => (w.admin ? '🛠 Der Admin schaut dir zu' : `👀 ${w.name} schaut zu`);
function paintWatchers() {
  const game = $('#game'); if (!game) return;
  const list = G.spectator || !G.room ? [] : G.room.watchers || [];
  const keys = list.map((w) => (w.admin ? 'admin:' : '') + (w.code || w.name)).sort().join('|');
  // neue Zuschauer kurz ankündigen
  const prev = G.watchSeen || new Set(), now = new Set(list.map((w) => w.code || w.name));
  if (G.watchSeen) for (const w of list) if (!prev.has(w.code || w.name)) { sfx.pop(); toast(w.admin ? '🛠 Der Admin schaut dir jetzt zu' : `👀 ${w.name} schaut jetzt zu`); }
  G.watchSeen = now;
  if (G.watchKeys === keys && game.querySelector('.watch-badge')) return;
  G.watchKeys = keys;
  game.querySelector('.watch-badge')?.remove();
  if (!list.length) return;
  const admin = list.find((w) => w.admin), others = list.filter((w) => !w.admin);
  const label = admin ? (others.length ? `🛠 Der Admin schaut dir zu · +${others.length}` : '🛠 Der Admin schaut dir zu')
    : others.length === 1 ? watchText(others[0]) : `👀 ${others.length} schauen zu`;
  game.append(h('button', { class: 'watch-badge' + (admin ? ' admin' : ''), onclick: () => {
    sfx.tap();
    openModal('watchers', (card) => card.append(h('h3', {}, '👀 Zuschauer'), h('p', { class: 'sub' }, 'Sie sehen das Spielbrett, können aber nicht mitspielen.'),
      h('div', { class: 'watch-list' }, list.map((w) => h('div', { class: 'watch-row' + (w.admin ? ' admin' : '') }, avatar(w.admin ? '🛠️' : w.avatar || '👤', 'sm'), h('b', {}, w.admin ? `Der Admin (${w.name})` : w.name), w.admin ? h('span', { class: 'tag host' }, 'Admin') : null))),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn good', onclick: () => closeModal('watchers') }, 'OK'))), { mw: 400 });
  } }, h('span', { class: 'eye' }, admin ? '🛠' : '👀'), h('span', {}, label.replace(/^(👀|🛠) /, ''))));
}

function onSync(msg) {
  if (msg.room) { G.room = msg.room; paintWatchers(); }
  if (msg.you !== undefined) G.me = msg.you === null || msg.you < 0 ? null : msg.you;
  if (!msg.state) return;
  const st = msg.state;
  const first = G.lastSeq < 0;
  if (!first && st.seq === G.lastSeq && !msg.snapshot) { if (G.cur) { renderPlayers(); renderBar(); } return; }
  if (!first && st.seq < G.lastSeq) return;
  const contiguous = !first && st.seq === G.lastSeq + 1 && msg.events && msg.events.length;
  G.lock = false;
  G.queue.push({ state: st, events: contiguous ? msg.events : null, first });
  G.lastSeq = st.seq;
  pump();
}

async function pump() {
  poke();
  if (G.playing) return;
  G.playing = true;
  pending(true);
  try {
    while (G.queue.length) {
      const it = G.queue.shift();
      if (it.first || !G.cur) initGame(it.state);
      else if (it.events) { fx.speed.f = baseSpeed(it.state) * (G.queue.length > 1 ? 2.2 : 1); await play(it.events, it.state); fx.speed.f = baseSpeed(it.state); }
      applyState(it.state, !it.events);
      if (isOpen('manage')) refreshModals(); // Bau-Menü sofort aktualisieren
    }
  } catch (e) { console.error(e); }
  G.playing = false;
  pending(false);
  setFocus(false);
  afterIdle();
}

function initGame(st) {
  $('#overlay').innerHTML = '';
  $('#log').innerHTML = '';
  G.disp = { owner: {}, h: {}, m: {}, cash: {}, out: {} };
  for (const p of st.players) G.disp.cash[p.id] = p.cash;
  board.build(st.players, (id) => openDeed(id));
  board.place(st.players, true);
  buildHud();
  buildPlayers(st);
  G.cur = st;
  for (const m of st.log.slice(-7)) appendLog(m, false);
  // Fallspiel: Figuren purzeln aufs Brett
  st.players.forEach((p, i) => {
    const rec = board.tokens.get(p.id);
    if (rec) rec.pawn.animate([{ transform: 'translateY(-420px) scale(1.6)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1, offset: 0.7 }, { transform: 'translateY(-14px) scale(.95,1.1)', offset: 0.85 }, { transform: 'translateY(0) scale(1)' }], { duration: 900, delay: 700 + i * 140, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'backwards' });
  });
  sfx.whoosh();
}

function afterIdle() {
  if (!G.cur) return;
  renderBar(); renderOverlay(); refreshModals();
  const st = G.cur, v = viewer();
  // Handelsangebot an mich?
  const tkey = st.trade ? JSON.stringify(st.trade) : null;
  if (st.trade && v !== null && st.trade.to === v && !isOpen('tradeIn') && !isOpen('trade') && G.tradeShown !== tkey) { G.tradeShown = tkey; openTradeIn(); }
  if ((!st.trade || st.trade.to !== v) && isOpen('tradeIn')) closeModal('tradeIn');
  if (st.phase === 'gameover') showWin();
  renderPa();
  kickBots();
}

// ───── Spieler-Auktion (live, 30 s): Anzeige für alle, Bieten für alle außer dem Besitzer ─────
function paBidders(st) {
  if (!st.pa || G.spectator) return [];
  const ok = (q) => !q.out && q.id !== st.pa.seller && !mates(st, q.id, st.pa.seller);
  if (G.session.mode === 'remote') return G.me !== null && ok(st.players[G.me]) ? [st.players[G.me]] : [];
  return st.players.filter((q) => !q.bot && ok(q));
}
async function paSend(action) {
  unlock();
  const r = await G.session.send(G.session.mode === 'local' ? action : { ...action, by: undefined });
  if (r?.error) { toast(r.error, 'err'); sfx.error(); }
}
function paClear() {
  clearInterval(G.paTick); clearTimeout(G.paEndT); clearTimeout(G.paBotT); G.paTick = G.paEndT = G.paBotT = null;
  $('#game .pa-panel')?.remove();
}
function paTime() {
  const pa = G.cur?.pa, el = $('#game .pa-panel'); if (!pa || !el) return;
  const left = Math.max(0, pa.ends - Date.now());
  el.querySelector('.pa-time').textContent = `${Math.ceil(left / 1000)} s`;
  el.querySelector('.pa-bar i').style.width = `${Math.min(100, left / 300)}%`;
  el.classList.toggle('late', left <= 10000);
  el.classList.toggle('over', left <= 0);
}
function renderPa() {
  const game = $('#game'), st = G.cur, pa = st?.pa;
  if (!game || !pa || st.phase === 'gameover') return paClear();
  let el = game.querySelector('.pa-panel');
  if (!el) { el = h('div', { class: 'pa-panel' }); game.append(el); }
  const t = TILES[pa.tile], seller = st.players[pa.seller], top = pa.bidder === null ? null : st.players[pa.bidder];
  const need = paMinNext(st);
  el.innerHTML = '';
  el.style.setProperty('--gc', GROUPS[t.group]?.color || '#94a3b8');
  el.append(
    h('div', { class: 'pa-head' }, h('span', { class: 'pa-ham' }, '🔨'),
      h('div', { class: 'pa-ti' }, h('b', {}, t.name), h('small', {}, `Auktion von ${seller.name} · ab ${fmt(pa.min)}`)),
      h('div', { class: 'pa-time' }, '')),
    h('div', { class: 'pa-bar' }, h('i')),
    h('div', { class: 'pa-top' }, top
      ? [h('small', {}, 'Höchstgebot'), h('b', { class: 'pa-amt' }, fmt(pa.bid)), h('span', { class: 'pa-who', style: `--c:${top.color}` }, top.name)]
      : h('small', {}, 'Noch kein Gebot')));
  for (const q of paBidders(st)) {
    const row = h('div', { class: 'pa-row' }, G.session.mode === 'local' ? h('span', { class: 'pa-name', style: `--c:${q.color}` }, q.name) : null);
    if (pa.bidder === q.id) row.append(h('span', { class: 'pa-lead' }, '👑 Du führst'));
    else for (const amt of [need, need + 40, need + 90]) row.append(h('button', { class: 'btn sm good' + (amt > q.cash ? ' dim' : ''), disabled: amt > q.cash, onclick: () => paSend({ type: 'paBid', amount: amt, by: q.id }) }, fmt(amt)));
    el.append(row);
  }
  const sellerHere = G.session.mode === 'remote' ? G.me === pa.seller : !seller.bot;
  if (sellerHere && pa.bidder === null) el.append(h('div', { class: 'pa-row' }, h('small', {}, 'Deine Straße – du kannst nicht mitbieten.'), h('button', { class: 'btn sm ghost', onclick: () => paSend({ type: 'paCancel', by: pa.seller }) }, 'Abbrechen')));
  else if (sellerHere) el.append(h('div', { class: 'pa-row' }, h('small', {}, 'Deine Straße – das Geld bekommst du beim Zuschlag.')));
  paTime();
  if (!G.paTick) G.paTick = setInterval(paTime, 250);
  // am selben Gerät: Ende melden und Computer bieten lassen (online macht das der Server)
  if (G.session.mode === 'local') {
    clearTimeout(G.paEndT); clearTimeout(G.paBotT);
    G.paEndT = setTimeout(() => { if (G.session && G.cur?.pa) G.session.send({ type: 'paEnd', by: G.cur.pa.seller }); }, Math.max(0, pa.ends - Date.now()) + 80);
    G.paBotT = setTimeout(() => { const b = G.cur && botPaBid(G.cur); if (b && G.session) G.session.send(b); }, 900 + Math.random() * 1800);
  }
}
function openPaStart(id) {
  const st = G.cur, pr = st?.props[id], t = TILES[id]; if (!pr) return;
  const owner = pr.o;
  let min = Math.max(10, Math.round(t.price / 2 / 10) * 10);
  openModal('pastart', (card) => {
    card.innerHTML = '';
    const inp = h('input', { class: 'nm', type: 'number', inputmode: 'numeric', min: 10, step: 10, value: min, oninput: (e) => { min = Math.trunc(+e.target.value) || 0; } });
    card.append(h('h3', {}, `🔨 ${t.name} versteigern`),
      h('p', { class: 'sub' }, 'Alle anderen Spieler können 30 Sekunden lang bieten. Kommt in den letzten 10 Sekunden ein Gebot, verlängert sich die Auktion um 10 Sekunden. Wird der Mindestpreis nicht erreicht, behältst du die Straße.'),
      h('label', { class: 'sub' }, 'Mindestpreis'),
      h('div', { class: 'pa-min' }, inp, [0.5, 1, 1.5].map((f) => h('button', { class: 'btn sm ghost', onclick: () => { min = Math.round((t.price * f) / 10) * 10; inp.value = min; } }, fmt(Math.round((t.price * f) / 10) * 10)))),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('pastart') }, 'Abbrechen'),
        h('button', { class: 'btn good', onclick: () => { closeModal('pastart'); closeModal('deed'); paSend({ type: 'paStart', tile: id, min, by: owner }); } }, '🔨 Auktion starten')));
  }, { mw: 420 });
}

function kickBots() {
  clearTimeout(G.botT);
  if (!G.session || G.session.mode !== 'local' || G.playing || G.queue.length || !G.cur) return;
  if (G.cur.trade && !G.cur.players[G.cur.trade.to].bot) return; // am selben Gerät: erst antworten
  const a = botAction(G.cur);
  if (!a) return;
  G.botT = setTimeout(() => { if (!G.playing && !G.queue.length && G.session) G.session.send(a); }, 750 / fx.speed.f);
}

// Wer sitzt vor diesem Bildschirm? (Hotseat: der, der gerade handeln muss – sofern kein Computer)
function viewer() {
  if (!G.cur) return null;
  if (G.session.mode === 'local') {
    const t = G.cur.trade;
    if (t && !G.cur.players[t.to].bot) return t.to;
    const a = expectedActor(G.cur);
    return a !== null && !G.cur.players[a].bot ? a : null;
  }
  return G.me;
}

function pending(on) { $('#bar').classList.toggle('busy', on); $('#overlay').classList.toggle('wait', on); }

async function act(action) {
  if (G.lock || G.playing) return;
  unlock(); sfx.tap();
  G.lock = true;
  pending(true);
  setTimeout(() => { G.lock = false; if (!G.playing) pending(false); }, 2500);
  const r = await G.session.send({ ...action, by: G.session.mode === 'local' ? (action.by ?? viewer()) : undefined });
  if (r.error) { G.lock = false; pending(false); toast(r.error, 'err'); sfx.error(); }
}

// ═════════════════════════ Zustand anwenden ═════════════════════════

function applyState(st, instant) {
  G.cur = st;
  for (const id of OWNABLE) {
    const pr = st.props[id];
    if (G.disp.owner[id] !== pr.o) { board.setOwner(id, pr.o, st.players, !instant); G.disp.owner[id] = pr.o; }
    if ((G.disp.h[id] || 0) !== pr.h) { board.setHouses(id, pr.h, !instant); G.disp.h[id] = pr.h; }
    if (!!G.disp.m[id] !== pr.m) { board.setMortgaged(id, pr.m); G.disp.m[id] = pr.m; }
  }
  for (const p of st.players) { G.disp.cash[p.id] = p.cash; G.disp.out[p.id] = p.out; if (p.out) board.removeToken(p.id); }
  board.place(st.players, instant);
  board.setPot(st.pot, st.opts.jackpot);
  G.activePid = st.phase === 'gameover' ? null : st.cur;
  board.setActive(G.activePid);
  for (let i = 0; i < 40; i++) board.glow(i, st.phase === 'buy' && st.tile === i);
  renderPlayers();
  renderHud();
}

// ═════════════════════════ Seitenleiste ═════════════════════════

function buildHud() {
  const hud = $('#hud'); hud.innerHTML = '';
  hud.append(
    h('button', { class: 'icon-btn', onclick: () => openMenu(), 'aria-label': 'Menü' }, '☰'),
    h('div', { class: 'info', id: 'hudinfo' }),
    h('button', { class: 'icon-btn', id: 'hSfx', onclick: () => { unlock(); setSfx(!isSfx()); renderHud(); sfx.tap(); } }, '🔊'),
    h('button', { class: 'icon-btn', id: 'hMus', onclick: () => { unlock(); setMusic(!isMusic()); renderHud(); } }, '🎵'),
  );
}
// Grundtempo der Animationen: Menü-Einstellung „Schnell“ und ⚡ Schnellmodus wirken zusammen
function baseSpeed(st = G.cur) { return (ls.get('mogul.fast') ? 1.7 : 1) * (st?.opts?.fast ? 1.3 : 1); }
const clockTxt = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// ⚡ Restzeit im Kopf jede Sekunde nachführen
setInterval(() => {
  const el = document.getElementById('fastclock'), st = G.cur;
  if (!el || !st?.opts?.fast) return;
  const left = st.phase === 'gameover' ? 0 : fastLeft(st);
  el.textContent = left > 0 ? '⚡ ' + clockTxt(left) : '⚡ Letzte Runde';
  el.classList.toggle('low', left < 60000);
}, 1000);
function renderHud() {
  const st = G.cur; if (!st) return;
  const info = $('#hudinfo'); if (!info) return;
  info.innerHTML = '';
  info.append(st.opts.fast ? h('span', {}, `Runde ${st.round} `, h('b', { id: 'fastclock', class: 'fastclock' + (fastLeft(st) < 60000 ? ' low' : '') }, fastLeft(st) > 0 ? '⚡ ' + clockTxt(fastLeft(st)) : '⚡ Letzte Runde')) : `Runde ${st.round}${st.opts.rounds ? ' / ' + st.opts.rounds : ''}`, h('small', {}, G.session.mode === 'remote' && G.room ? `Raum ${G.room.code}` : `Hotseat · ${st.players.filter((p) => !p.out).length} Spieler`));
  $('#hSfx').classList.toggle('off', !isSfx()); $('#hMus').classList.toggle('off', !isMusic());
}

function buildPlayers(st) {
  const box = $('#players'); box.innerHTML = ''; G.cards = {};
  $('#game').classList.toggle('many', st.players.length > 6);
  for (const p of st.players) {
    const tok = tokBadge(p.token, p.color, { avatar: p.avatar && !p.bot ? p.avatar : null });
    const pn = h('div', { class: 'pn' });
    const pips = h('div', { class: 'pips' });
    const cash = h('div', { class: 'cash' }, fmt(p.cash));
    const jb = h('span', { class: 'jb' });
    const T = teamsOn(st) ? TEAMS[p.team] : null;
    const el = h('div', { class: 'pcard' + (T ? ' teamed' : ''), style: `--c:${p.color}${T ? `;--tc:${T.color}` : ''}`, onclick: () => openPlayer(p.id) }, tok, h('div', { class: 'mid' }, pn, pips), jb, cash);
    if (T) el.append(h('span', { class: 'tmark', title: T.name }, T.emoji));
    box.append(el);
    G.cards[p.id] = { el, pn, pips, cash, jb };
  }
}

function renderPlayers() {
  const st = G.cur; if (!st) return;
  const actor = expectedActor(st);
  for (const p of st.players) {
    const c = G.cards[p.id]; if (!c) continue;
    c.el.classList.toggle('active', p.id === G.activePid);
    c.el.classList.toggle('acting', actor === p.id && !G.playing);
    c.el.classList.toggle('me', G.me === p.id && G.session.mode === 'remote');
    c.el.classList.toggle('out', !!G.disp.out[p.id]);
    const seat = G.room?.seats?.[p.id];
    c.el.classList.toggle('offline', G.session.mode === 'remote' && seat && !seat.bot && !seat.online);
    c.pn.textContent = p.name + (p.bot ? ' 🤖' : '');
    if (p.admin) c.pn.append(h('span', { class: 'admintag' }, '🛠 Admin'));
    c.jb.textContent = (p.jail > 0 ? '🔒' : '') + (p.jc.length ? '🃏' : '') + (p.shield > 0 ? '🛡️' : '') + (p.boost > 0 ? '⚡' : '');
    const shown = Number(c.cash.dataset.v ?? p.cash);
    const want = G.disp.cash[p.id];
    if (shown !== want) setCashView(p.id, want);
    // Straßen-Punkte
    c.pips.innerHTML = '';
    for (const g of GROUP_ORDER) {
      const mine = GROUP_TILES[g].filter((id) => G.disp.owner[id] === p.id);
      if (!mine.length) continue;
      c.pips.append(h('span', { class: 'pg' }, mine.map((id) => h('i', { style: `--g:${GROUPS[g].color}`, class: G.disp.m[id] ? 'm' : '' }))));
    }
  }
}

function setCashView(pid, value) {
  const c = G.cards[pid]; if (!c) return;
  const from = Number(c.cash.dataset.v ?? value);
  c.cash.dataset.v = value; G.disp.cash[pid] = value;
  if (from === value) { c.cash.textContent = fmt(value); return; }
  fx.tweenNumber(c.cash, from, value, 700, fmt);
  c.cash.classList.remove('up', 'down'); void c.cash.offsetWidth;
  c.cash.classList.add(value > from ? 'up' : 'down');
}

function appendLog(msg, anim = true) {
  const log = $('#log');
  const p = h('p', {}, msg);
  if (!anim) p.style.animation = 'none';
  log.append(p);
  while (log.children.length > 60) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
}

// ═════════════════════════ Aktionsleiste ═════════════════════════

const manageBtns = (v) => h('div', { class: 'row' },
  h('button', { class: 'btn ghost sm', onclick: () => openManage(v) }, h('span', { class: 'ic' }, '🏗️'), 'Bauen'),
  h('button', { class: 'btn ghost sm', onclick: () => openTrade(v) }, h('span', { class: 'ic' }, '🤝'), 'Handeln'));

function msg(text, sub, extra) {
  return h('div', { class: 'msg' }, text, sub ? h('small', {}, sub) : null, extra || null);
}

// Leiste nur dann sanft einblenden, wenn sich ihr Inhalt wirklich geändert hat
function renderBar() {
  const bar = $('#bar'), prev = bar?.textContent;
  renderBarInner();
  if (bar) bar.classList.toggle('calm', bar.textContent === prev);
}
function renderBarInner() {
  const st = G.cur, bar = $('#bar'); if (!st || !bar) return;
  bar.innerHTML = '';
  const v = viewer(), actor = expectedActor(st), P = st.players;
  const name = (i) => P[i].name;

  if (st.phase === 'gameover') {
    const wt = teamsOn(st) && st.winTeam !== null && st.winTeam !== undefined ? TEAMS[st.winTeam] : null;
    bar.append(msg(wt ? `🏆 ${wt.emoji} ${wt.name} gewinnt!` : `🏆 ${name(st.winner)} gewinnt!`), h('button', { class: 'btn good', onclick: () => showWin(true) }, 'Ergebnis ansehen'));
    return;
  }
  // Offenes Handelsangebot: kleine Leiste oben – das Spiel läuft darunter normal weiter
  if (st.trade) {
    const t = st.trade, cnt = t.counter ? 'Gegenangebot' : 'Angebot';
    const strip = (text, btn) => h('div', { class: 'tradestrip' }, h('span', {}, '🤝 ', text), btn);
    if (v === t.from) bar.append(strip(`${cnt} an ${name(t.to)} – wartet auf Antwort`, h('button', { class: 'btn ghost sm', onclick: () => act({ type: 'tradeCancel' }) }, 'Zurückziehen')));
    else if (v === t.to) bar.append(strip(`${cnt} von ${name(t.from)}`, h('button', { class: 'btn blue sm pulse', onclick: () => openTradeIn() }, 'Ansehen')));
    else bar.append(strip(`${name(t.from)} ⇄ ${name(t.to)}: ${sideText(t.give)} gegen ${sideText(t.get)}`, h('button', { class: 'btn ghost sm', onclick: () => openTradeView() }, '👀')));
  }
  if (v === null || actor !== v) {
    const who = actor === null ? '' : name(actor);
    const bot = actor !== null && P[actor].bot;
    const label = st.phase === 'auction' ? `${who} ist beim Bieten dran` : st.phase === 'buy' ? `${who} überlegt…` : bot ? `${who} denkt nach…` : `${who} ist am Zug`;
    bar.append(msg([h('span', { class: 'spinner' }), label]));
    if (v !== null && st.phase === 'debt' && mates(st, v, st.debt.pid) && P[v].cash > 0) {
      bar.append(h('button', { class: 'btn good pulse', onclick: () => openGift(v, st.debt.pid) }, h('span', { class: 'ic' }, '💸'), `${name(st.debt.pid)} aus der Patsche helfen`));
    }
    if (v !== null && st.phase !== 'auction') bar.append(manageBtns(v));
    return;
  }

  const me = P[v];
  switch (st.phase) {
    case 'roll': {
      if (me.jail > 0) {
        bar.append(msg('🔒 Du sitzt im Gefängnis', `Versuch ${me.jail} von 3 – würfle einen Pasch oder zahle die Kaution.`),
          h('button', { class: 'btn xl pulse', onclick: () => act({ type: 'roll' }) }, h('span', { class: 'ic' }, '🎲'), 'Pasch versuchen'),
          h('div', { class: 'row' },
            h('button', { class: 'btn sm good' + (me.cash < 50 ? ' dim' : ''), onclick: () => act({ type: 'jailPay' }) }, '💶 50 \uE000 zahlen'),
            me.jc.length ? h('button', { class: 'btn sm blue', onclick: () => act({ type: 'jailCard' }) }, '🃏 Freikarte') : null),
          manageBtns(v));
      } else {
        bar.append(
          st.again ? msg('🎉 Pasch! Du darfst nochmal.') : msg(G.session.mode === 'local' ? `${me.name}, du bist dran!` : 'Du bist dran! 🎲'),
          h('button', { class: 'btn xl pulse', onclick: () => act({ type: 'roll' }) }, h('span', { class: 'ic' }, '🎲'), 'Würfeln'),
          manageBtns(v));
      }
      break;
    }
    case 'buy': bar.append(msg('Kaufen oder versteigern?', 'Entscheide dich bei der Straße in der Mitte.'), manageBtns(v)); break;
    case 'auction': bar.append(msg(G.session.mode === 'local' ? `${me.name} ist beim Bieten dran` : 'Du bist beim Bieten dran', 'Nutze die Gebotsknöpfe in der Mitte.')); break;
    case 'debt': {
      const d = st.debt, short = d.amount - me.cash, creditor = typeof d.to === 'number' ? name(d.to) : 'die Bank';
      const can = liquidValue(st, v) >= d.amount;
      const helpers = teamsOn(st) ? P.filter((q) => !q.out && mates(st, v, q.id) && q.cash > 0) : [];
      bar.append(
        h('div', { class: 'msg alert' }, `Du schuldest ${fmt(d.amount)} an ${creditor}`, h('small', {}, `${d.why} · dir fehlen noch ${fmt(short)}${can ? '' : ' – auch mit Verkäufen reicht es nicht!'}${helpers.length ? ` · 🤝 Dein Team (${helpers.map((q) => q.name).join(', ')}) kann dir Geld schicken` : ''}`)),
        h('div', { class: 'row' },
          h('button', { class: 'btn sm blue', onclick: () => openManage(v) }, '🏠 Geld beschaffen'),
          ...(G.session.mode === 'local' ? helpers.filter((q) => !q.bot).map((q) => h('button', { class: 'btn sm good', onclick: () => openGift(q.id, v) }, `💸 ${q.name} hilft`)) : []),
          h('button', { class: 'btn sm bad' + (can ? ' dim' : ''), onclick: () => confirmBankrupt() }, '💀 Pleite')));
      break;
    }
    case 'end':
      bar.append(msg(me.jail > 0 ? 'Du bleibst im Gefängnis.' : 'Noch etwas erledigen?', null),
        h('button', { class: 'btn xl good', onclick: () => act({ type: 'endTurn' }) }, h('span', { class: 'ic' }, '✅'), 'Zug beenden'), manageBtns(v));
      break;
    default: break;
  }
}

function confirmBankrupt() {
  openModal('bankrupt', (card) => card.append(
    h('h3', {}, 'Wirklich aufgeben?'), h('p', { class: 'sub' }, 'Dein gesamter Besitz geht an den Gläubiger (oder die Bank). Du scheidest aus dem Spiel aus.'),
    h('div', { class: 'row-actions' },
      h('button', { class: 'btn ghost', onclick: () => closeModal('bankrupt') }, 'Weiterkämpfen'),
      h('button', { class: 'btn bad', onclick: () => { closeModal('bankrupt'); act({ type: 'bankrupt' }); } }, 'Pleite erklären'))), { mw: 460 });
}

// ═════════════════════════ Mitte: Angebot & Versteigerung ═════════════════════════

export function deedEl(id, st, opts = {}) {
  const t = TILES[id], pr = st.props[id], g = GROUPS[t.group];
  const own = pr && pr.o !== null ? st.players[pr.o] : null;
  const el = h('div', { class: 'deed deed-' + t.type, style: `--g:${g.color}` });
  const body = h('div', { class: 'db' });
  const lv = pr ? pr.h : 0;
  const row = (label, val, now = false, cls = '') => h('div', { class: 'rent' + (now ? ' now' : '') + (cls ? ' ' + cls : '') }, h('span', {}, label), h('span', {}, val));
  if (t.type === 'prop') {
    el.append(h('div', { class: 'dh' }, h('small', {}, 'Eigentumsurkunde'), h('b', {}, t.name)));
    const full = own && ownsAll(st, pr.o, t.group);
    body.append(row('Miete', fmt(t.rent[0]), false, 'big'));
    body.append(row('👑 Ganze Farbgruppe', fmt(t.rent[0] * 2), full && lv === 0));
    const labels = ['', 'Mit 1 Haus', 'Mit 2 Häusern', 'Mit 3 Häusern', 'Mit 4 Häusern', 'Mit Hotel'];
    for (let i = 1; i <= 5; i++) body.append(row(labels[i], fmt(t.rent[i]), lv === i));
    body.append(h('div', { class: 'sep' }));
    body.append(row('Hypothekenwert', fmt(t.price / 2), false, 'small'));
    body.append(row('Häuser kosten je', fmt(t.house), false, 'small'));
    body.append(row('Hotels kosten je', `${fmt(t.house)} plus 4 Häuser`, false, 'small'));
    body.append(h('div', { class: 'foot' }, 'Besitzt ein Spieler alle Straßen einer Farbgruppe, verdoppelt sich die Miete auf den unbebauten Straßen dieser Gruppe.'));
  } else if (t.type === 'rail') {
    el.append(h('div', { class: 'dh plain' }, h('i', { html: '🚂' }), h('b', {}, t.name)));
    const n = own ? OWNABLE.filter((i) => TILES[i].type === 'rail' && st.props[i].o === pr.o).length : 0;
    body.append(row('Miete', fmt(t.rent[0]), n === 1, 'big'));
    for (let i = 1; i < 4; i++) body.append(row(`Wenn ${i + 1} Bahnhöfe besessen werden`, fmt(t.rent[i]), n === i + 1));
    body.append(h('div', { class: 'sep' }));
    body.append(row('Hypothekenwert', fmt(t.price / 2), false, 'small'));
  } else {
    el.append(h('div', { class: 'dh plain' }, h('i', { html: t.icon || '💡' }), h('b', {}, t.name)));
    body.append(h('div', { class: 'txt' }, 'Wenn man ein Versorgungswerk besitzt, ist die Miete 4-mal so hoch wie die gewürfelte Augenzahl.'));
    body.append(h('div', { class: 'txt' }, 'Wenn man beide Versorgungswerke besitzt, ist die Miete 10-mal so hoch wie die gewürfelte Augenzahl.'));
    body.append(h('div', { class: 'sep' }));
    body.append(row('Hypothekenwert', fmt(t.price / 2), false, 'small'));
  }
  body.append(h('div', { class: 'foot price' }, `Kaufpreis ${fmt(t.price)}`));
  if (own) body.append(h('div', { class: 'own-line', style: `--oc:${own.color}` }, `${tokenOf(own.token).emoji} ${own.name}${pr.m ? ' · verpfändet' : ''}`));
  el.append(body);
  return el;
}

function renderOverlay() {
  const st = G.cur, ov = $('#overlay'); if (!st) return;
  const v = viewer(), actor = expectedActor(st);
  // Kaufangebot
  let off = $('.offer', ov);
  if (st.phase === 'buy') {
    const t = TILES[st.tile], key = 'buy' + st.tile + ':' + st.turnNo;
    if (!off || off.dataset.key !== key) {
      off?.remove();
      off = h('div', { class: 'offer', 'data-key': key });
      ov.append(off);
    }
    off.innerHTML = '';
    const wrap = h('div', { class: 'deedwrap', style: 'width:calc(var(--bs)*.3);font-size:calc(var(--bs)*.021)' });
    wrap.append(deedEl(st.tile, st));
    off.append(wrap);
    if (v !== null && actor === v) {
      const me = st.players[v];
      off.append(h('div', { class: 'actions' },
        h('button', { class: 'btn good' + (me.cash < t.price ? ' dim' : ''), onclick: () => { if (me.cash < t.price) { toast(`Dir fehlen ${fmt(t.price - me.cash)} – verpfände etwas oder versteigere.`, 'err'); sfx.error(); } else act({ type: 'buy' }); } }, h('span', { class: 'ic' }, '💰'), `Kaufen`, h('small', {}, fmt(t.price))),
        h('button', { class: 'btn blue', onclick: () => act({ type: 'auctionStart' }) }, h('span', { class: 'ic' }, '🔨'), 'Versteigern')));
    } else off.append(h('div', { class: 'wait' }, [h('span', { class: 'spinner' }), `${st.players[actor].name} überlegt…`]));
  } else if (off && !off.classList.contains('out')) { off.classList.add('out'); setTimeout(() => off.remove(), 360); }

  // Versteigerung
  let auc = $('.auction', ov);
  if (st.phase === 'auction' && st.auction) {
    const a = st.auction, t = TILES[a.tile];
    const first = !auc;
    if (!auc) { auc = h('div', { class: 'auction' }); ov.append(auc); }
    const prevBid = Number(auc.dataset.bid || -1);
    auc.dataset.bid = a.bid;
    auc.innerHTML = '';
    const bidder = a.bidder !== null ? st.players[a.bidder] : null;
    const turn = a.order[a.idx];
    const tb = (p, cls = '') => tokBadge(p.token, p.color, { cls, avatar: p.avatar && !p.bot ? p.avatar : null });
    // Höchstgebot – groß, mit Figur und Farbe des Führenden
    const num = h('b', { class: 'anum' }, fmt(a.bid));
    if (!first && prevBid !== a.bid) { void num.offsetWidth; num.classList.add('bump'); }
    const lead = h('div', { class: 'alead' + (bidder ? '' : ' none'), style: bidder ? `--c:${bidder.color}` : '' },
      bidder ? tb(bidder) : h('div', { class: 'tok', style: '--c:#555' }, '🔨'),
      h('div', { class: 'altext' }, h('small', {}, bidder ? '👑 Höchstgebot' : 'Noch kein Gebot'), bidder ? h('span', {}, bidder.id === v ? 'Du führst!' : bidder.name) : h('span', {}, 'Mindestgebot 10 ')),
      num);
    // Bieter mit Status
    const rows = h('div', { class: 'arows' }, a.order.map((pid) => {
      const p = st.players[pid], fold = a.folded.includes(pid), top = pid === a.bidder, now = pid === turn;
      const state = fold ? '✕ ausgestiegen' : top ? '👑 führt' : now ? '⏳ ist dran' : 'bietet mit';
      return h('div', { class: 'arow' + (fold ? ' fold' : '') + (top ? ' top' : '') + (now ? ' now' : ''), style: `--c:${p.color}` },
        tb(p), h('span', { class: 'an' }, h('b', {}, pid === v ? `${p.name} (du)` : p.name), h('small', {}, `Bargeld ${fmt(p.cash)}`)), h('em', {}, state));
    }));
    // Farbgruppe: wem gehört was?
    const grp = GROUP_TILES[t.group] || [];
    const gview = h('div', { class: 'agroup' }, h('small', {}, `Farbgruppe ${GROUPS[t.group].name}`), h('div', { class: 'agtiles' }, grp.map((id) => {
      const o = st.props[id].o, op = o !== null && o !== undefined ? st.players[o] : null, here = id === a.tile;
      return h('div', { class: 'agt' + (here ? ' here' : ''), style: `--g:${GROUPS[t.group].color}` },
        h('i', { class: 'band' }), h('b', {}, TILES[id].name),
        here ? h('span', { class: 'own up' }, '🔨 wird versteigert') : op ? h('span', { class: 'own', style: `--c:${op.color}` }, tokenOf(op.token).emoji, ' ', op.id === v ? 'dir' : op.name) : h('span', { class: 'own free' }, 'frei'));
    })));
    const side = h('div', { class: 'side' }, h('div', { class: 'ahead' }, h('h3', {}, '🔨 Versteigerung'), h('span', { class: 'aname', style: `--g:${GROUPS[t.group].color}` }, TILES[t.id ?? a.tile]?.name || t.name)), lead, rows);
    if (v !== null && turn === v) {
      const me = st.players[v], min = a.bid + 10;
      const mk = (inc) => { const amt = a.bid + inc; const ok = amt <= me.cash && amt >= min; return h('button', { class: 'btn good' + (ok ? '' : ' dim'), onclick: () => ok ? act({ type: 'bid', amount: amt }) : (toast(amt > me.cash ? 'Zu wenig Geld.' : 'Gebot zu niedrig.', 'err'), sfx.error()) }, h('b', {}, `+${inc}`), h('small', {}, fmt(amt))); };
      side.append(h('div', { class: 'ayou' }, G.session.mode === 'local' ? `${me.name}, du bist dran!` : 'Du bist dran – biete oder passe!'),
        h('div', { class: 'bids' }, [mk(10), mk(50), mk(100), mk(200)], h('button', { class: 'btn bad', onclick: () => act({ type: 'fold' }) }, h('b', {}, 'Passen'), h('small', {}, 'aussteigen'))));
    } else side.append(h('div', { class: 'await' }, h('span', { class: 'spinner' }), `${st.players[turn].name} überlegt…`));
    auc.append(h('div', { class: 'aleft' }, h('div', { class: 'deedwrap' }, deedEl(a.tile, st)), gview), side);
  } else if (auc) { auc.remove(); }
}

// ═════════════════════════ Ereignis-Animationen ═════════════════════════

async function play(events, st) {
  for (const e of events) {
    if (e.t === 'dice') setFocus(true);
    const fn = H[e.t];
    if (fn) { try { await fn(e, st); } catch (err) { console.error('Event', e.t, err); } }
  }
}

const P = (pid) => G.cur?.players[pid];
const cardPos = (pid) => fx.center(G.cards[pid]?.cash || document.body);
const bankPos = () => { const r = $('#grid').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.28 }; };

function banner(text, color, emoji = '', ms = 1600) {
  const b = $('#banner');
  b.innerHTML = '';
  const n = h('div', { class: 'bn', style: color ? `--bc:${color}` : '' }, emoji ? h('span', { class: 'em' }, emoji) : null, text);
  n.style.animationDuration = ms / fx.speed.f + 'ms';
  b.append(n);
  setTimeout(() => { if (b.contains(n)) n.remove(); }, ms / fx.speed.f + 100);
}

const QUICK_PAY = new Set(['Bau', 'Gebäudeverkauf', 'Hypothek', 'Hypothek getilgt']);
const H = {
  log: (e) => { appendLog(e.msg); },
  pa(e, st) {
    const t = TILES[e.tile];
    if (e.kind === 'start') { sfx.kaching(); toast(`🔨 ${st.players[e.seller].name} versteigert ${t.name} – jetzt bieten!`); }
    else if (e.kind === 'bid') { sfx.pop(); if (e.late) toast('⏱️ Gebot in letzter Sekunde – Verlängerung um 10 Sekunden!'); }
    else if (e.kind === 'end') { if (e.winner !== null) { sfx.kaching(); toast(`🔨 Zuschlag: ${st.players[e.winner].name} kauft ${t.name} für ${fmt(e.bid)}!`); fx.confetti(innerWidth / 2, innerHeight / 3, 50); } }
  },

  async turn(e, st) {
    G.activePid = e.pid; board.setActive(e.pid);
    renderPlayers();
    const p = st.players[e.pid];
    sfx.turn();
    const mine = G.session.mode === 'remote' && G.me === e.pid;
    banner(mine ? 'Du bist dran!' : `${p.name} ist dran`, hexA(p.color, 0.92), tokenOf(p.token).emoji, 1500);
    renderHud();
    await fx.sleep(mine ? 900 : 650);
  },

  async dice(e) { await rollDice(e.d, e.extra, G.cur.players[e.pid]?.dice); },

  async move(e) {
    await board.hop(e.pid, e.path, { back: e.back });
  },

  async warp(e) {
    await board.warp(e.pid, e.to, true);
  },

  async jail(e) {
    const p = P(e.pid);
    if (e.in) {
      fx.stamp('Gefängnis!', '#e5383b'); sfx.jail(); fx.shake($('#stage'), 'shake-all');
      const c = G.cards[e.pid]; fx.shake(c?.el);
      await fx.sleep(1100);
    } else {
      fx.stamp('Frei!', '#19b86a'); sfx.free();
      fx.sparkle(...Object.values(board.tileScreen(10)), 18);
      await fx.sleep(700);
    }
  },

  async pay(e) {
    if (e.pot !== undefined) board.setPot(e.pot, G.cur?.opts.jackpot);
    const fromP = typeof e.from === 'number', toP = typeof e.to === 'number';
    if (e.amount <= 0) return;
    // Bauen & Verwalten: sofort verbuchen, nicht auf fliegende Münzen warten
    if (QUICK_PAY.has(e.why)) {
      for (const pid of [e.from, e.to]) if (typeof pid === 'number' && e.cash?.[pid] !== undefined) {
        setCashView(pid, e.cash[pid]);
        const c = cardPos(pid); fx.floatText(c.x, c.y, (pid === e.from ? '−' : '+') + fmt(e.amount), pid === e.from ? 'minus' : 'plus');
      }
      if (typeof e.to === 'number') sfx.coin();
      return;
    }
    const n = Math.max(3, Math.min(10, Math.round(e.amount / 45)));
    const isGo = e.why === 'Los';
    const src = fromP ? cardPos(e.from) : isGo ? board.tileScreen(0) : e.from === 'pot' ? board.tileScreen(20) : bankPos();
    const dst = toP ? cardPos(e.to) : e.to === 'pot' ? board.tileScreen(20) : bankPos();
    // Zahler: sofort abbuchen
    if (fromP && e.cash && e.cash[e.from] !== undefined) {
      setCashView(e.from, e.cash[e.from]);
      fx.floatText(src.x, src.y, '−' + fmt(e.amount), 'minus');
      fx.shake(G.cards[e.from]?.el);
    }
    if (isGo) { fx.coinBurst(src.x, src.y, 10); fx.floatText(src.x, src.y - 20, '+' + fmt(e.amount), 'big'); sfx.coins(4); }
    else if (fromP && toP) sfx.pay(); else if (toP) sfx.coin(); else sfx.coins(3);
    await fx.flyCoins(src, dst, n, (i) => { if (i === 0) sfx.coin(); }, e.amount);
    if (toP && e.cash && e.cash[e.to] !== undefined) {
      setCashView(e.to, e.cash[e.to]);
      fx.floatText(dst.x, dst.y, '+' + fmt(e.amount), 'plus');
      if (fromP) sfx.kaching(); else sfx.gain();
      fx.sparkle(dst.x, dst.y, 10, ['#ffe066', '#fff']);
    }
    await fx.sleep(120);
  },

  async card(e) { await showCard(e); },

  async owner(e, st) {
    const tile = e.tile;
    G.disp.owner[tile] = e.owner; G.disp.h[tile] = e.h; G.disp.m[tile] = e.m;
    board.setOwner(tile, e.owner, st.players, true);
    board.setHouses(tile, e.h, false); board.setMortgaged(tile, e.m);
    renderPlayers();
    if (e.owner !== null) {
      const pos = board.tileScreen(tile);
      sfx.buy(); fx.sparkle(pos.x, pos.y, 18); fx.burst(pos.x, pos.y, { n: 14, colors: [st.players[e.owner].color, '#fff', '#ffcc33'], speed: 6, size: 7, life: 1 });
      board.pulse(tile);
      await fx.sleep(750);
    }
  },

  async build(e) {
    G.disp.h[e.tile] = e.h;
    board.setHouses(e.tile, e.h, true);
    const pos = board.tileScreen(e.tile);
    if (e.sold) { sfx.sell(); fx.dust(pos.x, pos.y); }
    else { sfx.build(); fx.dust(pos.x, pos.y + 6); if (e.h === 5) { fx.sparkle(pos.x, pos.y, 22, ['#ff5468', '#ffcc33', '#fff']); fx.floatText(pos.x, pos.y, '🏨 Hotel!', 'big'); } }
    board.pulse(e.tile);
    await fx.sleep(e.h === 5 ? 300 : 120);
  },

  async mortgage(e) {
    G.disp.m[e.tile] = e.m; board.setMortgaged(e.tile, e.m); renderPlayers();
    sfx.sell(); await fx.sleep(100);
  },

  async offer(e) { board.pulse(e.tile); sfx.pop(); await fx.sleep(350); },

  async group(e) {
    const p = G.cur.players[e.pid] || {}, g = GROUPS[e.group];
    for (const id of GROUP_TILES[e.group]) board.pulse(id);
    sfx.kaching(); banner(`${g.name} komplett!`, hexA(g.color, 0.94), '👑', 1700);
    const r = $('#stage').getBoundingClientRect();
    fx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 70, speed: 11, spread: Math.PI * 1.3, life: 2.2, size: 11, colors: [g.color, '#ffcc33', '#fff'] });
    const T = teamsOn(G.cur) && p.team !== undefined ? TEAMS[p.team] : null;
    toast(T && !GROUP_TILES[e.group].every((id) => G.cur.props[id].o === e.pid) ? `${T.emoji} ${T.name} kassiert ab jetzt gemeinsam doppelte Miete auf ${g.name}!` : `${p.name || 'Jemand'} kassiert ab jetzt doppelte Miete auf ${g.name}!`);
    await fx.sleep(1500);
  },

  async double(e) {
    const pos = board.tileScreen(e.tile);
    board.pulse(e.tile); fx.floatText(pos.x, pos.y - 20, '×2 Miete!', 'big'); fx.sparkle(pos.x, pos.y, 16, ['#ffcc33', '#fff']);
    await fx.sleep(600);
  },

  async shield(e) {
    const pos = board.tileScreen(e.tile);
    board.pulse(e.tile); sfx.pop();
    fx.floatText(pos.x, pos.y - 20, '🛡️ Geschützt!', 'big'); fx.sparkle(pos.x, pos.y, 16, ['#7fd3ff', '#fff']);
    await fx.sleep(800);
  },

  async teamfree(e) {
    const pos = board.tileScreen(e.tile), T = TEAMS[G.cur.players[e.pid]?.team];
    board.pulse(e.tile); sfx.pop();
    fx.floatText(pos.x, pos.y - 20, 'Mietfrei – Team!', 'big'); fx.sparkle(pos.x, pos.y, 14, [T?.color || '#19b86a', '#fff']);
    await fx.sleep(800);
  },

  async gift(e) {
    const T = TEAMS[G.cur.players[e.from]?.team];
    sfx.kaching(); banner(`${P(e.from)?.name} hilft ${P(e.to)?.name}`, hexA(T?.color || '#19b86a', 0.92), '🤝', 1300);
    await fx.sleep(500);
  },

  async debt() { sfx.error(); banner('Schulden!', 'rgba(143,20,40,.92)', '💸', 1400); await fx.sleep(500); },

  async auction(e) {
    if (e.kind === 'start') { sfx.gavel(); banner('Versteigerung!', 'rgba(60,40,140,.92)', '🔨', 1400); await fx.sleep(500); }
    else if (e.kind === 'bid') { sfx.bid(); }
    else if (e.kind === 'end') { sfx.gavel(); if (e.winner !== null) fx.stamp('Verkauft!', '#19b86a'); await fx.sleep(900); }
  },

  async trade(e) {
    const st = G.cur, tr = e.trade, P = st?.players || [];
    const A = tr && P[tr.from], B = tr && P[tr.to], v = viewer();
    if (e.kind === 'accept') {
      sfx.kaching(); fx.confetti(innerWidth / 2, innerHeight / 2, 40);
      if (A && B) { showTradeDone(st, tr); for (const id of [...tr.give.props, ...tr.get.props]) board.pulse(id); }
      await fx.sleep(900);
    } else if (e.kind === 'propose') {
      sfx.pop();
      if (A && B && v !== tr.from && v !== tr.to) toast(`🤝 ${A.name} ${tr.counter ? 'antwortet' : 'bietet'} ${B.name} ${tr.counter ? 'mit einem Gegenangebot' : 'einen Handel an'}: ${sideText(tr.give)} ⇄ ${sideText(tr.get)}`);
    } else {
      sfx.error();
      if (A && B && e.kind === 'decline') toast(`✕ ${B.name} lehnt das Angebot von ${A.name} ab.`);
    }
  },

  async autoBankrupt(e) {
    const p = G.cur.players[e.pid] || {};
    sfx.error(); banner('Zahlungsunfähig!', 'rgba(143,20,40,.94)', '💀', 1900);
    toast(`${p.name || 'Jemand'} muss ${fmt(e.amount)} zahlen, hätte aber selbst nach Verkauf aller Häuser und Straßen nur ${fmt(e.have)} – automatisch pleite.`, 'err');
    await fx.sleep(900);
  },

  async bankrupt(e) {
    sfx.bankrupt(); board.removeToken(e.pid); G.disp.out[e.pid] = true;
    fx.stamp('PLEITE', '#8f1428'); fx.shake(G.cards[e.pid]?.el); fx.shake($('#stage'), 'shake-all');
    renderPlayers();
    await fx.sleep(1700);
  },

  async win(e) {
    sfx.win(); fx.confettiRain(5000); fx.fireworks(7);
    await fx.sleep(1500);
  },
};

const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

// ───── Würfel ─────
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const ORIENT = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };

// Krone für die Eins des Mogul-Imperial-Würfels
const CROWN = '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".45" stop-color="#f2c230"/><stop offset="1" stop-color="#8a5a00"/></linearGradient></defs><path d="M8 46 4 18l15 12 13-20 13 20 15-12-4 28z" fill="url(#cg)" stroke="#5a3a00" stroke-width="2" stroke-linejoin="round"/><rect x="8" y="46" width="48" height="8" rx="2" fill="url(#cg)" stroke="#5a3a00" stroke-width="2"/><circle cx="32" cy="36" r="4.5" fill="#e0263c" stroke="#5a0010" stroke-width="1.5"/><circle cx="18" cy="40" r="3" fill="#2a7bff" stroke="#00225a" stroke-width="1.2"/><circle cx="46" cy="40" r="3" fill="#2a7bff" stroke="#00225a" stroke-width="1.2"/><circle cx="4" cy="18" r="3" fill="#fff6c4"/><circle cx="32" cy="10" r="3.4" fill="#fff6c4"/><circle cx="60" cy="18" r="3" fill="#fff6c4"/></svg>';
// Ein innerer Kern (etwas kleinerer Würfel) füllt die abgerundeten Kanten, damit der Würfel massiv wirkt
function makeDie(i, n) {
  const faces = [1, 2, 3, 4, 5, 6].map((k) => h('div', { class: `face f${k}` + (k === 1 || k === 4 ? ' r' : '') }, PIPS[k].map((c) => h('b', { style: `grid-area:${Math.ceil(c / 3)}/${((c - 1) % 3) + 1}` })), k === 1 ? h('i', { class: 'emb', html: CROWN }) : null));
  const core = [1, 2, 3, 4, 5, 6].map((k) => h('i', { class: `core c${k}` }));
  const die = h('div', { class: 'die' }, core, faces);
  const shadow = h('div', { class: 'die-shadow' });
  const wrap = h('div', { class: 'die-wrap', style: `--dx:calc(var(--ds) * ${((i - (n - 1) / 2) * 1.3).toFixed(2)});--dy:0px` }, shadow, die);
  return { wrap, die, shadow };
}

async function rollDice(d, extra = false, skin = 'white') {
  const ov = $('#overlay');
  let zone = $('.dice-zone', ov);
  zone?.remove();
  zone = h('div', { class: 'dice-zone dice-' + (skin || 'white') });
  ov.append(zone);
  const ds = $('#board').offsetWidth * 0.105;
  const dice = d.map((v, i) => makeDie(i, d.length));
  dice.forEach((x) => zone.append(x.wrap));
  sfx.dice();
  const dur = 1150 / fx.speed.f;
  const anims = dice.map((x, i) => {
    const [ax, ay] = ORIENT[d[i]];
    const k = () => 360 * (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2));
    const sx = fx.rand(-2.6, 2.6) * ds * (i ? 1 : -1) * 0.6 + (i ? 1.8 : -1.8) * ds, sy = -ds * fx.rand(3.4, 4.6);
    const spin = x.die.animate([
      { transform: `rotateX(${ax + k()}deg) rotateY(${ay + k()}deg) rotateZ(${fx.rand(-90, 90)}deg)` },
      { transform: `rotateX(${ax + 360}deg) rotateY(${ay - 360}deg) rotateZ(${fx.rand(-20, 20)}deg)`, offset: 0.55 },
      { transform: `rotateX(${ax}deg) rotateY(${ay}deg) rotateZ(${fx.rand(-7, 7)}deg)` },
    ], { duration: dur, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' });
    const fall = x.wrap.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(1.9)`, easing: 'cubic-bezier(.55,0,1,.6)' },
      { transform: `translate(${sx * 0.25}px, 0) scale(1)`, offset: 0.36, easing: 'cubic-bezier(0,.5,.4,1)' },
      { transform: `translate(${-sx * 0.05}px, ${-ds * 0.6}px) scale(1.12)`, offset: 0.55, easing: 'cubic-bezier(.55,0,1,.6)' },
      { transform: `translate(0, 0) scale(1)`, offset: 0.7, easing: 'cubic-bezier(0,.5,.4,1)' },
      { transform: `translate(0, ${-ds * 0.15}px) scale(1.03)`, offset: 0.84, easing: 'cubic-bezier(.55,0,1,.6)' },
      { transform: 'translate(0,0) scale(1)' },
    ], { duration: dur, fill: 'forwards' });
    x.shadow.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 0.6, transform: 'scale(1)', offset: 0.36 }, { opacity: 0.3, transform: 'scale(.7)', offset: 0.55 }, { opacity: 0.6, transform: 'scale(1)', offset: 0.7 }, { opacity: 0.6, transform: 'scale(1)' }], { duration: dur, fill: 'forwards' });
    return Promise.all([spin.finished, fall.finished]);
  });
  setTimeout(() => { const r = $('#grid').getBoundingClientRect(); fx.dust(r.left + r.width / 2, r.top + r.height / 2); fx.shake($('#stage'), 'shake-all'); }, dur * 0.36);
  await Promise.all(anims).catch(() => {});
  const sum = d[0] + d[1], dbl = d[0] === d[1];
  const r = $('#grid').getBoundingClientRect();
  if (skin === 'mogul') { // Imperial: goldener Funkenregen beim Aufsetzen
    for (const x of dice) { const b = x.die.getBoundingClientRect(); fx.sparkle(b.left + b.width / 2, b.top + b.height / 2, 8, ['#ffe27a', '#fff6c4', '#e8b923']); }
    zone.classList.add('landed');
  }
  fx.floatText(r.left + r.width / 2, r.top + r.height / 2 - ds * 1.1, extra ? `${sum}× 10` : String(sum), 'big');
  if (dbl && !extra) { fx.sparkle(r.left + r.width / 2, r.top + r.height / 2, 24); banner('PASCH!', 'rgba(150,60,200,.92)', '🎉', 1200); }
  await fx.sleep(dbl ? 650 : 450);
  setTimeout(() => { zone.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }).finished.then(() => zone.remove()).catch(() => {}); }, 900 / fx.speed.f);
}

// ───── Karte ziehen ─────
async function showCard(e) {
  const ov = $('#overlay'), D = DECK[e.deck];
  const deckEl = $(`.deck.${e.deck}`), dr = deckEl.getBoundingClientRect(), or = ov.getBoundingClientRect();
  const dx = dr.left + dr.width / 2 - (or.left + or.width / 2), dy = dr.top + dr.height / 2 - (or.top + or.height / 2);
  const art = D.icon === 'chest' ? CHEST_SVG : qmark('#f07c1a');
  const card = h('div', { class: 'cardfly ' + e.deck + (e.special ? ' special' : ''), style: `--c1:${D.c1};--c2:${D.c2}` },
    h('div', { class: 'in' },
      h('div', { class: 'side back', html: `<div class="cb-frame"><div class="cb-art">${art}</div><span>${D.icon === 'chest' ? 'Gemeinschafts&shy;karte' : 'Ereignis&shy;karte'}</span></div>` }),
      e.special
        ? h('div', { class: 'side front' }, h('div', { class: 'sp-badge' }, '⭐ SONDERKARTE ⭐'), h('div', { class: 'sp-icon' }, e.icon), h('h4', { class: 'sp-title' }, e.title), h('p', {}, e.text.replace(/^[^!]*! /, '')), h('div', { class: 'cf-foot' }, 'MOGUL'))
        : h('div', { class: 'side front' }, h('div', { class: 'cf-head' }, h('i', { html: art }), h('h4', {}, D.icon === 'chest' ? 'Gemeinschaftskarte' : 'Ereigniskarte')), h('p', {}, e.text), h('div', { class: 'cf-foot' }, 'MOGUL'))));
  ov.append(card);
  const inner = card.firstChild;
  sfx.card();
  const T = 650 / fx.speed.f;
  await card.animate([{ transform: `translate(${dx}px,${dy}px) scale(.3) rotate(-24deg)`, opacity: 0.4 }, { transform: 'translate(0,0) scale(1.05) rotate(0)', opacity: 1, offset: 0.8 }, { transform: 'translate(0,0) scale(1) rotate(0)' }], { duration: T, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }).finished.catch(() => {});
  await inner.animate([{ transform: 'rotateY(0deg) scale(1)' }, { transform: 'rotateY(90deg) scale(1.12)', offset: 0.5 }, { transform: 'rotateY(180deg) scale(1)' }], { duration: 650 / fx.speed.f, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => {});
  sfx.pop();
  if (e.special) { const r = card.getBoundingClientRect(); fx.sparkle(r.left + r.width / 2, r.top + r.height / 2, 26, ['#ffd54a', '#c86bff', '#fff']); sfx.kaching(); }
  const hold = Math.max(1700, e.text.length * 42) / fx.speed.f;
  await new Promise((res) => { const t = setTimeout(res, hold); card.addEventListener('click', () => { clearTimeout(t); res(); }, { once: true }); });
  await card.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(0,-60px) scale(.7) rotate(8deg)`, opacity: 0 }], { duration: 380 / fx.speed.f, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
  card.remove();
}

// ═════════════════════════ Dialoge ═════════════════════════

const gName = (g) => GROUPS[g].name;

function openDeed(id) {
  const st = G.cur; if (!st) return;
  const t = TILES[id];
  sfx.tap();
  openModal('deed', (card) => {
    if (t.group && GROUPS[t.group]) {
      card.append(h('div', { class: 'deedwrap', style: 'width:min(300px,100%);font-size:16px' }, deedEl(id, st)));
      const pr = st.props[id], v = viewer();
      if (pr && pr.o !== null && pr.m === false) card.append(h('p', { class: 'sub', style: 'text-align:center;margin-top:12px' }, `Aktuelle Miete: ${fmt(rentFor(st, id, 7))}${t.type === 'util' ? ' (bei 7 gewürfelt)' : ''}`));
      // eigene Straße live versteigern
      const mineHere = pr && pr.o !== null && !G.spectator && (G.session.mode === 'remote' ? pr.o === G.me : !st.players[pr.o].bot);
      if (mineHere) {
        const why = paCanStart(st, pr.o, id);
        card.append(h('div', { class: 'row-actions', style: 'margin-top:10px' }, h('button', { class: 'btn' + (why ? ' dim' : ' gold'), title: why || '', onclick: () => (why ? toast(why, 'err') : openPaStart(id)) }, '🔨 Versteigern')));
      }
    } else {
      const info = {
        go: `Jedes Mal, wenn du über Los kommst oder darauf landest, bekommst du ${fmt(goSalary(st))}.`,
        jail: 'Hier bist du nur zu Besuch – oder du sitzt ein. Raus kommst du mit einem Pasch, 50 \uE000 Kaution oder einer Freikarte.',
        parking: st.opts.jackpot ? `Wer hier landet, bekommt den Topf: Einkommensteuer, Zusatzsteuer, Kautionen und Strafen der anderen. Gerade liegen ${fmt(st.pot)} drin!` : 'Ausruhen. Hier passiert nichts.',
        gotojail: 'Direkt ins Gefängnis – ohne über Los zu gehen.',
        chest: 'Ziehe eine Gemeinschaftskarte.', chance: 'Ziehe eine Ereigniskarte.', tax: `Zahle ${fmt(t.amount)}.`,
      }[t.type];
      card.append(h('h3', {}, t.name), h('p', { class: 'sub' }, info));
    }
  }, { mw: 380 });
}

// ───── Tastatur ─────
export const KEYS = [
  ['Leertaste', 'Würfeln (bzw. Zug beenden)'], ['Enter', 'Bestätigen: Kaufen, Zug beenden, OK im Fenster'], ['Esc', 'Fenster schließen / Menü'],
  ['K', 'Kaufen'], ['V', 'Versteigern'], ['1 – 4', 'Bieten (+10 / +50 / +100 / +200)'], ['P', 'Passen (Versteigerung)'],
  ['B', 'Bauen & Verwalten'], ['H', 'Handeln'], ['G', 'Kaution zahlen (Gefängnis)'], ['F', 'Freikarte benutzen'],
  ['S', 'Spiel-Statistik'], ['C', 'Chat'], ['M', 'Menü'], ['?', 'Diese Übersicht'],
];
function openKeys() {
  openModal('keys', (card) => {
    card.append(h('h3', {}, '⌨️ Tastatur-Steuerung'), h('div', { class: 'keylist' }, KEYS.map(([k, d]) => h('div', { class: 'keyrow' }, h('kbd', {}, k), h('span', {}, d)))));
  }, { mw: 460 });
}
const topModal = () => { const ms = [...document.querySelectorAll('#modals .modal:not(.closing)')]; return ms[ms.length - 1] || null; };
const clickIf = (el) => { if (el && !el.disabled) { el.click(); return true; } return false; };
function onKey(e) {
  if (!$('#game')?.classList.contains('on') || !G.cur || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target, tag = t?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const modal = topModal();
  const done = () => { e.preventDefault(); e.stopPropagation(); };
  // Offenes Fenster: Enter = Hauptknopf, Esc = schließen
  if (modal) {
    if (k === 'Escape') { if (clickIf(modal.querySelector('.icon-btn.x')) || clickIf(modal.querySelector('.row-actions .btn.ghost'))) done(); return; }
    if (k === 'Enter') {
      if (tag === 'BUTTON' && modal.contains(t)) return; // fokussierter Knopf: normaler Klick
      if (clickIf(modal.querySelector('.row-actions .btn.good:not(.dim)') || modal.querySelector('.row-actions .btn.blue:not(.dim)'))) done();
      return;
    }
    if (k === '?' && !isOpen('keys')) { openKeys(); done(); }
    return;
  }
  if (tag === 'BUTTON' && (k === 'Enter' || k === ' ')) t.blur();
  const st = G.cur, v = viewer(), actor = expectedActor(st), mine = v !== null && actor === v;
  const me = v !== null ? st.players[v] : null;
  const run = (fn) => { done(); fn(); };
  const bidBtns = () => [...document.querySelectorAll('#overlay .auction .bids .btn.good')];
  switch (k) {
    case ' ': if (mine && st.phase === 'roll') run(() => act({ type: 'roll' })); else if (mine && st.phase === 'end') run(() => act({ type: 'endTurn' })); return;
    case 'Enter':
      if (st.phase === 'gameover') return run(() => showWin(true));
      if (!mine) return;
      if (st.phase === 'end') return run(() => act({ type: 'endTurn' }));
      if (st.phase === 'roll') return run(() => act({ type: 'roll' }));
      if (st.phase === 'buy') return run(() => clickIf(document.querySelector('#overlay .actions .btn.good')));
      return;
    case 'k': if (mine && st.phase === 'buy') run(() => clickIf(document.querySelector('#overlay .actions .btn.good'))); return;
    case 'v': if (mine && st.phase === 'buy') run(() => act({ type: 'auctionStart' })); return;
    case '1': case '2': case '3': case '4': if (st.phase === 'auction') { const b = bidBtns()[Number(k) - 1]; if (b) run(() => b.click()); } return;
    case 'p': if (st.phase === 'auction' && document.querySelector('#overlay .auction .bids .btn.bad')) run(() => act({ type: 'fold' })); return;
    case 'g': if (mine && st.phase === 'roll' && me.jail > 0) run(() => act({ type: 'jailPay' })); return;
    case 'f': if (mine && st.phase === 'roll' && me.jail > 0 && me.jc.length) run(() => act({ type: 'jailCard' })); return;
    case 'b': if (me && !me.out) run(() => openManage(v)); return;
    case 'h': if (me && !me.out && ['roll', 'end', 'debt'].includes(st.phase) && !st.trade) run(() => openTrade(v)); return;
    case 's': run(() => openStats()); return;
    case 'c': if (toggleChat()) done(); return;
    case 'm': case 'Escape': run(() => openMenu()); return;
    case '?': run(() => openKeys()); return;
    default:
  }
}
addEventListener('keydown', onKey);

function openMenu() {
  unlock(); sfx.tap();
  openModal('menu', (card) => {
    const tog = (icon, label, on, fn) => h('div', { class: 'mrow' }, h('span', { class: 'mi' }, icon), h('span', { class: 'ml' }, label), h('button', { class: 'switch' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(on), 'aria-label': label, onclick: (e) => { sfx.tap(); e.currentTarget.classList.toggle('on', !on); setTimeout(() => fn(!on), 230); } }, h('i')));
    const fast = !!ls.get('mogul.fast');
    card.append(h('h3', {}, '☰ Menü'));
    card.append(h('div', { class: 'msec' }, h('h5', {}, 'Einstellungen'),
      tog('🔊', 'Soundeffekte', isSfx(), (x) => { setSfx(x); renderHud(); openMenu(); }),
      tog('🎵', 'Musik', isMusic(), (x) => { setMusic(x); renderHud(); openMenu(); }),
      h('div', { class: 'mrow' }, h('span', { class: 'mi' }, '⚡'), h('span', { class: 'ml' }, 'Tempo'), h('div', { class: 'seg' },
        h('button', { class: fast ? '' : 'on', onclick: () => { ls.set('mogul.fast', false); fx.speed.f = baseSpeed(); openMenu(); } }, 'Normal'),
        h('button', { class: fast ? 'on' : '', onclick: () => { ls.set('mogul.fast', true); fx.speed.f = baseSpeed(); openMenu(); } }, 'Schnell'))),
      tog('🔍', 'Brett beim Würfeln vergrößern', zoomOn(), (x) => { ls.set('mogul.zoom', x); applyFocus(); openMenu(); }),
      tog('🎲', '3D-Ansicht', G.tilt > 0, (x) => { G.tilt = x ? 11 : 0; ls.set('mogul.tilt', G.tilt); layout(); openMenu(); }),
      tog('🏙️', 'Stadtleben (Autos, Leute, Vögel)', cityOn(), (x) => { ls.set('mogul.city', x); applyCity(); openMenu(); }),
      tog('✨', 'Effekte bei den Figuren', tfxOn(), (x) => { setTfx(x); openMenu(); }),
      tog('❄️', 'Wintermodus', xmasOn(), (x) => { setXmas(x); openMenu(); }),
      tog('🔋', 'Akku sparen', ecoOn(), (x) => { setEco(x); openMenu(); })));
    const game = h('div', { class: 'msec' }, h('h5', {}, 'Spiel'),
      h('div', { class: 'mrow' }, h('span', { class: 'mi' }, '📖'), h('span', { class: 'ml' }, 'Spielregeln'), h('button', { class: 'btn sm ghost', onclick: () => { closeModal('menu'); openRules(); } }, 'Lesen')),
      h('div', { class: 'mrow' }, h('span', { class: 'mi' }, '⌨️'), h('span', { class: 'ml' }, 'Tastatur-Steuerung'), h('button', { class: 'btn sm ghost', onclick: () => { closeModal('menu'); openKeys(); } }, 'Anzeigen')),
      h('div', { class: 'mrow' }, h('span', { class: 'mi' }, '📊'), h('span', { class: 'ml' }, 'Spiel-Statistik'), h('button', { class: 'btn sm ghost', onclick: () => { closeModal('menu'); openStats(); } }, 'Ansehen')),
      h('div', { class: 'mrow' }, h('span', { class: 'mi' }, '💡'), h('span', { class: 'ml' }, 'Verbesserung vorschlagen'), h('button', { class: 'btn sm ghost', onclick: () => { closeModal('menu'); openFeedback('Spiel'); } }, 'Schreiben')));
    const v = viewer();
    if (v !== null) game.append(h('div', { class: 'mrow' }, h('span', { class: 'mi' }, '🏗️'), h('span', { class: 'ml' }, 'Bauen & Hypotheken'), h('button', { class: 'btn sm ghost', onclick: () => { closeModal('menu'); openManage(v); } }, 'Öffnen')));
    if (G.session.mode === 'remote' && G.room) {
      game.append(h('div', { class: 'mrow' }, h('span', { class: 'mi' }, '🔑'), h('span', { class: 'ml' }, 'Raumcode'), h('b', { class: 'rcode' }, G.room.code)));
      if (activeProfile()?.admin) game.append(h('div', { class: 'mrow' }, h('span', { class: 'mi' }, '🛏️'), h('span', { class: 'ml' }, 'Raum wachhalten', h('small', { class: 'keepnote' }, keepText(G.room))), h('button', { class: 'btn sm ghost', onclick: () => { closeModal('menu'); openKeep(G.room); } }, 'Einstellen')));
      if (G.room.host === G.me) {
        for (const s of G.room.seats.map((x, i) => ({ ...x, i })).filter((x) => !x.bot && x.i !== G.me && !x.online && !G.cur.players[x.i].out)) {
          game.append(h('div', { class: 'mrow' }, h('span', { class: 'mi' }, '⚠️'), h('span', { class: 'ml' }, `${s.name} ist offline`), h('button', { class: 'btn sm blue', onclick: async () => { try { await G.session.lobby('botify', { index: s.i }); closeModal('menu'); } catch (e) { toast(e.message, 'err'); } } }, '🤖 übernimmt')));
        }
      }
    }
    card.append(game);
    card.append(h('div', { class: 'row-actions' },
      h('button', { class: 'btn ghost', onclick: () => closeModal('menu') }, 'Weiterspielen'),
      h('button', { class: 'btn bad', onclick: () => { closeModal('menu'); confirmLeave(); } }, G.session.mode === 'remote' ? 'Spiel verlassen' : 'Pausieren & Beenden')));
  }, { mw: 500 });
}

// ───── Raum wachhalten (nur Admins) ─────
const keepClock = (ms) => new Date(ms).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit' });
export function keepText(room) {
  if (room.keep === -1) return 'Bleibt unbegrenzt bestehen';
  if (room.keep > Date.now()) return `Bleibt bestehen bis ${keepClock(room.keep)} Uhr – auch wenn niemand online ist`;
  if (room.keepAuto) return 'Bleibt bestehen, solange ein Admin mitspielt';
  return 'Aus: Raum läuft nach 24 h ohne Aktivität ab';
}
export function openKeep(room = G.room) {
  if (!room) return;
  let time = '22:00';
  const send = async (until) => {
    try { const r = await adminCall({ op: 'roomKeep', code: room.code, until }); room.keep = r.keep; room.keepAuto = r.keepAuto; toast(until ? '🛏️ Raum bleibt wach' : '🛏️ Wachhalten ausgeschaltet'); openKeep(room); }
    catch (e) { toast(e.message || 'Hat nicht geklappt', 'err'); }
  };
  openModal('keep', (card) => {
    card.innerHTML = '';
    card.append(h('h3', {}, '🛏️ Raum wachhalten'),
      h('p', { class: 'sub' }, 'Der Raum bleibt samt Spielstand erhalten, auch wenn keiner mehr online ist – du auch nicht. Sitzt ein Admin im Raum, bleibt er ohnehin bestehen, solange das Spiel läuft.'),
      h('div', { class: 'keepnow' }, keepText(room)),
      h('label', { class: 'sub' }, 'Wachhalten bis (deutsche Uhrzeit)'),
      h('div', { class: 'pa-min' }, h('input', { class: 'nm', type: 'time', value: time, oninput: (e) => { time = e.target.value; } }),
        h('button', { class: 'btn good', onclick: () => (/^\d{1,2}:\d{2}$/.test(time) ? send({ time }) : toast('Bitte eine Uhrzeit wählen.', 'err')) }, '🛏️ Wachhalten')),
      h('div', { class: 'row-actions' },
        h('button', { class: 'btn ghost', onclick: () => send({ forever: true }) }, '♾️ Unbegrenzt'),
        h('button', { class: 'btn ghost', onclick: () => send(null) }, 'Aus'),
        h('button', { class: 'btn', onclick: () => closeModal('keep') }, 'Fertig')));
  }, { mw: 460 });
}

function confirmLeave() {
  if (G.spectator) { const ex = G.exit; ex && ex(); return; }
  openModal('leave', (card) => card.append(
    h('h3', {}, 'Spiel verlassen?'),
    h('p', { class: 'sub' }, G.session.mode === 'remote' ? 'Ein Computerspieler übernimmt deinen Platz. Du kannst später nicht zurückkehren.' : 'Dein Spielstand bleibt gespeichert – du kannst ihn später fortsetzen.'),
    h('div', { class: 'row-actions' },
      h('button', { class: 'btn ghost', onclick: () => closeModal('leave') }, 'Weiterspielen'),
      h('button', { class: 'btn bad', onclick: async () => { closeModal('leave'); if (G.session.mode === 'remote') { G.session.close(); try { await G.session.lobby('leave'); } catch { /* */ } } const ex = G.exit; ex && ex(); } }, 'Verlassen'))), { mw: 460 });
}

function openRules() {
  openModal('rules', (card) => card.append(h('h3', {}, 'Spielregeln'), h('div', { class: 'rules', html: `
    <h4>Ziel</h4><p>Kaufe Straßen, kassiere Miete und treibe die anderen in die Pleite. Wer als Letzter übrig bleibt, gewinnt.</p>
    <h4>Ein Zug</h4><ul><li>Würfeln und ziehen. Bei einem <b>Pasch</b> darfst du nochmal – beim dritten Pasch in Folge geht's ins Gefängnis.</li>
    <li>Über <b>Los</b> gibt es 400 \uE000 (mit der Option „200 klassisch“ wie früher 200 \uE000).</li><li>Unbesetzte Straße: <b>kaufen</b> oder <b>versteigern</b> (alle bieten).</li><li>Fremde Straße: <b>Miete</b> zahlen.</li></ul>
    <h4>Bauen</h4><ul><li>Gehört dir eine ganze Farbgruppe, verdoppelt sich die Miete – und du darfst <b>Häuser</b> bauen (gleichmäßig!). Vier Häuser werden zum <b>Hotel</b>.</li>
    <li>Die Bank hat nur 32 Häuser und 12 Hotels.</li></ul>
    <h4>Geld knapp?</h4><ul><li><b>Hypothek:</b> Verpfände Straßen für die Hälfte des Preises (keine Miete mehr dafür). Auslösen kostet 10 % extra.</li><li>Gebäude kannst du für den halben Preis zurückverkaufen.</li><li>Kannst du nicht zahlen, bist du <b>pleite</b>.</li></ul>
    <h4>Gefängnis</h4><ul><li>Raus mit einem Pasch (3 Versuche), 50 \uE000 Kaution oder einer Freikarte. Mieten kassierst du auch im Gefängnis.</li></ul>
    <h4>Handeln</h4><ul><li>Tausche Straßen, Geld und Freikarten mit Mitspielern. Straßen mit Gebäuden sind vom Handel ausgeschlossen.</li></ul>
    <h4>⭐ Sonderkarten</h4><ul><li>Wenn in der Lobby eingeschaltet, ist etwa jede dritte Gemeinschafts- oder Ereigniskarte eine Sonderkarte: Turbo-Boost (nochmal würfeln), Jackpot-Knacker, Taschendieb, Robin Hood, Platztausch, Mietschutz-Schild 🛡️, Mietverdoppler ⚡, Bauamt-Bonus, Teleporter, Börsencrash und Eiszeit.</li></ul>
    <h4>🔨 Eigene Straße versteigern</h4><ul><li>Tippe auf eine deiner Straßen und wähle <b>Versteigern</b>. Du legst einen <b>Mindestpreis</b> fest.</li><li>Alle anderen (außer deinem Team) können <b>30 Sekunden</b> lang bieten – jedes Gebot muss höher sein. Ein Gebot in den <b>letzten 10 Sekunden</b> verlängert die Auktion um 10 Sekunden.</li><li>Am Ende bekommt der Höchstbietende die Straße, du bekommst das Geld. Wird der Mindestpreis nicht erreicht, bleibt sie bei dir.</li><li>Während der Auktion kann die Straße nicht gehandelt, verpfändet oder bebaut werden. Häuser in der Farbe müssen vorher verkauft sein.</li></ul>
    <h4>⚡ Schnellmodus</h4><ul><li>Eine Partie dauert etwa <b>10–15 Minuten</b>.</li><li>Alle starten mit <b>2 geschenkten Straßen</b>, über Los gibt es <b>doppeltes Los-Geld</b> und alles läuft flotter.</li>
    <li>Oben läuft die Uhr: Nach <b>12 Minuten Spielzeit</b> wird die Runde zu Ende gespielt, dann gewinnt das <b>größte Vermögen</b> (Geld + Straßen + Häuser). Längere Pausen zählen nicht voll mit.</li></ul>
    <h4>👥 Teammodus</h4><ul><li><b>Gewinnen:</b> Ein Team gewinnt, wenn alle Gegner pleite sind – alle aus dem Siegerteam bekommen den Sieg.</li>
    <li><b>Mietfrei:</b> Bei Teamkollegen zahlst du keine Miete.</li>
    <li><b>Straßen gehören dem ganzen Team:</b> Farbgruppen zählen fürs ganze Team zusammen. Jeder im Team darf auf allen Team-Straßen bauen, sie beim Handeln anbieten, Häuser verkaufen und Hypotheken aufnehmen oder auslösen – bezahlt bzw. kassiert wird mit dem eigenen Geld. Die Miete bekommt, wer die Straße gekauft hat.</li>
    <li><b>Gemeinsame Farbgruppen:</b> Gehört eurem Team zusammen eine ganze Farbgruppe, gibt es doppelte Miete und ihr dürft bauen. Bahnhöfe und Werke zählen auch zusammen.</li>
    <li><b>Teamhilfe:</b> Schicke Teamkollegen jederzeit Geld (auf ihren Namen tippen → „Geld schicken“).</li>
    <li><b>Team-Erbe:</b> Geht jemand bei der Bank pleite, bleiben die Straßen im Team.</li>
    <li><b>Faire Teams:</b> Kleinere Teams bekommen mehr Startgeld – jedes Team startet mit gleich viel Geld.</li>
    <li>Karten wie „Geburtstag“ oder „Zahle jedem Spieler“ gelten nur für die Gegner.</li></ul>` })), { mw: 560 });
}

// ───── Bauen & Verwalten ─────
async function actMany(list, by) {
  if (G.lock) return;
  unlock(); sfx.tap();
  G.lock = true;
  try {
    for (const a of list) {
      const r = await G.session.send({ ...a, by: G.session.mode === 'local' ? by : undefined });
      if (r.error) { toast(r.error, 'err'); sfx.error(); break; }
    }
  } finally { G.lock = false; }
}

function openManage(v) {
  if (v === null || v === undefined) return;
  unlock(); sfx.tap();
  openModal('manage', (card) => {
    const st = G.cur;
    if (!st) return;
    const me = st.players[v], sup = houseSupply(st), free = st.opts?.freeBuild !== false;
    const debt = st.phase === 'debt' && st.debt.pid === v;
    card.append(h('div', { class: 'mg-head' },
      h('div', { class: 'mg-title' }, h('h3', {}, '🏗️ Bauen & Verwalten'), h('p', { class: 'sub' }, free ? (teamsOn(st) ? 'Freies Bauen auf allen Straßen deines Teams, jederzeit und so viel du willst (bis zum Hotel).' : 'Freies Bauen: auf jeder eigenen Straße, jederzeit und so viel du willst (bis zum Hotel).') : 'Gehört dir eine ganze Farbgruppe, kannst du gleichmäßig Häuser bauen.')),
      h('div', { class: 'mg-stats' },
        h('div', { class: 'mg-box cash' }, h('small', {}, 'Bargeld'), h('b', {}, fmt(me.cash))),
        free ? h('div', { class: 'mg-box' }, h('small', {}, 'Häuser'), h('span', { class: 'sup' }, miniHouse('on'), h('b', {}, '∞'), miniHotel('on'), h('b', {}, '∞')))
          : h('div', { class: 'mg-box' }, h('small', {}, 'Bank hat noch'), h('span', { class: 'sup' }, miniHouse('on'), h('b', {}, sup.houses), miniHotel('on'), h('b', {}, sup.hotels))))));
    if (debt) card.append(h('div', { class: 'mg-alert' }, h('b', {}, `💸 Du schuldest ${fmt(st.debt.amount)}`), ` – es fehlen noch ${fmt(Math.max(0, st.debt.amount - me.cash))}. Verkaufe Häuser oder nimm Hypotheken auf.`));
    const ours = (id) => allied(st, st.props[id].o, v), team = teamsOn(st);
    const groups = GROUP_ORDER.filter((g) => GROUP_TILES[g].some(ours));
    if (!groups.length) { card.append(h('div', { class: 'empty' }, h('div', { style: 'font-size:46px' }, '🏚️'), team ? 'Deinem Team gehört noch keine Straße.' : 'Dir gehört noch keine Straße.', h('br'), h('small', {}, 'Kaufe Straßen, wenn du darauf landest – oder ersteigere sie.'))); return; }
    // Bebaubare Gruppen zuerst
    const mono = (g) => g !== 'rail' && g !== 'util' && ownsAll(st, v, g);
    groups.sort((a, b) => (mono(b) - mono(a)) || GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b));
    const why = (reason) => reason ? () => { toast(reason, 'err'); sfx.error(); } : null;
    for (const g of groups) {
      const G2 = GROUPS[g], ids = GROUP_TILES[g], mine = ids.filter(ours), isMono = mono(g), canB = isMono || (free && g !== 'rail' && g !== 'util');
      const box = h('div', { class: 'mg-grp' + (isMono ? ' mono' : ''), style: `--g:${G2.color}` });
      const missing = ids.filter((id) => !ours(id));
      const headInfo = g === 'rail' ? `${mine.length} von 4 Bahnhöfen` : g === 'util' ? `${mine.length} von 2 Werken` : isMono ? '⭐ Ganze Farbgruppe – doppelte Miete' : `${mine.length} von ${ids.length} – es fehlt: ${missing.map((id) => TILES[id].name).join(', ')}`;
      const head = h('div', { class: 'mg-gh' }, h('b', {}, gName(g)), h('span', {}, headInfo), TILES[ids[0]].house ? h('em', {}, `Haus ${fmt(TILES[ids[0]].house)}`) : null);
      box.append(head);
      if (canB && free) {
        const up = mine.filter((id) => st.props[id].h < 5 && !st.props[id].m), down = mine.filter((id) => st.props[id].h > 0);
        const costUp = up.length * TILES[ids[0]].house;
        const upWhy = debt ? 'Erst die Schulden begleichen.' : !up.length ? (mine.some((id) => st.props[id].m) ? 'Erst die Hypothek auslösen.' : 'Alles ist mit Hotels bebaut.') : me.cash < costUp ? `Dafür brauchst du ${fmt(costUp)}.` : null;
        if (mine.length > 1) box.append(h('div', { class: 'mg-quick' },
          h('button', { class: 'btn sm good' + (upWhy ? ' dim' : ''), onclick: () => { if (upWhy) return why(upWhy)(); actMany(up.map((id) => ({ type: 'build', tile: id })), v); } }, miniHouse('on'), `Überall +1 · ${fmt(costUp)}`),
          h('button', { class: 'btn sm ghost' + (!down.length ? ' dim' : ''), onclick: () => { if (!down.length) return why('Hier steht noch nichts.')(); actMany(down.map((id) => ({ type: 'sell', tile: id })), v); } }, `Überall −1 · +${fmt(down.length * TILES[ids[0]].house / 2)}`)));
      } else if (isMono) {
        const lv = mine.map((id) => st.props[id].h), anyM = mine.some((id) => st.props[id].m);
        const up = [...mine].sort((a, b) => st.props[a].h - st.props[b].h).filter((id) => st.props[id].h < 5);
        const down = [...mine].sort((a, b) => st.props[b].h - st.props[a].h).filter((id) => st.props[id].h > 0);
        const costUp = up.length * TILES[ids[0]].house;
        const evenUp = up.length && Math.max(...lv) === Math.min(...lv);
        const evenDown = down.length && Math.max(...lv) === Math.min(...lv);
        const short = lv[0] === 4 ? (sup.hotels < up.length ? 'Die Bank hat nicht genug Hotels.' : null) : (sup.houses < up.length ? 'Die Bank hat nicht genug Häuser.' : null);
        const upWhy = debt ? 'Erst die Schulden begleichen.' : anyM ? 'Erst alle Hypotheken der Gruppe auslösen.' : !up.length ? 'Alles ist mit Hotels bebaut.' : short || (me.cash < costUp ? `Dafür brauchst du ${fmt(costUp)}.` : null);
        box.append(h('div', { class: 'mg-quick' },
          h('button', { class: 'btn sm good' + (upWhy || !evenUp ? ' dim' : ''), onclick: () => { if (upWhy) return why(upWhy)(); if (!evenUp) return why('Baue einzeln – die Straßen sind ungleich bebaut.')(); actMany(up.map((id) => ({ type: 'build', tile: id })), v); } },
            lv[0] === 4 ? miniHotel('on') : miniHouse('on'), `Überall +1 · ${fmt(costUp)}`),
          h('button', { class: 'btn sm ghost' + (!down.length || !evenDown ? ' dim' : ''), onclick: () => { if (!down.length) return why('Hier steht noch nichts.')(); if (!evenDown) return why('Verkaufe einzeln – die Straßen sind ungleich bebaut.')(); actMany(down.map((id) => ({ type: 'sell', tile: id })), v); } },
            `Überall −1 · +${fmt(down.length * TILES[ids[0]].house / 2)}`)));
      }
      for (const id of mine) {
        const t = TILES[id], pr = st.props[id];
        const rentNow = pr.m ? 0 : rentFor(st, id, 7);
        const info = h('div', { class: 'mg-pi' }, h('b', {}, t.name, team && pr.o !== v ? h('span', { class: 'mg-mate', style: `--pc:${st.players[pr.o].color}` }, ` · ${st.players[pr.o].name}`) : null),
          h('small', {}, pr.m ? `verpfändet · keine Miete` : `Miete ${fmt(rentNow)}${t.type === 'util' ? ' (bei 7)' : ''}`,
            canB && pr.h < 5 && !pr.m ? h('span', { class: 'next' }, ` → ${fmt(t.rent[pr.h + 1])}`) : null));
        const row = h('div', { class: 'mg-row' + (pr.m ? ' m' : '') }, h('i', { class: 'sw' }), info);
        if (t.type === 'prop') row.append(buildSlots(pr.h));
        if (canB) {
          const sellWhy = canSell(st, v, id), buildWhy = debt ? 'Erst die Schulden begleichen.' : canBuild(st, v, id);
          row.append(h('div', { class: 'stepper2' },
            h('button', { class: 'minus' + (sellWhy ? ' dim' : ''), onclick: () => sellWhy ? why(sellWhy)() : actMany([{ type: 'sell', tile: id }], v) }, '−', h('small', {}, `+${t.house / 2}`)),
            h('button', { class: 'plus' + (buildWhy ? ' dim' : ''), onclick: () => buildWhy ? why(buildWhy)() : actMany([{ type: 'build', tile: id }], v) }, pr.h === 4 ? '🏨' : '+', h('small', {}, `−${t.house}`))));
        }
        const mWhy = pr.m ? (debt ? 'Erst die Schulden begleichen.' : canUnmortgage(st, v, id)) : canMortgage(st, v, id);
        row.append(h('button', { class: 'mg-mort' + (pr.m ? ' on' : '') + (mWhy ? ' dim' : ''), onclick: () => mWhy ? why(mWhy)() : actMany([{ type: pr.m ? 'unmortgage' : 'mortgage', tile: id }], v) },
          h('span', {}, pr.m ? '🔓 Auslösen' : '🔒 Hypothek'), h('small', {}, pr.m ? `−${fmt(unmortgageCost(t))}` : `+${fmt(t.price / 2)}`)));
        box.append(row);
      }
      card.append(box);
    }
  }, { mw: 760 });
}

// ───── Handeln ─────
// Wert einer Seite (Kaufpreis der Straßen, belastete halb) – für die Waage
const sideValue = (st, side) => (side.cash || 0) + [...side.props].reduce((a, id) => a + (st.props[id]?.m ? Math.floor(TILES[id].price / 2) : TILES[id].price), 0) + (side.jc || 0) * 50;
const newDraft = (from, to) => ({ from, to, give: { cash: 0, props: new Set(), jc: 0 }, get: { cash: 0, props: new Set(), jc: 0 } });

// Kleine Besitzkarte (wie eine Urkunde): Farbband, Name, Preis
function deedChip(st, id, { sel = false, na = false, onclick = null } = {}) {
  const t = TILES[id], g = GROUPS[t.group], m = st.props[id]?.m;
  const icon = t.group === 'rail' ? '🚂' : t.group === 'util' ? (t.icon || '💡') : '';
  return h(onclick ? 'button' : 'div', { class: 'tdeed' + (sel ? ' sel' : '') + (na ? ' na' : '') + (m ? ' mort' : ''), style: `--g:${g.color}`, onclick },
    h('i', { class: 'band' }, icon),
    h('b', {}, t.name),
    h('small', {}, m ? '🔒 belastet' : fmt(t.price)),
    sel ? h('em', { class: 'check' }, '✓') : null,
    na ? h('em', { class: 'lock' }, '🏠') : null);
}

function tradeSummary(st, give, get) {
  const a = sideValue(st, give), b = sideValue(st, get), tot = a + b || 1;
  const pct = Math.round((b / tot) * 100);
  const verdict = !a && !b ? 'Noch leer' : Math.abs(a - b) <= Math.max(30, tot * 0.08) ? '⚖️ Ausgeglichen' : b > a ? '👍 Gut für dich' : '👎 Gut für den anderen';
  return h('div', { class: 'tscale' },
    h('div', { class: 'tsl' }, h('small', {}, 'Du gibst'), h('b', {}, fmt(a))),
    h('div', { class: 'tsbar' + (!a && !b ? ' empty' : '') }, h('i', { style: `width:${100 - pct}%` }), h('span', {}, verdict)),
    h('div', { class: 'tsr' }, h('small', {}, 'Du bekommst'), h('b', {}, fmt(b))));
}

function openTrade(v, preselect = null) {
  if (v === null || v === undefined) return;
  unlock(); sfx.tap();
  const st0 = G.cur;
  if (st0.trade && !(G.tradeDraft?.counter && st0.trade.to === v)) { toast(st0.trade.from === v ? 'Dein Angebot ist noch offen – zieh es zurück oder warte auf die Antwort.' : 'Es ist gerade schon ein Handelsangebot offen.', 'err'); return; }
  const others = st0.players.filter((p) => !p.out && p.id !== v);
  if (!others.length) return;
  if (!G.tradeDraft || G.tradeDraft.from !== v || (preselect !== null && G.tradeDraft.to !== preselect)) G.tradeDraft = newDraft(v, preselect ?? others[0].id);
  if (G.tradeDraft.counter && !(st0.trade && st0.trade.to === v && st0.trade.from === G.tradeDraft.to)) G.tradeDraft = newDraft(v, G.tradeDraft.to);
  openModal('trade', (card) => {
    const st = G.cur, T = G.tradeDraft, me = st.players[v], other = st.players[T.to];
    card.classList.add('trade-card');
    card.append(h('h3', {}, T.counter ? `↔ Gegenangebot an ${other.name}` : '🤝 Handeln'));
    // Partner wählen (beim Gegenangebot fest)
    if (!T.counter) card.append(h('div', { class: 'tpartners' }, h('small', {}, 'Mit wem?'), others.map((p) => h('button', { class: 'tpartner' + (p.id === T.to ? ' sel' : ''), style: `--c:${p.color}`, onclick: () => { if (p.id === T.to) return; G.tradeDraft = newDraft(v, p.id); sfx.tap(); refreshModals(); } },
      tokBadge(p.token, p.color, { avatar: p.avatar && !p.bot ? p.avatar : null }), h('span', {}, h('b', {}, p.name), h('small', {}, fmt(p.cash)))))));

    const col = (who, side, kind, maxCash) => {
      const c = h('div', { class: 'tside ' + kind },
        h('div', { class: 'thead' }, tokBadge(who.token, who.color), h('div', {}, h('b', {}, kind === 'give' ? 'Du gibst' : `Du bekommst`), h('small', {}, kind === 'give' ? 'von deinem Besitz' : `von ${who.name}`))));
      // Geld
      const set = (n) => { side.cash = Math.max(0, Math.min(maxCash, n)); sfx.tap(); refreshModals(); };
      c.append(h('div', { class: 'tmoney' },
        h('div', { class: 'tml' }, '💶 Geld', h('small', {}, `max. ${fmt(maxCash)}`)),
        h('div', { class: 'tstep' },
          h('button', { onclick: () => set(side.cash - 100) }, '−100'), h('button', { onclick: () => set(side.cash - 10) }, '−10'),
          h('b', { class: side.cash ? 'on' : '' }, fmt(side.cash)),
          h('button', { onclick: () => set(side.cash + 10) }, '+10'), h('button', { onclick: () => set(side.cash + 100) }, '+100'))));
      // Freikarten
      if (who.jc.length) c.append(h('div', { class: 'tmoney' }, h('div', { class: 'tml' }, '🃏 Gefängnis-Freikarte'),
        h('div', { class: 'tstep' }, h('button', { onclick: () => { side.jc = Math.max(0, side.jc - 1); refreshModals(); } }, '−'), h('b', { class: side.jc ? 'on' : '' }, `${side.jc} von ${who.jc.length}`), h('button', { onclick: () => { side.jc = Math.min(who.jc.length, side.jc + 1); refreshModals(); } }, '+'))));
      // Straßen nach Farbgruppen
      const ids = teamsOn(st) ? OWNABLE.filter((id) => allied(st, st.props[id].o, who.id)) : ownedBy(st, who.id);
      const wrap = h('div', { class: 'tdeeds' });
      if (!ids.length) wrap.append(h('div', { class: 'tnone' }, 'Keine Straßen'));
      for (const id of ids) {
        const ok = tradable(st, who.id, id), sel = side.props.has(id);
        wrap.append(deedChip(st, id, { sel, na: !ok, onclick: () => { if (!ok) { toast('Auf dieser Farbgruppe stehen Häuser – erst verkaufen.', 'err'); sfx.error(); return; } sel ? side.props.delete(id) : side.props.add(id); sfx.tap(); refreshModals(); } }));
      }
      c.append(h('div', { class: 'tml' }, '🏘 Straßen', h('small', {}, ids.length ? 'antippen zum Auswählen' : '')), wrap);
      return c;
    };
    card.append(h('div', { class: 'tboard' }, col(me, T.give, 'give', me.cash), h('div', { class: 'tswap' }, '⇄'), col(other, T.get, 'get', other.cash)));
    card.append(tradeSummary(st, T.give, T.get));
    const empty = !T.give.cash && !T.give.props.size && !T.give.jc && !T.get.cash && !T.get.props.size && !T.get.jc;
    card.append(h('div', { class: 'row-actions' },
      h('button', { class: 'btn ghost', onclick: () => { const c = T.counter; G.tradeDraft = null; closeModal('trade'); if (c && G.cur?.trade?.to === v) openTradeIn(); } }, T.counter ? 'Zurück zum Angebot' : 'Abbrechen'),
      h('button', { class: 'btn good' + (empty ? ' dim' : ''), onclick: async () => {
        if (empty) { toast('Wähle mindestens etwas zum Tauschen aus.', 'err'); return; }
        const conv = (x) => ({ cash: x.cash, props: [...x.props], jc: x.jc });
        const give = conv(T.give), get = conv(T.get), to = T.to, counter = T.counter;
        G.tradeDraft = null; closeModal('trade');
        await act({ type: counter ? 'tradeCounter' : 'tradePropose', to, give, get, by: v });
      } }, T.counter ? `📨 Gegenangebot senden` : `📨 Angebot an ${other.name} senden`)));
  }, { mw: 860, onClose: () => {} });
}

// Inhalt einer Angebotsseite (nur ansehen)
function sideView(st, side) {
  const out = h('div', { class: 'tdeeds' });
  if (side.cash) out.append(h('div', { class: 'tcash' }, '💶', h('b', {}, fmt(side.cash))));
  if (side.jc) out.append(h('div', { class: 'tcash' }, '🃏', h('b', {}, `${side.jc}× Freikarte`)));
  for (const id of side.props) out.append(deedChip(st, id));
  if (!out.children.length) out.append(h('div', { class: 'tnone' }, 'nichts'));
  return out;
}

const sideText = (sd) => { const p = []; if (sd.cash) p.push(fmt(sd.cash)); for (const id of sd.props) p.push(TILES[id].name); if (sd.jc) p.push(`${sd.jc}× Freikarte`); return p.length ? p.join(', ') : 'nichts'; };

// Große Anzeige für alle am Tisch: wer gibt wem was
function tradePanels(st, tr, done) {
  const A = st.players[tr.from], B = st.players[tr.to];
  const side = (P, Q, sd) => h('div', { class: 'tdside', style: `--c:${P.color}` },
    h('div', { class: 'tdwho' }, tokBadge(P.token, P.color, { avatar: P.avatar && !P.bot ? P.avatar : null }), h('div', {}, h('b', {}, P.name), h('small', {}, done ? `gab an ${Q.name}` : `gibt an ${Q.name}`))),
    sideView(st, sd));
  return h('div', { class: 'tdgrid' }, side(A, B, tr.give), h('div', { class: 'tdarrow' }, '⇄'), side(B, A, tr.get));
}
function showTradeDone(st, tr) {
  const ov = $('#overlay'); if (!ov) return;
  ov.querySelector('.tradedone')?.remove();
  const A = st.players[tr.from], B = st.players[tr.to];
  const el = h('div', { class: 'tradedone', onclick: () => close() },
    h('div', { class: 'tdhead' }, h('span', {}, '🤝'), h('b', {}, 'Handel abgeschlossen!'), h('small', {}, `${A.name} ⇄ ${B.name}`)),
    tradePanels(st, tr, true),
    h('small', { class: 'tdhint' }, 'Tippen zum Schließen'));
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 350); };
  ov.append(el);
  setTimeout(close, 6500 / fx.speed.f);
  G.lastTrade = { tr, at: Date.now() };
}
// Zuschauer können ein laufendes Angebot ansehen
function openTradeView() {
  openModal('tradeView', (card) => {
    const st = G.cur, t = st?.trade;
    if (!t) { card.append(h('h3', {}, 'Kein Angebot mehr offen.')); return; }
    const A = st.players[t.from], B = st.players[t.to];
    card.append(h('h3', {}, `🤝 ${A.name} bietet ${B.name} an:`), tradePanels(st, t, false),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('tradeView') }, 'Schließen')));
  }, { mw: 820 });
}

function openTradeIn() {
  openModal('tradeIn', (card) => {
    const st = G.cur, t = st.trade; if (!t) return;
    const A = st.players[t.from], B = st.players[t.to];
    card.classList.add('trade-card');
    const view = { cash: t.give.cash, props: new Set(t.give.props), jc: t.give.jc }, view2 = { cash: t.get.cash, props: new Set(t.get.props), jc: t.get.jc };
    card.append(h('div', { class: 'tin-head' }, tokBadge(A.token, A.color, { cls: 'big', avatar: A.avatar && !A.bot ? A.avatar : null }),
      h('div', {}, h('h3', {}, t.counter ? `${A.name} macht ein Gegenangebot` : `${A.name} möchte handeln`), h('p', { class: 'sub' }, G.session.mode === 'local' ? `📱 Gerät an ${B.name} weitergeben.` : 'Schau dir das Angebot an.'))),
      h('div', { class: 'tboard' },
        h('div', { class: 'tside get' }, h('div', { class: 'thead' }, tokBadge(A.token, A.color), h('div', {}, h('b', {}, 'Du bekommst'), h('small', {}, `von ${A.name}`))), sideView(st, view)),
        h('div', { class: 'tswap' }, '⇄'),
        h('div', { class: 'tside give' }, h('div', { class: 'thead' }, tokBadge(B.token, B.color), h('div', {}, h('b', {}, 'Du gibst'), h('small', {}, 'von deinem Besitz'))), sideView(st, view2))),
      tradeSummary(st, view2, view),
      h('div', { class: 'row-actions' },
        h('button', { class: 'btn bad', onclick: () => act({ type: 'tradeDecline', by: t.to }) }, '✕ Ablehnen'),
        h('button', { class: 'btn blue', onclick: () => openCounter() }, '↔ Gegenangebot'),
        h('button', { class: 'btn good', onclick: () => act({ type: 'tradeAccept', by: t.to }) }, '✓ Annehmen')));
    if (G.session.mode !== 'local') card.append(h('button', { class: 'btn ghost sm', style: 'margin:8px auto 0;display:block', onclick: () => closeModal('tradeIn') }, 'Später – erst weiterspielen'));
  }, { dismiss: G.session.mode !== 'local', mw: 860 });
}

// Gegenangebot: Handelsfenster mit dem umgedrehten Angebot öffnen und anpassen
function openCounter() {
  const st = G.cur, t = st?.trade; if (!t) return;
  const v = t.to;
  G.tradeDraft = { from: v, to: t.from, counter: true,
    give: { cash: t.get.cash, props: new Set(t.get.props), jc: t.get.jc },
    get: { cash: t.give.cash, props: new Set(t.give.props), jc: t.give.jc } };
  closeModal('tradeIn');
  openTrade(v, t.from);
}

function openPlayer(pid) {
  const st = G.cur; if (!st) return;
  sfx.tap();
  openModal('player', (card) => {
    const p = st.players[pid], v = viewer(), s = p.st || {};
    const seat = G.room?.seats?.[pid];
    card.append(h('div', { class: 'pl-head' }, tokBadge(p.token, p.color, { cls: 'big', avatar: p.avatar && !p.bot ? p.avatar : null }),
      h('div', {}, h('h3', { style: 'margin:0' }, p.name + (p.bot ? ' 🤖' : ''), p.admin ? h('span', { class: 'admintag' }, '🛠 Admin') : null),
        h('div', { class: 'sub', style: 'margin:0' }, p.out ? '💀 ausgeschieden' : `${p.jail ? '🔒 im Gefängnis · ' : ''}${p.lvl ? `Level ${p.lvl} · ${titleOf(p.lvl)}` : p.bot ? 'Computergegner' : 'Gast'}`),
        h('div', { class: 'sub', style: 'margin:2px 0 0' }, h('span', { class: 'pdice dice-' + (p.dice || 'white') }, h('div', { class: 'face' }, [1, 5, 9].map((c) => h('b', { style: `grid-area:${Math.ceil(c / 3)}/${((c - 1) % 3) + 1}` })))), ` ${(DICE.find((d) => d.id === (p.dice || 'white')) || DICE[0]).name}-Würfel`))));
    const chip = (ic, label, val) => h('div', { class: 'stat' }, h('i', {}, ic), h('b', {}, val), h('small', {}, label));
    if (teamsOn(st)) {
      const T = TEAMS[p.team], m = st.players.filter((q) => q.team === p.team);
      card.append(h('div', { class: 'teamline', style: `--tc:${T.color}` }, h('b', {}, `${T.emoji} ${T.name}`), h('span', {}, m.map((q) => q.name + (q.out ? ' 💀' : '')).join(' & ')), h('small', {}, `Teamvermögen ${fmt(teamWorth(st, p.team))}`)));
    }
    const own = ownedBy(st, pid), hs = own.reduce((a, id) => a + (st.props[id].h < 5 ? st.props[id].h : 0), 0), ht = own.filter((id) => st.props[id].h === 5).length;
    card.append(h('div', { class: 'stats' },
      chip('💶', 'Bargeld', fmt(p.cash)), chip('🏦', 'Vermögen', fmt(p.out ? 0 : netWorth(st, pid))), chip('🏘️', 'Straßen', own.length),
      chip('🏠', 'Häuser / Hotels', `${hs} / ${ht}`), chip('💰', 'Miete kassiert', fmt(s.rentIn || 0)), chip('🃏', 'Freikarten', p.jc.length)));
    let any = false;
    for (const g of GROUP_ORDER) {
      const ids = GROUP_TILES[g].filter((id) => st.props[id].o === pid);
      if (!ids.length) continue; any = true;
      card.append(h('div', { class: 'grp', style: `--g:${GROUPS[g].color}` }, h('h4', {}, gName(g)), h('div', { class: 'pchips' }, ids.map((id) => h('button', { class: 'pchip', style: `--g:${GROUPS[g].color}`, onclick: () => { closeModal('player'); openDeed(id); } }, TILES[id].name + (st.props[id].m ? ' 🔒' : '') + (st.props[id].h ? (st.props[id].h === 5 ? ' 🏨' : ' ' + '🏠'.repeat(st.props[id].h)) : ''))))));
    }
    if (!any) card.append(h('div', { class: 'empty' }, 'Noch keine Straßen.'));
    const actions = h('div', { class: 'row-actions' });
    if (v !== null && v !== pid && !p.out && !st.trade && ['roll', 'end', 'debt'].includes(st.phase)) actions.append(h('button', { class: 'btn blue', onclick: () => { closeModal('player'); openTrade(v, pid); } }, '🤝 Handel anbieten'));
    if (v !== null && !p.out && !st.players[v].out && mates(st, v, pid) && !st.trade && st.phase !== 'auction') actions.append(h('button', { class: 'btn good', onclick: () => { closeModal('player'); openGift(v, pid); } }, '💸 Geld schicken'));
    if (G.social && seat?.pcode && !seat.bot && pid !== G.me && !G.social.isFriend(seat.pcode)) actions.append(h('button', { class: 'btn ghost', onclick: async () => { await G.social.addFriend(seat); refreshModals(); } }, '➕ Als Freund hinzufügen'));
    if (actions.children.length) card.append(actions);
  }, { mw: 600 });
}

// ───── Teamhilfe: Geld an Teamkollegen schicken ─────
function openGift(v, to) {
  const st = G.cur; if (!st) return;
  sfx.tap();
  let amt = 0;
  openModal('gift', (card) => {
    card.innerHTML = '';
    const me = G.cur.players[v], q = G.cur.players[to], T = TEAMS[q.team];
    const need = G.cur.phase === 'debt' && G.cur.debt?.pid === to ? Math.max(0, G.cur.debt.amount - q.cash) : 0;
    const out = h('b', { class: 'gift-amt' }, fmt(amt));
    const set = (n) => { amt = Math.max(0, Math.min(me.cash, n)); out.textContent = fmt(amt); };
    card.append(h('h3', {}, `💸 Geld an ${q.name}`),
      h('p', { class: 'sub' }, `${T.emoji} Teamhilfe – geschenkt, kein Handel. Du hast ${fmt(me.cash)}, ${q.name} hat ${fmt(q.cash)}.`),
      need ? h('div', { class: 'msg alert', style: 'margin-bottom:10px' }, `${q.name} fehlen gerade ${fmt(need)}!`) : null,
      h('div', { class: 'gift-box' }, out),
      h('div', { class: 'row', style: 'flex-wrap:wrap;justify-content:center' },
        [50, 100, 200, 500].map((n) => h('button', { class: 'btn ghost sm', onclick: () => set(amt + n) }, `+${n}`)),
        need ? h('button', { class: 'btn blue sm', onclick: () => set(need) }, `Genau ${fmt(need)}`) : null,
        h('button', { class: 'btn ghost sm', onclick: () => set(0) }, '↺')),
      h('div', { class: 'row-actions' },
        h('button', { class: 'btn ghost', onclick: () => closeModal('gift') }, 'Abbrechen'),
        h('button', { class: 'btn good', onclick: () => { if (!amt) { toast('Wähle erst einen Betrag.', 'err'); return; } closeModal('gift'); act({ type: 'gift', to, amount: amt, by: v }); } }, '💸 Schicken')));
  }, { mw: 460 });
}

// ───── Spiel-Statistik ─────
// Auszeichnungen: wer war in welcher Disziplin am besten?
function awards(st) {
  const P = st.players, S = (p) => p.st || {};
  const best = (fn, min = 1) => { let b = null, bv = min - 1; for (const p of P) { const v = fn(p); if (v > bv) { bv = v; b = p; } } return b && bv >= min ? [b, bv] : null; };
  const list = [
    ['🏨', 'Mietkönig', (p) => S(p).rentIn || 0, (v) => `${fmt(v)} Miete kassiert`],
    ['🏗️', 'Baulöwe', (p) => (S(p).houses || 0) + (S(p).hotels || 0) * 5, (v, p) => `${S(p).houses || 0} Häuser, ${S(p).hotels || 0} Hotels gebaut`],
    ['🗺️', 'Großgrundbesitzer', (p) => S(p).bought || 0, (v) => `${v} Straßen gekauft`],
    ['💥', 'Teuerste Miete', (p) => S(p).rentMax || 0, (v) => `${fmt(v)} auf einen Schlag`],
    ['🎲', 'Pasch-Profi', (p) => S(p).doubles || 0, (v) => `${v} Pasche`],
    ['🤝', 'Händler', (p) => S(p).trades || 0, (v) => `${v} Handel`],
    ['💸', 'Pechvogel', (p) => S(p).rentOut || 0, (v) => `${fmt(v)} Miete gezahlt`],
    ['🔒', 'Knastbruder', (p) => S(p).jail || 0, (v) => `${v}× im Gefängnis`],
    ['🍀', 'Jackpot-Jäger', (p) => S(p).jackpot || 0, (v) => `${fmt(v)} aus Frei Parken`],
    ['🤑', 'Dagobert', (p) => S(p).maxCash || 0, (v) => `bis zu ${fmt(v)} Bargeld`],
  ];
  return list.map(([icon, title, fn, txt]) => { const r = best(fn); return r && { icon, title, name: r[0].name, text: txt(r[1], r[0]) }; }).filter(Boolean);
}

// Vermögenskurve als SVG
function worthChart(st) {
  const hist = [st.players.map(() => st.opts.cash || 1500), ...(st.hist || [])];
  if (st.phase !== 'gameover') hist.push(st.players.map((p) => (p.out ? 0 : netWorth(st, p.id))));
  const W = 560, H = 220, pad = 34, n = hist.length;
  const max = Math.max(1, ...hist.flat());
  const x = (i) => pad + (n > 1 ? (i / (n - 1)) * (W - pad - 10) : 0), y = (v) => H - 22 - (v / max) * (H - 40);
  const ns = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'wchart' });
  for (let k = 0; k <= 4; k++) { const v = (max * k) / 4, yy = y(v); svg.append(el('line', { x1: pad, x2: W - 10, y1: yy, y2: yy, class: 'grid' })); const t = el('text', { x: pad - 4, y: yy + 4, class: 'lab', 'text-anchor': 'end' }); t.textContent = v >= 1000 ? Math.round(v / 1000) + 'k' : Math.round(v); svg.append(t); }
  const tl = el('text', { x: W - 10, y: H - 4, class: 'lab', 'text-anchor': 'end' }); tl.textContent = `${n - 1} Runden`; svg.append(tl);
  st.players.forEach((p, i) => {
    const d = hist.map((row, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(row[i] || 0).toFixed(1)}`).join(' ');
    svg.append(el('path', { d, fill: 'none', stroke: p.color, 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: p.out ? 0.45 : 1 }));
    const last = hist[n - 1][i] || 0; svg.append(el('circle', { cx: x(n - 1), cy: y(last), r: 4.5, fill: p.color }));
  });
  return svg;
}

function openStats() {
  const st = G.cur; if (!st) return;
  sfx.tap();
  openModal('gstats', (card) => {
    card.innerHTML = '';
    const order = ranking(st);
    card.append(h('h3', {}, '📊 Spiel-Statistik'), h('p', { class: 'sub', style: 'margin-top:-4px' }, `${st.phase === 'gameover' ? 'Endstand nach' : 'Stand in'} Runde ${st.opts.rounds ? Math.min(st.round, st.opts.rounds) : st.round} · ${st.players.length} Spieler`));
    card.append(h('div', { class: 'chart-box' }, h('b', {}, '📈 Vermögen im Verlauf'), worthChart(st),
      h('div', { class: 'legend' }, st.players.map((p) => h('span', {}, h('i', { style: `background:${p.color}` }), p.name)))));
    const rows = [
      ['💰', 'Vermögen', (p) => (p.out ? '💀 pleite' : fmt(netWorth(st, p.id)))],
      ['💵', 'Bargeld', (p) => fmt(p.cash)],
      ['🤑', 'Höchstes Bargeld', (p) => fmt(p.st?.maxCash || 0)],
      ['🗺️', 'Straßen (jetzt)', (p) => ownedBy(st, p.id).length],
      ['🛒', 'Straßen gekauft', (p) => p.st?.bought || 0],
      ['🔨', 'Ersteigert', (p) => p.st?.auctions || 0],
      ['🏠', 'Häuser gebaut', (p) => p.st?.houses || 0],
      ['🏨', 'Hotels gebaut', (p) => p.st?.hotels || 0],
      ['📥', 'Miete kassiert', (p) => fmt(p.st?.rentIn || 0)],
      ['📤', 'Miete gezahlt', (p) => fmt(p.st?.rentOut || 0)],
      ['💥', 'Höchste Miete', (p) => fmt(p.st?.rentMax || 0)],
      ['🏛️', 'An die Bank gezahlt', (p) => fmt(p.st?.taxes || 0)],
      ['🍀', 'Jackpot gewonnen', (p) => fmt(p.st?.jackpot || 0)],
      ['🏁', 'Über Los', (p) => p.st?.passGo || 0],
      ['🎲', 'Pasche', (p) => p.st?.doubles || 0],
      ['🔒', 'Gefängnis', (p) => p.st?.jail || 0],
      ['🃏', 'Karten gezogen', (p) => p.st?.cards || 0],
      ['🤝', 'Handel', (p) => p.st?.trades || 0],
    ];
    const tbl = h('table', { class: 'stable' }, h('tr', {}, h('th', {}, ''), order.map((pid) => { const p = st.players[pid]; return h('th', { style: `color:${p.color}` }, `${tokenOf(p.token).emoji}`, h('br'), p.name); })));
    for (const [ic, label, fn] of rows) tbl.append(h('tr', {}, h('td', {}, `${ic} ${label}`), order.map((pid) => h('td', {}, fn(st.players[pid])))));
    card.append(h('div', { class: 'stable-wrap' }, tbl));
    const aw = awards(st);
    if (aw.length) card.append(h('h4', { style: 'margin:14px 0 6px' }, '🏅 Auszeichnungen'), h('div', { class: 'awards' }, aw.map((a) => h('div', { class: 'award' }, h('span', { class: 'aic' }, a.icon), h('b', {}, a.title), h('small', {}, `${a.name} · ${a.text}`)))));
    card.append(h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('gstats') }, 'Schließen')));
  }, { mw: 720 });
}

// ───── Siegerehrung ─────
function showWin(force = false) {
  const st = G.cur;
  if (!st || st.phase !== 'gameover') return;
  if (G.winShown && !force) return;
  G.winShown = true;
  // Belohnungen gutschreiben (jedes Spiel nur einmal pro Profil)
  if (!G.rewards || G.rewards.gid !== st.gid) {
    G.rewards = { gid: st.gid, list: [] };
    for (const c of G.credits(st)) { const r = settle(c.profileId, st, c.pid); if (r) G.rewards.list.push(r); }
  }
  let animate = true;
  openModal('win', (card) => {
    const order = ranking(st), w = st.players[st.winner];
    const podium = h('div', { class: 'podium' });
    for (const place of [2, 1, 3]) {
      const pid = order[place - 1]; if (pid === undefined) { podium.append(h('div', { class: 'pod empty' })); continue; }
      const p = st.players[pid];
      podium.append(h('div', { class: `pod p${place}` }, tokBadge(p.token, p.color, { avatar: p.avatar && !p.bot ? p.avatar : null }), h('b', {}, p.name), h('small', {}, p.out ? 'pleite' : fmt(netWorth(st, pid))), h('div', { class: 'step' }, place === 1 ? '🏆' : place)));
    }
    const WT = teamsOn(st) && st.winTeam !== null && st.winTeam !== undefined ? TEAMS[st.winTeam] : null;
    const winners = WT ? st.players.filter((q) => q.team === st.winTeam).map((q) => q.name).join(' & ') : '';
    card.append(h('div', { class: 'winbox' + (WT ? ' teamwin' : ''), style: WT ? `--tc:${WT.color}` : '' }, h('h3', { class: 'wt' }, WT ? `${WT.emoji} ${WT.name} gewinnt!` : `${w.name} gewinnt!`), h('p', { class: 'sub' }, WT ? `${winners} · nach ${st.opts.rounds ? Math.min(st.round, st.opts.rounds) : st.round} Runden` : `nach ${st.opts.rounds ? Math.min(st.round, st.opts.rounds) : st.round} Runden · ${st.players.length} Spieler`), podium));
    const tbl = h('table', { class: 'wtable' }, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Spieler'), h('th', {}, 'Straßen'), h('th', {}, 'Gebaut'), h('th', {}, 'Miete'), h('th', {}, 'Vermögen')));
    order.forEach((pid, i) => {
      const p = st.players[pid], s = p.st || {};
      tbl.append(h('tr', {}, h('td', {}, i + 1), h('td', {}, `${tokenOf(p.token).emoji} ${p.name}${teamsOn(st) ? ' ' + TEAMS[p.team].emoji : ''}`), h('td', {}, s.bought || 0), h('td', {}, `${s.houses || 0}🏠 ${s.hotels || 0}🏨`), h('td', {}, fmt(s.rentIn || 0)), h('td', {}, p.out ? '💀' : fmt(netWorth(st, pid)))));
    });
    card.append(h('div', { class: 'wtable-wrap' }, tbl));
    const aw = awards(st);
    if (aw.length) card.append(h('div', { class: 'awards' }, aw.map((a) => h('div', { class: 'award' }, h('span', { class: 'aic' }, a.icon), h('b', {}, a.title), h('small', {}, `${a.name} · ${a.text}`)))));
    card.append(h('button', { class: 'btn blue block', style: 'margin:10px 0 4px', onclick: () => openStats() }, '📊 Alle Statistiken & Vermögenskurve'));
    for (const r of G.rewards.list) {
      const pr = r.profile;
      const coinsBig = h('b', { class: 'rw-coins' }, '+0');
      const box = h('div', { class: 'reward' + (r.levelUp ? ' lvup' : '') },
        h('div', { class: 'rw-head' }, avatar(pr.avatar), h('div', {}, h('b', {}, pr.name), h('small', {}, `${r.place}. Platz · +${r.xp} XP`)), h('div', { class: 'rw-sum' }, h('i', { class: 'cn' }), coinsBig)),
        h('div', { class: 'rw-lines' }, r.lines.map((l) => h('div', {}, h('span', {}, l.label), h('b', {}, `+${l.coins}`)))),
        xpBar(pr.xp),
        r.levelUp ? h('div', { class: 'rw-lv' }, `⭐ Level ${r.levelUp} erreicht – ${titleOf(r.levelUp)}!`) : null,
        h('div', { class: 'rw-total' }, 'Kontostand: ', coinsEl(pr.coins)));
      card.append(box);
      if (animate && !r.already) { setTimeout(() => { fx.tweenNumber(coinsBig, 0, r.coins, 1400, (n) => '+' + num(n)); sfx.coins(5); }, 500); }
      else coinsBig.textContent = '+' + num(r.coins);
    }
    animate = false;
    const remote = G.session.mode === 'remote';
    const isHost = remote && G.room && G.room.host === G.me;
    card.append(h('div', { class: 'row-actions' },
      h('button', { class: 'btn ghost', onclick: () => closeModal('win') }, 'Brett ansehen'),
      remote
        ? (isHost ? h('button', { class: 'btn good', onclick: async () => { try { await G.session.lobby('rematch'); closeModal('win'); } catch (e) { toast(e.message, 'err'); } } }, 'Nochmal spielen') : h('div', { class: 'msg', style: 'flex:1;align-self:center;text-align:center;opacity:.8' }, 'Der Gastgeber startet die nächste Runde.'))
        : h('button', { class: 'btn good', onclick: () => { closeModal('win'); const r = G.rematch; r && r(); } }, 'Neues Spiel')));
    if (G.rewards.list.length) card.append(h('button', { class: 'btn ghost sm block', style: 'margin-top:10px', onclick: () => { closeModal('win'); const ex = G.exit; ex && ex('shop'); } }, '🛒 Zum Shop – Taler ausgeben'));
  }, { dismiss: false, mw: 620 });
}

// ═════════════════════════ Hilfen für Tests ═════════════════════════
export const _debug = G;
