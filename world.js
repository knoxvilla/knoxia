/**
 * KnoxiaOS — world.js
 * The machine's memory: story progress, visits, the visitor's name, Stockholm
 * time and sun, weather, idle tracking, the hint timer and a small scheduler.
 *
 * Classic script, loaded before everything else. Exposed as the global
 * `World` (for os/ and apps/ scripts) and as `window.KnoxiaWorld` (for main.js,
 * which is a module).
 *
 * Every story feature should ask World instead of keeping its own flags:
 *   World.flag('receiverInstalled')      → true / false
 *   World.setFlag('receiverInstalled')   → saves, emits 'flag' (+ 'act' if the act changed)
 *   World.act()                          → 1-5, or 6 when the story is complete
 *   World.stockholm().hour, World.isMidnightWindow(), World.isNight()
 *   World.on('minute' | 'midnight' | 'night' | 'flag' | 'act' | 'weather' | 'stuck' | 'idle', fn)
 *   World.onIdle(fn, { after: 90000, minAct: 2, oncePerVisit: true })
 */
'use strict';

const World = (() => {
    const STORE_KEY = 'knoxia_world_v1';
    const SESSION_KEY = 'knoxia_world_session';
    const DEBUG_TIME_KEY = 'knoxia_debug_time_offset';
    const DEBUG_WEATHER_KEY = 'knoxia_debug_weather';
    const WEATHER_CACHE_KEY = 'knoxia_weather_cache';
    const STOCKHOLM = { lat: 59.3293, lon: 18.0686, tz: 'Europe/Stockholm' };
    const STUCK_AFTER_MS = 10 * 60 * 1000;   // active time on one step before a hint fires
    const IDLE_STOPS_COUNTING_MS = 2 * 60 * 1000; // idle this long = not "working on" the step

    // ── Story ────────────────────────────────────────────────────────────────
    // The 14 main steps from the Story Bible, in order. The first unset flag is
    // the visitor's current step; the hint timer runs against it.
    const STORY_STEPS = [
        { flag: 'homepageChanged',  act: 1, label: 'Knoxia Today changed' },
        { flag: 'contactPinged',    act: 1, label: 'UNKNOWN CONTACT came online' },
        { flag: 'receiverInstalled',act: 1, label: 'Receiver installed (offline message.txt)' },
        { flag: 'freq10214',        act: 2, label: 'Receiver: 102.14 decoded' },
        { flag: 'freq9147',         act: 2, label: 'Receiver: 91.47 decoded (via tracert)' },
        { flag: 'zipOpened',        act: 2, label: 'session_backup.zip opened' },
        { flag: 'staticDecoded',    act: 2, label: 'static.wav spectrogram seen' },
        { flag: 'registryKeyFound', act: 2, label: 'KBIT\\Quarantine key read' },
        { flag: 'taskmgrUsersSeen', act: 3, label: 'Task Manager: Administrator session seen' },
        { flag: 'ghostPageSeen',    act: 3, label: 'ghost.knoxia answered after midnight' },
        { flag: 'recycleBlocked',   act: 3, label: 'The pet blocked the Recycle Bin restore' },
        { flag: 'kbitRemoved',      act: 4, label: 'kbit.exe removed' },
        { flag: 'driveRestored',    act: 4, label: 'A_drive.img restored' },
        { flag: 'adminUnlocked',    act: 5, label: 'Administrator logged in (ending)' },
    ];
    // Optional side signals (undock) and other one-off flags.
    const SIDE_FLAGS = [
        { flag: 'signal001',   label: 'Transmission 001 recovered (undock)' },
        { flag: 'fragment002', label: 'Fragment 002 recovered (undock)' },
        { flag: 'fragment003', label: 'Fragment 003 recovered (undock, after the uninstall)' },
        { flag: 'loveTrack',   label: 'love u 4 life added to library' },
        { flag: 'welcomeSeen', label: 'Welcome note shown' },
        { flag: 'freq10308',   label: 'Receiver: 103.08 heard (cut off)' },
        { flag: 'nameAsked',   label: 'First-run name setup shown' },
    ];
    // Flags that existed before World: kept in sync with their old localStorage
    // keys so existing visitors keep their progress and older code keeps working.
    const LEGACY_KEYS = {
        signal001: 'knoxia_recovered_signal_001',
        fragment002: 'knoxia_recovered_night_wallpaper',
        fragment003: 'knoxia_recovered_fragment_003',
        loveTrack: 'knoxia_music_love_u_4_life_unlocked',
        welcomeSeen: 'knoxiaos_personal_message_seen',
    };
    // The flag that opens each act (act 1 needs nothing).
    const ACT_GATES = [
        { act: 2, flag: 'receiverInstalled', name: 'Signals' },
        { act: 3, flag: 'registryKeyFound', name: 'Midnight' },
        { act: 4, flag: 'recycleBlocked', name: 'Uninstall' },
        { act: 5, flag: 'driveRestored', name: 'Log in' },
        { act: 6, flag: 'adminUnlocked', name: 'Complete' },
    ];
    const ACT_NAMES = { 1: 'Someone else is here', 2: 'Signals', 3: 'Midnight', 4: 'Uninstall', 5: 'Log in', 6: 'Complete' };

    // ── Storage ──────────────────────────────────────────────────────────────
    const blank = () => ({ version: 1, flags: {}, name: '', visits: { count: 0, firstAt: 0, lastAt: 0, previousAt: 0 }, steps: {} });
    let state = blank();
    try {
        const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
        if (saved && typeof saved === 'object') state = Object.assign(blank(), saved);
    } catch (error) {}
    function save() {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (error) {}
    }
    const session = (() => { try { return window.sessionStorage; } catch (error) { return null; } })();

    // ── Events ───────────────────────────────────────────────────────────────
    const listeners = new Map();
    function on(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
        return () => listeners.get(type)?.delete(fn);
    }
    function emit(type, detail) {
        (listeners.get(type) || []).forEach(fn => {
            try { fn(detail); } catch (error) { console.error('[World]', type, error); }
        });
        // Mirror on window for main.js and anything outside the shared scope.
        window.dispatchEvent(new CustomEvent('knoxia:world', { detail: { type, detail } }));
    }

    // ── Flags and acts ───────────────────────────────────────────────────────
    function flag(name) {
        if (state.flags[name]) return true;
        const legacy = LEGACY_KEYS[name];
        if (legacy) {
            try { if (localStorage.getItem(legacy) === '1') return true; } catch (error) {}
        }
        return false;
    }
    function act() {
        let current = 1;
        for (const gate of ACT_GATES) if (flag(gate.flag)) current = gate.act;
        return current;
    }
    function setFlag(name, on = true) {
        const before = flag(name), actBefore = act(), stepBefore = currentStep();
        if (on) state.flags[name] = Date.now(); else delete state.flags[name];
        const legacy = LEGACY_KEYS[name];
        if (legacy) {
            try { if (on) localStorage.setItem(legacy, '1'); else localStorage.removeItem(legacy); } catch (error) {}
        }
        save();
        if (before !== on) emit('flag', { name, on });
        const actNow = act();
        if (actNow !== actBefore) emit('act', { act: actNow, previous: actBefore, name: ACT_NAMES[actNow] });
        if (currentStep()?.flag !== stepBefore?.flag) resetStepTimer();
        return on;
    }
    function currentStep() {
        return STORY_STEPS.find(step => !flag(step.flag)) || null;
    }
    // Debug helper: make the story look like the visitor just reached act n.
    function setAct(n) {
        for (const step of STORY_STEPS) {
            const gate = ACT_GATES.find(g => g.act === n);
            const gateIndex = gate ? STORY_STEPS.findIndex(s => s.flag === gate.flag) : -1;
            const index = STORY_STEPS.indexOf(step);
            const shouldBeSet = n >= 6 ? true : (gate ? index <= gateIndex : false);
            if (flag(step.flag) !== shouldBeSet) setFlag(step.flag, shouldBeSet);
        }
    }

    // Existing undock events from main.js also count as story flags.
    window.addEventListener('knoxia:signal-recovered', () => setFlag('signal001'));
    window.addEventListener('knoxia:fragment-recovered', () => setFlag('fragment002'));
    window.addEventListener('knoxia:fragment3-recovered', () => setFlag('fragment003'));

    // ── Visits and name ──────────────────────────────────────────────────────
    (function countVisit() {
        let isNewVisit = true;
        try { isNewVisit = !session?.getItem(SESSION_KEY); session?.setItem(SESSION_KEY, '1'); } catch (error) {}
        if (!isNewVisit) return;
        const now = Date.now();
        state.visits.previousAt = state.visits.lastAt || 0;
        state.visits.lastAt = now;
        state.visits.firstAt = state.visits.firstAt || now;
        state.visits.count = (state.visits.count || 0) + 1;
        save();
    })();
    function visits() { return { ...state.visits }; }
    function daysSinceLastVisit() {
        if (!state.visits.previousAt) return null;
        return Math.floor((state.visits.lastAt - state.visits.previousAt) / 86400000);
    }
    function name() { return state.name || ''; }
    function displayName() { return state.name || 'Guest'; }
    function cleanName(value) {
        return String(value || '').replace(/[^\p{L}\p{N} '\-.]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20);
    }
    function setName(value) {
        state.name = cleanName(value);
        save();
        emit('name', { name: state.name });
        return state.name;
    }

    // ── Time (Stockholm) ─────────────────────────────────────────────────────
    function timeOffset() {
        try { return Number(session?.getItem(DEBUG_TIME_KEY) || 0) || 0; } catch (error) { return 0; }
    }
    function now() { return new Date(Date.now() + timeOffset()); }
    function setDebugTime(date) {
        try {
            if (!date) session?.removeItem(DEBUG_TIME_KEY);
            else session?.setItem(DEBUG_TIME_KEY, String(date.getTime() - Date.now()));
        } catch (error) {}
        emit('debug', { time: date || null });
        tick(true);
    }
    const stockholmFormat = new Intl.DateTimeFormat('en-GB', {
        timeZone: STOCKHOLM.tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short',
    });
    function stockholm(date = now()) {
        const parts = Object.fromEntries(stockholmFormat.formatToParts(date).map(p => [p.type, p.value]));
        const hour = Number(parts.hour) % 24;
        return {
            year: Number(parts.year), month: Number(parts.month), day: Number(parts.day),
            hour, minute: Number(parts.minute), second: Number(parts.second), weekday: parts.weekday,
            dateKey: `${parts.month}-${parts.day}`, // 'MM-DD', e.g. '03-17', '12-13'
        };
    }
    function isMidnightWindow(date = now()) {
        const h = stockholm(date).hour;
        return h >= 0 && h < 4;
    }
    function isDate(mmdd, date = now()) { return stockholm(date).dateKey === mmdd; }

    // Sunrise / sunset for Stockholm (standard solar-position formulas, the same
    // approach as the suncalc library; accurate to a few minutes).
    function sunTimes(date = now()) {
        const rad = Math.PI / 180, dayMs = 86400000, J1970 = 2440588, J2000 = 2451545;
        const toDays = d => d.valueOf() / dayMs - 0.5 + J1970 - J2000;
        const fromJulian = j => new Date((j + 0.5 - J1970) * dayMs);
        const e = rad * 23.4397;
        const lw = rad * -STOCKHOLM.lon, phi = rad * STOCKHOLM.lat;
        const d = toDays(date);
        const n = Math.round(d - 0.0009 - lw / (2 * Math.PI));
        const ds = 0.0009 + lw / (2 * Math.PI) + n;
        const M = rad * (357.5291 + 0.98560028 * ds);
        const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
        const L = M + C + rad * 102.9372 + Math.PI;
        const dec = Math.asin(Math.sin(e) * Math.sin(L));
        const Jnoon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
        const cosH = (Math.sin(rad * -0.833) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
        if (cosH <= -1) return { sunrise: null, sunset: null, polar: 'day' };
        if (cosH >= 1) return { sunrise: null, sunset: null, polar: 'night' };
        const w = Math.acos(cosH);
        const Jset = J2000 + 0.0009 + (w + lw) / (2 * Math.PI) + n + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
        const Jrise = Jnoon - (Jset - Jnoon);
        return { sunrise: fromJulian(Jrise), sunset: fromJulian(Jset), polar: null };
    }
    function isNight(date = now()) {
        const { sunrise, sunset, polar } = sunTimes(date);
        if (polar) return polar === 'night';
        return date < sunrise || date > sunset;
    }

    // ── Weather (Open-Meteo, no API key) ─────────────────────────────────────
    let weatherState = null;
    function weatherKind(code) {
        if (code === 0) return 'clear';
        if (code <= 3) return 'cloudy';
        if (code === 45 || code === 48) return 'fog';
        if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
        if (code >= 95) return 'storm';
        if (code >= 51) return 'rain';
        return 'cloudy';
    }
    function debugWeather() { try { return session?.getItem(DEBUG_WEATHER_KEY) || ''; } catch (error) { return ''; } }
    function weather() {
        const forced = debugWeather();
        if (forced) return { kind: forced, temp: weatherState?.temp ?? null, forced: true };
        return weatherState;
    }
    function setDebugWeather(kind) {
        try { if (kind) session?.setItem(DEBUG_WEATHER_KEY, kind); else session?.removeItem(DEBUG_WEATHER_KEY); } catch (error) {}
        emit('weather', weather());
    }
    async function refreshWeather() {
        try {
            const cached = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || 'null');
            if (cached && Date.now() - cached.at < 30 * 60 * 1000) { weatherState = cached.data; emit('weather', weather()); return; }
        } catch (error) {}
        try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${STOCKHOLM.lat}&longitude=${STOCKHOLM.lon}&current=weather_code,temperature_2m,is_day&timezone=Europe%2FStockholm`;
            const response = await fetch(url);
            if (!response.ok) return;
            const json = await response.json();
            const code = Number(json?.current?.weather_code);
            weatherState = { kind: weatherKind(code), code, temp: json?.current?.temperature_2m ?? null, at: Date.now() };
            try { localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ at: Date.now(), data: weatherState })); } catch (error) {}
            emit('weather', weather());
        } catch (error) {
            // Offline or blocked: the site simply runs without weather.
        }
    }

    // ── Activity, idle and the hint timer ────────────────────────────────────
    let lastActivity = Date.now();
    const idleHandlers = [];
    const firedThisVisit = new Set();
    ['mousemove', 'keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(type =>
        document.addEventListener(type, () => {
            lastActivity = Date.now();
            idleHandlers.forEach(h => { h.armed = true; });
        }, { passive: true, capture: true })
    );
    function idleMs() { return Date.now() - lastActivity; }
    /**
     * Run fn once the visitor has been idle for `after` ms.
     * options: after (ms, default 90 s), minAct (default 1), maxAct, oncePerVisit
     * (default true), chance (0-1, rolled each time it would fire), id (for the
     * debug panel). Returns an unsubscribe function.
     */
    function onIdle(fn, options = {}) {
        const handler = { fn, armed: true, after: 90000, minAct: 1, maxAct: 99, oncePerVisit: true, chance: 1, id: `idle-${idleHandlers.length + 1}`, ...options };
        idleHandlers.push(handler);
        return () => { const i = idleHandlers.indexOf(handler); if (i >= 0) idleHandlers.splice(i, 1); };
    }
    function runIdleHandler(handler, forced = false) {
        if (!forced) {
            const a = act();
            if (a < handler.minAct || a > handler.maxAct) return;
            if (handler.oncePerVisit && firedThisVisit.has(handler.id)) return;
            if (Math.random() > handler.chance) { handler.armed = false; return; }
        }
        handler.armed = false;
        firedThisVisit.add(handler.id);
        try { handler.fn({ idleMs: idleMs(), forced }); } catch (error) { console.error('[World idle]', error); }
        emit('idle', { id: handler.id, forced });
    }

    // Active time on the current step. Only counts while the tab is visible and
    // the visitor isn't idle, so walking away doesn't trigger hints.
    function resetStepTimer() {
        const step = currentStep();
        if (!step) return;
        state.steps[step.flag] = state.steps[step.flag] || { activeMs: 0, hinted: 0 };
        save();
    }
    function stepTime() {
        const step = currentStep();
        return step ? (state.steps[step.flag]?.activeMs || 0) : 0;
    }
    // How many hints the current step has had (story/alive.js, CAM 01 note).
    function stepHints() {
        const step = currentStep();
        return step ? (state.steps[step.flag]?.hinted || 0) : 0;
    }
    let stuckFiredFor = null;
    // Debug: give the next hint now, as if the visitor had been stuck again.
    function forceHint() {
        const step = currentStep(); if (!step) return;
        const record = state.steps[step.flag] = state.steps[step.flag] || { activeMs: 0, hinted: 0 };
        record.hinted += 1; save();
        emit('stuck', { step: step.flag, label: step.label, hints: record.hinted, forced: true });
    }

    // ── Scheduler ────────────────────────────────────────────────────────────
    let lastMinute = null, lastMidnight = null, lastNight = null, lastTickAt = Date.now();
    function tick(forceEmit = false) {
        const t = now(), s = stockholm(t), stamp = Date.now();
        const elapsed = Math.min(stamp - lastTickAt, 5000);
        lastTickAt = stamp;
        const minuteKey = `${s.dateKey} ${s.hour}:${s.minute}`;
        if (minuteKey !== lastMinute || forceEmit) { lastMinute = minuteKey; emit('minute', s); }
        const midnight = isMidnightWindow(t);
        if (midnight !== lastMidnight || forceEmit) { const changed = lastMidnight !== null; lastMidnight = midnight; if (changed || forceEmit) emit('midnight', { active: midnight }); }
        const night = isNight(t);
        if (night !== lastNight || forceEmit) { const changed = lastNight !== null; lastNight = night; if (changed || forceEmit) emit('night', { active: night }); }

        // hint timer
        const step = currentStep();
        if (step && !document.hidden && idleMs() < IDLE_STOPS_COUNTING_MS) {
            const record = state.steps[step.flag] = state.steps[step.flag] || { activeMs: 0, hinted: 0 };
            record.activeMs += elapsed;
            if (record.activeMs >= STUCK_AFTER_MS * (record.hinted + 1) && stuckFiredFor !== step.flag + record.hinted) {
                stuckFiredFor = step.flag + record.hinted;
                record.hinted += 1;
                emit('stuck', { step: step.flag, label: step.label, hints: record.hinted });
            }
            if (Math.floor(record.activeMs / 15000) !== Math.floor((record.activeMs - elapsed) / 15000)) save();
        }

        // idle handlers
        const idle = idleMs();
        idleHandlers.forEach(h => { if (h.armed && idle >= h.after) runIdleHandler(h); });
    }
    setInterval(tick, 1000);
    document.addEventListener('visibilitychange', () => { lastTickAt = Date.now(); });

    // ── Preferences shared by main.js and the OS ─────────────────────────────
    const prefs = {
        reduceMotion() {
            try {
                const stored = localStorage.getItem('knoxia_setting_reduce_motion');
                if (stored !== null) return stored === '1';
                return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            } catch (error) { return false; }
        },
        // Tones down jump scares and flashing. Story content is never hidden.
        reduceScares() {
            try { return localStorage.getItem('knoxia_setting_reduce_scares') === '1'; }
            catch (error) { return false; }
        },
    };

    // Debug: wipe all story progress (keeps settings and Messenger profile).
    function resetProgress({ keepName = false } = {}) {
        const keptName = keepName ? state.name : '';
        state = blank();
        state.name = keptName;
        save();
        Object.values(LEGACY_KEYS).forEach(key => { try { localStorage.removeItem(key); } catch (error) {} });
        emit('reset', {});
    }

    refreshWeather();
    setInterval(refreshWeather, 30 * 60 * 1000);
    tick();

    return {
        STORY_STEPS, SIDE_FLAGS, ACT_GATES, ACT_NAMES,
        on, emit,
        flag, setFlag, act, currentStep, setAct,
        visits, daysSinceLastVisit, name, displayName, setName, cleanName,
        now, stockholm, isMidnightWindow, isNight, isDate, sunTimes, setDebugTime, timeOffset,
        weather, refreshWeather, setDebugWeather,
        idleMs, onIdle, idleHandlers, runIdleHandler, stepTime, stepHints, forceHint,
        prefs, resetProgress,
        _state: () => state,
    };
})();

window.KnoxiaWorld = World;
