/**
 * KnoxiaOS — apps/control-panel.js
 * Control Panel, settings windows and Display Properties.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

function openControlPanel() {
    const body = el('div');
    body.style.cssText = 'height:100%;display:flex;flex-direction:column;background:#f6f6f1;font-family:Tahoma;';
    const top = el('div');
    top.style.cssText = 'padding:12px 16px;background:linear-gradient(90deg,#2b63b8,#76a7e8);color:#fff;display:flex;align-items:center;';
    const heading = el('div'); heading.style.cssText = 'font-size:18px;font-weight:bold;'; heading.textContent = 'Control Panel';
    const viewToggle = el('button', 'xp-toolbar-btn'); viewToggle.style.marginLeft = 'auto'; viewToggle.textContent = 'Switch to Classic View';
    top.append(heading, viewToggle);
    const grid = el('div');
    grid.style.cssText = 'flex:1;padding:14px;display:grid;grid-template-columns:1fr 1fr;gap:9px;overflow:auto;';
    const applets = [
        // Polish round 4 (U5): one page for every KnoxiaOS switch
        ['KnoxiaOS Settings','Effects, sound, your Nibblo and other visitors, all in one place','knoxia_settings','control'],
        ['Appearance and Themes','Desktop backgrounds and visual appearance','display_properties','info'],
        ['Sounds and Audio Devices','Volume for music, ambience, effects and voices','sound_settings','wmp'],
        ['Mouse','UNDOCK pointer and look controls','mouse_settings','computer'],
        ['Date and Time','Clock display preferences','date_settings','info'],
        ['Accessibility Options','Motion and interface assistance','accessibility_settings','info'],
        ['System','Information about KnoxiaOS','sys_info','computer'],
        ['Add or Remove Programs','View installed KnoxiaOS software','programs_settings','folder'],
    ];
    let classic = false;
    applets.forEach(([name, description, id, icon]) => {
        const tile = el('button'); tile.className = 'control-panel-tile';
        tile.style.cssText = 'border:1px solid #c4d3e8;background:#fff;text-align:left;padding:10px;display:flex;gap:10px;cursor:pointer;border-radius:3px;';
        const ico = makeXPIcon(icon, 32);
        const copy = el('div');
        const label = el('div'); label.style.cssText = 'color:#164a9a;font-weight:bold;font-size:12px;'; label.textContent = name;
        const sub = el('div'); sub.className = 'cp-description'; sub.style.cssText = 'color:#555;font-size:10px;margin-top:3px;line-height:1.35;'; sub.textContent = description;
        copy.append(label, sub); tile.append(ico, copy);
        tile.addEventListener('click', () => launchApp(id));
        grid.appendChild(tile);
    });
    viewToggle.addEventListener('click', () => {
        classic = !classic;
        viewToggle.textContent = classic ? 'Switch to Category View' : 'Switch to Classic View';
        grid.style.gridTemplateColumns = classic ? '1fr' : '1fr 1fr';
        grid.querySelectorAll('.control-panel-tile').forEach(tile => {
            tile.style.padding = classic ? '6px 10px' : '10px';
            tile.querySelector('.cp-description').style.display = classic ? 'none' : 'block';
        });
    });
    body.append(top, grid);
    return createWindow({ id:'control_panel', title:'Control Panel', width:560, height:420, iconType:'control', content:body });
}

function makeSettingsWindow(id, title, rows) {
    const body = el('div');
    body.style.cssText = 'height:100%;background:#ece9d8;padding:14px;font:11px Tahoma;color:#222;';
    rows.forEach(row => body.appendChild(row));
    return createWindow({ id, title, width:420, height:300, iconType:'info', content:body });
}

function settingsCheck(label, key, fallback, help) {
    const row = el('label'); row.style.cssText = 'display:block;padding:9px;border-bottom:1px solid #c8c5bb;cursor:pointer;';
    const input = document.createElement('input'); input.type = 'checkbox'; input.checked = settingEnabled(key, fallback); input.style.marginRight = '8px';
    input.addEventListener('change', () => writeSetting(key, input.checked ? '1' : '0'));
    row.append(input, document.createTextNode(label));
    if (help) { const sub=el('div'); sub.style.cssText='margin:4px 0 0 23px;color:#666;font-size:10px;'; sub.textContent=help; row.appendChild(sub); }
    return row;
}

function settingsSlider(label, key, fallback, min, max) {
    const row = el('div'); row.style.cssText = 'padding:10px;border-bottom:1px solid #c8c5bb;';
    const text = el('div'); text.textContent = label; text.style.marginBottom='7px';
    const input = document.createElement('input'); input.type='range'; input.min=min; input.max=max; input.value=readSetting(key,String(fallback)); input.style.width='100%';
    input.addEventListener('input', () => writeSetting(key,input.value));
    row.append(text,input); return row;
}

function openSoundSettings() {
    return openKnoxiaSettings('Sound'); // polish round 4 (U5); the old window below is unused
}
function openSoundSettingsLegacy() {
    return makeSettingsWindow('sound_settings','Sounds and Audio Devices',[
        settingsCheck('Enable interface sounds','ui_sounds',true,'Window, menu, and button feedback.'),
        settingsSlider('KnoxiaOS ambience volume','os_ambience',28,0,60),
        settingsSlider('UNDOCK space ambience volume','space_ambience',18,0,50),
    ]);
}

function openMouseSettings() {
    return makeSettingsWindow('mouse_settings','Mouse Properties',[
        settingsSlider('UNDOCK look sensitivity','mouse_sensitivity',18,5,40),
        settingsCheck('Invert vertical look','invert_look',false,'Applies during free flight.'),
    ]);
}

function openDateSettings() {
    return makeSettingsWindow('date_settings','Date and Time Properties',[
        settingsCheck('Use a 24-hour clock','clock_24h',false),
        settingsCheck('Show the date in the taskbar','show_date',true),
    ]);
}

function applyAccessibilitySettings() {
    document.body.classList.toggle('knoxia-reduce-motion', settingEnabled('reduce_motion',PREFERS_REDUCED_MOTION));
    document.body.classList.toggle('knoxia-high-contrast', settingEnabled('high_contrast',false));
}

function openAccessibilitySettings() {
    return openKnoxiaSettings('Effects'); // polish round 4 (U5); the old window below is unused
}
function openAccessibilitySettingsLegacy() {
    const motion = settingsCheck('Reduce interface motion','reduce_motion',PREFERS_REDUCED_MOTION,'Minimizes KnoxiaOS window and menu animation.');
    const contrast = settingsCheck('Use high contrast','high_contrast',false,'Increases contrast inside KnoxiaOS.');
    // Read by World.prefs.reduceScares(); story moments check it before a jump scare or flash.
    const scares = settingsCheck('Reduce sudden scares','reduce_scares',false,'Tones down jump scares and flashing. Nothing in the story is hidden.');
    motion.querySelector('input').addEventListener('change',applyAccessibilitySettings);
    contrast.querySelector('input').addEventListener('change',applyAccessibilitySettings);
    return makeSettingsWindow('accessibility_settings','Accessibility Options',[motion,contrast,scares]);
}

function openProgramsSettings() {
    const rows = ['Knoxia Media Player','MSN Messenger','Internet Explorer','Minesweeper','Solitaire','Paint','Notepad'].map(name => {
        const row=el('div'); row.style.cssText='padding:9px;border-bottom:1px solid #c8c5bb;'; row.textContent=name + '   —   Installed'; return row;
    });
    return makeSettingsWindow('programs_settings','Add or Remove Programs',rows);
}

function openDisplayProperties() {
    const body = el('div');
    body.style.cssText = 'height:100%;display:flex;flex-direction:column;background:#ece9d8;padding:12px;font-family:Tahoma;';
    const title = el('div');
    title.style.cssText = 'font-size:11px;margin-bottom:8px;color:#222;';
    title.textContent = 'Choose a picture to use as your desktop background:';
    const choices = el('div');
    choices.style.cssText = 'display:flex;gap:12px;flex:1;';
    let selected = getSelectedWallpaper();
    const tiles = {};

    Object.entries(WALLPAPERS).forEach(([id, wallpaper]) => {
        const locked = id === 'night' && !readCachedFlag(RECOVERED_FRAGMENT_CACHE_KEY);
        const tile = el('button');
        tile.style.cssText = 'width:190px;height:145px;padding:5px;background:#fff;border:2px solid #999;cursor:' + (locked ? 'not-allowed' : 'pointer') + ';position:relative;';
        const preview = el('div');
        preview.style.cssText = `height:105px;background:url("${wallpaper.url}") center/cover;border:1px solid #555;filter:${locked ? 'grayscale(1) brightness(.35)' : 'none'};`;
        const label = el('div');
        label.style.cssText = 'font:11px Tahoma;color:#111;padding-top:7px;';
        label.textContent = locked ? wallpaper.label + ' (Locked)' : wallpaper.label;
        tile.append(preview, label);
        tile.addEventListener('click', () => {
            if (locked) return;
            selected = id;
            Object.entries(tiles).forEach(([key, value]) => { value.style.borderColor = key === selected ? '#245edb' : '#999'; });
        });
        choices.appendChild(tile);
        tiles[id] = tile;
    });
    if (tiles[selected]) tiles[selected].style.borderColor = '#245edb';

    const buttons = el('div');
    buttons.style.cssText = 'display:flex;justify-content:flex-end;gap:7px;margin-top:10px;';
    const apply = el('button', 'xp-toolbar-btn'); apply.textContent = 'Apply';
    const ok = el('button', 'xp-toolbar-btn'); ok.textContent = 'OK';
    buttons.append(apply, ok);
    body.append(title, choices, buttons);
    const winObj = createWindow({ id:'display_properties', title:'Display Properties', width:440, height:270, iconType:'computer', content:body });
    apply.addEventListener('click', () => applyDesktopWallpaper(selected));
    ok.addEventListener('click', () => { applyDesktopWallpaper(selected); closeWindow('display_properties'); });
    return winObj;
}

// ── Polish round 4 (U5): one settings page ────────────────────────────────
// Every KnoxiaOS-specific switch in one XP property sheet: Effects, Sound,
// Nibblo, Online. "Sounds and Audio Devices" and "Accessibility Options" open
// this sheet on their tab (their old small windows are kept as functions below
// but are no longer reached from the Control Panel).
function openKnoxiaSettings(tab = 'Effects') {
    const existing = windows.find(w => w.id === 'knoxia_settings');
    if (existing) { existing.selectTab?.(tab); return createWindow({ id: 'knoxia_settings' }); }
    const body = el('div', 'kxs');
    const tabsRow = el('div', 'tm-tabs');
    const panes = el('div', 'tm-panes');
    const paneFor = {};
    const section = (pane, title) => { const h = el('div', 'kxs-group'); h.textContent = title; pane.appendChild(h); };
    const check = (pane, label, key, fallback, help, onChange) => {
        const row = settingsCheck(label, key, fallback, help);
        row.classList.add('kxs-row');
        if (onChange) row.querySelector('input').addEventListener('change', onChange);
        pane.appendChild(row);
        return row;
    };
    if (tab === 'K-Bit' || tab === 'Pocket Friend') tab = 'Nibblo'; // old tab names
    ['Effects', 'Sound', 'Nibblo', 'Online'].forEach(name => {
        const b = el('button', 'tm-tab'); b.type = 'button'; b.textContent = name;
        b.addEventListener('click', () => select(name));
        tabsRow.appendChild(b);
        const p = el('div', 'tm-pane kxs-pane'); p.hidden = true; panes.appendChild(p); paneFor[name] = p;
    });
    function select(name) {
        tabsRow.querySelectorAll('.tm-tab').forEach(b => b.classList.toggle('active', b.textContent === name));
        Object.entries(paneFor).forEach(([n, p]) => { p.hidden = n !== name; });
    }

    const fx = paneFor['Effects'];
    section(fx, 'Desktop');
    check(fx, 'Living wallpaper', 'living_wallpaper', true, 'Bliss moves with the real Stockholm weather and time of day. Turn off for a still image (saves battery).',
        () => { if (typeof KnoxiaLiving !== 'undefined') KnoxiaLiving.sync(); });
    check(fx, 'Weather on the screen glass', 'weather_glass', true, 'Rain, snow and fog drawn over the monitor.',
        null); // os/weather.js listens for this setting itself
    check(fx, 'Screen glitches', 'crt_glitches', true, 'Rolling bars and tears on the old monitor as the story gets darker.');
    section(fx, 'Accessibility');
    check(fx, 'Reduce interface motion', 'reduce_motion', PREFERS_REDUCED_MOTION, 'Minimizes window, menu and wallpaper animation.', applyAccessibilitySettings);
    check(fx, 'Reduce sudden scares', 'reduce_scares', false, 'Tones down jump scares and flashing. Nothing in the story is hidden.');
    check(fx, 'Use high contrast', 'high_contrast', false, 'Increases contrast inside KnoxiaOS.', applyAccessibilitySettings);

    const snd = paneFor['Sound'];
    section(snd, 'Volume');
    const mixRow = el('div', 'kxs-row kxs-mix');
    MIX_CHANNELS.forEach(ch => {
        const line = el('label', 'kxs-mixline');
        const name = el('span'); name.textContent = ch.key === 'master' ? 'Master' : ch.label;
        const r = document.createElement('input'); r.type = 'range'; r.min = '0'; r.max = '100';
        r.value = String(Math.round(mixLevel(ch.key) * 100));
        r.addEventListener('input', () => setMix(ch.key, Number(r.value)));
        line.append(name, r); mixRow.appendChild(line);
    });
    snd.appendChild(mixRow);
    const adv = el('button', 'xp-button kxs-adv'); adv.type = 'button'; adv.textContent = 'Advanced...';
    adv.title = 'Open Volume Control'; adv.addEventListener('click', openVolumeControl);
    snd.appendChild(adv);
    section(snd, 'Sounds');
    check(snd, 'Interface sounds', 'ui_sounds', true, 'Window, menu and button feedback.');
    snd.appendChild(settingsSlider('Room ambience (KnoxiaOS)', 'os_ambience', 28, 0, 60));
    snd.appendChild(settingsSlider('Space ambience (UNDOCK)', 'space_ambience', 18, 0, 50));

    const kb = paneFor['Nibblo'];
    section(kb, 'Your Nibblo');
    check(kb, 'Quiet mode', 'pet_quiet', false, 'Your pet only talks when it needs something, when you click it, or when something important happens.');
    check(kb, 'Beeps', 'pet_beeps', true, 'The little handheld beeps and the blips while it talks.');
    const petButtons = el('div', 'kxs-row');
    const statusBtn = el('button', 'xp-button'); statusBtn.type = 'button'; statusBtn.textContent = 'Status...';
    statusBtn.addEventListener('click', () => { if (typeof KnoxiaPet !== 'undefined') KnoxiaPet.openStatus(); });
    const cornerBtn = el('button', 'xp-button'); cornerBtn.type = 'button'; cornerBtn.textContent = 'Move it back to the corner';
    cornerBtn.addEventListener('click', () => { try { localStorage.removeItem('knoxia_pet_pos'); } catch (e) {} window.dispatchEvent(new Event('resize')); });
    petButtons.append(statusBtn, cornerBtn); kb.appendChild(petButtons);

    const on = paneFor['Online'];
    section(on, 'Other visitors');
    check(on, "Show other visitors' cursors", 'live_cursors', true, 'People on the site at the same time appear as named cursors.',
        () => window.dispatchEvent(new CustomEvent('knoxia:live-cursors')));
    check(on, 'Tell me when someone logs on', 'logon_balloons', true, 'A balloon in the tray when a new visitor arrives.');
    const note = el('div', 'kxs-note');
    note.textContent = 'Your name is only shared with people who are online at the same time. It is saved in this browser.';
    on.appendChild(note);

    const actions = el('div', 'kxs-actions');
    const ok = el('button', 'xp-button is-default'); ok.type = 'button'; ok.textContent = 'OK';
    ok.addEventListener('click', () => closeWindow('knoxia_settings'));
    actions.appendChild(ok);
    body.append(tabsRow, panes, actions);
    const win = createWindow({ id: 'knoxia_settings', title: 'KnoxiaOS Settings', width: 440, height: 470, iconType: 'control', content: body, resizable: false });
    win.selectTab = select;
    select(paneFor[tab] ? tab : 'Effects');
    return win;
}
