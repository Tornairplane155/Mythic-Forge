import { getSavedCharacters, saveCharacter, deleteCharacter, duplicateCharacter, exportAllCharactersToJSON, importCharactersFromJSON } from './services/storageService.js';
import { generateRandomCharacter, generateFourRandomHeroes } from './services/randomHeroGenerator.js';
import { generateCharacterPDF } from './services/pdfExportService.js';
import { DiceRoller } from './components/diceRoller.js';
import { WizardCreator } from './components/wizardCreator.js';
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
import { calculateDerivedStats } from './services/characterModel.js';

class App {
  constructor() {
    this.currentView = 'roster'; // 'roster', 'wizard', 'sheet'
    this.activeCharacter = null;
    this.pendingDeleteId = null;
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

    if (this.currentView === 'roster') {
      this.renderRoster(mainContainer);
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
    } else if (this.currentView === 'wizard') {
      mainContainer.innerHTML = `<div id="wizard-container"></div>`;
      new WizardCreator('wizard-container', {
        diceRoller: this.diceRoller,
        onFinish: (char) => {
          this.handleNewCharacter(char);
        },
        onCancel: () => {
          this.currentView = 'roster';
          this.render();
        }
      }).render();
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
              <button id="generate-random-hero-btn" class="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-bold text-sm border-2 border-amber-800 transition flex items-center gap-2 shadow-xl">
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

            <!-- Import / Export Actions -->
            <div class="flex items-center gap-2 flex-wrap justify-end">
              <label class="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-300 text-xs font-semibold cursor-pointer transition flex items-center gap-1.5">
                <i data-lucide="upload" class="w-3.5 h-3.5"></i> Import JSON
                <input type="file" id="import-json-input" accept=".json" class="hidden">
              </label>
              ${saved.length > 0 ? `
                <button id="export-all-json-btn" class="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-300 text-xs font-semibold transition flex items-center gap-1.5">
                  <i data-lucide="download" class="w-3.5 h-3.5"></i> Backup All
                </button>
              ` : ''}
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
                            <h3 class="font-bold text-lg text-stone-100 font-medieval transition ${c.isDead ? '' : 'group-hover:text-amber-300'}">${c.name}${c.isDead ? ' <span class="text-xs px-2 py-0.5 rounded bg-red-950/60 border border-red-700 text-red-300 align-middle whitespace-nowrap">☠ DEAD</span>' : ''}</h3>
                            <span class="text-xs ${c.isDead ? 'text-red-400' : 'text-stone-400'}">Level ${c.level} ${subrace ? subrace.name : race.name} ${charClass.name}${c.isDead ? ' • deceased' : ''}</span>
                          </div>
                        </div>
                      </div>

                      <div class="grid grid-cols-3 gap-2 py-3 border-y ${c.isDead ? 'border-red-800/60' : 'border-stone-800/80'} text-center my-3 text-xs">
                        <div>
                          <span class="text-[10px] uppercase ${c.isDead ? 'text-red-400' : 'text-stone-500'} font-bold block">HP</span>
                          <span class="font-medieval font-bold ${c.isDead ? 'text-red-500' : 'text-red-400'}">${c.isDead ? 0 : c.currentHp} / ${derived.maxHp}</span>
                        </div>
                        <div>
                          <span class="text-[10px] uppercase text-stone-500 font-bold block">AC</span>
                          <span class="font-medieval font-bold text-amber-400">${derived.armorClass}</span>
                        </div>
                        <div>
                          <span class="text-[10px] uppercase text-stone-500 font-bold block">Speed</span>
                          <span class="font-medieval font-bold text-stone-300">${derived.speed} ft</span>
                        </div>
                      </div>
                    </div>

                    <!-- Card Actions -->
                    <div class="flex items-center justify-between pt-2">
                      <button class="play-char-btn px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition flex items-center gap-1.5 shadow" data-id="${c.id}">
                        <i data-lucide="play" class="w-3.5 h-3.5 fill-current"></i> Open Sheet
                      </button>

                      <div class="flex items-center gap-1">
                        <button class="export-pdf-btn p-2 rounded-lg text-stone-400 hover:text-amber-400 hover:bg-stone-800 transition" data-id="${c.id}" title="Export Official PDF">
                          <i data-lucide="file-down" class="w-4 h-4"></i>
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
