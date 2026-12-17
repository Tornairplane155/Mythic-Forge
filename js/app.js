import { getSavedCharacters, saveCharacter, deleteCharacter, duplicateCharacter, exportAllCharactersToJSON, importCharactersFromJSON, getFolders, saveFolders } from './services/storageService.js';
import { generateRandomCharacter, generateFourRandomHeroes } from './services/randomHeroGenerator.js';
import { generateCharacterPDF } from './services/pdfExportService.js';
import { DiceRoller } from './components/diceRoller.js';
import { CharacterSheet } from './components/characterSheet.js';
import { renderRulesModal, openRulesModal } from './components/rulesModal.js';
import { openSpellDetailModal } from './components/spellDetailModal.js';
import { openLevelUpModal } from './components/levelUpModal.js';
import { openFeatureIntroModal } from './components/featureIntroModal.js';
import { renderQuickCreatePage } from './components/quickCreatePage.js';
import { openUserProfileModal } from './components/userProfileModal.js';
import { renderUserBadge } from './services/profileService.js';
import { RACES } from './data/races.js';
import { CLASSES } from './data/classes.js';
import { ARMOR, WEAPONS, GEAR } from './data/equipment.js';
import { SPELLS, bySpellName } from './data/spells.js';
import { calculateDerivedStats } from './services/characterModel.js';
import { getFavorites, toggleFavorite } from './services/favoritesService.js';
import { getNotes, saveNote, deleteNote } from './services/notesService.js';
import { CONDITIONS, exhaustionEffectText, isSpeedAltered, isMaxHpAltered } from './data/conditions.js';

// Tiny rose pills for a hero's active conditions, shown on the roster
// card and folder rows the same way the ☠ DEAD badge marks the fallen.
// Hovering a pill shows the one-line reminder of what it does.
// Exhaustion shows its level (1-6, PHB cumulative).
const conditionPills = (c) => {
  const hasLegacyExh = (c.conditions || []).includes('exhaustion');
  const exh = Math.max(c.exhaustion || 0, hasLegacyExh ? 1 : 0);
  const exhPill = exh ? `<span class="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-950/70 border border-rose-700 text-rose-200 whitespace-nowrap" title="${exhaustionEffectText(exh)} — a long rest removes one level">Exhaustion ${exh}</span>` : '';
  return exhPill + (c.conditions || [])
    .filter(id => id !== 'exhaustion')
    .map(id => CONDITIONS[id])
    .filter(Boolean)
    .map(cond => `<span class="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-950/70 border border-rose-700 text-rose-200 whitespace-nowrap" title="${cond.summary}">${cond.name}</span>`)
    .join('');
};

class App {
  constructor() {
    this.currentView = 'roster'; // 'roster' (Home), 'equipment', 'spells', 'notes', 'folders', 'import', 'export', 'quick', 'sheet'
    this.activeCharacter = null;
    this.pendingDeleteId = null;
    this.creatingFolder = false; // inline "New Folder" input is showing
    this.editingFolderId = null; // folder being renamed inline
    this.equipSearch = '';
    this.equipType = 'all'; // 'all' | 'armor' | 'weapon' | 'gear'
    this.spellSearch = '';
    this.equipSort = 'category'; // 'category' | 'name' | 'name-desc'
    this.spellSort = 'level'; // 'level' | 'name' | 'name-desc'
    this.spellClass = ''; // '' = all classes, else a class id (spell list filter)
    this.notesSort = 'newest'; // 'newest' | 'oldest' | 'character'
    this.noteBadgeColor = null; // composer's picked badge ink (null = auto per hero)
    this.editingNoteId = null;
    this.diceRoller = new DiceRoller('dice-tray-container');

    // Generate 4 randomized starter heroes for the session (per Q3 user instruction: random every time!)
    this.randomStarters = generateFourRandomHeroes();
  }

  init() {
    this.diceRoller.initUI();
    renderRulesModal();
    window.openRulesModal = openRulesModal;
    window.openSpellDetailModal = openSpellDetailModal;
    window.dndApp = this;
    // Round user badge (top-right): opens the profile / cloud-save modal.
    document.getElementById('user-profile-btn')?.addEventListener('click', () => { openUserProfileModal(); });
    renderUserBadge();
    this.render();
  }

  openNextLevelUpIfPending(character) {
    if (character && character.isDead) {
      this.ask({ title: 'Level Up', message: `${character.name} is dead — the dead cannot level up. Revive them first.`, confirmText: 'OK' });
      return;
    }
    const level = character ? (character.level || 1) : 1;
    const targetLevel = level + 1;
    if (targetLevel > 20) {
      this.ask({ title: 'Max Level', message: 'This character is already at the maximum level (Level 20)!', confirmText: 'OK' });
      return;
    }
    openLevelUpModal(character, (updated) => {
      this.activeCharacter = updated;
      saveCharacter(updated);
      this.render();
    }, this.diceRoller, targetLevel);
  }

  handleNewCharacter(char) {
    saveCharacter(char);
    this.activeCharacter = char;
    const targetLevel = char.targetStartingLevel;
    delete char.targetStartingLevel;
    saveCharacter(char);

    this.currentView = 'sheet';
    this.render();

    // First-creation feature walkthrough: pop up a quick explainer of
    // the racial traits + class features the new hero starts with. Any
    // pending "advance to starting level" sequence waits until the
    // popup is dismissed so the two never stack.
    const afterIntro = () => {
      if (targetLevel && targetLevel > (char.level || 1)) {
        this.startSequentialLevelUp(char, targetLevel);
      }
    };
    const shown = openFeatureIntroModal(char, afterIntro);
    if (!shown) afterIntro();
  }

  startSequentialLevelUp(character, targetLevel) {
    if (!character || !targetLevel || character.level >= targetLevel) return;

    const currentLvl = character.level || 1;
    const nextLvl = currentLvl + 1;
    const isSingleStep = targetLevel === nextLvl;

    const message = isSingleStep
      ? `You selected starting Level <strong>${targetLevel}</strong> for <strong>${character.name}</strong>.<br><br>Let's advance your hero to Level 2 so you can roll your Hit Points and unlock your new class features!`
      : `You selected starting Level <strong>${targetLevel}</strong> for <strong>${character.name}</strong>.<br><br>Let's advance your hero level-by-level so you can roll Hit Points, choose your Archetype, and select your new spells!`;

    this.ask({
      title: 'Advancing to Level ' + targetLevel,
      message,
      confirmText: 'Continue to Level ' + nextLvl,
      cancelText: 'Stay at Level ' + currentLvl
    }).then((proceed) => {
      if (!proceed) return;
      this._runNextSequentialLevelUp(character, targetLevel);
    });
  }

  _runNextSequentialLevelUp(character, targetLevel) {
    if (!character || character.level >= targetLevel) {
      this.ask({
        title: 'Level ' + character.level + ' Ready!',
        message: `<strong>${character.name}</strong> has reached Level <strong>${character.level}</strong> and is fully prepared for adventure!`,
        confirmText: 'View Character Sheet'
      });
      return;
    }

    const nextLvl = (character.level || 1) + 1;
    openLevelUpModal(character, (updated) => {
      this.activeCharacter = updated;
      saveCharacter(updated);
      this.render();

      if (updated.level < targetLevel) {
        setTimeout(() => {
          this._runNextSequentialLevelUp(updated, targetLevel);
        }, 150);
      } else {
        setTimeout(() => {
          this.ask({
            title: 'Level ' + targetLevel + ' Complete!',
            message: `<strong>${updated.name}</strong> is now Level <strong>${targetLevel}</strong> with all Hit Points, features, and choices recorded!`,
            confirmText: 'View Character Sheet'
          });
        }, 150);
      }
    }, this.diceRoller, nextLvl);
  }

  render() {
    const mainContainer = document.getElementById('app-main');
    if (!mainContainer) return;

    this.renderTabs();

    if (this.currentView === 'roster') {
      this.renderRoster(mainContainer);
    } else if (this.currentView === 'equipment') {
      this.renderEquipmentPage(mainContainer);
    } else if (this.currentView === 'spells') {
      this.renderSpellsPage(mainContainer);
    } else if (this.currentView === 'notes') {
      this.renderNotesPage(mainContainer);
    } else if (this.currentView === 'folders') {
      this.renderFoldersPage(mainContainer);
    } else if (this.currentView === 'data') {
      this.renderDataPage(mainContainer);
    } else if (this.currentView === 'quick') {
      mainContainer.innerHTML = `<div id="quick-create-page-container"></div>`;
      renderQuickCreatePage('quick-create-page-container',
        (char) => {
          this.handleNewCharacter(char);
        },
        () => {
          this.currentView = 'roster';
          this.render();
        });
    } else if (this.currentView === 'sheet') {
      mainContainer.innerHTML = `<div id="sheet-container"></div>`;
      new CharacterSheet('sheet-container', this.activeCharacter, this.diceRoller, {
        onBack: () => {
          this.currentView = 'roster';
          this.render();
        }
      }).render();
    }

    if (window.lucide) window.lucide.createIcons();
  }

  // Top tab bar under the site header. Home is the roster; everything
  // else is a standalone page that works without any character.
  renderTabs() {
    const nav = document.getElementById('app-tabs');
    if (!nav) return;
    const tabs = [
      { id: 'home', label: 'Home', icon: 'home' },
      { id: 'equipment', label: 'Equipment', icon: 'sword' },
      { id: 'spells', label: 'Spells', icon: 'sparkles' },
      { id: 'notes', label: 'Notes', icon: 'sticky-note' },
      { id: 'folders', label: 'Folders', icon: 'folder' },
      { id: 'data', label: 'Import/Export', icon: 'arrow-down-up' }
    ];
    const current = this.currentView === 'roster' ? 'home' : this.currentView;
    nav.innerHTML = `
      <div class="flex gap-1 overflow-x-auto md:justify-center py-1">
        ${tabs.map(t => `
          <button class="app-tab-btn px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${current === t.id ? 'bg-crimson-600 text-white shadow' : 'text-amber-100/80 hover:bg-white/10'}" data-tab="${t.id}">
            <i data-lucide="${t.icon}" class="w-3.5 h-3.5"></i> ${t.label}
          </button>
        `).join('')}
      </div>
    `;
    nav.querySelectorAll('.app-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-tab');
        this.currentView = id === 'home' ? 'roster' : id;
        this.editingNoteId = null;
        this.creatingFolder = false;
        this.editingFolderId = null;
        this.render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  // Shared page shell: title + subtitle + parchment content container.
  pageShell(title, subtitle, body) {
    return `
      <div class="max-w-6xl mx-auto px-4 py-6 space-y-5">
        <div>
          <h1 class="text-3xl font-black font-medieval text-stone-100">${title}</h1>
          <p class="text-sm text-stone-400 mt-0.5">${subtitle}</p>
        </div>
        ${body}
      </div>
    `;
  }

  // ★ Equipment browser --------------------------------------------------
  renderEquipmentPage(container) {
    const favs = getFavorites();
    const favorite = (kind, id) => (kind === 'spell' ? favs.spells : favs.items).includes(id);

    const card = (id, name, detail) => {
      const fav = favorite('item', id);
      return `
        <div class="p-3 rounded-xl border flex items-start gap-2 transition ${fav ? 'bg-stone-900 border-amber-600/50' : 'bg-stone-900 border-stone-800'}" data-search-name="${name}">
          <div class="min-w-0 flex-1">
            <div class="font-bold text-xs text-stone-100">${name}</div>
            <div class="text-[11px] text-stone-400 mt-0.5 leading-relaxed">${detail}</div>
          </div>
          <button type="button" class="fav-btn p-1.5 rounded-lg shrink-0 transition ${fav ? 'text-amber-500 hover:bg-stone-800' : 'text-stone-500 hover:text-amber-400 hover:bg-stone-800'}" data-kind="item" data-fav-id="${id}" title="${fav ? 'Remove from favorites' : 'Favorite'}">
            <i data-lucide="star" class="w-4 h-4 ${fav ? 'fill-current' : ''}"></i>
          </button>
        </div>
      `;
    };

    const armorCard = (id, a) => card(id, a.name,
      a.type === 'shield'
        ? `Shield • +${a.acBonus} AC • ${a.cost}`
        : `Armor (${a.type}) • AC ${a.baseAC}${a.dexMod ? ' + DEX' : ''}${a.maxDex ? ' (max +' + a.maxDex + ')' : ''} • ${a.cost}${a.stealthDisadv ? ' • Stealth ⚠' : ''}${a.minStr ? ' • STR ' + a.minStr + '+' : ''}`);
    const weaponCard = (id, w) => card(id, w.name,
      `${w.damage ? w.damage + ' ' + w.damageType : 'No damage'} • ${(w.properties || []).join(', ') || 'Melee'} • ${w.weight} lb.`);
    const gearCard = (id, g) => card(id, g.name, `${g.cost}${g.weight ? ' • ' + g.weight + ' lb.' : ''} • ${g.effect}`);

    const armorGroups = [
      { label: 'Light Armor', items: Object.entries(ARMOR).filter(([, a]) => a.type === 'light') },
      { label: 'Medium Armor', items: Object.entries(ARMOR).filter(([, a]) => a.type === 'medium') },
      { label: 'Heavy Armor', items: Object.entries(ARMOR).filter(([, a]) => a.type === 'heavy') },
      { label: 'Shields', items: Object.entries(ARMOR).filter(([, a]) => a.type === 'shield') }
    ];
    const weaponGroups = [
      { label: 'Simple Melee Weapons', items: Object.entries(WEAPONS).filter(([, w]) => w.category === 'simple' && w.type === 'melee') },
      { label: 'Simple Ranged Weapons', items: Object.entries(WEAPONS).filter(([, w]) => w.category === 'simple' && w.type === 'ranged') },
      { label: 'Martial Melee Weapons', items: Object.entries(WEAPONS).filter(([, w]) => w.category === 'martial' && w.type === 'melee') },
      { label: 'Martial Ranged Weapons', items: Object.entries(WEAPONS).filter(([, w]) => w.category === 'martial' && w.type === 'ranged') }
    ];

    const favCards = favs.items.map(id => {
      if (ARMOR[id]) return armorCard(id, ARMOR[id]);
      if (WEAPONS[id]) return weaponCard(id, WEAPONS[id]);
      if (GEAR[id]) return gearCard(id, GEAR[id]);
      return '';
    }).filter(Boolean).join('');

    // Type filter: show only armor, only weapons, only gear, or everything.
    const typeFilter = this.equipType || 'all';
    const showArmor = typeFilter === 'all' || typeFilter === 'armor';
    const showWeapon = typeFilter === 'all' || typeFilter === 'weapon';
    const showGear = typeFilter === 'all' || typeFilter === 'gear';

    container.innerHTML = this.pageShell('Equipment',
      'Browse armor, weapons, and gear without a character. Star anything to favorite it.',
      `
      <div class="flex flex-wrap items-center gap-3">
        <input id="equip-search" placeholder="Search equipment…" class="flex-1 min-w-[220px] bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-500" value="${this.equipSearch.replace(/"/g, '&quot;')}">
        <select id="equip-view" class="bg-stone-900 border border-stone-700 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-200 outline-none focus:border-amber-500" title="Sort and filter the equipment list">
          <option value="category" ${typeFilter === 'all' && this.equipSort === 'category' ? 'selected' : ''}>All · Category</option>
          <option value="name" ${typeFilter === 'all' && this.equipSort === 'name' ? 'selected' : ''}>All · Name A–Z</option>
          <option value="name-desc" ${typeFilter === 'all' && this.equipSort === 'name-desc' ? 'selected' : ''}>All · Name Z–A</option>
          <option value="armor" ${typeFilter === 'armor' ? 'selected' : ''}>Armor only</option>
          <option value="weapon" ${typeFilter === 'weapon' ? 'selected' : ''}>Weapons only</option>
          <option value="gear" ${typeFilter === 'gear' ? 'selected' : ''}>Gear only</option>
        </select>
      </div>
      ${favCards ? `
        <section class="p-4 rounded-2xl bg-amber-500/10 border border-amber-600/40">
          <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2.5 flex items-center gap-1.5"><i data-lucide="star" class="w-4 h-4 fill-current"></i> Favorites</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${favCards}</div>
        </section>
      ` : ''}
      ${this.equipSort !== 'category' ? (() => {
        // Flat alphabetical view across the selected type(s).
        const entries = [
          ...(showArmor ? Object.keys(ARMOR).map(id => ({ name: ARMOR[id].name, html: armorCard(id, ARMOR[id]) })) : []),
          ...(showWeapon ? Object.keys(WEAPONS).map(id => ({ name: WEAPONS[id].name, html: weaponCard(id, WEAPONS[id]) })) : []),
          ...(showGear ? Object.keys(GEAR).map(id => ({ name: GEAR[id].name, html: gearCard(id, GEAR[id]) })) : [])
        ].sort((a, b) => this.equipSort === 'name-desc' ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name));
        return `
          <section>
            <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2">All Equipment <span class="text-stone-500 font-normal normal-case">(${entries.length} · A–Z${this.equipSort === 'name-desc' ? ' reversed' : ''})</span></h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${entries.map(x => x.html).join('')}</div>
          </section>
        `;
      })() : `
      ${showArmor ? armorGroups.map(g => g.items.length ? `
        <section>
          <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2 flex items-center gap-1.5"><i data-lucide="shield" class="w-4 h-4"></i> ${g.label}</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${g.items.map(([id, a]) => armorCard(id, a)).join('')}</div>
        </section>
      ` : '').join('') : ''}
      ${showWeapon ? weaponGroups.map(g => g.items.length ? `
        <section>
          <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2 flex items-center gap-1.5"><i data-lucide="sword" class="w-4 h-4"></i> ${g.label}</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${g.items.map(([id, w]) => weaponCard(id, w)).join('')}</div>
        </section>
      ` : '').join('') : ''}
      ${showGear ? `
      <section>
        <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2 flex items-center gap-1.5"><i data-lucide="backpack" class="w-4 h-4"></i> Adventuring Gear</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${Object.entries(GEAR).map(([id, g]) => gearCard(id, g)).join('')}</div>
      </section>` : ''}
      `}
      `);

    document.getElementById('equip-view')?.addEventListener('change', (e) => {
      const v = e.target.value;
      if (v === 'armor' || v === 'weapon' || v === 'gear') {
        this.equipType = v;
        this.equipSort = 'category';
      } else {
        this.equipType = 'all';
        this.equipSort = v;
      }
      this.render();
    });
    this.bindFavoritesAndSearch(container, 'equip-search', (v) => { this.equipSearch = v; });
  }

  // ★ Spell browser ------------------------------------------------------
  renderSpellsPage(container) {
    const favs = getFavorites();
    const favorite = (id) => favs.spells.includes(id);
    // Class filter: '' shows every spell; a class id narrows the
    // page to that class's full spell list.
    const classFilter = this.spellClass || '';
    const all = Object.values(SPELLS)
      .filter(s => !classFilter || (s.classes || []).includes(classFilter))
      .sort(bySpellName);
    // Only classes that actually have spells in the database get a filter option.
    const spellClasses = Object.keys(CLASSES)
      .filter(cid => Object.values(SPELLS).some(s => (s.classes || []).includes(cid)))
      .sort((a, b) => CLASSES[a].name.localeCompare(CLASSES[b].name));

    const card = (s) => {
      const fav = favorite(s.id);
      return `
        <div class="p-3 rounded-xl border flex items-start gap-2 transition cursor-pointer spell-card ${fav ? 'bg-stone-900 border-amber-600/50' : 'bg-stone-900 border-stone-800 hover:border-stone-700'}" data-search-name="${s.name}" data-search-classes="${(s.classes || []).join(' ')}" data-spell-id="${s.id}" title="Click to read the full explanation">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span class="font-bold text-xs text-stone-100 truncate">${s.name}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-300 shrink-0">${s.school}</span>
            </div>
            <div class="text-[11px] text-stone-400 mt-0.5">${s.damage || 'Utility'} • ${s.castingTime} • ${s.range}</div>
            <div class="text-[11px] text-stone-500 mt-0.5 line-clamp-2">${s.beginnerAdvice || s.description || ''}</div>
          </div>
          <button type="button" class="fav-btn p-1.5 rounded-lg shrink-0 transition ${fav ? 'text-amber-500 hover:bg-stone-800' : 'text-stone-500 hover:text-amber-400 hover:bg-stone-800'}" data-kind="spell" data-fav-id="${s.id}" title="${fav ? 'Remove from favorites' : 'Favorite'}">
            <i data-lucide="star" class="w-4 h-4 ${fav ? 'fill-current' : ''}"></i>
          </button>
        </div>
      `;
    };

    const favSection = favs.spells.length ? `
      <section class="p-4 rounded-2xl bg-amber-500/10 border border-amber-600/40">
        <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2.5 flex items-center gap-1.5"><i data-lucide="star" class="w-4 h-4 fill-current"></i> Favorite Spells</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${favs.spells.map(id => SPELLS[id]).filter(Boolean).map(card).join('')}</div>
      </section>` : '';

    const levels = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const ordinal = (l) => l === 0 ? 'Cantrips' : l === 1 ? '1st Level' : l === 2 ? '2nd Level' : l === 3 ? '3rd Level' : `${l}th Level`;
    const sort = this.spellSort || 'level';
    const flatSorted = (sort === 'name' || sort === 'name-desc')
      ? (sort === 'name-desc' ? [...all].sort(bySpellName).reverse() : [...all].sort(bySpellName))
      : null;
    // Class views: a spell appears under EVERY class that can cast it
    // (its classes list can name several), so this doubles as a
    // "what can my class cast?" reference.
    const classGroups = (sort === 'class' || sort === 'class-level')
      ? Object.keys(CLASSES).map(cid => ({
          id: cid,
          name: CLASSES[cid].name,
          spells: all.filter(s => (s.classes || []).includes(cid)).sort(bySpellName)
        })).filter(g => g.spells.length)
      : [];

    container.innerHTML = this.pageShell('Spells',
      'Every spell in the game, no character needed. Pick a class to see its full list — star your favorites to see them first when creating a hero.',
      `
      <div class="flex flex-wrap items-center gap-2">
        <input id="spell-search" placeholder="Search spells or a class…" class="flex-1 min-w-[200px] bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-500" value="${this.spellSearch.replace(/"/g, '&quot;')}">
        <select id="spell-class" class="bg-stone-900 border border-stone-700 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-200 outline-none focus:border-amber-500" title="Show only one class's spells">
          <option value="">All Classes</option>
          ${spellClasses.map(cid => `<option value="${cid}" ${classFilter === cid ? 'selected' : ''}>${CLASSES[cid].name}</option>`).join('')}
        </select>
        <select id="spell-sort" class="bg-stone-900 border border-stone-700 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-200 outline-none focus:border-amber-500" title="Sort the spell list">
          <option value="level" ${sort === 'level' ? 'selected' : ''}>Level (default)</option>
          <option value="class" ${sort === 'class' ? 'selected' : ''}>Class</option>
          <option value="class-level" ${sort === 'class-level' ? 'selected' : ''}>Class + Level</option>
          <option value="name" ${sort === 'name' ? 'selected' : ''}>Name A–Z</option>
          <option value="name-desc" ${sort === 'name-desc' ? 'selected' : ''}>Name Z–A</option>
        </select>
      </div>
      ${favSection}
      ${flatSorted ? `
        <section>
          <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2">All Spells <span class="text-stone-500 font-normal normal-case">(${flatSorted.length} · A–Z${sort === 'name-desc' ? ' reversed' : ''})</span></h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${flatSorted.map(card).join('')}</div>
        </section>
      ` : classGroups.length ? classGroups.map(g => `
        <section>
          <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2">${g.name} Spells <span class="text-stone-500 font-normal normal-case">(${g.spells.length})</span></h2>
          ${sort === 'class-level'
            ? levels.map(l => {
                const grp = g.spells.filter(s => s.level === l);
                if (!grp.length) return '';
                return `
                  <div class="mb-3 search-group">
                    <h3 class="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1.5 pl-1">${ordinal(l)} <span class="normal-case font-normal">(${grp.length})</span></h3>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${grp.map(card).join('')}</div>
                  </div>
                `;
              }).join('')
            : `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${g.spells.map(card).join('')}</div>`}
        </section>
      `).join('') : levels.map(l => {
        const group = all.filter(s => s.level === l);
        if (!group.length) return '';
        return `
          <section>
            <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2">${l === 0 ? 'Cantrips' : ordinal(l) + ' Spells'} <span class="text-stone-500 font-normal normal-case">(${group.length})</span></h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${group.map(card).join('')}</div>
          </section>
        `;
      }).join('')}
      <div class="search-empty hidden py-12 text-center space-y-2">
        <i data-lucide="search" class="w-8 h-8 mx-auto text-stone-600"></i>
        <div class="text-sm font-bold text-stone-400">No spells match your search.</div>
        <div class="text-xs text-stone-500">Try another name or class — or clear the search box.</div>
      </div>
      `);

    document.getElementById('spell-sort')?.addEventListener('change', (e) => {
      this.spellSort = e.target.value;
      this.render();
    });
    document.getElementById('spell-class')?.addEventListener('change', (e) => {
      this.spellClass = e.target.value;
      this.render();
    });
    this.bindFavoritesAndSearch(container, 'spell-search', (v) => { this.spellSearch = v; });
    container.querySelectorAll('.spell-card').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('.fav-btn')) return;
        const id = el.getAttribute('data-spell-id');
        if (id) window.openSpellDetailModal(id);
      });
    });
  }

  // Shared binding for the Equipment/Spells pages: live search filter
  // (no re-render, keeps focus) and favorite toggles. The search matches
  // a card's name plus any tagged classes, hides groups whose cards are
  // all filtered out, and shows the page's empty state if nothing is left.
  bindFavoritesAndSearch(container, inputId, onSearch) {
    const input = document.getElementById(inputId);
    const applyFilter = () => {
      const q = (input?.value || '').toLowerCase();
      container.querySelectorAll('[data-search-name]').forEach(el => {
        const hay = (el.getAttribute('data-search-name') + ' ' + (el.getAttribute('data-search-classes') || '')).toLowerCase();
        el.classList.toggle('hidden', !!q && !hay.includes(q));
      });
      const anyVisible = !!container.querySelector('[data-search-name]:not(.hidden)');
      container.querySelectorAll('section, .search-group').forEach(sec => {
        sec.classList.toggle('hidden', !!q && !sec.querySelector('[data-search-name]:not(.hidden)'));
      });
      const empty = container.querySelector('.search-empty');
      if (empty) empty.classList.toggle('hidden', !q || anyVisible);
    };
    input?.addEventListener('input', () => { onSearch(input.value); applyFilter(); });
    // A re-render (sort/view/class change) restores the search text into
    // the input — re-apply it so the list actually honors what's typed.
    if (input?.value) applyFilter();
    container.querySelectorAll('.fav-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(btn.getAttribute('data-kind'), btn.getAttribute('data-fav-id'));
        this.render();
      });
    });
  }

  // 📝 Notes journal ------------------------------------------------------
  renderNotesPage(container) {
    const notes = getNotes();
    const saved = getSavedCharacters();
    const charName = (id) => {
      const c = saved.find(x => x.id === id);
      return c ? c.name : 'Deleted character';
    };
    const editing = this.editingNoteId ? notes.find(n => n.id === this.editingNoteId) : null;
    // Seed the composer's ink picker with the note being edited.
    if (editing) this.noteBadgeColor = editing.badgeColor || null;

    let sorted;
    if (this.notesSort === 'character') {
      sorted = [...notes].sort((a, b) => {
        // Real characters alphabetically, General always last.
        if (!a.characterId !== !b.characterId) return a.characterId ? -1 : 1;
        const an = a.characterId ? charName(a.characterId) : '';
        const bn = b.characterId ? charName(b.characterId) : '';
        return an.localeCompare(bn) || (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });
    } else if (this.notesSort === 'oldest') {
      sorted = [...notes].sort((a, b) => (a.updatedAt || '').localeCompare(b.updatedAt || ''));
    } else {
      sorted = [...notes].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    }

    const fmt = (iso) => {
      try { return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
    };

    // Each hero gets a stable accent color so their notes are
    // recognizable at a glance (same hash -> same color, always).
    // A note may carry a hand-picked badgeColor that overrides it.
    const PALETTE = ['#b9342a', '#d97706', '#059669', '#0284c7', '#7c3aed', '#be185d'];
    const PALETTE_NAMES = { '#b9342a': 'Crimson', '#d97706': 'Ember', '#059669': 'Verdant', '#0284c7': 'Azure', '#7c3aed': 'Violet', '#be185d': 'Rose' };
    const isHexColor = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
    const accentFor = (key) => {
      let h = 0;
      for (let i = 0; i < (key || '').length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
      return PALETTE[h % PALETTE.length];
    };

    // All entries share one continuous book page.
    const entry = (n) => {
      const accent = isHexColor(n.badgeColor) ? n.badgeColor : accentFor(n.characterId || n.id || '');
      return `
        <div class="book-note py-3">
          <div class="flex flex-wrap items-center gap-2">
            ${n.title ? `<span class="book-title text-base font-bold">${n.title}</span>` : `<span class="book-title text-base font-bold italic" style="opacity:.6">Untitled entry</span>`}
            <span class="text-[11px] px-2 py-0.5 rounded-full font-bold whitespace-nowrap" style="background:${accent}1f; border:1px solid ${accent}55; color:${accent}">${n.characterId ? charName(n.characterId) : 'General'}</span>
            <span class="text-[10px] italic ml-auto whitespace-nowrap" style="color:#8b6f3a">${fmt(n.updatedAt)}</span>
            <button class="note-edit-btn book-icon-btn" data-note-id="${n.id}" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
            <button class="note-delete-btn book-icon-btn book-icon-danger" data-note-id="${n.id}" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
          </div>
          <p class="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap" style="color:#4a2f18; font-family: Georgia, serif; font-style: italic;">${n.text}</p>
        </div>
      `;
    };

    let notesBody;
    if (sorted.length === 0) {
      notesBody = `
        <div class="py-12 text-center space-y-2">
          <i data-lucide="feather" class="w-8 h-8 mx-auto" style="color:#b09a6e"></i>
          <div class="book-title text-base font-bold">The pages are blank…</div>
          <div class="text-xs italic" style="color:#8b6f3a">Dip your quill in the ink on the left and write your first entry.</div>
        </div>`;
    } else if (this.notesSort === 'character') {
      const groups = [];
      sorted.forEach(n => {
        const key = n.characterId || '';
        let g = groups.find(x => x.key === key);
        if (!g) { g = { key, name: key ? charName(key) : 'General', notes: [] }; groups.push(g); }
        g.notes.push(n);
      });
      notesBody = groups.map(g => `
        <section class="mb-4">
          <h3 class="book-title text-sm font-bold mb-1 flex items-center gap-1.5">
            <i data-lucide="${g.key ? 'user' : 'globe'}" class="w-3.5 h-3.5"></i> ${g.name}
            <span style="color:#8b6f3a" class="font-normal">(${g.notes.length})</span>
          </h3>
          ${g.notes.map(entry).join('')}
        </section>`).join('');
    } else {
      notesBody = sorted.map(entry).join('');
    }

    container.innerHTML = this.pageShell('Notes',
      'Session notes, character ideas, and reminders — tag them to a hero or keep them general.',
      `
      <div class="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
        <!-- Compose / edit panel -->
        <div class="p-4 rounded-xl space-y-2.5 lg:sticky lg:top-28" style="background:rgba(255,253,245,0.55); border:1px dashed rgba(92,58,33,0.45)">
          <div class="book-title text-sm font-bold uppercase tracking-wider flex items-center gap-1.5">
            <i data-lucide="feather" class="w-3.5 h-3.5"></i> ${editing ? 'Editing entry' : 'Quill & Ink'}
          </div>
          <input id="note-title" placeholder="Title (optional)" maxlength="80" class="book-input" value="${editing ? (editing.title || '').replace(/"/g, '&quot;') : ''}">
          <textarea id="note-text" rows="5" placeholder="Write anything…" class="book-input resize-y"
          >${editing ? (editing.text || '') : ''}</textarea>
          <select id="note-character" class="book-input">
            <option value="">General (no character)</option>
            ${saved.map(c => `<option value="${c.id}" ${editing && editing.characterId === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
          </select>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-[10px] font-bold uppercase tracking-wider" style="color:#8b6f3a">Badge ink</span>
            <button type="button" class="note-color-btn note-color-auto ${this.noteBadgeColor ? '' : 'selected'}" data-color="" title="Auto — each hero keeps their usual ink color">Auto</button>
            ${PALETTE.map(c => `<button type="button" class="note-color-btn ${this.noteBadgeColor === c ? 'selected' : ''}" data-color="${c}" style="background:${c}" title="${PALETTE_NAMES[c]} ink"></button>`).join('')}
          </div>
          <div class="flex items-center gap-2">
            <button id="note-save-btn" class="book-btn book-btn-primary flex-1">${editing ? 'Save Changes' : 'Add Note'}</button>
            ${editing ? `<button id="note-cancel-btn" class="book-btn">Cancel</button>` : ''}
          </div>
        </div>

        <!-- The book: one entry per page -->
        <div class="space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="book-title text-sm font-bold">Sort</span>
            <button id="notes-sort-newest" class="book-btn ${this.notesSort === 'newest' ? 'book-btn-active' : ''}">🕒 Newest</button>
            <button id="notes-sort-oldest" class="book-btn ${this.notesSort === 'oldest' ? 'book-btn-active' : ''}">⏳ Oldest</button>
            <button id="notes-sort-character" class="book-btn ${this.notesSort === 'character' ? 'book-btn-active' : ''}">👤 By Character</button>
            <span class="text-xs italic ml-auto" style="color:#8b6f3a">${sorted.length} entr${sorted.length === 1 ? 'y' : 'ies'}</span>
          </div>
          <div class="book-page p-6 sm:p-8 pl-10 relative min-h-[420px]">
            ${notesBody}
          </div>
        </div>
      </div>
      `);

    document.getElementById('note-save-btn')?.addEventListener('click', () => {
      const text = (document.getElementById('note-text')?.value || '').trim();
      if (!text) return;
      saveNote({
        id: this.editingNoteId || undefined,
        title: (document.getElementById('note-title')?.value || '').trim(),
        text,
        characterId: document.getElementById('note-character')?.value || null,
        badgeColor: this.noteBadgeColor || null
      });
      this.editingNoteId = null;
      this.render();
    });
    document.getElementById('note-cancel-btn')?.addEventListener('click', () => { this.editingNoteId = null; this.render(); });
    document.getElementById('notes-sort-newest')?.addEventListener('click', () => { this.notesSort = 'newest'; this.render(); });
    document.getElementById('notes-sort-oldest')?.addEventListener('click', () => { this.notesSort = 'oldest'; this.render(); });
    document.getElementById('notes-sort-character')?.addEventListener('click', () => { this.notesSort = 'character'; this.render(); });
    // Ink swatches: toggle in place so the draft text is never wiped by a re-render.
    container.querySelectorAll('.note-color-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.noteBadgeColor = btn.getAttribute('data-color') || null;
        container.querySelectorAll('.note-color-btn').forEach(b => {
          b.classList.toggle('selected', (b.getAttribute('data-color') || '') === (this.noteBadgeColor || ''));
        });
      });
    });
    container.querySelectorAll('.note-edit-btn').forEach(btn => {
      btn.addEventListener('click', () => { this.editingNoteId = btn.getAttribute('data-note-id'); this.render(); });
    });
    container.querySelectorAll('.note-delete-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ok = await this.ask({ title: 'Delete Note', message: 'Delete this note? This cannot be undone.', confirmText: 'Delete', cancelText: 'Keep it' });
        if (!ok) return;
        deleteNote(btn.getAttribute('data-note-id'));
        this.render();
      });
    });
  }

  // 📁 Folders page ---------------------------------------------------
  renderFoldersPage(container) {
    const saved = getSavedCharacters();
    const folders = getFolders();
    const unfiled = saved.filter(c => !folders.some(f => f.id === c.folderId));

    container.innerHTML = this.pageShell('Folders',
      'Each folder is a chapter of the book. Group your heroes; nothing is ever deleted by accident.',
      `
      <div class="book-page p-5 sm:p-8 space-y-5">
      <div class="flex flex-wrap items-center gap-3">
        ${this.creatingFolder ? `
          <input id="new-folder-input" placeholder="Folder name…" maxlength="40" class="book-input flex-1 min-w-[180px]">
          <button id="new-folder-create-btn" class="book-btn book-btn-primary">Create</button>
          <button id="new-folder-cancel-btn" class="book-btn">Cancel</button>
        ` : `
          <button id="new-folder-btn" class="book-btn book-btn-primary">
            <i data-lucide="folder-plus" class="w-4 h-4"></i> New Folder
          </button>
          <span class="text-xs italic" style="color:#8b6f3a">${folders.length} folder${folders.length === 1 ? '' : 's'} · ${saved.length} hero${saved.length === 1 ? '' : 'es'}</span>
        `}
      </div>

      ${folders.length === 0 && saved.length === 0 ? `
        <div class="py-14 px-6 rounded-2xl bg-stone-900/40 border border-dashed border-stone-800 text-center space-y-2">
          <i data-lucide="folder" class="w-8 h-8 mx-auto text-stone-600"></i>
          <div class="text-sm font-bold text-stone-400">No folders yet</div>
          <div class="text-xs text-stone-500">Make one with "New Folder" to start grouping your heroes.</div>
        </div>
      ` : `<div class="space-y-3">${folders.map(f => {
        const chars = saved.filter(c => c.folderId === f.id);
        return `
          <div class="pb-1" style="border-bottom:1px solid rgba(92,58,33,0.2)">
            <div class="folder-header flex flex-wrap items-center gap-2 py-2.5 cursor-pointer select-none" data-folder-id="${f.id}">
              <i data-lucide="${f.collapsed ? 'chevron-right' : 'chevron-down'}" class="w-4 h-4 shrink-0" style="color:#5c3a21"></i>
              ${this.editingFolderId === f.id ? `
                <input id="folder-rename-input" class="flex-1 min-w-[120px] bg-stone-900 border border-stone-700 rounded-lg px-2 py-1 text-sm font-bold text-stone-100 outline-none focus:border-amber-500" value="${(f.name || '').replace(/"/g, '&quot;')}" maxlength="40">
                <button type="button" class="folder-rename-save-btn book-icon-btn" data-folder-id="${f.id}" title="Save name"><i data-lucide="check" class="w-4 h-4"></i></button>
              ` : `
                <span class="book-title text-base font-bold">${f.name}</span>
                <span class="book-leader"></span>
                <span class="text-[10px] font-bold italic" style="color:#8b6f3a">${chars.length} hero${chars.length === 1 ? '' : 'es'}</span>
                <button type="button" class="folder-rename-btn book-icon-btn" data-folder-id="${f.id}" title="Rename folder"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
              `}
              <button type="button" class="folder-delete-btn book-icon-btn book-icon-danger" data-folder-id="${f.id}" title="Delete folder (characters move out, nothing is lost)"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
            </div>
            <div class="pl-6 pb-2 ${f.collapsed ? 'hidden' : ''}">
              ${chars.length ? `
                <div class="space-y-2">
                ${chars.map(c => {
                  const charClass = CLASSES[c.classId] || { name: c.customClassName || 'Warrior' };
                  const derived = calculateDerivedStats(c);
                  return `
                    <div class="flex flex-wrap items-center gap-2.5 px-1 py-2" style="border-bottom:1px dotted rgba(92,58,33,0.3)">
                      <div class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${c.isDead ? 'bg-red-500/10 border border-red-700/50 text-red-500' : 'bg-amber-500/10 border border-amber-500/30 text-amber-400'}">
                        <i data-lucide="${c.isDead ? 'skull' : (c.avatarIcon || 'shield')}" class="w-4 h-4"></i>
                      </div>
                      <div class="min-w-0 flex-1">
                        <div class="font-bold text-xs text-stone-100 truncate">${c.name}${c.isDead ? ' <span class="text-[11px] font-bold px-2 py-0.5 rounded bg-red-950/70 border border-red-700 text-red-200 whitespace-nowrap">☠ DEAD</span>' : ''}</div>
                        <div class="text-[10px] text-stone-400 truncate">Level ${c.level} ${charClass.name} • ${c.isDead ? 0 : Math.min(c.currentHp, derived.maxHp)}/${derived.maxHp} HP • AC ${derived.armorClass}</div>
                        ${conditionPills(c) ? `<div class="flex flex-wrap items-center gap-1 mt-1">${conditionPills(c)}</div>` : ''}
                      </div>
                      <select class="move-folder-select book-input text-[10px] px-1 py-1 max-w-[100px]" data-id="${c.id}" title="Move to folder">
                        <option value="">No folder</option>
                        ${folders.map(ff => `<option value="${ff.id}" ${c.folderId === ff.id ? 'selected' : ''}>${ff.name}</option>`).join('')}
                      </select>
                      <button class="folder-open-char-btn book-icon-btn" data-id="${c.id}" title="Open Sheet"><i data-lucide="play" class="w-3.5 h-3.5"></i></button>
                      <button class="folder-pdf-char-btn book-icon-btn" data-id="${c.id}" title="Download Sheet PDF"><i data-lucide="file-down" class="w-3.5 h-3.5"></i></button>
                      <button class="folder-delete-char-btn book-icon-btn book-icon-danger" data-id="${c.id}" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                    </div>
                  `;
                }).join('')}
              </div>` : `<p class="text-xs text-stone-500 py-2">Empty folder — move characters in with the folder picker on any character.</p>`}
            </div>
          </div>
        `;
      }).join('')}</div>`}

      ${unfiled.length ? `
        <div class="p-4 rounded-2xl border-2 border-dashed border-stone-700">
          <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2 flex items-center gap-1.5"><i data-lucide="users" class="w-4 h-4"></i> Unfiled Heroes <span class="text-stone-500 font-normal normal-case">(${saved.filter(c => !folders.some(f => f.id === c.folderId)).length})</span></h2>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-2">
            ${saved.filter(c => !folders.some(f => f.id === c.folderId)).map(c => {
              const charClass = CLASSES[c.classId] || { name: c.customClassName || 'Warrior' };
              const derived = calculateDerivedStats(c);
              return `
                <div class="flex flex-wrap items-center gap-2.5 px-1 py-2">
                  <div class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${c.isDead ? 'bg-red-500/10 border border-red-700/50 text-red-500' : 'bg-amber-500/10 border border-amber-500/30 text-amber-400'}">
                    <i data-lucide="${c.isDead ? 'skull' : (c.avatarIcon || 'shield')}" class="w-4 h-4"></i>
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="font-bold text-xs text-stone-100 truncate">${c.name}</div>
                    <div class="text-[10px] text-stone-400 truncate">Level ${c.level} ${charClass.name} • ${Math.min(c.currentHp, derived.maxHp)}/${derived.maxHp} HP • AC ${derived.armorClass}</div>
                    ${conditionPills(c) ? `<div class="flex flex-wrap items-center gap-1 mt-1">${conditionPills(c)}</div>` : ''}
                  </div>
                  ${folders.length ? `
                  <select class="move-folder-select book-input text-[10px] px-1 py-1 max-w-[100px]" data-id="${c.id}" title="Move to folder">
                    <option value="">No folder</option>
                    ${folders.map(ff => `<option value="${ff.id}">${ff.name}</option>`).join('')}
                  </select>` : ''}
                  <button class="folder-open-char-btn book-icon-btn" data-id="${c.id}" title="Open Sheet"><i data-lucide="play" class="w-3.5 h-3.5"></i></button>
                  <button class="folder-pdf-char-btn book-icon-btn" data-id="${c.id}" title="Download Sheet PDF"><i data-lucide="file-down" class="w-3.5 h-3.5"></i></button>
                  <button class="folder-delete-char-btn book-icon-btn book-icon-danger" data-id="${c.id}" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}
      </div>
      `);

    this.bindFolderPageEvents();
  }

  // All folder-page interactions (create, rename, collapse, delete, move).
  bindFolderPageEvents() {
    const refreshFolders = (mutate) => {
      const folders = getFolders();
      mutate(folders);
      saveFolders(folders);
    };

    document.getElementById('new-folder-btn')?.addEventListener('click', () => { this.creatingFolder = true; this.render(); });
    document.getElementById('new-folder-cancel-btn')?.addEventListener('click', () => { this.creatingFolder = false; this.render(); });
    const createFolder = () => {
      const name = (document.getElementById('new-folder-input')?.value || '').trim();
      if (!name) return;
      refreshFolders(folders => folders.push({ id: 'folder_' + Date.now(), name, collapsed: false }));
      this.creatingFolder = false;
      this.render();
    };
    document.getElementById('new-folder-create-btn')?.addEventListener('click', createFolder);
    document.getElementById('new-folder-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); createFolder(); }
    });
    document.getElementById('new-folder-input')?.focus();

    document.querySelectorAll('.folder-header').forEach(header => {
      header.addEventListener('click', (e) => {
        if (e.target.closest('button') || e.target.closest('input')) return;
        const id = header.getAttribute('data-folder-id');
        refreshFolders(folders => {
          const f = folders.find(x => x.id === id);
          if (f) f.collapsed = !f.collapsed;
        });
        this.render();
      });
    });

    document.querySelectorAll('.folder-rename-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.editingFolderId = btn.getAttribute('data-folder-id');
        this.render();
      });
    });
    const saveFolderRename = () => {
      const id = this.editingFolderId;
      if (!id) return;
      const name = (document.getElementById('folder-rename-input')?.value || '').trim();
      if (name) refreshFolders(folders => { const f = folders.find(x => x.id === id); if (f) f.name = name; });
      this.editingFolderId = null;
      this.render();
    };
    document.querySelectorAll('.folder-rename-save-btn').forEach(btn => {
      btn.addEventListener('click', (e) => { e.stopPropagation(); saveFolderRename(); });
    });
    document.getElementById('folder-rename-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); saveFolderRename(); }
      if (e.key === 'Escape') { this.editingFolderId = null; this.render(); }
    });
    document.getElementById('folder-rename-input')?.focus();

    document.querySelectorAll('.folder-delete-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-folder-id');
        const folder = getFolders().find(f => f.id === id);
        if (!folder) return;
        const count = getSavedCharacters().filter(c => c.folderId === id).length;
        const ok = await this.ask({
          title: 'Delete Folder',
          message: `Delete the folder <strong>${folder.name}</strong>? ${count ? `Its ${count} character${count === 1 ? '' : 's'} move back to the main list — nothing is deleted.` : 'It is empty.'}`,
          confirmText: 'Delete Folder',
          cancelText: 'Keep it'
        });
        if (!ok) return;
        saveFolders(getFolders().filter(x => x.id !== id));
        getSavedCharacters().filter(c => c.folderId === id).forEach(c => { c.folderId = null; saveCharacter(c); });
        this.render();
      });
    });

    document.querySelectorAll('.move-folder-select').forEach(sel => {
      sel.addEventListener('change', () => {
        const character = getSavedCharacters().find(c => c.id === sel.getAttribute('data-id'));
        if (!character) return;
        character.folderId = sel.value || null;
        saveCharacter(character);
        this.render();
      });
    });

    document.querySelectorAll('.folder-open-char-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const character = getSavedCharacters().find(c => c.id === btn.getAttribute('data-id'));
        if (!character) return;
        this.activeCharacter = character;
        this.currentView = 'sheet';
        this.render();
      });
    });
    // Download a hero's sheet PDF straight from the folders page.
    document.querySelectorAll('.folder-pdf-char-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const character = getSavedCharacters().find(c => c.id === btn.getAttribute('data-id'));
        if (!character) return;
        try {
          await generateCharacterPDF(character);
        } catch (err) {
          await this.ask({ title: 'Export Failed', message: 'Failed to export PDF: ' + err.message, confirmText: 'OK' });
        }
      });
    });
    document.querySelectorAll('.folder-delete-char-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const character = getSavedCharacters().find(c => c.id === btn.getAttribute('data-id'));
        if (!character) return;
        const ok = await this.ask({ title: 'Delete Character', message: `Delete <strong>${character.name}</strong>? This cannot be undone.`, confirmText: 'Delete', cancelText: 'Keep it' });
        if (!ok) return;
        deleteCharacter(character.id);
        this.render();
      });
    });
  }

  // 📤📥 Import/Export page (one tab for both) ---------------------------
  renderDataPage(container) {
    const saved = getSavedCharacters();
    container.innerHTML = this.pageShell('Import / Export',
      'Move heroes between devices: restore a JSON backup, or download one.',
      `
      <div class="grid md:grid-cols-2 gap-4 items-start">
        <!-- Import -->
        <div class="p-6 rounded-2xl bg-stone-900 border border-stone-800 space-y-3">
          <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5"><i data-lucide="upload" class="w-4 h-4"></i> Import</h2>
          <p class="text-sm text-stone-300 leading-relaxed">Bring heroes back from a JSON backup you exported earlier (single character or a full roster backup). Imported heroes are added to your roster — nothing is overwritten.</p>
          <label class="inline-flex px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-sm font-bold cursor-pointer transition items-center gap-2">
            <i data-lucide="upload" class="w-4 h-4"></i> Choose JSON file…
            <input type="file" id="import-json-input" accept=".json" class="hidden">
          </label>
        </div>

        <!-- Export -->
        <div class="p-6 rounded-2xl bg-stone-900 border border-stone-800 space-y-3">
          <h2 class="text-sm font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5"><i data-lucide="download" class="w-4 h-4"></i> Export</h2>
          <p class="text-sm text-stone-300">You have <strong class="text-amber-400">${saved.length}</strong> saved character${saved.length === 1 ? '' : 's'}. Download a full backup you can re-import anywhere.</p>
          <button id="export-all-json-btn" class="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-sm font-bold transition flex items-center gap-2 ${saved.length ? '' : 'opacity-50 pointer-events-none'}">
            <i data-lucide="download" class="w-4 h-4"></i> Backup All Characters (JSON)
          </button>
          <p class="text-[11px] text-stone-500 leading-relaxed">Per-character downloads live on the Home roster: each card has a <strong>Sheet</strong> button (PDF character sheet) and a JSON backup icon. Cloud save is in the profile menu (top-right) when set up.</p>
        </div>
      </div>
      `);

    document.getElementById('import-json-input')?.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (evt) => {
        try {
          const count = importCharactersFromJSON(evt.target.result);
          await this.ask({ title: 'Import Complete', message: `Successfully imported ${count} character(s)! They're waiting on the Home roster.`, confirmText: 'OK' });
          this.currentView = 'roster';
          this.render();
        } catch (err) {
          await this.ask({ title: 'Import Error', message: 'Import error: ' + err.message, confirmText: 'OK' });
        }
      };
      reader.readAsText(file);
    });
    document.getElementById('export-all-json-btn')?.addEventListener('click', () => {
      exportAllCharactersToJSON();
    });
  }

  // In-app modal — themed parchment dialog used instead of native Chrome
  // alert()/confirm() popups. Returns a promise resolving true/false (or
  // whatever the caller's onConfirm/onCancel settle with).
  ask({ title = 'Mythic Forge', message = '', confirmText = 'Confirm', cancelText = null, danger = false, onConfirm, onCancel } = {}) {
    return new Promise((resolve) => {
      const host = document.getElementById('app-inmodal-root') || (() => {
        const el = document.createElement('div');
        el.id = 'app-inmodal-root';
        document.body.appendChild(el);
        return el;
      })();

      if (host._cleanupTimer) {
        clearTimeout(host._cleanupTimer);
        host._cleanupTimer = null;
      }
      host.innerHTML = '';

      const backdrop = document.createElement('div');
      backdrop.className = 'app-modal-backdrop';
      const modal = document.createElement('div');
      modal.className = 'app-modal animate-slide-down';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      const header = document.createElement('h3');
      header.className = 'app-modal-title font-medieval on-parchment-crimson';
      header.textContent = title;
      const body = document.createElement('div');
      body.className = 'app-modal-body';
      if (message) {
        body.innerHTML = message;
      }
      const footer = document.createElement('div');
      footer.className = 'app-modal-footer';
      let settled = false;
      const settle = (val) => {
        if (settled) return;
        settled = true;
        if (host._cleanupTimer) {
          clearTimeout(host._cleanupTimer);
          host._cleanupTimer = null;
        }
        modal.remove();
        backdrop.remove();
        host.classList.remove('is-open');
        host.innerHTML = '';
        if (val) {
          if (onConfirm) onConfirm();
        } else {
          if (onCancel) onCancel();
        }
        resolve(val);
      };
      const btnConfirm = document.createElement('button');
      btnConfirm.type = 'button';
      btnConfirm.className = 'app-modal-btn ' + (danger ? 'app-modal-btn-danger' : 'app-modal-btn-primary');
      btnConfirm.innerHTML = confirmText;
      btnConfirm.addEventListener('click', () => { settle(true); });
      footer.append(btnConfirm);
      if (cancelText) {
        const btnCancel = document.createElement('button');
        btnCancel.type = 'button';
        btnCancel.className = 'app-modal-btn app-modal-btn-ghost';
        btnCancel.innerHTML = cancelText;
        btnCancel.addEventListener('click', () => { settle(false); });
        footer.append(btnCancel);
      }
      modal.append(header, body, footer);
      host.append(backdrop, modal);
      host.classList.add('is-open');
      btnConfirm.focus();
    });
  }

  renderRoster(container) {
    const saved = getSavedCharacters();

    container.innerHTML = `
      <div class="max-w-6xl mx-auto px-4 py-8 space-y-10">
        
        <!-- Hero Welcome Header -->
        <div class="relative overflow-hidden rounded-3xl adventure-box p-8 sm:p-10 shadow-2xl">
          <div class="max-w-2xl space-y-4">
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold" style="background:rgba(185,52,42,0.12);border:1px solid rgba(185,52,42,0.45);color:#9e2b23">
              <i data-lucide="shield" class="w-3.5 h-3.5"></i> D&D 5th Edition Beginner Companion
            </div>
            <h1 class="text-4xl sm:text-5xl font-black font-medieval text-saddle-900 tracking-wide">
              Adventure Awaits
            </h1>
            <p class="text-sm sm:text-base text-saddle-700 leading-relaxed">
              Step into Dungeons & Dragons with zero intimidation. Build your first hero in minutes, roll live in combat, and export official character sheet PDFs.
            </p>

            <div class="pt-2 flex flex-wrap items-center gap-3">
              <button id="create-new-char-btn" class="px-6 py-3 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white font-black text-sm shadow-xl transition transform hover:scale-105 active:scale-95 flex items-center gap-2">
                <i data-lucide="plus-circle" class="w-5 h-5"></i> Create New Character
              </button>
              <button id="generate-random-hero-btn" class="px-5 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm border-2 border-amber-800 transition flex items-center gap-2 shadow-xl">
                <i data-lucide="sparkles" class="w-4 h-4" style="color:#fff"></i> Quick Play (Random Hero)
              </button>
            </div>
          </div>
        </div>

        <!-- Saved Characters Section -->
        <div>
          <div class="flex items-center justify-between mb-4">
            <div>
              <h2 class="text-2xl font-medieval font-bold text-stone-100 flex items-center gap-2">
                <i data-lucide="users" class="w-6 h-6 text-amber-400"></i> My Character Roster
              </h2>
              <p class="text-xs text-stone-400">Characters saved in your browser</p>
            </div>
          </div>

          ${saved.length === 0 ? `
            <div class="py-12 px-6 rounded-2xl bg-stone-900/40 border border-dashed border-stone-800 text-center space-y-3">
              <div class="w-12 h-12 rounded-full bg-stone-800 flex items-center justify-center mx-auto text-stone-500">
                <i data-lucide="shield" class="w-6 h-6"></i>
              </div>
              <h4 class="text-base font-bold text-stone-300 font-medieval">No characters created yet</h4>
              <p class="text-xs text-stone-500 max-w-sm mx-auto">
                Click <strong>"Create New Character"</strong> above to open the quick create menu, or test one of the randomized heroes below!
              </p>
            </div>
          ` : `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              ${saved.map(c => {
                const race = RACES[c.raceId] || { name: c.customRaceName || 'Hero' };
                const subrace = race.subraces ? race.subraces.find(s => s.id === c.subraceId) : null;
                const charClass = CLASSES[c.classId] || { name: c.customClassName || 'Warrior' };
                const derived = calculateDerivedStats(c);

                return `
                  <div class="p-5 rounded-2xl transition flex flex-col justify-between shadow-xl group ${c.isDead ? 'bg-red-950/20 border-2 border-red-700/70' : 'bg-stone-900 border border-stone-800 hover:border-amber-600/50'}">
                    <div>
                      <div class="flex items-start justify-between mb-3">
                        <div class="flex items-center gap-3">
                          <div class="w-11 h-11 rounded-xl flex items-center justify-center transition ${c.isDead ? 'bg-red-500/10 border border-red-700/50 text-red-500' : 'bg-amber-500/10 border border-amber-500/30 text-amber-400 group-hover:scale-105'}">
                            <i data-lucide="${c.isDead ? 'skull' : (c.avatarIcon || 'shield')}" class="w-6 h-6"></i>
                          </div>
                          <div>
                            <h3 class="font-bold text-lg text-stone-100 font-medieval transition ${c.isDead ? '' : 'group-hover:text-amber-300'}">${c.name}${c.isDead ? ' <span class="text-sm font-bold px-2 py-0.5 rounded bg-red-950/70 border border-red-700 text-red-200 align-middle whitespace-nowrap">☠ DEAD</span>' : ''}</h3>
                            <span class="text-xs ${c.isDead ? 'text-red-400' : 'text-stone-400'}">Level ${c.level} ${subrace ? subrace.name : race.name} ${charClass.name}${c.isDead ? ' • deceased' : ''}</span>
                            ${conditionPills(c) ? `<div class="flex flex-wrap items-center gap-1 mt-1.5">${conditionPills(c)}</div>` : ''}
                          </div>
                        </div>
                      </div>

                      <div class="grid grid-cols-3 gap-2 py-3 border-y ${c.isDead ? 'border-red-800/60' : 'border-stone-800/80'} text-center my-3 text-xs">
                        <div>
                          <span class="text-[10px] uppercase ${c.isDead ? 'text-red-400' : 'text-stone-500'} font-bold block">HP</span>
                          <span class="font-medieval font-bold ${isMaxHpAltered(c.conditions, c.exhaustion) ? 'stat-altered-pill' : (c.isDead ? 'text-red-500' : 'text-red-400')}" ${isMaxHpAltered(c.conditions, c.exhaustion) ? 'title="Exhaustion level 4 halves the hit point maximum"' : ''}>${c.isDead ? 0 : Math.min(c.currentHp, derived.maxHp)} / ${derived.maxHp}</span>
                        </div>
                        <div>
                          <span class="text-[10px] uppercase text-stone-500 font-bold block">AC</span>
                          <span class="font-medieval font-bold text-amber-400">${derived.armorClass}</span>
                        </div>
                        <div>
                          <span class="text-[10px] uppercase text-stone-500 font-bold block">Speed</span>
                          <span class="font-medieval font-bold ${isSpeedAltered(c.conditions, c.exhaustion) ? 'stat-altered-pill' : 'text-stone-300'}" ${isSpeedAltered(c.conditions, c.exhaustion) ? 'title="A condition or exhaustion has altered speed"' : ''}>${derived.speed} ft</span>
                        </div>
                      </div>
                    </div>

                    <!-- Card Actions -->
                    <div class="flex items-center justify-between pt-2">
                      <button class="play-char-btn px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition flex items-center gap-1.5 shadow" data-id="${c.id}">
                        <i data-lucide="play" class="w-3.5 h-3.5 fill-current"></i> Open Sheet
                      </button>

                      <div class="flex items-center gap-1">
                        <button class="export-pdf-btn px-2.5 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300 text-[10px] font-bold border border-stone-700 transition flex items-center gap-1" data-id="${c.id}" title="Download this character's sheet as PDF">
                          <i data-lucide="file-down" class="w-3.5 h-3.5"></i> Sheet
                        </button>
                        <button class="duplicate-char-btn p-2 rounded-lg text-stone-400 hover:text-stone-200 hover:bg-stone-800 transition" data-id="${c.id}" title="Duplicate / Clone">
                          <i data-lucide="copy" class="w-4 h-4"></i>
                        </button>
                        <button class="delete-char-btn p-2 rounded-lg text-stone-400 hover:text-red-400 hover:bg-stone-800 transition" data-id="${c.id}" title="Delete">
                          <i data-lucide="trash-2" class="w-4 h-4"></i>
                        </button>
                      </div>
                    </div>

                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>

        <!-- Randomized Starter Heroes Section (Per Q3 instruction: random every time!) -->
        <div class="pt-4">
          <div class="flex items-center justify-between mb-4">
            <div>
              <h2 class="text-2xl font-medieval font-bold text-stone-100 flex items-center gap-2">
                <i data-lucide="dices" class="w-6 h-6 text-amber-400"></i> Pre-Made Starter Heroes
              </h2>
              <p class="text-xs text-stone-400">Freshly randomized level 1 characters ready to play or inspect</p>
            </div>
            <button id="reroll-starters-btn" class="px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-800 text-amber-400 text-xs font-semibold transition flex items-center gap-1.5">
              <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Re-roll Starters
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            ${this.randomStarters.map((starter, idx) => {
              const race = RACES[starter.raceId] || { name: 'Hero' };
              const subrace = race.subraces ? race.subraces.find(s => s.id === starter.subraceId) : null;
              const charClass = CLASSES[starter.classId];
              const derived = calculateDerivedStats(starter);

              return `
                <div class="p-4 rounded-2xl bg-stone-900/80 border border-stone-800 hover:border-amber-600/40 transition flex flex-col justify-between shadow-lg">
                  <div>
                    <div class="flex items-center justify-between mb-2">
                      <span class="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-stone-800 text-amber-400">
                        ${charClass.role.split(' ')[0]}
                      </span>
                      <span class="text-xs text-stone-400">${starter.currentHp} HP • AC ${derived.armorClass}</span>
                    </div>

                    <h4 class="font-bold text-base text-stone-100 font-medieval mb-0.5">${starter.name}</h4>
                    <p class="text-xs text-stone-400 mb-3">${subrace ? subrace.name : race.name} ${charClass.name}</p>

                    <p class="text-[11px] text-stone-400 line-clamp-2 italic mb-3">
                      "${starter.personalityTraits}"
                    </p>
                  </div>

                  <button class="adopt-starter-btn w-full py-2 rounded-xl bg-stone-800 hover:bg-amber-600 text-stone-200 hover:text-stone-950 font-bold text-xs transition flex items-center justify-center gap-1.5 shadow" data-starter-idx="${idx}">
                    <i data-lucide="play" class="w-3.5 h-3.5"></i> Play This Hero
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>

      <!-- Delete Character Confirmation Modal -->
      <div id="delete-char-modal-container" class="fixed inset-0 z-50 backdrop-blur-sm flex items-center justify-center p-4 hidden" style="background:rgba(43,26,12,0.65)">
        <div class="leather-panel rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col overflow-hidden">
          <div class="leather-header px-6 py-4 flex items-center justify-between">
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">🗑️ Delete Character</h3>
              <p class="text-[11px] font-bold uppercase tracking-widest on-parchment-muted">This action cannot be undone</p>
            </div>
            <button type="button" id="delete-char-close-btn" class="p-1.5 rounded-lg on-parchment transition">
              <i data-lucide="x" class="w-5 h-5"></i>
            </button>
          </div>
          <div class="p-6">
            <p class="text-sm text-saddle-900" id="delete-char-message">Are you sure you want to delete this character? This cannot be undone.</p>
          </div>
          <div class="leather-header px-6 py-4 flex items-center justify-between gap-2">
            <button type="button" id="delete-char-back-btn" class="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-sm font-semibold transition">Cancel</button>
            <button type="button" id="delete-char-confirm-btn" class="px-5 py-2 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-black transition">Delete</button>
          </div>
        </div>
      </div>
    `;

    this.bindRosterEvents(saved);
  }

  bindRosterEvents(saved) {
    // Create New Character — opens the stolen old-model menu as
    // its own page (the full wizard remains in the code, unused).
    document.getElementById('create-new-char-btn')?.addEventListener('click', () => {
      this.currentView = 'quick';
      this.render();
      window.scrollTo(0, 0);
    });

    // (Rules Cheat Sheet entry removed from the Adventure Awaits hero.)

    // Generate Random Hero instant
    document.getElementById('generate-random-hero-btn')?.addEventListener('click', () => {
      const hero = generateRandomCharacter();
      saveCharacter(hero);
      this.activeCharacter = hero;
      this.currentView = 'sheet';
      this.render();
    });

    // Re-roll Starters
    document.getElementById('reroll-starters-btn')?.addEventListener('click', () => {
      this.randomStarters = generateFourRandomHeroes();
      this.render();
    });

    // Adopt a starter
    document.querySelectorAll('.adopt-starter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(e.currentTarget.getAttribute('data-starter-idx'), 10);
        const starter = this.randomStarters[idx];
        if (starter) {
          saveCharacter(starter);
          this.activeCharacter = starter;
          this.currentView = 'sheet';
          this.render();
          // Same first-creation walkthrough as built characters: explain
          // the racial traits + class features this hero starts with.
          openFeatureIntroModal(starter);
        }
      });
    });

    // Play saved character
    document.querySelectorAll('.play-char-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-id');
        const char = saved.find(c => c.id === id);
        if (char) {
          this.activeCharacter = char;
          this.currentView = 'sheet';
          this.render();
        }
      });
    });

    // Duplicate
    document.querySelectorAll('.duplicate-char-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-id');
        duplicateCharacter(id);
        this.render();
      });
    });

    // Delete
    document.querySelectorAll('.delete-char-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-id');
        this.pendingDeleteId = id;
        const char = saved.find(c => c.id === id);
        const msgEl = document.getElementById('delete-char-message');
        if (msgEl) msgEl.innerHTML = `Are you sure you want to delete <strong>${char?.name || 'this character'}</strong>? This cannot be undone.`;
        const delBackdrop = document.getElementById('delete-char-modal-container');
        if (delBackdrop && delBackdrop.parentElement !== document.body) {
          document.body.appendChild(delBackdrop);
        }
        document.getElementById('delete-char-modal-container')?.classList.remove('hidden');
      });
    });

    const closeDeleteModal = () => {
      document.getElementById('delete-char-modal-container')?.classList.add('hidden');
      this.pendingDeleteId = null;
    };

    document.getElementById('delete-char-close-btn')?.addEventListener('click', closeDeleteModal);
    document.getElementById('delete-char-back-btn')?.addEventListener('click', closeDeleteModal);
    document.getElementById('delete-char-modal-container')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) closeDeleteModal(); });
    document.getElementById('delete-char-confirm-btn')?.addEventListener('click', () => {
      const id = this.pendingDeleteId;
      if (id) deleteCharacter(id);
      this.pendingDeleteId = null;
      document.getElementById('delete-char-modal-container')?.classList.add('hidden');
      this.render();
    });

    // Export PDF directly from card
    document.querySelectorAll('.export-pdf-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = e.currentTarget.getAttribute('data-id');
        const char = saved.find(c => c.id === id);
        if (char) {
          try {
            await generateCharacterPDF(char);
          } catch (err) {
            await window.dndApp.ask({ title: 'Export Failed', message: 'Failed to export PDF: ' + err.message, confirmText: 'OK' });
          }
        }
      });
    });

    // Backup All JSON
    document.getElementById('export-all-json-btn')?.addEventListener('click', () => {
      exportAllCharactersToJSON();
    });

    // Import JSON
    document.getElementById('import-json-input')?.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = async (evt) => {
          try {
            const count = importCharactersFromJSON(evt.target.result);
            await window.dndApp.ask({ title: 'Import Complete', message: `Successfully imported ${count} character(s)!`, confirmText: 'OK' });
            this.render();
          } catch (err) {
            await window.dndApp.ask({ title: 'Import Error', message: 'Import error: ' + err.message, confirmText: 'OK' });
          }
        };
        reader.readAsText(file);
      }
    });
  }
}

// Global start
window.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  window.dndApp = app;
  app.init();
});
