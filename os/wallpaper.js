/**
 * KnoxiaOS — os/wallpaper.js
 * Desktop wallpaper list and switching.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

const WALLPAPERS = {
    bliss: { label:'Bliss', url:'./wallpaper.jpg' },
    night: { label:'Bliss at Night', url:'./wallpaper_night.jpg' },
};

function applyDesktopWallpaper(id, persist = true) {
    if (!WALLPAPERS[id]) return;
    if (id === 'night' && !readCachedFlag(RECOVERED_FRAGMENT_CACHE_KEY)) return;
    const desktop = document.getElementById('desktop');
    if (desktop) desktop.style.backgroundImage = `url("${WALLPAPERS[id].url}")`;
    // os/living-wallpaper.js: Bliss gets the animated, weather-reactive version
    if (typeof KnoxiaLiving !== 'undefined') setTimeout(() => KnoxiaLiving.sync(), 0);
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
