// D&D 5e Weapons, Armor, and Equipment Data
export const ARMOR = {
  // Light Armor: 11-12 + DEX modifier (no cap)
  'Padded': { name: 'Padded', type: 'light', baseAC: 11, dexMod: true, maxDex: null, stealthDisadv: true, cost: '5 gp', weight: 8 },
  'Leather Armor': { name: 'Leather Armor', type: 'light', baseAC: 11, dexMod: true, maxDex: null, stealthDisadv: false, cost: '10 gp', weight: 10 },
  'Studded Leather': { name: 'Studded Leather', type: 'light', baseAC: 12, dexMod: true, maxDex: null, stealthDisadv: false, cost: '45 gp', weight: 13 },

  // Medium Armor: 12-15 + DEX modifier (max +2)
  'Hide': { name: 'Hide', type: 'medium', baseAC: 12, dexMod: true, maxDex: 2, stealthDisadv: false, cost: '10 gp', weight: 12 },
  'Chain Shirt': { name: 'Chain Shirt', type: 'medium', baseAC: 13, dexMod: true, maxDex: 2, stealthDisadv: false, cost: '50 gp', weight: 20 },
  'Scale Mail': { name: 'Scale Mail', type: 'medium', baseAC: 14, dexMod: true, maxDex: 2, stealthDisadv: true, cost: '50 gp', weight: 45 },
  'Breastplate': { name: 'Breastplate', type: 'medium', baseAC: 14, dexMod: true, maxDex: 2, stealthDisadv: false, cost: '400 gp', weight: 20 },
  'Half Plate': { name: 'Half Plate', type: 'medium', baseAC: 15, dexMod: true, maxDex: 2, stealthDisadv: true, cost: '750 gp', weight: 40 },

  // Heavy Armor: Flat AC (no DEX modifier)
  'Ring Mail': { name: 'Ring Mail', type: 'heavy', baseAC: 14, dexMod: false, maxDex: 0, stealthDisadv: true, cost: '30 gp', weight: 40 },
  'Chain Mail': { name: 'Chain Mail', type: 'heavy', baseAC: 16, dexMod: false, maxDex: 0, stealthDisadv: true, minStr: 13, cost: '75 gp', weight: 55 },
  'Splint': { name: 'Splint', type: 'heavy', baseAC: 17, dexMod: false, maxDex: 0, stealthDisadv: true, minStr: 15, cost: '200 gp', weight: 60 },
  'Plate': { name: 'Plate', type: 'heavy', baseAC: 18, dexMod: false, maxDex: 0, stealthDisadv: true, minStr: 15, cost: '1,500 gp', weight: 65 },

  // Shields
  'Shield': { name: 'Shield', type: 'shield', acBonus: 2, cost: '10 gp', weight: 6 },
  'Wooden Shield': { name: 'Wooden Shield', type: 'shield', acBonus: 2, cost: '10 gp', weight: 6 }
};

export const WEAPONS = {
  // Simple Melee
  'Club': { name: 'Club', category: 'simple', type: 'melee', damage: '1d4', damageType: 'bludgeoning', properties: ['Light'], weight: 2 },
  'Dagger': { name: 'Dagger', category: 'simple', type: 'melee', damage: '1d4', damageType: 'piercing', properties: ['Finesse', 'Light', 'Thrown (range 20/60)'], weight: 1 },
  'Greatclub': { name: 'Greatclub', category: 'simple', type: 'melee', damage: '1d8', damageType: 'bludgeoning', properties: ['Two-handed'], weight: 10 },
  'Handaxe': { name: 'Handaxe', category: 'simple', type: 'melee', damage: '1d6', damageType: 'slashing', properties: ['Light', 'Thrown (range 20/60)'], weight: 2 },
  'Javelin': { name: 'Javelin', category: 'simple', type: 'melee', damage: '1d6', damageType: 'piercing', properties: ['Thrown (range 30/120)'], weight: 2 },
  'Light Hammer': { name: 'Light Hammer', category: 'simple', type: 'melee', damage: '1d4', damageType: 'bludgeoning', properties: ['Light', 'Thrown (range 20/60)'], weight: 2 },
  'Mace': { name: 'Mace', category: 'simple', type: 'melee', damage: '1d6', damageType: 'bludgeoning', properties: [], weight: 4 },
  'Quarterstaff': { name: 'Quarterstaff', category: 'simple', type: 'melee', damage: '1d6', damageType: 'bludgeoning', properties: ['Versatile (1d8)'], weight: 4 },
  'Sickle': { name: 'Sickle', category: 'simple', type: 'melee', damage: '1d4', damageType: 'slashing', properties: ['Light'], weight: 2 },
  'Spear': { name: 'Spear', category: 'simple', type: 'melee', damage: '1d6', damageType: 'piercing', properties: ['Thrown (range 20/60)', 'Versatile (1d8)'], weight: 3 },
  'Unarmed Strike': { name: 'Unarmed Strike', category: 'simple', type: 'melee', damage: '1', damageType: 'bludgeoning', properties: [], weight: 0 },

  // Simple Ranged
  'Light Crossbow': { name: 'Light Crossbow', category: 'simple', type: 'ranged', damage: '1d8', damageType: 'piercing', properties: ['Ammunition (range 80/320)', 'Loading', 'Two-handed'], weight: 5 },
  'Dart': { name: 'Dart', category: 'simple', type: 'ranged', damage: '1d4', damageType: 'piercing', properties: ['Finesse', 'Thrown (range 20/60)'], weight: 0.25 },
  'Shortbow': { name: 'Shortbow', category: 'simple', type: 'ranged', damage: '1d6', damageType: 'piercing', properties: ['Ammunition (range 80/320)', 'Two-handed'], weight: 2 },
  'Sling': { name: 'Sling', category: 'simple', type: 'ranged', damage: '1d4', damageType: 'bludgeoning', properties: ['Ammunition (range 30/120)'], weight: 0 },

  // Martial Melee
  'Battleaxe': { name: 'Battleaxe', category: 'martial', type: 'melee', damage: '1d8', damageType: 'slashing', properties: ['Versatile (1d10)'], weight: 4 },
  'Flail': { name: 'Flail', category: 'martial', type: 'melee', damage: '1d8', damageType: 'bludgeoning', properties: [], weight: 2 },
  'Glaive': { name: 'Glaive', category: 'martial', type: 'melee', damage: '1d10', damageType: 'slashing', properties: ['Heavy', 'Reach', 'Two-handed'], weight: 6 },
  'Greataxe': { name: 'Greataxe', category: 'martial', type: 'melee', damage: '1d12', damageType: 'slashing', properties: ['Heavy', 'Two-handed'], weight: 7 },
  'Greatsword': { name: 'Greatsword', category: 'martial', type: 'melee', damage: '2d6', damageType: 'slashing', properties: ['Heavy', 'Two-handed'], weight: 6 },
  'Halberd': { name: 'Halberd', category: 'martial', type: 'melee', damage: '1d10', damageType: 'slashing', properties: ['Heavy', 'Reach', 'Two-handed'], weight: 6 },
  'Lance': { name: 'Lance', category: 'martial', type: 'melee', damage: '1d12', damageType: 'piercing', properties: ['Reach', 'Special'], weight: 6 },
  'Longsword': { name: 'Longsword', category: 'martial', type: 'melee', damage: '1d8', damageType: 'slashing', properties: ['Versatile (1d10)'], weight: 3 },
  'Maul': { name: 'Maul', category: 'martial', type: 'melee', damage: '2d6', damageType: 'bludgeoning', properties: ['Heavy', 'Two-handed'], weight: 10 },
  'Morningstar': { name: 'Morningstar', category: 'martial', type: 'melee', damage: '1d8', damageType: 'piercing', properties: [], weight: 4 },
  'Pike': { name: 'Pike', category: 'martial', type: 'melee', damage: '1d10', damageType: 'piercing', properties: ['Heavy', 'Reach', 'Two-handed'], weight: 18 },
  'Rapier': { name: 'Rapier', category: 'martial', type: 'melee', damage: '1d8', damageType: 'piercing', properties: ['Finesse'], weight: 2 },
  'Scimitar': { name: 'Scimitar', category: 'martial', type: 'melee', damage: '1d6', damageType: 'slashing', properties: ['Finesse', 'Light'], weight: 3 },
  'Shortsword': { name: 'Shortsword', category: 'martial', type: 'melee', damage: '1d6', damageType: 'piercing', properties: ['Finesse', 'Light'], weight: 2 },
  'Trident': { name: 'Trident', category: 'martial', type: 'melee', damage: '1d6', damageType: 'piercing', properties: ['Thrown (range 20/60)', 'Versatile (1d8)'], weight: 4 },
  'War Pick': { name: 'War Pick', category: 'martial', type: 'melee', damage: '1d8', damageType: 'piercing', properties: [], weight: 2 },
  'Warhammer': { name: 'Warhammer', category: 'martial', type: 'melee', damage: '1d8', damageType: 'bludgeoning', properties: ['Versatile (1d10)'], weight: 2 },
  'Whip': { name: 'Whip', category: 'martial', type: 'melee', damage: '1d4', damageType: 'slashing', properties: ['Finesse', 'Reach'], weight: 3 },

  // Martial Ranged
  'Hand Crossbow': { name: 'Hand Crossbow', category: 'martial', type: 'ranged', damage: '1d6', damageType: 'piercing', properties: ['Ammunition (range 30/120)', 'Light', 'Loading'], weight: 3 },
  'Heavy Crossbow': { name: 'Heavy Crossbow', category: 'martial', type: 'ranged', damage: '1d10', damageType: 'piercing', properties: ['Ammunition (range 100/400)', 'Heavy', 'Loading', 'Two-handed'], weight: 18 },
  'Longbow': { name: 'Longbow', category: 'martial', type: 'ranged', damage: '1d8', damageType: 'piercing', properties: ['Ammunition (range 150/600)', 'Heavy', 'Two-handed'], weight: 2 },
  'Blowgun': { name: 'Blowgun', category: 'martial', type: 'ranged', damage: '1', damageType: 'piercing', properties: ['Ammunition (range 25/100)', 'Loading'], weight: 1 },
  'Net': { name: 'Net', category: 'martial', type: 'ranged', damage: null, damageType: 'none', properties: ['Special', 'Thrown (range 5/15)'], weight: 3 }
};

// Adventuring gear, ammunition, and throwables from the Armor & Weapons
// reference (PHB equipment chapter).
export const GEAR = {
  'Arrows (20)': { name: 'Arrows (20)', cost: '1 gp', weight: 1, effect: 'Ammunition for shortbows and longbows.' },
  'Crossbow Bolts (20)': { name: 'Crossbow Bolts (20)', cost: '1 gp', weight: 1.5, effect: 'Ammunition for crossbows.' },
  'Sling Bullets (20)': { name: 'Sling Bullets (20)', cost: '4 cp', weight: 1.5, effect: 'Ammunition for slings.' },
  'Blowgun Needles (50)': { name: 'Blowgun Needles (50)', cost: '1 gp', weight: 1, effect: 'Ammunition for blowguns.' },
  'Acid (vial)': { name: 'Acid (vial)', cost: '25 gp', weight: 1, effect: 'Splash within 5 ft or throw up to 20 ft: 2d6 acid damage on hit.' },
  "Alchemist's Fire (flask)": { name: "Alchemist's Fire (flask)", cost: '50 gp', weight: 1, effect: 'Throw up to 20 ft. On hit, 1d4 fire damage at the start of each of its turns; DC 10 Dex check (action) to extinguish.' },
  'Holy Water (flask)': { name: 'Holy Water (flask)', cost: '25 gp', weight: 1, effect: 'Splash or throw up to 20 ft: 2d6 radiant damage to fiends or undead on hit.' },
  'Caltrops (20)': { name: 'Caltrops (20)', cost: '1 gp', weight: 2, effect: 'Covers a 5-ft square: DC 15 Dex save or stop, take 1 piercing, lose 10 ft speed until healed.' },
  'Hunting Trap': { name: 'Hunting Trap', cost: '5 gp', weight: 25, effect: 'DC 13 Dex save or 1d4 piercing and movement stops. DC 13 Str check (action) frees the creature.' },
  'Oil (flask)': { name: 'Oil (flask)', cost: '1 sp', weight: 1, effect: 'Throw up to 20 ft, or coat a target: +5 fire damage if it takes fire damage within 1 minute.' },
  'Basic Poison (vial)': { name: 'Basic Poison (vial)', cost: '100 gp', weight: null, effect: 'Coat one weapon (action): on hit, DC 10 Con save or +1d4 poison damage. Lasts 1 minute.' },
  'Torch': { name: 'Torch', cost: '1 cp', weight: 1, effect: 'Bright light 20 ft, dim light 20 more. 1 fire damage on a melee hit. Burns 1 hour.' }
};

// Maps a free-text equipment string ("Chain Mail", "Leather armor &
// Longbow (20 arrows)", "Scale mail (AC 14+DEX max 2)") to the matching
// ARMOR key, or null. Longest names are tested first so "Studded
// Leather Armor…" never matches plain "Leather Armor". Shields are
// excluded — they belong on hasShield, not equippedArmor.
export function findArmorKeyByName(text) {
  if (!text) return null;
  const lower = String(text).toLowerCase();
  const keys = Object.keys(ARMOR)
    .filter(k => ARMOR[k].type !== 'shield')
    .sort((a, b) => b.length - a.length);
  return keys.find(k => lower.includes(k.toLowerCase())) || null;
}
