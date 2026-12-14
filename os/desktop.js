/**
 * KnoxiaOS — os/desktop.js
 * Desktop icons, taskbar DOM, volume popup, online count, global events.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

// Polish B3: the Recycle Bin icon shows "full" while anything is in it.
function recycleBinIconType() {
    const bin = typeof VFS !== 'undefined' ? VFS['Recycle Bin']?.children : null;
    return bin && Object.keys(bin).length ? 'bin_full' : 'bin';
}
// Icon redo: XP-style tray icons (16×16, drawn on whole pixels so they stay crisp).
// vol / vol_mute follow the Mute box; net / net_off follow the browser's online state.
const TRAY_SVG = {
vol: `<svg width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="tvb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b9c0cc"/></linearGradient><linearGradient id="tvc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9edf3"/><stop offset="1" stop-color="#8d97a8"/></linearGradient></defs>
<path d="M1.5 5.5h3l4-3.5v12l-4-3.5h-3z" fill="url(#tvc)" stroke="#1e2a44" stroke-linejoin="round"/>
<path d="M2 6h2.5v4H2z" fill="url(#tvb)"/>
<path d="M10.5 5.6c1.3 1.3 1.3 3.5 0 4.8M12.3 3.8c2.3 2.3 2.3 6.1 0 8.4" fill="none" stroke="#1e2a44" stroke-width="2.6" stroke-linecap="round"/>
<path d="M10.5 5.6c1.3 1.3 1.3 3.5 0 4.8M12.3 3.8c2.3 2.3 2.3 6.1 0 8.4" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/></svg>`,
vol_mute: `<svg width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="tvc2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9edf3"/><stop offset="1" stop-color="#8d97a8"/></linearGradient></defs>
<path d="M1.5 5.5h3l4-3.5v12l-4-3.5h-3z" fill="url(#tvc2)" stroke="#1e2a44" stroke-linejoin="round"/>
<circle cx="11.5" cy="10.5" r="3.6" fill="#fff" stroke="#c4170a" stroke-width="1.6"/><path d="M9 13 L14 8" stroke="#c4170a" stroke-width="1.6"/></svg>`,
net: `<svg width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="tns" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fd0ff"/><stop offset="1" stop-color="#1f5fd6"/></linearGradient></defs>
<rect x="0.5" y="1.5" width="9" height="7" rx="1" fill="#e8ecf2" stroke="#1e2a44"/><rect x="2" y="3" width="6" height="4" fill="url(#tns)"/><path d="M3.5 9.5h3v1h-3z" fill="#5c6880"/>
<rect x="6.5" y="6.5" width="9" height="7" rx="1" fill="#e8ecf2" stroke="#1e2a44"/><rect x="8" y="8" width="6" height="4" fill="url(#tns)"/><path d="M9.5 14h3v1.5h-3z" fill="#5c6880"/>
<path d="M2.5 3.5h2" stroke="#fff" opacity=".8"/><path d="M8.5 8.5h2" stroke="#fff" opacity=".8"/></svg>`,
net_off: `<svg width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
<rect x="0.5" y="1.5" width="9" height="7" rx="1" fill="#e8ecf2" stroke="#1e2a44"/><rect x="2" y="3" width="6" height="4" fill="#5d6675"/><path d="M3.5 9.5h3v1h-3z" fill="#5c6880"/>
<rect x="6.5" y="6.5" width="9" height="7" rx="1" fill="#e8ecf2" stroke="#1e2a44"/><rect x="8" y="8" width="6" height="4" fill="#5d6675"/><path d="M9.5 14h3v1.5h-3z" fill="#5c6880"/>
<circle cx="12" cy="4" r="3.3" fill="#e8401f" stroke="#7a0f02"/><path d="M10.6 2.6l2.8 2.8M13.4 2.6l-2.8 2.8" stroke="#fff" stroke-width="1.2"/></svg>`,
};

function setTrayIcon(holder, key, title) {
    if (!holder || holder.dataset.icon === key) return;
    holder.dataset.icon = key;
    holder.innerHTML = TRAY_SVG[key];
    if (title) holder.title = title;
}
function refreshVolumeTrayIcon() {
    const muted = typeof mixMuted === 'function' ? mixMuted('master') || mixLevel('master') === 0 : false;
    setTrayIcon(document.querySelector('#system-tray .tray-vol'), muted ? 'vol_mute' : 'vol', muted ? 'Volume (muted)' : 'Volume');
}
function refreshNetTrayIcon() {
    const on = navigator.onLine !== false;
    setTrayIcon(document.querySelector('#system-tray .tray-net'), on ? 'net' : 'net_off',
        on ? 'KNOX-NET: Connected\nSpeed: 56.0 Kbps' : 'KNOX-NET: Not connected\nLive visitors and the guestbook need a connection.');
}
window.addEventListener('knoxia:mix', refreshVolumeTrayIcon);
window.addEventListener('online', refreshNetTrayIcon);
window.addEventListener('offline', refreshNetTrayIcon);

function refreshRecycleBinIcon() {
    const holder = document.querySelector('#desktop .desktop-icon[data-app-id="recycle_bin"] .dsk-icon-img');
    if (!holder) return;
    const type = recycleBinIconType();
    if (holder.dataset.type === type) return;
    holder.dataset.type = type;
    holder.innerHTML = ''; holder.appendChild(makeXPIcon(type, 32));
}
window.addEventListener('knoxia:vfs-changed', refreshRecycleBinIcon);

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
        const iconType = def.id === 'recycle_bin' ? recycleBinIconType() : def.iconType;
        img.dataset.type = iconType;
        img.appendChild(makeXPIcon(iconType, 32));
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

    // Polish round 4 (U4): the tray speaker is the master volume (os/mixer.js),
    // like XP. The Media Player keeps its own slider for music.
    const currentVol = mixLevel('master');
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
        setMix('master', ratio * 100);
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
        setMix('master', ratio * 100);
    });

    // Divider
    const div2 = el('div');
    div2.style.cssText = 'width:40px;height:1px;background:linear-gradient(90deg,transparent,#aca899,transparent);';

    // Mute checkbox row
    const muteRow = el('div');
    muteRow.style.cssText = 'display:flex;align-items:center;gap:4px;cursor:pointer;';
    const muteCheck = el('input'); muteCheck.type = 'checkbox';
    muteCheck.style.cssText = 'cursor:pointer;margin:0;width:11px;height:11px;';
    muteCheck.checked = mixMuted('master');
    const muteLbl = el('label');
    muteLbl.style.cssText = 'font-size:9px;color:#000;cursor:pointer;';
    muteLbl.textContent = 'Mute';
    muteRow.append(muteCheck, muteLbl);
    muteRow.addEventListener('click', () => {
        muteCheck.checked = !muteCheck.checked;
        setMixMuted('master', muteCheck.checked);
        refreshVolumeTrayIcon();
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

async function updateOnlineCount() {
    if (document.hidden) return; // polish round 5 (R1): no polling in a hidden tab
    try {
        // apps/visitors.js keeps the count live while the desktop is open
        if (typeof KnoxiaVisitors !== 'undefined') return;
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
    // (old white outline speaker SVG replaced by the XP tray icon, set after the tray is built)
    volIco.addEventListener('click', (e) => { e.stopPropagation(); showVolumePopup(volIco); });
    // XP: double-click or right-click the speaker for the full Volume Control.
    volIco.addEventListener('dblclick', (e) => { e.stopPropagation(); document.getElementById('vol-popup')?.remove(); openVolumeControl(); });
    volIco.addEventListener('contextmenu', (e) => {
        e.preventDefault(); e.stopPropagation();
        const d = document.getElementById('desktop').getBoundingClientRect();
        buildContextMenu([
            { label: 'Open Volume Control', iconType: 'wmp', action: openVolumeControl },
            { label: 'Adjust Audio Properties', action: () => launchApp('sound_settings') },
        ], e.clientX - d.left, Math.min(e.clientY - d.top, d.height - 60));
    });

    // Network icon — CSS globe
    const netIco = el('div', 'tray-icon tray-net');
    netIco.title = 'Connected';
    netIco.style.cssText = 'padding:0 3px;display:flex;align-items:center;';
    // (old white outline globe SVG replaced by the XP tray icon, set after the tray is built)

    trayIcons.append(onlineIco, volIco, netIco);
    const clock = el('div', ''); clock.id = 'clock';
    tray.append(trayIcons, clock);
    taskbar.appendChild(tray);
    refreshVolumeTrayIcon(); refreshNetTrayIcon();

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

function attachGlobalEvents() {
    if (globalEventsAttached) return;
    globalEventsAttached = true;
    document.addEventListener('mousemove', (e) => {
        if (!dragState) return;
        const desktop = document.getElementById('desktop');
        const dr = desktop.getBoundingClientRect();
        // Polish round 4 (U1): like XP, a window can be pushed partly off screen
        // (it used to stop at every edge). At least 90 px of it stays on screen
        // sideways, and the title bar never goes above the top or under the taskbar.
        const ww = dragState.win.offsetWidth;
        const nx = Math.max(90 - ww, Math.min(e.clientX - dr.left - dragState.offsetX, desktop.offsetWidth - 90));
        const ny = Math.max(0, Math.min(e.clientY - dr.top  - dragState.offsetY, desktop.offsetHeight - 28));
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
