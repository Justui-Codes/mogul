// Erzeugt die App-Icons (PNG) aus einer SVG-Vorlage.  Aufruf: node tools/make-icons.cjs
// Dazu eine Weihnachts-Fassung in icons/xmas/ – der Server liefert sie vom 1. Dezember bis 6. Januar aus.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
// Weihnachten: Schneeflocken, Schnee auf Dach, Schornstein und M, Lichterkette, Schneedecke
const flake = (x, y, r, o) => `<g transform="translate(${x} ${y})" stroke="#fff" stroke-width="${r / 4}" stroke-linecap="round" opacity="${o}">${[0, 60, 120].map((a) => `<line x1="0" y1="${-r}" x2="0" y2="${r}" transform="rotate(${a})"/>`).join('')}</g>`;
const XBG = [[70, 70, 14, .8], [170, 30, 8, .6], [470, 250, 10, .7], [40, 300, 9, .6], [300, 24, 7, .5], [480, 380, 12, .7], [30, 190, 6, .5], [440, 30, 7, .5]].map((f) => flake(...f)).join('')
  + [[120, 120], [215, 40], [330, 50], [485, 150], [20, 410], [470, 470], [140, 470], [380, 440], [60, 250]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#fff" opacity=".7"/>`).join('');
const LIGHTS = ['#ef4444', '#facc15', '#38bdf8', '#4ade80', '#f472b6'];
const XROOF = `
    <path d="M42 178 Q40 166 54 162 L256 28 L458 162 Q472 166 470 178 Q456 170 446 182 Q436 168 424 176 L256 66 L88 176 Q76 168 66 182 Q56 170 42 178 Z" fill="#fff"/>
    <path d="M148 134 Q152 152 158 132 M210 94 Q214 108 220 92 M292 92 Q298 108 302 94 M354 132 Q360 152 364 134" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none"/>
    <path d="M354 62 Q354 46 370 48 Q380 38 392 48 Q406 46 404 62 Z" fill="#fff"/>
    <path d="M70 176 Q160 140 256 82 Q352 140 442 176" fill="none" stroke="#14532d" stroke-width="4"/>
    ${[[96, 162], [136, 140], [176, 117], [216, 96], [296, 96], [336, 117], [376, 140], [416, 162]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y + 12}" rx="9" ry="12" fill="${LIGHTS[i % 5]}" stroke="#0f172a" stroke-width="2"/><circle cx="${x - 3}" cy="${y + 8}" r="3" fill="#fff" opacity=".7"/>`).join('')}`;
const XGROUND = `<path d="M0 456 Q90 420 180 446 T360 440 T512 432 V512 H0 Z" fill="#e8f1ff"/><path d="M0 480 Q120 456 250 474 T512 466 V512 H0 Z" fill="#fff"/>`;
const svg = (pad, xmas = false) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="30%" cy="18%" r="95%"><stop offset="0" stop-color="#4a2fb8"/><stop offset=".55" stop-color="#1d1158"/><stop offset="1" stop-color="#080c26"/></radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c2"/><stop offset=".45" stop-color="#ffcc33"/><stop offset="1" stop-color="#ff9d1c"/></linearGradient>
    <linearGradient id="green" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ff0a6"/><stop offset="1" stop-color="#14a85f"/></linearGradient>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#000" flood-opacity=".45"/></filter>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="400" cy="90" r="150" fill="#ff3d81" opacity=".18"/><circle cx="90" cy="450" r="170" fill="#2ad4ff" opacity=".16"/>${xmas ? XBG : ''}
  <g transform="translate(256 262) scale(${pad}) translate(-256 -256)" filter="url(#sh)">
    <path d="M96 400 V196 L256 300 L416 196 V400" fill="none" stroke="#8a4a00" stroke-width="62" stroke-linejoin="round" stroke-linecap="round" transform="translate(0 10)"/>
    <path d="M96 400 V196 L256 300 L416 196 V400" fill="none" stroke="url(#gold)" stroke-width="58" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M60 188 L256 56 L452 188" fill="none" stroke="#7a0f18" stroke-width="40" stroke-linejoin="round" stroke-linecap="round" transform="translate(0 8)"/>
    <path d="M60 188 L256 56 L452 188" fill="none" stroke="#ff5468" stroke-width="36" stroke-linejoin="round" stroke-linecap="round"/>
    <rect x="360" y="60" width="38" height="70" rx="6" fill="#ff5468" stroke="#7a0f18" stroke-width="6"/>${xmas ? XROOF : ''}
    <circle cx="256" cy="330" r="46" fill="url(#green)" stroke="#0b6b3c" stroke-width="8"/>
    <text x="256" y="350" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="900" font-size="62" text-anchor="middle" fill="#04301b">€</text>
  </g>${xmas ? XGROUND : ''}
</svg>`;
(async () => {
  const out = path.join(__dirname, '..', 'public', 'icons'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const pg = await b.newPage();
  fs.mkdirSync(path.join(out, 'xmas'), { recursive: true });
  const jobs = [['icon-512.png', 512, 1], ['icon-192.png', 192, 1], ['apple-touch-icon.png', 180, 1], ['icon-maskable-512.png', 512, 0.72]];
  for (const xmas of [false, true]) for (const [file, size, pad] of jobs) {
    await pg.setViewportSize({ width: size, height: size });
    await pg.setContent(`<html><body style="margin:0;background:#080c26">${svg(pad, xmas).replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
    await pg.screenshot({ path: path.join(out, xmas ? 'xmas' : '', file) });
    console.log('✓', xmas ? 'xmas/' + file : file);
  }
  await b.close();
})();
