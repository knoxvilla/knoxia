/**
 * KnoxiaOS — apps/system-info.js
 * System Properties.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

function openSysInfo() {
    const body = el('div', 'sysinfo-body');
    const header = el('div', 'sysinfo-header');
    const logo = el('div'); logo.appendChild(makeXPIcon('info', 48));
    const info = el('div');
    const name = el('div', 'sysinfo-os-name'); name.textContent = 'KnoxiaOS';
    const ver  = el('div', 'sysinfo-os-version'); ver.textContent = `Version ${KNOXIA_BUILD.version} — Build ${KNOXIA_BUILD.build}`;
    info.append(name, ver);
    header.append(logo, info);
    body.appendChild(header);

    [
        ['System',    'Knoxia Machina™'],
        ['Processor', 'Ramsey Knox Creative Engine'],
        ['Memory',    'Unlimited Imagination'],
        ['Storage',   'My Music · My Documents'],
        ['Graphics',  'WebGL / Three.js'],
        ['Audio',     'Web Audio API'],
        ['Built by',  'Ramsey Knox'],
        ['Location',  'Stockholm, SE'],
    ].forEach(([label, value]) => {
        const row = el('div', 'sysinfo-row');
        const lbl = el('div', 'sysinfo-label'); lbl.textContent = label;
        const val = el('div', 'sysinfo-value'); val.textContent = value;
        row.append(lbl, val);
        body.appendChild(row);
    });

    // Divider
    const div = el('div'); div.style.cssText = 'height:1px;background:#d4d0c8;margin:8px 0;';
    body.appendChild(div);

    // Links row
    const linksRow = el('div'); linksRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;padding:2px 0;';
    [
        { label: '✦ TikTok',    url: 'https://tiktok.com/@ramseyknox',          color: '#000' },
        { label: '◎ Instagram', url: 'https://instagram.com/ramseyknox',        color: '#e1306c' },
    ].forEach(({ label, url, color }) => {
        const btn = el('button'); btn.textContent = label;
        btn.style.cssText = `
            height:22px;padding:0 10px;border-radius:2px;font-size:10px;
            font-family:Tahoma,sans-serif;cursor:pointer;
            background:${color};color:white;border:none;
            box-shadow:0 1px 3px rgba(0,0,0,0.3);
            transition:filter 0.15s;
        `;
        btn.addEventListener('mouseenter', () => btn.style.filter = 'brightness(1.15)');
        btn.addEventListener('mouseleave', () => btn.style.filter = '');
        btn.addEventListener('click', () => window.open(url, '_blank'));
        linksRow.appendChild(btn);
    });
    body.appendChild(linksRow);

    return createWindow({ id:'sys_info', title:'System Properties', width:380, height:360, iconType:'info', content:body });
}
