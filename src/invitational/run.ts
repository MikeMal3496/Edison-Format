// The Edison Invitational: a 32-duelist single-elimination bracket (best of 3) against real decklists.
//
// Seeds 1-16 are the SJC Edison 2010 Top 16; you and the other 15 real lists are drawn into seeds 17-32 at random,
// so you always open against one of the 2010 Top 16. Only your matches are played; every other table is resolved
// by the Locals rating model (locals/sim.ts). Headless and deterministic from the run seed.
//
// Records (saved across runs): titles, best finish, match record and win streak, and who has knocked you out.
// No unlocks: every run is the full-strength event, with the real duelists on the hard AI.
import { simMatch } from '../locals/sim';
import { hash, shuffleIn, type RngState } from '../locals/rng';
import { classifyDeck } from '../locals/meta';
import type { DeckSnapshot, GameResult, LocalsEntrant, LocalsMatch } from '../locals/types';
import { load, remove, save } from '../events/storage';
import { FIELD_SIZE, invitationalField, type Pilot } from './field';

export const ROUND_LABELS = ['Round of 32', 'Round of 16', 'Quarterfinals', 'Semifinals', 'Final'] as const;
export const ROUND_COUNT = ROUND_LABELS.length;

export const INV_KEYS = {
  active: 'edison.invitational.active.v1',
  progress: 'edison.invitational.progress.v1',
} as const;

export interface InvEntrant extends LocalsEntrant {
  /** Pilot id (= deck id) for the real duelists; 'you' for the player. */
  pilotId: string;
  pedigree: string;
  tag: string;
  /** 1 = SJC Edison 2010 Top 16, 2 = YCS 2010, 3 = Format Library, 0 = you. */
  era: number;
}

export interface CoverageLine {
  kind: 'upset' | 'giant' | 'you' | 'out' | 'champion';
  text: string;
}

export interface InvRun {
  version: 1;
  id: string;
  seed: number;
  rng: number;
  createdAt: number;
  entrants: InvEntrant[];
  /** rounds[i] = the matches of round i, in bracket order. */
  rounds: LocalsMatch[][];
  phase: 'live' | 'done';
  /** Round index you went out in (undefined while alive or after winning it all). */
  outIn?: number;
  /** Rewards earned so far this run (match wins); the finish payout is added at the end. */
  earned: { coins: number; packs: number };
  /** Coverage headlines per finished round. */
  coverage: CoverageLine[][];
  finish?: Finish;
  rewardsGranted?: boolean;
  recorded?: boolean;
}

export interface Finish {
  /** 1 = champion, 2 = finalist, 4, 8, 16, 32. */
  place: number;
  label: string;
  packs: number;
  coins: number;
}

export interface InvProgress {
  version: 1;
  runs: number;
  titles: number;
  /** Best place ever (1 = champion). */
  best: number | null;
  /** Times each pilot knocked you out. */
  nemesis: Record<string, number>;
  matchesWon: number;
  matchesLost: number;
  /** Matches won in a row across runs, and the best ever. */
  streak: number;
  bestStreak: number;
  lastPlayedAt?: number;
}

export const freshProgress = (): InvProgress => ({ version: 1, runs: 0, titles: 0, best: null, nemesis: {}, matchesWon: 0, matchesLost: 0, streak: 0, bestStreak: 0 });

// ------------------------------------------------------------------ storage

export function loadProgress(): InvProgress {
  const p = load<InvProgress | null>(INV_KEYS.progress, null);
  if (!p || p.version !== 1) return freshProgress();
  const f = freshProgress();
  // saves from the first version kept a best finish per Heat (an array)
  const best = Array.isArray(p.best) ? (p.best as (number | null)[]).reduce<number | null>((a, b) => (b != null && (a == null || b < a) ? b : a), null) : (p.best ?? null);
  return { ...f, ...p, best, nemesis: p.nemesis ?? {} };
}
export const saveProgress = (p: InvProgress) => save(INV_KEYS.progress, p);

export function loadActiveRun(): InvRun | null {
  const r = load<InvRun | null>(INV_KEYS.active, null);
  return r && r.version === 1 && Array.isArray(r.rounds) && r.entrants?.length === FIELD_SIZE ? r : null;
}
export const saveRun = (r: InvRun) => save(INV_KEYS.active, r);
export const clearActiveRun = () => remove(INV_KEYS.active);

// ------------------------------------------------------------------ prizes

/** DP for each match you win, times the round number. */
export const WIN_COINS = 40;

/** Finish payout. */
export const FINISH: Record<number, { label: string; packs: number; coins: number }> = {
  1: { label: 'Champion', packs: 10, coins: 600 },
  2: { label: 'Finalist', packs: 6, coins: 350 },
  4: { label: 'Top 4', packs: 4, coins: 200 },
  8: { label: 'Top 8', packs: 2, coins: 120 },
  16: { label: 'Top 16', packs: 1, coins: 80 },
  32: { label: 'Round of 32', packs: 0, coins: 50 },
};

// ------------------------------------------------------------------ the bracket

/** Standard bracket order for n seeds: [1, 32, 16, 17, 8, 25, ...] so seeds 1 and 2 can only meet in the final. */
export function bracketOrder(n: number): number[] {
  let order = [1];
  while (order.length < n) {
    const m = order.length * 2 + 1;
    order = order.flatMap((s) => [s, m - s]);
  }
  return order;
}

export interface HumanSide {
  name: string;
  avatar: string;
  sleeve: string;
  deck: DeckSnapshot;
}

export interface CreateOptions {
  human: HumanSide;
  seed?: number;
  sleeves?: string[];
  now?: number;
}

function pilotEntrant(p: Pilot, seed: number, sleeves: string[]): InvEntrant {
  return {
    id: `s${seed}`,
    pilotId: p.id,
    name: p.name,
    avatar: `persona-${hash(p.id) % 1000000}`,
    sleeve: sleeves.length ? sleeves[hash(p.id) % sleeves.length] : 'classic-red',
    title: p.pedigree,
    deck: p.deck,
    meta: p.meta,
    difficulty: 'hard',
    skill: p.skill,
    human: false,
    seed,
    pedigree: p.pedigree,
    tag: p.tag,
    era: p.era,
  };
}

export function createRun(o: CreateOptions): InvRun {
  const seed = (o.seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0;
  const s: RngState = { rng: seed };
  const field = invitationalField();
  const sleeves = o.sleeves ?? [];
  // seeds 1-16: the SJC Edison Top 16 (fixed); seeds 17-32: you and the other 15 lists, drawn at random
  const top = field.slice(0, 16);
  const rest: (Pilot | null)[] = shuffleIn(s, [...field.slice(16), null]);
  const entrants: InvEntrant[] = [];
  top.forEach((p, i) => entrants.push(pilotEntrant(p, i + 1, sleeves)));
  rest.forEach((p, i) => {
    const sd = 17 + i;
    if (p) entrants.push(pilotEntrant(p, sd, sleeves));
    else
      entrants.push({
        id: 'you',
        pilotId: 'you',
        name: o.human.name || 'You',
        avatar: o.human.avatar,
        sleeve: o.human.sleeve,
        title: 'Open qualifier',
        deck: o.human.deck,
        meta: classifyDeck(o.human.deck),
        difficulty: 'hard',
        skill: 40,
        human: true,
        seed: sd,
        pedigree: 'Open qualifier',
        tag: 'YOU',
        era: 0,
      });
  });
  const bySeed = new Map(entrants.map((e) => [e.seed, e]));
  const order = bracketOrder(FIELD_SIZE);
  const first: LocalsMatch[] = [];
  for (let i = 0; i < order.length; i += 2) {
    const a = bySeed.get(order[i])!;
    const b = bySeed.get(order[i + 1])!;
    first.push(newMatch(0, first.length, a.id, b.id));
  }
  return {
    version: 1,
    id: `inv-${(o.now ?? Date.now()).toString(36)}-${(seed % 46656).toString(36)}`,
    seed,
    rng: s.rng,
    createdAt: o.now ?? Date.now(),
    entrants,
    rounds: [first],
    phase: 'live',
    earned: { coins: 0, packs: 0 },
    coverage: [],
  };
}

function newMatch(round: number, i: number, a: string, b: string): LocalsMatch {
  return { id: `r${round + 1}-${i + 1}`, stage: 'top', round: round + 1, table: i + 1, a, b, games: [], result: null, label: ROUND_LABELS[round] };
}

export const entrantOf = (r: InvRun, id: string | null | undefined) => r.entrants.find((e) => e.id === id);
export const you = (r: InvRun) => r.entrants.find((e) => e.human)!;
export const roundIndex = (r: InvRun) => r.rounds.length - 1;
export const currentRound = (r: InvRun) => r.rounds[r.rounds.length - 1];
export const winnerId = (m: LocalsMatch) => (m.result === 'a' ? m.a : m.result === 'b' ? m.b : null);
export const loserId = (m: LocalsMatch) => (m.result === 'a' ? m.b : m.result === 'b' ? m.a : null);
export const alive = (r: InvRun) => r.phase === 'live' && r.outIn == null;

/** Your match in the current round while it is unplayed (null once played, or after you are out). */
export function pendingMatch(r: InvRun): LocalsMatch | null {
  if (!alive(r)) return null;
  return currentRound(r).find((m) => (m.a === 'you' || m.b === 'you') && !m.result) ?? null;
}

export function opponentIn(r: InvRun, m: LocalsMatch) {
  return entrantOf(r, m.a === 'you' ? m.b : m.a)!;
}

/** Your result, from your side: games with winner 0 = you. */
export function reportYours(r: InvRun, games: GameResult[], youWon: boolean, progress?: InvProgress): RoundReport {
  const m = pendingMatch(r);
  if (!m) throw new Error('No match to report');
  const meA = m.a === 'you';
  m.games = games.map((g) => (meA ? g : { ...g, winner: g.winner == null ? null : ((1 - g.winner) as 0 | 1) }));
  m.result = youWon === meA ? 'a' : 'b';
  return closeRound(r, progress);
}

/** Let the rating model play your match. */
export function autoPlayYours(r: InvRun, progress?: InvProgress): RoundReport {
  const m = pendingMatch(r);
  if (!m) throw new Error('No match to auto-play');
  const s: RngState = { rng: r.rng };
  simMatch(s, m, entrantOf(r, m.a)!, entrantOf(r, m.b)!);
  r.rng = s.rng;
  (m as LocalsMatch & { auto?: boolean }).auto = true;
  return closeRound(r, progress);
}

export interface RoundReport {
  round: number;
  youWon: boolean | null;
  opponent: InvEntrant | null;
  coins: number;
  coverage: CoverageLine[];
}

/**
 * Finish the current round: record your result (rewards, streaks), simulate every other table,
 * write the coverage and pair the next round (or close the event).
 */
function closeRound(r: InvRun, progress?: InvProgress): RoundReport {
  const ri = roundIndex(r);
  const ms = currentRound(r);
  const mine = ms.find((m) => m.a === 'you' || m.b === 'you');
  const s: RngState = { rng: r.rng };
  for (const m of ms) if (!m.result) simMatch(s, m, entrantOf(r, m.a)!, entrantOf(r, m.b)!);
  r.rng = s.rng;
  const report: RoundReport = { round: ri, youWon: null, opponent: null, coins: 0, coverage: [] };
  const p = progress;
  if (mine && alive(r)) {
    const opp = opponentIn(r, mine);
    const won = winnerId(mine) === 'you';
    report.youWon = won;
    report.opponent = opp;
    if (won) {
      report.coins = WIN_COINS * (ri + 1);
      r.earned.coins += report.coins;
      if (p) {
        p.matchesWon++;
        p.streak++;
        p.bestStreak = Math.max(p.bestStreak, p.streak);
      }
    } else {
      r.outIn = ri;
      if (p) {
        p.matchesLost++;
        p.streak = 0;
        p.nemesis[opp.pilotId] = (p.nemesis[opp.pilotId] ?? 0) + 1;
      }
    }
  }
  report.coverage = coverageFor(r, ri);
  r.coverage[ri] = report.coverage;
  if (ri === ROUND_COUNT - 1) {
    r.phase = 'done';
  } else {
    const winners = ms.map((m) => winnerId(m)!);
    const next: LocalsMatch[] = [];
    for (let i = 0; i < winners.length; i += 2) next.push(newMatch(ri + 1, next.length, winners[i], winners[i + 1]));
    r.rounds.push(next);
  }
  if (r.phase === 'done' || !alive(r)) settle(r);
  return report;
}

/** You are out: play the rest of the bracket now (the screen can still reveal it round by round). */
export function playOut(r: InvRun, progress?: InvProgress) {
  let guard = 0;
  while (r.phase === 'live' && guard++ < ROUND_COUNT + 1) closeRound(r, progress);
}

function settle(r: InvRun) {
  const place = r.outIn == null ? (r.phase === 'done' ? 1 : 0) : FIELD_SIZE >> r.outIn;
  if (!place) return;
  const f = FINISH[place];
  r.finish = { place, label: f.label, packs: f.packs, coins: f.coins };
}

/** Headlines for a finished round: your result, giant kills and the biggest upsets. */
export function coverageFor(r: InvRun, ri: number): CoverageLine[] {
  const out: CoverageLine[] = [];
  const ms = r.rounds[ri] ?? [];
  const tag = (e: InvEntrant) => (e.human ? 'You' : `#${e.seed} ${e.name}`);
  for (const m of ms) {
    if (!m.result) continue;
    const w = entrantOf(r, winnerId(m))!;
    const l = entrantOf(r, loserId(m))!;
    const score = `${m.games.filter((g) => g.winner === (m.result === 'a' ? 0 : 1)).length}-${m.games.filter((g) => g.winner === (m.result === 'a' ? 1 : 0)).length}`;
    if (w.human) out.push({ kind: 'you', text: `You knock out #${l.seed} ${l.name} ${score}.` });
    else if (l.human) out.push({ kind: 'out', text: `#${w.seed} ${w.name} ends your run ${score} with ${w.deck.archetype}.` });
    else if (l.seed <= 4 && w.seed > l.seed) out.push({ kind: 'giant', text: `Top seed falls: ${tag(w)} eliminates #${l.seed} ${l.name} ${score}.` });
    else if (w.seed - l.seed >= 8) out.push({ kind: 'upset', text: `Upset: ${tag(w)} (${w.deck.archetype}) beats #${l.seed} ${l.name} ${score}.` });
  }
  if (ri === ROUND_COUNT - 1 && ms[0]?.result) {
    const c = entrantOf(r, winnerId(ms[0]))!;
    out.unshift({ kind: 'champion', text: c.human ? 'You are the Edison Invitational Champion!' : `${c.name} wins the Edison Invitational with ${c.deck.archetype}.` });
  }
  const rank = { champion: 0, you: 1, out: 1, giant: 2, upset: 3 } as const;
  return out.sort((a, b) => rank[a.kind] - rank[b.kind]).slice(0, 4);
}

export const championOf = (r: InvRun) => (r.phase === 'done' ? entrantOf(r, winnerId(r.rounds[ROUND_COUNT - 1][0])) ?? null : null);

/** How far each entrant got: index of the round they lost in, ROUND_COUNT for the champion. */
export function reached(r: InvRun, id: string): number {
  for (let i = 0; i < r.rounds.length; i++) {
    const m = r.rounds[i].find((x) => x.a === id || x.b === id);
    if (!m) return i - 1;
    if (m.result && loserId(m) === id) return i;
    if (!m.result) return i;
  }
  return ROUND_COUNT;
}
export const reachedLabel = (n: number) => (n >= ROUND_COUNT ? 'Champion' : ['Round of 32', 'Top 16', 'Top 8', 'Top 4', 'Finalist'][Math.max(0, n)]);

/** Close out a finished run once: grant the rewards and update the records. Safe to call again. */
export function finalizeRun(r: InvRun, p: InvProgress, grant: (g: { packs?: number; coins?: number; reason: string }) => void) {
  if (!r.finish) settle(r);
  if (!r.finish) return;
  if (!r.recorded) {
    r.recorded = true;
    p.runs++;
    p.lastPlayedAt = Date.now();
    if (p.best == null || r.finish.place < p.best) p.best = r.finish.place;
    if (r.finish.place === 1) p.titles++;
  }
  if (!r.rewardsGranted) {
    r.rewardsGranted = true;
    const coins = r.earned.coins + r.finish.coins;
    const reason = `Edison Invitational · ${r.finish.label}`;
    if (coins || r.finish.packs) grant({ coins: coins || undefined, packs: r.finish.packs || undefined, reason });
  }
}

/** Totals paid for this run (match wins + finish). */
export const runTotals = (r: InvRun) => ({ coins: r.earned.coins + (r.finish?.coins ?? 0), packs: r.finish?.packs ?? 0 });

/** Simulate a whole run for tests (you are auto-played every round). */
export function simulateRun(o: CreateOptions, p: InvProgress = freshProgress()): InvRun {
  const r = createRun(o);
  while (pendingMatch(r)) autoPlayYours(r, p);
  playOut(r, p);
  return r;
}

