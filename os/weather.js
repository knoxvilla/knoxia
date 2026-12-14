/**
 * KnoxiaOS — os/weather.js
 * Real Stockholm weather on the CRT glass (World.weather(), Open-Meteo).
 *
 *   rain    beads build up on the glass, heavier drops run down and wipe
 *           trails through them; a soft rain bed; the room ambience muffles
 *   storm   heavier rain, lightning flashes and distant thunder
 *   snow    flakes land on the glass and melt, frost creeps into the corners,
 *           everything goes a little quieter
 *   fog     condensation: the edges of the screen mist over
 *   cloudy / clear   nothing on the glass, just the tray readout
 *
 * Tray: a small weather glyph with the temperature (hover for details, click
 * for a balloon). The pet (os/pet.js, through `KBit`) comments on it once per visit.
 * Respects Reduce motion (static glass, no flashes), Reduce sudden scares (no
 * lightning flash) and the UI sounds / ambience settings. The debug panel's
 * weather buttons (knoxdebug) drive all of this live.
 *
 * Classic script sharing the os/ global scope. weatherOnBoot() is called from
 * os/boot.js.
 */
'use strict';

const KnoxiaWeather = (() => {
    let kind = null, glass = null, canvas = null, g = null, haze = null, flash = null;
    let raf = 0, lastFrame = 0, running = false;
    let beads = [], runners = [], flakes = [], stuck = [];
    let sound = null, nextBolt = 0, kbitSpoke = false;
    const W = () => canvas?.clientWidth || 0, H = () => canvas?.clientHeight || 0;
    const motion = () => !World.prefs.reduceMotion();

    // ── Glass layer ──────────────────────────────────────────────────────
    function build() {
        const os = document.getElementById('os-layer');
        if (!os) return false;
        if (glass?.isConnected) return true;
        glass = el('div', 'kw-glass');
        canvas = document.createElement('canvas'); canvas.className = 'kw-canvas';
        haze = el('div', 'kw-haze');
        flash = el('div', 'kw-flash');
        glass.append(haze, canvas, flash);
        os.appendChild(glass);
        g = canvas.getContext('2d');
        resize();
        return true;
    }
    function resize() {
        if (!canvas) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(W() * dpr); canvas.height = Math.round(H() * dpr);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', () => { resize(); if (!motion()) drawStatic(); });

    // ── Rain on glass ────────────────────────────────────────────────────
    const rand = (a, b) => a + Math.random() * (b - a);
    function addBead(x = rand(0, W()), y = rand(0, H()), r = 1 + Math.pow(Math.random(), 2.2) * 3.6) { beads.push({ x, y, r }); }
    function addRunner() { runners.push({ x: rand(0, W()), y: rand(-40, H() * 0.4), r: rand(3.6, 6.4), v: rand(0.6, 1.4), wob: rand(0, 6), trail: [] }); }
    function drawDrop(x, y, r, alpha = 1) {
        // at night the beads only catch a little light (otherwise they read as stars)
        const night = typeof KnoxiaLiving !== 'undefined' ? KnoxiaLiving._state.night || 0 : (World.isNight() ? 1 : 0);
        alpha *= 1 - night * 0.65;
        // a bead of water on glass: soft shadow, clear body, light focused at
        // the bottom edge (refraction), a sharp highlight top-left
        g.globalAlpha = alpha;
        g.fillStyle = 'rgba(0,12,35,0.22)';
        g.beginPath(); g.ellipse(x + r * 0.25, y + r * 0.35, r, r * 1.05, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(225,236,255,0.20)';
        g.beginPath(); g.ellipse(x, y, r, r * 1.08, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(0,15,40,0.35)'; g.lineWidth = Math.max(0.7, r * 0.22);
        g.beginPath(); g.arc(x, y, r * 0.95, 1.05 * Math.PI, 1.95 * Math.PI); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = Math.max(0.7, r * 0.3);
        g.beginPath(); g.arc(x, y + r * 0.05, r * 0.72, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.beginPath(); g.arc(x - r * 0.35, y - r * 0.4, Math.max(0.6, r * 0.22), 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
    }
    function stepRain(dt, heavy) {
        const w = W(), h = H();
        const beadRate = heavy ? 34 : 16, runnerChance = heavy ? 0.06 : 0.022;
        for (let i = 0; i < beadRate * dt; i++) addBead();
        if (beads.length > (heavy ? 800 : 550)) beads.splice(0, beads.length - (heavy ? 800 : 550));
        if (Math.random() < runnerChance * dt * 30 && runners.length < (heavy ? 14 : 7)) addRunner();
        runners.forEach(d => {
            // drops stall and lurch, the way real ones do
            const lurch = Math.random() < 0.08 ? rand(2, 5) : Math.random() < 0.3 ? 0.1 : 1;
            d.y += d.v * lurch * dt * 60 * (heavy ? 1.6 : 1);
            d.x += Math.sin((d.y + d.wob * 40) / 37) * 0.25;
            d.trail.push({ x: d.x, y: d.y, life: 1 });
            if (d.trail.length > 60) d.trail.shift();
            // wipe beads in the path, sometimes picking them up
            for (let i = beads.length - 1; i >= 0; i--) {
                const b = beads[i];
                if (Math.abs(b.x - d.x) < d.r + b.r && Math.abs(b.y - d.y) < d.r + b.r) { beads.splice(i, 1); d.r = Math.min(8, d.r + 0.05); }
            }
            if (Math.random() < 0.02) addBead(d.x + rand(-1, 1), d.y - rand(4, 10), rand(0.8, 1.6)); // leftovers in the trail
        });
        runners = runners.filter(d => d.y < h + 20);
        g.clearRect(0, 0, w, h);
        beads.forEach(b => drawDrop(b.x, b.y, b.r));
        runners.forEach(d => {
            // the wet path behind a drop: faint, and fading out behind it
            g.lineCap = 'round'; g.lineWidth = d.r * 0.9;
            const tail = d.trail.slice(-28);
            for (let i = 1; i < tail.length; i++) {
                g.strokeStyle = `rgba(220,232,255,${0.10 * i / tail.length})`;
                g.beginPath(); g.moveTo(tail[i - 1].x, tail[i - 1].y); g.lineTo(tail[i].x, tail[i].y); g.stroke();
            }
            drawDrop(d.x, d.y, d.r);
        });
    }

    // ── Snow on glass ────────────────────────────────────────────────────
    function addFlake(y = rand(-20, 0)) { flakes.push({ x: rand(0, W()), y, r: rand(0.8, 2.4), v: rand(0.25, 0.7), s: rand(0, 6.28) }); }
    function stepSnow(dt) {
        const w = W(), h = H();
        if (flakes.length < 70 && Math.random() < 0.6) addFlake();
        flakes.forEach(f => {
            f.y += f.v * dt * 60; f.s += dt; f.x += Math.sin(f.s) * 0.35;
            // a few touch the glass and stay there for a while
            if (Math.random() < 0.0025) { stuck.push({ x: f.x, y: f.y, r: f.r * 1.3, life: 1 }); f.y = h + 99; }
        });
        flakes = flakes.filter(f => f.y < h + 10);
        stuck.forEach(s => { s.life -= dt / 14; });
        stuck = stuck.filter(s => s.life > 0);
        g.clearRect(0, 0, w, h);
        g.fillStyle = 'rgba(255,255,255,0.85)';
        flakes.forEach(f => { g.globalAlpha = 0.5 + f.r / 5; g.beginPath(); g.arc(f.x, f.y, f.r, 0, Math.PI * 2); g.fill(); });
        stuck.forEach(s => { // melting: shrinks into a little bead
            g.globalAlpha = Math.min(1, s.life * 1.5) * 0.9;
            g.beginPath(); g.arc(s.x, s.y, s.r * (0.6 + s.life * 0.4), 0, Math.PI * 2); g.fill();
            if (s.life < 0.4) drawDrop(s.x, s.y, s.r * 0.8, 1 - s.life * 2);
        });
        g.globalAlpha = 1;
    }

    // ── Storm ────────────────────────────────────────────────────────────
    function maybeBolt(now) {
        if (now < nextBolt) return;
        nextBolt = now + rand(18000, 55000);
        window.dispatchEvent(new CustomEvent('knoxia:lightning')); // os/living-wallpaper.js lights the hill
        const flashOk = motion() && !World.prefs.reduceScares();
        if (flashOk) {
            flash.classList.remove('is-on'); void flash.offsetWidth; flash.classList.add('is-on');
        }
        setTimeout(() => sound?.thunder(), rand(900, 3200));
    }

    // ── Loop ─────────────────────────────────────────────────────────────
    function frame(now) {
        if (!running) return;
        raf = requestAnimationFrame(frame);
        if (now - lastFrame < 33) return; // ~30 fps is plenty for glass
        const dt = Math.min(0.1, (now - lastFrame) / 1000); lastFrame = now;
        if (document.getElementById('os-layer')?.style.display === 'none') return;
        if (kind === 'rain') stepRain(dt, false);
        else if (kind === 'storm') { stepRain(dt, true); maybeBolt(now); }
        else if (kind === 'snow') stepSnow(dt);
    }
    function drawStatic() {
        // Reduce motion: a still frame of the glass
        if (!g) return;
        g.clearRect(0, 0, W(), H());
        if (kind === 'rain' || kind === 'storm') { beads = []; for (let i = 0; i < (kind === 'storm' ? 700 : 400); i++) addBead(); beads.forEach(b => drawDrop(b.x, b.y, b.r)); }
        if (kind === 'snow') { g.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(rand(0, W()), rand(0, H()), rand(0.8, 2), 0, Math.PI * 2); g.fill(); } }
    }

    // ── Sound: rain bed, thunder, muffled room ───────────────────────────
    function makeSound() {
        const ctx = typeof IntroKit !== 'undefined' ? IntroKit.ctx?.() : null;
        if (!ctx) return null;
        const level = () => settingEnabled('ui_sounds', true) ? Number(readSetting('os_ambience', '28')) / 100 : 0;
        const master = ctx.createGain(); master.gain.value = 0; master.connect(mixOut(ctx, 'ambience'));
        const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        let last = 0; for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.04 * white) / 1.04; d[i] = last * 3 + white * 0.15; }
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 2600;
        const bed = ctx.createGain(); bed.gain.value = 0;
        src.connect(bp); bp.connect(bed); bed.connect(master); src.start();
        let tickTimer = 0;
        const ticks = heavy => { // single drops tapping the glass
            clearTimeout(tickTimer);
            const go = () => {
                const o = ctx.createOscillator(), og = ctx.createGain(), t = ctx.currentTime;
                o.type = 'sine'; o.frequency.setValueAtTime(rand(1800, 4200), t); o.frequency.exponentialRampToValueAtTime(rand(500, 900), t + 0.03);
                og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(rand(0.006, 0.02), t + 0.003); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
                o.connect(og); og.connect(master); o.start(t); o.stop(t + 0.06);
                tickTimer = setTimeout(go, rand(60, heavy ? 260 : 620));
            };
            go();
        };
        return {
            set(k) {
                const v = level();
                const target = k === 'storm' ? 0.07 * v : k === 'rain' ? 0.045 * v : 0;
                master.gain.setTargetAtTime(1, ctx.currentTime, 0.4);
                bed.gain.setTargetAtTime(target, ctx.currentTime, 1.2);
                clearTimeout(tickTimer);
                if (target > 0) ticks(k === 'storm');
            },
            thunder() {
                const v = level(); if (!v) return;
                const s = ctx.createBufferSource(); s.buffer = buf;
                const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
                const tg = ctx.createGain(), t = ctx.currentTime;
                tg.gain.setValueAtTime(0.0001, t); tg.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.25); tg.gain.exponentialRampToValueAtTime(0.0001, t + rand(3, 5));
                s.connect(lp); lp.connect(tg); tg.connect(mixOut(ctx, 'ambience')); s.start(t); s.stop(t + 5.2);
            },
            stop() { clearTimeout(tickTimer); try { master.gain.setTargetAtTime(0, ctx.currentTime, 0.2); setTimeout(() => { try { src.stop(); master.disconnect(); } catch (e) {} }, 800); } catch (e) {} },
        };
    }
    let muffleFilter = null;
    function muffleRoom(k) {
        // rain and snow soften the room ambience (main.js ambient track)
        try {
            const amb = window._ambienceTrack; if (!amb) return;
            const cutoff = k === 'snow' ? 900 : k === 'storm' ? 1400 : k === 'rain' ? 1900 : 0;
            if (!cutoff) { if (muffleFilter) { amb.setFilters([]); muffleFilter = null; } return; }
            if (!muffleFilter) { muffleFilter = amb.context.createBiquadFilter(); muffleFilter.type = 'lowpass'; amb.setFilters([muffleFilter]); }
            muffleFilter.frequency.setTargetAtTime(cutoff, amb.context.currentTime, 1.5);
        } catch (error) {}
    }

    // ── Tray readout ─────────────────────────────────────────────────────
    const LABELS = { clear: 'Clear', cloudy: 'Cloudy', fog: 'Fog', rain: 'Rain', snow: 'Snow', storm: 'Thunderstorm' };
    function glyph(k) {
        const night = World.isNight();
        const sun = night ? '<path d="M10.5 3.5a5 5 0 1 0 3.2 8.6 4.2 4.2 0 0 1-3.2-8.6z" fill="#f4ecc8"/>' : '<circle cx="8" cy="7" r="3.4" fill="#ffd23f"/><g stroke="#ffd23f" stroke-width="1.2"><path d="M8 1.2v1.6M8 11.2v1.6M2.2 7h1.6M12.2 7h1.6M3.9 2.9l1.1 1.1M11 10l1.1 1.1M3.9 11.1 5 10M11 4l1.1-1.1"/></g>';
        const cloud = (y = 0, c = '#fff') => `<path d="M4.5 ${12 + y}h7.5a2.6 2.6 0 0 0 0-5.2 3.6 3.6 0 0 0-6.9-.6A2.9 2.9 0 0 0 4.5 ${12 + y}z" fill="${c}"/>`;
        const body = {
            clear: sun,
            cloudy: (night ? '' : '<circle cx="5.5" cy="5" r="2.6" fill="#ffd23f"/>') + cloud(0, '#f2f4f8'),
            fog: '<g stroke="#e8edf5" stroke-width="1.4" stroke-linecap="round"><path d="M2.5 5h11M1.5 8h13M3 11h10"/></g>',
            rain: cloud(-2, '#dfe5ee') + '<g stroke="#7fc4ff" stroke-width="1.2" stroke-linecap="round"><path d="M5.5 12l-1 2.2M8.5 12l-1 2.2M11.5 12l-1 2.2"/></g>',
            snow: cloud(-2, '#eef2f8') + '<g fill="#fff"><circle cx="5" cy="13" r=".9"/><circle cx="8" cy="14.2" r=".9"/><circle cx="11" cy="13" r=".9"/></g>',
            storm: cloud(-2, '#c9d0db') + '<path d="M8.6 10.5 6.6 13.4h1.8L7.4 15.8l3-3.6H8.6l1-1.7z" fill="#ffd23f"/>',
        }[k] || cloud();
        return `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
    }
    function updateTray(w) {
        const tray = document.querySelector('#system-tray .tray-icons'); if (!tray) return;
        let item = document.getElementById('tray-weather');
        if (!w) { item?.remove(); return; }
        if (!item) {
            item = el('div', 'tray-icon tray-weather'); item.id = 'tray-weather';
            item.addEventListener('click', event => {
                event.stopPropagation();
                const cur = World.weather(); if (!cur) return;
                const s = World.stockholm();
                showTrayBalloon({ title: 'Weather in Stockholm', icon: 'internet', duration: 7000,
                    text: `${LABELS[cur.kind] || cur.kind}${cur.temp != null ? ', ' + Math.round(cur.temp) + '°C' : ''}\nLocal time ${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}${cur.forced ? '\n(forced from the debug panel)' : ''}` });
            });
            tray.prepend(item);
        }
        item.innerHTML = glyph(w.kind) + (w.temp != null ? `<span>${Math.round(w.temp)}°</span>` : '');
        item.title = `Stockholm: ${LABELS[w.kind] || w.kind}${w.temp != null ? ', ' + Math.round(w.temp) + '°C' : ''}`;
    }

    // ── the pet notices ──────────────────────────────────────────────────
    const KBIT_WEATHER = {
        rain: ['rain! stay in with me today.', "rain again. nobody's coming to check on us.", 'listen. it sounds like someone tapping on the glass.'],
        storm: ["thunder! i'm hiding in my egg.", "if the power goes out, i'll still be here. i'm always here.", 'it was storming that night too. or maybe i just remember it that way.'],
        snow: ['snow!! can we go out? press OUT!', 'snow makes everything quiet. i like quiet.', "everything's buried. good. things stay where you leave them."],
        fog: ["foggy! i can't see the hill.", "can't see far today. neither can you.", 'fog on the glass. i can still see you.'],
    };
    function kbitRemark() {
        if (kbitSpoke || typeof KBit === 'undefined' || !KBIT_WEATHER[kind]) return;
        setTimeout(() => {
            if (kbitSpoke || !KBit.visible || !KBIT_WEATHER[kind]) return;
            kbitSpoke = true;
            const lines = KBIT_WEATHER[kind], act = World.act();
            KBit.chatter(lines[act >= 3 ? 2 : act >= 2 ? 1 : 0]); // polish round 4: small talk, quiet mode respects it
        }, rand(90000, 200000));
    }

    // ── Apply ────────────────────────────────────────────────────────────
    function apply(w) {
        updateTray(w);
        const next = w?.kind || null;
        if (next === kind && glass?.isConnected) return;
        kind = next;
        if (!build()) return;
        glass.dataset.kind = kind || 'none';
        beads = []; runners = []; flakes = []; stuck = [];
        g.clearRect(0, 0, W(), H());
        nextBolt = performance.now() + rand(6000, 15000);
        // Polish round 4 (U5): "Weather on the screen glass" can be switched off;
        // the tray icon, rain sound and living wallpaper still follow the weather.
        const animated = ['rain', 'storm', 'snow'].includes(kind) && settingEnabled('weather_glass', true);
        if (animated && motion()) {
            if (!running) { running = true; lastFrame = performance.now(); raf = requestAnimationFrame(frame); }
            if (kind !== 'snow') for (let i = 0; i < 320; i++) addBead(); // it's been raining a while already
        } else {
            running = false; cancelAnimationFrame(raf);
            if (animated) drawStatic();
        }
        if (!sound) sound = makeSound();
        sound?.set(kind);
        muffleRoom(kind);
        kbitRemark();
    }
    function stop() {
        running = false; cancelAnimationFrame(raf);
        sound?.stop(); sound = null;
        muffleRoom(null);
        glass?.remove(); glass = null; kind = null;
    }
    World.on('weather', w => { if (glass?.isConnected) apply(w); });
    window.addEventListener('knoxia:settings-changed', e => {
        if (e.detail?.key !== 'weather_glass' || !glass?.isConnected) return;
        kind = '__refresh'; apply(World.weather());
    });
    World.on('night', () => { if (glass?.isConnected) updateTray(World.weather()); });
    window.addEventListener('knoxiaos:shutdown', stop);
    return { apply, stop, get kind() { return kind; } };
})();

function weatherOnBoot() {
    KnoxiaWeather.stop();
    KnoxiaWeather.apply(World.weather());
}
