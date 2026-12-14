/**
 * KnoxiaOS — story/acts12.js
 * Story wiring for Acts 1-2 (see the Story Bible, "The clue chain").
 *
 *   Step 1  Knoxia Today changes between visits            storyInternalPage()
 *   Step 2  UNKNOWN CONTACT comes online for a moment      showUnknownContact()
 *   Step 3  offline message.txt installs the Receiver      storyOnFileOpened()
 *   Step 4-5 Receiver frequencies                          apps/receiver.js, apps/cmd.js
 *   Step 6  session_backup.zip                             apps/zip.js (+ installSessionBackup here)
 *   Step 7  static.wav waterfall                           storyOnTrackEnded() + apps/media-player.js
 *   Step 8  Registry Editor                                apps/regedit.js
 *
 * Hooks called from the OS: storyOnBoot (os/boot.js), storyInternalPage
 * (apps/internet-explorer.js), storyOnFileOpened (apps/notepad.js),
 * storyOnTrackEnded (os/core.js loadTrack).
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

let storyBootedAt = 0;
let storyContactTimer = null;

// ── Step 6 payload: the extracted backup (also restored on later visits) ──
const SESSION_BACKUP_FILES = {
    'readme_admin.txt': {
        type: 'text', label: 'readme_admin.txt', size: '1 KB', modified: 'March 17, 2004',
        content: "if anyone finds this, don't let the pet read it.\n\nit won't let me save. every time i try it says the file is in use.\nthe take is good. it's the best one. i'm not losing it again.\n\ni hid the session where it can't look.\nlisten to the static. it isn't static.\n\n- A",
    },
    'static.wav': {
        type: 'audio', label: 'static.wav', url: './audio/static.mp3', spectral: true,
        size: '2.4 MB', modified: 'March 17, 2004',
    },
};
function installSessionBackup() {
    const downloads = VFS['My Documents'].children['Downloads'].children;
    if (!downloads['session_backup']) {
        downloads['session_backup'] = { type: 'folder', modified: 'March 17, 2004', children: { ...SESSION_BACKUP_FILES } };
    }
    if (downloads['session_backup.zip']) downloads['session_backup.zip'].extracted = true;
    const staticTrack = SESSION_BACKUP_FILES['static.wav'];
    if (!playlist.some(track => track.url === staticTrack.url)) playlist.push(staticTrack);
    window.dispatchEvent(new CustomEvent('knoxia:music-library-updated'));
    window.dispatchEvent(new CustomEvent('knoxia:vfs-changed'));
}
if (World.flag('zipOpened')) installSessionBackup();

// ── Step 1: Knoxia Today edits ────────────────────────────────────────────
// 1 = original · 2 = one word changed · 3 = new headline · 5 = session.knoxia link
function knoxiaTodayVariant() {
    const visits = World.visits().count;
    let variant = visits >= 5 ? 5 : visits >= 3 ? 3 : visits >= 2 ? 2 : 1;
    // Visitors who only come once still see the edit: after 6 minutes on the
    // machine, the headline changes while they're away from the page.
    if (variant === 1 && storyBootedAt && Date.now() - storyBootedAt > 6 * 60 * 1000) variant = 2;
    if (variant === 1 && World.flag('contactPinged')) variant = 2;
    return variant;
}
function storyInternalPage(host, path, buildBase) {
    // Act 3+ pages (story/act3.js) take priority, e.g. ghost.knoxia after midnight.
    if (typeof storyAct3Page === 'function') { const late = storyAct3Page(host, path, buildBase); if (late) return late; }
    if (host === 'home.knoxia') {
        const page = buildBase(host);
        const variant = knoxiaTodayVariant();
        if (variant >= 2) {
            page.html = page.html.replace('<h1>Your digital world is still here.</h1>', '<h1>Your digital world is still recording.</h1>');
            if (!World.flag('homepageChanged')) setTimeout(() => World.setFlag('homepageChanged'), 0);
        }
        if (variant >= 3) {
            page.html = page.html.replace('<h2>Today on Knoxia</h2>',
                '<h2>Today on Knoxia</h2><article><b>Is the receiver still on?</b><span>Nobody has checked it since 11:47 PM.</span></article>');
        }
        if (typeof KnoxiaMeteor !== 'undefined') page.html = KnoxiaMeteor.headline(page.html); // meteor news
        if (variant >= 5) {
            page.html = page.html.replace('<h3>QUICK LINKS</h3>', '<h3>QUICK LINKS</h3><a data-ie-href="http://session.knoxia/">session.knoxia</a>');
        }
        return page;
    }
    if (host === 'archive.knoxia' && knoxiaTodayVariant() >= 5) {
        const page = buildBase(host);
        page.html = page.html.replace('<small>[ index record damaged ]</small>', '<small>session.knoxia — [ index record damaged ]</small>');
        return page;
    }
    if (host === 'session.knoxia') {
        return {
            title: 'The page cannot be displayed', zone: 'Local intranet',
            html: '<div class="ie-error-page"><div class="ie-error-icon">!</div><div><h1>The page cannot be displayed</h1><p>The address exists, but this machine does not currently remember it.</p><hr><p>Session 0317 is still open in another user account.</p></div></div>',
        };
    }
    return null;
}

// ── Polish round 3 (U3): the first nudge ──────────────────────────────────
// A new visitor gets one gentle push toward the homepage about 35 s after the
// welcome note: a Knoxia Today balloon. It only shows once per browser, only
// before the story has started, and not if Internet Explorer is already open.
// Seeing the homepage early matters: Step 1 is noticing that it changes.
const STORY_NUDGE_KEY = 'knoxia_story_nudge_shown';
World.on('reset', () => { try { localStorage.removeItem(STORY_NUDGE_KEY); } catch (error) { /* ignore */ } });
function storyFirstNudge() {
    let shown = false;
    try { shown = localStorage.getItem(STORY_NUDGE_KEY) === '1'; } catch (error) { /* private mode */ }
    if (shown || World.flag('contactPinged') || World.flag('homepageChanged')) return;
    setTimeout(function tryNudge() {
        if (document.getElementById('os-layer')?.style.display === 'none') return;
        if (document.querySelector('[data-win-id="internet_explorer"]') || World.flag('contactPinged')) return;
        if (document.getElementById('knoxia-first-run') || document.getElementById('screensaver')) { setTimeout(tryNudge, 10000); return; }
        try { localStorage.setItem(STORY_NUDGE_KEY, '1'); } catch (error) { /* ignore */ }
        showTrayBalloon({
            title: 'Knoxia Today', icon: 'internet', duration: 12000,
            text: 'Your homepage has been updated.\nClick here to read today\'s headline.',
            onClick: () => launchApp('internet_explorer'),
        });
    }, 35000);
}

// ── Step 2: UNKNOWN CONTACT ───────────────────────────────────────────────
function scheduleUnknownContact() {
    clearTimeout(storyContactTimer);
    if (World.flag('contactPinged')) return;
    // Polish round 3 (U3): first visits used to wait 3 minutes for the first
    // story beat and some visitors left before it. Now 100 s, with the welcome
    // note and the Knoxia Today nudge (storyFirstNudge) filling the gap.
    const delay = World.visits().count >= 2 ? 45000 : 100000;
    storyContactTimer = setTimeout(function tryShow() {
        // Wait for a calm moment: not during first-run setup or the screensaver.
        const osHidden = document.getElementById('os-layer')?.style.display === 'none';
        if (osHidden) return; // shut down before it fired; the next boot reschedules it
        if (document.getElementById('knoxia-first-run') || document.getElementById('screensaver')) {
            storyContactTimer = setTimeout(tryShow, 15000);
            return;
        }
        showUnknownContact();
    }, delay);
}

function showUnknownContact() {
    if (World.flag('contactPinged') || document.querySelector('[data-win-id="unknown_contact"]')) return;
    // Polish round 3 (V7): the Messenger sign-in toast style, same as Ramsey's welcome note.
    showTrayBalloon({ variant: 'msn', title: 'MSN Messenger', heading: 'UNKNOWN CONTACT', text: 'has just signed in.', icon: 'unknown', duration: 6000 });

    const wrap = el('div', 'uc-window');
    const header = el('div', 'uc-header');
    const avatar = el('div', 'uc-avatar'); avatar.appendChild(makeXPIcon('unknown', 40));
    const who = el('div', 'uc-who');
    const name = el('b'); name.textContent = 'UNKNOWN CONTACT';
    const address = el('span'); address.textContent = '<offline@knoxia>';
    const status = el('span', 'uc-status'); status.textContent = 'Online';
    who.append(name, address, status);
    header.append(avatar, who);
    const log = el('div', 'uc-log'); log.setAttribute('aria-live', 'polite');
    const typing = el('div', 'uc-typing'); typing.textContent = 'UNKNOWN CONTACT is typing a message...';
    const compose = el('div', 'uc-compose');
    const input = document.createElement('textarea'); input.rows = 2; input.maxLength = 200; input.setAttribute('aria-label', 'Message');
    const send = el('button', 'xp-button'); send.type = 'button'; send.textContent = 'Send';
    compose.append(input, send);
    wrap.append(header, log, typing, compose);

    createWindow({ id: 'unknown_contact', title: 'UNKNOWN CONTACT - Conversation', width: 360, height: 340, iconType: 'msn', content: wrap, resizable: false });

    const transcript = [];
    const stamp = () => { const s = World.stockholm(); const h = s.hour % 12 || 12; return `${h}:${String(s.minute).padStart(2, '0')} ${s.hour < 12 ? 'AM' : 'PM'}`; };
    const line = (kind, text, author) => {
        const row = el('div', `uc-line uc-${kind}`);
        if (author) { const a = el('div', 'uc-author'); a.textContent = `${author} says:`; row.appendChild(a); }
        const t = el('div'); t.textContent = text; row.appendChild(t);
        log.appendChild(row); log.scrollTop = log.scrollHeight;
        transcript.push(kind === 'system' ? `[${stamp()}] ${text}` : `[${stamp()}] ${author}:\n${text}`);
    };
    const say = (text, typingMs, then) => {
        typing.style.visibility = 'visible';
        setTimeout(() => { typing.style.visibility = 'hidden'; line('them', text, 'UNKNOWN CONTACT'); playUISound('notify'); then && then(); }, typingMs);
    };
    let signedOut = false;
    say("it's still recording.", 2600, () => setTimeout(() => say('you left the receiver on again.', 3400, () => setTimeout(() => {
        signedOut = true;
        status.textContent = 'Offline'; status.classList.add('is-offline');
        line('system', 'UNKNOWN CONTACT has signed out.');
        World.setFlag('contactPinged');
        saveContactLog(transcript);
    }, 1800)), 1400));

    const sendReply = () => {
        const text = input.value.trim(); if (!text) return;
        input.value = '';
        line('me', text, World.displayName());
        if (signedOut) setTimeout(() => line('system', 'The following message could not be delivered to all recipients: UNKNOWN CONTACT appears to be offline.'), 500);
    };
    send.addEventListener('click', sendReply);
    input.addEventListener('keydown', event => {
        event.stopPropagation();
        if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendReply(); }
    });
}
function saveContactLog(transcript) {
    const logs = VFS['My Documents'].children['Messenger Logs'].children;
    const s = World.stockholm();
    const fileName = `unknown contact ${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}.txt`;
    logs[fileName] = { type: 'text', label: fileName, size: '1 KB', modified: 'Today', content: transcript.join('\n\n') };
    try { localStorage.setItem('knoxia_contact_log', JSON.stringify({ fileName, content: logs[fileName].content })); } catch (error) {}
    window.dispatchEvent(new CustomEvent('knoxia:vfs-changed'));
}
// Restore the saved conversation log on later visits.
try {
    const saved = JSON.parse(localStorage.getItem('knoxia_contact_log') || 'null');
    if (saved && World.flag('contactPinged')) {
        VFS['My Documents'].children['Messenger Logs'].children[saved.fileName] = { type: 'text', label: saved.fileName, size: '1 KB', modified: 'Earlier', content: saved.content };
    }
} catch (error) {}

// ── Step 3: reading offline message.txt installs the Receiver ─────────────
function storyOnFileOpened(path) {
    if (/Messenger Logs\/offline message\.txt$/.test(path) && !World.flag('receiverInstalled')) {
        setTimeout(installReceiver, 2500);
    }
}
function installReceiver() {
    if (World.flag('receiverInstalled')) return;
    World.setFlag('receiverInstalled');
    ensureReceiverTrayIcon(true);
    showTrayBalloon({
        title: 'Found New Hardware', icon: 'receiver', duration: 12000,
        text: 'KNOX-01 Receiver\nYour new hardware is installed and ready to use.',
        onClick: () => launchApp('receiver'),
    });
}
function ensureReceiverTrayIcon(blink = false) {
    if (!World.flag('receiverInstalled')) return;
    const tray = document.querySelector('#system-tray .tray-icons');
    if (!tray || tray.querySelector('.tray-receiver')) return;
    const icon = el('div', 'tray-icon tray-receiver' + (blink ? ' is-blinking' : ''));
    icon.title = 'KNOX-01 Receiver';
    icon.appendChild(makeXPIcon('receiver', 16));
    icon.addEventListener('click', event => { event.stopPropagation(); icon.classList.remove('is-blinking'); launchApp('receiver'); });
    tray.prepend(icon);
}

// ── Step 7: static.wav watched to the end in the waterfall ────────────────
function storyOnTrackEnded(track) {
    if (track?.spectral && windows.some(w => w.id === 'music_player' && !w.minimized)) {
        World.setFlag('staticDecoded');
    }
}

// ── Recovery Log notices ──────────────────────────────────────────────────
const RECOVERY_LOG_FLAGS = new Set([...World.STORY_STEPS.map(step => step.flag), 'signal001', 'fragment002']);
World.on('flag', ({ name, on }) => {
    if (!on || !RECOVERY_LOG_FLAGS.has(name) || !document.getElementById('taskbar')?.childElementCount) return;
    setTimeout(() => showTrayBalloon({
        title: 'Recovery Log updated', icon: 'recovery', duration: 6000,
        text: `${recoveryCount()} of ${RECOVERY_LOG_FLAGS.size} items recovered.`,
        onClick: () => launchApp('recovery_log'),
    }), 1600);
});
function recoveryCount() { return [...RECOVERY_LOG_FLAGS].filter(flag => World.flag(flag)).length; }

// ── Boot hook ─────────────────────────────────────────────────────────────
function storyOnBoot() {
    storyBootedAt = Date.now();
    ensureReceiverTrayIcon(false);
    scheduleUnknownContact();
    if (typeof storyAct3Boot === 'function') storyAct3Boot();
    if (typeof storyBootKbit === 'function') storyBootKbit();
    if (typeof KnoxiaPet !== 'undefined') KnoxiaPet.boot(); // Nibblo (os/pet.js) replaces K-Bit's idle presence
}
