# Pocket Friend — stage 1 + 2 (the pet and real-time care)

K-Bit is being replaced by **Pocket Friend**, a Tamagotchi-style pet in an egg device on the desktop. This round adds the pet itself and its real-time care. The hill (OUT), and handing K-Bit's story scenes to the pet, come in stages 3 and 4.

## New files

### `os/pet.js` — the pet system (new, ~560 lines)
- **First visit:** about 9 s after setup and the welcome note close, a "Pocket Friend" window asks you to pick one of the 8 colours. The device drops into the bottom-right corner with an egg inside.
- **Egg:** it wobbles when clicked. After about 60 s it shakes twice, beeps and hatches. If you leave first, it hatches on your next visit.
- **Species:** rolled when the egg is laid.
  - Common (7): Fluff, Glub, Mossling, Ember, Dusk, Tuft, Groove.
  - Rare: Static (1 in 20) and Shard (1 in 20, or about 1 in 5 while the meteor fire is burning on the hill).
  - Ultra rare: Bliss (1 in 200).
  - The egg is drawn in the species' colours, so the egg hints at what's coming.
- **Naming:** an XP prompt says what hatched, and whether it's rare, and asks for a name (max 14 characters). An empty answer falls back to the species name.
- **Personality:** rolled at random: cheerful, shy, cheeky, grumpy, dramatic, sleepy or curious. Every line it says (about 20 situations × 7 personalities) is written per personality.
- **Needs in real time:**
  - Hunger falls about 5.5 points an hour while awake and 2 while asleep.
  - Happiness falls about 4 an hour, faster with 2+ poops.
  - It poops every 2.5–4.5 h while awake. Each poop takes 25 off "clean".
  - 3+ poops or an empty belly can make it sick.
- **While you're away:** time catches up when you come back, but at a third of the speed ("it naps a lot when alone").
- **Death:** it dies after 72 h fully starved and miserable, or 48 h sick without medicine. From a full, happy pet, that's roughly 5–6 days of no visits.
- **Sleep:** 22:00–08:00 Stockholm time. It shows the sleep pose with Zs and says goodnight once. Pressing a button wakes it, and it's grumpy about it (−4 happiness).
- **FEED:** a menu with "Snack" plus 5 random files from the computer (songs, text files, images, from the same file system as My Computer). Each species prefers a type:
  - songs: Glub, Groove, Static, Dusk;
  - text: Mossling, Fluff, Tuft;
  - images: Ember, Bliss, Shard.
  - Its favourite type gives extra happiness and its own line. It refuses food when full.
- **PLAY:** "which way will I look?" Guess left with FEED or right with OUT, 5 rounds. Win 3+ for a bigger happiness boost. Each game costs a little hunger.
- **Click the screen:**
  - with poop on screen: cleans it;
  - when sick: gives medicine (twice cures it);
  - otherwise: a pat.
- **Attention:** a blinking "!" on the LCD, plus a triple beep and a line at most every 6 min, when it's hungry, sad, dirty or sick.
- **Growing up:**
  - baby → child after 1 day and 2 visits;
  - child → adult after 3 days and 4 visits.
  - The adult is "loved" or "neglected" depending on its average care.
- **After death:** a grave on the LCD. Its name, species and dates go into **Memories**. A new egg comes 6 hours later in the same device colour, and the generation number goes up. Story progress is untouched.
- **Greetings:** coming back after 30 min, 1 day or several days gets a personality line ("{days} DAYS. i almost DIED.").
- **Status window** (double-click the device): a full-colour portrait, name, species with ★ for rare and ★★ for ultra, personality, stage, age, generation, visits, hearts for hunger/happiness/clean, warnings, Memories and a help line.
- **Moving and settings:** drag the device by its shell. The position is saved as a fraction of the desktop, so it survives resizes. Right-click gives Status… / Change colour… / Quiet (Quiet stops the speech bubbles; setting `pet_quiet`).
- **Sound:** square-wave handheld beeps (tap, happy, sad, call, hatch, grow, die) through the mixer's **effects** channel. They obey the "UI sounds" setting.
- **Saving:** state is kept in `localStorage.knoxia_pet` and the position in `knoxia_pet_pos`.
- **Debug (console):** `KnoxiaPet.debug.reset()`, `.species('bliss')`, `.hatchNow()`, `.age(days)`, `.hungry()`, `.poop()`, `.sick()`, `.kill()`, `.form('neglected')`, `.state()`.

### `os/pet-art.js` — the approved art engine (now loaded)
It's the same file you approved in the review sheets. One change: the export line now also exposes `graveGrid`, `lcdLevel` and `lcdPal`, so the device's LCD uses exactly the same line-art rules as the review sheets. Nothing was removed.

## Changed files

- **`index.html`:** loads `os/pet-art.js` and `os/pet.js` right after `os/meteor.js`. No removals.
- **`story/acts12.js` (`storyOnBoot`):** calls `KnoxiaPet.boot()` after `storyBootKbit()`. One added line.
- **`story/kbit.js` (`storyBootKbit`):** returns early when Pocket Friend is loaded, so K-Bit no longer appears by himself on the desktop.
  - Nothing removed: the K-Bit code is all still there.
  - Story scenes that call `KBit` directly still work until stage 4 rewrites them for the pet.
- **`css/apps.css`:** a new "Pocket Friend" block at the end (device, LCD, wobble and arrive animations, XP speech bubble, colour picker, status window). It respects reduced motion. No removals.

## Tested
- In the browser:
  - colour picker → egg → hatch → name → greeting;
  - poops and hunger → attention → clean;
  - sick → medicine ×2 → healed;
  - the 5-round game;
  - feed menu;
  - growing to child and adult;
  - the neglected form;
  - death → grave → Memories;
  - status window;
  - no page errors.
- The smoke test passes.

## Not done yet
- **OUT** only shows a line for now ("one day i'll SEE the hill"). Stage 3 makes it jump onto Bliss.
- K-Bit is still named in emails, regedit, `kbit.exe`, Task Manager and the Act 4 removal. Stage 4 replaces all of that with your pet's name.
- Mobile layout for the device. It's 190 px wide, so on phones it needs the Round 6 pass.
