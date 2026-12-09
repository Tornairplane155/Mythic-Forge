// LocalStorage and JSON Import/Export Persistence Service
const STORAGE_KEY = 'dnd5e_characters_roster';
const FOLDERS_KEY = 'dnd5e_folders';

export function getSavedCharacters() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to load characters from localStorage:', err);
    return [];
  }
}

export function saveCharacter(character) {
  try {
    const list = getSavedCharacters();
    character.updatedAt = new Date().toISOString();
    const existingIndex = list.findIndex(c => c.id === character.id);
    if (existingIndex >= 0) {
      list[existingIndex] = character;
    } else {
      list.unshift(character);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch (err) {
    console.error('Failed to save character to localStorage:', err);
    return false;
  }
}

export function deleteCharacter(characterId) {
  try {
    const list = getSavedCharacters();
    const filtered = list.filter(c => c.id !== characterId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    return true;
  } catch (err) {
    console.error('Failed to delete character:', err);
    return false;
  }
}

export function duplicateCharacter(characterId) {
  const list = getSavedCharacters();
  const original = list.find(c => c.id === characterId);
  if (!original) return null;

  const copy = JSON.parse(JSON.stringify(original));
  copy.id = 'char_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  copy.name = `${original.name} (Copy)`;
  copy.createdAt = new Date().toISOString();
  copy.updatedAt = new Date().toISOString();

  saveCharacter(copy);
  return copy;
}

export function exportCharacterToJSON(character) {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(character, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `${character.name.replace(/\s+/g, '_')}_dnd5e.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

export function exportAllCharactersToJSON() {
  const list = getSavedCharacters();
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(list, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `dnd5e_character_roster_backup.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

export function importCharactersFromJSON(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    const toImport = Array.isArray(parsed) ? parsed : [parsed];
    const currentList = getSavedCharacters();

    let count = 0;
    for (const char of toImport) {
      if (char && char.name && char.classId) {
        // Assign new ID to prevent colliding
        char.id = 'char_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
        char.updatedAt = new Date().toISOString();
        currentList.unshift(char);
        count++;
      }
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentList));
    return count;
  } catch (err) {
    console.error('Failed to parse imported JSON:', err);
    throw new Error('Invalid JSON character file format');
  }
}

// --- Character folders -------------------------------------------------
// Folders are a display grouping only: each is { id, name, collapsed }
// and characters join one via their own `folderId` property.

export function getFolders() {
  try {
    const raw = localStorage.getItem(FOLDERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(f => f && f.id) : [];
  } catch (err) {
    console.error('Failed to load folders:', err);
    return [];
  }
}

export function saveFolders(folders) {
  try {
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders || []));
    return true;
  } catch (err) {
    console.error('Failed to save folders:', err);
    return false;
  }
}
