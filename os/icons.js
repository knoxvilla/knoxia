/**
 * KnoxiaOS — os/icons.js
 * Extra XP-style icons for the Phase 3 apps, drawn as SVG so they need no
 * image files. makeXPIcon() (os/core.js) checks this map after its PNG icons.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const XP_EXTRA_ICONS = (() => {
    const svg = body => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${body}</svg>`);
    return {
        // Command Prompt: black console window with C:\>
        cmd: svg(`<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b7be0"/><stop offset="1" stop-color="#1b4fb8"/></linearGradient></defs>
            <rect x="2.5" y="4.5" width="27" height="23" rx="2" fill="#000" stroke="#4a4a4a"/>
            <rect x="2.5" y="4.5" width="27" height="5" rx="2" fill="url(#t)"/>
            <text x="5" y="20" font-family="Lucida Console,Consolas,monospace" font-size="7.5" fill="#d8d8d8">C:\\&gt;</text>
            <rect x="21" y="18" width="4" height="1.6" fill="#d8d8d8"/>`),
        // Receiver: brown 2004-era radio with dial and antenna
        receiver: svg(`<defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a33"/><stop offset="1" stop-color="#4f2f17"/></linearGradient></defs>
            <line x1="22" y1="11" x2="28" y2="2" stroke="#9a9a9a" stroke-width="1.4" stroke-linecap="round"/>
            <rect x="2.5" y="10.5" width="27" height="18" rx="3" fill="url(#b)" stroke="#3a2210"/>
            <rect x="5" y="13" width="14" height="6" rx="1" fill="#e9d79a" stroke="#6b4b22"/>
            <line x1="11" y1="13.5" x2="11" y2="18.5" stroke="#c0392b" stroke-width="1"/>
            <circle cx="24" cy="16" r="2.6" fill="#2b2b2b" stroke="#bbb" stroke-width=".6"/>
            <g stroke="#2a180a" stroke-width="1">${[0, 1, 2, 3, 4].map(i => `<line x1="6" y1="${21.5 + i * 1.3}" x2="19" y2="${21.5 + i * 1.3}"/>`).join('')}</g>
            <circle cx="24" cy="23.5" r="2.6" fill="#2b2b2b" stroke="#bbb" stroke-width=".6"/>`),
        // Registry Editor: the classic blue cubes
        regedit: svg(`<defs><linearGradient id="c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fb2ff"/><stop offset="1" stop-color="#1f4fb3"/></linearGradient></defs>
            ${[[4, 15], [13, 9], [13, 20], [22, 15]].map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 3 L5 0 L10 3 L5 6Z" fill="#cfe2ff"/><path d="M0 3 L5 6 L5 12 L0 9Z" fill="url(#c)"/><path d="M10 3 L5 6 L5 12 L10 9Z" fill="#163f94"/></g>`).join('')}`),
        // Compressed folder: yellow folder with a zipper
        zip: svg(`<path d="M2.5 8.5 h10 l2 3 h15 v16 h-27z" fill="#f2c94c" stroke="#b8860b"/>
            <path d="M2.5 13.5 h27 v14 h-27z" fill="#f7d774" stroke="#b8860b"/>
            <rect x="14" y="8" width="4" height="20" fill="#3a6fd8"/>
            <g fill="#e8e8e8">${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${i % 2 ? 15.6 : 14.4}" y="${10 + i * 3}" width="2" height="1.6"/>`).join('')}</g>
            <rect x="14.6" y="24" width="2.8" height="3.4" rx=".6" fill="#ddd" stroke="#666" stroke-width=".5"/>`),
        // Recovery Log: System Restore-style clock with a return arrow
        recovery: svg(`<defs><radialGradient id="g" cx=".4" cy=".35"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#bcd4f6"/></radialGradient></defs>
            <circle cx="16" cy="16" r="12" fill="url(#g)" stroke="#2c5aa0" stroke-width="1.5"/>
            <path d="M16 8 V16 L21 19" fill="none" stroke="#1d3f7a" stroke-width="2" stroke-linecap="round"/>
            <path d="M5.5 9 A12 12 0 0 1 9 5.5" fill="none" stroke="#2f9a1f" stroke-width="2.4"/>
            <path d="M3 7 L6.5 11 L9 6.5Z" fill="#2f9a1f"/>`),
        // Run dialog: window with a launch arrow
        run: svg(`<rect x="3.5" y="7.5" width="22" height="18" rx="1.5" fill="#fff" stroke="#3567c4"/>
            <rect x="3.5" y="7.5" width="22" height="4" fill="#3567c4"/>
            <path d="M14 22 L26 10" stroke="#2f9a1f" stroke-width="2.6" stroke-linecap="round"/>
            <path d="M19.5 9 H27 V16.5Z" fill="#2f9a1f"/>`),
        // UNKNOWN CONTACT: grey MSN buddy with no face
        unknown: svg(`<circle cx="16" cy="10" r="6" fill="#9aa4ad" stroke="#5c656d"/>
            <path d="M5 28 C6 19 26 19 27 28Z" fill="#9aa4ad" stroke="#5c656d"/>
            <text x="16" y="13" text-anchor="middle" font-family="Tahoma" font-size="8" font-weight="bold" fill="#e9eef2">?</text>`),
        // Task Manager: window with a green CPU graph
        taskmgr: svg(`<rect x="3.5" y="5.5" width="25" height="21" rx="1.5" fill="#ece9d8" stroke="#3567c4"/>
            <rect x="3.5" y="5.5" width="25" height="4" fill="#3567c4"/>
            <rect x="6" y="12" width="20" height="12" fill="#000"/>
            <path d="M6.5 21 L10 19 L13 22 L16 14 L19 18 L22 15 L25.5 17" fill="none" stroke="#2fe02f" stroke-width="1.4"/>`),
        // Printer: beige laser printer with a page coming out
        printer: svg(`<rect x="8.5" y="4.5" width="15" height="9" fill="#fff" stroke="#888"/>
            <path d="M11 7.5h10M11 10h7" stroke="#999"/>
            <rect x="3.5" y="12.5" width="25" height="11" rx="2" fill="#e4dfd2" stroke="#6b6b6b"/>
            <rect x="7.5" y="21.5" width="17" height="6" fill="#fff" stroke="#888"/>
            <circle cx="24" cy="16" r="1.2" fill="#4caf50"/>`),
        // Solitaire: two fanned cards
        solitaire: svg(`<rect x="5.5" y="6.5" width="14" height="19" rx="2" fill="#2255cc" stroke="#123a8a" transform="rotate(-10 12 16)"/>
            <rect x="12.5" y="6.5" width="14" height="19" rx="2" fill="#fff" stroke="#777" transform="rotate(8 19 16)"/>
            <text x="19" y="19.5" text-anchor="middle" font-family="Arial" font-size="9" fill="#c00" transform="rotate(8 19 16)">♥</text>`),
        // Answering machine: grey deck with a cassette window and a red LED
        phone: svg(`<rect x="3.5" y="9.5" width="25" height="16" rx="2" fill="#d9d6cc" stroke="#6b6b6b"/>
            <rect x="6.5" y="12.5" width="12" height="7" rx="1" fill="#2b2b2b"/>
            <circle cx="10" cy="16" r="2" fill="none" stroke="#bbb"/><circle cx="15" cy="16" r="2" fill="none" stroke="#bbb"/>
            <rect x="21" y="12.5" width="5" height="3.5" fill="#300" stroke="#600"/><text x="23.5" y="15.4" text-anchor="middle" font-family="Tahoma" font-size="3.6" fill="#ff3b30">1</text>
            <rect x="21" y="18" width="2" height="2" fill="#777"/><rect x="24" y="18" width="2" height="2" fill="#777"/>
            <path d="M8 9.5 C8 5 24 5 24 9.5" fill="none" stroke="#6b6b6b" stroke-width="2"/>`),
        // Security camera on a wall mount
        cam: svg(`<path d="M5 9 L22 6 L24 15 L7 18Z" fill="#e8e8e8" stroke="#6b6b6b"/>
            <path d="M22 6 L27 8 L27.5 13 L24 15Z" fill="#bdbdbd" stroke="#6b6b6b"/>
            <circle cx="25.6" cy="10.8" r="1.6" fill="#1b1b1b"/><circle cx="9" cy="13" r="1" fill="#ff3b30"/>
            <path d="M14 16.5 L14 22 M10 22 H18 M14 22 V27 M9 27 H19" stroke="#6b6b6b" stroke-width="1.6" fill="none"/>`),
        // Outlook Express: envelope with a blue arrow
        outlook: svg(`<rect x="3.5" y="8.5" width="22" height="16" rx="1" fill="#fdfbf2" stroke="#6b6b6b"/>
            <path d="M3.8 9 L14.5 18 L25.2 9" fill="none" stroke="#6b6b6b" stroke-width="1.2"/>
            <path d="M18 22 h8 v-3.5 l5 5.5 l-5 5.5 v-3.5 h-8z" fill="#2f7be0" stroke="#174a9a" stroke-width=".9" transform="translate(-2,-4)"/>`),
        // Warning triangle (balloons and message boxes)
        warning: svg(`<path d="M16 3.5 L29.5 27.5 H2.5 Z" fill="#ffd23f" stroke="#a87b00" stroke-width="1.2" stroke-linejoin="round"/>
            <rect x="14.6" y="11" width="2.8" height="9" rx="1" fill="#222"/><circle cx="16" cy="23.5" r="1.6" fill="#222"/>`),
        // 3½" floppy disk (A_drive.img)
        floppy: svg(`<rect x="4.5" y="4.5" width="23" height="23" rx="1.5" fill="#2b3a55" stroke="#151d2c"/>
            <rect x="9" y="4.5" width="13" height="8" fill="#c9ced6"/><rect x="17" y="6" width="3" height="5" fill="#2b3a55"/>
            <rect x="8" y="16" width="16" height="11" rx="1" fill="#f2efe6"/>
            <line x1="10" y1="19.5" x2="22" y2="19.5" stroke="#9aa" stroke-width=".8"/><line x1="10" y1="22.5" x2="20" y2="22.5" stroke="#9aa" stroke-width=".8"/>`),
        // Audio file: page with a note (used for static.wav)
        audiofile: svg(`<path d="M7.5 3.5 h12 l5 5 v20 h-17z" fill="#fff" stroke="#7a7a7a"/>
            <path d="M19.5 3.5 v5 h5" fill="#e6e6e6" stroke="#7a7a7a"/>
            <path d="M13 23 V13 L20 11.5 V21" fill="none" stroke="#1f5fbf" stroke-width="1.6"/>
            <circle cx="11.6" cy="23" r="2" fill="#1f5fbf"/><circle cx="18.6" cy="21" r="2" fill="#1f5fbf"/>`),
    };
})();
