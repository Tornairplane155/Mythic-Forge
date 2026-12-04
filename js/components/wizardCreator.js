import { RACES } from '../data/races.js';
import { CLASSES } from '../data/classes.js';
import { SUBCLASSES, PACT_BOONS } from '../data/subclasses.js';
import { BACKGROUNDS } from '../data/backgrounds.js';
import { STARTER_SPELL_RECOMMENDATIONS, getSpellsForClass, isKnownOnlyClass, isPreparedClass, getSpellBookForClass, getPreparedSpellIds, setSpellPrepared, isSpellPrepared, spellBadgeClass, renderSpellRoleLegend } from '../data/spells.js';
import { openSpellDetailModal } from './spellDetailModal.js';
import { calculateDerivedStats, getAbilityModifier, formatModifier, SKILL_LIST } from '../services/characterModel.js';
import { generateWittyHeroName } from '../services/heroNameGenerator.js';
import { saveCharacter } from '../services/storageService.js';
import { generateCharacterPDF } from '../services/pdfExportService.js';

export class WizardCreator {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.onFinish = options.onFinish || (() => {});
    this.onCancel = options.onCancel || (() => {});
    this.diceRoller = options.diceRoller || null;
    this.rollingAbility = false;
    this.currentStep = 1;
    this.totalSteps = 9;

    this.lastAbilityRoll = null;
    // Wizard draft state — starting level preselected at 1 (new heroes start there).
    this.draft = {
      raceId: null,
      subraceId: null,
      classId: null,
      subclassId: null,
      pactBoon: null,
      startingLevel: 1, // New characters start at Level 1 automatically (Step 1). 2 or 3 only if explicitly picked.
      acknowledgedFeatures: [], // Ids checked on the Features step (Step 4).
      baseAbilities: { str: null, dex: null, con: null, int: null, wis: null, cha: null },
      extraAbilityChoices: [],
      statMethod: 'standard', // 'standard', 'pointbuy', 'roll'
      backgroundId: null,
      alignment: '',
      selectedClassSkills: [],
      equipmentChoices: [],
      equippedArmor: null,
      hasShield: false,
      fightingStyle: null,
      weapons: [],
      inventory: [],
      cantrips: [],
      spellsLevel1: [],
      spellsLevel2: [],
      name: '',
      playerName: '',
      avatarIcon: null,
      personalityTraits: '',
      ideals: '',
      bonds: '',
      flaws: '',
      backstory: ''
    };
  }

  applyClassDefaults(classId) {
    const charClass = CLASSES[classId];
    if (!charClass) return;

    this.draft.classId = classId;
    // Ability scores start blank — roll each stat (or pick manually).
    this.draft.baseAbilities = { str: null, dex: null, con: null, int: null, wis: null, cha: null };
    this.draft.statMethod = 'standard';
    this.lastAbilityRoll = null;

    // Subclass + Pact Boon start blank — nothing preselected. The Step 3
    // pickers show every option and the future preview still works; the
    // player picks explicitly (wizard or again at the real unlock level).
    this.draft.subclassId = null;
    this.draft.pactBoon = null;

    // Nothing preselected: skills / equipment / spells / fighting style
    // all start blank and are picked explicitly on the Features page
    // (Step 4), Equipment, and Spells steps. Changing class invalidates
    // any Features-step acknowledgements from the old class.
    this.draft.selectedClassSkills = [];
    this.draft.weapons = [];
    this.draft.inventory = [];
    this.draft.equippedArmor = null;
    this.draft.hasShield = false;
    this.draft.equipmentChoices = [];
    this.draft.cantrips = [];
    this.draft.spellsLevel1 = [];
    this.draft.spellsLevel2 = [];
    this.draft.fightingStyle = null;
    this.draft.acknowledgedFeatures = [];
  }

  applyBackgroundDefaults(backgroundId) {
    if (!BACKGROUNDS[backgroundId]) return;
    // Nothing preselected — traits stay blank until typed or randomised.
    this.draft.backgroundId = backgroundId;
    // The background feature rides along on the Features page when it is
    // already picked. Only its ack is new — keep the other ticks and
    // drop any that no longer apply, so picking a background after
    // Features (the normal single-page order) doesn't wipe everything.
    const validIds = new Set(this.getFeaturesToAcknowledge().flatMap(g => g.features.map(f => f.id)));
    this.draft.acknowledgedFeatures = (this.draft.acknowledgedFeatures || []).filter(id => validIds.has(id));
  }

  // A random name that fits the chosen race (first + surname pools).
  // Used when no name is typed in and by the Random Name button.
  generateThemedName() {
    // Race-flavored first + last name, e.g. "Borin Battlehammer".
    return generateWittyHeroName({
      raceId: this.draft.raceId,
      classId: this.draft.classId,
      backgroundId: this.draft.backgroundId
    });
  }

  // Starting level (1–3) for the campaign. New characters start at Level 1
  // automatically; players only pick 2 or 3 if their campaign actually starts there.
  getStartingLevel() {
    const lvl = parseInt(this.draft.startingLevel, 10);
    return [1, 2, 3].includes(lvl) ? lvl : 1;
  }

  // True only when the class actually casts at the starting level
  // (Paladin / Ranger don't cast until Level 2; Fighter / Barbarian /
  // Rogue / Monk never do). The Spells step/tab is hidden entirely then.
  isSpellsAvailable() {
    const charClass = CLASSES[this.draft.classId];
    if (!charClass || !charClass.spellcasting) return false;
    if (this.draft.classId === 'warlock') return true;
    const lvl = this.getStartingLevel();
    const slots = charClass.spellcasting.spellSlots?.[lvl] || {};
    if (Object.values(slots).some(n => n > 0)) return true;
    if ((charClass.spellcasting.cantripsKnown?.[lvl] || 0) > 0) return true;
    if ((charClass.spellcasting.spellsKnownCount?.[lvl] || 0) > 0) return true;
    return false;
  }

  // Max spells the level + class allow: cantrips, plus a combined
  // Level 1 + Level 2 limit (known for Bard / Sorcerer / Warlock /
  // Ranger, spellbook size for Wizard, prepared for Cleric / Druid /
  // Paladin — the latter with Cleric domain spells always on top).
  getSpellLimits() {
    const charClass = CLASSES[this.draft.classId];
    if (!charClass || !charClass.spellcasting) return { cantrips: 0, combined: 0 };
    const lvl = this.getStartingLevel();
    const sc = charClass.spellcasting;
    const cantrips = sc.cantripsKnown?.[lvl] ?? 0;
    let combined = null;
    if (sc.spellsKnownCount && sc.spellsKnownCount[lvl] !== undefined) {
      combined = sc.spellsKnownCount[lvl];
    } else if (this.draft.classId === 'wizard') {
      combined = 6 + 2 * (lvl - 1); // spellbook grows by 2 per level
    } else if (sc.prepFormula) {
      const preview = { ...this.draft, level: lvl, proficientSkills: this.draft.selectedClassSkills || [] };
      const mods = calculateDerivedStats(preview).abilityMods;
      const mod = mods[sc.ability] ?? 0;
      const base = this.draft.classId === 'paladin' ? Math.floor(lvl / 2) : lvl;
      combined = Math.max(1, base + mod);
      if (this.draft.classId === 'cleric') {
        const sub = (SUBCLASSES[this.draft.classId] || []).find(s => s.id === this.draft.subclassId);
        if (sub && Array.isArray(sub.domainSpells)) {
          // Domain spells are always prepared on top of the prep list:
          // 2 by Level 1, all 4 by Level 3.
          combined += lvl >= 3 ? Math.min(4, sub.domainSpells.length) : 2;
        }
      }
    }
    return { cantrips, combined: combined !== null ? combined : 99 };
  }

  // True when the class has usable 2nd-level spell slots at the given
  // level — full casters at Level 3, Warlock via Pact Magic, but half
  // casters (Paladin / Ranger) not until Level 5.
  hasLevel2SlotsAt(level) {
    const charClass = CLASSES[this.draft.classId];
    if (!charClass || !charClass.spellcasting) return false;
    const slots = charClass.spellcasting.spellSlots?.[level] || {};
    if ((slots['2'] || 0) > 0) return true;
    if (this.draft.classId === 'warlock') {
      return (charClass.spellcasting.pactSlots?.[level]?.slotLevel || 1) >= 2;
    }
    return false;
  }

  // Drives step visibility: before a class is picked we keep the pill
  // visible; afterwards non-spellcasters drop the Spells step entirely.
  isSpellsStepAvailable() {
    if (!this.draft.classId) return true;
    return this.isSpellsAvailable();
  }

  // True when the chosen class/subclass unlock has already happened by
  // the starting level (e.g. a Level 3 Fighter must have an archetype).
  isSubclassRequired() {
    const charClass = CLASSES[this.draft.classId];
    if (!charClass) return false;
    const subs = SUBCLASSES[this.draft.classId] || [];
    return subs.length > 1 && charClass.subclassLevel <= this.getStartingLevel();
  }

  // Fighting Style is a real pick for Fighter (Lv 1), Paladin (Lv 2)
  // and Ranger (Lv 2) — only when the starting level has reached it.
  getFightingStyleOptions() {
    const charClass = CLASSES[this.draft.classId];
    if (!charClass) return [];
    const lvl = this.getStartingLevel();
    const eligible = (this.draft.classId === 'fighter' && lvl >= 1)
      || (this.draft.classId === 'paladin' && lvl >= 2)
      || (this.draft.classId === 'ranger' && lvl >= 2);
    if (!eligible) return [];
    return [
      { id: 'Defense', desc: '+1 bonus to AC while wearing armor. Super simple and safe — great for beginners.' },
      { id: 'Dueling', desc: '+2 damage when wielding a one-handed weapon (and no other weapon). Simple damage boost.' },
      { id: 'Great Weapon Fighting', desc: 'Reroll 1s and 2s on Greatsword / Greataxe damage dice. Loves big two-handed weapons.' },
      { id: 'Archery', desc: '+2 bonus to ranged weapon attack rolls. The classic archer pick (deep hitting).' },
      { id: 'Two-Weapon Fighting', desc: 'Add your ability modifier to the off-hand attack damage. Best for two light weapons.' }
    ];
  }

  // Every feature the Features page (Step 4) must surface at the chosen
  // starting level: racial traits + class features up to that level +
  // subclass / pact-boon features already unlocked + background feature
  // when a background is already picked (otherwise it is asked on the
  // Background step — see renderStep4Background).
  getFeaturesToAcknowledge() {
    const groups = [];
    const startingLevel = this.getStartingLevel();
    const race = RACES[this.draft.raceId];
    const charClass = CLASSES[this.draft.classId];
    if (race && Array.isArray(race.traits)) {
      groups.push({
        key: 'race',
        title: `${race.name} Traits`,
        features: race.traits.map(t => ({ id: `race-${t.name}`, name: t.name, description: t.description, badge: 'Racial' }))
      });
    }
    if (charClass) {
      for (let lvl = 1; lvl <= startingLevel; lvl++) {
        const feats = (charClass.featuresByLevel && charClass.featuresByLevel[lvl]) || [];
        if (feats.length) {
          groups.push({
            key: `class-${lvl}`,
            title: `${charClass.name} — Level ${lvl}`,
            features: feats.map(f => ({ id: `class-${lvl}-${f.name}`, name: f.name, description: f.description, badge: `Lv ${lvl}` }))
          });
        }
      }
      const sub = (SUBCLASSES[this.draft.classId] || []).find(s => s.id === this.draft.subclassId);
      if (sub) {
        const subFeats = [];
        const map = [[1, sub.featuresLevel1], [2, sub.featuresLevel2], [3, sub.featuresLevel3]];
        for (const [lvl, feats] of map) {
          if (lvl <= startingLevel && Array.isArray(feats)) {
            feats.forEach(f => subFeats.push({ id: `sub-${lvl}-${f.name}`, name: f.name, description: f.description, badge: `Lv ${lvl} ${sub.name}` }));
          }
        }
        if (subFeats.length) {
          groups.push({ key: 'subclass', title: `${sub.name} (${charClass.subclassTitle} unlocked)`, features: subFeats });
        }
      }
      if (this.draft.classId === 'warlock' && startingLevel >= 3 && this.draft.pactBoon) {
        const pact = PACT_BOONS.find(p => p.id === this.draft.pactBoon);
        if (pact && Array.isArray(pact.featuresLevel3)) {
          groups.push({
            key: 'pact',
            title: `${pact.name} (Pact Boon)`,
            features: pact.featuresLevel3.map(f => ({ id: `pact-${f.name}`, name: f.name, description: f.description, badge: 'Pact' }))
          });
        }
      }
    }
    const bg = BACKGROUNDS[this.draft.backgroundId];
    if (bg && bg.feature) {
      groups.push({
        key: 'background',
        title: `${bg.name} Background`,
        features: [{ id: `background-${bg.feature.name}`, name: bg.feature.name, description: bg.feature.description, badge: 'Background' }]
      });
    }
    return groups;
  }

  // "Roll All" — one click rolls all six stats, but STILL shows every
  // 3D-dice animation: each stat's 4d6 (drop-lowest) tumbles in sequence
  // (STR → CHA), auto-advancing after its dropped die greys out. Clicking
  // skips to the next stat. Raw rolls stay with their own stat (no
  // sorting) so what you see is exactly what each card gets; swap later
  // with the dropdowns if you want.
  rollAllAbilities() {
    if (this.rollingAbility) return;
    const order = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    const labels = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };

    if (!this.diceRoller || typeof this.diceRoller.animateAbilityRoll !== 'function') {
      const rolls = {};
      for (const key of order) {
        const dice = [0, 1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1);
        const droppedValue = Math.min(...dice);
        const droppedIdx = dice.indexOf(droppedValue);
        const total = dice.reduce((a, b) => a + b, 0) - droppedValue;
        rolls[key] = { dice, droppedIdx, droppedValue, total };
      }
      this.draft.baseAbilities = Object.fromEntries(order.map(k => [k, rolls[k].total]));
      this.draft.statMethod = 'roll';
      this.lastAbilityRoll = {
        assignment: { ...rolls },
        totalsSorted: order.map(k => rolls[k].total).slice().sort((a, b) => b - a),
        rolledAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      };
      this.render();
      return;
    }

    this.rollingAbility = true;
    let idx = 0;
    const playStep = () => {
      if (idx >= order.length) {
        this.rollingAbility = false;
        this.render();
        return;
      }
      const key = order[idx];
      // Roll this stat now — in order, one stat at a time.
      const dice = [0, 1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1);
      const droppedValue = Math.min(...dice);
      const droppedIdx = dice.indexOf(droppedValue);
      const total = dice.reduce((a, b) => a + b, 0) - droppedValue;
      const r = { dice, droppedIdx, droppedValue, total };
      // Commit this stat as its animation starts so an interrupted
      // batch still leaves earlier stats filled in.
      this.draft.baseAbilities[key] = r.total;
      this.draft.statMethod = 'roll';
      const prevAssignment = this.lastAbilityRoll?.assignment || {};
      this.lastAbilityRoll = {
        assignment: { ...prevAssignment, [key]: r },
        totalsSorted: Object.values(this.draft.baseAbilities).filter(v => v !== null && v !== undefined && v !== '').slice().sort((a, b) => b - a),
        rolledAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      };
      this.diceRoller.animateAbilityRoll(r.dice, r.total, labels[key], () => {
        idx++;
        playStep();
      }, {
        isBatchRoll: true,
        fastSequential: true,
        // A few seconds after the roll settles, move on to the next stat.
        autoAdvanceMs: 3000,
        progressLabel: `Roll All — ${labels[key]} (${idx + 1} of 6)`,
        // ✕ Close: end the animation show, but still roll every stat that
        // hasn't animated yet so the batch completes either way.
        onCloseAll: () => {
          for (let j = idx + 1; j < order.length; j++) {
            const k = order[j];
            const d = [0, 1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1);
            const dv = Math.min(...d);
            const di = d.indexOf(dv);
            const t = d.reduce((a, b) => a + b, 0) - dv;
            this.draft.baseAbilities[k] = t;
            const prev = this.lastAbilityRoll?.assignment || {};
            this.lastAbilityRoll = {
              assignment: { ...prev, [k]: { dice: d, droppedIdx: di, droppedValue: dv, total: t } },
              totalsSorted: Object.values(this.draft.baseAbilities).filter(v => v !== null && v !== undefined && v !== '').slice().sort((a, b) => b - a),
              rolledAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            };
          }
          this.draft.statMethod = 'roll';
          this.rollingAbility = false;
          this.render();
        }
      });
    };
    playStep();
  }

  // Kept for reference: the old instant fill with sorted assignment.
  _legacyRollAbilityScores() {
    const charClass = CLASSES[this.draft.classId];
    const rolls = [];
    for (let i = 0; i < 6; i++) {
      const dice = [0, 1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1);
      const droppedValue = Math.min(...dice);
      const droppedIdx = dice.indexOf(droppedValue);
      const total = dice.reduce((a, b) => a + b, 0) - droppedValue;
      rolls.push({ dice, droppedIdx, droppedValue, total });
    }
    const primaryKeys = (charClass?.primaryAbility || []).map(p => {
      const low = p.toLowerCase();
      if (low.startsWith('str')) return 'str';
      if (low.startsWith('dex')) return 'dex';
      if (low.startsWith('con')) return 'con';
      if (low.startsWith('int')) return 'int';
      if (low.startsWith('wis')) return 'wis';
      if (low.startsWith('cha')) return 'cha';
      return null;
    }).filter(Boolean);
    const priority = [];
    for (const k of primaryKeys) if (!priority.includes(k)) priority.push(k);
    if (!priority.includes('con')) priority.push('con');
    for (const k of ['str', 'dex', 'int', 'wis', 'cha']) if (!priority.includes(k)) priority.push(k);
    const sorted = [...rolls].sort((a, b) => b.total - a.total);
    const assigned = {};
    const assignment = {};
    priority.forEach((statKey, idx) => {
      assigned[statKey] = sorted[idx].total;
      assignment[statKey] = sorted[idx];
    });
    this.draft.baseAbilities = { ...assigned };
    this.draft.statMethod = 'roll';
    this.lastAbilityRoll = {
      assignment,
      totalsSorted: sorted.map(r => r.total),
      rolledAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };
  }

  // Roll ONE stat separately with 3D dice animation (4d6 drop-lowest).
  // Updates only that stat; the dropped die is struck through in the
  // overlay, in the breakdown panel, and dimmed on its 3D die.
  // opts: { force } — internal chaining (Roll Again / Next) bypasses the guard.
  rollSingleAbility(statKey, statLabel, opts = {}) {
    if (this.rollingAbility && !opts.force) return;
    const dice = [0, 1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1);
    const droppedValue = Math.min(...dice);
    const droppedIdx = dice.indexOf(droppedValue);
    const total = dice.reduce((a, b) => a + b, 0) - droppedValue;
    const rollObj = { dice, droppedIdx, droppedValue, total };

    const apply = () => {
      this.draft.baseAbilities[statKey] = total;
      this.draft.statMethod = 'roll';
      const prevAssignment = this.lastAbilityRoll?.assignment || {};
      const assignment = { ...prevAssignment, [statKey]: rollObj };
      const totalsSorted = Object.values(this.draft.baseAbilities).filter(v => v !== null && v !== undefined && v !== '').slice().sort((a, b) => b - a);
      this.lastAbilityRoll = {
        assignment,
        totalsSorted,
        rolledAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      };
    };

    if (this.diceRoller && typeof this.diceRoller.animateAbilityRoll === 'function') {
      this.rollingAbility = true;
      apply();
      const order = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
      const labels = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
      const idx = order.indexOf(statKey);
      const nextKey = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null;
      this.diceRoller.animateAbilityRoll(dice, total, statLabel, () => {
        this.rollingAbility = false;
        this.render();
      }, {
        onRollAgain: () => this.rollSingleAbility(statKey, statLabel, { force: true }),
        onNext: nextKey ? () => this.rollSingleAbility(nextKey, labels[nextKey], { force: true }) : null,
        nextLabel: nextKey ? `Next: ${labels[nextKey]} →` : ''
      });
    } else {
      apply();
      this.render();
    }
  }

  render() {
    if (!this.container) return;

    // Single-page creator (old-modal style): every section is stacked
    // on one page instead of paged step-by-step. Re-renders happen on
    // every selection, so remember the scroll position and restore it
    // afterwards — otherwise picking a race would yank you to the top.
    const prevScrollY = (typeof window !== 'undefined' && typeof window.scrollTo === 'function') ? window.scrollY : 0;

    // Classes that don't cast at the starting level drop the Spells
    // section entirely — no link, no section.
    const spellsVisible = this.isSpellsStepAvailable();

    const isDone = {
      level: !!this.draft.startingLevel,
      race: !!this.draft.raceId,
      class: !!this.draft.classId,
      features: this.validateStepComplete(4).ok,
      abilities: ['str', 'dex', 'con', 'int', 'wis', 'cha'].every(k => this.draft.baseAbilities[k] !== null && this.draft.baseAbilities[k] !== undefined && this.draft.baseAbilities[k] !== '' && !isNaN(this.draft.baseAbilities[k]) && Number(this.draft.baseAbilities[k]) > 0),
      background: !!this.draft.backgroundId,
      equipment: !!this.draft.classId && !!this.draft.backgroundId,
      spells: this.isSpellsAvailable(),
      review: !!(this.draft.name && String(this.draft.name).trim())
    };

    const sections = [
      { id: 'level', num: 1, title: 'Starting Level', subtitle: 'Choose what level your campaign starts at', done: isDone.level, content: () => this.renderStep3StartingLevel() },
      { id: 'race', num: 2, title: 'Race', subtitle: 'Choose your race & heritage', done: isDone.race, content: () => this.renderStep1Race() },
      { id: 'class', num: 3, title: 'Class', subtitle: 'Select your class & role', done: isDone.class, content: () => this.renderStep2Class() },
      { id: 'features', num: 4, title: 'Features', subtitle: 'Review your features — check each one off', done: isDone.features, content: () => this.renderStep4Features() },
      { id: 'abilities', num: 5, title: 'Abilities', subtitle: 'Determine your 6 ability scores', done: isDone.abilities, content: () => this.renderStep3Abilities() },
      { id: 'background', num: 6, title: 'Background', subtitle: 'Background & personality', done: isDone.background, content: () => this.renderStep4Background() },
      { id: 'equipment', num: 7, title: 'Equipment', subtitle: 'Starting equipment package', done: isDone.equipment, content: () => this.renderStep5Equipment() },
      ...(spellsVisible ? [{ id: 'spells', num: 8, title: 'Spells', subtitle: 'Spells & cantrips', done: isDone.spells, content: () => this.renderStep6Spells() }] : []),
      { id: 'review', num: 9, title: 'Review & Name', subtitle: 'Review & name your hero', done: isDone.review, content: () => this.renderStep7Review() }
    ];
    const doneCount = sections.filter(s => s.done).length;
    const progressPct = Math.round((doneCount / sections.length) * 100);

    this.container.innerHTML = `
      <div class="max-w-5xl mx-auto px-4 py-8">
        
        <!-- Where am I? Breadcrumb -->
        <nav aria-label="Breadcrumb" class="mb-3 text-xs font-semibold text-stone-500 flex flex-wrap items-center gap-1.5">
          <span>My Heroes</span>
          <span aria-hidden="true">›</span>
          <span class="text-amber-600 font-bold">Create Character — all on one page</span>
        </nav>

        <!-- Header -->
        <div class="mb-4 bg-stone-900 border border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xl">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <span class="text-xs uppercase tracking-widest text-amber-500 font-bold">One-page character creator</span>
              <h2 class="text-2xl font-medieval font-bold text-amber-300">Create Your Hero</h2>
              <p class="text-xs text-stone-400 mt-1">Everything is on this page — scroll through, or use the section links below to jump. Open a dropdown and pick an option, then fill in each section and hit Create at the bottom.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button id="wizard-cancel-btn" class="px-4 py-2.5 rounded-xl border border-stone-700 text-stone-400 hover:text-stone-200 hover:bg-stone-800 text-xs sm:text-sm font-bold transition flex items-center gap-1.5">
                <i data-lucide="home" class="w-4 h-4"></i> Exit to My Heroes
              </button>
              <button id="wizard-finish-btn-top" class="px-5 py-2.5 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black shadow-xl transition flex items-center gap-2">
                <i data-lucide="sparkles" class="w-4 h-4"></i> Create & Play Hero!
              </button>
            </div>
          </div>

          <!-- Overall progress -->
          <div class="mt-4">
            <div class="w-full h-2.5 rounded-full bg-stone-800 overflow-hidden" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100" aria-label="Creation progress">
              <div class="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400 transition-all duration-500" style="width: ${progressPct}%"></div>
            </div>
            <p class="mt-1.5 text-[11px] text-stone-500 text-center">${doneCount} of ${sections.length} sections done — ✓ means that section is complete.</p>
          </div>
        </div>

        <!-- Sticky section links — jump straight to any section -->
        <nav aria-label="Character creation sections" class="sticky top-16 z-20 mb-6 bg-stone-900/95 backdrop-blur border-2 border-stone-700 rounded-2xl p-2.5 shadow-xl">
          <div class="flex gap-1.5 overflow-x-auto">
            ${sections.map(s => `
              <a href="#wizard-sec-${s.id}" class="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold whitespace-nowrap transition shrink-0 ${s.done ? 'border-emerald-600/50 bg-emerald-500/15 text-emerald-700' : 'border-stone-800 bg-stone-950/60 text-stone-300 hover:border-amber-500 hover:text-amber-300'}">
                <span class="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${s.done ? 'bg-emerald-600 text-white' : 'bg-stone-800 text-stone-400'}">${s.done ? '✓' : s.num}</span>
                ${s.title}
              </a>
            `).join('')}
          </div>
        </nav>

        <!-- All sections, stacked on one page -->
        ${sections.map(s => `
          <section id="wizard-sec-${s.id}" class="scroll-mt-40 bg-stone-900/90 border border-stone-800 rounded-2xl p-4 sm:p-6 shadow-2xl backdrop-blur-sm mb-4">
            <header class="flex items-center gap-2.5 mb-3 pb-3 border-b border-stone-800">
              <span class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${s.done ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'}">${s.done ? '✓' : s.num}</span>
              <div class="min-w-0">
                <h3 class="text-lg font-medieval font-bold text-amber-300 leading-tight">${s.title}</h3>
                <p class="text-xs text-stone-400">${s.subtitle}</p>
              </div>
              ${s.done ? '<span class="ml-auto text-xs font-bold text-emerald-700 bg-emerald-500/15 border border-emerald-600/40 px-2.5 py-1 rounded-full shrink-0">✓ Done</span>' : ''}
            </header>
            ${s.content()}
          </section>
        `).join('')}

        <!-- Sticky bottom bar — Create is always reachable -->
        <div class="sticky bottom-4 z-20 mt-2 bg-stone-900/95 backdrop-blur border-2 border-stone-700 rounded-2xl p-3 shadow-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <span class="hidden sm:block text-xs font-bold text-stone-500 uppercase tracking-widest text-center">${doneCount} of ${sections.length} sections done</span>
          <span class="sm:hidden text-xs font-bold text-stone-500 uppercase tracking-widest text-center">${doneCount} of ${sections.length} sections done</span>
          <button id="wizard-finish-btn" class="wizard-nav-finish px-6 py-3.5 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-base font-black shadow-xl transition flex items-center justify-center gap-2">
            <i data-lucide="sparkles" class="w-5 h-5"></i> Create & Play Hero!
          </button>
        </div>

      </div>
    `;

    this.bindEvents();
    if (window.lucide) window.lucide.createIcons();
    // Stay where the user was after a re-render (single page = no
    // step changes to scroll for). Initial mount starts at the top.
    if (prevScrollY > 0 && typeof window.scrollTo === 'function') {
      window.scrollTo(0, prevScrollY);
    }
  }

  scrollToSection(sectionId) {
    const el = document.getElementById(sectionId);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  getStepSubtitle() {
    switch (this.currentStep) {
      case 1: return 'Choose What Level Your Campaign Starts At';
      case 2: return 'Choose Your Race & Heritage';
      case 3: return 'Select Your Class & Role';
      case 4: return 'Review Your Features — Check Each One Off';
      case 5: return 'Determine Your 6 Ability Scores';
      case 6: return 'Background & Personality';
      case 7: return 'Starting Equipment Package';
      case 8: return 'Spells & Cantrips';
      case 9: return 'Review & Name Your Hero';
      default: return '';
    }
  }

  renderCurrentStepContent() {
    switch (this.currentStep) {
      case 1: return this.renderStep3StartingLevel();
      case 2: return this.renderStep1Race();
      case 3: return this.renderStep2Class();
      case 4: return this.renderStep4Features();
      case 5: return this.renderStep3Abilities();
      case 6: return this.renderStep4Background();
      case 7: return this.renderStep5Equipment();
      case 8: return this.renderStep6Spells();
      case 9: return this.renderStep7Review();
      default: return '';
    }
  }

  // --- STEP 1: RACE ---
  renderStep1Race() {
    const selectedRace = RACES[this.draft.raceId];

    return `
      <div class="space-y-4">
        <div class="p-3.5 rounded-xl bg-amber-950/20 border border-amber-800/40 text-amber-200 text-xs">
          <strong>Beginner Tip:</strong> Your race determines physical traits, bonus ability scores, movement speed, and special powers (like seeing in the dark or breathing fire!).
        </div>

        <!-- Race Dropdown (info box under it fills in once picked) -->
        ${this.renderChoiceDropdown({
          dropdownId: 'race-dd',
          label: 'Choose Race',
          selectedText: selectedRace ? `${selectedRace.name} — ${selectedRace.speed} ft` : '',
          placeholder: 'Choose a race…',
          optionsHtml: Object.values(RACES).map(r => this.choiceOptionHtml({
            attrs: `data-race-id="${r.id}"`,
            label: r.name,
            badge: `${r.speed} ft · ${this.formatRaceBonus(r.abilityBonus)}`,
            selected: this.draft.raceId === r.id
          })).join('')
        })}

        <!-- Selected Race: overview in a dropdown (less busy); subrace pick stays visible -->
        ${selectedRace ? `
          <div class="mt-6 space-y-4">
            <details class="rounded-2xl bg-stone-950 border border-stone-800 overflow-hidden">
              <summary class="p-4 cursor-pointer list-none flex items-center justify-between gap-3">
                <span class="font-medieval font-bold text-amber-400 text-base">${selectedRace.name} Overview <span class="text-xs font-normal text-stone-400">(tap to open details)</span></span>
                <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-600 text-white shrink-0">Show details</span>
              </summary>
              <div class="px-4 pb-4 pt-1 space-y-4">
                <p class="text-xs text-stone-300 leading-relaxed">${selectedRace.description}</p>
                <div>
                  <div class="text-xs uppercase tracking-wider text-stone-500 font-bold mb-2">Racial Traits</div>
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    ${selectedRace.traits.map(t => `
                      <div class="p-2.5 rounded-lg bg-stone-900 border border-stone-800">
                        <span class="font-bold text-amber-300 text-xs">${t.name}:</span>
                        <span class="text-xs text-stone-300 ml-1">${t.description}</span>
                      </div>
                    `).join('')}
                  </div>
                </div>
                ${selectedRace.beginnerTip ? `
                  <div class="p-3 rounded-xl bg-amber-900/20 text-amber-200 text-xs">
                    <strong>Why pick ${selectedRace.name}:</strong> ${selectedRace.beginnerTip}
                  </div>
                ` : ''}
              </div>
            </details>

            <!-- Subrace selection if available (kept visible — it is a required pick) -->
            ${selectedRace.subraces ? `
              <div class="p-5 rounded-2xl bg-stone-950 border border-stone-800">
                <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-2">Select Subrace</div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  ${selectedRace.subraces.map(sub => {
                    const isSubSelected = this.draft.subraceId === sub.id;
                    return `
                      <label class="p-3.5 rounded-xl border cursor-pointer block transition ${isSubSelected ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}">
                        <div class="flex items-center gap-2">
                          <input type="radio" name="subrace-picker" value="${sub.id}" ${isSubSelected ? 'checked' : ''} class="text-amber-500">
                          <span class="font-bold text-stone-100 text-sm">${sub.name}</span>
                          <span class="text-xs text-amber-400 ml-auto">${this.formatRaceBonus(sub.abilityBonus)}</span>
                        </div>
                        <p class="text-xs text-stone-400 mt-1.5">${sub.description}</p>
                      </label>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  formatRaceBonus(bonus) {
    if (!bonus) return '';
    return Object.entries(bonus)
      .filter(([k]) => k !== 'anyChoiceCount')
      .map(([k, v]) => `+${v} ${k.toUpperCase()}`)
      .join(', ');
  }

  // --- Choice dropdowns: plain option list, info lives under the box ---
  // One reusable dropdown: a toggle button opens a list. The info box
  // under the dropdown fills with the correlating info once an option is
  // picked (race/class overviews / starting level / background sections
  // render their own). Options keep the same data-* attributes the card
  // grids used, so the click handlers in bindEvents() work unchanged.
  renderChoiceDropdown({ dropdownId, label, selectedText, placeholder, optionsHtml }) {
    return `
      <div class="choice-dd" data-dd="${dropdownId}">
        <div class="text-[11px] uppercase tracking-wider text-amber-400 font-bold mb-1.5">${label}</div>
        <button type="button" class="choice-dd-toggle w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border-2 border-stone-700 bg-stone-950 hover:border-amber-500 text-left transition" aria-expanded="false" aria-haspopup="listbox" aria-controls="${dropdownId}-panel">
          <span class="choice-dd-selected text-sm font-bold ${selectedText ? 'text-amber-300' : 'text-stone-400'}">${selectedText || placeholder}</span>
          <i data-lucide="chevron-down" class="w-4 h-4 text-amber-400 shrink-0"></i>
        </button>
        <div id="${dropdownId}-panel" class="choice-dd-panel hidden mt-1.5 p-2 rounded-lg border border-stone-700 bg-stone-950/60">
          <div class="choice-dd-list max-h-56 overflow-y-auto space-y-1 pr-1" role="listbox" aria-label="${label}">
            ${optionsHtml}
          </div>
        </div>
      </div>
    `;
  }

  choiceOptionHtml({ attrs, label, badge, selected }) {
    return `
      <button type="button" class="choice-dd-option w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md border text-left transition ${selected ? 'border-amber-500 bg-amber-500/15' : 'border-stone-800 bg-stone-900 hover:border-amber-500/60 hover:bg-amber-500/10'}" ${attrs} role="option" aria-selected="${selected ? 'true' : 'false'}">
        <span class="font-bold text-[13px] ${selected ? 'text-amber-300' : 'text-stone-200'}">${label}${selected ? ' ✓' : ''}</span>
        ${badge ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-300 shrink-0">${badge}</span>` : ''}
      </button>
    `;
  }

  // --- STEP 3: CLASS ---
  renderStep2Class() {
    const selectedClass = CLASSES[this.draft.classId];
    const startingLevel = this.getStartingLevel();
    const hasSubclasses = selectedClass && (SUBCLASSES[this.draft.classId] || []).length > 1;
    // A subclass / pact is only *chosen* in the wizard once it is
    // actually unlocked by the starting level. Until then it is
    // read-only in the overview — no future choice to make now.
    const subclassUnlockedNow = !!(hasSubclasses && selectedClass.subclassLevel <= startingLevel);
    const pactUnlockedNow = this.draft.classId === 'warlock' && startingLevel >= 3;

    return `
      <div class="space-y-4">
        <div class="p-3.5 rounded-xl bg-amber-950/20 border border-amber-800/40 text-amber-200 text-xs">
          <strong>Beginner Tip:</strong> Your class is your character’s profession and vocation. It determines your Hit Die (health pool), weapons, armor, skills, and unique combat abilities!
        </div>

        <!-- Class Dropdown (info box under it fills in once picked) -->
        ${this.renderChoiceDropdown({
          dropdownId: 'class-dd',
          label: 'Choose Class',
          selectedText: selectedClass ? `${selectedClass.name} — d${selectedClass.hitDie} HP` : '',
          placeholder: 'Choose a class…',
          optionsHtml: Object.values(CLASSES).map(c => this.choiceOptionHtml({
            attrs: `data-class-id="${c.id}"`,
            label: c.name,
            badge: `d${c.hitDie} · ${c.complexity}`,
            selected: this.draft.classId === c.id
          })).join('')
        })}

        <!-- Class overview in a dropdown (less busy); subclass/pact picks stay visible below -->
        ${selectedClass ? `
          <details class="mt-6 rounded-2xl bg-stone-950 border border-stone-800 overflow-hidden">
            <summary class="p-4 cursor-pointer list-none flex items-center justify-between gap-3">
              <span class="font-medieval font-bold text-amber-400 text-base">${selectedClass.name} Overview <span class="text-xs font-normal text-stone-400">(tap to open features & proficiencies)</span></span>
              <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-600 text-white shrink-0">Show details</span>
            </summary>
            <div class="px-4 pb-4 pt-1 space-y-4">
              <p class="text-xs text-stone-300 leading-relaxed">${selectedClass.beginnerOverview}</p>

              <!-- Features you need now: only up to your starting level -->
              <div>
                <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-2">Your features at starting Level ${startingLevel} — needed now</div>
                <div class="space-y-2.5">
                  ${Array.from({ length: startingLevel }).map((_, i) => {
                    const lvl = i + 1;
                    const feats = selectedClass.featuresByLevel[lvl] || [];
                    if (!feats.length) return '';
                    return `
                      <div>
                        <div class="text-[11px] uppercase tracking-wider text-stone-400 font-bold mb-1.5">Level ${lvl}</div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          ${feats.map(f => `
                            <div class="p-3 rounded-lg bg-stone-900 border border-stone-800">
                              <span class="font-bold text-amber-300 text-xs">${f.name}</span>
                              <p class="text-xs text-stone-300 mt-1 leading-relaxed">${f.description}</p>
                            </div>
                          `).join('')}
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>

              <!-- Proficiencies -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div class="p-2.5 rounded-lg bg-stone-900 border border-stone-800">
                  <span class="text-stone-400 block font-semibold">Armor:</span>
                  <span class="text-stone-200">${(selectedClass.armorProficiencies || ['None']).join(', ')}</span>
                </div>
                <div class="p-2.5 rounded-lg bg-stone-900 border border-stone-800">
                  <span class="text-stone-400 block font-semibold">Weapons:</span>
                  <span class="text-stone-200">${selectedClass.weaponProficiencies.join(', ')}</span>
                </div>
                <div class="p-2.5 rounded-lg bg-stone-900 border border-stone-800">
                  <span class="text-stone-400 block font-semibold">Saving Throws:</span>
                  <span class="text-stone-200 uppercase">${selectedClass.savingThrows.join(', ')}</span>
                </div>
              </div>

              <!-- Future levels kept here for planning only -->
              <div class="pt-3 border-t border-stone-800">
                <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-2">Future Levels — for planning only</div>
                ${startingLevel < 3 ? `
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    ${[2, 3].filter(lvl => lvl > startingLevel).map(lvl => (
                      (selectedClass.featuresByLevel[lvl] || []).length ? `
                        <div class="p-3 rounded-lg bg-stone-900 border border-stone-800">
                          <div class="text-[11px] uppercase tracking-wider text-stone-400 font-bold mb-1.5">Level ${lvl}</div>
                          ${(selectedClass.featuresByLevel[lvl] || []).map(f => `
                            <div class="mb-2 last:mb-0">
                              <span class="font-bold text-amber-300 text-xs">${f.name}</span>
                              <p class="text-xs text-stone-400 mt-0.5 leading-relaxed">${f.description}</p>
                            </div>
                          `).join('')}
                        </div>
                      ` : ''
                    )).join('')}
                  </div>
                  ${(() => {
                    const sub = (SUBCLASSES[this.draft.classId] || []).find(s => s.id === this.draft.subclassId);
                    if (!sub) return hasSubclasses ? `<p class="text-[11px] text-stone-400 mt-2">Your ${selectedClass.subclassTitle} unlocks at Level ${selectedClass.subclassLevel} — you will choose it when you reach that level. Nothing to pick now.</p>` : '';
                    const futureSubFeatures = [];
                    if (sub.featuresLevel2 && startingLevel < 2) futureSubFeatures.push(...sub.featuresLevel2.map(f => ({ ...f, lvl: 2 })));
                    if (sub.featuresLevel3 && startingLevel < 3) futureSubFeatures.push(...sub.featuresLevel3.map(f => ({ ...f, lvl: 3 })));
                    if (!futureSubFeatures.length) return '';
                    return `
                      <div class="p-3 rounded-lg bg-stone-900 border border-stone-800 mt-2.5">
                        <div class="text-[11px] uppercase tracking-wider text-stone-400 font-bold mb-1.5">${sub.name} — Future</div>
                        ${futureSubFeatures.map(f => `
                          <div class="mb-2 last:mb-0">
                            <span class="font-bold text-amber-300 text-xs">Lv ${f.lvl} — ${f.name}</span>
                            <p class="text-xs text-stone-400 mt-0.5 leading-relaxed">${f.description}</p>
                          </div>
                        `).join('')}
                      </div>
                    `;
                  })()}
                ` : `
                  <p class="text-xs text-stone-400">No future levels left in this beginner range — you already have everything at Level 3.</p>
                `}
              </div>

            </div>
          </details>

          <!-- Subclass: choose now only when unlocked; until then it is
               read-only planning info — chosen in Level Up! at unlock. -->
          <div class="mt-4 space-y-4">
            ${subclassUnlockedNow ? `
              <div class="p-5 rounded-2xl bg-stone-950 border border-stone-800">
                <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-2">
                  Choose ${selectedClass.subclassTitle} (Unlocked at Level ${selectedClass.subclassLevel} — pick now!)
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  ${(SUBCLASSES[this.draft.classId] || []).map(sub => {
                    const isSubSelected = this.draft.subclassId === sub.id;
                    const subFeatures = sub.featuresLevel1 || sub.featuresLevel2 || sub.featuresLevel3 || [];
                    const subFeatureNames = subFeatures.map(f => f.name).join(', ');
                    return `
                      <label class="p-3.5 rounded-xl border cursor-pointer block transition ${isSubSelected ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}">
                        <div class="flex items-center gap-2">
                          <input type="radio" name="class-subclass-picker" value="${sub.id}" ${isSubSelected ? 'checked' : ''} class="text-amber-500">
                          <span class="font-bold text-stone-100 text-sm">${sub.name}</span>
                        </div>
                        <p class="text-xs text-amber-300/90 mt-1">${sub.tagline}</p>
                        <p class="text-xs text-stone-400 mt-1.5">${sub.description}</p>
                        ${subFeatureNames ? `<p class="text-[11px] text-stone-300 mt-1.5"><strong class="text-amber-300">Gains:</strong> ${subFeatureNames}</p>` : ''}
                        ${sub.patronSpells ? `<p class="text-[11px] text-stone-400 mt-1">Patron spells: ${sub.patronSpells.join(', ')}</p>` : ''}
                        ${sub.beginnerTip ? `<div class="mt-2 text-[11px] text-amber-200/90 bg-amber-900/20 px-2.5 py-1 rounded">${sub.beginnerTip}</div>` : ''}
                      </label>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : hasSubclasses ? `
              <div class="p-5 rounded-2xl bg-stone-950 border border-stone-800 space-y-3">
                <div class="text-xs uppercase tracking-wider text-amber-400 font-bold">
                  Future: ${selectedClass.subclassTitle} (unlocks at Level ${selectedClass.subclassLevel})
                </div>
                <p class="text-xs text-stone-400">Nothing to choose yet — you will pick this in the Level Up! popup when you reach Level ${selectedClass.subclassLevel}. For planning only:</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  ${(SUBCLASSES[this.draft.classId] || []).map(sub => {
                    const subFeatures = sub.featuresLevel1 || sub.featuresLevel2 || sub.featuresLevel3 || [];
                    const subFeatureNames = subFeatures.map(f => f.name).join(', ');
                    return `
                      <div class="p-3.5 rounded-xl border border-stone-800 bg-stone-900">
                        <div class="flex items-center gap-2">
                          <span class="font-bold text-stone-100 text-sm">${sub.name}</span>
                          <span class="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-400 ml-auto">Locked</span>
                        </div>
                        <p class="text-xs text-amber-300/90 mt-1">${sub.tagline}</p>
                        <p class="text-xs text-stone-400 mt-1.5">${sub.description}</p>
                        ${subFeatureNames ? `<p class="text-[11px] text-stone-300 mt-1.5"><strong class="text-amber-300">Gains:</strong> ${subFeatureNames}</p>` : ''}
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : ''}

            <!-- Pact Boon: choose now only when unlocked (Warlock L3) -->
            ${this.draft.classId === 'warlock' && pactUnlockedNow ? `
              <div class="p-5 rounded-2xl bg-stone-950 border border-stone-800">
                <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-2">
                  Choose Pact Boon (unlocked at Level 3 — pick now!)
                </div>
                <div class="grid grid-cols-1 gap-3">
                  ${PACT_BOONS.map(pact => {
                    const isSelected = this.draft.pactBoon === pact.id;
                    const pactFeatures = pact.featuresLevel3 || [];
                    return `
                      <label class="p-3.5 rounded-xl border cursor-pointer block transition ${isSelected ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}">
                        <div class="flex items-center gap-2">
                          <input type="radio" name="class-pactboon-picker" value="${pact.id}" ${isSelected ? 'checked' : ''} class="text-amber-500">
                          <span class="font-bold text-stone-100 text-sm">${pact.name}</span>
                        </div>
                        <p class="text-xs text-amber-300/90 mt-1">${pact.tagline}</p>
                        <p class="text-xs text-stone-400 mt-1.5">${pact.description}</p>
                        ${pactFeatures.map(f => `<p class="text-[11px] text-stone-300 mt-1.5"><strong class="text-amber-300">${f.name}:</strong> ${f.description}</p>`).join('')}
                        ${pact.beginnerTip ? `<div class="mt-2 text-[11px] text-amber-200/90 bg-amber-900/20 px-2.5 py-1 rounded">${pact.beginnerTip}</div>` : ''}
                      </label>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : this.draft.classId === 'warlock' ? `
              <div class="p-5 rounded-2xl bg-stone-950 border border-stone-800 space-y-3">
                <div class="text-xs uppercase tracking-wider text-amber-400 font-bold">Future: Pact Boon (unlocks at Level 3)</div>
                <p class="text-xs text-stone-400">Nothing to choose yet — you will pick this in the Level Up! popup when you reach Level 3. For planning only:</p>
                <div class="grid grid-cols-1 gap-3">
                  ${PACT_BOONS.map(pact => {
                    const pactFeatures = pact.featuresLevel3 || [];
                    return `
                      <div class="p-3.5 rounded-xl border border-stone-800 bg-stone-900">
                        <span class="font-bold text-stone-100 text-sm">${pact.name}</span>
                        <p class="text-xs text-amber-300/90 mt-1">${pact.tagline}</p>
                        <p class="text-xs text-stone-400 mt-1.5">${pact.description}</p>
                        ${pactFeatures.map(f => `<p class="text-[11px] text-stone-300 mt-1.5"><strong class="text-amber-300">${f.name}:</strong> ${f.description}</p>`).join('')}
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : ''}

            <div class="p-3 rounded-xl bg-stone-900 border border-stone-800 text-[11px] text-stone-400">
              Starting at Level ${startingLevel}: the Overview above leads with only the features you need now, and keeps later levels tucked inside for planning if you want them. Your Features page will ask only for your starting-level features.
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  // --- STEP 1: STARTING LEVEL (asked first) ---
  renderStep3StartingLevel() {
    const charClass = CLASSES[this.draft.classId];
    const xpByLevel = { 1: 0, 2: 900, 3: 2700 };
    const levelCards = [
      { lvl: 1, title: 'Level 1 — Brand-New Hero', blurb: 'The classic start. Just your Level 1 class features, 1 Hit Die, and a fresh world to explore.', tag: 'Best for first-ever game' },
      { lvl: 2, title: 'Level 2 — Seasoned Hero', blurb: 'A little stronger and with more tricks — unlocks Level 2 class features (e.g. Fighter Action Surge, Druid Wild Shape).', tag: 'Most campaigns start here' },
      { lvl: 3, title: 'Level 3 — Heroic Veteran', blurb: 'Your full beginner kit: Level 3 features, most subclasses, Warlock Pact Boons, and 2nd-level spells & slots.', tag: 'Most powerful start' }
    ];

    // Slot / feature text for the starting-level info box lives in
    // renderStep3StartingLevel() via levelCards — reused by the info box
    // under the dropdown once a level is picked.

    return `
      <div class="space-y-4">
        <div class="p-3.5 rounded-xl bg-amber-950/20 border border-amber-800/40 text-amber-200 text-xs">
          <strong>Beginner Tip:</strong> Ask your DM what level your campaign starts at — most groups begin at <strong>Level 1</strong>, but slower-starting campaigns often start at <strong>2 or 3</strong>. We ask first so every later page can show <strong>only what you need at this level</strong> — future features stay tucked in the Class overview for planning, and the Features page will collect just what you have now.
        </div>

        <!-- Starting Level Dropdown (info box under it fills in once picked) -->
        ${this.renderChoiceDropdown({
          dropdownId: 'level-dd',
          label: 'Choose Starting Level',
          selectedText: this.draft.startingLevel ? levelCards.find(c => c.lvl === this.draft.startingLevel)?.title || '' : '',
          placeholder: 'Choose a starting level…',
          optionsHtml: levelCards.map(card => this.choiceOptionHtml({
            attrs: `data-starting-level="${card.lvl}"`,
            label: card.title,
            badge: `${xpByLevel[card.lvl]} XP`,
            selected: this.draft.startingLevel === card.lvl
          })).join('')
        })}

        ${this.draft.startingLevel ? `
          <div class="p-4 rounded-2xl bg-stone-950 border border-stone-800">
            <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-2">Starting at Level ${this.draft.startingLevel} — what this means for you</div>
            ${charClass ? `
              <div class="flex flex-wrap gap-1.5">
                ${Array.from({ length: this.draft.startingLevel }).flatMap((_, i) => (charClass.featuresByLevel[i + 1] || []).map(f => `<span class="px-2.5 py-1 rounded-lg bg-stone-900 border border-stone-800 text-stone-200 text-xs"><strong class="text-amber-300">Lv ${i + 1}:</strong> ${f.name}</span>`)).join('')}
              </div>
              ${charClass.subclassLevel <= this.draft.startingLevel ? `
                <p class="text-[11px] text-amber-200 mt-3">Since your ${charClass.subclassTitle} unlocks at Level ${charClass.subclassLevel}, you'll need to pick it in the <strong>Class section above</strong> — the Features section will remind you if it's still missing so it isn't missed.</p>
              ` : `
                <p class="text-[11px] text-stone-400 mt-3">Your ${charClass.subclassTitle} unlocks at Level ${charClass.subclassLevel} — you will pick it in the Level Up! popup when you reach that level. Nothing to choose yet.</p>
              `}
            ` : `
              <p class="text-xs text-stone-300 leading-relaxed">You will start with <strong>${this.draft.startingLevel} Hit Dice</strong> and every class feature from <strong>Levels 1–${this.draft.startingLevel}</strong> — nothing beyond that is needed yet.</p>
              <p class="text-[11px] text-stone-400 mt-2">Next: pick your Race, then your Class. The Class overview will show only these starting-level features by default, with later levels kept inside for planning. The <strong>Features</strong> page then lists just what you have with a checkbox each.</p>
            `}
          </div>
        ` : `
          <div class="p-3 rounded-xl bg-stone-950 border border-stone-800 text-xs text-stone-400">Open the dropdown above and pick a level. You must pick one before continuing — it sets what the whole wizard shows you afterwards.</div>
        `}
      </div>
    `;
  }

  // --- STEP 4: FEATURES (its own page so no feature is missed) ---
  renderStep4Features() {
    const charClass = CLASSES[this.draft.classId];
    const startingLevel = this.getStartingLevel();
    const groups = this.getFeaturesToAcknowledge();
    const totalFeatures = groups.reduce((a, g) => a + g.features.length, 0);
    const acked = Array.isArray(this.draft.acknowledgedFeatures) ? this.draft.acknowledgedFeatures : [];
    const ackCount = groups.flatMap(g => g.features.map(f => f.id)).filter(id => acked.includes(id)).length;

    if (!charClass) {
      return `
        <div class="py-12 text-center space-y-4">
          <div class="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
            <i data-lucide="shield" class="w-8 h-8"></i>
          </div>
          <h3 class="text-xl font-medieval font-bold text-stone-200">Pick a class first</h3>
          <p class="max-w-md mx-auto text-xs text-stone-400 leading-relaxed">This page is about <strong>your class features</strong> — including skills and fighting style. Choose a class in the <strong>Class section above</strong> first.</p>
        </div>
      `;
    }

    // Class skill proficiencies — Bard's "Any 3" shows every skill.
    const skillChoices = charClass.skillChoices || { count: 0, options: [] };
    const isBardFreePick = (skillChoices.options || []).includes('Any 3 skills of your choice');
    const skillOptions = isBardFreePick ? SKILL_LIST.map(s => s.name) : (skillChoices.options || []);
    const skillNeed = skillChoices.count || 0;

    const styleOptions = this.getFightingStyleOptions();
    const needsSubclass = this.isSubclassRequired() && !this.draft.subclassId;
    const needsPact = this.draft.classId === 'warlock' && startingLevel >= 3 && !this.draft.pactBoon;

    return `
      <div class="space-y-4">
        <div class="p-3.5 rounded-xl bg-amber-950/20 border border-amber-800/40 text-amber-200 text-xs">
          <strong>Beginner Tip:</strong> This is your <strong>own page just for features</strong> so nothing is missed. Pick your class skills (and fighting style, if your class gets one), then tick <strong>“I understand this”</strong> on <em>every</em> feature card below. Continue unlocks once everything is checked — you can always un-tick to re-read.
        </div>

        <!-- Missing subclass / pact warnings -->
        ${needsSubclass ? `
          <div class="p-4 rounded-xl bg-red-950/40 border border-red-600/60 text-red-200 text-xs">
            <strong>Your ${charClass.subclassTitle} is still missing!</strong> At starting Level ${startingLevel} your ${charClass.name} already has a subclass, so you must choose it in the <strong>Class section above</strong> — the Features section can't be completed until you do. Jump there with the section links.
          </div>
        ` : ''}
        ${needsPact ? `
          <div class="p-4 rounded-xl bg-red-950/40 border border-red-600/60 text-red-200 text-xs">
            <strong>Your Pact Boon is still missing!</strong> Starting at Level 3, every Warlock must choose a Pact Boon in the <strong>Class section above</strong> before creating your hero.
          </div>
        ` : ''}

        <!-- 4A: Class skill proficiencies -->
        <div class="p-5 rounded-2xl bg-stone-950 border border-stone-800 space-y-3">
          <div class="flex items-center justify-between border-b border-stone-800 pb-3">
            <h4 class="font-bold text-stone-100 text-sm">Class Skills — pick ${skillNeed}</h4>
            <span class="text-xs px-2.5 py-1 rounded-full ${this.draft.selectedClassSkills.length === skillNeed ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-600/40' : 'bg-stone-800 text-amber-300 border border-stone-700'} font-bold">
              ${this.draft.selectedClassSkills.length} / ${skillNeed} chosen
            </span>
          </div>
          <p class="text-xs text-stone-400">Your ${charClass.name} grants <strong>${skillNeed} class skill proficiency${skillNeed === 1 ? '' : 'ies'}</strong> on top of your background's 2. Pick exactly ${skillNeed} — these roll with your proficiency bonus on the sheet.</p>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            ${skillOptions.map(skill => {
              const checked = this.draft.selectedClassSkills.includes(skill);
              return `
                <label class="p-2.5 rounded-lg border cursor-pointer flex items-center gap-2 transition ${checked ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}">
                  <input type="checkbox" class="class-skill-checkbox text-amber-500" value="${skill}" ${checked ? 'checked' : ''}>
                  <span class="text-xs text-stone-200 font-medium">${skill}</span>
                </label>
              `;
            }).join('')}
          </div>
        </div>

        <!-- 4B: Fighting style (Fighter / Paladin / Ranger only) -->
        ${styleOptions.length ? `
          <div class="p-5 rounded-2xl bg-stone-950 border border-stone-800 space-y-3">
            <div class="border-b border-stone-800 pb-3">
              <h4 class="font-bold text-stone-100 text-sm">Fighting Style — pick 1</h4>
              <p class="text-xs text-stone-400 mt-1">Your ${charClass.name} Fighting Style feature is a real choice, not a passive — pick one now so it isn't missed.</p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${styleOptions.map(opt => {
                const checked = this.draft.fightingStyle === opt.id;
                return `
                  <label class="p-3 rounded-xl border cursor-pointer block transition ${checked ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}">
                    <div class="flex items-center gap-2">
                      <input type="radio" name="fighting-style-picker" value="${opt.id}" ${checked ? 'checked' : ''} class="text-amber-500">
                      <span class="font-bold text-stone-100 text-sm">${opt.id}</span>
                    </div>
                    <p class="text-xs text-stone-400 mt-1.5">${opt.desc}</p>
                  </label>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        <!-- 4C: Feature acknowledgement checklist -->
        <div class="p-5 rounded-2xl bg-stone-950 border border-stone-800 space-y-4">
          <div class="border-b border-stone-800 pb-3">
            <div class="flex items-center justify-between">
              <h4 class="font-bold text-stone-100 text-sm">Features — tick each one to confirm you understand it</h4>
              <span id="features-ack-count" class="text-xs px-2.5 py-1 rounded-full ${ackCount === totalFeatures && totalFeatures > 0 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-600/40' : 'bg-stone-800 text-amber-300 border border-stone-700'} font-bold">
                ${ackCount} / ${totalFeatures} understood
              </span>
            </div>
            <div class="h-2 rounded-full bg-stone-800 mt-3 overflow-hidden">
              <div id="features-ack-bar" class="h-full rounded-full transition-all" style="width: ${totalFeatures ? Math.round((ackCount / totalFeatures) * 100) : 0}%; background: ${ackCount === totalFeatures && totalFeatures > 0 ? '#22c55e' : '#f59e0b'}"></div>
            </div>
            <p class="text-xs text-stone-400 mt-2">Starting at <strong>Level ${startingLevel}</strong> as a <strong>${charClass.name}</strong>${(SUBCLASSES[this.draft.classId] || []).find(s => s.id === this.draft.subclassId) ? ` (${(SUBCLASSES[this.draft.classId] || []).find(s => s.id === this.draft.subclassId).name})` : ''} — ${totalFeatures} features to confirm. Continue stays locked until all are ticked.</p>
          </div>

          ${groups.map(group => `
            <div>
              <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-2">${group.title}</div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                ${group.features.map(feat => {
                  const checked = acked.includes(feat.id);
                  return `
                    <div class="p-3 rounded-xl border transition ${checked ? 'bg-emerald-950/20 border-emerald-700/50' : 'bg-stone-900 border-stone-800'}">
                      <div class="flex items-start justify-between gap-2 mb-1">
                        <span class="font-bold text-amber-300 text-xs">${feat.name}</span>
                        <span class="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-300 shrink-0">${feat.badge}</span>
                      </div>
                      <p class="text-xs text-stone-300 leading-relaxed mb-2.5">${feat.description}</p>
                      <label class="flex items-center gap-2 text-xs font-semibold cursor-pointer ${checked ? 'text-emerald-300' : 'text-stone-400'}">
                        <input type="checkbox" class="feature-ack-checkbox text-emerald-500" data-feature-id="${feat.id}" ${checked ? 'checked' : ''}>
                        ${checked ? '✓ I understand this feature' : 'I understand this feature'}
                      </label>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}

          ${!this.draft.backgroundId ? `
            <div class="p-3 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-400">
              <strong>Background feature:</strong> you haven't picked a background yet (that's in the <strong>Background section below</strong>), so its feature isn't listed here — you'll see and confirm it there so it can't be missed either.
            </div>
          ` : ''}

          ${totalFeatures === 0 ? `
            <div class="p-3 rounded-xl bg-amber-900/20 text-amber-200 text-xs">No features to confirm yet — pick a race and class first.</div>
          ` : ''}

          ${totalFeatures > 0 ? `
            <div class="pt-3 border-t border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p class="text-[11px] text-stone-400">Read everything above, then use this shortcut — or tick each card one by one.</p>
              <button id="features-understand-all-btn" type="button" ${ackCount === totalFeatures ? 'disabled style="opacity:0.6;cursor:default"' : ''} class="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs transition shrink-0 shadow">
                ${ackCount === totalFeatures ? 'All understood' : 'Understand all'}
              </button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // --- STEP 5: ABILITY SCORES ---
  renderStep3Abilities() {
    const charClass = CLASSES[this.draft.classId];
    if (!charClass) {
      return `
        <div class="py-12 text-center space-y-4">
          <div class="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
            <i data-lucide="shield" class="w-8 h-8"></i>
          </div>
          <h3 class="text-xl font-medieval font-bold text-stone-200">Pick a class first</h3>
          <p class="max-w-md mx-auto text-xs text-stone-400 leading-relaxed">Ability scores use your class (primary abilities and Auto-Assign recommendations). Choose a class in the <strong>Class section above</strong> first.</p>
        </div>
      `;
    }
    const statNames = [
      { key: 'str', label: 'Strength', desc: 'Melee attacks, carrying, athletics' },
      { key: 'dex', label: 'Dexterity', desc: 'Ranged attacks, armor class, initiative, stealth' },
      { key: 'con', label: 'Constitution', desc: 'Hit points, concentration on spells' },
      { key: 'int', label: 'Intelligence', desc: 'Arcana, history, wizard spellcasting' },
      { key: 'wis', label: 'Wisdom', desc: 'Perception, insight, cleric/druid spellcasting' },
      { key: 'cha', label: 'Charisma', desc: 'Persuasion, deception, bard/warlock/sorcerer/paladin spells' }
    ];

    const allScoreVals = Array.from({ length: 30 }, (_, i) => i + 1); // 1–30 (book)

    return `
      <div class="space-y-4">
        
        <!-- Quick Preset & Method Bar -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-stone-950 border border-stone-800">
          <div>
            <h4 class="font-bold text-stone-100 text-sm">Ability Score Generation</h4>
            <p class="text-sm text-stone-300 leading-relaxed">Scores start blank — tap <strong>Roll All</strong> to roll all six in a row (each stat's 4d6 tumbles in sequence, moving straight to the next as soon as one finishes), or tap <strong>Roll</strong> on one stat, or use Auto-Assign for the Standard Array.</p>
          </div>
          <div class="flex flex-wrap gap-2 self-start sm:self-auto">
            <button id="roll-all-stats-btn" type="button" class="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-bold text-xs transition flex items-center gap-1.5 shadow" ${this.rollingAbility ? 'disabled style="opacity:0.55"' : ''}>
              Roll All
            </button>
            <button id="preset-recommended-stats-btn" class="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold text-xs transition flex items-center gap-1.5 shadow border border-stone-700">
              <i data-lucide="zap" class="w-4 h-4"></i> Auto-Assign for ${charClass.name}
            </button>
          </div>
        </div>

        <!-- Rules: collapsible dropdown (tap to open) -->
        <details class="rounded-xl bg-white/70 border border-amber-800/40 overflow-hidden">
          <summary class="p-4 cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-bold text-saddle-900">
            <span>Rules: How to roll ability scores <span class="font-medium text-saddle-700">(tap to open)</span></span>
            <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-600 text-white shrink-0">Show rules</span>
          </summary>
          <div class="px-4 pb-4 pt-1 space-y-3 text-sm leading-relaxed text-saddle-900">
            <p><strong>Roll each score on its own: 4d6, drop the lowest.</strong> Use <strong>Roll All</strong> for all six in a row, tap <strong>Roll</strong> on a single stat, or roll real dice:</p>
            <ol class="list-decimal pl-5 space-y-1">
              <li>Roll <strong>four six-sided dice (4d6)</strong> for one ability score.</li>
              <li>Watch the 3D dice finish — after every number is seen, a beat later the <strong>lowest die greys out</strong> and gets crossed out.</li>
              <li>Add the other three together — that total is the score. Example: <strong>[6, 4, 6, 1]</strong> → the 1 greys out → <strong>6 + 4 + 6 = 16</strong>.</li>
              <li>Tap <strong>Roll All</strong> to roll all six in order (STR → CHA) — as soon as one finishes it moves straight to the next. Or tap <strong>Roll</strong> on each stat card until all six are filled, or shuffle any score with its drop-down.</li>
            </ol>
            <div>
              <p class="font-bold">Modifier chart — your score becomes your bonus:</p>
              <p class="mt-1">Formula: <strong>(Score − 10) ÷ 2, rounded down</strong> <span class="text-saddle-700">(10 = +0, average).</span></p>
              <div class="grid grid-cols-3 sm:grid-cols-4 gap-1.5 mt-2 text-center text-sm">
                ${[['1','−5'],['2–3','−4'],['4–5','−3'],['6–7','−2'],['8–9','−1'],['10–11','+0'],['12–13','+1'],['14–15','+2'],['16–17','+3'],['18–19','+4'],['20–21','+5'],['22–23','+6'],['24–25','+7'],['26–27','+8'],['28–29','+9'],['30','+10']].map(([range, mod]) => `
                  <div class="px-2 py-1.5 rounded-lg bg-white border border-amber-800/30">
                    <div class="font-bold">${range}</div>
                    <div class="font-black text-amber-700">${mod}</div>
                  </div>
                `).join('')}
              </div>
              <p class="mt-2 text-saddle-700">Racial bonuses (like <strong>+2</strong> from your race) are added <em>after</em> rolling, so a rolled 16 can become an 18.</p>
            </div>
          </div>
        </details>

        <!-- Ability Score Cards Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          ${statNames.map(s => {
            const raw = this.draft.baseAbilities[s.key];
            const isBlank = raw === null || raw === undefined || raw === '';
            const val = isBlank ? null : raw;
            const mod = isBlank ? null : getAbilityModifier(val);
            const isPrimary = charClass.primaryAbility.some(p => p.toLowerCase().startsWith(s.key));

            return `
              <div class="p-4 rounded-xl bg-stone-950 border border-stone-800 flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between mb-1">
                    <span class="font-bold text-stone-200 text-base flex items-center gap-1.5">
                      ${s.label}
                      ${isPrimary ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/40">Primary</span>' : ''}
                    </span>
                    <span class="text-2xl font-medieval font-black ${isBlank ? 'text-stone-500' : 'text-amber-400'}">${isBlank ? '—' : formatModifier(mod)}</span>
                  </div>
                  <p class="text-sm leading-relaxed text-stone-300 mb-3">${s.desc}</p>
                </div>

                <div class="flex items-center justify-between gap-2 pt-2 border-t border-stone-800">
                  <label class="text-sm font-semibold text-stone-300">Score:</label>
                  <div class="flex items-center gap-1.5">
                    <select class="ability-score-select bg-stone-900 border border-stone-700 text-stone-100 rounded-lg px-2.5 py-1 text-sm font-bold focus:border-amber-500" data-stat="${s.key}">
                      <option value="" ${isBlank ? 'selected' : ''} disabled>— blank —</option>
                      ${allScoreVals.map(score => `
                        <option value="${score}" ${val === score ? 'selected' : ''}>${score} (${formatModifier(getAbilityModifier(score))})</option>
                      `).join('')}
                    </select>
                    <button type="button" class="roll-stat-btn px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold transition shrink-0" data-stat="${s.key}" data-name="${s.label}" aria-label="Roll ${s.label} ability score">Roll</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>

      </div>
    `;
  }

  // --- STEP 4: BACKGROUND & PERSONALITY ---
  renderStep4Background() {
    const selectedBg = BACKGROUNDS[this.draft.backgroundId];
    const alignments = [
      'Lawful Good', 'Neutral Good', 'Chaotic Good',
      'Lawful Neutral', 'True Neutral', 'Chaotic Neutral',
      'Lawful Evil', 'Neutral Evil', 'Chaotic Evil'
    ];

    return `
      <div class="space-y-4">
        <div class="p-3.5 rounded-xl bg-amber-950/20 border border-amber-800/40 text-amber-200 text-xs">
          <strong>Beginner Tip:</strong> Your background describes what your character did before becoming an adventurer. It provides 2 bonus skill proficiencies, starting equipment, and roleplaying hooks!
        </div>

        <!-- Background Dropdown (info box under it fills in once picked) -->
        ${this.renderChoiceDropdown({
          dropdownId: 'bg-dd',
          label: 'Choose Background',
          selectedText: selectedBg ? selectedBg.name : '',
          placeholder: 'Choose a background…',
          optionsHtml: Object.values(BACKGROUNDS).map(bg => this.choiceOptionHtml({
            attrs: `data-bg-id="${bg.id}"`,
            label: bg.name,
            badge: bg.skillProficiencies.join(', '),
            selected: this.draft.backgroundId === bg.id
          })).join('')
        })}

        ${selectedBg ? `
          <details class="rounded-2xl bg-stone-950 border border-stone-800 overflow-hidden">
            <summary class="p-4 cursor-pointer list-none flex items-center justify-between gap-3">
              <span class="font-medieval font-bold text-amber-400 text-base">${selectedBg.name} — Full Explanation <span class="text-xs font-normal font-sans text-stone-400">(tap to expand)</span></span>
              <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-600 text-white shrink-0">Expand</span>
            </summary>
            <div class="px-4 pb-4 pt-1 space-y-4">
              <p class="text-xs text-stone-300 leading-relaxed">${selectedBg.tagline}</p>
              ${selectedBg.feature ? `
                <div class="p-3.5 rounded-xl bg-stone-900 border border-amber-700/40">
                  <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-1.5">Background Feature — ${selectedBg.feature.name}</div>
                  <p class="text-xs text-stone-200 leading-relaxed">${selectedBg.feature.description}</p>
                </div>
              ` : ''}
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div class="p-2.5 rounded-lg bg-stone-900 border border-stone-800">
                  <span class="text-stone-400 block font-semibold">Skill Proficiencies:</span>
                  <span class="text-stone-200">${selectedBg.skillProficiencies.join(', ')}</span>
                </div>
                <div class="p-2.5 rounded-lg bg-stone-900 border border-stone-800">
                  <span class="text-stone-400 block font-semibold">Languages:</span>
                  <span class="text-stone-200">${selectedBg.languagesCount > 0 ? selectedBg.languagesCount + ' language' + (selectedBg.languagesCount === 1 ? '' : 's') + ' of your choice' : 'No bonus languages'}</span>
                </div>
                <div class="p-2.5 rounded-lg bg-stone-900 border border-stone-800">
                  <span class="text-stone-400 block font-semibold">Tool Proficiencies:</span>
                  <span class="text-stone-200">${(selectedBg.toolProficiencies || []).length ? selectedBg.toolProficiencies.join(', ') : 'None'}</span>
                </div>
              </div>
              <div>
                <div class="text-xs uppercase tracking-wider text-stone-500 font-bold mb-2">Starting Equipment</div>
                <div class="flex flex-wrap gap-1.5">
                  ${(selectedBg.startingEquipment || []).map(item => `<span class="px-2.5 py-1 rounded-lg bg-stone-900 border border-stone-800 text-stone-300 text-xs">${item}</span>`).join('')}
                </div>
              </div>
              <p class="text-[11px] text-stone-400">Personality examples for this background are ready in the Randomize buttons below — tap one to borrow a trait, ideal, bond, or flaw, or write your own.</p>
            </div>
          </details>
        ` : `
          <div class="p-3 rounded-xl bg-stone-950 border border-stone-800 text-xs text-stone-400">Pick a background above to <strong>expand</strong> its full explanation here (feature, proficiencies, languages, tools & starting gear).</div>
        `}

        <!-- Alignment & Personality Inputs -->
        <div class="p-5 rounded-2xl bg-stone-950 border border-stone-800 space-y-4">
          <div class="flex items-center justify-between border-b border-stone-800 pb-3">
            <h4 class="font-bold text-stone-100 text-sm">Roleplaying & Personality Hooks</h4>
            <div class="flex items-center gap-2">
              <label class="text-xs text-stone-400 font-medium">Alignment:</label>
              <select id="wizard-alignment-select" class="bg-stone-900 border border-stone-700 text-stone-200 rounded-lg px-2.5 py-1 text-xs">
                ${alignments.map(al => `
                  <option value="${al}" ${this.draft.alignment === al ? 'selected' : ''}>${al}</option>
                `).join('')}
              </select>
            </div>
          </div>

          <!-- Personality Trait -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-semibold text-stone-300">Personality Trait:</label>
              <button type="button" class="randomize-field-btn text-[11px] text-amber-400 hover:underline" data-field="trait">Randomize</button>
            </div>
            <textarea id="wizard-trait-input" class="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 focus:border-amber-500 resize-none" rows="2">${this.draft.personalityTraits}</textarea>
          </div>

          <!-- Ideals -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-semibold text-stone-300">Ideals (What drives you?):</label>
              <button type="button" class="randomize-field-btn text-[11px] text-amber-400 hover:underline" data-field="ideal">Randomize</button>
            </div>
            <textarea id="wizard-ideal-input" class="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 focus:border-amber-500 resize-none" rows="2">${this.draft.ideals}</textarea>
          </div>

          <!-- Bonds -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-semibold text-stone-300">Bonds (Who or what do you protect?):</label>
              <button type="button" class="randomize-field-btn text-[11px] text-amber-400 hover:underline" data-field="bond">Randomize</button>
            </div>
            <textarea id="wizard-bond-input" class="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 focus:border-amber-500 resize-none" rows="2">${this.draft.bonds}</textarea>
          </div>

          <!-- Flaws -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-semibold text-stone-300">Flaws (What gets you into trouble?):</label>
              <button type="button" class="randomize-field-btn text-[11px] text-amber-400 hover:underline" data-field="flaw">Randomize</button>
            </div>
            <textarea id="wizard-flaw-input" class="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 focus:border-amber-500 resize-none" rows="2">${this.draft.flaws}</textarea>
          </div>

          <!-- Background feature — shown here so it can't be missed even
               though the background is picked after the Features page. -->
          ${selectedBg && selectedBg.feature ? `
            <div class="p-3.5 rounded-xl bg-stone-900 border border-amber-700/40">
              <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-1.5">Background Feature — ${selectedBg.name}</div>
              <p class="text-xs text-stone-200 leading-relaxed"><strong class="text-amber-300">${selectedBg.feature.name}:</strong> ${selectedBg.feature.description}</p>
              <p class="text-[11px] text-stone-400 mt-2">This is yours from the start — it shows on your sheet's Features tab. (Class & racial features were confirmed on the Features page; this one is named here so it isn't skipped.)</p>
            </div>
          ` : ''}

        </div>
      </div>
    `;
  }

  // --- STEP 7: EQUIPMENT ---
  renderStep5Equipment() {
    const charClass = CLASSES[this.draft.classId];
    const bg = BACKGROUNDS[this.draft.backgroundId];
    if (!charClass || !bg) {
      return `
        <div class="py-12 text-center space-y-4">
          <div class="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
            <i data-lucide="package" class="w-8 h-8"></i>
          </div>
          <h3 class="text-xl font-medieval font-bold text-stone-200">Pick a class and background first</h3>
          <p class="max-w-md mx-auto text-xs text-stone-400 leading-relaxed">Starting gear comes from your class package plus your background. Choose a class and background in the <strong>Class and Background sections</strong> first.</p>
        </div>
      `;
    }

    return `
      <div class="space-y-4">
        <div class="p-3.5 rounded-xl bg-amber-950/20 border border-amber-800/40 text-amber-200 text-xs">
          <strong>Beginner Tip:</strong> We have equipped the recommended starter package for ${charClass.name}. You can customize your weapons and pack below, and your Armor Class (AC) and attack bonuses update automatically!
        </div>

        <!-- Starting Gear Choices -->
        <div class="space-y-4">
          ${charClass.startingEquipmentPackages.map((pkg, idx) => `
            <div class="p-4 rounded-xl bg-stone-950 border border-stone-800">
              <h4 class="font-bold text-amber-400 text-xs uppercase tracking-wider mb-2.5">${pkg.choiceName} Choice</h4>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${pkg.options.map((opt, optIdx) => {
                  const isChecked = optIdx === 0; // Default first option
                  return `
                    <label class="p-3 rounded-lg border border-stone-800 bg-stone-900 hover:border-stone-700 cursor-pointer flex items-center gap-2.5">
                      <input type="radio" name="equip-pkg-${idx}" value="${optIdx}" ${isChecked ? 'checked' : ''} class="text-amber-500">
                      <span class="text-xs text-stone-200 font-medium">${opt.name}</span>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>

        <!-- Background Gear Included -->
        <div class="p-4 rounded-xl bg-stone-950 border border-stone-800">
          <h4 class="font-bold text-stone-200 text-xs uppercase tracking-wider mb-2">
            Included from ${bg.name} Background
          </h4>
          <div class="flex flex-wrap gap-1.5">
            ${bg.startingEquipment.map(item => `
              <span class="px-2.5 py-1 rounded-lg bg-stone-900 border border-stone-800 text-stone-300 text-xs">
                ${item}
              </span>
            `).join('')}
          </div>
        </div>

      </div>
    `;
  }

  // --- STEP 8: SPELLS (hidden entirely when not casting yet) ---
  renderStep6Spells() {
    const charClass = CLASSES[this.draft.classId];
    if (!charClass) return '';
    const isCaster = this.isSpellsAvailable();

    if (!isCaster) {
      return `
        <div class="py-12 text-center space-y-4">
          <div class="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
            <i data-lucide="sword" class="w-8 h-8"></i>
          </div>
          <h3 class="text-xl font-medieval font-bold text-stone-200">${charClass.name} Martial Focus</h3>
          <p class="max-w-md mx-auto text-xs text-stone-400 leading-relaxed">
            ${charClass.name}s do not cast spells at Level 1, relying instead on raw martial prowess, weapon mastery, and physical fortitude.
          </p>
          <div class="p-3 rounded-xl bg-stone-950 border border-stone-800 max-w-sm mx-auto text-xs text-amber-300">
            ✓ You can proceed directly to the Final Review step!
          </div>
        </div>
      `;
    }

    // Filter available spells for this class — the FULL spell book is
    // always shown so prepared casters can pick from everything they
    // could cast. 2nd-level spells appear only when the class actually
    // HAS 2nd-level slots at the starting level (full casters at Level
    // 3, Warlock via Pact Magic, but Paladin / Ranger not until Level 5).
    const startingLevel = this.getStartingLevel();
    const limits = this.getSpellLimits();
    const combinedSelected = this.draft.spellsLevel1.length + this.draft.spellsLevel2.length;
    const availableSpells = getSpellsForClass(this.draft.classId);
    const cantrips = availableSpells.filter(s => s.level === 0);
    const level1Spells = availableSpells.filter(s => s.level === 1);
    const hasLevel2Slots = this.hasLevel2SlotsAt(startingLevel);
    const level2Spells = hasLevel2Slots ? availableSpells.filter(s => s.level === 2) : [];
    const level2UnlockLevel = (this.draft.classId === 'paladin' || this.draft.classId === 'ranger') ? 5 : 3;
    const isKnownOnly = isKnownOnlyClass(this.draft.classId);
    const isPrepared = isPreparedClass(this.draft.classId);

    return `
      <div class="space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-stone-950 border border-stone-800">
          <div class="space-y-2">
            <h4 class="font-bold text-stone-100 text-sm">${charClass.name} Spellbook</h4>
            <p class="text-xs text-stone-400">Tagged with beginner roles for easy decision making:</p>
            ${renderSpellRoleLegend()}
          </div>
          <button id="wizard-recommend-spells-btn" class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition flex items-center gap-1.5 self-start sm:self-auto shadow">
            <i data-lucide="sparkles" class="w-4 h-4"></i> Pick Recommended Starter Pack
          </button>
        </div>

        <!-- Casting-type explainer: Known casters choose, Prepared casters mark -->
        <div class="p-3.5 rounded-xl bg-stone-950 border border-stone-800 space-y-1">
          ${isKnownOnly ? `
            <p class="text-xs text-stone-200 font-semibold"><i data-lucide="lightbulb" class="w-3.5 h-3.5 inline text-amber-400"></i> Known Spellcasting</p>
            <p class="text-xs text-stone-400 leading-relaxed">Your <strong>${charClass.name}</strong> learns spells by choice rather than preparing them. As you grow into new spell levels, you'll be asked which spells from their full spell book they'd like to know.</p>
          ` : `
            <p class="text-xs text-stone-200 font-semibold"><i data-lucide="lightbulb" class="w-3.5 h-3.5 inline text-amber-400"></i> Prepared Spellcasting</p>
            <p class="text-xs text-stone-400 leading-relaxed">Your <strong>${charClass.name}</strong> prepares spells from their spellbook before a long rest. Tap <strong>"Mark as Prepared"</strong> on any spell from their full spell book (up to your current level) to set your prepared list — the spells they mark prepared are the ones they can cast.</p>
          `}
        </div>

        <!-- Cantrips -->
        <div>
          <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-3 flex items-center justify-between">
            <span>Cantrips (Unlimited At-Will Magic)</span>
            <span class="text-stone-400 font-normal">Selected: ${this.draft.cantrips.length} / ${limits.cantrips} allowed · <strong class="text-amber-400">${Math.max(0, limits.cantrips - this.draft.cantrips.length)} left to pick</strong></span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${cantrips.map(spell => {
              const isSelected = this.draft.cantrips.includes(spell.id);
              return `
                <div class="p-3.5 rounded-xl border transition cursor-pointer flex flex-col justify-between ${isSelected ? 'border-amber-500 bg-amber-950/25 ring-1 ring-amber-500' : 'border-stone-800 bg-stone-950 hover:border-stone-700'}" data-spell-id="${spell.id}" data-level="0">
                  <div>
                    <div class="flex items-center justify-between gap-2 mb-1">
                      <span class="font-bold text-sm text-stone-100">${spell.name}</span>
                      <div class="flex items-center gap-1.5">
                        <span class="text-[11px] px-2 py-0.5 rounded ${spellBadgeClass(spell)}">${spell.roleBadge}</span>
                        <button type="button" class="spell-book-btn p-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-stone-100 transition" data-spell-id="${spell.id}" title="Read the book explanation">
                          <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
                        </button>
                      </div>
                    </div>
                    <p class="text-xs text-stone-400 mb-2">${spell.description}</p>
                  </div>
                  <div class="text-[11px] text-amber-200/90 bg-amber-900/20 px-2 py-1 rounded">
                    ${spell.beginnerAdvice}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- Level 1 Spells -->
        <div>
          <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-3 flex items-center justify-between">
            <span>1st-Level Spells</span>
            <span class="text-stone-400 font-normal">Selected: ${combinedSelected} / ${limits.combined} allowed${hasLevel2Slots ? ' (1st + 2nd combined)' : ''} · <strong class="text-amber-400">${Math.max(0, limits.combined - combinedSelected)} left to pick</strong></span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${level1Spells.map(spell => {
              const isSelected = this.draft.spellsLevel1.includes(spell.id);
              return `
                <div class="p-3.5 rounded-xl border transition cursor-pointer flex flex-col justify-between ${isSelected ? 'border-amber-500 bg-amber-950/25 ring-1 ring-amber-500' : 'border-stone-800 bg-stone-950 hover:border-stone-700'}" data-spell-id="${spell.id}" data-level="1">
                  <div>
                    <div class="flex items-center justify-between gap-2 mb-1">
                      <span class="font-bold text-sm text-stone-100">${spell.name}</span>
                      <div class="flex items-center gap-1.5">
                        <span class="text-[11px] px-2 py-0.5 rounded ${spellBadgeClass(spell)}">${spell.roleBadge}</span>
                        <button type="button" class="spell-book-btn p-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-stone-100 transition" data-spell-id="${spell.id}" title="Read the book explanation">
                          <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
                        </button>
                      </div>
                    </div>
                    <p class="text-xs text-stone-400 mb-2">${spell.description}</p>
                  </div>
                  <div class="text-[11px] text-amber-200/90 bg-amber-900/20 px-2 py-1 rounded">
                    ${spell.beginnerAdvice}
                  </div>
                  ${isPrepared ? '<button type="button" class="spell-prepared-toggle-btn mt-2 w-full px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-[11px] font-bold transition flex items-center justify-center gap-1.5"><i data-lucide="check-circle-2" class="w-3 h-3"></i> ' + (isSelected ? 'Unmark as Prepared' : 'Mark as Prepared') + '</button>' : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- Level 2 Spells (only when the class has 2nd-level slots at the starting level) -->
        ${hasLevel2Slots ? `
          <div>
            <div class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-3 flex items-center justify-between">
              <span>2nd-Level Spells <span class="text-stone-400 font-normal">(unlocked at Level ${level2UnlockLevel})</span></span>
              <span class="text-stone-400 font-normal">Selected: ${combinedSelected} / ${limits.combined} (combined) · <strong class="text-amber-400">${Math.max(0, limits.combined - combinedSelected)} left to pick</strong></span>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${level2Spells.map(spell => {
                const isSelected = this.draft.spellsLevel2.includes(spell.id);
                return `
                  <div class="p-3.5 rounded-xl border transition cursor-pointer flex flex-col justify-between ${isSelected ? 'border-amber-500 bg-amber-950/25 ring-1 ring-amber-500' : 'border-stone-800 bg-stone-950 hover:border-stone-700'}" data-spell-id="${spell.id}" data-level="2">
                    <div>
                      <div class="flex items-center justify-between gap-2 mb-1">
                        <span class="font-bold text-sm text-stone-100">${spell.name}</span>
                        <div class="flex items-center gap-1.5">
                          <span class="text-[11px] px-2 py-0.5 rounded ${spellBadgeClass(spell)}">${spell.roleBadge}</span>
                          <button type="button" class="spell-book-btn p-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-stone-100 transition" data-spell-id="${spell.id}" title="Read the book explanation">
                            <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
                          </button>
                        </div>
                      </div>
                      <p class="text-xs text-stone-400 mb-2">${spell.description}</p>
                    </div>
                    <div class="text-[11px] text-amber-200/90 bg-amber-900/20 px-2 py-1 rounded">
                      ${spell.beginnerAdvice}
                    </div>
                    ${isPrepared ? '<button type="button" class="spell-prepared-toggle-btn mt-2 w-full px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-[11px] font-bold transition flex items-center justify-center gap-1.5"><i data-lucide="check-circle-2" class="w-3 h-3"></i> ' + (isSelected ? 'Unmark as Prepared' : 'Mark as Prepared') + '</button>' : ''}
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : `
          <div class="p-3 rounded-xl bg-stone-950 border border-stone-800 text-xs text-stone-400">
            <strong>2nd-level spells</strong> unlock at <strong>Level ${level2UnlockLevel}</strong> for ${charClass.name}s. Your campaign starts at Level ${startingLevel}, so you don't have them yet — you'll pick them when you level up in-game.
          </div>
        `}

      </div>
    `;
  }

  // --- STEP 7: REVIEW ---
  renderStep7Review() {
    const race = RACES[this.draft.raceId];
    const charClass = CLASSES[this.draft.classId];
    const bg = BACKGROUNDS[this.draft.backgroundId];

    // Compute preview stats at the chosen starting level.
    const startingLevel = this.getStartingLevel();
    const previewCharacter = {
      ...this.draft,
      level: startingLevel,
      proficientSkills: Array.from(new Set([...(bg?.skillProficiencies || []), ...(this.draft.selectedClassSkills || [])]))
    };
    const derived = calculateDerivedStats(previewCharacter);

    const randomNames = [
      'Garrick Ironwood', 'Lyra Windrunner', 'Valeros Stormbringer',
      'Elena Moonbrook', 'Theron Blackwood', 'Brynja Strongheart'
    ];

    return `
      <div class="space-y-4">

        <div class="p-3.5 rounded-xl bg-amber-950/20 border border-amber-800/40 text-amber-200 text-xs flex items-center justify-between flex-wrap gap-2">
          <span>Starting at <strong>Level ${startingLevel}</strong> — ${race ? race.name : 'Hero'} ${charClass ? charClass.name : ''} (${{ 1: 0, 2: 900, 3: 2700 }[startingLevel]} XP, ${startingLevel} Hit Dice)</span>
          ${this.draft.fightingStyle ? `<span>${this.draft.fightingStyle}</span>` : ''}
        </div>
        
        <!-- Name & Portrait Customizer -->
        <div class="p-5 rounded-2xl bg-stone-950 border border-stone-800 flex flex-col sm:flex-row items-center gap-5">
          <div class="w-16 h-16 rounded-2xl bg-amber-500/20 border-2 border-amber-500 flex items-center justify-center text-amber-400 shadow-lg">
            <i data-lucide="${this.draft.avatarIcon || 'shield'}" class="w-8 h-8"></i>
          </div>

          <div class="flex-1 w-full space-y-1.5">
            <div class="flex items-center justify-between">
              <label class="text-xs uppercase tracking-wider text-stone-400 font-bold">Hero Name</label>
              <button id="randomize-name-btn" class="text-xs text-amber-400 hover:underline">Random Name</button>
            </div>
            <input type="text" id="wizard-name-input" value="${this.draft.name}" class="w-full bg-stone-900 border border-stone-700 rounded-xl px-4 py-2 text-stone-100 font-medieval font-bold text-lg focus:border-amber-500" placeholder="Enter Character Name">
          </div>
        </div>

        <!-- Quick Summary Stat Cards -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div class="p-3.5 rounded-xl bg-stone-950 border border-stone-800">
            <span class="text-[11px] uppercase tracking-wider text-stone-400 font-bold">Hit Points</span>
            <div class="text-2xl font-medieval font-black text-red-400 mt-1">${derived.maxHp} HP</div>
          </div>
          <div class="p-3.5 rounded-xl bg-stone-950 border border-stone-800">
            <span class="text-[11px] uppercase tracking-wider text-stone-400 font-bold">Armor Class</span>
            <div class="text-2xl font-medieval font-black text-amber-400 mt-1">${derived.armorClass} AC</div>
          </div>
          <div class="p-3.5 rounded-xl bg-stone-950 border border-stone-800">
            <span class="text-[11px] uppercase tracking-wider text-stone-400 font-bold">Initiative</span>
            <div class="text-2xl font-medieval font-black text-stone-200 mt-1">${formatModifier(derived.initiative)}</div>
          </div>
          <div class="p-3.5 rounded-xl bg-stone-950 border border-stone-800">
            <span class="text-[11px] uppercase tracking-wider text-stone-400 font-bold">Speed</span>
            <div class="text-2xl font-medieval font-black text-stone-200 mt-1">${derived.speed} ft</div>
          </div>
        </div>

        <!-- Abilities Overview -->
        <div class="p-4 rounded-xl bg-stone-950 border border-stone-800">
          <div class="text-xs uppercase tracking-wider text-stone-400 font-bold mb-3">Final Ability Scores (Including Racial Bonuses)</div>
          <div class="grid grid-cols-6 gap-2 text-center">
            ${Object.entries(derived.finalAbilities).map(([k, v]) => `
              <div class="p-2 rounded-lg bg-stone-900 border border-stone-800">
                <span class="text-[10px] text-stone-400 uppercase font-bold block">${k}</span>
                <span class="text-base font-medieval font-black text-amber-400">${v}</span>
                <span class="text-[11px] text-stone-300 block font-semibold">${formatModifier(derived.abilityMods[k])}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Weapons & Attacks Preview -->
        <div class="p-4 rounded-xl bg-stone-950 border border-stone-800">
          <div class="text-xs uppercase tracking-wider text-stone-400 font-bold mb-2.5">Equipped Attacks</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${derived.attacks.map(atk => `
              <div class="p-3 rounded-lg bg-stone-900 border border-stone-800 flex items-center justify-between">
                <div>
                  <div class="font-bold text-stone-200 text-xs">${atk.name}</div>
                  <div class="text-[11px] text-stone-400">${atk.damage}</div>
                </div>
                <div class="text-sm font-black font-medieval text-amber-400">${formatModifier(atk.atkBonus)} to Hit</div>
              </div>
            `).join('')}
          </div>
        </div>

      </div>
    `;
  }

  // Gate: starting level must be picked, and the Features page must be
  // fully completed (skills + fighting style + every tick + required
  // subclass/pact) before jumping forward past it. Back is always free.
  validateStepComplete(stepNum) {
    if (stepNum === 1 && !this.draft.startingLevel) {
      return { ok: false, message: 'Please choose your starting level in the Starting Level section — Level 1, 2 or 3 — before creating your hero.' };
    }
    if (stepNum === 4) {
      const charClass = CLASSES[this.draft.classId];
      if (!charClass) return { ok: false, message: 'Please choose a class in the Class section before reviewing features.' };
      if (!this.draft.startingLevel) return { ok: false, message: 'Please choose your starting level in the Starting Level section first.' };
      const skillNeed = (charClass.skillChoices?.count || 0);
      const picked = Array.isArray(this.draft.selectedClassSkills) ? this.draft.selectedClassSkills : [];
      if (picked.length !== skillNeed) {
        return { ok: false, message: `Pick exactly ${skillNeed} class skill${skillNeed === 1 ? '' : 's'} in the Features section — you have ${picked.length} selected.` };
      }
      if (this.getFightingStyleOptions().length && !this.draft.fightingStyle) {
        return { ok: false, message: 'Pick a Fighting Style in the Features section — it is a real choice for your class, not a passive.' };
      }
      if (this.isSubclassRequired() && !this.draft.subclassId) {
        return { ok: false, message: `At starting Level ${this.getStartingLevel()} your ${charClass.subclassTitle} is already unlocked — please choose it in the Class section before creating your hero.` };
      }
      if (this.draft.classId === 'warlock' && this.getStartingLevel() >= 3 && !this.draft.pactBoon) {
        return { ok: false, message: 'At starting Level 3 your Pact Boon is already unlocked — please choose it in the Class section before creating your hero.' };
      }
      const groups = this.getFeaturesToAcknowledge();
      const allIds = groups.flatMap(g => g.features.map(f => f.id));
      const acked = Array.isArray(this.draft.acknowledgedFeatures) ? this.draft.acknowledgedFeatures : [];
      const missing = allIds.filter(id => !acked.includes(id));
      if (missing.length > 0) {
        return { ok: false, message: `Tick every feature in the Features section — ${missing.length} still unchecked. This section exists so no feature is missed.` };
      }
    }
    if (stepNum === 5) {
      const missing = ['str', 'dex', 'con', 'int', 'wis', 'cha'].some(k => {
        const val = this.draft.baseAbilities[k];
        return val === null || val === undefined || val === '' || isNaN(val) || Number(val) <= 0;
      });
      if (missing) {
        return { ok: false, message: 'Please roll or enter all 6 ability scores before continuing. Ability scores cannot be left blank.' };
      }
    }
    return { ok: true };
  }

  canJumpTo(targetStep) {
    if (targetStep <= this.currentStep) return { ok: true };
    for (let s = this.currentStep; s < targetStep; s++) {
      const check = this.validateStepComplete(s);
      if (!check.ok) return check;
    }
    return { ok: true };
  }

  // Bring the user back to the top when moving to the next part.
  scrollToTop() {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }
  }

  bindEvents() {
    // Navigation — steps past S spells straight to Review when hidden.
    // The same handlers drive both the top and bottom Back / Continue
    // buttons, so either one works.
    const goPrev = () => {
      if (this.currentStep > 1) {
        this.currentStep--;
        if (this.currentStep === 8 && !this.isSpellsStepAvailable()) this.currentStep = 7;
        this.render();
        this.scrollToTop();
      }
    };
    const goNext = () => {
      const check = this.validateStepComplete(this.currentStep);
      if (!check.ok) {
        window.dndApp.ask({ title: 'Wizard', message: check.message, confirmText: 'OK' });
        return;
      }
      if (this.currentStep < this.totalSteps) {
        this.currentStep++;
        if (this.currentStep === 8 && !this.isSpellsStepAvailable()) this.currentStep = 9;
        this.render();
        this.scrollToTop();
      }
    };
    document.getElementById('wizard-prev-btn')?.addEventListener('click', goPrev);
    document.getElementById('wizard-prev-btn-top')?.addEventListener('click', goPrev);
    document.getElementById('wizard-next-btn')?.addEventListener('click', goNext);
    document.getElementById('wizard-next-btn-top')?.addEventListener('click', goNext);

    document.getElementById('wizard-cancel-btn')?.addEventListener('click', () => {
      window.dndApp.ask({ title: 'Exit Wizard', message: 'Are you sure you want to exit? Any unsaved character creation progress will be lost.', confirmText: 'Exit', cancelText: 'Cancel' }).then((ok) => {
        if (ok) this.onCancel();
      });
    });

    // Choice dropdowns (Starting Level / Race / Class / Background):
    // toggle open/close. Option clicks are handled by the existing
    // data-* handlers below — picking updates the correlating info box
    // that renders under the dropdown.
    document.querySelectorAll('.choice-dd-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const panel = btn.closest('.choice-dd')?.querySelector('.choice-dd-panel');
        if (!panel) return;
        const isOpen = !panel.classList.contains('hidden');
        panel.classList.toggle('hidden', isOpen);
        btn.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
      });
    });

    // Close dropdowns on outside click / Escape (bound once per document).
    if (!document._wizardChoiceDdBound) {
      document._wizardChoiceDdBound = true;
      const closeChoiceDds = () => {
        document.querySelectorAll('.choice-dd-panel').forEach(p => p.classList.add('hidden'));
        document.querySelectorAll('.choice-dd-toggle').forEach(b => b.setAttribute('aria-expanded', 'false'));
      };
      document.addEventListener('click', (e) => {
        const t = e.target;
        document.querySelectorAll('.choice-dd-panel').forEach(p => {
          const dd = p.closest('.choice-dd');
          if (!dd) { p.classList.add('hidden'); return; }
          if (dd.contains(t)) return; // click belongs to this dropdown — its own handler manages it
          p.classList.add('hidden');
          dd.querySelector('.choice-dd-toggle')?.setAttribute('aria-expanded', 'false');
        });
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeChoiceDds();
      });
    }

    // Step pill clicks — forward jumps are gated by the same checks.
    document.querySelectorAll('.wizard-step-pill').forEach(pill => {
      pill.addEventListener('click', (e) => {
        const stepNum = parseInt(e.currentTarget.getAttribute('data-step'), 10);
        const check = this.canJumpTo(stepNum);
        if (!check.ok) {
          window.dndApp.ask({ title: 'Wizard', message: check.message, confirmText: 'OK' });
          return;
        }
        this.currentStep = stepNum;
        this.render();
        this.scrollToTop();
      });
    });

    // Step 2: Race selection
    document.querySelectorAll('[data-race-id]').forEach(card => {
      card.addEventListener('click', (e) => {
        const raceId = e.currentTarget.getAttribute('data-race-id');
        this.draft.raceId = raceId;
        // Nothing preselected — subrace stays blank until picked.
        this.draft.subraceId = null;
        this.draft.extraAbilityChoices = [];
        this.draft.acknowledgedFeatures = [];
        this.render();
      });
    });

    document.querySelectorAll('input[name="subrace-picker"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        this.draft.subraceId = e.target.value;
        this.draft.acknowledgedFeatures = [];
        this.render();
      });
    });

    // Step 3: Class selection
    document.querySelectorAll('[data-class-id]').forEach(card => {
      card.addEventListener('click', (e) => {
        const classId = e.currentTarget.getAttribute('data-class-id');
        this.applyClassDefaults(classId);
        this.render();
      });
    });

    document.querySelectorAll('input[name="class-subclass-picker"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        this.draft.subclassId = e.target.value;
        this.draft.acknowledgedFeatures = [];
        this.render();
      });
    });

    document.querySelectorAll('input[name="class-pactboon-picker"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        this.draft.pactBoon = e.target.value;
        this.draft.acknowledgedFeatures = [];
        this.render();
      });
    });

    // Step 1: Starting level (asked first)
    document.querySelectorAll('[data-starting-level]').forEach(card => {
      card.addEventListener('click', (e) => {
        const lvl = parseInt(e.currentTarget.getAttribute('data-starting-level'), 10);
        this.draft.startingLevel = lvl;
        this.draft.acknowledgedFeatures = [];
        // Drop a fighting style that no longer applies at the new level.
        if (!this.getFightingStyleOptions().length) this.draft.fightingStyle = null;
        this.render();
      });
    });

    // Step 4: Features — skill picks (enforce the class count).
    document.querySelectorAll('.class-skill-checkbox').forEach(box => {
      box.addEventListener('change', (e) => {
        const skill = e.target.value;
        const charClass = CLASSES[this.draft.classId];
        const need = charClass?.skillChoices?.count || 0;
        if (e.target.checked) {
          if (this.draft.selectedClassSkills.includes(skill)) return;
          if (this.draft.selectedClassSkills.length >= need) {
            e.target.checked = false;
            window.dndApp.ask({ title: 'Skills', message: `You can only pick ${need} class skill${need === 1 ? '' : 's'} as a ${charClass?.name || 'hero'}. Uncheck one first.`, confirmText: 'OK' });
            return;
          }
          this.draft.selectedClassSkills.push(skill);
        } else {
          this.draft.selectedClassSkills = this.draft.selectedClassSkills.filter(s => s !== skill);
        }
        this.render();
      });
    });

    document.querySelectorAll('input[name="fighting-style-picker"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        this.draft.fightingStyle = e.target.value;
        this.render();
      });
    });

    // Feature acknowledgements — update in place so scrolling is kept.
    document.querySelectorAll('.feature-ack-checkbox').forEach(box => {
      box.addEventListener('change', (e) => {
        const featId = e.target.getAttribute('data-feature-id');
        if (!Array.isArray(this.draft.acknowledgedFeatures)) this.draft.acknowledgedFeatures = [];
        if (e.target.checked) {
          if (!this.draft.acknowledgedFeatures.includes(featId)) this.draft.acknowledgedFeatures.push(featId);
        } else {
          this.draft.acknowledgedFeatures = this.draft.acknowledgedFeatures.filter(id => id !== featId);
        }
        // Live progress update without a full re-render.
        const groups = this.getFeaturesToAcknowledge();
        const allIds = groups.flatMap(g => g.features.map(f => f.id));
        const ackCount = allIds.filter(id => this.draft.acknowledgedFeatures.includes(id)).length;
        const countEl = document.getElementById('features-ack-count');
        if (countEl) {
          countEl.textContent = `${ackCount} / ${allIds.length} understood`;
          const done = ackCount === allIds.length && allIds.length > 0;
          countEl.className = `text-xs px-2.5 py-1 rounded-full ${done ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-600/40' : 'bg-stone-800 text-amber-300 border border-stone-700'} font-bold`;
        }
        const barEl = document.getElementById('features-ack-bar');
        if (barEl) {
          const done = ackCount === allIds.length && allIds.length > 0;
          barEl.style.width = `${allIds.length ? Math.round((ackCount / allIds.length) * 100) : 0}%`;
          barEl.style.background = done ? '#22c55e' : '#f59e0b';
        }
        // Nudge the label next to the box without reloading the page.
        const label = e.target.closest('label');
        if (label) {
          const nodes = Array.from(label.childNodes);
          const textNode = nodes.find(n => n.nodeType === 3 && n.textContent.trim());
          if (textNode) textNode.textContent = e.target.checked ? ' ✓ I understand this feature' : ' I understand this feature';
          label.className = `flex items-center gap-2 text-xs font-semibold cursor-pointer ${e.target.checked ? 'text-emerald-300' : 'text-stone-400'}`;
        }
      });
    });

    document.getElementById('features-understand-all-btn')?.addEventListener('click', () => {
      const groups = this.getFeaturesToAcknowledge();
      const allIds = groups.flatMap(g => g.features.map(f => f.id));
      if (!allIds.length) return;
      this.draft.acknowledgedFeatures = [...allIds];
      this.render();
    });

    // Step 5: Abilities — Auto-Assign, Roll All (animated), single rolls.
    document.getElementById('preset-recommended-stats-btn')?.addEventListener('click', () => {
      const charClass = CLASSES[this.draft.classId];
      if (charClass) {
        this.draft.baseAbilities = { ...charClass.recommendedStats };
        this.draft.statMethod = 'standard';
        this.lastAbilityRoll = null;
        this.render();
      }
    });

    document.getElementById('roll-all-stats-btn')?.addEventListener('click', () => {
      this.rollAllAbilities();
    });

    document.querySelectorAll('.ability-score-select').forEach(sel => {
      sel.addEventListener('change', (e) => {
        const stat = e.target.getAttribute('data-stat');
        const parsed = parseInt(e.target.value, 10);
        this.draft.baseAbilities[stat] = isNaN(parsed) ? null : parsed;
        this.render();
      });
    });

    document.querySelectorAll('.roll-stat-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const stat = e.currentTarget.getAttribute('data-stat');
        const name = e.currentTarget.getAttribute('data-name');
        if (stat) this.rollSingleAbility(stat, name);
      });
    });

    // Step 4: Background
    document.querySelectorAll('[data-bg-id]').forEach(card => {
      card.addEventListener('click', (e) => {
        const bgId = e.currentTarget.getAttribute('data-bg-id');
        this.applyBackgroundDefaults(bgId);
        this.render();
      });
    });

    document.getElementById('wizard-alignment-select')?.addEventListener('change', (e) => {
      this.draft.alignment = e.target.value;
    });

    document.querySelectorAll('.randomize-field-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const field = e.currentTarget.getAttribute('data-field');
        const bg = BACKGROUNDS[this.draft.backgroundId];
        if (!bg) return;
        const getRandom = arr => arr[Math.floor(Math.random() * arr.length)];

        if (field === 'trait') {
          this.draft.personalityTraits = getRandom(bg.suggestedTraits);
          const el = document.getElementById('wizard-trait-input');
          if (el) el.value = this.draft.personalityTraits;
        } else if (field === 'ideal') {
          this.draft.ideals = getRandom(bg.suggestedIdeals);
          const el = document.getElementById('wizard-ideal-input');
          if (el) el.value = this.draft.ideals;
        } else if (field === 'bond') {
          this.draft.bonds = getRandom(bg.suggestedBonds);
          const el = document.getElementById('wizard-bond-input');
          if (el) el.value = this.draft.bonds;
        } else if (field === 'flaw') {
          this.draft.flaws = getRandom(bg.suggestedFlaws);
          const el = document.getElementById('wizard-flaw-input');
          if (el) el.value = this.draft.flaws;
        }
      });
    });

    // Step 6: Spells
    document.getElementById('wizard-recommend-spells-btn')?.addEventListener('click', () => {
      if (STARTER_SPELL_RECOMMENDATIONS[this.draft.classId]) {
        const limits = this.getSpellLimits();
        this.draft.cantrips = [...STARTER_SPELL_RECOMMENDATIONS[this.draft.classId].cantrips].slice(0, limits.cantrips);
        this.draft.spellsLevel1 = [...STARTER_SPELL_RECOMMENDATIONS[this.draft.classId].level1].slice(0, limits.combined);
        this.render();
      }
    });

    document.querySelectorAll('[data-spell-id]').forEach(card => {
      card.addEventListener('click', (e) => {
        // Book button inside a candidate card → open the spell explanation.
        if (e.target.closest('.spell-book-btn')) {
          const spellId = e.currentTarget.getAttribute('data-spell-id');
          openSpellDetailModal(spellId);
          return;
        }
        const spellId = e.currentTarget.getAttribute('data-spell-id');
        const lvl = parseInt(e.currentTarget.getAttribute('data-level'), 10);
        const targetList = lvl === 0 ? this.draft.cantrips : lvl === 1 ? this.draft.spellsLevel1 : this.draft.spellsLevel2;

        const idx = targetList.indexOf(spellId);
        if (idx >= 0) {
          targetList.splice(idx, 1);
        } else {
          const limits = this.getSpellLimits();
          if (lvl === 0 && this.draft.cantrips.length >= limits.cantrips) {
            window.dndApp.ask({ title: 'Spells', message: `Your ${CLASSES[this.draft.classId]?.name || 'hero'} can only know ${limits.cantrips} cantrip${limits.cantrips === 1 ? '' : 's'} at Level ${this.getStartingLevel()}. Un-pick one first.`, confirmText: 'OK' });
            return;
          }
          if (lvl !== 0 && this.draft.spellsLevel1.length + this.draft.spellsLevel2.length >= limits.combined) {
            window.dndApp.ask({ title: 'Spells', message: `You can only select ${limits.combined} spell${limits.combined === 1 ? '' : 's'} at Level ${this.getStartingLevel()} as a ${CLASSES[this.draft.classId]?.name || 'hero'} (1st + 2nd combined). Un-pick one first.`, confirmText: 'OK' });
            return;
          }
          targetList.push(spellId);
        }
        this.render();
      });
    });

    // Step 7: Final Name & Finish
    document.getElementById('wizard-name-input')?.addEventListener('input', (e) => {
      this.draft.name = e.target.value;
    });

    document.getElementById('randomize-name-btn')?.addEventListener('click', () => {
      this.draft.name = this.generateThemedName();
      const input = document.getElementById('wizard-name-input');
      if (input) input.value = this.draft.name;
    });

    // Top "Create & Play Hero!" button — forwards to the bottom one,
    // which owns the finish logic below.
    document.getElementById('wizard-finish-btn-top')?.addEventListener('click', () => {
      document.getElementById('wizard-finish-btn')?.click();
    });

    document.getElementById('wizard-finish-btn')?.addEventListener('click', () => {
      const charClass = CLASSES[this.draft.classId];
      const startingLevel = this.getStartingLevel();
      // Single page: these checks used to gate moving to the next step.
      // Now they gate Create, and scroll you to the section that's missing.
      const levelCheck = this.validateStepComplete(1);
      if (!levelCheck.ok) {
        window.dndApp.ask({ title: 'Wizard', message: levelCheck.message, confirmText: 'OK' });
        this.scrollToSection('wizard-sec-level');
        return;
      }
      const featuresCheck = this.validateStepComplete(4);
      if (!featuresCheck.ok) {
        window.dndApp.ask({ title: 'Wizard', message: featuresCheck.message, confirmText: 'OK' });
        this.scrollToSection('wizard-sec-features');
        return;
      }
      // Subclass already unlocked by the starting level must be chosen.
      if (charClass && charClass.subclassLevel <= startingLevel && (SUBCLASSES[this.draft.classId] || []).length > 1 && !this.draft.subclassId) {
        window.dndApp.ask({ title: 'Class', message: `Please choose your ${charClass.subclassTitle} in the Class section before creating your hero — at starting Level ${startingLevel} it is already unlocked, and nothing is preselected.`, confirmText: 'OK' });
        this.scrollToSection('wizard-sec-class');
        return;
      }
      if (this.draft.classId === 'warlock' && startingLevel >= 3 && !this.draft.pactBoon) {
        window.dndApp.ask({ title: 'Class', message: 'Please choose your Pact Boon in the Class section before creating your hero — at starting Level 3 it is already unlocked.', confirmText: 'OK' });
        this.scrollToSection('wizard-sec-class');
        return;
      }
      // Do not allow submitting with blank ability scores
      const abilityLabels = { str: 'Strength (STR)', dex: 'Dexterity (DEX)', con: 'Constitution (CON)', int: 'Intelligence (INT)', wis: 'Wisdom (WIS)', cha: 'Charisma (CHA)' };
      const missingAbilities = ['str', 'dex', 'con', 'int', 'wis', 'cha'].filter(k => {
        const val = this.draft.baseAbilities[k];
        return val === null || val === undefined || val === '' || isNaN(val) || Number(val) <= 0;
      });
      if (missingAbilities.length > 0) {
        const missingNames = missingAbilities.map(k => abilityLabels[k] || k.toUpperCase()).join(', ');
        window.dndApp.ask({
          title: 'Ability Scores Required',
          message: `Please determine all 6 ability scores before creating your hero. Missing or blank: <strong>${missingNames}</strong>. Roll or choose your scores in the Abilities section.`,
          confirmText: 'OK'
        });
        this.scrollToSection('wizard-sec-abilities');
        return;
      }
      const bg = BACKGROUNDS[this.draft.backgroundId];
      const nameInput = document.getElementById('wizard-name-input');
      const typedName = (nameInput && nameInput.value.trim()) || (this.draft.name || '').trim();
      const finalName = typedName || this.generateThemedName();

      const finalChar = {
        id: 'char_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
        name: finalName,
        playerName: this.draft.playerName || '',
        raceId: this.draft.raceId,
        subraceId: this.draft.subraceId,
        classId: this.draft.classId,
        subclassId: this.draft.subclassId,
        pactBoon: this.draft.pactBoon || null,
        level: startingLevel,
        backgroundId: this.draft.backgroundId,
        alignment: this.draft.alignment,
        experiencePoints: { 1: 0, 2: 900, 3: 2700 }[startingLevel] || 0,
        inspiration: false,
        baseAbilities: { ...this.draft.baseAbilities },
        extraAbilityChoices: this.draft.raceId === 'half-elf' ? ['dex', 'con'] : [],
        proficientSkills: Array.from(new Set([...(bg?.skillProficiencies || []), ...(this.draft.selectedClassSkills || [])])),
        expertSkills: this.draft.classId === 'rogue' ? ['Stealth', "Thieves' Tools"] : [],
        equippedArmor: this.draft.equippedArmor,
        hasShield: this.draft.hasShield,
        fightingStyle: this.draft.fightingStyle,
        weapons: this.draft.weapons,
        inventory: this.draft.inventory,
        currency: { cp: 0, sp: 0, ep: 0, gp: 15, pp: 0 },
        currentHp: 10,
        tempHp: 0,
        deathSaves: { successes: 0, failures: 0 },
        availableHitDice: startingLevel,
        spells: {
          cantrips: this.draft.cantrips,
          level1: this.draft.spellsLevel1,
          level2: this.hasLevel2SlotsAt(startingLevel) ? this.draft.spellsLevel2 : [],
          prepared: Object.fromEntries([...this.draft.cantrips, ...this.draft.spellsLevel1, ...(this.hasLevel2SlotsAt(startingLevel) ? this.draft.spellsLevel2 : [])].map(id => [id, true])),
          expendedSlots: { 1: 0, 2: 0 }
        },
        personalityTraits: this.draft.personalityTraits,
        ideals: this.draft.ideals,
        bonds: this.draft.bonds,
        flaws: this.draft.flaws,
        backstory: this.draft.backstory || `A newly sworn adventurer setting out on their first quest.`,
        avatarIcon: this.draft.avatarIcon || 'shield',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const derived = calculateDerivedStats(finalChar);
      finalChar.currentHp = derived.maxHp;

      saveCharacter(finalChar);
      this.onFinish(finalChar);
    });
  }
}
