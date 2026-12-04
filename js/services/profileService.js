// Local player profile — a username and a small avatar, saved on this
// device. Fully offline; the cloud service (cloudService.js) layers
// Google account sync on top when it is configured.
const PROFILE_KEY = 'dnd5e_profile';

// Avatar icons available for the profile badge (lucide icon ids that
// ship with the vendored lucide.js).
export const AVATAR_ICONS = [
  { id: 'shield', label: 'Shield' },
  { id: 'swords', label: 'Swords' },
  { id: 'flame', label: 'Flame' },
  { id: 'sparkles', label: 'Sparkles' },
  { id: 'dice-5', label: 'Dice' },
  { id: 'crown', label: 'Crown' },
  { id: 'feather', label: 'Feather' },
  { id: 'user', label: 'Classic' }
];

// Badge background colors (hex, stored on the profile).
export const AVATAR_COLORS = [
  { id: 'crimson', hex: '#b9342a', label: 'Crimson' },
  { id: 'amber', hex: '#d97706', label: 'Amber' },
  { id: 'emerald', hex: '#059669', label: 'Emerald' },
  { id: 'sky', hex: '#0284c7', label: 'Sky' },
  { id: 'violet', hex: '#7c3aed', label: 'Violet' },
  { id: 'rose', hex: '#be185d', label: 'Rose' }
];

export function getProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.error('Failed to load profile:', err);
    return null;
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    renderUserBadge();
    return true;
  } catch (err) {
    console.error('Failed to save profile:', err);
    return false;
  }
}

export function clearProfile() {
  try { localStorage.removeItem(PROFILE_KEY); } catch (err) { /* ignore */ }
  renderUserBadge();
}

// Paints the round user badge in the site header from the saved
// profile (or a neutral "sign in" state when none exists yet).
export function renderUserBadge() {
  const btn = document.getElementById('user-profile-btn');
  if (!btn) return;
  const p = getProfile();
  if (!p || !p.username) {
    btn.style.background = 'rgba(62,40,18,0.55)';
    btn.style.borderColor = 'rgba(251,191,36,0.5)';
    btn.title = 'Your profile — username & cloud save';
    btn.innerHTML = '<i data-lucide="user" class="w-5 h-5" style="color:#f4ebd0"></i>';
  } else {
    btn.style.background = p.color || '#b9342a';
    btn.style.borderColor = 'rgba(251,191,36,0.65)';
    btn.title = `${p.username} — profile & cloud save`;
    btn.innerHTML = p.icon
      ? `<i data-lucide="${p.icon}" class="w-4 h-4" style="color:#fff"></i>`
      : `<span class="text-sm font-black" style="color:#fff">${(p.username).trim().charAt(0).toUpperCase()}</span>`;
  }
  if (window.lucide) window.lucide.createIcons();
}
