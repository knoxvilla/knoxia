/**
 * KnoxiaOS — intros/camcorder.js
 * "Camcorder tape" intro (replaces the synthwave disc). Shaky MiniDV footage
 * of the real 3D monitor in a dark bedroom, lit by a desk lamp, with
 * "REC 17 MAR 2004 11:46 PM" in the corner. The camera walks in to the screen
 * as the machine boots, then the tape glitches into the desktop.
 *
 * Story: the timestamp is one minute before the crash. After the ending
 * (adminUnlocked) the date and time read the visitor's real Stockholm time.
 * Shutdown: the tape rewinds and stops on a VCR-blue screen.
 */
'use strict';

const Camcorder = (() => {
    let room = null, hiddenStars = [], rafId = 0, savedCam = null;

    function buildRoom(host) {
        const T = host.THREE;
        const box = new T.Box3().setFromObject(host.monitorGroup);
        const c = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
        const group = new T.Group(); group.name = 'camcorder-room';
        const mat = (color, roughness = 0.9) => new T.MeshStandardMaterial({ color, roughness, metalness: 0 });
        // desk the computer stands on
        const desk = new T.Mesh(new T.BoxGeometry(size.x * 3.2, size.y * 0.06, size.z * 2.2), mat(0x3a281b, 0.75));
        desk.position.set(c.x, box.min.y - size.y * 0.03, c.z + size.z * 0.25); group.add(desk);
        // floor far below, wall behind, a poster and a shelf to give the room depth
        const floor = new T.Mesh(new T.PlaneGeometry(200, 200), mat(0x16120f));
        floor.rotation.x = -Math.PI / 2; floor.position.y = box.min.y - size.y * 1.1; group.add(floor);
        const wall = new T.Mesh(new T.PlaneGeometry(120, 60), mat(0x2b2724));
        wall.position.set(c.x, c.y + 6, box.min.z - size.z * 0.9); group.add(wall);
        const poster = new T.Mesh(new T.PlaneGeometry(size.x * 0.55, size.x * 0.75), mat(0x4b3a52, 0.6));
        poster.position.set(c.x - size.x * 1.15, c.y + size.y * 0.55, wall.position.z + 0.05); poster.rotation.z = 0.03; group.add(poster);
        const shelf = new T.Mesh(new T.BoxGeometry(size.x * 0.9, size.y * 0.04, size.z * 0.4), mat(0x2f2117));
        shelf.position.set(c.x + size.x * 1.2, c.y + size.y * 0.8, wall.position.z + size.z * 0.2); group.add(shelf);
        [0, 1, 2, 3].forEach(i => {
            const book = new T.Mesh(new T.BoxGeometry(size.x * 0.08, size.y * 0.22, size.z * 0.3), mat([0x5a2a22, 0x22344a, 0x3d4a2a, 0x6b5a3a][i]));
            book.position.set(shelf.position.x - size.x * 0.3 + i * size.x * 0.1, shelf.position.y + size.y * 0.13, shelf.position.z); group.add(book);
        });
        // desk clutter: keyboard, mouse + pad, speakers, CD tower
        const deskTop = box.min.y;
        const keyboard = new T.Mesh(new T.BoxGeometry(size.x * 0.95, size.y * 0.025, size.z * 0.28), mat(0xcfc8b8, 0.6));
        keyboard.position.set(c.x, deskTop + size.y * 0.013, box.max.z + size.z * 0.28); keyboard.rotation.x = 0.06; group.add(keyboard);
        const keys = new T.Mesh(new T.BoxGeometry(size.x * 0.88, size.y * 0.01, size.z * 0.2), mat(0x8e877a, 0.8));
        keys.position.set(c.x, deskTop + size.y * 0.03, box.max.z + size.z * 0.28); group.add(keys);
        const pad = new T.Mesh(new T.BoxGeometry(size.x * 0.32, size.y * 0.004, size.z * 0.26), mat(0x1d2a4a, 0.9));
        pad.position.set(c.x + size.x * 0.78, deskTop + size.y * 0.003, box.max.z + size.z * 0.3); group.add(pad);
        const mouse = new T.Mesh(new T.SphereGeometry(size.x * 0.05, 16, 12), mat(0xd8d2c4, 0.5));
        mouse.scale.set(1, 0.5, 1.5); mouse.position.set(c.x + size.x * 0.78, deskTop + size.y * 0.02, box.max.z + size.z * 0.3); group.add(mouse);
        [-1, 1].forEach(side => {
            const spk = new T.Mesh(new T.BoxGeometry(size.x * 0.18, size.y * 0.3, size.z * 0.2), mat(0x1c1a19, 0.7));
            spk.position.set(c.x + side * size.x * 0.82, deskTop + size.y * 0.15, c.z + size.z * 0.05); group.add(spk);
            const cone = new T.Mesh(new T.CircleGeometry(size.x * 0.055, 20), mat(0x0c0b0b, 0.95));
            cone.position.set(spk.position.x, spk.position.y - size.y * 0.04, spk.position.z + size.z * 0.101); group.add(cone);
        });
        const tower = new T.Mesh(new T.CylinderGeometry(size.x * 0.06, size.x * 0.06, size.y * 0.6, 12), mat(0x2a2a2e, 0.6));
        tower.position.set(c.x - size.x * 1.25, deskTop + size.y * 0.3, c.z - size.z * 0.1); group.add(tower);
        // desk lamp you can see: base, arm, shade
        const lampBase = new T.Mesh(new T.CylinderGeometry(size.x * 0.1, size.x * 0.12, size.y * 0.03, 20), mat(0x1a1a1a, 0.4));
        lampBase.position.set(c.x - size.x * 1.05, deskTop + size.y * 0.015, c.z + size.z * 0.45); group.add(lampBase);
        const arm = new T.Mesh(new T.CylinderGeometry(size.x * 0.012, size.x * 0.012, size.y * 0.55, 8), mat(0x1a1a1a, 0.4));
        arm.position.set(lampBase.position.x + size.x * 0.06, deskTop + size.y * 0.29, lampBase.position.z); arm.rotation.z = -0.25; group.add(arm);
        const shade = new T.Mesh(new T.ConeGeometry(size.x * 0.13, size.y * 0.14, 20, 1, true), new T.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5, side: T.DoubleSide }));
        shade.position.set(lampBase.position.x + size.x * 0.16, deskTop + size.y * 0.56, lampBase.position.z + size.z * 0.02); shade.rotation.z = -0.9; group.add(shade);
        const bulb = new T.Mesh(new T.SphereGeometry(size.x * 0.035, 12, 10), new T.MeshBasicMaterial({ color: 0xffd8a0 }));
        bulb.position.set(shade.position.x + size.x * 0.03, shade.position.y - size.y * 0.04, shade.position.z); group.add(bulb);
        // window blinds on the side wall, with cold moonlight coming through
        const side = new T.Mesh(new T.PlaneGeometry(80, 60), mat(0x24211f));
        side.rotation.y = -Math.PI / 2; side.position.set(c.x + size.x * 2.6, c.y + 6, c.z); group.add(side);
        for (let i = 0; i < 9; i++) {
            const slat = new T.Mesh(new T.PlaneGeometry(size.z * 1.1, size.y * 0.035), new T.MeshBasicMaterial({ color: 0x8aa0c8 }));
            slat.rotation.y = -Math.PI / 2; slat.position.set(side.position.x - 0.02, c.y + size.y * (0.9 - i * 0.075), c.z + size.z * 0.4); group.add(slat);
        }
        const moon = new T.SpotLight(0x9fb6ff, 60, 0, 0.5, 0.6, 2);
        moon.position.set(side.position.x - 0.5, c.y + size.y * 0.6, c.z + size.z * 0.4); moon.target.position.set(c.x - size.x * 0.3, deskTop, c.z); group.add(moon, moon.target);
        // a chair the camera walks past at the start
        const chair = new T.Group();
        const back = new T.Mesh(new T.BoxGeometry(size.x * 0.75, size.y * 0.75, size.z * 0.08), mat(0x0d0c0c, 0.9));
        back.position.y = size.y * 0.35; chair.add(back);
        const seat = new T.Mesh(new T.BoxGeometry(size.x * 0.75, size.y * 0.06, size.z * 0.6), mat(0x0d0c0c, 0.9));
        seat.position.set(0, -size.y * 0.05, -size.z * 0.3); chair.add(seat);
        chair.position.set(c.x - size.x * 0.55, deskTop - size.y * 0.25, c.z + size.z * 2.1); chair.rotation.y = 0.35; group.add(chair);
        // warm desk lamp + the cold glow of the screen
        // (scene lights are physically based: the existing intro light is 80, so these are in that range)
        const lamp = new T.PointLight(0xffb070, 140, 0, 2);
        lamp.position.set(c.x - size.x * 0.9, box.min.y + size.y * 0.5, c.z + size.z * 0.5); group.add(lamp);
        const glow = new T.PointLight(0x8fb4ff, 22, 0, 2);
        glow.position.set(c.x, c.y + size.y * 0.15, box.max.z + size.z * 0.35); group.add(glow);
        group.add(new T.AmbientLight(0x5a4a3c, 0.55));
        group.userData = { c, size, box };
        return group;
    }

    let wallpaperImage = null;
    const logoImage = new Image(); logoImage.src = './brand/knoxiaos-mark.svg';
    function drawMonitor(host, phase, t) {
        // what the CRT shows while being filmed: boot, then the desktop
        const g = host.screenCtx, w = host.screenCanvas.width, h = host.screenCanvas.height;
        const SZ = { x: 108, y: 68, w: 287, h: 252 };
        g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
        if (phase === 'boot') {
            if (logoImage.complete && logoImage.naturalWidth) g.drawImage(logoImage, SZ.x + SZ.w / 2 - 62, SZ.y + SZ.h * 0.42 - 22, 26, 26);
            g.fillStyle = '#fff'; g.font = '22px Tahoma'; g.textAlign = 'center';
            g.fillText('Knoxia', SZ.x + SZ.w / 2 + 4, SZ.y + SZ.h * 0.42); g.fillStyle = '#f39c2a'; g.font = 'italic bold 11px Tahoma'; g.fillText('OS', SZ.x + SZ.w / 2 + 50, SZ.y + SZ.h * 0.38);
            const bw = 90, bx = SZ.x + SZ.w / 2 - bw / 2, by = SZ.y + SZ.h * 0.58;
            g.strokeStyle = '#888'; g.strokeRect(bx, by, bw, 9);
            const off = (t * 70) % (bw + 30) - 30;
            g.fillStyle = '#3a6fd8'; for (let i = 0; i < 3; i++) { const x = bx + off + i * 9; if (x > bx && x < bx + bw - 7) g.fillRect(x, by + 2, 7, 5); }
            g.textAlign = 'left';
        } else if (phase === 'crash') {
            g.fillStyle = '#0000aa'; g.fillRect(SZ.x, SZ.y, SZ.w, SZ.h);
            g.fillStyle = '#fff'; g.font = '9px "Courier New"'; g.textAlign = 'left';
            ['A problem has been detected and', 'KnoxiaOS has been shut down to', 'prevent damage to your computer.', '', 'SESSION_0317_NOT_SAVED', '', '*** STOP: 0x0000007B'].forEach((line, i) => g.fillText(line, SZ.x + 10, SZ.y + 24 + i * 13));
        } else if (phase === 'desktop' && wallpaperImage?.complete && wallpaperImage.naturalWidth) {
            // the real wallpaper, shown on the filmed CRT
            g.drawImage(wallpaperImage, SZ.x, SZ.y, SZ.w, SZ.h - 14);
            g.fillStyle = '#245edb'; g.fillRect(SZ.x, SZ.y + SZ.h - 14, SZ.w, 14);
            g.fillStyle = '#3c9a2e'; g.fillRect(SZ.x, SZ.y + SZ.h - 14, 42, 14);
        } else if (phase === 'desktop') {
            const sky = g.createLinearGradient(0, SZ.y, 0, SZ.y + SZ.h); sky.addColorStop(0, '#2c6ad6'); sky.addColorStop(0.55, '#8fb8ef'); sky.addColorStop(0.56, '#4f9a2c'); sky.addColorStop(1, '#2f6e1a');
            g.fillStyle = sky; g.fillRect(SZ.x, SZ.y, SZ.w, SZ.h);
            g.fillStyle = '#245edb'; g.fillRect(SZ.x, SZ.y + SZ.h - 14, SZ.w, 14);
            g.fillStyle = '#3c9a2e'; g.fillRect(SZ.x, SZ.y + SZ.h - 14, 42, 14);
        }
        host.markScreenDirty();
    }

    function osd(node, adminDone) {
        const real = adminDone ? IntroKit.stockholmDate() : null;
        const dateText = real ? `${String(real.s.day).padStart(2, '0')} ${real.mon} ${real.s.year}` : '17 MAR 2004';
        node.innerHTML = `
            <div class="kx-cam-grain"></div><div class="kx-cam-lines"></div><div class="kx-cam-vignette"></div>
            <div class="kx-cam-osd kx-cam-tl" data-cam-mode>STBY</div>
            <div class="kx-cam-osd kx-cam-tr">SP&nbsp;&nbsp;<span class="kx-cam-batt"><i></i></span></div>
            <div class="kx-cam-osd kx-cam-bl">${dateText}</div>
            <div class="kx-cam-osd kx-cam-br" data-cam-time></div>
            <div class="kx-cam-osd kx-cam-focus" data-cam-focus>[ AF ]</div>
            <div class="kx-cam-osd kx-cam-zoom" data-cam-zoom>W <span><i></i></span> T</div>
            <div class="kx-cam-track" data-cam-track></div>`;
        let seconds = real ? real.s.hour * 3600 + real.s.minute * 60 + real.s.second : 23 * 3600 + 46 * 60 + 52;
        const timeEl = node.querySelector('[data-cam-time]');
        const render = () => {
            const hh = Math.floor(seconds / 3600) % 24, mm = Math.floor(seconds / 60) % 60, ss = seconds % 60;
            timeEl.textContent = `${hh % 12 || 12}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
        };
        render();
        return setInterval(() => { seconds++; render(); }, 1000);
    }

    return {
        skipZoom: true,
        preview(done) {
            IntroKit.drawScreen([['VIDEO 1', '#fff'], '', ['▶ PLAY   SP', '#fff']], { bg: '#0018a8', font: 'bold 16px "Courier New", monospace', x: 130, y: 120, lh: 22 });
            IntroKit.tone(1200, 40, { volume: 0.012 });
            setTimeout(done, 850);
        },

        async enter(done) {
            const host = IntroKit.host(); const T = host.THREE;
            const adminDone = World.flag('adminUnlocked');
            wallpaperImage = new Image(); wallpaperImage.src = host.getTransitionWallpaperSource();
            // 1. Swap space for a bedroom: hide the stars, build the room once.
            if (!room) room = buildRoom(host);
            // The landing page is already a real bedroom (landing-room.js): film that instead of the stand-in.
            const realRoom = !!(window.KnoxiaLandingRoom && window.KnoxiaLandingRoom.ready);
            if (!realRoom) host.sceneA.add(room);
            hiddenStars = [];
            host.sceneA.traverse(obj => { if (obj.isPoints && obj.visible && obj.parent?.name !== 'landing-room') { obj.visible = false; hiddenStars.push(obj); } });
            const savedBg = host.sceneA.background; host.sceneA.background = new T.Color(0x050403);
            const { c, size } = room.userData;
            savedCam = { fov: host.cameraA.fov };
            host.cameraA.fov = 42; host.cameraA.updateProjectionMatrix();
            host.canvas.style.filter = 'contrast(1.12) saturate(.7) sepia(.18) blur(2.5px)';
            // 2. Camcorder overlay
            const node = IntroKit.layer('kx-camcorder', 'kx-camcorder');
            const clock = osd(node, adminDone);
            const hiss = IntroKit.noise(8800, { volume: 0.022, freq: 5200, q: 0.3 });
            IntroKit.tone(48, 8600, { type: 'sine', volume: 0.012 });
            // 3. Handheld walk-in: start across the room, end at the glass
            const from = new T.Vector3(c.x + size.x * 1.15, c.y + size.y * 0.32, c.z + size.z * 3.1);
            const to = new T.Vector3(c.x + size.x * 0.02, c.y + size.y * 0.12, c.z + size.z * 1.2);
            const look = new T.Vector3(c.x, c.y + size.y * 0.12, c.z);
            // The walk is timed so the tape tears exactly as the clock reaches 11:47:00 (the crash).
            const start = performance.now(), duration = 7600 * IntroKit.speed();
            const modeEl = node.querySelector('[data-cam-mode]'), zoomEl = node.querySelector('[data-cam-zoom]');
            setTimeout(() => { modeEl.innerHTML = '<span class="kx-cam-rec">●</span> REC'; IntroKit.tone(1800, 30, { volume: 0.01 }); }, 550 * IntroKit.speed());
            // footsteps and breathing from whoever is holding the camera
            for (let i = 0; i < 9; i++) setTimeout(() => { IntroKit.tone(62 + (i % 2) * 8, 90, { type: 'sine', volume: 0.05 }); IntroKit.noise(60, { volume: 0.02, freq: 300, q: 1 }); }, (1300 + i * 620) * IntroKit.speed());
            [0, 2400, 4800].forEach(at => setTimeout(() => IntroKit.noise(1100, { volume: 0.012, freq: 420, q: 0.8 }), (600 + at) * IntroKit.speed()));
            const ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
            let phase = 'off';
            const step = now => {
                const t = Math.min(1, (now - start) / duration), e = ease(t), secs = (now - start) / 1000;
                const shake = IntroKit.host().reducedMotion() ? 0.25 : 1;
                const jx = (Math.sin(secs * 1.7) * 0.05 + Math.sin(secs * 4.3) * 0.02) * size.x * shake;
                const jy = (Math.sin(secs * 2.3 + 1) * 0.03 + Math.sin(secs * 6.1) * 0.012) * size.y * shake;
                host.cameraA.position.lerpVectors(from, to, e).add(new T.Vector3(jx, jy + Math.abs(Math.sin(secs * 3.1)) * 0.02 * size.y * shake, 0));
                host.cameraA.lookAt(look.x + jx * 0.3, look.y + jy * 0.3, look.z);
                host.cameraA.rotateZ(Math.sin(secs * 1.3) * 0.012 * shake);
                const nextPhase = secs < 1.2 ? 'off' : secs < 4.6 ? 'boot' : secs < 6.8 ? 'desktop' : 'crash';
                zoomEl.style.opacity = secs > 4.2 && secs < 7.4 ? '1' : '0';
                zoomEl.querySelector('i').style.width = Math.min(100, Math.max(0, (secs - 4.2) / 3.2 * 100)) + '%';
                // white balance drifts slightly, like a cheap sensor adjusting
                const wb = Math.sin(secs * 0.6) * 6;
                if (nextPhase !== 'off') drawMonitor(host, nextPhase, secs);
                else if (phase !== 'off') drawMonitor(host, 'off', secs);
                phase = nextPhase;
                // autofocus hunts twice, then settles
                const blur = secs < 0.9 ? 2.5 - secs * 2.2 : secs > 2.6 && secs < 3.1 ? 1.8 : 0.55;
                host.canvas.style.filter = `contrast(1.12) saturate(.7) sepia(.18) hue-rotate(${wb.toFixed(1)}deg) blur(${blur.toFixed(2)}px)`;
                node.querySelector('[data-cam-focus]').style.opacity = blur > 1 ? '1' : '0';
                if (t < 1 || secs < 8.1) rafId = requestAnimationFrame(step);
            };
            rafId = requestAnimationFrame(step);
            await IntroKit.sleep(7700);
            node.querySelector('[data-cam-track]').classList.add('is-rolling');
            IntroKit.noise(500, { volume: 0.05, freq: 1500, q: 0.5 });
            await IntroKit.sleep(500);
            cancelAnimationFrame(rafId);
            clearInterval(clock); hiss?.stop();
            // 4. Put space back for the next time the monitor is shown, then hand off.
            const restore = () => {
                if (!realRoom) host.sceneA.remove(room);
                hiddenStars.forEach(obj => { obj.visible = true; });
                host.sceneA.background = savedBg;
                host.cameraA.fov = savedCam.fov; host.cameraA.updateProjectionMatrix();
                host.canvas.style.filter = '';
            };
            node.classList.add('is-static');
            await IntroKit.sleep(220);
            restore();
            await IntroKit.handOff(node, done, { fadeMs: 260 });
        },

        async shutdown() {
            const host = IntroKit.host();
            host.beginShutdownAudio();
            const node = IntroKit.layer('kx-camcorder', 'kx-camcorder kx-cam-rewind');
            node.innerHTML = `<div class="kx-cam-grain"></div><div class="kx-cam-lines"></div><div class="kx-cam-rewind-bands"><i></i><i></i><i></i></div><div class="kx-cam-osd kx-cam-tl" data-cam-mode>◀◀ REW</div>`;
            host.osLayer.classList.add('kx-os-rewinding');
            IntroKit.noise(1600, { volume: 0.04, freq: 3200, q: 0.6 });
            await IntroKit.sleep(1500);
            host.osLayer.classList.remove('kx-os-rewinding');
            host.osLayer.style.display = 'none';
            node.className = 'kx-intro kx-camcorder kx-cam-vcr';
            node.innerHTML = '<div class="kx-cam-osd kx-cam-tl">■ STOP</div><div class="kx-cam-osd kx-cam-center">VIDEO 1</div>';
            IntroKit.tone(900, 50, { volume: 0.015 });
            await IntroKit.sleep(900);
            node.innerHTML = ''; node.style.background = '#000';
            await IntroKit.sleep(300);
            IntroKit.remove(node); node.style.background = '';
            host.finishShutdownAtMonitor();
        },
    };
})();
KnoxiaIntros.camcorder = Camcorder;
