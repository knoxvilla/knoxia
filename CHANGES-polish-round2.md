# Polish round 2 — one visual system

Item numbers refer to the Polish Audit doc.

## New icon set (V1) — `os/icon-kit.js`
- **39 original icons in the XP manner:** 3/4 view, light from the top left, saturated gradients, a soft dark outline and a small drop shadow. Each is a 32×32 SVG, so they stay sharp at 16, 32 and 48 px.
- **What they cover:**
  - system: computer, Recycle Bin empty and full, folders (plain, documents, music, pictures), Control Panel, info / warning / error / question, unknown and text files, Run, search, help, Log Off, Turn Off
  - every app: Notepad, Paint, Minesweeper, Solitaire, Media Player, Messenger, Internet, Outlook, Command Prompt, Task Manager, Registry, Receiver, Recovery Log, Answering Machine, Security Cam, Printer
  - file types: floppy, zip, audio, image, key
- `makeXPIcon()` uses the kit first. The old PNGs and `os/icons.js` are only fallbacks, and the 📄 emoji fallback is gone.
- Paint, Minesweeper, Solitaire and Control Panel now have their own icons. Before, they borrowed Notepad, info and folder.
- Explorer shows file icons for files: a text file is a page, a song is a music page, a picture is an image. My Documents, My Music and My Pictures folders have their own badges.
- Message boxes use the kit's warning, error, info and question icons, with a matching title-bar icon.
- The Start menu's Log Off and Turn Off use real icons instead of the 🔑 emoji and the ⏻ symbol.

## Cursors (V2) — `/cursors`
- An original XP-style set as PNGs, plus SVG sources: arrow, pointing hand, I-beam, hourglass, and arrow-plus-hourglass.
- **Where they apply:**
  - arrow everywhere, including buttons, like XP
  - hand on links
  - I-beam in text fields
  - hourglass with `.is-busy` on the desktop, arrow-plus-hourglass on anything with `.is-working` (used in round 4)

## Type (V3)
- Tahoma 11 px throughout the OS, with Verdana and DejaVu Sans as fallbacks where Tahoma isn't installed.
- **Window titles:** XP style, bold 13 px Trebuchet MS, left-aligned next to the icon with a dark blue text shadow (they were centred 12 px).
- Buttons use the same font at XP's 75 px minimum width.

## Windows (V4) — `os/windows.js`
- New windows cascade 26 px down and right from the top window, like XP, and wrap around near the screen edge.
- The first window opens centred.
- Dialogs (message boxes, prompts, Print, Sign, Send Message, Uninstall, Dial-up, Zip) open centred over the window they belong to.
- Every app reopens where you last left it (position and size) for the rest of the visit.
- Run is a little roomier.

## Tray (V8)
A fixed order, left to right: printer, voicemail, receiver, weather, people online, network, volume. Every icon gets the same size and hover highlight.

## Start menu (V12)
- The left column uses XP's 32 px icons, and All Programs uses 16 px.
- The right column has 24 px kit icons, one per place, plus a new **Help and Support** item.
- No more "PINNED" and "RECENTLY ACCESSED" labels. XP only had a line between the two groups.

## Also
The living wallpaper nudges its own layer after a window closes, as another attempt at the stale strip (B8). My headless test browser still shows it, so please check on your machine.

## Edited files (nothing removed except the two emoji/glyph labels)
`os/core.js`, `os/dialogs.js`, `os/start-menu.js`, `os/windows.js`, `os/living-wallpaper.js`, `apps/explorer.js`, `apps/run.js`, `index.html`, `css/apps.css`. New: `os/icon-kit.js`, `cursors/*.png` and `*.svg`.

## Next
Round 3: first impression (landing page, first run, story start nudge). The tray's network and volume icons are still symbols, not kit icons. I'll swap them in round 3.
