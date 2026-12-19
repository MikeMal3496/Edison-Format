// "Duel vs AI": the one-tap quick duel from Home (your last deck against a random deck), the setup screen for
// choosing decks, difficulty and format, and the match itself with Rematch / New opponent.
import type { Difficulty } from '../../ai/ai';
import { PREMADE_DECKS } from '../../decks';
import type { DuelSide } from '../duel/api';
import { getSettings, loadJSON, saveJSON } from '../settings';
import { artInto, deckGroups, newPersona, signatureCard, type DeckGroup, type PersonaState } from './components';
import { aiName, deckCard, deckLabel } from './deckCard';
import './duelSetup.css';
import { confirmDialog, h, icon, segmented, toast } from './dom';
import { SLEEVES } from './ext';
import { runMatch, setupFromSaved, type MatchSetup } from './match';
import { clearActiveDuel, loadActiveDuel } from '../duel/resume';
import { frame, go, type Screen } from './nav';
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
  // which side the deck grid is choosing for, and which group of decks it shows
  let target: 'mine' | 'opp' = st.myDeck ? 'opp' : 'mine';
  const groups = deckGroups(decks).filter((g) => g.decks.length);
  let tab: DeckGroup['key'] = groups.some((g) => g.key === 'archetypes') ? 'archetypes' : groups[0]?.key ?? 'archetypes';

  // ---- the matchup: your deck against the opponent's, each a big card that picks what the grid chooses for
  const match = h('section', { class: 'ds-match', 'aria-label': 'Matchup' });
  const slot = (side: 'mine' | 'opp') => {
    const d = deckFromKey(side === 'mine' ? st.myDeck : st.oppDeck);
    const art = h('span', { class: 'ds-slot-art', 'aria-hidden': 'true' });
    if (d) artInto(art, signatureCard(d));
    const lbl = d ? deckLabel(d) : null;
    const who = side === 'mine' ? 'Your deck' : `Opponent · ${aiName(st.persona.difficulty)}`;
    const name = lbl ? lbl.title : side === 'mine' ? 'Choose a deck' : 'Random meta deck';
    const sub = lbl ? lbl.sub : side === 'mine' ? 'Pick one below' : 'A new one every duel';
    return h(
      'button',
      {
        type: 'button',
        class: ['ds-slot', `ds-slot--${side}`, target === side && 'is-active', !d && 'is-empty'],
        style: d ? { '--deck': d.color } : undefined,
        'aria-pressed': target === side ? 'true' : 'false',
        onclick: () => {
          target = side;
          draw();
        },
      },
      art,
      d ? null : h('span', { class: 'ds-slot-mystery', 'aria-hidden': 'true' }, side === 'mine' ? icon('plus') : '?'),
      h('span', { class: 'ds-slot-text' }, h('small', null, who), h('b', null, name), h('span', null, sub)),
      h('span', { class: 'ds-slot-edit' }, target === side ? 'Choosing' : 'Change'),
    );
  };

  // ---- the deck grid
  const grid = h('div', { class: 'ds-grid' });
  const head = h('div', { class: 'ds-head' });
  const pick = (d: DeckInfo | null) => {
    if (target === 'mine') {
      if (!d) return;
      st.myDeck = d.key;
      target = 'opp';
    } else st.oppDeck = d?.key ?? null;
    persist();
    draw();
    if (target === 'opp' && d) match.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const drawGrid = () => {
    const chosen = target === 'mine' ? st.myDeck : st.oppDeck;
    const g = groups.find((x) => x.key === tab) ?? groups[0];
    const random =
      target === 'opp'
        ? h(
            'button',
            { type: 'button', class: ['hm-deck-btn', 'ds-random', !st.oppDeck && 'is-selected'], onclick: () => pick(null) },
            h('span', { class: 'ds-random-icon', 'aria-hidden': 'true' }, icon('dice')),
            !st.oppDeck ? h('span', { class: 'hm-deck-check', 'aria-hidden': 'true' }, icon('check')) : null,
            h('span', { class: 'hm-deck-text' }, h('b', null, 'Random'), h('small', null, 'A meta deck, new every duel')),
          )
        : null;
    grid.replaceChildren(
      ...(random ? [random as HTMLElement] : []),
      ...(g?.decks ?? []).map((d) => deckCard(d, { onclick: () => pick(d), selected: d.key === chosen, info: true })),
      ...(g?.key === 'mine' && target === 'mine'
        ? [h('button', { type: 'button', class: ['hm-deck-btn', 'ds-random'], onclick: () => go('deck-builder') }, h('span', { class: 'ds-random-icon', 'aria-hidden': 'true' }, icon('plus')), h('span', { class: 'hm-deck-text' }, h('b', null, 'New deck'), h('small', null, 'Open the deck builder')))]
        : []),
    );
    head.replaceChildren(
      h('h2', null, target === 'mine' ? 'Choose your deck' : 'Choose the opponent’s deck'),
      groups.length <= 1
        ? ''
        : h(
            'div',
            { class: 'ds-tabs', role: 'tablist' },
            ...groups.map((x) =>
              h(
                'button',
                { type: 'button', role: 'tab', class: ['ds-tab', x.key === tab && 'on'], 'aria-selected': x.key === tab ? 'true' : 'false', onclick: () => ((tab = x.key), drawGrid()) },
                x.key === 'archetypes' ? 'Meta' : x.key === 'winners' ? 'Tournament lists' : 'Your decks',
                h('span', null, String(x.decks.length)),
              ),
            ),
          )
    );
  };
  const draw = () => {
    match.replaceChildren(slot('mine'), h('span', { class: 'hm-vs-badge ds-vs', 'aria-hidden': 'true' }, 'VS'), slot('opp'));
    drawGrid();
    duelBtn.disabled = !st.myDeck;
  };

  // ---- the bar: difficulty, format and Duel
  const duelBtn = h('button', { type: 'button', class: 'hm-cta ds-cta', 'data-test': 'setup-duel', onclick: () => void start() }, icon('swords'), h('span', null, 'Duel'), h('kbd', { class: 'hm-kbd', 'aria-hidden': 'true' }, '↵')) as HTMLButtonElement;
  const bar = h(
    'div',
    { class: 'ds-bar' },
    h(
      'div',
      { class: 'ds-opts' },
      segmented<Difficulty>(
        [
          { value: 'easy', label: 'Easy', hint: 'Makes mistakes, plays loosely' },
          { value: 'normal', label: 'Normal', hint: 'Thinks a few plays ahead' },
          { value: 'hard', label: 'Hard', hint: 'Reads your set cards, plans two turns ahead' },
        ],
        st.persona.difficulty,
        (v) => ((st.persona.difficulty = v), persist(), draw()),
        'AI difficulty',
      ),
      segmented<1 | 3>(
        [
          { value: 1, label: 'Single', hint: 'One game' },
          { value: 3, label: 'Best of 3', hint: 'First to two wins' },
        ],
        st.bestOf,
        (v) => ((st.bestOf = v), persist()),
        'Match format',
      ),
    ),
    duelBtn,
  );

  let starting = false;
  async function start() {
    const mine = deckFromKey(st.myDeck);
    if (!mine) {
      target = 'mine';
      draw();
      return toast('Choose your deck first.', 'error');
    }
    if (starting) return;
    starting = true;
    try {
      if (!(await confirmDeckProblems(mine))) return;
      const randomOpp = !deckFromKey(st.oppDeck);
      const opp = deckFromKey(st.oppDeck) ?? randomPremade(mine.ref.kind === 'premade' ? mine.ref.id : undefined);
      if (!opp) return void toast('No opponent decks are available yet.', 'error');
      await playVsAI(mine, opp, { ...st.persona }, st.bestOf, randomOpp);
    } finally {
      starting = false;
    }
  }

  const body = h('div', { class: 'ds' }, match, h('section', { class: 'ds-picker' }, head, grid), bar);
  const el = frame('Duel vs AI', { cls: 'ds-screen', compact: true, backTo: () => go('title'), backLabel: 'Play' }, body);
  draw();
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const a = document.activeElement;
    if (a && a !== document.body && a.closest('button, a, input, textarea, select, [contenteditable], [role=button]')) return;
    if (document.querySelector('.modal-backdrop, .dlg-layer.is-open')) return;
    e.preventDefault();
    void start();
  };
  document.addEventListener('keydown', onKey);
  return { el, dispose: () => document.removeEventListener('keydown', onKey) };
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

/** The opponent deck you chose (null: a random meta deck each duel). */
export function lastOpp(): DeckInfo | null {
  const saved = loadJSON<Partial<DuelSetupState>>(SETUP_KEY, {});
  return deckFromKey(saved.oppDeck ?? null);
}

/** Choose the opponent's deck (null: random), kept for Home and the setup screen. */
export function setOpp(key: string | null) {
  saveJSON(SETUP_KEY, { ...loadJSON<Partial<DuelSetupState>>(SETUP_KEY, {}), oppDeck: key });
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
  // the opponent you picked on Home, else a random meta deck
  const chosen = deckFromKey(saved.oppDeck ?? null);
  const opp = chosen ?? randomPremade(mine.ref.kind === 'premade' ? mine.ref.id : undefined);
  if (!opp) return go('duel');
  const persona = newPersona(saved.persona?.difficulty ?? getSettings().defaultDifficulty);
  await playVsAI(mine, opp, persona, saved.bestOf === 3 ? 3 : 1, !chosen);
}

export async function playVsAI(mine: DeckInfo, opp: DeckInfo, persona: PersonaState, bestOf: 1 | 3, randomOpp = false) {
  const s = getSettings();
  const sides: [DuelSide, DuelSide] = [
    { name: s.playerName, deck: toDeckList(mine), avatar: s.avatar, sleeve: s.sleeve, control: 'human', title: mine.name },
    { name: aiName(persona.difficulty), deck: toDeckList(opp), avatar: persona.avatar, sleeve: randomSleeve(), control: persona.difficulty, title: opp.name },
  ];
  const meta: VsAIMeta = { mine: mine.key, mineName: mine.name, opp: opp.key, oppName: opp.name, persona: { ...persona }, randomOpp };
  const setup: MatchSetup = {
    sides,
    bestOf,
    caption: `vs ${aiName(persona.difficulty)} (${opp.name})`,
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
  recordMatch({ date: Date.now(), deckName: m.mineName, oppName: aiName(persona.difficulty), oppDeck: m.oppName, result: res, score: `${wa}-${wb}`, context: 'Duel vs AI' });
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
