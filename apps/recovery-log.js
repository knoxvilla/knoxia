/**
 * KnoxiaOS — apps/recovery-log.js
 * System Restore-style log of what the visitor has recovered. Shows a count and
 * the items already found, never hints about the rest.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

// What each recovered item is called in the log (visitor-facing wording).
const RECOVERY_LOG_LABELS = {
    homepageChanged: 'Knoxia Today: unexpected edit',
    contactPinged: 'Messenger: UNKNOWN CONTACT',
    receiverInstalled: 'Hardware: KNOX-01 Receiver',
    freq10214: 'Receiver: carrier at 102.14',
    freq9147: 'Receiver: carrier at 91.47',
    zipOpened: 'Archive: session_backup.zip',
    staticDecoded: 'Audio: static.wav',
    registryKeyFound: 'Registry: KBIT\\Quarantine',
    taskmgrUsersSeen: 'Session: Administrator (disconnected)',
    ghostPageSeen: 'Network: ghost.knoxia',
    recycleBlocked: 'Recycle Bin: A_drive.img',
    kbitRemoved: 'Program removed: kbit.exe',
    driveRestored: 'Drive A: restored',
    adminUnlocked: 'Session 0317 recovered',
    signal001: 'Signal: KNOX-01 transmission 001',
    fragment002: 'Signal: display fragment 002',
};

function openRecoveryLog() {
    const existing = windows.find(w => w.id === 'recovery_log');
    if (existing) { focusWindow('recovery_log'); return existing; }
    const body = el('div', 'recovery-log');
    const side = el('div', 'recovery-side');
    side.appendChild(makeXPIcon('recovery', 64));
    const sideText = el('p'); sideText.textContent = 'KnoxiaOS keeps a record of everything recovered from this machine. Recovered items are never lost.';
    side.appendChild(sideText);
    const main = el('div', 'recovery-main');
    const heading = el('h2'); heading.textContent = 'Recovery Log';
    const count = el('div', 'recovery-count');
    const list = el('div', 'recovery-list');
    main.append(heading, count, list);
    body.append(side, main);

    function render() {
        const flags = Object.keys(RECOVERY_LOG_LABELS);
        const found = flags.filter(flag => World.flag(flag))
            .map(flag => ({ flag, at: World._state().flags[flag] || 0 }))
            .sort((a, b) => a.at - b.at);
        count.textContent = `${found.length} of ${flags.length} items recovered.`;
        list.innerHTML = '';
        if (!found.length) {
            const empty = el('div', 'recovery-empty'); empty.textContent = 'Nothing has been recovered yet.';
            list.appendChild(empty);
        }
        found.forEach(({ flag, at }) => {
            const row = el('div', 'recovery-row');
            const check = el('span', 'recovery-check'); check.textContent = '✓';
            const label = el('span'); label.textContent = RECOVERY_LOG_LABELS[flag];
            const when = el('span', 'recovery-when');
            if (at) { const s = World.stockholm(new Date(at)); when.textContent = `${String(s.day).padStart(2, '0')}/${String(s.month).padStart(2, '0')}/${s.year} ${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}`; }
            row.append(check, label, when);
            list.appendChild(row);
        });
        const missing = flags.length - found.length;
        if (missing > 0) {
            const rest = el('div', 'recovery-missing');
            rest.textContent = `${missing} item${missing === 1 ? '' : 's'} not yet recovered.`;
            list.appendChild(rest);
        }
    }
    render();
    const offFlag = World.on('flag', render);
    const winObj = createWindow({ id: 'recovery_log', title: 'Recovery Log', width: 520, height: 380, iconType: 'recovery', content: body });
    const observer = new MutationObserver(() => { if (!winObj.el.isConnected) { offFlag(); observer.disconnect(); } });
    observer.observe(document.getElementById('desktop'), { childList: true });
    return winObj;
}
