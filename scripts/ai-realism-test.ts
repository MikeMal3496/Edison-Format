// AI realism tests: each difficulty plays like a real duelist of that level (src/ai/ai.ts PROFILES), not like noise.
//   - Normal/Hard attack into a Set backrow with their least valuable monster first (bait the Trap); Easy swings with
//     its biggest monster first.
//   - Normal/Hard remember a card the opponent searched (revealed) after the turn ends, until it moves; Easy forgets.
//   - Easy sometimes forgets an optional "you can" trigger; Hard never does.
//   - Easy sometimes springs Mirror Force on a lone small attacker; Hard waits for a better moment.
// Usage: npx tsx scripts/ai-realism-test.ts
import '../src/cards';
import { cardByName, findCard } from '../src/cards';
import { normal } from '../src/cards/define';
import type { CardData, CardInstance } from '../src/engine/card';
import type { Action, Activation, PlayerController } from '../src/engine/controller';
import { Game } from '../src/engine/game';
import type { BattlePos, Location, PlayerId } from '../src/engine/types';
import { AIController, type Difficulty } from '../src/ai/ai';

const wall = findCard('Rules Test Wall') ?? normal('Rules Test Wall', 'EARTH', 'Rock', 4, 500, 2000);
const brute = findCard('Rules Test Brute') ?? normal('Rules Test Brute', 'EARTH', 'Warrior', 4, 1800, 1000);
const giant = findCard('Rules Test Giant') ?? normal('Rules Test Giant', 'EARTH', 'Warrior', 8, 3000, 2500);
const imp = findCard('Rules Test Imp') ?? normal('Rules Test Imp', 'DARK', 'Fiend', 2, 600, 300);

const idle: PlayerController = new Proxy({ isHuman: false } as any, { get: (t, k) => (k in t ? t[k] : async () => null) });

function setup(ai: AIController) {
  const g = new Game([{ main: Array(20).fill(wall), extra: [] }, { main: Array(20).fill(wall), extra: [] }], [ai, idle], { seed: 1 });
  g.turn = 3;
  g.turnPlayer = 0;
  g.phase = 'battle';
  const place = (p: PlayerId, data: CardData, loc: Location, opts: { faceUp?: boolean; pos?: BattlePos } = {}) => {
    const c = g.registerCard(new (g.allCards[0].constructor as any)(data, p)) as CardInstance;
    c.location = 'none';
    g.rawMove(c, loc, { controller: p, faceUp: opts.faceUp ?? loc !== 'szone', pos: opts.pos ?? 'atk' });
    if (loc === 'szone' || (loc === 'mzone' && opts.faceUp === false)) c.setTurn = 0;
    c.summonTurn = 0;
    return c;
  };
  return { g, place };
}

let pass = 0;
const fails: string[] = [];
const check = (ok: boolean, msg: string) => (ok ? pass++ : fails.push(msg));

async function firstAttacker(diff: Difficulty, backrow: boolean) {
  const ai = new AIController(diff, 7);
  const { g, place } = setup(ai);
  const big = place(0, giant, 'mzone');
  const small = place(0, brute, 'mzone');
  if (backrow) place(1, cardByName('Mirror Force'), 'szone', { faceUp: false });
  const acts: Action[] = [{ type: 'attack', card: big }, { type: 'attack', card: small }, { type: 'phase', to: 'main2' } as Action];
  const a = await ai.chooseAction(g, 0, acts);
  return a.type === 'attack' ? (a.card === big ? 'big' : 'small') : 'pass';
}

(async () => {
  // 1. attack order
  check((await firstAttacker('hard', true)) === 'small', 'Hard: into a Set card, attacks with the smaller monster first');
  check((await firstAttacker('normal', true)) === 'small', 'Normal: into a Set card, attacks with the smaller monster first');
  check((await firstAttacker('hard', false)) === 'big', 'Hard: no backrow, attacks with the big monster first');
  check((await firstAttacker('easy', true)) === 'big', 'Easy: swings with the big monster first even into a Set card');

  // 2. memory of a searched card
  for (const [diff, remembers] of [['hard', true], ['normal', true], ['easy', false]] as const) {
    const ai = new AIController(diff, 3);
    const { g, place } = setup(ai);
    const searched = place(1, cardByName('Mirror Force'), 'hand');
    searched.revealedUntil = g.turn; // searched from the Deck this turn: shown to the AI
    await ai.chooseResponse(g, 0, { kind: 'phase', options: [], prompt: '' });
    g.turn++;
    check(ai.knows(searched) === remembers, `${diff}: ${remembers ? 'remembers' : 'forgets'} a searched card the next turn`);
    const name = await ai.declareCard(g, 0, '', ['Dark Hole', 'Mirror Force', 'Monster Reborn', 'Heavy Storm', 'Solemn Judgment', 'Brain Control', 'Book of Moon']);
    if (remembers) check(name === 'Mirror Force', `${diff}: declares the card it remembers in the hand (got ${name})`);
    // once it moves (played, shuffled back), it is a new card to the AI
    g.rawMove(searched, 'deck', { controller: 1 });
    g.rawMove(searched, 'hand', { controller: 1 });
    check(!ai.knows(searched), `${diff}: forgets the card once it moved`);
  }

  // 3. forgetting optional triggers
  for (const [diff, lo, hi] of [['easy', 0.07, 0.25], ['hard', 0, 0]] as const) {
    const ai = new AIController(diff, 11);
    const { g, place } = setup(ai);
    const sangan = place(0, cardByName('Sangan'), 'grave');
    const ef = sangan.data.effects!.find((e) => e.kind === 'trigger')!;
    const act: Activation = { card: sangan, effect: ef, effectIndex: sangan.data.effects!.indexOf(ef), label: 'Trigger' };
    let no = 0;
    const N = 400;
    for (let i = 0; i < N; i++) if (!(await ai.confirmTrigger(g, 0, act))) no++;
    const rate = no / N;
    check(rate >= lo && rate <= hi, `${diff}: forgets an optional trigger ${(rate * 100).toFixed(0)}% of the time (want ${lo * 100}–${hi * 100}%)`);
  }

  // 4. Mirror Force on a lone 600-ATK attack into a 2000-DEF wall: a patient player waits; a beginner springs it sometimes
  for (const [diff, lo, hi] of [['hard', 0, 0], ['easy', 0.1, 0.6]] as const) {
    let fired = 0;
    const N = 200;
    for (let i = 0; i < N; i++) {
      const ai = new AIController(diff, 100 + i);
      const { g, place } = setup(ai);
      g.turnPlayer = 1;
      const attacker = place(1, imp, 'mzone');
      const target = place(0, wall, 'mzone', { pos: 'def' });
      const mf = place(0, cardByName('Mirror Force'), 'szone', { faceUp: false });
      g.battle = { attacker, target, attackerMoveId: attacker.moveId, targetMoveId: target.moveId, negated: false, inDamageStep: false, oppMonsterCount: 1 };
      const ef = mf.data.effects![0];
      const opt: Activation = { card: mf, effect: ef, effectIndex: 0, label: 'Activate', event: { type: 'attackDeclared', card: attacker, player: 1, seq: 0, batch: 0 } as any };
      if (await ai.chooseResponse(g, 0, { kind: 'attack', options: [opt], prompt: '' })) fired++;
    }
    const rate = fired / N;
    check(rate >= lo && rate <= hi, `${diff}: springs Mirror Force on a lone 600-ATK attacker ${(rate * 100).toFixed(0)}% of the time (want ${lo * 100}–${hi * 100}%)`);
  }

  if (fails.length) {
    console.log(`ai-realism-test: ${pass} passed, ${fails.length} FAILED`);
    for (const f of fails) console.log('  ✗ ' + f);
    process.exit(1);
  }
  console.log(`ai-realism-test: all ${pass} checks passed`);
})();
