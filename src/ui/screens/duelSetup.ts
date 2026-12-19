// "Duel vs AI": the one-tap quick duel from Home (your last deck against a random deck), the setup screen for
// choosing decks, difficulty and format, and the match itself with Rematch / New opponent.
import type { Difficulty } from '../../ai/ai';
import { PREMADE_DECKS } from '../../decks';
import type { DuelSide } from '../duel/api';
import { getSettings, loadJSON, saveJSON } from '../settings';
import { ctaButton, deckArt, deckCarousel, deckGroups, deckShelf, linkButton, lobbySection, newPersona, opponentEditor, stickyBar, type PersonaState } from './components';
import { confirmDialog, h, icon, segmented, toast } from './dom';
import { SLEEVES } from './ext';
import { runMatch, setupFromSaved, type MatchSetup } from './match';
import { clearActiveDuel, loadActiveDuel } from '../duel/resume';
import { frame, go, scrollToTop, type Screen } from './nav';
import { showResults } from './results';
import { allDeckInfos, premadeInfo, recordMatch, resolveDeck, toDeckList, type DeckInfo } from './store';

const SETUP_KEY = 'edison.duelSetup.v1';

interface DuelSetupState {
  myDeck: string | null;
  oppDeck: string | null; // null = random
  persona: PersonaState;
  bestOf: 1 | 3;
}

const TIER_W: Record<number, number> = { 1: 5, 2: 3, 3: 1.5 };
export function randomPremade(exclude?: string): DeckInfo | null {
  const pool = PREMADE_DECKS.filter((d) => d.id !== exclude);
  const list = pool.length ? pool : PREMADE_DECKS;
  if (!list.length) return null;
  const total = list.reduce((a, d) => a + TIER_W[d.tier], 0);
  let r = Math.random() * total;
  for (const d of list) {
    r -= TIER_W[d.tier];
    if (r <= 0) return premadeInfo(d);
  }
  return premadeInfo(list[list.length - 1]);
}

export const randomSleeve = () => SLEEVES[Math.floor(Math.random() * SLEEVES.length)]?.id ?? 'classic-red';

function deckFromKey(key: string | null): DeckInfo | null {
  if (!key) return null;
  const [kind, ...rest] = key.split(':');
  return resolveDeck({ kind: kind as 'premade' | 'custom', id: rest.join(':') });
}

/** Ask before playing with an illegal deck. */
export async function confirmDeckProblems(d: DeckInfo) {
  if (!d.problems.length) return true;
  return confirmDialog(
    'Deck is not tournament legal',
    `${d.name} has ${d.problems.length} problem${d.problems.length > 1 ? 's' : ''}: ${d.problems.slice(0, 3).join(' ')}${d.problems.length > 3 ? ' …' : ''} Play anyway?`,
    'Play anyway',
  );
}

export function duelSetupScreen(params: Record<string, string> = {}): Screen {
  if (params.resume === '1') {
    // Home's "Duel in progress" card: pick the saved duel up straight away
    history.replaceState(null, '', '#/duel');
    setTimeout(() => {
      if (!resumeVsAI()) toast('That duel can no longer be resumed.', 'error');
    }, 0);
  }
  const s = getSettings();
  const saved = loadJSON<Partial<DuelSetupState>>(SETUP_KEY, {});
  const decks = allDeckInfos();
  const st: DuelSetupState = {
    myDeck: saved.myDeck && decks.some((d) => d.key === saved.myDeck) ? saved.myDeck : null,
    oppDeck: saved.oppDeck && decks.some((d) => d.key === saved.oppDeck) ? saved.oppDeck : null,
    persona: saved.persona?.name ? { ...saved.persona, difficulty: saved.persona.difficulty ?? s.defaultDifficulty } : newPersona(s.defaultDifficulty),
    bestOf: saved.bestOf === 3 ? 3 : 1,
  };
  const persist = () => saveJSON(SETUP_KEY, st);
  let step: 1 | 2 = 1;

  // ---- step indicator
  const stepBtn = (n: 1 | 2, label: string) =>
    h(
      'button',
      { type: 'button', class: 'flow-step-btn', onclick: () => (n === 1 ? show(1) : st.myDeck ? show(2) : toast('Choose your deck first.', 'error')) },
      h('span', { class: 'flow-num' }, String(n)),
      h('span', null, label),
    );
  const s1 = stepBtn(1, 'Your deck');
  const s2 = stepBtn(2, 'Opponent');
  const steps = h('nav', { class: 'flow-steps', 'aria-label': 'Setup steps' }, s1, h('span', { class: 'flow-line', 'aria-hidden': 'true' }), s2);
  const stage = h('div', { class: 'flow-stage' });

  // ---- step 1: your deck
  function deckStep() {
    const groups = deckGroups(decks);
    const rows = groups.filter((g) => g.decks.length).length;
    return h(
      'div',
      { class: ['flow-pane', rows <= 2 && 'flow-roomy'] },
      ...groups
        .filter((g) => g.decks.length)
        .map((g) =>
          lobbySection(
            g.title,
            g.key === 'mine' ? linkButton('Deck Builder', () => go('deck-builder')) : h('span', { class: 'lob-count' }, String(g.decks.length)),
            deckCarousel(
              g.decks,
              st.myDeck,
              (d) => {
                st.myDeck = d?.key ?? null;
                persist();
                if (d) setTimeout(() => show(2), 140);
              },
              { keepOrder: true, label: `Your deck: ${g.title}`, newDeck: g.key === 'mine' ? () => go('deck-builder') : undefined },
            ),
          ),
        ),
      groups[0].decks.length
        ? null
        : h(
            'button',
            { type: 'button', class: 'home-row flow-build', onclick: () => go('deck-builder') },
            h('span', { class: 'home-row-icon' }, icon('plus')),
            h('span', { class: 'home-row-label' }, 'Build your own deck'),
            icon('chevron'),
          ),
    );
  }

  // ---- step 2: opponent
  const matchup = h('div', { class: 'mu' });
  const drawMatchup = () => {
    const mine = deckFromKey(st.myDeck);
    const opp = deckFromKey(st.oppDeck);
    const side = (d: DeckInfo | null, who: string, name: string, onclick?: () => void) =>
      h(
        onclick ? 'button' : 'div',
        { class: 'mu-side', type: onclick ? 'button' : undefined, onclick, title: onclick ? 'Change your deck' : undefined },
        d ? deckArt(d, 'mu-art') : h('span', { class: 'mu-art mu-art--random' }, icon('dice')),
        h('span', { class: 'mu-text' }, h('span', { class: 'mu-who' }, who), h('b', null, name)),
      );
    matchup.replaceChildren(
      side(mine, 'You', mine?.name ?? 'No deck', () => show(1)),
      h('span', { class: 'mu-vs' }, 'vs'),
      side(opp, st.persona.name, opp?.name ?? 'Random deck'),
    );
  };
  const changed = () => {
    persist();
    drawMatchup();
  };
  function oppStep() {
    drawMatchup();
    return h(
      'div',
      { class: 'flow-pane flow-opp' },
      matchup,
      lobbySection('Opponent deck', null, deckShelf(decks, st.oppDeck, (d) => ((st.oppDeck = d?.key ?? null), changed()), { random: true, label: 'Opponent deck' })),
      h('div', { class: 'lob-group opp-group' }, opponentEditor(st.persona, changed, { hideDifficulty: true })),
      stickyBar(
        h(
          'div',
          { class: 'flow-opts' },
          segmented<Difficulty>(
            [
              { value: 'easy', label: 'Easy', hint: 'Makes mistakes, plays loosely' },
              { value: 'normal', label: 'Normal', hint: 'Thinks a few plays ahead' },
              { value: 'hard', label: 'Hard', hint: 'Reads your set cards, plans two turns ahead' },
            ],
            st.persona.difficulty,
            (v) => ((st.persona.difficulty = v), changed()),
            'AI difficulty',
          ),
          segmented<1 | 3>(
            [
              { value: 1, label: 'Single', hint: 'One game' },
              { value: 3, label: 'Bo3', hint: 'Best of three: first to two wins' },
            ],
            st.bestOf,
            (v) => ((st.bestOf = v), changed()),
            'Match format',
          ),
        ),
        ctaButton('Duel', () => void start(), 'swords'),
      ),
    );
  }

  function show(n: 1 | 2) {
    if (n === 2 && !deckFromKey(st.myDeck)) n = 1;
    const dir = n > step ? 'fwd' : n < step ? 'back' : '';
    step = n;
    const pane = n === 1 ? deckStep() : oppStep();
    if (dir) pane.classList.add(`flow-${dir}`);
    stage.replaceChildren(pane);
    s1.classList.toggle('on', n === 1);
    s2.classList.toggle('on', n === 2);
    s1.classList.toggle('done', n === 2);
    s1.setAttribute('aria-current', n === 1 ? 'step' : 'false');
    s2.setAttribute('aria-current', n === 2 ? 'step' : 'false');
    const lbl = el.querySelector('.frame-back-label');
    if (lbl) lbl.textContent = n === 2 ? 'Deck' : 'Duel';
    el.querySelector('.frame-back')?.setAttribute('aria-label', n === 2 ? 'Back to deck choice' : 'Back to Duel');
    if (dir) scrollToTop();
  }

  async function start() {
    const mine = deckFromKey(st.myDeck);
    if (!mine) return show(1);
    if (!(await confirmDeckProblems(mine))) return;
    const opp = deckFromKey(st.oppDeck) ?? randomPremade();
    if (!opp) return toast('No opponent decks are available yet.', 'error');
    await playVsAI(mine, opp, { ...st.persona }, st.bestOf);
  }

  const el = frame('Duel vs AI', { cls: 'lobby-screen duel-flow', compact: true, backTo: () => (step === 2 ? show(1) : go('title')), backLabel: 'Play' }, steps, stage);
  show(1);
  return {
    el,
    onEscape: () => {
      if (step !== 2) return false;
      show(1);
      return true;
    },
  };
}

interface VsAIMeta {
  mine: string;
  mineName: string;
  opp: string;
  oppName: string;
  persona: PersonaState;
  /** The opponent deck was picked at random: "New opponent" picks another. */
  randomOpp?: boolean;
}

/** The deck you last played (or chose), if it still exists. */
export function lastDeck(): DeckInfo | null {
  const saved = loadJSON<Partial<DuelSetupState>>(SETUP_KEY, {});
  return deckFromKey(saved.myDeck ?? null);
}

/**
 * Home's Duel button: straight into a duel with your last deck against a random deck and a new opponent, at your
 * last difficulty and format. With no deck chosen yet you get a random meta deck too.
 */
export async function quickDuel(deckKey?: string) {
  const saved = loadJSON<Partial<DuelSetupState>>(SETUP_KEY, {});
  // `deckKey`: Home's "Play as" row. First time (no deck yet): a random meta deck, so the very first duel is one
  // click too.
  const mine = deckFromKey(deckKey ?? saved.myDeck ?? null) ?? randomPremade();
  if (!mine) return go('duel');
  if (!(await confirmDeckProblems(mine))) return;
  const opp = randomPremade(mine.ref.kind === 'premade' ? mine.ref.id : undefined);
  if (!opp) return go('duel');
  const persona = newPersona(saved.persona?.difficulty ?? getSettings().defaultDifficulty);
  await playVsAI(mine, opp, persona, saved.bestOf === 3 ? 3 : 1, true);
}

export async function playVsAI(mine: DeckInfo, opp: DeckInfo, persona: PersonaState, bestOf: 1 | 3, randomOpp = false) {
  const s = getSettings();
  const sides: [DuelSide, DuelSide] = [
    { name: s.playerName, deck: toDeckList(mine), avatar: s.avatar, sleeve: s.sleeve, control: 'human', title: mine.name },
    { name: persona.name, deck: toDeckList(opp), avatar: persona.avatar, sleeve: randomSleeve(), control: persona.difficulty, title: opp.name },
  ];
  const meta: VsAIMeta = { mine: mine.key, mineName: mine.name, opp: opp.key, oppName: opp.name, persona: { ...persona }, randomOpp };
  const setup: MatchSetup = {
    sides,
    bestOf,
    caption: `vs ${persona.name} (${opp.name})`,
    stats: { deckKey: mine.key, deckName: mine.name },
    resume: { kind: 'vsai', key: `vsai:${Date.now().toString(36)}`, route: 'duel', meta: meta as unknown as Record<string, unknown> },
  };
  await playVsAISetup(setup);
}

/** Resume the saved Duel vs AI (Home's "Duel in progress" card). False when there is none. */
export function resumeVsAI(): boolean {
  const d = loadActiveDuel();
  if (!d || d.tag.kind !== 'vsai' || !d.tag.meta) return false;
  const setup = setupFromSaved(d);
  if (!setup) {
    clearActiveDuel();
    return false;
  }
  void playVsAISetup(setup);
  return true;
}

async function playVsAISetup(setup: MatchSetup) {
  const m = setup.resume!.meta as unknown as VsAIMeta;
  const { persona } = m;
  const bestOf = setup.bestOf;
  const outcome = await runMatch(setup);
  const res = outcome.result === 'a' ? 'W' : outcome.result === 'b' ? 'L' : 'D';
  const wa = outcome.games.filter((g) => g.winner === 0).length;
  const wb = outcome.games.filter((g) => g.winner === 1).length;
  recordMatch({ date: Date.now(), deckName: m.mineName, oppName: persona.name, oppDeck: m.oppName, result: res, score: `${wa}-${wb}`, context: 'Duel vs AI' });
  // the deck you just played is the one Home's Duel button uses next
  saveJSON(SETUP_KEY, { ...loadJSON<Partial<DuelSetupState>>(SETUP_KEY, {}), myDeck: m.mine });
  const mine = () => deckFromKey(m.mine);
  const rematch = () => {
    const a = mine();
    const b = deckFromKey(m.opp);
    if (a && b) void playVsAI(a, b, persona, bestOf, m.randomOpp);
    else go('duel');
  };
  const nextOpponent = () => {
    const a = mine();
    const b = randomPremade(m.opp.startsWith('premade:') ? m.opp.slice(8) : undefined);
    if (a && b) void playVsAI(a, b, newPersona(persona.difficulty), bestOf, true);
    else go('duel');
  };
  showResults({
    setup,
    outcome,
    human: 0,
    context: `Duel vs AI · ${persona.difficulty[0].toUpperCase() + persona.difficulty.slice(1)}`,
    actions: [
      { label: 'Rematch', variant: 'primary', icon: 'refresh', onClick: rematch },
      { label: 'New opponent', icon: 'dice', onClick: nextOpponent },
      { label: 'Home', icon: 'home', onClick: () => go('title') },
    ],
  });
}
