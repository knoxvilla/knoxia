# KnoxiaOS — Phase 4b: the intros

The two intros you flagged are replaced: the synthwave disc becomes **Camcorder** and the blue object loader (shell) becomes **Remote session**. The green terminal with the neon emblem becomes a real-feeling **POST**, the crash intro keeps its BSOD but loses the glowing emblem in favour of a **Safe Mode menu**, and the rare K-Bit hijack is rebuilt. Every new intro follows one rule: *imitate something a 2004 computer really did*, with no glowing logos, neon or sci-fi HUD labels.

## Install

Unzip over the repo (after Phases 1–4a). Nothing to delete yet; see "Old intros" below.

## The rotation now

| Intro | Status | What happens |
|---|---|---|
| **POST** | new (replaces terminal) | BIOS self-test with a counting memory test, the single beep, drive detection, then a boot screen with three blocks sweeping. Story: `Primary Slave : SESSION_0317 ... not responding` is always there. From Act 2 a quarantined `A_DRIVE.IMG` appears, and from Act 3 the memory test stalls on a bad block. Press **Delete** during POST: "SETUP is locked by the Administrator." Shutdown: "KnoxiaOS is shutting down..." then "Saving your settings...". |
| **Crash** | trimmed | Phosphor dive, screen crash and BSOD as before, then the **"KnoxiaOS did not start successfully"** text menu. It's interactive (↑/↓ + Enter, or it starts normally after 5 s). *Safe Mode* boots with "Safe Mode" in the four corners, and *Safe Mode with Command Prompt* also opens Command Prompt. From Act 3, *Last Known Good Configuration* is dated 17/03/2004 23:47 and refuses: "still in use by another user." |
| **Remote session** | new (replaces shell) | Dial-up window ("Dialing 555-0317...") with a synthesised modem handshake: DTMF digits, answer tone, screech. Then "KNOXNET is now connected", a Remote Desktop Connection to KNOXIA-PC, and a logon that types **guest** by itself. The desktop arrives with the full-screen connection bar, which slides away. From Act 3 it notes: *Administrator is already logged on (session 0317, disconnected).* Shutdown: "Disconnecting...", then "Your remote session has ended." |
| **Camcorder** | new (replaces disc) | The real 3D monitor in a dark bedroom (desk, wall, poster, shelf, warm desk lamp, cold screen glow), filmed handheld on MiniDV: REC, SP, battery, `17 MAR 2004`, a ticking `11:46:52 PM`, autofocus hunting, grain and scanlines. The camera walks in while the CRT boots to the desktop, then the tape tracking rolls and cuts into the real desktop. After the ending, the date and time show the visitor's real Stockholm time. Shutdown: "◀◀ REW" with the desktop jittering, then "■ STOP" on a VCR-blue screen. |
| **Channel menu** | unchanged | Left for a later polish pass |
| **Phosphor** | unchanged | Left for a later polish pass |
| **K-Bit hijack** (1.5%) | rebuilt | A blinking cursor that goes on too long, then the boot bar starts and freezes. An empty, dim desktop shows "K-Bit has been waiting for you. Would you like K-Bit to help you today?" A cursor that isn't yours drifts to **No**, hovers, then clicks **Yes**. K-Bit appears big in the middle: "Hello again, Knox." (or "You were gone 6 days." / "I don't know your name yet. I will."). Then the desktop loads as if nothing happened. About 20 seconds; shuts down like POST. |

**Test any intro with `?transition=post`, `remote`, `camcorder`, `crash`, `hijack`, `channel` or `phosphor`.**

## Old intros

The old disc, shell, terminal and public (comedy K-Bit) intros are **out of the rotation but still in `main.js`**, so you can compare them with `?transition=disc`, `shell`, `terminal` or `public`. Once you're happy with the new ones, I'll delete them in one pass. That's roughly 1,400 lines of `main.js` plus their CSS in `os.css`.

## Files

| File | What |
|---|---|
| `intros/common.js` | **New.** `IntroKit`: intro layers, timing (respects reduced motion), generated beeps and noise, the XP-style boot screen, hand-off to the desktop, CRT preview drawing |
| `intros/post.js` | **New.** POST intro + shutdown |
| `intros/safe-mode.js` | **New.** The Safe Mode menu used by the crash intro, plus the Safe Mode desktop |
| `intros/remote.js` | **New.** Remote session intro + shutdown |
| `intros/camcorder.js` | **New.** Camcorder intro (builds the bedroom in the 3D scene, then removes it) + rewind shutdown |
| `intros/hijack.js` | **New.** Rare K-Bit hijack |
| `css/intros.css` | **New.** Styles for all of the above |
| `index.html` | Loads `css/intros.css` and the six intro scripts before `main.js` |
| `os/first-run.js` | `showFirstRunSetup` waits while the hijack or the Safe Mode menu is on screen, so the name box can't steal their keys |
| `css/apps.css` | K-Bit's speech balloon z-index 12501 → 13660, so it stays readable above the hijack's dim tint |

### Changes inside `main.js` (additions only, nothing deleted)

1. **`selectTransitionMode`:** new names `post`, `remote`, `camcorder` and `hijack` (with aliases). The rotation is now `channel, post, crash, remote, camcorder, phosphor`, and the 1.5% rare pick is `hijack` instead of `public`. `hijack` was removed from the old `public` alias list.
2. **`pluginIntro()`:** a one-line helper that returns `window.KnoxiaIntros[mode]` if a plug-in intro exists for the current mode.
3. **Enter button handler:** plug-in intros run their `preview()` first. Those with `skipZoom` (Camcorder) cut straight to their footage instead of flying into the glass. Crash mode sets `window._knoxiaIntroBusy` at the start.
4. **`enterStarRoom`:** plug-in intros take over here and call `finishOSArrival` when done.
5. **`knoxiaos:shutdown` listener:** plug-in intros handle their own shutdown.
6. **`startCrashRecoveryFailure`:** after the BSOD it hands over to `KnoxiaIntros.safeMode.run()`. The old glowing-emblem recovery screen code is still there, but unreachable while `intros/safe-mode.js` is loaded.
7. **`window.KnoxiaIntroHost`** (just before `animate()`): what intros may use from the module: the scene, camera, monitor, CRT screen canvas, sounds, `prepareOSForArrival`, `finishShutdownAtMonitor`, `beginShutdownAudio()`, `markScreenDirty()` and reduced motion.

## Tested (headless Chrome)

- **Boot → desktop → shutdown → monitor:** POST, Remote, Camcorder, Crash, Channel and Phosphor.
- **Safe Mode menu:** the arrow keys select *Safe Mode with Command Prompt*, which boots with the 4 corner labels and Command Prompt open.
- **Hijack:** the cursor goes No → Yes, K-Bit greets "Hello again, Knox.", then the icons return and K-Bit stays in his corner.
- **Bugs fixed during testing:**
  - The Camcorder room was far too dark: the lights were tuned for a different scale.
  - The name setup could steal keys from the Safe Mode menu on a first visit.
  - The hijack's fake cursor stayed on top of K-Bit.
  - The hijack balloon sat under the tint.

**Not tested here:** the generated sounds (modem handshake, POST beep, tape hiss) and the real-time pacing. Headless frames are slowed by screenshot overhead, so timings are best judged in a real browser.
