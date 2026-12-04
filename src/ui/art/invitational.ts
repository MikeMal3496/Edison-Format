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

/** The championship cup, engraved and lit from the top left. */
export const INV_TROPHY = `
<svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    ${GOLD_DEFS('invT')}
    <linearGradient id="invTs" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#7a5212"/>
      <stop offset=".28" stop-color="#ffefb8"/>
      <stop offset=".4" stop-color="#e2b75a"/>
      <stop offset=".75" stop-color="#9c6d1c"/>
      <stop offset="1" stop-color="#4f3407"/>
    </linearGradient>
    <linearGradient id="invBase" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2a2520"/>
      <stop offset="1" stop-color="#0c0a08"/>
    </linearGradient>
  </defs>
  <path d="M46 22h108v10c0 46-22 82-54 86-32-4-54-40-54-86Z" fill="url(#invTs)"/>
  <path d="M46 22h108" stroke="#fff3c4" stroke-width="2" stroke-opacity=".8"/>
  <path d="M54 40c4 30 18 56 38 66" fill="none" stroke="#fff6d8" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>
  <path d="M46 34C22 34 18 50 22 62c4 14 18 22 32 24M154 34c24 0 28 16 24 28-4 14-18 22-32 24" fill="none" stroke="url(#invT)" stroke-width="6" stroke-linecap="round"/>
  <path d="M92 116h16l-3 34h-10Z" fill="url(#invTs)"/>
  <ellipse cx="100" cy="152" rx="26" ry="6" fill="url(#invTs)"/>
  <path d="M74 152h52l10 26H64Z" fill="url(#invTs)"/>
  <rect x="50" y="178" width="100" height="44" rx="2" fill="url(#invBase)" stroke="url(#invT)" stroke-width="1.5"/>
  <rect x="62" y="190" width="76" height="20" fill="none" stroke="url(#invT)" stroke-width=".8"/>
  <text x="100" y="204" text-anchor="middle" font-family="'Cinzel', 'Trajan Pro', Optima, Georgia, serif" font-size="9" letter-spacing="2.5" fill="#e9c46a">CHAMPION</text>
  <text x="100" y="80" text-anchor="middle" font-family="Didot, 'Bodoni 72', 'Times New Roman', serif" font-size="34" fill="#5a3b08" fill-opacity=".55">E</text>
</svg>`;
