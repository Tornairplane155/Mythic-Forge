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

// Adventuring gear — the complete PHB Chapter 5 table. Weapons and
// armor are deliberately NOT here: they live in WEAPONS/ARMOR and the
// Equip Weapon / Equip Armor pickers.
export const GEAR = {
  // Ammunition
  'Arrows (20)': { name: 'Arrows (20)', cost: '1 gp', weight: 1, effect: 'Ammunition for shortbows and longbows. Sold in bundles of 20 — packing one adds 20 to your quiver count.' },
  'Crossbow Bolts (20)': { name: 'Crossbow Bolts (20)', cost: '1 gp', weight: 1.5, effect: 'Ammunition for crossbows. Sold in bundles of 20 — packing one adds 20 to your count.' },
  'Sling Bullets (20)': { name: 'Sling Bullets (20)', cost: '4 cp', weight: 1.5, effect: 'Ammunition for slings. Sold in bundles of 20 — packing one adds 20 to your count.' },
  'Blowgun Needles (50)': { name: 'Blowgun Needles (50)', cost: '1 gp', weight: 1, effect: 'Ammunition for blowguns. Sold in bundles of 50 — packing one adds 50 to your count.' },

  // Throwables and consumables
  'Acid (vial)': { name: 'Acid (vial)', cost: '25 gp', weight: 1, effect: 'Splash within 5 ft or throw up to 20 ft: 2d6 acid damage on hit.' },
  "Alchemist's Fire (flask)": { name: "Alchemist's Fire (flask)", cost: '50 gp', weight: 1, effect: 'Throw up to 20 ft. On hit, 1d4 fire damage at the start of each of its turns; DC 10 Dex check (action) to extinguish.' },
  'Holy Water (flask)': { name: 'Holy Water (flask)', cost: '25 gp', weight: 1, effect: 'Splash or throw up to 20 ft: 2d6 radiant damage to fiends or undead on hit.' },
  'Oil (flask)': { name: 'Oil (flask)', cost: '1 sp', weight: 1, effect: 'Fuel for lamps. Throw up to 20 ft, or coat a target: +5 fire damage if it takes fire damage within 1 minute.' },
  'Basic Poison (vial)': { name: 'Basic Poison (vial)', cost: '100 gp', weight: null, effect: 'Coat one weapon (action): on hit, DC 10 Con save or +1d4 poison damage. Lasts 1 minute.' },
  'Potion of Healing': { name: 'Potion of Healing', cost: '50 gp', weight: 0.5, effect: 'Drink (bonus action allowed) to regain 2d4 + 2 hit points. The adventure-saver.' },
  'Antitoxin (vial)': { name: 'Antitoxin (vial)', cost: '50 gp', weight: null, effect: 'Drink it: advantage on saving throws against poison for 1 hour.' },

  // Traps and hazards
  'Caltrops (20)': { name: 'Caltrops (20)', cost: '1 gp', weight: 2, effect: 'Covers a 5-ft square: DC 15 Dex save or stop, take 1 piercing, lose 10 ft speed until healed.' },
  'Hunting Trap': { name: 'Hunting Trap', cost: '5 gp', weight: 25, effect: 'DC 13 Dex save or 1d4 piercing and movement stops. DC 13 Str check (action) frees the creature.' },
  'Ball Bearings (bag of 1000)': { name: 'Ball Bearings (bag of 1000)', cost: '1 gp', weight: 2, effect: 'Sprinkle in a 10-ft square: DC 10 Dex save or creatures crossing them fall prone.' },

  // Light sources
  'Torch': { name: 'Torch', cost: '1 cp', weight: 1, effect: 'Bright light 20 ft, dim light 20 more. 1 fire damage on a melee hit. Burns 1 hour.' },
  'Candle': { name: 'Candle', cost: '1 cp', weight: null, effect: 'Bright light in a 5-ft radius. Burns 1 hour.' },
  'Lamp': { name: 'Lamp', cost: '5 sp', weight: 1, effect: 'Bright light in a 15-ft radius. Burns 6 hours on a pint of oil.' },
  'Lantern (hooded)': { name: 'Lantern (hooded)', cost: '5 gp', weight: 2, effect: 'Bright light in a 30-ft radius for 6 hours on a pint of oil. Can be hooded to hide the light.' },
  'Lantern (bullseye)': { name: 'Lantern (bullseye)', cost: '10 gp', weight: 2, effect: 'A focused beam 60 ft long and 5 ft wide for 6 hours on a pint of oil.' },

  // Sleeping and shelter
  'Bedroll': { name: 'Bedroll', cost: '2 sp', weight: 7, effect: 'Warm bedding for sleeping on cold dungeon floors.' },
  'Blanket': { name: 'Blanket', cost: '5 sp', weight: 3, effect: 'A warm wool blanket.' },
  'Tent (two-person)': { name: 'Tent (two-person)', cost: '2 gp', weight: 20, effect: 'A canvas shelter that sleeps two.' },

  // Containers
  'Backpack': { name: 'Backpack', cost: '2 gp', weight: 2, effect: 'A leather pack that holds roughly 1 cubic foot of gear.' },
  'Pouch': { name: 'Pouch', cost: '5 sp', weight: 1, effect: 'A cloth or leather pouch; holds about 1/5 cubic foot.' },
  'Sack': { name: 'Sack', cost: '1 cp', weight: 0.5, effect: 'Holds 1 cubic foot — cheap and cheerful.' },
  'Basket': { name: 'Basket', cost: '4 sp', weight: 2, effect: 'Holds 2 cubic feet.' },
  'Barrel': { name: 'Barrel', cost: '2 gp', weight: 70, effect: 'Holds 20 gallons. Heavy when full.' },
  'Bucket': { name: 'Bucket', cost: '5 cp', weight: 2, effect: 'Holds 3 gallons.' },
  'Chest': { name: 'Chest', cost: '5 gp', weight: 25, effect: 'Holds 12 cubic feet. Guard your loot.' },
  'Quiver': { name: 'Quiver', cost: '1 gp', weight: 1, effect: 'Holds 20 arrows.' },
  'Case (map or scroll)': { name: 'Case (map or scroll)', cost: '1 gp', weight: 1, effect: 'A leather tube that keeps documents safe from rain and mud.' },
  'Component Pouch': { name: 'Component Pouch', cost: '25 gp', weight: 2, effect: 'Holds the material components your spells call for.' },
  'Bottle (glass)': { name: 'Bottle (glass)', cost: '2 gp', weight: 2, effect: 'Holds 1 1/2 pints. Fragile.' },
  'Flask or Tankard': { name: 'Flask or Tankard', cost: '2 cp', weight: 1, effect: 'Holds 1 pint.' },
  'Jug or Pitcher': { name: 'Jug or Pitcher', cost: '2 cp', weight: 4, effect: 'Holds 1 gallon.' },
  'Pot (iron)': { name: 'Pot (iron)', cost: '2 gp', weight: 10, effect: 'Holds 1 gallon. Cook in it.' },
  'Vial': { name: 'Vial', cost: '1 gp', weight: null, effect: 'Holds 4 ounces of liquid.' },
  'Waterskin': { name: 'Waterskin', cost: '2 sp', weight: 5, effect: 'Holds 4 pints of water (comes full).' },

  // Tools of the trade
  'Crowbar': { name: 'Crowbar', cost: '2 gp', weight: 5, effect: 'Advantage on Strength checks where leverage can be applied. Sticky doors hate it.' },
  'Grappling Hook': { name: 'Grappling Hook', cost: '2 gp', weight: 4, effect: 'Tie it to a rope and climb what you could not climb before.' },
  'Hammer': { name: 'Hammer', cost: '1 gp', weight: 3, effect: 'Drives pitons into stone. Works on nails too.' },
  'Piton (10)': { name: 'Piton (10)', cost: '1 gp', weight: 2.5, effect: 'Spiked iron pins for climbing; sold in tens.' },
  'Spike, iron (10)': { name: 'Spike, iron (10)', cost: '1 gp', weight: 5, effect: 'Iron spikes for holding doors and securing rope.' },
  'Pole (10-foot)': { name: 'Pole (10-foot)', cost: '5 cp', weight: 7, effect: 'The classic 10-foot pole: poke floors, trip wires, and suspicious things from safety.' },
  'Ladder (10-foot)': { name: 'Ladder (10-foot)', cost: '1 sp', weight: 25, effect: 'A wooden ladder, 10 feet tall.' },
  'Block and Tackle': { name: 'Block and Tackle', cost: '1 gp', weight: 5, effect: 'With a secure anchor point: advantage on Strength checks to lift heavy objects.' },
  'Ram (portable)': { name: 'Ram (portable)', cost: '4 gp', weight: 35, effect: 'Break down doors with advantage on the Strength check; two creatures can use it at once.' },
  'Shovel': { name: 'Shovel', cost: '2 gp', weight: 3, effect: 'For digging — graves, treasure, and the occasional escape tunnel.' },
  "Climber's Kit": { name: "Climber's Kit", cost: '25 gp', weight: 12, effect: 'Special pitons, boot tips, gloves, and a harness — climb walls you could not otherwise climb.' },
  "Thieves' Tools": { name: "Thieves' Tools", cost: '25 gp', weight: 1, effect: 'Lock picks, files, a small mirror on a handle. Proficiency lets you pick locks and disarm traps.' },
  "Healer's Kit (10 uses)": { name: "Healer's Kit (10 uses)", cost: '5 gp', weight: 3, effect: 'Spend one use as an action to stabilize a creature at 0 HP — no Medicine check needed.' },
  'Fishing Tackle': { name: 'Fishing Tackle', cost: '1 gp', weight: 4, effect: 'Hooks, lines, sinkers, and lures for feeding yourself by the water.' },
  "Scale, merchant's": { name: "Scale, merchant's", cost: '5 gp', weight: 3, effect: 'A small balance for weighing coins and goods.' },
  'Abacus': { name: 'Abacus', cost: '2 gp', weight: 2, effect: 'A counting frame — for the wizard who does the party books.' },
  'Tinderbox': { name: 'Tinderbox', cost: '5 sp', weight: 1, effect: 'Flint, fire steel, and tinder — light a fire (or anything flammable) with one action. Included in most packs.' },
  'Mess Kit': { name: 'Mess Kit', cost: '2 sp', weight: 1, effect: 'A tin box with a cup and simple cutlery — eat like an adventurer with standards.' },

  // Restraints and security
  'Chain (10 feet)': { name: 'Chain (10 feet)', cost: '5 gp', weight: 20, effect: 'AC 13, 10 HP. Can be burst with a DC 20 Strength check.' },
  'Manacles': { name: 'Manacles', cost: '2 gp', weight: 6, effect: 'Bind a Medium creature. Escape: DC 20 Str, Dexterity, or thieves\u2019 tools. AC 13, 10 HP.' },
  'Lock (with key)': { name: 'Lock (with key)', cost: '10 gp', weight: null, effect: 'A simple iron lock; pick it with thieves\u2019 tools against its DC (15 for average).' },
  'Signal Whistle': { name: 'Signal Whistle', cost: '5 cp', weight: null, effect: 'A piercing shriek audible up to 300 feet away.' },
  'Bell': { name: 'Bell', cost: '1 gp', weight: null, effect: 'Rings loudly — string it across a doorway as a poor man\u2019s alarm.' },
  'Mirror (steel)': { name: 'Mirror (steel)', cost: '5 gp', weight: 0.5, effect: 'Look around corners and reflect light — also a thieves\u2019-tools staple.' },
  'Hourglass': { name: 'Hourglass', cost: '25 gp', weight: 1, effect: 'Times one minute. Ritual spellcasting\u2019s best friend.' },

  // Writing and documents
  'Book (blank)': { name: 'Book (blank)', cost: '25 gp', weight: 5, effect: 'Empty pages for records, maps, or a wizard\u2019s notes.' },
  'Spellbook (blank)': { name: 'Spellbook (blank)', cost: '50 gp', weight: 3, effect: 'A wizard\u2019s most precious possession — inlaid leather, 100 vellum pages.' },
  'Ink (1 ounce bottle)': { name: 'Ink (1 ounce bottle)', cost: '10 gp', weight: null, effect: 'Black ink for writing.' },
  'Ink Pen': { name: 'Ink Pen', cost: '2 cp', weight: null, effect: 'A trimmed feather quill or wooden pen.' },
  'Paper (one sheet)': { name: 'Paper (one sheet)', cost: '2 sp', weight: null, effect: 'Quality writing paper.' },
  'Parchment (one sheet)': { name: 'Parchment (one sheet)', cost: '1 sp', weight: null, effect: 'Tough treated skin for writing — lasts centuries.' },
  'Sealing Wax': { name: 'Sealing Wax', cost: '5 sp', weight: null, effect: 'Stamp your letters shut with style.' },
  'Chalk (1 piece)': { name: 'Chalk (1 piece)', cost: '1 cp', weight: null, effect: 'Mark dungeon walls so you never lose your way back.' },

  // Personal and fine things
  'Clothes (common)': { name: 'Clothes (common)', cost: '5 sp', weight: 3, effect: 'Sturdy traveler\u2019s wear.' },
  'Clothes (fine)': { name: 'Clothes (fine)', cost: '15 gp', weight: 6, effect: 'Noble attire — open doors that armor cannot.' },
  'Robes': { name: 'Robes', cost: '1 gp', weight: 4, effect: 'The classic caster\u2019s outfit.' },
  'Perfume (vial)': { name: 'Perfume (vial)', cost: '5 gp', weight: null, effect: 'Impress the court, or mask the dungeon smell.' },
  'Signet Ring': { name: 'Signet Ring', cost: '5 gp', weight: null, effect: 'Stamped with your house\u2019s mark — press it into wax to seal letters.' },
  'Holy Symbol (amulet, emblem, or reliquary)': { name: 'Holy Symbol (amulet, emblem, or reliquary)', cost: '5 gp', weight: 1, effect: 'A cleric or paladin\u2019s spellcasting focus — worn or held as you pray.' },
  'Spyglass': { name: 'Spyglass', cost: '1,000 gp', weight: 1, effect: 'Distant objects appear twice their size — scout the road ahead in safety.' },

  // Food and rest
  'Rations (1 day)': { name: 'Rations (1 day)', cost: '5 cp', weight: 2, effect: 'Dried food and water for one day of adventuring.' },
  'Rope, hempen (50 feet)': { name: 'Rope, hempen (50 feet)', cost: '1 gp', weight: 10, effect: 'Two-stranded hemp: AC 11, 2 HP per 1-ft section.' },
  'Rope, silk (50 feet)': { name: 'Rope, silk (50 feet)', cost: '10 gp', weight: 5, effect: 'Supple and strong: AC 12, 2 HP per 1-ft section.' },
  'Whetstone': { name: 'Whetstone', cost: '1 cp', weight: 1, effect: 'Keep your blade sharp on the road.' }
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

// Items tracked by their own sections never appear in the Backpack:
// weapons (Equip Weapon + the attack list), armor and shields (Equip
// Armor), and coins (the Coin Purse). Everything else — torches,
// rations, rope, potions, loot — stays in the pack.
export function isTrackedElsewhere(character, item) {
  const name = String(item);
  const clean = name.split(' (')[0].trim();
  if (WEAPONS[clean]) return true;
  if (findArmorKeyByName(name)) return true;
  if (/shield/i.test(name)) return true;
  if (/\b\d+\s*(cp|sp|ep|gp|pp)\b/i.test(name)) return true;
  if (/^\s*\d+\s+(gold|silver|copper|platinum|electrum)\s*(pieces|coins)?\s*$/i.test(name)) return true;
  return false;
}

// Ammunition stacks as UNITS (single bolts, arrows, bullets) — the
// number is what you spend per shot and regain per bundle bought.
export const AMMUNITION = {
  'Arrows (20)': 20,
  'Crossbow Bolts (20)': 20,
  'Sling Bullets (20)': 20,
  'Blowgun Needles (50)': 50
};

// Display name for ammunition: strips the bundle suffix so a chip
// reads "Crossbow Bolts" — the counter beside it holds the units.
// (Storage keys keep their PHB names; this is display only.)
export const ammoLabel = (name) => AMMUNITION[name]
  ? name.replace(/\s*\(\d+\)\s*$/, '')
  : name;

// PHB equipment packs — carrying a pack means carrying its contents
// (official SRD list). Any pack name found in an inventory expands
// into the real items automatically, so starter kits and loot both
// unpack themselves into usable, trackable gear.
export const PACKS = {
  "Burglar's Pack": {
    cost: '16 gp',
    contents: [
      ['Backpack', 1], ['Ball Bearings (bag of 1000)', 1], ['String (10 feet)', 1],
      ['Bell', 1], ['Candle', 5], ['Crowbar', 1], ['Hammer', 1], ['Piton (10)', 1],
      ['Lantern (hooded)', 1], ['Oil (flask)', 2], ['Rations (1 day)', 5],
      ['Tinderbox', 1], ['Waterskin', 1], ['Rope, hempen (50 feet)', 1]
    ]
  },
  "Diplomat's Pack": {
    cost: '39 gp',
    contents: [
      ['Chest', 1], ['Case (map or scroll)', 2], ['Clothes (fine)', 1],
      ['Ink (1 ounce bottle)', 1], ['Ink Pen', 1], ['Lamp', 1], ['Oil (flask)', 2],
      ['Paper (one sheet)', 5], ['Perfume (vial)', 1], ['Sealing Wax', 1], ['Soap', 1]
    ]
  },
  "Dungeoneer's Pack": {
    cost: '12 gp',
    contents: [
      ['Backpack', 1], ['Crowbar', 1], ['Hammer', 1], ['Piton (10)', 1],
      ['Torch', 10], ['Tinderbox', 1], ['Rations (1 day)', 10], ['Waterskin', 1],
      ['Rope, hempen (50 feet)', 1]
    ]
  },
  "Entertainer's Pack": {
    cost: '40 gp',
    contents: [
      ['Backpack', 1], ['Bedroll', 1], ['Costume', 2], ['Candle', 5],
      ['Rations (1 day)', 5], ['Waterskin', 1], ['Disguise Kit', 1]
    ]
  },
  "Explorer's Pack": {
    cost: '10 gp',
    contents: [
      ['Backpack', 1], ['Bedroll', 1], ['Mess Kit', 1], ['Tinderbox', 1],
      ['Torch', 10], ['Rations (1 day)', 10], ['Waterskin', 1],
      ['Rope, hempen (50 feet)', 1]
    ]
  },
  "Priest's Pack": {
    cost: '19 gp',
    contents: [
      ['Backpack', 1], ['Blanket', 1], ['Candle', 10], ['Tinderbox', 1],
      ['Alms Box', 1], ['Block of Incense', 2], ['Censer', 1], ['Vestments', 1],
      ['Rations (1 day)', 2], ['Waterskin', 1]
    ]
  },
  "Scholar's Pack": {
    cost: '40 gp',
    contents: [
      ['Backpack', 1], ['Book of Lore', 1], ['Ink (1 ounce bottle)', 1],
      ['Ink Pen', 1], ['Parchment (one sheet)', 10], ['Bag of Sand', 1], ['Small Knife', 1]
    ]
  }
};

// Items whose count is a live use-tracker: ammunition (arrows fired)
// and rations (days of food eaten). Their chips show the count up
// front and the detail modal gives them big -/+ steppers.
export const isTrackedItem = (name) => !!AMMUNITION[name] || name === 'Rations (1 day)';

// Legacy starter-kit strings that predate the gear-table keys — they
// normalize onto the real items so they track and describe correctly.
const INVENTORY_ALIASES = {
  'Rations (5 days)': { name: 'Rations (1 day)', qty: 5 },
  'Torch (x4)': { name: 'Torch', qty: 4 },
  '50 ft hempen rope': { name: 'Rope, hempen (50 feet)', qty: 1 }
};

// Inventory entries are stacking items: { name, qty, important }.
// Ammo qty counts single units; everything else counts copies. Packs
// expand into their contents (SRD list) and legacy aliases map onto
// the real gear keys. String inventories migrate on the fly.
export function normalizeInventory(inv) {
  const items = [];
  const push = (name, qty, important, desc) => {
    const ex = items.find(m => m.name === name);
    if (ex) {
      ex.qty = (ex.qty || 1) + (qty || 1);
      if (desc && !ex.desc) ex.desc = desc;
    } else {
      items.push({ name, qty: qty || 1, important: !!important, desc: desc || null });
    }
  };
  for (const entry of inv || []) {
    const it = typeof entry === 'string'
      ? { name: entry, qty: AMMUNITION[entry] || 1, important: false }
      : entry;
    const alias = INVENTORY_ALIASES[it.name];
    if (alias) {
      push(alias.name, alias.qty, false, null);
    } else {
      const pack = PACKS[it.name];
      if (pack) {
        // A pack is its contents: unpack into the real, trackable items.
        for (const [n, q] of pack.contents) push(n, q, false, null);
      } else {
        push(it.name, it.qty, it.important, it.desc);
      }
    }
  }
  return items;
}
