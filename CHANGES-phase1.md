# KnoxiaOS — Phase 1 fixes

Landing page download: **108.6 MB → 13.1 MB**. While the XP desktop is open, no 3D frames are drawn (0 draw calls, measured).

## Files to delete from the repo

| File | Why |
|---|---|
| `ambience.wav`, `ambience-space.wav` | Replaced by `ambience.mp3` / `ambience-space.mp3` |
| `music/covermain.png` | Replaced by `music/covermain.jpg` |
| `ambience.wav.asd`, `shutdown.wav.asd` | Ableton analysis files, not used by the site |
| `wallpaper_night.png`, `sticker.png`, `scratches.png`, `monitor_frame.png`, `fan_whir.mp3` | Not referenced anywhere in the code |

`orbit.js` stays in the repo for now. It's just no longer loaded.

## Assets (replace or add)

| File | Before | After | What changed |
|---|---|---|---|
| `music/track_01.mp3` | 51.9 MB | 9.4 MB | Was an uncompressed 16-bit WAV with a .mp3 name. Now a real MP3, LAME V0 (~245 kbps VBR). |
| `music/track_02.mp3` | 30.2 MB | 3.5 MB | Was a 24-bit WAV. Now real MP3 V0. |
| `music/love u 4 life (demo 2024).mp3` | 31.0 MB | 3.6 MB | Was a 24-bit WAV. Now real MP3 V0. |
| `ambience.mp3` (new) | 33.9 MB as .wav | 3.8 MB | 160 kbps MP3 |
| `ambience-space.mp3` (new) | 60.3 MB as .wav | 4.5 MB | 160 kbps MP3 |
| `crt_monitor.glb` | 10.3 MB | 0.7 MB | Geometry untouched. The 4096² PNG body texture is now a 2048² JPEG (q88) and the 1024² PNG is a JPEG. GPU memory for the texture drops from ~89 MB to ~22 MB. No loader change needed. |
| `music/covermain.jpg` (new) | 8.8 MB as 2316² PNG | 156 KB | 800² JPEG, which is still sharper than any size it's shown at |

Ambience loops are now MP3. Chrome and Firefox trim the MP3 encoder padding, so the loop should stay seamless. If you hear a tiny gap at the loop point in Safari, tell me and I'll switch those two files to a different format.

## main.js

1. **Ambience paths** (audio section, ~line 82 and 89). `'./ambience.wav'` → `'./ambience.mp3'`, `'./ambience-space.wav'` → `'./ambience-space.mp3'`.
2. **Version constant** (after `let appState`). Added `const KNOXIA_BUILD = window.KNOXIA_BUILD || {...}`, which reads the version that os.js defines.
3. **Version strings replaced** (four lines). `'KNOXIAOS BUILD 2025 // INCOMING'`, `'OS:   KnoxiaOS Build 2025'`, `'KnoxiaOS v1.0.4'` and `'Build:    2025.06'` now build their text from `KNOXIA_BUILD`. In-world hardware labels (`KNOXIA BIOS v1.0`, `KNOXIA MACHINA v1.0`, the decoder and Notepad versions) are left as they were.
4. **Star tints kept** (`buildSceneAStars`). Added `geo.userData.baseColors`. The twinkle loop in `animate()` now multiplies those base colors instead of `colors.setXYZ(i, tw, tw, tw)`, which used to turn every warm or blue star grey after 50 ms. The twinkle range changed from 0.4–1.0 to 0.7–1.2, so overall brightness stays about the same.
5. **BIOS footer** (`drawTerminalMenu`). The footer font shrinks one pixel at a time until `UP/DOWN  ENTER select  ESC close` fits inside the screen. Before, it ran off the right edge.
6. **Reduced motion** (`reducedMotionEnabled`). If the visitor hasn't set the in-site option, it now follows the device's `prefers-reduced-motion` setting. Previously it only read localStorage, so first-time visitors always got full motion.
7. **Flight pause** (pointer lock section). Browsers use the first Esc to release the mouse and never pass it to the page, so the HUD now switches to `PAUSED    CLICK - RESUME    ESC - RETURN TO MONITOR` and clears held movement keys. A second Esc returns as before. Added `setFlightPaused()`, the `FLIGHT_HUD_TEXT` constant (the original HUD text, moved), and a `pointerlockerror` listener for when the automatic lock on undock is refused.
8. **Render loop** (`animate()`). Added an early `return` while `appState === 'OS_ACTIVE'`. The canvas is `display:none` then, but the loop used to keep rendering the full scene, recalculating 12,000 star colors every 50 ms, and updating the relay, ghost and signal field. Every shutdown path sets `appState = 'SHUTTING_DOWN'` first, so rendering resumes automatically (tested).

Nothing was removed from main.js except the four replaced version strings, the grey `setXYZ` line, the single-line footer `fillText`, and the one-line localStorage check in `reducedMotionEnabled`. Each was replaced, as described above.

## os.js

1. **Version constant** (new block above "Supabase config"). `const KNOXIA_BUILD = { version: '0.9.0', build: '2026.11' }`, also exposed as `window.KNOXIA_BUILD`. **This is the only place to change the version now.** I picked 0.9.0 because your last commit was 0.8.
2. **Song sizes in the file system.** `Silver (demo 2025).mp3` now shows 9.0 MB (was 5.8 MB) and `Untitled (Instrumental, 2025).mp3` shows 3.3 MB (was 4.9 MB), matching the real files.
3. **Cover art.** Both `'./music/covermain.png'` references are now `'./music/covermain.jpg'`.
4. **Reduced motion default.** Added `PREFERS_REDUCED_MOTION` above `settingEnabled`. The four `reduce_motion` checks (window minimize and restore animations, the body class, and the default state of the Control Panel checkbox) use it instead of `false` as the fallback.
5. **Ambience after the last song** (`loadTrack` → `ended`). Added an `else` branch: when the last track ends with repeat and shuffle off, the room ambience fades back in instead of the desktop going silent.
6. **System Properties version.** Now `Version ${KNOXIA_BUILD.version} — Build ${KNOXIA_BUILD.build}`, replacing `'Version 1.0.4 — Build 2025'`.
7. **Screensaver** (`startScreensaver`).
   - It skips and reschedules itself if music is playing.
   - Movement is scaled by real elapsed time, so the logo moves at the same speed on 120/144 Hz screens (before, it ran 2–2.4× faster on them).
   - `dismiss()` removes whichever one-shot `keydown`/`mousemove` listener didn't fire.
   - `touchstart` now counts as activity, so phones reset the idle timer.
8. **Welcome note** (`showWelcomePopup`).
   - z-index is 1050 instead of 1200, so it sits under app windows (they start at 1101) instead of covering them.
   - It fades out by itself 30 s after the message appears.
   - The close button and the auto-fade share a new `dismissWelcome()` function, which replaces the inline click handler.

## index.html

- Removed `<script src="orbit.js"></script>`. Nothing on the live site starts the Orbit experience, and the file was loaded on every visit. The old listener in main.js is left in place, unused.

## Not changed (as agreed)

Undock stays hidden behind the monitor click and the BIOS menu. The music content, streaming links and Bliss are untouched. The Messenger CAPTCHA needs a Cloudflare Turnstile site key plus a Supabase dashboard setting, which I'll walk you through when we reach Messenger.
