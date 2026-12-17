// Das Mogul-Logo – genau wie das App-Icon (Haus-„M“ mit Dach, Schornstein und €-Münze), aber lebendig animiert.
// Wird in der Brettmitte gezeigt und ist als Sticker (Echtgeld) im Chat und in Nachrichten nutzbar.
let seq = 0;

// Wie das App-Icon: lila-blaue Kachel, rotes Hausdach mit Schornstein, goldenes „M“ als Hauswände, grüne €-Münze.
// Dazu (nur hier) Leben: Rauch aus dem Schornstein, die Münze dreht sich, Glanz und Funkeln.
const SPARK = (x, y, s, d) => `<path class="spark" style="animation-delay:${d}s" d="M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z" fill="#fff"/>`;
const M = 'M95 425 L95 222 L256 322 L417 222 L417 425';
const SVG = `<svg class="mlogo" viewBox="0 0 512 512" role="img" aria-label="Mogul-Logo">
<defs>
  <radialGradient id="bg@" cx=".3" cy=".22" r="1"><stop offset="0" stop-color="#5a3fd6"/><stop offset=".55" stop-color="#2c1f8a"/><stop offset="1" stop-color="#140f45"/></radialGradient>
  <radialGradient id="b1@" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7c3a9e"/><stop offset="1" stop-color="#7c3a9e" stop-opacity="0"/></radialGradient>
  <radialGradient id="b2@" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#2b4fb5"/><stop offset="1" stop-color="#2b4fb5" stop-opacity="0"/></radialGradient>
  <linearGradient id="gm@" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7d1"/><stop offset=".35" stop-color="#ffd54a"/><stop offset="1" stop-color="#ff9a1a"/></linearGradient>
  <linearGradient id="roof@" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b7a"/><stop offset="1" stop-color="#ee3a50"/></linearGradient>
  <radialGradient id="coin@" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#6ff0a8"/><stop offset=".6" stop-color="#22c06a"/><stop offset="1" stop-color="#128a48"/></radialGradient>
  <linearGradient id="gl@" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <clipPath id="tile@"><rect x="0" y="0" width="512" height="512" rx="112"/></clipPath>
</defs>
<g clip-path="url(#tile@)">
  <rect width="512" height="512" fill="url(#bg@)"/>
  <circle class="blob b1" cx="420" cy="80" r="230" fill="url(#b1@)"/>
  <circle class="blob b2" cx="70" cy="440" r="240" fill="url(#b2@)"/>
  <g class="smoke" fill="#fff">${[0, 1, 2].map((i) => `<circle class="puff" style="animation-delay:${i * 1.1}s" cx="374" cy="64" r="16" opacity="0"/>`).join('')}</g>
  <rect x="356" y="64" width="44" height="76" rx="10" fill="#8f1424"/>
  <rect x="352" y="60" width="44" height="76" rx="10" fill="url(#roof@)" stroke="#8f1424" stroke-width="6"/>
  <path d="M50 208 L256 70 L462 208" fill="none" stroke="#8f1424" stroke-width="44" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 12)"/>
  <path d="M50 208 L256 70 L462 208" fill="none" stroke="url(#roof@)" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
  <path class="glint" d="M50 208 L256 70 L462 208" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="60 900" opacity=".7"/>
  <g class="xm" fill="#fff"><path d="M40 196 L256 52 L472 196" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>${[[96, 168, 9], [150, 132, 11], [204, 96, 8], [300, 96, 10], [352, 130, 8], [410, 168, 11]].map(([x, y, r]) => `<circle cx="${x}" cy="${y + 8}" r="${r}"/>`).join('')}<rect x="346" y="48" width="56" height="20" rx="10"/></g>
  <path d="${M}" fill="none" stroke="#a85a00" stroke-width="62" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 14)"/>
  <path d="${M}" fill="none" stroke="url(#gm@)" stroke-width="62" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M80 236 L80 400 M432 236 L432 400" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".35"/>
  <g class="coin"><g class="spin">
    <circle cx="256" cy="336" r="52" fill="#0d6b37"/>
    <circle cx="256" cy="330" r="50" fill="url(#coin@)" stroke="#0d6b37" stroke-width="6"/>
    <circle cx="256" cy="330" r="38" fill="none" stroke="#b6f7d2" stroke-width="2.5" opacity=".6"/>
    <text x="256" y="351" text-anchor="middle" font-family="'Arial Black','Helvetica Neue',Arial,sans-serif" font-weight="900" font-size="60" fill="#064d26">€</text>
  </g></g>
  <rect width="512" height="250" fill="url(#gl@)"/>
  <g transform="rotate(24 256 256)"><rect class="shine" x="220" y="-120" width="60" height="760" fill="#fff" opacity=".13"/></g>
  ${SPARK(120, 110, 18, 0)}${SPARK(440, 300, 14, 1.2)}${SPARK(170, 470, 12, 2.1)}${SPARK(300, 150, 10, 2.9)}
</g>
<rect x="3" y="3" width="506" height="506" rx="110" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="6"/>
</svg>`;

export function logoSvg() { const k = 'l' + (++seq).toString(36); return SVG.replace(/@/g, k); }

// ───── Sticker ─────
// Text einer Nachricht, der einen Sticker meint. Der Server lässt ihn nur zu, wenn der Absender den Sticker besitzt.
export const stickerText = (id) => `[sticker:${id}]`;
export const stickerOf = (text) => { const m = /^\[sticker:([a-z0-9]+)\]$/.exec(String(text || '').trim()); return m ? m[1] : null; };
// Goldene Krone: bewusst ohne Animation (Akku) – der Glanz ist aufgemalt
const CROWN = `<svg class="mlogo mcrown" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Goldene Krone">
<defs>
  <radialGradient id="cb@" cx="50%" cy="28%" r="90%"><stop offset="0" stop-color="#14b8a6"/><stop offset=".5" stop-color="#0b4a5e"/><stop offset="1" stop-color="#050f26"/></radialGradient>
  <linearGradient id="cg@" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c2"/><stop offset=".4" stop-color="#ffd84a"/><stop offset="1" stop-color="#e0890f"/></linearGradient>
  <radialGradient id="rb@" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffb3c1"/><stop offset=".5" stop-color="#ef2f55"/><stop offset="1" stop-color="#8f1030"/></radialGradient>
  <radialGradient id="sb@" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#bfe3ff"/><stop offset=".5" stop-color="#2f7df0"/><stop offset="1" stop-color="#143a99"/></radialGradient>
  <radialGradient id="eb@" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#c8ffe0"/><stop offset=".5" stop-color="#22c55e"/><stop offset="1" stop-color="#0b6b3c"/></radialGradient>
  <clipPath id="cc@"><rect width="512" height="512" rx="110"/></clipPath>
</defs>
<g clip-path="url(#cc@)">
  <rect width="512" height="512" fill="url(#cb@)"/>
  <g opacity=".12" fill="#fff">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<polygon points="256,300 ${256 + 420 * Math.cos((i * Math.PI) / 4 - 0.12)},${300 + 420 * Math.sin((i * Math.PI) / 4 - 0.12)} ${256 + 420 * Math.cos((i * Math.PI) / 4 + 0.12)},${300 + 420 * Math.sin((i * Math.PI) / 4 + 0.12)}"/>`).join('')}</g>
  <ellipse cx="256" cy="440" rx="170" ry="22" fill="#000" opacity=".3"/>
  <g stroke="#8a4a00" stroke-width="10" stroke-linejoin="round">
    <path d="M104 352 L84 168 L184 256 L256 112 L328 256 L428 168 L408 352 Z" fill="url(#cg@)"/>
    <rect x="98" y="336" width="316" height="76" rx="22" fill="url(#cg@)"/>
    <circle cx="84" cy="156" r="22" fill="url(#cg@)"/><circle cx="256" cy="98" r="26" fill="url(#cg@)"/><circle cx="428" cy="156" r="22" fill="url(#cg@)"/>
  </g>
  <path d="M120 350 L104 200 L186 272 L256 150" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="256" cy="374" r="26" fill="url(#rb@)" stroke="#6b0f26" stroke-width="6"/><circle cx="248" cy="366" r="7" fill="#fff" opacity=".8"/>
  <circle cx="170" cy="374" r="17" fill="url(#sb@)" stroke="#0f2a74" stroke-width="5"/><circle cx="342" cy="374" r="17" fill="url(#eb@)" stroke="#064d2a" stroke-width="5"/>
  <circle cx="256" cy="98" r="9" fill="url(#rb@)"/><circle cx="84" cy="156" r="8" fill="url(#sb@)"/><circle cx="428" cy="156" r="8" fill="url(#eb@)"/>
  ${[[70, 90, 20], [450, 70, 16], [440, 300, 22], [62, 330, 14], [360, 60, 12]].map(([x, y, r]) => `<path d="M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z" fill="#fff" opacity=".85"/>`).join('')}
</g>
<rect x="3" y="3" width="506" height="506" rx="110" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="6"/>
</svg>`;
const crownSvg = () => CROWN.replace(/@/g, 'k' + (++seq).toString(36));
const ART = { logo: logoSvg, crown: crownSvg };
export function stickerHtml(id) { return ART[id] ? ART[id]() : '🏷️'; }
// Kurzer Text für Vorschauen und Hinweise
export const plainText = (text) => (stickerOf(text) ? '🏷️ Sticker' : text);
