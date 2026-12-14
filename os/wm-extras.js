/**
 * KnoxiaOS — os/wm-extras.js
 * Polish round 4 (U1 window manager, U2 keyboard). XP behaviours on top of
 * os/windows.js, kept in their own file so the window manager stays readable:
 *
 *   Title bar      right-click (or click the window icon) → system menu:
 *                  Restore / Minimize / Maximize / Close. Double-click the icon closes.
 *   Taskbar        right-click a window button → the same menu.
 *                  "Show the Desktop" toggles (second use brings the windows back),
 *                  "Cascade Windows" / "Tile Windows Vertically" work.
 *   Switcher       Alt+` (and Alt+Tab where the browser lets it through) shows
 *                  XP's task switcher; release Alt to switch. Browsers keep
 *                  Alt+Tab for the real OS, so Alt+` is the reliable one.
 *   Dialogs        Enter presses the default button, Esc cancels, Tab stays
 *                  inside the dialog. The default button gets XP's dark ring.
 *   Moving         windows can be dragged partly off screen like XP, but the
 *                  title bar always stays reachable (see os/desktop.js).
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

// Dialog ids that get Enter/Esc/Tab handling. kbit_uninstall is left out on
// purpose (its Remove button runs away), and so is the dial-up box.
const WM_DIALOG_RE = /^(msgbox_|prompt_|print_dialog|guestbook_sign|tm_send_message|zip_password|zip_extract)/;
const WM_CANCEL_LABELS = /^(cancel|no|close|skip file)$/i;

function wmWindow(id) { return windows.find(w => w.id === id) || null; }

// ── System menu (title bar / window icon / taskbar button) ────────────────
function showWindowMenu(id, clientX, clientY) {
    const w = wmWindow(id);
    if (!w) return;
    const desktop = document.getElementById('desktop');
    const r = desktop.getBoundingClientRect();
    buildContextMenu([
        { label: 'Restore',  disabled: !(w.minimized || w.maximized), action: () => { if (w.minimized) restoreWindow(id); else toggleMaximize(id); } },
        { label: 'Minimize', disabled: w.minimized, action: () => minimizeWindow(id) },
        { label: 'Maximize', disabled: !w.resizable || w.maximized, action: () => { if (w.minimized) restoreWindow(id); toggleMaximize(id); } },
        null,
        { label: 'Close',    icon: '✕', action: () => closeWindow(id) },
    ], clientX - r.left, clientY - r.top);
}

window.addEventListener('knoxia:window-opened', event => {
    const id = event.detail?.id;
    setTimeout(() => {
        const w = wmWindow(id);
        if (!w || w.el.dataset.wmExtras) return;
        w.el.dataset.wmExtras = '1';
        const icon = w.titlebar.querySelector('.xp-titlebar-icon');
        w.titlebar.addEventListener('contextmenu', e => {
            if (e.target.closest('.xp-controls')) return;
            e.preventDefault(); e.stopPropagation();
            showWindowMenu(id, e.clientX, e.clientY);
        });
        if (icon) {
            icon.addEventListener('mousedown', e => e.stopPropagation()); // no drag from the icon
            icon.addEventListener('click', e => {
                e.stopPropagation();
                const ir = icon.getBoundingClientRect();
                showWindowMenu(id, ir.left, ir.bottom);
            });
            icon.addEventListener('dblclick', e => { e.stopPropagation(); removeContextMenu(); closeWindow(id); });
        }
        if (WM_DIALOG_RE.test(id)) markDefaultButton(w);
    }, 0);
});

document.addEventListener('contextmenu', e => {
    const btn = e.target.closest?.('.taskbar-btn[data-win-id]');
    if (!btn) return;
    e.preventDefault(); e.stopImmediatePropagation(); // not the taskbar menu (story/act3.js)
    showWindowMenu(btn.dataset.winId, e.clientX, e.clientY);
    const menu = document.getElementById('xp-context-menu');
    const desktop = document.getElementById('desktop');
    if (menu && desktop) { // open upwards, above the taskbar
        const top = desktop.offsetHeight - menu.offsetHeight - 2;
        menu.style.top = Math.max(0, top) + 'px';
    }
}, true);

// ── Show the Desktop (toggle), Cascade, Tile ──────────────────────────────
let wmShowDesktopSet = null;
function showDesktopToggle() {
    const open = windows.filter(w => !w.minimized);
    if (open.length) {
        wmShowDesktopSet = open.map(w => w.id);
        open.forEach(w => minimizeWindow(w.id));
    } else if (wmShowDesktopSet) {
        wmShowDesktopSet.forEach(id => { if (wmWindow(id)) restoreWindow(id); });
        wmShowDesktopSet = null;
    }
}
function cascadeWindows() {
    const list = windows.filter(w => !w.minimized).sort((a, b) => (+a.el.style.zIndex || 0) - (+b.el.style.zIndex || 0));
    const desktop = document.getElementById('desktop');
    list.forEach((w, i) => {
        if (w.maximized) toggleMaximize(w.id);
        const x = 24 + (i * 26) % Math.max(26, desktop.offsetWidth - w.el.offsetWidth - 24);
        const y = 16 + (i * 26) % Math.max(26, desktop.offsetHeight - w.el.offsetHeight - 16);
        Object.assign(w.el.style, { left: x + 'px', top: y + 'px' });
        focusWindow(w.id);
    });
}
function tileWindowsVertically() {
    const list = windows.filter(w => !w.minimized && w.resizable);
    if (!list.length) return;
    const desktop = document.getElementById('desktop');
    const colW = Math.floor(desktop.offsetWidth / list.length);
    list.forEach((w, i) => {
        if (w.maximized) toggleMaximize(w.id);
        Object.assign(w.el.style, { left: (i * colW) + 'px', top: '0px', width: colW + 'px', height: desktop.offsetHeight + 'px' });
    });
}

// ── Task switcher (Alt+` / Alt+Tab) ────────────────────────────────────────
let wmSwitch = null; // { order, index, el }
function wmSwitchOrder() {
    return windows.filter(w => !w.el.classList.contains('xp-window-closing'))
        .sort((a, b) => (a.minimized - b.minimized) || ((+b.el.style.zIndex || 0) - (+a.el.style.zIndex || 0)));
}
function wmRenderSwitcher() {
    if (!wmSwitch) return;
    let box = wmSwitch.el;
    if (!box) {
        box = wmSwitch.el = el('div', 'wm-switcher');
        box.setAttribute('role', 'listbox');
        (document.getElementById('desktop') || document.body).appendChild(box);
    }
    box.replaceChildren();
    const icons = el('div', 'wm-switcher-icons');
    wmSwitch.order.forEach((w, i) => {
        const cell = el('div', 'wm-switcher-cell' + (i === wmSwitch.index ? ' is-current' : ''));
        cell.appendChild(makeXPIcon(w.iconType || 'unknown', 32));
        cell.addEventListener('mousedown', e => { e.preventDefault(); wmSwitch.index = i; wmFinishSwitch(); });
        icons.appendChild(cell);
    });
    const label = el('div', 'wm-switcher-label');
    label.textContent = wmSwitch.order[wmSwitch.index]?.title || '';
    box.append(icons, label);
}
function wmFinishSwitch() {
    if (!wmSwitch) return;
    const target = wmSwitch.order[wmSwitch.index];
    wmSwitch.el?.remove();
    wmSwitch = null;
    if (target) { if (target.minimized) restoreWindow(target.id); else focusWindow(target.id); }
}
document.addEventListener('keydown', e => {
    if (!e.altKey || !(e.key === '`' || e.code === 'Backquote' || e.key === 'Tab')) return;
    if (document.getElementById('os-layer')?.style.display === 'none') return;
    const order = wmSwitchOrder();
    if (!order.length) return;
    e.preventDefault();
    if (!wmSwitch) wmSwitch = { order, index: order.length > 1 ? 1 : 0, el: null };
    else wmSwitch.index = (wmSwitch.index + (e.shiftKey ? -1 : 1) + wmSwitch.order.length) % wmSwitch.order.length;
    wmRenderSwitcher();
}, true);
document.addEventListener('keyup', e => { if (wmSwitch && (e.key === 'Alt' || !e.altKey)) wmFinishSwitch(); }, true);
window.addEventListener('blur', () => { if (wmSwitch) { wmSwitch.el?.remove(); wmSwitch = null; } });

// ── Dialog keyboard: Enter / Esc / Tab ────────────────────────────────────
function wmDialogButtons(w) {
    return [...w.body.querySelectorAll('button.xp-button')].filter(b => !b.disabled && b.offsetParent !== null);
}
function markDefaultButton(w) {
    const buttons = wmDialogButtons(w);
    const def = buttons.find(b => !WM_CANCEL_LABELS.test(b.textContent.trim())) || buttons[0];
    if (def) def.classList.add('is-default');
}
document.addEventListener('keydown', e => {
    if (e.defaultPrevented || !focusedId || !WM_DIALOG_RE.test(focusedId)) return;
    const w = wmWindow(focusedId);
    if (!w || w.minimized) return;
    const buttons = wmDialogButtons(w);
    if (!buttons.length) return;
    const t = e.target;
    if (e.key === 'Enter') {
        if (t instanceof HTMLTextAreaElement || t instanceof HTMLButtonElement) return; // newline / native press
        const def = w.body.querySelector('button.xp-button.is-default:not([disabled])') || buttons[0];
        e.preventDefault(); def.click();
    } else if (e.key === 'Escape') {
        e.preventDefault();
        const cancel = buttons.find(b => WM_CANCEL_LABELS.test(b.textContent.trim()));
        if (cancel) cancel.click(); else closeWindow(w.id);
    } else if (e.key === 'Tab') {
        const focusables = [...w.body.querySelectorAll('button, input, textarea, select, [tabindex]:not([tabindex="-1"])')]
            .filter(n => !n.disabled && n.offsetParent !== null);
        if (!focusables.length) return;
        const i = focusables.indexOf(document.activeElement);
        const next = e.shiftKey ? (i <= 0 ? focusables.length - 1 : i - 1) : (i === -1 || i === focusables.length - 1 ? 0 : i + 1);
        e.preventDefault(); focusables[next].focus();
    }
});

// ── Polish round 4 (U6): busy cursors ─────────────────────────────────────
// XP showed the "working in background" cursor (arrow + hourglass) while an
// app started or something loaded. css/apps.css already had the cursor rules
// (.is-working / .is-busy); these helpers switch them on.
//   osAppStarting()            0.6 s over the whole desktop, on every app launch
//   osWorking(winId, on)       one window, for as long as it is loading
let wmStartingTimer = 0;
function osAppStarting(ms = 600) {
    const desk = document.getElementById('desktop');
    if (!desk) return;
    desk.classList.add('is-working');
    clearTimeout(wmStartingTimer);
    wmStartingTimer = setTimeout(() => desk.classList.remove('is-working'), ms);
}
function osWorking(winId, on) {
    const w = wmWindow(winId);
    if (w) w.el.classList.toggle('is-working', !!on);
}
