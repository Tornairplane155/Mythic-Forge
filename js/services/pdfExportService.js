import { PDF_TEMPLATE_BASE64 } from '../data/pdfTemplateBase64.js';
import { RACES } from '../data/races.js';
import { CLASSES } from '../data/classes.js';
import { BACKGROUNDS } from '../data/backgrounds.js';
import { calculateDerivedStats, formatModifier } from './characterModel.js';

function base64ToUint8Array(base64) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export async function generateCharacterPDF(character) {
  // Ensure PDFLib is loaded
  const PDFLib = window.PDFLib;
  if (!PDFLib) {
    throw new Error('PDF library is not loaded. Please ensure vendor/pdf-lib.min.js is included.');
  }

  const derived = calculateDerivedStats(character);
  const race = RACES[character.raceId] || { name: character.customRaceName || 'Custom' };
  const subrace = race.subraces ? race.subraces.find(s => s.id === character.subraceId) : null;
  const charClass = CLASSES[character.classId] || { name: character.customClassName || 'Adventurer', hitDie: 8 };
  const bg = BACKGROUNDS[character.backgroundId] || { name: 'Custom' };

  // Load existing PDF template
  const pdfBytes = base64ToUint8Array(PDF_TEMPLATE_BASE64);
  const pdfDoc = await PDFLib.PDFDocument.load(pdfBytes);
  const form = pdfDoc.getForm();

  // Safe field setter helper
  function setText(fieldName, value) {
    try {
      const field = form.getTextField(fieldName);
      if (field && value !== undefined && value !== null) {
        field.setText(String(value));
      }
    } catch {
      // Field might not exist or be a different type, safely ignore
    }
  }

  function setCheck(fieldName, checked) {
    try {
      const field = form.getCheckBox(fieldName);
      if (field) {
        if (checked) field.check();
        else field.uncheck();
      }
    } catch {}
  }

  // 1. Header Information
  setText('CharacterName', character.name);
  setText('ClassLevel', `${charClass.name} ${character.level}`);
  setText('Background', bg.name);
  setText('PlayerName', character.playerName || '');
  setText('Race ', subrace ? `${race.name} (${subrace.name})` : race.name);
  setText('Alignment', character.alignment || 'Neutral Good');
  setText('XP', character.experiencePoints || '0');

  // 2. Ability Scores & Modifiers
  setText('STR', derived.finalAbilities.str);
  setText('STRmod', formatModifier(derived.abilityMods.str));
  setText('DEX', derived.finalAbilities.dex);
  setText('DEXmod ', formatModifier(derived.abilityMods.dex));
  setText('CON', derived.finalAbilities.con);
  setText('CONmod', formatModifier(derived.abilityMods.con));
  setText('INT', derived.finalAbilities.int);
  setText('INTmod', formatModifier(derived.abilityMods.int));
  setText('WIS', derived.finalAbilities.wis);
  setText('WISmod ', formatModifier(derived.abilityMods.wis));
  setText('CHA', derived.finalAbilities.cha);
  setText('CHAMod', formatModifier(derived.abilityMods.cha));

  // 3. Vitals & Combat
  setText('ProfBonus', `+${derived.profBonus}`);
  setText('AC', derived.armorClass);
  setText('Initiative', formatModifier(derived.initiative));
  setText('Speed', `${derived.speed} ft`);
  setText('HPMax', derived.maxHp);
  setText('HPCurrent', character.currentHp);
  if (character.tempHp > 0) setText('HPTemp', character.tempHp);
  setText('HDTotal', `${character.level}d${charClass.hitDie}`);
  setText('HD', character.availableHitDice !== undefined ? character.availableHitDice : character.level);
  setText('Passive', derived.passivePerception);

  // 4. Saving Throws
  setText('ST Strength', formatModifier(derived.savingThrows.str.bonus));
  setText('ST Dexterity', formatModifier(derived.savingThrows.dex.bonus));
  setText('ST Constitution', formatModifier(derived.savingThrows.con.bonus));
  setText('ST Intelligence', formatModifier(derived.savingThrows.int.bonus));
  setText('ST Wisdom', formatModifier(derived.savingThrows.wis.bonus));
  setText('ST Charisma', formatModifier(derived.savingThrows.cha.bonus));

  setCheck('Check Box 11', derived.savingThrows.str.isProficient);
  setCheck('Check Box 18', derived.savingThrows.dex.isProficient);
  setCheck('Check Box 19', derived.savingThrows.con.isProficient);
  setCheck('Check Box 20', derived.savingThrows.int.isProficient);
  setCheck('Check Box 21', derived.savingThrows.wis.isProficient);
  setCheck('Check Box 22', derived.savingThrows.cha.isProficient);

  // 5. Skills
  const skillFieldMap = {
    'Acrobatics': 'Acrobatics',
    'Animal Handling': 'Animal',
    'Athletics': 'Athletics',
    'Deception': 'Deception ',
    'History': 'History ',
    'Insight': 'Insight',
    'Intimidation': 'Intimidation',
    'Investigation': 'Investigation ',
    'Medicine': 'Medicine',
    'Nature': 'Nature',
    'Perception': 'Perception ',
    'Performance': 'Performance',
    'Persuasion': 'Persuasion',
    'Religion': 'Religion',
    'Sleight of Hand': 'SleightofHand',
    'Stealth': 'Stealth ',
    'Survival': 'Survival'
  };

  const skillCheckMap = {
    'Acrobatics': 'Check Box 23',
    'Animal Handling': 'Check Box 24',
    'Arcana': 'Check Box 25',
    'Athletics': 'Check Box 26',
    'Deception': 'Check Box 27',
    'History': 'Check Box 28',
    'Insight': 'Check Box 29',
    'Intimidation': 'Check Box 30',
    'Investigation': 'Check Box 31',
    'Medicine': 'Check Box 32',
    'Nature': 'Check Box 33',
    'Perception': 'Check Box 34',
    'Performance': 'Check Box 35',
    'Persuasion': 'Check Box 36',
    'Religion': 'Check Box 37',
    'Sleight of Hand': 'Check Box 38',
    'Stealth': 'Check Box 39',
    'Survival': 'Check Box 40'
  };

  for (const [skillName, pdfFieldName] of Object.entries(skillFieldMap)) {
    const s = derived.skills[skillName];
    if (s) {
      setText(pdfFieldName, formatModifier(s.bonus));
      if (skillCheckMap[skillName]) {
        setCheck(skillCheckMap[skillName], s.isProficient);
      }
    }
  }

  // 6. Attacks & Weapons
  if (derived.attacks && derived.attacks.length > 0) {
    if (derived.attacks[0]) {
      setText('Wpn Name', derived.attacks[0].name);
      setText('Wpn1 AtkBonus', formatModifier(derived.attacks[0].atkBonus));
      setText('Wpn1 Damage', derived.attacks[0].damage);
    }
    if (derived.attacks[1]) {
      setText('Wpn Name 2', derived.attacks[1].name);
      setText('Wpn2 AtkBonus ', formatModifier(derived.attacks[1].atkBonus));
      setText('Wpn2 Damage ', derived.attacks[1].damage);
    }
    if (derived.attacks[2]) {
      setText('Wpn Name 3', derived.attacks[2].name);
      setText('Wpn3 AtkBonus  ', formatModifier(derived.attacks[2].atkBonus));
      setText('Wpn3 Damage  ', derived.attacks[2].damage);
    }
  }

  // Attacks & Spellcasting description box
  let attacksSpellText = '';
  if (derived.spellcastingAbility) {
    attacksSpellText += `Spell Save DC: ${derived.spellSaveDC} | Spell Attack: ${formatModifier(derived.spellAttackBonus)} | Ability: ${derived.spellcastingAbility.toUpperCase()}\n\n`;
  }
  if (character.fightingStyle) {
    attacksSpellText += `Fighting Style: ${character.fightingStyle}\n`;
  }
  setText('AttacksSpellcasting', attacksSpellText);

  // 7. Equipment & Wealth
  let equipText = (character.inventory || []).join('\n');
  setText('Equipment', equipText);
  if (character.currency) {
    setText('CP', character.currency.cp || '0');
    setText('SP', character.currency.sp || '0');
    setText('EP', character.currency.ep || '0');
    setText('GP', character.currency.gp || '0');
    setText('PP', character.currency.pp || '0');
  }

  // 8. Features & Traits
  let featuresText = '';
  // Racial traits
  featuresText += `=== RACIAL TRAITS (${race.name}) ===\n`;
  for (const trait of (race.traits || [])) {
    featuresText += `• ${trait.name}: ${trait.description}\n`;
  }
  if (subrace && subrace.traits) {
    featuresText += `[${subrace.name}]:\n`;
    for (const trait of subrace.traits) {
      featuresText += `• ${trait.name}: ${trait.description}\n`;
    }
  }
  // Class features
  featuresText += `\n=== CLASS FEATURES (${charClass.name}) ===\n`;
  for (let lvl = 1; lvl <= character.level; lvl++) {
    const lvlFeatures = charClass.featuresByLevel ? charClass.featuresByLevel[lvl] : [];
    if (lvlFeatures) {
      for (const feat of lvlFeatures) {
        featuresText += `• [Lvl ${lvl}] ${feat.name}: ${feat.description}\n`;
      }
    }
  }
  // Background feature
  if (bg.feature) {
    featuresText += `\n=== BACKGROUND FEATURE (${bg.name}) ===\n• ${bg.feature.name}: ${bg.feature.description}\n`;
  }
  setText('Features and Traits', featuresText);

  // 9. Other Proficiencies & Languages
  let profsText = '';
  profsText += `Languages: ${(race.languages || ['Common']).join(', ')}\n\n`;
  profsText += `Armor: ${(charClass.armorProficiencies || ['None']).join(', ')}\n\n`;
  profsText += `Weapons: ${(charClass.weaponProficiencies || []).join(', ')}\n\n`;
  if (charClass.toolProficiencies && charClass.toolProficiencies.length > 0) {
    profsText += `Tools: ${charClass.toolProficiencies.join(', ')}\n`;
  }
  if (bg.toolProficiencies && bg.toolProficiencies.length > 0) {
    profsText += `Background Tools: ${bg.toolProficiencies.join(', ')}\n`;
  }
  setText('ProficienciesLang', profsText);

  // 10. Roleplay Details
  setText('PersonalityTraits ', character.personalityTraits || '');
  setText('Ideals', character.ideals || '');
  setText('Bonds', character.bonds || '');
  setText('Flaws', character.flaws || '');

  // 11. Spell Sheet (Page 3)
  if (derived.spellcastingAbility) {
    setText('Spellcasting Class 2', charClass.name);
    setText('SpellcastingAbility 2', derived.spellcastingAbility.toUpperCase());
    setText('SpellSaveDC  2', String(derived.spellSaveDC));
    setText('SpellAtkBonus 2', formatModifier(derived.spellAttackBonus));

    // Slots
    if (charClass.spellcasting && charClass.spellcasting.spellSlots) {
      const slotsForLevel = charClass.spellcasting.spellSlots[character.level];
      if (slotsForLevel && slotsForLevel[1]) {
        setText('SlotsTotal 19', String(slotsForLevel[1]));
        const remaining = Math.max(0, slotsForLevel[1] - ((character.spells?.expendedSlots && character.spells.expendedSlots[1]) || 0));
        setText('SlotsRemaining 19', String(remaining));
      }
      if (slotsForLevel && slotsForLevel[2]) {
        setText('SlotsTotal 20', String(slotsForLevel[2]));
        const remaining = Math.max(0, slotsForLevel[2] - ((character.spells?.expendedSlots && character.spells.expendedSlots[2]) || 0));
        setText('SlotsRemaining 20', String(remaining));
      }
    }
  }

  // Save and generate downloadable PDF
  const outputPdfBytes = await pdfDoc.save();
  const blob = new Blob([outputPdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const downloadLink = document.createElement('a');
  downloadLink.href = url;
  downloadLink.download = `${character.name.replace(/\s+/g, '_')}_Official_5e_Sheet.pdf`;
  document.body.appendChild(downloadLink);
  downloadLink.click();
  downloadLink.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return true;
}
