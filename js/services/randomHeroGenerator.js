import { RACES } from '../data/races.js';
import { CLASSES } from '../data/classes.js';
import { BACKGROUNDS } from '../data/backgrounds.js';
import { findArmorKeyByName } from '../data/equipment.js';
import { STARTER_SPELL_RECOMMENDATIONS } from '../data/spells.js';
import { calculateDerivedStats } from './characterModel.js';
import { generateWittyHeroName } from './heroNameGenerator.js';

const ALIGNMENTS = [
  'Lawful Good', 'Neutral Good', 'Chaotic Good',
  'Lawful Neutral', 'True Neutral', 'Chaotic Neutral'
];

function getRandomItem(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function getRandomSubset(array, count) {
  const shuffled = [...array].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

export function generateRandomCharacter(preferredClassId = null) {
  const classKeys = Object.keys(CLASSES);
  const classId = preferredClassId || getRandomItem(classKeys);
  const charClass = CLASSES[classId];

  // Pick race
  const raceKeys = Object.keys(RACES);
  const raceId = getRandomItem(raceKeys);
  const race = RACES[raceId];

  let subraceId = null;
  if (race.subraces && race.subraces.length > 0) {
    subraceId = getRandomItem(race.subraces).id;
  }

  // Pick background
  const bgKeys = Object.keys(BACKGROUNDS);
  const backgroundId = getRandomItem(bgKeys);
  const bg = BACKGROUNDS[backgroundId];

  // Pick name — a race-flavored first + last name, e.g. "Poppy Tealeaf".
  const name = generateWittyHeroName({ raceId, classId, backgroundId });

  // Assign stats using class recommendation as base
  const baseAbilities = { ...charClass.recommendedStats };

  // Subclass at level 1 for Cleric, Warlock, Sorcerer
  let subclassId = null;
  if (charClass.subclassLevel === 1) {
    if (classId === 'cleric') subclassId = getRandomItem(['life-domain', 'light-domain', 'war-domain']);
    if (classId === 'warlock') subclassId = getRandomItem(['the-fiend', 'the-archfey']);
    if (classId === 'sorcerer') subclassId = getRandomItem(['draconic-bloodline', 'wild-magic']);
  }

  // Pick Skills: class count + background skills
  const bgSkills = bg.skillProficiencies || [];
  let availableClassSkills = (charClass.skillChoices.options[0].includes('Any') 
    ? ['Acrobatics', 'Athletics', 'Insight', 'Perception', 'Stealth', 'Persuasion']
    : charClass.skillChoices.options).filter(s => !bgSkills.includes(s));
  const chosenClassSkills = getRandomSubset(availableClassSkills, charClass.skillChoices.count);
  const proficientSkills = Array.from(new Set([...bgSkills, ...chosenClassSkills]));

  // Pick Starting Equipment
  const weapons = [];
  const inventory = [...bg.startingEquipment];
  let equippedArmor = null;
  let hasShield = false;

  for (const pkg of charClass.startingEquipmentPackages) {
    const chosenOption = getRandomItem(pkg.options);
    for (const item of chosenOption.items) {
      inventory.push(item);
      // Match armor by name against the real ARMOR table (handles
      // "Leather Armor", "Chain Mail", Hide, Breastplate, and any
      // descriptive variants).
      const armorKey = findArmorKeyByName(item);
      if (armorKey) equippedArmor = armorKey;
      if (item.includes('Shield')) {
        hasShield = true;
      }
      if (item.includes('Sword') || item.includes('Bow') || item.includes('Dagger') || item.includes('Axe') || item.includes('Staff') || item.includes('Mace') || item.includes('Crossbow')) {
        const cleanName = item.split(' (')[0];
        if (!weapons.includes(cleanName)) {
          weapons.push(cleanName);
        }
      }
    }
  }

  // If no weapons were parsed, supply a default
  if (weapons.length === 0) {
    weapons.push('Dagger');
  }

  // Spells
  const spells = {
    cantrips: [],
    level1: [],
    level2: [],
    prepared: {},
    expendedSlots: { 1: 0, 2: 0 }
  };
  if (STARTER_SPELL_RECOMMENDATIONS[classId]) {
    spells.cantrips = [...STARTER_SPELL_RECOMMENDATIONS[classId].cantrips];
    spells.level1 = [...STARTER_SPELL_RECOMMENDATIONS[classId].level1];
  }

  // Fighting style for Fighter, Paladin, Ranger
  let fightingStyle = null;
  if (['fighter', 'paladin', 'ranger'].includes(classId)) {
    fightingStyle = getRandomItem(['Defense', 'Dueling', 'Great Weapon Fighting', 'Archery']);
  }

  // Personality
  const personalityTraits = getRandomItem(bg.suggestedTraits);
  const ideals = getRandomItem(bg.suggestedIdeals);
  const bonds = getRandomItem(bg.suggestedBonds);
  const flaws = getRandomItem(bg.suggestedFlaws);

  const character = {
    id: 'char_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
    name,
    playerName: '',
    raceId,
    subraceId,
    classId,
    subclassId,
    level: 1,
    backgroundId,
    alignment: getRandomItem(ALIGNMENTS),
    experiencePoints: 0,
    inspiration: false,
    baseAbilities,
    extraAbilityChoices: raceId === 'half-elf' ? ['dex', 'con'] : [],
    proficientSkills,
    expertSkills: classId === 'rogue' ? ['Stealth', 'Thieves’ Tools'] : [],
    equippedArmor,
    hasShield,
    fightingStyle,
    weapons,
    inventory,
    currency: { cp: 0, sp: 0, ep: 0, gp: 15, pp: 0 },
    currentHp: 10, // will be updated below
    tempHp: 0,
    deathSaves: { successes: 0, failures: 0 },
    availableHitDice: 1,
    spells,
    personalityTraits,
    ideals,
    bonds,
    flaws,
    backstory: `Raised with the background of a ${bg.name}, ${name} set out on the road seeking adventure, fortune, and renown.`,
    avatarIcon: getRandomItem(['sword', 'shield', 'flame', 'sparkles', 'crosshair', 'skull', 'heart', 'crown']),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  // Compute accurate starting HP
  const derived = calculateDerivedStats(character);
  character.currentHp = derived.maxHp;

  return character;
}

export function generateFourRandomHeroes() {
  // Generates 4 diverse random heroes (Combat warrior, Stealth scout, Divine caster, Arcane scholar)
  return [
    generateRandomCharacter('fighter'),
    generateRandomCharacter('rogue'),
    generateRandomCharacter('cleric'),
    generateRandomCharacter('wizard')
  ];
}
