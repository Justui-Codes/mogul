// Erzeugt die App-Icons (PNG) aus einer SVG-Vorlage.  Aufruf: node tools/make-icons.cjs
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const svg = (pad) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="30%" cy="18%" r="95%"><stop offset="0" stop-color="#4a2fb8"/><stop offset=".55" stop-color="#1d1158"/><stop offset="1" stop-color="#080c26"/></radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c2"/><stop offset=".45" stop-color="#ffcc33"/><stop offset="1" stop-color="#ff9d1c"/></linearGradient>
    <linearGradient id="green" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ff0a6"/><stop offset="1" stop-color="#14a85f"/></linearGradient>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#000" flood-opacity=".45"/></filter>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="400" cy="90" r="150" fill="#ff3d81" opacity=".18"/><circle cx="90" cy="450" r="170" fill="#2ad4ff" opacity=".16"/>
  <g transform="translate(256 262) scale(${pad}) translate(-256 -256)" filter="url(#sh)">
    <path d="M96 400 V196 L256 300 L416 196 V400" fill="none" stroke="#8a4a00" stroke-width="62" stroke-linejoin="round" stroke-linecap="round" transform="translate(0 10)"/>
    <path d="M96 400 V196 L256 300 L416 196 V400" fill="none" stroke="url(#gold)" stroke-width="58" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M60 188 L256 56 L452 188" fill="none" stroke="#7a0f18" stroke-width="40" stroke-linejoin="round" stroke-linecap="round" transform="translate(0 8)"/>
    <path d="M60 188 L256 56 L452 188" fill="none" stroke="#ff5468" stroke-width="36" stroke-linejoin="round" stroke-linecap="round"/>
    <rect x="360" y="60" width="38" height="70" rx="6" fill="#ff5468" stroke="#7a0f18" stroke-width="6"/>
    <circle cx="256" cy="330" r="46" fill="url(#green)" stroke="#0b6b3c" stroke-width="8"/>
    <text x="256" y="350" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="900" font-size="62" text-anchor="middle" fill="#04301b">€</text>
  </g>
</svg>`;
(async () => {
  const out = path.join(__dirname, '..', 'public', 'icons'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const pg = await b.newPage();
  const jobs = [['icon-512.png', 512, 1], ['icon-192.png', 192, 1], ['apple-touch-icon.png', 180, 1], ['icon-maskable-512.png', 512, 0.72]];
  for (const [file, size, pad] of jobs) {
    await pg.setViewportSize({ width: size, height: size });
    await pg.setContent(`<html><body style="margin:0;background:#080c26">${svg(pad).replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
    await pg.screenshot({ path: path.join(out, file) });
    console.log('✓', file);
  }
  await b.close();
})();
