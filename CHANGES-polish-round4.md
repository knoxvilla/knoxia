# KnoxiaOS: polish round 4 (how it feels to use)

Audit items covered: U1 window manager, U2 keyboard, U4 sound mixer, U5 one settings page, U6 busy cursors, U7 K-Bit manners and S4 act moments. No existing design was restyled. The new windows (Volume Control, KnoxiaOS Settings, the task switcher) copy their XP counterparts and reuse the existing styles.

## New files
| File | What it does |
|---|---|
| `os/wm-extras.js` | XP window behaviours, dialog keys and busy cursors (details below) |
| `os/mixer.js` | One sound mixer for the site, plus the XP **Volume Control** window |
| `story/act-moments.js` | One clear moment at the start of Acts 2–5 |

`index.html` loads `os/mixer.js` after `os/core.js`, `os/wm-extras.js` after `os/dialogs.js`, and `story/act-moments.js` after `story/act5.js`.

## U1: window manager (`os/wm-extras.js`, `os/desktop.js`, `story/act3.js`)
Some of this already worked: double-clicking the title bar to maximize, remembered positions and cascading. New:
- **Right-click a title bar**, or click the window's icon: the XP system menu (Restore / Minimize / Maximize / Close). Double-clicking the icon closes the window.
- **Right-click a taskbar button:** the same menu.
- **Taskbar right-click menu:**
  - Cascade Windows and Tile Windows Vertically now work. Before, Cascade was greyed out and Tile didn't exist.
  - Show the Desktop now toggles: the second click brings the windows back, and the label reads "Show Open Windows" while they are hidden.
- **Task switcher:** **Alt+`** shows XP's task switcher, and releasing Alt switches. Browsers keep Alt+Tab for the real system, so Alt+` is the reliable shortcut. Alt+Tab also works wherever the browser lets it through.
- **Dragging:** windows can be pushed partly off screen, like XP. Before, they stopped at every edge. At least 90 px stays visible, and the title bar never goes above the top or under the taskbar.

## U2: keyboard in dialogs (`os/wm-extras.js`)
- Applies to message boxes, prompts, Print, Sign the guestbook, Send Message and the zip dialogs:
  - **Enter** presses the default button.
  - **Esc** presses Cancel/No/Close, or closes the dialog.
  - **Tab** cycles inside the dialog.
- The default button gets XP's dark-blue inner ring.
- The K-Bit uninstall wizard is left out on purpose, because its Remove button runs away.

## U4: sound mixer (`os/mixer.js` + every sound source)
- Five channels: **Master, Music, Ambience, Effects, Voices.** Each has a level and a mute, saved in this browser.
- Where each sound is now routed:
  - **Music:** the Media Player (through its analyser), the ending song, recovered-signal playback and the Receiver.
  - **Ambience:**
    - `main.js`: the room, space, boot and shutdown sounds go through the 3D listener, which follows this channel. Five intro and transition tones that used to go straight to the speakers now go through the listener too.
    - `os/weather.js`: rain and storm.
  - **Effects:**
    - interface sounds (`os/windows.js`);
    - dial-up and the printer;
    - CRT thunks;
    - the Act 4 scene and the intros.
  - **Voices:** K-Bit's voice and the answering machine.
- **Tray speaker:** it is now the master volume, like XP. Before, it changed the Media Player's volume and fought with the player's own slider, which stays as the music level. The tray icon shows muted when master is muted or at 0. Double-click or right-click the speaker for **Volume Control** (XP's sndvol32 window, one column per channel).

## U5: one settings page (`apps/control-panel.js`)
- New **KnoxiaOS Settings** applet, first in the Control Panel. It is an XP property sheet with four tabs:
  - **Effects:** Living wallpaper (off = the still Bliss image), Weather on the screen glass, Screen glitches, Reduce motion, Reduce scares, High contrast.
  - **Sound:** the five volume sliders plus **Advanced...** (opens Volume Control), Interface sounds, and the room and space ambience sliders.
  - **K-Bit:** Quiet mode, K-Bit's voice, Keep K-Bit off open windows.
  - **Online:** Show other visitors' cursors, Tell me when someone logs on.
- New settings wired in:
  - `living_wallpaper` → `os/living-wallpaper.js`
  - `weather_glass` → `os/weather.js` (the tray icon, sound and wallpaper still follow the weather)
  - `crt_glitches` → `os/crt-effects.js`
  - `live_cursors` and `logon_balloons` → `apps/visitors.js`. Midnight's phantom cursor is part of the story and stays.
  - `kbit_quiet`, `kbit_voice` and `kbit_avoid_windows` → `story/kbit.js`
- "Sounds and Audio Devices" and "Accessibility Options" now open this sheet on the matching tab. Their old small windows are kept as `openSoundSettingsLegacy` and `openAccessibilitySettingsLegacy` but are no longer reached.
- New app ids: `knoxia_settings` and `volume_control` (in `APP_META` and `launchApp`).

## U6: busy cursors (`os/wm-extras.js` + apps)
The CSS for XP's busy cursors already existed but nothing switched it on. Now:
- Every app launch shows the app-starting cursor for 0.6 s.
- The guestbook shows it while connecting.
- Messenger shows it while signing in.
- Dial-up shows it, over Internet Explorer too.
- Internet Explorer shows it until an outside page has loaded.

## U7: K-Bit manners (`story/kbit.js`, `os/weather.js`, `story/alive.js`)
- He already moved away from windows (Round 1).
- New **Quiet mode**: small talk goes through `KBit.chatter()` and stays silent. Small talk means reactions to opening apps, idle lines, closed files, weather remarks and holiday lines. Clicks and story moments still talk.
- Quiet mode is also on his right-click menu ("Quiet mode" / "Talk more").
- His voice can be turned off in Settings, as well as from his own Mute.

## S4: act moments (`story/act-moments.js`)
These fire about 3.5 s after the act changes during play, never on boot. If a story scene is on screen, they wait until it has finished.
- **Act 2:** radio static, a roll bar, and K-Bit: "Did you hear that, {name}? It came from inside the computer."
- **Act 3:** the screen dims, a low hum plays, and the taskbar clock shows **11:47 PM, 3/17/2004** for three seconds.
- **Act 4:** the picture tears and the sound drops out.
- **Act 5:** a short quiet, one soft chime, then the balloon "Session 0317: Another user is still logged on to this computer."

Sound goes through the mixer. Reduce motion skips the dimming, and Reduce scares skips the tears.

## Small fixes
- **Paint:** the window showed a folder icon; it now shows the Paint icon. The Control Panel, Display Properties and Minesweeper windows also get their proper icons.
- **Now-playing toast:** it now waits while a tray balloon or Messenger toast is showing. They used to overlap.

## Checked
- In a browser:
  - the settings tabs and Volume Control;
  - the mixer maths (master 40% × music 100% = 0.40);
  - the Alt+` switcher;
  - the title bar and taskbar menus;
  - Enter on a message box (picks "Yes");
  - the Act 2 and Act 3 moments.
- Smoke test passed.
- **Not checked:** real speakers. Every sound now goes through the mixer, so please check the levels feel right.
