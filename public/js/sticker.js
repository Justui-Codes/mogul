// Sticker-Auswahl für Spiel-Chat und Nachrichten. Gekaufte Sticker lassen sich senden, die anderen zeigen eine Vorschau und den Preis.
import { h, openModal, closeModal } from './dom.js';
import { STICKERS } from './data.js';
import { activeProfile, owns } from './profile.js';
import { sfx } from './sfx.js';
import { stickerHtml, stickerText, stickerOf } from './logo.js';

const eur = (c) => (c / 100).toFixed(2).replace('.', ',') + ' €';
// Sticker als Element (für Chat-Blasen)
export const stickerEl = (id) => h('div', { class: 'stk', html: stickerHtml(id) });
export { stickerOf };

export function openStickers(send) {
  const p = activeProfile();
  openModal('stickers', (card) => card.append(
    h('h3', {}, '🏷️ Sticker'),
    h('div', { class: 'stk-grid' }, STICKERS.map((s) => {
      const own = !!p && owns(p, 'sticker', s.id);
      return h('div', { class: 'stk-item' + (own ? ' own' : ' locked') },
        h('div', { class: 'stk', html: stickerHtml(s.id) }),
        h('b', {}, s.name),
        own ? h('button', { class: 'btn good sm', onclick: () => { sfx.pop(); closeModal('stickers'); send(stickerText(s.id)); } }, 'Senden')
          : h('div', { class: 'stk-buy' }, h('small', {}, `🔒 Nur für Käufer · ${eur(s.eur)}`),
            h('button', { class: 'btn sm', onclick: () => { closeModal('stickers'); window.dispatchEvent(new CustomEvent('mogul:shop', { detail: 'sticker' })); } }, '🛒 Im Shop kaufen')));
    }))), { mw: 420 });
}
