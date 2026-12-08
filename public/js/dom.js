// Kleine DOM-Helfer: Elemente bauen (ohne innerHTML für Spielernamen), Toasts, Modals
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export function toast(msg, kind = '') {
  const el = h('div', { class: 'toast ' + kind }, msg);
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 3300);
}

// ───────── Modals ─────────
const modals = new Map();

export function openModal(id, render, { mw, dismiss = true, cls = '', onClose } = {}) {
  let m = modals.get(id);
  if (m) { m.render = render; m.refresh(); return m; }
  const back = h('div', { class: 'modal ' + cls, onclick: (e) => { if (e.target === back && m.dismiss) closeModal(id); } });
  const card = h('div', { class: 'mcard', style: mw ? `--mw:${mw}px` : '' });
  back.append(card);
  $('#modals').append(back);
  m = {
    id, back, card, render, dismiss, onClose,
    refresh() {
      const sc = card.scrollTop;
      card.innerHTML = '';
      this.render(card, this);
      if (this.dismiss) card.append(h('button', { class: 'icon-btn x', onclick: () => closeModal(id), 'aria-label': 'Schließen' }, '✕'));
      card.scrollTop = sc;
    },
  };
  modals.set(id, m);
  m.refresh();
  return m;
}

export function closeModal(id) {
  const m = modals.get(id);
  if (!m) return;
  modals.delete(id);
  m.back.classList.add('closing');
  setTimeout(() => m.back.remove(), 260);
  if (m.onClose) m.onClose();
}
export const isOpen = (id) => modals.has(id);
export const refreshModals = () => { for (const m of modals.values()) m.refresh(); };
export const closeAllModals = () => { for (const id of [...modals.keys()]) closeModal(id); };
