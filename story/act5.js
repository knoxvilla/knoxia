/**
 * KnoxiaOS — story/act5.js
 * Act 5: Log in (story step 14) and the after-effects.
 *
 *   Start → Log Off → the XP "Log Off KnoxiaOS" box → the Welcome screen.
 *   The Administrator tile is locked until drive A: is restored. The password
 *   (STORY_ADMIN_PASSWORD, from the riddle in A:\logon.txt) opens his frozen
 *   2004 desktop: a low-res wallpaper, a teenager's icons, a half-written
 *   lyric in Notepad and Sound Recorder holding session_0317. Play runs the
 *   song until the crash cuts it off. Notepad types one last line signed
 *   Ramsey. Sound Recorder finally asks to save, and saving sets adminUnlocked.
 *
 *   After the ending: ghost.exe is gone, the homepage stops changing,
 *   ghost.knoxia says the session ended, UNKNOWN CONTACT logs off (by email),
 *   the song is in My Music, and Turn Off Computer shows a different line.
 *
 * Hooks: storyLogOff + storyBeforeShutdown (os/start-menu.js), storyAct5Page
 * (story/act3.js). Classic script sharing the os/ global scope.
 */
'use strict';

const STORY_ADMIN_PASSWORD = 'unfinished'; // placeholder, change any time
const STORY_SONG = { type: 'audio', label: 'session_0317 (2004)', url: './music/session_0317 (2004).mp3', size: '1.2 MB', modified: 'March 17, 2004' };
const STORY_SONG_FILE = 'session_0317 (2004).mp3';

function installStorySong() {
    const music = VFS['My Music'].children;
    if (!music[STORY_SONG_FILE]) music[STORY_SONG_FILE] = { ...STORY_SONG };
    if (!playlist.some(track => track.url === STORY_SONG.url)) playlist.push(music[STORY_SONG_FILE]);
    window.dispatchEvent(new CustomEvent('knoxia:music-library-updated'));
    window.dispatchEvent(new CustomEvent('knoxia:vfs-changed'));
}
if (World.flag('adminUnlocked')) installStorySong();

outlookRegister({
    id: 'uc_end', from: 'UNKNOWN CONTACT (Offline)', to: () => World.displayName(), subject: 'logged off', date: () => storyMailStamp('uc_end'),
    when: () => World.flag('adminUnlocked'),
    body: "it saved.\n\nthank you for listening to the end. or the part where it ends, anyway.\n\nyou can keep the song. it's in My Music now. sign visitors.txt on your way out, if you want. i'm logging off.\n\n- R",
});

// ── Internet Explorer after the ending ────────────────────────────────────
function storyAct5Page(host, path, buildBase) {
    if (!World.flag('adminUnlocked')) return null;
    if (host === 'home.knoxia') {
        const page = buildBase(host);
        page.html = page.html.replace('<h2>Today on Knoxia</h2>', '<h2>Today on Knoxia</h2><article><b>Session 0317 was saved.</b><span>Thanks for staying up.</span></article>');
        return page;
    }
    if (host === 'ghost.knoxia' || host === 'session.knoxia') {
        return { title: 'Session ended', zone: 'Local intranet',
            html: '<div class="ie-error-page"><div class="ie-error-icon">i</div><div><h1>This session has ended.</h1><p>ADMINISTRATOR logged off normally.</p><hr><p>Session 0317 — saved.</p></div></div>' };
    }
    return null;
}

// ── Log Off ───────────────────────────────────────────────────────────────
let storyLogonLayer = null;
function storyLogOff() {
    if (document.getElementById('story-logoff-box')) return;
    const os = document.getElementById('os-layer');
    os?.classList.add('story-dim');
    const box = el('div', 'story-logoff'); box.id = 'story-logoff-box';
    box.innerHTML = `<div class="story-logoff-head"><span>Log Off KnoxiaOS</span><img src="./brand/knoxiaos-mark.svg" alt=""></div>
        <div class="story-logoff-body">
            <button type="button" data-act="switch"><i class="slo-switch"></i><span>Switch User</span></button>
            <button type="button" data-act="logoff"><i class="slo-logoff"></i><span>Log Off</span></button>
        </div>
        <div class="story-logoff-foot"><button type="button" class="xp-button" data-act="cancel">Cancel</button></div>`;
    (os || document.body).appendChild(box);
    playUISound('open');
    box.addEventListener('click', event => {
        const act = event.target.closest('button')?.dataset.act; if (!act) return;
        box.remove(); os?.classList.remove('story-dim');
        if (act !== 'cancel') showStoryWelcome({ loggingOff: act === 'logoff' });
    });
}

function closeStoryLogon() { storyLogonLayer?.remove(); storyLogonLayer = null; }
window.addEventListener('knoxiaos:shutdown', () => { closeStoryLogon(); storyAdminCleanup(); document.getElementById('story-logoff-box')?.remove(); document.getElementById('os-layer')?.classList.remove('story-dim'); });

async function showStoryWelcome({ loggingOff = true } = {}) {
    closeStoryLogon();
    const os = document.getElementById('os-layer') || document.body;
    const layer = el('div', 'story-logon'); storyLogonLayer = layer; os.appendChild(layer);
    const done = World.flag('adminUnlocked');
    if (loggingOff) {
        const status = IntroKit.welcomeScreen(layer, { caption: '' });
        IntroKit.welcomeStatus(status, 'Logging off...');
        playUISound('close');
        await storyWait(1100); status.querySelector('.kx-wl-status').textContent = 'Saving your settings...';
        await storyWait(1200); status.remove();
    }
    const adminReady = World.flag('driveRestored') && !done;
    const users = [
        { id: 'visitor', name: World.displayName(), avatar: 'guest', note: '' },
        { id: 'admin', name: 'Administrator', avatar: 'admin', disabled: !adminReady,
          note: done ? 'Logged off' : adminReady ? 'Session 0317' : 'Disconnected · disk missing' },
    ];
    if (!World.flag('kbitRemoved') && typeof KBit !== 'undefined') users.push({ id: 'kbit', name: KBit.name || 'Nibblo', avatar: 'kbit', avatarImg: KBit.portrait?.() || '', disabled: true, note: 'Logged on · watching' });
    const screen = IntroKit.welcomeScreen(layer, { users });
    screen.querySelector('.kx-wl-power').addEventListener('click', () => { closeStoryLogon(); triggerShutdown(); });
    screen.querySelectorAll('.kx-wl-user').forEach(tile => {
        tile.addEventListener('mouseenter', () => tile.classList.add('is-hover'));
        tile.addEventListener('mouseleave', () => tile.classList.remove('is-hover'));
        tile.addEventListener('click', event => { if (!event.target.closest('.story-pw')) chooseUser(screen, tile); });
    });
}

function chooseUser(screen, tile) {
    const id = tile.dataset.user;
    if (id === 'kbit') return;
    if (id === 'admin' && tile.classList.contains('is-disabled')) {
        tile.classList.add('is-shake'); setTimeout(() => tile.classList.remove('is-shake'), 500);
        playUISound('error');
        return;
    }
    screen.querySelectorAll('.kx-wl-user').forEach(t => { t.classList.toggle('is-chosen', t === tile); if (t !== tile) t.querySelector('.story-pw')?.remove(); });
    if (id === 'visitor') { logBackIn(screen, 'Loading your personal settings...'); return; }
    if (tile.querySelector('.story-pw')) return;
    const pw = el('div', 'story-pw');
    pw.innerHTML = '<small>Type your password</small><div class="story-pw-row"><input type="password" autocomplete="off" spellcheck="false" aria-label="Password"><button type="button" class="story-pw-go" aria-label="Log on">→</button><button type="button" class="story-pw-hint" aria-label="Password hint">?</button></div>';
    tile.querySelector('.kx-wl-name').appendChild(pw);
    const input = pw.querySelector('input');
    setTimeout(() => input.focus(), 30);
    const submit = () => {
        if (input.value.trim().toLowerCase() === STORY_ADMIN_PASSWORD) { input.blur(); logBackIn(screen, 'Loading your personal settings...', startAdminDesktop); return; }
        playUISound('error');
        showLogonBalloon(pw, 'Did you forget your password?', 'Please type your password again.\nBe sure to use the correct uppercase and lowercase letters.\n\nClick ? for your password hint.');
        input.select();
    };
    input.addEventListener('keydown', event => { event.stopPropagation(); if (event.key === 'Enter') submit(); });
    pw.querySelector('.story-pw-go').addEventListener('click', submit);
    pw.querySelector('.story-pw-hint').addEventListener('click', () => showLogonBalloon(pw, 'Password hint', "it's what the song is.\n(the rest is on my floppy)"));
}
function showLogonBalloon(anchor, title, text) {
    anchor.querySelector('.story-pw-balloon')?.remove();
    const b = el('div', 'story-pw-balloon');
    const h = el('b'); h.textContent = title; const p = el('div'); p.textContent = text;
    b.append(h, p); anchor.appendChild(b);
    setTimeout(() => b.remove(), 7000);
}
async function logBackIn(screen, status, then) {
    IntroKit.welcomeStatus(screen, status);
    await storyWait(1500);
    if (then) { then(); return; }
    playUISound('open');
    storyLogonLayer.style.transition = 'opacity .5s'; storyLogonLayer.style.opacity = '0';
    await storyWait(520); closeStoryLogon();
}

// ── The 2004 desktop ──────────────────────────────────────────────────────
let storyAdmin = null; // { layer, audio }
function storyAdminCleanup() {
    if (!storyAdmin) return;
    try { storyAdmin.audio?.pause(); } catch (error) {}
    storyAdmin.layer?.remove();
    storyAdmin = null;
}

function drawAdminWallpaper(canvas) {
    // 2004 wallpaper at 320×200, upscaled with hard pixels: dusk over rooftops.
    const W = 320, H = 200; canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0d0b2a'); sky.addColorStop(0.55, '#3b1f5c'); sky.addColorStop(0.82, '#b2486a'); sky.addColorStop(1, '#f39a5d');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    let seed = 2004; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.7})`; g.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H * 0.55), 1, 1); }
    g.fillStyle = '#f6eed2'; g.beginPath(); g.arc(250, 42, 13, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1840'; g.beginPath(); g.arc(256, 38, 12, 0, Math.PI * 2); g.fill();
    // rooftops and a church spire
    g.fillStyle = '#120a1c';
    let x = 0;
    while (x < W) { const w = 14 + Math.floor(rnd() * 26), h = 22 + Math.floor(rnd() * 34); g.fillRect(x, H - h, w, h); if (rnd() < 0.3) g.fillRect(x + 4, H - h - 6, 3, 6); x += w; }
    g.beginPath(); g.moveTo(96, H - 48); g.lineTo(102, H - 96); g.lineTo(108, H - 48); g.fill(); g.fillRect(94, H - 50, 16, 50);
    for (let i = 0; i < 70; i++) { g.fillStyle = rnd() < 0.7 ? '#ffd27a' : '#9fd0ff'; g.fillRect(Math.floor(rnd() * W), H - 6 - Math.floor(rnd() * 40), 2, 2); }
    // 16-bit-ish banding
    const img = g.getImageData(0, 0, W, H), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const dither = ((i / 4) % 2 + Math.floor(i / 4 / W) % 2) * 4; for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, (d[i + k] + dither) & 0xf8); }
    g.putImageData(img, 0, 0);
}

function fakeWindow(title, iconType, cls) {
    const w = el('div', 'xp-window story-old-win ' + cls);
    const tb = el('div', 'xp-titlebar');
    const ico = el('div', 'xp-titlebar-icon'); ico.appendChild(makeXPIcon(iconType, 16));
    const t = el('div', 'xp-titlebar-title'); t.textContent = title;
    const controls = el('div', 'xp-controls');
    ['xp-btn-min', 'xp-btn-max', 'xp-btn-close'].forEach(c => { const b = el('button', 'xp-btn ' + c); b.tabIndex = -1; b.textContent = c === 'xp-btn-close' ? '✕' : c === 'xp-btn-min' ? '–' : '□'; controls.appendChild(b); });
    tb.append(ico, t, controls);
    const body = el('div', 'xp-window-body story-old-body');
    w.append(tb, body);
    w.addEventListener('mousedown', () => { w.parentElement?.querySelectorAll('.story-old-win').forEach(o => o.classList.remove('focused')); w.classList.add('focused'); });
    return { w, body, setTitle: s => { t.textContent = s; } };
}

const STORY_LYRIC = "untitled (hook??)\n\nverse 2\nyou said you'd call me back by midnight\ni left the porch light on for you\nnow the screen's the only light still on\nand i don't know what else to do\n\nhook\nstay on the line, stay on the line\ndon't hang up yet, i'm almost ";

function startAdminDesktop() {
    closeStoryLogon();
    storyAdminCleanup();
    if (audio && !audio.paused) audio.pause();
    const os = document.getElementById('os-layer') || document.body;
    const layer = el('div', 'story-admin');
    const wall = document.createElement('canvas'); wall.className = 'story-admin-wall'; drawAdminWallpaper(wall);
    layer.appendChild(wall);
    const icons = el('div', 'story-admin-icons');
    [['computer', 'My Computer'], ['bin', 'Recycle Bin'], ['folder', 'beats'], ['folder', 'lyrics'], ['folder', 'demos (DONT DELETE)'], ['msn', 'MSN'], ['wmp', 'mp3 player'], ['internet', 'Internet']].forEach(([icon, label]) => {
        const i = el('div', 'story-admin-icon'); i.appendChild(makeXPIcon(icon, 32)); const s = el('span'); s.textContent = label; i.appendChild(s); icons.appendChild(i);
        i.addEventListener('dblclick', () => { i.classList.add('is-busy'); setTimeout(() => i.classList.remove('is-busy'), 900); });
    });
    layer.appendChild(icons);

    // Notepad with the half-written lyric
    const note = fakeWindow('untitled - Notepad', 'notepad', 'story-old-note');
    const area = el('textarea', 'notepad-textarea'); area.readOnly = true; area.value = STORY_LYRIC; area.spellcheck = false;
    note.body.appendChild(area);
    // Sound Recorder holding the take
    const rec = fakeWindow('session_0317 - Sound Recorder', 'audiofile', 'story-old-rec focused');
    rec.body.innerHTML = `<div class="sr-wave">${ghostWaveSvg()}<i class="sr-head"></i></div>
        <div class="sr-row"><span>Position:<br><b class="sr-pos">0.00 sec.</b></span><span class="sr-state">not saved</span><span>Length:<br><b>77.40 sec.</b></span></div>
        <div class="sr-buttons"><button type="button" title="Seek to Start">|◀◀</button><button type="button" title="Seek to End">▶▶|</button><button type="button" class="sr-play" title="Play">▶</button><button type="button" class="sr-stop" title="Stop">■</button><button type="button" class="sr-rec" title="Record" disabled>●</button></div>`;
    layer.append(note.w, rec.w);
    // taskbar, frozen at 23:47
    const bar = el('div', 'story-admin-bar');
    bar.innerHTML = '<div class="story-admin-start">start</div><div class="story-admin-task">untitled - Notepad</div><div class="story-admin-task is-active">session_0317 - Sound...</div><div class="story-admin-clock">23:47</div>';
    layer.appendChild(bar);
    os.appendChild(layer);
    requestAnimationFrame(() => layer.classList.add('is-in'));

    const song = new Audio(encodeURI(STORY_SONG.url)); song.preload = 'auto'; song.volume = 0.9 * mixGain('music'); // polish round 4: mixer
    window.addEventListener('knoxia:mix', () => { song.volume = 0.9 * mixGain('music'); });
    storyAdmin = { layer, audio: song };
    const head = rec.body.querySelector('.sr-head'), pos = rec.body.querySelector('.sr-pos'), state = rec.body.querySelector('.sr-state');
    const playBtn = rec.body.querySelector('.sr-play');
    let raf = 0, ended = false;
    const update = () => {
        const tNow = song.currentTime || 0;
        head.style.left = Math.min(100, tNow / 77.4 * 100) + '%';
        pos.textContent = tNow.toFixed(2) + ' sec.';
        if (!song.paused) raf = requestAnimationFrame(update);
    };
    playBtn.addEventListener('click', () => {
        if (ended) return;
        song.play().catch(() => {});
        state.textContent = 'playing'; rec.w.classList.add('is-playing');
        cancelAnimationFrame(raf); raf = requestAnimationFrame(update);
    });
    rec.body.querySelector('.sr-stop').addEventListener('click', () => { if (ended) return; song.pause(); state.textContent = 'stopped'; rec.w.classList.remove('is-playing'); });
    rec.body.querySelectorAll('button[title^="Seek"]').forEach(b => b.addEventListener('click', () => { if (!ended) { song.currentTime = 0; update(); } }));
    song.addEventListener('ended', async () => {
        ended = true; cancelAnimationFrame(raf);
        head.style.left = '100%'; pos.textContent = '77.40 sec.'; state.textContent = 'not saved'; rec.w.classList.remove('is-playing');
        layer.classList.add('is-frozen');
        await storyWait(2600);
        layer.classList.remove('is-frozen');
        // Notepad comes to the front and finishes the page
        layer.querySelectorAll('.story-old-win').forEach(o => o.classList.remove('focused')); note.w.classList.add('focused');
        const s = World.stockholm();
        const stamp = `${String(s.day).padStart(2, '0')}/${String(s.month).padStart(2, '0')}/${s.year}`;
        const ending = `\n\n\n${stamp}\nyou heard it. that's all it ever needed.\ni kept going after this night, you know. i finished a lot of songs.\nthis one just needed somebody to listen to the end.\n\nthanks for staying up with me.\n— Ramsey`;
        await storyWait(900);
        for (let i = 1; i <= ending.length; i++) {
            area.value = STORY_LYRIC + ending.slice(0, i); area.scrollTop = area.scrollHeight;
            await storyWait(ending[i - 1] === '\n' ? 420 : 45 + Math.random() * 70);
        }
        await storyWait(2200);
        askToSave(layer);
    });
}

function askToSave(layer, pleading = false) {
    const box = fakeWindow('Sound Recorder', 'audiofile', 'story-old-save focused');
    box.body.innerHTML = `<div class="xp-msgbox"><div class="xp-msgbox-row"><div class="xp-msgbox-icon xp-msgbox-warning">!</div><div class="xp-msgbox-text">${pleading ? 'please.' : 'The sound in session_0317 has changed.<br><br>Do you want to save the changes?'}</div></div><div class="xp-msgbox-actions"><button type="button" class="xp-button" data-a="yes">Yes</button>${pleading ? '' : '<button type="button" class="xp-button" data-a="no">No</button>'}</div></div>`;
    layer.querySelectorAll('.story-old-win').forEach(o => o.classList.remove('focused'));
    layer.appendChild(box.w);
    playUISound(pleading ? 'notify' : 'open');
    box.body.addEventListener('click', async event => {
        const a = event.target.closest('button')?.dataset.a; if (!a) return;
        box.w.remove();
        if (a === 'no') { await storyWait(700); askToSave(layer, true); return; }
        // Saved, 22 years late.
        const state = layer.querySelector('.sr-state'); if (state) state.textContent = 'saved';
        const recTitle = layer.querySelector('.story-old-rec .xp-titlebar-title'); if (recTitle) recTitle.textContent = 'session_0317.wav - Sound Recorder';
        World.setFlag('adminUnlocked');
        installStorySong();
        await storyWait(1600);
        await finishEnding(layer);
    });
}

async function finishEnding(layer) {
    const os = document.getElementById('os-layer') || document.body;
    const logon = el('div', 'story-logon'); storyLogonLayer = logon; os.appendChild(logon);
    const screen = IntroKit.welcomeScreen(logon, { caption: '' });
    IntroKit.welcomeStatus(screen, 'Logging off...');
    playUISound('close');
    storyAdminCleanup();
    await storyWait(1400); screen.querySelector('.kx-wl-status').textContent = 'Saving your settings...';
    await storyWait(1600); screen.querySelector('.kx-wl-status').textContent = 'Loading your personal settings...';
    await storyWait(1300);
    logon.style.transition = 'opacity .6s'; logon.style.opacity = '0';
    await storyWait(650); closeStoryLogon();
    // A quieter desktop: no ghost.exe, no pet, the song where it belongs.
    showTrayBalloon({ title: 'My Music', icon: 'wmp', duration: 10000, text: 'session_0317 (2004).mp3 was added to My Music.', onClick: () => launchApp('my_music') });
    setTimeout(() => outlookCheckMail(), 12000);
}

// ── Turn Off Computer after the ending ────────────────────────────────────
function storyBeforeShutdown(proceed) {
    if (!World.flag('adminUnlocked')) return false;
    const os = document.getElementById('os-layer') || document.body;
    const screen = el('div', 'story-safe-off');
    screen.innerHTML = "<div><b>It's now safe to turn off your computer.</b><small>session_0317 (2004) — saved</small></div>";
    os.appendChild(screen);
    setTimeout(() => { proceed(); setTimeout(() => screen.remove(), 1500); }, 2800);
    return true;
}
