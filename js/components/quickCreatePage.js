// Quick Create PAGE — the stolen old (Lab 4) "Create New Adventurer"
// menu, expanded from a popup to its own page, adapted to the
// current character model, in Player's Handbook order:
//   Page 1: Race (PHB Step 1), Class (Step 2), Level
//   Page 2: Ability Scores (Step 3), Features (class skills +
//           fighting style), Starter Kit / Gold / Speed, Name last
//   Page 3: Race & Class Features — shown as a popup over page 2,
//           with the Create button inside it.
import { RACES } from '../data/races.js';
import { CLASSES, canEquipArmor } from '../data/classes.js';
import { BACKGROUNDS } from '../data/backgrounds.js';
import { SUBCLASSES } from '../data/subclasses.js';
import { SPELLS, getSpellBookForClass, bySpellName, isKnownOnlyClass, isPreparedClass } from '../data/spells.js';
import { WEAPONS, findArmorKeyByName } from '../data/equipment.js';
import { calculateDerivedStats, SKILL_LIST } from '../services/characterModel.js';
import { generateWittyHeroName } from '../services/heroNameGenerator.js';
import { openSpellDetailModal } from './spellDetailModal.js';
import { isFavorite } from '../services/favoritesService.js';
import { openBackgroundDetailModal } from './backgroundDetailModal.js';

let onCreateCallback = null;
let currentPage = 1;

function roll4d6DropLowest() {
  const rolls = [1, 2, 3, 4].map(() => Math.floor(Math.random() * 6) + 1);
  rolls.sort((a, b) => a - b);
  return rolls[1] + rolls[2] + rolls[3];
}

// Ability-score roll (4d6 drop lowest) — plays the shared 3D dice
// animation through the DiceRoller, then writes the result into the
// stat input. onClose lets callers chain (e.g. "Roll All" → next stat).
// onCloseAll is invoked when ✕ Close ends the batch early: the current
// stat's rolled value still counts, and the caller instantly finishes
// the remaining stats without animating them.
function rollAbilityScore(statKey, onClose, onCloseAll) {
  const dice = [1, 2, 3, 4].map(() => Math.floor(Math.random() * 6) + 1);
  const sorted = [...dice].sort((a, b) => a - b);
  const total = sorted[1] + sorted[2] + sorted[3];
  const statLabels = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
  const roller = (typeof window !== 'undefined' && window.dndApp && window.dndApp.diceRoller) || null;
  const writeInput = () => {
    const el = document.getElementById('newChar-' + statKey);
    if (el) el.value = String(total);
  };
  const finish = () => {
    writeInput();
    if (typeof onClose === 'function') onClose();
  };
  const closeAll = () => {
    // The current roll already happened — its result still counts.
    writeInput();
    if (typeof onCloseAll === 'function') onCloseAll();
  };
  if (roller && typeof roller.animateAbilityRoll === 'function') {
    // Auto-advance shortly after the roll settles so the chain moves to
    // the next ability score without manual dismissal. onCloseAll turns
    // ✕ Close into "end the whole sequence": the current animation
    // dismisses and the remaining stats resolve instantly.
    roller.animateAbilityRoll(dice, total, statLabels[statKey] || statKey, finish, {
      autoAdvanceMs: 500,
      isBatchRoll: typeof onCloseAll === 'function',
      onCloseAll: typeof onCloseAll === 'function' ? closeAll : null
    });
  } else {
    finish();
  }
}

function applyStarterKit(character, kit, classId) {
  const charClass = CLASSES[classId];
  character.weapons = [];
  character.inventory = [];
  character.equippedArmor = null;
  character.hasShield = false;

  if (kit === 'empty') return;

  if (kit === 'explorer') {
    character.inventory = ['Backpack', 'Bedroll', 'Rations (5 days)', 'Torch (x4)', '50 ft hempen rope', 'Waterskin'];
    return;
  }

  // Class default gear: first option of each starting package,
  // parsed the same way randomHeroGenerator parses them.
  if (charClass && Array.isArray(charClass.startingEquipmentPackages)) {
    for (const pkg of charClass.startingEquipmentPackages) {
      const option = pkg.options && pkg.options[0];
      if (!option) continue;
      for (const item of option.items || []) {
        character.inventory.push(item);
        // Match armor by name against the real ARMOR table (handles
        // "Leather Armor", "Chain Mail", Hide, Breastplate, and any
        // descriptive variants) — but only what the class is
        // actually trained to wear.
        const armorKey = findArmorKeyByName(item);
        if (armorKey && canEquipArmor(classId, armorKey, false, character.subraceId)) character.equippedArmor = armorKey;
        if (item.includes('Shield') && canEquipArmor(classId, item.includes('Wooden') ? 'Wooden Shield' : 'Shield', true, character.subraceId)) character.hasShield = true;
        // Match against the real weapon list (avoids missing
        // "Longsword" and counting "Crossbow Bolts" as a weapon).
        const cleanName = item.split(' (')[0];
        if (WEAPONS[cleanName] && !character.weapons.includes(cleanName)) {
          character.weapons.push(cleanName);
        }
      }
    }
    if (character.weapons.length === 0) character.weapons.push('Dagger');
    return;
  }

  // Custom class (no starting packages): old model's fallback kit.
  character.weapons = ['Dagger'];
  character.equippedArmor = 'Leather Armor';
  character.inventory = ['Backpack', 'Rations (5 days)', 'Torch (x4)', '50 ft hempen rope'];
}

// Same eligibility as the wizard: Fighter L1, Paladin/Ranger L2+.
function getFightingStyleOptions(classId, level) {
  const eligible = (classId === 'fighter' && level >= 1)
    || (classId === 'paladin' && level >= 2)
    || (classId === 'ranger' && level >= 2);
  if (!eligible) return [];
  return [
    { id: 'Defense', desc: '+1 bonus to AC while wearing armor. Super simple and safe — great for beginners.' },
    { id: 'Dueling', desc: '+2 damage when wielding a one-handed weapon (and no other weapon). Simple damage boost.' },
    { id: 'Great Weapon Fighting', desc: 'Reroll 1s and 2s on Greatsword / Greataxe damage dice. Loves big two-handed weapons.' },
    { id: 'Archery', desc: '+2 bonus to ranged weapon attack rolls. The classic archer pick (deep hitting).' },
    { id: 'Two-Weapon Fighting', desc: 'Add your ability modifier to the off-hand attack damage. Best for two light weapons.' }
  ];
}

function currentSelections() {
  const $ = (id) => document.getElementById(id);
  const raceSel = $('newCharRace')?.value;
  const classSel = $('newCharClass')?.value;
  return {
    name: $('newCharName')?.value.trim() || '',
    raceSel,
    classSel,
    // Custom race/class creation was removed — these stay empty for
    // legacy compatibility with anything that still destructures them.
    customRace: '',
    customClass: '',
    raceId: raceSel,
    classId: classSel,
    backgroundId: $('newCharBackground')?.value || '',
    subraceId: $('newCharSubrace')?.value || null,
    patronId: $('newCharPatron')?.value || null,
    level: Math.min(20, Math.max(1, parseInt($('newCharLevel')?.value, 10) || 1))
  };
}

// Lock the remaining skill checkboxes once the class limit is hit,
// so you simply can't pick more — no alert popups. Skills granted by
// the background are shown pre-checked and DON'T count toward the
// class limit (they're free from the background, not a class pick).
function updateSkillLocks() {
  const { classId, backgroundId } = currentSelections();
  const need = CLASSES[classId]?.skillChoices?.count || 0;
  const bg = BACKGROUNDS[backgroundId];
  const bgSkills = (bg && bg.skillProficiencies) || [];
  const boxes = [...document.querySelectorAll('.qc-skill-checkbox')];
  const picked = boxes.filter(b => b.checked && !b.disabled).length;
  const full = need > 0 && picked >= need;
  boxes.forEach(box => {
    const isFromBg = box.dataset.fromBg === 'true';
    if (isFromBg) return; // background skills are always locked + checked
    box.disabled = full && !box.checked;
    const label = box.closest('label');
    if (label) {
      label.style.opacity = box.disabled ? '0.45' : '';
      label.style.cursor = box.disabled ? 'not-allowed' : '';
    }
  });
}

// Page 2: skills + fighting style, rebuilt whenever class/level change.
function renderSkillsAndStyle() {
  const skillsEl = document.getElementById('qc-skills');
  const styleEl = document.getElementById('qc-fighting');
  if (!skillsEl || !styleEl) return;
  const { classId, level, backgroundId } = currentSelections();
  const charClass = CLASSES[classId];
  const bg = BACKGROUNDS[backgroundId];
  const bgSkills = (bg && bg.skillProficiencies) || [];

  if (charClass && charClass.skillChoices) {
    const need = charClass.skillChoices.count || 0;
    // Bard's data is "Any 3 skills of your choice" — show every
    // skill instead of that one fake option (same as the wizard).
    const isBardFreePick = (charClass.skillChoices.options || []).includes('Any 3 skills of your choice');
    const skillOptions = isBardFreePick ? SKILL_LIST.map(s => s.name) : (charClass.skillChoices.options || []);
    skillsEl.innerHTML = `
      <p class="text-[11px] text-stone-400 mb-2">Pick exactly <strong>${need}</strong> class skill${need === 1 ? '' : 's'} as a ${charClass.name}${isBardFreePick ? ' — Bards can pick any skills' : ''}.${bgSkills.length ? ' Skills your background already grants are pre-checked and <strong>free</strong>.' : ''}</p>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
        ${skillOptions.map(skill => {
          const fromBg = bgSkills.includes(skill);
          return `
            <label class="flex items-center gap-2 p-2 rounded-lg border ${fromBg ? 'border-emerald-600/50 bg-emerald-500/5' : 'border-stone-700 bg-stone-950'} cursor-pointer text-xs font-semibold text-saddle-900 ${fromBg ? '' : ''}" ${fromBg ? 'title="Granted by your background — already proficient"' : ''}>
              <input type="checkbox" class="qc-skill-checkbox text-crimson-600" value="${skill}" ${fromBg ? 'checked disabled data-from-bg="true"' : ''}>
              ${skill}${fromBg ? ' <span class="text-[9px] text-emerald-700 font-bold shrink-0">● BG</span>' : ''}
            </label>
          `;
        }).join('')}
      </div>
    `;
  } else {
    skillsEl.innerHTML = `<p class="text-[11px] text-stone-400">Custom class — no preset skill list, so this hero starts with no class skills.</p>`;
  }

  const styleOptions = getFightingStyleOptions(classId, level);
  if (styleOptions.length) {
    styleEl.innerHTML = `
      <p class="text-[11px] text-stone-400 mb-2">Pick one Fighting Style — a real choice for your ${charClass.name} at Level ${level}.</p>
      <div class="space-y-1.5">
        ${styleOptions.map(opt => `
          <label class="flex items-start gap-2 p-2 rounded-lg border border-stone-700 bg-stone-950 cursor-pointer">
            <input type="radio" name="qc-fighting-style" value="${opt.id}" class="mt-0.5 text-crimson-600">
            <span><strong class="text-xs text-saddle-900">${opt.id}</strong> <span class="text-[11px] text-stone-400">— ${opt.desc}</span></span>
          </label>
        `).join('')}
      </div>
    `;
  } else {
    styleEl.innerHTML = `<p class="text-[11px] text-stone-400">No Fighting Style for this class at Level ${level}.</p>`;
  }
  updateSkillLocks();
}

function formatBonus(bonus) {
  if (!bonus) return '';
  return Object.entries(bonus).filter(([k]) => k !== 'anyChoiceCount').map(([k, v]) => `+${v} ${k.toUpperCase()}`).join(', ');
}

// Selected race + class info, shown on the page itself under the
// dropdowns (updates whenever you pick a different race/class).
function renderRaceClassInfo() {
  const el = document.getElementById('qc-race-class-info');
  if (!el) return;
  const { raceId, classId, customRace, customClass, backgroundId, subraceId } = currentSelections();
  const race = RACES[raceId];
  const charClass = CLASSES[classId];
  const bg = BACKGROUNDS[backgroundId];
  el.innerHTML = `
    <div class="p-3.5 rounded-xl bg-stone-950 border border-stone-700">
      <div class="text-[11px] uppercase tracking-wider font-bold text-stone-400 mb-2">Your Race</div>
      ${race ? (raceQuickInfo(race) + (race.subraces?.length ? subraceQuickInfo(race.subraces.find(s => s.id === subraceId) || race.subraces[0]) : '')) : `<p class="text-xs text-stone-400"><strong class="text-saddle-900">${customRace} (Custom)</strong> — no traits on file, your sheet will use it as-is.</p>`}
    </div>
    <div class="p-3.5 rounded-xl bg-stone-950 border border-stone-700">
      <div class="text-[11px] uppercase tracking-wider font-bold text-stone-400 mb-2">Your Class</div>
      ${charClass ? classQuickInfo(charClass) : `<p class="text-xs text-stone-400"><strong class="text-saddle-900">${customClass} (Custom)</strong> — no features on file, your sheet will use it as-is.</p>`}
    </div>
    <div class="p-3.5 rounded-xl bg-stone-950 border border-stone-700">
      <div class="text-[11px] uppercase tracking-wider font-bold text-stone-400 mb-2">Your Background</div>
      ${bg ? backgroundQuickInfo(bg) : `<p class="text-xs text-stone-400">Pick a background above to see the skills and feature it grants.</p>`}
    </div>
  `;
}

// Brief explanation for a subrace — bonus, traits, and the beginner
// tip, rendered inside the race card and under the subrace dropdown.
function subraceQuickInfo(sub) {
  if (!sub) return '';
  return `
    <div class="mt-2 space-y-1.5 border-t border-stone-700 pt-2">
      <p class="text-[11px] text-saddle-900"><strong style="color:#9e2b23">${sub.name}</strong> — ${sub.description}</p>
      <p class="text-[11px] text-saddle-900">Bonus: <strong style="color:#9e2b23">${formatBonus(sub.abilityBonus)}</strong>${(sub.traits || []).map(t => ` · <strong style="color:#9e2b23">${t.name}:</strong> ${t.description}`).join('')}</p>
      ${sub.beginnerTip ? `<p class="text-[11px] p-2 rounded-lg" style="background:rgba(29,78,216,0.10);color:#1e3a5f"><strong>Why pick ${sub.name}:</strong> ${sub.beginnerTip}</p>` : ''}
    </div>
  `;
}

// Brief explanation for a subclass (patron, domain, origin, circle) —
// flavor, Level 1 feature, granted spells, and the beginner tip.
function patronQuickInfo(p) {
  if (!p) return '';
  const grantedSpells = p.domainSpells || p.oathSpells || p.patronSpells || null;
  const grantedLabel = p.domainSpells ? 'Domain spells (always prepared)' : p.oathSpells ? 'Oath spells (always prepared)' : p.patronSpells ? 'Patron spells added to your Warlock list' : '';
  return `
    <div class="mt-2 space-y-1.5 border-t border-stone-700 pt-2">
      <p class="text-[11px] text-saddle-900"><strong style="color:#9e2b23">${p.name}</strong> — ${p.tagline || ''}</p>
      <p class="text-[11px] text-saddle-900">${p.description}</p>
      ${(p.featuresLevel1 || []).map(f => `<p class="text-[11px] text-saddle-900"><strong style="color:#9e2b23">${f.name}:</strong> ${f.description}</p>`).join('')}
      ${grantedSpells ? `<p class="text-[11px] text-stone-400">${grantedLabel}: ${grantedSpells.join(', ')}</p>` : ''}
      ${p.beginnerTip ? `<p class="text-[11px] p-2 rounded-lg" style="background:rgba(29,78,216,0.10);color:#1e3a5f"><strong>Why pick ${p.name}:</strong> ${p.beginnerTip}</p>` : ''}
    </div>
  `;
}

// Subrace + Subclass pickers — rendered on demand into slots on the
// Race & Class panel. Subraces appear when the chosen race has them;
// the subclass (Warlock patron, Cleric domain, Sorcerer origin, Druid
// circle…) appears once your starting level reaches the class's
// subclassLevel, since that's when the PHB says you choose it. The
// first option is pre-selected so clicking straight through still
// produces a valid character, and each pick shows a plain-English
// explanation while you choose.
function renderSubraceAndPatron() {
  const subraceSlot = document.getElementById('qc-subrace-slot');
  const patronSlot = document.getElementById('qc-patron-slot');
  if (!subraceSlot || !patronSlot) return;
  const { raceId, classId, level } = currentSelections();
  const race = RACES[raceId];
  const subraces = race?.subraces || [];
  const charClass = CLASSES[classId];
  const subclassLevel = charClass?.subclassLevel || 99;
  const subclasses = (SUBCLASSES[classId] && level >= subclassLevel) ? (SUBCLASSES[classId] || []) : [];
  const subclassTitle = charClass?.subclassTitle || 'Subclass';

  if (subraces.length) {
    const current = document.getElementById('newCharSubrace')?.value || subraces[0].id;
    const sub = subraces.find(s => s.id === current) || subraces[0];
    subraceSlot.innerHTML = `
      <div class="flex-[1.4] min-w-0 w-full">
        ${choiceDropdownHtml({
          dropdownId: 'subrace-dd',
          label: '1b. Subrace / Heritage',
          selectId: 'newCharSubrace',
          selectedText: sub.name,
          selectedValue: sub.id,
          options: subraces.map(s => ({ value: s.id, label: s.name, badge: formatBonus(s.abilityBonus) }))
        })}
        ${subraceQuickInfo(sub)}
      </div>
    `;
    document.getElementById('newCharSubrace')?.addEventListener('change', () => {
      renderSubraceAndPatron();
      renderRaceClassInfo();
    });
  } else {
    subraceSlot.innerHTML = '';
  }

  if (subclasses.length) {
    const current = document.getElementById('newCharPatron')?.value || subclasses[0].id;
    const subPick = subclasses.find(p => p.id === current) || subclasses[0];
    patronSlot.innerHTML = `
      <div class="flex-[1.4] min-w-0 w-full">
        ${choiceDropdownHtml({
          dropdownId: 'patron-dd',
          label: `2b. ${subclassTitle}`,
          selectId: 'newCharPatron',
          selectedText: subPick.name,
          selectedValue: subPick.id,
          options: subclasses.map(p => ({ value: p.id, label: p.name, badge: `Level ${subclassLevel}` }))
        })}
        ${patronQuickInfo(subPick)}
      </div>
    `;
    document.getElementById('newCharPatron')?.addEventListener('change', renderSubraceAndPatron);
  } else {
    patronSlot.innerHTML = '';
  }
  if (window.lucide) window.lucide.createIcons();
}

// Quick info for the selected background — feature + proficiencies,
// plus a button that opens the full description popup.
function backgroundQuickInfo(b) {
  return `
    <div class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <h5 class="font-medieval font-bold text-sm" style="color:#9e2b23">${b.name}</h5>
        <button type="button" class="qc-bg-detail-btn p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-stone-100 transition shrink-0" data-bg-id="${b.id}" title="Read the full background description">
          <i data-lucide="book-open" class="w-4 h-4"></i>
        </button>
      </div>
      <p class="text-[11px] text-stone-400">${b.tagline || ''}</p>
      ${b.feature ? `<p class="text-[11px] text-saddle-900"><strong style="color:#9e2b23">${b.feature.name}:</strong> ${b.feature.description}</p>` : ''}
      <p class="text-[11px] text-saddle-900">Skills: <strong style="color:#9e2b23">${(b.skillProficiencies || []).join(', ') || '—'}</strong></p>
      <p class="text-[11px] text-stone-400">Languages: ${b.languagesCount > 0 ? b.languagesCount + ' of your choice' : 'none extra'}</p>
      <button type="button" class="qc-bg-detail-btn w-full px-2.5 py-1.5 rounded-lg border border-stone-600/60 bg-stone-800 text-stone-300 hover:bg-stone-700 text-[10px] font-bold transition flex items-center justify-center gap-1.5" data-bg-id="${b.id}">
        <i data-lucide="book-open" class="w-3.5 h-3.5"></i> Read full description
      </button>
    </div>
  `;
}

// Quick info for the Race/Class dropdowns — used by the info box under
// the dropdowns (renderRaceClassInfo) for the currently selected pick.
function raceQuickInfo(r) {
  if (!r) return '';
  return `
    <div class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <h5 class="font-medieval font-bold text-sm" style="color:#9e2b23">${r.name}</h5>
        <span class="text-[10px] px-2 py-0.5 rounded bg-stone-800 text-stone-300 shrink-0">${r.speed} ft</span>
      </div>
      <p class="text-[11px] text-saddle-900"><strong style="color:#9e2b23">${formatBonus(r.abilityBonus)}</strong> — ${r.tagline}</p>
      <p class="text-[11px] text-stone-400">${r.description}</p>
      <div class="space-y-1">
        ${(r.traits || []).map(t => `<p class="text-[11px] text-saddle-900"><strong style="color:#9e2b23">${t.name}:</strong> ${t.description}</p>`).join('')}
      </div>
      ${r.beginnerTip ? `<p class="text-[10px] p-2 rounded-lg" style="background:rgba(29,78,216,0.10);color:#1e3a5f"><strong>${r.beginnerTip}</strong></p>` : ''}
    </div>
  `;
}

function classQuickInfo(c) {
  if (!c) return '';
  const lvl1 = (c.featuresByLevel && c.featuresByLevel[1]) || [];
  return `
    <div class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <h5 class="font-medieval font-bold text-sm" style="color:#9e2b23">${c.name}</h5>
        <span class="text-[10px] px-2 py-0.5 rounded bg-stone-800 text-stone-300 shrink-0">d${c.hitDie} HP</span>
      </div>
      <p class="text-[11px] font-semibold" style="color:#1d4ed8">${c.role} · ${c.complexity}</p>
      <p class="text-[11px] text-saddle-900">Main: <strong>${(c.primaryAbility || []).join(', ')}</strong></p>
      <p class="text-[11px] text-stone-400">${c.beginnerOverview || ''}</p>
      <div class="space-y-1">
        ${lvl1.map(f => `<p class="text-[11px] text-saddle-900"><strong style="color:#9e2b23">${f.name}:</strong> ${f.description}</p>`).join('')}
      </div>
    </div>
  `;
}

function choiceDropdownHtml({ dropdownId, label, selectId, selectedText, options, placeholder = null, selectedValue = null }) {
  const optionsHtml = options.map(o => `
    <button type="button" class="qc-dd-option w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md border border-stone-700 bg-white text-left transition hover:border-crimson-600" data-value="${o.value}" role="option">
      <span class="font-bold text-[13px] text-saddle-900">${o.label}</span>
      ${o.badge ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-300 shrink-0">${o.badge}</span>` : ''}
    </button>
  `).join('');
  const optionsListHtml = optionsHtml;
  const hiddenOptionsListHtml =
    (placeholder ? `<option value="" disabled selected>${placeholder}</option>` : '') +
    options.map(o => `<option value="${o.value}" ${selectedValue === o.value ? 'selected' : ''}>${o.label}</option>`).join('');
  return `
    <div class="choice-dd" data-dd="${dropdownId}">
      <label class="text-[11px] font-bold text-stone-400 block mb-1">${label}</label>
      <button type="button" class="qc-dd-toggle w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border-2 border-stone-700 bg-white text-left transition hover:border-crimson-600" aria-expanded="false" aria-haspopup="listbox">
        <span class="qc-dd-selected text-sm font-bold text-saddle-900">${selectedText}</span>
        <i data-lucide="chevron-down" class="w-4 h-4 shrink-0" style="color:#9e2b23"></i>
      </button>
      <select id="${selectId}" class="hidden" aria-hidden="true" tabindex="-1">${hiddenOptionsListHtml}</select>
      <div class="qc-dd-panel hidden mt-1.5 p-2 rounded-lg border border-stone-700 bg-stone-950">
        <div class="qc-dd-list max-h-56 overflow-y-auto space-y-1 pr-1" role="listbox" aria-label="${label}">${optionsListHtml}</div>
      </div>
    </div>
  `;
}

// Page 3 popup content: race traits + class features up to the level.
function featuresPopupHtml() {
  const { raceId, classId, customRace, customClass, level } = currentSelections();
  const race = RACES[raceId];
  const charClass = CLASSES[classId];
  const maxFeatLevel = Math.min(level, 3);

  const raceHtml = race ? `
    <section>
      <h4 class="font-medieval font-bold text-base mb-1" style="color:#9e2b23">${race.name} <span class="text-xs font-normal text-stone-400">· ${race.speed} ft · ${formatBonus(race.abilityBonus)}</span></h4>
      <p class="text-xs text-stone-400 mb-2">${race.description}</p>
      <div class="space-y-1.5">
        ${(race.traits || []).map(t => `<p class="text-xs text-saddle-900"><strong style="color:#9e2b23">${t.name}:</strong> ${t.description}</p>`).join('')}
      </div>
      ${race.beginnerTip ? `<p class="text-[11px] p-2 rounded-lg mt-2" style="background:rgba(29,78,216,0.10);color:#1e3a5f"><strong>Why pick ${race.name}:</strong> ${race.beginnerTip}</p>` : ''}
    </section>
  ` : `<section><h4 class="font-medieval font-bold text-base" style="color:#9e2b23">${customRace} (Custom)</h4><p class="text-xs text-stone-400">No traits on file for a custom race — your sheet will use these as-is.</p></section>`;

  const classHtml = charClass ? `
    <section>
      <h4 class="font-medieval font-bold text-base mb-1" style="color:#9e2b23">${charClass.name} <span class="text-xs font-normal text-stone-400">· d${charClass.hitDie} HP · ${charClass.role} · ${charClass.complexity}</span></h4>
      <p class="text-xs text-stone-400 mb-2">${charClass.beginnerOverview || ''}</p>
      <div class="space-y-2">
        ${Array.from({ length: maxFeatLevel }).map((_, i) => {
          const lvl = i + 1;
          const feats = (charClass.featuresByLevel && charClass.featuresByLevel[lvl]) || [];
          if (!feats.length) return '';
          return `
            <div>
              <div class="text-[11px] uppercase tracking-wider font-bold text-stone-400 mb-1">Level ${lvl}</div>
              <div class="space-y-1.5">
                ${feats.map(f => `<p class="text-xs text-saddle-900"><strong style="color:#9e2b23">${f.name}:</strong> ${f.description}</p>`).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <p class="text-[11px] text-stone-400 mt-2">Armor: ${(charClass.armorProficiencies || ['None']).join(', ')} · Weapons: ${(charClass.weaponProficiencies || []).join(', ')} · Saves: ${(charClass.savingThrows || []).join(', ').toUpperCase()}</p>
    </section>
  ` : `<section><h4 class="font-medieval font-bold text-base" style="color:#9e2b23">${customClass} (Custom)</h4><p class="text-xs text-stone-400">No features on file for a custom class — your sheet will use these as-is.</p></section>`;

  return `<div class="space-y-5">${raceHtml}<hr class="border-stone-700">${classHtml}</div>`;
}

// Everything is on one page now — no page toggling. Kept as a
// no-op wrapper so older call sites just refresh skills/style.
function showPage() {
  renderSkillsAndStyle();
}

function openFeaturesPopup() {
  const content = document.getElementById('qc-features-content');
  if (content) content.innerHTML = featuresPopupHtml();
  document.getElementById('features-popup-backdrop')?.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

function closeFeaturesPopup() {
  document.getElementById('features-popup-backdrop')?.classList.add('hidden');
}

function featuresPopupOpen() {
  return !document.getElementById('features-popup-backdrop')?.classList.contains('hidden');
}

let spellPickCharacter = null;

// The highest spell level a class can cast at a given character level,
// straight from the class slot table (both axes use string keys).
function getMaxCastableSpellLevel(classId, level) {
  const slots = CLASSES[classId]?.spellcasting?.spellSlots?.[level] || {};
  const castable = Object.keys(slots).filter(k => slots[k] > 0).map(Number);
  return castable.length ? Math.max(...castable) : 1;
}

// Does the class actually cast anything at this level? Paladins and
// Rangers carry a spellcasting block but get no slots, cantrips, or
// known spells at Level 1 — they skip the picker entirely.
function hasCastingAtLevel(classId, level) {
  const sc = CLASSES[classId]?.spellcasting;
  if (!sc) return false;
  const slots = sc.spellSlots?.[level] || {};
  if (Object.values(slots).some(n => n > 0)) return true;
  if ((sc.cantripsKnown?.[level] || 0) > 0) return true;
  if ((sc.spellsKnownCount?.[level] || 0) > 0) return true;
  return false;
}

// Every spell and cantrip the character could use at their current
// level: the full class spell book up to the highest level their
// slots reach, grouped for display — cantrips first, then ascending
// spell levels, each group alphabetized by name. A Warlock's patron
// expanded spells count as Warlock spells (PHB), so they're included.
function getSpellCandidates(char) {
  const classId = char.classId;
  const level = char.level;
  const maxLevel = getMaxCastableSpellLevel(classId, level);
  const book = getSpellBookForClass(classId, maxLevel);
  const patron = classId === 'warlock' && char.subclassId && SUBCLASSES.warlock
    ? SUBCLASSES.warlock.find(s => s.id === char.subclassId)
    : null;
  const patronSpellObjs = ((patron && patron.patronSpells) || [])
    .map(name => Object.values(SPELLS).find(s => s.name.toLowerCase() === name.toLowerCase()))
    .filter(s => s && s.level <= maxLevel);
  const merged = [...book];
  patronSpellObjs.forEach(s => { if (!merged.some(m => m.id === s.id)) merged.push(s); });
  const levels = [...new Set(merged.map(s => s.level))].sort((a, b) => a - b);
  // Favorited spells (from the Spells browser tab) pin to the top of
  // their level group so the player sees them first.
  const favRank = (s) => (isFavorite('spell', s.id) ? 0 : 1);
  return levels.map(lvl => ({
    level: lvl,
    spells: merged.filter(s => s.level === lvl).sort((a, b) => favRank(a) - favRank(b) || bySpellName(a, b))
  }));
}

// Spell-pick limits for the quick create popup. Known casters use their
// fixed "spells known" count (their choices are permanent!). Prepared
// casters get their full allowance instead — the prepare formula for
// Cleric / Druid / Paladin and the spellbook size for Wizards — so they
// can always pick from their whole spell book's worth of slots.
function getQuickCreateSpellMaxes(char) {
  const charClass = CLASSES[char.classId];
  const level = Math.max(1, parseInt(char.level, 10) || 1);
  const recCantrips = char.spells?.cantrips || [];
  const recSpells = char.spells?.level1 || [];
  const maxCantrips = charClass?.spellcasting?.cantripsKnown?.[level] ?? recCantrips.length;

  let maxSpells;
  if (charClass?.spellcasting?.spellsKnownCount && charClass.spellcasting.spellsKnownCount[level] !== undefined) {
    maxSpells = charClass.spellcasting.spellsKnownCount[level];
  } else if (charClass?.id === 'wizard') {
    maxSpells = 6 + 2 * (level - 1); // spellbook size
  } else if (charClass?.spellcasting?.prepFormula) {
    const mods = calculateDerivedStats(char).abilityMods;
    const mod = mods[charClass.spellcasting.ability] ?? 0;
    const base = charClass.id === 'paladin' ? Math.floor(level / 2) : level;
    maxSpells = Math.max(1, base + mod);
  } else {
    maxSpells = recSpells.length;
  }
  return { maxCantrips, maxSpells };
}

function spellPickHtml(char) {
  const charClass = CLASSES[char.classId];
  const level = Math.max(1, parseInt(char.level, 10) || 1);
  const groups = getSpellCandidates(char);
  const { maxCantrips, maxSpells } = getQuickCreateSpellMaxes(char);

  // One spell row: checkbox + name + school, an inline explanation the
  // player can read BEFORE choosing, and the book button for the full
  // spell-detail popup. Nothing is pre-selected — every pick belongs
  // to the player.
  const spellRow = (s) => `
    <label class="block p-2.5 rounded-lg bg-stone-900 border border-stone-800 cursor-pointer transition hover:border-stone-700">
      <div class="flex items-start gap-2">
        <input type="checkbox" class="qc-spell-check mt-0.5" data-spell-id="${s.id}" data-spell-level="${s.level}">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span class="text-sm text-stone-100 font-semibold truncate">${isFavorite('spell', s.id) ? '★ ' : ''}${s.name}</span>
            <button type="button" class="qc-spell-book-btn p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-stone-100 transition shrink-0" data-spell-id="${s.id}" title="Read the full spell explanation">
              <i data-lucide="book-open" class="w-4 h-4"></i>
            </button>
          </div>
          <div class="text-[10px] uppercase tracking-wider text-stone-500 mt-0.5 truncate">${s.school} · ${s.damage || 'Utility'}</div>
        </div>
      </div>
      <p class="text-[11px] text-stone-400 mt-1 leading-relaxed">${s.beginnerAdvice || s.description}</p>
    </label>
  `;

  const ordinal = (n) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);
  const cantripGroup = groups.find(g => g.level === 0);
  const leveledGroups = groups.filter(g => g.level > 0);

  return `
    <div class="space-y-4">
      <p class="text-xs text-stone-400">Pick your cantrips and spells for <strong class="text-stone-100">${charClass?.name}</strong> — everything you can cast at Level ${level}, sorted cantrips first. <strong>Nothing is pre-selected: every pick is yours.</strong> Tap the <strong>📖 book icon</strong> on any spell to read its full explanation.</p>
      <div class="p-2.5 rounded-lg bg-stone-900 border border-stone-800 text-[11px] text-stone-400 leading-relaxed">
        ${isPreparedClass(char.classId)
          ? `<strong class="text-stone-200">Prepared Spellcasting:</strong> your ${charClass?.name} can re-choose these spells after any long rest — for now, just pick the ones to start the adventure with.`
          : isKnownOnlyClass(char.classId)
            ? `<strong class="text-stone-200">Known Spellcasting:</strong> once created, these choices are permanent — ${charClass?.name}s can never swap spells they know, so choose carefully!`
            : `Pick the spells your hero starts the adventure with.`}
      </div>
      ${cantripGroup && cantripGroup.spells.length ? `
      <div>
        <h4 class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-2">Cantrips (choose up to ${maxCantrips} — <span id="qc-cantrips-left" class="text-stone-400">${maxCantrips} left</span>)</h4>
        <div class="space-y-1.5">${cantripGroup.spells.map(spellRow).join('')}</div>
      </div>` : ''}
      ${leveledGroups.length ? `
      <div class="p-2.5 rounded-lg bg-stone-900 border border-stone-800 text-[11px] text-stone-300">
        <strong>Leveled Spells:</strong> choose up to <strong>${maxSpells}</strong> total across all levels — <span id="qc-spells-left" class="text-amber-300 font-bold">${maxSpells} left</span>. Each one casts using your Level ${level} spell slots.
      </div>` : ''}
      ${leveledGroups.map(g => `
      <div>
        <h4 class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-2">${ordinal(g.level)}-Level Spells <span class="text-stone-500 font-normal normal-case">(${g.spells.length} available)</span></h4>
        <div class="space-y-1.5">${g.spells.map(spellRow).join('')}</div>
      </div>`).join('')}
    </div>
  `;
}

function openSpellPickModal(char) {
  spellPickCharacter = char;
  // The popup is built fresh for THIS character and destroyed on close.
  // No element is ever reused, so a previous character's picks, counters,
  // or content can never bleed into the next one.
  document.querySelectorAll('#spell-pick-popup-backdrop').forEach(el => el.remove());

  const level = Math.max(1, parseInt(char.level, 10) || 1);
  const backdrop = document.createElement('div');
  backdrop.id = 'spell-pick-popup-backdrop';
  backdrop.className = 'fixed inset-0 z-[60] backdrop-blur-sm flex items-center justify-center p-4';
  backdrop.style.background = 'rgba(43,26,12,0.65)';
  backdrop.innerHTML = `
    <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
      <div class="leather-header px-6 py-4 flex items-center justify-between">
        <div>
          <h3 class="text-xl font-bold font-medieval on-parchment-crimson">✨ Choose Your Spells</h3>
          <p class="text-[11px] font-bold uppercase tracking-widest on-parchment-muted" id="qc-spell-pick-subtitle">Level ${level} — pick your spells before your adventure begins</p>
        </div>
        <button type="button" id="spell-pick-close-btn" class="p-1.5 rounded-lg on-parchment transition">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>
      <div id="qc-spell-content" class="p-6 overflow-y-auto"></div>
      <div class="leather-header px-6 py-4 flex items-center justify-between gap-2">
        <button type="button" id="spell-pick-back-btn" class="px-4 py-2 rounded-xl bg-white on-parchment text-sm font-bold transition" style="border:1.5px solid rgba(92,58,33,0.45)">← Back</button>
        <button type="button" id="spell-pick-confirm-btn" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition">⚔️ Create Adventurer</button>
      </div>
    </div>
  `;
  // Directly on <body> so it escapes #app-main's stacking context and
  // layers above the sticky site header.
  document.body.appendChild(backdrop);
  backdrop.querySelector('#qc-spell-content').innerHTML = spellPickHtml(char);
  if (window.lucide) window.lucide.createIcons();

  // Wiring lives here so every fresh popup gets exactly one set of
  // handlers — nothing stacked, nothing stale.
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeSpellPickModal(); });
  backdrop.querySelector('#spell-pick-close-btn')?.addEventListener('click', closeSpellPickModal);
  backdrop.querySelector('#spell-pick-back-btn')?.addEventListener('click', closeSpellPickModal);
  backdrop.querySelector('#spell-pick-confirm-btn')?.addEventListener('click', confirmSpellPick);
  backdrop.querySelector('#qc-spell-content')?.addEventListener('change', (e) => {
    const t = e.target;
    if (!t.classList || !t.classList.contains('qc-spell-check')) return;
    const lvl = parseInt(t.dataset.spellLevel, 10) || 0;
    const maxes = getQuickCreateSpellMaxes(char);
    // Cantrips have their own budget; every leveled spell shares one.
    const sameBucket = (b) => lvl === 0
      ? (parseInt(b.dataset.spellLevel, 10) || 0) === 0
      : (parseInt(b.dataset.spellLevel, 10) || 0) > 0;
    const bucketBoxes = [...backdrop.querySelectorAll('.qc-spell-check')].filter(sameBucket);
    const max = lvl === 0 ? maxes.maxCantrips : maxes.maxSpells;
    if (bucketBoxes.filter(b => b.checked).length > max) t.checked = false;
    // Live "picks left" counters, updated on every check/uncheck.
    const cChecked = [...backdrop.querySelectorAll('.qc-spell-check')].filter(b => b.checked && (parseInt(b.dataset.spellLevel, 10) || 0) === 0).length;
    const sChecked = [...backdrop.querySelectorAll('.qc-spell-check')].filter(b => b.checked && (parseInt(b.dataset.spellLevel, 10) || 0) > 0).length;
    const cLeft = backdrop.querySelector('#qc-cantrips-left');
    const sLeft = backdrop.querySelector('#qc-spells-left');
    if (cLeft) cLeft.textContent = `${Math.max(0, maxes.maxCantrips - cChecked)} left`;
    if (sLeft) sLeft.textContent = `${Math.max(0, maxes.maxSpells - sChecked)} left`;
  });
  backdrop.querySelector('#qc-spell-content')?.addEventListener('click', (e) => {
    const bookBtn = e.target.closest('.qc-spell-book-btn');
    if (!bookBtn) return;
    openSpellDetailModal(bookBtn.getAttribute('data-spell-id'));
  });
}

function closeSpellPickModal() {
  // Destroy, don't hide — the next character always builds a pristine
  // popup of its own.
  document.querySelectorAll('#spell-pick-popup-backdrop').forEach(el => el.remove());
  spellPickCharacter = null;
}

function confirmSpellPick() {
  const char = spellPickCharacter;
  if (char) {
    // Casters pick EVERYTHING before moving on: both buckets must be
    // filled to their budgets — no half-finished spell lists.
    const maxes = getQuickCreateSpellMaxes(char);
    const cantripBoxesExist = !!document.querySelector('.qc-spell-check[data-spell-level="0"]');
    const leveledBoxesExist = !!document.querySelector('.qc-spell-check:not([data-spell-level="0"])');
    const pickedCantrips = [...document.querySelectorAll('.qc-spell-check[data-spell-level="0"]')].filter(b => b.checked).length;
    const pickedLeveled = [...document.querySelectorAll('.qc-spell-check')].filter(b => b.checked && (parseInt(b.dataset.spellLevel, 10) || 0) > 0).length;
    const cantripsMissing = cantripBoxesExist ? Math.max(0, maxes.maxCantrips - pickedCantrips) : 0;
    const spellsMissing = leveledBoxesExist ? Math.max(0, maxes.maxSpells - pickedLeveled) : 0;
    if (cantripsMissing > 0 || spellsMissing > 0) {
      const parts = [];
      if (cantripsMissing > 0) parts.push(`${cantripsMissing} cantrip${cantripsMissing === 1 ? '' : 's'}`);
      if (spellsMissing > 0) parts.push(`${spellsMissing} spell${spellsMissing === 1 ? '' : 's'}`);
      window.dndApp.ask({ title: 'Choose Your Spells', message: `Fill every slot before your adventure begins! Still to pick: <strong>${parts.join(' and ')}</strong> — the live counters at the top show what's left.`, confirmText: 'OK' });
      return;
    }
    // Collect every level's checked boxes into the matching bucket.
    const picked = (lvl) => [...document.querySelectorAll(`.qc-spell-check[data-spell-level="${lvl}"]`)]
      .filter(b => b.checked).map(b => b.dataset.spellId);
    char.spells.cantrips = picked(0);
    for (let lvl = 1; lvl <= 9; lvl++) char.spells['level' + lvl] = picked(lvl);
    // Prepared casters start with their picks READY. Wizards keep the
    // full spellbook they picked, but per the PHB only level + Int
    // modifier spells may be prepared at once — pre-mark that many
    // and let the Spellbook tab manage the rest.
    if (isPreparedClass(char.classId)) {
      char.spells.prepared = char.spells.prepared || {};
      const allLeveled = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap(lvl => char.spells['level' + lvl]);
      if (char.classId === 'wizard') {
        const charClass = CLASSES[char.classId];
        const mods = calculateDerivedStats(char).abilityMods;
        const mod = charClass && charClass.spellcasting ? (mods[charClass.spellcasting.ability] ?? 0) : 0;
        const limit = Math.max(1, (char.level || 1) + mod);
        allLeveled.slice(0, limit).forEach(id => { char.spells.prepared[id] = true; });
      } else {
        allLeveled.forEach(id => { char.spells.prepared[id] = true; });
      }
    }
  }
  const target = char;
  closeSpellPickModal();
  if (typeof onCreateCallback === 'function') onCreateCallback(target);
}

let onExitCallback = null;

export function renderQuickCreatePage(containerId, onCreate, onExit) {
  onCreateCallback = onCreate || null;
  onExitCallback = onExit || null;
  const container = document.getElementById(containerId);
  if (!container) return;

  const raceOptions = Object.values(RACES).map(r => `<option value="${r.id}">${r.name}</option>`).join('');
  const classOptions = Object.values(CLASSES).map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  const statFields = [['str', 'STR', ''], ['dex', 'DEX', ''], ['con', 'CON', ''], ['int', 'INT', ''], ['wis', 'WIS', ''], ['cha', 'CHA', '']]
    .map(([key, label, val]) => `
      <div>
        <label for="newChar-${key}" class="text-[11px] font-bold text-stone-400 block mb-1">${label}</label>
        <input type="number" id="newChar-${key}" class="w-full bg-stone-900 border border-stone-700 rounded-lg px-2 py-2 text-stone-100 text-center font-bold focus:border-crimson-600" min="1" max="30" value="${val}">
      </div>
    `).join('');

  container.innerHTML = `
    <div class="max-w-6xl mx-auto px-4 py-8 space-y-4">
      <nav aria-label="Breadcrumb" class="text-xs font-semibold text-stone-500 flex flex-wrap items-center gap-1.5">
        <span>My Heroes</span><span aria-hidden="true">›</span>
        <span class="text-crimson-700 font-bold">Create Character — all on one page</span>
      </nav>
      <div class="leather-panel rounded-2xl overflow-hidden">
        <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
          <div>
            <h3 class="text-xl font-bold font-medieval on-parchment-crimson">⚔️ Create New Adventurer</h3>
            <p class="text-[11px] font-bold uppercase tracking-widest on-parchment-muted">Everything on one page — Player's Handbook order</p>
          </div>
          <button type="button" id="new-char-close-btn" class="px-4 py-2 rounded-xl bg-white on-parchment text-xs font-bold transition shrink-0" style="border:1.5px solid rgba(92,58,33,0.45)">
            <i data-lucide="home" class="w-4 h-4 inline mr-1"></i>Exit
          </button>
        </div>

        <form id="newCharacterForm">
          <div class="p-6 sm:p-8 space-y-8">
            <!-- Player's Handbook order — Race first (PHB
                 Step 1), then Class (Step 2), then starting Level.
                 Name comes last, as in the PHB (Step 4). -->
            <section id="qc-page-1" class="space-y-3">
              <h4 class="font-bold text-sm on-parchment-crimson">1–2. Race &amp; Class <span class="font-normal text-stone-400">(PHB Steps 1–2 — pick your Race first)</span></h4>
              <div class="flex flex-col sm:flex-row gap-3 items-start">
                <div class="flex-[1.4] min-w-0 w-full">
                  ${choiceDropdownHtml({
                    dropdownId: 'race-dd',
                    label: '1. Race / Ancestry',
                    selectId: 'newCharRace',
                    selectedText: Object.values(RACES)[0].name,
                    options: Object.values(RACES).map(r => ({ value: r.id, label: r.name, badge: `${r.speed} ft · ${formatBonus(r.abilityBonus)}` }))
                  })}
                </div>
                <div class="flex-[1.4] min-w-0 w-full">
                  ${choiceDropdownHtml({
                    dropdownId: 'class-dd',
                    label: '2. Class *',
                    selectId: 'newCharClass',
                    selectedText: Object.values(CLASSES)[0].name,
                    options: Object.values(CLASSES).map(c => ({ value: c.id, label: c.name, badge: `d${c.hitDie} · ${c.complexity}` }))
                  })}
                </div>
                <div class="sm:w-20 shrink-0 w-full">
                  <label for="newCharLevel" class="text-[11px] font-bold text-stone-400 block mb-1">Level</label>
                  <input type="number" id="newCharLevel" class="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 focus:border-crimson-600" min="1" max="20" value="1" required>
                </div>
              </div>
              <!-- Subrace & Warlock patron pickers — rendered on demand
                   (subraces when the race has them, patron when the
                   class is a Warlock — a real Level 1 PHB choice). -->
              <div id="qc-subrace-slot"></div>
              <div id="qc-patron-slot"></div>
              <div class="flex flex-col sm:flex-row gap-3 items-start">
                <div class="flex-[1.4] min-w-0 w-full">
                  ${choiceDropdownHtml({
                    dropdownId: 'background-dd',
                    label: '3. Background *',
                    selectId: 'newCharBackground',
                    selectedText: 'Choose your background…',
                    options: Object.values(BACKGROUNDS).map(b => ({ value: b.id, label: b.name, badge: (b.skillProficiencies || []).join(' · ') })),
                    placeholder: 'Choose your background…'
                  })}
                  <p class="text-[10px] text-stone-400 mt-1 leading-relaxed">Your past life before adventuring — it grants skill proficiencies and a special feature on your sheet.</p>
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              </div>
              <!-- Selected race + class info, right on the page -->
              <div id="qc-race-class-info" class="grid md:grid-cols-2 lg:grid-cols-3 gap-3"></div>
            </section>

            <!-- PHB order — Ability Scores (Step 3), Features
                 (skills/fighting style), Equipment, then Name last -->
            <section id="qc-page-2" class="space-y-6">
              <div class="p-4 rounded-xl bg-stone-950 border border-stone-700">
                <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h4 class="font-bold text-sm on-parchment-crimson">3. Ability Scores</h4>
                  <div class="flex flex-wrap gap-2">
                    <button type="button" id="btnRoll4d6Stats" class="px-3 py-1.5 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-bold transition">🎲 Roll 4d6 Drop Lowest</button>
                    <button type="button" id="btnStandardArrayStats" class="px-3 py-1.5 rounded-lg text-white text-xs font-bold transition" style="background:#1d4ed8">Standard Array (15, 14, 13, 12, 10, 8)</button>
                  </div>
                </div>
                <div class="grid grid-cols-3 sm:grid-cols-6 gap-2">${statFields}</div>
              </div>

              <div>
                <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h4 class="font-bold text-sm on-parchment-crimson">Features — Class Skills &amp; Fighting Style</h4>
                  <button type="button" id="qc-view-features-btn" class="px-3 py-1.5 rounded-lg bg-white on-parchment text-xs font-bold transition" style="border:1.5px solid rgba(92,58,33,0.45)">View Race &amp; Class Features</button>
                </div>
                <div id="qc-skills" class="mb-3"></div>
                <div id="qc-fighting"></div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label for="newCharStarterKit" class="text-[11px] font-bold text-stone-400 block mb-1">Starter Equipment Kit</label>
                  <select id="newCharStarterKit" class="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 focus:border-crimson-600">
                    <option value="class">Class Default Starting Gear (Weapons, Armor & Pack)</option>
                    <option value="explorer">Basic Adventurer's Kit (Rations, Rope, Torches, Backpack)</option>
                    <option value="empty">Empty Backpack (Start Fresh)</option>
                  </select>
                </div>
                <div>
                  <label for="newCharStartingGold" class="text-[11px] font-bold text-stone-400 block mb-1">Starting Wealth (GP)</label>
                  <input type="number" id="newCharStartingGold" class="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 focus:border-crimson-600" min="0" value="50">
                </div>
              </div>

              <div>
                <label for="newCharName" class="text-[11px] font-bold text-stone-400 block mb-1">Last: Character Name <span class="font-normal text-stone-500">(optional — leave blank and we'll name your hero for you!)</span></label>
                <input type="text" id="newCharName" class="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 focus:border-crimson-600" placeholder="e.g. Valeros the Bold">
              </div>
            </section>
          </div>

          <div class="leather-header px-6 py-4 flex items-center justify-between gap-2">
            <button type="button" id="new-char-cancel-btn" class="px-4 py-2 rounded-xl bg-white on-parchment text-sm font-bold transition" style="border:1.5px solid rgba(92,58,33,0.45)">Cancel</button>
            <button type="submit" class="px-6 py-3 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-base font-black transition">⚔️ Create Adventurer</button>
          </div>

          <!-- Race & Class Features popup (optional review) -->
          <div id="features-popup-backdrop" class="fixed inset-0 z-[60] backdrop-blur-sm hidden flex items-center justify-center p-4" style="background:rgba(43,26,12,0.75)">
            <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
              <div class="leather-header px-6 py-4 flex items-center justify-between">
                <div>
                  <h3 class="text-xl font-bold font-medieval on-parchment-crimson">Race &amp; Class Features</h3>
                  <p class="text-[11px] font-bold uppercase tracking-widest on-parchment-muted">Review before creating</p>
                </div>
                <button type="button" id="features-popup-close-btn" class="p-1.5 rounded-lg transition on-parchment" aria-label="Close features">
                  <i data-lucide="x" class="w-5 h-5"></i>
                </button>
              </div>
              <div id="qc-features-content" class="p-6 overflow-y-auto"></div>
              <div class="leather-header px-6 py-4 flex items-center justify-between gap-2">
                <button type="button" id="features-popup-back-btn" class="px-4 py-2 rounded-xl bg-white on-parchment text-sm font-bold transition" style="border:1.5px solid rgba(92,58,33,0.45)">← Back</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition">⚔️ Create Adventurer</button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  `;

  const $ = (id) => document.getElementById(id);
  // On a page, "close" means exit back to the roster.
  const close = () => { if (typeof onExitCallback === 'function') onExitCallback(); };

  $('new-char-close-btn')?.addEventListener('click', close);
  $('new-char-cancel-btn')?.addEventListener('click', close);
  if (!document._quickEscapeBound) {
    document._quickEscapeBound = true;
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && featuresPopupOpen()) closeFeaturesPopup();
    });
  }

  $('newCharRace')?.addEventListener('change', () => {
    renderSubraceAndPatron();
    renderRaceClassInfo();
  });
  $('newCharClass')?.addEventListener('change', () => {
    renderSkillsAndStyle();
    renderSubraceAndPatron();
    renderRaceClassInfo();
  });
  $('newCharBackground')?.addEventListener('change', () => {
    renderSkillsAndStyle();
    renderRaceClassInfo();
  });
  $('newCharLevel')?.addEventListener('change', () => {
    renderSkillsAndStyle();
    // Subclass unlocks depend on level (e.g. Wizard at 2, Warlock at 1).
    renderSubraceAndPatron();
  });

  // Race & Class dropdowns: toggle opens the list, clicking an option
  // sets the hidden select (so existing logic still works) and the info
  // box under the dropdowns updates to match. Delegated at document
  // level — bound ONCE per browser session (guarded below), because a
  // stacked handler would re-run this whole flow once per create-page
  // open and make dropdowns feel frozen after a while.
  if (!document._quickDropdownDelegateBound) {
    document._quickDropdownDelegateBound = true;
    document.addEventListener('click', (e) => {
      const toggle = e.target.closest('.qc-dd-toggle');
      if (toggle) {
        const panel = toggle.closest('.choice-dd')?.querySelector('.qc-dd-panel');
        if (panel) {
          const isOpen = !panel.classList.contains('hidden');
          panel.classList.toggle('hidden', isOpen);
          toggle.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
        }
        return;
      }
      const opt = e.target.closest('.qc-dd-option');
      if (!opt) return;
      const dd = opt.closest('.choice-dd');
      const select = dd?.querySelector('select');
      const toggleLabel = dd?.querySelector('.qc-dd-selected');
      if (select) {
        select.value = opt.dataset.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (toggleLabel) toggleLabel.textContent = opt.querySelector('span')?.textContent || opt.dataset.value;
      dd?.querySelector('.qc-dd-panel')?.classList.add('hidden');
      dd?.querySelector('.qc-dd-toggle')?.setAttribute('aria-expanded', 'false');
    });
  }
  if (!document._quickChoiceDdBound) {
    document._quickChoiceDdBound = true;
    document.addEventListener('click', (e) => {
      const t = e.target;
      document.querySelectorAll('.qc-dd-panel').forEach(p => {
        const dd = p.closest('.choice-dd');
        if (!dd) { p.classList.add('hidden'); return; }
        if (dd.contains(t)) return; // click belongs to this dropdown — its own handler manages it
        p.classList.add('hidden');
        dd.querySelector('.qc-dd-toggle')?.setAttribute('aria-expanded', 'false');
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.qc-dd-panel').forEach(p => p.classList.add('hidden'));
        document.querySelectorAll('.qc-dd-toggle').forEach(b => b.setAttribute('aria-expanded', 'false'));
      }
    });
  }

  // Enforce the class skill limit silently: once the limit is hit
  // the remaining boxes are disabled (see updateSkillLocks), so you
  // simply can't pick more — no alert popups. Delegated on the
  // container so it survives skills being re-rendered.
  $('qc-skills')?.addEventListener('change', (e) => {
    if (!e.target.classList || !e.target.classList.contains('qc-skill-checkbox')) return;
    const { classId } = currentSelections();
    const need = CLASSES[classId]?.skillChoices?.count || 0;
    // Background-granted skills are free and don't count toward the
    // class limit.
    const picked = [...document.querySelectorAll('.qc-skill-checkbox')].filter(b => b.checked && b.dataset.fromBg !== 'true').length;
    if (e.target.checked && need > 0 && picked > need) e.target.checked = false;
    updateSkillLocks();
  });

  $('btnRoll4d6Stats')?.addEventListener('click', () => {
    // Play each ability-score animation (4d6 drop lowest) through the
    // shared dice roller, in order, then drop each result into its stat
    // input. Chains: each roll's animation must finish before the next.
    // ✕ Close ends the whole sequence: the current roll still counts and
    // every remaining stat resolves instantly with no animation.
    const rollOrder = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    let rollIdx = 0;
    let closedAll = false;
    const instantRoll = (key) => {
      const dice = [1, 2, 3, 4].map(() => Math.floor(Math.random() * 6) + 1);
      const sorted = [...dice].sort((a, b) => a - b);
      const el = $('newChar-' + key);
      if (el) el.value = String(sorted[1] + sorted[2] + sorted[3]);
    };
    const runNextRoll = () => {
      const key = rollOrder[rollIdx];
      if (!key) return;
      rollIdx += 1;
      if (closedAll) {
        instantRoll(key);
        runNextRoll();
        return;
      }
      rollAbilityScore(key, () => runNextRoll(), () => {
        // ✕ Close: finish every remaining stat instantly (no animation).
        closedAll = true;
        runNextRoll();
      });
    };
    runNextRoll();
  });
  $('btnStandardArrayStats')?.addEventListener('click', () => {
    const std = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
    for (const [key, val] of Object.entries(std)) {
      const el = $('newChar-' + key);
      if (el) el.value = val;
    }
  });

  const validateAll = async () => {
    const sel = currentSelections();
    // A background is part of every PHB character — make them pick one.
    if (!sel.backgroundId || !BACKGROUNDS[sel.backgroundId]) {
      await window.dndApp.ask({ title: 'Quick Create', message: 'Please choose a <strong>Background</strong> for your hero — it grants skill proficiencies and a special feature (PHB Step 3).', confirmText: 'OK' });
      document.querySelector('[data-dd="background-dd"] .qc-dd-toggle')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    const { classId, level } = sel;
    const charClass = CLASSES[classId];
    const need = charClass?.skillChoices?.count || 0;
    if (need > 0) {
      // Background-granted skills don't count toward the class picks.
      const picked = [...document.querySelectorAll('.qc-skill-checkbox')].filter(b => b.checked && b.dataset.fromBg !== 'true').length;
      if (picked !== need) {
        await window.dndApp.ask({ title: 'Quick Create', message: `Pick exactly ${need} class skill${need === 1 ? '' : 's'} — you have ${picked} selected.`, confirmText: 'OK' });
        document.getElementById('qc-skills')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return false;
      }
    }
    if (getFightingStyleOptions(classId, level).length && !document.querySelector('input[name="qc-fighting-style"]:checked')) {
      await window.dndApp.ask({ title: 'Quick Create', message: 'Pick a Fighting Style — it is a real choice for your class.', confirmText: 'OK' });
      document.getElementById('qc-fighting')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    const abilityNames = { str: 'Strength (STR)', dex: 'Dexterity (DEX)', con: 'Constitution (CON)', int: 'Intelligence (INT)', wis: 'Wisdom (WIS)', cha: 'Charisma (CHA)' };
    for (const key of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
      const input = $('newChar-' + key);
      const valStr = input ? input.value.trim() : '';
      const val = parseInt(valStr, 10);
      if (!valStr || isNaN(val) || val <= 0) {
        await window.dndApp.ask({
          title: 'Ability Scores Required',
          message: `Please enter a valid ability score for ${abilityNames[key] || key.toUpperCase()}. Ability scores cannot be left blank.`,
          confirmText: 'OK'
        });
        input?.focus();
        input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return false;
      }
    }
    return true;
  };

  $('qc-view-features-btn')?.addEventListener('click', openFeaturesPopup);
  $('features-popup-close-btn')?.addEventListener('click', closeFeaturesPopup);
  $('features-popup-back-btn')?.addEventListener('click', closeFeaturesPopup);
  $('features-popup-backdrop')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) closeFeaturesPopup(); });
  // (The spell-picker popup builds and wires itself in
  // openSpellPickModal — one disposable instance per character.)

  // Background full-description buttons — delegated on the info box
  // container so it survives renderRaceClassInfo re-rendering the
  // card's innerHTML on every race/class/background change.
  document.getElementById('qc-race-class-info')?.addEventListener('click', (e) => {
    const bgBtn = e.target.closest('.qc-bg-detail-btn');
    if (!bgBtn) return;
    openBackgroundDetailModal(bgBtn.getAttribute('data-bg-id'));
  });

  $('newCharacterForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!(await validateAll())) return;

    const sel = currentSelections();
    const { raceId, classId, customRace, customClass, level, backgroundId } = sel;
    // No name typed? Name the hero for you — a race-flavored first +
    // last name, e.g. "Poppy Tealeaf".
    const name = sel.name || generateWittyHeroName({ raceId, classId, backgroundId });

    const baseAbilities = {};
    for (const key of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
      baseAbilities[key] = parseInt($('newChar-' + key)?.value, 10);
    }
    const startingGold = parseInt($('newCharStartingGold')?.value, 10) || 0;
    // Walking speed is not user-editable right now — it comes from the
    // race (base) + subrace/class modifiers via calculateDerivedStats.
    const kit = $('newCharStarterKit')?.value || 'class';
    // Background skill proficiencies stack with the picked class skills.
    const bg = BACKGROUNDS[backgroundId];
    // Subrace and Warlock patron — real Level 1 choices now picked on
    // the page; the first option is pre-selected, so straight-through
    // creation still produces a valid hero.
    const subraceOptions = (RACES[raceId]?.subraces) || [];
    const chosenSubrace = subraceOptions.find(s => s.id === sel.subraceId) || subraceOptions[0] || null;
    const subclassOptionsForLevel = (SUBCLASSES[classId] && level >= (CLASSES[classId]?.subclassLevel || 99)) ? (SUBCLASSES[classId] || []) : [];
    const chosenPatron = subclassOptionsForLevel.find(p => p.id === sel.patronId) || subclassOptionsForLevel[0] || null;
    const proficientSkills = [...new Set([
      ...((bg && bg.skillProficiencies) || []),
      ...[...document.querySelectorAll('.qc-skill-checkbox')].filter(b => b.checked).map(b => b.value)
    ])];
    const fightingStyle = document.querySelector('input[name="qc-fighting-style"]:checked')?.value || null;

    const targetLevel = level;
    const initialLevel = targetLevel > 1 ? 1 : targetLevel;

    const character = {
      id: 'char_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      name,
      playerName: '',
      raceId,
      customRaceName: customRace || null,
      subraceId: chosenSubrace ? chosenSubrace.id : null,
      classId,
      customClassName: customClass || null,
      subclassId: chosenPatron ? chosenPatron.id : null,
      pactBoon: null,
      invocations: [],
      level: initialLevel,
      targetStartingLevel: targetLevel > 1 ? targetLevel : undefined,
      backgroundId: backgroundId || null,
      alignment: 'True Neutral',
      experiencePoints: 0,
      inspiration: false,
      baseAbilities,
      extraAbilityChoices: raceId === 'half-elf' ? ['dex', 'con'] : [],
      proficientSkills,
      expertSkills: classId === 'rogue' ? ['Stealth', 'Thieves’ Tools'] : [],
      equippedArmor: null,
      hasShield: false,
      fightingStyle,
      weapons: [],
      inventory: [],
      customSpeed: null,
      currency: { cp: 0, sp: 0, ep: 0, gp: startingGold, pp: 0 },
      currentHp: 10,
      tempHp: 0,
      deathSaves: { successes: 0, failures: 0 },
      isDead: false,
      availableHitDice: initialLevel,
      // A brand-new hero starts with a completely blank spell slate —
      // the spell picker is the ONLY source of their starting spells.
      spells: {
        cantrips: [],
        level1: [],
        level2: [],
        level3: [],
        level4: [],
        level5: [],
        level6: [],
        level7: [],
        level8: [],
        level9: [],
        prepared: {},
        expendedSlots: { 1: 0, 2: 0 }
      },
      personalityTraits: '',
      ideals: '',
      bonds: '',
      flaws: '',
      backstory: bg ? `Raised as a ${bg.name}, ${name} set out on the road seeking adventure, fortune, and renown.` : 'A newly sworn adventurer setting out on their first quest.',
      avatarIcon: 'shield',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    applyStarterKit(character, kit, classId);
    character.currentHp = calculateDerivedStats(character).maxHp;

    closeFeaturesPopup();

    const charClassNow = CLASSES[character.classId];
    const shouldPickSpells = hasCastingAtLevel(character.classId, character.level);
    if (shouldPickSpells) {
      openSpellPickModal(character);
      return;
    }

    if (typeof onCreateCallback === 'function') onCreateCallback(character);
  });

  // Page starts with the old modal's defaults.
  closeFeaturesPopup();
  showPage();
  renderSkillsAndStyle();
  renderSubraceAndPatron();
  renderRaceClassInfo();
  if (window.lucide) window.lucide.createIcons();
}
