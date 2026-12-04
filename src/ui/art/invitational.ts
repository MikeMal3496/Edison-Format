// Original artwork for the Edison Invitational (no Konami, Shonen Jump or other official marks): a laurel monogram
// in brushed gold, as inline SVG so it stays sharp at any size. The champion's crown is a photograph (inv-wreath.webp).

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
