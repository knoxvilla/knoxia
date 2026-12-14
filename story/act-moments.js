/**
 * KnoxiaOS — story/act-moments.js
 * Polish round 4 (S4): reaching a new act used to be silent. Now each act
 * start has one clear moment, a few seconds after the step that opened it has
 * finished (so it never talks over that scene):
 *
 *   Act 2  Signals         a burst of radio static, a roll bar, the pet hears it too
 *   Act 3  Midnight        the screen dims, the clock shows 11:47 PM for a moment, a low hum
 *   Act 4  Uninstall       the picture tears, the sound drops out for a second
 *   Act 5  Log in          everything goes quiet, then one soft chime and a balloon
 *
 * Only when the act changes during play (World 'act' event), never on boot.
 * Sound goes through the mixer (effects). Reduce motion skips the visuals,
 * Reduce scares skips the flashes and tears.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

let actMomentClock = null; // read by the taskbar clock (os/windows.js startClock)

function actMomentBusy() {
    return document.querySelector('.story-admin, .story-logon, .kbit-final, .story-safe-off, [data-win-id^="kbit_uninstall"], [data-win-id="unknown_contact"], #knoxia-first-run')
        || document.getElementById('os-layer')?.style.display === 'none';
}

function actMomentSound(kind) {
    if (!settingEnabled('ui_sounds', true)) return;
    try {
        const ctx = _uiAudioCtx;
        if (ctx.state === 'suspended') ctx.resume();
        const out = mixOut(ctx, 'effects');
        const t = ctx.currentTime;
        const noise = (dur, freq, q, peak) => {
            const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
            const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            const src = ctx.createBufferSource(); src.buffer = buf;
            const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
            const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            src.connect(f); f.connect(g); g.connect(out); src.start(t); src.stop(t + dur);
        };
        const tone = (freq, start, dur, peak, type = 'sine') => {
            const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
            const g = ctx.createGain(); g.gain.setValueAtTime(0, t + start); g.gain.linearRampToValueAtTime(peak, t + start + Math.min(0.4, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur);
            o.connect(g); g.connect(out); o.start(t + start); o.stop(t + start + dur + 0.05);
        };
        if (kind === 2) { noise(1.6, 1800, 0.8, 0.09); tone(1046, 0.5, 0.6, 0.015, 'square'); }
        if (kind === 3) { tone(55, 0, 3.2, 0.09); tone(82.4, 0.3, 2.8, 0.04); }
        if (kind === 4) { noise(0.35, 600, 0.5, 0.12); tone(41, 0, 1.4, 0.08, 'sawtooth'); }
        if (kind === 5) { tone(659.25, 0, 1.8, 0.05); tone(987.77, 0.12, 2.2, 0.035); }
    } catch (error) { /* audio is optional */ }
}

function actMomentDim(ms, level) {
    if (World.prefs.reduceMotion()) return;
    const veil = el('div', 'act-moment-veil');
    veil.style.setProperty('--veil', String(level));
    veil.style.setProperty('--veil-ms', ms + 'ms');
    document.getElementById('os-layer')?.appendChild(veil);
    setTimeout(() => veil.remove(), ms + 50);
}

function playActMoment(act) {
    if (actMomentBusy()) { setTimeout(() => playActMoment(act), 4000); return; }
    const calm = World.prefs.reduceScares() || World.prefs.reduceMotion();
    actMomentSound(act);
    if (act === 2) {
        if (!calm && typeof CrtGlitch !== 'undefined') CrtGlitch._test.rollBar();
        if (typeof KBit !== 'undefined' && KBit.visible) setTimeout(() => KBit.say('did you hear that, {name}? it came from inside the computer.'), 1800);
    }
    if (act === 3) {
        actMomentDim(3400, 0.45);
        actMomentClock = '11:47 PM'; // the taskbar clock reads this every second
        setTimeout(() => { actMomentClock = null; }, 2800);
    }
    if (act === 4) {
        if (!calm && typeof CrtGlitch !== 'undefined') { CrtGlitch._test.tear(); setTimeout(() => CrtGlitch._test.split(), 300); }
        actMomentDim(900, 0.25);
    }
    if (act === 5) {
        actMomentDim(2200, 0.3);
        setTimeout(() => showTrayBalloon({ title: 'Session 0317', icon: 'logoff', duration: 9000,
            text: 'Another user is still logged on to this computer.' }), 2600);
    }
    window.dispatchEvent(new CustomEvent('knoxia:act-moment', { detail: { act } }));
}

World.on('act', ({ act, previous }) => {
    if (!(act > previous) || act < 2 || act > 5) return; // forward only; the ending (6) has its own scene
    setTimeout(() => playActMoment(act), 3500);
});
