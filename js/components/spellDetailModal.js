import { SPELLS, spellBadgeClass } from '../data/spells.js';

function spellLevelLabel(spell) {
  if (spell.level === 0) return 'Cantrip';
  const level = Number(spell.level);
  const suffix = (level % 10 === 1 && level !== 11) ? 'st'
    : (level % 10 === 2 && level !== 12) ? 'nd'
      : (level % 10 === 3 && level !== 13) ? 'rd' : 'th';
  return `Level ${level}${suffix} Spell`;
}

function spellSchoolLabel(spell) {
  return spell.school || 'Unknown';
}

export function openSpellDetailModal(spellId) {
  const spell = SPELLS[spellId];
  if (!spell) return;

  const container = document.getElementById('spell-detail-modal-container');
  if (!container) return;

  container.innerHTML = `
    <div id="spell-detail-backdrop" class="fixed inset-0 z-[70] backdrop-blur-sm flex items-center justify-center p-4 hidden" style="background:rgba(43,26,12,0.65)">
      <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <!-- Modal Header -->
        <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <i data-lucide="book-open" class="w-6 h-6 on-parchment-crimson"></i>
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">${spell.name}</h3>
              <p class="text-xs on-parchment-muted">${spellLevelLabel(spell)} · ${spellSchoolLabel(spell)}</p>
            </div>
          </div>
          <button id="spell-detail-close-btn" class="p-1.5 rounded-lg on-parchment transition" title="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>

        <!-- Modal Body -->
        <div class="p-6 overflow-y-auto flex-1 space-y-4">
          <div class="grid grid-cols-2 gap-2.5">
            <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
              <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Casting Time</div>
              <div class="text-sm font-bold text-stone-100 mt-0.5">${spell.castingTime}</div>
            </div>
            <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
              <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Range</div>
              <div class="text-sm font-bold text-stone-100 mt-0.5">${spell.range}</div>
            </div>
            <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
              <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Components</div>
              <div class="text-sm font-bold text-stone-100 mt-0.5">${spell.components}</div>
            </div>
            <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
              <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Duration</div>
              <div class="text-sm font-bold text-stone-100 mt-0.5">${spell.duration}</div>
            </div>
            <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
              <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Classes</div>
              <div class="text-sm font-bold text-stone-100 mt-0.5">${(spell.classes || []).map(c => c.charAt(0).toUpperCase() + c.slice(1)).join(', ')}</div>
            </div>
            <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
              <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Damage / Healing</div>
              <div class="text-sm font-bold text-stone-100 mt-0.5">${spell.damage || 'None'}</div>
            </div>
            <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
              <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Attack / Save</div>
              <div class="text-sm font-bold text-stone-100 mt-0.5">${spell.attackOrSave || 'None'}</div>
            </div>
            <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
              <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Role</div>
              <div class="mt-0.5"><span class="inline-block px-2 py-0.5 rounded text-sm font-bold ${spellBadgeClass(spell)}">${spell.roleBadge || spell.role || 'Utility'}</span></div>
            </div>
          </div>

          <!-- Book Explanation -->
          <div>
            <h4 class="font-bold text-amber-400 text-sm mb-2 flex items-center gap-1.5">
              <i data-lucide="scroll-text" class="w-4 h-4"></i> Spell Explanation
            </h4>
            <p class="text-sm text-stone-300 leading-relaxed">${spell.description}</p>
          </div>

          ${spell.beginnerAdvice ? `
            <div class="p-3.5 rounded-xl bg-amber-950/20 border border-amber-800/40">
              <div class="text-[10px] uppercase tracking-wider text-amber-300 font-bold mb-1">Beginner Advice</div>
              <p class="text-xs text-amber-200/90 leading-relaxed">${spell.beginnerAdvice}</p>
            </div>
          ` : ''}
        </div>

        <!-- Footer -->
        <div class="px-6 py-3.5 bg-stone-950 border-t border-stone-800 flex justify-end">
          <button id="spell-detail-close-footer-btn" class="px-5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-sm font-semibold transition">
            Close
          </button>
        </div>
      </div>
    </div>
  `;

  const backdrop = document.getElementById('spell-detail-backdrop');
  const close = () => backdrop?.classList.add('hidden');

  document.getElementById('spell-detail-close-btn')?.addEventListener('click', close);
  document.getElementById('spell-detail-close-footer-btn')?.addEventListener('click', close);
  backdrop?.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  backdrop?.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

export function closeSpellDetailModal() {
  document.getElementById('spell-detail-backdrop')?.classList.add('hidden');
}
