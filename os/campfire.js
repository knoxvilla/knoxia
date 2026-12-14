/**
 * KnoxiaOS — os/campfire.js
 * The campfire on the Bliss hill (night only).
 *
 * Some nights a hooded figure with goggles walks onto the hill, crouches, lights
 * a small fire and sits by it for a few minutes, poking it now and then. Then he
 * stamps it out and leaves. The embers glow for a while and die.
 *
 *   - The fire lights the hill for real: os/living-wallpaper.js has a firelight
 *     term in its shader (a warm pool on the grass that flickers with the flames).
 *   - The figure and the flames are pixel art on a canvas over the wallpaper,
 *     under the icons and windows.
 *   - Click him: a pixel speech bubble in Al Bhed (the Final Fantasy X letter
 *     swap). His lines decode to short fragments; some depend on the act.
 *   - A soft crackle plays on the mixer's ambience channel while it burns.
 *
 * When: only with the living wallpaper on, at night, in clear, cloudy or foggy
 * weather (not rain or snow), after a few minutes on the desktop, about once a
 * night with a long cooldown. Not with Reduce motion. In the wallpaper's still
 * mode the hill light is redrawn every 5 s; the flames still move.
 * Debug: KnoxiaCampfire.play({ fast: true }) or KnoxiaCampfire.stop().
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const KnoxiaCampfire = (() => {
    // ── Al Bhed ───────────────────────────────────────────────────────────
    const AL_BHED = { a:'y', b:'p', c:'l', d:'t', e:'a', f:'v', g:'k', h:'r', i:'e', j:'z', k:'g', l:'m', m:'s', n:'h', o:'u', p:'b', q:'x', r:'n', s:'c', t:'d', u:'i', v:'j', w:'f', x:'q', y:'o', z:'w' };
    const toAlBhed = text => text.toLowerCase().replace(/[a-z]/g, ch => AL_BHED[ch]).toUpperCase();

    // English lines; the bubble shows them in Al Bhed. Placeholder writing:
    // short, a little lonely, a few hints. Lines for later acts join the pool.
    const LINES = {
        1: ['the fire keeps the static away', 'i was here before the desktop', 'you are up late', 'warm. sit if you want', 'the sky here never ends'],
        2: ['the radio is louder at night', 'one zero two point one four', 'somebody is still broadcasting'],
        3: ['he never logged off', 'eleven forty seven', 'the bin is not empty'],
        4: ['the helper is afraid of you now', 'the floppy remembers'],
        5: ['finish what he started', 'the song is the password'],
        6: ['thank you for staying', 'session ended. fire still burns'],
    };
    // Meteor puzzle hint (os/meteor.js): he sometimes gives the key away.
    const PUZZLE_LINES = ['the word is the hill', 'say the hill in my words and it will wake'];
    function pickLine() {
        if (Math.random() < 0.18) return PUZZLE_LINES[Math.floor(Math.random() * PUZZLE_LINES.length)];
        const act = World.act();
        const pool = [];
        for (let a = 1; a <= act; a++) (LINES[a] || []).forEach(l => pool.push({ l, w: a === act ? 3 : 1 }));
        let r = Math.random() * pool.reduce((s, p) => s + p.w, 0);
        for (const p of pool) { r -= p.w; if (r <= 0) return p.l; }
        return pool[0].l;
    }

    // ── pixel art (facing right; mirrored when facing left) ───────────────
    const PAL = {
        k: '#120e0c', c: '#3a2a1f', C: '#94603a', s: '#2b4f52', S: '#5c9488', g: '#8a6a2c', G: '#e0b45a',
        L: '#9fe6f2', h: '#4a3022', H: '#c98e5e', b: '#1b1512', w: '#5b3c22', W: '#2b1b10',
        y: '#fff3b0', o: '#ffb24a', r: '#ff6a1f', d: '#b4300c', e: '#ff8a3a',
    };
    const SPR = {
        walk1: [
            '...kkk...', '..kccck..', '.kccgGLk.', '.kcchHHk.', '..kssSk..', '.kcssSSk.', '.kccCCck.', '.kccCCCk.',
            '.kcckCck.', '..kcccck.', '..kcccck.', '..kc.kck.', '.kc...ck.', '.kb...bk.', 'kbb...bbk'],
        walk2: [
            '...kkk...', '..kccck..', '.kccgGLk.', '.kcchHHk.', '..kssSk..', '.kcssSSk.', '.kccCCck.', '.kccCCCk.',
            '.kcckCck.', '..kcccck.', '..kcccck.', '...kcck..', '...kcck..', '...kbbk..', '..kbbbbk.'],
        sit: [
            '...kkk....', '..kccck...', '.kccgGLk..', '.kcchHHk..', '..kssSk...', '.kcssSSkk.', '.kccCCCHHk', '.kccCCck..',
            '.kccccbbk.', '.kcccccbk.', '..kkkkkkk.'],
        poke: [
            '...kkk.....', '..kccck....', '.kccgGLk...', '.kcchHHk...', '..kssSk....', '.kcssSSk...', '.kccCCCkk..', '.kccCCcHHk.',
            '.kccccbbkw.', '.kcccccbk.w', '..kkkkkkk..'],
    };
    const FIRE = [
        ['....y....', '...yoy...', '...ooo.r.', '..roooor.', '..rooyor.', '.rroyyorr', '.rooyyoor', '..roooor.', '.wWwwwWw.', 'wWwwWwwWw'],
        ['.........', '....y.r..', '...yoy...', '..rooor..', '.rooyoor.', '.rooyyor.', 'rroyyyorr', '.rooooor.', '.wWwwwWw.', 'wWwwWwwWw'],
        ['...r.....', '....y....', '..royo...', '..ooooy..', '.roooyor.', '.royyyorr', '.rooyyoor', '..roooor.', '.wWwwwWw.', 'wWwwWwwWw'],
    ];
    const EMBERS = ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '...d.e...', '.wdWwdWw.', 'wWwdWwwWw'];

    // 5×7 pixel font for the bubble (A–Z and a little punctuation)
    const FONT = {
        A:'01110100011000111111100011000110001',B:'11110100011000111110100011000111110',C:'01110100011000010000100001000101110',
        D:'11100100101000110001100011001011100',E:'11111100001000011110100001000011111',F:'11111100001000011110100001000010000',
        G:'01110100011000010111100011000101111',H:'10001100011000111111100011000110001',I:'01110001000010000100001000010001110',
        J:'00111000100001000010000101001001100',K:'10001100101010011000101001001010001',L:'10000100001000010000100001000011111',
        M:'10001110111010110101100011000110001',N:'10001100011100110101100111000110001',O:'01110100011000110001100011000101110',
        P:'11110100011000111110100001000010000',Q:'01110100011000110001101011001001101',R:'11110100011000111110101001001010001',
        S:'01111100001000001110000010000111110',T:'11111001000010000100001000010000100',U:'10001100011000110001100011000101110',
        V:'10001100011000110001100010101000100',W:'10001100011000110101101011010101010',X:'10001100010101000100010101000110001',
        Y:'10001100010101000100001000010000100',Z:'11111000010001000100010001000011111',
        '.':'00000000000000000000000000110001100',',':'00000000000000000000001100010001000','?':'01110100010000100010001000000000100',
        '!':'00100001000010000100001000000000100',"'":'00100001000100000000000000000000000',' ':'00000000000000000000000000000000000',
    };

    // ── geometry (image uv) ───────────────────────────────────────────────
    // Crest of the hill measured from bliss_ground.webp (u → v of the skyline).
    const CREST = [[0.42, 0.539], [0.5, 0.55], [0.58, 0.562], [0.67, 0.574], [0.75, 0.589], [0.83, 0.602], [0.92, 0.603], [1, 0.6]];
    const crest = u => {
        for (let i = 1; i < CREST.length; i++) if (u <= CREST[i][0]) {
            const [u0, v0] = CREST[i - 1], [u1, v1] = CREST[i];
            return v0 + (v1 - v0) * (u - u0) / (u1 - u0);
        }
        return CREST[CREST.length - 1][1];
    };
    const FIRE_U = 0.63, GROUND = 0.034;   // the fire sits a little below the crest
    const groundV = u => crest(u) + GROUND;

    // ── state ─────────────────────────────────────────────────────────────
    let canvas = null, ctx = null, timer = 0, raf = 0;
    let scene = null;           // { phase, t, ... } while playing
    let lastEnd = 0, desktopSince = 0, playedThisNight = false;
    let bubble = null;          // { text, until }
    let crackle = null;

    function mount() {
        const desk = document.getElementById('desktop');
        if (!desk) return false;
        if (!canvas) {
            canvas = document.createElement('canvas');
            canvas.className = 'campfire-layer';
            ctx = canvas.getContext('2d');
        }
        const living = desk.querySelector('.living-wallpaper');
        if (living && canvas.previousElementSibling !== living) living.after(canvas);
        else if (!canvas.isConnected) desk.prepend(canvas);
        return true;
    }
    function px() { const d = document.getElementById('desktop'); return Math.max(2, Math.round((d?.clientHeight || 800) / 320)); }

    function drawSprite(rows, x, y, P, flip, alpha = 1) {
        ctx.globalAlpha = alpha;
        const w = Math.max(...rows.map(r => r.length));
        rows.forEach((row, ry) => {
            for (let rx = 0; rx < row.length; rx++) {
                const col = PAL[row[rx]]; if (!col) continue;
                const cx = flip ? (w - 1 - rx) : rx;
                ctx.fillStyle = col;
                ctx.fillRect(Math.round(x + cx * P), Math.round(y + ry * P), P, P);
            }
        });
        ctx.globalAlpha = 1;
    }
    function spriteSize(rows, P) { return { w: Math.max(...rows.map(r => r.length)) * P, h: rows.length * P }; }

    function drawBubble(text, anchorX, anchorY, P) {
        const words = text.split(' '), lines = [];
        let line = '';
        words.forEach(wd => { if ((line + ' ' + wd).trim().length > 16) { lines.push(line); line = wd; } else line = (line + ' ' + wd).trim(); });
        if (line) lines.push(line);
        const gw = 6 * P, gh = 9 * P, pad = 3 * P;
        const bw = Math.max(...lines.map(l => l.length)) * gw - P + pad * 2, bh = lines.length * gh - 2 * P + pad * 2;
        let bx = Math.round(anchorX - bw / 2), by = Math.round(anchorY - bh - 6 * P);
        bx = Math.max(4, Math.min(bx, canvas.width - bw - 4)); by = Math.max(4, by);
        // stepped pixel box: dark edge, cream fill, chipped corners, a tail
        ctx.fillStyle = '#1b1612';
        ctx.fillRect(bx + P, by, bw - 2 * P, bh); ctx.fillRect(bx, by + P, bw, bh - 2 * P);
        ctx.fillStyle = '#f3ead2';
        ctx.fillRect(bx + 2 * P, by + P, bw - 4 * P, bh - 2 * P); ctx.fillRect(bx + P, by + 2 * P, bw - 2 * P, bh - 4 * P);
        const tx = Math.round(Math.max(bx + 3 * P, Math.min(anchorX - P, bx + bw - 5 * P)));
        ctx.fillStyle = '#1b1612';
        ctx.fillRect(tx, by + bh - P, 3 * P, P); ctx.fillRect(tx + P, by + bh, 2 * P, P); ctx.fillRect(tx + 2 * P, by + bh + P, P, P);
        ctx.fillStyle = '#f3ead2'; ctx.fillRect(tx + P, by + bh - P, P, P);
        ctx.fillStyle = '#2a2018';
        lines.forEach((l, li) => [...l].forEach((ch, ci) => {
            const g = FONT[ch] || FONT[' '];
            for (let i = 0; i < 35; i++) if (g[i] === '1') ctx.fillRect(bx + pad + ci * gw + (i % 5) * P, by + pad + li * gh + Math.floor(i / 5) * P, P, P);
        }));
    }

    // ── fire strength (flicker) ───────────────────────────────────────────
    let flare = 0;
    function flicker(t) {
        return 0.82 + Math.sin(t * 7.3) * 0.06 + Math.sin(t * 13.1 + 1.3) * 0.05 + Math.sin(t * 2.1) * 0.04 + (Math.random() - 0.5) * 0.07;
    }

    // ── the scene ─────────────────────────────────────────────────────────
    // phases: in → light → sit → out → embers
    function play({ fast = false } = {}) {
        if (scene || !mount() || typeof KnoxiaLiving === 'undefined' || !KnoxiaLiving.active) return false;
        const k = fast ? 0.25 : 1;
        scene = {
            k, t: 0, phase: 'in', phaseT: 0, fire: 0,
            sitFor: (fast ? 40 : 150 + Math.random() * 90),
            u: 0.86, nextPoke: 8 + Math.random() * 12, poking: 0, alpha: 0,
        };
        canvas.style.display = 'block';
        let last = performance.now();
        clearInterval(timer);
        timer = setInterval(() => {
            const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
            if (document.hidden) return;
            step(dt); render();
        }, 1000 / 10); // 10 fps: chunky on purpose
        return true;
    }
    function setPhase(p) { scene.phase = p; scene.phaseT = 0; }
    function step(dt) {
        const s = scene; if (!s) return;
        s.t += dt; s.phaseT += dt;
        const sitU = FIRE_U + 0.018;
        if (s.phase === 'in') {
            const dur = 14 * s.k;
            s.u = 0.86 + (sitU - 0.86) * Math.min(1, s.phaseT / dur);
            s.alpha = Math.min(1, s.phaseT / 2.5);
            if (s.phaseT >= dur) setPhase('light');
        } else if (s.phase === 'light') {
            const dur = 6 * s.k;
            if (s.phaseT > dur * 0.4) s.fire = Math.min(1, (s.phaseT - dur * 0.4) / (dur * 0.6));
            if (s.phaseT >= dur) { setPhase('sit'); startCrackle(); }
        } else if (s.phase === 'sit') {
            s.fire = 1;
            s.nextPoke -= dt;
            if (s.nextPoke <= 0) { s.poking = 1.6; s.nextPoke = 20 + Math.random() * 25; flare = 0.35; }
            if (s.poking > 0) s.poking -= dt;
            if (s.phaseT >= s.sitFor) setPhase('out');
        } else if (s.phase === 'out') {
            const stamp = 2.5 * s.k, dur = 14 * s.k;
            if (s.phaseT < stamp) s.fire = Math.max(0.12, 1 - s.phaseT / stamp);
            else {
                s.fire = 0.12;
                s.u = sitU + (0.9 - sitU) * Math.min(1, (s.phaseT - stamp) / dur);
                s.alpha = Math.max(0, 1 - Math.max(0, s.phaseT - stamp - dur + 3) / 3);
            }
            if (s.phaseT >= stamp + dur) { setPhase('embers'); stopCrackle(); }
        } else if (s.phase === 'embers') {
            s.fire = Math.max(0, 0.12 * (1 - s.phaseT / (45 * s.k)));
            if (s.phaseT >= 45 * s.k) return end();
        }
        flare = Math.max(0, flare - dt * 0.5);
        const amount = !KnoxiaLiving.animating ? s.fire * 0.85 // still mode: steady light, no constant redraws
            : s.phase === 'embers' || (s.phase === 'out' && s.phaseT > 2.5 * s.k)
            ? s.fire * (0.8 + Math.random() * 0.4)
            : s.fire * (flicker(s.t) + flare);
        KnoxiaLiving.setFire(amount, FIRE_U, groundV(FIRE_U));
        if (crackle) crackle.level(s.fire);
    }
    function render() {
        const s = scene; if (!s || !canvas) return;
        const desk = document.getElementById('desktop');
        if (canvas.width !== desk.clientWidth || canvas.height !== desk.clientHeight) { canvas.width = desk.clientWidth; canvas.height = desk.clientHeight; }
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const P = px();
        // fire (logs stay once lit)
        if (s.phase !== 'in' && !(s.phase === 'light' && s.phaseT < 6 * s.k * 0.35)) {
            const fp = KnoxiaLiving.mapImage(FIRE_U, groundV(FIRE_U));
            const big = s.fire > 0.2 && !(s.phase === 'out' && s.phaseT > 2.5 * s.k);
            const rows = big ? FIRE[Math.floor(s.t * 8) % FIRE.length] : EMBERS;
            const sz = spriteSize(rows, P);
            drawSprite(rows, fp.x - sz.w / 2, fp.y - sz.h + P, P, false, s.phase === 'embers' ? Math.max(0.2, s.fire / 0.12) : 1);
            // a few sparks drifting up while it burns
            if (big) {
                ctx.fillStyle = PAL.o;
                for (let i = 0; i < 3; i++) {
                    const life = (s.t * 0.7 + i / 3) % 1;
                    const sx = fp.x + Math.sin((s.t + i) * 2.3) * 3 * P;
                    ctx.globalAlpha = 1 - life;
                    ctx.fillRect(Math.round(sx), Math.round(fp.y - sz.h - life * 14 * P), P, P);
                }
                ctx.globalAlpha = 1;
            }
            if (s.phase === 'light' && s.fire < 0.3) { // striking sparks
                ctx.fillStyle = PAL.y;
                for (let i = 0; i < 4; i++) if (Math.random() < 0.5) ctx.fillRect(Math.round(fp.x + (Math.random() - 0.5) * 6 * P), Math.round(fp.y - Math.random() * 5 * P), P, P);
            }
        }
        // figure
        if (s.alpha > 0) {
            const walking = s.phase === 'in' || (s.phase === 'out' && s.phaseT > 2.5 * s.k);
            const rows = walking ? (Math.floor(s.t * 4) % 2 ? SPR.walk1 : SPR.walk2)
                : (s.phase === 'light' || s.poking > 0) ? SPR.poke : SPR.sit;
            const faceLeft = s.phase !== 'out' || s.phaseT < 2.5 * s.k; // walks in and sits facing the fire, leaves to the right
            const p = KnoxiaLiving.mapImage(s.u, groundV(s.u));
            const sz = spriteSize(rows, P);
            const bob = walking && Math.floor(s.t * 4) % 2 ? -P : 0;
            s.box = { x: p.x - sz.w / 2, y: p.y - sz.h + P + bob, w: sz.w, h: sz.h };
            drawSprite(rows, s.box.x, s.box.y, P, faceLeft, s.alpha);
        } else s.box = null;
        if (bubble) {
            if (performance.now() > bubble.until || !s.box) bubble = null;
            else drawBubble(bubble.text, s.box.x + s.box.w / 2, s.box.y, P);
        }
    }
    function end() {
        clearInterval(timer); timer = 0;
        stopCrackle();
        KnoxiaLiving.setFire(0);
        scene = null; bubble = null; lastEnd = Date.now();
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (canvas) canvas.style.display = 'none';
    }
    function stop() { if (scene) end(); }

    // ── talking ───────────────────────────────────────────────────────────
    function talk() {
        if (!scene?.box) return;
        bubble = { text: toAlBhed(pickLine()), until: performance.now() + 5500 };
        if (typeof playUISound === 'function') playUISound('click');
        render();
    }
    function hit(e) {
        if (!scene?.box || !canvas?.isConnected) return false;
        if (e.target.closest?.('.xp-window, .desktop-icon, #taskbar, .start-menu, .xp-context-menu, .xp-balloon, #kbit-root, .kbit')) return false;
        const r = canvas.getBoundingClientRect(), b = scene.box, pad = 6;
        const x = e.clientX - r.left, y = e.clientY - r.top;
        return x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad;
    }
    document.addEventListener('click', e => { if (hit(e)) { e.stopPropagation(); talk(); } }, true);
    document.addEventListener('mousemove', e => {
        const desk = document.getElementById('desktop'); if (!desk) return;
        const over = hit(e);
        if (over !== desk.classList.contains('campfire-hover')) desk.classList.toggle('campfire-hover', over);
    }, { passive: true });

    // ── crackle (mixer ambience) ──────────────────────────────────────────
    function startCrackle() {
        if (crackle || typeof _uiAudioCtx === 'undefined') return;
        try {
            const ac = _uiAudioCtx, out = mixOut(ac, 'ambience');
            const bus = ac.createGain(); bus.gain.value = 0; bus.connect(out);
            let level = 0, alive = true;
            const pop = () => {
                if (!alive) return;
                if (!document.hidden && level > 0.05) {
                    const len = 0.01 + Math.random() * 0.03, b = ac.createBuffer(1, Math.ceil(ac.sampleRate * len), ac.sampleRate), d = b.getChannelData(0);
                    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
                    const src = ac.createBufferSource(); src.buffer = b;
                    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 900 + Math.random() * 2500;
                    const g = ac.createGain(); g.gain.value = (0.15 + Math.random() * 0.5) * level;
                    src.connect(f); f.connect(g); g.connect(bus); src.start();
                }
                setTimeout(pop, 40 + Math.random() * (Math.random() < 0.2 ? 600 : 160));
            };
            bus.gain.setTargetAtTime(settingEnabled('ui_sounds', true) ? 0.12 : 0, ac.currentTime, 1.5);
            pop();
            crackle = { level: v => { level = v; }, stop: () => { alive = false; bus.gain.setTargetAtTime(0, ac.currentTime, 0.6); setTimeout(() => bus.disconnect(), 3000); } };
        } catch (error) { crackle = null; }
    }
    function stopCrackle() { crackle?.stop(); crackle = null; }

    // ── when it happens ───────────────────────────────────────────────────
    function okToStart() {
        if (scene || typeof KnoxiaLiving === 'undefined' || !KnoxiaLiving.active) return false;
        if (typeof KnoxiaMeteor !== 'undefined' && KnoxiaMeteor.active) return false; // not on a burning hill
        if (KnoxiaLiving.night < 0.85 || World.prefs.reduceMotion()) return false;
        if (!['clear', 'cloudy', 'fog'].includes(World.weather()?.kind)) return false;
        if (document.getElementById('os-layer')?.style.display === 'none') return false;
        if (document.querySelector('.story-admin, .story-logon, .kbit-final, #knoxia-first-run, #screensaver')) return false;
        return true;
    }
    World.on('minute', () => {
        if (!document.getElementById('desktop')) return;
        if (!desktopSince) desktopSince = Date.now();
        if (KnoxiaLiving?.night < 0.5) { playedThisNight = false; return; }
        if (playedThisNight || Date.now() - desktopSince < 3 * 60000 || Date.now() - lastEnd < 40 * 60000) return;
        if (okToStart() && Math.random() < 0.35 && play()) playedThisNight = true;
    });
    World.on('weather', w => { if (scene && !['clear', 'cloudy', 'fog'].includes(w?.kind) && scene.phase === 'sit') scene.phaseT = scene.sitFor; }); // rain puts it out early
    window.addEventListener('knoxiaos:shutdown', () => { stop(); desktopSince = 0; });

    return { play, stop, toAlBhed, FIRE_U, get playing() { return !!scene; }, _talk: talk };
})();
