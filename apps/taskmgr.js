/**
 * KnoxiaOS — apps/taskmgr.js
 * Windows Task Manager (story step 9). Open with Run → taskmgr, `taskmgr` in
 * Command Prompt, or right-click the taskbar → Task Manager.
 *
 *   Applications  the open windows; End Task closes one
 *   Processes     includes kbit.exe (can't be ended) and ghost.exe, which comes
 *                 back every time and escalates (story/act3.js storyGhostKilled)
 *   Performance   CPU graph; ghost.exe spikes it after midnight
 *   Networking    KNOX-01 carrier
 *   Users         the visitor (Active) and Administrator (Disconnected since
 *                 17/03/2004 23:47). Looking at it sets taskmgrUsersSeen.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

let ghostPid = 317;

function openTaskManager() {
    const existing = windows.find(w => w.id === 'task_manager');
    if (existing) { existing.minimized ? restoreWindow('task_manager') : focusWindow('task_manager'); return existing; }

    const body = el('div', 'tm');
    const menubar = el('div', 'xp-menubar');
    ['File', 'Options', 'View', 'Windows', 'Shut Down', 'Help'].forEach(label => { const m = el('span', 'xp-menubar-item'); m.textContent = label; menubar.appendChild(m); });
    const tabsRow = el('div', 'tm-tabs');
    const panes = el('div', 'tm-panes');
    const status = el('div', 'tm-status');
    body.append(menubar, tabsRow, panes, status);

    const tabNames = ['Applications', 'Processes', 'Performance', 'Networking', 'Users'];
    const tabButtons = {}, tabPanes = {};
    tabNames.forEach(name => {
        const button = el('button', 'tm-tab'); button.type = 'button'; button.textContent = name;
        button.addEventListener('click', () => show(name));
        tabsRow.appendChild(button); tabButtons[name] = button;
        const pane = el('div', 'tm-pane'); pane.hidden = true; panes.appendChild(pane); tabPanes[name] = pane;
    });
    let active = 'Processes';
    function show(name) {
        active = name;
        tabNames.forEach(n => { tabButtons[n].classList.toggle('active', n === name); tabPanes[n].hidden = n !== name; });
        render();
        if (name === 'Users') World.setFlag('taskmgrUsersSeen');
    }

    // ── data ──
    const midnight = () => World.isMidnightWindow() && !World.flag('adminUnlocked');
    let ghostCpu = 2, hiddenGhostUntil = 0;
    function processes() {
        const user = World.displayName().toUpperCase().slice(0, 12);
        const list = [
            ['System Idle Process', 0, 'SYSTEM', 0, '16 K'], ['System', 4, 'SYSTEM', 0, '236 K'], ['smss.exe', 412, 'SYSTEM', 0, '388 K'],
            ['explorer.exe', 1204, user, 1, '18,412 K'], ...(World.flag('kbitRemoved') ? [] : [['kbit.exe', 1312, 'K-BIT', World.act() >= 3 ? 4 : 1, World.act() >= 3 ? '66,600 K' : '24,576 K']]),
            ['msnmsgr.exe', 1588, user, 0, '9,812 K'], ['taskmgr.exe', 2240, user, 1, '3,104 K'],
        ];
        if (windows.some(w => w.id.startsWith('command_prompt'))) list.push(['cmd.exe', 2004, user, 0, '1,520 K']);
        if (windows.some(w => w.id === 'music_player')) list.push(['wmplayer.exe', 1960, user, audio && !audio.paused ? 6 : 0, '22,744 K']);
        if (windows.some(w => w.id === 'receiver')) list.push(['knox01.exe', 1147, user, 2, '4,096 K']);
        if (windows.some(w => w.id === 'outlook')) list.push(['msimn.exe', 1717, user, 0, '6,288 K']);
        if (!World.flag('adminUnlocked') && Date.now() > hiddenGhostUntil) list.push(['ghost.exe', ghostPid, 'ADMINISTRATOR', Math.round(ghostCpu), midnight() ? '317,000 K' : '317 K']);
        return list;
    }

    let selected = null;
    function table(columns, rows, { key = r => r[0], onSelect } = {}) {
        const wrap = el('div', 'tm-table');
        const head = el('div', 'tm-row tm-head'); head.style.gridTemplateColumns = columns.map(c => c[1]).join(' ');
        columns.forEach(([label]) => { const c = el('span'); c.textContent = label; head.appendChild(c); });
        wrap.appendChild(head);
        rows.forEach(row => {
            const r = el('div', 'tm-row'); r.style.gridTemplateColumns = head.style.gridTemplateColumns; r.tabIndex = 0;
            row.forEach(value => { const c = el('span'); c.textContent = value; r.appendChild(c); });
            if (selected === key(row)) r.classList.add('selected');
            r.addEventListener('click', () => { selected = key(row); render(); onSelect?.(row); });
            wrap.appendChild(r);
        });
        return wrap;
    }
    const button = (label, onClick, disabled = false) => { const b = el('button', 'xp-button'); b.type = 'button'; b.textContent = label; b.disabled = disabled; b.addEventListener('click', onClick); return b; };

    // CPU history for the Performance graph
    const history = Array(60).fill(3);
    function renderPerformance(pane) {
        pane.innerHTML = '';
        const wrap = el('div', 'tm-perf');
        const mk = (title, value) => { const box = el('fieldset', 'tm-box'); const lg = document.createElement('legend'); lg.textContent = title; box.appendChild(lg); box.appendChild(value); return box; };
        const cpuNow = Math.round(history.at(-1));
        const meter = el('div', 'tm-meter'); const fill = el('i'); fill.style.height = cpuNow + '%'; meter.appendChild(fill);
        const meterLabel = el('b'); meterLabel.textContent = cpuNow + ' %'; meter.appendChild(meterLabel);
        const graph = document.createElement('canvas'); graph.className = 'tm-graph'; graph.width = 360; graph.height = 110;
        const g = graph.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 360, 110);
        g.strokeStyle = '#0a5d0a'; g.lineWidth = 1;
        for (let x = 0; x < 360; x += 12) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, 110); g.stroke(); }
        for (let y = 0; y < 110; y += 12) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(360, y + 0.5); g.stroke(); }
        g.strokeStyle = '#2fff2f'; g.beginPath();
        history.forEach((v, i) => { const x = i / (history.length - 1) * 360, y = 108 - v / 100 * 104; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
        const top = el('div', 'tm-perf-top'); top.append(mk('CPU Usage', meter), mk('CPU Usage History', graph));
        const stats = el('div', 'tm-perf-stats');
        [['Totals', `Handles 7,317\nThreads 317\nProcesses ${processes().length}`], ['Physical Memory (K)', 'Total 524,288\nAvailable 207,104\nSystem Cache 0317'], ['Commit Charge (K)', 'Total 317,000\nLimit 1,048,576\nPeak 2,004,317']].forEach(([title, text]) => {
            const p = el('pre'); p.textContent = text; stats.appendChild(mk(title, p));
        });
        wrap.append(top, stats); pane.appendChild(wrap);
    }

    function render() {
        const pane = tabPanes[active];
        if (active === 'Applications') {
            pane.innerHTML = '';
            const apps = windows.filter(w => w.id !== 'task_manager' && !w.id.startsWith('msgbox_')).map(w => [w.title, 'Running', w.id]);
            pane.appendChild(table([['Task', '1fr'], ['Status', '90px']], apps.map(([t, s]) => [t, s]), { key: r => r[0] }));
            const actions = el('div', 'tm-actions');
            actions.append(button('End Task', () => { const hit = apps.find(a => a[0] === selected); if (hit) closeWindow(hit[2]); setTimeout(render, 200); }), button('Switch To', () => { const hit = apps.find(a => a[0] === selected); if (hit) focusWindow(hit[2]); }), button('New Task...', () => launchApp('run')));
            pane.appendChild(actions);
        } else if (active === 'Processes') {
            pane.innerHTML = '';
            const rows = processes().map(([name, pid, user, cpu, mem]) => [name, String(pid), user, String(cpu).padStart(2, '0'), mem]);
            pane.appendChild(table([['Image Name', '1.3fr'], ['PID', '60px'], ['User Name', '1fr'], ['CPU', '50px'], ['Mem Usage', '90px']], rows));
            const actions = el('div', 'tm-actions');
            actions.append(button('End Process', endSelectedProcess));
            pane.appendChild(actions);
        } else if (active === 'Performance') {
            renderPerformance(pane);
        } else if (active === 'Networking') {
            pane.innerHTML = '';
            const rows = [['Local Area Connection', '0 %', '100 Mbps', 'Operational'], ['KNOX-01', World.flag('receiverInstalled') ? '91.47 %' : '0 %', '56 Kbps', World.flag('receiverInstalled') ? 'Carrier detected' : 'Disconnected']];
            pane.appendChild(table([['Adapter Name', '1.4fr'], ['Network Utilization', '1fr'], ['Link Speed', '90px'], ['State', '1fr']], rows));
        } else if (active === 'Users') {
            pane.innerHTML = '';
            const rows = [[World.displayName(), '0', 'Active', 'KNOXIA-PC', 'Console'], ...(World.flag('adminUnlocked') ? [] : [['Administrator', '317', 'Disconnected', '', '0317 (since 17/03/2004 23:47)']])];
            pane.appendChild(table([['User', '104px'], ['ID', '34px'], ['Status', '84px'], ['Client Name', '80px'], ['Session', '1fr']], rows));
            const actions = el('div', 'tm-actions');
            const adminSelected = selected === 'Administrator';
            actions.append(button('Disconnect', () => {}, true), button('Logoff', () => xpMessageBox({ title: 'Task Manager', icon: 'error', text: 'The user Administrator could not be logged off.\nThe session is still recording.' }), !adminSelected), button('Send Message...', () => storySendAdminMessage(), !adminSelected));
            pane.appendChild(actions);
        }
        const cpu = Math.round(history.at(-1));
        status.textContent = `Processes: ${processes().length}        CPU Usage: ${cpu}%        Commit Charge: 317M / 1024M`;
    }

    function endSelectedProcess() {
        if (!selected) return;
        if (selected === 'ghost.exe') {
            xpMessageBox({ title: 'Task Manager Warning', icon: 'warning', buttons: ['Yes', 'No'], text: 'WARNING: Terminating a process can cause undesired results including loss of data and system instability. The process will not be given the chance to save its state or data before it is terminated. Are you sure you want to terminate the process?', width: 420,
                onClose: label => {
                    if (label !== 'Yes') return;
                    hiddenGhostUntil = Date.now() + 1600; selected = null; render();
                    setTimeout(() => { ghostPid += 1000; render(); storyGhostKilled(); }, 1600);
                } });
            return;
        }
        if (selected === 'kbit.exe') {
            xpMessageBox({ title: 'Unable to Terminate Process', icon: 'error', text: 'The operation could not be completed.\nAccess is denied.' });
            if (typeof KBit !== 'undefined' && KBit.visible) setTimeout(() => KBit.say(World.act() >= 3 ? 'no.' : 'hehe! that tickles.'), 600);
            return;
        }
        if (selected === 'explorer.exe') {
            const taskbar = document.getElementById('taskbar'); const icons = document.querySelectorAll('.desktop-icon');
            taskbar.style.visibility = 'hidden'; icons.forEach(i => { i.style.visibility = 'hidden'; });
            setTimeout(() => { taskbar.style.visibility = ''; icons.forEach(i => { i.style.visibility = ''; }); }, 1800);
            return;
        }
        if (selected === 'taskmgr.exe') { closeWindow('task_manager'); return; }
        const appByProcess = { 'cmd.exe': 'command_prompt', 'wmplayer.exe': 'music_player', 'knox01.exe': 'receiver', 'msnmsgr.exe': 'msn_chat', 'msimn.exe': 'outlook' };
        const prefix = appByProcess[selected];
        if (prefix) { windows.filter(w => w.id.startsWith(prefix)).forEach(w => closeWindow(w.id)); setTimeout(render, 200); return; }
        xpMessageBox({ title: 'Unable to Terminate Process', icon: 'error', text: 'This is a critical system process. Task Manager cannot end this process.' });
    }

    const winObj = createWindow({ id: 'task_manager', title: 'Windows Task Manager', width: 540, height: 470, iconType: 'taskmgr', content: body });
    show('Processes');
    // live updates: CPU history, ghost.exe behaviour
    const live = setInterval(() => {
        if (!winObj.el.isConnected) { clearInterval(live); return; }
        const target = midnight() ? 92 + Math.random() * 7 : Math.random() < 0.06 ? 17 + Math.random() * 20 : 1 + Math.random() * 4;
        ghostCpu += (target - ghostCpu) * 0.5;
        const total = Math.min(100, ghostCpu + 2 + Math.random() * 6 + (audio && !audio.paused ? 6 : 0));
        history.push(total); history.shift();
        if (active === 'Processes' || active === 'Performance') render(); else status.textContent = `Processes: ${processes().length}        CPU Usage: ${Math.round(total)}%        Commit Charge: 317M / 1024M`;
    }, 1000);
    return winObj;
}
