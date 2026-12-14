# KnoxiaOS — Phase 3: Acts 1–2

The first playable part of the story. A visitor can now go from a calm desktop to the start of Act 3 using only clues inside the site. Every step was played through in a headless browser (details at the end).

## Install

Unzip over the repo (after Phases 1–2). Nothing needs deleting. New folders: `audio/`, `css/`, `story/`.

## How a visitor plays it

| # | What happens | Where in code |
|---|---|---|
| 1 | Knoxia Today changes. Visit 2: "still here" → "still **recording**". Visit 3: new headline "Is the receiver still on?". Visit 5: a `session.knoxia` link that errors. One-visit players see the first edit after 6 minutes, or once UNKNOWN CONTACT has appeared. | `story/acts12.js` → `storyInternalPage` |
| 2 | UNKNOWN CONTACT signs in (45 s into visit 2+, or 3 min into visit 1) and types "it's still recording." then "you left the receiver on again.", then signs out. Replies bounce back as undeliverable. The conversation is saved to *My Documents/Messenger Logs*. | `showUnknownContact` |
| 3 | Opening `offline message.txt` (in Notepad, or with `type` in Command Prompt) triggers an XP **"Found New Hardware: KNOX-01 Receiver"** balloon and a blinking tray icon. The Receiver also appears under All Programs → KNOXIA. | `storyOnFileOpened`, `installReceiver` |
| 4 | **Receiver**, 88–108 MHz with live static. **102.14** (from "02:14" in voice note fragments) plays Morse, and the readout shows `··· ·· ·−·· ···− · ·−·` = SILVER. **103.08** counts down "five… four… three… two… on—" and cuts out. | `apps/receiver.js` |
| 5 | **Command Prompt** (Start → Run → `cmd`, or Accessories). `tracert signal.knoxia` ends at `carrier-91-47.knoxia`. **91.47** on the Receiver is a numbers station reading "one… one… four… seven". | `apps/cmd.js` |
| 6 | **session_backup.zip** in Downloads asks for a password. `silver1147` (not case-sensitive) extracts `readme_admin.txt` (the Administrator's first words) and `static.wav`. After 3 wrong tries it hints: "Two parts. The receiver heard both." | `apps/zip.js` |
| 7 | Playing **static.wav** sounds like noise, but the Media Player switches to a new **Waterfall** view where the sound spells `HKLM\SOFTWARE\KBIT\QUARANTINE`. The image freezes at the end so it can be read. | `apps/media-player.js`, `audio/static.mp3` |
| 8 | **Registry Editor** (Run → `regedit` only, as on XP). Opening that key opens **Act 3**. Other keys hold lore: who changes the homepage, the Administrator's 2004 logon, `ghost.exe` in the Run key, and K-Bit's uninstall string for Act 4. | `apps/regedit.js` |

Throughout: a **Recovery Log** (Accessories → Recovery Log, or click its balloon) counts recovered items, currently out of 16 (14 story steps plus 2 undock signals). It lists what's been found and never hints at the rest.

Bonus: **96.50** on the Receiver is "KNOXIA FM", playing your instrumental demo faintly through the radio speaker.

## New files

| File | What it is |
|---|---|
| `story/acts12.js` | Story wiring for steps 1–8: homepage edits, UNKNOWN CONTACT, Receiver install, ZIP payload, Recovery Log balloons |
| `apps/receiver.js` | KNOX-01 Receiver: dial, knob, LCD, signal meter, Web Audio static, the four stations, live transcripts |
| `apps/cmd.js` | Command Prompt: `help cls dir [/a] cd type echo ver date time whoami hostname ipconfig ping tracert net user tasklist taskkill start title color exit`, with command history (↑/↓). It runs over a virtual C: drive whose folders mirror My Documents and My Music. |
| `apps/run.js` | Run dialog with history. Understands `cmd`, `regedit`, `notepad`, `mspaint`, `winmine`, `sol`, `iexplore`, `msnmsgr`, `wmplayer`, `control`, `rstrui`, URLs and `*.knoxia` addresses. Anything else gets the real XP "Windows cannot find…" error. |
| `apps/zip.js` | Compressed-folder view, Password Needed dialog, extraction progress |
| `apps/regedit.js` | Registry Editor: the five hives, expandable tree, values pane, status bar path |
| `apps/recovery-log.js` | Recovery Log (System Restore style) |
| `os/dialogs.js` | Reusable `xpMessageBox()` and `showTrayBalloon()` (the yellow XP balloon) |
| `os/icons.js` | New SVG icons: Command Prompt, Receiver, Registry Editor, compressed folder, Recovery Log, Run, unknown contact, sound file |
| `css/apps.css` | Styles for all of the above |
| `audio/rx_9147.mp3`, `audio/rx_10308.mp3` | Numbers-station voice clips (generated with espeak-ng, band-passed and clipped like a cheap radio speaker) |
| `audio/static.mp3` | The spectrogram file: pink static with the registry path drawn in the 3.5–12.5 kHz band (inverse-FFT synthesis). Verified readable after MP3 encoding. |

## Changes to existing files

Additions only. Nothing was removed except the lines replaced as listed.

- **`os/core.js`**
  - `makeXPIcon` also checks `XP_EXTRA_ICONS`.
  - `APP_META` has 5 new entries.
  - `session_backup.zip` added to *Downloads*.
  - `ensureAudioCtx` creates a second, high-resolution analyser (`hiResAnalyser`, FFT 2048) for the waterfall. It runs into a muted gain, so nothing plays twice.
  - `loadTrack` connects the source to it.
  - The `ended` handler calls `storyOnTrackEnded`.
- **`os/start-menu.js`**
  - `launchApp` opens the 5 new apps.
  - All Programs: Accessories gains Command Prompt and Recovery Log, and KNOXIA gains Receiver once it's installed.
  - The right column gains **Run...**.
- **`os/windows.js`:** `playUISound` gains `'error'` and `'notify'` tones.
- **`os/boot.js`:** `bootDesktop` calls `storyOnBoot()` (restores the tray icon, schedules UNKNOWN CONTACT).
- **`apps/explorer.js`:** ZIP and program file types (icon, type label, open action), a sound-file icon for `static.wav`, and Explorer re-renders on a new `knoxia:vfs-changed` event.
- **`apps/notepad.js`:** `openNotepad` calls `storyOnFileOpened`.
- **`apps/internet-explorer.js`:** `getInternalPage` asks `storyInternalPage` first. The original page builder is now the inner function `buildBasePage(host)`, with its contents unchanged.
- **`apps/media-player.js`**
  - Visualizer modes are now Spectrum → Oscilloscope → **Waterfall**, with the button label and readout updated to match.
  - Tracks marked `spectral` always show the waterfall.
  - New `drawWaterfall()`: 0–16 kHz bottom to top, scrolling so ~15 s fits the width, frozen when playback stops.
- **`index.html`:** links `css/apps.css` and loads the new scripts in order.

## Tested (headless Chrome)

- Act 1 played with real clicks and keys: contact window, homepage edit, hardware balloon.
- Receiver tuned with the dial and arrow keys. 102.14 shows the SILVER Morse and 91.47 shows "one … one … four … seven"; both set their flags.
- `tracert signal.knoxia`, `net user administrator`, `dir /a C:\` and `type` all print correctly.
- Wrong ZIP password → error. `SILVER1147` → extraction, then Explorer opens the folder.
- static.wav plays to the end, the waterfall shows the full path, and the step flag is set.
- Run → `regedit` → HKEY_LOCAL_MACHINE → SOFTWARE → KBIT → Quarantine → **Act 3**.
- The Recovery Log lists 8 items, and the Start menu shows the new entries.
- No JavaScript errors. The only failed requests are Supabase and Open-Meteo, because this sandbox has no internet.

**Not tested here:** how the generated voices and Morse actually *sound*. Headless Chrome plays audio but I can't listen to it. If the voice is too robotic or quiet, the clips can be regenerated with different settings.
