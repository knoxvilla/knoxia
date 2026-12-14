# Landing page: the bedroom

The landing page is now a 3D room with no overlay UI. The computer sits on a desk in a dark Stockholm bedroom at 3 AM, with snow outside. The set was modelled in Blender, and its lighting was path-traced and baked into textures, so it looks like the stills and still runs smoothly in the browser.

## How it works
- **Enter:** press the glowing green power button on the tower. Enter on the keyboard still works.
- **Credits:** click the sticky note on the monitor. The camera leans in so you can read it. Click anywhere or press Esc to sit back.
- **Info:** click the burned CD on the desk. The camera leans in and the Info box opens. Closing it sits you back.
- **Hidden terminal menu:** clicking the monitor opens it, as before.
- **Undock:** the room comes apart. The walls, floor, window, shelf, poster and bed drift off into the stars. Only the desk, chair and computer are left floating. When you return (Esc), the room flies back together.
- **Live details:**
  - snow falls past the window;
  - the power light pulses and grows when you hover it;
  - the lamp flickers now and then;
  - the camera drifts slightly with the mouse.
  - Objects you can click show a pointer cursor.

## Files

### landing-room.js (new)
The room module. It contains:
- loading of `room/room.glb` and `room/room.json`;
- baked materials with a tone curve;
- glows for the LEDs and the lamp;
- snow;
- click targets;
- camera close-ups;
- lamp flicker;
- mouse drift;
- the vignette;
- the Undock break-apart and reassemble.

The room gets the same transform as the monitor, so it lines up exactly with the CRT.

The computer itself is swapped for a baked copy, so it matches the room's light. The CRT's real screen mesh stays, so every intro, preview and screen effect is untouched. The live-lit monitor meshes are only hidden, not removed.

### room/ (new)
- `room.glb`: the desk set, the baked copy of the computer, the room pieces and the view out of the window. Lighting is baked into three textures (desk, small things, room shell).
- `room.json`: where the power button, sticky note, CD, LEDs and lamp are, plus the names of the room pieces.

### main.js
- **Added:** `import { createLandingRoom } from './landing-room.js'`.
- **`menuPos`:** now `{ x: 16.15, y: 5.4, z: 34.15 }` (was `{ x: 12, y: 6, z: 28 }`). It's the view of the room from the stills. The camera still looks at the screen, so every intro and zoom works as before.
- **Added:** `landingRoom = createLandingRoom({...})`, right after the GLTF loader is created, and `monitorReadyQueue`, run when the monitor has loaded.
- **Added:** `landingRoom.update(delta, now)` in the render loop (scene A).
- **`startUndock()`:** added `landingRoom.breakApart()`.
- **`stopUndock()`:** added `landingRoom.reassemble()`.
- **Info close button:** now also calls `landingRoom.unfocus()`.

### index.html
- **`#ui-overlay`:** now hidden with `visibility: hidden !important`. The buttons stay in the page for the code that drives them, such as the Enter shortcut.
- **Info text:** now says "press the glowing power button on the computer (or press Enter)". The Charlie Chapelton credit is now a link to the model, since the old credits line is no longer shown.

### intros/camcorder.js
- When the real room is loaded, the camcorder intro films it instead of adding its own stand-in bedroom. The stand-in is still built and used if the room ever fails to load.
- The snow is no longer hidden along with the stars during the intro.

### tools/landing/ (new)
- `scene.py`: builds the set in Blender. It can also render stills of either mood: `room`, or `void` (the desk floating in the stars).
- `bake.py`: bakes the lighting and exports `room.glb` / `room.json`.
- `make_textures.py`: the sticky note, CD, poster and night-view textures.

### tools/smoke-test.mjs
- **Entering the OS:** the test now presses Enter instead of clicking the hidden `#enter-btn`.
- **Syntax check:** `landing-room.js` is now treated as an ES module, like `main.js`.

## Notes
- On phones, a tap works out what was hit by itself, since there's no hover before it.
- If `room/` fails to load, the landing falls back to the computer in space as before. The old buttons stay hidden, but Enter still powers on.
- The room adds about 3.2 MB (`room.glb`, with its three baked textures).
