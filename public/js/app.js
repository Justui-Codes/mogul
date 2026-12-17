// Start, Konten, Profile, Shop, Freunde, Admin, Einrichtung, Lobby – und das Zusammenspiel mit dem Spielbildschirm
import { TOKENS, BOT_NAMES, BOT_DICE, DEFAULT_OPTS, MAX_PLAYERS, AVATARS, AVATAR_GROUPS, fmt, rarityOf } from './data.js';
import { createGame, TEAMS } from './engine.js';
import { h, $, toast, closeAllModals, openModal, closeModal, isOpen } from './dom.js';
import { ls, api, serverAvailable, LocalSession, RemoteSession, Presence } from './net.js';
import { game, _debug as GS, keepText, openKeep } from './game.js';
import { sfx, unlock, isSfx, setSfx, isMusic, setMusic } from './sfx.js';
import * as fx from './fx.js';
import * as PF from './profile.js';
import * as chat from './chat.js';
import { openFeedback, fb } from './feedback.js';
import { openLeaderboard } from './leaderboard.js';
import { openChest } from './chest.js';
import { openMessages, refreshUnread, onIncoming, onDmState, DM } from './dm.js';
import { openPolls, refreshPolls, onPoll, POLLS } from './polls.js';
import { openUpdates, hasNew, VERSION, UPDATES } from './updates.js';
import { stickerHtml, logoSvg } from './logo.js';
import { tfxOn, setTfx, xmasOn, setXmas } from './theme.js';
import { initPower, keepAwake, releaseAwake, ecoOn, setEco } from './power.js';
import { tokOf, tokBadge, pawn, avatar, coinsEl, xpBar, tabs, num } from './ui.js';

const A = { server: false, remote: null, local: null, room: null, you: -1, inGame: false, conn: null, screen: 'home', invites: [], invited: new Set(), lastKey: '', guest: false };
const presence = new Presence();
const me = () => PF.activeProfile();

addEventListener('pointerdown', () => unlock(), { once: false, passive: true });
initPower(() => A.inGame);

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id);
  if (id === 'game') requestAnimationFrame(() => game.layout());
  else releaseAwake();
}

// Eigene Designs (Brett, Tisch, Würfel) anwenden
function applyLook() {
  const p = me(), e = p ? p.equip : {};
  document.body.dataset.board = e.board || 'classic';
  document.body.dataset.table = e.table || 'wood';
  document.body.dataset.dice = e.dice || 'white';
}

const payload = () => { const p = me(); return { name: p.name, token: p.token, avatar: p.avatar, auth: PF.tokenOf(p.id) }; };

// ═════════════════════════ Konto live mit dem Server verbinden ═════════════════════════

function syncPresence(force = false) {
  const p = me();
  const token = A.server && p && !PF.isExpired(p.id) ? PF.tokenOf(p.id) : null;
  const key = token || '';
  if (!force && key === A.lastKey && (presence.es || !token)) return;
  A.lastKey = key;
  presence.connect(token);
}

// Bildschirm neu zeichnen, wenn sich Konto oder Freunde ändern (nicht während man tippt)
let rerenderT = null;
function socialChanged() {
  clearTimeout(rerenderT);
  rerenderT = setTimeout(() => {
    updateMenuBadges();
    const typing = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (typing || A.inGame || document.querySelector('#modals .modal:not(.closing)')) return;
    if (A.screen === 'friends') renderFriends();
    else if (A.screen === 'home') renderHome();
    else if (A.screen === 'lobby') renderLobby();
    else if (A.screen === 'profile') renderProfile();
    else if (A.screen === 'shop') renderShop();
  }, 150);
}
presence.on('status', socialChanged);
presence.on('up', socialChanged);
presence.on('account', (m) => { PF.onPush(m.doc, m.seal); let re = false; if (m.ideas !== undefined) { A.ideas = m.ideas; re = true; } if (m.replies !== undefined && m.replies !== fb.unread) { fb.unread = m.replies; re = true; } if (re && A.screen === 'home') renderHome(); });
fb.onSeen = () => { if (A.screen === 'home') renderHome(); };
// Admin hat auf einen eigenen Vorschlag geantwortet
presence.on('ideaReply', (m) => { fb.unread = m.n; sfx.kaching(); toast(`💬 ${m.by || 'Admin'} hat auf deinen Vorschlag geantwortet: „${m.reply}${m.reply.length >= 120 ? '…' : ''}“`); if (A.screen === 'home') renderHome(); });
// Neuer Verbesserungsvorschlag (nur Admins bekommen das)
presence.on('idea', (m) => { A.ideas = m.n; sfx.pop(); toast(`💡 Neuer Vorschlag von ${m.item.from}: ${m.item.text}${m.item.text.length >= 80 ? '…' : ''}`); if (A.screen === 'home') renderHome(); if (isOpen('ideas')) openIdeas(); });
presence.on('kicked', () => { PF.refreshAll(); });
PF.on('restored', () => syncPresence(true)); // Konto nach Server-Neustart aus der Sicherung zurückgeholt
presence.on('friendreq', (m) => { sfx.pop(); toast(`👋 ${m.from.name || 'Jemand'} möchte dein Freund sein`); socialChanged(); });
presence.on('gift', (m) => {
  sfx.kaching(); fx.confetti(innerWidth / 2, innerHeight / 3, 70);
  toast(m.coins ? `🎁 Du hast ${num(m.coins)} Taler bekommen!${m.note ? ' – ' + m.note : ''}` : `🎁 ${m.note || 'Geschenk erhalten!'}`);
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

PF.onProfileChange(() => { applyLook(); syncPresence(); socialChanged(); });
PF.on('rejected', (msg) => { toast(msg, 'err'); sfx.error(); });
PF.on('friends', ({ id, list }) => { if (me()?.id === id) presence.setFriends(list); });
PF.on('expired', (doc) => {
  toast(`${doc.name}: Bitte melde dich neu an.`, 'err');
  if (me()?.id === doc.id && !A.inGame) renderAuth({ mode: 'login', email: doc.email });
});

async function acceptInvite(m) {
  A.invites = A.invites.filter((x) => x.room !== m.room);
  if (A.remote && A.room && A.room.code === m.room) return;
  if (A.remote) { const r = A.remote; r.close(); A.remote = null; ls.del('mogul.online'); chat.detach(); try { await r.lobby('leave'); } catch { /* */ } }
  if (A.inGame) { A.inGame = false; game.stop(); closeAllModals(); }
  joinRoom(m.room);
}

async function addFriendFlow(code, info = {}) {
  const p = me(); if (!p) return false;
  const known = p.friends.some((f) => f.code === String(code).toUpperCase());
  const err = PF.addFriend(p, { code, name: info.name, avatar: info.avatar });
  if (err) { toast(err, 'err'); sfx.error(); return false; }
  sfx.pop();
  if (!known) toast(A.server ? `Freundschaftsanfrage an ${info.name || code} gesendet 👋` : 'Freund gespeichert – die Anfrage geht raus, sobald du online bist.');
  return true;
}
const isFriend = (code) => !!me()?.friends.some((f) => f.code === code);
const social = { isFriend, addFriend: (seat) => addFriendFlow(seat.pcode, seat) };

// ═════════════════════════ Startbildschirm ═════════════════════════

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isAndroid = /Android/i.test(navigator.userAgent);
let installEvt = null; // Chrome/Edge/Android: echter Installieren-Dialog
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (A.screen === 'home') renderHome(); });
addEventListener('appinstalled', () => { installEvt = null; toast('📲 Mogul ist jetzt als App installiert!'); });

function openInstall() {
  sfx.pop();
  const step = (n, text) => h('div', { class: 'inst-step' }, h('span', { class: 'n' }, n), h('div', {}, text));
  openModal('install', (card) => {
    card.innerHTML = '';
    card.append(h('div', { class: 'inst-head' }, h('img', { src: 'icons/icon-192.png', alt: '' }), h('div', {}, h('h3', { style: 'margin:0' }, 'Mogul als App'), h('p', { class: 'sub', style: 'margin:2px 0 0' }, 'Eigenes Symbol auf dem Home-Bildschirm, Vollbild, startet sofort – und Updates kommen automatisch.'))));
    if (installEvt) card.append(h('button', { class: 'btn good block', style: 'margin:12px 0', onclick: async () => { const e = installEvt; installEvt = null; e.prompt(); try { await e.userChoice; } catch { /* */ } closeModal('install'); renderHome(); } }, '📲 Jetzt installieren'));
    else if (isIOS) card.append(h('div', { class: 'inst-steps' },
      step(1, ['Öffne Mogul in ', h('b', {}, 'Safari'), '.']),
      step(2, ['Tippe oben (iPad) bzw. unten (iPhone) auf ', h('b', {}, 'Teilen ⬆︎'), '.']),
      step(3, ['Wähle ', h('b', {}, '„Zum Home-Bildschirm“'), ' und dann ', h('b', {}, '„Hinzufügen“'), '.']),
      step(4, 'Fertig! Starte Mogul ab jetzt über das neue Symbol.')));
    else card.append(h('div', { class: 'inst-steps' },
      step(1, ['Öffne Mogul in ', h('b', {}, isAndroid ? 'Chrome' : 'Chrome oder Edge'), '.']),
      step(2, ['Tippe auf das Menü ', h('b', {}, '⋮'), ' bzw. auf das Installieren-Symbol in der Adressleiste.']),
      step(3, ['Wähle ', h('b', {}, '„App installieren“'), ' bzw. ', h('b', {}, '„Zum Startbildschirm hinzufügen“'), '.'])));
    card.append(h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('install') }, 'Schließen')));
  }, { mw: 460 });
}

function floaters() {
  // Vorschlag aus der Community: mehr Figuren im Hintergrund – alle Spielfiguren (ohne die geheimen), dazu Spielsachen
  const figs = TOKENS.filter((t) => !t.secret).map((t) => t.emoji);
  const extra = ['🏠', '🏨', '💵', '🎲', '🔑', '🪙'];
  const xm = xmasOn() ? ['❄️', '🎁', '🔔', '⭐', '🍪', '🦌', '🕯️', '❄️'] : [];
  const em = [...figs, ...extra, ...xm].sort(() => Math.random() - 0.5);
  const n = Math.min(36, em.length), D = 26;
  // gleichmäßig verteilt: jede Figur hat ihre eigene Spalte, und die Startzeiten sind über die Fallzeit gestreut
  // (Goldener Schnitt), damit nie mehrere Figuren gleichzeitig auf einer Höhe oder an einer Stelle hängen
  return h('div', { class: 'floaters' }, Array.from({ length: n }, (_, i) => {
    const col = (i * 17) % n; // Nachbarn in der Liste landen weit auseinander
    return h('i', {
      style: `--s:${28 + ((i * 7) % 5) * 8}px;--x:${((col + 0.5) / n) * 96 + 2}%;--d:${D}s;--dl:${-(((i * 0.618) % 1) * D).toFixed(2)}s;--r:${(i % 2 ? 1 : -1) * (90 + ((i * 53) % 270))}deg`,
    }, em[i]);
  }));
}

const needServer = () => toast('Dafür braucht Mogul den Online-Server (siehe README).', 'err');
const needAccount = () => { toast('Dafür brauchst du ein Konto.', 'err'); renderAuth({ mode: 'register' }); };

function renderHome() {
  if (UP.pending && !A.inGame) { reloadNow(); return; }
  A.screen = 'home';
  const p = me();
  if (!p && !A.guest) return renderAuth();
  applyLook(); syncPresence();
  const el = $('#home'); el.innerHTML = '';
  const saved = ls.get('mogul.local');
  const online = ls.get('mogul.online');
  const top = p ? h('div', { class: 'topbar' },
    h('button', { class: 'pchip', onclick: () => renderProfile() }, avatar(p.avatar), h('div', { class: 'pc-txt' }, h('b', {}, p.name), xpBar(p.xp))),
    h('div', { class: 'tb-right' },
      h('div', { class: 'chipbtn coinsbtn static' }, coinsEl(p.coins)),
      menuButton()))
    : h('div', { class: 'topbar' }, h('div', { class: 'pchip guest' }, avatar('👤'), h('div', { class: 'pc-txt' }, h('b', {}, 'Gast'), h('small', {}, 'ohne Konto'))),
      h('div', { class: 'tb-right' }, menuButton()));
  const hero = h('div', { class: 'hero' },
    h('div', { class: 'hero-logo', html: logoSvg() }),
    h('h1', { class: 'logo' }, [...'MOGUL'].map((c, i) => h('span', { style: `--i:${i}` }, c))),
    h('p', { class: 'tagline' }, 'Kaufen · Bauen · Kassieren'));
  const stack = h('div', { class: 'stack' });
  if (p && PF.isExpired(p.id)) stack.append(h('button', { class: 'btn bad', onclick: () => renderAuth({ mode: 'login', email: p.email }) }, h('span', { class: 'ic' }, '🔑'), 'Bitte neu anmelden', h('small', {}, p.email)));
  if (A.invites.length && !A.inGame) {
    const m = A.invites[A.invites.length - 1];
    stack.append(h('button', { class: 'btn blue', onclick: () => acceptInvite(m) }, h('span', { class: 'ic' }, '📨'), `${m.from.name} lädt dich ein`, h('small', {}, `Raum ${m.room}`)));
  }
  if (online && A.server && p) stack.append(h('button', { class: 'btn good', onclick: () => resumeOnline() }, h('span', { class: 'ic' }, '↩️'), `Zurück in Raum ${online.code}`));
  if (saved && saved.state && saved.state.phase !== 'gameover') {
    const st = saved.state;
    stack.append(h('button', { class: 'btn good', onclick: () => launchLocal(saved.state) }, h('span', { class: 'ic' }, '▶️'), 'Spiel fortsetzen', h('small', {}, `${st.players.filter((q) => !q.out).length} Spieler · Runde ${st.round}`)));
  }
  const onl = (fn) => () => (!p ? needAccount() : A.server ? fn() : needServer());
  stack.classList.add('main3');
  if (A.homeSeen) stack.classList.add('calm'); // Knöpfe nur beim ersten Anzeigen einfliegen lassen
  A.homeSeen = true;
  stack.append(
    h('button', { class: 'btn blue xl' + (A.server && p ? '' : ' dim'), onclick: onl(renderCreate) }, h('span', { class: 'ic' }, '🌐'), h('span', { class: 'lbl' }, h('b', {}, 'Raum erstellen'), h('small', {}, 'Online mit Freunden spielen'))),
    h('button', { class: 'btn good xl' + (A.server && p ? '' : ' dim'), onclick: onl(() => renderJoin()) }, h('span', { class: 'ic' }, '🔑'), h('span', { class: 'lbl' }, h('b', {}, 'Raum beitreten'), h('small', {}, 'Mit Raum-Code mitspielen'))),
    h('button', { class: 'btn xl', onclick: () => renderLocalSetup() }, h('span', { class: 'ic' }, '🎲'), h('span', { class: 'lbl' }, h('b', {}, 'An diesem iPad spielen'), h('small', {}, 'Zusammen an einem Gerät oder gegen Computer'))));
  hero.append(stack);
  if (hasNew() && !A.updShown && !A.inGame) { A.updShown = true; setTimeout(() => { if (A.screen === 'home') { openUpdates(); renderHome(); } }, 700); }
  if (!A.server) hero.append(h('div', { class: 'hint-card' }, h('b', {}, 'Offline-Modus: '), 'Spielen am gleichen iPad (mit Computergegnern) geht jederzeit. Online-Räume, Freunde und das Speichern deiner Taler brauchen den Mogul-Server.'));
  el.append(floaters(), top, hero, h('div', { class: 'ver' }, `Mogul ${VERSION} „${UPDATES.find((u) => u.name)?.name}“ · ein Brettspiel für 2–9 Spieler`));
  show('home');
  if (isOpen('menu')) openMenu();
}

// ═════════════════════════ Menü: alles außer Spielen ═════════════════════════
function menuCounts() {
  const p = me(), ok = p && !PF.isExpired(p.id);
  const news = ok ? PF.requests(p).length + A.invites.length : 0;
  return {
    friends: news, dm: ok ? DM.unread : 0, polls: ok ? POLLS.open : 0, fb: fb.unread || 0, ideas: p?.admin ? A.ideas || 0 : 0,
    chest: ok && PF.chestReady(p) ? 1 : 0, upd: hasNew() ? 1 : 0,
  };
}
function menuBadgeCount() { const c = menuCounts(); return c.friends + c.dm + c.polls + c.fb + c.ideas + c.chest + c.upd; }
function menuButton() {
  const n = menuBadgeCount();
  return h('button', { class: 'chipbtn menubtn', onclick: () => openMenu() }, h('span', { class: 'ci' }, '☰'), h('span', { class: 'cl' }, 'Menü'), h('em', { class: 'badge menu-count', hidden: !n }, String(n)));
}
function updateMenuBadges() {
  const n = menuBadgeCount();
  for (const b of document.querySelectorAll('.menu-count')) { b.textContent = String(n); b.hidden = !n; }
  if (isOpen('menu')) openMenu();
}
function openMenu() {
  const p = me(), ok = p && !PF.isExpired(p.id), c = menuCounts();
  const onlineFriends = ok ? [...presence.status.values()].filter((s) => s.online && isFriend(s.code)).length : 0;
  const go = (fn) => () => { closeModal('menu'); fn(); };
  const srv = (fn) => () => (A.server ? fn() : needServer());
  const acc = (fn) => () => (ok ? fn() : p ? renderAuth({ mode: 'login', email: p.email }) : needAccount());
  const tile = (ic, label, fn, badge, cls = '') => h('button', { class: 'mtile ' + cls, onclick: go(fn) }, h('i', {}, ic), h('b', {}, label), badge ? h('em', { class: 'badge' + (badge === '•' ? ' dot' : String(badge).startsWith('🟢') ? ' on' : '') }, String(badge)) : null);
  const tiles = [
    !p ? tile('🔑', 'Anmelden', () => { A.guest = false; renderAuth(); }, 0, 'hl') : null,
    p && !ok ? tile('🔑', 'Neu anmelden', () => renderAuth({ mode: 'login', email: p.email }), 0, 'hl') : null,
    tile('👥', 'Freunde', acc(renderFriends), c.friends || (onlineFriends ? '🟢 ' + onlineFriends : 0)),
    tile('💬', 'Nachrichten', acc(srv(openMessages)), c.dm),
    tile('🛒', 'Shop', acc(() => renderShop())),
    tile('🎁', 'Tägliche Truhe', acc(() => chestButton(p).click()), c.chest ? '•' : 0),
    tile('🎯', 'Tagesquests', acc(openQuests)),
    tile('🗳️', 'Abstimmungen', () => openPolls(), c.polls),
    tile('🏆', 'Rangliste', srv(openLeaderboard)),
    tile('📊', 'Statistik', acc(() => renderProfile('stats'))),
    tile('👤', 'Profil & Konten', acc(() => renderProfile('profiles'))),
    tile('⚙️', 'Einstellungen', openSettings),
    tile('💡', 'Vorschlag machen', () => openFeedback('Start', fb.unread ? 'mine' : 'new'), c.fb),
    tile('🆕', `Neu in ${VERSION}`, () => { openUpdates(); setTimeout(() => { if (A.screen === 'home') renderHome(); }, 50); }, c.upd ? '•' : 0),
    !standalone ? tile('📲', 'Als App installieren', openInstall) : null,
    p?.admin ? tile('🛠', 'Admin', () => renderAdmin(), c.ideas, 'admin') : null,
  ].filter(Boolean);
  openModal('menu', (card) => card.append(
    h('div', { class: 'menu-head' }, h('h3', {}, '☰ Menü'), p ? h('div', { class: 'menu-coins' }, coinsEl(p.coins)) : null),
    h('div', { class: 'mgrid' }, tiles),
    h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('menu') }, 'Schließen'))), { mw: 640 });
}

// Tagesquests (Vorschlag): drei Aufgaben pro Tag, Taler gibt es nach der Partie, in der man sie schafft
function openQuests() {
  const p = me(); if (!p) return;
  const q = PF.questsToday(p), done = q.list.filter((x) => x.have >= (PF.questOf(x.id)?.n || 0)).length;
  const fmtN = (n) => n.toLocaleString('de-DE');
  openModal('quests', (card) => card.append(
    h('h3', {}, '🎯 Tagesquests'),
    h('p', { class: 'sub' }, 'Jeden Tag drei neue Aufgaben. Schaffst du eine in einer Partie, gibt es die Taler direkt danach – und für alle drei zusammen noch ', h('b', {}, `${PF.QUEST_BONUS} Taler`), ' extra.'),
    h('div', { class: 'quests' }, q.list.map((x) => {
      const d = PF.questOf(x.id); if (!d) return null;
      const ok = x.have >= d.n;
      return h('div', { class: 'quest' + (ok ? ' ok' : '') }, h('i', {}, d.icon),
        h('div', { class: 'qt' }, h('b', {}, d.text), h('div', { class: 'qbar' }, h('span', { style: `width:${Math.round((x.have / d.n) * 100)}%` })), h('small', {}, ok ? '✅ Geschafft' : `${fmtN(x.have)} / ${fmtN(d.n)}`)),
        h('em', {}, `+${d.coins} 🪙`));
    })),
    h('p', { class: 'sub', style: 'text-align:center' }, q.bonus ? '🎉 Alle drei geschafft – morgen gibt es neue!' : `${done} von 3 geschafft · neue Quests um Mitternacht`),
    h('div', { class: 'row-actions' }, h('button', { class: 'btn good', onclick: () => closeModal('quests') }, 'Los geht’s'))), { mw: 480 });
}

// Einstellungen im Hauptmenü (gelten auch im Spiel)
function openSettings() {
  const sw = (icon, label, on, fn) => h('div', { class: 'mrow' }, h('span', { class: 'mi' }, icon), h('span', { class: 'ml' }, label),
    h('button', { class: 'switch' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(on), 'aria-label': label, onclick: (e) => { sfx.tap(); e.currentTarget.classList.toggle('on', !on); setTimeout(() => { fn(!on); openSettings(); if (A.screen === 'home') renderHome(); }, 230); } }, h('i')));
  openModal('settings', (card) => {
    card.innerHTML = '';
    card.append(h('h3', {}, '⚙️ Einstellungen'), h('div', { class: 'msec' },
      sw('🔊', 'Soundeffekte', isSfx(), (x) => setSfx(x)),
      sw('🎵', 'Musik', isMusic(), (x) => setMusic(x)),
      sw('✨', 'Effekte bei den Figuren', tfxOn(), (x) => setTfx(x)),
      sw('🔋', 'Akku sparen', ecoOn(), (x) => setEco(x)),
      sw('❄️', 'Wintermodus', xmasOn(), (x) => setXmas(x))),
      h('p', { class: 'sub' }, 'Ohne Figuren-Effekte bleiben die Figuren schlicht: keine Auren, Funken, Spuren oder Animationen. „Akku sparen“ hält zusätzlich alle Deko-Bewegungen an (Schnee, Hintergrund, Stadtverkehr, Logo-Glanz) – gespielt wird ganz normal. Der Wintermodus – Schnee auf Knöpfen und Brett, Tannen und Lichterketten – schaltet sich vom 1. Dezember bis 6. Januar von selbst ein. Hier kannst du ihn jederzeit aus- oder einschalten.'),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn good', onclick: () => closeModal('settings') }, 'Fertig')));
  }, { mw: 460 });
}

// ═════════════════════════ Anmelden & Registrieren ═════════════════════════

function avatarGrid(sel, onPick) {
  const box = h('div', { class: 'avbox' });
  for (const [title, list] of AVATAR_GROUPS) {
    const grid = h('div', { class: 'avgrid' });
    for (const a of list) grid.append(h('button', { class: 'ava' + (a === sel ? ' sel' : ''), onclick: () => { sfx.pop(); onPick(a); box.querySelectorAll('.ava').forEach((b) => b.classList.toggle('sel', b.textContent === a)); } }, a));
    box.append(h('div', { class: 'avsec' }, title), grid);
  }
  return box;
}

const AU = { mode: null, email: '', after: null, canBack: false };
function renderAuth(o = {}) {
  A.screen = 'auth';
  const legacy = PF.legacyProfiles();
  AU.mode = o.mode || AU.mode || (PF.profiles().length || !legacy.length ? (PF.profiles().length ? 'login' : 'register') : 'register');
  if (o.email !== undefined) AU.email = o.email;
  if ('after' in o) AU.after = o.after;
  if ('canBack' in o) AU.canBack = o.canBack;
  const first = legacy[0];
  const form = { email: AU.email, password: '', name: first?.name || '', avatar: first?.avatar || AVATARS[Math.floor(Math.random() * 12)], token: first?.token && tokOf(first.token).price === 0 ? first.token : TOKENS[Math.floor(Math.random() * 8)].id, legacy: first?.id || null };
  const el = $('#setup'); el.innerHTML = '';
  const err = h('div', { class: 'err', hidden: true });
  const showErr = (m) => { err.hidden = false; err.textContent = m; sfx.error(); };
  const reg = AU.mode === 'register';
  const big = avatar(form.avatar, 'xl');
  const field = (label, input, extra) => h('div', { class: 'field' }, h('label', {}, label), input, extra || null);
  const emailIn = h('input', { class: 'nm', type: 'email', value: form.email, autocomplete: 'email', autocapitalize: 'none', spellcheck: 'false', placeholder: 'name@beispiel.de', oninput: (e) => { form.email = AU.email = e.target.value.trim(); } });
  const pwIn = h('input', { class: 'nm', type: 'password', autocomplete: reg ? 'new-password' : 'current-password', placeholder: reg ? 'mindestens 6 Zeichen' : 'Passwort', oninput: (e) => { form.password = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter' && !reg) submit(); } });
  const done = () => {
    A.guest = false; A.invites = [];
    syncPresence(true); applyLook();
    const after = AU.after; AU.after = null; AU.canBack = false; AU.mode = null;
    if (after) after(); else renderHome();
  };
  let busy = false;
  const submit = async () => {
    if (busy) return;
    if (!A.server) { A.server = await serverAvailable(); if (!A.server) return showErr('Der Server ist gerade nicht erreichbar. Prüfe das Internet und versuch es noch einmal.'); }
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return showErr('Bitte gib deine E-Mail-Adresse ein.');
    if (form.password.length < (reg ? 6 : 1)) return showErr(reg ? 'Das Passwort braucht mindestens 6 Zeichen.' : 'Bitte gib dein Passwort ein.');
    if (reg && !form.name.trim()) return showErr('Wie heißt du? Gib einen Namen ein.');
    busy = true; btn.disabled = true; btn.classList.add('dim');
    try {
      if (reg) {
        const p = await PF.register({ email: form.email, password: form.password, name: form.name.trim(), avatar: form.avatar, token: form.token }, form.legacy);
        sfx.kaching(); fx.confetti(innerWidth / 2, innerHeight / 3, 60);
        toast(form.legacy ? `Willkommen, ${p.name}! Dein Fortschritt ist jetzt in deinem Konto.` : `Willkommen, ${p.name}! 🎁 ${p.coins} Taler Startguthaben`);
        if (p.admin) setTimeout(() => toast('🛠 Du bist Admin dieses Servers.'), 1800);
      } else {
        const p = await PF.login(form.email, form.password);
        sfx.pop(); toast(p.restored ? `✅ Konto wiederhergestellt, ${p.name}! Dein Fortschritt von diesem Gerät ist wieder da.` : `Hallo ${p.name}! 👋`);
      }
      done();
    } catch (x) {
      busy = false; btn.disabled = false; btn.classList.remove('dim');
      if (!reg && x.status === 404) { toast('Kein Konto mit dieser E-Mail gefunden – lege es hier neu an.', 'err'); renderAuth({ mode: 'register', email: form.email }); return; }
      showErr(x.message);
    }
  };
  const btn = h('button', { class: 'btn good xl', onclick: submit }, h('span', { class: 'ic' }, reg ? '✨' : '🔑'), reg ? 'Konto erstellen' : 'Anmelden');
  const sheet = h('div', { class: 'sheet welcome auth', style: 'max-width:620px' },
    AU.canBack || PF.profiles().length ? h('button', { class: 'icon-btn back', onclick: () => { AU.mode = null; AU.canBack = false; PF.profiles().length ? (A.screen = 'profile', renderProfile('profiles')) : renderHome(); } }, '✕') : null,
    h('div', { class: 'wl-top' }, big, h('div', {}, h('h2', {}, reg ? 'Konto erstellen' : 'Anmelden'), h('p', { class: 'sub' }, 'Mit deinem Konto sind Taler, Statistik, Shop-Käufe und Freunde sicher auf dem Server – auf jedem Gerät.'))),
    tabs([['register', '✨ Neues Konto'], ['login', '🔑 Anmelden']], AU.mode, (m) => { sfx.tap(); renderAuth({ mode: m }); }));
  if (!A.server) sheet.append(h('div', { class: 'hint-card' }, '⚠️ Der Server ist gerade nicht erreichbar. Anmelden geht nur online – der kostenlose Server braucht nach einer Pause manchmal bis zu einer Minute.'));
  sheet.append(field('E-Mail', emailIn), field('Passwort', pwIn));
  if (reg) {
    if (legacy.length) {
      const box = h('div', { class: 'legacy' });
      const opts = [...legacy.map((q) => ({ id: q.id, el: [avatar(q.avatar), h('div', {}, h('b', {}, q.name), h('small', {}, `Level ${PF.levelOf(q.xp || 0)} · ${num(q.coins || 0)} Taler · ${q.stats?.games || 0} Spiele`))] })), { id: null, el: [avatar('✨'), h('div', {}, h('b', {}, 'Neu anfangen'), h('small', {}, '300 Taler Startguthaben'))] }];
      for (const o2 of opts) box.append(h('button', { class: 'lg-opt' + (o2.id === form.legacy ? ' sel' : ''), onclick: (e) => {
        form.legacy = o2.id; sfx.pop();
        [...box.children].forEach((b) => b.classList.toggle('sel', b === e.currentTarget));
        const q = legacy.find((x) => x.id === o2.id);
        if (q) { form.name = q.name; nameIn.value = q.name; form.avatar = q.avatar; big.textContent = q.avatar; }
      } }, ...o2.el));
      sheet.append(field('Fortschritt von diesem iPad übernehmen', box));
    }
    const nameIn = h('input', { class: 'nm', maxlength: 14, value: form.name, placeholder: 'z. B. Anna', oninput: (e) => { form.name = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') submit(); } });
    const toks = h('div', { class: 'tokrow' }, TOKENS.filter((t) => t.price === 0).map((t) => h('button', { class: 'tok' + (t.id === form.token ? ' sel' : ''), style: `--c:${t.color}`, onclick: (e) => { form.token = t.id; sfx.pop(); [...toks.children].forEach((b) => b.classList.toggle('sel', b === e.currentTarget)); } }, t.emoji)));
    sheet.append(field('Dein Name (sehen die anderen)', nameIn), field('Dein Bild', avatarGrid(form.avatar, (a) => { form.avatar = a; big.textContent = a; })), field('Lieblingsfigur', toks));
  } else {
    sheet.append(h('button', { class: 'linkbtn', onclick: () => openModal('forgot', (card) => card.append(h('h3', {}, 'Passwort vergessen?'),
      h('p', { class: 'sub' }, 'Sag dem Admin von Mogul Bescheid – er kann dir im Admin-Menü ein neues Passwort setzen. Danach meldest du dich damit an und kannst es im Profil ändern.'),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn good', onclick: () => closeModal('forgot') }, 'Verstanden'))), { mw: 460 }) }, 'Passwort vergessen?'));
  }
  sheet.append(err, h('div', { class: 'row-actions' }, btn));
  if (!PF.profiles().length) sheet.append(h('button', { class: 'linkbtn center', onclick: () => { A.guest = true; AU.mode = null; renderHome(); } }, 'Erstmal ohne Konto spielen (nur an diesem iPad, ohne Taler)'));
  el.append(sheet);
  show('setup');
  setTimeout(() => (form.email ? pwIn : emailIn).focus(), 350);
}

// ═════════════════════════ Profil ═════════════════════════

const STATS = [
  ['games', '🎲', 'Spiele'], ['wins', '🏆', 'Siege'], ['rate', '📈', 'Siegquote'], ['podium', '🥇', 'Podestplätze'],
  ['bestStreak', '🔥', 'Beste Siegesserie'], ['bankrupt', '💀', 'Pleiten'], ['bought', '🏘️', 'Straßen gekauft'], ['houses', '🏠', 'Häuser gebaut'],
  ['hotels', '🏨', 'Hotels gebaut'], ['rentIn', '💰', 'Miete kassiert', fmt], ['rentMax', '💥', 'Höchste Miete', fmt], ['bestWorth', '🏦', 'Größtes Vermögen', fmt],
  ['passGo', '🚩', 'Über Los'], ['doubles', '🎯', 'Pasch gewürfelt'], ['jail', '🔒', 'Im Gefängnis'], ['cards', '🃏', 'Karten gezogen'],
  ['trades', '🤝', 'Handel abgeschlossen'], ['auctions', '🔨', 'Versteigerungen gewonnen'], ['rounds', '🔁', 'Runden gespielt'], ['earned', '🪙', 'Taler verdient'],
];
function statGrid(S) {
  const grid = h('div', { class: 'stats' });
  for (const [k, ic, label, f] of STATS) {
    const v = k === 'rate' ? (S.games ? Math.round((S.wins / S.games) * 100) + ' %' : '–') : f ? f(S[k] || 0) : num(S[k] || 0);
    grid.append(h('div', { class: 'stat' }, h('i', {}, ic), h('b', {}, v), h('small', {}, label)));
  }
  return grid;
}

const PV = { tab: 'stats', pick: false };
function renderProfile(tab) {
  A.screen = 'profile';
  if (tab) PV.tab = tab;
  const p = me(); if (!p) return renderAuth();
  const el = $('#setup'); el.innerHTML = '';
  const big = h('button', { class: 'ava xl edit', title: 'Bild ändern', onclick: () => { PV.pick = !PV.pick; renderProfile(); } }, p.avatar);
  let nameT;
  const nameIn = h('input', { class: 'nm big', value: p.name, maxlength: 14, 'aria-label': 'Name', oninput: (e) => { clearTimeout(nameT); nameT = setTimeout(() => { const v = e.target.value.trim(); if (v && v !== me().name) PF.updateProfile(p.id, { name: v }); }, 500); } });
  const head = h('div', { class: 'pf-head' }, big, h('div', { class: 'pf-main' }, nameIn, xpBar(p.xp, { big: true })), h('div', { class: 'pf-coins' }, h('small', {}, 'Taler'), coinsEl(p.coins, 'big'), h('button', { class: 'btn sm', onclick: () => renderShop() }, '🛒 Shop')));
  const sheet = h('div', { class: 'sheet wide' }, h('button', { class: 'icon-btn back', onclick: () => renderHome() }, '✕'), head);
  if (PV.pick) sheet.append(avatarGrid(p.avatar, (a) => { PV.pick = false; PF.updateProfile(p.id, { avatar: a }); renderProfile(); }));
  sheet.append(h('div', { class: 'acct' },
    h('div', { class: 'ac-mail' }, h('small', {}, 'Angemeldet als'), h('b', {}, p.email || '–'), p.admin ? h('span', { class: 'tag host' }, 'Admin') : null),
    h('div', { class: 'ac-btns' },
      p.admin ? h('button', { class: 'btn ghost sm', onclick: () => renderAdmin() }, '🛠 Admin') : null,
      h('button', { class: 'btn ghost sm', onclick: () => changePassword(p) }, '🔒 Passwort'),
      h('button', { class: 'btn ghost sm', onclick: () => confirmLogout(p) }, '🚪 Abmelden'))));
  sheet.append(h('div', { class: 'codecard' }, h('div', {}, h('small', {}, 'Dein Freundescode'), h('b', { class: 'fcode' }, p.code)), h('button', { class: 'btn ghost sm', onclick: () => shareCode(p) }, '🔗 Teilen'), h('button', { class: 'btn ghost sm', onclick: () => renderFriends() }, '👥 Freunde')));
  sheet.append(tabs([['stats', '📊 Statistik'], ['history', '🕑 Letzte Spiele'], ['profiles', '👤 Konten']], PV.tab, (t) => { sfx.tap(); renderProfile(t); }));
  if (PV.tab === 'stats') {
    sheet.append(statGrid(p.stats));
    if (!p.stats.games) sheet.append(h('p', { class: 'sub', style: 'text-align:center;margin-top:12px' }, 'Spiele eine Partie zu Ende – dann füllt sich deine Statistik.'));
  } else if (PV.tab === 'history') {
    if (!p.history.length) sheet.append(h('div', { class: 'empty' }, 'Noch keine beendeten Spiele.'));
    for (const g of p.history) {
      sheet.append(h('div', { class: 'hist' }, h('span', { class: 'hp' }, g.place === 1 ? '🏆' : g.place === 2 ? '🥈' : g.place === 3 ? '🥉' : `${g.place}.`),
        h('div', { class: 'hm' }, h('b', {}, `${g.place}. von ${g.n}`, h('small', {}, ` · ${g.rounds} Runden`)), h('small', {}, 'gegen ' + g.vs.join(', '))),
        h('span', { class: 'hc' }, coinsEl(g.coins)), h('small', { class: 'hd' }, new Date(g.t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }))));
    }
  } else {
    sheet.append(h('p', { class: 'sub' }, 'Konten, die auf diesem iPad angemeldet sind. Beim Spiel am selben iPad wählt jeder Platz sein Konto.'));
    const list = h('div', { class: 'plist' });
    for (const q of PF.profiles()) {
      const active = q.id === p.id, exp = PF.isExpired(q.id);
      list.append(h('div', { class: 'prof' + (active ? ' on' : '') }, avatar(q.avatar), h('div', { class: 'pm' }, h('b', {}, q.name), h('small', {}, `${q.email} · Level ${PF.levelOf(q.xp)} · ${num(q.coins)} Taler`)),
        exp ? h('button', { class: 'btn sm bad', onclick: () => { PF.setActive(q.id); renderAuth({ mode: 'login', email: q.email, canBack: true }); } }, 'Neu anmelden')
          : active ? h('span', { class: 'tag on' }, 'aktiv')
            : h('button', { class: 'btn sm blue', onclick: () => { PF.setActive(q.id); A.invites = []; syncPresence(true); sfx.pop(); toast(`Hallo ${q.name}!`); renderProfile(); } }, 'Wechseln'),
        h('button', { class: 'icon-btn sm del', title: 'Konto löschen', 'aria-label': `${q.name} löschen`, onclick: () => confirmDelete(q) }, '🗑')));
    }
    sheet.append(list, h('div', { class: 'row-actions' },
      h('button', { class: 'btn good', onclick: () => renderAuth({ mode: 'register', email: '', canBack: true, after: () => renderProfile('profiles') }) }, '＋ Neues Konto'),
      h('button', { class: 'btn blue', onclick: () => renderAuth({ mode: 'login', email: '', canBack: true, after: () => renderProfile('profiles') }) }, '🔑 Weiteres Konto anmelden')));
  }
  el.append(sheet);
  show('setup');
}

// Konto löschen – auch wenn es nicht das aktive ist oder die Anmeldung abgelaufen ist
function confirmDelete(q) {
  const exp = PF.isExpired(q.id);
  const f = { pw: '', sure: false };
  const err = h('div', { class: 'err', hidden: true });
  const after = () => { A.invites = []; syncPresence(true); applyLook(); if (me()) renderProfile('profiles'); else renderAuth({ mode: 'login' }); };
  openModal('delacc', (card) => {
    card.append(h('div', { class: 'delhead' }, avatar(q.avatar, 'big'), h('div', {}, h('h3', {}, `${q.name} löschen?`), h('small', {}, `${q.email} · Level ${PF.levelOf(q.xp)} · ${num(q.coins)} Taler`))));
    // 1) Nur vom Gerät entfernen
    card.append(h('div', { class: 'delopt' },
      h('div', {}, h('b', {}, '📱 Nur von diesem iPad entfernen'), h('small', {}, 'Das Konto bleibt erhalten. Man kann sich jederzeit wieder mit E-Mail und Passwort anmelden.')),
      h('button', { class: 'btn blue', onclick: () => { PF.forget(q.id); closeModal('delacc'); sfx.pop(); toast(`${q.name} wurde von diesem iPad entfernt.`); after(); } }, 'Entfernen')));
    // 2) Endgültig löschen
    const pw = exp ? h('input', { class: 'nm', type: 'password', placeholder: 'Passwort dieses Kontos', autocomplete: 'current-password', value: f.pw, oninput: (e) => { f.pw = e.target.value; } }) : null;
    const del = h('button', { class: 'btn bad', onclick: async () => {
      if (!f.sure) { f.sure = true; del.textContent = 'Wirklich löschen!'; del.classList.add('pulse'); sfx.error(); return; }
      if (exp && !f.pw) { err.hidden = false; err.textContent = 'Bitte gib das Passwort ein.'; return; }
      del.disabled = true;
      try { await PF.deleteAccount(q.id, exp ? f.pw : null); closeModal('delacc'); sfx.pop(); toast(`🗑 Konto ${q.name} wurde endgültig gelöscht.`); after(); }
      catch (x) {
        del.disabled = false;
        if (x.status === 401 && !exp) { PF.forget(q.id); closeModal('delacc'); toast('Anmeldung war abgelaufen – das Konto wurde von diesem iPad entfernt. Zum endgültigen Löschen bitte neu anmelden.', 'err'); after(); return; }
        err.hidden = false; err.textContent = x.message; sfx.error();
      }
    } }, 'Endgültig löschen');
    card.append(h('div', { class: 'delopt danger' },
      h('div', {}, h('b', {}, '🗑 Konto endgültig löschen'), h('small', {}, 'Taler, Level, Käufe, Freunde und Statistiken sind dann für immer weg. Das kann man nicht rückgängig machen.'), pw ? h('div', { class: 'field', style: 'margin:6px 0 0' }, pw) : null),
      del), err,
      h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('delacc') }, 'Abbrechen')));
  }, { mw: 540 });
}

function confirmLogout(p) {
  const n = PF.pending();
  openModal('logout', (card) => card.append(h('h3', {}, `${p.name} abmelden?`),
    h('p', { class: 'sub' }, 'Dein Konto bleibt auf dem Server – du kannst dich jederzeit mit E-Mail und Passwort wieder anmelden.' + (n ? ' ⚠️ Einige Änderungen sind noch nicht beim Server angekommen.' : '')),
    h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('logout') }, 'Abbrechen'),
      h('button', { class: 'btn bad', onclick: async () => { closeModal('logout'); await PF.logout(p.id); A.invites = []; syncPresence(true); applyLook(); toast('Abgemeldet.'); if (me()) renderProfile('profiles'); else renderAuth({ mode: 'login' }); } }, 'Abmelden'))), { mw: 460 });
}

function changePassword(p) {
  const f = { old: '', pw: '' };
  const err = h('div', { class: 'err', hidden: true });
  openModal('pw', (card) => card.append(h('h3', {}, '🔒 Passwort ändern'),
    h('div', { class: 'field' }, h('label', {}, 'Altes Passwort'), h('input', { class: 'nm', type: 'password', autocomplete: 'current-password', oninput: (e) => { f.old = e.target.value; } })),
    h('div', { class: 'field' }, h('label', {}, 'Neues Passwort'), h('input', { class: 'nm', type: 'password', autocomplete: 'new-password', placeholder: 'mindestens 6 Zeichen', oninput: (e) => { f.pw = e.target.value; } })),
    err,
    h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('pw') }, 'Abbrechen'),
      h('button', { class: 'btn good', onclick: async () => {
        try { await PF.changePassword(p.id, f.old, f.pw); closeModal('pw'); sfx.pop(); toast('Passwort geändert ✓'); }
        catch (x) { err.hidden = false; err.textContent = x.message; sfx.error(); }
      } }, 'Speichern'))), { mw: 460 });
}

async function shareCode(p) {
  const text = `Füg mich bei Mogul als Freund hinzu! Mein Freundescode: ${p.code}`;
  try { if (navigator.share) await navigator.share({ title: 'Mogul', text, url: location.origin + location.pathname + '?f=' + p.code }); else { await navigator.clipboard.writeText(p.code); toast('Code kopiert!'); } }
  catch { toast(`Dein Code: ${p.code}`); }
}

// ═════════════════════════ Shop ═════════════════════════

const SV = { cat: 'token', filter: 'all', gift: false };
const PREMIUM = { id: 'premium', name: '💶 Premium' };
const rarOf = (it) => (it.eur && !it.secret ? PREMIUM : rarityOf(it.price));
function preview(cat, it, p) {
  switch (cat) {
    case 'token': return pawn(it.id, p.equip.skin, it.color);
    case 'skin': return pawn(p.token, it.id, tokOf(p.token).color);
    case 'board': return h('div', { class: `bprev brd-${it.id}` }, Array.from({ length: 9 }, (_, i) => h('i', { class: i === 4 ? 'c' : '' }, i === 4 ? h('span', {}, 'M') : null)));
    case 'table': return h('div', { class: `tprev tbl-${it.id}` });
    case 'sticker': return h('div', { class: 'stk', html: stickerHtml(it.id) });
    case 'dice': return h('div', { class: `dprev dice-${it.id}` }, h('div', { class: 'face' }, [1, 3, 5, 7, 9].map((c) => h('b', { style: `grid-area:${Math.ceil(c / 3)}/${((c - 1) % 3) + 1}` }))));
    default: return h('div');
  }
}
const equipped = (p, cat, id) => (cat === 'token' ? p.token === id : p.equip[cat] === id);

// Tägliche Truhe (Beta)
function chestButton(p, mini = false) {
  const ready = PF.chestReady(p);
  const go = () => (A.server ? openChest({ me, preview, onChange: () => { applyLook(); if (A.screen === 'home') renderHome(); else if (A.screen === 'shop') renderShop(); } }) : needServer());
  if (mini) return h('button', { class: 'chipbtn chest-mini' + (ready ? ' ready' : ''), onclick: go }, '🎁 Truhe', ready ? h('span', { class: 'newdot' }) : null);
  return h('button', { class: 'btn chestbtn' + (ready ? ' ready' : ''), onclick: go },
    h('span', { class: 'ic' }, '🎁'), 'Tägliche Truhe', h('em', { class: 'beta' }, 'BETA'),
    h('small', {}, ready ? 'Bereit – heute noch nicht geöffnet!' : 'Heute schon geöffnet – morgen wieder'));
}

function renderShop(cat) {
  A.screen = 'shop';
  if (cat) SV.cat = cat;
  const p = me(); if (!p) return renderAuth();
  applyLook();
  const el = $('#setup'); el.innerHTML = '';
  const C = PF.CATALOG[SV.cat];
  const sheet = h('div', { class: 'sheet wide shop' }, h('button', { class: 'icon-btn back', onclick: () => renderHome() }, '✕'),
    h('div', { class: 'shop-head' }, h('div', {}, h('h2', {}, '🛒 Shop ', chestButton(p, true)), h('p', { class: 'sub' }, 'Taler gibt es nach jeder Partie – höchstens 50: fürs Mitspielen, Gewinnen, Kaufen und Bauen.')), coinsEl(p.coins, 'big')),
    tabs(Object.entries(PF.CATALOG).map(([k, c]) => [k, `${c.icon} ${c.title}`]), SV.cat, (k) => { sfx.tap(); renderShop(k); }));
  const all = Object.entries(PF.CATALOG).flatMap(([k, c]) => c.items.map((i) => [k, i]));
  const have = all.filter(([k, i]) => PF.owns(p, k, i.id)).length;
  const seg = (k, label) => h('button', { class: SV.filter === k ? 'on' : '', onclick: () => { SV.filter = k; sfx.tap(); renderShop(); } }, label);
  sheet.append(h('div', { class: 'shop-bar' },
    h('div', { class: 'seg' }, seg('all', 'Alle'), seg('afford', '💰 Leistbar'), seg('own', '✓ Meine'), seg('top', '🔥 Legendär+')),
    h('button', { class: 'giftmode-btn' + (SV.gift ? ' on' : ''), onclick: () => { if (!SV.gift && !A.server) return needServer(); SV.gift = !SV.gift; sfx.tap(); renderShop(); } }, SV.gift ? '✓ Verschenken an' : '🎁 Verschenken'),
    h('div', { class: 'prog' }, `📦 Sammlung: ${have} / ${all.length}`)));
  const items = [...C.items].sort((x, y) => x.price - y.price).filter((it) => {
    const own = PF.owns(p, SV.cat, it.id);
    return SV.filter === 'afford' ? !own && p.coins >= it.price : SV.filter === 'own' ? own : SV.filter === 'top' ? it.price >= 20000 : true;
  });
  let lastR = null, grid = null;
  for (const it of items) {
    const own = PF.owns(p, SV.cat, it.id), on = equipped(p, SV.cat, it.id), r = rarOf(it);
    if (SV.gift && !(it.price > 0)) continue; // Standard-Sachen hat jeder schon
    if (r.id !== lastR) { lastR = r.id; sheet.append(h('div', { class: 'shop-sec' }, h('span', { class: `rtag r-${r.id}` }, r.name), r.id === 'secret' ? h('small', { class: 'sec-hint' }, 'Nur mit Echtgeld – was es ist, siehst du erst nach dem Kauf') : r.id === 'premium' ? h('small', { class: 'sec-hint' }, 'Nur mit Echtgeld') : null)); grid = h('div', { class: 'sgrid' }); sheet.append(grid); }
    if (it.secret && (!own || SV.gift)) {
      // Geheim: keine Vorschau, kein Name – nur ein Fragezeichen und der Preis
      grid.append(h('button', { class: 'sitem r-secret secret', onclick: () => (SV.gift ? giftFlow(SV.cat, it) : payBuy(SV.cat, it)) },
        h('div', { class: 'sprev' }, h('div', { class: 'secretq' }, h('span', {}, '?'))),
        h('b', {}, 'Geheime Figur'), h('small', {}, 'Streng geheim – Überraschung!'),
        h('div', { class: 'sfoot' }, h('span', { class: 'eur' }, eurText(it.eur)))));
      continue;
    }
    grid.append(h('button', { class: `sitem r-${r.id} it-${it.id}` + (own ? ' own' : '') + (on ? ' on' : '') + (!own && p.coins < it.price ? ' poor' : ''), onclick: () => shopClick(SV.cat, it) },
      SV.filter !== 'all' && it.price > 0 ? h('span', { class: 'rar' }, r.name) : null,
      h('div', { class: 'sprev' }, preview(SV.cat, it, p)),
      h('b', {}, it.name),
      it.desc ? h('small', {}, it.desc) : null,
      h('div', { class: 'sfoot' }, SV.gift ? h('span', { class: 'tag gift' }, '🎁 ', it.eur ? eurText(it.eur) : coinsEl(it.price)) : on ? h('span', { class: 'tag on' }, '✓ Ausgewählt') : own ? h('span', { class: 'tag' }, SV.cat === 'sticker' ? '✓ Gehört dir' : 'Auswählen') : it.eur ? h('span', { class: 'eur' }, eurText(it.eur)) : coinsEl(it.price))));
  }
  if (!items.length) sheet.append(h('div', { class: 'empty', style: 'text-align:center;padding:30px 0;opacity:.8' }, SV.filter === 'afford' ? 'Gerade nichts Neues leistbar – spiel ein paar Runden! 🎲' : 'Nichts da.'));
  const hint = SV.gift ? '🎁 Tippe auf etwas, um es einem Freund zu schenken. Es wird neu gekauft – deine eigenen Sachen behältst du.' : SV.cat === 'sticker' ? '🏷️ Gekaufte Sticker sendest du mit dem 🏷️-Knopf im Spiel-Chat und in Nachrichten.' : SV.cat === 'board' || SV.cat === 'table' ? 'Brett und Tisch siehst du auf deinem Gerät.' : SV.cat === 'dice' ? '🎲 Deine Würfel sehen alle Mitspieler, wenn du würfelst!' : 'Deine Figur und ihre Oberfläche sehen auch deine Mitspieler.';
  sheet.append(h('p', { class: 'sub', style: 'text-align:center;margin-top:12px' }, hint));
  el.append(sheet);
  show('setup');
}

const eurText = (cents) => (cents / 100).toFixed(2).replace('.', ',') + ' €';
// Echtgeld-Kauf (geheime Figur, Sticker – auch als Geschenk): Hinweise zum digitalen Inhalt, dann weiter zu Stripe
function payBuy(cat, it, to = null) {
  const p = me();
  if (!A.server) return needServer();
  let agree = false;
  const label = `${eurText(it.eur)} bezahlen`;
  const go = h('button', { class: 'btn good dim', onclick: async () => {
    if (!agree) { sfx.error(); toast('Bitte bestätige zuerst den Hinweis.', 'err'); return; }
    go.disabled = true; go.textContent = 'Einen Moment …';
    try {
      await PF.flush().catch(() => {});
      const r = await PF.payCheckout(p.id, cat, it.id, to?.code);
      ls.set('mogul.payBack', A.screen); location.href = r.url;
    } catch (e) { go.disabled = false; go.textContent = label; toast(e.message, 'err'); sfx.error(); }
  } }, label);
  const what = it.secret ? 'Geheime Figur' : it.name;
  openModal('secret', (card) => card.append(
    h('div', { class: 'buybox' }, h('div', { class: 'sprev big' }, it.secret ? h('div', { class: 'secretq' }, h('span', {}, '?')) : preview(cat, it, p)),
      h('h3', {}, to ? `🎁 ${what} für ${to.name}` : what),
      h('p', { class: 'sub' }, it.secret ? (to ? `Eine ganz besondere, animierte Figur – auch du erfährst nicht, was es ist. ${to.name} sieht es beim Auspacken.` : 'Eine ganz besondere, animierte Figur. Was es ist, erfährst du erst nach dem Kauf.') : it.desc || ''),
      h('p', { class: 'sub' }, h('b', {}, eurText(it.eur)), ' · einmalig, kein Abo · sicher bezahlen über Stripe (Karte, Apple Pay, Google Pay …)')),
    h('label', { class: 'agree' }, h('input', { type: 'checkbox', onchange: (e) => { agree = e.target.checked; go.classList.toggle('dim', !agree); } }),
      h('span', {}, `Ich möchte, dass ${to ? 'das Geschenk' : it.secret ? 'die Figur' : 'der Artikel'} sofort nach der Zahlung freigeschaltet wird, und weiß, dass mein Widerrufsrecht damit erlischt. Bist du unter 18, frag bitte vorher deine Eltern.`)),
    h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('secret') }, 'Abbrechen'),
      to ? null : h('button', { class: 'btn ghost', onclick: () => { closeModal('secret'); giftFlow(cat, it); } }, '🎁 Verschenken'), go)), { mw: 440 });
}
// Verschenken: Freund wählen, dann neu kaufen (Taler oder Echtgeld) – der Freund bekommt es direkt
function giftFlow(cat, it) {
  const p = me();
  if (!A.server) return needServer();
  if (!p.friends.length) { sfx.error(); toast('Füge erst Freunde hinzu – nur Freunden kannst du etwas schenken.', 'err'); return; }
  const G = { to: null, has: null, busy: false };
  const pick = async (f) => {
    G.to = f; G.has = null; sfx.tap(); draw();
    try { const r = await PF.giftCheck(p.id, f.code, `${cat}:${it.id}`); if (G.to === f) { G.has = r.has; draw(); } } catch (e) { toast(e.message, 'err'); }
  };
  const send = async () => {
    if (!G.to || G.has !== false || G.busy) return;
    if (it.eur) { closeModal('gift'); return payBuy(cat, it, G.to); }
    if (p.coins < it.price) { sfx.error(); toast(`Dir fehlen noch ${num(it.price - p.coins)} Taler.`, 'err'); return; }
    G.busy = true; draw();
    try {
      const r = await PF.giftBuy(p.id, G.to.code, cat, it.id);
      closeModal('gift'); sfx.kaching(); fx.confetti(innerWidth / 2, innerHeight / 2, 60);
      toast(`🎁 ${r.name} ist bei ${r.to} angekommen!`); renderShop();
    } catch (e) { G.busy = false; draw(); sfx.error(); toast(e.message, 'err'); }
  };
  const draw = () => openModal('gift', (card) => {
    card.innerHTML = '';
    card.append(h('div', { class: 'buybox' }, h('div', { class: 'sprev big' }, it.secret ? h('div', { class: 'secretq' }, h('span', {}, '?')) : preview(cat, it, p)),
      h('h3', {}, `🎁 ${it.secret ? 'Geheime Figur' : it.name} verschenken`),
      h('p', { class: 'sub' }, 'Wird neu gekauft und direkt verschickt – du musst es selbst nicht haben. Preis: ', h('b', {}, it.eur ? eurText(it.eur) : `${num(it.price)} Taler`))),
      h('h5', {}, 'An wen?'),
      h('div', { class: 'gift-friends' }, p.friends.map((f) => h('button', { class: 'gfr' + (G.to === f ? ' on' : ''), onclick: () => pick(f) }, avatar(f.avatar, 'sm'), h('span', {}, f.name || f.code)))),
      G.to ? h('p', { class: 'sub gift-state' }, G.has === null ? 'Prüfe …' : G.has ? `😕 ${G.to.name} hat das schon – such etwas anderes aus.` : `✓ ${G.to.name} hat das noch nicht.`) : h('p', { class: 'sub gift-state' }, 'Wähle einen Freund.'),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('gift') }, 'Abbrechen'),
        h('button', { class: 'btn good' + (G.to && G.has === false && !G.busy ? '' : ' dim'), onclick: send }, G.busy ? 'Einen Moment …' : it.eur ? `Weiter (${eurText(it.eur)})` : h('span', {}, coinsEl(it.price), ' Schenken'))));
  }, { mw: 460 });
  draw();
}
// Zurück von Stripe: Zahlung prüfen und feierlich enthüllen (bzw. Geschenk bestätigen)
async function paidReturn(session) {
  try {
    let r = null;
    for (let k = 0; k < 5; k++) { r = await PF.payConfirm(session); if (r.ok) break; await new Promise((ok) => setTimeout(ok, 2000)); }
    if (!r?.ok) { toast(r?.msg || 'Die Zahlung ist noch nicht bestätigt – schau gleich nochmal in den Shop.', 'err'); return; }
    const [cat, id] = r.item.split(':'), it = PF.CATALOG[cat].items.find((x) => x.id === id), p = me();
    applyLook();
    const gift = r.gift;
    const pv = gift && it.secret ? h('div', { class: 'secretq' }, h('span', {}, '🎁')) : cat === 'token' ? pawn(id, p?.equip?.skin || 'silver', it.color) : preview(cat, it, p);
    const msg = gift ? `Dein Geschenk ist bei ${gift} angekommen. Danke für deine Unterstützung! 💛`
      : cat === 'token' ? 'Die Figur gehört jetzt dir und ist schon ausgewählt. Danke für deine Unterstützung! 💛'
      : cat === 'sticker' ? 'Den Sticker kannst du jetzt mit dem 🏷️-Knopf im Spiel-Chat und in Nachrichten senden. Danke für deine Unterstützung! 💛'
      : 'Gehört jetzt dir. Danke für deine Unterstützung! 💛';
    openModal('reveal', (card) => card.append(h('div', { class: 'buybox reveal' },
      h('div', { class: 'sprev big' }, pv),
      h('h3', {}, gift ? '🎁 Geschenk verschickt!' : `🎉 ${it.name}!`), gift ? null : h('p', { class: 'sub' }, it.desc || ''), h('p', { class: 'sub' }, msg)),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn good', onclick: () => closeModal('reveal') }, 'Juhu!'))), { mw: 420 });
    sfx.kaching(); fx.fireworks(6); fx.confetti(innerWidth / 2, innerHeight / 2, 90);
    if (A.screen === 'shop') renderShop(); else if (A.screen === 'home') renderHome();
  } catch (e) { toast(e.message, 'err'); }
}
// Sticker-Knopf im Chat: zum Shop springen (nicht mitten im Spiel)
window.addEventListener('mogul:shop', (e) => {
  if (A.inGame) { toast('🏷️ Den Sticker findest du nach dem Spiel im Shop unter „Sticker“.'); return; }
  closeAllModals(); renderShop(e.detail || 'sticker');
});

function shopClick(cat, it) {
  const p = me();
  if (SV.gift) return giftFlow(cat, it);
  if (it.eur && !PF.owns(p, cat, it.id)) return payBuy(cat, it);
  if (cat === 'sticker') { sfx.pop(); toast('🏷️ Gehört dir! Senden kannst du ihn mit dem 🏷️-Knopf im Chat und in Nachrichten.'); return; }
  if (PF.owns(p, cat, it.id)) { PF.equip(p, cat, it.id); sfx.pop(); applyLook(); renderShop(); return; }
  if (p.coins < it.price) { sfx.error(); toast(`Dir fehlen noch ${num(it.price - p.coins)} Taler – spiel eine Runde!`, 'err'); return; }
  openModal('buy', (card) => card.append(
    h('div', { class: 'buybox' }, h('div', { class: 'sprev big' }, preview(cat, it, p)), h('h3', {}, `${it.name} kaufen?`), h('p', { class: 'sub' }, 'Danach hast du noch ', h('b', {}, num(p.coins - it.price)), ' Taler.')),
    h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('buy') }, 'Abbrechen'),
      A.server ? h('button', { class: 'btn ghost', onclick: () => { closeModal('buy'); giftFlow(cat, it); } }, '🎁 Verschenken') : null,
      h('button', { class: 'btn good', onclick: () => {
        const e = PF.buy(p, cat, it.id); closeModal('buy');
        if (e) { toast(e, 'err'); return; }
        PF.equip(p, cat, it.id); applyLook(); sfx.kaching(); fx.confetti(innerWidth / 2, innerHeight / 2, 50);
        if (it.price >= 20000) { fx.fireworks(4); toast(`✨ ${rarityOf(it.price).name}er Gegenstand freigeschaltet!`); }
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
  const p = me(); if (!p) return renderAuth();
  const el = $('#setup'); el.innerHTML = '';
  const sheet = h('div', { class: 'sheet wide friends' }, h('button', { class: 'icon-btn back', onclick: () => { if (A.remote && A.room && !A.room.started) { A.screen = 'lobby'; renderLobby(); } else renderHome(); } }, '✕'),
    h('h2', {}, '👥 Freunde'), h('p', { class: 'sub' }, 'Füge Freunde mit ihrem Code hinzu und lade sie in deinen Raum ein.'));
  if (!A.server) { sheet.append(h('div', { class: 'hint-card' }, 'Freunde und Einladungen funktionieren nur mit dem Online-Server.')); }
  const codeIn = h('input', { class: 'nm code6', maxlength: 6, placeholder: 'CODE', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', oninput: (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); } });
  const add = async () => { if (await addFriendFlow(codeIn.value)) renderFriends(); };
  sheet.append(h('div', { class: 'fr-top' },
    h('div', { class: 'codecard' }, h('div', {}, h('small', {}, 'Dein Freundescode'), h('b', { class: 'fcode' }, p.code)), h('span', { class: 'dot ' + (presence.up ? 'on' : 'off'), title: presence.up ? 'verbunden' : 'nicht verbunden' }), h('button', { class: 'btn ghost sm', onclick: () => shareCode(p) }, '🔗 Teilen')),
    h('div', { class: 'addfr' }, codeIn, h('button', { class: 'btn good sm', onclick: add }, '＋ Hinzufügen'))));
  const reqs = PF.requests(p);
  if (reqs.length) {
    const box = h('div', { class: 'fr-sec' }, h('h5', {}, 'Freundschaftsanfragen'));
    for (const r of reqs) box.append(h('div', { class: 'frow req' }, avatar(r.from.avatar), h('div', { class: 'fm' }, h('b', {}, r.from.name || r.from.code), h('small', {}, `möchte dein Freund sein · ${r.from.code}`)),
      h('button', { class: 'btn sm ghost', onclick: () => { PF.declineRequest(p, r.from.code); renderFriends(); } }, 'Ablehnen'),
      h('button', { class: 'btn sm good', onclick: async () => { await addFriendFlow(r.from.code, r.from); renderFriends(); } }, 'Annehmen')));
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
    else if (st.s?.playing && st.s.watch && !A.inGame) row.append(h('button', { class: 'btn sm watch', onclick: () => watchGame(st.s.watch, f.name) }, '👀 Zuschauen'));
    else if (st.cls === 'on' && !A.remote) row.append(h('button', { class: 'btn sm blue', onclick: () => createAndInvite(f) }, '🎲 Spielen'));
    if (A.server) row.append(h('button', { class: 'icon-btn sm', title: 'Nachricht schreiben', onclick: () => openMessages(f.code) }, '💬'));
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
  if (!p) return { players: [{ name: 'Spieler 1', token: 'car', bot: false, pid: null }, { name: 'Spieler 2', token: 'hat', bot: false, pid: null }], opts: { ...DEFAULT_OPTS } };
  const second = PF.profiles().find((q) => q.id !== p.id);
  return { players: [seatFromProfile(p), second ? seatFromProfile(second) : { name: 'Spieler 2', token: p.token === 'hat' ? 'car' : 'hat', bot: false, pid: null }], opts: { ...DEFAULT_OPTS } };
}

const segment = (opts, value, onPick, lock = false) => h('div', { class: 'seg' + (lock ? ' lock' : '') }, opts.map(([v, label]) => h('button', { class: v === value ? 'on' : '', onclick: () => { sfx.tap(); onPick(v); } }, label)));

// Team-Abzeichen: zeigt das Team und wechselt es beim Antippen
function teamChip(n, team, onPick, can = true) {
  const T = TEAMS[team] || TEAMS[0];
  return h('button', { class: 'teamchip' + (can ? '' : ' lock'), style: `--tc:${T.color}`, title: can ? 'Team wechseln' : T.name, onclick: (e) => { e.stopPropagation(); if (!can) return; sfx.pop(); onPick((team + 1) % n); } }, T.emoji, h('span', {}, T.name.replace('Team ', '')));
}

// Schnellwahl für Teamspiele: [Teams, Spieler pro Team]
const PRESETS = [[2, 2, '⚔️ 2v2'], [2, 3, '⚔️ 3v3'], [3, 2, '⚔️ 2v2v2'], [3, 3, '⚔️ 3v3v3']];
function presetOf(o, teams) {
  if (!(o.teams >= 2) || !teams) return null;
  const size = teams.length / o.teams;
  if (!Number.isInteger(size) || teams.some((t) => teams.filter((x) => x === t).length !== size)) return null;
  const p = PRESETS.find(([T, S]) => T === o.teams && S === size);
  return p ? p[2] : null;
}
function optionsBlock(o, onChange, lock = false, preset = null) {
  return h('div', { class: 'opts' },
    h('div', { class: 'opt' }, h('label', {}, 'Modus'), segment([[0, '👤 Solo'], [2, '👥 2 Teams'], [3, '3 Teams'], [4, '4 Teams']], o.teams || 0, (v) => onChange({ teams: v }), lock)),
    preset ? h('div', { class: 'opt' }, h('label', {}, 'Teamspiel-Schnellwahl'), h('small', { class: 'opt-hint' }, 'Stellt Teams ein und füllt mit Computergegnern auf'), segment(PRESETS.map(([, , l]) => [l, l]), presetOf(o, preset.teams), (l) => { const [T, S] = PRESETS.find((p) => p[2] === l); preset.pick(T, S); }, lock)) : null,
    o.teams >= 2 ? h('p', { class: 'sub teamhint' }, '👥 Teammodus: mietfrei bei Teamkollegen, gemeinsame Farbgruppen, Geld schicken, Straßen bleiben im Team – gewonnen hat das Team, das übrig bleibt. Tippe auf das Team-Abzeichen, um Spieler einzuteilen.') : null,
    h('div', { class: 'opt' }, h('label', {}, 'Startkapital'), segment([[1000, '1.000 \uE000'], [1500, '1.500 \uE000'], [2500, '2.500 \uE000']], o.cash, (v) => onChange({ cash: v }), lock)),
    h('div', { class: 'opt wide' }, h('label', {}, 'Spieldauer'), segment([['fast', '⚡ Schnell'], [0, '💀 Bis Pleite'], [20, '20 Runden'], [40, '40 Runden']], o.fast ? 'fast' : o.rounds, (v) => onChange(v === 'fast' ? { fast: true, rounds: 0 } : { fast: false, rounds: v }), lock)),
    o.fast ? h('p', { class: 'sub teamhint fasthint' }, '⚡ Schnellmodus · ca. 10–15 Minuten: Alle starten mit 2 geschenkten Straßen, Los bringt das doppelte Gehalt und alles läuft flotter. Nach 12 Minuten Spielzeit wird die Runde zu Ende gespielt – dann gewinnt das größte Vermögen.') : null,
    h('div', { class: 'opt' }, h('label', {}, 'Los-Geld'), h('small', { class: 'opt-hint' }, o.go200 ? 'Wie früher: 200 pro Runde' : 'Neu: 400 pro Runde über Los'), segment([[false, '💰 400'], [true, '200 klassisch']], !!o.go200, (v) => onChange({ go200: v }), lock)),
    h('div', { class: 'opt' }, h('label', {}, 'Frei Parken'), h('small', { class: 'opt-hint' }, o.jackpot ? 'Steuern & Strafen landen im Topf' : 'Frei Parken bringt nichts'), segment([[true, '💰 Jackpot'], [false, 'Nichts']], o.jackpot, (v) => onChange({ jackpot: v }), lock)),
    h('div', { class: 'opt' }, h('label', {}, 'Häuser bauen'), h('small', { class: 'opt-hint' }, o.freeBuild !== false ? 'Jederzeit & unbegrenzt' : 'Nur mit ganzer Farbgruppe'), segment([[true, '🏗️ Frei'], [false, 'Klassisch']], o.freeBuild !== false, (v) => onChange({ freeBuild: v }), lock)),
    h('div', { class: 'opt' }, h('label', {}, '⭐ Sonderkarten'), segment([[true, '⭐ An'], [false, 'Aus']], !!o.special, (v) => onChange({ special: v }), lock)),
    o.special ? h('p', { class: 'sub teamhint special' }, '⭐ Sonderkarten mischen sich unter Gemeinschafts- und Ereigniskarten: Turbo-Boost, Taschendieb, Robin Hood, Platztausch, Mietschutz-Schild, Mietverdoppler, Teleporter, Börsencrash, Eiszeit und mehr.') : null);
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
    sheet.append(h('div', { class: 'seat', style: `--c:${tokOf(q.token).color}${L.opts.teams >= 2 ? `;--tc:${TEAMS[q.team ?? i % L.opts.teams].color}` : ''}` },
      q.bot ? h('div', { class: 'ava' }, '🤖') : h('button', { class: 'ava' + (prof ? '' : ' guest'), title: 'Profil wählen', onclick: cycleProfile }, prof ? prof.avatar : '👤'),
      h('button', { class: 'tok', style: `--c:${tokOf(q.token).color}`, 'aria-label': 'Figur wechseln', onclick: () => { sfx.pop(); const k = pool.findIndex((t) => t.id === q.token); q.token = pool[(k + 1) % pool.length].id; renderLocalSetup(); } }, tokOf(q.token).emoji),
      prof ? h('div', { class: 'who' }, prof.name, h('small', {}, `Level ${PF.levelOf(prof.xp)} · Profil`))
        : h('input', { class: 'nm', value: q.name, maxlength: 14, 'aria-label': 'Name', oninput: (e) => { q.name = e.target.value; } }),
      h('button', { class: 'icon-btn' + (q.bot ? '' : ' off'), title: 'Computergegner', style: 'width:54px', onclick: () => { q.bot = !q.bot; q.pid = null; if (q.bot) q.name = BOT_NAMES.find((n) => !L.players.some((x) => x.name === n)) || 'Bot'; else q.name = `Spieler ${i + 1}`; sfx.tap(); renderLocalSetup(); } }, q.bot ? '🤖' : '👤'),
      L.opts.teams >= 2 ? teamChip(L.opts.teams, q.team ?? i % L.opts.teams, (t) => { q.team = t; renderLocalSetup(); }) : null,
      L.players.length > 2 ? h('button', { class: 'icon-btn', onclick: () => { L.players.splice(i, 1); renderLocalSetup(); } }, '🗑') : null));
  });
  const addPlayer = (bot) => {
    const used = new Set(L.players.map((x) => x.token));
    const name = bot ? (BOT_NAMES.find((n) => !L.players.some((x) => x.name === n)) || 'Bot') : `Spieler ${L.players.length + 1}`;
    const nt = L.opts.teams || 0, cnt = (t) => L.players.filter((x, k) => (x.team ?? k % nt) === t).length;
    L.players.push({ name, token: TOKENS.find((t) => !used.has(t.id)).id, bot, pid: null, team: nt >= 2 ? [...Array(nt).keys()].sort((x, y) => cnt(x) - cnt(y))[0] : undefined }); sfx.pop(); renderLocalSetup();
  };
  if (L.players.length < MAX_PLAYERS) sheet.append(h('div', { style: 'display:flex;gap:10px;margin-top:6px' },
    h('button', { class: 'btn ghost sm', style: 'flex:1', onclick: () => addPlayer(false) }, '＋ 👤 Spieler'),
    h('button', { class: 'btn ghost sm', style: 'flex:1', onclick: () => addPlayer(true) }, '＋ 🤖 Computergegner')));
  else sheet.append(h('p', { class: 'sub', style: 'text-align:center;margin-top:6px' }, `Maximal ${MAX_PLAYERS} Spieler`));
  sheet.append(optionsBlock(L.opts, (patch) => {
    Object.assign(L.opts, patch);
    if ('teams' in patch) L.players.forEach((q, k) => { q.team = patch.teams >= 2 ? k % patch.teams : undefined; });
    renderLocalSetup();
  }, false, { teams: L.opts.teams >= 2 ? L.players.map((q, k) => q.team ?? k % L.opts.teams) : null, pick: (T, S) => {
    const want = T * S;
    if (L.players.filter((q) => !q.bot).length > want) { toast(`Zu viele Spieler für ${Array(T).fill(S).join('v')} – entferne erst jemanden.`, 'err'); return; }
    for (let i = L.players.length - 1; i >= 0 && L.players.length > want; i--) if (L.players[i].bot) L.players.splice(i, 1);
    while (L.players.length < want) {
      const used = new Set(L.players.map((x) => x.token));
      L.players.push({ name: BOT_NAMES.find((n) => !L.players.some((x) => x.name === n)) || 'Bot', token: TOKENS.find((t) => !used.has(t.id)).id, bot: true, pid: null });
    }
    L.opts.teams = T;
    // Menschen zuerst auf verschiedene Teams, Bots füllen auf
    [...L.players.keys()].sort((a, b) => L.players[a].bot - L.players[b].bot).forEach((pi, k) => { L.players[pi].team = k % T; });
    sfx.pop(); renderLocalSetup();
  } }));
  sheet.append(h('div', { class: 'row-actions' }, h('button', { class: 'btn good xl', onclick: () => startLocal() }, h('span', { class: 'ic' }, '🎲'), 'Los geht’s!')));
  el.append(sheet);
  show('setup');
}

function startLocal() {
  const defs = L.players.map((q, i) => {
    const prof = q.pid && !q.bot ? PF.profileById(q.pid) : null;
    return { name: (prof ? prof.name : (q.name || '').trim()) || `Spieler ${i + 1}`, token: q.token, color: tokOf(q.token).color, bot: q.bot,
      skin: prof ? prof.equip.skin : 'silver', dice: prof ? prof.equip.dice : (q.bot ? BOT_DICE[i % BOT_DICE.length] : 'white'), avatar: prof ? prof.avatar : null, lvl: prof ? PF.levelOf(prof.xp) : 0, pid: prof ? prof.id : null, admin: !!prof?.admin, team: L.opts.teams >= 2 ? (q.team ?? i % L.opts.teams) : undefined };
  });
  if (defs.every((d) => d.bot)) { toast('Mindestens ein Mensch muss mitspielen 😉', 'err'); return; }
  if (L.opts.teams >= 2 && new Set(defs.map((d) => d.team)).size < 2) { toast('Im Teammodus braucht es mindestens zwei Teams 👥', 'err'); return; }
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
  chat.detach();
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

// ═════════════════════════ Zuschauen: einem laufenden Spiel von Freunden folgen ═════════════════════════
function watchGame(code, who) {
  closeAllModals();
  A.remote?.close();
  A.room = null; A.you = -1; A.screen = 'watch';
  const r = A.remote = new RemoteSession({ code, secret: '', me: me() ? PF.tokenOf(me().id) || '' : '' });
  r.saveSeal = () => {}; // Zuschauer speichern keine Raum-Sicherung
  r.onSync((msg) => {
    A.room = msg.room;
    if (!msg.room?.started || !msg.state) { if (!A.inGame) { toast('Das Spiel läuft gerade nicht mehr.', 'err'); stopWatching(); } return; }
    if (!A.inGame) {
      A.inGame = true; A.screen = 'game'; show('game');
      game.start({ session: r, onExit: () => stopWatching(), onRematch: () => {}, credits: () => [], social, spectator: true });
      toast(`👀 Du schaust ${who || 'deinem Freund'} zu`);
    }
    game.onSync({ ...msg, you: null });
  });
  r.onStatus((s) => { if (s === 'gone') { toast('Das Spiel ist vorbei.', 'err'); stopWatching(); } });
  r.connect();
  keepAwake();
}
function stopWatching() {
  if (A.inGame) { A.inGame = false; game.stop(); }
  A.remote?.close(); A.remote = null; A.room = null;
  closeAllModals();
  renderHome();
}

function enterRoom({ code, secret }) {
  A.remote?.close();
  A.room = null; A.you = -1; A.invited = new Set(); A.screen = 'lobby';
  const r = A.remote = new RemoteSession({ code, secret });
  r.onSync(onRoomSync);
  chat.attach(r);
  r.onStatus((s) => {
    if (s === 'reconnecting') { if (!A.conn) { A.conn = h('div', { class: 'conn' }, 'Verbindung wird wiederhergestellt…'); document.body.append(A.conn); } }
    else { A.conn?.remove(); A.conn = null; }
    if (s === 'gone') { toast('Dieser Raum existiert nicht mehr.', 'err'); leaveRoom(); }
    if (s === 'restored') toast('♻️ Raum nach Server-Update wiederhergestellt – es geht weiter!');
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
  A.remote?.close(); A.remote = null; A.room = null; ls.del('mogul.online'); chat.detach();
  if (to === 'shop') renderShop(); else renderHome();
}

const remoteCredits = (st) => (A.you >= 0 && st.players[A.you] && !st.players[A.you].bot && me() ? [{ pid: A.you, profileId: me().id }] : []);

function onRoomSync(msg) {
  const wasGame = A.inGame;
  A.room = msg.room; A.you = msg.you;
  chat.setMe(msg.you);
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
      if (wasGame) setTimeout(() => A.remote?.lobby('profile', {}).catch(() => {}), 1500);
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
    h('h2', { class: 'lobby-title' }, h('span', { class: 'mini-logo', html: logoSvg() }), 'Warteraum'), h('p', { class: 'sub' }, isHost ? 'Lade Freunde ein oder teile den Code – und starte, sobald alle da sind.' : 'Warte, bis der Gastgeber das Spiel startet.'),
    h('div', { class: 'code-big' }, r.code),
    me()?.admin ? h('div', { class: 'keeprow' }, h('span', { class: 'keepnote' }, '🛏️ ' + keepText(r)), h('button', { class: 'btn ghost sm', onclick: () => openKeep(r) }, 'Wachhalten')) : null,
    h('div', { style: 'display:flex;gap:10px;justify-content:center;margin:6px 0 14px;flex-wrap:wrap' },
      h('button', { class: 'btn ghost sm', onclick: async () => {
        try { if (navigator.share) await navigator.share({ title: 'Mogul', text: `Spiel mit mir Mogul! Raumcode: ${r.code}`, url: link }); else { await navigator.clipboard.writeText(link); toast('Link kopiert!'); } }
        catch { toast(`Code: ${r.code}`); }
      } }, '🔗 Link teilen'),
      A.server ? h('button', { class: 'btn ghost sm', onclick: () => renderFriends() }, '👥 Freunde einladen') : null));
  r.seats.forEach((s, i) => {
    const mine = i === meIdx;
    const row = h('div', { class: 'seat' + (mine ? ' me' : ''), style: `--c:${s.color}${r.opts.teams >= 2 ? `;--tc:${TEAMS[s.team ?? i % r.opts.teams].color}` : ''}` });
    row.append(h('div', { class: 'ava' }, s.bot ? '🤖' : s.avatar || '🙂'), tokBadge(s.token, s.color));
    row.append(h('div', { class: 'who' }, s.name, s.admin ? h('span', { class: 'admintag' }, '🛠 Admin') : null, s.lvl ? h('span', { class: 'lvl' }, `Lv ${s.lvl}`) : null, h('small', {}, mine ? 'Du' : s.bot ? 'Computergegner' : s.online ? 'online' : 'offline')));
    if (i === r.host) row.append(h('span', { class: 'tag host' }, 'Gastgeber'));
    if (!s.bot && s.online) row.append(h('span', { class: 'tag on' }, '●'));
    if (!mine && !s.bot && s.pcode && A.server && !isFriend(s.pcode)) row.append(h('button', { class: 'btn ghost sm', onclick: async () => { await addFriendFlow(s.pcode, s); renderLobby(); } }, '➕ Freund'));
    if (r.opts.teams >= 2) row.append(teamChip(r.opts.teams, s.team ?? i % r.opts.teams, (t) => A.remote.lobby('team', { index: i, team: t }).catch((e) => toast(e.message, 'err')), isHost || mine));
    if (isHost && !mine) row.append(h('button', { class: 'icon-btn', onclick: () => A.remote.lobby('remove', { index: i }).catch((e) => toast(e.message, 'err')) }, '🗑'));
    sheet.append(row);
  });
  sheet.append(chat.lobbyBox());
  // Online-Freunde direkt einladen
  if (A.server && p) {
    const on = p.friends.map((f) => ({ f, s: presence.status.get(f.code) })).filter((x) => x.s?.online && !r.seats.some((s) => s.pcode === x.f.code));
    if (on.length && r.seats.length < MAX_PLAYERS) {
      const box = h('div', { class: 'lb-friends' }, h('h5', {}, 'Freunde online'));
      for (const { f } of on.slice(0, 12)) box.append(h('button', { class: 'fchip' + (A.invited.has(f.code) ? ' done' : ''), onclick: () => inviteFriend(f) }, h('span', {}, f.avatar || '🙂'), f.name || f.code, h('em', {}, A.invited.has(f.code) ? '✓' : '📨')));
      sheet.append(box);
    }
  }
  // Figur wählen
  const taken = new Set(r.seats.map((s, i) => (i === meIdx ? null : s.token)));
  const picker = h('div', { class: 'tokrow', style: 'margin:12px 0 4px' }, PF.ownedTokens(p).map((t) => h('button', { class: 'tok' + (t.id === r.seats[meIdx]?.token ? ' sel' : '') + (taken.has(t.id) ? ' taken' : ''), style: `--c:${t.color}`, onclick: () => { sfx.pop(); PF.updateProfile(p.id, { token: t.id }); A.remote.lobby('profile', { token: t.id }).catch(() => {}); } }, t.emoji)));
  sheet.append(h('div', { class: 'field' }, h('label', {}, 'Deine Spielfigur'), picker));
  if (isHost && r.seats.length < MAX_PLAYERS) sheet.append(h('button', { class: 'btn ghost sm block', onclick: () => A.remote.lobby('addBot').catch((e) => toast(e.message, 'err')) }, '🤖 Computergegner hinzufügen'));
  sheet.append(optionsBlock(r.opts, (patch) => A.remote.lobby('opts', { opts: { ...r.opts, ...patch } }).catch((e) => toast(e.message, 'err')), !isHost,
    { teams: r.opts.teams >= 2 ? r.seats.map((s) => s.team) : null, pick: (teams, size) => A.remote.lobby('preset', { teams, size }).catch((e) => toast(e.message, 'err')) }));
  if (isHost) sheet.append(h('div', { class: 'row-actions' }, h('button', { class: 'btn good xl' + (r.seats.length < 2 ? ' dim' : ''), onclick: async () => {
    try { await A.remote.lobby('start'); } catch (e) { toast(e.message, 'err'); }
  } }, h('span', { class: 'ic' }, '🎲'), r.seats.length < 2 ? 'Mindestens 2 Spieler' : 'Spiel starten')));
  el.append(sheet);
  sheet.scrollTop = scroll;
  show('setup');
}

// ═════════════════════════ Admin: Konten verwalten, Taler verteilen ═════════════════════════

const AV = { list: null, q: '', sort: 'seen', persistent: true };
const ago = (t) => {
  if (!t) return '–';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 2) return 'gerade eben'; if (m < 60) return `vor ${m} Min.`;
  const hh = Math.round(m / 60); if (hh < 24) return `vor ${hh} Std.`;
  const d = Math.round(hh / 24); return d < 30 ? `vor ${d} Tag${d === 1 ? '' : 'en'}` : new Date(t).toLocaleDateString('de-DE');
};
async function adminLoad() {
  try { const r = await PF.admin({ op: 'list' }); AV.list = r.list; AV.persistent = r.persistent !== false; }
  catch (x) { toast(x.message, 'err'); if (x.status === 403) { renderHome(); return false; } }
  return true;
}
async function adminDo(body, okMsg) {
  try {
    const r = await PF.admin(body);
    if (r.acc && AV.list) { const i = AV.list.findIndex((a) => a.id === r.acc.id); if (i >= 0) AV.list[i] = r.acc; }
    if (okMsg) { sfx.pop(); toast(okMsg); }
    return r;
  } catch (x) { sfx.error(); toast(x.message, 'err'); return null; }
}

async function renderAdmin(reload = true) {
  A.screen = 'admin';
  const p = me(); if (!p?.admin) return renderHome();
  const el = $('#setup');
  if (reload || !AV.list) {
    if (!AV.list) { el.innerHTML = ''; el.append(h('div', { class: 'sheet', style: 'max-width:420px;text-align:center' }, h('h2', {}, '🛠 Admin'), h('p', { class: 'sub' }, h('span', { class: 'spinner' }), 'Lade Konten…'))); show('setup'); }
    if (!(await adminLoad())) return;
    if (A.screen !== 'admin') return;
  }
  const scroll = el.querySelector('.sheet')?.scrollTop || 0;
  el.innerHTML = '';
  const L = AV.list || [];
  const sheet = h('div', { class: 'sheet wide admin' }, h('button', { class: 'icon-btn back', onclick: () => renderHome() }, '✕'),
    h('h2', {}, '🛠 Admin'), h('p', { class: 'sub' }, 'Alle Konten auf diesem Server. Tippe ein Konto an, um Taler zu geben, das Level zu ändern oder ein Passwort zu setzen.'));
  if (!AV.persistent) sheet.append(h('div', { class: 'mg-alert' }, h('b', {}, '⚠️ Keine Datenbank verbunden: '), 'Konten liegen nur in einer Datei und gehen beim Neustart des kostenlosen Servers verloren. Trage bei Render die Umgebungsvariable DATABASE_URL ein (siehe README).'));
  sheet.append(h('div', { class: 'ad-sum' },
    h('div', {}, h('b', {}, L.length), h('small', {}, 'Konten')),
    h('div', {}, h('b', {}, L.filter((a) => a.online).length), h('small', {}, 'online')),
    h('div', {}, h('b', {}, num(L.reduce((n, a) => n + a.coins, 0))), h('small', {}, 'Taler im Umlauf')),
    h('div', {}, h('b', {}, num(L.reduce((n, a) => n + a.games, 0))), h('small', {}, 'Spiele'))));
  sheet.append(h('div', { class: 'ad-tools' },
    h('input', { class: 'nm', type: 'search', placeholder: '🔍 Name, E-Mail oder Code', value: AV.q, oninput: (e) => { AV.q = e.target.value; drawList(); } }),
    h('div', { class: 'seg' }, [['seen', 'Zuletzt aktiv'], ['coins', 'Taler'], ['lvl', 'Level'], ['created', 'Neu']].map(([k, l]) => h('button', { class: AV.sort === k ? 'on' : '', onclick: () => { AV.sort = k; sfx.tap(); renderAdmin(false); } }, l)))),
    h('div', { class: 'ad-btns' },
      h('button', { class: 'btn ghost sm', onclick: () => giveAll() }, '🎁 Allen Taler geben'),
      h('button', { class: 'btn ghost sm', onclick: () => openLiveGames() }, '👀 Laufende Spiele'),
      h('button', { class: 'btn ghost sm', onclick: () => exportAll() }, '💾 Sicherung'),
      h('button', { class: 'btn ghost sm', onclick: () => openTransfer() }, '📦 Umzug'),
      h('button', { class: 'btn ghost sm' + (A.ideas ? ' gold' : ''), onclick: () => openIdeas() }, `💡 Vorschläge${A.ideas ? ` (${A.ideas} neu)` : ''}`),
      h('button', { class: 'btn ghost sm', onclick: () => { sfx.tap(); renderAdmin(true); } }, '↻ Aktualisieren')));
  const list = h('div', { class: 'ad-list' });
  const drawList = () => {
    list.innerHTML = '';
    const q = AV.q.trim().toLowerCase();
    const rows = L.filter((a) => !q || [a.name, a.email, a.code, a.note].some((v) => String(v || '').toLowerCase().includes(q)))
      .sort((x, y) => (AV.sort === 'coins' ? y.coins - x.coins : AV.sort === 'lvl' ? y.xp - x.xp : AV.sort === 'created' ? y.created - x.created : (y.online - x.online) || (y.seen - x.seen)));
    if (!rows.length) list.append(h('div', { class: 'empty' }, 'Keine Konten gefunden.'));
    for (const a of rows) {
      list.append(h('button', { class: 'ad-row' + (a.id === p.id ? ' me' : ''), onclick: () => openAccount(a.id) },
        h('div', { class: 'fav' }, avatar(a.avatar), h('i', { class: 'dot ' + (a.online ? 'on' : 'off') })),
        h('div', { class: 'ad-main' }, h('b', {}, a.name, a.admin ? h('span', { class: 'tag host' }, 'Admin') : null, a.id === p.id ? h('span', { class: 'tag' }, 'Du') : null),
          h('small', {}, a.email), a.note ? h('small', { class: 'ad-note' }, '📝 ' + a.note) : null),
        h('div', { class: 'ad-num' }, h('span', { class: 'lvl' }, `Lv ${a.lvl}`), coinsEl(a.coins), h('small', {}, `${a.games} Spiele · ${a.online ? 'online' : ago(a.seen)}`))));
    }
  };
  drawList();
  sheet.append(list);
  el.append(sheet);
  sheet.scrollTop = scroll;
  show('setup');
}

function giveAll() {
  const f = { n: 100, note: '' };
  openModal('giveall', (card) => card.append(h('h3', {}, '🎁 Allen Konten Taler geben'),
    h('div', { class: 'field' }, h('label', {}, 'Betrag'), h('input', { class: 'nm', type: 'number', inputmode: 'numeric', value: f.n, oninput: (e) => { f.n = Math.trunc(+e.target.value); } })),
    h('div', { class: 'field' }, h('label', {}, 'Nachricht (optional)'), h('input', { class: 'nm', maxlength: 14, placeholder: 'z. B. Testrunde', oninput: (e) => { f.note = e.target.value; } })),
    h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('giveall') }, 'Abbrechen'),
      h('button', { class: 'btn good', onclick: async () => { closeModal('giveall'); if (await adminDo({ op: 'coinsAll', delta: f.n, note: f.note }, `${num(f.n)} Taler an alle verteilt`)) renderAdmin(true); } }, 'Verteilen'))), { mw: 440 });
}

// ───── Verbesserungsvorschläge lesen (Admin) ─────
const IV = { list: null, cats: {}, filter: 'open' };
async function copyIdeas(list) {
  const text = `${list.length} offene Mogul-Vorschläge\n` + [...list].reverse().map((i) => `---\n${i.id} | ${IV.cats[i.cat] || i.cat} | ${new Date(i.at).toLocaleDateString('de-DE')}${i.queued ? ' | schon an GitHub übergeben' : ''}\n${i.text}`).join('\n');
  try { await navigator.clipboard.writeText(text); toast('📋 Kopiert! Jetzt einfach im Chat einfügen.'); sfx.pop(); }
  catch {
    // Falls das Kopieren nicht erlaubt ist: Text zum Markieren anzeigen
    openModal('ideaCopy', (card) => {
      const ta = h('textarea', { class: 'fb-text', rows: 14, readonly: true }, text);
      card.append(h('h3', {}, '📋 Vorschläge'), h('p', { class: 'sub' }, 'Text gedrückt halten → „Alles auswählen“ → „Kopieren“.'), ta,
        h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('ideaCopy') }, 'Schließen')));
      setTimeout(() => { ta.focus(); ta.select(); }, 50);
    }, { mw: 640 });
  }
}

async function openIdeas() {
  const r = await adminDo({ op: 'ideas' }); if (!r) return;
  IV.list = r.list; IV.cats = r.cats; IV.canQueue = !!r.canQueue;
  const draw = (card) => {
    card.innerHTML = '';
    const open = IV.list.filter((i) => !i.done), done = IV.list.filter((i) => i.done);
    const shown = IV.filter === 'open' ? open : IV.filter === 'done' ? done : IV.list;
    card.append(h('h3', {}, '💡 Verbesserungsvorschläge'),
      tabs([['open', `Offen (${open.length})`], ['done', `Erledigt (${done.length})`], ['all', 'Alle']], IV.filter, (t) => { IV.filter = t; draw(card); }));
    // Offene Vorschläge als Text kopieren (ohne Namen/E-Mails), z. B. um sie mit Claude durchzugehen
    if (open.length) card.append(h('button', { class: 'btn sm blue', style: 'margin:0 auto 10px;display:block', onclick: () => copyIdeas(open) }, `📋 Offene Vorschläge kopieren (${open.length})`));
    const list = h('div', { class: 'ideas' });
    if (!shown.length) list.append(h('div', { class: 'empty' }, IV.filter === 'open' ? 'Keine offenen Vorschläge 🎉' : 'Nichts da.'));
    for (const it of shown) {
      const set = async (patch) => { const x = await adminDo({ op: 'ideaSet', iid: it.id, ...patch }); if (x) { Object.assign(it, x.item); draw(card); } };
      list.append(h('div', { class: 'idea' + (it.done ? ' done' : '') + (it.seen ? '' : ' new') },
        h('div', { class: 'ih' }, avatar(it.from?.avatar || '👤'), h('div', { class: 'im' }, h('b', {}, it.from?.name || 'Gast', it.seen ? null : h('span', { class: 'tag on' }, 'neu')),
          h('small', {}, `${IV.cats[it.cat] || it.cat} · ${new Date(it.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${it.where ? ' · ' + it.where : ''}${it.from?.email ? ' · ' + it.from.email : ''}`))),
        h('div', { class: 'it' }, it.text),
        it.queued && !it.done ? h('div', { class: 'queued' }, `🤖 In Arbeit – Aufgabe #${it.queued.num}, wird beim nächsten automatischen Lauf umgesetzt.`) : null,
        it.reply ? h('div', { class: 'reply' }, h('small', {}, `💬 Deine Antwort${it.replyBy ? ' (' + it.replyBy + ')' : ''} · ${new Date(it.replyAt).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${it.from?.id ? (it.replyRead ? ' · ✓ gelesen' : ' · noch nicht gelesen') : ' · Gast – sieht die Antwort nicht'}`), h('div', {}, it.reply)) : null,
        IV.open === it.id ? h('div', { class: 'rbox' },
          h('textarea', { class: 'fb-text', rows: 3, maxlength: 1000, placeholder: it.from?.id ? `Antwort an ${it.from.name}…` : 'Gäste ohne Konto sehen Antworten nicht.', oninput: (e) => { IV.draft = e.target.value; } }, IV.draft || ''),
          h('div', { class: 'ia' }, h('button', { class: 'btn sm ghost', onclick: () => { IV.open = null; draw(card); } }, 'Abbrechen'),
            h('button', { class: 'btn sm good', onclick: async () => { if (!(IV.draft || '').trim()) { toast('Antwort ist leer.', 'err'); return; } await set({ reply: IV.draft }); IV.open = null; IV.draft = ''; sfx.pop(); toast(it.from?.id ? '💬 Antwort gesendet.' : 'Gespeichert (Gast sieht sie nicht).'); } }, '📨 Antwort senden'))) : null,
        h('div', { class: 'ia' },
          IV.open !== it.id ? h('button', { class: 'btn sm blue', onclick: () => { IV.open = it.id; IV.draft = it.reply || ''; draw(card); setTimeout(() => card.querySelector('.rbox textarea')?.focus(), 50); } }, it.reply ? '✏️ Antwort ändern' : '💬 Antworten') : null,
          !it.done && !it.queued ? h('button', { class: 'btn sm good', title: 'Wird beim nächsten automatischen Lauf umgesetzt', onclick: async () => {
            if (!IV.canQueue) { toast('Auf dem Server fehlt noch GITHUB_TOKEN (in /etc/mogul.env eintragen, dann Mogul neu starten).', 'err'); return; }
            const ck = await adminDo({ op: 'ghCheck' }); if (!ck) return;
            if (!ck.ok) { sfx.error(); toast('🤖 ' + ck.msg, 'err'); return; }
            confirmAdmin('Automatisch umsetzen lassen?', 'Der Vorschlag wird als Aufgabe ins GitHub-Projekt gestellt (ohne Namen und E-Mail – das Projekt ist öffentlich) und beim nächsten automatischen Lauf umgesetzt. Der Spieler bekommt danach automatisch eine Antwort.', async () => {
              const x = await adminDo({ op: 'ideaQueue', iid: it.id }); if (x) { Object.assign(it, x.item); draw(card); sfx.pop(); toast(`✅ Als Aufgabe #${x.item.queued.num} übergeben.`); } }); } }, '✅ Umsetzen lassen') : null,
          h('button', { class: 'btn sm ' + (it.done ? 'ghost' : 'blue'), onclick: () => set({ done: !it.done, seen: true }) }, it.done ? '↩︎ Wieder öffnen' : '✓ Erledigt'),
          h('button', { class: 'btn sm bad', onclick: async () => { if (await adminDo({ op: 'ideaDel', iid: it.id })) { IV.list = IV.list.filter((x) => x !== it); draw(card); } } }, '🗑'))));
    }
    card.append(list, h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: async () => { const r = await adminDo({ op: 'ghCheck' }); if (r) { (r.ok ? sfx.pop : sfx.error)(); toast((r.ok ? '✅ ' : '⚠️ ') + r.msg, r.ok ? undefined : 'err'); } } }, '🔌 GitHub testen'), h('button', { class: 'btn ghost', onclick: () => closeModal('ideas') }, 'Schließen')));
  };
  openModal('ideas', draw, { mw: 720, onClose: () => { renderAdmin(false); } });
  // Beim Öffnen gilt alles als gesehen
  if (A.ideas) { await adminDo({ op: 'ideasSeen' }); A.ideas = 0; }
}

// Umzug auf einen anderen Server: Konten samt Passwörtern exportieren bzw. importieren
function openTransfer() {
  const out = h('div', { class: 'sub' });
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    let data; try { data = JSON.parse(await f.text()); } catch { toast('Datei ist kein gültiges JSON.', 'err'); return; }
    const r = await adminDo({ op: 'transferImport', data });
    if (r) { sfx.kaching(); out.textContent = `✅ ${r.added} Konten übernommen, ${r.skipped} übersprungen (gab es schon).`; toast(`📦 ${r.added} Konten übernommen`); }
  } });
  openModal('transfer', (card) => card.append(
    h('h3', {}, '📦 Umzug auf einen anderen Server'),
    h('p', { class: 'sub' }, '1. Auf dem alten Server »Exportieren« – die Datei enthält alle Konten mit Passwörtern (verschlüsselt). Gut aufbewahren und niemandem geben!'),
    h('p', { class: 'sub' }, '2. Auf dem neuen Server als Admin anmelden (erstes Konto dort = Admin) und »Importieren«. Danach melden sich alle mit E-Mail und Passwort wie gewohnt an.'),
    h('div', { class: 'row-actions' },
      h('button', { class: 'btn blue', onclick: async () => {
        const r = await adminDo({ op: 'transferExport' }); if (!r) return;
        const blob = new Blob([JSON.stringify(r)], { type: 'application/json' });
        const a = h('a', { href: URL.createObjectURL(blob), download: `mogul-umzug-${new Date().toISOString().slice(0, 10)}.json` });
        document.body.append(a); a.click(); a.remove(); out.textContent = `💾 ${r.accounts.length} Konten exportiert.`;
      } }, '💾 Exportieren'),
      h('button', { class: 'btn good', onclick: () => file.click() }, '📥 Importieren')),
    out, file), { mw: 540 });
}

async function exportAll() {
  const r = await adminDo({ op: 'export' });
  if (!r) return;
  const blob = new Blob([JSON.stringify(r, null, 1)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `mogul-konten-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove();
  toast('Sicherung heruntergeladen (ohne Passwörter).');
}

// Admin: laufende Online-Spiele ansehen und zuschauen (die Spieler sehen „Der Admin schaut dir zu“)
async function openLiveGames() {
  const r = await adminDo({ op: 'games' }); if (!r) return;
  openModal('live', (card) => {
    card.append(h('h3', {}, '👀 Laufende Spiele'), h('p', { class: 'sub' }, 'Wenn du zuschaust, sehen die Spieler: „🛠 Der Admin schaut dir zu“.'));
    if (!r.list.length) card.append(h('div', { class: 'empty', style: 'padding:18px 0;text-align:center;opacity:.8' }, 'Gerade läuft kein Online-Spiel.'));
    for (const g of r.list) card.append(h('div', { class: 'live-row' },
      h('div', { class: 'live-av' }, g.players.slice(0, 6).map((p) => avatar(p.bot ? '🤖' : p.avatar, 'sm'))),
      h('div', { class: 'live-main' }, h('b', {}, g.players.map((p) => p.name).join(', ')), h('small', {}, `Raum ${g.code} · Runde ${g.round}${g.watchers ? ` · 👀 ${g.watchers}` : ''}`)),
      h('button', { class: 'btn sm good', onclick: () => { closeModal('live'); watchGame(g.code, g.players.find((p) => !p.bot)?.name || 'den Spielern'); } }, 'Zuschauen')));
  }, { mw: 560 });
}

async function openAccount(id) {
  const r = await adminDo({ op: 'get', id });
  if (!r) return;
  const a = r.acc, self = a.id === me()?.id;
  const refresh = async (body, msg) => { if (await adminDo({ ...body, id }, msg)) { await openAccount(id); renderAdmin(false); } };
  const f = { coins: '', pw: '', note: a.note || '', name: a.name };
  const L = PF.levelInfo(a.xp);
  openModal('acc', (card) => {
    card.innerHTML = '';
    card.append(
      h('div', { class: 'ac-head' }, avatar(a.avatar, 'xl'), h('div', {},
        h('h3', {}, a.name, a.admin ? h('span', { class: 'tag host' }, 'Admin') : null),
        h('div', { class: 'sub' }, a.email), h('small', { class: 'sub' }, `Code ${a.code} · seit ${new Date(a.created).toLocaleDateString('de-DE')} · ${a.online ? '🟢 online' : 'zuletzt ' + ago(a.seen)} · ${a.sessions} Gerät(e)`))),
      h('div', { class: 'ac-kpi' },
        h('div', {}, h('small', {}, 'Taler'), coinsEl(a.coins, 'big')),
        h('div', {}, h('small', {}, 'Level'), h('b', {}, `${L.lvl} · ${PF.titleOf(L.lvl)}`), h('small', {}, `${num(a.xp)} XP`)),
        h('div', {}, h('small', {}, 'Spiele / Siege'), h('b', {}, `${a.stats.games} / ${a.stats.wins}`)),
        h('div', {}, h('small', {}, 'Gegenstände'), h('b', {}, a.owned.length))),
      h('h5', {}, '🪙 Taler'),
      h('div', { class: 'ac-quick' },
        [50, 100, 500, 1000, 5000].map((n) => h('button', { class: 'btn sm good', onclick: () => refresh({ op: 'coins', delta: n }, `+${num(n)} Taler für ${a.name}`) }, `+${num(n)}`)),
        h('button', { class: 'btn sm bad', onclick: () => refresh({ op: 'coins', delta: -100 }, `−100 Taler`) }, '−100')),
      h('div', { class: 'ac-line' },
        h('input', { class: 'nm', type: 'number', inputmode: 'numeric', placeholder: 'Betrag', oninput: (e) => { f.coins = e.target.value; } }),
        h('button', { class: 'btn sm good', onclick: () => refresh({ op: 'coins', delta: Math.trunc(+f.coins) }, 'Taler geändert') }, '＋/− Geben'),
        h('button', { class: 'btn sm ghost', onclick: () => refresh({ op: 'setCoins', value: Math.trunc(+f.coins) }, 'Kontostand gesetzt') }, '= Setzen')),
      h('h5', {}, '⭐ Level & Shop'),
      h('div', { class: 'ac-quick' },
        h('button', { class: 'btn sm ghost', onclick: () => refresh({ op: 'level', delta: -1 }, 'Level −1') }, 'Level −1'),
        h('button', { class: 'btn sm blue', onclick: () => refresh({ op: 'level', delta: 1 }, 'Level +1') }, 'Level +1'),
        h('button', { class: 'btn sm blue', onclick: () => refresh({ op: 'level', delta: 5 }, 'Level +5') }, 'Level +5'),
        h('button', { class: 'btn sm good', onclick: () => refresh({ op: 'unlock' }, 'Alle Gegenstände freigeschaltet') }, '🔓 Alles freischalten'),
        h('button', { class: 'btn sm good', onclick: () => refresh({ op: 'unlockPaid' }, 'Echtgeld-Sachen freigeschaltet') }, '💶 Kostenpflichtiges freigeben'),
        h('button', { class: 'btn sm bad', onclick: () => confirmAdmin(`Fortschritt von ${a.name} zurücksetzen?`, 'Taler, Level, Statistik und Käufe werden auf den Anfang gesetzt. Freunde bleiben.', () => refresh({ op: 'reset' }, 'Zurückgesetzt')) }, '↺ Zurücksetzen')),
      h('div', { class: 'ac-quick paidlist' }, Object.entries(PF.CATALOG).flatMap(([cat, c]) => c.items.filter((i) => i.eur).map((i) => {
        const key = `${cat}:${i.id}`, on = a.owned.includes(key);
        return h('button', { class: 'btn sm ' + (on ? 'blue' : 'ghost'), title: on ? 'Wieder wegnehmen' : 'Freigeben', onclick: () => refresh({ op: 'paidItem', key, on: !on }, on ? `${i.name} entfernt` : `${i.name} freigegeben`) }, `${on ? '✓' : '💶'} ${i.name} · ${eurText(i.eur)}`);
      }))),
      h('h5', {}, '👤 Person zuordnen'),
      h('div', { class: 'ac-line' },
        h('input', { class: 'nm', maxlength: 14, value: f.name, placeholder: 'Name', oninput: (e) => { f.name = e.target.value; } }),
        h('button', { class: 'btn sm ghost', onclick: () => refresh({ op: 'name', name: f.name }, 'Name geändert') }, 'Umbenennen')),
      h('div', { class: 'ac-line' },
        h('input', { class: 'nm', maxlength: 200, value: f.note, placeholder: 'Notiz, z. B. „Cousin Max, Tester“ (sieht nur der Admin)', oninput: (e) => { f.note = e.target.value; } }),
        h('button', { class: 'btn sm ghost', onclick: () => refresh({ op: 'note', note: f.note }, 'Notiz gespeichert') }, '📝 Speichern')),
      h('h5', {}, '🔒 Zugang'),
      h('div', { class: 'ac-line' },
        h('input', { class: 'nm', type: 'text', autocomplete: 'off', placeholder: 'Neues Passwort (min. 6 Zeichen)', oninput: (e) => { f.pw = e.target.value; } }),
        h('button', { class: 'btn sm ghost', onclick: () => refresh({ op: 'password', password: f.pw }, `Neues Passwort für ${a.name} gesetzt`) }, 'Setzen')),
      h('div', { class: 'ac-quick' },
        self || !me()?.owner ? null : h('button', { class: 'btn sm ' + (a.admin ? 'ghost' : 'blue'), onclick: () => refresh({ op: 'admin', on: !a.admin }, a.admin ? 'Admin-Rechte entzogen' : `${a.name} ist jetzt Admin`) }, a.admin ? 'Admin-Rechte entziehen' : '🛠 Zum Admin machen'),
        h('button', { class: 'btn sm ghost', onclick: () => refresh({ op: 'logout' }, 'Auf allen Geräten abgemeldet') }, '🚪 Überall abmelden'),
        self ? null : h('button', { class: 'btn sm bad', onclick: () => confirmAdmin(`Konto ${a.name} löschen?`, `${a.email} – das Konto mit allen Talern und der Statistik ist danach weg.`, async () => { if (await adminDo({ op: 'delete', id }, 'Konto gelöscht')) { closeModal('acc'); renderAdmin(true); } }) }, '🗑 Konto löschen')),
      h('h5', {}, '📊 Statistik'),
      statGrid(a.stats));
  }, { mw: 640 });
}

function confirmAdmin(title, text, fn) {
  openModal('adconfirm', (card) => card.append(h('h3', {}, title), h('p', { class: 'sub' }, text),
    h('div', { class: 'row-actions' }, h('button', { class: 'btn ghost', onclick: () => closeModal('adconfirm') }, 'Abbrechen'),
      h('button', { class: 'btn bad', onclick: () => { closeModal('adconfirm'); fn(); } }, 'Ja, weiter'))), { mw: 440 });
}

// ═════════════════════════ Start ═════════════════════════

// ═════════════════════════ Automatische Updates ═════════════════════════
// Die App fragt regelmäßig und beim Zurückkehren (auch als Home-Bildschirm-App) nach der Server-Version.
// Gibt es eine neue, lädt sie sich neu – mitten im Spiel erst auf Knopfdruck oder danach, und es geht genau dort weiter.
const UP = { ver: null, pending: false, el: null, last: 0, reg: null, wait: 0 };
async function checkUpdate(force = false) {
  if (!force && Date.now() - UP.last < 20000) return;
  UP.last = Date.now();
  try { UP.reg?.update(); } catch { /* */ }
  let v;
  try { const r = await fetch('api/version', { cache: 'no-store' }); if (!r.ok) return; v = (await r.json()).v; } catch { return; }
  if (!v) return;
  if (!UP.ver) { UP.ver = v; return; }
  if (v !== UP.ver) updateReady();
}
// Im Spiel wird ein Update erst installiert, wenn die ganze Partie vorbei ist – jedes Gerät für sich.
const roundDone = () => !A.inGame || !GS.cur || GS.cur.phase === 'gameover';
function updateReady() {
  if (UP.pending && !A.inGame) return reloadNow();
  if (!UP.pending) {
    if (A.inGame && GS.cur && GS.cur.phase !== 'gameover') toast('✨ Neue Version bereit – wird nach dem Ende dieser Partie automatisch installiert.');
  }
  UP.pending = true;
  if (roundDone() && safeToReload()) return reloadNow();
  // Sonst still warten, bis gerade nichts passiert (keine Animation, kein Fenster, kein Tippen) – dann automatisch installieren.
  clearInterval(UP.wait);
  UP.wait = setInterval(() => { if (roundDone() && safeToReload()) { clearInterval(UP.wait); reloadNow(); } }, 1500);
}
// Ein Neuladen ist ungefährlich, wenn niemand tippt und nichts Offenes verloren geht. Im Spiel geht es danach genau dort weiter.
function safeToReload() {
  const typing = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
  if (typing || document.querySelector('#modals .modal:not(.closing)')) return false;
  if (A.inGame && (GS.playing || document.querySelector('#bar.busy, #overlay .auction, #overlay .tradedone'))) return false;
  return true;
}
async function reloadNow() {
  if (A.inGame) ls.set('mogul.updated', 1);
  if (A.guest) sessionStorage.setItem('mogul.guest', '1');
  if (A.inGame && A.local) ls.set('mogul.resume', 'local');
  else if (A.remote) ls.set('mogul.resume', 'online');
  try { await Promise.race([PF.flush(), new Promise((ok) => setTimeout(ok, 1500))]); } catch { /* */ }
  location.reload();
}
setInterval(() => { if (!document.hidden) checkUpdate(true); }, 90000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
addEventListener('focus', () => checkUpdate());
addEventListener('pageshow', () => checkUpdate());
presence.on('up', (on) => { if (on) checkUpdate(); });
presence.on('dm', (m) => onIncoming(m));
presence.on('dmstate', (m) => onDmState(m));
presence.on('poll', (m) => onPoll(m));
POLLS.onCount = (n) => { for (const b of document.querySelectorAll('.poll-count')) { b.textContent = String(n); b.hidden = !n; } updateMenuBadges(); };
presence.on('up', (on) => { if (on) { refreshUnread(); refreshPolls(); } });
DM.onUnread = (n) => { for (const b of document.querySelectorAll('.dm-count')) { b.textContent = String(n); b.hidden = !n; } updateMenuBadges(); };

async function boot() {
  applyLook();
  if (sessionStorage.getItem('mogul.guest')) { sessionStorage.removeItem('mogul.guest'); A.guest = true; }
  const qs = new URLSearchParams(location.search);
  const code = qs.get('r'), fcode = qs.get('f'), paid = qs.get('bezahlt'), cancelled = qs.get('abgebrochen');
  if (code || fcode || paid || cancelled) history.replaceState({}, '', location.pathname);
  if (paid) setTimeout(() => paidReturn(paid), 600);
  if (cancelled) setTimeout(() => toast('Bezahlung abgebrochen – es wurde nichts abgebucht.'), 600);
  if (me()) renderHome(); else { $('#home').innerHTML = ''; show('home'); }
  A.server = await serverAvailable();
  if (A.server) checkUpdate(true);
  if (A.server && me()) refreshUnread();
  if (A.server) refreshPolls();
  const resume = ls.get('mogul.resume'); ls.del('mogul.resume');
  if (ls.get('mogul.updated')) { ls.del('mogul.updated'); setTimeout(() => toast('✨ Mogul wurde automatisch auf die neueste Version aktualisiert.'), 1200); }
  const next = () => {
    if (resume === 'online' && ls.get('mogul.online') && A.server) return resumeOnline();
    if (resume === 'local' && ls.get('mogul.local')?.state?.phase !== 'gameover' && ls.get('mogul.local')) return launchLocal(ls.get('mogul.local').state);
    if (A.server && code && /^[A-Za-z]{4}$/.test(code)) renderJoin(code.toUpperCase());
    else if (fcode && /^[A-Za-z2-9]{6}$/.test(fcode)) { addFriendFlow(fcode.toUpperCase()).then(() => renderFriends()); }
    else renderHome();
  };
  if (!me() && !A.guest) renderAuth({ after: next });
  else if (!me()) next();
  else {
    syncPresence(true);
    if (A.server) PF.refreshAll();
    next();
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => { UP.reg = r; }).catch(() => {});
  }
}
boot();

// Für Tests
export const _app = { A, presence, checkUpdate, UP };
