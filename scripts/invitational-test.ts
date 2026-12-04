// The Edison Invitational (src/invitational): the field of real decklists, the bracket, rewards, Heat and Legend
// Cards, and the real SJC Edison 2010 Top 16 data. Run: tsx scripts/invitational-test.ts
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

async function main() {
  const { PREMADE_DECKS, validateDeck, deckById } = await import('../src/decks');
  const { invitationalField, SJC_EDISON_2010, realFinish, FIELD_SIZE } = await import('../src/invitational/field');
  const inv = await import('../src/invitational/run');
  let failed = 0;
  const check = (cond: boolean, msg: string) => {
    if (!cond) {
      failed++;
      console.log(`  FAIL ${msg}`);
    }
  };
  console.log('Edison Invitational (field, bracket, rewards, Heat, Legends)');

  // ---- the field: 31 real, legal, distinct decklists; seeds 1-16 are the SJC Edison 2010 Top 16
  const field = invitationalField();
  check(field.length === FIELD_SIZE - 1, `31 duelists, got ${field.length}`);
  check(new Set(field.map((p) => p.id)).size === field.length, 'distinct decks');
  check(new Set(field.map((p) => p.name.toLowerCase())).size === field.length, 'one seat per duelist');
  for (const p of field) {
    const d = deckById(p.id)!;
    check(!!d?.event?.pilot && d.event.pilot === p.name, `${p.id}: played by its real pilot`);
    check(validateDeck(d).length === 0, `${p.id}: legal under the March 2010 list (${validateDeck(d).join(' ')})`);
    check(JSON.stringify(p.deck.main) === JSON.stringify(d.main) && JSON.stringify(p.deck.extra) === JSON.stringify(d.extra), `${p.id}: the exact list`);
  }
  const sjc = PREMADE_DECKS.filter((d) => d.event?.name === 'Shonen Jump Championship Edison');
  check(sjc.length === 16, `16 SJC Edison lists in the app, got ${sjc.length}`);
  check(field.slice(0, 16).every((p) => p.era === 1) && field.slice(16).every((p) => p.era !== 1), 'seeds 1-16 are the SJC Edison Top 16');
  check(field[0].name === 'Jeff Jones' && field[1].name === 'Renaldo Lainez', 'the 2010 finalists are seeds 1 and 2');
  check(field.slice(16, 20).every((p) => p.era === 2), 'the YCS DC 2010 lists come next');

  // ---- the real 2010 bracket: 16 -> 8 -> 4 -> 2 -> 1, every winner advances, every deck is a SJC Top 16 list
  const ids = new Set(sjc.map((d) => d.id));
  let alive = new Set(SJC_EDISON_2010.rounds[0].matches.flat());
  check(alive.size === 16 && [...alive].every((x) => ids.has(x)), 'Top 16 bracket covers the 16 lists');
  for (const rd of SJC_EDISON_2010.rounds) {
    check(rd.matches.every(([w, l]) => alive.has(w) && alive.has(l)), `${rd.label}: only players still in`);
    alive = new Set(rd.matches.map(([w]) => w));
  }
  check(realFinish('t-sjc-edison-1st') === 'Champion' && realFinish('t-sjc-edison-2nd') === 'Finalist', 'real finish: champion and finalist');
  check(realFinish('t-sjc-edison-top4-brake') === 'Top 4' && realFinish('t-sjc-edison-top8-wang') === 'Top 8' && realFinish('t-sjc-edison-top16-bui') === 'Top 16', 'real finish: Top 4 / 8 / 16');
  for (const d of sjc) {
    const want = { '1st': 'Champion', '2nd': 'Finalist', 'Top 4': 'Top 4', 'Top 8': 'Top 8', 'Top 16': 'Top 16' }[d.event!.place];
    check(realFinish(d.id) === want, `${d.id}: bracket agrees with the placing "${d.event!.place}"`);
  }

  // ---- the bracket
  const order = inv.bracketOrder(32);
  check(order.length === 32 && new Set(order).size === 32 && order[0] === 1 && order[1] === 32, 'bracket order');
  const me = PREMADE_DECKS.find((d) => d.id === 't-sjc-edison-1st')!;
  const human = { name: 'Tester', avatar: 'a', sleeve: 's', deck: { id: 'custom:test', name: 'My Deck', archetype: me.archetype, tier: me.tier, color: me.color, main: me.main, extra: me.extra, side: me.side ?? [] } };
  const r = inv.createRun({ human, seed: 7, now: 1 });
  check(r.entrants.length === 32 && r.rounds[0].length === 16, '32 entrants, 16 first-round matches');
  const you = inv.you(r);
  check(you.seed >= 17, `you are drawn into seeds 17-32 (got ${you.seed})`);
  const first = inv.pendingMatch(r)!;
  check(inv.opponentIn(r, first).era === 1, 'you always open against a SJC Edison Top 16 duelist');
  check(JSON.stringify(inv.createRun({ human, seed: 7, now: 1 }).entrants.map((e) => e.id)) === JSON.stringify(r.entrants.map((e) => e.id)), 'same seed, same draw (daily draw)');

  // play: win the first match for real -> DP, a Legend Card, next round paired
  const p = inv.freshProgress();
  const opp1 = inv.opponentIn(r, first);
  const rep = inv.reportYours(r, [{ winner: 0, turns: 5, reason: 'LP', how: 'human' }, { winner: 0, turns: 6, reason: 'LP', how: 'human' }], true, p);
  check(rep.youWon === true && rep.coins === inv.WIN_COINS, `round 1 win pays ${inv.WIN_COINS} DP (got ${rep.coins})`);
  check(!!p.legends[opp1.pilotId] && r.newLegends.includes(opp1.pilotId), 'beating a duelist collects their Legend Card');
  check(r.rounds.length === 2 && r.rounds[0].every((m) => m.result), 'round 1 complete, round 2 paired');
  check(r.rounds[1].length === 8 && r.rounds[1].some((m) => m.a === 'you' || m.b === 'you'), 'you advance');
  const m1 = r.rounds[0].find((m) => m.a === 'you' || m.b === 'you')!;
  check(inv.winnerId(m1) === 'you' && m1.games.every((g) => g.winner === (m1.a === 'you' ? 0 : 1)), 'games stored in match orientation');
  check(r.coverage[0][0]?.kind === 'you', 'coverage leads with your result');

  // auto-play never collects a Legend Card
  const before = Object.keys(p.legends).length;
  const r2 = inv.createRun({ human, seed: 99 });
  inv.autoPlayYours(r2, p);
  check(Object.keys(p.legends).length === before, 'auto-play: no Legend Card');

  // lose: run ends, finish settled, rest plays out, rewards granted once
  const r3 = inv.createRun({ human, seed: 3, heat: 2 });
  const p3 = inv.freshProgress();
  p3.heatUnlocked = 2;
  inv.reportYours(r3, [], false, p3);
  check(r3.outIn === 0 && r3.finish?.place === 32 && r3.phase === 'live', 'losing round 1: out in the Round of 32');
  check(p3.streak === 0 && p3.matchesLost === 1 && Object.values(p3.nemesis)[0] === 1, 'a loss resets the streak and marks a nemesis');
  inv.playOut(r3, p3);
  check(r3.phase === 'done' && r3.rounds.length === 5 && r3.rounds[4][0].result != null && !!inv.championOf(r3), 'the bracket plays out to a champion');
  const grants: { packs?: number; coins?: number }[] = [];
  inv.finalizeRun(r3, p3, (g) => grants.push(g));
  inv.finalizeRun(r3, p3, (g) => grants.push(g));
  check(grants.length === 1 && grants[0].coins === Math.round(inv.FINISH[32].coins * inv.HEAT[2].mult), `rewards once, scaled by Heat (${JSON.stringify(grants)})`);
  check(p3.runs === 1 && p3.best[2] === 32, 'records the run and the best finish');

  // win it all: title, Heat unlocked, champion payout
  const r4 = inv.createRun({ human, seed: 11 });
  const p4 = inv.freshProgress();
  let guard = 0;
  while (inv.pendingMatch(r4) && guard++ < 10) inv.reportYours(r4, [{ winner: 0, turns: 4, reason: 'LP', how: 'human' }, { winner: 0, turns: 4, reason: 'LP', how: 'human' }], true, p4);
  check(r4.phase === 'done' && r4.finish?.place === 1 && inv.championOf(r4)?.human === true, 'five wins: champion');
  check(p4.streak === 5 && p4.bestStreak === 5 && r4.newLegends.length === 5, 'streak 5 and five Legend Cards');
  const g4: { packs?: number; coins?: number }[] = [];
  const res = inv.finalizeRun(r4, p4, (g) => g4.push(g));
  check(res.heatUnlocked && p4.heatUnlocked === 1 && p4.titles === 1 && p4.titlesAt[0] === 1, 'a title unlocks Heat 1');
  const winDp = [1, 2, 3, 4, 5].reduce((a, k) => a + inv.WIN_COINS * k, 0);
  check(g4[0].packs === inv.FINISH[1].packs && g4[0].coins === winDp + inv.FINISH[1].coins, `champion payout (${JSON.stringify(g4)})`);
  check(inv.coverageFor(r4, 4)[0].kind === 'champion', 'final coverage crowns the champion');

  // Heat makes the field stronger and the AI harder
  const h0 = inv.createRun({ human, seed: 5, heat: 0 });
  const h3 = inv.createRun({ human, seed: 5, heat: 3 });
  const pick = (x: typeof h0) => x.entrants.find((e) => e.pilotId === 't-sjc-edison-1st')!;
  check(pick(h3).skill - pick(h0).skill === inv.HEAT[3].fieldBoost && pick(h0).difficulty === 'normal' && pick(h3).difficulty === 'hard', 'Heat boosts the field');

  // many simulated runs finish cleanly, and the 2010 champion is a top contender
  const champs = new Map<string, number>();
  for (let i = 0; i < 300; i++) {
    const x = inv.simulateRun({ human, seed: 1000 + i, heat: i % 6 });
    check(x.phase === 'done' && !!x.finish && x.rounds.length === 5, `run ${i} completes`);
    const c = inv.championOf(x)!;
    champs.set(c.name, (champs.get(c.name) ?? 0) + 1);
  }
  const top = [...champs].sort((a, b) => b[1] - a[1]);
  check(top.slice(0, 3).some(([n]) => n === 'Jeff Jones'), `Jeff Jones is a top-3 favourite (${top.slice(0, 4).map((x) => x.join(':')).join(', ')})`);

  // progress round-trips through storage; legend progress counts the Class of 2010
  inv.saveProgress(p4);
  const back = inv.loadProgress();
  check(back.titles === 1 && back.heatUnlocked === 1 && Object.keys(back.legends).length === 5, 'progress saved');
  const full = inv.freshProgress();
  for (const f of field.slice(0, 16)) full.legends[f.id] = 1;
  const lp = inv.legendProgress(full);
  check(lp.classOf2010 && lp.sjcGot === 16 && lp.got === 16 && lp.total === 31, 'Class of 2010 complete with the 16 SJC cards');
  inv.saveRun(r);
  check(inv.loadActiveRun()?.id === r.id, 'active run saved');
  inv.clearActiveRun();
  check(inv.loadActiveRun() === null, 'active run cleared');

  if (failed) {
    console.log(`${failed} failure(s)`);
    process.exit(1);
  }
  console.log('  all passed');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

export {};
