/**
 * KnoxiaOS — apps/visitors.js
 * Other people on the site (Phase 6b).
 *
 *   Ghost cursors  Everyone on the desktop right now shows up as a faint XP
 *                  cursor with their name, moving live (Supabase Realtime:
 *                  presence for who's here, broadcast for cursor positions,
 *                  ~8 updates a second while the mouse moves, nothing when
 *                  it doesn't). The tray counter shows how many are logged on.
 *                  Between 00:00 and 04:00 Stockholm there's one more cursor
 *                  that belongs to nobody, until the story is finished.
 *   Guestbook      My Documents → visitors.txt. One signature per visitor
 *                  (and one more after finishing the story, with a ✦).
 *                  Table + rules: supabase/migrations/20261121_guestbook.sql.
 *
 * Realtime needs no login and no tables. If the network is down everything
 * quietly does nothing. Classic script sharing the os/ global scope.
 */
'use strict';

const KnoxiaNet = (() => {
    let client = null;
    function get() {
        if (client) return client;
        if (!window.supabase?.createClient) return null;
        client = window.supabase.createClient(_SUPA_URL, _SUPA_KEY, {
            auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'knoxia-net' },
            realtime: { params: { eventsPerSecond: 10 } },
        });
        return client;
    }
    return { get };
})();

// ── Ghost cursors ─────────────────────────────────────────────────────────
const KnoxiaVisitors = (() => {
    const myId = (() => { try { let id = sessionStorage.getItem('knoxia_visitor_id'); if (!id) { id = Math.random().toString(36).slice(2, 10); sessionStorage.setItem('knoxia_visitor_id', id); } return id; } catch (e) { return Math.random().toString(36).slice(2, 10); } })();
    let channel = null, ready = false, failures = 0, others = new Map(), cursors = new Map(), lastSent = 0, pending = null, joinedAt = 0, lastJoinBalloon = 0;
    let phantom = null;
    const os = () => document.getElementById('os-layer');
    const osOn = () => { const o = os(); return o && o.style.display !== 'none' && document.getElementById('taskbar'); };
    const COLORS = ['#7fb2ff', '#ffb36b', '#9be38a', '#ff8fb1', '#c9a2ff', '#6fe0d6', '#ffe36b'];
    const colorFor = id => COLORS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
    const cleanName = n => String(n || 'Guest').replace(/[<>&"]/g, '').slice(0, 14) || 'Guest';

    function cursorEl(id, name, color, phantomCursor = false) {
        const c = el('div', 'visitor-cursor' + (phantomCursor ? ' is-phantom' : ''));
        c.innerHTML = `<svg width="13" height="20" viewBox="0 0 14 22"><path d="M1 1 L1 17 L5 13 L8 20 L10.5 19 L7.5 12 L13 12 Z" fill="${phantomCursor ? '#000' : '#fff'}" stroke="${phantomCursor ? '#000' : color}" stroke-width="1.4" stroke-linejoin="round"/></svg>` + (name ? `<span style="background:${color}">${name}</span>` : '');
        os()?.appendChild(c);
        return c;
    }
    function place(c, x, y) {
        const o = os(); if (!o || !c) return;
        c.style.transform = `translate(${x * o.clientWidth}px, ${y * o.clientHeight}px)`;
    }
    function updateTray() {
        const n = others.size + (phantom ? 1 : 0);
        const counter = document.getElementById('online-count');
        if (counter) counter.textContent = String(n + 1);
        const icon = document.querySelector('.tray-online');
        if (icon) icon.title = n ? `You and ${n} other user${n === 1 ? '' : 's'} are logged on` : 'Only you are logged on';
    }
    function onMove(e) {
        if (!ready || !osOn()) return;
        const o = os().getBoundingClientRect();
        pending = { x: (e.clientX - o.left) / o.width, y: (e.clientY - o.top) / o.height };
        const now = performance.now();
        if (now - lastSent > 120) flush();
    }
    function flush() {
        if (!pending || !ready) return; // never fall back to REST for cursor spam
        lastSent = performance.now();
        channel.send({ type: 'broadcast', event: 'cur', payload: { id: myId, ...pending } });
        pending = null;
    }
    setInterval(() => { if (pending && performance.now() - lastSent > 120) flush(); }, 150);
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', () => { if (ready && osOn()) channel.send({ type: 'broadcast', event: 'clk', payload: { id: myId } }); }, { passive: true });

    function showCursor(id, x, y) {
        if (!settingEnabled('live_cursors', true)) return; // polish round 4 (U5)
        const who = others.get(id); if (!who) return;
        let c = cursors.get(id);
        if (!c) { c = cursorEl(id, who.name + (who.done ? ' ✦' : ''), colorFor(id)); cursors.set(id, c); }
        place(c, x, y);
        c.style.opacity = '';
        clearTimeout(c._fade); c._fade = setTimeout(() => { c.style.opacity = '0'; }, 6000);
    }
    function ripple(id) {
        const c = cursors.get(id); if (!c) return;
        const r = el('i', 'visitor-ripple'); c.appendChild(r); setTimeout(() => r.remove(), 600);
    }

    let gaveUp = false; // reset on the next desktop boot
    function join() {
        if (channel || gaveUp || !osOn()) return;
        const sb = KnoxiaNet.get(); if (!sb) return;
        joinedAt = Date.now();
        channel = sb.channel('knoxia:desktop', { config: { presence: { key: myId }, broadcast: { self: false } } });
        channel.on('presence', { event: 'sync' }, () => {
            const state = channel.presenceState();
            const next = new Map();
            Object.entries(state).forEach(([key, metas]) => { if (key !== myId && metas[0]) next.set(key, { name: cleanName(metas[0].name), done: !!metas[0].done }); });
            // someone new: an XP-style balloon, at most every 2 minutes, not right after joining
            const fresh = [...next.keys()].filter(k => !others.has(k));
            if (fresh.length && settingEnabled('logon_balloons', true) && Date.now() - joinedAt > 8000 && Date.now() - lastJoinBalloon > 120000) {
                lastJoinBalloon = Date.now();
                showTrayBalloon({ title: 'KnoxiaOS', icon: 'msn', duration: 5000, text: `${next.get(fresh[0]).name} has logged on.` });
            }
            [...cursors.keys()].forEach(k => { if (!next.has(k)) { cursors.get(k).remove(); cursors.delete(k); } });
            others = next;
            updateTray();
        });
        channel.on('broadcast', { event: 'cur' }, ({ payload }) => { if (payload?.id && osOn()) showCursor(payload.id, +payload.x || 0, +payload.y || 0); });
        channel.on('broadcast', { event: 'clk' }, ({ payload }) => payload?.id && ripple(payload.id));
        channel.subscribe(status => {
            ready = status === 'SUBSCRIBED';
            if (ready) failures = 0;
            // Polish B10: offline or blocked → stop after 3 failed attempts instead of retrying forever
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { if (++failures >= 3) { leave(); gaveUp = true; } }
            if (status === 'SUBSCRIBED') channel.track({ name: World.displayName(), done: World.flag('adminUnlocked'), at: Date.now() });
        });
    }
    function leave() {
        try { if (channel) KnoxiaNet.get()?.removeChannel(channel); } catch (e) {}
        channel = null; ready = false; others.clear();
        cursors.forEach(c => c.remove()); cursors.clear();
        stopPhantom();
    }
    window.addEventListener('knoxia:live-cursors', () => { if (!settingEnabled('live_cursors', true)) { cursors.forEach(c => c.remove()); cursors.clear(); } });
    World.on('name', () => channel?.track({ name: World.displayName(), done: World.flag('adminUnlocked'), at: Date.now() }));
    World.on('flag', ({ name }) => { if (name === 'adminUnlocked') { channel?.track({ name: World.displayName(), done: true, at: Date.now() }); stopPhantom(); } });

    // ── the one that belongs to nobody ──
    let phantomRaf = 0, phantomTimer = 0;
    function startPhantom() {
        if (phantom || World.flag('adminUnlocked') || !World.isMidnightWindow() || !osOn()) return;
        phantom = { el: cursorEl('phantom', '', '#000', true), x: Math.random(), y: 0.3 + Math.random() * 0.4, tx: 0.5, ty: 0.5, wait: 0 };
        let mouse = { x: 0.5, y: 0.5 };
        phantom.onMouse = e => { const o = os().getBoundingClientRect(); mouse = { x: (e.clientX - o.left) / o.width, y: (e.clientY - o.top) / o.height }; };
        window.addEventListener('mousemove', phantom.onMouse, { passive: true });
        updateTray();
        const step = () => {
            if (!phantom) return;
            phantomRaf = requestAnimationFrame(step);
            if (phantom.wait > 0) { phantom.wait--; return; }
            const dx = phantom.tx - phantom.x, dy = phantom.ty - phantom.y, d = Math.hypot(dx, dy);
            if (d < 0.004) {
                phantom.wait = 60 + Math.random() * 240;
                if (Math.random() < 0.3) { phantom.tx = mouse.x + 0.03; phantom.ty = mouse.y + 0.04; } // comes over to look at what you're doing
                else { const icon = [...document.querySelectorAll('#desktop .desktop-icon')][Math.floor(Math.random() * 6)]; const o = os().getBoundingClientRect(), r = icon?.getBoundingClientRect(); phantom.tx = r ? (r.left - o.left + r.width / 2) / o.width : Math.random(); phantom.ty = r ? (r.top - o.top + r.height / 2) / o.height : Math.random(); }
            } else { const sp = 0.0016 + d * 0.012; phantom.x += dx / d * Math.min(sp, d); phantom.y += dy / d * Math.min(sp, d); }
            place(phantom.el, phantom.x, phantom.y);
        };
        step();
    }
    function stopPhantom() {
        if (!phantom) return;
        cancelAnimationFrame(phantomRaf);
        window.removeEventListener('mousemove', phantom.onMouse);
        phantom.el.remove(); phantom = null; updateTray();
    }
    World.on('midnight', ({ active }) => { if (active && osOn()) { clearTimeout(phantomTimer); phantomTimer = setTimeout(startPhantom, 30000 + Math.random() * 60000); } else stopPhantom(); });

    window.addEventListener('knoxiaos:shutdown', leave);
    return {
        boot() {
            gaveUp = false; failures = 0;
            join(); updateTray();
            clearTimeout(phantomTimer);
            if (World.isMidnightWindow()) phantomTimer = setTimeout(startPhantom, 30000 + Math.random() * 60000);
        },
        count: () => others.size + (phantom ? 1 : 0),
        // test/debug helpers
        _simulate(id, name, x, y, done = false) { others.set(id, { name: cleanName(name), done }); updateTray(); showCursor(id, x, y); },
        _phantom: () => { startPhantom(); },
    };
})();
function visitorsOnBoot() { KnoxiaVisitors.boot(); }

// ── Guestbook: visitors.txt ───────────────────────────────────────────────
const GUESTBOOK_SIGNED = 'knoxia_guestbook_signed';
const guestbookSigned = () => { try { return JSON.parse(localStorage.getItem(GUESTBOOK_SIGNED) || '{}'); } catch (e) { return {}; } };
function guestbookCanSign() {
    const s = guestbookSigned();
    return World.flag('adminUnlocked') ? !s.finished : !s.first;
}
VFS['My Documents'].children['visitors.txt'] = { type: 'program', launchId: 'guestbook', iconType: 'notepad', typeLabel: 'Text Document', label: 'visitors.txt', size: '2 KB', modified: 'Today' };

async function guestbookLoad() {
    const sb = KnoxiaNet.get(); if (!sb) throw new Error('offline');
    const query = sb.from('knoxia_guestbook').select('name,message,finished,created_at').order('created_at', { ascending: false }).limit(300);
    const { data, error } = await Promise.race([query, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 8000))]);
    if (error) throw error;
    return data || [];
}
function guestbookFormat(rows) {
    const mine = guestbookSigned();
    const lines = ['KNOXIAOS VISITORS', 'people who were here. be nice.', '✦ = stayed until the end of session 0317', '', '─'.repeat(52)];
    rows.forEach(r => {
        const d = new Date(r.created_at);
        const date = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
        // Own entries: same name, signed within 2 minutes of the time noted in this
        // browser (the database no longer sends the exact time back; see the sign dialog).
        const own = (mine.ids || []).includes(r.created_at)
            || ((mine.names || []).includes(r.name) && (mine.ids || []).some(t => Math.abs(new Date(t) - d) < 120000)) ? '> ' : '  ';
        const name = (r.name + (r.finished ? ' ✦' : '')).padEnd(16);
        lines.push(`${own}${date}  ${name} ${r.message ? '"' + r.message + '"' : ''}`.trimEnd());
    });
    if (!rows.length) lines.push('', '  (nobody has signed yet. be the first.)');
    return lines.join('\n');
}

function openGuestbook() {
    const existing = windows.find(w => w.id === 'guestbook');
    if (existing) { existing.minimized ? restoreWindow('guestbook') : focusWindow('guestbook'); return existing; }
    const wrap = el('div', 'gb');
    const menubar = el('div', 'xp-menubar');
    ['File', 'Edit', 'Format', 'View', 'Help'].forEach(l => { const m = el('span', 'xp-menubar-item'); m.textContent = l; menubar.appendChild(m); });
    const area = el('textarea', 'notepad-textarea gb-text'); area.readOnly = true; area.spellcheck = false; area.value = 'Loading visitors.txt...';
    const bar = el('div', 'gb-bar');
    const status = el('span', 'gb-status');
    const sign = el('button', 'xp-button'); sign.type = 'button'; sign.textContent = 'Sign the guestbook...';
    bar.append(status, sign);
    wrap.append(menubar, area, bar);
    const winObj = createWindow({ id: 'guestbook', title: 'visitors.txt - Notepad', width: 520, height: 420, iconType: 'notepad', content: wrap });
    const refresh = async () => {
        status.textContent = 'Connecting...';
        osWorking('guestbook', true); // polish round 4 (U6)
        try { const rows = await guestbookLoad(); area.value = guestbookFormat(rows); status.textContent = `${rows.length} visitor${rows.length === 1 ? '' : 's'}`; }
        catch (error) { area.value = guestbookFormat([]).replace('(nobody has signed yet. be the first.)', '(the guestbook server could not be reached. try again later.)'); status.textContent = 'Offline'; }
        osWorking('guestbook', false);
        sign.disabled = !guestbookCanSign();
        if (!guestbookCanSign()) sign.textContent = 'Signed ✓';
    };
    sign.addEventListener('click', () => guestbookSignDialog(refresh));
    refresh();
    return winObj;
}

function guestbookSignDialog(after) {
    const id = 'guestbook_sign';
    if (windows.find(w => w.id === id)) { focusWindow(id); return; }
    const finished = World.flag('adminUnlocked');
    const body = el('div', 'gb-sign');
    body.innerHTML = `<p>${finished ? 'You stayed until the end. Your name gets a ✦.' : 'Leave your name. Say something if you want.'}</p>
        <label>Name<input type="text" maxlength="24" class="gb-name"></label>
        <label>Message <small>(optional, 90 characters)</small><input type="text" maxlength="90" class="gb-msg"></label>
        <div class="gb-error" hidden></div>
        <div class="tm-actions"><button type="button" class="xp-button gb-ok">Sign</button><button type="button" class="xp-button gb-cancel">Cancel</button></div>`;
    createWindow({ id, title: 'Sign visitors.txt', width: 340, height: 250, iconType: 'notepad', content: body, resizable: false });
    const name = body.querySelector('.gb-name'), msg = body.querySelector('.gb-msg'), err = body.querySelector('.gb-error'), ok = body.querySelector('.gb-ok');
    name.value = World.name() || '';
    setTimeout(() => (name.value ? msg : name).focus(), 50);
    [name, msg].forEach(i => i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') ok.click(); }));
    body.querySelector('.gb-cancel').addEventListener('click', () => closeWindow(id));
    ok.addEventListener('click', async () => {
        const n = name.value.trim(), m = msg.value.trim();
        if (!n) { err.hidden = false; err.textContent = 'Please type a name.'; return; }
        ok.disabled = true; err.hidden = true;
        try {
            const sb = KnoxiaNet.get(); if (!sb) throw new Error('offline');
            // Fix: no longer asks the database to send the new row back (.select()).
            // That needs read rights on the new row, which the site's anon role only
            // partly has, and it is not needed: the signed time is noted locally.
            const insert = sb.from('knoxia_guestbook').insert({ name: n, message: m, finished });
            const { error } = await Promise.race([insert, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 8000))]);
            if (error) throw error;
            const s = guestbookSigned();
            s[finished ? 'finished' : 'first'] = true; s.ids = [...(s.ids || []), new Date().toISOString()]; s.names = [...(s.names || []), n.replace(/\s+/g, ' ')];
            try { localStorage.setItem(GUESTBOOK_SIGNED, JSON.stringify(s)); } catch (e) {}
            closeWindow(id); playUISound('notify'); after?.();
        } catch (error) {
            // Fix: every failure used to say "could not be reached", even when the
            // server answered with an error. Now the real reason is in the console,
            // and the message says which kind of problem it is (with its code).
            const text = String(error?.message || error);
            const code = error?.code ? ` (${error.code})` : '';
            console.error('[guestbook] sign failed:', error);
            err.hidden = false;
            err.textContent =
                /BLOCKED/.test(text) ? "That can't be posted here. Try different words." :
                /BUSY/.test(text) ? 'Lots of people are signing right now. Try again in a minute.' :
                /EMPTY/.test(text) ? 'Please type a name.' :
                /timeout|offline|Failed to fetch|NetworkError/i.test(text) ? 'The guestbook server could not be reached.' :
                `The guestbook refused the entry${code}. Try again later.`;
            ok.disabled = false;
        }
    });
}
