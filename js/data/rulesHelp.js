// Beginner D&D 5e Rules Cheat Sheet & Glossary
import { CONDITIONS } from './conditions.js';

// Spell role badges, explained here so the Spellcasting tab stays
// compact. Chip colors are tuned for this dark modal (the spell cards
// wear the same roles on their lighter rows).
const SPELL_BADGE_FAQ_ROLES = [
  { cls: 'bg-red-500/20 border border-red-600/50 text-red-300 font-bold', label: 'Damage', tip: 'hurt enemies' },
  { cls: 'bg-emerald-500/20 border border-emerald-600/50 text-emerald-300 font-bold', label: 'Healing', tip: 'restore hit points' },
  { cls: 'bg-sky-500/20 border border-sky-600/50 text-sky-300 font-bold', label: 'Defense', tip: 'protect & shield' },
  { cls: 'bg-amber-500/20 border border-amber-600/50 text-amber-300 font-bold', label: 'Buff', tip: 'strengthen allies' },
  { cls: 'bg-purple-500/20 border border-purple-600/50 text-purple-300 font-bold', label: 'Control', tip: 'hinder enemies' },
  { cls: 'bg-stone-700/70 border border-stone-500/60 text-stone-200 font-bold', label: 'Utility', tip: 'explore & solve problems' }
];
const SPELL_BADGE_FAQ_ANSWER = 'Every spell wears a colored role badge — a quick hint at what it is FOR, so you can pick with confidence instead of reading every description: ' +
  SPELL_BADGE_FAQ_ROLES.map(r => `<span class="px-2 py-0.5 rounded ${r.cls}">${r.label}</span> ${r.tip}`).join('&nbsp;&nbsp;') +
  '. Some spells add a note to their badge (like "Healing (Bonus Action!)") — the color still tells you the role.';

export const RULES_HELP = {
  combatTurn: {
    title: 'What Can I Do on My Turn in Combat?',
    sections: [
      {
        name: '1. Movement',
        icon: 'footprints',
        description: 'You can move up to your speed (usually 25–35 ft). You can break up your movement before and after your Action!'
      },
      {
        name: '2. One Action',
        icon: 'sword',
        description: 'Your main thing: Attack, Cast a Spell, Dash, Disengage, Dodge, Help, Hide, Ready, or Use an Object.'
      },
      {
        name: '3. Bonus Action (if unlocked)',
        icon: 'zap',
        description: 'You only get a Bonus Action if a specific spell (like Healing Word or Misty Step), class feature (like Cunning Action, Second Wind, or Rage), or dual-wielding weapon enables it.'
      },
      {
        name: '4. Reaction (once per round)',
        icon: 'shield',
        description: 'An instant response to an enemy trigger that can happen on anyone’s turn (e.g. Opportunity Attack when an enemy walks away, or the Shield spell when hit).'
      },
      {
        name: '5. Free Object Interaction',
        icon: 'hand',
        description: 'Draw a sword, open an unlocked door, or pull a lever once per turn as part of your movement or action.'
      }
    ]
  },

  actions: [
    {
      name: 'Attack',
      description: 'Make a melee or ranged attack with a weapon or unarmed strike. Roll 1d20 + your attack bonus. If it matches or beats the target’s Armor Class (AC), you hit and roll damage!'
    },
    {
      name: 'Cast a Spell',
      description: 'Cast a spell that has a casting time of 1 action (e.g. Fire Bolt, Bless, Guiding Bolt).'
    },
    {
      name: 'Dash',
      description: 'Double your movement speed for the current turn (e.g. 30 ft becomes 60 ft).'
    },
    {
      name: 'Disengage',
      description: 'Prevent enemies from making opportunity attacks against you when you move away from them this turn.'
    },
    {
      name: 'Dodge',
      description: 'Focus entirely on defense. Any attack roll made against you has disadvantage, and you make Dexterity saving throws with advantage until your next turn!'
    },
    {
      name: 'Help',
      description: 'Lend aid to an ally. The ally gains advantage on the next ability check or attack roll they make against a target within 5 feet of you.'
    },
    {
      name: 'Hide',
      description: 'Make a Dexterity (Stealth) check to conceal yourself behind cover or obscurity.'
    },
    {
      name: 'Ready',
      description: 'Wait for a specific trigger before acting (e.g. "If the goblin steps through the doorway, I shoot my bow!"). Uses your Reaction when triggered.'
    },
    {
      name: 'Search',
      description: 'Devote your attention to finding something with a Wisdom (Perception) or Intelligence (Investigation) check.'
    },
    {
      name: 'Use an Object',
      description: 'Drink a potion, activate a magic item, or use complex adventuring gear.'
    }
  ],

  // Derived from the single source of truth (js/data/conditions.js)
  // so the cheat sheet always lists the full PHB set with the same
  // explanations the sheet's condition badges use.
  conditions: Object.values(CONDITIONS).map(c => ({ name: c.name, effect: c.description })),

  faq: [
    {
      question: 'How do I get my ability scores?',
      answer: 'Roll 4d6 and drop the lowest die, then add the other three. Do that separately for each of the six scores (STR, DEX, CON, INT, WIS, CHA). In the wizard, tap Roll on a stat card — the 3D dice tumble one-by-one and the lowest greys out after all four land. You can also use Auto-Assign for the Standard Array (15, 14, 13, 12, 10, 8).'
    },
    {
      question: 'What is the difference between a score and a modifier?',
      answer: 'Your score is the number (e.g. 16). Your modifier is (Score − 10) ÷ 2 rounded down — 16 becomes +3. You add the modifier to attacks, damage, saves, and checks. The chart in Step 3 shows 1 → −5, 2–3 → −4, 10–11 → +0, 20–21 → +5, up to 30 → +10.'
    },
    {
      question: 'How does the dice tray work?',
      answer: 'Click any die tile to add one to your pool (click again for more, right-click to remove one). Clear dice empties the pool. Type a modifier or use −/+ to add it, then hit the big Roll button. Advantage/Disadvantage only apply when the pool is exactly 1d20.'
    },
    {
      question: 'What is Advantage and Disadvantage?',
      answer: 'Advantage: roll 2d20 and take the higher. Disadvantage: roll 2d20 and take the lower. You have advantage when the situation favors you (hiding, attacking a blind foe). They cancel out — you never roll 3d20 for “double advantage.”'
    },
    {
      question: 'When do I pick my subclass or Pact Boon?',
      answer: 'Subclass unlocks at its level (Cleric/Warlock/Sorcerer at 1, Druid/Wizard at 2, others at 3). The wizard lets you plan it early and the Level-Up popup confirms it. Warlock Pact Boon (Blade / Tome / Chain) unlocks at Level 3. You can change either pick again in the Level-Up popup.'
    },
    {
      question: 'When do I get stat boosts (ASI/Feats)?',
      answer: 'Every 4 levels (4, 8, 12, 16, 19) you choose: +2 to one ability, +1 to two abilities, or a feat from the Level-Up popup. That is on top of racial bonuses, which are added automatically.'
    },
    {
      question: 'What is proficiency?',
      answer: 'Your proficiency bonus (+2 at levels 1–4, up to +6 at 17–20) is added to 2 saving throws, 2+ skills, and weapon attacks you are proficient with. It is shown as a ★ on saves/skills.'
    },
    {
      question: 'Short Rest vs Long Rest — what is the difference?',
      answer: 'Short Rest (1 hour): spend Hit Dice (roll die + CON) to heal; Warlocks recharge pact slots. Long Rest (8 hours): regain all HP and spell slots, regain half your Hit Dice. Use the Rest buttons on your sheet — it enforces these rules.'
    },
    {
      question: 'How do I save or share a character?',
      answer: 'Characters auto-save in your browser. Backup All downloads every character as JSON; Import JSON restores them (each import gets a new ID, so it never overwrites). Export PDF fills the official character-sheet PDF.'
    },
    {
      question: 'What do Natural 20 and Natural 1 do?',
      answer: 'On attack rolls: Nat 20 always hits and crits (double the damage dice); Nat 1 always misses. Nat 20/1 does NOT auto-succeed/fail on saves or skill checks — just add the number and modifiers. On death saves, Nat 20 wakes you with 1 HP, Nat 1 counts as two failures.'
    },
    {
      question: 'What do the colored badges on spells mean?',
      answer: SPELL_BADGE_FAQ_ANSWER
    }
  ],

  basics: [
    {
      name: 'The Core D&D Rule (d20 Roll)',
      description: 'Whenever you attempt an uncertain action, roll a 20-sided die (d20), add the relevant ability modifier and proficiency bonus (if proficient), and compare to a Target Number: Armor Class (AC) for attacks, or Difficulty Class (DC) for skill checks and saving throws.'
    },
    {
      name: 'Advantage & Disadvantage',
      description: 'If circumstances favor you (e.g. attacking a blind enemy), roll 2d20 and take the HIGHER result. If circumstances hinder you (e.g. shooting into fog), roll 2d20 and take the LOWER result. They cancel each other out and never stack.'
    },
    {
      name: 'Critical Hits & Natural 1s',
      description: 'Rolling a 20 on an attack roll is an automatic hit and a Critical Hit (roll all damage dice twice!). Rolling a 1 is an automatic miss, no matter your bonuses.'
    },
    {
      name: 'Short Rest vs Long Rest',
      description: 'Short Rest (1 hour): Spend available Hit Dice (roll die + CON modifier) to regain hit points; Warlocks regain spell slots. Long Rest (8 hours): Regain all HP, reset all spell slots, and regain half of your maximum Hit Dice.'
    },
    {
      name: 'Death Saving Throws',
      description: 'When reduced to 0 HP, you fall unconscious. On your turn, roll a flat d20 (no modifiers): 10 or higher is a Success, 9 or lower is a Failure. 3 Successes = you stabilize. 3 Failures = character death. A natural 20 immediately regains 1 HP and brings you back to consciousness! A natural 1 counts as 2 failures!'
    }
  ]
};
