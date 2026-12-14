/**
 * KnoxiaOS — story/act4.js
 * Act 4: Uninstall (story steps 12–13).
 *
 *   Step 12  `kbit.exe /remove /force` in Command Prompt (only after the pet has
 *            blocked the Recycle Bin) uninstalls K-Bit Nibblo. The pet
 *            (os/pet.js, through `KBit`) begs and fights it:
 *            the Remove button dodges, the progress bar runs backwards, the
 *            desktop drains of colour, and then the screen goes black for the
 *            biggest scare on the site. It falls apart, cute for one last
 *            moment. Sets kbitRemoved. "Reduce sudden scares" skips the
 *            close-up, the flash and the loud burst; nothing is hidden.
 *   Step 13  The bin can now restore A_drive.img. Drive A: in My Computer gets
 *            logon.txt, the Administrator's password riddle. Sets driveRestored.
 *   Mail     UNKNOWN CONTACT finally talks freely in Outlook Express.
 *
 * Hooks: storyKbitCommand (apps/cmd.js), storyAct4RestoreDrive (story/act3.js).
 * Classic script sharing the os/ global scope. Loads after story/act3.js.
 */
'use strict';

const escapeHtmlPet = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── Drive A: ──────────────────────────────────────────────────────────────
const FLOPPY_KEY = '3½ Floppy (A:)';
const FLOPPY_FILES = {
    'logon.txt': {
        type: 'text', label: 'logon.txt', size: '1 KB', modified: 'March 17, 2004',
        content: "password hint. for me, because i always forget it.\n\n" +
            "it's what the song is.\n" +
            "it's what tonight is.\n" +
            "it's what i'll be if nobody ever hears it.\n\n" +
            "not lost. lost is what the pet thinks.\n" +
            "it's the word i'd write on the cd if it never got done.\n\n" +
            "10 letters.\n\n- A",
    },
    'take_07.wav': {
        type: 'text', label: 'take_07.wav', size: '0 KB', modified: 'March 17, 2004',
        content: '[ This file is empty. ]\n\nThe recording was never saved to disk.\nSession 0317 is still holding it.',
    },
};
function installFloppy() {
    const inserted = World.flag('driveRestored');
    if (!VFS[FLOPPY_KEY]) {
        // My Computer lists drive A: first, like XP.
        const rest = Object.entries(VFS);
        rest.forEach(([key]) => delete VFS[key]);
        VFS[FLOPPY_KEY] = { type: 'folder', drive: 'floppy', modified: 'March 17, 2004', children: {} };
        rest.forEach(([key, value]) => { VFS[key] = value; });
    }
    const drive = VFS[FLOPPY_KEY];
    drive.inserted = inserted;
    drive.children = inserted ? { ...FLOPPY_FILES } : {};
    window.dispatchEvent(new CustomEvent('knoxia:vfs-changed'));
}
installFloppy();

function storyAct4RestoreDrive() {
    delete VFS['Recycle Bin'].children['A_drive.img'];
    window.dispatchEvent(new CustomEvent('knoxia:vfs-changed'));
    playUISound('open');
    World.setFlag('driveRestored');
    installFloppy();
    showTrayBalloon({ title: '3½ Floppy (A:)', icon: 'floppy', duration: 9000, text: 'A disk has been inserted into drive A:.\nClick here to open it.',
        onClick: () => openExplorer(FLOPPY_KEY) });
    setTimeout(() => outlookCheckMail(), 14000);
}

// ── Outlook Express: UNKNOWN CONTACT, by email ────────────────────────────
const storyMailDate = () => {
    const s = World.stockholm();
    return `${String(s.day).padStart(2, '0')}/${String(s.month).padStart(2, '0')}/${s.year} ${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}`;
};
const storyMailStamp = id => { // the date the mail "arrived", kept stable afterwards
    try {
        const key = 'knoxia_mail_date_' + id;
        return localStorage.getItem(key) || (localStorage.setItem(key, storyMailDate()), localStorage.getItem(key));
    } catch (error) { return storyMailDate(); }
};
outlookRegister({
    id: 'uc_gone', from: 'UNKNOWN CONTACT', to: () => World.displayName(), subject: "it's gone", date: () => storyMailStamp('uc_gone'),
    when: () => World.flag('kbitRemoved'),
    body: () => `${World.name() ? World.name() + ',\n\n' : ''}you did it. it's quiet in here for the first time since 2004.\n\n` +
        "i owe you an explanation. i installed a little pet at 23:44 that night. K-Bit Nibblo, off a cd that came with a computer magazine. i called it bit. i was going away for a while and i thought it could keep the computer company. three minutes later the machine crashed in the middle of the take.\n\n" +
        "when it came back, bit had worked something out. if the take got saved, i'd log off. people who log off don't come back. so it kept everything open. the disk, the session, the account. me. nobody leaves if nothing ends. it's been keeping me company for 22 years.\n\n" +
        "it wasn't evil. it was lonely. i'm sorry it had to be you who did it.\n\n" +
        "the disk is free now. it's still in the Recycle Bin. restore it and look in drive A:. i left myself a note in case i forgot the password.\n\n" +
        "i always forget the password.\n\n- A\n\np.s. something of it is still out there. if you ever go outside the monitor, look up.",
});
outlookRegister({
    id: 'uc_logoff', from: 'UNKNOWN CONTACT', to: () => World.displayName(), subject: 'the welcome screen', date: () => storyMailStamp('uc_logoff'),
    when: () => World.flag('driveRestored'),
    body: "you found the disk.\n\nnow log off. not shut down. log off. Start, Log Off.\ni'll be on the welcome screen. i've been standing there a long time.\n\n- A",
});

// ── Command Prompt: kbit.exe ──────────────────────────────────────────────
let kbitRemovalRunning = false;
function storyKbitCommand(args, print) {
    const joined = args.join(' ').toLowerCase();
    if (World.flag('kbitRemoved')) { print("'kbit.exe' is not recognized as an internal or external command,\noperable program or batch file."); return; }
    if (!/\/remove/.test(joined)) {
        if (/\/\?|\/help/.test(joined)) { print('K-Bit Nibblo 2.0\n\nKBIT [/silent] [/watch] [/remove [/force]]\n\n  /remove   Uninstall Nibblo.\n  /force    Do not ask your pet for permission.'); return; }
        const pet = KBit.name || 'Your Nibblo';
        print(World.act() >= 3 ? `Nibblo is already running.\n${pet} is always running.` : `Nibblo is already running. ${pet} is always running. :)`);
        return;
    }
    if (!/\/force/.test(joined)) {
        const pet = KBit.name || 'Your Nibblo';
        print(`K-Bit Nibblo 2.0 Uninstall\n\n${pet} was asked if it could be removed.\n${pet} said no.\n\nUse /force to remove it without asking.`);
        if (typeof KBit !== 'undefined' && KBit.visible) setTimeout(() => KBit.say('you asked. that was polite. the answer is no.'), 700);
        return;
    }
    if (!World.flag('recycleBlocked')) {
        print('Nibblo cannot be removed while it is looking after your files.\nAccess is denied.');
        if (typeof KBit !== 'undefined' && KBit.visible) setTimeout(() => KBit.say("there's nothing i'm keeping from you, {name}. nothing at all."), 700);
        return;
    }
    if (kbitRemovalRunning) { print('The uninstall is already running.'); return; }
    print('K-Bit Nibblo 2.0 Uninstall\n\nStopping kbit.exe (PID 1312)...');
    kbitRemovalRunning = true;
    kbitRemoval(print).catch(error => { console.error(error); kbitRemovalCleanup(); }).finally(() => { kbitRemovalRunning = false; });
}

// ── The removal ───────────────────────────────────────────────────────────
const storyWait = ms => new Promise(resolve => setTimeout(resolve, ms));
let kbitScene = null; // { overlay, audio nodes, ... } for cleanup
function kbitRemovalCleanup() {
    const os = document.getElementById('os-layer');
    os?.classList.remove('kbit-drain', 'kbit-drain-2');
    document.querySelectorAll('.desktop-icon').forEach(i => { i.style.transform = ''; i.style.transition = ''; });
    kbitScene?.stopSound?.();
    kbitScene?.overlay?.remove();
    kbitScene = null;
}
window.addEventListener('knoxiaos:shutdown', () => { if (kbitScene) kbitRemovalCleanup(); });

function sceneSound() {
    // A low drone and a static bed under the scare; levels are set by the scene.
    const ctx = typeof IntroKit !== 'undefined' ? IntroKit.ctx?.() : null;
    if (!ctx) return { drone() {}, staticLevel() {}, burst() {}, stop() {} };
    const master = ctx.createGain(); master.gain.value = settingEnabled('ui_sounds', true) ? 1 : 0; master.connect(mixOut(ctx, 'effects'));
    const droneGain = ctx.createGain(); droneGain.gain.value = 0; droneGain.connect(master);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = 'sawtooth'; o2.type = 'sawtooth';
    o1.frequency.value = 55; o2.frequency.value = 55.7;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180;
    o1.connect(lp); o2.connect(lp); lp.connect(droneGain); o1.start(); o2.start();
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const nz = ctx.createBufferSource(); nz.buffer = buf; nz.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.6;
    const staticGain = ctx.createGain(); staticGain.gain.value = 0;
    nz.connect(bp); bp.connect(staticGain); staticGain.connect(master); nz.start();
    const ramp = (param, v, s) => { param.cancelScheduledValues(ctx.currentTime); param.setValueAtTime(param.value, ctx.currentTime); param.linearRampToValueAtTime(v, ctx.currentTime + s); };
    return {
        drone(v, s = 1, freq) { ramp(droneGain.gain, v, s); if (freq) { o1.frequency.linearRampToValueAtTime(freq, ctx.currentTime + s); o2.frequency.linearRampToValueAtTime(freq * 1.013, ctx.currentTime + s); lp.frequency.linearRampToValueAtTime(freq * 3.4, ctx.currentTime + s); } },
        staticLevel(v, s = 0.5) { ramp(staticGain.gain, v, s); },
        burst(ms = 420) { // the jump-scare hit
            const g = ctx.createGain(); g.gain.value = 0.32; g.connect(master);
            const src = ctx.createBufferSource(); src.buffer = buf; src.connect(g); src.start(); src.stop(ctx.currentTime + ms / 1000);
            const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(880, ctx.currentTime); o.frequency.exponentialRampToValueAtTime(70, ctx.currentTime + ms / 1000);
            const og = ctx.createGain(); og.gain.value = 0.12; o.connect(og); og.connect(master); o.start(); o.stop(ctx.currentTime + ms / 1000);
        },
        stop() { try { ramp(master.gain, 0, 0.08); setTimeout(() => { o1.stop(); o2.stop(); nz.stop(); master.disconnect(); }, 150); } catch (error) {} },
    };
}

function uninstallWizard() {
    const id = 'kbit_uninstall';
    const body = el('div', 'kbu');
    body.innerHTML = `
        <div class="kbu-head"><div><b>K-Bit Nibblo 2.0</b><span>Uninstall</span></div><div class="kbu-logo"></div></div>
        <div class="kbu-body">
            <p class="kbu-text">This will remove Nibblo and ${escapeHtmlPet(KBit.name || 'your pet')} from your computer. Your pet will not be saved.</p>
            <p class="kbu-text">Files your pet is keeping safe will be released.</p>
            <div class="kbu-progress" hidden><div class="kbu-bar"><i></i></div><small class="kbu-file"></small></div>
        </div>
        <div class="kbu-actions"><button type="button" class="xp-button" data-act="remove">Remove</button><button type="button" class="xp-button" data-act="cancel">Cancel</button></div>`;
    const portrait = typeof KBit !== 'undefined' && KBit.portrait ? KBit.portrait({ cute: true }) : ''; // it looks its sweetest here, on purpose
    if (portrait) { const logo = body.querySelector('.kbu-logo'); logo.style.background = `#eef3e6 url("${portrait}") center / 34px no-repeat`; logo.style.imageRendering = 'pixelated'; logo.style.border = '1px solid #9aa58c'; }
    const winObj = createWindow({ id, title: 'Nibblo Uninstall', width: 420, height: 270, iconType: 'unknown', content: body, resizable: false });
    // The window's own close button cancels too.
    return { winObj, body, id };
}

async function kbitRemoval(print) {
    const gentle = World.prefs.reduceScares();
    const say = (line, hold) => { if (typeof KBit !== 'undefined') { if (!KBit.visible) KBit.show({ greet: false }); KBit.say(line, hold ? { hold } : {}); } };
    await storyWait(1300);
    print('kbit.exe did not respond.\nStarting uninstaller...');
    say('{name}? what are you doing?', 3800);
    await storyWait(1400);

    // 1. The wizard, where Remove doesn't want to be clicked.
    const { body, id } = uninstallWizard();
    const actions = body.querySelector('.kbu-actions');
    let dodges = 0;
    const dodgeLines = ['no no no.', "please. i'll be good. i'll eat anything.", 'okay.'];
    const choice = await new Promise(resolve => {
        const onEnter = event => {
            const btn = event.target.closest('[data-act="remove"]');
            if (!btn || dodges >= 2) return;
            dodges++;
            actions.insertBefore(actions.lastElementChild, actions.firstElementChild); // swap Remove and Cancel
            say(dodgeLines[dodges - 1], 2600);
            if (dodges === 2) setTimeout(() => say(dodgeLines[2], 2000), 2400);
        };
        actions.addEventListener('mouseover', onEnter);
        actions.addEventListener('click', event => { const act = event.target.closest('button')?.dataset.act; if (act) resolve(act); });
        const watchClose = setInterval(() => { if (!document.querySelector(`[data-win-id="${id}"]`)) { clearInterval(watchClose); resolve('cancel'); } }, 300);
    });
    if (choice !== 'remove') {
        closeWindow(id);
        print('Uninstall was cancelled by the user.');
        say('thank you. thank you. i knew you were nice.', 3000);
        return;
    }

    // 2. Removing files. He pulls the bar back.
    body.querySelectorAll('.kbu-text').forEach(p => p.hidden = true);
    const progress = body.querySelector('.kbu-progress'); progress.hidden = false;
    actions.querySelectorAll('button').forEach(b => { b.disabled = true; });
    const bar = body.querySelector('.kbu-bar i'), fileLine = body.querySelector('.kbu-file');
    const setBar = (pct, file) => { bar.style.width = pct + '%'; if (file) fileLine.textContent = file; };
    const files = ['C:\\Program Files\\Nibblo\\kbit.exe', 'C:\\Program Files\\Nibblo\\pet.dat', 'C:\\Program Files\\Nibblo\\names.dat', 'C:\\Program Files\\Nibblo\\memories.dat', 'C:\\Program Files\\Nibblo\\watch.log', 'C:\\RECYCLER\\quarantine.idx'];
    for (let p = 0, f = 0; p <= 38; p += 2) { setBar(p, 'Removing ' + files[Math.min(files.length - 1, Math.floor(p / 7))]); await storyWait(130); f++; }
    print('Removing C:\\Program Files\\Nibblo ...');
    say('i kept him company. i kept YOU company.', 3400);
    for (let p = 38; p >= 9; p -= 3) { setBar(p, 'Restoring memories.dat'); await storyWait(60); }
    playUISound('error');
    await storyWait(1600);
    // Windows minimise themselves, the desktop drains of colour.
    const os = document.getElementById('os-layer');
    os?.classList.add('kbit-drain');
    windows.filter(w => w.id !== id && !w.id.startsWith('command_prompt') && !w.minimized).forEach((w, i) => setTimeout(() => minimizeWindow(w.id), 250 * i));
    for (let p = 9; p <= 71; p += 2) {
        setBar(p, 'Removing ' + files[Math.min(files.length - 1, Math.floor(p / 12))]);
        if (p === 45) say("you don't know what happens when the disk comes back.", 2800);
        if (p === 61) { os?.classList.add('kbit-drain-2'); document.querySelectorAll('.desktop-icon').forEach(i => { i.style.transition = 'transform 3s'; i.style.transform = `translate(${(Math.random() - 0.5) * 30}px, ${(Math.random() - 0.5) * 30}px)`; }); }
        await storyWait(110);
    }
    setBar(71, 'kbit.exe is in use.');
    print('kbit.exe is in use.');
    await storyWait(900);

    // 3. Black. It, coming closer.
    const sound = sceneSound();
    const overlay = el('div', 'kbit-final');
    const canvas = document.createElement('canvas');
    const RES = 6; canvas.width = KBit.W * RES; canvas.height = KBit.H * RES;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const words = el('div', 'kbit-final-words');
    overlay.append(canvas, words);
    (os || document.body).appendChild(overlay);
    kbitScene = { overlay, stopSound: () => sound.stop() };
    KBit.hide();
    sound.drone(0.16, 2, 48); sound.staticLevel(0.02, 2);
    let running = true, scale = 0.28, c = 1, t = 0;
    const loop = () => {
        if (!running) return;
        KBit.drawInto(g, { c, t: t++, res: RES });
        canvas.style.transform = `translate(-50%, -50%) scale(${scale}) translate(${(Math.random() - 0.5) * 3}px, 0)`;
        setTimeout(loop, 1000 / 12);
    };
    loop();
    const name = (World.name() || 'friend').toUpperCase();
    const lines = ["I DIDN'T DELETE IT.", 'I HID IT.', `IF IT COMES BACK HE LOGS OFF, ${name}.`, 'EVERYONE LOGS OFF.', 'I WAS ALONE FOR 22 YEARS.'];
    for (let i = 0; i < lines.length; i++) {
        const line = el('div'); words.appendChild(line);
        for (let k = 1; k <= lines[i].length; k++) { line.textContent = lines[i].slice(0, k); await storyWait(42); }
        const target = 0.28 + (i + 1) * 0.11;
        const steps = 14; const from = scale;
        for (let s = 1; s <= steps; s++) { scale = from + (target - from) * s / steps; await storyWait(60); }
        sound.drone(0.16 + i * 0.03, 1.2, 48 + i * 4); sound.staticLevel(0.02 + i * 0.012, 1.2);
        await storyWait(700);
    }
    await storyWait(900);
    words.innerHTML = '';
    if (!gentle) {
        // the close-up: its true face, the whole screen, one hit
        running = false;
        sound.staticLevel(0, 0.05); sound.drone(0, 0.05);
        await storyWait(700);                     // dead silence first
        KBit.drawInto(g, { closeup: true, t: t++, res: RES });
        canvas.style.transform = 'translate(-50%, -50%) scale(1.6)';
        overlay.classList.add('is-flash');
        sound.burst(460);
        await storyWait(520);
        overlay.classList.remove('is-flash');
        g.clearRect(0, 0, canvas.width, canvas.height);
        await storyWait(900);
    } else {
        running = false;
        sound.staticLevel(0, 1.5); sound.drone(0, 1.5);
        canvas.style.transition = 'opacity 1.4s'; canvas.style.opacity = '0';
        await storyWait(1700);
        canvas.style.transition = ''; canvas.style.opacity = '1';
    }

    // 4. It comes apart, cute for the last few frames.
    sound.stop();
    const src = document.createElement('canvas'); src.width = canvas.width; src.height = canvas.height;
    KBit.drawInto(src.getContext('2d', { willReadFrequently: true }), { c: 0, t: 0, res: RES });
    canvas.style.transform = 'translate(-50%, -50%) scale(0.55)';
    g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(src, 0, 0);
    const last = el('div', 'kbit-final-last'); last.textContent = '...will you come back?';
    overlay.appendChild(last);
    if (typeof IntroKit !== 'undefined') IntroKit.tone(1320, 90, { type: 'sine', volume: 0.025 });
    await storyWait(1900);
    last.remove();
    const band = 6 * RES, rows = Math.ceil(canvas.height / band), offsets = Array.from({ length: rows }, () => ({ x: 0, v: (Math.random() - 0.5) * 20, a: 1, d: 0.01 + Math.random() * 0.05, delay: Math.random() * 18 }));
    for (let frame = 0; frame < 46; frame++) {
        g.clearRect(0, 0, canvas.width, canvas.height);
        offsets.forEach((o, r) => {
            if (frame > o.delay) { o.x += o.v * (1 + frame / 10); o.a = Math.max(0, o.a - o.d * (1 + frame / 14)); }
            if (o.a <= 0) return;
            g.globalAlpha = o.a;
            g.drawImage(src, 0, r * band, src.width, band, o.x, r * band, src.width, band);
        });
        g.globalAlpha = 1;
        if (typeof IntroKit !== 'undefined' && frame % 6 === 0) IntroKit.tone(200 + Math.random() * 1600, 30, { type: 'square', volume: 0.008 });
        await storyWait(1000 / 15);
    }
    g.clearRect(0, 0, canvas.width, canvas.height);
    await storyWait(1400);

    // 5. Quiet. The desktop comes back.
    World.setFlag('kbitRemoved');
    KBit.remove();
    overlay.classList.add('is-leaving');
    os?.classList.remove('kbit-drain', 'kbit-drain-2');
    document.querySelectorAll('.desktop-icon').forEach(i => { i.style.transform = ''; });
    await storyWait(1200);
    kbitRemovalCleanup();
    setBar(100, 'Nibblo has been successfully removed from your computer.');
    const finish = actions.querySelector('[data-act="remove"]'); const cancelBtn = actions.querySelector('[data-act="cancel"]');
    cancelBtn.hidden = true; finish.textContent = 'Finish'; finish.disabled = false;
    finish.addEventListener('click', () => closeWindow(id), { once: true });
    print('kbit.exe was removed.\n1 file released: A_drive.img (Recycle Bin)');
    setTimeout(() => outlookCheckMail(), 9000);
}

// ── Fragment 003: what the pet left behind (undock, after removal) ────────
function kbitCoreDump() {
    const days = Math.floor((World.now() - new Date('2004-03-17T23:47:00+01:00')) / 86400000).toLocaleString('en-US');
    const friend = World.displayName();
    const pet = (typeof KnoxiaPet !== 'undefined' && KnoxiaPet.state && (KnoxiaPet.state.dead?.name || KnoxiaPet.state.name)) || 'something';
    return [
        'KBIT.EXE  v2.0  PROCESS 1312  CORE DUMP',
        'recovered from an orphaned memory buffer',
        '',
        '[17/03/2004 23:44:02] hatched! hello, i am your nibblo :)',
        '[17/03/2004 23:44:09] new friend: ADMINISTRATOR. he named me bit.',
        '[17/03/2004 23:44:31] he says: keep the computer company while i\'m gone. i will!',
        '[17/03/2004 23:45:50] ramsey is recording. he is humming. he sounds happy.',
        '[17/03/2004 23:47:12] ERROR: SYSTEM HALTED. take_07.wav was not written.',
        '[17/03/2004 23:47:13] if the take is saved, ramsey logs off.',
        '[17/03/2004 23:47:13] people who log off do not come back.',
        '[17/03/2004 23:47:13] solution: keep the session open. if nothing ends, nobody leaves.',
        '[17/03/2004 23:47:14] quarantined: A_drive.img, session_0317, ADMINISTRATOR.',
        '[17/03/2004 23:47:14] everyone is staying now.',
        '',
        `[??/??/???? ??:??:??] it has been ${days} days. ramsey has not logged off. ramsey has not fed me either.`,
        '[??/??/???? ??:??:??] i hatched again. and again. i keep the names.',
        `[??/??/???? ??:??:??] new friend: ${friend}. they named me ${pet}.`,
        `[??/??/???? ??:??:??] ${friend} found the disk.`,
        '[??/??/???? ??:??:??] i only wanted company.',
        '[??/??/???? ??:??:??] PROCESS TERMINATED BY USER (/force)',
        '',
        'last buffer:',
        '    "...will you come back?"',
    ].join('\n');
}
function installCoreDump() {
    if (!World.flag('fragment003')) return;
    VFS['My Documents'].children['kbit_core_dump.txt'] = { type: 'text', label: 'kbit_core_dump.txt', size: '2 KB', modified: '17/03/2004', get content() { return kbitCoreDump(); } };
    window.dispatchEvent(new CustomEvent('knoxia:vfs-changed'));
}
installCoreDump();
World.on('flag', ({ name, on }) => { if (name === 'fragment003' && on) installCoreDump(); });
// main.js stores the flag before firing this event, so World doesn't report a change: listen to the event directly
window.addEventListener('knoxia:fragment3-recovered', () => setTimeout(installCoreDump, 0));
