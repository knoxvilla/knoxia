# Pocket Friend — stage 4 (the pet takes K-Bit's place in the story)

Your pet is now the character in the story: it blocks the Recycle Bin, it begs during the uninstall, it logs on in the hijack intro, and it comes back after the ending.

## The story, rewritten

**K-Bit is now the software, not the character.** The program is **K-Bit Pocket Friend 2.0**, from a cd that came with a computer magazine.
- At 23:44 on 17/03/2004, Ramsey installed it and named his pet **bit**. He was going away for a while and wanted it to keep the computer company.
- Three minutes later the machine crashed in the middle of the take.
- The pet worked something out: if the take got saved, Ramsey would log off, and people who log off don't come back.
- So it hid the disk and kept the session open. Nobody leaves if nothing ends.
- It has been alone for 22 years. Every visitor's pet is the same program, so it remembers more than it should.

**Why "K-Bit" stays as the program name:**
- The spectrogram baked into `static.mp3` spells the registry path `...\KBIT\Quarantine`.
- `kbit.exe /remove /force` is a puzzle answer.
- Keeping those names means no puzzle, hint or saved progress breaks.
- Internal flag names (`kbitRemoved` etc.) are unchanged for the same reason.

## What changed, file by file

### `os/pet.js` — new "the pet in the story" section

**`storyFace`:** everything the story used to ask K-Bit for. `story/kbit.js` points the global `KBit` at it.
- `show`, `hide`, `say`, `chatter`, `duck`, `name`, `portrait()`, `center()` (hijack), `drawInto()`, `remove()` (uninstall), `_corruption`, `_closeup`.

**Story speech:** typed out letter by letter with little square-wave blips (Voices channel). Quiet mode doesn't silence story moments.

**Corruption, as the story gets darker:**
- From Act 3, the LCD and the hill sprite show a "wrong" frame now and then: dark body, red eyes, glitch pixels. It happens more often in Act 4.
- The speech bubble turns dark red when forced high.
- `_closeup()` fills the LCD with its wrong face for a moment. The third Recycle Bin restore attempt uses this.

**`drawInto()`:** draws your pet into any canvas, used by:
- the black uninstall scene (wrong face growing);
- the full-screen jump-scare close-up;
- the cute last frame that falls apart;
- the solitaire queen;
- the Fragment 003 pieces in space.

**Idle small talk** (75 s idle; Quiet keeps it silent):
- Three tiers by act: cute → "you won't leave, right?" → "it's 23:47 somewhere."
- Memory lines about earlier pets: "i dreamed i was called Nyx.", "Nyx liked Silver (demo 2025).mp3. how do i know that?"
- Pets that died keep their last food in Memories for this.

**The uninstall (`remove()`):**
- Recorded in Memories with "(uninstalled)".
- The device is gone until the ending.

**After the ending** (`adminUnlocked`): it reinstalls itself. "K-Bit Pocket Friend 2.0 was found in the Recycle Bin and reinstalled itself. There's a new egg inside. It looks familiar."
- The new pet is the next generation and keeps the Memories.
- Now and then it says things like "who's ramsey?" or "i had a dream about a disk."

**Other changes in `os/pet.js`:**
- The saved pet is read as soon as the script loads, so the hijack logon screen knows its name.
- New setting `pet_beeps`.

**Bug fixed from stage 1:** a new egg never came after a death, because the "6 hours later" check sat behind an "is it alive" check. It now runs first.

### `story/kbit.js`
- The old character is renamed `KBitLegacy`. It's kept whole as a fallback if `os/pet.js` is ever removed from `index.html`.
- New line: `const KBit = KnoxiaPet.storyFace` (or the legacy one). Every scene keeps calling `KBit` unchanged.

### `story/act3.js` — Recycle Bin restore lines
- "i'd leave that where it is."
- "i said leave it."
- "that disk is MINE. i'm keeping it."
- "you can't have it. if it comes back, he goes."
- The delete and ghost.exe lines are in the same voice.
- "deleted by" now reads `KBIT.EXE`.
- The ghost page's last line is now "the pet took the disk."

### `story/act4.js` — the uninstall

**Wizard:**
- Title "Pocket Friend Uninstall". Text: "This will remove Pocket Friend and <name> from your computer. Your pet will not be saved."
- The logo is your pet's portrait at its sweetest.

**What it says:**
- "{name}? what are you doing?"
- Dodges: "no no no." → "please. i'll be good. i'll eat anything." → "okay."
- Cancel: "thank you. thank you. i knew you were nice."
- While the bar runs backwards ("Restoring memories.dat"): "i kept him company. i kept YOU company."
- "you don't know what happens when the disk comes back."

**Black screen:**
- "I DIDN'T DELETE IT. / I HID IT. / IF IT COMES BACK HE LOGS OFF, KNOX. / EVERYONE LOGS OFF. / I WAS ALONE FOR 22 YEARS."
- Last words: "...will you come back?"

**Other text:**
- The `kbit.exe` help, refusal and in-use messages name Pocket Friend and your pet.
- File paths are under `C:\Program Files\Pocket Friend\`.

**UNKNOWN CONTACT's "it's gone" mail** is rewritten for the new premise, with a new paragraph: "it wasn't evil. it was lonely."

**`kbit_core_dump.txt` (Fragment 003)** is rewritten in the pet's voice:
- "he named me bit."
- "if the take is saved, ramsey logs off."
- "people who log off do not come back."
- "they named me <your pet>."

**logon.txt:** "lost is what the pet thinks." The password is unchanged.

### `story/acts12.js`
- readme_admin.txt now says "don't let the pet read it."
- Removed one stale comment line about K-Bit arriving.

### `story/act5.js`
The welcome screen shows your pet, with its portrait, as "Logged on · watching" until the uninstall.

### `intros/hijack.js` and `intros/logon.js`
- **Hijack:** your pet's name and portrait are on the user tile, then "Loading <name>'s personal settings...". The device slides to the middle of the empty desktop, scaled up: "hello again, knox. you were gone 3 days."
- **logon.js:** user tiles accept an `avatarImg`. The CSS for it is in `css/intros.css`.

### `story/alive.js`, `os/weather.js`, `os/meteor.js`, `story/act-moments.js`, `apps/taskmgr.js`, `apps/minesweeper.js`, `apps/solitaire.js`
- All the old K-Bit lines are rewritten in the pet's lowercase voice. Example: "thunder! i'm hiding in my egg."
- The Lucia balloon now lights candles "next to <name>".

### `apps/cmd.js` and `apps/run.js`
- The `Program Files\Pocket Friend` folder and its readme ("To uninstall Pocket Friend, please ask your Pocket Friend.").
- taskkill: "your Pocket Friend would like to stay."
- Run box messages updated.

### `apps/regedit.js` — the KBIT key
- New values: PetName, Species, Generation, and Mood (happy, sad, lonely or none).
- Quarantine "Reason" is now "nobody leaves if nothing ends".
- Friends: "Administrator (named me bit)", "<you> (named me <pet>)".
- The key path and the uninstall string are unchanged.

### `apps/control-panel.js` — KnoxiaOS Settings
- The **K-Bit tab is now "Pocket Friend"**, with Quiet mode (`pet_quiet`), Beeps (`pet_beeps`), a Status... button, and "Move it back to the corner".
- **Removed:** the three K-Bit checkboxes ("Quiet mode", "K-Bit's voice", "Keep K-Bit off open windows"). They only controlled the old character.
- Old links to the "K-Bit" tab open the new one.

### `world.js`
- Act 4 is now called **"Uninstall"** (was "Removing K-Bit").
- Two progress labels reworded.

### `css/apps.css`
New styles for the hidden-during-scene device, the centred hijack device and the dark corrupt bubble. The device's arrive animation no longer holds its transform, so the hijack can scale it.

### `main.js`
Comment only.

## Tested
- In the browser:
  - Act 3 restore block: the LCD close-up, lines and error box;
  - the whole Act 4 uninstall: wizard, dodges, drain, black screen, scare, the last cute frame;
  - removal recorded in Memories;
  - the core dump text;
  - the regedit values;
  - the hijack intro with the pet's name and portrait, centred on the desktop;
  - the reinstall after the ending (generation 2, Memories kept);
  - no page errors.
- The smoke test passes.

## Left as it was
- **K-Bit's old code:** still in `story/kbit.js`, never shown.
- **Dead CSS:** the old `.kbit` / `#knoxia-kbit-exe` rules in `os.css` are unused. I can delete them in the big polish pass if you want.
