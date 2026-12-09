// Favorites for the Equipment and Spells browsers. Favorited spells and
// items are pinned to the top of their lists during character creation.
const FAVORITES_KEY = 'dnd5e_favorites';

export function getFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      spells: Array.isArray(parsed?.spells) ? parsed.spells : [],
      items: Array.isArray(parsed?.items) ? parsed.items : []
    };
  } catch (err) {
    console.error('Failed to load favorites:', err);
    return { spells: [], items: [] };
  }
}

export function isFavorite(kind, id) {
  const favs = getFavorites();
  return (kind === 'spell' ? favs.spells : favs.items).includes(id);
}

// Toggles a favorite and returns true when it is now favorited.
export function toggleFavorite(kind, id) {
  const favs = getFavorites();
  const key = kind === 'spell' ? 'spells' : 'items';
  const idx = favs[key].indexOf(id);
  if (idx >= 0) favs[key].splice(idx, 1);
  else favs[key].push(id);
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs));
  } catch (err) {
    console.error('Failed to save favorites:', err);
  }
  return idx < 0;
}
