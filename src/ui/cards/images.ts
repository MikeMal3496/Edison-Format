// Card pictures. Every card's picture id is known at build time (src/cards/images.generated.ts, made by
// scripts/card-images.ts), so a picture's URL is known synchronously: a card shows its real scan straight away,
// with no lookup, no drawn placeholder and no swap.
//
// The pictures are served by the app itself (public/cards/, filled at build time) as right-sized WebP files:
//   s = card scan, 270 px wide: hand, field, lists and grids
//   l = card scan, 560 px wide: the preview panel and the enlarged card
//   a = the artwork alone, 400 px square: thumbnails, mats, sleeves, deck tiles
// If a self-hosted file is missing (a dev checkout without `npm run card-images`), the same picture loads from the
// YGOPRODeck image server instead.
import { CARD_IMAGE_IDS } from '../../cards/images.generated';

export type ImageKind = 's' | 'l' | 'a';

/** Where the app's own copies live: './cards/' (app), '../cards/' (the Lab at <site>/lab/), '' = YGOPRODeck only
 *  (the single-file build). Set by vite.config.ts; under tsx (tests) the app's path. */
declare const __CARD_IMG_BASE__: string;
const BASE: string = typeof __CARD_IMG_BASE__ === 'string' ? __CARD_IMG_BASE__ : './cards/';

const CDN_DIR: Record<ImageKind, string> = { s: 'cards_small', l: 'cards', a: 'cards_cropped' };

/** The card's picture id, or undefined for a name the table doesn't know. */
export function cardImageId(name: string): number | undefined {
  return CARD_IMAGE_IDS[name.toLowerCase()];
}

/** The same picture on YGOPRODeck's image server. */
export function cdnImageUrl(id: number, kind: ImageKind): string {
  return `https://images.ygoprodeck.com/images/${CDN_DIR[kind]}/${id}.jpg`;
}

function urlFor(id: number, kind: ImageKind) {
  return BASE ? `${BASE}${kind}/${id}.webp` : cdnImageUrl(id, kind);
}

/**
 * The sharp playmat print of a card's art: a 1600 px AI upscale (art/mats/upscale.py), made for the art mats only.
 * Falls back to YGOPRODeck's 624 px crop when the app serves no images of its own.
 */
export function matArtUrl(name: string): string | undefined {
  const id = cardImageId(name);
  if (!id) return undefined;
  // committed in public/mats/, beside the build-time card folder
  return BASE ? `${BASE.replace(/cards\/$/, 'mats/')}${id}.webp` : cdnImageUrl(id, 'a');
}

/** A card's picture URL (undefined when the card has no picture). */
export function cardImageUrl(name: string | undefined, kind: ImageKind): string | undefined {
  const id = name ? cardImageId(name) : undefined;
  return id ? urlFor(id, kind) : undefined;
}

/**
 * Point an <img> at a card's picture. If the app's copy fails it tries YGOPRODeck's; if that fails too,
 * `onFail` runs (the caller shows its plain fallback). Returns false when the card has no picture at all.
 */
export function setCardImage(img: HTMLImageElement, name: string, kind: ImageKind, onFail?: () => void): boolean {
  const id = cardImageId(name);
  if (!id) return false;
  img.decoding = 'async';
  img.draggable = false;
  const own = urlFor(id, kind);
  const cdn = cdnImageUrl(id, kind);
  img.onerror = () => {
    if (img.src !== cdn && own !== cdn) img.src = cdn;
    else {
      img.onerror = null;
      onFail?.();
    }
  };
  img.src = own;
  return true;
}

/** CSS `url(...)` for a card's artwork as a background (undefined when the card has no picture). */
export function cardArtBackground(name: string | undefined): string | undefined {
  const u = cardImageUrl(name, 'a');
  return u ? `url("${u}")` : undefined;
}

/**
 * Warm the pictures of a duel's decks into the browser and offline caches, a few at a time and without keeping
 * them in memory, so played cards show at once.
 */
export function prefetchCardImages(names: Iterable<string>, kind: ImageKind = 's') {
  const urls = [...new Set([...names].map((n) => cardImageUrl(n, kind)).filter((u): u is string => !!u))];
  let i = 0;
  const next = (): Promise<void> | undefined => {
    const u = urls[i++];
    if (!u) return;
    return fetch(u)
      .then((r) => r.blob())
      .catch(() => undefined)
      .then(() => next());
  };
  const start = () => {
    for (let k = 0; k < 3; k++) void next();
  };
  const idle = (globalThis as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
  if (idle) idle(start);
  else setTimeout(start, 200);
}
