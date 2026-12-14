/**
 * KnoxiaOS — os.js (XP Luna theme)
 * Full rewrite: WMP-style player, MSN-style chat, XP taskbar/start menu.
 * All JS uses addEventListener, wrapped in IIFE, no inline handlers.
 */

(function () {
'use strict';

// ── State ──────────────────────────────────────────────────────────────────
let windows      = [];
let nextZ        = 1100;
let focusedId    = null;
let dragState    = null;
let clockInterval = null;
let onlineCountInterval = null;
let globalEventsAttached = false;
let screensaverActivityAttached = false;
let shellDocumentEventsAttached = false;

// ── Version ────────────────────────────────────────────────────────────────
// Single source of truth for the OS version shown in System Properties and
// the monitor BIOS screens (main.js reads window.KNOXIA_BUILD).
const KNOXIA_BUILD = { version: '0.9.0', build: '2026.11' };
window.KNOXIA_BUILD = KNOXIA_BUILD;

// ── Supabase config ──────────────────────────────────────────────────────────
const _SUPA_URL = 'https://tmgyzqmelczjqlebmgpv.supabase.co';
const _SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRtZ3l6cW1lbGN6anFsZWJtZ3B2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MjYyMTYsImV4cCI6MjA5NzIwMjIxNn0.YqR0tyNbQA8uLFuikwmk0GfxBHUXkNrdS4x5YCCziXU';

// ── Maintenance mode ────────────────────────────────────────────────────────
const MAINTENANCE_MODE = false;
// Password stored as hash - not plain text
const _LOCK_HASH = 592262967; // djb2 hash of actual password
function _checkPassword(input) {
    let h = 5381;
    for (let i = 0; i < input.length; i++) {
        h = ((h << 5) + h) + input.charCodeAt(i);
        h = h & 0xFFFFFFFF;
    }
    return h === _LOCK_HASH;
}

// ── VFS ─────────────────────────────────────────────────────────────────────
const VFS = {
    'My Music': {
        type: 'folder',
        modified: 'August 1, 2026',
        children: {
            'Demos': {
                type: 'folder',
                modified: 'July 24, 2026',
                children: {
                    'Silver (demo 2025).mp3': { type: 'audio', label: 'Silver (demo 2025)', url: './music/track_01.mp3', size:'9.0 MB', modified:'November 18, 2025' },
                    'Untitled (Instrumental, 2025).mp3': { type: 'audio', label: 'Untitled (Instrumental, 2025)', url: './music/track_02.mp3', size:'3.3 MB', modified:'December 2, 2025' },
                },
            },
            'Playlists': {
                type:'folder', modified:'July 24, 2026',
                children:{
                    'after hours.m3u': {
                        type:'text', label:'after hours.m3u', size:'1 KB', modified:'July 24, 2026',
                        content:'# KNOXIAOS PLAYLIST\n\nSilver (demo 2025)\nUntitled (Instrumental, 2025)\n\n-- more files expected --',
                    },
                    'recovered favorites.m3u': {
                        type:'text', label:'recovered favorites.m3u', size:'1 KB', modified:'July 24, 2026',
                        content:'# KNOXIAOS PLAYLIST\n\nThis playlist updates when lost recordings are recovered.',
                    },
                },
            },
        }
    },
    'My Documents': {
        type: 'folder',
        modified: 'August 1, 2026',
        children: {
            'Lyrics': {
                type:'folder', modified:'July 29, 2026',
                children:{
                    'unfinished.txt': { type:'text', label:'unfinished.txt', size:'1 KB', modified:'July 29, 2026', content:'UNTITLED\n\n[unfinished]\n\ndon\'t delete this one.' },
                    'voice note fragments.txt': { type:'text', label:'voice note fragments.txt', size:'1 KB', modified:'July 17, 2026', content:'VOICE NOTE FRAGMENTS\n\n02:14 — melody idea\n03:08 — rewrite the second line\n??:?? — signal cuts out here' },
                },
            },
            'Notes': {
                type:'folder', modified:'August 1, 2026',
                children:{
                    'things to finish.txt': { type:'text', label:'things to finish.txt', size:'1 KB', modified:'August 1, 2026', content:'THINGS TO FINISH\n\n- organize demos\n- recover missing recording\n- fix the night wallpaper\n- find out who keeps changing the homepage' },
                    'web addresses.txt': { type:'text', label:'web addresses.txt', size:'1 KB', modified:'July 31, 2026', content:'KNOXNET ADDRESSES\n\nhttp://home.knoxia/\nhttp://archive.knoxia/\n\nhttp://ghost.knoxia/\nonly answers after midnight. sometimes.' },
                },
            },
            'Messenger Logs': {
                type:'folder', modified:'July 12, 2026',
                children:{
                    'offline message.txt': { type:'text', label:'offline message.txt', size:'1 KB', modified:'July 12, 2026', content:'[11:47 PM] UNKNOWN CONTACT:\n\nyou left the receiver on again.\n\n[11:48 PM] Message could not be delivered.' },
                },
            },
            'Downloads': {
                type:'folder', modified:'July 31, 2026',
                children:{
                    'Knoxia Home.url': { type:'internet-shortcut', label:'Knoxia Home', url:'http://home.knoxia/', size:'1 KB', modified:'July 31, 2026' },
                    'Archive Directory.url': { type:'internet-shortcut', label:'Archive Directory', url:'http://archive.knoxia/', size:'1 KB', modified:'July 31, 2026' },
                },
            },
            'readme.txt':  { type: 'text', label: 'readme.txt', size:'1 KB', modified:'August 1, 2026', content: 'Welcome to KnoxiaOS.\n\nThis machine contains Ramsey Knox\'s music, notes, recovered files, and fragments from somewhere outside the monitor.\n\nSome files remember things the desktop does not. Explore carefully.' },
            'about.txt':   { type: 'text', label: 'about.txt', size:'1 KB', modified:'June 8, 2026', content: 'Ramsey Knox is a producer and vocalist based in Stockholm.\n\nMaking old-school R&B for new ears.' },
            'My Pictures': {
                type: 'folder',
                modified: 'July 24, 2026',
                children: {
                    'Bliss.jpg': { type:'wallpaper', label:'Bliss', url:'./wallpaper.jpg', wallpaperId:'bliss', size:'184 KB', modified:'April 12, 2002' },
                },
            },
        }
    },
    'Recycle Bin': { type: 'folder', children: {} }
};

const RECOVERED_SIGNAL_CACHE_KEY = 'knoxia_recovered_signal_001';
const RECOVERED_FRAGMENT_CACHE_KEY = 'knoxia_recovered_night_wallpaper';
const RECOVERED_TRACK_CACHE_KEY = 'knoxia_music_love_u_4_life_unlocked';
const WELCOME_MESSAGE_CACHE_KEY = 'knoxiaos_personal_message_seen';
const RECOVERED_TRACK_FILE = 'love u 4 life (demo 2024).mp3';
const RECOVERED_TRACK = {
    type: 'audio',
    label: 'love u 4 life (demo 2024)',
    url: './music/love u 4 life (demo 2024).mp3',
};

function readCachedFlag(key) {
    try { return localStorage.getItem(key) === '1'; }
    catch (error) { return false; }
}

function writeCachedFlag(key) {
    try { localStorage.setItem(key, '1'); }
    catch (error) {}
}

function readSetting(key, fallback) {
    try { return localStorage.getItem('knoxia_setting_' + key) ?? fallback; }
    catch (error) { return fallback; }
}

function writeSetting(key, value) {
    try { localStorage.setItem('knoxia_setting_' + key, String(value)); }
    catch (error) {}
    window.dispatchEvent(new CustomEvent('knoxia:settings-changed', { detail:{ key, value } }));
}

// Device-level "reduce motion" preference, used as the default for the
// in-site Reduce interface motion setting until the visitor changes it.
const PREFERS_REDUCED_MOTION = (() => {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (error) { return false; }
})();

function settingEnabled(key, fallback = true) {
    return readSetting(key, fallback ? '1' : '0') === '1';
}

let recoveredSignalNoticePending = false;
let recoveredFragmentNoticePending = false;

function installRecoveredSignal(showNotice) {
    const documents = VFS['My Documents'];
    if (!documents.children['Recovered Signals']) {
        documents.children['Recovered Signals'] = {
            type: 'folder',
            children: {
                [RECOVERED_TRACK_FILE]: {
                    type: 'recovered-audio',
                    label: 'love u 4 life (demo 2024)',
                    source: 'KNOX-01',
                    url: RECOVERED_TRACK.url,
                },
            },
        };
    }
    if (showNotice) recoveredSignalNoticePending = true;
}

function installRecoveredFragment(showNotice) {
    installRecoveredSignal(false);
    const folder = VFS['My Documents'].children['Recovered Signals'];
    folder.children['Bliss at Night.jpg'] = {
        type: 'wallpaper',
        label: 'Bliss at Night',
        source: 'ORPHANED DISPLAY BUFFER',
        url: './wallpaper_night.jpg',
        wallpaperId: 'night',
    };
    VFS['My Documents'].children['My Pictures'].children['Bliss at Night.jpg'] = folder.children['Bliss at Night.jpg'];
    if (showNotice) recoveredFragmentNoticePending = true;
}

window.addEventListener('knoxia:signal-recovered', () => installRecoveredSignal(true));
window.addEventListener('knoxia:fragment-recovered', () => installRecoveredFragment(true));
if (readCachedFlag(RECOVERED_SIGNAL_CACHE_KEY)) installRecoveredSignal(false);
if (readCachedFlag(RECOVERED_FRAGMENT_CACHE_KEY)) installRecoveredFragment(false);

function getRecoveredRecordingsFolder() {
    const music = VFS['My Music'].children;
    if (!music['Recovered Recordings']) {
        music['Recovered Recordings'] = { type:'folder', children:{} };
    }
    return music['Recovered Recordings'];
}

if (readCachedFlag(RECOVERED_TRACK_CACHE_KEY)) {
    getRecoveredRecordingsFolder().children[RECOVERED_TRACK_FILE] = RECOVERED_TRACK;
}

function collectAudioNodes(folder, target = []) {
    Object.values(folder?.children || {}).forEach(node => {
        if (node.type === 'audio') target.push(node);
        else if (node.type === 'folder') collectAudioNodes(node, target);
    });
    return target;
}

const playlist = collectAudioNodes(VFS['My Music']);

function unlockRecoveredTrack() {
    if (readCachedFlag(RECOVERED_TRACK_CACHE_KEY)) return;
    writeCachedFlag(RECOVERED_TRACK_CACHE_KEY);
    getRecoveredRecordingsFolder().children[RECOVERED_TRACK_FILE] = RECOVERED_TRACK;
    if (!playlist.some(track => track.url === RECOVERED_TRACK.url)) playlist.push(RECOVERED_TRACK);
    window.dispatchEvent(new CustomEvent('knoxia:music-library-updated'));
    showNowPlayingToast('Added to Music Player', 'love u 4 life (demo 2024) is now in your library.', 'wmp');
}

// ── Desktop icons ────────────────────────────────────────────────────────────
const APP_META = {
    music_player: { label:'Knoxia Media Player', iconType:'wmp' },
    msn_chat:     { label:'MSN Messenger', iconType:'msn' },
    explorer:     { label:'My Computer', iconType:'computer' },
    my_documents:{ label:'My Documents', iconType:'folder', launchId:'explorer', opts:{ path:'My Documents', recentId:'my_documents' } },
    my_pictures:  { label:'My Pictures', iconType:'folder' },
    my_music:     { label:'My Music', iconType:'folder' },
    notepad:      { label:'Notepad', iconType:'notepad' },
    paint:        { label:'Paint', iconType:'notepad' },
    minesweeper:  { label:'Minesweeper', iconType:'info' },
    solitaire:    { label:'Solitaire', iconType:'folder' },
    control_panel:{ label:'Control Panel', iconType:'info' },
    sys_info:     { label:'System Information', iconType:'info' },
    recycle_bin:  { label:'Recycle Bin', iconType:'bin' },
    internet_explorer:{ label:'Internet Explorer', iconType:'internet' },
};

const DESKTOP_ICONS = [
    { id:'explorer', label:'My Computer', iconType:'computer' },
    { id:'my_documents', label:'My Documents', iconType:'folder', launchId:'explorer', opts:{ path:'My Documents', recentId:'my_documents' } },
    { id:'my_music', label:'My Music', iconType:'folder' },
    { id:'music_player', label:'Knoxia Media Player', iconType:'wmp' },
    { id:'internet_explorer', label:'Internet Explorer', iconType:'internet' },
    { id:'recycle_bin', label:'Recycle Bin', iconType:'bin' },
];

const RECENT_APPS_KEY = 'knoxiaos_recent_apps';
let recentAppIds = [];
try {
    recentAppIds = JSON.parse(localStorage.getItem(RECENT_APPS_KEY) || '[]');
    if (!Array.isArray(recentAppIds)) recentAppIds = [];
} catch (error) { recentAppIds = []; }

function recordRecentApp(id) {
    const excluded = new Set(['recycle_bin','control_panel','sys_info']);
    if (!APP_META[id] || excluded.has(id)) return;
    recentAppIds = [id, ...recentAppIds.filter(existing => existing !== id)].slice(0, 4);
    try { localStorage.setItem(RECENT_APPS_KEY, JSON.stringify(recentAppIds)); }
    catch (error) {}
}

// ── Audio ────────────────────────────────────────────────────────────────────
const savedTrackUrl = readSetting('player_last_track', '');
const savedTrackIndex = playlist.findIndex(track => track.url === savedTrackUrl);
let audio = null, currentTrack = savedTrackIndex >= 0 ? savedTrackIndex : 0;
let audioCtx = null, analyser = null, sourceNode = null;
let eqData = new Uint8Array(32);
let shuffle = settingEnabled('player_shuffle', false);
let repeat = settingEnabled('player_repeat', false);
const savedPlayerVolume = Number(readSetting('player_volume', '0.72'));
let playerVolume = Number.isFinite(savedPlayerVolume) ? Math.max(0, Math.min(1, savedPlayerVolume)) : 0.72;

function ensureAudioCtx() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256; // more bins = better spectrum detail
        analyser.smoothingTimeConstant = 0.75;
        analyser.connect(audioCtx.destination);
        eqData = new Uint8Array(analyser.frequencyBinCount);
    }
}
function loadTrack(idx) {
    if (!playlist.length) return;
    if (audio) { audio.pause(); try { sourceNode?.disconnect(); } catch(e) {} }
    currentTrack = Math.max(0, Math.min(playlist.length - 1, Number(idx) || 0));
    audio = new Audio(playlist[currentTrack].url);
    audio.crossOrigin = 'anonymous';
    audio.volume = playerVolume;
    audio.loop = repeat;
    writeSetting('player_last_track', playlist[currentTrack].url);
    ensureAudioCtx();
    sourceNode = audioCtx.createMediaElementSource(audio);
    sourceNode.connect(analyser);
    audio.addEventListener('ended', () => {
        if (repeat) { playTrack(true); return; }
        if (shuffle) {
            let next;
            do { next = Math.floor(Math.random() * playlist.length); } while (next === currentTrack && playlist.length > 1);
            loadTrack(next); playTrack(true);
        } else if (currentTrack < playlist.length - 1) {
            nextTrack();
        } else {
            // Last track finished with no repeat/shuffle: bring the room
            // ambience back instead of leaving the desktop silent.
            _fadeAmbience(Number(readSetting('os_ambience', '28')) / 100, 2);
        }
    });
}
function playTrack(fromStart) {
    if (!audio) loadTrack(currentTrack);
    if (fromStart) audio.currentTime = 0;
    audioCtx.resume().then(() => {
        audio.play();
        // Now Playing toast
        const track = playlist[currentTrack];
        if (track) showNowPlayingToast(track.label, 'Ramsey Knox', 'wmp');
    });
    _fadeAmbience(0, 1.5);
}
function pauseTrack() {
    if (audio) audio.pause();
    // Fade ambience back in
    _fadeAmbience(Number(readSetting('os_ambience', '28')) / 100, 2);
}
function stopTrack() {
    if (audio) { audio.pause(); audio.currentTime = 0; }
    _fadeAmbience(Number(readSetting('os_ambience', '28')) / 100, 2);
}
function _fadeAmbience(targetVol, duration) {
    // Reach through to main.js ambientTrack if available
    try {
        const amb = window._ambienceTrack;
        if (!amb) return;
        const ctx  = amb.context;
        const gain = amb.gain.gain;
        gain.cancelScheduledValues(ctx.currentTime);
        gain.setValueAtTime(gain.value, ctx.currentTime);
        gain.linearRampToValueAtTime(targetVol, ctx.currentTime + duration);
        if (targetVol > 0 && !amb.isPlaying) {
            amb.setVolume(0);
            amb.play();
        }
    } catch(e) {}
}
window.addEventListener('knoxia:settings-changed', event => {
    if (event.detail?.key === 'os_ambience' && (!audio || audio.paused)) {
        _fadeAmbience(Number(event.detail.value) / 100, 0.15);
    }
});
function nextTrack()  { loadTrack((currentTrack + 1) % playlist.length); playTrack(true); }
function prevTrack()  { loadTrack((currentTrack - 1 + playlist.length) % playlist.length); playTrack(true); }
function seekTo(r)    { if (audio?.duration) audio.currentTime = r * audio.duration; }
function getProgress(){ return (!audio || !audio.duration) ? 0 : audio.currentTime / audio.duration; }
function fmtTime(s)   { return (!s || isNaN(s)) ? '0:00' : `${Math.floor(s/60)}:${Math.floor(s%60).toString().padStart(2,'0')}`; }

// ── Notepad storage ───────────────────────────────────────────────────────────
function getVFSNode(path) {
    const parts = String(path || '').split('/').filter(Boolean);
    if (!parts.length) return null;
    let node = VFS[parts.shift()] ?? null;
    for (const part of parts) node = node?.children?.[part] ?? null;
    return node;
}
function loadNote(path)       { return localStorage.getItem(`knoxiaos_${path}`) ?? (getVFSNode(path)?.content ?? ''); }
function saveNote(path, text) { localStorage.setItem(`knoxiaos_${path}`, text); }

// ── DOM helpers ───────────────────────────────────────────────────────────────
function el(tag, cls) { const e = document.createElement(tag); if (cls) e.className = cls; return e; }

// Build XP-style icon SVG
function makeXPIcon(type, size = 32) {
    const wrap = el('div');
    wrap.style.cssText = `width:${size}px;height:${size}px;position:relative;display:flex;align-items:center;justify-content:center;flex-shrink:0;`;

    const iconFiles = {
        computer: './icons/my-computer.png',
        bin:      './icons/recycle-bin.png',
        wmp:      './icons/media-player.png',
        msn:      './icons/messenger.png',
        folder:   './icons/folder.png',
        notepad:  './icons/notepad.png',
        info:     './icons/system-info.png',
        knox:     './icons/knox.png',
        internet: './internetexplorer.png',
    };

    const src = iconFiles[type];
    if (src) {
        const img = el('img');
        img.src = src;
        img.style.cssText = `width:${size}px;height:${size}px;object-fit:contain;display:block;`;
        img.draggable = false;
        wrap.appendChild(img);
    } else {
        // Fallback for any unknown type
        wrap.style.fontSize = `${size * 0.7}px`;
        wrap.style.lineHeight = '1';
        wrap.textContent = '📄';
    }

    return wrap;
}

// ── Window Manager ────────────────────────────────────────────────────────────
function createWindow({ id, title, width, height, x, y, content, iconType, resizable }) {
    const existing = windows.find(w => w.id === id);
    if (existing) { if (existing.minimized) restoreWindow(id); else focusWindow(id); return existing; }

    const desktop = document.getElementById('desktop');
    const dw = desktop.offsetWidth, dh = desktop.offsetHeight;
    width = Math.min(width, Math.max(220, dw - 12));
    height = Math.min(height, Math.max(120, dh - 12));
    x = x ?? Math.max(30, Math.floor((dw - width)  / 2) + (windows.length * 24) % 160);
    y = y ?? Math.max(30, Math.floor((dh - height) / 2) + (windows.length * 24) % 120);
    x = Math.max(0, Math.min(x, dw - width));
    y = Math.max(0, Math.min(y, dh - height));

    const win = el('div', 'xp-window');
    win.dataset.winId = id;
    win.setAttribute('role', 'dialog');
    win.setAttribute('aria-label', title);
    win.style.cssText = `width:${width}px;height:${height}px;left:${x}px;top:${y}px;`;
    win.style.zIndex = ++nextZ;

    // Titlebar
    const titlebar = el('div', 'xp-titlebar');
    const ico = el('div', 'xp-titlebar-icon');
    if (iconType) ico.appendChild(makeXPIcon(iconType, 16));
    const titleEl = el('div', 'xp-titlebar-title');
    titleEl.textContent = title;

    const controls = el('div', 'xp-controls');
    const minBtn   = el('button', 'xp-btn xp-btn-minimize'); minBtn.textContent   = '−';
    const maxBtn   = el('button', 'xp-btn xp-btn-maximize'); maxBtn.textContent   = '□';
    const closeBtn = el('button', 'xp-btn xp-btn-close');    closeBtn.textContent = '✕';
    [minBtn, maxBtn, closeBtn].forEach(button => { button.type = 'button'; });
    minBtn.setAttribute('aria-label', `Minimize ${title}`); minBtn.title = 'Minimize';
    maxBtn.setAttribute('aria-label', `Maximize ${title}`); maxBtn.title = 'Maximize';
    closeBtn.setAttribute('aria-label', `Close ${title}`); closeBtn.title = 'Close';
    controls.append(minBtn, maxBtn, closeBtn);
    titlebar.append(ico, titleEl, controls);

    const body = el('div', 'xp-window-body');
    if (content) body.appendChild(content);
    win.append(titlebar, body);
    desktop.appendChild(win);
    win.classList.add('xp-window-opening');
    win.addEventListener('animationend', () => win.classList.remove('xp-window-opening'), { once: true });
    playUISound('open');

    const winObj = { id, el: win, titlebar, body, minimized: false, maximized: false,
        normalRect: { x, y, w: width, h: height }, title, iconType,
        resizable: resizable !== false, motion: null };
    windows.push(winObj);
    focusWindow(id);
    setTimeout(updateTaskbar, 80);

    // Make window resizable
    if (winObj.resizable) makeResizable(win, winObj);
    else {
        maxBtn.disabled = true;
        maxBtn.setAttribute('aria-disabled', 'true');
        maxBtn.title = 'This window cannot be maximized';
    }

    // Drag
    titlebar.addEventListener('mousedown', (e) => {
        if ([minBtn, maxBtn, closeBtn].includes(e.target)) return;
        e.preventDefault();
        focusWindow(id);
        if (winObj.maximized) return;
        const r = win.getBoundingClientRect();
        dragState = { win, offsetX: e.clientX - r.left, offsetY: e.clientY - r.top };
    });
    titlebar.addEventListener('dblclick', (e) => {
        if ([minBtn, maxBtn, closeBtn].includes(e.target)) return;
        toggleMaximize(id);
    });

    closeBtn.addEventListener('click',   event => { event.stopPropagation(); closeWindow(id); });
    minBtn.addEventListener('click',     event => { event.stopPropagation(); minimizeWindow(id); });
    maxBtn.addEventListener('click',     event => { event.stopPropagation(); toggleMaximize(id); });
    win.addEventListener('mousedown',    () => focusWindow(id));

    return winObj;
}

function topVisibleWindow(excludeId = null) {
    return windows
        .filter(w => w.id !== excludeId && !w.minimized && !w.el.classList.contains('xp-window-closing'))
        .sort((a, b) => (Number(a.el.style.zIndex) || 0) - (Number(b.el.style.zIndex) || 0))
        .at(-1) || null;
}

function taskbarButtonFor(id) {
    return document.querySelector(`.taskbar-btn[data-win-id="${CSS.escape(id)}"]`);
}

function animateWindowTaskbar(w, restoring, onComplete) {
    w.motion?.cancel();
    const finish = () => { w.motion = null; onComplete(); };
    if (settingEnabled('reduce_motion', PREFERS_REDUCED_MOTION) || typeof w.el.animate !== 'function') {
        finish();
        return;
    }
    const winRect = w.el.getBoundingClientRect();
    const taskRect = taskbarButtonFor(w.id)?.getBoundingClientRect();
    const dx = taskRect ? taskRect.left + taskRect.width / 2 - (winRect.left + winRect.width / 2) : 0;
    const dy = taskRect ? taskRect.top + taskRect.height / 2 - (winRect.top + winRect.height / 2) : window.innerHeight - winRect.bottom;
    const full = { transform:'translate(0, 0) scale(1)', opacity:1, filter:'none' };
    const folded = { transform:`translate(${dx}px, ${dy}px) scale(.12)`, opacity:.08, filter:'brightness(1.35)' };
    w.motion = w.el.animate(restoring ? [folded, full] : [full, folded], {
        duration: restoring ? 190 : 170,
        easing: restoring ? 'cubic-bezier(.18,.85,.3,1)' : 'cubic-bezier(.55,.02,.9,.45)',
        fill:'both',
    });
    w.motion.finished.then(finish).catch(() => {});
}

function focusWindow(id) {
    const target = windows.find(w => w.id === id);
    if (!target || target.minimized) return;
    focusedId = id;
    windows.forEach(w => {
        const focused = w.id === id;
        if (focused) w.el.style.zIndex = ++nextZ;
        w.el.classList.toggle('focused',   focused);
        w.el.classList.toggle('unfocused', !focused);
    });
    updateTaskbar();
}

function closeWindow(id) {
    const idx = windows.findIndex(w => w.id === id);
    if (idx < 0) return;
    if (id === 'music_player') stopTrack();
    const winEl = windows[idx].el;
    if (winEl.classList.contains('xp-window-closing')) return;
    windows[idx].motion?.cancel();
    playUISound('close');
    winEl.classList.add('xp-window-closing');
    setTimeout(() => {
        winEl.remove();
        const i = windows.findIndex(w => w.id === id);
        if (i >= 0) windows.splice(i, 1);
        if (focusedId === id) {
            const next = topVisibleWindow();
            if (next) focusWindow(next.id);
            else { focusedId = null; updateTaskbar(); }
        } else updateTaskbar();
    }, 120);
}

function minimizeWindow(id) {
    const w = windows.find(w => w.id === id);
    if (!w || w.minimized) return;
    w.minimized = true;
    playUISound('minimize');
    updateTaskbar();
    animateWindowTaskbar(w, false, () => {
        w.el.style.display = 'none';
        if (focusedId === id) {
            const next = topVisibleWindow(id);
            if (next) focusWindow(next.id);
            else { focusedId = null; updateTaskbar(); }
        } else updateTaskbar();
    });
}

function restoreWindow(id) {
    const w = windows.find(w => w.id === id);
    if (!w) return;
    if (w.minimized) {
        const taskRect = taskbarButtonFor(id)?.getBoundingClientRect();
        w.minimized = false;
        w.el.style.display = 'flex';
        if (taskRect) w.el.dataset.restoreTaskX = String(taskRect.left + taskRect.width / 2);
        animateWindowTaskbar(w, true, () => {});
    }
    focusWindow(id);
    updateTaskbar();
}

function toggleMaximize(id) {
    const w = windows.find(w => w.id === id);
    if (!w || !w.resizable) return;
    const desktop = document.getElementById('desktop');
    const before = w.el.getBoundingClientRect();
    if (!w.maximized) {
        const r = w.el.getBoundingClientRect(), dr = desktop.getBoundingClientRect();
        w.normalRect = { x: r.left-dr.left, y: r.top-dr.top, w: w.el.offsetWidth, h: w.el.offsetHeight };
        Object.assign(w.el.style, { left:'0px', top:'0px', width: desktop.offsetWidth+'px', height: desktop.offsetHeight+'px' });
        w.maximized = true;
    } else {
        Object.assign(w.el.style, { left: w.normalRect.x+'px', top: w.normalRect.y+'px', width: w.normalRect.w+'px', height: w.normalRect.h+'px' });
        w.maximized = false;
    }
    w.el.classList.toggle('maximized', w.maximized);
    const btn = w.el.querySelector('.xp-btn-maximize');
    if (btn) {
        btn.textContent = w.maximized ? '❐' : '□';
        btn.title = w.maximized ? 'Restore Down' : 'Maximize';
        btn.setAttribute('aria-label', `${w.maximized ? 'Restore' : 'Maximize'} ${w.title}`);
    }
    if (!settingEnabled('reduce_motion', PREFERS_REDUCED_MOTION) && typeof w.el.animate === 'function') {
        const after = w.el.getBoundingClientRect();
        w.el.animate([
            { transform:`translate(${before.left-after.left}px, ${before.top-after.top}px) scale(${before.width/after.width}, ${before.height/after.height})` },
            { transform:'translate(0, 0) scale(1, 1)' },
        ], { duration:180, easing:'cubic-bezier(.2,.72,.3,1)' });
    }
}

// ── Taskbar ───────────────────────────────────────────────────────────────────
function updateTaskbar() {
    const container = document.getElementById('taskbar-windows');
    if (!container) return;
    container.innerHTML = '';
    windows.forEach(w => {
        const btn = el('button', 'taskbar-btn' + (w.id === focusedId && !w.minimized ? ' active' : '') + (w.minimized ? ' minimized' : ''));
        btn.type = 'button';
        btn.dataset.winId = w.id;
        btn.title = w.title;
        btn.setAttribute('aria-label', `${w.minimized ? 'Restore' : (w.id === focusedId ? 'Minimize' : 'Switch to')} ${w.title}`);
        btn.setAttribute('aria-pressed', String(w.id === focusedId && !w.minimized));
        if (w.iconType) btn.appendChild(makeXPIcon(w.iconType, 14));
        const lbl = el('span'); lbl.textContent = w.title;
        btn.appendChild(lbl);
        btn.addEventListener('click', () => {
            if (w.minimized) restoreWindow(w.id);
            else if (w.id === focusedId) minimizeWindow(w.id);
            else focusWindow(w.id);
        });
        container.appendChild(btn);
    });
}

// ── Clock ─────────────────────────────────────────────────────────────────────
// ── UI Sounds ─────────────────────────────────────────────────────────────────
const _uiAudioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playUISound(type) {
    if (!settingEnabled('ui_sounds', true)) return;
    try {
        const ctx = _uiAudioCtx;
        const g   = ctx.createGain();
        g.connect(ctx.destination);
        if (type === 'open') {
            const o = ctx.createOscillator();
            o.type = 'sine'; o.connect(g);
            g.gain.setValueAtTime(0, ctx.currentTime);
            g.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
            o.frequency.setValueAtTime(880, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
            o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.18);
        } else if (type === 'close') {
            const o = ctx.createOscillator();
            o.type = 'sine'; o.connect(g);
            g.gain.setValueAtTime(0, ctx.currentTime);
            g.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 0.005);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
            o.frequency.setValueAtTime(660, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.1);
            o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.12);
        } else if (type === 'minimize') {
            const o = ctx.createOscillator();
            o.type = 'sine'; o.connect(g);
            g.gain.setValueAtTime(0.06, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
            o.frequency.setValueAtTime(1000, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.08);
            o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.1);
        }
    } catch(e) {}
}

function startClock() {
    clearInterval(clockInterval);
    function tick() {
        const clockEl = document.getElementById('clock');
        if (!clockEl) return;
        const now  = new Date();
        const use24Hour = settingEnabled('clock_24h', false);
        const showDate = settingEnabled('show_date', true);
        const time = now.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit', hour12:!use24Hour });
        const date = now.toLocaleDateString('en-US', { month:'numeric', day:'numeric', year:'numeric' });
        const full = now.toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
        clockEl.innerHTML = showDate ? `${time}<br>${date}` : time;
        clockEl.title = full; // tooltip shows full date on hover
    }
    tick();
    clockInterval = setInterval(tick, 1000);
}

// ── Start Menu ────────────────────────────────────────────────────────────────
function buildLegacyStartMenu() {
    const menu = document.getElementById('start-menu');
    if (!menu) return;
    menu.innerHTML = '';

    const header = el('div', 'start-menu-header');
    const avatar = el('div', 'start-menu-avatar');
    const uname  = el('div', 'start-menu-username'); uname.textContent = 'Ramsey Knox';
    header.append(avatar, uname);

    const body  = el('div', 'start-menu-body');
    const left  = el('div', 'start-menu-left');
    const right = el('div', 'start-menu-right');

    // Left items — 32px icons like real XP
    [
        { id: 'music_player', label: 'Knoxia Media Player', iconType: 'wmp'      },
        { id: 'msn_chat',     label: 'MSN Messenger',       iconType: 'msn'      },
        { id: 'explorer',     label: 'My Computer',         iconType: 'computer' },
        { id: 'my_music',     label: 'My Music',            iconType: 'folder'   },
        { id: 'notepad',      label: 'Notepad',             iconType: 'notepad'  },
        { id: 'minesweeper',   label: 'Minesweeper',         iconType: 'info'     },
        { id: 'solitaire',     label: 'Solitaire',           iconType: 'folder'   },
        { id: 'paint',         label: 'Paint',               iconType: 'notepad'  },
    ].forEach(item => {
        const div = el('div', 'start-menu-item');
        const ico = el('div', 'menu-icon'); ico.appendChild(makeXPIcon(item.iconType, 32));
        const lbl = el('span'); lbl.textContent = item.label;
        div.append(ico, lbl);
        div.addEventListener('click', () => { launchApp(item.id); closeStartMenu(); });
        left.appendChild(div);
    });

    left.appendChild(el('div', 'start-menu-divider'));

    // Right panel — matches XP layout with sections
    [
        { label: 'My Documents',  id: 'explorer',     iconType: 'folder'   },
        { label: 'My Pictures',   id: 'my_pictures',  iconType: 'folder'   },
        { label: 'My Music',      id: 'my_music',     iconType: 'folder'   },
        { label: 'My Computer',   id: 'explorer',     iconType: 'computer' },
        null,
        { label: 'Control Panel', id: 'control_panel', iconType: 'info' },
        { label: 'System Info',   id: 'sys_info',     iconType: 'info'     },
        { label: 'Recycle Bin',   id: 'recycle_bin',  iconType: 'bin'      },
    ].forEach(item => {
        if (item === null) {
            right.appendChild(el('div', 'start-menu-right-section-sep'));
            return;
        }
        const div = el('div', 'start-menu-item right-item');
        const ico = el('span'); ico.style.cssText = 'flex-shrink:0;display:flex;align-items:center;';
        ico.appendChild(makeXPIcon(item.iconType, 16));
        const lbl = el('span'); lbl.textContent = item.label;
        const arr = el('span'); arr.textContent = '›';
        arr.style.cssText = 'margin-left:auto;opacity:0.5;font-size:13px;';
        div.append(ico, lbl, arr);
        div.addEventListener('click', () => { launchApp(item.id); closeStartMenu(); });
        right.appendChild(div);
    });

    body.append(left, right);

    const footer = el('div', 'start-menu-footer');
    const shutBtn = el('button', 'start-menu-footer-btn');
    shutBtn.textContent = 'Turn Off Computer';
    shutBtn.addEventListener('click', () => { closeStartMenu(); triggerShutdown(); });
    footer.appendChild(shutBtn);

    menu.append(header, body, footer);
}

function buildStartMenu() {
    const menu = document.getElementById('start-menu');
    if (!menu) return;
    menu.innerHTML = '';

    const launchMenuApp = id => {
        const item = APP_META[id];
        if (!item) return;
        launchApp(item.launchId || id, item.opts);
        closeStartMenu();
    };
    const appendMenuItem = (parent, id, variant = '') => {
        const item = APP_META[id];
        if (!item) return;
        const row = el('div', `start-menu-item ${variant}`.trim());
        row.tabIndex = 0;
        row.setAttribute('role', 'menuitem');
        const size = variant.includes('recent-item') || variant.includes('program-item') ? 22 : 32;
        const icon = el('div', 'menu-icon'); icon.appendChild(makeXPIcon(item.iconType, size));
        const copy = el('div', 'start-menu-copy');
        const label = el('span', 'start-menu-label'); label.textContent = item.label;
        copy.appendChild(label);
        if (variant.includes('pinned-item')) {
            const description = el('span', 'start-menu-description');
            description.textContent = {
                music_player:'Listen to the archive',
                msn_chat:'Open Messenger',
            }[id] || '';
            copy.appendChild(description);
        }
        row.append(icon, copy);
        row.addEventListener('click', () => launchMenuApp(id));
        row.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                launchMenuApp(id);
            }
        });
        parent.appendChild(row);
    };

    const header = el('div', 'start-menu-header');
    const avatar = el('div', 'start-menu-avatar');
    const identity = el('div', 'start-menu-identity');
    const username = el('div', 'start-menu-username'); username.textContent = 'Ramsey Knox';
    const edition = el('div', 'start-menu-edition'); edition.textContent = 'KNOXIAOS // PERSONAL ARCHIVE';
    const session = el('div', 'start-menu-session'); session.textContent = 'ONLINE';
    identity.append(username, edition);
    header.append(avatar, identity, session);

    const body = el('div', 'start-menu-body');
    const left = el('div', 'start-menu-left');
    const right = el('div', 'start-menu-right');

    const pinnedTitle = el('div', 'start-menu-section-label'); pinnedTitle.textContent = 'PINNED';
    left.appendChild(pinnedTitle);
    ['music_player','msn_chat'].forEach(id => appendMenuItem(left, id, 'pinned-item'));
    left.appendChild(el('div', 'start-menu-divider'));

    const recentTitle = el('div', 'start-menu-section-label'); recentTitle.textContent = 'RECENTLY ACCESSED';
    left.appendChild(recentTitle);
    const pinnedIds = new Set(['music_player','msn_chat']);
    [...recentAppIds, 'my_music', 'explorer', 'notepad']
        .filter((id, index, ids) => APP_META[id] && !pinnedIds.has(id) && ids.indexOf(id) === index)
        .slice(0, 3)
        .forEach(id => appendMenuItem(left, id, 'recent-item'));

    const allProgramsButton = el('button', 'all-programs-button');
    allProgramsButton.type = 'button';
    allProgramsButton.setAttribute('aria-haspopup', 'true');
    allProgramsButton.setAttribute('aria-expanded', 'false');
    const allProgramsLabel = el('span'); allProgramsLabel.textContent = 'All Programs';
    const allProgramsArrow = el('span', 'all-programs-arrow'); allProgramsArrow.textContent = '\u25B6';
    allProgramsButton.append(allProgramsLabel, allProgramsArrow);
    left.appendChild(allProgramsButton);

    [
        { label:'My Documents', id:'explorer', iconType:'folder', opts:{ path:'My Documents', recentId:'my_documents' } },
        { label:'My Pictures', id:'my_pictures', iconType:'folder' },
        { label:'My Music', id:'my_music', iconType:'folder' },
        { label:'My Computer', id:'explorer', iconType:'computer' },
        null,
        { label:'Control Panel', id:'control_panel', iconType:'info' },
        { label:'System Information', id:'sys_info', iconType:'info' },
        { label:'Recycle Bin', id:'recycle_bin', iconType:'bin' },
    ].forEach(item => {
        if (!item) { right.appendChild(el('div', 'start-menu-right-section-sep')); return; }
        const row = el('div', 'start-menu-item right-item');
        row.tabIndex = 0;
        row.setAttribute('role', 'menuitem');
        const icon = el('span', 'right-menu-icon'); icon.appendChild(makeXPIcon(item.iconType, 16));
        const label = el('span'); label.textContent = item.label;
        row.append(icon, label);
        row.addEventListener('click', () => { launchApp(item.id, item.opts); closeStartMenu(); });
        row.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                launchApp(item.id, item.opts);
                closeStartMenu();
            }
        });
        right.appendChild(row);
    });
    body.append(left, right);

    const footer = el('div', 'start-menu-footer');
    const shutdown = el('button', 'start-menu-footer-btn');
    shutdown.type = 'button';
    const power = el('span', 'start-menu-power-icon'); power.textContent = '\u23FB';
    const shutdownLabel = el('span'); shutdownLabel.textContent = 'Turn Off Computer';
    shutdown.append(power, shutdownLabel);
    shutdown.addEventListener('click', () => { closeStartMenu(); triggerShutdown(); });
    footer.appendChild(shutdown);

    const programsPanel = el('div', 'all-programs-panel');
    [
        { title:'KNOXIA', ids:['music_player','msn_chat','internet_explorer','my_music'] },
        { title:'ACCESSORIES', ids:['notepad','paint','control_panel'] },
        { title:'GAMES', ids:['minesweeper','solitaire'] },
    ].forEach((group, index) => {
        if (index) programsPanel.appendChild(el('div', 'all-programs-separator'));
        const title = el('div', 'all-programs-title'); title.textContent = group.title;
        programsPanel.appendChild(title);
        group.ids.forEach(id => appendMenuItem(programsPanel, id, 'program-item'));
    });
    allProgramsButton.addEventListener('click', event => {
        event.stopPropagation();
        programsPanel.classList.toggle('open');
        allProgramsButton.classList.toggle('active', programsPanel.classList.contains('open'));
        allProgramsButton.setAttribute('aria-expanded', String(programsPanel.classList.contains('open')));
        if (programsPanel.classList.contains('open')) programsPanel.querySelector('[role="menuitem"]')?.focus();
    });

    menu.setAttribute('role', 'menu');
    programsPanel.setAttribute('role', 'menu');
    menu.append(header, body, footer, programsPanel);
}

function openStartMenu(focusFirst = false)  {
    buildStartMenu();
    const menu = document.getElementById('start-menu');
    menu?.classList.add('open');
    const startButton = document.getElementById('start-btn');
    startButton?.classList.add('active');
    startButton?.setAttribute('aria-expanded', 'true');
    if (focusFirst) requestAnimationFrame(() => menu?.querySelector('[role="menuitem"]')?.focus());
}
function closeStartMenu() {
    document.getElementById('start-menu')?.classList.remove('open');
    document.querySelector('.all-programs-panel')?.classList.remove('open');
    document.querySelector('.all-programs-button')?.classList.remove('active');
    document.querySelector('.all-programs-button')?.setAttribute('aria-expanded', 'false');
    document.getElementById('start-btn')?.classList.remove('active');
    document.getElementById('start-btn')?.setAttribute('aria-expanded', 'false');
}
function isStartMenuOpen(){ return !!document.getElementById('start-menu')?.classList.contains('open'); }

// ── App launchers ─────────────────────────────────────────────────────────────
function launchApp(id, opts) {
    recordRecentApp(opts?.recentId || id);
    if (id === 'recycle_bin') _easterEggTrack('recycle_bin_opened');
    if (id === 'sys_info')    _easterEggTrack('sysinfo_opened');
    if (id === 'explorer')     return openExplorer(opts?.path ?? null);
    if (id === 'my_music')     return openExplorer('My Music');
    if (id === 'my_pictures')  return openExplorer('My Documents/My Pictures');
    if (id === 'notepad')      return openNotepad(opts?.path ?? 'My Documents/readme.txt');
    if (id === 'music_player') return openMusicPlayer();
    if (id === 'msn_chat')     return openMSNChat();
    if (id === 'sys_info')     return openSysInfo();
    if (id === 'minesweeper')  return openMinesweeper();
    if (id === 'solitaire')    return openSolitaire();
    if (id === 'paint')        return openPaint();
    if (id === 'internet_explorer') return openInternetExplorer(opts?.url);
    if (id === 'control_panel') return openControlPanel();
    if (id === 'display_properties') return openDisplayProperties();
    if (id === 'sound_settings') return openSoundSettings();
    if (id === 'mouse_settings') return openMouseSettings();
    if (id === 'date_settings') return openDateSettings();
    if (id === 'accessibility_settings') return openAccessibilitySettings();
    if (id === 'programs_settings') return openProgramsSettings();
    if (id === 'recycle_bin')  return openExplorer('Recycle Bin');
}

// ── Explorer ──────────────────────────────────────────────────────────────────
function openExplorerLegacy(startPath) {
    let currentPath = startPath ?? null;
    const wrap = el('div'); wrap.style.cssText = 'display:flex;flex-direction:column;height:100%;';

    const toolbar = el('div', 'xp-toolbar');
    const backBtn = el('button', 'xp-toolbar-btn'); backBtn.textContent = '← Back';
    const upBtn   = el('button', 'xp-toolbar-btn'); upBtn.textContent   = '↑ Up';
    toolbar.append(backBtn, upBtn);

    const addrBar   = el('div', 'explorer-address-bar');
    const addrLabel = el('span', 'explorer-address-label'); addrLabel.textContent = 'Address:';
    const addrInput = el('input', 'explorer-address-input');
    addrInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.stopPropagation();
            const val = addrInput.value.replace(/^[Cc]:\\\\/,'').trim();
            if (getVFSNode(val)?.type === 'folder') navigate(val);
        }
    });
    addrBar.append(addrLabel, addrInput);

    const layout  = el('div', 'explorer-layout'); layout.style.flex = '1';
    const sidebar = el('div', 'explorer-sidebar');

    // Sidebar
    const sec = el('div', 'explorer-sidebar-section');
    const stitle = el('div', 'explorer-sidebar-title'); stitle.textContent = 'Folders';
    sec.appendChild(stitle);
    Object.keys(VFS).forEach(name => {
        const item = el('div', 'explorer-sidebar-item');
        const ico  = makeXPIcon('folder', 16);
        const lbl  = el('span'); lbl.textContent = name;
        item.append(ico, lbl);
        item.addEventListener('click', () => navigate(name));
        sec.appendChild(item);
    });
    sidebar.appendChild(sec);

    const main = el('div', 'explorer-main');
    const grid = el('div', 'explorer-grid');
    main.appendChild(grid);
    layout.append(sidebar, main);

    const statusbar   = el('div', 'xp-statusbar');
    const statusPanel = el('div', 'xp-statusbar-panel');
    statusbar.appendChild(statusPanel);

    wrap.append(toolbar, addrBar, layout, statusbar);

    function navigate(path) { currentPath = path; renderGrid(); }

    function renderGrid() {
        grid.innerHTML = '';
        addrInput.value = currentPath ? `C:\\${currentPath}` : 'My Computer';
        sidebar.querySelectorAll('.explorer-sidebar-item').forEach(s => s.classList.remove('active'));

        let items = [];
        if (!currentPath) {
            items = Object.keys(VFS).map(name => ({ name, type: 'folder' }));
        } else {
            const folder = getVFSNode(currentPath);
            if (!folder) return;
            items = Object.entries(folder.children || {}).map(([name, node]) => ({ name, node, type: node.type }));
            sidebar.querySelectorAll('.explorer-sidebar-item').forEach(s => {
                if (s.querySelector('span')?.textContent === currentPath) s.classList.add('active');
            });
        }

        statusPanel.textContent = `${items.length} object(s)`;

        items.forEach(({ name, node, type }) => {
            const item = el('div', 'explorer-item');
            const icoWrap = el('div', 'explorer-item-icon');
            const icoType = (type === 'audio' || type === 'recovered-audio') ? 'wmp' : (type === 'recovered-image' || type === 'wallpaper') ? 'info' : type === 'text' ? 'notepad' : 'folder';
            icoWrap.appendChild(makeXPIcon(icoType, 32));
            const lbl = el('span'); lbl.textContent = name;
            item.append(icoWrap, lbl);

            item.addEventListener('click', () => {
                grid.querySelectorAll('.explorer-item').forEach(i => i.classList.remove('selected'));
                item.classList.add('selected');
            });
            item.addEventListener('dblclick', () => {
                if (type === 'folder') navigate(currentPath ? currentPath + '/' + name : name);
                else if (type === 'text')  openNotepad(`${currentPath}/${name}`, node);
                else if (type === 'audio') { const idx = playlist.findIndex(p => p.url === node.url); openMusicPlayer(); if (idx >= 0) { loadTrack(idx); playTrack(true); } }
                else if (type === 'recovered-audio') openRecoveredSignal(node);
                else if (type === 'recovered-image') openRecoveredImage(node);
                else if (type === 'wallpaper') openRecoveredImage(node);
            });
            grid.appendChild(item);
        });
    }

    backBtn.addEventListener('click', () => { currentPath = null; renderGrid(); });
    upBtn.addEventListener('click', () => {
        if (!currentPath || !currentPath.includes('/')) currentPath = null;
        else currentPath = currentPath.slice(0, currentPath.lastIndexOf('/'));
        renderGrid();
    });

    const winObj = createWindow({ id:'explorer', title:'My Computer', width:560, height:380, iconType:'computer', content:wrap });
    if (startPath) navigate(startPath); else renderGrid();
    return winObj;
}

// ── Notepad ───────────────────────────────────────────────────────────────────
function openExplorer(startPath) {
    const initialPath = startPath && getVFSNode(startPath)?.type === 'folder' ? startPath : null;
    const explorerId = 'explorer_' + (initialPath || 'computer').replace(/[^a-z0-9]+/gi, '_').toLowerCase();
    const existing = windows.find(windowState => windowState.id === explorerId);
    if (existing) {
        if (existing.minimized) restoreWindow(explorerId);
        else focusWindow(explorerId);
        return existing;
    }

    let currentPath = initialPath;
    let selectedEntry = null;
    let history = [initialPath];
    let historyIndex = 0;
    let winObj = null;
    let viewMode = readSetting('explorer_view', 'icons');
    if (!['icons', 'list', 'details'].includes(viewMode)) viewMode = 'icons';

    const wrap = el('div', 'explorer-shell');

    const menubar = el('div', 'xp-menubar explorer-menubar');
    ['File', 'Edit', 'View', 'Favorites', 'Tools', 'Help'].forEach(label => {
        const item = el('span', 'xp-menubar-item');
        item.textContent = label;
        menubar.appendChild(item);
    });

    const toolbar = el('div', 'xp-toolbar explorer-toolbar');
    const backBtn = el('button', 'xp-toolbar-btn explorer-nav-btn'); backBtn.textContent = '← Back';
    const forwardBtn = el('button', 'xp-toolbar-btn explorer-nav-btn'); forwardBtn.textContent = 'Forward →';
    const upBtn = el('button', 'xp-toolbar-btn explorer-nav-btn'); upBtn.textContent = '↑ Up';
    const toolbarSep = el('div', 'explorer-toolbar-separator');
    const foldersBtn = el('button', 'xp-toolbar-btn explorer-folders-btn'); foldersBtn.textContent = 'Folders';
    const viewBtn = el('button', 'xp-toolbar-btn explorer-view-btn');
    toolbar.append(backBtn, forwardBtn, upBtn, toolbarSep, foldersBtn, viewBtn);

    const addressBar = el('div', 'explorer-address-bar');
    const addressLabel = el('span', 'explorer-address-label'); addressLabel.textContent = 'Address';
    const addressIcon = makeXPIcon('folder', 16);
    const addressInput = el('input', 'explorer-address-input');
    const goBtn = el('button', 'xp-toolbar-btn explorer-go-btn'); goBtn.textContent = 'Go';
    addressBar.append(addressLabel, addressIcon, addressInput, goBtn);

    const layout = el('div', 'explorer-layout');
    const sidebar = el('aside', 'explorer-sidebar explorer-task-pane');
    const main = el('main', 'explorer-main');
    const sectionHeading = el('div', 'explorer-section-heading');
    const detailsHeader = el('div', 'explorer-details-header');
    ['Name', 'Type', 'Size', 'Date Modified'].forEach(label => {
        const column = el('span'); column.textContent = label; detailsHeader.appendChild(column);
    });
    const grid = el('div', 'explorer-grid');
    main.append(sectionHeading, detailsHeader, grid);
    layout.append(sidebar, main);

    const statusbar = el('div', 'xp-statusbar explorer-statusbar');
    const statusCount = el('div', 'xp-statusbar-panel explorer-status-count');
    const statusSelection = el('div', 'xp-statusbar-panel explorer-status-selection');
    const statusLocation = el('div', 'xp-statusbar-panel explorer-status-location');
    statusbar.append(statusCount, statusSelection, statusLocation);
    wrap.append(menubar, toolbar, addressBar, layout, statusbar);

    function makeTaskGroup(title) {
        const group = el('section', 'explorer-task-group');
        const header = el('div', 'explorer-task-title');
        const text = el('span'); text.textContent = title;
        const chevron = el('span', 'explorer-task-chevron'); chevron.textContent = '⌃';
        header.append(text, chevron);
        const content = el('div', 'explorer-task-content');
        header.addEventListener('click', () => {
            group.classList.toggle('collapsed');
            chevron.textContent = group.classList.contains('collapsed') ? '⌄' : '⌃';
        });
        group.append(header, content);
        return { group, content };
    }

    function appendTaskLink(parent, label, iconType, action, path) {
        const link = el('button', 'explorer-task-link');
        if (path === null) link.dataset.path = '__computer__';
        else if (path) link.dataset.path = path;
        link.append(makeXPIcon(iconType, 16), document.createTextNode(label));
        link.addEventListener('click', action);
        parent.appendChild(link);
        return link;
    }

    const fileTasks = makeTaskGroup('File and Folder Tasks');
    appendTaskLink(fileTasks.content, 'Open My Music', 'folder', () => navigate('My Music'));
    appendTaskLink(fileTasks.content, 'Open My Pictures', 'folder', () => navigate('My Documents/My Pictures'));
    appendTaskLink(fileTasks.content, 'View system information', 'info', () => launchApp('sys_info'));

    const otherPlaces = makeTaskGroup('Other Places');
    appendTaskLink(otherPlaces.content, 'My Computer', 'computer', () => navigate(null), null);
    appendTaskLink(otherPlaces.content, 'My Documents', 'folder', () => navigate('My Documents'), 'My Documents');
    appendTaskLink(otherPlaces.content, 'My Music', 'folder', () => navigate('My Music'), 'My Music');
    appendTaskLink(otherPlaces.content, 'Control Panel', 'info', () => launchApp('control_panel'));

    const detailsGroup = makeTaskGroup('Details');
    const details = el('div', 'explorer-details');
    const detailsIcon = el('div', 'explorer-details-icon');
    const detailsCopy = el('div');
    const detailsName = el('div', 'explorer-details-name');
    const detailsType = el('div', 'explorer-details-type');
    const detailsMeta = el('div', 'explorer-details-meta');
    detailsCopy.append(detailsName, detailsType, detailsMeta);
    details.append(detailsIcon, detailsCopy);
    detailsGroup.content.appendChild(details);
    sidebar.append(fileTasks.group, otherPlaces.group, detailsGroup.group);

    function pathName(path) {
        return path ? path.split('/').pop() : 'My Computer';
    }

    function nodeTypeLabel(node) {
        if (!node) return 'System Folder';
        return {
            folder:'File Folder', text:'Text Document', audio:'MP3 Audio File',
            'recovered-audio':'Recovered Audio Signal', 'recovered-image':'Recovered Image',
            wallpaper:'Desktop Background', 'internet-shortcut':'Internet Shortcut',
        }[node.type] || 'File';
    }

    function makeExplorerIcon(name, node, size = 36) {
        const holder = el('div', 'explorer-special-icon');
        const isRootBin = name === 'Recycle Bin';
        const type = node?.type;
        const iconType = isRootBin ? 'bin'
            : (type === 'audio' || type === 'recovered-audio') ? 'wmp'
            : type === 'text' ? 'notepad'
            : type === 'internet-shortcut' ? 'internet'
            : type === 'wallpaper' || type === 'recovered-image' ? 'info'
            : name === 'My Computer' ? 'computer' : 'folder';
        holder.appendChild(makeXPIcon(iconType, size));
        return holder;
    }

    function updateDetails(entry) {
        detailsIcon.innerHTML = '';
        if (!entry) {
            const node = currentPath ? getVFSNode(currentPath) : null;
            detailsIcon.appendChild(makeExplorerIcon(pathName(currentPath), node, 32));
            detailsName.textContent = pathName(currentPath);
            detailsType.textContent = currentPath ? 'File Folder' : 'System Folder';
            detailsMeta.textContent = 'Select an item to view its details.';
            statusSelection.textContent = 'No item selected';
            return;
        }
        detailsIcon.appendChild(makeExplorerIcon(entry.name, entry.node, 32));
        detailsName.textContent = entry.name;
        detailsType.textContent = nodeTypeLabel(entry.node);
        if (entry.node?.type === 'folder') {
            const count = Object.keys(entry.node.children || {}).length;
            detailsMeta.textContent = `${count} object${count === 1 ? '' : 's'}`;
        } else if (entry.node?.source) {
            detailsMeta.textContent = `Recovered from ${entry.node.source}`;
        } else {
            detailsMeta.textContent = [entry.node?.size, entry.node?.modified].filter(Boolean).join(' · ') || entry.node?.label || 'Stored locally';
        }
        statusSelection.textContent = entry.name;
    }

    function updateWindowTitle() {
        if (!winObj) return;
        const title = pathName(currentPath);
        winObj.title = title;
        winObj.el.querySelector('.xp-titlebar-title').textContent = title;
        updateTaskbar();
    }

    function getEntries() {
        if (!currentPath) {
            return Object.entries(VFS).map(([name, node]) => ({ name, node }));
        }
        const folder = getVFSNode(currentPath);
        return Object.entries(folder?.children || {}).map(([name, node]) => ({ name, node }));
    }

    function openEntry(entry) {
        const { name, node } = entry;
        if (node.type === 'folder') return navigate(currentPath ? `${currentPath}/${name}` : name);
        if (node.type === 'text') return openNotepad(`${currentPath}/${name}`, node);
        if (node.type === 'internet-shortcut') return openInternetExplorer(node.url);
        if (node.type === 'audio') {
            const index = playlist.findIndex(track => track.url === node.url);
            openMusicPlayer();
            if (index >= 0) { loadTrack(index); playTrack(true); }
            return;
        }
        if (node.type === 'recovered-audio') return openRecoveredSignal(node);
        if (node.type === 'recovered-image' || node.type === 'wallpaper') return openRecoveredImage(node);
    }

    function render() {
        selectedEntry = null;
        grid.innerHTML = '';
        grid.className = `explorer-grid view-${viewMode}`;
        main.classList.toggle('details-view', viewMode === 'details');
        detailsHeader.classList.toggle('visible', viewMode === 'details');
        viewBtn.textContent = `Views: ${viewMode[0].toUpperCase()}${viewMode.slice(1)}`;
        const entries = getEntries().sort((a, b) => {
            if (a.node.type === 'folder' && b.node.type !== 'folder') return -1;
            if (a.node.type !== 'folder' && b.node.type === 'folder') return 1;
            return a.name.localeCompare(b.name);
        });
        sectionHeading.textContent = currentPath ? 'Files and Folders' : 'Files Stored on This Computer';
        addressInput.value = currentPath ? `C:\\${currentPath.replaceAll('/', '\\')}` : 'My Computer';
        statusCount.textContent = `${entries.length} object${entries.length === 1 ? '' : 's'}`;
        statusLocation.textContent = currentPath ? `C:\\${currentPath.replaceAll('/', '\\')}` : 'My Computer';
        backBtn.disabled = historyIndex <= 0;
        forwardBtn.disabled = historyIndex >= history.length - 1;
        upBtn.disabled = currentPath === null;
        otherPlaces.content.querySelectorAll('.explorer-task-link').forEach(link => {
            if (!link.hasAttribute('data-path')) { link.classList.remove('active'); return; }
            const linkPath = link.dataset.path === '__computer__' ? null : link.dataset.path;
            const active = linkPath === null
                ? currentPath === null
                : currentPath === linkPath || currentPath?.startsWith(linkPath + '/');
            link.classList.toggle('active', active);
        });
        updateWindowTitle();
        updateDetails(null);

        entries.forEach(entry => {
            const item = el('div', 'explorer-item');
            item.tabIndex = 0;
            item.dataset.name = entry.name;
            const icon = el('div', 'explorer-item-icon'); icon.appendChild(makeExplorerIcon(entry.name, entry.node, viewMode === 'icons' ? 38 : 20));
            const label = el('span', 'explorer-item-name'); label.textContent = entry.name;
            const type = el('span', 'explorer-item-type'); type.textContent = nodeTypeLabel(entry.node);
            const size = el('span', 'explorer-item-size'); size.textContent = entry.node.size || '';
            const modified = el('span', 'explorer-item-modified'); modified.textContent = entry.node.modified || '';
            item.append(icon, label, type, size, modified);
            const select = () => {
                grid.querySelectorAll('.explorer-item').forEach(element => element.classList.remove('selected'));
                item.classList.add('selected');
                selectedEntry = entry;
                updateDetails(entry);
            };
            item.addEventListener('click', select);
            item.addEventListener('dblclick', () => openEntry(entry));
            item.addEventListener('keydown', event => {
                if (event.key === 'Enter') { event.preventDefault(); openEntry(entry); }
                else if (event.key === ' ') { event.preventDefault(); select(); }
            });
            item.addEventListener('contextmenu', event => {
                event.preventDefault();
                select();
                const rect = document.getElementById('desktop').getBoundingClientRect();
                buildContextMenu([
                    { iconType:entry.node.type === 'folder' ? 'folder' : 'info', label:'Open', action:() => openEntry(entry) },
                    null,
                    { iconType:'info', label:'Properties', action:() => updateDetails(entry) },
                ], event.clientX - rect.left, event.clientY - rect.top);
            });
            grid.appendChild(item);
        });
    }

    function navigate(path, push = true) {
        const normalized = path || null;
        if (normalized && getVFSNode(normalized)?.type !== 'folder') return false;
        currentPath = normalized;
        if (push) {
            history = history.slice(0, historyIndex + 1);
            if (history[history.length - 1] !== normalized) history.push(normalized);
            historyIndex = history.length - 1;
        }
        render();
        return true;
    }

    function resolveExplorerPath(input) {
        const segments = input.split('/').filter(Boolean);
        const resolved = [];
        let children = VFS;
        for (const segment of segments) {
            const match = Object.keys(children || {}).find(name => name.toLowerCase() === segment.toLowerCase());
            if (!match) return null;
            resolved.push(match);
            const node = children[match];
            children = node?.children;
        }
        return resolved.join('/');
    }

    function navigateAddress() {
        const raw = addressInput.value.trim();
        if (!raw || /^(my computer|c:\\?)$/i.test(raw)) return navigate(null);
        const normalized = raw.replace(/^[Cc]:[\\/]?/, '').replaceAll('\\', '/').replace(/^\/+|\/+$/g, '');
        const resolved = resolveExplorerPath(normalized);
        if (!resolved || !navigate(resolved)) {
            addressInput.classList.add('invalid');
            playUISound('error');
            setTimeout(() => addressInput.classList.remove('invalid'), 550);
            addressInput.value = currentPath ? `C:\\${currentPath.replaceAll('/', '\\')}` : 'My Computer';
        }
    }

    backBtn.addEventListener('click', () => {
        if (historyIndex <= 0) return;
        historyIndex--;
        currentPath = history[historyIndex];
        render();
    });
    forwardBtn.addEventListener('click', () => {
        if (historyIndex >= history.length - 1) return;
        historyIndex++;
        currentPath = history[historyIndex];
        render();
    });
    upBtn.addEventListener('click', () => {
        if (!currentPath) return;
        const slash = currentPath.lastIndexOf('/');
        navigate(slash >= 0 ? currentPath.slice(0, slash) : null);
    });
    foldersBtn.addEventListener('click', () => {
        layout.classList.toggle('sidebar-hidden');
        foldersBtn.classList.toggle('active', !layout.classList.contains('sidebar-hidden'));
    });
    foldersBtn.classList.add('active');
    viewBtn.addEventListener('click', () => {
        const modes = ['icons', 'list', 'details'];
        viewMode = modes[(modes.indexOf(viewMode) + 1) % modes.length];
        writeSetting('explorer_view', viewMode);
        render();
    });
    addressInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.stopPropagation(); navigateAddress(); }
    });
    goBtn.addEventListener('click', navigateAddress);
    grid.addEventListener('click', event => {
        if (event.target !== grid) return;
        grid.querySelectorAll('.explorer-item').forEach(item => item.classList.remove('selected'));
        selectedEntry = null;
        updateDetails(null);
    });

    winObj = createWindow({
        id:explorerId,
        title:pathName(initialPath),
        width:700,
        height:470,
        iconType:initialPath ? 'folder' : 'computer',
        content:wrap,
        resizable:true,
    });
    render();
    return winObj;
}

// ── Internet Explorer ──────────────────────────────────────────────────────
const IE_HOME = 'http://home.knoxia/';
const IE_FAVORITES_KEY = 'knoxiaos_ie_favorites';
const IE_HISTORY_KEY = 'knoxiaos_ie_history';

function openInternetExplorer(startUrl = IE_HOME) {
    const existing = windows.find(windowState => windowState.id === 'internet_explorer');
    if (existing) {
        if (existing.minimized) restoreWindow('internet_explorer');
        else focusWindow('internet_explorer');
        if (startUrl && existing.navigate) existing.navigate(startUrl);
        return existing;
    }

    let winObj = null;
    let currentUrl = '';
    let history = [];
    let historyIndex = -1;
    let activeFrame = null;
    let favorites = [];
    try {
        favorites = JSON.parse(localStorage.getItem(IE_FAVORITES_KEY) || '[]');
        if (!Array.isArray(favorites)) favorites = [];
    } catch (error) { favorites = []; }
    if (!favorites.length) favorites = [IE_HOME, 'http://archive.knoxia/'];

    const shell = el('div', 'ie-shell');
    const menubar = el('div', 'xp-menubar ie-menubar');
    ['File', 'Edit', 'View', 'Favorites', 'Tools', 'Help'].forEach(label => {
        const item = el('span', 'xp-menubar-item'); item.textContent = label; menubar.appendChild(item);
    });

    const toolbar = el('div', 'ie-toolbar');
    const makeButton = (className, symbol, label) => {
        const button = el('button', `ie-tool-button ${className}`);
        const glyph = el('span', 'ie-tool-glyph'); glyph.textContent = symbol;
        const text = el('span', 'ie-tool-label'); text.textContent = label;
        button.append(glyph, text);
        return button;
    };
    const backButton = makeButton('ie-back', '←', 'Back');
    const forwardButton = makeButton('ie-forward', '→', 'Forward');
    const stopButton = makeButton('ie-stop', '×', 'Stop');
    const refreshButton = makeButton('ie-refresh', '↻', 'Refresh');
    const homeButton = makeButton('ie-home', '⌂', 'Home');
    const searchButton = makeButton('ie-search', '⌕', 'Search');
    const favoritesButton = makeButton('ie-favorites', '★', 'Favorites');
    const brand = el('div', 'ie-brand'); brand.appendChild(makeXPIcon('internet', 30));
    toolbar.append(backButton, forwardButton, el('span', 'ie-toolbar-separator'), stopButton, refreshButton, homeButton, el('span', 'ie-toolbar-separator'), searchButton, favoritesButton, brand);

    const addressBar = el('div', 'ie-address-bar');
    const addressLabel = el('span', 'ie-address-label'); addressLabel.textContent = 'Address';
    const addressIcon = makeXPIcon('internet', 16);
    const addressInput = el('input', 'ie-address-input'); addressInput.setAttribute('aria-label', 'Address');
    const goButton = el('button', 'ie-go-button'); goButton.textContent = 'Go';
    addressBar.append(addressLabel, addressIcon, addressInput, goButton);

    const linksBar = el('div', 'ie-links-bar');
    const linksLabel = el('span', 'ie-links-label'); linksLabel.textContent = 'Links';
    const homeLink = el('button', 'ie-link-button'); homeLink.textContent = 'Knoxia Home';
    const archiveLink = el('button', 'ie-link-button'); archiveLink.textContent = 'Archive Directory';
    linksBar.append(linksLabel, homeLink, archiveLink);

    const viewport = el('div', 'ie-viewport');
    const favoritesPanel = el('aside', 'ie-favorites-panel');
    const favoritesHeader = el('div', 'ie-panel-header'); favoritesHeader.textContent = 'Favorites';
    const addFavorite = el('button', 'ie-add-favorite'); addFavorite.textContent = 'Add current page';
    const favoritesList = el('div', 'ie-favorites-list');
    const historyHeader = el('div', 'ie-panel-header ie-history-header'); historyHeader.textContent = 'History';
    const historyList = el('div', 'ie-history-list');
    favoritesPanel.append(favoritesHeader, addFavorite, favoritesList, historyHeader, historyList);
    const content = el('div', 'ie-content');
    viewport.append(favoritesPanel, content);

    const statusBar = el('div', 'xp-statusbar ie-statusbar');
    const statusText = el('div', 'xp-statusbar-panel ie-status-text'); statusText.textContent = 'Done';
    const zoneText = el('div', 'xp-statusbar-panel ie-zone-text'); zoneText.textContent = 'Internet';
    statusBar.append(statusText, zoneText);
    shell.append(menubar, toolbar, addressBar, linksBar, viewport, statusBar);

    function normalizeUrl(value) {
        const raw = String(value || '').trim();
        if (!raw) return IE_HOME;
        if (/^knoxia:\/\//i.test(raw)) return raw.toLowerCase();
        if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
            if (/\s/.test(raw) || !raw.includes('.')) return `https://www.google.com/search?q=${encodeURIComponent(raw)}`;
            return `http://${raw}`;
        }
        try {
            const parsed = new URL(raw);
            if (!['http:', 'https:'].includes(parsed.protocol)) return IE_HOME;
            return parsed.href;
        } catch (error) { return IE_HOME; }
    }

    function getInternalPage(url) {
        let host = '';
        let path = '/';
        if (url.startsWith('knoxia://')) {
            const rest = url.slice('knoxia://'.length).replace(/^\/+/, '');
            const slash = rest.indexOf('/');
            host = slash < 0 ? rest : rest.slice(0, slash);
            path = slash < 0 ? '/' : rest.slice(slash);
        } else {
            try { const parsed = new URL(url); host = parsed.hostname.toLowerCase(); path = parsed.pathname; }
            catch (error) { return null; }
        }
        const aliases = { home:'home.knoxia', archive:'archive.knoxia', ghost:'ghost.knoxia', signal:'signal.knoxia' };
        host = aliases[host] || host;
        const recoveredSignal = readCachedFlag(RECOVERED_SIGNAL_CACHE_KEY);
        const recoveredFragment = readCachedFlag(RECOVERED_FRAGMENT_CACHE_KEY);
        if (host === 'home.knoxia') return {
            title:'Knoxia Today', zone:'Local intranet',
            html:`<div class="knoxnet-page knoxnet-home">
                <header class="knoxnet-masthead"><div class="knoxnet-logo">KNOXIA<span>today</span></div><div class="knoxnet-date">PERSONAL WEB SERVICE · ONLINE</div></header>
                <nav class="knoxnet-nav"><a data-ie-href="http://home.knoxia/">Home</a><a data-ie-href="http://archive.knoxia/">Directory</a><a data-ie-href="http://signal.knoxia/">Signal Status</a></nav>
                <div class="knoxnet-columns"><main>
                    <section class="knoxnet-lead"><div class="knoxnet-kicker">WELCOME BACK, RAMSEY</div><h1>Your digital world is still here.</h1><p>Music, unfinished files, cached conversations, and pages preserved by KnoxiaOS.</p><button data-ie-href="http://archive.knoxia/">Browse the archive directory →</button></section>
                    <section class="knoxnet-news"><h2>Today on Knoxia</h2><article><b>2 demos located</b><span>My Music has been indexed successfully.</span></article><article><b>${recoveredSignal ? 'Recovered signal available' : 'Receiver awaiting signal'}</b><span>${recoveredSignal ? 'A decoded recording is present on this machine.' : 'Undock to search beyond the monitor.'}</span></article></section>
                </main><aside><div class="knoxnet-module"><h3>QUICK LINKS</h3><a data-ie-href="http://archive.knoxia/">Archive Directory</a><a data-ie-href="http://signal.knoxia/">Receiver Status</a><a data-ie-href="https://www.google.com/">Search the Web</a></div><div class="knoxnet-counter">VISITOR<br><strong>000004</strong></div></aside></div>
            </div>`,
        };
        if (host === 'archive.knoxia') return {
            title:'Knoxia Web Directory', zone:'Local intranet',
            html:`<div class="knoxnet-page knoxnet-directory">
                <header><div class="directory-logo">KNOXIA WEB DIRECTORY</div><div>Last indexed: 08/01/2026 21:04</div></header>
                <div class="directory-search"><input value="signal"><button>Search</button></div>
                <h1>Personal pages stored on this computer</h1>
                <div class="directory-entry"><a data-ie-href="http://home.knoxia/">Knoxia Today</a><p>The default home service for KnoxiaOS.</p><small>home.knoxia — cached locally</small></div>
                <div class="directory-entry"><a data-ie-href="http://signal.knoxia/">KNOX-01 Receiver Status</a><p>Connection diagnostics for the external signal relay.</p><small>signal.knoxia — ${recoveredSignal ? '1 decoded transmission' : 'no transmissions found'}</small></div>
                <div class="directory-entry directory-corrupt"><span>UNLISTED PAGE</span><p>One address was removed from the index. A copy may remain in My Documents.</p><small>[ index record damaged ]</small></div>
                <footer>These pages exist only inside KnoxiaOS. External DNS lookup will fail.</footer>
            </div>`,
        };
        if (host === 'signal.knoxia') return {
            title:'KNOX-01 Receiver', zone:'Local intranet',
            html:`<div class="knoxnet-page signal-page ${recoveredSignal ? 'is-recovered' : ''}"><div class="signal-terminal">
                <div class="signal-terminal-title">KNOX-01 REMOTE RECEIVER // WEB STATUS</div>
                <pre>LINK ............ ${recoveredSignal ? 'ESTABLISHED' : 'NO CARRIER'}\nPACKETS ......... ${recoveredSignal ? 'RECOVERED' : '0'}\nAUDIO BUFFER .... ${readCachedFlag(RECOVERED_TRACK_CACHE_KEY) ? 'ADDED TO LIBRARY' : recoveredSignal ? 'DECODE READY' : 'EMPTY'}\nDISPLAY BUFFER .. ${recoveredFragment ? 'RECOVERED' : 'NOT FOUND'}</pre>
                <p>${recoveredSignal ? 'The receiver remembers a transmission recovered outside KnoxiaOS.' : 'No signal has been recovered. The receiver cannot be reached from inside the monitor.'}</p>
                ${recoveredFragment ? '<a data-ie-href="http://ghost.knoxia/">open orphaned display service</a>' : '<span class="signal-cursor">_</span>'}
            </div></div>`,
        };
        if (host === 'ghost.knoxia') return {
            title:recoveredFragment ? 'Orphaned Display Service' : 'The page cannot be displayed', zone:'Unknown zone',
            html:recoveredFragment ? `<div class="knoxnet-page ghost-page"><div class="ghost-window"><div class="ghost-title">ORPHANED DISPLAY BUFFER</div><h1>BLISS AT NIGHT</h1><p>Recovered memory does not disappear. It changes where the machine dreams.</p><div class="ghost-stars"></div><small>cache source: fragment_02 // status: persistent</small></div></div>` : `<div class="ie-error-page"><div class="ie-error-icon">!</div><div><h1>The page cannot be displayed</h1><p>The address exists, but this machine does not currently remember it.</p><hr><p>Try recovering additional data outside KnoxiaOS, then refresh this page.</p><b>Cannot find server or DNS Error</b></div></div>`,
        };
        if (host.endsWith('.knoxia')) return {
            title:'The page cannot be found', zone:'Local intranet',
            html:`<div class="ie-error-page"><div class="ie-error-icon">!</div><div><h1>The page cannot be found</h1><p>HTTP 404 - File not found</p><hr><p>The requested Knoxia service is not present in this archive.</p></div></div>`,
        };
        return null;
    }

    function pageLabel(url) {
        const internal = getInternalPage(url);
        if (internal) return internal.title;
        try { return new URL(url).hostname; } catch (error) { return url; }
    }

    function saveVisited(url) {
        try {
            const stored = JSON.parse(localStorage.getItem(IE_HISTORY_KEY) || '[]');
            const next = [url, ...(Array.isArray(stored) ? stored : []).filter(item => item !== url)].slice(0, 20);
            localStorage.setItem(IE_HISTORY_KEY, JSON.stringify(next));
        } catch (error) {}
    }

    function updateWindowTitle(title) {
        if (!winObj) return;
        const fullTitle = `${title} - Microsoft Internet Explorer`;
        winObj.title = fullTitle;
        winObj.el.querySelector('.xp-titlebar-title').textContent = fullTitle;
        updateTaskbar();
    }

    function renderSidePanel() {
        favoritesList.innerHTML = '';
        favorites.forEach(url => {
            const row = el('button', 'ie-panel-link'); row.textContent = pageLabel(url);
            row.title = url; row.addEventListener('click', () => navigate(url)); favoritesList.appendChild(row);
        });
        historyList.innerHTML = '';
        let stored = [];
        try { stored = JSON.parse(localStorage.getItem(IE_HISTORY_KEY) || '[]'); } catch (error) {}
        (Array.isArray(stored) ? stored : []).slice(0, 8).forEach(url => {
            const row = el('button', 'ie-panel-link'); row.textContent = pageLabel(url);
            row.title = url; row.addEventListener('click', () => navigate(url)); historyList.appendChild(row);
        });
        addFavorite.textContent = favorites.includes(currentUrl) ? 'Remove current page' : 'Add current page';
    }

    function renderExternal(url) {
        content.innerHTML = '';
        const notice = el('div', 'ie-external-notice');
        const noticeText = el('span'); noticeText.textContent = 'Some websites block display inside KnoxiaOS.';
        const externalButton = el('button'); externalButton.textContent = 'Open in external browser';
        externalButton.addEventListener('click', () => window.open(url, '_blank', 'noopener,noreferrer'));
        notice.append(noticeText, externalButton);
        activeFrame = el('iframe', 'ie-web-frame');
        activeFrame.title = pageLabel(url);
        activeFrame.setAttribute('sandbox', 'allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts');
        activeFrame.referrerPolicy = 'no-referrer';
        activeFrame.addEventListener('load', () => { statusText.textContent = 'Done'; });
        activeFrame.src = url;
        content.append(notice, activeFrame);
        statusText.textContent = `Opening page ${url}...`;
        zoneText.textContent = 'Internet';
        updateWindowTitle(pageLabel(url));
    }

    function renderInternal(url, page) {
        activeFrame = null;
        content.innerHTML = page.html;
        statusText.textContent = 'Done';
        zoneText.textContent = page.zone;
        updateWindowTitle(page.title);
    }

    function navigate(value, push = true) {
        const normalized = normalizeUrl(value);
        currentUrl = normalized;
        addressInput.value = normalized;
        if (push) {
            history = history.slice(0, historyIndex + 1);
            if (history[history.length - 1] !== normalized) history.push(normalized);
            historyIndex = history.length - 1;
        }
        backButton.disabled = historyIndex <= 0;
        forwardButton.disabled = historyIndex >= history.length - 1;
        const internalPage = getInternalPage(normalized);
        if (internalPage) renderInternal(normalized, internalPage);
        else renderExternal(normalized);
        saveVisited(normalized);
        renderSidePanel();
        return normalized;
    }

    backButton.addEventListener('click', () => { if (historyIndex > 0) { historyIndex--; navigate(history[historyIndex], false); } });
    forwardButton.addEventListener('click', () => { if (historyIndex < history.length - 1) { historyIndex++; navigate(history[historyIndex], false); } });
    stopButton.addEventListener('click', () => { if (activeFrame) activeFrame.src = 'about:blank'; statusText.textContent = 'Stopped'; });
    refreshButton.addEventListener('click', () => navigate(currentUrl, false));
    homeButton.addEventListener('click', () => navigate(IE_HOME));
    homeLink.addEventListener('click', () => navigate(IE_HOME));
    archiveLink.addEventListener('click', () => navigate('http://archive.knoxia/'));
    searchButton.addEventListener('click', () => { addressInput.value = ''; addressInput.placeholder = 'Search the Web'; addressInput.focus(); });
    favoritesButton.addEventListener('click', () => { favoritesPanel.classList.toggle('open'); renderSidePanel(); });
    addFavorite.addEventListener('click', () => {
        if (!currentUrl) return;
        favorites = favorites.includes(currentUrl) ? favorites.filter(url => url !== currentUrl) : [...favorites, currentUrl];
        try { localStorage.setItem(IE_FAVORITES_KEY, JSON.stringify(favorites)); } catch (error) {}
        renderSidePanel();
    });
    const navigateAddress = () => navigate(addressInput.value);
    goButton.addEventListener('click', navigateAddress);
    addressInput.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); navigateAddress(); } });
    content.addEventListener('click', event => {
        const directorySearch = event.target.closest('.directory-search button');
        if (directorySearch) {
            const query = content.querySelector('.directory-search input')?.value.trim().toLowerCase() || '';
            let visible = 0;
            content.querySelectorAll('.directory-entry').forEach(entry => {
                const matches = !query || query.split(/[\s,]+/).filter(Boolean).some(term => entry.textContent.toLowerCase().includes(term));
                entry.hidden = !matches;
                if (matches) visible++;
            });
            statusText.textContent = `${visible} result${visible === 1 ? '' : 's'} found`;
            return;
        }
        const link = event.target.closest('[data-ie-href]');
        if (!link) return;
        event.preventDefault();
        navigate(link.dataset.ieHref);
    });

    winObj = createWindow({
        id:'internet_explorer', title:'Microsoft Internet Explorer', width:780, height:540,
        iconType:'internet', content:shell, resizable:true,
    });
    winObj.navigate = navigate;
    navigate(startUrl || IE_HOME);
    return winObj;
}

const WALLPAPERS = {
    bliss: { label:'Bliss', url:'./wallpaper.jpg' },
    night: { label:'Bliss at Night', url:'./wallpaper_night.jpg' },
};

function applyDesktopWallpaper(id, persist = true) {
    if (!WALLPAPERS[id]) return;
    if (id === 'night' && !readCachedFlag(RECOVERED_FRAGMENT_CACHE_KEY)) return;
    const desktop = document.getElementById('desktop');
    if (desktop) desktop.style.backgroundImage = `url("${WALLPAPERS[id].url}")`;
    if (persist) {
        try { localStorage.setItem('knoxiaos_wallpaper', id); } catch (error) {}
        showNowPlayingToast('Desktop background changed', WALLPAPERS[id].label, 'info');
    }
}

function getSelectedWallpaper() {
    try {
        const selected = localStorage.getItem('knoxiaos_wallpaper') || 'bliss';
        return selected === 'night' && !readCachedFlag(RECOVERED_FRAGMENT_CACHE_KEY) ? 'bliss' : selected;
    } catch (error) { return 'bliss'; }
}

function openRecoveredImage(node) {
    const wrap = el('div');
    wrap.style.cssText = 'height:100%;display:flex;flex-direction:column;background:#111;';
    const meta = el('div');
    meta.style.cssText = 'padding:7px 10px;background:#ece9d8;border-bottom:1px solid #888;color:#222;font:11px Tahoma;';
    meta.textContent = 'Recovered from: ' + (node.source || 'UNKNOWN') + '  |  Buffer integrity: 63%';
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    canvas.style.cssText = 'width:100%;height:calc(100% - 66px);object-fit:contain;background:#000;';
    const footer = el('div');
    footer.style.cssText = 'height:36px;padding:6px 9px;background:#ece9d8;border-top:1px solid #888;display:flex;justify-content:flex-end;';
    const applyBtn = el('button', 'xp-toolbar-btn');
    applyBtn.textContent = 'Set as Desktop Background';
    applyBtn.addEventListener('click', () => applyDesktopWallpaper(node.wallpaperId || 'bliss'));
    footer.appendChild(applyBtn);
    wrap.append(meta, canvas, footer);

    const ctx = canvas.getContext('2d');
    const image = new Image();
    let imageReady = false;
    image.src = node.url;
    image.addEventListener('load', () => { imageReady = true; });
    let imageRAF = null;
    let lastDraw = 0;
    function draw(now) {
        imageRAF = requestAnimationFrame(draw);
        if (now - lastDraw < 110) return;
        lastDraw = now;
        if (imageReady) ctx.drawImage(image, 0, 0, 640, 360);
        else { ctx.fillStyle = '#245edb'; ctx.fillRect(0, 0, 640, 360); }
        for (let i = 0; i < 7; i++) {
            const y = Math.floor(Math.random() * 350);
            const height = 2 + Math.floor(Math.random() * 12);
            const shift = (Math.random() - 0.5) * 55;
            ctx.drawImage(canvas, 0, y, 640, height, shift, y, 640, height);
        }
        ctx.fillStyle = 'rgba(30,80,255,.08)';
        for (let y = 0; y < 360; y += 4) ctx.fillRect(0, y, 640, 1);
        ctx.fillStyle = 'rgba(0,0,0,.7)';
        ctx.fillRect(12, 324, 300, 24);
        ctx.fillStyle = '#b7d7ff';
        ctx.font = '12px Courier New';
        ctx.fillText('DISPLAY BUFFER 002 // RECOVERED', 22, 341);
    }
    imageRAF = requestAnimationFrame(draw);

    const winObj = createWindow({
        id:'recovered_image_' + (node.wallpaperId || '002'), title:(node.label || 'Picture') + ' - Picture Viewer',
        width:620, height:430, iconType:'info', content:wrap,
    });
    winObj.el.querySelector('.xp-btn-close').addEventListener('click', () => {
        if (imageRAF) cancelAnimationFrame(imageRAF);
    }, { once:true });
    return winObj;
}

function openRecoveredSignal(node) {
    const wrap = el('div');
    wrap.style.cssText = 'height:100%;display:flex;flex-direction:column;background:#050807;color:#7dffb0;font-family:"Courier New",monospace;';

    const readout = el('div');
    readout.style.cssText = 'padding:12px 14px;border-bottom:1px solid #1b5735;font-size:11px;line-height:1.55;letter-spacing:.08em;';
    readout.innerHTML = 'KNOXIA SIGNAL DECODER v1.0<br>SOURCE: ' + (node.source || 'UNKNOWN') + '<br>FILE: love u 4 life (demo 2024)<br>ACCESS: QUARANTINED';

    const scope = document.createElement('canvas');
    scope.width = 520;
    scope.height = 170;
    scope.style.cssText = 'width:100%;height:170px;display:block;background:#010302;';
    const scopeCtx = scope.getContext('2d');

    const controls = el('div');
    controls.style.cssText = 'display:flex;align-items:center;gap:8px;padding:10px 12px;border-top:1px solid #1b5735;';
    const play = el('button', 'xp-toolbar-btn'); play.textContent = 'PLAY';
    const stop = el('button', 'xp-toolbar-btn'); stop.textContent = 'STOP';
    const status = el('span');
    status.style.cssText = 'margin-left:auto;font-size:10px;color:#61bc84;';
    status.textContent = 'PACKET READY';
    controls.append(play, stop, status);
    wrap.append(readout, scope, controls);

    const player = new Audio(node.url);
    player.preload = 'metadata';
    let scopeRAF = null;
    function drawScope() {
        scopeRAF = requestAnimationFrame(drawScope);
        const w = scope.width, h = scope.height;
        scopeCtx.fillStyle = '#010302';
        scopeCtx.fillRect(0, 0, w, h);
        scopeCtx.strokeStyle = 'rgba(60,180,105,.12)';
        scopeCtx.lineWidth = 1;
        for (let x = 0; x < w; x += 26) { scopeCtx.beginPath(); scopeCtx.moveTo(x, 0); scopeCtx.lineTo(x, h); scopeCtx.stroke(); }
        for (let y = 0; y < h; y += 17) { scopeCtx.beginPath(); scopeCtx.moveTo(0, y); scopeCtx.lineTo(w, y); scopeCtx.stroke(); }
        scopeCtx.strokeStyle = '#6cffaa';
        scopeCtx.shadowColor = '#36ff88';
        scopeCtx.shadowBlur = 7;
        scopeCtx.lineWidth = 1.5;
        scopeCtx.beginPath();
        const phase = player.currentTime * 3.8;
        for (let x = 0; x < w; x += 2) {
            const active = player.paused ? 0.12 : 1;
            const wave = Math.sin(x * 0.08 + phase * 6) * 13 + Math.sin(x * 0.23 - phase * 9) * 6;
            const noise = (Math.random() - 0.5) * 18;
            const y = h / 2 + (wave + noise) * active;
            if (x === 0) scopeCtx.moveTo(x, y); else scopeCtx.lineTo(x, y);
        }
        scopeCtx.stroke();
        scopeCtx.shadowBlur = 0;
        status.textContent = player.ended
            ? 'DECODE COMPLETE'
            : player.paused
                ? 'PACKET READY'
                : 'DECODING ' + fmtTime(player.currentTime) + ' / ' + fmtTime(player.duration);
    }
    drawScope();

    play.addEventListener('click', () => {
        if (player.ended) player.currentTime = 0;
        readout.innerHTML = 'KNOXIA SIGNAL DECODER v1.0<br>SOURCE: ' + (node.source || 'UNKNOWN') + '<br>FILE: love u 4 life (demo 2024)<br>ACCESS: LIBRARY COPY AUTHORIZED';
        unlockRecoveredTrack();
        player.play();
    });
    stop.addEventListener('click', () => {
        player.pause();
        player.currentTime = 0;
        status.textContent = 'PACKET READY';
    });
    const winObj = createWindow({
        id: 'recovered_signal_001', title: 'love u 4 life (demo 2024) - Signal Decoder',
        width: 520, height: 330, iconType: 'wmp', content: wrap,
    });
    winObj.el.querySelector('.xp-btn-close').addEventListener('click', () => {
        player.pause();
        if (scopeRAF) cancelAnimationFrame(scopeRAF);
    }, { once: true });
    return winObj;
}

function openNotepad(path, node) {
    const resolved = node ?? getVFSNode(path);
    const id = 'notepad_' + path.replace(/\W/g, '_');
    const wrap = el('div'); wrap.style.cssText = 'display:flex;flex-direction:column;height:100%;';

    const menubar = el('div', 'xp-menubar');

    const textarea = el('textarea', 'notepad-textarea');
    textarea.value = loadNote(path);
    textarea.spellcheck = false;
    textarea.addEventListener('input', () => saveNote(path, textarea.value));

    let wordWrap = true;
    textarea.style.whiteSpace = 'pre-wrap';

    // Functional menu items
    const menus = {
        'File': [
            { label: 'New',        action: () => { if (confirm('Clear contents?')) { textarea.value = ''; saveNote(path, ''); } } },
            { label: 'Save',       action: () => { saveNote(path, textarea.value); showNowPlayingToast('Notepad', 'File saved.', 'notepad'); } },
            null,
            { label: 'Close',      action: () => closeWindow(id) },
        ],
        'Edit': [
            { label: 'Undo',       action: () => document.execCommand('undo') },
            null,
            { label: 'Cut',        action: () => document.execCommand('cut') },
            { label: 'Copy',       action: () => document.execCommand('copy') },
            { label: 'Paste',      action: () => textarea.focus() && document.execCommand('paste') },
            { label: 'Delete',     action: () => document.execCommand('delete') },
            null,
            { label: 'Select All', action: () => textarea.select() },
            { label: 'Time/Date',  action: () => {
                const now = new Date();
                const ins = now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}) + ' ' + now.toLocaleDateString();
                const s = textarea.selectionStart;
                textarea.value = textarea.value.slice(0,s) + ins + textarea.value.slice(textarea.selectionEnd);
                textarea.selectionStart = textarea.selectionEnd = s + ins.length;
            }},
        ],
        'Format': [
            { label: wordWrap ? '✓ Word Wrap' : 'Word Wrap', action: () => {
                wordWrap = !wordWrap;
                textarea.style.whiteSpace = wordWrap ? 'pre-wrap' : 'pre';
                textarea.style.overflowX  = wordWrap ? 'hidden' : 'auto';
            }},
        ],
        'View': [
            { label: 'Status Bar', action: () => {
                statusbar.style.display = statusbar.style.display === 'none' ? '' : 'none';
            }},
        ],
        'Help': [
            { label: 'About Notepad', action: () => showNowPlayingToast('Notepad', 'KnoxiaOS Notepad v1.0', 'notepad') },
        ],
    };

    Object.entries(menus).forEach(([name, items]) => {
        const item = el('span', 'xp-menubar-item');
        item.textContent = name;
        item.addEventListener('click', (e) => {
            e.stopPropagation();
            removeContextMenu();
            const r = item.getBoundingClientRect();
            const desktop = document.getElementById('desktop');
            const dr = desktop.getBoundingClientRect();
            buildContextMenu(items, r.left - dr.left, r.bottom - dr.top);
        });
        menubar.appendChild(item);
    });

    const statusbar = el('div', 'xp-statusbar');
    const linePanel = el('div', 'xp-statusbar-panel'); linePanel.textContent = 'Ln 1, Col 1';
    textarea.addEventListener('keyup', () => {
        const txt = textarea.value.substring(0, textarea.selectionStart);
        const lines = txt.split('\n');
        linePanel.textContent = `Ln ${lines.length}, Col ${lines[lines.length-1].length+1}`;
    });
    statusbar.appendChild(linePanel);
    wrap.append(menubar, textarea, statusbar);

    return createWindow({
        id, width: 420, height: 340, iconType: 'notepad',
        title: `${resolved?.label ?? path.split('/').pop()} - Notepad`,
        content: wrap,
    });
}

// ── Media Player (WMP style) ──────────────────────────────────────────────────
function openMusicPlayerLegacy() {
    const wrap = el('div'); wrap.style.cssText = 'display:flex;flex-direction:column;height:100%;';

    const menubar = el('div', 'xp-menubar');
    ['File','View','Play','Tools','Help'].forEach(lbl => {
        const item = el('span', 'xp-menubar-item'); item.textContent = lbl;
        menubar.appendChild(item);
    });

    // Tabs
    const tabsBar = el('div', 'wmp-tabs-bar');
    ['Now Playing','Library','Rip','Burn','Sync'].forEach((lbl, i) => {
        const tab = el('div', 'wmp-tab' + (i === 0 ? ' active' : ''));
        tab.textContent = lbl;
        tabsBar.appendChild(tab);
    });

    // Chrome
    const chrome = el('div', 'wmp-chrome');

    // Nav
    const nav = el('div', 'wmp-nav');
    ['Now Playing','Media Library','Radio Tuner','Skin Chooser'].forEach((lbl, i) => {
        const item = el('div', 'wmp-nav-item' + (i === 0 ? ' active' : ''));
        item.innerHTML = lbl.replace(' ', '<br>') + '<span style="float:right;font-size:9px;opacity:0.4;">›</span>';
        nav.appendChild(item);
    });

    // Stage
    const stage = el('div', 'wmp-stage');
    const info  = el('div', 'wmp-info');
    // Album art + track info row
    const infoRow = el('div'); infoRow.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 8px 2px;background:#000;';
    const albumArt = el('img'); albumArt.src = './music/covermain.jpg';
    albumArt.style.cssText = 'width:48px;height:48px;object-fit:cover;border-radius:2px;border:1px solid rgba(255,255,255,0.15);flex-shrink:0;';
    albumArt.onerror = () => albumArt.style.display = 'none';
    const infoText = el('div'); infoText.style.cssText = 'flex:1;overflow:hidden;';
    const artistEl = el('div', 'wmp-artist'); artistEl.textContent = 'Ramsey Knox';
    const trackEl      = el('div', 'wmp-track-name');
    const trackInner   = el('span', 'wmp-track-inner');
    trackInner.textContent = playlist[currentTrack]?.label ?? 'No Track';
    trackEl.appendChild(trackInner);
    infoText.append(artistEl, trackEl);
    infoRow.append(albumArt, infoText);
    info.appendChild(infoRow);

    // Visualizer canvas
    const vizWrap = el('div', 'wmp-viz-wrap');
    const vizCanvas = document.createElement('canvas');
    vizWrap.appendChild(vizCanvas);

    const statusBar = el('div', 'wmp-status-bar');
    const statusTxt  = el('div', 'wmp-status-txt');  statusTxt.textContent  = '■ Stopped';
    const statusTime = el('div', 'wmp-status-time'); statusTime.textContent = '0:00 / 0:00';
    statusBar.append(statusTxt, statusTime);

    stage.append(info, vizWrap, statusBar);

    // Playlist
    const pl = el('div', 'wmp-playlist');
    const plHdr = el('div', 'wmp-pl-header');
    const plTitle = el('div', 'wmp-pl-title'); plTitle.textContent = 'My Playlist';
    plHdr.appendChild(plTitle);
    const plItems = el('div', 'wmp-pl-items');
    function renderMusicLibrary() {
        plItems.innerHTML = '';
        playlist.forEach((track, i) => {
            const item = el('div', 'wmp-pl-item' + (i === currentTrack ? ' active' : ''));
            item.textContent = track.label;
            item.dataset.idx = i;
            item.addEventListener('click', () => { loadTrack(i); playTrack(true); });
            plItems.appendChild(item);
        });
    }
    renderMusicLibrary();
    const refreshMusicLibrary = () => renderMusicLibrary();
    window.addEventListener('knoxia:music-library-updated', refreshMusicLibrary);
    pl.append(plHdr, plItems);

    chrome.append(nav, stage, pl);

    // Transport
    const transport = el('div', 'wmp-transport');
    const skipPrev  = el('div', 'wmp-skip'); skipPrev.textContent = '⏮';
    const playBtn   = el('div', 'wmp-play-btn'); playBtn.textContent = '▶';
    const stopBtn   = el('div', 'wmp-stop-btn'); stopBtn.textContent = '■';
    const skipNext  = el('div', 'wmp-skip'); skipNext.textContent = '⏭';

    // Shuffle + Repeat
    let shuffle = false, repeat = false;
    const shuffleBtn = el('div', 'wmp-skip'); shuffleBtn.textContent = '🔀'; shuffleBtn.title = 'Shuffle';
    shuffleBtn.style.opacity = '0.4';
    shuffleBtn.addEventListener('click', () => {
        shuffle = !shuffle;
        shuffleBtn.style.opacity = shuffle ? '1' : '0.4';
        shuffleBtn.style.boxShadow = shuffle ? '0 0 4px rgba(100,180,255,0.6)' : '';
    });
    const repeatBtn = el('div', 'wmp-skip'); repeatBtn.textContent = '🔁'; repeatBtn.title = 'Repeat';
    repeatBtn.style.opacity = '0.4';
    repeatBtn.addEventListener('click', () => {
        repeat = !repeat;
        repeatBtn.style.opacity = repeat ? '1' : '0.4';
        repeatBtn.style.boxShadow = repeat ? '0 0 4px rgba(100,180,255,0.6)' : '';
        if (audio) audio.loop = repeat;
    });

    const seekEl    = el('div', 'wmp-seek');
    const seekTrack = el('div', 'wmp-seek-track');
    const seekFill  = el('div', 'wmp-seek-fill');
    const seekThumb = el('div', 'wmp-seek-thumb');
    seekTrack.append(seekFill, seekThumb);
    const seekLabels = el('div', 'wmp-seek-labels');
    const seekCur = el('div', 'wmp-seek-lbl'); seekCur.textContent = '0:00';
    const seekDur = el('div', 'wmp-seek-lbl'); seekDur.textContent = '0:00';
    seekLabels.append(seekCur, seekDur);
    seekEl.append(seekTrack, seekLabels);

    const volEl    = el('div', 'wmp-vol');
    const volIco   = el('div', 'wmp-vol-ico'); volIco.textContent = '🔈';
    const volTrack = el('div', 'wmp-vol-track');
    const volFill  = el('div', 'wmp-vol-fill');
    const volThumb = el('div', 'wmp-vol-thumb');
    volTrack.append(volFill, volThumb);
    volEl.append(volIco, volTrack);

    transport.append(skipPrev, playBtn, stopBtn, skipNext, shuffleBtn, repeatBtn, seekEl, volEl);

    wrap.append(menubar, tabsBar, chrome, transport);

    // Events
    skipPrev.addEventListener('click', prevTrack);
    skipNext.addEventListener('click', nextTrack);
    playBtn.addEventListener('click', () => {
        if (audio && !audio.paused) pauseTrack();
        else playTrack();
    });
    stopBtn.addEventListener('click', stopTrack);
    seekTrack.addEventListener('click', (e) => {
        const r = seekTrack.getBoundingClientRect();
        seekTo((e.clientX - r.left) / r.width);
    });
    volTrack.addEventListener('click', (e) => {
        const r = volTrack.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        if (audio) audio.volume = ratio;
        volFill.style.width  = (ratio * 100) + '%';
        volThumb.style.left  = (ratio * 100) + '%';
    });

    // Visualizer
    const vizCtx = vizCanvas.getContext('2d');
    let vizRAF;
    // Need a larger FFT for per-bar resolution
    const VIZ_BARS = 28;
    const barHeights  = new Float32Array(VIZ_BARS).fill(0); // smoothed heights
    const peakHeights = new Float32Array(VIZ_BARS).fill(0); // peak dots
    const peakTimers  = new Float32Array(VIZ_BARS).fill(0); // peak hold timer
    let   vizT = 0;

    // Block characters from bottom to top — 8 levels per cell
    const BLOCKS = [' ', '▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
    const ROWS    = 10; // number of text rows in the display

    function drawViz() {
        vizRAF = requestAnimationFrame(drawViz);
        const W = vizWrap.clientWidth, H = vizWrap.clientHeight;
        if (W === 0 || H === 0) return;
        if (vizCanvas.width !== W)  vizCanvas.width  = W;
        if (vizCanvas.height !== H) vizCanvas.height = H;
        vizT += 0.016;

        const ctx = vizCtx;

        // ── Sample frequencies ──────────────────────────────────────────────
        const rawBars = new Float32Array(VIZ_BARS);
        if (analyser && audio && !audio.paused) {
            // Use a larger buffer for better resolution
            const freqData = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(freqData);
            const len    = freqData.length;
            // Map frequency bins to bars — logarithmic scale for better bass/treble balance
            for (let b = 0; b < VIZ_BARS; b++) {
                const lo = Math.floor(Math.pow(b / VIZ_BARS, 1.8) * len);
                const hi = Math.max(lo + 1, Math.floor(Math.pow((b + 1) / VIZ_BARS, 1.8) * len));
                let sum  = 0;
                for (let i = lo; i < hi; i++) sum += freqData[i];
                rawBars[b] = sum / ((hi - lo) * 255);
            }
        } else {
            // Idle animation — gentle sine waves
            for (let b = 0; b < VIZ_BARS; b++) {
                rawBars[b] = 0.05 + 0.06 * Math.sin(vizT * 1.5 + b * 0.4) + 0.03 * Math.sin(vizT * 2.3 + b * 0.7);
            }
        }

        // Smooth bars (attack fast, decay slow)
        for (let b = 0; b < VIZ_BARS; b++) {
            if (rawBars[b] > barHeights[b]) {
                barHeights[b] = barHeights[b] * 0.4 + rawBars[b] * 0.6; // fast attack
            } else {
                barHeights[b] *= 0.88; // slow decay
            }
            // Peak hold
            if (rawBars[b] >= peakHeights[b]) {
                peakHeights[b] = rawBars[b];
                peakTimers[b]  = 0;
            } else {
                peakTimers[b]++;
                if (peakTimers[b] > 24) peakHeights[b] = Math.max(0, peakHeights[b] - 0.012);
            }
        }

        // ── Draw ────────────────────────────────────────────────────────────
        // Black background
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, W, H);

        const fontSize  = Math.max(8, Math.floor(H / ROWS));
        const font      = `${fontSize}px "Courier New", monospace`;
        ctx.font        = font;
        ctx.textBaseline = 'top';

        const charW = W / VIZ_BARS;
        const totalH = ROWS * fontSize;
        const offsetY = Math.max(0, (H - totalH) / 2);

        for (let b = 0; b < VIZ_BARS; b++) {
            const h       = Math.min(barHeights[b], 1);
            const fullRows = h * ROWS;             // how many full rows filled
            const fullInt  = Math.floor(fullRows);
            const frac     = fullRows - fullInt;   // fractional row (for sub-block char)

            const x = b * charW;

            // Draw each row from bottom up
            for (let row = 0; row < ROWS; row++) {
                const rowFromBottom = ROWS - 1 - row; // 0 = bottom row
                const y = offsetY + row * fontSize;

                let ch = ' ';
                let brightness = 0;

                if (rowFromBottom < fullInt) {
                    // Full block
                    ch = '█';
                    brightness = 1;
                } else if (rowFromBottom === fullInt && frac > 0) {
                    // Partial block using sub-block characters
                    ch = BLOCKS[Math.round(frac * 8)];
                    brightness = frac;
                }

                if (ch === ' ') continue;

                // Color: bright green/cyan at top, darker green at bottom
                // Plus extra brightness boost on bass-heavy bars (first 6)
                const isBass = b < 6;
                const topness = rowFromBottom / ROWS; // 0=bottom, 1=top

                let r, g, bl;
                if (isBass && h > 0.5) {
                    // Bass bars go yellow/white at peak
                    r = Math.round(80  + topness * 175);
                    g = Math.round(200 + topness * 55);
                    bl = Math.round(20  + topness * 20);
                } else {
                    // Standard: dark green → bright cyan
                    r  = Math.round(0   + topness * 80);
                    g  = Math.round(140 + topness * 115);
                    bl = Math.round(40  + topness * 215);
                }

                const alpha = 0.5 + brightness * 0.5;
                ctx.fillStyle = `rgba(${r},${g},${bl},${alpha})`;
                ctx.fillText(ch, x, y);
            }

            // Peak dot — bright white/cyan dot at peak position
            if (peakHeights[b] > 0.02) {
                const peakRow  = ROWS - 1 - Math.floor(peakHeights[b] * ROWS);
                const clampRow = Math.max(0, Math.min(ROWS - 1, peakRow));
                const py = offsetY + clampRow * fontSize;
                ctx.fillStyle = 'rgba(180,255,255,0.9)';
                ctx.fillText('─', x, py);
            }
        }

        // Subtle scanline overlay
        for (let y = 0; y < H; y += 3) {
            ctx.fillStyle = 'rgba(0,0,0,0.12)';
            ctx.fillRect(0, y, W, 1);
        }

        // Bottom label — subtle terminal style
        ctx.font      = `${Math.max(7, fontSize - 2)}px "Courier New", monospace`;
        ctx.fillStyle = 'rgba(0,200,100,0.25)';
        ctx.fillText(`SPECTRUM  ${VIZ_BARS} BANDS`, 4, H - fontSize + 2);
    }
    drawViz();

    // Player tick
    let playerRAF;
    let marqueeOffset = 0, marqueeDir = 1, marqueeTimer = 0;

    function playerTick() {
        playerRAF = requestAnimationFrame(playerTick);
        const playing = audio && !audio.paused;
        const prog    = getProgress();

        const label  = playlist[currentTrack]?.label ?? 'No Track';
        const prefix = playing ? '▶   ' : '';
        const fullTxt = prefix + label + '     —     Ramsey Knox';

        trackInner.textContent = fullTxt;

        // Marquee: scroll trackInner left/right inside trackEl
        const overflow = trackInner.scrollWidth - trackEl.clientWidth;
        if (overflow > 4) {
            marqueeTimer++;
            if (marqueeTimer > 150) { // pause at each end
                marqueeOffset += marqueeDir * 0.3;
                if (marqueeOffset >= overflow) { marqueeDir = -1; marqueeTimer = 0; }
                if (marqueeOffset <= 0)        { marqueeDir =  1; marqueeTimer = 0; }
                trackInner.style.transform = `translateX(-${Math.max(0, marqueeOffset)}px)`;
            }
        } else {
            marqueeOffset = 0;
            marqueeTimer  = 0;
            trackInner.style.transform = 'translateX(0)';
        }
        statusTxt.textContent  = playing ? '▶ Playing' : '■ Stopped';
        statusTime.textContent = `${fmtTime(audio?.currentTime)} / ${fmtTime(audio?.duration)}`;
        seekFill.style.width   = (prog * 100).toFixed(1) + '%';
        seekThumb.style.left   = (prog * 100).toFixed(1) + '%';
        seekCur.textContent    = fmtTime(audio?.currentTime);
        seekDur.textContent    = fmtTime(audio?.duration);
        playBtn.textContent    = playing ? '⏸' : '▶';

        // Update playlist active
        plItems.querySelectorAll('.wmp-pl-item').forEach((item, i) => {
            item.classList.toggle('active', i === currentTrack);
        });
    }
    playerTick();

    const winObj = createWindow({
        id: 'music_player', title: 'Knoxia Media Player',
        width: 460, height: 340, iconType: 'wmp', content: wrap
    });

    winObj.el.querySelector('.xp-btn-close').addEventListener('click', () => {
        cancelAnimationFrame(vizRAF);
        cancelAnimationFrame(playerRAF);
        window.removeEventListener('knoxia:music-library-updated', refreshMusicLibrary);
    }, { once: true });

    return winObj;
}

// ── MSN Chat ──────────────────────────────────────────────────────────────────
function openMusicPlayer() {
    const existing = windows.find(windowState => windowState.id === 'music_player');
    if (existing) {
        if (existing.minimized) restoreWindow('music_player');
        else focusWindow('music_player');
        return existing;
    }

    let selectedTrackIndex = currentTrack;
    let activeView = readSetting('player_view', 'now');
    if (!['now', 'library', 'playlists', 'visualizer'].includes(activeView)) activeView = 'now';
    let libraryFilter = 'all';
    let playlistView = 'all';
    let visualizerMode = readSetting('player_visualizer', 'spectrum');
    if (!['spectrum', 'scope'].includes(visualizerMode)) visualizerMode = 'spectrum';

    const shell = el('div', 'wmp9-shell');
    const menubar = el('div', 'xp-menubar wmp9-menubar');
    ['File', 'View', 'Play', 'Tools', 'Help'].forEach(label => {
        const item = el('span', 'xp-menubar-item'); item.textContent = label; menubar.appendChild(item);
    });

    const top = el('div', 'wmp9-top');
    const brand = el('div', 'wmp9-brand');
    const brandIcon = makeXPIcon('wmp', 27);
    const brandCopy = el('div');
    const brandName = el('div', 'wmp9-brand-name'); brandName.textContent = 'KNOXIA MEDIA PLAYER';
    const brandVersion = el('div', 'wmp9-brand-version'); brandVersion.textContent = 'PERSONAL ARCHIVE // SERIES 9';
    brandCopy.append(brandName, brandVersion); brand.append(brandIcon, brandCopy);
    const tabs = el('div', 'wmp9-tabs');
    const tabDefs = [['now','Now Playing'],['library','Library'],['playlists','Playlists'],['visualizer','Visualizer']];
    const tabButtons = new Map();
    tabDefs.forEach(([id, label]) => {
        const button = el('button', 'wmp9-tab'); button.dataset.view = id; button.textContent = label;
        tabs.appendChild(button); tabButtons.set(id, button);
    });
    top.append(brand, tabs);

    const main = el('div', 'wmp9-main');
    const sidebar = el('aside', 'wmp9-sidebar');
    const sidebarTitle = el('div', 'wmp9-sidebar-title'); sidebarTitle.textContent = 'TASKS';
    sidebar.appendChild(sidebarTitle);
    const sidebarButtons = new Map();
    tabDefs.forEach(([id, label]) => {
        const button = el('button', 'wmp9-side-button');
        const marker = el('span', 'wmp9-side-marker'); marker.textContent = id === 'now' ? '▶' : id === 'library' ? '▦' : id === 'playlists' ? '≡' : '▥';
        button.append(marker, document.createTextNode(label)); button.dataset.view = id;
        sidebar.appendChild(button); sidebarButtons.set(id, button);
    });
    const libraryTitle = el('div', 'wmp9-sidebar-title wmp9-library-title'); libraryTitle.textContent = 'MY LIBRARY';
    sidebar.appendChild(libraryTitle);
    const categoryButtons = new Map();
    [['all','All Music'],['demos','Demos'],['recovered','Recovered Recordings']].forEach(([id, label]) => {
        const button = el('button', 'wmp9-category-button'); button.dataset.filter = id;
        const text = el('span'); text.textContent = label;
        const count = el('b'); count.textContent = '0';
        button.append(text, count); sidebar.appendChild(button); categoryButtons.set(id, button);
    });
    const archiveState = el('div', 'wmp9-archive-state');
    archiveState.innerHTML = '<span>LIBRARY STATUS</span><b>LOCAL</b><small>Files indexed from My Music</small>';
    sidebar.appendChild(archiveState);

    const content = el('div', 'wmp9-content');
    const panes = new Map();
    const makePane = (id, className = '') => {
        const pane = el('section', `wmp9-pane ${className}`.trim()); pane.dataset.pane = id; panes.set(id, pane); content.appendChild(pane); return pane;
    };

    const nowPane = makePane('now', 'wmp9-now-pane');
    const nowLayout = el('div', 'wmp9-now-layout');
    const artworkFrame = el('div', 'wmp9-artwork-frame');
    const artwork = el('img', 'wmp9-artwork'); artwork.src = './music/covermain.jpg'; artwork.alt = '';
    const artworkShine = el('div', 'wmp9-artwork-shine');
    const recoveredStamp = el('div', 'wmp9-recovered-stamp'); recoveredStamp.textContent = 'RECOVERED SIGNAL';
    artworkFrame.append(artwork, artworkShine, recoveredStamp);
    const nowCopy = el('div', 'wmp9-now-copy');
    const nowEyebrow = el('div', 'wmp9-now-eyebrow'); nowEyebrow.textContent = 'NOW PLAYING';
    const nowTitle = el('div', 'wmp9-now-title');
    const nowArtist = el('div', 'wmp9-now-artist'); nowArtist.textContent = 'Ramsey Knox';
    const nowMeta = el('div', 'wmp9-now-meta');
    const nowDescription = el('div', 'wmp9-now-description'); nowDescription.textContent = 'Stored locally in the KnoxiaOS personal archive.';
    nowCopy.append(nowEyebrow, nowTitle, nowArtist, nowMeta, nowDescription);
    nowLayout.append(artworkFrame, nowCopy);
    const nowVizHost = el('div', 'wmp9-now-viz-host');
    nowPane.append(nowLayout, nowVizHost);

    const libraryPane = makePane('library', 'wmp9-library-pane');
    const libraryToolbar = el('div', 'wmp9-library-toolbar');
    const libraryHeadingWrap = el('div');
    const libraryHeading = el('div', 'wmp9-pane-heading'); libraryHeading.textContent = 'Music Library';
    const librarySummary = el('div', 'wmp9-pane-summary');
    libraryHeadingWrap.append(libraryHeading, librarySummary);
    const searchInput = el('input', 'wmp9-search'); searchInput.placeholder = 'Search library'; searchInput.setAttribute('aria-label', 'Search music library');
    libraryToolbar.append(libraryHeadingWrap, searchInput);
    const libraryTable = el('div', 'wmp9-library-table');
    const libraryHeader = el('div', 'wmp9-library-header');
    ['#','Title','Artist','Collection','Year'].forEach(label => { const cell = el('span'); cell.textContent = label; libraryHeader.appendChild(cell); });
    const libraryRows = el('div', 'wmp9-library-rows');
    libraryTable.append(libraryHeader, libraryRows); libraryPane.append(libraryToolbar, libraryTable);

    const playlistsPane = makePane('playlists', 'wmp9-playlists-pane');
    const playlistSidebar = el('div', 'wmp9-playlist-selector');
    const playlistSidebarTitle = el('div', 'wmp9-pane-heading'); playlistSidebarTitle.textContent = 'Playlists'; playlistSidebar.appendChild(playlistSidebarTitle);
    const playlistButtons = new Map();
    [['all','All Music'],['after-hours','after hours'],['recovered','recovered favorites']].forEach(([id, label]) => {
        const button = el('button', 'wmp9-playlist-button'); button.dataset.playlist = id;
        const icon = el('span'); icon.textContent = '♫';
        const copy = el('span'); copy.textContent = label;
        button.append(icon, copy); playlistSidebar.appendChild(button); playlistButtons.set(id, button);
    });
    const playlistContent = el('div', 'wmp9-playlist-content');
    const playlistHeading = el('div', 'wmp9-pane-heading');
    const playlistSummary = el('div', 'wmp9-pane-summary');
    const playlistRows = el('div', 'wmp9-playlist-rows');
    playlistContent.append(playlistHeading, playlistSummary, playlistRows);
    playlistsPane.append(playlistSidebar, playlistContent);

    const visualizerPane = makePane('visualizer', 'wmp9-visualizer-pane');
    const visualizerHeader = el('div', 'wmp9-visualizer-header');
    const visualizerHeading = el('div', 'wmp9-pane-heading'); visualizerHeading.textContent = 'Visualization';
    const visualizerModeButton = el('button', 'wmp9-mode-button');
    visualizerHeader.append(visualizerHeading, visualizerModeButton);
    const fullVizHost = el('div', 'wmp9-full-viz-host');
    const vizReadout = el('div', 'wmp9-viz-readout'); vizReadout.textContent = 'KNOXIA SPECTRUM ANALYZER // 32 BAND';
    visualizerPane.append(visualizerHeader, fullVizHost, vizReadout);

    const vizCanvas = document.createElement('canvas'); vizCanvas.className = 'wmp9-viz-canvas';
    nowVizHost.appendChild(vizCanvas);
    main.append(sidebar, content);

    const transport = el('div', 'wmp9-transport');
    const transportLeft = el('div', 'wmp9-transport-left');
    const prevButton = el('button', 'wmp9-round-button wmp9-small-button'); prevButton.textContent = '◀|'; prevButton.title = 'Previous';
    const playButton = el('button', 'wmp9-round-button wmp9-play-button'); playButton.textContent = '▶'; playButton.title = 'Play';
    const stopButton = el('button', 'wmp9-round-button wmp9-small-button'); stopButton.textContent = '■'; stopButton.title = 'Stop';
    const nextButton = el('button', 'wmp9-round-button wmp9-small-button'); nextButton.textContent = '|▶'; nextButton.title = 'Next';
    transportLeft.append(prevButton, playButton, stopButton, nextButton);
    const transportCenter = el('div', 'wmp9-transport-center');
    const transportStatus = el('div', 'wmp9-transport-status');
    const statusLabel = el('span'); statusLabel.textContent = 'Stopped';
    const statusTime = el('span'); statusTime.textContent = '0:00 / 0:00';
    transportStatus.append(statusLabel, statusTime);
    const seekInput = document.createElement('input'); seekInput.type = 'range'; seekInput.min = '0'; seekInput.max = '1000'; seekInput.value = '0'; seekInput.className = 'wmp9-range wmp9-seek-range'; seekInput.setAttribute('aria-label', 'Seek');
    transportCenter.append(transportStatus, seekInput);
    const transportRight = el('div', 'wmp9-transport-right');
    const shuffleButton = el('button', 'wmp9-mode-toggle'); shuffleButton.textContent = '⇄'; shuffleButton.title = 'Shuffle';
    const repeatButton = el('button', 'wmp9-mode-toggle'); repeatButton.textContent = '↻'; repeatButton.title = 'Repeat';
    const volumeIcon = el('span', 'wmp9-volume-icon'); volumeIcon.textContent = '♪';
    const volumeInput = document.createElement('input'); volumeInput.type = 'range'; volumeInput.min = '0'; volumeInput.max = '100'; volumeInput.value = String(Math.round(playerVolume * 100)); volumeInput.className = 'wmp9-range wmp9-volume-range'; volumeInput.setAttribute('aria-label', 'Volume');
    transportRight.append(shuffleButton, repeatButton, volumeIcon, volumeInput);
    transport.append(transportLeft, transportCenter, transportRight);
    shell.append(menubar, top, main, transport);

    function isRecoveredTrack(track) { return track?.url === RECOVERED_TRACK.url || /recovered/i.test(track?.collection || ''); }
    function trackCollection(track) { return isRecoveredTrack(track) ? 'Recovered Recordings' : (track?.collection || 'Demos'); }
    function trackYear(track) { return track?.year || track?.label?.match(/20\d{2}/)?.[0] || (isRecoveredTrack(track) ? '2024' : '2025'); }
    function filteredTracks(filter = libraryFilter) {
        return playlist.map((track, index) => ({ track, index })).filter(({ track }) => {
            if (filter === 'demos') return !isRecoveredTrack(track);
            if (filter === 'recovered') return isRecoveredTrack(track);
            return true;
        });
    }
    function playlistTracks(id = playlistView) {
        if (id === 'after-hours') return filteredTracks('demos');
        if (id === 'recovered') return filteredTracks('recovered');
        return filteredTracks('all');
    }
    function selectTrack(index, play = false) {
        selectedTrackIndex = index;
        renderLibrary(); renderPlaylist();
        if (play) { loadTrack(index); selectedTrackIndex = currentTrack; playTrack(true); }
    }
    function makeTrackRow(entry, className, number) {
        const { track, index } = entry;
        const row = el('div', className); row.tabIndex = 0; row.dataset.trackIndex = String(index);
        const num = el('span'); num.textContent = String(number).padStart(2, '0');
        const title = el('span', 'wmp9-row-title'); title.textContent = track.label;
        if (isRecoveredTrack(track)) { const badge = el('b', 'wmp9-track-badge'); badge.textContent = 'RECOVERED'; title.appendChild(badge); }
        const artist = el('span'); artist.textContent = 'Ramsey Knox';
        const collection = el('span'); collection.textContent = trackCollection(track);
        const year = el('span'); year.textContent = trackYear(track);
        row.append(num, title, artist, collection, year);
        row.classList.toggle('selected', index === selectedTrackIndex);
        row.classList.toggle('playing', index === currentTrack && audio && !audio.paused);
        row.addEventListener('click', () => selectTrack(index));
        row.addEventListener('dblclick', () => selectTrack(index, true));
        row.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); selectTrack(index, true); } });
        return row;
    }
    function renderCounts() {
        categoryButtons.get('all').querySelector('b').textContent = playlist.length;
        categoryButtons.get('demos').querySelector('b').textContent = filteredTracks('demos').length;
        categoryButtons.get('recovered').querySelector('b').textContent = filteredTracks('recovered').length;
    }
    function renderLibrary() {
        const query = searchInput.value.trim().toLowerCase();
        const entries = filteredTracks().filter(({ track }) => !query || `${track.label} Ramsey Knox ${trackCollection(track)}`.toLowerCase().includes(query));
        libraryRows.innerHTML = '';
        entries.forEach((entry, index) => libraryRows.appendChild(makeTrackRow(entry, 'wmp9-library-row', index + 1)));
        librarySummary.textContent = `${entries.length} song${entries.length === 1 ? '' : 's'} · ${libraryFilter === 'all' ? 'My Music' : categoryButtons.get(libraryFilter).querySelector('span').textContent}`;
        if (!entries.length) { const empty = el('div', 'wmp9-empty'); empty.textContent = libraryFilter === 'recovered' ? 'No recovered recordings have been added yet.' : 'No songs match this view.'; libraryRows.appendChild(empty); }
        renderCounts();
    }
    function renderPlaylist() {
        const labels = { all:'All Music', 'after-hours':'after hours', recovered:'recovered favorites' };
        const entries = playlistTracks();
        playlistHeading.textContent = labels[playlistView];
        playlistSummary.textContent = `${entries.length} item${entries.length === 1 ? '' : 's'} · KnoxiaOS playlist`;
        playlistRows.innerHTML = '';
        entries.forEach((entry, index) => playlistRows.appendChild(makeTrackRow(entry, 'wmp9-playlist-row', index + 1)));
        if (!entries.length) { const empty = el('div', 'wmp9-empty'); empty.textContent = 'This playlist updates when a lost recording is recovered.'; playlistRows.appendChild(empty); }
        playlistButtons.forEach((button, id) => button.classList.toggle('active', id === playlistView));
    }
    function setView(id) {
        activeView = id; writeSetting('player_view', id);
        panes.forEach((pane, paneId) => pane.classList.toggle('active', paneId === id));
        tabButtons.forEach((button, buttonId) => button.classList.toggle('active', buttonId === id));
        sidebarButtons.forEach((button, buttonId) => button.classList.toggle('active', buttonId === id));
        if (id === 'visualizer') fullVizHost.appendChild(vizCanvas); else nowVizHost.appendChild(vizCanvas);
    }
    function updateModeButtons() {
        shuffleButton.classList.toggle('active', shuffle); repeatButton.classList.toggle('active', repeat);
        visualizerModeButton.textContent = visualizerMode === 'spectrum' ? 'Switch to Oscilloscope' : 'Switch to Spectrum';
    }

    tabButtons.forEach((button, id) => button.addEventListener('click', () => setView(id)));
    sidebarButtons.forEach((button, id) => button.addEventListener('click', () => setView(id)));
    categoryButtons.forEach((button, id) => button.addEventListener('click', () => {
        libraryFilter = id; categoryButtons.forEach((item, key) => item.classList.toggle('active', key === id)); setView('library'); renderLibrary();
    }));
    playlistButtons.forEach((button, id) => button.addEventListener('click', () => { playlistView = id; renderPlaylist(); }));
    searchInput.addEventListener('input', renderLibrary);
    visualizerModeButton.addEventListener('click', () => {
        visualizerMode = visualizerMode === 'spectrum' ? 'scope' : 'spectrum'; writeSetting('player_visualizer', visualizerMode); updateModeButtons();
    });
    prevButton.addEventListener('click', () => { prevTrack(); selectedTrackIndex = currentTrack; });
    nextButton.addEventListener('click', () => { nextTrack(); selectedTrackIndex = currentTrack; });
    playButton.addEventListener('click', () => {
        if (audio && !audio.paused && selectedTrackIndex === currentTrack) pauseTrack();
        else { if (selectedTrackIndex !== currentTrack) loadTrack(selectedTrackIndex); playTrack(); }
    });
    stopButton.addEventListener('click', stopTrack);
    shuffleButton.addEventListener('click', () => { shuffle = !shuffle; writeSetting('player_shuffle', shuffle ? '1' : '0'); updateModeButtons(); });
    repeatButton.addEventListener('click', () => { repeat = !repeat; if (audio) audio.loop = repeat; writeSetting('player_repeat', repeat ? '1' : '0'); updateModeButtons(); });
    seekInput.addEventListener('input', () => seekTo(Number(seekInput.value) / 1000));
    volumeInput.addEventListener('input', () => {
        playerVolume = Number(volumeInput.value) / 100; if (audio) audio.volume = playerVolume; writeSetting('player_volume', playerVolume.toFixed(2));
    });
    shell.addEventListener('keydown', event => {
        if (event.code === 'Space' && !event.target.closest('input,button')) { event.preventDefault(); playButton.click(); }
    });

    const vizContext = vizCanvas.getContext('2d');
    let vizRAF = 0; let vizPhase = 0;
    const smoothBars = new Float32Array(32);
    function drawVisualizer() {
        vizRAF = requestAnimationFrame(drawVisualizer);
        const host = vizCanvas.parentElement; const width = host?.clientWidth || 0; const height = host?.clientHeight || 0;
        if (!width || !height) return;
        if (vizCanvas.width !== width || vizCanvas.height !== height) { vizCanvas.width = width; vizCanvas.height = height; }
        const ctx = vizContext; const gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, '#06162f'); gradient.addColorStop(.6, '#020812'); gradient.addColorStop(1, '#000');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = 'rgba(67,126,200,.08)'; ctx.lineWidth = 1;
        for (let x = 0; x < width; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
        for (let y = 0; y < height; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
        vizPhase += .02;
        if (visualizerMode === 'scope') {
            const data = new Uint8Array(analyser?.fftSize || 256);
            if (analyser && audio && !audio.paused) analyser.getByteTimeDomainData(data);
            else for (let i = 0; i < data.length; i++) data[i] = 128 + Math.sin(vizPhase * 2 + i * .12) * 8 + Math.sin(vizPhase + i * .037) * 4;
            ctx.beginPath(); data.forEach((value, index) => { const x = index / (data.length - 1) * width; const y = value / 255 * height; index ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
            ctx.strokeStyle = '#72d4ff'; ctx.shadowColor = '#158de0'; ctx.shadowBlur = 8; ctx.lineWidth = 1.5; ctx.stroke(); ctx.shadowBlur = 0;
        } else {
            const data = new Uint8Array(analyser?.frequencyBinCount || 128);
            if (analyser && audio && !audio.paused) analyser.getByteFrequencyData(data);
            const gap = 3; const barWidth = Math.max(3, (width - gap * 31) / 32);
            for (let index = 0; index < 32; index++) {
                const sourceIndex = Math.floor(Math.pow(index / 31, 1.65) * (data.length - 1));
                const target = audio && !audio.paused ? data[sourceIndex] / 255 : .08 + Math.max(0, Math.sin(vizPhase * 1.4 + index * .39)) * .07;
                smoothBars[index] += (target - smoothBars[index]) * (target > smoothBars[index] ? .45 : .09);
                const barHeight = Math.max(2, smoothBars[index] * (height - 16)); const x = index * (barWidth + gap); const y = height - barHeight;
                const barGradient = ctx.createLinearGradient(0, y, 0, height);
                barGradient.addColorStop(0, '#d9f7ff'); barGradient.addColorStop(.18, '#65d7ff'); barGradient.addColorStop(.58, '#2479d0'); barGradient.addColorStop(1, '#12345f');
                ctx.fillStyle = barGradient; ctx.fillRect(x, y, barWidth, barHeight); ctx.fillStyle = 'rgba(166,231,255,.85)'; ctx.fillRect(x, Math.max(1, y - 3), barWidth, 1);
            }
        }
        ctx.fillStyle = 'rgba(255,255,255,.025)'; for (let y = 1; y < height; y += 3) ctx.fillRect(0, y, width, 1);
    }

    let playerRAF = 0;
    function playerTick() {
        playerRAF = requestAnimationFrame(playerTick);
        const track = playlist[currentTrack]; const playing = !!audio && !audio.paused; const paused = !!audio && audio.paused && audio.currentTime > 0; const progress = getProgress();
        if (playing) selectedTrackIndex = currentTrack;
        nowTitle.textContent = track?.label || 'No track selected';
        nowMeta.textContent = track ? `${trackCollection(track)} · ${trackYear(track)} · MP3 Audio` : 'Library empty';
        nowDescription.textContent = isRecoveredTrack(track) ? 'Decoded outside KnoxiaOS and restored to the local music library.' : 'Stored locally in the KnoxiaOS personal archive.';
        artworkFrame.classList.toggle('recovered', isRecoveredTrack(track));
        statusLabel.textContent = playing ? `Playing · ${track?.label || ''}` : paused ? `Paused · ${track?.label || ''}` : 'Stopped';
        statusTime.textContent = `${fmtTime(audio?.currentTime)} / ${fmtTime(audio?.duration)}`;
        if (document.activeElement !== seekInput) seekInput.value = String(Math.round(progress * 1000));
        playButton.textContent = playing ? 'Ⅱ' : '▶'; playButton.title = playing ? 'Pause' : 'Play';
        shell.querySelectorAll('[data-track-index]').forEach(row => {
            const index = Number(row.dataset.trackIndex); row.classList.toggle('selected', index === selectedTrackIndex); row.classList.toggle('playing', index === currentTrack && playing);
        });
    }

    const refreshLibrary = () => {
        if (selectedTrackIndex >= playlist.length) selectedTrackIndex = Math.max(0, playlist.length - 1);
        renderLibrary(); renderPlaylist();
    };
    window.addEventListener('knoxia:music-library-updated', refreshLibrary);
    renderLibrary(); renderPlaylist(); categoryButtons.get('all').classList.add('active'); updateModeButtons(); setView(activeView); drawVisualizer(); playerTick();

    const winObj = createWindow({ id:'music_player', title:'Knoxia Media Player', width:760, height:520, iconType:'wmp', content:shell, resizable:true });
    winObj.el.querySelector('.xp-btn-close').addEventListener('click', () => {
        cancelAnimationFrame(vizRAF); cancelAnimationFrame(playerRAF); window.removeEventListener('knoxia:music-library-updated', refreshLibrary);
    }, { once:true });
    return winObj;
}

function openMSNChat() {
    const existing = windows.find(windowState => windowState.id === 'msn_chat');
    if (existing) {
        if (existing.minimized) restoreWindow('msn_chat');
        else focusWindow('msn_chat');
        return existing;
    }

    const service = window.KnoxiaMessenger;
    let state = null;
    let activeRoom = null;
    let activePeer = null;
    let typingTimer = null;
    let typingClearTimer = null;
    let conversationLoadToken = 0;
    let currentMessageIds = new Set();
    const unsubscribers = [];

    const shell = el('div', 'msn2-shell');
    const menubar = el('div', 'xp-menubar msn2-menubar');
    ['File','Contacts','Actions','Tools','Help'].forEach(label => {
        const item = el('span', 'xp-menubar-item'); item.textContent = label; menubar.appendChild(item);
    });

    const contactsScreen = el('section', 'msn2-screen msn2-contacts-screen active');
    const contactHeader = el('header', 'msn2-contact-header');
    const brand = el('div', 'msn2-brand');
    const butterfly = el('div', 'msn2-butterfly');
    ['orange','green','blue','yellow'].forEach(color => butterfly.appendChild(el('i', color)));
    const brandCopy = el('div');
    const brandName = el('div', 'msn2-brand-name'); brandName.textContent = 'MSN Messenger';
    const brandTag = el('div', 'msn2-brand-tag'); brandTag.textContent = 'KNOXIAOS COMMUNICATION SERVICE';
    brandCopy.append(brandName, brandTag); brand.append(butterfly, brandCopy);
    const connection = el('div', 'msn2-connection pending'); connection.textContent = 'Connecting…';
    contactHeader.append(brand, connection);

    const identity = el('div', 'msn2-identity');
    const myAvatar = el('div', 'msn2-avatar msn2-avatar-large'); myAvatar.textContent = '?';
    const identityFields = el('div', 'msn2-identity-fields');
    const myName = el('input', 'msn2-name-input'); myName.maxLength = 28; myName.setAttribute('aria-label', 'Display name');
    const identityLine = el('div', 'msn2-identity-line');
    const myStatus = el('select', 'msn2-status-select');
    [['online','Online'],['busy','Busy'],['away','Away'],['appear_offline','Appear Offline']].forEach(([value,label]) => {
        const option = document.createElement('option'); option.value = value; option.textContent = label; myStatus.appendChild(option);
    });
    const myMessage = el('input', 'msn2-message-input'); myMessage.maxLength = 80; myMessage.placeholder = 'Type a personal message';
    identityLine.append(myStatus, myMessage); identityFields.append(myName, identityLine); identity.append(myAvatar, identityFields);

    const contactToolbar = el('div', 'msn2-contact-toolbar');
    const addContact = el('button', 'msn2-tool-button'); addContact.textContent = '＋ Add a Contact'; addContact.disabled = true;
    const refreshButton = el('button', 'msn2-tool-button'); refreshButton.textContent = '↻ Refresh';
    contactToolbar.append(addContact, refreshButton);
    const contactList = el('div', 'msn2-contact-list');
    const contactFooter = el('footer', 'msn2-contact-footer');
    contactFooter.innerHTML = '<span>🔔</span><span>Messages from people inside KnoxiaOS appear here.</span>';
    contactsScreen.append(contactHeader, identity, contactToolbar, contactList, contactFooter);

    const conversationScreen = el('section', 'msn2-screen msn2-conversation-screen');
    const convoToolbar = el('div', 'msn-icon-toolbar msn2-convo-toolbar');
    const backButton = el('button', 'msn2-back-button'); backButton.textContent = '‹ Contacts';
    convoToolbar.appendChild(backButton);
    [['👥','Invite'],['📳','Nudge'],['😊','Emoticons'],['🎮','Games']].forEach(([icon,label]) => {
        const button = el('button', 'msn-toolbar-btn');
        const iconEl = el('div', 'msn-toolbar-btn-ico'); iconEl.textContent = icon;
        const labelEl = el('div', 'msn-toolbar-btn-lbl'); labelEl.textContent = label;
        button.append(iconEl, labelEl); button.dataset.action = label.toLowerCase(); convoToolbar.appendChild(button);
    });
    const convoBrand = el('div', 'msn-logo-area');
    const convoWordmark = el('div', 'msn-wordmark'); convoWordmark.innerHTML = 'msn<span class="msn-wordmark-dot">✦</span>';
    const convoNet = el('div', 'msn-net'); convoNet.textContent = 'Messenger'; convoBrand.append(convoWordmark, convoNet); convoToolbar.appendChild(convoBrand);

    const convoBody = el('div', 'msn-main-body');
    const leftCol = el('div', 'msn-left-col');
    const toBar = el('div', 'msn-to-bar');
    const toLabel = el('span', 'msn-to-label'); toLabel.textContent = 'To:';
    const toValue = el('span', 'msn-to-val'); toBar.append(toLabel, toValue);
    const messages = el('div', 'msn-chat-msgs msn2-chat-msgs');
    const typing = el('div', 'msn-typing');
    const fontToolbar = el('div', 'msn-font-toolbar');
    const fontButton = el('button', 'msn-ft msn2-font-button'); fontButton.textContent = 'A'; fontButton.title = 'Formatting';
    const smileButton = el('button', 'msn-ft msn2-smile-button'); smileButton.textContent = '😊'; smileButton.title = 'Insert emoticon';
    const nudgeLink = el('button', 'msn-ft-voice msn2-nudge-link'); nudgeLink.textContent = '📳 Send a Nudge';
    fontToolbar.append(fontButton, el('div','msn-ft-sep'), smileButton, nudgeLink);
    const inputRow = el('div', 'msn-input-row');
    const inputBox = el('textarea', 'msn-input-box'); inputBox.maxLength = 500; inputBox.placeholder = 'Type a message…';
    const inputBtns = el('div', 'msn-input-btns');
    const sendBtn = el('button', 'msn-send-btn'); sendBtn.textContent = 'Send';
    const findBtn = el('button', 'msn-search-btn'); findBtn.textContent = 'Find';
    inputBtns.append(sendBtn, findBtn); inputRow.append(inputBox, inputBtns);
    const charCount = el('div', 'msn2-char-count'); charCount.textContent = '0 / 500';
    leftCol.append(toBar, messages, typing, fontToolbar, inputRow, charCount);
    const rightCol = el('aside', 'msn-right-col msn2-right-col');
    const peerCard = el('div', 'msn2-peer-card');
    const peerAvatar = el('div', 'msn2-avatar msn2-peer-avatar');
    const peerName = el('div', 'msn2-peer-name');
    const peerMessage = el('div', 'msn2-peer-message');
    const peerPresence = el('div', 'msn2-peer-presence');
    peerCard.append(peerAvatar, peerName, peerMessage, peerPresence); rightCol.appendChild(peerCard);
    convoBody.append(leftCol, rightCol);
    const convoStatus = el('div', 'msn-statusbar');
    const convoStatusText = el('span', 'msn2-status-text'); convoStatusText.textContent = 'Messages are stored in the KnoxiaOS archive.'; convoStatus.appendChild(convoStatusText);
    conversationScreen.append(convoToolbar, convoBody, convoStatus);

    const loading = el('div', 'msn2-loading');
    const loadingLogo = el('div', 'msn2-loading-logo'); loadingLogo.textContent = 'MSN';
    const loadingText = el('div', 'msn2-loading-text'); loadingText.textContent = 'Signing in to Messenger…';
    loading.append(loadingLogo, loadingText);
    shell.append(menubar, contactsScreen, conversationScreen, loading);

    const winObj = createWindow({ id:'msn_chat', title:'MSN Messenger', width:660, height:510, iconType:'msn', content:shell, resizable:true });
    const windowTitle = winObj.el.querySelector('.xp-titlebar-title');

    function initials(name) {
        return String(name || '?').split(/\s+|_/).filter(Boolean).slice(0,2).map(part => part[0]).join('').toUpperCase() || '?';
    }

    function profileFor(id) { return state?.profiles.find(item => item.id === id); }

    function roomPeer(room) {
        if (!room || room.kind !== 'direct') return null;
        const member = state.members.find(item => item.room_id === room.id && item.user_id !== state.userId);
        return member ? profileFor(member.user_id) : null;
    }

    function makeGroup(title, count) {
        const group = el('div', 'msn2-group');
        const header = el('button', 'msn2-group-header'); header.innerHTML = `<span>▼</span><b>${title}</b><small>(${count})</small>`;
        const rows = el('div', 'msn2-group-rows'); group.append(header, rows);
        header.addEventListener('click', () => { group.classList.toggle('collapsed'); header.firstElementChild.textContent = group.classList.contains('collapsed') ? '▶' : '▼'; });
        return { group, rows };
    }

    function makeContactRow({ title, message, online, avatar, action, badge }) {
        const row = el('button', `msn2-contact-row ${online ? 'online' : 'offline'}`);
        const icon = el('span', 'msn2-contact-avatar'); icon.textContent = avatar || initials(title);
        const copy = el('span', 'msn2-contact-copy');
        const name = el('span', 'msn2-contact-name'); name.textContent = title;
        const note = el('span', 'msn2-contact-message'); note.textContent = message || '';
        copy.append(name, note); row.append(icon, copy);
        if (badge) { const badgeEl = el('span', 'msn2-contact-badge'); badgeEl.textContent = badge; row.appendChild(badgeEl); }
        row.addEventListener('click', action); return row;
    }

    function renderDirectory() {
        if (!state?.profile) return;
        myName.value = state.profile.display_name;
        myStatus.value = state.profile.status;
        myMessage.value = state.profile.personal_message || '';
        myAvatar.textContent = initials(state.profile.display_name);
        contactList.innerHTML = '';

        const knoxia = makeGroup('Knoxia', 1);
        knoxia.rows.appendChild(makeContactRow({
            title:'Knoxia Lobby', message:'Public conversation · everyone is welcome', online:true, avatar:'K', badge:'PUBLIC',
            action:() => openConversation(state.lobbyId),
        }));
        contactList.appendChild(knoxia.group);

        const directRooms = state.rooms.filter(room => room.kind === 'direct').map(room => ({ room, peer:roomPeer(room) })).filter(item => item.peer);
        if (directRooms.length) {
            const recent = makeGroup('Recent Conversations', directRooms.length);
            directRooms.forEach(({room,peer}) => recent.rows.appendChild(makeContactRow({
                title:peer.display_name, message:peer.personal_message || (peer.online ? 'Online' : 'Offline'), online:peer.online,
                action:() => openConversation(room.id, peer),
            })));
            contactList.appendChild(recent.group);
        }

        const online = state.profiles.filter(item => item.id !== state.userId && item.online && !directRooms.some(entry => entry.peer.id === item.id));
        const onlineGroup = makeGroup('Online Visitors', online.length);
        if (online.length) online.forEach(person => onlineGroup.rows.appendChild(makeContactRow({
            title:person.display_name, message:person.personal_message || 'Online', online:true,
            action:async() => {
                try { const roomId = await service.createDirectRoom(person.id); state = service.snapshot(); openConversation(roomId, person); }
                catch (error) { showMessengerError(error); }
            },
        })));
        else {
            const empty = el('div', 'msn2-empty-group'); empty.textContent = 'No other visitors are online right now.'; onlineGroup.rows.appendChild(empty);
        }
        contactList.appendChild(onlineGroup.group);
    }

    function showContacts() {
        conversationLoadToken += 1;
        activeRoom = null; activePeer = null;
        contactsScreen.classList.add('active'); conversationScreen.classList.remove('active');
        windowTitle.textContent = 'MSN Messenger';
    }

    function addSystemMessage(text) {
        const row = el('div', 'msn-msg-row msn2-system-row');
        const content = el('div', 'msn2-system-message'); content.textContent = text; row.appendChild(content); messages.appendChild(row);
    }

    function addMessage(message) {
        if (!message || currentMessageIds.has(message.id) || message.deleted_at) return;
        currentMessageIds.add(message.id);
        const author = profileFor(message.author_id);
        const own = message.author_id === state.userId;
        const row = el('div', `msn-msg-row ${own ? 'own' : ''}`);
        const who = el('div', `msn-msg-who ${own ? 'me' : 'them'}`); who.textContent = `${author?.display_name || 'Unknown Visitor'} says:`;
        const text = el('div', 'msn-msg-txt'); text.textContent = message.content;
        const timestamp = el('div', 'msn-msg-ts'); timestamp.textContent = new Date(message.created_at).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
        row.append(who, text, timestamp); messages.appendChild(row); messages.scrollTop = messages.scrollHeight;
    }

    function renderConversationIdentity() {
        if (!activeRoom) return;
        if (activeRoom.kind === 'direct') activePeer = roomPeer(activeRoom) || activePeer;
        const title = activeRoom.kind === 'public' ? activeRoom.title : (activePeer?.display_name || 'Conversation');
        toValue.textContent = activeRoom.kind === 'public' ? `${title} <lobby@knoxiaos.com>` : `${title} <visitor@knoxiaos.com>`;
        peerName.textContent = title;
        peerMessage.textContent = activeRoom.kind === 'public' ? 'The public channel inside KnoxiaOS.' : (activePeer?.personal_message || 'No personal message');
        peerAvatar.textContent = activeRoom.kind === 'public' ? 'K' : initials(title);
        peerPresence.textContent = activeRoom.kind === 'public' ? `${Math.max(1, state.onlineIds.size)} online` : (activePeer?.online ? '● Online' : '○ Offline');
        peerPresence.classList.toggle('online', activeRoom.kind === 'public' || activePeer?.online);
        windowTitle.textContent = `${title} - Conversation`;
    }

    async function openConversation(roomId, peer = null) {
        const loadToken = ++conversationLoadToken;
        const room = state.rooms.find(item => item.id === roomId) || { id:roomId, kind:'public', title:'Knoxia Lobby' };
        activeRoom = room; activePeer = peer || roomPeer(room);
        contactsScreen.classList.remove('active'); conversationScreen.classList.add('active');
        renderConversationIdentity();
        const title = room.kind === 'public' ? room.title : (activePeer?.display_name || 'Conversation');
        messages.innerHTML = ''; currentMessageIds = new Set(); typing.textContent = '';
        addSystemMessage(`You have joined ${title}.`);
        inputBox.disabled = sendBtn.disabled = true;
        try {
            await service.setActiveRoom(roomId);
            const history = await service.loadMessages(roomId);
            if (loadToken !== conversationLoadToken || activeRoom?.id !== roomId) return;
            history.forEach(addMessage);
            if (!history.length) addSystemMessage('No messages yet. Say hello!');
            inputBox.disabled = sendBtn.disabled = false; inputBox.focus();
        } catch (error) {
            if (loadToken !== conversationLoadToken) return;
            addSystemMessage('This conversation could not be loaded.'); showMessengerError(error);
        }
    }

    function showMessengerError(error) {
        console.error('[Messenger]', error);
        const message = String(error?.message || '');
        const blocked = message.includes('KNOXIA_MESSAGE_BLOCKED');
        const rateLimited = message.toLowerCase().includes('rate limit');
        if (!blocked && !rateLimited) {
            connection.className = 'msn2-connection error'; connection.textContent = 'Offline';
        }
        convoStatusText.textContent = blocked
            ? 'Your message wasn’t sent because it may violate the Knoxia Messenger guidelines.'
            : rateLimited
                ? 'You are sending messages too quickly. Please wait a moment.'
                : 'Messenger could not complete that action.';
    }

    async function send() {
        const text = inputBox.value.trim();
        if (!activeRoom || !text || sendBtn.disabled) return;
        sendBtn.disabled = true; inputBox.value = ''; charCount.textContent = '0 / 500'; service.sendTyping(false);
        try { const message = await service.sendMessage(activeRoom.id, text); addMessage(message); convoStatusText.textContent = 'Message delivered.'; }
        catch (error) {
            const blocked = String(error?.message || '').includes('KNOXIA_MESSAGE_BLOCKED');
            if (!blocked) { inputBox.value = text; charCount.textContent = `${text.length} / 500`; }
            else addSystemMessage('Message not sent. Please keep the conversation respectful.');
            showMessengerError(error);
        }
        finally { sendBtn.disabled = false; inputBox.focus(); }
    }

    async function saveProfileField(field, value) {
        try { await service.updateProfile({ [field]:value }); state = service.snapshot(); renderDirectory(); }
        catch (error) { showMessengerError(error); renderDirectory(); }
    }

    sendBtn.addEventListener('click', send);
    inputBox.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.stopPropagation(); send(); }
    });
    inputBox.addEventListener('input', () => {
        charCount.textContent = `${inputBox.value.length} / 500`;
        clearTimeout(typingTimer); service?.sendTyping(true); typingTimer = setTimeout(() => service?.sendTyping(false), 1200);
    });
    backButton.addEventListener('click', showContacts);
    refreshButton.addEventListener('click', async() => { try { state = await service.loadDirectory(); renderDirectory(); } catch(error) { showMessengerError(error); } });
    myName.addEventListener('change', () => saveProfileField('display_name', myName.value));
    myMessage.addEventListener('change', () => saveProfileField('personal_message', myMessage.value));
    myStatus.addEventListener('change', () => saveProfileField('status', myStatus.value));
    smileButton.addEventListener('click', () => { inputBox.value += ' 😊'; inputBox.dispatchEvent(new Event('input')); inputBox.focus(); });
    const sendNudge = () => { if (!activeRoom) return; service.sendNudge(); winObj.el.classList.remove('msn2-nudged'); void winObj.el.offsetWidth; winObj.el.classList.add('msn2-nudged'); addSystemMessage(`You sent ${activePeer?.display_name || 'the room'} a nudge.`); };
    nudgeLink.addEventListener('click', sendNudge);
    convoToolbar.querySelector('[data-action="nudge"]')?.addEventListener('click', sendNudge);
    findBtn.addEventListener('click', () => {
        const query = prompt('Find text in this conversation:');
        if (!query) return;
        const match = Array.from(messages.querySelectorAll('.msn-msg-txt')).find(node => node.textContent.toLowerCase().includes(query.toLowerCase()));
        if (match) { match.scrollIntoView({block:'center'}); match.classList.add('msn2-found'); setTimeout(() => match.classList.remove('msn2-found'), 1800); }
        else addSystemMessage(`“${query}” was not found in this conversation.`);
    });

    async function bootMessenger() {
        if (!service) { loadingText.textContent = 'Messenger components are unavailable.'; return; }
        try {
            state = await service.init({ url:_SUPA_URL, key:_SUPA_KEY });
            renderDirectory(); loading.classList.add('hidden');
            connection.className = 'msn2-connection online'; connection.textContent = 'Connected';
            updateOnlineCount();
            unsubscribers.push(service.on('directory', next => { state = next; renderDirectory(); }));
            unsubscribers.push(service.on('presence', next => { state = next; renderDirectory(); renderConversationIdentity(); updateOnlineCount(); }));
            unsubscribers.push(service.on('connection', status => {
                const connected = status === 'SUBSCRIBED'; connection.className = `msn2-connection ${connected ? 'online' : 'pending'}`; connection.textContent = connected ? 'Connected' : 'Reconnecting…';
            }));
            unsubscribers.push(service.on('message', payload => {
                const record = payload.new || payload.old;
                if (record?.room_id === activeRoom?.id && payload.eventType === 'INSERT') { addMessage(record); service.markRead(activeRoom.id); }
            }));
            unsubscribers.push(service.on('typing', payload => {
                clearTimeout(typingClearTimer); typing.textContent = payload.is_typing ? `${payload.display_name} is typing…` : '';
                if (payload.is_typing) typingClearTimer = setTimeout(() => { typing.textContent = ''; }, 1800);
            }));
            unsubscribers.push(service.on('nudge', payload => {
                winObj.el.classList.remove('msn2-nudged'); void winObj.el.offsetWidth; winObj.el.classList.add('msn2-nudged'); addSystemMessage(`${payload.display_name} sent you a nudge!`);
            }));
        } catch (error) {
            console.error('[Messenger setup]', error);
            loading.classList.add('error');
            loadingLogo.textContent = '!'; loadingText.textContent = 'Messenger is temporarily unavailable.';
            const retry = el('button', 'msn2-retry'); retry.textContent = 'Try Again'; retry.addEventListener('click', () => { retry.remove(); loading.classList.remove('error'); loadingLogo.textContent = 'MSN'; loadingText.textContent = 'Signing in to Messenger…'; bootMessenger(); }); loading.appendChild(retry);
        }
    }

    winObj.el.querySelector('.xp-btn-close').addEventListener('click', () => {
        clearTimeout(typingTimer); clearTimeout(typingClearTimer); unsubscribers.forEach(unsubscribe => unsubscribe()); service?.destroy().then(updateOnlineCount);
    }, { once:true });
    bootMessenger();
    return winObj;
}

// ── System Info ───────────────────────────────────────────────────────────────
// ── Now Playing Toast ─────────────────────────────────────────────────────────
function showNowPlayingToast(title, subtitle, iconType) {
    document.getElementById('now-playing-toast')?.remove();

    if (!document.getElementById('toast-kf')) {
        const s = document.createElement('style'); s.id = 'toast-kf';
        s.textContent = `
            @keyframes toast-in  { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
            @keyframes toast-out { from{opacity:1;transform:translateY(0)} to{opacity:0;transform:translateY(8px)} }
        `;
        document.head.appendChild(s);
    }

    const toast = el('div'); toast.id = 'now-playing-toast';
    toast.style.cssText = `
        position:fixed;bottom:38px;right:6px;z-index:8900;
        width:220px;
        background:linear-gradient(180deg,#1a3a6a,#0e2450);
        border:1px solid rgba(100,160,255,0.4);
        border-radius:4px 4px 0 0;
        box-shadow:0 -2px 12px rgba(0,0,0,0.5),inset 0 1px 0 rgba(100,160,255,0.2);
        display:flex;align-items:center;gap:8px;padding:8px 10px;
        animation:toast-in 0.25s ease;
        font-family:Tahoma,Verdana,sans-serif;
        cursor:pointer;
    `;

    const ico = el('div'); ico.style.cssText = 'flex-shrink:0;';
    ico.appendChild(makeXPIcon(iconType || 'wmp', 24));

    const txt = el('div'); txt.style.cssText = 'flex:1;overflow:hidden;';
    const t1 = el('div'); t1.style.cssText = 'color:white;font-size:11px;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    t1.textContent = title;
    const t2 = el('div'); t2.style.cssText = 'color:rgba(160,200,255,0.8);font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px;';
    t2.textContent = subtitle;
    txt.append(t1, t2);

    const closeX = el('div'); closeX.style.cssText = 'color:rgba(160,200,255,0.5);font-size:12px;cursor:pointer;flex-shrink:0;padding:0 2px;';
    closeX.textContent = '✕';
    closeX.addEventListener('click', (e) => { e.stopPropagation(); toast.remove(); });

    toast.append(ico, txt, closeX);
    toast.addEventListener('click', () => { launchApp('music_player'); toast.remove(); });
    document.getElementById('os-layer')?.appendChild(toast);

    // Auto dismiss after 4s
    setTimeout(() => {
        if (!document.getElementById('now-playing-toast')) return;
        toast.style.animation = 'toast-out 0.3s ease forwards';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}


// ── Now Playing Toast ─────────────────────────────────────────────────────────
function showNowPlayingToast(title, subtitle, iconType) {
    document.getElementById('now-playing-toast')?.remove();
    const toast = el('div'); toast.id = 'now-playing-toast';
    toast.style.cssText = `
        position:fixed;bottom:38px;right:6px;z-index:8900;
        width:220px;
        background:linear-gradient(180deg,#1a3a6a,#0e2450);
        border:1px solid rgba(100,160,255,0.4);
        border-radius:4px 4px 0 0;
        box-shadow:0 -2px 12px rgba(0,0,0,0.5),inset 0 1px 0 rgba(100,160,255,0.2);
        display:flex;align-items:center;gap:8px;padding:8px 10px;
        font-family:Tahoma,Verdana,sans-serif;cursor:pointer;
        animation:toast-in 0.25s ease;
    `;
    if (!document.getElementById('toast-kf')) {
        const s = document.createElement('style'); s.id = 'toast-kf';
        s.textContent = '@keyframes toast-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}@keyframes toast-out{from{opacity:1}to{opacity:0;transform:translateY(8px)}}';
        document.head.appendChild(s);
    }
    const ico = el('div'); ico.appendChild(makeXPIcon(iconType || 'wmp', 24));
    const txt = el('div'); txt.style.cssText = 'flex:1;overflow:hidden;';
    const t1 = el('div'); t1.style.cssText = 'color:white;font-size:11px;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    t1.textContent = title;
    const t2 = el('div'); t2.style.cssText = 'color:rgba(160,200,255,0.8);font-size:10px;margin-top:1px;';
    t2.textContent = subtitle;
    txt.append(t1, t2);
    const closeX = el('div'); closeX.style.cssText = 'color:rgba(160,200,255,0.5);font-size:12px;cursor:pointer;flex-shrink:0;';
    closeX.textContent = '✕';
    closeX.addEventListener('click', (e) => { e.stopPropagation(); toast.remove(); });
    toast.append(ico, txt, closeX);
    toast.addEventListener('click', () => { launchApp('music_player'); toast.remove(); });
    document.getElementById('os-layer')?.appendChild(toast);
    setTimeout(() => {
        const t = document.getElementById('now-playing-toast');
        if (!t) return;
        t.style.animation = 'toast-out 0.3s ease forwards';
        setTimeout(() => t.remove(), 300);
    }, 4000);
}


function openControlPanel() {
    const body = el('div');
    body.style.cssText = 'height:100%;display:flex;flex-direction:column;background:#f6f6f1;font-family:Tahoma;';
    const top = el('div');
    top.style.cssText = 'padding:12px 16px;background:linear-gradient(90deg,#2b63b8,#76a7e8);color:#fff;display:flex;align-items:center;';
    const heading = el('div'); heading.style.cssText = 'font-size:18px;font-weight:bold;'; heading.textContent = 'Control Panel';
    const viewToggle = el('button', 'xp-toolbar-btn'); viewToggle.style.marginLeft = 'auto'; viewToggle.textContent = 'Switch to Classic View';
    top.append(heading, viewToggle);
    const grid = el('div');
    grid.style.cssText = 'flex:1;padding:14px;display:grid;grid-template-columns:1fr 1fr;gap:9px;overflow:auto;';
    const applets = [
        ['Appearance and Themes','Desktop backgrounds and visual appearance','display_properties','info'],
        ['Sounds and Audio Devices','Ambience and interface sounds','sound_settings','wmp'],
        ['Mouse','UNDOCK pointer and look controls','mouse_settings','computer'],
        ['Date and Time','Clock display preferences','date_settings','info'],
        ['Accessibility Options','Motion and interface assistance','accessibility_settings','info'],
        ['System','Information about KnoxiaOS','sys_info','computer'],
        ['Add or Remove Programs','View installed KnoxiaOS software','programs_settings','folder'],
    ];
    let classic = false;
    applets.forEach(([name, description, id, icon]) => {
        const tile = el('button'); tile.className = 'control-panel-tile';
        tile.style.cssText = 'border:1px solid #c4d3e8;background:#fff;text-align:left;padding:10px;display:flex;gap:10px;cursor:pointer;border-radius:3px;';
        const ico = makeXPIcon(icon, 32);
        const copy = el('div');
        const label = el('div'); label.style.cssText = 'color:#164a9a;font-weight:bold;font-size:12px;'; label.textContent = name;
        const sub = el('div'); sub.className = 'cp-description'; sub.style.cssText = 'color:#555;font-size:10px;margin-top:3px;line-height:1.35;'; sub.textContent = description;
        copy.append(label, sub); tile.append(ico, copy);
        tile.addEventListener('click', () => launchApp(id));
        grid.appendChild(tile);
    });
    viewToggle.addEventListener('click', () => {
        classic = !classic;
        viewToggle.textContent = classic ? 'Switch to Category View' : 'Switch to Classic View';
        grid.style.gridTemplateColumns = classic ? '1fr' : '1fr 1fr';
        grid.querySelectorAll('.control-panel-tile').forEach(tile => {
            tile.style.padding = classic ? '6px 10px' : '10px';
            tile.querySelector('.cp-description').style.display = classic ? 'none' : 'block';
        });
    });
    body.append(top, grid);
    return createWindow({ id:'control_panel', title:'Control Panel', width:560, height:420, iconType:'info', content:body });
}

function makeSettingsWindow(id, title, rows) {
    const body = el('div');
    body.style.cssText = 'height:100%;background:#ece9d8;padding:14px;font:11px Tahoma;color:#222;';
    rows.forEach(row => body.appendChild(row));
    return createWindow({ id, title, width:420, height:300, iconType:'info', content:body });
}

function settingsCheck(label, key, fallback, help) {
    const row = el('label'); row.style.cssText = 'display:block;padding:9px;border-bottom:1px solid #c8c5bb;cursor:pointer;';
    const input = document.createElement('input'); input.type = 'checkbox'; input.checked = settingEnabled(key, fallback); input.style.marginRight = '8px';
    input.addEventListener('change', () => writeSetting(key, input.checked ? '1' : '0'));
    row.append(input, document.createTextNode(label));
    if (help) { const sub=el('div'); sub.style.cssText='margin:4px 0 0 23px;color:#666;font-size:10px;'; sub.textContent=help; row.appendChild(sub); }
    return row;
}

function settingsSlider(label, key, fallback, min, max) {
    const row = el('div'); row.style.cssText = 'padding:10px;border-bottom:1px solid #c8c5bb;';
    const text = el('div'); text.textContent = label; text.style.marginBottom='7px';
    const input = document.createElement('input'); input.type='range'; input.min=min; input.max=max; input.value=readSetting(key,String(fallback)); input.style.width='100%';
    input.addEventListener('input', () => writeSetting(key,input.value));
    row.append(text,input); return row;
}

function openSoundSettings() {
    return makeSettingsWindow('sound_settings','Sounds and Audio Devices',[
        settingsCheck('Enable interface sounds','ui_sounds',true,'Window, menu, and button feedback.'),
        settingsSlider('KnoxiaOS ambience volume','os_ambience',28,0,60),
        settingsSlider('UNDOCK space ambience volume','space_ambience',18,0,50),
    ]);
}

function openMouseSettings() {
    return makeSettingsWindow('mouse_settings','Mouse Properties',[
        settingsSlider('UNDOCK look sensitivity','mouse_sensitivity',18,5,40),
        settingsCheck('Invert vertical look','invert_look',false,'Applies during free flight.'),
    ]);
}

function openDateSettings() {
    return makeSettingsWindow('date_settings','Date and Time Properties',[
        settingsCheck('Use a 24-hour clock','clock_24h',false),
        settingsCheck('Show the date in the taskbar','show_date',true),
    ]);
}

function applyAccessibilitySettings() {
    document.body.classList.toggle('knoxia-reduce-motion', settingEnabled('reduce_motion',PREFERS_REDUCED_MOTION));
    document.body.classList.toggle('knoxia-high-contrast', settingEnabled('high_contrast',false));
}

function openAccessibilitySettings() {
    const motion = settingsCheck('Reduce interface motion','reduce_motion',PREFERS_REDUCED_MOTION,'Minimizes KnoxiaOS window and menu animation.');
    const contrast = settingsCheck('Use high contrast','high_contrast',false,'Increases contrast inside KnoxiaOS.');
    motion.querySelector('input').addEventListener('change',applyAccessibilitySettings);
    contrast.querySelector('input').addEventListener('change',applyAccessibilitySettings);
    return makeSettingsWindow('accessibility_settings','Accessibility Options',[motion,contrast]);
}

function openProgramsSettings() {
    const rows = ['Knoxia Media Player','MSN Messenger','Internet Explorer','Minesweeper','Solitaire','Paint','Notepad'].map(name => {
        const row=el('div'); row.style.cssText='padding:9px;border-bottom:1px solid #c8c5bb;'; row.textContent=name + '   —   Installed'; return row;
    });
    return makeSettingsWindow('programs_settings','Add or Remove Programs',rows);
}

function openDisplayProperties() {
    const body = el('div');
    body.style.cssText = 'height:100%;display:flex;flex-direction:column;background:#ece9d8;padding:12px;font-family:Tahoma;';
    const title = el('div');
    title.style.cssText = 'font-size:11px;margin-bottom:8px;color:#222;';
    title.textContent = 'Choose a picture to use as your desktop background:';
    const choices = el('div');
    choices.style.cssText = 'display:flex;gap:12px;flex:1;';
    let selected = getSelectedWallpaper();
    const tiles = {};

    Object.entries(WALLPAPERS).forEach(([id, wallpaper]) => {
        const locked = id === 'night' && !readCachedFlag(RECOVERED_FRAGMENT_CACHE_KEY);
        const tile = el('button');
        tile.style.cssText = 'width:190px;height:145px;padding:5px;background:#fff;border:2px solid #999;cursor:' + (locked ? 'not-allowed' : 'pointer') + ';position:relative;';
        const preview = el('div');
        preview.style.cssText = `height:105px;background:url("${wallpaper.url}") center/cover;border:1px solid #555;filter:${locked ? 'grayscale(1) brightness(.35)' : 'none'};`;
        const label = el('div');
        label.style.cssText = 'font:11px Tahoma;color:#111;padding-top:7px;';
        label.textContent = locked ? wallpaper.label + ' (Locked)' : wallpaper.label;
        tile.append(preview, label);
        tile.addEventListener('click', () => {
            if (locked) return;
            selected = id;
            Object.entries(tiles).forEach(([key, value]) => { value.style.borderColor = key === selected ? '#245edb' : '#999'; });
        });
        choices.appendChild(tile);
        tiles[id] = tile;
    });
    if (tiles[selected]) tiles[selected].style.borderColor = '#245edb';

    const buttons = el('div');
    buttons.style.cssText = 'display:flex;justify-content:flex-end;gap:7px;margin-top:10px;';
    const apply = el('button', 'xp-toolbar-btn'); apply.textContent = 'Apply';
    const ok = el('button', 'xp-toolbar-btn'); ok.textContent = 'OK';
    buttons.append(apply, ok);
    body.append(title, choices, buttons);
    const winObj = createWindow({ id:'display_properties', title:'Display Properties', width:440, height:270, iconType:'info', content:body });
    apply.addEventListener('click', () => applyDesktopWallpaper(selected));
    ok.addEventListener('click', () => { applyDesktopWallpaper(selected); closeWindow('display_properties'); });
    return winObj;
}

function openSysInfo() {
    const body = el('div', 'sysinfo-body');
    const header = el('div', 'sysinfo-header');
    const logo = el('div'); logo.appendChild(makeXPIcon('info', 48));
    const info = el('div');
    const name = el('div', 'sysinfo-os-name'); name.textContent = 'KnoxiaOS';
    const ver  = el('div', 'sysinfo-os-version'); ver.textContent = `Version ${KNOXIA_BUILD.version} — Build ${KNOXIA_BUILD.build}`;
    info.append(name, ver);
    header.append(logo, info);
    body.appendChild(header);

    [
        ['System',    'Knoxia Machina™'],
        ['Processor', 'Ramsey Knox Creative Engine'],
        ['Memory',    'Unlimited Imagination'],
        ['Storage',   'My Music · My Documents'],
        ['Graphics',  'WebGL / Three.js'],
        ['Audio',     'Web Audio API'],
        ['Built by',  'Ramsey Knox'],
        ['Location',  'Stockholm, SE'],
    ].forEach(([label, value]) => {
        const row = el('div', 'sysinfo-row');
        const lbl = el('div', 'sysinfo-label'); lbl.textContent = label;
        const val = el('div', 'sysinfo-value'); val.textContent = value;
        row.append(lbl, val);
        body.appendChild(row);
    });

    // Divider
    const div = el('div'); div.style.cssText = 'height:1px;background:#d4d0c8;margin:8px 0;';
    body.appendChild(div);

    // Links row
    const linksRow = el('div'); linksRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;padding:2px 0;';
    [
        { label: '✦ TikTok',    url: 'https://tiktok.com/@ramseyknox',          color: '#000' },
        { label: '◎ Instagram', url: 'https://instagram.com/ramseyknox',        color: '#e1306c' },
    ].forEach(({ label, url, color }) => {
        const btn = el('button'); btn.textContent = label;
        btn.style.cssText = `
            height:22px;padding:0 10px;border-radius:2px;font-size:10px;
            font-family:Tahoma,sans-serif;cursor:pointer;
            background:${color};color:white;border:none;
            box-shadow:0 1px 3px rgba(0,0,0,0.3);
            transition:filter 0.15s;
        `;
        btn.addEventListener('mouseenter', () => btn.style.filter = 'brightness(1.15)');
        btn.addEventListener('mouseleave', () => btn.style.filter = '');
        btn.addEventListener('click', () => window.open(url, '_blank'));
        linksRow.appendChild(btn);
    });
    body.appendChild(linksRow);

    return createWindow({ id:'sys_info', title:'System Properties', width:380, height:360, iconType:'info', content:body });
}

// ── Desktop Icons ─────────────────────────────────────────────────────────────
function buildDesktopIcons() {
    const desktop = document.getElementById('desktop');
    if (!desktop) return;

    desktop.querySelector('.desktop-shortcuts')?.remove();
    const shortcuts = el('div', 'desktop-shortcuts');
    desktop.appendChild(shortcuts);

    DESKTOP_ICONS.forEach(def => {
        const iconEl = el('div', 'desktop-icon');
        iconEl.dataset.appId = def.id;
        iconEl.tabIndex = 0;

        const img = el('div', 'dsk-icon-img');
        img.appendChild(makeXPIcon(def.iconType, 32));
        const lbl = el('span'); lbl.textContent = def.label;
        iconEl.append(img, lbl);

        let clicks = 0, timer = null;
        iconEl.addEventListener('click', () => {
            clicks++;
            if (clicks === 1) {
                desktop.querySelectorAll('.desktop-icon').forEach(i => i.classList.remove('selected'));
                iconEl.classList.add('selected');
                timer = setTimeout(() => { clicks = 0; }, 400);
            } else {
                clearTimeout(timer); clicks = 0;
                launchApp(def.launchId || def.id, { ...(def.opts || {}), recentId:def.id });
            }
        });
        iconEl.addEventListener('contextmenu', (e) => {
            e.preventDefault(); e.stopPropagation();
            document.querySelectorAll('.desktop-icon').forEach(i => i.classList.remove('selected'));
            iconEl.classList.add('selected');
            const dr = document.getElementById('desktop').getBoundingClientRect();
            buildContextMenu([
                { iconType: def.iconType, label: 'Open', action: () => launchApp(def.launchId || def.id, { ...(def.opts || {}), recentId:def.id }) },
                null,
                { icon: '',               label: 'Properties',  action: () => launchApp('sys_info') },
            ], e.clientX-dr.left, e.clientY-dr.top);
            _easterEggTrack('icon_ctx');
        });
        iconEl.addEventListener('keydown', event => {
            if (event.key === 'Enter') {
                event.preventDefault();
                launchApp(def.launchId || def.id, { ...(def.opts || {}), recentId:def.id });
            }
        });
        shortcuts.appendChild(iconEl);
    });

    desktop.addEventListener('click', (e) => {
        if (e.target === desktop || e.target === shortcuts) {
            desktop.querySelectorAll('.desktop-icon').forEach(i => i.classList.remove('selected'));
            closeStartMenu();
        }
    });

    // Right-click context menu on desktop
    desktop.addEventListener('contextmenu', (e) => {
        if (e.target.closest('.xp-window') || e.target.closest('#taskbar') || e.target.closest('#start-menu')) return;
        e.preventDefault();
        _easterEggTrack('icon_ctx');
        const x = e.clientX - desktop.getBoundingClientRect().left;
        const y = e.clientY - desktop.getBoundingClientRect().top;
        buildContextMenu([
            { iconType: 'computer', label: 'Open My Computer',  action: () => launchApp('explorer') },
            { iconType: 'folder',   label: 'Open My Music',    action: () => launchApp('my_music') },
            null,
            { iconType: 'wmp',      label: 'Open Media Player', action: () => launchApp('music_player') },
            { iconType: 'msn',      label: 'Open Messenger',    action: () => launchApp('msn_chat') },
            null,
            { iconType: 'info',     label: 'Properties', action: () => launchApp('display_properties') },
        ], x, y);
    });
}

// ── Taskbar DOM ───────────────────────────────────────────────────────────────
// ── Volume Popup ──────────────────────────────────────────────────────────────
function showVolumePopup(anchor) {
    document.getElementById('vol-popup')?.remove();

    const popup = el('div'); popup.id = 'vol-popup';
    popup.style.cssText = `
        position:fixed;z-index:9800;
        width:56px;
        background:linear-gradient(180deg,#f0efeb 0%,#e4e1d8 100%);
        border:1px solid #8a8880;
        border-bottom:none;
        border-radius:4px 4px 0 0;
        box-shadow:-2px -4px 12px rgba(0,0,0,0.35),2px -4px 12px rgba(0,0,0,0.2);
        display:flex;flex-direction:column;align-items:center;
        padding:10px 0 8px;gap:8px;
        font-family:Tahoma,Verdana,sans-serif;
    `;

    // Title
    const title = el('div');
    title.style.cssText = 'font-size:10px;color:#000;font-weight:bold;text-align:center;';
    title.textContent = 'Volume';

    // Divider
    const div1 = el('div');
    div1.style.cssText = 'width:40px;height:1px;background:linear-gradient(90deg,transparent,#aca899,transparent);';

    // Slider track + thumb (vertical)
    const sliderArea = el('div');
    sliderArea.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:0;position:relative;height:90px;';

    // Custom vertical slider
    const sliderTrack = el('div');
    sliderTrack.style.cssText = `
        width:6px;height:80px;
        background:linear-gradient(180deg,#c8c4bc,#e8e5dd);
        border:1px solid #aca899;border-radius:3px;
        position:relative;cursor:pointer;
        box-shadow:inset 1px 1px 3px rgba(0,0,0,0.2);
    `;

    const currentVol = audio?.volume ?? 1;
    let volValue = currentVol;

    const sliderFill = el('div');
    sliderFill.style.cssText = `
        position:absolute;bottom:0;left:0;right:0;
        background:linear-gradient(180deg,#4a8ccc,#316ac5);
        border-radius:0 0 3px 3px;
        height:${currentVol * 100}%;
    `;

    const sliderThumb = el('div');
    sliderThumb.style.cssText = `
        position:absolute;left:50%;
        width:16px;height:8px;
        transform:translate(-50%,50%);
        bottom:${currentVol * 100}%;
        background:linear-gradient(180deg,#f5f4f0,#d4d0c8);
        border:1px solid #8a8880;border-radius:2px;
        box-shadow:0 1px 3px rgba(0,0,0,0.3),inset 0 1px 0 rgba(255,255,255,0.7);
        cursor:ns-resize;
    `;

    sliderTrack.append(sliderFill, sliderThumb);
    sliderArea.appendChild(sliderTrack);

    // Volume label
    const volLbl = el('div');
    volLbl.style.cssText = 'font-size:10px;color:#000;text-align:center;';
    volLbl.textContent = Math.round(volValue * 100) + '%';

    // Drag logic
    let dragging = false;
    sliderThumb.addEventListener('mousedown', (e) => { e.preventDefault(); dragging = true; });
    document.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        const r = sliderTrack.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
        volValue = ratio;
        sliderFill.style.height  = (ratio * 100) + '%';
        sliderThumb.style.bottom = (ratio * 100) + '%';
        volLbl.textContent = Math.round(ratio * 100) + '%';
        if (audio) audio.volume = ratio;
    });
    document.addEventListener('mouseup', () => { dragging = false; });

    // Click on track to jump
    sliderTrack.addEventListener('click', (e) => {
        const r = sliderTrack.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
        volValue = ratio;
        sliderFill.style.height  = (ratio * 100) + '%';
        sliderThumb.style.bottom = (ratio * 100) + '%';
        volLbl.textContent = Math.round(ratio * 100) + '%';
        if (audio) audio.volume = ratio;
    });

    // Divider
    const div2 = el('div');
    div2.style.cssText = 'width:40px;height:1px;background:linear-gradient(90deg,transparent,#aca899,transparent);';

    // Mute checkbox row
    const muteRow = el('div');
    muteRow.style.cssText = 'display:flex;align-items:center;gap:4px;cursor:pointer;';
    const muteCheck = el('input'); muteCheck.type = 'checkbox';
    muteCheck.style.cssText = 'cursor:pointer;margin:0;width:11px;height:11px;';
    muteCheck.checked = audio?.muted ?? false;
    const muteLbl = el('label');
    muteLbl.style.cssText = 'font-size:9px;color:#000;cursor:pointer;';
    muteLbl.textContent = 'Mute';
    muteRow.append(muteCheck, muteLbl);
    muteRow.addEventListener('click', () => {
        muteCheck.checked = !muteCheck.checked;
        if (audio) audio.muted = muteCheck.checked;
    });

    popup.append(title, div1, sliderArea, volLbl, div2, muteRow);

    // Position above anchor
    const r = anchor.getBoundingClientRect();
    popup.style.left   = Math.round(r.left + r.width/2 - 28) + 'px';
    popup.style.bottom = (window.innerHeight - r.top + 2) + 'px';

    document.getElementById('os-layer')?.appendChild(popup);

    setTimeout(() => {
        document.addEventListener('click', (e) => {
            if (!document.getElementById('vol-popup')?.contains(e.target)) {
                document.getElementById('vol-popup')?.remove();
            }
        }, { once: true });
    }, 50);
}

// ── Online Count ──────────────────────────────────────────────────────────────
async function updateOnlineCount() {
    try {
        const count = window.KnoxiaMessenger?.snapshot?.().onlineIds?.size || 0;
        const counter = document.getElementById('online-count');
        if (counter) counter.textContent = count > 0 ? count : '—';
    } catch(e) {}
}

function buildTaskbar() {
    // Build #taskbar with start button, separator, windows area, system tray
    const taskbar = document.getElementById('taskbar');
    if (!taskbar) return;
    taskbar.innerHTML = '';

    const startBtn = el('button', ''); startBtn.id = 'start-btn';
    startBtn.type = 'button';
    startBtn.title = 'Click here to begin';
    startBtn.setAttribute('aria-haspopup', 'menu');
    startBtn.setAttribute('aria-expanded', 'false');
    const orb = el('div', 'start-orb');
    const startTxt = document.createTextNode(' start');
    startBtn.append(orb, startTxt);
    taskbar.appendChild(startBtn);

    const sep = el('div', 'taskbar-sep');
    taskbar.appendChild(sep);

    const windows = el('div', ''); windows.id = 'taskbar-windows';
    taskbar.appendChild(windows);

    const tray = el('div', ''); tray.id = 'system-tray';
    const trayIcons = el('div', 'tray-icons');

    // Online indicator — green dot + count, clicks to open chat
    const onlineIco = el('div', 'tray-icon tray-online');
    onlineIco.title = 'Live visitors';
    onlineIco.style.cssText = 'display:flex;align-items:center;gap:3px;cursor:pointer;padding:0 2px;';
    onlineIco.innerHTML = `
        <div style="width:8px;height:8px;border-radius:50%;background:#00dd44;box-shadow:0 0 4px rgba(0,220,60,0.7);flex-shrink:0;"></div>
        <span id="online-count" style="font-size:10px;color:white;font-weight:bold;text-shadow:1px 1px 1px rgba(0,0,0,0.5);min-width:8px;">—</span>
    `;
    onlineIco.addEventListener('click', () => launchApp('msn_chat'));

    // Volume icon — CSS speaker shape
    const volIco = el('div', 'tray-icon tray-vol');
    volIco.title = 'Volume';
    volIco.style.cssText = 'cursor:pointer;padding:0 3px;display:flex;align-items:center;';
    volIco.innerHTML = `<svg width="16" height="14" viewBox="0 0 16 14" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M1 4.5h2.5L7 2v10l-3.5-2.5H1V4.5z" fill="white" opacity="0.85"/>
        <path d="M9 3.5 C11.5 5 11.5 9 9 10.5" stroke="white" stroke-width="1.2" fill="none" opacity="0.85"/>
        <path d="M10.5 1.5 C14 3.5 14 10.5 10.5 12.5" stroke="white" stroke-width="1.2" fill="none" opacity="0.6"/>
    </svg>`;
    volIco.addEventListener('click', (e) => { e.stopPropagation(); showVolumePopup(volIco); });

    // Network icon — CSS globe
    const netIco = el('div', 'tray-icon tray-net');
    netIco.title = 'Connected';
    netIco.style.cssText = 'padding:0 3px;display:flex;align-items:center;';
    netIco.innerHTML = `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="7" cy="7" r="6" stroke="white" stroke-width="1.2" opacity="0.8"/>
        <ellipse cx="7" cy="7" rx="3" ry="6" stroke="white" stroke-width="1" opacity="0.6"/>
        <line x1="1" y1="7" x2="13" y2="7" stroke="white" stroke-width="1" opacity="0.6"/>
        <line x1="1.5" y1="4" x2="12.5" y2="4" stroke="white" stroke-width="0.8" opacity="0.4"/>
        <line x1="1.5" y1="10" x2="12.5" y2="10" stroke="white" stroke-width="0.8" opacity="0.4"/>
    </svg>`;

    trayIcons.append(onlineIco, volIco, netIco);
    const clock = el('div', ''); clock.id = 'clock';
    tray.append(trayIcons, clock);
    taskbar.appendChild(tray);

    // Poll online count from Supabase every 30s
    updateOnlineCount();
    clearInterval(onlineCountInterval);
    onlineCountInterval = setInterval(updateOnlineCount, 30000);

    startBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        isStartMenuOpen() ? closeStartMenu() : openStartMenu();
    });
    if (!shellDocumentEventsAttached) {
        shellDocumentEventsAttached = true;
        document.addEventListener('click', (e) => {
            if (!e.target.closest('#start-menu') && !e.target.closest('#start-btn')) closeStartMenu();
        });
        document.addEventListener('keydown', event => {
            if ((event.ctrlKey && event.key === 'Escape') || (event.key === 'Meta' && !event.repeat)) {
                event.preventDefault();
                isStartMenuOpen() ? closeStartMenu() : openStartMenu(true);
                return;
            }
            if (event.key === 'Escape') {
                removeContextMenu();
                if (isStartMenuOpen()) {
                    closeStartMenu();
                    document.getElementById('start-btn')?.focus();
                }
                return;
            }
            if (!isStartMenuOpen() || !['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
            const items = [...document.querySelectorAll('#start-menu [role="menuitem"], #start-menu .all-programs-button, #start-menu .start-menu-footer-btn')]
                .filter(item => item.offsetParent !== null);
            if (!items.length) return;
            event.preventDefault();
            const current = items.indexOf(document.activeElement);
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
                : event.key === 'ArrowDown' ? (current + 1 + items.length) % items.length
                : (current - 1 + items.length) % items.length;
            items[next].focus();
        });
    }
}

// ── Global Events ─────────────────────────────────────────────────────────────
function attachGlobalEvents() {
    if (globalEventsAttached) return;
    globalEventsAttached = true;
    document.addEventListener('mousemove', (e) => {
        if (!dragState) return;
        const desktop = document.getElementById('desktop');
        const dr = desktop.getBoundingClientRect();
        const nx = Math.max(0, Math.min(e.clientX - dr.left - dragState.offsetX, desktop.offsetWidth  - dragState.win.offsetWidth));
        const ny = Math.max(0, Math.min(e.clientY - dr.top  - dragState.offsetY, desktop.offsetHeight - dragState.win.offsetHeight));
        dragState.win.style.left = nx + 'px';
        dragState.win.style.top  = ny + 'px';
    });
    document.addEventListener('mouseup', () => { dragState = null; });
    window.addEventListener('resize', () => {
        const desktop = document.getElementById('desktop');
        if (!desktop) return;
        windows.forEach(w => {
            if (w.maximized) {
                Object.assign(w.el.style, { left:'0px', top:'0px', width:desktop.offsetWidth+'px', height:desktop.offsetHeight+'px' });
                return;
            }
            const width = Math.min(w.el.offsetWidth, desktop.offsetWidth);
            const height = Math.min(w.el.offsetHeight, desktop.offsetHeight);
            const left = Math.max(0, Math.min(parseFloat(w.el.style.left) || 0, desktop.offsetWidth - width));
            const top = Math.max(0, Math.min(parseFloat(w.el.style.top) || 0, desktop.offsetHeight - height));
            Object.assign(w.el.style, { left:left+'px', top:top+'px', width:width+'px', height:height+'px' });
        });
        removeContextMenu();
        closeStartMenu();
    });
}

// ── Shutdown ──────────────────────────────────────────────────────────────────

// ── Easter Egg System ─────────────────────────────────────────────────────────
const _eggSteps = ['recycle_bin_opened','sysinfo_opened','icon_ctx','icon_ctx','icon_ctx'];
let _eggProgress = 0, _eggTimer = null, _eggFired = false;

function _easterEggTrack(event) {
    if (_eggFired) return;
    if (event !== _eggSteps[_eggProgress]) return;
    _eggProgress++;
    clearTimeout(_eggTimer);
    if (_eggProgress >= _eggSteps.length) { _eggFired = true; setTimeout(showErrorDialog, 600); return; }
    _eggTimer = setTimeout(() => { _eggProgress = 0; }, 60000);
}

function showErrorDialog() {
    playUISound('error');
    if (!document.getElementById('err-kf')) {
        const s = document.createElement('style'); s.id = 'err-kf';
        s.textContent = '@keyframes err-shake{0%,100%{transform:translate(-50%,-50%)}20%{transform:translate(-52%,-50%)}40%{transform:translate(-48%,-50%)}60%{transform:translate(-51%,-50%)}80%{transform:translate(-49%,-50%)}}@keyframes err-in{from{opacity:0;transform:translate(-50%,-54%)}to{opacity:1;transform:translate(-50%,-50%)}}';
        document.head.appendChild(s);
    }
    const osLayer = document.getElementById('os-layer');
    const overlay = el('div'); overlay.style.cssText = 'position:fixed;inset:0;z-index:19000;background:rgba(0,0,0,0.35);';
    const dialog  = el('div'); dialog.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:420px;z-index:19001;border-radius:4px 4px 2px 2px;overflow:hidden;box-shadow:3px 4px 16px rgba(0,0,0,0.6);animation:err-in 0.2s ease;font-family:Tahoma,Verdana,sans-serif;';
    const tb = el('div'); tb.style.cssText = 'height:28px;background:linear-gradient(180deg,#cc1010,#880606);display:flex;align-items:center;padding:0 5px;gap:5px;border-bottom:1px solid #600404;';
    const tbIco=el('span'); tbIco.textContent='⚠️'; tbIco.style.fontSize='13px';
    const tbTxt=el('span'); tbTxt.textContent='KNOXIA.EXE — Application Error'; tbTxt.style.cssText='flex:1;color:white;font-size:11px;font-weight:bold;';
    const closeBtn=el('div'); closeBtn.textContent='✕'; closeBtn.style.cssText='width:21px;height:21px;border-radius:3px;background:linear-gradient(180deg,#f06060,#c82020);border:1px solid #901010;display:flex;align-items:center;justify-content:center;color:white;font-size:13px;cursor:pointer;font-weight:bold;';
    tb.append(tbIco,tbTxt,closeBtn);
    const body=el('div'); body.style.cssText='background:#ece9d8;padding:16px 18px;';
    const topRow=el('div'); topRow.style.cssText='display:flex;align-items:flex-start;gap:14px;margin-bottom:14px;';
    const errIco=el('div'); errIco.textContent='🛑'; errIco.style.cssText='font-size:36px;flex-shrink:0;';
    const errTxt=el('div'); errTxt.style.cssText='flex:1;';
    errTxt.innerHTML='<div style="font-size:12px;font-weight:bold;color:#000;margin-bottom:8px;">This program has performed an illegal operation and will be shut down.</div><div style="font-size:11px;color:#444;line-height:1.6;"><b>KNOXIA.EXE</b> caused an <b>Access Violation</b> in module <b>VIBE.DLL</b><br>Exception: <code style="background:#d4d0c8;padding:1px 4px;border-radius:2px;font-size:10px;">0xC0000005</code> — Unauthorized vibe in sector <code style="background:#d4d0c8;padding:1px 4px;border-radius:2px;font-size:10px;">0x4B4E4F58</code></div>';
    topRow.append(errIco,errTxt);
    const disc=el('div'); disc.style.cssText='font-size:10px;color:#666;font-style:italic;border-top:1px solid #d4d0c8;padding-top:10px;line-height:1.5;';
    disc.textContent='Ramsey Knox cannot be held responsible for any lost saves, corrupted playlists, or existential crises caused by this error. If problems persist, consider touching grass.';
    const btnRow=el('div'); btnRow.style.cssText='display:flex;justify-content:center;gap:8px;margin-top:14px;';
    const mkBtn=(lbl)=>{ const b=el('button'); b.textContent=lbl; b.style.cssText='height:24px;padding:0 20px;background:linear-gradient(180deg,#f0efeb,#d4d0c8);border:1px solid #aca899;border-radius:2px;font-size:11px;font-family:Tahoma,sans-serif;cursor:pointer;'; b.addEventListener('mouseenter',()=>b.style.background='linear-gradient(180deg,#fff,#e0ddd5)'); b.addEventListener('mouseleave',()=>b.style.background='linear-gradient(180deg,#f0efeb,#d4d0c8)'); return b; };
    const okBtn=mkBtn('OK'), detailBtn=mkBtn('Details >>');
    btnRow.append(okBtn,detailBtn);
    body.append(topRow,disc,btnRow);
    dialog.append(tb,body);
    osLayer?.appendChild(overlay); osLayer?.appendChild(dialog);
    let dismissed=false;
    function dismiss(e) {
        if(e){e.stopPropagation();e.preventDefault();}
        if(dismissed) return; dismissed=true;
        dialog.style.animation='err-shake 0.4s ease';
        setTimeout(()=>{ dialog.remove(); overlay.remove(); showSecondError(); },450);
    }
    okBtn.addEventListener('click',dismiss);
    detailBtn.addEventListener('click',dismiss);
    closeBtn.addEventListener('click',dismiss);
}

function showSecondError() {
    playUISound('error');
    const osLayer=document.getElementById('os-layer');
    const overlay2=el('div'); overlay2.style.cssText='position:fixed;inset:0;z-index:19000;background:rgba(0,0,0,0.5);';
    const dialog=el('div'); dialog.style.cssText='position:fixed;top:48%;left:52%;transform:translate(-50%,-50%);width:380px;z-index:19002;border-radius:4px 4px 2px 2px;overflow:hidden;box-shadow:3px 4px 16px rgba(0,0,0,0.6);animation:err-in 0.15s ease;font-family:Tahoma,Verdana,sans-serif;';
    const tb=el('div'); tb.style.cssText='height:28px;background:linear-gradient(180deg,#cc1010,#880606);display:flex;align-items:center;padding:0 5px;gap:5px;border-bottom:1px solid #600404;';
    const tbIco=el('span'); tbIco.textContent='⚠️'; tbIco.style.fontSize='13px';
    const tbTxt=el('span'); tbTxt.textContent='FATAL ERROR — KNOXIA.EXE'; tbTxt.style.cssText='flex:1;color:white;font-size:11px;font-weight:bold;';
    tb.append(tbIco,tbTxt);
    const body=el('div'); body.style.cssText='background:#ece9d8;padding:16px 18px;';
    const topRow=el('div'); topRow.style.cssText='display:flex;align-items:flex-start;gap:14px;margin-bottom:14px;';
    const ico=el('div'); ico.textContent='💀'; ico.style.cssText='font-size:36px;flex-shrink:0;';
    const txt=el('div'); txt.style.cssText='flex:1;font-size:11px;line-height:1.6;color:#000;';
    txt.innerHTML='<b>A fatal error has occurred.</b><br>KNOXIA.EXE has stopped responding and can no longer continue.<br><br><span style="color:#cc0000;font-weight:bold;">This is your last warning.</span> The system will now terminate all processes. Any unsaved vibes will be lost.';
    topRow.append(ico,txt);
    const btnRow=el('div'); btnRow.style.cssText='display:flex;justify-content:center;';
    const crashBtn=el('button'); crashBtn.textContent='OK (do not click this)';
    crashBtn.style.cssText='height:24px;padding:0 20px;background:linear-gradient(180deg,#f0efeb,#d4d0c8);border:1px solid #aca899;border-radius:2px;font-size:11px;font-family:Tahoma,sans-serif;cursor:pointer;';
    crashBtn.addEventListener('mouseenter',()=>crashBtn.style.background='linear-gradient(180deg,#fff,#e0ddd5)');
    crashBtn.addEventListener('mouseleave',()=>crashBtn.style.background='linear-gradient(180deg,#f0efeb,#d4d0c8)');
    crashBtn.addEventListener('click',(e)=>{ e.stopPropagation(); dialog.remove(); overlay2.remove(); showBSOD(); });
    btnRow.appendChild(crashBtn);
    body.append(topRow,btnRow);
    dialog.append(tb,body);
    osLayer?.appendChild(overlay2); osLayer?.appendChild(dialog);
}

function showBSOD() {
    document.querySelectorAll('.xp-window').forEach(w=>w.remove());
    document.getElementById('taskbar')?.remove();
    document.getElementById('start-menu')?.remove();
    document.getElementById('now-playing-toast')?.remove();
    const bsod=el('div'); bsod.id='bsod';
    bsod.style.cssText='position:fixed;inset:0;z-index:20000;background:#0000aa;color:white;font-family:"Courier New",Courier,monospace;font-size:14px;line-height:1.6;padding:40px 48px;white-space:pre-wrap;overflow:hidden;';
    const r=()=>'0x'+Math.floor(Math.random()*0xFFFFFFFF).toString(16).toUpperCase().padStart(8,'0');
    const now=new Date(), d=`${now.getMonth()+1}/${now.getDate()}/${now.getFullYear()}`;
    bsod.innerHTML=`<span style="background:white;color:#0000aa;padding:0 8px;">A problem has been detected and KnoxiaOS has been shut down to prevent damage to your computer.</span>


<span style="color:white;">KNOXIA_VIBE_EXCEPTION_NOT_HANDLED</span>


If this is the first time you've seen this stop error screen,
restart your computer. If this screen appears again, follow
these steps:

Check to make sure any new hardware or software is properly
installed. If this is a new installation, ask your hardware or
software manufacturer for any KnoxiaOS updates you might need.

If problems continue, disable or remove any newly installed
hardware or software. Disable BIOS memory options such as
caching or shadowing. If you need to use Safe Mode to remove
or disable components, restart your computer, press F8 to
select Advanced Startup Options, and then select Safe Mode.

Technical information:

*** STOP: 0x0000007E (${r()}, ${r()}, ${r()}, ${r()})

*** KNOXIA.EXE - Address ${r()} base at ${r()}, DateStamp ${d}

Beginning dump of physical memory...
Physical memory dump complete.

Contact your system administrator or technical support group
for further assistance.

<span style="color:#aaaaff;">Press any key to restart...</span>`;
    bsod.style.opacity='0';
    document.getElementById('os-layer')?.appendChild(bsod);
    requestAnimationFrame(()=>{ bsod.style.transition='opacity 0.05s'; bsod.style.opacity='1'; });
    function bsodKey(){ bsod.remove(); _eggFired=false; _eggProgress=0; triggerShutdown(); }
    document.addEventListener('keydown',bsodKey,{once:true});
    document.addEventListener('click',bsodKey,{once:true});
}


// ── Minesweeper ────────────────────────────────────────────────────────────────
function openMinesweeper() {
    const ROWS = 9, COLS = 9, MINES = 10;
    let board = [], revealed = [], flagged = [], gameOver = false, gameWon = false, firstClick = true, timerInterval = null, seconds = 0, minesLeft = MINES;

    function initBoard() {
        board    = Array.from({length:ROWS},()=>Array(COLS).fill(0));
        revealed = Array.from({length:ROWS},()=>Array(COLS).fill(false));
        flagged  = Array.from({length:ROWS},()=>Array(COLS).fill(false));
        gameOver = false; gameWon = false; firstClick = true; seconds = 0; minesLeft = MINES;
    }

    function placeMines(sr, sc) {
        let placed = 0;
        while (placed < MINES) {
            const r = Math.floor(Math.random()*ROWS), c = Math.floor(Math.random()*COLS);
            if (board[r][c] === -1 || (Math.abs(r-sr)<=1 && Math.abs(c-sc)<=1)) continue;
            board[r][c] = -1; placed++;
        }
        for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) {
            if (board[r][c]===-1) continue;
            let cnt=0;
            for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){const nr=r+dr,nc=c+dc;if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS&&board[nr][nc]===-1)cnt++;}
            board[r][c]=cnt;
        }
    }

    function reveal(r, c) {
        if (r<0||r>=ROWS||c<0||c>=COLS||revealed[r][c]||flagged[r][c]) return;
        revealed[r][c]=true;
        if (board[r][c]===0) for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++) reveal(r+dr,c+dc);
    }

    function checkWin() {
        let unrev=0;
        for(let r=0;r<ROWS;r++) for(let c=0;c<COLS;c++) if(!revealed[r][c]&&board[r][c]!==-1) unrev++;
        return unrev===0;
    }

    const wrap = el('div'); wrap.style.cssText = 'display:flex;flex-direction:column;height:100%;background:#c0c0c0;font-family:Tahoma,sans-serif;user-select:none;';

    // Top bar
    const topBar = el('div');
    topBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:6px 8px;background:#c0c0c0;border-bottom:2px solid #808080;border-top:2px solid white;border-left:2px solid white;border-right:2px solid #808080;margin:6px;';

    const mineCount = el('div');
    mineCount.style.cssText = 'background:#000;color:#f00;font-family:"Courier New",monospace;font-size:18px;font-weight:bold;padding:2px 6px;min-width:40px;text-align:center;border:2px inset #808080;';
    mineCount.textContent = '010';

    const faceBtn = el('button');
    faceBtn.style.cssText = 'width:28px;height:28px;font-size:16px;border:2px outset #c0c0c0;background:#c0c0c0;cursor:pointer;display:flex;align-items:center;justify-content:center;';
    faceBtn.textContent = '🙂';

    const timerEl = el('div');
    timerEl.style.cssText = 'background:#000;color:#f00;font-family:"Courier New",monospace;font-size:18px;font-weight:bold;padding:2px 6px;min-width:40px;text-align:center;border:2px inset #808080;';
    timerEl.textContent = '000';

    topBar.append(mineCount, faceBtn, timerEl);

    // Grid
    const grid = el('div');
    grid.style.cssText = `display:grid;grid-template-columns:repeat(${COLS},22px);gap:0;border:3px inset #808080;margin:0 6px 6px;`;

    function renderGrid() {
        grid.innerHTML = '';
        mineCount.textContent = String(minesLeft).padStart(3,'0');
        for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) {
            const cell = el('div');
            cell.style.cssText = 'width:22px;height:22px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:bold;cursor:pointer;box-sizing:border-box;';
            if (!revealed[r][c]) {
                cell.style.cssText += 'background:#c0c0c0;border:2px outset #c0c0c0;';
                cell.textContent = flagged[r][c] ? '🚩' : '';
            } else if (board[r][c]===-1) {
                cell.style.cssText += 'background:#f00;border:1px solid #808080;';
                cell.textContent = '💣';
            } else {
                cell.style.cssText += 'background:#c0c0c0;border:1px solid #808080;';
                const colors=['','#0000f0','#008000','#f00000','#000080','#800000','#008080','#000000','#808080'];
                if (board[r][c]>0){cell.textContent=board[r][c];cell.style.color=colors[board[r][c]];}
            }
            const rr=r,cc=c;
            cell.addEventListener('click',()=>{
                if(gameOver||gameWon||flagged[rr][cc]) return;
                if(firstClick){firstClick=false;placeMines(rr,cc);timerInterval=setInterval(()=>{seconds=Math.min(999,seconds+1);timerEl.textContent=String(seconds).padStart(3,'0');},1000);}
                if(board[rr][cc]===-1){revealed[rr][cc]=true;gameOver=true;clearInterval(timerInterval);faceBtn.textContent='😵';for(let r2=0;r2<ROWS;r2++)for(let c2=0;c2<COLS;c2++)if(board[r2][c2]===-1)revealed[r2][c2]=true;}
                else{reveal(rr,cc);if(checkWin()){gameWon=true;clearInterval(timerInterval);faceBtn.textContent='😎';showNowPlayingToast('Minesweeper','You win! 😎','info');}}
                renderGrid();
            });
            cell.addEventListener('contextmenu',(e)=>{
                e.preventDefault();e.stopPropagation();
                if(gameOver||gameWon||revealed[rr][cc]) return;
                flagged[rr][cc]=!flagged[rr][cc];minesLeft+=flagged[rr][cc]?-1:1;renderGrid();
            });
            grid.appendChild(cell);
        }
    }

    faceBtn.addEventListener('click',()=>{clearInterval(timerInterval);initBoard();renderGrid();faceBtn.textContent='🙂';timerEl.textContent='000';});

    wrap.append(topBar, grid);
    initBoard(); renderGrid();

    const winObj = createWindow({ id:'minesweeper', title:'Minesweeper', width:230, height:290, iconType:'info', content:wrap });
    winObj.el.querySelector('.xp-btn-close').addEventListener('click',()=>clearInterval(timerInterval),{once:true});
    return winObj;
}


// ── Solitaire ──────────────────────────────────────────────────────────────────
function openSolitaire() {
    const SUITS=['♠','♥','♦','♣'], VALS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
    const isRed = s => s==='♥'||s==='♦';

    function makeDeck(){const d=[];for(const s of SUITS)for(const v of VALS)d.push({s,v,face:false});return d;}
    function shuffle(d){for(let i=d.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[d[i],d[j]]=[d[j],d[i]];}return d;}
    function cardVal(v){return VALS.indexOf(v);}

    let deck,tableau,foundations,stock,waste;
    function deal(){
        deck=shuffle(makeDeck());
        tableau=Array.from({length:7},()=>[]);
        foundations=Array.from({length:4},()=>[]);
        stock=[];waste=[];
        let i=0;
        for(let col=0;col<7;col++){for(let row=0;row<=col;row++){const c=deck[i++];c.face=(row===col);tableau[col].push(c);}}
        while(i<deck.length){deck[i].face=false;stock.push(deck[i++]);}
    }

    const wrap=el('div');wrap.style.cssText='display:flex;flex-direction:column;height:100%;background:#008000;padding:6px;gap:4px;user-select:none;font-family:Arial,sans-serif;overflow:hidden;';

    let dragInfo=null;

    function cardHTML(c,small){
        if(!c) return '';
        const col=isRed(c.s)?'#cc0000':'#000';
        if(!c.face) return `<div style="width:${small?28:36}px;height:${small?40:52}px;background:linear-gradient(135deg,#1a3a8a,#2255cc);border-radius:3px;border:1px solid rgba(255,255,255,0.3);box-shadow:1px 1px 3px rgba(0,0,0,0.4);"></div>`;
        return `<div style="width:${small?28:36}px;height:${small?40:52}px;background:white;border-radius:3px;border:1px solid #999;box-shadow:1px 1px 3px rgba(0,0,0,0.3);display:flex;flex-direction:column;justify-content:space-between;padding:2px;box-sizing:border-box;cursor:grab;">
            <div style="font-size:${small?8:10}px;font-weight:bold;color:${col};line-height:1;">${c.v}<br>${c.s}</div>
            <div style="font-size:${small?10:14}px;color:${col};text-align:center;line-height:1;">${c.s}</div>
        </div>`;
    }

    function render(){
        wrap.innerHTML='';
        // Top row
        const top=el('div');top.style.cssText='display:flex;gap:4px;align-items:flex-start;';
        // Stock
        const stockEl=el('div');stockEl.style.cssText='width:38px;height:54px;border-radius:3px;border:1px dashed rgba(255,255,255,0.3);display:flex;align-items:center;justify-content:center;cursor:pointer;';
        if(stock.length){stockEl.innerHTML=cardHTML({s:'♠',v:'A',face:false},false);}
        else{stockEl.innerHTML='<div style="color:rgba(255,255,255,0.3);font-size:18px;">↺</div>';}
        stockEl.addEventListener('click',()=>{
            if(stock.length===0){while(waste.length){const c=waste.pop();c.face=false;stock.push(c);}render();return;}
            const c=stock.pop();c.face=true;waste.push(c);render();
        });
        // Waste
        const wasteEl=el('div');wasteEl.style.cssText='width:38px;height:54px;';
        if(waste.length){
            const c=waste[waste.length-1];
            wasteEl.innerHTML=cardHTML(c,false);
            wasteEl.addEventListener('click',()=>{
                // Try auto-place to foundation
                const card=waste[waste.length-1];
                for(let fi=0;fi<4;fi++){
                    const f=foundations[fi];
                    if(card.v==='A'&&f.length===0){f.push(waste.pop());render();return;}
                    if(f.length>0&&f[f.length-1].s===card.s&&cardVal(card.v)===cardVal(f[f.length-1].v)+1){f.push(waste.pop());render();return;}
                }
            });
        }
        // Spacer
        const sp=el('div');sp.style.cssText='flex:1;';
        // Foundations
        const fRow=el('div');fRow.style.cssText='display:flex;gap:4px;';
        foundations.forEach((f,fi)=>{
            const fd=el('div');fd.style.cssText='width:38px;height:54px;border-radius:3px;border:1px dashed rgba(255,255,255,0.4);display:flex;align-items:center;justify-content:center;';
            fd.innerHTML=f.length?cardHTML(f[f.length-1],false):`<div style="color:rgba(255,255,255,0.2);font-size:16px;">${SUITS[fi]}</div>`;
            fRow.appendChild(fd);
        });
        top.append(stockEl,wasteEl,sp,fRow);
        // Tableau
        const tab=el('div');tab.style.cssText='display:flex;gap:4px;flex:1;align-items:flex-start;';
        tableau.forEach((col,ci)=>{
            const colEl=el('div');colEl.style.cssText='width:38px;min-height:54px;position:relative;';
            if(col.length===0){colEl.style.cssText+='border:1px dashed rgba(255,255,255,0.2);border-radius:3px;';}
            col.forEach((c,ri)=>{
                const cEl=el('div');cEl.style.cssText=`position:absolute;top:${ri*16}px;left:0;`;
                cEl.innerHTML=cardHTML(c,false);
                if(c.face&&ri===col.length-1){
                    cEl.addEventListener('click',()=>{
                        // Auto-place to foundation
                        for(let fi=0;fi<4;fi++){
                            const f=foundations[fi];
                            if(c.v==='A'&&f.length===0){f.push(col.pop());if(col.length&&!col[col.length-1].face)col[col.length-1].face=true;render();return;}
                            if(f.length>0&&f[f.length-1].s===c.s&&cardVal(c.v)===cardVal(f[f.length-1].v)+1){f.push(col.pop());if(col.length&&!col[col.length-1].face)col[col.length-1].face=true;render();return;}
                        }
                    });
                } else if(!c.face&&ri===col.length-1){
                    cEl.addEventListener('click',()=>{c.face=true;render();});
                }
                colEl.appendChild(cEl);
            });
            colEl.style.height=Math.max(54,col.length*16+38)+'px';
            tab.appendChild(colEl);
        });
        wrap.append(top,tab);
        // Check win
        if(foundations.every(f=>f.length===13)){showNowPlayingToast('Solitaire','You win! 🃏','info');}
    }

    deal();render();
    return createWindow({id:'solitaire',title:'Solitaire',width:310,height:420,iconType:'folder',content:wrap});
}


// ── MS Paint ───────────────────────────────────────────────────────────────────
function openPaint() {
    const wrap=el('div');wrap.style.cssText='display:flex;flex-direction:column;height:100%;background:#c0c0c0;';
    const menubar=el('div','xp-menubar');
    ['File','Edit','View','Image','Colors','Help'].forEach(lbl=>{const i=el('span','xp-menubar-item');i.textContent=lbl;menubar.appendChild(i);});

    // Toolbar
    const toolbar=el('div');toolbar.style.cssText='display:flex;gap:2px;padding:3px;background:#c0c0c0;border-bottom:1px solid #808080;flex-wrap:wrap;align-items:center;';
    const tools=[
        {id:'pencil',icon:'✏️',label:'Pencil'},
        {id:'brush',icon:'🖌️',label:'Brush'},
        {id:'eraser',icon:'⬜',label:'Eraser'},
        {id:'fill',icon:'🪣',label:'Fill'},
        {id:'line',icon:'╱',label:'Line'},
        {id:'rect',icon:'▭',label:'Rectangle'},
        {id:'ellipse',icon:'⬭',label:'Ellipse'},
        {id:'text',icon:'A',label:'Text'},
    ];
    let currentTool='pencil', currentColor='#000000', bgColor='#ffffff', brushSize=2;
    const toolBtns={};
    tools.forEach(t=>{
        const btn=el('button');
        btn.style.cssText='width:28px;height:28px;background:#c0c0c0;border:2px outset #c0c0c0;cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;';
        btn.title=t.label;btn.textContent=t.icon;
        btn.addEventListener('click',()=>{currentTool=t.id;Object.values(toolBtns).forEach(b=>b.style.border='2px outset #c0c0c0');btn.style.border='2px inset #808080';});
        toolBtns[t.id]=btn;toolbar.appendChild(btn);
    });
    toolBtns['pencil'].style.border='2px inset #808080';

    // Size picker
    const sep=el('div');sep.style.cssText='width:1px;height:24px;background:#808080;margin:0 4px;';
    toolbar.appendChild(sep);
    [1,2,4,8].forEach(s=>{
        const btn=el('button');btn.style.cssText='width:28px;height:28px;background:#c0c0c0;border:2px outset #c0c0c0;cursor:pointer;display:flex;align-items:center;justify-content:center;';
        btn.innerHTML=`<div style="width:${Math.min(s*2,20)}px;height:${Math.min(s*2,20)}px;background:#000;border-radius:${s>2?'50%':'0'};"></div>`;
        btn.title=`Size ${s}`;btn.addEventListener('click',()=>{brushSize=s;});
        toolbar.appendChild(btn);
    });

    // Color picker
    const sep2=el('div');sep2.style.cssText='width:1px;height:24px;background:#808080;margin:0 4px;';
    toolbar.appendChild(sep2);
    const colorInput=el('input');colorInput.type='color';colorInput.value='#000000';
    colorInput.style.cssText='width:28px;height:28px;border:2px outset #c0c0c0;cursor:pointer;padding:0;';
    colorInput.addEventListener('input',()=>currentColor=colorInput.value);
    toolbar.appendChild(colorInput);

    // Canvas area
    const canvasWrap=el('div');canvasWrap.style.cssText='flex:1;overflow:auto;background:#808080;display:flex;align-items:flex-start;justify-content:flex-start;padding:4px;';
    const canvas=document.createElement('canvas');
    canvas.width=500;canvas.height=380;
    canvas.style.cssText='cursor:crosshair;display:block;border:2px inset #808080;';
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
    canvasWrap.appendChild(canvas);

    let drawing=false,lastX=0,lastY=0,startX=0,startY=0,snapshot=null;

    function getPos(e){const r=canvas.getBoundingClientRect();return{x:Math.round(e.clientX-r.left),y:Math.round(e.clientY-r.top)};}

    canvas.addEventListener('mousedown',e=>{
        drawing=true;const p=getPos(e);lastX=p.x;lastY=p.y;startX=p.x;startY=p.y;
        if(currentTool==='fill'){floodFill(p.x,p.y,currentColor);return;}
        if(['line','rect','ellipse'].includes(currentTool)){snapshot=ctx.getImageData(0,0,canvas.width,canvas.height);}
        ctx.beginPath();ctx.moveTo(p.x,p.y);
    });
    canvas.addEventListener('mousemove',e=>{
        if(!drawing) return;
        const p=getPos(e);
        if(currentTool==='pencil'||currentTool==='brush'){
            ctx.strokeStyle=currentColor;ctx.lineWidth=brushSize;ctx.lineCap='round';ctx.lineJoin='round';
            ctx.lineTo(p.x,p.y);ctx.stroke();ctx.beginPath();ctx.moveTo(p.x,p.y);
        } else if(currentTool==='eraser'){
            ctx.fillStyle='#ffffff';ctx.fillRect(p.x-brushSize*2,p.y-brushSize*2,brushSize*4,brushSize*4);
        } else if(currentTool==='line'&&snapshot){
            ctx.putImageData(snapshot,0,0);
            ctx.strokeStyle=currentColor;ctx.lineWidth=brushSize;
            ctx.beginPath();ctx.moveTo(startX,startY);ctx.lineTo(p.x,p.y);ctx.stroke();
        } else if(currentTool==='rect'&&snapshot){
            ctx.putImageData(snapshot,0,0);
            ctx.strokeStyle=currentColor;ctx.lineWidth=brushSize;
            ctx.strokeRect(startX,startY,p.x-startX,p.y-startY);
        } else if(currentTool==='ellipse'&&snapshot){
            ctx.putImageData(snapshot,0,0);
            ctx.strokeStyle=currentColor;ctx.lineWidth=brushSize;
            ctx.beginPath();ctx.ellipse(startX+(p.x-startX)/2,startY+(p.y-startY)/2,Math.abs(p.x-startX)/2,Math.abs(p.y-startY)/2,0,0,Math.PI*2);ctx.stroke();
        }
        lastX=p.x;lastY=p.y;
    });
    canvas.addEventListener('mouseup',()=>{drawing=false;snapshot=null;});
    canvas.addEventListener('mouseleave',()=>{if(drawing){drawing=false;snapshot=null;}});

    function floodFill(x,y,fillColor){
        const imageData=ctx.getImageData(0,0,canvas.width,canvas.height);
        const data=imageData.data;
        const idx=(y*canvas.width+x)*4;
        const tr=data[idx],tg=data[idx+1],tb=data[idx+2];
        const fc=parseInt(fillColor.slice(1),16);
        const fr=(fc>>16)&255,fg=(fc>>8)&255,fb=fc&255;
        if(tr===fr&&tg===fg&&tb===fb) return;
        const stack=[[x,y]];
        while(stack.length){
            const [cx,cy]=stack.pop();
            if(cx<0||cx>=canvas.width||cy<0||cy>=canvas.height) continue;
            const i=(cy*canvas.width+cx)*4;
            if(data[i]!==tr||data[i+1]!==tg||data[i+2]!==tb) continue;
            data[i]=fr;data[i+1]=fg;data[i+2]=fb;data[i+3]=255;
            stack.push([cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]);
        }
        ctx.putImageData(imageData,0,0);
    }

    // Status bar
    const statusbar=el('div','xp-statusbar');
    const posPanel=el('div','xp-statusbar-panel');posPanel.style.minWidth='100px';
    canvas.addEventListener('mousemove',e=>{const p=getPos(e);posPanel.textContent=p.x+', '+p.y;});
    statusbar.appendChild(posPanel);

    wrap.append(menubar,toolbar,canvasWrap,statusbar);
    return createWindow({id:'paint',title:'Untitled - Paint',width:560,height:460,iconType:'folder',content:wrap});
}


// ── Screensaver ────────────────────────────────────────────────────────────────
let _ssTimer=null, _ssActive=false;

function _resetScreensaverTimer() {
    clearTimeout(_ssTimer);
    if(_ssActive) return;
    _ssTimer=setTimeout(startScreensaver, 2*60*1000); // 2 minutes idle
}

function startScreensaver() {
    if(_ssActive) return;
    // Don't black out the desktop while someone is listening to music;
    // check again after another idle period.
    if (audio && !audio.paused) { _resetScreensaverTimer(); return; }
    _ssActive=true;

    const ss=el('div'); ss.id='screensaver';
    ss.style.cssText='position:fixed;inset:0;z-index:15000;background:#000;cursor:none;overflow:hidden;';

    // Bouncing DVD-style XP logo
    const logo=el('div'); logo.style.cssText='position:absolute;width:120px;text-align:center;';

    // XP flag
    const flag=el('div'); flag.style.cssText='position:relative;width:56px;height:56px;margin:0 auto 4px;';
    flag.innerHTML=`
        <div style="position:absolute;top:0;left:0;width:26px;height:26px;background:linear-gradient(135deg,#f44,#c00);border-radius:2px;"></div>
        <div style="position:absolute;top:0;right:0;width:26px;height:26px;background:linear-gradient(135deg,#4a4,#060);border-radius:2px;"></div>
        <div style="position:absolute;bottom:0;left:0;width:26px;height:26px;background:linear-gradient(135deg,#44f,#008);border-radius:2px;"></div>
        <div style="position:absolute;bottom:0;right:0;width:26px;height:26px;background:linear-gradient(135deg,#fa4,#a60);border-radius:2px;"></div>
    `;
    const logoText=el('div'); logoText.style.cssText='color:white;font-size:16px;font-family:Tahoma,sans-serif;';
    logoText.innerHTML='<b>KnoxiaOS</b>';
    logo.append(flag,logoText);
    ss.appendChild(logo);

    // Physics
    const W=()=>window.innerWidth, H=()=>window.innerHeight;
    let x=Math.random()*(W()-120), y=Math.random()*(H()-80);
    let vx=1.5+(Math.random()*1), vy=1.2+(Math.random()*1);
    const colors=['#f44','#4a4','#44f','#fa4','#1db954','#e91e8c','#00bcd4'];
    let colorIdx=0;

    function setColor(c){ flag.querySelectorAll('div').forEach(d=>d.style.filter=`hue-rotate(${Math.random()*360}deg)`); logoText.style.color=c; }
    setColor(colors[0]);

    let ssRAF;
    // Speeds above are tuned in pixels per 60 Hz frame; scale by real elapsed
    // time so the logo moves at the same speed on 120/144 Hz screens.
    let ssLast=performance.now();
    function animate(now=performance.now()){
        const step=Math.min((now-ssLast)/16.667, 3); ssLast=now;
        x+=vx*step; y+=vy*step;
        let bounced=false;
        if(x<=0){x=0;vx=Math.abs(vx);bounced=true;}
        if(x>=W()-120){x=W()-120;vx=-Math.abs(vx);bounced=true;}
        if(y<=0){y=0;vy=Math.abs(vy);bounced=true;}
        if(y>=H()-80){y=H()-80;vy=-Math.abs(vy);bounced=true;}
        if(bounced){colorIdx=(colorIdx+1)%colors.length;setColor(colors[colorIdx]);}
        logo.style.left=x+'px'; logo.style.top=y+'px';
        ssRAF=requestAnimationFrame(animate);
    }
    animate();

    // Click/key to dismiss
    function dismiss(){
        _ssActive=false;
        cancelAnimationFrame(ssRAF);
        ss.remove();
        // Drop whichever one-shot listeners didn't fire, so they can't
        // re-run dismiss later.
        document.removeEventListener('keydown',dismiss);
        document.removeEventListener('mousemove',dismiss);
        _resetScreensaverTimer();
    }
    ss.addEventListener('click',dismiss);
    document.addEventListener('keydown',dismiss,{once:true});
    document.addEventListener('mousemove',dismiss,{once:true});

    document.getElementById('os-layer')?.appendChild(ss);
}

function triggerShutdown() {
    if (audio) audio.pause();
    clearInterval(clockInterval);
    clearInterval(onlineCountInterval);
    clearTimeout(_ssTimer);
    document.getElementById('screensaver')?.remove();
    _ssActive = false;
    window.dispatchEvent(new CustomEvent('knoxiaos:shutdown'));
}

// ── Welcome popup ─────────────────────────────────────────────────────────────
function showWelcomePopup() {
    const desktop = document.getElementById('desktop');
    if (!desktop || document.getElementById('welcome-popup')) return;
    if (readCachedFlag(WELCOME_MESSAGE_CACHE_KEY)) return;
    if (window._knoxiaos_welcomed) return;
    window._knoxiaos_welcomed = true;
    writeCachedFlag(WELCOME_MESSAGE_CACHE_KEY);

    if (!document.getElementById('popup-kf')) {
        const s = document.createElement('style'); s.id = 'popup-kf';
        s.textContent = '@keyframes popup-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}@keyframes dot-bounce{0%,80%,100%{transform:translateY(0)}40%{transform:translateY(-4px)}}';
        document.head.appendChild(s);
    }

    const popup = el('div', 'xp-window');
    popup.id = 'welcome-popup';
    // z-index 1050 sits under app windows (they start at 1101) so the note
    // never covers something the visitor just opened.
    popup.style.cssText = 'position:absolute;bottom:10px;right:10px;width:260px;animation:popup-in 0.4s cubic-bezier(0.34,1.56,0.64,1);z-index:1050;';

    const tb = el('div', 'xp-titlebar');
    const ico = el('div', 'xp-titlebar-icon'); ico.appendChild(makeXPIcon('knox', 16));
    const title = el('div', 'xp-titlebar-title'); title.textContent = 'Personal message';
    const controls = el('div', 'xp-controls');
    const closeBtn = el('button', 'xp-btn xp-btn-close'); closeBtn.textContent = '✕';
    controls.appendChild(closeBtn);
    tb.append(ico, title, controls);

    const body = el('div', 'xp-window-body');
    body.style.cssText = 'padding:10px;background:white;display:flex;flex-direction:column;gap:8px;';

    const avatarRow = el('div');
    avatarRow.style.cssText = 'display:flex;align-items:center;gap:8px;';
    const avatar = el('div'); avatar.appendChild(makeXPIcon('knox', 28));
    const nameEl = el('div'); nameEl.style.cssText = 'font-size:12px;font-weight:bold;color:#000;';
    nameEl.textContent = 'Ramsey Knox';
    const onlineDot = el('div'); onlineDot.style.cssText = 'width:8px;height:8px;border-radius:50%;background:#00aa00;margin-left:auto;box-shadow:0 0 4px rgba(0,170,0,0.5);';
    avatarRow.append(avatar, nameEl, onlineDot);

    const divider = el('div'); divider.style.cssText = 'height:1px;background:#d4d0c8;';

    // Typing dots
    const typingRow = el('div');
    typingRow.style.cssText = 'display:flex;align-items:center;gap:3px;padding:4px 0;';
    for (let i = 0; i < 3; i++) {
        const dot = el('div');
        dot.style.cssText = `width:6px;height:6px;border-radius:50%;background:#888;animation:dot-bounce 1.2s ease-in-out infinite;animation-delay:${i*0.18}s;`;
        typingRow.appendChild(dot);
    }

    body.append(avatarRow, divider, typingRow);
    popup.append(tb, body);
    desktop.appendChild(popup);

    const dismissWelcome = () => {
        if (!popup.isConnected) return;
        popup.style.transition = 'opacity 0.2s';
        popup.style.opacity = '0';
        setTimeout(() => popup.remove(), 220);
    };
    closeBtn.addEventListener('click', dismissWelcome);

    // After dots, show message
    setTimeout(() => {
        typingRow.remove();
        const msgBox = el('div');
        msgBox.style.cssText = 'background:#e8f0f8;border:1px solid #c0d0e8;border-radius:3px;padding:7px 9px;font-size:11px;line-height:1.6;color:#000;animation:popup-in 0.3s ease;';
        msgBox.textContent = "You made it. This machine holds songs, unfinished files, recovered signals, and a few things that weren't meant to survive. Start wherever you want. — Ramsey";
        body.appendChild(msgBox);
        const hint = el('div'); hint.style.cssText = 'font-size:9px;color:#888;text-align:right;';
        hint.textContent = 'personal archive // session active';
        body.appendChild(hint);
        // Fade out on its own after the visitor has had time to read it.
        setTimeout(dismissWelcome, 30000);
    }, 2200);
}

// ── Lock Screen ───────────────────────────────────────────────────────────────
function showLockScreen(onUnlock) {
    if (!document.getElementById('lock-kf')) {
        const s = document.createElement('style'); s.id = 'lock-kf';
        s.textContent = `
            @keyframes lock-fadein  { from{opacity:0} to{opacity:1} }
            @keyframes lock-shake   {
                0%,100%{transform:translateX(0)}
                15%{transform:translateX(-8px)} 30%{transform:translateX(8px)}
                45%{transform:translateX(-5px)} 60%{transform:translateX(5px)}
                75%{transform:translateX(-3px)} 90%{transform:translateX(3px)}
            }
            @keyframes lock-light {
                0%   { transform: translateX(-120%) rotate(25deg); opacity:0; }
                10%  { opacity: 0.07; }
                50%  { opacity: 0.12; }
                90%  { opacity: 0.07; }
                100% { transform: translateX(220%) rotate(25deg); opacity:0; }
            }
            @keyframes lock-avatar-pulse {
                0%,100% { box-shadow: 0 0 0 3px rgba(255,255,255,0.5), 0 0 16px rgba(100,180,255,0.3); }
                50%     { box-shadow: 0 0 0 5px rgba(255,255,255,0.8), 0 0 28px rgba(100,180,255,0.6); }
            }
            @keyframes lock-card-in {
                from { opacity:0; transform:translateY(12px); }
                to   { opacity:1; transform:translateY(0); }
            }
            @keyframes lock-pwrow-in {
                from { opacity:0; transform:translateY(-4px); }
                to   { opacity:1; transform:translateY(0); }
            }
            @keyframes lock-capslock-in {
                from { opacity:0; transform:translateY(-4px); }
                to   { opacity:1; transform:translateY(0); }
            }
        `;
        document.head.appendChild(s);
    }

    // ── Root ─────────────────────────────────────────────────────────────
    const lock = el('div'); lock.id = 'lock-screen';
    lock.style.cssText = `
        position:fixed;inset:0;z-index:9999;
        font-family:Tahoma,Verdana,sans-serif;
        display:flex;flex-direction:column;
        animation:lock-fadein 0.7s ease;
        overflow:hidden;
    `;

    // ── Animated background ───────────────────────────────────────────────
    const bg = el('div');
    bg.style.cssText = `
        position:absolute;inset:0;
        background:linear-gradient(180deg,
            #1c5ab8 0%, #2268cc 12%, #1c58b8 28%,
            #1850b0 50%, #1244a0 72%, #0c3080 88%, #081e5a 100%
        );
    `;

    // Animated light sweep — subtle diagonal beam moving L→R
    const lightSweep = el('div');
    lightSweep.style.cssText = `
        position:absolute;top:-20%;left:0;
        width:35%;height:140%;
        background:linear-gradient(90deg,
            transparent 0%,
            rgba(255,255,255,0.06) 40%,
            rgba(255,255,255,0.12) 50%,
            rgba(255,255,255,0.06) 60%,
            transparent 100%
        );
        transform:rotate(25deg);
        animation:lock-light 6s ease-in-out infinite;
        pointer-events:none;
    `;
    bg.appendChild(lightSweep);

    // Second slower sweep
    const lightSweep2 = el('div');
    lightSweep2.style.cssText = `
        position:absolute;top:-20%;left:0;
        width:20%;height:140%;
        background:linear-gradient(90deg,
            transparent 0%,
            rgba(255,255,255,0.04) 50%,
            transparent 100%
        );
        transform:rotate(25deg);
        animation:lock-light 9s ease-in-out 3s infinite;
        pointer-events:none;
    `;
    bg.appendChild(lightSweep2);
    lock.appendChild(bg);

    // ── Top bar ───────────────────────────────────────────────────────────
    const topBar = el('div');
    topBar.style.cssText = `
        position:relative;z-index:2;
        height:58px;
        background:linear-gradient(180deg,
            rgba(255,255,255,0.18) 0%,
            rgba(255,255,255,0.08) 60%,
            rgba(255,255,255,0.04) 100%
        );
        border-bottom:1px solid rgba(255,255,255,0.18);
        box-shadow:0 1px 0 rgba(0,0,0,0.2);
        display:flex;align-items:center;padding:0 44px;gap:14px;
    `;

    // Windows flag
    const topFlag = el('div');
    topFlag.style.cssText = 'position:relative;width:30px;height:30px;flex-shrink:0;';
    topFlag.innerHTML = `
        <div style="position:absolute;top:0;left:0;width:14px;height:14px;background:linear-gradient(135deg,#ff6644,#cc1100);border-radius:2px 0 0 0;"></div>
        <div style="position:absolute;top:0;right:0;width:14px;height:14px;background:linear-gradient(135deg,#55bb44,#226611);border-radius:0 2px 0 0;"></div>
        <div style="position:absolute;bottom:0;left:0;width:14px;height:14px;background:linear-gradient(135deg,#5588ff,#1133cc);border-radius:0 0 0 2px;"></div>
        <div style="position:absolute;bottom:0;right:0;width:14px;height:14px;background:linear-gradient(135deg,#ffcc44,#cc7700);border-radius:0 0 2px 0;"></div>
    `;

    const topTitle = el('div');
    topTitle.style.cssText = 'color:white;font-size:22px;letter-spacing:0.02em;line-height:1;text-shadow:0 1px 4px rgba(0,0,0,0.3);';
    topTitle.innerHTML = '<span style="font-weight:bold;">Windows</span><span style="font-style:italic;font-weight:300;margin-left:6px;">XP</span>';

    const topTagline = el('div');
    topTagline.style.cssText = `
        color:rgba(255,255,255,0.65);font-size:11px;
        margin-left:auto;font-style:italic;letter-spacing:0.06em;
        text-shadow:0 1px 2px rgba(0,0,0,0.3);
    `;
    topTagline.textContent = 'KnoxiaOS Edition';
    topBar.append(topFlag, topTitle, topTagline);

    // ── Middle ────────────────────────────────────────────────────────────
    const middle = el('div');
    middle.style.cssText = `
        position:relative;z-index:2;flex:1;
        display:flex;flex-direction:column;align-items:center;
        justify-content:center;padding:24px;gap:0;
    `;

    const prompt = el('div');
    prompt.style.cssText = `
        color:white;font-size:14px;font-weight:bold;
        margin-bottom:28px;text-align:center;
        text-shadow:0 1px 4px rgba(0,0,0,0.5);
        letter-spacing:0.04em;
    `;
    prompt.textContent = 'To begin, click your user name';

    // Divider with gradient fade
    const mkDiv = () => {
        const d = el('div');
        d.style.cssText = `
            width:460px;height:1px;
            background:linear-gradient(90deg,
                transparent, rgba(255,255,255,0.35) 20%,
                rgba(255,255,255,0.35) 80%, transparent
            );
        `;
        return d;
    };

    // ── Frosted glass card ────────────────────────────────────────────────
    const glass = el('div');
    glass.style.cssText = `
        width:460px;margin:16px 0;padding:20px 24px;
        background:rgba(255,255,255,0.08);
        border:1px solid rgba(255,255,255,0.2);
        border-radius:6px;
        box-shadow:
            0 4px 24px rgba(0,0,0,0.3),
            inset 0 1px 0 rgba(255,255,255,0.25),
            inset 0 -1px 0 rgba(0,0,0,0.15);
        backdrop-filter:blur(12px);
        -webkit-backdrop-filter:blur(12px);
        animation:lock-card-in 0.5s ease 0.2s both;
        display:flex;flex-direction:column;gap:0;
    `;

    // User row
    const userRow = el('div');
    userRow.style.cssText = `
        display:flex;align-items:center;gap:18px;
        cursor:pointer;padding:4px;border-radius:4px;
        transition:background 0.15s;
    `;

    // Avatar with glowing ring
    const avatarWrap = el('div');
    avatarWrap.style.cssText = 'position:relative;flex-shrink:0;';
    const avatar = el('div');
    avatar.style.cssText = `
        width:68px;height:68px;border-radius:5px;
        background-image:url('./icons/knox.png');
        background-size:cover;background-position:center;
        border:3px solid rgba(255,255,255,0.7);
        animation:lock-avatar-pulse 3s ease-in-out infinite;
    `;
    avatarWrap.appendChild(avatar);

    // User info
    const userInfo = el('div');
    userInfo.style.cssText = 'display:flex;flex-direction:column;gap:3px;flex:1;';
    const userName = el('div');
    userName.style.cssText = `
        color:white;font-size:17px;font-weight:bold;
        text-shadow:0 1px 4px rgba(0,0,0,0.5);
        letter-spacing:0.02em;
    `;
    userName.textContent = 'Ramsey Knox';
    const userSub = el('div');
    userSub.style.cssText = 'color:rgba(255,255,255,0.65);font-size:11px;letter-spacing:0.03em;';
    userSub.textContent = 'Administrator';
    userInfo.append(userName, userSub);

    // Arrow button
    const arrowBtn = el('div');
    arrowBtn.style.cssText = `
        width:34px;height:34px;border-radius:50%;flex-shrink:0;
        background:rgba(255,255,255,0.15);
        border:1px solid rgba(255,255,255,0.35);
        display:flex;align-items:center;justify-content:center;
        color:white;font-size:17px;
        transition:background 0.15s,border-color 0.15s,transform 0.1s;
        cursor:pointer;
    `;
    arrowBtn.textContent = '→';
    arrowBtn.addEventListener('mouseenter', () => {
        arrowBtn.style.background = 'rgba(255,255,255,0.3)';
        arrowBtn.style.transform  = 'scale(1.08)';
    });
    arrowBtn.addEventListener('mouseleave', () => {
        arrowBtn.style.background = 'rgba(255,255,255,0.15)';
        arrowBtn.style.transform  = 'scale(1)';
    });

    userRow.append(avatarWrap, userInfo, arrowBtn);

    // ── Password section (hidden initially) ──────────────────────────────
    const pwSection = el('div');
    pwSection.style.cssText = `
        display:none;flex-direction:column;gap:8px;
        padding:14px 0 4px 86px;
        animation:lock-pwrow-in 0.2s ease both;
    `;

    const pwLabel = el('div');
    pwLabel.style.cssText = 'color:rgba(255,255,255,0.85);font-size:11px;letter-spacing:0.03em;';
    pwLabel.textContent = 'Type your password:';

    const pwInputRow = el('div');
    pwInputRow.style.cssText = 'display:flex;gap:6px;align-items:center;';

    const pwInput = el('input'); pwInput.type = 'password'; pwInput.autocomplete = 'off';
    pwInput.style.cssText = `
        flex:1;height:26px;
        border:1px solid rgba(255,255,255,0.5);
        border-radius:3px;padding:0 8px;
        background:rgba(255,255,255,0.92);
        font-size:12px;font-family:Tahoma,sans-serif;
        outline:none;color:#000;
        box-shadow:inset 0 1px 3px rgba(0,0,0,0.2);
    `;
    pwInput.style.userSelect = 'text';

    const pwSubmit = el('button');
    pwSubmit.style.cssText = `
        width:30px;height:26px;border-radius:3px;
        background:linear-gradient(180deg,#f5f4f0,#d4d0c8);
        border:1px solid #aca899;cursor:pointer;font-size:15px;
        transition:background 0.1s;
        box-shadow:inset 0 1px 0 rgba(255,255,255,0.6);
    `;
    pwSubmit.textContent = '→';
    pwSubmit.addEventListener('mouseenter', () => pwSubmit.style.background = 'linear-gradient(180deg,#fff,#e0ddd5)');
    pwSubmit.addEventListener('mouseleave', () => pwSubmit.style.background = 'linear-gradient(180deg,#f5f4f0,#d4d0c8)');

    pwInputRow.append(pwInput, pwSubmit);

    // Caps Lock warning
    const capsWarn = el('div');
    capsWarn.style.cssText = `
        display:none;align-items:center;gap:5px;
        color:#ffe580;font-size:10px;
        animation:lock-capslock-in 0.2s ease;
    `;
    capsWarn.innerHTML = '⚠ Caps Lock is on';

    // Error message
    const pwErr = el('div');
    pwErr.style.cssText = 'color:#ffcc88;font-size:11px;min-height:16px;';

    pwSection.append(pwLabel, pwInputRow, capsWarn, pwErr);
    glass.append(userRow, pwSection);

    middle.append(prompt, mkDiv(), glass, mkDiv());

    // ── Bottom bar ────────────────────────────────────────────────────────
    const botBar = el('div');
    botBar.style.cssText = `
        position:relative;z-index:2;
        height:50px;
        background:linear-gradient(180deg,
            rgba(255,255,255,0.04) 0%,
            rgba(255,255,255,0.10) 100%
        );
        border-top:1px solid rgba(255,255,255,0.15);
        box-shadow:inset 0 1px 0 rgba(255,255,255,0.08);
        display:flex;align-items:center;
        justify-content:space-between;padding:0 44px;
    `;
    const botLeft = el('div');
    botLeft.style.cssText = 'color:rgba(255,255,255,0.55);font-size:11px;';
    botLeft.textContent = 'After you log on, you can add or change accounts.';

    // Turn Off Computer button
    const turnOffBtn = el('div');
    turnOffBtn.style.cssText = `
        display:flex;align-items:center;gap:6px;
        color:rgba(255,255,255,0.7);font-size:11px;cursor:pointer;
        padding:4px 10px;border-radius:3px;
        border:1px solid transparent;
        transition:all 0.15s;
    `;
    turnOffBtn.innerHTML = '<span style="font-size:14px;">⏻</span> Turn Off Computer';
    turnOffBtn.addEventListener('mouseenter', () => {
        turnOffBtn.style.background    = 'rgba(255,255,255,0.12)';
        turnOffBtn.style.borderColor   = 'rgba(255,255,255,0.3)';
        turnOffBtn.style.color         = 'white';
    });
    turnOffBtn.addEventListener('mouseleave', () => {
        turnOffBtn.style.background    = '';
        turnOffBtn.style.borderColor   = 'transparent';
        turnOffBtn.style.color         = 'rgba(255,255,255,0.7)';
    });
    turnOffBtn.addEventListener('click', () => showTurnOffDialog(lock));

    botBar.append(botLeft, turnOffBtn);

    lock.append(topBar, middle, botBar);
    document.body.appendChild(lock);

    // ── Interaction ───────────────────────────────────────────────────────
    let passwordVisible = false;

    function showPasswordRow() {
        if (passwordVisible) return;
        passwordVisible = true;
        userRow.style.background = 'rgba(255,255,255,0.08)';
        pwSection.style.display  = 'flex';
        requestAnimationFrame(() => pwInput.focus());
    }

    userRow.addEventListener('click', showPasswordRow);
    arrowBtn.addEventListener('click', (e) => { e.stopPropagation(); showPasswordRow(); });

    // Caps Lock detection
    pwInput.addEventListener('keyup', (e) => {
        const caps = e.getModifierState && e.getModifierState('CapsLock');
        capsWarn.style.display = caps ? 'flex' : 'none';
    });
    pwInput.addEventListener('keydown', (e) => {
        const caps = e.getModifierState && e.getModifierState('CapsLock');
        capsWarn.style.display = caps ? 'flex' : 'none';
    });

    function attempt() {
        if (_checkPassword(pwInput.value)) {
            lock.style.transition = 'opacity 0.5s ease';
            lock.style.opacity    = '0';
            setTimeout(() => { lock.remove(); onUnlock(); }, 500);
        } else {
            pwErr.textContent = 'The password is incorrect. Please try again.';
            pwInput.value     = '';
            glass.style.animation = 'none';
            requestAnimationFrame(() => { glass.style.animation = 'lock-shake 0.45s ease'; });
            setTimeout(() => { pwErr.textContent = ''; }, 2500);
            pwInput.focus();
        }
    }

    pwSubmit.addEventListener('click', attempt);
    pwInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.stopPropagation(); attempt(); }
    });
}

// ── Turn Off Computer dialog (XP style) ──────────────────────────────────────
function showTurnOffDialog(lockEl) {
    const overlay = el('div');
    overlay.style.cssText = `
        position:fixed;inset:0;z-index:10000;
        display:flex;align-items:center;justify-content:center;
        background:rgba(0,0,0,0.5);
        font-family:Tahoma,Verdana,sans-serif;
        animation:lock-fadein 0.2s ease;
    `;

    const dialog = el('div');
    dialog.style.cssText = `
        width:380px;
        background:linear-gradient(180deg,#1a4fa8,#1040a0);
        border:1px solid rgba(255,255,255,0.3);
        border-radius:8px;overflow:hidden;
        box-shadow:0 8px 32px rgba(0,0,0,0.6),0 0 0 1px rgba(0,0,60,0.5);
    `;

    // Dialog header
    const dHeader = el('div');
    dHeader.style.cssText = `
        height:42px;
        background:linear-gradient(180deg,rgba(255,255,255,0.2),rgba(255,255,255,0.08));
        border-bottom:1px solid rgba(255,255,255,0.15);
        display:flex;align-items:center;justify-content:center;
        color:white;font-size:13px;font-weight:bold;
        text-shadow:0 1px 2px rgba(0,0,0,0.4);
        letter-spacing:0.04em;
    `;
    dHeader.textContent = 'Turn off computer';

    // Buttons row
    const dBtns = el('div');
    dBtns.style.cssText = `
        display:flex;align-items:center;justify-content:center;
        gap:20px;padding:28px 20px;
    `;

    const mkTurnOffBtn = (icon, label, color, action) => {
        const wrap = el('div');
        wrap.style.cssText = `
            display:flex;flex-direction:column;align-items:center;gap:10px;
            cursor:pointer;padding:10px 14px;border-radius:6px;
            border:2px solid transparent;
            transition:background 0.15s,border-color 0.15s;
        `;
        wrap.addEventListener('mouseenter', () => {
            wrap.style.background   = 'rgba(255,255,255,0.12)';
            wrap.style.borderColor  = 'rgba(255,255,255,0.3)';
        });
        wrap.addEventListener('mouseleave', () => {
            wrap.style.background   = '';
            wrap.style.borderColor  = 'transparent';
        });

        const btn = el('div');
        btn.style.cssText = `
            width:52px;height:52px;border-radius:50%;
            background:radial-gradient(circle at 40% 35%,${color[0]},${color[1]});
            border:2px solid rgba(255,255,255,0.4);
            box-shadow:0 4px 12px rgba(0,0,0,0.4),inset 0 1px 0 rgba(255,255,255,0.5);
            display:flex;align-items:center;justify-content:center;
            font-size:22px;
        `;
        btn.textContent = icon;

        const lbl = el('div');
        lbl.style.cssText = 'color:white;font-size:11px;font-weight:bold;text-shadow:0 1px 2px rgba(0,0,0,0.4);text-align:center;';
        lbl.textContent = label;

        wrap.append(btn, lbl);
        wrap.addEventListener('click', action);
        return wrap;
    };

    dBtns.append(
        mkTurnOffBtn('💤', 'Stand By', ['#6699ff','#2244cc'], () => { overlay.remove(); }),
        mkTurnOffBtn('⏻',  'Turn Off', ['#ff6644','#cc2200'], () => {
            overlay.remove();
            if (lockEl) {
                lockEl.style.transition = 'opacity 0.5s';
                lockEl.style.opacity    = '0';
                setTimeout(() => lockEl.remove(), 500);
            }
        }),
        mkTurnOffBtn('🔄', 'Restart',  ['#66cc66','#228822'], () => { overlay.remove(); })
    );

    // Cancel button
    const dCancel = el('div');
    dCancel.style.cssText = `
        display:flex;justify-content:center;padding:0 20px 20px;
    `;
    const cancelBtn = el('button');
    cancelBtn.style.cssText = `
        padding:4px 24px;
        background:linear-gradient(180deg,rgba(255,255,255,0.15),rgba(255,255,255,0.05));
        border:1px solid rgba(255,255,255,0.3);border-radius:3px;
        color:white;font-size:11px;font-family:Tahoma,sans-serif;
        cursor:pointer;transition:background 0.15s;
    `;
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('mouseenter', () => cancelBtn.style.background = 'rgba(255,255,255,0.2)');
    cancelBtn.addEventListener('mouseleave', () => cancelBtn.style.background = 'linear-gradient(180deg,rgba(255,255,255,0.15),rgba(255,255,255,0.05))');
    cancelBtn.addEventListener('click', () => overlay.remove());
    dCancel.appendChild(cancelBtn);

    dialog.append(dHeader, dBtns, dCancel);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    // Close on backdrop click
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
}


// ── Init ──────────────────────────────────────────────────────────────────────
function showRecoveredSignalToast() {
    recoveredSignalNoticePending = false;
    document.getElementById('recovered-signal-toast')?.remove();

    const toast = el('div');
    toast.id = 'recovered-signal-toast';
    toast.style.cssText = `
        position:fixed;bottom:38px;right:6px;z-index:8950;width:250px;
        background:linear-gradient(180deg,#fffef0,#dcecff);
        border:1px solid #1b5aaa;border-radius:7px 7px 0 0;
        box-shadow:0 -3px 14px rgba(0,0,0,.42);padding:9px 10px;
        display:flex;align-items:flex-start;gap:9px;color:#16345d;
        font-family:Tahoma,Verdana,sans-serif;cursor:pointer;
        animation:toast-in .25s ease;
    `;
    const ico = el('div');
    ico.appendChild(makeXPIcon('folder', 28));
    const copy = el('div');
    copy.style.cssText = 'flex:1;min-width:0;';
    const title = el('div');
    title.style.cssText = 'font-size:11px;font-weight:bold;color:#124a9a;margin-bottom:3px;';
    title.textContent = 'New archive data recovered';
    const detail = el('div');
    detail.style.cssText = 'font-size:10px;line-height:1.35;color:#28466a;';
    detail.textContent = 'KNOX-01 transmission saved to Recovered Signals.';
    copy.append(title, detail);
    const close = el('button');
    close.textContent = '×';
    close.style.cssText = 'border:0;background:none;color:#496789;font:bold 14px Tahoma;cursor:pointer;padding:0 2px;';
    close.addEventListener('click', (event) => { event.stopPropagation(); toast.remove(); });
    toast.append(ico, copy, close);
    toast.addEventListener('click', () => {
        toast.remove();
        openExplorer('My Documents/Recovered Signals');
    });
    document.getElementById('os-layer')?.appendChild(toast);

    setTimeout(() => {
        if (!toast.isConnected) return;
        toast.style.animation = 'toast-out .3s ease forwards';
        setTimeout(() => toast.remove(), 300);
    }, 9000);
}

function showRecoveredFragmentToast() {
    recoveredFragmentNoticePending = false;
    showRecoveredSignalToast();
    const toast = document.getElementById('recovered-signal-toast');
    if (!toast) return;
    const copy = toast.children[1];
    if (copy?.children[0]) copy.children[0].textContent = 'Visual fragment recovered';
    if (copy?.children[1]) copy.children[1].textContent = 'Bliss at Night unlocked in My Pictures.';
}

function initOS() {
    if (MAINTENANCE_MODE) {
        showLockScreen(bootDesktop);
    } else {
        bootDesktop();
    }
}

function bootDesktop() {
    windows = [];
    focusedId = null;
    nextZ = 1100;
    dragState = null;
    window._knoxiaos_welcomed = false; // session guard; persistent cache prevents repeat boots
    buildTaskbar();
    buildStartMenu();
    buildDesktopIcons();
    applyDesktopWallpaper(getSelectedWallpaper(), false);
    applyAccessibilitySettings();
    startClock();
    attachGlobalEvents();
    if (!audio && playlist.length > 0) loadTrack(0);
    setTimeout(showWelcomePopup, 2200);
    if (recoveredSignalNoticePending) setTimeout(showRecoveredSignalToast, 3400);
    if (recoveredFragmentNoticePending) setTimeout(showRecoveredFragmentToast, 4600);
    // Screensaver — starts after 2 min idle
    _resetScreensaverTimer();
    if (!screensaverActivityAttached) {
        screensaverActivityAttached = true;
        ['mousemove','keydown','click','contextmenu','touchstart'].forEach(ev =>
            document.addEventListener(ev, _resetScreensaverTimer)
        );
    }
}

window.KnoxiaOS = { init: initOS };


// POLISH ADDITIONS
// ══════════════════════════════════════════════════════════════════════════════

// ── Window resize ─────────────────────────────────────────────────────────────
function makeResizable(win, winObj) {
    const MIN_W = 220, MIN_H = 120;
    const EDGE  = 6; // px from edge that counts as resize zone

    let resizing = false;
    let resizeDir = '';
    let resizeStart = {};

    win.addEventListener('mousemove', (e) => {
        if (resizing || winObj.maximized) return;
        const r  = win.getBoundingClientRect();
        const rx = e.clientX - r.left;
        const ry = e.clientY - r.top;
        const onL = rx < EDGE;
        const onR = rx > r.width  - EDGE;
        const onT = ry < EDGE;
        const onB = ry > r.height - EDGE;

        if      (onL && onT) win.style.cursor = 'nw-resize';
        else if (onR && onT) win.style.cursor = 'ne-resize';
        else if (onL && onB) win.style.cursor = 'sw-resize';
        else if (onR && onB) win.style.cursor = 'se-resize';
        else if (onL)        win.style.cursor = 'w-resize';
        else if (onR)        win.style.cursor = 'e-resize';
        else if (onT)        win.style.cursor = 'n-resize';
        else if (onB)        win.style.cursor = 's-resize';
        else                 win.style.cursor = '';
    });

    win.addEventListener('mousedown', (e) => {
        if (winObj.maximized) return;
        const r  = win.getBoundingClientRect();
        const rx = e.clientX - r.left;
        const ry = e.clientY - r.top;
        const onL = rx < EDGE;
        const onR = rx > r.width  - EDGE;
        const onT = ry < EDGE;
        const onB = ry > r.height - EDGE;

        if (!onL && !onR && !onT && !onB) return;
        e.preventDefault();
        e.stopPropagation();
        resizing   = true;
        resizeDir  = (onT?'n':'') + (onB?'s':'') + (onL?'w':'') + (onR?'e':'');
        resizeStart = {
            mouseX: e.clientX, mouseY: e.clientY,
            x: r.left, y: r.top,
            w: r.width, h: r.height,
        };
        window._resizeWin    = win;
        window._resizeObj    = winObj;
        window._resizeDir    = resizeDir;
        window._resizeStart  = resizeStart;
        window._resizing     = true;
        window._resizeMinW   = MIN_W;
        window._resizeMinH   = MIN_H;
    });

    win.addEventListener('mouseleave', () => {
        if (!resizing) win.style.cursor = '';
    });
}

// Attach resize mousemove/mouseup to document once
(function attachResizeListeners() {
    document.addEventListener('mousemove', (e) => {
        if (!window._resizing) return;
        const s   = window._resizeStart;
        const dir = window._resizeDir;
        const win = window._resizeWin;
        const desktop = document.getElementById('desktop');
        if (!desktop || !win) return;
        const dr  = desktop.getBoundingClientRect();
        const dx  = e.clientX - s.mouseX;
        const dy  = e.clientY - s.mouseY;

        let nx = s.x - dr.left;
        let ny = s.y - dr.top;
        let nw = s.w;
        let nh = s.h;

        if (dir.includes('e')) nw = Math.max(window._resizeMinW, s.w + dx);
        if (dir.includes('s')) nh = Math.max(window._resizeMinH, s.h + dy);
        if (dir.includes('w')) { nw = Math.max(window._resizeMinW, s.w - dx); nx = s.x - dr.left + (s.w - nw); }
        if (dir.includes('n')) { nh = Math.max(window._resizeMinH, s.h - dy); ny = s.y - dr.top  + (s.h - nh); }

        nx = Math.max(0, Math.min(nx, desktop.offsetWidth - window._resizeMinW));
        ny = Math.max(0, Math.min(ny, desktop.offsetHeight - window._resizeMinH));
        nw = Math.max(window._resizeMinW, Math.min(nw, desktop.offsetWidth - nx));
        nh = Math.max(window._resizeMinH, Math.min(nh, desktop.offsetHeight - ny));

        win.style.left   = nx + 'px';
        win.style.top    = ny + 'px';
        win.style.width  = nw + 'px';
        win.style.height = nh + 'px';
        win.style.cursor = window._resizeDir.length === 1
            ? ({'n':'n','s':'s','e':'e','w':'w'}[window._resizeDir] + '-resize')
            : window._resizeDir + '-resize';
    });
    document.addEventListener('mouseup', () => {
        if (window._resizing) {
            window._resizing = false;
            if (window._resizeWin) {
                window._resizeWin.style.cursor = '';
                const object = window._resizeObj;
                if (object && !object.maximized) {
                    object.normalRect = {
                        x:parseFloat(object.el.style.left) || 0,
                        y:parseFloat(object.el.style.top) || 0,
                        w:object.el.offsetWidth,
                        h:object.el.offsetHeight,
                    };
                }
            }
        }
    });
})();

// ── Right-click context menu ──────────────────────────────────────────────────
function buildContextMenu(items, x, y) {
    removeContextMenu();
    const menu = el('div', 'xp-context-menu');
    menu.id = 'xp-context-menu';
    menu.style.position = 'absolute';
    menu.style.left = x + 'px';
    menu.style.top  = y + 'px';

    items.forEach(item => {
        if (item === null) { menu.appendChild(el('div', 'xp-context-sep')); return; }
        const row = el('div', 'xp-context-item' + (item.disabled ? ' disabled' : ''));
        const ico = el('span', 'xp-context-ico');
        if (item.iconType) ico.appendChild(makeXPIcon(item.iconType, 16));
        else ico.textContent = item.icon || '';
        const lbl = el('span', 'xp-context-lbl');
        lbl.textContent = item.label;
        row.append(ico, lbl);
        if (!item.disabled) {
            row.addEventListener('click', () => { removeContextMenu(); item.action(); });
        }
        menu.appendChild(row);
    });

    document.getElementById('desktop')?.appendChild(menu);

    requestAnimationFrame(() => {
        const r = menu.getBoundingClientRect();
        if (r.right  > window.innerWidth)  menu.style.left = (x - r.width)  + 'px';
        if (r.bottom > window.innerHeight) menu.style.top  = (y - r.height) + 'px';
    });

    setTimeout(() => {
        document.addEventListener('click', removeContextMenu, { once: true });
    }, 0);
}

function removeContextMenu() {
    document.getElementById('xp-context-menu')?.remove();
}

})();
