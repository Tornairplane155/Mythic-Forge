// Hero-Name Generator — builds a character name from the hero's RACE:
// a first name + a surname, e.g. "Poppy Tealeaf" or "Borin Battlehammer".
// classId and backgroundId are accepted for call-site compatibility but
// no longer flavor the name — a clean first + last name is all.
// Used by the Wizard Creator's name fallback + Random Name button, the
// Quick Create page when the name is left blank, and the random starter
// heroes on the roster.

const FIRST_BY_RACE = {
  human: ['Alden', 'Mira', 'Corin', 'Sana', 'Jon', 'Elena', 'Marcus', 'Priya', 'Tomas', 'Wren'],
  elf: ['Aelar', 'Bryn', 'Cael', 'Elora', 'Faelar', 'Galad', 'Ilara', 'Loran', 'Mael', 'Syl', 'Thand', 'Vesta'],
  dwarf: ['Borin', 'Dain', 'Elric', 'Frun', 'Grimb', 'Hilda', 'Kira', 'Torgrim', 'Ulric', 'Yrsa'],
  halfling: ['Biff', 'Milo', 'Poppy', 'Sam', 'Teo', 'Willa', 'Cora', 'Finn'],
  dragonborn: ['Arkan', 'Bela', 'Drak', 'Kael', 'Nala', 'Rhogar', 'Sarga', 'Vex', 'Yorik'],
  gnome: ['Bim', 'Fen', 'Glim', 'Hux', 'Nixa', 'Pip', 'Quip', 'Tilly'],
  'half-elf': ['El', 'Kael', 'Lyra', 'Nyra', 'Rook', 'Sela', 'Tam', 'Vael'],
  'half-orc': ['Brok', 'Ghaz', 'Kira', 'Mog', 'Ruk', 'Shona', 'Ug', 'Varn'],
  tiefling: ['Ash', 'Bel', 'Des', 'Kal', 'Lilith', 'Lyx', 'Neva', 'Szeth', 'Tiarn', 'Zena']
};

const SURNAME_BY_RACE = {
  human: ['Ashford', 'Miller', 'Stone', 'Hart', 'Thorn', 'Willow', 'Reed', 'Brooks'],
  elf: ['Silverleaf', 'Moonwhisper', 'Starling', 'Windrunner', 'Nightingale', 'Valebrook'],
  dwarf: ['Battlehammer', 'Stonefist', 'Ironhold', 'Copperbeard', 'Granitehelm', 'Fireforge'],
  halfling: ['Tealeaf', 'Goodbarrel', 'Underbough', 'Bramblefoot', 'Lightfoot', 'Proudfoot'],
  dragonborn: ['Vexxara', 'Maelith', 'Ashveil', 'Stormcaller', 'Flamekeeper', 'Duskwing'],
  gnome: ['Fiddlesnap', 'Nackle', 'Sparkwhistle', 'Tumblewick', 'Glittergear', 'Bumblefoot'],
  'half-elf': ['Thornwood', 'Halfmoon', 'Starling', 'Vale', 'Duskbrook', 'Winsome'],
  'half-orc': ['Ironjaw', 'Bloodtusk', 'Stoneshield', 'Redeye', 'Skullcrusher', 'Greymane'],
  tiefling: ['Nightveil', 'Hellrider', 'Thornborn', 'Shadowstep', 'Emberfall', 'Soulwhisper']
};

const pick = (arr) => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null);

/**
 * Generate a hero name from the hero's race — a first name and a
 * surname, e.g. "Poppy Tealeaf". Unknown or missing races fall back to
 * the human pools, so a name always comes out.
 */
export function generateWittyHeroName({ raceId } = {}) {
  const first = pick(FIRST_BY_RACE[raceId] || FIRST_BY_RACE.human);
  const last = pick(SURNAME_BY_RACE[raceId] || SURNAME_BY_RACE.human);
  return `${first} ${last}`;
}
