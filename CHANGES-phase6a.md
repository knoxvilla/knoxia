# Phase 6a — The alive engine, now visible

The hint timer, special dates and "someone else is using it" idle events were built in Phase 2 but never showed anything. They do now.

## New files
- **`apps/answering-machine.js`** — the KNOX-TEL answering machine: a red LED counter, spinning tape reels, a green LCD transcript and a message list.
  - **Playback:** a synthesized "phone line" voice (formant babble, telephone band, tape hiss and wow). The words type out on the display in sync, and it moves on to the next new message by itself.
  - **New messages:** two old-phone rings, a blinking cassette icon in the tray, and a "You have N new messages" balloon.
  - **Two messages from the night itself** are already there: mamma at 19:12 and D-Money at 22:58.
  - Find it under All Programs → KNOXIA → Answering Machine, or click the tray icon.
- **`apps/security-cam.js`** — CAM 01: a grainy green night-vision view into Ramsey's 2004 bedroom at 8 fps, with REC and a live Stockholm timestamp. It reacts to:
  - the real day or night, and the real weather on the window (rain, snow, lightning)
  - the act: the chair moves between visits more often later in the story
  - Act 3 after midnight: the monitor shows Sound Recorder, the door is ajar, and sometimes someone is sitting in the chair. Reduce sudden scares turns that off.
  - **a sticky note:** after the second hint on a step it shows a keyword (02:14 = FM, TRACERT, REGEDIT, /FORCE…)
  - after the ending: the monitor is off, the chair is pushed in, and the note says "thank you"
- **`story/alive.js`** — hints, idle events and dates.
  - **Hints:** after 10, 20 and 30 minutes of active time on one step, UNKNOWN CONTACT leaves a voicemail. The first is cryptic, the second points to where to look, the third gives the answer. There are 3 hints for each of the 14 steps. Before K-Bit is removed, the first one starts "it's me. keep your voice down."
  - **Idle (Acts 2–5, after 90 s idle, at most once per visit, 60% chance):**
    - two desktop icons swap places,
    - or Notepad opens and types two words (by act: "still here" → "it's listening" → "almost there"),
    - or a second mouse cursor slides off to the Recycle Bin and selects it.
  - **17 March, the crash anniversary:** UNKNOWN CONTACT shows as online, there's a short colour glitch every 3–7 minutes, the clock sometimes flashes "11:47 PM 3/17/2004", and a voicemail arrives: "…22 years today."
  - **1–26 December:** a glowing Swedish advent candlestick (adventsljusstake) sits on the taskbar next to Start.
  - **13 December:** "Glad Lucia!", and K-Bit wears a candle crown.
  - **24 December:** "God Jul!"
  - **31 October:** K-Bit is one level more corrupted than his act, and says "Trick or treat, {name}. I already picked."
  - **New Year's Eve:** from 23:00 the clock counts down (−mm:ss). At midnight there are fireworks on the glass and a "Gott nytt år!" balloon. On 1 January there's a welcome balloon.

## Edited files (nothing removed)
- `world.js`: new `World.stepHints()` and `World.forceHint()`.
- `world-debug.js`: "Stuck hint now" now gives the real next hint level.
- `os/windows.js`: the clock asks `storyClockOverride()` first (countdown, 17 March).
- `os/boot.js`: calls `storyAliveBoot()` for the voicemail tray and dates.
- `os/start-menu.js`, `os/core.js`: Answering Machine and Security Cam added to All Programs → KNOXIA.
- `os/icons.js`: new `phone` and `cam` icons.
- `index.html`: adds the three new scripts.
- `css/apps.css`: styles appended.

## Testing
- **Debug:** `knoxdebug` → "Stuck hint now" for voicemails. Set a fake date for the special days (e.g. 13 Dec, 31 Dec 23:59).
- **Tested headless:** hints at all three levels, playback, the cam (night), Lucia, the NYE countdown, fireworks and the Notepad idle event.
