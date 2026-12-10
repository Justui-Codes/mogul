// Zeichnungen (SVG): Häuser & Hotels in 3D, Feld-Symbole, Karten
// Häuser & Hotels isometrisch: Wohnhaus mit Ziegeldach, Fensterläden und Vorgarten; mehrstöckiges Hotel mit Leuchtschild.

export const HOUSE3D = `<svg class="b3d house3d" viewBox="0 0 40 46" aria-hidden="true">
<defs>
<linearGradient id="h2F" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8ea"/><stop offset="1" stop-color="#ead9b8"/></linearGradient>
<linearGradient id="h2S" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9c29a"/><stop offset="1" stop-color="#b89c70"/></linearGradient>
<linearGradient id="h2R" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d4553a"/><stop offset=".55" stop-color="#a8321f"/><stop offset="1" stop-color="#7a2012"/></linearGradient>
<linearGradient id="h2G" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7bd46a"/><stop offset="1" stop-color="#3f9a3a"/></linearGradient>
</defs>
<ellipse cx="20" cy="42.6" rx="18.5" ry="3" fill="rgba(0,0,0,.3)"/>
<polygon points="1.5,41.6 19,41.6 38.5,34 21,34" fill="url(#h2G)" opacity=".95"/>
<polygon points="19,41 35,34.6 35,22.4 19,28.8" fill="url(#h2S)"/>
<polygon points="4,41 19,41 19,28.8 11.5,18.4 4,28.8" fill="url(#h2F)"/>
<polygon points="4,41 19,41 19,39.6 4,39.6" fill="#9b8a72"/><polygon points="19,41 35,34.6 35,33.2 19,39.6" fill="#857660"/>
<polygon points="10.6,16.8 19.8,29.6 36.6,23 27.2,10.2" fill="url(#h2R)"/>
<path d="M12.6 19.6 L29.2 13 M14.6 22.4 L31.2 15.8 M16.6 25.2 L33.2 18.6 M18.4 27.8 L35 21.2" stroke="rgba(60,10,4,.45)" stroke-width=".6"/>
<path d="M14.4 18.2 l1.2 1.7 M18.2 16.7 l1.2 1.7 M22 15.2 l1.2 1.7 M25.8 13.7 l1.2 1.7 M16.4 21 l1.2 1.7 M20.2 19.5 l1.2 1.7 M24 18 l1.2 1.7 M27.8 16.5 l1.2 1.7 M18.4 23.8 l1.2 1.7 M22.2 22.3 l1.2 1.7 M26 20.8 l1.2 1.7 M29.8 19.3 l1.2 1.7" stroke="rgba(60,10,4,.3)" stroke-width=".45"/>
<path d="M3.2 29.6 L11.4 17.4 L20.4 30.2" fill="none" stroke="#fffaf0" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>
<path d="M11.2 17 L27.4 10.6" stroke="#f08a6c" stroke-width=".9" stroke-linecap="round"/>
<polygon points="25,15.4 28,14.2 28,8.6 25,9.8" fill="#9c4a30"/><polygon points="28,14.2 29.8,13.5 29.8,7.9 28,8.6" fill="#6e2e1c"/><polygon points="24.6,9.9 28.1,8.5 30.2,7.7 26.8,9.1" fill="#4a3a33"/>
<g opacity=".55" fill="#e9eef5"><circle cx="28.6" cy="5.6" r="1.4"/><circle cx="30" cy="3.4" r="1.1"/><circle cx="31.6" cy="1.8" r=".8"/></g>
<rect x="9.4" y="32.4" width="4.2" height="7.2" rx=".4" fill="#2f7a3a" stroke="#174a20" stroke-width=".45"/><path d="M11.5 32.6 V39.4" stroke="#174a20" stroke-width=".35"/><circle cx="12.8" cy="36.2" r=".38" fill="#ffd34d"/>
<path d="M8.6 32.2 H14.4 L13.8 31.2 H9.2 Z" fill="#7a2012"/><rect x="8.8" y="39.6" width="5.6" height=".9" fill="#c9c2b6"/>
<rect x="5.4" y="33.6" width="2.6" height="3.4" fill="#bfe3ff" stroke="#fff" stroke-width=".6"/><path d="M6.7 33.6 V37 M5.4 35.3 H8" stroke="#fff" stroke-width=".35"/>
<rect x="15" y="33.6" width="2.6" height="3.4" fill="#ffe7a1" stroke="#fff" stroke-width=".6"/><path d="M16.3 33.6 V37 M15 35.3 H17.6" stroke="#fff" stroke-width=".35"/>
<circle cx="11.5" cy="25.6" r="1.9" fill="#bfe3ff" stroke="#fff" stroke-width=".7"/><path d="M11.5 23.7 V27.5 M9.6 25.6 H13.4" stroke="#fff" stroke-width=".3"/>
<g stroke="#fff" stroke-width=".6"><polygon points="21.6,35.2 25,33.8 25,29.6 21.6,31" fill="#ffe7a1"/><polygon points="28.6,32.4 32,31 32,26.8 28.6,28.2" fill="#bfe3ff"/></g>
<g fill="#2f7a3a"><polygon points="20.4,35.7 21.4,35.3 21.4,30.6 20.4,31"/><polygon points="25.2,33.8 26.2,33.4 26.2,28.7 25.2,29.1"/><polygon points="27.4,32.9 28.4,32.5 28.4,27.8 27.4,28.2"/><polygon points="32.2,31 33.2,30.6 33.2,25.9 32.2,26.3"/></g>
<g><circle cx="3.4" cy="39.4" r="2.2" fill="#3f9a3a"/><circle cx="5.2" cy="38.6" r="1.7" fill="#58b84c"/><circle cx="36.4" cy="33.8" r="1.9" fill="#3f9a3a"/><circle cx="37.6" cy="32.6" r="1.3" fill="#6fcf5e"/><circle cx="4.6" cy="37.8" r=".45" fill="#ff6b8a"/><circle cx="2.6" cy="38.6" r=".4" fill="#ffd34d"/></g>
<path d="M4 41 H19 L35 34.6 V22.4 M19 41 V28.8 M4 41 V28.8" fill="none" stroke="rgba(70,50,20,.55)" stroke-width=".55" stroke-linejoin="round"/>
</svg>`;

export const HOTEL3D = `<svg class="b3d hotel3d" viewBox="0 0 60 66" aria-hidden="true">
<defs>
<linearGradient id="t2F" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2473c"/><stop offset="1" stop-color="#b3261e"/></linearGradient>
<linearGradient id="t2S" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8f1b15"/><stop offset="1" stop-color="#5e0f0b"/></linearGradient>
<linearGradient id="t2T" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9d4cc"/><stop offset="1" stop-color="#a9a296"/></linearGradient>
<linearGradient id="t2W" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfeeff"/><stop offset="1" stop-color="#6fb4e8"/></linearGradient>
<linearGradient id="t2L" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b8"/><stop offset="1" stop-color="#ffc94d"/></linearGradient>
</defs>
<ellipse cx="29" cy="62.6" rx="28" ry="3.2" fill="rgba(0,0,0,.32)"/>
<polygon points="1,62 39,62 58,54.6 20,54.6" fill="#c9c2b6"/>
<polygon points="38,61 55,54.4 55,14.4 38,21" fill="url(#t2S)"/>
<polygon points="4,61 38,61 38,21 4,21" fill="url(#t2F)"/>
<polygon points="4,21 38,21 55,14.4 21,14.4" fill="url(#t2T)"/>
<polygon points="3,21.6 38.6,21.6 38.6,19.4 3,19.4" fill="#f4efe6"/><polygon points="38.6,21.6 55.8,15 55.8,12.8 38.6,19.4" fill="#cfc7ba"/>
<g fill="url(#t2W)" stroke="#fff" stroke-width=".55">
<rect x="6.5" y="24" width="5" height="5" rx=".3"/><rect x="14.5" y="24" width="5" height="5" rx=".3" fill="url(#t2L)"/><rect x="22.5" y="24" width="5" height="5" rx=".3"/><rect x="30.5" y="24" width="5" height="5" rx=".3"/>
<rect x="6.5" y="32" width="5" height="5" rx=".3" fill="url(#t2L)"/><rect x="14.5" y="32" width="5" height="5" rx=".3"/><rect x="22.5" y="32" width="5" height="5" rx=".3"/><rect x="30.5" y="32" width="5" height="5" rx=".3" fill="url(#t2L)"/>
<rect x="6.5" y="40" width="5" height="5" rx=".3"/><rect x="14.5" y="40" width="5" height="5" rx=".3"/><rect x="22.5" y="40" width="5" height="5" rx=".3" fill="url(#t2L)"/><rect x="30.5" y="40" width="5" height="5" rx=".3"/>
<polygon points="40.4,28 44.4,26.5 44.4,21.5 40.4,23"/><polygon points="47.6,25.2 51.6,23.7 51.6,18.7 47.6,20.2" fill="url(#t2L)"/>
<polygon points="40.4,36 44.4,34.5 44.4,29.5 40.4,31" fill="url(#t2L)"/><polygon points="47.6,33.2 51.6,31.7 51.6,26.7 47.6,28.2"/>
<polygon points="40.4,44 44.4,42.5 44.4,37.5 40.4,39"/><polygon points="47.6,41.2 51.6,39.7 51.6,34.7 47.6,36.2"/>
<polygon points="40.4,52 44.4,50.5 44.4,45.5 40.4,47" fill="url(#t2L)"/><polygon points="47.6,49.2 51.6,47.7 51.6,42.7 47.6,44.2"/>
</g>
<g fill="#f4efe6"><rect x="5.6" y="29.4" width="31" height="1.2"/><rect x="5.6" y="37.4" width="31" height="1.2"/><rect x="5.6" y="45.4" width="31" height="1.2"/></g>
<rect x="4" y="48.4" width="34" height="12.6" fill="#3a2a2a"/>
<rect x="6" y="50.2" width="30" height="10.8" fill="url(#t2W)" opacity=".9"/>
<path d="M13.5 50.2 V61 M21 50.2 V61 M28.5 50.2 V61" stroke="#3a2a2a" stroke-width=".8"/>
<rect x="17.2" y="53.4" width="7.6" height="7.6" fill="#ffe7a1" stroke="#c99a2e" stroke-width=".6"/><path d="M21 53.4 V61" stroke="#c99a2e" stroke-width=".5"/>
<path d="M13 52.6 H29 L31 49.4 H11 Z" fill="#ffd34d" stroke="#8a5d00" stroke-width=".5"/>
<path d="M12 52.6 V61 M30 52.6 V61" stroke="#ffd34d" stroke-width=".7"/>
<polygon points="10,61.6 32,61.6 33.4,62.6 8.6,62.6" fill="#b31d2a"/>
<rect x="9" y="6.6" width="24" height="7.8" rx="1.2" fill="#1b1830" stroke="#ffd34d" stroke-width=".8"/>
<text x="21" y="12.7" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="6" fill="#ffe680" letter-spacing=".5">HOTEL</text>
<path d="M13 14.4 V16.6 M29 14.4 V16.6" stroke="#555" stroke-width=".9"/>
<path d="M47 14.6 V2" stroke="#666" stroke-width=".8"/><path d="M47 2.2 L53 3.8 L47 5.6 Z" fill="#ffd34d" stroke="#8a5d00" stroke-width=".35"/>
<path d="M4 61 H38 L55 54.4 V14.4 M38 61 V21" fill="none" stroke="#4a0a07" stroke-width=".7" stroke-linejoin="round"/>
<g><circle cx="2.6" cy="60" r="2.2" fill="#3f9a3a"/><circle cx="39.4" cy="61.4" r="1.6" fill="#58b84c"/><circle cx="56.4" cy="54.6" r="2" fill="#3f9a3a"/></g>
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
<defs>
<linearGradient id="chL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b9af5"/><stop offset="1" stop-color="#1f56b8"/></linearGradient>
<linearGradient id="chB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a8af0"/><stop offset="1" stop-color="#1a4596"/></linearGradient>
<linearGradient id="chG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a0"/><stop offset=".5" stop-color="#f4c430"/><stop offset="1" stop-color="#a07800"/></linearGradient>
</defs>
<ellipse cx="22" cy="33.5" rx="18" ry="2" fill="rgba(0,0,0,.25)"/>
<g stroke="#a07800" stroke-width=".6"><ellipse cx="14" cy="3.4" rx="3.2" ry="1.6" fill="url(#chG)"/><ellipse cx="29" cy="2.8" rx="3.2" ry="1.6" fill="url(#chG)"/><ellipse cx="22" cy="2" rx="3" ry="1.4" fill="url(#chG)"/><ellipse cx="18" cy="1.4" rx="2.6" ry="1.2" fill="#fff0a0"/></g>
<path d="M5 15 Q5 3.6 22 3.6 Q39 3.6 39 15 Z" fill="url(#chL)" stroke="#0d2c66" stroke-width="1.4"/>
<path d="M9 13 Q10 6.4 22 5.8" stroke="#a9c9ff" stroke-width="1.4" fill="none" stroke-linecap="round"/>
<rect x="5" y="15" width="34" height="17" rx="2" fill="url(#chB)" stroke="#0d2c66" stroke-width="1.4"/>
<path d="M7 20 H37 M7 25 H37" stroke="rgba(0,0,0,.18)" stroke-width=".7"/>
<rect x="5" y="13.6" width="34" height="3.6" fill="url(#chG)" stroke="#8a6500" stroke-width=".7"/>
<rect x="11" y="4.2" width="3" height="27.6" fill="url(#chG)" stroke="#8a6500" stroke-width=".5"/>
<rect x="30" y="4.2" width="3" height="27.6" fill="url(#chG)" stroke="#8a6500" stroke-width=".5"/>
<g fill="#8a6500"><circle cx="12.5" cy="19" r=".55"/><circle cx="12.5" cy="28" r=".55"/><circle cx="31.5" cy="19" r=".55"/><circle cx="31.5" cy="28" r=".55"/></g>
<rect x="18.5" y="12" width="7" height="9.5" rx="1.2" fill="url(#chG)" stroke="#8a6500" stroke-width="1"/>
<circle cx="22" cy="15.6" r="1.1" fill="#3a2600"/><path d="M22 16.2 v2.4" stroke="#3a2600" stroke-width="1.1" stroke-linecap="round"/>
<path d="M33.5 6.5 l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" fill="#fff"/>
</svg>`;

// Bahnhof: Dampflok
export const TRAIN_SVG = `<svg class="train-ic" viewBox="0 0 54 32" aria-hidden="true">
<defs>
<linearGradient id="trB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a44"/><stop offset=".5" stop-color="#1b1b22"/><stop offset="1" stop-color="#0b0b10"/></linearGradient>
<linearGradient id="trR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2473c"/><stop offset="1" stop-color="#8f1b15"/></linearGradient>
</defs>
<g fill="#cfd6dd" opacity=".85"><circle cx="20.5" cy="1.6" r="1.9"/><circle cx="17" cy="-.4" r="1.5"/><circle cx="13.6" cy="-1.6" r="1.1"/></g>
<rect x="1" y="28.6" width="52" height="1.2" fill="#6b5b4b"/><g fill="#8a7560"><rect x="4" y="29.4" width="3" height="1.4"/><rect x="14" y="29.4" width="3" height="1.4"/><rect x="24" y="29.4" width="3" height="1.4"/><rect x="34" y="29.4" width="3" height="1.4"/><rect x="44" y="29.4" width="3" height="1.4"/></g>
<rect x="1" y="27.4" width="52" height="1.2" fill="#9aa3ad"/>
<rect x="14" y="9" width="22" height="13" rx="6.5" fill="url(#trB)"/>
<rect x="14" y="14.6" width="22" height="1.4" fill="#d4a62a"/>
<rect x="36" y="4" width="12" height="18" rx="1.2" fill="url(#trR)"/>
<rect x="38.2" y="7" width="7.6" height="5.6" rx=".8" fill="#ffe7a1" stroke="#5e0f0b" stroke-width=".6"/>
<rect x="34.5" y="2.2" width="15" height="2.6" rx=".8" fill="#1b1b22"/>
<path d="M18 9 L17.2 3.6 L23.8 3.6 L23 9 Z" fill="url(#trB)"/><rect x="16.4" y="2.2" width="8.2" height="2" rx=".6" fill="#d4a62a"/>
<ellipse cx="28.5" cy="8.6" rx="2.4" ry="1.8" fill="#d4a62a"/>
<path d="M14 12 L7 12.4 Q4.6 12.8 4 15.5 L3 22 L14 22 Z" fill="url(#trB)"/>
<circle cx="4.6" cy="15.6" r="1.4" fill="#fff6c8" stroke="#d4a62a" stroke-width=".5"/>
<path d="M3 22 L.8 26.4 L8 26.4 L8 22 Z" fill="#8f1b15"/>
<g stroke="#d4a62a" stroke-width="1"><circle cx="12" cy="24.2" r="3.4" fill="#8f1b15"/><circle cx="23" cy="23.2" r="4.4" fill="#8f1b15"/><circle cx="34" cy="23.2" r="4.4" fill="#8f1b15"/><circle cx="44.6" cy="24.4" r="3.2" fill="#8f1b15"/></g>
<g fill="#d4a62a"><circle cx="12" cy="24.2" r=".9"/><circle cx="23" cy="23.2" r="1.1"/><circle cx="34" cy="23.2" r="1.1"/><circle cx="44.6" cy="24.4" r=".9"/></g>
<path d="M12 24.2 L44.6 24.4" stroke="#cfd6dd" stroke-width="1.3" stroke-linecap="round"/>
<path d="M16 11 Q25 9.6 34 11" stroke="rgba(255,255,255,.35)" stroke-width="1" fill="none" stroke-linecap="round"/>
</svg>`;

// Elektrizitätswerk: Glühbirne
export const BULB_SVG = `<svg class="util-ic" viewBox="0 0 30 40" aria-hidden="true">
<defs>
<radialGradient id="blG" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#fffef0"/><stop offset=".55" stop-color="#ffe680"/><stop offset="1" stop-color="#f2b900"/></radialGradient>
<radialGradient id="blH" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(255,230,102,.55)"/><stop offset="1" stop-color="rgba(255,230,102,0)"/></radialGradient>
<linearGradient id="blM" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d838c"/><stop offset=".4" stop-color="#e3e7ec"/><stop offset="1" stop-color="#6b7179"/></linearGradient>
</defs>
<circle cx="15" cy="16" r="14" fill="url(#blH)"/>
<g stroke="#ffd84d" stroke-width="1.6" stroke-linecap="round"><path d="M15 .8 v3"/><path d="M4 5.6 l2.2 2.2"/><path d="M26 5.6 l-2.2 2.2"/><path d="M.6 16 h3"/><path d="M29.4 16 h-3"/></g>
<path d="M15 6.5 C8 6.5 5 11.5 5 16 C5 20.5 8.5 22.5 10 26 L20 26 C21.5 22.5 25 20.5 25 16 C25 11.5 22 6.5 15 6.5 Z" fill="url(#blG)" stroke="#b38600" stroke-width="1"/>
<path d="M11 15 Q13 12.4 15 15 Q17 17.6 19 15" stroke="#ff8a00" stroke-width="1.1" fill="none"/>
<path d="M12 16 L13.5 26 M18 16 L16.5 26" stroke="#c98a00" stroke-width=".7"/>
<path d="M8.6 12 Q10.2 8.6 14 8.2" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<rect x="10" y="26" width="10" height="8" rx="1.2" fill="url(#blM)" stroke="#4a4f56" stroke-width=".8"/>
<path d="M10 28.6 h10 M10 31.2 h10" stroke="#4a4f56" stroke-width=".7"/>
<path d="M12.4 34 h5.2 l-1 3 h-3.2 z" fill="#3a3f46"/>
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
<defs>
<linearGradient id="gmA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#cfefff"/><stop offset="1" stop-color="#7cc6f2"/></linearGradient>
<linearGradient id="gmB" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8f7ff"/><stop offset="1" stop-color="#4aa3dc"/></linearGradient>
<linearGradient id="gmC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ad8ff"/><stop offset="1" stop-color="#2a6fa8"/></linearGradient>
</defs>
<ellipse cx="20" cy="32.6" rx="9" ry="1.3" fill="rgba(0,0,0,.18)"/>
<path d="M8 3 H32 L39 12 L20 32 L1 12 Z" fill="url(#gmC)"/>
<path d="M8 3 L14 12 L1 12 Z" fill="url(#gmA)"/><path d="M8 3 L20 3 L14 12 Z" fill="#f4fbff"/><path d="M20 3 L26 12 L14 12 Z" fill="url(#gmA)"/><path d="M20 3 L32 3 L26 12 Z" fill="#bfe6fb"/><path d="M32 3 L39 12 L26 12 Z" fill="url(#gmB)"/>
<path d="M1 12 L14 12 L20 32 Z" fill="#8ccff5"/><path d="M14 12 L26 12 L20 32 Z" fill="url(#gmB)"/><path d="M26 12 L39 12 L20 32 Z" fill="#3c8fca"/>
<path d="M8 3 H32 L39 12 L20 32 L1 12 Z M1 12 H39 M8 3 L14 12 L20 3 L26 12 L32 3 M14 12 L20 32 L26 12" fill="none" stroke="#1d5a8a" stroke-width=".8" stroke-linejoin="round"/>
<path d="M10 5 L13.2 10" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".9"/>
<g fill="#fff"><path d="M33 1 l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/><path d="M5 17 l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" opacity=".8"/></g>
</svg>`;
export const RING_SVG = `<svg class="tax-ic" viewBox="0 0 40 40" aria-hidden="true">
<defs>
<linearGradient id="rgG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3a8"/><stop offset=".45" stop-color="#e8b923"/><stop offset="1" stop-color="#9a6b00"/></linearGradient>
<linearGradient id="rgS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#bfe9ff"/><stop offset="1" stop-color="#5aaee0"/></linearGradient>
</defs>
<ellipse cx="20" cy="38.4" rx="10" ry="1.3" fill="rgba(0,0,0,.18)"/>
<circle cx="20" cy="26" r="11" fill="none" stroke="#8a5d00" stroke-width="5"/>
<circle cx="20" cy="26" r="11" fill="none" stroke="url(#rgG)" stroke-width="3.6"/>
<path d="M11 21 A11 11 0 0 1 17 15.6" fill="none" stroke="#fffbe0" stroke-width="1.1" stroke-linecap="round"/>
<path d="M15.5 14.6 L17 11 H23 L24.5 14.6 Z" fill="url(#rgG)" stroke="#8a5d00" stroke-width=".6"/>
<path d="M13 9 H27 L31 14 L20 24 L9 14 Z" fill="url(#rgS)" stroke="#2a5d7a" stroke-width="1.1" stroke-linejoin="round"/>
<path d="M9 14 H31 M13 9 L16.5 14 L20 9 L23.5 14 L27 9 M16.5 14 L20 24 L23.5 14" fill="none" stroke="#2a5d7a" stroke-width=".7"/>
<path d="M13 9 L16.5 14 L9 14 Z" fill="#ffffff" opacity=".8"/><path d="M23.5 14 L20 24 L31 14 Z" fill="#3c8fca" opacity=".55"/>
<path d="M14.5 2 v3 M8 4.6 l2 2 M25.5 2 v3 M32 4.6 l-2 2" stroke="#ffe066" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;

// Ereignisfeld: großes Fragezeichen (Farbe je Feld wie auf dem echten Brett)
export const qmark = (color) => `<span class="qm" style="--qc:${color}">?</span>`;
