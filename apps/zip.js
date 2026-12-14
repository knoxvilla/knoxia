/**
 * KnoxiaOS — apps/zip.js
 * XP "Compressed (zipped) Folders" view for session_backup.zip (story step 6).
 * Both files are encrypted; the password is silver1147 (Receiver 102.14 Morse
 * "SILVER" + Receiver 91.47 voice "1147"). Not case-sensitive.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const ZIP_PASSWORD = 'silver1147';

function openZipFile(path, node) {
    if (node?.extracted || World.flag('zipOpened')) {
        installSessionBackup();
        return openExplorer('My Documents/Downloads/session_backup');
    }
    const body = el('div', 'zip-view');
    const bar = el('div', 'zip-bar'); bar.textContent = 'Compressed (zipped) Folder · 2 files · encrypted';
    const list = el('div', 'zip-list');
    const headerRow = el('div', 'zip-row zip-head');
    ['Name', 'Type', 'Packed', 'Password', 'Size', 'Date'].forEach(text => { const c = el('span'); c.textContent = text; headerRow.appendChild(c); });
    list.appendChild(headerRow);
    Object.entries(SESSION_BACKUP_FILES).forEach(([name, file]) => {
        const row = el('div', 'zip-row');
        row.tabIndex = 0;
        const nameCell = el('span', 'zip-name');
        nameCell.appendChild(makeXPIcon(file.spectral ? 'audiofile' : 'notepad', 16));
        nameCell.appendChild(document.createTextNode(name + '*'));
        const cells = [file.spectral ? 'Wave Sound' : 'Text Document', file.spectral ? '2,391 KB' : '1 KB', 'Yes', file.spectral ? '2,512 KB' : '1 KB', '17/03/2004 23:44'];
        row.appendChild(nameCell);
        cells.forEach(text => { const c = el('span'); c.textContent = text; row.appendChild(c); });
        row.addEventListener('dblclick', () => askZipPassword(name));
        row.addEventListener('keydown', event => { if (event.key === 'Enter') askZipPassword(name); });
        list.appendChild(row);
    });
    const hint = el('div', 'zip-hint'); hint.textContent = '* Files marked with an asterisk are password protected.';
    body.append(bar, list, hint);
    return createWindow({ id: 'zip_session_backup', title: 'session_backup.zip', width: 560, height: 260, iconType: 'zip', content: body });
}

function askZipPassword(fileName) {
    if (document.querySelector('[data-win-id="zip_password"]')) return;
    const body = el('div', 'zip-password');
    const row = el('div', 'xp-msgbox-row');
    const glyph = el('div', 'xp-msgbox-icon xp-msgbox-question'); glyph.textContent = '?';
    const copy = el('div', 'xp-msgbox-text');
    copy.textContent = `The file '${fileName}' is password protected. Please enter the password in the box below.`;
    row.append(glyph, copy);
    const field = el('div', 'zip-field');
    const label = el('label'); label.textContent = 'Password:'; label.htmlFor = 'zip-pass';
    const input = document.createElement('input'); input.type = 'password'; input.id = 'zip-pass'; input.autocomplete = 'off';
    field.append(label, input);
    const error = el('div', 'zip-error'); error.setAttribute('role', 'alert');
    const actions = el('div', 'xp-msgbox-actions');
    const ok = el('button', 'xp-button'); ok.type = 'button'; ok.textContent = 'OK';
    const skip = el('button', 'xp-button'); skip.type = 'button'; skip.textContent = 'Skip File';
    const cancel = el('button', 'xp-button'); cancel.type = 'button'; cancel.textContent = 'Cancel';
    actions.append(ok, skip, cancel);
    body.append(row, field, error, actions);
    createWindow({ id: 'zip_password', title: 'Password Needed', width: 380, height: 210, iconType: 'zip', content: body, resizable: false });
    setTimeout(() => input.focus(), 60);

    let attempts = 0;
    const submit = () => {
        const value = input.value.trim().toLowerCase().replace(/\s+/g, '');
        if (value === ZIP_PASSWORD) {
            closeWindow('zip_password');
            extractSessionBackup();
            return;
        }
        attempts += 1;
        input.value = '';
        error.textContent = attempts >= 3 ? 'The password is incorrect. (Two parts. The receiver heard both.)' : 'The password is incorrect.';
        playUISound('error');
        input.focus();
    };
    ok.addEventListener('click', submit);
    skip.addEventListener('click', () => closeWindow('zip_password'));
    cancel.addEventListener('click', () => closeWindow('zip_password'));
    input.addEventListener('keydown', event => {
        event.stopPropagation();
        if (event.key === 'Enter') submit();
        if (event.key === 'Escape') closeWindow('zip_password');
    });
}

function extractSessionBackup() {
    const body = el('div', 'zip-extract');
    const label = el('div'); label.textContent = 'Extracting readme_admin.txt...';
    const barOuter = el('div', 'xp-progress'); const barInner = el('div', 'xp-progress-fill'); barOuter.appendChild(barInner);
    body.append(label, barOuter);
    createWindow({ id: 'zip_extract', title: 'Extracting...', width: 340, height: 130, iconType: 'zip', content: body, resizable: false });
    let progress = 0;
    const timer = setInterval(() => {
        progress = Math.min(100, progress + 4 + Math.random() * 7);
        barInner.style.width = progress + '%';
        if (progress > 30) label.textContent = 'Extracting static.wav...';
        if (progress >= 100) {
            clearInterval(timer);
            closeWindow('zip_extract');
            closeWindow('zip_session_backup');
            World.setFlag('zipOpened');
            installSessionBackup();
            openExplorer('My Documents/Downloads/session_backup');
        }
    }, 120);
}
