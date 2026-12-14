/**
 * KnoxiaOS — apps/answering-machine.js
 * A 2004 answering machine (the hint system's voice).
 *
 * Messages are stored in localStorage. Story files add them with
 * voicemailAdd({ id, from, text, at? }). New messages blink a cassette icon in
 * the tray and show the XP balloon. Playback runs a synthesized "phone line"
 * voice (formant babble, band-limited to telephone range, tape hiss and
 * wow) while the words type out in sync, like a transcript on the display.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const VOICEMAIL_STORE = 'knoxia_voicemail';
const voicemailState = (() => {
    let s = { messages: [] };
    try { s = Object.assign(s, JSON.parse(localStorage.getItem(VOICEMAIL_STORE) || '{}')); } catch (error) {}
    return s;
})();
const voicemailSave = () => { try { localStorage.setItem(VOICEMAIL_STORE, JSON.stringify(voicemailState)); } catch (error) {} };
const voicemailStamp = () => {
    const s = World.stockholm();
    const weekday = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(Date.UTC(s.year, s.month - 1, s.day)).getUTCDay()];
    return `${weekday} ${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}`;
};

// Seed: two messages from the night itself, already heard.
[
    { id: 'vm_mamma', from: 'mamma', at: 'WED 19:12', heard: true, voice: 'f',
      text: "hej ramsey, it's mamma. i'm working late tonight. there's lasagne in the fridge, heat it up properly. and don't stay up all night with the music, okay? you have school. puss puss." },
    { id: 'vm_dmoney', from: 'D-Money', at: 'WED 22:58', heard: true, voice: 'm',
      text: "yo, it's me. call me back when the track's done. for real, i wanna hear it before school tomorrow. don't let that computer eat it again." },
].reverse().forEach(m => { if (!voicemailState.messages.some(x => x.id === m.id)) voicemailState.messages.unshift(m); });
voicemailSave();

function voicemailUnheard() { return voicemailState.messages.filter(m => !m.heard).length; }

function voicemailAdd({ id, from = 'UNKNOWN', text, at, voice = 'a', quiet = false }) {
    if (voicemailState.messages.some(m => m.id === id)) return false;
    voicemailState.messages.push({ id, from, text, at: at || voicemailStamp(), heard: false, voice });
    voicemailSave();
    voicemailTray();
    window.dispatchEvent(new CustomEvent('knoxia:voicemail-changed'));
    const osOn = document.getElementById('os-layer')?.style.display !== 'none' && document.getElementById('taskbar');
    if (!quiet && osOn) {
        voicemailRing();
        showTrayBalloon({ title: 'Answering Machine', icon: 'phone', duration: 9000,
            text: `You have ${voicemailUnheard()} new message${voicemailUnheard() === 1 ? '' : 's'}.`, onClick: () => launchApp('answering_machine') });
    }
    return true;
}

// Cassette icon in the tray while there are new messages (called on boot too).
function voicemailTray() {
    const tray = document.querySelector('#system-tray .tray-icons'); if (!tray) return;
    let icon = document.getElementById('tray-voicemail');
    const n = voicemailUnheard();
    if (!n) { icon?.remove(); return; }
    if (!icon) {
        icon = el('div', 'tray-icon tray-voicemail is-blinking'); icon.id = 'tray-voicemail';
        icon.appendChild(makeXPIcon('phone', 16));
        icon.addEventListener('click', event => { event.stopPropagation(); launchApp('answering_machine'); });
        tray.prepend(icon);
    }
    icon.title = `${n} new message${n === 1 ? '' : 's'}`;
}

function voicemailRing() {
    // two short old-phone rings, then the machine picks up
    const ctx = typeof IntroKit !== 'undefined' ? IntroKit.ctx?.() : null;
    if (!ctx || !settingEnabled('ui_sounds', true)) return;
    const t0 = ctx.currentTime;
    [0, 0.5].forEach(offset => {
        [440, 480].forEach(f => {
            const o = ctx.createOscillator(), g = ctx.createGain();
            o.frequency.value = f; o.type = 'sine';
            g.gain.setValueAtTime(0.0001, t0 + offset); g.gain.exponentialRampToValueAtTime(0.025, t0 + offset + 0.02);
            g.gain.setValueAtTime(0.025, t0 + offset + 0.36); g.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.4);
            o.connect(g); g.connect(mixOut(ctx, 'voices')); o.start(t0 + offset); o.stop(t0 + offset + 0.42);
        });
    });
}

// ── The phone-line voice ──────────────────────────────────────────────────
function voicemailVoice(text, voice, onWord) {
    const ctx = typeof IntroKit !== 'undefined' ? IntroKit.ctx?.() : null;
    const words = text.split(/\s+/);
    const msPerWord = 330;
    let stopped = false, timers = [];
    const total = words.length * msPerWord + 600;
    words.forEach((w, i) => timers.push(setTimeout(() => !stopped && onWord(i), 300 + i * msPerWord)));
    if (!ctx || !settingEnabled('ui_sounds', true)) {
        return { duration: total, stop() { stopped = true; timers.forEach(clearTimeout); } };
    }
    const t0 = ctx.currentTime + 0.3;
    const base = voice === 'f' ? 205 : voice === 'm' ? 112 : 132; // 'a' is the Administrator: lower, tired
    const out = ctx.createGain(); out.gain.value = 0.9;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 320;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
    const shaper = ctx.createWaveShaper(); const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.2); } shaper.curve = curve;
    out.connect(shaper); shaper.connect(hp); hp.connect(lp); lp.connect(mixOut(ctx, 'voices'));
    // glottal source
    const src = ctx.createOscillator(); src.type = 'sawtooth';
    const wow = ctx.createOscillator(), wowGain = ctx.createGain(); wow.frequency.value = 0.7; wowGain.gain.value = base * 0.015;
    wow.connect(wowGain); wowGain.connect(src.frequency); wow.start(t0);
    const amp = ctx.createGain(); amp.gain.value = 0;
    const formants = [[0, 1], [0, 0.5], [0, 0.18]].map(() => { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 7; return f; });
    const fGains = [1, 0.55, 0.25].map(v => { const g = ctx.createGain(); g.gain.value = v * 3.2; return g; });
    src.connect(amp); formants.forEach((f, i) => { amp.connect(f); f.connect(fGains[i]); fGains[i].connect(out); });
    const VOWELS = [[730, 1090, 2440], [530, 1840, 2480], [270, 2290, 3010], [570, 840, 2410], [300, 870, 2240], [640, 1190, 2390]];
    let t = t0;
    words.forEach((word, wi) => {
        const syll = Math.max(1, Math.min(4, (word.match(/[aeiouy]+/gi) || []).length));
        const each = (msPerWord / 1000 - 0.06) / syll;
        for (let s = 0; s < syll; s++) {
            const v = VOWELS[(word.charCodeAt(s % word.length) + s) % VOWELS.length];
            const pitch = base * (1 + 0.12 * Math.sin(wi * 0.9 + s) - (wi === words.length - 1 ? 0.15 : 0)) * (/[?]$/.test(word) && s === syll - 1 ? 1.25 : 1);
            src.frequency.setValueAtTime(pitch, t);
            formants.forEach((f, i) => f.frequency.setTargetAtTime(v[i] * (voice === 'f' ? 1.15 : 1), t, 0.02));
            amp.gain.setTargetAtTime(0.5, t, 0.012);
            amp.gain.setTargetAtTime(0.04, t + each * 0.75, 0.02);
            t += each;
        }
        if (/[.,!?]$/.test(word)) { amp.gain.setTargetAtTime(0, t, 0.02); t += 0.18; }
        t += 0.06;
    });
    amp.gain.setTargetAtTime(0, t, 0.03);
    src.start(t0); src.stop(t + 0.3); wow.stop(t + 0.3);
    // tape hiss for the whole message
    const noise = IntroKit.noise((t - ctx.currentTime + 0.8) * 1000, { volume: 0.012, freq: 3000, q: 0.4 });
    return {
        duration: (t - ctx.currentTime) * 1000 + 400,
        stop() { stopped = true; timers.forEach(clearTimeout); try { amp.gain.cancelScheduledValues(ctx.currentTime); amp.gain.setValueAtTime(0, ctx.currentTime); src.stop(); } catch (e) {} noise?.stop(); },
    };
}

// ── The app ───────────────────────────────────────────────────────────────
function openAnsweringMachine() {
    const existing = windows.find(w => w.id === 'answering_machine');
    if (existing) { existing.minimized ? restoreWindow('answering_machine') : focusWindow('answering_machine'); return existing; }
    const body = el('div', 'am');
    body.innerHTML = `
        <div class="am-deck">
            <div class="am-brand"><b>KNOX-TEL</b><span>DIGITAL ANSWERING SYSTEM 2000</span></div>
            <div class="am-top">
                <div class="am-led"><span class="am-count">00</span><small>MESSAGES</small></div>
                <div class="am-tape"><i></i><i></i></div>
            </div>
            <div class="am-display"><div class="am-from"></div><div class="am-text"></div></div>
            <div class="am-buttons">
                <button type="button" data-a="prev" title="Previous">◀◀</button>
                <button type="button" data-a="play" class="am-play" title="Play">▶ PLAY</button>
                <button type="button" data-a="next" title="Next">▶▶</button>
                <button type="button" data-a="stop" title="Stop">■</button>
            </div>
            <div class="am-list"></div>
        </div>`;
    const winObj = createWindow({ id: 'answering_machine', title: 'Answering Machine', width: 400, height: 470, iconType: 'phone', content: body, resizable: false });
    const count = body.querySelector('.am-count'), from = body.querySelector('.am-from'), text = body.querySelector('.am-text'), list = body.querySelector('.am-list');
    let index = Math.max(0, voicemailState.messages.findIndex(m => !m.heard));
    if (!voicemailState.messages.some(m => !m.heard)) index = voicemailState.messages.length - 1;
    let playing = null;

    function render() {
        const n = voicemailUnheard();
        count.textContent = String(n || voicemailState.messages.length).padStart(2, '0');
        count.parentElement.classList.toggle('is-new', n > 0);
        list.innerHTML = '';
        voicemailState.messages.forEach((m, i) => {
            const row = el('div', 'am-row' + (i === index ? ' selected' : '') + (m.heard ? '' : ' unheard'));
            const a = el('span'); a.textContent = `${String(i + 1).padStart(2, '0')}  ${m.at}`;
            const b = el('span'); b.textContent = m.from;
            row.append(a, b);
            row.addEventListener('click', () => { stop(); index = i; render(); showIdle(); });
            list.appendChild(row);
        });
        list.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
    }
    function showIdle() {
        const m = voicemailState.messages[index];
        from.textContent = m ? `MSG ${index + 1} · ${m.at} · ${m.from}` : 'NO MESSAGES';
        text.textContent = m ? (m.heard ? m.text : 'Press PLAY.') : '';
    }
    function stop() { playing?.stop(); playing = null; body.classList.remove('is-playing'); }
    function play() {
        const m = voicemailState.messages[index]; if (!m) return;
        stop();
        body.classList.add('is-playing');
        from.textContent = `MSG ${index + 1} · ${m.at} · ${m.from}`;
        text.textContent = '';
        IntroKit.tone(1000, 220, { type: 'sine', volume: 0.03 });
        const words = m.text.split(/\s+/);
        setTimeout(() => {
            if (!winObj.el.isConnected) return;
            playing = voicemailVoice(m.text, m.voice, i => { text.textContent = words.slice(0, i + 1).join(' '); text.scrollTop = text.scrollHeight; });
            const mine = playing;
            setTimeout(() => {
                if (playing !== mine) return;
                text.textContent = m.text;
                m.heard = true; voicemailSave(); voicemailTray();
                window.dispatchEvent(new CustomEvent('knoxia:voicemail-changed'));
                stop(); render();
                IntroKit.tone(1000, 140, { type: 'sine', volume: 0.025 });
                // carry on to the next new message, like the real thing
                const nextNew = voicemailState.messages.findIndex(x => !x.heard);
                if (nextNew >= 0) { index = nextNew; render(); setTimeout(() => winObj.el.isConnected && play(), 1200); }
                else from.textContent = 'END OF MESSAGES';
            }, mine.duration);
        }, 450);
    }
    body.querySelector('.am-buttons').addEventListener('click', event => {
        const a = event.target.closest('button')?.dataset.a; if (!a) return;
        if (a === 'play') play();
        if (a === 'stop') { stop(); showIdle(); }
        if (a === 'prev') { stop(); index = Math.max(0, index - 1); render(); showIdle(); }
        if (a === 'next') { stop(); index = Math.min(voicemailState.messages.length - 1, index + 1); render(); showIdle(); }
    });
    const onChange = () => { if (!winObj.el.isConnected) { window.removeEventListener('knoxia:voicemail-changed', onChange); stop(); return; } if (!playing) render(); };
    window.addEventListener('knoxia:voicemail-changed', onChange);
    const watch = setInterval(() => { if (!winObj.el.isConnected) { clearInterval(watch); stop(); } }, 500);
    render(); showIdle();
    return winObj;
}
