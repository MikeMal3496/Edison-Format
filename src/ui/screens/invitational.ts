// The Edison Invitational (route "invitational"): a Top 32 knockout bracket against 31 real decklists, with its own
// look (src/ui/art/invitational.ts, invitational.css), Heat levels, Legend Cards and a champion ceremony.
// Engine and progression: src/invitational.
import { grantPrize } from '../../collection/api';
import {
  HEAT,
  MAX_HEAT,
  ROUND_COUNT,
  ROUND_LABELS,
  WIN_COINS,
  autoPlayYours,
  championOf,
  clearActiveRun,
  createRun,
  dailySeed,
  entrantOf,
  finalizeRun,
  finishAt,
  legendProgress,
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
  type InvProgress,
  type InvRun,
  type RoundReport,
} from '../../invitational/run';
import { SJC_EDISON_2010, invitationalField, pilotById, realFinish, type Pilot } from '../../invitational/field';
import type { DeckSnapshot, LocalsMatch } from '../../locals/types';
import { INV_BOLT, INV_FLAME, INV_LOCK, INV_LOGO, INV_TROPHY } from '../art/invitational';
import type { DuelSide } from '../duel/api';
import { reconcileActiveDuel, type SavedDuel } from '../duel/resume';
import { haptic } from '../haptics';
import { reducedMotion } from '../motion';
import { getSettings } from '../settings';
import { lobbySection, stickyBar } from './components';
import { confirmDialog, h, icon, segmented, toast, type Child } from './dom';
import { SLEEVES } from './ext';
import { avatar, deckArtEl, deckPick, toTop } from './locals';
import { runMatch, type MatchSetup } from './match';
import { frame, go, type Screen } from './nav';
import { resumeDuelCard } from './resumeCard';
import { showResults } from './results';
import { allDeckInfos, recordMatch, toDeckList, type DeckInfo } from './store';
import './locals.css';
import './invitational.css';

const FORM_KEY = 'edison.invitational.form.v1';
interface Form {
  deck: string | null;
  heat: number;
  draw: 'new' | 'daily';
}
function loadForm(): Form {
  try {
    return { deck: null, heat: 0, draw: 'new', ...JSON.parse(localStorage.getItem(FORM_KEY) ?? '{}') };
  } catch {
    return { deck: null, heat: 0, draw: 'new' };
  }
}
function saveForm(f: Form) {
  try {
    localStorage.setItem(FORM_KEY, JSON.stringify(f));
  } catch {
    /* storage unavailable */
  }
}

/** The last round's report, shown once as a banner when the bracket screen opens. */
let lastReport: RoundReport | null = null;
/** Set when this visit unlocked a Heat (shown in the ceremony). */
let unlockedHeat: number | null = null;

const logo = (cls = 'inv-logo') => h('div', { class: cls, html: INV_LOGO });
const flame = (n: number) => h('span', { class: 'inv-flames', 'aria-label': `Heat ${n}` }, Array.from({ length: Math.max(1, n) }, () => h('span', { class: ['inv-flame', n === 0 && 'is-cold'], html: INV_FLAME })));
const today = () => new Date().toISOString().slice(0, 10);

export function invitationalScreen(params: Record<string, string>): Screen {
  if (params.resume) history.replaceState(null, '', '#/invitational');
  const run = loadActiveRun();
  return run ? runScreen(run, params.resume === '1') : lobbyScreen();
}

// =================================================================== lobby

function lobbyScreen(): Screen {
  const p = loadProgress();
  const form = loadForm();
  const decks = allDeckInfos();
  let deckKey = form.deck && decks.some((d) => d.key === form.deck) ? form.deck : (decks.find((d) => d.ref.kind === 'premade' && !d.problems.length)?.key ?? null);
  let heat = Math.min(form.heat, p.heatUnlocked);
  let draw: Form['draw'] = form.draw;
  const persist = () => saveForm({ deck: deckKey, heat, draw });
  const lp = legendProgress(p);

  const stat = (k: string, v: string, sub?: string) => h('div', { class: 'inv-stat' }, h('b', null, v), h('span', null, k), sub ? h('i', null, sub) : null);
  const bestAt = p.best.reduce<number | null>((acc, b) => (b != null && (acc == null || b < acc) ? b : acc), null);
  const hero = h(
    'section',
    { class: 'inv-hero' },
    h('div', { class: 'inv-rays', 'aria-hidden': 'true' }),
    h('div', { class: 'inv-sparks', 'aria-hidden': 'true' }, Array.from({ length: 14 }, (_, i) => h('i', { style: { '--i': String(i) } }))),
    logo(),
    h('div', { class: 'inv-kicker' }, h('span', { html: INV_BOLT }), 'Top 32 · Best of 3 · Real decklists'),
    h('h1', { class: 'inv-title' }, 'The Edison Invitational'),
    h('p', { class: 'inv-lede' }, '31 real duelists bring the decks they actually placed with. The SJC Edison 2010 Top 16 hold the top seeds. You are the open qualifier. Five wins takes the trophy.'),
    h(
      'div',
      { class: 'inv-stats' },
      stat('Titles', String(p.titles)),
      stat('Best', bestAt ? (bestAt === 1 ? '1st' : `T${bestAt}`) : '—'),
      stat('Legends', `${lp.got}/${lp.total}`),
      stat('Streak', String(p.streak), p.bestStreak ? `best ${p.bestStreak}` : undefined),
    ),
  );

  // ---- heat
  const heatHost = h('div');
  const drawHeat = () => {
    const spec = HEAT[heat];
    heatHost.replaceChildren(
      h(
        'div',
        { class: 'inv-heat-row', role: 'radiogroup', 'aria-label': 'Heat' },
        HEAT.map((x) => {
          const locked = x.level > p.heatUnlocked;
          return h(
            'button',
            {
              type: 'button',
              role: 'radio',
              'aria-checked': String(x.level === heat),
              'aria-label': locked ? `Heat ${x.level}, locked` : `Heat ${x.level}, ${x.name}`,
              class: ['inv-heat', x.level === heat && 'is-on', locked && 'is-locked', p.titlesAt[x.level] > 0 && 'is-won'],
              style: { '--h': String(x.level) },
              onclick: () => {
                if (locked) return toast(`Win the title at Heat ${x.level - 1} to unlock Heat ${x.level}.`, 'info');
                heat = x.level;
                haptic('selection');
                persist();
                drawHeat();
                drawPrizes();
                drawBar();
              },
            },
            h('span', { class: 'inv-heat-n' }, String(x.level)),
            locked ? h('span', { class: 'inv-heat-ic', html: INV_LOCK }) : h('span', { class: 'inv-heat-ic', html: INV_FLAME }),
          );
        }),
      ),
      h(
        'div',
        { class: 'inv-heat-card', style: { '--h': String(heat) } },
        h('div', null, h('b', null, `Heat ${heat} · ${spec.name}`), h('span', null, spec.blurb)),
        h('span', { class: 'inv-mult' }, `×${spec.mult} rewards`),
      ),
    );
  };
  drawHeat();

  // ---- prizes
  const prizeHost = h('div', { class: 'inv-prizes' });
  const drawPrizes = () => {
    const row = (label: string, packs: number, coins: number, gold = false) =>
      h('div', { class: ['inv-prize', gold && 'is-gold'] }, h('span', null, label), h('span', null, packs ? h('b', null, `${packs} packs`) : null, `${packs ? ' + ' : ''}${coins} DP`));
    prizeHost.replaceChildren(
      ...[1, 2, 4, 8, 16, 32].map((pl) => {
        const f = finishAt(pl, heat);
        return row(f.label, f.packs, f.coins, pl === 1);
      }),
      h('div', { class: 'inv-prize is-note' }, h('span', null, 'Every match you win'), h('span', null, `+${Math.round(WIN_COINS * HEAT[heat].mult)} DP × round`)),
    );
  };
  drawPrizes();

  // ---- draw type
  const drawPick = segmented<Form['draw']>(
    [
      { value: 'new', label: 'New draw', hint: 'A fresh bracket' },
      { value: 'daily', label: 'Daily draw', hint: `Same bracket all day · ${today()}` },
    ],
    draw,
    (v) => {
      draw = v;
      persist();
    },
    'Bracket draw',
  );

  // ---- legends
  const field = invitationalField();
  const legends = lobbySection(
    'Legend Cards',
    h('span', { class: 'lob-count' }, `${lp.got} of ${lp.total}`),
    h('p', { class: 'inv-note' }, 'Beat a duelist in a match you play to collect their Legend Card. Collect all 16 SJC Edison 2010 duelists to complete the Class of 2010.', lp.classOf2010 ? h('b', { class: 'inv-gold' }, ' Class of 2010 complete!') : ` (${lp.sjcGot}/${lp.sjcTotal})`),
    h('div', { class: 'inv-legends' }, field.map((x) => legendCard(x, !!p.legends[x.id], p.nemesis[x.id] ?? 0))),
  );

  // ---- the real 2010 bracket
  const history2010 = lobbySection(
    'SJC Edison 2010: the real Top 16',
    null,
    h('p', { class: 'inv-note' }, `${SJC_EDISON_2010.city} · ${SJC_EDISON_2010.dates} · ${SJC_EDISON_2010.attendance} duelists · ${SJC_EDISON_2010.swissRounds} Swiss rounds, Top ${SJC_EDISON_2010.topCut}. Can you do better than history?`),
    h(
      'div',
      { class: 'inv-real' },
      SJC_EDISON_2010.rounds
        .slice()
        .reverse()
        .map((rd) =>
          h(
            'div',
            { class: 'inv-real-rd' },
            h('h3', null, rd.label),
            rd.matches.map(([w, l]) => h('div', { class: 'inv-real-m' }, h('b', null, pilotById(w)?.name ?? w), h('span', null, 'def.'), h('span', null, pilotById(l)?.name ?? l))),
          ),
        ),
    ),
  );

  // ---- bar
  const summary = h('div', { class: 'lob-bar-sum' });
  const drawBar = () => {
    const d = decks.find((x) => x.key === deckKey);
    summary.replaceChildren(d ? h('span', null, 'Playing ', h('b', null, d.name)) : h('span', null, 'Choose a deck'), h('span', null, ` · Heat ${heat}`));
  };
  drawBar();

  const ticket = h(
    'button',
    { type: 'button', class: 'inv-ticket', onclick: () => void enter() },
    h('span', { class: 'inv-ticket-stub' }, h('b', null, 'ADMIT'), h('span', null, 'ONE')),
    h('span', { class: 'inv-ticket-body' }, h('b', null, 'Take your seat'), h('span', null, 'Edison Invitational · Hall A')),
    h('span', { class: 'inv-ticket-ic', html: INV_BOLT }),
  );

  const el = frame(
    'Edison Invitational',
    { compact: true, cls: 'lobby-screen inv-screen inv-lobby', backTo: () => go('title'), backLabel: 'Play' },
    hero,
    lobbySection('Heat', h('span', { class: 'lob-count' }, `${p.heatUnlocked}/${MAX_HEAT} unlocked`), heatHost),
    lobbySection('Your deck', null, deckPick(decks, deckKey, (d) => ((deckKey = d?.key ?? null), persist(), drawBar()))),
    lobbySection('The draw', null, drawPick),
    lobbySection('Prizes', h('span', { class: 'lob-count' }, `Heat ${heat}`), prizeHost),
    legends,
    history2010,
    stickyBar(summary, ticket),
  );

  async function enter() {
    const info: DeckInfo | undefined = decks.find((d) => d.key === deckKey);
    if (!info) return toast('Choose your deck first.', 'error');
    if (info.problems.length && !(await confirmDialog('Deck is not tournament legal', `${info.name}: ${info.problems.slice(0, 2).join(' ')} Enter anyway?`, 'Enter anyway'))) return;
    const s = getSettings();
    const deck: DeckSnapshot = { id: info.key, name: info.name, archetype: info.archetype, tier: info.tier, color: info.color, main: info.main, extra: info.extra, side: info.side };
    const run = createRun({
      human: { name: s.playerName || 'You', avatar: s.avatar, sleeve: s.sleeve, deck },
      heat,
      seed: draw === 'daily' ? dailySeed(`${today()}-h${heat}`) : undefined,
      sleeves: SLEEVES.map((x) => x.id),
    });
    saveRun(run);
    lastReport = null;
    haptic('impact');
    go('invitational', {}, { replace: true });
  }

  return { el };
}

/** A Legend Card: foil when collected, a dark silhouette until you beat that duelist. */
function legendCard(p: Pilot | InvEntrant, got: boolean, nemesis = 0, cls = '') {
  const pilot = 'pedigree' in p && 'placeRank' in p ? (p as Pilot) : pilotById((p as InvEntrant).pilotId);
  const deck = p.deck;
  const tag = pilot?.tag ?? (p as InvEntrant).tag;
  const seed = pilot?.seed ?? (p as InvEntrant).seed;
  return h(
    'div',
    { class: ['inv-legend', got ? 'is-got' : 'is-locked', pilot?.era === 1 && 'is-sjc', cls], style: { '--deck': deck.color }, title: got ? `${p.name} · ${pilot?.pedigree ?? ''}` : `Beat ${p.name} to collect this card` },
    deckArtEl(deck, 'inv-legend-art'),
    h('span', { class: 'inv-legend-foil', 'aria-hidden': 'true' }),
    h('span', { class: 'inv-legend-seed' }, `#${seed}`),
    h('span', { class: 'inv-legend-tag' }, tag),
    got ? null : h('span', { class: 'inv-legend-lock', html: INV_LOCK }),
    h('span', { class: 'inv-legend-text' }, h('b', null, p.name), h('span', null, deck.archetype), pilot ? h('i', null, pilot.pedigree.replace(/^Format Library · /, 'FL · ')) : null),
    nemesis ? h('span', { class: 'inv-legend-nem', title: `${p.name} has knocked you out ${nemesis} time${nemesis === 1 ? '' : 's'}` }, `Nemesis ×${nemesis}`) : null,
  );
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

  const forfeitBtn = h('button', { type: 'button', class: 'lx-head-btn', 'aria-label': 'Forfeit the run', title: 'Forfeit', onclick: () => void forfeit() }, icon('door'));
  const body = h('div', { class: 'inv-run-body' });
  const bar = h('div');
  const el = frame('Edison Invitational', { compact: true, cls: 'lobby-screen inv-screen inv-run', actions: forfeitBtn, backTo: () => go('title'), backLabel: 'Play' }, body, bar);

  function redraw() {
    syncSaved();
    if (r.phase === 'done') {
      const { heatUnlocked } = finalizeRun(r, progress, grantPrize);
      if (heatUnlocked) unlockedHeat = r.heat + 1;
      saveProgress(progress);
      saveRun(r);
    }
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
      h('div', { class: 'inv-rays', 'aria-hidden': 'true' }),
      logo('inv-logo inv-logo--sm'),
      h(
        'div',
        { class: 'inv-runhead-text' },
        h('span', { class: 'inv-kicker' }, flame(r.heat), `Heat ${r.heat} · ${HEAT[r.heat].name}`),
        h('h1', null, r.phase === 'done' ? 'Final results' : ROUND_LABELS[ri]),
        h('span', { class: 'inv-sub' }, `Seed #${me.seed} · ${me.deck.name}${out ? ` · out in the ${ROUND_LABELS[r.outIn!]}` : ''}`),
      ),
      h(
        'div',
        { class: 'inv-pips', 'aria-label': 'Progress' },
        ROUND_LABELS.map((lbl, i) => {
          const won = i < ri || (r.phase === 'done' && r.outIn == null);
          const lost = r.outIn === i;
          const now = i === ri && r.phase === 'live' && !out;
          return h('span', { class: ['inv-pip', (won && !lost && (r.outIn == null || i < r.outIn)) && 'is-won', lost && 'is-lost', now && 'is-now'], title: lbl }, ['32', '16', 'QF', 'SF', 'F'][i]);
        }),
        h('span', { class: ['inv-pip inv-pip--cup', r.phase === 'done' && r.outIn == null && 'is-won'], html: INV_BOLT }),
      ),
    );
  }

  function reportBanner(): Child {
    const rep = lastReport;
    lastReport = null;
    if (!rep || rep.youWon == null) return null;
    if (!rep.youWon) return null;
    return h(
      'section',
      { class: 'inv-report' },
      h('div', { class: 'inv-report-top' }, h('b', null, `Victory over ${rep.opponent?.name}!`), h('span', { class: 'inv-coins' }, `+${rep.coins} DP`)),
      rep.newLegend
        ? h(
            'div',
            { class: 'inv-reveal' },
            h('span', { class: 'inv-reveal-k' }, 'New Legend Card'),
            legendCard(rep.newLegend as InvEntrant, true, 0, 'inv-legend--reveal'),
          )
        : null,
    );
  }

  function main(): Child {
    if (r.phase === 'done') return ceremony();
    if (r.outIn != null) {
      const opp = entrantOf(r, winnerId(r.rounds[r.outIn].find((m) => m.a === 'you' || m.b === 'you')!))!;
      return h(
        'section',
        { class: 'inv-out' },
        h('span', { class: 'inv-k' }, 'Your run ends'),
        h('b', { class: 'inv-out-place' }, reachedLabel(r.outIn)),
        h('p', null, `Knocked out by #${opp.seed} ${opp.name} (${opp.deck.archetype}). Watch the rest of the bracket to collect your prizes.`),
      );
    }
    const m = pendingMatch(r);
    if (!m) return null;
    const opp = opponentIn(r, m);
    const me = you(r);
    const real = realFinish(opp.pilotId);
    const nem = progress.nemesis[opp.pilotId] ?? 0;
    const got = !!progress.legends[opp.pilotId];
    const side = (e: InvEntrant, mine: boolean) =>
      h(
        'div',
        { class: ['inv-vs-side', mine && 'is-me'] },
        deckArtEl(e.deck, 'inv-vs-art'),
        h('span', { class: 'inv-vs-shade' }),
        h('span', { class: 'inv-vs-seed' }, `#${e.seed}`),
        h('div', { class: 'inv-vs-who' }, avatar(e, 40), h('b', null, mine ? 'You' : e.name), h('span', null, e.deck.archetype), h('i', null, mine ? e.deck.name : e.pedigree)),
      );
    return h(
      'section',
      { class: 'inv-vs' },
      h('div', { class: 'inv-vs-label' }, h('span', { html: INV_BOLT }), `Feature match · ${ROUND_LABELS[roundIndex(r)]}`),
      h('div', { class: 'inv-vs-grid' }, side(me, true), h('div', { class: 'inv-vs-mid' }, 'VS'), side(opp, false)),
      h(
        'div',
        { class: 'inv-vs-facts' },
        real ? h('span', { class: 'inv-chip is-gold' }, `2010: ${real}`) : null,
        h('span', { class: 'inv-chip' }, opp.tag),
        got ? h('span', { class: 'inv-chip is-got' }, 'Legend collected') : h('span', { class: 'inv-chip is-hot' }, 'Win to collect their Legend Card'),
        nem ? h('span', { class: 'inv-chip is-red' }, `Nemesis ×${nem}`) : null,
      ),
      saved ? resumeDuelCard(saved, { onResume: () => void playMine(), cls: 'mode-resume' }) : null,
    );
  }

  function coverage(): Child {
    const rounds = r.coverage.map((c, i) => ({ c, i })).filter((x) => x.c?.length).reverse();
    if (!rounds.length) return null;
    return lobbySection(
      'Coverage',
      h('span', { class: 'lob-count' }, 'Live from Hall A'),
      h(
        'div',
        { class: 'inv-feed' },
        rounds.map(({ c, i }) => h('div', { class: 'inv-feed-rd' }, h('span', { class: 'inv-feed-h' }, ROUND_LABELS[i]), c.map((l) => h('div', { class: ['inv-feed-line', `is-${l.kind}`] }, l.text)))),
      ),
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
      'Bracket',
      h('span', { class: 'lob-count' }, '32 duelists'),
      h(
        'div',
        { class: 'inv-bracket' },
        rounds.map(({ ms, i }) =>
          h(
            'div',
            { class: 'inv-br-rd' },
            h('h3', null, ROUND_LABELS[i], h('span', null, ms.every((m) => m.result) ? 'Complete' : 'Live')),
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
    const el = h(
      'section',
      { class: ['inv-cer', won && 'is-champ'] },
      h('div', { class: 'inv-rays', 'aria-hidden': 'true' }),
      won ? h('div', { class: 'inv-trophy', html: INV_TROPHY }) : logo('inv-logo inv-logo--md'),
      h('span', { class: 'inv-k' }, `Heat ${r.heat} · ${HEAT[r.heat].name}`),
      h('b', { class: 'inv-cer-place' }, won ? 'Champion!' : f.label),
      h('div', { class: 'inv-cer-line' }, won ? `Five straight wins with ${you(r).deck.name}.` : `${champ.name} took the trophy with ${champ.deck.archetype}.`),
      h('div', { class: 'inv-cer-prize' }, tot.packs ? h('b', null, `${tot.packs} packs`) : null, h('span', null, `${tot.packs ? ' + ' : ''}${tot.coins} DP`)),
      unlockedHeat != null ? h('div', { class: 'inv-unlock', style: { '--h': String(unlockedHeat) } }, h('span', { html: INV_FLAME }), h('b', null, `Heat ${unlockedHeat} unlocked: ${HEAT[unlockedHeat].name}`), h('span', null, HEAT[unlockedHeat].blurb)) : null,
      r.newLegends.length
        ? h('div', { class: 'inv-cer-legends' }, h('span', { class: 'inv-k' }, `${r.newLegends.length} new Legend Card${r.newLegends.length === 1 ? '' : 's'}`), h('div', { class: 'inv-legends inv-legends--row' }, r.newLegends.map((id) => legendCard(pilotById(id)!, true))))
        : null,
    );
    if (won && !reducedMotion()) {
      el.append(h('div', { class: 'inv-confetti', 'aria-hidden': 'true' }, Array.from({ length: 48 }, (_, i) => h('i', { style: { '--i': String(i), '--x': String((i * 37) % 100), '--d': String(((i * 53) % 10) / 10) } }))));
      haptic('success');
    }
    return el;
  }

  function historyCheck(): Child {
    const sjc = r.entrants.filter((e) => e.era === 1);
    const rank = (lbl: string) => ['Round of 32', 'Top 16', 'Top 8', 'Top 4', 'Finalist', 'Champion'].indexOf(lbl);
    return lobbySection(
      'History check',
      h('span', { class: 'lob-count' }, '2010 vs today'),
      h('p', { class: 'inv-note' }, 'How the SJC Edison 2010 Top 16 did in your bracket, next to how far they really went.'),
      h(
        'div',
        { class: 'inv-hist' },
        sjc
          .sort((a, b) => a.seed - b.seed)
          .map((e) => {
            const then = realFinish(e.pilotId) ?? 'Top 16';
            const now = reachedLabel(reached(r, e.id));
            const d = rank(now) - rank(then === 'Top 16' ? 'Top 16' : then);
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
    const quiet = (label: string, fn: () => void, ic?: Parameters<typeof icon>[0]) => h('button', { type: 'button', class: 'lx-btn lx-btn--quiet', onclick: fn }, ic ? icon(ic) : null, label);
    const cta = (label: string, fn: () => void, ic: Parameters<typeof icon>[0]) => h('button', { type: 'button', class: 'inv-cta', onclick: fn }, icon(ic), h('span', null, label));
    if (r.phase === 'done') {
      bar.replaceChildren(
        stickyBar(
          h('div', { class: 'lob-bar-sum' }, h('span', null, 'Rewards added to your collection')),
          cta(r.finish?.place === 1 && r.heat < MAX_HEAT && progress.heatUnlocked > r.heat ? `Run it back at Heat ${r.heat + 1}` : 'Run it back', () => runItBack(), 'refresh'),
          h('div', { class: 'lx-bar-row' }, quiet('Open packs', () => go('packs'), 'cards'), quiet('Lobby', () => leave(), 'chevron')),
        ),
      );
      return;
    }
    if (r.outIn != null) {
      bar.replaceChildren(stickyBar(h('div', { class: 'lob-bar-sum' }, h('span', null, 'The bracket plays on without you')), cta('See how it ends', () => finishOut(), 'bracket')));
      return;
    }
    const m = pendingMatch(r);
    if (!m) return bar.replaceChildren();
    const opp = opponentIn(r, m);
    bar.replaceChildren(
      stickyBar(
        h('div', { class: 'lob-bar-sum' }, h('span', null, `${ROUND_LABELS[roundIndex(r)]} · vs `, h('b', null, opp.name))),
        cta(saved ? 'Resume match' : 'Play match', () => void playMine(), saved ? 'play' : 'swords'),
        h('div', { class: 'lx-bar-row' }, quiet('Concede', () => void concede(), 'flag'), quiet('Auto-play · no Legend Card', () => autoMine(), 'robot')),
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
    const sides: [DuelSide, DuelSide] = [
      { name: me.name, deck: toDeckList(me.deck), avatar: s.avatar, sleeve: s.sleeve, control: 'human', title: me.deck.name },
      { name: opp.name, deck: toDeckList(opp.deck), avatar: opp.avatar, sleeve: opp.sleeve, control: opp.difficulty, title: opp.deck.archetype },
    ];
    const setup: MatchSetup = {
      sides,
      bestOf: 3,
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
        context: `Edison Invitational · ${ROUND_LABELS[ri]} · Heat ${r.heat}`,
        actions: [{ label: won ? (ri === ROUND_COUNT - 1 ? 'Lift the trophy' : 'Back to the bracket') : 'Back to the bracket', variant: won ? 'gold' : 'primary', icon: won ? 'trophy' : 'bracket', onClick: () => go('invitational', {}, { replace: true }) }],
      });
    } finally {
      busy = false;
    }
  }

  function autoMine() {
    lastReport = autoPlayYours(r, progress);
    saveProgress(progress);
    saveRun(r);
    toast(lastReport.youWon ? `Auto-play: you beat ${lastReport.opponent?.name}.` : `Auto-play: ${lastReport.opponent?.name} knocks you out.`, lastReport.youWon ? 'success' : 'info');
    redraw();
    toTop();
  }

  async function concede() {
    if (!(await confirmDialog('Concede this match?', 'You lose the match 0-2 and your run ends here. You keep the prizes you have earned.', 'Concede', true))) return;
    lastReport = reportYours(r, [], false, progress);
    saveProgress(progress);
    saveRun(r);
    redraw();
    toTop();
  }

  async function forfeit() {
    if (!(await confirmDialog('Forfeit the run?', 'Your current match is conceded and the bracket plays out without you. You keep the prizes you have earned.', 'Forfeit', true))) return;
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
    unlockedHeat = null;
    go('invitational', {}, { replace: true });
  }

  function runItBack() {
    const form = loadForm();
    saveForm({ ...form, heat: Math.min(progress.heatUnlocked, r.finish?.place === 1 ? r.heat + 1 : r.heat) });
    leave();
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
  const lp = legendProgress(p);
  const live = run && run.phase === 'live';
  const sub = live
    ? run.outIn != null
      ? 'Your run is over · see how it ends'
      : `In progress · ${ROUND_LABELS[roundIndex(run)]} · Heat ${run.heat}`
    : run?.phase === 'done'
      ? 'Results are in'
      : `Top 32 vs real decklists · Heat ${p.heatUnlocked} · ${lp.got}/${lp.total} Legends`;
  return h(
    'button',
    { type: 'button', class: 'inv-home', 'data-test': 'home-invitational', onclick: () => go('invitational') },
    h('div', { class: 'inv-rays', 'aria-hidden': 'true' }),
    logo('inv-logo inv-logo--home'),
    h('span', { class: 'inv-home-text' }, h('span', { class: 'inv-kicker' }, h('span', { html: INV_BOLT }), 'New mode'), h('b', null, 'The Edison Invitational'), h('span', null, sub)),
    live ? h('span', { class: 'inv-home-badge' }, 'Live') : icon('chevron'),
  );
}

