/**
 * KnoxiaOS — os/meteor.js
 * The meteor that hits Bliss.
 *
 * Everything you see is worked out from two shared moments:
 *   impactAt   when it hit (ms)
 *   rainAt     when rain first reached the burning hill (ms), or null
 * so every visitor sees exactly the same state of the hill, however late
 * they arrive. Stages:
 *
 *   -5.5 s   the meteor comes in from the upper right, swelling, lighting the sky and hill
 *    0 s     impact: white flash, a shockwave ring bending the picture, the screen shakes
 *    0–90 s  the fire front spreads out across the grass; smoke billows; the sky turns red
 *    later   the smoke thins to a haze, but the grass keeps burning
 *   rain     the fire dies down over an hour (not at once), steam rises
 *   then     the hill is charred; over 4 days green creeps back, the crater fades last
 *
 * The visuals are in os/living-wallpaper.js (setMeteor); this file drives them,
 * keeps the shared event in sync (Supabase, live), announces it, plays the
 * sounds, reports rain and runs the ORBIT command (the puzzle trigger).
 * Debug (local only, nobody else sees it): KnoxiaMeteor.debug({ at: seconds
 * after impact, rainAgo: seconds since rain began, freeze: true }) / .clear().
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const KnoxiaMeteor = (() => {
    const CRATER = { u: 0.40, v: 0.602 };   // on the left half of the hill, below the crest
    const STREAK_S = 5.5; // a long, terrifying approach
    const FIRE_DIES_MS = 60 * 60 * 1000;    // after rain begins
    const STEAM_AFTER_MS = 15 * 60 * 1000;  // steam lingers after the last flames
    const REGROW_MS = 4 * 24 * 60 * 60 * 1000;

    let event = null;   // { impactAt, rainAt }
    let timer = 0, lastPush = 0;

    function stateAt(now) {
        if (!event) return { on: 0 };
        const t = (now - event.impactAt) / 1000;
        if (t < -STREAK_S) return { on: 0 };
        const calm = World.prefs.reduceScares() || World.prefs.reduceMotion();
        const s = { on: 1, u: CRATER.u, v: CRATER.v, streak: 0, impact: -1, boom: 0, burnR: 0, fireAmt: 0, smoke: 0, char: 0, regrow: 0, skyFire: 0, steam: 0 };
        if (t < 0) { s.streak = (t + STREAK_S) / STREAK_S; return s; }
        s.boom = (t < 0.15 ? 1 : Math.exp(-(t - 0.15) * 2.4)) * (calm ? 0.3 : 1); // held white-out, then burns down
        s.impact = t < 9 ? t : -1; // shockwave (first 3 s, not with Reduce motion) and fireball (9 s)
        s.noShock = World.prefs.reduceMotion() ? 1 : 0;
        s.burnR = 1.75 * (1 - Math.exp(-t / 32));
        s.char = Math.min(1, t / 18);
        // fire: flares up, then burns steadily until rain wins
        let fire = Math.min(1, t / 3) * (t < 120 ? 1 : 0.86);
        if (event.rainAt) {
            const r = Math.max(0, now - event.rainAt) / FIRE_DIES_MS;
            fire *= Math.max(0, 1 - r) ** 1.6;
            const sinceOut = (now - event.rainAt - FIRE_DIES_MS);
            s.steam = Math.min(1, (now - event.rainAt) / 90000) * (sinceOut < 0 ? 0.55 + 0.45 * (1 - r) : Math.max(0, 1 - sinceOut / STEAM_AFTER_MS));
            if (sinceOut > 0) s.regrow = Math.min(1, sinceOut / REGROW_MS);
        }
        s.fireAmt = fire;
        s.smoke = Math.min(1, t / 14) * (0.28 + 0.72 * Math.exp(-Math.max(0, t - 50) / 160)) * (0.25 + 0.75 * Math.min(1, fire * 1.3));
        s.skyFire = Math.min(1, t / 6) * (0.4 + 0.6 * Math.exp(-Math.max(0, t - 60) / 300)) * Math.min(1, fire * 1.2) + s.smoke * 0.1;
        if (s.regrow >= 1) return { on: 0 };
        return s;
    }

    let frozenAt = null; // debug: hold one moment (ms on the event clock)
    function push(force) {
        if (typeof KnoxiaLiving === 'undefined' || !KnoxiaLiving.active) return;
        const now = frozenAt ?? Date.now();
        // While animating, ~12 pushes a second; in still mode only every 5 s (each push redraws).
        const every = KnoxiaLiving.animating ? 80 : 5000;
        if (!force && now - lastPush < every) return;
        lastPush = now;
        KnoxiaLiving.setMeteor(stateAt(now));
    }
    // A white-out over the whole screen (windows and icons too), held for a
    // moment, then burning down through orange. Gentler with Reduce scares.
    function whiteout() {
        const os = document.getElementById('os-layer'); if (!os) return;
        const calm = World.prefs.reduceScares();
        const v = el('div', 'meteor-whiteout' + (calm ? ' is-calm' : ''));
        os.appendChild(v);
        setTimeout(() => v.remove(), 2600);
        if (!calm && !World.prefs.reduceMotion() && typeof CrtGlitch !== 'undefined') {
            setTimeout(() => CrtGlitch._test.tear(), 120); setTimeout(() => CrtGlitch._test.split(), 420); setTimeout(() => CrtGlitch._test.rollBar(), 900);
        }
    }
    function shake() {
        whiteout();
        if (World.prefs.reduceMotion() || World.prefs.reduceScares()) return;
        const el = document.getElementById('desktop'); if (!el) return;
        const start = performance.now();
        const step = () => {
            const t = (performance.now() - start) / 1000;
            if (t > 3) { el.style.transform = ''; return; }
            const a = 38 * Math.exp(-t * 2.1), punch = 1 + 0.06 * Math.exp(-t * 7), rot = (Math.random() - 0.5) * 1.6 * Math.exp(-t * 3);
            el.style.transform = `translate(${(Math.random() - 0.5) * a}px, ${(Math.random() - 0.5) * a}px) rotate(${rot}deg) scale(${punch})`;
            requestAnimationFrame(step);
        };
        step();
    }
    function run() {
        clearInterval(timer);
        if (!event) return;
        let shook = false;
        timer = setInterval(() => {
            if (document.hidden) return;
            const t = (Date.now() - event.impactAt) / 1000;
            if (!shook && t >= 0 && t < 2) { shook = true; shake(); }
            if (!event.debug || event.sound) {
                if (t > -STREAK_S && t < 0) Sound.roar(event.id, -t);
                if (t >= 0 && t < 2) Sound.boom(event.id);
                Sound.update(stateAt(frozenAt ?? Date.now()));
            }
            // a rumble that builds during the last two seconds of the approach
            const el = document.getElementById('desktop');
            if (el && t > -2 && t < 0 && !World.prefs.reduceMotion() && !World.prefs.reduceScares()) {
                const a = 4 * (1 + t / 2) ** 2;
                el.style.transform = `translate(${(Math.random() - 0.5) * a}px, ${(Math.random() - 0.5) * a}px)`;
            }
            push(t < 120); // keep it smooth during the first two minutes even in still mode
            if (stateAt(Date.now()).on === 0 && t > 0) { /* fully recovered */ }
        }, 80);
        push(true);
    }

    // ── sound (mixer: the approach and the boom are effects, the fire is ambience) ──
    const Sound = (() => {
        let ac = null, burn = null, hiss = null, roarDone = null, boomDone = null;
        const ctx = () => { if (!ac && typeof _uiAudioCtx !== 'undefined') ac = _uiAudioCtx; return ac; };
        function noiseBuffer(c, seconds, brown) {
            const b = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate), d = b.getChannelData(0);
            let last = 0;
            for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
            return b;
        }
        function loop(channel, brown, filterType, freq) {
            const c = ctx(); const src = c.createBufferSource(); src.buffer = noiseBuffer(c, 4, brown); src.loop = true;
            const f = c.createBiquadFilter(); f.type = filterType; f.frequency.value = freq;
            const g = c.createGain(); g.gain.value = 0;
            src.connect(f); f.connect(g); g.connect(mixOut(c, channel)); src.start();
            return { g, f, stop: () => { try { src.stop(); } catch (e) {} } };
        }
        // Approach: a whistle that drops in pitch (Doppler), a rumble that builds
        // underneath, and crackling plasma, all getting louder until the hit.
        function roar(id, secondsLeft) {
            const c = ctx(); if (!c || roarDone === id || !settingEnabled('ui_sounds', true)) return; roarDone = id;
            const dur = Math.max(0.5, secondsLeft), t0 = c.currentTime, out = mixOut(c, 'effects');
            const n = c.createBufferSource(); n.buffer = noiseBuffer(c, dur + 0.5, false);
            const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(160, t0); f.frequency.exponentialRampToValueAtTime(3200, t0 + dur);
            const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.55, t0 + dur); g.gain.setValueAtTime(0.0001, t0 + dur + 0.01);
            n.connect(f); f.connect(g); g.connect(out); n.start(t0); n.stop(t0 + dur + 0.05);
            const w = c.createOscillator(); w.type = 'sawtooth'; w.frequency.setValueAtTime(2600, t0); w.frequency.exponentialRampToValueAtTime(380, t0 + dur);
            const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 1400; wf.Q.value = 0.8;
            const wg = c.createGain(); wg.gain.setValueAtTime(0.0001, t0); wg.gain.exponentialRampToValueAtTime(0.06, t0 + dur * 0.8); wg.gain.setValueAtTime(0.0001, t0 + dur + 0.01);
            w.connect(wf); wf.connect(wg); wg.connect(out); w.start(t0); w.stop(t0 + dur + 0.05);
            const r = c.createBufferSource(); r.buffer = noiseBuffer(c, dur + 0.5, true);
            const rf = c.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 110;
            const rg = c.createGain(); rg.gain.setValueAtTime(0.0001, t0); rg.gain.exponentialRampToValueAtTime(1.4, t0 + dur); rg.gain.setValueAtTime(0.0001, t0 + dur + 0.01);
            r.connect(rf); rf.connect(rg); rg.connect(out); r.start(t0); r.stop(t0 + dur + 0.05);
            for (let i = 0; i < 26; i++) { // plasma crackle, denser near the end
                const at = t0 + dur * Math.sqrt(Math.random());
                const b = c.createBufferSource(); b.buffer = noiseBuffer(c, 0.03, false);
                const bf = c.createBiquadFilter(); bf.type = 'highpass'; bf.frequency.value = 2000 + Math.random() * 3000;
                const bg = c.createGain(); bg.gain.value = 0.08 + Math.random() * 0.15 * ((at - t0) / dur);
                b.connect(bf); bf.connect(bg); bg.connect(out); b.start(at);
            }
        }
        // A long dark room for the impact tail (generated impulse response).
        let verb = null;
        function reverb(c) {
            if (verb) return verb;
            const len = Math.floor(c.sampleRate * 5.5), ir = c.createBuffer(2, len, c.sampleRate);
            for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
            verb = c.createConvolver(); verb.buffer = ir;
            const vg = c.createGain(); vg.gain.value = 0.55; verb.connect(vg); vg.connect(mixOut(c, 'effects'));
            return verb;
        }
        // Impact: a crack, a sub drop driven into saturation, a long boom, a huge
        // tail, debris raining down, two aftershocks, then ringing ears while
        // everything else ducks for a few seconds.
        function boom(id) {
            const c = ctx(); if (!c || boomDone === id || !settingEnabled('ui_sounds', true)) return; boomDone = id;
            const t = c.currentTime + 0.12;
            const comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.4;
            const bus = c.createGain(); bus.gain.value = 1.0;
            const drive = c.createWaveShaper(); const curve = new Float32Array(1024);
            for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 3.2); } drive.curve = curve;
            bus.connect(drive); drive.connect(comp); comp.connect(mixOut(c, 'effects')); comp.connect(reverb(c));
            const env = (g, peak, attack, decay, at = t) => { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay); };
            // crack
            const cr = c.createBufferSource(); cr.buffer = noiseBuffer(c, 0.2, false);
            const crf = c.createBiquadFilter(); crf.type = 'highpass'; crf.frequency.value = 1200;
            const crg = c.createGain(); env(crg, 1.2, 0.002, 0.18); cr.connect(crf); crf.connect(crg); crg.connect(bus); cr.start(t);
            // sub drop
            const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(18, t + 3.8);
            const og = c.createGain(); env(og, 1.6, 0.01, 4.2); o.connect(og); og.connect(bus); o.start(t); o.stop(t + 4.4);
            const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.setValueAtTime(48, t); o2.frequency.exponentialRampToValueAtTime(22, t + 3);
            const o2g = c.createGain(); env(o2g, 0.9, 0.02, 3.2); o2.connect(o2g); o2g.connect(bus); o2.start(t); o2.stop(t + 3.4);
            // body
            const n = c.createBufferSource(); n.buffer = noiseBuffer(c, 7, true);
            const nf = c.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.setValueAtTime(2400, t); nf.frequency.exponentialRampToValueAtTime(90, t + 6);
            const ng = c.createGain(); env(ng, 2.2, 0.01, 6.5); n.connect(nf); nf.connect(ng); ng.connect(bus); n.start(t); n.stop(t + 7);
            // debris raining down
            for (let i = 0; i < 60; i++) {
                const at = t + 0.6 + Math.random() * 4.5;
                const b = c.createBufferSource(); b.buffer = noiseBuffer(c, 0.06, false);
                const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 300 + Math.random() * 2500; bf.Q.value = 1.5;
                const bg = c.createGain(); env(bg, 0.15 + Math.random() * 0.4, 0.002, 0.05 + Math.random() * 0.12, at);
                b.connect(bf); bf.connect(bg); bg.connect(bus); b.start(at);
            }
            // aftershocks
            [1.9, 3.3].forEach((d, i) => {
                const a = c.createOscillator(); a.type = 'sine'; a.frequency.setValueAtTime(60 - i * 10, t + d); a.frequency.exponentialRampToValueAtTime(22, t + d + 1.5);
                const ag = c.createGain(); env(ag, 0.7 - i * 0.25, 0.01, 1.6, t + d); a.connect(ag); ag.connect(bus); a.start(t + d); a.stop(t + d + 1.8);
            });
            // ringing ears + everything else ducks (not with Reduce scares)
            if (!World.prefs.reduceScares()) {
                const ring = c.createOscillator(); ring.type = 'sine'; ring.frequency.value = 4100;
                const rg = c.createGain(); rg.gain.setValueAtTime(0.0001, t + 0.3); rg.gain.exponentialRampToValueAtTime(0.025, t + 0.6); rg.gain.exponentialRampToValueAtTime(0.0001, t + 6.5);
                ring.connect(rg); rg.connect(mixOut(c, 'effects')); ring.start(t + 0.3); ring.stop(t + 6.6);
                window.dispatchEvent(new CustomEvent('knoxia:duck', { detail: { ms: 5000 } }));
            }
        }
        function update(st) {
            const c = ctx(); if (!c) return;
            const on = settingEnabled('ui_sounds', true) && !document.hidden;
            const fire = on ? st.fireAmt || 0 : 0, steam = on ? st.steam || 0 : 0;
            if (fire > 0.02 && !burn) burn = loop('ambience', true, 'lowpass', 320);
            if (steam > 0.02 && !hiss) hiss = loop('ambience', false, 'highpass', 3200);
            if (burn) burn.g.gain.setTargetAtTime(fire * 0.32, c.currentTime, 0.8);
            if (hiss) hiss.g.gain.setTargetAtTime(steam * 0.05, c.currentTime, 1.2);
        }
        function stopAll() { burn?.stop(); hiss?.stop(); burn = hiss = null; }
        return { roar, boom, update, stopAll };
    })();

    function setEvent(e) {
        const fresh = e && (!event || event.id !== e.id);
        event = e; run();
        if (fresh) announce(e);
    }
    function clear() { event = null; frozenAt = null; Sound.stopAll(); clearInterval(timer); if (typeof KnoxiaLiving !== 'undefined') KnoxiaLiving.setMeteor({ on: 0 }); }
    // debug: show any moment of the event
    function debug({ at = 0, rainAgo = null, freeze = false, sound = true } = {}) {
        const now = Date.now();
        frozenAt = freeze ? now : null;
        setEvent({ id: 'debug' + now, debug: true, sound, impactAt: now - at * 1000, rainAt: rainAgo == null ? null : now - rainAgo * 1000 });
    }
    // ── shared world (Supabase: supabase/migrations/20261121c_meteor.sql) ──
    // Rows: { id, kind: 'natural' | 'summoned', triggered_by, impact_at, rain_at }.
    // Loaded on boot, followed live (realtime) and re-checked every 3 minutes.
    const SEEN_KEY = 'knoxia_meteor_seen';
    const toEvent = row => row && {
        id: row.id, kind: row.kind, who: row.triggered_by || null,
        impactAt: new Date(row.impact_at).getTime(), rainAt: row.rain_at ? new Date(row.rain_at).getTime() : null,
    };
    const finished = e => !e || (e.rainAt && Date.now() > e.rainAt + FIRE_DIES_MS + REGROW_MS);
    let channel = null, pollTimer = 0, tickTimer = 0, summonedByMe = null;
    async function load() {
        const sb = typeof KnoxiaNet !== 'undefined' ? KnoxiaNet.get() : null;
        if (!sb) return;
        try {
            const { data, error } = await sb.from('knoxia_meteor').select('id,kind,triggered_by,impact_at,rain_at').order('impact_at', { ascending: false }).limit(1);
            if (error) throw error;
            const e = toEvent(data?.[0]);
            if (e && !finished(e)) { if (!event || event.id !== e.id || event.rainAt !== e.rainAt) setEvent(e); }
            else if (event && !event.debug) clear();
            reportRainIfRaining();
        } catch (error) { /* offline or table missing: no meteor */ }
    }
    function follow() {
        const sb = typeof KnoxiaNet !== 'undefined' ? KnoxiaNet.get() : null;
        if (!sb || channel) return;
        try {
            channel = sb.channel('knoxia-meteor')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'knoxia_meteor' }, payload => {
                    const e = toEvent(payload.new);
                    if (e && !finished(e)) setEvent(e);
                })
                .subscribe();
        } catch (error) { channel = null; }
        clearInterval(pollTimer); pollTimer = setInterval(() => { if (!document.hidden) load(); }, 3 * 60 * 1000);
        // natural meteors: at night, ask the database now and then (it decides)
        const tick = () => {
            const h = World.stockholm ? World.stockholm().hour : new Date().getHours();
            if (document.hidden || (h >= 4 && h < 21)) return;
            sb.rpc('knoxia_meteor_tick').then(() => {}, () => {});
        };
        clearInterval(tickTimer); tickTimer = setInterval(tick, 4 * 60 * 1000); setTimeout(tick, 20000);
    }
    // Rain on a burning hill: tell the database once; the fire then dies down
    // over an hour for everyone. Shown here straight away.
    function burning() { return event && !event.rainAt && Date.now() > event.impactAt + 60000; }
    function reportRainIfRaining() {
        if (!burning() || !['rain', 'storm'].includes(World.weather()?.kind)) return;
        if (event.debug) { event.rainAt = Date.now(); return; }
        event.rainAt = Date.now();
        const sb = typeof KnoxiaNet !== 'undefined' ? KnoxiaNet.get() : null;
        sb?.rpc('knoxia_meteor_rain').then(() => {}, () => {});
    }
    World.on('weather', reportRainIfRaining);
    setInterval(reportRainIfRaining, 60000);

    // ── announcements ─────────────────────────────────────────────────────
    function seen(id) { try { return (localStorage.getItem(SEEN_KEY) || '') === String(id); } catch (e) { return false; } }
    function markSeen(id) { try { localStorage.setItem(SEEN_KEY, String(id)); } catch (e) {} }
    function whoLine(e) {
        if (e.kind === 'summoned') return summonedByMe === e.id ? 'It was called down by: you.' : `It was called down by: ${e.who || 'someone'}.`;
        return 'Nobody called it. It just came.';
    }
    function ago(ms) {
        const m = Math.round(ms / 60000);
        if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
        const h = Math.round(m / 60); if (h < 48) return `${h} hour${h === 1 ? '' : 's'} ago`;
        return `${Math.round(h / 24)} days ago`;
    }
    function announce(e) {
        if (e.debug) return;
        const now = Date.now();
        if (e.impactAt > now - 15000) {
            // live: warning as it enters the sky, the message after the impact
            const warnIn = Math.max(0, e.impactAt - STREAK_S * 1000 - 1500 - now);
            setTimeout(() => showTrayBalloon({ title: 'Warning', icon: 'warning', duration: 7000,
                text: 'Unidentified object entering the atmosphere above Bliss.' }), warnIn);
            setTimeout(() => {
                markSeen(e.id);
                if (typeof KBit !== 'undefined' && KBit.visible) KBit.say(World.act() >= 3 ? 'oh. it found us.' : 'WHAT WAS THAT?! {name}, the hill is on fire!');
                xpMessageBox({ title: 'KnoxiaOS', icon: 'error', text: `A meteor has hit Bliss.\n\n${whoLine(e)}\n\nThe hill will burn until it rains.`, buttons: ['OK'] });
            }, Math.max(0, e.impactAt + 4500 - now));
        } else if (!seen(e.id)) {
            // arriving later: a balloon once per meteor
            markSeen(e.id);
            const state = stateAt(now);
            const text = state.fireAmt > 0.05
                ? `A meteor hit Bliss ${ago(now - e.impactAt)}. The hill is still burning.\n${whoLine(e)}`
                : state.regrow > 0 ? `The fires on the hill are out. Bliss is growing back.\n${whoLine(e)}`
                : `The rain is putting out the fires on the hill.\n${whoLine(e)}`;
            setTimeout(() => showTrayBalloon({ title: 'Meteor impact', icon: 'warning', duration: 12000, text }), 6000);
        }
    }
    // Knoxia Today headline (story/acts12.js calls this for home.knoxia)
    function headline(html) {
        if (!event || event.debug) return html;
        const st = stateAt(Date.now());
        const title = st.fireAmt > 0.05 ? 'METEOR STRIKES BLISS. HILL STILL BURNING' : st.regrow > 0 ? 'Bliss recovering after meteor strike' : 'Rain finally reaches the burning hill';
        const by = event.kind === 'summoned' ? `Witnesses say it was called down by ${String(event.who || 'someone').replace(/[<>&"]/g, '')}.` : 'Experts say nobody could have predicted it.';
        return html.replace('<h2>Today on Knoxia</h2>', `<h2>Today on Knoxia</h2><article><b>${title}</b><span>Impact ${ago(Date.now() - event.impactAt)}. ${by}</span></article>`);
    }

    // ── the ORBIT puzzle (Command Prompt: orbit <object> <word>) ──────────
    async function orbitCommand(args, print) {
        if (args.length < 2) {
            print('ORBIT 1.0  (C) 2004\nUsage: orbit <object> <word>\nWakes a parked object. Wrong words are logged.');
            return;
        }
        const sb = typeof KnoxiaNet !== 'undefined' ? KnoxiaNet.get() : null;
        if (!sb) { print('ORBIT: no uplink. Connect to KNOX-NET and try again.'); return; }
        print('Contacting object...');
        let result = 'wrong';
        try {
            const name = World.name() || 'Guest';
            const { data, error } = await sb.rpc('knoxia_meteor_summon', { answer: args.join(' '), who: name });
            if (error) throw error;
            result = String(data || 'wrong');
        } catch (error) { print('ORBIT: uplink lost.'); return; }
        if (result === 'ok') {
            print('Object acknowledged.\nTrajectory: BLISS.\n\nYou should look outside.');
            load();
            setTimeout(() => { summonedByMe = event?.id ?? null; }, 1500);
        } else if (result.startsWith('cooldown:')) {
            print(`Object is not in position. It will return after ${result.slice(9)}.`);
        } else if (result === 'busy') {
            print('Too many attempts. The object is ignoring this channel for a minute.');
        } else {
            print('No response. The attempt was logged.');
        }
    }

    window.addEventListener('knoxiaos:shutdown', () => { clearInterval(timer); });
    // start once the desktop exists
    const startShared = () => { if (document.getElementById('desktop')) { load(); follow(); } else setTimeout(startShared, 3000); };
    setTimeout(startShared, 4000);

    return { debug, clear, setEvent, stateAt, headline, orbitCommand, load, get event() { return event; }, get active() { return !!event && stateAt(Date.now()).on === 1; } };
})();
