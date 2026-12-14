/**
 * KnoxiaOS — story/alive.js
 * Phase 6a: the parts of the World engine that now show up on screen.
 *
 *   Hints     World's stuck timer (10 min of active time on one step) leaves a
 *             voicemail from UNKNOWN CONTACT on the answering machine, more
 *             direct each time (3 levels). From the second hint, the sticky
 *             note on CAM 01 also carries a keyword (storyCamNote).
 *   Idle      Act 2 to 5, after 90 s idle, once per visit: two icons swap
 *             places, Notepad opens and types two words, or a second cursor
 *             drifts off towards the Recycle Bin.
 *   Dates     (Stockholm time)
 *             17 Mar  the crash anniversary: UNKNOWN CONTACT online, small
 *                     glitches all day, the clock flashes 11:47 PM, a voicemail
 *             1–24 Dec  an advent candlestick on the taskbar
 *             13 Dec  Lucia: candles on the pet, "Glad Lucia!"
 *             24 Dec  "God Jul"
 *             31 Oct  the pet is worse than usual
 *             31 Dec  the clock counts down from 23:00, fireworks at midnight
 *             1 Jan   "Gott nytt år"
 *
 * Hooks: storyCamNote (apps/security-cam.js), storyClockOverride
 * (os/windows.js startClock), storyAliveBoot (os/boot.js).
 * Classic script sharing the os/ global scope. Loads after story/act5.js.
 */
'use strict';

// ── Hints ─────────────────────────────────────────────────────────────────
const STORY_HINTS = {
    homepageChanged: ["check the homepage again. it changed while you weren't looking.", 'open internet explorer. read the headline on knoxia today. then read it again later.', 'the knoxia today headline used to say here. keep it open, or come back tomorrow. it will change.'],
    contactPinged: ["stay a while. someone's trying to reach you.", "don't close everything. leave the desktop open a few minutes.", 'just wait on the desktop. messenger will open by itself.'],
    receiverInstalled: ["you got my message. it's saved somewhere on this machine.", 'my documents. messenger logs.', "open offline message dot txt in my documents, messenger logs. it'll install the receiver."],
    freq10214: ['i hum melodies into voice notes. the times are not times.', 'lyrics folder. voice note fragments. two fourteen is a frequency.', 'tune the receiver to one oh two point one four. the morse spells a word. write it down.'],
    freq9147: ['the signal goes somewhere. follow it.', 'command prompt. trace the route to signal dot knoxia.', 'type tracert signal dot knoxia. the last hop is a frequency. ninety one point four seven.'],
    zipOpened: ['two halves make the key. one word, one number.', 'the backup in downloads needs both. the morse word, then the four numbers.', 'the zip password is the morse word and the numbers together. silver, one one four seven.'],
    staticDecoded: ["listen to the static. it isn't static.", "play static dot wav in the media player. don't close it. watch it.", 'the media player turns the static into a picture. let it play to the very end with the window open.'],
    registryKeyFound: ["it wrote something in the registry. it thinks i can't read it.", 'run, regedit. h key local machine, software.', 'open h key local machine, software, kbit, quarantine. it lists what it took.'],
    taskmgrUsersSeen: ["i'm still logged on. look at who's using this machine.", 'task manager. the users tab.', 'right click the taskbar, task manager, users. look at the administrator.'],
    ghostPageSeen: ['i only answer after midnight.', 'ghost dot knoxia. between midnight and four. stockholm time.', "after midnight, open ghost dot knoxia. or skip it. the disk is in the trash."],
    recycleBlocked: ['it took my disk. it threw it away so i would stop looking.', 'the recycle bin. try to bring the disk back.', 'recycle bin. right click a drive dot img. restore.'],
    kbitRemoved: ["it won't leave on its own. you have to make it.", "its uninstall line is in the registry. use it. don't ask nicely.", 'command prompt. kbit dot exe, slash remove, slash force.'],
    driveRestored: ["it's gone. my disk isn't.", 'restore the disk now. then look at drive a.', 'recycle bin, restore a drive dot img. then my computer, drive a.'],
    adminUnlocked: ["log off. i'll be waiting.", 'start, log off. click my name. the password is on the floppy.', "log off, administrator. the password is what the song is. unfinished."],
};
const CAM_NOTES = {
    homepageChanged: 'HOMEPAGE?', contactPinged: 'WAIT', receiverInstalled: 'MSG LOGS', freq10214: '02:14 = FM', freq9147: 'TRACERT',
    zipOpened: 'WORD + NUMBER', staticDecoded: 'WATCH IT', registryKeyFound: 'REGEDIT', taskmgrUsersSeen: 'TASK MGR',
    ghostPageSeen: 'AFTER 12', recycleBlocked: 'TRASH', kbitRemoved: '/FORCE', driveRestored: 'DRIVE A', adminUnlocked: 'LOG OFF',
};
function storyHintFor(step, level) {
    const lines = STORY_HINTS[step]; if (!lines) return;
    const lv = Math.min(level, lines.length - 1);
    // The first hints before the pet is gone are whispered: it listens.
    const text = (World.act() < 4 && lv === 0 ? "it's me. keep your voice down. " : '') + lines[lv];
    voicemailAdd({ id: `hint_${step}_${lv}`, from: 'UNKNOWN', text, voice: 'a' });
}
World.on('stuck', ({ step, hints }) => {
    if (World.flag('adminUnlocked')) return;
    storyHintFor(step, hints - 1);
});
function storyCamNote() {
    const step = World.currentStep();
    if (!step) return '';
    return World.stepHints() >= 2 ? CAM_NOTES[step.flag] || '' : World.act() >= 2 ? "don't forget" : '';
}

// ── Idle: someone else is using this computer ─────────────────────────────
const IDLE_WORDS = { 2: ['hello?', 'still here', 'who is this'], 3: ['help me', "it's listening", 'dont trust it'], 4: ['thank you', 'almost there', 'the disk'], 5: ['log off', 'im waiting', 'almost'] };
function idleSwapIcons() {
    const icons = [...document.querySelectorAll('#desktop .desktop-icon')];
    if (icons.length < 2) return false;
    const i = Math.floor(Math.random() * (icons.length - 1));
    const a = icons[i], b = icons[i + 1];
    const pa = { left: a.style.left, top: a.style.top }, pb = { left: b.style.left, top: b.style.top };
    if (!pa.top && !pb.top) { // icons laid out by CSS: swap their order instead
        a.parentNode.insertBefore(b, a);
    } else { a.style.left = pb.left; a.style.top = pb.top; b.style.left = pa.left; b.style.top = pa.top; }
    return true;
}
function idleTypeWords() {
    const words = IDLE_WORDS[Math.min(5, World.act())] || IDLE_WORDS[2];
    if (typeof ghostTypesInNotepad !== 'function') return false;
    ghostTypesInNotepad(words[Math.floor(Math.random() * words.length)]);
    return true;
}
let lastMouse = { x: innerWidth / 2, y: innerHeight / 2 };
window.addEventListener('mousemove', e => { lastMouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
function idleSecondCursor() {
    if (World.prefs.reduceScares()) return false;
    const os = document.getElementById('os-layer'); if (!os) return false;
    const target = [...document.querySelectorAll('#desktop .desktop-icon')].find(i => i.dataset.appId === 'recycle_bin') || document.querySelector('#desktop .desktop-icon');
    const c = el('div', 'alive-cursor');
    c.innerHTML = '<svg width="14" height="22" viewBox="0 0 14 22"><path d="M1 1 L1 17 L5 13 L8 20 L10.5 19 L7.5 12 L13 12 Z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>';
    const osRect = os.getBoundingClientRect();
    let x = lastMouse.x - osRect.left + 14, y = lastMouse.y - osRect.top + 10;
    c.style.left = x + 'px'; c.style.top = y + 'px';
    os.appendChild(c);
    const tr = target ? target.getBoundingClientRect() : { left: 40, top: 40, width: 0, height: 0 };
    const tx = tr.left - osRect.left + tr.width / 2, ty = tr.top - osRect.top + tr.height / 2;
    const start = performance.now(), dur = 3800;
    const move = now => {
        const k = Math.min(1, (now - start) / dur);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        c.style.left = (x + (tx - x) * e + Math.sin(k * 12) * 3) + 'px';
        c.style.top = (y + (ty - y) * e) + 'px';
        if (k < 1) requestAnimationFrame(move);
        else { target?.classList.add('selected'); setTimeout(() => { c.style.opacity = '0'; target?.classList.remove('selected'); setTimeout(() => c.remove(), 400); }, 900); }
    };
    setTimeout(() => requestAnimationFrame(move), 600);
    return true;
}
World.onIdle(() => {
    if (World.flag('adminUnlocked')) return;
    if (document.getElementById('os-layer')?.style.display === 'none' || document.querySelector('.story-admin, .story-logon, .kbit-final')) return;
    const options = [idleSwapIcons, idleTypeWords, idleSecondCursor].sort(() => Math.random() - 0.5);
    for (const fn of options) if (fn()) break;
}, { after: 90000, minAct: 2, maxAct: 5, oncePerVisit: true, chance: 0.6, id: 'someone-else' });

// ── Dates ─────────────────────────────────────────────────────────────────
const dateKey = () => World.stockholm().dateKey;
const inAdvent = () => { const s = World.stockholm(); return s.month === 12 && s.day <= 26; };
let datesShownThisVisit = new Set();
function onceThisVisit(id, fn) { if (datesShownThisVisit.has(id)) return; datesShownThisVisit.add(id); fn(); }

function adventCandlestick(on) {
    let stick = document.getElementById('advent-stick');
    if (!on) { stick?.remove(); return; }
    const taskbar = document.getElementById('taskbar'); if (!taskbar || stick) return;
    stick = el('div', 'advent-stick'); stick.id = 'advent-stick'; stick.title = 'Adventsljusstake';
    // seven electric candles in a triangle, like every Swedish window in December
    const heights = [5, 8, 11, 14, 11, 8, 5];
    stick.innerHTML = `<svg width="46" height="24" viewBox="0 0 46 24">
        <path d="M2 21 L23 6 L44 21 Z" fill="#6b3b1a" opacity=".9"/><rect x="1" y="20" width="44" height="3" rx="1" fill="#4a2810"/>
        ${heights.map((h, i) => `<rect x="${4 + i * 6}" y="${20 - h}" width="2" height="${h}" fill="#f2efe6"/><ellipse class="advent-bulb" style="animation-delay:${i * 0.37}s" cx="${5 + i * 6}" cy="${18 - h}" rx="1.6" ry="2.3" fill="#ffd27a"/>`).join('')}
    </svg>`;
    const startBtn = document.getElementById('start-btn');
    startBtn?.after(stick);
}
function luciaCrown(on) { document.body.classList.toggle('kx-lucia', on); }

let anniversaryTimer = 0;
function anniversaryGlitches(on) {
    clearTimeout(anniversaryTimer);
    if (!on) return;
    const go = () => {
        anniversaryTimer = setTimeout(() => {
            const os = document.getElementById('os-layer');
            if (os && os.style.display !== 'none' && !World.prefs.reduceScares()) {
                os.classList.add('alive-glitch'); setTimeout(() => os.classList.remove('alive-glitch'), 260);
            }
            go();
        }, 180000 + Math.random() * 240000);
    };
    go();
}

let halloweenSet = false;
function halloween(on) {
    if (typeof KBit === 'undefined') return;
    if (on) { const a = World.act(); KBit._corruption(Math.min(1, (a >= 4 ? 1 : a >= 3 ? 0.7 : a >= 2 ? 0.3 : 0) + 0.4)); halloweenSet = true; }
    else if (halloweenSet) { KBit._corruption(null); halloweenSet = false; }
}

// ── New Year's Eve ────────────────────────────────────────────────────────
function storyClockOverride() {
    const s = World.stockholm();
    if (s.dateKey === '12-31' && s.hour === 23) {
        const left = 3600 - (s.minute * 60 + s.second);
        const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
        return `<span class="clock-countdown">−${mm}:${ss}</span><br>${s.year}`;
    }
    if (s.dateKey === '03-17' && Math.random() < 0.03) return '11:47 PM<br>3/17/2004';
    return null;
}
let fireworksDone = false;
function fireworks() {
    if (fireworksDone) return; fireworksDone = true;
    showTrayBalloon({ title: 'Gott nytt år!', icon: 'info', duration: 10000, text: `Happy New Year, ${World.displayName()}. ${World.stockholm().year} is here.` });
    if (World.prefs.reduceMotion()) return;
    const os = document.getElementById('os-layer'); if (!os) return;
    const cv = document.createElement('canvas'); cv.className = 'alive-fireworks'; os.appendChild(cv);
    const W = cv.width = os.clientWidth, H = cv.height = os.clientHeight, g = cv.getContext('2d');
    const parts = []; const colors = ['#ffd27a', '#ff6b6b', '#7fc4ff', '#b8ff7a', '#ffffff', '#ff9ff3'];
    const burst = () => {
        const x = W * (0.15 + Math.random() * 0.7), y = H * (0.12 + Math.random() * 0.35), c = colors[Math.floor(Math.random() * colors.length)];
        for (let i = 0; i < 110; i++) { const a = Math.random() * Math.PI * 2, v = 1.2 + Math.random() * 3.6; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c }); }
        if (typeof IntroKit !== 'undefined') { IntroKit.noise(500, { volume: 0.03, freq: 300, q: 0.4 }); }
    };
    let bursts = 0;
    const timer = setInterval(() => { burst(); if (++bursts > 16) clearInterval(timer); }, 900);
    const step = () => {
        g.fillStyle = 'rgba(0,0,0,0.18)'; g.globalCompositeOperation = 'destination-out'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
        parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.04; p.vx *= 0.985; p.life -= 0.009; g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.c; g.fillRect(p.x - 1, p.y - 1, 3, 3); });
        g.globalAlpha = 1;
        for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
        if (bursts <= 16 || parts.length) requestAnimationFrame(step); else cv.remove();
    };
    step();
}

// ── Apply for today ───────────────────────────────────────────────────────
function storyApplyDates() {
    const osOn = document.getElementById('os-layer')?.style.display !== 'none' && document.getElementById('taskbar');
    if (!osOn) return;
    const key = dateKey(), s = World.stockholm();
    adventCandlestick(inAdvent());
    luciaCrown(key === '12-13');
    halloween(key === '10-31');
    anniversaryGlitches(key === '03-17');
    if (key === '03-17') onceThisVisit('anniv', () => {
        setTimeout(() => showTrayBalloon({ title: 'MSN Messenger', icon: 'unknown', duration: 8000, text: 'UNKNOWN CONTACT is online.' }), 9000);
        voicemailAdd({ id: `anniv_${s.year}`, from: 'UNKNOWN', voice: 'a', text: `it's the seventeenth. ${s.year - 2004} years today. i keep hearing the hum the computer made right before it went. if you're there, i'm still here.` });
    });
    if (key === '12-13') onceThisVisit('lucia', () => setTimeout(() => {
        showTrayBalloon({ title: 'Glad Lucia!', icon: 'info', duration: 8000, text: `Saffron buns are in the kitchen. Someone lit candles next to ${(typeof KBit !== 'undefined' && KBit.name) || 'the computer'}.` });
        if (typeof KBit !== 'undefined' && KBit.visible) setTimeout(() => KBit.chatter(World.act() >= 3 ? 'careful. candles near paper.' : 'look, {name}! candles! for me?'), 2500);
    }, 6000));
    if (key === '12-24') onceThisVisit('jul', () => setTimeout(() => showTrayBalloon({ title: 'God Jul!', icon: 'info', duration: 8000, text: 'Merry Christmas from KnoxiaOS.' }), 6000));
    if (key === '10-31') onceThisVisit('halloween', () => setTimeout(() => { if (typeof KBit !== 'undefined' && KBit.visible) KBit.chatter('trick or treat, {name}. i already picked.'); }, 12000));
    if (key === '01-01') onceThisVisit('nyday', () => setTimeout(() => showTrayBalloon({ title: 'Gott nytt år!', icon: 'info', duration: 8000, text: `Welcome to ${s.year}, ${World.displayName()}.` }), 6000));
}
World.on('minute', s => {
    storyApplyDates();
    if (s.dateKey === '01-01' && s.hour === 0 && s.minute === 0) fireworks();
});
World.on('debug', () => { datesShownThisVisit = new Set(); fireworksDone = false; storyApplyDates(); });
window.addEventListener('knoxiaos:shutdown', () => { anniversaryGlitches(false); datesShownThisVisit = new Set(); });

// ── Boot (os/boot.js) ─────────────────────────────────────────────────────
function storyAliveBoot() {
    voicemailTray();
    storyApplyDates();
    if (voicemailUnheard()) setTimeout(() => showTrayBalloon({ title: 'Answering Machine', icon: 'phone', duration: 8000,
        text: `You have ${voicemailUnheard()} new message${voicemailUnheard() === 1 ? '' : 's'}.`, onClick: () => launchApp('answering_machine') }), 14000);
}
