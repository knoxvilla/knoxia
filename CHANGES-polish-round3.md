# KnoxiaOS: polish round 3 (first impression) + tray icons

This round covers V6 (landing page), V7 (first run) and U3 (story start) from the audit, plus new tray icons. The Recycle Bin icon is noted for the big polish pass.

## Landing page (V6): REVERTED
Knox rejected the redesign (centred title, POWER ON button, closer camera, extra lights) because it didn't fit the site's theme. `index.html` and `main.js` are back to exactly how they were before this round.
The one thing kept is invisible: **Enter** powers on from the landing page and **Esc** closes Info (a keydown handler in `main.js`, skipped while the CRT terminal menu is open).
The V6 audit item stays open until there is a direction that fits the XP/2004 world.

## First run (V7)
**`os/first-run.js`**
- **Bug fix:** the setup screen was mounted inside `#desktop`, so the taskbar showed through it. It now mounts on `#os-layer`, and the taskbar is hidden (`.kfr-hidden`) until setup closes.
- XP-style top bar with a small K logo, a light sweep across the middle panel, and "Step 1 of 2" in the bottom bar.
- New **"Thank you!"** page after you enter a name: "Welcome, {name}. KnoxiaOS is ready. Someone left a few things on this computer for you." Finish, Enter or 2.8 s moves on. Skip still goes straight to the desktop.
- **Bug found while testing:** the Enter that submits the name also clicked Finish on the next page. Fixed with `preventDefault` and a delayed focus.
- The name box now tries to take focus a second time at 700 ms, in case an intro was still fading out the first time.
- `finish()` was split into `finish` → `thankYou` → `close`. It still sets `nameAsked` and calls `onDone`.

**`os/dialogs.js`**
- `showTrayBalloonNow` has a new `variant: 'msn'`: the MSN Messenger toast that rises from the tray (blue header, avatar, "**X says:**"). New options: `from`, `heading` and `id`. It uses the same queue as the yellow balloons, so the two never overlap.

**`os/windows.js`**
- New `playUISound('msn')`: a brighter three-note bell for Messenger toasts.

**`os/boot.js`** (functions replaced, explained here)
- `showWelcomePopup()`: the hand-built "Personal message" window (typing dots, custom keyframes) is replaced by an MSN toast from Ramsey Knox. The message now ends with "look around. start with the homepage." Clicking it opens Internet Explorer. The once-only cache flag is unchanged. The toast carries `id="welcome-popup"`, so K-Bit still waits for it.
- `showRecoveredSignalToast()` and `showRecoveredFragmentToast()`: the custom toast is replaced by standard yellow balloons that queue. Clicking opens Recovered Signals or My Pictures.

**`story/acts12.js`**
- UNKNOWN CONTACT's "has just signed in" now uses the MSN toast style instead of a yellow balloon.

**`css/apps.css`**
- Styles for `.xp-msn-toast`, plus `#taskbar.kfr-hidden`.

## Story start (U3)
**`story/acts12.js`**
- First visits: UNKNOWN CONTACT now arrives after **100 s** instead of 180 s. Returning visitors stay at 45 s.
- New `storyFirstNudge()`, about 35 s after the welcome note: a **Knoxia Today** balloon saying "Your homepage has been updated. Click here to read today's headline." It shows once per browser (`knoxia_story_nudge_shown`, cleared by the debug reset), and only before the story starts and while IE isn't already open. Seeing the homepage early matters, because the first clue is noticing that it changes.
- Resulting first-visit timeline:
  1. Setup.
  2. Ramsey's toast ("start with the homepage").
  3. About 35 s later, the Knoxia Today balloon.
  4. At 100 s, UNKNOWN CONTACT.

## Tray icons
**`os/desktop.js`**
- The white outline speaker and globe SVGs are replaced by XP-style 16 px icons in `TRAY_SVG`: a speaker with sound waves, a speaker with a red no-sign when muted, two networked monitors, and the same monitors with a red ✕ when offline.
- `refreshVolumeTrayIcon()` follows the Mute box.
- `refreshNetTrayIcon()` follows the browser's online/offline state. The tooltip explains that live visitors and the guestbook need a connection.

## Checked
- Full first visit in a browser (before the revert): landing → Enter → intro → setup → Thank you → toast → nudge balloon → UNKNOWN CONTACT (queued correctly, nothing stacked).
- Smoke test passed.

## Polish backlog (noted)
- The Recycle Bin icon still looks off. It goes into the big polish pass.
- The Media Player "now playing" toast is a fourth toast style and shares the tray corner. That's for Round 4.
