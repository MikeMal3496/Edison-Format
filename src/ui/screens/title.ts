// Play tab (route `title`, also `play`): Home. Built around the next duel: one panel shows your deck against a
// random meta deck with the Duel button (Enter starts it on a keyboard), a row of meta decks to play as in one
// click, and playing friends, the banlist, the guide and your table below.
import { LAB } from '../../lab/flag';
import { findCard } from '../../cards';
import { FORBIDDEN, LIMITED, SEMI_LIMITED } from '../../cards/banlist';
import { getSettings, loadJSON } from '../settings';
import { cardArtBackground } from '../cards/images';
import { renderCard } from './ext';
import { artInto, deckEvent, signatureCard } from './components';
import { h, icon } from './dom';
import { go, type Screen } from './nav';
import { friendsLocalsLive } from './friendLocals';
import { allDeckInfos, getProfile, type DeckInfo } from './store';
import { loadActiveDuel } from '../duel/resume';
import { resumeDuelCard } from './resumeCard';
import { browserBanner } from './report';
import { lastDeck, quickDuel } from './duelSetup';
import './playHome.css';

type IconName = Parameters<typeof icon>[0];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function titleScreen(): Screen {
  const g = getProfile().games;
  const gp = g.w + g.l + g.d;
  const deck = lastDeck();
  const aceName = (deck && signatureCard(deck)) ?? 'Dark Armed Dragon';
  const ace = findCard(aceName) ?? findCard('Dark Armed Dragon');
  const saved = loadJSON<{ persona?: { difficulty?: string }; bestOf?: number }>('edison.duelSetup.v1', {});
  const difficulty = saved.persona?.difficulty ?? getSettings().defaultDifficulty;
  let starting = false;
  const start = (key?: string) => {
    if (starting) return;
    starting = true;
    void quickDuel(key).finally(() => (starting = false));
  };

  // ---- top bar
  // the logo: Krebons' artwork (a small art crop), falling back to the gradient tile if it cannot load
  const logo = h('span', { class: 'hm-logo', 'aria-hidden': 'true' });
  const krebons = cardArtBackground('Krebons');
  if (krebons) logo.style.backgroundImage = krebons;
  const top = h(
    'header',
    { class: 'hm-top' },
    h('div', { class: 'hm-brand' }, logo, h('b', null, LAB ? 'Edison Lab' : 'Edison')),
    h(
      'button',
      { type: 'button', class: 'hm-pill', 'data-test': 'home-banlist', onclick: () => go('rules', { tab: 'banlist' }) },
      h('span', { class: 'hm-dot', 'aria-hidden': 'true' }),
      'March 2010 list',
    ),
    h('span', { class: 'hm-spacer' }),
    gp ? h('span', { class: 'hm-record', title: 'Your record, all time' }, h('b', null, `${g.w}–${g.l}${g.d ? `–${g.d}` : ''}`), ' W–L') : null,
    h('button', { type: 'button', class: 'hm-icon-btn', 'aria-label': 'Settings', 'data-test': 'home-settings', onclick: () => go('settings') }, icon('gear')),
  );

  // ---- the next duel: your deck against a random meta deck. A tournament list's name carries its pilot
  // ("Lightsworn Chaos (conor zhou)"): the headline is the deck, the pilot and placing go on the line under it.
  const ev = deck ? deckEvent(deck) : undefined;
  const title = deck ? (ev ? deck.archetype : deck.name) : 'Jump in';
  const byline = ev ? `Tournament list · ${ev.place} at ${ev.name}` : null;
  const art = h('div', { class: 'hm-next-art', 'aria-hidden': 'true' });
  const bg = cardArtBackground(aceName);
  if (bg) art.style.backgroundImage = bg;
  const chips: [IconName, string][] = [
    ['dice', deck ? 'vs a random meta deck' : 'Random deck vs random deck'],
    ['robot', `${cap(difficulty)} AI`],
    ['cards', saved.bestOf === 3 ? 'Best of 3' : 'Single game'],
  ];
  const next = h(
    'section',
    { class: 'hm-next', 'aria-label': 'Next duel', style: { '--deck': deck?.color ?? '#e2553a' } },
    art,
    h('div', { class: 'hm-next-shade', 'aria-hidden': 'true' }),
    h(
      'div',
      { class: 'hm-next-body' },
      h('span', { class: 'hm-eyebrow' }, 'Next duel'),
      h('h1', { class: ['hm-deck', title.length > 16 && 'hm-deck--long'] }, title),
      byline ? h('p', { class: 'hm-byline' }, byline) : null,
      h('div', { class: 'hm-chips' }, ...chips.map(([ic, c]) => h('span', { class: 'hm-chip' }, icon(ic), c))),
      h(
        'div',
        { class: 'hm-actions' },
        h(
          'button',
          { type: 'button', class: 'hm-cta', 'data-test': 'home-duel', onclick: () => start() },
          icon('swords'),
          h('span', null, 'Duel'),
          h('kbd', { class: 'hm-kbd', 'aria-hidden': 'true' }, '↵'),
        ),
        h('button', { type: 'button', class: 'hm-ghost', 'data-test': 'home-choose', onclick: () => go('duel') }, deck ? 'Change decks' : 'Choose decks'),
      ),
    ),
    ace
      ? h(
          'div',
          { class: 'hm-vs', 'aria-hidden': 'true' },
          h('div', { class: 'hm-vs-me' }, renderCard(ace, { size: 'lg' }), h('span', { class: 'hm-foil' })),
          h('span', { class: 'hm-vs-badge' }, 'VS'),
          h('div', { class: 'hm-vs-them' }, h('span', null, '?')),
        )
      : null,
  );

  // ---- play as: the meta decks, one click into a duel with that deck
  const meta = allDeckInfos()
    .filter((d) => d.ref.kind === 'premade' && !deckEvent(d) && d.tier <= 2)
    .sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
  const playAs = h(
    'section',
    { class: 'hm-section' },
    h('div', { class: 'hm-head' }, h('h2', null, 'Play as'), h('button', { type: 'button', class: 'hm-more', onclick: () => go('duel') }, 'All decks', icon('chevron'))),
    h('div', { class: 'hm-decks' }, ...meta.map((d) => deckButton(d, () => start(d.key)))),
  );

  // ---- with friends, and the rest
  const fl = friendsLocalsLive();
  const flLive = !!fl && fl.phase !== 'done';
  const row = (ic: IconName, label: string, sub: string, onclick: () => void, opts: { test?: string; badge?: string } = {}) =>
    h(
      'button',
      { type: 'button', class: 'hm-row', 'data-test': opts.test, onclick },
      h('span', { class: 'hm-row-icon' }, icon(ic)),
      h('span', { class: 'hm-row-text' }, h('b', null, label), h('small', null, sub)),
      opts.badge ? h('span', { class: 'hm-live' }, opts.badge) : null,
      icon('chevron'),
    );
  const lower = h(
    'div',
    { class: 'hm-cols' },
    h(
      'section',
      { class: 'hm-section' },
      h('div', { class: 'hm-head' }, h('h2', null, 'With friends')),
      h(
        'div',
        { class: 'hm-list' },
        row('user', 'Play a friend', 'Online, with a room code', () => go('friend')),
        row(
          'bracket',
          'Friends Locals',
          flLive ? `In progress · ${fl!.phase === 'lobby' ? 'lobby' : fl!.phase === 'swiss' ? `round ${fl!.rounds.length} of ${fl!.swissRounds}` : 'top cut'}` : 'A Swiss tournament for 3–8 friends',
          () => go('friend-locals'),
          { badge: flLive ? 'Live' : undefined },
        ),
      ),
    ),
    h(
      'section',
      { class: 'hm-section' },
      h('div', { class: 'hm-head' }, h('h2', null, 'The format')),
      h(
        'div',
        { class: 'hm-list' },
        row('warn', 'Banlist', `March 2010 · ${FORBIDDEN.length} forbidden · ${LIMITED.length} limited · ${SEMI_LIMITED.length} semi`, () => go('rules', { tab: 'banlist' })),
        row('info', 'Guide', 'How the app works', () => go('guide'), { test: 'home-guide' }),
        row('palette', 'Your table', 'Mat, sleeves and name', () => go('customize')),
      ),
    ),
  );

  const duel = loadActiveDuel();
  const el = h(
    'div',
    { class: 'hm', tabindex: '-1' },
    h(
      'div',
      { class: 'hm-wrap' },
      top,
      browserBanner(),
      duel ? resumeDuelCard(duel, { showMode: true, cls: 'hm-resume' }) : null,
      next,
      playAs,
      lower,
      h('p', { class: 'hm-foot' }, 'Fan-made, non-commercial simulator. Not affiliated with the card game’s publisher.'),
    ),
  );

  // Enter starts the duel (a keyboard on a laptop), unless something else has focus
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const a = document.activeElement;
    if (a && a !== document.body && a !== el && a.closest('button, a, input, textarea, select, [contenteditable]')) return;
    if (document.querySelector('.modal-backdrop, .dlg-layer.is-open')) return;
    e.preventDefault();
    start();
  };
  document.addEventListener('keydown', onKey);
  return { el, dispose: () => document.removeEventListener('keydown', onKey) };
}

function deckButton(d: DeckInfo, onclick: () => void) {
  const art = h('span', { class: 'hm-deck-art', 'aria-hidden': 'true' });
  artInto(art, signatureCard(d));
  const btn = h(
    'button',
    { type: 'button', class: 'hm-deck-btn', style: { '--deck': d.color }, 'aria-label': `Duel as ${d.name}`, onclick },
    art,
    h('span', { class: 'hm-deck-tier' }, `Tier ${d.tier}`),
    h('span', { class: 'hm-deck-play', 'aria-hidden': 'true' }, icon('play')),
    h('span', { class: 'hm-deck-text' }, h('b', null, d.name), h('small', null, d.archetype)),
    h('span', { class: 'hm-glare', 'aria-hidden': 'true' }),
  );
  // tilt toward the cursor (a mouse only; touch screens just tap)
  btn.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = btn.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    btn.style.setProperty('--rx', `${((0.5 - y) * 10).toFixed(2)}deg`);
    btn.style.setProperty('--ry', `${((x - 0.5) * 12).toFixed(2)}deg`);
    btn.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
    btn.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
  });
  btn.addEventListener('pointerleave', () => {
    for (const k of ['--rx', '--ry', '--gx', '--gy']) btn.style.removeProperty(k);
  });
  return btn;
}

/** Home row under the banlist (same style): the in-app Guide. Also shown on How to Play. */
export function guideCard(): HTMLElement {
  return h(
    'section',
    { class: 'rn-card rn-card--guide', 'aria-label': 'Guide' },
    h(
      'button',
      { type: 'button', class: 'rn-open', 'data-test': 'home-guide', onclick: () => go('guide') },
      h('span', { class: 'rn-icon' }, icon('info')),
      h('span', { class: 'rn-text' }, h('b', null, 'Guide · How the app works'), h('small', null, 'Getting around, duels, playing friends, where the rules come from')),
      icon('chevron'),
    ),
  );
}
