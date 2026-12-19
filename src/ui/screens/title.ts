// Play tab (route `title`, also `play`): Home. One clear way into a duel (your last deck against a random deck,
// one tap), a duel left in the middle, playing friends, and the banlist, guide and your table at the bottom.
import { LAB } from '../../lab/flag';
import { findCard } from '../../cards';
import { FORBIDDEN, LIMITED, SEMI_LIMITED } from '../../cards/banlist';
import { getSettings, loadJSON } from '../settings';
import { cardArtBackground } from '../cards/images';
import { renderCard } from './ext';
import { artInto, signatureCard } from './components';
import { h, icon } from './dom';
import { go, type Screen } from './nav';
import { friendsLocalsLive } from './friendLocals';
import { getProfile } from './store';
import { loadActiveDuel } from '../duel/resume';
import { resumeDuelCard } from './resumeCard';
import { browserBanner } from './report';
import { lastDeck, quickDuel } from './duelSetup';
import './playHome.css';

export function titleScreen(): Screen {
  const g = getProfile().games;
  const gp = g.w + g.l + g.d;
  const deck = lastDeck();
  const aceName = (deck && signatureCard(deck)) ?? 'Dark Armed Dragon';
  const ace = findCard(aceName) ?? findCard('Dark Armed Dragon');
  const saved = loadJSON<{ persona?: { difficulty?: string }; bestOf?: number }>('edison.duelSetup.v1', {});
  const difficulty = saved.persona?.difficulty ?? getSettings().defaultDifficulty;

  // ---- hero: the title and the Duel button beside the ace of your deck, its artwork glowing behind
  const glow = h('div', { class: 'hm-glow', 'aria-hidden': 'true' });
  const bg = cardArtBackground(aceName);
  if (bg) glow.style.backgroundImage = bg;

  const duel = loadActiveDuel();
  const hero = h(
    'section',
    { class: 'hm-hero' },
    h(
      'div',
      { class: 'hm-copy' },
      h('div', { class: 'hm-eyebrow' }, LAB ? 'Edison Lab' : 'Edison Format · April 2010'),
      h('h1', { class: 'hm-title' }, 'Edison'),
      h('p', { class: 'hm-sub' }, 'Duel the decks that defined SJC Edison, under the March 2010 list.'),
      duel ? resumeDuelCard(duel, { showMode: true, cls: 'hm-resume' }) : null,
      h(
        'div',
        { class: 'hm-actions' },
        h('button', { type: 'button', class: 'hm-cta', 'data-test': 'home-duel', onclick: () => void quickDuel() }, icon('swords'), h('span', null, 'Duel')),
        h('button', { type: 'button', class: 'hm-ghost', 'data-test': 'home-choose', onclick: () => go('duel') }, 'Choose decks'),
      ),
      h(
        'p',
        { class: 'hm-match' },
        deck
          ? [h('b', null, deck.name), ` vs a random meta deck · ${difficulty[0].toUpperCase()}${difficulty.slice(1)} AI${saved.bestOf === 3 ? ' · Bo3' : ''}`]
          : ['A random meta deck vs a random meta deck · ', `${difficulty[0].toUpperCase()}${difficulty.slice(1)} AI`],
      ),
      gp ? h('p', { class: 'hm-record' }, `${g.w}–${g.l}${g.d ? `–${g.d}` : ''} all time`) : null,
    ),
    ace
      ? h(
          'div',
          { class: 'hm-stage' },
          h('button', { type: 'button', class: 'hm-ace', 'aria-label': `${deck?.name ?? 'Choose a deck'}: choose decks`, onclick: () => go('duel') }, renderCard(ace, { size: 'lg' })),
        )
      : null,
  );

  // ---- with friends
  const fl = friendsLocalsLive();
  const flLive = !!fl && fl.phase !== 'done';
  const friends = h(
    'section',
    { class: 'hm-section' },
    h('h2', { class: 'hm-h' }, 'With friends'),
    h(
      'div',
      { class: 'hm-grid' },
      modeTile('friend', 'Play a friend', 'Online, with a room code', 'Elemental HERO Stratos'),
      modeTile(
        'friend-locals',
        'Friends Locals',
        flLive ? `In progress · ${fl!.phase === 'lobby' ? 'lobby' : fl!.phase === 'swiss' ? `round ${fl!.rounds.length} of ${fl!.swissRounds}` : 'top cut'}` : 'A Swiss tournament for 3–8 friends',
        'Black Rose Dragon',
        flLive ? 'Live' : undefined,
      ),
    ),
  );

  // ---- the banlist, the guide and your table
  const link = (label: string, sub: string, ic: Parameters<typeof icon>[0], onclick: () => void, test?: string) =>
    h('button', { type: 'button', class: 'hm-link', 'data-test': test, onclick }, icon(ic), h('span', null, h('b', null, label), h('small', null, sub)));
  const links = h(
    'section',
    { class: 'hm-links' },
    link('Banlist', `March 2010 · ${FORBIDDEN.length} / ${LIMITED.length} / ${SEMI_LIMITED.length}`, 'warn', () => go('rules', { tab: 'banlist' }), 'home-banlist'),
    link('Guide', 'How the app works', 'info', () => go('guide'), 'home-guide'),
    link('Your table', 'Mat, sleeves, name', 'cards', () => go('customize')),
  );

  const el = h(
    'div',
    { class: 'hm', tabindex: '-1' },
    glow,
    h('button', { type: 'button', class: 'hm-gear', 'aria-label': 'Settings', 'data-test': 'home-settings', onclick: () => go('settings') }, icon('gear')),
    h('div', { class: 'hm-wrap' }, hero, browserBanner(), friends, links, h('p', { class: 'hm-foot' }, 'Fan-made, non-commercial simulator. Not affiliated with the card game’s publisher.')),
  );
  return { el };
}

/** Card-art tile. */
export function modeTile(route: string, label: string, sub: string, art: string, badge?: string, params?: Record<string, string>) {
  const bg = h('div', { class: 'home-tile-art' });
  artInto(bg, art);
  return h(
    'button',
    { type: 'button', class: 'home-tile', onclick: () => go(route, params) },
    bg,
    h('div', { class: 'home-tile-shade' }),
    badge ? h('span', { class: 'home-badge' }, badge) : null,
    h('span', { class: 'home-tile-text' }, h('b', null, label), h('span', null, sub)),
  );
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
