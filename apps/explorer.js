/**
 * KnoxiaOS — apps/explorer.js
 * My Computer / Explorer.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

// C:\... for normal folders, A:\ for the floppy (Phase 5b)
function explorerAddress(path) {
    if (!path) return 'My Computer';
    const parts = path.split('/');
    if (VFS[parts[0]]?.drive === 'floppy') return 'A:\\' + parts.slice(1).join('\\');
    return `C:\\${path.replaceAll('/', '\\')}`;
}
function openExplorer(startPath) {
    const initialPath = startPath && getVFSNode(startPath)?.type === 'folder' ? startPath : null;
    const explorerId = 'explorer_' + (initialPath || 'computer').replace(/[^a-z0-9]+/gi, '_').toLowerCase();
    const existing = windows.find(windowState => windowState.id === explorerId);
    if (existing) {
        if (existing.minimized) restoreWindow(explorerId);
        else focusWindow(explorerId);
        return existing;
    }

    let currentPath = initialPath;
    let selectedEntry = null;
    let history = [initialPath];
    let historyIndex = 0;
    let winObj = null;
    let viewMode = readSetting('explorer_view', 'icons');
    if (!['icons', 'list', 'details'].includes(viewMode)) viewMode = 'icons';

    const wrap = el('div', 'explorer-shell');

    const menubar = el('div', 'xp-menubar explorer-menubar');
    ['File', 'Edit', 'View', 'Favorites', 'Tools', 'Help'].forEach(label => {
        const item = el('span', 'xp-menubar-item');
        item.textContent = label;
        menubar.appendChild(item);
    });

    const toolbar = el('div', 'xp-toolbar explorer-toolbar');
    const backBtn = el('button', 'xp-toolbar-btn explorer-nav-btn'); backBtn.textContent = '← Back';
    const forwardBtn = el('button', 'xp-toolbar-btn explorer-nav-btn'); forwardBtn.textContent = 'Forward →';
    const upBtn = el('button', 'xp-toolbar-btn explorer-nav-btn'); upBtn.textContent = '↑ Up';
    const toolbarSep = el('div', 'explorer-toolbar-separator');
    const foldersBtn = el('button', 'xp-toolbar-btn explorer-folders-btn'); foldersBtn.textContent = 'Folders';
    const viewBtn = el('button', 'xp-toolbar-btn explorer-view-btn');
    toolbar.append(backBtn, forwardBtn, upBtn, toolbarSep, foldersBtn, viewBtn);

    const addressBar = el('div', 'explorer-address-bar');
    const addressLabel = el('span', 'explorer-address-label'); addressLabel.textContent = 'Address';
    const addressIcon = makeXPIcon('folder', 16);
    const addressInput = el('input', 'explorer-address-input');
    const goBtn = el('button', 'xp-toolbar-btn explorer-go-btn'); goBtn.textContent = 'Go';
    addressBar.append(addressLabel, addressIcon, addressInput, goBtn);

    const layout = el('div', 'explorer-layout');
    const sidebar = el('aside', 'explorer-sidebar explorer-task-pane');
    const main = el('main', 'explorer-main');
    const sectionHeading = el('div', 'explorer-section-heading');
    const detailsHeader = el('div', 'explorer-details-header');
    ['Name', 'Type', 'Size', 'Date Modified'].forEach(label => {
        const column = el('span'); column.textContent = label; detailsHeader.appendChild(column);
    });
    const grid = el('div', 'explorer-grid');
    main.append(sectionHeading, detailsHeader, grid);
    layout.append(sidebar, main);

    const statusbar = el('div', 'xp-statusbar explorer-statusbar');
    const statusCount = el('div', 'xp-statusbar-panel explorer-status-count');
    const statusSelection = el('div', 'xp-statusbar-panel explorer-status-selection');
    const statusLocation = el('div', 'xp-statusbar-panel explorer-status-location');
    statusbar.append(statusCount, statusSelection, statusLocation);
    wrap.append(menubar, toolbar, addressBar, layout, statusbar);

    function makeTaskGroup(title) {
        const group = el('section', 'explorer-task-group');
        const header = el('div', 'explorer-task-title');
        const text = el('span'); text.textContent = title;
        const chevron = el('span', 'explorer-task-chevron'); chevron.textContent = '⌃';
        header.append(text, chevron);
        const content = el('div', 'explorer-task-content');
        header.addEventListener('click', () => {
            group.classList.toggle('collapsed');
            chevron.textContent = group.classList.contains('collapsed') ? '⌄' : '⌃';
        });
        group.append(header, content);
        return { group, content };
    }

    function appendTaskLink(parent, label, iconType, action, path) {
        const link = el('button', 'explorer-task-link');
        if (path === null) link.dataset.path = '__computer__';
        else if (path) link.dataset.path = path;
        link.append(makeXPIcon(iconType, 16), document.createTextNode(label));
        link.addEventListener('click', action);
        parent.appendChild(link);
        return link;
    }

    const fileTasks = makeTaskGroup('File and Folder Tasks');
    appendTaskLink(fileTasks.content, 'Open My Music', 'folder', () => navigate('My Music'));
    appendTaskLink(fileTasks.content, 'Open My Pictures', 'folder', () => navigate('My Documents/My Pictures'));
    appendTaskLink(fileTasks.content, 'View system information', 'info', () => launchApp('sys_info'));

    const otherPlaces = makeTaskGroup('Other Places');
    appendTaskLink(otherPlaces.content, 'My Computer', 'computer', () => navigate(null), null);
    appendTaskLink(otherPlaces.content, 'My Documents', 'folder', () => navigate('My Documents'), 'My Documents');
    appendTaskLink(otherPlaces.content, 'My Music', 'folder', () => navigate('My Music'), 'My Music');
    appendTaskLink(otherPlaces.content, 'Control Panel', 'info', () => launchApp('control_panel'));

    const detailsGroup = makeTaskGroup('Details');
    const details = el('div', 'explorer-details');
    const detailsIcon = el('div', 'explorer-details-icon');
    const detailsCopy = el('div');
    const detailsName = el('div', 'explorer-details-name');
    const detailsType = el('div', 'explorer-details-type');
    const detailsMeta = el('div', 'explorer-details-meta');
    detailsCopy.append(detailsName, detailsType, detailsMeta);
    details.append(detailsIcon, detailsCopy);
    detailsGroup.content.appendChild(details);
    sidebar.append(fileTasks.group, otherPlaces.group, detailsGroup.group);

    function pathName(path) {
        return path ? path.split('/').pop() : 'My Computer';
    }

    function nodeTypeLabel(node) {
        if (!node) return 'System Folder';
        return {
            folder:'File Folder', text:'Text Document', audio:'MP3 Audio File',
            'recovered-audio':'Recovered Audio Signal', 'recovered-image':'Recovered Image',
            wallpaper:'Desktop Background', 'internet-shortcut':'Internet Shortcut',
            zip:'Compressed (zipped) Folder', program:'Application', 'wav-audio':'Wave Sound', recycled:'Deleted File',
        }[node.typeLabel ? '_' : node.drive === 'floppy' ? 'floppy-drive' : node.type] || node.typeLabel || (node.drive === 'floppy' ? '3½-Inch Floppy Disk' : 'File');
    }

    function makeExplorerIcon(name, node, size = 36) {
        const holder = el('div', 'explorer-special-icon');
        const isRootBin = name === 'Recycle Bin';
        const type = node?.type;
        const iconType = isRootBin ? (Object.keys(node?.children || {}).length ? 'bin_full' : 'bin') // Polish B3
            : type === 'zip' ? 'zip'
            : type === 'recycled' ? (node.iconType || 'floppy')
            : type === 'program' ? (node.iconType || 'cmd')
            : node?.spectral ? 'audiofile'
            : (type === 'audio' || type === 'recovered-audio' || type === 'wav-audio') ? 'audiofile'
            : type === 'text' ? (node.iconType || 'text')
            : type === 'internet-shortcut' ? 'internet'
            : type === 'wallpaper' || type === 'recovered-image' ? 'image'
            : node?.iconType && type === 'folder' ? node.iconType
            : name === 'My Documents' ? 'folder_docs' : name === 'My Music' ? 'folder_music' : name === 'My Pictures' ? 'folder_pictures'
            : node?.drive === 'floppy' ? 'floppy'
            : name === 'My Computer' ? 'computer' : 'folder';
        holder.appendChild(makeXPIcon(iconType, size));
        return holder;
    }

    function updateDetails(entry) {
        detailsIcon.innerHTML = '';
        if (!entry) {
            const node = currentPath ? getVFSNode(currentPath) : null;
            detailsIcon.appendChild(makeExplorerIcon(pathName(currentPath), node, 32));
            detailsName.textContent = pathName(currentPath);
            detailsType.textContent = currentPath ? 'File Folder' : 'System Folder';
            detailsMeta.textContent = 'Select an item to view its details.';
            statusSelection.textContent = 'No item selected';
            return;
        }
        detailsIcon.appendChild(makeExplorerIcon(entry.name, entry.node, 32));
        detailsName.textContent = entry.name;
        detailsType.textContent = nodeTypeLabel(entry.node);
        if (entry.node?.type === 'folder') {
            const count = Object.keys(entry.node.children || {}).length;
            detailsMeta.textContent = `${count} object${count === 1 ? '' : 's'}`;
        } else if (entry.node?.source) {
            detailsMeta.textContent = `Recovered from ${entry.node.source}`;
        } else {
            detailsMeta.textContent = [entry.node?.size, entry.node?.modified].filter(Boolean).join(' · ') || entry.node?.label || 'Stored locally';
        }
        statusSelection.textContent = entry.name;
    }

    function updateWindowTitle() {
        if (!winObj) return;
        const title = pathName(currentPath);
        winObj.title = title;
        winObj.el.querySelector('.xp-titlebar-title').textContent = title;
        updateTaskbar();
    }

    function getEntries() {
        if (!currentPath) {
            return Object.entries(VFS).map(([name, node]) => ({ name, node }));
        }
        const folder = getVFSNode(currentPath);
        return Object.entries(folder?.children || {}).map(([name, node]) => ({ name, node }));
    }

    function openEntry(entry) {
        const { name, node } = entry;
        // Phase 5b: drive A: is empty until A_drive.img is restored (story/act4.js)
        if (node.drive === 'floppy' && !node.inserted) {
            return xpMessageBox({ title: 'Windows - No Disk', icon: 'warning', buttons: ['Cancel', 'Try Again'], text: 'Please insert a disk into drive A:.', onClose: label => { if (label === 'Try Again') openEntry(entry); } });
        }
        if (node.type === 'folder') return navigate(currentPath ? `${currentPath}/${name}` : name);
        if (node.type === 'text') return openNotepad(`${currentPath}/${name}`, node);
        if (node.type === 'internet-shortcut') return openInternetExplorer(node.url);
        if (node.type === 'audio') {
            const index = playlist.findIndex(track => track.url === node.url);
            openMusicPlayer();
            if (index >= 0) { loadTrack(index); playTrack(true); }
            return;
        }
        if (node.type === 'recovered-audio') return openRecoveredSignal(node);
        // Phase 5: deleted files in the Recycle Bin (story/act3.js decides what Restore does)
        if (node.type === 'recycled') return storyRecycleOpen(name, node);
        // Phase 3: password-protected ZIP (apps/zip.js) and launchable programs
        if (node.type === 'zip') return openZipFile(`${currentPath}/${name}`, node);
        if (node.type === 'program') return launchApp(node.launchId);
        if (node.type === 'recovered-image' || node.type === 'wallpaper') return openRecoveredImage(node);
    }

    function render() {
        selectedEntry = null;
        grid.innerHTML = '';
        grid.className = `explorer-grid view-${viewMode}`;
        main.classList.toggle('details-view', viewMode === 'details');
        detailsHeader.classList.toggle('visible', viewMode === 'details');
        viewBtn.textContent = `Views: ${viewMode[0].toUpperCase()}${viewMode.slice(1)}`;
        const entries = getEntries().sort((a, b) => {
            if (a.node.type === 'folder' && b.node.type !== 'folder') return -1;
            if (a.node.type !== 'folder' && b.node.type === 'folder') return 1;
            return a.name.localeCompare(b.name);
        });
        sectionHeading.textContent = currentPath ? 'Files and Folders' : 'Files Stored on This Computer';
        addressInput.value = explorerAddress(currentPath);
        statusCount.textContent = `${entries.length} object${entries.length === 1 ? '' : 's'}`;
        statusLocation.textContent = explorerAddress(currentPath);
        backBtn.disabled = historyIndex <= 0;
        forwardBtn.disabled = historyIndex >= history.length - 1;
        upBtn.disabled = currentPath === null;
        otherPlaces.content.querySelectorAll('.explorer-task-link').forEach(link => {
            if (!link.hasAttribute('data-path')) { link.classList.remove('active'); return; }
            const linkPath = link.dataset.path === '__computer__' ? null : link.dataset.path;
            const active = linkPath === null
                ? currentPath === null
                : currentPath === linkPath || currentPath?.startsWith(linkPath + '/');
            link.classList.toggle('active', active);
        });
        updateWindowTitle();
        updateDetails(null);

        entries.forEach(entry => {
            const item = el('div', 'explorer-item');
            item.tabIndex = 0;
            item.dataset.name = entry.name;
            const icon = el('div', 'explorer-item-icon'); icon.appendChild(makeExplorerIcon(entry.name, entry.node, viewMode === 'icons' ? 38 : 20));
            const label = el('span', 'explorer-item-name'); label.textContent = entry.name;
            const type = el('span', 'explorer-item-type'); type.textContent = nodeTypeLabel(entry.node);
            const size = el('span', 'explorer-item-size'); size.textContent = entry.node.size || '';
            const modified = el('span', 'explorer-item-modified'); modified.textContent = entry.node.modified || '';
            item.append(icon, label, type, size, modified);
            const select = () => {
                grid.querySelectorAll('.explorer-item').forEach(element => element.classList.remove('selected'));
                item.classList.add('selected');
                selectedEntry = entry;
                updateDetails(entry);
            };
            item.addEventListener('click', select);
            item.addEventListener('dblclick', () => openEntry(entry));
            item.addEventListener('keydown', event => {
                if (event.key === 'Enter') { event.preventDefault(); openEntry(entry); }
                else if (event.key === ' ') { event.preventDefault(); select(); }
            });
            item.addEventListener('contextmenu', event => {
                event.preventDefault();
                select();
                const rect = document.getElementById('desktop').getBoundingClientRect();
                const recycledItems = entry.node.type === 'recycled' ? [
                    { icon:'', label:'Restore', action:() => storyRecycleRestore(entry.name, entry.node) },
                    { icon:'', label:'Delete', action:() => storyRecycleDelete(entry.name, entry.node) },
                    null,
                ] : [];
                buildContextMenu([
                    ...recycledItems,
                    { iconType:entry.node.type === 'folder' ? 'folder' : 'info', label:'Open', action:() => openEntry(entry) },
                    null,
                    { iconType:'info', label:'Properties', action:() => updateDetails(entry) },
                ], event.clientX - rect.left, event.clientY - rect.top);
            });
            grid.appendChild(item);
        });
    }

    function navigate(path, push = true) {
        const normalized = path || null;
        if (normalized && getVFSNode(normalized)?.type !== 'folder') return false;
        currentPath = normalized;
        if (push) {
            history = history.slice(0, historyIndex + 1);
            if (history[history.length - 1] !== normalized) history.push(normalized);
            historyIndex = history.length - 1;
        }
        render();
        return true;
    }

    function resolveExplorerPath(input) {
        const segments = input.split('/').filter(Boolean);
        const resolved = [];
        let children = VFS;
        for (const segment of segments) {
            const match = Object.keys(children || {}).find(name => name.toLowerCase() === segment.toLowerCase());
            if (!match) return null;
            resolved.push(match);
            const node = children[match];
            children = node?.children;
        }
        return resolved.join('/');
    }

    function navigateAddress() {
        const raw = addressInput.value.trim();
        if (!raw || /^(my computer|c:\\?)$/i.test(raw)) return navigate(null);
        const normalized = raw.replace(/^[Cc]:[\\/]?/, '').replaceAll('\\', '/').replace(/^\/+|\/+$/g, '');
        const resolved = resolveExplorerPath(normalized);
        if (!resolved || !navigate(resolved)) {
            addressInput.classList.add('invalid');
            playUISound('error');
            setTimeout(() => addressInput.classList.remove('invalid'), 550);
            addressInput.value = explorerAddress(currentPath);
        }
    }

    backBtn.addEventListener('click', () => {
        if (historyIndex <= 0) return;
        historyIndex--;
        currentPath = history[historyIndex];
        render();
    });
    forwardBtn.addEventListener('click', () => {
        if (historyIndex >= history.length - 1) return;
        historyIndex++;
        currentPath = history[historyIndex];
        render();
    });
    upBtn.addEventListener('click', () => {
        if (!currentPath) return;
        const slash = currentPath.lastIndexOf('/');
        navigate(slash >= 0 ? currentPath.slice(0, slash) : null);
    });
    foldersBtn.addEventListener('click', () => {
        layout.classList.toggle('sidebar-hidden');
        foldersBtn.classList.toggle('active', !layout.classList.contains('sidebar-hidden'));
    });
    foldersBtn.classList.add('active');
    viewBtn.addEventListener('click', () => {
        const modes = ['icons', 'list', 'details'];
        viewMode = modes[(modes.indexOf(viewMode) + 1) % modes.length];
        writeSetting('explorer_view', viewMode);
        render();
    });
    addressInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.stopPropagation(); navigateAddress(); }
    });
    goBtn.addEventListener('click', navigateAddress);
    grid.addEventListener('click', event => {
        if (event.target !== grid) return;
        grid.querySelectorAll('.explorer-item').forEach(item => item.classList.remove('selected'));
        selectedEntry = null;
        updateDetails(null);
    });

    winObj = createWindow({
        id:explorerId,
        title:pathName(initialPath),
        width:700,
        height:470,
        iconType:initialPath ? 'folder' : 'computer',
        content:wrap,
        resizable:true,
    });
    render();
    // Re-render when story events add files (ZIP extraction, recovered items).
    const onVfsChanged = () => { if (winObj?.el?.isConnected) render(); else window.removeEventListener('knoxia:vfs-changed', onVfsChanged); };
    window.addEventListener('knoxia:vfs-changed', onVfsChanged);
    return winObj;
}
