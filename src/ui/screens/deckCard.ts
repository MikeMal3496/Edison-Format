// The deck card shared by Home's "Play as" row and the Duel vs AI deck picker: the deck's artwork, a tier or
// placing badge, its name, and on a laptop a tilt toward the cursor with a glare. Artwork loads when the card
// scrolls near the screen, so a grid of a hundred lists stays light.
import { cardArtBackground } from '../cards/images';
import { deckEvent, openDecklist, signatureCard } from './components';
import { h, icon } from './dom';
import type { DeckInfo } from './store';
import './playHome.css';

let io: IntersectionObserver | null = null;
function lazyArt(el: HTMLElement, cardName: string | undefined) {
  const bg = cardArtBackground(cardName);
  if (!bg) return;
  if (typeof IntersectionObserver === 'undefined') {
    el.style.backgroundImage = bg;
    return;
  }
  el.dataset.bg = bg;
  io ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const t = e.target as HTMLElement;
        if (t.dataset.bg) t.style.backgroundImage = t.dataset.bg;
        delete t.dataset.bg;
        io!.unobserve(t);
      }
    },
    { rootMargin: '300px' },
  );
  io.observe(el);
}

/** A deck's headline and second line: a tournament list shows its archetype and placing, not the list's name. */
export function deckLabel(d: DeckInfo): { title: string; sub: string; badge: string } {
  const ev = deckEvent(d);
  if (ev) return { title: d.archetype, sub: `${ev.place} · ${ev.name}`, badge: ev.place };
  if (d.ref.kind === 'custom') return { title: d.name, sub: d.archetype || 'Your deck', badge: 'Yours' };
  return { title: d.name, sub: d.archetype, badge: `Tier ${d.tier}` };
}

export function deckCard(d: DeckInfo, opts: { onclick: () => void; selected?: boolean; info?: boolean }) {
  const art = h('span', { class: 'hm-deck-art', 'aria-hidden': 'true' });
  lazyArt(art, signatureCard(d));
  const { title, sub, badge } = deckLabel(d);
  const btn = h(
    'button',
    { type: 'button', class: ['hm-deck-btn', opts.selected && 'is-selected'], style: { '--deck': d.color }, 'aria-label': `${title}, ${sub}`, 'aria-pressed': opts.selected ? 'true' : undefined, onclick: opts.onclick },
    art,
    h('span', { class: 'hm-deck-tier' }, badge),
    opts.selected
      ? h('span', { class: 'hm-deck-check', 'aria-hidden': 'true' }, icon('check'))
      : h('span', { class: 'hm-deck-play', 'aria-hidden': 'true' }, icon('play')),
    h('span', { class: 'hm-deck-text' }, h('b', null, title), h('small', null, sub)),
    h('span', { class: 'hm-glare', 'aria-hidden': 'true' }),
  );
  if (opts.info) {
    // the decklist: a small button on the card, and a right click / long press anywhere on it
    const list = h('span', {
      role: 'button',
      tabindex: '0',
      class: 'hm-deck-info',
      title: 'See the decklist',
      'aria-label': `See the ${title} decklist`,
      onclick: (e: Event) => {
        e.stopPropagation();
        openDecklist(d);
      },
    }, icon('list'));
    btn.appendChild(list);
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      openDecklist(d);
    });
  }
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

/** The AI's name in a duel, the results and the match history: its difficulty ("Hard AI"), no made-up person. */
export const aiName = (difficulty: string) => `${difficulty[0].toUpperCase()}${difficulty.slice(1)} AI`;
