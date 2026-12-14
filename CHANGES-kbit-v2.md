# KnoxiaOS — K-Bit v2 (redesign + 2 bug fixes)

## Redesign: innocent helper → corrupted mascot horror

K-Bit is now a soft lilac "bit" in the style of an early-2000s desktop helper: big shiny eyes, rosy cheeks, an open smile, floating white gloves and a little star on his antenna. He's drawn in code at full resolution and animated at 12 fps on purpose. As the story goes on he corrupts. He's an original character in a corrupted-mascot horror style, not based on any existing one.

| Act | Corruption | Look |
|---|---|---|
| 1 | 0 | Cute and helpful. Waves when he greets you. |
| 2 | 0.3 | The smile is a little too wide, the eyes linger on you, the colours start to dull, faint grime. Very rarely, for **one frame**, his true face flashes when you're not looking at him. |
| 3 | 0.7 | Hollow black eyes with red pinpoint pupils that follow you, black tears, a red-throated grin full of teeth, bruised colours, cracks, stained gloves, a broken star, colour-split tearing, and a head tilt when you look away (he straightens when you look back). Sometimes he flickers back to cute for one frame. |
| 4+ | 1 | The full monster: drooping sockets, longer tears, a grin wider than his face. Used by the removal scene in Phase 5. |

The single-frame flashes and the full-sprite close-up are skipped when **Reduce sudden scares** is on. His voice drops in pitch and slows down once he's corrupted, and his speech balloon gets a faint colour-split.

## Bug fixes

1. **K-Bit appearing off screen.** After every move, every window resize and every appearance, he's now clamped inside the visible desktop and kept above the taskbar. Tested at 1440×900, 900×600 and 640×480.
2. **K-Bit still talking after leaving the OS.** Hiding him now cancels his speech immediately. He also won't start a sentence unless the desktop is visible, and if the desktop disappears without a shutdown event, he hides himself on the next frame.

## Files

- `story/kbit.js`: rewritten. The renderer is new (`drawKbit`, `drawEyes`, `drawMouth`, `glove`, `drawCloseup`). The behaviour, lines, reactions and context menu are carried over unchanged. New: `clampIntoView()`, `osVisible()`, `stopVoice()`, and the test helpers `_corruption(value)`, `_closeup()`, `_tilt(value)`. Removed: the v1 egg renderer (`drawBody`, `degrade`, `drawEye`, the back pose).
- `css/apps.css`: a faint colour-split style for his balloon when corrupted (appended).
