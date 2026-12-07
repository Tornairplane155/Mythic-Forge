// D&D 5e Player's Handbook Subclasses for Levels 1 to 3
export const SUBCLASSES = {
  fighter: [
    {
      id: 'champion',
      classId: 'fighter',
      name: 'Champion',
      tagline: 'Deadly physical power, crits on 19-20!',
      description: 'The archetypal Champion focuses on the development of raw physical power honed to deadly perfection. Those who model themselves on this archetype combine rigorous training with physical excellence.',
      featuresLevel3: [
        {
          name: 'Improved Critical',
          description: 'Your weapon attacks score a critical hit on a roll of 19 or 20 on the d20, doubling your chances of landing a devastating critical hit!'
        }
      ],
      beginnerTip: 'The simplest and most satisfying fighter subclass. No extra resources to track—just roll attacks and smile whenever you roll a 19 or 20!'
    },
    {
      id: 'battle-master',
      classId: 'fighter',
      name: 'Battle Master',
      tagline: 'Tactical genius with combat maneuvers and superiority dice.',
      description: 'Battle Masters view martial combat as an academic field. They study maneuvers to control enemies, trip foes, and boost ally attacks.',
      featuresLevel3: [
        {
          name: 'Combat Superiority (4d8)',
          description: 'You gain four Superiority Dice (d8s) that recharge on a short or long rest to fuel maneuvers like Trip Attack, Menacing Attack, and Riposte.'
        },
        {
          name: 'Student of War',
          description: "Gain proficiency with one type of artisan's tools of your choice."
        }
      ],
      beginnerTip: 'Great if you like tactical choices and battlefield control, giving you a toolkit of special combat moves.'
    },
    {
      id: 'eldritch-knight',
      classId: 'fighter',
      name: 'Eldritch Knight',
      tagline: 'Combine martial mastery with abjuration and evocation magic.',
      description: 'The archetypal Eldritch Knight combines the martial mastery common to all fighters with a careful study of magic. They cast spells to protect themselves and blast foes.',
      featuresLevel3: [
        {
          name: 'Spellcasting',
          description: 'You augment your martial prowess with the ability to cast wizard spells of abjuration and evocation.'
        },
        {
          name: 'Weapon Bond',
          description: 'Bond with up to two weapons. You cannot be disarmed of them unless incapacitated, and you can summon them to your hand as a bonus action from anywhere on the same plane.'
        }
      ],
      featuresByLevel: {
        7: [{ name: 'War Magic', description: 'When you use your action to cast a cantrip, you can make one weapon attack as a bonus action.' }],
        10: [{ name: 'Eldritch Strike', description: 'When you hit a creature with a weapon attack, that creature has disadvantage on the next saving throw it makes against a spell you cast before the end of your next turn.' }],
        15: [{ name: 'Arcane Charge', description: 'When you use Action Surge, you can teleport up to 30 feet to an unoccupied space you can see before or after the additional action.' }],
        18: [{ name: 'Improved War Magic', description: 'When you use your action to cast a spell, you can make one weapon attack as a bonus action.' }]
      },
      beginnerTip: 'Cast Shield to reach unbeatable AC, and blast with Fire Bolt when out of reach.'
    }
  ],

  barbarian: [
    {
      id: 'berserker',
      classId: 'barbarian',
      name: 'Path of the Berserker',
      tagline: 'Channel unrelenting fury into extra attacks.',
      description: 'For some barbarians, rage is a means to an end—that end being violence. As you enter the berserker’s rage, you thrill in the chaos of battle, heedless of your own well-being.',
      featuresLevel3: [
        {
          name: 'Frenzy',
          description: 'When you rage, you can go into a frenzy. For the duration of your rage, you can make a single melee weapon attack as a bonus action on each of your turns!'
        }
      ],
      beginnerTip: 'Delivers maximum offense with guaranteed bonus action attacks during rage.'
    },
    {
      id: 'totem-warrior',
      classId: 'barbarian',
      name: 'Path of the Totem Warrior',
      tagline: 'Spirit beasts grant unmatched resistance.',
      description: 'The Path of the Totem Warrior is a spiritual journey. You accept a spirit animal as your guide, protector, and inspiration.',
      featuresLevel3: [
        {
          name: 'Totem Spirit: Bear',
          description: 'While raging, you have resistance to ALL damage types except psychic damage! You become an indestructible wall of health.'
        },
        {
          name: 'Spirit Seeker',
          description: 'You can cast Beast Sense and Speak with Animals as rituals.'
        }
      ],
      beginnerTip: 'The Bear Totem makes you virtually impossible to take down. Outstanding beginner tank.'
    }
  ],

  rogue: [
    {
      id: 'thief',
      classId: 'rogue',
      name: 'Thief',
      tagline: 'Acrobatic agility, climbing, and fast hands.',
      description: 'You hone your skills in the larcenous arts. Burglars, bandits, and pickpockets, Thieves are nimble infiltrators who use tools and environments swiftly.',
      featuresLevel3: [
        {
          name: 'Fast Hands',
          description: 'You can use the bonus action granted by your Cunning Action to make a Sleight of Hand check, use your thieves’ tools to disarm a trap or open a lock, or take the Use an Object action.'
        },
        {
          name: 'Second-Story Work',
          description: 'Climbing no longer costs you extra movement, and you gain a bonus to running high/long jumps.'
        }
      ],
      beginnerTip: 'Straightforward, agile, and lets you use items, potions, and caltrops quickly in combat.'
    },
    {
      id: 'assassin',
      classId: 'rogue',
      name: 'Assassin',
      tagline: 'Deadly ambushes with guaranteed critical hits.',
      description: 'You focus your training on the grim art of death. Those who adhere to this archetype are killers, bounty hunters, and spies.',
      featuresLevel3: [
        {
          name: 'Assassinate',
          description: 'You have advantage on attack rolls against any creature that hasn’t taken a turn in combat yet. In addition, any hit you score against a creature that is surprised is a critical hit!'
        },
        {
          name: 'Bonus Proficiencies',
          description: 'Gain proficiency with the disguise kit and the poisoner’s kit.'
        }
      ],
      beginnerTip: 'Massive opening round damage when initiating combat from stealth.'
    },
    {
      id: 'arcane-trickster',
      classId: 'rogue',
      name: 'Arcane Trickster',
      tagline: 'Enchantment and illusion magic with an invisible Mage Hand.',
      description: 'Arcane Tricksters enhance their stealth and agility with magic, learning tricks of enchantment and illusion to distract foes and pick locks from afar.',
      featuresLevel3: [
        {
          name: 'Spellcasting',
          description: 'You cast wizard spells powered by Intelligence, focusing on enchantment and illusion.'
        },
        {
          name: 'Mage Hand Legerdemain',
          description: 'When you cast Mage Hand, you can make the spectral hand invisible, and you can use it to pick locks, disarm traps, or stow/retrieve items from a creature.'
        }
      ],
      featuresByLevel: {
        9: [{ name: 'Magical Ambush', description: 'If you are hidden from a creature when you cast a spell on it, the creature has disadvantage on any saving throw it makes against the spell this turn.' }],
        13: [{ name: 'Versatile Trickster', description: 'You can use a bonus action to direct your Mage Hand to distract a creature within 5 feet of it, gaining advantage on attack rolls against it until end of turn!' }],
        17: [{ name: 'Spell Thief', description: 'Immediately after a creature casts a spell that targets you or includes you in its area, use your reaction to force the creature to make a save; on a failure, you negate the spell and steal the ability to cast it for 8 hours!' }]
      },
      beginnerTip: 'Use your invisible Mage Hand to trigger traps and steal items from 30 feet away safely.'
    }
  ],

  cleric: [
    {
      id: 'life-domain',
      classId: 'cleric',
      name: 'Life Domain',
      tagline: 'Heavy armor and amplified healing powers.',
      description: 'The Life domain focuses on the vibrant positive energy that sustains all life. Clerics of life deities are masters of preserving their companions.',
      featuresLevel1: [
        {
          name: 'Bonus Proficiency',
          description: 'You gain proficiency with heavy armor.'
        },
        {
          name: 'Disciple of Life',
          description: 'Whenever you use a spell of 1st level or higher to restore hit points, the creature regains additional hit points equal to 2 + the spell’s level!'
        }
      ],
      featuresLevel2: [
        {
          name: 'Channel Divinity: Preserve Life',
          description: 'As an action, restore hit points equal to 5 × your cleric level divided among injured allies within 30 feet (up to half their max HP).'
        }
      ],
      domainSpells: ['Bless', 'Cure Wounds', 'Lesser Restoration', 'Spiritual Weapon'],
      beginnerTip: 'The #1 recommended domain for new Cleric players. Heavy armor keeps you safe, and your healing is unmatched.'
    },
    {
      id: 'light-domain',
      classId: 'cleric',
      name: 'Light Domain',
      tagline: 'Radiant fire, blinding flashes, and blasting.',
      description: 'Gods of light promote the ideals of truth, vigilance, and beauty. Light clerics wield brilliant radiant energy and fire spells.',
      featuresLevel1: [
        {
          name: 'Bonus Cantrip',
          description: 'You gain the Light cantrip if you don’t already know it.'
        },
        {
          name: 'Warding Flare',
          description: 'When you are attacked by a visible creature within 30 feet, you can use your reaction to impose disadvantage on the attack roll with a flash of light!'
        }
      ],
      featuresLevel2: [
        {
          name: 'Channel Divinity: Radiance of the Dawn',
          description: 'Dispel magical darkness and deal 2d10 + cleric level radiant damage to all hostile creatures within 30 feet (CON save for half).'
        }
      ],
      domainSpells: ['Burning Hands', 'Faerie Fire', 'Flaming Sphere', 'Scorching Ray'],
      beginnerTip: 'Play this if you want to be a holy blaster who shoots beams of sunlight and fiery explosions.'
    },
    {
      id: 'war-domain',
      classId: 'cleric',
      name: 'War Domain',
      tagline: 'Martial weapons, heavy armor, and bonus melee attacks.',
      description: 'War gods watch over warriors and reward them for great feats of bravery. War clerics stand boldly on the front line alongside paladins and fighters.',
      featuresLevel1: [
        {
          name: 'Bonus Proficiencies',
          description: 'You gain proficiency with martial weapons and heavy armor.'
        },
        {
          name: 'War Priest',
          description: 'When you use the Attack action, you can make one weapon attack as a bonus action (Wisdom modifier times per long rest).'
        }
      ],
      featuresLevel2: [
        {
          name: 'Channel Divinity: Guided Strike',
          description: 'When you make an attack roll, you can gain a +10 bonus to the roll!'
        }
      ],
      domainSpells: ['Divine Favor', 'Shield of Faith', 'Magic Weapon', 'Spiritual Weapon'],
      beginnerTip: 'Great if you want a battle-priest with heavy armor, big warhammers, and clutch attack boosts.'
    }
  ],

  wizard: [
    {
      id: 'evocation',
      classId: 'wizard',
      name: 'School of Evocation',
      tagline: 'Destructive energy spells that protect your allies.',
      description: 'You focus your study on magic that creates powerful elemental effects such as bitter cold, searing flame, rolling thunder, and crackling lightning.',
      featuresLevel2: [
        {
          name: 'Evocation Savant',
          description: 'The gold and time you must spend to copy an evocation spell into your spellbook is halved.'
        },
        {
          name: 'Sculpt Spells',
          description: 'When you cast an evocation spell that affects other creatures you can see, you can choose a number of them equal to 1 + spell level. The chosen creatures automatically succeed on their saving throws and take NO damage if they would normally take half!'
        }
      ],
      beginnerTip: 'Sculpt Spells is a lifesaver! You never have to worry about accidentally blasting your own party members with area spells.'
    },
    {
      id: 'abjuration',
      classId: 'wizard',
      name: 'School of Abjuration',
      tagline: 'Protective wards and magical shields.',
      description: 'The School of Abjuration emphasizes magic that blocks, banishes, or protects. Abjurers are master defenders against enemy spells and attacks.',
      featuresLevel2: [
        {
          name: 'Abjuration Savant',
          description: 'The gold and time you must spend to copy an abjuration spell into your spellbook is halved.'
        },
        {
          name: 'Arcane Ward',
          description: 'When you cast an abjuration spell of 1st level or higher, you create a magical ward with HP equal to 2 × wizard level + INT modifier that absorbs damage before your own HP!'
        }
      ],
      beginnerTip: 'Gives the squishy wizard a personal forcefield that recharges whenever you cast Mage Armor or Shield.'
    },
    {
      id: 'conjuration',
      classId: 'wizard',
      name: 'School of Conjuration',
      tagline: 'Summon creatures and create objects from thin air.',
      description: 'The School of Conjuration focuses on magic that transports creatures and objects, and summons things into being. Conjurers are the masters of "make it appear".',
      featuresLevel2: [
        {
          name: 'Conjuration Savant',
          description: 'The gold and time you must spend to copy a conjuration spell into your spellbook is halved.'
        },
        {
          name: 'Minor Conjuration',
          description: 'As an action, conjure a nonmagical object you can see in your hand or on the ground in an unoccupied space: no larger than 3 feet on a side, weighing at most 10 pounds, and glowing faintly. It lasts 1 hour (or until it takes or deals damage). Perfect for keys, tools, or rope on demand!'
        }
      ],
      beginnerTip: 'Need a key? A ladder? A shovel? Minor Conjuration makes it appear for an hour. Fantastic creative freedom for problem-solving outside combat.'
    },
    {
      id: 'divination',
      classId: 'wizard',
      name: 'School of Divination',
      tagline: 'See the future and bend fate itself.',
      description: 'The School of Divination studies magic that reveals secrets, glimpses the future, and uncovers hidden things. Diviners know what is coming before it arrives.',
      featuresLevel2: [
        {
          name: 'Divination Savant',
          description: 'The gold and time you must spend to copy a divination spell into your spellbook is halved.'
        },
        {
          name: 'Portent',
          description: 'After each long rest, roll two d20s and record them. You can replace ANY attack roll, saving throw, or ability check (yours or a creature you can see) with one of those rolls. One die per use, once each. A natural 20 stored up means a guaranteed critical hit for you — or a guaranteed failure for a boss monster!'
        }
      ],
      beginnerTip: 'Portent is widely considered one of the strongest features in all of D&D: you decide the outcome of critical moments instead of the dice.'
    },
    {
      id: 'enchantment',
      classId: 'wizard',
      name: 'School of Enchantment',
      tagline: 'Charm and control the minds of others.',
      description: 'The School of Enchantment weaves magic that beguiles, charms, and commands. Enchanters turn enemies into friends and friends into loyal agents.',
      featuresLevel2: [
        {
          name: 'Enchantment Savant',
          description: 'The gold and time you must spend to copy an enchantment spell into your spellbook is halved.'
        },
        {
          name: 'Hypnotic Gaze',
          description: 'As an action, lock eyes with a creature within 5 feet: it must succeed on a Wisdom save against your spell save DC or be charmed until the end of your next turn (speed 0, incapacitated). You can repeat this each turn while it lasts, but the creature is immune to it again for a day once it resists or the charm breaks.'
        }
      ],
      beginnerTip: 'A powerful social and control tool: neutralize one enemy per turn while your party handles the rest. Pairs beautifully with Charm Person and Sleep.'
    },
    {
      id: 'illusion',
      classId: 'wizard',
      name: 'School of Illusion',
      tagline: 'Deceive the senses with masterful phantasms.',
      description: 'The School of Illusion crafts impossible deceptions: images, sounds, and sensations so real they fool the mind itself. Illusionists win fights before they start.',
      featuresLevel2: [
        {
          name: 'Illusion Savant',
          description: 'The gold and time you must spend to copy an illusion spell into your spellbook is halved.'
        },
        {
          name: 'Improved Minor Illusion',
          description: 'You learn Minor Illusion for free (or another wizard cantrip if you already know it). When you cast Minor Illusion, you can create BOTH an image and a sound with a single casting.'
        }
      ],
      beginnerTip: 'Double-effect illusions open doors: a fake voice AND a fake guard, a shadow AND footsteps. The most creative school in the game.'
    },
    {
      id: 'necromancy',
      classId: 'wizard',
      name: 'School of Necromancy',
      tagline: 'Drain life from foes and raise the undead.',
      description: 'The School of Necromancy explores the cosmic forces of life, death, and undeath. Necromancers drain vitality from enemies and command minions of the grave.',
      featuresLevel2: [
        {
          name: 'Necromancy Savant',
          description: 'The gold and time you must spend to copy a necromancy spell into your spellbook is halved.'
        },
        {
          name: 'Grim Harvest',
          description: 'Once per turn, when you kill one or more creatures with a spell of 1st level or higher, you regain hit points equal to twice the spell\'s level (three times if it\'s a necromancy spell). Kills literally heal you!'
        }
      ],
      beginnerTip: 'Self-healing while blasting: every kill tops you back up. Later levels raise undead servants too, if that\'s your style.'
    },
    {
      id: 'transmutation',
      classId: 'wizard',
      name: 'School of Transmutation',
      tagline: 'Reshape matter itself.',
      description: 'The School of Transmutation studies magic that changes the properties of creatures and objects. Transmuters turn lead into gold, and stone into mud.',
      featuresLevel2: [
        {
          name: 'Transmutation Savant',
          description: 'The gold and time you must spend to copy a transmutation spell into your spellbook is halved.'
        },
        {
          name: 'Minor Alchemy',
          description: 'Perform a special alchemical procedure on wood, stone (not gemstone), iron, copper, or silver to transform it into another of those materials. Every 10 minutes transforms up to 1 cubic foot; it reverts after 1 hour or when you lose concentration. Turn a wooden door into iron, or a stone wall into mud!'
        }
      ],
      beginnerTip: 'Turn a wooden chest into iron before a fight, or a stone wall into soft mud to tunnel through. Wonderfully flexible utility.'
    }
  ],

  paladin: [
    {
      id: 'oath-of-devotion',
      classId: 'paladin',
      name: 'Oath of Devotion',
      tagline: 'The classic holy knight of justice and virtue.',
      description: 'The Oath of Devotion binds a paladin to the loftiest ideals of justice, virtue, and order. These paladins meet the ideal of the knight in shining armor.',
      featuresLevel3: [
        {
          name: 'Sacred Weapon',
          description: 'Channel Divinity as an action: your weapon glows with holy light, adding your Charisma modifier to attack rolls for 1 minute!'
        },
        {
          name: 'Turn the Unholy',
          description: 'Channel Divinity: force fiends and undead within 30 feet to flee.'
        }
      ],
      oathSpells: ['Protection from Evil and Good', 'Sanctuary'],
      beginnerTip: 'The quintessential paladin archetype. Sacred Weapon ensures you almost never miss with your Divine Smites.'
    },
    {
      id: 'oath-of-vengeance',
      classId: 'paladin',
      name: 'Oath of Vengeance',
      tagline: 'Relentless punisher of villains with guaranteed advantage.',
      description: 'A solemn commitment to punish those who have committed a grievous sin. When evil acts happen, these paladins hunt down the perpetrators.',
      featuresLevel3: [
        {
          name: 'Vow of Enmity',
          description: 'As a bonus action, gain advantage on attack rolls against one creature you can see within 10 feet for 1 minute! Incredible for landing critical smites.'
        },
        {
          name: 'Abjure Enemy',
          description: 'Channel Divinity: frighten a foe and reduce its speed to 0.'
        }
      ],
      oathSpells: ['Bane', "Hunter's Mark"],
      beginnerTip: 'Super offensive and exciting. Vow of Enmity gives you continuous advantage against boss monsters!'
    },
    {
      id: 'oath-of-the-ancients',
      classId: 'paladin',
      name: 'Oath of the Ancients',
      tagline: 'Fey knight of light and nature, halves spell damage!',
      description: 'The Oath of the Ancients is as old as the race of elves. Paladins who swear this oath love the beautiful and life-affirming things of the world.',
      featuresLevel3: [
        {
          name: 'Nature\'s Wrath',
          description: 'Channel Divinity: As an action, cause spectral vines to reach up and restrain an enemy within 10 feet.'
        },
        {
          name: 'Turn the Faithless',
          description: 'Channel Divinity: Turn fey and fiends within 30 feet on a failed Wisdom saving throw.'
        }
      ],
      featuresByLevel: {
        7: [{ name: 'Aura of Warding', description: 'You and friendly creatures within 10 feet have resistance to damage from spells while you are conscious!' }],
        15: [{ name: 'Undying Sentinel', description: 'When reduced to 0 HP without dying outright, drop to 1 HP instead (1/long rest). You also suffer no drawbacks of old age.' }],
        20: [{ name: 'Elder Champion', description: 'As an action, transform into an avatar of nature for 1 minute: regain 10 HP at start of each turn, cast paladin spells as a bonus action, and enemies within 10 ft have disadvantage vs your spells!' }]
      },
      oathSpells: ['Ensnaring Strike', 'Speak with Animals', 'Moonbeam', 'Misty Step', 'Plant Growth', 'Protection from Energy', 'Ice Storm', 'Stoneskin', 'Commune with Nature', 'Tree Stride'],
      beginnerTip: 'Aura of Warding at level 7 cuts all incoming spell damage in half for you and your whole party!'
    }
  ],

  bard: [
    {
      id: 'college-of-lore',
      classId: 'bard',
      name: 'College of Lore',
      tagline: 'Master of all skills, cutting insults, and stolen magic.',
      description: 'Bards of the College of Lore know something about most everything, collecting bits of knowledge from sources as varied as scholarly tomes and peasant tales.',
      featuresLevel3: [
        {
          name: 'Bonus Proficiencies',
          description: 'You gain proficiency with three additional skills of your choice!'
        },
        {
          name: 'Cutting Words',
          description: 'When a creature within 60 feet makes an attack roll, ability check, or damage roll, you can use your reaction and expend one Bardic Inspiration die to subtract the number from their roll!'
        }
      ],
      beginnerTip: 'Cutting Words lets you insult an enemy so hard their attack misses an ally. Super fun and high utility.'
    },
    {
      id: 'college-of-valor',
      classId: 'bard',
      name: 'College of Valor',
      tagline: 'Warrior-poet with medium armor, shields, and combat inspiration.',
      description: 'Bards of the College of Valor are daring skalds whose tales keep alive the memory of great heroes of the past.',
      featuresLevel3: [
        {
          name: 'Bonus Proficiencies',
          description: 'You gain proficiency with medium armor, shields, and martial weapons.'
        },
        {
          name: 'Combat Inspiration',
          description: 'Allies can add your Bardic Inspiration die to weapon damage rolls or to their AC when attacked!'
        }
      ],
      beginnerTip: 'Turns your bard into a durable combatant who can stand right on the front lines.'
    }
  ],

  ranger: [
    {
      id: 'hunter',
      classId: 'ranger',
      name: 'Hunter',
      tagline: 'Extra damage against injured foes or hordes.',
      description: 'Emulating the Hunter archetype, you learn specialized fighting techniques for use against the most dire threats, from rampaging ogres to predatory beasts.',
      featuresLevel3: [
        {
          name: 'Colossus Slayer',
          description: 'Once per turn when you hit a creature with a weapon attack, the creature takes an extra 1d8 damage if it’s below its hit point maximum!'
        }
      ],
      beginnerTip: 'Simple, lethal, and applies on almost every turn since enemies are frequently injured.'
    },
    {
      id: 'beast-master',
      classId: 'ranger',
      name: 'Beast Master',
      tagline: 'Fight beside a loyal animal companion.',
      description: 'The Beast Master archetype is an archetype for those who see their adventuring career as a partnership with a magnificent animal.',
      featuresLevel3: [
        {
          name: "Ranger's Companion",
          description: 'You gain a beast companion that accompanies you on your adventures and is trained to fight alongside you. It obeys your commands in battle, and it can take the Dodge, Disengage, or Help action when you take the Attack action!'
        }
      ],
      beginnerTip: 'Great if you love animals — your companion scouts, hunts, and helps you in combat.'
    }
  ],

  warlock: [
    {
      id: 'the-fiend',
      classId: 'warlock',
      name: 'The Fiend',
      tagline: 'Hellfire magic that grants temporary HP on kills.',
      description: 'You have made a pact with a fiend from the lower planes of existence—a demon lord or archdevil. Their aims are evil, but the power they grant is immense.',
      featuresLevel1: [
        {
          name: "Dark One's Blessing",
          description: 'When you reduce a hostile creature to 0 hit points, you gain temporary hit points equal to your Charisma modifier + your warlock level!'
        }
      ],
      patronSpells: ['Burning Hands', 'Command', 'Blindness/Deafness', 'Scorching Ray'],
      beginnerTip: 'Great survivability. Slaying minor enemies keeps your temporary HP buffer filled throughout combat.'
    },
    {
      id: 'the-archfey',
      classId: 'warlock',
      name: 'The Archfey',
      tagline: 'Illusions, enchantment, and charm magic.',
      description: 'Your patron is a noble of the fey, a lord or lady of legend with motivations that are often inscrutable, playful, and whimsical.',
      featuresLevel1: [
        {
          name: 'Fey Presence',
          description: 'As an action, cause each creature in a 10-foot cube originating from you to make a Wisdom save against your spell save DC or become charmed or frightened until the end of your next turn (1/rest).'
        }
      ],
      patronSpells: ['Faerie Fire', 'Sleep', 'Calm Emotions', 'Phantasmal Force'],
      beginnerTip: 'Fey Presence and Sleep provide fantastic crowd control at low levels.'
    },
    {
      id: 'the-great-old-one',
      classId: 'warlock',
      name: 'The Great Old One',
      tagline: 'Mind-bending telepathy and dreadful whispers.',
      description: 'Your patron is a mysterious entity whose nature is utterly foreign to the fabric of reality. It is prevent in your mind, bubbling ever in the background, in places where you wait in the hope of warding off its intrusions.',
      featuresLevel1: [
        {
          name: 'Awakened Mind',
          description: 'You can communicate telepathically with any creature you can see within 30 feet of you. It doesn’t need to understand your language, but must be able to understand at least one language!'
        },
        {
          name: 'Entropic Ward',
          description: 'You can use your reaction to impose disadvantage on an attack roll made against you. You can use this feature once per long rest!'
        }
      ],
      patronSpells: ['Dissonant Whispers', "Tasha's Caustic Brew", 'Hold Person', 'Hunger of Hadar'],
      beginnerTip: 'Telepathy and telepathic exploration. Entropic Ward saves you when an enemy would hit hard.'
    }
  ],

  // Pact Boons — Warlock level 3 choice (independent of patron).
  // Summoning a pact weapon (Blade), gaining a Book of Shadows (Tome),
  // or summoning a special familiar (Chain).
  // Kept in this module so wizard + level-up + sheet share one source.
  // eslint-disable-next-line no-unused-vars

  sorcerer: [
    {
      id: 'draconic-bloodline',
      classId: 'sorcerer',
      name: 'Draconic Bloodline',
      tagline: 'Dragon scales (AC 13+DEX) and extra health.',
      description: 'Your innate magic comes from draconic magic that was mingled with your blood or that of your ancestors.',
      featuresLevel1: [
        {
          name: 'Dragon Ancestor',
          description: 'Choose a dragon type (Red, Gold, Blue, White, etc.). You speak Draconic and double proficiency on Charisma checks with dragons.'
        },
        {
          name: 'Draconic Resilience',
          description: 'Your HP maximum increases by 1 for each sorcerer level. Additionally, dragon scales cover parts of your skin; while not wearing armor, your AC is 13 + your Dexterity modifier!'
        }
      ],
      beginnerTip: 'The easiest and most survivable sorcerer. You don’t need Mage Armor and you get extra HP every level!'
    },
    {
      id: 'wild-magic',
      classId: 'sorcerer',
      name: 'Wild Magic',
      tagline: 'Unpredictable, chaotic surges of wild power.',
      description: 'Your innate magic comes from the wild forces of chaos that underlie the order of creation.',
      featuresLevel1: [
        {
          name: 'Wild Magic Surge',
          description: 'Whenever you cast a sorcerer spell of 1st level or higher, the DM can have you roll a d20. On a 1, roll on the Wild Magic Surge table to create a random magical effect!'
        },
        {
          name: 'Tides of Chaos',
          description: 'Gain advantage on one attack roll, ability check, or saving throw. Recharges on a long rest (or after a Wild Magic surge).'
        }
      ],
      beginnerTip: 'Hilarious and chaotic. Perfect for players who love unpredictable and memorable game moments.'
    }
  ],

  druid: [
    {
      id: 'circle-of-the-moon',
      classId: 'druid',
      name: 'Circle of the Moon',
      tagline: 'Bonus action Wild Shape into formidable combat beasts.',
      description: 'Druids of the Circle of the Moon are fierce guardians of the wilds. Their order gathers under the full moon to share news and trade warnings.',
      featuresLevel2: [
        {
          name: 'Combat Wild Shape',
          description: 'You can use Wild Shape on your turn as a BONUS action rather than an action! Additionally, you can expend a spell slot to heal 1d8 HP per slot level while in beast form.'
        },
        {
          name: 'Circle Forms',
          description: 'You can transform into much more dangerous beasts (CR 1 at level 2, such as a Brown Bear or Dire Wolf)!'
        }
      ],
      beginnerTip: 'One of the strongest level 2-3 characters in the entire game. Brown Bear gives you 34 free HP and multiattack!'
    },
    {
      id: 'circle-of-the-land',
      classId: 'druid',
      name: 'Circle of the Land',
      tagline: 'Mystic nature spellcaster with arcane recovery.',
      description: 'The Circle of the Land is made up of mystics and sages who safeguard ancient knowledge and rites through a vast oral tradition.',
      featuresLevel2: [
        {
          name: 'Bonus Cantrip',
          description: 'You learn one additional druid cantrip of your choice.'
        },
        {
          name: 'Natural Recovery',
          description: 'During a short rest, you can regain expended spell slots with a combined level equal to half your druid level.'
        }
      ],
      beginnerTip: 'Pick this if you prefer casting nature spells and healing over turning into beasts.'
    }
  ],

  monk: [
    {
      id: 'way-of-the-open-hand',
      classId: 'monk',
      name: 'Way of the Open Hand',
      tagline: 'Ultimate martial artist: knock foes prone and push them back.',
      description: 'Monks of the Way of the Open Hand are the ultimate masters of martial arts combat, whether armed or unarmed.',
      featuresLevel3: [
        {
          name: 'Open Hand Technique',
          description: 'Whenever you hit a creature with one of the attacks granted by your Flurry of Blows, you can impose one of the following effects: knock it prone (DEX save), push it up to 15 feet away (STR save), or prevent it from taking reactions until the end of your next turn!'
        }
      ],
      beginnerTip: 'Super intuitive and satisfying. Knock enemies down so all your allies get advantage on melee attacks!'
    },
    {
      id: 'way-of-shadow',
      classId: 'monk',
      name: 'Way of Shadow',
      tagline: 'Ninja assassin wielding darkness and stealth magic.',
      description: 'Monks of the Way of Shadow follow a tradition that values stealth and subterfuge. These monks might be called ninjas or shadowdancers.',
      featuresLevel3: [
        {
          name: 'Shadow Arts',
          description: 'You can spend 2 Ki points to cast Darkness, Darkvision, Pass without Trace, or Silence without material components. You also gain the Minor Illusion cantrip!'
        }
      ],
      beginnerTip: 'Pass without Trace gives your whole team +10 to stealth checks. You will never get caught.'
    },
    {
      id: 'way-of-the-four-elements',
      classId: 'monk',
      name: 'Way of the Four Elements',
      tagline: 'Harness the elements with Ki to cast elemental disciplines.',
      description: 'You follow a monastic tradition that teaches you to harness the four elements. When you focus your ki, you align yourself with the forces of creation and bend the four elements to your will.',
      featuresLevel3: [
        {
          name: 'Disciple of the Elements',
          description: 'Learn elemental disciplines that harness the power of fire, water, earth, and air using Ki points.'
        },
        {
          name: 'Elemental Attunement',
          description: 'Create minor elemental effects: brief harmless sensory bursts of earth, fire, water, or wind.'
        }
      ],
      featuresByLevel: {
        6: [{ name: 'Elemental Disciplines (Level 6)', description: 'Learn one additional elemental discipline (such as Gong of the Summit or Clench of the North Wind).' }],
        11: [{ name: 'Elemental Disciplines (Level 11)', description: 'Learn one additional elemental discipline (such as Flames of the Phoenix to cast Fireball using Ki!).' }],
        17: [{ name: 'Elemental Disciplines (Level 17)', description: 'Learn your final elemental discipline (such as Breath of Winter to unleash Cone of Cold).' }]
      },
      beginnerTip: 'Think Avatar: The Last Airbender — spend Ki to shoot water whips, throw fireballs, and fly on currents of wind.'
    }
  ],
};

export const PACT_BOONS = [
  {
    id: 'pact-of-the-blade',
    name: 'Pact of the Blade',
    tagline: 'Summon a magical pact weapon.',
    description: 'You can use your action to create a pact weapon in your empty hand. You can choose its form (battleaxe, longsword, warhammer, etc.) each time you create it.',
    featuresLevel3: [
      {
        name: 'Pact Weapon',
        description: 'The weapon counts as magical for overcoming resistance and immunity to nonmagical attacks. It disappears if you are more than 5 feet away for 1 minute or use this feature again.'
      }
    ],
    beginnerTip: 'Best for melee warlocks who want a magic weapon that never leaves them.'
  },
  {
    id: 'pact-of-the-tome',
    name: 'Pact of the Tome',
    tagline: 'Gain a Book of Shadows with 3 extra cantrips.',
    description: 'Your patron gives you a grimoire called a Book of Shadows. When you gain this feature, choose three cantrips from any class spell list.',
    featuresLevel3: [
      {
        name: 'Book of Shadows',
        description: 'The Book of Shadows counts as your spellcasting focus. You can cast the three chosen cantrips as warlock cantrips, and they count as warlock spells for you!'
      }
    ],
    beginnerTip: 'Great for utility — grab Guidance, Thorn Whip, or Minor Illusion from any class.'
  },
  {
    id: 'pact-of-the-chain',
    name: 'Pact of the Chain',
    tagline: 'Summon a special familiar.',
    description: 'You learn the Find Familiar spell and can cast it as a ritual. The spell doesn’t count against your spells known.',
    featuresLevel3: [
      {
        name: 'Chain Familiar',
        description: 'When you cast Find Familiar, you can choose a special form: pseudodragon, quasit, sprite, or imp. Your chain familiar can attack on your turn and can communicate telepathically with you and share its senses!'
      }
    ],
    beginnerTip: 'Best for scouting and flavor — your familiar can see through its eyes and deliver touch spells.'
  }
];

// Eldritch Invocations — Warlock choices gained at Level 2 (2 picks),
// growing at levels 5, 7, 9, 11, 15, and 18. The PLAYER always picks
// these; nothing is ever auto-assigned. Prerequisites mirror the 2014
// PHB: some invocations require the Eldritch Blast cantrip, a specific
// Pact Boon, or a minimum warlock level.
export const ELDRITCH_INVOCATIONS = [
  {
    id: 'agonizing-blast',
    name: 'Agonizing Blast',
    prereqSpell: 'eldritch-blast',
    prereqLabel: 'Needs Eldritch Blast',
    description: 'Choose Eldritch Blast (or another damaging cantrip you know): add your Charisma modifier to the damage it deals on every hit.',
    beginnerTip: 'The single best invocation for a blasting warlock — your Eldritch Blast damage scales with your Charisma. Practically mandatory if you took Eldritch Blast.'
  },
  {
    id: 'repelling-blast',
    name: 'Repelling Blast',
    prereqSpell: 'eldritch-blast',
    prereqLabel: 'Needs Eldritch Blast',
    description: 'When Eldritch Blast hits a creature, you can push it up to 10 feet away from you.',
    beginnerTip: 'Knock enemies off cliffs, out of melee range, or away from your squishy friends. Combos beautifully with Agonizing Blast.'
  },
  {
    id: 'eldritch-spear',
    name: 'Eldritch Spear',
    prereqSpell: 'eldritch-blast',
    prereqLabel: 'Needs Eldritch Blast',
    description: 'The range of your Eldritch Blast spell increases to 300 feet.',
    beginnerTip: 'Snipe from absurd distances. Situational, but fun for keeping far, far away from danger.'
  },
  {
    id: 'armor-of-shadows',
    name: 'Armor of Shadows',
    grantsSpell: 'mage-armor',
    grantsSpellNote: 'Cast at will — never uses a spell slot',
    description: 'You can cast Mage Armor on yourself at will, without expending a spell slot or material components.',
    beginnerTip: 'A free 13 + Dex AC while unarmored — excellent for warlocks who wear no armor. Remember Mage Armor only works if you are not wearing armor.'
  },
  {
    id: 'devils-sight',
    name: "Devil's Sight",
    description: 'You can see normally in both magical and nonmagical darkness within 120 feet.',
    beginnerTip: 'Darkvision cannot see through magical darkness — but you can. Pair it with the Darkness spell for a classic warlock combo: you see them, they cannot see you.'
  },
  {
    id: 'eldritch-sight',
    name: 'Eldritch Sight',
    grantsSpell: 'detect-magic',
    grantsSpellNote: 'Cast at will — never uses a spell slot',
    description: 'You can cast Detect Magic at will, without expending a spell slot.',
    beginnerTip: 'Endless magic detection — sweep every dungeon room for hidden magic items and auras at no cost.'
  },
  {
    id: 'fiendish-vigor',
    name: 'Fiendish Vigor',
    grantsSpell: 'false-life',
    grantsSpellNote: 'Cast at will — never uses a spell slot',
    description: 'You can cast False Life on yourself at will, gaining 1d4 + 4 temporary hit points whenever you need them.',
    beginnerTip: 'Refresh a small HP buffer before every fight. Simple, always useful, and never wasted.'
  },
  {
    id: 'beast-speech',
    name: 'Beast Speech',
    grantsSpell: 'speak-with-animals',
    grantsSpellNote: 'Cast at will — never uses a spell slot',
    description: 'You can cast Speak with Animals at will, without expending a spell slot.',
    beginnerTip: 'Question every animal you meet — guards dogs, messenger ravens, stray cats. Surprisingly powerful for gathering information.'
  },
  {
    id: 'beguiling-influence',
    name: 'Beguiling Influence',
    description: 'You gain proficiency in the Deception and Persuasion skills.',
    beginnerTip: 'Turns you into the party face. Ideal if your warlock skipped those skills at creation.'
  },
  {
    id: 'eyes-of-the-rune-keeper',
    name: 'Eyes of the Rune Keeper',
    description: 'You can read all writing, regardless of the language — you might understand the words, but secret codes and ciphers still hide their meaning.',
    beginnerTip: 'Every sign, scroll, and ancient tome is readable. A story-unlocker for exploration-heavy campaigns.'
  },
  {
    id: 'mask-of-many-faces',
    name: 'Mask of Many Faces',
    grantsSpell: 'disguise-self',
    grantsSpellNote: 'Cast at will — never uses a spell slot',
    description: 'You can cast Disguise Self at will, without expending a spell slot.',
    beginnerTip: 'Change your face on a whim, as often as you like — infiltration becomes trivially easy.'
  },
  {
    id: 'misty-visions',
    name: 'Misty Visions',
    grantsSpell: 'silent-image',
    grantsSpellNote: 'Cast at will — never uses a spell slot',
    description: 'You can cast Silent Image at will, without expending a spell slot or material components.',
    beginnerTip: 'Infinite illusions! Fake walls, phantom bridges, duplicates of yourself — limited only by your creativity (and concentration).'
  },
  {
    id: 'otherworldly-leap',
    name: 'Otherworldly Leap',
    grantsSpell: 'jump',
    grantsSpellNote: 'Cast at will — never uses a spell slot',
    description: 'You can cast Jump on yourself at will, without expending a spell slot.',
    beginnerTip: 'Triple your jump distance all day long. Handy utility for exploration, less useful in combat.'
  },
  {
    id: 'thief-of-five-fates',
    name: 'Thief of Five Fates',
    grantsSpell: 'bane',
    grantsSpellNote: 'Once per long rest — does NOT use a spell slot',
    description: 'You can cast Bane once per long rest without expending a spell slot.',
    beginnerTip: 'A free curse that weakens enemy saves and attacks — nice on top of your Hex.'
  },
  {
    id: 'sculptor-of-flesh',
    name: 'Sculptor of Flesh',
    grantsSpell: 'polymorph',
    grantsSpellNote: 'Once per long rest — does NOT use a spell slot',
    description: 'You can cast Polymorph once per long rest without expending a spell slot.',
    beginnerTip: 'Turn an enemy into a harmless turtle, or an ally into a mighty ape — once per long rest, no slot spent.'
  },
  {
    id: 'gaze-of-two-minds',
    name: 'Gaze of Two Minds',
    description: 'As an action, you can share the senses of a willing creature you touch — hearing, sight, and smell — until the end of your next turn.',
    beginnerTip: 'Scout through a volunteer while your body stays safe. Niche, but great for sneaky parties.'
  },
  {
    id: 'visions-of-distant-realms',
    name: 'Visions of Distant Realms',
    grantsSpell: 'arcane-eye',
    grantsSpellNote: 'Cast at will — never uses a spell slot',
    description: 'You can cast Arcane Eye at will, without expending a spell slot.',
    beginnerTip: 'An invisible floating eye you can send anywhere — the ultimate scouting tool for dungeons and castles.'
  },
  {
    id: 'voice-of-the-chain-master',
    name: 'Voice of the Chain Master',
    prereqPactBoon: 'pact-of-the-chain',
    prereqLabel: 'Needs Pact of the Chain',
    description: 'You can communicate telepathically with your chain familiar and perceive through its senses anywhere on the same plane — and it can use your action to cast your at-will spells.',
    beginnerTip: 'Turn your familiar into a full-time remote-controlled scout with your own magic.'
  },
  {
    id: 'book-of-ancient-secrets',
    name: 'Book of Ancient Secrets',
    prereqPactBoon: 'pact-of-the-tome',
    prereqLabel: 'Needs Pact of the Tome',
    description: 'Inscribe two 1st-level ritual spells from any class into your Book of Shadows and cast each once per long rest. As you gain warlock levels, you can add more rituals of higher levels.',
    beginnerTip: 'Rituals like Find Familiar or Identify without spending slots — a huge utility boost for the whole party.'
  },
  {
    id: 'witch-sight',
    name: 'Witch Sight',
    prereqLevel: 15,
    prereqLabel: 'Needs Level 15',
    description: 'You can see the true form of any creature within 30 feet that is transformed, polymorphed, magically disguised, or otherwise concealed — its form appears to you as it truly is.',
    beginnerTip: 'No disguise, illusion, or shapeshifter can hide from you. The capstone of a spy-hunting warlock.'
  }
];

// How many Eldritch Invocations a warlock knows at a given level (2014 PHB).
export function getInvocationsKnownAt(level) {
  const table = { 2: 2, 5: 3, 7: 4, 9: 5, 11: 6, 15: 7, 18: 8 };
  let known = 0;
  for (const [lvl, count] of Object.entries(table)) {
    if (level >= Number(lvl)) known = count;
  }
  return known;
}
