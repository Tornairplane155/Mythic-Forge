// Notes Journal persistence. Each note:
// { id, title, text, characterId (null = general), badgeColor (null = auto per hero), createdAt, updatedAt }
const NOTES_KEY = 'dnd5e_notes';

export function getNotes() {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(n => n && n.id) : [];
  } catch (err) {
    console.error('Failed to load notes:', err);
    return [];
  }
}

function persist(notes) {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    return true;
  } catch (err) {
    console.error('Failed to save notes:', err);
    return false;
  }
}

// Creates a new note or updates one (matching by id).
export function saveNote(note) {
  const notes = getNotes();
  const now = new Date().toISOString();
  const existing = notes.findIndex(n => n.id === note.id);
  if (existing >= 0) {
    notes[existing] = { ...notes[existing], ...note, updatedAt: now };
  } else {
    notes.unshift({
      id: 'note_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      title: note.title || '',
      text: note.text || '',
      characterId: note.characterId || null,
      badgeColor: note.badgeColor || null,
      createdAt: now,
      updatedAt: now
    });
  }
  persist(notes);
  return getNotes();
}

export function deleteNote(id) {
  const notes = getNotes().filter(n => n.id !== id);
  persist(notes);
  return notes;
}
