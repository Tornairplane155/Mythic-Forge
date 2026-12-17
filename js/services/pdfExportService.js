import { PDF_TEMPLATE_BASE64 } from '../data/pdfTemplateBase64.js';
import { RACES } from '../data/races.js';
import { CLASSES } from '../data/classes.js';
import { BACKGROUNDS } from '../data/backgrounds.js';
import { SPELLS } from '../data/spells.js';
import { SUBCLASSES, PACT_BOONS, ELDRITCH_INVOCATIONS } from '../data/subclasses.js';
import { isTrackedElsewhere, normalizeInventory, ammoLabel } from '../data/equipment.js';
import { calculateDerivedStats, formatModifier } from './characterModel.js';

function base64ToUint8Array(base64) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Map the official sheet's spell-entry fields to spell levels using the
// template's own layout: the spell pages have three columns of rows, and
// each level's slot box sits at the top of that level's band. Anything
// above the first slot box in a column is the cantrip row.
function buildSpellFieldMap(form) {
  const slotNames = {
    'SlotsTotal 19': 1, 'SlotsTotal 20': 2, 'SlotsTotal 21': 3,
    'SlotsTotal 22': 4, 'SlotsTotal 23': 5, 'SlotsTotal 24': 6,
    'SlotsTotal 25': 7, 'SlotsTotal 26': 8, 'SlotsTotal 27': 9
  };
  const slots = [];
  for (const [name, level] of Object.entries(slotNames)) {
    try {
      const r = form.getTextField(name).acroField.getWidgets()[0].getRectangle();
      slots.push({ level, x: r.x, y: r.y });
    } catch (e) { /* field missing */ }
  }
  const columns = [];
  for (const s of slots) {
    let col = columns.find(c => Math.abs(c.x - s.x) < 60);
    if (!col) { col = { x: s.x, slots: [] }; columns.push(col); }
    col.slots.push(s);
  }
  columns.forEach(c => c.slots.sort((a, b) => b.y - a.y));

  const cantrips = [];
  const byLevel = {};
  for (const f of form.getFields()) {
    if (!/^Spells \d+$/.test(f.getName())) continue;
    let r;
    try { r = f.acroField.getWidgets()[0].getRectangle(); } catch (e) { continue; }
    const col = columns.find(c => Math.abs(c.x - r.x) < 60);
    if (!col) continue;
    const slotAbove = col.slots.filter(s => s.y >= r.y).sort((a, b) => a.y - b.y)[0];
    if (!slotAbove) { cantrips.push({ name: f.getName(), y: r.y }); continue; }
    (byLevel[slotAbove.level] = byLevel[slotAbove.level] || []).push({ name: f.getName(), y: r.y });
  }
  cantrips.sort((a, b) => b.y - a.y);
  for (const lvl of Object.keys(byLevel)) byLevel[lvl].sort((a, b) => b.y - a.y);
  return {
    cantrips: cantrips.map(x => x.name),
    byLevel: Object.fromEntries(Object.entries(byLevel).map(([lvl, arr]) => [lvl, arr.map(x => x.name)]))
  };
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

  // Helvetica is the sheet's base font; used to MEASURE text so each
  // field's font size can shrink until the text fits its box exactly.
  const measureFont = await pdfDoc.embedFont(PDFLib.StandardFonts.Helvetica);

  // Smallest font size that lets `text` fit inside a field's widget
  // rectangle: word-wrapped line count x line height must fit the box
  // height, and each wrapped line must fit its width. Works for both
  // single-line and multiline fields (a one-line field simply has less
  // height to play with).
  function fitFontSize(fieldName, text, max = 9, min = 4) {
    let rect;
    try {
      rect = form.getTextField(fieldName).acroField.getWidgets()[0].getRectangle();
    } catch (e) {
      return max;
    }
    const boxW = Math.max(8, rect.width - 4);
    const boxH = Math.max(6, rect.height - 2);
    const lines = String(text).split('\n');
    for (let size = max; size >= min; size -= 0.5) {
      let totalLines = 0;
      for (const line of lines) {
        const lineWidth = measureFont.widthOfTextAtSize(line, size);
        totalLines += Math.max(1, Math.ceil(lineWidth / boxW));
      }
      if (totalLines * size * 1.18 <= boxH) return size;
    }
    return min;
  }

  // The field's default appearance (font + size) with our size swapped in.
  // Fields in this template carry no DA of their own; the AcroForm-level
  // one (/Helv 0 Tf) applies, so we read it and rewrite the size.
  function daWithSize(field, size) {
    let da = null;
    try { da = field.acroField.getDefaultAppearance(); } catch (e) { da = null; }
    if (!da) {
      try {
        const formDa = form.acroForm.dict.lookup(PDFLib.PDFName.of('DA'));
        if (formDa) da = String(formDa).replace(/^\(/, '').replace(/\)\s*$/, '');
      } catch (e) { da = null; }
    }
    if (da && /\/[A-Za-z0-9.#+-]+\s+[\d.]+\s+Tf/.test(da)) {
      return da.replace(/(\/[A-Za-z0-9.#+-]+)\s+[\d.]+(\s+Tf)/, '$1 ' + size + '$2');
    }
    return null;
  }

  // Safe field setter helper
  function setText(fieldName, value) {
    try {
      const field = form.getTextField(fieldName);
      if (field && value !== undefined && value !== null) {
        const str = String(value);
        // Shrink the font until it fits the box (long features text,
        // equipment lists, and spell names all stay inside their fields).
        // The size goes into the field's default appearance because this
        // template's fields have no DA of their own.
        const da = daWithSize(field, fitFontSize(fieldName, str));
        if (da) field.acroField.setDefaultAppearance(da);
        field.setText(str);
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
  setText('WISmod', formatModifier(derived.abilityMods.wis));
  setText('CHA', derived.finalAbilities.cha);
  setText('CHamod', formatModifier(derived.abilityMods.cha));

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
    'Arcana': 'Arcana',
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
      setText('Wpn3 Damage ', derived.attacks[2].damage);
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
  // Gear and loot only — weapons, armor, shields, and coins all have
  // their own homes (attack boxes, AC line, the purse) and never
  // repeat here. Quantities and importance travel with each item.
  let equipText = normalizeInventory(character.inventory)
    .filter(it => !isTrackedElsewhere(character, it.name))
    .map(it => `${ammoLabel(it.name)}${it.qty > 1 ? ' x' + it.qty : ''}${it.important ? ' *' : ''}`)
    .join('\n');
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
  // Monks: Ki summary so the printed sheet carries the tracker too.
  if (character.classId === 'monk' && character.level >= 2) {
    const maxKi = character.level;
    const kiSpent = Math.min(character.kiSpent || 0, maxKi);
    featuresText += `• Ki Points: ${maxKi - kiSpent}/${maxKi} remaining — pool equals Monk level; spend on Flurry of Blows, Patient Defense, Step of the Wind, Stunning Strike & more; regain ALL on a Short or Long Rest.\n`;
  }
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
  // Subclass features (domain/oath/patron/school features up to level)
  const sub = character.subclassId && SUBCLASSES[character.classId]
    ? SUBCLASSES[character.classId].find(s => s.id === character.subclassId)
    : null;
  if (sub) {
    featuresText += `\n=== ${(charClass.subclassTitle || 'Subclass').toUpperCase()} (${sub.name}) ===\n`;
    for (let lvl = 1; lvl <= character.level; lvl++) {
      const lvlSubs = [...(sub['featuresLevel' + lvl] || []), ...((sub.featuresByLevel && sub.featuresByLevel[lvl]) || [])];
      for (const feat of lvlSubs) {
        featuresText += `• [Lvl ${lvl}] ${feat.name}: ${feat.description}\n`;
      }
    }
  }
  // Pact Boon + Eldritch Invocations (Warlock features)
  if (character.pactBoon) {
    const boon = PACT_BOONS.find(b => b.id === character.pactBoon);
    if (boon) featuresText += `\n=== PACT BOON: ${boon.name} ===\n• ${boon.description}\n`;
  }
  if ((character.invocations || []).length) {
    featuresText += `\n=== ELDRITCH INVOCATIONS ===\n`;
    for (const invId of character.invocations) {
      const inv = ELDRITCH_INVOCATIONS.find(i => i.id === invId);
      if (inv) featuresText += `• ${inv.name}: ${inv.description}\n`;
    }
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

  // 11. Spell Sheet (Page 3) — header, slots, and the actual spell list
  // in each level's row.
  if (derived.spellcastingAbility) {
    setText('Spellcasting Class 2', charClass.name);
    setText('SpellcastingAbility 2', derived.spellcastingAbility.toUpperCase());
    setText('SpellSaveDC  2', String(derived.spellSaveDC));
    setText('SpellAtkBonus 2', formatModifier(derived.spellAttackBonus));

    // Slots: field numbers map 1:1 to spell levels (19 = 1st ... 27 = 9th).
    // Warlocks cast from Pact Magic instead, at a single slot level.
    const slotFieldNum = (spellLevel) => 18 + spellLevel;
    const expended = character.spells?.expendedSlots || {};
    const slotsForLevel = charClass.spellcasting?.spellSlots?.[character.level] || {};
    for (let lvl = 1; lvl <= 9; lvl++) {
      const total = slotsForLevel[lvl] || 0;
      if (total > 0) {
        setText('SlotsTotal ' + slotFieldNum(lvl), String(total));
        setText('SlotsRemaining ' + slotFieldNum(lvl), String(Math.max(0, total - (expended[lvl] || 0))));
      }
    }
    const pact = charClass.spellcasting?.pactSlots?.[character.level];
    if (pact && pact.slots && pact.slotLevel) {
      setText('SlotsTotal ' + slotFieldNum(pact.slotLevel), String(pact.slots));
      setText('SlotsRemaining ' + slotFieldNum(pact.slotLevel), String(Math.max(0, pact.slots - (expended['pact'] || 0))));
    }

    // Spell entries: cantrips first, then each level's row. Prepared
    // casters show what they have PREPARED; known casters show what they
    // know. Domain/oath/patron and invocation-granted spells are appended
    // with a short tag so their source is visible on the printed sheet.
    const fieldMap = buildSpellFieldMap(form);
    const spellName = (id) => (SPELLS[id] && SPELLS[id].name) || null;
    const isWiz = character.classId === 'wizard';

    (character.spells?.cantrips || []).map(spellName).filter(Boolean).forEach((name, i) => {
      if (fieldMap.cantrips[i]) setText(fieldMap.cantrips[i], name);
    });

    const subSpells = {};
    if (sub) {
      const tag = sub.domainSpells ? 'Domain' : sub.oathSpells ? 'Oath' : sub.patronSpells ? 'Patron' : null;
      const names = sub.domainSpells || sub.oathSpells || sub.patronSpells || [];
      if (tag) {
        for (const n of names) {
          const entry = Object.values(SPELLS).find(s => s.name.toLowerCase() === n.toLowerCase());
          if (entry) (subSpells[entry.level] = subSpells[entry.level] || []).push(`${entry.name} (${tag})`);
        }
      }
    }
    const invocationSpellsByLevel = {};
    for (const invId of (character.invocations || [])) {
      const inv = ELDRITCH_INVOCATIONS.find(i => i.id === invId);
      const entry = inv && inv.grantsSpell ? SPELLS[inv.grantsSpell] : null;
      if (entry) (invocationSpellsByLevel[entry.level] = invocationSpellsByLevel[entry.level] || []).push(`${entry.name} (Invoc.)`);
    }

    for (let lvl = 1; lvl <= 9; lvl++) {
      const baseIds = isWiz
        ? Object.keys(character.spells?.prepared || {}).filter(id => SPELLS[id] && SPELLS[id].level === lvl && character.spells.prepared[id])
        : (character.spells?.['level' + lvl] || []);
      const baseNames = baseIds.map(spellName).filter(Boolean);
      const extraNames = [...(subSpells[lvl] || []), ...(invocationSpellsByLevel[lvl] || [])]
        .filter(tagged => !baseNames.some(n => tagged.toLowerCase().startsWith(n.toLowerCase())));
      const allNames = [...baseNames, ...extraNames];
      const fields = fieldMap.byLevel[lvl] || [];
      allNames.forEach((name, i) => {
        if (fields[i]) setText(fields[i], name);
      });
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
