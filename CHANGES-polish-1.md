# KnoxiaOS — polish pass 1 (K-Bit fix, logo, Camcorder, Remote, hijack)

## K-Bit off screen: fixed properly
His spots are now converted to exact pixel positions inside the desktop's *layout* size (the window minus the taskbar). That size isn't affected by scaling or intro animations, which threw the old check off. He's positioned only with left/top, and his position is re-checked on **every animation frame** (12 times a second), not only on moves and resizes. Tested: all 6 spots × 5 window sizes (1920×1080 down to a 420×820 phone shape), plus appearing while the desktop was scaled to 40%. **30 of 30 inside.** (`story/kbit.js`: new `deskSize`, `kbitSize`, `spotToXY`, `setXY`; `place` and `clampIntoView` rewritten; a per-tick clamp; `show` re-places him in his saved spot; test helper `_place(i)`.)

## New KnoxiaOS logo
`brand/knoxiaos-mark.svg`: a glossy XP-era badge shaped like a slightly bulging CRT screen, with a white **K** whose lower arm is orange, and a glass reflection. It stays readable down to 16 px. It replaces the flat "K" tile on the boot screen, the POST shutdown screen, the new Welcome screen, and the CRT filmed in Camcorder.

## Camcorder: more love
- **The room:** keyboard, mouse and mousepad, speakers either side of the monitor, a CD tower, a visible desk lamp (base, arm, shade, glowing bulb) that lights the scene, window blinds with cold moonlight on the side wall, and a dark chair the camera passes.
- **The camera:** starts on **STBY**, then **● REC**. A **W▮▮▯T zoom bar** appears during the push-in, and the white balance drifts slowly.
- **The sound:** footsteps and quiet breathing from whoever is filming, over the tape hiss and motor hum.
- **The story beat:** the take is timed so the filmed CRT **blue-screens at 11:46:59** and the tape tears into static **exactly as the clock reads 11:47:00**, the moment of the crash.

## Remote: from OK to good
After the Guest logon, the remote machine's **XP-style Welcome screen** says "Applying your personal settings...". Then the desktop **paints in over the slow line**: unreceived blocks fill row by row in a blurred, low-colour look, then sharpen in a scattered second pass, while the full-screen connection bar sits at the top. That's how remote desktop over dial-up actually looked.

## K-Bit hijack: rebuilt again
1. A blinking cursor that goes on too long.
2. The boot screen starts, the **logo glitches red**, and the bar freezes.
3. The **Welcome screen** lists three users: **Administrator** (disconnected, session 0317, greyed out), **you**, and **K-Bit** (Friendship Edition). A cursor that isn't yours hovers over *your* name, lingers, then drifts to **K-Bit** and clicks.
4. "Loading K-Bit's personal settings..."
5. An empty, dim desktop with the new K-Bit in the middle: "Hello again, Knox." **For one frame his real face shows**, skipped with Reduce sudden scares.
6. The desktop returns as if nothing happened.

## Files
- **New:**
  - `brand/knoxiaos-mark.svg`
  - `intros/logon.js`: `IntroKit.welcomeScreen`, `IntroKit.welcomeStatus`, `IntroKit.paintIn`
  - `CHANGES-polish-1.md`
- **Changed:** `story/kbit.js`, `intros/common.js` (logo), `intros/post.js` (logo), `intros/camcorder.js`, `intros/remote.js` (steps 4–5), `intros/hijack.js` (rewritten), `css/intros.css` (logo, zoom bar, Welcome screen, tile painting, hijack pointer), `index.html` (loads `intros/logon.js`)
