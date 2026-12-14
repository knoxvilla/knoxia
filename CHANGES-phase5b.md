# Phase 5b — Act 4 (Removing K-Bit) and Act 5 (the ending)

The story can now be played start to finish.

## New files
- **`story/act4.js`**
  - **`kbit.exe /remove /force`** in Command Prompt.
    - It only works after K-Bit has blocked the Recycle Bin. Before that: "Access is denied".
    - Without `/force`: "K-Bit was asked if it could be removed. K-Bit said no."
    - `kbit.exe /?` shows the help.
    - After removal: "'kbit.exe' is not recognized".
  - **The removal**, in order:
    1. An uninstall wizard opens. The **Remove** button swaps places with Cancel twice when you hover it, so clicking fast hits Cancel. On the third try K-Bit says "Fine."
    2. The progress bar runs, then K-Bit drags it back ("I kept them safe. I kept YOU safe.").
    3. Windows minimize themselves, the desktop drains to grey, and the icons drift.
    4. Black screen. Big K-Bit slowly comes closer while red text types out ("I DIDN'T DELETE IT. I SAVED IT. …"), under a low drone and rising static.
    5. Dead silence, then **one frame of his face filling the screen**, with a flash and a hit sound.
    6. He comes back **cute** for a moment ("...friend?"), then falls apart row by row.
    7. Quiet. The desktop comes back, and the wizard says he was removed.
  - **"Reduce sudden scares"** skips the close-up, the flash and the hit. He fades out instead, and the story is the same.
  - **Drive A:** "3½ Floppy (A:)" is first in My Computer. Before the disk is restored: "Please insert a disk into drive A:" (Cancel / Try Again). Restoring `A_drive.img` from the bin (allowed once K-Bit is gone) puts `logon.txt` (the password riddle) and an empty `take_07.wav` on it.
  - **UNKNOWN CONTACT emails:** "it's gone" (the full explanation of K-Bit and that night) and "the welcome screen" (go log off).
- **`apps/outlook.js`** — Outlook Express 6.
  - Folders, a message list, a preview pane, unread counts, and a "You have 1 new e-mail message" balloon.
  - 2004 mail: a welcome mail; "mamma" telling him to sleep before 1 ("puss, mamma"); D-Money about the beat. In Sent Items, Ramsey's 23:31 mail mentions he just installed "some helper thing from the magazine cd".
  - Story files add mail with `outlookRegister()`.
- **`story/act5.js`**
  - **Start → Log Off:** the desktop turns grey, and the XP "Log Off KnoxiaOS" box opens (Switch User / Log Off).
  - **Welcome screen:** you, Administrator ("Disconnected · disk missing" until drive A: is restored), and **K-Bit, "Logged on · watching"**, until he's removed.
    - Password box with a hint button; the wrong password gives the XP "Did you forget your password?" balloon.
    - **Password:** `unfinished`. It isn't case-sensitive. Change it with `STORY_ADMIN_PASSWORD` at the top of the file.
  - **The 2004 desktop:**
    - A low-res dusk-over-rooftops wallpaper with hard pixels and a church spire.
    - A teenager's icons ("demos (DONT DELETE)" …), a frozen taskbar clock at 23:47, and Notepad with a half-written lyric.
    - **Sound Recorder holding session_0317.** Press ▶ and the song plays until the crash cuts it off mid-phrase with a stutter.
    - Then everything freezes, and Notepad types the final lines, signed **— Ramsey**.
    - Then Sound Recorder asks **"Do you want to save the changes?"** If you click No, it just says "please." Yes saves it, 22 years late, which sets `adminUnlocked` and logs off.
  - **After the ending:**
    - ghost.exe is gone (Task Manager and `tasklist`), and the Administrator session is gone.
    - The homepage stops changing ("Session 0317 was saved. Thanks for staying up.").
    - ghost.knoxia says "This session has ended."
    - A last email arrives from "UNKNOWN CONTACT (Offline)", signed R.
    - `session_0317 (2004).mp3` is in My Music.
    - Turn Off Computer first shows "It's now safe to turn off your computer. session_0317 (2004) — saved".
- **`music/session_0317 (2004).mp3`** — a **placeholder** song, made in code: 77.4 seconds of slow 2004-bedroom R&B (Rhodes, sub bass, swung drums, a hummed hook, tape hiss), cut off by a crash stutter. **Replace it with your real song** using the same file name. If the length changes, update "77.40 sec." in `story/act5.js` and `story/act3.js`.

## Edited files (nothing removed)
- `story/kbit.js`
  - `KBit.drawInto()` draws him into any canvas at any size, for the removal scene.
  - `KBit.remove()` removes him permanently.
  - He never comes back once `kbitRemoved` is set.
- `apps/explorer.js`
  - Floppy drive icon and type.
  - The "insert a disk" message.
  - The address bar shows `A:\` for the floppy (new `explorerAddress()` helper).
- `os/start-menu.js`
  - **Log Off** button in the footer.
  - Outlook Express added to All Programs → KNOXIA.
  - Turn Off asks `storyBeforeShutdown` first.
- `os/core.js`: `APP_META.outlook`.
- `os/icons.js`: new `outlook` and `warning` icons. The warning icon fixes the page icon that showed in warning balloons.
- `apps/taskmgr.js`: hides kbit.exe after removal, and ghost.exe and the Administrator row after the ending; adds msimn.exe while Outlook is open.
- `apps/cmd.js`: `tasklist` and `ping` follow the same rules.
- `story/act3.js`: lets the ending decide pages first; ghost page position now shows "77.40 sec.".
- `apps/outlook.js` fix: the "To:" line now shows the name.
- `index.html`: adds `apps/outlook.js`, `story/act4.js` and `story/act5.js`.
- `css/apps.css`: wizard, scare, Outlook, Log Off, Welcome password, 2004 desktop and safe-off screen. Appended only.

## Testing (headless)
- **Act 4:** removal end to end, including the dodge, the scare frames, the close-up and the cute fall-apart; then `kbitRemoved`, the email, drive A: and `logon.txt`.
- **Act 5:** Log Off box; locked and unlocked Welcome screen; wrong and right password; the 2004 desktop; play to the cut; Notepad ending; No → "please." → Yes; the after-effects; the safe-off line, then back to the monitor.
- **New visitor:** Act 1 is unchanged; kbit.exe still refuses.
- **Debug:** `knoxdebug` → act jump, or set flags.
- **Hosting note:** seeking inside the song needs a host that supports byte ranges. GitHub Pages and Netlify do. Python's simple test server doesn't.
