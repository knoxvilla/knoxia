/**
 * KnoxiaOS — os/boot.js
 * Welcome note, recovered toasts, shutdown hand-off, initOS / bootDesktop and the window.KnoxiaOS export.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

function triggerShutdown() {
    if (audio) audio.pause();
    clearInterval(clockInterval);
    clearInterval(onlineCountInterval);
    clearTimeout(_ssTimer);
    document.getElementById('screensaver')?.remove();
    _ssActive = false;
    window.dispatchEvent(new CustomEvent('knoxiaos:shutdown'));
}

// Polish round 3 (V7): the welcome note and the "recovered" notices now use the
// shared tray styles from os/dialogs.js instead of three hand-built popups:
// Ramsey's note is an MSN Messenger toast, recovered files are yellow balloons.
// They queue, so they never stack on each other or on K-Bit's corner.
// (The old "Personal message" window and the custom recovered toast were replaced.)
function showWelcomePopup() {
    if (!document.getElementById('desktop')) return;
    if (readCachedFlag(WELCOME_MESSAGE_CACHE_KEY)) return;
    if (window._knoxiaos_welcomed) return;
    window._knoxiaos_welcomed = true;
    writeCachedFlag(WELCOME_MESSAGE_CACHE_KEY);
    const visitorName = World.name();
    showTrayBalloon({
        variant: 'msn', id: 'welcome-popup', icon: 'knox', from: 'Ramsey Knox', duration: 16000,
        text: `you made it${visitorName ? ', ' + visitorName : ''}. this machine holds songs, unfinished files, and a few things that weren't meant to survive. look around. start with the homepage.`,
        onClick: () => launchApp('internet_explorer'),
    });
    // U3: the first nudge into the story comes from the welcome note itself
    // (above) and a Knoxia Today balloon a little later (story/acts12.js).
    if (typeof storyFirstNudge === 'function') storyFirstNudge();
}

function showRecoveredSignalToast() {
    recoveredSignalNoticePending = false;
    showTrayBalloon({
        title: 'New archive data recovered', icon: 'folder', duration: 9000,
        text: 'KNOX-01 transmission saved to Recovered Signals.\nClick to open the folder.',
        onClick: () => openExplorer('My Documents/Recovered Signals'),
    });
}

function showRecoveredFragmentToast() {
    recoveredFragmentNoticePending = false;
    showTrayBalloon({
        title: 'Visual fragment recovered', icon: 'image', duration: 9000,
        text: 'Bliss at Night unlocked in My Pictures.\nClick to open the folder.',
        onClick: () => openExplorer('My Documents/My Pictures'),
    });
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
    // First visit: ask the visitor's name (os/first-run.js), then the welcome note.
    if (!World.flag('nameAsked')) setTimeout(() => showFirstRunSetup(() => setTimeout(showWelcomePopup, 700)), 900);
    else setTimeout(showWelcomePopup, 2200);
    if (recoveredSignalNoticePending) setTimeout(showRecoveredSignalToast, 3400);
    if (recoveredFragmentNoticePending) setTimeout(showRecoveredFragmentToast, 4600);
    // Story wiring for Acts 1-2 (story/acts12.js): tray icons, UNKNOWN CONTACT timer.
    if (typeof storyOnBoot === 'function') storyOnBoot();
    if (typeof weatherOnBoot === 'function') weatherOnBoot(); // os/weather.js: Stockholm weather on the glass
    if (typeof storyAliveBoot === 'function') storyAliveBoot(); // story/alive.js: voicemail tray, special dates
    if (typeof visitorsOnBoot === 'function') visitorsOnBoot(); // apps/visitors.js: live cursors of other visitors
    if (typeof crtEffectsOnBoot === 'function') crtEffectsOnBoot(); // os/crt-effects.js: tube warm-up, act glitches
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
