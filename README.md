# Mythic Forge — D&D 5e Beginner Character Companion

A friendly web application designed to guide new players through creating and managing their very first Dungeons & Dragons 5th Edition characters — now across the full heroic range of **Levels 1–20**.

Built directly from the official **Player's Handbook**, **Races**, **Classes**, **Spells**, **Equipment**, and **Fillable Character Sheet** resources located in `D&D 5e docs`.

---

## What's New

- **Levels 1–20 progression**: The app now covers the full character range, not just the original beginner slice. The guided "Level Up!" flow walks characters through every level, including fixed-average or rolled Hit Point gains, racial/class bonus Hit Points, subclass selection at the appropriate unlock level, and Warlock pact magic boons.
- **Fresh Quick Create flow**: "Create New Character" now opens a polished, multi-step creation page that follows the Player's Handbook order (Race → Class → Level → Abilities → Features → Gear → Name) with an optional race/class features review popup.
- **True 3D dice**: All rolls (attacks, damage, checks, saves, spells, ability generation) animate through a custom canvas-based tumbling 3D dice renderer with an animated result plate.
- **Tabbed character sheet**: The play dashboard is now organized into Attacks & Combat, Skills, Spells, Features & Traits, and Bio tabs.

---

## Quick Start

To launch the app on your computer:

1. Double-click **`start.bat`**. It runs the app with Node.js if installed (otherwise it falls back to an Antigravity-bundled Node if present, or tells you how to install Node.js from **https://nodejs.org** — free, one-time).
2. Open **`http://localhost:3000`** in any modern web browser (Chrome, Edge, Firefox, Safari) — `start.bat` opens it for you automatically.

> **Note:** Don't open `index.html` by double-clicking it. The app uses ES modules, which browsers block over `file://` — you'll see a help page explaining this instead of the app. Always launch with **`start.bat`**.

The app has **no build step** and runs entirely from static files served by a lightweight zero-dependency Node HTTP server.

---

## Sharing with a Friend

**Easiest way (no installs, works on any computer):** send them the single file **`MythicForge-standalone.html`**. It's the whole app — styles, 3D dice, PDF export, everything — bundled into one double-clickable HTML file (~3 MB). They save it anywhere, double-click it, and it opens and works in their browser, fully offline. Nothing to install, no server to run, no zip to extract.

After making changes to the app, rebuild it with **`build-standalone.bat`**.

**Full source version:** if your friend wants the whole project, double-click **`make-share-zip.bat`** — it creates **`MythicForge-share.zip`** with only the files the app needs (it skips the ~150 MB of reference PDFs and Blender models the running app never loads). They unzip it and double-click **`start.bat`**; if Node.js is missing, the window walks them through installing it from **https://nodejs.org** (pick the LTS version, one-time). The zip also includes `MythicForge-standalone.html` as a no-Node-needed fallback.

---

## Key Features

### 1. Guided Quick Create Flow

The primary character creation path, following official rulebook order:

- **Race & Class** — Pick from all 9 core PHB races (Human, Elf, Dwarf, Halfling, Dragonborn, Gnome, Half-Elf, Half-Orc, Tiefling) with subraces, speeds, darkvision, and traits; all 12 base classes with hit dice, complexity ratings, and plain-English explanations. Starting **Level** selectable anywhere from **1–20**, with custom race/class names supported (e.g. "Warforged", "Blood Hunter").

- **Subrace & Patron Choices** — Races with subraces get a live **Subrace picker** (each option shows its ability bonuses, traits, and a beginner "why pick" tip), including all **ten Dragonborn draconic ancestries** (Black, Blue, Brass, Bronze, Copper, Gold, Green, Red, Silver, White — each with its exact breath weapon, save, and damage resistance). Warlocks choose their **Otherworldly Patron** (The Fiend, The Archfey, The Great Old One) right at Level 1 — every option explained in plain English, never silently auto-assigned.

- **Spell Selection** — After creation, casters pick from **every cantrip and spell they can cast**, sorted cantrips first, then ascending spell levels. Starter recommendations arrive pre-checked with live "picks left" counters, and the 📖 book icon explains any spell before you commit.

- **Ability Scores** — **Roll 4d6 Drop Lowest** (animated 3D dice) or **Standard Array** (`15, 14, 13, 12, 10, 8`), with plain-English tooltips for what each stat and modifier does.

- **Features — Class Skills & Fighting Style** — Instant skill proficiency picks for the class, plus Fighting Style selection (Defense, Dueling, Great Weapon Fighting, Archery, Two-Weapon Fighting) where eligible (Fighter, Paladin, Ranger).

- **Race & Class Features Review Popup** — Side-by-side plain-English summary of racial traits and class features up to the chosen level before creation.

- **Starter Equipment** — Guided starter kits (Class Default Starting Gear, Basic Adventurer's Kit, or Empty Backpack) with starting wealth (GP) and final **Name** entry last, just like the PHB.

### 2. Guided "Level Up!" (Levels 1 → 20)

- Walks the character through each level-up with a friendly, animated flow (uses the shared 3D dice for the Hit Point roll).
- Offers **fixed average HP** or a **rollable Hit Die** (+ CON modifier, plus racial/class bonus HP such as Hill Dwarf or Draconic Bloodline Sorcerer).
- Prompts for **Subclass** selection at the appropriate level (e.g. Champions / Battle Masters for Fighter, Thieves / Assassins for Rogue, Evocation / Abjuration for Wizard, Life / Light / War for Cleric).
- Grants **Warlock Pact Magic** boon selection at level 3.

### 3. Live Tabletop Play Dashboard (Character Sheet)

Tabbed play interface:

- **Attacks & Combat** — Equipped weapons & attacks with live attack bonuses and damage; click any **attack** or **damage** roll to execute instantly with all modifiers applied. Includes the **Vitals** panel: HP bar with temporary HP, quick HP adjusters (`-5 / -1 / +1 / +5`), and automatic **Death Saves** tracker (shown at 0 HP, with Nat 20 revival rules built in).
- **Resting & Recovery** — **Short Rest** (spend Hit Dice to heal; Warlock pact magic resets) and **Long Rest** (restore all HP, reset spell slots, regain half max Hit Dice).
- **Skills** — Proficiencies, modifiers, and one-click **Ability Check** / **Saving Throw** rolls.
- **Spells** — Spellcasting overview (Save DC, Attack Bonus, Ability), **1st-Level Spell Slot** tracker (click a slot to mark it expended), cantrips, and spells. Spells are listed **sorted by level** (cantrips first, then ascending-level spells), and tapping any spell card opens its full **book explanation** with stats and beginner advice.
- **Features & Traits** — Class features, Subclass Archetype features, Racial traits, and Background features.
- **Bio** — Personality traits, ideals, bonds, flaws, alignment, and backstory details. The **Edit Details** modal renames your hero and lets you change alignment anytime — each of the nine alignments is explained in plain English as you pick (also click the pencil next to the name on the sheet).
- Extras: **Inspiration** toggle (DM award), **Initiative** roll, **Level Up!** button (available below level 20), **Export PDF**, and **Export JSON**.

### 4. Interactive Dice Roller

- **True 3D dice** rendered on canvas (d4, d6, d8, d10, d12, d20, d100) via a custom 3D renderer — icosahedron for d20, dodecahedron for d12, etc.
- **Mixed dice pools** with modifiers (advantage/disadvantage only applies to a lone d20).
- **Advantage & Disadvantage** — one-click toggles that roll 2d20 and keep the best/lowest.
- **Critical Hit & Miss handling** — `NATURAL 20!` crits (double damage dice) and `NATURAL 1!` misses; saves/checks just add the roll normally.
- **Roll history** — rolling tray keeps the last 20 rolls with clear option.

### 5. Randomized Starter Heroes

- Features **4 freshly randomized Level 1 starter heroes** on every visit — Combat Warrior (Fighter), Stealth Rogue, Divine Cleric, and Arcane Wizard — that you can inspect or play immediately with one click.
- Includes a **"Quick Play (Random Hero)"** generator for instant games, plus a **Re-roll Starters** button.

### 6. Rules & Combat Actions Cheat Sheet

- Popover reference covering:
  - What can I do on my turn? (Movement, Action, Bonus Action, Reaction, Free object interaction).
  - Standard Combat Actions (Attack, Dash, Disengage, Dodge, Help, Hide, Ready, Search, Use Object).
  - Common 5e Conditions (Poisoned, Prone, Stunned, Charmed, Restrained, Blinded, etc.).
  - How d20 rolls, Armor Class (AC), and Difficulty Class (DC) work.

### 7. Official PDF Export

- Exports directly into the official [`5E_CharacterSheet_Fillable.pdf`](D&D%205e%20docs/5E_CharacterSheet_Fillable.pdf) using `pdf-lib`.
- Accurately fills Character Name, Class, Level, Ability Scores, Modifiers, Skills, Saving Throws, Armor Class, Hit Points, Weapons, Attacks, Equipment, Spells, and Personality traits into the exact form fields.

### 8. Roster, Backup & Restore

- **My Character Roster**: saved characters with live HP / AC / Speed summaries. Heroes who die are flagged at a glance — red border, skull icon, and a ☠ DEAD badge right on the card.
- **Actions**: Open Sheet, Duplicate / Clone, Delete, Export PDF per character, **Backup All** (JSON), **Import JSON**.

### 9. Player Profile & Google Cloud Save

- **Round profile badge (top-right of the header)** — click it to open the profile modal.
- **Username + avatar** — pick any username, an avatar icon (shield, swords, flame, dice, crown…), and a badge color. Saved on your device; the badge renders your choice.
- **Google account cloud save** — once activated (below), sign in with Google to **Back up my characters** and **Restore from cloud** on any device. Restore merges intelligently: new characters are added, and the newer copy of an edited character wins. Everything stays **local-first** — the app works fully offline, and cloud is strictly optional.

#### Cloud Save Setup (app owner, one-time, ~10 minutes, free)

1. Create a free project at **https://console.firebase.google.com**.
2. **Build → Authentication → Get started** → enable the **Google** provider.
3. **Build → Firestore Database → Create database** (production mode, pick a region).
4. **Project settings → Your apps** → add a **Web app** → copy the `firebaseConfig` object.
5. Paste it into `js/services/cloudService.js` in place of `null` (the `FIREBASE_CONFIG` slot).
6. In Firestore **Rules**, restrict each user to their own document:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{uid} { allow read, write: if request.auth.uid == uid; }
     }
   }
   ```
7. Rebuild the standalone file (`build-standalone.bat`) if you share the single-file version — the cloud buttons then appear for everyone. Until then the modal simply shows a friendly "not activated yet" note and all data stays local.

### 10. A Note on Browser Caching (Seeing "Old" Code After a Push)

GitHub Pages caches files for up to **10 minutes** after each deploy. If the site looks outdated right after a push (missing spells, old buttons), do a hard refresh — **Ctrl+F5** (or Cmd+Shift+R on Mac) — and the fresh code appears. Asset URLs in `index.html` carry a `?v=` stamp; bump it when you change `css/`/`vendor/` files so visitors always load the newest version on their next visit.

### 10. Top Tabs: Home, Equipment, Spells, Notes, Folders, Import & Export

A tab bar under the header (Home opens by default) makes the whole app navigable without a character:

- **Home** — the roster of your heroes (and the create flow).
- **Equipment** — every armor, shield, weapon, and adventuring gear item from the PHB equipment chapter, with a live search. **★ favorite any item**; favorites pin to the top of the list and to the weapon/armor pickers during character creation.
- **Spells** — all 360+ spells with search, grouped cantrips-first by level. **★ favorite any spell**; favorited spells sort to the top of their level in the creation spell picker.
- **Notes** — a journal with optional per-character tagging, laid out as a composer panel beside the note list; sort by **Recent** or **By Character** (grouped headers, General last), edit and delete freely.
- **Folders** — group heroes into collapsible folder cards in a two-column grid (create with any custom name, rename inline, delete safely).
- **Import / Export** — JSON restore and full-roster backups live on their own pages.

---

## Tech Stack

- **Frontend**: Vanilla JavaScript ES modules, **no build step**, Tailwind CSS via CDN with a custom parchment/stone theme (`css/app.css`), offline vendor libraries (`vendor/pdf-lib.min.js`, `vendor/lucide.js`), and a custom canvas-based 3D dice renderer. *(Note: the Tailwind CDN requires an internet connection on first load.)*
- **Backend**: Zero-dependency Node HTTP server (`server.js`) with static file serving, MIME type handling, and path-traversal protection.
- **Data**: Client-side persistence via `localStorage` (`dnd5e_characters_roster`), JSON character backup/import.

## Project Structure

```
├── index.html                   # Main single-page application shell
├── server.js                    # Zero-dependency local Node HTTP server
├── start.bat                    # One-click Windows launcher
├── css/
│   └── app.css                  # Parchment theme, table layout, dice animations
├── js/
│   ├── app.js                   # Application router and roster state
│   ├── components/
│   │   ├── characterSheet.js    # Live interactive tabletop play dashboard
│   │   ├── dice3DRenderer.js    # Canvas-based tumbling 3D dice animation
│   │   ├── diceRoller.js        # Interactive dice tray + roll logic (adv/dis, crits)
│   │   ├── levelUpModal.js      # Guided level-up flow (Levels 1 → 20)
│   │   ├── quickCreateModal.js  # Quick create modal (legacy/alternate flow)
│   │   ├── quickCreatePage.js   # Multi-step Quick Create page (active flow)
│   │   ├── rulesModal.js        # Rules & combat actions cheat sheet
│   │   └── wizardCreator.js     # Original 7-step wizard (legacy flow, retained)
│   ├── data/
│   │   ├── backgrounds.js       # Backgrounds, personality tables, features
│   │   ├── classes.js           # 12 core classes, hit dice, progression, proficiencies
│   │   ├── equipment.js         # Weapons, armor, packs, and AC rules
│   │   ├── pdfTemplateBase64.js # Embedded official fillable PDF template
│   │   ├── races.js             # 9 core PHB races, subraces, and traits
│   │   ├── rulesHelp.js         # Rules cheat sheet content and condition glossaries
│   │   ├── spells.js            # Cantrips and spells with role tags / recommendations
│   │   └── subclasses.js        # Level 1-20 archetypes with beginner descriptions
│   └── services/
│       ├── characterModel.js    # Stat calculation, modifiers, AC, attacks
│       ├── pdfExportService.js  # Official fillable PDF mapper and exporter
│       ├── randomHeroGenerator.js # Randomized starter hero generator
│       └── storageService.js    # LocalStorage persistence and JSON backup/restore
├── vendor/
│   ├── pdf-lib.min.js           # Offline PDF generation library
│   └── lucide.js                # Offline tabletop iconography
└── D&D 5e docs/                 # Original reference PDFs and fillable sheet
```

---

## Notes & Legacy Content

- **`OpenCode LAB 4/`** — an earlier lab build of the companion, kept for reference/experiments.
- **`dice-models/`** — CC0-licensed Blender dice models used as the source for the 3D dice renderer assets.
- **`_check*.py`** — small local debug/verification scripts used during development.
