import { RACES } from '../data/races.js';
import { CLASSES } from '../data/classes.js';
import { SUBCLASSES, ELDRITCH_INVOCATIONS } from '../data/subclasses.js';
import { BACKGROUNDS } from '../data/backgrounds.js';
import { SPELLS, bySpellName, isSpellPrepared, getKnownSpellIds, spellBadgeClass, renderSpellRoleLegend, getSpellsForClass, isPreparedClass, isKnownOnlyClass } from '../data/spells.js';
import { openBackgroundDetailModal } from './backgroundDetailModal.js';
import { calculateDerivedStats, formatModifier } from '../services/characterModel.js';
import { saveCharacter, exportCharacterToJSON } from '../services/storageService.js';
import { generateCharacterPDF } from '../services/pdfExportService.js';
import { openLevelUpModal } from './levelUpModal.js';
import { openRulesModal } from './rulesModal.js';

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
    this.activeTab = 'combat'; // 'combat', 'skills', 'spells', 'features', 'bio'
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
        <p id="edit-alignment-help" class="text-[11px] text-amber-200/80 leading-relaxed bg-stone-950/60 border border-stone-800 rounded-xl p-3 mt-2">${ALIGNMENT_INFO[currentAlignment] || 'A custom alignment chosen during creation.'}</p>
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
          <button type="button" id="edit-details-save-btn" class="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-stone-950 text-sm font-bold shadow-lg transition flex items-center gap-1.5">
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
  //    may never name a spell outside the book, and a legacy wizard
  //    with an empty map gets their first book spells auto-prepared
  //    (up to the limit) so the sheet stays immediately playable.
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

    // Wizard: prepared ⊆ spellbook.
    Object.keys(char.spells.prepared).forEach(id => { if (!book.has(id)) delete char.spells.prepared[id]; });
    const currentlyPrepared = this.getPreparedLeveledIds();
    if (currentlyPrepared.length === 0 && book.size > 0) {
      const limit = this.getPrepareLimit() || 1;
      const orderedBook = [1, 2, 3, 4, 5, 6, 7, 8, 9]
        .flatMap(lvl => (char.spells['level' + lvl] || []).filter(id => SPELLS[id] && SPELLS[id].level === lvl));
      orderedBook.slice(0, limit).forEach(id => { char.spells.prepared[id] = true; });
    }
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

    const hpPercent = Math.min(100, Math.max(0, (char.currentHp / derived.maxHp) * 100));
    let hpColor = 'bg-emerald-500';
    if (hpPercent <= 25) hpColor = 'bg-red-500';
    else if (hpPercent <= 50) hpColor = 'bg-amber-500';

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
                <h1 class="text-2xl sm:text-3xl font-black font-medieval text-amber-300">${char.name}</h1>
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

            ${char.level < 20 ? `
              <button id="sheet-levelup-btn" class="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-stone-950 font-bold text-xs transition flex items-center gap-1.5 shadow-lg">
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
                <span class="text-xs text-stone-400 font-medium">
                  Max: <strong class="text-stone-200">${derived.maxHp}</strong> | Temp: <strong class="text-amber-300">${char.tempHp || 0}</strong>
                </span>
              </div>

              <!-- HP Bar -->
              <div class="w-full h-4 bg-stone-950 rounded-full overflow-hidden p-0.5 border border-stone-800 mb-3">
                <div class="h-full rounded-full transition-all duration-300 ${hpColor}" style="width: ${hpPercent}%"></div>
              </div>

              <div class="flex items-center justify-between">
                <div class="text-3xl font-black font-medieval ${char.currentHp === 0 ? 'text-red-500 animate-pulse' : 'text-stone-100'}">
                  ${char.currentHp} <span class="text-stone-500 text-lg font-normal">/ ${derived.maxHp}</span>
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

            <!-- Death Saves (Shown if 0 HP) -->
            ${char.currentHp === 0 ? `
              <div class="mt-4 p-3 rounded-xl bg-red-950/30 border border-red-800/40 flex items-center justify-between">
                <div class="text-xs font-bold text-red-300">Death Saves:</div>
                <div class="flex items-center gap-4 text-xs">
                  <div class="flex items-center gap-1 text-emerald-400">
                    <span>Pass:</span>
                    <input type="checkbox" class="death-save-box" data-type="success" data-idx="1" ${char.deathSaves.successes >= 1 ? 'checked' : ''}>
                    <input type="checkbox" class="death-save-box" data-type="success" data-idx="2" ${char.deathSaves.successes >= 2 ? 'checked' : ''}>
                    <input type="checkbox" class="death-save-box" data-type="success" data-idx="3" ${char.deathSaves.successes >= 3 ? 'checked' : ''}>
                  </div>
                  <div class="flex items-center gap-1 text-rose-400">
                    <span>Fail:</span>
                    <input type="checkbox" class="death-save-box" data-type="failure" data-idx="1" ${char.deathSaves.failures >= 1 ? 'checked' : ''}>
                    <input type="checkbox" class="death-save-box" data-type="failure" data-idx="2" ${char.deathSaves.failures >= 2 ? 'checked' : ''}>
                    <input type="checkbox" class="death-save-box" data-type="failure" data-idx="3" ${char.deathSaves.failures >= 3 ? 'checked' : ''}>
                  </div>
                </div>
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
          <div class="p-4 rounded-2xl bg-stone-900 border border-stone-800 text-center shadow-lg">
            <span class="text-[11px] uppercase tracking-wider text-stone-400 font-bold flex items-center justify-center gap-1">
              <i data-lucide="footprints" class="w-3.5 h-3.5 text-amber-400"></i> Speed
            </span>
            <div class="text-3xl font-black font-medieval text-stone-100 mt-1">${derived.speed} <span class="text-sm font-normal text-stone-500">ft</span></div>
            <span class="text-[10px] text-stone-500 mt-0.5 block">Per combat turn</span>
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
      case 'bio': return this.renderBioTab(derived);
      default: return '';
    }
  }

  renderCombatTab(derived) {
    return `
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-bold font-medieval text-amber-300">Equipped Weapons & Attacks</h3>
          <span class="text-xs text-stone-400">Click any attack or damage to roll with modifiers</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          ${derived.attacks.map(atk => `
            <div class="p-4 rounded-xl bg-stone-900 border border-stone-800 flex flex-col justify-between shadow">
              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <h4 class="font-bold text-base text-stone-100 font-medieval">${atk.name}</h4>
                  <span class="text-xs px-2 py-0.5 rounded bg-stone-800 text-stone-300">${atk.properties || 'Melee'}</span>
                </div>
                <div class="text-xs text-stone-400 mb-3">Damage: <strong class="text-amber-300">${atk.damage}</strong></div>
              </div>

              <div class="grid grid-cols-2 gap-2 pt-2.5 border-t border-stone-800">
                <button class="roll-weapon-attack-btn px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition flex items-center justify-center gap-1 shadow" data-name="${atk.name} Attack" data-bonus="${atk.atkBonus}">
                  <i data-lucide="crosshair" class="w-3.5 h-3.5"></i> Attack (${formatModifier(atk.atkBonus)})
                </button>
                <button class="roll-weapon-dmg-btn px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold text-xs border border-stone-700 transition flex items-center justify-center gap-1" data-name="${atk.name} Damage" data-damage="${atk.damage}">
                  <i data-lucide="sword" class="w-3.5 h-3.5"></i> Damage
                </button>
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
    const bookByLevel = (isPreparedCaster && maxSpellLevel > 0)
      ? (isWizard
          // A wizard's "book" is what they've LEARNED (their levelN
          // lists), not the entire class list — they can only prepare
          // spells from their own spellbook.
          ? [1, 2, 3, 4, 5, 6, 7, 8, 9]
              .filter(lvl => lvl <= maxSpellLevel && (char.spells['level' + lvl] || []).some(id => SPELLS[id]))
              .map(lvl => ({ lvl, spells: (char.spells['level' + lvl] || []).map(id => SPELLS[id]).filter(Boolean).sort(bySpellName) }))
          : [1, 2, 3, 4, 5, 6, 7, 8, 9]
              .filter(lvl => lvl <= maxSpellLevel)
              .map(lvl => ({ lvl, spells: getSpellsForClass(char.classId).filter(s => s.level === lvl) }))
        ).filter(g => g.spells.length > 0)
      : [];

    const renderCard = (s) => `
      <div class="p-4 rounded-xl bg-stone-900 border border-stone-800 flex flex-col justify-between cursor-pointer hover:border-amber-500/60 transition spell-card" data-spell-id="${s.id}">
        <div>
          <div class="flex items-center justify-between mb-1">
            <span class="font-bold text-sm text-stone-100">${s.name}</span>
            <span class="text-[11px] px-2 py-0.5 rounded ${spellBadgeClass(s)}">${s.roleBadge || s.school}</span>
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

        <!-- Role badge legend: what each colored label means -->
        <div class="p-3 rounded-xl bg-stone-900 border border-stone-800">
          ${renderSpellRoleLegend()}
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
            <span class="text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${prepareLimit && preparedCount > prepareLimit ? 'bg-red-500/15 border border-red-600/40 text-red-800' : 'bg-amber-500/20 border border-amber-600/40 text-amber-800'}">Prepared: ${preparedCount}${prepareLimit ? ' / ' + prepareLimit : ''}</span>
          </summary>
          <div class="px-4 pb-4 space-y-4">
            ${bookByLevel.map(g => `
              <div>
                <div class="text-[11px] uppercase tracking-wider text-stone-400 font-bold mb-1.5">${g.lvl === 1 ? '1st' : g.lvl === 2 ? '2nd' : g.lvl === 3 ? '3rd' : g.lvl + 'th'}-Level Spells</div>
                <div class="space-y-1.5">
                  ${g.spells.map(s => {
                    const isOn = isWizard
                      ? !!(char.spells.prepared && char.spells.prepared[s.id])
                      : ((char.spells && char.spells['level' + g.lvl]) || []).includes(s.id);
                    return `
                      <div class="p-2.5 rounded-lg border flex items-center gap-2 cursor-pointer transition spell-card ${isOn ? 'border-emerald-600/50 bg-emerald-500/10' : 'border-stone-800 bg-stone-950 hover:border-stone-700'}" data-spell-id="${s.id}" title="Click to read the full spell explanation">
                        <span class="font-bold text-xs text-stone-100 truncate">${s.name}</span>
                        <span class="text-[10px] px-1.5 py-0.5 rounded ${spellBadgeClass(s)} shrink-0 hidden sm:inline-block">${s.roleBadge || s.school}</span>
                        <button type="button" class="sheet-prepare-toggle-btn ml-auto px-2.5 py-1 rounded-lg text-[10px] font-bold transition shrink-0 ${isOn ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'bg-stone-800 text-stone-300 border border-stone-600/60 hover:bg-stone-700'}" data-spell-id="${s.id}">${isOn ? '✓ Prepared' : 'Prepare'}</button>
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

        <!-- Leveled Spells (1st through 9th Level) -->
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(lvl => {
          const ids = isWizard
            ? this.getPreparedLeveledIds().filter(id => (SPELLS[id] ? SPELLS[id].level : 0) === lvl)
            : (char.spells && char.spells['level' + lvl]) || [];
          const cards = ids.map(id => SPELLS[id]).filter(Boolean).sort(bySpellName);
          if (cards.length === 0) return '';
          const ordinal = lvl === 1 ? '1st' : lvl === 2 ? '2nd' : lvl === 3 ? '3rd' : `${lvl}th`;
          return `
            <div>
              <h4 class="text-xs uppercase tracking-wider text-amber-400 font-bold mb-3">${ordinal}-Level Spells</h4>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                ${cards.map(renderCard).join('')}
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

    return `
      <div class="space-y-6">
        
        <!-- Inventory & Wealth -->
        <div class="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4 shadow">
          <div class="flex items-center justify-between border-b border-stone-800 pb-3">
            <h3 class="font-bold text-sm text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <i data-lucide="coins" class="w-4 h-4"></i> Character Currency
            </h3>
            <div class="flex items-center gap-3 text-xs">
              <span class="text-amber-400 font-bold">GP: ${char.currency?.gp || 10}</span>
              <span class="text-stone-300">SP: ${char.currency?.sp || 0}</span>
              <span class="text-amber-600">CP: ${char.currency?.cp || 0}</span>
            </div>
          </div>

          <div>
            <div class="text-xs font-bold text-stone-400 mb-2">Inventory Items:</div>
            <div class="flex flex-wrap gap-1.5">
              ${(char.inventory || []).map(item => `
                <span class="px-3 py-1.5 rounded-lg bg-stone-950 border border-stone-800 text-stone-200 text-xs">
                  ${item}
                </span>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- Personality & Backstory -->
        <div class="flex items-center justify-between gap-3 flex-wrap">
          <h3 class="text-sm font-bold uppercase tracking-wider text-amber-400">Personality &amp; Backstory</h3>
          <button type="button" id="sheet-edit-details-btn" class="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold transition flex items-center gap-1.5 shadow">
            <i data-lucide="pencil" class="w-3.5 h-3.5"></i> Edit Details
          </button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="p-4 rounded-xl bg-stone-900 border border-stone-800">
            <h4 class="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1">Personality Traits</h4>
            <p class="text-xs text-stone-300 leading-relaxed">${char.personalityTraits || 'None specified.'}</p>
          </div>
          <div class="p-4 rounded-xl bg-stone-900 border border-stone-800">
            <h4 class="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1">Ideals</h4>
            <p class="text-xs text-stone-300 leading-relaxed">${char.ideals || 'None specified.'}</p>
          </div>
          <div class="p-4 rounded-xl bg-stone-900 border border-stone-800">
            <h4 class="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1">Bonds</h4>
            <p class="text-xs text-stone-300 leading-relaxed">${char.bonds || 'None specified.'}</p>
          </div>
          <div class="p-4 rounded-xl bg-stone-900 border border-stone-800">
            <h4 class="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1">Flaws</h4>
            <p class="text-xs text-stone-300 leading-relaxed">${char.flaws || 'None specified.'}</p>
          </div>
        </div>

        <div class="p-4 rounded-xl bg-stone-900 border border-stone-800">
          <h4 class="text-xs font-bold uppercase tracking-wider text-amber-400 mb-2">Backstory</h4>
          <p class="text-xs text-stone-300 leading-relaxed">${char.backstory || 'No backstory recorded yet.'}</p>
        </div>

      </div>
    `;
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
    // animation with the result hidden until it lands)
    document.getElementById('sheet-levelup-btn')?.addEventListener('click', () => {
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
        this.character.currentHp = Math.min(derived.maxHp, Math.max(0, this.character.currentHp + delta));
        this.save();
        this.render();
      });
    });

    // Short Rest
    document.getElementById('short-rest-btn')?.addEventListener('click', async () => {
      const charClass = CLASSES[this.character.classId] || { name: this.character.customClassName || 'Adventurer', hitDie: 8 };
      const availableDice = this.character.availableHitDice !== undefined ? this.character.availableHitDice : this.character.level;
      if (availableDice <= 0) {
        await window.dndApp.ask({ title: 'Short Rest', message: 'No Hit Dice remaining! Take a Long Rest to recover your Hit Dice.', confirmText: 'OK' });
        return;
      }
      const wantsHitDie = await window.dndApp.ask({
        title: 'Short Rest',
        message: `Use a Hit Die (1d${charClass.hitDie} + CON mod) to heal during this Short Rest?`,
        confirmText: 'Use Hit Die',
        cancelText: 'Skip'
      });
      if (!wantsHitDie) return;

      const roll = Math.floor(Math.random() * charClass.hitDie) + 1;
      const healAmount = Math.max(1, roll + derived.abilityMods.con);
      this.character.availableHitDice = availableDice - 1;
      this.character.currentHp = Math.min(derived.maxHp, this.character.currentHp + healAmount);

      // Warlocks recover pact magic slots on short rest
      if (this.character.classId === 'warlock') {
        this.character.spells = this.character.spells || {};
        this.character.spells.expendedSlots = this.character.spells.expendedSlots || {};
        this.character.spells.expendedSlots['pact'] = 0;
      }

      this.save();
      await window.dndApp.ask({
        title: 'Short Rest',
        message: `Short Rest complete! Rolled 1d${charClass.hitDie} [${roll}] + CON mod (${derived.abilityMods.con}) &rarr; Regained ${healAmount} HP.`,
        confirmText: 'OK'
      });
      this.render();
    });

    // Long Rest
    document.getElementById('long-rest-btn')?.addEventListener('click', async () => {
      const ok = await window.dndApp.ask({
        title: 'Long Rest',
        message: 'Take an 8-hour Long Rest? This will restore all HP, reset spell slots, and regain half of your maximum Hit Dice.',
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
        this.save();
        await window.dndApp.ask({ title: 'Long Rest', message: 'Long Rest complete! Fully healed and spell slots refreshed.', confirmText: 'OK' });
        this.render();
    });

    // Roll Initiative
    document.getElementById('roll-initiative-card')?.addEventListener('click', () => {
      this.diceRoller.roll({
        die: 20,
        count: 1,
        modifier: derived.initiative,
        label: `${this.character.name} Initiative`
      });
    });

    // Roll Checks
    document.querySelectorAll('.roll-check-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const mod = parseInt(e.currentTarget.getAttribute('data-mod'), 10);
        const name = e.currentTarget.getAttribute('data-name');
        this.diceRoller.roll({ die: 20, count: 1, modifier: mod, label: name });
      });
    });

    // Roll Saves
    document.querySelectorAll('.roll-save-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const mod = parseInt(e.currentTarget.getAttribute('data-mod'), 10);
        const name = e.currentTarget.getAttribute('data-name');
        this.diceRoller.roll({ die: 20, count: 1, modifier: mod, label: name });
      });
    });

    // Roll Weapon Attack
    document.querySelectorAll('.roll-weapon-attack-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const bonus = parseInt(e.currentTarget.getAttribute('data-bonus'), 10);
        const name = e.currentTarget.getAttribute('data-name');
        this.diceRoller.roll({ die: 20, count: 1, modifier: bonus, label: name });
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
        this.diceRoller.roll({ die: 20, count: 1, modifier: bonus, label: name });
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
  }
}
