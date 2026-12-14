# Polish round 1 — safety net and everything broken

Item numbers refer to the Polish Audit doc.

## New: smoke test (C4) — `tools/smoke-test.mjs`
It catches the emptied-Minesweeper kind of mistake before it ships.
- Every `.js` and `.css` file must be non-empty and every script must parse.
- The site must boot, every app must open, and shutdown must return to the monitor.
- Any page error fails the run.

**Run it:** `cd tools && npm install && npx playwright install chromium && npm test`. I'll run it before every delivery from now on. I proved it works by emptying Paint on purpose: it failed straight away.

## Fixed
- **B1 — no more browser popups.** Notepad → File → New asks with an XP message box ("Do you want to clear readme.txt?" Yes / No). Messenger's Find uses a new XP input dialog, `xpPrompt()` in `os/dialogs.js` (Enter = OK, Esc = Cancel).
- **B2 — Start menu shows the visitor.** Their name and the same avatar as the Welcome screen replace "Ramsey Knox" and his photo. It updates when the name changes.
- **B3 — Recycle Bin shows "full".** There's a new `icons/recycle-bin-full.png` with crumpled paper. The desktop icon and Explorer switch automatically whenever the bin's contents change.
- **B4 — printouts behave.** The page now slides up from behind the taskbar and rests above it, left of the tray balloons.
- **B5 — tray balloons queue.** They show one at a time, XP style, and duplicates are dropped. K-Bit steps out of the way when a balloon appears.
- **B6 — Solitaire drag and drop.** Pick up a card or a whole stack and drop it on a column or the foundations. A lifted card stays dimmed in place while you hold it. Click-to-move and double-click still work.
- **B7 — Minesweeper pixel art.** Crisp drawn faces (smile, the "ooh" face while you press a square, dead, sunglasses on a win), plus a flag and a mine. No emoji left.
- **B8 — the strip above opening windows.** It turns out to come from the living wallpaper's WebGL canvas. In my headless browser it only shows when one window closes and another opens. The canvas now gets its own compositor layer, which often fixes this, but the headless test browser still shows it, so please look on your machine.
- **B9 —** `launchApp('my_documents')` now opens My Documents.
- **B10 — the live-cursor connection gives up when offline.** It stops after 3 failed attempts and tries again on the next desktop boot.
- **B11 — Messenger offline is in-world:** "We were unable to sign you in to the KNOX-NET Messenger Service… Error code: 80048820".
- **B12 — K-Bit has manners.** Every 1.5 s, if an open window, a balloon or a printout covers a quarter of him or more, he moves to the free spot with the least overlap.
- **B17 — old intros deleted (approved).** Disc, shell, terminal and public are gone from `main.js`: 922 lines, from 4,646 down to 3,724. That covers their layers, previews, entries, shutdowns, `?transition=` names and the `_knoxiaBuddyHorror` flag. I checked the file with a linter for anything left undefined, and caught four leftover reset calls in the shutdown code that would have crashed every shutdown. Their CSS in `os.css` is still there (unused) for the code-health round.

## Edited files
`os/dialogs.js`, `os/start-menu.js`, `os/desktop.js`, `os/core.js`, `apps/explorer.js`, `apps/notepad.js`, `apps/msn.js`, `apps/solitaire.js`, `apps/minesweeper.js`, `apps/visitors.js`, `story/kbit.js`, `main.js`, `css/apps.css`. New: `icons/recycle-bin-full.png`, `tools/smoke-test.mjs`, `tools/package.json`, `tools/.gitignore`.

## Still to verify on your machine
- B8: the strip above opening windows.
- B13: Fragment 003.
- B14: live weather.
- B15: live cursors and the guestbook (run the SQL first).
- B16: sounds.
