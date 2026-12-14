# KnoxiaOS: the meteor (shared world event)

A rare meteor hits Bliss for **everyone at once**. The hill burns until it really rains in Stockholm, and then Bliss slowly recovers. It happens either naturally (about once a month) or because someone solved the ORBIT puzzle. When someone summons it, their name is announced to everybody.

## Setup: run once in Supabase
`supabase/migrations/20261121c_meteor.sql`: SQL Editor → New query → paste → Run. It is safe to run again, and it was tested on Postgres 16 here, including running it twice.
- **`knoxia_meteor`:** the events. The site can only read them.
- **`knoxia_private`:** a secret salt plus the puzzle answer, stored as a SHA-256 hash only. The site has no access to this table.
- **`knoxia_meteor_attempts`:** throttles guessing to 30 tries a minute across all visitors.
- **`knoxia_meteor_tick()`:** natural meteors.
  - Each night has a 30 % chance, at a secret fixed minute between 21:00 and 03:00 Stockholm time.
  - It only applies once 30 days have passed since the last impact.
  - It does not depend on how many people are online. Simulated, that comes to about one every 32 days.
- **`knoxia_meteor_summon(answer, who)`:** returns `ok`, `wrong`, `busy` or `cooldown:<date>`. The name is cut to 20 characters and run through your Messenger word filter if it exists. A blocked name becomes "someone".
- **`knoxia_meteor_rain()`:** the first rain report counts.
- **The 30-day cooldown applies to every impact,** natural or summoned, and is enforced by the database.
- **Realtime:** the table is added to `supabase_realtime`, so everyone online gets the event live.
- **Handy commands** (also listed at the top of the SQL file): how to change the puzzle answer, and how to delete a meteor early for testing.

## Visuals (`os/living-wallpaper.js`, all in the shader)
- **Approach (5.5 s):**
  - A jagged rock with glowing cracks inside a plasma envelope, with a turbulent flame trail and a white-hot core.
  - A black smoke wake behind it, and five burning fragments breaking off.
  - It swells as it nears and lights the clouds and the hill on its way down.
  - A rumble shakes the screen during the last 2 s.
- **Impact:**
  - A white flash and a shockwave ring that bends the picture.
  - A hard screen shake (2 s).
  - A billowing fireball (white-hot heart, orange body, sooty edges, shaded folds) that climbs and turns into the smoke column, flooding the hill with light.
- **Firestorm:**
  - A jagged fire front spreads over the grass in about 90 s.
  - A smoke column rises from the crater, lit orange from below, with a haze sheet.
  - The sky turns red-orange and the stars vanish. Embers rise.
- **Aftermath:** the smoke thins, but the grass keeps burning in patches. The crater is a rough bowl with thrown-out dirt, a molten heart and a ragged glowing lip.
- **Rain:** the fire dies down over **an hour**, not at once, while steam rises from the crater. If it's already raining at impact, it still erupts, then the rain starts winning.
- **Charred:** an ash-grey, sooty, fine-grained scar that reads at night too, with embers dying out.
- **Recovery:** over **4 days**, green creeps back from the outer hill in patches. The crater fades last.
- **Accessibility:** Reduce motion removes the shockwave and the shake, and Reduce scares tones down the flash and the shake.
- **Performance:** in still mode (weak computers) the state is redrawn every 5 s, and smoothly during the first 2 minutes.

## Driver (`os/meteor.js`, new)
- **Shared state:** every visual is calculated from two shared moments, the impact time and the rain start, so all visitors see the same hill whenever they arrive.
- **Sync:** the event is loaded on boot, followed live (realtime) and re-checked every 3 minutes. At night the browser asks the database for natural meteors every 4 minutes.
- **Rain reports:** when the live weather shows rain or storm over a burning hill, the browser reports it. That starts the one-hour die-down for everyone.
- **Announcements:**
  - **Live:** a tray warning, "Unidentified object entering the atmosphere above Bliss", as it appears. After the impact, a system message: "A meteor has hit Bliss. It was called down by: NAME" (or "Nobody called it. It just came."). The summoner sees "you". K-Bit panics, or in Act 3+ says "Oh. It found us."
  - **Later visitors:** one balloon per meteor: still burning, rain putting it out, or growing back, plus who did it.
  - **Knoxia Today:** a headline such as "METEOR STRIKES BLISS. HILL STILL BURNING".
- **Sound (mixer):**
  - a roar that rises during the approach;
  - a boom that lands a moment after the flash, like real distance;
  - a low burning rumble while the hill is on fire;
  - steam hissing in the rain.
- **Debug (only you see it):** `KnoxiaMeteor.debug({ at: 25 })` shows 25 s after impact. You can add `rainAgo: 600` and `freeze: true`. `KnoxiaMeteor.clear()` removes it.
- **`index.html`:** loads `os/meteor.js` after `os/campfire.js`.

## The ORBIT puzzle (placeholder, change it freely)
1. **The registry** (`apps/regedit.js`): `HKEY_LOCAL_MACHINE\SOFTWARE\Knoxia\Orbit` has these values:
   - `Object = KX-1147`
   - `State = parked above the hill`
   - `Wake = orbit.exe <object> <word>`
   - `Word = the hill, in the language of the fire`
2. **The campfire figure** (`os/campfire.js`): sometimes (18 % of clicks) says, in Al Bhed, "the word is the hill" or "say the hill in my words and it will wake".
3. **The word:** "the hill" is Bliss, and in Al Bhed that is **PMECC**.
4. **Command Prompt** (`apps/cmd.js`, which also has `orbit.exe` in system32): `orbit KX-1147 PMECC`. Case and spacing don't matter. Wrong words print "No response. The attempt was logged." During the cooldown it says when the object returns.
- The answer exists only as a hash in your database. To change it, see the SQL file header.

## Other changes
- `os/campfire.js`: the figure doesn't come while the hill is burning.
- `story/acts12.js`: the Knoxia Today page calls `KnoxiaMeteor.headline()`.
- The ash texture is refined (finer grain, less camouflage-like).

## Checked
- The SQL ran twice on Postgres 16. Tested there:
  - right answer → ok, wrong answer → wrong;
  - cooldown, with the next date;
  - rain ignored before the impact, then accepted;
  - anonymous users can't insert rows or read the private table.
- In a browser: a simulated live summoned event showed the warning, the streak, the impact, the message box and K-Bit's line. ORBIT in Command Prompt works, and offline it says "uplink lost".
- The smoke test passed.
- **Needs your Supabase to test for real:** run the SQL, then `orbit KX-1147 PMECC` (this uses up the 30-day cooldown; delete the row to reset it).

---
## Update: a much harder impact
**Picture**
- **`os/meteor.js` → `whiteout()`:** a white-out over the **whole OS**, windows and icons included. It holds pure white for a moment, then burns down through orange (`.meteor-whiteout` in `css/apps.css`). Reduce scares makes it a soft flash.
- **The CRT tears, splits and rolls** right after the hit (`CrtGlitch`).
- **Camera:** a punch-in (6 % zoom), with the shake roughly doubled (38 px) and a little rotation, for 3 s.
- **Shader (`os/living-wallpaper.js`):**
  - **Shockwave:** two rings, about three times the bend, and the ground ripples.
  - **Debris:** 16 burning rocks thrown out in arcs, falling back under gravity with trails.
  - **Dust wave:** a churning brown wall racing outward along the ground.
- **White-out timing:** pure white for 0.15 s, then a slower burn-down (`s.boom`).

**Sound** (all through the mixer's Effects channel, with a compressor so it's loud without clipping)
- **Approach:**
  - a whistle dropping from 2.6 kHz to 380 Hz (Doppler);
  - a sub rumble that swells;
  - plasma crackle that gets denser;
  - the roar opening up.
- **Impact, in layers:**
  - a sharp crack;
  - a sub drop (95 → 18 Hz) driven into saturation;
  - a second low tone;
  - a 6-second boom body;
  - a 5.5-second dark reverb tail;
  - 60 debris impacts raining down over 5 s;
  - two aftershocks.
- **Ringing ears** (a 4.1 kHz tone fading over 6 s), and **everything else ducks** to 12 % and comes back over 5 s (`knoxia:duck` in `os/mixer.js`). Neither happens with Reduce scares.
