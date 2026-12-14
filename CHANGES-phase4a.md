# KnoxiaOS — Phase 4a: the new K-Bit

K-Bit now lives on the desktop as the friendship assistant from the Story Bible. He's cheerful and polite on the surface, and gets wrong as the story goes on. The rare intro hijack and the other intros come in Phase 4b.

## Install

Unzip over the repo (after Phases 1–3). Nothing to delete.

## The art is a placeholder

K-Bit is drawn in code (`story/kbit.js`): a pale beige plastic egg with stubby arms, feet and an antenna.
- **Body:** rendered at 80×96 px and scaled up without smoothing, at 8–10 frames per second, like a 1999 pre-rendered sprite.
- **Eyes:** drawn on top at full resolution, with an iris pattern, veins, a highlight and eyelids. They're the only realistic part, which is what makes him uncanny.

To use real art later (Blender renders or a commission), replace `drawBody()` with sprite frames and keep everything else.

## What he does, by act

| Act | Look | Behaviour |
|---|---|---|
| 1 | Crisp, smiling, blinks normally | Greets you by name ("Hi Knox! I'm K-Bit…"), waves, gives tips, comments on apps you open. On the homepage: "Knoxia Today is my favourite page. It never changes!" |
| 2 | Light ordered dithering, eyes slightly lidded | Knows too much: "You left offline message.txt open for 41 seconds. Was it interesting?", "This is your 3rd visit. I counted.", "It's 01:12 where you are. Shouldn't you be asleep?" (your own clock, not Stockholm's). Moves when you're not looking. |
| 3+ | Heavy dithering, colour drift, torn rows, dropped frames, half-lidded stare, bloodshot eyes, flickering antenna | Protective: closes Registry Editor once ("Let's not poke around in there."), refuses to be hidden ("I'd rather stay."), turns his back, and **his eyes stay visible on the back of his head**. Moves often. Very rarely flashes a single-frame close-up of one huge eye, which is skipped when **Reduce sudden scares** is on. |

**Rules from the Story Bible:**
- **He freezes when you look at him.** With the cursor within ~150 px, he stops bobbing and blinking and just stares back.
- **He only moves when you're not watching** (cursor far away for 12+ seconds).
- **He and UNKNOWN CONTACT are never on screen together.** When the contact window opens, he vanishes. When it closes, he asks "Who were you talking to?"
- **He always speaks politely.** No swearing; the threat is in what he knows.
- His voice uses the browser's speech synthesis, pitched up in Acts 1–2 and lower and slower in Act 3, with the mouth a beat behind the voice. **Right-click him** for Hide / Mute voice / About K-Bit. Turning off UI sounds also silences him.

He arrives a few seconds after the desktop settles (after the name setup and welcome note on a first visit), leaves at shutdown, and returns on the next boot. Lines don't repeat until the pool for the current act runs out. Act 4 (removal via `kbit.exe /remove /force`) and the Recycle Bin block are Phase 5. The hook `storyKbitCommand` is already called by Command Prompt.

## Files

| File | Change |
|---|---|
| `story/kbit.js` | **New.** Renderer (body, dithering, eyes, close-up), speech balloon, voice, line library by act, reactions, idle lines, freeze and relocate logic, context menu, contact rule, shutdown handling |
| `os/windows.js` | `createWindow` stamps `openedAt` and fires `knoxia:window-opened`. `closeWindow` fires `knoxia:window-closed` with how long the window was open. Nothing removed. |
| `story/acts12.js` | `storyOnBoot` calls `storyBootKbit()` |
| `css/apps.css` | K-Bit and balloon styles (appended) |
| `index.html` | Loads `story/kbit.js` after `story/acts12.js` |

## Tested (headless Chrome)

- Sprite captured in Act 1, Act 2, Act 3, the back pose and the eye close-up.
- The greeting balloon uses the visitor's name.
- In Act 3, Registry Editor is closed by K-Bit after his line, and Hide is refused.
- The cursor near him triggers the frozen "watched" state.
- He ducks out when UNKNOWN CONTACT appears.
- Natural arrival on boot works, and he's gone after shutdown.
- No JavaScript errors.

**Not tested here:** the voice. Browser speech voices vary by OS: Windows, macOS and Chrome each ship different ones. Check whether you like it, or mute it by default if it breaks the mood.
