// PHB 2014 Conditions (Appendix A) — the full set of fifteen.
// Each carries a one-line summary for the sheet badge and a full
// plain-English description shown in the Add Condition picker and
// the Rules Cheat Sheet. Explanations live HERE, one source of truth.

export const CONDITIONS = {
  blinded: {
    name: 'Blinded',
    icon: 'eye-off',
    summary: "You can't see — your attacks roll at disadvantage, attacks against you get advantage.",
    description: "You can't see. You automatically fail any check that requires sight. Attack rolls against you have advantage, and your attack rolls have disadvantage."
  },
  charmed: {
    name: 'Charmed',
    icon: 'heart',
    summary: "You can't attack whoever charmed you, and they get advantage when talking you around.",
    description: "You can't attack the charmer or target them with harmful abilities or spells. The charmer has advantage on any ability check to interact with you socially."
  },
  deafened: {
    name: 'Deafened',
    icon: 'volume-x',
    summary: "You can't hear — hearing-based checks fail automatically.",
    description: "You can't hear. You automatically fail any ability check that requires hearing."
  },
  frightened: {
    name: 'Frightened',
    icon: 'ghost',
    summary: "Disadvantage on checks and attacks while you can see the thing you fear — and you can't move closer to it.",
    description: "You have disadvantage on ability checks and attack rolls while the source of your fear is within your line of sight. You can't willingly move closer to it."
  },
  grappled: {
    name: 'Grappled',
    icon: 'grab',
    summary: 'Your speed is 0 until you break free — an Athletics or Acrobatics contest against the grappler.',
    description: "Your speed becomes 0. Escape with an Athletics (STR) or Acrobatics (DEX) contest against the grappler — or when something moves you out of their reach (teleport, knockback)."
  },
  incapacitated: {
    name: 'Incapacitated',
    icon: 'ban',
    summary: 'No actions and no reactions while this lasts.',
    description: "You can't take actions or reactions."
  },
  invisible: {
    name: 'Invisible',
    icon: 'venetian-mask',
    summary: "Unseeable — attacks against you have disadvantage, your attacks have advantage.",
    description: "You can't be seen without magic or special senses. Attacks against you have disadvantage, and your attack rolls have advantage. You can still be heard, smelled, or tracked."
  },
  paralyzed: {
    name: 'Paralyzed',
    icon: 'zap-off',
    summary: 'Frozen — auto-fail STR & DEX saves, and hits from within 5 ft are automatic criticals.',
    description: "You're incapacitated, can't move or speak, and automatically fail STR and DEX saving throws. Attacks against you have advantage, and any attacker within 5 feet that hits you scores an automatic critical hit."
  },
  petrified: {
    name: 'Petrified',
    icon: 'gem',
    summary: 'Turned to stone — incapacitated, unaware, resistant to poison, immune to disease.',
    description: "You're transformed into stone: incapacitated, unable to move or speak, unaware of your surroundings. You auto-fail STR and DEX saves, resist poison, are immune to disease, and don't age, breathe, or eat. Attacks against you have advantage, and hits from within 5 feet are automatic criticals."
  },
  poisoned: {
    name: 'Poisoned',
    icon: 'flask-conical',
    summary: 'Disadvantage on your attack rolls and ability checks.',
    description: "You have disadvantage on attack rolls and ability checks."
  },
  prone: {
    name: 'Prone',
    icon: 'arrow-down-to-line',
    summary: 'On the ground — melee hits against you get advantage (ranged get disadvantage); standing costs half your speed.',
    description: "You're lying down. Your only movement is crawling at half speed unless you stand up, which costs half your movement. Melee attacks against you have advantage when the attacker is within 5 feet; ranged attacks against you have disadvantage. Your own attack rolls have disadvantage."
  },
  restrained: {
    name: 'Restrained',
    icon: 'lock',
    summary: 'Held in place — speed 0, your attacks at disadvantage, DEX saves at disadvantage.',
    description: "Your speed becomes 0. Attack rolls against you have advantage, your attack rolls have disadvantage, and you have disadvantage on DEX saving throws."
  },
  stunned: {
    name: 'Stunned',
    icon: 'zap',
    summary: 'Staggered — incapacitated, auto-fail STR & DEX saves, attackers get advantage.',
    description: "You're incapacitated, can't move, and can speak only falteringly. You automatically fail STR and DEX saving throws, and attack rolls against you have advantage."
  },
  unconscious: {
    name: 'Unconscious',
    icon: 'moon',
    summary: 'Out cold — you drop what you hold, auto-fail STR & DEX saves, hits from 5 ft auto-crit.',
    description: "You're incapacitated, fall prone, drop everything you're holding, and are unaware of your surroundings. You automatically fail STR and DEX saving throws, attacks against you have advantage, and any attacker within 5 feet that hits you scores an automatic critical hit. This is what 0 HP means — track it with your death saves!"
  },
  exhaustion: {
    name: 'Exhaustion',
    icon: 'battery-low',
    summary: 'Six worsening levels — each long rest removes one level.',
    description: "Measured in levels 1-6, each adding to the last: 1 — disadvantage on ability checks; 2 — speed halved; 3 — disadvantage on attack rolls and saving throws; 4 — hit point maximum halved; 5 — speed reduced to 0; 6 — death. A long rest removes one level; resting a full day with adequate food and drink removes all of it."
  }
};

// PHB exhaustion: six cumulative levels, each adding to the last.
// A long rest removes one level; a full day of rest with food and
// drink clears them all.
export const EXHAUSTION_LEVEL_EFFECTS = [
  'Disadvantage on ability checks',
  'Speed halved',
  'Disadvantage on attack rolls and saving throws',
  'Hit point maximum halved',
  'Speed reduced to 0',
  'Death'
];
export function exhaustionEffectText(level) {
  if (!level || level < 1 || level > 6) return '';
  return EXHAUSTION_LEVEL_EFFECTS.slice(0, level).join(' · ');
}

// Conditions that pin a hero's speed to 0 (PHB): grappled, restrained,
// paralyzed, stunned, unconscious, petrified.
export const SPEED_ZERO_CONDITIONS = ['grappled', 'restrained', 'paralyzed', 'stunned', 'unconscious', 'petrified'];

// Mechanical roll tilt (PHB): poisoned, blinded, frightened, prone and
// restrained tilt attacks; poisoned, blinded and frightened tilt checks
// and initiative; exhaustion 1 tilts checks, 3 tilts attacks and saves;
// restrained tilts DEX saves; invisibility grants attack advantage.
// Advantage and disadvantage cancel each other. Returns
// { mode: 'advantage'|'disadvantage'|'', why: 'Poisoned' }.
// True when conditions or exhaustion have mechanically changed the
// hero's speed (halved or zeroed) — for red highlighting on the sheet.
export function isSpeedAltered(conditions, exhaustion) {
  const cond = conditions || [];
  const exh = Math.max(exhaustion || 0, cond.includes('exhaustion') ? 1 : 0);
  return exh >= 2 || cond.some(c => SPEED_ZERO_CONDITIONS.includes(c));
}

// True when exhaustion level 4+ has halved the hit point maximum.
export function isMaxHpAltered(conditions, exhaustion) {
  const cond = conditions || [];
  const exh = Math.max(exhaustion || 0, cond.includes('exhaustion') ? 1 : 0);
  return exh >= 4;
}

export function rollModeInfo(conditions, exhaustion, kind, stat) {
  const cond = conditions || [];
  const exh = exhaustion || 0;
  const reasons = [];
  let disadv = false;
  let adv = false;
  const flag = (id) => {
    disadv = true;
    reasons.push((CONDITIONS[id] && CONDITIONS[id].name) || id);
  };
  if (kind === 'attack') {
    ['poisoned', 'blinded', 'frightened', 'prone', 'restrained'].forEach(id => { if (cond.includes(id)) flag(id); });
    if (exh >= 3) { disadv = true; reasons.push('Exhaustion'); }
    if (cond.includes('invisible')) adv = true;
  } else if (kind === 'check' || kind === 'initiative') {
    ['poisoned', 'blinded', 'frightened'].forEach(id => { if (cond.includes(id)) flag(id); });
    if (exh >= 1) { disadv = true; reasons.push('Exhaustion'); }
  } else if (kind === 'save') {
    if (exh >= 3) { disadv = true; reasons.push('Exhaustion'); }
    if (stat === 'dex' && cond.includes('restrained')) flag('restrained');
  }
  if (adv && disadv) return { mode: '', why: 'advantage and disadvantage cancel' };
  const why = [...new Set(reasons)].slice(0, 2).join(', ');
  return { mode: adv ? 'advantage' : (disadv ? 'disadvantage' : ''), why };
}
