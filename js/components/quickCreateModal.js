// Quick Create menu — stolen from the old (Lab 4) model's
// "Create New Adventurer" modal, adapted to the current character
// model, now split into pages:
//   Page 1: Name / Race / Class / Level only
//   Page 2: Features (class skills + fighting style), Ability Scores,
//           Starter Kit / Starting Gold / Walking Speed
//   Page 3: Race & Class Features — shown as a popup over page 2,
//           with the Create button inside it.
// Custom race/class names are kept on the character as
// customRaceName / customClassName so the sheet can display them.
import { RACES } from '../data/races.js';
import { CLASSES } from '../data/classes.js';
import { STARTER_SPELL_RECOMMENDATIONS } from '../data/spells.js';
import { WEAPONS } from '../data/equipment.js';
import { calculateDerivedStats, SKILL_LIST } from '../services/characterModel.js';

let onCreateCallback = null;
let currentPage = 1;

function roll4d6DropLowest() {
  const rolls = [1, 2, 3, 4].map(() => Math.floor(Math.random() * 6) + 1);
  rolls.sort((a, b) => a - b);
  return rolls[1] + rolls[2] + rolls[3];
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
        if (item.includes('Mail') || item.includes('Leather') || item.includes('Scale') || item.includes('Plate')) {
          character.equippedArmor = item;
        }
        if (item.includes('Shield')) character.hasShield = true;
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
    customRace: '',
    customClass: classSel === 'custom' ? ($('newCharClassCustom')?.value.trim() || 'Custom') : '',
    raceId: raceSel,
    classId: classSel === 'custom' ? null : classSel,
    level: Math.min(20, Math.max(1, parseInt($('newCharLevel')?.value, 10) || 1))
  };
}

// Lock the remaining skill checkboxes once the class limit is hit,
// so you simply can't pick more — no alert popups.
function updateSkillLocks() {
  const { classId } = currentSelections();
  const need = CLASSES[classId]?.skillChoices?.count || 0;
  const boxes = [...document.querySelectorAll('.qc-skill-checkbox')];
  const picked = boxes.filter(b => b.checked).length;
  const full = need > 0 && picked >= need;
  boxes.forEach(box => {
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
  const { classId, level } = currentSelections();
  const charClass = CLASSES[classId];

  if (charClass && charClass.skillChoices) {
    const need = charClass.skillChoices.count || 0;
    // Bard's data is "Any 3 skills of your choice" — show every
    // skill instead of that one fake option (same as the wizard).
    const isBardFreePick = (charClass.skillChoices.options || []).includes('Any 3 skills of your choice');
    const skillOptions = isBardFreePick ? SKILL_LIST.map(s => s.name) : (charClass.skillChoices.options || []);
    skillsEl.innerHTML = `
      <p class="text-[11px] text-stone-400 mb-2">Pick exactly <strong>${need}</strong> class skill${need === 1 ? '' : 's'} as a ${charClass.name}${isBardFreePick ? ' — Bards can pick any skills' : ''}.</p>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
        ${skillOptions.map(skill => `
          <label class="flex items-center gap-2 p-2 rounded-lg border border-stone-700 bg-stone-950 cursor-pointer text-xs font-semibold text-saddle-900">
            <input type="checkbox" class="qc-skill-checkbox text-crimson-600" value="${skill}">
            ${skill}
          </label>
        `).join('')}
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

function showPage(n) {
  currentPage = n;
  document.getElementById('qc-page-1')?.classList.toggle('hidden', n !== 1);
  document.getElementById('qc-page-2')?.classList.toggle('hidden', n !== 2);
  document.getElementById('qc-back-btn')?.classList.toggle('hidden', n !== 2);
  document.getElementById('qc-next-btn')?.classList.toggle('hidden', n === 2);
  const indicator = document.getElementById('qc-page-indicator');
  if (indicator) indicator.textContent = n === 1 ? 'Page 1 of 3 — Race & Class (PHB Steps 1–2)' : 'Page 2 of 3 — Abilities, Features, Equipment & Name';
  if (n === 2) renderSkillsAndStyle();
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

export function renderQuickCreateModal(onCreate) {
  onCreateCallback = onCreate || null;
  const container = document.getElementById('quick-create-modal-container');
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
    <div id="new-character-backdrop" class="fixed inset-0 z-50 backdrop-blur-sm flex items-center justify-center p-4 hidden" style="background:rgba(43,26,12,0.65)">
      <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div class="leather-header px-6 py-4 flex items-center justify-between">
          <div>
            <h3 class="text-xl font-bold font-medieval on-parchment-crimson">⚔️ Create New Adventurer</h3>
            <p id="qc-page-indicator" class="text-[11px] font-bold uppercase tracking-widest on-parchment-muted">Page 1 of 3 — Race &amp; Class (PHB Steps 1–2)</p>
          </div>
          <button type="button" id="new-char-close-btn" class="p-1.5 rounded-lg transition on-parchment" aria-label="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>

        <form id="newCharacterForm" class="overflow-y-auto">
          <div class="p-6 space-y-4">
            <!-- PAGE 1: Player's Handbook order — Race first (PHB
                 Step 1), then Class (Step 2), then starting Level.
                 Name comes last, as in the PHB (Step 4). -->
            <div id="qc-page-1" class="space-y-4">
              <div class="flex flex-col sm:flex-row gap-3">
                <div class="flex-[1.4] min-w-0">
                  <label for="newCharRace" class="text-[11px] font-bold text-stone-400 block mb-1">1. Race / Ancestry</label>
                  <select id="newCharRace" class="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 focus:border-crimson-600">
                    ${raceOptions}
                  </select>
                </div>
                <div class="flex-[1.4] min-w-0">
                  <label for="newCharClass" class="text-[11px] font-bold text-stone-400 block mb-1">2. Class *</label>
                  <select id="newCharClass" class="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 focus:border-crimson-600" required>
                    ${classOptions}
                    <option value="custom">Other / Custom</option>
                  </select>
                </div>
                <div class="sm:w-20 shrink-0">
                  <label for="newCharLevel" class="text-[11px] font-bold text-stone-400 block mb-1">Level</label>
                  <input type="number" id="newCharLevel" class="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 focus:border-crimson-600" min="1" max="20" value="1" required>
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div id="newCharClassCustomGroup" class="hidden">
                  <label for="newCharClassCustom" class="text-[11px] font-bold text-stone-400 block mb-1">Custom Class Name</label>
                  <input type="text" id="newCharClassCustom" class="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 focus:border-crimson-600" placeholder="e.g. Blood Hunter">
                </div>
              </div>
            </div>

            <!-- PAGE 2: PHB order — Ability Scores (Step 3), Features
                 (skills/fighting style), Equipment, then Name last -->
            <div id="qc-page-2" class="hidden space-y-4">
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
                <h4 class="font-bold text-sm mb-2 on-parchment-crimson">Features — Class Skills &amp; Fighting Style</h4>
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
                <div>
                  <label for="newCharSpeed" class="text-[11px] font-bold text-stone-400 block mb-1">Walking Speed (ft)</label>
                  <input type="number" id="newCharSpeed" class="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 focus:border-crimson-600" min="5" step="5" value="30">
                </div>
              </div>

              <div>
                <label for="newCharName" class="text-[11px] font-bold text-stone-400 block mb-1">Last: Character Name *</label>
                <input type="text" id="newCharName" class="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 focus:border-crimson-600" placeholder="e.g. Valeros the Bold" required>
              </div>
            </div>
          </div>

          <div class="leather-header px-6 py-4 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <button type="button" id="new-char-cancel-btn" class="px-4 py-2 rounded-xl bg-white on-parchment text-sm font-bold transition" style="border:1.5px solid rgba(92,58,33,0.45)">Cancel</button>
              <button type="button" id="qc-back-btn" class="hidden px-4 py-2 rounded-xl bg-white on-parchment text-sm font-bold transition" style="border:1.5px solid rgba(92,58,33,0.45)">← Back</button>
            </div>
            <button type="button" id="qc-next-btn" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition">Next →</button>
          </div>

          <!-- PAGE 3: Race & Class Features popup -->
          <div id="features-popup-backdrop" class="fixed inset-0 z-[60] backdrop-blur-sm hidden flex items-center justify-center p-4" style="background:rgba(43,26,12,0.75)">
            <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
              <div class="leather-header px-6 py-4 flex items-center justify-between">
                <div>
                  <h3 class="text-xl font-bold font-medieval on-parchment-crimson">Race &amp; Class Features</h3>
                  <p class="text-[11px] font-bold uppercase tracking-widest on-parchment-muted">Page 3 of 3 — review before creating</p>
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
  const close = () => closeQuickCreateModal();

  $('new-char-close-btn')?.addEventListener('click', close);
  $('new-char-cancel-btn')?.addEventListener('click', close);
  $('new-character-backdrop')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) close(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (featuresPopupOpen()) closeFeaturesPopup();
    else if (!$('new-character-backdrop')?.classList.contains('hidden')) close();
  });

  $('newCharClass')?.addEventListener('change', (e) => {
    $('newCharClassCustomGroup')?.classList.toggle('hidden', e.target.value !== 'custom');
    renderSkillsAndStyle();
  });
  $('newCharLevel')?.addEventListener('change', () => renderSkillsAndStyle());

  // Enforce the class skill limit silently: once the limit is hit
  // the remaining boxes are disabled (see updateSkillLocks), so you
  // simply can't pick more — no alert popups. Delegated on the
  // container so it survives skills being re-rendered.
  $('qc-skills')?.addEventListener('change', (e) => {
    if (!e.target.classList || !e.target.classList.contains('qc-skill-checkbox')) return;
    const { classId } = currentSelections();
    const need = CLASSES[classId]?.skillChoices?.count || 0;
    const picked = [...document.querySelectorAll('.qc-skill-checkbox')].filter(b => b.checked).length;
    if (e.target.checked && need > 0 && picked > need) e.target.checked = false;
    updateSkillLocks();
  });

  $('btnRoll4d6Stats')?.addEventListener('click', () => {
    for (const key of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
      const el = $('newChar-' + key);
      if (el) el.value = roll4d6DropLowest();
    }
  });
  $('btnStandardArrayStats')?.addEventListener('click', () => {
    const std = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
    for (const [key, val] of Object.entries(std)) {
      const el = $('newChar-' + key);
      if (el) el.value = val;
    }
  });

  // PHB order: race/class/level are always set (dropdown defaults),
  // so Page 1 needs no gate — the name check lives on Page 2.
  const validatePage1 = () => true;

  const validatePage2 = async () => {
    if (!currentSelections().name) {
      window.dndApp.ask({ title: 'Quick Create', message: 'Please enter a character name (last, like the PHB) before continuing.', confirmText: 'OK' });
      $('newCharName')?.focus();
      return false;
    }
    const { classId, level } = currentSelections();
    const charClass = CLASSES[classId];
    const need = charClass?.skillChoices?.count || 0;
    if (need > 0) {
      const picked = [...document.querySelectorAll('.qc-skill-checkbox')].filter(b => b.checked).length;
      if (picked !== need) {
        await window.dndApp.ask({ title: 'Quick Create', message: `Pick exactly ${need} class skill${need === 1 ? '' : 's'} on Page 2 — you have ${picked} selected.`, confirmText: 'OK' });
        return false;
      }
    }
    if (getFightingStyleOptions(classId, level).length && !document.querySelector('input[name="qc-fighting-style"]:checked')) {
      await window.dndApp.ask({ title: 'Quick Create', message: 'Pick a Fighting Style on Page 2 — it is a real choice for your class.', confirmText: 'OK' });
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
        return false;
      }
    }
    return true;
  };

  $('qc-next-btn')?.addEventListener('click', async () => {
    if (currentPage === 1) {
      if (!validatePage1()) return;
      showPage(2);
    } else if (currentPage === 2) {
      if (!(await validatePage2())) return;
      openFeaturesPopup();
    }
  });
  $('qc-back-btn')?.addEventListener('click', () => showPage(1));
  $('features-popup-close-btn')?.addEventListener('click', closeFeaturesPopup);
  $('features-popup-back-btn')?.addEventListener('click', closeFeaturesPopup);
  $('features-popup-backdrop')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) closeFeaturesPopup(); });

  $('newCharacterForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    // Enter key / submit outside the popup = move forward, not create.
    if (!featuresPopupOpen()) {
      if (currentPage === 1) {
        if (validatePage1()) showPage(2);
      } else if (currentPage === 2) {
        if (await validatePage2()) openFeaturesPopup();
      }
      return;
    }

    const sel = currentSelections();
    const name = sel.name;
    if (!name) { closeFeaturesPopup(); showPage(1); return; }
    const { raceId, classId, customRace, customClass, level } = sel;

    const baseAbilities = {};
    for (const key of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
      baseAbilities[key] = parseInt($('newChar-' + key)?.value, 10);
    }
    const startingGold = parseInt($('newCharStartingGold')?.value, 10) || 0;
    const speed = parseInt($('newCharSpeed')?.value, 10) || 30;
    const kit = $('newCharStarterKit')?.value || 'class';
    const proficientSkills = [...document.querySelectorAll('.qc-skill-checkbox')].filter(b => b.checked).map(b => b.value);
    const fightingStyle = document.querySelector('input[name="qc-fighting-style"]:checked')?.value || null;

    const targetLevel = level;
    const initialLevel = targetLevel > 1 ? 1 : targetLevel;

    const character = {
      id: 'char_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      name,
      playerName: '',
      raceId,
      customRaceName: customRace || null,
      subraceId: null,
      classId,
      customClassName: customClass || null,
      subclassId: null,
      pactBoon: null,
      level: initialLevel,
      targetStartingLevel: targetLevel > 1 ? targetLevel : undefined,
      backgroundId: null,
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
      customSpeed: speed,
      currency: { cp: 0, sp: 0, ep: 0, gp: startingGold, pp: 0 },
      currentHp: 10,
      tempHp: 0,
      deathSaves: { successes: 0, failures: 0 },
      availableHitDice: initialLevel,
      spells: {
        cantrips: classId && STARTER_SPELL_RECOMMENDATIONS[classId] ? [...STARTER_SPELL_RECOMMENDATIONS[classId].cantrips] : [],
        level1: classId && STARTER_SPELL_RECOMMENDATIONS[classId] ? [...STARTER_SPELL_RECOMMENDATIONS[classId].level1] : [],
        level2: [],
        prepared: {},
        expendedSlots: { 1: 0, 2: 0 }
      },
      personalityTraits: '',
      ideals: '',
      bonds: '',
      flaws: '',
      backstory: 'A newly sworn adventurer setting out on their first quest.',
      avatarIcon: 'shield',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    applyStarterKit(character, kit, classId);
    character.currentHp = calculateDerivedStats(character).maxHp;

    closeFeaturesPopup();
    close();
    if (typeof onCreateCallback === 'function') onCreateCallback(character);
  });

  if (window.lucide) window.lucide.createIcons();
}

export function openQuickCreateModal() {
  const form = document.getElementById('newCharacterForm');
  if (form) form.reset();
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  set('newCharLevel', 1);
  set('newCharStartingGold', 50);
  set('newCharSpeed', 30);
  const blankAbilities = { str: '', dex: '', con: '', int: '', wis: '', cha: '' };
  for (const [key, val] of Object.entries(blankAbilities)) set('newChar-' + key, val);
  document.getElementById('newCharClassCustomGroup')?.classList.add('hidden');
  closeFeaturesPopup();
  showPage(1);
  renderSkillsAndStyle();
  document.getElementById('new-character-backdrop')?.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

export function closeQuickCreateModal() {
  document.getElementById('new-character-backdrop')?.classList.add('hidden');
  closeFeaturesPopup();
}
