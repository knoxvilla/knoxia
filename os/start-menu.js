/**
 * KnoxiaOS — os/start-menu.js
 * Start menu and the app launcher (launchApp).
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

function buildStartMenu() {
    const menu = document.getElementById('start-menu');
    if (!menu) return;
    menu.innerHTML = '';

    const launchMenuApp = id => {
        const item = APP_META[id];
        if (!item) return;
        launchApp(item.launchId || id, item.opts);
        closeStartMenu();
    };
    const appendMenuItem = (parent, id, variant = '') => {
        const item = APP_META[id];
        if (!item) return;
        const row = el('div', `start-menu-item ${variant}`.trim());
        row.tabIndex = 0;
        row.setAttribute('role', 'menuitem');
        // polish round 2: XP sizes — 32 px in the left column, 16 px in All Programs
        const size = variant.includes('program-item') ? 16 : 32;
        const icon = el('div', 'menu-icon'); icon.appendChild(makeXPIcon(item.iconType, size));
        const copy = el('div', 'start-menu-copy');
        const label = el('span', 'start-menu-label'); label.textContent = item.label;
        copy.appendChild(label);
        if (variant.includes('pinned-item')) {
            const description = el('span', 'start-menu-description');
            description.textContent = {
                music_player:'Listen to the archive',
                msn_chat:'Open Messenger',
            }[id] || '';
            copy.appendChild(description);
        }
        row.append(icon, copy);
        row.addEventListener('click', () => launchMenuApp(id));
        row.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                launchMenuApp(id);
            }
        });
        parent.appendChild(row);
    };

    const header = el('div', 'start-menu-header');
    const avatar = el('div', 'start-menu-avatar kx-av-guest'); // Polish B2: the visitor's tile, same as on the Welcome screen
    const identity = el('div', 'start-menu-identity');
    // Polish B2: the person logged in is the visitor (same name as the Welcome
    // screen and the welcome note), not Ramsey. Updates when the name changes.
    const username = el('div', 'start-menu-username'); username.textContent = World.displayName();
    World.on('name', () => { username.textContent = World.displayName(); });
    const edition = el('div', 'start-menu-edition'); edition.textContent = 'KNOXIAOS // PERSONAL ARCHIVE';
    const session = el('div', 'start-menu-session'); session.textContent = 'ONLINE';
    identity.append(username, edition);
    header.append(avatar, identity, session);

    const body = el('div', 'start-menu-body');
    const left = el('div', 'start-menu-left');
    const right = el('div', 'start-menu-right');

    const pinnedTitle = el('div', 'start-menu-section-label'); pinnedTitle.textContent = 'PINNED';
    left.appendChild(pinnedTitle);
    ['music_player','msn_chat'].forEach(id => appendMenuItem(left, id, 'pinned-item'));
    left.appendChild(el('div', 'start-menu-divider'));

    const recentTitle = el('div', 'start-menu-section-label'); recentTitle.textContent = 'RECENTLY ACCESSED';
    left.appendChild(recentTitle);
    const pinnedIds = new Set(['music_player','msn_chat']);
    [...recentAppIds, 'my_music', 'explorer', 'notepad']
        .filter((id, index, ids) => APP_META[id] && !pinnedIds.has(id) && ids.indexOf(id) === index)
        .slice(0, 3)
        .forEach(id => appendMenuItem(left, id, 'recent-item'));

    const allProgramsButton = el('button', 'all-programs-button');
    allProgramsButton.type = 'button';
    allProgramsButton.setAttribute('aria-haspopup', 'true');
    allProgramsButton.setAttribute('aria-expanded', 'false');
    const allProgramsLabel = el('span'); allProgramsLabel.textContent = 'All Programs';
    const allProgramsArrow = el('span', 'all-programs-arrow'); allProgramsArrow.textContent = '\u25B6';
    allProgramsButton.append(allProgramsLabel, allProgramsArrow);
    left.appendChild(allProgramsButton);

    [
        // polish round 2: each place gets its own icon from the kit, at XP's 24 px
        { label:'My Documents', id:'explorer', iconType:'folder_docs', opts:{ path:'My Documents', recentId:'my_documents' } },
        { label:'My Pictures', id:'my_pictures', iconType:'folder_pictures' },
        { label:'My Music', id:'my_music', iconType:'folder_music' },
        { label:'My Computer', id:'explorer', iconType:'computer' },
        null,
        { label:'Control Panel', id:'control_panel', iconType:'control' },
        { label:'System Information', id:'sys_info', iconType:'info' },
        { label:'Recycle Bin', id:'recycle_bin', iconType:'bin' },
        null,
        { label:'Help and Support', id:'sys_info', iconType:'help' },
        { label:'Run...', id:'run', iconType:'run' },
    ].forEach(item => {
        if (!item) { right.appendChild(el('div', 'start-menu-right-section-sep')); return; }
        const row = el('div', 'start-menu-item right-item');
        row.tabIndex = 0;
        row.setAttribute('role', 'menuitem');
        const icon = el('span', 'right-menu-icon'); icon.appendChild(makeXPIcon(item.iconType, 24));
        const label = el('span'); label.textContent = item.label;
        row.append(icon, label);
        row.addEventListener('click', () => { launchApp(item.id, item.opts); closeStartMenu(); });
        row.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                launchApp(item.id, item.opts);
                closeStartMenu();
            }
        });
        right.appendChild(row);
    });
    body.append(left, right);

    const footer = el('div', 'start-menu-footer');
    const shutdown = el('button', 'start-menu-footer-btn');
    shutdown.type = 'button';
    const power = el('span', 'start-menu-power-icon'); power.appendChild(makeXPIcon('shutdown', 22)); // polish round 2 (was a ⏻ glyph)
    const shutdownLabel = el('span'); shutdownLabel.textContent = 'Turn Off Computer';
    shutdown.append(power, shutdownLabel);
    shutdown.addEventListener('click', () => {
        closeStartMenu();
        // After the ending, story/act5.js shows its own "safe to turn off" line first.
        if (typeof storyBeforeShutdown === 'function' && storyBeforeShutdown(triggerShutdown)) return;
        triggerShutdown();
    });
    // Phase 5b: Log Off → the Welcome screen (story/act5.js)
    const logoff = el('button', 'start-menu-footer-btn');
    logoff.type = 'button';
    const key = el('span', 'start-menu-logoff-icon'); key.appendChild(makeXPIcon('logoff', 22)); // polish round 2 (was a 🔑 emoji)
    const logoffLabel = el('span'); logoffLabel.textContent = 'Log Off';
    logoff.append(key, logoffLabel);
    logoff.addEventListener('click', () => { closeStartMenu(); if (typeof storyLogOff === 'function') storyLogOff(); });
    footer.append(logoff, shutdown);

    const programsPanel = el('div', 'all-programs-panel');
    [
        { title:'KNOXIA', ids:['music_player','msn_chat','internet_explorer','outlook','answering_machine','security_cam','my_music', ...(World.flag('receiverInstalled') ? ['receiver'] : [])] },
        { title:'ACCESSORIES', ids:['notepad','paint','command_prompt','recovery_log','control_panel'] },
        { title:'GAMES', ids:['minesweeper','solitaire'] },
    ].forEach((group, index) => {
        if (index) programsPanel.appendChild(el('div', 'all-programs-separator'));
        const title = el('div', 'all-programs-title'); title.textContent = group.title;
        programsPanel.appendChild(title);
        group.ids.forEach(id => appendMenuItem(programsPanel, id, 'program-item'));
    });
    allProgramsButton.addEventListener('click', event => {
        event.stopPropagation();
        programsPanel.classList.toggle('open');
        allProgramsButton.classList.toggle('active', programsPanel.classList.contains('open'));
        allProgramsButton.setAttribute('aria-expanded', String(programsPanel.classList.contains('open')));
        if (programsPanel.classList.contains('open')) programsPanel.querySelector('[role="menuitem"]')?.focus();
    });

    menu.setAttribute('role', 'menu');
    programsPanel.setAttribute('role', 'menu');
    menu.append(header, body, footer, programsPanel);
}

function openStartMenu(focusFirst = false)  {
    buildStartMenu();
    const menu = document.getElementById('start-menu');
    menu?.classList.add('open');
    const startButton = document.getElementById('start-btn');
    startButton?.classList.add('active');
    startButton?.setAttribute('aria-expanded', 'true');
    if (focusFirst) requestAnimationFrame(() => menu?.querySelector('[role="menuitem"]')?.focus());
}
function closeStartMenu() {
    document.getElementById('start-menu')?.classList.remove('open');
    document.querySelector('.all-programs-panel')?.classList.remove('open');
    document.querySelector('.all-programs-button')?.classList.remove('active');
    document.querySelector('.all-programs-button')?.setAttribute('aria-expanded', 'false');
    document.getElementById('start-btn')?.classList.remove('active');
    document.getElementById('start-btn')?.setAttribute('aria-expanded', 'false');
}
function isStartMenuOpen(){ return !!document.getElementById('start-menu')?.classList.contains('open'); }

function launchApp(id, opts) {
    if (typeof osAppStarting === 'function') osAppStarting(); // polish round 4 (U6): XP app-starting cursor
    recordRecentApp(opts?.recentId || id);
    if (id === 'recycle_bin') _easterEggTrack('recycle_bin_opened');
    if (id === 'sys_info')    _easterEggTrack('sysinfo_opened');
    if (id === 'explorer')     return openExplorer(opts?.path ?? null);
    if (id === 'my_music')     return openExplorer('My Music');
    if (id === 'my_pictures')  return openExplorer('My Documents/My Pictures');
    if (id === 'notepad')      return openNotepad(opts?.path ?? 'My Documents/readme.txt');
    if (id === 'music_player') return openMusicPlayer();
    if (id === 'msn_chat')     return openMSNChat();
    if (id === 'sys_info')     return openSysInfo();
    if (id === 'minesweeper')  return openMinesweeper();
    if (id === 'solitaire')    return openSolitaire();
    if (id === 'paint')        return openPaint();
    if (id === 'internet_explorer') return openInternetExplorer(opts?.url);
    if (id === 'control_panel') return openControlPanel();
    if (id === 'display_properties') return openDisplayProperties();
    if (id === 'sound_settings') return openSoundSettings();
    if (id === 'mouse_settings') return openMouseSettings();
    if (id === 'date_settings') return openDateSettings();
    if (id === 'accessibility_settings') return openAccessibilitySettings();
    if (id === 'programs_settings') return openProgramsSettings();
    if (id === 'recycle_bin')  return openExplorer('Recycle Bin');
    // Phase 3 (Acts 1-2)
    if (id === 'command_prompt') return openCommandPrompt(opts?.command);
    if (id === 'run')          return openRunDialog();
    if (id === 'receiver')     return openReceiver();
    if (id === 'regedit')      return openRegistryEditor();
    if (id === 'recovery_log') return openRecoveryLog();
    // Phase 5 (Acts 3-5)
    if (id === 'task_manager') return openTaskManager();
    // Polish B9: folder shortcuts that are listed as apps
    if (id === 'my_documents') return openExplorer('My Documents');
    if (id === 'outlook')      return openOutlook();
    if (id === 'answering_machine') return openAnsweringMachine();
    if (id === 'security_cam') return openSecurityCam();
    if (id === 'guestbook')    return openGuestbook();
    // Polish round 4 (U4/U5)
    if (id === 'volume_control') return openVolumeControl();
    if (id === 'knoxia_settings') return openKnoxiaSettings();
}
