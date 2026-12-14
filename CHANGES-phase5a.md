# Phase 5a — Act 3: Midnight

## New files
- **`apps/taskmgr.js`** — Windows Task Manager with five tabs.
  - **Applications:** your open windows (End Task, Switch To, New Task → Run).
  - **Processes:** a live list that also shows cmd/wmplayer/knox01 when those apps are open.
    - `kbit.exe` can't be ended ("Access is denied"; K-Bit answers).
    - `ghost.exe` comes back with a new PID every time and escalates (see below).
    - Ending `explorer.exe` hides the taskbar and icons for 2 seconds, like real XP.
  - **Performance:** a green CPU meter and history graph. ghost.exe pushes it to about 95% between 00:00 and 04:00 Stockholm time.
  - **Networking:** KNOX-01 shows "Carrier detected" once the Receiver is installed.
  - **Users:** you (Active) and **Administrator, Disconnected, 0317 (since 17/03/2004 23:47)**. Opening this tab sets `taskmgrUsersSeen`.
    - Logoff fails: "The session is still recording."
    - **Send Message...** is the hint. By day: "too bright… come back after 12". After midnight: "ghost.knoxia". After the ghost page: "the trash".
  - Ways to open it: Run → `taskmgr`, `taskmgr` in Command Prompt, right-click the taskbar → Task Manager, or the "running slowly" balloon.
- **`story/act3.js`** — the Act 3 story logic.
  - **ghost.exe escalation:** restarted balloon → "don't." → Notepad opens and types by itself → screen flicker "SESSION 0317" (skipped with Reduce sudden scares) plus a K-Bit line → "required by Session 0317".
  - **ghost.knoxia:** daytime in Act 3 gives a 503 page with "Service hours 00:00 – 04:00". Between 00:00 and 04:00 it shows the Administrator's last screen: Sound Recorder `session_0317` with a waveform that stops dead, "not saved", and **"the assistant took the disk."** It sets `ghostPageSeen`. With Fragment 002 (undock), a Notepad scrap adds that the disk was hidden "with the trash".
  - **Recycle Bin:** `A_drive.img` (floppy icon, "Deleted File").
    - **Restore:** K-Bit appears and blocks it ("I'd leave that where it is, friend.", getting worse each try, with a close-up on the 3rd), plus an "in use by kbit.exe" error. Sets `recycleBlocked`, which starts Act 4.
    - Open asks you to restore it first. Delete is denied: "protected by Administrator".
  - A tray balloon "Your computer is running slowly… ghost.exe" opens Task Manager when clicked. It appears once per visit in Act 3.
  - Taskbar right-click menu: Show the Desktop, Task Manager, Properties.

## Edited files
- `index.html`: added `apps/taskmgr.js` (after recovery-log.js) and `story/act3.js` (after kbit.js).
- `os/icons.js`: new `taskmgr` and `floppy` icons.
- `os/core.js`: `APP_META.task_manager`.
- `os/start-menu.js`: `launchApp('task_manager')`.
- `apps/run.js`: `taskmgr` / `taskmgr.exe`.
- `story/acts12.js`: `storyInternalPage` asks `storyAct3Page` first, and `storyOnBoot` calls `storyAct3Boot`. Both are guarded with `typeof`.
- `apps/explorer.js`: recycled items have a "Deleted File" type and a floppy icon. Open, Restore and Delete go to the story hooks.
- `css/apps.css`: Task Manager, the midnight ghost page and the flicker. Appended only.
- Nothing was removed.

## Design call (change it if you disagree)
`A_drive.img` sits in the bin from the **start** of Act 3, not only after the midnight page. The registry key already says `A_drive.img → C:\RECYCLER`, so this stays consistent. It also means people who never visit after midnight aren't stuck forever. The midnight page is the strongest pointer, not a wall. To make midnight required, change one line in `story/act3.js` (`installRecycledDrive` on `ghostPageSeen` instead of on act 3).

## Testing
- Use `knoxdebug` → jump to Act 3 and fake the time to 00:30 for the ghost page.
- Tested headless: Users flag, Send Message replies (day and night), 4 ghost.exe kills, the day and night ghost page plus Fragment 002, the bin restore block (goes to Act 4), Open and Delete, and the taskbar menu.

## Polish list (later)
- The Recycle Bin desktop icon doesn't switch to "full".
- The balloon "warning" icon shows as a page.
