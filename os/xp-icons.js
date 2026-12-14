/**
 * KnoxiaOS — os/xp-icons.js
 * The XP-style icon set (icon redo after polish round 2).
 *
 * Every icon is drawn as a 128 px SVG in the Windows XP manner (bold dark
 * outline, saturated gradients, top-left light, soft drop shadow) and
 * rendered to PNG: icons/xp/<name>.png is 96 px (used for 17 px and up,
 * scaled down by the browser), icons/xp/<name>-16.png is a separately
 * sharpened 16 px version for the tray, Start menu and small lists.
 * makeXPIcon() (os/core.js) checks this list first.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const XP_ICON_SET = new Set('audiofile bin bin_full cam cmd computer control error floppy folder folder_docs folder_music folder_pictures help image info internet key logoff minesweeper msn notepad outlook paint phone printer question receiver recovery regedit run search shutdown solitaire taskmgr text unknown warning wmp zip'.split(' '));

function xpIconSrc(type, size) {
    if (!XP_ICON_SET.has(type)) return null;
    return size <= 16 ? `./icons/xp/${type}-16.png` : `./icons/xp/${type}.png`;
}
