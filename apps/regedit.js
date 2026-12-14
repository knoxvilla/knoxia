/**
 * KnoxiaOS — apps/regedit.js
 * Registry Editor (story step 8). Only reachable through Run → regedit, as on XP.
 * Selecting HKEY_LOCAL_MACHINE\SOFTWARE\KBIT\Quarantine (the path hidden in
 * static.wav) sets registryKeyFound, which opens Act 3.
 *
 * Other keys carry lore: who changes the homepage, the Administrator's last
 * logon, ghost.exe in the Run key, and Nibblo's uninstall string for Act 4.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

function buildRegistry() {
    const k = (values = [], children = {}, extra = {}) => ({ values, children, ...extra });
    const sz = (name, data) => [name, 'REG_SZ', data];
    const dw = (name, value) => [name, 'REG_DWORD', `0x${value.toString(16).padStart(8, '0')} (${value})`];
    const s = World.stockholm();
    const pet = typeof KnoxiaPet !== 'undefined' ? KnoxiaPet.state : null; // Nibblo (os/pet.js)
    const today = `${String(s.day).padStart(2, '0')}/${String(s.month).padStart(2, '0')}/${s.year}`;
    let receiverFreq = '—';
    try { receiverFreq = localStorage.getItem('knoxia_receiver_freq') || '—'; } catch (error) {}
    return {
        HKEY_CLASSES_ROOT: k([], {
            '.mp3': k([sz('(Default)', 'Knoxia.Audio'), sz('Content Type', 'audio/mpeg')]),
            '.txt': k([sz('(Default)', 'txtfile')]),
            '.zip': k([sz('(Default)', 'CompressedFolder')]),
            'kbitfile': k([sz('(Default)', 'K-Bit Nibblo File'), sz('FriendlyTypeName', 'Something your pet is keeping safe')]),
        }),
        HKEY_CURRENT_USER: k([], {
            'Control Panel': k([], { 'Desktop': k([sz('Wallpaper', typeof getSelectedWallpaper === 'function' ? `C:\\WINDOWS\\Web\\Wallpaper\\${getSelectedWallpaper()}.jpg` : ''), sz('ScreenSaveTimeOut', '120')]) }),
            'Software': k([], {
                'Knoxia': k([], {
                    'Receiver': k([sz('LastFrequency', receiverFreq), sz('Model', 'KNOX-01')]),
                    'Messenger': k([sz('LastContact', 'UNKNOWN CONTACT'), sz('LastMessage', 'you left the receiver on again.')]),
                }),
                'Microsoft': k([], {
                    'Internet Explorer': k([], {
                        'Main': k([sz('Start Page', 'http://home.knoxia/'), sz('Start Page Changed By', 'S-1-5-21-0317 (Administrator)'), sz('Start Page Changed', today)]),
                    }),
                }),
            }),
        }),
        HKEY_LOCAL_MACHINE: k([], {
            'HARDWARE': k([], { 'DESCRIPTION': k([sz('Identifier', 'KNOXIA-PC')]) }),
            'SAM': k([], {}, { locked: true }),
            'SECURITY': k([], {}, { locked: true }),
            'SOFTWARE': k([], {
                'KBIT': k([
                    sz('(Default)', 'K-Bit Nibblo'),
                    sz('Version', '2.0'),
                    sz('InstallDate', '17/03/2004 23:44'),
                    sz('InstalledBy', 'Administrator'),
                    sz('PetName', pet?.name || '(egg)'),
                    sz('Species', pet ? (PetArt?.SPECIES?.[pet.species]?.name || pet.species) : '?'),
                    dw('Generation', pet?.generation || 1),
                    sz('Mood', !pet || pet.dead ? 'none' : World.act() >= 3 ? 'lonely' : pet.happy < 30 ? 'sad' : 'happy'),
                    sz('UninstallString', 'kbit.exe /remove /force'),
                ], {
                    'Quarantine': k([
                        sz('(Default)', 'Things your Nibblo is keeping safe'),
                        sz('Item0', 'A_drive.img  →  C:\\RECYCLER'),
                        sz('Item1', 'session_0317.ses  →  [location withheld]'),
                        sz('Reason', 'nobody leaves if nothing ends'),
                        sz('LastScan', today),
                    ], {}, { story: 'registryKeyFound' }),
                    'Friends': k([sz('0', 'Administrator (named me bit)'), sz('1', `${World.displayName()}${pet?.name ? ` (named me ${pet.name})` : ''}`), sz('2', 'you')]),
                }),
                'Knoxia': k([], {
                    // Meteor puzzle, step 1 (os/meteor.js)
                    'Orbit': k([
                        sz('Object', 'KX-1147'),
                        sz('State', 'parked above the hill'),
                        sz('Wake', 'orbit.exe <object> <word>'),
                        sz('Word', 'the hill, in the language of the fire'),
                    ]),
                    'Users': k([], {
                        'Administrator': k([sz('LastLogon', '2004-03-17 23:47'), dw('LoggedOff', 0), sz('SessionId', '0317'), sz('ProfilePath', 'C:\\Documents and Settings\\Administrator')]),
                        [World.displayName()]: k([sz('LastLogon', today), dw('LoggedOff', 0)]),
                    }),
                }),
                'Microsoft': k([], {
                    'Windows': k([], {
                        'CurrentVersion': k([sz('ProductName', 'KnoxiaOS'), sz('CurrentVersion', KNOXIA_BUILD.version)], {
                            'Run': k([
                                sz('kbit', 'C:\\Program Files\\Nibblo\\kbit.exe /silent /watch'),
                                sz('msnmsgr', 'C:\\Program Files\\MSN Messenger\\msnmsgr.exe /background'),
                                sz('ghost', 'C:\\WINDOWS\\system32\\ghost.exe'),
                            ]),
                        }),
                    }),
                }),
            }),
            'SYSTEM': k([], {
                'CurrentControlSet': k([], {
                    'Services': k([], {
                        'KNOX01': k([sz('DisplayName', 'KNOX-01 Receiver'), dw('Start', World.flag('receiverInstalled') ? 2 : 4), sz('Carrier', World.flag('receiverInstalled') ? 'detected' : 'none')]),
                    }),
                }),
            }),
        }),
        HKEY_USERS: k([], {
            '.DEFAULT': k([], {}),
            'S-1-5-21-0317': k([sz('(Default)', 'Administrator')], {}, { locked: true }),
        }),
        HKEY_CURRENT_CONFIG: k([], { 'Software': k([], {}) }),
    };
}

function openRegistryEditor() {
    const existing = windows.find(w => w.id === 'regedit');
    if (existing) { focusWindow('regedit'); return existing; }
    const registry = buildRegistry();

    const body = el('div', 'regedit');
    const menubar = el('div', 'xp-menubar');
    ['File', 'Edit', 'View', 'Favorites', 'Help'].forEach(label => { const item = el('span', 'xp-menubar-item'); item.textContent = label; menubar.appendChild(item); });
    const panes = el('div', 'regedit-panes');
    const treePane = el('div', 'regedit-tree'); treePane.setAttribute('role', 'tree');
    const valuePane = el('div', 'regedit-values');
    const status = el('div', 'regedit-status');
    panes.append(treePane, valuePane);
    body.append(menubar, panes, status);

    let selectedRow = null;
    function showValues(path, node) {
        status.textContent = `My Computer\\${path.join('\\')}`;
        valuePane.innerHTML = '';
        const table = el('div', 'regedit-table');
        const head = el('div', 'regedit-row regedit-head');
        ['Name', 'Type', 'Data'].forEach(text => { const c = el('span'); c.textContent = text; head.appendChild(c); });
        table.appendChild(head);
        if (node.locked) {
            xpMessageBox({ title: 'Error Opening Key', icon: 'error', text: `${path.at(-1)} cannot be opened.\nError while opening key: Access is denied.` });
            return;
        }
        const values = node.values.length ? node.values : [['(Default)', 'REG_SZ', '(value not set)']];
        values.forEach(([name, type, data]) => {
            const row = el('div', 'regedit-row'); row.tabIndex = 0;
            const n = el('span', 'regedit-name'); n.textContent = name; n.dataset.kind = type === 'REG_DWORD' ? 'bin' : 'ab';
            const t = el('span'); t.textContent = type;
            const d = el('span'); d.textContent = data;
            row.append(n, t, d);
            row.addEventListener('click', () => { selectedRow?.classList.remove('selected'); row.classList.add('selected'); selectedRow = row; });
            row.addEventListener('dblclick', () => xpMessageBox({ title: 'Edit String', icon: 'error', text: `Cannot edit ${name}: Error writing the value's new contents.` }));
            table.appendChild(row);
        });
        valuePane.appendChild(table);
        if (node.story) World.setFlag(node.story);
    }

    let selectedLabel = null;
    function branch(name, node, path, depth) {
        const item = el('div', 'regedit-item'); item.setAttribute('role', 'treeitem');
        const row = el('div', 'regedit-key'); row.style.paddingLeft = (4 + depth * 16) + 'px'; row.tabIndex = 0;
        const hasChildren = Object.keys(node.children || {}).length > 0 || depth === 0;
        const toggle = el('span', 'regedit-toggle'); toggle.textContent = hasChildren ? '+' : '';
        const folder = el('span', 'regedit-folder');
        const label = el('span', 'regedit-label'); label.textContent = name;
        row.append(toggle, folder, label);
        const kids = el('div', 'regedit-kids'); kids.hidden = true;
        item.append(row, kids);
        let built = false;
        const expand = (open = kids.hidden) => {
            if (!hasChildren || node.locked) return;
            if (!built) { Object.entries(node.children).forEach(([childName, child]) => kids.appendChild(branch(childName, child, [...path, childName], depth + 1))); built = true; }
            kids.hidden = !open; toggle.textContent = open ? '−' : '+'; folder.classList.toggle('open', open);
        };
        toggle.addEventListener('click', event => { event.stopPropagation(); expand(); });
        row.addEventListener('click', () => { selectedLabel?.classList.remove('selected'); row.classList.add('selected'); selectedLabel = row; showValues(path, node); });
        row.addEventListener('dblclick', () => expand());
        row.addEventListener('keydown', event => {
            event.stopPropagation();
            if (event.key === 'ArrowRight') expand(true);
            if (event.key === 'ArrowLeft') expand(false);
            if (event.key === 'Enter') { row.click(); expand(); }
        });
        return item;
    }
    const root = el('div', 'regedit-key regedit-root'); root.textContent = 'My Computer';
    treePane.appendChild(root);
    Object.entries(registry).forEach(([name, node]) => treePane.appendChild(branch(name, node, [name], 1)));
    status.textContent = 'My Computer';

    return createWindow({ id: 'regedit', title: 'Registry Editor', width: 680, height: 440, iconType: 'regedit', content: body });
}
