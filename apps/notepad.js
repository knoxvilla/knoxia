/**
 * KnoxiaOS — apps/notepad.js
 * Notepad.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

function openNotepad(path, node) {
    const resolved = node ?? getVFSNode(path);
    // Story hook (story/acts12.js): e.g. reading offline message.txt installs the Receiver.
    if (typeof storyOnFileOpened === 'function') storyOnFileOpened(path, resolved);
    const id = 'notepad_' + path.replace(/\W/g, '_');
    const wrap = el('div'); wrap.style.cssText = 'display:flex;flex-direction:column;height:100%;';

    const menubar = el('div', 'xp-menubar');

    const textarea = el('textarea', 'notepad-textarea');
    textarea.value = loadNote(path);
    textarea.spellcheck = false;
    textarea.addEventListener('input', () => saveNote(path, textarea.value));

    let wordWrap = true;
    textarea.style.whiteSpace = 'pre-wrap';

    // Functional menu items
    const menus = {
        'File': [
            // Polish B1: XP message box instead of the browser's confirm()
            { label: 'New',        action: () => xpMessageBox({ title: 'Notepad', icon: 'warning', buttons: ['Yes', 'No'],
                text: `Do you want to clear ${resolved?.label ?? 'this file'}?`, onClose: label => { if (label === 'Yes') { textarea.value = ''; saveNote(path, ''); } } }) },
            { label: 'Save',       action: () => { saveNote(path, textarea.value); showNowPlayingToast('Notepad', 'File saved.', 'notepad'); } },
            null,
            // apps/printer.js: the KNOX LaserJet 1100
            { label: 'Print...',   action: () => { if (typeof knoxiaPrint === 'function') knoxiaPrint(resolved?.label ?? path.split('/').pop(), textarea.value); } },
            null,
            { label: 'Close',      action: () => closeWindow(id) },
        ],
        'Edit': [
            { label: 'Undo',       action: () => document.execCommand('undo') },
            null,
            { label: 'Cut',        action: () => document.execCommand('cut') },
            { label: 'Copy',       action: () => document.execCommand('copy') },
            { label: 'Paste',      action: () => textarea.focus() && document.execCommand('paste') },
            { label: 'Delete',     action: () => document.execCommand('delete') },
            null,
            { label: 'Select All', action: () => textarea.select() },
            { label: 'Time/Date',  action: () => {
                const now = new Date();
                const ins = now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}) + ' ' + now.toLocaleDateString();
                const s = textarea.selectionStart;
                textarea.value = textarea.value.slice(0,s) + ins + textarea.value.slice(textarea.selectionEnd);
                textarea.selectionStart = textarea.selectionEnd = s + ins.length;
            }},
        ],
        'Format': [
            { label: wordWrap ? '✓ Word Wrap' : 'Word Wrap', action: () => {
                wordWrap = !wordWrap;
                textarea.style.whiteSpace = wordWrap ? 'pre-wrap' : 'pre';
                textarea.style.overflowX  = wordWrap ? 'hidden' : 'auto';
            }},
        ],
        'View': [
            { label: 'Status Bar', action: () => {
                statusbar.style.display = statusbar.style.display === 'none' ? '' : 'none';
            }},
        ],
        'Help': [
            { label: 'About Notepad', action: () => showNowPlayingToast('Notepad', 'KnoxiaOS Notepad v1.0', 'notepad') },
        ],
    };

    Object.entries(menus).forEach(([name, items]) => {
        const item = el('span', 'xp-menubar-item');
        item.textContent = name;
        item.addEventListener('click', (e) => {
            e.stopPropagation();
            removeContextMenu();
            const r = item.getBoundingClientRect();
            const desktop = document.getElementById('desktop');
            const dr = desktop.getBoundingClientRect();
            buildContextMenu(items, r.left - dr.left, r.bottom - dr.top);
        });
        menubar.appendChild(item);
    });

    const statusbar = el('div', 'xp-statusbar');
    const linePanel = el('div', 'xp-statusbar-panel'); linePanel.textContent = 'Ln 1, Col 1';
    textarea.addEventListener('keyup', () => {
        const txt = textarea.value.substring(0, textarea.selectionStart);
        const lines = txt.split('\n');
        linePanel.textContent = `Ln ${lines.length}, Col ${lines[lines.length-1].length+1}`;
    });
    statusbar.appendChild(linePanel);
    wrap.append(menubar, textarea, statusbar);

    return createWindow({
        id, width: 420, height: 340, iconType: 'notepad',
        title: `${resolved?.label ?? path.split('/').pop()} - Notepad`,
        content: wrap,
    });
}
