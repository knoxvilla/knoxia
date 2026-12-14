/**
 * KnoxiaOS — os/crt-effects.js
 * The monitor as a physical thing.
 *
 *   Power-on   every desktop boot: the tube warms up (dim and soft, a bright
 *              overshoot, then it settles) with a quick degauss wobble and
 *              the "thunk + hum" of a CRT coming on.
 *   Glitches   grow with the story. None in Act 1. Act 2: a rolling hum bar
 *              now and then. Act 3: tearing and colour splits too. Act 4:
 *              the cursor sometimes freezes for a moment. After K-Bit is
 *              removed they fade out; after the ending there are none.
 *
 * Off with Reduce motion; glitches also off with Reduce sudden scares.
 * Classic script sharing the os/ global scope. crtPowerOn() is called from
 * os/boot.js.
 */
'use strict';

function crtThunk() {
    const ctx = typeof IntroKit !== 'undefined' ? IntroKit.ctx?.() : null;
    if (!ctx || !settingEnabled('ui_sounds', true)) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.25);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); g.connect(mixOut(ctx, 'effects')); o.start(t); o.stop(t + 0.4);
    // the degauss "boiing", then the high whine of the flyback settling
    const h = ctx.createOscillator(), hg = ctx.createGain();
    h.type = 'sawtooth'; h.frequency.value = 60;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
    hg.gain.setValueAtTime(0.0001, t + 0.05); hg.gain.exponentialRampToValueAtTime(0.05, t + 0.12); hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    h.connect(lp); lp.connect(hg); hg.connect(mixOut(ctx, 'effects')); h.start(t + 0.05); h.stop(t + 1);
    IntroKit.tone(15600, 600, { type: 'sine', volume: 0.004 });
}

function crtPowerOn() {
    if (World.prefs.reduceMotion()) return;
    const os = document.getElementById('os-layer'); if (!os) return;
    os.classList.remove('crt-power-on'); void os.offsetWidth;
    os.classList.add('crt-power-on');
    crtThunk();
    setTimeout(() => os.classList.remove('crt-power-on'), 1000);
}

// ── Glitches that grow with the act ───────────────────────────────────────
const CrtGlitch = (() => {
    let timer = 0, mouse = { x: 0, y: 0 };
    window.addEventListener('mousemove', e => { mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
    const os = () => document.getElementById('os-layer');
    const blocked = () => !settingEnabled('crt_glitches', true) || World.prefs.reduceMotion() || World.prefs.reduceScares() || World.flag('adminUnlocked')
        || os()?.style.display === 'none' || document.querySelector('.story-admin, .story-logon, .kbit-final, .story-safe-off');

    function rollBar() {
        const bar = el('div', 'crt-rollbar'); os().appendChild(bar);
        setTimeout(() => bar.remove(), 2600);
    }
    function tear() {
        const o = os(); o.classList.add('crt-tear');
        const band = el('div', 'crt-tearband'); band.style.top = (10 + Math.random() * 75) + '%'; o.appendChild(band);
        setTimeout(() => { o.classList.remove('crt-tear'); band.remove(); }, 220);
    }
    function split() {
        const o = os(); o.classList.add('crt-split');
        setTimeout(() => o.classList.remove('crt-split'), 160);
    }
    function frozenCursor() {
        // your cursor stops for a moment while the real one keeps moving underneath
        const o = os(), r = o.getBoundingClientRect();
        const fake = el('div', 'crt-frozen-cursor');
        fake.innerHTML = '<svg width="13" height="20" viewBox="0 0 14 22"><path d="M1 1 L1 17 L5 13 L8 20 L10.5 19 L7.5 12 L13 12 Z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>';
        fake.style.left = (mouse.x - r.left) + 'px'; fake.style.top = (mouse.y - r.top) + 'px';
        o.appendChild(fake); o.classList.add('crt-hide-cursor');
        setTimeout(() => { fake.remove(); o.classList.remove('crt-hide-cursor'); }, 650 + Math.random() * 400);
    }

    function schedule() {
        clearTimeout(timer);
        const act = World.act();
        if (act < 2 || World.flag('adminUnlocked')) return;
        const removed = World.flag('kbitRemoved');
        const [min, max] = removed ? [900, 1500] : act >= 4 ? [120, 240] : act === 3 ? [180, 360] : [360, 660]; // seconds
        timer = setTimeout(() => {
            if (!blocked()) {
                const pool = [rollBar];
                if (act >= 3 && !removed) pool.push(tear, split, tear);
                if (act >= 4 && !removed) pool.push(frozenCursor);
                pool[Math.floor(Math.random() * pool.length)]();
            }
            schedule();
        }, (min + Math.random() * (max - min)) * 1000);
    }
    World.on('act', schedule);
    World.on('flag', ({ name }) => { if (name === 'kbitRemoved' || name === 'adminUnlocked') schedule(); });
    window.addEventListener('knoxiaos:shutdown', () => clearTimeout(timer));
    return { schedule, _test: { rollBar, tear, split, frozenCursor } };
})();

function crtEffectsOnBoot() {
    // crtPowerOn() removed from boot on request (felt annoying). The function is kept unused.
    CrtGlitch.schedule();
}
