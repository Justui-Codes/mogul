// Tägliche Truhe (Beta): einmal pro Tag öffnen, Chancen offen sichtbar.
import { h, openModal, closeModal, toast } from './dom.js';
import * as PF from './profile.js';
import * as fx from './fx.js';
import { sfx } from './sfx.js';
import { rarityOf } from './data.js';

const nf = new Intl.NumberFormat('de-DE');
const RAR_OF_TIER = { common: 'common', rare: 'rare', epic: 'epic', legend: 'legend', myth: 'myth' };
const pct = (ppm) => {
  const v = (ppm / PF.CHEST_PPM) * 100;
  return (v >= 1 ? v.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : v.toLocaleString('de-DE', { maximumSignificantDigits: 3 })) + ' %';
};
const oneIn = (ppm) => '1 : ' + nf.format(Math.round(PF.CHEST_PPM / ppm));

function untilTomorrow() {
  const now = Date.now(); let t = now;
  const today = PF.chestDay(now);
  // nächste Minute suchen, an der ein neuer Tag (deutsche Zeit) beginnt
  for (let step = 3600e3; step >= 60e3; step /= 60) while (PF.chestDay(t + step) === today) t += step;
  const ms = t + 60e3 - now, hh = Math.floor(ms / 3600e3), mm = Math.floor((ms % 3600e3) / 60e3);
  return hh ? `${hh} Std ${mm} Min` : `${mm} Min`;
}

const CS = { busy: false, prize: null, showOdds: false, open: null };

// opts: { me: () => Konto, preview(cat, item, p), onChange() }
export function openChest(opts) {
  CS.prize = null; CS.busy = false;
  CS.m = openModal('chest', (card) => draw(card, opts), { mw: 640, cls: 'chest-modal', onClose: () => opts.onChange?.() });
}

function chestEl(state) {
  return h('div', { class: 'tchest ' + state },
    h('div', { class: 'ch-rays' }), h('div', { class: 'ch-glow' }),
    h('div', { class: 'ch-body' }, h('div', { class: 'ch-lid' }, h('i', { class: 'ch-band' })), h('div', { class: 'ch-box' }, h('i', { class: 'ch-band' }), h('div', { class: 'ch-lock' }))),
    h('div', { class: 'ch-shadow' }));
}

function prizeCard(p, prize, opts) {
  const tier = PF.CHEST_TIERS.find((t) => t.id === prize.tier) || {};
  if (prize.cat) {
    const it = PF.itemOf(prize.cat, prize.id), r = rarityOf(it.price);
    return h('div', { class: `prize r-${r.id}` },
      h('span', { class: `rtag r-${r.id}` }, r.name),
      h('div', { class: 'sprev big' }, opts.preview(prize.cat, it, p)),
      h('b', {}, it.name), h('small', {}, `${PF.CATALOG[prize.cat].icon} ${PF.CATALOG[prize.cat].title} · Wert ${nf.format(it.price)} Taler`));
  }
  return h('div', { class: 'prize coins' + (prize.coins >= 250 ? ' r-legend' : '') },
    h('div', { class: 'pc-ic' }, prize.dup ? '♻️' : tier.icon || '🪙'),
    h('b', {}, `+${nf.format(prize.coins)} Taler`),
    h('small', {}, prize.dup ? `${tier.name} – aber du hast schon alle dieser Stufe, darum gibt es Taler.` : tier.name));
}

function oddsTable(p) {
  const rows = [];
  for (const t of PF.CHEST_TIERS) {
    const r = RAR_OF_TIER[t.rarity];
    rows.push(h('div', { class: 'odd' + (r ? ` r-${r}` : '') },
      h('span', { class: 'oi' }, t.icon), h('span', { class: 'on' }, t.name),
      h('span', { class: 'op' }, pct(t.ppm)), h('span', { class: 'o1' }, oneIn(t.ppm))));
    if (t.kind === 'item') {
      const pool = PF.chestPool(t.rarity);
      const each = t.ppm / pool.length;
      rows.push(h('details', { class: 'opool' },
        h('summary', {}, `${pool.length} mögliche Gegenstände – je ${oneIn(each)}`),
        h('div', { class: 'olist' }, pool.map((x) => h('span', { class: 'oit' + (PF.owns(p, x.cat, x.id) ? ' have' : '') }, `${PF.CATALOG[x.cat].icon} ${x.it.name}`, PF.owns(p, x.cat, x.id) ? ' ✓' : ''))),
        h('small', {}, `Gegenstände, die du schon hast (✓), werden nicht gezogen. Hast du alle dieser Stufe, gibt es stattdessen ${nf.format(t.dup)} Taler.`)));
    }
  }
  return h('div', { class: 'odds' },
    h('div', { class: 'odd head' }, h('span', {}), h('span', {}, 'Gewinn'), h('span', {}, 'Chance'), h('span', {}, 'Etwa')),
    rows,
    h('p', { class: 'sub' }, 'Gezogen wird fair auf dem Server mit einer echten Zufallszahl zwischen 0 und 999.999 – niemand kann das Ergebnis beeinflussen.'));
}

function draw(card, opts) {
  const p = opts.me();
  if (!p) { card.append(h('h3', {}, 'Dafür brauchst du ein Konto.')); return; }
  const ready = PF.chestReady(p);
  const state = CS.busy ? 'shaking' : CS.prize ? 'opened r-' + prizeRarity(CS.prize) : ready ? 'ready' : 'closed';
  card.append(
    h('div', { class: 'ch-head' }, h('h2', {}, '🎁 Tägliche Truhe'), h('span', { class: 'beta' }, 'BETA')),
    h('p', { class: 'sub' }, 'Einmal am Tag gratis öffnen – mit etwas Glück steckt sogar ein mythischer Gegenstand drin.'),
    h('div', { class: 'ch-stage' }, chestEl(state), CS.prize ? prizeCard(p, CS.prize, opts) : null));
  const act = h('div', { class: 'row-actions' });
  if (CS.prize) {
    if (CS.prize.cat) act.append(h('button', { class: 'btn good', onclick: () => { PF.equip(p, CS.prize.cat, CS.prize.id); sfx.pop(); toast('✓ Ausgerüstet'); opts.onChange?.(); closeModal('chest'); } }, '✨ Gleich ausrüsten'));
    act.append(h('button', { class: 'btn ghost', onclick: () => closeModal('chest') }, 'Super!'));
  } else if (ready) {
    act.append(h('button', { class: 'btn good big ch-open' + (CS.busy ? ' dim' : ''), onclick: () => doOpen(card, opts) }, CS.busy ? 'Öffnet …' : '🔓 Truhe öffnen'));
  } else {
    const last = p.chest?.last;
    act.append(h('div', { class: 'ch-wait' }, h('b', {}, `Nächste Truhe in ${untilTomorrow()}`), last ? h('small', {}, `Heute gezogen: ${lastText(last)}`) : null));
  }
  card.append(act,
    h('button', { class: 'linkbtn center', onclick: () => { CS.showOdds = !CS.showOdds; sfx.tap(); refresh(card, opts); } }, CS.showOdds ? '▲ Wahrscheinlichkeiten ausblenden' : '📊 Wahrscheinlichkeiten anzeigen'),
);
  if (CS.showOdds) card.append(oddsTable(p));
}

function lastText(l) {
  if (l.cat) { const it = PF.itemOf(l.cat, l.id); return it ? `${it.name} (${rarityOf(it.price).name})` : 'Gegenstand'; }
  return `${nf.format(l.coins || 0)} Taler`;
}
function prizeRarity(prize) {
  if (prize.cat) return rarityOf(PF.itemOf(prize.cat, prize.id).price).id;
  return prize.coins >= 250 ? 'legend' : prize.coins >= 40 ? 'rare' : 'common';
}
function refresh() { CS.m?.refresh(); }

async function doOpen(card, opts) {
  if (CS.busy) return;
  const p = opts.me(); if (!p) return;
  CS.busy = true; refresh(card, opts); sfx.card();
  const t0 = Date.now();
  let prize;
  try { prize = await PF.openChest(p.id); }
  catch (e) { CS.busy = false; refresh(card, opts); sfx.error(); toast(e.message, 'err'); return; }
  await new Promise((ok) => setTimeout(ok, Math.max(0, 1600 - (Date.now() - t0))));
  CS.busy = false; CS.prize = prize;
  refresh(card, opts);
  const r = prizeRarity(prize), c = fx.center(card.querySelector('.tchest') || card);
  if (r === 'myth') { sfx.win(); fx.fireworks(14); fx.confettiRain(6000); toast('💎💎💎 MYTHISCH! Eine Chance von 1 zu 1.000.000! 💎💎💎'); }
  else if (r === 'legend') { sfx.win(); fx.fireworks(6); }
  else if (r === 'epic') { sfx.buy(); fx.confetti(c.x, c.y, 90); }
  else if (prize.cat) { sfx.buy(); fx.sparkle(c.x, c.y, 24); }
  else { sfx.coins(Math.min(8, 2 + Math.floor((prize.coins || 0) / 10))); fx.coinBurst(c.x, c.y, 14); }
  opts.onChange?.();
}
