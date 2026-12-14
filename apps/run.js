/**
 * KnoxiaOS — apps/run.js
 * Start → Run... dialog. The only way to reach Registry Editor (`regedit`),
 * and the usual way into Command Prompt (`cmd`).
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const RUN_HISTORY_KEY = 'knoxia_run_history';
const RUN_COMMANDS = {
    cmd: 'command_prompt', 'cmd.exe': 'command_prompt', command: 'command_prompt', 'command.com': 'command_prompt',
    regedit: 'regedit', 'regedit.exe': 'regedit', regedt32: 'regedit',
    notepad: 'notepad', 'notepad.exe': 'notepad',
    mspaint: 'paint', 'mspaint.exe': 'paint', pbrush: 'paint',
    winmine: 'minesweeper', 'winmine.exe': 'minesweeper',
    sol: 'solitaire', 'sol.exe': 'solitaire',
    iexplore: 'internet_explorer', 'iexplore.exe': 'internet_explorer',
    explorer: 'explorer', 'explorer.exe': 'explorer',
    msnmsgr: 'msn_chat', 'msnmsgr.exe': 'msn_chat', msn: 'msn_chat',
    wmplayer: 'music_player', 'wmplayer.exe': 'music_player',
    control: 'control_panel', 'control.exe': 'control_panel',
    msinfo32: 'sys_info', winver: 'sys_info',
    rstrui: 'recovery_log', 'rstrui.exe': 'recovery_log',
    taskmgr: 'task_manager', 'taskmgr.exe': 'task_manager',
};

function runCommand(raw) {
    const value = String(raw || '').trim();
    if (!value) return true;
    const lower = value.toLowerCase();
    if (/^https?:\/\//.test(lower) || /\.knoxia\/?$/.test(lower) || lower.startsWith('www.')) {
        launchApp('internet_explorer', { url: /^https?:/.test(lower) ? value : 'http://' + value });
        return true;
    }
    if (lower === 'knox01' || lower === 'receiver' || lower === 'knox01.exe') {
        if (World.flag('receiverInstalled')) { launchApp('receiver'); return true; }
    } else if (RUN_COMMANDS[lower]) {
        launchApp(RUN_COMMANDS[lower]);
        return true;
    }
    if (/^c:\\?$/i.test(value) || lower === 'my computer') { launchApp('explorer'); return true; }
    if (lower === 'my documents' || /^c:\\documents and settings/i.test(value)) { launchApp('explorer', { path: 'My Documents' }); return true; }
    if (lower === 'kbit' || lower === 'kbit.exe') {
        const pet = (typeof KBit !== 'undefined' && KBit.name) || 'Your Nibblo';
        xpMessageBox({ title: 'kbit.exe', icon: 'info', text: `Nibblo is already running.\n${pet} is always running.` });
        return true;
    }
    xpMessageBox({ title: value.split(/[\\/]/).pop(), icon: 'error', text: `Windows cannot find '${value}'. Make sure you typed the name correctly, and then try again. To search for a file, click the Start button, and then click Search.` });
    return false;
}

function openRunDialog() {
    let history = [];
    try { history = JSON.parse(localStorage.getItem(RUN_HISTORY_KEY) || '[]'); } catch (error) {}

    const body = el('div', 'run-dialog');
    const top = el('div', 'run-top');
    top.appendChild(makeXPIcon('run', 32));
    const copy = el('p'); copy.textContent = 'Type the name of a program, folder, document, or Internet resource, and Windows will open it for you.';
    top.appendChild(copy);
    const row = el('div', 'run-row');
    const label = el('label'); label.textContent = 'Open:'; label.htmlFor = 'run-input';
    const input = document.createElement('input');
    input.id = 'run-input'; input.autocomplete = 'off'; input.spellcheck = false;
    input.setAttribute('list', 'run-history');
    input.value = history[0] || '';
    const list = document.createElement('datalist'); list.id = 'run-history';
    history.forEach(item => { const option = document.createElement('option'); option.value = item; list.appendChild(option); });
    row.append(label, input, list);
    const actions = el('div', 'run-actions');
    const ok = el('button', 'xp-button'); ok.type = 'button'; ok.textContent = 'OK';
    const cancel = el('button', 'xp-button'); cancel.type = 'button'; cancel.textContent = 'Cancel';
    const browse = el('button', 'xp-button'); browse.type = 'button'; browse.textContent = 'Browse...';
    actions.append(ok, cancel, browse);
    body.append(top, row, actions);

    const winObj = createWindow({ id: 'run', title: 'Run', width: 400, height: 206, iconType: 'run', content: body, resizable: false });
    setTimeout(() => { input.focus(); input.select(); }, 60);

    const submit = () => {
        const value = input.value.trim();
        if (!value) return;
        history = [value, ...history.filter(item => item.toLowerCase() !== value.toLowerCase())].slice(0, 8);
        try { localStorage.setItem(RUN_HISTORY_KEY, JSON.stringify(history)); } catch (error) {}
        closeWindow('run');
        runCommand(value);
    };
    ok.addEventListener('click', submit);
    cancel.addEventListener('click', () => closeWindow('run'));
    browse.addEventListener('click', () => { closeWindow('run'); launchApp('explorer'); });
    input.addEventListener('keydown', event => {
        event.stopPropagation();
        if (event.key === 'Enter') submit();
        if (event.key === 'Escape') closeWindow('run');
    });
    return winObj;
}
