# KnoxiaOS: polish round 5 (performance)

Audit items covered: R1 (pause rule), R2 (first load), R3 (GPU fallback) and R4 (audio unlock). Nothing visual changed.

## What was measured
On a machine without a real GPU (the test browser):
- The desktop at idle used **~100 % of the main thread**. Almost all of it was the living wallpaper.
- The 3D scene already stops rendering while the desktop is up, so it costs nothing there.
- The page downloaded **about 10 MB of sound** before the landing page was even clicked.

## R3: living wallpaper picks its own quality (`os/living-wallpaper.js`)
There are three levels.
- **0, full:** as before.
- **1, reduced:** rendered at 60 % size and stretched. The clouds are soft, so it barely shows.
- **2, still:** the wallpaper is redrawn every 5 s instead of animating. It still follows the weather, storms, snow and day/night.

How it works:
- After each start it watches 4 s of frames.
- If the draw call blocks for more than 14 ms, or frames arrive fewer than ~16 times a second (the target is 24), it steps down one level and checks again.
- The level is kept for the visit (`sessionStorage knoxia_living_quality`) and logged in the console.
- New API: `KnoxiaLiving.quality` and `KnoxiaLiving.setQuality(n)` (handy from the console).
- **Result on the GPU-less test machine:** idle CPU went from ~100 % to **4.7 %**. A normal laptop stays at full quality.

## R2: first load (`main.js`, audio files, two images)
- **Load order:**
  - `boot.mp3` and `shutdown.mp3` load right away. They replace the wav files: 50 KB + 65 KB instead of 190 KB + 705 KB.
  - **Room ambience** (`ambience.mp3`) now starts loading once the CRT model has loaded, and on Enter at the latest. Before, it loaded before anything else.
  - **Space ambience** (`ambience-space.mp3`) is only used by UNDOCK. It now loads when the browser is idle after the landing page appears. If UNDOCK starts before it has arrived, it fades in as soon as it does (`loadSpaceAmbience`, `startSpaceAmbienceLate`).
  - The **ghost-desktop image** (`wallpaper_night.jpg`, 1 MB, UNDOCK only) also waits for idle (`loadGhostImage`).
- **Re-encoded at 96 kbps** (was 160 kbps): `ambience.mp3` went from 3.8 MB to 2.3 MB and `ambience-space.mp3` from 4.6 MB to 2.7 MB. It's a room hum, so the difference is inaudible.
- **Resized images:** `icons/knox.png` went from 631 px / 340 KB to 256 px / 65 KB. It was only ever shown at up to ~96 px. `icons/Machina.png` went from 1068 px / 927 KB to 160 px / 43 KB. It is a 40 px avatar.
- **Originals:** the wav files, the 160 kbps mp3s and the full-size PNGs are in `tools/originals/`. Nothing is lost.
- **Not done, on purpose:**
  - **Loading app scripts on first open.** All the JavaScript together is ~1.1 MB, and many apps register story hooks when they load, such as mails and VFS files. Splitting them would risk breaking the story for little gain. The assets were the real weight.
  - **A real progress bar.** That would change the landing page, so it waits for your call.

## R1: background rule
- `os/mixer.js`: while the tab is hidden, the **ambience channel is silent** (room hum, space, rain). Music and voices keep playing, like a song playing on a real PC.
- Animations driven by `requestAnimationFrame` (wallpaper, weather glass, 3D) already stop in hidden tabs. What kept running were the timers:
  - `story/kbit.js`: K-Bit stops drawing while the tab is hidden. He checks once a second instead of 12 times.
  - `os/desktop.js`: the online-count poll skips hidden tabs.

## R4: first click unlocks all audio
- **Before:** the site creates several AudioContexts (interface sounds, music, the 3D scene, weather, receiver, scenes…), and browsers start each one suspended until a click. Some only resumed when their own code remembered to.
- **Now:** every context registers itself. `mixOut` does this automatically, and `main.js`, `os/core.js` and `os/windows.js` register theirs. The **first click, key press or tap resumes all of them** (`unlockAllAudio` in `os/mixer.js`).

## Checked
- The landing page no longer requests the space ambience or the night image.
- Auto-quality stepped 0 → 1 → 2 on the test machine.
- All AudioContexts were `running` after the first click.
- The smoke test passed.

## For you to check on your machine
- Open the console on the desktop and look for a `[living wallpaper] quality …` line. If there isn't one, your machine runs it at full quality, which is the expected result.
- UNDOCK straight after loading: the space ambience should fade in within a few seconds.
