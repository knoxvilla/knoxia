# Pocket Friend — bug fixes (from your screenshot)

These are bug fixes only. The device's look is unchanged until you pick a redesign; see device-samples.png.

## Fixed

1. **The FEED menu opened underneath the device.**
   - Menus were at z-index 9900 and the device at 12400.
   - All right-click and dropdown menus now sit at 12600 (`os.css`, `.xp-context-menu`), so they always open on top.
   - The FEED menu also places itself beside the device: to the left if there's room, otherwise to the right. It never covers the device.
2. **The device covered open windows.**
   - It was above everything (K-Bit's old layer). It now sits on the desktop under windows (z-index 900), like a desktop gadget.
   - Story scenes still lift it to the front (the hijack's centred mode keeps its own high layer).
   - The pet flying out to the hill uses 901.
3. **The LCD looked blurry, with an uneven grid.**
   - The 104×96 canvas was stretched to 87.6×77.6 CSS px, so dots landed between pixels.
   - Now every dot is exactly 3 CSS px (× your screen's pixel ratio), centred in the screen. The grid is sharp and even.
4. **Babies were unreadable blobs on the LCD**, worst for dark species like Groove.
   - The LCD (and the status window portrait) now draw the baby at 0.70 of adult size instead of 0.55, and the child at 0.86 instead of 0.78.
   - The full-colour sprite on the hill keeps the original sizes.
   - `os/pet-art.js` gets an optional `size` override in `compose()`. Nothing removed.
5. **The "?" icon on the Pocket Friend windows, the taskbar button and the Snack item.**
   - New runtime icons: `pocketfriend` (the device itself, in your colour; updates when you change colour) and `pf_snack` (a little pixel cookie).
   - They're registered in `XP_EXTRA_ICONS`, so the normal icon code finds them.
6. **FEED could list files from anywhere.**
   - The menu walked the whole file system, including the Recycle Bin and the floppy drive.
   - It now only offers files from My Documents and My Music, skipping locked or hidden ones.
   - It always tries to include one song, one text file and one picture.
   - Pictures (Bliss.jpg etc.) now count as food. Before, Ember, Bliss and Shard could never get their favourite food, because pictures are stored as `wallpaper`, not `image`.

## Files
- `os/pet.js`: the LCD pitch, `LCD_SIZE`, `foodOptions()`, `feedMenu()` placement, `registerIcons()`, window icon types (`unknown` → `pocketfriend`), flight z-index.
- `os/pet-art.js`: `compose({ size })`.
- `css/apps.css`: device z-index 12400 → 900.
- `os.css`: menu z-index 9900 → 12600.

The smoke test passes.
