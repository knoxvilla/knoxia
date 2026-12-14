/**
 * KnoxiaOS — apps/recovered-viewers.js
 * Viewers for recovered images and signals.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

function openRecoveredImage(node) {
    const wrap = el('div');
    wrap.style.cssText = 'height:100%;display:flex;flex-direction:column;background:#111;';
    const meta = el('div');
    meta.style.cssText = 'padding:7px 10px;background:#ece9d8;border-bottom:1px solid #888;color:#222;font:11px Tahoma;';
    meta.textContent = 'Recovered from: ' + (node.source || 'UNKNOWN') + '  |  Buffer integrity: 63%';
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    canvas.style.cssText = 'width:100%;height:calc(100% - 66px);object-fit:contain;background:#000;';
    const footer = el('div');
    footer.style.cssText = 'height:36px;padding:6px 9px;background:#ece9d8;border-top:1px solid #888;display:flex;justify-content:flex-end;';
    const applyBtn = el('button', 'xp-toolbar-btn');
    applyBtn.textContent = 'Set as Desktop Background';
    applyBtn.addEventListener('click', () => applyDesktopWallpaper(node.wallpaperId || 'bliss'));
    footer.appendChild(applyBtn);
    wrap.append(meta, canvas, footer);

    const ctx = canvas.getContext('2d');
    const image = new Image();
    let imageReady = false;
    image.src = node.url;
    image.addEventListener('load', () => { imageReady = true; });
    let imageRAF = null;
    let lastDraw = 0;
    function draw(now) {
        imageRAF = requestAnimationFrame(draw);
        if (now - lastDraw < 110) return;
        lastDraw = now;
        if (imageReady) ctx.drawImage(image, 0, 0, 640, 360);
        else { ctx.fillStyle = '#245edb'; ctx.fillRect(0, 0, 640, 360); }
        for (let i = 0; i < 7; i++) {
            const y = Math.floor(Math.random() * 350);
            const height = 2 + Math.floor(Math.random() * 12);
            const shift = (Math.random() - 0.5) * 55;
            ctx.drawImage(canvas, 0, y, 640, height, shift, y, 640, height);
        }
        ctx.fillStyle = 'rgba(30,80,255,.08)';
        for (let y = 0; y < 360; y += 4) ctx.fillRect(0, y, 640, 1);
        ctx.fillStyle = 'rgba(0,0,0,.7)';
        ctx.fillRect(12, 324, 300, 24);
        ctx.fillStyle = '#b7d7ff';
        ctx.font = '12px Courier New';
        ctx.fillText('DISPLAY BUFFER 002 // RECOVERED', 22, 341);
    }
    imageRAF = requestAnimationFrame(draw);

    const winObj = createWindow({
        id:'recovered_image_' + (node.wallpaperId || '002'), title:(node.label || 'Picture') + ' - Picture Viewer',
        width:620, height:430, iconType:'info', content:wrap,
    });
    winObj.el.querySelector('.xp-btn-close').addEventListener('click', () => {
        if (imageRAF) cancelAnimationFrame(imageRAF);
    }, { once:true });
    return winObj;
}

function openRecoveredSignal(node) {
    const wrap = el('div');
    wrap.style.cssText = 'height:100%;display:flex;flex-direction:column;background:#050807;color:#7dffb0;font-family:"Courier New",monospace;';

    const readout = el('div');
    readout.style.cssText = 'padding:12px 14px;border-bottom:1px solid #1b5735;font-size:11px;line-height:1.55;letter-spacing:.08em;';
    readout.innerHTML = 'KNOXIA SIGNAL DECODER v1.0<br>SOURCE: ' + (node.source || 'UNKNOWN') + '<br>FILE: love u 4 life (demo 2024)<br>ACCESS: QUARANTINED';

    const scope = document.createElement('canvas');
    scope.width = 520;
    scope.height = 170;
    scope.style.cssText = 'width:100%;height:170px;display:block;background:#010302;';
    const scopeCtx = scope.getContext('2d');

    const controls = el('div');
    controls.style.cssText = 'display:flex;align-items:center;gap:8px;padding:10px 12px;border-top:1px solid #1b5735;';
    const play = el('button', 'xp-toolbar-btn'); play.textContent = 'PLAY';
    const stop = el('button', 'xp-toolbar-btn'); stop.textContent = 'STOP';
    const status = el('span');
    status.style.cssText = 'margin-left:auto;font-size:10px;color:#61bc84;';
    status.textContent = 'PACKET READY';
    controls.append(play, stop, status);
    wrap.append(readout, scope, controls);

    const player = new Audio(node.url);
    player.preload = 'metadata';
    player.volume = mixGain('music'); // polish round 4: mixer
    const onMix = () => { player.volume = mixGain('music'); };
    window.addEventListener('knoxia:mix', onMix);
    let scopeRAF = null;
    function drawScope() {
        scopeRAF = requestAnimationFrame(drawScope);
        const w = scope.width, h = scope.height;
        scopeCtx.fillStyle = '#010302';
        scopeCtx.fillRect(0, 0, w, h);
        scopeCtx.strokeStyle = 'rgba(60,180,105,.12)';
        scopeCtx.lineWidth = 1;
        for (let x = 0; x < w; x += 26) { scopeCtx.beginPath(); scopeCtx.moveTo(x, 0); scopeCtx.lineTo(x, h); scopeCtx.stroke(); }
        for (let y = 0; y < h; y += 17) { scopeCtx.beginPath(); scopeCtx.moveTo(0, y); scopeCtx.lineTo(w, y); scopeCtx.stroke(); }
        scopeCtx.strokeStyle = '#6cffaa';
        scopeCtx.shadowColor = '#36ff88';
        scopeCtx.shadowBlur = 7;
        scopeCtx.lineWidth = 1.5;
        scopeCtx.beginPath();
        const phase = player.currentTime * 3.8;
        for (let x = 0; x < w; x += 2) {
            const active = player.paused ? 0.12 : 1;
            const wave = Math.sin(x * 0.08 + phase * 6) * 13 + Math.sin(x * 0.23 - phase * 9) * 6;
            const noise = (Math.random() - 0.5) * 18;
            const y = h / 2 + (wave + noise) * active;
            if (x === 0) scopeCtx.moveTo(x, y); else scopeCtx.lineTo(x, y);
        }
        scopeCtx.stroke();
        scopeCtx.shadowBlur = 0;
        status.textContent = player.ended
            ? 'DECODE COMPLETE'
            : player.paused
                ? 'PACKET READY'
                : 'DECODING ' + fmtTime(player.currentTime) + ' / ' + fmtTime(player.duration);
    }
    drawScope();

    play.addEventListener('click', () => {
        if (player.ended) player.currentTime = 0;
        readout.innerHTML = 'KNOXIA SIGNAL DECODER v1.0<br>SOURCE: ' + (node.source || 'UNKNOWN') + '<br>FILE: love u 4 life (demo 2024)<br>ACCESS: LIBRARY COPY AUTHORIZED';
        unlockRecoveredTrack();
        player.play();
    });
    stop.addEventListener('click', () => {
        player.pause();
        player.currentTime = 0;
        status.textContent = 'PACKET READY';
    });
    const winObj = createWindow({
        id: 'recovered_signal_001', title: 'love u 4 life (demo 2024) - Signal Decoder',
        width: 520, height: 330, iconType: 'wmp', content: wrap,
    });
    winObj.el.querySelector('.xp-btn-close').addEventListener('click', () => {
        player.pause();
        if (scopeRAF) cancelAnimationFrame(scopeRAF);
    }, { once: true });
    return winObj;
}
