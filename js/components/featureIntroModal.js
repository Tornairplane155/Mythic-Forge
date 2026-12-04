// First-Creation Feature Intro — quick popups shown the moment a new
// character is created, explaining what they start with. Racial traits
// pop up FIRST; dismissing that shows the class-features popup (plus
// any subclass / Pact Boon features already unlocked). Every creation
// path (Wizard Creator, Quick Create, adopting a random starter hero)
// funnels through here via app.js.
import { RACES } from '../data/races.js';
import { CLASSES } from '../data/classes.js';
import { SUBCLASSES, PACT_BOONS } from '../data/subclasses.js';

// Collect everything worth explaining for a freshly created hero:
// racial traits (base + subrace), class features up to their level,
// subclass features if the archetype is already chosen, and a Warlock
// Pact Boon when it is unlocked by the starting level.
function collectCreationFeatures(char) {
  const race = RACES[char.raceId];
  const charClass = CLASSES[char.classId];
  if (!race || !charClass) return null;

  const subrace = race.subraces ? race.subraces.find(s => s.id === char.subraceId) : null;
  const racialTraits = [...(race.traits || []), ...((subrace && subrace.traits) || [])].map(t => ({
    name: t.name,
    description: t.description,
    badge: subrace ? `${subrace.name} Racial` : 'Racial'
  }));

  const classFeatures = [];
  const level = Math.max(1, parseInt(char.level, 10) || 1);
  for (let lvl = 1; lvl <= level; lvl++) {
    const feats = (charClass.featuresByLevel && charClass.featuresByLevel[lvl]) || [];
    feats.forEach(f => classFeatures.push({ name: f.name, description: f.description, badge: `Lv ${lvl}` }));
  }

  const subFeatures = [];
  const sub = char.subclassId && SUBCLASSES[char.classId]
    ? SUBCLASSES[char.classId].find(s => s.id === char.subclassId)
    : null;
  if (sub) {
    for (let lvl = 1; lvl <= level; lvl++) {
      if (sub['featuresLevel' + lvl]) sub['featuresLevel' + lvl].forEach(f => subFeatures.push({ name: f.name, description: f.description, badge: `Lv ${lvl} ${sub.name}` }));
      if (sub.featuresByLevel && sub.featuresByLevel[lvl]) sub.featuresByLevel[lvl].forEach(f => subFeatures.push({ name: f.name, description: f.description, badge: `Lv ${lvl} ${sub.name}` }));
    }
  }

  const pactFeatures = [];
  if (char.classId === 'warlock' && char.pactBoon && level >= 3) {
    const pact = PACT_BOONS.find(p => p.id === char.pactBoon);
    if (pact && Array.isArray(pact.featuresLevel3)) {
      pact.featuresLevel3.forEach(f => pactFeatures.push({ name: f.name, description: f.description, badge: 'Lv 3 Pact Boon' }));
    }
  }

  return { race, subrace, charClass, subclass: sub || null, racialTraits, classFeatures, subFeatures, pactFeatures, level };
}

function featureCard(f) {
  return `
    <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
      <div class="flex items-center justify-between gap-2 mb-1 flex-wrap">
        <span class="font-bold text-amber-300 text-sm">${f.name}</span>
        <span class="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded bg-stone-800 text-stone-400">${f.badge || ''}</span>
      </div>
      <p class="text-xs text-stone-300 leading-relaxed">${f.description}</p>
    </div>
  `;
}

function sectionHtml(title, icon, features) {
  if (!features || features.length === 0) return '';
  return `
    <div class="space-y-2">
      <div class="flex items-center gap-2">
        <i data-lucide="${icon}" class="w-4 h-4 text-amber-400"></i>
        <h4 class="text-sm font-bold uppercase tracking-wider text-amber-400">${title}</h4>
        <span class="text-[11px] text-stone-500 font-normal normal-case tracking-normal">(${features.length})</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        ${features.map(featureCard).join('')}
      </div>
    </div>
  `;
}

// Render ONE intro popup. Calls onDone exactly once when it is
// dismissed (Got it button, ✕, backdrop click, or Escape).
function openIntroStep({ headerIcon, title, subtitle, introText, sectionsHtml, tipHtml, footerNote, buttonIcon, buttonLabel, stepLabel }, onDone) {
  // Self-mounting host (same pattern as app.ask / the dice overlay) so
  // no extra container is needed in index.html.
  let host = document.getElementById('feature-intro-modal-root');
  if (!host) {
    host = document.createElement('div');
    host.id = 'feature-intro-modal-root';
    document.body.appendChild(host);
  }
  host.innerHTML = '';

  const backdrop = document.createElement('div');
  backdrop.id = 'feature-intro-backdrop';
  backdrop.className = 'fixed inset-0 z-50 backdrop-blur-md flex items-center justify-center p-4';
  backdrop.style.background = 'rgba(43,26,12,0.65)';

  backdrop.innerHTML = `
    <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">

      <!-- Header -->
      <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <i data-lucide="${headerIcon}" class="w-6 h-6 on-parchment-crimson"></i>
          <div>
            <h3 class="text-xl font-bold font-medieval on-parchment-crimson">${title}</h3>
            <p class="text-xs on-parchment-muted">${subtitle}</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          ${stepLabel ? `<span class="text-[10px] uppercase tracking-widest font-bold px-2 py-1 rounded-full bg-black/15 on-parchment-muted">${stepLabel}</span>` : ''}
          <button type="button" id="feature-intro-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
      </div>

      <!-- Body -->
      <div class="p-6 overflow-y-auto flex-1 space-y-5 text-stone-300 text-sm">
        <p class="text-xs text-stone-400 leading-relaxed">${introText}</p>
        ${sectionsHtml}
        ${tipHtml || ''}
      </div>

      <!-- Footer -->
      <div class="px-6 py-4 bg-stone-950 border-t border-stone-800 flex items-center justify-between gap-3">
        <span class="text-[11px] text-stone-500 hidden sm:block">${footerNote}</span>
        <button type="button" id="feature-intro-got-it-btn" class="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-stone-950 text-sm font-bold shadow-lg transition flex items-center gap-1.5">
          <i data-lucide="${buttonIcon}" class="w-4 h-4"></i> ${buttonLabel}
        </button>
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
    if (typeof onDone === 'function') {
      try { onDone(); } catch (e) { /* ignore */ }
    }
  };
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };

  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  backdrop.querySelector('#feature-intro-close-btn')?.addEventListener('click', close);
  backdrop.querySelector('#feature-intro-got-it-btn')?.addEventListener('click', close);
  window.addEventListener('keydown', onKey);
}

/**
 * Open the "your hero starts with these features" walkthrough for a
 * freshly created character. Racial traits pop up first; once that
 * popup is dismissed, the class-features popup (+ subclass / Pact Boon)
 * follows. Returns true when at least one popup was shown (onClose
 * then fires exactly once after the LAST popup is dismissed), or false
 * when there was nothing to explain (onClose is NOT called in that
 * case, so the caller can proceed immediately).
 */
export function openFeatureIntroModal(character, onClose) {
  const char = character;
  if (!char) return false;
  const data = collectCreationFeatures(char);
  if (!data) return false;

  const hasRaceStep = data.racialTraits.length > 0;
  const hasClassStep = (data.classFeatures.length + data.subFeatures.length + data.pactFeatures.length) > 0;
  if (!hasRaceStep && !hasClassStep) return false;

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (typeof onClose === 'function') {
      try { onClose(); } catch (e) { /* ignore */ }
    }
  };

  const raceLabel = `${data.subrace ? data.subrace.name + ' ' : ''}${data.race.name}`;
  const classLabel = data.charClass.name;
  const stepCount = (hasRaceStep ? 1 : 0) + (hasClassStep ? 1 : 0);
  const stepLabel = (n) => stepCount > 1 ? `Step ${n} of ${stepCount}` : '';

  // --- STEP 2: Class Features (+ subclass / Pact Boon) ---
  const showClassStep = () => {
    const total = data.classFeatures.length + data.subFeatures.length + data.pactFeatures.length;
    if (total === 0) { finish(); return; }
    const sections = [
      sectionHtml(`${classLabel} Class Features`, 'flame', data.classFeatures),
      data.subFeatures.length ? sectionHtml(`${(data.subclass && data.subclass.name) || 'Subclass'} Features`, 'award', data.subFeatures) : '',
      data.pactFeatures.length ? sectionHtml('Pact Boon Features', 'moon', data.pactFeatures) : ''
    ].join('');
    openIntroStep({
      headerIcon: 'flame',
      title: `${classLabel} Class Features`,
      subtitle: `${raceLabel} ${classLabel} · Level ${data.level} — what your class training grants`,
      introText: `Your <strong class="text-stone-200">${classLabel}</strong> training grants <strong>${total}</strong> class feature${total === 1 ? '' : 's'} — the special abilities you use in play:`,
      sectionsHtml: sections,
      footerNote: 'Class features grow every level — new ones unlock as you advance!',
      tipHtml: `
        <div class="p-3 rounded-xl bg-amber-950/20 border border-amber-800/40 text-amber-200 text-xs">
          <i data-lucide="info" class="w-3.5 h-3.5 inline"></i>
          <strong>Tip:</strong> all of these live on your character sheet's <strong>Features tab</strong> anytime you need a refresher — and the
          <strong>?</strong> button opens the full rules cheat sheet.
        </div>`,
      buttonIcon: 'swords',
      buttonLabel: 'Got it — Onward!',
      stepLabel: stepLabel(2)
    }, finish);
  };

  // --- STEP 1: Racial Traits (shown first) ---
  const showRaceStep = () => {
    const n = data.racialTraits.length;
    openIntroStep({
      headerIcon: 'party-popper',
      title: `${char.name || 'Your Hero'} Is Ready!`,
      subtitle: `${raceLabel} · Level ${data.level} — born with ${n} racial trait${n === 1 ? '' : 's'}`,
      introText: `Your <strong class="text-stone-200">${raceLabel}</strong> heritage grants innate racial traits — here's what yours were born with:`,
      sectionsHtml: sectionHtml(`${raceLabel} Racial Traits`, 'sparkle', data.racialTraits),
      footerNote: 'Racial traits are yours forever — they never change with level!',
      tipHtml: '',
      buttonIcon: hasClassStep ? 'arrow-right' : 'swords',
      buttonLabel: hasClassStep ? 'Next: Class Features →' : 'Got it — Onward!',
      stepLabel: stepLabel(1)
    }, hasClassStep ? showClassStep : finish);
  };

  if (hasRaceStep) showRaceStep();
  else showClassStep();

  return true;
}
