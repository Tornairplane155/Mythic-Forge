// User profile modal — create a username, pick an avatar icon and
// color (the round badge in the site header), and manage cloud save:
// sign in with Google, back your roster up, and restore it on any
// device. Local-first: everything works offline; cloud is a bonus.
import { getProfile, saveProfile, clearProfile, renderUserBadge, AVATAR_ICONS, AVATAR_COLORS } from '../services/profileService.js';
import { isCloudConfigured, getCloudUser, signInWithGoogle, signOutCloud, saveRosterToCloud, loadRosterFromCloud } from '../services/cloudService.js';
import { getSavedCharacters, saveCharacter } from '../services/storageService.js';

let cloudUser = null;

function cloudSectionHtml() {
  if (!isCloudConfigured()) {
    return `
      <div class="p-3 rounded-xl bg-stone-950 border border-stone-800 space-y-2">
        <div class="flex items-center gap-2">
          <i data-lucide="cloud-off" class="w-4 h-4 text-stone-400"></i>
          <h4 class="font-bold text-sm text-stone-200">Google Account Cloud Save</h4>
        </div>
        <p class="text-[11px] text-stone-400 leading-relaxed">
          Cloud save isn't activated on this copy of the app yet — it needs a one-time, free Firebase setup by the app owner (see the README's <strong class="text-stone-200">Cloud Save Setup</strong> section).
        </p>
        <p class="text-[11px] text-amber-300/90 leading-relaxed">
          <strong>No worries:</strong> your characters always save safely on this device, and you can move them anywhere with <strong>Export JSON / Backup All</strong>.
        </p>
      </div>
    `;
  }
  if (cloudUser) {
    return `
      <div class="p-3 rounded-xl bg-stone-950 border border-stone-800 space-y-2">
        <div class="flex items-center gap-2">
          <i data-lucide="cloud" class="w-4 h-4 text-amber-400"></i>
          <h4 class="font-bold text-sm text-stone-200">Google Account Cloud Save</h4>
        </div>
        <p class="text-[11px] text-stone-400">Signed in as <strong class="text-stone-200">${cloudUser.email}</strong></p>
        <div class="flex flex-wrap gap-2 pt-1">
          <button type="button" id="cloud-backup-btn" class="px-3 py-2 rounded-lg bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-stone-950 text-xs font-bold transition flex items-center gap-1.5">
            <i data-lucide="upload-cloud" class="w-4 h-4"></i> Back up my characters
          </button>
          <button type="button" id="cloud-restore-btn" class="px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold border border-stone-700 transition flex items-center gap-1.5">
            <i data-lucide="download-cloud" class="w-4 h-4"></i> Restore from cloud
          </button>
          <button type="button" id="cloud-signout-btn" class="px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-400 text-xs font-medium border border-stone-700 transition">
            Sign out
          </button>
        </div>
      </div>
    `;
  }
  return `
    <div class="p-3 rounded-xl bg-stone-950 border border-stone-800 space-y-2">
      <div class="flex items-center gap-2">
        <i data-lucide="cloud" class="w-4 h-4 text-amber-400"></i>
        <h4 class="font-bold text-sm text-stone-200">Google Account Cloud Save</h4>
      </div>
      <p class="text-[11px] text-stone-400 leading-relaxed">Sign in with your Google account to back up your character roster and load it on any device.</p>
      <button type="button" id="cloud-signin-btn" class="mt-1 px-4 py-2.5 rounded-xl text-sm font-bold transition flex items-center gap-2 shadow" style="background:#ffffff;color:#3e2812 !important;border:1.5px solid rgba(92,58,33,0.45)">
        <svg class="w-4 h-4" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
        Sign in with Google
      </button>
    </div>
  `;
}

export function openUserProfileModal() {
  const existing = getProfile() || {};
  let iconPick = existing.icon || AVATAR_ICONS[0].id;
  let colorPick = existing.color || AVATAR_COLORS[0].hex;
  let nameDraft = existing.username || '';

  let host = document.getElementById('user-profile-modal-root');
  if (!host) {
    host = document.createElement('div');
    host.id = 'user-profile-modal-root';
    document.body.appendChild(host);
  }
  host.innerHTML = '';

  const backdrop = document.createElement('div');
  backdrop.className = 'fixed inset-0 z-[75] backdrop-blur-md flex items-center justify-center p-4';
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

  const render = () => {
    backdrop.innerHTML = `
      <div class="leather-panel rounded-2xl max-w-lg w-full max-h-[88vh] flex flex-col overflow-hidden animate-slide-down" role="dialog" aria-modal="true">
        <div class="leather-header px-6 py-4 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <div class="w-10 h-10 rounded-full flex items-center justify-center shadow shrink-0" style="background:${colorPick}">
              ${iconPick ? `<i data-lucide="${iconPick}" class="w-5 h-5" style="color:#fff"></i>` : `<span class="font-black text-white">${nameDraft.trim().charAt(0).toUpperCase() || '?'}</span>`}
            </div>
            <div>
              <h3 class="text-xl font-bold font-medieval on-parchment-crimson">Your Profile</h3>
              <p class="text-xs on-parchment-muted">A username, an avatar, and optional Google cloud save</p>
            </div>
          </div>
          <button type="button" id="profile-close-btn" class="p-1.5 rounded-lg on-parchment transition hover:bg-black/10" title="Close">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="p-6 overflow-y-auto flex-1 space-y-4">
          <div>
            <label for="profile-name-input" class="text-xs font-bold text-stone-400 block mb-1">Username</label>
            <input id="profile-name-input" type="text" maxlength="24" autocomplete="off" placeholder="e.g. Tornairplane"
              class="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-sm font-semibold text-stone-200 focus:border-amber-500 outline-none"
              value="${nameDraft.replace(/"/g, '&quot;')}">
            <p class="text-[11px] text-stone-500 mt-1">Shown next to your characters — saved on this device.</p>
          </div>
          <div>
            <span class="text-xs font-bold text-stone-400 block mb-1.5">Avatar icon</span>
            <div class="grid grid-cols-4 gap-2">
              ${AVATAR_ICONS.map(ic => `
                <button type="button" class="icon-pick p-2.5 rounded-xl border transition flex items-center justify-center gap-1.5 ${iconPick === ic.id ? 'border-amber-500 bg-amber-950/40' : 'border-stone-800 bg-stone-900 hover:border-stone-700'}" data-icon="${ic.id}" title="${ic.label}">
                  <i data-lucide="${ic.id}" class="w-4 h-4 ${iconPick === ic.id ? 'text-amber-300' : 'text-stone-300'}"></i>
                </button>
              `).join('')}
            </div>
          </div>
          <div>
            <span class="text-xs font-bold text-stone-400 block mb-1.5">Badge color</span>
            <div class="flex flex-wrap gap-2">
              ${AVATAR_COLORS.map(c => `
                <button type="button" class="color-pick w-8 h-8 rounded-full border-2 transition ${colorPick === c.hex ? 'border-amber-400 scale-110' : 'border-stone-700 hover:border-stone-500'}" data-color="${c.hex}" title="${c.label}" style="background:${c.hex}"></button>
              `).join('')}
            </div>
          </div>
          ${cloudSectionHtml()}
        </div>
        <div class="px-6 py-4 bg-stone-950 border-t border-stone-800 flex items-center justify-between gap-3">
          <button type="button" id="profile-remove-btn" class="px-3 py-2 rounded-lg text-stone-500 hover:text-red-400 text-xs font-medium transition">
            Remove profile
          </button>
          <button type="button" id="profile-save-btn" class="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-stone-950 text-sm font-bold shadow-lg transition flex items-center gap-1.5">
            <i data-lucide="save" class="w-4 h-4"></i> Save Profile
          </button>
        </div>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();

    backdrop.querySelector('#profile-close-btn')?.addEventListener('click', close);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    // Keep the typed name across the icon/color re-renders.
    backdrop.querySelector('#profile-name-input')?.addEventListener('input', (e) => {
      nameDraft = e.target.value;
    });

    backdrop.querySelectorAll('.icon-pick').forEach(btn => {
      btn.addEventListener('click', () => {
        iconPick = btn.getAttribute('data-icon');
        render();
      });
    });
    backdrop.querySelectorAll('.color-pick').forEach(btn => {
      btn.addEventListener('click', () => {
        colorPick = btn.getAttribute('data-color');
        render();
      });
    });

    backdrop.querySelector('#profile-save-btn')?.addEventListener('click', () => {
      const username = (document.getElementById('profile-name-input')?.value || '').trim();
      if (!username) {
        window.dndApp.ask({ title: 'Profile', message: 'Please type a username first — it can be anything you like!', confirmText: 'OK' });
        return;
      }
      saveProfile({ username, icon: iconPick, color: colorPick, createdAt: existing.createdAt || new Date().toISOString() });
      close();
    });

    backdrop.querySelector('#profile-remove-btn')?.addEventListener('click', () => {
      window.dndApp.ask({
        title: 'Remove Profile',
        message: 'Remove your username and avatar from this device? Your characters are not touched.',
        confirmText: 'Remove',
        cancelText: 'Keep it'
      }).then((yes) => {
        if (!yes) return;
        clearProfile();
        close();
      });
    });

    bindCloudHandlers(render);
  };

  const bindCloudHandlers = (rerender) => {
    const ask = (title, message) => (window.dndApp && window.dndApp.ask ? window.dndApp.ask({ title, message, confirmText: 'OK' }) : Promise.resolve());

    backdrop.querySelector('#cloud-signin-btn')?.addEventListener('click', async () => {
      try {
        cloudUser = await signInWithGoogle();
        rerender();
      } catch (err) {
        ask('Sign-in Failed', 'Google sign-in failed: ' + (err && err.message ? err.message : 'unknown error'));
      }
    });

    backdrop.querySelector('#cloud-signout-btn')?.addEventListener('click', async () => {
      try { await signOutCloud(); } catch (err) { /* ignore */ }
      cloudUser = null;
      rerender();
    });

    backdrop.querySelector('#cloud-backup-btn')?.addEventListener('click', async () => {
      try {
        const roster = getSavedCharacters();
        const p = getProfile();
        const result = await saveRosterToCloud(roster, p ? p.username : '');
        ask('Backup Complete', `Saved ${result.count} character${result.count === 1 ? '' : 's'} to your Google account. Sign in on any device and hit "Restore from cloud" to load them!`);
      } catch (err) {
        ask('Backup Failed', err && err.message ? err.message : 'Cloud backup failed.');
      }
    });

    backdrop.querySelector('#cloud-restore-btn')?.addEventListener('click', async () => {
      try {
        const cloud = await loadRosterFromCloud();
        if (!cloud || !cloud.roster.length) {
          ask('Nothing to Restore', 'No cloud backup found for this Google account yet. Hit "Back up my characters" first!');
          return;
        }
        // Merge: cloud characters join the local roster; newer edits win.
        const local = getSavedCharacters();
        const byId = new Map(local.map(c => [c.id, c]));
        let added = 0;
        let updated = 0;
        cloud.roster.forEach(c => {
          if (!c || !c.id) return;
          const existingLocal = byId.get(c.id);
          if (!existingLocal) { byId.set(c.id, c); added++; }
          else if ((c.updatedAt || '') > (existingLocal.updatedAt || '')) { byId.set(c.id, c); updated++; }
        });
        byId.forEach(c => saveCharacter(c));
        if (window.dndApp && window.dndApp.render) window.dndApp.render();
        ask('Restore Complete', `Merged your cloud backup: ${added} new character${added === 1 ? '' : 's'} added, ${updated} updated.`);
      } catch (err) {
        ask('Restore Failed', err && err.message ? err.message : 'Cloud restore failed.');
      }
    });
  };

  host.appendChild(backdrop);
  render();

  // Reflect the signed-in state (if configured) before first paint.
  if (isCloudConfigured()) {
    getCloudUser().then((u) => {
      if (closed) return;
      if (u && !cloudUser) {
        cloudUser = u;
        render();
      }
    }).catch(() => { /* offline or blocked — local mode is fine */ });
  }
}
