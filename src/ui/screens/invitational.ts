// The Edison Invitational (route "invitational"): a Top 32 knockout bracket against 31 real decklists, in black and
// gold (src/ui/art/invitational.ts, invitational.css). Each round is played on its own Invitational mat
// (src/ui/theme/playmats.ts), grander every round up to the Final. Engine: src/invitational.
import { grantPrize } from '../../collection/api';
import {
  FINISH,
  ROUND_COUNT,
  ROUND_LABELS,
  WIN_COINS,
  autoPlayYours,
  championOf,
  clearActiveRun,
  createRun,
  entrantOf,
  finalizeRun,
  loadActiveRun,
  loadProgress,
  loserId,
  opponentIn,
  pendingMatch,
  playOut,
  reached,
  reachedLabel,
  reportYours,
  roundIndex,
  runTotals,
  saveProgress,
  saveRun,
  winnerId,
  you,
  type InvEntrant,
  type InvRun,
  type RoundReport,
} from '../../invitational/run';
import { SJC_EDISON_2010, invitationalField, realFinish } from '../../invitational/field';
import type { DeckSnapshot, LocalsMatch } from '../../locals/types';
import { INV_LOGO } from '../art/invitational';
import type { DuelSide } from '../duel/api';
import { reconcileActiveDuel, type SavedDuel } from '../duel/resume';
import { haptic } from '../haptics';
import { getSettings } from '../settings';
import { INVITATIONAL_MAT_IDS } from '../theme/playmats';
import { lobbySection, stickyBar } from './components';
import { confirmDialog, h, icon, toast, type Child } from './dom';
import { SLEEVES } from './ext';
import { avatar, deckArtEl, deckPick, toTop } from './locals';
import { runMatch, type MatchSetup } from './match';
import { frame, go, type Screen } from './nav';
import { resumeDuelCard } from './resumeCard';
import { showResults } from './results';
import { allDeckInfos, recordMatch, toDeckList, type DeckInfo } from './store';
import './locals.css';
import './invitational.css';

// Photographs (Wikimedia Commons): the Colosseum at night, "Benfoto-Roma2013-067" by Ben Skála / Benfoto,
// CC BY-SA 3.0; the champion's crown is the Thracian gold laurel wreath from Vratsa, Institute of Balkan Studies with
// Center for Thracology, CC BY 3.0. Darkened under gradients.
const PHOTO_CREDIT = 'Photos: Ben Skála (CC BY-SA 3.0) · Institute of Balkan Studies (CC BY 3.0)';

const DECK_KEY = 'edison.invitational.deck.v1';
const loadDeckKey = () => {
  try {
    return localStorage.getItem(DECK_KEY);
  } catch {
    return null;
  }
};
const saveDeckKey = (k: string | null) => {
  try {
    if (k) localStorage.setItem(DECK_KEY, k);
  } catch {
    /* storage unavailable */
  }
};

/** The last round's report, shown once as a banner when the bracket screen opens. */
let lastReport: RoundReport | null = null;

const emblem = (cls = 'inv-emblem') => h('div', { class: cls, html: INV_LOGO });
const ordinal = (n: number) => (n === 1 ? 'Champion' : n === 2 ? 'Finalist' : `Top ${n}`);
const rule = () => h('div', { class: 'inv-rule', 'aria-hidden': 'true' }, h('span'), h('i'), h('span'));

export function invitationalScreen(params: Record<string, string>): Screen {
  if (params.resume) history.replaceState(null, '', '#/invitational');
  const run = loadActiveRun();
  return run ? runScreen(run, params.resume === '1') : lobbyScreen();
}

// =================================================================== lobby

function lobbyScreen(): Screen {
  const p = loadProgress();
  const decks = allDeckInfos();
  const remembered = loadDeckKey();
  let deckKey = remembered && decks.some((d) => d.key === remembered) ? remembered : (decks.find((d) => d.ref.kind === 'premade' && !d.problems.length)?.key ?? null);

  const stat = (k: string, v: string) => h('div', { class: 'inv-stat' }, h('b', null, v), h('span', null, k));
  const hero = h(
    'section',
    { class: 'inv-hero' },
    h('div', { class: 'inv-hero-photo', 'aria-hidden': 'true' }),
    h(
      'div',
      { class: 'inv-hero-in' },
      emblem(),
      h('span', { class: 'inv-kicker' }, 'By invitation of the Format · MMX'),
      h('h1', { class: 'inv-title' }, h('span', null, 'The Edison'), h('span', null, 'Invitational')),
      rule(),
      h('p', { class: 'inv-lede' }, 'Thirty-one champions of the format enter the arena, each with the list they really played. The SJC Edison 2010 Top 16 hold the top seeds. Five victories earn the laurel.'),
      h('div', { class: 'inv-facts' }, h('span', null, 'Top 32'), h('i'), h('span', null, 'Single elimination'), h('i'), h('span', null, 'Best of three')),
    ),
    h('span', { class: 'inv-credit' }, PHOTO_CREDIT),
  );

  const record = h(
    'div',
    { class: 'inv-stats' },
    stat('Titles', String(p.titles)),
    stat('Best finish', p.best ? ordinal(p.best) : '—'),
    stat('Invitationals', String(p.runs)),
    stat('Match record', `${p.matchesWon}–${p.matchesLost}`),
  );

  // ---- the field
  const field = invitationalField();
  const fieldList = h(
    'ol',
    { class: 'inv-field' },
    field.map((x) =>
      h(
        'li',
        { class: ['inv-field-row', x.era === 1 && 'is-sjc'] },
        h('span', { class: 'inv-field-seed' }, String(x.seed)),
        h('span', { class: 'inv-field-name' }, h('b', null, x.name), h('span', null, x.deck.archetype)),
        h('span', { class: 'inv-field-ped' }, x.pedigree.replace(/^Format Library · /, '')),
      ),
    ),
  );

  // ---- prize purse
  const purse = h(
    'div',
    { class: 'inv-purse' },
    [1, 2, 4, 8, 16, 32].map((pl) => {
      const f = FINISH[pl];
      return h('div', { class: ['inv-purse-row', pl === 1 && 'is-top'] }, h('span', null, f.label), h('span', null, f.packs ? `${f.packs} packs · ` : '', `${f.coins} DP`));
    }),
    h('div', { class: 'inv-purse-row is-note' }, h('span', null, 'Each match won'), h('span', null, `${WIN_COINS} DP × round`)),
  );

  const summary = h('div', { class: 'lob-bar-sum' });
  const drawBar = () => {
    const d = decks.find((x) => x.key === deckKey);
    summary.replaceChildren(d ? h('span', null, 'Registering ', h('b', null, d.name)) : h('span', null, 'Choose your deck'));
  };
  drawBar();

  const accept = h('button', { type: 'button', class: 'inv-cta', 'data-test': 'inv-accept', onclick: () => void enter() }, h('span', null, 'Accept the invitation'));

  const el = frame(
    'Invitational',
    { compact: true, cls: 'lobby-screen inv-screen inv-lobby', backTo: () => go('title'), backLabel: 'Play' },
    hero,
    record,
    lobbySection('Your deck', null, deckPick(decks, deckKey, (d) => ((deckKey = d?.key ?? null), saveDeckKey(deckKey), drawBar()))),
    lobbySection('The field', h('span', { class: 'lob-count' }, `${SJC_EDISON_2010.city} · ${SJC_EDISON_2010.dates}`), fieldList),
    lobbySection('Prize purse', null, purse),
    stickyBar(summary, accept),
  );

  async function enter() {
    const info: DeckInfo | undefined = decks.find((d) => d.key === deckKey);
    if (!info) return toast('Choose your deck first.', 'error');
    if (info.problems.length && !(await confirmDialog('Deck is not tournament legal', `${info.name}: ${info.problems.slice(0, 2).join(' ')} Enter anyway?`, 'Enter anyway'))) return;
    const s = getSettings();
    const deck: DeckSnapshot = { id: info.key, name: info.name, archetype: info.archetype, tier: info.tier, color: info.color, main: info.main, extra: info.extra, side: info.side };
    saveRun(createRun({ human: { name: s.playerName || 'You', avatar: s.avatar, sleeve: s.sleeve, deck }, sleeves: SLEEVES.map((x) => x.id) }));
    lastReport = null;
    haptic('impact');
    go('invitational', {}, { replace: true });
  }

  return { el };
}

// =================================================================== the bracket

function runScreen(r: InvRun, autoResume: boolean): Screen {
  const progress = loadProgress();
  let busy = false;
  let saved: SavedDuel | null = null;
  const duelKey = (m: LocalsMatch) => `invitational:${r.id}:${m.id}`;
  const syncSaved = () => {
    const m = pendingMatch(r);
    saved = reconcileActiveDuel('invitational', m ? duelKey(m) : null);
  };

  const forfeitBtn = h('button', { type: 'button', class: 'lx-head-btn', 'aria-label': 'Withdraw from the event', title: 'Withdraw', onclick: () => void forfeit() }, icon('door'));
  const body = h('div', { class: 'inv-run-body' });
  const bar = h('div');
  const el = frame('Invitational', { compact: true, cls: 'lobby-screen inv-screen inv-run', actions: forfeitBtn, backTo: () => go('title'), backLabel: 'Play' }, body, bar);

  function redraw() {
    syncSaved();
    if (r.phase === 'done') {
      finalizeRun(r, progress, grantPrize);
      saveProgress(progress);
      saveRun(r);
    }
    const ri = Math.min(roundIndex(r), ROUND_COUNT - 1);
    el.dataset.round = String(r.phase === 'done' ? ROUND_COUNT - 1 : ri);
    forfeitBtn.hidden = r.phase === 'done' || r.outIn != null;
    body.replaceChildren(...[header(), reportBanner(), main(), coverage(), bracket(), r.phase === 'done' ? historyCheck() : null].filter((x): x is HTMLElement => x instanceof HTMLElement));
    drawBar();
  }

  function header() {
    const ri = roundIndex(r);
    const me = you(r);
    const out = r.outIn != null;
    return h(
      'section',
      { class: 'inv-runhead' },
      h('div', { class: 'inv-hero-photo', 'aria-hidden': 'true' }),
      emblem('inv-emblem inv-emblem--sm'),
      h(
        'div',
        { class: 'inv-runhead-text' },
        h('span', { class: 'inv-kicker' }, 'The Edison Invitational'),
        h('h1', null, r.phase === 'done' ? 'Final standings' : ROUND_LABELS[ri]),
        h('span', { class: 'inv-sub' }, `Seed ${me.seed} · ${me.deck.name}${out ? ` · eliminated in the ${ROUND_LABELS[r.outIn!]}` : ''}`),
      ),
      h(
        'ol',
        { class: 'inv-steps', 'aria-label': 'Rounds' },
        ROUND_LABELS.map((lbl, i) => {
          const lost = r.outIn === i;
          const won = !lost && (i < ri || (r.phase === 'done' && r.outIn == null)) && (r.outIn == null || i < r.outIn);
          const now = i === ri && r.phase === 'live' && !out;
          return h('li', { class: ['inv-step', won && 'is-won', lost && 'is-lost', now && 'is-now'], title: lbl }, ['XXXII', 'XVI', 'VIII', 'IV', 'Final'][i]);
        }),
      ),
    );
  }

  function reportBanner(): Child {
    const rep = lastReport;
    lastReport = null;
    if (!rep?.youWon) return null;
    return h('section', { class: 'inv-report' }, h('span', null, 'Victory over ', h('b', null, rep.opponent?.name ?? '')), h('span', { class: 'inv-coins' }, `+${rep.coins} DP`));
  }

  function main(): Child {
    if (r.phase === 'done') return ceremony();
    if (r.outIn != null) {
      const opp = entrantOf(r, winnerId(r.rounds[r.outIn].find((m) => m.a === 'you' || m.b === 'you')!))!;
      return h(
        'section',
        { class: 'inv-out' },
        h('span', { class: 'inv-kicker' }, 'Your Invitational ends'),
        h('b', { class: 'inv-out-place' }, reachedLabel(r.outIn)),
        h('p', null, `Eliminated by seed ${opp.seed}, ${opp.name} (${opp.deck.archetype}). Follow the rest of the bracket to collect your prize.`),
      );
    }
    const m = pendingMatch(r);
    if (!m) return null;
    const opp = opponentIn(r, m);
    const me = you(r);
    const real = realFinish(opp.pilotId);
    const nem = progress.nemesis[opp.pilotId] ?? 0;
    const side = (e: InvEntrant, mine: boolean) =>
      h(
        'div',
        { class: ['inv-vs-side', mine && 'is-me'] },
        deckArtEl(e.deck, 'inv-vs-art'),
        h('span', { class: 'inv-vs-shade' }),
        h('span', { class: 'inv-vs-seed' }, `Seed ${e.seed}`),
        h('div', { class: 'inv-vs-who' }, avatar(e, 40), h('b', null, mine ? 'You' : e.name), h('span', null, e.deck.archetype), h('i', null, mine ? e.deck.name : e.pedigree)),
      );
    const ri = roundIndex(r);
    return h(
      'section',
      { class: 'inv-vs' },
      h('div', { class: 'inv-vs-label' }, ri === ROUND_COUNT - 1 ? 'The championship match' : `Feature match · ${ROUND_LABELS[ri]}`),
      h('div', { class: 'inv-vs-grid' }, side(me, true), h('div', { class: 'inv-vs-mid' }, 'vs'), side(opp, false)),
      h(
        'div',
        { class: 'inv-vs-facts' },
        real ? h('span', { class: 'inv-chip is-gold' }, `SJC 2010: ${real}`) : null,
        h('span', { class: 'inv-chip' }, opp.tag),
        nem ? h('span', { class: 'inv-chip is-red' }, `Eliminated you ${nem}×`) : null,
      ),
      saved ? resumeDuelCard(saved, { onResume: () => void playMine(), cls: 'mode-resume' }) : null,
    );
  }

  function coverage(): Child {
    const rounds = r.coverage.map((c, i) => ({ c, i })).filter((x) => x.c?.length).reverse();
    if (!rounds.length) return null;
    return lobbySection(
      'Coverage',
      null,
      h('div', { class: 'inv-feed' }, rounds.map(({ c, i }) => h('div', { class: 'inv-feed-rd' }, h('span', { class: 'inv-feed-h' }, ROUND_LABELS[i]), c.map((l) => h('div', { class: ['inv-feed-line', `is-${l.kind}`] }, l.text))))),
    );
  }

  function bracket(): Child {
    const slot = (id: string, m: LocalsMatch) => {
      const e = entrantOf(r, id)!;
      const w = winnerId(m);
      const score = m.result ? m.games.filter((g) => g.winner === (m.a === id ? 0 : 1)).length : '';
      return h(
        'div',
        { class: ['inv-slot', e.human && 'is-me', w === id && 'is-won', w && w !== id && 'is-lost'] },
        h('span', { class: 'inv-slot-seed' }, String(e.seed)),
        h('span', { class: 'inv-slot-name' }, h('b', null, e.human ? 'You' : e.name), h('span', null, e.deck.archetype)),
        h('span', { class: 'inv-slot-score' }, String(score)),
      );
    };
    const rounds = r.rounds.map((ms, i) => ({ ms, i })).reverse();
    return lobbySection(
      'The bracket',
      null,
      h(
        'div',
        { class: 'inv-bracket' },
        rounds.map(({ ms, i }) =>
          h(
            'div',
            { class: 'inv-br-rd' },
            h('h3', null, ROUND_LABELS[i], h('span', null, ms.every((m) => m.result) ? 'Complete' : 'In progress')),
            h('div', { class: 'inv-br-grid' }, ms.map((m) => h('div', { class: ['inv-br-m', (m.a === 'you' || m.b === 'you') && 'has-me'] }, slot(m.a, m), slot(m.b!, m)))),
          ),
        ),
      ),
    );
  }

  function ceremony(): Child {
    const f = r.finish!;
    const champ = championOf(r)!;
    const tot = runTotals(r);
    const won = f.place === 1;
    if (won) haptic('success');
    return h(
      'section',
      { class: ['inv-cer', won && 'is-champ'] },
      won ? h('div', { class: 'inv-trophy', role: 'img', 'aria-label': 'The gold laurel crown' }) : emblem('inv-emblem inv-emblem--md'),
      h('span', { class: 'inv-kicker' }, won ? 'Crowned champion of the Edison Invitational' : 'Your finish'),
      h('b', { class: 'inv-cer-place' }, won ? you(r).name : f.label),
      rule(),
      h('div', { class: 'inv-cer-line' }, won ? `Five straight match wins with ${you(r).deck.name}.` : `${champ.name} lifted the trophy with ${champ.deck.archetype}.`),
      h('div', { class: 'inv-cer-prize' }, tot.packs ? `${tot.packs} packs · ` : '', `${tot.coins} DP`),
    );
  }

  function historyCheck(): Child {
    const sjc = r.entrants.filter((e) => e.era === 1);
    const rank = (lbl: string) => ['Round of 32', 'Top 16', 'Top 8', 'Top 4', 'Finalist', 'Champion'].indexOf(lbl);
    return lobbySection(
      'Against history',
      h('span', { class: 'lob-count' }, 'SJC 2010 · this event'),
      h(
        'div',
        { class: 'inv-hist' },
        sjc
          .sort((a, b) => a.seed - b.seed)
          .map((e) => {
            const then = realFinish(e.pilotId) ?? 'Top 16';
            const now = reachedLabel(reached(r, e.id));
            const d = rank(now) - rank(then);
            const byYou = r.rounds.some((ms) => ms.some((m) => loserId(m) === e.id && winnerId(m) === 'you'));
            return h(
              'div',
              { class: ['inv-hist-row', byYou && 'is-you'] },
              h('span', { class: 'inv-hist-name' }, h('b', null, e.name), h('span', null, e.deck.archetype)),
              h('span', { class: 'inv-hist-then' }, then),
              h('span', { class: ['inv-hist-now', d > 0 ? 'is-up' : d < 0 && 'is-down'] }, byYou ? 'Beaten by you' : now),
            );
          }),
      ),
    );
  }

  function drawBar() {
    const quiet = (label: string, fn: () => void) => h('button', { type: 'button', class: 'lx-btn lx-btn--quiet', onclick: fn }, label);
    const cta = (label: string, fn: () => void) => h('button', { type: 'button', class: 'inv-cta', onclick: fn }, h('span', null, label));
    if (r.phase === 'done') {
      bar.replaceChildren(stickyBar(h('div', { class: 'lob-bar-sum' }, h('span', null, 'Prizes added to your collection')), cta('Enter again', () => leave()), h('div', { class: 'lx-bar-row' }, quiet('Open packs', () => go('packs')))));
      return;
    }
    if (r.outIn != null) {
      bar.replaceChildren(stickyBar(h('div', { class: 'lob-bar-sum' }, h('span', null, 'The event continues without you')), cta('Follow to the Final', () => finishOut())));
      return;
    }
    const m = pendingMatch(r);
    if (!m) return bar.replaceChildren();
    const opp = opponentIn(r, m);
    bar.replaceChildren(
      stickyBar(
        h('div', { class: 'lob-bar-sum' }, h('span', null, `${ROUND_LABELS[roundIndex(r)]} · vs `, h('b', null, opp.name))),
        cta(saved ? 'Resume the match' : 'Take your seat', () => void playMine()),
        h('div', { class: 'lx-bar-row' }, quiet('Concede', () => void concede()), quiet('Auto-play', () => autoMine())),
      ),
    );
  }

  async function playMine() {
    if (busy) return;
    const m = pendingMatch(r);
    if (!m) return;
    busy = true;
    const s = getSettings();
    const me = you(r);
    const opp = opponentIn(r, m);
    const ri = roundIndex(r);
    const mat = INVITATIONAL_MAT_IDS[Math.min(ri, INVITATIONAL_MAT_IDS.length - 1)];
    const sides: [DuelSide, DuelSide] = [
      { name: me.name, deck: toDeckList(me.deck), avatar: s.avatar, sleeve: s.sleeve, control: 'human', title: me.deck.name },
      { name: opp.name, deck: toDeckList(opp.deck), avatar: opp.avatar, sleeve: opp.sleeve, control: opp.difficulty, title: opp.deck.archetype },
    ];
    const setup: MatchSetup = {
      sides,
      bestOf: 3,
      playmat: mat,
      oppPlaymat: mat,
      caption: `Edison Invitational · ${ROUND_LABELS[ri]} – vs ${opp.name}`,
      requireWinner: true,
      stats: { deckKey: me.deck.id, deckName: me.deck.name },
      resume: { kind: 'invitational', key: duelKey(m), route: 'invitational', params: {} },
    };
    try {
      const outcome = await runMatch(setup);
      const won = outcome.result === 'a';
      lastReport = reportYours(r, outcome.games, won, progress);
      saveProgress(progress);
      saveRun(r);
      const wa = outcome.games.filter((g) => g.winner === 0).length;
      const wb = outcome.games.filter((g) => g.winner === 1).length;
      recordMatch({ date: Date.now(), deckName: me.deck.name, oppName: opp.name, oppDeck: opp.deck.name, result: won ? 'W' : 'L', score: `${wa}-${wb}`, context: `Edison Invitational · ${ROUND_LABELS[ri]}` });
      showResults({
        setup,
        outcome,
        human: 0,
        context: `Edison Invitational · ${ROUND_LABELS[ri]}`,
        actions: [{ label: won && ri === ROUND_COUNT - 1 ? 'Lift the trophy' : 'Back to the bracket', variant: won ? 'gold' : 'primary', icon: won ? 'trophy' : 'bracket', onClick: () => go('invitational', {}, { replace: true }) }],
      });
    } finally {
      busy = false;
    }
  }

  function autoMine() {
    lastReport = autoPlayYours(r, progress);
    saveProgress(progress);
    saveRun(r);
    toast(lastReport.youWon ? `Auto-play: you beat ${lastReport.opponent?.name}.` : `Auto-play: ${lastReport.opponent?.name} eliminates you.`, lastReport.youWon ? 'success' : 'info');
    redraw();
    toTop();
  }

  async function concede() {
    if (!(await confirmDialog('Concede this match?', 'You lose the match 0-2 and are eliminated. You keep the prizes you have earned.', 'Concede', true))) return;
    lastReport = reportYours(r, [], false, progress);
    saveProgress(progress);
    saveRun(r);
    redraw();
    toTop();
  }

  async function forfeit() {
    if (!(await confirmDialog('Withdraw from the event?', 'Your current match is conceded and the bracket plays out without you. You keep the prizes you have earned.', 'Withdraw', true))) return;
    if (pendingMatch(r)) reportYours(r, [], false, progress);
    finishOut();
  }

  function finishOut() {
    playOut(r, progress);
    saveProgress(progress);
    saveRun(r);
    redraw();
    toTop();
  }

  function leave() {
    clearActiveRun();
    go('invitational', {}, { replace: true });
  }

  redraw();
  if (autoResume) {
    if (saved) setTimeout(() => void playMine(), 0);
    else toast('That duel can no longer be resumed.', 'error');
  }
  return { el };
}

/** Home screen banner for the mode. */
export function invitationalBanner() {
  const run = loadActiveRun();
  const p = loadProgress();
  const live = run && run.phase === 'live';
  const sub = live
    ? run.outIn != null
      ? 'Eliminated · follow the bracket to the Final'
      : `In progress · ${ROUND_LABELS[roundIndex(run)]}`
    : run?.phase === 'done'
      ? 'Final standings are in'
      : p.titles
        ? `Top 32 · real decklists · ${p.titles} title${p.titles === 1 ? '' : 's'}`
        : 'Top 32 · real decklists · by invitation';
  return h(
    'button',
    { type: 'button', class: 'inv-home', 'data-test': 'home-invitational', onclick: () => go('invitational') },
    h('div', { class: 'inv-hero-photo', 'aria-hidden': 'true' }),
    emblem('inv-emblem inv-emblem--home'),
    h('span', { class: 'inv-home-text' }, h('span', { class: 'inv-kicker' }, 'The Edison'), h('b', null, 'Invitational'), h('span', null, sub)),
    live ? h('span', { class: 'inv-home-badge' }, 'Live') : icon('chevron'),
  );
}
