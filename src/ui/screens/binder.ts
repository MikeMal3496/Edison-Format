// Binder: every card you own, by set (with completion) or by card type, plus the
// Collection-mode switch for deck building and the "trade extras for DP" action.
// It looks and turns like a real side-loading binder: your cover on top (tap to change it), and each section as an
// open binder of 9-pocket pages (3 × 3) whose pages flip over; a missing card is an empty pocket with its name
// pencilled in.
import {
  bestOwnedRarity,
  convertExtras,
  dp,
  getCollection,
  isCollectionMode,
  onCollectionChange,
  ownedCount,
  ownedNames,
  ownedRarities,
  setCollectionMode,
  setCompletion,
  totalOwned,
} from '../../collection';
import { playableSets, rarityRank } from '../../collection/catalog';
import { RARITY_NAMES, RARITY_ORDER, type Rarity } from '../../collection/types';
import { findCard } from '../../cards';
import type { CardData } from '../../engine/card';
import { zoomCard } from '../cards/zoom';
import { getSettings, loadJSON, saveJSON, updateSettings } from '../settings';
import { BINDERS, binderById } from '../theme/binders';
import { button, confirmDialog, h, icon, modal, segmented, toast, toggle } from './dom';
import { haptic } from '../haptics';
import { dpChip, fmtDP, packArt, rarityPill, releaseLabel, foilCard } from './collectionUi';
import { frame, go, type Params, type Screen } from './nav';

type Group = 'set' | 'type';
type Show = 'all' | 'owned' | 'missing' | 'foils';
const PREF_KEY = 'edison.binder.v1';

interface Section {
  key: string;
  title: string;
  sub?: string;
  code?: string;
  names: string[];
  completion?: { owned: number; playable: number; printed: number };
}

/** Two-page spreads from this width up (matches the binder layout in packs.css). */
const WIDE = window.matchMedia('(min-width: 760px)');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

const isExtra = (c: CardData) => !!c.mtypes?.some((t) => t === 'synchro' || t === 'fusion');

export function binderScreen(_params: Params): Screen {
  const pref = loadJSON<{ group: Group; show: Show }>(PREF_KEY, { group: 'set', show: 'all' });
  let group: Group = pref.group;
  let show: Show = pref.show;
  let q = '';

  const chipHost = h('div', { class: 'ps-dp' }, dpChip(dp()));
  const summary = h('div', { class: 'bd-summary' });
  const modeRow = h('div', { class: 'bd-mode' });
  const sectionsHost = h('div', { class: 'bd-sections' });
  const extrasHost = h('div', { class: 'bd-extras' });

  const search = h('input', {
    class: 'bd-search-input',
    type: 'search',
    placeholder: 'Search your binder',
    'aria-label': 'Search cards',
    autocomplete: 'off',
    oninput: () => {
      q = search.value.trim().toLowerCase();
      drawSections();
    },
  });
  const groupSeg = segmented(
    [
      { value: 'set', label: 'Sets' },
      { value: 'type', label: 'Types' },
    ],
    group,
    (v) => {
      group = v as Group;
      persist();
      drawSections();
    },
    'Group cards',
  );
  const showChips = h(
    'div',
    { class: 'bd-chips', role: 'radiogroup', 'aria-label': 'Show' },
    (
      [
        ['all', 'All'],
        ['owned', 'Owned'],
        ['missing', 'Missing'],
        ['foils', 'Foils'],
      ] as [Show, string][]
    ).map(([v, label]) =>
      h(
        'button',
        {
          type: 'button',
          class: ['bd-chip', v === show && 'on'],
          role: 'radio',
          'aria-checked': String(v === show),
          dataset: { v },
          onclick: (e: MouseEvent) => {
            show = v;
            persist();
            for (const b of showChips.querySelectorAll<HTMLElement>('.bd-chip')) {
              const on = b === e.currentTarget;
              b.classList.toggle('on', on);
              b.setAttribute('aria-checked', String(on));
            }
            drawSections();
          },
        },
        label,
      ),
    ),
  );

  const el = frame(
    'Binder',
    { actions: chipHost, cls: 'bd-frame', eyebrow: 'Your collection', backTo: () => go('collection'), backLabel: 'Collection' },
    summary,
    modeRow,
    h('div', { class: 'bd-controls' }, h('div', { class: 'bd-searchrow' }, h('label', { class: 'bd-search' }, icon('search'), search), groupSeg), showChips),
    sectionsHost,
    extrasHost,
  );

  function persist() {
    saveJSON(PREF_KEY, { group, show });
  }

  // ---------------------------------------------------------- summary & mode

  function drawSummary() {
    const sets = playableSets().filter((s) => s.playable.length);
    const all = new Set(sets.flatMap((s) => s.playable));
    const have = [...all].filter((n) => ownedCount(n) > 0).length;
    const pct = all.size ? Math.round((have / all.size) * 100) : 0;
    const names = ownedNames();
    const foils = names.filter((n) => rarityRank(bestOwnedRarity(n) ?? 'C') >= rarityRank('SR')).length;
    const s = getCollection().stats;
    const cover = binderById(getSettings().binder);
    summary.replaceChildren(
      h(
        'button',
        {
          type: 'button',
          class: 'bd-cover',
          style: { background: cover.css, '--stitch': cover.stitch, '--ink': cover.ink, '--spine': cover.color },
          'aria-label': `${cover.name} binder, ${pct}% collected. Change the binder`,
          'data-test': 'binder-cover',
          onclick: pickCover,
        },
        h('span', { class: 'bd-cover-label' }, h('b', null, `${pct}%`), h('small', null, getSettings().playerName || 'Duelist')),
      ),
      h(
        'div',
        { class: 'bd-summary-text' },
        h('div', { class: 'bd-summary-main' }, `${have} of ${all.size} era booster cards`),
        h('div', { class: 'bd-stats' }, stat(totalOwned(), 'cards'), stat(names.length, 'unique'), stat(foils, 'foils'), stat(s.packsOpened, 'packs opened')),
      ),
    );
  }
  function pickCover() {
    const cur = getSettings().binder;
    const m = modal(
      'Your binder',
      h(
        'div',
        { class: 'bd-cover-grid', role: 'radiogroup', 'aria-label': 'Binder' },
        BINDERS.map((b) =>
          h(
            'button',
            {
              type: 'button',
              class: ['bd-cover-opt', b.id === cur && 'on'],
              role: 'radio',
              'aria-checked': String(b.id === cur),
              title: b.description,
              onclick: () => {
                updateSettings({ binder: b.id });
                m.close();
                drawSummary();
              },
            },
            h('span', { class: 'bd-cover bd-cover--sm', style: { background: b.css, '--stitch': b.stitch, '--spine': b.color } }),
            h('span', { class: 'bd-cover-name' }, b.name),
          ),
        ),
      ),
      [],
      { dismissable: true },
    );
  }
  const stat = (n: number, label: string) => h('span', { class: 'bd-stat' }, h('b', null, n.toLocaleString('en-US')), ` ${label}`);

  function drawMode() {
    modeRow.replaceChildren(
      h(
        'div',
        { class: 'bd-mode-text' },
        h('div', { class: 'bd-mode-title' }, 'Build decks from my collection'),
        h('div', { class: 'bd-mode-sub' }, 'Your custom decks can only use cards you own. Premade and AI decks stay free to use.'),
      ),
      toggle(isCollectionMode(), (v) => {
        setCollectionMode(v);
        toast(v ? 'Collection mode on: custom decks use cards you own.' : 'Collection mode off: every card is available.', 'info');
      }, 'Build decks from my collection'),
    );
  }

  function drawExtras() {
    const pre = convertExtras(false);
    extrasHost.replaceChildren(
      h(
        'div',
        { class: 'bd-extras-row' },
        h(
          'div',
          { class: 'bd-mode-text' },
          h('div', { class: 'bd-mode-title' }, 'Trade in extra copies'),
          h('div', { class: 'bd-mode-sub' }, pre.copies ? `${pre.copies} cop${pre.copies === 1 ? 'y' : 'ies'} beyond the 3 you can play → ${fmtDP(pre.dp)}. Your best three of each card are kept.` : 'Copies beyond 3 of a card can be traded for Duel Points.'),
        ),
        button(
          'Trade',
          async () => {
            if (!(await confirmDialog('Trade extra copies?', `Trade ${pre.copies} extra cop${pre.copies === 1 ? 'y' : 'ies'} for ${fmtDP(pre.dp)}? Your three best copies of every card stay in the binder.`, 'Trade'))) return;
            const r = convertExtras(true);
            toast(`Traded ${r.copies} copies for ${fmtDP(r.dp)}.`, 'success');
          },
          { variant: 'ghost', small: true, disabled: !pre.copies },
        ),
      ),
    );
  }

  // ---------------------------------------------------------- sections

  function sections(): Section[] {
    const out: Section[] = [];
    if (group === 'set') {
      const inSets = new Set<string>();
      for (const s of playableSets()) {
        if (!s.playable.length) continue;
        s.playable.forEach((n) => inSets.add(n));
        out.push({
          key: s.code,
          code: s.code,
          title: s.data.name,
          sub: `${s.code} · ${releaseLabel(s.data.released)}`,
          names: s.playable,
          completion: setCompletion(s.code),
        });
      }
      const other = ownedNames()
        .filter((n) => !inSets.has(n))
        .sort();
      if (other.length) out.push({ key: 'other', title: 'Structure Decks & other', sub: 'Cards not printed in these boosters', names: other });
    } else {
      const names = new Set<string>(ownedNames());
      if (show === 'missing' || show === 'all') for (const s of playableSets()) s.playable.forEach((n) => names.add(n));
      const by: Record<string, string[]> = { Monsters: [], Spells: [], Traps: [], 'Extra Deck': [] };
      for (const n of names) {
        const c = findCard(n);
        if (!c) continue;
        const k = c.kind === 'spell' ? 'Spells' : c.kind === 'trap' ? 'Traps' : isExtra(c) ? 'Extra Deck' : 'Monsters';
        by[k].push(n);
      }
      for (const [k, list] of Object.entries(by)) if (list.length) out.push({ key: k, title: k, names: list.sort() });
    }
    return out;
  }

  function visible(n: string) {
    if (q && !n.toLowerCase().includes(q)) return false;
    const have = ownedCount(n);
    if (show === 'owned') return have > 0;
    if (show === 'missing') return have === 0;
    if (show === 'foils') return have > 0 && rarityRank(bestOwnedRarity(n) ?? 'C') >= rarityRank('SR');
    return true;
  }

  let io: IntersectionObserver | null = null;
  // Sections near the screen are filled one per task, so a tap or a scroll frame can run in between.
  let queue: (() => void)[] = [];
  let pumping = 0;
  const pump = () => {
    queue.shift()?.();
    pumping = queue.length ? window.setTimeout(pump, 0) : 0;
  };
  function drawSections() {
    io?.disconnect();
    queue = [];
    io = new IntersectionObserver(
      (ents) => {
        for (const e of ents) {
          if (!e.isIntersecting) continue;
          const host = e.target as HTMLElement & { fill?: () => void };
          io!.unobserve(host);
          if (host.fill) queue.push(host.fill);
        }
        if (queue.length && !pumping) pumping = window.setTimeout(pump, 0);
      },
      { rootMargin: '700px 0px' },
    );
    const list = sections()
      .map((s) => ({ ...s, names: s.names.filter(visible) }))
      .filter((s) => s.names.length);
    if (!list.length) {
      sectionsHost.replaceChildren(h('div', { class: 'bd-empty' }, icon('search'), q ? 'No cards match your search.' : show === 'missing' ? 'Nothing missing here.' : 'No cards to show yet.'));
      return;
    }
    sectionsHost.replaceChildren(
      ...list.map((s) => {
        const grid = book(s.names, s.title);
        io!.observe(grid);
        const pct = s.completion && s.completion.playable ? Math.round((s.completion.owned / s.completion.playable) * 100) : null;
        return h(
          'section',
          { class: 'bd-sec' },
          h(
            'header',
            { class: 'bd-sec-head' },
            s.code ? h('div', { class: 'bd-sec-pack' }, packArt(s.code)) : null,
            h('div', { class: 'bd-sec-text' }, h('h2', null, s.title), s.sub ? h('div', { class: 'bd-sec-sub' }, s.sub) : null),
            s.completion
              ? h(
                  'div',
                  { class: 'bd-sec-comp', title: `${s.completion.printed - s.completion.playable} printed cards are not playable yet` },
                  h('b', null, `${pct}%`),
                  h('span', null, `${s.completion.owned}/${s.completion.playable}`),
                  h('div', { class: 'ps-progress' }, h('span', { style: { width: pct + '%' } })),
                )
              : h('div', { class: 'bd-sec-comp' }, h('span', null, `${s.names.length}`)),
          ),
          grid,
        );
      }),
    );
  }

  /**
   * One section as an open binder. On a wide screen it shows a two-page spread with the spine in the middle: the
   * first page sits on the right opposite the section's divider, like a real binder opened at the start. On a phone
   * it shows one page at a time. Pages turn with a flip (buttons, arrow keys or a swipe); with reduced motion the
   * page just changes.
   */
  function book(names: string[], title: string) {
    const pageCount = Math.max(1, Math.ceil(names.length / 9));
    const wide = WIDE.matches;
    /** Spreads: on a wide screen spread k shows pages 2k-1 (left) and 2k (right); on a phone spread k is page k. */
    const spreads = wide ? Math.floor(pageCount / 2) + 1 : pageCount;
    let at = 0;
    let busy = false;
    const cover = binderById(getSettings().binder);
    const left = h('div', { class: 'bd-slot bd-slot--l' });
    const right = h('div', { class: 'bd-slot bd-slot--r' });
    const spine = h('div', { class: ['bd-spine', cover.id.startsWith('vinyl') && 'bd-spine--rings'], 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
    const stage = h('div', { class: ['bd-book', wide ? 'bd-book--spread' : 'bd-book--single'], style: { '--spine': cover.color, '--stitch': cover.stitch } }, ...(wide ? [left, spine, right] : [right]));
    const counter = h('div', { class: 'bd-page-n', 'aria-live': 'polite' });
    const prev = h('button', { type: 'button', class: 'bd-turn bd-turn--prev', 'aria-label': 'Previous page', onclick: () => void turn(-1) }, icon('chevron'));
    const next = h('button', { type: 'button', class: 'bd-turn bd-turn--next', 'aria-label': 'Next page', onclick: () => void turn(1) }, icon('chevron'));
    const el = h('div', { class: 'bd-pages-book', role: 'group', 'aria-label': `${title}: ${pageCount} page${pageCount === 1 ? '' : 's'}`, tabindex: '-1' }, stage, h('div', { class: 'bd-turns' }, prev, counter, next)) as HTMLElement & { fill?: () => void };

    /** Page p (0-based): 9 pockets, the last page padded with empty pockets like a real one. */
    const page = (p: number) => {
      if (p < 0) return h('div', { class: 'bd-page bd-page--divider' }, h('span', null, title));
      if (p >= pageCount) return h('div', { class: 'bd-page bd-page--blank' });
      const slice = names.slice(p * 9, p * 9 + 9);
      return h('div', { class: 'bd-page' }, ...slice.map(cell), ...Array.from({ length: 9 - slice.length }, () => h('div', { class: 'bd-pocket bd-pocket--empty', 'aria-hidden': 'true' })));
    };
    const pagesOf = (k: number): [number, number] => (wide ? [2 * k - 1, 2 * k] : [k, k]);
    function label() {
      const [l, r] = pagesOf(at);
      const shown = [l, r].filter((p, i, a) => p >= 0 && p < pageCount && a.indexOf(p) === i).map((p) => p + 1);
      counter.textContent = shown.length === 2 ? `Pages ${shown[0]}–${shown[1]} of ${pageCount}` : `Page ${shown[0] ?? pageCount} of ${pageCount}`;
      prev.disabled = at === 0;
      next.disabled = at >= spreads - 1;
    }
    function render() {
      const [l, r] = pagesOf(at);
      if (wide) left.replaceChildren(page(l));
      right.replaceChildren(page(r));
      label();
    }
    el.fill = render;

    async function turn(dir: 1 | -1) {
      const to = at + dir;
      if (busy || to < 0 || to >= spreads) return;
      at = to;
      if (REDUCED.matches || !right.firstElementChild) {
        render();
        return;
      }
      busy = true;
      const [nl, nr] = pagesOf(to);
      // the leaf that turns: it lifts off the side you're turning from and lands on the other
      const slot = wide ? (dir > 0 ? right : left) : right;
      const front = slot.firstElementChild as HTMLElement;
      const back = wide ? page(dir > 0 ? nl : nr) : h('div', { class: 'bd-page bd-page--blank' });
      const face = (child: HTMLElement, cls: string) => h('div', { class: ['bd-leaf-face', cls] }, child, h('div', { class: 'bd-leaf-shade' }));
      const leaf = h('div', { class: ['bd-leaf', dir > 0 ? 'bd-leaf--fwd' : 'bd-leaf--back'] });
      leaf.style.left = slot.offsetLeft + 'px';
      leaf.style.top = slot.offsetTop + 'px';
      leaf.style.width = slot.offsetWidth + 'px';
      leaf.style.height = slot.offsetHeight + 'px';
      let frames: Keyframe[];
      if (!wide && dir < 0) {
        // on a phone, turning back brings the earlier page over from the left onto the one you're on
        leaf.append(face(page(nr), 'bd-leaf-front'), face(h('div', { class: 'bd-page bd-page--blank' }), 'bd-leaf-back'));
        frames = [{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0deg)' }];
      } else {
        leaf.append(face(front, 'bd-leaf-front'), face(back, 'bd-leaf-back'));
        // underneath: the page that the leaf uncovers
        if (wide) (dir > 0 ? right : left).replaceChildren(page(dir > 0 ? nr : nl));
        else right.replaceChildren(page(nr));
        frames = dir > 0 ? [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }] : [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }];
      }
      stage.append(leaf);
      label();
      haptic('light');
      const opts: KeyframeAnimationOptions = { duration: 560, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' };
      const shades = [...leaf.querySelectorAll<HTMLElement>('.bd-leaf-shade')].map((s) => s.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], opts).finished);
      await Promise.all([leaf.animate(frames, opts).finished.catch(() => undefined), ...shades.map((p) => p.catch(() => undefined))]);
      // settle: the leaf's far side becomes the page it landed on
      if (!wide) {
        if (dir < 0) right.replaceChildren(leaf.querySelector<HTMLElement>('.bd-leaf-front > .bd-page')!);
      } else if (dir > 0) left.replaceChildren(back);
      else right.replaceChildren(back);
      leaf.remove();
      busy = false;
    }

    // swipe: a mostly-sideways drag turns the page, and the tap that ends it doesn't open the card
    let sx = 0;
    let sy = 0;
    let swiped = false;
    stage.addEventListener('pointerdown', (e) => {
      sx = e.clientX;
      sy = e.clientY;
      swiped = false;
    });
    stage.addEventListener('pointerup', (e) => {
      const dx = e.clientX - sx;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - sy) * 1.5) {
        swiped = true;
        void turn(dx < 0 ? 1 : -1);
      }
    });
    stage.addEventListener(
      'click',
      (e) => {
        if (swiped) {
          e.stopPropagation();
          e.preventDefault();
          swiped = false;
        }
      },
      true,
    );
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') void turn(1);
      else if (e.key === 'ArrowLeft') void turn(-1);
      else return;
      e.preventDefault();
    });
    label();
    return el;
  }

  function cell(name: string) {
    const have = ownedCount(name);
    const c = findCard(name);
    if (!have) {
      return h('button', { type: 'button', class: 'bd-pocket bd-cell--missing', 'aria-label': `${name}, not owned`, onclick: () => c && zoomCard(c) }, h('span', null, name));
    }
    const best = bestOwnedRarity(name) ?? 'C';
    const rs = ownedRarities(name);
    const parts = RARITY_ORDER.filter((r) => rs[r]).map((r) => `${rs[r]} ${RARITY_NAMES[r]}`);
    return h(
      'button',
      { type: 'button', class: 'bd-pocket bd-cell', 'aria-label': `${name}: ${parts.join(', ')}`, title: parts.join(' · '), onclick: () => c && zoomCard(c) },
      foilCard(name, best as Rarity, { lazy: true }),
      h('div', { class: 'bd-badges' }, best !== 'C' ? rarityPill(best as Rarity) : null, have > 1 ? h('span', { class: 'bd-n' }, `×${have}`) : null),
    );
  }

  function drawAll() {
    drawSummary();
    drawMode();
    drawSections();
    drawExtras();
  }

  const off = onCollectionChange(() => {
    chipHost.replaceChildren(dpChip(dp()));
    drawSummary();
    drawSections();
    drawExtras();
  });
  drawAll();
  const relayout = () => drawSections();
  WIDE.addEventListener('change', relayout);

  return {
    el,
    dispose: () => {
      off();
      WIDE.removeEventListener('change', relayout);
      io?.disconnect();
      queue = [];
      window.clearTimeout(pumping);
    },
  };
}
