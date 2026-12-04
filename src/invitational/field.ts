// The Edison Invitational field: 31 real decklists, each played by the duelist who placed with it.
//
// Seeds 1-16 are the SJC Edison Top 16 (Edison, NJ, April 24-25, 2010), ranked by how far they went. The real
// Top 16 bracket (https://yugioh.fandom.com/wiki/Shonen_Jump_Championship_Edison_2010, "Top 16 Pairings", cross-checked
// against Konami's 2010 feature-match coverage at https://yugiohblog.konami.com/category/sjc/10-04-75thsjc/) is kept in
// SJC_EDISON_2010 below so the mode can compare a run against what really happened. The Invitational itself is
// its own event: it does not replay the 2010 pairings.
//
// Seeds 17-31 are the other real tournament lists in the app: first the YCS Washington, DC (May 2010) lists, then
// Format Library Edison events (2020-2022), best placings first. Every deck must be legal under the March 2010 list
// (validateDeck); a list that is not is skipped, never edited.
import { PREMADE_DECKS, validateDeck, type DeckDef } from '../decks';
import { classifyDeck, snapshot } from '../locals/meta';
import type { MetaKey } from '../locals/types';
import type { DeckSnapshot } from '../locals/types';

export const FIELD_SIZE = 32;

export interface Pilot {
  /** The deck id (also the Legend Card id). */
  id: string;
  name: string;
  deck: DeckSnapshot;
  meta: MetaKey;
  /** "SJC Edison 2010 · 1st", "YCS Washington, DC 2010 · Top 32", "Format Library 2022 · 1st". */
  pedigree: string;
  /** Short event tag for badges: "SJC '10", "YCS '10", "FL '22". */
  tag: string;
  /** 1 = SJC Edison, 2 = YCS DC 2010, 3 = Format Library. */
  era: 1 | 2 | 3;
  /** Placing rank: 1st = 1, 2nd = 2, 3rd/4th/Top 4 = 3, Top 8 = 4, Top 16 = 5, Top 32 = 6, deeper = 7. */
  placeRank: number;
  /** Fixed seed in the Invitational (1 = top seed). Seeds 17-31 are reshuffled with you each run. */
  seed: number;
  /** Persona skill for the fast simulation (Elo offset). */
  skill: number;
}

const SJC = 'Shonen Jump Championship Edison';
const YCS_DC = 'Yu-Gi-Oh! Championship Series Washington, DC';

export function placeRank(place: string): number {
  const p = place.toLowerCase();
  if (p === '1st') return 1;
  if (p === '2nd') return 2;
  if (p === '3rd' || p === '4th' || p === 'top 4') return 3;
  if (p === 'top 8') return 4;
  if (p === 'top 16') return 5;
  if (p === 'top 32') return 6;
  return 7;
}

const eraOf = (d: DeckDef): 1 | 2 | 3 => (d.event!.name === SJC ? 1 : d.event!.name === YCS_DC ? 2 : 3);
const yearOf = (d: DeckDef) => d.event!.date.slice(0, 4);

function pedigreeOf(d: DeckDef) {
  const e = d.event!;
  const where = e.name === SJC ? 'SJC Edison' : e.name === YCS_DC ? 'YCS Washington, DC' : e.name.replace(/^Format Library /, 'Format Library · ');
  return `${where} ${yearOf(d)} · ${e.place}`;
}
function tagOf(d: DeckDef) {
  const era = eraOf(d);
  return `${era === 1 ? 'SJC' : era === 2 ? 'YCS' : 'FL'} '${yearOf(d).slice(2)}`;
}

/** Elo offset for the fast simulation: the SJC finalists are the strongest seats. */
const SKILL_BY_RANK = [0, 95, 85, 75, 65, 55, 48, 42];
const ERA_SKILL = { 1: 0, 2: -5, 3: -25 } as const;

let cache: Pilot[] | null = null;

/** The 31 real pilots, seeded 1..31 (pure and deterministic). */
export function invitationalField(): Pilot[] {
  if (cache) return cache;
  const real = PREMADE_DECKS.filter((d) => d.event?.pilot && !validateDeck(d).length);
  const order = (d: DeckDef) => [eraOf(d) === 1 ? 0 : 1, eraOf(d) === 1 ? 0 : eraOf(d), placeRank(d.event!.place), d.event!.date, d.id] as const;
  const cmp = (a: DeckDef, b: DeckDef) => {
    const x = order(a);
    const y = order(b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
    return 0;
  };
  const sorted = real.slice().sort(cmp);
  const seen = new Set<string>();
  const picked: DeckDef[] = [];
  for (const d of sorted) {
    const who = d.event!.pilot!.toLowerCase();
    if (seen.has(who)) continue; // one seat per duelist (some Format Library players placed twice)
    seen.add(who);
    picked.push(d);
    if (picked.length === FIELD_SIZE - 1) break;
  }
  cache = picked.map((d, i) => {
    const rank = placeRank(d.event!.place);
    return {
      id: d.id,
      name: d.event!.pilot!,
      deck: snapshot(d),
      meta: classifyDeck(d),
      pedigree: pedigreeOf(d),
      tag: tagOf(d),
      era: eraOf(d),
      placeRank: rank,
      seed: i + 1,
      skill: SKILL_BY_RANK[rank] + ERA_SKILL[eraOf(d)],
    };
  });
  return cache;
}

export const pilotById = (id: string) => invitationalField().find((p) => p.id === id);

// ------------------------------------------------------------------ the real SJC Edison 2010 Top 16

/**
 * The real SJC Edison 2010 single-elimination bracket from the Top 16, as [winner, loser] deck ids per round.
 * Source: https://yugioh.fandom.com/wiki/Shonen_Jump_Championship_Edison_2010 ("Top 16 Pairings"). Konami's coverage
 * confirms Wang over B. Ortiz, Mattern over Bui, Jones over Wang, Lainez over Mattern, both semifinals and the final
 * (https://yugiohblog.konami.com/category/sjc/10-04-75thsjc/). The event cut to a Top 32 after 12 Swiss rounds.
 */
export const SJC_EDISON_2010 = {
  name: 'Shonen Jump Championship Edison',
  city: 'Edison, NJ',
  dates: 'April 24–25, 2010',
  swissRounds: 12,
  topCut: 32,
  attendance: '2,175+',
  rounds: [
    {
      label: 'Top 16',
      matches: [
        ['t-sjc-edison-top4-saberian', 't-sjc-edison-top16-pittao'],
        ['t-sjc-edison-top8-ortiz', 't-sjc-edison-top16-lamartina'],
        ['t-sjc-edison-2nd', 't-sjc-edison-top16-gilmore'],
        ['t-sjc-edison-top8-mattern', 't-sjc-edison-top16-bui'],
        ['t-sjc-edison-top4-brake', 't-sjc-edison-top16-ira-jones'],
        ['t-sjc-edison-top8-winston', 't-sjc-edison-top16-mendoza'],
        ['t-sjc-edison-1st', 't-sjc-edison-top16-garcia'],
        ['t-sjc-edison-top8-wang', 't-sjc-edison-top16-ortiz'],
      ],
    },
    {
      label: 'Quarterfinals',
      matches: [
        ['t-sjc-edison-top4-saberian', 't-sjc-edison-top8-ortiz'],
        ['t-sjc-edison-2nd', 't-sjc-edison-top8-mattern'],
        ['t-sjc-edison-top4-brake', 't-sjc-edison-top8-winston'],
        ['t-sjc-edison-1st', 't-sjc-edison-top8-wang'],
      ],
    },
    {
      label: 'Semifinals',
      matches: [
        ['t-sjc-edison-2nd', 't-sjc-edison-top4-saberian'],
        ['t-sjc-edison-1st', 't-sjc-edison-top4-brake'],
      ],
    },
    { label: 'Final', matches: [['t-sjc-edison-1st', 't-sjc-edison-2nd']] },
  ] as { label: string; matches: [string, string][] }[],
};

/** How far a SJC Edison Top 16 deck went in 2010: 'Champion', 'Finalist', 'Top 4', 'Top 8' or 'Top 16'. */
export function realFinish(deckId: string): string | null {
  const rs = SJC_EDISON_2010.rounds;
  if (rs[3].matches[0][0] === deckId) return 'Champion';
  for (let i = rs.length - 1; i >= 0; i--) {
    if (rs[i].matches.some(([, l]) => l === deckId)) return ['Top 16', 'Top 8', 'Top 4', 'Finalist'][i];
  }
  return null;
}
