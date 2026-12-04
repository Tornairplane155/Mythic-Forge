// Background Detail Modal — a full description popup for a D&D 5e
// background: feature, proficiencies, languages, starting equipment,
// and the personality suggestions (traits / ideals / bonds / flaws).
// Opened from the Quick Create info card and the character sheet's
// Features tab. Self-mounting, so no container is needed in index.html.
import { BACKGROUNDS } from '../data/backgrounds.js';

export function openBackgroundDetailModal(backgroundId) {
  const bg = BACKGROUNDS[backgroundId];
  if (!bg) return;

  let host = document.getElementById('background-detail-modal-root');
  if (!host) {
    host = document.createElement('div');
    host.id = 'background-detail-modal-root';
    document.body.appendChild(host);
  }
  host.innerHTML = '';

  const backdrop = document.createElement('div');
  backdrop.className = 'fixed inset-0 z-[70] backdrop-blur-md flex items-center justify-center p-4';
  backdrop.style.background = 'rgba(43,26,12,0.65)';

  const personalityBoxes = [
    { title: 'Suggested Traits', items: bg.suggestedTraits },
    { title: 'Suggested Ideals', items: bg.suggestedIdeals },
    { title: 'Suggested Bonds', items: bg.suggestedBonds },
    { title: 'Suggested Flaws', items: bg.suggestedFlaws }
  ].filter(p => p.items && p.items.length > 0);

  backdrop.innerHTML = `
    <div class="leather-panel rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">

      <!-- Header -->
      <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <i data-lucide="scroll-text" class="w-6 h-6 on-parchment-crimson"></i>
          <div>
            <h3 class="text-xl font-bold font-medieval on-parchment-crimson">${bg.name} — Full Description</h3>
            <p class="text-xs on-parchment-muted">${bg.tagline || 'Who you were before you took up the sword.'}</p>
          </div>
        </div>
        <button type="button" id="bg-detail-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>

      <!-- Body -->
      <div class="p-6 overflow-y-auto flex-1 space-y-5 text-stone-300 text-sm">

        ${bg.feature ? `
          <div class="p-3.5 rounded-xl bg-stone-900 border border-amber-700/40">
            <div class="text-xs uppercase tracking-wider text-amber-800 font-bold mb-1">${bg.feature.name}</div>
            <p class="text-xs text-stone-200 leading-relaxed">${bg.feature.description}</p>
          </div>
        ` : ''}

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
            <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Skill Proficiencies</div>
            <div class="text-sm font-bold text-stone-100 mt-0.5">${(bg.skillProficiencies || []).join(', ') || '—'}</div>
          </div>
          <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
            <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Languages</div>
            <div class="text-sm font-bold text-stone-100 mt-0.5">${bg.languagesCount > 0 ? bg.languagesCount + ' of your choice' : 'None extra'}</div>
          </div>
          <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
            <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Tool Proficiencies</div>
            <div class="text-sm font-bold text-stone-100 mt-0.5">${(bg.toolProficiencies || []).join(', ') || 'None'}</div>
          </div>
        </div>

        ${(bg.startingEquipment || []).length ? `
          <div class="p-3.5 rounded-xl bg-stone-900 border border-stone-800">
            <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold mb-2">Starting Equipment</div>
            <div class="flex flex-wrap gap-1.5">
              ${bg.startingEquipment.map(item => `
                <span class="px-2.5 py-1 rounded-lg bg-stone-900 border border-stone-800 text-stone-300 text-xs">${item}</span>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${personalityBoxes.length ? `
          <div class="space-y-2.5">
            <div class="text-[10px] uppercase tracking-wider text-stone-500 font-bold">Personality Suggestions — great starting points for roleplaying</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${personalityBoxes.map(p => `
                <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
                  <div class="text-xs font-bold text-amber-800 mb-1.5">${p.title}</div>
                  <ul class="space-y-1.5">
                    ${p.items.map(item => `
                      <li class="text-xs text-stone-300 leading-relaxed flex gap-1.5">
                        <span class="text-amber-800 shrink-0 font-bold">•</span>
                        <span>${item}</span>
                      </li>
                    `).join('')}
                  </ul>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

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
  backdrop.querySelector('#bg-detail-close-btn')?.addEventListener('click', close);
  window.addEventListener('keydown', onKey);
}
