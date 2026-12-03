// AI realism tests: each difficulty plays like a real duelist of that level (src/ai/ai.ts PROFILES), not like noise.
//   - Normal/Hard attack into a Set backrow with their least valuable monster first (bait the Trap); Easy swings with
//     its biggest monster first.
//   - Normal/Hard remember a card the opponent searched (revealed) after the turn ends, until it moves; Easy forgets.
//   - Easy sometimes forgets an optional "you can" trigger; Hard never does.
//   - Easy sometimes springs Mirror Force on a lone small attacker; Hard waits for a better moment.
//   - Deck read (src/ai/read.ts): the archetype is read from the cards shown, never from hidden ones.
//   - Playing around: holds a monster back when ahead into a Set backrow, counts lethal, times MST.
//   - Play styles (Locals regulars): aggressive, control and bluffer play differently.
// Usage: npx tsx scripts/ai-realism-test.ts
import '../src/cards';
import { cardByName, findCard } from '../src/cards';
import { normal } from '../src/cards/define';
import type { CardData, CardInstance } from '../src/engine/card';
import type { Action, Activation, PlayerController } from '../src/engine/controller';
import { Game } from '../src/engine/game';
import type { BattlePos, Location, PlayerId } from '../src/engine/types';
import { AIController, type Difficulty, type PlayStyle } from '../src/ai/ai';
import { readDeck } from '../src/ai/read';
import { shownNames } from '../src/ai/planner';
import { stRemovalScore } from '../src/cards/helpers';
import { Ctx } from '../src/engine/ctx';
import { REGULARS } from '../src/locals/regulars';

const wall = findCard('Rules Test Wall') ?? normal('Rules Test Wall', 'EARTH', 'Rock', 4, 500, 2000);
const brute = findCard('Rules Test Brute') ?? normal('Rules Test Brute', 'EARTH', 'Warrior', 4, 1800, 1000);
const giant = findCard('Rules Test Giant') ?? normal('Rules Test Giant', 'EARTH', 'Warrior', 8, 3000, 2500);
const imp = findCard('Rules Test Imp') ?? normal('Rules Test Imp', 'DARK', 'Fiend', 2, 600, 300);

const rival = findCard('Rules Test Rival') ?? normal('Rules Test Rival', 'EARTH', 'Warrior', 4, 1600, 1000);
const mid = findCard('Rules Test Mid') ?? normal('Rules Test Mid', 'EARTH', 'Warrior', 4, 1500, 1200);

const idle: PlayerController = new Proxy({ isHuman: false } as any, { get: (t, k) => (k in t ? t[k] : async () => null) });

function setup(ai: AIController, phase: Game['phase'] = 'battle') {
  const g = new Game([{ main: Array(20).fill(wall), extra: [] }, { main: Array(20).fill(wall), extra: [] }], [ai, idle], { seed: 1 });
  g.turn = 3;
  g.turnPlayer = 0;
  g.phase = phase;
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

  // 5. deck read
  {
    const bw = readDeck(['Blackwing - Gale the Whirlwind', 'Icarus Attack', 'Blackwing - Kalut the Moon Shadow']);
    check(bw.confident && /blackwing/i.test(bw.decks[0].deck.archetype + bw.decks[0].deck.name), `read: Blackwing cards read as Blackwings (got ${bw.decks[0]?.deck.name})`);
    const z = readDeck(['Goblin Zombie', 'Zombie Master', 'Book of Life']);
    check(z.confident && /zombie/i.test(z.decks[0].deck.archetype + z.decks[0].deck.name), `read: Zombie cards read as Zombies (got ${z.decks[0]?.deck.name})`);
    const none = readDeck([]);
    check(none.confident && none.decks.length > 3, 'read: with nothing seen, the read is the whole metagame');
    const odd = readDeck(['Rules Test Wall', 'Rules Test Imp', 'Rules Test Brute']);
    check(!odd.confident, 'read: cards from no known deck are not forced into an archetype');
    // only what was shown counts
    const ai = new AIController('hard', 1);
    const { g, place } = setup(ai, 'main1');
    place(1, cardByName('Icarus Attack'), 'grave');
    place(1, cardByName('Mirror Force'), 'szone', { faceUp: false });
    place(1, cardByName('Blackwing - Gale the Whirlwind'), 'mzone');
    place(1, cardByName('Blackwing - Kalut the Moon Shadow'), 'hand');
    place(1, cardByName('Dark Armed Dragon'), 'mzone', { faceUp: false });
    const names = shownNames(g, 1, (c) => ai.knows(c));
    check(names.includes('Icarus Attack') && names.includes('Blackwing - Gale the Whirlwind'), 'read: the GY and face-up cards count');
    check(!names.includes('Mirror Force') && !names.includes('Blackwing - Kalut the Moon Shadow') && !names.includes('Dark Armed Dragon'), `read: Set cards and the hidden hand never count (got ${names.join(', ')})`);
  }

  // 6. playing around
  const summonScore = async (diff: Difficulty, style: PlayStyle, sets: number) => {
    const ai = new AIController(diff, 5, style);
    const { g, place } = setup(ai, 'main1');
    place(0, giant, 'mzone');
    place(0, brute, 'mzone');
    for (let i = 0; i < sets; i++) place(1, cardByName('Mirror Force'), 'szone', { faceUp: false });
    const extra = place(0, brute, 'hand');
    const sum = (ai as any).scoreAction(g, 0, { type: 'summon', card: extra });
    const pass = (ai as any).scoreAction(g, 0, { type: 'phase', to: 'battle' });
    return sum > pass;
  };
  check(!(await summonScore('hard', 'balanced', 2)), 'hold back: Hard, ahead on board into 2 Set cards, keeps the 3rd monster in hand');
  check(await summonScore('hard', 'balanced', 1), 'hold back: Hard summons the 3rd monster into only 1 Set card');
  check(!(await summonScore('hard', 'control', 1)), 'hold back: a control player holds back into even 1 Set card');
  check(await summonScore('hard', 'aggressive', 2), 'hold back: an aggressive player summons anyway');
  check(await summonScore('easy', 'balanced', 2), 'hold back: Easy does not think about it');
  {
    const ai = new AIController('hard', 5);
    const { g, place } = setup(ai, 'main1');
    g.players[1].lp = 2000;
    const wallMon = place(0, brute, 'mzone', { pos: 'def' });
    place(0, imp, 'mzone');
    check((ai as any).scoreAction(g, 0, { type: 'position', card: wallMon }) >= 90, 'lethal: switches a Defense Position monster to attack for game');
    wallMon.pos = 'atk';
    g.phase = 'battle';
    check((ai as any).scoreAction(g, 0, { type: 'phase', to: 'main2' }) < 0, 'lethal: does not leave the Battle Phase with lethal on board');
  }
  {
    // MST: in their End Phase, the card they Set this turn first; on our turn, not with nothing to follow up
    const ai = new AIController('hard', 5);
    const { g, place } = setup(ai, 'end');
    g.turnPlayer = 1;
    const mst = place(0, cardByName('Mystical Space Typhoon'), 'szone', { faceUp: false });
    const old = place(1, cardByName('Mirror Force'), 'szone', { faceUp: false });
    const fresh = place(1, cardByName('Mirror Force'), 'szone', { faceUp: false });
    fresh.setTurn = g.turn;
    const ef = mst.data.effects![0];
    const ctx = new Ctx(g, mst, ef, 0);
    check(stRemovalScore(ctx, fresh) > stRemovalScore(ctx, old), 'MST: aims at the card Set this turn');
    check(ef.ai!.score!(ctx) >= 45, 'MST: fires in their End Phase at a card they just Set');
    g.turnPlayer = 0;
    g.phase = 'main1';
    check(ef.ai!.score!(new Ctx(g, mst, ef, 0)) <= 0, 'MST: not on our turn with no monster to follow up');
    place(0, brute, 'hand');
    check(ef.ai!.score!(new Ctx(g, mst, ef, 0)) > 0, 'MST: clears the way before we summon');
  }

  // 7. play styles
  const position = async (style: PlayStyle) => {
    const ai = new AIController('hard', 5, style);
    const { g, place } = setup(ai, 'main1');
    place(1, rival, 'mzone');
    return ai.choosePosition(g, 0, place(0, mid, 'hand'), ['atk', 'def']);
  };
  check((await position('balanced')) === 'def', 'style: balanced puts a 1500 into Defense against a 1600');
  check((await position('aggressive')) === 'atk', 'style: aggressive keeps a 1500 in Attack against a 1600');
  const bluffs = async (style: PlayStyle) => {
    let n = 0;
    for (let i = 0; i < 40; i++) {
      const ai = new AIController('hard', 300 + i, style);
      const { g, place } = setup(ai, 'main2');
      const pot = place(0, cardByName('Pot of Avarice'), 'hand');
      if ((ai as any).scoreAction(g, 0, { type: 'setST', card: pot }) > 2) n++;
    }
    return n;
  };
  const bl = await bluffs('bluffer');
  check(bl >= 12 && bl <= 36, `style: a bluffer Sets a dead Normal Spell some turns (${bl}/40)`);
  check((await bluffs('balanced')) === 0, 'style: a balanced player never Sets a Normal Spell to bluff');
  check(REGULARS.every((r) => !!r.style) && new Set(REGULARS.map((r) => r.style)).size >= 3, 'style: every Locals regular has a style, with at least 3 kinds');

  if (fails.length) {
    console.log(`ai-realism-test: ${pass} passed, ${fails.length} FAILED`);
    for (const f of fails) console.log('  ✗ ' + f);
    process.exit(1);
  }
  console.log(`ai-realism-test: all ${pass} checks passed`);
})();
