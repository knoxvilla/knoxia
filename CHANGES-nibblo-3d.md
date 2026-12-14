# Nibblo: the 3D device, seven looks, A/B/C buttons, swinging keychain

Pocket Friend is now **Nibblo**. The device is a pre-rendered 3D model in one of seven looks, the buttons work like the real toy, and the keychain swings.

## What you'll see

**The device:** a real 3D render (Three.js, studio lighting, shadows, plastic texture, glass lens, ball chain with a charm). There are seven looks:

| Look | Charm |
|---|---|
| Windows XP | beige CRT |
| Frutiger Aero | water drop |
| Vista Aero | glass orb |
| DORFic | "03" tag |
| Grungy | rusty key + die |
| Session 0317 | floppy "A: take_07" |
| Y2K Chrome | butterfly |

The screen is still the live dot-matrix LCD. It's drawn into each render's screen and uses that look's colours: red and glowing on Session 0317, blue-white on Vista, and so on. A faint glass glare sits on top.

**A fresh egg gets a random look.** The colour picker is gone. A tray balloon says what arrived and how the buttons work. **Right-click → Change look...** opens a window with thumbnails of all seven.

**A / B / C, like the real toy:**
- **A** moves a glowing highlight across the eight icons printed on the device.
- **B** does the highlighted icon. With nothing highlighted, B gives a pat.
- **C** cancels, quits the game, or calls it back in from the hill.

What each icon does:

| Icon | B does |
|---|---|
| 🍴 food | the feed menu (snack or a file) |
| 💡 light | lights on/off. At night the screen goes dark with Zs |
| ⚽ play | a menu on the screen: the ball (left-or-right game: A = left, B = right) or the hill (go OUT) |
| ✚ med | medicine, two doses |
| 🛁 bath | clean up |
| 📊 meter | the status window |
| ✖ scold | discipline (see below) |
| ! call | can't be selected. It lights up red when it needs you |

The highlight clears after 9 seconds. At night, only light and meter work without waking it.

**Discipline (new):**
- Now and then it calls for attention when nothing is wrong. Scold it within 10 minutes and it learns (discipline +25). Fewer fake calls the better trained it is.
- Scolding it for nothing hurts its feelings.
- Feeding or patting a fake call spoils it.
- Discipline shows in the status window. There are new lines per personality for both cases.

**The keychain swings.** Drag the device sideways and the chain and charm swing the other way. Stop and they carry on, settle, and bounce off the shell if they swing too far. Each button press jiggles it. It's off with Reduce motion.

**Other:**
- Clicking the screen still does quick care.
- Double-click opens Status.
- Drag by the shell (an egg-shaped hit area, so empty corners don't grab).
- Right-click also has **How to play...**, a small window explaining every button and icon.

## Renamed everywhere
"Pocket Friend" → "Nibblo" in:
- the pet;
- the story (Act 4 uninstaller, the mails, `kbit.exe` messages);
- regedit (`K-Bit Nibblo`, `C:\Program Files\Nibblo\`);
- cmd, Run, the KnoxiaOS Settings tab;
- the hijack and logon screens;
- comments.

"K-Bit" stays as the company. Old links to the settings tab ("K-Bit", "Pocket Friend") open the new "Nibblo" tab.

## Files
**New:**
- `images/nibblo/<look>-body.webp`, `-chain.webp`, `-thumb.webp`: 21 images, 420 KB total.
- `os/nibblo-themes.js`: where the screen, buttons, icons and chain pivot sit in each render, plus the LCD colours. Generated.
- `tools/device3d/themes3d_v3.html` + `export.py`: the 3D scenes (open the page to see them) and the script that re-renders the site images from it (`?export=1`). Regenerate `os/nibblo-themes.js` after exporting.

**`os/pet.js`:**
- Rewritten:
  - the device (`build`, `layout`, `place`);
  - the buttons (`press`, `nextIcon`, the PLAY screen menu, `cleanUp`, `giveMedicine`, `scold`, fake calls);
  - the keychain physics;
  - the arrival (`arrive`) and the look picker (`pickLook`);
  - LCD colours per look;
  - the speech bubble now sits above the shell instead of above the chain.
- New: `howTo`, `setTheme`, debug `KnoxiaPet.debug.theme('vista')`.
- **Removed:** `pickColor` and `recolor` (the 8-colour picker), the old FEED/PLAY/OUT button handling, and the game's FEED/OUT guessing. All replaced as above.
- Devices from before this update get a random look the first time they load.

**Other files:**
- `os/pet-art.js`: renamed text only. The old SVG device is still there but unused.
- `css/apps.css`: new device, hit-area, highlight, button and look-picker styles.
- **Removed CSS:** the colour-picker swatch styles and the old SVG device sizing.
- `index.html`: loads `os/nibblo-themes.js` before `os/pet.js`.

## Tested
- In the browser:
  - the arrival with a random look;
  - hatching;
  - A/B/C selection;
  - the PLAY screen menu → going out on the hill → C calls it back;
  - the keychain swinging while dragging;
  - all seven looks;
  - the Change look window;
  - meter → status (with discipline);
  - the Act 3 story lines in the Session look.
- The smoke test passes.
