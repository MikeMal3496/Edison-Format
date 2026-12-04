// Original artwork for the Edison Invitational (no Konami, Shonen Jump or other official marks): the emblem, the
// trophy and the Heat flame, as inline SVG so they stay sharp at any size and can be tinted from CSS.

/** The Invitational emblem: a shield with a lightning bolt, the EDISON wordmark and a 2010 ribbon. */
export const INV_LOGO = `
<svg viewBox="0 0 240 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Edison Invitational">
  <defs>
    <linearGradient id="invGold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff4b0"/>
      <stop offset=".45" stop-color="#ffd23f"/>
      <stop offset="1" stop-color="#c98a0c"/>
    </linearGradient>
    <linearGradient id="invNavy" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1a2f6b"/>
      <stop offset="1" stop-color="#070f2b"/>
    </linearGradient>
    <linearGradient id="invBolt" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".35" stop-color="#ffe866"/>
      <stop offset="1" stop-color="#ff9d00"/>
    </linearGradient>
    <radialGradient id="invGlow" cx=".5" cy=".42" r=".55">
      <stop offset="0" stop-color="#3d6bff" stop-opacity=".55"/>
      <stop offset="1" stop-color="#3d6bff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <path d="M120 8 222 40v86c0 64-44 106-102 126C62 232 18 190 18 126V40Z" fill="url(#invGold)"/>
  <path d="M120 20 210 48v78c0 56-38 94-90 112-52-18-90-56-90-112V48Z" fill="url(#invNavy)"/>
  <path d="M120 20 210 48v78c0 56-38 94-90 112-52-18-90-56-90-112V48Z" fill="url(#invGlow)"/>
  <g stroke="#ffd23f" stroke-opacity=".18" stroke-width="2">
    <path d="M120 112 40 60M120 112 200 60M120 112 30 130M120 112 210 130M120 112 60 200M120 112 180 200"/>
  </g>
  <g fill="#ffd23f">
    <path d="m70 62 3 7 7 .6-5.4 4.6 1.7 7.2L70 77.6l-6.3 3.8 1.7-7.2L60 69.6l7-.6Z"/>
    <path d="m170 62 3 7 7 .6-5.4 4.6 1.7 7.2-6.3-3.8-6.3 3.8 1.7-7.2-5.4-4.6 7-.6Z"/>
  </g>
  <path d="M132 40 92 120h28l-14 64 46-88h-29l17-56Z" fill="url(#invBolt)" stroke="#1a1000" stroke-width="3" stroke-linejoin="round"/>
  <rect x="6" y="150" width="228" height="44" rx="6" fill="#ffd23f"/>
  <rect x="6" y="150" width="228" height="44" rx="6" fill="none" stroke="#7a4f00" stroke-width="2"/>
  <text x="120" y="184" text-anchor="middle" font-family="Impact, 'Arial Black', 'Helvetica Neue', sans-serif" font-size="38" font-weight="900" letter-spacing="6" fill="#0b1636">EDISON</text>
  <path d="M46 200h148l-10 18 10 18H46l10-18Z" fill="#e23b3b"/>
  <text x="120" y="223" text-anchor="middle" font-family="'Arial Black', 'Helvetica Neue', sans-serif" font-size="13" font-weight="900" letter-spacing="4" fill="#fff">INVITATIONAL</text>
  <text x="120" y="250" text-anchor="middle" font-family="'Arial Black', 'Helvetica Neue', sans-serif" font-size="11" font-weight="900" letter-spacing="5" fill="#ffd23f">★ 2010 ★</text>
</svg>`;

/** The champion's trophy. */
export const INV_TROPHY = `
<svg viewBox="0 0 160 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="invCup" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#a86d00"/>
      <stop offset=".3" stop-color="#ffe680"/>
      <stop offset=".55" stop-color="#ffc21a"/>
      <stop offset="1" stop-color="#8a5600"/>
    </linearGradient>
  </defs>
  <path d="M36 18h88v42c0 30-20 52-44 52S36 90 36 60Z" fill="url(#invCup)" stroke="#5a3800" stroke-width="3"/>
  <path d="M36 30H14v12c0 20 14 32 26 34M124 30h22v12c0 20-14 32-26 34" fill="none" stroke="url(#invCup)" stroke-width="9" stroke-linecap="round"/>
  <path d="M86 36 70 66h11l-6 26 19-34H83l7-22Z" fill="#0b1636"/>
  <rect x="70" y="110" width="20" height="30" fill="url(#invCup)" stroke="#5a3800" stroke-width="3"/>
  <path d="M46 140h68l8 22H38Z" fill="url(#invCup)" stroke="#5a3800" stroke-width="3"/>
  <rect x="30" y="162" width="100" height="24" rx="4" fill="#0b1636" stroke="#ffd23f" stroke-width="3"/>
  <text x="80" y="179" text-anchor="middle" font-family="'Arial Black', sans-serif" font-size="11" font-weight="900" letter-spacing="2" fill="#ffd23f">CHAMPION</text>
</svg>`;

/** A small flame for the Heat level (tinted with currentColor). */
export const INV_FLAME = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.6 1.3-4 2.4-5.3.2 1.6.9 2.6 2 3.1C11 8 10.6 5 12 2Z"/></svg>`;

/** A padlock for locked Heat levels. */
export const INV_LOCK = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>`;

/** A lightning bolt (the mode's mark in small places). */
export const INV_BOLT = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 1 4 14h7l-2 9 11-14h-7l1-8Z"/></svg>`;
