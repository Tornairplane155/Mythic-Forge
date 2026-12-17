// Interactive Dice Roller — TRUE polyhedra 3D dice (d4/d6/d8/d10/d12/d20),
// mixed-pool rolls, advantage/disadvantage, roll log, crit handling.
// Every roll (tray, sheet checks/attacks/spells, stat quick-rolls) funnels
// through roll() so all instances get the canvas animation from
// js/components/dice3DRenderer.js. A d20 roll draws an icosahedron
// (20 triangular faces), a d12 a dodecahedron (12 pentagons), etc.

import { Dice3DRenderer } from './dice3DRenderer.js';

const VALID_DIE_TYPES = [4, 6, 8, 10, 12, 20, 100];
const MAX_PER_DIE = 10;
const MAX_TOTAL_DICE = 20;
const MOD_MIN = -99;
const MOD_MAX = 99;

function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

// Normalize any pool shape to [{ die, count }] with counts >= 1.
// Accepts: [{die,count}], { '6': 2, '20': 1 }, or flat [6, 6, 20].
function normalizePool(pool) {
  if (!pool) return [];
  let groups = [];
  if (Array.isArray(pool)) {
    for (const item of pool) {
      groups.push(item);
    }
  } else if (typeof pool === 'object') {
    groups = Object.entries(pool).map(([die, count]) => ({ die: Number(die), count: Number(count) }));
  }
  const map = new Map();
  for (const g of groups) {
    if (typeof g === 'number') {
      if (!VALID_DIE_TYPES.includes(g)) continue;
      map.set(g, (map.get(g) || 0) + 1);
      continue;
    }
    const dieRaw = g && g.die !== undefined ? g.die : (g && g.sides !== undefined ? g.sides : null);
    const die = Number(dieRaw);
    if (!VALID_DIE_TYPES.includes(die)) continue;
    const countRaw = g.count !== undefined ? g.count : 1;
    const count = Math.floor(Number(countRaw) || 0);
    if (count <= 0) continue;
    map.set(die, (map.get(die) || 0) + count);
  }
  let result = [];
  for (const die of VALID_DIE_TYPES) {
    if (map.has(die)) result.push({ die, count: Math.min(MAX_PER_DIE, map.get(die)) });
  }
  // Cap total dice so the overlay stays readable.
  let total = result.reduce((a, g) => a + g.count, 0);
  if (total > MAX_TOTAL_DICE) {
    for (const g of result) {
      const over = total - MAX_TOTAL_DICE;
      if (over <= 0) break;
      const cut = Math.min(g.count, over);
      g.count -= cut;
      total -= cut;
    }
    result = result.filter(g => g.count > 0);
  }
  return result;
}

function poolLabel(pool) {
  if (!pool || pool.length === 0) return '—';
  return pool.map(g => `${g.count}d${g.die}`).join(' + ');
}

export class DiceRoller {
  constructor(containerId = 'dice-tray-container') {
    this.containerId = containerId;
    this.rollMode = 'normal'; // 'normal', 'advantage', 'disadvantage'
    this.history = [];
    this.isOpen = false;
    // Legacy single-die selection (kept for compatibility; tray uses pool now).
    this.selectedDie = null;
    this.selectedCount = 0;
    this.selectedModifier = 0;
    this.poolCounts = { 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 20: 0, 100: 0 };
    this.rolling = false;
    this.renderer = new Dice3DRenderer();
  }

  setRollMode(mode) {
    this.rollMode = mode;
    this.updateControlsUI();
  }

  rollDie(sides) {
    return Math.floor(Math.random() * sides) + 1;
  }

  getPool() {
    return normalizePool(this.poolCounts);
  }

  totalPoolDice() {
    return this.getPool().reduce((a, g) => a + g.count, 0);
  }

  isSingleD20Pool(pool) {
    const p = pool || this.getPool();
    return p.length === 1 && p[0].die === 20 && p[0].count === 1;
  }

  /** Compute a roll without animation / history (used for stat quick-rolls). */
  computeRoll({ die = 20, count = 1, modifier = 0, mode, pool } = {}) {
    if (pool !== undefined) {
      return this.computeRollPool(pool, modifier, mode);
    }
    const dieClamped = VALID_DIE_TYPES.includes(die) ? die : 20;
    const countClamped = clamp(Math.floor(count) || 1, 1, 8);
    return this.computeRollPool([{ die: dieClamped, count: countClamped }], modifier, mode);
  }

  computeRollPool(poolInput, modifier = 0, mode) {
    const useMode = mode || this.rollMode;
    if (modifier === undefined || modifier === null || !Number.isFinite(Number(modifier))) modifier = 0;
    modifier = Number(modifier);
    const pool = normalizePool(poolInput);
    let d20Rolls = [];
    let chosenD20 = null;
    let isCrit = false;
    let isCritFail = false;
    let total = 0;
    let diceRolls = [];
    let poolRolls = [];

    if (this.isSingleD20Pool(pool)) {
      if (useMode === 'advantage' || useMode === 'disadvantage') {
        const r1 = this.rollDie(20);
        const r2 = this.rollDie(20);
        d20Rolls = [r1, r2];
        chosenD20 = useMode === 'advantage' ? Math.max(r1, r2) : Math.min(r1, r2);
      } else {
        const r1 = this.rollDie(20);
        d20Rolls = [r1];
        chosenD20 = r1;
      }
      isCrit = chosenD20 === 20;
      isCritFail = chosenD20 === 1;
      total = chosenD20 + modifier;
      diceRolls = d20Rolls.slice();
      poolRolls = useMode === 'advantage' || useMode === 'disadvantage'
        ? [{ die: 20, count: 2, rolls: d20Rolls.slice() }]
        : [{ die: 20, count: 1, rolls: d20Rolls.slice() }];
    } else {
      for (const g of pool) {
        const rolls = [];
        for (let i = 0; i < g.count; i++) {
          const r = this.rollDie(g.die);
          rolls.push(r);
          diceRolls.push(r);
        }
        poolRolls.push({ die: g.die, count: g.count, rolls });
      }
      total = diceRolls.reduce((a, b) => a + b, 0) + modifier;
      // Single d20 rolled as a 2d20 pool (not adv/dis) is NOT a crit check.
      // Only the exact 1d20 path above sets isCrit/isCritFail.
    }
    return { d20Rolls, chosenD20, isCrit, isCritFail, total, diceRolls, poolRolls, mode: useMode };
  }

  roll(options = {}) {
    // Guard against overlapping animations
    if (this.rolling) return null;
    const {
      die,
      count,
      pool,
      modifier = 0,
      label = 'Roll',
      damageType = null,
      animate = true,
      onLanded = null,
      mode,
      hideResultUntilSettled = false
    } = options;

    // Resolve the mixed pool: explicit pool wins, otherwise legacy die/count.
    let effectivePool;
    if (pool !== undefined) {
      effectivePool = normalizePool(pool);
    } else if (die !== undefined || count !== undefined) {
      const dieClamped = VALID_DIE_TYPES.includes(die) ? die : 20;
      const countClamped = clamp(Math.floor(count) || 1, 1, 8);
      effectivePool = [{ die: dieClamped, count: countClamped }];
    } else {
      effectivePool = this.getPool();
    }
    if (effectivePool.length === 0) return null;

    const modClamped = Number.isFinite(Number(modifier)) ? clamp(Number(modifier), -999, 999) : 0;

    // Advantage/disadvantage only applies to a lone d20; otherwise normal.
    const useMode = this.isSingleD20Pool(effectivePool) ? (mode || this.rollMode) : 'normal';

    if (!animate) {
      const r = this.computeRollPool(effectivePool, modClamped, useMode);
      const entry = this.makeEntry(r, { pool: effectivePool, modifier: modClamped, label, damageType });
      this.pushHistory(entry);
      return entry;
    }

    this.rolling = true;

    const r = this.computeRollPool(effectivePool, modClamped, useMode);
    const entry = this.makeEntry(r, { pool: effectivePool, modifier: modClamped, label, damageType });
    // Advantage/disadvantage: roll the dice one at a time and keep the
    // verdict hidden until the second die lands — suspense first.
    const isAdvDisRoll = useMode === 'advantage' || useMode === 'disadvantage';
    entry.hideResultUntilSettled = !!hideResultUntilSettled || isAdvDisRoll;

    // One tumbling die per actual die value (adv/dis shows both d20s).
    let diceSpecs = [];
    if (r.d20Rolls.length && this.isSingleD20Pool(effectivePool)) {
      diceSpecs = r.d20Rolls.map(v => ({ sides: 20, finalValue: v }));
    } else {
      for (const g of r.poolRolls) {
        for (const v of g.rolls) diceSpecs.push({ sides: g.die, finalValue: v });
      }
    }
    diceSpecs = diceSpecs.slice(0, MAX_TOTAL_DICE);

    this.play3DAnimation(diceSpecs, entry, () => {
      this.rolling = false;
      this.pushHistory(entry);
      if (typeof onLanded === 'function') { try { onLanded(entry); } catch (e) { /* ignore */ } }
    });

    // Reset advantage/disadvantage back to normal after a single roll
    if (this.rollMode !== 'normal') this.setRollMode('normal');

    return entry;
  }

  makeEntry(r, { pool, die, count, modifier, label, damageType } = {}) {
    let effectivePool = pool ? normalizePool(pool) : null;
    if (!effectivePool) {
      if (die !== undefined || count !== undefined) {
        const dieClamped = VALID_DIE_TYPES.includes(die) ? die : 20;
        const countClamped = clamp(Math.floor(count) || 1, 1, 8);
        effectivePool = [{ die: dieClamped, count: countClamped }];
      } else if (r && r.poolRolls) {
        effectivePool = r.poolRolls.map(g => ({ die: g.die, count: g.count }));
      } else {
        effectivePool = [{ die: 20, count: 1 }];
      }
    }
    const totalDice = effectivePool.reduce((a, g) => a + g.count, 0);
    const singleDie = effectivePool.length === 1 ? effectivePool[0].die : null;
    return {
      id: 'roll_' + Date.now() + '_' + Math.floor(Math.random() * 100000),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      label,
      die: singleDie,
      count: totalDice,
      pool: effectivePool,
      modifier,
      mode: r.mode,
      d20Rolls: r.d20Rolls,
      chosenD20: r.chosenD20,
      diceRolls: r.diceRolls,
      poolRolls: r.poolRolls,
      total: r.total,
      isCrit: r.isCrit,
      isCritFail: r.isCritFail,
      damageType
    };
  }

  pushHistory(entry) {
    this.history.unshift(entry);
    if (this.history.length > 20) this.history.pop();
    // History in the tray IS the roll record — no separate popup banner.
    this.renderHistory();
  }

  /** Build a tumbling 3D die for each value — true polyhedra (d20 = 20 sides, d12 = 12, ...). */
  play3DAnimation(diceSpecs, entry, done) {
    // diceSpecs: [{ sides, finalValue }] (mixed dice supported).
    const overlay = document.getElementById('dice-3d-overlay') || this.ensureOverlay();
    if (!overlay) { if (typeof done === 'function') done(); return; }
    overlay.classList.add('dice-3d-overlay');

    // diceSpecs[i] = final face value for die i, each with its own sides.
    const specs = Array.isArray(diceSpecs) ? diceSpecs : [];
    const seedBase = (Date.now() % 100000) + (specs.reduce((a, s) => a + (s.finalValue || 0), 0) * 13);

    const diceHTML = specs.map((spec, idx) => {
      const sides = spec.sides;
      const clamped = Math.max(1, Math.min(sides, spec.finalValue));
      const dropped = !!spec.dropped;
      const wrapStyle = dropped ? ' style="opacity:0.45; filter:grayscale(80%);"' : '';
      const labelStyle = dropped ? ' style="text-decoration:line-through; opacity:0.7;"' : '';
      return `<div class="dice-canvas-wrap"${wrapStyle}><canvas class="dice-3d-canvas" width="180" height="180" data-idx="${idx}" data-sides="${sides}" data-final="${clamped}"></canvas><span class="dice-sides-label"${labelStyle}>d${sides}</span></div>`;
    }).join('');

    let detail = '';
    if (entry && entry.detailHTML) {
      detail = entry.detailHTML;
    } else if (entry && entry.die === 20 && entry.count === 1) {
      if (entry.mode === 'advantage' || entry.mode === 'disadvantage') {
        detail = `${entry.mode === 'advantage' ? 'Advantage' : 'Disadvantage'} [${entry.d20Rolls.join(', ')}] → kept ${entry.chosenD20}`;
      } else {
        detail = `d20: ${entry.chosenD20}`;
      }
      if (entry.modifier) detail += ` ${entry.modifier >= 0 ? '+' : '-'} ${Math.abs(entry.modifier)}`;
    } else if (entry && entry.poolRolls && entry.poolRolls.length) {
      const groups = entry.poolRolls.map(g => `${g.count}d${g.die} [${g.rolls.join(', ')}]`).join(' + ');
      detail = groups;
      if (entry.modifier) detail += ` ${entry.modifier >= 0 ? '+' : '-'} ${Math.abs(entry.modifier)}`;
      if (entry.damageType) detail += ` ${entry.damageType}`;
    } else if (entry) {
      detail = `${entry.count}d${entry.die} [${entry.diceRolls.join(', ')}]${entry.modifier ? ` ${entry.modifier >= 0 ? '+' : '-'} ${Math.abs(entry.modifier)}` : ''}${entry.damageType ? ` ${entry.damageType}` : ''}`;
    }

    // When hideResultUntilSettled is set (Quick Level-Up HP roll), the
    // numeric plate shows "?" while the die tumbles and only fills in at
    // settle time — the result literally doesn't exist on screen until
    // the roll has finished.
    const hideResult = !!(entry && entry.hideResultUntilSettled);

    overlay.innerHTML = `
      <div class="dice-stage">
        <div class="dice-result-plate animate-pop-in">
          ${entry.progressLabel ? `<div class="text-[10px] uppercase tracking-[0.18em] font-bold text-amber-700" style="margin-bottom:2px">${entry.progressLabel}</div>` : ''}
          <div class="text-[11px] uppercase tracking-[0.18em] font-bold text-saddle-700">${entry.label}</div>
          <div class="dice-result-total ${hideResult ? 'dice-result-pending' : ''}">${hideResult ? '?' : entry.total}</div>
          <div class="dice-result-detail">${hideResult ? 'Rolling…' : detail}</div>
          <div class="dice-hidden-crits" ${hideResult ? 'style="display:none"' : ''}>
          ${entry.isCrit ? '<div class="badge-crit-hit" style="margin-top:6px">Natural 20! Critical Hit!</div>' : ''}
          ${entry.isCritFail ? '<div class="badge-crit-miss" style="margin-top:6px">Natural 1! Critical Miss!</div>' : ''}
          </div>
        </div>
        <div class="dice-row">${diceHTML}</div>
        <div class="flex items-center gap-2 flex-wrap justify-center">
          <div class="w-full text-center text-[11px] uppercase tracking-widest font-bold" style="color:rgba(253,246,226,0.85)">${entry.isBatchRoll ? 'Rolling all scores — click / Skip ⏭ for the next stat · ✕ Close rolls the rest' : 'Click or press any key to dismiss'}</div>
          ${entry.isAbilityRoll && typeof entry.onRollAgain === 'function' ? `
            <button id="ability-roll-again-btn" type="button" class="dice-ability-btn">Roll Again</button>
          ` : ''}
          ${entry.isAbilityRoll && typeof entry.onNext === 'function' ? `<button id="ability-next-btn" type="button" class="dice-ability-btn dice-ability-next">${entry.nextLabel || 'Next →'}</button>` : ''}
          <button id="dice-skip-btn" type="button" class="dice-ability-btn">Skip ⏭</button>
          <button id="dice-close-btn" type="button" class="dice-close-btn">✕ Close</button>
        </div>
      </div>
    `;
    overlay.classList.add('is-active');
    overlay.style.pointerEvents = 'auto';

    // Start every die tumbling, each landing on its own value. Ability
    // rolls go one at a time (fast sequential) so each number is read.
    // Batch "Roll All" uses a quicker stagger so six stats don't take
    // forever, while still showing every die's tumble.
    const isAbility = !!(entry && entry.isAbilityRoll);
    const isFast = !!(entry && entry.fastSequential);
    // Advantage/disadvantage rolls come one die at a time: the second
    // d20 waits for the first to land, plus a beat of suspense.
    const isAdvDis = !!(entry && (entry.mode === 'advantage' || entry.mode === 'disadvantage') && entry.d20Rolls && entry.d20Rolls.length > 1);
    const animDuration = isFast ? 450 : (isAbility ? 750 : 1150);
    const staggerMs = isFast ? 200 : (isAbility ? 500 : (isAdvDis ? animDuration + 450 : 70));
    const canvases = overlay.querySelectorAll('.dice-3d-canvas');
    canvases.forEach((cv, i) => {
      this.renderer.animate(cv, {
        sides: parseInt(cv.getAttribute('data-sides'), 10),
        finalValue: parseInt(cv.getAttribute('data-final'), 10),
        seed: seedBase + i * 101,
        duration: animDuration,
        delay: i * staggerMs,
      });
    });

    // Stay on screen until explicitly closed (no auto-dismiss) — except
    // batch "Roll All" ability rolls, which auto-advance after the dropped
    // die greys out so all six stats animate in sequence from one click.
    // Ability rolls: grey the dropped die only after ALL dice have rolled
    // and settled, plus a short beat.
    let dismissed = false;
    let greyTimer = null;
    let autoTimer = null;
    let revealTimer = null;
    const settleDelay = Math.max(0, (specs.length - 1) * staggerMs) + animDuration + 150;
    // Reveal a hidden result the moment the die settles (not on dismiss),
    // so the number pops in exactly when the roll finishes.
    if (hideResult) {
      revealTimer = setTimeout(() => {
        if (dismissed) return;
        const totalEl = overlay.querySelector('.dice-result-total');
        if (totalEl) {
          totalEl.textContent = String(entry.total);
          totalEl.classList.remove('dice-result-pending');
        }
        const detailEl = overlay.querySelector('.dice-result-detail');
        if (detailEl) detailEl.innerHTML = detail;
        const critsEl = overlay.querySelector('.dice-hidden-crits');
        if (critsEl) critsEl.style.display = '';
        const plate = overlay.querySelector('.dice-result-plate');
        if (plate) {
          plate.classList.remove('animate-pop-in');
          // Re-trigger the pop keyframe on the plate.
          void plate.offsetWidth;
          plate.classList.add('animate-pop-in');
        }
      }, settleDelay);
    }
    if (entry && entry.droppedIdx !== undefined && entry.detailHTMLFinal) {
      const greyDelay = settleDelay;
      greyTimer = setTimeout(() => {
        if (dismissed) return;
        const wraps = overlay.querySelectorAll('.dice-canvas-wrap');
        const wrap = wraps[entry.droppedIdx];
        if (wrap) {
          wrap.style.opacity = '0.45';
          wrap.style.filter = 'grayscale(80%)';
          const label = wrap.querySelector('.dice-sides-label');
          if (label) { label.style.textDecoration = 'line-through'; label.style.opacity = '0.7'; }
        }
        const detailEl = overlay.querySelector('.dice-result-detail');
        if (detailEl) detailEl.innerHTML = entry.detailHTMLFinal;
      }, greyDelay);
    }
    if (entry && entry.autoAdvanceMs) {
      autoTimer = setTimeout(() => {
        if (!dismissed) dismiss();
      }, settleDelay + Math.max(0, Number(entry.autoAdvanceMs) || 0));
    }
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      if (greyTimer) clearTimeout(greyTimer);
      if (autoTimer) clearTimeout(autoTimer);
      if (revealTimer) clearTimeout(revealTimer);
      overlay.classList.remove('is-active');
      overlay.innerHTML = '';
      overlay.style.pointerEvents = 'none';
      window.removeEventListener('keydown', onKey);
      if (typeof done === 'function') done();
    };
    const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dismiss(); } };
    overlay.addEventListener('click', dismiss, { once: true });
    overlay.querySelector('#dice-close-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      // Batch "Roll All": ✕ Close ends the whole sequence — flag the
      // dismissal so finishAbility() routes to onCloseAll (the caller
      // instantly rolls the remaining stats) instead of advancing the
      // animation chain to the next stat.
      if (entry && typeof entry.onCloseAll === 'function') entry._userClosedAll = true;
      dismiss();
    });
    overlay.querySelector('#ability-roll-again-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const fn = entry.onRollAgain;
      dismiss();
      if (typeof fn === 'function') fn();
    });
    overlay.querySelector('#ability-next-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const fn = entry.onNext;
      dismiss();
      if (typeof fn === 'function') fn();
    });
    overlay.querySelector('#dice-skip-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      // Skip the current animation entirely — move on to the next roll
      // (next ability score in the chain) instead of just dismissing.
      const fn = entry.onNext;
      dismiss();
      if (typeof fn === 'function') fn();
    });
    window.addEventListener('keydown', onKey);
    overlay._dismiss = dismiss;
  }

  // Ability-score roll: 4d6 drop-lowest for a single stat. Dice roll one
  // at a time (fast sequential); all show normally, then the lowest greys
  // out after the last die has settled and the detail line strikes it.
  // opts: { onRollAgain, onNext, nextLabel } for in-overlay chaining.
  // opts: { autoAdvanceMs, progressLabel, fastSequential, isBatchRoll }
  // for the "Roll All" batch — the overlay auto-advances after the dropped
  // die greys out so the caller can chain the next stat's animation.
  // opts: { onCloseAll } — invoked when ✕ Close ends a batch early: the
  // caller finishes the remaining stats instantly instead of animating them.
  animateAbilityRoll(dice, total, statLabel, onClose, opts = {}) {
    const droppedValue = Math.min(...dice);
    const droppedIdx = dice.indexOf(droppedValue);
    const specs = dice.map((v, i) => ({ sides: 6, finalValue: v }));
    const dicePlain = dice.join(', ');
    const diceStruck = dice.map((v, i) => i === droppedIdx ? `<s>${v}</s>` : `${v}`).join(', ');
    const mod = Math.floor((total - 10) / 2);
    const modStr = mod >= 0 ? `+${mod}` : `${mod}`;
    const entry = {
      label: `Ability Score — ${statLabel}`,
      total,
      modifier: 0,
      mode: 'normal',
      d20Rolls: [],
      chosenD20: null,
      diceRolls: dice.slice(),
      poolRolls: [{ die: 6, count: 4, rolls: dice.slice() }],
      isCrit: false,
      isCritFail: false,
      damageType: null,
      isAbilityRoll: true,
      isBatchRoll: !!opts.isBatchRoll,
      fastSequential: !!opts.fastSequential,
      autoAdvanceMs: opts.autoAdvanceMs || null,
      progressLabel: opts.progressLabel || '',
      onRollAgain: opts.onRollAgain || null,
      onNext: opts.onNext || null,
      nextLabel: opts.nextLabel || 'Next →',
      onCloseAll: opts.onCloseAll || null,
      droppedIdx,
      detailHTML: `4d6 [${dicePlain}] → <strong>${total} (${modStr})</strong>`,
      detailHTMLFinal: `4d6 [${diceStruck}] → <strong>${total} (${modStr})</strong> <span style="opacity:0.7">(dropped the ${droppedValue})</span>`
    };
    // Always play the ability animation — if one is mid-flight the old
    // overlay dismisses first so the new roll takes over cleanly instead
    // of being dropped by the rolling guard.
    const token = (this._abilityAnimToken = (this._abilityAnimToken || 0) + 1);
    const finishAbility = () => {
      if (token !== this._abilityAnimToken) return; // superseded by a newer ability roll
      this.rolling = false;
      // ✕ Close during a batch roll: stop the sequence here and hand
      // control to onCloseAll (which instantly rolls the remaining
      // stats) instead of advancing to the next animation.
      if (entry._userClosedAll && typeof entry.onCloseAll === 'function') {
        try { entry.onCloseAll(); } catch (e) { /* ignore */ }
        return;
      }
      // Do NOT push ability rolls to the combat history tray.
      if (typeof onClose === 'function') onClose();
    };
    if (this.rolling) {
      const overlayEl = document.getElementById('dice-3d-overlay') || this.ensureOverlay();
      if (overlayEl && typeof overlayEl._dismiss === 'function') { try { overlayEl._dismiss(); } catch (e) { /* ignore */ } }
    }
    this.rolling = true;
    this.play3DAnimation(specs, entry, finishAbility);
  }

  ensureOverlay() {
    let el = document.getElementById('dice-3d-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'dice-3d-overlay';
      document.body.appendChild(el);
    }
    el.className = 'dice-3d-overlay';
    return el;
  }

  // Removed: the tray history is the roll record. Retained as a no-op so
  // any external callers do not throw.
  showRollBanner(entry) {
    const banner = document.getElementById('dice-active-banner');
    if (banner) banner.remove();
  }

  renderHistory() {
    const listEl = document.getElementById('dice-history-list');
    const countEl = document.getElementById('dice-history-count');
    if (countEl) countEl.textContent = String(this.history.length);
    if (!listEl) return;

    if (this.history.length === 0) {
      listEl.innerHTML = `<p class="py-6 text-center text-saddle-700 text-sm italic">No dice rolled yet. Build a pool above or click any skill, attack, or die to roll!</p>`;
      return;
    }

    listEl.innerHTML = this.history.map(item => {
      let badge = '';
      if (item.isCrit) badge = `<span class="px-2 py-0.5 rounded text-xs bg-amber-500/20 text-amber-800 border border-amber-600/40 font-bold">CRIT 20</span>`;
      if (item.isCritFail) badge = `<span class="px-2 py-0.5 rounded text-xs bg-red-500/15 text-red-700 border border-red-600/40 font-bold">CRIT 1</span>`;

      let rollDetail = '';
      if (item.die === 20 && item.count === 1 && item.chosenD20 !== null && item.chosenD20 !== undefined) {
        rollDetail = item.mode !== 'normal' ? `${item.mode} [${item.d20Rolls.join(', ')}]` : `d20: [${item.chosenD20}]`;
      } else if (item.poolRolls && item.poolRolls.length) {
        rollDetail = item.poolRolls.map(g => `${g.count}d${g.die} [${g.rolls.join(', ')}]`).join(' + ');
      } else {
        rollDetail = `${item.count}d${item.die} [${item.diceRolls.join(', ')}]`;
      }

      return `
        <div class="p-2.5 rounded bg-stone-900/80 border border-stone-800 text-xs flex items-center justify-between gap-2">
          <div>
            <div class="flex items-center gap-2">
              <span class="font-bold text-saddle-900">${item.label}</span>
              ${badge}
            </div>
            <div class="text-saddle-700 text-[11px] mt-0.5">
              ${rollDetail}
              ${item.modifier ? `${item.modifier >= 0 ? '+' : ''}${item.modifier}` : ''}
              ${item.damageType ? item.damageType : ''}
            </div>
          </div>
          <div class="text-xl font-extrabold font-medieval text-red-700">
            ${item.total}
          </div>
        </div>
      `;
    }).join('');
  }

  updateControlsUI() {
    const normalBtn = document.getElementById('roll-mode-normal');
    const advBtn = document.getElementById('roll-mode-adv');
    const disBtn = document.getElementById('roll-mode-dis');

    const singleD20 = this.isSingleD20Pool();
    // Adv/Dis only make sense for a lone d20 — fall back to normal otherwise.
    if (!singleD20 && this.rollMode !== 'normal') this.rollMode = 'normal';
    if (normalBtn) normalBtn.className = `px-3 py-1 text-xs rounded font-bold transition border ${this.rollMode === 'normal' ? 'bg-amber-600 text-white border-amber-700 shadow' : 'bg-stone-800/60 text-saddle-700 hover:text-saddle-900 border-stone-800'}`;
    if (advBtn) {
      advBtn.className = `px-3 py-1 text-xs rounded font-bold transition border ${this.rollMode === 'advantage' ? 'bg-amber-600 text-white border-amber-700 shadow' : 'bg-stone-800/60 text-saddle-700 hover:text-saddle-900 border-stone-800'}`;
      advBtn.disabled = !singleD20;
      advBtn.title = singleD20 ? 'Advantage: Roll 2d20, keep higher' : 'Advantage only applies to a lone d20';
    }
    if (disBtn) {
      disBtn.className = `px-3 py-1 text-xs rounded font-bold transition border ${this.rollMode === 'disadvantage' ? 'bg-red-700 text-white border-red-800 shadow' : 'bg-stone-800/60 text-saddle-700 hover:text-saddle-900 border-stone-800'}`;
      disBtn.disabled = !singleD20;
      disBtn.title = singleD20 ? 'Disadvantage: Roll 2d20, keep lower' : 'Disadvantage only applies to a lone d20';
    }

    // Mixed-pool per-die counters.
    for (const die of VALID_DIE_TYPES) {
      const countEl = document.getElementById(`pool-count-${die}`);
      if (countEl) countEl.textContent = String(this.poolCounts[die] || 0);
    }
    document.querySelectorAll('.dice-pool-item').forEach(el => {
      const d = parseInt(el.getAttribute('data-die'), 10);
      el.classList.toggle('is-selected', (this.poolCounts[d] || 0) > 0);
    });

    // Modifier: input value mirrors state unless the user is typing.
    const modEl = document.getElementById('dice-modifier-value');
    if (modEl && document.activeElement !== modEl) {
      modEl.value = String(this.selectedModifier);
    }

    // Preview + big roll button.
    const pool = this.getPool();
    const preview = pool.length === 0
      ? '—'
      : `${poolLabel(pool)}${this.selectedModifier ? ` ${this.selectedModifier >= 0 ? '+' : ''}${this.selectedModifier}` : ''}`;
    const previewEl = document.getElementById('dice-preview');
    if (previewEl) previewEl.textContent = preview;

    const rollBtn = document.getElementById('dice-big-roll-btn');
    if (rollBtn) {
      const empty = pool.length === 0;
      rollBtn.innerHTML = `<i data-lucide="dices" class="w-5 h-5"></i><span>${empty ? 'Add dice to pool' : `Roll ${preview}`}</span>`;
      rollBtn.disabled = empty;
      rollBtn.style.opacity = empty ? '0.55' : '';
      if (window.lucide) window.lucide.createIcons();
    }
  }

  initUI() {
    const container = document.getElementById(this.containerId);
    if (!container) return;

    const poolItemsHTML = VALID_DIE_TYPES.map(die => `
      <button type="button" class="dice-pool-item" data-die="${die}" aria-label="Add one d${die} to pool" title="Click to add one d${die} · Right-click or Shift-click to remove one">
        <span class="dice-pool-label">d${die}</span>
        <span class="dice-pool-count" id="pool-count-${die}">0</span>
      </button>
    `).join('');

    container.innerHTML = `
      <!-- Floating Dice Button & Tray Drawer -->
      <div class="fixed bottom-5 right-6 z-40 flex flex-col items-end" style="max-width:calc(100vw - 24px);">
        <div id="dice-drawer" class="hidden mb-3 w-80 max-w-[calc(100vw-24px)] rounded-xl p-4 shadow-2xl" style="background:rgba(255,252,240,0.97);border:2px solid rgba(92,58,33,0.35);">
          <div class="flex items-center justify-between pb-3" style="border-bottom:1.5px solid rgba(92,58,33,0.22);">
            <h4 class="font-medieval text-saddle-900 font-bold flex items-center gap-1.5 text-base">
              <i data-lucide="dices" class="w-4 h-4 text-red-700"></i> Dice Tray
            </h4>
            <div class="flex items-center gap-1">
              <button id="roll-mode-normal" title="Normal Roll">Normal</button>
              <button id="roll-mode-adv" title="Advantage: Roll 2d20, keep higher">Adv</button>
              <button id="roll-mode-dis" title="Disadvantage: Roll 2d20, keep lower">Dis</button>
            </div>
          </div>

          <!-- Mixed pool + modifier (multi-dice) -->
          <div class="py-3" style="border-bottom:1.5px solid rgba(92,58,33,0.22);">
            <div class="text-[11px] uppercase tracking-wider text-saddle-700 font-bold mb-2">Mixed pool — click a die to add it</div>
            <div class="text-[11px] text-saddle-700/80 mb-2">Click each die for how many you want · Right-click / Shift-click to remove one</div>
            <div class="grid grid-cols-4 gap-2" role="group" aria-label="Dice pool by type">
              ${poolItemsHTML}
              <button id="clear-pool-btn" type="button" class="dice-pool-item dice-clear-item" aria-label="Clear all dice from the pool" title="Clear all dice from the pool">
                <span class="dice-pool-label">Clear dice</span>
                <span class="dice-pool-count">×</span>
              </button>
            </div>
            <div class="flex items-center gap-2 mt-2.5">
              <span class="text-[11px] uppercase tracking-wider text-saddle-700 font-bold">Modifier</span>
              <button id="dice-mod-minus" class="dice-btn" style="width:32px;padding:0.35rem 0;" aria-label="Decrease modifier">−</button>
              <input id="dice-modifier-value" type="number" min="-99" max="99" step="1" value="0" inputmode="numeric"
                class="font-medieval font-black text-saddle-900 text-sm w-[4rem] text-center rounded-lg border px-2 py-1"
                aria-label="Modifier (type a number or use the arrows)">
              <button id="dice-mod-plus" class="dice-btn" style="width:32px;padding:0.35rem 0;" aria-label="Increase modifier">+</button>
              <span class="text-[11px] text-saddle-700 ml-auto" id="dice-preview">—</span>
            </div>
          </div>

          <button id="dice-big-roll-btn" disabled class="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 text-white font-bold text-sm shadow-lg transition transform hover:scale-[1.02] active:scale-95">
            <i data-lucide="dices" class="w-5 h-5"></i><span>Add dice to pool</span>
          </button>

          <!-- History Feed (the roll record — no separate popup) -->
          <details id="dice-history-details" class="mt-3">
            <summary class="p-2.5 cursor-pointer list-none flex items-center justify-between gap-2 rounded-lg bg-white/40 hover:bg-white/60 transition" style="border:1.5px solid rgba(92,58,33,0.25);">
              <span class="text-[11px] uppercase tracking-wider text-saddle-700 font-bold flex items-center gap-2">Recent Rolls <span id="dice-history-count" class="px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[10px] leading-none font-bold">0</span></span>
              <span class="text-[11px] text-saddle-700/80 font-semibold shrink-0">Show ▼</span>
            </summary>
            <div class="mt-2">
              <div class="flex justify-end mb-1">
                <button id="clear-dice-history" class="text-[11px] font-bold text-saddle-700 hover:text-red-700 underline underline-offset-2" title="Clear History">Clear</button>
              </div>
              <div id="dice-history-list" class="space-y-1.5 max-h-56 overflow-y-auto pr-1"></div>
            </div>
          </details>
        </div>

        <button id="toggle-dice-drawer-btn" class="flex items-center gap-2 px-4 py-2.5 rounded-full bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm shadow-xl transition transform hover:scale-105 active:scale-95" style="border:2px solid rgba(92,58,33,0.4);">
          <i data-lucide="dices" class="w-5 h-5"></i>
          <span>Dice Tray</span>
        </button>
      </div>
    `;

    // Bind event handlers
    document.getElementById('toggle-dice-drawer-btn')?.addEventListener('click', () => {
      const drawer = document.getElementById('dice-drawer');
      if (drawer) {
        drawer.classList.toggle('hidden');
        this.isOpen = !drawer.classList.contains('hidden');
      }
    });

    document.getElementById('roll-mode-normal')?.addEventListener('click', () => this.setRollMode('normal'));
    document.getElementById('roll-mode-adv')?.addEventListener('click', () => this.setRollMode('advantage'));
    document.getElementById('roll-mode-dis')?.addEventListener('click', () => this.setRollMode('disadvantage'));

    // Click a die tile to add one. Right-click / Shift-click removes one.
    // (Touch: long-press a tile to remove one.)
    document.querySelectorAll('.dice-pool-item').forEach(el => {
      const die = parseInt(el.getAttribute('data-die'), 10);
      if (!VALID_DIE_TYPES.includes(die)) return;
      let longPressed = false;
      let pressTimer = null;
      const addOne = () => {
        if (this.totalPoolDice() >= MAX_TOTAL_DICE) return;
        this.poolCounts[die] = Math.min(MAX_PER_DIE, (this.poolCounts[die] || 0) + 1);
        // Keep legacy single-die fields roughly in sync for any external reads.
        this.selectedDie = die;
        this.selectedCount = this.poolCounts[die];
        this.updateControlsUI();
      };
      const removeOne = () => {
        this.poolCounts[die] = Math.max(0, (this.poolCounts[die] || 0) - 1);
        this.updateControlsUI();
      };
      el.addEventListener('click', (e) => {
        if (longPressed) { longPressed = false; return; }
        if (e.shiftKey) { removeOne(); return; }
        addOne();
      });
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        removeOne();
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          removeOne();
        }
      });
      el.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch') return;
        longPressed = false;
        pressTimer = setTimeout(() => {
          longPressed = true;
          removeOne();
        }, 550);
      });
      const cancelPress = () => {
        if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
      };
      el.addEventListener('pointerup', cancelPress);
      el.addEventListener('pointerleave', cancelPress);
      el.addEventListener('pointercancel', cancelPress);
    });
    document.getElementById('clear-pool-btn')?.addEventListener('click', () => {
      for (const die of VALID_DIE_TYPES) this.poolCounts[die] = 0;
      this.updateControlsUI();
    });

    const modInput = document.getElementById('dice-modifier-value');
    const applyModFromInput = () => {
      if (!modInput) return;
      const raw = modInput.value;
      const n = Number(raw);
      const val = (raw.trim() === '' || !Number.isFinite(n)) ? 0 : clamp(Math.trunc(n), MOD_MIN, MOD_MAX);
      this.selectedModifier = val;
      this.updateControlsUI();
    };
    modInput?.addEventListener('input', applyModFromInput);
    modInput?.addEventListener('change', () => {
      applyModFromInput();
      if (modInput) modInput.value = String(this.selectedModifier);
    });
    modInput?.addEventListener('blur', () => {
      if (modInput) modInput.value = String(this.selectedModifier);
    });

    document.getElementById('dice-mod-plus')?.addEventListener('click', () => {
      this.selectedModifier = clamp(this.selectedModifier + 1, MOD_MIN, MOD_MAX);
      this.updateControlsUI();
    });
    document.getElementById('dice-mod-minus')?.addEventListener('click', () => {
      this.selectedModifier = clamp(this.selectedModifier - 1, MOD_MIN, MOD_MAX);
      this.updateControlsUI();
    });

    document.getElementById('dice-big-roll-btn')?.addEventListener('click', () => {
      const pool = this.getPool();
      if (pool.length === 0) return;
      const mode = this.isSingleD20Pool(pool) ? this.rollMode : 'normal';
      this.roll({
        pool,
        modifier: this.selectedModifier,
        mode,
        label: `${poolLabel(pool)} Roll`
      });
    });

    document.getElementById('clear-dice-history')?.addEventListener('click', () => {
      this.history = [];
      this.renderHistory();
    });

    this.updateControlsUI();
    this.refreshPreview();
    this.renderHistory();
    if (window.lucide) window.lucide.createIcons();
  }

  refreshPreview() {
    const pool = this.getPool();
    const el = document.getElementById('dice-preview');
    if (el) el.textContent = pool.length === 0
      ? '—'
      : `${poolLabel(pool)}${this.selectedModifier ? (this.selectedModifier >= 0 ? `+${this.selectedModifier}` : this.selectedModifier) : ''}`;
  }
}

