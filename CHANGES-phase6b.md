# Phase 6b — Other people on the site

## New file: `apps/visitors.js`
- **Live ghost cursors.** Everyone else on the desktop right now appears as a faint XP cursor in their own colour, with their name tag, moving live. Clicks show a small ripple. A cursor fades after 6 seconds without movement and disappears when that person leaves. People who finished the story have a ✦ by their name.
  - It uses Supabase Realtime: presence for who's here, broadcast for cursor positions. It needs no tables and no login.
  - Updates go out at most ~8 per second, and only while the mouse moves. Nothing is sent unless the connection is live, so there's no fallback flood of REST calls.
  - It leaves the channel on shutdown and rejoins on boot.
- **Tray counter:** the green dot now shows how many people are on the desktop, including you. The tooltip says "You and 2 other users are logged on." It shows "Sara has logged on." balloons at most once every 2 minutes.
- **The cursor that belongs to nobody.** Between 00:00 and 04:00 Stockholm time, 30–90 seconds in, one more black cursor appears. It has no name, and it counts in the tray. It wanders between your icons and sometimes comes over to hover next to your cursor. It's gone after the ending.
- **Guestbook — `My Documents\visitors.txt`.**
  - It opens like Notepad: date, name, message, newest first, and "> " marks your own line.
  - "Sign the guestbook..." adds your name (pre-filled) and an optional 90-character message.
  - One signature per visitor, plus one more after finishing the story, with a ✦.
  - Bad words are blocked by the existing Messenger language filter. There's a flood limit (max 8 signatures per minute site-wide), and an 8-second timeout with a friendly "server could not be reached".
  - The final "logged off" email now ends with "sign visitors.txt on your way out, if you want."

## You need to do one thing
Run **`supabase/migrations/20261121_guestbook.sql`** once in Supabase: Dashboard → SQL Editor → New query → paste → Run. It creates the `knoxia_guestbook` table and its rules:
- anyone can read and sign
- only name, message and finished can be written
- nobody can edit or delete from the site

**To moderate:** Table Editor → `knoxia_guestbook` → set `hidden` to true, or delete the row.

Ghost cursors work without any setup. If Realtime is set to "private channels only" in the dashboard, turn that off for public channels.

## Edited files (nothing removed)
- `os/desktop.js`: the old 30-second counter steps aside when `KnoxiaVisitors` is loaded.
- `os/boot.js`: calls `visitorsOnBoot()`.
- `os/start-menu.js`, `os/core.js`: the `guestbook` app.
- `apps/explorer.js`: files can have their own type label (visitors.txt shows "Text Document").
- `story/act5.js`: one line added to the final email.
- `index.html`: adds `apps/visitors.js`.
- `css/apps.css`: styles appended.

## Testing
I can't reach your Supabase from my test machine. I tested with simulated visitors (`KnoxiaVisitors._simulate(...)`), the phantom cursor, the tray text, the guestbook window, the sign dialog validation and the offline fallback.

**Live test:** open the site in two browser windows (or on your phone and PC), boot both desktops, and move the mouse.
