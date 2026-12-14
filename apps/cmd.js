/**
 * KnoxiaOS — apps/cmd.js
 * Command Prompt (story step 5 and a second way into the lore).
 *
 * Story-relevant commands:
 *   tracert signal.knoxia   last named hop is carrier-91-47.knoxia → tune the Receiver to 91.47
 *   ping ghost.knoxia       times out, except 00:00-04:00 Stockholm time
 *   net user [name]         shows the Administrator account, last logon 17/03/2004 23:47
 *   tasklist                shows kbit.exe and ghost.exe running
 *   kbit.exe /remove /force reserved for Act 4 (refused until then)
 * Plus a working set of everyday commands over the virtual file system:
 *   help, cls, dir [/a], cd, type, echo, ver, date, time, whoami, hostname, ipconfig,
 *   ping, tracert, net, tasklist, taskkill, start, title, color, exit.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

let _cmdCount = 0;

function openCommandPrompt(initialCommand) {
    const id = `command_prompt_${++_cmdCount}`;
    const user = World.displayName();
    const drive = { name: 'C:', children: null };

    // ── Virtual C: drive (folders mirror the live VFS where they overlap) ──
    const program = (label, extra = {}) => ({ type: 'file', label, ...extra });
    const tree = {
        type: 'folder', children: {
            'Documents and Settings': { type: 'folder', children: {
                [user]: { type: 'folder', children: {
                    'My Documents': VFS['My Documents'],
                    'My Music': VFS['My Music'],
                    'Desktop': { type: 'folder', children: {} },
                } },
                'Administrator': { type: 'folder', locked: true, children: {} },
                'All Users': { type: 'folder', children: {} },
            } },
            'Program Files': { type: 'folder', children: {
                'Nibblo': { type: 'folder', children: {
                    'kbit.exe': program('kbit.exe', { size: 1312768 }),
                    'friendship.dll': program('friendship.dll', { size: 245760 }),
                    'quarantine.dat': program('quarantine.dat', { size: 2097152, locked: true }),
                    'readme.txt': { type: 'text', content: 'K-BIT NIBBLO 2.0\n\nThank you for adopting a Nibblo!\nYour friend keeps your computer company while you are away.\nFeed it, play with it, and it will look after everything you love.\n\nTo uninstall Nibblo, please ask your Nibblo.' },
                } },
                'Knoxia Media Player': { type: 'folder', children: { 'wmplayer.exe': program('wmplayer.exe', { size: 81920 }) } },
                'MSN Messenger': { type: 'folder', children: { 'msnmsgr.exe': program('msnmsgr.exe', { size: 4227072 }) } },
            } },
            'WINDOWS': { type: 'folder', children: {
                'system32': { type: 'folder', children: {
                    'cmd.exe': program('cmd.exe', { size: 389120 }),
                    'regedit.exe': program('regedit.exe', { size: 146432 }),
                    'ghost.exe': program('ghost.exe', { size: 317, locked: true }),
                    'taskmgr.exe': program('taskmgr.exe', { size: 135168 }),
                    'orbit.exe': program('orbit.exe', { size: 11470 }), // meteor puzzle
                } },
            } },
            'RECYCLER': { type: 'folder', hidden: true, locked: true, children: {} },
            'boot.ini': { type: 'text', hidden: true, content: '[boot loader]\ntimeout=30\ndefault=multi(0)disk(0)rdisk(0)partition(1)\\WINDOWS\n[operating systems]\nmulti(0)disk(0)rdisk(0)partition(1)\\WINDOWS="KnoxiaOS" /fastdetect\nmulti(0)disk(0)rdisk(0)partition(1)\\WINDOWS="session_0317" /noguiboot /safeboot:minimal' },
        },
    };
    drive.children = tree.children;
    let cwd = ['Documents and Settings', user];

    // ── UI ──
    const body = el('div', 'cmd');
    const out = el('div', 'cmd-out');
    const line = el('div', 'cmd-line');
    const promptEl = el('span', 'cmd-prompt');
    const input = document.createElement('input');
    input.className = 'cmd-input'; input.spellcheck = false; input.autocomplete = 'off'; input.setAttribute('aria-label', 'Command');
    line.append(promptEl, input);
    body.append(out, line);
    const winObj = createWindow({ id, title: 'Command Prompt', width: 640, height: 400, iconType: 'cmd', content: body });
    const titleEl = winObj.el.querySelector('.xp-titlebar-title');
    body.addEventListener('mousedown', event => { if (event.target === body || event.target === out) setTimeout(() => input.focus(), 0); });

    const promptText = () => `C:\\${cwd.join('\\')}${cwd.length ? '' : ''}>`;
    const renderPrompt = () => { promptEl.textContent = promptText(); };
    const print = (text = '') => {
        String(text).split('\n').forEach(t => { const row = el('div'); row.textContent = t || '\u00a0'; out.appendChild(row); });
        body.scrollTop = body.scrollHeight;
    };
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    let busy = false;

    // ── Paths ──
    function nodeAt(parts) {
        let node = tree;
        for (const part of parts) {
            const key = Object.keys(node.children || {}).find(k => k.toLowerCase() === part.toLowerCase());
            if (!key) return null;
            node = node.children[key];
        }
        return node;
    }
    function resolve(arg) {
        let value = String(arg || '').replace(/^"|"$/g, '').replace(/\//g, '\\');
        let parts = value.toLowerCase().startsWith('c:') ? [] : [...cwd];
        value = value.replace(/^c:\\?/i, '');
        value.split('\\').filter(Boolean).forEach(piece => {
            if (piece === '..') parts.pop();
            else if (piece !== '.') {
                const parent = nodeAt(parts);
                const key = Object.keys(parent?.children || {}).find(k => k.toLowerCase() === piece.toLowerCase());
                parts.push(key || piece);
            }
        });
        return parts;
    }
    const fmtDate = (stamp) => {
        const s = World.stockholm(stamp ? new Date(stamp) : World.now());
        return `${String(s.day).padStart(2, '0')}/${String(s.month).padStart(2, '0')}/${s.year}  ${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}`;
    };
    const fileSize = node => node.size ? (typeof node.size === 'number' ? node.size : Math.round(parseFloat(node.size) * (/MB/.test(node.size) ? 1048576 : 1024))) : (node.content ? node.content.length : 1024);

    // ── Commands ──
    const commands = {
        help() {
            print('For more information on a specific command, type HELP command-name\n' +
                ['CD        Displays the name of or changes the current directory.', 'CLS       Clears the screen.', 'COLOR     Sets the console foreground and background colors.',
                 'DATE      Displays the date.', 'DIR       Displays a list of files and subdirectories in a directory.', 'ECHO      Displays messages.',
                 'EXIT      Quits the CMD.EXE program (command interpreter).', 'HOSTNAME  Prints the name of the current host.', 'IPCONFIG  Displays network configuration.',
                 'NET       Manages users (NET USER).', 'PING      Sends echo requests to a network host.', 'START     Starts a program.',
                 'TASKKILL  Ends a running process.', 'TASKLIST  Displays all running processes.', 'TIME      Displays the system time.',
                 'TITLE     Sets the window title for the CMD.EXE session.', 'TRACERT   Traces the route to a network host.', 'TYPE      Displays the contents of a text file.',
                 'VER       Displays the KnoxiaOS version.', 'WHOAMI    Displays the current user.'].join('\n'));
        },
        cls() { out.innerHTML = ''; },
        echo(args) { print(args.join(' ') || 'ECHO is on.'); },
        ver() { print(`\nKnoxiaOS [Version ${KNOXIA_BUILD.version}]\n`); },
        date() { const s = World.stockholm(); print(`The current date is: ${s.weekday} ${String(s.day).padStart(2, '0')}/${String(s.month).padStart(2, '0')}/${s.year}`); },
        time() { const s = World.stockholm(); print(`The current time is: ${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}:${String(s.second).padStart(2, '0')},00`); },
        whoami() { print(`knoxia-pc\\${user.toLowerCase()}`); },
        hostname() { print('KNOXIA-PC'); },
        title(args) { titleEl.textContent = args.join(' ') || 'Command Prompt'; },
        color(args) {
            const map = { '0a': ['#000', '#33ff66'], '07': ['#000', '#c0c0c0'], '1f': ['#000080', '#fff'], '4f': ['#800000', '#fff'], '2f': ['#008000', '#fff'] };
            const pick = map[(args[0] || '07').toLowerCase()] || map['07'];
            body.style.background = pick[0]; body.style.color = pick[1];
        },
        exit() { closeWindow(id); },
        cd(args) {
            if (!args.length) { print(promptText().slice(0, -1)); return; }
            const parts = resolve(args.join(' '));
            const node = nodeAt(parts);
            if (!node || node.type !== 'folder') { print('The system cannot find the path specified.'); return; }
            if (node.locked) { print('Access is denied.'); return; }
            cwd = parts;
        },
        chdir(args) { commands.cd(args); },
        dir(args) {
            const showHidden = args.some(a => /^\/a/i.test(a));
            const target = args.filter(a => !a.startsWith('/')).join(' ');
            const parts = target ? resolve(target) : cwd;
            const node = nodeAt(parts);
            if (!node) { print('File Not Found'); return; }
            if (node.locked) { print('Access is denied.'); return; }
            if (node.type !== 'folder') { print(`${fmtDate()}           ${String(fileSize(node)).padStart(10)} ${parts.at(-1)}`); return; }
            print(` Volume in drive C has no label.\n Volume Serial Number is 0317-2347\n\n Directory of C:\\${parts.join('\\')}\n`);
            let files = 0, folders = 0, bytes = 0;
            if (parts.length) { print(`${fmtDate()}    <DIR>          .`); print(`${fmtDate()}    <DIR>          ..`); folders += 2; }
            Object.entries(node.children || {}).forEach(([name, child]) => {
                if (child.hidden && !showHidden) return;
                if (child.type === 'folder') { print(`${fmtDate()}    <DIR>          ${name}`); folders++; }
                else { const size = fileSize(child); bytes += size; files++; print(`${fmtDate()}    ${size.toLocaleString('en-US').padStart(14)} ${name}`); }
            });
            print(`${String(files).padStart(16)} File(s) ${bytes.toLocaleString('en-US').padStart(14)} bytes\n${String(folders).padStart(16)} Dir(s)   3,170,234,880 bytes free`);
        },
        type(args) {
            if (!args.length) { print('The syntax of the command is incorrect.'); return; }
            const parts = resolve(args.join(' '));
            const node = nodeAt(parts);
            if (!node) { print('The system cannot find the file specified.'); return; }
            if (node.type === 'folder' || node.locked) { print('Access is denied.'); return; }
            if (node.type === 'text' || node.content) { print(node.content || ''); if (typeof storyOnFileOpened === 'function') storyOnFileOpened(parts.join('/').replace(/^Documents and Settings\/[^/]+\//, ''), node); return; }
            print('\u0007MZ\u0090\u0003\u0004 ÿÿ ¸ @ ... This program cannot be run in DOS mode.');
        },
        ipconfig() {
            print('\nKnoxiaOS IP Configuration\n\nEthernet adapter Local Area Connection:\n\n        Connection-specific DNS Suffix  . : knoxia\n        IP Address. . . . . . . . . . . . : 10.3.17.23\n        Subnet Mask . . . . . . . . . . . : 255.0.0.0\n        Default Gateway . . . . . . . . . : 10.0.0.1\n\nPPP adapter KNOX-01:\n\n        Connection-specific DNS Suffix  . :\n        IP Address. . . . . . . . . . . . : ' + (World.flag('receiverInstalled') ? '10.91.47.2\n        Media State . . . . . . . . . . . : Carrier detected' : '0.0.0.0\n        Media State . . . . . . . . . . . : Media disconnected'));
        },
        async ping(args) {
            const host = (args.find(a => !a.startsWith('-')) || '').toLowerCase();
            if (!host) { print('Usage: ping target_name'); return; }
            const known = { 'home.knoxia': '127.0.0.1', 'archive.knoxia': '127.0.0.1', 'localhost': '127.0.0.1', 'knoxia-pc': '127.0.0.1', 'signal.knoxia': '10.91.47.0', 'ghost.knoxia': '10.3.17.4', 'session.knoxia': '10.3.17.17', 'relay.knoxia': '10.0.0.1' };
            const ip = known[host] || (/^\d+\.\d+\.\d+\.\d+$/.test(host) ? host : null);
            if (!ip) { print(`Ping request could not find host ${host}. Please check the name and try again.`); return; }
            print(`\nPinging ${host} [${ip}] with 32 bytes of data:\n`);
            let received = 0;
            for (let i = 0; i < 4; i++) {
                await wait(900);
                const ghostAwake = host === 'ghost.knoxia' && World.isMidnightWindow() && !World.flag('adminUnlocked');
                const silent = host === 'ghost.knoxia' && !ghostAwake || host === 'session.knoxia' || (host === 'signal.knoxia' && !World.flag('receiverInstalled'));
                if (silent) print('Request timed out.');
                else if (ghostAwake) { received++; print(`Reply from ${ip}: bytes=32 time=2004ms TTL=17`); }
                else { received++; print(`Reply from ${ip}: bytes=32 time${ip === '127.0.0.1' ? '<1' : '=' + (11 + i)}ms TTL=128`); }
            }
            print(`\nPing statistics for ${ip}:\n    Packets: Sent = 4, Received = ${received}, Lost = ${4 - received} (${(4 - received) * 25}% loss),`);
        },
        async tracert(args) {
            const host = (args.find(a => !a.startsWith('-')) || '').toLowerCase();
            if (!host) { print('Usage: tracert target_name'); return; }
            const routes = {
                'signal.knoxia': [['<1 ms', '<1 ms', '<1 ms', 'knoxia-pc [127.0.0.1]'], ['12 ms', '11 ms', '13 ms', 'relay.knoxia [10.0.0.1]'], ['*', '*', '*', 'Request timed out.'],
                    ['317 ms', '317 ms', '318 ms', 'archive-0317.knoxia [10.3.17.1]'], ['1147 ms', '*', '1147 ms', 'carrier-91-47.knoxia [10.91.47.0]'], ['*', '*', '*', 'Request timed out.']],
                'ghost.knoxia': [['<1 ms', '<1 ms', '<1 ms', 'knoxia-pc [127.0.0.1]'], ['*', '*', '*', 'Request timed out.'], ['2004 ms', '2004 ms', '*', 'admin-session.knoxia [10.3.17.17]'],
                    ...(World.isMidnightWindow() ? [['2347 ms', '2347 ms', '2347 ms', 'ghost.knoxia [10.3.17.4]']] : [['*', '*', '*', 'Request timed out.']])],
                'home.knoxia': [['<1 ms', '<1 ms', '<1 ms', 'home.knoxia [127.0.0.1]']],
            };
            const route = routes[host];
            if (!route) { print(`Unable to resolve target system name ${host}.`); return; }
            print(`\nTracing route to ${host}\nover a maximum of 30 hops:\n`);
            for (let i = 0; i < route.length; i++) {
                await wait(route[i][0] === '*' ? 1600 : 700);
                const [a, b, c, name] = route[i];
                print(`  ${String(i + 1).padStart(2)}  ${a.padStart(7)}  ${b.padStart(7)}  ${c.padStart(7)}  ${name}`);
            }
            print('\nTrace complete.');
        },
        net(args) {
            if ((args[0] || '').toLowerCase() !== 'user') { print('The syntax of this command is:\n\nNET USER [username]'); return; }
            const who = args.slice(1).join(' ').toLowerCase();
            if (!who) {
                print(`\nUser accounts for \\\\KNOXIA-PC\n\n-------------------------------------------------------------------------------\nAdministrator            Guest                    ${user}\nThe command completed successfully.`);
                return;
            }
            if (who === 'administrator') {
                print('User name                    Administrator\nFull Name\nComment                      Built-in account for administering the computer\nAccount active               Yes\nPassword required            Yes\nLast logon                   17/03/2004 23:47\nLogged on                    Yes (session 0317, disconnected)\n\nThe command completed successfully.');
                return;
            }
            if (who === user.toLowerCase() || who === 'guest') {
                print(`User name                    ${who === 'guest' ? 'Guest' : user}\nAccount active               Yes\nLast logon                   ${fmtDate()}\n\nThe command completed successfully.`);
                return;
            }
            print('The user name could not be found.');
        },
        tasklist() {
            const rows = [['System Idle Process', 0, 'Services', '16 K'], ['System', 4, 'Services', '236 K'], ['explorer.exe', 1204, 'Console', '18,412 K'],
                ['kbit.exe', 1312, 'Console', '24,576 K'], ['msnmsgr.exe', 1588, 'Console', '9,812 K'], ['cmd.exe', 2004, 'Console', '1,520 K'], ['ghost.exe', 317, 'Session 0317', World.isMidnightWindow() ? '317,000 K' : '317 K']]
                .filter(([image]) => !(image === 'kbit.exe' && World.flag('kbitRemoved')) && !(image === 'ghost.exe' && World.flag('adminUnlocked')));
            print('\nImage Name                   PID Session Name        Mem Usage\n========================= ====== ================ ============');
            rows.forEach(([name, pid, session, mem]) => print(`${name.padEnd(25)} ${String(pid).padStart(6)} ${session.padEnd(16)} ${mem.padStart(12)}`));
        },
        taskkill(args) {
            const name = (args[args.findIndex(a => /^\/im$/i.test(a)) + 1] || args.find(a => !a.startsWith('/')) || '').toLowerCase();
            if (name === 'ghost.exe' || name === '317') print('ERROR: The process "ghost.exe" with PID 317 could not be terminated.\nReason: It is not running in this session.');
            else if (name === 'kbit.exe' || name === '1312') print('ERROR: The process "kbit.exe" with PID 1312 could not be terminated.\nReason: your Nibblo would like to stay.');
            else if (name === 'cmd.exe') { print('SUCCESS: The process "cmd.exe" has been terminated.'); setTimeout(() => closeWindow(id), 400); }
            else print(`ERROR: The process "${name}" not found.`);
        },
        start(args) {
            const target = args.join(' ');
            if (!target) { openCommandPrompt(); return; }
            if (typeof runCommand === 'function') runCommand(target);
        },
    };
    // kbit.exe is reserved for Act 4; until then it refuses politely.
    function runKbit(args) {
        if (typeof storyKbitCommand === 'function') return storyKbitCommand(args, print);
        if (args.some(a => /\/remove/i.test(a))) print('Nibblo cannot be removed while it is looking after your files.\nAccess is denied.');
        else print('Nibblo is already running. :)');
    }

    async function execute(raw) {
        const text = raw.trim();
        print(promptText() + raw);
        if (!text) return;
        history.unshift(text); historyIndex = -1;
        const tokens = text.match(/"[^"]*"|\S+/g) || [];
        const name = tokens[0].toLowerCase().replace(/\.exe$/, '').replace(/^c:\\windows\\system32\\/, '');
        const args = tokens.slice(1);
        if (/^cd\.\.$/.test(name)) return commands.cd(['..']);
        if (/^cd\\$/.test(name)) { cwd = []; return; }
        if (name === 'kbit' || name.endsWith('\\kbit')) return runKbit(args);
        if (name === 'ghost') { print('Access is denied.'); return; }
        // Meteor puzzle (os/meteor.js): orbit <object> <word>
        if (name === 'orbit' && typeof KnoxiaMeteor !== 'undefined') { busy = true; line.style.visibility = 'hidden'; try { await KnoxiaMeteor.orbitCommand(args, print); } finally { busy = false; line.style.visibility = 'visible'; renderPrompt(); input.focus(); } return; }
        if (commands[name]) { busy = true; line.style.visibility = 'hidden'; try { await commands[name](args); } finally { busy = false; line.style.visibility = 'visible'; renderPrompt(); input.focus(); } return; }
        if (typeof RUN_COMMANDS !== 'undefined' && RUN_COMMANDS[name]) { launchApp(RUN_COMMANDS[name]); return; }
        print(`'${tokens[0]}' is not recognized as an internal or external command,\noperable program or batch file.`);
    }

    const history = []; let historyIndex = -1;
    input.addEventListener('keydown', async event => {
        event.stopPropagation();
        if (busy) { event.preventDefault(); return; }
        if (event.key === 'Enter') { const value = input.value; input.value = ''; await execute(value); renderPrompt(); body.scrollTop = body.scrollHeight; }
        else if (event.key === 'ArrowUp') { event.preventDefault(); if (historyIndex < history.length - 1) { historyIndex++; input.value = history[historyIndex]; } }
        else if (event.key === 'ArrowDown') { event.preventDefault(); if (historyIndex > 0) { historyIndex--; input.value = history[historyIndex]; } else { historyIndex = -1; input.value = ''; } }
        else if (event.key === 'c' && event.ctrlKey) { print(promptText() + input.value + '^C'); input.value = ''; }
    });

    print(`KnoxiaOS [Version ${KNOXIA_BUILD.version}]\n(C) Copyright 1985-2004 Knoxia Corp.\n`);
    renderPrompt();
    setTimeout(() => input.focus(), 60);
    if (initialCommand) setTimeout(() => { execute(initialCommand).then(renderPrompt); }, 200);
    return winObj;
}
