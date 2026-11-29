// Premade decks: group F. Anti-meta decks (Fossil Dyna Stun, Skill Drain Beatdown, Macro Cosmos) and rogue Lightsworn
// builds (Twilight, Lightsworn Plant, Lightsworn Zombie). These are archetype builds (no `event`), not real placing
// lists; every card is legal under the March 2010 TCG list (src/cards/banlist.ts).
import type { DeckDef } from './types';

/** The usual Synchro toolbox (13 cards); each deck adds its own. */
const TOOLBOX: [string, number][] = [
  ['Stardust Dragon', 2],
  ['Goyo Guardian', 1],
  ['Brionac, Dragon of the Ice Barrier', 1],
  ['Red Dragon Archfiend', 1],
  ['Black Rose Dragon', 1],
  ['Colossal Fighter', 1],
  ['Ancient Fairy Dragon', 1],
  ['Gaia Knight, the Force of Earth', 1],
  ['Magical Android', 1],
  ['Ally of Justice Catastor', 1],
  ['Mist Wurm', 1],
  ['Armory Arm', 1],
];

// ---------------------------------------------------------------------------------------------------------------
// Anti-meta
// ---------------------------------------------------------------------------------------------------------------

const FOSSIL_DYNA_STUN: DeckDef = {
  id: 'fossil-dyna-stun',
  name: 'Fossil Dyna Stun',
  archetype: 'Anti-Meta Stun',
  tier: 3,
  color: '#8a6d3b',
  description:
    'Nobody Special Summons. Three Fossil Dyna Pachycephalo shut off every Special Summon on the field, which stops Synchros, Judgment Dragon, Dark Armed Dragon, Gladiator tags, Zombie revivals and Tele-DAD in one card. The deck itself never Special Summons, so the lock costs nothing. Thunder King Rai-Oh stops searches, Doomcaliber Knight and Kycoo stop monster effects and Graveyard plays, D.D. Warrior Lady and Exiled Force remove what gets through, and Royal Oppression and Dimensional Prison cover the turns Dyna is not on the field.',
  main: [
    // Monsters (18)
    ['Fossil Dyna Pachycephalo', 3],
    ['Thunder King Rai-Oh', 3],
    ['Doomcaliber Knight', 2],
    ['Kycoo the Ghost Destroyer', 2],
    ['D.D. Warrior Lady', 2],
    ['Exiled Force', 1],
    ['Breaker the Magical Warrior', 1],
    ['Caius the Shadow Monarch', 1],
    ['Mobius the Frost Monarch', 1],
    ['Sangan', 1],
    ['Spirit Reaper', 1],
    // Spells (9)
    ['Book of Moon', 3],
    ['Smashing Ground', 2],
    ['Enemy Controller', 1],
    ['Brain Control', 1],
    ['Heavy Storm', 1],
    ['Mystical Space Typhoon', 1],
    // Traps (13)
    ['Dimensional Prison', 3],
    ['Royal Oppression', 2],
    ['Bottomless Trap Hole', 2],
    ['Fiendish Chain', 2],
    ['Solemn Judgment', 1],
    ['Mirror Force', 1],
    ['Torrential Tribute', 1],
    ['Trap Dustshoot', 1],
  ],
  // Synchros only for stolen Tuners on turns Dyna is gone.
  extra: [['Thought Ruler Archfiend', 1], ...TOOLBOX],
  side: [
    // Graveyard hate that does not Special Summon.
    ['Macro Cosmos', 2],
    ['D.D. Crow', 2],
    // Spell/trap removal for Gladiator Beasts and trap-heavy control.
    ['Dust Tornado', 2],
    // Treeborn Frog, Gravekeeper's Spy and other set monsters.
    ['Nobleman of Crossout', 2],
    // Machines and Gadgets.
    ['Cyber Dragon', 2],
    // Blackwing and X-Saber swarms.
    ['Legendary Jujitsu Master', 2],
    ['Prohibition', 1],
    ['Mind Crush', 1],
    ['Royal Decree', 1],
  ],
};

const SKILL_DRAIN_BEAT: DeckDef = {
  id: 'skill-drain-beat',
  name: 'Skill Drain Beatdown',
  archetype: 'Anti-Meta Skill Drain',
  tier: 3,
  color: '#6b4f7a',
  description:
    'Big bodies, no effects. Skill Drain turns Lightsworn, Blackwings, Gladiator Beasts and Monarchs into vanilla monsters, while this deck plays monsters that lose nothing: Gene-Warped Warwolf hits for 2000, Vanity\'s Fiend for 2500, and Treeborn Frog keeps coming back from the Graveyard (its effect works there) as Tribute fodder. When Skill Drain is not up, Thunder King Rai-Oh and Vanity\'s Fiend still lock out searches and Special Summons. Dark Bribe and Solemn Judgment protect the drain.',
  main: [
    // Monsters (19)
    ['Gene-Warped Warwolf', 3],
    ['Thunder King Rai-Oh', 3],
    ["Vanity's Fiend", 2],
    ['Treeborn Frog', 2],
    ['Cyber Dragon', 2],
    ['D.D. Warrior Lady', 2],
    ['Caius the Shadow Monarch', 1],
    ['Mobius the Frost Monarch', 1],
    ['Exiled Force', 1],
    ['Card Trooper', 1],
    ['Spirit Reaper', 1],
    // Spells (8)
    ['Book of Moon', 2],
    ['Smashing Ground', 1],
    ['Enemy Controller', 1],
    ['Brain Control', 1],
    ['Heavy Storm', 1],
    ['Mystical Space Typhoon', 1],
    ['Pot of Avarice', 1],
    // Traps (13)
    ['Skill Drain', 2],
    ['Dark Bribe', 2],
    ['Bottomless Trap Hole', 2],
    ['Dimensional Prison', 2],
    ['Solemn Judgment', 1],
    ['Mirror Force', 1],
    ['Torrential Tribute', 1],
    ['Trap Dustshoot', 1],
    ['Call of the Haunted', 1],
  ],
  extra: [['Chimeratech Fortress Dragon', 1], ['Thought Ruler Archfiend', 1], ...TOOLBOX],
  side: [
    ['Royal Oppression', 2],
    ['Macro Cosmos', 2],
    ['D.D. Crow', 2],
    ['Dust Tornado', 2],
    ['Nobleman of Crossout', 2],
    ['Kycoo the Ghost Destroyer', 2],
    ['Fiendish Chain', 2],
    ['Prohibition', 1],
  ],
};

const MACRO_COSMOS: DeckDef = {
  id: 'macro-cosmos',
  name: 'Macro Cosmos',
  archetype: 'Anti-Meta Banish',
  tier: 3,
  color: '#3f5f8a',
  description:
    'No Graveyard for anyone. Three Macro Cosmos and two Dimensional Fissure banish everything that would go to the Graveyard, which shuts off Lightsworn mills, Judgment Dragon, Dark Armed Dragon, Zombie and Plant revivals, Gladiator Beasts and Treeborn Frog. D.D. Warrior Lady and Banisher of the Radiance carry the theme, Dimensional Alchemist gets stronger as cards are banished, Chaos Sorcerer uses the banished pile in reverse, and Return from the Different Dimension brings your own banished monsters back for a final attack.',
  main: [
    // Monsters (18)
    ['D.D. Warrior Lady', 3],
    ['Banisher of the Radiance', 2],
    ['Dimensional Alchemist', 2],
    ['Thunder King Rai-Oh', 2],
    ['Cyber Dragon', 2],
    ['D.D. Crow', 2],
    ['Chaos Sorcerer', 1],
    ['Kycoo the Ghost Destroyer', 1],
    ['Exiled Force', 1],
    ['Caius the Shadow Monarch', 1],
    ['Breaker the Magical Warrior', 1],
    // Spells (9)
    ['Dimensional Fissure', 2],
    ['Book of Moon', 2],
    ['Smashing Ground', 1],
    ['Brain Control', 1],
    ['Heavy Storm', 1],
    ['Mystical Space Typhoon', 1],
    ['Allure of Darkness', 1],
    // Traps (13)
    ['Macro Cosmos', 3],
    ['Bottomless Trap Hole', 2],
    ['Dimensional Prison', 2],
    ['Solemn Judgment', 1],
    ['Mirror Force', 1],
    ['Torrential Tribute', 1],
    ['Trap Dustshoot', 1],
    ['Return from the Different Dimension', 1],
    ['Call of the Haunted', 1],
  ],
  extra: [['Chimeratech Fortress Dragon', 1], ['Thought Ruler Archfiend', 1], ...TOOLBOX],
  side: [
    ['Royal Oppression', 2],
    ['Fossil Dyna Pachycephalo', 2],
    ['Dust Tornado', 2],
    ['Nobleman of Crossout', 2],
    ['Fiendish Chain', 2],
    ['Legendary Jujitsu Master', 2],
    ['Royal Decree', 2],
    ['Prohibition', 1],
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Rogue Lightsworn
// ---------------------------------------------------------------------------------------------------------------

const LIGHTSWORN_TWILIGHT: DeckDef = {
  id: 'lightsworn-twilight',
  name: 'Lightsworn Twilight',
  archetype: 'Lightsworn Twilight',
  tier: 3,
  color: '#a08a3a',
  description:
    'Lightsworn mixed with a DARK engine. The mills feed both halves: Lightsworn names for Judgment Dragon, DARK monsters for Dark Armed Dragon, and both for Chaos Sorcerer. Dark Grepher and Armageddon Knight put DARK monsters in the Graveyard on demand, Destiny Hero - Malicious banishes itself to call the second copy for Level 6 Synchros, and Allure of Darkness draws off the banished DARK.',
  main: [
    // Monsters (21)
    ['Judgment Dragon', 2],
    ['Lyla, Lightsworn Sorceress', 2],
    ['Ryko, Lightsworn Hunter', 2],
    ['Wulf, Lightsworn Beast', 2],
    ['Lumina, Lightsworn Summoner', 1],
    ['Garoth, Lightsworn Warrior', 1],
    ['Ehren, Lightsworn Monk', 1],
    ['Dark Armed Dragon', 1],
    ['Dark Grepher', 2],
    ['Armageddon Knight', 1],
    ['Destiny Hero - Malicious', 2],
    ['Necro Gardna', 1],
    ['Plaguespreader Zombie', 1],
    ['Gorz the Emissary of Darkness', 1],
    ['Chaos Sorcerer', 1],
    // Spells (11)
    ['Solar Recharge', 3],
    ['Charge of the Light Brigade', 1],
    ['Allure of Darkness', 1],
    ['Foolish Burial', 1],
    ['Book of Moon', 1],
    ['Brain Control', 1],
    ['Heavy Storm', 1],
    ['Mystical Space Typhoon', 1],
    ['Pot of Avarice', 1],
    // Traps (8)
    ['Bottomless Trap Hole', 2],
    ['Solemn Judgment', 1],
    ['Mirror Force', 1],
    ['Torrential Tribute', 1],
    ['Trap Dustshoot', 1],
    ['Dimensional Prison', 1],
    ['Call of the Haunted', 1],
  ],
  extra: [['Thought Ruler Archfiend', 1], ['Chimeratech Fortress Dragon', 1], ...TOOLBOX],
  side: [
    ['D.D. Crow', 2],
    ['Cyber Dragon', 2],
    ['Royal Decree', 2],
    ['Dust Tornado', 2],
    ['Nobleman of Crossout', 2],
    ['Smashing Ground', 2],
    ['Consecrated Light', 2],
    ['Mind Crush', 1],
  ],
};

const LIGHTSWORN_PLANT: DeckDef = {
  id: 'lightsworn-plant',
  name: 'Lightsworn Plant',
  archetype: 'Lightsworn Plant',
  tier: 3,
  color: '#7a9a3a',
  description:
    'Lightsworn mills that turn into Synchros. Dandylion leaves two Fluff Tokens whenever it is milled or discarded, Lonefire Blossom Tributes a Plant to pull another from the Deck, and Debris Dragon revives Ryko, Dandylion or Lonefire for an instant Black Rose Dragon or Stardust Dragon. The tokens also pay for Celestia, and Judgment Dragon still closes the game.',
  main: [
    // Monsters (21)
    ['Judgment Dragon', 2],
    ['Ryko, Lightsworn Hunter', 2],
    ['Lyla, Lightsworn Sorceress', 2],
    ['Wulf, Lightsworn Beast', 2],
    ['Lumina, Lightsworn Summoner', 1],
    ['Garoth, Lightsworn Warrior', 1],
    ['Celestia, Lightsworn Angel', 1],
    ['Lonefire Blossom', 2],
    ['Dandylion', 2],
    ['Debris Dragon', 2],
    ['Plaguespreader Zombie', 1],
    ['Necro Gardna', 1],
    ['Card Trooper', 1],
    ['Gorz the Emissary of Darkness', 1],
    // Spells (12)
    ['Solar Recharge', 3],
    ['Charge of the Light Brigade', 1],
    ['Foolish Burial', 1],
    ['Pot of Avarice', 1],
    ['Book of Moon', 2],
    ['Smashing Ground', 1],
    ['Brain Control', 1],
    ['Heavy Storm', 1],
    ['Mystical Space Typhoon', 1],
    // Traps (7)
    ['Bottomless Trap Hole', 2],
    ['Solemn Judgment', 1],
    ['Mirror Force', 1],
    ['Torrential Tribute', 1],
    ['Dimensional Prison', 1],
    ['Call of the Haunted', 1],
  ],
  extra: [['Thought Ruler Archfiend', 1], ['Explosive Magician', 1], ...TOOLBOX],
  side: [
    ['D.D. Crow', 2],
    ['Cyber Dragon', 2],
    ['Royal Decree', 2],
    ['Dust Tornado', 2],
    ['Nobleman of Crossout', 2],
    ['Consecrated Light', 3],
    ['Honest', 2],
  ],
};

const LIGHTSWORN_ZOMBIE: DeckDef = {
  id: 'lightsworn-zombie',
  name: 'Lightsworn Zombie',
  archetype: 'Lightsworn Zombie',
  tier: 3,
  color: '#6f7a5a',
  description:
    'Lightsworn that mills its own revival engine. Mezuki, Goblin Zombie and Plaguespreader Zombie do their work from the Graveyard, so every Lumina and Lyla mill is card advantage: Mezuki banishes itself to bring back any Zombie, Zombie Master discards a monster to revive one, and Pyramid Turtle and Goblin Zombie search the next. Plaguespreader turns the revived Zombies into Doomkaiser Dragon, Revived King Ha Des and the Synchro toolbox, while Judgment Dragon clears the field.',
  main: [
    // Monsters (21)
    ['Judgment Dragon', 2],
    ['Ryko, Lightsworn Hunter', 2],
    ['Lyla, Lightsworn Sorceress', 2],
    ['Wulf, Lightsworn Beast', 2],
    ['Lumina, Lightsworn Summoner', 1],
    ['Garoth, Lightsworn Warrior', 1],
    ['Ehren, Lightsworn Monk', 1],
    ['Zombie Master', 2],
    ['Goblin Zombie', 2],
    ['Mezuki', 1],
    ['Plaguespreader Zombie', 1],
    ['Pyramid Turtle', 1],
    ['Card Trooper', 1],
    ['Necro Gardna', 1],
    ['Gorz the Emissary of Darkness', 1],
    // Spells (12)
    ['Solar Recharge', 3],
    ['Charge of the Light Brigade', 1],
    ['Foolish Burial', 1],
    ['Pot of Avarice', 1],
    ['Book of Moon', 2],
    ['Smashing Ground', 1],
    ['Brain Control', 1],
    ['Heavy Storm', 1],
    ['Mystical Space Typhoon', 1],
    // Traps (7)
    ['Bottomless Trap Hole', 2],
    ['Solemn Judgment', 1],
    ['Mirror Force', 1],
    ['Torrential Tribute', 1],
    ['Dimensional Prison', 1],
    ['Call of the Haunted', 1],
  ],
  extra: [['Doomkaiser Dragon', 1], ['Revived King Ha Des', 1], ...TOOLBOX.filter(([n]) => n !== 'Armory Arm')],
  side: [
    ['D.D. Crow', 2],
    ['Cyber Dragon', 2],
    ['Royal Decree', 2],
    ['Dust Tornado', 2],
    ['Nobleman of Crossout', 2],
    ['Consecrated Light', 3],
    ['Honest', 2],
  ],
};

export const DECKS: DeckDef[] = [
  FOSSIL_DYNA_STUN,
  SKILL_DRAIN_BEAT,
  MACRO_COSMOS,
  LIGHTSWORN_TWILIGHT,
  LIGHTSWORN_PLANT,
  LIGHTSWORN_ZOMBIE,
];
