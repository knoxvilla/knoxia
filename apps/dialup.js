/**
 * KnoxiaOS — apps/dialup.js
 * The first time Internet Explorer opens in a visit, the machine dials up
 * KNOX-NET: an XP "Connect" dialog and the full 56k handshake (dial tone,
 * DTMF, ring, answer tone, the screech), all synthesized. ~6 s, Cancel skips.
 * With UI sounds off it's a quick silent connect instead.
 *
 * dialUpConnect(onDone) returns true when it is handling the connection
 * (apps/internet-explorer.js then waits for onDone before loading the page).
 * Classic script sharing the os/ global scope.
 */
'use strict';

let dialUpDoneThisVisit = false;
window.addEventListener('knoxiaos:shutdown', () => { dialUpDoneThisVisit = false; });

function dialUpSound() {
    const ctx = typeof IntroKit !== 'undefined' ? IntroKit.ctx?.() : null;
    if (!ctx || !settingEnabled('ui_sounds', true)) return null;
    const out = ctx.createGain(); out.gain.value = 0.55; out.connect(mixOut(ctx, 'effects'));
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.connect(out); // phone line
    const t0 = ctx.currentTime + 0.05;
    const nodes = [];
    const tone = (freqs, start, dur, vol = 0.05, type = 'sine') => freqs.forEach(f => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + start); g.gain.linearRampToValueAtTime(vol, t0 + start + 0.01);
        g.gain.setValueAtTime(vol, t0 + start + dur - 0.01); g.gain.linearRampToValueAtTime(0, t0 + start + dur);
        o.connect(g); g.connect(lp); o.start(t0 + start); o.stop(t0 + start + dur + 0.02); nodes.push(o);
    });
    // dial tone, then DTMF for 0 8 1 1 4 7 0 3 1 7
    tone([350, 440], 0, 0.7, 0.04);
    const DTMF = { 0: [941, 1336], 1: [697, 1209], 3: [697, 1477], 4: [770, 1209], 7: [852, 1209], 8: [852, 1336] };
    '0811470317'.split('').forEach((d, i) => tone(DTMF[d], 0.85 + i * 0.13, 0.08, 0.045));
    // ring, answer tone with phase reversals
    tone([440, 480], 2.3, 0.6, 0.03);
    tone([2100], 3.05, 0.9, 0.035);
    // handshake: FSK chirps, then the famous noisy screech
    for (let i = 0; i < 10; i++) tone([i % 2 ? 1180 : 980], 4.0 + i * 0.045, 0.045, 0.035, 'square');
    const len = ctx.sampleRate * 2.4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const nz = ctx.createBufferSource(); nz.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(1800, t0 + 4.5); bp.frequency.linearRampToValueAtTime(2600, t0 + 5.3); bp.frequency.setValueAtTime(1200, t0 + 5.31); bp.frequency.linearRampToValueAtTime(3000, t0 + 6.6);
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0, t0 + 4.5); ng.gain.linearRampToValueAtTime(0.12, t0 + 4.6); ng.gain.setValueAtTime(0.12, t0 + 6.6); ng.gain.linearRampToValueAtTime(0, t0 + 6.9);
    nz.connect(bp); bp.connect(ng); ng.connect(lp); nz.start(t0 + 4.5); nz.stop(t0 + 6.95); nodes.push(nz);
    tone([1650], 4.55, 0.7, 0.025, 'sawtooth'); tone([2250, 1200], 5.3, 1.3, 0.02);
    return { stop() { try { out.gain.setTargetAtTime(0, ctx.currentTime, 0.03); nodes.forEach(n => { try { n.stop(); } catch (e) {} }); } catch (e) {} } };
}

function dialUpConnect(onDone) {
    if (dialUpDoneThisVisit) return false;
    dialUpDoneThisVisit = true;
    const id = 'dialup';
    const body = el('div', 'dialup');
    body.innerHTML = `
        <div class="dialup-art"><i class="dialup-pc"></i><b class="dialup-dots"><span></span><span></span><span></span></b><i class="dialup-pc"></i></div>
        <div class="dialup-status">Dialing 08-1147-0317...</div>
        <div class="dialup-actions"><button type="button" class="xp-button">Cancel</button></div>`;
    createWindow({ id, title: 'Connecting KNOX-NET...', width: 360, height: 200, iconType: 'internet', content: body, resizable: false });
    osWorking(id, true); // polish round 4 (U6)
    osWorking('internet_explorer', true);
    const status = body.querySelector('.dialup-status');
    const sound = dialUpSound();
    const quick = !sound;
    const steps = quick
        ? [[0, 'Connecting to KNOX-NET...'], [900, 'Verifying username and password...']]
        : [[0, 'Dialing 08-1147-0317...'], [2300, 'Waiting for the remote computer...'], [4000, 'Verifying username and password...'], [5600, 'Registering your computer on the network...']];
    const timers = steps.map(([ms, text]) => setTimeout(() => { status.textContent = text; }, ms));
    let finished = false;
    const finish = connected => {
        if (finished) return; finished = true;
        timers.forEach(clearTimeout); sound?.stop();
        osWorking('internet_explorer', false);
        closeWindow(id);
        if (connected) showTrayBalloon({ title: 'KNOX-NET is now connected', icon: 'internet', duration: 6000, text: 'Speed: 56.0 Kbps' });
        onDone();
    };
    timers.push(setTimeout(() => finish(true), quick ? 1700 : 7000));
    body.querySelector('button').addEventListener('click', () => finish(false));
    const watch = setInterval(() => { if (!document.querySelector(`[data-win-id="${id}"]`)) { clearInterval(watch); finish(false); } }, 300);
    return true;
}
