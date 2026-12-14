/**
 * KnoxiaOS — intros/remote.js
 * "Remote session" intro (replaces the blue object-loader / shell intro).
 * The visitor dials in to KNOXNET, opens a Remote Desktop connection to
 * KNOXIA-PC and logs on as Guest: a guest on someone else's machine.
 *
 * Story: from Act 3 the connection dialog notes that the Administrator is
 * already logged on (disconnected). Shutdown = the remote session ends.
 */
'use strict';

function remoteDialog(title, inner, extraClass = '') {
    const win = document.createElement('div');
    win.className = 'kx-rd-window ' + extraClass;
    win.innerHTML = `<div class="kx-rd-title"><span>${title}</span><i>✕</i></div><div class="kx-rd-body">${inner}</div>`;
    return win;
}
function remoteHandshake() {
    // DTMF dialing, the answer tone, and the screech of two modems agreeing on a speed.
    const dtmf = { 5: [770, 1336], 0: [941, 1336], 3: [697, 1477], 1: [697, 1209], 7: [852, 1209] };
    let at = 0.1;
    '5550317'.split('').forEach(digit => {
        dtmf[digit].forEach(f => IntroKit.tone(f, 90, { type: 'sine', volume: 0.018, at }));
        at += 0.13;
    });
    at += 0.35;
    IntroKit.tone(2100, 700, { type: 'sine', volume: 0.016, at });
    at += 0.8;
    for (let i = 0; i < 14; i++) IntroKit.tone(i % 2 ? 1270 : 1070, 60, { type: 'square', volume: 0.008, at: at + i * 0.06 });
    setTimeout(() => IntroKit.noise(900, { volume: 0.03, freq: 2200, q: 0.4 }), (at + 0.9) * 1000);
}

KnoxiaIntros.remote = {
    preview(done) {
        const host = IntroKit.host(); const c = host.screenCtx, w = host.screenCanvas.width, h = host.screenCanvas.height;
        c.fillStyle = '#1b2b44'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#ece9d8'; c.fillRect(150, 140, 200, 90);
        c.fillStyle = '#245edb'; c.fillRect(150, 140, 200, 16);
        c.fillStyle = '#fff'; c.font = 'bold 10px Tahoma'; c.fillText('Connecting KNOXNET...', 156, 152);
        c.fillStyle = '#000'; c.font = '10px Tahoma'; c.fillText('Dialing 555-0317...', 162, 190);
        host.markScreenDirty();
        setTimeout(done, 900);
    },

    async enter(done) {
        const node = IntroKit.layer('kx-remote', 'kx-remote');
        const act = World.act();
        const status = text => { const el = node.querySelector('[data-status]'); if (el) el.textContent = text; };

        // 1. Dial up
        const dial = remoteDialog('Connecting KNOXNET...', `<div class="kx-rd-row"><div class="kx-rd-icon kx-rd-modem"></div><div><b data-status>Dialing 555-0317...</b><small>Connecting through: Modem - Standard 56000 bps</small></div></div><div class="kx-rd-actions"><button>Cancel</button></div>`);
        node.appendChild(dial);
        remoteHandshake();
        await IntroKit.sleep(1500); status('Verifying username and password...');
        await IntroKit.sleep(1100); status('Registering your computer on the network...');
        await IntroKit.sleep(900);
        dial.remove();
        const balloon = document.createElement('div'); balloon.className = 'kx-rd-balloon';
        balloon.innerHTML = '<b>KNOXNET is now connected</b>Speed: 48.0 Kbps';
        node.appendChild(balloon);
        await IntroKit.sleep(900);
        balloon.remove();

        // 2. Remote Desktop Connection
        const rdc = remoteDialog('Remote Desktop Connection', `<div class="kx-rd-banner"><span>Remote Desktop</span><b>Connection</b></div>
            <div class="kx-rd-form"><label>Computer:</label><div class="kx-rd-field">KNOXIA-PC</div></div>
            <div class="kx-rd-progress"><i></i></div><div class="kx-rd-status" data-status>Initiating remote connection...</div>
            ${act >= 3 ? '<div class="kx-rd-note">Note: Administrator is already logged on to KNOXIA-PC (session 0317, disconnected).</div>' : ''}`, 'kx-rd-wide');
        node.appendChild(rdc);
        IntroKit.tone(660, 50, { volume: 0.012 });
        await IntroKit.sleep(900); status('Securing remote connection...');
        await IntroKit.sleep(act >= 3 ? 1500 : 800);
        rdc.remove();

        // 3. Log on as Guest (types itself)
        const logon = remoteDialog('Log On to KnoxiaOS', `<div class="kx-rd-banner kx-rd-banner-xp"><span>Knoxia</span><b>OS</b></div>
            <div class="kx-rd-form"><label>User name:</label><div class="kx-rd-field" data-user></div></div>
            <div class="kx-rd-form"><label>Password:</label><div class="kx-rd-field" data-pass></div></div>
            <div class="kx-rd-form"><label>Log on to:</label><div class="kx-rd-field">KNOXIA-PC (this computer)</div></div>
            <div class="kx-rd-actions"><button data-ok>OK</button><button>Cancel</button></div>`, 'kx-rd-wide');
        node.appendChild(logon);
        const user = logon.querySelector('[data-user]'), pass = logon.querySelector('[data-pass]');
        for (const ch of 'guest') { user.textContent += ch; IntroKit.tone(1800, 12, { volume: 0.006 }); await IntroKit.sleep(110); }
        await IntroKit.sleep(200);
        for (let i = 0; i < 5; i++) { pass.textContent += '•'; IntroKit.tone(1800, 12, { volume: 0.006 }); await IntroKit.sleep(90); }
        await IntroKit.sleep(260);
        logon.querySelector('[data-ok]').classList.add('is-pressed');
        await IntroKit.sleep(320);
        logon.remove();

        // 4. The remote machine's Welcome screen applies Guest's settings
        const welcome = IntroKit.welcomeScreen(node, { users: [] });
        IntroKit.welcomeStatus(welcome, 'Applying your personal settings...');
        IntroKit.tone(523, 120, { type: 'sine', volume: 0.015 });
        await IntroKit.sleep(1500);
        // 5. The desktop paints in over the slow line: blocks, low quality, then sharp
        const host2 = IntroKit.host();
        host2.prepareOSForArrival();
        if (host2.bootSound.buffer && !host2.bootSound.isPlaying) host2.bootSound.play();
        welcome.remove();
        node.style.background = 'transparent';
        const bar = document.createElement('div'); bar.className = 'kx-rd-bar';
        bar.innerHTML = '<span class="kx-rd-pin">📌</span><b>KNOXIA-PC</b><span class="kx-rd-bar-btns">_ ▫ ✕</span>';
        document.body.appendChild(bar);
        await IntroKit.paintIn(node, 2300);
        IntroKit.remove(node); node.style.background = '';
        setTimeout(() => bar.classList.add('is-hidden'), 1400);
        setTimeout(() => bar.remove(), 2200);
        done();
    },

    async shutdown() {
        const host = IntroKit.host();
        host.beginShutdownAudio();
        const node = IntroKit.layer('kx-remote', 'kx-remote kx-remote-end');
        node.style.background = 'transparent';
        host.osLayer.style.transition = 'filter .4s ease';
        host.osLayer.style.filter = 'grayscale(1) brightness(.55)';
        const dlg = remoteDialog('Remote Desktop Connection', '<div class="kx-rd-row"><div class="kx-rd-icon kx-rd-modem"></div><div><b>Disconnecting from KNOXIA-PC...</b></div></div>');
        node.appendChild(dlg);
        await IntroKit.sleep(1100);
        dlg.remove();
        const ended = remoteDialog('Remote Desktop Disconnected', '<div class="kx-rd-row"><div class="kx-rd-icon kx-rd-info">i</div><div>Your remote session has ended.<br>The connection was closed by the remote computer.</div></div><div class="kx-rd-actions"><button data-ok>OK</button></div>');
        node.appendChild(ended);
        await IntroKit.sleep(1300);
        ended.querySelector('[data-ok]').classList.add('is-pressed');
        IntroKit.tone(520, 60, { volume: 0.02 });
        await IntroKit.sleep(250);
        host.osLayer.style.transition = '';
        host.osLayer.style.display = 'none';
        node.style.background = '#000';
        ended.remove();
        await IntroKit.sleep(350);
        IntroKit.remove(node); node.style.background = '';
        host.finishShutdownAtMonitor();
    },
};
