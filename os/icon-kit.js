/**
 * KnoxiaOS — os/icon-kit.js
 * One icon set for the whole OS (polish round 2, audit V1).
 *
 * Original artwork in the Windows XP manner: 3/4 view, light from the top
 * left, saturated gradients, a soft dark outline and a small drop shadow.
 * Every icon is a 32×32 SVG, so it stays sharp at 16, 32 and 48 px.
 * makeXPIcon() (os/core.js) looks here first; the older PNGs and
 * os/icons.js are only used for anything not in this kit.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const KX_ICONS = (() => {
    // shared pieces ------------------------------------------------------
    const lg = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    const rg = (id, a, b, cx = .35, cy = .3) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r=".8"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
    const shadow = `<filter id="ds" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur in="SourceAlpha" stdDeviation=".7"/><feOffset dx=".6" dy="1"/><feComponentTransfer><feFuncA type="linear" slope=".35"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    const svg = (defs, body) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs>${shadow}${defs}</defs><g filter="url(#ds)">${body}</g></svg>`);
    const OUT = '#1d2b4a';           // outline colour used across the set
    const gloss = (x, y, w, h, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#fff" opacity=".28"/>`;

    // a manila folder; `extra` is drawn on the front (docs, music, pictures)
    const folder = (extra = '', back = ['#f7d77a', '#d9a832'], front = ['#ffe9a6', '#f0bf4c']) => svg(
        lg('fb', back[0], back[1]) + lg('ff', front[0], front[1]),
        `<path d="M3 7.5h9l2.2 2.5H29v15.5H3z" fill="url(#fb)" stroke="#9a7420" stroke-width=".8"/>
         <path d="M3 12.5h26l-1.6 14H4.6z" fill="url(#ff)" stroke="#9a7420" stroke-width=".8"/>
         <path d="M4.2 13.6h23.6" stroke="#fff" stroke-opacity=".6"/>${extra}`);

    // a sheet of paper with a folded corner; `lines` and `badge` on top
    const page = (body = '', paper = ['#ffffff', '#e8eef7']) => svg(lg('pg', paper[0], paper[1]),
        `<path d="M7.5 3.5h12l5 5v20h-17z" fill="url(#pg)" stroke="#7b8aa6" stroke-width=".9"/>
         <path d="M19.5 3.5v5h5" fill="#d7dfec" stroke="#7b8aa6" stroke-width=".9" stroke-linejoin="round"/>${body}`);
    const textLines = `<path d="M10 12h10M10 15h11M10 18h9M10 21h11M10 24h7" stroke="#8a97b0" stroke-width="1.1"/>`;

    // an application window frame (blue XP title bar) with content drawn inside
    const appWindow = (content, bar = ['#3d8af7', '#1452c9']) => svg(lg('wb', bar[0], bar[1]),
        `<rect x="2.5" y="4.5" width="27" height="23" rx="2.2" fill="#f4f2ea" stroke="${OUT}" stroke-width=".9"/>
         <path d="M2.5 6.7a2.2 2.2 0 0 1 2.2-2.2h22.6a2.2 2.2 0 0 1 2.2 2.2V10h-27z" fill="url(#wb)"/>
         <rect x="24" y="5.8" width="3.6" height="3" rx=".6" fill="#e3563a" stroke="#fff" stroke-width=".5"/>${content}`);

    return {
        // ── system ─────────────────────────────────────────────────────
        computer: svg(lg('mon', '#f4f4f0', '#c9c6bb') + lg('scr', '#5aa2ff', '#1446b8') + lg('tow', '#efeee8', '#bdb9ac', 1, 0),
            `<rect x="2.5" y="4.5" width="20" height="16" rx="2" fill="url(#mon)" stroke="#5f6470" stroke-width=".9"/>
             <rect x="4.6" y="6.6" width="15.8" height="11.4" rx=".8" fill="url(#scr)"/>
             <path d="M5 16.5c4-5 8-2 15-7v8.5H5z" fill="#3fa63f" opacity=".85"/>${gloss(4.6, 6.6, 15.8, 4, .8)}
             <path d="M9 20.5h7l1.5 3.5h-10z" fill="#c9c6bb" stroke="#5f6470" stroke-width=".8"/>
             <rect x="22.5" y="9.5" width="7" height="17" rx="1.2" fill="url(#tow)" stroke="#5f6470" stroke-width=".9"/>
             <rect x="24" y="12" width="4" height="1.3" fill="#7a7a7a"/><circle cx="26" cy="22.5" r="1" fill="#46c046"/>
             <path d="M4 26.5h17" stroke="#5f6470" stroke-width="1.6" stroke-linecap="round"/>`),
        bin: svg(lg('can', '#e8eef5', '#9fb0c4', 1, 0) + lg('lid', '#f4f7fb', '#b3c0d0'),
            `<path d="M8 10.5h16l-1.8 16.4a2 2 0 0 1-2 1.6h-8.4a2 2 0 0 1-2-1.6z" fill="url(#can)" stroke="#4f6077" stroke-width=".9"/>
             <path d="M12 13v12.5M16 13v12.5M20 13v12.5" stroke="#8496ad" stroke-width="1"/>
             <ellipse cx="16" cy="10.3" rx="8.6" ry="2.4" fill="url(#lid)" stroke="#4f6077" stroke-width=".9"/>
             <path d="M13.5 18.5l2.5-3.2 2.5 3.2M14.6 21.6h3.2" fill="none" stroke="#2f9b3a" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`),
        bin_full: svg(lg('can', '#e8eef5', '#9fb0c4', 1, 0) + lg('lid', '#f4f7fb', '#b3c0d0'),
            `<path d="M8 10.5h16l-1.8 16.4a2 2 0 0 1-2 1.6h-8.4a2 2 0 0 1-2-1.6z" fill="url(#can)" stroke="#4f6077" stroke-width=".9"/>
             <path d="M12 13v12.5M16 13v12.5M20 13v12.5" stroke="#8496ad" stroke-width="1"/>
             <path d="M9 10.5l3-6 5 2.5 3-3.5 4 4.5 .5 2.5z" fill="#fffef6" stroke="#8d8d84" stroke-width=".8" stroke-linejoin="round"/>
             <path d="M12.5 8.5l3 1M19 7.5l2 2" stroke="#b5b5aa" stroke-width=".8"/>
             <ellipse cx="16" cy="10.6" rx="8.6" ry="2.2" fill="none" stroke="#4f6077" stroke-width=".9"/>
             <path d="M13.5 18.5l2.5-3.2 2.5 3.2M14.6 21.6h3.2" fill="none" stroke="#2f9b3a" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`),
        folder: folder(),
        folder_docs: folder(`<path d="M11 15h10v8.5H11z" fill="#fff" stroke="#8a97b0" stroke-width=".7"/><path d="M12.8 17.5h6.4M12.8 19.5h6.4M12.8 21.5h4.4" stroke="#8a97b0" stroke-width=".8"/>`),
        folder_music: folder(`<path d="M14 23.5a2 2 0 1 1-1.4-1.9V16l7-1.4v7a2 2 0 1 1-1.4-1.9v-3.9L14 16.6z" fill="#2f63c8"/>`),
        folder_pictures: folder(`<rect x="10.5" y="15" width="11" height="8.5" fill="#bfe3ff" stroke="#5a7aa8" stroke-width=".7"/><path d="M10.5 23.5l3.5-4 2.5 2.5 2-2 3 3.5z" fill="#3fa63f"/><circle cx="19" cy="17.3" r="1.2" fill="#ffd23f"/>`),
        control: svg(lg('cp', '#7fb6ff', '#2c63c8') + lg('cp2', '#ffe7a3', '#f2b233'),
            `<rect x="3.5" y="6.5" width="25" height="19" rx="2.2" fill="url(#cp)" stroke="${OUT}" stroke-width=".9"/>${gloss(3.5, 6.5, 25, 6, 2.2)}
             <rect x="6.5" y="10.5" width="8" height="5.5" rx="1" fill="#fff" opacity=".9"/><rect x="17.5" y="10.5" width="8" height="5.5" rx="1" fill="url(#cp2)"/>
             <rect x="6.5" y="17.5" width="8" height="5.5" rx="1" fill="#9fe39f"/><rect x="17.5" y="17.5" width="8" height="5.5" rx="1" fill="#fff" opacity=".9"/>`),
        info: svg(rg('ib', '#8fc4ff', '#1d5bd1'),
            `<circle cx="16" cy="16" r="12" fill="url(#ib)" stroke="${OUT}" stroke-width=".9"/>${'<ellipse cx="13" cy="10" rx="7" ry="4" fill="#fff" opacity=".35"/>'}
             <circle cx="16" cy="9.8" r="2" fill="#fff"/><path d="M14 13.5h3.5v9H19v2h-6v-2h1.5v-7H14z" fill="#fff"/>`),
        warning: svg(lg('wn', '#ffe766', '#f2b100'),
            `<path d="M16 3.5L29.5 27.5H2.5z" fill="url(#wn)" stroke="#8a6500" stroke-width="1" stroke-linejoin="round"/>
             <path d="M14.6 11h2.8l-.5 9.5h-1.8z" fill="#222"/><circle cx="16" cy="23.5" r="1.6" fill="#222"/>`),
        error: svg(rg('er', '#ff8a7a', '#c41a0a'),
            `<circle cx="16" cy="16" r="12" fill="url(#er)" stroke="#6a0c04" stroke-width=".9"/><ellipse cx="13" cy="10" rx="7" ry="4" fill="#fff" opacity=".3"/>
             <path d="M11 11l10 10M21 11L11 21" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`),
        question: svg(rg('qb', '#8fc4ff', '#1d5bd1'),
            `<circle cx="16" cy="16" r="12" fill="url(#qb)" stroke="${OUT}" stroke-width=".9"/><ellipse cx="13" cy="10" rx="7" ry="4" fill="#fff" opacity=".35"/>
             <path d="M12 12.5a4 4 0 1 1 5.5 3.7c-1 .5-1.5 1.1-1.5 2.3v1" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="16" cy="23.3" r="1.6" fill="#fff"/>`),
        unknown: page(`<path d="M13 14a3 3 0 1 1 4.2 2.8c-.8.4-1.2.9-1.2 1.8v.6" fill="none" stroke="#5b6b8a" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="22.6" r="1.1" fill="#5b6b8a"/>`),
        text: page(textLines),
        run: svg(lg('rw', '#ffffff', '#dde6f3') + lg('rb', '#5ec65e', '#1f8a1f'),
            `<rect x="3.5" y="6.5" width="25" height="19" rx="2" fill="url(#rw)" stroke="#5b6b8a" stroke-width=".9"/>
             <rect x="6.5" y="13" width="15" height="5" fill="#fff" stroke="#7f9db9" stroke-width=".8"/><path d="M8 15.5h7" stroke="#333" stroke-width="1"/>
             <circle cx="25" cy="15.5" r="3.5" fill="url(#rb)" stroke="#185f18" stroke-width=".7"/><path d="M23.6 13.8l2.6 1.7-2.6 1.7z" fill="#fff"/>`),
        search: svg(rg('lens', '#e9f5ff', '#8fc0ea'),
            `<circle cx="13" cy="13" r="8" fill="url(#lens)" stroke="${OUT}" stroke-width="1.6"/><ellipse cx="11" cy="10.5" rx="3.5" ry="2" fill="#fff" opacity=".7"/>
             <path d="M19 19l8 8" stroke="#6b4a1e" stroke-width="4" stroke-linecap="round"/><path d="M19 19l2 2" stroke="${OUT}" stroke-width="4.4" stroke-linecap="round"/>`),
        help: svg(rg('hb', '#fff6b0', '#f0b400'),
            `<path d="M6 5.5h16a3 3 0 0 1 3 3v17H9a3 3 0 0 1-3-3z" fill="#3a74d8" stroke="${OUT}" stroke-width=".9"/><path d="M9 22.5h16v3H9a1.5 1.5 0 0 1 0-3z" fill="#fff"/>
             <circle cx="15.5" cy="13.5" r="5.5" fill="url(#hb)" stroke="#8a6500" stroke-width=".7"/><path d="M13.6 12.4a2 2 0 1 1 2.5 1.9c-.4.2-.6.5-.6 1v.4" fill="none" stroke="#5a3d00" stroke-width="1.3" stroke-linecap="round"/><circle cx="15.5" cy="16.8" r=".8" fill="#5a3d00"/>`),
        logoff: svg(lg('ko', '#ffe48a', '#e2a51c'),
            `<circle cx="11" cy="16" r="6.5" fill="url(#ko)" stroke="#8a6500" stroke-width=".9"/><circle cx="9.5" cy="16" r="2" fill="#fff" stroke="#8a6500" stroke-width=".7"/>
             <path d="M17 14.5h11.5v3H26v3h-3v-3h-1.5v2.5h-3v-2.5H17z" fill="url(#ko)" stroke="#8a6500" stroke-width=".8" stroke-linejoin="round"/>`),
        shutdown: svg(lg('sd', '#ff8a5c', '#d23a12'),
            `<rect x="4.5" y="4.5" width="23" height="23" rx="4" fill="url(#sd)" stroke="#7a1d05" stroke-width=".9"/>${gloss(4.5, 4.5, 23, 9, 4)}
             <path d="M12 10.5a7.5 7.5 0 1 0 8 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M16 7.5v8.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`),

        // ── apps ───────────────────────────────────────────────────────
        notepad: svg(lg('np', '#ffffff', '#dfe8f5') + lg('nb', '#7fb3ff', '#2b62c9'),
            `<path d="M6.5 5.5h17a1 1 0 0 1 1 1v20a1 1 0 0 1-1 1h-17z" fill="url(#np)" stroke="#5b6b8a" stroke-width=".9"/>
             <rect x="6.5" y="5.5" width="18" height="4" fill="url(#nb)"/>
             <path d="M9 4v3M12.5 4v3M16 4v3M19.5 4v3" stroke="#555" stroke-width="1.1" stroke-linecap="round"/>
             <path d="M9 13h12M9 16h12M9 19h10M9 22h12" stroke="#8a97b0" stroke-width="1"/>
             <path d="M25.5 12l3 3-9 9-3.5.6.6-3.5z" fill="#ffd23f" stroke="#7a5a00" stroke-width=".7"/><path d="M16.1 21.1l2.8 2.8" stroke="#7a5a00" stroke-width=".7"/>`),
        paint: svg(rg('pal', '#fff2cc', '#d9b26a'),
            `<path d="M16 4C8.5 4 3.5 9 3.5 15.5S8 27 13.5 27c2 0 2.5-1.5 2-3s0-3 2.5-3h3.5c4 0 7-2.5 7-6.5C28.5 8.5 23 4 16 4z" fill="url(#pal)" stroke="#7a5420" stroke-width=".9"/>
             <circle cx="9.5" cy="13" r="2.1" fill="#e5322a"/><circle cx="13.5" cy="8.8" r="2.1" fill="#2e7bea"/><circle cx="19.5" cy="8.8" r="2.1" fill="#3fb34f"/><circle cx="23.8" cy="13.3" r="2.1" fill="#f2c200"/><circle cx="9.8" cy="20" r="2.4" fill="#fff" stroke="#7a5420" stroke-width=".6"/>
             <path d="M29 3l-9.5 12" stroke="#7a4a1e" stroke-width="2" stroke-linecap="round"/><path d="M20.4 13.8l-2 3.4 3.3-2z" fill="#333"/>`),
        minesweeper: svg(rg('mn', '#6f6f6f', '#0a0a0a'),
            `<rect x="3.5" y="3.5" width="25" height="25" rx="1.5" fill="#c6c6c6" stroke="#5a5a5a" stroke-width=".9"/>
             <path d="M16 6v20M6 16h20M8.9 8.9l14.2 14.2M23.1 8.9L8.9 23.1" stroke="#111" stroke-width="1.6" stroke-linecap="round"/>
             <circle cx="16" cy="16" r="6.3" fill="url(#mn)"/><circle cx="13.8" cy="13.6" r="1.6" fill="#fff"/>`),
        solitaire: svg(lg('cb', '#4f86ea', '#1d47a8') + lg('cf', '#ffffff', '#eaeaea'),
            `<g transform="rotate(-12 13 17)"><rect x="5.5" y="6.5" width="14" height="20" rx="2" fill="url(#cb)" stroke="#123a8a" stroke-width=".9"/><rect x="7.5" y="8.5" width="10" height="16" rx="1" fill="none" stroke="#fff" stroke-opacity=".6"/></g>
             <g transform="rotate(10 20 16)"><rect x="12.5" y="5.5" width="14" height="20" rx="2" fill="url(#cf)" stroke="#6b6b6b" stroke-width=".9"/>
             <text x="14.5" y="11.5" font-family="Arial" font-weight="bold" font-size="5.5" fill="#c00">A</text><path d="M19.5 20.5c-3-2.3-4.5-3.8-4.5-5.4a2.1 2.1 0 0 1 4.5-.7 2.1 2.1 0 0 1 4.5.7c0 1.6-1.5 3.1-4.5 5.4z" fill="#d81b1b"/></g>`),
        wmp: svg(rg('wm', '#ffb35a', '#e2560c', .4, .35) + lg('wr', '#ffffff', '#cfd8e6'),
            `<circle cx="16" cy="16" r="12.5" fill="url(#wr)" stroke="#6b7a92" stroke-width=".9"/>
             <circle cx="16" cy="16" r="9.6" fill="url(#wm)" stroke="#9a3a06" stroke-width=".7"/><ellipse cx="13" cy="11" rx="6" ry="3.4" fill="#fff" opacity=".35"/>
             <path d="M13.3 10.8l8.3 5.2-8.3 5.2z" fill="#fff" stroke="#9a3a06" stroke-width=".6" stroke-linejoin="round"/>`),
        msn: svg(rg('m1', '#8ee68e', '#1f9a2a') + rg('m2', '#8fc4ff', '#1d5bd1'),
            `<circle cx="12" cy="9" r="4.2" fill="url(#m1)" stroke="#156b1d" stroke-width=".7"/><path d="M4 26c0-6 3.6-10 8-10s8 4 8 10z" fill="url(#m1)" stroke="#156b1d" stroke-width=".7"/>
             <circle cx="21" cy="11" r="3.8" fill="url(#m2)" stroke="#123f96" stroke-width=".7"/><path d="M14.5 27c0-5.5 2.9-9 6.5-9s6.5 3.5 6.5 9z" fill="url(#m2)" stroke="#123f96" stroke-width=".7"/>`),
        internet: svg(rg('gl', '#bfe4ff', '#1e6fd6', .35, .3) + lg('ring', '#ffe066', '#e39b00'),
            `<circle cx="16" cy="16" r="10.5" fill="url(#gl)" stroke="${OUT}" stroke-width=".9"/>
             <path d="M9 13c2-1 3 1 5 0s1-3 3-3 2.5 2 4 1.5M8 20c2.5 0 3-2 5-1.5s1.5 3 4 3 3-1.5 5-1" fill="none" stroke="#4caf50" stroke-width="2.2" stroke-linecap="round"/>
             <ellipse cx="16" cy="16" rx="14.5" ry="5" transform="rotate(-25 16 16)" fill="none" stroke="url(#ring)" stroke-width="2.4"/>
             <ellipse cx="12.5" cy="10.5" rx="4.5" ry="2.6" fill="#fff" opacity=".45"/>`),
        outlook: svg(lg('env', '#ffffff', '#dfe6f0') + lg('arr', '#5aa2ff', '#1452c9'),
            `<rect x="3.5" y="9.5" width="22" height="16" rx="1.2" fill="url(#env)" stroke="#5b6b8a" stroke-width=".9"/>
             <path d="M3.8 10l10.7 8.5L25.2 10" fill="none" stroke="#5b6b8a" stroke-width="1"/>
             <path d="M18 22h6v-3.5l5.5 5.2-5.5 5.3v-3.5h-6z" fill="url(#arr)" stroke="#0f3c96" stroke-width=".8" stroke-linejoin="round"/>`),
        cmd: appWindow(`<rect x="3.4" y="10" width="25.2" height="16.6" fill="#0c0c0c"/><text x="5" y="19.5" font-family="Lucida Console,Consolas,monospace" font-size="6.2" fill="#d8d8d8">C:\\&gt;</text><rect x="19.4" y="18" width="3.6" height="1.4" fill="#d8d8d8"/>`),
        taskmgr: appWindow(`<rect x="3.4" y="10" width="25.2" height="16.6" fill="#0c0c0c"/><path d="M5 23l4-5 3 3 4-7 3 4 3-2 3 3" fill="none" stroke="#3cff3c" stroke-width="1.3" stroke-linejoin="round"/><path d="M5 25h22" stroke="#0a5d0a" stroke-width=".8"/>`),
        regedit: svg(lg('cube', '#7fb6ff', '#2558c4') + lg('cube2', '#4a86e8', '#173f9a') + lg('cube3', '#b9d6ff', '#5e8fe0'),
            `<path d="M16 4l11 5.5v12L16 27 5 21.5v-12z" fill="url(#cube2)" stroke="${OUT}" stroke-width=".9" stroke-linejoin="round"/>
             <path d="M16 4l11 5.5L16 15 5 9.5z" fill="url(#cube3)"/><path d="M16 15v12L5 21.5v-12z" fill="url(#cube)"/>
             <path d="M9 12.5l4 2v4l-4-2zM19 14.5l4-2v4l-4 2z" fill="#fff" opacity=".55"/>`),
        receiver: svg(lg('rad', '#a8754a', '#5e3b1e') + lg('dial', '#fff6cf', '#e9d48a'),
            `<path d="M22 4.5l5 7" stroke="#555" stroke-width="1.3" stroke-linecap="round"/><circle cx="22" cy="4.5" r="1.1" fill="#555"/>
             <rect x="3.5" y="11.5" width="25" height="15" rx="2.6" fill="url(#rad)" stroke="#3b230f" stroke-width=".9"/>${gloss(3.5, 11.5, 25, 4, 2.6)}
             <rect x="6" y="14.5" width="12" height="5" rx="1" fill="url(#dial)" stroke="#6b4a10" stroke-width=".6"/><path d="M8 17h8M11.5 15.3v3.4" stroke="#b33" stroke-width=".9"/>
             <circle cx="23" cy="19" r="3.4" fill="#2b2b2b" stroke="#111" stroke-width=".6"/><circle cx="23" cy="19" r="1.3" fill="#888"/>
             <path d="M6.5 22h11M6.5 24h11" stroke="#3b230f" stroke-width=".9"/>`),
        recovery: svg(lg('rc', '#ffffff', '#dfe8f5') + rg('rcb', '#8ee68e', '#1f9a2a'),
            `<path d="M6.5 4.5h15l4 4v19h-19z" fill="url(#rc)" stroke="#5b6b8a" stroke-width=".9"/>
             <path d="M9.5 10.5h3v3h-3zM9.5 16h3v3h-3zM9.5 21.5h3v3h-3z" fill="#fff" stroke="#5b6b8a" stroke-width=".7"/>
             <path d="M10.1 11.9l.9 1 1.3-2M10.1 17.4l.9 1 1.3-2" fill="none" stroke="#1f9a2a" stroke-width=".9"/>
             <path d="M14.5 12h7M14.5 17.5h7M14.5 23h5" stroke="#8a97b0" stroke-width="1"/>
             <circle cx="24" cy="24" r="5" fill="url(#rcb)" stroke="#156b1d" stroke-width=".8"/><path d="M21.8 24.2l1.6 1.6 3-3.4" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`),
        phone: svg(lg('am', '#e6e2d6', '#a9a393') + lg('amw', '#4a4a4a', '#1c1c1c'),
            `<rect x="3.5" y="10.5" width="25" height="15" rx="2.4" fill="url(#am)" stroke="#5a5446" stroke-width=".9"/>${gloss(3.5, 10.5, 25, 4, 2.4)}
             <rect x="6.5" y="13.5" width="12" height="7" rx="1" fill="url(#amw)"/><circle cx="10" cy="17" r="2" fill="none" stroke="#bbb"/><circle cx="15" cy="17" r="2" fill="none" stroke="#bbb"/>
             <rect x="20.8" y="13.5" width="5" height="3.8" rx=".5" fill="#2a0505"/><text x="23.3" y="16.6" text-anchor="middle" font-family="Tahoma" font-size="3.6" font-weight="bold" fill="#ff3b30">1</text>
             <rect x="20.8" y="19" width="2" height="2" rx=".4" fill="#6b6457"/><rect x="23.8" y="19" width="2" height="2" rx=".4" fill="#6b6457"/>
             <path d="M7 10.5c0-5 18-5 18 0" fill="none" stroke="#5a5446" stroke-width="2.2"/>`),
        cam: svg(lg('cm', '#f4f4f4', '#b9b9b9') + rg('lens2', '#5c6b85', '#0b0f18'),
            `<path d="M4 9l18-3.2 2 9.5L6 18.5z" fill="url(#cm)" stroke="#55595f" stroke-width=".9" stroke-linejoin="round"/>
             <path d="M22 5.8l5.5 2.2.6 5.6-3.9 1.7z" fill="#a9a9a9" stroke="#55595f" stroke-width=".9" stroke-linejoin="round"/>
             <circle cx="26" cy="11" r="1.9" fill="url(#lens2)"/><circle cx="8.5" cy="13" r="1.1" fill="#ff3b30"/>
             <path d="M14 17.5v5M9.5 22.5h9M14 22.5v4.5M8.5 27h11" stroke="#55595f" stroke-width="1.8" stroke-linecap="round"/>`),
        printer: svg(lg('pr', '#f2eee3', '#c3bba5') + lg('prp', '#ffffff', '#eaeaea'),
            `<path d="M9.5 3.5h13v9h-13z" fill="url(#prp)" stroke="#8a8a8a" stroke-width=".8"/><path d="M11.5 6.5h9M11.5 9h6" stroke="#9aa"/>
             <rect x="3.5" y="11.5" width="25" height="11" rx="2.2" fill="url(#pr)" stroke="#5f5a4c" stroke-width=".9"/>${gloss(3.5, 11.5, 25, 3.5, 2.2)}
             <path d="M7.5 20.5h17v7h-17z" fill="url(#prp)" stroke="#8a8a8a" stroke-width=".8"/><path d="M9.5 23.5h11M9.5 25.5h8" stroke="#9aa"/>
             <circle cx="24.5" cy="15" r="1.1" fill="#46c046"/>`),
        floppy: svg(lg('fd', '#4f86ea', '#1d47a8'),
            `<path d="M4.5 4.5h20l3 3v20h-23z" fill="url(#fd)" stroke="#0f2f73" stroke-width=".9" stroke-linejoin="round"/>
             <rect x="9.5" y="4.5" width="12" height="8" fill="#d9dde3" stroke="#5a6070" stroke-width=".7"/><rect x="17.5" y="6" width="2.6" height="5" fill="#2b2f38"/>
             <rect x="7.5" y="16.5" width="17" height="11" rx=".6" fill="#fff" stroke="#8a97b0" stroke-width=".7"/><path d="M10 20h12M10 23h9" stroke="#8a97b0" stroke-width=".9"/>`),
        zip: svg(lg('zf', '#ffe9a6', '#f0bf4c') + lg('zb', '#f7d77a', '#d9a832'),
            `<path d="M3 7.5h9l2.2 2.5H29v15.5H3z" fill="url(#zb)" stroke="#9a7420" stroke-width=".8"/>
             <path d="M3 12.5h26l-1.6 14H4.6z" fill="url(#zf)" stroke="#9a7420" stroke-width=".8"/>
             <path d="M16 12.5v14" stroke="#555" stroke-width="2.2" stroke-dasharray="1.2 1.2"/><rect x="14.4" y="17" width="3.2" height="4" rx=".6" fill="#c9c9c9" stroke="#555" stroke-width=".6"/>`),
        audiofile: page(`<path d="M14 24a2.2 2.2 0 1 1-1.5-2.1V14.5l7.5-1.5v8.5a2.2 2.2 0 1 1-1.5-2.1v-4.6L14 15.6z" fill="#2f63c8"/>`),
        image: page(`<rect x="10" y="12" width="12" height="10" fill="#bfe3ff" stroke="#5a7aa8" stroke-width=".7"/><path d="M10 22l4-4.5 3 3 2-2 3 3.5z" fill="#3fa63f"/><circle cx="19.5" cy="14.5" r="1.3" fill="#ffd23f"/>`),
        key: svg(lg('ky', '#ffe48a', '#e2a51c'),
            `<circle cx="10" cy="12" r="6" fill="url(#ky)" stroke="#8a6500" stroke-width=".9"/><circle cx="8.6" cy="10.6" r="1.8" fill="#fff" stroke="#8a6500" stroke-width=".6"/>
             <path d="M14 16l11 11-2.5 1-1.6-1.6-1.6 1.6-1.8-1.8 1.6-1.6-2.2-2.2-1.6 1.6-1.8-1.8 1.6-1.6L12 17.5z" fill="url(#ky)" stroke="#8a6500" stroke-width=".8" stroke-linejoin="round"/>`),
    };
})();
