// Shapes of a Swiss event (Friends Locals, src/net/tournament.ts): players, matches, games and standings.

export interface GameResult {
  /** 0 = player A of the match, 1 = player B, null = draw. */
  winner: 0 | 1 | null;
  turns: number;
  reason: string;
  how: 'human' | 'fast' | 'full' | 'fallback';
}

export interface SwissEntrant {
  id: string;
  /** Seed position (random tiebreak of last resort). */
  seed: number;
  /** Swiss round after which the player dropped (undefined = still in). */
  dropped?: number;
}

export interface SwissMatch {
  id: string;
  stage: 'swiss' | 'top';
  /** Swiss round number (1-based) or top-cut round index (1-based). */
  round: number;
  table: number;
  a: string;
  /** null = bye. */
  b: string | null;
  games: GameResult[];
  result: 'a' | 'b' | 'draw' | null;
  /** Human-readable label, e.g. "Quarterfinal". */
  label: string;
  /** Intentional draw (both players agreed to draw before playing). */
  intentional?: boolean;
  /** Time was called with the match unfinished. */
  time?: boolean;
}

/** What the pairing and standings code needs to know about an event. */
export interface SwissEvent {
  entrants: SwissEntrant[];
  rounds: SwissMatch[][];
  top: SwissMatch[][];
  topCut: 4 | 8;
}

export interface SwissStanding {
  id: string;
  rank: number;
  /** Match points: 3 per win (byes included), 1 per draw. */
  mp: number;
  w: number;
  l: number;
  d: number;
  byes: number;
  /** Games won/lost across played matches (byes and intentional draws add none). */
  gw: number;
  gl: number;
  /** Match win %: points / (3 × rounds played). */
  mwp: number;
  /** Opponents' match win % (Konami tiebreaker 1). */
  omw: number;
  /** Opponents' opponents' match win % (Konami tiebreaker 2). */
  oomw: number;
  opponents: string[];
  dropped: boolean;
}
