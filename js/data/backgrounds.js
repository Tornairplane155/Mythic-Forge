// D&D 5e Player's Handbook Core Backgrounds
export const BACKGROUNDS = {
  acolyte: {
    id: 'acolyte',
    name: 'Acolyte',
    tagline: 'Devoted servant in a temple with divine knowledge and hospitality.',
    skillProficiencies: ['Insight', 'Religion'],
    languagesCount: 2,
    toolProficiencies: [],
    startingEquipment: ['A holy symbol', 'A prayer book or prayer wheel', '5 sticks of incense', 'Vestments', 'Common clothes', 'Belt pouch with 15 gp'],
    feature: {
      name: 'Shelter of the Faithful',
      description: 'You and your adventuring companions can expect to receive free healing and care at a temple, shrine, or other established presence of your faith.'
    },
    suggestedTraits: [
      'I idolize a particular hero of my faith, and constantly refer to their deeds.',
      'I can find common ground between the fiercest enemies, empathizing and working toward peace.',
      'I see omens in every event and action. The gods are talking to us, if only we listen.',
      'I am tolerant (or intolerant) of other faiths and respect (or condemn) the worship of other gods.'
    ],
    suggestedIdeals: [
      'Tradition. The ancient traditions of worship and sacrifice must be preserved and upheld. (Lawful)',
      'Charity. I always try to help those in need, no matter what the personal cost. (Good)',
      'Change. We must help bring about the changes the gods are constantly working in the world. (Chaotic)',
      'Power. I hope to one day rise to the top of my faith’s religious hierarchy. (Lawful)'
    ],
    suggestedBonds: [
      'I would die to recover an ancient relic of my faith that was lost long ago.',
      'I will someday get revenge on the corrupt temple hierarchy who branded me a heretic.',
      'I owe my life to the priest who took me in when my parents died.',
      'Everything I do is for the common people.'
    ],
    suggestedFlaws: [
      'I judge others harshly, and myself even more severely.',
      'I put too much trust in those who wield power within my temple’s hierarchy.',
      'My piety sometimes leads me to blindly trust those that profess faith in my god.',
      'I am inflexible in my thinking.'
    ]
  },

  soldier: {
    id: 'soldier',
    name: 'Soldier',
    tagline: 'Disciplined veteran of military campaigns and wartime grit.',
    skillProficiencies: ['Athletics', 'Intimidation'],
    languagesCount: 0,
    toolProficiencies: ['One type of gaming set', 'Vehicles (land)'],
    startingEquipment: ['An insignia of rank', 'A trophy taken from a fallen enemy (a dagger, broken blade, or banner)', 'A set of bone dice or deck of cards', 'Common clothes', 'Belt pouch with 10 gp'],
    feature: {
      name: 'Military Rank',
      description: 'You have a military rank from your career. Soldiers loyal to your former military organization still recognize your authority, and you can invoke your rank to exert influence.'
    },
    suggestedTraits: [
      'I’m always polite and respectful, saluting officers and standing at attention.',
      'I’m haunted by memories of war. I can’t get the images of violence out of my mind.',
      'I’ve lost too many friends, and I’m slow to make new ones.',
      'I can stare down a hell hound without flinching.'
    ],
    suggestedIdeals: [
      'Greater Good. Our lot is to lay down our lives in defense of others. (Good)',
      'Responsibility. I do what I must and obey just authority. (Lawful)',
      'Independence. When people follow orders blindly, they embrace a kind of tyranny. (Chaotic)',
      'Might. In life as in war, the stronger force wins. (Evil)'
    ],
    suggestedBonds: [
      'I would still lay down my life for the people I served with.',
      'Someone saved my life on the battlefield. To this day, I will never leave a friend behind.',
      'My honor is my life.',
      'I’ll never forget the crushing defeat my company suffered or the enemies who dealt it.'
    ],
    suggestedFlaws: [
      'The monstrous enemy we faced in battle still leaves me quivering with fear.',
      'I have little respect for anyone who is not a proven warrior.',
      'I made a terrible mistake in battle that cost many lives—and I would do anything to keep that secret.',
      'My hatred of my enemies is blind and unreasoning.'
    ]
  },

  folk_hero: {
    id: 'folk_hero',
    name: 'Folk Hero',
    tagline: 'Champion of the common folk who stood up against tyranny.',
    skillProficiencies: ['Animal Handling', 'Survival'],
    languagesCount: 0,
    toolProficiencies: ["One type of artisan's tools", 'Vehicles (land)'],
    startingEquipment: ["A set of artisan's tools", 'A shovel', 'An iron pot', 'A set of common clothes', 'Belt pouch with 10 gp'],
    feature: {
      name: 'Rustic Hospitality',
      description: 'Since you come from the ranks of the common folk, you fit in among them with ease. You can find a place to hide, rest, or recuperate among other commoners.'
    },
    suggestedTraits: [
      'I judge people by their actions, not their titles or wealth.',
      'If someone is in trouble, I’m always ready to lend help.',
      'When I set my mind to something, I follow through no matter what gets in my way.',
      'I have a strong sense of fair play and always try to find the most equitable solution.'
    ],
    suggestedIdeals: [
      'Respect. People deserve to be treated with dignity and respect. (Good)',
      'Fairness. No one should get preferential treatment before the law. (Lawful)',
      'Freedom. Tyrants must not be allowed to oppress the people. (Chaotic)',
      'Sincerity. There’s no good in pretending to be what I’m not. (Neutral)'
    ],
    suggestedBonds: [
      'I protect those who cannot protect themselves.',
      'My town or city is my home, and I’ll fight to defend it.',
      'A proud noble once gave me a horrible beating, and I will take my revenge on any bully.',
      'I work to preserve our sacred homeland.'
    ],
    suggestedFlaws: [
      'The tyrant who rules my land will stop at nothing to see me dead.',
      'I’m convinced of the significance of my destiny, and blind to my shortcomings.',
      'I have trouble trusting in my allies when things get difficult.',
      'I have a weakness for the vices of the city, especially hard drink.'
    ]
  },

  criminal: {
    id: 'criminal',
    name: 'Criminal / Spy',
    tagline: 'Underworld specialist with connections and stealth.',
    skillProficiencies: ['Deception', 'Stealth'],
    languagesCount: 0,
    toolProficiencies: ['One type of gaming set', "Thieves' tools"],
    startingEquipment: ['A crowbar', 'A set of dark common clothes including a hood', 'Belt pouch with 15 gp'],
    feature: {
      name: 'Criminal Contact',
      description: 'You have a reliable and trustworthy contact who acts as your liaison to a network of other criminals, allowing you to get messages and rumors across towns.'
    },
    suggestedTraits: [
      'I always have a plan for what to do when things go wrong.',
      'I am always calm, no matter what the situation. I never raise my voice or let my emotions control me.',
      'The first thing I do in a new place is note the locations of everything valuable—or where such things could be hidden.',
      'I would rather make a new friend than a new enemy.'
    ],
    suggestedIdeals: [
      'Honor. I don’t steal from others in the trade. (Lawful)',
      'Freedom. Chains are meant to be broken, as are those who would forge them. (Chaotic)',
      'Charity. I steal from the wealthy so that I can help people in need. (Good)',
      'Greed. I will do whatever it takes to become wealthy. (Evil)'
    ],
    suggestedBonds: [
      'I’m trying to pay off an old debt I owe to a generous benefactor.',
      'My ill-gotten gains go to support my family.',
      'Something important was taken from me, and I aim to steal it back.',
      'I will become the greatest thief that ever lived.'
    ],
    suggestedFlaws: [
      'When I see something valuable, I can’t think about anything but how to steal it.',
      'When faced with a choice between money and my friends, I usually choose the money.',
      'If there’s a plan, I’ll forget it. If I don’t forget it, I’ll ignore it.',
      'I have a "tell" that reveals when I’m lying.'
    ]
  },

  sage: {
    id: 'sage',
    name: 'Sage',
    tagline: 'Scholar of ancient mysteries, libraries, and arcane lore.',
    skillProficiencies: ['Arcana', 'History'],
    languagesCount: 2,
    toolProficiencies: [],
    startingEquipment: ['A bottle of black ink', 'A quill', 'A small knife', 'A letter from a dead colleague posing an unanswered question', 'Common clothes', 'Belt pouch with 10 gp'],
    feature: {
      name: 'Researcher',
      description: 'When you attempt to learn or recall a piece of lore, if you do not know that information, you often know where and from whom you can obtain it.'
    },
    suggestedTraits: [
      'I use polysyllabic words that give the impression of great erudition.',
      'I’ve read every book in the world’s greatest libraries—or I like to boast that I have.',
      'I’m used to helping out those who aren’t as smart as I am, and I patiently explain anything and everything to others.',
      'There’s nothing I like more than a good mystery.'
    ],
    suggestedIdeals: [
      'Knowledge. The path to power and self-improvement is through knowledge. (Neutral)',
      'Beauty. What is beautiful points us toward what is true. (Good)',
      'Logic. Emotions must not cloud our logical thinking. (Lawful)',
      'No Limits. Nothing should fetter the infinite possibility of all existence. (Chaotic)'
    ],
    suggestedBonds: [
      'It is my life’s work to protect a sacred library or ancient text.',
      'I have an ancient text that holds terrible secrets that must not fall into the wrong hands.',
      'I work to preserve a library, university, scriptorium, or monastery.',
      'My life’s work is a series of tomes related to a specific field of lore.'
    ],
    suggestedFlaws: [
      'I am easily distracted by the promise of information.',
      'Most people scream and run when they see a demon. I stop and take notes on its anatomy.',
      'Unlocking an ancient mystery is worth the price of a civilization.',
      'I speak without really thinking through my words, invariably insulting others.'
    ]
  },

  noble: {
    id: 'noble',
    name: 'Noble',
    tagline: 'Highborn heir of wealth, influence, and aristocratic privilege.',
    skillProficiencies: ['History', 'Persuasion'],
    languagesCount: 1,
    toolProficiencies: ['One type of gaming set'],
    startingEquipment: ['A set of fine clothes', 'A signet ring', 'A scroll of pedigree', 'A purse with 25 gp'],
    feature: {
      name: 'Position of Privilege',
      description: 'Thanks to your noble birth, people are inclined to think the best of you. You are welcome in high society, and commoners make every effort to accommodate you.'
    },
    suggestedTraits: [
      'My eloquent flattery makes everyone I talk to feel like the most wonderful person in the world.',
      'The common folk love me for my kindness and generosity.',
      'No one could doubt by looking at my regal bearing that I am a cut above the unwashed masses.',
      'I take great pains to always look my best and follow the latest fashions.'
    ],
    suggestedIdeals: [
      'Respect. Respect is due to me because of my position, but all people regardless of station deserve respect. (Good)',
      'Responsibility. It is my duty to respect the authority of those above me, just as those below must respect mine. (Lawful)',
      'Independence. I must prove that I can handle myself without the coddling of my family. (Chaotic)',
      'Noble Obligation. It is my duty to protect and care for the people beneath me. (Good)'
    ],
    suggestedBonds: [
      'I will face any challenge to win the approval of my family.',
      'My house’s alliance with another noble family must be sustained at all costs.',
      'Nothing is more important than the other members of my family.',
      'I am in love with the heir of a family that my family despises.'
    ],
    suggestedFlaws: [
      'I secretly believe that everyone is beneath me.',
      'I hide a truly scandalous secret that could ruin my family forever.',
      'I too often hear veiled insults and threats in every word addressed to me.',
      'I have an insatiable desire for carnal pleasures.'
    ]
  },

  outlander: {
    id: 'outlander',
    name: 'Outlander',
    tagline: 'Wilderness survivor, hunter, and nomadic traveler.',
    skillProficiencies: ['Athletics', 'Survival'],
    languagesCount: 1,
    toolProficiencies: ['One type of musical instrument'],
    startingEquipment: ['A staff', 'A hunting trap', 'A trophy from an animal you killed', 'A set of traveler’s clothes', 'Belt pouch with 10 gp'],
    feature: {
      name: 'Wanderer',
      description: 'You have an excellent memory for maps and geography, and you can always recall the general layout of terrain and settlements. In addition, you can find fresh water and food for yourself and up to five other people each day!'
    },
    suggestedTraits: [
      'I’m driven by a wanderlust that led me away from home.',
      'I watch over my friends as if they were a litter of newborn pups.',
      'I once ran twenty-five miles without stopping to warn my clan of an approaching orc horde.',
      'I feel far more comfortable around animals than people.'
    ],
    suggestedIdeals: [
      'Nature. The natural world is more important than all the constructs of civilization. (Neutral)',
      'Clanship. The strongest are meant to lead and protect the pack. (Good)',
      'Change. Life is like the seasons, in constant change, and we must adapt with it. (Chaotic)',
      'Honor. If I dishonor myself, I dishonor my whole clan. (Lawful)'
    ],
    suggestedBonds: [
      'My family, clan, or tribe is the most important thing in my life, even when they are far from me.',
      'An injury to the unspoiled wilderness of my home is an injury to me.',
      'I will bring terrible wrath down on the evildoers who destroyed my homeland.',
      'I am the last of my tribe, and it is up to me to ensure their names enter legend.'
    ],
    suggestedFlaws: [
      'I am too enamored of ale, wine, and other intoxicants.',
      'There’s no room for caution in a life lived to the fullest.',
      'I remember every insult I’ve ever received and nurse a silent resentment toward anyone who has ever slighted me.',
      'Violence is my answer to almost any challenge.'
    ]
  },

  entertainer: {
    id: 'entertainer',
    name: 'Entertainer',
    tagline: 'Performer, musician, or acrobat beloved by audiences.',
    skillProficiencies: ['Acrobatics', 'Performance'],
    languagesCount: 0,
    toolProficiencies: ['Disguise kit', 'One type of musical instrument'],
    startingEquipment: ['A musical instrument of your choice', 'The favor of an admirer (love letter, lock of hair, or trinket)', 'A costume', 'Belt pouch with 15 gp'],
    feature: {
      name: 'By Popular Demand',
      description: 'You can always find a place to perform in any inn or tavern. In exchange for your performance, you receive free lodging and food of a modest or comfortable standard.'
    },
    suggestedTraits: [
      'I know a story relevant to almost every situation.',
      'Whenever I come to a new place, I collect local rumors and spread gossip.',
      'I’m a hopeless romantic, always searching for that "special someone".',
      'Nobody stays angry at me or around me for long, since I can defuse any amount of tension.'
    ],
    suggestedIdeals: [
      'Beauty. When I perform, I make the world better than it was. (Good)',
      'Tradition. The stories, legends, and songs of the past must never be forgotten. (Lawful)',
      'Creativity. The world is in need of new ideas and bold action. (Chaotic)',
      'Honesty. Art must reflect the soul; it can’t come from nowhere and it can’t lie. (Good)'
    ],
    suggestedBonds: [
      'My instrument is my most treasured possession, and it reminds me of someone I love.',
      'Someone stole my precious instrument, and someday I’ll get it back.',
      'I want to be famous, whatever it takes.',
      'I do everything for the common people who cheer my performances.'
    ],
    suggestedFlaws: [
      'I’ll do anything to win fame and renown.',
      'I’m a sucker for a pretty face.',
      'A scandal once forced me to leave home, and I fear the rumors will follow me.',
      'I have trouble keeping my true feelings hidden. My sharp tongue lands me in trouble.'
    ]
  }
};
