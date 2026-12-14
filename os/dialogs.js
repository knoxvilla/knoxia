/**
 * KnoxiaOS — os/dialogs.js
 * Reusable XP message boxes and system-tray balloon tips.
 *   xpMessageBox({ title, text, icon: 'error'|'warning'|'info'|'question', buttons: ['OK'], onClose(label) })
 *   showTrayBalloon({ title, text, icon, onClick, duration })
 * Styles live in css/apps.css.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

let _msgBoxCount = 0;
function xpMessageBox({ title = 'KnoxiaOS', text = '', icon = 'info', buttons = ['OK'], onClose = null, width = 380 } = {}) {
    const body = el('div', 'xp-msgbox');
    const row = el('div', 'xp-msgbox-row');
    const glyph = el('div', `xp-msgbox-icon xp-msgbox-${icon}`);
    // polish round 2: the same icon set as the rest of the OS (the CSS glyph is the fallback)
    if (typeof KX_ICONS !== 'undefined' && KX_ICONS[icon]) { glyph.className = 'xp-msgbox-icon is-kit'; glyph.appendChild(makeXPIcon(icon, 32)); }
    else glyph.textContent = { error: '✕', warning: '!', info: 'i', question: '?' }[icon] || 'i';
    const copy = el('div', 'xp-msgbox-text');
    String(text).split('\n').forEach((line, index) => {
        if (index) copy.appendChild(document.createElement('br'));
        copy.appendChild(document.createTextNode(line));
    });
    row.append(glyph, copy);
    const actions = el('div', 'xp-msgbox-actions');
    body.append(row, actions);
    const id = `msgbox_${++_msgBoxCount}`;
    const lineCount = String(text).split('\n').length + Math.floor(String(text).length / 52);
    const winObj = createWindow({ id, title, width, height: Math.min(320, 118 + lineCount * 15), iconType: ({ error: 'error', warning: 'warning', question: 'question' })[icon] || 'info', content: body, resizable: false });
    const close = label => { closeWindow(id); if (typeof onClose === 'function') onClose(label); };
    buttons.forEach((label, index) => {
        const button = el('button', 'xp-button'); button.type = 'button'; button.textContent = label;
        button.addEventListener('click', () => close(label));
        actions.appendChild(button);
        if (index === 0) setTimeout(() => button.focus(), 60);
    });
    body.addEventListener('keydown', event => {
        if (event.key === 'Escape') { event.stopPropagation(); close(buttons.at(-1)); }
    });
    playUISound(icon === 'error' ? 'error' : 'open');
    return winObj;
}

// Polish B1: XP-style text input dialog (replaces the browser's prompt()).
//   xpPrompt({ title, label, value, onOk(text) })   Enter = OK, Esc = Cancel
function xpPrompt({ title = 'KnoxiaOS', label = '', value = '', onOk = null, width = 360 } = {}) {
    const id = `prompt_${++_msgBoxCount}`;
    const body = el('div', 'xp-prompt');
    const text = el('label'); text.textContent = label;
    const input = el('input'); input.type = 'text'; input.value = value; input.spellcheck = false;
    const actions = el('div', 'xp-msgbox-actions');
    const ok = el('button', 'xp-button'); ok.type = 'button'; ok.textContent = 'OK';
    const cancel = el('button', 'xp-button'); cancel.type = 'button'; cancel.textContent = 'Cancel';
    actions.append(ok, cancel);
    body.append(text, input, actions);
    createWindow({ id, title, width, height: 150, iconType: 'info', content: body, resizable: false });
    const done = accept => { const v = input.value; closeWindow(id); if (accept && typeof onOk === 'function') onOk(v); };
    ok.addEventListener('click', () => done(true));
    cancel.addEventListener('click', () => done(false));
    input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
    setTimeout(() => { input.focus(); input.select(); }, 60);
    playUISound('open');
}

// Polish B5: balloons queue up and show one at a time (they used to stack on
// top of each other). Duplicates of the one showing or already waiting are dropped.
const balloonQueue = [];
let balloonShowing = null;
function showTrayBalloon(options = {}) {
    const key = (options.title || '') + '|' + (options.text || '');
    if (balloonShowing?.key === key || balloonQueue.some(q => q.key === key)) return null;
    if (balloonShowing && balloonShowing.el.isConnected) {
        if (balloonQueue.length < 4) balloonQueue.push({ key, options });
        return null;
    }
    return showTrayBalloonNow(options, key);
}
function nextTrayBalloon() {
    balloonShowing = null;
    const next = balloonQueue.shift();
    if (next) setTimeout(() => showTrayBalloonNow(next.options, next.key), 450);
}
window.addEventListener('knoxiaos:shutdown', () => { balloonQueue.length = 0; balloonShowing = null; });
// Polish round 3 (V7): variant 'msn' draws the MSN Messenger toast that slides up
// from the tray (header, avatar, "<from> says:"), used for personal messages.
// It shares the queue with the yellow balloons so the two never overlap.
// `id` is put on the element while it shows (K-Bit waits for #welcome-popup).
function showTrayBalloonNow({ title = '', text = '', icon = 'info', onClick = null, duration = 9000, variant = 'balloon', from = '', heading = '', id = '' } = {}, key = '') {
    document.querySelector('.xp-balloon')?.remove();
    const balloon = el('div', variant === 'msn' ? 'xp-balloon xp-msn-toast' : 'xp-balloon');
    if (id) balloon.id = id;
    balloon.setAttribute('role', 'status');
    const head = el('div', 'xp-balloon-head');
    const iconHolder = el('span', 'xp-balloon-icon'); iconHolder.appendChild(makeXPIcon(variant === 'msn' ? 'msn' : icon, 16));
    const titleEl = el('b'); titleEl.textContent = variant === 'msn' ? 'MSN Messenger' : title;
    const close = el('button', 'xp-balloon-close'); close.type = 'button'; close.textContent = '✕'; close.setAttribute('aria-label', 'Close');
    head.append(iconHolder, titleEl, close);
    const textEl = el('div', 'xp-balloon-text'); textEl.textContent = text;
    if (variant === 'msn') {
        const row = el('div', 'xp-msn-row');
        const avatar = el('span', 'xp-msn-avatar'); avatar.appendChild(makeXPIcon(icon, 32));
        const copy = el('div', 'xp-msn-copy');
        const who = el('div', 'xp-msn-from'); who.textContent = heading || `${from || title} says:`; // heading overrides, e.g. sign-in toasts
        copy.append(who, textEl);
        row.append(avatar, copy);
        balloon.append(head, row);
    } else {
        balloon.append(head, textEl);
    }
    (document.getElementById('desktop') || document.body).appendChild(balloon);
    let gone = false;
    const dismiss = () => { if (gone) return; gone = true; balloon.classList.add('is-leaving'); setTimeout(() => { balloon.remove(); nextTrayBalloon(); }, 250); };
    balloonShowing = { key, el: balloon };
    window.dispatchEvent(new CustomEvent('knoxia:balloon'));
    close.addEventListener('click', event => { event.stopPropagation(); dismiss(); });
    balloon.addEventListener('click', () => { dismiss(); if (typeof onClick === 'function') onClick(); });
    setTimeout(dismiss, duration);
    playUISound(variant === 'msn' ? 'msn' : 'notify');
    return balloon;
}
