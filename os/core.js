/**
 * KnoxiaOS — os/core.js
 * Shared state, settings, virtual file system, recovered-file installs, app metadata, music engine, DOM helpers.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

let windows      = [];
let nextZ        = 1100;
let focusedId    = null;
let dragState    = null;
let clockInterval = null;
let onlineCountInterval = null;
let globalEventsAttached = false;
let screensaverActivityAttached = false;
let shellDocumentEventsAttached = false;

// Single source of truth for the OS version shown in System Properties and
// the monitor BIOS screens (main.js reads window.KNOXIA_BUILD).
const KNOXIA_BUILD = { version: '0.9.0', build: '2026.11' };
window.KNOXIA_BUILD = KNOXIA_BUILD;

const _SUPA_URL = 'https://tmgyzqmelczjqlebmgpv.supabase.co';
const _SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRtZ3l6cW1lbGN6anFsZWJtZ3B2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MjYyMTYsImV4cCI6MjA5NzIwMjIxNn0.YqR0tyNbQA8uLFuikwmk0GfxBHUXkNrdS4x5YCCziXU';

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
                    // Act 2: password silver1147 (Receiver 102.14 Morse + 91.47 voice). Opened by apps/zip.js.
                    'session_backup.zip': { type:'zip', label:'session_backup.zip', size:'412 KB', modified:'March 17, 2004' },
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

const APP_META = {
    music_player: { label:'Knoxia Media Player', iconType:'wmp' },
    msn_chat:     { label:'MSN Messenger', iconType:'msn' },
    explorer:     { label:'My Computer', iconType:'computer' },
    my_documents:{ label:'My Documents', iconType:'folder_docs', launchId:'explorer', opts:{ path:'My Documents', recentId:'my_documents' } },
    my_pictures:  { label:'My Pictures', iconType:'folder_pictures' },
    my_music:     { label:'My Music', iconType:'folder_music' },
    notepad:      { label:'Notepad', iconType:'notepad' },
    paint:        { label:'Paint', iconType:'paint' },
    minesweeper:  { label:'Minesweeper', iconType:'minesweeper' },
    solitaire:    { label:'Solitaire', iconType:'solitaire' },
    control_panel:{ label:'Control Panel', iconType:'control' },
    knoxia_settings:{ label:'KnoxiaOS Settings', iconType:'control' }, // polish round 4
    volume_control:{ label:'Volume Control', iconType:'wmp' },        // polish round 4
    sys_info:     { label:'System Information', iconType:'info' },
    recycle_bin:  { label:'Recycle Bin', iconType:'bin' },
    internet_explorer:{ label:'Internet Explorer', iconType:'internet' },
    // Phase 3 (Acts 1-2)
    command_prompt:{ label:'Command Prompt', iconType:'cmd' },
    run:          { label:'Run...', iconType:'run' },
    receiver:     { label:'Receiver', iconType:'receiver' },
    regedit:      { label:'Registry Editor', iconType:'regedit' },
    recovery_log: { label:'Recovery Log', iconType:'recovery' },
    // Phase 5 (Acts 3-5)
    task_manager: { label:'Windows Task Manager', iconType:'taskmgr' },
    outlook: { label:'Outlook Express', iconType:'outlook' },
    answering_machine: { label:'Answering Machine', iconType:'phone' },
    security_cam: { label:'Security Cam', iconType:'cam' },
    guestbook: { label:'visitors.txt', iconType:'text' },
};

const DESKTOP_ICONS = [
    { id:'explorer', label:'My Computer', iconType:'computer' },
    { id:'my_documents', label:'My Documents', iconType:'folder_docs', launchId:'explorer', opts:{ path:'My Documents', recentId:'my_documents' } },
    { id:'my_music', label:'My Music', iconType:'folder_music' },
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

const savedTrackUrl = readSetting('player_last_track', '');
const savedTrackIndex = playlist.findIndex(track => track.url === savedTrackUrl);
let audio = null, currentTrack = savedTrackIndex >= 0 ? savedTrackIndex : 0;
let audioCtx = null, analyser = null, sourceNode = null, hiResAnalyser = null;
let eqData = new Uint8Array(32);
let shuffle = settingEnabled('player_shuffle', false);
let repeat = settingEnabled('player_repeat', false);
const savedPlayerVolume = Number(readSetting('player_volume', '0.72'));
let playerVolume = Number.isFinite(savedPlayerVolume) ? Math.max(0, Math.min(1, savedPlayerVolume)) : 0.72;

function ensureAudioCtx() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (typeof registerAudioContext === 'function') registerAudioContext(audioCtx); // polish round 5 (R4)
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256; // more bins = better spectrum detail
        analyser.smoothingTimeConstant = 0.75;
        analyser.connect(mixOut(audioCtx, 'music')); // polish round 4: through the mixer (os/mixer.js)
        eqData = new Uint8Array(analyser.frequencyBinCount);
        // High-resolution analyser for the Media Player's waterfall view
        // (needed to read text hidden in static.wav). It feeds a muted gain
        // so the graph keeps processing it without doubling the sound.
        hiResAnalyser = audioCtx.createAnalyser();
        hiResAnalyser.fftSize = 2048;
        hiResAnalyser.smoothingTimeConstant = 0;
        const hiResSink = audioCtx.createGain(); hiResSink.gain.value = 0;
        hiResAnalyser.connect(hiResSink); hiResSink.connect(audioCtx.destination); // silent sink, no mixer needed
    }
}
function loadTrack(idx) {
    if (!playlist.length) return;
    if (audio) { audio.pause(); try { sourceNode?.disconnect(); } catch(e) {} }
    currentTrack = Math.max(0, Math.min(playlist.length - 1, Number(idx) || 0));
    audio = new Audio(playlist[currentTrack].url);
    // Fetch only the header until the visitor presses play (boot calls
    // loadTrack(0), which used to download the whole first song up front).
    audio.preload = 'metadata';
    audio.crossOrigin = 'anonymous';
    audio.volume = playerVolume;
    audio.loop = repeat;
    writeSetting('player_last_track', playlist[currentTrack].url);
    ensureAudioCtx();
    sourceNode = audioCtx.createMediaElementSource(audio);
    sourceNode.connect(analyser);
    if (hiResAnalyser) sourceNode.connect(hiResAnalyser);
    audio.addEventListener('ended', () => {
        // Story hook (story/acts12.js): e.g. static.wav finishing in the waterfall view.
        if (typeof storyOnTrackEnded === 'function') storyOnTrackEnded(playlist[currentTrack]);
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

function getVFSNode(path) {
    const parts = String(path || '').split('/').filter(Boolean);
    if (!parts.length) return null;
    let node = VFS[parts.shift()] ?? null;
    for (const part of parts) node = node?.children?.[part] ?? null;
    return node;
}
function loadNote(path)       { return localStorage.getItem(`knoxiaos_${path}`) ?? (getVFSNode(path)?.content ?? ''); }
function saveNote(path, text) { localStorage.setItem(`knoxiaos_${path}`, text); }

function el(tag, cls) { const e = document.createElement(tag); if (cls) e.className = cls; return e; }

// Build XP-style icon SVG
function makeXPIcon(type, size = 32) {
    const wrap = el('div');
    wrap.style.cssText = `width:${size}px;height:${size}px;position:relative;display:flex;align-items:center;justify-content:center;flex-shrink:0;`;

    const iconFiles = {
        computer: './icons/my-computer.png',
        bin:      './icons/recycle-bin.png',
        bin_full: './icons/recycle-bin-full.png', // Polish B3
        wmp:      './icons/media-player.png',
        msn:      './icons/messenger.png',
        folder:   './icons/folder.png',
        notepad:  './icons/notepad.png',
        info:     './icons/system-info.png',
        knox:     './icons/knox.png',
        internet: './internetexplorer.png',
    };

    // Polish round 2: one consistent icon set (os/icon-kit.js) comes first.
    // The PNGs and os/icons.js are only fallbacks for anything not in the kit.
    // Kit icons rejected (looked low-effort): the previous icons come first again,
    // the kit only fills types that never had an icon.
    // Icon redo: the XP-style set (os/xp-icons.js) comes first; the old PNGs,
    // os/icons.js and the round-2 kit are only fallbacks now.
    const xp  = typeof xpIconSrc === 'function' ? xpIconSrc(type, size) : null;
    const kit = typeof KX_ICONS !== 'undefined' && type !== 'knox' ? KX_ICONS[type] : null;
    const src = xp || iconFiles[type] || (typeof XP_EXTRA_ICONS !== 'undefined' ? XP_EXTRA_ICONS[type] : null) || kit;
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
        wrap.textContent = '';
        if (typeof KX_ICONS !== 'undefined') { const img = el('img'); img.src = KX_ICONS.unknown; img.style.cssText = `width:${size}px;height:${size}px;display:block;`; wrap.appendChild(img); }
    }

    return wrap;
}
