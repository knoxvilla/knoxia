# Nibblo: all 45 looks rebuilt in Blender

The device is now modelled in Blender and rendered with Cycles, a path tracer, so light bounces and refracts like it would on a real object. All 7 special looks now come in Solid, See-through and Hybrid, as the classic models already did. That makes 45 looks.

## What changed in the device

- **Shell:** one smooth pebble moulded from the egg outline, with the parting line where the two halves meet. The screen window and the three button holes are real cut-outs. The square, pill and X buttons get holes shaped to match.
- **Faceplate:** follows the curve of the shell, with a groove round its edge.
- **Screen:** sits in a pocket with a bezel (steel on DORFic) and a glass lens.
- **Buttons:** sit in sockets with collars. Each look keeps its own buttons from the v4 designs: XP square/start pill/X, Vista's glowing orb, Aero's green glass, Session's glowing red.
- **See-through and Hybrid builds:** real glass. The board, capacitors, coin cell, chip, LED and screw posts bend and tint through the shell. Aero is full of water with goldfish, bubbles and plants. Vista has light ribbons inside. DORFic has a steel chassis.
- **Per-look details:**
  - Session's seam glows red.
  - Grungy has duct tape.
  - DORFic has moulded ribs.
  - Vista has a glowing rim round the faceplate.
  - Y2K Chrome reflects a pastel sky.
- **Chain:** a closed ball-chain loop with a clasp, and each look's charm hanging off it. It's still its own layer, so it swings as before.

## Site changes

### os/nibblo-themes.js (regenerated)
- 45 entries.
- Special keys are now `<look>-<build>`, for example `luna-solid`, `aero-clear`, `vista-hybrid`.
- Classic keys are unchanged: `gloss|clear|hybrid-<colour>`.
- Every entry now has `build` (`solid` / `clear` / `hybrid`). Special looks also have `look`.
- **Added:** `NIBBLO_BUILDS = ['solid', 'clear', 'hybrid']`.
- `NIBBLO_SPECIAL`, `NIBBLO_DESIGNS`, `NIBBLO_COLORS` and `NIBBLO_THEME_ORDER` are kept.

### images/nibblo/
- **Replaced:** all files, now 135 webp (body, chain and thumb for each look) plus themes.json.
- Thumbs now include the chain and charm and are centred in 96×120.

### os/pet.js
- **`themeKey()`:** the fallback is now `luna-solid` (was `luna`).
- **`randomTheme()`:** a fresh egg is still half classic, half special. The special looks now also get a random build. Added a small `pick()` helper.
- **Added `OLD_KEYS`, plus a line where the pet loads:** a saved look from before this change is moved to its new key, keeping the build it used to have:
  - luna → luna-solid
  - aero → aero-hybrid
  - vista → vista-hybrid
  - dorfic → dorfic-solid
  - grunge → grunge-solid
  - session → session-hybrid
  - chrome → chrome-solid
- **`pickLook()` (Change look...):**
  - One row of build tabs (Solid / See-through / Hybrid) at the top now drives both sections: Classic (8 colours) and Special (7 looks).
  - **Removed:** the old classic-only tabs (Glossy / See-through / Hybrid). The new row replaces them, and Solid on the classic models is the old Glossy.

### tools/device3d/
- **themes3d_v4.html:** the `?tex` mode now also exports, for each look:
  - its materials and flags;
  - glTF of its buttons, charm and inside parts.
- **blender/texexp.py:** saves that export to a folder.
- **blender/nibblo2.py:** builds and renders one look in Blender:
  ```
  python nibblo2.py '{"key":"aero-clear","tex":"tex2","out":"out2/aero-clear","spp":160}'
  ```
- **blender/renderall.sh:** renders all 45 looks.
- **blender/make_themes.py:** turns the renders into `images/nibblo` and `os/nibblo-themes.js`.
- Blender is `bpy` 4.2 from pip, so no Blender app is needed.

## Nothing else changed
The pet, needs, story, chain physics, controls and LCD drawing are untouched.
