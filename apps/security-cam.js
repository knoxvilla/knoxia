/**
 * KnoxiaOS — apps/security-cam.js
 * CAM 01: a grainy night-vision webcam looking into a teenager's bedroom
 * (Ramsey's, 2004). It runs at 8 fps on purpose, like a cheap USB cam.
 *
 * What it shows depends on the story and the real world:
 *   - real Stockholm day/night: daylight or a streetlight through the window
 *   - real weather: rain streaks or snow on the window
 *   - the chair moves between visits, more often later in the story
 *   - the CRT on the desk: XP blue, or Sound Recorder after midnight in Act 3
 *   - a sticky note by the monitor carries a hint once you've been stuck a
 *     while (storyCamNote(), set by story/alive.js)
 *   - Act 3+, after midnight, rarely: somebody sitting in the chair
 *     (skipped with Reduce sudden scares)
 *   - after the ending: monitor off, chair pushed in, the note says "thank you"
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const CAM_STORE = 'knoxia_cam';
function openSecurityCam() {
    const existing = windows.find(w => w.id === 'security_cam');
    if (existing) { existing.minimized ? restoreWindow('security_cam') : focusWindow('security_cam'); return existing; }
    let store = { chair: 0, opens: 0 };
    try { store = Object.assign(store, JSON.parse(localStorage.getItem(CAM_STORE) || '{}')); } catch (error) {}
    store.opens++;
    const act = World.act(), done = World.flag('adminUnlocked');
    // the chair has moved since last time?
    if (!done && Math.random() < (act >= 3 ? 0.7 : act >= 2 ? 0.4 : 0.15)) store.chair = (store.chair + 1 + Math.floor(Math.random() * 2)) % 3;
    if (done) store.chair = 3;
    try { localStorage.setItem(CAM_STORE, JSON.stringify(store)); } catch (error) {}

    const body = el('div', 'cam');
    const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 240; canvas.className = 'cam-view';
    const bar = el('div', 'cam-bar');
    bar.innerHTML = '<span>Source: <b>USB Video Device</b></span><span class="cam-res">320 × 240 · 8 fps</span>';
    body.append(canvas, bar);
    const winObj = createWindow({ id: 'security_cam', title: 'CAM 01 - Live View', width: 500, height: 430, iconType: 'cam', content: body });
    const g = canvas.getContext('2d', { willReadFrequently: true });

    const midnight = World.isMidnightWindow() && !done;
    const night = World.isNight();
    const kindW = World.weather()?.kind;
    const visitor = !done && act >= 3 && midnight && !World.prefs.reduceScares() && Math.random() < 0.35;
    let visitorFrames = visitor ? 1 : 0;
    let frame = 0, raf = 0;
    const note = typeof storyCamNote === 'function' ? storyCamNote() : '';

    // ── the room, drawn once into a buffer ──
    const room = document.createElement('canvas'); room.width = 320; room.height = 240;
    const r = room.getContext('2d');
    const shade = v => `rgb(${v},${v},${v})`;
    const ambient = night ? 0.55 : 1;
    const L = v => shade(Math.round(v * ambient));
    // walls and floor (one-point perspective, cam in the top corner)
    r.fillStyle = L(92); r.fillRect(0, 0, 320, 240);
    r.fillStyle = L(118); r.beginPath(); r.moveTo(70, 30); r.lineTo(270, 30); r.lineTo(270, 160); r.lineTo(70, 160); r.fill(); // back wall
    r.fillStyle = L(78); r.beginPath(); r.moveTo(0, 0); r.lineTo(70, 30); r.lineTo(70, 160); r.lineTo(0, 240); r.fill();      // left wall
    r.fillStyle = L(70); r.beginPath(); r.moveTo(320, 0); r.lineTo(270, 30); r.lineTo(270, 160); r.lineTo(320, 240); r.fill();  // right wall
    r.fillStyle = L(56); r.beginPath(); r.moveTo(70, 160); r.lineTo(270, 160); r.lineTo(320, 240); r.lineTo(0, 240); r.fill(); // floor
    // window on the left wall
    const winLight = night ? 46 : 205;
    r.fillStyle = shade(winLight); r.beginPath(); r.moveTo(14, 40); r.lineTo(52, 52); r.lineTo(52, 112); r.lineTo(14, 116); r.fill();
    r.strokeStyle = L(40); r.lineWidth = 2; r.beginPath(); r.moveTo(33, 46); r.lineTo(33, 114); r.moveTo(14, 78); r.lineTo(52, 82); r.stroke();
    if (night) { r.fillStyle = 'rgba(255,255,255,.55)'; r.beginPath(); r.arc(24, 58, 2, 0, 7); r.fill(); } // streetlight
    // poster and a shelf with CDs on the back wall
    r.fillStyle = L(150); r.fillRect(96, 46, 40, 54); r.fillStyle = L(60); r.fillRect(102, 54, 28, 26); r.fillStyle = L(170); r.fillRect(102, 84, 28, 4);
    r.fillStyle = L(64); r.fillRect(150, 62, 52, 4);
    for (let i = 0; i < 9; i++) { r.fillStyle = L(90 + (i * 37) % 60); r.fillRect(152 + i * 5, 52, 4, 10); }
    // door, ajar at midnight in Act 3+
    r.fillStyle = L(84); r.fillRect(232, 64, 30, 96);
    if (midnight && act >= 3) { r.fillStyle = shade(14); r.fillRect(234, 66, 9, 94); }
    r.fillStyle = L(150); r.fillRect(254, 112, 3, 3);
    // bed along the left
    r.fillStyle = L(130); r.beginPath(); r.moveTo(0, 170); r.lineTo(60, 150); r.lineTo(110, 160); r.lineTo(46, 196); r.lineTo(0, 200); r.fill();
    r.fillStyle = L(150); r.beginPath(); r.moveTo(8, 168); r.lineTo(34, 160); r.lineTo(42, 166); r.lineTo(16, 176); r.fill();
    // desk on the right with the CRT
    r.fillStyle = L(98); r.beginPath(); r.moveTo(186, 128); r.lineTo(268, 128); r.lineTo(300, 150); r.lineTo(204, 152); r.fill();
    r.fillStyle = L(62); r.fillRect(204, 152, 6, 46); r.fillRect(292, 150, 6, 50);
    r.fillStyle = L(170); r.fillRect(214, 92, 44, 38); r.fillStyle = L(150); r.fillRect(222, 128, 28, 6);
    r.fillStyle = L(120); r.fillRect(214, 142, 32, 6); // keyboard
    r.fillStyle = L(60); r.fillRect(186, 116, 12, 12); r.fillRect(262, 112, 12, 16); // speakers
    // the note by the monitor
    r.fillStyle = shade(Math.round(220 * (night ? 0.8 : 1))); r.save(); r.translate(262, 88); r.rotate(0.06); r.fillRect(0, 0, 22, 20); r.restore();

    const chairSpots = [[232, 168, 1], [196, 186, 1.06], [262, 196, 1.12], [236, 158, 0.95]];
    function drawChair(x, y, k) {
        g.save(); g.translate(x, y); g.scale(k, k);
        g.fillStyle = shade(Math.round(40 * ambient + 6));
        g.fillRect(-16, -40, 32, 30);                 // back
        g.fillRect(-18, -10, 36, 9);                  // seat
        g.fillRect(-2, -1, 4, 16);                    // stem
        g.fillRect(-16, 14, 32, 3);                   // base
        g.restore();
    }
    function drawVisitor(x, y, k) {
        g.save(); g.translate(x, y); g.scale(k, k);
        g.fillStyle = 'rgba(8,8,8,.92)';
        g.beginPath(); g.ellipse(0, -52, 9, 11, 0, 0, 7); g.fill();   // head, turned to the screen
        g.beginPath(); g.moveTo(-14, -40); g.quadraticCurveTo(0, -46, 14, -40); g.lineTo(16, -6); g.lineTo(-16, -6); g.fill();
        g.restore();
    }

    function draw() {
        if (!winObj.el.isConnected) { cancelAnimationFrame(raf); return; }
        raf = requestAnimationFrame(draw);
        if (frame++ % 7) return; // ~8 fps
        g.drawImage(room, 0, 0);
        // monitor glow
        const t = performance.now() / 1000;
        if (!done) {
            const screen = midnight && act >= 3 ? 225 : 150;
            g.fillStyle = shade(screen + Math.round(Math.sin(t * 9) * 6)); g.fillRect(218, 96, 36, 28);
            if (midnight && act >= 3) { g.fillStyle = shade(70); g.fillRect(222, 106, 28, 6); }
            g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.ellipse(236, 140, 60, 26, 0, 0, 7); g.fill();
        } else { g.fillStyle = shade(22); g.fillRect(218, 96, 36, 28); }
        // weather on the window
        if (kindW === 'rain' || kindW === 'storm') { g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; for (let i = 0; i < 14; i++) { const x = 15 + Math.random() * 36, y = 44 + Math.random() * 64; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1, y + 6); g.stroke(); } }
        if (kindW === 'snow') { g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 10; i++) g.fillRect(15 + Math.random() * 36, 44 + Math.random() * 66, 1, 1); }
        if (kindW === 'storm' && Math.random() < 0.01) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, 320, 240); }
        // chair (and, rarely, him)
        const [cx, cy, ck] = chairSpots[store.chair];
        if (visitorFrames > 0 && visitorFrames < 40) { drawVisitor(cx, cy, ck); visitorFrames++; }
        drawChair(cx, cy, ck);
        // the note text
        g.save(); g.translate(263, 90); g.rotate(0.06);
        g.fillStyle = '#222'; g.font = 'bold 5px Tahoma, sans-serif';
        const text = done ? 'thank you' : note;
        if (text) text.split(' ').slice(0, 3).forEach((w, i) => g.fillText(w.slice(0, 9), 1, 6 + i * 6));
        g.restore();
        // camera: grain, scanlines, vignette, overlay text
        const img = g.getImageData(0, 0, 320, 240), d = img.data;
        for (let i = 0; i < d.length; i += 4) {
            const n = (Math.random() - 0.5) * 34, v = Math.min(255, Math.max(0, d[i] * 0.95 + n));
            d[i] = v * 0.86; d[i + 1] = v; d[i + 2] = v * 0.86; // greenish night vision
        }
        g.putImageData(img, 0, 0);
        g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 240; y += 2) g.fillRect(0, y, 320, 1);
        const vg = g.createRadialGradient(160, 120, 70, 160, 120, 210); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.65)');
        g.fillStyle = vg; g.fillRect(0, 0, 320, 240);
        g.fillStyle = '#e8ffe8'; g.font = '9px "Lucida Console", monospace';
        g.fillText('CAM 01  BEDROOM', 8, 14);
        if (Math.floor(t * 1.5) % 2) { g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(276, 11, 3, 0, 7); g.fill(); g.fillStyle = '#e8ffe8'; g.fillText('REC', 284, 14); }
        const s = World.stockholm();
        g.fillStyle = '#e8ffe8';
        g.fillText(`${String(s.day).padStart(2, '0')}-${String(s.month).padStart(2, '0')}-${s.year}  ${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}:${String(s.second).padStart(2, '0')}`, 160, 232);
        if (visitorFrames === 0 && visitor) visitorFrames = 1;
    }
    draw();
    return winObj;
}
