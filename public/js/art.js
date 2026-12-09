// Zeichnungen (SVG): Häuser & Hotels in 3D, Feld-Symbole, Karten
// Die Häuser sind isometrisch gezeichnet – grünes Haus mit Giebel vorn, langes rotes Hotel.

export const HOUSE3D = `<svg class="b3d house3d" viewBox="0 0 32 36" aria-hidden="true">
<defs>
<linearGradient id="hsF" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ee07f"/><stop offset="1" stop-color="#23a447"/></linearGradient>
<linearGradient id="hsS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1b8238"/><stop offset="1" stop-color="#11602a"/></linearGradient>
<linearGradient id="hsR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3f9a52"/><stop offset=".5" stop-color="#1f6e33"/><stop offset="1" stop-color="#134d23"/></linearGradient>
</defs>
<ellipse cx="17" cy="33.2" rx="14.5" ry="2.6" fill="rgba(0,0,0,.32)"/>
<polygon points="16,33 28.5,28 28.5,17.2 16,22" fill="url(#hsS)"/>
<polygon points="3,33 16,33 16,22 9.5,13.6 3,22" fill="url(#hsF)"/>
<polygon points="9.5,13.6 16,22 28.5,17.2 22,8.8" fill="url(#hsR)"/>
<path d="M11.1 15.7 L23.6 10.9 M12.7 17.8 L25.2 13 M14.4 19.9 L26.9 15.1" stroke="rgba(0,0,0,.22)" stroke-width=".7"/>
<rect x="21.6" y="7.6" width="2.6" height="5.2" fill="#8a3b22" stroke="#4d1d0e" stroke-width=".5"/><rect x="21.3" y="7" width="3.2" height="1.1" fill="#a9492b"/>
<polygon points="19,27.6 21.6,26.6 21.6,23.4 19,24.4" fill="#ffe9a0" stroke="#0b4a1c" stroke-width=".5"/>
<polygon points="23.6,25.9 26.2,24.9 26.2,21.7 23.6,22.7" fill="#ffd66b" stroke="#0b4a1c" stroke-width=".5"/>
<rect x="8" y="26.2" width="3.4" height="6.8" rx="1.6" fill="#7a3d1c" stroke="#3a1a08" stroke-width=".5"/><circle cx="10.6" cy="29.8" r=".35" fill="#ffd34d"/>
<circle cx="9.6" cy="20.4" r="1.7" fill="#ffe9a0" stroke="#0b4a1c" stroke-width=".6"/><path d="M9.6 18.7 V22.1 M7.9 20.4 H11.3" stroke="#0b4a1c" stroke-width=".4"/>
<path d="M3 33 H16 L28.5 28 V17.2 L22 8.8 L9.5 13.6 L3 22 Z M16 33 V22 L9.5 13.6 M16 22 L28.5 17.2" fill="none" stroke="#0a3f17" stroke-width=".75" stroke-linejoin="round"/>
<path d="M9.8 14 L21.8 9.3" stroke="#c9ffd6" stroke-width=".8" stroke-linecap="round" opacity=".9"/>
<path d="M3.4 22.2 L9.4 14.4" stroke="#d4ffe0" stroke-width=".6" opacity=".7"/>
</svg>`;

export const HOTEL3D = `<svg class="b3d hotel3d" viewBox="0 0 52 44" aria-hidden="true">
<defs>
<linearGradient id="htF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6a5c"/><stop offset="1" stop-color="#d0251e"/></linearGradient>
<linearGradient id="htS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9c1915"/><stop offset="1" stop-color="#6e0f0c"/></linearGradient>
<linearGradient id="htT" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff9d93"/><stop offset="1" stop-color="#e2463c"/></linearGradient>
</defs>
<ellipse cx="25" cy="41.6" rx="24" ry="2.6" fill="rgba(0,0,0,.32)"/>
<polygon points="34,41.5 48,36 48,10 34,15.5" fill="url(#htS)"/>
<polygon points="3,41.5 34,41.5 34,15.5 3,15.5" fill="url(#htF)"/>
<polygon points="3,15.5 34,15.5 48,10 17,10" fill="url(#htT)"/>
<rect x="15" y="4.6" width="13" height="5.4" rx="1" fill="#1d1d2b" stroke="#ffd34d" stroke-width=".6"/>
<text x="21.5" y="8.9" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="4.2" fill="#ffd34d">HOTEL</text>
<g fill="#ffe7a1" stroke="#7a110d" stroke-width=".4">
<rect x="5.5" y="18" width="3.6" height="3.4" rx=".4"/><rect x="11.5" y="18" width="3.6" height="3.4" rx=".4" fill="#8fd3ff"/><rect x="17.5" y="18" width="3.6" height="3.4" rx=".4"/><rect x="23.5" y="18" width="3.6" height="3.4" rx=".4" fill="#8fd3ff"/><rect x="29" y="18" width="3.2" height="3.4" rx=".4"/>
<rect x="5.5" y="24.4" width="3.6" height="3.4" rx=".4" fill="#8fd3ff"/><rect x="11.5" y="24.4" width="3.6" height="3.4" rx=".4"/><rect x="17.5" y="24.4" width="3.6" height="3.4" rx=".4"/><rect x="23.5" y="24.4" width="3.6" height="3.4" rx=".4"/><rect x="29" y="24.4" width="3.2" height="3.4" rx=".4" fill="#8fd3ff"/>
<rect x="5.5" y="30.8" width="3.6" height="3.4" rx=".4"/><rect x="11.5" y="30.8" width="3.6" height="3.4" rx=".4" fill="#8fd3ff"/><rect x="23.5" y="30.8" width="3.6" height="3.4" rx=".4"/><rect x="29" y="30.8" width="3.2" height="3.4" rx=".4"/>
<polygon points="37,21.4 40,20.2 40,17 37,18.2"/><polygon points="42.5,19.2 45.5,18 45.5,14.8 42.5,16"/>
<polygon points="37,27.6 40,26.4 40,23.2 37,24.4" fill="#8fd3ff"/><polygon points="42.5,25.4 45.5,24.2 45.5,21 42.5,22.2"/>
<polygon points="37,33.8 40,32.6 40,29.4 37,30.6"/><polygon points="42.5,31.6 45.5,30.4 45.5,27.2 42.5,28.4" fill="#8fd3ff"/>
</g>
<rect x="16.6" y="33" width="5.2" height="8.5" rx=".6" fill="#3a0a08" stroke="#ffd34d" stroke-width=".5"/>
<path d="M14.5 32.6 H23.9 L22.9 30.8 H15.5 Z" fill="#ffd34d" stroke="#7a5300" stroke-width=".4"/>
<path d="M3 41.5 H34 L48 36 V10 L17 10 L3 15.5 Z M34 41.5 V15.5 L48 10 M3 15.5 H34" fill="none" stroke="#5e0b08" stroke-width=".8" stroke-linejoin="round"/>
<path d="M17.4 10.4 H47" stroke="#ffd1cc" stroke-width=".7" opacity=".9"/>
</svg>`;

// Frei Parken: das rote Auto
export const CAR_SVG = `<svg class="car-ic" viewBox="0 0 64 36" aria-hidden="true">
<ellipse cx="32" cy="32.5" rx="28" ry="2.6" fill="rgba(0,0,0,.25)"/>
<path d="M5 25 Q4 18 12 17 L19 16 Q24 7 33 7 L41 7 Q48 8 51 16 L56 17 Q61 18 60 24 L60 27 L5 27 Z" fill="#e2231a" stroke="#6d0b07" stroke-width="1.3" stroke-linejoin="round"/>
<path d="M21.5 16 Q26 9.6 32.2 9.6 L32.2 16 Z" fill="#cdeeff" stroke="#6d0b07" stroke-width=".9"/>
<path d="M34.4 9.6 L40.5 9.6 Q45.5 10.5 48 16 L34.4 16 Z" fill="#cdeeff" stroke="#6d0b07" stroke-width=".9"/>
<path d="M8 21 L58 21" stroke="#ff7a70" stroke-width="1.2"/>
<rect x="56.2" y="18.6" width="3" height="2.4" rx="1" fill="#ffe066" stroke="#6d0b07" stroke-width=".6"/>
<rect x="4.6" y="19" width="2.6" height="2.2" rx="1" fill="#ffb0a8" stroke="#6d0b07" stroke-width=".6"/>
<circle cx="17" cy="27" r="5.4" fill="#1d1d1d"/><circle cx="17" cy="27" r="2.4" fill="#d9d9d9"/>
<circle cx="47" cy="27" r="5.4" fill="#1d1d1d"/><circle cx="47" cy="27" r="2.4" fill="#d9d9d9"/>
</svg>`;

// Gehen Sie in das Gefängnis: der Polizist
export const COP_SVG = `<svg class="cop-ic" viewBox="0 0 44 50" aria-hidden="true">
<path d="M11 48 L13 29 Q22 24.5 31 29 L33 48 Z" fill="#1f3b8f" stroke="#0b1a45" stroke-width="1"/>
<path d="M29.5 30.5 L40.5 21.5 L42.3 23.7 L31.5 34 Z" fill="#1f3b8f" stroke="#0b1a45" stroke-width="1" stroke-linejoin="round"/>
<circle cx="41.3" cy="22.2" r="2.3" fill="#f6cfa6" stroke="#7a4b2a" stroke-width=".6"/>
<path d="M14.5 31 L10.5 41 L13.3 42 L17 33" fill="#1f3b8f" stroke="#0b1a45" stroke-width="1" stroke-linejoin="round"/>
<circle cx="11.6" cy="42" r="2" fill="#f6cfa6" stroke="#7a4b2a" stroke-width=".6"/>
<rect x="12.6" y="39" width="19" height="2.6" fill="#111"/><rect x="20.6" y="38.6" width="3" height="3.4" rx=".6" fill="#f4c430"/>
<path d="M17.5 31.5 l1.3 2.6 2.8.3-2 2 .5 2.8-2.6-1.3-2.6 1.3.5-2.8-2-2 2.8-.3z" fill="#f4c430" transform="translate(-1 -1) scale(.9)"/>
<circle cx="22" cy="20" r="7.4" fill="#f6cfa6" stroke="#7a4b2a" stroke-width=".7"/>
<path d="M13.2 14.5 Q22 4 30.8 14.5 Z" fill="#1f3b8f" stroke="#0b1a45" stroke-width="1"/>
<rect x="12.2" y="13.6" width="19.6" height="2.8" rx="1.3" fill="#10235a"/>
<circle cx="22" cy="10.8" r="1.6" fill="#f4c430"/>
<circle cx="19.3" cy="19.6" r=".95" fill="#222"/><circle cx="24.7" cy="19.6" r=".95" fill="#222"/>
<path d="M17.8 23.6 Q22 21.8 26.2 23.6 Q22 25.6 17.8 23.6 Z" fill="#5b3a1e"/>
</svg>`;

// Gefangener hinter Gittern (Gefängnis-Ecke)
export const PRISONER_SVG = `<svg class="pris-ic" viewBox="0 0 40 40" aria-hidden="true">
<path d="M8 40 L10 27 Q20 22 30 27 L32 40 Z" fill="#f2f2f2"/>
<g fill="#222"><rect x="8.6" y="29" width="23" height="2.4"/><rect x="8.2" y="33.6" width="23.6" height="2.4"/><rect x="8" y="38" width="24" height="2"/></g>
<circle cx="20" cy="17" r="8" fill="#f6cfa6" stroke="#7a4b2a" stroke-width=".7"/>
<circle cx="17" cy="16.5" r="1" fill="#222"/><circle cx="23" cy="16.5" r="1" fill="#222"/>
<path d="M16.5 22 Q20 19.6 23.5 22" stroke="#7a4b2a" stroke-width="1.1" fill="none" stroke-linecap="round"/>
<path d="M12.6 13 Q20 6 27.4 13 L27 10.5 Q20 5 13 10.5 Z" fill="#5b3a1e"/>
</svg>`;

// Gemeinschaftsfeld: blaue Truhe mit Goldmünzen
export const CHEST_SVG = `<svg class="chest-ic" viewBox="0 0 44 36" aria-hidden="true">
<ellipse cx="22" cy="33.5" rx="18" ry="2" fill="rgba(0,0,0,.22)"/>
<path d="M5 15 Q5 3 22 3 Q39 3 39 15 Z" fill="#2c6bd1" stroke="#0d2c66" stroke-width="1.6"/>
<path d="M9 13 Q10 6 22 5.4" stroke="#79aaf5" stroke-width="1.4" fill="none" stroke-linecap="round"/>
<rect x="5" y="15" width="34" height="17" rx="2" fill="#3b82f6" stroke="#0d2c66" stroke-width="1.6"/>
<rect x="5" y="13.6" width="34" height="3.6" fill="#f4c430" stroke="#8a6500" stroke-width=".8"/>
<rect x="11" y="3.6" width="3" height="28" fill="#f4c430" stroke="#8a6500" stroke-width=".6"/>
<rect x="30" y="3.6" width="3" height="28" fill="#f4c430" stroke="#8a6500" stroke-width=".6"/>
<rect x="18.5" y="12" width="7" height="9.5" rx="1.2" fill="#ffd84d" stroke="#8a6500" stroke-width="1"/>
<path d="M22 15.4 v3" stroke="#5a3d00" stroke-width="1.4" stroke-linecap="round"/>
<g stroke="#a07800" stroke-width=".7"><ellipse cx="14" cy="3.2" rx="3.2" ry="1.6" fill="#ffd84d"/><ellipse cx="29" cy="2.6" rx="3.2" ry="1.6" fill="#ffe680"/><ellipse cx="22" cy="1.8" rx="3" ry="1.4" fill="#ffd84d"/></g>
</svg>`;

// Bahnhof: Dampflok
export const TRAIN_SVG = `<svg class="train-ic" viewBox="0 0 54 32" aria-hidden="true">
<rect x="4" y="27.2" width="46" height="1.6" fill="#555"/>
<rect x="15" y="9" width="21" height="13" rx="2" fill="#1e1e1e"/>
<rect x="36" y="4" width="11" height="18" rx="1.2" fill="#1e1e1e"/>
<rect x="38.2" y="7" width="6.6" height="5.4" rx=".6" fill="#cfe6d1"/>
<rect x="34.5" y="2.4" width="14" height="2.6" rx=".8" fill="#1e1e1e"/>
<path d="M18 9 L18 3.6 L23 3.6 L23 9 Z" fill="#1e1e1e"/><rect x="17" y="2.2" width="7" height="2" rx=".6" fill="#1e1e1e"/>
<rect x="26.5" y="6.4" width="4" height="2.8" rx="1.2" fill="#1e1e1e"/>
<path d="M15 13 L7 13 Q5 13 4.2 15.5 L3 22 L15 22 Z" fill="#1e1e1e"/>
<path d="M3 22 L1.4 26 L7 26 Z" fill="#1e1e1e"/>
<g fill="#1e1e1e" stroke="#cfe6d1" stroke-width="1.1"><circle cx="12" cy="24" r="3.6"/><circle cx="23" cy="23" r="4.6"/><circle cx="34" cy="23" r="4.6"/><circle cx="44" cy="24.4" r="3.4"/></g>
<path d="M12 24 L44 24.4" stroke="#cfe6d1" stroke-width="1.2"/>
</svg>`;

// Elektrizitätswerk: Glühbirne
export const BULB_SVG = `<svg class="util-ic" viewBox="0 0 30 40" aria-hidden="true">
<g stroke="#ffe066" stroke-width="1.6" stroke-linecap="round" opacity=".9"><path d="M15 1.5 v3"/><path d="M4 6 l2.2 2.2"/><path d="M26 6 l-2.2 2.2"/><path d="M1 16 h3"/><path d="M29 16 h-3"/></g>
<path d="M15 6.5 C8 6.5 5 11.5 5 16 C5 20.5 8.5 22.5 10 26 L20 26 C21.5 22.5 25 20.5 25 16 C25 11.5 22 6.5 15 6.5 Z" fill="#ffe680" stroke="#8a6500" stroke-width="1.2"/>
<path d="M11 15 Q13 12.4 15 15 Q17 17.6 19 15" stroke="#c98a00" stroke-width="1" fill="none"/>
<path d="M12 16 L13.5 26 M18 16 L16.5 26" stroke="#c98a00" stroke-width=".8"/>
<path d="M9 11.5 Q10.5 8.6 14 8.2" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<rect x="10" y="26" width="10" height="8" rx="1.2" fill="#a9a9a9" stroke="#555" stroke-width="1"/>
<path d="M10 28.6 h10 M10 31.2 h10" stroke="#666" stroke-width=".8"/>
<path d="M12.4 34 h5.2 l-1 3 h-3.2 z" fill="#555"/>
</svg>`;

// Wasserwerk: Wasserhahn mit Tropfen
export const TAP_SVG = `<svg class="util-ic" viewBox="0 0 40 40" aria-hidden="true">
<rect x="2" y="9" width="6" height="12" rx="1" fill="#8c96a5" stroke="#3a4150" stroke-width="1"/>
<path d="M8 12 H24 Q31 12 31 19 V23 H25 V19 Q25 18 24 18 H8 Z" fill="#c9d1dc" stroke="#3a4150" stroke-width="1.2" stroke-linejoin="round"/>
<rect x="15" y="6" width="3.6" height="6.4" fill="#9aa3b2" stroke="#3a4150" stroke-width="1"/>
<rect x="10.4" y="3.2" width="12.8" height="3.4" rx="1.6" fill="#e5383b" stroke="#7a0f18" stroke-width="1"/>
<path d="M10 14 H23" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
<path d="M28 26 Q25 30.5 25 32.5 A3 3 0 0 0 31 32.5 Q31 30.5 28 26 Z" fill="#4da3ff" stroke="#0b5fb8" stroke-width=".9"/>
<path d="M26.8 31.4 Q27 30.2 27.8 29.4" stroke="#d6ecff" stroke-width=".9" fill="none" stroke-linecap="round"/>
</svg>`;

// Einkommensteuer: Edelstein / Zusatzsteuer: Ring
export const GEM_SVG = `<svg class="tax-ic" viewBox="0 0 40 34" aria-hidden="true">
<path d="M8 3 H32 L39 12 L20 32 L1 12 Z" fill="#9aa3b2" stroke="#2a2f3a" stroke-width="1.3" stroke-linejoin="round"/>
<path d="M1 12 H39 M8 3 L14 12 L20 3 L26 12 L32 3 M14 12 L20 32 L26 12" fill="none" stroke="#2a2f3a" stroke-width="1"/>
<path d="M8 3 L14 12 L1 12 Z" fill="#d7dce4"/><path d="M20 3 L26 12 L14 12 Z" fill="#eef1f6"/><path d="M14 12 L20 32 L1 12 Z" fill="#b8bfcb"/>
</svg>`;
export const RING_SVG = `<svg class="tax-ic" viewBox="0 0 40 40" aria-hidden="true">
<circle cx="20" cy="26" r="11" fill="none" stroke="#e8b923" stroke-width="4"/>
<circle cx="20" cy="26" r="11" fill="none" stroke="#fff1b0" stroke-width="1" stroke-dasharray="6 30" stroke-dashoffset="-4"/>
<path d="M13 9 H27 L31 14 L20 24 L9 14 Z" fill="#bfe9ff" stroke="#2a5d7a" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M9 14 H31 M13 9 L16.5 14 L20 9 L23.5 14 L27 9 M16.5 14 L20 24 L23.5 14" fill="none" stroke="#2a5d7a" stroke-width=".8"/>
<path d="M14.5 2 v3 M8 4.6 l2 2 M25.5 2 v3 M32 4.6 l-2 2" stroke="#ffe066" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;

// Ereignisfeld: großes Fragezeichen (Farbe je Feld wie auf dem echten Brett)
export const qmark = (color) => `<span class="qm" style="--qc:${color}">?</span>`;
