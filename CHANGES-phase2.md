# KnoxiaOS — Phase 2: foundation

Visitors see two new things: the **"Who will use this computer?"** setup on their first visit (the welcome note then greets them by name) and a **Reduce sudden scares** option under Control Panel → Accessibility. Everything else is groundwork for the story.

## Install

1. Copy everything in this zip over your repo (new folders `os/` and `apps/`).
2. Delete these files from the repo:

| File | Why |
|---|---|
| `os.js` | Split into `os/` and `apps/` (below) |
| `orbit.js`, `Stars.js`, `Daylight.js`, `vfs.js`, `style.css` | Never loaded by the live site |
| `services/musicPlayer.js`, `services/notepadStorage.js` | Never loaded |
| old `apps/explorer.js` | The unused module version is replaced by the new `apps/explorer.js` in this zip |

## 1. os.js split into 21 files

`os.js` was one 5,050-line function. It's now 20 classic scripts plus `os/first-run.js`, loaded in order from `index.html`. **No code was rewritten:** I checked with a parser that every top-level statement from `os.js` appears byte-for-byte in the new files, except the four dead ones listed below.

How it works: the files are plain scripts (not modules) that share one global script scope, so a function in `os/windows.js` can call one in `apps/notepad.js` exactly as before. There's still no build step. To add an app later, create `apps/<name>.js`, add a `<script>` tag before `os/boot.js`, and add a line to `launchApp` in `os/start-menu.js`.

| File | Contents |
|---|---|
| `os/core.js` | Shared state, settings helpers, virtual file system, recovered-file installs, app metadata, music engine, `el()` / `makeXPIcon()` |
| `os/windows.js` | Window manager, taskbar buttons, UI sounds, clock, resizing, context menus |
| `os/wallpaper.js` | Wallpaper list and switching |
| `os/start-menu.js` | Start menu and `launchApp` |
| `os/desktop.js` | Desktop icons, taskbar DOM, volume popup, online count, global events |
| `os/easter-eggs.js` | Easter egg tracker, error dialogs, BSOD |
| `os/screensaver.js` | Screensaver |
| `os/lock-screen.js` | Lock screen, Turn Off dialog |
| `os/first-run.js` | **New:** first-visit name setup |
| `os/boot.js` | Welcome note, recovered toasts, shutdown hand-off, `initOS` / `bootDesktop`, `window.KnoxiaOS` |
| `apps/*.js` | One per app: explorer, internet-explorer, recovered-viewers, notepad, media-player, msn, control-panel, system-info, minesweeper, solitaire, paint |

Each file starts with a short comment saying what it holds. The old section headers inside `os.js` didn't match their contents (for example, "Notepad" held Explorer), so they were dropped.

**Dead code removed** (never called anywhere):
- `os.js`: `buildLegacyStartMenu`, `openExplorerLegacy`, `openMusicPlayerLegacy`, and the first of two `showNowPlayingToast` definitions. The second one already overrode it, so behaviour is unchanged.
- `main.js`: `startPublicAccessEntryLegacy`, `startPublicAccessShutdownLegacy`, and the `knoxiaos:orbit` listener with its empty "ORBIT EXPERIENCE" header. Nothing fired that event, and `orbit.js` is gone.

## 2. world.js (new): the machine's memory

Loaded before everything else, available as `World` in OS scripts and `window.KnoxiaWorld` in `main.js`. All progress is stored in one localStorage key, `knoxia_world_v1`.

- **Story:** the 14 steps from the Story Bible as flags (`World.flag(name)`, `World.setFlag(name)`), with the current act worked out from them (`World.act()`, 1–5, or 6 when complete) and the current step (`World.currentStep()`). Changes emit `flag` and `act` events.
- **Existing progress is kept.** The undock flags (Transmission 001, Fragment 002), the unlocked song and "welcome seen" are read from and written to their old localStorage keys, so current visitors lose nothing and the older code still works. The undock events from `main.js` set the matching World flags automatically.
- **Visits:** counted once per browser session, with the gap since the last visit (`World.daysSinceLastVisit()`).
- **Name:** `World.name()`, `World.displayName()` (falls back to "Guest"), `World.setName()`. It's cleaned to 20 characters: letters, numbers, spaces, `' - .`
- **Stockholm time:** `World.stockholm()` (hour, minute, date, `dateKey` like `'03-17'`), `World.isMidnightWindow()` (00:00–03:59), `World.isDate('12-13')`.
- **Sun:** real sunrise and sunset for Stockholm, calculated locally. `World.isNight()`.
- **Weather:** Open-Meteo, no API key, refreshed every 30 minutes and cached. `World.weather()` returns `{ kind: 'clear' | 'cloudy' | 'rain' | 'snow' | 'fog' | 'storm', temp }`. If the request fails, the site runs without weather.
- **Scheduler events:** `minute`, `midnight` (window opens or closes), `night` (sunset or sunrise), `weather`, `idle`, `stuck`.
- **Idle events:** `World.onIdle(fn, { after, minAct, maxAct, oncePerVisit, chance })`. This is the hook for "someone else is using it" moments in Phase 6.
- **Hint timer:** counts active time on the current step, but only while the tab is visible and the visitor isn't idle. Fires `stuck` after 10 minutes (then every 10 more). The answering machine and Security Cam will listen for it.
- **Prefs:** `World.prefs.reduceMotion()` and `World.prefs.reduceScares()`.

## 3. world-debug.js (new): hidden debug panel

**Open it by typing `knoxdebug`** anywhere (not inside a text field), or load the site with `?debug=1`. Type it again to close.

It shows the live act, step, step time, Stockholm time, midnight and night status, sunrise and sunset, weather, visits, name and idle time. Controls:
- jump to any act, or tick individual flags
- fake the Stockholm time: 00:30, 03:58, noon, sunset + 5 min, 17 Mar 23:46, 31 Oct, 13 Dec, 31 Dec
- force the weather
- set the name and visit count
- fire the stuck hint or all idle events
- reset progress (with or without keeping the name), with an in-panel confirm

Faked time and weather last until the tab closes. This file can stay in production, since visitors would need to know the word.

## 4. Smaller changes

- **`os/boot.js` — `bootDesktop`:** first visits now show the name setup before the welcome note. The flag `nameAsked` stops it from appearing again, even if they press Skip.
- **`os/boot.js` — `showWelcomePopup`:** "You made it." becomes "You made it, {name}." when a name was given.
- **`apps/control-panel.js` — `openAccessibilitySettings`:** new **Reduce sudden scares** checkbox (setting key `reduce_scares`).
- **`os/core.js` — `loadTrack`:** `audio.preload = 'metadata'`. Boot calls `loadTrack(0)`, which used to download the whole first song (9 MB) before anyone pressed play.
- **`index.html`:** loads `world.js`, `world-debug.js`, the 20 OS files and `os/first-run.js` in place of `os.js`.

## Tested

Headless Chrome:
- six intros (channel, terminal, crash, shell, disc, phosphor) each boot into the name setup, then the welcome note, then shut down back to the monitor
- all 19 apps open through `launchApp` without errors
- the debug panel's act jump and midnight fake work
- name and progress survive a reload, and a reload in the same tab doesn't count as a new visit

The rare K-Bit intro runs its old 117-second timeline unchanged. It's too slow in the test browser to reach the desktop there, exactly as before this phase.
