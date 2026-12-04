// D&D 5e Player's Handbook Races Data
export const RACES = {
  human: {
    id: 'human',
    name: 'Human',
    tagline: 'Versatile, ambitious, and adaptable to any class or playstyle.',
    description: 'Humans are the most adaptable and ambitious people among the common races. Whatever drives them, humans are the innovators, the achievers, and the pioneers of the worlds.',
    abilityBonus: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 },
    speed: 30,
    size: 'Medium',
    languages: ['Common', 'One extra language of your choice'],
    traits: [
      {
        name: 'Versatility',
        description: 'You gain +1 to all six ability scores, making you well-suited for any class in the game. Your size is Medium and your speed is 30 feet.'
      },
      {
        name: 'Language',
        description: 'You gain one additional language of your choice, on top of Common.'
      },
      {
        name: 'Variant Human',
        description: 'Instead of the standard +1 to all six ability scores, increase two different ability scores by 1 each, gain proficiency in one skill of choice, and choose one feat (DM approval). Size, speed and languages remain the same as the standard Human.'
      }
    ],
    beginnerTip: 'Recommended if you want a well-balanced character or are still deciding on your exact playstyle. No weak stats!'
  },

  elf: {
    id: 'elf',
    name: 'Elf',
    tagline: 'Graceful, perceptive masters of magic, archery, and stealth.',
    description: 'Elves are a magical people of otherworldly grace, living in the world but not entirely part of it. They love nature and magic, art and artistry, music and poetry.',
    abilityBonus: { dex: 2 },
    speed: 30,
    size: 'Medium',
    languages: ['Common', 'Elvish'],
    traits: [
      {
        name: 'Darkvision',
        description: 'You can see in dim light within 60 feet as if it were bright light, and in darkness as if dim light (shades of gray).'
      },
      {
        name: 'Keen Senses',
        description: 'You have proficiency in the Perception skill.'
      },
      {
        name: 'Fey Ancestry',
        description: 'You have advantage on saving throws against being charmed, and magic cannot put you to sleep.'
      },
      {
        name: 'Trance',
        description: 'Elves don’t need to sleep. Instead, they meditate deeply for 4 hours a day to gain the same benefit as 8 hours of human sleep.'
      }
    ],
    subraces: [
      {
        id: 'high-elf',
        name: 'High Elf',
        description: 'A keen mind and mastery of at least the basics of arcane magic.',
        abilityBonus: { int: 1 },
        traits: [
          { name: 'Elf Weapon Training', description: 'Proficiency with longsword, shortsword, shortbow, and longbow.' },
          { name: 'Cantrip', description: 'You know one cantrip of your choice from the Wizard spell list (using Intelligence).' },
          { name: 'Extra Language', description: 'You can speak, read, and write one extra language of your choice.' }
        ],
        beginnerTip: 'Excellent for Wizards, Rogues, and Fighters who want a splash of magic and high dexterity.'
      },
      {
        id: 'wood-elf',
        name: 'Wood Elf',
        description: 'Keen senses and intuition, fleet of foot and stealthy in the woods.',
        abilityBonus: { wis: 1 },
        speed: 35,
        traits: [
          { name: 'Elf Weapon Training', description: 'Proficiency with longsword, shortsword, shortbow, and longbow.' },
          { name: 'Fleet of Foot', description: 'Your base walking speed increases to 35 feet.' },
          { name: 'Mask of the Wild', description: 'You can attempt to hide even when only lightly obscured by foliage, heavy rain, falling snow, mist, or similar natural phenomena.' }
        ],
        beginnerTip: 'The premiere choice for Rangers, Druids, Rogues, and Monks.'
      },
      {
        id: 'drow',
        name: 'Drow (Dark Elf)',
        description: 'Adapted to the subterranean Underdark with innate magical gifts.',
        abilityBonus: { cha: 1 },
        traits: [
          { name: 'Superior Darkvision', description: 'Darkvision range of 120 feet.' },
          { name: 'Sunlight Sensitivity', description: 'Disadvantage on attack rolls and Perception checks that rely on sight when you or your target are in direct sunlight.' },
          { name: 'Drow Magic', description: 'You know the Dancing Lights cantrip. At 3rd level, you can cast Faerie Fire once per day, and at 5th level you can cast Darkness once per day (Charisma is your spellcasting ability for these spells).' },
          { name: 'Drow Weapon Training', description: 'Proficiency with rapiers, shortswords, and hand crossbows.' }
        ],
        beginnerTip: 'High risk, high flavor! Incredible for Rogues, Warlocks, and Bards, but mind the sunlight.'
      }
    ]
  },

  dwarf: {
    id: 'dwarf',
    name: 'Dwarf',
    tagline: 'Tough, resilient warriors with ancient clan traditions.',
    description: 'Bold and hardy, dwarves are known as skilled warriors, miners, and workers of stone and metal. They stand stout and broad-shouldered.',
    abilityBonus: { con: 2 },
    speed: 25,
    size: 'Medium',
    languages: ['Common', 'Dwarvish'],
    traits: [
      {
        name: 'Darkvision',
        description: 'You can see in dim light within 60 feet as if it were bright light, and in darkness as if dim light.'
      },
      {
        name: 'Dwarven Resilience',
        description: 'You have advantage on saving throws against poison, and you have resistance against poison damage.'
      },
      {
        name: 'Dwarven Combat Training',
        description: 'Proficiency with the battleaxe, handaxe, throwing hammer, and warhammer.'
      },
      {
        name: 'Tool Proficiency',
        description: 'Proficiency with the artisan’s tools of your choice: smith’s tools, brewer’s supplies, or mason’s tools.'
      },
      {
        name: 'Stonecunning',
        description: 'Whenever you make an Intelligence (History) check about the origin of stonework, you count as proficient and add twice your proficiency bonus instead of the normal bonus.'
      },
      {
        name: 'Heavy Armor Mastery',
        description: 'Your speed is not reduced by wearing heavy armor.'
      }
    ],
    subraces: [
      {
        id: 'hill-dwarf',
        name: 'Hill Dwarf',
        description: 'Deep intuition and incredible physical fortitude.',
        abilityBonus: { wis: 1 },
        traits: [
          { name: 'Dwarven Toughness', description: 'Your hit point maximum increases by 1, and increases by 1 every time you gain a level.' }
        ],
        beginnerTip: 'Outstanding for Clerics and Druids, or any character who wants maximum survivability.'
      },
      {
        id: 'mountain-dwarf',
        name: 'Mountain Dwarf',
        description: 'Strong and rugged, accustomed to a difficult life in rugged terrain.',
        abilityBonus: { str: 2 },
        traits: [
          { name: 'Dwarven Armor Training', description: 'You have proficiency with light and medium armor.' }
        ],
        beginnerTip: 'Unbelievably good for Barbarians and Fighters, or spellcasters looking for armor proficiency.'
      }
    ]
  },

  halfling: {
    id: 'halfling',
    name: 'Halfling',
    tagline: 'Nimble, cheerful, and miraculously lucky.',
    description: 'The diminutive halflings survive in a world full of larger creatures by avoiding notice or, barring that, avoiding offense. Kind and curious, their luck is legendary.',
    abilityBonus: { dex: 2 },
    speed: 25,
    size: 'Small',
    languages: ['Common', 'Halfling'],
    traits: [
      {
        name: 'Lucky',
        description: 'When you roll a 1 on the d20 for an attack roll, ability check, or saving throw, you can reroll the die and must use the new roll!'
      },
      {
        name: 'Brave',
        description: 'You have advantage on saving throws against being frightened.'
      },
      {
        name: 'Halfling Nimbleness',
        description: 'You can move through the space of any creature that is of a size larger than yours.'
      }
    ],
    subraces: [
      {
        id: 'lightfoot',
        name: 'Lightfoot Halfling',
        description: 'Stealthy and charming, easily blending into crowds.',
        abilityBonus: { cha: 1 },
        traits: [
          { name: 'Naturally Stealthy', description: 'You can attempt to hide even when obscured only by a creature that is at least one size larger than you.' }
        ],
        beginnerTip: 'Super beginner friendly! Lucky saves you from embarrassing critical misses. Perfect for Rogues and Bards.'
      },
      {
        id: 'stout',
        name: 'Stout Halfling',
        description: 'Hardier than other halflings, rumored to have dwarven blood.',
        abilityBonus: { con: 1 },
        traits: [
          { name: 'Stout Resilience', description: 'Advantage on saving throws against poison, and resistance against poison damage.' }
        ],
        beginnerTip: 'Great choice for Fighters, Rangers, and Rogues who want extra durability and luck.'
      }
    ]
  },

  dragonborn: {
    id: 'dragonborn',
    name: 'Dragonborn',
    tagline: 'Proud draconic humanoids with breath weapons and elemental resistance.',
    description: 'Born of dragons, dragonborn walk proudly through a world that greets them with fearful incomprehension. Shaped by draconic gods, their clans come before life itself.',
    abilityBonus: { str: 2, cha: 1 },
    speed: 30,
    size: 'Medium',
    languages: ['Common', 'Draconic'],
    traits: [
      {
        name: 'Draconic Ancestry',
        description: 'You have dragon ancestry (Black, Blue, Brass, Bronze, Copper, Gold, Green, Red, Silver, or White). Choose it during creation — it determines your breath weapon damage type, area, saving throw, and damage resistance.'
      },
      {
        name: 'Breath Weapon',
        description: 'You can exhale destructive energy as an action. The breath weapon deals 2d6 damage at levels 1-5, 3d6 at levels 6-10, 4d6 at levels 11-15, and 5d6 at levels 16-20. The area and saving throw are determined by your ancestry, and the saving throw DC = 8 + Constitution modifier + your proficiency bonus. Recharges on a short or long rest.'
      },
      {
        name: 'Damage Resistance',
        description: 'You have resistance to the damage type associated with your draconic ancestry.'
      }
    ],
    // The ten PHB draconic ancestries. Ancestry grants no ability score
    // differences — it sets your breath weapon (damage type, area, and
    // save) and your damage resistance. Modeled as subraces so the
    // Quick Create picker, the sheet header, and the Features tab all
    // pick them up automatically.
    subraces: [
      {
        id: 'black-dragonborn',
        name: 'Black Dragonborn',
        description: 'Scales like a swamp-black dragon; acid breath and a patient, cunning temperament.',
        traits: [
          { name: 'Breath Weapon (Acid)', description: 'Exhale a 5-by-30-foot line of acid. Each creature in the line makes a Dexterity save (DC 8 + your Con modifier + proficiency) taking 2d6 acid damage, half on a success. The damage rises to 3d6 at level 6, 4d6 at level 11, and 5d6 at level 16. Recharges on a short or long rest.' },
          { name: 'Acid Resistance', description: 'You have resistance to acid damage.' }
        ],
        beginnerTip: 'Acid is one of the least-resisted damage types in the game, so your breath stays useful against almost everything. The line shape is perfect for corridors and hallways.'
      },
      {
        id: 'blue-dragonborn',
        name: 'Blue Dragonborn',
        description: 'Blue-scaled with crackling lightning breath; proud and territorial, like desert-dwelling blue dragons.',
        traits: [
          { name: 'Breath Weapon (Lightning)', description: 'Exhale a 5-by-30-foot line of lightning. Each creature in the line makes a Dexterity save (DC 8 + your Con modifier + proficiency) taking 2d6 lightning damage, half on a success. The damage rises to 3d6 at level 6, 4d6 at level 11, and 5d6 at level 16. Recharges on a short or long rest.' },
          { name: 'Lightning Resistance', description: 'You have resistance to lightning damage.' }
        ],
        beginnerTip: 'Lightning is rarely resisted at low levels, and the long line shape punishes enemies who march in a row.'
      },
      {
        id: 'brass-dragonborn',
        name: 'Brass Dragonborn',
        description: 'Brilliant brass scales and fire breath; famously talkative, inquisitive, and eager to make friends.',
        traits: [
          { name: 'Breath Weapon (Fire)', description: 'Exhale a 5-by-30-foot line of fire. Each creature in the line makes a Dexterity save (DC 8 + your Con modifier + proficiency) taking 2d6 fire damage, half on a success. The damage rises to 3d6 at level 6, 4d6 at level 11, and 5d6 at level 16. Recharges on a short or long rest.' },
          { name: 'Fire Resistance', description: 'You have resistance to fire damage.' }
        ],
        beginnerTip: 'The most social of dragonkind — great for talkative heroes. Fire is iconic, though more monsters resist it at higher levels.'
      },
      {
        id: 'bronze-dragonborn',
        name: 'Bronze Dragonborn',
        description: 'Bronze-scaled storm breathers; champions of coastal folk who love battle stories and hate cruelty.',
        traits: [
          { name: 'Breath Weapon (Lightning)', description: 'Exhale a 5-by-30-foot line of lightning. Each creature in the line makes a Dexterity save (DC 8 + your Con modifier + proficiency) taking 2d6 lightning damage, half on a success. The damage rises to 3d6 at level 6, 4d6 at level 11, and 5d6 at level 16. Recharges on a short or long rest.' },
          { name: 'Lightning Resistance', description: 'You have resistance to lightning damage.' }
        ],
        beginnerTip: 'Lightning line breath plus the friendliest metallic temperament — perfect for a heroic, story-loving adventurer.'
      },
      {
        id: 'copper-dragonborn',
        name: 'Copper Dragonborn',
        description: 'Copper scales with acid breath; incorrigible pranksters with a good heart underneath the jokes.',
        traits: [
          { name: 'Breath Weapon (Acid)', description: 'Exhale a 5-by-30-foot line of acid. Each creature in the line makes a Dexterity save (DC 8 + your Con modifier + proficiency) taking 2d6 acid damage, half on a success. The damage rises to 3d6 at level 6, 4d6 at level 11, and 5d6 at level 16. Recharges on a short or long rest.' },
          { name: 'Acid Resistance', description: 'You have resistance to acid damage.' }
        ],
        beginnerTip: 'Acid breath that almost nothing resists, plus a prankster personality — a joy to roleplay in social games.'
      },
      {
        id: 'gold-dragonborn',
        name: 'Gold Dragonborn',
        description: 'Gleaming gold scales and dragonfire; the wisest and most noble ancestry, dedicated to justice.',
        traits: [
          { name: 'Breath Weapon (Fire)', description: 'Exhale a 15-foot cone of fire. Each creature in the cone makes a Dexterity save (DC 8 + your Con modifier + proficiency) taking 2d6 fire damage, half on a success. The damage rises to 3d6 at level 6, 4d6 at level 11, and 5d6 at level 16. Recharges on a short or long rest.' },
          { name: 'Fire Resistance', description: 'You have resistance to fire damage.' }
        ],
        beginnerTip: 'The noblest ancestry — a wide cone of fire, perfect when enemies swarm around you. The classic Paladin dragonborn.'
      },
      {
        id: 'green-dragonborn',
        name: 'Green Dragonborn',
        description: 'Emerald scales and poisonous breath; clever and subtle, like forest-dwelling green dragons.',
        traits: [
          { name: 'Breath Weapon (Poison)', description: 'Exhale a 15-foot cone of poison gas. Each creature in the cone makes a Constitution save (DC 8 + your Con modifier + proficiency) taking 2d6 poison damage, half on a success. The damage rises to 3d6 at level 6, 4d6 at level 11, and 5d6 at level 16. Recharges on a short or long rest.' },
          { name: 'Poison Resistance', description: 'You have resistance to poison damage.' }
        ],
        beginnerTip: 'The Constitution save trips up nimble rogues and wizards. One warning: undead, constructs, and many monsters are immune to poison.'
      },
      {
        id: 'red-dragonborn',
        name: 'Red Dragonborn',
        description: 'Scarlet scales and roaring fire; bold, passionate, and burning with ambition — the archetypal dragon.',
        traits: [
          { name: 'Breath Weapon (Fire)', description: 'Exhale a 15-foot cone of fire. Each creature in the cone makes a Dexterity save (DC 8 + your Con modifier + proficiency) taking 2d6 fire damage, half on a success. The damage rises to 3d6 at level 6, 4d6 at level 11, and 5d6 at level 16. Recharges on a short or long rest.' },
          { name: 'Fire Resistance', description: 'You have resistance to fire damage.' }
        ],
        beginnerTip: 'The classic dragon — a roaring cone of fire. Iconic and devastating; fire-resistant monsters do appear more at high levels.'
      },
      {
        id: 'silver-dragonborn',
        name: 'Silver Dragonborn',
        description: 'Silver-scaled frost breathers; graceful, honorable, and kind, beloved like their metallic kin.',
        traits: [
          { name: 'Breath Weapon (Cold)', description: 'Exhale a 15-foot cone of frost. Each creature in the cone makes a Constitution save (DC 8 + your Con modifier + proficiency) taking 2d6 cold damage, half on a success. The damage rises to 3d6 at level 6, 4d6 at level 11, and 5d6 at level 16. Recharges on a short or long rest.' },
          { name: 'Cold Resistance', description: 'You have resistance to cold damage.' }
        ],
        beginnerTip: 'A cold cone with a Constitution save — cold is resisted less often than fire, so your breath stays relevant longer.'
      },
      {
        id: 'white-dragonborn',
        name: 'White Dragonborn',
        description: 'Ice-white scales and freezing breath; hardy arctic survivors with a predatory instinct.',
        traits: [
          { name: 'Breath Weapon (Cold)', description: 'Exhale a 15-foot cone of frost. Each creature in the cone makes a Constitution save (DC 8 + your Con modifier + proficiency) taking 2d6 cold damage, half on a success. The damage rises to 3d6 at level 6, 4d6 at level 11, and 5d6 at level 16. Recharges on a short or long rest.' },
          { name: 'Cold Resistance', description: 'You have resistance to cold damage.' }
        ],
        beginnerTip: 'Arctic hunter fantasy — the cold cone catches nimble enemies off guard. Great for a frosty wilderness survivor story.'
      }
    ],
    beginnerTip: 'Incredible for Paladins, Fighters, and Barbarians. The breath weapon gives you a built-in area-of-effect attack at Level 1!'
  },

  gnome: {
    id: 'gnome',
    name: 'Gnome',
    tagline: 'Inventive, enthusiastic geniuses resistant to magical influence.',
    description: 'A constant hum of busy activity pervades the warrens where gnomes form their close-knit communities. Gnomes take delight in life, enthusiastically embracing every new discovery.',
    abilityBonus: { int: 2 },
    speed: 25,
    size: 'Small',
    languages: ['Common', 'Gnomish'],
    traits: [
      {
        name: 'Darkvision',
        description: 'You can see in dim light within 60 feet as if it were bright light, and in darkness as if dim light.'
      },
      {
        name: 'Gnome Cunning',
        description: 'You have advantage on all Intelligence, Wisdom, and Charisma saving throws against magic! One of the strongest defenses in D&D.'
      }
    ],
    subraces: [
      {
        id: 'forest-gnome',
        name: 'Forest Gnome',
        description: 'A knack for illusion and quick stealth in nature.',
        abilityBonus: { dex: 1 },
        traits: [
          { name: 'Natural Illusionist', description: 'You know the Minor Illusion cantrip (using Intelligence).' },
          { name: 'Speak with Small Beasts', description: 'Through sounds and gestures, you can communicate simple ideas with Small or smaller beasts.' }
        ],
        beginnerTip: 'Ideal for Rogues, Wizards, and Rangers who love creative problem solving.'
      },
      {
        id: 'rock-gnome',
        name: 'Rock Gnome',
        description: 'Inventors and tinkers with deep knowledge of mechanical devices.',
        abilityBonus: { con: 1 },
        traits: [
          { name: 'Artificer’s Lore', description: 'Double proficiency bonus on History checks related to magic items, alchemical objects, or technological devices.' },
          { name: 'Tinker', description: 'Using artisan tools, you can craft a Tiny clockwork device - a clockwork toy, fire starter, or music box - with AC 5 and 1 HP. Creation takes 1 hour and 10 gp of materials; the device stops working after 24 hours unless you spend 1 hour repairing it. You can have up to three active devices.' }
        ],
        beginnerTip: 'Top-tier pick for Wizards and curious characters who love gadgets.'
      }
    ]
  },

  'half-elf': {
    id: 'half-elf',
    name: 'Half-Elf',
    tagline: 'Charming diplomats who combine human ambition with elven grace.',
    description: 'Walking in two worlds but truly belonging to neither, half-elves combine what some say are the best qualities of their elf and human parents: human curiosity, inventiveness, and ambition tempered by the refined senses and love of nature of elves.',
    abilityBonus: { cha: 2, anyChoiceCount: 2 }, // +2 CHA, +1 to two other stats
    speed: 30,
    size: 'Medium',
    languages: ['Common', 'Elvish', 'One extra language of your choice'],
    traits: [
      {
        name: 'Darkvision',
        description: 'You can see in dim light within 60 feet as if it were bright light, and in darkness as if dim light.'
      },
      {
        name: 'Fey Ancestry',
        description: 'You have advantage on saving throws against being charmed, and magic cannot put you to sleep.'
      },
      {
        name: 'Skill Versatility',
        description: 'You gain proficiency in two skills of your choice.'
      }
    ],
    beginnerTip: 'One of the absolute strongest beginner choices. Outstanding stat boosts and two bonus skills make them fantastic Bards, Paladins, Sorcerers, and Warlocks.'
  },

  'half-orc': {
    id: 'half-orc',
    name: 'Half-Orc',
    tagline: 'Savage, unstoppable warriors who refuse to stay down.',
    description: 'Whether united under the leadership of a mighty warlock or having fought to a standstill after years of conflict, orc and human communities sometimes form alliances. Half-orcs bear the strength and enduring vitality of orc heritage.',
    abilityBonus: { str: 2, con: 1 },
    speed: 30,
    size: 'Medium',
    languages: ['Common', 'Orc'],
    traits: [
      {
        name: 'Darkvision',
        description: 'You can see in dim light within 60 feet as if it were bright light, and in darkness as if dim light.'
      },
      {
        name: 'Menacing',
        description: 'You gain proficiency in the Intimidation skill.'
      },
      {
        name: 'Relentless Endurance',
        description: 'When you are reduced to 0 hit points but not killed outright, you can drop to 1 hit point instead! Recharges on a long rest.'
      },
      {
        name: 'Savage Attacks',
        description: 'When you score a critical hit with a melee weapon attack, you can roll one of the weapon’s damage dice one additional time and add it to the extra damage!'
      }
    ],
    beginnerTip: 'The ultimate beginner tank/fighter! Relentless Endurance forgives combat mistakes by keeping you alive at 1 HP.'
  },

  tiefling: {
    id: 'tiefling',
    name: 'Tiefling',
    tagline: 'Cunning outsiders bearing demonic heritage, fire resistance, and dark magic.',
    description: 'To be greeted with stares and whispers, to suffer violence and insult on the street, to see mistrust and fear in every eye: this is the lot of the tiefling. And to twist the knife, tieflings know that this is because a pact struck generations ago infused the essence of Asmodeus into their bloodline.',
    abilityBonus: { cha: 2, int: 1 },
    speed: 30,
    size: 'Medium',
    languages: ['Common', 'Infernal'],
    traits: [
      {
        name: 'Darkvision',
        description: 'You can see in dim light within 60 feet as if it were bright light, and in darkness as if dim light.'
      },
      {
        name: 'Hellish Resistance',
        description: 'You have resistance to fire damage (one of the most common damage types in D&D!).'
      },
      {
        name: 'Infernal Legacy',
        description: 'You know the Thaumaturgy cantrip. At 3rd level, you can cast Hellish Rebuke once per long rest as a 2nd-level spell (Charisma). At 5th level, you can cast Darkness once per long rest (Charisma). Charisma is the spellcasting ability for your Infernal Legacy spells.'
      }
    ],
    beginnerTip: 'Super stylish and powerful! Fire resistance is game-saving, and innate magic gives you great utility as a Warlock, Sorcerer, Bard, or Wizard.'
  }
};
