/**
 * KnoxiaOS — story/act3.js
 * Act 3: Midnight (story steps 9–11).
 *
 *   Step 9   Task Manager → Users: Administrator, Disconnected since 17/03/2004
 *            23:47 (apps/taskmgr.js sets taskmgrUsersSeen). ghost.exe can't be
 *            ended; every attempt escalates (storyGhostKilled). "Send Message..."
 *            to Administrator is the hint: by day "too bright", after midnight
 *            "ghost.knoxia".
 *   Step 10  ghost.knoxia between 00:00 and 04:00 Stockholm shows the
 *            Administrator's last screen: "the pet took the disk."
 *            (storyAct3Page → ghostPageSeen). Fragment 002 shows more of it.
 *   Step 11  A_drive.img sits in the Recycle Bin from the start of Act 3.
 *            Restore is blocked by the pet (storyRecycleRestore → recycleBlocked).
 *            Act 4 uninstalls it.
 *
 * Hooks used by other files: storyAct3Page (story/acts12.js storyInternalPage),
 * storyAct3Boot (storyOnBoot), storyRecycleOpen / storyRecycleRestore /
 * storyRecycleDelete (apps/explorer.js), storyGhostKilled /
 * storySendAdminMessage (apps/taskmgr.js).
 *
 * Classic script sharing the os/ global scope. Loads after story/acts12.js
 * and story/kbit.js.
 */
'use strict';

// ── Recycle Bin: A_drive.img ──────────────────────────────────────────────
const A_DRIVE_IMG = {
    type: 'recycled', label: 'A_drive.img', iconType: 'floppy', size: '1.38 MB',
    modified: 'March 17, 2004', originalLocation: 'A:\\', deletedBy: 'KBIT.EXE',
};
function installRecycledDrive() {
    const bin = VFS['Recycle Bin'].children;
    if (World.flag('driveRestored') || bin['A_drive.img']) return;
    bin['A_drive.img'] = { ...A_DRIVE_IMG };
    window.dispatchEvent(new CustomEvent('knoxia:vfs-changed'));
}
// The disk is in the bin from the start of Act 3 (the KBIT\Quarantine key
// already names C:\RECYCLER), so the midnight page is a strong pointer, not
// a hard wall for visitors who never come back after 00:00.
if (World.act() >= 3) installRecycledDrive();
World.on('act', ({ act }) => { if (act >= 3) { installRecycledDrive(); if (act === 3) setTimeout(ghostCpuBalloon, 20000); } });

// First nudge towards Task Manager, once per visit.
let ghostBalloonShown = false;
function ghostCpuBalloon() {
    if (ghostBalloonShown || World.act() !== 3 || World.flag('taskmgrUsersSeen')) return;
    if (document.getElementById('os-layer')?.style.display === 'none') return;
    ghostBalloonShown = true;
    showTrayBalloon({ title: 'Your computer is running slowly', icon: 'warning', duration: 9000,
        text: World.isMidnightWindow() ? 'ghost.exe is using 97% of the processor.\nClick here to open Task Manager.' : 'A process (ghost.exe) started by another user is still running.\nClick here to open Task Manager.',
        onClick: () => launchApp('task_manager') });
}

function kbitBlocks(line, { closeup = false } = {}) {
    if (typeof KBit === 'undefined') return;
    if (!KBit.visible) KBit.show({ greet: false });
    setTimeout(() => {
        if (closeup && !World.prefs.reduceScares()) KBit._closeup();
        KBit.say(line, { hold: 5200 });
    }, KBit.visible ? 150 : 700);
}

let recycleRestoreAttempts = 0;
function storyRecycleRestore(name, node) {
    if (name !== 'A_drive.img') {
        xpMessageBox({ title: 'Recycle Bin', icon: 'error', text: `Cannot restore ${name}: the original location no longer exists.` });
        return;
    }
    if (World.flag('kbitRemoved')) { storyRestoreDrive(node); return; } // Act 4 (story/act4.js, next phase)
    recycleRestoreAttempts++;
    playUISound('error');
    const lines = ["i'd leave that where it is.", 'i said leave it.', "that disk is MINE. i'm keeping it.", "you can't have it. if it comes back, he goes."];
    kbitBlocks(lines[Math.min(recycleRestoreAttempts - 1, lines.length - 1)], { closeup: recycleRestoreAttempts >= 3 });
    xpMessageBox({ title: 'Error Restoring File or Folder', icon: 'error', width: 400,
        text: "Cannot restore A_drive.img: It is being used by another person or program.\n\nClose any programs that might be using the file and try again.\n\nIn use by: kbit.exe (PID 1312)" });
    World.setFlag('recycleBlocked');
}
function storyRecycleOpen(name, node) {
    xpMessageBox({ title: name, icon: 'info', text: 'To view this file, you must first restore it from the Recycle Bin.' });
}
function storyRecycleDelete(name, node) {
    if (name !== 'A_drive.img') {
        delete VFS['Recycle Bin'].children[name];
        window.dispatchEvent(new CustomEvent('knoxia:vfs-changed'));
        return;
    }
    xpMessageBox({ title: 'Confirm File Delete', icon: 'warning', buttons: ['Yes', 'No'], text: "Are you sure you want to permanently delete 'A_drive.img'?",
        onClose: label => {
            if (label !== 'Yes') return;
            setTimeout(() => {
                xpMessageBox({ title: 'Cannot Delete File', icon: 'error', text: 'Cannot delete A_drive.img: Access is denied.\n\nThe file is protected by: Administrator' });
                if (typeof KBit !== 'undefined' && KBit.visible) setTimeout(() => KBit.say(World.act() >= 3 ? "even i can't delete it. he won't let go of it." : 'oops!'), 700);
            }, 400);
        } });
}
// Placeholder until Act 4 is in (story/act4.js replaces this).
function storyRestoreDrive(node) {
    if (typeof storyAct4RestoreDrive === 'function') return storyAct4RestoreDrive(node);
    delete VFS['Recycle Bin'].children['A_drive.img'];
    World.setFlag('driveRestored');
    window.dispatchEvent(new CustomEvent('knoxia:vfs-changed'));
}

// ── ghost.knoxia after midnight ───────────────────────────────────────────
function storyAct3Page(host, path, buildBase) {
    // After the ending, story/act5.js decides (homepage, ghost.knoxia).
    if (typeof storyAct5Page === 'function') { const ended = storyAct5Page(host, path, buildBase); if (ended) return ended; }
    if (host !== 'ghost.knoxia' || World.act() < 3 || World.flag('adminUnlocked')) return null;
    if (!World.isMidnightWindow()) {
        return {
            title: 'The page cannot be displayed', zone: 'Local intranet',
            html: `<div class="ie-error-page"><div class="ie-error-icon">!</div><div><h1>The page cannot be displayed</h1>
                <p>ghost.knoxia is not answering right now.</p><hr>
                <p>Service hours: <b>00:00 – 04:00</b> (W. Europe Standard Time)</p>
                <p>Last activity: 17/03/2004 23:47</p><b>HTTP 503 - Service unavailable</b></div></div>`,
        };
    }
    setTimeout(() => World.setFlag('ghostPageSeen'), 0);
    const fragment = World.flag('fragment002');
    const name = World.displayName();
    const time = (() => { const s = World.stockholm(); return `${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}`; })();
    return {
        title: 'session 0317', zone: 'Local intranet',
        html: `<div class="ghost-last">
            <div class="ghost-last-screen${fragment ? ' has-fragment' : ''}">
                <div class="ghost-last-bar"><span>Sound Recorder - session_0317</span><i>_ □ ×</i></div>
                <div class="ghost-last-body">
                    <div class="ghost-last-wave">${ghostWaveSvg()}</div>
                    <div class="ghost-last-row"><span>Position: 77.40 sec.</span><span>Length: 77.40 sec.</span></div>
                    <div class="ghost-last-row"><span>● REC</span><span class="ghost-blink">not saved</span></div>
                </div>
                ${fragment ? `<div class="ghost-last-note"><b>untitled - Notepad</b><pre>the hook is the last thing left. it keeps opening my files. it took the disk and hid it with the trash so i'd stop looking.</pre></div>` : ''}
            </div>
            <p class="ghost-last-line">the pet took the disk.</p>
            <small class="ghost-last-meta">ADMINISTRATOR — session 0317 — idle since 23:47 — viewer: ${name.replace(/[<>&"]/g, '')} — local time ${time}</small>
        </div>`,
    };
}

// A recorded take that stops dead at 3:17.4 (flat line on the right).
function ghostWaveSvg() {
    let seed = 317, points = [];
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let x = 0; x <= 300; x += 2) {
        const live = x < 262;
        const env = live ? 0.35 + 0.65 * Math.abs(Math.sin(x / 23)) : 0;
        points.push(`${x},${(22 + (rand() - 0.5) * 38 * env).toFixed(1)}`);
    }
    return `<svg viewBox="0 0 300 44" preserveAspectRatio="none"><polyline points="${points.join(' ')}" fill="none" stroke="#2fff2f" stroke-width="1"/></svg>`;
}

// ── ghost.exe escalation ──────────────────────────────────────────────────
let ghostKills = 0;
function storyGhostKilled() {
    ghostKills++;
    const scares = !World.prefs.reduceScares();
    const late = World.isMidnightWindow();
    const n = ghostKills;
    if (n === 1) {
        showTrayBalloon({ title: 'ghost.exe', icon: 'warning', text: 'ghost.exe has been restarted by Session 0317.' });
    } else if (n === 2) {
        showTrayBalloon({ title: 'Administrator', icon: 'info', text: late ? "don't. i'm right here." : "don't." });
    } else if (n === 3) {
        ghostTypesInNotepad(late ? "please stop closing me. i'm trying to save it" : 'still here');
    } else if (n === 4) {
        if (scares) flickerScreen();
        if (typeof KBit !== 'undefined' && KBit.visible) setTimeout(() => KBit.say("let it go. he's not really there. only i am."), 900);
    } else {
        xpMessageBox({ title: 'ghost.exe', icon: 'error', text: 'ghost.exe is required by Session 0317 and cannot be terminated.\n\nThe session must be logged on to end it.' });
    }
}
function ghostTypesInNotepad(text) {
    const path = 'ghost_untitled.txt';
    saveNote(path, '');
    const win = openNotepad(path, { type: 'text', label: 'Untitled', content: '' });
    const area = (win?.el || document).querySelector?.('.notepad-textarea') || [...document.querySelectorAll('.notepad-textarea')].at(-1);
    if (!area) return;
    area.readOnly = true;
    let i = 0;
    const type = () => {
        if (!area.isConnected) return;
        area.value = text.slice(0, ++i);
        if (i < text.length) setTimeout(type, 90 + Math.random() * 160);
        else { area.readOnly = false; saveNote(path, area.value); }
    };
    setTimeout(type, 900);
}
function flickerScreen() {
    const layer = document.getElementById('os-layer') || document.body;
    const veil = el('div', 'act3-flicker');
    veil.innerHTML = '<span>SESSION 0317</span>';
    layer.appendChild(veil);
    playUISound('error');
    setTimeout(() => veil.remove(), 900);
}

// ── Task Manager → Users → Send Message... ────────────────────────────────
function storySendAdminMessage() {
    const id = 'tm_send_message';
    if (windows.find(w => w.id === id)) { focusWindow(id); return; }
    const body = el('div', 'tm-send');
    body.innerHTML = '<label>Message title:</label><input type="text" value="Message from ' + World.displayName().replace(/[<>&"]/g, '') + '"><label>Message:</label><textarea rows="5"></textarea>';
    const actions = el('div', 'tm-actions');
    const send = el('button', 'xp-button'); send.type = 'button'; send.textContent = 'OK';
    const cancel = el('button', 'xp-button'); cancel.type = 'button'; cancel.textContent = 'Cancel';
    actions.append(send, cancel); body.appendChild(actions);
    createWindow({ id, title: 'Send Message', width: 340, height: 260, iconType: 'taskmgr', content: body });
    setTimeout(() => body.querySelector('textarea')?.focus(), 50);
    cancel.addEventListener('click', () => closeWindow(id));
    send.addEventListener('click', () => {
        const typed = body.querySelector('textarea').value.trim();
        closeWindow(id);
        setTimeout(() => {
            const late = World.isMidnightWindow();
            let reply;
            if (World.flag('ghostPageSeen')) reply = 'the trash. it hid the disk with the trash.';
            else if (late) reply = 'ghost.knoxia\n\nnow. while it is dark.';
            else reply = "not now. it's too bright, it can see everything.\ncome back after 12.";
            if (/\b(who|name)\b/i.test(typed) && !World.flag('ghostPageSeen')) reply = "you know who i am. you've been in my files.\n\n" + reply;
            xpMessageBox({ title: 'Message from ADMINISTRATOR (Session 0317)', icon: 'info', text: reply, width: 360 });
        }, 2400 + Math.random() * 1800);
    });
}

// ── Taskbar right-click → Task Manager ────────────────────────────────────
document.addEventListener('contextmenu', event => {
    const bar = event.target.closest?.('#taskbar');
    if (!bar || event.target.closest('#start-btn, #system-tray')) return;
    event.preventDefault();
    const desktop = document.getElementById('desktop');
    const rect = (desktop || document.body).getBoundingClientRect();
    buildContextMenu([
        { label: 'Toolbars', disabled: true },
        null,
        // Polish round 4 (U1): these work now (os/wm-extras.js). Show the Desktop toggles like XP.
        { label: 'Cascade Windows', action: cascadeWindows },
        { label: 'Tile Windows Vertically', action: tileWindowsVertically },
        { label: windows.some(w => !w.minimized) ? 'Show the Desktop' : 'Show Open Windows', iconType: 'computer', action: showDesktopToggle },
        null,
        { label: 'Task Manager', iconType: 'taskmgr', action: () => launchApp('task_manager') },
        null,
        { label: 'Lock the Taskbar', disabled: true },
        { label: 'Properties', action: () => launchApp('display_properties') },
    ], event.clientX - rect.left, event.clientY - rect.top);
    const menu = document.getElementById('xp-context-menu');
    if (menu) {
        const bottomLimit = bar.getBoundingClientRect().top - rect.top;
        const top = Math.min(parseFloat(menu.style.top), bottomLimit - menu.offsetHeight - 2);
        menu.style.top = Math.max(0, top) + 'px';
    }
});

// ── Boot hook (called from story/acts12.js storyOnBoot) ───────────────────
function storyAct3Boot() {
    if (World.act() >= 3) installRecycledDrive();
    if (World.act() !== 3) return;
    setTimeout(ghostCpuBalloon, 45000);
    // Act 3 atmosphere: at midnight the Administrator is "awake".
    if (World.isMidnightWindow() && !World.flag('ghostPageSeen')) {
        setTimeout(() => showTrayBalloon({ title: 'Session 0317', icon: 'info', text: 'Administrator is active.', duration: 6000,
            onClick: () => launchApp('task_manager') }), 25000);
    }
}
