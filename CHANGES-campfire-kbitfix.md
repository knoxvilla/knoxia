# KnoxiaOS: campfire on the hill + K-Bit off-screen fix

## Campfire (new: `os/campfire.js`, loaded after `os/living-wallpaper.js`)
Some nights a hooded figure with goggles and a scarf (pixel art, Al Bhed style) walks onto the Bliss hill, crouches, lights a fire and sits by it.
- **Timeline:**
  - walks in from the right (14 s);
  - strikes sparks and the fire grows (6 s);
  - sits for 2½–4 minutes, poking the fire every 20–45 s (each poke flares the light);
  - stamps it out and walks off to the right;
  - the embers glow for 45 s.
- **Light:** `os/living-wallpaper.js` got a firelight term in its shader: a warm pool on the grass, squashed like a ground plane at a low angle, with a hot core and a long soft tail.
  - It multiplies the grass colour, so lit grass turns yellow-green, like real firelight.
  - There's a faint warm haze in the air over the flames.
  - It flickers with the fire.
  - New wallpaper API: `mapImage`, `setFire`, `animating`, `night`, `active`.
  - In still mode, or with Reduce motion on, the light is steady and only redrawn when it changes, so it costs nothing.
- **Talking:** click him for a pixel speech bubble in **Al Bhed** (FFX letter swap), drawn with its own 5×7 pixel font.
  - Lines join the pool by act: atmosphere first, then hints. Act 2: "one zero two point one four". Act 3: "the bin is not empty". Act 4: "the floppy remembers". Act 5: "the song is the password". After the ending: "thank you for staying".
  - All of this is **placeholder writing**, in `LINES` at the top of the file.
  - The cursor turns into the hand when you hover over him.
- **Sound:** a soft crackle on the mixer's ambience channel while it burns (silent if interface sounds are off).
- **When:**
  - only with the living wallpaper on, at night;
  - only in clear, cloudy or fog weather (rain puts the fire out early);
  - only after 3+ minutes on the desktop;
  - a 35 % chance per minute, at most once a night, and 40 minutes between scenes;
  - never with Reduce motion on, or during story scenes.
- **Debug:** `KnoxiaCampfire.play({ fast: true })` or `KnoxiaCampfire.stop()` in the console.
- **`css/apps.css`:** `.campfire-layer` (pixel canvas over the wallpaper, under icons and windows) and the hover cursor.

## K-Bit off-screen fix (`story/kbit.js`)
- **Symptom:** his bubble sat in the top-left corner, pointing at nothing, with K-Bit nowhere to be seen.
- **Cause:** the bubble was placed from K-Bit's on-screen box even when that box was empty. That happens when he isn't laid out yet, is still hidden, or was never positioned. His show() positioned him only on the next animation frame, and animation frames never run while the tab is in the background. An empty box reads as 0,0, hence the corner.
- **Fixes:**
  - **When he appears:** he is positioned immediately, plus once more on the next frame.
  - **Before every bubble:** `ensurePlaced()` puts him back on his spot if he isn't on screen. If he still has no box, the bubble isn't shown.
  - **Self-heal:** `clampIntoView()` (runs every frame) sends him back to his spot when he is mostly off screen, and only nudges him in when he's just over an edge. The 1.5 s check does the same.
  - **Back to the tab:** returning to the tab re-places and redraws him.
- **Not touched:** story scenes that move him themselves (`kbit-hijack-center`).
- **Tested:** cleared his position, then made him talk: he went back to his spot with the bubble above him. Pushed him 400 px above the screen: he came back to his spot within 1.5 s.
