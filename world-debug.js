/**
 * KnoxiaOS — world-debug.js
 * Hidden developer panel for testing the story without playing through it.
 *
 * Open it by typing  knoxdebug  anywhere on the site (not inside a text field),
 * or by loading the page with ?debug=1. Type it again (or press the ✕) to close.
 *
 * Lets you jump to any act, toggle individual story flags, fake the Stockholm
 * time and weather, change the visit count and name, fire idle events and the
 * stuck-hint, and reset all progress. Time and weather overrides last until
 * the tab is closed.
 */
'use strict';

(function () {
    const SECRET = 'knoxdebug';
    let typed = '';
    let panel = null, refreshTimer = null;

    document.addEventListener('keydown', event => {
        const target = event.target;
        if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
        if (event.key.length !== 1) return;
        typed = (typed + event.key.toLowerCase()).slice(-SECRET.length);
        if (typed === SECRET) { typed = ''; toggle(); }
    }, true);
    if (new URLSearchParams(location.search).get('debug') === '1') {
        window.addEventListener('DOMContentLoaded', () => toggle(true));
    }

    // Stockholm wall-clock time → real Date, whatever the tester's own time zone.
    function stockholmWallToDate(y, mo, d, h, mi) {
        const guess = Date.UTC(y, mo - 1, d, h, mi);
        const s = World.stockholm(new Date(guess));
        const shown = Date.UTC(s.year, s.month - 1, s.day, s.hour, s.minute);
        return new Date(guess - (shown - guess));
    }
    function nextOccurrence(month, day, h, mi) {
        const s = World.stockholm(new Date());
        let year = s.year;
        if (month < s.month || (month === s.month && day < s.day)) year += 1;
        return stockholmWallToDate(year, month, day, h, mi);
    }
    function todayAt(h, mi, addDays = 0) {
        const s = World.stockholm(new Date(Date.now() + addDays * 86400000));
        return stockholmWallToDate(s.year, s.month, s.day, h, mi);
    }

    const css = {
        panel: 'position:fixed;top:16px;right:16px;width:330px;max-height:calc(100vh - 32px);overflow:auto;z-index:2147483000;background:#0d1117;color:#c9d1d9;border:1px solid #30363d;border-radius:6px;font:11px/1.45 ui-monospace,Menlo,Consolas,monospace;box-shadow:0 8px 30px rgba(0,0,0,.6);',
        head: 'display:flex;align-items:center;justify-content:space-between;padding:7px 10px;background:#161b22;border-bottom:1px solid #30363d;cursor:move;position:sticky;top:0;',
        section: 'padding:8px 10px;border-bottom:1px solid #21262d;',
        title: 'color:#7ee787;font-weight:bold;margin-bottom:5px;letter-spacing:.06em;',
        btn: 'background:#21262d;color:#c9d1d9;border:1px solid #30363d;border-radius:4px;padding:3px 7px;margin:2px 3px 2px 0;font:inherit;cursor:pointer;',
        input: 'background:#0d1117;color:#c9d1d9;border:1px solid #30363d;border-radius:4px;padding:3px 6px;font:inherit;',
    };
    const make = (tag, style, text) => { const e = document.createElement(tag); if (style) e.style.cssText = style; if (text != null) e.textContent = text; return e; };
    const button = (label, onClick, active = false) => {
        const b = make('button', css.btn + (active ? 'background:#238636;border-color:#2ea043;color:#fff;' : ''), label);
        b.type = 'button';
        b.addEventListener('click', () => { onClick(); render(); });
        return b;
    };
    const section = title => { const s = make('div', css.section); s.appendChild(make('div', css.title, title)); return s; };

    function toggle(forceOpen) {
        if (panel && !forceOpen) { panel.remove(); panel = null; clearInterval(refreshTimer); return; }
        if (panel) return;
        panel = make('div', css.panel);
        panel.id = 'knoxia-debug';
        document.body.appendChild(panel);
        render();
        refreshTimer = setInterval(renderStatus, 1000);
    }

    let statusEl = null;
    function renderStatus() {
        if (!statusEl) return;
        const s = World.stockholm(), v = World.visits(), step = World.currentStep(), w = World.weather();
        const sun = World.sunTimes();
        const fmt = d => d ? World.stockholm(d).hour.toString().padStart(2, '0') + ':' + World.stockholm(d).minute.toString().padStart(2, '0') : '—';
        statusEl.textContent = [
            `act        ${World.act()} · ${World.ACT_NAMES[World.act()]}`,
            `step       ${step ? step.label : '(story complete)'}`,
            `step time  ${Math.round(World.stepTime() / 1000)} s active`,
            `stockholm  ${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')} ${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}:${String(s.second).padStart(2, '0')} ${World.timeOffset() ? '(FAKED)' : ''}`,
            `midnight   ${World.isMidnightWindow() ? 'YES (00-04)' : 'no'}   night ${World.isNight() ? 'yes' : 'no'}`,
            `sun        rise ${fmt(sun.sunrise)}  set ${fmt(sun.sunset)}`,
            `weather    ${w ? `${w.kind}${w.temp != null ? ' ' + w.temp + '°C' : ''}${w.forced ? ' (FORCED)' : ''}` : 'unknown (offline?)'}`,
            `visits     ${v.count}  (last gap ${World.daysSinceLastVisit() ?? '—'} days)`,
            `name       ${World.name() || '(not set)'}`,
            `idle       ${Math.round(World.idleMs() / 1000)} s`,
        ].join('\n');
    }

    function render() {
        if (!panel) return;
        const scroll = panel.scrollTop;
        panel.innerHTML = '';

        const head = make('div', css.head);
        head.appendChild(make('b', 'color:#fff;letter-spacing:.1em;', 'KNOXIA DEBUG'));
        const close = make('button', css.btn + 'margin:0;', '✕'); close.addEventListener('click', () => toggle());
        head.appendChild(close);
        panel.appendChild(head);
        dragBy(head);

        const status = section('STATUS');
        statusEl = make('pre', 'margin:0;white-space:pre-wrap;color:#e6edf3;');
        status.appendChild(statusEl);
        panel.appendChild(status);
        renderStatus();

        const acts = section('JUMP TO ACT');
        for (let n = 1; n <= 6; n++) acts.appendChild(button(`${n}`, () => World.setAct(n), World.act() === n));
        acts.appendChild(make('div', 'color:#8b949e;margin-top:3px;', 'Sets every story flag before the act\'s gate.'));
        panel.appendChild(acts);

        const flags = section('STORY FLAGS');
        [...World.STORY_STEPS, ...World.SIDE_FLAGS].forEach(entry => {
            const row = make('label', 'display:flex;gap:6px;align-items:flex-start;cursor:pointer;padding:1px 0;');
            const box = make('input'); box.type = 'checkbox'; box.checked = World.flag(entry.flag);
            box.addEventListener('change', () => { World.setFlag(entry.flag, box.checked); render(); });
            row.append(box, make('span', '', `${entry.act ? entry.act + ' · ' : 'side · '}${entry.label}`));
            flags.appendChild(row);
        });
        panel.appendChild(flags);

        const time = section('FAKE STOCKHOLM TIME');
        time.appendChild(button('Real time', () => World.setDebugTime(null), !World.timeOffset()));
        time.appendChild(button('00:30 tonight', () => World.setDebugTime(todayAt(0, 30, 1))));
        time.appendChild(button('03:58', () => World.setDebugTime(todayAt(3, 58, 1))));
        time.appendChild(button('12:00', () => World.setDebugTime(todayAt(12, 0))));
        time.appendChild(button('Sunset +5 min', () => { const s = World.sunTimes(new Date()).sunset; if (s) World.setDebugTime(new Date(s.getTime() + 5 * 60000)); }));
        time.appendChild(button('17 Mar 23:46', () => World.setDebugTime(nextOccurrence(3, 17, 23, 46))));
        time.appendChild(button('31 Oct 22:00', () => World.setDebugTime(nextOccurrence(10, 31, 22, 0))));
        time.appendChild(button('13 Dec 18:00', () => World.setDebugTime(nextOccurrence(12, 13, 18, 0))));
        time.appendChild(button('31 Dec 23:59', () => World.setDebugTime(nextOccurrence(12, 31, 23, 59))));
        panel.appendChild(time);

        const weather = section('WEATHER');
        const forced = World.weather()?.forced ? World.weather().kind : '';
        ['', 'clear', 'cloudy', 'rain', 'snow', 'fog', 'storm'].forEach(kind =>
            weather.appendChild(button(kind || 'Real', () => World.setDebugWeather(kind), forced === kind)));
        panel.appendChild(weather);

        const visitor = section('VISITOR');
        const nameInput = make('input', css.input + 'width:130px;'); nameInput.value = World.name(); nameInput.placeholder = 'name';
        visitor.append(nameInput, button('Set name', () => World.setName(nameInput.value)), button('Clear', () => World.setName('')));
        visitor.appendChild(make('br'));
        visitor.appendChild(button('Visits +1', () => { const st = World._state(); st.visits.previousAt = st.visits.lastAt; st.visits.lastAt = Date.now(); st.visits.count += 1; localStorage.setItem('knoxia_world_v1', JSON.stringify(st)); }));
        visitor.appendChild(button('Visits = 1', () => { const st = World._state(); st.visits.count = 1; st.visits.previousAt = 0; localStorage.setItem('knoxia_world_v1', JSON.stringify(st)); }));
        visitor.appendChild(button('Last visit 6 days ago', () => { const st = World._state(); st.visits.previousAt = st.visits.lastAt - 6 * 86400000; localStorage.setItem('knoxia_world_v1', JSON.stringify(st)); }));
        panel.appendChild(visitor);

        const events = section('TRIGGER');
        events.appendChild(button('Stuck hint now', () => World.forceHint()));
        events.appendChild(button(`Run idle events (${World.idleHandlers.length})`, () => World.idleHandlers.forEach(h => World.runIdleHandler(h, true))));
        events.appendChild(button('Reset progress (keep name)', () => { if (confirmAction()) World.resetProgress({ keepName: true }); }));
        events.appendChild(button('Reset everything', () => { if (confirmAction()) World.resetProgress(); }));
        events.appendChild(make('div', 'color:#8b949e;margin-top:3px;', 'Reload the page after a reset to rebuild the desktop.'));
        panel.appendChild(events);

        panel.scrollTop = scroll;
    }

    // In-panel confirm (browser confirm() dialogs freeze automation and look out of place).
    let confirmArmedUntil = 0;
    function confirmAction() {
        if (Date.now() < confirmArmedUntil) { confirmArmedUntil = 0; return true; }
        confirmArmedUntil = Date.now() + 3000;
        const note = make('div', 'position:fixed;top:16px;right:356px;z-index:2147483001;background:#da3633;color:#fff;padding:6px 10px;border-radius:4px;font:11px ui-monospace,monospace;', 'Click again within 3 s to confirm');
        document.body.appendChild(note);
        setTimeout(() => note.remove(), 3000);
        return false;
    }

    function dragBy(handle) {
        handle.addEventListener('mousedown', event => {
            if (event.target.tagName === 'BUTTON') return;
            const r = panel.getBoundingClientRect(), dx = event.clientX - r.left, dy = event.clientY - r.top;
            const move = e => { panel.style.left = (e.clientX - dx) + 'px'; panel.style.top = (e.clientY - dy) + 'px'; panel.style.right = 'auto'; };
            const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); };
            document.addEventListener('mousemove', move);
            document.addEventListener('mouseup', up);
        });
    }

    World.on('act', render);
    World.on('flag', render);
})();
