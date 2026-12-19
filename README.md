# Edison Format Simulator

A Yu-Gi-Oh! **Edison Format** duel simulator for phone and desktop browsers. Edison is the
April 2010 TCG format (SJC Edison, Master Rule 2 era). The app has a full rules engine, AI
opponents, the format's meta decks and real tournament lists, a deck builder, and online duels and
tournaments with friends. One tap on Home starts a duel. It installs to your home screen
and works offline.

> Fan-made, non-commercial project. Card names and artwork belong to their owners; card images come
> from the YGOPRODeck database, and card texts are paraphrased.

<p align="center">
  <img src="docs/screenshots/home-laptop.png" width="420" alt="Home on a laptop">
  <img src="docs/screenshots/duel-your-turn.png" width="200" alt="A duel on your turn">
  <img src="docs/screenshots/duel-chain.png" width="200" alt="A chain in a duel">
</p>
<p align="center">
  <img src="docs/screenshots/duel-landscape.png" width="808" alt="The duel board in landscape, with card preview, chain and duel log">
</p>

## Features

### Duels

- **Rules engine** (`src/engine`): chains with spell speeds, SEGOC trigger ordering, "missing
  the timing", turn player priority, summon negation windows (Solemn Judgment, Royal Oppression),
  the damage step, battle replays, Synchro, Fusion and Ritual summons, contact fusions, equips,
  continuous effects, tokens, flip effects and once-per-turn tracking. Edison-era rules: the first
  player skips the draw, one face-up Field Spell, 6-card hand limit.
- **1,359 scripted cards**: every card from the 18 booster sets of the era (Gladiator's Assault
  to Turbo Pack: Booster Three, including Hidden Arsenal and the Gold Series), the 4 Structure
  Decks (Zombie World, Spellcaster's Command, Warriors' Strike, Machina Mayhem), plus the Edison
  Forbidden & Limited list.
- **124 premade decks with Side Decks**: the format's archetypes (Quickdraw Plant, Lightsworn,
  Blackwings, Zombies, X-Sabers, Gladiator Beasts, Frog Monarchs, Tele-DAD, Hero Beat, Six
  Samurai, Machina Gadgets, Gravekeeper's and many more) and 100 real tournament decklists from
  SJC Edison and the Edison community.
- **AI opponents**: easy, normal and hard. Normal and Hard look ahead (`src/ai/planner.ts`): before a Main
  Phase play or a response they try their best few options in copies of the duel, play on through the next turn,
  and keep the one that leaves the better board. They don't cheat: in the copies the Decks are reshuffled and your
  hand and set cards are guesses drawn from your deck's unseen cards. In mirror matches Hard beats the old AI 66%
  of the time and Normal 59% (`npm run test:ai`).
- **Duel screen**: portrait and landscape layouts, card previews, chain display, duel log,
  graveyard viewer that says when a card's effect can be used, a target picker that shows whose
  card and which zone, and an explanation when a card can't be used right now. Response
  prompts (Fewer / Auto / Always) stop only when you want them to. The AI's own turn plays faster than yours; tap to
  hurry it further.
- **Resume duels**: leave a duel and pick it up later, even after closing the app.

### Play modes

- **Home**: built around your next duel. Your deck's art fills the panel, with your ace against a face-down
  mystery deck. **Duel** (or Enter on a keyboard) starts it at once: your last deck against a random meta deck,
  at your last difficulty and match length. The first time, you get a random meta deck too.
- **Play as**: a row of the tier 1 and 2 meta decks on Home; one click starts a duel with that deck.
- **Choose decks**: pick your deck and the AI's, Easy / Normal / Hard, single game or best of three, with side
  decking between games.
- **Play a friend**: online duels on two devices, peer to peer, with a room code.
- **Friends Locals**: a private Swiss tournament for 3 to 8 friends, each on their own device.

### Decks

- **Deck builder**: searchable card database, live banlist and legality checks, test hands, stats,
  Side Deck, and decklist import and export: plain text, `.ydk` files and `ydke://` links (YGOPRODeck, EDOPro,
  Dueling Nexus), with a legality check against the March 2010 list before you import.

### App

- **Phone and laptop**: a bottom tab bar on a phone, a slim side rail on a laptop.
- **Installable app**: add it to your home screen; it runs offline, and updates install
  quietly without interrupting a duel.
- **Sound and music**: card and impact sound effects, haptics, and Lofi Christmas: 20 shuffled lo-fi
  tracks (16 public-domain carols and 4 original tunes, made for the app by `scripts/render-lofi-xmas.cjs`)
  across the menu, duel and pinch playlists. All bundled audio is CC0; Settings → Audio credits lists every
  file. Settings → Your music plays your own audio files instead.
- **Customization**: real-world sleeves and playmats: matte, gloss and foil sleeves, plain neoprene, felt
  and the starter-deck paper mat, and art mats and art sleeves printed with any card's official artwork (or a
  photo of your own). Player name, animation speed.
- **Card images**: every card shows its real scan. The pictures come from the public YGOPRODeck database at
  build time (`scripts/card-images.ts`) and are served by the app itself as small WebP files, cached for offline
  play. After adding cards, run `npm run card-images:map` (and `npm run card-images` to download them locally).
- **Back up and restore**: Settings → Data saves your decks, stats and settings as one
  file, and restores them on this or another phone ("Your music" files are not included).
- **Report a problem**: builds a bug report with your device details that you can share or copy.
- **How to Play**: the format, its duel rules, the card pool and the banlist, in the app.

## Screenshots

| | | |
| :---: | :---: | :---: |
| <img src="docs/screenshots/duel-hub.png" width="190" alt="Duel hub"><br>Duel hub | <img src="docs/screenshots/deck-builder.png" width="190" alt="Deck builder"><br>Deck builder | <img src="docs/screenshots/card-database.png" width="190" alt="Card database"><br>Card database |
| <img src="docs/screenshots/play-a-friend.png" width="190" alt="Play a friend"><br>Play a friend | <img src="docs/screenshots/friends-locals.png" width="190" alt="Friends Locals"><br>Friends Locals | |

## Getting started

```bash
npm install
npm run dev           # http://localhost:5173
npm run build         # production build in dist/
npm run build:single  # single self-contained HTML file in dist-single/
```

Every push to `main` is tested and published to GitHub Pages by `.github/workflows`.

Developer harness: `npm run dev`, then open `/duel-dev.html` (`?gallery` shows every card,
sleeve and playmat; `?mode=spectate&seed=N` runs AI-vs-AI duels).

## Testing

```bash
npm run typecheck
npm test             # everything below except the browser tests
npm run test:rules   # deterministic rules tests (battle, chains, negation, synchro...)
npm run test:sim     # AI-vs-AI duels across all premade decks (catches script errors)
npm run test:replay  # record and replay duels deterministically
npm run test:net     # online duels and reconnects
npm run test:tourney # Swiss pairing, standings and top cut
npx tsx scripts/sim.ts --deck blackwings --vs lightsworn --games 50 --verbose
npx tsx scripts/sim.ts --deck quickdraw-plant --games 1 --log   # full duel log
```

Browser tests (Playwright, against a `npm run build`): `test:routes-e2e`, `test:friend-e2e`,
`test:friends-locals-e2e` and `test:monkey-e2e`.

## Project layout

| Path | Contents |
| --- | --- |
| `src/engine/` | Game state, chain/battle/summon rules, effect context API, replays |
| `src/cards/` | Card DSL (`define.ts`), helpers, banlist and card scripts (`sets/*.ts`) |
| `src/decks/` | Premade and tournament decks, deck validation, side decking |
| `src/ai/` | AI controller, look-ahead planner and opponent personas |
| `src/swiss/` | Swiss pairing, standings and top cut (used by Friends Locals) |
| `src/net/` | Online duels and Friends Locals (PeerJS, peer to peer) |
| `src/ui/` | Duel screen, card rendering, themes, audio, menus and every screen |
| `scripts/` | Headless simulator, rules tests and browser tests |
| `docs/CARD_SCRIPTING.md` | How to add or script new cards |
| `docs/screenshots/` | README screenshots |

## Known simplifications

The engine covers the format's real interactions, but a few rare mechanics are approximated
(each is documented in `docs/engine-requests/`): Gemini monsters use a "Gemini Summon" effect
that consumes the Normal Summon, effects that "end the Battle Phase" stop further attacks instead,
Fusion Summons made by card effects can't be negated by Solemn Judgment, and some lingering effects
(Swords of Revealing Light's countdown) use the chain.
