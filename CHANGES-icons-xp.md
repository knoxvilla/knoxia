# KnoxiaOS: XP icon redo

This replaces the Round 2 icon kit you rejected ("looks low effort"). There are 40 icons in total. Each one is drawn as a detailed 128 px vector, in the style of the XP samples you approved: a bold dark outline, saturated gradients, light from the top left and a soft drop shadow. Each is then rendered to PNG.

## New files
- **`icons/xp/<name>.png`** (96 px) and **`icons/xp/<name>-16.png`** (16 px, sharpened separately so it stays crisp in the tray, the Start menu and lists). That makes 80 files, about 330 KB in total.
  The icons are: audiofile, bin, bin_full, cam, cmd, computer, control, error, floppy, folder, folder_docs, folder_music, folder_pictures, help, image, info, internet, key, logoff, minesweeper, msn, notepad, outlook, paint, phone, printer, question, receiver, recovery, regedit, run, search, shutdown, solitaire, taskmgr, text, unknown, warning, wmp, zip.
- **`os/xp-icons.js`**: the list of icons in the set (`XP_ICON_SET`) and `xpIconSrc(type, size)`. That function returns the 16 px file for sizes up to 16 and the 96 px file for anything bigger.
- **`tools/icons/`**: the source files, so you can change the icons later.
  - `src/*.svg` are the 40 base drawings.
  - `gen.py` draws the folder, page, window and badge families. Note that running it rewrites the generated SVGs in `src/`.
  - `build.py` applies the XP finish and renders the PNGs. It needs Playwright with Chrome and Pillow.

## Changed files
- **`os/core.js` → `makeXPIcon()`**: this now checks the XP set first.
  - Before: `const src = iconFiles[type] || XP_EXTRA_ICONS[type] || kit;`
  - After: `const xp = xpIconSrc(type, size);` then `const src = xp || iconFiles[type] || XP_EXTRA_ICONS[type] || kit;`

  Nothing was deleted. The old PNGs (`icons/my-computer.png` and the rest), `os/icons.js` and `os/icon-kit.js` all stay as fallbacks for any type the new set doesn't cover. `knox` (your own avatar icon) still uses `icons/knox.png`.
- **`index.html`**: added `<script src="os/xp-icons.js"></script>` right after `os/icon-kit.js`.

Every place in the OS gets its icons through `makeXPIcon`: the desktop, the Start menu, All Programs, window title bars, the taskbar, message boxes, Explorer, and the full/empty switch on the Recycle Bin. So all of them switch to the new set automatically.

## Checked
- Screenshots of the desktop, the Start menu with All Programs, cascaded windows and a message box. The only errors are the expected offline network ones.
- `tools/smoke-test.mjs`: passed (all files present, every app opens, shutdown works).
