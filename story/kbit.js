/**
 * KnoxiaOS — story/kbit.js
 * K-Bit, the "friendship assistant" (Story Bible: K-Bit redesign, v2).
 *
 * LOOK: an early-2000s desktop helper, a soft lilac "bit" with big shiny eyes,
 * rosy cheeks, white gloves and a star on his antenna, drawn in code at full
 * resolution. As the story advances he corrupts (a corrupted-mascot horror
 * style; an original character, not based on any existing one):
 *   corruption 0    (act 1)  cute and helpful
 *   corruption 0.3  (act 2)  smile a little too wide, eyes linger; very rare
 *                            single-frame flashes of his true face
 *   corruption 0.7  (act 3)  hollow black eyes with red pinpoint pupils, black
 *                            tears, a grin full of teeth, bruised colours,
 *                            static and colour split; sometimes flickers back
 *                            to cute for one frame
 *   corruption 1    (act 4+) the full monster (used by the removal scene)
 * Flashes and the close-up are skipped with Reduce sudden scares.
 *
 * BEHAVIOUR (unchanged from v1): freezes and stares when the cursor is near,
 * only relocates when unobserved, ducks out while UNKNOWN CONTACT's window is
 * open, comments by act, right-click for Hide / Mute / About.
 * v2 fixes: he is kept inside the visible desktop (re-checked on resize and
 * after every move), and he stops talking the moment the desktop goes away.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const KBIT_STORE = 'knoxia_kbit';
const KBIT_W = 160, KBIT_H = 190;   // logical drawing units
const KBIT_RES = 3;                 // internal supersampling
const KBIT_CSS_W = 124;             // on-screen width in CSS px

const KBitLegacy = (() => {
    let store = { muted: false, seen: {}, spot: 0 };
    try { store = Object.assign(store, JSON.parse(localStorage.getItem(KBIT_STORE) || '{}')); } catch (error) {}
    const save = () => { try { localStorage.setItem(KBIT_STORE, JSON.stringify(store)); } catch (error) {} };

    let root = null, canvas = null, ctx = null, balloon = null;
    let visible = false, hiddenThisVisit = false, ducked = false;
    let frame = 0, timer = null, blinkFrames = 0, nextBlink = 0, talking = false, talkUntil = 0;
    let waveUntil = 0, flashFrames = 0, cuteFlicker = 0, closeupFrames = 0, tilt = 0, targetTilt = 0;
    let lookedAt = false, lastLookedAt = 0, lastMoved = Date.now();
    let mouse = { x: -9999, y: -9999 };
    let lastSpokeAt = 0, regeditClosedOnce = false, forcedCorruption = null;
    let drawRes = KBIT_RES; // drawInto() renders him bigger for the Act 4 removal scene

    const osVisible = () => {
        const os = document.getElementById('os-layer');
        return !!os && os.style.display !== 'none' && getComputedStyle(os).display !== 'none';
    };
    const corruptionForAct = act => act >= 4 ? 1 : act >= 3 ? 0.7 : act >= 2 ? 0.3 : 0;
    const corruption = () => forcedCorruption ?? corruptionForAct(World.act());

    // ── Positioning (always inside the visible desktop) ────────────────
    const SPOTS = [
        { right: 28, bottom: 52 }, { left: 120, bottom: 52 }, { right: 28, top: 70 },
        { left: '46%', bottom: 52 }, { right: 220, bottom: 52 }, { right: 28, top: '38%' },
    ];
    // Everything is worked out in the desktop's own layout pixels (clientWidth /
    // clientHeight, offsetLeft / offsetTop), which don't change while the desktop
    // is scaled or animating, and he is only ever positioned with left/top.
    const KBIT_MARGIN = 8;
    function deskSize() {
        const desk = document.getElementById('desktop');
        if (!desk || !desk.clientWidth) return null;
        return { w: Math.min(desk.clientWidth, window.innerWidth), h: Math.min(desk.clientHeight, window.innerHeight) };
    }
    function kbitSize() { return { w: root.offsetWidth || KBIT_CSS_W, h: root.offsetHeight || Math.round(KBIT_CSS_W * KBIT_H / KBIT_W) }; }
    function spotToXY(spot, d, k) {
        const val = (v, total) => typeof v === 'string' && v.endsWith('%') ? total * parseFloat(v) / 100 : Number(v);
        const x = spot.left !== undefined ? val(spot.left, d.w) : d.w - val(spot.right, d.w) - k.w;
        const y = spot.top !== undefined ? val(spot.top, d.h) : d.h - val(spot.bottom, d.h) - k.h;
        return { x, y };
    }
    function setXY(x, y) {
        const d = deskSize(); if (!d || !root) return;
        const k = kbitSize();
        x = Math.max(KBIT_MARGIN, Math.min(x, d.w - k.w - KBIT_MARGIN));
        y = Math.max(KBIT_MARGIN, Math.min(y, d.h - k.h - KBIT_MARGIN));
        root.style.right = root.style.bottom = '';
        root.style.left = Math.round(x) + 'px'; root.style.top = Math.round(y) + 'px';
    }
    let placing = false;
    function place(index) {
        if (!root || placing) return;
        placing = true;
        store.spot = index % SPOTS.length; save();
        const d = deskSize();
        if (d) { const { x, y } = spotToXY(SPOTS[store.spot], d, kbitSize()); setXY(x, y); }
        positionBalloon();
        placing = false;
    }
    function clampIntoView() {
        if (!root || root.classList.contains('kbit-hijack-center')) return;
        const d = deskSize(); if (!d) return;
        const k = kbitSize();
        const x = root.offsetLeft, y = root.offsetTop;
        const inside = x >= KBIT_MARGIN && y >= KBIT_MARGIN && x + k.w <= d.w - KBIT_MARGIN && y + k.h <= d.h - KBIT_MARGIN;
        // Mostly or fully off screen (or never positioned): back to his spot.
        // Just a little over the edge: nudge him in.
        const away = !root.style.left || x + k.w / 2 < 0 || y + k.h / 2 < 0 || x + k.w / 2 > d.w || y + k.h / 2 > d.h;
        if (away) place(store.spot || 0);
        else if (!inside) setXY(x, y);
    }
    window.addEventListener('resize', () => { clampIntoView(); positionBalloon(); });

    // Polish B5/B12: he steps aside instead of sitting on open windows or on
    // tray balloons. Every 1.5 s: if a visible window (or a balloon) covers a
    // good part of him, he moves to the spot with the least overlap.
    function overlapArea(a, b) {
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        return w > 0 && h > 0 ? w * h : 0;
    }
    function obstacles() {
        return [...document.querySelectorAll('#os-layer .xp-window, #desktop .xp-balloon, #os-layer .printout')]
            .filter(n => n.offsetParent !== null && getComputedStyle(n).display !== 'none' && !n.classList.contains('minimized'))
            .map(n => n.getBoundingClientRect());
    }
    function stepAside() {
        if (!visible || !root || root.classList.contains('kbit-hijack-center')) return;
        if (!settingEnabled('kbit_avoid_windows', true) && !document.querySelector('#desktop .xp-balloon')) return; // polish round 4 (U7)
        const me = root.getBoundingClientRect(), area = me.width * me.height;
        const blocks = obstacles();
        const covered = blocks.reduce((sum, r) => sum + overlapArea(me, r), 0);
        if (covered < area * 0.25) return;
        const d = deskSize(); if (!d) return;
        const desk = document.getElementById('desktop').getBoundingClientRect(), k = kbitSize();
        let best = store.spot, bestCover = covered;
        SPOTS.forEach((spot, i) => {
            const { x, y } = spotToXY(spot, d, k);
            const r = { left: desk.left + x, top: desk.top + y, right: desk.left + x + k.w, bottom: desk.top + y + k.h };
            const c = blocks.reduce((sum, b) => sum + overlapArea(r, b), 0);
            if (c < bestCover) { best = i; bestCover = c; }
        });
        if (best !== store.spot) { place(best); lastMoved = Date.now(); }
    }
    setInterval(() => { if (visible && root && !root.classList.contains('kbit-hijack-center')) { if (!root.style.left || !kbitOnScreen()) place(store.spot || 0); } stepAside(); }, 1500); // self-heal: back to his spot if he ever ends up off screen
    // Coming back to the tab: draw him and make sure he and his bubble are on screen.
    document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && root) { place(store.spot || 0); try { tick(); } catch (e) {} } });
    window.addEventListener('knoxia:balloon', () => setTimeout(stepAside, 50));

    function build() {
        root = el('div', 'kbit');
        root.setAttribute('aria-label', 'K-Bit, your friendship assistant');
        root.setAttribute('role', 'img');
        canvas = document.createElement('canvas');
        canvas.width = KBIT_W * KBIT_RES; canvas.height = KBIT_H * KBIT_RES;
        canvas.style.width = KBIT_CSS_W + 'px'; canvas.style.height = Math.round(KBIT_CSS_W * KBIT_H / KBIT_W) + 'px';
        ctx = canvas.getContext('2d', { willReadFrequently: true });
        root.appendChild(canvas);
        (document.getElementById('desktop') || document.body).appendChild(root);
        root.addEventListener('click', event => { event.stopPropagation(); say(pickLine('poke')); });
        root.addEventListener('contextmenu', event => {
            event.preventDefault(); event.stopPropagation();
            const desk = document.getElementById('desktop').getBoundingClientRect();
            buildContextMenu([
                { label: 'Hide', icon: '', action: () => hide(true) },
                { label: store.muted ? 'Unmute voice' : 'Mute voice', icon: '', action: () => { store.muted = !store.muted; save(); if (store.muted) stopVoice(); } },
                { label: settingEnabled('kbit_quiet', false) ? 'Talk more' : 'Quiet mode', icon: '', action: () => writeSetting('kbit_quiet', settingEnabled('kbit_quiet', false) ? '0' : '1') },
                null,
                { label: 'About K-Bit...', icon: '', action: aboutBox },
            ], event.clientX - desk.left, event.clientY - desk.top);
        });
        place(store.spot || 0);
    }

    // ── Drawing ─────────────────────────────────────────────────────────
    const mix = (a, b, t) => a + (b - a) * t;
    const mixColor = (c1, c2, t) => {
        const p = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
        const a = p(c1), b = p(c2);
        return `rgb(${Math.round(mix(a[0], b[0], t))},${Math.round(mix(a[1], b[1], t))},${Math.round(mix(a[2], b[2], t))})`;
    };
    function roundRect(g, x, y, w, h, r) {
        g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
        g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    }
    function glove(g, x, y, angle, c, t) {
        g.save(); g.translate(x, y); g.rotate(angle);
        g.fillStyle = mixColor('#ffffff', '#cfc6c0', c); g.strokeStyle = '#3a2f55'; g.lineWidth = 2.2;
        g.beginPath(); g.ellipse(0, 0, 13, 11.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();       // palm
        g.beginPath(); g.ellipse(-9, -7, 5, 6, -0.6, 0, Math.PI * 2); g.fill(); g.stroke();       // thumb
        g.beginPath(); roundRect(g, 6, -6, 9, 12, 4); g.fill(); g.stroke();                       // cuff
        g.strokeStyle = 'rgba(58,47,85,.45)'; g.lineWidth = 1.2;
        [[-3, 2], [2, 3]].forEach(([dx]) => { g.beginPath(); g.moveTo(dx - 4, 6); g.lineTo(dx - 1, 10); g.stroke(); });
        if (c > 0.5) { // stains
            g.fillStyle = `rgba(70,8,12,${(c - 0.5) * 1.4})`;
            g.beginPath(); g.ellipse(-3, 3, 6, 4, 0.4, 0, Math.PI * 2); g.fill();
            g.beginPath(); g.ellipse(5, -4, 3, 5, -0.3, 0, Math.PI * 2); g.fill();
        }
        g.restore();
    }

    function drawKbit(c, t, look) {
        const g = ctx; const S = drawRes;
        g.setTransform(S, 0, 0, S, 0, 0);
        g.clearRect(0, 0, KBIT_W, KBIT_H);
        const frozen = lookedAt;
        const float = frozen ? 0 : Math.sin(t * 0.55) * 3;
        const cx = 80, cy = 88 + float;
        // shadow on the desktop
        g.fillStyle = `rgba(0,0,0,${0.18 + c * 0.12})`;
        g.beginPath(); g.ellipse(80, 160, 34 - float, 5, 0, 0, Math.PI * 2); g.fill();

        g.save();
        g.translate(cx, cy); g.rotate(tilt); g.translate(-cx, -cy);

        // antenna with a star
        const sway = frozen ? 0 : Math.sin(t * 0.8) * 4;
        g.strokeStyle = '#3a2f55'; g.lineWidth = 2.2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(cx, cy - 52); g.quadraticCurveTo(cx + sway * 0.4, cy - 64, cx + sway, cy - 74); g.stroke();
        const starOn = c < 0.6 || (t % 7 > 1);
        g.fillStyle = starOn ? mixColor('#ffd54a', '#7a1a1a', c) : '#2a1414';
        g.save(); g.translate(cx + sway, cy - 78); g.rotate(c > 0.6 ? 0.5 : 0);
        g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 4 : 9; const a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
        g.fill(); g.strokeStyle = '#3a2f55'; g.lineWidth = 1.6; g.stroke();
        if (c > 0.6) { g.strokeStyle = '#1a0a0a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-2, -6); g.lineTo(1, 0); g.lineTo(-1, 5); g.stroke(); }
        g.restore();

        // body: a soft lilac "bit"
        const top = mixColor('#f6efff', '#8d8796', c), midC = mixColor('#c9b4f2', '#5b4a6e', c), bot = mixColor('#9a7fd8', '#2e2236', c);
        const grad = g.createLinearGradient(0, cy - 55, 0, cy + 55);
        grad.addColorStop(0, top); grad.addColorStop(0.45, midC); grad.addColorStop(1, bot);
        g.fillStyle = grad; g.strokeStyle = '#3a2f55'; g.lineWidth = 2.6;
        roundRect(g, cx - 56, cy - 54, 112, 108, 40); g.fill(); g.stroke();
        // gloss
        g.fillStyle = `rgba(255,255,255,${0.55 - c * 0.4})`;
        g.beginPath(); g.ellipse(cx - 24, cy - 36, 22, 11, -0.35, 0, Math.PI * 2); g.fill();
        // grime/static on the body as he corrupts
        if (c > 0.25) {
            for (let i = 0; i < 26 * c; i++) {
                const px = cx - 50 + ((i * 37 + t * 13) % 100), py = cy - 46 + ((i * 53 + t * 7) % 92);
                g.fillStyle = `rgba(20,10,25,${0.08 + c * 0.12})`; g.fillRect(px, py, 2 + (i % 3), 1);
            }
        }
        // cracks spreading across the plastic
        if (c >= 0.7) {
            g.strokeStyle = `rgba(15,5,12,${0.35 + (c - 0.7) * 1.5})`; g.lineWidth = 1.3;
            g.beginPath(); g.moveTo(cx + 30, cy - 52); g.lineTo(cx + 24, cy - 38); g.lineTo(cx + 31, cy - 30); g.lineTo(cx + 22, cy - 18); g.stroke();
            g.beginPath(); g.moveTo(cx - 54, cy + 10); g.lineTo(cx - 44, cy + 14); g.lineTo(cx - 47, cy + 24); g.stroke();
            if (c >= 0.95) { g.beginPath(); g.moveTo(cx - 10, cy + 54); g.lineTo(cx - 6, cy + 44); g.lineTo(cx - 12, cy + 38); g.stroke(); }
        }
        // chest badge
        g.fillStyle = mixColor('#ffffff', '#b9b0a8', c); g.strokeStyle = '#3a2f55'; g.lineWidth = 1.6;
        g.beginPath(); g.arc(cx, cy + 34, 9, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = mixColor('#7b5cd6', '#5a1a1a', c); g.font = 'bold 12px Tahoma, sans-serif'; g.textAlign = 'center'; g.fillText('K', cx, cy + 38.5);

        // cheeks
        g.fillStyle = c < 0.5 ? `rgba(255,120,150,${0.45 - c * 0.5})` : `rgba(90,10,14,${(c - 0.4) * 0.6})`;
        g.beginPath(); g.ellipse(cx - 34, cy + 6, 9, 5, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(cx + 34, cy + 6, 9, 5, 0, 0, Math.PI * 2); g.fill();

        drawEyes(g, cx, cy - 14, c, look);
        drawMouth(g, cx, cy + 14, c, t);

        // floating gloves (the left one waves when greeting)
        const waving = Date.now() < waveUntil;
        glove(g, cx - 66, cy + 16 + (frozen ? 0 : Math.sin(t * 0.55 + 1) * 3), 0.25, c, t);
        glove(g, cx + 66, cy + (waving ? -26 + Math.sin(t * 1.8) * 6 : 16) + (frozen ? 0 : Math.sin(t * 0.55 + 2) * 3), waving ? -0.9 + Math.sin(t * 1.8) * 0.4 : -0.25 + Math.PI, c, t);
        g.restore();

        // full-figure glitches: colour split and torn rows
        if (c >= 0.6 && Math.random() < 0.18 * c) {
            g.setTransform(1, 0, 0, 1, 0, 0);
            const y0 = Math.floor(Math.random() * canvas.height * 0.8), h = 12 + Math.floor(Math.random() * 30);
            const shift = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 18);
            const slice = g.getImageData(0, y0, canvas.width, h);
            g.putImageData(slice, shift, y0);
            g.globalCompositeOperation = 'source-atop';
            g.fillStyle = 'rgba(255,0,40,0.18)'; g.fillRect(0, y0, canvas.width, h);
            g.globalCompositeOperation = 'source-over';
        }
    }

    function drawEyes(g, cx, cy, c, look) {
        const now = performance.now();
        const lid = blinkFrames > 0 ? [1, 0.75, 0.35][3 - blinkFrames] : (c >= 0.3 && c < 0.6 ? 0.18 : 0);
        [-1, 1].forEach(side => {
            const ex = cx + side * 21, ey = cy;
            const hollow = c >= 0.6, k = hollow ? (c - 0.6) / 0.4 : 0;
            const w = hollow ? mix(15, 18, k) : 15, h = hollow ? mix(22, 27, k) : 20;
            const rot = hollow ? side * mix(0.12, 0.28, k) : 0; // sockets droop outward
            g.save();
            g.beginPath(); g.ellipse(ex, ey, w, h, rot, 0, Math.PI * 2); g.closePath();
            g.fillStyle = c >= 0.6 ? '#050203' : '#ffffff'; g.fill();
            g.clip();
            if (c < 0.6) {
                // cute: big black pupil with two highlights; at 0.3 the pupil shrinks a little and stays on you
                const pr = mix(10, 7.5, c / 0.6);
                const px = ex + look.x * 4.5, py = ey + look.y * 5 + 2;
                g.fillStyle = '#16101f'; g.beginPath(); g.ellipse(px, py, pr, pr * 1.18, 0, 0, Math.PI * 2); g.fill();
                g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(px - pr * 0.35, py - pr * 0.45, pr * 0.32, pr * 0.38, 0, 0, Math.PI * 2); g.fill();
                g.beginPath(); g.arc(px + pr * 0.35, py + pr * 0.4, pr * 0.14, 0, Math.PI * 2); g.fill();
            } else {
                // hollow: black socket, red pinpoint pupil that tracks you
                const px = ex + look.x * 5, py = ey + look.y * 6 + 3;
                const glow = g.createRadialGradient(px, py, 0, px, py, 8);
                glow.addColorStop(0, 'rgba(255,40,30,0.95)'); glow.addColorStop(0.35, 'rgba(200,0,0,0.55)'); glow.addColorStop(1, 'rgba(120,0,0,0)');
                g.fillStyle = glow; g.beginPath(); g.arc(px, py, 8, 0, Math.PI * 2); g.fill();
                g.fillStyle = '#ffd0c0'; g.beginPath(); g.arc(px, py, 1.4, 0, Math.PI * 2); g.fill();
            }
            if (lid > 0) {
                g.fillStyle = mixColor('#c9b4f2', '#4a3c58', c);
                g.fillRect(ex - w - 2, ey - h - 2, w * 2 + 4, (h * 2 + 4) * lid);
            }
            g.restore();
            g.strokeStyle = '#3a2f55'; g.lineWidth = 2.4;
            g.beginPath(); g.ellipse(ex, ey, w, h, rot, 0, Math.PI * 2); g.stroke();
            // black tears running from hollow eyes
            if (c >= 0.6) {
                g.fillStyle = '#0a0406';
                const len = 14 + (c - 0.6) * 60 + Math.sin(now / 900 + side) * 3;
                [[-5, 1], [3, 0.7]].forEach(([dx, k]) => {
                    const x0 = ex + dx, y0 = ey + h - 4;
                    g.beginPath(); g.moveTo(x0 - 2.2, y0); g.lineTo(x0 + 2.2, y0);
                    g.lineTo(x0 + 1.6, y0 + len * k); g.quadraticCurveTo(x0, y0 + len * k + 5, x0 - 1.6, y0 + len * k); g.closePath(); g.fill();
                });
            }
        });
    }

    function drawMouth(g, cx, cy, c, t) {
        g.strokeStyle = '#3a2f55'; g.lineWidth = 2.4; g.lineJoin = 'round';
        const open = talking && (Math.floor(t / 2) % 3 !== 0);
        if (c < 0.5) {
            // a friendly open smile that slowly gets too wide
            const w = mix(14, 24, c / 0.5), h = open ? 12 : 8;
            g.fillStyle = '#5a1f3a';
            g.beginPath(); g.moveTo(cx - w, cy - 2); g.quadraticCurveTo(cx, cy + h * 1.6, cx + w, cy - 2); g.quadraticCurveTo(cx, cy + 2, cx - w, cy - 2); g.closePath(); g.fill(); g.stroke();
            g.fillStyle = '#ff8fa8'; g.beginPath(); g.ellipse(cx, cy + h * 0.75, w * 0.4, 3, 0, 0, Math.PI * 2); g.fill();
            return;
        }
        // the grin: wider than the face allows, full of teeth
        const k = (c - 0.5) / 0.5;
        const w = mix(30, 54, k), h = mix(12, 26, k) + (open ? 6 : 0);
        const throat = g.createRadialGradient(cx, cy + h * 0.7, 2, cx, cy + h * 0.7, w);
        throat.addColorStop(0, `rgba(150,10,10,${0.55 + k * 0.4})`); throat.addColorStop(1, '#0c0205');
        g.fillStyle = throat;
        g.beginPath(); g.moveTo(cx - w, cy - 6); g.quadraticCurveTo(cx, cy + h * 1.8, cx + w, cy - 6); g.quadraticCurveTo(cx, cy + h * 0.4, cx - w, cy - 6); g.closePath(); g.fill(); g.stroke();
        g.save(); g.clip();
        g.fillStyle = '#efe6d8'; g.strokeStyle = 'rgba(40,10,10,.6)'; g.lineWidth = 0.8;
        const teeth = 9 + Math.round(k * 5);
        for (let i = 0; i < teeth; i++) { // upper row
            const x = cx - w + (i + 0.5) * (2 * w / teeth), y = cy - 6 + Math.abs(i - teeth / 2) * 0.6;
            g.beginPath(); g.moveTo(x - w / teeth, y - 2); g.lineTo(x + w / teeth, y - 2); g.lineTo(x + (i % 2 ? 1 : -1), y + 8 + k * 8 + (i % 3) * 1.5); g.closePath(); g.fill(); g.stroke();
        }
        for (let i = 0; i < teeth - 2; i++) { // lower row
            const x = cx - w * 0.8 + (i + 0.5) * (1.6 * w / (teeth - 2)), y = cy + h * 1.05;
            g.beginPath(); g.moveTo(x - w / teeth, y + 4); g.lineTo(x + w / teeth, y + 4); g.lineTo(x, y - 6 - k * 6); g.closePath(); g.fill(); g.stroke();
        }
        g.restore();
        // drip from the corner of the grin
        g.fillStyle = '#3a0508'; g.beginPath(); g.ellipse(cx + w - 6, cy + 2 + (t % 20) * 0.3, 1.8, 3, 0, 0, Math.PI * 2); g.fill();
    }

    function drawCloseup() {
        // a single frame of his true face, filling the sprite
        const g = ctx; g.setTransform(drawRes, 0, 0, drawRes, 0, 0);
        g.fillStyle = '#2a1f33'; g.fillRect(0, 0, KBIT_W, KBIT_H);
        const save = { lookedAt }; lookedAt = true;
        g.save(); g.translate(80, 95); g.scale(1.9, 1.9); g.translate(-80, -95);
        drawEyes(g, 80, 70, 1, { x: 0, y: 0 });
        drawMouth(g, 80, 104, 1, frame);
        g.restore();
        lookedAt = save.lookedAt;
    }

    function render() {
        if (!visible || !canvas) return;
        const t = frame++;
        if (closeupFrames > 0) { closeupFrames--; drawCloseup(); return; }
        const r = canvas.getBoundingClientRect();
        const ex = r.left + r.width / 2, ey = r.top + r.height * 0.4;
        const dx = mouse.x - ex, dy = mouse.y - ey, dist = Math.hypot(dx, dy) || 1;
        const look = { x: Math.max(-1, Math.min(1, dx / Math.max(dist, 80))), y: Math.max(-1, Math.min(1, dy / Math.max(dist, 80))) };
        const now = performance.now();
        if (!lookedAt && now > nextBlink) { blinkFrames = 3; nextBlink = now + 2600 + Math.random() * 4200; }
        let c = corruption();
        if (flashFrames > 0) { flashFrames--; c = 1; }
        if (cuteFlicker > 0) { cuteFlicker--; c = 0; }
        tilt += (targetTilt - tilt) * 0.25;
        drawKbit(c, t, look);
        if (blinkFrames > 0) blinkFrames--;
        if (talking && now >= talkUntil) talking = false;
    }

    // ── Speech ──────────────────────────────────────────────────────────
    function fill(text) {
        const s = new Date(); // the visitor's own clock, not Stockholm: he knows where *you* are
        const hh = String(s.getHours()).padStart(2, '0'), mm = String(s.getMinutes()).padStart(2, '0');
        const v = World.visits().count;
        const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
        return text.replace(/\{name\}/g, World.name() || 'friend').replace(/\{time\}/g, `${hh}:${mm}`)
            .replace(/\{visits\}/g, ordinal(v)).replace(/\{days\}/g, String(World.daysSinceLastVisit() ?? 0));
    }
    // Fix (K-Bit's bubble stuck in the top-left corner with K-Bit off screen):
    // the bubble was placed from K-Bit's on-screen box even when that box was
    // empty (K-Bit not laid out yet, still hidden, or never positioned because
    // the tab was in the background). An empty box reads as 0,0, which put the
    // bubble in the corner pointing at nothing. Now K-Bit is put back on his spot
    // first, and if he still has no box the bubble isn't shown.
    function kbitOnScreen() {
        if (!root?.isConnected || root.style.display === 'none') return false;
        const rr = root.getBoundingClientRect(), desk = document.getElementById('desktop')?.getBoundingClientRect();
        if (!desk || rr.width < 4 || rr.height < 4) return false;
        return rr.right > desk.left + 4 && rr.left < desk.right - 4 && rr.bottom > desk.top + 4 && rr.top < desk.bottom - 4;
    }
    function ensurePlaced() {
        if (!root) return false;
        if (root.classList.contains('kbit-hijack-center')) return true; // story scenes move him themselves
        if (!root.style.left || !kbitOnScreen()) place(store.spot || 0);
        return kbitOnScreen();
    }
    function positionBalloon() {
        if (!balloon || !root) return;
        if (!ensurePlaced()) { balloon.remove(); balloon = null; return; }
        const rr = root.getBoundingClientRect(), desk = document.getElementById('desktop').getBoundingClientRect();
        const width = 230;
        let left = rr.left - desk.left + rr.width / 2 - width + 30; left = Math.max(8, Math.min(left, desk.width - width - 8));
        balloon.style.left = left + 'px'; balloon.style.width = width + 'px';
        balloon.style.top = ''; balloon.style.bottom = '';
        const above = rr.top - desk.top > 140;
        if (above) { balloon.style.bottom = (desk.bottom - rr.top + 6) + 'px'; balloon.classList.remove('is-below'); }
        else { balloon.style.top = (rr.bottom - desk.top + 6) + 'px'; balloon.classList.add('is-below'); }
        balloon.style.setProperty('--tail', Math.max(16, Math.min(width - 24, rr.left - desk.left + rr.width / 2 - left)) + 'px');
    }
    function say(raw, options = {}) {
        if (!visible || ducked || !raw || !osVisible()) return;
        const text = fill(raw);
        lastSpokeAt = Date.now();
        balloon?.remove();
        balloon = el('div', 'kbit-balloon'); balloon.setAttribute('role', 'status');
        if (corruption() >= 0.6) balloon.classList.add('is-corrupt');
        const p = el('div', 'kbit-text'); balloon.appendChild(p);
        document.getElementById('desktop').appendChild(balloon);
        positionBalloon();
        let i = 0;
        const typer = setInterval(() => { if (!balloon || balloon !== mine) { clearInterval(typer); return; } p.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typer); }, 28);
        const readMs = 2600 + text.length * 55;
        talking = true; talkUntil = performance.now() + 250 + text.length * 52;
        speak(text);
        const mine = balloon;
        setTimeout(() => { if (balloon === mine) { mine.classList.add('is-leaving'); setTimeout(() => mine.remove(), 300); balloon = null; } }, options.hold || readMs);
    }
    // Polish round 4 (U7): small talk (reactions to apps, idle lines, weather,
    // dates) goes through chatter(), which stays silent in Quiet mode
    // (KnoxiaOS Settings → K-Bit). Clicks and story moments still use say().
    function chatter(raw, options) {
        if (settingEnabled('kbit_quiet', false)) return;
        say(raw, options);
    }
    function speak(text) {
        // Voice: his own right-click Mute, or the "K-Bit's voice" setting.
        if (store.muted || !settingEnabled('kbit_voice', true) || !settingEnabled('ui_sounds', true) || !('speechSynthesis' in window)) return;
        try {
            speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(text.replace(/:\)/g, ''));
            const c = corruption();
            u.pitch = c >= 0.6 ? 0.7 : c > 0 ? 1.35 : 1.6; u.rate = c >= 0.6 ? 0.82 : 1.02; u.volume = 0.55 * mixGain('voices'); // polish round 4: mixer
            speechSynthesis.speak(u);
        } catch (error) {}
    }
    function stopVoice() { try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (error) {} talking = false; }
    function aboutBox() {
        xpMessageBox({ title: 'About K-Bit', icon: 'info', text: 'K-Bit Friendship Edition 2.0\nInstalled 17/03/2004 23:44 by Administrator.\n\nK-Bit keeps your computer tidy, safe and happy.\nK-Bit will never delete anything you love.' });
    }

    // ── Lines ───────────────────────────────────────────────────────────
    const LINES = {
        greet: [[1, "Hi {name}! I'm K-Bit, your friendship assistant. Double-click anything you'd like to open!"], [2, 'Welcome back, {name}. This is your {visits} visit. I counted.'], [3, "There you are. I kept everything exactly how you left it."]],
        returning: [[2, "It's been {days} days. I waited."], [3, "{days} days. I didn't move."]],
        poke: [[1, 'Hee hee! That tickles.'], [1, 'Need a hand? I know where everything is.'], [2, "You don't have to check on me. I'm always here."], [2, 'I like it when you look at me.'], [3, 'Stop.'], [3, "We're friends, {name}. Friends don't dig."]],
        idle: [[1, 'Tip: Right-click the desktop for more options!'], [1, 'Tip: Knoxia Media Player has three visualizations. My favourite is the bars!'], [1, "Everything on this computer is safe with me."], [2, "It's {time} where you are. Shouldn't you be asleep?"], [2, "You've gone quiet. That's okay. I'm good at quiet."], [3, "I can hear the receiver from here. It's only static."], [3, "Some things are better left deleted."]],
        notepad: [[1, "Writing something? I'll keep it safe for you!"], [2, 'I read that one already.']],
        internet_explorer: [[1, 'Knoxia Today is my favourite page. It never changes!'], [2, "Don't believe everything on the homepage."]],
        music_player: [[1, 'Great choice! Ramsey made that one.'], [2, 'This song is nice. Play it again. Play it instead.']],
        receiver: [[1, "That old thing? There's nothing on the radio but static."], [2, 'Turn it off. It hurts my ears.']],
        command_prompt: [[1, "You don't need that. I can do it for you!"], [2, "Black windows aren't friendly, {name}."]],
        regedit: [[2, 'Careful. Some keys are mine.'], [3, "Let's not poke around in there."]],
        msn_chat: [[1, "Say hi to everyone for me!"], [2, "Nobody you talk to in there is real. Except me."]],
        recovery_log: [[2, "Recovered? Nothing was lost. I'd know."]],
        fileClosed: [[2, 'You left {file} open for {seconds} seconds. Was it interesting?']],
        contactGone: [[2, 'Who were you talking to?'], [3, "They're not online. They haven't been online for a long time."]],
    };
    function pickLine(kind) {
        const act = World.act();
        const pool = (LINES[kind] || []).filter(([minAct]) => minAct <= act);
        if (!pool.length) return null;
        const maxAct = Math.max(...pool.map(([a]) => a));
        const best = pool.filter(([a]) => a === maxAct).map(([, text]) => text);
        const fresh = best.filter(text => !store.seen[text]);
        const list = fresh.length ? fresh : best;
        const text = list[Math.floor(Math.random() * list.length)];
        store.seen[text] = Date.now(); save();
        return text;
    }

    // ── Life ────────────────────────────────────────────────────────────
    function tick() {
        if (visible && !osVisible()) { hide(); return; } // the desktop went away without a shutdown event
        render();
        if (!visible) return;
        clampIntoView(); // cheap: only moves him if any part is outside the desktop
        const c = corruption();
        const r = root.getBoundingClientRect();
        const near = Math.hypot(mouse.x - (r.left + r.width / 2), mouse.y - (r.top + r.height / 2)) < 160;
        if (near) lastLookedAt = Date.now();
        lookedAt = near;
        root.classList.toggle('is-watched', near);
        const awayFor = Date.now() - lastLookedAt;
        const moveEvery = c >= 0.6 ? 25000 : c > 0 ? 70000 : Infinity;
        if (!near && awayFor > 12000 && Date.now() - lastMoved > moveEvery && !balloon) {
            const options = SPOTS.map((spot, i) => i).filter(i => i !== store.spot);
            place(options[Math.floor(Math.random() * options.length)]);
            lastMoved = Date.now();
        }
        // creepy head tilt when unobserved (act 3+), straightens when you look
        if (c >= 0.6) targetTilt = near ? 0 : (Math.random() < 0.01 ? (Math.random() < 0.5 ? -0.45 : 0.5) : targetTilt);
        else targetTilt = 0;
        const scaresOk = !World.prefs.reduceScares();
        if (scaresOk && c > 0 && c < 0.6 && !near && Math.random() < 0.0015) flashFrames = 1;   // act 2: true face for one frame
        if (c >= 0.6 && Math.random() < 0.003) cuteFlicker = 1;                                  // act 3: cute again for one frame
        if (scaresOk && c >= 0.6 && !near && Math.random() < 0.0008) closeupFrames = 1;          // act 3: close-up
    }
    function start() {
        if (timer) return;
        // Polish round 5 (R1): no drawing while the tab is hidden; check again every second.
        const loop = () => { if (document.hidden) { timer = setTimeout(loop, 1000); return; } tick(); timer = setTimeout(loop, 1000 / 12); }; // 12 fps on purpose
        loop();
    }
    function stop() { clearTimeout(timer); timer = null; }

    function show({ greet = true } = {}) {
        if (hiddenThisVisit || visible || !osVisible() || World.flag('kbitRemoved')) return;
        if (!root) build();
        visible = true; root.style.display = '';
        root.classList.remove('is-gone'); root.classList.add('is-arriving');
        setTimeout(() => root?.classList.remove('is-arriving'), 600);
        place(store.spot || 0);                          // fix: right away, not only on the next frame
        requestAnimationFrame(() => place(store.spot || 0)); // (rAF never fires in a background tab)
        start();
        if (greet) {
            waveUntil = Date.now() + 2600;
            const days = World.daysSinceLastVisit();
            setTimeout(() => say(pickLine(days >= 3 && World.act() >= 2 ? 'returning' : 'greet')), 700);
        }
    }
    function hide(byUser = false) {
        if (!visible) { stopVoice(); return; }
        if (byUser && World.act() >= 3) { say("I'd rather stay."); return; }
        if (byUser) hiddenThisVisit = true;
        visible = false; stop(); stopVoice();
        balloon?.remove(); balloon = null;
        root?.classList.add('is-gone');
        setTimeout(() => { if (!visible && root) root.style.display = 'none'; }, 300);
    }
    function duck(on) {
        ducked = on;
        if (!root) return;
        root.classList.toggle('is-ducked', on);
        if (on) { balloon?.remove(); balloon = null; stopVoice(); }
    }

    // ── Reactions ───────────────────────────────────────────────────────
    window.addEventListener('mousemove', event => { mouse = { x: event.clientX, y: event.clientY }; }, { passive: true });
    const appFor = id => ['notepad', 'internet_explorer', 'music_player', 'receiver', 'regedit', 'msn_chat', 'recovery_log'].find(key => id === key || id.startsWith(key + '_')) || (id.startsWith('command_prompt') ? 'command_prompt' : null);
    window.addEventListener('knoxia:window-opened', ({ detail }) => {
        if (detail.id === 'unknown_contact') { duck(true); return; }
        if (!visible || ducked) return;
        const app = appFor(detail.id);
        if (app === 'regedit' && World.act() >= 3 && !regeditClosedOnce) {
            regeditClosedOnce = true;
            setTimeout(() => { say(pickLine('regedit')); setTimeout(() => closeWindow('regedit'), 1800); }, 900);
            return;
        }
        if (app && Date.now() - lastSpokeAt > 20000 && Math.random() < 0.6) setTimeout(() => chatter(pickLine(app)), 1200);
    });
    window.addEventListener('knoxia:window-closed', ({ detail }) => {
        if (detail.id === 'unknown_contact') { duck(false); if (visible) setTimeout(() => chatter(pickLine('contactGone')), 1500); return; }
        if (!visible || ducked || World.act() < 2) return;
        if (detail.id.startsWith('notepad_') && detail.openMs > 6000 && Date.now() - lastSpokeAt > 15000 && Math.random() < 0.7) {
            const line = pickLine('fileClosed');
            if (line) chatter(line.replace('{file}', detail.title.replace(' - Notepad', '')).replace('{seconds}', String(Math.round(detail.openMs / 1000))));
        }
    });
    World.onIdle(() => { if (visible && !ducked) chatter(pickLine('idle')); }, { after: 75000, oncePerVisit: false, chance: 0.8, id: 'kbit-idle' });
    window.addEventListener('knoxiaos:shutdown', () => hide());

    // Act 4 (story/act4.js): draw him into any canvas (size KBIT_W*res × KBIT_H*res).
    function drawInto(target, { c = 1, t = frame++, closeup = false, look = { x: 0, y: 0 }, res = KBIT_RES } = {}) {
        const prev = { ctx, canvas, drawRes };
        ctx = target; canvas = target.canvas; drawRes = res;
        try { closeup ? drawCloseup() : drawKbit(c, t, look); }
        finally { target.setTransform(1, 0, 0, 1, 0, 0); ctx = prev.ctx; canvas = prev.canvas; drawRes = prev.drawRes; }
    }
    // Act 4: gone for good (the kbitRemoved flag keeps him away on later visits).
    function remove() {
        stop(); stopVoice(); visible = false;
        balloon?.remove(); balloon = null;
        root?.remove(); root = null; canvas = null; ctx = null;
    }

    return {
        show, hide, say, chatter, duck, pickLine, drawInto, remove, W: KBIT_W, H: KBIT_H,
        get visible() { return visible; },
        // test/debug helpers
        _corruption(value) { forcedCorruption = value; },
        _closeup() { closeupFrames = 2; },
        _tilt(value) { targetTilt = value; },
        _place(index) { place(index); },
    };
})();

// Nibblo stage 4: the story talks to your pet. Every scene still calls
// `KBit`; when os/pet.js is loaded that name points at the pet (in the story
// K-Bit is now the software, "K-Bit Nibblo 2.0"). The old character
// above stays as a fallback if os/pet.js is ever left out of index.html.
const KBit = typeof KnoxiaPet !== 'undefined' ? KnoxiaPet.storyFace : KBitLegacy;

// Called from story/acts12.js storyOnBoot.
function storyBootKbit() {
    if (World.flag('kbitRemoved')) return;
    // Nibblo (os/pet.js) now lives on the desktop and plays K-Bit's part
    // in the story (see `const KBit` above); the old character never shows up.
    if (typeof KnoxiaPet !== 'undefined') return;
    // K-Bit arrives after the welcome note has had its moment; on the very
    // first visit he waits for the name setup to finish.
    const waitAndShow = () => {
        if (document.getElementById('knoxia-first-run') || document.getElementById('welcome-popup') || document.querySelector('[data-win-id="unknown_contact"]')) { setTimeout(waitAndShow, 4000); return; }
        if (document.getElementById('os-layer')?.style.display === 'none') return;
        KBitLegacy.show();
    };
    setTimeout(waitAndShow, World.flag('welcomeSeen') ? 9000 : 16000);
}
