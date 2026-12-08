// Start, Profile, Shop, Freunde, Einrichtung, Lobby – und das Zusammenspiel mit dem Spielbildschirm
import { TOKENS, BOT_NAMES, DEFAULT_OPTS, AVATARS, fmt } from './data.js';
import { createGame } from './engine.js';
import { h, $, toast, closeAllModals, openModal, closeModal, isOpen } from './dom.js';
import { ls, api, serverAvailable, LocalSession, RemoteSession, Presence } from './net.js';
import { game } from './game.js';
import { sfx, unlock } from './sfx.js';
import * as fx from './fx.js';
import * as PF from './profile.js';
import { tokOf, tokBadge, pawn, avatar, coinsEl, xpBar, tabs, num } from './ui.js';

const A = { server: false, remote: null, local: null, room: null, you: -1, inGame: false, conn: null, screen: 'home', reqs: [], invites: [], invited: new Set(), lastKey: '' };
const presence = new Presence();
const me = () => PF.activeProfile();

addEventListener('pointerdown', () => unlock(), { once: false, passive: true });

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id);
  if (id === 'game') requestAnimationFrame(() => game.layout());
}

// Eigene Designs (Brett, Tisch, Würfel) anwenden
function applyLook() {
  const p = me(), e = p ? p.equip : {};
  document.body.dataset.board = e.board || 'classic';
  document.body.dataset.table = e.table || 'wood';
  document.body.dataset.dice = e.dice || 'white';
}

const payload = () => { const p = me(); return { name: p.name, token: p.token, skin: p.equip.skin, avatar: p.avatar, lvl: PF.levelOf(p.xp), pcode: p.code }; };

// ═════════════════════════ Freunde: Verbindung zum Server ═════════════════════════

function syncPresence(force = false) {
  const p = me();
  if (!A.server || !p) return;
  const key = [p.id, p.code, p.name, p.avatar, PF.levelOf(p.xp), p.friends.map((f) => f.code).join(',')].join('|');
  if (!force && key === A.lastKey && presence.es) return;
  A.lastKey = key;
  presence.connect({ ...p, lvl: PF.levelOf(p.xp) });
}
let rerenderT = null;
function socialChanged() {
  clearTimeout(rerenderT);
  rerenderT = setTimeout(() => {
    if (A.screen === 'friends') renderFriends();
    else if (A.screen === 'home') renderHome();
    else if (A.screen === 'lobby') renderLobby();
  }, 120);
}
presence.on('status', () => { const p = me(); if (p) PF.renameFriendsFromStatus(p, [...presence.status.values()]); socialChanged(); });
presence.on('up', socialChanged);
presence.on('conflict', () => { const p = me(); if (!p) return; PF.updateProfile(p.id, { code: PF.newFriendCode() }); setTimeout(() => syncPresence(true), 300); });
presence.on('friendreq', (m) => {
  const p = me(); if (!p) return;
  if (p.friends.some((f) => f.code === m.from.code)) return;
  if (!A.reqs.some((r) => r.from.code === m.from.code)) A.reqs.push(m);
  sfx.pop(); toast(`👋 ${m.from.name || 'Jemand'} möchte dein Freund sein`);
  socialChanged();
});
presence.on('invite', (m) => {
  A.invites = A.invites.filter((x) => x.room !== m.room).concat(m);
  sfx.kaching();
  if (A.inGame) { toast(`📨 ${m.from.name} lädt dich in Raum ${m.room} ein`); socialChanged(); return; }
  openModal('invite', (card) => card.append(
    h('div', { class: 'inv' }, avatar(m.from.avatar, 'xl bounce'), h('h3', {}, `${m.from.name} lädt dich ein!`), h('p', { class: 'sub' }, `Raum ${m.room} · ${m.n} ${m.n === 1 ? 'Spieler wartet' : 'Spieler warten'}`)),
    h('div', { class: 'row-actions' },
      h('button', { class: 'btn ghost', onclick: () => { closeModal('invite'); A.invites = A.invites.filter((x) => x !== m); socialChanged(); } }, 'Später'),
      h('button', { class: 'btn good', onclick: () => { closeModal('invite'); acceptInvite(m); } }, '🎲 Beitreten'))), { mw: 420 });
  socialChanged();
});

async function acceptInvite(m) {
  A.invites = A.invites.filter((x) => x.room !== m.room);
  if (A.remote && A.room && A.room.code === m.room) return;
  if (A.remote) { const r = A.remote; r.close(); A.remote = null; ls.del('mogul.online'); try { await r.lobby('leave'); } catch { /* */ } }
  if (A.inGame) { A.inGame = false; game.stop(); closeAllModals(); }
  joinRoom(m.room);
}

async function addFriendFlow(code, info = {}) {
  const p = me();
  const err = PF.addFriend(p, { code, name: info.name, avatar: info.avatar });
  if (err) { toast(err, 'err'); sfx.error(); return false; }
  sfx.pop();
  if (A.server) {
    try { const r = await presence.friend(code.toUpperCase()); toast(r.known ? `Anfrage an ${r.status?.name || code} gesendet 👋` : 'Gespeichert – sobald dein Freund online ist, seht ihr euch.'); }
    catch (e) { toast(e.message, 'err'); }
  } else toast('Freund gespeichert.');
  syncPresence();
  return true;
}
const isFriend = (code) => !!me()?.friends.some((f) => f.code === code);
const social = { isFriend, addFriend: (seat) => addFriendFlow(seat.pcode, seat) };

// ═════════════════════════ Startbildschirm ═════════════════════════

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

function floaters() {
  const em = ['🎩', '🏎️', '🐕', '🏠', '🏨', '💵', '🎲', '🚂', '🔑', '🐧', '🦆', '👢', '🚢', '🐈'];
  return h('div', { class: 'floaters' }, Array.from({ length: 16 }, (_, i) => h('i', {
    style: `--s:${30 + Math.random() * 46}px;--x:${(i / 16) * 100 + Math.random() * 5}%;--d:${16 + Math.random() * 18}s;--dl:${-Math.random() * 30}s;--r:${(Math.random() - 0.5) * 540}deg`,
  }, em[i % em.length])));
}

const needServer = () => toast('Dafür braucht Mogul den Online-Server (siehe README).', 'err');

function renderHome() {
  A.screen = 'home';
  const p = me();
  if (!p) return renderWelcome();
  applyLook(); syncPresence();
  const el = $('#home'); el.innerHTML = '';
  const saved = ls.get('mogul.local');
  const online = ls.get('mogul.online');
  const onlineFriends = [...presence.status.values()].filter((s) => s.online && isFriend(s.code)).length;
  const news = A.reqs.length + A.invites.length;
  const top = h('div', { class: 'topbar' },
    h('button', { class: 'pchip', onclick: () => renderProfile() }, avatar(p.avatar), h('div', { class: 'pc-txt' }, h('b', {}, p.name), xpBar(p.xp))),
    h('div', { class: 'tb-right' },
      h('button', { class: 'chipbtn coinsbtn', onclick: () => renderShop() }, coinsEl(p.coins)),
      h('button', { class: 'chipbtn', onclick: () => renderShop() }, h('span', { class: 'ci' }, '🛒'), h('span', { class: 'cl' }, 'Shop')),
      h('button', { class: 'chipbtn', onclick: () => renderFriends() }, h('span', { class: 'ci' }, '👥'), h('span', { class: 'cl' }, 'Freunde'),
        news ? h('em', { class: 'badge' }, news) : onlineFriends ? h('em', { class: 'badge on' }, onlineFriends) : null)));
  const hero = h('div', { class: 'hero' },
    h('h1', { class: 'logo' }, [...'MOGUL'].map((c, i) => h('span', { style: `--i:${i}` }, c))),
    h('p', { class: 'tagline' }, 'Kaufen · Bauen · Kassieren'));
  const stack = h('div', { class: 'stack' });
  if (A.invites.length && !A.inGame) {
    const m = A.invites[A.invites.length - 1];
    stack.append(h('button', { class: 'btn blue', onclick: () => acceptInvite(m) }, h('span', { class: 'ic' }, '📨'), `${m.from.name} lädt dich ein`, h('small', {}, `Raum ${m.room}`)));
  }
  if (online && A.server) stack.append(h('button', { class: 'btn good', onclick: () => resumeOnline() }, h('span', { class: 'ic' }, '↩️'), `Zurück in Raum ${online.code}`));
  if (saved && saved.state && saved.state.phase !== 'gameover') {
    const st = saved.state;
    stack.append(h('button', { class: 'btn good', onclick: () => launchLocal(saved.state) }, h('span', { class: 'ic' }, '▶️'), 'Spiel fortsetzen', h('small', {}, `${st.players.filter((q) => !q.out).length} Spieler · Runde ${st.round}`)));
  }
  stack.append(
    h('button', { class: 'btn', onclick: () => renderLocalSetup() }, h('span', { class: 'ic' }, '🎲'), 'Neues Spiel an diesem iPad'),
    h('div', { class: 'duo' },
      h('button', { class: 'btn blue' + (A.server ? '' : ' dim'), onclick: () => A.server ? renderCreate() : needServer() }, h('span', { class: 'ic' }, '🌐'), 'Raum erstellen'),
      h('button', { class: 'btn ghost' + (A.server ? '' : ' dim'), onclick: () => A.server ? renderJoin() : needServer() }, h('span', { class: 'ic' }, '🔑'), 'Beitreten')),
    h('div', { class: 'duo small' },
      h('button', { class: 'btn ghost sm', onclick: () => renderProfile('stats') }, '📊 Statistik'),
      h('button', { class: 'btn ghost sm', onclick: () => renderProfile('profiles') }, '👤 Profile')));
  hero.append(stack);
  if (!A.server) hero.append(h('div', { class: 'hint-card' }, h('b', {}, 'Offline-Modus: '), 'Spielen am gleichen iPad (mit Computergegnern) geht jederzeit. Online-Räume und Freunde brauchen den Mogul-Server.'));
  if (isIOS && !standalone && !ls.get('mogul.hintHidden')) {
    hero.append(h('div', { class: 'hint-card' }, h('b', {}, '📲 Als App installieren: '), 'Tippe in Safari auf ', h('b', {}, 'Teilen ⬆︎'), ' und dann auf ', h('b', {}, '„Zum Home-Bildschirm“'), '.',
      h('button', { class: 'btn ghost sm', style: 'margin-top:10px;width:100%', onclick: () => { ls.set('mogul.hintHidden', true); renderHome(); } }, 'Verstanden')));
  }
  el.append(floaters(), top, hero, h('div', { class: 'ver' }, 'Mogul · ein Brettspiel für 2–6 Spieler'));
  show('home');
}

// ═════════════════════════ Profile ═════════════════════════

function avatarGrid(sel, onPick) {
  const grid = h('div', { class: 'avgrid' });
  for (const a of AVATARS) grid.append(h('button', { class: 'ava' + (a === sel ? ' sel' : ''), onclick: () => { sfx.pop(); onPick(a); [...grid.children].forEach((b) => b.classList.toggle('sel', b.textContent === a)); } }, a));
  return grid;
}

function renderWelcome(after = null, canBack = false) {
  A.screen = 'welcome';
  const form = { name: '', avatar: AVATARS[Math.floor(Math.random() * 12)], token: TOKENS[Math.floor(Math.random() * 8)].id };
  const el = $('#setup'); el.innerHTML = '';
  const big = avatar(form.avatar, 'xl');
  const err = h('div', { class: 'err', hidden: true });
  const toks = h('div', { class: 'tokrow' }, TOKENS.filter((t) => t.price === 0).map((t) => h('button', { class: 'tok' + (t.id === form.token ? ' sel' : ''), style: `--c:${t.color}`, onclick: (e) => { form.token = t.id; sfx.pop(); [...toks.children].forEach((b) => b.classList.toggle('sel', b === e.currentTarget)); } }, t.emoji)));
  const create = () => {
    const name = form.name.trim();
    if (!name) { err.hidden = false; err.textContent = 'Wie heißt du? Gib einen Namen ein.'; sfx.error(); return; }
    const p = PF.createProfile({ ...form, name });
    sfx.kaching(); fx.confetti(innerWidth / 2, innerHeight / 3, 60);
    toast(`Willkommen, ${p.name}! 🎁 ${p.coins} Taler Startguthaben`);
    syncPresence(true);
    if (after) after(); else renderHome();
  };
  el.append(h('div', { class: 'sheet welcome', style: 'max-width:620px' },
    canBack ? h('button', { class: 'icon-btn back', onclick: () => renderProfile('profiles') }, '✕') : null,
    h('div', { class: 'wl-top' }, big, h('div', {}, h('h2', {}, canBack ? 'Neues Profil' : 'Willkommen bei Mogul!'), h('p', { class: 'sub' }, 'Dein Profil sammelt Statistik, Taler für den Shop und deine Freunde.'))),
    h('div', { class: 'field' }, h('label', {}, 'Dein Name'), h('input', { class: 'nm', maxlength: 14, placeholder: 'z. B. Anna', oninput: (e) => { form.name = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') create(); } })),
    h('div', { class: 'field' }, h('label', {}, 'Dein Bild'), avatarGrid(form.avatar, (a) => { form.avatar = a; big.textContent = a; })),
    h('div', { class: 'field' }, h('label', {}, 'Lieblingsfigur'), toks),
    err,
    h('div', { class: 'row-actions' }, h('button', { class: 'btn good xl', onclick: create }, h('span', { class: 'ic' }, '✨'), 'Profil erstellen'))));
  show('setup');
  setTimeout(() => el.querySelector('input.nm')?.focus(), 350);
}

const STATS = [
  ['games', '🎲', 'Spiele'], ['wins', '🏆', 'Siege'], ['rate', '📈', 'Siegquote'], ['podium', '🥇', 'Podestplätze'],
  ['bestStreak', '🔥', 'Beste Siegesserie'], ['bankrupt', '💀', 'Pleiten'], ['bought', '🏘️', 'Straßen gekauft'], ['houses', '🏠', 'Häuser gebaut'],
  ['hotels', '🏨', 'Hotels gebaut'], ['rentIn', '💰', 'Miete kassiert', fmt], ['rentMax', '💥', 'Höchste Miete', fmt], ['bestWorth', '🏦', 'Größtes Vermögen', fmt],
  ['passGo', '🚩', 'Über Los'], ['doubles', '🎯', 'Pasch gewürfelt'], ['jail', '🔒', 'Im Gefängnis'], ['cards', '🃏', 'Karten gezogen'],
  ['trades', '🤝', 'Handel abgeschlossen'], ['auctions', '🔨', 'Versteigerungen gewonnen'], ['rounds', '🔁', 'Runden gespielt'], ['earned', '🪙', 'Taler verdient'],
];

const PV = { tab: 'stats', pick: false };
function renderProfile(tab) {
  A.screen = 'profile';
  if (tab) PV.tab = tab;
  const p = me(); if (!p) return renderWelcome();
  const el = $('#setup'); el.innerHTML = '';
  const big = h('button', { class: 'ava xl edit', title: 'Bild ändern', onclick: () => { PV.pick = !PV.pick; renderProfile(); } }, p.avatar);
  let nameT;
  const nameIn = h('input', { class: 'nm big', value: p.name, maxlength: 14, 'aria-label': 'Name', oninput: (e) => { clearTimeout(nameT); nameT = setTimeout(() => { const v = e.target.value.trim(); if (v) { PF.updateProfile(p.id, { name: v }); syncPresence(); } }, 400); } });
  const head = h('div', { class: 'pf-head' }, big, h('div', { class: 'pf-main' }, nameIn, xpBar(p.xp, { big: true })), h('div', { class: 'pf-coins' }, h('small', {}, 'Taler'), coinsEl(p.coins, 'big'), h('button', { class: 'btn sm', onclick: () => renderShop() }, '🛒 Shop')));
  const sheet = h('div', { class: 'sheet wide' }, h('button', { class: 'icon-btn back', onclick: () => renderHome() }, '✕'), head);
  if (PV.pick) sheet.append(avatarGrid(p.avatar, (a) => { PF.updateProfile(p.id, { avatar: a }); PV.pick = false; syncPresence(); renderProfile(); }));
  sheet.append(h('div', { class: 'codecard' }, h('div', {}, h('small', {}, 'Dein Freundescode'), h('b', { class: 'fcode' }, p.code)), h('button', { class: 'btn ghost sm', onclick: () => shareCode(p) }, '🔗 Teilen'), h('button', { class: 'btn ghost sm', onclick: () => renderFriends() }, '👥 Freunde')));
  sheet.append(tabs([['stats', '📊 Statistik'], ['history', '🕑 Letzte Spiele'], ['profiles', '👤 Profile']], PV.tab, (t) => { sfx.tap(); renderProfile(t); }));
  if (PV.tab === 'stats') {
    const S = p.stats, grid = h('div', { class: 'stats' });
    for (const [k, ic, label, f] of STATS) {
      const v = k === 'rate' ? (S.games ? Math.round((S.wins / S.games) * 100) + ' %' : '–') : f ? f(S[k] || 0) : num(S[k] || 0);
      grid.append(h('div', { class: 'stat' }, h('i', {}, ic), h('b', {}, v), h('small', {}, label)));
    }
    sheet.append(grid);
    if (!S.games) sheet.append(h('p', { class: 'sub', style: 'text-align:center;margin-top:12px' }, 'Spiele eine Partie zu Ende – dann füllt sich deine Statistik.'));
  } else if (PV.tab === 'history') {
    if (!p.history.length) sheet.append(h('div', { class: 'empty' }, 'Noch keine beendeten Spiele.'));
    for (const g of p.history) {
      sheet.append(h('div', { class: 'hist' }, h('span', { class: 'hp' }, g.place === 1 ? '🏆' : g.place === 2 ? '🥈' : g.place === 3 ? '🥉' : `${g.place}.`),
        h('div', { class: 'hm' }, h('b', {}, `${g.place}. von ${g.n}`, h('small', {}, ` · ${g.rounds} Runden`)), h('small', {}, 'gegen ' + g.vs.join(', '))),
        h('span', { class: 'hc' }, coinsEl(g.coins)), h('small', { class: 'hd' }, new Date(g.t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }))));
    }
  } else {
    const list = h('div', { class: 'plist' });
    for (const q of PF.profiles()) {
      const active = q.id === p.id;
      list.append(h('div', { class: 'prof' + (active ? ' on' : '') }, avatar(q.avatar), h('div', { class: 'pm' }, h('b', {}, q.name), h('small', {}, `Level ${PF.levelOf(q.xp)} · ${num(q.coins)} Taler · ${q.stats.games} Spiele`)),
        active ? h('span', { class: 'tag on' }, 'aktiv') : h('button', { class: 'btn sm blue', onclick: () => { PF.setActive(q.id); applyLook(); syncPresence(true); A.reqs = []; A.invites = []; sfx.pop(); toast(`Hallo ${q.name}!`); renderProfile(); } }, 'Wechseln')));
    }
    sheet.append(list, h('div', { class: 'row-actions' },
      h('button', { class: 'btn good', onclick: () => renderWelcome(() => renderProfile('profiles'), true) }, '＋ Neues Profil'),
      PF.profiles().length > 1 ? h('button', { class: 'btn bad', onclick: () => confirmDelete(p) }, '🗑 Dieses Profil löschen') : null));
  }
  el.append(sheet);
  show('setup');
}

function confirmDelete(p) {
  openModal('del', (card) => card.append(h('h3', {}, `Profil „${p.name}“ löschen?`), h('p', { class: 'sub' }, 'Statistik, Taler, gekaufte Gegenstände und Freunde dieses Profils gehen verloren.'),
    h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('del') }, 'Abbrechen'),
      h('button', { class: 'btn bad', onclick: () => { closeModal('del'); PF.deleteProfile(p.id); applyLook(); syncPresence(true); renderProfile('profiles'); } }, 'Löschen'))), { mw: 460 });
}

async function shareCode(p) {
  const text = `Füg mich bei Mogul als Freund hinzu! Mein Freundescode: ${p.code}`;
  try { if (navigator.share) await navigator.share({ title: 'Mogul', text, url: location.origin + location.pathname + '?f=' + p.code }); else { await navigator.clipboard.writeText(p.code); toast('Code kopiert!'); } }
  catch { toast(`Dein Code: ${p.code}`); }
}

// ═════════════════════════ Shop ═════════════════════════

const SV = { cat: 'token' };
function preview(cat, it, p) {
  switch (cat) {
    case 'token': return pawn(it.id, p.equip.skin, it.color);
    case 'skin': return pawn(p.token, it.id, tokOf(p.token).color);
    case 'board': return h('div', { class: `bprev brd-${it.id}` }, Array.from({ length: 9 }, (_, i) => h('i', { class: i === 4 ? 'c' : '' }, i === 4 ? h('span', {}, 'M') : null)));
    case 'table': return h('div', { class: `tprev tbl-${it.id}` });
    case 'dice': return h('div', { class: `dprev dice-${it.id}` }, h('div', { class: 'face' }, [1, 3, 5, 7, 9].map((c) => h('b', { style: `grid-area:${Math.ceil(c / 3)}/${((c - 1) % 3) + 1}` }))));
    default: return h('div');
  }
}
const equipped = (p, cat, id) => (cat === 'token' ? p.token === id : p.equip[cat] === id);

function renderShop(cat) {
  A.screen = 'shop';
  if (cat) SV.cat = cat;
  const p = me(); if (!p) return renderWelcome();
  applyLook();
  const el = $('#setup'); el.innerHTML = '';
  const C = PF.CATALOG[SV.cat];
  const sheet = h('div', { class: 'sheet wide shop' }, h('button', { class: 'icon-btn back', onclick: () => renderHome() }, '✕'),
    h('div', { class: 'shop-head' }, h('div', {}, h('h2', {}, '🛒 Shop'), h('p', { class: 'sub' }, 'Taler gibt es nach jeder Partie: fürs Mitspielen, Gewinnen, Kaufen und Bauen.')), coinsEl(p.coins, 'big')),
    tabs(Object.entries(PF.CATALOG).map(([k, c]) => [k, `${c.icon} ${c.title}`]), SV.cat, (k) => { sfx.tap(); renderShop(k); }));
  const grid = h('div', { class: 'sgrid' });
  for (const it of C.items) {
    const own = PF.owns(p, SV.cat, it.id), on = equipped(p, SV.cat, it.id);
    grid.append(h('button', { class: 'sitem' + (own ? ' own' : '') + (on ? ' on' : '') + (!own && p.coins < it.price ? ' poor' : ''), onclick: () => shopClick(SV.cat, it) },
      h('div', { class: 'sprev' }, preview(SV.cat, it, p)),
      h('b', {}, it.name),
      it.desc ? h('small', {}, it.desc) : null,
      h('div', { class: 'sfoot' }, on ? h('span', { class: 'tag on' }, '✓ Ausgewählt') : own ? h('span', { class: 'tag' }, 'Auswählen') : coinsEl(it.price))));
  }
  sheet.append(grid);
  if (SV.cat !== 'token' && SV.cat !== 'skin') sheet.append(h('p', { class: 'sub', style: 'text-align:center;margin-top:12px' }, 'Brett, Tisch und Würfel siehst du auf deinem Gerät.'));
  else sheet.append(h('p', { class: 'sub', style: 'text-align:center;margin-top:12px' }, 'Deine Figur und ihre Oberfläche sehen auch deine Mitspieler.'));
  el.append(sheet);
  show('setup');
}

function shopClick(cat, it) {
  const p = me();
  if (PF.owns(p, cat, it.id)) { PF.equip(p, cat, it.id); sfx.pop(); applyLook(); renderShop(); return; }
  if (p.coins < it.price) { sfx.error(); toast(`Dir fehlen noch ${num(it.price - p.coins)} Taler – spiel eine Runde!`, 'err'); return; }
  openModal('buy', (card) => card.append(
    h('div', { class: 'buybox' }, h('div', { class: 'sprev big' }, preview(cat, it, p)), h('h3', {}, `${it.name} kaufen?`), h('p', { class: 'sub' }, 'Danach hast du noch ', h('b', {}, num(p.coins - it.price)), ' Taler.')),
    h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('buy') }, 'Abbrechen'),
      h('button', { class: 'btn good', onclick: () => {
        const e = PF.buy(p, cat, it.id); closeModal('buy');
        if (e) { toast(e, 'err'); return; }
        PF.equip(p, cat, it.id); applyLook(); sfx.kaching(); fx.confetti(innerWidth / 2, innerHeight / 2, 50);
        toast(`🎉 ${it.name} gehört jetzt dir!`); renderShop();
      } }, coinsEl(it.price), 'Kaufen'))), { mw: 420 });
}

// ═════════════════════════ Freunde ═════════════════════════

function friendStatus(f) {
  const s = presence.status.get(f.code);
  if (!s || !s.online) return { cls: 'off', text: 'offline', s };
  if (s.room) return { cls: 'lobby', text: `im Warteraum ${s.room}`, s };
  if (s.playing) return { cls: 'play', text: 'spielt gerade', s };
  return { cls: 'on', text: 'online', s };
}

function renderFriends() {
  A.screen = 'friends';
  const p = me(); if (!p) return renderWelcome();
  const el = $('#setup'); el.innerHTML = '';
  const sheet = h('div', { class: 'sheet wide friends' }, h('button', { class: 'icon-btn back', onclick: () => { if (A.remote && A.room && !A.room.started) { A.screen = 'lobby'; renderLobby(); } else renderHome(); } }, '✕'),
    h('h2', {}, '👥 Freunde'), h('p', { class: 'sub' }, 'Füge Freunde mit ihrem Code hinzu und lade sie in deinen Raum ein.'));
  if (!A.server) { sheet.append(h('div', { class: 'hint-card' }, 'Freunde und Einladungen funktionieren nur mit dem Online-Server.')); }
  const codeIn = h('input', { class: 'nm code6', maxlength: 6, placeholder: 'CODE', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', oninput: (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); } });
  const add = async () => { if (await addFriendFlow(codeIn.value)) renderFriends(); };
  sheet.append(h('div', { class: 'fr-top' },
    h('div', { class: 'codecard' }, h('div', {}, h('small', {}, 'Dein Freundescode'), h('b', { class: 'fcode' }, p.code)), h('span', { class: 'dot ' + (presence.up ? 'on' : 'off'), title: presence.up ? 'verbunden' : 'nicht verbunden' }), h('button', { class: 'btn ghost sm', onclick: () => shareCode(p) }, '🔗 Teilen')),
    h('div', { class: 'addfr' }, codeIn, h('button', { class: 'btn good sm', onclick: add }, '＋ Hinzufügen'))));
  if (A.reqs.length) {
    const box = h('div', { class: 'fr-sec' }, h('h5', {}, 'Freundschaftsanfragen'));
    for (const r of A.reqs) box.append(h('div', { class: 'frow req' }, avatar(r.from.avatar), h('div', { class: 'fm' }, h('b', {}, r.from.name || r.from.code), h('small', {}, `möchte dein Freund sein · ${r.from.code}`)),
      h('button', { class: 'btn sm ghost', onclick: () => { A.reqs = A.reqs.filter((x) => x !== r); renderFriends(); } }, 'Ablehnen'),
      h('button', { class: 'btn sm good', onclick: async () => { A.reqs = A.reqs.filter((x) => x !== r); await addFriendFlow(r.from.code, r.from); renderFriends(); } }, 'Annehmen')));
    sheet.append(box);
  }
  if (A.invites.length) {
    const box = h('div', { class: 'fr-sec' }, h('h5', {}, 'Einladungen'));
    for (const m of A.invites) box.append(h('div', { class: 'frow inv' }, avatar(m.from.avatar), h('div', { class: 'fm' }, h('b', {}, m.from.name), h('small', {}, `lädt dich in Raum ${m.room} ein`)),
      h('button', { class: 'btn sm ghost', onclick: () => { A.invites = A.invites.filter((x) => x !== m); renderFriends(); } }, '✕'),
      h('button', { class: 'btn sm good', onclick: () => acceptInvite(m) }, '🎲 Beitreten')));
    sheet.append(box);
  }
  const inLobby = A.remote && A.room && !A.room.started;
  const box = h('div', { class: 'fr-sec' }, h('h5', {}, `Meine Freunde (${p.friends.length})`));
  const order = { lobby: 0, on: 1, play: 2, off: 3 };
  const list = [...p.friends].map((f) => ({ f, st: friendStatus(f) })).sort((a, b) => order[a.st.cls] - order[b.st.cls] || String(a.f.name).localeCompare(String(b.f.name)));
  if (!list.length) box.append(h('div', { class: 'empty' }, h('div', { style: 'font-size:42px' }, '🤝'), 'Noch keine Freunde.', h('br'), h('small', {}, 'Teile deinen Code oder gib den Code eines Freundes oben ein.')));
  for (const { f, st } of list) {
    const row = h('div', { class: 'frow' }, h('div', { class: 'fav' }, avatar(f.avatar || '🙂'), h('i', { class: 'dot ' + st.cls })),
      h('div', { class: 'fm' }, h('b', {}, f.name || 'Unbekannt', st.s?.lvl ? h('span', { class: 'lvl' }, `Lv ${st.s.lvl}`) : null), h('small', {}, `${st.text} · ${f.code}`)));
    const inRoom = inLobby && A.room.seats.some((s) => s.pcode === f.code);
    if (inLobby && st.cls !== 'off' && !inRoom) row.append(h('button', { class: 'btn sm blue' + (A.invited.has(f.code) ? ' dim' : ''), onclick: () => inviteFriend(f) }, A.invited.has(f.code) ? '✓ Eingeladen' : '📨 Einladen'));
    else if (inRoom) row.append(h('span', { class: 'tag on' }, 'im Raum'));
    else if (st.s?.joinable && st.s.room) row.append(h('button', { class: 'btn sm good', onclick: () => joinRoom(st.s.room) }, '🎲 Beitreten'));
    else if (st.cls === 'on' && !A.remote) row.append(h('button', { class: 'btn sm blue', onclick: () => createAndInvite(f) }, '🎲 Spielen'));
    row.append(h('button', { class: 'icon-btn sm', title: 'Entfernen', onclick: () => openModal('unfriend', (card) => card.append(h('h3', {}, `${f.name || f.code} entfernen?`),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('unfriend') }, 'Behalten'),
        h('button', { class: 'btn bad', onclick: () => { closeModal('unfriend'); PF.removeFriend(p, f.code); syncPresence(); renderFriends(); } }, 'Entfernen'))), { mw: 420 }) }, '🗑'));
    box.append(row);
  }
  sheet.append(box);
  el.append(sheet);
  show('setup');
}

async function inviteFriend(f) {
  if (!A.room) return;
  try { await presence.invite(f.code, A.room.code); A.invited.add(f.code); sfx.pop(); toast(`📨 Einladung an ${f.name || f.code} gesendet`); socialChanged(); }
  catch (e) { toast(e.message, 'err'); sfx.error(); }
}

async function createAndInvite(f) {
  try {
    const r = await api('api/create', payload());
    ls.set('mogul.online', { code: r.code, secret: r.secret });
    enterRoom(r);
    setTimeout(async () => { try { await presence.invite(f.code, r.code); A.invited.add(f.code); toast(`📨 ${f.name || f.code} ist eingeladen`); socialChanged(); } catch (e) { toast(e.message, 'err'); } }, 600);
  } catch (e) { toast(e.message, 'err'); }
}

// ═════════════════════════ Lokales Spiel (ein iPad) ═════════════════════════

let L = null;
function seatFromProfile(q) { return { name: q.name, token: q.token, bot: false, pid: q.id }; }
function defaultLocal() {
  const p = me();
  const second = PF.profiles().find((q) => q.id !== p.id);
  return { players: [seatFromProfile(p), second ? seatFromProfile(second) : { name: 'Spieler 2', token: p.token === 'hat' ? 'car' : 'hat', bot: false, pid: null }], opts: { ...DEFAULT_OPTS } };
}

const segment = (opts, value, onPick, lock = false) => h('div', { class: 'seg' + (lock ? ' lock' : '') }, opts.map(([v, label]) => h('button', { class: v === value ? 'on' : '', onclick: () => { sfx.tap(); onPick(v); } }, label)));

function optionsBlock(o, onChange, lock = false) {
  return h('div', { class: 'opts' },
    h('div', { class: 'opt' }, h('label', {}, 'Startkapital'), segment([[1000, '1.000 €'], [1500, '1.500 €'], [2500, '2.500 €']], o.cash, (v) => onChange({ cash: v }), lock)),
    h('div', { class: 'opt' }, h('label', {}, 'Spieldauer'), segment([[0, 'Bis zur Pleite'], [20, '20 Runden'], [40, '40 Runden']], o.rounds, (v) => onChange({ rounds: v }), lock)),
    h('div', { class: 'opt' }, h('label', {}, 'Frei Parken'), segment([[false, 'Klassisch'], [true, 'Jackpot']], o.jackpot, (v) => onChange({ jackpot: v }), lock)));
}

function renderLocalSetup() {
  A.screen = 'local';
  if (!L) L = defaultLocal();
  // Profile, die es nicht mehr gibt, zu Gästen machen
  for (const q of L.players) if (q.pid && !PF.profileById(q.pid)) q.pid = null;
  const el = $('#setup'); el.innerHTML = '';
  const sheet = h('div', { class: 'sheet' },
    h('button', { class: 'icon-btn back', onclick: () => renderHome() }, '✕'),
    h('h2', {}, 'Neues Spiel'), h('p', { class: 'sub' }, 'Alle spielen an diesem iPad. Tippe auf das Bild, um ein Profil zu wählen – nur Profile sammeln Taler und Statistik.'));
  L.players.forEach((q, i) => {
    const used = new Set(L.players.map((x) => x.token));
    const prof = q.pid ? PF.profileById(q.pid) : null;
    const pool = TOKENS.filter((t) => (prof ? PF.owns(prof, 'token', t.id) : t.price === 0) && (!used.has(t.id) || t.id === q.token));
    const cycleProfile = () => {
      const taken = new Set(L.players.filter((x) => x !== q).map((x) => x.pid).filter(Boolean));
      const opts = [...PF.profiles().filter((x) => !taken.has(x.id)).map((x) => x.id), null];
      const k = opts.indexOf(q.pid);
      q.pid = opts[(k + 1) % opts.length];
      const np = q.pid ? PF.profileById(q.pid) : null;
      if (np) { q.name = np.name; if (!L.players.some((x) => x !== q && x.token === np.token)) q.token = np.token; }
      else q.name = `Spieler ${i + 1}`;
      sfx.pop(); renderLocalSetup();
    };
    sheet.append(h('div', { class: 'seat', style: `--c:${tokOf(q.token).color}` },
      q.bot ? h('div', { class: 'ava' }, '🤖') : h('button', { class: 'ava' + (prof ? '' : ' guest'), title: 'Profil wählen', onclick: cycleProfile }, prof ? prof.avatar : '👤'),
      h('button', { class: 'tok', style: `--c:${tokOf(q.token).color}`, 'aria-label': 'Figur wechseln', onclick: () => { sfx.pop(); const k = pool.findIndex((t) => t.id === q.token); q.token = pool[(k + 1) % pool.length].id; renderLocalSetup(); } }, tokOf(q.token).emoji),
      prof ? h('div', { class: 'who' }, prof.name, h('small', {}, `Level ${PF.levelOf(prof.xp)} · Profil`))
        : h('input', { class: 'nm', value: q.name, maxlength: 14, 'aria-label': 'Name', oninput: (e) => { q.name = e.target.value; } }),
      h('button', { class: 'icon-btn' + (q.bot ? '' : ' off'), title: 'Computergegner', style: 'width:54px', onclick: () => { q.bot = !q.bot; q.pid = null; if (q.bot) q.name = BOT_NAMES.find((n) => !L.players.some((x) => x.name === n)) || 'Bot'; else q.name = `Spieler ${i + 1}`; sfx.tap(); renderLocalSetup(); } }, q.bot ? '🤖' : '👤'),
      L.players.length > 2 ? h('button', { class: 'icon-btn', onclick: () => { L.players.splice(i, 1); renderLocalSetup(); } }, '🗑') : null));
  });
  const addPlayer = (bot) => {
    const used = new Set(L.players.map((x) => x.token));
    const name = bot ? (BOT_NAMES.find((n) => !L.players.some((x) => x.name === n)) || 'Bot') : `Spieler ${L.players.length + 1}`;
    L.players.push({ name, token: TOKENS.find((t) => !used.has(t.id)).id, bot, pid: null }); sfx.pop(); renderLocalSetup();
  };
  if (L.players.length < 6) sheet.append(h('div', { style: 'display:flex;gap:10px;margin-top:6px' },
    h('button', { class: 'btn ghost sm', style: 'flex:1', onclick: () => addPlayer(false) }, '＋ 👤 Spieler'),
    h('button', { class: 'btn ghost sm', style: 'flex:1', onclick: () => addPlayer(true) }, '＋ 🤖 Computergegner')));
  else sheet.append(h('p', { class: 'sub', style: 'text-align:center;margin-top:6px' }, 'Maximal 6 Spieler'));
  sheet.append(optionsBlock(L.opts, (patch) => { Object.assign(L.opts, patch); renderLocalSetup(); }));
  sheet.append(h('div', { class: 'row-actions' }, h('button', { class: 'btn good xl', onclick: () => startLocal() }, h('span', { class: 'ic' }, '🎲'), 'Los geht’s!')));
  el.append(sheet);
  show('setup');
}

function startLocal() {
  const defs = L.players.map((q, i) => {
    const prof = q.pid && !q.bot ? PF.profileById(q.pid) : null;
    return { name: (prof ? prof.name : (q.name || '').trim()) || `Spieler ${i + 1}`, token: q.token, color: tokOf(q.token).color, bot: q.bot,
      skin: prof ? prof.equip.skin : 'silver', avatar: prof ? prof.avatar : null, lvl: prof ? PF.levelOf(prof.xp) : 0, pid: prof ? prof.id : null };
  });
  if (defs.every((d) => d.bot)) { toast('Mindestens ein Mensch muss mitspielen 😉', 'err'); return; }
  const st = createGame(defs, L.opts);
  ls.set('mogul.local', { state: st, t: Date.now() });
  launchLocal(st);
}

const localCredits = (st) => st.players.filter((q) => q.pid && !q.bot && PF.profileById(q.pid)).map((q) => ({ pid: q.id, profileId: q.pid }));

function launchLocal(state) {
  A.local = new LocalSession(state);
  A.local.onSync((msg) => game.onSync(msg));
  A.inGame = true; A.screen = 'game';
  show('game');
  game.start({ session: A.local, onExit: (to) => exitGame(to), onRematch: () => { exitGame(); renderLocalSetup(); }, credits: localCredits, social });
  setTimeout(() => A.local && A.local.start(), 60);
  keepAwake();
}

function exitGame(to) {
  A.inGame = false;
  game.stop();
  A.local = null;
  if (A.remote) { A.remote.close(); A.remote = null; ls.del('mogul.online'); }
  closeAllModals();
  if (to === 'shop') renderShop(); else renderHome();
}

// ═════════════════════════ Online: Erstellen / Beitreten ═════════════════════════

function asCard(extraTop) {
  const p = me();
  const row = h('div', { class: 'tokrow' });
  const pick = { token: p.token };
  for (const t of PF.ownedTokens(p)) row.append(h('button', { class: 'tok' + (t.id === pick.token ? ' sel' : ''), style: `--c:${t.color}`, onclick: (e) => { pick.token = t.id; PF.updateProfile(p.id, { token: t.id }); sfx.pop(); [...row.children].forEach((b) => b.classList.toggle('sel', b === e.currentTarget)); } }, t.emoji));
  return { pick, el: h('div', {}, extraTop || null,
    h('div', { class: 'asme' }, avatar(p.avatar), h('div', {}, h('small', {}, 'Du spielst als'), h('b', {}, p.name)), h('button', { class: 'btn ghost sm', onclick: () => renderProfile('profiles') }, 'Wechseln')),
    h('div', { class: 'field' }, h('label', {}, 'Deine Spielfigur'), row)) };
}

function renderCreate() {
  A.screen = 'create';
  const el = $('#setup'); el.innerHTML = '';
  const err = h('div', { class: 'err', hidden: true });
  const f = asCard();
  el.append(h('div', { class: 'sheet', style: 'max-width:560px' },
    h('button', { class: 'icon-btn back', onclick: () => renderHome() }, '✕'),
    h('h2', {}, 'Online-Raum erstellen'), h('p', { class: 'sub' }, 'Du bekommst einen Code – oder lade Freunde direkt ein.'),
    f.el, err,
    h('div', { class: 'row-actions' }, h('button', { class: 'btn blue xl', onclick: async (e) => {
      e.currentTarget.disabled = true;
      try {
        const r = await api('api/create', payload());
        ls.set('mogul.online', { code: r.code, secret: r.secret });
        enterRoom(r);
      } catch (x) { err.hidden = false; err.textContent = x.message; e.target.disabled = false; }
    } }, 'Raum öffnen'))));
  show('setup');
}

async function joinRoom(code, errEl) {
  try {
    const r = await api('api/join', { code, ...payload() });
    ls.set('mogul.online', { code: r.code, secret: r.secret });
    enterRoom(r);
    return true;
  } catch (x) {
    if (errEl) { errEl.hidden = false; errEl.textContent = x.message; } else toast(x.message, 'err');
    return false;
  }
}

function renderJoin(code = '') {
  A.screen = 'join';
  const form = { code };
  const el = $('#setup'); el.innerHTML = '';
  const err = h('div', { class: 'err', hidden: true });
  const codeField = h('div', { class: 'field' }, h('label', {}, 'Raumcode'), h('input', { class: 'code-input', maxlength: 4, autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', value: code, inputmode: 'text', placeholder: 'ABCD',
    oninput: (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); form.code = e.target.value; } }));
  const f = asCard(codeField);
  el.append(h('div', { class: 'sheet', style: 'max-width:560px' },
    h('button', { class: 'icon-btn back', onclick: () => renderHome() }, '✕'),
    h('h2', {}, 'Raum beitreten'), h('p', { class: 'sub' }, 'Frag den Gastgeber nach dem 4-stelligen Code.'),
    f.el, err,
    h('div', { class: 'row-actions' }, h('button', { class: 'btn blue xl', onclick: async (e) => {
      if ((form.code || '').length !== 4) { err.hidden = false; err.textContent = 'Der Code hat 4 Buchstaben.'; return; }
      const b = e.currentTarget; b.disabled = true;
      if (!(await joinRoom(form.code, err))) b.disabled = false;
    } }, 'Beitreten'))));
  show('setup');
}

function resumeOnline() { const o = ls.get('mogul.online'); if (o) enterRoom(o); }

function enterRoom({ code, secret }) {
  A.remote?.close();
  A.room = null; A.you = -1; A.invited = new Set(); A.screen = 'lobby';
  const r = A.remote = new RemoteSession({ code, secret });
  r.onSync(onRoomSync);
  r.onStatus((s) => {
    if (s === 'reconnecting') { if (!A.conn) { A.conn = h('div', { class: 'conn' }, 'Verbindung wird wiederhergestellt…'); document.body.append(A.conn); } }
    else { A.conn?.remove(); A.conn = null; }
    if (s === 'gone') { toast('Dieser Raum existiert nicht mehr.', 'err'); leaveRoom(); }
  });
  r.connect();
  renderLobby();
  keepAwake();
}

async function leaveLobby(to) {
  const r = A.remote;
  if (r) { r.close(); try { await r.lobby('leave'); } catch { /* */ } }
  leaveRoom(to);
}

function leaveRoom(to) {
  A.conn?.remove(); A.conn = null;
  A.inGame = false; game.stop(); closeAllModals();
  A.remote?.close(); A.remote = null; A.room = null; ls.del('mogul.online');
  if (to === 'shop') renderShop(); else renderHome();
}

const remoteCredits = (st) => (A.you >= 0 && st.players[A.you] && !st.players[A.you].bot && me() ? [{ pid: A.you, profileId: me().id }] : []);

function onRoomSync(msg) {
  const wasGame = A.inGame;
  A.room = msg.room; A.you = msg.you;
  if (msg.you < 0) { toast('Du bist in diesem Raum nicht mehr angemeldet.', 'err'); return leaveRoom(); }
  if (msg.room.started && msg.state) {
    if (!A.inGame) {
      A.inGame = true; A.screen = 'game'; show('game');
      game.start({ session: A.remote, onExit: (to) => (to === 'shop' ? leaveLobby(to) : leaveRoom(to)), onRematch: () => {}, credits: remoteCredits, social });
    }
    game.onSync(msg);
  } else {
    if (A.inGame) {
      A.inGame = false; game.stop(true); closeAllModals(); A.screen = 'lobby';
      // Nach dem Spiel: neues Level & Aussehen an den Raum melden
      if (wasGame) { const p = payload(); A.remote.lobby('profile', { skin: p.skin, avatar: p.avatar, lvl: p.lvl }).catch(() => {}); }
    }
    if (A.screen === 'lobby') renderLobby();
  }
}

function renderLobby() {
  const r = A.room, el = $('#setup');
  if (!r) { el.innerHTML = ''; el.append(h('div', { class: 'sheet', style: 'max-width:420px;text-align:center' }, h('h2', {}, 'Verbinde…'), h('p', { class: 'sub' }, h('span', { class: 'spinner' }), 'Einen Moment bitte'))); show('setup'); return; }
  const meIdx = A.you, isHost = r.host === meIdx, p = me();
  const scroll = el.querySelector('.sheet')?.scrollTop || 0;
  el.innerHTML = '';
  const link = location.origin + location.pathname + '?r=' + r.code;
  const sheet = h('div', { class: 'sheet lobby' },
    h('button', { class: 'icon-btn back', onclick: () => leaveLobby() }, '✕'),
    h('h2', {}, 'Warteraum'), h('p', { class: 'sub' }, isHost ? 'Lade Freunde ein oder teile den Code – und starte, sobald alle da sind.' : 'Warte, bis der Gastgeber das Spiel startet.'),
    h('div', { class: 'code-big' }, r.code),
    h('div', { style: 'display:flex;gap:10px;justify-content:center;margin:6px 0 14px;flex-wrap:wrap' },
      h('button', { class: 'btn ghost sm', onclick: async () => {
        try { if (navigator.share) await navigator.share({ title: 'Mogul', text: `Spiel mit mir Mogul! Raumcode: ${r.code}`, url: link }); else { await navigator.clipboard.writeText(link); toast('Link kopiert!'); } }
        catch { toast(`Code: ${r.code}`); }
      } }, '🔗 Link teilen'),
      A.server ? h('button', { class: 'btn ghost sm', onclick: () => renderFriends() }, '👥 Freunde einladen') : null));
  r.seats.forEach((s, i) => {
    const mine = i === meIdx;
    const row = h('div', { class: 'seat' + (mine ? ' me' : ''), style: `--c:${s.color}` });
    row.append(h('div', { class: 'ava' }, s.bot ? '🤖' : s.avatar || '🙂'), tokBadge(s.token, s.color));
    row.append(h('div', { class: 'who' }, s.name, s.lvl ? h('span', { class: 'lvl' }, `Lv ${s.lvl}`) : null, h('small', {}, mine ? 'Du' : s.bot ? 'Computergegner' : s.online ? 'online' : 'offline')));
    if (i === r.host) row.append(h('span', { class: 'tag host' }, 'Gastgeber'));
    if (!s.bot && s.online) row.append(h('span', { class: 'tag on' }, '●'));
    if (!mine && !s.bot && s.pcode && A.server && !isFriend(s.pcode)) row.append(h('button', { class: 'btn ghost sm', onclick: async () => { await addFriendFlow(s.pcode, s); renderLobby(); } }, '➕ Freund'));
    if (isHost && !mine) row.append(h('button', { class: 'icon-btn', onclick: () => A.remote.lobby('remove', { index: i }).catch((e) => toast(e.message, 'err')) }, '🗑'));
    sheet.append(row);
  });
  // Online-Freunde direkt einladen
  if (A.server && p) {
    const on = p.friends.map((f) => ({ f, s: presence.status.get(f.code) })).filter((x) => x.s?.online && !r.seats.some((s) => s.pcode === x.f.code));
    if (on.length && r.seats.length < 6) {
      const box = h('div', { class: 'lb-friends' }, h('h5', {}, 'Freunde online'));
      for (const { f } of on.slice(0, 6)) box.append(h('button', { class: 'fchip' + (A.invited.has(f.code) ? ' done' : ''), onclick: () => inviteFriend(f) }, h('span', {}, f.avatar || '🙂'), f.name || f.code, h('em', {}, A.invited.has(f.code) ? '✓' : '📨')));
      sheet.append(box);
    }
  }
  // Figur wählen
  const taken = new Set(r.seats.map((s, i) => (i === meIdx ? null : s.token)));
  const picker = h('div', { class: 'tokrow', style: 'margin:12px 0 4px' }, PF.ownedTokens(p).map((t) => h('button', { class: 'tok' + (t.id === r.seats[meIdx]?.token ? ' sel' : '') + (taken.has(t.id) ? ' taken' : ''), style: `--c:${t.color}`, onclick: () => { sfx.pop(); PF.updateProfile(p.id, { token: t.id }); A.remote.lobby('profile', { token: t.id }).catch(() => {}); } }, t.emoji)));
  sheet.append(h('div', { class: 'field' }, h('label', {}, 'Deine Spielfigur'), picker));
  if (isHost && r.seats.length < 6) sheet.append(h('button', { class: 'btn ghost sm block', onclick: () => A.remote.lobby('addBot').catch((e) => toast(e.message, 'err')) }, '🤖 Computergegner hinzufügen'));
  sheet.append(optionsBlock(r.opts, (patch) => A.remote.lobby('opts', { opts: { ...r.opts, ...patch } }).catch((e) => toast(e.message, 'err')), !isHost));
  if (isHost) sheet.append(h('div', { class: 'row-actions' }, h('button', { class: 'btn good xl' + (r.seats.length < 2 ? ' dim' : ''), onclick: async () => {
    try { await A.remote.lobby('start'); } catch (e) { toast(e.message, 'err'); }
  } }, h('span', { class: 'ic' }, '🎲'), r.seats.length < 2 ? 'Mindestens 2 Spieler' : 'Spiel starten')));
  el.append(sheet);
  sheet.scrollTop = scroll;
  show('setup');
}

// ═════════════════════════ Start ═════════════════════════

let wake = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch { /* nicht verfügbar */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && A.inGame) keepAwake(); });

async function boot() {
  applyLook();
  renderHome();
  A.server = await serverAvailable();
  const qs = new URLSearchParams(location.search);
  const code = qs.get('r'), fcode = qs.get('f');
  if (code || fcode) history.replaceState({}, '', location.pathname);
  if (!me()) {
    renderWelcome(() => { if (A.server && code && /^[A-Za-z]{4}$/.test(code)) renderJoin(code.toUpperCase()); else if (fcode) { renderFriends(); addFriendFlow(fcode); } else renderHome(); });
  } else {
    syncPresence(true);
    if (A.server && code && /^[A-Za-z]{4}$/.test(code)) renderJoin(code.toUpperCase());
    else if (fcode && /^[A-Za-z2-9]{6}$/.test(fcode)) { await addFriendFlow(fcode.toUpperCase()); renderFriends(); }
    else renderHome();
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
boot();

// Für Tests
export const _app = { A, presence };
