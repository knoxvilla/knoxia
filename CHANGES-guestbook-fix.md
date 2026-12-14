# KnoxiaOS: guestbook sign fix

**Symptom:** Sign visitors.txt said "The guestbook server could not be reached", but the guestbook itself loaded ("0 visitors"). So the connection and the table were fine, and only saving failed. That message was shown for *every* failure, which hid the real one.

## `apps/visitors.js`
- **The insert no longer asks for the new row back.** Before: `.insert(...).select('created_at').single()`. Now: `.insert(...)`. Getting the row back needs read rights on it that the site's anon role only partly has. That is the most likely cause.
- **Own entries are still marked with `>`.** The browser now notes the name and the time it signed, and matches entries signed within 2 minutes. It used to match the exact time sent back by the database. Old saved values still match the old way.
- **Honest error messages.** The real error is logged as `[guestbook] sign failed:` in the console. The message now names the kind of problem:
  - can't reach the server → "could not be reached";
  - blocked words → "can't be posted here";
  - too many signings at once → "lots of people are signing";
  - anything else → "The guestbook refused the entry (code)".

## `supabase/migrations/20261121b_guestbook_fix.sql` (new: run it once)
- The guard used the Messenger word filter (`messenger_message_is_blocked`). If that function isn't in your database, every insert fails. Now the filter is only used when it exists.
- The insert policy and rights are granted again, in case part of the first script didn't run.
- Safe to run more than once.

# Minesweeper XYZZY fix
- **`apps/minesweeper.js`:** the cheat worked, but its dot was 2 px on the window's blue corner, which is practically invisible. The dot now sits in the top-left corner of the grey top panel. The typed letters only count while Minesweeper is the active window.
- **`css/apps.css`:** `.ms-cheat` is now 4 px with a thin grey edge.
- **How to use it:** type `xyzzy`, then press Shift+Enter. The dot turns black over a mine and white over a safe square. Mines are only placed after the first click, so the dot stays white until then.
