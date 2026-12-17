import { RACES } from '../data/races.js';
import { CLASSES, canEquipArmor, armorTrainingNote } from '../data/classes.js';
import { SUBCLASSES, ELDRITCH_INVOCATIONS } from '../data/subclasses.js';
import { BACKGROUNDS } from '../data/backgrounds.js';
import { SPELLS, bySpellName, spellBadgeClass, getSpellsForClass, isPreparedClass, isKnownOnlyClass } from '../data/spells.js';
import { openBackgroundDetailModal } from './backgroundDetailModal.js';
import { calculateDerivedStats, formatModifier } from '../services/characterModel.js';
import { ARMOR, WEAPONS, GEAR, AMMUNITION, normalizeInventory, isTrackedElsewhere, findArmorKeyByName, ammoLabel, isTrackedItem } from '../data/equipment.js';
import { isFavorite } from '../services/favoritesService.js';
import { saveCharacter, exportCharacterToJSON } from '../services/storageService.js';
import { getNotes, saveNote, deleteNote } from '../services/notesService.js';
import { CONDITIONS, EXHAUSTION_LEVEL_EFFECTS, exhaustionEffectText, rollModeInfo, isSpeedAltered, isMaxHpAltered } from '../data/conditions.js';

// Backpack item icons: a few familiar keywords pick a fitting icon,
// everything else packs into a generic parcel. Purely cosmetic.
// First matching row wins, so specific entries sit on top.
const ITEM_ICONS = [
  [/potion of healing|healer|medic/i, 'heart-pulse'],
  [/torch|candle|tinderbox/i, 'flame'],
  [/lamp|lantern/i, 'lamp'],
  [/potion|acid|oil|vial|flask|poison|antitoxin|water/i, 'flask-conical'],
  [/rope|chain|string/i, 'cable'],
  [/grappl|hook/i, 'anchor'],
  [/rations|food|bread|meal/i, 'wheat'],
  [/mess kit/i, 'utensils'],
  [/fish/i, 'fish'],
  [/map|scroll|case/i, 'map'],
  [/book|journal|spellbook/i, 'book-open'],
  [/paper|parchment|ink|pen|wax|chalk/i, 'file-text'],
  [/key/i, 'key'],
  [/lock|manacle/i, 'lock'],
  [/bell|whistle/i, 'bell'],
  [/hourglass/i, 'hourglass'],
  [/coin|gem|treasure|jewel|signet/i, 'gem'],
  [/holy symbol|reliquar|amulet/i, 'cross'],
  [/spyglass/i, 'telescope'],
  [/bedroll|blanket|tent/i, 'tent'],
  [/backpack|bag|pouch|sack|basket|barrel|bucket|chest|pot|jug|quiver/i, 'backpack'],
  [/hammer|shovel|crowbar|pick|ram|thieves|tools|climb|block and tackle|piton|spike|pole|ladder/i, 'wrench'],
  [/cloth|robe|costume/i, 'shirt'],
  [/abacus|scale/i, 'calculator'],
  [/shield/i, 'shield'],
  [/sword|dagger|axe|blade|bow|crossbow|mace|spear|weapon/i, 'sword'],
  [/arrows|bolts|ammo|needle/i, 'crosshair']
];
const itemIcon = (name) => {
  for (const [re, icon] of ITEM_ICONS) if (re.test(name)) return icon;
  return 'package';
};
import { generateCharacterPDF } from '../services/pdfExportService.js';
import { openLevelUpModal } from './levelUpModal.js';
import { openRulesModal } from './rulesModal.js';

// PHB 2014: exhaustion level 6 is death. Called after any exhaustion
// change — when the effective level reaches 6 the hero dies: HP drops
// to 0 and the dead flag trips so the death banner, roster skull and
// all dead-gating take over. Lowering the level later does NOT revive
// them; only the DM revive (which drops exhaustion to 5) does.
function applyExhaustionDeath(char) {
  const hasLegacy = (char.conditions || []).includes('exhaustion');
  const level = Math.max(char.exhaustion || 0, hasLegacy ? 1 : 0);
  if (level >= 6 && !char.isDead) {
    char.exhaustion = 6;
    char.currentHp = 0;
    char.deathSaves = { successes: 0, failures: 0 };
    char.isDead = true;
  }
}

// Plain-English alignment guide for the Edit Details modal. Each of the
// classic nine alignments gets a one-line description plus a familiar
// example, so brand-new players can pick one without opening the
// rulebook. Order matches the PHB grid: the Good row, the Neutral row,
// then the Evil row.
const ALIGNMENT_INFO = {
  'Lawful Good': 'The Crusader — does the right thing AND plays by the rules. Honor, duty, and trust in order guide every choice. Think: a paladin who always keeps their word.',
  'Neutral Good': 'The Good Neighbor — does the right thing whether the rules help or not. Flexible about laws, firm about kindness. Think: a healer who aids anyone in need, regardless of the law.',
  'Chaotic Good': 'The Free Spirit — does the right thing but bends or breaks rules that get in the way. Freedom and conscience over authority. Think: a rogue who steals from corrupt nobles to feed the poor.',
  'Lawful Neutral': 'The Judge — follows rules, tradition, or a personal code above all else. Good and evil do not sway the scales. Think: a disciplined monk who honors their oath above everything.',
  'True Neutral': 'The Balanced One — no strong pull toward rules, chaos, good, or evil. Takes each situation as it comes. Think: a druid who protects the balance of nature above all.',
  'Chaotic Neutral': 'The Wildcard — values personal freedom above everything and answers to no one. Unpredictable, but not necessarily cruel. Think: a wandering bard who does whatever strikes their fancy.',
  'Lawful Evil': 'The Tyrant — uses rules, hierarchy, and contracts to serve their own ends. "It is within the rules" is their favorite phrase. Think: a villain with an airtight contract.',
  'Neutral Evil': 'The Schemer — pure self-interest with no loyalty to rules or chaos. Does whatever benefits them most, plain and simple. Think: an assassin who serves the highest bidder.',
  'Chaotic Evil': 'The Destroyer — acts on greed, hatred, or pure whim with zero restraint. The classic storybook villain. Think: a rampaging dragon or a berserker with no cause.'
};

export class CharacterSheet {
  constructor(containerId, character, diceRoller, options = {}) {
    this.container = document.getElementById(containerId);
    this.character = character;
    this.diceRoller = diceRoller;
    this.onBack = options.onBack || (() => {});
    this.activeTab = 'combat'; // 'combat', 'skills', 'spells', 'features', 'notes', 'bio'
    this.editingNoteId = null; // sheet Notes tab: note loaded into the composer
  }

  // Does this hero have access to spells right now? Casters keep their
  // Spellbook tab for the whole heroic range once they know spells — the
  // baked-in class spell tables only cover Levels 1-3, so level-keyed
  // lookups alone would wrongly hide higher-level casters (e.g. a Level 10
  // Wizard) once they outgrow the beginner tables.
  hasSpellcastingAccess(character = this.character) {
    const charClass = CLASSES[character.classId];
    if (!charClass || !charClass.spellcasting) return false;
    if (character.classId === 'warlock') return true;
    const known = [
      ...((character.spells && character.spells.cantrips) || []),
      ...((character.spells && character.spells.level1) || []),
      ...((character.spells && character.spells.level2) || [])
    ];
    if (known.length > 0) return true;
    const slots = charClass.spellcasting.spellSlots?.[character.level] || {};
    if (Object.values(slots).some(n => n > 0)) return true;
    if ((charClass.spellcasting.cantripsKnown?.[character.level] || 0) > 0) return true;
    if ((charClass.spellcasting.spellsKnownCount?.[character.level] || 0) > 0) return true;
    return false;
  }

  // Post-creation detail editing — the hero's NAME, ALIGNMENT,
  // backstory, ideals, bonds, flaws, and personality traits in one
  // modal. Bio fields stay as written (blank reads "None specified"
  // on the sheet), so players can fill in as much or as little as
  // they like, any time. A blank name keeps the current one, so a
  // hero can never be left nameless; the alignment picker explains
  // every option in plain English as you choose.
  openEditDetailsModal({ focusName = false } = {}) {
    const char = this.character;
    let host = document.getElementById('edit-details-modal-root');
    if (!host) {
      host = document.createElement('div');
      host.id = 'edit-details-modal-root';
      document.body.appendChild(host);
    }
    host.innerHTML = '';

    const field = (id, label, value, rows) => `
      <div>
        <label for="edit-${id}" class="text-xs font-bold text-stone-400 block mb-1">${label}</label>
        <textarea id="edit-${id}" rows="${rows}" class="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 focus:border-amber-500 resize-y">${value || ''}</textarea>
      </div>
    `;

    const escapeAttr = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const nameField = `
      <div>
        <label for="edit-name" class="text-xs font-bold text-stone-400 block mb-1">Character Name</label>
        <input id="edit-name" type="text" maxlength="60" autocomplete="off" placeholder="e.g. Thorin Oakenshield"
          class="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-sm font-semibold text-stone-200 focus:border-amber-500 outline-none"
          value="${escapeAttr(char.name)}">
        <p class="text-[11px] text-stone-500 mt-1">Leave blank to keep the current name.</p>
      </div>
    `;

    const currentAlignment = char.alignment || 'True Neutral';
    const alignmentOptions = Object.keys(ALIGNMENT_INFO);
    if (!alignmentOptions.includes(currentAlignment)) alignmentOptions.unshift(currentAlignment);
    const alignmentField = `
      <div>
        <label for="edit-alignment" class="text-xs font-bold text-stone-400 block mb-1">Alignment</label>
        <select id="edit-alignment" class="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-sm font-semibold text-stone-200 focus:border-amber-500 outline-none">
          ${alignmentOptions.map(al => `<option value="${al}" ${al === currentAlignment ? 'selected' : ''}>${al}</option>`).join('\n          ')}
        </select>
        <p id="edit-alignment-help" class="text-xs text-saddle-900 leading-relaxed bg-stone-950/60 border border-stone-800 rounded-xl p-3 mt-2">${ALIGNMENT_INFO[currentAlignment] || 'A custom alignment chosen during creation.'}</p>
      </div>
    `;

    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-[70] backdrop-blur-md flex items-center justify-center p-4';
    backdrop.style.background = 'rgba(43,26,12,0.65)';
    backdrop.innerHTML = `
      <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">
        <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <i data-lucide="pencil" class="w-6 h-6 on-parchment-crimson"></i>
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">Edit ${char.name || 'Your Hero'}'s Details</h3>
              <p class="text-xs on-parchment-muted">Name, alignment, backstory, ideals, and personality — yours to grow over time</p>
            </div>
          </div>
          <button type="button" id="edit-details-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="p-6 overflow-y-auto flex-1 space-y-4">
          ${nameField}
          ${alignmentField}
          ${field('traits', 'Personality Traits', char.personalityTraits, 2)}
          ${field('ideals', 'Ideals', char.ideals, 2)}
          ${field('bonds', 'Bonds', char.bonds, 2)}
          ${field('flaws', 'Flaws', char.flaws, 2)}
          ${field('backstory', 'Backstory', char.backstory, 6)}
        </div>
        <div class="px-6 py-4 bg-stone-950 border-t border-stone-800 flex items-center justify-between gap-3">
          <span class="text-[11px] text-stone-500 hidden sm:block">Need inspiration? The background's personality suggestions are in its full description (Features tab).</span>
          <button type="button" id="edit-details-save-btn" class="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-sm font-bold shadow-lg transition flex items-center gap-1.5">
            <i data-lucide="save" class="w-4 h-4"></i> Save Details
          </button>
        </div>
      </div>
    `;
    host.appendChild(backdrop);
    if (window.lucide) window.lucide.createIcons();

    const nameInput = backdrop.querySelector('#edit-name');
    if (nameInput) {
      nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); backdrop.querySelector('#edit-details-save-btn')?.click(); }
      });
      if (focusName) { nameInput.focus(); nameInput.select(); }
    }

    // Live plain-English explanation while picking an alignment
    const alignmentSelect = backdrop.querySelector('#edit-alignment');
    if (alignmentSelect) {
      alignmentSelect.addEventListener('change', () => {
        const help = backdrop.querySelector('#edit-alignment-help');
        if (help) help.textContent = ALIGNMENT_INFO[alignmentSelect.value] || 'A custom alignment chosen during creation.';
      });
    }

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', onKey);
      backdrop.remove();
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };

    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    backdrop.querySelector('#edit-details-close-btn')?.addEventListener('click', close);
    backdrop.querySelector('#edit-details-save-btn')?.addEventListener('click', () => {
      const val = (id) => (document.getElementById('edit-' + id)?.value || '').trim();
      const newName = (document.getElementById('edit-name')?.value || '').trim();
      if (newName) char.name = newName;
      const newAlignment = (document.getElementById('edit-alignment')?.value || '').trim();
      if (newAlignment) char.alignment = newAlignment;
      char.personalityTraits = val('traits');
      char.ideals = val('ideals');
      char.bonds = val('bonds');
      char.flaws = val('flaws');
      char.backstory = val('backstory');
      close();
      this.save();
      this.render();
    });
    window.addEventListener('keydown', onKey);
  }

  // How many leveled spells a prepared caster may have ready at once:
  // casting modifier + level (half level, rounded UP, for Paladins),
  // minimum 1 — the 2014 PHB prepare formula. Returns null for
  // non-prepared casters.
  getPrepareLimit() {
    const char = this.character;
    const charClass = CLASSES[char.classId];
    if (!charClass || !charClass.spellcasting || !isPreparedClass(char.classId)) return null;
    const derived = calculateDerivedStats(char);
    const mod = derived.abilityMods[charClass.spellcasting.ability] ?? 0;
    const base = char.classId === 'paladin' ? Math.ceil((char.level || 1) / 2) : (char.level || 1);
    return Math.max(1, base + mod);
  }

  // Leveled spell ids currently marked in the prepared map.
  getPreparedLeveledIds() {
    const char = this.character;
    const prepared = (char.spells && char.spells.prepared) || {};
    return Object.keys(prepared).filter(id => prepared[id] && SPELLS[id] && SPELLS[id].level > 0);
  }

  // Keep the prepared map consistent with the class model:
  //  - Cleric / Druid / Paladin: the leveled lists ARE the prepared
  //    set, so the map mirrors them exactly (older characters and
  //    older flows could leave the map stale — this self-heals them).
  //  - Wizard: the map is the prepared SUBSET of their spellbook. It
  //    may never name a spell outside the book. Entries are only ever
  //    PRUNED here — never auto-added — so un-preparing every spell
  //    sticks instead of silently re-preparing itself on the next render.
  normalizePreparedState() {
    const char = this.character;
    if (!char.spells || !isPreparedClass(char.classId)) return;
    char.spells.prepared = char.spells.prepared || {};
    const book = new Set();
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(lvl => (char.spells['level' + lvl] || []).forEach(id => book.add(id)));

    if (char.classId !== 'wizard') {
      book.forEach(id => { char.spells.prepared[id] = true; });
      Object.keys(char.spells.prepared).forEach(id => { if (!book.has(id)) delete char.spells.prepared[id]; });
      return;
    }

    // Wizard: prepared ⊆ spellbook (prune only).
    Object.keys(char.spells.prepared).forEach(id => { if (!book.has(id)) delete char.spells.prepared[id]; });
  }

  // Applies a death saving throw outcome (PHB 2014): 10+ passes,
  // below 10 fails, a natural 20 revives the hero with 1 HP, a
  // natural 1 counts as TWO failures, and three failures mark the
  // character dead. The DM can revive them from the sheet banner.
  // Once either total reaches three, the sequence is OVER — stable
  // or dead, no further rolls are applied.
  applyDeathSaveResult(entry) {
    if (!entry || !Number.isFinite(entry.total)) return;
    const char = this.character;
    char.deathSaves = char.deathSaves || { successes: 0, failures: 0 };
    if (char.isDead || char.deathSaves.successes >= 3 || char.deathSaves.failures >= 3) return;
    if (entry.isCrit) {
      char.deathSaves = { successes: 0, failures: 0 };
      char.currentHp = 1;
      char.isDead = false;
    } else if (entry.isCritFail) {
      char.deathSaves.failures = Math.min(3, (char.deathSaves.failures || 0) + 2);
    } else if (entry.total >= 10) {
      char.deathSaves.successes = Math.min(3, (char.deathSaves.successes || 0) + 1);
    } else {
      char.deathSaves.failures = Math.min(3, (char.deathSaves.failures || 0) + 1);
    }
    if ((char.deathSaves.failures || 0) >= 3) char.isDead = true;
    this.save();
    this.render();
  }

  // Switch flow: the prepare limit is full and the player wants a new
  // spell — show their currently prepared spells; tapping one drops it
  // and prepares the new spell in a single swap. Returns false when
  // there is nothing prepared to swap out.
  openPreparedSwapModal(newSpellId) {
    const char = this.character;
    const charClass = CLASSES[char.classId];
    const newSpell = SPELLS[newSpellId];
    if (!char || !newSpell || !char.spells) return false;
    // Wizards swap from their prepared subset (the map); other prepared
    // casters swap from their leveled lists, which ARE their set.
    const prepared = char.classId === 'wizard'
      ? this.getPreparedLeveledIds()
      : (() => {
          const ids = [];
          [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(lvl => {
            (char.spells['level' + lvl] || []).forEach(id => {
              if (SPELLS[id]) ids.push(id);
            });
          });
          return ids;
        })();
    if (prepared.length === 0) return false;

    let host = document.getElementById('prepared-swap-modal-root');
    if (!host) {
      host = document.createElement('div');
      host.id = 'prepared-swap-modal-root';
      document.body.appendChild(host);
    }
    host.innerHTML = '';

    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-[70] backdrop-blur-md flex items-center justify-center p-4';
    backdrop.style.background = 'rgba(43,26,12,0.65)';
    backdrop.innerHTML = `
      <div class="leather-panel rounded-2xl max-w-md w-full max-h-[80vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">
        <div class="leather-header px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <h3 class="text-lg font-bold font-medieval on-parchment-crimson">Switch Prepared Spell</h3>
            <p class="text-[11px] on-parchment-muted">Your ${charClass?.name || 'hero'} can't prepare more spells — drop one to make room for <strong>${newSpell.name}</strong></p>
          </div>
          <button type="button" id="prepared-swap-cancel-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Cancel">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="p-4 overflow-y-auto space-y-1.5 flex-1">
          <p class="text-[10px] uppercase tracking-wider text-stone-400 font-bold mb-1">Tap a spell to drop it and prepare ${newSpell.name} instead</p>
          ${prepared.map(id => {
            const s = SPELLS[id];
            return `
              <button type="button" class="prepared-swap-drop-btn w-full text-left p-2.5 rounded-lg bg-stone-900 border border-stone-800 hover:border-red-500/60 transition flex items-center justify-between gap-2" data-swap-id="${id}">
                <span class="font-bold text-xs text-stone-100">${s.name}</span>
                <span class="text-[10px] uppercase tracking-wider text-red-700 font-bold shrink-0">Drop &amp; switch</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
    host.appendChild(backdrop);
    if (window.lucide) window.lucide.createIcons();

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', onKey);
      backdrop.remove();
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    backdrop.querySelector('#prepared-swap-cancel-btn')?.addEventListener('click', close);
    window.addEventListener('keydown', onKey);

    backdrop.querySelectorAll('.prepared-swap-drop-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const dropId = btn.getAttribute('data-swap-id');
        const dropSpell = SPELLS[dropId];
        char.spells.prepared = char.spells.prepared || {};
        if (char.classId === 'wizard') {
          // The spellbook stays intact — only the prepared subset flips.
          if (dropSpell) delete char.spells.prepared[dropId];
          char.spells.prepared[newSpellId] = true;
        } else {
          if (dropSpell) {
            const dropKey = 'level' + dropSpell.level;
            char.spells[dropKey] = (char.spells[dropKey] || []).filter(id => id !== dropId);
            delete char.spells.prepared[dropId];
          }
          const addKey = 'level' + newSpell.level;
          const list = Array.isArray(char.spells[addKey]) ? char.spells[addKey] : [];
          char.spells[addKey] = [...list, newSpellId];
          char.spells.prepared[newSpellId] = true;
        }
        close();
        this.save();
        this.render();
      });
    });
    return true;
  }

  save() {
    saveCharacter(this.character);
  }

  render() {
    if (!this.container) return;

    const char = this.character;
    const derived = calculateDerivedStats(char);
    const race = RACES[char.raceId] || { name: char.customRaceName || 'Hero' };
    const subrace = race.subraces ? race.subraces.find(s => s.id === char.subraceId) : null;
    const charClass = CLASSES[char.classId] || { name: char.customClassName || 'Adventurer', hitDie: 8 };
    const bg = BACKGROUNDS[char.backgroundId] || { name: 'Traveler' };
    // Classes that don't cast at this level (true non-casters, plus
    // Paladin / Ranger at Level 1) get no Spellcasting tab at all.
    // NOTE: casters above the levels baked into the class spell tables
    // (which only cover Levels 1-3) are detected via spells they already
    // know, so their tab (and spellbook) is kept for the whole game.
    const hasSpellsNow = this.hasSpellcastingAccess(char);
    if (this.activeTab === 'spells' && !hasSpellsNow) this.activeTab = 'combat';
    // Live count for the Notes tab label — mirrors "Skills (18)".
    const myNotesCount = getNotes().filter(n => n.characterId === char.id).length;

    const hpPercent = Math.min(100, Math.max(0, (char.currentHp / derived.maxHp) * 100));
    let hpColor = 'bg-emerald-500';
    if (hpPercent <= 25) hpColor = 'bg-red-500';
    else if (hpPercent <= 50) hpColor = 'bg-amber-500';
    // Red flags: stats a condition or exhaustion has mechanically
    // changed (halved speed, halved hit point maximum).
    const speedAltered = isSpeedAltered(char.conditions, char.exhaustion);
    const maxHpAltered = isMaxHpAltered(char.conditions, char.exhaustion);

    this.container.innerHTML = `
      <div class="max-w-6xl mx-auto px-4 py-6 space-y-6">

        <!-- Top Navigation Bar -->
        <div class="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
          <div class="flex items-center gap-4 w-full md:w-auto">
            <button id="sheet-back-btn" class="p-2.5 rounded-xl border border-stone-700 bg-stone-800 hover:bg-stone-700 text-stone-200 transition" title="Back to Character Roster">
              <i data-lucide="arrow-left" class="w-5 h-5"></i>
            </button>
            <div>
              <div class="flex items-center gap-2">
                <h1 class="text-2xl sm:text-3xl font-black font-medieval text-amber-300">${char.name}${char.isDead ? ' <span class="text-sm font-bold px-2 py-0.5 rounded bg-red-950/70 border border-red-700 text-red-300 align-middle whitespace-nowrap">☠ DEAD</span>' : ''}</h1>
                <button id="sheet-rename-btn" class="p-1.5 rounded-lg text-stone-400 hover:text-amber-300 hover:bg-stone-800 transition shrink-0" title="Rename character">
                  <i data-lucide="pencil" class="w-4 h-4"></i>
                </button>
                <button id="toggle-inspiration-btn" class="px-2.5 py-1 rounded-full text-xs font-bold transition flex items-center gap-1 ${char.inspiration ? 'bg-amber-500 text-stone-950 ring-2 ring-amber-400' : 'bg-stone-800 text-stone-400 hover:text-stone-200'}" title="Toggle Inspiration (DM Award)">
                  <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
                  <span>${char.inspiration ? 'Inspired!' : 'Inspiration'}</span>
                </button>
              </div>
              <p class="text-xs text-stone-400 mt-0.5">
                Level ${char.level} ${subrace ? subrace.name : race.name} ${charClass.name} • ${bg.name} • ${char.alignment}
              </p>
            </div>
          </div>

          <!-- Action Buttons -->
          <div class="flex items-center flex-wrap gap-2 w-full md:w-auto justify-end">
            <button id="open-cheat-sheet-btn" class="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 text-xs font-semibold border border-amber-600/30 transition flex items-center gap-1.5 shadow">
              <i data-lucide="book-open" class="w-4 h-4"></i> Rules Cheat Sheet
            </button>

            ${char.level < 20 && !char.isDead ? `
              <button id="sheet-levelup-btn" class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition flex items-center gap-1.5 shadow-lg">
                <i data-lucide="chevrons-up" class="w-4 h-4"></i> Level Up!
              </button>
            ` : ''}

            <button id="sheet-export-pdf-btn" class="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold border border-stone-700 transition flex items-center gap-1.5 shadow" title="Fill official character sheet PDF">
              <i data-lucide="file-down" class="w-4 h-4 text-amber-400"></i> Export PDF
            </button>

            <button id="sheet-export-json-btn" class="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium border border-stone-700 transition" title="Backup character JSON">
              <i data-lucide="download" class="w-4 h-4"></i>
            </button>
          </div>
        </div>

        <!-- Vitals & Rest Management Row -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          
          <!-- Hit Points Center -->
          <div class="lg:col-span-2 bg-stone-900 border border-stone-800 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs uppercase tracking-wider text-stone-400 font-bold flex items-center gap-1.5">
                  <i data-lucide="heart" class="w-4 h-4 text-red-500"></i> Hit Points (HP)
                </span>
                <span class="text-xs text-stone-400 font-medium" ${maxHpAltered ? 'title="Exhaustion level 4 halves your hit point maximum"' : ''}>
                  Max: <strong class="${maxHpAltered ? 'stat-altered-pill' : 'text-stone-200'}">${derived.maxHp}</strong> | Temp: <strong class="text-amber-300">${char.tempHp || 0}</strong>
                </span>
              </div>

              <!-- HP Bar -->
              <div class="w-full h-4 bg-stone-950 rounded-full overflow-hidden p-0.5 border border-stone-800 mb-3">
                <div class="h-full rounded-full transition-all duration-300 ${hpColor}" style="width: ${hpPercent}%"></div>
              </div>

              <div class="flex items-center justify-between">
                <div class="text-3xl font-black font-medieval ${char.currentHp === 0 ? 'text-red-500 animate-pulse' : 'text-stone-100'}">
                  ${Math.min(char.currentHp, derived.maxHp)} <span class="${maxHpAltered ? 'stat-altered' : 'text-stone-500'} text-lg font-normal">/ ${derived.maxHp}</span>
                  ${char.currentHp === 0 ? '<span class="text-xs text-red-400 font-sans ml-2">(Unconscious!)</span>' : ''}
                </div>

                <!-- Fast HP Adjusters -->
                <div class="flex items-center gap-1.5">
                  <button class="hp-btn text-xs px-2.5 py-1 rounded-lg bg-red-950/60 hover:bg-red-900 border border-red-800/60 text-red-300 font-bold" data-delta="-5">-5</button>
                  <button class="hp-btn text-xs px-2.5 py-1 rounded-lg bg-red-950/60 hover:bg-red-900 border border-red-800/60 text-red-300 font-bold" data-delta="-1">-1</button>
                  <button class="hp-btn text-xs px-2.5 py-1 rounded-lg bg-emerald-950/60 hover:bg-emerald-900 border border-emerald-800/60 text-emerald-300 font-bold" data-delta="1">+1</button>
                  <button class="hp-btn text-xs px-2.5 py-1 rounded-lg bg-emerald-950/60 hover:bg-emerald-900 border border-emerald-800/60 text-emerald-300 font-bold" data-delta="5">+5</button>
                </div>
              </div>
            </div>

            <!-- Death banner (3 failed death saves, DM-revivable) -->
            ${char.isDead ? `
              <div class="mt-4 p-3 rounded-xl bg-red-950/50 border-2 border-red-700 flex flex-wrap items-center justify-between gap-2">
                <div class="text-sm font-black text-red-800 tracking-wide">☠️ ${char.name} has died…</div>
                <button id="revive-char-btn" class="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold transition">✨ Mark as Alive (DM Revive)</button>
              </div>
            ` : ''}

            <!-- Death Saves (Shown if 0 HP or dead) -->
            ${(char.currentHp === 0 || char.isDead) ? `
              <div class="mt-4 p-3 rounded-xl bg-red-950/30 border border-red-800/40 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="text-xs font-bold text-red-800">Death Saves:</div>
                  <div class="flex items-center gap-4 text-xs font-bold ${(char.isDead || char.deathSaves.successes >= 3 || char.deathSaves.failures >= 3) ? 'opacity-50' : ''}">
                    <div class="flex items-center gap-1 text-emerald-700">
                      <span>Pass:</span>
                      <input type="checkbox" class="death-save-box w-4 h-4" data-type="success" data-idx="1" ${char.deathSaves.successes >= 1 ? 'checked' : ''} ${(char.isDead || char.deathSaves.successes >= 3 || char.deathSaves.failures >= 3) ? 'disabled' : ''}>
                      <input type="checkbox" class="death-save-box w-4 h-4" data-type="success" data-idx="2" ${char.deathSaves.successes >= 2 ? 'checked' : ''} ${(char.isDead || char.deathSaves.successes >= 3 || char.deathSaves.failures >= 3) ? 'disabled' : ''}>
                      <input type="checkbox" class="death-save-box w-4 h-4" data-type="success" data-idx="3" ${char.deathSaves.successes >= 3 ? 'checked' : ''} ${(char.isDead || char.deathSaves.successes >= 3 || char.deathSaves.failures >= 3) ? 'disabled' : ''}>
                    </div>
                    <div class="flex items-center gap-1 text-rose-700">
                      <span>Fail:</span>
                      <input type="checkbox" class="death-save-box w-4 h-4" data-type="failure" data-idx="1" ${char.deathSaves.failures >= 1 ? 'checked' : ''} ${(char.isDead || char.deathSaves.successes >= 3 || char.deathSaves.failures >= 3) ? 'disabled' : ''}>
                      <input type="checkbox" class="death-save-box w-4 h-4" data-type="failure" data-idx="2" ${char.deathSaves.failures >= 2 ? 'checked' : ''} ${(char.isDead || char.deathSaves.successes >= 3 || char.deathSaves.failures >= 3) ? 'disabled' : ''}>
                      <input type="checkbox" class="death-save-box w-4 h-4" data-type="failure" data-idx="3" ${char.deathSaves.failures >= 3 ? 'checked' : ''} ${(char.isDead || char.deathSaves.successes >= 3 || char.deathSaves.failures >= 3) ? 'disabled' : ''}>
                    </div>
                  </div>
                  ${(char.isDead || (char.deathSaves && (char.deathSaves.successes >= 3 || char.deathSaves.failures >= 3))) ? `
                  <button class="px-3 py-1.5 rounded-lg bg-stone-800 text-stone-500 text-xs font-bold border border-stone-700 cursor-not-allowed flex items-center gap-1.5" disabled title="${char.isDead ? 'Dead — revive from the banner above to roll again' : 'Stable — the death save sequence is complete'}">
                    ${char.isDead ? '☠ Dead — no more death saves' : '✔ Stable — no more death saves'}
                  </button>
                  ` : `
                  <button id="roll-death-save-btn" class="px-3 py-1.5 rounded-lg bg-gradient-to-r from-crimson-600 to-crimson-700 hover:from-crimson-500 hover:to-crimson-600 text-white text-xs font-bold transition flex items-center gap-1.5 shadow" title="Roll a d20 death saving throw">
                    🎲 Roll Death Save
                  </button>
                  `}
                </div>
                <p class="text-[11px] text-red-800/90 leading-relaxed font-semibold">10+ = pass · under 10 = fail · <strong>Natural 20</strong> = spring back with 1 HP · <strong>Natural 1</strong> = two failures · three fails = death.</p>
                ${char.deathSaves.successes >= 3 ? `<p class="text-[11px] font-bold text-emerald-700">✔ Stable — no more death saves needed (conscious again after 1d4 hours of rest).</p>` : ''}
              </div>
            ` : ''}
          </div>

          <!-- Resting & Hit Dice Panel -->
          <div class="bg-stone-900 border border-stone-800 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs uppercase tracking-wider text-stone-400 font-bold flex items-center gap-1.5">
                  <i data-lucide="moon" class="w-4 h-4 text-amber-400"></i> Resting & Recovery
                </span>
                <span class="text-xs text-stone-400">
                  Hit Dice: <strong class="text-amber-400">${char.availableHitDice !== undefined ? char.availableHitDice : char.level}</strong> / ${char.level}d${charClass.hitDie}
                </span>
              </div>
              <p class="text-xs text-stone-400 leading-relaxed mb-4">
                Short rest (1 hour) spends Hit Dice to heal. Long rest (8 hours) restores all HP and spell slots.
                ${char.classId === 'monk' && char.level >= 2 ? `<span class="block mt-1 text-purple-400 font-bold">Ki: ${char.level - Math.min(char.kiSpent || 0, char.level)}/${char.level} — all points return on either rest.</span>` : ''}
              </p>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <button id="short-rest-btn" class="px-3 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-xs font-bold transition flex items-center justify-center gap-1.5">
                <i data-lucide="coffee" class="w-3.5 h-3.5 text-amber-400"></i> Short Rest
              </button>
              <button id="long-rest-btn" class="px-3 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-amber-400 text-xs font-bold transition flex items-center justify-center gap-1.5">
                <i data-lucide="tent" class="w-3.5 h-3.5"></i> Long Rest
              </button>
            </div>
          </div>

        </div>

        <!-- Conditions strip: always visible, never buried in a tab -->
        ${this.renderConditionsPanel()}

        <!-- Core Combat Stats Row -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          
          <!-- Armor Class -->
          <div class="p-4 rounded-2xl bg-stone-900 border border-stone-800 text-center relative group shadow-lg">
            <span class="text-[11px] uppercase tracking-wider text-stone-400 font-bold flex items-center justify-center gap-1">
              <i data-lucide="shield" class="w-3.5 h-3.5 text-amber-400"></i> Armor Class
            </span>
            <div class="text-3xl font-black font-medieval text-amber-400 mt-1">${derived.armorClass}</div>
            <span class="text-[10px] text-stone-500 mt-0.5 block">
              ${char.equippedArmor || 'Unarmored'}${char.hasShield ? ' + Shield' : ''}
            </span>
          </div>

          <!-- Initiative -->
          <div id="roll-initiative-card" class="p-4 rounded-2xl bg-stone-900 border border-stone-800 text-center cursor-pointer hover:border-amber-500 transition shadow-lg group">
            <span class="text-[11px] uppercase tracking-wider text-stone-400 font-bold flex items-center justify-center gap-1">
              <i data-lucide="zap" class="w-3.5 h-3.5 text-amber-400"></i> Initiative
            </span>
            <div class="text-3xl font-black font-medieval text-stone-100 group-hover:text-amber-400 mt-1">
              ${formatModifier(derived.initiative)}
            </div>
            <span class="text-[10px] text-amber-400/80 mt-0.5 block">Click to Roll</span>
          </div>

          <!-- Speed -->
          <div class="p-4 rounded-2xl bg-stone-900 border ${speedAltered ? 'stat-card-altered' : 'border-stone-800'} text-center shadow-lg" ${speedAltered ? 'title="Altered — a condition or exhaustion has reduced your speed"' : ''}>
            <span class="text-[11px] uppercase tracking-wider text-stone-400 font-bold flex items-center justify-center gap-1">
              <i data-lucide="footprints" class="w-3.5 h-3.5 ${speedAltered ? 'stat-altered' : 'text-amber-400'}"></i> Speed
            </span>
            <div class="text-3xl font-black font-medieval ${speedAltered ? 'stat-altered' : 'text-stone-100'} mt-1">${derived.speed} <span class="text-sm font-normal text-stone-500">ft</span></div>
            ${speedAltered
              ? '<span class="stat-altered-tag text-[10px] mt-1.5">Altered by conditions</span>'
              : '<span class="text-[10px] text-stone-500 mt-0.5 block">Per combat turn</span>'}
          </div>

          <!-- Proficiency Bonus -->
          <div class="p-4 rounded-2xl bg-stone-900 border border-stone-800 text-center shadow-lg">
            <span class="text-[11px] uppercase tracking-wider text-stone-400 font-bold flex items-center justify-center gap-1">
              <i data-lucide="award" class="w-3.5 h-3.5 text-amber-400"></i> Proficiency
            </span>
            <div class="text-3xl font-black font-medieval text-amber-400 mt-1">+${derived.profBonus}</div>
            <span class="text-[10px] text-stone-500 mt-0.5 block">Level ${char.level} Bonus</span>
          </div>

        </div>

        <!-- 6 Ability Score Cards with Roll buttons -->
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          ${['str', 'dex', 'con', 'int', 'wis', 'cha'].map(statKey => {
            const score = derived.finalAbilities[statKey];
            const mod = derived.abilityMods[statKey];
            const save = derived.savingThrows[statKey];
            const statLabels = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };

            return `
              <div class="p-3.5 rounded-xl bg-stone-900 border border-stone-800 flex flex-col justify-between text-center shadow">
                <div>
                  <span class="text-xs uppercase tracking-wider text-stone-400 font-bold block">${statLabels[statKey]}</span>
                  <div class="text-2xl font-black font-medieval text-amber-400 my-1">${formatModifier(mod)}</div>
                  <span class="text-xs text-stone-500">Score: ${score}</span>
                </div>

                <div class="mt-3 pt-2.5 border-t border-stone-800/80 flex flex-col gap-1.5">
                  <button class="roll-check-btn text-[11px] py-1 px-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 transition font-medium" data-stat="${statKey}" data-mod="${mod}" data-name="${statLabels[statKey]} Check">
                    Roll Check
                  </button>
                  <button class="roll-save-btn text-[10px] py-1 px-2 rounded-lg transition font-semibold flex items-center justify-center gap-1 ${save.isProficient ? 'bg-amber-950/40 text-amber-300 border border-amber-800/40' : 'bg-stone-800/50 text-stone-400 hover:text-stone-200'}" data-stat="${statKey}" data-mod="${save.bonus}" data-name="${statLabels[statKey]} Save">
                    ${save.isProficient ? '★' : ''} Save: ${formatModifier(save.bonus)}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Sheet body: vertical side tabs + content -->
        <div class="flex flex-col lg:flex-row gap-4 items-start">
          <!-- Vertical side tab list -->
          <div class="w-full lg:w-56 shrink-0 lg:sticky lg:top-24">
            <div class="flex flex-col gap-2 text-sm">
              <button class="sheet-tab-btn active w-full text-left px-4 py-2.5 rounded-xl font-bold transition ${this.activeTab === 'combat' ? 'bg-amber-600 text-stone-950 shadow' : 'bg-stone-900 text-stone-400 hover:text-stone-200'}" data-tab="combat">
                Attacks &amp; Combat
              </button>
              <button class="sheet-tab-btn w-full text-left px-4 py-2.5 rounded-xl font-bold transition ${this.activeTab === 'skills' ? 'bg-amber-600 text-stone-950 shadow' : 'bg-stone-900 text-stone-400 hover:text-stone-200'}" data-tab="skills">
                Skills (18)
              </button>
              ${hasSpellsNow ? `
                <button class="sheet-tab-btn w-full text-left px-4 py-2.5 rounded-xl font-bold transition ${this.activeTab === 'spells' ? 'bg-amber-600 text-stone-950 shadow' : 'bg-stone-900 text-stone-400 hover:text-stone-200'}" data-tab="spells">
                  Spellcasting
                </button>
              ` : ''}
              <button class="sheet-tab-btn w-full text-left px-4 py-2.5 rounded-xl font-bold transition ${this.activeTab === 'features' ? 'bg-amber-600 text-stone-950 shadow' : 'bg-stone-900 text-stone-400 hover:text-stone-200'}" data-tab="features">
                Features &amp; Traits
              </button>
              <button class="sheet-tab-btn w-full text-left px-4 py-2.5 rounded-xl font-bold transition ${this.activeTab === 'notes' ? 'bg-amber-600 text-stone-950 shadow' : 'bg-stone-900 text-stone-400 hover:text-stone-200'}" data-tab="notes">
                Notes (${myNotesCount})
              </button>
              <button class="sheet-tab-btn w-full text-left px-4 py-2.5 rounded-xl font-bold transition ${this.activeTab === 'bio' ? 'bg-amber-600 text-stone-950 shadow' : 'bg-stone-900 text-stone-400 hover:text-stone-200'}" data-tab="bio">
                Inventory &amp; Backstory
              </button>
            </div>
          </div>

          <!-- Tab Panes -->
          <div id="sheet-tab-content" class="flex-1 min-w-0 w-full">
            ${this.renderActiveTabContent(derived)}
          </div>
        </div>

      </div>
    `;

    this.bindEvents(derived);
    if (window.lucide) window.lucide.createIcons();
  }

  renderActiveTabContent(derived) {
    switch (this.activeTab) {
      case 'combat': return this.renderCombatTab(derived);
      case 'skills': return this.renderSkillsTab(derived);
      case 'spells': return this.renderSpellsTab(derived);
      case 'features': return this.renderFeaturesTab(derived);
      case 'notes': return this.renderNotesTab();
      case 'bio': return this.renderBioTab(derived);
      default: return '';
    }
  }

  // ✎ Notes tab: this hero's private journal. Notes written here are
  // tagged with the character automatically — they appear on the app's
  // main Notes page under their name — and the tab lists ONLY notes
  // tagged to this character.
  renderNotesTab() {
    const char = this.character;
    const mine = getNotes()
      .filter(n => n.characterId === char.id)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    const editing = this.editingNoteId ? mine.find(n => n.id === this.editingNoteId) : null;
    const fmt = (iso) => {
      try { return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
    };

    return `
      <div class="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-4">
        <!-- Composer: every note is auto-tagged to this hero -->
        <div class="p-4 rounded-xl bg-stone-900 border border-stone-800 space-y-2.5 xl:sticky xl:top-24 self-start">
          <h3 class="text-base font-bold font-medieval text-amber-300 flex items-center gap-1.5">
            <i data-lucide="feather" class="w-4 h-4"></i> ${editing ? 'Edit note' : 'Write a note'}
          </h3>
          <input id="sheet-note-title" placeholder="Title (optional)" maxlength="80" class="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-500" value="${editing ? (editing.title || '').replace(/"/g, '&quot;') : ''}">
          <textarea id="sheet-note-text" rows="5" placeholder="Session moments, loot, promises, secrets… saved to ${char.name}'s journal." class="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-500 resize-y">${editing ? (editing.text || '') : ''}</textarea>
          <div class="flex items-center gap-2">
            <button id="sheet-note-save-btn" class="flex-1 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition flex items-center justify-center gap-1.5 shadow">
              <i data-lucide="pen-line" class="w-3.5 h-3.5"></i> ${editing ? 'Save Changes' : 'Add Note'}
            </button>
            ${editing ? `<button id="sheet-note-cancel-btn" class="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold border border-stone-700 transition">Cancel</button>` : ''}
          </div>
          <p class="text-[10px] text-stone-500 leading-relaxed">Notes taken here are tagged to ${char.name} automatically and also show up on the main Notes page under their name.</p>
        </div>

        <!-- Only this hero's notes -->
        <div class="space-y-2.5">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-bold font-medieval text-amber-300 flex items-center gap-1.5">
              <i data-lucide="scroll-text" class="w-4 h-4"></i> ${char.name}'s Notes
            </h3>
            <span class="text-xs text-stone-500">${mine.length} note${mine.length === 1 ? '' : 's'}</span>
          </div>
          ${mine.length === 0 ? `
          <div class="p-8 rounded-xl bg-stone-900 border border-dashed border-stone-700 text-center space-y-1.5">
            <i data-lucide="feather" class="w-7 h-7 mx-auto text-stone-600"></i>
            <div class="text-sm font-bold text-stone-300">No notes for ${char.name} yet.</div>
            <div class="text-xs text-stone-500">Write the first one with the quill — it will also appear on the main Notes page under ${char.name}.</div>
          </div>
          ` : mine.map(n => `
          <div class="p-3.5 rounded-xl bg-stone-900 border border-stone-800 flex items-start gap-2.5">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                ${n.title ? `<span class="font-bold text-sm text-stone-100">${n.title}</span>` : `<span class="font-bold text-sm text-stone-400 italic">Untitled note</span>`}
                <span class="text-[10px] italic text-stone-500 whitespace-nowrap">${fmt(n.updatedAt)}</span>
              </div>
              <p class="mt-1 text-sm text-stone-300 leading-relaxed whitespace-pre-wrap">${n.text}</p>
            </div>
            <div class="flex flex-col gap-1 shrink-0">
              <button class="sheet-note-edit-btn p-1.5 rounded-lg text-stone-500 hover:text-amber-300 hover:bg-stone-800 transition" data-note-id="${n.id}" title="Edit">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
              <button class="sheet-note-delete-btn p-1.5 rounded-lg text-stone-500 hover:text-red-400 hover:bg-stone-800 transition" data-note-id="${n.id}" title="Delete">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Collapsible Armor & Shield manager for the Combat tab — every PHB
  // armor from the Equipment guide, each with its AC formula, cost,
  // stealth penalty, and Strength threshold. Equipping is one tap and
  // the AC card updates immediately.
  // ⚠ Conditions strip — always visible above the tabs, never buried
  // in a tab pane. Compact chips (hover for the one-line reminder, ✕ to
  // clear one), Clear All, and the Add Condition picker.
  renderConditionsPanel() {
    const char = this.character;
    // Exhaustion is level-based (1-6) and tracked on char.exhaustion;
    // a legacy 'exhaustion' entry in conditions counts as level 1.
    const hasLegacyExh = (char.conditions || []).includes('exhaustion');
    const exhaustion = Math.max(char.exhaustion || 0, hasLegacyExh ? 1 : 0);
    const active = (char.conditions || [])
      .filter(id => id !== 'exhaustion')
      .map(id => ({ id, c: CONDITIONS[id] }))
      .filter(x => x.c);
    const anyState = active.length > 0 || exhaustion > 0;

    return `
      <div class="p-3.5 rounded-2xl bg-stone-900 border ${anyState ? 'border-rose-700/40' : 'border-stone-800'} shadow-xl flex flex-wrap items-center gap-2">
        <span class="text-xs uppercase tracking-wider font-bold ${anyState ? 'text-rose-800' : 'text-stone-500'} flex items-center gap-1.5">
          <i data-lucide="activity" class="w-4 h-4"></i> Conditions
        </span>
        ${exhaustion > 0 ? `
        <button type="button" class="exh-chip-btn flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-700/40 text-rose-800 text-xs font-bold transition cursor-pointer" title="Level ${exhaustion}: ${exhaustionEffectText(exhaustion)} — tap to manage levels (a long rest removes one)">
          <i data-lucide="battery-low" class="w-3.5 h-3.5 text-rose-700 shrink-0"></i> Exhaustion ${exhaustion}
        </button>` : ''}
        ${anyState ? '' : `
          <span class="text-xs italic" style="color:#8b6f3a">${char.name} is fighting fit — nothing ails them.</span>
        `}
        ${active.map(({ id, c }) => `
          <span class="condition-chip-btn flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-lg bg-rose-500/15 border border-rose-700/40 text-rose-800 text-xs font-bold transition cursor-pointer hover:bg-rose-500/25" data-condition="${id}" title="Tap to read the full description">
            <i data-lucide="${c.icon}" class="w-3.5 h-3.5 text-rose-700 shrink-0"></i> ${c.name}
            <button class="condition-remove-btn p-0.5 rounded text-rose-800/70 hover:text-rose-900 transition shrink-0" data-condition="${id}" title="Remove — the effect has ended">
              <i data-lucide="x" class="w-3 h-3"></i>
            </button>
          </span>`).join('')}
        ${anyState ? `
        <button id="clear-conditions-btn" class="ml-auto p-1.5 rounded-lg bg-stone-800 hover:bg-red-500/15 border border-stone-700 hover:border-red-700/50 text-stone-600 hover:text-red-700 transition shrink-0" title="Clear all conditions and exhaustion" aria-label="Clear all conditions and exhaustion">
          <i data-lucide="eraser" class="w-3.5 h-3.5"></i>
        </button>` : '<span class="ml-auto"></span>'}
        <button id="add-condition-btn" class="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold transition flex items-center gap-1.5 shadow shrink-0" title="Browse every PHB condition, explained — rests never clear them; remove when the effect ends">
          <i data-lucide="plus" class="w-3.5 h-3.5"></i> Add Condition
        </button>
      </div>
    `;
  }

  // 📖 Condition detail — tap any strip chip to read the full PHB
  // description. The remove button lives in the footer opposite Done
  // (matching the item detail modal's layout).
  openConditionDetailModal(id) {
    const char = this.character;
    const c = CONDITIONS[id];
    if (!c) return;
    let host = document.getElementById('condition-detail-modal-root');
    if (host) host.remove();
    host = document.createElement('div');
    host.id = 'condition-detail-modal-root';
    document.body.appendChild(host);

    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-[70] backdrop-blur-md flex items-center justify-center p-4';
    backdrop.style.background = 'rgba(43,26,12,0.65)';
    host.appendChild(backdrop);
    const close = () => host.remove();
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

    const isActive = (char.conditions || []).includes(id);
    backdrop.innerHTML = `
      <div class="leather-panel rounded-2xl max-w-md w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">
        <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <i data-lucide="${c.icon}" class="w-6 h-6 on-parchment-crimson"></i>
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">${c.name}</h3>
              <p class="text-xs on-parchment-muted">${c.summary}</p>
            </div>
          </div>
          <button type="button" id="condition-detail-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="p-5 overflow-y-auto flex-1">
          <p class="text-sm text-stone-300 leading-relaxed">${c.description}</p>
          ${id === 'exhaustion' ? '' : ''}
        </div>
        <div class="leather-header px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          ${isActive ? `
          <button type="button" id="condition-detail-remove-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600/90 hover:bg-rose-600 text-white transition flex items-center gap-1.5 shrink-0" title="Remove this condition">
            <i data-lucide="x" class="w-3.5 h-3.5"></i> Remove
          </button>` : `<span class="text-[11px] on-parchment-muted mr-auto">Not currently active.</span>`}
          <button type="button" id="condition-detail-done-btn" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition shrink-0">Done</button>
        </div>
      </div>
    `;
    backdrop.querySelector('#condition-detail-close-btn')?.addEventListener('click', close);
    backdrop.querySelector('#condition-detail-done-btn')?.addEventListener('click', close);
    backdrop.querySelector('#condition-detail-remove-btn')?.addEventListener('click', () => {
      this.character.conditions = (this.character.conditions || []).filter(cond => cond !== id);
      this.save();
      close();
      this.render();
    });
  }

  // Add Condition picker: all fifteen PHB conditions, each fully
  // explained. Styled like the house modals (Add Weapon, Edit Name) —
  // warm brown blur backdrop, leather panel, parchment header. Tap a
  // card to toggle it on/off; the card updates in place and the
  // badges on the sheet behind refresh live.
  openAddConditionModal() {
    const char = this.character;
    let host = document.getElementById('add-condition-modal-root');
    if (host) host.remove();
    host = document.createElement('div');
    host.id = 'add-condition-modal-root';
    document.body.appendChild(host);

    const active = char.conditions || [];
    const card = (id, c) => {
      const isActive = active.includes(id);
      return `
        <button type="button" class="condition-pick-card p-3 rounded-xl border text-left transition ${isActive ? 'border-rose-600/50 bg-rose-500/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}" data-condition="${id}">
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-sm text-stone-100 flex items-center gap-1.5">
              <i data-lucide="${c.icon}" class="w-4 h-4 ${isActive ? 'text-rose-700' : 'text-amber-400'}"></i> ${c.name}
            </span>
            <span class="condition-active-tag text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${isActive ? 'is-active bg-rose-700 border border-rose-800 shadow-sm' : 'bg-stone-800 text-stone-500'}">${isActive ? '✓ Active' : 'Add'}</span>
          </div>
          <div class="text-[11px] text-stone-400 mt-1.5 leading-relaxed">${c.description}</div>
        </button>
      `;
    };

    // Exhaustion is level-based (1-6): tap a level to set it, tap the
    // current level again to clear. A div (not a button) so the level
    // buttons can nest inside.
    const exhaustionCard = (c) => {
      const hasLegacy = (char.conditions || []).includes('exhaustion');
      const level = Math.max(char.exhaustion || 0, hasLegacy ? 1 : 0);
      return `
        <div class="condition-pick-card p-3 rounded-xl border text-left transition ${level ? 'border-rose-600/50 bg-rose-500/10' : 'bg-stone-950 border-stone-800 hover:border-stone-600'}" data-condition="exhaustion">
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-sm text-stone-100 flex items-center gap-1.5">
              <i data-lucide="battery-low" class="w-4 h-4 text-rose-400"></i> Exhaustion
            </span>
            <span class="condition-active-tag text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${level ? 'is-active bg-rose-700 border border-rose-800 shadow-sm' : 'bg-stone-800 text-stone-500'}">${level ? 'Level ' + level : 'Add'}</span>
          </div>
          <div class="text-[11px] text-stone-400 mt-1.5 leading-relaxed">${c.description}</div>
          <div class="flex flex-wrap items-center gap-1.5 mt-2.5 pt-2.5" style="border-top:1px dotted rgba(92,58,33,0.35)">
            <span class="text-[10px] font-bold uppercase tracking-wider text-stone-500">Level</span>
            ${[1, 2, 3, 4, 5, 6].map(l => `
            <button type="button" class="exh-level-btn px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${level === l ? 'bg-rose-600 text-white' : 'bg-stone-800 border border-stone-700 text-stone-500 hover:border-rose-700/50'}" data-exh-level="${l}" title="${l}. ${EXHAUSTION_LEVEL_EFFECTS[l - 1]}${l > 1 ? ' (plus everything above it)' : ''}">${l}</button>`).join('')}
          </div>
        </div>
      `;
    };

    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-[70] backdrop-blur-md flex items-center justify-center p-4';
    backdrop.style.background = 'rgba(43,26,12,0.65)';
    backdrop.innerHTML = `
      <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">
        <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <i data-lucide="activity" class="w-6 h-6 on-parchment-crimson"></i>
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">Add a Condition</h3>
              <p class="text-xs on-parchment-muted">Every PHB condition, explained — tap a card to apply or remove it.</p>
            </div>
          </div>
          <button type="button" id="condition-modal-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="p-5 overflow-y-auto flex-1">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${Object.entries(CONDITIONS).map(([id, c]) => id === 'exhaustion' ? exhaustionCard(c) : card(id, c)).join('')}
          </div>
        </div>
        <div class="leather-header px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <span class="text-[11px] on-parchment-muted">Rests never clear conditions — remove a badge when its effect ends. Full rules: Rules Cheat Sheet → Conditions.</span>
          <button type="button" id="condition-modal-done-btn" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition shrink-0">Done</button>
        </div>
      </div>
    `;
    host.appendChild(backdrop);
    if (window.lucide) window.lucide.createIcons();

    const close = () => host.remove();
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    backdrop.querySelector('#condition-modal-close-btn')?.addEventListener('click', close);
    backdrop.querySelector('#condition-modal-done-btn')?.addEventListener('click', close);

    backdrop.querySelectorAll('.condition-pick-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-condition');
        // Exhaustion manages its own levels via its inner buttons.
        if (id === 'exhaustion') return;
        char.conditions = char.conditions || [];
        const i = char.conditions.indexOf(id);
        const nowActive = i < 0;
        if (nowActive) char.conditions.push(id);
        else char.conditions.splice(i, 1);
        this.save();

        // Update the tapped card in place — no re-animation — and
        // refresh the badges on the sheet behind the overlay.
        btn.classList.toggle('border-rose-600/50', nowActive);
        btn.classList.toggle('bg-rose-500/10', nowActive);
        btn.classList.toggle('border-stone-800', !nowActive);
        btn.classList.toggle('bg-stone-900', !nowActive);
        btn.classList.toggle('hover:border-stone-700', !nowActive);
        const tag = btn.querySelector('.condition-active-tag');
        if (tag) {
          tag.textContent = nowActive ? '✓ Active' : 'Add';
          tag.className = `condition-active-tag text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${nowActive ? 'is-active bg-rose-700 border border-rose-800 shadow-sm' : 'bg-stone-800 text-stone-500'}`;
        }
        const iconEl = btn.querySelector('svg');
        if (iconEl) iconEl.classList.toggle('text-rose-700', nowActive);
        this.render();
      });
    });

    // Exhaustion level buttons: tap a level to set it, tap the current
    // level again to clear. Card refreshes in place — no re-animation.
    host.querySelectorAll('.exh-level-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const l = parseInt(btn.getAttribute('data-exh-level'), 10) || 0;
        const hasLegacy = (char.conditions || []).includes('exhaustion');
        const cur = Math.max(char.exhaustion || 0, hasLegacy ? 1 : 0);
        char.exhaustion = (cur === l) ? 0 : l;
        if (hasLegacy) char.conditions = char.conditions.filter(other => other !== 'exhaustion');
        applyExhaustionDeath(char);
        this.save();
        this.render();
        const cardEl = host.querySelector('.condition-pick-card[data-condition="exhaustion"]');
        if (cardEl) {
          const lvl = char.exhaustion || 0;
          cardEl.className = `condition-pick-card p-3 rounded-xl border text-left transition ${lvl ? 'border-rose-600/50 bg-rose-500/10' : 'bg-stone-950 border-stone-800 hover:border-stone-600'}`;
          cardEl.querySelectorAll('.exh-level-btn').forEach(b => {
            const bl = parseInt(b.getAttribute('data-exh-level'), 10);
            b.className = `exh-level-btn px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${lvl === bl ? 'bg-rose-600 text-white' : 'bg-stone-800 border border-stone-700 text-stone-500 hover:border-rose-700/50'}`;
          });
          const tag = cardEl.querySelector('.condition-active-tag');
          if (tag) {
            tag.textContent = lvl ? 'Level ' + lvl : 'Add';
            tag.className = `condition-active-tag text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${lvl ? 'is-active bg-rose-700 border border-rose-800 shadow-sm' : 'bg-stone-800 text-stone-500'}`;
          }
        }
      });
    });
  }

  // 🛡️ Equip Armor — house-style picker, same shell as Equip Weapon.
  // Every PHB armor grouped by tier, locked to the class's training
  // (druids refuse metal, Mountain Dwarves train regardless of class),
  // plus the shield slot. Tapping a row equips or removes it and the
  // sheet behind refreshes live; Done closes.
  openEquipArmorModal() {
    const char = this.character;
    let host = document.getElementById('equip-armor-modal-root');
    if (host) host.remove();
    host = document.createElement('div');
    host.id = 'equip-armor-modal-root';
    document.body.appendChild(host);

    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-[70] backdrop-blur-md flex items-center justify-center p-4';
    backdrop.style.background = 'rgba(43,26,12,0.65)';
    host.appendChild(backdrop);
    const close = () => host.remove();
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

    backdrop.innerHTML = `
      <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">
        <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <i data-lucide="shield" class="w-6 h-6 on-parchment-crimson"></i>
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">🛡️ Equip Armor for ${char.name}</h3>
              <p class="text-xs on-parchment-muted">Your class's training decides what you can wear — locked rows aren't yours to take.</p>
            </div>
          </div>
          <button type="button" id="equip-armor-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div id="equip-armor-list" class="p-5 overflow-y-auto flex-1 space-y-4"></div>
        <div class="leather-header px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <span class="text-[11px] on-parchment-muted">No 2014 race restricts armor — but Mountain Dwarves train with light &amp; medium, and druids refuse metal.</span>
          <button type="button" id="equip-armor-done-btn" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition shrink-0">Done</button>
        </div>
      </div>
    `;
    backdrop.querySelector('#equip-armor-close-btn')?.addEventListener('click', close);
    backdrop.querySelector('#equip-armor-done-btn')?.addEventListener('click', close);

    const renderRows = () => {
      const heroClass = (CLASSES[char.classId] || {}).name || 'This class';
      const training = armorTrainingNote(char.classId);
      const canShield = canEquipArmor(char.classId, char.classId === 'druid' ? 'Wooden Shield' : 'Shield', true, char.subraceId);
      const shieldIllegal = char.hasShield && !canShield;
      const strScore = (calculateDerivedStats(char).finalAbilities.str) || 10;

      const acFormulaText = (a) => {
        if (a.type === 'light') return `${a.baseAC} + DEX`;
        if (a.type === 'medium') return `${a.baseAC} + DEX (max +2)`;
        return `${a.baseAC}`;
      };

      const row = (key, a) => {
        const isCurrent = char.equippedArmor === key;
        const allowed = canEquipArmor(char.classId, key, false, char.subraceId);
        const strWarning = a.minStr && strScore < a.minStr;
        const lockNote = char.classId === 'druid' && (a.type === 'medium' || a.type === 'heavy') && a.name !== 'Hide'
          ? '🔒 Druids refuse armor made of metal.'
          : `🔒 ${heroClass}s aren't trained with ${a.type} armor.`;
        return `
          <div class="p-2.5 rounded-lg border flex items-center gap-2 transition ${isCurrent ? 'border-emerald-600/60 bg-emerald-500/10' : allowed ? 'border-stone-800 bg-stone-900 hover:border-stone-700' : 'border-red-700/30 bg-stone-900'}">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="font-bold text-sm text-stone-100">${isFavorite('item', key) ? '★ ' : ''}${a.name}</span>
                <span class="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/15 border border-amber-600/30 text-amber-800 shrink-0">${a.type}</span>
              </div>
              <div class="text-xs text-stone-300 mt-0.5">
                AC ${acFormulaText(a)} • ${a.cost}
                ${a.stealthDisadv ? ' • <span class="text-rose-700 font-semibold">Stealth ⚠</span>' : ''}
                ${a.minStr ? ` • STR ${a.minStr}+` : ''}
              </div>
              ${isCurrent && strWarning ? `<div class="text-xs text-rose-700 font-semibold mt-1">⚠ Below the Strength ${a.minStr} threshold — your speed drops by 10 feet.</div>` : ''}
              ${!allowed ? `<div class="text-xs text-rose-700 font-semibold mt-1">${lockNote}</div>` : ''}
            </div>
            ${allowed ? `
            <button type="button" class="armor-pick-btn px-2.5 py-1 rounded-lg text-[11px] font-bold transition shrink-0 ${isCurrent ? 'bg-rose-600 hover:bg-rose-500 text-white' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}" data-armor-key="${key}">
              ${isCurrent ? '✕ Remove' : '+ Equip'}
            </button>
            ` : `
            <span class="px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 bg-red-500/10 border border-red-700/40 text-red-800">🔒 Locked</span>
            `}
          </div>
        `;
      };

      const groups = [
        { label: 'Light Armor — full DEX bonus', type: 'light' },
        { label: 'Medium Armor — DEX capped at +2', type: 'medium' },
        { label: 'Heavy Armor — flat AC, no DEX', type: 'heavy' }
      ];

      const list = backdrop.querySelector('#equip-armor-list');
      list.innerHTML = `
        <p class="text-[11px] text-stone-400 leading-relaxed">${training}${char.subraceId === 'mountain-dwarf' ? ' Dwarven Armor Training: light &amp; medium armor are yours regardless of class.' : ''}</p>

        <div>
          <div class="text-[11px] uppercase tracking-wider text-stone-400 font-bold mb-1.5">Currently worn</div>
          <div class="p-2.5 rounded-lg border flex items-center gap-2 transition ${!char.equippedArmor ? 'border-emerald-600/60 bg-emerald-500/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2"><span class="font-bold text-xs text-stone-100">Unarmored</span></div>
              <div class="text-[11px] text-stone-400 mt-0.5">AC 10 + DEX • free — no proficiency needed</div>
            </div>
            ${!char.equippedArmor
              ? `<span class="px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 bg-emerald-600 text-white">✓ Equipped</span>`
              : `<button type="button" class="armor-pick-btn px-2.5 py-1 rounded-lg text-[11px] font-bold transition shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white" data-armor-key="">+ Equip</button>`}
          </div>
        </div>

        ${groups.map(g => `
          <div>
            <div class="text-[11px] uppercase tracking-wider text-stone-400 font-bold mb-1.5">${g.label}</div>
            <div class="space-y-1.5">
              ${Object.entries(ARMOR).filter(([, a]) => a.type === g.type)
                .sort(([ka, a], [kb, b]) => (Number(isFavorite('item', kb)) - Number(isFavorite('item', ka))) || a.name.localeCompare(b.name))
                .map(([key, a]) => row(key, a)).join('')}
            </div>
          </div>
        `).join('')}

        <div class="pt-1">
          <div class="text-[11px] uppercase tracking-wider text-stone-400 font-bold mb-1.5">Shield</div>
          <div class="p-2.5 rounded-lg border flex items-center gap-2 transition ${char.hasShield ? 'border-emerald-600/60 bg-emerald-500/10' : 'border-stone-800 bg-stone-900'}">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2"><span class="font-bold text-xs text-stone-100">${char.classId === 'druid' ? 'Wooden Shield' : 'Shield'}</span></div>
              <div class="text-xs text-stone-300 mt-0.5">+2 AC • occupies one hand • 10 gp${char.classId === 'druid' ? ' — wood, so a druid will carry it' : ''}</div>
              ${shieldIllegal ? `<div class="text-xs text-rose-700 font-semibold mt-1">⚠ ${heroClass}s don't train with shields — tap to remove.</div>` : ''}
            </div>
            ${canShield || char.hasShield ? `
            <button type="button" class="armor-shield-btn px-2.5 py-1 rounded-lg text-[11px] font-bold transition shrink-0 ${char.hasShield ? 'bg-rose-600 hover:bg-rose-500 text-white' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}">
              ${char.hasShield ? (shieldIllegal ? '✕ Remove (not trained)' : '✕ Remove') : '+ Equip Shield'}
            </button>
            ` : `
            <span class="px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 bg-red-500/10 border border-red-700/40 text-red-800" title="${training}">🔒 Locked</span>
            `}
          </div>
        </div>
      `;

      list.querySelectorAll('.armor-pick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-armor-key') || '';
          // Tapping the worn piece removes it; anything else equips.
          char.equippedArmor = (char.equippedArmor === key) ? null : (key || null);
          this.save();
          this.render();
          renderRows();
        });
      });
      list.querySelector('.armor-shield-btn')?.addEventListener('click', () => {
        char.hasShield = !char.hasShield;
        this.save();
        this.render();
        renderRows();
      });
    };
    renderRows();
  }

  // 💰 Add Coins — house-style purse manager. Each denomination gets
  // instant tap-to-adjust steppers, plus ONE Convert-all button that
  // climbs every whole coin upward (copper → silver, then silver →
  // gold; PHB: 1 gp = 10 sp = 100 cp). Nothing is ever automatic —
  // every tap saves and refreshes the chips behind.
  openAddCoinsModal() {
    const char = this.character;
    // Normalize the purse on open: legacy heroes without a stored
    // currency object start at the classic 10 gp, real values win.
    char.currency = { gp: 10, sp: 0, cp: 0, ...(char.currency || {}) };
    let host = document.getElementById('add-coins-modal-root');
    if (host) host.remove();
    host = document.createElement('div');
    host.id = 'add-coins-modal-root';
    document.body.appendChild(host);

    const DENOMS = [
      { key: 'gp', name: 'Gold', steps: [-100, -50, -10, -1, 1, 10, 50, 100] },
      { key: 'sp', name: 'Silver', steps: [-10, -1, 1, 10, 50] },
      { key: 'cp', name: 'Copper', steps: [-10, -1, 1, 10, 50] }
    ];
    const balanceOf = (k) => parseInt(char.currency[k], 10) || 0;
    // Convert-all is possible whenever any whole coin can climb.
    const canConvert = () => balanceOf('sp') >= 10 || balanceOf('cp') >= 10;

    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-[70] backdrop-blur-md flex items-center justify-center p-4';
    backdrop.style.background = 'rgba(43,26,12,0.65)';
    host.appendChild(backdrop);
    const close = () => host.remove();
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

    backdrop.innerHTML = `
      <div class="leather-panel rounded-2xl max-w-md w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">
        <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <i data-lucide="coins" class="w-6 h-6 on-parchment-crimson"></i>
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">💰 Coin Purse — ${char.name}</h3>
              <p class="text-xs on-parchment-muted">Tap to add loot, spend it, or convert change — every tap saves instantly.</p>
            </div>
          </div>
          <button type="button" id="add-coins-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div id="add-coins-list" class="p-5 overflow-y-auto flex-1 space-y-3"></div>
        <div class="leather-header px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <span class="text-[11px] on-parchment-muted">1 gp = 10 sp &amp; 1 sp = 10 cp — conversion is one tap away, never automatic.</span>
          <button type="button" id="add-coins-done-btn" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition shrink-0">Done</button>
        </div>
      </div>
    `;
    backdrop.querySelector('#add-coins-close-btn')?.addEventListener('click', close);
    backdrop.querySelector('#add-coins-done-btn')?.addEventListener('click', close);

    const renderRows = () => {
      const list = backdrop.querySelector('#add-coins-list');
      const ok = canConvert();
      list.innerHTML = DENOMS.map(d => `
        <div class="p-3.5 rounded-xl bg-stone-900 border border-stone-800">
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-sm text-stone-100">${d.name} <span class="text-xs text-stone-500 font-normal">(${d.key})</span></span>
            <span class="text-2xl font-black font-medieval text-amber-800">${balanceOf(d.key)}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 mt-2.5">
            ${d.steps.map(n => `
            <button type="button" class="coin-adjust-btn px-2.5 py-1 rounded-lg text-[11px] font-bold transition shrink-0 ${n < 0 ? 'bg-rose-600 hover:bg-rose-500 text-white' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}" data-coin="${d.key}" data-delta="${n}">
              ${n > 0 ? '+' : ''}${n}
            </button>`).join('')}
          </div>
        </div>
      `).join('') + `
        <button type="button" class="coin-convert-btn w-full p-2.5 rounded-xl text-xs font-bold transition ${ok ? 'bg-amber-500/20 border border-amber-600/40 text-amber-800 hover:bg-amber-500/30' : 'bg-stone-500/20 border border-stone-600/30 text-stone-500 cursor-not-allowed'}" data-convert="convert-all" ${ok ? '' : 'disabled title="Nothing to convert yet — you need at least 10 sp or 10 cp"'}>
          ⇅ Convert all spare change into Gold — copper climbs to silver, silver to gold
        </button>
      `;

      list.querySelectorAll('.coin-adjust-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const coin = btn.getAttribute('data-coin');
          const delta = parseInt(btn.getAttribute('data-delta'), 10) || 0;
          // Spending can never drop the purse below zero.
          char.currency[coin] = Math.max(0, balanceOf(coin) + delta);
          this.save();
          renderRows();
          // Refresh the Coin Purse chips on the sheet behind the overlay.
          this.render();
        });
      });
      list.querySelector('.coin-convert-btn')?.addEventListener('click', () => {
        // One tap: copper climbs to silver, then every whole silver
        // climbs to gold (PHB: 1 gp = 10 sp = 100 cp).
        const take = (k, n) => { char.currency[k] = Math.max(0, balanceOf(k) - n); };
        const give = (k, n) => { char.currency[k] = balanceOf(k) + n; };
        const s = Math.floor(balanceOf('cp') / 10);
        take('cp', s * 10); give('sp', s);
        const g = Math.floor(balanceOf('sp') / 10);
        take('sp', g * 10); give('gp', g);
        this.save();
        renderRows();
        this.render();
      });
    };
    renderRows();
  }

  // 🎒 Add Item — house-style backpack stuffer. Free text for any loot
  // the hero picks up — with an offer to describe the find — plus
  // one-tap cards for every piece of PHB adventuring gear. Taps save
  // instantly and refresh the chips on the sheet behind.
  openAddItemModal() {
    const char = this.character;
    let host = document.getElementById('add-item-modal-root');
    if (host) host.remove();
    host = document.createElement('div');
    host.id = 'add-item-modal-root';
    document.body.appendChild(host);

    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-[70] backdrop-blur-md flex items-center justify-center p-4';
    backdrop.style.background = 'rgba(43,26,12,0.65)';
    host.appendChild(backdrop);
    const close = () => host.remove();
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

    backdrop.innerHTML = `
      <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">
        <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <i data-lucide="backpack" class="w-6 h-6 on-parchment-crimson"></i>
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">🎒 Add to ${char.name}'s Backpack</h3>
              <p class="text-xs on-parchment-muted">Tap a gear card to pack it, or type anything the party loots.</p>
            </div>
          </div>
          <button type="button" id="add-item-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="p-5 overflow-y-auto flex-1 space-y-4">
          <!-- Static custom-loot section: never rebuilt, so drafts survive gear taps -->
          <div class="space-y-2">
            <div class="text-[11px] uppercase tracking-wider text-stone-500 font-bold">Custom loot or pickup</div>
            <div class="flex items-center gap-2">
              <input id="custom-item-input" class="flex-1 bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-500" placeholder="Anything your hero picks up…" maxlength="60">
              <button type="button" id="custom-item-add-btn" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shrink-0">Add</button>
            </div>
            <p id="custom-item-hint" class="text-[11px] text-rose-700 font-semibold min-h-[1rem]"></p>
            <div id="custom-desc-offer" class="hidden p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-600/40 space-y-2">
              <p id="custom-desc-offer-text" class="text-xs text-stone-300"></p>
              <div class="flex items-center gap-2">
                <button type="button" id="custom-desc-yes-btn" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition">Add a description</button>
                <button type="button" id="custom-desc-no-btn" class="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold border border-stone-700 transition">No thanks</button>
              </div>
            </div>
            <div id="custom-desc-editor" class="hidden space-y-2">
              <div id="custom-desc-label" class="text-[11px] uppercase tracking-wider text-stone-500 font-bold"></div>
              <textarea id="custom-desc-input" rows="3" class="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-500 resize-y" placeholder="What is it? Where did it come from? What does it do?"></textarea>
              <button type="button" id="custom-desc-save-btn" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition">Save Description</button>
            </div>
          </div>
          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="text-[11px] uppercase tracking-wider text-stone-500 font-bold">Adventuring gear — tap to pack</div>
              <span id="gear-search-count" class="text-[10px] text-stone-500"></span>
            </div>
            <input id="gear-search" class="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-amber-500" placeholder="Search the gear list — torches, rope, potions, light…">
            <div id="gear-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-1.5"></div>
          </div>
        </div>
        <div class="leather-header px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <span class="text-[11px] on-parchment-muted">Prices come from the PHB gear list — what's in stock is your DM's call.</span>
          <button type="button" id="add-item-done-btn" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition shrink-0">Done</button>
        </div>
      </div>
    `;
    backdrop.querySelector('#add-item-close-btn')?.addEventListener('click', close);
    backdrop.querySelector('#add-item-done-btn')?.addEventListener('click', close);

    // Stack-aware add: ammo merges as whole bundles (units), other
    // items merge as copies. Coins, weapons, and armor are politely
    // refused — each has a home of its own.
    const addItem = (name) => {
      const items = normalizeInventory(char.inventory);
      const ex = items.find(m => m.name === name);
      if (ex) ex.qty += AMMUNITION[name] || 1;
      else items.push({ name, qty: AMMUNITION[name] || 1, important: false });
      char.inventory = items;
      this.save();
      renderRows();
      this.render();
    };

    const renderRows = () => {
      const grid = backdrop.querySelector('#gear-grid');
      const items = normalizeInventory(char.inventory);
      const count = (name) => {
        const m = items.find(x => x.name === name);
        return m ? (m.qty || 0) : 0;
      };
      grid.innerHTML = Object.entries(GEAR).map(([name, g]) => {
        const n = count(name);
        return `
        <button type="button" class="gear-pick-btn p-2.5 rounded-lg border text-left transition ${n ? 'border-emerald-600/50 bg-emerald-500/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}" data-gear="${name}" data-search="${(name + ' ' + g.effect).toLowerCase()}">
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-xs text-stone-100 flex items-center gap-1.5">
              <i data-lucide="${itemIcon(name)}" class="w-3.5 h-3.5 text-amber-800 shrink-0"></i> ${ammoLabel(name)}
            </span>
            <span class="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${n ? 'bg-emerald-500/20 text-emerald-800' : 'bg-stone-800 text-stone-500'}">${n ? '×' + n + ' packed' : g.cost}</span>
          </div>
          <div class="text-[11px] text-stone-400 mt-1 leading-snug">${g.effect}</div>
        </button>`;
      }).join('');
      if (window.lucide) window.lucide.createIcons();
      grid.querySelectorAll('.gear-pick-btn').forEach(btn => {
        btn.addEventListener('click', () => addItem(btn.getAttribute('data-gear')));
      });
      applyGearSearch();
    };

    // Gear search: live filter over the 80-card list — matches names
    // AND descriptions, so "fire" finds torches, oil, and alchemist's
    // fire alike. Re-applied after every grid rebuild, and the count
    // stays honest.
    const gearSearch = backdrop.querySelector('#gear-search');
    const applyGearSearch = () => {
      const q = (gearSearch?.value || '').toLowerCase().trim();
      const cards = [...backdrop.querySelectorAll('.gear-pick-btn')];
      let visible = 0;
      cards.forEach(card => {
        const match = !q || (card.getAttribute('data-search') || '').includes(q);
        card.classList.toggle('hidden', !match);
        if (match) visible++;
      });
      const count = backdrop.querySelector('#gear-search-count');
      if (count) count.textContent = q ? (visible ? `${visible} of ${cards.length} match${visible === 1 ? '' : 'es'}` : 'no matches — type loot into the custom line instead') : '';
    };
    gearSearch?.addEventListener('input', applyGearSearch);

    // Custom loot flow: guards first, then pack it, then offer to
    // describe the freshly minted find.
    let pendingDescName = null;
    const offerEl = backdrop.querySelector('#custom-desc-offer');
    const editorEl = backdrop.querySelector('#custom-desc-editor');
    const hintEl = backdrop.querySelector('#custom-item-hint');
    const addCustom = () => {
      const input = backdrop.querySelector('#custom-item-input');
      const name = (input?.value || '').trim();
      if (hintEl) hintEl.textContent = '';
      offerEl?.classList.add('hidden');
      editorEl?.classList.add('hidden');
      if (!name) return;
      const clean = name.split(' (')[0].trim();
      if (WEAPONS[clean] || findArmorKeyByName(name)) {
        if (hintEl) hintEl.textContent = 'Weapons and armor equip through their own buttons — try Equip Weapon / Equip Armor.';
        return;
      }
      if (/\b\d+\s*(cp|sp|ep|gp|pp)\b/i.test(name) || /^\s*\d+\s+(gold|silver|copper|platinum|electrum)\s*(pieces|coins)?\s*$/i.test(name)) {
        if (hintEl) hintEl.textContent = 'That sounds like coins — use the Add Coins button to grow your purse instead.';
        return;
      }
      addItem(name);
      if (input) input.value = '';
      pendingDescName = name;
      const offerText = backdrop.querySelector('#custom-desc-offer-text');
      if (offerText) offerText.textContent = `Packed "${name}"! Would you like to add a description?`;
      offerEl?.classList.remove('hidden');
    };
    backdrop.querySelector('#custom-item-add-btn')?.addEventListener('click', addCustom);
    backdrop.querySelector('#custom-item-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addCustom(); }
    });
    backdrop.querySelector('#custom-desc-no-btn')?.addEventListener('click', () => {
      pendingDescName = null;
      offerEl?.classList.add('hidden');
    });
    backdrop.querySelector('#custom-desc-yes-btn')?.addEventListener('click', () => {
      if (!pendingDescName) return;
      offerEl?.classList.add('hidden');
      const label = backdrop.querySelector('#custom-desc-label');
      if (label) label.textContent = `Describe "${pendingDescName}" (optional)`;
      const ta = backdrop.querySelector('#custom-desc-input');
      if (ta) { ta.value = ''; ta.focus(); }
      editorEl?.classList.remove('hidden');
    });
    backdrop.querySelector('#custom-desc-save-btn')?.addEventListener('click', () => {
      if (!pendingDescName) return;
      const text = (backdrop.querySelector('#custom-desc-input')?.value || '').trim();
      const items = normalizeInventory(char.inventory);
      const target = items.find(x => x.name === pendingDescName);
      if (target) target.desc = text || null;
      char.inventory = items;
      this.save();
      pendingDescName = null;
      editorEl?.classList.add('hidden');
      renderRows();
      this.render();
    });
    renderRows();
  }

  // 🔍 Item detail — tap any pack chip to inspect it: the gear-list
  // description (or your own note), the ammo unit counter, the
  // important star, and removal all live here, keeping the chips clean.
  openItemDetailModal(name) {
    const char = this.character;
    let host = document.getElementById('item-detail-modal-root');
    if (host) host.remove();
    host = document.createElement('div');
    host.id = 'item-detail-modal-root';
    document.body.appendChild(host);

    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-[70] backdrop-blur-md flex items-center justify-center p-4';
    backdrop.style.background = 'rgba(43,26,12,0.65)';
    host.appendChild(backdrop);
    const close = () => host.remove();
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

    const isAmmo = !!AMMUNITION[name];
    const isTracked = isTrackedItem(name);
    const gear = GEAR[name];

    backdrop.innerHTML = `
      <div class="leather-panel rounded-2xl max-w-md w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">
        <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <i data-lucide="${itemIcon(name)}" class="w-6 h-6 on-parchment-crimson"></i>
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">${isAmmo ? ammoLabel(name) : name}</h3>
              <p class="text-xs on-parchment-muted">${isTracked ? (isAmmo ? 'Ammunition — the counter tracks every unit' : 'Food — each point of the counter is one day of rations') : gear ? gear.cost + (gear.weight ? ' • ' + gear.weight + ' lb.' : '') + ' • adventuring gear' : 'Custom loot'}</p>
            </div>
          </div>
          <button type="button" id="item-detail-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div id="item-detail-body" class="p-5 overflow-y-auto flex-1 space-y-4"></div>
        <div class="leather-header px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <button type="button" id="item-detail-remove-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600/90 hover:bg-rose-600 text-white transition flex items-center gap-1.5 shrink-0"></button>
          <span class="text-[11px] on-parchment-muted mr-auto">Everything saves the moment you tap.</span>
          <button type="button" id="item-detail-done-btn" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition shrink-0">Done</button>
        </div>
      </div>
    `;
    backdrop.querySelector('#item-detail-close-btn')?.addEventListener('click', close);
    backdrop.querySelector('#item-detail-done-btn')?.addEventListener('click', close);

    const mutate = (fn) => {
      const items = normalizeInventory(char.inventory);
      const target = items.find(x => x.name === name);
      if (target) fn(target);
      char.inventory = items.filter(x => (x.qty || 0) > 0);
      this.save();
      renderRows();
      this.render();
    };
    const renderRows = () => {
      const items = normalizeInventory(char.inventory);
      const it = items.find(x => x.name === name);
      if (!it) { close(); return; }
      const desc = it.desc || (gear ? gear.effect : null);
      const body = backdrop.querySelector('#item-detail-body');
      body.innerHTML = `
        ${desc
          ? `<p class="text-xs text-stone-400 leading-relaxed">${desc}</p>`
          : `<p class="text-xs text-stone-500 italic leading-relaxed">Your own loot — no rulebook entry, just the story you gave it.</p>`}
        ${isTracked ? `
        <div class="flex items-center justify-center gap-4 py-3.5 px-4 rounded-xl bg-stone-900 border border-stone-800">
          <button type="button" class="item-detail-adjust-btn px-4 py-2 rounded-xl text-lg font-bold bg-amber-500/15 border border-amber-700/30 text-amber-800 hover:bg-amber-500/25 transition" data-delta="-1">−</button>
          <span class="text-3xl font-black font-medieval text-amber-700 min-w-[3.5rem] text-center">${it.qty}</span>
          <button type="button" class="item-detail-adjust-btn px-4 py-2 rounded-xl text-lg font-bold bg-amber-500/15 border border-amber-700/30 text-amber-800 hover:bg-amber-500/25 transition" data-delta="1">+</button>
        </div>` : (it.qty > 1 ? `<p class="text-xs text-stone-500 text-center">You carry ×${it.qty} of these.</p>` : '')}
        <div class="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" id="item-detail-star-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${it.important ? 'bg-amber-500/20 border border-amber-600/40 text-amber-800' : 'bg-stone-900 border border-stone-800 text-stone-600 hover:border-stone-600'}">
            <i data-lucide="star" class="w-3.5 h-3.5 ${it.important ? 'fill-current' : ''}"></i> ${it.important ? 'Important — tap to unstar' : 'Mark as important'}
          </button>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
      body.querySelectorAll('.item-detail-adjust-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const delta = parseInt(btn.getAttribute('data-delta'), 10) || 0;
          mutate(t => { t.qty = Math.max(0, (t.qty || 0) + delta); });
        });
      });
      body.querySelector('#item-detail-star-btn')?.addEventListener('click', () => mutate(t => { t.important = !t.important; }));
      // Removal lives in the footer, far from the star: label refreshes
      // with the count, and onclick assignment keeps listeners from stacking.
      const removeBtn = backdrop.querySelector('#item-detail-remove-btn');
      if (removeBtn) {
        removeBtn.innerHTML = `<i data-lucide="x" class="w-3.5 h-3.5"></i> ${isTracked ? 'Discard all ' + it.qty : it.qty > 1 ? 'Remove one' : 'Remove'}`;
        if (window.lucide) window.lucide.createIcons();
        removeBtn.onclick = () => {
          if (isTracked) mutate(t => { t.qty = 0; });
          else mutate(t => { t.qty = (t.qty || 1) - 1; });
        };
      }
    };
    renderRows();
  }

  // 🔋 Exhaustion detail — tap the strip chip to manage levels. The big
  // -/+ counter moves the level; the ladder beneath shows every effect
  // at or below the current one, so the stakes stay readable.
  openExhaustionModal() {
    const char = this.character;
    let host = document.getElementById('exhaustion-modal-root');
    if (host) host.remove();
    host = document.createElement('div');
    host.id = 'exhaustion-modal-root';
    document.body.appendChild(host);

    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-[70] backdrop-blur-md flex items-center justify-center p-4';
    backdrop.style.background = 'rgba(43,26,12,0.65)';
    host.appendChild(backdrop);
    const close = () => host.remove();
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

    backdrop.innerHTML = `
      <div class="leather-panel rounded-2xl max-w-md w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">
        <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <i data-lucide="battery-low" class="w-6 h-6 on-parchment-crimson"></i>
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">Exhaustion — ${char.name}</h3>
              <p class="text-xs on-parchment-muted">Levels 1-6, each worse than the last.</p>
            </div>
          </div>
          <button type="button" id="exhaustion-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div id="exhaustion-body" class="p-5 overflow-y-auto flex-1 space-y-4"></div>
        <div class="leather-header px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <span class="text-[11px] on-parchment-muted">A long rest removes one level; a full day of rest with food and drink clears it all.</span>
          <button type="button" id="exhaustion-done-btn" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition shrink-0">Done</button>
        </div>
      </div>
    `;
    backdrop.querySelector('#exhaustion-close-btn')?.addEventListener('click', close);
    backdrop.querySelector('#exhaustion-done-btn')?.addEventListener('click', close);

    const currentLevel = () => {
      const hasLegacy = (char.conditions || []).includes('exhaustion');
      return Math.max(char.exhaustion || 0, hasLegacy ? 1 : 0);
    };
    const setLevel = (v) => {
      const hasLegacy = (char.conditions || []).includes('exhaustion');
      char.exhaustion = Math.max(0, Math.min(6, v));
      if (hasLegacy) char.conditions = char.conditions.filter(c => c !== 'exhaustion');
      applyExhaustionDeath(char);
      this.save();
      renderRows();
      this.render();
    };

    const renderRows = () => {
      const lvl = currentLevel();
      const body = backdrop.querySelector('#exhaustion-body');
      body.innerHTML = `
        <div class="flex items-center justify-center gap-4 py-3.5 px-4 rounded-xl bg-stone-900 border border-stone-800">
          <button type="button" class="exh-modal-adjust-btn px-4 py-2 rounded-xl text-lg font-bold bg-rose-500/15 border border-rose-700/30 text-rose-800 hover:bg-rose-500/25 transition" data-delta="-1" ${lvl <= 0 ? 'disabled' : ''} title="Recover one level">−</button>
          <span class="text-4xl font-black font-medieval ${lvl > 0 ? 'text-rose-800' : 'text-stone-500'} min-w-[2.5rem] text-center">${lvl}</span>
          <button type="button" class="exh-modal-adjust-btn px-4 py-2 rounded-xl text-lg font-bold bg-rose-500/15 border border-rose-700/30 text-rose-800 hover:bg-rose-500/25 transition" data-delta="1" ${lvl >= 6 ? 'disabled' : ''} title="Worsen one level (6 = death)">+</button>
        </div>
        <div class="space-y-1.5">
          ${EXHAUSTION_LEVEL_EFFECTS.map((effect, i) => {
            const l = i + 1;
            const active = l <= lvl;
            return `
            <div class="flex items-center gap-2.5 px-3 py-2 rounded-lg ${active ? 'bg-rose-500/10 border border-rose-700/30' : 'bg-stone-900 border border-stone-800 opacity-60'}">
              <span class="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${active ? 'bg-rose-600 text-white' : 'bg-stone-700 text-stone-400'}">${l}</span>
              <span class="text-xs font-bold ${active ? 'text-rose-800' : 'text-stone-500'}">${effect}</span>
            </div>`;
          }).join('')}
        </div>
      `;
      body.querySelectorAll('.exh-modal-adjust-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const delta = parseInt(btn.getAttribute('data-delta'), 10) || 0;
          setLevel(currentLevel() + delta);
        });
      });
    };
    renderRows();
  }

  // Add / remove weapons from the character's kit. Adding a weapon
  // equips it (it appears in the attacks list with live bonuses) AND
  // records it in the inventory. Every weapon from the Equipment
  // guide is listed, grouped and tagged with your class's proficiency.
  openAddWeaponModal() {
    const char = this.character;
    const charClass = CLASSES[char.classId];
    const profs = (charClass && charClass.weaponProficiencies) || [];
    const isProficientGroup = (cat) => profs.some(p => p.toLowerCase().includes(cat === 'simple' ? 'simple' : 'martial'));

    let host = document.getElementById('add-weapon-modal-root');
    if (!host) {
      host = document.createElement('div');
      host.id = 'add-weapon-modal-root';
      document.body.appendChild(host);
    }
    host.innerHTML = '';

    const backdrop = document.createElement('div');
    backdrop.className = 'fixed inset-0 z-[70] backdrop-blur-md flex items-center justify-center p-4';
    backdrop.style.background = 'rgba(43,26,12,0.65)';

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', onKey);
      backdrop.remove();
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    window.addEventListener('keydown', onKey);

    const groups = [
      { label: 'Simple Melee', cat: 'simple', type: 'melee' },
      { label: 'Simple Ranged', cat: 'simple', type: 'ranged' },
      { label: 'Martial Melee', cat: 'martial', type: 'melee' },
      { label: 'Martial Ranged', cat: 'martial', type: 'ranged' }
    ];

    const renderRows = () => {
      const owned = char.weapons || [];
      backdrop.innerHTML = `
        <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">
          <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <i data-lucide="sword" class="w-6 h-6 on-parchment-crimson"></i>
              <div>
                <h3 class="text-xl font-bold font-medieval on-parchment-crimson">⚔️ Equip Weapon for ${char.name}</h3>
                <p class="text-xs on-parchment-muted">Equips it for attacks and adds it to the inventory</p>
              </div>
            </div>
            <button type="button" id="add-weapon-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
              <i data-lucide="x" class="w-5 h-5"></i>
            </button>
          </div>
          <div class="p-5 overflow-y-auto flex-1 space-y-4">
            ${groups.map(g => {
              const list = Object.values(WEAPONS)
                .filter(w => w.category === g.cat && w.type === g.type)
                .sort((a, b) => (Number(isFavorite('item', b.name)) - Number(isFavorite('item', a.name))) || a.name.localeCompare(b.name));
              const prof = isProficientGroup(g.cat);
              return `
                <div>
                  <div class="flex items-center gap-2 mb-1.5">
                    <span class="text-[11px] uppercase tracking-wider text-stone-400 font-bold">${g.label}</span>
                    <span class="text-[10px] px-1.5 py-0.5 rounded font-bold ${prof ? 'bg-emerald-500/15 text-emerald-700 border border-emerald-600/40' : 'bg-rose-500/10 text-rose-700 border border-rose-600/40'}">${prof ? '✓ Proficient' : '⚠ Not proficient'}</span>
                  </div>
                  <div class="space-y-1.5">
                    ${list.map(w => {
                      const isOwned = owned.includes(w.name);
                      return `
                        <div class="p-2.5 rounded-lg border flex items-center gap-2 transition ${isOwned ? 'border-emerald-600/60 bg-emerald-500/10' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}">
                          <div class="min-w-0 flex-1">
                            <span class="font-bold text-xs text-stone-100">${isFavorite('item', w.name) ? '★ ' : ''}${w.name}</span>
                            <div class="text-[11px] text-stone-400 mt-0.5">
                              ${w.damage ? `Damage: <strong class="text-amber-700">${w.damage} ${w.damageType}</strong>` : '<strong class="text-rose-700">No damage — restrains on hit</strong>'}
                              ${(w.properties || []).length ? ` • ${w.properties.join(', ')}` : ''}
                            </div>
                          </div>
                          <button type="button" class="weapon-toggle-btn px-2.5 py-1 rounded-lg text-[11px] font-bold transition shrink-0 ${isOwned ? 'bg-rose-600 hover:bg-rose-500 text-white' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}" data-weapon="${w.name}">
                            ${isOwned ? '✕ Remove' : '+ Equip'}
                          </button>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="leather-header px-6 py-3 flex items-center justify-between gap-3">
            <span class="text-[11px] on-parchment-muted">Not proficient? You can still use the weapon — you just don't add your proficiency bonus to attacks with it.</span>
            <button type="button" id="add-weapon-done-btn" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition shrink-0">Done</button>
          </div>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
      backdrop.querySelector('#add-weapon-close-btn')?.addEventListener('click', close);
      backdrop.querySelector('#add-weapon-done-btn')?.addEventListener('click', close);
      backdrop.querySelectorAll('.weapon-toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const name = btn.getAttribute('data-weapon');
          const weapons = char.weapons || [];
          // Weapons are tracked by char.weapons only — the Backpack is
          // for gear and loot, never a second copy of your equipped kit.
          if (weapons.includes(name)) {
            char.weapons = weapons.filter(w => w !== name);
          } else {
            char.weapons = [...weapons, name];
          }
          this.save();
          this.render();
          renderRows();
        });
      });
    };

    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    host.appendChild(backdrop);
    renderRows();
  }

  renderCombatTab(derived) {
    return `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-base font-bold font-medieval text-amber-300">Equipped Weapons &amp; Attacks</h3>
          <span class="text-xs text-stone-400">Click any attack or damage to roll with modifiers • equip or swap weapons &amp; armor on the Inventory tab</span>
        </div>

        ${this.renderKiPanel(derived)}

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          ${derived.attacks.map(atk => `
            <div class="p-4 rounded-xl bg-stone-900 border border-stone-800 flex flex-col justify-between shadow">
              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <h4 class="font-bold text-base text-stone-100 font-medieval">${atk.name}</h4>
                  <span class="text-xs px-2 py-0.5 rounded bg-stone-800 text-stone-300">${atk.properties || 'Melee'}</span>
                </div>
                <div class="text-xs text-stone-400 mb-3">${atk.damage ? `Damage: <strong class="text-amber-300">${atk.damage}</strong>` : '<strong class="text-rose-700">Special — restrains instead of dealing damage</strong>'}</div>
              </div>

              <div class="grid grid-cols-2 gap-2 pt-2.5 border-t border-stone-800">
                <button class="roll-weapon-attack-btn px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition flex items-center justify-center gap-1 shadow" data-name="${atk.name} Attack" data-bonus="${atk.atkBonus}">
                  <i data-lucide="crosshair" class="w-3.5 h-3.5"></i> Attack (${formatModifier(atk.atkBonus)})
                </button>
                ${atk.damage ? (atk.damage.split(' ')[0].includes('d') ? `
                <button class="roll-weapon-dmg-btn px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold text-xs border border-stone-700 transition flex items-center justify-center gap-1" data-name="${atk.name} Damage" data-damage="${atk.damage}">
                  <i data-lucide="sword" class="w-3.5 h-3.5"></i> Damage
                </button>
                ` : `
                <div class="px-3 py-2 rounded-lg bg-stone-800 text-stone-400 text-[10px] font-bold border border-stone-700 flex items-center justify-center" title="Flat damage — no dice, it is always the listed amount.">Damage is constant — no roll</div>
                `) : `
                <div class="px-3 py-2 rounded-lg bg-stone-800 text-stone-500 text-[10px] font-bold border border-stone-700 flex items-center justify-center">No damage roll (special)</div>
                `}
              </div>
            </div>
          `).join('')}
        </div>

        <!-- Combat Actions Quick Reference Reminder -->
        <div class="p-4 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <i data-lucide="help-circle" class="w-5 h-5 text-amber-400"></i>
            <div>
              <div class="text-xs font-bold text-stone-200">Unsure what to do on your turn?</div>
              <div class="text-[11px] text-stone-400">Open the combat cheat sheet to review Dash, Disengage, Dodge, and Bonus Actions.</div>
            </div>
          </div>
          <button id="open-rules-from-combat-btn" class="px-3.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-400 text-xs font-semibold border border-stone-700 transition">
            View Actions
          </button>
        </div>
      </div>
    `;
  }

  // ✦ Ki Points (Monk, level 2+): the pool equals the Monk level.
  // A big numeric counter sits in the header, with the pip row as
  // the hands-on adjuster. Every tile carries its own plain-English
  // description right under its name — nothing important hides in a
  // hover tooltip — and one tap pays the Ki (Flurry of Blows even
  // rolls its two strikes). All Ki returns on a rest.
  renderKiPanel(derived) {
    const char = this.character;
    if (char.classId !== 'monk' || char.level < 2) return '';
    const d = derived || calculateDerivedStats(char);
    const maxKi = char.level;
    const kiSpent = Math.min(char.kiSpent || 0, maxKi);
    const kiAvailable = maxKi - kiSpent;
    // Martial Arts: unarmed strikes swing with DEX-or-STR and a die
    // that grows with level (1d4 → 1d6 at 5 → 1d8 at 11 → 1d10 at 17).
    const martialDie = char.level >= 17 ? 10 : char.level >= 11 ? 8 : char.level >= 5 ? 6 : 4;
    const atkMod = Math.max(d.abilityMods.str, d.abilityMods.dex);
    const unarmedAtk = d.profBonus + atkMod;
    const kiSaveDC = 8 + d.profBonus + d.abilityMods.wis;

    const rollCls = 'bg-amber-500/15 border-amber-600/50 text-amber-400 hover:bg-amber-500/25';
    const spendCls = 'bg-purple-500/15 border-purple-500/50 text-purple-400 hover:bg-purple-500/25';
    const offCls = 'bg-stone-900 border-stone-800 text-stone-500 cursor-not-allowed';
    // Two-line tile: bold name + plain-English effect beneath it.
    const tile = (kind, name, sub, cost, action, desc) => {
      const off = kind === 'spend' && kiAvailable < cost;
      return `
        <button class="${kind === 'spend' ? 'ki-spend-btn' : 'ki-roll-btn'} p-3 rounded-xl border transition text-left leading-snug ${off ? offCls : (kind === 'spend' ? spendCls : rollCls)}" ${kind === 'spend' ? `data-ki-cost="${cost}" data-ki-action="${action || ''}"` : `data-ki-roll="${action}"`} title="${off ? `Not enough Ki (${cost} needed) — finish a Short or Long Rest to regain points. ` : ''}${desc}">
          <span class="font-bold text-sm block">${name}${cost ? ` <span class="font-black ${off ? '' : 'text-purple-400'}">— ${cost} Ki</span>` : ''}</span>
          <span class="text-xs block ${off ? 'text-stone-600' : 'text-stone-400'} mt-0.5">${off ? 'Rest to regain Ki points. ' : ''}${sub}</span>
        </button>`;
    };

    return `
      <div class="p-5 rounded-xl bg-stone-950 border border-purple-500/40 space-y-4 shadow">
        <!-- Ki counter: as easy to track as HP -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h4 class="font-bold text-base font-medieval text-purple-400 flex items-center gap-2">
            <i data-lucide="sparkles" class="w-5 h-5"></i> Ki Points
          </h4>
          <div class="flex items-center gap-2.5">
            <span class="text-xs text-stone-400 hidden sm:block">pool = Monk level • all return on a rest</span>
            <span class="flex items-baseline gap-1.5">
              <span class="ki-counter ${kiAvailable === 0 ? 'ki-counter-empty' : ''} text-3xl font-black font-medieval">${kiAvailable}</span>
              <span class="text-stone-400 text-lg font-normal">/ ${maxKi}</span>
            </span>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          ${Array.from({ length: maxKi }).map((_, i) => {
            const isSpent = i < kiSpent;
            return `
              <button class="ki-pip-btn w-7 h-7 rounded-full border-2 transition flex items-center justify-center font-bold text-[10px] ${isSpent ? 'bg-stone-900 border-stone-700 text-stone-600' : 'bg-purple-500/20 border-purple-500 text-purple-400 shadow'}" data-ki-index="${i}" title="${isSpent ? 'Spent — click to regain this point' : 'Available — click to spend down to this point'}">
                ${isSpent ? '✕' : '✦'}
              </button>`;
          }).join('')}
        </div>

        <!-- The monk's signature attack: free, no Ki needed -->
        <div class="p-3.5 rounded-xl bg-stone-900/60 border border-stone-800 flex flex-wrap items-center gap-3">
          <div class="min-w-[170px]">
            <div class="font-bold text-sm text-stone-100">Unarmed Strike <span class="text-xs text-stone-400 font-normal">(Martial Arts)</span></div>
            <div class="text-xs text-stone-400 mt-0.5">Free — your go-to attack, costs no Ki</div>
          </div>
          <button class="ki-roll-btn px-4 py-2 rounded-xl border transition flex items-center gap-2 font-bold text-sm ${rollCls}" data-ki-roll="unarmed-attack" title="Roll a d20 to hit with fist or foot. On a hit, tap Damage.">
            <i data-lucide="crosshair" class="w-4 h-4"></i> Attack (${formatModifier(unarmedAtk)})
          </button>
          <button class="ki-roll-btn px-4 py-2 rounded-xl border transition flex items-center gap-2 font-bold text-sm ${rollCls}" data-ki-roll="unarmed-damage" title="Martial arts die ${formatModifier(atkMod)} bludgeoning on every unarmed hit.">
            <i data-lucide="sword" class="w-4 h-4"></i> Damage (1d${martialDie} ${formatModifier(atkMod)})
          </button>
        </div>

        <!-- Ki attacks & moves: each tile explains itself -->
        <div class="space-y-2">
          <div class="text-xs font-bold uppercase tracking-wider text-stone-400">Ki attacks &amp; moves — tap one to spend its Ki${char.isDead ? ' (dead heroes cannot draw on Ki)' : ''}</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${tile('spend', 'Flurry of Blows', 'Bonus action after attacking: two unarmed strikes, rolled for you.', 1, 'flurry', 'Right after taking the Attack action, spend 1 Ki to make two unarmed strikes as a bonus action — both attack rolls fire automatically when you tap.')}
            ${tile('spend', 'Stunning Strike', `After a melee hit: target makes a CON save (DC ${kiSaveDC}) or is stunned.`, 1, 'stunning', `When you hit with a melee weapon attack, spend 1 Ki: the target makes a Constitution saving throw (DC ${kiSaveDC}) or is stunned until the end of your next turn.`)}
            ${tile('spend', 'Patient Defense', 'Bonus action: take the Dodge action this round.', 1, '', 'Spend 1 Ki to take the Dodge action as a bonus action.')}
            ${tile('spend', 'Step of the Wind', 'Bonus action: Disengage or Dash for free movement.', 1, '', 'Spend 1 Ki to take the Disengage or Dash action as a bonus action.')}
            ${char.level >= 3 ? tile('roll', 'Deflect Missiles', `Reaction (free): reduce a ranged hit by 1d10 + ${d.abilityMods.dex + char.level} (DEX ${formatModifier(d.abilityMods.dex)} + level ${char.level}).`, 0, 'deflect', `Reaction — FREE, no Ki: reduce a ranged weapon hit by 1d10 + ${formatModifier(d.abilityMods.dex)} DEX mod + ${char.level} Monk level — a fixed +${d.abilityMods.dex + char.level} on the roll. If that drops the damage to 0, you may spend 1 Ki to throw the missile back.`) : ''}
            ${char.level >= 3 ? tile('spend', 'Throw the missile back', 'After Deflect drops the damage to 0: hurl it back at the attacker.', 1, '', 'Only after Deflect Missiles dropped the damage to 0: spend 1 Ki to hurl the missile back at the attacker (ranged attack, proficient).') : ''}
            ${char.level >= 14 ? tile('spend', 'Diamond Soul', 'Reroll one failed saving throw, use the new result.', 1, '', 'When you fail a saving throw, spend 1 Ki to reroll it and use the new result.') : ''}
            ${char.level >= 18 ? tile('spend', 'Empty Body', 'Invisible for 1 minute; resist all damage except force.', 4, '', 'Spend 4 Ki to become invisible for 1 minute and gain resistance to all damage except force. (Spend 8 Ki to cast Astral Projection.)') : ''}
          </div>
        </div>
      </div>
    `;
  }

  renderSkillsTab(derived) {
    const skills = Object.entries(derived.skills);

    return `
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-bold font-medieval text-amber-300">Skill Proficiencies & Modifiers</h3>
          <span class="text-xs text-stone-400">Passive Perception: <strong class="text-amber-400">${derived.passivePerception}</strong></span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${skills.map(([skillName, data]) => `
            <div class="p-3 rounded-xl bg-stone-900 border border-stone-800 flex items-center justify-between hover:border-stone-700 transition shadow">
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold ${data.isProficient ? 'text-amber-400' : 'text-stone-600'}">
                  ${data.isExpert ? '★★' : data.isProficient ? '★' : '○'}
                </span>
                <div>
                  <span class="text-xs font-bold text-stone-200 block">${skillName}</span>
                  <span class="text-[10px] text-stone-500 uppercase">${data.ability}</span>
                </div>
              </div>

              <button class="roll-skill-btn px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold text-xs transition border border-stone-700 flex items-center gap-1" data-name="${skillName} Check" data-bonus="${data.bonus}">
                ${formatModifier(data.bonus)}
              </button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderSpellsTab(derived) {
    const char = this.character;
    const charClass = CLASSES[char.classId];
    if (!derived.spellcastingAbility) return '';
    // No casting yet at this level (e.g. Paladin / Ranger at Level 1)
    // — the tab is hidden, so this never renders for them.
    if (charClass && charClass.spellcasting && char.classId !== 'warlock') {
      const castsNow = this.hasSpellcastingAccess(char);
      if (!castsNow) return '';
    }

    const cantripIds = (char.spells && char.spells.cantrips) || [];
    const cantripCards = cantripIds.map(id => SPELLS[id]).filter(Boolean).sort(bySpellName);

    // Spell slot trackers (Full Casters, Half Casters, or Warlock Pact Magic)
    let spellSlotsHtml = '';
    const isWarlock = char.classId === 'warlock';
    if (isWarlock && charClass.spellcasting?.pactSlots) {
      const pactInfo = charClass.spellcasting.pactSlots[char.level] || { slots: 2, slotLevel: 1 };
      const pactTotal = pactInfo.slots;
      const pactSlotLvl = pactInfo.slotLevel;
      const pactExpended = (char.spells?.expendedSlots && char.spells.expendedSlots['pact']) || 0;
      const ordinal = pactSlotLvl === 1 ? '1st' : pactSlotLvl === 2 ? '2nd' : pactSlotLvl === 3 ? '3rd' : `${pactSlotLvl}th`;
      spellSlotsHtml += `
        <div class="p-4 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between">
          <div>
            <h4 class="font-bold text-sm text-purple-300">Pact Magic Slots (${ordinal}-Level)</h4>
            <p class="text-xs text-stone-400">${Math.max(0, pactTotal - pactExpended)} of ${pactTotal} available • Recharges on a Short or Long Rest</p>
          </div>
          <div class="flex items-center gap-2">
            ${Array.from({ length: pactTotal }).map((_, i) => {
              const isUsed = i < pactExpended;
              return `
                <button class="toggle-slot-btn w-8 h-8 rounded-full border-2 transition flex items-center justify-center font-bold text-xs ${isUsed ? 'bg-stone-900 border-stone-700 text-stone-600' : 'bg-purple-500/20 border-purple-500 text-purple-300 shadow'}" data-slot-level="pact" data-index="${i}">
                  ${isUsed ? '✕' : '✦'}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
      if (pactInfo.mysticArcanum && pactInfo.mysticArcanum.length > 0) {
        spellSlotsHtml += `
          <div class="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-2">
            <h4 class="font-bold text-sm text-amber-300">Mystic Arcanum</h4>
            <p class="text-xs text-stone-400">Cast once per long rest without expending a spell slot.</p>
            <div class="flex flex-wrap items-center gap-2 pt-1">
              ${pactInfo.mysticArcanum.map(arcanumLvl => {
                const used = (char.spells?.expendedSlots && char.spells.expendedSlots[`arcanum_${arcanumLvl}`]) || 0;
                return `
                  <button class="toggle-slot-btn px-3 py-1.5 rounded-xl border transition flex items-center gap-1.5 font-bold text-xs ${used ? 'bg-stone-900 border-stone-700 text-stone-600' : 'bg-amber-500/20 border-amber-500 text-amber-300 shadow'}" data-slot-level="arcanum_${arcanumLvl}" data-index="0">
                    <span>${arcanumLvl}th-Level Arcanum</span> ${used ? '✕' : '✦'}
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }
    } else if (charClass.spellcasting?.spellSlots) {
      const slotsTotal = charClass.spellcasting.spellSlots[char.level] || {};
      const activeLevels = Object.keys(slotsTotal).map(Number).filter(lvl => slotsTotal[lvl] > 0).sort((a, b) => a - b);
      if (activeLevels.length > 0) {
        spellSlotsHtml += `
          <div class="space-y-2.5">
            ${activeLevels.map(lvl => {
              const total = slotsTotal[lvl];
              const expended = (char.spells?.expendedSlots && char.spells.expendedSlots[lvl]) || 0;
              const ordinal = lvl === 1 ? '1st' : lvl === 2 ? '2nd' : lvl === 3 ? '3rd' : `${lvl}th`;
              return `
                <div class="p-3.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between">
                  <div>
                    <h4 class="font-bold text-sm text-stone-100">${ordinal}-Level Spell Slots</h4>
                    <span class="text-[11px] text-stone-400">${Math.max(0, total - expended)} of ${total} remaining</span>
                  </div>
                  <div class="flex items-center gap-2">
                    ${Array.from({ length: total }).map((_, i) => {
                      const isUsed = i < expended;
                      return `
                        <button class="toggle-slot-btn w-8 h-8 rounded-full border-2 transition flex items-center justify-center font-bold text-xs ${isUsed ? 'bg-stone-900 border-stone-700 text-stone-600' : 'bg-amber-500/20 border-amber-500 text-amber-300 shadow'}" data-slot-level="${lvl}" data-index="${i}">
                          ${isUsed ? '✕' : '✦'}
                        </button>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }
    }

    // --- Spell book / prepared management --------------------------------
    // Prepared casters (Cleric, Druid, Paladin, Wizard) get an inline
    // spell book with prepare toggles; known casters get a permanence
    // note instead — their choices can't be changed once picked.
    const isPreparedCaster = isPreparedClass(char.classId);
    const isKnownCaster = isKnownOnlyClass(char.classId);
    const isWizard = char.classId === 'wizard';
    const prepareLimit = this.getPrepareLimit();
    this.normalizePreparedState();
    // Wizards: the prepared MAP is what they can cast; the leveled
    // lists are their spellbook. Other prepared casters: the leveled
    // lists themselves are the castable set.
    let preparedCount = 0;
    if (isWizard) {
      preparedCount = this.getPreparedLeveledIds().length;
    } else {
      [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(lvl => {
        const arr = char.spells && char.spells['level' + lvl];
        if (Array.isArray(arr)) preparedCount += arr.length;
      });
    }
    const slotsNow = (charClass.spellcasting && charClass.spellcasting.spellSlots && charClass.spellcasting.spellSlots[char.level]) || {};
    const maxSpellLevel = Math.max(0, ...Object.keys(slotsNow).map(Number).filter(n => n > 0 && (slotsNow[n] || 0) > 0));

    // Subclass-granted spells (Cleric domain, Paladin oath, Warlock patron)
    // are ALWAYS prepared per the PHB and never count against the prepare
    // limit. They join the leveled spell list with their own badge, gated
    // to the spell levels you can actually cast right now.
    const subForSpells = char.subclassId && SUBCLASSES[char.classId]
      ? SUBCLASSES[char.classId].find(s => s.id === char.subclassId)
      : null;
    const subclassSpellList = subForSpells
      ? (subForSpells.domainSpells || subForSpells.oathSpells || subForSpells.patronSpells || [])
      : [];
    const subclassBadge = subForSpells
      ? (subForSpells.domainSpells ? 'Domain' : subForSpells.oathSpells ? 'Oath' : 'Patron')
      : '';
    const subclassSpellIds = subclassSpellList
      .map(name => Object.values(SPELLS).find(s => s.name.toLowerCase() === name.toLowerCase()))
      .filter(Boolean)
      .filter(s => s.level <= Math.max(1, maxSpellLevel))
      .map(s => s.id);
    const bookByLevel = (isPreparedCaster && maxSpellLevel > 0)
      ? (isWizard
          // A wizard's "book" is what they've LEARNED (their levelN
          // lists) — every one is shown, even spells above the levels
          // they can cast yet (those are tagged "No slots yet").
          ? [1, 2, 3, 4, 5, 6, 7, 8, 9]
              .filter(lvl => (char.spells['level' + lvl] || []).some(id => SPELLS[id]))
              .map(lvl => ({ lvl, spells: (char.spells['level' + lvl] || []).map(id => SPELLS[id]).filter(Boolean).sort(bySpellName) }))
          : [1, 2, 3, 4, 5, 6, 7, 8, 9]
              .filter(lvl => lvl <= maxSpellLevel)
              .map(lvl => ({ lvl, spells: getSpellsForClass(char.classId).filter(s => s.level === lvl) }))
        ).filter(g => g.spells.length > 0)
      : [];

    const renderCard = (s, extraBadge = '') => `
      <div class="p-4 rounded-xl bg-stone-900 border border-stone-800 flex flex-col justify-between cursor-pointer hover:border-amber-500/60 transition spell-card" data-spell-id="${s.id}">
        <div>
          <div class="flex items-center justify-between mb-1">
            <span class="font-bold text-sm text-stone-100">${s.name}</span>
            <div class="flex items-center gap-1">
              ${extraBadge ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 shrink-0 whitespace-nowrap">${extraBadge}</span>` : ''}
              <span class="text-[11px] px-2 py-0.5 rounded ${spellBadgeClass(s)}">${s.roleBadge || s.school}</span>
            </div>
          </div>
          <div class="text-[11px] text-stone-400 mb-2">Time: ${s.castingTime} • Range: ${s.range}</div>
          <p class="text-xs text-stone-300 leading-relaxed mb-3">${s.description}</p>
        </div>
        ${s.damage ? `
          <button class="roll-spell-dmg-btn px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold transition flex items-center justify-center gap-1" data-name="${s.name} Damage" data-damage="${s.damage}">
            <i data-lucide="zap" class="w-3.5 h-3.5"></i> Cast (${s.damage})
          </button>
        ` : ''}
      </div>
    `;

    return `
      <div class="space-y-6">
        
        <!-- Spellcasting Overview Bar -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-stone-900 border border-stone-800 text-center">
          <div>
            <span class="text-xs uppercase tracking-wider text-stone-400 font-bold">Spell Save DC</span>
            <div class="text-2xl font-black font-medieval text-amber-400 mt-1">${derived.spellSaveDC}</div>
            <span class="text-[10px] text-stone-500">8 + Prof (${derived.profBonus}) + Ability</span>
          </div>
          <div>
            <span class="text-xs uppercase tracking-wider text-stone-400 font-bold">Spell Attack Bonus</span>
            <div class="text-2xl font-black font-medieval text-amber-400 mt-1">${formatModifier(derived.spellAttackBonus)}</div>
            <span class="text-[10px] text-stone-500">To Hit on spell attacks</span>
          </div>
          <div>
            <span class="text-xs uppercase tracking-wider text-stone-400 font-bold">Spellcasting Ability</span>
            <div class="text-2xl font-black font-medieval text-stone-200 uppercase mt-1">${derived.spellcastingAbility}</div>
            <span class="text-[10px] text-stone-500">${charClass.name} magic power</span>
          </div>
        </div>

        <!-- Spell Slots Trackers -->
        ${spellSlotsHtml}

        <!-- Prepared casters: manage prepared spells from the full class book -->
        ${bookByLevel.length ? `
        <details class="rounded-xl bg-stone-900 border border-stone-800 overflow-hidden" open>
          <summary class="p-4 cursor-pointer list-none flex items-center justify-between gap-3">
            <div>
              <h4 class="font-bold text-sm text-stone-100 flex items-center gap-2">
                <i data-lucide="book-open-check" class="w-4 h-4 text-amber-400"></i>
                ${isWizard ? `${charClass.name} Spellbook — tap to prepare` : `${charClass.name} Spell Book — tap to prepare`}
              </h4>
              <p class="text-xs text-stone-400 mt-0.5">${isWizard
                ? `Your spellbook holds every spell you've learned — you can only have <strong>${prepareLimit}</strong> prepared at once (Wizard level + Int modifier). Tap Prepare to ready a spell; tap it again to swap it out after a long rest.`
                : `Prepared casters re-choose their spells after a long rest — tap Prepare to add, or tap it when full to switch a spell out. Click a row to read the full spell.`}</p>
            </div>
            <span class="text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${prepareLimit && preparedCount > prepareLimit ? 'bg-red-500/15 border border-red-600/40 text-red-800' : 'bg-amber-500/20 border border-amber-600/40 text-amber-800'}">Prepared: ${preparedCount}${prepareLimit ? ' / ' + prepareLimit : ''}${isWizard ? ` <span class="text-[10px] font-normal">• Book: ${bookByLevel.reduce((n, g) => n + g.spells.length, 0)}</span>` : ''}${subclassSpellIds.length ? ` <span class="text-[10px] font-normal">+${subclassSpellIds.length} ${subclassBadge}</span>` : ''}</span>
          </summary>
          <div class="px-4 pb-4 space-y-4">
            ${bookByLevel.map(g => `
              <div>
                <div class="text-[11px] uppercase tracking-wider text-stone-400 font-bold mb-1.5">${g.lvl === 1 ? '1st' : g.lvl === 2 ? '2nd' : g.lvl === 3 ? '3rd' : g.lvl + 'th'}-Level Spells</div>
                <div class="space-y-1.5">
                  ${g.spells.map(s => {
                    // Subclass-granted spells (domain/oath/patron) are
                    // ALWAYS prepared and can't be toggled or swapped.
                    const isGranted = subclassSpellIds.includes(s.id);
                    // Spells in the book above the levels you can cast
                    // are listed but can't be prepared yet.
                    const noSlotsYet = isWizard && g.lvl > maxSpellLevel;
                    const isOn = isGranted || (isWizard
                      ? !!(char.spells.prepared && char.spells.prepared[s.id])
                      : ((char.spells && char.spells['level' + g.lvl]) || []).includes(s.id));
                    return `
                      <div class="p-2.5 rounded-lg border flex items-center gap-2 cursor-pointer transition spell-card ${isGranted ? 'border-amber-600/50 bg-amber-500/10' : isOn ? 'border-emerald-600/50 bg-emerald-500/10' : 'border-stone-800 bg-stone-950 hover:border-stone-700'}" data-spell-id="${s.id}" title="Click to read the full spell explanation">
                        <span class="font-bold text-xs text-stone-100 truncate">${s.name}</span>
                        <span class="text-[10px] px-1.5 py-0.5 rounded ${spellBadgeClass(s)} shrink-0 hidden sm:inline-block">${s.roleBadge || s.school}</span>
                        ${isGranted
                          ? `<span class="ml-auto px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-500/20 border border-amber-600/50 text-amber-800 shrink-0 whitespace-nowrap">✓ ${subclassBadge} (always prepared)</span>`
                          : noSlotsYet
                            ? `<span class="ml-auto px-2.5 py-1 rounded-lg text-[10px] font-bold bg-stone-800 text-stone-500 border border-stone-700 shrink-0 whitespace-nowrap">No slots yet</span>`
                            : `<button type="button" class="sheet-prepare-toggle-btn ml-auto px-2.5 py-1 rounded-lg text-[10px] font-bold transition shrink-0 ${isOn ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'bg-stone-800 text-stone-300 border border-stone-600/60 hover:bg-stone-700'}" data-spell-id="${s.id}">${isOn ? '✓ Prepared' : 'Prepare'}</button>`}
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </details>
        ` : ''}

        <!-- Known casters: spell choices are permanent -->
        ${isKnownCaster ? `
        <div class="p-3 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-400">
          <strong class="text-stone-200">Known Spellcasting:</strong> your ${charClass.name}'s spell choices are permanent — ${charClass.name}s can't swap spells they already know. You'll pick new ones when you level up.
        </div>
        ` : ''}

        <!-- Cantrips -->
        ${cantripCards.length ? `
          <div>
            <h4 class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-3">Cantrips (At-Will)</h4>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${cantripCards.map(renderCard).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Eldritch Invocation Spells (granted by invocations — no spell slot needed) -->
        ${(() => {
          const invocationSpells = (char.invocations || [])
            .map(invId => ELDRITCH_INVOCATIONS.find(inv => inv.id === invId))
            .filter(inv => inv && inv.grantsSpell)
            .map(inv => {
              const spell = SPELLS[inv.grantsSpell];
              return spell ? { inv, spell } : null;
            })
            .filter(Boolean);
          if (invocationSpells.length === 0) return '';
          return `
            <div>
              <div class="flex items-center gap-2 mb-3">
                <h4 class="text-xs uppercase tracking-wider text-purple-400 font-bold">Invocation Spells</h4>
                <span class="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-500/40 text-purple-300 whitespace-nowrap">Does NOT use a spell slot</span>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                ${invocationSpells.map(({ inv, spell }) => `
                  <div class="p-4 rounded-xl bg-purple-500/5 border border-purple-500/30 flex flex-col justify-between cursor-pointer hover:border-purple-400/60 transition spell-card" data-spell-id="${spell.id}" style="border-left: 3px solid rgba(168,85,247,0.5)">
                    <div>
                      <div class="flex items-center justify-between mb-1">
                        <span class="font-bold text-sm text-stone-100">${spell.name}</span>
                        <span class="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 border border-purple-500/40 text-purple-300 shrink-0 whitespace-nowrap">Invocation</span>
                      </div>
                      <div class="text-[11px] text-purple-300/90 mb-2">${inv.grantsSpellNote}</div>
                      <div class="text-[11px] text-stone-400 mb-2">Time: ${spell.castingTime} • Range: ${spell.range}</div>
                      <p class="text-xs text-stone-300 leading-relaxed">${spell.description}</p>
                    </div>
                    ${spell.damage ? `
                      <button class="roll-spell-dmg-btn mt-3 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition flex items-center justify-center gap-1" data-name="${spell.name} Damage" data-damage="${spell.damage}">
                        <i data-lucide="zap" class="w-3.5 h-3.5"></i> Cast (${spell.damage})
                      </button>
                    ` : ''}
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        })()}

        <!-- Leveled Spells (1st through 9th Level) -->
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(lvl => {
          const ownIds = isWizard
            ? this.getPreparedLeveledIds().filter(id => (SPELLS[id] ? SPELLS[id].level : 0) === lvl)
            : (char.spells && char.spells['level' + lvl]) || [];
          const grantedIds = subclassSpellIds.filter(id => SPELLS[id] && SPELLS[id].level === lvl);
          const allIds = [...new Set([...ownIds, ...grantedIds])];
          const cards = allIds.map(id => ({ spell: SPELLS[id], granted: grantedIds.includes(id) && !ownIds.includes(id) }))
            .filter(x => x.spell)
            .sort((a, b) => bySpellName(a.spell, b.spell));
          if (cards.length === 0) return '';
          const ordinal = lvl === 1 ? '1st' : lvl === 2 ? '2nd' : lvl === 3 ? '3rd' : `${lvl}th`;
          const hasGranted = cards.some(c => c.granted);
          return `
            <div>
              <div class="flex items-center gap-2 mb-3">
                <h4 class="text-xs uppercase tracking-wider text-amber-400 font-bold">${ordinal}-Level Spells</h4>
                ${hasGranted ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-800 whitespace-nowrap">${subclassBadge} spells are always prepared</span>` : ''}
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                ${cards.map(c => renderCard(c.spell, c.granted ? subclassBadge : '')).join('')}
              </div>
            </div>
          `;
        }).join('')}
 
      </div>
    `;

  }

  renderFeaturesTab(derived) {
    const char = this.character;
    const race = RACES[char.raceId];
    const subrace = race?.subraces ? race.subraces.find(s => s.id === char.subraceId) : null;
    const charClass = CLASSES[char.classId];
    const bg = BACKGROUNDS[char.backgroundId];
    const sub = char.subclassId && SUBCLASSES[char.classId] ? SUBCLASSES[char.classId].find(s => s.id === char.subclassId) : null;
    const subFeatures = [];
    if (sub) {
      for (let lvl = 1; lvl <= char.level; lvl++) {
        if (sub['featuresLevel' + lvl]) subFeatures.push(...sub['featuresLevel' + lvl]);
        if (sub.featuresByLevel && sub.featuresByLevel[lvl]) subFeatures.push(...sub.featuresByLevel[lvl]);
      }
    }

    return `
      <div class="space-y-6">
        
        <!-- Class Features -->
        <div>
          <h3 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-3">${charClass.name} Class Features</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${Array.from({ length: char.level }).flatMap((_, i) => charClass.featuresByLevel[i + 1] || []).map(f => `
              <div class="p-3.5 rounded-xl bg-stone-900 border border-stone-800">
                <h4 class="font-bold text-sm text-amber-300 mb-1">${f.name}</h4>
                <p class="text-xs text-stone-300 leading-relaxed">${f.description}</p>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Subclass Features (if selected and reached) -->
        ${sub && subFeatures.length ? `
          <div>
            <h3 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-3">${sub.name} Archetype Features</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${subFeatures.map(f => `
                <div class="p-3.5 rounded-xl bg-stone-900 border border-stone-800">
                  <h4 class="font-bold text-sm text-amber-300 mb-1">${f.name}</h4>
                  <p class="text-xs text-stone-300 leading-relaxed">${f.description}</p>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Racial Traits -->
        <div>
          <h3 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-3">${race.name} Racial Traits</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${(race.traits || []).concat(subrace?.traits || []).map(t => `
              <div class="p-3.5 rounded-xl bg-stone-900 border border-stone-800">
                <h4 class="font-bold text-sm text-amber-300 mb-1">${t.name}</h4>
                <p class="text-xs text-stone-300 leading-relaxed">${t.description}</p>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Eldritch Invocations (Warlock) -->
        ${char.classId === 'warlock' && (char.invocations || []).length ? `
          <div>
            <h3 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-3">Eldritch Invocations</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${(char.invocations || []).map(id => ELDRITCH_INVOCATIONS.find(inv => inv.id === id)).filter(Boolean).map(inv => `
                <div class="p-3.5 rounded-xl bg-stone-900 border border-stone-800">
                  <h4 class="font-bold text-sm text-amber-300 mb-1">${inv.name}</h4>
                  <p class="text-xs text-stone-300 leading-relaxed">${inv.description}</p>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Background Feature -->
        ${bg?.feature ? `
          <div>
            <h3 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-3 flex items-center gap-2">
              ${bg.name} Background Feature
              <button type="button" class="bg-detail-btn p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-stone-100 transition" data-bg-id="${bg.id}" title="Read the full ${bg.name} description">
                <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
              </button>
            </h3>
            <div class="p-3.5 rounded-xl bg-stone-900 border border-stone-800">
              <h4 class="font-bold text-sm text-amber-300 mb-1">${bg.feature.name}</h4>
              <p class="text-xs text-stone-300 leading-relaxed">${bg.feature.description}</p>
            </div>
          </div>
        ` : ''}

      </div>
    `;
  }

  renderBioTab(derived) {
    const char = this.character;
    const equipped = char.equippedArmor ? ARMOR[char.equippedArmor] : null;
    const wornIllegal = !!equipped && !canEquipArmor(char.classId, char.equippedArmor, false, char.subraceId);
    const heroClassName = (CLASSES[char.classId] || {}).name || 'This class';
    const coins = char.currency || {};
    // Stacking item model: { name, qty, important }. Ammo quantities
    // count single units; everything else counts copies. Legacy string
    // inventories migrate automatically on first render.
    const packItems = normalizeInventory(char.inventory);
    if (JSON.stringify(packItems) !== JSON.stringify(char.inventory)) {
      char.inventory = packItems;
      this.save();
    }
    const visiblePack = packItems
      .filter(it => !isTrackedElsewhere(char, it.name))
      .sort((a, b) => (b.important ? 1 : 0) - (a.important ? 1 : 0));
    const esc = (s) => String(s).replace(/"/g, '&quot;');

    return `
      <div class="space-y-6">

        <!-- Equipment & Gear: equip buttons + everything worn at a glance -->
        <div class="p-5 rounded-2xl bg-stone-900 border border-stone-800 shadow-xl space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <i data-lucide="shield" class="w-4 h-4"></i> Equipment &amp; Gear
            </h3>
            <div class="flex items-center gap-2">
              <button id="add-weapon-btn" class="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold transition flex items-center gap-1.5 shadow" title="Equip or remove weapons from your kit">
                <i data-lucide="plus" class="w-3.5 h-3.5"></i> Equip Weapon
              </button>
              <button id="equip-armor-btn" class="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold transition flex items-center gap-1.5 shadow" title="Choose armor and your shield">
                <i data-lucide="plus" class="w-3.5 h-3.5"></i> Equip Armor
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="p-3.5 rounded-xl bg-stone-900/70 border border-stone-800">
              <div class="text-[11px] uppercase tracking-wider text-stone-500 font-bold mb-2 flex items-center gap-1.5">
                <i data-lucide="swords" class="w-3.5 h-3.5"></i> Equipped Weapons
              </div>
              ${derived.attacks.length ? `
              <div class="flex flex-wrap gap-1.5">
                ${derived.attacks.map(a => `<span class="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-600/40 text-amber-800 text-xs font-bold">${a.name}</span>`).join('')}
              </div>` : `<p class="text-xs text-stone-500 italic">Bare-handed — tap Equip Weapon to pick something sharp.</p>`}
            </div>
            <div class="p-3.5 rounded-xl bg-stone-900/70 border border-stone-800">
              <div class="text-[11px] uppercase tracking-wider text-stone-500 font-bold mb-2 flex items-center gap-1.5">
                <i data-lucide="shield" class="w-3.5 h-3.5"></i> Worn Armor
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-1 rounded-lg text-xs font-bold ${wornIllegal ? 'bg-rose-500/15 border border-rose-700/50 text-rose-800' : 'bg-emerald-500/20 border border-emerald-600/40 text-emerald-800'}">${equipped ? equipped.name : 'Unarmored'}${char.hasShield ? ' + Shield' : ''}</span>
                <span class="text-xs text-stone-700">AC <strong class="text-amber-800 font-medieval">${derived.armorClass}</strong></span>
              </div>
              ${wornIllegal ? `<div class="text-xs text-rose-800 font-semibold mt-2">⚠ ${heroClassName}s can't wear ${equipped.name} — tap Equip Armor to remove it.</div>` : ''}
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="text-[11px] uppercase tracking-wider text-stone-500 font-bold flex items-center gap-1.5">
              <i data-lucide="coins" class="w-3.5 h-3.5"></i> Coin Purse
            </div>
            <button type="button" class="coin-chip-btn px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-600/40 text-amber-800 text-xs font-bold transition cursor-pointer shrink-0" title="Tap to add or spend coins">${coins.gp ?? 10} gp</button>
            <button type="button" class="coin-chip-btn px-2.5 py-1 rounded-lg bg-stone-500/30 border border-stone-700/50 text-stone-700 text-xs font-bold transition cursor-pointer shrink-0" title="Tap to add or spend coins">${coins.sp || 0} sp</button>
            <button type="button" class="coin-chip-btn px-2.5 py-1 rounded-lg bg-stone-500/30 border border-stone-700/50 text-stone-700 text-xs font-bold transition cursor-pointer shrink-0" title="Tap to add or spend coins">${coins.cp || 0} cp</button>
          </div>

        </div>

        <!-- Backpack: searchable, stacking, star-able -->
        <div class="p-5 rounded-2xl bg-stone-900 border border-stone-800 shadow-xl space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <i data-lucide="backpack" class="w-4 h-4"></i> Backpack
              <span class="text-xs text-stone-500 font-normal normal-case">(${visiblePack.length} item${visiblePack.length === 1 ? '' : 's'})</span>
            </h3>
            <button id="add-item-btn" class="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold transition flex items-center gap-1.5 shadow" title="Add gear from the PHB list or any custom loot">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i> Add Item
            </button>
          </div>
          ${visiblePack.length ? `
          <input id="backpack-search" class="w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-amber-500" placeholder="Search the pack…" value="${esc(this.backpackSearch || '')}">
          <div id="pack-chips" class="flex flex-wrap gap-2">
            ${visiblePack.map(it => `
            <button type="button" class="pack-chip flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-950 border ${it.important ? 'border-amber-700/50' : 'border-stone-800 hover:border-stone-600'} transition cursor-pointer text-left" data-search="${esc(ammoLabel(it.name)).toLowerCase()}" data-item="${esc(it.name)}" title="Tap to inspect">
              <i data-lucide="${itemIcon(it.name)}" class="w-3.5 h-3.5 ${it.important ? 'text-amber-600' : 'text-amber-800'} shrink-0"></i>
              <span class="text-xs text-stone-100">${AMMUNITION[it.name] ? ammoLabel(it.name) : it.name}</span>
              ${isTrackedItem(it.name)
                ? `<span class="text-xs font-black font-medieval text-amber-700">${it.qty}</span>`
                : (it.qty > 1 ? `<span class="text-[10px] font-bold text-stone-500">×${it.qty}</span>` : '')}
              ${it.important ? '<i data-lucide="star" class="w-3 h-3 text-amber-600 fill-current shrink-0"></i>' : ''}
            </button>`).join('')}
          </div>` : `
          <div class="p-4 rounded-xl border border-dashed border-stone-700 text-center space-y-1.5">
            <i data-lucide="backpack" class="w-6 h-6 mx-auto text-stone-500"></i>
            <p class="text-xs text-stone-500 italic">Empty — tap Add Item for torches, rope, rations, or anything your hero picks up along the way.</p>
          </div>`}
        </div>

        <!-- Personality & Backstory -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h3 class="text-sm font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
            <i data-lucide="feather" class="w-4 h-4"></i> Personality &amp; Backstory
          </h3>
          <button type="button" id="sheet-edit-details-btn" class="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold transition flex items-center gap-1.5 shadow">
            <i data-lucide="pencil" class="w-3.5 h-3.5"></i> Edit Details
          </button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div class="p-4 rounded-xl bg-stone-900 border border-stone-800 hover:border-stone-700 transition">
            <h4 class="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5 flex items-center gap-1.5"><i data-lucide="smile" class="w-3.5 h-3.5"></i> Personality Traits</h4>
            <p class="text-xs text-stone-300 leading-relaxed">${char.personalityTraits || '<span class="italic text-stone-500">None yet — tap Edit Details to write one.</span>'}</p>
          </div>
          <div class="p-4 rounded-xl bg-stone-900 border border-stone-800 hover:border-stone-700 transition">
            <h4 class="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5 flex items-center gap-1.5"><i data-lucide="sun" class="w-3.5 h-3.5"></i> Ideals</h4>
            <p class="text-xs text-stone-300 leading-relaxed">${char.ideals || '<span class="italic text-stone-500">None yet — tap Edit Details to write one.</span>'}</p>
          </div>
          <div class="p-4 rounded-xl bg-stone-900 border border-stone-800 hover:border-stone-700 transition">
            <h4 class="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5 flex items-center gap-1.5"><i data-lucide="link" class="w-3.5 h-3.5"></i> Bonds</h4>
            <p class="text-xs text-stone-300 leading-relaxed">${char.bonds || '<span class="italic text-stone-500">None yet — tap Edit Details to write one.</span>'}</p>
          </div>
          <div class="p-4 rounded-xl bg-stone-900 border border-stone-800 hover:border-stone-700 transition">
            <h4 class="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5 flex items-center gap-1.5"><i data-lucide="flame" class="w-3.5 h-3.5"></i> Flaws</h4>
            <p class="text-xs text-stone-300 leading-relaxed">${char.flaws || '<span class="italic text-stone-500">None yet — tap Edit Details to write one.</span>'}</p>
          </div>
        </div>

        <div class="p-4 rounded-xl bg-stone-900 border border-stone-800 hover:border-stone-700 transition">
          <h4 class="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5 flex items-center gap-1.5"><i data-lucide="book-open" class="w-3.5 h-3.5"></i> Backstory</h4>
          <p class="text-xs text-stone-300 leading-relaxed">${char.backstory || '<span class="italic text-stone-500">No backstory recorded yet — every hero has one worth writing down.</span>'}</p>
        </div>

      </div>
    `;
  }

  // Conditions tilt rolls mechanically (PHB): returns the roll mode
  // plus a label note explaining why — ("Poisoned — disadvantage").
  condRollOpts(kind, stat) {
    const hasLegacy = (this.character.conditions || []).includes('exhaustion');
    const exh = Math.max(this.character.exhaustion || 0, hasLegacy ? 1 : 0);
    const info = rollModeInfo(this.character.conditions || [], exh, kind, stat);
    return info.mode ? { mode: info.mode, note: ` (${info.why} — ${info.mode})` } : { mode: undefined, note: '' };
  }

  bindEvents(derived) {
    // Back button
    document.getElementById('sheet-back-btn')?.addEventListener('click', () => {
      this.save();
      this.onBack();
    });

    // Rules cheat sheet
    document.getElementById('open-cheat-sheet-btn')?.addEventListener('click', () => openRulesModal());
    document.getElementById('open-rules-from-combat-btn')?.addEventListener('click', () => openRulesModal('tab-actions'));

    // Export PDF
    document.getElementById('sheet-export-pdf-btn')?.addEventListener('click', async () => {
      try {
        await generateCharacterPDF(this.character);
      } catch (err) {
        await window.dndApp.ask({ title: 'Export Failed', message: 'Could not generate PDF: ' + err.message, confirmText: 'OK' });
      }
    });

    // Export JSON
    document.getElementById('sheet-export-json-btn')?.addEventListener('click', () => {
      exportCharacterToJSON(this.character);
    });

    // Level up (pass the dice roller so the HP roll plays the 3D
    // animation with the result hidden until it lands). The dead
    // cannot gain experience — revive first.
    document.getElementById('sheet-levelup-btn')?.addEventListener('click', async () => {
      if (this.character.isDead) {
        await window.dndApp.ask({ title: 'Level Up', message: `${this.character.name} is dead — the dead cannot level up. Revive them with "Mark as Alive (DM Revive)" on the banner first.`, confirmText: 'OK' });
        return;
      }
      const app = window.dndApp;
      if (app) {
        app.openNextLevelUpIfPending(this.character);
      }
    });

    // Toggle inspiration
    document.getElementById('toggle-inspiration-btn')?.addEventListener('click', () => {
      this.character.inspiration = !this.character.inspiration;
      this.save();
      this.render();
    });

    // HP Buttons
    document.querySelectorAll('.hp-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const delta = parseInt(e.currentTarget.getAttribute('data-delta'), 10);
        const char = this.character;
        // The dead cannot be healed back to life — revive them first.
        if (char.isDead && delta > 0) {
          window.dndApp.ask({ title: 'Deceased', message: `${char.name} is dead — healing cannot bring them back. Use "Mark as Alive (DM Revive)" on the banner first, then heal.`, confirmText: 'OK' });
          return;
        }
        char.currentHp = Math.min(derived.maxHp, Math.max(0, char.currentHp + delta));
        // A conscious hero (HP above 0) has a clean death-save slate.
        if (char.currentHp > 0 && char.deathSaves && (char.deathSaves.successes || char.deathSaves.failures)) {
          char.deathSaves = { successes: 0, failures: 0 };
        }
        this.save();
        this.render();
      });
    });

    // Short Rest
    document.getElementById('short-rest-btn')?.addEventListener('click', async () => {
      if (this.character.isDead) {
        await window.dndApp.ask({ title: 'Short Rest', message: `${this.character.name} is dead — the dead cannot rest. Revive them with "Mark as Alive (DM Revive)" on the banner first.`, confirmText: 'OK' });
        return;
      }
      const charClass = CLASSES[this.character.classId] || { name: this.character.customClassName || 'Adventurer', hitDie: 8 };
      const availableDice = this.character.availableHitDice !== undefined ? this.character.availableHitDice : this.character.level;

      // Warlocks recover ALL Pact Magic slots on a short rest (PHB:
      // "you regain all expended pact magic spell slots when you finish
      // a short or long rest") — regardless of whether a Hit Die was
      // spent. This happens FIRST so it applies even if the player
      // skips the Hit Die below.
      let pactRestored = false;
      if (this.character.classId === 'warlock') {
        const slots = this.character.spells?.expendedSlots || {};
        if (slots['pact'] > 0) {
          this.character.spells = this.character.spells || {};
          this.character.spells.expendedSlots = this.character.spells.expendedSlots || {};
          this.character.spells.expendedSlots['pact'] = 0;
          pactRestored = true;
        }
      }

      // Monks regain ALL Ki points on a short or long rest (PHB) —
      // no Hit Die needed, so this applies even if healing is skipped.
      let kiRestored = false;
      if (this.character.classId === 'monk' && this.character.level >= 2 && (this.character.kiSpent || 0) > 0) {
        this.character.kiSpent = 0;
        kiRestored = true;
      }

      // Offer the optional Hit Die heal — skipping it doesn't skip the rest.
      let healMessage = '';
      if (availableDice > 0) {
        const wantsHitDie = await window.dndApp.ask({
          title: 'Short Rest',
          message: `Use a Hit Die (1d${charClass.hitDie} + CON mod) to heal during this Short Rest?${pactRestored ? '<br><br>Your Pact Magic slots are already restored.' : ''}${kiRestored ? '<br><br>Your Ki points are already restored.' : ''}`,
          confirmText: 'Use Hit Die',
          cancelText: 'Skip Healing'
        });
        if (wantsHitDie) {
          const roll = Math.floor(Math.random() * charClass.hitDie) + 1;
          const healAmount = Math.max(1, roll + derived.abilityMods.con);
          this.character.availableHitDice = availableDice - 1;
          this.character.currentHp = Math.min(derived.maxHp, this.character.currentHp + healAmount);
          healMessage = ` Rolled 1d${charClass.hitDie} [${roll}] + CON mod (${derived.abilityMods.con}) &rarr; Regained ${healAmount} HP.`;
        }
      }

      this.save();
      const parts = ['Short Rest complete!'];
      if (healMessage) parts.push(healMessage.trim());
      if (pactRestored) parts.push('All Pact Magic spell slots are restored.');
      if (kiRestored) parts.push('All Ki points are restored.');
      if (!healMessage && !pactRestored && !kiRestored) parts.push('Hit Dice remaining if you want to heal later.');
      await window.dndApp.ask({
        title: 'Short Rest',
        message: parts.join(' '),
        confirmText: 'OK'
      });
      this.render();
    });

    // Long Rest
    document.getElementById('long-rest-btn')?.addEventListener('click', async () => {
      if (this.character.isDead) {
        await window.dndApp.ask({ title: 'Long Rest', message: `${this.character.name} is dead — the dead cannot rest. Revive them with "Mark as Alive (DM Revive)" on the banner first.`, confirmText: 'OK' });
        return;
      }
      const isKiMonk = this.character.classId === 'monk' && this.character.level >= 2;
      const ok = await window.dndApp.ask({
        title: 'Long Rest',
        message: `Take an 8-hour Long Rest? This will restore all HP, reset spell slots${isKiMonk ? ', regain all Ki points' : ''}, and regain half of your maximum Hit Dice.`,
        confirmText: 'Take Long Rest',
        cancelText: 'Cancel'
      });
      if (!ok) return;
        this.character.currentHp = derived.maxHp;
        this.character.tempHp = 0;
        this.character.deathSaves = { successes: 0, failures: 0 };
        this.character.availableHitDice = Math.min(this.character.level, (this.character.availableHitDice || 0) + Math.max(1, Math.floor(this.character.level / 2)));
        if (this.character.spells) {
          this.character.spells.expendedSlots = {};
        }
        if (isKiMonk) this.character.kiSpent = 0;
        // PHB: finishing a long rest removes one level of exhaustion.
        const hadLegacyExh = (this.character.conditions || []).includes('exhaustion');
        const exhLevel = Math.max(this.character.exhaustion || 0, hadLegacyExh ? 1 : 0);
        if (exhLevel > 0) {
          this.character.exhaustion = exhLevel - 1;
          if (hadLegacyExh) this.character.conditions = this.character.conditions.filter(c => c !== 'exhaustion');
        }
        this.save();
        await window.dndApp.ask({ title: 'Long Rest', message: `Long Rest complete! Fully healed and spell slots refreshed.${isKiMonk ? ' All Ki points are restored.' : ''}${exhLevel > 0 ? ' One level of exhaustion fades.' : ''}`, confirmText: 'OK' });
        this.render();
    });

    // Roll Initiative
    document.getElementById('roll-initiative-card')?.addEventListener('click', () => {
      const { mode, note } = this.condRollOpts('initiative');
      this.diceRoller.roll({
        die: 20,
        count: 1,
        modifier: derived.initiative,
        label: `${this.character.name} Initiative${note}`,
        mode
      });
    });

    // Death saves: manual checkbox tracking persists (checked = count
    // up to that box; unchecked = one below). Reaching three failures
    // marks the hero dead; dropping below three clears it.
    document.querySelectorAll('.death-save-box').forEach(box => {
      box.addEventListener('change', (e) => {
        const type = e.target.getAttribute('data-type');
        const idx = parseInt(e.target.getAttribute('data-idx'), 10) || 1;
        const char = this.character;
        char.deathSaves = char.deathSaves || { successes: 0, failures: 0 };
        char.deathSaves[type === 'success' ? 'successes' : 'failures'] = e.target.checked ? idx : Math.max(0, idx - 1);
        // The sequence over (3 passes = stable, 3 fails = dead) locks the
        // boxes — only the Revive button (or healing back above 0 HP)
        // re-opens anything.
        if ((char.deathSaves.failures || 0) >= 3) char.isDead = true;
        this.save();
        this.render();
      });
    });

    // Roll Death Saving Throw — a real d20 through the 3D dice tray;
    // the outcome applies itself when the die settles.
    document.getElementById('roll-death-save-btn')?.addEventListener('click', () => {
      if (!this.diceRoller || typeof this.diceRoller.roll !== 'function') return;
      this.diceRoller.roll({
        die: 20,
        count: 1,
        modifier: 0,
        label: `${this.character.name} — Death Saving Throw`,
        onLanded: (landed) => this.applyDeathSaveResult(landed)
      });
    });

    // DM revive — clears the dead flag and resets death saves. Hit
    // points stay as they are; heal with the +1/+5 buttons.
    document.getElementById('revive-char-btn')?.addEventListener('click', async () => {
      const killedByExhaustion = (this.character.exhaustion || 0) >= 6;
      const ok = await window.dndApp.ask({
        title: `Revive ${this.character.name}?`,
        message: 'Mark them as alive again? Death saves reset — hit points stay as they are, so heal them with the +1 / +5 buttons.'
          + (killedByExhaustion ? ' Exhaustion level 6 was what killed them, so revive drops it to 5.' : ''),
        confirmText: 'Mark as Alive',
        cancelText: 'Cancel'
      });
      if (!ok) return;
      this.character.isDead = false;
      this.character.deathSaves = { successes: 0, failures: 0 };
      if ((this.character.exhaustion || 0) >= 6) this.character.exhaustion = 5;
      this.save();
      this.render();
    });

    // Roll Checks
    document.querySelectorAll('.roll-check-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const mod = parseInt(e.currentTarget.getAttribute('data-mod'), 10);
        const name = e.currentTarget.getAttribute('data-name');
        const { mode, note } = this.condRollOpts('check');
        this.diceRoller.roll({ die: 20, count: 1, modifier: mod, label: name + note, mode });
      });
    });

    // Roll Saves
    document.querySelectorAll('.roll-save-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const mod = parseInt(e.currentTarget.getAttribute('data-mod'), 10);
        const name = e.currentTarget.getAttribute('data-name');
        const stat = e.currentTarget.getAttribute('data-stat');
        const { mode, note } = this.condRollOpts('save', stat);
        this.diceRoller.roll({ die: 20, count: 1, modifier: mod, label: name + note, mode });
      });
    });

    // Roll Weapon Attack
    document.querySelectorAll('.roll-weapon-attack-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const bonus = parseInt(e.currentTarget.getAttribute('data-bonus'), 10);
        const name = e.currentTarget.getAttribute('data-name');
        const { mode, note } = this.condRollOpts('attack');
        this.diceRoller.roll({ die: 20, count: 1, modifier: bonus, label: name + note, mode });
      });
    });

    // Roll Weapon Damage
    document.querySelectorAll('.roll-weapon-dmg-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const dmgStr = e.currentTarget.getAttribute('data-damage');
        const name = e.currentTarget.getAttribute('data-name');
        // Parse "1d8 + 3 slashing"
        const parts = dmgStr.split(' ');
        const dicePart = parts[0]; // "1d8"
        // Flat damage (no die, e.g. Blowgun "1 +5") never reaches this
        // button — the card shows a constant-damage box instead — but
        // bail out anyway: the roller would fall back to a d20.
        if (!dicePart.includes('d')) return;
        const [cnt, sides] = dicePart.split('d').map(n => parseInt(n, 10));
        let mod = 0;
        if (parts.length >= 3 && (parts[1] === '+' || parts[1] === '-')) {
          mod = parseInt(parts[2], 10) * (parts[1] === '-' ? -1 : 1);
        }
        const dmgType = parts[parts.length - 1];
        this.diceRoller.roll({ die: sides, count: cnt, modifier: mod, label: name, damageType: dmgType });
      });
    });

    // Roll Skill
    document.querySelectorAll('.roll-skill-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const bonus = parseInt(e.currentTarget.getAttribute('data-bonus'), 10);
        const name = e.currentTarget.getAttribute('data-name');
        const { mode, note } = this.condRollOpts('check');
        this.diceRoller.roll({ die: 20, count: 1, modifier: bonus, label: name + note, mode });
      });
    });

    // Roll Spell Damage
    document.querySelectorAll('.roll-spell-dmg-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const dmgStr = e.currentTarget.getAttribute('data-damage');
        const name = e.currentTarget.getAttribute('data-name');
        // Parse simple e.g. "1d10 force" or "4d6 radiant"
        const parts = dmgStr.split(' ');
        const dicePart = parts[0];
        const [cnt, sides] = dicePart.split('d').map(n => parseInt(n, 10));
        const dmgType = parts[parts.length - 1];
        this.diceRoller.roll({ die: sides || 8, count: cnt || 1, modifier: 0, label: name, damageType: dmgType });
      });
    });

    // Open the spell's book explanation (from a known-spell card click;
    // the "Cast" damage button stops interaction bubbling its own way).
    document.querySelectorAll('.spell-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.roll-spell-dmg-btn')) return;
        const spellId = e.currentTarget.getAttribute('data-spell-id');
        if (window.openSpellDetailModal) window.openSpellDetailModal(spellId);
      });
    });

    // Prepared casters: mark / unmark spells as prepared straight from
    // the sheet. Toggling updates the leveled lists (what the character
    // can cast) AND the prepared map, then saves + re-renders.
    document.querySelectorAll('.sheet-prepare-toggle-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const spellId = e.currentTarget.getAttribute('data-spell-id');
        const spell = SPELLS[spellId];
        if (!spell) return;
        const char = this.character;
        if (!char.spells) char.spells = { cantrips: [], expendedSlots: {} };
        char.spells.prepared = char.spells.prepared || {};

        if (char.classId === 'wizard') {
          // Wizards: the spellbook (leveled lists) never changes here —
          // only the prepared subset flips.
          if (char.spells.prepared[spellId]) {
            delete char.spells.prepared[spellId];
          } else {
            const limit = this.getPrepareLimit();
            const current = this.getPreparedLeveledIds().length;
            if (limit && current >= limit) {
              if (!this.openPreparedSwapModal(spellId)) {
                window.dndApp.ask({ title: 'Prepared Spells', message: `Your Wizard can only have ${limit} spell${limit === 1 ? '' : 's'} prepared at once (Wizard level + Int modifier). Unmark one first — the limit grows as you level!`, confirmText: 'OK' });
              }
              return;
            }
            char.spells.prepared[spellId] = true;
          }
          this.save();
          this.render();
          return;
        }

        const key = 'level' + spell.level;
        const list = Array.isArray(char.spells[key]) ? char.spells[key] : [];
        if (list.includes(spellId)) {
          // Un-prepare: drop from the leveled list + prepared map.
          char.spells[key] = list.filter(id => id !== spellId);
          delete char.spells.prepared[spellId];
        } else {
          // Prepare: enforce the prepare limit (casting mod + level). At
          // the limit, offer a one-tap SWITCH — drop an old spell and
          // prepare this one in its place.
          const limit = this.getPrepareLimit();
          let current = 0;
          [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(lvl => {
            const arr = char.spells['level' + lvl];
            if (Array.isArray(arr)) current += arr.length;
          });
          if (limit && current >= limit) {
            if (!this.openPreparedSwapModal(spellId)) {
              window.dndApp.ask({ title: 'Prepared Spells', message: `Your ${CLASSES[char.classId]?.name || 'hero'} can only have ${limit} spell${limit === 1 ? '' : 's'} prepared at once. Unmark one first — the limit grows as you level!`, confirmText: 'OK' });
            }
            return;
          }
          char.spells[key] = [...list, spellId];
          char.spells.prepared[spellId] = true;
        }
        this.save();
        this.render();
      });
    });

    // Equip Armor opens the armor picker (the modal manages equipping
    // itself); Equip Weapon keeps its id binding above. Add Coins
    // opens the purse manager.
    document.getElementById('equip-armor-btn')?.addEventListener('click', () => this.openEquipArmorModal());
    document.getElementById('add-item-btn')?.addEventListener('click', () => this.openAddItemModal());
    // Backpack: search filters chips live; tapping any chip opens its
    // detail modal (description, ammo counter, star, removal).
    const packSearch = document.getElementById('backpack-search');
    const applyPackSearch = () => {
      const q = (packSearch?.value || '').toLowerCase().trim();
      document.querySelectorAll('.pack-chip').forEach(chip => {
        chip.classList.toggle('hidden', !!q && !(chip.getAttribute('data-search') || '').includes(q));
      });
    };
    packSearch?.addEventListener('input', () => { this.backpackSearch = packSearch.value; applyPackSearch(); });
    if (packSearch?.value) applyPackSearch();
    document.querySelectorAll('.pack-chip').forEach(chip => {
      chip.addEventListener('click', () => this.openItemDetailModal(chip.getAttribute('data-item')));
    });

    // Add / remove weapons from the kit (also manages inventory).
    document.getElementById('add-weapon-btn')?.addEventListener('click', () => {
      this.openAddWeaponModal();
    });

    // Edit character details (Bio tab)
    document.getElementById('sheet-edit-details-btn')?.addEventListener('click', () => {
      this.openEditDetailsModal();
    });

    // Rename character (pencil next to the hero's name)
    document.getElementById('sheet-rename-btn')?.addEventListener('click', () => {
      this.openEditDetailsModal({ focusName: true });
    });

    // Background full-description button (Features tab).
    document.querySelectorAll('.bg-detail-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openBackgroundDetailModal(e.currentTarget.getAttribute('data-bg-id'));
      });
    });

    // Tab Switching
    document.querySelectorAll('.sheet-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.activeTab = e.currentTarget.getAttribute('data-tab');
        this.render();
      });
    });

    // Spell Slot Toggles
    document.querySelectorAll('.toggle-slot-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const slotLvl = e.currentTarget.getAttribute('data-slot-level');
        const charClass = CLASSES[this.character.classId];
        let total = 1;
        if (slotLvl === 'pact') {
          total = charClass.spellcasting?.pactSlots?.[this.character.level]?.slots || 2;
        } else if (String(slotLvl).startsWith('arcanum_')) {
          total = 1;
        } else {
          total = (charClass.spellcasting?.spellSlots?.[this.character.level]?.[slotLvl]) || 1;
        }

        if (!this.character.spells) this.character.spells = { cantrips: [], expendedSlots: {} };
        if (!this.character.spells.expendedSlots) this.character.spells.expendedSlots = {};
        const currentExpended = this.character.spells.expendedSlots[slotLvl] || 0;

        // If not all slots are used, use one more; if all used, reset to 0
        if (currentExpended < total) {
          this.character.spells.expendedSlots[slotLvl] = currentExpended + 1;
        } else {
          this.character.spells.expendedSlots[slotLvl] = 0;
        }
        this.save();
        this.render();
      });
    });

    // Ki Points (Monk): the pips set exactly how many points are
    // spent, free rolls (unarmed strike, Deflect Missiles) hit the
    // dice tray without touching the pool, and spend buttons pay
    // their cost in one tap — Flurry of Blows even rolls its two
    // strikes. The dead cannot draw on Ki — gated with the same
    // modal style as resting.
    const kiGate = async () => {
      await window.dndApp.ask({ title: 'Ki Points', message: `${this.character.name} is dead — the dead cannot draw on Ki. Revive them with "Mark as Alive (DM Revive)" first.`, confirmText: 'OK' });
    };
    const kiDerived = () => {
      const d = derived || calculateDerivedStats(this.character);
      const martialDie = this.character.level >= 17 ? 10 : this.character.level >= 11 ? 8 : this.character.level >= 5 ? 6 : 4;
      const atkMod = Math.max(d.abilityMods.str, d.abilityMods.dex);
      return { d, martialDie, atkMod, unarmedAtk: d.profBonus + atkMod };
    };
    document.querySelectorAll('.ki-pip-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (this.character.isDead) return kiGate();
        const idx = parseInt(btn.getAttribute('data-ki-index'), 10) || 0;
        const maxKi = this.character.level;
        const spent = Math.min(this.character.kiSpent || 0, maxKi);
        // Pip i is spent when i < kiSpent: clicking an available pip
        // spends down to (and including) it; clicking a spent pip
        // regains back to it.
        this.character.kiSpent = idx < spent ? idx : idx + 1;
        this.save();
        this.render();
      });
    });
    document.querySelectorAll('.ki-roll-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (this.character.isDead) return kiGate();
        const kind = btn.getAttribute('data-ki-roll');
        const { d, martialDie, atkMod, unarmedAtk } = kiDerived();
        if (kind === 'unarmed-attack') {
          const { mode, note } = this.condRollOpts('attack');
          this.diceRoller.roll({ die: 20, count: 1, modifier: unarmedAtk, label: 'Unarmed Strike Attack' + note, mode });
        } else if (kind === 'unarmed-damage') {
          this.diceRoller.roll({ die: martialDie, count: 1, modifier: atkMod, label: 'Unarmed Strike Damage', damageType: 'bludgeoning' });
        } else if (kind === 'deflect') {
          const deflectMod = d.abilityMods.dex + this.character.level;
          this.diceRoller.roll({ die: 10, count: 1, modifier: deflectMod, label: `Deflect Missiles — 1d10 + ${deflectMod} (DEX ${formatModifier(d.abilityMods.dex)} + level ${this.character.level})` });
        }
      });
    });
    document.querySelectorAll('.ki-spend-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (this.character.isDead) return kiGate();
        const cost = parseInt(btn.getAttribute('data-ki-cost'), 10) || 1;
        const action = btn.getAttribute('data-ki-action') || '';
        const maxKi = this.character.level;
        const spent = Math.min(this.character.kiSpent || 0, maxKi);
        if (maxKi - spent < cost) {
          await window.dndApp.ask({
            title: 'Ki Points',
            message: `Not enough Ki — that move costs ${cost}, and only ${maxKi - spent} remain. Finish a Short or Long Rest to regain all Ki points.`,
            confirmText: 'OK'
          });
          return;
        }
        this.character.kiSpent = spent + cost;
        this.save();
        // Flurry of Blows pays its Ki up front and rolls its two
        // unarmed strikes immediately — they ARE the bonus action.
        if (action === 'flurry') {
          const { unarmedAtk } = kiDerived();
          const { mode, note } = this.condRollOpts('attack');
          this.diceRoller.roll({ die: 20, count: 1, modifier: unarmedAtk, label: 'Flurry of Blows — Strike 1 (unarmed)' + note, mode });
          this.diceRoller.roll({ die: 20, count: 1, modifier: unarmedAtk, label: 'Flurry of Blows — Strike 2 (unarmed)' + note, mode });
        }
        this.render();
      });
    });

    // Conditions: Add opens the explained picker; tapping a chip opens
    // its description with Remove in the footer; each chip's ✕ removes
    // that condition directly; the compact eraser clears everything.
    // Exhaustion manages via its own modal. Nothing is ever cleared
    // automatically (except the PHB rule: a long rest removes one
    // exhaustion level, and level 6 is death).
    document.getElementById('add-condition-btn')?.addEventListener('click', () => this.openAddConditionModal());
    document.getElementById('clear-conditions-btn')?.addEventListener('click', () => {
      this.character.conditions = [];
      this.character.exhaustion = 0;
      this.save();
      this.render();
    });
    document.querySelectorAll('.condition-remove-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-condition');
        this.character.conditions = (this.character.conditions || []).filter(c => c !== id);
        this.save();
        this.render();
      });
    });
    document.querySelectorAll('.condition-chip-btn').forEach(chip => {
      chip.addEventListener('click', () => this.openConditionDetailModal(chip.getAttribute('data-condition')));
    });
    document.querySelectorAll('.exh-chip-btn').forEach(btn => {
      btn.addEventListener('click', () => this.openExhaustionModal());
    });
    document.querySelectorAll('.coin-chip-btn').forEach(btn => {
      btn.addEventListener('click', () => this.openAddCoinsModal());
    });

    // Hero Notes tab: the composer writes to the shared journal auto-
    // tagged with this character; edit and delete work per note.
    document.getElementById('sheet-note-save-btn')?.addEventListener('click', () => {
      const text = (document.getElementById('sheet-note-text')?.value || '').trim();
      if (!text) return;
      saveNote({
        id: this.editingNoteId || undefined,
        title: (document.getElementById('sheet-note-title')?.value || '').trim(),
        text,
        characterId: this.character.id
      });
      this.editingNoteId = null;
      this.render();
    });
    document.getElementById('sheet-note-cancel-btn')?.addEventListener('click', () => {
      this.editingNoteId = null;
      this.render();
    });
    document.querySelectorAll('.sheet-note-edit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.editingNoteId = btn.getAttribute('data-note-id');
        this.render();
      });
    });
    document.querySelectorAll('.sheet-note-delete-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-note-id');
        const ok = await window.dndApp.ask({ title: 'Delete Note', message: 'Delete this note? This cannot be undone.', confirmText: 'Delete', cancelText: 'Keep it' });
        if (!ok) return;
        deleteNote(id);
        if (this.editingNoteId === id) this.editingNoteId = null;
        this.render();
      });
    });
  }
}
