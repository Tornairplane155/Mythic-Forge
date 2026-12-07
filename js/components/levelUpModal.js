import { CLASSES } from '../data/classes.js';
import { SUBCLASSES, PACT_BOONS, ELDRITCH_INVOCATIONS, getInvocationsKnownAt } from '../data/subclasses.js';
import { calculateDerivedStats, getAbilityModifier, ABILITY_SCORE_HARD_CAP } from '../services/characterModel.js';
import { saveCharacter } from '../services/storageService.js';
import { Dice3DRenderer } from './dice3DRenderer.js';
import { SPELLS, getSpellsForClass, isKnownOnlyClass, isPreparedClass, getSpellBookForClass } from '../data/spells.js';
import { openSpellDetailModal } from './spellDetailModal.js';

export function openLevelUpModal(character, onComplete, diceRollerOrOptions, targetOverride) {
  // Accept a DiceRoller instance or an options bag; fall back to the
  // app-wide roller so the HP roll always gets the 3D animation.
  let roller = null;
  if (diceRollerOrOptions && typeof diceRollerOrOptions.roll === 'function') {
    roller = diceRollerOrOptions;
  } else if (diceRollerOrOptions && diceRollerOrOptions.diceRoller && typeof diceRollerOrOptions.diceRoller.roll === 'function') {
    roller = diceRollerOrOptions.diceRoller;
  } else if (window.dndApp && window.dndApp.diceRoller && typeof window.dndApp.diceRoller.roll === 'function') {
    roller = window.dndApp.diceRoller;
  }
  const modalContainer = document.getElementById('level-up-modal-container');
  if (!modalContainer) return;

  const currentLevel = character.level || 1;
  const parsedTarget = Number(targetOverride);
  const targetLevel = (Number.isInteger(parsedTarget) && parsedTarget > currentLevel) ? parsedTarget : currentLevel + 1;
  if (targetLevel > 20) {
    window.dndApp.ask({ title: 'Level Up', message: 'Congratulations! This beginner app supports levels 1 to 20, the full heroic range.', confirmText: 'OK' });
    return;
  }

  const charClass = CLASSES[character.classId];
  const derived = calculateDerivedStats(character);
  const conMod = derived.abilityMods.con;
  const hitDie = charClass.hitDie;
  const avgRoll = Math.floor(hitDie / 2) + 1;

  // Subclass pops up here once the character reaches its unlock level —
  // it is not chosen in the wizard until then.
  const classSubclasses = SUBCLASSES[character.classId] || [];
  const needsSubclass = classSubclasses.length > 0 && charClass.subclassLevel <= targetLevel && !character.subclassId;
  const needsPactBoon = character.classId === 'warlock' && targetLevel >= 3 && !character.pactBoon;

  // Eldritch Invocations — the player picks every one, the app never
  // auto-assigns. Warlocks gain slots at 2/5/7/9/11/15/18; the pick
  // count also self-heals older characters who somehow missed earlier
  // picks (known at target minus already owned). The available list is
  // computed inside render() so pact-gated invocations unlock the
  // moment a Pact Boon is selected on its page, per the 2014 PHB.
  const invocationsOwned = character.invocations || [];
  const invocationsToPick = character.classId === 'warlock' && targetLevel >= 2 && targetLevel > currentLevel
    ? Math.max(0, getInvocationsKnownAt(targetLevel) - invocationsOwned.length)
    : 0;

  // Extra racial/class HP bonuses
  let bonusHpPerLevel = 0;
  if (character.subraceId === 'hill-dwarf') bonusHpPerLevel += 1;
  if (character.classId === 'sorcerer' && character.subclassId === 'draconic-bloodline') bonusHpPerLevel += 1;

  let chosenHpMode = 'avg'; // 'avg' or 'roll'
  let rolledDieValue = null; // NEVER shown until the roll has finished
  let hasRolled = false;
  let isRolling = false;
  let selectedSubclassId = null;
  let selectedPactBoonId = null;
  let selectedInvocationIds = []; // Eldritch Invocations picked in their level-up step
  let pickedSpells = []; // Spell ids picked in the "New Spells" step
  let currentPageIdx = 0; // one question per page — no scrolling past choices
  let selectedAsiAbilities = []; // Ability scores picked for the ASI granted at this level-up: [] = none yet, [str] = +2, [str, dex] = +1 each

  // Standalone hidden-roll animation used ONLY when no DiceRoller is
  // wired: one tumbling die, "?" plate, number fills in at settle time,
  // onDone fires on dismiss (roll finished).
  function playFallbackHiddenRoll(onDone) {
    const finalVal = Math.floor(Math.random() * hitDie) + 1;
    const total = finalVal + conMod + bonusHpPerLevel;
    const detail = `1d${hitDie} [${finalVal}]${(conMod + bonusHpPerLevel) ? ` ${(conMod + bonusHpPerLevel) >= 0 ? '+' : '-'} ${Math.abs(conMod + bonusHpPerLevel)}` : ''} → +${total} HP`;
    const overlay = document.getElementById('dice-3d-overlay');
    if (!overlay) { setTimeout(() => onDone({ diceRolls: [finalVal] }), 1300); return; }
    const renderer = new Dice3DRenderer();
    const seed = (Date.now() % 100000) + finalVal * 13;
    overlay.innerHTML = `
      <div class="dice-stage">
        <div class="dice-result-plate animate-pop-in">
          <div class="text-[11px] uppercase tracking-[0.18em] font-bold text-saddle-700">Level Up — ${character.name} HP (1d${hitDie})</div>
          <div class="dice-result-total dice-result-pending">?</div>
          <div class="dice-result-detail">Rolling…</div>
        </div>
        <div class="dice-row"><div class="dice-canvas-wrap"><canvas class="dice-3d-canvas" width="180" height="180" data-sides="${hitDie}" data-final="${finalVal}"></canvas><span class="dice-sides-label">d${hitDie}</span></div></div>
        <div class="flex items-center gap-2 flex-wrap justify-center">
          <div class="w-full text-center text-[11px] uppercase tracking-widest font-bold" style="color:rgba(253,246,226,0.85)">Click or press any key to dismiss</div>
          <button id="dice-close-btn" type="button" class="dice-close-btn">✕ Close</button>
        </div>
      </div>
    `;
    overlay.classList.add('is-active');
    overlay.style.pointerEvents = 'auto';
    const cv = overlay.querySelector('.dice-3d-canvas');
    if (cv) renderer.animate(cv, { sides: hitDie, finalValue: finalVal, seed, duration: 1150, delay: 0 });
    let dismissed = false;
    let revealTimer = null;
    const settleDelay = 1150 + 150;
    revealTimer = setTimeout(() => {
      if (dismissed) return;
      const totalEl = overlay.querySelector('.dice-result-total');
      if (totalEl) { totalEl.textContent = String(total); totalEl.classList.remove('dice-result-pending'); }
      const detailEl = overlay.querySelector('.dice-result-detail');
      if (detailEl) detailEl.innerHTML = detail;
      const plate = overlay.querySelector('.dice-result-plate');
      if (plate) { plate.classList.remove('animate-pop-in'); void plate.offsetWidth; plate.classList.add('animate-pop-in'); }
    }, settleDelay);
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      if (revealTimer) clearTimeout(revealTimer);
      overlay.classList.remove('is-active');
      overlay.innerHTML = '';
      overlay.style.pointerEvents = 'none';
      window.removeEventListener('keydown', onKey);
      onDone({ diceRolls: [finalVal] });
    };
    const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dismiss(); } };
    overlay.addEventListener('click', dismiss, { once: true });
    overlay.querySelector('#dice-close-btn')?.addEventListener('click', (e) => { e.stopPropagation(); dismiss(); });
    window.addEventListener('keydown', onKey);
  }

  function render() {
    const fixedHpGain = avgRoll + conMod + bonusHpPerLevel;
    const rolledHpGain = hasRolled && rolledDieValue !== null ? rolledDieValue + conMod + bonusHpPerLevel : null;
    const finalGain = chosenHpMode === 'avg' ? fixedHpGain : (rolledHpGain !== null ? rolledHpGain : 0);
    // Feature-selection flows that land on the character's current level
    // (e.g. choosing starting-level features) gain no HP.
    if (targetLevel <= currentLevel) finalGain = 0;
    const hpRollReady = chosenHpMode === 'avg' || hasRolled;

    const gainedFeatures = (charClass.featuresByLevel && charClass.featuresByLevel[targetLevel]) || [];
    // Available Eldritch Invocations for this level-up — pact-gated ones
    // unlock as soon as their Pact Boon is selected on the pact page.
    const effectivePactBoon = selectedPactBoonId || character.pactBoon || null;
    const availableInvocations = character.classId === 'warlock'
      ? ELDRITCH_INVOCATIONS.filter(inv => {
          if (invocationsOwned.includes(inv.id)) return false;
          if (inv.prereqSpell && !((character.spells && character.spells.cantrips) || []).includes(inv.prereqSpell)) return false;
          if (inv.prereqPactBoon && effectivePactBoon !== inv.prereqPactBoon) return false;
          if (inv.prereqLevel && targetLevel < inv.prereqLevel) return false;
          return true;
        })
      : [];
    const invocationsRequired = Math.min(invocationsToPick, availableInvocations.length);
    const needsInvocations = invocationsRequired > 0;
    // Ability Score Improvements are part of the class progression (gained at
    // levels like 4, 8, 12, 16 and 19) — surface them as a level-up question so
    // the player still picks their bonus, exactly like the guide walks through.
    const needsAsi = gainedFeatures.some(f => f && f.name === 'Ability Score Improvement');
    const asiMaxScore = (charClass.id === 'barbarian' && targetLevel >= 20) ? 24 : ABILITY_SCORE_HARD_CAP;
    const asiAbilities = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map(stat => ({
      stat,
      score: derived.finalAbilities[stat] || 0
    }));
    // Detect spell levels newly available at this level-up (e.g. a Wizard
    // gaining access to 2nd-level spells when advancing to Level 3).
    const newSpellLevels = [];
    if (charClass && charClass.spellcasting && targetLevel > currentLevel) {
      for (let lvl = currentLevel + 1; lvl <= targetLevel; lvl++) {
        const slots = charClass.spellcasting.spellSlots?.[lvl];
        if (slots) {
          for (const [spellLevelStr, count] of Object.entries(slots)) {
            const spellLevel = Number(spellLevelStr);
            const prevCount = charClass.spellcasting.spellSlots?.[currentLevel]?.[spellLevelStr] || 0;
            const hasSpells = Object.values(SPELLS).some(s => s.classes && s.classes.includes(charClass.id) && s.level === spellLevel);
            if (count > 0 && prevCount === 0 && hasSpells && !newSpellLevels.includes(spellLevel)) newSpellLevels.push(spellLevel);
          }
        }
      }
      if (charClass.spellcasting.pactSlots) {
        const currentSlotLevel = charClass.spellcasting.pactSlots[currentLevel]?.slotLevel || 1;
        const newSlotLevel = charClass.spellcasting.pactSlots[targetLevel]?.slotLevel;
        const hasSpells = Object.values(SPELLS).some(s => s.classes && s.classes.includes(charClass.id) && s.level === newSlotLevel);
        if (newSlotLevel && newSlotLevel > currentSlotLevel && hasSpells && !newSpellLevels.includes(newSlotLevel)) {
          newSpellLevels.push(newSlotLevel);
        }
      }
    }
    // One question per page so nothing is skipped over by scrolling.
    // Only add the features page when this level actually grants new features.
    const pages = ['hp'];
    if (needsSubclass) pages.push('subclass');
    if (needsPactBoon) pages.push('pact');
    if (needsInvocations) pages.push('invocations');
    if (gainedFeatures.length) pages.push('features');
    if (newSpellLevels.length) pages.push('spells');
    if (currentPageIdx >= pages.length) currentPageIdx = pages.length - 1;
    const page = pages[currentPageIdx];
    const pageTitles = { hp: 'Hit Points', subclass: charClass.subclassTitle || 'Archetype', pact: 'Pact Boon', invocations: 'Eldritch Invocations', features: 'New Features', spells: 'New Spells' };

    modalContainer.innerHTML = `
      <div id="level-up-backdrop" class="fixed inset-0 z-50 backdrop-blur-md flex items-center justify-center p-4" style="background:rgba(43,26,12,0.65)">
        <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-slide-down">
          
          <!-- Header -->
          <div class="leather-header px-6 py-5 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-12 h-12 rounded-xl flex items-center justify-center font-medieval text-2xl font-black bg-crimson-600 text-white">
                ${targetLevel}
              </div>
              <div>
                <h3 class="text-2xl font-bold font-medieval on-parchment-crimson">${targetLevel > currentLevel ? `Level Up! (Level ${currentLevel} &rarr; ${targetLevel})` : `Level ${targetLevel} — Features & Choices`}</h3>
                <p class="text-xs on-parchment-muted">Advancing ${character.name} the ${charClass.name}</p>
                <div class="flex gap-1.5 mt-2 flex-wrap">
                  ${pages.map((p, i) => `<span class="text-[10px] px-2 py-0.5 rounded-full font-bold ${i === currentPageIdx ? 'bg-amber-500 text-stone-950' : i < currentPageIdx ? 'bg-amber-500/30 text-amber-200' : 'bg-stone-800 text-stone-400'}">${i + 1}. ${pageTitles[p]}</span>`).join('')}
                </div>
              </div>
            </div>
            <button id="cancel-levelup-btn" class="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition">
              <i data-lucide="x" class="w-5 h-5"></i>
            </button>
          </div>

          <!-- Body: one question per page -->
          <div class="p-6 overflow-y-auto space-y-6 flex-1 text-sm text-stone-300">

            ${page === 'hp' ? `
            <!-- Hit Points Calculation -->
            <div class="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
              <h4 class="font-bold text-amber-400 flex items-center gap-2">
                <i data-lucide="heart" class="w-4 h-4 text-red-400"></i> Hit Points Increase
              </h4>
              <p class="text-xs text-stone-400">
                Each level, you gain more health based on your class Hit Die (<strong>d${hitDie}</strong>) plus your Constitution modifier (<strong>${conMod >= 0 ? '+' : ''}${conMod}</strong>)${bonusHpPerLevel ? ' + 1 bonus HP' : ''}.
              </p>

              <div class="grid grid-cols-2 gap-3 pt-1">
                <!-- Option A: Fixed Average -->
                <button type="button" id="hp-choice-avg" class="p-3 rounded-xl border text-left transition ${chosenHpMode === 'avg' ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-900/50 hover:border-stone-700'}">
                  <div class="font-bold text-stone-200 text-sm">Take Fixed Average (Recommended)</div>
                  <div class="text-xs text-amber-400 font-semibold mt-1">+${fixedHpGain} Max HP</div>
                  <div class="text-[11px] text-stone-400 mt-0.5">Safe and dependable: ${avgRoll} + CON mod</div>
                </button>

                <!-- Option B: Roll Hit Die -->
                <button type="button" id="hp-choice-roll" ${isRolling ? 'disabled style="opacity:0.6;cursor:wait"' : ''} class="p-3 rounded-xl border text-left transition ${chosenHpMode === 'roll' ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-900/50 hover:border-stone-700'}">
                  <div class="font-bold text-stone-200 text-sm">Roll 1d${hitDie} Die</div>
                  <div class="text-xs text-amber-400 font-semibold mt-1">
                    ${isRolling
                      ? 'Rolling…'
                      : hasRolled
                        ? `Rolled: [${rolledDieValue}] &rarr; +${rolledHpGain} Max HP`
                        : 'Roll to determine your HP gain'}
                  </div>
                  <div class="text-[11px] ${hasRolled && !isRolling ? 'text-amber-300 underline' : 'text-stone-400'} mt-0.5">
                    ${isRolling ? 'Watch the dice above…' : hasRolled ? 'Click to Re-roll' : 'Click to roll'}
                  </div>
                </button>
              </div>
            </div>
            ` : ''}

            <!-- Subclass Selection (its own page, if required) -->
            ${page === 'subclass' && needsSubclass ? `
              <div class="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
                <div class="flex items-center gap-2">
                  <i data-lucide="award" class="w-4 h-4 text-amber-400"></i>
                  <h4 class="font-bold text-amber-400">Choose Your ${charClass.subclassTitle || 'Archetype'}</h4>
                </div>
                <p class="text-xs text-stone-400">
                  At Level ${targetLevel}, every ${charClass.name} commits to their specialization path. Choose the archetype that fits your character's vision:
                </p>

                <div class="space-y-2.5 pt-1">
                  ${classSubclasses.map(sub => `
                    <label class="block p-3.5 rounded-xl border cursor-pointer transition ${selectedSubclassId === sub.id ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}">
                      <div class="flex items-center justify-between">
                        <div class="flex items-center gap-2">
                          <input type="radio" name="subclass-radio" value="${sub.id}" ${selectedSubclassId === sub.id ? 'checked' : ''} class="text-amber-500 focus:ring-amber-400">
                          <span class="font-bold text-stone-100 text-sm">${sub.name}</span>
                        </div>
                        <span class="text-xs text-amber-400 font-medium">${sub.tagline}</span>
                      </div>
                      <p class="text-xs text-stone-300 mt-2 leading-relaxed">${sub.description}</p>
                      ${sub.beginnerTip ? `<div class="mt-2 text-[11px] text-amber-200/90 bg-amber-900/20 px-2.5 py-1 rounded">${sub.beginnerTip}</div>` : ''}
                    </label>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <!-- Eldritch Invocations (its own page, if required) -->
            ${page === 'invocations' && needsInvocations ? `
              <div class="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
                <div class="flex items-center gap-2">
                  <i data-lucide="flame" class="w-4 h-4 text-amber-400"></i>
                  <h4 class="font-bold text-amber-400">Choose Your Eldritch Invocations</h4>
                </div>
                <p class="text-xs text-stone-400">
                  Your patron grants <strong>${invocationsToPick}</strong> new Eldritch Invocation${invocationsToPick === 1 ? '' : 's'} at Level ${targetLevel} — permanent mystical boons, yours to choose (never auto-assigned). Pick <span class="invocations-left text-amber-400 font-bold">${invocationsRequired} left</span>.
                </p>
                <div class="space-y-2.5 pt-1">
                  ${availableInvocations.map(inv => `
                    <label class="block p-3.5 rounded-xl border cursor-pointer transition ${selectedInvocationIds.includes(inv.id) ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}">
                      <div class="flex items-center gap-2">
                        <input type="checkbox" class="invocation-check" data-invocation-id="${inv.id}" ${selectedInvocationIds.includes(inv.id) ? 'checked' : ''}>
                        <span class="font-bold text-stone-100 text-sm">${inv.name}</span>
                        ${inv.prereqLabel ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-stone-800 text-stone-300 shrink-0">${inv.prereqLabel}</span>` : ''}
                      </div>
                      <p class="text-xs text-stone-300 mt-1.5 leading-relaxed">${inv.description}</p>
                      ${inv.beginnerTip ? `<p class="text-[11px] text-amber-200/90 mt-1.5"><strong>Why pick it:</strong> ${inv.beginnerTip}</p>` : ''}
                    </label>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <!-- Pact Boon Selection (its own page, if required) -->
            ${page === 'pact' && needsPactBoon ? `
              <div class="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
                <div class="flex items-center gap-2">
                  <i data-lucide="award" class="w-4 h-4 text-amber-400"></i>
                  <h4 class="font-bold text-amber-400">Choose Your Pact Boon</h4>
                </div>
                <p class="text-xs text-stone-400">
                  At Level ${targetLevel}, your patron bestows a gift. Choose the Pact Boon that fits your Warlock:
                </p>
                <div class="space-y-2.5 pt-1">
                  ${PACT_BOONS.map(pact => `
                    <label class="block p-3.5 rounded-xl border cursor-pointer transition ${selectedPactBoonId === pact.id ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}">
                      <div class="flex items-center gap-2">
                        <input type="radio" name="pactboon-radio" value="${pact.id}" ${selectedPactBoonId === pact.id ? 'checked' : ''} class="text-amber-500 focus:ring-amber-400">
                        <span class="font-bold text-stone-100 text-sm">${pact.name}</span>
                      </div>
                      <p class="text-xs text-amber-300/90 mt-1">${pact.tagline}</p>
                      <p class="text-xs text-stone-300 mt-2 leading-relaxed">${pact.description}</p>
                      ${(pact.featuresLevel3 || []).map(f => `<p class="text-[11px] text-stone-300 mt-1.5"><strong class="text-amber-300">${f.name}:</strong> ${f.description}</p>`).join('')}
                      ${pact.beginnerTip ? `<div class="mt-2 text-[11px] text-amber-200/90 bg-amber-900/20 px-2.5 py-1 rounded">${pact.beginnerTip}</div>` : ''}
                    </label>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <!-- New Spells (final page) -->
            ${page === 'spells' ? `
            <div class="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
              <h4 class="font-bold text-amber-400 flex items-center gap-2">
                <i data-lucide="sparkles" class="w-4 h-4 text-amber-400"></i> New Spells
              </h4>
              <p class="text-xs text-stone-400">
                You just gained access to ${newSpellLevels.map(l => `level-${l} spells`).join(', ')}.
                ${isPreparedClass(charClass.id)
                  ? `Mark the spells your ${charClass.name} will have prepared — you can re-choose your prepared list after any long rest.`
                  : `Pick the spells your ${charClass.name} will know — once chosen, these are permanent, so choose carefully!`}
              </p>
              <div class="space-y-2.5 pt-1">
                ${newSpellLevels.map(sp => {
                  const candidates = getSpellsForClass(charClass.id).filter(s => s.level === sp);
                  const maxPicks = charClass.spellcasting?.spellSlots?.[targetLevel]?.[String(sp)] || 1;
                  return `
                    <div>
                      <div class="text-[11px] uppercase tracking-wider text-stone-400 font-bold mb-1">Level ${sp} Spells (${candidates.length} available — choose up to ${maxPicks} · <span class="levelup-spells-left text-amber-400" data-level="${sp}">${maxPicks} left to pick</span>)</div>
                      <div class="space-y-1.5">
                        ${candidates.map(s => `
                          <label class="block p-2.5 rounded-xl border cursor-pointer transition ${pickedSpells.includes(s.id) ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}">
                            <div class="flex items-start gap-2">
                              <input type="checkbox" class="levelup-spell-check mt-0.5 text-amber-500 focus:ring-amber-400" data-spell-id="${s.id}" ${pickedSpells.includes(s.id) ? 'checked' : ''}>
                              <div class="min-w-0 flex-1">
                                <div class="flex items-center gap-2">
                                  <span class="font-bold text-stone-100 text-sm truncate">${s.name}</span>
                                  <button type="button" class="levelup-spell-book-btn p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-stone-100 transition shrink-0" data-spell-id="${s.id}" title="Read the book explanation">
                                    <i data-lucide="book-open" class="w-4 h-4"></i>
                                  </button>
                                </div>
                                <div class="text-xs text-amber-400 font-medium mt-0.5 truncate">${s.school} · ${s.damage || 'Utility'}</div>
                              </div>
                            </div>
                            <p class="text-xs text-stone-300 mt-1.5 leading-relaxed">${s.beginnerAdvice || s.description}</p>
                          </label>
                        `).join('')}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
            ` : ''}

            <!-- New Features (final page) -->
            ${page === 'features' ? `
            <div class="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-2.5">
              <p class="text-xs text-stone-400">Review what you gain at Level ${targetLevel} before confirming.</p>
              <h4 class="font-bold text-amber-400 flex items-center gap-2">
                <i data-lucide="sparkles" class="w-4 h-4 text-amber-400"></i> New Class Features Gained
              </h4>
              <p class="text-[11px] text-stone-400 leading-relaxed">Here&apos;s a quick explanation of each part of your Level ${targetLevel} progression — every feature below comes with its brief effect.</p>
              <div class="space-y-2">
                ${gainedFeatures.map(feat => `
                  <div class="p-3 rounded-lg bg-stone-900 border border-stone-800">
                    <span class="font-bold text-amber-300 text-sm">${feat.name}</span>
                    <p class="text-xs text-stone-300 mt-1 leading-relaxed">${feat.description}</p>
                  </div>
                `).join('')}
              </div>
              ${needsAsi ? `
              <div class="p-3 rounded-lg bg-amber-950/30 border border-amber-500/40 space-y-2">
                <span class="font-bold text-amber-300 text-sm">Ability Score Improvement</span>
                <p class="text-[11px] text-stone-300 leading-relaxed">Level ${targetLevel} grants an Ability Score Improvement. Pick <strong>one</strong> ability to increase by +2, or <strong>two</strong> abilities to increase by +1 — up to a maximum score of <strong>${asiMaxScore}</strong>.</p>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  ${asiAbilities.filter(a => a.score < asiMaxScore).map(a => {
                    const isSel = selectedAsiAbilities.includes(a.stat);
                    const bump = isSel ? (selectedAsiAbilities.length === 1 ? 2 : 1) : (selectedAsiAbilities.length >= 1 ? 1 : 2);
                    const target = Math.min(asiMaxScore, a.score + bump);
                    return `
                    <button type="button" class="asi-toggle-btn p-2 rounded-lg border text-left transition ${isSel ? 'border-amber-500 bg-amber-950/40' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}" data-stat="${a.stat}">
                      <div class="text-[9px] uppercase tracking-wider text-stone-400 font-bold">${a.stat.toUpperCase()}</div>
                      <div class="text-xs font-bold text-stone-200">${a.score} &rarr; ${target}</div>
                    </button>`;
                  }).join('')}
                </div>
                <p class="text-[11px] text-stone-400">Picked: ${selectedAsiAbilities.length === 0 ? 'none yet — choose one or two abilities.' : selectedAsiAbilities.length === 1 ? selectedAsiAbilities[0].toUpperCase() + ' → +2' : selectedAsiAbilities.slice(0, 2).map(s => s.toUpperCase() + ' → +1').join(', ')}</p>
              </div>
              ` : ''}
            </div>
            ` : ''}

          </div>

          <!-- Footer: Back / Continue / Confirm across pages -->
          <div class="px-6 py-4 bg-stone-950 border-t border-stone-800 flex items-center justify-between">
            <span class="text-xs text-stone-400">New Max HP: <strong class="text-amber-400">${isRolling || !hpRollReady ? '?' : derived.maxHp + finalGain}</strong></span>
            <div class="flex items-center gap-2">
              <button id="levelup-back-btn" ${currentPageIdx === 0 ? 'disabled style="opacity:0.4;cursor:not-allowed"' : ''} class="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-semibold transition">Back</button>
              <button id="cancel-levelup-footer" class="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-semibold transition">Cancel</button>
              ${currentPageIdx < pages.length - 1 ? `
                <button id="levelup-next-btn" ${isRolling ? 'disabled style="opacity:0.5;cursor:not-allowed"' : ''} class="px-6 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold shadow-lg transition">
                  Continue
                </button>
              ` : `
                <button id="confirm-levelup-btn" ${isRolling || !hpRollReady || (page === 'features' && needsAsi && selectedAsiAbilities.length === 0) ? 'disabled style="opacity:0.5;cursor:not-allowed"' : ''} class="px-6 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-stone-950 text-xs font-bold shadow-lg transition">
                  Confirm Level ${targetLevel}!
                </button>
              `}
            </div>
          </div>

        </div>
      </div>
    `;

    // Bind handlers
    document.getElementById('cancel-levelup-btn')?.addEventListener('click', close);
    document.getElementById('cancel-levelup-footer')?.addEventListener('click', close);

    document.getElementById('hp-choice-avg')?.addEventListener('click', () => {
      if (isRolling) return;
      chosenHpMode = 'avg';
      render();
    });

    document.getElementById('hp-choice-roll')?.addEventListener('click', () => {
      if (isRolling) return;
      chosenHpMode = 'roll';
      hasRolled = false;
      rolledDieValue = null;
      isRolling = true;
      render(); // result hidden — no number anywhere yet

      const landed = (entry) => {
        const val = (entry && Array.isArray(entry.diceRolls) && entry.diceRolls.length)
          ? entry.diceRolls[0]
          : (Math.floor(Math.random() * hitDie) + 1);
        rolledDieValue = val;
        hasRolled = true;
        isRolling = false;
        render(); // NOW the rolled number + new Max HP appear
      };

      // Play the 3D animation through the shared roller with the result
      // hidden until the die settles. onLanded fires when the player
      // dismisses the overlay (the roll is finished).
      if (roller && typeof roller.roll === 'function') {
        const entry = roller.roll({
          die: hitDie,
          count: 1,
          modifier: conMod + bonusHpPerLevel,
          label: `Level Up — ${character.name} HP (1d${hitDie})`,
          hideResultUntilSettled: true,
          onLanded: landed
        });
        if (!entry) {
          // Roller busy (another animation) — let the player retry.
          isRolling = false;
          render();
          window.dndApp.ask({ title: 'Dice Rolling', message: 'The dice are already rolling — give it a second, then tap Roll again.' });
        }
        return;
      }

      // Standalone fallback (no roller wired): still play a real 3D
      // tumble with the number hidden until it settles.
      playFallbackHiddenRoll(landed);
    });

    document.querySelectorAll('input[name="subclass-radio"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        selectedSubclassId = e.target.value;
        render();
      });
    });

    document.querySelectorAll('input[name="pactboon-radio"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        selectedPactBoonId = e.target.value;
        render();
      });
    });

    // Eldritch Invocation checkboxes — enforce the pick budget live.
    document.querySelectorAll('.invocation-check').forEach(box => {
      box.addEventListener('change', (e) => {
        const id = e.target.getAttribute('data-invocation-id');
        if (e.target.checked) {
          if (selectedInvocationIds.length >= invocationsRequired) {
            e.target.checked = false;
            window.dndApp.ask({ title: 'Level Up — Invocations', message: `You can only choose ${invocationsRequired} Eldritch Invocation${invocationsRequired === 1 ? '' : 's'} at Level ${targetLevel}. Uncheck one first.`, confirmText: 'OK' });
            return;
          }
          if (!selectedInvocationIds.includes(id)) selectedInvocationIds.push(id);
        } else {
          selectedInvocationIds = selectedInvocationIds.filter(x => x !== id);
        }
        const left = document.querySelector('.invocations-left');
        if (left) left.textContent = `${Math.max(0, invocationsRequired - selectedInvocationIds.length)} left`;
      });
    });

    document.querySelectorAll('.asi-toggle-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const statKey = e.currentTarget.getAttribute('data-stat');
        if (selectedAsiAbilities.includes(statKey)) {
          selectedAsiAbilities = selectedAsiAbilities.filter(s => s !== statKey);
        } else if (selectedAsiAbilities.length < 2) {
          selectedAsiAbilities.push(statKey);
        }
        render();
      });
    });

    // Live "left to pick" counters on the New Spells page.
    const updateSpellsLeft = () => {
      document.querySelectorAll('.levelup-spells-left').forEach(el => {
        const sp = parseInt(el.getAttribute('data-level'), 10);
        const cap = charClass.spellcasting?.spellSlots?.[targetLevel]?.[String(sp)] || 1;
        const picked = pickedSpells.filter(pid => SPELLS[pid] && SPELLS[pid].level === sp).length;
        el.textContent = `${Math.max(0, cap - picked)} left to pick`;
      });
    };

    document.querySelectorAll('.levelup-spell-check').forEach(radio => {
      radio.addEventListener('change', (e) => {
        const id = e.target.getAttribute('data-spell-id');
        if (e.target.checked) {
          // Enforce the per-level pick cap (the new slots you just
          // gained). Known-caster choices are permanent — there is no
          // swapping later — so over-picking here would be baked in
          // for good.
          const sp = SPELLS[id] ? SPELLS[id].level : undefined;
          const maxPicks = sp !== undefined ? (charClass.spellcasting?.spellSlots?.[targetLevel]?.[String(sp)] || 1) : 1;
          const pickedAtLevel = pickedSpells.filter(pid => SPELLS[pid] && SPELLS[pid].level === sp).length;
          if (pickedAtLevel >= maxPicks) {
            e.target.checked = false;
            window.dndApp.ask({ title: 'Level Up — Spells', message: `You can only pick ${maxPicks} level-${sp} spell${maxPicks === 1 ? '' : 's'} at Level ${targetLevel}. Uncheck one first.`, confirmText: 'OK' });
            return;
          }
          if (!pickedSpells.includes(id)) pickedSpells.push(id);
        } else {
          pickedSpells = pickedSpells.filter(x => x !== id);
        }
        updateSpellsLeft();
      });
    });

    document.querySelectorAll('.levelup-spell-book-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const spellId = e.currentTarget.getAttribute('data-spell-id');
        openSpellDetailModal(spellId);
      });
    });

    document.getElementById('levelup-back-btn')?.addEventListener('click', () => {
      if (isRolling) return;
      if (currentPageIdx > 0) { currentPageIdx--; render(); }
    });

    document.getElementById('levelup-next-btn')?.addEventListener('click', () => {
      if (isRolling) return;
      if (page === 'hp' && !hpRollReady) {
        window.dndApp.ask({ title: 'Level Up — Hit Points', message: chosenHpMode === 'roll' ? 'Tap "Roll 1d' + hitDie + '" and wait for the animation to finish.' : 'Choose Fixed Average or Roll first.' });
        return;
      }
      if (page === 'subclass' && !selectedSubclassId) {
        window.dndApp.ask({ title: 'Level Up — Subclass', message: `Please choose your ${charClass.subclassTitle} before continuing.` });
        return;
      }
      if (page === 'pact' && !selectedPactBoonId) {
        window.dndApp.ask({ title: 'Level Up — Pact Boon', message: 'Please choose your Pact Boon before continuing.' });
        return;
      }
      if (page === 'spells' && pickedSpells.length === 0) {
        window.dndApp.ask({ title: 'Level Up — Spells', message: 'Pick at least one new spell before continuing.' });
        return;
      }
      if (currentPageIdx < pages.length - 1) { currentPageIdx++; render(); }
    });

    document.getElementById('confirm-levelup-btn')?.addEventListener('click', () => {
      if (isRolling) {
        window.dndApp.ask({ title: 'Level Up', message: 'Wait for the dice to finish rolling first!' });
        return;
      }
      if (chosenHpMode === 'roll' && !hasRolled) {
        window.dndApp.ask({ title: 'Level Up — Hit Points', message: 'Tap "Roll 1d' + hitDie + '" and wait for the animation to finish before confirming.' });
        return;
      }
      if (needsSubclass && !selectedSubclassId) {
        window.dndApp.ask({ title: 'Level Up — Subclass', message: `Please choose your ${charClass.subclassTitle} before confirming the level-up.` });
        return;
      }
      if (needsPactBoon && !selectedPactBoonId) {
        window.dndApp.ask({ title: 'Level Up — Pact Boon', message: 'Please choose your Pact Boon before confirming the level-up.' });
        return;
      }
      if (needsInvocations && selectedInvocationIds.length !== invocationsRequired) {
        window.dndApp.ask({ title: 'Level Up — Eldritch Invocations', message: `Please choose ${invocationsRequired - selectedInvocationIds.length} more Eldritch Invocation${invocationsRequired - selectedInvocationIds.length === 1 ? '' : 's'} before confirming the level-up.`, confirmText: 'OK' });
        return;
      }
      if (page === 'features' && needsAsi && selectedAsiAbilities.length === 0) {
        window.dndApp.ask({ title: 'Level Up — Ability Score Improvement', message: 'Please choose one or two ability scores to increase before confirming the level-up.' });
        return;
      }
      if (newSpellLevels.length && page === 'spells' && pickedSpells.length === 0) {
        window.dndApp.ask({ title: 'Level Up — Spells', message: 'Pick at least one new spell before confirming the level-up.' });
        return;
      }
      if (newSpellLevels.length) {
        character.spells = character.spells || {};
        newSpellLevels.forEach(sp => {
          const key = 'level' + sp;
          const existing = Array.isArray(character.spells[key]) ? character.spells[key] : [];
          const additions = pickedSpells.filter(id => SPELLS[id] && SPELLS[id].level === sp);
          character.spells[key] = [...new Set([...existing, ...additions])];
          // Newly chosen spells are known AND marked prepared, except
          // for Wizards: their picks join the SPELLBOOK unprepared
          // (PHB — a Wizard may only have level + Int modifier ready
          // at once), and the sheet's Spellbook tab lets the player
          // choose which ones are active.
          if (charClass.id !== 'wizard') {
            character.spells.prepared = character.spells.prepared || {};
            additions.forEach(id => { character.spells.prepared[id] = true; });
          }
        });
      }
      const xpTable = { 1: 0, 2: 300, 3: 900, 4: 2700, 5: 6500, 6: 14000, 7: 23000, 8: 34000, 9: 48000, 10: 64000, 11: 85000, 12: 100000, 13: 120000, 14: 140000, 15: 165000, 16: 195000, 17: 225000, 18: 265000, 19: 305000, 20: 355000 };
      if (needsAsi && selectedAsiAbilities.length > 0) {
        if (selectedAsiAbilities.length === 1) {
          const stat = selectedAsiAbilities[0];
          character.baseAbilities[stat] = Math.min(asiMaxScore, (character.baseAbilities[stat] || 10) + 2);
        } else if (selectedAsiAbilities.length >= 2) {
          selectedAsiAbilities.slice(0, 2).forEach(stat => {
            character.baseAbilities[stat] = Math.min(asiMaxScore, (character.baseAbilities[stat] || 10) + 1);
          });
        }
      }
      character.level = targetLevel;
      character.availableHitDice = targetLevel;
      if (xpTable[targetLevel] !== undefined && (!character.experiencePoints || character.experiencePoints < xpTable[targetLevel])) {
        character.experiencePoints = xpTable[targetLevel];
      }
      if (needsSubclass && selectedSubclassId) {
        character.subclassId = selectedSubclassId;
      }
      if (needsPactBoon && selectedPactBoonId) {
        character.pactBoon = selectedPactBoonId;
      }
      if (needsInvocations && selectedInvocationIds.length) {
        character.invocations = [...(character.invocations || []), ...selectedInvocationIds];
      }

      // Recompute derived stats to set new accurate Max HP
      const newDerived = calculateDerivedStats(character);
      // Heal character by the newly gained HP
      character.currentHp = Math.min(newDerived.maxHp, character.currentHp + finalGain);

      saveCharacter(character);
      close();
      if (onComplete) onComplete(character);
    });

    if (window.lucide) window.lucide.createIcons();
  }

  function close() {
    modalContainer.innerHTML = '';
  }

  render();
}
