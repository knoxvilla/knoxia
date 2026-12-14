/**
 * KnoxiaOS — intros/hijack.js
 * The rare (1.5%) hijack, v2. Since Nibblo stage 4 it's the visitor's
 * own pet that logs on (through `KBit`, see story/kbit.js).
 *
 *   1. A blinking cursor that goes on too long.
 *   2. The boot screen starts; the logo glitches red and the bar freezes.
 *   3. The Welcome screen lists three users: Administrator (disconnected),
 *      the visitor, and their pet. A cursor that isn't yours hovers over the
 *      visitor's name... then drifts to the pet and clicks.
 *   4. "Loading <pet>'s personal settings..."
 *   5. An empty, dim desktop. The Nibblo, big, in the middle: "hello again, knox."
 *      For one frame his real face shows (skipped with Reduce sudden scares).
 *   6. Everything comes back as if nothing happened.
 */
'use strict';

KnoxiaIntros.hijack = {
    preview(done) {
        IntroKit.drawScreen(['_'], { color: '#c0c0c0', font: 'bold 18px "Courier New", monospace' });
        setTimeout(done, 900);
    },

    async enter(done) {
        const host = IntroKit.host();
        const node = IntroKit.layer('kx-hijack', 'kx-hijack');
        window._knoxiaHijackActive = true;
        const gentle = World.prefs.reduceScares();
        const name = World.name();

        // 1. cursor
        node.innerHTML = '<div class="kx-hj-cursor">_</div>';
        await IntroKit.sleep(1700);
        node.innerHTML = '';

        // 2. boot screen with a glitching logo and a frozen bar
        const boot = IntroKit.bootScreen(node);
        await IntroKit.sleep(1300);
        boot.querySelector('.kx-boot-logo')?.classList.add('is-glitch');
        IntroKit.noise(220, { volume: 0.04, freq: 900, q: 0.6 });
        boot.classList.add('is-frozen');
        await IntroKit.sleep(1500);
        boot.remove();

        // 3. Welcome screen; the choice is made for you
        const screen = IntroKit.welcomeScreen(node, { users: [
            { id: 'admin', name: 'Administrator', note: 'Disconnected · session 0317', avatar: 'admin', disabled: true },
            { id: 'you', name: name || 'Guest', note: '', avatar: 'guest' },
            { id: 'kbit', name: (typeof KBit !== 'undefined' && KBit.name) || 'Nibblo', note: 'K-Bit Nibblo 2.0', avatar: 'kbit', avatarImg: (typeof KBit !== 'undefined' && KBit.portrait?.()) || '' },
        ] });
        IntroKit.tone(659, 140, { type: 'sine', volume: 0.016 });
        node.classList.add('kx-hj-nocursor');
        const pointer = document.createElement('div'); pointer.className = 'kx-hj-pointer'; node.appendChild(pointer);
        const tileAt = id => { const r = screen.querySelector(`[data-user="${id}"] .kx-wl-avatar`).getBoundingClientRect(); return { x: r.left + r.width * 0.6, y: r.top + r.height * 0.55 }; };
        const move = (p, ms) => { pointer.style.transition = `left ${ms}ms cubic-bezier(.4,.1,.2,1), top ${ms}ms cubic-bezier(.4,.1,.2,1)`; pointer.style.left = p.x + 'px'; pointer.style.top = p.y + 'px'; return IntroKit.sleep(ms); };
        const hover = id => screen.querySelectorAll('.kx-wl-user').forEach(tile => tile.classList.toggle('is-hover', tile.dataset.user === id));
        pointer.style.left = (window.innerWidth * 0.5) + 'px'; pointer.style.top = (window.innerHeight * 0.82) + 'px';
        await IntroKit.sleep(800);
        await move(tileAt('you'), 1100); hover('you');
        await IntroKit.sleep(900);                                       // it lingers on your name...
        await move(tileAt('kbit'), gentle ? 900 : 380); hover('kbit');
        await IntroKit.sleep(450);
        screen.querySelector('[data-user="kbit"]').classList.add('is-chosen');
        IntroKit.tone(1400, 25, { volume: 0.02 });
        await IntroKit.sleep(300);
        pointer.remove();

        // 4. his settings load
        IntroKit.welcomeStatus(screen, `Loading ${(typeof KBit !== 'undefined' && KBit.name) || 'Nibblo'}'s personal settings...`);
        await IntroKit.sleep(1600);

        // 5. empty, dim desktop; the pet in the middle
        const os = host.osLayer;
        host.prepareOSForArrival();
        os.classList.add('kx-hijacked');
        await IntroKit.fade(node, 0, 500);
        IntroKit.remove(node); node.classList.remove('kx-hj-nocursor');
        const desktop = document.getElementById('desktop');
        const tint = document.createElement('div'); tint.className = 'kx-hj-tint'; desktop.appendChild(tint);
        await IntroKit.sleep(600);
        if (typeof KBit !== 'undefined') KBit.show({ greet: false });
        if (typeof KBit !== 'undefined' && KBit.visible) {
            document.querySelector('.kbit')?.classList.add('kbit-hijack-center');
            KBit.center?.(true);
            await IntroKit.sleep(900);
            const days = World.daysSinceLastVisit();
            const line = !name ? "hello. i don't know your name yet. i will."
                : days >= 2 ? `hello again, ${name}. you were gone ${days} days.` : `hello again, ${name}.`;
            KBit.say(line, { hold: 4000 });
            await IntroKit.sleep(2600);
            if (!gentle) { KBit._corruption(1); await IntroKit.sleep(110); KBit._corruption(null); }
            await IntroKit.sleep(1600);
            document.querySelector('.kbit')?.classList.remove('kbit-hijack-center');
            KBit.center?.(false);
        }

        // 6. as if nothing happened
        tint.classList.add('is-leaving');
        os.classList.remove('kx-hijacked');
        await IntroKit.sleep(500);
        tint.remove();
        window._knoxiaHijackActive = false;
        done();
    },

    async shutdown() {
        return KnoxiaIntros.post.shutdown();
    },
};
