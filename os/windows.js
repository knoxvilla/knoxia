/**
 * KnoxiaOS — os/windows.js
 * Window manager, taskbar buttons, UI sounds, clock, window resizing, context menus.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

function createWindow({ id, title, width, height, x, y, content, iconType, resizable }) {
    const existing = windows.find(w => w.id === id);
    if (existing) { if (existing.minimized) restoreWindow(id); else focusWindow(id); return existing; }

    const desktop = document.getElementById('desktop');
    const dw = desktop.offsetWidth, dh = desktop.offsetHeight;
    width = Math.min(width, Math.max(220, dw - 12));
    height = Math.min(height, Math.max(120, dh - 12));
    // Polish round 2 (V4): XP-style placement.
    //   dialogs: centred over the window they belong to (or the screen)
    //   apps: where you last left them this visit, else cascaded 26 px down
    //   and right from the top window, else centred
    const isDialog = /^(msgbox_|prompt_|print_dialog|guestbook_sign|tm_send_message|kbit_uninstall|dialup|zip_password|zip_extract)/.test(id);
    const saved = (() => { try { return JSON.parse(sessionStorage.getItem('knoxia_winpos') || '{}')[id]; } catch (e) { return null; } })();
    const top = windows.filter(w => !w.minimized && !/^(msgbox_|prompt_)/.test(w.id)).sort((a, b) => (parseInt(b.el.style.zIndex) || 0) - (parseInt(a.el.style.zIndex) || 0))[0];
    if (x == null || y == null) {
        if (isDialog && top) {
            x = top.el.offsetLeft + Math.round((top.el.offsetWidth - width) / 2);
            y = top.el.offsetTop + Math.round((top.el.offsetHeight - height) / 2);
        } else if (!isDialog && saved) {
            x = saved.x; y = saved.y;
            if (resizable !== false && saved.w && saved.h) { width = Math.min(saved.w, dw - 12); height = Math.min(saved.h, dh - 12); }
        } else if (!isDialog && top) {
            x = top.el.offsetLeft + 26; y = top.el.offsetTop + 26;
            if (x + width > dw - 10 || y + height > dh - 10) { x = 40 + (windows.length * 26) % 120; y = 30 + (windows.length * 26) % 90; }
        } else {
            x = Math.floor((dw - width) / 2);
            y = Math.max(20, Math.floor((dh - height) / 2) - 20);
        }
    }
    x = Math.max(0, Math.min(x, dw - width));
    y = Math.max(0, Math.min(y, dh - height));

    const win = el('div', 'xp-window');
    win.dataset.winId = id;
    win.setAttribute('role', 'dialog');
    win.setAttribute('aria-label', title);
    win.style.cssText = `width:${width}px;height:${height}px;left:${x}px;top:${y}px;`;
    win.style.zIndex = ++nextZ;

    // Titlebar
    const titlebar = el('div', 'xp-titlebar');
    const ico = el('div', 'xp-titlebar-icon');
    if (iconType) ico.appendChild(makeXPIcon(iconType, 16));
    const titleEl = el('div', 'xp-titlebar-title');
    titleEl.textContent = title;

    const controls = el('div', 'xp-controls');
    const minBtn   = el('button', 'xp-btn xp-btn-minimize'); minBtn.textContent   = '−';
    const maxBtn   = el('button', 'xp-btn xp-btn-maximize'); maxBtn.textContent   = '□';
    const closeBtn = el('button', 'xp-btn xp-btn-close');    closeBtn.textContent = '✕';
    [minBtn, maxBtn, closeBtn].forEach(button => { button.type = 'button'; });
    minBtn.setAttribute('aria-label', `Minimize ${title}`); minBtn.title = 'Minimize';
    maxBtn.setAttribute('aria-label', `Maximize ${title}`); maxBtn.title = 'Maximize';
    closeBtn.setAttribute('aria-label', `Close ${title}`); closeBtn.title = 'Close';
    controls.append(minBtn, maxBtn, closeBtn);
    titlebar.append(ico, titleEl, controls);

    const body = el('div', 'xp-window-body');
    if (content) body.appendChild(content);
    win.append(titlebar, body);
    desktop.appendChild(win);
    win.classList.add('xp-window-opening');
    win.addEventListener('animationend', () => win.classList.remove('xp-window-opening'), { once: true });
    playUISound('open');

    const winObj = { id, el: win, titlebar, body, minimized: false, maximized: false,
        normalRect: { x, y, w: width, h: height }, title, iconType,
        resizable: resizable !== false, motion: null };
    windows.push(winObj);
    // Lets story code (K-Bit, hints) react to apps opening and closing.
    winObj.openedAt = Date.now();
    window.dispatchEvent(new CustomEvent('knoxia:window-opened', { detail: { id, title } }));
    focusWindow(id);
    setTimeout(updateTaskbar, 80);

    // Make window resizable
    if (winObj.resizable) makeResizable(win, winObj);
    else {
        maxBtn.disabled = true;
        maxBtn.setAttribute('aria-disabled', 'true');
        maxBtn.title = 'This window cannot be maximized';
    }

    // Drag
    titlebar.addEventListener('mousedown', (e) => {
        if ([minBtn, maxBtn, closeBtn].includes(e.target)) return;
        e.preventDefault();
        focusWindow(id);
        if (winObj.maximized) return;
        const r = win.getBoundingClientRect();
        dragState = { win, offsetX: e.clientX - r.left, offsetY: e.clientY - r.top };
    });
    titlebar.addEventListener('dblclick', (e) => {
        if ([minBtn, maxBtn, closeBtn].includes(e.target)) return;
        toggleMaximize(id);
    });

    closeBtn.addEventListener('click',   event => { event.stopPropagation(); closeWindow(id); });
    minBtn.addEventListener('click',     event => { event.stopPropagation(); minimizeWindow(id); });
    maxBtn.addEventListener('click',     event => { event.stopPropagation(); toggleMaximize(id); });
    win.addEventListener('mousedown',    () => focusWindow(id));

    return winObj;
}

function topVisibleWindow(excludeId = null) {
    return windows
        .filter(w => w.id !== excludeId && !w.minimized && !w.el.classList.contains('xp-window-closing'))
        .sort((a, b) => (Number(a.el.style.zIndex) || 0) - (Number(b.el.style.zIndex) || 0))
        .at(-1) || null;
}

function taskbarButtonFor(id) {
    return document.querySelector(`.taskbar-btn[data-win-id="${CSS.escape(id)}"]`);
}

function animateWindowTaskbar(w, restoring, onComplete) {
    w.motion?.cancel();
    const finish = () => { w.motion = null; onComplete(); };
    if (settingEnabled('reduce_motion', PREFERS_REDUCED_MOTION) || typeof w.el.animate !== 'function') {
        finish();
        return;
    }
    const winRect = w.el.getBoundingClientRect();
    const taskRect = taskbarButtonFor(w.id)?.getBoundingClientRect();
    const dx = taskRect ? taskRect.left + taskRect.width / 2 - (winRect.left + winRect.width / 2) : 0;
    const dy = taskRect ? taskRect.top + taskRect.height / 2 - (winRect.top + winRect.height / 2) : window.innerHeight - winRect.bottom;
    const full = { transform:'translate(0, 0) scale(1)', opacity:1, filter:'none' };
    const folded = { transform:`translate(${dx}px, ${dy}px) scale(.12)`, opacity:.08, filter:'brightness(1.35)' };
    w.motion = w.el.animate(restoring ? [folded, full] : [full, folded], {
        duration: restoring ? 190 : 170,
        easing: restoring ? 'cubic-bezier(.18,.85,.3,1)' : 'cubic-bezier(.55,.02,.9,.45)',
        fill:'both',
    });
    w.motion.finished.then(finish).catch(() => {});
}

function focusWindow(id) {
    const target = windows.find(w => w.id === id);
    if (!target || target.minimized) return;
    focusedId = id;
    windows.forEach(w => {
        const focused = w.id === id;
        if (focused) w.el.style.zIndex = ++nextZ;
        w.el.classList.toggle('focused',   focused);
        w.el.classList.toggle('unfocused', !focused);
    });
    updateTaskbar();
}

function closeWindow(id) {
    const idx = windows.findIndex(w => w.id === id);
    if (idx < 0) return;
    if (id === 'music_player') stopTrack();
    const winEl = windows[idx].el;
    if (winEl.classList.contains('xp-window-closing')) return;
    windows[idx].motion?.cancel();
    playUISound('close');
    window.dispatchEvent(new CustomEvent('knoxia:window-closed', { detail: { id, title: windows[idx].title, openMs: Date.now() - (windows[idx].openedAt || Date.now()) } }));
    // Polish round 2 (V4): remember where this window was, for this visit
    try {
        if (!/^(msgbox_|prompt_)/.test(id) && !windows[idx].maximized) {
            const all = JSON.parse(sessionStorage.getItem('knoxia_winpos') || '{}');
            all[id] = { x: winEl.offsetLeft, y: winEl.offsetTop, w: winEl.offsetWidth, h: winEl.offsetHeight };
            sessionStorage.setItem('knoxia_winpos', JSON.stringify(all));
        }
    } catch (e) {}
    winEl.classList.add('xp-window-closing');
    setTimeout(() => {
        winEl.remove();
        const i = windows.findIndex(w => w.id === id);
        if (i >= 0) windows.splice(i, 1);
        if (focusedId === id) {
            const next = topVisibleWindow();
            if (next) focusWindow(next.id);
            else { focusedId = null; updateTaskbar(); }
        } else updateTaskbar();
    }, 120);
}

function minimizeWindow(id) {
    const w = windows.find(w => w.id === id);
    if (!w || w.minimized) return;
    w.minimized = true;
    playUISound('minimize');
    updateTaskbar();
    animateWindowTaskbar(w, false, () => {
        w.el.style.display = 'none';
        if (focusedId === id) {
            const next = topVisibleWindow(id);
            if (next) focusWindow(next.id);
            else { focusedId = null; updateTaskbar(); }
        } else updateTaskbar();
    });
}

function restoreWindow(id) {
    const w = windows.find(w => w.id === id);
    if (!w) return;
    if (w.minimized) {
        const taskRect = taskbarButtonFor(id)?.getBoundingClientRect();
        w.minimized = false;
        w.el.style.display = 'flex';
        if (taskRect) w.el.dataset.restoreTaskX = String(taskRect.left + taskRect.width / 2);
        animateWindowTaskbar(w, true, () => {});
    }
    focusWindow(id);
    updateTaskbar();
}

function toggleMaximize(id) {
    const w = windows.find(w => w.id === id);
    if (!w || !w.resizable) return;
    const desktop = document.getElementById('desktop');
    const before = w.el.getBoundingClientRect();
    if (!w.maximized) {
        const r = w.el.getBoundingClientRect(), dr = desktop.getBoundingClientRect();
        w.normalRect = { x: r.left-dr.left, y: r.top-dr.top, w: w.el.offsetWidth, h: w.el.offsetHeight };
        Object.assign(w.el.style, { left:'0px', top:'0px', width: desktop.offsetWidth+'px', height: desktop.offsetHeight+'px' });
        w.maximized = true;
    } else {
        Object.assign(w.el.style, { left: w.normalRect.x+'px', top: w.normalRect.y+'px', width: w.normalRect.w+'px', height: w.normalRect.h+'px' });
        w.maximized = false;
    }
    w.el.classList.toggle('maximized', w.maximized);
    const btn = w.el.querySelector('.xp-btn-maximize');
    if (btn) {
        btn.textContent = w.maximized ? '❐' : '□';
        btn.title = w.maximized ? 'Restore Down' : 'Maximize';
        btn.setAttribute('aria-label', `${w.maximized ? 'Restore' : 'Maximize'} ${w.title}`);
    }
    if (!settingEnabled('reduce_motion', PREFERS_REDUCED_MOTION) && typeof w.el.animate === 'function') {
        const after = w.el.getBoundingClientRect();
        w.el.animate([
            { transform:`translate(${before.left-after.left}px, ${before.top-after.top}px) scale(${before.width/after.width}, ${before.height/after.height})` },
            { transform:'translate(0, 0) scale(1, 1)' },
        ], { duration:180, easing:'cubic-bezier(.2,.72,.3,1)' });
    }
}

function updateTaskbar() {
    const container = document.getElementById('taskbar-windows');
    if (!container) return;
    container.innerHTML = '';
    windows.forEach(w => {
        const btn = el('button', 'taskbar-btn' + (w.id === focusedId && !w.minimized ? ' active' : '') + (w.minimized ? ' minimized' : ''));
        btn.type = 'button';
        btn.dataset.winId = w.id;
        btn.title = w.title;
        btn.setAttribute('aria-label', `${w.minimized ? 'Restore' : (w.id === focusedId ? 'Minimize' : 'Switch to')} ${w.title}`);
        btn.setAttribute('aria-pressed', String(w.id === focusedId && !w.minimized));
        if (w.iconType) btn.appendChild(makeXPIcon(w.iconType, 14));
        const lbl = el('span'); lbl.textContent = w.title;
        btn.appendChild(lbl);
        btn.addEventListener('click', () => {
            if (w.minimized) restoreWindow(w.id);
            else if (w.id === focusedId) minimizeWindow(w.id);
            else focusWindow(w.id);
        });
        container.appendChild(btn);
    });
}

const _uiAudioCtx = registerAudioContext(new (window.AudioContext || window.webkitAudioContext)()); // polish round 5 (R4)

function playUISound(type) {
    if (!settingEnabled('ui_sounds', true)) return;
    try {
        const ctx = _uiAudioCtx;
        const g   = ctx.createGain();
        g.connect(mixOut(ctx, 'effects'));
        if (type === 'open') {
            const o = ctx.createOscillator();
            o.type = 'sine'; o.connect(g);
            g.gain.setValueAtTime(0, ctx.currentTime);
            g.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
            o.frequency.setValueAtTime(880, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
            o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.18);
        } else if (type === 'close') {
            const o = ctx.createOscillator();
            o.type = 'sine'; o.connect(g);
            g.gain.setValueAtTime(0, ctx.currentTime);
            g.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 0.005);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
            o.frequency.setValueAtTime(660, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.1);
            o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.12);
        } else if (type === 'minimize') {
            const o = ctx.createOscillator();
            o.type = 'sine'; o.connect(g);
            g.gain.setValueAtTime(0.06, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
            o.frequency.setValueAtTime(1000, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.08);
            o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.1);
        } else if (type === 'error') {
            // Low two-note "ding" for message boxes with an error icon.
            [0, 0.11].forEach((offset, index) => {
                const o = ctx.createOscillator(); const og = ctx.createGain();
                o.type = 'triangle'; o.connect(og); og.connect(mixOut(ctx, 'effects'));
                og.gain.setValueAtTime(0, ctx.currentTime + offset);
                og.gain.linearRampToValueAtTime(0.07, ctx.currentTime + offset + 0.01);
                og.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.3);
                o.frequency.setValueAtTime(index ? 392 : 523, ctx.currentTime + offset);
                o.start(ctx.currentTime + offset); o.stop(ctx.currentTime + offset + 0.3);
            });
        } else if (type === 'msn') {
            // Polish round 3 (V7): a brighter three-note bell for Messenger toasts.
            [[0, 784], [0.08, 1047], [0.16, 1319]].forEach(([offset, freq]) => {
                const o = ctx.createOscillator(); const og = ctx.createGain();
                o.type = 'triangle'; o.connect(og); og.connect(mixOut(ctx, 'effects'));
                og.gain.setValueAtTime(0, ctx.currentTime + offset);
                og.gain.linearRampToValueAtTime(0.055, ctx.currentTime + offset + 0.008);
                og.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.45);
                o.frequency.setValueAtTime(freq, ctx.currentTime + offset);
                o.start(ctx.currentTime + offset); o.stop(ctx.currentTime + offset + 0.45);
            });
        } else if (type === 'notify') {
            // Soft rising pair for tray balloons and sign-in toasts.
            [0, 0.09].forEach((offset, index) => {
                const o = ctx.createOscillator(); const og = ctx.createGain();
                o.type = 'sine'; o.connect(og); og.connect(mixOut(ctx, 'effects'));
                og.gain.setValueAtTime(0, ctx.currentTime + offset);
                og.gain.linearRampToValueAtTime(0.05, ctx.currentTime + offset + 0.01);
                og.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.35);
                o.frequency.setValueAtTime(index ? 1175 : 880, ctx.currentTime + offset);
                o.start(ctx.currentTime + offset); o.stop(ctx.currentTime + offset + 0.35);
            });
        }
    } catch(e) {}
}

function startClock() {
    clearInterval(clockInterval);
    function tick() {
        const clockEl = document.getElementById('clock');
        if (!clockEl) return;
        // story/alive.js: New Year's countdown, the 17 March flicker
        // story/act-moments.js: the clock shows 11:47 PM for a moment when Act 3 starts
        if (typeof actMomentClock !== 'undefined' && actMomentClock) { clockEl.innerHTML = `${actMomentClock}<br>3/17/2004`; return; }
        if (typeof storyClockOverride === 'function') { const special = storyClockOverride(); if (special) { clockEl.innerHTML = special; return; } }
        const now  = new Date();
        const use24Hour = settingEnabled('clock_24h', false);
        const showDate = settingEnabled('show_date', true);
        const time = now.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit', hour12:!use24Hour });
        const date = now.toLocaleDateString('en-US', { month:'numeric', day:'numeric', year:'numeric' });
        const full = now.toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
        clockEl.innerHTML = showDate ? `${time}<br>${date}` : time;
        clockEl.title = full; // tooltip shows full date on hover
    }
    tick();
    clockInterval = setInterval(tick, 1000);
}


// POLISH ADDITIONS
// ══════════════════════════════════════════════════════════════════════════════

function makeResizable(win, winObj) {
    const MIN_W = 220, MIN_H = 120;
    const EDGE  = 6; // px from edge that counts as resize zone

    let resizing = false;
    let resizeDir = '';
    let resizeStart = {};

    win.addEventListener('mousemove', (e) => {
        if (resizing || winObj.maximized) return;
        const r  = win.getBoundingClientRect();
        const rx = e.clientX - r.left;
        const ry = e.clientY - r.top;
        const onL = rx < EDGE;
        const onR = rx > r.width  - EDGE;
        const onT = ry < EDGE;
        const onB = ry > r.height - EDGE;

        if      (onL && onT) win.style.cursor = 'nw-resize';
        else if (onR && onT) win.style.cursor = 'ne-resize';
        else if (onL && onB) win.style.cursor = 'sw-resize';
        else if (onR && onB) win.style.cursor = 'se-resize';
        else if (onL)        win.style.cursor = 'w-resize';
        else if (onR)        win.style.cursor = 'e-resize';
        else if (onT)        win.style.cursor = 'n-resize';
        else if (onB)        win.style.cursor = 's-resize';
        else                 win.style.cursor = '';
    });

    win.addEventListener('mousedown', (e) => {
        if (winObj.maximized) return;
        const r  = win.getBoundingClientRect();
        const rx = e.clientX - r.left;
        const ry = e.clientY - r.top;
        const onL = rx < EDGE;
        const onR = rx > r.width  - EDGE;
        const onT = ry < EDGE;
        const onB = ry > r.height - EDGE;

        if (!onL && !onR && !onT && !onB) return;
        e.preventDefault();
        e.stopPropagation();
        resizing   = true;
        resizeDir  = (onT?'n':'') + (onB?'s':'') + (onL?'w':'') + (onR?'e':'');
        resizeStart = {
            mouseX: e.clientX, mouseY: e.clientY,
            x: r.left, y: r.top,
            w: r.width, h: r.height,
        };
        window._resizeWin    = win;
        window._resizeObj    = winObj;
        window._resizeDir    = resizeDir;
        window._resizeStart  = resizeStart;
        window._resizing     = true;
        window._resizeMinW   = MIN_W;
        window._resizeMinH   = MIN_H;
    });

    win.addEventListener('mouseleave', () => {
        if (!resizing) win.style.cursor = '';
    });
}

// Attach resize mousemove/mouseup to document once
(function attachResizeListeners() {
    document.addEventListener('mousemove', (e) => {
        if (!window._resizing) return;
        const s   = window._resizeStart;
        const dir = window._resizeDir;
        const win = window._resizeWin;
        const desktop = document.getElementById('desktop');
        if (!desktop || !win) return;
        const dr  = desktop.getBoundingClientRect();
        const dx  = e.clientX - s.mouseX;
        const dy  = e.clientY - s.mouseY;

        let nx = s.x - dr.left;
        let ny = s.y - dr.top;
        let nw = s.w;
        let nh = s.h;

        if (dir.includes('e')) nw = Math.max(window._resizeMinW, s.w + dx);
        if (dir.includes('s')) nh = Math.max(window._resizeMinH, s.h + dy);
        if (dir.includes('w')) { nw = Math.max(window._resizeMinW, s.w - dx); nx = s.x - dr.left + (s.w - nw); }
        if (dir.includes('n')) { nh = Math.max(window._resizeMinH, s.h - dy); ny = s.y - dr.top  + (s.h - nh); }

        nx = Math.max(0, Math.min(nx, desktop.offsetWidth - window._resizeMinW));
        ny = Math.max(0, Math.min(ny, desktop.offsetHeight - window._resizeMinH));
        nw = Math.max(window._resizeMinW, Math.min(nw, desktop.offsetWidth - nx));
        nh = Math.max(window._resizeMinH, Math.min(nh, desktop.offsetHeight - ny));

        win.style.left   = nx + 'px';
        win.style.top    = ny + 'px';
        win.style.width  = nw + 'px';
        win.style.height = nh + 'px';
        win.style.cursor = window._resizeDir.length === 1
            ? ({'n':'n','s':'s','e':'e','w':'w'}[window._resizeDir] + '-resize')
            : window._resizeDir + '-resize';
    });
    document.addEventListener('mouseup', () => {
        if (window._resizing) {
            window._resizing = false;
            if (window._resizeWin) {
                window._resizeWin.style.cursor = '';
                const object = window._resizeObj;
                if (object && !object.maximized) {
                    object.normalRect = {
                        x:parseFloat(object.el.style.left) || 0,
                        y:parseFloat(object.el.style.top) || 0,
                        w:object.el.offsetWidth,
                        h:object.el.offsetHeight,
                    };
                }
            }
        }
    });
})();

function buildContextMenu(items, x, y) {
    removeContextMenu();
    const menu = el('div', 'xp-context-menu');
    menu.id = 'xp-context-menu';
    menu.style.position = 'absolute';
    menu.style.left = x + 'px';
    menu.style.top  = y + 'px';

    items.forEach(item => {
        if (item === null) { menu.appendChild(el('div', 'xp-context-sep')); return; }
        const row = el('div', 'xp-context-item' + (item.disabled ? ' disabled' : ''));
        const ico = el('span', 'xp-context-ico');
        if (item.iconType) ico.appendChild(makeXPIcon(item.iconType, 16));
        else ico.textContent = item.icon || '';
        const lbl = el('span', 'xp-context-lbl');
        lbl.textContent = item.label;
        row.append(ico, lbl);
        if (!item.disabled) {
            row.addEventListener('click', () => { removeContextMenu(); item.action(); });
        }
        menu.appendChild(row);
    });

    document.getElementById('desktop')?.appendChild(menu);

    requestAnimationFrame(() => {
        const r = menu.getBoundingClientRect();
        if (r.right  > window.innerWidth)  menu.style.left = (x - r.width)  + 'px';
        if (r.bottom > window.innerHeight) menu.style.top  = (y - r.height) + 'px';
    });

    setTimeout(() => {
        document.addEventListener('click', removeContextMenu, { once: true });
    }, 0);
}

function removeContextMenu() {
    document.getElementById('xp-context-menu')?.remove();
}
