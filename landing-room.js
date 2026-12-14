/**
 * KnoxiaOS — landing-room.js
 * The landing page as a real 3D set: the computer on a desk in a dark Stockholm
 * bedroom at 3 AM. Modelled in Blender and path-traced; the lighting is baked
 * into room/room.glb, so it looks like the render and still runs fast.
 *
 * No overlay UI. Everything you can do is an object in the room:
 *   - the glowing power button on the tower boots the machine (same as Enter)
 *   - the sticky note on the monitor is the credits (the camera leans in)
 *   - the burned CD on the desk is the info
 *   - the monitor itself still opens the hidden terminal menu (main.js)
 * UNDOCK breaks the room apart: walls, floor and window drift off into the
 * stars and only the desk is left floating. Coming back puts it together.
 *
 * Built by tools/landing/scene.py + bake.py (Blender). Coordinates in
 * room/room.json are in the computer model's own glTF space, so the room
 * group gets the same transform as the monitor in main.js.
 */
import * as THREE from 'three';

export function createLandingRoom(host) {
    const { sceneA, cameraA, canvas, loader, getMonitor, getState, onEnter, onInfo } = host;
    const room = new THREE.Group(); room.name = 'landing-room';
    room.rotation.y = -Math.PI / 2; room.position.y = -3.5;
    const api = { ready: false, focus: null, group: room };
    let marks = null, pieces = {}, baked = [], fx = {}, snow = null, hits = [], hover = null;
    const home = new Map();           // each room piece's original transform, for putting it back
    let broken = false, flickerAt = performance.now() + 9000 + Math.random() * 15000, flickering = 0;
    // The bake comes out lighter and flatter than the path-traced stills: a curve on the baked
    // light brings the shadows back down (x = gamma, y = gain; the lamp flicker dips the gain).
    const toneU = { value: new THREE.Vector2(1.55, 1.0) };
    const toned = m => {
        m.onBeforeCompile = sh => {
            sh.uniforms.uTone = toneU;
            sh.fragmentShader = 'uniform vec2 uTone;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.rgb = pow(diffuseColor.rgb, vec3(uTone.x)) * uTone.y;');
        };
        m.customProgramCacheKey = () => 'knoxia-room-tone'; m.needsUpdate = true; return m;
    };
    // a soft vignette over the landing, like the stills (gone during flight)
    const vignette = document.createElement('div');
    vignette.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;transition:opacity 1.2s;background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,0) 52%,rgba(0,0,0,.55) 100%)';
    document.body.appendChild(vignette);
    const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(-9, -9), drift = new THREE.Vector2(), driftTo = new THREE.Vector2();

    // soft round glow for LEDs and the lamp bulb
    const glowTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
        const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const glow = (pos, color, size) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        s.position.fromArray(pos); s.scale.setScalar(size); s.userData.base = size; room.add(s); return s;
    };

    Promise.all([
        fetch('room/room.json').then(r => r.json()),
        new Promise((res, rej) => loader.load('room/room.glb', res, undefined, rej)),
    ]).then(([json, gltf]) => {
        marks = json;
        const scene = gltf.scene;
        const crtCopies = [];
        scene.traverse(o => {
            if (!o.isMesh) return;
            const m = o.material;
            if (o.name.startsWith('crtbake_')) crtCopies.push(o);
            if (/led|bulb/i.test(o.name)) {                        // live lights: not baked, they glow
                o.material = new THREE.MeshBasicMaterial({ color: m.emissive && m.emissive.getHex() ? m.emissive : m.color });
                return;
            }
            if (m.map || m.emissiveMap) {
                o.material = new THREE.MeshBasicMaterial({ map: m.map || m.emissiveMap, transparent: false });
                o.material.map.anisotropy = 8;
                if (!/^Plane/.test(o.name)) toned(o.material);      // the city outside stays as painted
                baked.push(o.material);
            }
        });
        // room pieces that fly apart on UNDOCK (plus the view out of the window)
        (marks.pieces || []).forEach(name => { const o = scene.getObjectByName(name); if (o) pieces[name] = o; });
        scene.traverse(o => { if (o.isMesh && o.material.map && /^Plane/.test(o.name) && !pieces[o.name]) pieces.night = o; });
        room.add(...scene.children.slice());
        Object.values(pieces).forEach(o => home.set(o, { p: o.position.clone(), q: o.quaternion.clone() }));
        // glows
        fx.power = glow(marks.power, 0x3dff7a, .55);
        fx.monled = glow(marks.monled, 0xffae2a, .35);
        fx.spkled = glow(marks.spkled, 0xff3b20, .3);
        fx.bulb = glow(marks.bulb, 0xffd59a, 2.6);
        // invisible click targets
        const target = (name, pos, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ visible: false })); m.position.fromArray(pos); m.userData.hit = name; room.add(m); hits.push(m); return m; };
        target('power', marks.power, .75); target('sticky', marks.sticky, .75); target('cd', marks.cd, 1.05);
        buildSnow();
        sceneA.add(room);
        // the baked copy of the computer replaces the live-lit one (the screen stays the real one)
        const adopt = () => {
            const monitor = getMonitor();
            const s = monitor.scale.clone(); monitor.scale.set(1, 1, 1); monitor.updateMatrixWorld(true); room.updateMatrixWorld(true);
            monitor.traverse(o => { if (o.isMesh && !/Screen/i.test(o.name)) o.visible = false; });
            crtCopies.forEach(o => monitor.attach(o));
            monitor.scale.copy(s);
        };
        if (getMonitor()) adopt(); else host.whenMonitor(adopt);
        // fade the room in
        baked.forEach(m => { m.transparent = true; m.opacity = 0; });
        gsap.to(baked, { opacity: 1, duration: 1.6, ease: 'power2.out', onComplete: () => baked.forEach(m => { m.transparent = false; }) });
        api.ready = true;
        window.KnoxiaLandingRoom = api;
    }).catch(err => console.warn('[landing room] not loaded', err));

    // snow falling past the window, between the glass and the city
    function buildSnow() {
        const win = pieces.window, night = pieces.night; if (!win || !night) return;
        // the snow box sits between the window and the city backdrop (room-local coordinates)
        room.updateMatrixWorld(true);
        const inv = new THREE.Matrix4().copy(room.matrixWorld).invert();
        const wb = new THREE.Box3().setFromObject(win).applyMatrix4(inv); const np = night.position;
        const lo = wb.min.clone(), hi = wb.max.clone();
        const axis = ['x', 'y', 'z'].reduce((a, k) => Math.abs(np[k] - (lo[k] + hi[k]) / 2) > Math.abs(np[a] - (lo[a] + hi[a]) / 2) ? k : a, 'x');
        const near = (lo[axis] + hi[axis]) / 2, far = np[axis];
        const N = 700, pos = new Float32Array(N * 3), spd = new Float32Array(N);
        const box = { lo: lo.clone(), hi: hi.clone() };
        box.lo[axis] = Math.min(near, far) + (far > near ? 2 : 0); box.hi[axis] = Math.max(near, far) - (far > near ? 0 : 2);
        ['x', 'y', 'z'].forEach(k => { if (k !== axis && k !== 'y') { box.lo[k] -= 14; box.hi[k] += 14; } });
        box.lo.y -= 10; box.hi.y += 18;
        for (let i = 0; i < N; i++) {
            pos[i * 3] = THREE.MathUtils.lerp(box.lo.x, box.hi.x, Math.random());
            pos[i * 3 + 1] = THREE.MathUtils.lerp(box.lo.y, box.hi.y, Math.random());
            pos[i * 3 + 2] = THREE.MathUtils.lerp(box.lo.z, box.hi.z, Math.random());
            spd[i] = .6 + Math.random() * 1.1;
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        snow = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, color: 0xeef3ff, size: .32, transparent: true, depthWrite: false, opacity: .85 }));
        snow.userData = { box, spd }; snow.frustumCulled = false; room.add(snow); pieces.snow = snow; home.set(snow, { p: snow.position.clone(), q: snow.quaternion.clone() });
    }

    // ── per frame ─────────────────────────────────────────────────────────
    api.update = (delta, now) => {
        if (!api.ready) return;
        const t = now / 1000;
        fx.power.material.opacity = .55 + .45 * (0.5 + 0.5 * Math.sin(t * 2.4));
        fx.power.scale.setScalar(fx.power.userData.base * (hover === 'power' ? 1.8 : 1) * (.9 + .15 * Math.sin(t * 2.4)));
        if (snow && !broken) {
            const p = snow.geometry.attributes.position.array, { box, spd } = snow.userData;
            for (let i = 0; i < spd.length; i++) {
                p[i * 3 + 1] -= spd[i] * delta * 2.2; p[i * 3] += Math.sin(t * .7 + i) * delta * .25;
                if (p[i * 3 + 1] < box.lo.y) p[i * 3 + 1] = box.hi.y;
            }
            snow.geometry.attributes.position.needsUpdate = true;
        }
        // the lamp flickers now and then (the baked light dips with it)
        if (now > flickerAt && !flickering) { flickering = 3 + Math.floor(Math.random() * 3); flickerAt = now + 18000 + Math.random() * 30000; flick(); }
        // a slow drift with the mouse while you look around
        const state = getState();
        const idle = state === 'INTRO' && !api.focus && !window._terminalOpen && !gsap.isTweening(cameraA.position) && !broken;
        const vig = (state === 'INTRO' || state === 'LOADING') && !broken ? '1' : '0';
        if (vignette.style.opacity !== vig) vignette.style.opacity = vig;
        if (idle) {
            drift.lerp(driftTo, Math.min(1, delta * 2.2));
            cameraA.position.set(host.menuPos.x + drift.x * 1.6, host.menuPos.y + drift.y * .9, host.menuPos.z);
            cameraA.lookAt(0, 0, 0);
            raycaster.setFromCamera(ndc, cameraA);
            const h = raycaster.intersectObjects(hits, false)[0];
            const was = hover; hover = h ? h.object.userData.hit : null;
            if (hover !== was) {
                if (fx.bulb && hover === 'cd') { /* the CD catches the light */ }
                canvas.style.cursor = hover ? 'pointer' : '';
            }
        } else if (hover) { hover = null; canvas.style.cursor = ''; }
    };
    api.hovering = () => !!hover;
    function flick() {
        if (!flickering) { setDim(1); return; }
        flickering--; setDim(.62 + Math.random() * .2);
        setTimeout(() => { setDim(1); setTimeout(flick, 60 + Math.random() * 140); }, 40 + Math.random() * 70);
    }
    function setDim(v) {
        toneU.value.y = .25 + .75 * v;
        if (fx.bulb) fx.bulb.material.opacity = v;
    }

    window.addEventListener('pointermove', e => {
        ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
        driftTo.set(ndc.x, ndc.y);
    });
    // clicks on room objects win over the monitor's terminal menu
    canvas.addEventListener('click', e => {
        if (!api.ready || getState() !== 'INTRO' || broken) return;
        if (api.focus) { e.stopImmediatePropagation(); unfocus(); return; }
        // taps on a phone come without a hover first: work out what was hit from the click itself
        ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
        raycaster.setFromCamera(ndc, cameraA);
        const h = raycaster.intersectObjects(hits, false)[0]; hover = h ? h.object.userData.hit : null;
        if (!hover || window._terminalOpen) return;
        e.stopImmediatePropagation();
        if (hover === 'power') { onEnter(); return; }
        focusOn(hover);
    }, true);
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && api.focus) unfocus(); });

    // lean in to the sticky note or the CD; click anywhere (or Esc) to sit back
    function focusOn(what) {
        const p = new THREE.Vector3().fromArray(marks[what]); room.localToWorld(p);
        const from = cameraA.position.clone().sub(p).normalize();
        const dist = what === 'sticky' ? 5.2 : 7.5;
        const camTo = p.clone().add(from.multiplyScalar(dist)); if (what === 'cd') camTo.y = p.y + 6;
        const look = { v: new THREE.Vector3(0, 0, 0) };
        api.focus = what; canvas.style.cursor = '';
        gsap.to(cameraA.position, { x: camTo.x, y: camTo.y, z: camTo.z, duration: 1.3, ease: 'power3.inOut' });
        gsap.to(look.v, { x: p.x, y: p.y, z: p.z, duration: 1.3, ease: 'power3.inOut', onUpdate: () => cameraA.lookAt(look.v),
            onComplete: () => { if (what === 'cd') onInfo(); } });
        api._look = look;
    }
    function unfocus() {
        const look = api._look; api.focus = 'leaving';
        gsap.to(cameraA.position, { x: host.menuPos.x, y: host.menuPos.y, z: host.menuPos.z, duration: 1.2, ease: 'power3.inOut' });
        gsap.to(look.v, { x: 0, y: 0, z: 0, duration: 1.2, ease: 'power3.inOut', onUpdate: () => cameraA.lookAt(look.v), onComplete: () => { api.focus = null; } });
    }
    api.unfocus = () => { if (api.focus && api.focus !== 'leaving') unfocus(); };

    // ── UNDOCK: the room comes apart and drifts away ───────────────────────
    api.breakApart = () => {
        if (!api.ready || broken) return; broken = true; api.focus = null;
        const centre = new THREE.Vector3(0, 6, 0);
        Object.entries(pieces).forEach(([name, o], i) => {
            const h = home.get(o); const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); room.worldToLocal(c);
            const dir = c.clone().sub(centre); dir.y *= .4; if (dir.lengthSq() < 1) dir.set(0, -1, 0); dir.normalize();
            if (name === 'floor') dir.set(0, -1, 0);
            const dist = 160 + Math.random() * 140, delay = .15 + i * .12 + Math.random() * .2;
            const spin = new THREE.Euler((Math.random() - .5) * 1.6, (Math.random() - .5) * 1.6, (Math.random() - .5) * 1.6);
            const q = h.q.clone().multiply(new THREE.Quaternion().setFromEuler(spin));
            const st = { k: 0 };
            o.traverse(m => { if (m.material) { const c = m.material.clone(); if (m.material.onBeforeCompile && !m.isPoints) toned(c); m.material = c; m.material.transparent = true; } });
            gsap.to(st, { k: 1, duration: 3.4, delay, ease: 'power2.in', onUpdate: () => {
                o.position.copy(h.p).addScaledVector(dir, dist * st.k * st.k);
                o.quaternion.copy(h.q).slerp(q, st.k);
                o.traverse(m => { if (m.material) m.material.opacity = 1 - Math.max(0, (st.k - .55) / .45); });
            }, onComplete: () => { o.visible = false; } });
        });
        // the window's night view goes first, so the stars show through the gap
        if (pieces.night) gsap.to(pieces.night.material, { opacity: 0, duration: .8 });
    };
    api.reassemble = () => {
        if (!broken) return;
        Object.entries(pieces).forEach(([name, o], i) => {
            const h = home.get(o); o.visible = true;
            const st = { k: 1 }, from = o.position.clone(), fq = o.quaternion.clone();
            gsap.to(st, { k: 0, duration: 2.4, delay: .3 + i * .08, ease: 'power3.out', onUpdate: () => {
                o.position.lerpVectors(h.p, from, st.k); o.quaternion.copy(h.q).slerp(fq, st.k);
                o.traverse(m => { if (m.material) m.material.opacity = 1 - st.k; });
            }, onComplete: () => { o.position.copy(h.p); o.quaternion.copy(h.q); o.traverse(m => { if (m.material) { m.material.opacity = 1; m.material.transparent = m.isPoints; } }); } });
        });
        setTimeout(() => { broken = false; }, 3200);
    };
    api.isBroken = () => broken;
    return api;
}
