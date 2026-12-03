// Reading the opponent's deck from what they have shown, like a player at the table: "Icarus Attack in the GY and a
// Blackwing summoned — they're on Blackwings, so that Set card could well be another Icarus Attack or a Mirror Force."
//
// The library of known decks is the app's premade decks, which include the real 2010 tournament decklists
// (src/decks/tournament*.ts). Each deck is scored by how well it explains the cards seen so far (a smoothed
// multinomial likelihood times a prior that favours the top tiers), and the look-ahead AI deals the opponent's hidden
// cards from a deck drawn from that read (src/ai/planner.ts). When nothing has been seen yet the read is just the
// metagame; when the cards seen fit no known deck (a Draft deck, a home-made rogue deck), the read says so and the
// AI falls back to generic 2010 guesses. It never looks at the opponent's real decklist.
import type { CardData } from '../engine/card';
import { findCard } from '../cards';
import { PREMADE_DECKS } from '../decks';
import type { DeckDef } from '../decks/types';

export interface KnownDeck {
  id: string;
  name: string;
  archetype: string;
  /** Main Deck card name -> copies. */
  counts: Map<string, number>;
  /** Extra Deck card names. */
  extra: Set<string>;
  size: number;
  prior: number;
}

let LIBRARY: KnownDeck[] | null = null;
const TIER_PRIOR: Record<1 | 2 | 3, number> = { 1: 3, 2: 2, 3: 1 };

export function knownDecks(): KnownDeck[] {
  if (LIBRARY) return LIBRARY;
  LIBRARY = PREMADE_DECKS.map((d: DeckDef) => {
    const counts = new Map<string, number>();
    let size = 0;
    for (const [n, k] of d.main) {
      if (!findCard(n)) continue;
      counts.set(n, (counts.get(n) ?? 0) + k);
      size += k;
    }
    return { id: d.id, name: d.name, archetype: d.archetype, counts, extra: new Set(d.extra.map(([n]) => n)), size, prior: TIER_PRIOR[d.tier] * (d.event ? 1.5 : 1) };
  }).filter((d) => d.size >= 30);
  return LIBRARY;
}

export interface DeckRead {
  /** Known decks with their probability, most likely first (only those above 1%). */
  decks: { deck: KnownDeck; p: number }[];
  /** At least half of the distinct cards seen are in the most likely deck (otherwise: a deck the AI does not know). */
  confident: boolean;
  /** Number of cards the read is based on. */
  seen: number;
}

/** Read the opponent's deck from the names of the cards they have shown (repeats count). */
export function readDeck(seen: string[]): DeckRead {
  const lib = knownDecks();
  const ALPHA = 0.05;
  const V = 1400;
  const logs = lib.map((d) => {
    let l = Math.log(d.prior);
    for (const n of seen) {
      const k = (d.counts.get(n) ?? 0) + (d.extra.has(n) ? 1 : 0);
      l += Math.log((k + ALPHA) / (d.size + ALPHA * V));
    }
    return l;
  });
  const max = Math.max(...logs);
  const w = logs.map((l) => Math.exp(l - max));
  const total = w.reduce((a, b) => a + b, 0);
  const decks = lib
    .map((deck, i) => ({ deck, p: w[i] / total }))
    .sort((a, b) => b.p - a.p)
    .filter((x, i) => i === 0 || x.p >= 0.01);
  const distinct = [...new Set(seen)];
  const top = decks[0]?.deck;
  const hits = top ? distinct.filter((n) => top.counts.has(n) || top.extra.has(n)).length : 0;
  return { decks, confident: !distinct.length || hits * 2 >= distinct.length, seen: seen.length };
}

/** Pick a deck from the read (r in [0, 1)). */
export function sampleDeck(read: DeckRead, r: number): KnownDeck | undefined {
  for (const x of read.decks) if ((r -= x.p) < 0) return x.deck;
  return read.decks[0]?.deck;
}

/**
 * The cards of `deck` the opponent may still hold: its Main Deck minus the cards already seen (one copy per sighting),
 * as card data, in list order (the caller shuffles).
 */
export function unseenCards(deck: KnownDeck, seen: string[]): CardData[] {
  const left = new Map(deck.counts);
  for (const n of seen) if (left.has(n)) left.set(n, Math.max(0, left.get(n)! - 1));
  const out: CardData[] = [];
  for (const [n, k] of left) {
    const d = findCard(n);
    if (d) for (let i = 0; i < k; i++) out.push(d);
  }
  return out;
}
