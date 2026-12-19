// Card pictures (src/ui/cards/images.ts): every card's picture is known at build time, so the app never shows a
// drawn placeholder or waits on a lookup. Checks the name → id table, the URLs, the fallback to YGOPRODeck's copy,
// and that the old "Official card images" setting and lookup caches are cleaned out of saved profiles.
// Usage: npx tsx scripts/card-images-test.ts
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Partial<Storage> }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
};
// a profile from before: images switched off, plus the old lookup caches
mem.set('edison.settings.v1', JSON.stringify({ officialImages: false, music: false, playmat: 'art:Stardust Dragon' }));
mem.set('edison.settings.musicOn.v1', 'true');
mem.set('edison.officialArt.v2', JSON.stringify({ 'stardust dragon': { full: 'x', art: 'y' } }));
mem.set('edison.officialArt.miss.v2', '{}');
mem.set('edison.settings.artOn.v1', 'true');

let passed = 0;
const failures: string[] = [];
const check = (ok: boolean, msg: string) => (ok ? passed++ : failures.push(msg));

const { CARDS } = await import('../src/cards/index');
const img = await import('../src/ui/cards/images');

// every card, tokens included, has a picture
const all = Object.values(CARDS);
const missing = all.filter((c) => !img.cardImageId(c.name)).map((c) => c.name);
check(missing.length === 0, `cards without a picture: ${missing.join(', ')}`);
check(all.some((c) => c.isToken) && all.filter((c) => c.isToken).every((c) => img.cardImageId(c.name)), 'tokens have pictures');

// known passcodes, and the 2010 names that YGOPRODeck lists under another name
check(img.cardImageId('Sangan') === 26202165, 'Sangan → 26202165');
check(img.cardImageId('sangan') === 26202165, 'lookup ignores case');
check(img.cardImageId('Red-Eyes B. Dragon') === 74677422, 'Red-Eyes B. Dragon (2010 name) → Red-Eyes Black Dragon');
check(img.cardImageId('Frog the Jam') === 68638985, 'Frog the Jam (2010 name) → Slime Toad');
check(img.cardImageId('Not A Real Card') === undefined, 'unknown name: no picture');

// URLs: the app's own right-sized copies, known synchronously
check(img.cardImageUrl('Sangan', 's') === './cards/s/26202165.webp', 'small scan URL');
check(img.cardImageUrl('Sangan', 'l') === './cards/l/26202165.webp', 'large scan URL');
check(img.cardImageUrl('Sangan', 'a') === './cards/a/26202165.webp', 'artwork URL');
check(img.cardImageUrl(undefined, 'a') === undefined && img.cardArtBackground('Nope') === undefined, 'no URL without a picture');
check(img.cardArtBackground('Sangan') === 'url("./cards/a/26202165.webp")', 'artwork as a CSS background');
check(img.cdnImageUrl(26202165, 's') === 'https://images.ygoprodeck.com/images/cards_small/26202165.jpg', 'YGOPRODeck small');
check(img.cdnImageUrl(26202165, 'l') === 'https://images.ygoprodeck.com/images/cards/26202165.jpg', 'YGOPRODeck full');
check(img.cdnImageUrl(26202165, 'a') === 'https://images.ygoprodeck.com/images/cards_cropped/26202165.jpg', 'YGOPRODeck crop');

// an <img>: own copy first, YGOPRODeck's if that fails, then the caller's plain fallback
const fake = { src: '', onerror: null as null | (() => void) } as unknown as HTMLImageElement;
let failed = 0;
check(img.setCardImage(fake, 'Sangan', 's', () => failed++), 'setCardImage: true for a card with a picture');
check(fake.src === './cards/s/26202165.webp', 'loads the app copy first');
(fake.onerror as () => void)();
check(fake.src === img.cdnImageUrl(26202165, 's') && failed === 0, 'then YGOPRODeck');
(fake.onerror as () => void)();
check(failed === 1 && fake.onerror === null, 'then the plain face, once');
check(!img.setCardImage({} as HTMLImageElement, 'Not A Real Card', 's'), 'setCardImage: false without a picture');

// saved profiles lose the old setting and caches, and keep everything else
const { getSettings } = await import('../src/ui/settings');
const s = getSettings() as unknown as Record<string, unknown>;
check(!('officialImages' in s), 'the old "Official card images" setting is gone');
check(!JSON.parse(mem.get('edison.settings.v1')!).hasOwnProperty('officialImages'), '…and removed from the saved profile');
check(s.playmat === 'art:Stardust Dragon' && s.music === false, 'the rest of the profile is kept');
check(!mem.has('edison.officialArt.v2') && !mem.has('edison.officialArt.miss.v2') && !mem.has('edison.settings.artOn.v1'), 'old lookup caches are removed');

if (failures.length) {
  console.log(`card-images-test: ${passed} passed, ${failures.length} FAILED`);
  for (const f of failures) console.log('  ✗ ' + f);
  process.exit(1);
}
console.log(`card-images-test: all ${passed} checks passed`);
export {};
