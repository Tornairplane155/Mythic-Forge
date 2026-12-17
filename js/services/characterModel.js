import { RACES } from '../data/races.js';
import { CLASSES } from '../data/classes.js';
import { ARMOR, WEAPONS } from '../data/equipment.js';
import { SPEED_ZERO_CONDITIONS } from '../data/conditions.js';

// Hard cap for ability scores. The normal progression tops out via Ability
// Score Improvements around 20–22; players may deliberately overcap past that
// ceiling, but the hard cap is 30 and nothing can ever exceed it.
export const ABILITY_SCORE_HARD_CAP = 30;

export const SKILL_LIST = [
  { name: 'Acrobatics', ability: 'dex' },
  { name: 'Animal Handling', ability: 'wis' },
  { name: 'Arcana', ability: 'int' },
  { name: 'Athletics', ability: 'str' },
  { name: 'Deception', ability: 'cha' },
  { name: 'History', ability: 'int' },
  { name: 'Insight', ability: 'wis' },
  { name: 'Intimidation', ability: 'cha' },
  { name: 'Investigation', ability: 'int' },
  { name: 'Medicine', ability: 'wis' },
  { name: 'Nature', ability: 'int' },
  { name: 'Perception', ability: 'wis' },
  { name: 'Performance', ability: 'cha' },
  { name: 'Persuasion', ability: 'cha' },
  { name: 'Religion', ability: 'int' },
  { name: 'Sleight of Hand', ability: 'dex' },
  { name: 'Stealth', ability: 'dex' },
  { name: 'Survival', ability: 'wis' }
];

export function getAbilityModifier(score) {
  const s = parseInt(score, 10) || 10;
  return Math.floor((s - 10) / 2);
}

export function formatModifier(mod) {
  const m = parseInt(mod, 10) || 0;
  return m >= 0 ? `+${m}` : `${m}`;
}

export function getProficiencyBonus(level) {
  const lvl = parseInt(level, 10) || 1;
  return Math.ceil(1 + lvl / 4); // +2 at lv 1-4
}

export function calculateDerivedStats(character) {
  const race = RACES[character.raceId];
  const charClass = CLASSES[character.classId];
  const level = character.level || 1;
  const profBonus = getProficiencyBonus(level);
  // Exhaustion level (PHB 1-6; a legacy 'exhaustion' condition = 1).
  const exhaustion = Math.max(
    character.exhaustion || 0,
    (character.conditions || []).includes('exhaustion') ? 1 : 0
  );

  // Compute final ability scores including racial bonuses
  const finalAbilities = { ...character.baseAbilities };
  if (race) {
    if (race.abilityBonus) {
      for (const [stat, bonus] of Object.entries(race.abilityBonus)) {
        if (stat !== 'anyChoiceCount') {
          finalAbilities[stat] = (finalAbilities[stat] || 10) + bonus;
        }
      }
    }
    // Subrace bonus
    if (character.subraceId && race.subraces) {
      const subrace = race.subraces.find(s => s.id === character.subraceId);
      if (subrace && subrace.abilityBonus) {
        for (const [stat, bonus] of Object.entries(subrace.abilityBonus)) {
          finalAbilities[stat] = (finalAbilities[stat] || 10) + bonus;
        }
      }
    }
    // Half-elf extra choices
    if (character.extraAbilityChoices && Array.isArray(character.extraAbilityChoices)) {
      for (const stat of character.extraAbilityChoices) {
        finalAbilities[stat] = (finalAbilities[stat] || 10) + 1;
      }
    }
  }

  // Barbarian Level 20 Primal Champion (+4 STR & +4 CON, max 24)
  if (character.classId === 'barbarian' && level >= 20) {
    finalAbilities.str = (finalAbilities.str || 10) + 4;
    finalAbilities.con = (finalAbilities.con || 10) + 4;
  }

  // Compute modifiers
  const abilityMods = {
    str: getAbilityModifier(finalAbilities.str),
    dex: getAbilityModifier(finalAbilities.dex),
    con: getAbilityModifier(finalAbilities.con),
    int: getAbilityModifier(finalAbilities.int),
    wis: getAbilityModifier(finalAbilities.wis),
    cha: getAbilityModifier(finalAbilities.cha)
  };

  // Saving throws
  const savingThrows = {};
  const classSaves = charClass ? charClass.savingThrows : [];
  for (const stat of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
    let isProf = classSaves.includes(stat);
    // Monk Level 14 Diamond Soul grants proficiency in ALL saving throws
    if (character.classId === 'monk' && level >= 14) isProf = true;
    // Rogue Level 15 Slippery Mind grants proficiency in Wisdom saving throws
    if (character.classId === 'rogue' && level >= 15 && stat === 'wis') isProf = true;
    savingThrows[stat] = {
      isProficient: isProf,
      bonus: abilityMods[stat] + (isProf ? profBonus : 0)
    };
  }

  // Skills
  const skills = {};
  const profSkills = character.proficientSkills || [];
  const expertSkills = character.expertSkills || [];
  for (const skill of SKILL_LIST) {
    const isProf = profSkills.includes(skill.name);
    const isExp = expertSkills.includes(skill.name);
    let bonus = abilityMods[skill.ability];
    if (isExp) {
      bonus += profBonus * 2;
    } else if (isProf) {
      bonus += profBonus;
    } else if (character.classId === 'bard' && level >= 2) {
      // Jack of All Trades
      bonus += Math.floor(profBonus / 2);
    }
    skills[skill.name] = {
      ability: skill.ability,
      isProficient: isProf,
      isExpert: isExp,
      bonus
    };
  }

  // Passive Perception
  const passivePerception = 10 + (skills['Perception'] ? skills['Perception'].bonus : abilityMods.wis);

  // Initiative
  let initiative = abilityMods.dex;
  if (character.classId === 'bard' && level >= 2 && !skills['Perception']?.isProficient) {
    initiative += Math.floor(profBonus / 2);
  }

  // Armor Class Calculation
  let baseAC = 10;
  let dexBonus = abilityMods.dex;
  let equippedArmor = character.equippedArmor ? ARMOR[character.equippedArmor] : null;
  // A shield accidentally stored as "equipped armor" (old data) is a
  // shield, not body armor — fold its bonus in instead of producing a
  // NaN AC from the missing baseAC.
  let strayShieldBonus = 0;
  if (equippedArmor && equippedArmor.type === 'shield') {
    strayShieldBonus = equippedArmor.acBonus || 2;
    equippedArmor = null;
  }

  if (equippedArmor) {
    baseAC = equippedArmor.baseAC;
    if (equippedArmor.type === 'light') {
      dexBonus = abilityMods.dex;
    } else if (equippedArmor.type === 'medium') {
      dexBonus = Math.min(2, abilityMods.dex);
    } else if (equippedArmor.type === 'heavy') {
      dexBonus = 0;
    }
  } else {
    // Unarmored Defense options
    if (character.classId === 'barbarian') {
      baseAC = 10 + abilityMods.dex + abilityMods.con;
      dexBonus = 0;
    } else if (character.classId === 'monk') {
      baseAC = 10 + abilityMods.dex + abilityMods.wis;
      dexBonus = 0;
    } else if (character.classId === 'sorcerer' && character.subclassId === 'draconic-bloodline') {
      baseAC = 13;
      dexBonus = abilityMods.dex;
    } else {
      baseAC = 10;
      dexBonus = abilityMods.dex;
    }
  }

  let shieldBonus = 0;
  if (character.hasShield) {
    shieldBonus = 2;
  }
  // Fighter/Paladin Defense fighting style
  let defenseBonus = 0;
  if (equippedArmor && character.fightingStyle === 'Defense') {
    defenseBonus = 1;
  }

  const armorClass = baseAC + dexBonus + shieldBonus + strayShieldBonus + defenseBonus;

  // Max Hit Points
  const hitDie = charClass ? charClass.hitDie : 8;
  let maxHp = hitDie + abilityMods.con;
  if (level > 1) {
    const avgPerLevel = Math.floor(hitDie / 2) + 1;
    maxHp += (level - 1) * (avgPerLevel + abilityMods.con);
  }
  // Hill Dwarf bonus (+1 HP per level)
  if (character.subraceId === 'hill-dwarf') {
    maxHp += level;
  }
  // Draconic Sorcerer bonus (+1 HP per level)
  if (character.classId === 'sorcerer' && character.subclassId === 'draconic-bloodline') {
    maxHp += level;
  }
  // Ensure minimum HP is 1
  // Exhaustion level 4 halves the hit point maximum (PHB).
  if (exhaustion >= 4) maxHp = Math.floor(maxHp / 2);
  maxHp = Math.max(1, maxHp);

  // Speed (quick-create menu allows a custom walking speed)
  let speed = (race ? race.speed : 30);
  if (character.subraceId === 'wood-elf') speed = 35;
  // Monk Unarmored Movement bonus progression from Progression Guide (+10 at 2, +15 at 6, +20 at 10, +25 at 14, +30 at 18)
  if (character.classId === 'monk' && level >= 2) {
    if (level >= 18) speed += 30;
    else if (level >= 14) speed += 25;
    else if (level >= 10) speed += 20;
    else if (level >= 6) speed += 15;
    else speed += 10;
  }
  // Barbarian Fast Movement (Level 5+): +10 ft while not wearing heavy armor
  if (character.classId === 'barbarian' && level >= 5) {
    const isHeavy = equippedArmor && equippedArmor.type === 'heavy';
    if (!isHeavy) speed += 10;
  }
  // Heavy armor you're not strong enough for slows you 10 feet (PHB) —
  // dwarves shrug it off: their speed is never reduced by heavy armor.
  if (equippedArmor && equippedArmor.type === 'heavy' && equippedArmor.minStr &&
      (finalAbilities.str || 10) < equippedArmor.minStr && character.raceId !== 'dwarf') {
    speed -= 10;
  }
  if (character.customSpeed) speed = character.customSpeed;
  // Conditions and exhaustion move speed (PHB): several conditions pin
  // it to 0, exhaustion level 2 halves it, level 5 zeroes it.
  if ((character.conditions || []).some(c => SPEED_ZERO_CONDITIONS.includes(c))) speed = 0;
  else if (exhaustion >= 5) speed = 0;
  else if (exhaustion >= 2) speed = Math.floor(speed / 2);

  // Spellcasting stats
  let spellSaveDC = null;
  let spellAttackBonus = null;
  let spellcastingAbility = null;
  if (charClass && charClass.spellcasting) {
    spellcastingAbility = charClass.spellcasting.ability;
    const statMod = abilityMods[spellcastingAbility];
    spellSaveDC = 8 + profBonus + statMod;
    spellAttackBonus = profBonus + statMod;
  }

  // Attacks list
  const attacks = (character.weapons || []).map(wName => {
    const weaponData = WEAPONS[wName] || { name: wName, damage: '1d6', damageType: 'slashing', properties: [] };
    const props = weaponData.properties || [];
    const isFinesse = props.some(p => p.toLowerCase().includes('finesse'));
    const isRanged = weaponData.type === 'ranged';
    const isTwoHanded = props.some(p => p.toLowerCase().includes('two-handed'));
    const isHeavy = props.some(p => p.toLowerCase().includes('heavy'));
    // Monk weapons (PHB): shortswords and any simple MELEE weapon
    // without the two-handed or heavy property. Simple RANGED gear
    // (crossbows, slings) is NOT a monk weapon.
    const isMonkWeapon = character.classId === 'monk' && weaponData.type === 'melee' && !isTwoHanded && !isHeavy &&
      (weaponData.category === 'simple' || weaponData.name === 'Shortsword');
    // Martial Arts die scales with Monk level (1d4 → 1d6 at 5 → 1d8 at 11 → 1d10 at 17).
    const martialDie = character.classId === 'monk'
      ? (level >= 17 ? 10 : level >= 11 ? 8 : level >= 5 ? 6 : 4)
      : 0;

    let attackMod = abilityMods.str;
    if (isRanged) {
      attackMod = abilityMods.dex;
    } else if (isFinesse || isMonkWeapon) {
      // Finesse and Martial Arts both allow DEX-or-STR.
      attackMod = Math.max(abilityMods.str, abilityMods.dex);
    }

    let atkBonus = profBonus + attackMod;
    if (isRanged && character.fightingStyle === 'Archery') {
      atkBonus += 2;
    }
    let dmgBonus = attackMod;
    // Dueling (PHB): +2 damage only while wielding a single one-handed
    // melee weapon and no other weapons — two-weapon fighters miss out.
    if (character.fightingStyle === 'Dueling' && weaponData.type === 'melee' && !isTwoHanded && (character.weapons || []).length === 1) {
      dmgBonus += 2;
    }

    // Damage: monks may substitute the Martial Arts die whenever it
    // is bigger — unarmed (flat 1) becomes 1d4, a dagger's 1d4 becomes
    // 1d6 at level 5, a quarterstaff's 1d6 becomes 1d8 at level 11…
    let damageDie = weaponData.damage;
    if (isMonkWeapon && weaponData.damage) {
      const dmgStr = String(weaponData.damage).trim();
      const parsed = /^(\d*)d(\d+)$/.exec(dmgStr);
      const sides = parsed ? parseInt(parsed[2], 10) : (/^\d+$/.test(dmgStr) ? parseInt(dmgStr, 10) : 0);
      if (martialDie > sides) damageDie = `1d${martialDie}`;
    }

    return {
      name: weaponData.name,
      atkBonus,
      damage: damageDie ? `${damageDie} ${formatModifier(dmgBonus)} ${weaponData.damageType}` : null,
      properties: props.join(', ')
    };
  });

  return {
    level,
    profBonus,
    finalAbilities,
    abilityMods,
    savingThrows,
    skills,
    passivePerception,
    initiative,
    armorClass,
    maxHp,
    speed,
    spellcastingAbility,
    spellSaveDC,
    spellAttackBonus,
    attacks
  };
}
