// Original artwork for the Edison Invitational (no Konami, Shonen Jump or other official marks): a laurel monogram
// and an engraved championship cup, as inline SVG in brushed gold so they stay sharp at any size.

const GOLD_DEFS = (id: string) => `
  <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff3c4"/>
    <stop offset=".22" stop-color="#e9c46a"/>
    <stop offset=".5" stop-color="#b8862b"/>
    <stop offset=".72" stop-color="#f1d38a"/>
    <stop offset="1" stop-color="#8a6018"/>
  </linearGradient>`;

/** Laurel branch: leaves along an arc on one side of the crest. */
function laurel(side: 1 | -1, fill: string) {
  const out: string[] = [];
  for (let i = 0; i < 9; i++) {
    const a = ((205 - i * 19) * Math.PI) / 180;
    const x = 120 + side * Math.cos(a) * 92;
    const y = 120 - Math.sin(a) * 92;
    const rot = side * (115 - i * 19);
    out.push(`<path d="M${x.toFixed(1)} ${y.toFixed(1)}c-4-7-1-15 6-18 3 8 0 15-6 18Z" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${fill}"/>`);
  }
  return out.join('');
}

/** The Invitational emblem: a gold laurel wreath around an engraved "E" monogram. */
export const INV_LOGO = `
<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Edison Invitational">
  <defs>${GOLD_DEFS('invG')}</defs>
  ${laurel(1, 'url(#invG)')}${laurel(-1, 'url(#invG)')}
  <circle cx="120" cy="120" r="64" fill="#0b0a08" stroke="url(#invG)" stroke-width="3"/>
  <circle cx="120" cy="120" r="56" fill="none" stroke="url(#invG)" stroke-width="1" stroke-opacity=".7"/>
  <text x="120" y="146" text-anchor="middle" font-family="Didot, 'Bodoni 72', 'Bodoni MT', 'Times New Roman', serif" font-size="78" fill="url(#invG)">E</text>
  <path d="M84 206h72" stroke="url(#invG)" stroke-width="1.2"/>
  <text x="120" y="226" text-anchor="middle" font-family="'Cinzel', 'Trajan Pro', Optima, Georgia, serif" font-size="12" letter-spacing="6" fill="#d9b45a">MMX</text>
</svg>`;

/** The championship cup: a lidded loving cup in polished gold on an ebony plinth, lit from the upper left. */
export const INV_TROPHY = `
<svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="tM" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#5c3d0a"/>
      <stop offset=".12" stop-color="#a87a26"/>
      <stop offset=".26" stop-color="#fff1c2"/>
      <stop offset=".34" stop-color="#f0cf7a"/>
      <stop offset=".55" stop-color="#c2902f"/>
      <stop offset=".78" stop-color="#8c6119"/>
      <stop offset=".9" stop-color="#d9ae55"/>
      <stop offset="1" stop-color="#5c3d0a"/>
    </linearGradient>
    <linearGradient id="tRim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff6d6"/>
      <stop offset="1" stop-color="#a5772a"/>
    </linearGradient>
    <linearGradient id="tH" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f6dc95"/>
      <stop offset=".5" stop-color="#b8862b"/>
      <stop offset="1" stop-color="#6e4a10"/>
    </linearGradient>
    <linearGradient id="tWood" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#050404"/>
      <stop offset=".3" stop-color="#2b2622"/>
      <stop offset=".45" stop-color="#3b3530"/>
      <stop offset=".7" stop-color="#151210"/>
      <stop offset="1" stop-color="#050404"/>
    </linearGradient>
    <linearGradient id="tPlate" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f3d98b"/>
      <stop offset=".5" stop-color="#b8862b"/>
      <stop offset="1" stop-color="#e9c46a"/>
    </linearGradient>
    <radialGradient id="tShine" cx=".32" cy=".3" r=".5">
      <stop offset="0" stop-color="#fffbe8" stop-opacity=".85"/>
      <stop offset="1" stop-color="#fffbe8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <!-- finial and lid -->
  <circle cx="100" cy="14" r="6" fill="url(#tM)"/>
  <path d="M97 19h6l2 8h-10Z" fill="url(#tM)"/>
  <path d="M70 44c0-12 14-18 30-18s30 6 30 18Z" fill="url(#tM)"/>
  <rect x="64" y="43" width="72" height="5" rx="2" fill="url(#tRim)"/>
  <!-- handles -->
  <path d="M60 62c-26-2-30 30-8 40 6 3 12 4 16 4" fill="none" stroke="url(#tH)" stroke-width="7" stroke-linecap="round"/>
  <path d="M140 62c26-2 30 30 8 40-6 3-12 4-16 4" fill="none" stroke="url(#tH)" stroke-width="7" stroke-linecap="round"/>
  <!-- bowl -->
  <path d="M58 50h84c0 44-14 72-42 80-28-8-42-36-42-80Z" fill="url(#tM)"/>
  <path d="M58 50h84" stroke="url(#tRim)" stroke-width="3"/>
  <path d="M62 58h76" stroke="#5c3d0a" stroke-opacity=".35" stroke-width="1"/>
  <ellipse cx="82" cy="78" rx="14" ry="26" fill="url(#tShine)"/>
  <path d="M66 96c6 16 16 26 34 32" fill="none" stroke="#fff3c4" stroke-opacity=".25" stroke-width="1"/>
  <!-- stem with knop -->
  <path d="M92 128h16l-3 18h-10Z" fill="url(#tM)"/>
  <ellipse cx="100" cy="150" rx="12" ry="5" fill="url(#tM)"/>
  <path d="M95 154h10l2 18H93Z" fill="url(#tM)"/>
  <!-- foot -->
  <path d="M93 172h14c4 6 16 10 26 12v6H67v-6c10-2 22-6 26-12Z" fill="url(#tM)"/>
  <rect x="64" y="189" width="72" height="4" rx="1" fill="url(#tRim)"/>
  <!-- plinth -->
  <path d="M56 193h88l6 16H50Z" fill="url(#tWood)"/>
  <rect x="44" y="209" width="112" height="70" fill="url(#tWood)"/>
  <rect x="44" y="209" width="112" height="2" fill="#fff" fill-opacity=".08"/>
  <rect x="40" y="279" width="120" height="10" fill="url(#tWood)"/>
  <rect x="62" y="228" width="76" height="32" rx="1" fill="url(#tPlate)"/>
  <rect x="65" y="231" width="70" height="26" fill="none" stroke="#6e4a10" stroke-opacity=".5" stroke-width=".7"/>
  <text x="100" y="243" text-anchor="middle" font-family="'Cinzel', 'Trajan Pro', Optima, Georgia, serif" font-size="5.4" letter-spacing=".8" fill="#3a2706">EDISON INVITATIONAL</text>
  <text x="100" y="252" text-anchor="middle" font-family="'Cinzel', 'Trajan Pro', Optima, Georgia, serif" font-size="6" letter-spacing="2" fill="#3a2706">CHAMPION</text>
</svg>`;
