// Das Mogul-Logo: geschliffenes Smaragd-Achteck mit Goldrand im Lorbeerkranz, ein 3D-Gold-„M“ aus zwei Hochhäusern,
// eine Krone mit Rubinen und Saphiren, rotes Banner, Lichtstrahlen und Funkeln.
// Wird in der Brettmitte gezeigt und ist als Sticker (Echtgeld) im Chat und in Nachrichten nutzbar.
let seq = 0;

// Lorbeerkranz: Blätter entlang eines Bogens (einmal berechnet)
const LAUREL = (() => {
  const left = [];
  for (let k = 0; k < 9; k++) {
    const deg = 118 + k * 12.5, a = (deg * Math.PI) / 180;           // unten links → oben links (y nach unten)
    const sz = 1 - k * 0.045;
    for (const off of [-7, 7]) {                                       // Blattpaar: innen und außen am Zweig
      const r = 86 + off * 0.9, x = 100 + Math.cos(a) * r, y = 102 + Math.sin(a) * r;
      const rot = deg + 90 + (off < 0 ? 35 : -35);                     // entlang des Zweigs, schräg nach oben
      left.push(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(10 * sz).toFixed(1)}" ry="${(4 * sz).toFixed(1)}" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`);
    }
  }
  const stem = (() => { const p = []; for (let d = 108; d <= 222; d += 6) { const a = (d * Math.PI) / 180; p.push(`${(100 + Math.cos(a) * 86).toFixed(1)} ${(102 + Math.sin(a) * 86).toFixed(1)}`); } return `<path d="M${p.join(' L')}" fill="none" stroke="#8a5200" stroke-width="2.4" stroke-linecap="round"/>`; })();
  const one = stem + left.join('');
  return `<g>${one}</g><g transform="translate(200 0) scale(-1 1)">${one}</g>`;
})();
// Achteck (geschliffener Edelstein)
const oct = (r, cx = 100, cy = 100) => Array.from({ length: 8 }, (_, i) => { const a = ((22.5 + i * 45) * Math.PI) / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const pts = (p) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const OUT = oct(70), TAB = oct(50);
const FACETS = OUT.map((p, i) => { const q = OUT[(i + 1) % 8], u = TAB[(i + 1) % 8], v = TAB[i]; return `<polygon points="${pts([p, q, u, v])}" fill="url(#${i % 2 ? 'fa' : 'fb'}@)"/>`; }).join('');
const MPATH = 'M57 134 L57 74 L77 74 L100 103 L123 74 L143 74 L143 134 L124 134 L124 104 L104 127 L96 127 L76 104 L76 134 Z';
const EXTRUDE = Array.from({ length: 6 }, (_, i) => `<path d="${MPATH}" transform="translate(${(i * 0.7).toFixed(1)} ${(i * 0.9).toFixed(1)})" fill="${i === 5 ? '#3d2300' : '#7a4a00'}"/>`).reverse().join('');
const SPARK = (x, y, s, d) => `<path class="spark" style="animation-delay:${d}s" d="M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z" fill="#fff8d6"/>`;

const SVG = `<svg class="mlogo" viewBox="0 0 200 200" role="img" aria-label="Mogul-Logo">
<defs>
  <linearGradient id="gold@" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".28" stop-color="#ffd34a"/><stop offset=".62" stop-color="#e29a00"/><stop offset="1" stop-color="#8a5200"/></linearGradient>
  <linearGradient id="face@" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".25" stop-color="#ffe066"/><stop offset=".6" stop-color="#f3b300"/><stop offset="1" stop-color="#c47a00"/></linearGradient>
  <linearGradient id="leaf@" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a0"/><stop offset=".5" stop-color="#e8a810"/><stop offset="1" stop-color="#9a6200"/></linearGradient>
  <radialGradient id="tab@" cx=".42" cy=".32" r=".8"><stop offset="0" stop-color="#34d399"/><stop offset=".45" stop-color="#0e8f68"/><stop offset="1" stop-color="#03382a"/></radialGradient>
  <linearGradient id="fa@" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5eead4"/><stop offset="1" stop-color="#047857"/></linearGradient>
  <linearGradient id="fb@" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#065f46"/><stop offset="1" stop-color="#022c22"/></linearGradient>
  <linearGradient id="rib@" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b7d"/><stop offset=".5" stop-color="#d4142e"/><stop offset="1" stop-color="#7e0618"/></linearGradient>
  <radialGradient id="ruby@"><stop offset="0" stop-color="#ffd1d8"/><stop offset=".4" stop-color="#ff2d55"/><stop offset="1" stop-color="#7a0020"/></radialGradient>
  <radialGradient id="sapph@"><stop offset="0" stop-color="#dbeafe"/><stop offset=".45" stop-color="#3b82f6"/><stop offset="1" stop-color="#1e2a7a"/></radialGradient>
  <radialGradient id="glow@"><stop offset="0" stop-color="#fff3b0" stop-opacity=".9"/><stop offset="1" stop-color="#ffd34a" stop-opacity="0"/></radialGradient>
  <radialGradient id="win@"><stop offset="0" stop-color="#fffbd0"/><stop offset="1" stop-color="#ffb800"/></radialGradient>
  <clipPath id="gem@"><polygon points="${pts(OUT)}"/></clipPath>
</defs>
<circle cx="100" cy="100" r="98" fill="url(#glow@)" opacity=".55"/>
<g class="beam" opacity=".28" fill="#ffe27a"><path d="M100 100 L86 0 L114 0Z"/><path d="M100 100 L86 200 L114 200Z"/><path d="M100 100 L0 86 L0 114Z"/><path d="M100 100 L200 86 L200 114Z"/></g>
<g class="laurel" fill="url(#leaf@)" stroke="#7a4a00" stroke-width=".6">${LAUREL}</g>
<polygon points="${pts(oct(76))}" fill="url(#gold@)" stroke="#5c3700" stroke-width="1.5"/>
<polygon points="${pts(oct(73))}" fill="none" stroke="#fff3b0" stroke-width="1" opacity=".7"/>
${FACETS}
<polygon points="${pts(TAB)}" fill="url(#tab@)"/>
<g clip-path="url(#gem@)">
  <g class="city" fill="#022c22" opacity=".75"><rect x="36" y="118" width="12" height="40"/><rect x="50" y="108" width="9" height="50"/><rect x="146" y="112" width="10" height="46"/><rect x="158" y="120" width="12" height="40"/><rect x="40" y="112" width="3" height="6"/></g>
  <g class="tw" fill="#fde68a"><rect x="39" y="122" width="2.5" height="2.5"/><rect x="44" y="128" width="2.5" height="2.5"/><rect x="52" y="114" width="2.5" height="2.5"/><rect x="149" y="118" width="2.5" height="2.5"/><rect x="161" y="126" width="2.5" height="2.5"/></g>
  <g transform="rotate(24 100 100)"><rect class="shine" x="86" y="-40" width="22" height="280" fill="#fff" opacity=".22"/></g>
</g>
<g class="emb">
  ${EXTRUDE}
  <path d="${MPATH}" fill="url(#face@)" stroke="#8a5200" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M57 74 L77 74 L100 103 L123 74 L143 74" fill="none" stroke="#fffbe6" stroke-width="2" stroke-linejoin="round" opacity=".9"/>
  <g class="wins">${[0, 1, 2].map((r) => `<rect x="62" y="${84 + r * 15}" width="9" height="8" rx="1.5" fill="url(#win@)"/><rect x="129" y="${84 + r * 15}" width="9" height="8" rx="1.5" fill="url(#win@)"/>`).join('')}</g>
</g>
<g class="crown">
  <path d="M70 70 L66 44 L84 56 L100 34 L116 56 L134 44 L130 70 Z" fill="url(#gold@)" stroke="#5c3700" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M70 70 L66 44 L84 56 L100 34" fill="none" stroke="#fff6c4" stroke-width="1.3" opacity=".8"/>
  <rect x="68" y="64" width="64" height="9" rx="3" fill="url(#face@)" stroke="#5c3700" stroke-width="1.2"/>
  <circle cx="66" cy="43" r="4" fill="url(#face@)" stroke="#5c3700"/><circle cx="134" cy="43" r="4" fill="url(#face@)" stroke="#5c3700"/>
  <circle class="gem" cx="100" cy="32" r="5" fill="url(#ruby@)" stroke="#5c0016"/>
  <circle class="gem" cx="84" cy="68.5" r="3" fill="url(#sapph@)"/><circle class="gem big" cx="100" cy="68.5" r="3.8" fill="url(#ruby@)"/><circle class="gem" cx="116" cy="68.5" r="3" fill="url(#sapph@)"/>
</g>
<g class="ribbon">
  <path d="M14 152 L40 144 L40 176 L14 184 L24 167Z" fill="#7e0618"/><path d="M186 152 L160 144 L160 176 L186 184 L176 167Z" fill="#7e0618"/>
  <path d="M40 144 L48 150 L48 172 L40 176Z M160 144 L152 150 L152 172 L160 176Z" fill="#4a0010"/>
  <path d="M28 140 Q100 124 172 140 L172 170 Q100 154 28 170Z" fill="url(#rib@)" stroke="#5e0412" stroke-width="1.5"/>
  <path d="M30 143 Q100 127 170 143" fill="none" stroke="#ffb0ba" stroke-width="1.4" opacity=".7"/>
  <text x="101.2" y="163.4" text-anchor="middle" font-family="'Arial Black','Helvetica Neue',Arial,sans-serif" font-weight="900" font-size="24" letter-spacing="5" fill="#4a0010">MOGUL</text>
  <text x="100" y="162" text-anchor="middle" font-family="'Arial Black','Helvetica Neue',Arial,sans-serif" font-weight="900" font-size="24" letter-spacing="5" fill="url(#face@)" stroke="#8a5200" stroke-width=".7">MOGUL</text>
</g>
${SPARK(34, 36, 8, 0)}${SPARK(168, 30, 6, 0.9)}${SPARK(176, 112, 5, 1.7)}${SPARK(22, 104, 5, 2.4)}${SPARK(128, 26, 4, 3.1)}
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
