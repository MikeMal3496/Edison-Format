// Home's opponent picker: tap the mystery card on the Next duel panel, pick the deck the AI plays (or Random).
import { deckGroups, type DeckGroup } from './components';
import { h, icon, modal } from './dom';
import { allDeckInfos, type DeckInfo } from './store';
import { deckCard } from './deckCard';
import './duelSetup.css';

export function openOppPicker(current: string | null, onPick: (d: DeckInfo | null) => void) {
  const groups = deckGroups(allDeckInfos()).filter((g) => g.decks.length);
  let tab: DeckGroup['key'] = groups.some((g) => g.key === 'archetypes') ? 'archetypes' : groups[0]?.key ?? 'archetypes';
  const grid = h('div', { class: 'ds-grid op-grid' });
  const tabs = h('div', { class: 'ds-tabs', role: 'tablist' });
  let handle: { close: () => void } | null = null;
  const choose = (d: DeckInfo | null) => {
    onPick(d);
    handle?.close();
  };
  const draw = () => {
    tabs.replaceChildren(
      ...groups.map((x) =>
        h(
          'button',
          { type: 'button', role: 'tab', class: ['ds-tab', x.key === tab && 'on'], 'aria-selected': x.key === tab ? 'true' : 'false', onclick: () => ((tab = x.key), draw()) },
          x.key === 'archetypes' ? 'Meta' : x.key === 'winners' ? 'Tournament lists' : 'Your decks',
          h('span', null, String(x.decks.length)),
        ),
      ),
    );
    const g = groups.find((x) => x.key === tab);
    grid.replaceChildren(
      h(
        'button',
        { type: 'button', class: ['hm-deck-btn', 'ds-random', !current && 'is-selected'], 'data-test': 'opp-random', onclick: () => choose(null) },
        h('span', { class: 'ds-random-icon', 'aria-hidden': 'true' }, icon('dice')),
        h('span', { class: 'hm-deck-text' }, h('b', null, 'Random'), h('small', null, 'A meta deck, new every duel')),
      ),
      ...(g?.decks ?? []).map((d) => deckCard(d, { onclick: () => choose(d), selected: d.key === current })),
    );
  };
  draw();
  handle = modal('Choose your opponent', h('div', { class: 'op-body' }, tabs, grid), [], { wide: true, cls: 'op-modal' });
}
