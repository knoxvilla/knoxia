# Nibblo: classic models back + size option

## Fixed: the Glossy / See-through / Hybrid models were missing
When the special looks went in, they replaced the classic models instead of joining them. All of them are back, as 3D renders like the rest:
- **Glossy:** solid plastic, printed faceplate.
- **See-through:** clear tinted shell with the circuit board, battery, buzzer and screws inside, and a sticker frame around the screen (it now has the care icons too, for A/B/C).
- **Hybrid:** printed faceplate in a clear shell.

Each comes in all 8 colours: teal, grape, berry, lime, tangerine, smoke, ice, xpblue. That's 24 classic looks plus the 7 special ones, so 31 in total.

**Right-click → Change look...** now has two sections:
- **Classic:** Glossy / See-through / Hybrid tabs, each with the 8 colours.
- **Special:** the 7 themed looks.

**A fresh egg:** half the time it gets a classic model in a random colour, half the time a special look.

## Size
- Smaller by default. **Medium** is 210 px wide including the chain, so the shell is about the size of the old 2D device. Before this it was 250 px.
- **Right-click → Size: Small / Medium / Large** (175 / 210 / 250 px). It's saved in the setting `pet_size`.

## Files
- `images/nibblo/`: 72 new images (24 looks × body, chain, thumbnail). The folder is now 1.8 MB.
- `os/nibblo-themes.js`: regenerated with all 31 looks, plus `NIBBLO_SPECIAL`, `NIBBLO_DESIGNS` and `NIBBLO_COLORS`.
- `os/pet.js`: `pickLook()` rewritten (two sections, design tabs), size setting (`devW()` replaces the fixed width), the size items in the right-click menu, `randomTheme()` picks from both groups. Nothing else removed.
- `css/apps.css`: picker layout (headings, tabs, 8- and 7-column grids). The device's default size is now 210 px.
- `tools/device3d/themes3d_v3.html`: adds `classicTheme()` and the sticker-frame faceplate for See-through.

The smoke test passes.
