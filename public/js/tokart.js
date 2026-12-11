// Gezeichnete 3D-Figuren für die geheimen Echtgeld-Figuren.
// Jede Grafik hat Licht von oben links, Kugel-/Zylinder-Schattierung und bewegliche Einzelteile (per CSS animiert).
// Verläufe bekommen pro Einsatz eine eigene Kennung, damit mehrere Figuren auf einer Seite sich nicht stören.

let seq = 0;

const TREE = `<svg class="tart tart-xtree" viewBox="0 0 100 124" aria-hidden="true">
<defs>
  <linearGradient id="g1@" x1="0" x2="1"><stop offset="0" stop-color="#0b4d24"/><stop offset=".38" stop-color="#22a447"/><stop offset=".55" stop-color="#3fd06a"/><stop offset="1" stop-color="#0a3f1e"/></linearGradient>
  <linearGradient id="tr@" x1="0" x2="1"><stop offset="0" stop-color="#4a2a12"/><stop offset=".45" stop-color="#9a5a2a"/><stop offset="1" stop-color="#3b200c"/></linearGradient>
  <linearGradient id="pot@" x1="0" x2="1"><stop offset="0" stop-color="#7a4a06"/><stop offset=".4" stop-color="#ffd76a"/><stop offset=".6" stop-color="#f5b320"/><stop offset="1" stop-color="#6b3f04"/></linearGradient>
  <radialGradient id="rd@" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".2" stop-color="#ff7a7a"/><stop offset=".7" stop-color="#c8102e"/><stop offset="1" stop-color="#5a0010"/></radialGradient>
  <radialGradient id="gd@" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".2" stop-color="#ffe680"/><stop offset=".7" stop-color="#e0a200"/><stop offset="1" stop-color="#6b4600"/></radialGradient>
  <radialGradient id="bl@" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".2" stop-color="#8fd3ff"/><stop offset=".7" stop-color="#1e6fd9"/><stop offset="1" stop-color="#0a2a66"/></radialGradient>
  <radialGradient id="st@" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#ffd93b"/><stop offset="1" stop-color="#d48a00"/></radialGradient>
  <radialGradient id="gl@"><stop offset="0" stop-color="#fff6b0" stop-opacity=".95"/><stop offset="1" stop-color="#ffd000" stop-opacity="0"/></radialGradient>
</defs>
<ellipse cx="50" cy="118" rx="30" ry="5" fill="#000" opacity=".3"/>
<path d="M33 100 L67 100 L63 117 Q50 121 37 117 Z" fill="url(#pot@)"/>
<ellipse cx="50" cy="100" rx="17" ry="4" fill="#ffe08a"/>
<rect x="45" y="90" width="10" height="11" fill="url(#tr@)"/>
<path d="M50 52 L82 92 Q76 96 70 93 Q64 97 57 94 Q50 98 43 94 Q36 97 30 93 Q24 96 18 92 Z" fill="url(#g1@)"/>
<path d="M50 34 L75 70 Q70 74 64 71 Q57 75 50 72 Q43 75 36 71 Q30 74 25 70 Z" fill="url(#g1@)"/>
<path d="M50 16 L67 48 Q62 52 57 49 Q50 53 43 49 Q38 52 33 48 Z" fill="url(#g1@)"/>
<path d="M24 89 Q30 85 36 88 Q43 84 50 88 Q57 84 64 88 Q70 85 76 89 Q70 92 64 90 Q57 93 50 90 Q43 93 36 90 Q30 92 24 89Z" fill="#f4fbff" opacity=".92"/>
<path d="M29 68 Q35 64 41 67 Q50 62 59 67 Q65 64 71 68 Q65 71 59 69 Q50 72 41 69 Q35 71 29 68Z" fill="#f4fbff" opacity=".92"/>
<path d="M36 47 Q43 43 50 46 Q57 43 64 47 Q57 50 50 48 Q43 50 36 47Z" fill="#f4fbff" opacity=".92"/>
<path class="garl" d="M34 42 Q50 52 64 40 M28 62 Q50 76 72 60 M22 82 Q50 98 78 80" fill="none" stroke="#ffd34d" stroke-width="1.6" stroke-dasharray="1 3.5" stroke-linecap="round"/>
<g class="orn">
  <circle cx="42" cy="40" r="3.6" fill="url(#rd@)"/><circle cx="58" cy="44" r="3.2" fill="url(#bl@)"/>
  <circle cx="36" cy="60" r="4" fill="url(#gd@)"/><circle cx="52" cy="64" r="3.8" fill="url(#rd@)"/><circle cx="66" cy="58" r="3.6" fill="url(#bl@)"/>
  <circle cx="30" cy="82" r="4.2" fill="url(#bl@)"/><circle cx="46" cy="86" r="4.2" fill="url(#gd@)"/><circle cx="62" cy="84" r="4" fill="url(#rd@)"/><circle cx="74" cy="78" r="3.4" fill="url(#gd@)"/>
</g>
<g class="lights"><circle cx="40" cy="47" r="1.6" fill="#ff5a5a"/><circle cx="56" cy="47" r="1.6" fill="#5af07a"/><circle cx="33" cy="66" r="1.6" fill="#5ac8ff"/><circle cx="60" cy="70" r="1.6" fill="#ffe14d"/>
  <circle cx="26" cy="85" r="1.6" fill="#ff7ad9"/><circle cx="54" cy="91" r="1.6" fill="#5af07a"/><circle cx="70" cy="86" r="1.6" fill="#ff5a5a"/></g>
<g class="star"><circle cx="50" cy="14" r="14" fill="url(#gl@)"/>
  <path d="M50 2 L53.6 10.6 L62.8 11.2 L55.8 17.2 L58 26 L50 21.2 L42 26 L44.2 17.2 L37.2 11.2 L46.4 10.6 Z" fill="url(#st@)" stroke="#b86e00" stroke-width=".8"/>
  <path d="M50 5 L52 11 L46.5 11.4Z" fill="#fff" opacity=".7"/></g>
<g class="gifts"><rect x="16" y="104" width="13" height="11" rx="1.5" fill="#c8102e"/><rect x="21.5" y="104" width="2" height="11" fill="#ffd34d"/><rect x="16" y="108.5" width="13" height="2" fill="#ffd34d"/>
  <rect x="71" y="106" width="12" height="9" rx="1.5" fill="#1e6fd9"/><rect x="76" y="106" width="2" height="9" fill="#fff"/><rect x="71" y="109.5" width="12" height="2" fill="#fff"/></g>
</svg>`;

const SNOWMAN = `<svg class="tart tart-snowman" viewBox="0 0 100 124" aria-hidden="true">
<defs>
  <radialGradient id="sn@" cx=".38" cy=".32" r=".72"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e6f3ff"/><stop offset=".85" stop-color="#a9c9ea"/><stop offset="1" stop-color="#6f93bd"/></radialGradient>
  <linearGradient id="hat@" x1="0" x2="1"><stop offset="0" stop-color="#050505"/><stop offset=".35" stop-color="#3a3a46"/><stop offset=".5" stop-color="#5a5a6a"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="au@" x1="0" x2="1"><stop offset="0" stop-color="#8a5a00"/><stop offset=".45" stop-color="#ffe27a"/><stop offset=".6" stop-color="#f2b316"/><stop offset="1" stop-color="#7a4b00"/></linearGradient>
  <radialGradient id="coin@" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff7c2"/><stop offset=".5" stop-color="#f6c31c"/><stop offset="1" stop-color="#8a5a00"/></radialGradient>
  <linearGradient id="sc@" x1="0" x2="1"><stop offset="0" stop-color="#7a0a1a"/><stop offset=".5" stop-color="#e3263f"/><stop offset="1" stop-color="#7a0a1a"/></linearGradient>
  <linearGradient id="car@" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb35a"/><stop offset="1" stop-color="#e0640a"/></linearGradient>
</defs>
<ellipse cx="50" cy="118" rx="30" ry="5" fill="#000" opacity=".3"/>
<g class="sarm l"><path d="M28 76 L12 64 M17 68 L12 70 M17 68 L15 62" stroke="#5b3417" stroke-width="2.6" stroke-linecap="round" fill="none"/></g>
<g class="sarm r"><path d="M72 76 L88 62 M84 65 L90 66 M84 65 L85 59" stroke="#5b3417" stroke-width="2.6" stroke-linecap="round" fill="none"/>
  <g class="bag"><path d="M84 52 Q80 46 86 44 Q92 46 88 52 Q96 56 94 64 Q87 69 80 64 Q78 56 84 52Z" fill="url(#au@)"/><text x="87" y="62" font-size="9" font-weight="900" text-anchor="middle" fill="#6b3f04">M</text></g></g>
<circle cx="50" cy="97" r="22" fill="url(#sn@)"/>
<circle cx="50" cy="68" r="16.5" fill="url(#sn@)"/>
<path d="M30 92 Q50 102 70 92" stroke="#8fb0d4" stroke-width="1.2" fill="none" opacity=".6"/>
<g class="btn"><circle cx="50" cy="62" r="2.6" fill="url(#coin@)"/><circle cx="50" cy="70" r="2.6" fill="url(#coin@)"/><circle cx="50" cy="90" r="3" fill="url(#coin@)"/><circle cx="50" cy="100" r="3" fill="url(#coin@)"/></g>
<path class="chain" d="M38 58 Q50 70 62 58" stroke="url(#au@)" stroke-width="2.2" fill="none" stroke-dasharray="2.4 1.2"/>
<circle cx="50" cy="44" r="13" fill="url(#sn@)"/>
<path d="M36 52 Q50 60 64 52 L64 57 Q50 64 36 57Z" fill="url(#sc@)"/>
<path class="scarf" d="M58 56 L64 74 L58 75 L54 58Z" fill="url(#sc@)"/><path d="M59 70 L64 74 L58 75Z" fill="#ffd34d" opacity=".8"/>
<circle cx="45" cy="41" r="1.9" fill="#111"/><circle cx="55.5" cy="41" r="1.9" fill="#111"/>
<circle cx="55.5" cy="41" r="4.6" fill="none" stroke="url(#au@)" stroke-width="1.4"/><path d="M60 43 Q64 50 62 56" stroke="#f2b316" stroke-width=".8" fill="none"/>
<path d="M50 45 L61 47.5 L50 49 Z" fill="url(#car@)"/>
<path d="M44 50 Q50 53.5 56 50" stroke="#222" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-dasharray=".1 2.4"/>
<g class="hat"><ellipse cx="50" cy="33" rx="17" ry="4" fill="#111"/><rect x="39" y="12" width="22" height="21" rx="2" fill="url(#hat@)"/>
  <rect x="39" y="26" width="22" height="4.5" fill="url(#au@)"/><ellipse cx="50" cy="12" rx="11" ry="2.6" fill="#2a2a33"/><rect x="42" y="14" width="3" height="16" fill="#fff" opacity=".12"/></g>
</svg>`;

const SANTA = `<svg class="tart tart-santa" viewBox="0 0 100 124" aria-hidden="true">
<defs>
  <radialGradient id="red@" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff7a7a"/><stop offset=".45" stop-color="#e0182d"/><stop offset="1" stop-color="#6a0010"/></radialGradient>
  <radialGradient id="fur@" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#eef2f7"/><stop offset="1" stop-color="#b9c4d2"/></radialGradient>
  <radialGradient id="skin@" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffe3cc"/><stop offset=".7" stop-color="#f5b98e"/><stop offset="1" stop-color="#c9825a"/></radialGradient>
  <linearGradient id="au@" x1="0" x2="1"><stop offset="0" stop-color="#8a5a00"/><stop offset=".45" stop-color="#ffe27a"/><stop offset=".6" stop-color="#f2b316"/><stop offset="1" stop-color="#7a4b00"/></linearGradient>
  <radialGradient id="sack@" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d9a066"/><stop offset=".6" stop-color="#9a6230"/><stop offset="1" stop-color="#4f2c10"/></radialGradient>
  <linearGradient id="blt@" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a3a"/><stop offset=".5" stop-color="#111"/><stop offset="1" stop-color="#000"/></linearGradient>
</defs>
<ellipse cx="50" cy="118" rx="32" ry="5" fill="#000" opacity=".3"/>
<g class="sack"><path d="M62 52 Q60 44 68 42 Q77 40 80 48 Q94 58 90 80 Q84 92 70 90 Q58 86 60 70 Q60 60 62 52Z" fill="url(#sack@)"/>
  <path d="M64 49 Q71 46 78 49" stroke="#3b200c" stroke-width="2" fill="none"/>
  <rect x="66" y="34" width="11" height="10" rx="1.5" fill="#1e6fd9" transform="rotate(-12 71 39)"/><rect x="70.5" y="34" width="2" height="10" fill="#ffd34d" transform="rotate(-12 71 39)"/>
  <rect x="74" y="38" width="9" height="8" rx="1.5" fill="#22a447" transform="rotate(14 78 42)"/><rect x="77.5" y="38" width="2" height="8" fill="#fff" transform="rotate(14 78 42)"/></g>
<path d="M24 116 Q22 84 34 72 Q50 62 66 72 Q78 84 76 116 Z" fill="url(#red@)"/>
<rect x="47" y="72" width="6" height="44" fill="url(#fur@)"/>
<rect x="25" y="96" width="51" height="7" fill="url(#blt@)"/><rect x="44" y="94.5" width="12" height="10" rx="1.5" fill="none" stroke="url(#au@)" stroke-width="2.4"/>
<path d="M24 112 Q50 120 76 112 L76 117 Q50 124 24 117Z" fill="url(#fur@)"/>
<g class="warm"><path d="M30 78 Q18 70 16 58" stroke="url(#red@)" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M30 78 Q18 70 16 58" stroke="#ff9a9a" stroke-width="2" stroke-linecap="round" fill="none" opacity=".35"/>
  <circle cx="16" cy="55" r="5" fill="url(#fur@)"/><circle cx="16" cy="50" r="4.6" fill="#1a1a1a"/></g>
<circle cx="50" cy="48" r="15" fill="url(#skin@)"/>
<path d="M33 50 Q34 76 50 84 Q66 76 67 50 Q62 58 50 58 Q38 58 33 50Z" fill="url(#fur@)"/>
<path d="M38 56 Q44 52 50 56 Q56 52 62 56 Q57 60 50 58 Q43 60 38 56Z" fill="#fff" stroke="#c8d2de" stroke-width=".6"/>
<circle cx="50" cy="53" r="3.2" fill="#f08a7a"/>
<circle cx="40" cy="51" r="3.2" fill="#ff8f9a" opacity=".55"/><circle cx="60" cy="51" r="3.2" fill="#ff8f9a" opacity=".55"/>
<g class="eyes"><circle cx="44" cy="46" r="1.9" fill="#1a1a1a"/><circle cx="56" cy="46" r="1.9" fill="#1a1a1a"/><circle cx="44.6" cy="45.4" r=".6" fill="#fff"/><circle cx="56.6" cy="45.4" r=".6" fill="#fff"/></g>
<path d="M40 41.5 Q44 39.5 47 41.5 M53 41.5 Q56 39.5 60 41.5" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<g class="shat"><path d="M34 38 Q36 18 54 14 Q70 14 76 30 Q72 26 66 26 Q66 32 66 38Z" fill="url(#red@)"/>
  <path d="M32 38 Q50 32 68 38 Q68 44 66 44 Q50 39 34 44 Q32 44 32 38Z" fill="url(#fur@)"/>
  <circle class="pom" cx="77" cy="32" r="5.2" fill="url(#fur@)"/></g>
</svg>`;

const ART = { xtree: TREE, snowman: SNOWMAN, santa: SANTA };
export const hasArt = (id) => !!ART[id];
// Fertiges SVG mit eindeutigen Verlaufs-Kennungen
export function tokArt(id) {
  const s = ART[id]; if (!s) return null;
  const k = 't' + (++seq).toString(36);
  return s.replace(/@/g, k);
}
