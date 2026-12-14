# Living Bliss — the wallpaper reacts to the weather

## How it works
The Bliss photo is split into two layers:
- **`wallpaper/bliss_sky.jpg`** (1920×1080, 158 KB): the sky, with the hill removed and filled in so the clouds can move.
- **`wallpaper/bliss_ground.webp`** (132 KB): the hill and the distant hills, cut out with their own transparency.

One WebGL shader (new file **`os/living-wallpaper.js`**) draws them every frame:

- **Sky:** the real Bliss clouds drift slowly with the wind and gently change shape. As the weather turns, new clouds build up on top.
  - **Storms roll in over about 40 seconds.** The clouds thicken and turn grey with dark undersides, and the light drops. Rain only starts once the clouds are mostly there.
  - **Lightning** (in sync with the flash and thunder from `os/weather.js`) lights the clouds from inside and flashes the hill, with a double strike.
- **Hill:**
  - cloud shadows slide across the grass
  - storms darken and desaturate it
  - snow slowly settles on it over several minutes and melts again when the snow stops
  - fog swallows the horizon while the foreground stays visible
- **Air:** slanted rain streaks and three layers of falling snow between you and the hill. The drops on the glass from `os/weather.js` still sit on top.
- **Real Stockholm sun:**
  - golden hour before sunset and after sunrise, with pink-lit clouds and a warm hill
  - twilight fades into a moonlit night: dark blue sky, twinkling stars in the clear parts, grey moonlit clouds and a dark blue hill

It only runs while **Bliss** is the chosen wallpaper and the desktop is visible, at about 24 fps, and it pauses otherwise. "Bliss at Night" stays a static picture. **Reduce motion** draws a still frame whenever the weather or time changes, and **Reduce sudden scares** removes the lightning flash. If WebGL isn't available, the normal `wallpaper.jpg` stays.

## Edited files (nothing removed)
- `os/wallpaper.js`: switching wallpaper calls `KnoxiaLiving.sync()`.
- `os/weather.js`: lightning fires a `knoxia:lightning` event. The trails behind running drops on the glass are now faint light paths that fade out, replacing the dark lines.
- `index.html`: adds `os/living-wallpaper.js`.
- `css/apps.css`: one rule for the canvas.

## Try it
Type `knoxdebug` on the desktop. Press Storm and watch it roll in for 40 seconds, then try Snow (give it a few minutes on the hill), Fog and Clear. Set the fake time to about 30 minutes before sunset for golden hour, and to 22:00 for night.
