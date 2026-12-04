import { RULES_HELP } from '../data/rulesHelp.js';

export function renderRulesModal() {
  const modalContainer = document.getElementById('rules-modal-container');
  if (!modalContainer) return;

  modalContainer.innerHTML = `
    <div id="rules-modal-backdrop" class="fixed inset-0 z-50 backdrop-blur-sm flex items-center justify-center p-4 hidden" style="background:rgba(43,26,12,0.65)">
      <div class="leather-panel rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        
        <!-- Modal Header -->
        <div class="leather-header px-6 py-4 flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <i data-lucide="book-open" class="w-6 h-6 on-parchment-crimson"></i>
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">New Player Rules & Combat Cheat Sheet</h3>
              <p class="text-xs on-parchment-muted">Quick answers for your first D&D 5e game sessions</p>
            </div>
          </div>
          <button id="close-rules-modal-btn" class="p-1.5 rounded-lg on-parchment transition">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>

        <!-- Tabs -->
        <div class="flex border-b border-stone-800 bg-stone-950 px-6 pt-2 gap-2 text-sm">
          <button class="rules-tab-btn active px-4 py-2 border-b-2 border-crimson-600 font-semibold on-parchment-crimson" data-tab="tab-turn">Combat Turn</button>
          <button class="rules-tab-btn px-4 py-2 border-b-2 border-transparent text-stone-400 hover:text-stone-200" data-tab="tab-actions">Actions</button>
          <button class="rules-tab-btn px-4 py-2 border-b-2 border-transparent text-stone-400 hover:text-stone-200" data-tab="tab-conditions">Conditions</button>
          <button class="rules-tab-btn px-4 py-2 border-b-2 border-transparent text-stone-400 hover:text-stone-200" data-tab="tab-basics">Core Rules</button>
          <button class="rules-tab-btn px-4 py-2 border-b-2 border-transparent text-stone-400 hover:text-stone-200" data-tab="tab-faq">FAQ</button>
        </div>

        <!-- Content Area -->
        <div class="p-6 overflow-y-auto space-y-4 text-stone-300 text-sm flex-1">
          
          <!-- Tab 1: Combat Turn -->
          <div id="tab-turn" class="rules-tab-pane space-y-4">
            <div class="p-3.5 rounded-xl bg-amber-950/20 border border-amber-800/40 text-amber-200 text-xs">
              <strong>Remember:</strong> Combat is turn-based! Each round represents 6 seconds in the game world. On your initiative turn, you can move and take one main action, plus a bonus action if you have one available.
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${RULES_HELP.combatTurn.sections.map(s => `
                <div class="p-4 rounded-xl bg-stone-950 border border-stone-800 flex flex-col gap-1.5">
                  <div class="font-bold text-amber-400 text-base">${s.name}</div>
                  <p class="text-stone-300 text-xs leading-relaxed">${s.description}</p>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Tab 2: Actions -->
          <div id="tab-actions" class="rules-tab-pane hidden space-y-3">
            <p class="text-xs text-stone-400">On your turn, you can choose <strong>ONE</strong> of the following standard actions:</p>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${RULES_HELP.actions.map(a => `
                <div class="p-3.5 rounded-xl bg-stone-950 border border-stone-800">
                  <h4 class="font-bold text-amber-300 text-sm mb-1">${a.name}</h4>
                  <p class="text-xs text-stone-400 leading-relaxed">${a.description}</p>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Tab 3: Conditions -->
          <div id="tab-conditions" class="rules-tab-pane hidden space-y-3">
            <p class="text-xs text-stone-400">Temporary effects that alter a character's capabilities in combat:</p>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              ${RULES_HELP.conditions.map(c => `
                <div class="p-3 rounded-xl bg-stone-950 border border-stone-800">
                  <span class="font-bold text-amber-400 text-sm">${c.name}:</span>
                  <span class="text-xs text-stone-300 ml-1.5">${c.effect}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Tab 4: Core Rules -->
          <div id="tab-basics" class="rules-tab-pane hidden space-y-3">
            <div class="space-y-3">
              ${RULES_HELP.basics.map(b => `
                <div class="p-4 rounded-xl bg-stone-950 border border-stone-800">
                  <h4 class="font-bold text-amber-300 text-sm mb-1.5">${b.name}</h4>
                  <p class="text-sm text-stone-200 leading-relaxed">${b.description}</p>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Tab 5: FAQ -->
          <div id="tab-faq" class="rules-tab-pane hidden space-y-2.5">
            <p class="text-sm text-stone-300">New-player questions, answered. Tap a question to expand it.</p>
            ${(RULES_HELP.faq || []).map(item => `
              <details class="rounded-xl bg-stone-950 border border-stone-800 overflow-hidden">
                <summary class="p-3.5 cursor-pointer list-none text-sm font-bold text-amber-300 flex items-center justify-between gap-3">
                  <span>${item.question}</span>
                  <span class="text-[11px] font-semibold text-stone-400 shrink-0">Show ▼</span>
                </summary>
                <p class="px-3.5 pb-3.5 pt-1 text-sm leading-relaxed text-stone-200">${item.answer}</p>
              </details>
            `).join('')}
          </div>

        </div>

        <!-- Footer -->
        <div class="px-6 py-3.5 bg-stone-950 border-t border-stone-800 flex justify-end">
          <button id="close-rules-modal-footer-btn" class="px-5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-sm font-semibold transition">
            Close Cheat Sheet
          </button>
        </div>

      </div>
    </div>
  `;

  // Bind close buttons
  const backdrop = document.getElementById('rules-modal-backdrop');
  const close = () => backdrop.classList.add('hidden');
  document.getElementById('close-rules-modal-btn')?.addEventListener('click', close);
  document.getElementById('close-rules-modal-footer-btn')?.addEventListener('click', close);
  backdrop?.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  // Tab switching
  const tabs = document.querySelectorAll('.rules-tab-btn');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => {
        t.classList.remove('active', 'border-amber-500', 'text-amber-400');
        t.classList.add('border-transparent', 'text-stone-400');
      });
      tab.classList.add('active', 'border-amber-500', 'text-amber-400');
      tab.classList.remove('border-transparent', 'text-stone-400');

      const targetTabId = tab.getAttribute('data-tab');
      document.querySelectorAll('.rules-tab-pane').forEach(p => p.classList.add('hidden'));
      document.getElementById(targetTabId)?.classList.remove('hidden');
    });
  });

  if (window.lucide) window.lucide.createIcons();
}

export function openRulesModal(tabName = 'tab-turn') {
  const backdrop = document.getElementById('rules-modal-backdrop');
  if (!backdrop) return;
  backdrop.classList.remove('hidden');

  // Trigger tab if requested
  const tabBtn = document.querySelector(`.rules-tab-btn[data-tab="${tabName}"]`);
  if (tabBtn) tabBtn.click();
}
