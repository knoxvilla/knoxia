# Pocket Friend — stage 3 (OUT on Bliss)

The OUT button now works. The pet jumps out of the device and explores the hill.

## What happens

### Going out
- **Jump out:** press OUT. The pet leaps out of the LCD in an arc and grows from LCD size to full size on the way. It lands on the grass in full colour.
- **The device while it's out:** the LCD shows an open door with a blinking arrow pointing out.
- **Calling it back:**
  - press OUT again;
  - click the LCD;
  - double-click the pet;
  - right-click the pet or the device and choose "Call <name> back".
  - It jumps back in and fades into the screen.
- **When it won't go:**
  - at night (22:00–08:00): "it's NIGHT.";
  - when it's sick or hungry;
  - while the meteor fire is burning on the hill.

### On the hill
- **Moving around:** it walks the grass in front of the crest, hops while it walks, stops to look around and blinks. It turns to face where it's going and has a soft shadow on the grass.
- **Size and layering:** its size scales with the screen (same pixel size rule as the campfire). It sits on the wallpaper, under windows and icons.
- **Patting:** click it for a pat, with its own line ("did you know grass is pixels too?").
- **Light:** it gets darker and less saturated as the hill goes to night. Lightning flashes it white.

### Weather (real Stockholm weather, or the debug weather)
- **Clear by day:** it sometimes naps in the sun and comments on the sun when it lands.
- **Rain:** sad face, shivers when standing still, walks slower.
- **Snow:** happy while walking.
- **Fog:** "is the world still there?"
- **Storm:** the first lightning makes it run home.
- Each comment is said once per outing.

### The campfire
- When the stranger lights his fire, the pet walks over and sits beside it, facing the fire.
- It glows warm orange on the fire side, flickering.
- Shy pets keep a bit more distance.
- It doesn't go home on its timer while the fire burns.

### The meteor
- **While it's out:** when a meteor hits, it panics and flies home ("THE SKY FELL. I SAW IT.").
- **While the grass burns:** it refuses to go out.
- **After rain puts the fire out:** on a later outing it walks to the crater and sniffs around ("someone broke the hill.").
- **Shard:** it has its own lines for the crater ("i know this rock.", "am i from up there?").

### How outings end
- It comes home by itself after 4–7 minutes ("that was fun!").
- It also comes home when bedtime starts, or when it gets hungry or sick. Each has its own line.

### Effect on its needs
- Being out raises happiness a little and costs a little food (less of a boost in rain).
- Outings are never saved: after a reload it's back in the device.

All new lines are written for all 7 personalities.

## Changed files

- **`os/pet.js`:**
  - New "OUT" section: `goOut`, `comeBack`, `fly`, `hillLoop`, `decide`, `drawHillPet`, `drawFlight`, weather, campfire and meteor reactions, `outingCheck`, a lightning listener.
  - 22 new speech entries.
  - Small edits:
    - `press()`: OUT toggles going out and coming back. FEED and PLAY while it's out say where it is.
    - `lcdClick()`: calls it back when it's out.
    - `render()`: the empty-LCD door while it's out.
    - `positionBubble()`: the bubble follows the pet on the hill.
    - The device menu gets "Call back". "Change colour" now explicitly calls `pickColor(false)`.
    - `needsCheck()`: runs the outing check.
    - `loop()`: no LCD wandering while it's out.
    - Shutdown also removes the pet from the hill.
  - **Removed:** the old placeholder OUT line, the `out` speech entry ("one day i'll SEE the hill"). It's replaced by the real thing.
  - Debug: `KnoxiaPet.debug.out()`, `.back()`, `.outing()`.
- **`os/campfire.js`:** exports `FIRE_U`, so the pet knows where the fire is. One word added to the return line.
- **`css/apps.css`:** new `.pf-hillpet` and `.pf-hillshadow` styles.

## Tested
- In the browser:
  - the jump out and back;
  - wandering;
  - clear weather → nap line;
  - rain → sad;
  - meteor impact while out → flees;
  - burning hill → refuses to go out;
  - fire out after rain → walks to the crater and Shard says its line;
  - campfire → walks over and sits by the fire;
  - calling it back.
- The smoke test passes.
