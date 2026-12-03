// Audio credits: every recorded sound and music file shipped in public/audio/, where it came from,
// who made it and its license. Shown in Settings → Audio credits.
//
// All of it is CC0 (public domain dedication): free to use, change and redistribute, no attribution
// required. We credit the authors anyway. Nothing here is from the anime or from Konami.

export interface AudioCredit {
  /** What it is used for in the app. */
  use: string;
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  /** The author's page for the work. */
  page: string;
  /** Exact files we downloaded (commit-pinned public GitHub mirrors). */
  sources: string[];
  /** Files shipped in public/audio/ (without extension). */
  files: string[];
  /** How the original was changed. */
  edits: string;
}

const CC0 = { license: 'CC0 1.0 (public domain)', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' };

// Kenney's packs, from a public GitHub mirror of the original zips (each pack's License.txt is in
// the mirror next to the audio: "License: (Creative Commons Zero, CC0)").
const KENNEY_MIRROR = 'https://raw.githubusercontent.com/DickyDicky7/TokenTale-The-Elemental-Saga/8cf4a7001515d975e82ccc76018e2d908201eaad/game_asset_s/Audio/';
const kenney = (pack: string, page: string, folder: string, use: string, pairs: [shipped: string, source: string][]): AudioCredit => ({
  use,
  title: `${pack} (${pairs.map((p) => p[1]).join(', ')})`,
  author: 'Kenney (www.kenney.nl)',
  ...CC0,
  page,
  sources: pairs.map(([, src]) => `${KENNEY_MIRROR}${folder}${src}.ogg`),
  files: pairs.map(([f]) => `sfx/${f}`),
  edits: 'Trimmed, faded, loudness-matched; converted to AAC (.m4a) and Ogg Vorbis.',
});

export const SFX_CREDITS: AudioCredit[] = [
  kenney('Casino Audio', 'https://kenney.nl/assets/casino-audio', 'Casino%20Audio/Audio/', 'Card draw, set, summon, shuffle, coin toss', [
    ['card-slide-1', 'cardSlide1'],
    ['card-slide-2', 'cardSlide2'],
    ['card-slide-3', 'cardSlide3'],
    ['card-slide-4', 'cardSlide5'],
    ['card-slide-5', 'cardSlide6'],
    ['card-place-1', 'cardPlace1'],
    ['card-place-2', 'cardPlace2'],
    ['card-place-3', 'cardPlace3'],
    ['card-place-4', 'cardPlace4'],
    ['card-shuffle', 'cardShuffle'],
    ['coin-land-1', 'chipLay2'],
    ['coin-land-2', 'chipsCollide3'],
  ]),
  kenney('RPG Audio', 'https://kenney.nl/assets/rpg-audio', 'RPG%20Audio/Audio/', 'Card flip, coin flick', [
    ['card-flip-1', 'bookFlip2'],
    ['card-flip-2', 'bookFlip3'],
    ['coin-flick', 'metalLatch'],
  ]),
  kenney('Impact Sounds', 'https://kenney.nl/assets/impact-sounds', 'Impact%20Sounds/Audio/', 'Battle hits, damage, summon thud, destroy shatter', [
    ['punch-1', 'impactPunch_heavy_000'],
    ['punch-2', 'impactPunch_heavy_002'],
    ['punch-3', 'impactPunch_heavy_004'],
    ['thud-1', 'impactSoft_heavy_000'],
    ['thud-2', 'impactSoft_heavy_003'],
    ['clang-1', 'impactMetal_heavy_000'],
    ['clang-2', 'impactMetal_heavy_001'],
    ['shatter-1', 'impactGlass_heavy_000'],
    ['shatter-2', 'impactGlass_heavy_001'],
    ['shatter-3', 'impactGlass_heavy_004'],
    ['shards', 'impactGlass_light_002'],
  ]),
  kenney('Sci-Fi Sounds', 'https://kenney.nl/assets/sci-fi-sounds', 'Sci-Fi%20Sounds/Audio/', 'Synchro energy, big damage, negate, attack swoosh', [
    ['boom', 'lowFrequency_explosion_001'],
    ['crunch-1', 'explosionCrunch_000'],
    ['crunch-2', 'explosionCrunch_001'],
    ['energy-1', 'forceField_000'],
    ['energy-2', 'forceField_003'],
    ['barrier', 'impactMetal_001'],
    ['swoosh', 'thrusterFire_003'],
  ]),
  kenney('Foley Sounds', 'https://kenney.nl/assets/foley-sounds', 'Foley%20Sounds/Audio/Woosh/', 'Attack whoosh', [
    ['woosh-1', 'woosh3'],
    ['woosh-2', 'woosh4'],
    ['woosh-3', 'woosh6'],
    ['woosh-4', 'woosh8'],
  ]),
  kenney('Foley Sounds', 'https://kenney.nl/assets/foley-sounds', 'Foley%20Sounds/Audio/Swords/', 'Card activation "shing"', [
    ['shing-1', 'swordMetal1'],
    ['shing-2', 'swordMetal4'],
    ['shing-3', 'swordMetal5'],
  ]),
  kenney('Interface Sounds', 'https://kenney.nl/assets/interface-sounds', 'Interface%20Sounds/Audio/', 'Chimes, buttons, targeting, phases, LP counter', [
    ['chime-1', 'glass_001'],
    ['chime-2', 'glass_002'],
    ['sparkle', 'confirmation_002'],
    ['shimmer', 'glass_004'],
    ['select-1', 'select_001'],
    ['select-2', 'select_002'],
    ['switch-1', 'switch_002'],
    ['switch-2', 'switch_007'],
    ['click-1', 'click_001'],
    ['click-2', 'click_003'],
    ['error', 'error_006'],
    ['tick-1', 'tick_001'],
    ['tick-2', 'tick_002'],
  ]),
  {
    use: 'Turn, win and lose stings',
    title: 'Vibraphone, soft mallets (Versilian Community Sample Library)',
    author: 'Versilian Studios (Sam Gossner)',
    ...CC0,
    page: 'https://github.com/sgossner/VCSL',
    sources: ['F2', 'A2', 'C3', 'E3', 'G3', 'B3', 'D4', 'F4', 'A4', 'C5', 'E5'].map(
      (n) => `https://raw.githubusercontent.com/sgossner/VCSL/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Vibraphone/Soft%20Mallets/Vibes_soft_${n}_v1_rr${n === 'C3' || n === 'E3' ? 2 : 1}_Main.wav`,
    ),
    files: ['sfx/vibe-turn', 'sfx/vibe-win', 'sfx/vibe-lose'],
    edits: 'Single notes level-matched, re-pitched by up to two semitones and played as short phrases: a rising fifth (turn), a rolled Fmaj9 (win), a falling line onto D minor (lose); gently low-passed and faded; AAC and Ogg Vorbis.',
  },
];

const SLOT_USE = { menu: 'Menu playlist', duel: 'Duel playlist', pinch: 'Pinch playlist (either player at 2000 LP or less)' };
// Lofi Christmas: made for this app and released as CC0. The 16 carols are new arrangements of melodies that are in
// the public domain (the "original" link is about the carol); 4 tunes are original. Source and renderer:
// scripts/lofi-xmas/ (songs.cjs, engine.cjs) and scripts/render-lofi-xmas.cjs.
const XMAS_SRC = 'https://github.com/MikeMal3496/Edison-Format/tree/main/scripts/lofi-xmas';
const xmas = (slot: keyof typeof SLOT_USE, title: string, page: string, id: string, melody: string, bpm: number): AudioCredit => ({
  use: SLOT_USE[slot],
  title,
  author: 'Edison Format Simulator (Lofi Christmas)',
  ...CC0,
  page,
  sources: [`${XMAS_SRC}/songs.cjs`],
  files: [`music/${id}`],
  edits: `${melody}, about ${bpm} BPM: Rhodes-style keys, a music-box arpeggio, ${slot === 'pinch' ? 'harder' : 'sleigh bells,'} swung drums, vinyl crackle and tape wobble, rendered with Web Audio as a seamless loop; AAC.`,
});

/** One entry per built-in track (see MUSIC_TRACKS in samples.ts). */
export const MUSIC_CREDITS: AudioCredit[] = [
  xmas('menu', 'Silent Night (lofi arrangement)', 'https://en.wikipedia.org/wiki/Silent_Night', 'xmas-silent-night', 'A lofi arrangement of the traditional melody (Franz Xaver Gruber, 1818), public domain', 66),
  xmas('menu', 'What Child Is This (Greensleeves) (lofi arrangement)', 'https://en.wikipedia.org/wiki/What_Child_Is_This%3F', 'xmas-what-child', 'A lofi arrangement of the traditional melody (traditional English, 16th century), public domain', 68),
  xmas('menu', 'The First Noel (lofi arrangement)', 'https://en.wikipedia.org/wiki/The_First_Noel', 'xmas-first-noel', 'A lofi arrangement of the traditional melody (traditional English), public domain', 70),
  xmas('menu', 'Auld Lang Syne (lofi arrangement)', 'https://en.wikipedia.org/wiki/Auld_Lang_Syne', 'xmas-auld-lang-syne', 'A lofi arrangement of the traditional melody (traditional Scottish), public domain', 72),
  xmas('menu', 'O Come, All Ye Faithful (lofi arrangement)', 'https://en.wikipedia.org/wiki/O_Come,_All_Ye_Faithful', 'xmas-o-come-faithful', 'A lofi arrangement of the traditional melody (John Francis Wade, 1751), public domain', 70),
  xmas('menu', 'Hot Cocoa (original)', XMAS_SRC, 'xmas-hot-cocoa', 'An original tune and arrangement', 74),
  xmas('menu', 'Snowed In (original)', XMAS_SRC, 'xmas-snowed-in', 'An original tune and arrangement', 70),
  xmas('duel', 'Jingle Bells (lofi arrangement)', 'https://en.wikipedia.org/wiki/Jingle_Bells', 'xmas-jingle-bells', 'A lofi arrangement of the traditional melody (James Lord Pierpont, 1857), public domain', 88),
  xmas('duel', 'Deck the Halls (lofi arrangement)', 'https://en.wikipedia.org/wiki/Deck_the_Halls', 'xmas-deck-the-halls', 'A lofi arrangement of the traditional melody (traditional Welsh), public domain', 86),
  xmas('duel', 'We Wish You a Merry Christmas (lofi arrangement)', 'https://en.wikipedia.org/wiki/We_Wish_You_a_Merry_Christmas', 'xmas-we-wish-you', 'A lofi arrangement of the traditional melody (traditional English), public domain', 84),
  xmas('duel', 'Joy to the World (lofi arrangement)', 'https://en.wikipedia.org/wiki/Joy_to_the_World', 'xmas-joy-to-the-world', 'A lofi arrangement of the traditional melody (Lowell Mason, 1839), public domain', 84),
  xmas('duel', 'Hark! The Herald Angels Sing (lofi arrangement)', 'https://en.wikipedia.org/wiki/Hark!_The_Herald_Angels_Sing', 'xmas-hark-the-herald', 'A lofi arrangement of the traditional melody (Felix Mendelssohn, 1840), public domain', 82),
  xmas('duel', 'Good King Wenceslas (lofi arrangement)', 'https://en.wikipedia.org/wiki/Good_King_Wenceslas', 'xmas-good-king', 'A lofi arrangement of the traditional melody (Piae Cantiones, 1582), public domain', 86),
  xmas('duel', 'Angels We Have Heard on High (lofi arrangement)', 'https://en.wikipedia.org/wiki/Angels_We_Have_Heard_on_High', 'xmas-angels-on-high', 'A lofi arrangement of the traditional melody (traditional French), public domain', 84),
  xmas('duel', 'Night Sleigh (original)', XMAS_SRC, 'xmas-night-sleigh', 'An original tune and arrangement', 88),
  xmas('duel', 'Ribbons (original)', XMAS_SRC, 'xmas-ribbons', 'An original tune and arrangement', 90),
  xmas('pinch', 'Carol of the Bells (lofi arrangement)', 'https://en.wikipedia.org/wiki/Carol_of_the_Bells', 'xmas-carol-of-the-bells', 'A lofi arrangement of the traditional melody (Mykola Leontovych, 1914 ("Shchedryk")), public domain', 96),
  xmas('pinch', 'God Rest Ye Merry, Gentlemen (lofi arrangement)', 'https://en.wikipedia.org/wiki/God_Rest_Ye_Merry,_Gentlemen', 'xmas-god-rest-ye', 'A lofi arrangement of the traditional melody (traditional English), public domain', 94),
  xmas('pinch', 'We Three Kings (lofi arrangement)', 'https://en.wikipedia.org/wiki/We_Three_Kings', 'xmas-we-three-kings', 'A lofi arrangement of the traditional melody (John Henry Hopkins Jr., 1857), public domain', 92),
  xmas('pinch', 'O Come, O Come, Emmanuel (lofi arrangement)', 'https://en.wikipedia.org/wiki/O_Come,_O_Come,_Emmanuel', 'xmas-o-come-emmanuel', 'A lofi arrangement of the traditional melody (traditional, 15th century), public domain', 92),
];

export const AUDIO_CREDITS: AudioCredit[] = [...MUSIC_CREDITS, ...SFX_CREDITS];
