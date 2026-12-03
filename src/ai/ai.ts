// Heuristic AI opponent.
import type { CardInstance, EffectDef } from '../engine/card';
import type {
  Action,
  Activation,
  ConfirmRequest,
  OptionRequest,
  PlayerController,
  ResponseRequest,
  SelectRequest,
} from '../engine/controller';
import { Ctx } from '../engine/ctx';
import type { Game } from '../engine/game';
import { Rng } from '../engine/rng';
import type { BattlePos, PlayerId } from '../engine/types';
import { cardValue, pendingHits } from '../cards/helpers';

export type Difficulty = 'easy' | 'normal' | 'hard';

/**
 * How a duelist at each level plays, modelled on real players rather than on random noise. A beginner does not pick
 * plays at random: they make the same few mistakes again and again (they forget a "you can" trigger, miss a response
 * window, fire a Trap at the first monster that shows up, forget which monster they saw before it was Set, and swing
 * with their best monster first into a full backrow). A strong player does the opposite: they remember every card
 * the opponent revealed, and attack with their least valuable monster first to draw out Mirror Force, Sakuretsu Armor
 * or Dimensional Prison before the important monster attacks.
 */
export interface SkillProfile {
  /** Scoring wobble (scaled by the size of the score): small slips in judgement, not random plays. */
  noise: number;
  /** Chance to miss a response window (does not notice the moment to chain). */
  missResponse: number;
  /** Chance to forget an optional "you can" trigger it would have used. */
  forgetTrigger: number;
  /** Remembers monsters it saw face up before they were Set, and cards the opponent added to the hand openly. */
  memory: boolean;
  /** Into Set Spells/Traps, attacks with its least valuable monster first (bait the Trap). */
  baitAttacks: boolean;
  /** Is a little less eager to attack into Set Spells/Traps. */
  respectsBackrow: boolean;
  /** Chance to fire a removal Trap at the first legal moment even when a patient player would wait for a better one. */
  trapHappy: number;
  /** Lowest score at which it chains a response. */
  responseThreshold: number;
  /**
   * Plays around a wipe: when it is already ahead on board and the opponent has Set Spells/Traps (Torrential Tribute,
   * Mirror Force...), it keeps the next monster in hand instead of adding it to the field.
   */
  holdBack: boolean;
  /** Play style, -1 (control: sets, waits, holds back) to +1 (aggressive: attacks, summons, ignores the backrow). */
  aggression: number;
  /** Chance per turn to Set a Normal Spell it cannot use yet, so its backrow looks bigger (still usable later). */
  bluff: number;
}

export const PROFILES: Record<Difficulty, SkillProfile> = {
  easy: { noise: 2, missResponse: 0.3, forgetTrigger: 0.15, memory: false, baitAttacks: false, respectsBackrow: false, trapHappy: 0.5, responseThreshold: 30, holdBack: false, aggression: 0, bluff: 0 },
  normal: { noise: 1, missResponse: 0.05, forgetTrigger: 0.03, memory: true, baitAttacks: true, respectsBackrow: true, trapHappy: 0, responseThreshold: 30, holdBack: true, aggression: 0, bluff: 0 },
  hard: { noise: 0.3, missResponse: 0, forgetTrigger: 0, memory: true, baitAttacks: true, respectsBackrow: true, trapHappy: 0, responseThreshold: 28, holdBack: true, aggression: 0, bluff: 0 },
};

/**
 * How a person likes to play, on top of how well they play (the Locals regulars each have one, see
 * src/locals/regulars.ts):
 *   - aggressive: summons and attacks every turn, Attack Position, swings into Set cards, never holds a monster back;
 *   - control: sets monsters, waits behind its Traps, holds back as soon as the opponent has a Set card;
 *   - bluffer: Sets Normal Spells it cannot use yet so its backrow looks live (balanced otherwise).
 */
export type PlayStyle = 'balanced' | 'aggressive' | 'control' | 'bluffer';
export const STYLES: Record<PlayStyle, Partial<SkillProfile>> = {
  balanced: {},
  aggressive: { aggression: 1, holdBack: false, respectsBackrow: false },
  control: { aggression: -1 },
  bluffer: { bluff: 0.6 },
};
export const STYLE_LABEL: Record<PlayStyle, string> = { balanced: 'Balanced', aggressive: 'Aggressive', control: 'Control', bluffer: 'Bluffer' };

export function profileFor(difficulty: Difficulty, style: PlayStyle = 'balanced'): SkillProfile {
  return { ...PROFILES[difficulty], ...STYLES[style] };
}

/**
 * Test hook: card AI hints that throw are skipped silently in play (the AI just scores them 0);
 * the fuzz sets this to report them as card-script bugs.
 */
export const aiDebug: { onHintError?: (card: string, e: unknown) => void } = {};

const HARMFUL = new Set(['destroy', 'banish', 'bounce', 'control', 'negate', 'toDeck', 'position']);
const COSTLY = new Set(['discard', 'tribute', 'cost', 'material', 'toGrave']);
/** Effect categories that remove, flip or take an opponent's card (see pendingHits). */
const HIT_CATS = new Set(['destroy', 'banish', 'toDeck', 'toHand', 'position', 'control', 'negateAttack']);

export class AIController implements PlayerController {
  readonly isHuman = false;
  private rng: Rng;
  private usage = new Map<string, number>();
  private usageTurn = -1;
  private attackPlan = new Map<number, CardInstance | null>();
  /** Opponent's cards the AI has seen (uid -> moveId when seen): monsters face up before they were Set, and cards added
   *  to the hand openly (searched, or taken from the GY). The memory lasts until the card moves. */
  private seen = new Map<number, number>();
  /** Set when the last chooseResponse call missed the window (the look-ahead AI keeps the miss). */
  protected missedLast = false;
  profile: SkillProfile;
  /** Turn a bluff Set was decided for (one roll per turn). */
  private bluffTurn = -1;
  private bluffing = false;

  /** Remember what the opponent showed: face-up monsters (until they move) and revealed cards in their hand. */
  protected observe(game: Game, p: PlayerId) {
    if (!this.profile.memory) return;
    const o = game.opp(p);
    for (const m of game.monsters(o)) if (m.faceUp) this.seen.set(m.uid, m.moveId);
    for (const c of game.players[o].hand) if (c.revealedUntil >= game.turn) this.seen.set(c.uid, c.moveId);
  }
  /** Does the AI know what this hidden card is (it saw it, and the card has not moved since)? */
  knows(c: CardInstance) {
    return this.profile.memory && this.seen.get(c.uid) === c.moveId;
  }

  constructor(
    public difficulty: Difficulty = 'normal',
    seed = Math.floor(Math.random() * 1e9),
    public style: PlayStyle = 'balanced',
  ) {
    this.rng = new Rng(seed);
    this.profile = profileFor(difficulty, style);
  }

  // ------------------------------------------------------------ helpers
  private ctxFor(game: Game, p: PlayerId, act: Activation) {
    const ctx = new Ctx(game, act.card, act.effect, p);
    ctx.effectIndex = act.effectIndex;
    ctx.event = act.event;
    return ctx;
  }

  protected bump(game: Game, key: string) {
    if (this.usageTurn !== game.turn) {
      this.usage.clear();
      this.usageTurn = game.turn;
    }
    const n = (this.usage.get(key) ?? 0) + 1;
    this.usage.set(key, n);
    return n;
  }
  protected used(game: Game, key: string) {
    if (this.usageTurn !== game.turn) return 0;
    return this.usage.get(key) ?? 0;
  }

  private noise(amount: number) {
    return (this.rng.next() - 0.5) * amount * this.profile.noise;
  }

  private bestOppAtk(game: Game, p: PlayerId) {
    return Math.max(0, ...game.faceUpMonsters(game.opp(p)).map((m) => (m.pos === 'atk' ? game.getAtk(m) : 0)));
  }

  /** Default activation score when the card has no AI hint. */
  private defaultEffectScore(game: Game, p: PlayerId, act: Activation, ctx: Ctx, window: string): number {
    const ef = act.effect;
    const cats = ef.categories ?? [];
    const opp = game.opp(p);
    if (window === 'main') {
      if (act.card.isTrap) {
        // traps with no event requirement: use them in main phase only if they do something proactive
        if (ef.event) return 0;
        if (cats.includes('specialSummon') || cats.includes('draw') || cats.includes('search')) return 35;
        if (cats.includes('destroy') && game.fieldCards(opp).length) return 30;
        return 0;
      }
      if (cats.includes('draw') || cats.includes('search')) return 55;
      if (cats.includes('specialSummon')) return 50;
      if (cats.includes('destroy') || cats.includes('banish') || cats.includes('toHand') || cats.includes('control')) {
        return game.fieldCards(opp).length ? 45 : 0;
      }
      if (cats.includes('damage')) return 30;
      if (cats.includes('atkChange')) return 0;
      if (cats.includes('lockdown') || cats.includes('protect')) return 15;
      return act.card.isMonster ? 25 : 20;
    }
    // reactive windows
    const top = game.chain[game.chain.length - 1];
    if (window === 'chain' && top && top.player === opp) {
      if (cats.includes('negate')) {
        const tc = top.effect.categories ?? [];
        if (tc.some((c) => ['destroyMulti', 'control', 'specialSummon', 'search', 'draw'].includes(c))) return 55;
        if (top.ctx.targets.some((t) => t.controller === p)) return 55;
        return 0;
      }
    }
    if (ef.event && window !== 'chain') {
      // event-based traps (respond to summon/attack)
      if (cats.includes('destroy') || cats.includes('banish') || cats.includes('negateAttack')) return 45;
      if (cats.includes('damage')) return 40;
      return 30;
    }
    return 0;
  }

  private effectScore(game: Game, p: PlayerId, act: Activation, window: string): number {
    const ctx = this.ctxFor(game, p, act);
    let s: number;
    try {
      s = act.effect.ai?.score ? act.effect.ai.score(ctx) : this.defaultEffectScore(game, p, act, ctx, window);
    } catch (e) {
      aiDebug.onHintError?.(act.card.name, e);
      s = 0;
    }
    // Don't stack a second copy of the same kind of protection on one chain.
    const cats = act.effect.categories ?? [];
    if (cats.includes('negateAttack') && (game.battle?.negated || game.chain.some((l) => l.player === p && (l.effect.categories ?? []).includes('negateAttack')))) {
      return -1;
    }
    if (cats.includes('negate') && game.chain.some((l) => l.player === p && l.index === game.chain.length && (l.effect.categories ?? []).includes('negate'))) {
      return -1;
    }
    if (s > 0 && this.pointless(game, p, act)) return -1;
    // Save a card that is about to be destroyed / removed by chaining it.
    const top = game.chain[game.chain.length - 1];
    if (top && top.player !== p && act.card.onField && !act.card.faceUp && top.ctx.targets.includes(act.card)) {
      if (s >= 0) s = Math.max(s, 45);
    }
    if (s > 0) s += this.noise(10);
    return s;
  }

  /** An activation that would do nothing useful whatever the card's own hint says. */
  private pointless(game: Game, p: PlayerId, act: Activation): boolean {
    // A pure search while adding from the Deck is blocked (our own Thunder King Rai-Oh): it resolves with no effect.
    const cats = act.effect.categories ?? [];
    if (cats.includes('search') && cats.every((c) => c === 'search' || c === 'toHand') && game.queryPlayer(p, 'cannotAddFromDeck')) return true;
    // Don't answer a card our own chain already answers: a second Bottomless Trap Hole on the same summon, or Book of
    // Moon / Enemy Controller on an attacker our Dimensional Prison already banishes.
    return this.redundantAnswer(game, p, act);
  }

  /** Would this activation only hit an opponent's card that our own pending chain links already remove? */
  private redundantAnswer(game: Game, p: PlayerId, act: Activation): boolean {
    const cats = act.effect.categories ?? [];
    if (!cats.some((c) => HIT_CATS.has(c) || c === 'destroyMulti')) return false;
    const hits = pendingHits(game, p);
    if (!hits.size) return false;
    const ev = act.event?.card as CardInstance | undefined;
    if (cats.includes('destroyMulti')) {
      // Mirror Force / Torrential Tribute after our Dimensional Prison / Bottomless Trap Hole took the only monster
      const theirs = game.monsters(game.opp(p));
      return !!ev && ev.isMonster && theirs.length > 0 && theirs.every((m) => hits.has(m));
    }
    if (ev && ev.controller !== p && hits.has(ev)) return true;
    // attack stoppers during the opponent's attack
    const b = game.battle;
    if (b && !b.inDamageStep && b.attacker.controller !== p && hits.has(b.attacker) && cats.some((c) => c === 'position' || c === 'control' || c === 'negateAttack')) return true;
    return false;
  }

  // ------------------------------------------------------------ main
  async chooseAction(game: Game, p: PlayerId, actions: Action[]): Promise<Action> {
    this.observe(game, p);
    let best: Action | null = null;
    let bestScore = -Infinity;
    for (const a of actions) {
      const key = this.actionKey(a);
      const n = this.used(game, key);
      let s = this.scoreAction(game, p, a);
      if (n >= 3) s -= 100;
      if (s > bestScore) {
        bestScore = s;
        best = a;
      }
    }
    if (!best) best = actions[actions.length - 1];
    this.bump(game, this.actionKey(best));
    return best;
  }

  protected actionKey(a: Action) {
    switch (a.type) {
      case 'activate':
      case 'proc':
        return `${a.type}:${a.card.uid}:${a.act.effectIndex}`;
      case 'phase':
        return `phase:${a.to}`;
      case 'surrender':
        return 'surrender';
      default:
        return `${a.type}:${a.card.uid}`;
    }
  }

  protected scoreAction(game: Game, p: PlayerId, a: Action): number {
    const opp = game.opp(p);
    switch (a.type) {
      case 'phase': {
        if (a.to === 'battle') {
          return this.hasGoodAttack(game, p) ? 8 : -1;
        }
        // count lethal before giving up the Battle Phase
        if (a.to !== 'main2' && a.to !== 'end') return 1;
        if (game.phase === 'battle' && this.lethalOnBoard(game, p)) return -1;
        if (a.to === 'main2') return 2;
        return 1;
      }
      case 'surrender':
        return -1000;
      case 'activate': {
        if (game.phase === 'battle' && !a.act.effect.ai?.score) {
          // In battle phase only use effects that have explicit AI.
          return -5;
        }
        const s = this.effectScore(game, p, a.act, 'main');
        return s > 0 ? s : -5;
      }
      case 'proc': {
        const c = a.card;
        if (this.specialSummonNegated(game, p, c)) return -1;
        const ctx = this.ctxFor(game, p, a.act);
        if (a.act.effect.ai?.score) return a.act.effect.ai.score(ctx);
        return 70 + (c.data.atk ?? 0) / 100;
      }
      case 'synchro':
        return this.scoreSynchro(game, p, a.card);
      case 'summon':
        return this.scoreSummon(game, p, a.card, false);
      case 'set':
        return this.scoreSummon(game, p, a.card, true);
      case 'flip': {
        const c = a.card;
        const atk = c.data.atk ?? 0;
        if (c.hasType('flip')) return 40;
        return atk > this.bestOppAtk(game, p) && game.phase === 'main1' ? 30 : -1;
      }
      case 'position': {
        const c = a.card;
        const atk = game.getAtk(c);
        const def = game.getDef(c);
        const oppBest = this.bestOppAtk(game, p);
        if (c.pos === 'def') {
          // counting lethal: with this monster swinging too, the attacks on board finish the duel
          if (game.phase === 'main1' && game.turn > 1 && this.lethalOnBoard(game, p, c)) return 90;
          // switch to attack if it can attack well in main1 (an aggressive player does it a little more readily)
          if (game.phase === 'main1' && atk > oppBest - this.profile.aggression * 200 && atk >= def - 300) return 18;
          return -1;
        }
        if (game.phase === 'main2' && atk < oppBest) return def > atk ? 14 : 10;
        if (game.phase === 'main2' && atk < 1400 && game.monsters(game.opp(p)).length && def >= atk) return 8;
        return -1;
      }
      case 'setST':
        return this.scoreSetST(game, p, a.card);
      case 'attack': {
        const plan = this.planAttack(game, p, a.card);
        if (!plan) return -1;
        this.attackPlan.set(a.card.uid, plan.target);
        return this.baitOrder(game, p, a.card, plan.score);
      }
    }
    void opp;
    return 0;
  }

  /**
   * Attack order into a Set backrow: a real player swings first with the monster they can most afford to lose, so a
   * Mirror Force / Sakuretsu Armor / Dimensional Prison hits that one and the important monster attacks after. The
   * score stays well above passing (main2 = 2), so this only reorders the attacks.
   */
  protected baitOrder(game: Game, p: PlayerId, attacker: CardInstance, score: number): number {
    if (!this.profile.baitAttacks) return score;
    const o = game.opp(p);
    if (!game.spellTraps(o).some((c) => !c.faceUp)) return score;
    const others = game.monsters(p).filter((m) => m !== attacker && game.canAttack(m));
    if (!others.length) return score;
    return 20 + score * 0.25 + (5000 - Math.min(5000, cardValue(game, attacker))) / 100;
  }

  private scoreSetST(game: Game, p: PlayerId, c: CardInstance): number {
    const free = game.freeSZones(p);
    if (c.isTrap) return free > 1 ? 22 : 12;
    if (c.data.stype === 'quickplay') {
      const ef = c.data.effects?.[0];
      // set quick-plays that are useful on the opponent's turn
      if (ef && (ef.categories ?? []).some((x) => ['position', 'destroy', 'protect', 'negate'].includes(x))) return free > 1 ? 14 : 6;
      return -1;
    }
    if (c.data.stype === 'field') return game.players[p].fzone ? -1 : 5;
    // a bluff: Set a Normal Spell it cannot use yet in Main Phase 2, so the backrow looks live (it can still be
    // activated from the field on a later turn)
    if (c.data.stype === 'normal' && game.phase === 'main2' && free > 1 && this.wantsBluff(game, p)) return 6;
    return -1;
  }

  /** One decision per turn: does this player Set a bluff (only with fewer than 2 Set cards of its own)? */
  private wantsBluff(game: Game, p: PlayerId): boolean {
    if (this.profile.bluff <= 0) return false;
    if (game.spellTraps(p).filter((x) => !x.faceUp).length >= 2) return false;
    if (this.bluffTurn !== game.turn) {
      this.bluffTurn = game.turn;
      this.bluffing = this.rng.next() < this.profile.bluff;
    }
    return this.bluffing;
  }

  /**
   * The opponent has no monsters and the attacks we have on board (plus `extra`, a Defense Position monster we would
   * switch) deal at least their Life Points.
   */
  protected lethalOnBoard(game: Game, p: PlayerId, extra?: CardInstance): boolean {
    const o = game.opp(p);
    if (game.monsters(o).length) return false;
    let dmg = 0;
    for (const m of game.monsters(p)) {
      if (m === extra) {
        if (m.faceUp && !game.queryCard(m, 'cannotAttack') && m.attacksThisTurn === 0) dmg += game.getAtk(m);
      } else if (game.canAttack(m)) dmg += game.getAtk(m);
    }
    return dmg > 0 && dmg >= game.players[o].lp;
  }

  /**
   * Playing around a wipe: we already have 2+ monsters and the stronger board, and the opponent has Set cards (2+, or
   * 1 for a control player). Another monster only adds to what one Torrential Tribute / Mirror Force takes.
   */
  protected shouldHoldBack(game: Game, p: PlayerId): boolean {
    if (!this.profile.holdBack) return false;
    const o = game.opp(p);
    const mine = game.monsters(p);
    if (mine.length < 2) return false;
    const sets = game.spellTraps(o).filter((c) => !c.faceUp).length;
    if (sets < (this.profile.aggression < 0 ? 1 : 2)) return false;
    const myBest = Math.max(0, ...game.faceUpMonsters(p).map((m) => game.getAtk(m)));
    const theirBest = Math.max(0, ...game.faceUpMonsters(o).map((m) => game.getAtk(m)));
    if (theirBest >= myBest) return false;
    // going for game: never hold back
    const dmg = game.monsters(p).filter((m) => game.canAttack(m)).reduce((a, m) => a + game.getAtk(m), 0);
    return dmg < game.players[o].lp;
  }

  private monsterScoreOnField(game: Game, c: CardInstance) {
    return (c.data.atk ?? 0) + (c.data.aiValue ?? 0) + (c.hasType('effect') ? 200 : 0);
  }

  private scoreSummon(game: Game, p: PlayerId, c: CardInstance, set: boolean): number {
    const atk = c.data.atk ?? 0;
    const def = c.data.def ?? 0;
    const oppBest = this.bestOppAtk(game, p);
    const need = game.tributesNeeded(c);
    let tribLoss = 0;
    if (need > 0) {
      const trib = game
        .tributeCandidates(p, c)
        .map((m) => cardValue(game, m))
        .sort((x, y) => x - y)
        .slice(0, need);
      tribLoss = trib.reduce((x, y) => x + y, 0);
      const gain = this.monsterScoreOnField(game, c) - tribLoss;
      if (gain < 400) return -1;
    }
    const hasSummonTrigger = (c.data.effects ?? []).some((e) => {
      if (e.kind !== 'trigger') return false;
      const evs = ([] as string[]).concat(e.event ?? []);
      if (evs.includes('normalSummoned') || (need > 0 && evs.includes('tributeSummoned'))) return true;
      if (!evs.includes('summoned')) return false;
      // Generic "summoned" triggers: probe the filter with a hypothetical Normal Summon.
      if (!e.eventFilter) return true;
      try {
        const ctx = new Ctx(game, c, e, p);
        return !!e.eventFilter(ctx, { type: 'summoned', card: c, player: p, method: need ? 'tribute' : 'normal', seq: 0, batch: 0 } as any);
      } catch {
        return false;
      }
    });
    const isFlip = c.hasType('flip');
    const ai = c.data.aiValue ?? 0;
    const enablesSynchro = need === 0 && this.enablesSynchro(game, p, c);
    if (enablesSynchro) return set ? -1 : 62 + ai / 100;
    // Card hint (EffectDef.ai.summon): a reason to Normal Summon this face-up instead of Setting it.
    let summonBonus = 0;
    for (const e of c.data.effects ?? []) {
      if (!e.ai?.summon) continue;
      try {
        summonBonus += e.ai.summon(new Ctx(game, c, e, p));
      } catch (err) {
        aiDebug.onHintError?.(c.name, err);
      }
    }
    // A negative hint vetoes the face-up Normal Summon (e.g. a mandatory "on summon" effect that would hit our own cards).
    if (summonBonus < 0 && !set) return -1;
    if (summonBonus > 0) return set ? 5 : 35 + summonBonus + ai / 100 - tribLoss / 200;
    // ahead on board into a Set backrow: keep the monster in hand (a Flip monster or a summon trigger still has value)
    if (!isFlip && !hasSummonTrigger && this.shouldHoldBack(game, p)) return 0; // 0: below passing, the look-ahead may still try it
    const style = this.profile.aggression;
    if (set) {
      // a control player Sets more readily, an aggressive one would rather summon
      if (style !== 0 && !isFlip && !hasSummonTrigger) return this.setScoreBase(atk, def, oppBest) - style * 10;
      if (isFlip) return 45 + ai / 100;
      if (hasSummonTrigger) return 5;
      if (atk < oppBest && def >= 1200) return 38 + def / 200;
      if (atk < oppBest) return 32 + ai / 200; // hide a weak monster instead of feeding it to an attack
      if (atk < 1200 && def >= atk) return 30;
      return 8;
    }
    if (isFlip) return 5;
    let s = 35 + atk / 100 + ai / 100 + (hasSummonTrigger ? 15 : 0) - tribLoss / 200;
    // A monster that stops adding cards from the Deck (Thunder King Rai-Oh) comes after our own searches this turn.
    const locksSearch = (c.data.effects ?? []).some((e) => e.kind === 'continuous' && (e.mods ?? []).some((m) => m.q === 'cannotAddFromDeck'));
    if (locksSearch && game.players[p].hand.some((h) => h !== c && (h.data.effects ?? []).some((e) => e.kind === 'activate' && (e.categories ?? []).includes('search')))) s -= 30;
    // an aggressive player summons face-up to swing; a weaker monster face-up in Main Phase 1 only feeds an attack
    if (style > 0 && atk >= 1000) s += style * 8;
    else if (atk < oppBest && !hasSummonTrigger && game.phase === 'main1') s -= 15;
    else if (style < 0 && !hasSummonTrigger) s -= 8;
    // keep the tuner for a synchro if there is a non-tuner on board
    return s;
  }

  /** The Set score of a monster without a Flip effect or a summon trigger (same as the balanced rules above). */
  private setScoreBase(atk: number, def: number, oppBest: number) {
    if (atk < oppBest && def >= 1200) return 38 + def / 200;
    if (atk < oppBest) return 32;
    if (atk < 1200 && def >= atk) return 30;
    return 8;
  }

  /** Would Normal Summoning `c` give us a Synchro Summon with what's on the field? */
  private enablesSynchro(game: Game, p: PlayerId, c: CardInstance): boolean {
    if (game.queryPlayer(p, 'cannotSpecialSummon')) return false;
    const field = game.faceUpMonsters(p).filter((m) => !game.queryCard(m, 'cannotBeSynchroMaterial'));
    if (!field.length) return false;
    const lv = (m: CardInstance) => (m === c ? c.data.level ?? 0 : game.getLevel(m));
    const mons = [...field, c];
    for (const syn of game.players[p].extra) {
      const req = syn.data.synchro;
      if (!req || !syn.hasType('synchro')) continue;
      const target = syn.data.level ?? 0;
      for (const t of mons) {
        if (!t.isTuner || (req.tuner && !req.tuner(t))) continue;
        const nonT = mons.filter((m) => m !== t && !m.isTuner && (!req.nonTuner || req.nonTuner(m)));
        const n = nonT.length;
        for (let mask = 1; mask < 1 << n; mask++) {
          const sel = nonT.filter((_, i) => mask & (1 << i));
          const combo = [t, ...sel];
          if (!combo.includes(c)) continue;
          if (sel.length < (req.minNonTuners ?? 1) || sel.length > (req.maxNonTuners ?? 99)) continue;
          if (combo.reduce((a, m) => a + lv(m), 0) !== target) continue;
          if (combo.some((m) => m.data.synchroMaterialCheck && !m.data.synchroMaterialCheck(syn, combo, m))) continue;
          const val = (syn.data.atk ?? 0) + (syn.data.aiValue ?? 0);
          if (val >= 2300) return true;
        }
      }
    }
    return false;
  }

  /**
   * The opponent controls a face-up monster that negates a single Special Summon (Thunder King Rai-Oh) and would use it
   * on this one: summoning into it throws away the monster (and its materials / cost) for their 1 card.
   */
  private specialSummonNegated(game: Game, p: PlayerId, c: CardInstance): boolean {
    const v = (c.data.atk ?? 0) + (c.data.aiValue ?? 0) + (c.isExtra ? 600 : 0);
    if (v < 2000) return false;
    return game.faceUpMonsters(game.opp(p)).some(
      (m) => !game.isNegated(m) && (m.data.effects ?? []).some((e) => e.kind === 'quick' && e.negateSummon),
    );
  }

  private scoreSynchro(game: Game, p: PlayerId, syn: CardInstance): number {
    if (this.specialSummonNegated(game, p, syn)) return -1;
    const combos = game.synchroCombos(p, syn);
    if (!combos.length) return -1;
    const matValue = Math.min(...combos.map((cb) => cb.reduce((a, m) => a + cardValue(game, m) * (m.isToken ? 0.3 : 1), 0)));
    const val = (syn.data.atk ?? 0) + (syn.data.aiValue ?? 0) + 800;
    const gain = val - matValue;
    if (gain < 0) return -1;
    return 55 + gain / 100 + this.noise(5);
  }

  private hasGoodAttack(game: Game, p: PlayerId) {
    if (game.turn <= 1) return false;
    for (const c of game.monsters(p)) {
      if (!game.canAttack(c)) continue;
      if (this.planAttack(game, p, c)) return true;
    }
    return false;
  }

  /** Decide the best target for an attacker. */
  private planAttack(game: Game, p: PlayerId, attacker: CardInstance): { target: CardInstance | null; score: number } | null {
    if (!game.canAttack(attacker)) return null;
    const { targets, direct } = game.attackTargets(attacker);
    const atk = game.getAtk(attacker);
    const opp = game.opp(p);
    let best: { target: CardInstance | null; score: number } | null = null;
    const consider = (target: CardInstance | null, score: number) => {
      if (!best || score > best.score) best = { target, score };
    };
    if (direct) consider(null, 60 + atk / 100 + (game.players[opp].lp <= atk ? 500 : 0));
    // Monsters with an end-of-Battle-Phase effect (Gladiator Beast tag-outs) want to attack
    // even without winning, as long as they survive the battle.
    // Only an optional trigger that would activate now (a Gladiator Beast tag-out with a Gladiator Beast left in the Deck;
    // Stealthroid only with another "roid"), not a mandatory one like Interplanetary Invader "A"'s.
    const tagOut = (attacker.data.effects ?? []).some((e) => {
      if (e.kind !== 'trigger' || e.mandatory || !([] as string[]).concat(e.event ?? []).includes('battleEnd')) return false;
      try {
        const ctx = new Ctx(game, attacker, e, p);
        return e.condition?.(ctx) !== false && e.canActivate?.(ctx) !== false && (e.ai?.score ? e.ai.score(ctx) > 0 : true);
      } catch {
        return false;
      }
    });
    const lp = game.players[p].lp;
    for (const t of targets) {
      if (tagOut) {
        // bouncing off a Defense Position monster costs LP: only a small amount
        const bounce = t.faceUp && t.pos === 'def' ? Math.max(0, game.getDef(t) - atk) : 0;
        const survives = t.faceUp
          ? (t.pos === 'def' && bounce <= 800 && bounce < lp / 4) || (t.pos === 'atk' && game.getAtk(t) < atk) || game.queryCard(attacker, 'indestructibleBattle')
          : atk >= 1600;
        if (survives) consider(t, 26 + (t.faceUp && t.pos === 'def' ? -Math.max(0, game.getDef(t) - atk) / 200 : 0));
      }
      if (!t.faceUp && this.knows(t)) {
        // We saw this monster before it was flipped face-down.
        const td = game.getDef(t);
        if (atk > td) consider(t, 45 + cardValue(game, t) / 100);
        continue;
      }
      if (!t.faceUp) {
        // an aggressive player swings into a face-down monster with less
        const guess = 1500 - Math.max(0, this.profile.aggression) * 200;
        if (atk >= 1900 || (atk > guess && this.difficulty !== 'easy')) consider(t, 30 + atk / 200);
        else if (this.difficulty === 'easy' && atk >= 1500) consider(t, 20);
        continue;
      }
      const v = cardValue(game, t);
      if (game.queryCard(t, 'indestructibleBattle')) {
        if (t.pos === 'atk' && atk > game.getAtk(t)) consider(t, 20 + (atk - game.getAtk(t)) / 100);
        continue;
      }
      if (t.pos === 'atk') {
        const ta = game.getAtk(t);
        if (atk > ta) consider(t, 50 + v / 100);
        else if (atk === ta && cardValue(game, attacker) < v - 300) consider(t, 25);
      } else {
        const td = game.getDef(t);
        if (atk > td) consider(t, 45 + v / 100);
      }
    }
    if (best && (best as { score: number }).score > 0) {
      // with many set cards behind, slightly less eager (a beginner does not think about them)
      const sets = this.profile.respectsBackrow ? game.spellTraps(opp).filter((c) => !c.faceUp).length : 0;
      (best as { score: number }).score -= sets * (2 - this.profile.aggression);
      return best;
    }
    return null;
  }

  async chooseAttackTarget(
    game: Game,
    p: PlayerId,
    attacker: CardInstance,
    targets: CardInstance[],
    canDirect: boolean,
  ): Promise<CardInstance | null | 'cancel'> {
    const plan = this.planAttack(game, p, attacker);
    if (plan) {
      if (plan.target === null && canDirect) return null;
      if (plan.target && targets.includes(plan.target)) return plan.target;
    }
    if (canDirect) return null;
    // replay with no good target: cancel unless forced
    if (!targets.length) return 'cancel';
    const winnable = targets.filter((t) => t.faceUp && (t.pos === 'atk' ? game.getAtk(t) < game.getAtk(attacker) : game.getDef(t) < game.getAtk(attacker)));
    if (winnable.length) return winnable[0];
    return 'cancel';
  }

  // ------------------------------------------------------------ responses
  async chooseResponse(game: Game, p: PlayerId, req: ResponseRequest): Promise<Activation | null> {
    this.observe(game, p);
    this.missedLast = false;
    const window = req.kind;
    let best: Activation | null = null;
    let bestScore = 0;
    for (const o of req.options) {
      // don't use speed-1-ish normal spells here (engine already prevents) and avoid wasting
      let s = this.effectScore(game, p, o, window);
      // trigger-happy: a patient player waits for a better target, a beginner springs the Trap now
      if (s === 0 && this.profile.trapHappy > 0 && this.eagerTrap(game, p, o) && this.rng.next() < this.profile.trapHappy) s = this.profile.responseThreshold + 1;
      if (s > bestScore) {
        bestScore = s;
        best = o;
      }
    }
    if (!best || bestScore < this.profile.responseThreshold) return null;
    // did not notice the moment (only rolled when there was something worth doing, so the rolls stay few)
    if (this.profile.missResponse > 0 && this.rng.next() < this.profile.missResponse) {
      this.missedLast = true;
      return null;
    }
    return best;
  }

  /** An opponent's Summon or attack that a removal Trap can answer right now (what a beginner springs at once). */
  private eagerTrap(game: Game, p: PlayerId, o: Activation): boolean {
    if (!o.card.isTrap || !o.effect.event || game.turnPlayer === p) return false;
    const cats = o.effect.categories ?? [];
    return cats.some((c) => c === 'destroy' || c === 'banish' || c === 'destroyMulti' || c === 'negateAttack');
  }

  async confirmTrigger(game: Game, p: PlayerId, act: Activation): Promise<boolean> {
    if (this.pointless(game, p, act)) return false;
    let yes = true;
    if (act.effect.ai?.score) {
      try {
        yes = act.effect.ai.score(this.ctxFor(game, p, act)) > 0;
      } catch (e) {
        aiDebug.onHintError?.(act.card.name, e);
        yes = true;
      }
    }
    // forgot the "you can" trigger (Sangan, Witch of the Black Forest...)
    if (yes && this.profile.forgetTrigger > 0 && this.rng.next() < this.profile.forgetTrigger) return false;
    return yes;
  }

  /**
   * Chain order of simultaneous triggers (deterministic, no RNG): the effect that should resolve first goes on the Chain
   * last. Removal / negation first (it acts on the board before the rest of the Chain changes it), then damage, then
   * effects that gain resources (draw, search, Special Summon), then everything else; ties keep the engine's order.
   */
  async chooseTriggerOrder(_game: Game, _p: PlayerId, acts: Activation[]): Promise<Activation[]> {
    const rank = (a: Activation) => {
      const cats = a.effect.categories ?? [];
      if (cats.some((c) => c === 'destroy' || c === 'destroyMulti' || c === 'banish' || c === 'control' || c === 'negate' || c === 'toHand')) return 3;
      if (cats.includes('damage')) return 2;
      if (cats.some((c) => c === 'draw' || c === 'search' || c === 'specialSummon')) return 1;
      return 0;
    };
    return acts
      .map((a, i) => ({ a, i, r: rank(a) }))
      .sort((x, y) => x.r - y.r || x.i - y.i)
      .map((x) => x.a);
  }

  // ------------------------------------------------------------ selections
  async selectCards(game: Game, p: PlayerId, req: SelectRequest): Promise<CardInstance[]> {
    const harmful = HARMFUL.has(req.purpose);
    const costly = COSTLY.has(req.purpose);
    const handNames = new Set(game.players[p].hand.map((c) => c.name));
    const hits = harmful ? pendingHits(game, p) : new Set<CardInstance>();
    const score = (c: CardInstance): number => {
      if (req.aiScore) return req.aiScore(c);
      const mine = game.cardUser(c) === p;
      const v = cardValue(game, c);
      if (costly) return mine ? -v : v;
      if (harmful || req.purpose === 'target' || req.purpose === 'generic') {
        // an opponent's card our own chain already removes is a wasted pick (but still better than our own card)
        return mine ? -v - 5000 : hits.has(c) ? v / 10 - 3000 : v;
      }
      // beneficial for self (search/toHand/specialSummon/buff/equip)
      let s = mine ? v : -v;
      if (req.purpose === 'toHand' && handNames.has(c.name)) s -= 600;
      return s;
    };
    const sorted = [...req.candidates].sort((a, b) => score(b) - score(a));
    let n = req.min;
    if (harmful || req.purpose === 'toHand' || req.purpose === 'specialSummon' || req.purpose === 'buff') {
      // take as many good picks as allowed
      n = req.max;
      if (harmful) {
        const good = sorted.filter((c) => game.cardUser(c) !== p);
        n = Math.max(req.min, Math.min(req.max, good.length));
      }
    }
    if (req.purpose === 'discard' || req.purpose === 'cost' || req.purpose === 'tribute') n = req.min;
    if (n === 0 && req.min === 0 && req.max > 0 && !costly && req.candidates.length) {
      n = score(sorted[0]) > 0 ? 1 : 0;
    }
    return sorted.slice(0, Math.max(req.min, n));
  }

  async chooseOption(game: Game, p: PlayerId, req: OptionRequest): Promise<number> {
    if (req.aiScore) {
      let best = 0;
      let bs = -Infinity;
      req.options.forEach((_, i) => {
        const s = req.aiScore!(i);
        if (s > bs) {
          bs = s;
          best = i;
        }
      });
      return best;
    }
    return 0;
  }

  async confirm(game: Game, p: PlayerId, req: ConfirmRequest): Promise<boolean> {
    return req.aiDefault ?? true;
  }

  async choosePosition(game: Game, p: PlayerId, card: CardInstance, allowed: (BattlePos | 'set')[]): Promise<BattlePos | 'set'> {
    const atk = card.data.atk ?? 0;
    const def = card.data.def ?? 0;
    const oppBest = this.bestOppAtk(game, p);
    const oppHasMonsters = game.monsters(game.opp(p)).length > 0;
    const canStillAttack = game.turnPlayer === p && game.phase === 'main1' && game.turn > 1;
    let pos: BattlePos = 'atk';
    if (game.turnPlayer !== p) pos = def > atk || atk < oppBest || atk < 1600 ? 'def' : 'atk';
    else if (atk < oppBest) pos = 'def';
    else if (!canStillAttack && atk < 1600 && oppHasMonsters) pos = 'def';
    else if (atk < 1000 && oppHasMonsters) pos = 'def';
    else if (atk === 0 && def > 0) pos = 'def';
    // an aggressive player stays in Attack Position with anything that can trade; a control player turtles
    if (this.profile.aggression > 0 && pos === 'def' && game.turnPlayer === p && atk >= 1400 && atk >= oppBest - 200) pos = 'atk';
    if (this.profile.aggression < 0 && pos === 'atk' && game.turnPlayer === p && !canStillAttack && def >= atk) pos = 'def';
    // Synchro / fusion material fodder that will be used immediately stays in attack (harmless either way).
    if (card.isToken && pos === 'atk' && atk === 0) pos = 'def';
    if (!allowed.includes(pos)) return allowed[0];
    return pos;
  }

  async declareCard(game: Game, p: PlayerId, prompt: string, names: string[]): Promise<string> {
    // Prefer a card the opponent has revealed this turn, or one the AI remembers them adding to the hand.
    const opp = game.opp(p);
    this.observe(game, p);
    const known = game.players[opp].hand.filter((c) => c.revealedUntil >= game.turn || this.knows(c)).map((c) => c.name);
    const hit = names.find((n) => known.includes(n));
    return hit ?? names[this.rng.int(names.length)];
  }
}

export function createAI(difficulty: Difficulty = 'normal', seed?: number, style: PlayStyle = 'balanced') {
  return new AIController(difficulty, seed, style);
}

export type { EffectDef };
