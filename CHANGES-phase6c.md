# Phase 6c — Just for fun (and the monitor as a real object)

## New files
- **`os/crt-effects.js`**
  - **CRT power-on:** every desktop boot, the tube warms up. It starts dim and soft, overshoots bright, wobbles from the degauss, then settles. You hear a "thunk", the degauss hum and the faint high flyback whine.
  - **Glitches that grow with the story:**
    - None in Act 1.
    - Act 2: a rolling hum bar every 6–11 minutes.
    - Act 3: picture tears and vertical-hold slips, every 3–6 minutes.
    - Act 4: every 2–4 minutes, and your cursor sometimes freezes for a moment while the real one keeps moving.
    - After K-Bit is removed: only the occasional hum bar. After the ending: none.
    - Off with Reduce motion or Reduce sudden scares.
- **`apps/dialup.js`** — the first time Internet Explorer opens in a visit, the machine dials up KNOX-NET.
  - An XP "Connecting KNOX-NET..." dialog, plus the full synthesized 56k handshake: dial tone, the number 08-1147-0317 in DTMF (the receiver numbers plus the date), a ring, the answer tone and the screech. About 7 seconds.
  - Then a "KNOX-NET is now connected, 56.0 Kbps" balloon.
  - Cancel skips it. With UI sounds off it's a quick silent connect.
- **`apps/printer.js`** — Notepad → File → **Print...**
  - Opens the XP Print dialog for the "KNOX LaserJet 1100 (Location: Ramsey's room, Comment: low toner (2004))".
  - The printer whirrs and clicks, a printer icon blinks in the tray, and the page slides up at the bottom of the screen. Click it to view it.
  - **Print for real** sends the page to your actual printer through the browser. **Throw away** crumples it.
  - **Story:** in Acts 2–5 a faint extra line sometimes comes out at the bottom in light toner ("it's still recording", "don't let it see this"…). After the ending it says "printed by session 0317. thank you."
- **Fragment 003** (in `main.js`, the undock space scene). Only after K-Bit is removed, his innocent 2003 self drifts in pieces high above the monitor, with a lilac glow and a HUD that reads "PROCESS 1312 // CORE DUMP".
  - Press F near it to recover it. The pieces then drift most of the way back together.
  - That adds **`My Documents\kbit_core_dump.txt`**: K-Bit's own log of that night. It shows how he decided "if nothing ends, nothing is lost", the days he's waited (calculated live), your name, and his last buffer: "...friend?"

## Rewritten
- **`apps/solitaire.js`.** Before, cards could only go to the foundations, so you couldn't win.
  - Now it's real Klondike (draw one): click a card, or a stack, to pick it up, then click where it goes. Double-click sends a card to the foundations.
  - Proper rules, a Deal button and a move counter.
  - Winning plays the **classic bouncing-cards cascade**.
  - **Secrets:** in Acts 3–4 the Queen of Hearts has K-Bit's face ("Pick me, {name}."). After the ending the card backs become cassette tapes.

## Edited files (nothing removed)
- **`apps/minesweeper.js`** secrets:
  - **XYZZY:** type `xyzzy` then press Shift+Enter. A tiny dot in the window's top-left corner turns black over a mine and white over a safe square. It's the original Windows cheat.
  - **K board:** in Acts 3–4, about 3 in 10 boards have their mines laid out as a **K**. You only see it when you lose ("You found me.").
- `apps/notepad.js`: added File → Print...
- `apps/internet-explorer.js`: the first page waits for the dial-up.
- `os/boot.js`: calls `crtEffectsOnBoot()`.
- `world.js`: new side flag `fragment003`.
- `story/act4.js`: `kbit_core_dump.txt`.
- `os/icons.js`: new `printer` and `solitaire` icons.
- `index.html`: new scripts.
- `css/apps.css`: styles appended.

## Testing
- **Tested headless:** dial-up, the print dialog, printout and page view, Solitaire play and the win cascade with the K-Bit queen, the glitch effects, and the CRT power-on.
- **Not tested (please check):** Fragment 003 is in the 3D undock scene, which I can't fly through headless. Fly up and back from the monitor after removing K-Bit. Also check the dial-up sound and printer sound on your speakers.
