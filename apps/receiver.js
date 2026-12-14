/**
 * KnoxiaOS — apps/receiver.js
 * KNOX-01 Receiver (story steps 4-5). Installed by reading offline message.txt.
 *
 * A dial from 88.00 to 108.00 MHz with live static. Stations:
 *   102.14  Morse: SILVER (password half one)       → flag freq10214
 *   103.08  Voice counting down, then cut off       → flag freq10308 (side)
 *    91.47  Numbers station: "one one four seven"   → flag freq9147 (found via tracert)
 *    96.50  KNOXIA FM: one of Ramsey's demos, faint (just for fun)
 * The frequencies 102.14 and 103.08 come from voice note fragments.txt (02:14, 03:08).
 *
 * Controls: drag the knob or the dial strip, mouse wheel, ←/→ (0.01), Shift+←/→ (0.10),
 * PageUp/PageDown (1.00), or the step buttons.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const RECEIVER_MIN = 88, RECEIVER_MAX = 108;
const RECEIVER_LOCK = 0.02;      // MHz either side counts as locked
const RECEIVER_CAPTURE = 0.30;   // MHz either side where the station starts to come through
const MORSE_UNIT = 0.085;        // seconds per dot
const MORSE_TABLE = { S: '...', I: '..', L: '.-..', V: '...-', E: '.', R: '.-.' };
const RECEIVER_STATIONS = [
    { id: 'morse', freq: 102.14, flag: 'freq10214', kind: 'morse', word: 'SILVER' },
    { id: 'countdown', freq: 103.08, flag: 'freq10308', kind: 'clip', url: './audio/rx_10308.mp3', gapAfter: 3.5,
      words: [['five', 0.3], ['four', 1.5], ['three', 2.7], ['two', 3.9], ['on—', 5.1]], tail: '[signal lost]' },
    { id: 'numbers', freq: 91.47, flag: 'freq9147', kind: 'clip', url: './audio/rx_9147.mp3', gapAfter: 2.5, flagAfter: 8.2,
      words: [['one', 1.56], ['one', 3.33], ['four', 5.11], ['seven', 6.97], ['one', 10.12], ['one', 11.9], ['four', 13.67], ['seven', 15.53]] },
    { id: 'radio', freq: 96.50, kind: 'radio', url: './music/track_02.mp3', label: 'KNOXIA FM' },
];
const RECEIVER_FREQ_KEY = 'knoxia_receiver_freq';
// Dial scale uses 3%-97% of the strip so the 88 and 108 labels aren't clipped.
const rxPct = f => 3 + (f - RECEIVER_MIN) / (RECEIVER_MAX - RECEIVER_MIN) * 94;

function openReceiver() {
    const existing = windows.find(w => w.id === 'receiver');
    if (existing) { existing.minimized ? restoreWindow('receiver') : focusWindow('receiver'); return existing; }

    let freq = 94.30;
    try { freq = Number(localStorage.getItem(RECEIVER_FREQ_KEY)) || 94.30; } catch (error) {}
    freq = Math.min(RECEIVER_MAX, Math.max(RECEIVER_MIN, freq));

    // ── UI ──
    const body = el('div', 'rx');
    body.tabIndex = 0;
    const face = el('div', 'rx-face');
    const brand = el('div', 'rx-brand'); brand.innerHTML = '<b>KNOX-01</b><span>REMOTE RECEIVER</span>';
    const lcd = el('div', 'rx-lcd');
    const lcdFreq = el('div', 'rx-lcd-freq');
    const lcdUnit = el('div', 'rx-lcd-unit'); lcdUnit.textContent = 'MHz';
    const lcdState = el('div', 'rx-lcd-state');
    lcd.append(lcdFreq, lcdUnit, lcdState);
    const meter = el('div', 'rx-meter'); meter.setAttribute('aria-hidden', 'true');
    const meterBars = Array.from({ length: 12 }, () => { const b = el('i'); meter.appendChild(b); return b; });
    face.append(brand, lcd, meter);

    const dial = el('div', 'rx-dial');
    dial.setAttribute('role', 'slider');
    dial.setAttribute('aria-label', 'Frequency');
    dial.setAttribute('aria-valuemin', String(RECEIVER_MIN));
    dial.setAttribute('aria-valuemax', String(RECEIVER_MAX));
    for (let f = RECEIVER_MIN; f <= RECEIVER_MAX; f += 0.5) {
        const tick = el('i', Number.isInteger(f) ? (f % 2 === 0 ? 'rx-tick rx-tick-major' : 'rx-tick rx-tick-mid') : 'rx-tick');
        tick.style.left = rxPct(f) + '%';
        dial.appendChild(tick);
        if (Number.isInteger(f) && f % 2 === 0) {
            const num = el('span', 'rx-num'); num.textContent = String(f);
            num.style.left = tick.style.left;
            dial.appendChild(num);
        }
    }
    const needle = el('div', 'rx-needle');
    dial.appendChild(needle);

    const controls = el('div', 'rx-controls');
    const stepButton = (label, delta, title) => {
        const b = el('button', 'rx-step'); b.type = 'button'; b.textContent = label; b.title = title;
        b.addEventListener('click', () => setFreq(freq + delta));
        return b;
    };
    const knob = el('div', 'rx-knob'); knob.title = 'Drag to tune';
    const knobMark = el('i'); knob.appendChild(knobMark);
    const vol = document.createElement('input'); vol.type = 'range'; vol.min = '0'; vol.max = '100';
    vol.value = readSetting('receiver_volume', '70'); vol.className = 'rx-volume'; vol.setAttribute('aria-label', 'Volume');
    const volLabel = el('label', 'rx-vol-label'); volLabel.textContent = 'VOL'; volLabel.appendChild(vol);
    controls.append(stepButton('«', -1, '-1.00 MHz'), stepButton('‹', -0.01, '-0.01 MHz'), knob, stepButton('›', 0.01, '+0.01 MHz'), stepButton('»', 1, '+1.00 MHz'), volLabel);

    const readout = el('div', 'rx-readout'); readout.setAttribute('aria-live', 'polite');
    const readTitle = el('div', 'rx-read-title'); readTitle.textContent = 'SIGNAL';
    const readText = el('div', 'rx-read-text');
    readout.append(readTitle, readText);

    body.append(face, dial, controls, readout);
    const winObj = createWindow({ id: 'receiver', title: 'KNOX-01 Receiver', width: 520, height: 400, iconType: 'receiver', content: body, resizable: false });
    document.querySelector('.tray-receiver')?.classList.remove('is-blinking');

    // ── Audio ──
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const master = ctx.createGain(); master.gain.value = Number(vol.value) / 100 * 0.8; master.connect(mixOut(ctx, 'music'));
    // Radio voicing: everything passes through a small-speaker band-pass.
    const speaker = ctx.createBiquadFilter(); speaker.type = 'bandpass'; speaker.frequency.value = 1500; speaker.Q.value = 0.55;
    speaker.connect(master);

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = noiseBuffer; noise.loop = true;
    const noiseGain = ctx.createGain(); noiseGain.gain.value = 0.22;
    noise.connect(noiseGain); noiseGain.connect(speaker); noise.start();
    const hum = ctx.createOscillator(); hum.frequency.value = 50; const humGain = ctx.createGain(); humGain.gain.value = 0.015;
    hum.connect(humGain); humGain.connect(master); hum.start();

    function morseBuffer(word) {
        const events = []; let t = 0.4;
        [...word].forEach((letter, li) => {
            [...MORSE_TABLE[letter]].forEach((symbol, si) => {
                const len = symbol === '.' ? 1 : 3;
                events.push({ start: t, len: len * MORSE_UNIT, symbol, letter: li, first: si === 0 });
                t += (len + 1) * MORSE_UNIT;
            });
            t += 2 * MORSE_UNIT; // letter gap (3 units total)
        });
        const duration = t + 2.2;
        const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
        const data = buffer.getChannelData(0); const sr = ctx.sampleRate; const ramp = 0.006 * sr;
        events.forEach(e => {
            const s = Math.floor(e.start * sr), n = Math.floor(e.len * sr);
            for (let i = 0; i < n; i++) {
                const env = Math.min(1, i / ramp, (n - i) / ramp);
                data[s + i] = Math.sin(2 * Math.PI * 690 * (s + i) / sr) * 0.6 * env;
            }
        });
        return { buffer, events, duration };
    }

    const stationState = {};
    RECEIVER_STATIONS.forEach(station => {
        const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(speaker);
        stationState[station.id] = { station, gain, source: null, loaded: false, startedAt: 0, duration: 0, lockedFor: 0 };
    });
    // Morse is generated locally.
    (function startMorse() {
        const st = stationState.morse; const { buffer, events, duration } = morseBuffer(st.station.word);
        st.events = events; st.duration = duration;
        st.source = ctx.createBufferSource(); st.source.buffer = buffer; st.source.loop = true;
        st.source.connect(st.gain); st.source.start(); st.startedAt = ctx.currentTime; st.loaded = true;
    })();
    // Voice clips are small files, loaded and looped with a gap of silence.
    async function loadClip(st) {
        if (st.loading || st.loaded) return;
        st.loading = true;
        try {
            const response = await fetch(st.station.url);
            const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
            const total = Math.ceil((decoded.duration + st.station.gapAfter) * decoded.sampleRate);
            const padded = ctx.createBuffer(1, total, decoded.sampleRate);
            padded.getChannelData(0).set(decoded.getChannelData(0));
            st.source = ctx.createBufferSource(); st.source.buffer = padded; st.source.loop = true;
            st.source.connect(st.gain); st.source.start(); st.startedAt = ctx.currentTime;
            st.duration = padded.duration; st.loaded = true;
        } catch (error) { st.loading = false; }
    }
    // KNOXIA FM streams a demo through the same speaker, only once tuned near.
    let radioAudio = null;
    function ensureRadio(st) {
        if (radioAudio) return;
        radioAudio = new Audio(st.station.url); radioAudio.loop = true; radioAudio.crossOrigin = 'anonymous';
        const node = ctx.createMediaElementSource(radioAudio); node.connect(st.gain);
        radioAudio.play().catch(() => {}); st.loaded = true;
    }

    // ── Tuning ──
    const round2 = value => Math.round(value * 100) / 100;
    function setFreq(value) {
        freq = round2(Math.min(RECEIVER_MAX, Math.max(RECEIVER_MIN, value)));
        try { localStorage.setItem(RECEIVER_FREQ_KEY, String(freq)); } catch (error) {}
        renderDial();
        updateAudio();
    }
    function renderDial() {
        lcdFreq.textContent = freq.toFixed(2);
        needle.style.left = rxPct(freq) + '%';
        knobMark.style.transform = `rotate(${(freq - RECEIVER_MIN) * 36}deg)`;
        dial.setAttribute('aria-valuenow', freq.toFixed(2));
    }
    let nearest = null, strength = 0, locked = false;
    function updateAudio() {
        nearest = null; strength = 0;
        RECEIVER_STATIONS.forEach(station => {
            const d = Math.abs(freq - station.freq);
            const s = d >= RECEIVER_CAPTURE ? 0 : Math.pow(1 - d / RECEIVER_CAPTURE, 2);
            const st = stationState[station.id];
            if (s > 0) {
                if (station.kind === 'clip') loadClip(st);
                if (station.kind === 'radio') ensureRadio(st);
            }
            const level = station.kind === 'radio' ? s * 0.35 : s;
            st.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.05);
            // Slightly off-tune stations warble.
            if (st.source && station.kind !== 'radio') st.source.playbackRate.setTargetAtTime(1 + (freq - station.freq) * 0.25, ctx.currentTime, 0.05);
            if (s > strength) { strength = s; nearest = station; }
        });
        locked = !!nearest && Math.abs(freq - nearest.freq) <= RECEIVER_LOCK;
        noiseGain.gain.setTargetAtTime(0.22 * (1 - 0.88 * strength), ctx.currentTime, 0.05);
        const lit = Math.round(strength * meterBars.length);
        meterBars.forEach((bar, index) => bar.classList.toggle('on', index < lit));
        lcdState.textContent = locked ? 'LOCKED' : strength > 0.05 ? 'SIGNAL' : 'NO CARRIER';
        lcd.classList.toggle('is-locked', locked);
        if (!nearest) readText.textContent = '';
    }

    // ── Transcript + flags ──
    let lastTick = ctx.currentTime, raf = 0;
    function tick() {
        raf = requestAnimationFrame(tick);
        const now = ctx.currentTime, dt = Math.min(0.25, now - lastTick); lastTick = now;
        RECEIVER_STATIONS.forEach(station => {
            const st = stationState[station.id];
            const isLocked = locked && nearest === station;
            st.lockedFor = isLocked ? st.lockedFor + dt : 0;
        });
        if (!nearest || !strength) return;
        const st = stationState[nearest.id];
        if (!st.loaded) { readText.textContent = locked ? 'acquiring...' : ''; return; }
        if (nearest.kind === 'radio') {
            readText.textContent = locked ? `${nearest.label} · now playing: Untitled (Instrumental, 2025)` : 'music, very faint';
            return;
        }
        if (!locked) { readText.textContent = nearest.kind === 'morse' ? 'tones, broken up' : 'a voice, too faint to make out'; return; }
        const position = ((now - st.startedAt) % st.duration + st.duration) % st.duration;
        if (nearest.kind === 'morse') {
            // Show the dots and dashes received so far in this cycle, grouped by letter.
            let text = ''; let prevLetter = -1;
            st.events.forEach(e => {
                if (e.start > position) return;
                if (e.letter !== prevLetter && prevLetter !== -1) text += '   ';
                text += e.symbol === '.' ? '·' : '−';
                prevLetter = e.letter;
            });
            readText.textContent = text || '...';
            if (st.lockedFor >= st.duration) World.setFlag(nearest.flag);
        } else {
            const heard = nearest.words.filter(([, at]) => at <= position).map(([w]) => w);
            let text = heard.join(' ... ');
            if (nearest.tail && position > nearest.words.at(-1)[1] + 0.6) text += '   ' + nearest.tail;
            readText.textContent = text ? `[voice] ${text}` : '[carrier]';
            const needed = nearest.flagAfter || (st.duration - nearest.gapAfter);
            if (st.lockedFor >= needed) World.setFlag(nearest.flag);
        }
    }
    tick();

    // ── Input ──
    body.addEventListener('keydown', event => {
        const step = event.shiftKey ? 0.1 : 0.01;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') { event.preventDefault(); setFreq(freq - step); }
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') { event.preventDefault(); setFreq(freq + step); }
        if (event.key === 'PageDown') { event.preventDefault(); setFreq(freq - 1); }
        if (event.key === 'PageUp') { event.preventDefault(); setFreq(freq + 1); }
    });
    body.addEventListener('wheel', event => { event.preventDefault(); setFreq(freq + (event.deltaY < 0 ? 1 : -1) * (event.shiftKey ? 0.1 : 0.01)); }, { passive: false });
    const dialToFreq = clientX => { const r = dial.getBoundingClientRect(); const pct = ((clientX - r.left) / r.width * 100 - 3) / 94; return RECEIVER_MIN + Math.min(1, Math.max(0, pct)) * (RECEIVER_MAX - RECEIVER_MIN); };
    dial.addEventListener('pointerdown', event => {
        dial.setPointerCapture(event.pointerId); setFreq(dialToFreq(event.clientX));
        const move = e => setFreq(dialToFreq(e.clientX));
        const up = () => { dial.removeEventListener('pointermove', move); dial.removeEventListener('pointerup', up); };
        dial.addEventListener('pointermove', move); dial.addEventListener('pointerup', up);
    });
    knob.addEventListener('pointerdown', event => {
        knob.setPointerCapture(event.pointerId);
        let lastX = event.clientX;
        const move = e => { const dx = e.clientX - lastX; lastX = e.clientX; setFreq(freq + dx * (e.shiftKey ? 0.05 : 0.01)); };
        const up = () => { knob.removeEventListener('pointermove', move); knob.removeEventListener('pointerup', up); };
        knob.addEventListener('pointermove', move); knob.addEventListener('pointerup', up);
    });
    vol.addEventListener('input', () => { master.gain.setTargetAtTime(Number(vol.value) / 100 * 0.8, ctx.currentTime, 0.05); writeSetting('receiver_volume', vol.value); });
    vol.addEventListener('keydown', event => event.stopPropagation());

    // ── Cleanup when the window closes ──
    const observer = new MutationObserver(() => {
        if (winObj.el.isConnected) return;
        observer.disconnect(); cancelAnimationFrame(raf);
        try { radioAudio?.pause(); } catch (error) {}
        ctx.close();
    });
    observer.observe(document.getElementById('desktop'), { childList: true });

    renderDial(); updateAudio();
    setTimeout(() => body.focus(), 80);
    return winObj;
}
