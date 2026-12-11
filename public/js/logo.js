// Das Mogul-Logo: goldene Münze, ein „M“ aus zwei Häuserdächern mit beleuchteten Fenstern, Zylinder obendrauf, rotes Banner.
// Wird in der Brettmitte gezeigt und ist als Sticker (Echtgeld) im Chat und in Nachrichten nutzbar.
let seq = 0;

const SVG = `<svg class="mlogo" viewBox="0 0 200 200" role="img" aria-label="Mogul-Logo">
<defs>
  <linearGradient id="rim@" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2b0"/><stop offset=".3" stop-color="#f5c21b"/><stop offset=".55" stop-color="#b47b00"/><stop offset=".8" stop-color="#f7cf3a"/><stop offset="1" stop-color="#7a5200"/></linearGradient>
  <linearGradient id="bev@" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fff0a0"/><stop offset=".5" stop-color="#c98d00"/><stop offset="1" stop-color="#6b4600"/></linearGradient>
  <radialGradient id="fld@" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#3b4fd8"/><stop offset=".55" stop-color="#1b2a8f"/><stop offset="1" stop-color="#0b1247"/></radialGradient>
  <linearGradient id="gm@" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".35" stop-color="#ffd23f"/><stop offset=".7" stop-color="#e09a00"/><stop offset="1" stop-color="#8a5a00"/></linearGradient>
  <linearGradient id="rib@" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a6a"/><stop offset=".55" stop-color="#d4142e"/><stop offset="1" stop-color="#7e0618"/></linearGradient>
  <linearGradient id="hat@" x1="0" x2="1"><stop offset="0" stop-color="#050510"/><stop offset=".4" stop-color="#3a3a52"/><stop offset=".55" stop-color="#55556e"/><stop offset="1" stop-color="#050510"/></linearGradient>
  <radialGradient id="win@"><stop offset="0" stop-color="#fff7c0"/><stop offset="1" stop-color="#ffb800"/></radialGradient>
  <linearGradient id="gls@" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <clipPath id="clip@"><circle cx="100" cy="100" r="78"/></clipPath>
</defs>
<ellipse cx="100" cy="190" rx="70" ry="8" fill="#000" opacity=".28"/>
<circle cx="100" cy="100" r="96" fill="url(#rim@)"/>
<circle cx="100" cy="100" r="91" fill="none" stroke="#7a5200" stroke-width="5" stroke-dasharray="2.2 2.6" opacity=".55"/>
<circle cx="100" cy="100" r="85" fill="url(#bev@)"/>
<circle cx="100" cy="100" r="78" fill="url(#fld@)"/>
<g clip-path="url(#clip@)">
  <g class="rays" opacity=".22" stroke="#ffd23f" stroke-width="6"><path d="M100 100 L100 10 M100 100 L164 36 M100 100 L190 100 M100 100 L36 36 M100 100 L10 100 M100 100 L64 18 M100 100 L136 18 M100 100 L182 64 M100 100 L18 64"/></g>
  <g class="spark" fill="#fff"><circle cx="48" cy="58" r="1.6"/><circle cx="156" cy="62" r="1.4"/><circle cx="40" cy="104" r="1.2"/><circle cx="162" cy="110" r="1.6"/><circle cx="70" cy="40" r="1.1"/><circle cx="134" cy="42" r="1.2"/></g>
  <path d="M22 156 Q100 140 178 156 L178 190 L22 190Z" fill="#0a0f3a" opacity=".5"/>
</g>
<g class="emb">
  <path d="M46 138 L46 92 L73 66 L100 92 L127 66 L154 92 L154 138 L128 138 L128 104 L100 124 L72 104 L72 138 Z" fill="#5a3a00" transform="translate(2.5 3)"/>
  <path d="M46 138 L46 92 L73 66 L100 92 L127 66 L154 92 L154 138 L128 138 L128 104 L100 124 L72 104 L72 138 Z" fill="url(#gm@)" stroke="#8a5a00" stroke-width="2" stroke-linejoin="round"/>
  <path d="M46 92 L73 66 L100 92 L127 66 L154 92" fill="none" stroke="#fff6c8" stroke-width="2.2" stroke-linejoin="round" opacity=".8"/>
  <g class="wins"><rect x="55" y="96" width="9" height="9" rx="1.5" fill="url(#win@)"/><rect x="55" y="112" width="9" height="9" rx="1.5" fill="url(#win@)"/>
    <rect x="136" y="96" width="9" height="9" rx="1.5" fill="url(#win@)"/><rect x="136" y="112" width="9" height="9" rx="1.5" fill="url(#win@)"/>
    <circle cx="73" cy="82" r="4" fill="url(#win@)"/><circle cx="127" cy="82" r="4" fill="url(#win@)"/></g>
</g>
<g class="hat" transform="rotate(-8 100 50)">
  <ellipse cx="100" cy="64" rx="27" ry="6.5" fill="#05050f"/>
  <rect x="83" y="30" width="34" height="34" rx="3" fill="url(#hat@)"/>
  <rect x="83" y="52" width="34" height="7" fill="url(#gm@)"/>
  <ellipse cx="100" cy="30" rx="17" ry="4" fill="#2b2b40"/>
  <rect x="88" y="33" width="4" height="18" rx="2" fill="#fff" opacity=".18"/>
</g>
<g class="stars" fill="url(#gm@)" stroke="#8a5a00" stroke-width=".8">
  <path d="M52 44 l3 6.4 7 .8 -5.2 4.8 1.4 7 -6.2 -3.6 -6.2 3.6 1.4 -7 -5.2 -4.8 7 -.8Z"/>
  <path d="M148 44 l3 6.4 7 .8 -5.2 4.8 1.4 7 -6.2 -3.6 -6.2 3.6 1.4 -7 -5.2 -4.8 7 -.8Z"/>
</g>
<g class="ribbon">
  <path d="M18 146 L38 140 L38 170 L18 176 L26 160Z" fill="#8e0a1e"/><path d="M182 146 L162 140 L162 170 L182 176 L174 160Z" fill="#8e0a1e"/>
  <path d="M30 138 Q100 124 170 138 L170 166 Q100 152 30 166Z" fill="url(#rib@)" stroke="#5e0412" stroke-width="1.5"/>
  <path d="M30 140 Q100 126 170 140" fill="none" stroke="#ff9aa6" stroke-width="1.5" opacity=".7"/>
  <text x="100" y="159" text-anchor="middle" font-family="'Arial Black', 'Helvetica Neue', Arial, sans-serif" font-weight="900" font-size="25" letter-spacing="4" fill="#5e0412" transform="translate(1.5 2)">MOGUL</text>
  <text x="100" y="159" text-anchor="middle" font-family="'Arial Black', 'Helvetica Neue', Arial, sans-serif" font-weight="900" font-size="25" letter-spacing="4" fill="#fff4c2" stroke="#b47b00" stroke-width=".6">MOGUL</text>
</g>
<g clip-path="url(#clip@)" pointer-events="none"><g transform="rotate(22 100 100)"><rect class="shine" x="88" y="-30" width="24" height="260" fill="#fff" opacity=".2"/></g></g>
<ellipse cx="80" cy="52" rx="52" ry="30" fill="url(#gls@)" transform="rotate(-25 80 52)" opacity=".55" pointer-events="none"/>
</svg>`;

export function logoSvg() { const k = 'l' + (++seq).toString(36); return SVG.replace(/@/g, k); }

// ───── Sticker ─────
// Text einer Nachricht, der einen Sticker meint. Der Server lässt ihn nur zu, wenn der Absender den Sticker besitzt.
export const stickerText = (id) => `[sticker:${id}]`;
export const stickerOf = (text) => { const m = /^\[sticker:([a-z0-9]+)\]$/.exec(String(text || '').trim()); return m ? m[1] : null; };
const ART = { logo: logoSvg };
export function stickerHtml(id) { return ART[id] ? ART[id]() : '🏷️'; }
// Kurzer Text für Vorschauen und Hinweise
export const plainText = (text) => (stickerOf(text) ? '🏷️ Sticker' : text);
