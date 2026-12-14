/**
 * KnoxiaOS — intros/safe-mode.js
 * Second half of the crash intro (main.js startCrashRecoveryFailure hands over
 * here after the BSOD): the real-feeling "did not start successfully" text menu.
 *
 * It's interactive: ↑/↓ and Enter, or it starts normally after 5 seconds.
 *   Safe Mode / with Networking → the desktop gets "Safe Mode" in its corners
 *   Safe Mode with Command Prompt → same, and Command Prompt opens
 *   Last Known Good Configuration → from Act 3 it's dated 17/03/2004 23:47 and refuses
 */
'use strict';

KnoxiaIntros.safeMode = {
    run(done) {
        const node = IntroKit.layer('kx-safemode', 'kx-safemode');
        window._knoxiaIntroBusy = true; // holds back first-run setup (os/first-run.js)
        const act = World.act();
        const items = [
            { label: 'Safe Mode', mode: 'safe' },
            { label: 'Safe Mode with Networking', mode: 'safe' },
            { label: 'Safe Mode with Command Prompt', mode: 'cmd' },
            null,
            { label: 'Enable Boot Logging', mode: 'normal' },
            { label: 'Last Known Good Configuration (your most recent settings that worked)', mode: 'lkg' },
            null,
            { label: 'Start KnoxiaOS Normally', mode: 'normal' },
        ];
        if (act >= 3) items[5] = { label: 'Last Known Good Configuration (17/03/2004 23:47)', mode: 'lkg', disabled: true };
        node.innerHTML = `<pre class="kx-sm-top"></pre><div class="kx-sm-list" role="listbox" aria-label="Startup options"></div><pre class="kx-sm-bottom"></pre>`;
        node.querySelector('.kx-sm-top').textContent =
            'We apologize for the inconvenience, but KnoxiaOS did not start successfully. A\n' +
            'recent hardware or software change might have caused this.\n\n' +
            'If your computer stopped responding, restarted unexpectedly, or was\n' +
            'automatically shut down to protect your files and folders, choose Last Known\n' +
            'Good Configuration to revert to the most recent settings that worked.\n\n' +
            'If a previous startup attempt was interrupted due to a power failure or because\n' +
            'the Power or Reset button was pressed, or if you aren\'t sure what caused the\n' +
            'problem, choose Start KnoxiaOS Normally.\n';
        const list = node.querySelector('.kx-sm-list');
        const rows = items.map(item => {
            const row = document.createElement('div');
            if (!item) { row.className = 'kx-sm-gap'; list.appendChild(row); return null; }
            row.className = 'kx-sm-item' + (item.disabled ? ' is-disabled' : '');
            row.textContent = item.label; row.setAttribute('role', 'option');
            list.appendChild(row); return row;
        });
        const selectable = items.map((item, i) => item ? i : -1).filter(i => i >= 0);
        let selected = items.length - 1;
        const bottom = node.querySelector('.kx-sm-bottom');
        let seconds = 5, finished = false;
        const render = () => {
            rows.forEach((row, i) => row && row.classList.toggle('is-selected', i === selected));
            bottom.textContent = `Seconds until KnoxiaOS starts: ${seconds}\nUse the up and down arrow keys to move the highlight to your choice.`;
        };
        render();
        const timer = setInterval(() => { seconds -= 1; render(); if (seconds <= 0) choose(); }, 1000 * IntroKit.speed());
        const onKey = event => {
            if (finished) return;
            const pos = selectable.indexOf(selected);
            if (event.key === 'ArrowDown') { event.preventDefault(); selected = selectable[Math.min(selectable.length - 1, pos + 1)]; stopCountdown(); render(); IntroKit.tone(900, 30, { volume: 0.01 }); }
            if (event.key === 'ArrowUp') { event.preventDefault(); selected = selectable[Math.max(0, pos - 1)]; stopCountdown(); render(); IntroKit.tone(900, 30, { volume: 0.01 }); }
            if (event.key === 'Enter') { event.preventDefault(); choose(); }
        };
        const stopCountdown = () => { clearInterval(timer); bottom.dataset.paused = '1'; seconds = '—'; };
        rows.forEach((row, i) => row && row.addEventListener('click', () => { selected = i; stopCountdown(); render(); choose(); }));
        document.addEventListener('keydown', onKey);

        async function choose() {
            const item = items[selected];
            if (item.disabled) {
                IntroKit.tone(220, 260, { volume: 0.04 });
                bottom.textContent = 'The selected configuration is still in use by another user.\nUse the up and down arrow keys to move the highlight to your choice.';
                return;
            }
            finished = true; clearInterval(timer); document.removeEventListener('keydown', onKey);
            node.innerHTML = '';
            const safe = item.mode === 'safe' || item.mode === 'cmd';
            if (safe) {
                const pre = document.createElement('pre'); pre.className = 'kx-sm-loading'; node.appendChild(pre);
                for (const file of ['multi(0)disk(0)rdisk(0)partition(1)\\WINDOWS\\system32\\ntoskrnl.exe', '...\\system32\\hal.dll', '...\\system32\\KDCOM.DLL', '...\\system32\\BOOTVID.dll', '...\\system32\\DRIVERS\\kbit.sys', '...\\system32\\DRIVERS\\knox01.sys', '...\\system32\\Drivers\\ghost.sys']) {
                    pre.textContent += file + '\n'; await IntroKit.sleep(140);
                }
                await IntroKit.sleep(300);
                node.innerHTML = '';
            }
            IntroKit.bootScreen(node, { caption: safe ? 'Safe Mode' : '' });
            await IntroKit.sleep(1900);
            await IntroKit.handOff(node, () => {
                window._knoxiaIntroBusy = false;
                if (safe) applySafeModeDesktop(item.mode === 'cmd');
                done();
            });
        }
    },
};

function applySafeModeDesktop(openCmd) {
    const os = document.getElementById('os-layer');
    if (!os) return;
    os.classList.add('kx-safemode-desktop');
    ['tl', 'tr', 'bl', 'br'].forEach(pos => {
        const label = document.createElement('div'); label.className = `kx-safemode-label kx-sm-${pos}`; label.textContent = 'Safe Mode';
        os.appendChild(label);
    });
    if (openCmd) setTimeout(() => { if (typeof launchApp === 'function') launchApp('command_prompt'); }, 1200);
}
window.addEventListener('knoxiaos:shutdown', () => {
    document.getElementById('os-layer')?.classList.remove('kx-safemode-desktop');
    document.querySelectorAll('.kx-safemode-label').forEach(label => label.remove());
});
