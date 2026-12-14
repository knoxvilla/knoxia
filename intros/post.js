/**
 * KnoxiaOS — intros/post.js
 * "POST" intro (replaces the green terminal + neon emblem): a period-accurate
 * BIOS power-on self test, the single beep, then the boot screen.
 *
 * Story: `Primary Slave : SESSION_0317 ... not responding` is always there and
 * easy to miss. From Act 2 a quarantined A_DRIVE.IMG shows up too, and from
 * Act 3 the memory test stalls on a bad block for a moment.
 * Easter egg: pressing Delete during POST answers "SETUP is locked by the Administrator."
 */
'use strict';

KnoxiaIntros.post = {
    preview(done) {
        IntroKit.drawScreen(['KnoxBIOS v4.51PG', '', 'Memory Test :'], { color: '#bdbdbd' });
        setTimeout(() => { IntroKit.drawScreen(['KnoxBIOS v4.51PG', '', 'Memory Test : 524288K OK', '', 'Detecting IDE drives...'], { color: '#bdbdbd' }); }, 450);
        setTimeout(done, 950);
    },

    async enter(done) {
        const node = IntroKit.layer('kx-post', 'kx-post');
        const act = World.act();
        const { s } = IntroKit.stockholmDate();
        node.innerHTML = `
            <div class="kx-post-emblem"><b>K</b><span>KNOXIA<br>CERTIFIED</span></div>
            <pre class="kx-post-text"></pre>
            <div class="kx-post-foot"><div>Press <b>DEL</b> to enter SETUP, <b>F12</b> for Boot Menu</div>
            <div>${String(s.month).padStart(2, '0')}/${String(s.day).padStart(2, '0')}/${s.year}-i845-KNX-0317-00</div></div>`;
        const pre = node.querySelector('.kx-post-text');
        const line = text => { pre.textContent += text + '\n'; };
        let locked = false;
        const onKey = event => {
            if (event.key !== 'Delete' || locked) return;
            locked = true;
            const note = document.createElement('div'); note.className = 'kx-post-locked';
            note.textContent = 'SETUP is locked by the Administrator.';
            node.appendChild(note); IntroKit.tone(440, 220, { volume: 0.03 });
            setTimeout(() => note.remove(), 1800);
        };
        document.addEventListener('keydown', onKey);

        line('KnoxBIOS v4.51PG, Copyright (C) 1999-2004 Knoxia Corp.');
        line('KNOXIA-PC  BIOS Revision 1004');
        line('');
        await IntroKit.sleep(350);
        line('Main Processor : 2400MHz (133x18)');
        pre.textContent += 'Memory Testing : ';
        const memStart = pre.textContent;
        const total = 524288;
        for (let k = 0; k <= total; k += 16384) {
            pre.textContent = memStart + String(k).padStart(6, ' ') + 'K';
            if (act >= 3 && k === 311296) { pre.textContent += '  ?'; await IntroKit.sleep(700); }
            await IntroKit.sleep(28);
        }
        pre.textContent = memStart + `${total}K OK\n`;
        IntroKit.beep();
        line('');
        await IntroKit.sleep(300);
        const drives = [
            ['Primary Master   ', 'KNOXIA HDD 40GB  KX340016A'],
            ['Primary Slave    ', 'SESSION_0317 ... not responding'],
            ['Secondary Master ', 'CD-RW 52X/24X/52X'],
            ['Secondary Slave  ', act >= 2 ? 'A_DRIVE.IMG ... quarantined' : 'None'],
        ];
        line('Auto-Detecting IDE drives ...');
        for (const [label, value] of drives) {
            await IntroKit.sleep(label.startsWith('Primary Slave') ? 520 : 240);
            line(`${label}: ${value}`);
        }
        await IntroKit.sleep(700);
        pre.textContent = '';
        node.querySelector('.kx-post-emblem').remove();
        node.querySelector('.kx-post-foot').remove();
        line('Verifying DMI Pool Data ............');
        await IntroKit.sleep(500);
        line('Update Success');
        line('Boot from ATAPI CD-ROM : Failure ...');
        await IntroKit.sleep(380);
        line('Starting KnoxiaOS...');
        await IntroKit.sleep(450);
        document.removeEventListener('keydown', onKey);
        pre.remove();
        IntroKit.bootScreen(node);
        await IntroKit.sleep(2300);
        await IntroKit.handOff(node, done);
    },

    async shutdown() {
        const host = IntroKit.host();
        host.beginShutdownAudio();
        const node = IntroKit.layer('kx-post', 'kx-shutdown');
        node.style.opacity = '0';
        node.innerHTML = `<div class="kx-shutdown-band"></div><div class="kx-shutdown-mid">
            <div class="kx-boot-mark"><img class="kx-boot-logo" src="./brand/knoxiaos-mark.svg" alt=""><b>Knoxia</b><i>OS</i></div>
            <div class="kx-shutdown-text">KnoxiaOS is shutting down...</div></div><div class="kx-shutdown-band"></div>`;
        await IntroKit.fade(node, 1, 350);
        host.osLayer.style.display = 'none';
        await IntroKit.sleep(900);
        node.querySelector('.kx-shutdown-text').textContent = 'Saving your settings...';
        await IntroKit.sleep(1100);
        node.innerHTML = '';
        node.style.background = '#000';
        await IntroKit.sleep(450);
        IntroKit.remove(node); node.style.background = '';
        host.finishShutdownAtMonitor();
    },
};
