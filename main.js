import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

window.addEventListener('DOMContentLoaded', () => {

    // -- Shared canvas / elements -------------------------------------------
    const canvas       = document.querySelector('#monitor-canvas');
    const uiOverlay    = document.getElementById('ui-overlay');
    const enterBtn     = document.getElementById('enter-btn');
    const infoBtn      = document.getElementById('info-btn');
    const infoModal    = document.getElementById('info-modal');
    const closeInfo    = document.getElementById('close-info');
    const transOverlay = document.getElementById('transition-overlay');
    const crtCanvas    = document.getElementById('crt-canvas');
    const osLayer      = document.getElementById('os-layer');
    const crtCtx       = crtCanvas.getContext('2d');

    let appState = 'LOADING';
    function getOSAmbienceVolume() {
        try { return Number(localStorage.getItem('knoxia_setting_os_ambience') ?? '28') / 100; }
        catch (error) { return 0.28; }
    }
    try {
        window._knoxiaRecoveredSignal001 = localStorage.getItem('knoxia_recovered_signal_001') === '1';
        window._knoxiaRecoveredFragment002 = localStorage.getItem('knoxia_recovered_night_wallpaper') === '1';
    } catch (error) {
        window._knoxiaRecoveredSignal001 = false;
        window._knoxiaRecoveredFragment002 = false;
    }

    const transitionQuery = (new URLSearchParams(window.location.search).get('transition') || '').toLowerCase();
    function selectTransitionMode() {
        if (['channel','channel-menu','channel_menu'].includes(transitionQuery)) return 'channel';
        if (['terminal','terminal-boot','terminal_boot'].includes(transitionQuery)) return 'terminal';
        if (['crash','crash-recovery','crash_recovery','recovery'].includes(transitionQuery)) return 'crash';
        if (['shell','shell-unpack','shell_unpack','unpack'].includes(transitionQuery)) return 'shell';
        if (['disc','burned-disc','burned_disc','dvd'].includes(transitionQuery)) return 'disc';
        if (['public','public-access','public_access','hijack','secret','buddy','k-bit','kbit','buddy-horror','kbit-horror'].includes(transitionQuery)) return 'public';
        if (['phosphor','phosphor-03','phosphor_03'].includes(transitionQuery)) return 'phosphor';
        try {
            const previous = localStorage.getItem('knoxia_transition_last');
            if (previous !== 'public' && Math.random() < 0.015) {
                localStorage.setItem('knoxia_transition_last', 'public');
                return 'public';
            }
            const choices = ['channel','terminal','crash','shell','disc','phosphor'].filter(mode => mode !== previous);
            const selected = choices[Math.floor(Math.random() * choices.length)];
            localStorage.setItem('knoxia_transition_last', selected);
            return selected;
        } catch (error) {
            if (Math.random() < 0.015) return 'public';
            return ['channel','terminal','crash','shell','disc','phosphor'][Math.floor(Math.random() * 6)];
        }
    }
    const activeTransitionMode = selectTransitionMode();
    window._knoxiaTransitionMode = activeTransitionMode;
    window._knoxiaBuddyHorror = activeTransitionMode === 'public';

    // ---------------------------------------------------------------------
    // SCENE A - Intro: monitor sitting in space
    // SCENE B - RGB phosphor/memory transfer before OS
    // Both rendered on the same WebGL canvas; we swap scenes.
    // ---------------------------------------------------------------------

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.autoClear = true;

    // -- AUDIO -------------------------------------------------------------
    const listener      = new THREE.AudioListener();
    const bootSound     = new THREE.Audio(listener);
    const shutdownSound = new THREE.Audio(listener);
    const ambientTrack  = new THREE.Audio(listener);
    const audioLoader   = new THREE.AudioLoader();

    audioLoader.load('./boot.wav',     b => { bootSound.setBuffer(b);     bootSound.setVolume(0.8); });
    audioLoader.load('./shutdown.wav', b => { shutdownSound.setBuffer(b); shutdownSound.setVolume(0.6); });
    audioLoader.load('./ambience.wav', b => { ambientTrack.setBuffer(b); ambientTrack.setLoop(true); ambientTrack.setVolume(0); });
    const spaceAmbienceTrack = new THREE.Audio(listener);
    const timeSlipTrack = new THREE.Audio(listener);
    const spaceLowpass = listener.context.createBiquadFilter();
    spaceLowpass.type = 'lowpass';
    spaceLowpass.frequency.value = 18000;
    spaceAmbienceTrack.setFilter(spaceLowpass);
    audioLoader.load('./ambience-space.wav', b => {
        spaceAmbienceTrack.setBuffer(b); spaceAmbienceTrack.setLoop(true); spaceAmbienceTrack.setVolume(0);
        const seconds = Math.min(18, b.duration);
        const frames = Math.floor(seconds * b.sampleRate);
        const reversed = listener.context.createBuffer(b.numberOfChannels, frames, b.sampleRate);
        for (let channel = 0; channel < b.numberOfChannels; channel++) {
            const source = b.getChannelData(channel);
            const target = reversed.getChannelData(channel);
            for (let i = 0; i < frames; i++) target[i] = source[frames - 1 - i];
        }
        timeSlipTrack.setBuffer(reversed);
        timeSlipTrack.setLoop(true);
        timeSlipTrack.setVolume(0);
    });
    window._spaceAmbienceTrack = spaceAmbienceTrack;
    window.addEventListener('knoxia:settings-changed', event => {
        if (event.detail?.key !== 'space_ambience' || !spaceAmbienceTrack.isPlaying) return;
        spaceAmbienceTrack.gain.gain.setTargetAtTime(Number(event.detail.value) / 100, spaceAmbienceTrack.context.currentTime, 0.08);
    });

    // Locally generated soft point sprite keeps the transition independent
    // from third-party texture URLs.
    const starSpriteCanvas = document.createElement('canvas');
    starSpriteCanvas.width = starSpriteCanvas.height = 64;
    const starSpriteCtx = starSpriteCanvas.getContext('2d');
    const starSpriteGradient = starSpriteCtx.createRadialGradient(32, 32, 0, 32, 32, 31);
    starSpriteGradient.addColorStop(0, 'rgba(255,255,255,1)');
    starSpriteGradient.addColorStop(0.18, 'rgba(225,240,255,.95)');
    starSpriteGradient.addColorStop(0.5, 'rgba(125,175,255,.28)');
    starSpriteGradient.addColorStop(1, 'rgba(70,120,255,0)');
    starSpriteCtx.fillStyle = starSpriteGradient;
    starSpriteCtx.fillRect(0, 0, 64, 64);
    const starSpriteTexture = new THREE.CanvasTexture(starSpriteCanvas);

    // A vertical RGB phosphor cell used inside the monitor. At distance these
    // read as light; up close their rounded subpixel shape becomes obvious.
    const phosphorSpriteCanvas = document.createElement('canvas');
    phosphorSpriteCanvas.width = 64;
    phosphorSpriteCanvas.height = 64;
    const phosphorSpriteCtx = phosphorSpriteCanvas.getContext('2d');
    phosphorSpriteCtx.save();
    phosphorSpriteCtx.shadowColor = 'rgba(255,255,255,.9)';
    phosphorSpriteCtx.shadowBlur = 14;
    phosphorSpriteCtx.fillStyle = 'rgba(255,255,255,.62)';
    phosphorSpriteCtx.beginPath();
    phosphorSpriteCtx.ellipse(32, 32, 10, 25, 0, 0, Math.PI * 2);
    phosphorSpriteCtx.fill();
    phosphorSpriteCtx.shadowBlur = 5;
    phosphorSpriteCtx.fillStyle = '#fff';
    phosphorSpriteCtx.beginPath();
    phosphorSpriteCtx.ellipse(32, 32, 5, 19, 0, 0, Math.PI * 2);
    phosphorSpriteCtx.fill();
    phosphorSpriteCtx.restore();
    const phosphorSpriteTexture = new THREE.CanvasTexture(phosphorSpriteCanvas);

    // ---------------------------------------------------------------------
    // SCENE A - Intro scene
    // ---------------------------------------------------------------------
    const sceneA  = new THREE.Scene();
    sceneA.background = new THREE.Color(0x010106);

    const cameraA  = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 8000);
    const menuPos  = { x: 12, y: 6, z: 28 };
    cameraA.position.set(menuPos.x, menuPos.y, menuPos.z);
    cameraA.lookAt(0, 0, 0);
    cameraA.add(listener);

    sceneA.add(new THREE.HemisphereLight(0xffffff, 0x000000, 0.1));
    const introLight = new THREE.PointLight(0xffffff, 0, 100);
    introLight.position.set(-15, 5, 10);
    sceneA.add(introLight);

    // Background stars for scene A
    let starFieldA, starOffsetsA = [];
    const shootingStars = [];

    (function buildSceneAStars() {
        const COUNT = 12000;
        const geo   = new THREE.BufferGeometry();
        const mat   = new THREE.PointsMaterial({
            size: 1.4, transparent: true, opacity: 0,
            sizeAttenuation: true, depthWrite: false, vertexColors: true,
        });
        mat.map = starSpriteTexture;
        mat.alphaTest = 0.01;
        const v = [], c = [];
        for (let i = 0; i < COUNT; i++) {
            // 60% inner dense layer, 40% outer exploration layer
            const inner = i < COUNT*0.6;
            const range = inner ? 2000 : 8000;
            const yRange = inner ? 1000 : 4000;
            v.push(
                (Math.random()-0.5)*range,
                (Math.random()-0.5)*yRange,
                inner ? (Math.random()-0.5)*2000 : (Math.random()-0.5)*8000
            );
            const roll = Math.random();
            const b = Math.random()*0.4+0.6;
            if (roll<0.15)       c.push(b, b*0.85, b*0.7);
            else if (roll<0.25)  c.push(b*0.8, b*0.9, b);
            else                 c.push(b, b, b);
            starOffsetsA.push(Math.random()*Math.PI*2);
        }
        geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        geo.setAttribute('color',    new THREE.Float32BufferAttribute(c, 3));
        starFieldA = new THREE.Points(geo, mat);
        sceneA.add(starFieldA);
    })();

    function spawnShootingStar() {
        const SEGS   = 12;
        const trailLen = 80 + Math.random() * 120;
        const speed    = 180 + Math.random() * 140;
        const start  = new THREE.Vector3(
            (Math.random()-0.5)*1200,
            Math.random()*0.5*400 + 80,
            -Math.random()*400-100
        );
        const angle = (Math.random()-0.5)*0.6;
        const dir   = new THREE.Vector3(
            Math.cos(angle)*(Math.random()>0.5?1:-1),
            -(Math.random()*0.3+0.05), 0
        ).normalize();
        // Color tint
        let cr=1,cg=1,cb=1;
        const roll = Math.random();
        if (roll<0.2){cr=1;cg=0.95;cb=0.7;}
        else if(roll<0.35){cr=0.8;cg=0.9;cb=1;}
        // Build trail geometry
        const positions = new Float32Array((SEGS+1)*3);
        for(let i=0;i<=SEGS;i++){
            const t=i/SEGS;
            const p=start.clone().sub(dir.clone().multiplyScalar(t*trailLen*0.3));
            positions[i*3]=p.x; positions[i*3+1]=p.y; positions[i*3+2]=p.z;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions,3));
        const colors = new Float32Array((SEGS+1)*3);
        for(let i=0;i<=SEGS;i++){
            const b=Math.pow(1-i/SEGS,1.8);
            colors[i*3]=cr*b; colors[i*3+1]=cg*b; colors[i*3+2]=cb*b;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors,3));
        const mat = new THREE.LineBasicMaterial({
            vertexColors:true, transparent:true, opacity:0,
            blending:THREE.AdditiveBlending, depthWrite:false
        });
        const line = new THREE.Line(geo,mat);
        line.userData = {
            velocity: dir.clone().multiplyScalar(speed),
            life:0, maxLife:1.0, fadeInEnd:0.12, fadeOutStart:0.78
        };
        shootingStars.push(line); sceneA.add(line);
    }
    function scheduleNextShootingStar(){
        const delay = 3000+Math.random()*5000;
        setTimeout(()=>{ if(appState==='INTRO'||appState==='UNDOCKED') spawnShootingStar(); scheduleNextShootingStar(); },delay);
    }
    scheduleNextShootingStar();

    let monitorGroup;

    // -- Screen texture canvas ----------------------------------------------
    // Renders directly onto the CRT screen mesh via CanvasTexture
    const screenCanvas  = document.createElement('canvas');
    screenCanvas.width  = 512;
    screenCanvas.height = 384;
    const screenCtx     = screenCanvas.getContext('2d');
    let   screenTexture = null;
    window._screenCanvas = screenCanvas;
    window._screenCtx    = screenCtx;
    window._getScreenTexture = () => screenTexture;

    function clearScreenCanvas() {
        screenCtx.fillStyle = '#000';
        screenCtx.fillRect(0, 0, screenCanvas.width, screenCanvas.height);
        if (screenTexture) screenTexture.needsUpdate = true;
    }
    clearScreenCanvas();
    const mouse     = new THREE.Vector2();
    const raycaster = new THREE.Raycaster();
    window.addEventListener('mousemove', e => {
        mouse.x =  (e.clientX / window.innerWidth)  * 2 - 1;
        mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    // -- TUNNEL STARS IN SCENE A -------------------------------------------
    // The star tunnel lives in sceneA, starting just behind the monitor screen
    // (z - -2) and extending deep into negative Z. This means cameraA can fly
    // through it continuously - no scene swap, no cuts.
    let tunnelStarsA = null;
    const TUNNEL_A_LENGTH = 2400;
    const TUNNEL_A_RADIUS = 500;
    const TUNNEL_A_START  = -2; // just behind the monitor screen face

    (function buildTunnelStarsInSceneA() {
        const COUNT = 5000;
        const geo   = new THREE.BufferGeometry();
        const mat   = new THREE.PointsMaterial({
            size: 1.4, transparent: true, opacity: 0,
            sizeAttenuation: true, depthWrite: false, color: 0xffffff,
        });
        mat.map = starSpriteTexture;
        mat.alphaTest = 0.01;

        const positions = [];
        for (let i = 0; i < COUNT; i++) {
            const angle = Math.random() * Math.PI * 2;
            const r     = Math.pow(Math.random(), 0.5) * TUNNEL_A_RADIUS;
            positions.push(
                Math.cos(angle) * r,
                Math.sin(angle) * r,
                TUNNEL_A_START - Math.random() * TUNNEL_A_LENGTH
            );
        }
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        tunnelStarsA = new THREE.Points(geo, mat);
        sceneA.add(tunnelStarsA);
    })();

    function resetTunnelStarsA() {
        if (!tunnelStarsA) return;
        const pos = tunnelStarsA.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const r     = Math.pow(Math.random(), 0.5) * TUNNEL_A_RADIUS;
            pos.setXYZ(i,
                Math.cos(angle) * r,
                Math.sin(angle) * r,
                TUNNEL_A_START - Math.random() * TUNNEL_A_LENGTH
            );
        }
        pos.needsUpdate = true;
        tunnelStarsA.material.opacity = 0;
    }
    // A deep 3D raster the camera crosses inside the physical CRT.
    // ---------------------------------------------------------------------
    const sceneB  = new THREE.Scene();
    sceneB.background = new THREE.Color(0x000002);

    const cameraB = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 3000);
    cameraB.position.set(0, 0, 0);
    cameraB.lookAt(0, 0, -1);

    // Fog lets the far end resolve gradually instead of exposing the complete
    // phosphor structure at once.
    sceneB.fog = new THREE.FogExp2(0x000002, 0.00072);

    // RGB phosphor tunnel. Subpixels are arranged in repeating triplets along
    // the wall of a long cylindrical raster rather than scattered as stars.
    let starFieldB;
    const TUNNEL_LENGTH = 2400;
    const TUNNEL_RADIUS = 126;

    (function buildSceneBStars() {
        const RINGS = 128;
        const CELLS_PER_RING = 20;
        const COUNT = RINGS * CELLS_PER_RING * 3;
        const geo   = new THREE.BufferGeometry();
        const v = [], c = [], sizes = [];

        const channelColors = [
            [1.0, 0.055, 0.09],
            [0.06, 1.0, 0.24],
            [0.08, 0.28, 1.0],
        ];
        for (let ring = 0; ring < RINGS; ring++) {
            const z = -8 - (ring / (RINGS - 1)) * TUNNEL_LENGTH;
            const ringOffset = (ring % 2) * (Math.PI / CELLS_PER_RING);
            const breathing = Math.sin(ring * 0.31) * 8;
            for (let cell = 0; cell < CELLS_PER_RING; cell++) {
                const baseAngle = cell / CELLS_PER_RING * Math.PI * 2 + ringOffset;
                for (let channel = 0; channel < 3; channel++) {
                    const angle = baseAngle + (channel - 1) * 0.014;
                    const radius = TUNNEL_RADIUS + breathing + Math.sin(cell * 1.7 + ring * 0.13) * 3;
                    v.push(Math.cos(angle) * radius, Math.sin(angle) * radius, z);
                    c.push(...channelColors[channel]);
                    sizes.push(4.2 + ((ring + cell) % 4) * 0.24);
                }
            }
        }

        geo.setAttribute('position', new THREE.Float32BufferAttribute(v,     3));
        geo.setAttribute('color',    new THREE.Float32BufferAttribute(c,     3));
        geo.setAttribute('size',     new THREE.Float32BufferAttribute(sizes, 1));

        // A restrained phosphor pulse keeps the grid alive without twinkling
        // like an ordinary star field.
        const twinkleOffsets = new Float32Array(COUNT);
        const twinkleSpeeds  = new Float32Array(COUNT);
        for (let i = 0; i < COUNT; i++) {
            twinkleOffsets[i] = Math.random() * Math.PI * 2;
            twinkleSpeeds[i]  = 0.22 + Math.random() * 0.34;
        }
        geo.userData.twinkleOffsets = twinkleOffsets;
        geo.userData.twinkleSpeeds  = twinkleSpeeds;
        geo.userData.baseColors     = new Float32Array(c); // store original colors
        geo.userData.basePositions  = new Float32Array(v);

        const mat = new THREE.PointsMaterial({
            size: 4.4, sizeAttenuation: true,
            transparent: true, opacity: 0,
            vertexColors: true, depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        mat.map = phosphorSpriteTexture;
        mat.alphaTest = 0.01;

        starFieldB = new THREE.Points(geo, mat);
        sceneB.add(starFieldB);

        // Permanent lighting keeps the tunnel ready for future 3D signal elements.
        sceneB.add(new THREE.AmbientLight(0x334455, 1.2));
        sceneB.add(new THREE.DirectionalLight(0xffffff, 0.6));
    })();

    // Reset the exact raster structure on every entry/shutdown pass.
    function resetStarFieldB() {
        const positions = starFieldB.geometry.attributes.position;
        positions.array.set(starFieldB.geometry.userData.basePositions);
        positions.needsUpdate = true;
        starFieldB.material.opacity = 0;
    }

    // -- SIGNAL TARGET - what the transfer locks onto ----------------------
    // The destination begins as an unstable video carrier and resolves into
    // fragments of KnoxiaOS only when the tunnel achieves synchronization.
    let osScreenMesh, osScreenGlow;
    const OS_SCREEN_Z = -(TUNNEL_LENGTH * 0.92 + 70);
    const signalTargetCanvas = document.createElement('canvas');
    signalTargetCanvas.width = 512;
    signalTargetCanvas.height = 320;
    const signalTargetCtx = signalTargetCanvas.getContext('2d');
    const signalDesktopCanvas = document.createElement('canvas');
    signalDesktopCanvas.width = 512;
    signalDesktopCanvas.height = 320;
    const signalDesktopCtx = signalDesktopCanvas.getContext('2d');
    const signalTargetImage = new Image();
    let signalTargetProgress = 0;
    let signalTargetSource = './wallpaper.jpg';
    signalTargetImage.addEventListener('load', function() {
        drawSignalTarget(performance.now(), signalTargetProgress);
    });
    signalTargetImage.src = signalTargetSource;
    const signalTargetTexture = new THREE.CanvasTexture(signalTargetCanvas);
    signalTargetTexture.colorSpace = THREE.SRGBColorSpace;

    function getTransitionWallpaperSource() {
        try {
            const selected = localStorage.getItem('knoxiaos_wallpaper') || 'bliss';
            const nightUnlocked = localStorage.getItem('knoxia_recovered_night_wallpaper') === '1';
            return selected === 'night' && nightUnlocked ? './wallpaper_night.jpg' : './wallpaper.jpg';
        } catch (error) {
            return './wallpaper.jpg';
        }
    }

    function syncSignalTargetWallpaper() {
        const nextSource = getTransitionWallpaperSource();
        if (nextSource === signalTargetSource) return;
        signalTargetSource = nextSource;
        signalTargetImage.src = nextSource;
    }

    function drawSignalTarget(now, progress) {
        signalTargetProgress = progress;
        const ctx = signalTargetCtx;
        const desktopCtx = signalDesktopCtx;
        const w = signalTargetCanvas.width;
        const h = signalTargetCanvas.height;
        const reduceMotion = reducedMotionEnabled();
        ctx.fillStyle = '#00030b';
        ctx.fillRect(0, 0, w, h);

        if (signalTargetImage.complete && signalTargetImage.naturalWidth) {
            desktopCtx.clearRect(0, 0, w, h);
            desktopCtx.drawImage(signalTargetImage, 0, 0, w, h);
            desktopCtx.fillStyle = 'rgba(7,25,62,.08)';
            desktopCtx.fillRect(0, 0, w, h);

            // Reconstruct the real desktop chrome inside the incoming carrier.
            const chromeAlpha = THREE.MathUtils.clamp((progress - 0.48) / 0.38, 0, 1);
            desktopCtx.save();
            desktopCtx.globalAlpha = chromeAlpha;
            const taskbarY = h - 29;
            const taskbarGradient = desktopCtx.createLinearGradient(0, taskbarY, 0, h);
            taskbarGradient.addColorStop(0, '#3a83e8');
            taskbarGradient.addColorStop(0.18, '#1761cb');
            taskbarGradient.addColorStop(1, '#0b3f9b');
            desktopCtx.fillStyle = taskbarGradient;
            desktopCtx.fillRect(0, taskbarY, w, 29);
            const startGradient = desktopCtx.createLinearGradient(0, taskbarY, 0, h);
            startGradient.addColorStop(0, '#67c35d');
            startGradient.addColorStop(1, '#27842b');
            desktopCtx.fillStyle = startGradient;
            desktopCtx.fillRect(0, taskbarY, 82, 29);
            desktopCtx.fillStyle = '#fff';
            desktopCtx.font = 'italic bold 14px Tahoma';
            desktopCtx.fillText('start', 29, taskbarY + 20);
            desktopCtx.fillStyle = 'rgba(120,205,255,.32)';
            desktopCtx.fillRect(w - 75, taskbarY, 75, 29);
            desktopCtx.font = '10px Tahoma';
            desktopCtx.fillStyle = '#fff';
            const previewTime = new Date().toLocaleTimeString([], { hour:'numeric', minute:'2-digit' });
            desktopCtx.fillText(previewTime, w - 62, taskbarY + 18);

            const iconReveal = THREE.MathUtils.clamp((progress - 0.58) / 0.24, 0, 1);
            desktopCtx.globalAlpha = chromeAlpha * iconReveal;
            const desktopIcons = [
                ['▤', 'My Computer'], ['▣', 'My Documents'], ['♫', 'My Music'],
                ['▶', 'Knoxia Media Player'], ['e', 'Internet Explorer'], ['♻', 'Recycle Bin'],
            ];
            desktopIcons.forEach(function(icon, index) {
                const column = Math.floor(index / 3);
                const row = index % 3;
                const x = 18 + column * 94;
                const y = 18 + row * 86;
                desktopCtx.fillStyle = index === 4 ? '#1b65c8' : index === 3 ? '#f17b22' : '#f5c645';
                desktopCtx.fillRect(x + 7, y, 25, 25);
                desktopCtx.fillStyle = '#fff';
                desktopCtx.font = 'bold 15px Tahoma';
                desktopCtx.fillText(icon[0], x + 13, y + 19);
                desktopCtx.font = '9px Tahoma';
                desktopCtx.shadowColor = '#000';
                desktopCtx.shadowBlur = 3;
                desktopCtx.fillText(icon[1], x, y + 39);
                desktopCtx.shadowBlur = 0;
            });
            desktopCtx.restore();

            // The carrier opens from a single horizontal raster band. Early
            // frames remain broken into displaced slices; the image settles as
            // synchronization approaches 100 percent.
            const reconstruction = THREE.MathUtils.clamp((progress - 0.1) / 0.78, 0, 1);
            const bandHeight = reduceMotion ? h : Math.max(2, h * reconstruction);
            const bandTop = (h - bandHeight) * 0.5;
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, bandTop, w, bandHeight);
            ctx.clip();
            ctx.globalAlpha = THREE.MathUtils.clamp((progress - 0.08) / 0.48, 0, 0.94);
            const slices = reduceMotion ? 1 : 24;
            for (let i = 0; i < slices; i++) {
                const sy = Math.floor(i * h / slices);
                const sh = Math.ceil(h / slices) + 1;
                const instability = reduceMotion ? 0 : Math.pow(1 - progress, 1.7) * 34;
                const offset = Math.sin(now * 0.007 + i * 2.17) * instability;
                ctx.drawImage(signalDesktopCanvas, 0, sy, w, sh, offset, sy, w, sh);
            }
            ctx.restore();
        }

        ctx.fillStyle = `rgba(15,65,160,${0.42 - progress * 0.3})`;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(140,205,255,.12)';
        for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);

        const interference = reduceMotion ? 1 : Math.max(1, Math.round((1 - progress) * 10));
        for (let i = 0; i < interference; i++) {
            const y = Math.random() * h;
            ctx.fillStyle = i % 3 ? 'rgba(125,190,255,.12)' : 'rgba(255,255,255,.16)';
            ctx.fillRect(0, y, w, 1 + Math.random() * 5);
        }

        ctx.fillStyle = 'rgba(215,240,255,.94)';
        ctx.font = 'bold 18px Courier New';
        const targetLabel = progress < 0.34
            ? 'INCOMING VIDEO CARRIER'
            : progress < 0.58
                ? 'DESKTOP BUFFER // FOUND'
                : progress < 0.8
                    ? 'MOUNTING RAMSEY_PROFILE'
                    : 'KNOXIAOS // VIDEO LOCK';
        ctx.fillText(targetLabel, 22, 34);
        ctx.font = '13px Courier New';
        ctx.fillText('RASTER ' + Math.round(progress * 100).toString().padStart(3, '0') + '%', 22, h - 46);
        signalTargetTexture.needsUpdate = true;
    }

    (function buildOSPreviewScreen() {
        const screenW = 130, screenH = screenW * 0.625; // 16:10, matches the desktop
        const screenMat = new THREE.MeshBasicMaterial({
            map: signalTargetTexture, transparent: true, opacity: 0, toneMapped: false,
        });
        osScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(screenW, screenH), screenMat);
        osScreenMesh.position.set(0, 0, OS_SCREEN_Z);
        sceneB.add(osScreenMesh);

        // Soft additive glow halo bleeding out from behind the screen
        const gc = document.createElement('canvas');
        gc.width = gc.height = 256;
        const gctx = gc.getContext('2d');
        const grad = gctx.createRadialGradient(128, 128, 0, 128, 128, 128);
        grad.addColorStop(0,   'rgba(150,195,255,0.95)');
        grad.addColorStop(0.5, 'rgba(90,150,255,0.35)');
        grad.addColorStop(1,   'rgba(40,80,200,0)');
        gctx.fillStyle = grad;
        gctx.fillRect(0, 0, 256, 256);

        const glowMat = new THREE.MeshBasicMaterial({
            map: new THREE.CanvasTexture(gc), transparent: true, opacity: 0,
            blending: THREE.AdditiveBlending, depthWrite: false,
        });
        osScreenGlow = new THREE.Mesh(new THREE.PlaneGeometry(screenW * 2.4, screenH * 2.4), glowMat);
        osScreenGlow.position.set(0, 0, OS_SCREEN_Z - 4);
        sceneB.add(osScreenGlow);
    })();

    // Re-arms the preview screen so each phosphor transfer starts cleanly.
    function resetOSPreviewScreen() {
        osScreenMesh.material.opacity = 0;
        osScreenGlow.material.opacity = 0;
        osScreenMesh.rotation.set(0, 0, 0);
        drawSignalTarget(0, 0);
    }

    // -- KNOXIA CHANNEL MENU -----------------------------------------------
    // A complete console-style boot environment. It shares only the physical
    // act of crossing the CRT glass with the phosphor transition.
    const channelMenuLayer=document.createElement('div');
    channelMenuLayer.id='knoxia-channel-menu';
    channelMenuLayer.innerHTML=`
        <div class="knoxia-channel-aura"></div>
        <header class="knoxia-channel-header"><div class="knoxia-channel-brand"><span>Knoxia</span><small>CHANNEL SYSTEM</small></div></header>
        <div class="knoxia-channel-grid">
            <div class="knoxia-channel-tile" data-channel-target><div class="knoxia-channel-art knoxia-channel-knoxia"></div><div class="knoxia-channel-label">KnoxiaOS</div></div>
            <div class="knoxia-channel-tile"><div class="knoxia-channel-art"><div class="knoxia-channel-icon music"></div></div><div class="knoxia-channel-label">3:17 AM</div></div>
            <div class="knoxia-channel-tile"><div class="knoxia-channel-art"><div class="knoxia-channel-icon photo"></div></div><div class="knoxia-channel-label">Summer '04</div></div>
            <div class="knoxia-channel-tile"><div class="knoxia-channel-art"><div class="knoxia-channel-icon radio"></div></div><div class="knoxia-channel-label">Dead Air</div></div>
            <div class="knoxia-channel-tile"><div class="knoxia-channel-art"><div class="knoxia-channel-icon chat"></div></div><div class="knoxia-channel-label">Buddy Signal</div></div>
            <div class="knoxia-channel-tile"><div class="knoxia-channel-art"><div class="knoxia-channel-icon web"></div></div><div class="knoxia-channel-label">The Old Internet</div></div>
            <div class="knoxia-channel-tile"><div class="knoxia-channel-art"><div class="knoxia-channel-icon archive"></div></div><div class="knoxia-channel-label">The Shoebox</div></div>
            <div class="knoxia-channel-tile"><div class="knoxia-channel-art"><div class="knoxia-channel-icon settings"></div></div><div class="knoxia-channel-label">Memory Lab</div></div>
            <div class="knoxia-channel-tile knoxia-channel-empty"><div class="knoxia-channel-label">Channel Zero</div></div>
            <div class="knoxia-channel-tile knoxia-channel-empty"><div class="knoxia-channel-label">Insert Disc...</div></div>
            <div class="knoxia-channel-tile knoxia-channel-empty"><div class="knoxia-channel-label">Sleep Mode</div></div>
            <div class="knoxia-channel-tile knoxia-channel-empty"><div class="knoxia-channel-label">???</div></div>
        </div>
        <footer class="knoxia-channel-footer">
            <div class="knoxia-channel-round-button knoxia-channel-power" data-channel-power></div>
            <div class="knoxia-channel-page"><b>‹</b><i class="active"></i><i></i><i></i><b>›</b></div>
            <div class="knoxia-channel-clock"><span class="knoxia-channel-time" data-channel-time>12:00</span><span class="knoxia-channel-date" data-channel-date>Sun 1/1</span></div>
            <div class="knoxia-channel-round-button knoxia-channel-mail">✉</div>
        </footer>
        <div class="knoxia-channel-launch" data-channel-launch>
            <div class="knoxia-channel-launch-screen" data-channel-launch-screen></div>
            <div class="knoxia-channel-back">◀ CHANNEL MENU</div>
            <div class="knoxia-channel-start" data-channel-start>Start</div>
        </div>
        <div class="knoxia-channel-wipe" data-channel-wipe></div>
        <div class="knoxia-channel-cursor" data-channel-cursor aria-hidden="true">
            <svg viewBox="0 0 52 66"><path d="M8 4 43 37l-17 2 10 18-10 5-10-19L5 55Z" fill="#fff" stroke="#56a9cf" stroke-width="3" stroke-linejoin="round"/><path d="m12 12 23 22-13 1-7 12Z" fill="#eefaff"/></svg>
        </div>
        <div class="knoxia-channel-power-glow" data-channel-power-glow></div>`;
    document.body.appendChild(channelMenuLayer);
    const channelTarget=channelMenuLayer.querySelector('[data-channel-target]');
    const channelLaunch=channelMenuLayer.querySelector('[data-channel-launch]');
    const channelLaunchScreen=channelMenuLayer.querySelector('[data-channel-launch-screen]');
    const channelStart=channelMenuLayer.querySelector('[data-channel-start]');
    const channelCursor=channelMenuLayer.querySelector('[data-channel-cursor]');
    const channelWipe=channelMenuLayer.querySelector('[data-channel-wipe]');
    const channelPower=channelMenuLayer.querySelector('[data-channel-power]');
    const channelPowerGlow=channelMenuLayer.querySelector('[data-channel-power-glow]');
    const channelTime=channelMenuLayer.querySelector('[data-channel-time]');
    const channelDate=channelMenuLayer.querySelector('[data-channel-date]');
    const channelLogoImage=new Image();
    channelLogoImage.decoding='async';
    channelLogoImage.src='./knoxiaos-channel-logo.jpg';
    let channelMenuTimeline=null;

    function syncChannelMenuWallpaper(){
        const source=getTransitionWallpaperSource();
        channelTarget.querySelector('.knoxia-channel-knoxia').style.backgroundImage='url("./knoxiaos-channel-logo.jpg")';
        channelLaunchScreen.style.backgroundImage=`url("${source}")`;
        channelWipe.style.backgroundImage=`url("${source}")`;
    }

    function updateChannelMenuClock(){
        const date=new Date();
        channelTime.textContent=date.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
        channelDate.textContent=date.toLocaleDateString([], {weekday:'short',month:'numeric',day:'numeric'});
    }

    function playChannelTone(frequencies=[660,880],duration=.22,volume=.035){
        const ctx=listener.context;if(ctx.state==='suspended')ctx.resume();const now=ctx.currentTime;
        frequencies.forEach((frequency,index)=>{
            const oscillator=ctx.createOscillator(),gain=ctx.createGain();
            oscillator.type=index?'sine':'triangle';oscillator.frequency.value=frequency;
            gain.gain.setValueAtTime(.0001,now+index*.035);gain.gain.exponentialRampToValueAtTime(volume/(index+1),now+.025+index*.035);gain.gain.exponentialRampToValueAtTime(.0001,now+duration+index*.045);
            oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(now+index*.035);oscillator.stop(now+duration+.08+index*.045);
        });
    }

    function resetChannelMenu(){
        if(channelMenuTimeline){channelMenuTimeline.kill();channelMenuTimeline=null;}
        syncChannelMenuWallpaper();updateChannelMenuClock();
        channelMenuLayer.style.display='none';channelMenuLayer.style.opacity='0';channelMenuLayer.style.zIndex='360';
        channelMenuLayer.style.filter='';
        channelTarget.classList.remove('is-hovered','is-pressed');channelStart.classList.remove('is-hovered');
        gsap.set(channelMenuLayer.querySelectorAll('.knoxia-channel-grid,.knoxia-channel-footer,.knoxia-channel-header'),{opacity:1,filter:'none'});
        gsap.set(channelTarget.querySelector('.knoxia-channel-art'),{opacity:1});
        gsap.set(channelLaunch,{autoAlpha:0,scale:1,clipPath:'inset(0 round 0px)'});
        gsap.set(channelCursor,{opacity:0,left:'78%',top:'80%',scale:1});
        gsap.set(channelWipe,{opacity:0,clipPath:'circle(0% at 76% 82%)'});
        gsap.set(channelPowerGlow,{opacity:0,scale:1});
    }

    function drawChannelMonitorPreview(alpha=1,progress=1){
        const w=screenCanvas.width,h=screenCanvas.height,ctx=screenCtx;
        ctx.globalAlpha=1;ctx.fillStyle='#02070d';ctx.fillRect(0,0,w,h);
        ctx.save();ctx.globalAlpha=alpha;
        const eased=1-Math.pow(1-progress,3),scale=.94+eased*.06;
        ctx.translate(w/2,h/2);ctx.scale(scale,scale);ctx.translate(-w/2,-h/2);
        if(channelLogoImage.complete&&channelLogoImage.naturalWidth){
            const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#fff');bg.addColorStop(1,'#e6f2f8');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
            const cardWidth=w*.72,cardHeight=h*.72;
            ctx.globalCompositeOperation='multiply';
            ctx.drawImage(channelLogoImage,(w-cardWidth)/2,(h-cardHeight)/2,cardWidth,cardHeight);
            ctx.globalCompositeOperation='source-over';
        }
        else{
            const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#fff');bg.addColorStop(1,'#dfedf5');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
            ctx.fillStyle='#57aee0';ctx.font='bold 58px Arial';ctx.textAlign='center';ctx.fillText('KnoxiaOS',w/2,h/2+20);
        }
        const shineX=(-.35+progress*1.7)*w;
        const shine=ctx.createLinearGradient(shineX-65,0,shineX+65,0);shine.addColorStop(0,'rgba(255,255,255,0)');shine.addColorStop(.5,'rgba(255,255,255,.34)');shine.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=shine;ctx.fillRect(0,0,w,h);
        ctx.fillStyle=`rgba(80,178,226,${Math.max(0,progress-.74)*.42})`;ctx.fillRect(w*.42,h*.862,w*.16,2);
        ctx.restore();if(screenTexture)screenTexture.needsUpdate=true;
    }

    function startChannelMonitorPreview(onComplete){
        const animate=()=>{
            const state={alpha:0,progress:0};
            drawChannelMonitorPreview(0,0);
            gsap.to(state,{alpha:1,progress:1,duration:1.05,ease:'power2.out',onUpdate:function(){drawChannelMonitorPreview(state.alpha,state.progress);},onComplete});
        };
        if(channelLogoImage.complete)animate();
        else{
            const finish=()=>{channelLogoImage.removeEventListener('load',finish);channelLogoImage.removeEventListener('error',finish);animate();};
            channelLogoImage.addEventListener('load',finish);channelLogoImage.addEventListener('error',finish);
        }
    }

    function startChannelMenuEntry(onComplete){
        resetChannelMenu();
        channelMenuLayer.style.display='block';
        channelMenuLayer.style.zIndex='360';
        canvas.style.display='none';
        const reduceMotion=reducedMotionEnabled(),speed=reduceMotion?.58:1;
        const targetRect=channelTarget.getBoundingClientRect();
        const targetLeft=targetRect.left+targetRect.width*.56;
        const targetTop=targetRect.top+targetRect.height*.48;
        const targetClip=`inset(${targetRect.top}px ${window.innerWidth-targetRect.right}px ${window.innerHeight-targetRect.bottom}px ${targetRect.left}px round 17px)`;
        const tiles=channelMenuLayer.querySelectorAll('.knoxia-channel-tile');
        const chrome=channelMenuLayer.querySelectorAll('.knoxia-channel-header,.knoxia-channel-footer');
        gsap.set(tiles,{opacity:0,y:22,scale:.96});
        gsap.set(chrome,{opacity:0});

        channelMenuTimeline=gsap.timeline();
        channelMenuTimeline
            .to(channelMenuLayer,{opacity:1,duration:.32*speed,ease:'power2.out'})
            .to(chrome,{opacity:1,duration:.38*speed,ease:'power2.out'},'-=.12')
            .to(tiles,{opacity:1,y:0,scale:1,duration:.5*speed,stagger:{each:.045*speed,from:'start'},ease:'back.out(1.45)'},'-=.24')
            .to(channelCursor,{opacity:1,duration:.28*speed,ease:'power1.out'},'-=.06')
            .to(channelCursor,{left:targetLeft,top:targetTop,duration:1.08*speed,ease:'power2.inOut'})
            .call(()=>{channelTarget.classList.add('is-hovered');playChannelTone([740,988],.2,.028);})
            .to(channelCursor,{scale:.84,duration:.1*speed,ease:'power2.in'})
            .call(()=>channelTarget.classList.add('is-pressed'))
            .to(channelCursor,{scale:1,duration:.13*speed,ease:'back.out(2)'})
            .call(()=>{channelTarget.classList.remove('is-pressed');playChannelTone([523,784,1046],.34,.036);})
            .to(channelMenuLayer.querySelectorAll('.knoxia-channel-grid,.knoxia-channel-footer,.knoxia-channel-header'),{opacity:.13,filter:'blur(3px)',duration:.32*speed,ease:'power2.out'})
            .set(channelLaunch,{visibility:'visible',opacity:1,clipPath:targetClip})
            .to(channelLaunch,{clipPath:'inset(0px 0px 0px 0px round 0px)',duration:.7*speed,ease:'power3.inOut'},'-=.16')
            .to(channelCursor,{
                left:()=>{const rect=channelStart.getBoundingClientRect();return rect.left+rect.width*.54;},
                top:()=>{const rect=channelStart.getBoundingClientRect();return rect.top+rect.height*.52;},
                duration:.72*speed,ease:'power2.inOut'
            })
            .call(()=>{channelStart.classList.add('is-hovered');playChannelTone([880,1174],.18,.026);})
            .to(channelCursor,{scale:.82,duration:.1*speed,ease:'power2.in'})
            .to(channelCursor,{scale:1,duration:.12*speed,ease:'back.out(2)'})
            .call(()=>{
                playChannelTone([392,523,659,1046],.5,.042);
                const rect=channelStart.getBoundingClientRect();
                const originX=rect.left+rect.width*.54,originY=rect.top+rect.height*.52;
                channelWipe.style.opacity='1';
                channelWipe.style.clipPath=`circle(0% at ${originX}px ${originY}px)`;
            })
            .to(channelWipe,{clipPath:()=>{const rect=channelStart.getBoundingClientRect();return `circle(165% at ${rect.left+rect.width*.54}px ${rect.top+rect.height*.52}px)`;},duration:.7*speed,ease:'power3.inOut'})
            .call(()=>{
                prepareOSForArrival();
                if(bootSound.buffer&&!bootSound.isPlaying)bootSound.play();
            },null,'-=.28')
            .to(channelMenuLayer,{opacity:0,duration:.55*speed,ease:'power2.out'})
            .call(()=>{
                channelMenuLayer.style.display='none';
                channelMenuTimeline=null;
                onComplete();
            });
    }

    // -- KNOXIA TERMINAL ---------------------------------------------------
    // A separate boot environment: firmware POST, kernel hand-off, then the
    // graphical shell. It deliberately does not reuse the star-flight scene.
    const terminalLayer=document.createElement('div');
    terminalLayer.id='knoxia-terminal-boot';
    terminalLayer.innerHTML=`
        <div class="knoxia-terminal-noise"></div>
        <div class="knoxia-terminal-frame" data-terminal-frame>
            <header class="knoxia-terminal-header">
                <span class="knoxia-terminal-led"></span>
                <span data-terminal-title>KNOXIA RECOVERY CONSOLE // TTY0</span>
                <span data-terminal-clock>00:00:00</span>
            </header>
            <div class="knoxia-terminal-body">
                <main class="knoxia-terminal-output" data-terminal-output></main>
                <aside class="knoxia-terminal-side">
                    <div class="knoxia-terminal-mark"><img src="./knoxiaos-terminal-emblem-v3.png" alt=""></div>
                    <div class="knoxia-terminal-side-title">BOOT MATRIX</div>
                    <div class="knoxia-terminal-status" data-terminal-status>
                        <div><i></i><span>MEMORY</span><b>WAIT</b></div>
                        <div><i></i><span>ARCHIVE</span><b>WAIT</b></div>
                        <div><i></i><span>AUDIO</span><b>WAIT</b></div>
                        <div><i></i><span>DISPLAY</span><b>WAIT</b></div>
                        <div><i></i><span>PROFILE</span><b>WAIT</b></div>
                    </div>
                    <div class="knoxia-terminal-meter"><span data-terminal-meter></span></div>
                    <div class="knoxia-terminal-coordinates">NODE 03:17<br>SECTOR 2004<br>LOCAL ONLY</div>
                </aside>
            </div>
            <footer class="knoxia-terminal-footer"><span data-terminal-phase>POWER-ON SELF TEST</span><span class="knoxia-terminal-caret">█</span></footer>
        </div>
        <div class="knoxia-terminal-seal" data-terminal-seal><img src="./knoxiaos-terminal-logo-v3.png" alt="KnoxiaOS"></div>
        <div class="knoxia-terminal-flash" data-terminal-flash></div>`;
    document.body.appendChild(terminalLayer);
    const terminalFrame=terminalLayer.querySelector('[data-terminal-frame]');
    const terminalOutput=terminalLayer.querySelector('[data-terminal-output]');
    const terminalTitle=terminalLayer.querySelector('[data-terminal-title]');
    const terminalClock=terminalLayer.querySelector('[data-terminal-clock]');
    const terminalPhase=terminalLayer.querySelector('[data-terminal-phase]');
    const terminalMeter=terminalLayer.querySelector('[data-terminal-meter]');
    const terminalStatuses=[...terminalLayer.querySelectorAll('[data-terminal-status] > div')];
    const terminalSeal=terminalLayer.querySelector('[data-terminal-seal]');
    const terminalFlash=terminalLayer.querySelector('[data-terminal-flash]');
    let terminalTimeline=null,terminalTickTimer=null;

    const terminalBootLines=[
        'KX/ROM BIOS 2.04.0317  Copyright (C) 1985-2004',
        'CPU0: KX-86 compatible processor @ 733 MHz',
        'Testing base memory ................. 640K OK',
        'Testing extended memory .......... 261504K OK',
        'IDE0: MAXTOR 6E040L0  [40.0 GB]',
        'ATAPI: KNOXIA SYSTEM DISC  [rev 03]',
        'Booting from /dev/hda1 ...',
        '',
        'Linux version 2.4.20-knx (root@bedroom) #17',
        'BIOS-provided physical RAM map accepted',
        'Calibrating delay loop ... 1458.17 BogoMIPS',
        'NET4: Linux TCP/IP 1.0 for NET4.0',
        'EXT3-fs: mounted filesystem with ordered data mode',
        'rtc: setting system clock to 2004-09-17 03:17:04',
        'audio0: AC\'97 codec initialized at 48000 Hz',
        'mount: /home/ramsey ..................... [OK]',
        'mount: /archive/demos ................... [OK]',
        'index: 47 memories / 12 damaged sectors',
        'signal: orphaned carrier found at 1420.405 MHz',
        'eth0: link down ........................ [EXPECTED]',
        'profile: RAMSEY_KNOX .................... [VERIFIED]',
        'display: probing CRT0 / phosphor response nominal',
        'init: entering runlevel 5',
        'knoxia-login: session restored from 2004',
        '',
        'root@knoxia:~# exec /usr/bin/start-knoxia --profile ramsey'
    ];

    function playTerminalTick(accent=false){
        const ctx=listener.context;if(ctx.state==='suspended')ctx.resume();
        const oscillator=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
        oscillator.type=accent?'square':'triangle';oscillator.frequency.value=accent?1040:150+Math.random()*75;
        gain.gain.setValueAtTime(accent?.018:.006,now);gain.gain.exponentialRampToValueAtTime(.0001,now+(accent?.065:.025));
        oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(now);oscillator.stop(now+(accent?.07:.03));
    }

    function startTerminalTicks(){
        stopTerminalTicks();
        terminalTickTimer=setInterval(()=>playTerminalTick(false),54);
    }

    function stopTerminalTicks(){
        if(terminalTickTimer!==null){clearInterval(terminalTickTimer);terminalTickTimer=null;}
    }

    function appendTerminalLine(text,kind=''){
        const line=document.createElement('div');line.className=`knoxia-terminal-line ${kind}`;
        const stamp=(performance.now()%1000).toFixed(3).padStart(7,'0');
        line.innerHTML=text?`<em>[${stamp}]</em><span></span>`:'&nbsp;';
        if(text)line.querySelector('span').textContent=text;
        terminalOutput.appendChild(line);terminalOutput.scrollTop=terminalOutput.scrollHeight;
        gsap.fromTo(line,{opacity:0,x:-4},{opacity:1,x:0,duration:.09,ease:'none'});
    }

    function setTerminalStatus(index,label,state='ok'){
        const row=terminalStatuses[index];if(!row)return;
        row.className=state;row.querySelector('b').textContent=label;
    }

    function resetTerminalEnvironment(){
        if(terminalTimeline){terminalTimeline.kill();terminalTimeline=null;}
        stopTerminalTicks();terminalOutput.innerHTML='';
        terminalLayer.style.display='none';terminalLayer.style.opacity='0';terminalLayer.style.zIndex='355';
        terminalLayer.style.filter='';terminalTitle.textContent='KNOXIA RECOVERY CONSOLE // TTY0';
        terminalPhase.textContent='POWER-ON SELF TEST';terminalClock.textContent=new Date().toLocaleTimeString('en-GB');
        terminalStatuses.forEach(row=>{row.className='';row.querySelector('b').textContent='WAIT';});
        gsap.set(terminalFrame,{opacity:1,clipPath:'inset(0% 0 0% 0)',filter:'none'});
        gsap.set(terminalMeter,{width:'0%'});gsap.set(terminalSeal,{autoAlpha:0,scale:.94});gsap.set(terminalFlash,{opacity:0});
    }

    function drawTerminalMonitorPreview(progress=1){
        const w=screenCanvas.width,h=screenCanvas.height,ctx=screenCtx;
        ctx.globalAlpha=1;ctx.fillStyle='#010604';ctx.fillRect(0,0,w,h);
        // The CRT model overscans this texture. Keep text in the visible area
        // while allowing the green raster itself to fill the whole glass.
        const safeX=w*.225,safeY=h*.18,safeW=w*.55,safeH=h*.64;
        const lines=['KX/ROM BIOS 2.04.0317','CPU0 733 MHz ........ OK','MEMORY 262144K ...... OK','IDE0 /dev/hda1 ..... OK','BOOT: KNOXIA_RECOVERY'];
        ctx.textAlign='left';ctx.font='bold 11px Courier New';ctx.fillStyle='#9cf8c8';
        const visible=Math.ceil(progress*lines.length);
        lines.slice(0,visible).forEach((line,index)=>ctx.fillText(line,safeX+13,safeY+28+index*22));
        ctx.fillStyle='rgba(92,240,171,.14)';for(let y=0;y<h;y+=4)ctx.fillRect(0,y,w,1);
        ctx.strokeStyle=`rgba(120,255,194,${.12+progress*.2})`;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(safeX+13,safeY+safeH-34);ctx.lineTo(safeX+safeW-13,safeY+safeH-34);ctx.stroke();
        ctx.fillStyle='#67dca7';ctx.font='bold 9px Courier New';ctx.fillText('KNOXIA TERMINAL // POST',safeX+13,safeY+safeH-15);
        if(progress>.8){ctx.fillStyle='#baffda';ctx.fillRect(safeX+safeW-24,safeY+safeH-25,7,11);}
        if(screenTexture)screenTexture.needsUpdate=true;
    }

    function startTerminalMonitorPreview(onComplete){
        const state={progress:0};drawTerminalMonitorPreview(0);
        startTerminalTicks();
        gsap.to(state,{progress:1,duration:.92,ease:'steps(5)',onUpdate:()=>drawTerminalMonitorPreview(state.progress),onComplete:()=>{stopTerminalTicks();onComplete();}});
    }

    function startTerminalBoot(onComplete){
        resetTerminalEnvironment();canvas.style.display='none';terminalLayer.style.display='block';
        const speed=reducedMotionEnabled()?.62:1;
        gsap.set(terminalFrame,{clipPath:'inset(49.8% 0 49.8% 0)'});
        terminalTimeline=gsap.timeline();
        terminalTimeline
            .to(terminalLayer,{opacity:1,duration:.15*speed,ease:'none'})
            .to(terminalFrame,{clipPath:'inset(0% 0 0% 0)',duration:.3*speed,ease:'power3.out'})
            .call(()=>{startTerminalTicks();playTerminalTick(true);});
        let at=.4*speed;
        terminalBootLines.forEach((line,index)=>{
            terminalTimeline.call(()=>appendTerminalLine(line,index===18?'warning':''),null,at);
            if(index===3)terminalTimeline.call(()=>setTerminalStatus(0,'PASS'),null,at+.01);
            if(index===16)terminalTimeline.call(()=>setTerminalStatus(1,'MOUNT'),null,at+.01);
            if(index===14)terminalTimeline.call(()=>setTerminalStatus(2,'LIVE'),null,at+.01);
            if(index===21)terminalTimeline.call(()=>setTerminalStatus(3,'SYNC'),null,at+.01);
            if(index===20)terminalTimeline.call(()=>setTerminalStatus(4,'VALID'),null,at+.01);
            at+=(index<7?.105:index<22?.072:.13)*speed;
        });
        terminalTimeline
            .to(terminalMeter,{width:'100%',duration:at*.72,ease:'none'},.34*speed)
            .call(()=>{stopTerminalTicks();terminalPhase.textContent='GRAPHICAL SESSION HAND-OFF';playTerminalTick(true);},null,at+.12*speed)
            .to(terminalOutput,{opacity:.32,duration:.18*speed},at+.18*speed)
            .to(terminalSeal,{autoAlpha:1,scale:1,duration:.42*speed,ease:'back.out(1.4)'},at+.2*speed)
            .call(()=>{prepareOSForArrival();if(bootSound.buffer&&!bootSound.isPlaying)bootSound.play();},null,at+.52*speed)
            .to(terminalFlash,{opacity:1,duration:.08*speed,ease:'none'},at+.66*speed)
            .to(terminalFlash,{opacity:0,duration:.16*speed,ease:'none'},at+.74*speed)
            .to(terminalLayer,{opacity:0,duration:.34*speed,ease:'power2.out'},at+.78*speed)
            .call(()=>{terminalLayer.style.display='none';terminalTimeline=null;onComplete();},null,at+1.13*speed);
    }

    // -- CRASH / RECOVERY --------------------------------------------------
    // The first desktop lock is a false success. Video memory tears, the OS
    // stop screen takes over, and a cold recovery boot restores the session.
    const crashLayer=document.createElement('div');
    crashLayer.id='knoxia-crash-recovery';
    crashLayer.innerHTML=`
        <div class="knoxia-crash-tear" data-crash-tear><i></i><i></i><i></i><i></i><i></i></div>
        <section class="knoxia-crash-bsod" data-crash-bsod>
            <div class="knoxia-crash-bsod-title">KnoxiaOS</div>
            <p>A problem has been detected and the signal was interrupted to prevent damage to the recovered archive.</p>
            <h2 data-crash-code>KNOXIA_BOOT_DEVICE_DESYNCHRONIZED</h2>
            <p>If this is the first time you have seen this screen, remain calm. The system will attempt to restore the last known signal.</p>
            <p class="knoxia-crash-technical">Technical information:<br><br>*** STOP: 0x0000007B (0xF7A03528, 0xC0000034, 0x00000000, 0x00000000)<br>*** KNOXIA.SYS — carrier address 2004:03:17</p>
            <div class="knoxia-crash-dump"><span data-crash-dump-label>Beginning physical memory dump</span><b data-crash-dump>0</b></div>
        </section>
        <section class="knoxia-crash-reboot" data-crash-reboot>
            <img src="./knoxiaos-terminal-logo-v3.png" alt="KnoxiaOS">
            <div class="knoxia-crash-reboot-copy"><span data-crash-reboot-state>RECOVERY BIOS 2.04</span><b data-crash-reboot-detail>Locating last known good carrier...</b></div>
            <div class="knoxia-crash-reboot-meter"><i data-crash-reboot-meter></i></div>
            <div class="knoxia-crash-reboot-log" data-crash-reboot-log></div>
        </section>
        <div class="knoxia-crash-power-line" data-crash-power-line></div>
        <div class="knoxia-crash-flash" data-crash-flash></div>`;
    document.body.appendChild(crashLayer);
    const crashTear=crashLayer.querySelector('[data-crash-tear]');
    const crashBsod=crashLayer.querySelector('[data-crash-bsod]');
    const crashCode=crashLayer.querySelector('[data-crash-code]');
    const crashDump=crashLayer.querySelector('[data-crash-dump]');
    const crashDumpLabel=crashLayer.querySelector('[data-crash-dump-label]');
    const crashReboot=crashLayer.querySelector('[data-crash-reboot]');
    const crashRebootState=crashLayer.querySelector('[data-crash-reboot-state]');
    const crashRebootDetail=crashLayer.querySelector('[data-crash-reboot-detail]');
    const crashRebootMeter=crashLayer.querySelector('[data-crash-reboot-meter]');
    const crashRebootLog=crashLayer.querySelector('[data-crash-reboot-log]');
    const crashPowerLine=crashLayer.querySelector('[data-crash-power-line]');
    const crashFlash=crashLayer.querySelector('[data-crash-flash]');
    let crashTimeline=null;

    function playCrashTone(kind='error'){
        const ctx=listener.context;if(ctx.state==='suspended')ctx.resume();const now=ctx.currentTime;
        const frequencies=kind==='error'?[118,92]:kind==='reboot'?[440,660,880]:[210,165];
        frequencies.forEach((frequency,index)=>{
            const oscillator=ctx.createOscillator(),gain=ctx.createGain();oscillator.type=kind==='error'?'sawtooth':'square';oscillator.frequency.value=frequency;
            gain.gain.setValueAtTime(.0001,now+index*.07);gain.gain.exponentialRampToValueAtTime(kind==='error'?.028:.012,now+.015+index*.07);gain.gain.exponentialRampToValueAtTime(.0001,now+.16+index*.08);
            oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(now+index*.07);oscillator.stop(now+.25+index*.08);
        });
    }

    function resetCrashEnvironment(){
        if(crashTimeline){crashTimeline.kill();crashTimeline=null;}
        crashLayer.style.display='none';crashLayer.style.opacity='0';crashLayer.style.background='#000';
        crashCode.textContent='KNOXIA_BOOT_DEVICE_DESYNCHRONIZED';crashDumpLabel.textContent='Beginning physical memory dump';crashDump.textContent='0';
        crashRebootState.textContent='RECOVERY BIOS 2.04';crashRebootDetail.textContent='Locating last known good carrier...';crashRebootLog.innerHTML='';
        gsap.set(crashTear,{autoAlpha:0});gsap.set(crashBsod,{autoAlpha:0});gsap.set(crashReboot,{autoAlpha:0});
        gsap.set(crashRebootMeter,{width:'0%'});gsap.set(crashPowerLine,{autoAlpha:0,scaleX:1,scaleY:1});gsap.set(crashFlash,{opacity:0});
    }

    function appendCrashRecoveryLine(text){
        const line=document.createElement('div');line.textContent=text;crashRebootLog.appendChild(line);
        gsap.fromTo(line,{opacity:0},{opacity:1,duration:.08,ease:'none'});
    }

    function startCrashRecoveryFailure(onComplete){
        resetCrashEnvironment();crashLayer.style.display='block';crashLayer.style.zIndex='390';
        const speed=reducedMotionEnabled()?.64:1,dumpState={value:0};
        crashTimeline=gsap.timeline();
        crashTimeline
            .to(crashLayer,{opacity:1,duration:.01},.48*speed)
            .to(osLayer,{x:9,filter:'contrast(1.7) saturate(.15) hue-rotate(78deg)',duration:.08*speed,ease:'steps(2)'},.48*speed)
            .set(crashTear,{autoAlpha:1},.5*speed)
            .call(()=>{if(bootSound.isPlaying)bootSound.stop();playCrashTone('error');},null,.52*speed)
            .to(crashTear,{x:-18,duration:.2*speed,ease:'steps(4)'},.5*speed)
            .set(osLayer,{x:0},.72*speed)
            .set(crashTear,{autoAlpha:0},.74*speed)
            .set(crashBsod,{autoAlpha:1},.76*speed)
            .to(dumpState,{value:100,duration:1.05*speed,ease:'steps(10)',onUpdate:()=>{crashDump.textContent=String(Math.round(dumpState.value));}},.95*speed)
            .to(crashBsod,{opacity:0,duration:.08*speed,ease:'none'},2.16*speed)
            .set(crashReboot,{autoAlpha:1},2.38*speed)
            .call(()=>{appendCrashRecoveryLine('POST ................. PASS');playCrashTone('tick');},null,2.55*speed)
            .call(()=>appendCrashRecoveryLine('VIDEO CARRIER ........ RECOVERED'),null,2.72*speed)
            .call(()=>{appendCrashRecoveryLine('RAMSEY_PROFILE ....... VERIFIED');crashRebootDetail.textContent='Starting KnoxiaOS from last known good state...';},null,2.9*speed)
            .to(crashRebootMeter,{width:'100%',duration:.92*speed,ease:'power1.inOut'},2.52*speed)
            .call(()=>{playCrashTone('reboot');if(bootSound.buffer&&!bootSound.isPlaying)bootSound.play();},null,3.48*speed)
            .to(crashFlash,{opacity:1,duration:.1*speed,ease:'none'},3.72*speed)
            .to(crashFlash,{opacity:0,duration:.22*speed,ease:'none'},3.82*speed)
            .to(crashLayer,{opacity:0,duration:.36*speed,ease:'power2.out'},3.88*speed)
            .call(()=>{crashLayer.style.display='none';crashTimeline=null;onComplete();},null,4.28*speed);
    }

    // -- SHELL UNPACK ------------------------------------------------------
    // KnoxiaOS arrives as a compressed desktop object. The real desktop is
    // unfolded in place, so this route has no tunnel or simulated boot OS.
    const shellLayer=document.createElement('div');
    shellLayer.id='knoxia-shell-unpack';
    shellLayer.innerHTML=`
        <div class="knoxia-shell-grid"></div>
        <header class="knoxia-shell-header"><span>KNOXIA OBJECT LOADER</span><b data-shell-clock>03:17:04</b></header>
        <div class="knoxia-shell-frame" data-shell-frame><i></i><i></i><i></i><i></i></div>
        <div class="knoxia-shell-readout" data-shell-readout>
            <span data-shell-state>OBJECT DETECTED</span>
            <b data-shell-detail>KNOXIA.SHL // 640 × 480</b>
            <div class="knoxia-shell-progress"><i data-shell-progress></i></div>
        </div>
        <div class="knoxia-shell-coordinates">X 0000&nbsp;&nbsp;Y 0000<br>DISPLAY OBJECT 01<br>LOCAL MEMORY</div>
        <div class="knoxia-shell-packet" data-shell-packet><div class="knoxia-shell-packet-led"></div><strong>K</strong><span>KNOXIA.SHL</span><small>DESKTOP OBJECT</small></div>
        <div class="knoxia-shell-shards" data-shell-shards><i></i><i></i><i></i><i></i></div>
        <div class="knoxia-shell-flash" data-shell-flash></div>`;
    document.body.appendChild(shellLayer);
    const shellFrame=shellLayer.querySelector('[data-shell-frame]');
    const shellClock=shellLayer.querySelector('[data-shell-clock]');
    const shellReadout=shellLayer.querySelector('[data-shell-readout]');
    const shellState=shellLayer.querySelector('[data-shell-state]');
    const shellDetail=shellLayer.querySelector('[data-shell-detail]');
    const shellProgress=shellLayer.querySelector('[data-shell-progress]');
    const shellPacket=shellLayer.querySelector('[data-shell-packet]');
    const shellShards=shellLayer.querySelectorAll('[data-shell-shards] i');
    const shellFlash=shellLayer.querySelector('[data-shell-flash]');
    const shellWallpaperImage=new Image();shellWallpaperImage.decoding='async';
    let shellTimeline=null;

    function playShellTone(frequency=540,duration=.1,volume=.014,type='square'){
        const ctx=listener.context;if(ctx.state==='suspended')ctx.resume();const oscillator=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
        oscillator.type=type;oscillator.frequency.setValueAtTime(frequency,now);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(volume,now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
        oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(now);oscillator.stop(now+duration+.02);
    }

    function resetShellEnvironment(){
        if(shellTimeline){shellTimeline.kill();shellTimeline=null;}
        shellLayer.style.display='none';shellLayer.style.opacity='0';shellClock.textContent=new Date().toLocaleTimeString('en-GB');
        shellState.textContent='OBJECT DETECTED';shellDetail.textContent='KNOXIA.SHL // 640 × 480';
        gsap.set(shellFrame,{width:'16vw',height:'2px',opacity:0});gsap.set(shellReadout,{autoAlpha:0,y:8});gsap.set(shellProgress,{width:'0%'});
        gsap.set(shellPacket,{autoAlpha:0,scale:.72,y:0,rotationX:0});gsap.set(shellShards,{opacity:0,x:0,y:0,rotation:0});gsap.set(shellFlash,{opacity:0});
    }

    function drawShellMonitorPreview(progress=1){
        const w=screenCanvas.width,h=screenCanvas.height,ctx=screenCtx;ctx.globalAlpha=1;ctx.fillStyle='#010207';ctx.fillRect(0,0,w,h);
        ctx.fillStyle='rgba(70,115,180,.09)';for(let x=0;x<w;x+=18)for(let y=0;y<h;y+=18)ctx.fillRect(x,y,1,1);
        const eased=1-Math.pow(1-progress,3),boxW=w*(.08+.34*eased),boxH=h*(.006+.28*eased),x=(w-boxW)/2,y=(h-boxH)/2;
        ctx.strokeStyle=`rgba(112,179,255,${.35+eased*.5})`;ctx.lineWidth=2;ctx.strokeRect(x,y,boxW,boxH);
        if(progress>.28){
            ctx.fillStyle='#1767bd';ctx.fillRect(x+2,y+2,boxW-4,Math.max(4,boxH*.13));
            if(shellWallpaperImage.complete&&shellWallpaperImage.naturalWidth&&boxH>20)ctx.drawImage(shellWallpaperImage,x+3,y+boxH*.13+2,boxW-6,boxH*.73);
            else{const bg=ctx.createLinearGradient(x,y,x+boxW,y+boxH);bg.addColorStop(0,'#0756a8');bg.addColorStop(1,'#5ca847');ctx.fillStyle=bg;ctx.fillRect(x+3,y+boxH*.13+2,boxW-6,boxH*.73);}
            ctx.fillStyle='#245edb';ctx.fillRect(x+3,y+boxH*.87,boxW-6,Math.max(2,boxH*.1));
        }
        ctx.fillStyle='#75a8d7';ctx.font='bold 9px Courier New';ctx.textAlign='center';ctx.fillText(progress<.72?'DESKTOP OBJECT FOUND':'UNPACK READY',w/2,h*.79);
        if(screenTexture)screenTexture.needsUpdate=true;
    }

    function startShellMonitorPreview(onComplete){
        shellWallpaperImage.src=getTransitionWallpaperSource();
        const animate=()=>{const state={progress:0};drawShellMonitorPreview(0);gsap.to(state,{progress:1,duration:.92,ease:'power2.out',onUpdate:()=>drawShellMonitorPreview(state.progress),onComplete});};
        if(shellWallpaperImage.complete)animate();else{const done=()=>{shellWallpaperImage.removeEventListener('load',done);shellWallpaperImage.removeEventListener('error',done);animate();};shellWallpaperImage.addEventListener('load',done);shellWallpaperImage.addEventListener('error',done);}
    }

    function startShellUnpack(onComplete){
        resetShellEnvironment();canvas.style.display='none';shellLayer.style.display='block';shellLayer.style.zIndex='340';
        prepareOSForArrival();
        const speed=reducedMotionEnabled()?.64:1;
        osLayer.style.zIndex='360';osLayer.style.transformOrigin='50% 50%';osLayer.style.borderRadius='18px';
        gsap.set(osLayer,{opacity:0,scaleX:.16,scaleY:.008,filter:'brightness(1.5) saturate(.35) contrast(1.25)',boxShadow:'0 0 0 1px rgba(110,180,255,.7),0 0 55px rgba(50,120,255,.2)'});
        shellTimeline=gsap.timeline();
        shellTimeline
            .to(shellLayer,{opacity:1,duration:.25*speed,ease:'none'})
            .to(shellFrame,{opacity:1,duration:.15*speed,ease:'none'},.18*speed)
            .call(()=>playShellTone(330,.12,.018),null,.2*speed)
            .to(osLayer,{opacity:1,duration:.08*speed,ease:'none'},.34*speed)
            .to(osLayer,{scaleY:.16,duration:.42*speed,ease:'power3.out'},.36*speed)
            .to(shellFrame,{width:'16vw',height:'10vw',duration:.42*speed,ease:'power3.out'},.36*speed)
            .to(shellReadout,{autoAlpha:1,y:0,duration:.25*speed,ease:'power2.out'},.68*speed)
            .call(()=>{playShellTone(520,.08,.012);shellState.textContent='DESKTOP OBJECT MOUNTED';},null,.82*speed)
            .to(shellProgress,{width:'42%',duration:.45*speed,ease:'steps(7)'},.84*speed)
            .call(()=>{shellState.textContent='UNPACKING WINDOW TREE';shellDetail.textContent='46 OBJECTS // 0 COLLISIONS';playShellTone(660,.08,.012);},null,1.34*speed)
            .to(osLayer,{scaleX:.42,scaleY:.42,borderRadius:'12px',duration:.58*speed,ease:'back.out(1.25)'},1.4*speed)
            .to(shellFrame,{width:'42vw',height:'26.25vw',duration:.58*speed,ease:'back.out(1.25)'},1.4*speed)
            .to(shellProgress,{width:'78%',duration:.52*speed,ease:'steps(8)'},1.42*speed)
            .call(()=>{gsap.set(shellShards,{opacity:1});playShellTone(840,.1,.014);},null,2.03*speed)
            .to(shellShards,{x:(index)=>[ -90,90,-110,110 ][index],y:(index)=>[-60,-60,70,70][index],rotation:(index)=>[-12,12,9,-9][index],opacity:0,duration:.62*speed,ease:'power2.out'},2.04*speed)
            .call(()=>{shellState.textContent='SHELL VERIFIED // LAUNCHING';shellDetail.textContent='KNOXIAOS SESSION 03:17';if(bootSound.buffer&&!bootSound.isPlaying)bootSound.play();},null,2.16*speed)
            .to(shellProgress,{width:'100%',duration:.48*speed,ease:'power1.inOut'},2.18*speed)
            .to(osLayer,{scaleX:1,scaleY:1,borderRadius:'0px',filter:'none',boxShadow:'none',duration:.92*speed,ease:'expo.inOut'},2.42*speed)
            .to(shellFrame,{width:'100vw',height:'100vh',opacity:0,duration:.92*speed,ease:'expo.inOut'},2.42*speed)
            .to(shellReadout,{opacity:0,duration:.25*speed},2.72*speed)
            .to(shellLayer,{opacity:0,duration:.34*speed,ease:'power2.out'},3.26*speed)
            .call(()=>{shellLayer.style.display='none';shellTimeline=null;onComplete();},null,3.62*speed);
    }

    // -- RAMSEY'S BURNED DISC ---------------------------------------------
    // A homemade 2004 video-disc menu. It is intentionally personal and
    // imperfect, but its motion and hand-off remain precise.
    const discLayer=document.createElement('div');
    discLayer.id='knoxia-burned-disc';
    discLayer.innerHTML=`
        <div class="knoxia-disc-video"><i></i><i></i><i></i></div>
        <div class="knoxia-disc-sun"></div>
        <div class="knoxia-disc-grid"></div>
        <div class="knoxia-disc-light-streak"></div>
        <div class="knoxia-disc-noise"></div>
        <div class="knoxia-disc-tracking"><i></i></div>
        <div class="knoxia-disc-playback"><b>PLAY</b><span>▶</span><small>SP</small></div>
        <div class="knoxia-disc-date"><b data-disc-counter>00:00:03</b><br><span>RAMSEY ARCHIVE / TAPE 03</span></div>
        <section class="knoxia-disc-menu" data-disc-menu>
            <div class="knoxia-disc-kicker">GET CONNECTED. GET LOST. GET KNOXIA.</div>
            <div class="knoxia-disc-sticker"><small>RAMSEY'S</small><strong>COMPUTER<br>DISC</strong><em>vol. 03</em></div>
            <div class="knoxia-disc-title"><span>the ultimate digital workout</span><h2>KNOXIA<sup>OS</sup></h2><p>feel the system // enter the memory</p></div>
            <nav class="knoxia-disc-nav">
                <button data-disc-button="play"><i></i> PLAY KNOXIAOS</button>
                <button data-disc-button="chapters"><i></i> LOST FILES</button>
                <button data-disc-button="extras"><i></i> EXTRAS ???</button>
            </nav>
            <div class="knoxia-disc-screen" data-disc-screen><div><span>K</span></div><strong>KNOXIAOS</strong><small>MAIN FEATURE / 00:00:00</small></div>
            <div class="knoxia-disc-note">made on ramsey's computer<br><b>be kind, rewind!!</b></div>
        </section>
        <div class="knoxia-disc-pointer" data-disc-pointer>▶</div>
        <div class="knoxia-disc-recorded" data-disc-recorded><span>SESSION RECORDED</span><b>✓</b><small>03/17/2004&nbsp;&nbsp;SP MODE</small></div>
        <div class="knoxia-disc-media" data-disc-media><i></i><strong>KNOXIA<br><small>RAMSEY / 2004</small></strong><em>03</em></div>
        <div class="knoxia-disc-flash" data-disc-flash></div>`;
    document.body.appendChild(discLayer);
    const discMenu=discLayer.querySelector('[data-disc-menu]');
    const discButtons=[...discLayer.querySelectorAll('[data-disc-button]')];
    const discPlayButton=discLayer.querySelector('[data-disc-button="play"]');
    const discPointer=discLayer.querySelector('[data-disc-pointer]');
    const discScreen=discLayer.querySelector('[data-disc-screen]');
    const discCounter=discLayer.querySelector('[data-disc-counter]');
    const discTracking=discLayer.querySelector('.knoxia-disc-tracking');
    const discPlaybackLabel=discLayer.querySelector('.knoxia-disc-playback b');
    const discPlaybackIcon=discLayer.querySelector('.knoxia-disc-playback span');
    const discKicker=discLayer.querySelector('.knoxia-disc-kicker');
    const discSticker=discLayer.querySelector('.knoxia-disc-sticker');
    const discTitle=discLayer.querySelector('.knoxia-disc-title');
    const discNav=discLayer.querySelector('.knoxia-disc-nav');
    const discRecorded=discLayer.querySelector('[data-disc-recorded]');
    const discMedia=discLayer.querySelector('[data-disc-media]');
    const discFlash=discLayer.querySelector('[data-disc-flash]');
    let discTimeline=null;

    function playDiscSound(kind='move'){
        const ctx=listener.context;if(ctx.state==='suspended')ctx.resume();const now=ctx.currentTime;
        if(kind==='move'){
            const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(520,now);osc.frequency.exponentialRampToValueAtTime(690,now+.055);gain.gain.setValueAtTime(.012,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.08);osc.connect(gain);gain.connect(ctx.destination);osc.start(now);osc.stop(now+.09);
        }else if(kind==='select'){
            [440,660,880].forEach((frequency,index)=>{const osc=ctx.createOscillator(),gain=ctx.createGain(),at=now+index*.055;osc.type='triangle';osc.frequency.value=frequency;gain.gain.setValueAtTime(.018,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.16);osc.connect(gain);gain.connect(ctx.destination);osc.start(at);osc.stop(at+.18);});
        }else{
            const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sawtooth';osc.frequency.setValueAtTime(105,now);osc.frequency.exponentialRampToValueAtTime(42,now+.42);gain.gain.setValueAtTime(.018,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.44);osc.connect(gain);gain.connect(ctx.destination);osc.start(now);osc.stop(now+.46);
        }
    }

    function setDiscSelection(button){
        discButtons.forEach(item=>item.classList.toggle('is-selected',item===button));
        const rect=button.getBoundingClientRect();gsap.to(discPointer,{left:rect.left-25,top:rect.top+rect.height/2,duration:.28,ease:'power2.inOut'});
    }

    function resetDiscEnvironment(){
        if(discTimeline){discTimeline.kill();discTimeline=null;}
        discLayer.style.display='none';discLayer.style.opacity='0';discLayer.style.zIndex='340';
        discButtons.forEach(item=>item.classList.remove('is-selected','is-pressed'));gsap.set(discMenu,{opacity:1,scale:1,filter:'none'});gsap.set(discPointer,{opacity:0,scale:1,x:0});gsap.set(discScreen,{opacity:1,filter:'none'});
        gsap.set([discKicker,discSticker,discTitle,discNav],{opacity:1,x:0,y:0});gsap.set(discSticker,{rotation:-4});gsap.set(discScreen,{rotation:1.5,y:0});gsap.set(discButtons,{opacity:1,x:0});
        discCounter.textContent='00:00:03';discPlaybackLabel.textContent='PLAY';discPlaybackIcon.textContent='▶';gsap.set(discTracking,{opacity:0,y:'-20vh'});
        gsap.set(discRecorded,{autoAlpha:0,scale:.72,rotation:-4});gsap.set(discMedia,{autoAlpha:0,scale:.72,y:0,rotation:0});gsap.set(discFlash,{opacity:0});
    }

    function drawDiscMonitorPreview(progress=1){
        const w=screenCanvas.width,h=screenCanvas.height,ctx=screenCtx,sx=w*.205,sy=h*.16,sw=w*.59,sh=h*.68,horizon=sy+sh*.57;ctx.globalAlpha=1;
        const sky=ctx.createLinearGradient(0,sy,0,sy+sh);sky.addColorStop(0,'#150d39');sky.addColorStop(.43,'#9e2b89');sky.addColorStop(.7,'#ec6375');sky.addColorStop(1,'#ffb75d');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
        ctx.save();ctx.beginPath();ctx.rect(sx,sy,sw,sh);ctx.clip();
        const sunX=sx+sw*.73,sunY=sy+sh*.34,sunR=sh*.19,sun=ctx.createLinearGradient(0,sunY-sunR,0,sunY+sunR);sun.addColorStop(0,'#fff5a4');sun.addColorStop(1,'#ff547e');ctx.fillStyle=sun;ctx.beginPath();ctx.arc(sunX,sunY,sunR,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(45,12,76,.72)';for(let y=sunY-2;y<sunY+sunR;y+=6)ctx.fillRect(sunX-sunR-1,y,sunR*2+2,2.3);
        ctx.fillStyle='#160c35';ctx.beginPath();ctx.moveTo(sx,horizon);ctx.lineTo(sx+sw*.2,horizon-sh*.12);ctx.lineTo(sx+sw*.35,horizon);ctx.lineTo(sx+sw*.53,horizon-sh*.19);ctx.lineTo(sx+sw*.72,horizon);ctx.lineTo(sx+sw,horizon-sh*.1);ctx.lineTo(sx+sw,horizon+4);ctx.lineTo(sx,horizon+4);ctx.fill();
        ctx.fillStyle='#100824';ctx.fillRect(sx,horizon,sx+sw,h-sh);ctx.strokeStyle='rgba(51,231,239,.58)';ctx.lineWidth=.8;for(let row=0;row<8;row++){const t=row/8,y=horizon+Math.pow(t,1.65)*(sy+sh-horizon);ctx.beginPath();ctx.moveTo(sx,y);ctx.lineTo(sx+sw,y);ctx.stroke();}for(let col=-7;col<=7;col++){ctx.beginPath();ctx.moveTo(sx+sw/2,horizon);ctx.lineTo(sx+sw/2+col*sw*.12,sy+sh);ctx.stroke();}
        const titleY=sy+sh*.34;ctx.textAlign='center';ctx.font='900 38px Arial Black';ctx.lineJoin='round';ctx.strokeStyle='#321449';ctx.lineWidth=7;ctx.strokeText('KNOXIA',sx+sw*.43,titleY);const chrome=ctx.createLinearGradient(0,titleY-34,0,titleY+7);chrome.addColorStop(0,'#ffffff');chrome.addColorStop(.38,'#d8fbff');chrome.addColorStop(.43,'#743b99');chrome.addColorStop(.56,'#fff4dc');chrome.addColorStop(1,'#ec6cb0');ctx.fillStyle=chrome;ctx.fillText('KNOXIA',sx+sw*.43,titleY);ctx.strokeStyle='#65eef2';ctx.lineWidth=1;ctx.strokeText('KNOXIA',sx+sw*.43,titleY);
        ctx.font='italic 900 10px Arial';ctx.fillStyle='#fff06b';ctx.fillText('THE ULTIMATE DIGITAL WORKOUT',sx+sw*.43,titleY+18);
        const active=progress>.62;ctx.fillStyle=active?'#fff16c':'rgba(27,8,48,.72)';ctx.strokeStyle=active?'#ff77bd':'rgba(255,255,255,.55)';ctx.lineWidth=2;ctx.fillRect(sx+sw*.25,sy+sh*.69,sw*.5,sh*.12);ctx.strokeRect(sx+sw*.25,sy+sh*.69,sw*.5,sh*.12);ctx.fillStyle=active?'#2b103d':'#fff';ctx.font='900 10px Arial';ctx.fillText('▶  PLAY KNOXIAOS',sx+sw*.5,sy+sh*.77);
        ctx.font='bold 7px Courier New';ctx.textAlign='left';ctx.fillStyle='rgba(255,255,220,.86)';ctx.fillText('PLAY  ▶',sx+7,sy+12);ctx.textAlign='right';ctx.fillText(`00:00:0${Math.min(9,Math.floor(progress*8)+1)}`,sx+sw-7,sy+12);ctx.restore();
        const tearY=sy+((progress*.73)%1)*sh;ctx.fillStyle=`rgba(255,245,225,${.08+(1-progress)*.18})`;ctx.fillRect(0,tearY,w,2+(1-progress)*5);ctx.fillStyle='rgba(255,255,255,.11)';for(let y=0;y<h;y+=4)ctx.fillRect(0,y,w,1);ctx.fillStyle='rgba(0,0,0,.15)';ctx.fillRect(0,0,sx, h);ctx.fillRect(sx+sw,0,w-(sx+sw),h);if(screenTexture)screenTexture.needsUpdate=true;
    }

    function startDiscMonitorPreview(onComplete){
        const state={progress:0};drawDiscMonitorPreview(0);playDiscSound('move');gsap.to(state,{progress:1,duration:.9,ease:'steps(7)',onUpdate:()=>drawDiscMonitorPreview(state.progress),onComplete});
    }

    function startBurnedDiscEntry(onComplete){
        resetDiscEnvironment();canvas.style.display='none';discLayer.style.display='block';discLayer.style.zIndex='340';
        gsap.set(discKicker,{opacity:0,y:-8});gsap.set(discSticker,{opacity:0,x:-35,rotation:-9});gsap.set(discTitle,{opacity:0,x:34});gsap.set(discScreen,{opacity:0,y:24,rotation:5});gsap.set(discButtons,{opacity:0,x:-24});
        const speed=reducedMotionEnabled()?.62:1;discTimeline=gsap.timeline();
        discTimeline
            .to(discLayer,{opacity:1,duration:.22*speed,ease:'none'})
            .to(discTracking,{opacity:.85,y:'105vh',duration:.44*speed,ease:'steps(5)'},.02*speed)
            .call(()=>{discCounter.textContent='00:00:04';playDiscSound('eject');},null,.3*speed)
            .fromTo(discMenu,{scale:1.045,filter:'blur(3px) contrast(1.35)'},{scale:1,filter:'none',duration:.56*speed,ease:'power2.out'},.08*speed)
            .to(discKicker,{opacity:1,y:0,duration:.28*speed,ease:'power2.out'},.34*speed)
            .to(discSticker,{opacity:1,x:0,rotation:-4,duration:.5*speed,ease:'back.out(1.5)'},.42*speed)
            .to(discTitle,{opacity:1,x:0,duration:.52*speed,ease:'power3.out'},.56*speed)
            .to(discScreen,{opacity:1,y:0,rotation:1.5,duration:.48*speed,ease:'back.out(1.4)'},.72*speed)
            .to(discButtons,{opacity:1,x:0,duration:.34*speed,stagger:.08*speed,ease:'power2.out'},.78*speed)
            .call(()=>{discCounter.textContent='00:00:05';setDiscSelection(discButtons[2]);gsap.set(discPointer,{opacity:1});playDiscSound('move');},null,1.22*speed)
            .call(()=>{setDiscSelection(discButtons[1]);playDiscSound('move');},null,1.55*speed)
            .call(()=>{discCounter.textContent='00:00:06';setDiscSelection(discPlayButton);playDiscSound('move');},null,1.88*speed)
            .to(discPointer,{x:8,duration:.1*speed,ease:'power2.in'},2.2*speed)
            .to(discPointer,{x:0,duration:.12*speed,ease:'back.out(2)'},2.3*speed)
            .call(()=>{playDiscSound('select');discPlayButton.classList.add('is-pressed');},null,2.24*speed)
            .to(discTracking,{opacity:.72,y:'-25vh',duration:.28*speed,ease:'steps(4)'},2.32*speed)
            .to(discMenu,{scale:1.2,filter:'blur(6px) brightness(1.35) saturate(1.4)',opacity:0,duration:.66*speed,ease:'power3.in'},2.4*speed)
            .to(discPointer,{opacity:0,duration:.18*speed},2.4*speed)
            .to(discFlash,{opacity:.9,duration:.08*speed,ease:'none'},2.91*speed)
            .call(()=>{prepareOSForArrival();gsap.set(osLayer,{opacity:0,filter:'saturate(1.5) contrast(1.25)'});if(bootSound.buffer&&!bootSound.isPlaying)bootSound.play();},null,2.95*speed)
            .to(discFlash,{opacity:0,duration:.18*speed,ease:'none'},2.99*speed)
            .to(osLayer,{opacity:1,filter:'none',duration:.54*speed,ease:'steps(8)'},3.02*speed)
            .to(discLayer,{opacity:0,duration:.3*speed,ease:'none'},3.4*speed)
            .call(()=>{discLayer.style.display='none';discTimeline=null;onComplete();},null,3.72*speed);
    }

    // -- K-BIT.EXE ---------------------------------------------------------
    // Rare slow-burn creepypasta route. It begins as harmless shareware,
    // watches the visitor back, corrupts itself, then launches KnoxiaOS.
    const publicLayer=document.createElement('div');
    publicLayer.id='knoxia-kbit-exe';
    publicLayer.innerHTML=`
        <div class="knoxia-exe-desktop" data-exe-desktop>
            <div class="knoxia-exe-icon documents"><i></i><span>My Documents</span></div>
            <div class="knoxia-exe-icon network"><i></i><span>Network Neighborhood</span></div>
            <div class="knoxia-exe-icon bin"><i></i><span>Recycle Bin</span></div>
            <div class="knoxia-exe-icon launch" data-buddy-exe><i>K</i><span>KNOXIAOS.EXE</span></div>
        </div>
        <div class="knoxia-exe-taskbar"><button><i></i> Start</button><span data-exe-task>K-BIT.EXE</span><small>3:17 AM</small></div>
        <section class="knoxia-exe-window welcome" data-buddy-installer>
            <header><i></i><span>K-BIT Friendship Wizard 6.9</span><b>×</b></header>
            <main><div class="knoxia-exe-logo">K<small>BIT</small></div><div><h2 data-exe-installer-title>Install this little bastard?</h2><p data-exe-installer-copy>K-BIT organizes files, judges your music, and definitely does not read your browser history.</p><p><b>100% FREE! &nbsp; 0% VIRUSES!*</b><br><small>*according to K-BIT</small></p></div></main>
            <footer><button data-buddy-no>Fuck off</button><button class="primary" data-buddy-yes>Install this crap &gt;</button></footer>
        </section>
        <section class="knoxia-exe-window eula" data-exe-eula>
            <header><i></i><span>License Agreement (please pretend to read)</span><b>×</b></header>
            <main><h3>K-BIT END USER FRIENDSHIP AGREEMENT</h3><div data-exe-eula-copy><b>1.</b> K-BIT may borrow up to 98% of your RAM.<br><br><b>2.</b> K-BIT is not liable for missing homework, cursed JPEGs, emotional damage, or the FBI.<br><br><b>3.</b> By continuing, you grant K-BIT permission to improve your terrible computer.<br><br><b>31.</b> You grant K-BIT permission to remain after termination.<br><br><b>32.</b> You did not read this far.</div><label><i data-exe-eula-check>✓</i> I read the whole bullshit agreement</label></main>
            <footer><button>I Disagree</button><button class="primary" data-exe-agree>I Agree</button></footer>
        </section>
        <section class="knoxia-exe-window offers" data-exe-offers>
            <header><i></i><span>One more thing...</span><b>×</b></header>
            <main><h3>FREE BONUS CRAP!</h3><p>K-BIT selected these essential upgrades:</p><label><i>✓</i> K-BIT Search Toolbar</label><label><i>✓</i> 8,000 Animated Cursors</label><label><i>✓</i> RAM Doubler PRO 2004</label><small>Unchecking these may hurt K-BIT's feelings.</small></main>
            <footer><button data-exe-decline>Uncheck all</button><button class="primary" data-exe-next>FINE, WHATEVER &gt;</button></footer>
        </section>
        <section class="knoxia-exe-window scan" data-buddy-progress>
            <header><i></i><span>K-BIT Friendship Wizard 6.9</span><b>×</b></header>
            <main><strong data-buddy-progress-title>Checking your computer</strong><div class="knoxia-exe-meter"><i data-buddy-meter></i></div><small data-buddy-progress-copy>Please wait.</small></main>
            <footer><button>Cancel</button></footer>
        </section>
        <section class="knoxia-exe-window notepad" data-exe-notepad><header><i></i><span>untitled - Notepad</span><b>×</b></header><main data-exe-notepad-copy></main></section>
        <section class="knoxia-exe-window files" data-exe-files><header><i></i><span>C:\My Documents\stuff\DO_NOT_OPEN</span><b>×</b></header><nav>File&nbsp;&nbsp; Edit&nbsp;&nbsp; View&nbsp;&nbsp; Help</nav><main><div><i>W</i><span>homework_final_FINAL.doc</span></div><div><i>?</i><span>passwords.txt</span></div><div data-exe-photo-file><i class="photo">JPG</i><span>IMG_0317.JPG</span></div><div><i>!</i><span>seriously_do_not_open.txt</span></div></main><footer><span data-exe-file-status>4 object(s)</span></footer></section>
        <section class="knoxia-exe-window photo" data-exe-photo><header><i></i><span data-exe-photo-title>IMG_0317.JPG - Imaging Preview</span><b data-exe-photo-close>×</b></header><main><img src="icons/kbit-corrupted.jpg" alt=""><div data-exe-photo-loading>Generating preview...</div></main><footer><span>1 of 1</span><small>Modified: 03/17/2004 3:17 AM</small></footer></section>
        <div class="knoxia-exe-kbit" data-buddy-character><i class="antenna"></i><div class="head"><span></span><span></span><b></b><em></em><em></em></div><div class="body">K</div><i class="arm arm-left"></i><i class="arm arm-right"></i><small>K-BIT</small></div>
        <div class="knoxia-exe-cursor" data-buddy-cursor></div>
        <div class="knoxia-exe-speech" data-buddy-speech>Hi! I'm K-BIT.<br><b>I make computers suck less.</b><i></i></div>
        <div class="knoxia-exe-infection" data-exe-infection>
            <figure><figcaption>IMG_0317.JPG</figcaption><img src="icons/kbit-corrupted.jpg" alt=""></figure>
            <figure><figcaption>IMG_0317_COPY.JPG</figcaption><img src="icons/kbit-corrupted.jpg" alt=""></figure>
            <figure><figcaption>IMG_0317_COPY(2).JPG</figcaption><img src="icons/kbit-corrupted.jpg" alt=""></figure>
            <figure><figcaption>THIS_IS_NOT_KBIT.JPG</figcaption><img src="icons/kbit-corrupted.jpg" alt=""></figure>
            <figure><figcaption>HE_CAN_SEE_THE_CURSOR.JPG</figcaption><img src="icons/kbit-corrupted.jpg" alt=""></figure>
            <figure><figcaption>LOOK_BEHIND_THE_WINDOW.JPG</figcaption><img src="icons/kbit-corrupted.jpg" alt=""></figure>
        </div>
        <section class="knoxia-exe-window witness" data-exe-witness><header><i></i><span>Found New Imaging Device</span><b>×</b></header><main><i></i><div><strong>Windows found another subject in this picture.</strong><p>Location: behind the monitor</p><small>The device is waiting for you to look.</small></div></main><footer><button>Don't look</button><button class="primary" data-exe-look>View image</button></footer></section>
        <div class="knoxia-exe-contact" data-exe-contact><div data-exe-contact-grid>${Array.from({length:9},(_,index)=>`<figure><img src="icons/kbit-corrupted.jpg" alt=""><small>MATCH ${String(index+1).padStart(2,'0')}</small></figure>`).join('')}</div><header><span data-exe-contact-count>SUBJECT COUNT: 1</span><b>LIVE IMAGE COMPARISON // CAM_0</b></header><strong data-exe-contact-copy>SEARCHING FOR SECOND SUBJECT</strong></div>
        <div class="knoxia-exe-blackout" data-exe-blackout><span data-exe-blackout-copy></span></div>
        <div class="knoxia-exe-blood" data-exe-blood><i></i><i></i><i></i><i></i><i></i></div>
        <div class="knoxia-exe-portrait" data-exe-portrait><figure><img src="icons/kbit-corrupted.jpg" alt=""><i></i></figure><strong data-exe-portrait-copy>YOU LET ME IN.</strong><small>K-BIT.EXE // SESSION 0317</small></div>
        <div class="knoxia-exe-diagnostic" data-buddy-horror><small>WHERE_ARE_YOU.TXT</small><div><span>ADDRESS</span><b data-buddy-ip>203.0.113.17</b><span>DISPLAY</span><b data-buddy-display>0000 × 0000</b><span>TIMEZONE</span><b data-buddy-zone>UNKNOWN</b><span>LANGUAGE</span><b data-buddy-language>--</b></div><strong data-buddy-horror-copy>I can see your screen.</strong></div>
        <div class="knoxia-exe-jumpscare" data-buddy-jumpscare><img src="icons/kbit-corrupted.jpg" alt=""><strong>LOOK AT ME.</strong></div>
        <section class="knoxia-exe-window shutdown" data-exe-shutdown><header><i></i><span>End Program - K-BIT.EXE</span><b>×</b></header><main><i>!</i><div><strong>K-BIT.EXE is not responding.</strong><p>Choose End Task to close the program.</p></div></main><footer><button data-exe-end-task>End Task</button><button>Cancel</button></footer></section>
        <div class="knoxia-exe-final" data-exe-final><span>K-BIT.EXE WAS NOT CLOSED.</span><b>I said I'd see you inside.</b></div>
        <div class="knoxia-exe-launch" data-exe-launch><i>K</i><strong>KNOXIAOS.EXE</strong><small>last modified 03/17/2004</small></div>
        <div class="knoxia-exe-flash" data-buddy-flash></div>`;
    document.body.appendChild(publicLayer);
    const publicDesktop=publicLayer.querySelector('[data-exe-desktop]');
    const publicTask=publicLayer.querySelector('[data-exe-task]');
    const publicInstaller=publicLayer.querySelector('[data-buddy-installer]');
    const publicInstallerTitle=publicLayer.querySelector('[data-exe-installer-title]');
    const publicInstallerCopy=publicLayer.querySelector('[data-exe-installer-copy]');
    const publicEula=publicLayer.querySelector('[data-exe-eula]');
    const publicEulaCopy=publicLayer.querySelector('[data-exe-eula-copy]');
    const publicEulaCheck=publicLayer.querySelector('[data-exe-eula-check]');
    const publicAgree=publicLayer.querySelector('[data-exe-agree]');
    const publicOffers=publicLayer.querySelector('[data-exe-offers]');
    const publicDecline=publicLayer.querySelector('[data-exe-decline]');
    const publicNext=publicLayer.querySelector('[data-exe-next]');
    const publicProgress=publicLayer.querySelector('[data-buddy-progress]');
    const publicProgressTitle=publicLayer.querySelector('[data-buddy-progress-title]');
    const publicProgressCopy=publicLayer.querySelector('[data-buddy-progress-copy]');
    const publicMeter=publicLayer.querySelector('[data-buddy-meter]');
    const publicMascot=publicLayer.querySelector('[data-buddy-character]');
    const publicCursor=publicLayer.querySelector('[data-buddy-cursor]');
    const publicSpeech=publicLayer.querySelector('[data-buddy-speech]');
    const publicExe=publicLayer.querySelector('[data-buddy-exe]');
    const publicInfection=publicLayer.querySelector('[data-exe-infection]');
    const publicEchoes=Array.from(publicInfection.querySelectorAll('figure'));
    const publicWitness=publicLayer.querySelector('[data-exe-witness]');
    const publicLook=publicLayer.querySelector('[data-exe-look]');
    const publicContact=publicLayer.querySelector('[data-exe-contact]');
    const publicContactTiles=Array.from(publicContact.querySelectorAll('figure'));
    const publicContactCount=publicLayer.querySelector('[data-exe-contact-count]');
    const publicContactCopy=publicLayer.querySelector('[data-exe-contact-copy]');
    const publicNotepad=publicLayer.querySelector('[data-exe-notepad]');
    const publicNotepadCopy=publicLayer.querySelector('[data-exe-notepad-copy]');
    const publicFiles=publicLayer.querySelector('[data-exe-files]');
    const publicPhotoFile=publicLayer.querySelector('[data-exe-photo-file]');
    const publicFileStatus=publicLayer.querySelector('[data-exe-file-status]');
    const publicPhoto=publicLayer.querySelector('[data-exe-photo]');
    const publicPhotoImage=publicPhoto.querySelector('img');
    const publicPhotoLoading=publicLayer.querySelector('[data-exe-photo-loading]');
    const publicPhotoTitle=publicLayer.querySelector('[data-exe-photo-title]');
    const publicPhotoClose=publicLayer.querySelector('[data-exe-photo-close]');
    const publicBlackout=publicLayer.querySelector('[data-exe-blackout]');
    const publicBlackoutCopy=publicLayer.querySelector('[data-exe-blackout-copy]');
    const publicBlood=publicLayer.querySelector('[data-exe-blood]');
    const publicPortrait=publicLayer.querySelector('[data-exe-portrait]');
    const publicPortraitCopy=publicLayer.querySelector('[data-exe-portrait-copy]');
    const publicShutdown=publicLayer.querySelector('[data-exe-shutdown]');
    const publicEndTask=publicLayer.querySelector('[data-exe-end-task]');
    const publicFinal=publicLayer.querySelector('[data-exe-final]');
    const publicLaunch=publicLayer.querySelector('[data-exe-launch]');
    const publicHorror=publicLayer.querySelector('[data-buddy-horror]');
    const publicHorrorCopy=publicLayer.querySelector('[data-buddy-horror-copy]');
    const publicJumpscare=publicLayer.querySelector('[data-buddy-jumpscare]');
    const publicHorrorIp=publicLayer.querySelector('[data-buddy-ip]');
    const publicHorrorDisplay=publicLayer.querySelector('[data-buddy-display]');
    const publicHorrorZone=publicLayer.querySelector('[data-buddy-zone]');
    const publicHorrorLanguage=publicLayer.querySelector('[data-buddy-language]');
    const publicFlash=publicLayer.querySelector('[data-buddy-flash]');
    const publicYes=publicLayer.querySelector('[data-buddy-yes]');
    const publicNo=publicLayer.querySelector('[data-buddy-no]');
    let publicTimeline=null;

    function getSyntheticVisitorAddress(){
        const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'LOCAL',language=navigator.language||'unknown',display=`${window.screen.width} × ${window.screen.height}`;
        const source=`${zone}|${language}|${display}`;let hash=0;for(let index=0;index<source.length;index++)hash=((hash<<5)-hash+source.charCodeAt(index))|0;
        return {ip:`203.0.113.${Math.abs(hash)%253+1}`,zone,language,display};
    }

    function playPublicSound(kind='blip'){
        const ctx=listener.context;if(ctx.state==='suspended')ctx.resume();const now=ctx.currentTime;
        if(kind==='fright'){
            const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.42),ctx.sampleRate),data=buffer.getChannelData(0);for(let index=0;index<data.length;index++)data[index]=(Math.random()*2-1)*(1-index/data.length*.72);
            const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),noiseGain=ctx.createGain(),oscillator=ctx.createOscillator(),toneGain=ctx.createGain();source.buffer=buffer;filter.type='bandpass';filter.frequency.setValueAtTime(520,now);filter.frequency.exponentialRampToValueAtTime(4300,now+.16);filter.Q.value=.8;noiseGain.gain.setValueAtTime(.07,now);noiseGain.gain.exponentialRampToValueAtTime(.0001,now+.42);oscillator.type='sawtooth';oscillator.frequency.setValueAtTime(74,now);oscillator.frequency.exponentialRampToValueAtTime(980,now+.13);oscillator.frequency.exponentialRampToValueAtTime(120,now+.38);toneGain.gain.setValueAtTime(.04,now);toneGain.gain.exponentialRampToValueAtTime(.0001,now+.4);source.connect(filter);filter.connect(noiseGain);noiseGain.connect(ctx.destination);oscillator.connect(toneGain);toneGain.connect(ctx.destination);source.start(now);oscillator.start(now);oscillator.stop(now+.42);return;
        }
        if(kind==='static'){
            const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.22),ctx.sampleRate),data=buffer.getChannelData(0);for(let index=0;index<data.length;index++)data[index]=(Math.random()*2-1)*(1-index/data.length);
            const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=buffer;filter.type='bandpass';filter.frequency.value=2800;filter.Q.value=.45;gain.gain.value=.035;source.connect(filter);filter.connect(gain);gain.connect(ctx.destination);source.start(now);return;
        }
        const frequencies=kind==='fanFare'?[262,392,523,784]:kind==='take'?[880,440]:[620,760];
        frequencies.forEach((frequency,index)=>{const oscillator=ctx.createOscillator(),gain=ctx.createGain(),at=now+index*(kind==='fanFare'?.075:.04);oscillator.type=kind==='fanFare'?'sawtooth':'square';oscillator.frequency.setValueAtTime(frequency,at);gain.gain.setValueAtTime(kind==='fanFare'?.012:.008,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.12);oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(at);oscillator.stop(at+.14);});
    }

    function resetPublicEnvironment(){
        if(publicTimeline){publicTimeline.kill();publicTimeline=null;}
        publicLayer.style.display='none';publicLayer.style.opacity='0';publicLayer.style.zIndex='340';
        publicLayer.className='';publicTask.textContent='K-BIT.EXE';publicInstallerTitle.textContent='Install this little bastard?';publicInstallerCopy.textContent='K-BIT organizes files, judges your music, and definitely does not read your browser history.';publicNo.textContent='Fuck off';publicYes.innerHTML='Install this crap &gt;';publicProgressTitle.textContent='Installing friendship...';publicProgressCopy.textContent='This is probably fine.';publicNotepadCopy.textContent='';publicBlackoutCopy.textContent='';publicPortraitCopy.textContent='YOU LET ME IN.';publicLaunch.querySelector('small').textContent='last modified 03/17/2004';
        publicSpeech.innerHTML='Hi! I\'m K-BIT.<br><b>I make computers suck less.</b><i></i>';publicEulaCheck.textContent='✓';publicPhotoTitle.textContent='IMG_0317.JPG - Imaging Preview';publicPhotoLoading.textContent='Generating preview...';publicFileStatus.textContent='4 object(s)';publicContactCount.textContent='SUBJECT COUNT: 1';publicContactCopy.textContent='SEARCHING FOR SECOND SUBJECT';publicShutdown.querySelector('strong').textContent='K-BIT.EXE is not responding.';publicShutdown.querySelector('p').textContent='Choose End Task to close the program.';
        const visitor=getSyntheticVisitorAddress();publicHorrorIp.textContent=visitor.ip;publicHorrorDisplay.textContent=visitor.display;publicHorrorZone.textContent=visitor.zone;publicHorrorLanguage.textContent=visitor.language;publicHorrorCopy.textContent='I can see your screen.';
        gsap.set(publicDesktop,{filter:'none',opacity:1});gsap.set(publicInstaller,{autoAlpha:0,scale:.94,xPercent:-50,yPercent:-50,x:0,y:0});gsap.set([publicEula,publicOffers],{autoAlpha:0,scale:.94,xPercent:-50,yPercent:-50,x:0,y:0});gsap.set(publicEulaCopy,{scrollTop:0});gsap.set(publicOffers.querySelectorAll('label i'),{color:'#000'});gsap.set(publicProgress,{autoAlpha:0,scale:.94,xPercent:-50,yPercent:-50,x:0,y:0,filter:'none'});gsap.set(publicMeter,{width:'0%'});gsap.set(publicNotepad,{autoAlpha:0,scale:.96,xPercent:-50,yPercent:-50,x:0,y:0});gsap.set(publicFiles,{autoAlpha:0,scale:.94,xPercent:-50,yPercent:-50,x:0,y:0});gsap.set(publicPhotoFile,{filter:'none'});gsap.set(publicPhoto,{autoAlpha:0,scale:.92,xPercent:-50,yPercent:-50,x:0,y:0,filter:'none'});gsap.set(publicPhotoClose,{x:0});gsap.set(publicPhotoImage,{opacity:0,scale:1.03,filter:'brightness(.18) blur(7px) grayscale(1)'});gsap.set(publicPhotoLoading,{autoAlpha:1});gsap.set(publicInfection,{autoAlpha:0});gsap.set(publicEchoes,{autoAlpha:0,scale:.82,x:0,y:0,rotation:0});gsap.set(publicWitness,{autoAlpha:0,scale:.94,xPercent:-50,yPercent:-50,x:0,y:0});gsap.set(publicContact,{autoAlpha:0,scale:1,x:0,y:0,filter:'none'});gsap.set(publicContactTiles,{autoAlpha:1,scale:1,x:0,y:0,filter:'none'});
        gsap.set(publicMascot,{autoAlpha:0,scale:window.innerWidth<700?.5:.72,x:0,y:45,rotation:0,filter:'none'});gsap.set(publicCursor,{autoAlpha:0,left:'50%',top:'50%',x:0,y:0,rotation:0,scale:1});gsap.set(publicSpeech,{autoAlpha:0,scale:.86,x:0,y:0,filter:'none'});gsap.set(publicExe,{autoAlpha:1,filter:'none',scale:1,x:0,y:0});
        gsap.set(publicBlackout,{autoAlpha:0});gsap.set(publicBlackoutCopy,{opacity:1});gsap.set(publicBlood,{autoAlpha:0});gsap.set(publicBlood.querySelectorAll('i'),{height:0});gsap.set(publicPortrait,{autoAlpha:0,scale:.9,filter:'none'});gsap.set(publicHorror,{autoAlpha:0,clipPath:'inset(50% 0 50% 0)'});gsap.set(publicJumpscare,{autoAlpha:0,scale:.15,filter:'none'});
        gsap.set(publicShutdown,{autoAlpha:0,scale:.94,xPercent:-50,yPercent:-50,x:0,y:0});gsap.set(publicFinal,{autoAlpha:0});gsap.set(publicLaunch,{autoAlpha:0,scale:.8,xPercent:-50,yPercent:-50,x:0,y:0});gsap.set(publicFlash,{opacity:0});
    }

    function drawPublicMonitorPreview(progress=1){
        const w=screenCanvas.width,h=screenCanvas.height,ctx=screenCtx,sx=w*.215,sy=h*.18,sw=w*.57,sh=h*.64;ctx.globalAlpha=1;ctx.fillStyle='#050505';ctx.fillRect(0,0,w,h);ctx.fillStyle='#008080';ctx.fillRect(sx,sy,sw,sh);
        ctx.fillStyle='#c0c0c0';ctx.fillRect(sx,sy+sh-20,sw,20);ctx.fillStyle='#fff';ctx.fillRect(sx+3,sy+sh-17,50,14);ctx.strokeStyle='#4b4b4b';ctx.strokeRect(sx+3,sy+sh-17,50,14);ctx.fillStyle='#111';ctx.font='bold 8px Arial';ctx.textAlign='left';ctx.fillText('Start',sx+19,sy+sh-7);
        const boxX=sx+sw*.12,boxY=sy+sh*.15,boxW=sw*.76,boxH=sh*.58;ctx.fillStyle='#c0c0c0';ctx.fillRect(boxX,boxY,boxW,boxH);ctx.fillStyle='#000080';ctx.fillRect(boxX+3,boxY+3,boxW-6,15);ctx.fillStyle='#fff';ctx.font='bold 8px Arial';ctx.fillText('K-BIT.EXE',boxX+8,boxY+13);
        ctx.fillStyle='#111';ctx.font='bold 10px Arial';ctx.fillText('K-BIT Friendship Wizard 6.9',boxX+14,boxY+39);ctx.font='8px Arial';ctx.fillText('Install this little bastard?',boxX+14,boxY+54);
        ctx.fillStyle=progress>.62?'#d4d0c8':'#c0c0c0';ctx.fillRect(boxX+boxW-79,boxY+69,62,17);ctx.strokeStyle='#444';ctx.strokeRect(boxX+boxW-79,boxY+69,62,17);ctx.fillStyle='#111';ctx.textAlign='center';ctx.fillText('INSTALL >',boxX+boxW-48,boxY+81);ctx.textAlign='left';
        const faceX=boxX+boxW-31,faceY=boxY+41;ctx.fillStyle='#7357c8';ctx.fillRect(faceX-16,faceY-15,32,29);ctx.fillStyle='#dbf5ff';ctx.fillRect(faceX-11,faceY-10,22,18);ctx.fillStyle='#1d1852';ctx.fillRect(faceX-6,faceY-4,4,4);ctx.fillRect(faceX+3,faceY-4,4,4);ctx.fillRect(faceX-4,faceY+6,9,2);
        ctx.fillStyle='rgba(0,0,0,.17)';for(let y=0;y<h;y+=4)ctx.fillRect(0,y,w,1);if(screenTexture)screenTexture.needsUpdate=true;
    }

    function startPublicMonitorPreview(onComplete){
        const state={progress:0};drawPublicMonitorPreview(0);playPublicSound('blip');gsap.to(state,{progress:1,duration:1.15,ease:'steps(10)',onUpdate:()=>drawPublicMonitorPreview(state.progress),onComplete});
    }

    function startPublicAccessEntryLegacy(onComplete){
        resetPublicEnvironment();canvas.style.display='none';publicLayer.style.display='block';publicLayer.style.zIndex='340';
        // K-BIT is a rare cinematic encounter. The expanded timing is
        // intentional: dialogue remains readable and the horror has room to
        // develop before the final launch. Reduced-motion stays concise.
        const speed=reducedMotionEnabled()?.5:1.9;
        const noRect=publicNo.getBoundingClientRect(),yesRect=publicYes.getBoundingClientRect(),launchRect=publicLaunch.getBoundingClientRect();
        publicTimeline=gsap.timeline();
        publicTimeline
            .to(publicLayer,{opacity:1,duration:.3*speed,ease:'none'})
            .to(publicInstaller,{autoAlpha:1,scale:1,duration:.5*speed,ease:'back.out(1.3)'},.45*speed)
            .to(publicMascot,{autoAlpha:1,scale:1,y:0,duration:.65*speed,ease:'back.out(1.7)'},1.15*speed)
            .to(publicSpeech,{autoAlpha:1,scale:1,duration:.42*speed,ease:'back.out(1.4)'},1.75*speed)
            .call(()=>playPublicSound('fanFare'),null,1.82*speed)
            .to(publicCursor,{autoAlpha:1,left:noRect.left+noRect.width/2,top:noRect.top+noRect.height/2,duration:.75*speed,ease:'power2.inOut'},4.2*speed)
            .call(()=>{publicSpeech.innerHTML='Wow. You clicked no first?<br><b>What are you, my fucking dad?</b><i></i>';publicInstallerTitle.textContent='Incorrect answer, genius.';publicInstallerCopy.textContent='K-BIT has selected the correct button for you.';playPublicSound('blip');},null,5.25*speed)
            .to(publicCursor,{left:yesRect.left+yesRect.width/2,top:yesRect.top+yesRect.height/2,rotation:-13,duration:1.05*speed,ease:'power2.inOut'},7.5*speed)
            .to(publicCursor,{scale:.76,duration:.1*speed,yoyo:true,repeat:1},8.62*speed)
            .call(()=>{playPublicSound('take');gsap.set(publicProgress,{autoAlpha:1,scale:.94});},null,8.88*speed)
            .to(publicInstaller,{autoAlpha:0,scale:.97,duration:.3*speed},8.88*speed)
            .to(publicProgress,{scale:1,duration:.42*speed,ease:'back.out(1.3)'},9.0*speed)
            .call(()=>{publicSpeech.innerHTML='Fuck yeah.<br><b>Installing friendship...</b><i></i>';},null,9.45*speed)
            .to(publicMeter,{width:'18%',duration:.8*speed,ease:'steps(4)'},10.0*speed)
            .call(()=>{publicProgressTitle.textContent='Deleting BONZI_BUDDY_FINAL.exe...';publicProgressCopy.textContent='There can only be one.';},null,10.85*speed)
            .to(publicMeter,{width:'36%',duration:.75*speed,ease:'steps(4)'},11.1*speed)
            .call(()=>{publicProgressTitle.textContent='Scanning for porn folder...';publicProgressCopy.textContent='nice try. hidden files are still files.';publicSpeech.innerHTML='Jesus Christ.<br><b>At least rename the folder.</b><i></i>';playPublicSound('blip');},null,11.95*speed)
            .to(publicMeter,{width:'55%',duration:.8*speed,ease:'steps(4)'},12.2*speed)
            .call(()=>{publicProgressTitle.textContent='Checking browser history...';publicProgressCopy.textContent='what the fuck is wrong with you';publicSpeech.innerHTML='I\'m not judging.<br><b>I am absolutely judging.</b><i></i>';},null,13.05*speed)
            .to(publicMeter,{width:'72%',duration:.75*speed,ease:'steps(4)'},13.3*speed)
            .call(()=>{publicProgressTitle.textContent='Reading My Documents...';publicProgressCopy.textContent='You kept all of it.';publicSpeech.innerHTML='Oh.<br><b>This isn\'t funny.</b><i></i>';playPublicSound('static');},null,14.15*speed)
            .to(publicMeter,{width:'88%',duration:.72*speed,ease:'steps(4)'},14.45*speed)
            .call(()=>{publicProgressTitle.textContent='Remembering what you deleted...';publicProgressCopy.textContent='K-BIT remembers.';},null,15.25*speed)
            .to(publicMeter,{width:'99%',duration:.65*speed,ease:'steps(3)'},15.55*speed)
            .call(()=>{publicProgressTitle.textContent='Finished.';publicProgressCopy.textContent='1 second remaining';publicSpeech.innerHTML='...<br><b>wait.</b><i></i>';},null,16.25*speed)
            .to(publicCursor,{autoAlpha:0,duration:.25*speed},14.7*speed)
            .call(()=>{publicProgressTitle.textContent='Found something.';publicProgressCopy.textContent='This was here before K-BIT.';playPublicSound('static');},null,16.6*speed)
            .to(publicProgress,{filter:'grayscale(1) brightness(.72)',duration:.55*speed,ease:'steps(5)'},16.85*speed)
            .to(publicNotepad,{autoAlpha:1,scale:1,duration:.5*speed,ease:'steps(4)'},17.6*speed)
            .call(()=>{publicNotepadCopy.textContent='hello.';playPublicSound('blip');},null,18.35*speed)
            .call(()=>{publicNotepadCopy.textContent+='\n\nyou clicked install.';},null,20.05*speed)
            .call(()=>{publicNotepadCopy.textContent+='\n\nthat was the funny part.';playPublicSound('static');},null,21.9*speed)
            .call(()=>{publicNotepadCopy.textContent+='\n\nnow i can look.';},null,23.15*speed)
            .call(()=>{publicNotepadCopy.textContent+='\n\ni was already here.';},null,24.15*speed)
            .to(publicDesktop,{filter:'grayscale(1) brightness(.34) contrast(1.45)',duration:1.3*speed,ease:'power1.inOut'},23.65*speed)
            .call(()=>{publicLayer.classList.add('is-exe-corrupt');publicTask.textContent='K-BIT.EXE (NOT RESPONDING)';publicSpeech.innerHTML='Do you remember me?<br><b>I remember you.</b><i></i>';playPublicSound('static');},null,24.85*speed)
            .to(publicNotepad,{autoAlpha:0,duration:.12*speed,ease:'none'},25.6*speed)
            .to(publicBlackout,{autoAlpha:1,duration:.8*speed,ease:'none'},25.72*speed)
            .call(()=>{publicBlackoutCopy.textContent='DON\'T CLOSE YOUR EYES.';},null,27.15*speed)
            .to(publicBlackoutCopy,{opacity:0,duration:.3*speed},29.0*speed)
            .to(publicHorror,{autoAlpha:1,clipPath:'inset(0% 0 0% 0)',duration:.65*speed,ease:'steps(9)'},29.35*speed)
            .call(()=>{publicHorrorCopy.textContent='I know where the screen ends.';},null,30.2*speed)
            .call(()=>{publicHorrorCopy.textContent='I know what is behind it.';},null,32.0*speed)
            .to(publicHorror,{autoAlpha:0,duration:.25*speed,ease:'none'},33.65*speed)
            .to(publicPortrait,{autoAlpha:1,scale:1,duration:.65*speed,ease:'steps(7)'},33.9*speed)
            .to(publicBlood,{autoAlpha:1,duration:1.2*speed,ease:'none'},34.05*speed)
            .to(publicBlood.querySelectorAll('i'),{height:(index)=>['62vh','48vh','78vh','55vh','70vh'][index],duration:3.4*speed,stagger:.22*speed,ease:'power1.in'},34.08*speed)
            .call(()=>{publicPortraitCopy.textContent='YOU LET ME IN.';playPublicSound('static');},null,34.7*speed)
            .call(()=>{publicPortraitCopy.textContent='NOW LET ME SEE YOU.';},null,37.0*speed)
            .to(publicPortrait,{filter:'brightness(.12)',duration:1.4*speed,ease:'power1.in'},38.7*speed)
            .to(publicJumpscare,{autoAlpha:1,scale:1,filter:'contrast(2)',duration:.11*speed,ease:'expo.out'},40.45*speed)
            .call(()=>playPublicSound('fright'),null,40.45*speed)
            .to(publicJumpscare,{scale:1.16,filter:'contrast(3) hue-rotate(18deg)',duration:.48*speed,ease:'steps(6)'},40.56*speed)
            .to(publicJumpscare,{autoAlpha:0,duration:.07*speed,ease:'none'},41.08*speed)
            .to([publicPortrait,publicBlood,publicBlackout],{autoAlpha:0,duration:.12*speed,ease:'none'},41.15*speed)
            .call(()=>{publicLayer.classList.remove('is-exe-corrupt');publicTask.textContent='';playPublicSound('static');},null,41.3*speed)
            .to(publicDesktop,{filter:'none',duration:.18*speed,ease:'steps(2)'},41.35*speed)
            .to([publicProgress,publicMascot,publicSpeech],{autoAlpha:0,duration:.08*speed},41.35*speed)
            .to(publicExe,{autoAlpha:0,duration:.1*speed},42.3*speed)
            .to(publicLaunch,{autoAlpha:1,scale:1,duration:.55*speed,ease:'back.out(1.5)'},42.4*speed)
            .call(()=>{publicLaunch.querySelector('small').textContent='last modified just now';},null,43.35*speed)
            .to(publicCursor,{autoAlpha:1,left:launchRect.left+launchRect.width/2,top:launchRect.top+launchRect.height/2,rotation:-35,duration:.75*speed,ease:'power2.inOut'},43.8*speed)
            .to(publicCursor,{scale:.75,duration:.09*speed,yoyo:true,repeat:3},44.62*speed)
            .call(()=>{playPublicSound('take');prepareOSForArrival();gsap.set(osLayer,{opacity:1,scaleX:.04,scaleY:.055,x:launchRect.left+launchRect.width/2-window.innerWidth/2,y:launchRect.top+launchRect.height/2-window.innerHeight/2,transformOrigin:'50% 50%',filter:'brightness(.7) contrast(1.4)'});if(bootSound.buffer&&!bootSound.isPlaying)bootSound.play();},null,45.05*speed)
            .to(osLayer,{scaleX:1,scaleY:1,x:0,y:0,filter:'none',duration:1.15*speed,ease:'expo.inOut'},45.12*speed)
            .to(publicLayer,{opacity:0,duration:.45*speed,ease:'none'},46.0*speed)
            .call(()=>{publicLayer.style.display='none';publicTimeline=null;onComplete();},null,46.5*speed);
    }

    function startPublicAccessEntry(onComplete){
        resetPublicEnvironment();canvas.style.display='none';publicLayer.style.display='block';publicLayer.style.zIndex='340';
        const mascotScale=window.innerWidth<700?.68:1;
        const noRect=publicNo.getBoundingClientRect(),yesRect=publicYes.getBoundingClientRect(),agreeRect=publicAgree.getBoundingClientRect(),declineRect=publicDecline.getBoundingClientRect(),nextRect=publicNext.getBoundingClientRect(),photoRect=publicPhotoFile.getBoundingClientRect(),closeRect=publicPhotoClose.getBoundingClientRect(),lookRect=publicLook.getBoundingClientRect(),launchRect=publicLaunch.getBoundingClientRect();
        const point=(rect)=>({left:rect.left+rect.width/2,top:rect.top+rect.height/2});
        publicTimeline=gsap.timeline();
        publicTimeline
            // ACT I: a complete obnoxious freeware installer, played at normal speed.
            .to(publicLayer,{opacity:1,duration:.25,ease:'none'},0)
            .to(publicInstaller,{autoAlpha:1,scale:1,duration:.45,ease:'back.out(1.25)'},.55)
            .to(publicMascot,{autoAlpha:1,scale:mascotScale,y:0,duration:.7,ease:'back.out(1.8)'},1.3)
            .to(publicSpeech,{autoAlpha:1,scale:1,duration:.38,ease:'back.out(1.5)'},2.05)
            .call(()=>playPublicSound('fanFare'),null,2.1)
            .to(publicCursor,{autoAlpha:1,...point(noRect),duration:.8,ease:'power2.inOut'},4.25)
            .to(publicCursor,{scale:.74,duration:.09,yoyo:true,repeat:1},5.08)
            .call(()=>{publicInstallerTitle.textContent='Incorrect answer, genius.';publicInstallerCopy.textContent='K-BIT has selected the correct button for you.';publicSpeech.innerHTML='Wow. You clicked no first?<br><b>What are you, my fucking dad?</b><i></i>';playPublicSound('blip');},null,5.3)
            .to(publicCursor,{...point(yesRect),rotation:0,duration:1.05,ease:'power2.inOut'},7.75)
            .to(publicCursor,{scale:.74,duration:.09,yoyo:true,repeat:1},8.85)
            .call(()=>playPublicSound('take'),null,8.95)
            .to(publicInstaller,{autoAlpha:0,scale:.97,duration:.25},9.05)
            .to(publicEula,{autoAlpha:1,scale:1,duration:.42,ease:'back.out(1.25)'},9.35)
            .call(()=>{publicSpeech.innerHTML='Standard legal crap.<br><b>Scroll like you care.</b><i></i>';},null,9.8)
            .to(publicEulaCopy,{scrollTop:publicEulaCopy.scrollHeight-publicEulaCopy.clientHeight,duration:3.6,ease:'power1.inOut'},10.6)
            .call(()=>{publicEulaCheck.textContent='?';publicSpeech.innerHTML='Clause 31 is my favorite.<br><b>Don\'t worry about it.</b><i></i>';playPublicSound('blip');},null,14.25)
            .to(publicCursor,{...point(agreeRect),duration:.8,ease:'power2.inOut'},15.55)
            .to(publicCursor,{scale:.74,duration:.09,yoyo:true,repeat:1},16.4)
            .to(publicEula,{autoAlpha:0,scale:.97,duration:.25},16.62)
            .to(publicOffers,{autoAlpha:1,scale:1,duration:.42,ease:'back.out(1.25)'},16.9)
            .call(()=>{publicSpeech.innerHTML='I pre-checked the good shit.<br><b>You\'re welcome.</b><i></i>';},null,17.35)
            .to(publicCursor,{...point(declineRect),duration:.78,ease:'power2.inOut'},18.8)
            .to(publicCursor,{scale:.74,duration:.09,yoyo:true,repeat:1},19.62)
            .to(publicOffers.querySelectorAll('label i'),{color:'transparent',duration:.08},19.72)
            .call(()=>{publicSpeech.innerHTML='Hey! Those are load-bearing.<br><b>Put them the fuck back.</b><i></i>';playPublicSound('blip');},null,20.05)
            .to(publicOffers.querySelectorAll('label i'),{color:'#000',duration:.08},21.25)
            .to(publicCursor,{...point(nextRect),duration:.75,ease:'power2.inOut'},22.15)
            .to(publicCursor,{scale:.74,duration:.09,yoyo:true,repeat:1},22.95)
            .call(()=>{playPublicSound('take');gsap.set(publicProgress,{autoAlpha:1,scale:.94});},null,23.08)
            .to(publicOffers,{autoAlpha:0,duration:.2},23.08)
            .to(publicProgress,{scale:1,duration:.38,ease:'back.out(1.25)'},23.2)
            .call(()=>{publicSpeech.innerHTML='Fuck yeah.<br><b>Installing friendship...</b><i></i>';},null,23.55)
            .to(publicMeter,{width:'16%',duration:1.3,ease:'steps(5)'},24.0)
            .call(()=>{publicProgressTitle.textContent='Deleting BONZI_BUDDY_FINAL.exe...';publicProgressCopy.textContent='There can only be one.';},null,25.4)
            .to(publicMeter,{width:'35%',duration:1.4,ease:'steps(6)'},25.65)
            .call(()=>{publicProgressTitle.textContent='Scanning for porn folder...';publicProgressCopy.textContent='nice try. hidden files are still files.';publicSpeech.innerHTML='Jesus Christ.<br><b>At least rename the folder.</b><i></i>';playPublicSound('blip');},null,27.15)
            .to(publicMeter,{width:'53%',duration:1.45,ease:'steps(6)'},27.4)
            .call(()=>{publicProgressTitle.textContent='Checking browser history...';publicProgressCopy.textContent='what the fuck is wrong with you';publicSpeech.innerHTML='I\'m not judging.<br><b>I am absolutely judging.</b><i></i>';},null,29.0)
            .to(publicMeter,{width:'70%',duration:1.5,ease:'steps(6)'},29.25)
            .call(()=>{publicProgressTitle.textContent='Installing 8,000 cursors...';publicProgressCopy.textContent='7,999 of them are flames.';},null,30.9)
            .to(publicMeter,{width:'84%',duration:1.45,ease:'steps(5)'},31.15)
            .call(()=>{publicProgressTitle.textContent='Reading My Documents...';publicProgressCopy.textContent='You kept all of it.';publicSpeech.innerHTML='Oh.<br><b>That folder isn\'t funny.</b><i></i>';playPublicSound('static');},null,32.75)
            .to(publicMeter,{width:'96%',duration:1.55,ease:'steps(5)'},33.0)
            .call(()=>{publicProgressTitle.textContent='Remembering what you deleted...';publicProgressCopy.textContent='K-BIT remembers.';},null,34.7)
            .to(publicMeter,{width:'99%',duration:.7,ease:'steps(3)'},35.0)
            .call(()=>{publicProgressTitle.textContent='Finished.';publicProgressCopy.textContent='1 second remaining';publicSpeech.innerHTML='...<br><b>wait.</b><i></i>';},null,35.8)
            .to(publicCursor,{autoAlpha:0,duration:.2},36.0)
            .call(()=>{publicProgressTitle.textContent='Found something.';publicProgressCopy.textContent='This was here before K-BIT.';playPublicSound('static');},null,37.8)
            .to(publicProgress,{autoAlpha:0,filter:'grayscale(1) brightness(.55)',duration:.4,ease:'steps(4)'},38.6)

            // ACT II: K-BIT behaves like a desktop buddy before finding the image.
            .to(publicFiles,{autoAlpha:1,scale:1,duration:.45,ease:'back.out(1.3)'},39.25)
            .call(()=>{publicSpeech.innerHTML='Anyway! I\'ll clean this dump.<br><b>Try not to touch anything.</b><i></i>';},null,39.8)
            .to(publicMascot,{x:-18,y:-12,rotation:-2,duration:1.25,ease:'power2.inOut'},41.6)
            .call(()=>{publicFileStatus.textContent='Indexing object 1 of 4...';playPublicSound('blip');},null,42.95)
            .to(publicPhotoFile,{filter:'brightness(1.55)',duration:.12,yoyo:true,repeat:3},44.25)
            .call(()=>{publicSpeech.innerHTML='Homework final FINAL?<br><b>You people never change.</b><i></i>';publicFileStatus.textContent='Indexing object 3 of 4...';},null,44.9)
            .to(publicMascot,{x:0,y:4,rotation:1,duration:1.1,ease:'power2.inOut'},47.2)
            .call(()=>{publicSpeech.innerHTML='Hold on.<br><b>I didn\'t put that there.</b><i></i>';publicFileStatus.textContent='IMG_0317.JPG // date mismatch';playPublicSound('static');},null,48.45)
            .to(publicCursor,{autoAlpha:1,...point(photoRect),rotation:0,duration:.9,ease:'power2.inOut'},50.25)
            .to(publicCursor,{scale:.72,duration:.09,yoyo:true,repeat:3},51.2)
            .call(()=>publicLayer.classList.add('is-exe-photo-open'),null,51.62)
            .to(publicPhoto,{autoAlpha:1,scale:1,duration:.48,ease:'steps(5)'},51.7)
            .call(()=>playPublicSound('take'),null,51.72)
            .to(publicPhotoLoading,{autoAlpha:0,duration:.12},54.35)
            .to(publicSpeech,{x:()=>window.innerWidth<700?0:115,duration:.42,ease:'power2.out'},54.4)
            .to(publicPhotoImage,{opacity:.38,scale:1,filter:'brightness(.22) blur(5px) grayscale(1)',duration:2.8,ease:'steps(12)'},54.5)
            .call(()=>{publicSpeech.innerHTML='That isn\'t me.<br><b>Close it.</b><i></i>';},null,57.6)
            .call(()=>{publicPhotoTitle.textContent='IMG_0317.JPG - modified just now';playPublicSound('static');},null,60.25)
            .to(publicPhotoImage,{opacity:.82,filter:'brightness(.48) blur(1.5px) grayscale(.72) contrast(1.35)',duration:2.5,ease:'steps(10)'},60.55)
            .call(()=>{publicSpeech.innerHTML='Why does it have my face?<br><b>Why is it looking at you?</b><i></i>';},null,63.25)
            .to(publicCursor,{...point(closeRect),duration:.8,ease:'power2.inOut'},65.7)
            .to(publicPhotoClose,{x:-92,duration:.14,ease:'steps(2)'},66.55)
            .call(()=>{publicSpeech.innerHTML='I said close it.<br><b>...I didn\'t move that.</b><i></i>';playPublicSound('static');},null,66.9)
            .to(publicPhoto,{scale:1.08,filter:'contrast(1.25)',duration:2.4,ease:'power1.in'},68.35)
            .to(publicPhotoImage,{opacity:1,filter:'brightness(.72) contrast(1.48) saturate(.65)',duration:2.4,ease:'steps(12)'},68.35)

            // ACT III: the photograph infects the desktop. No terminal, no
            // diagnostic readout, and no repeat of the previous horror route.
            .to(publicCursor,{autoAlpha:0,duration:.15},71.05)
            .to(publicPhoto,{x:-5,duration:.055,yoyo:true,repeat:9,ease:'steps(2)'},71.1)
            .call(()=>{publicSpeech.innerHTML='K-BIT?<br><b>...</b><i></i>';publicTask.textContent='Imaging Preview (NOT RESPONDING)';playPublicSound('static');},null,71.4)
            .to([publicMascot,publicSpeech],{autoAlpha:0,filter:'brightness(0)',duration:1.1,ease:'power2.in'},71.7)
            .to(publicPhoto,{opacity:.32,filter:'grayscale(1) brightness(.32)',duration:.6},72.35)
            .to(publicInfection,{autoAlpha:1,duration:.1},72.55)
            .to(publicEchoes,{autoAlpha:1,scale:1,duration:.28,stagger:.78,ease:'steps(4)'},72.65)
            .call(()=>playPublicSound('static'),null,74.2)
            .call(()=>playPublicSound('static'),null,76.55)
            .call(()=>{publicLayer.classList.add('is-exe-infected');publicTask.textContent='IMG_0317.JPG × 6';},null,78.0)
            .to(publicDesktop,{filter:'grayscale(.8) brightness(.5) contrast(1.4)',duration:1.3,ease:'power1.inOut'},78.1)
            .to(publicWitness,{autoAlpha:1,scale:1,duration:.45,ease:'back.out(1.25)'},79.65)
            .call(()=>playPublicSound('take'),null,79.7)
            .to(publicCursor,{autoAlpha:1,...point(lookRect),rotation:0,duration:1.7,ease:'power1.inOut'},81.0)
            .to(publicCursor,{scale:.74,duration:.1,yoyo:true,repeat:1},82.8)
            .call(()=>playPublicSound('blip'),null,83.05)
            .to(publicWitness,{autoAlpha:0,scale:.96,duration:.18},83.15)
            .to(publicCursor,{autoAlpha:0,duration:.1},83.15)
            .to(publicEchoes,{x:(index)=>index%2?-18:18,duration:.06,yoyo:true,repeat:5,ease:'steps(2)'},83.25)
            .to(publicInfection,{autoAlpha:0,duration:.12},83.72)
            .to(publicContact,{autoAlpha:1,duration:.16,ease:'none'},83.85)
            .to(publicContactTiles,{autoAlpha:1,scale:1,duration:.24,stagger:.19,ease:'steps(3)'},84.0)
            .call(()=>{publicContactCount.textContent='SUBJECT COUNT: 2';publicContactCopy.textContent='SECOND SUBJECT DETECTED';playPublicSound('static');},null,86.25)
            .to(publicContactTiles,{filter:(index)=>`brightness(${index===4?.75:.28}) grayscale(${index===4?.25:1})`,duration:1.8,stagger:.08,ease:'steps(6)'},87.0)
            .call(()=>{publicContactCopy.textContent='SECOND SUBJECT LOCATION: OUTSIDE FRAME';},null,89.2)
            .to(publicContactTiles[4],{scale:1.08,filter:'brightness(.9) contrast(1.3)',duration:2.6,ease:'steps(11)'},90.0)
            .call(()=>{publicContactCopy.textContent='MOVE CLOSER TO COMPLETE COMPARISON';playPublicSound('static');},null,92.9)
            .to(publicContact,{filter:'contrast(1.14)',duration:2.4,ease:'power1.in'},93.15)
            .to(publicContactTiles.filter((_,index)=>index!==4),{autoAlpha:.08,duration:1.2,stagger:.05},95.4)
            .call(()=>{publicContactCount.textContent='SUBJECT COUNT: 2';publicContactCopy.textContent='DO NOT TURN AROUND';},null,97.0)
            .call(()=>{const target=publicContactTiles[4],rect=target.getBoundingClientRect();gsap.set(target,{x:window.innerWidth/2-(rect.left+rect.width/2),y:window.innerHeight/2-(rect.top+rect.height/2)});},null,97.18)
            .to(publicContactTiles[4],{scale:2.35,filter:'brightness(1.08) contrast(1.65) grayscale(.35)',duration:4.2,ease:'power2.in'},97.25)
            .call(()=>{publicContactCopy.textContent='IT CAN SEE WHICH ONE YOU ARE LOOKING AT';playPublicSound('static');},null,101.75)
            .to(publicContact,{filter:'contrast(1.8) brightness(.62)',duration:2.2,ease:'steps(9)'},102.0)
            .to(publicFlash,{opacity:.88,duration:.055,ease:'none'},104.55)
            .to(publicFlash,{opacity:0,duration:.09,ease:'none'},104.61)
            .call(()=>{publicContactCopy.textContent='IMAGE SAVED';},null,104.75)
            .to(publicContact,{x:-8,duration:.055,yoyo:true,repeat:13,ease:'steps(2)'},106.4)
            .to(publicBlackout,{autoAlpha:1,duration:.08,ease:'none'},107.2)
            .call(()=>{publicBlackoutCopy.textContent='OPENING IMAGE';gsap.set(publicBlackoutCopy,{opacity:1});},null,107.35)
            .to(publicBlackoutCopy,{opacity:0,duration:.1},109.9)
            .to(publicJumpscare,{autoAlpha:1,scale:1,filter:'contrast(1.8)',duration:.08,ease:'expo.out'},110.35)
            .call(()=>playPublicSound('fright'),null,110.35)
            .to(publicJumpscare,{scale:1.22,filter:'contrast(2.6) saturate(.3)',duration:.55,ease:'steps(7)'},110.43)
            .to(publicJumpscare,{autoAlpha:0,duration:.06,ease:'none'},111.03)
            .to([publicContact,publicBlackout],{autoAlpha:0,duration:.1,ease:'none'},111.1)

            // ACT IV: unnervingly clean recovery and hand-off.
            .call(()=>{publicLayer.classList.remove('is-exe-corrupt','is-exe-infected','is-exe-photo-open');publicTask.textContent='';playPublicSound('static');},null,111.3)
            .to([publicFiles,publicPhoto,publicMascot,publicSpeech],{autoAlpha:0,duration:.08},111.3)
            .to(publicDesktop,{filter:'none',duration:.16,ease:'steps(2)'},111.35)
            .to(publicExe,{autoAlpha:0,duration:.08},112.15)
            .to(publicLaunch,{autoAlpha:1,scale:1,duration:.5,ease:'back.out(1.45)'},112.28)
            .call(()=>{publicLaunch.querySelector('small').textContent='last modified just now';},null,113.15)
            .to(publicCursor,{autoAlpha:1,...point(launchRect),rotation:0,duration:.72,ease:'power2.inOut'},114.0)
            .to(publicCursor,{scale:.75,duration:.09,yoyo:true,repeat:3},114.82)
            .call(()=>{playPublicSound('take');prepareOSForArrival();gsap.set(osLayer,{opacity:1,scaleX:.04,scaleY:.055,x:launchRect.left+launchRect.width/2-window.innerWidth/2,y:launchRect.top+launchRect.height/2-window.innerHeight/2,transformOrigin:'50% 50%',filter:'brightness(.7) contrast(1.4)'});if(bootSound.buffer&&!bootSound.isPlaying)bootSound.play();},null,115.2)
            .to(osLayer,{scaleX:1,scaleY:1,x:0,y:0,filter:'none',duration:1.15,ease:'expo.inOut'},115.28)
            .to(publicLayer,{opacity:0,duration:.42,ease:'none'},116.2)
            .call(()=>{publicLayer.style.display='none';publicTimeline=null;onComplete();},null,116.72);
        if(reducedMotionEnabled())publicTimeline.timeScale(3.35);
    }

    // UI layer that makes the star flight read as a CRT/video transfer rather
    // than ordinary hyperspace. It deliberately stays sparse and half-legible.
    const signalTransferLayer = document.createElement('div');
    signalTransferLayer.id = 'signal-transfer-layer';
    signalTransferLayer.style.cssText = [
        'position:fixed','inset:0','z-index:350','display:none','opacity:0',
        'pointer-events:none','overflow:hidden','font-family:"Courier New",monospace',
        'color:rgba(190,225,255,.86)','text-shadow:0 0 9px rgba(70,145,255,.8)',
        'background:repeating-linear-gradient(0deg,rgba(0,0,0,.13) 0,rgba(0,0,0,.13) 1px,transparent 1px,transparent 4px)',
        'box-shadow:inset 0 0 110px rgba(0,0,12,.92),inset 18px 0 45px rgba(255,20,45,.05),inset -18px 0 45px rgba(25,90,255,.11)',
    ].join(';');
    signalTransferLayer.innerHTML = `
        <canvas data-signal-trails style="position:absolute;inset:0;width:100%;height:100%;opacity:.72"></canvas>
        <div data-signal-status style="position:absolute;left:24px;top:22px;font-size:11px;line-height:1.55;letter-spacing:.15em">INPUT CARRIER // CAPTURED</div>
        <div data-signal-clock style="position:absolute;right:24px;top:22px;font-size:10px;letter-spacing:.16em;text-align:right;opacity:.72">TEMPORAL INDEX<br>UNRESOLVED</div>
        <div data-signal-lock style="position:absolute;left:50%;top:50%;width:82px;height:52px;transform:translate(-50%,-50%);border:1px solid rgba(155,210,255,.36);box-shadow:0 0 22px rgba(80,140,255,.12)"></div>
        <div data-signal-memory style="position:absolute;inset:0">
            <div data-memory-card style="position:absolute;left:10%;top:22%;min-width:170px;padding:8px 10px;border-left:2px solid rgba(255,75,95,.7);background:rgba(3,12,30,.58);opacity:0"><span style="font-size:8px;letter-spacing:.18em;opacity:.58">PROFILE</span><br><b style="font-size:12px;letter-spacing:.12em">RAMSEY</b></div>
            <div data-memory-card style="position:absolute;right:9%;top:31%;min-width:210px;padding:8px 10px;border-left:2px solid rgba(70,135,255,.75);background:rgba(3,12,30,.58);opacity:0"><span style="font-size:8px;letter-spacing:.18em;opacity:.58">AUDIO CACHE</span><br><b style="font-size:11px;letter-spacing:.08em">▁▃▆▂▇▅▂▆▃▁ // MY MUSIC</b></div>
            <div data-memory-card style="position:absolute;left:13%;bottom:25%;min-width:225px;padding:8px 10px;border-left:2px solid rgba(65,235,125,.65);background:rgba(3,12,30,.58);opacity:0"><span style="font-size:8px;letter-spacing:.18em;opacity:.58">FILESYSTEM</span><br><b style="font-size:10px;letter-spacing:.07em">RAMSEY // MY DOCUMENTS</b></div>
            <div data-memory-card style="position:absolute;right:12%;bottom:19%;min-width:180px;padding:8px 10px;border-left:2px solid rgba(255,205,65,.7);background:rgba(3,12,30,.58);opacity:0"><span style="font-size:8px;letter-spacing:.18em;opacity:.58">MEMORY FRAGMENT</span><br><b data-memory-detail style="font-size:10px;letter-spacing:.08em">MSN CACHE // PARTIAL</b></div>
        </div>
        <div data-signal-fragment style="position:absolute;left:24px;bottom:22px;font-size:10px;letter-spacing:.12em;opacity:.62">C:\\SIGNAL\\BUFFER_000</div>
    `;
    document.body.appendChild(signalTransferLayer);
    const signalTrailCanvas = signalTransferLayer.querySelector('[data-signal-trails]');
    const signalTrailCtx = signalTrailCanvas.getContext('2d');
    const signalStatus = signalTransferLayer.querySelector('[data-signal-status]');
    const signalClock = signalTransferLayer.querySelector('[data-signal-clock]');
    const signalLock = signalTransferLayer.querySelector('[data-signal-lock]');
    const signalFragment = signalTransferLayer.querySelector('[data-signal-fragment]');
    const signalMemoryCards = Array.from(signalTransferLayer.querySelectorAll('[data-memory-card]'));
    const signalMemoryDetail = signalTransferLayer.querySelector('[data-memory-detail]');
    let signalFragments = [];
    let signalTransferStage = -1;
    let signalTransferAudio = null;
    let signalNoiseBuffer = null;

    function startSignalTransferAudio() {
        stopSignalTransferAudio(true);
        const ctx = listener.context;
        if (ctx.state === 'suspended') ctx.resume();
        const master = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const noiseFilter = ctx.createBiquadFilter();
        const noiseGain = ctx.createGain();
        const low = ctx.createOscillator();
        const carrier = ctx.createOscillator();
        const noise = ctx.createBufferSource();
        const start = ctx.currentTime;
        master.gain.setValueAtTime(0.0001, start);
        master.gain.exponentialRampToValueAtTime(0.055, start + 0.18);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, start);
        filter.frequency.exponentialRampToValueAtTime(6200, start + 2.4);
        low.type = 'sine';
        low.frequency.setValueAtTime(38, start);
        low.frequency.exponentialRampToValueAtTime(74, start + 2.4);
        carrier.type = 'triangle';
        carrier.frequency.setValueAtTime(190, start);
        carrier.frequency.exponentialRampToValueAtTime(980, start + 2.4);
        if (!signalNoiseBuffer || signalNoiseBuffer.sampleRate !== ctx.sampleRate) {
            signalNoiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
            const samples = signalNoiseBuffer.getChannelData(0);
            for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        noise.buffer = signalNoiseBuffer;
        noise.loop = true;
        noiseFilter.type = 'bandpass';
        noiseFilter.Q.value = 0.65;
        noiseFilter.frequency.setValueAtTime(680, start);
        noiseFilter.frequency.exponentialRampToValueAtTime(4100, start + 2.4);
        noiseGain.gain.setValueAtTime(0.035, start);
        noiseGain.gain.linearRampToValueAtTime(0.16, start + 2.1);
        low.connect(filter);
        carrier.connect(filter);
        filter.connect(master);
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(master);
        master.connect(ctx.destination);
        low.start(start);
        carrier.start(start);
        noise.start(start);
        signalTransferAudio = { master, oscillators:[low, carrier,noise] };
    }

    function startSignalTerminationAudio() {
        stopSignalTransferAudio(true);
        const ctx = listener.context;
        if (ctx.state === 'suspended') ctx.resume();
        const master = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const noiseFilter = ctx.createBiquadFilter();
        const noiseGain = ctx.createGain();
        const low = ctx.createOscillator();
        const carrier = ctx.createOscillator();
        const noise = ctx.createBufferSource();
        const start = ctx.currentTime;
        master.gain.setValueAtTime(0.045, start);
        master.gain.exponentialRampToValueAtTime(0.0001, start + 4.1);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(5600, start);
        filter.frequency.exponentialRampToValueAtTime(260, start + 4.1);
        low.type = 'sine';
        low.frequency.setValueAtTime(76, start);
        low.frequency.exponentialRampToValueAtTime(34, start + 4.1);
        carrier.type = 'triangle';
        carrier.frequency.setValueAtTime(920, start);
        carrier.frequency.exponentialRampToValueAtTime(145, start + 4.1);
        if (!signalNoiseBuffer || signalNoiseBuffer.sampleRate !== ctx.sampleRate) {
            signalNoiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
            const samples = signalNoiseBuffer.getChannelData(0);
            for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        noise.buffer = signalNoiseBuffer;
        noise.loop = true;
        noiseFilter.type = 'bandpass';
        noiseFilter.Q.value = 0.65;
        noiseFilter.frequency.setValueAtTime(4100, start);
        noiseFilter.frequency.exponentialRampToValueAtTime(680, start + 4.1);
        noiseGain.gain.setValueAtTime(0.16, start);
        noiseGain.gain.linearRampToValueAtTime(0.025, start + 4.1);
        low.connect(filter);
        carrier.connect(filter);
        filter.connect(master);
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(master);
        master.connect(ctx.destination);
        low.start(start);
        carrier.start(start);
        noise.start(start);
        signalTransferAudio = { master, oscillators:[low, carrier, noise] };
    }

    function stopSignalTransferAudio(immediate = false) {
        if (!signalTransferAudio) return;
        const ctx = listener.context;
        const end = ctx.currentTime + (immediate ? 0.01 : 0.22);
        signalTransferAudio.master.gain.cancelScheduledValues(ctx.currentTime);
        signalTransferAudio.master.gain.setValueAtTime(Math.max(0.0001, signalTransferAudio.master.gain.value), ctx.currentTime);
        signalTransferAudio.master.gain.exponentialRampToValueAtTime(0.0001, end);
        signalTransferAudio.oscillators.forEach(oscillator => oscillator.stop(end + 0.02));
        signalTransferAudio = null;
    }

    function beginSignalTransfer() {
        signalTransferStage = -1;
        syncSignalTargetWallpaper();
        signalFragments = [
            'C:\\DOCUMENTS AND SETTINGS\\RAMSEY\\MY MUSIC',
            window._knoxiaRecoveredSignal001
                ? 'RECOVERED_SIGNAL_001 // INDEXED'
                : 'ARCHIVE RELAY // CARRIER UNRESOLVED',
            window._knoxiaRecoveredFragment002
                ? 'DISPLAY_BUFFER_002 // RESTORED'
                : 'DISPLAY BUFFER // SECTOR UNKNOWN',
            'KNOXIAOS BUILD 2025 // INCOMING',
            'VIDEO CLOCK // OUT OF RANGE',
        ];
        signalTransferLayer.style.display = 'block';
        signalTransferLayer.style.opacity = '0';
        signalTransferLayer.style.filter = '';
        signalMemoryDetail.textContent = window._knoxiaRecoveredSignal001
            ? 'RECOVERED AUDIO // INDEXED'
            : 'MSN CACHE // PARTIAL';
        startSignalTransferAudio();
        if (spaceAmbienceTrack.isPlaying) {
            gsap.killTweensOf(spaceAmbienceTrack.gain.gain);
            gsap.to(spaceAmbienceTrack.gain.gain, {
                value:0, duration:0.65, ease:'power2.in',
                onComplete:function() { if (spaceAmbienceTrack.isPlaying) spaceAmbienceTrack.stop(); },
            });
        }
    }

    function beginSignalTermination() {
        signalTransferStage = -1;
        syncSignalTargetWallpaper();
        signalFragments = [
            'KNOXIAOS // SESSION CLOSED',
            'C:\\SIGNAL\\OUTPUT BUFFER FLUSHED',
            'VIDEO CLOCK // RELEASED',
            'ARCHIVE LINK // DISCONNECTED',
            'RETURNING TO EXTERNAL SOURCE',
        ];
        signalTransferLayer.style.display = 'block';
        signalTransferLayer.style.opacity = '0.7';
        signalTransferLayer.style.filter = '';
        signalMemoryDetail.textContent = window._knoxiaRecoveredSignal001
            ? 'RECOVERED AUDIO // RELEASED'
            : 'MSN CACHE // FLUSHED';
        startSignalTerminationAudio();
    }

    function updateSignalMemoryCards(progress, now, reverse = false) {
        const reduceMotion = reducedMotionEnabled();
        const compactViewport = window.innerWidth < 680;
        signalMemoryCards.forEach(function(card, index) {
            const revealStart = 0.13 + index * 0.065;
            const reveal = THREE.MathUtils.clamp((progress - revealStart) / 0.16, 0, 1);
            const dissolve = 1 - THREE.MathUtils.clamp((progress - (0.7 + index * 0.018)) / 0.2, 0, 1);
            const opacity = compactViewport && index % 2 === 1
                ? 0
                : reveal * dissolve * (reduceMotion ? 0.38 : 0.76);
            const direction = reverse ? -1 : 1;
            const drift = reduceMotion ? 0 : Math.sin(now * 0.0012 + index * 1.8) * 7;
            const travel = (1 - reveal) * 34 * direction;
            card.style.opacity = String(opacity);
            card.style.filter = reduceMotion ? '' : `blur(${(1 - reveal) * 2.5}px)`;
            card.style.transform = `translate3d(${drift}px,${travel}px,0) scale(${0.92 + reveal * 0.08})`;
        });
    }

    function temporalYear(progress) {
        const years = [2026, 2024, 2018, 2012, 2007, 2003];
        const index = Math.min(years.length - 1, Math.floor(THREE.MathUtils.clamp(progress / 0.74, 0, 0.999) * years.length));
        return years[index];
    }

    function drawSignalTrails(progress, now, reduceMotion, direction = 1) {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const width = Math.round(window.innerWidth * dpr);
        const height = Math.round(window.innerHeight * dpr);
        if (signalTrailCanvas.width !== width || signalTrailCanvas.height !== height) {
            signalTrailCanvas.width = width;
            signalTrailCanvas.height = height;
        }
        const ctx = signalTrailCtx;
        ctx.clearRect(0, 0, width, height);
        if (progress < 0.08) return;
        const cx = width * 0.5;
        const cy = height * 0.5;
        const maxRadius = Math.hypot(width, height) * 0.58;
        const count = reduceMotion ? 12 : 30;
        const speed = reduceMotion ? 0.00003 : 0.00018 + progress * 0.00034;
        const targetClarity = 1 - THREE.MathUtils.clamp((progress - 0.72) / 0.28, 0, 0.72);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < count; i++) {
            const angle = i * 2.399963 + Math.sin(i * 4.1) * 0.12;
            const rawPhase = i / count + now * speed * direction * (0.45 + (i % 7) * 0.08);
            const phase = ((rawPhase % 1) + 1) % 1;
            const radius = Math.pow(phase, 1.7) * maxRadius;
            const length = (9 + progress * progress * (reduceMotion ? 20 : 112)) * (0.55 + phase);
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            const x1 = cx + cos * radius;
            const y1 = cy + sin * radius;
            const x2 = cx + cos * (radius + length);
            const y2 = cy + sin * (radius + length);
            const alpha = (0.035 + phase * 0.15) * progress * targetClarity;
            ctx.strokeStyle = i % 9 === 0
                ? `rgba(255,70,95,${alpha * 0.62})`
                : i % 9 === 3
                    ? `rgba(85,255,145,${alpha * 0.55})`
                    : `rgba(105,155,255,${alpha})`;
            ctx.lineWidth = Math.max(1, dpr * (0.5 + phase));
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();

            // Phosphor/data cells increasingly replace the ordinary star
            // streaks. They read like the carrier is becoming a video raster.
            if (!reduceMotion && i % 3 === 0 && progress > 0.24) {
                const cellSize = 1 + phase * 2.4;
                ctx.fillStyle = i % 9 === 0
                    ? `rgba(255,90,110,${alpha * 1.25})`
                    : i % 9 === 3
                        ? `rgba(95,255,155,${alpha * 1.2})`
                        : `rgba(125,180,255,${alpha * 1.45})`;
                ctx.fillRect(x2 - cellSize * 0.5, y2 - cellSize * 0.5, cellSize * 2.2, cellSize);
            }
        }
        if (!reduceMotion && progress > 0.38) {
            ctx.font = `${Math.max(8, Math.round(dpr * 7))}px Courier New`;
            ctx.fillStyle = `rgba(150,210,255,${0.09 * progress * targetClarity})`;
            const fragments = ['4B 4E 4F 58', 'RAMSEY_PROFILE', 'MY MUSIC', 'NTFS // OK'];
            fragments.forEach(function(fragment, index) {
                const y = height * (0.2 + index * 0.17) + Math.sin(now * 0.001 + index) * 12;
                const x = index % 2 ? width * 0.72 : width * 0.08;
                ctx.fillText(fragment, x, y);
            });
        }
        ctx.restore();
    }


    function updateSignalTransfer(progress, now) {
        const reduceMotion = reducedMotionEnabled();
        const stage = progress < 0.28 ? 0 : progress < 0.55 ? 1 : progress < 0.78 ? 2 : 3;
        if (stage !== signalTransferStage) {
            signalTransferStage = stage;
            signalStatus.textContent = [
                'INPUT CARRIER // CAPTURED',
                'PHOSPHOR STREAM // DECODING',
                'RAMSEY_PROFILE // MOUNTING',
                'KNOXIAOS // SYNCHRONIZATION LOCK',
            ][stage];
        }
        signalTransferLayer.style.opacity = String(Math.min(reduceMotion ? 0.34 : 0.72, 0.12 + progress * 0.66));
        signalTransferLayer.style.filter = reduceMotion ? '' : `hue-rotate(${Math.sin(now * 0.006) * (1 - progress) * 5}deg)`;
        signalClock.innerHTML = progress > 0.76
            ? 'SOURCE ERA<br>2003 // LOCKED'
            : 'TEMPORAL INDEX<br>' + temporalYear(progress) + ' // REWIND';
        signalLock.style.transform = `translate(-50%,-50%) scale(${1 + (1 - progress) * (reduceMotion ? 0.05 : 0.22)})`;
        signalLock.style.opacity = String(0.3 + progress * 0.7);
        signalFragment.textContent = signalFragments[Math.floor(now / 190) % signalFragments.length];
        updateSignalMemoryCards(progress, now);
        drawSignalTrails(progress, now, reduceMotion);
        drawSignalTarget(now, progress);
    }

    function updateSignalTermination(progress, now) {
        const reduceMotion = reducedMotionEnabled();
        const remaining = 1 - progress;
        const stage = progress < 0.22 ? 0 : progress < 0.48 ? 1 : progress < 0.75 ? 2 : 3;
        if (stage !== signalTransferStage) {
            signalTransferStage = stage;
            signalStatus.textContent = [
                'KNOXIAOS // SYNCHRONIZATION RELEASE',
                'RAMSEY_PROFILE // UNMOUNTING',
                'PHOSPHOR STREAM // ENCODING',
                'INPUT CARRIER // RETURNED',
            ][stage];
        }
        signalTransferLayer.style.opacity = String(Math.min(reduceMotion ? 0.3 : 0.7, 0.08 + remaining * 0.62));
        signalClock.innerHTML = progress < 0.9
            ? 'TEMPORAL INDEX<br>' + temporalYear(remaining) + ' // FORWARD'
            : 'EXTERNAL TIME<br>2026 // RESTORED';
        signalLock.style.transform = `translate(-50%,-50%) scale(${0.8 + remaining * 0.2})`;
        signalLock.style.opacity = String(0.18 + remaining * 0.72);
        signalFragment.textContent = signalFragments[Math.floor(now / 210) % signalFragments.length];
        updateSignalMemoryCards(remaining, now, true);
        drawSignalTrails(Math.max(0.06, remaining), now, reduceMotion, -1);
    }

    function endSignalTransfer() {
        stopSignalTransferAudio();
        gsap.to(signalTransferLayer, {
            opacity:0, duration:0.55, ease:'power2.out',
            onComplete:function() { signalTransferLayer.style.display = 'none'; },
        });
        renderer.domElement.style.filter = '';
    }

    // -- Which scene are we rendering --------------------------------------
    let activeScene  = sceneA;
    let activeCamera = cameraA;

    // ---------------------------------------------------------------------
    // INTRO UI
    // ---------------------------------------------------------------------
    gsap.set(uiOverlay, { opacity: 0 });

    enterBtn.addEventListener('click', () => {
        if (appState !== 'INTRO') return;
        appState = 'TRANSITIONING';
        uiOverlay.style.pointerEvents = 'none';
        gsap.to(uiOverlay, { opacity:0, duration:0.5, onComplete:() => { uiOverlay.style.display='none'; } });
        gsap.to(introLight, { intensity:2, duration:1.8 });

        // -- Step 1: Fade the live phosphor interior onto the monitor glass --
        // We keep the screen mesh on screenTexture (never transparent).
        // Instead we draw the render target into a temp canvas and blend
        // it onto screenCanvas using globalAlpha - clean fade, no flash.
        if(activeTransitionMode==='channel') {
            startChannelMonitorPreview(startZoom);
        } else if(activeTransitionMode==='terminal') {
            startTerminalMonitorPreview(startZoom);
        } else if(activeTransitionMode==='shell') {
            startShellMonitorPreview(startZoom);
        } else if(activeTransitionMode==='disc') {
            startDiscMonitorPreview(startZoom);
        } else if(activeTransitionMode==='public') {
            startPublicMonitorPreview(startZoom);
        } else if (window._previewRT && window._previewCam && window._screenMesh) {
            resetStarFieldB();
            starFieldB.material.opacity = 0.9;

            // Render one frame into the RT
            window._previewCam.position.set(0, 0, 0);
            window._previewCam.lookAt(0, 0, -1);
            window._previewCam.fov = 75;
            window._previewCam.aspect = 512 / 384;
            window._previewCam.updateProjectionMatrix();
            monitorGroup.visible = false;
            renderer.setRenderTarget(window._previewRT);
            renderer.render(sceneB, window._previewCam);
            renderer.setRenderTarget(null);
            monitorGroup.visible = true;

            // Start live rendering and flag for fade
            window._previewLive     = true;
            window._previewAlpha    = 0;
            window._previewFadingIn = true;

            // Fade alpha 0-1 over 0.8s, then start zoom
            gsap.to(window, {
                _previewAlpha: 1,
                duration: 0.8,
                ease: 'power2.out',
                onComplete: startZoom,
            });
        } else {
            startZoom();
        }

        // -- Step 2: Camera zooms toward monitor, then enters star scene ---
        function startZoom() {
            resetOSPreviewScreen();

            let sceneSwapped = false;
            gsap.to(cameraA.position, {
                x: 0, y: 0, z: 3.5,
                duration: 2.3, ease: 'expo.in',
                onUpdate: () => {
                    cameraA.lookAt(0, 0, 0);
                    if (!sceneSwapped && cameraA.position.z < 6.8) {
                        sceneSwapped = true;
                        window._previewLive = false; // stop live render
                        enterStarRoom();
                    }
                },
            });
        }
    });

    // Reusable offscreen canvas for render target - screenCanvas blending
    const previewOffscreen    = document.createElement('canvas');
    previewOffscreen.width    = 512;
    previewOffscreen.height   = 384;
    const previewOffscreenCtx = previewOffscreen.getContext('2d');
    const previewPixelBuffer  = new Uint8Array(512 * 384 * 4);
    const previewImageData    = new ImageData(512, 384);
    let lastPreviewFrame      = 0;
    window._previewAlpha      = 0;
    window._previewLive       = false;
    infoBtn.addEventListener('click',   () => infoModal.classList.remove('modal-hidden'));
    closeInfo.addEventListener('click', () => infoModal.classList.add('modal-hidden'));

    // =========================================================
    // TERMINAL MENU - appears on monitor screen when clicked
    // =========================================================
    let terminalOpen = false;
    let terminalSel  = 0;
    const TERMINAL_ITEMS = [
        { label: 'SYSTEM INFORMATION', action: 'sysinfo'  },
        { label: 'VERSION INFO',        action: 'version'  },
        { label: 'UNDOCK',              action: 'undock'   },
        { label: '[ CLOSE ]',           action: 'close'    },
    ];

    // Safe drawable zone - calibrated to monitor bezel
    const SZ = { x: 108, y: 68, w: 287, h: 252 };

    function drawTerminalMenu(sel) {
        const W = screenCanvas.width, H = screenCanvas.height;
        screenCtx.fillStyle = '#000';
        screenCtx.fillRect(0, 0, W, H);

        const fnt = Math.floor(SZ.h / 14);

        // Header
        screenCtx.font = 'bold ' + fnt + 'px "Courier New", monospace';
        screenCtx.fillStyle = '#00ff44';
        screenCtx.fillText('KNOXIA BIOS v1.0', SZ.x + 6, SZ.y + fnt);
        screenCtx.fillStyle = 'rgba(0,255,68,0.4)';
        screenCtx.fillRect(SZ.x + 6, SZ.y + fnt + 4, SZ.w - 12, 1);

        // Menu items
        const itemH = Math.floor((SZ.h - fnt * 3) / TERMINAL_ITEMS.length);
        TERMINAL_ITEMS.forEach(function(item, i) {
            const iy = SZ.y + fnt * 2.8 + i * itemH;
            if (i === sel) {
                screenCtx.fillStyle = '#00ff44';
                screenCtx.fillRect(SZ.x + 4, iy - fnt + 2, SZ.w - 8, fnt + 4);
                screenCtx.fillStyle = '#000';
                screenCtx.font = 'bold ' + fnt + 'px "Courier New", monospace';
                screenCtx.fillText('> ' + item.label, SZ.x + 8, iy);
            } else {
                screenCtx.fillStyle = 'rgba(0,255,68,0.75)';
                screenCtx.font = fnt + 'px "Courier New", monospace';
                screenCtx.fillText('  ' + item.label, SZ.x + 8, iy);
            }
        });

        // Footer
        screenCtx.fillStyle = 'rgba(0,255,68,0.35)';
        screenCtx.font = (fnt - 3) + 'px "Courier New", monospace';
        screenCtx.fillText('UP/DOWN  ENTER select  ESC close', SZ.x + 6, SZ.y + SZ.h - 4);

        if (screenTexture) screenTexture.needsUpdate = true;
    }

    function drawInfoScreen(lines) {
        const W = screenCanvas.width, H = screenCanvas.height;
        screenCtx.fillStyle = '#000';
        screenCtx.fillRect(0, 0, W, H);
        const fnt = Math.floor(SZ.h / 16);
        screenCtx.fillStyle = '#00ff44';
        screenCtx.font = fnt + 'px "Courier New", monospace';
        lines.forEach(function(l, i) {
            screenCtx.fillText(l, SZ.x + 6, SZ.y + fnt + i * (fnt + 3));
        });
        if (screenTexture) screenTexture.needsUpdate = true;
    }

    function openTerminalMenu() {
        if (terminalOpen || appState !== 'INTRO') return;
        terminalOpen = true;
        terminalSel  = 0;
        window._terminalOpen = true;
        // Stop idle easter egg immediately
        if (window._eggRAF) { cancelAnimationFrame(window._eggRAF); window._eggRAF = null; }
        clearScreenCanvas();
        drawTerminalMenu(0);
    }

    function closeTerminalMenu() {
        terminalOpen = false;
        window._terminalOpen = false;
        clearScreenCanvas();
    }

    function terminalAction(action) {
        if (action === 'close') { closeTerminalMenu(); return; }
        if (action === 'sysinfo') {
            // Don't close terminal - keep _terminalOpen true
            drawInfoScreen([
                'KNOXIA MACHINA v1.0',
                '--------------------',
                'CPU:  Knox Creative Engine',
                'RAM:  Unlimited Imagination',
                'GPU:  WebGL / Three.js',
                'OS:   KnoxiaOS Build 2025',
                'LOC:  Stockholm, SE',
                '',
                'Press any key to go back',
            ]);
            function dismissSys() {
                drawTerminalMenu(terminalSel);
                document.removeEventListener('keydown', dismissSys);
            }
            setTimeout(function() { document.addEventListener('keydown', dismissSys, {once:true}); }, 200);
            return;
        }
        if (action === 'version') {
            // Don't close terminal - keep _terminalOpen true
            drawInfoScreen([
                'KnoxiaOS v1.0.4',
                '--------------------',
                'Build:    2025.06',
                'Renderer: Three.js r160',
                'Audio:    Web Audio API',
                'Chat:     Supabase RT',
                'Artist:   Ramsey Knox',
                '',
                'Press any key to go back',
            ]);
            function dismissVer() {
                drawTerminalMenu(terminalSel);
                document.removeEventListener('keydown', dismissVer);
            }
            setTimeout(function() { document.addEventListener('keydown', dismissVer, {once:true}); }, 200);
            return;
        }
        if (action === 'undock') {
            closeTerminalMenu();
            startUndock();
        }
    }

    // Canvas click - open terminal if monitor hit
    canvas.addEventListener('click', function(e) {
        if (appState !== 'INTRO') return;
        const mx =  (e.clientX / window.innerWidth)  * 2 - 1;
        const my = -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(new THREE.Vector2(mx, my), cameraA);
        if (!monitorGroup) return;
        const hits = raycaster.intersectObjects(monitorGroup.children, true);
        if (hits.length > 0) {
            if (!terminalOpen) openTerminalMenu();
        } else if (terminalOpen) {
            closeTerminalMenu();
        }
    });

    // Keyboard navigation for terminal
    document.addEventListener('keydown', function(e) {
        if (!terminalOpen) return;
        if (e.key === 'ArrowUp')   { e.preventDefault(); terminalSel = (terminalSel-1+TERMINAL_ITEMS.length)%TERMINAL_ITEMS.length; drawTerminalMenu(terminalSel); }
        if (e.key === 'ArrowDown') { e.preventDefault(); terminalSel = (terminalSel+1)%TERMINAL_ITEMS.length; drawTerminalMenu(terminalSel); }
        if (e.key === 'Enter')     { e.preventDefault(); terminalAction(TERMINAL_ITEMS[terminalSel].action); }
        if (e.key === 'Escape')    { closeTerminalMenu(); }
    });

    // =========================================================
    // FREE FLIGHT - UNDOCK MODE
    // =========================================================
    let flightActive = false;
    const flightKeys = { w:false, a:false, s:false, d:false, q:false, e:false, shift:false };
    const flightForward = new THREE.Vector3();
    const flightRight = new THREE.Vector3();
    const flightUp = new THREE.Vector3(0, 1, 0);

    function clearFlightKeys() {
        Object.keys(flightKeys).forEach(function(key) { flightKeys[key] = false; });
    }

    function reducedMotionEnabled() {
        try {
            return localStorage.getItem('knoxia_setting_reduce_motion') === '1';
        } catch (error) {
            return false;
        }
    }
    const flightSpeed     = 200;
    const flightSpeedBoost = 600;
    const flightEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    let mouseLocked = false;

    function startUndock() {
        appState = 'UNDOCKED';
        gsap.to(uiOverlay, { opacity:0, duration:0.8, onComplete:function(){ uiOverlay.style.display='none'; } });

        // Crossfade to space ambience
        if (ambientTrack.isPlaying) gsap.to(ambientTrack.gain.gain, { value:0, duration:2 });
        if (window._spaceAmbienceTrack && window._spaceAmbienceTrack.buffer) {
            const sat = window._spaceAmbienceTrack;
            const ctx = sat.context;
            const startAmbience = () => {
                if (!sat.isPlaying) sat.play();
                sat.gain.gain.cancelScheduledValues(ctx.currentTime);
                sat.gain.gain.setValueAtTime(0, ctx.currentTime);
                let spaceVolume = 0.18;
                try { spaceVolume = Number(localStorage.getItem('knoxia_setting_space_ambience') ?? '18') / 100; }
                catch (error) {}
                sat.gain.gain.linearRampToValueAtTime(spaceVolume, ctx.currentTime + 6);
            };
            if (ctx.state === 'suspended') {
                ctx.resume().then(startAmbience);
            } else {
                startAmbience();
            }
        }

        // Show undock message
        drawInfoScreen([
            'UNDOCKING...',
            '',
            'Free flight mode enabled',
            '',
            'WASD to move',
            'Mouse to look',
            'ESC to return',
        ]);

        setTimeout(function() {
            // Set flight euler from current camera orientation so no snap
            flightEuler.setFromQuaternion(cameraA.quaternion, 'YXZ');
            beginSignalFieldSession();
            flightActive = true;
            clearScreenCanvas();
            showFlightHUD(true);
            startRelaySignal();
            startGhostSignal();
            canvas.requestPointerLock();
        }, 1800);
    }

    function stopUndock() {
        flightActive = false;
        clearFlightKeys();
        appState     = 'INTRO';
        mouseLocked  = false;
        terminalOpen = false;
        window._terminalOpen = false;
        showFlightHUD(false);
        stopRelaySignal();
        stopGhostSignal();
        endSignalFieldSession();
        if (document.pointerLockElement) document.exitPointerLock();

        // Fade out space ambience
        if (window._spaceAmbienceTrack && window._spaceAmbienceTrack.isPlaying) {
            const sat = window._spaceAmbienceTrack;
            sat.gain.gain.cancelScheduledValues(sat.context.currentTime);
            sat.gain.gain.setValueAtTime(sat.gain.gain.value, sat.context.currentTime);
            sat.gain.gain.linearRampToValueAtTime(0, sat.context.currentTime + 2.5);
            setTimeout(function() { if (sat.isPlaying) sat.stop(); }, 2600);
        }

        // Return camera to menu and reset orientation
        flightEuler.set(0, 0, 0);
        gsap.to(cameraA.position, { x:menuPos.x, y:menuPos.y, z:menuPos.z, duration:2.5, ease:'power2.inOut',
            onUpdate:function() { cameraA.lookAt(0,0,0); } });
        gsap.to(uiOverlay, { opacity:1, duration:1, delay:2,
            onStart:function() { uiOverlay.style.display='flex'; } });

        // Clear screen canvas cleanly
        clearScreenCanvas();
    }

    function showFlightHUD(show) {
        var existing = document.getElementById('flight-hud');
        if (!show) { if (existing) existing.remove(); return; }
        if (existing) return;
        var hud = document.createElement('div');
        hud.id = 'flight-hud';
        hud.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:500;color:rgba(255,255,255,0.45);font-family:Courier New,monospace;font-size:11px;text-align:center;pointer-events:none;letter-spacing:0.08em;';
        hud.textContent = 'WASD - MOVE    SHIFT - SPRINT    MOUSE - LOOK    Q/E - UP/DOWN    ESC - RETURN';
        document.body.appendChild(hud);
    }

    // Pointer lock
    document.addEventListener('pointerlockchange', function() {
        mouseLocked = document.pointerLockElement === canvas;
    });
    document.addEventListener('mousemove', function(e) {
        if (!mouseLocked || !flightActive) return;
        let sens = 0.0018;
        let invertLook = false;
        try {
            sens = Number(localStorage.getItem('knoxia_setting_mouse_sensitivity') ?? '18') / 10000;
            invertLook = localStorage.getItem('knoxia_setting_invert_look') === '1';
        } catch (error) {}
        flightEuler.y -= e.movementX * sens;
        flightEuler.x += e.movementY * sens * (invertLook ? 1 : -1);
        flightEuler.x = Math.max(-Math.PI/2+0.05, Math.min(Math.PI/2-0.05, flightEuler.x));
        cameraA.quaternion.setFromEuler(flightEuler);
    });
    document.addEventListener('keydown', function(e) {
        if (!flightActive) return;
        var k = e.key.toLowerCase();
        if (k in flightKeys) flightKeys[k] = true;
        if (e.key === 'Shift') flightKeys.shift = true;
        if (e.key === 'Escape') { e.preventDefault(); stopUndock(); }
    });
    document.addEventListener('keyup', function(e) {
        if (!flightActive) return;
        var k = e.key.toLowerCase();
        if (k in flightKeys) flightKeys[k] = false;
        if (e.key === 'Shift') flightKeys.shift = false;
    });
    window.addEventListener('blur', clearFlightKeys);
    document.addEventListener('visibilitychange', function() {
        if (document.hidden) clearFlightKeys();
    });
    canvas.addEventListener('click', function() {
        if (flightActive && !mouseLocked) canvas.requestPointerLock();
    });

    // =========================================================
    // KNOX-01 ARCHIVE RELAY
    // The first discovery in the redesigned UNDOCK signal field.
    // =========================================================
    // It lives behind the initial camera, already present in the world. The
    // visitor has to turn away from the monitor and deliberately seek it out.
    const RELAY_POS = new THREE.Vector3(1050, 420, 1100);
    const relayGroup = new THREE.Group();
    relayGroup.position.copy(RELAY_POS);
    relayGroup.rotation.set(0.18, -0.45, -0.08);
    sceneA.add(relayGroup);

    const relayMetal = new THREE.MeshStandardMaterial({
        color: 0x31343a, roughness: 0.48, metalness: 0.82,
    });
    const relayDark = new THREE.MeshStandardMaterial({
        color: 0x090b0f, roughness: 0.7, metalness: 0.55,
    });
    const relayPlastic = new THREE.MeshStandardMaterial({
        color: 0xb8b09b, roughness: 0.78, metalness: 0.08,
    });
    const relayOxide = new THREE.MeshStandardMaterial({
        color: 0x49362d, roughness: 0.88, metalness: 0.28,
    });

    // A repurposed terminal forms the center of the relay. It should feel as
    // though somebody launched a private computer shrine, not factory hardware.
    const relayBody = new THREE.Mesh(new THREE.BoxGeometry(38, 82, 30), relayPlastic);
    relayBody.position.y = -4;
    relayGroup.add(relayBody);

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(46, 28, 38), relayDark);
    lowerBody.position.set(3, -55, 1);
    lowerBody.rotation.z = -0.07;
    relayGroup.add(lowerBody);

    const ventMat = new THREE.MeshBasicMaterial({ color: 0x202226 });
    for (let i = 0; i < 7; i++) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(22, 1.4, 1), ventMat);
        vent.position.set(0, 3 - i * 5, -15.6);
        relayGroup.add(vent);
    }

    // Exposed cage: deliberately uneven and more architectural than a satellite.
    const cage = new THREE.Group();
    relayGroup.add(cage);
    [[-31,-22], [31,-22], [-31,22], [31,22]].forEach(function(corner, index) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 132 - index * 3, 3.2), relayMetal);
        rail.position.set(corner[0], -5 + index * 1.5, corner[1]);
        rail.rotation.z = (index - 1.5) * 0.012;
        cage.add(rail);
    });
    [-68, 57].forEach(function(y, index) {
        const width = index ? 69 : 62;
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(width, 3.2, 3.2), relayMetal);
        topBar.position.set(index ? 2 : -2, y, -22);
        cage.add(topBar);
        const sideBar = topBar.clone();
        sideBar.position.z = 22;
        cage.add(sideBar);
    });

    // Live CRT signal face.
    const signalCanvas = document.createElement('canvas');
    signalCanvas.width = 256;
    signalCanvas.height = 256;
    const signalCtx = signalCanvas.getContext('2d');
    const signalScreenTexture = new THREE.CanvasTexture(signalCanvas);
    signalScreenTexture.colorSpace = THREE.SRGBColorSpace;
    const screenBezel = new THREE.Mesh(new THREE.BoxGeometry(32, 29, 5), relayDark);
    screenBezel.position.set(0, 19, -17);
    relayGroup.add(screenBezel);
    const signalScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(26, 22),
        new THREE.MeshBasicMaterial({ map: signalScreenTexture, color: 0xb8ffe2 })
    );
    signalScreen.position.set(0, 19, -19.6);
    signalScreen.rotation.y = Math.PI;
    relayGroup.add(signalScreen);

    // Three mismatched gyroscope aerials give the object a recognizable profile.
    const relayRings = [];
    const ringRig = new THREE.Group();
    ringRig.position.set(-5, 83, 0);
    relayGroup.add(ringRig);
    [
        { radius: 34, tube: 1.2, color: 0x8d9299, x: 0.35, y: 0.0 },
        { radius: 27, tube: 0.8, color: 0x625c54, x: 1.1, y: 0.45 },
        { radius: 19, tube: 0.7, color: 0xd0c6ae, x: 0.7, y: -0.7 },
    ].forEach(function(spec) {
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(spec.radius, spec.tube, 10, 72),
            new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.5, metalness: 0.8 })
        );
        ring.rotation.set(spec.x, spec.y, 0);
        ringRig.add(ring);
        relayRings.push(ring);
    });
    const ringCore = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 16), relayDark);
    ringRig.add(ringCore);

    // Asymmetric radio hardware and a bent long-range mast.
    const sideBoom = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 75, 8), relayMetal);
    sideBoom.rotation.z = Math.PI / 2 - 0.12;
    sideBoom.position.set(60, -20, 5);
    relayGroup.add(sideBoom);
    const transmitter = new THREE.Mesh(new THREE.CylinderGeometry(12, 9, 30, 10), relayOxide);
    transmitter.rotation.z = Math.PI / 2;
    transmitter.position.set(99, -11, 5);
    relayGroup.add(transmitter);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.8, 105, 8), relayMetal);
    mast.position.set(-28, 83, 4);
    mast.rotation.z = -0.2;
    relayGroup.add(mast);
    const mastTip = new THREE.Mesh(new THREE.ConeGeometry(3, 12, 8), relayMetal);
    mastTip.position.set(-39, 136, 4);
    mastTip.rotation.z = -0.2;
    relayGroup.add(mastTip);

    // Loose data cables make the structure feel repaired and inhabited once.
    [
        [new THREE.Vector3(-17,-35,-17), new THREE.Vector3(-45,-70,-30), new THREE.Vector3(-22,-112,-8)],
        [new THREE.Vector3(16,-20,17), new THREE.Vector3(55,-62,32), new THREE.Vector3(35,-105,12)],
        [new THREE.Vector3(20,25,16), new THREE.Vector3(60,8,28), new THREE.Vector3(93,-7,10)],
    ].forEach(function(points, index) {
        const curve = new THREE.CatmullRomCurve3(points);
        const cable = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 24, index === 2 ? 1.3 : 0.9, 6, false),
            new THREE.MeshStandardMaterial({ color: index === 1 ? 0x64261f : 0x111216, roughness: 0.9 })
        );
        relayGroup.add(cable);
    });

    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 512;
    labelCanvas.height = 128;
    const labelCtx = labelCanvas.getContext('2d');
    labelCtx.fillStyle = '#b8b09b';
    labelCtx.fillRect(0, 0, 512, 128);
    labelCtx.fillStyle = '#16191d';
    labelCtx.font = 'bold 58px Courier New';
    labelCtx.textAlign = 'center';
    labelCtx.textBaseline = 'middle';
    labelCtx.fillText('KNOX-01', 256, 64);
    const label = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 7.5),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(labelCanvas) })
    );
    label.position.set(0, -22, -15.7);
    label.rotation.y = Math.PI;
    relayGroup.add(label);

    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff382b });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 16), beaconMat);
    beacon.position.set(102, 5, 5);
    relayGroup.add(beacon);
    const beaconLight = new THREE.PointLight(0xff2018, 0, 180);
    beaconLight.position.copy(beacon.position);
    relayGroup.add(beaconLight);

    const relayLight = new THREE.PointLight(0x9ac7ff, 0.9, 240);
    relayLight.position.set(0, 24, -45);
    relayGroup.add(relayLight);

    // Low-volume filtered noise becomes a spatial navigation cue.
    const relaySignal = new THREE.PositionalAudio(listener);
    const signalSeconds = 2;
    const signalBuffer = listener.context.createBuffer(
        1,
        listener.context.sampleRate * signalSeconds,
        listener.context.sampleRate
    );
    const signalData = signalBuffer.getChannelData(0);
    for (let i = 0; i < signalData.length; i++) {
        const pulse = 0.35 + 0.65 * Math.pow(Math.sin((i / signalData.length) * Math.PI * 8), 8);
        signalData[i] = (Math.random() * 2 - 1) * pulse;
    }
    relaySignal.setBuffer(signalBuffer);
    relaySignal.setLoop(true);
    relaySignal.setRefDistance(85);
    relaySignal.setMaxDistance(2400);
    relaySignal.setRolloffFactor(1.1);
    relaySignal.setVolume(0.055);
    const signalFilter = listener.context.createBiquadFilter();
    signalFilter.type = 'bandpass';
    signalFilter.frequency.value = 1450;
    signalFilter.Q.value = 1.5;
    relaySignal.setFilter(signalFilter);
    relayGroup.add(relaySignal);

    const relayHUD = document.createElement('div');
    relayHUD.id = 'relay-signal-hud';
    relayHUD.style.cssText = [
        'position:fixed', 'top:22px', 'left:22px', 'z-index:510',
        'color:rgba(170,220,195,0.82)', 'font-family:"Courier New",monospace',
        'font-size:11px', 'line-height:1.55', 'letter-spacing:0.12em',
        'text-shadow:0 0 8px rgba(80,255,170,0.35)',
        'opacity:0', 'transition:opacity 0.45s', 'pointer-events:none',
    ].join(';');
    document.body.appendChild(relayHUD);

    const relayPrompt = document.createElement('div');
    relayPrompt.id = 'relay-tune-prompt';
    relayPrompt.style.cssText = [
        'position:fixed', 'left:50%', 'bottom:76px', 'transform:translateX(-50%)',
        'z-index:520', 'padding:8px 13px', 'border:1px solid rgba(170,220,195,0.35)',
        'background:rgba(0,8,10,0.72)', 'color:rgba(205,245,225,0.92)',
        'font-family:"Courier New",monospace', 'font-size:11px', 'letter-spacing:0.14em',
        'opacity:0', 'transition:opacity 0.25s', 'pointer-events:none',
    ].join(';');
    relayPrompt.textContent = 'F — TUNE CARRIER';
    document.body.appendChild(relayPrompt);

    const transmission = document.createElement('div');
    transmission.id = 'relay-transmission';
    transmission.style.cssText = [
        'position:fixed', 'inset:0', 'z-index:700', 'display:flex',
        'align-items:center', 'justify-content:center', 'pointer-events:none',
        'opacity:0', 'transition:opacity 0.35s',
        'background:radial-gradient(circle,rgba(0,16,18,0.16),rgba(0,0,0,0.5))',
    ].join(';');
    const transmissionText = document.createElement('div');
    transmissionText.style.cssText = [
        'min-width:300px', 'padding:24px 30px', 'border:1px solid rgba(145,230,195,0.45)',
        'background:rgba(0,7,9,0.9)', 'color:#b9ead4',
        'font-family:"Courier New",monospace', 'font-size:12px', 'line-height:1.8',
        'letter-spacing:0.11em', 'text-shadow:0 0 10px rgba(80,255,170,0.28)',
        'box-shadow:0 0 45px rgba(0,0,0,0.8)',
    ].join(';');
    transmissionText.innerHTML = 'KNOX-01 // ARCHIVE RELAY<br><br>CARRIER LOCKED<br>TRANSMISSION 001 RECOVERED<br><br><span style="opacity:.55">DATA PACKET SAVED<br>DESTINATION: KNOXIAOS</span>';
    transmission.appendChild(transmissionText);
    document.body.appendChild(transmission);

    let relayTuned = false;
    let transmissionTimer = null;
    let lastRelayScreenDraw = 0;
    let relayArchiveAudioState = null;
    const relayDirection = new THREE.Vector3();
    const relayForward = new THREE.Vector3();

    function syncRelayArchiveAudio() {
        const archived = !!window._knoxiaRecoveredSignal001;
        if (relayArchiveAudioState === archived) return;
        relayArchiveAudioState = archived;
        relaySignal.setVolume(archived ? 0.012 : 0.055);
    }

    function startRelaySignal() {
        syncRelayArchiveAudio();
        if (relaySignal.buffer && !relaySignal.isPlaying) relaySignal.play();
    }

    function stopRelaySignal() {
        if (relaySignal.isPlaying) relaySignal.stop();
        relayHUD.style.opacity = '0';
        relayPrompt.style.opacity = '0';
        transmission.style.opacity = '0';
        clearTimeout(transmissionTimer);
        relayTuned = false;
    }

    function playRelayIdent() {
        const ctx = listener.context;
        const start = ctx.currentTime;
        [392, 523.25, 659.25].forEach(function(freq, index) {
            const oscillator = ctx.createOscillator();
            const gain = ctx.createGain();
            oscillator.type = 'sine';
            oscillator.frequency.value = freq;
            gain.gain.setValueAtTime(0.0001, start + index * 0.18);
            gain.gain.exponentialRampToValueAtTime(0.09, start + index * 0.18 + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + index * 0.18 + 0.22);
            oscillator.connect(gain);
            gain.connect(ctx.destination);
            oscillator.start(start + index * 0.18);
            oscillator.stop(start + index * 0.18 + 0.24);
        });
    }

    function tuneRelay() {
        if (relayTuned) return;
        relayTuned = true;
        const alreadyRecovered = !!window._knoxiaRecoveredSignal001;
        if (!alreadyRecovered) {
            window._knoxiaRecoveredSignal001 = true;
            try { localStorage.setItem('knoxia_recovered_signal_001', '1'); }
            catch (error) {}
            window.dispatchEvent(new CustomEvent('knoxia:signal-recovered', {
                detail: { id: 'SIGNAL_001', source: 'KNOX-01' },
            }));
        }
        syncRelayArchiveAudio();
        transmissionText.innerHTML = alreadyRecovered
            ? 'KNOX-01 // ARCHIVE RELAY<br><br>ARCHIVE STATUS: TRANSFERRED<br>TRANSMISSION 001 AVAILABLE<br><br><span style="opacity:.55">SECONDARY DISPLAY CARRIER<br>REMAINS ACTIVE IN DEEP SPACE</span>'
            : 'KNOX-01 // ARCHIVE RELAY<br><br>CARRIER LOCKED<br>TRANSMISSION 001 RECOVERED<br><br><span style="opacity:.55">SECONDARY DISPLAY CARRIER DETECTED<br>BEARING: UNRESOLVED</span>';
        playRelayIdent();
        transmission.style.opacity = '1';
        relayPrompt.style.opacity = '0';
        transmissionTimer = setTimeout(function() {
            transmission.style.opacity = '0';
            relayTuned = false;
        }, 6500);
    }

    document.addEventListener('keydown', function(e) {
        if ((e.key === 'f' || e.key === 'F') && appState === 'UNDOCKED') {
            const distance = cameraA.position.distanceTo(relayGroup.position);
            if (distance < 155) tuneRelay();
        }
    });

    function smoothSignal(edge0, edge1, value) {
        const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
        return t * t * (3 - 2 * t);
    }

    function updateRelay(delta, now) {
        const inFlight = appState === 'UNDOCKED';
        const archived = !!window._knoxiaRecoveredSignal001;
        syncRelayArchiveAudio();

        // Continuous world motion prevents an UNDOCK visibility pop. The relay
        // was already drifting behind the visitor before they entered flight.
        relayGroup.position.set(
            RELAY_POS.x + Math.sin(now * 0.00009) * 18,
            RELAY_POS.y + Math.sin(now * 0.00013 + 1.7) * 12,
            RELAY_POS.z + Math.cos(now * 0.00008) * 14
        );
        relayGroup.rotation.y += delta * 0.018;
        relayGroup.rotation.z = -0.08 + Math.sin(now * 0.00016) * 0.045;
        relayRings[0].rotation.z += delta * 0.08;
        relayRings[1].rotation.y -= delta * 0.12;
        relayRings[2].rotation.x += delta * 0.16;

        // The display faces away from the opening view, so its animated canvas
        // only needs updating while the visitor can actually explore it.
        if (inFlight && now - lastRelayScreenDraw > 75) {
            lastRelayScreenDraw = now;
            signalCtx.fillStyle = archived ? '#001018' : '#00120d';
            signalCtx.fillRect(0, 0, 256, 256);
            signalCtx.fillStyle = archived ? 'rgba(90,205,255,0.10)' : 'rgba(90,255,185,0.10)';
            for (let y = 0; y < 256; y += 4) signalCtx.fillRect(0, y, 256, 1);
            signalCtx.strokeStyle = archived ? 'rgba(125,220,255,0.72)' : 'rgba(135,255,205,0.76)';
            signalCtx.lineWidth = 3;
            signalCtx.beginPath();
            for (let x = 0; x < 256; x += 4) {
                const carrier = Math.sin(x * 0.09 + now * 0.004) * 9;
                const noise = (Math.random() - 0.5) * (archived ? 4 : 16);
                const y = 128 + carrier + noise;
                if (x === 0) signalCtx.moveTo(x, y); else signalCtx.lineTo(x, y);
            }
            signalCtx.stroke();
            signalCtx.fillStyle = archived ? 'rgba(170,230,255,0.86)' : 'rgba(165,255,215,0.82)';
            signalCtx.font = 'bold 18px Courier New';
            signalCtx.fillText(archived ? 'ARCHIVE 01' : 'CARRIER 01', 15, 34);
            signalCtx.font = '14px Courier New';
            const archiveStatus = Math.floor(now / 3500) % 2
                ? 'SECONDARY BUFFER ACTIVE'
                : 'TRANSFER COMPLETE';
            signalCtx.fillText(archived ? archiveStatus : 'SEARCHING...', 15, 224);
            signalScreenTexture.needsUpdate = true;
        }

        const blink = Math.pow(Math.max(0, Math.sin(now * 0.0031)), 12);
        if (archived) {
            const archivedPulse = 0.55 + Math.sin(now * 0.0014) * 0.18;
            beaconMat.color.setRGB(0.04, 0.38 + archivedPulse * 0.22, 0.62 + archivedPulse * 0.25);
            beaconLight.color.setHex(0x55ccff);
            beaconLight.intensity = 1.2 + archivedPulse * 1.1;
        } else {
            beaconMat.color.setRGB(0.35 + blink * 0.65, 0.025 + blink * 0.12, 0.02);
            beaconLight.color.setHex(0xff2018);
            beaconLight.intensity = blink * 3.8;
        }

        if (!inFlight) return;

        relayDirection.copy(relayGroup.position).sub(cameraA.position);
        const distance = relayDirection.length();
        relayForward.set(0, 0, -1).applyQuaternion(cameraA.quaternion);
        const alignment = relayForward.dot(relayDirection.normalize());
        const proximity = 1 - smoothSignal(120, 1500, distance);
        const aim = smoothSignal(0.15, 0.94, alignment);
        const strength = THREE.MathUtils.clamp(proximity * (0.24 + aim * 0.76), 0, 1);

        if (strength > 0.055) {
            const bars = Math.max(1, Math.ceil(strength * 8));
            const carrierName = archived
                ? 'KNOX-01 // ARCHIVED'
                : distance < 520 ? 'KNOX-01' : 'UNIDENTIFIED CARRIER';
            relayHUD.innerHTML = carrierName + '<br>SIGNAL [' + '■'.repeat(bars) + '·'.repeat(8 - bars) + ']';
            relayHUD.style.opacity = String(Math.min(0.9, 0.25 + strength));
        } else {
            relayHUD.style.opacity = '0';
        }

        relayPrompt.textContent = archived ? 'F — REPLAY TRANSMISSION' : 'F — TUNE CARRIER';
        relayPrompt.style.opacity = distance < 155 && !relayTuned ? '1' : '0';
    }

    // =========================================================
    // GHOST DESKTOP / DISPLAY BUFFER 002
    // A second cached artifact, activated only after KNOX-01 is archived.
    // =========================================================
    const GHOST_POS = new THREE.Vector3(-1250, -260, 850);
    const ghostGroup = new THREE.Group();
    ghostGroup.position.copy(GHOST_POS);
    ghostGroup.lookAt(0, 0, 0);
    sceneA.add(ghostGroup);

    const ghostCanvas = document.createElement('canvas');
    ghostCanvas.width = 640;
    ghostCanvas.height = 400;
    const ghostCtx = ghostCanvas.getContext('2d');
    const ghostTexture = new THREE.CanvasTexture(ghostCanvas);
    ghostTexture.colorSpace = THREE.SRGBColorSpace;
    const ghostMaterial = new THREE.MeshBasicMaterial({
        map: ghostTexture, transparent: true, opacity: 0.02,
        side: THREE.DoubleSide, depthWrite: false,
    });
    const ghostScreen = new THREE.Mesh(new THREE.PlaneGeometry(150, 94), ghostMaterial);
    ghostGroup.add(ghostScreen);

    const ghostFrameMaterial = new THREE.MeshBasicMaterial({
        color: 0x6fa8ff, transparent: true, opacity: 0.02,
        blending: THREE.AdditiveBlending, depthWrite: false,
    });
    [
        [0, 49, 158, 3], [0, -49, 158, 3], [-79, 0, 3, 100], [79, 0, 3, 100],
    ].forEach(function(spec) {
        const edge = new THREE.Mesh(new THREE.PlaneGeometry(spec[2], spec[3]), ghostFrameMaterial);
        edge.position.set(spec[0], spec[1], -0.5);
        ghostGroup.add(edge);
    });

    // Detached window remnants create depth without turning it into a solid prop.
    const ghostShards = [];
    [
        { x:-76, y:38, z:18, w:50, h:28, rot:-0.14 },
        { x:69, y:-34, z:-15, w:58, h:34, rot:0.11 },
        { x:45, y:48, z:28, w:38, h:20, rot:0.2 },
    ].forEach(function(spec) {
        const shard = new THREE.Mesh(
            new THREE.PlaneGeometry(spec.w, spec.h),
            new THREE.MeshBasicMaterial({
                map: ghostTexture, transparent:true, opacity:0.02,
                blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide,
            })
        );
        shard.position.set(spec.x, spec.y, spec.z);
        shard.rotation.z = spec.rot;
        ghostGroup.add(shard);
        ghostShards.push(shard);
    });

    const ghostLight = new THREE.PointLight(0x398cff, 0, 360);
    ghostLight.position.set(0, 0, 35);
    ghostGroup.add(ghostLight);

    const ghostImage = new Image();
    ghostImage.src = './wallpaper_night.jpg';
    let ghostImageReady = false;
    ghostImage.addEventListener('load', () => { ghostImageReady = true; });

    const ghostSignal = new THREE.PositionalAudio(listener);
    const ghostBuffer = listener.context.createBuffer(1, listener.context.sampleRate * 2, listener.context.sampleRate);
    const ghostData = ghostBuffer.getChannelData(0);
    let ghostToneState = 0;
    for (let i = 0; i < ghostData.length; i++) {
        const bit = Math.floor(i / 900) % 7;
        const raw = (Math.random() * 2 - 1) * (bit === 0 ? 0.8 : 0.16);
        ghostToneState = ghostToneState * 0.91 + raw * 0.09;
        ghostData[i] = ghostToneState;
    }
    ghostSignal.setBuffer(ghostBuffer);
    ghostSignal.setLoop(true);
    ghostSignal.setRefDistance(95);
    ghostSignal.setMaxDistance(2100);
    ghostSignal.setRolloffFactor(1.2);
    ghostSignal.setVolume(0.035);
    const ghostFilter = listener.context.createBiquadFilter();
    ghostFilter.type = 'bandpass';
    ghostFilter.frequency.value = 2300;
    ghostFilter.Q.value = 2.8;
    ghostSignal.setFilter(ghostFilter);
    ghostGroup.add(ghostSignal);

    const ghostHUD = document.createElement('div');
    ghostHUD.style.cssText = [
        'position:fixed','top:70px','left:22px','z-index:510',
        'color:rgba(145,195,255,.82)','font-family:"Courier New",monospace',
        'font-size:11px','line-height:1.55','letter-spacing:.12em',
        'text-shadow:0 0 8px rgba(80,145,255,.45)','opacity:0',
        'transition:opacity .35s','pointer-events:none',
    ].join(';');
    document.body.appendChild(ghostHUD);

    const ghostPrompt = document.createElement('div');
    ghostPrompt.style.cssText = relayPrompt.style.cssText;
    ghostPrompt.style.borderColor = 'rgba(125,180,255,.4)';
    ghostPrompt.style.color = 'rgba(200,225,255,.94)';
    ghostPrompt.textContent = 'F — RESTORE FRAGMENT';
    document.body.appendChild(ghostPrompt);
    const ghostDirection = new THREE.Vector3();
    const ghostForward = new THREE.Vector3();

    const ghostOverlay = document.createElement('div');
    ghostOverlay.style.cssText = transmission.style.cssText;
    const ghostOverlayText = document.createElement('div');
    ghostOverlayText.style.cssText = transmissionText.style.cssText;
    ghostOverlayText.style.borderColor = 'rgba(120,175,255,.5)';
    ghostOverlayText.style.color = '#b8d8ff';
    ghostOverlay.appendChild(ghostOverlayText);
    document.body.appendChild(ghostOverlay);

    let ghostInteracting = false;
    let ghostOverlayTimer = null;
    let lastGhostDraw = 0;

    function startGhostSignal() {
        if (!window._knoxiaRecoveredSignal001) return;
        if (ghostSignal.buffer && !ghostSignal.isPlaying) ghostSignal.play();
    }

    function stopGhostSignal() {
        if (ghostSignal.isPlaying) ghostSignal.stop();
        ghostHUD.style.opacity = '0';
        ghostPrompt.style.opacity = '0';
        ghostOverlay.style.opacity = '0';
        clearTimeout(ghostOverlayTimer);
        ghostInteracting = false;
    }

    function restoreGhostFragment() {
        if (ghostInteracting) return;
        ghostInteracting = true;
        const alreadyRecovered = !!window._knoxiaRecoveredFragment002;
        if (!alreadyRecovered) {
            window._knoxiaRecoveredFragment002 = true;
            try { localStorage.setItem('knoxia_recovered_night_wallpaper', '1'); }
            catch (error) {}
            window.dispatchEvent(new CustomEvent('knoxia:fragment-recovered', {
                detail: { id:'DESKTOP_FRAGMENT_002', source:'ORPHANED DISPLAY BUFFER' },
            }));
        }
        ghostOverlayText.innerHTML = alreadyRecovered
            ? 'DISPLAY BUFFER 002<br><br>FRAGMENT STATUS: RESTORED<br>WALLPAPER: BLISS AT NIGHT<br><br><span style="opacity:.55">AVAILABLE IN MY PICTURES</span>'
            : 'ORPHANED DISPLAY BUFFER<br><br>FRAGMENT 002 RESTORED<br>BLISS AT NIGHT UNLOCKED<br><br><span style="opacity:.55">SAVED TO: MY PICTURES</span>';
        ghostOverlay.style.opacity = '1';
        ghostPrompt.style.opacity = '0';
        ghostOverlayTimer = setTimeout(function() {
            ghostOverlay.style.opacity = '0';
            ghostInteracting = false;
        }, 6000);
    }

    document.addEventListener('keydown', function(event) {
        if ((event.key === 'f' || event.key === 'F') && appState === 'UNDOCKED' && window._knoxiaRecoveredSignal001) {
            if (cameraA.position.distanceTo(ghostGroup.position) < 150) restoreGhostFragment();
        }
    });

    function drawGhostDesktop(now, recovered) {
        if (ghostImageReady) ghostCtx.drawImage(ghostImage, 0, 0, 640, 400);
        else {
            ghostCtx.fillStyle = '#245edb';
            ghostCtx.fillRect(0, 0, 640, 400);
        }
        ghostCtx.fillStyle = '#245edb';
        ghostCtx.fillRect(0, 370, 640, 30);
        ghostCtx.fillStyle = '#3b8ef3';
        ghostCtx.fillRect(0, 0, 640, 25);
        ghostCtx.fillStyle = '#fff';
        ghostCtx.font = 'bold 13px Tahoma';
        ghostCtx.fillText('orphaned_session.exe', 10, 17);

        // A frozen XP error window floats inside the recovered framebuffer.
        ghostCtx.fillStyle = '#ece9d8';
        ghostCtx.fillRect(180, 120, 285, 125);
        ghostCtx.fillStyle = '#0755c9';
        ghostCtx.fillRect(180, 120, 285, 24);
        ghostCtx.fillStyle = '#fff';
        ghostCtx.fillText('Memory could not be read', 190, 137);
        ghostCtx.fillStyle = '#111';
        ghostCtx.font = '13px Tahoma';
        ghostCtx.fillText(recovered ? 'Fragment restored.' : 'Searching for original location...', 205, 185);
        ghostCtx.strokeStyle = '#777';
        ghostCtx.strokeRect(180, 120, 285, 125);

        const corruption = recovered ? 3 : 13;
        for (let i = 0; i < corruption; i++) {
            const y = Math.floor(Math.random() * 390);
            const h = 2 + Math.floor(Math.random() * 15);
            const shift = (Math.random() - 0.5) * (recovered ? 16 : 80);
            ghostCtx.drawImage(ghostCanvas, 0, y, 640, h, shift, y, 640, h);
        }
        ghostCtx.fillStyle = 'rgba(20,90,255,.08)';
        for (let y = 0; y < 400; y += 4) ghostCtx.fillRect(0, y, 640, 1);
        ghostTexture.needsUpdate = true;
    }

    function updateGhostDesktop(delta, now) {
        const unlocked = !!window._knoxiaRecoveredSignal001;
        const recovered = !!window._knoxiaRecoveredFragment002;
        const inFlight = appState === 'UNDOCKED';

        ghostGroup.position.set(
            GHOST_POS.x + Math.sin(now * 0.00011) * 24,
            GHOST_POS.y + Math.cos(now * 0.00015) * 18,
            GHOST_POS.z + Math.sin(now * 0.00008 + 2) * 14
        );
        ghostGroup.rotation.z = Math.sin(now * 0.0002) * 0.07;
        ghostShards.forEach((shard, index) => {
            shard.position.z += Math.sin(now * 0.001 + index) * delta * 0.35;
            shard.rotation.z += (index % 2 ? -1 : 1) * delta * 0.015;
        });

        const reduceMotion = reducedMotionEnabled();
        const visibleOpacity = unlocked
            ? (recovered ? 0.72 : (reduceMotion ? 0.68 : 0.55 + Math.random() * 0.3))
            : 0.015;
        ghostMaterial.opacity = visibleOpacity;
        ghostFrameMaterial.opacity = unlocked ? 0.34 : 0.015;
        ghostShards.forEach(shard => { shard.material.opacity = unlocked ? visibleOpacity * 0.42 : 0.01; });
        ghostLight.intensity = unlocked
            ? (recovered ? 1.1 : (reduceMotion ? 1.05 : 0.5 + Math.random() * 1.7))
            : 0;

        if (inFlight && unlocked && now - lastGhostDraw > (recovered ? 140 : (reduceMotion ? 180 : 70))) {
            lastGhostDraw = now;
            drawGhostDesktop(now, recovered);
        }
        if (!inFlight || !unlocked) return;

        if (!ghostSignal.isPlaying) ghostSignal.play();
        ghostSignal.setVolume(recovered ? 0.008 : 0.035);
        ghostDirection.copy(ghostGroup.position).sub(cameraA.position);
        const distance = ghostDirection.length();
        ghostForward.set(0,0,-1).applyQuaternion(cameraA.quaternion);
        const alignment = ghostForward.dot(ghostDirection.normalize());
        const strength = THREE.MathUtils.clamp((1 - smoothSignal(110, 1400, distance)) * (0.2 + smoothSignal(0.1,0.93,alignment) * 0.8), 0, 1);
        ghostHUD.textContent = (recovered ? 'DISPLAY BUFFER 002 // RESTORED' : 'ORPHANED DISPLAY BUFFER') + '  [' + Math.ceil(strength * 100) + '%]';
        ghostHUD.style.opacity = strength > 0.05 ? String(Math.min(0.9, 0.22 + strength)) : '0';
        ghostPrompt.textContent = recovered ? 'F — VIEW FRAGMENT' : 'F — RESTORE FRAGMENT';
        ghostPrompt.style.opacity = distance < 150 && !ghostInteracting ? '1' : '0';
    }

    // =========================================================
    // SIGNAL HORIZON / TIME SLIP
    // Deep-space boundary and a non-collectible temporal event.
    // =========================================================
    let timeSlipMotionScale = 1;
    let shootingStarTimeDirection = 1;
    let timeSlipTriggered = false;
    let timeSlipActive = false;
    let timeSlipElapsed = 0;
    let signalAudioAltered = false;
    let lastHistorySample = 0;
    let previousTemporalCamera = cameraA.position.clone();
    const temporalHistory = [];
    const temporalCameraDelta = new THREE.Vector3();
    const signalOutward = new THREE.Vector3();

    function getSpaceAmbienceVolume() {
        try { return Number(localStorage.getItem('knoxia_setting_space_ambience') ?? '18') / 100; }
        catch (error) { return 0.18; }
    }

    const horizonHUD = document.createElement('div');
    horizonHUD.style.cssText = [
        'position:fixed','top:22px','right:22px','z-index:515',
        'font-family:"Courier New",monospace','font-size:10px','line-height:1.55',
        'letter-spacing:.13em','text-align:right','color:rgba(155,195,235,.72)',
        'text-shadow:0 0 8px rgba(70,130,255,.4)','opacity:0',
        'transition:opacity .4s','pointer-events:none',
    ].join(';');
    document.body.appendChild(horizonHUD);

    const horizonVignette = document.createElement('div');
    horizonVignette.style.cssText = [
        'position:fixed','inset:0','z-index:505','pointer-events:none','opacity:0',
        'background:radial-gradient(circle at center,transparent 38%,rgba(0,12,35,.3) 68%,rgba(0,0,10,.88) 100%)',
        'box-shadow:inset 0 0 140px rgba(35,90,180,.25)',
        'transition:opacity .15s',
    ].join(';');
    document.body.appendChild(horizonVignette);

    const temporalReadout = document.createElement('div');
    temporalReadout.style.cssText = [
        'position:fixed','left:50%','top:12%','transform:translateX(-50%)','z-index:530',
        'font-family:"Courier New",monospace','font-size:12px','letter-spacing:.22em',
        'color:rgba(185,220,255,.9)','text-shadow:0 0 14px rgba(80,150,255,.8)',
        'opacity:0','pointer-events:none','white-space:nowrap',
    ].join(';');
    document.body.appendChild(temporalReadout);

    const temporalEchoes = [1,2,3].map(function(index) {
        const material = new THREE.PointsMaterial({
            size: 1.5 + index * 0.25,
            color: index === 1 ? 0x8fbaff : index === 2 ? 0x6688ff : 0xb8d8ff,
            transparent:true, opacity:0, depthWrite:false,
            blending:THREE.AdditiveBlending, sizeAttenuation:true,
        });
        const echo = new THREE.Points(starFieldA.geometry, material);
        echo.visible = false;
        sceneA.add(echo);
        return echo;
    });

    const temporalTrailGeometry = new THREE.BufferGeometry();
    temporalTrailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(180 * 3), 3));
    temporalTrailGeometry.setDrawRange(0, 0);
    const temporalTrail = new THREE.Line(
        temporalTrailGeometry,
        new THREE.LineBasicMaterial({
            color:0x73aaff, transparent:true, opacity:0,
            blending:THREE.AdditiveBlending, depthWrite:false,
        })
    );
    temporalTrail.visible = false;
    sceneA.add(temporalTrail);

    function beginSignalFieldSession() {
        timeSlipTriggered = false;
        timeSlipActive = false;
        timeSlipElapsed = 0;
        timeSlipMotionScale = 1;
        shootingStarTimeDirection = 1;
        temporalHistory.length = 0;
        previousTemporalCamera.copy(cameraA.position);
        lastHistorySample = 0;
        signalAudioAltered = false;
    }

    function endSignalFieldSession() {
        timeSlipActive = false;
        timeSlipMotionScale = 1;
        shootingStarTimeDirection = 1;
        horizonHUD.style.opacity = '0';
        horizonVignette.style.opacity = '0';
        temporalReadout.style.opacity = '0';
        renderer.domElement.style.filter = '';
        temporalEchoes.forEach(echo => { echo.visible = false; echo.material.opacity = 0; });
        temporalTrail.visible = false;
        temporalTrail.material.opacity = 0;
        spaceLowpass.frequency.setTargetAtTime(18000, listener.context.currentTime, 0.08);
        if (timeSlipTrack.isPlaying) timeSlipTrack.stop();
        if (spaceAmbienceTrack.isPlaying) spaceAmbienceTrack.setVolume(getSpaceAmbienceVolume());
        if (starFieldA) starFieldA.material.opacity = 0.8;
        signalAudioAltered = false;
    }

    function startTimeSlip() {
        if (timeSlipTriggered) return;
        timeSlipTriggered = true;
        timeSlipActive = true;
        timeSlipElapsed = 0;
        if (timeSlipTrack.buffer && !timeSlipTrack.isPlaying) {
            timeSlipTrack.setVolume(0);
            timeSlipTrack.play();
        }
    }

    function updateTemporalTrail() {
        const attr = temporalTrailGeometry.attributes.position;
        const start = Math.max(0, temporalHistory.length - 180);
        const count = temporalHistory.length - start;
        for (let i = 0; i < count; i++) {
            const point = temporalHistory[start + i];
            attr.setXYZ(i, point.x, point.y, point.z);
        }
        attr.needsUpdate = true;
        temporalTrailGeometry.setDrawRange(0, count);
    }

    function updateSignalField(delta, now) {
        if (appState !== 'UNDOCKED' || !flightActive) return;
        const reduceMotion = reducedMotionEnabled();

        if (now - lastHistorySample > 85) {
            lastHistorySample = now;
            temporalHistory.push(cameraA.position.clone());
            if (temporalHistory.length > 180) temporalHistory.shift();
            updateTemporalTrail();
        }

        const distance = cameraA.position.length();
        const horizon = smoothSignal(2350, 3550, distance);
        const integrity = Math.max(0, Math.round((1 - horizon) * 100));
        if (horizon > 0.015) {
            horizonHUD.innerHTML = 'SOURCE LINK // ' + integrity + '%<br>' + (integrity < 25 ? 'RETURN VECTOR DEGRADED' : 'DEEP SIGNAL FIELD');
            horizonHUD.style.opacity = String(Math.min(0.92, 0.24 + horizon));
        } else {
            horizonHUD.style.opacity = '0';
        }
        horizonVignette.style.opacity = String(horizon * 0.86);
        spaceLowpass.frequency.setTargetAtTime(18000 - horizon * 17200, listener.context.currentTime, 0.08);
        if (starFieldA) starFieldA.material.opacity = 0.8 * (1 - horizon * 0.58);

        if (distance > 3450) {
            signalOutward.copy(cameraA.position).normalize();
            cameraA.position.addScaledVector(signalOutward, -(45 + (distance - 3450) * 0.9) * delta);
        }
        if (distance > 2825 && !timeSlipTriggered) startTimeSlip();

        let slipIntensity = 0;
        if (timeSlipActive) {
            timeSlipElapsed += delta;
            if (timeSlipElapsed < 3) slipIntensity = smoothSignal(0,3,timeSlipElapsed);
            else if (timeSlipElapsed < 12) slipIntensity = 1;
            else slipIntensity = 1 - smoothSignal(12,15,timeSlipElapsed);

            if (timeSlipElapsed >= 15) {
                timeSlipActive = false;
                slipIntensity = 0;
                if (timeSlipTrack.isPlaying) timeSlipTrack.stop();
            }
        }

        const visualSlipIntensity = slipIntensity * (reduceMotion ? 0.28 : 1);
        timeSlipMotionScale = 1 - slipIntensity * (reduceMotion ? 0.2 : 0.68);
        shootingStarTimeDirection = reduceMotion
            ? 1 - slipIntensity * 0.25
            : 1 - slipIntensity * 1.72;
        temporalReadout.style.opacity = String(visualSlipIntensity * 0.92);
        temporalReadout.textContent = 'TEMPORAL OFFSET  -00:00:' + Math.max(0, 15 - timeSlipElapsed).toFixed(1).padStart(4,'0');
        renderer.domElement.style.filter = visualSlipIntensity > 0
            ? `saturate(${1 - visualSlipIntensity * 0.35}) contrast(${1 + visualSlipIntensity * 0.16}) hue-rotate(${visualSlipIntensity * 8}deg)`
            : '';

        temporalCameraDelta.copy(cameraA.position).sub(previousTemporalCamera);
        previousTemporalCamera.copy(cameraA.position);
        temporalEchoes.forEach((echo,index) => {
            echo.visible = visualSlipIntensity > 0.01;
            echo.material.opacity = visualSlipIntensity * (0.16 - index * 0.025);
            echo.position.copy(temporalCameraDelta).multiplyScalar(-(index + 1) * 2.8);
        });
        temporalTrail.visible = visualSlipIntensity > 0.02;
        temporalTrail.material.opacity = visualSlipIntensity * 0.68;

        if (horizon > 0.01 || slipIntensity > 0.01) {
            signalAudioAltered = true;
            if (spaceAmbienceTrack.isPlaying) {
                spaceAmbienceTrack.setVolume(getSpaceAmbienceVolume() * (1 - horizon * 0.38) * (1 - slipIntensity * 0.78));
            }
            if (timeSlipTrack.isPlaying) timeSlipTrack.setVolume(0.14 * slipIntensity);
        } else if (signalAudioAltered) {
            signalAudioAltered = false;
            if (spaceAmbienceTrack.isPlaying) spaceAmbienceTrack.setVolume(getSpaceAmbienceVolume());
        }
    }


    // ---------------------------------------------------------------------
    // ENTER PHOSPHOR TRANSFER
    // Cross the CRT raster, recover the desktop, then synchronize KnoxiaOS.
    // ---------------------------------------------------------------------
    let osArrivalPrepared = false;

    function prepareOSForArrival() {
        if (osArrivalPrepared) return;
        osArrivalPrepared = true;
        canvas.style.display = 'none';
        osLayer.style.display = 'block';
        osLayer.style.opacity = '1';
        osLayer.style.clipPath = '';
        osLayer.style.filter = 'brightness(1.22) saturate(.72) contrast(1.12)';
        osLayer.style.transform = 'scale(1.006)';
        window.KnoxiaOS.init();
        window._ambienceTrack = ambientTrack;
    }

    function finishOSArrival(){
        activeScene=sceneA;activeCamera=cameraA;
        prepareOSForArrival();
        appState='OS_ACTIVE';
        gsap.killTweensOf(osLayer);
        if(reducedMotionEnabled()) gsap.to(osLayer,{opacity:1,filter:'none',transform:'none',duration:.28,ease:'power1.out'});
        else gsap.to(osLayer,{filter:'none',transform:'none',duration:.48,ease:'power2.out'});
        if(ambientTrack.buffer){
            const bootDur=bootSound.buffer?bootSound.buffer.duration*1000:900;
            setTimeout(()=>{
                if(appState!=='OS_ACTIVE')return;
                ambientTrack.setVolume(0);if(!ambientTrack.isPlaying)ambientTrack.play();
                gsap.to(ambientTrack.gain.gain,{value:getOSAmbienceVolume(),duration:5,ease:'power1.in'});
            },Math.max(0,bootDur-1500));
        }
    }

    function enterStarRoom() {
        osArrivalPrepared = false;
        if(activeTransitionMode==='channel'){
            window._previewLive=false;
            startChannelMenuEntry(finishOSArrival);
            return;
        }
        if(activeTransitionMode==='terminal'){
            window._previewLive=false;
            startTerminalBoot(finishOSArrival);
            return;
        }
        if(activeTransitionMode==='shell'){
            window._previewLive=false;
            startShellUnpack(finishOSArrival);
            return;
        }
        if(activeTransitionMode==='disc'){
            window._previewLive=false;
            startBurnedDiscEntry(finishOSArrival);
            return;
        }
        if(activeTransitionMode==='public'){
            window._previewLive=false;
            startPublicAccessEntry(finishOSArrival);
            return;
        }
        // Reset star field positions back to initial distribution
        resetStarFieldB();
        resetOSPreviewScreen();
        beginSignalTransfer();

        // Switch to scene B immediately and start flying
        activeScene  = sceneB;
        activeCamera = cameraB;
        cameraB.position.set(0, 0, 0);
        cameraB.lookAt(0, 0, -1);
        cameraB.fov = 75;
        cameraB.updateProjectionMatrix();
        starFieldB.material.opacity = 0.9;

        // Start the fly-through immediately - no waiting
        flyThroughStars(() => {
            doScreenCrash(() => {
                if(activeTransitionMode==='crash')startCrashRecoveryFailure(finishOSArrival);
                else finishOSArrival();
            });
        });

        // Fade in from black quickly - hides the scene swap seam
        // Scene is already flying underneath; user fades in mid-flight
        gsap.killTweensOf(transOverlay);
        gsap.set(transOverlay, { opacity: 1 });
        gsap.to(transOverlay, { opacity: 0, duration: 0.55, ease: 'power2.out' });
    }

    // -- Phosphor fly-through animation ------------------------------------
    // Three phases:
    //   DRIFT   (0-35%): slow, readable RGB raster and memory fragments
    //   ACCEL   (35-80%): gradual pull, stars start sliding past
    //   WARP    (80-100%): explosive speed, everything blurs, white blooms ahead
    //
    // Camera moves along -Z. FOV also expands slightly at warp for tunnel feel.
    // startT: where on the 0..1 curve to begin (default 0.45 = already moving well)
    function flyThroughStars(onComplete, startT = 0.58, startZ = 0) {
        const TOTAL_MS    = 5200;
        const TOTAL_DIST  = TUNNEL_LENGTH * 0.92;

        let startTime  = performance.now() - (startT * TOTAL_MS);

        let driftX = 0, driftY = 0, driftAngle = 0;
        let camZ = startZ; // begin from handed-off depth
        let rafId;

        function tick(now) {
            const elapsed = now - startTime;
            const t       = Math.min(elapsed / TOTAL_MS, 1);
            const transferProgress = THREE.MathUtils.clamp((t - startT) / (1 - startT), 0, 1);
            const reduceMotion = reducedMotionEnabled();
            updateSignalTransfer(transferProgress, now);

            // Speed curve: power of 2.8 gives a smooth but not too-flat start.
            // At t=0.45 this gives eased-0.12, meaning we're already moving.
            // At t=1.0 we've covered the full distance.
            const eased = Math.pow(t, 2.8);

            camZ = -eased * TOTAL_DIST;
            cameraB.position.z = camZ;

            // Gentle camera drift (adds life to the slow phase)
            driftAngle += 0.008;
            const driftAmt = Math.pow(Math.max(0, 1 - t * 1.4), 2) * 0.5; // only in early phase
            driftX = Math.sin(driftAngle * 0.7) * driftAmt;
            driftY = Math.cos(driftAngle * 0.5) * driftAmt;
            cameraB.position.x = driftX;
            cameraB.position.y = driftY;
            cameraB.lookAt(driftX * 0.3, driftY * 0.3, camZ - 100);

            // FOV expands smoothly during the latter half of the journey
            cameraB.fov = 75 + Math.pow(Math.max(0, (t - 0.5) / 0.5), 2) * (reduceMotion ? 8 : 28);
            cameraB.updateProjectionMatrix();
            renderer.domElement.style.filter = reduceMotion
                ? `contrast(${1 + transferProgress * 0.04})`
                : `contrast(${1 + transferProgress * 0.16}) saturate(${1 - transferProgress * 0.22}) drop-shadow(${Math.sin(now * 0.012) * (1 - transferProgress) * 2}px 0 rgba(60,130,255,.22))`;

            // The OS preview screen grows into view dead ahead - this is the
            // target we're flying toward. It fades in, wobbles gently like a
            // beacon, then settles dead-still as we lock onto it for impact.
            if (t > 0.4) {
                const screenT = Math.min((t - 0.4) / 0.5, 1);
                const smooth  = screenT * screenT * (3 - 2 * screenT);
                osScreenMesh.material.opacity = smooth;
                osScreenGlow.material.opacity = smooth * 0.85 * (0.85 + 0.15 * Math.sin(now * 0.004));
                const settle = 1 - smooth * 0.7;
                osScreenMesh.rotation.y = Math.sin(now * 0.0006) * 0.05 * settle;
                osScreenMesh.rotation.x = Math.cos(now * 0.0004) * 0.03 * settle;
            }

            // Star field opacity fades out at warp peak - white takes over
            if (t > 0.88) {
                const fadeT = (t - 0.88) / 0.12;
                starFieldB.material.opacity = Math.max(0, 0.9 - fadeT * 0.9);
            }

            // Whole phosphor rings wrap forward without losing their RGB grid.
            const positions = starFieldB.geometry.attributes.position;
            for (let i = 0; i < positions.count; i++) {
                const sz = positions.getZ(i);
                if (sz > camZ + 30) {
                    positions.setZ(i, sz - TUNNEL_LENGTH);
                }
            }
            positions.needsUpdate = true;

            if (t < 1) {
                rafId = requestAnimationFrame(tick);
            } else {
                updateSignalTransfer(1, now);
                cameraB.fov = 75;
                cameraB.updateProjectionMatrix();
                onComplete();
            }
        }

        rafId = requestAnimationFrame(tick);
    }

    // -- Screen crash ------------------------------------------------------
    // The camera makes a final hard lunge straight through the OS preview
    // screen - FOV slams in, the screen blows out bright, the camera shakes
    // on impact - then a radial flash burst covers the cut to the real OS.
    function doScreenCrash(onComplete) {
        crtCanvas.width         = window.innerWidth;
        crtCanvas.height        = window.innerHeight;
        crtCanvas.style.display = 'block';
        crtCanvas.style.opacity = '1';

        const PUNCH_MS = 420;
        const targetZ  = OS_SCREEN_Z - 160; // overshoot - fly clean through the plane

        gsap.to(cameraB.position, {
            z: targetZ, duration: PUNCH_MS / 1000, ease: 'power4.in',
            onUpdate: () => cameraB.lookAt(0, 0, targetZ - 300),
        });
        // FOV slams narrow - pure g-force, we cut away before it can recover
        gsap.to(cameraB, {
            fov: 46, duration: PUNCH_MS / 1000, ease: 'power3.in',
            onUpdate: () => cameraB.updateProjectionMatrix(),
        });
        // The screen and its glow blow out bright right as we hit it
        gsap.to(osScreenMesh.material, { opacity: 0, duration: 0.18, delay: 0.16 });
        gsap.to(osScreenGlow.material, { opacity: 0, duration: 0.18, delay: 0.16 });

        // The boot chord belongs to synchronization, not the beginning of the
        // journey. It lands as the incoming carrier finally locks to KnoxiaOS.
        // A very short silence separates acceleration from lock, giving the
        // boot chord a clean transient instead of burying it in the carrier.
        setTimeout(function() { stopSignalTransferAudio(); }, PUNCH_MS * 0.38);
        setTimeout(function() {
            if (bootSound.buffer && !bootSound.isPlaying) bootSound.play();
        }, PUNCH_MS * 0.55);

        // Camera shake - builds through the lunge
        if (!reducedMotionEnabled()) {
            const shakeStart = performance.now();
            (function shakeTick() {
                const e = performance.now() - shakeStart;
                if (e >= PUNCH_MS) return;
                const mag = Math.pow(e / PUNCH_MS, 2) * 2.2;
                cameraB.position.x += (Math.random() - 0.5) * mag;
                cameraB.position.y += (Math.random() - 0.5) * mag;
                requestAnimationFrame(shakeTick);
            })();
        }

        // Impact flash fires right as the camera reaches the screen
        setTimeout(() => {
            playImpactFlash(() => {
                crtCanvas.style.display = 'none';
                cameraB.fov = 75;
                cameraB.updateProjectionMatrix();
                onComplete();
            }, prepareOSForArrival);
        }, PUNCH_MS * 0.62);
    }

    // -- Impact flash -------------------------------------------------------
    // Horizontal CRT synchronization lock. The incoming image compresses to a
    // phosphor line, blooms, then releases the already-built desktop beneath.

    function playImpactFlash(onComplete, onPeak) {
        const w = crtCanvas.width, h = crtCanvas.height;
        const cx = w / 2, cy = h / 2;
        const PINCH_MS = 145, BLOOM_MS = 95, HOLD_MS = 55, RELEASE_MS = 430;
        const PEAK_AT = PINCH_MS + BLOOM_MS;
        const TOTAL_MS = PEAK_AT + HOLD_MS + RELEASE_MS;
        const start = performance.now();
        let peakPrepared = false;

        function smooth01(value) {
            const t = Math.max(0, Math.min(1, value));
            return t * t * (3 - 2 * t);
        }

        function tick(now) {
            const e = now - start;
            crtCtx.clearRect(0, 0, w, h);

            const pinch = smooth01(e / PINCH_MS);
            const bloom = smooth01((e - PINCH_MS) / BLOOM_MS);
            const release = smooth01((e - PEAK_AT - HOLD_MS) / RELEASE_MS);
            const bandHeight = Math.max(2, h * (1 - pinch));

            // Chromatic edge echoes collapse toward the centre before the
            // phosphor line locks. This is closer to degauss/sync than impact.
            if (e < PEAK_AT) {
                const edgeAlpha = (1 - bloom) * 0.34;
                crtCtx.fillStyle = `rgba(35,90,255,${edgeAlpha})`;
                crtCtx.fillRect(0, cy - bandHeight * 0.5 - 5, w, bandHeight);
                crtCtx.fillStyle = `rgba(255,45,70,${edgeAlpha * 0.58})`;
                crtCtx.fillRect(0, cy - bandHeight * 0.5 + 5, w, bandHeight);
                const carrier = crtCtx.createLinearGradient(0, cy - bandHeight * 0.5, 0, cy + bandHeight * 0.5);
                carrier.addColorStop(0, 'rgba(165,210,255,0)');
                carrier.addColorStop(0.5, `rgba(215,238,255,${0.18 + pinch * 0.68})`);
                carrier.addColorStop(1, 'rgba(165,210,255,0)');
                crtCtx.fillStyle = carrier;
                crtCtx.fillRect(0, cy - bandHeight * 0.5, w, bandHeight);
            }

            const flashAlpha = e < PINCH_MS
                ? pinch * 0.28
                : e < PEAK_AT + HOLD_MS
                    ? 0.28 + bloom * 0.72
                    : 1 - release;
            crtCtx.fillStyle = `rgba(220,239,255,${flashAlpha})`;
            crtCtx.fillRect(0, 0, w, h);

            const lineWidth = Math.max(1, 18 * (1 - bloom) + 2);
            const syncGrad = crtCtx.createLinearGradient(0, cy - lineWidth, 0, cy + lineWidth);
            syncGrad.addColorStop(0, 'rgba(255,255,255,0)');
            syncGrad.addColorStop(0.5, `rgba(255,255,255,${Math.min(1, 0.55 + pinch) * (1 - release)})`);
            syncGrad.addColorStop(1, 'rgba(255,255,255,0)');
            crtCtx.fillStyle = syncGrad;
            crtCtx.fillRect(0, cy - lineWidth, w, lineWidth * 2);

            // A restrained degauss ring is visible during release, tying the
            // final frame back to the physical CRT without another explosion.
            if (release > 0 && release < 1 && !reducedMotionEnabled()) {
                crtCtx.save();
                crtCtx.globalAlpha = (1 - release) * 0.2;
                crtCtx.strokeStyle = '#89c5ff';
                crtCtx.lineWidth = 2;
                crtCtx.beginPath();
                crtCtx.ellipse(cx, cy, w * (0.08 + release * 0.55), h * (0.05 + release * 0.42), 0, 0, Math.PI * 2);
                crtCtx.stroke();
                crtCtx.restore();
            }

            if (!peakPrepared && e >= PEAK_AT) {
                peakPrepared = true;
                canvas.style.display = 'none';
                if (onPeak) onPeak();
                endSignalTransfer();
            }

            if (e < TOTAL_MS) requestAnimationFrame(tick);
            else onComplete();
        }
        requestAnimationFrame(tick);
    }

    // ---------------------------------------------------------------------
    // ORBIT EXPERIENCE
    // ---------------------------------------------------------------------
    window.addEventListener('knoxiaos:orbit', () => {
        if (appState !== 'OS_ACTIVE') return;
        appState = 'ORBIT_ACTIVE';

        // Stop ambient
        if (ambientTrack.isPlaying) {
            gsap.to(ambientTrack.gain.gain, { value:0, duration:0.5, onComplete:() => ambientTrack.stop() });
        }

        // CRT glitch effect over OS, then transition to orbit
        crtCanvas.width         = window.innerWidth;
        crtCanvas.height        = window.innerHeight;
        crtCanvas.style.display = 'block';
        crtCanvas.style.opacity = '1';

        playCRTFlicker(() => {
            osLayer.style.display = 'none';
            crtCanvas.style.display = 'none';

            // Fade in the WebGL canvas with the orbit scene
            canvas.style.display = 'block';
            gsap.set(transOverlay, { opacity: 1 });

            // Init and enter orbit
            KnoxiaOrbit.enter(THREE, renderer, canvas, (mode) => {
                // Called when user leaves orbit
                if (mode === 'os') {
                    // Back to OS - glitch handled by orbit.js, now restore OS
                    gsap.to(transOverlay, {
                        opacity: 1, duration: 0.3,
                        onComplete: () => {
                            canvas.style.display = 'none';
                            osLayer.style.display = 'block';
                            gsap.to(transOverlay, { opacity: 0, duration: 0.4 });
                            appState = 'OS_ACTIVE';
                            // Restart ambient
                            if (ambientTrack.buffer) {
                                ambientTrack.setVolume(0);
                                ambientTrack.play();
                                gsap.to(ambientTrack.gain.gain, { value:getOSAmbienceVolume(), duration:3 });
                            }
                        }
                    });
                } else {
                    // Leave experience - full shutdown flow
                    appState = 'SHUTTING_DOWN';
                    canvas.style.display = 'block';
                    activeScene  = sceneA;
                    activeCamera = cameraA;
                    cameraA.position.set(0, 0, 4.5);
                    cameraA.lookAt(0, 0, 0);
                    osLayer.style.display = 'none';

                    gsap.to(transOverlay, {
                        opacity: 0, duration: 0.8, delay: 0.1,
                        onComplete: () => {
                            gsap.to(cameraA.position, {
                                x: menuPos.x, y: menuPos.y, z: menuPos.z,
                                duration: 3.0, ease: 'expo.inOut',
                                onUpdate:   () => cameraA.lookAt(0, 0, 0),
                                onComplete: () => {
                                    appState = 'INTRO';
                                    uiOverlay.style.display       = 'flex';
                                    uiOverlay.style.pointerEvents = 'auto';
                                    gsap.set(uiOverlay, { opacity: 0 });
                                    gsap.to(uiOverlay,  { opacity: 1, duration: 1.5, ease: 'power2.out' });
                                    gsap.to(introLight, { intensity: 80, duration: 2 });
                                    // Reset screen mesh back to black canvas texture
                                    window._previewLive = false;
                                    if (window._screenMesh && screenTexture) {
                                        clearScreenCanvas();
                                        window._screenMesh.material.map     = screenTexture;
                                        window._screenMesh.material.opacity  = 1;
                                        window._screenMesh.material.needsUpdate = true;
                                    }
                                }
                            });
                        }
                    });
                }
            });

            gsap.to(transOverlay, { opacity: 0, duration: 0.6, delay: 0.1 });
        });
    });

    // ---------------------------------------------------------------------
    // SHUTDOWN
    // KnoxiaOS loses sync, collapses back into its carrier, then travels out
    // through the same signal tunnel before the visitor leaves the CRT.
    // ---------------------------------------------------------------------
    function resetOSAfterShutdown() {
        osArrivalPrepared = false;
        gsap.killTweensOf(osLayer);
        crtCanvas.style.display = 'none';
        crtCtx.clearRect(0, 0, crtCanvas.width, crtCanvas.height);
        window._previewLive = false;
        window._previewAlpha = 0;
        clearScreenCanvas();
        if (window._screenMesh && screenTexture) {
            window._screenMesh.material.map = screenTexture;
            window._screenMesh.material.needsUpdate = true;
        }

        stopSignalTransferAudio(true);
        signalTransferLayer.style.display = 'none';
        signalTransferLayer.style.opacity = '0';
        renderer.domElement.style.filter = '';
        resetStarFieldB();
        resetOSPreviewScreen();
        if (tunnelStarsA) tunnelStarsA.material.opacity = 0;

        activeScene = sceneA;
        activeCamera = cameraA;
        starFieldB.material.opacity = 0;
        cameraB.position.set(0, 0, 0);
        cameraB.fov = 75;
        cameraB.updateProjectionMatrix();
        if (starFieldA) starFieldA.material.opacity = 0.8;

        osLayer.style.display = 'none';
        osLayer.style.opacity = '1';
        osLayer.style.clipPath = '';
        osLayer.style.filter = '';
        osLayer.style.transform = '';
        osLayer.style.transformOrigin = '';
        osLayer.style.borderRadius = '';
        osLayer.style.boxShadow = '';
        osLayer.style.zIndex = '';
        gsap.set(osLayer, { clearProps:'transform,filter,borderRadius,boxShadow,transformOrigin,zIndex' });
        resetChannelMenu();
        resetTerminalEnvironment();
        resetCrashEnvironment();
        resetShellEnvironment();
        resetDiscEnvironment();
        resetPublicEnvironment();
        osLayer.innerHTML = `
            <div id="desktop"></div>
            <div id="start-menu"></div>
            <div id="taskbar"></div>
            <div id="menubar"         style="display:none;"></div>
            <div id="app-menu"        style="display:none;"></div>
            <div id="dock-container"  style="display:none;"><div id="dock"></div></div>
            <div id="taskbar-windows" style="display:none;"></div>
            <div id="system-tray"     style="display:none;"></div>
            <div id="clock"           style="display:none;"></div>
        `;
    }

    function finishShutdownAtMonitor() {
        gsap.to(transOverlay, {
            opacity:1, duration:0.32, ease:'power2.in',
            onComplete:function() {
                resetOSAfterShutdown();
                canvas.style.display = 'block';
                cameraA.position.set(0, 0, 4.5);
                cameraA.lookAt(0, 0, 0);
                gsap.to(transOverlay, {
                    opacity:0, duration:0.55, delay:0.08,
                    onComplete:function() {
                        gsap.to(cameraA.position, {
                            x:menuPos.x, y:menuPos.y, z:menuPos.z,
                            duration:3, ease:'expo.inOut',
                            onUpdate:function() { cameraA.lookAt(0,0,0); },
                            onComplete:function() {
                                appState = 'INTRO';
                                uiOverlay.style.display = 'flex';
                                uiOverlay.style.pointerEvents = 'auto';
                                gsap.set(uiOverlay, { opacity:0 });
                                gsap.to(uiOverlay, { opacity:1, duration:1.5, ease:'power2.out' });
                                gsap.to(introLight, { intensity:80, duration:2 });
                                startMonitorIdleEasterEgg();
                            },
                        });
                    },
                });
            },
        });
    }

    function startChannelMenuShutdown(){
        appState='SHUTTING_DOWN';
        if(ambientTrack.isPlaying){
            gsap.killTweensOf(ambientTrack.gain.gain);
            gsap.to(ambientTrack.gain.gain,{value:0,duration:.7,ease:'power2.in',onComplete:function(){if(ambientTrack.isPlaying)ambientTrack.stop();}});
        }
        if(bootSound.isPlaying)bootSound.stop();
        if(shutdownSound.buffer)shutdownSound.play();
        resetChannelMenu();
        channelMenuLayer.style.display='block';channelMenuLayer.style.opacity='1';channelMenuLayer.style.zIndex='190';
        const targetArt=channelTarget.querySelector('.knoxia-channel-art');
        gsap.set(targetArt,{opacity:0});
        const targetRect=channelTarget.getBoundingClientRect(),powerRect=channelPower.getBoundingClientRect();
        const targetX=targetRect.left+targetRect.width/2-window.innerWidth/2;
        const targetY=targetRect.top+targetRect.height/2-window.innerHeight/2;
        const scaleX=targetRect.width/window.innerWidth,scaleY=targetRect.height/window.innerHeight;
        const speed=reducedMotionEnabled()?.58:1;
        osLayer.style.zIndex='200';osLayer.style.transformOrigin='50% 50%';
        gsap.set(channelCursor,{left:targetRect.left+targetRect.width*.55,top:targetRect.top+targetRect.height*.5,opacity:0,scale:1});
        channelMenuTimeline=gsap.timeline();
        channelMenuTimeline
            .to(osLayer,{x:targetX,y:targetY,scaleX,scaleY,borderRadius:'17px',filter:'brightness(.96) saturate(.82)',duration:1.05*speed,ease:'power3.inOut'})
            .call(()=>{osLayer.style.display='none';gsap.set(targetArt,{opacity:1});channelTarget.classList.add('is-hovered');playChannelTone([784,659,523],.34,.032);})
            .to(channelCursor,{opacity:1,duration:.28*speed,ease:'power1.out'})
            .to(channelCursor,{left:powerRect.left+powerRect.width*.48,top:powerRect.top+powerRect.height*.46,duration:.88*speed,ease:'power2.inOut'})
            .call(()=>playChannelTone([520,390],.2,.026))
            .to(channelCursor,{scale:.82,duration:.1*speed,ease:'power2.in'})
            .to(channelCursor,{scale:1,duration:.12*speed,ease:'back.out(2)'})
            .to(channelMenuLayer,{filter:'brightness(.58) saturate(.52)',duration:.48*speed,ease:'power2.in'})
            .to(channelPowerGlow,{opacity:1,scale:1.7,duration:.18*speed,ease:'power2.out'},'-=.18')
            .to(channelMenuLayer.querySelectorAll('.knoxia-channel-grid,.knoxia-channel-header,.knoxia-channel-footer,.knoxia-channel-cursor'),{opacity:0,duration:.32*speed,ease:'power2.in'},'-=.08')
            .to(channelPowerGlow,{scale:.12,opacity:0,duration:.38*speed,ease:'power3.in'})
            .call(()=>{channelMenuTimeline=null;finishShutdownAtMonitor();});
    }

    function startTerminalShutdown(){
        appState='SHUTTING_DOWN';
        if(ambientTrack.isPlaying){
            gsap.killTweensOf(ambientTrack.gain.gain);
            gsap.to(ambientTrack.gain.gain,{value:0,duration:.65,ease:'power2.in',onComplete:()=>{if(ambientTrack.isPlaying)ambientTrack.stop();}});
        }
        if(bootSound.isPlaying)bootSound.stop();
        if(shutdownSound.buffer)shutdownSound.play();
        resetTerminalEnvironment();
        terminalTitle.textContent='KNOXIA SESSION CONTROL // TTY0';terminalPhase.textContent='GRAPHICAL SESSION TERMINATION';
        terminalLayer.style.display='block';terminalLayer.style.opacity='1';terminalLayer.style.zIndex='190';
        terminalStatuses.forEach((row,index)=>setTerminalStatus(index,['ACTIVE','MOUNT','LIVE','SYNC','VALID'][index]));
        gsap.set(terminalMeter,{width:'100%'});gsap.set(terminalFrame,{clipPath:'inset(0% 0 0% 0)',opacity:1});
        osLayer.style.zIndex='200';
        const speed=reducedMotionEnabled()?.62:1;
        const shutdownLines=[
            'root@knoxia:~# shutdown -h now',
            'init: switching to runlevel 0',
            'stopping buddy signal daemon .............. [OK]',
            'saving mixer state ......................... [OK]',
            'closing graphical session :0 ............... [OK]',
            'syncing recovered fragments ................ [OK]',
            'unmount: /archive/demos ..................... [OK]',
            'unmount: /home/ramsey ....................... [OK]',
            'EXT3-fs: clean filesystem, 0 orphaned nodes',
            'audio0: codec powered down',
            'System halted. It is now safe to leave 2004.'
        ];
        terminalTimeline=gsap.timeline();
        terminalTimeline
            .to(osLayer,{clipPath:'inset(49.8% 0 49.8% 0)',filter:'grayscale(1) brightness(1.8) contrast(1.3)',duration:.62*speed,ease:'steps(10)'})
            .call(()=>{osLayer.style.display='none';startTerminalTicks();appendTerminalLine(shutdownLines[0]);playTerminalTick(true);});
        let at=.72*speed;
        shutdownLines.slice(1).forEach((line,index)=>{
            terminalTimeline.call(()=>{
                appendTerminalLine(line,index===9?'warning':'');
                if(index===2)setTerminalStatus(2,'OFF','off');
                if(index===3)setTerminalStatus(3,'OFF','off');
                if(index===6)setTerminalStatus(1,'SAFE','off');
                if(index===8)setTerminalStatus(0,'HALT','off');
                if(index===9)setTerminalStatus(4,'CLOSED','off');
            },null,at);
            at+=(index<4?.11:.15)*speed;
        });
        terminalTimeline
            .to(terminalMeter,{width:'0%',duration:(at*.55),ease:'none'},.7*speed)
            .call(()=>{stopTerminalTicks();terminalPhase.textContent='SYSTEM HALT';playTerminalTick(true);},null,at+.12*speed)
            .to(terminalFrame,{filter:'brightness(1.8)',duration:.1*speed,ease:'none'},at+.3*speed)
            .to(terminalFrame,{clipPath:'inset(49.8% 0 49.8% 0)',filter:'brightness(.4)',duration:.42*speed,ease:'power3.in'},at+.4*speed)
            .to(terminalFrame,{opacity:0,duration:.18*speed,ease:'none'},at+.8*speed)
            .to(terminalLayer,{opacity:0,duration:.3*speed,ease:'none'},at+.9*speed)
            .call(()=>{terminalTimeline=null;finishShutdownAtMonitor();},null,at+1.22*speed);
    }

    function startCrashRecoveryShutdown(){
        appState='SHUTTING_DOWN';
        if(ambientTrack.isPlaying){
            gsap.killTweensOf(ambientTrack.gain.gain);
            gsap.to(ambientTrack.gain.gain,{value:0,duration:.5,ease:'power2.in',onComplete:()=>{if(ambientTrack.isPlaying)ambientTrack.stop();}});
        }
        if(bootSound.isPlaying)bootSound.stop();if(shutdownSound.buffer)shutdownSound.play();
        resetCrashEnvironment();
        crashCode.textContent='KNOXIA_POWER_STATE_EXCEPTION';crashDumpLabel.textContent='Recovering emergency shutdown state';
        crashRebootState.textContent='EMERGENCY HALT';crashRebootDetail.textContent='Flushing volatile archive buffers...';
        crashLayer.style.display='block';crashLayer.style.zIndex='400';
        const speed=reducedMotionEnabled()?.64:1,dumpState={value:0};
        crashTimeline=gsap.timeline();
        crashTimeline
            .to(osLayer,{x:-7,filter:'contrast(1.8) saturate(.12) hue-rotate(-72deg)',duration:.1*speed,ease:'steps(2)'})
            .to(osLayer,{x:11,duration:.08*speed,ease:'steps(2)'})
            .set(crashLayer,{opacity:1},.16*speed)
            .set(crashTear,{autoAlpha:1},.16*speed)
            .call(()=>playCrashTone('error'),null,.18*speed)
            .to(crashTear,{x:20,duration:.22*speed,ease:'steps(4)'},.16*speed)
            .call(()=>{osLayer.style.display='none';},null,.4*speed)
            .set(crashTear,{autoAlpha:0},.42*speed)
            .set(crashBsod,{autoAlpha:1},.44*speed)
            .to(dumpState,{value:100,duration:.9*speed,ease:'steps(10)',onUpdate:()=>{crashDump.textContent=String(Math.round(dumpState.value));}},.62*speed)
            .to(crashBsod,{opacity:0,duration:.08*speed,ease:'none'},1.62*speed)
            .set(crashReboot,{autoAlpha:1},1.78*speed)
            .call(()=>{appendCrashRecoveryLine('ARCHIVE BUFFERS ...... FLUSHED');playCrashTone('tick');},null,1.96*speed)
            .call(()=>appendCrashRecoveryLine('FILESYSTEM ........... CLEAN'),null,2.14*speed)
            .call(()=>{appendCrashRecoveryLine('POWER STATE .......... SAFE');crashRebootDetail.textContent='Emergency halt complete.';},null,2.32*speed)
            .to(crashRebootMeter,{width:'100%',duration:.72*speed,ease:'power1.inOut'},1.9*speed)
            .to(crashReboot,{opacity:0,duration:.2*speed,ease:'none'},2.72*speed)
            .set(crashPowerLine,{autoAlpha:1,scaleX:1,scaleY:1},2.78*speed)
            .to(crashPowerLine,{scaleX:.015,duration:.38*speed,ease:'power3.in'},2.84*speed)
            .to(crashPowerLine,{scaleY:8,opacity:0,duration:.2*speed,ease:'power2.in'},3.2*speed)
            .to(crashLayer,{opacity:0,duration:.22*speed,ease:'none'},3.34*speed)
            .call(()=>{crashTimeline=null;finishShutdownAtMonitor();},null,3.58*speed);
    }

    function startShellShutdown(){
        appState='SHUTTING_DOWN';
        if(ambientTrack.isPlaying){
            gsap.killTweensOf(ambientTrack.gain.gain);
            gsap.to(ambientTrack.gain.gain,{value:0,duration:.7,ease:'power2.in',onComplete:()=>{if(ambientTrack.isPlaying)ambientTrack.stop();}});
        }
        if(bootSound.isPlaying)bootSound.stop();if(shutdownSound.buffer)shutdownSound.play();
        resetShellEnvironment();shellLayer.style.display='block';shellLayer.style.opacity='1';shellLayer.style.zIndex='340';
        shellState.textContent='PACKING WINDOW TREE';shellDetail.textContent='46 OBJECTS // WRITING';
        const speed=reducedMotionEnabled()?.64:1;
        osLayer.style.zIndex='360';osLayer.style.transformOrigin='50% 50%';
        gsap.set(shellFrame,{width:'100vw',height:'100vh',opacity:0});gsap.set(shellReadout,{autoAlpha:0,y:8});gsap.set(shellProgress,{width:'100%'});
        shellTimeline=gsap.timeline();
        shellTimeline
            .to(osLayer,{filter:'brightness(.86) saturate(.68) contrast(1.08)',duration:.24*speed,ease:'steps(4)'})
            .call(()=>playShellTone(620,.09,.013),null,.22*speed)
            .to(shellFrame,{opacity:1,duration:.18*speed,ease:'none'},.2*speed)
            .to(osLayer,{scaleX:.42,scaleY:.42,borderRadius:'12px',boxShadow:'0 0 0 1px rgba(110,180,255,.7),0 0 50px rgba(48,112,205,.18)',duration:.82*speed,ease:'expo.inOut'},.34*speed)
            .to(shellFrame,{width:'42vw',height:'26.25vw',duration:.82*speed,ease:'expo.inOut'},.34*speed)
            .to(shellReadout,{autoAlpha:1,y:0,duration:.25*speed},.72*speed)
            .to(shellProgress,{width:'62%',duration:.58*speed,ease:'steps(8)'},.62*speed)
            .call(()=>{shellState.textContent='COMPRESSING DESKTOP OBJECT';shellDetail.textContent='KNOXIA.SHL // CHECKSUM 0317';playShellTone(480,.08,.012);},null,1.22*speed)
            .to(osLayer,{scaleX:.16,scaleY:.16,borderRadius:'18px',duration:.5*speed,ease:'back.in(1.15)'},1.26*speed)
            .to(shellFrame,{width:'16vw',height:'10vw',duration:.5*speed,ease:'back.in(1.15)'},1.26*speed)
            .to(shellProgress,{width:'28%',duration:.42*speed,ease:'steps(6)'},1.28*speed)
            .call(()=>{shellState.textContent='SEALING CARRIER';playShellTone(350,.12,.016);},null,1.82*speed)
            .to(osLayer,{scaleY:.008,filter:'brightness(1.65) saturate(.2)',duration:.38*speed,ease:'power3.in'},1.84*speed)
            .to(shellFrame,{height:'2px',duration:.38*speed,ease:'power3.in'},1.84*speed)
            .to(shellProgress,{width:'0%',duration:.34*speed,ease:'steps(5)'},1.86*speed)
            .call(()=>{osLayer.style.display='none';gsap.set(shellPacket,{autoAlpha:1,scale:.72});},null,2.24*speed)
            .to(shellFrame,{opacity:0,duration:.16*speed},2.24*speed)
            .to(shellReadout,{opacity:0,duration:.16*speed},2.24*speed)
            .to(shellPacket,{scale:1,duration:.42*speed,ease:'back.out(1.7)'},2.28*speed)
            .call(()=>playShellTone(760,.08,.012),null,2.72*speed)
            .to(shellPacket,{rotationX:12,y:18,duration:.25*speed,ease:'power1.inOut'},2.88*speed)
            .to(shellPacket,{y:window.innerHeight*.62,opacity:0,duration:.58*speed,ease:'power3.in'},3.1*speed)
            .to(shellFlash,{opacity:.6,duration:.06*speed,ease:'none'},3.42*speed)
            .to(shellFlash,{opacity:0,duration:.18*speed,ease:'none'},3.48*speed)
            .to(shellLayer,{opacity:0,duration:.25*speed,ease:'none'},3.58*speed)
            .call(()=>{shellTimeline=null;finishShutdownAtMonitor();},null,3.86*speed);
    }

    function startBurnedDiscShutdown(){
        appState='SHUTTING_DOWN';
        if(ambientTrack.isPlaying){gsap.killTweensOf(ambientTrack.gain.gain);gsap.to(ambientTrack.gain.gain,{value:0,duration:.65,ease:'power2.in',onComplete:()=>{if(ambientTrack.isPlaying)ambientTrack.stop();}});}
        if(bootSound.isPlaying)bootSound.stop();if(shutdownSound.buffer)shutdownSound.play();
        resetDiscEnvironment();discLayer.style.display='block';discLayer.style.opacity='1';discLayer.style.zIndex='340';
        discPlayButton.classList.add('is-selected');discPlaybackLabel.textContent='REC';discPlaybackIcon.textContent='●';discCounter.textContent='00:42:17';gsap.set(discPointer,{opacity:0});
        const speed=reducedMotionEnabled()?.62:1,screenRect=discScreen.getBoundingClientRect();osLayer.style.zIndex='350';osLayer.style.transformOrigin='50% 50%';
        const targetX=screenRect.left+screenRect.width/2-window.innerWidth/2,targetY=screenRect.top+screenRect.height/2-window.innerHeight/2;
        discTimeline=gsap.timeline();
        discTimeline
            .to(discScreen,{opacity:0,duration:.16*speed,ease:'none'})
            .to(discTracking,{opacity:.55,y:'108vh',duration:.36*speed,ease:'steps(5)'},.05*speed)
            .to(osLayer,{scaleX:screenRect.width/window.innerWidth,scaleY:screenRect.height/window.innerHeight,x:targetX,y:targetY,borderRadius:'2px',filter:'contrast(1.18) saturate(.82)',boxShadow:'0 12px 45px rgba(0,0,0,.72)',duration:.82*speed,ease:'expo.inOut'},.08*speed)
            .call(()=>playDiscSound('eject'),null,.62*speed)
            .call(()=>{osLayer.style.display='none';gsap.set(discRecorded,{autoAlpha:1});playDiscSound('select');},null,.86*speed)
            .to(discRecorded,{scale:1,rotation:-2,duration:.44*speed,ease:'back.out(1.7)'},.88*speed)
            .to(discMenu,{filter:'brightness(.72) saturate(.7)',duration:.35*speed},.9*speed)
            .to(discRecorded,{opacity:0,scale:1.08,duration:.28*speed,ease:'power2.in'},1.62*speed)
            .call(()=>{discPlaybackLabel.textContent='EJECT';discPlaybackIcon.textContent='';gsap.set(discMedia,{autoAlpha:1});playDiscSound('eject');},null,1.82*speed)
            .to(discMedia,{scale:1,rotation:18,duration:.48*speed,ease:'back.out(1.4)'},1.84*speed)
            .to(discMedia,{rotation:390,y:window.innerHeight*.72,scale:.82,opacity:0,duration:.9*speed,ease:'power3.in'},2.36*speed)
            .to(discMenu,{opacity:0,filter:'blur(4px)',duration:.44*speed,ease:'power2.in'},2.72*speed)
            .to(discLayer,{opacity:0,duration:.3*speed,ease:'none'},3.08*speed)
            .call(()=>{discTimeline=null;finishShutdownAtMonitor();},null,3.4*speed);
    }

    function startPublicAccessShutdownLegacy(){
        appState='SHUTTING_DOWN';
        if(ambientTrack.isPlaying){gsap.killTweensOf(ambientTrack.gain.gain);gsap.to(ambientTrack.gain.gain,{value:0,duration:.55,ease:'power2.in',onComplete:()=>{if(ambientTrack.isPlaying)ambientTrack.stop();}});}
        if(bootSound.isPlaying)bootSound.stop();if(shutdownSound.buffer)shutdownSound.play();
        resetPublicEnvironment();publicLayer.classList.add('is-exe-shutdown');publicLayer.style.display='block';publicLayer.style.opacity='1';publicLayer.style.zIndex='360';
        const speed=reducedMotionEnabled()?.5:1.7,endRect=publicEndTask.getBoundingClientRect();osLayer.style.zIndex='350';osLayer.style.transformOrigin='50% 50%';
        publicTimeline=gsap.timeline();
        publicTimeline
            .to(osLayer,{filter:'grayscale(.35) brightness(.78)',duration:.65*speed,ease:'power1.inOut'})
            .to(publicShutdown,{autoAlpha:1,scale:1,duration:.48*speed,ease:'back.out(1.3)'},.72*speed)
            .to(publicCursor,{autoAlpha:1,left:endRect.left+endRect.width/2,top:endRect.top+endRect.height/2,duration:.8*speed,ease:'power2.inOut'},2.05*speed)
            .to(publicCursor,{scale:.75,duration:.1*speed,yoyo:true,repeat:1},2.92*speed)
            .call(()=>{playPublicSound('take');publicShutdown.querySelector('strong').textContent='ACCESS DENIED.';publicShutdown.querySelector('p').textContent='K-BIT.EXE cannot be ended by this user.';},null,3.16*speed)
            .to(publicShutdown,{x:-8,duration:.07*speed,yoyo:true,repeat:7,ease:'steps(2)'},3.2*speed)
            .to(publicCursor,{autoAlpha:0,duration:.2*speed},3.9*speed)
            .to(publicShutdown,{autoAlpha:0,duration:.28*speed,ease:'none'},4.12*speed)
            .call(()=>{publicLayer.classList.add('is-exe-corrupt');publicSpeech.innerHTML='You tried to close me.<br><b>After I let you in.</b><i></i>';playPublicSound('static');},null,4.5*speed)
            .to(publicMascot,{autoAlpha:1,scale:1,y:0,duration:.62*speed,ease:'steps(6)'},4.55*speed)
            .to(publicSpeech,{autoAlpha:1,scale:1,duration:.4*speed,ease:'steps(4)'},5.0*speed)
            .to(osLayer,{x:-7,filter:'grayscale(1) contrast(2) brightness(.45) drop-shadow(5px 0 #790016)',duration:.08*speed,yoyo:true,repeat:7,ease:'steps(2)'},6.6*speed)
            .to(publicBlackout,{autoAlpha:1,duration:.55*speed,ease:'none'},7.35*speed)
            .call(()=>{publicBlackoutCopy.textContent='I SAID I\'D SEE YOU INSIDE.';playPublicSound('static');},null,8.15*speed)
            .to(publicBlackoutCopy,{opacity:0,duration:.35*speed},10.05*speed)
            .to(publicPortrait,{autoAlpha:1,scale:1,duration:.55*speed,ease:'steps(7)'},10.35*speed)
            .to(publicBlood,{autoAlpha:1,duration:.8*speed},10.45*speed)
            .to(publicBlood.querySelectorAll('i'),{height:(index)=>['58vh','46vh','74vh','52vh','68vh'][index],duration:2.8*speed,stagger:.18*speed,ease:'power1.in'},10.46*speed)
            .call(()=>{publicPortraitCopy.textContent='YOU CANNOT END WHAT YOU STARTED.';},null,11.0*speed)
            .call(()=>{osLayer.style.display='none';},null,11.2*speed)
            .to(publicPortrait,{autoAlpha:0,duration:.15*speed,ease:'none'},12.8*speed)
            .to(publicFinal,{autoAlpha:1,duration:.25*speed,ease:'none'},13.0*speed)
            .call(()=>playPublicSound('fright'),null,13.15*speed)
            .to(publicFinal,{autoAlpha:0,duration:.2*speed,ease:'none'},15.25*speed)
            .to(publicFlash,{opacity:.7,duration:.06*speed,ease:'none'},15.42*speed)
            .to(publicFlash,{opacity:0,duration:.16*speed,ease:'none'},15.48*speed)
            .to(publicLayer,{opacity:0,duration:.4*speed,ease:'none'},15.65*speed)
            .call(()=>{publicTimeline=null;finishShutdownAtMonitor();},null,16.08*speed);
    }

    function startPublicAccessShutdown(){
        appState='SHUTTING_DOWN';
        if(ambientTrack.isPlaying){gsap.killTweensOf(ambientTrack.gain.gain);gsap.to(ambientTrack.gain.gain,{value:0,duration:.55,ease:'power2.in',onComplete:()=>{if(ambientTrack.isPlaying)ambientTrack.stop();}});}
        if(bootSound.isPlaying)bootSound.stop();if(shutdownSound.buffer)shutdownSound.play();
        resetPublicEnvironment();publicLayer.classList.add('is-exe-shutdown');publicLayer.style.display='block';publicLayer.style.opacity='1';publicLayer.style.zIndex='360';
        const endRect=publicEndTask.getBoundingClientRect();osLayer.style.zIndex='350';osLayer.style.transformOrigin='50% 50%';
        publicTimeline=gsap.timeline();
        publicTimeline
            .to(osLayer,{filter:'grayscale(.38) brightness(.8)',duration:.7,ease:'power1.inOut'},0)
            .to(publicShutdown,{autoAlpha:1,scale:1,duration:.48,ease:'back.out(1.3)'},.8)
            .to(publicCursor,{autoAlpha:1,left:endRect.left+endRect.width/2,top:endRect.top+endRect.height/2,duration:.85,ease:'power2.inOut'},2.2)
            .to(publicCursor,{scale:.74,duration:.09,yoyo:true,repeat:1},3.1)
            .call(()=>{playPublicSound('take');publicShutdown.querySelector('strong').textContent='ACCESS DENIED.';publicShutdown.querySelector('p').textContent='K-BIT.EXE cannot be ended by this user.';},null,3.34)
            .to(publicShutdown,{x:-8,duration:.07,yoyo:true,repeat:7,ease:'steps(2)'},3.42)
            .to(publicCursor,{autoAlpha:0,duration:.15},4.3)
            .call(()=>{publicPhotoTitle.textContent='C:\\WINDOWS\\TEMP\\KBIT_0317.JPG';publicPhotoLoading.textContent='This file is in use by another person or program.';gsap.set(publicPhotoLoading,{autoAlpha:1});gsap.set(publicPhotoImage,{opacity:.28,filter:'brightness(.22) grayscale(1) blur(4px)'});playPublicSound('static');},null,5.3)
            .to(publicShutdown,{autoAlpha:0,duration:.2},5.35)
            .to(publicPhoto,{autoAlpha:1,scale:1,duration:.48,ease:'steps(5)'},5.55)
            .to(publicPhotoLoading,{autoAlpha:0,duration:.15},7.85)
            .to(publicPhotoImage,{opacity:.72,filter:'brightness(.5) grayscale(.72) contrast(1.35)',duration:2.3,ease:'steps(10)'},8.05)
            .call(()=>{publicPhotoTitle.textContent='YOU CANNOT UNINSTALL A PHOTOGRAPH';playPublicSound('static');},null,10.6)
            .to(publicPhotoImage,{opacity:1,scale:1.08,filter:'brightness(.74) contrast(1.55) saturate(.55)',duration:2.2,ease:'power1.in'},10.85)
            .to(osLayer,{x:-7,filter:'grayscale(1) contrast(2.1) brightness(.35) drop-shadow(6px 0 #790016)',duration:.08,yoyo:true,repeat:9,ease:'steps(2)'},12.8)
            .to(publicBlackout,{autoAlpha:1,duration:.35,ease:'none'},13.45)
            .call(()=>{osLayer.style.display='none';publicBlackoutCopy.textContent='UNINSTALL COMPLETE';playPublicSound('static');},null,14.1)
            .call(()=>{publicBlackoutCopy.textContent='1 FILE COULD NOT BE REMOVED';},null,16.65)
            .to(publicBlackoutCopy,{opacity:0,duration:.2},18.65)
            .to(publicPortrait,{autoAlpha:1,scale:1,duration:.65,ease:'steps(7)'},18.95)
            .call(()=>{publicPortraitCopy.textContent='I SAVED A COPY.';},null,19.75)
            .to(publicPortrait,{filter:'brightness(.78) contrast(1.35)',duration:2.5,ease:'steps(10)'},20.0)
            .call(()=>{publicPortraitCopy.textContent='YOU CANNOT DELETE WHAT IS LOOKING AT YOU.';playPublicSound('static');},null,22.65)
            .to(publicPortrait,{autoAlpha:0,duration:.1,ease:'none'},25.0)
            .to(publicFinal,{autoAlpha:1,duration:.2,ease:'none'},25.15)
            .call(()=>playPublicSound('fright'),null,25.35)
            .to(publicFinal,{autoAlpha:0,duration:.2,ease:'none'},27.5)
            .to(publicFlash,{opacity:.65,duration:.05,ease:'none'},27.72)
            .to(publicFlash,{opacity:0,duration:.15,ease:'none'},27.78)
            .to(publicLayer,{opacity:0,duration:.38,ease:'none'},27.95)
            .call(()=>{publicTimeline=null;finishShutdownAtMonitor();},null,28.4);
        if(reducedMotionEnabled())publicTimeline.timeScale(3.1);
    }


    window.addEventListener('knoxiaos:shutdown', () => {
        if (appState !== 'OS_ACTIVE') return;
        if(activeTransitionMode==='channel'){
            startChannelMenuShutdown();
            return;
        }
        if(activeTransitionMode==='terminal'){
            startTerminalShutdown();
            return;
        }
        if(activeTransitionMode==='crash'){
            startCrashRecoveryShutdown();
            return;
        }
        if(activeTransitionMode==='shell'){
            startShellShutdown();
            return;
        }
        if(activeTransitionMode==='disc'){
            startBurnedDiscShutdown();
            return;
        }
        if(activeTransitionMode==='public'){
            startPublicAccessShutdown();
            return;
        }
        appState = 'SHUTTING_DOWN';

        if (ambientTrack.isPlaying) {
            gsap.killTweensOf(ambientTrack.gain.gain);
            gsap.to(ambientTrack.gain.gain, {
                value:0, duration:0.72, ease:'power2.in',
                onComplete:function() { if (ambientTrack.isPlaying) ambientTrack.stop(); },
            });
        }
        if (bootSound.isPlaying) bootSound.stop();
        if (shutdownSound.buffer) shutdownSound.play();

        resetStarFieldB();
        syncSignalTargetWallpaper();
        drawSignalTarget(performance.now(), 1);
        osScreenMesh.material.opacity = 1;
        osScreenGlow.material.opacity = 0.78;
        cameraB.position.set(0, 0, -(TUNNEL_LENGTH * 0.92));
        cameraB.lookAt(0, 0, OS_SCREEN_Z);
        cameraB.fov = reducedMotionEnabled() ? 83 : 103;
        cameraB.updateProjectionMatrix();
        activeScene = sceneB;
        activeCamera = cameraB;
        canvas.style.display = 'block';
        starFieldB.material.opacity = 0;
        beginSignalTermination();
        updateSignalTermination(0, performance.now());

        gsap.killTweensOf(osLayer);
        const reduceShutdownMotion = reducedMotionEnabled();
        const collapseDuration = reduceShutdownMotion ? 0.42 : 0.72;
        gsap.to(osLayer, {
            clipPath:'inset(49.8% 0 49.8% 0)',
            filter:reduceShutdownMotion
                ? 'brightness(1.35) saturate(.7) contrast(1.1)'
                : 'brightness(2.15) saturate(.34) contrast(1.3) drop-shadow(4px 0 rgba(255,45,70,.34)) drop-shadow(-4px 0 rgba(35,90,255,.44))',
            transform:reduceShutdownMotion ? 'none' : 'scale(1.006)',
            duration:collapseDuration,
            ease:reduceShutdownMotion ? 'power1.in' : 'steps(12)',
            onUpdate:function() {
                updateSignalTermination(this.progress() * 0.12, performance.now());
            },
            onComplete:function() {
                osLayer.style.display = 'none';
                flyBackThroughStars(finishShutdownAtMonitor);
            },
        });
    });


    // -- CRT flicker (over OS) ---------------------------------------------
    // Simulates the monitor dying - scanlines flicker and intensity pulses
    function playCRTFlicker(onComplete) {
        const w = crtCanvas.width, h = crtCanvas.height;
        const DURATION = 900;
        const start    = performance.now();

        function tick(now) {
            const t = Math.min((now - start) / DURATION, 1);

            crtCtx.clearRect(0, 0, w, h);

            // Scanline overlay - intensifies over time
            const scanAlpha = Math.min(t * 0.5, 0.35);
            for (let y = 0; y < h; y += 2) {
                crtCtx.fillStyle = `rgba(0,0,0,${scanAlpha})`;
                crtCtx.fillRect(0, y, w, 1);
            }

            // Random brightness flicker
            const flicker = Math.sin(now * 0.06) * 0.5 + 0.5;
            const glitch  = t > 0.6 && Math.random() < 0.3 * t;

            if (glitch) {
                // Horizontal shift artifact
                const shiftY = Math.random() * h;
                const shiftH = Math.random() * 20 + 4;
                const shiftX = (Math.random() - 0.5) * 18 * t;
                crtCtx.save();
                crtCtx.globalAlpha = 0.15 * t;
                crtCtx.fillStyle   = `rgba(255,255,255,0.12)`;
                crtCtx.fillRect(0, shiftY, w, shiftH);
                crtCtx.restore();
            }

            // Overall white flash that pulses
            const pulseAlpha = flicker * t * 0.12;
            crtCtx.fillStyle = `rgba(255,255,255,${pulseAlpha})`;
            crtCtx.fillRect(0, 0, w, h);

            if (t < 1) requestAnimationFrame(tick);
            else onComplete();
        }
        requestAnimationFrame(tick);
    }

    // -- CRT collapse -------------------------------------------------------
    // Screen shrinks to a bright horizontal line, then fades
    function playCRTCollapse(onComplete) {
        // Prevent double-running - cancel any existing collapse
        if (window._crtCollapseRunning) return;
        window._crtCollapseRunning = true;

        // Ensure canvas is sized
        if (!crtCanvas.width || !crtCanvas.height) {
            crtCanvas.width  = window.innerWidth;
            crtCanvas.height = window.innerHeight;
        }
        const w  = crtCanvas.width  || window.innerWidth;
        const h  = crtCanvas.height || window.innerHeight;
        const cy = h / 2;
        const COLLAPSE = 200, HOLD = 180, FADE = 320;
        let   phase = 'collapse', phaseStart = performance.now();

        function tick(now) {
            if (!now || !isFinite(now)) { requestAnimationFrame(tick); return; }

            // Hard guard - if dimensions are bad, skip frame
            if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) {
                requestAnimationFrame(tick);
                return;
            }

            try {
            const e = now - phaseStart;
            crtCtx.fillStyle = 'black';
            crtCtx.fillRect(0, 0, w, h);

            if (phase === 'collapse') {
                const t     = Math.min(e / COLLAPSE, 1);
                const beamH = Math.max(2, (1 - Math.pow(t, 0.5)) * h);
                const beamY = Math.max(0, cy - beamH / 2);
                const y0    = Math.max(0, beamY - 30);
                const y1    = Math.min(h, beamY + beamH + 30);

                if (isFinite(y0) && isFinite(y1) && y1 > y0) {
                    const glow = crtCtx.createLinearGradient(0, y0, 0, y1);
                    glow.addColorStop(0,   'rgba(160,255,185,0)');
                    glow.addColorStop(0.5, `rgba(180,255,200,${(1-t)*0.1})`);
                    glow.addColorStop(1,   'rgba(160,255,185,0)');
                    crtCtx.fillStyle = glow;
                    crtCtx.fillRect(0, y0, w, y1 - y0);
                }

                const cy0 = Math.max(0, beamY);
                const cy1 = Math.min(h, beamY + beamH);
                if (isFinite(cy0) && isFinite(cy1) && cy1 > cy0) {
                    const core = crtCtx.createLinearGradient(0, cy0, 0, cy1);
                    core.addColorStop(0,   'rgba(220,255,235,0)');
                    core.addColorStop(0.5, 'rgba(255,255,255,1)');
                    core.addColorStop(1,   'rgba(220,255,235,0)');
                    crtCtx.fillStyle = core;
                    crtCtx.fillRect(0, cy0, w, Math.max(2, cy1 - cy0));
                }

                if (t >= 1) { phase = 'hold'; phaseStart = performance.now(); }
                requestAnimationFrame(tick);

            } else if (phase === 'hold') {
                const flicker = 0.75 + Math.sin(e * 0.14) * 0.25;
                const glow = crtCtx.createLinearGradient(0, cy-16, 0, cy+16);
                glow.addColorStop(0,   'rgba(160,255,185,0)');
                glow.addColorStop(0.5, `rgba(200,255,220,${0.16*flicker})`);
                glow.addColorStop(1,   'rgba(160,255,185,0)');
                crtCtx.fillStyle = glow; crtCtx.fillRect(0, cy-16, w, 32);
                crtCtx.fillStyle = `rgba(255,255,255,${flicker})`;
                crtCtx.fillRect(0, cy-1, w, 2);

                if (e >= HOLD) { phase = 'fade'; phaseStart = performance.now(); }
                requestAnimationFrame(tick);

            } else {
                const t   = Math.min(e / FADE, 1);
                const a   = Math.pow(1-t, 1.2);
                const gy0 = Math.max(0, cy - 12);
                const gy1 = Math.min(h, cy + 12);
                if (isFinite(gy0) && isFinite(gy1) && gy1 > gy0) {
                    const glow = crtCtx.createLinearGradient(0, gy0, 0, gy1);
                    glow.addColorStop(0,   'rgba(160,255,185,0)');
                    glow.addColorStop(0.5, `rgba(200,255,220,${a*0.12})`);
                    glow.addColorStop(1,   'rgba(160,255,185,0)');
                    crtCtx.fillStyle = glow;
                    crtCtx.fillRect(0, gy0, w, gy1 - gy0);
                }
                crtCtx.fillStyle = `rgba(255,255,255,${a})`;
                crtCtx.fillRect(0, cy-1, w, 2);

                if (t >= 1) { crtCtx.clearRect(0,0,w,h); window._crtCollapseRunning = false; onComplete(); return; }
                requestAnimationFrame(tick);
            }
            } catch(err) {
                // If any drawing fails, skip frame and continue
                requestAnimationFrame(tick);
            }
        }
        requestAnimationFrame(tick);
    }

    // -- Fly backward through the phosphor raster ---------------------------
    // Reverse of entry: starts at lock speed, then decelerates toward glass.
    function flyBackThroughStars(onComplete) {
        const TOTAL_MS   = 4200;
        const TOTAL_DIST = TUNNEL_LENGTH * 0.92;
        const startZ     = -TOTAL_DIST;
        const startTime  = performance.now();
        let driftAngle   = 0;

        function tick(now) {
            const elapsed = now - startTime;
            const t       = Math.min(elapsed / TOTAL_MS, 1);
            const reduceMotion = reducedMotionEnabled();
            updateSignalTermination(0.12 + t * 0.88, now);

            // Single continuous deceleration - exact mirror of the entry curve.
            const eased = 1 - Math.pow(1 - t, 2.8);

            const camZ = startZ + eased * TOTAL_DIST;
            cameraB.position.z = camZ;

            // Gentle drift returns as we slow down
            driftAngle += 0.008;
            const driftAmt = Math.pow(Math.max(0, t * 1.4 - 0.4), 2) * 0.5;
            cameraB.position.x = Math.sin(driftAngle * 0.7) * driftAmt;
            cameraB.position.y = Math.cos(driftAngle * 0.5) * driftAmt;
            cameraB.lookAt(cameraB.position.x * 0.3, cameraB.position.y * 0.3, camZ - 100);

            // FOV narrows smoothly back to normal as we decelerate
            cameraB.fov = (reduceMotion ? 83 : 103) - Math.pow(t, 2) * (reduceMotion ? 8 : 28);
            cameraB.updateProjectionMatrix();
            renderer.domElement.style.filter = reduceMotion
                ? `contrast(${1.04 - t * 0.04})`
                : `contrast(${1.16 - t * 0.16}) saturate(${0.78 + t * 0.22})`;

            // Exact inverse of arrival: the complete desktop destabilizes,
            // breaks back into raster slices, and yields to the RGB tunnel.
            const targetRelease = THREE.MathUtils.clamp(t / 0.32, 0, 1);
            drawSignalTarget(now, 1 - targetRelease);
            starFieldB.material.opacity = Math.min(t * 3.5, 0.9);
            osScreenMesh.material.opacity = Math.max(0, 1 - targetRelease);
            osScreenGlow.material.opacity = Math.max(0, 0.78 * (1 - targetRelease));

            if (t < 1) requestAnimationFrame(tick);
            else {
                renderer.domElement.style.filter = '';
                endSignalTransfer();
                onComplete();
            }
        }
        requestAnimationFrame(tick);
    }

    // ---------------------------------------------------------------------
    // MODEL LOADING
    // ---------------------------------------------------------------------
    const loader = new GLTFLoader();
    loader.load('./crt_monitor.glb', (gltf) => {
        monitorGroup = gltf.scene;
        sceneA.add(monitorGroup);
        monitorGroup.rotation.y = -Math.PI / 2;
        monitorGroup.position.y = -3.5;
        monitorGroup.scale.set(0, 0, 0);

        // Map canvas texture onto screen mesh (black by default)
        screenTexture = new THREE.CanvasTexture(screenCanvas);

        // -- Render target for star scene preview --------------------------
        // Created once. We render sceneB into it (one frame, static) when
        // the user clicks Enter, then show that on the screen mesh.
        const previewRT = new THREE.WebGLRenderTarget(512, 384, {
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
        });
        // Static preview camera - fixed at start of tunnel, never moves
        const previewCam = new THREE.PerspectiveCamera(75, 512 / 384, 0.1, 3000);
        previewCam.position.set(0, 0, 0);
        previewCam.lookAt(0, 0, -1);

        // Store refs for use in enter handler
        window._previewRT  = previewRT;
        window._previewCam = previewCam;

        let screenMesh = null;
        monitorGroup.traverse(child => {
            if (child.name === 'RM_Monitor_Type_2_(CRT)_Screen_Surface001_0') {
                child.material = new THREE.MeshBasicMaterial({
                    map: screenTexture, // starts black
                    transparent: true,
                    opacity: 1,
                });
                screenMesh = child;
                window._screenMesh = child;
            }
        });

        gsap.to(monitorGroup.scale, { x:1, y:1, z:1, duration:2, ease:'power4.out' });
        gsap.to(starFieldA.material, { opacity:0.8, duration:3, delay:0.5 });
        gsap.to(introLight,          { intensity:80, duration:2.5 });

        appState = 'INTRO';
        gsap.to(uiOverlay, { opacity:1, duration:1.5 });

        // Start idle easter egg - triggers after 12 seconds of inactivity
        startMonitorIdleEasterEgg();
    });

    // -- Monitor idle easter egg -------------------------------------------
    // Draws text directly onto the CRT screen mesh via CanvasTexture.
    function startMonitorIdleEasterEgg() {
        const MESSAGES = [
            'enter the experience. cmon',
            'wtf you waiting for',
            'what happened to lil pump...',
            'still here? really?',
            '...How About Now?',
            'gakfsjgklafdsjgakljdhfgjdgkgjdkjgdklgdkdghs4hjafljghadfljghughsairofghiauoh7290456y1074895HEEEEEEEEEEEEEEYYYYYYYHOWUDOING???????????????HIHIHHIHIHIHIHIHNONOEWILLREADTHISPROBABLYBUTAYEIFYOUARE.... ILY <3gasffguhipfghy13r08t1y3804 END OF TRANSMISSIONSYKE LMFAO YALL THOGHT??????? Just enter experience please....................................................................................................................................................................................................................................................................................',
            'shoutout claude for this',
            'very buggy btw',
            'miley cyrus the goat',
            "the experience won't bite.",
        ];
        const chosen = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];

        let eggRAF    = null;
        let eggActive = false;
        let typedLen  = 0;
        let blinkOn   = true;
        let lastBlink = 0;
        let lastType  = 0;
        let phase     = 'typing';
        const TYPE_SPEED  = 60;
        const BLINK_SPEED = 530;
        const W = screenCanvas.width;
        const H = screenCanvas.height;

        const idleTimer = setTimeout(() => {
            if (appState !== 'INTRO' || window._terminalOpen) return;
            eggActive = true;

            function drawEgg(now) {
                if (!eggActive || appState !== 'INTRO' || window._terminalOpen) {
                    clearScreenCanvas();
                    return;
                }
                eggRAF = requestAnimationFrame(drawEgg);
                window._eggRAF = eggRAF;

                screenCtx.fillStyle = '#000';
                screenCtx.fillRect(0, 0, W, H);

                if (phase === 'typing') {
                    if (now - lastType > TYPE_SPEED) {
                        lastType = now;
                        if (typedLen < chosen.length) typedLen++;
                        else { phase = 'blinking'; lastBlink = now; }
                    }
                }
                if (phase === 'blinking') {
                    if (now - lastBlink > BLINK_SPEED) { lastBlink = now; blinkOn = !blinkOn; }
                }

                const display = chosen.slice(0, typedLen) + (phase === 'blinking' ? (blinkOn ? '|' : ' ') : '|');

                screenCtx.font         = "16px 'Courier New', monospace";
                screenCtx.textAlign    = 'center';
                screenCtx.textBaseline = 'middle';
                screenCtx.shadowColor  = 'rgba(0, 0, 0, 0.7)';
                screenCtx.shadowBlur   = 10;
                screenCtx.fillStyle    = 'rgba(255, 255, 255, 0.95)';
                screenCtx.fillText(display, W / 2, H / 2);
                screenCtx.shadowBlur   = 0;

                if (screenTexture) screenTexture.needsUpdate = true;
            }

            eggRAF = requestAnimationFrame(drawEgg);
        }, 12000);

        const cancelEgg = () => {
            clearTimeout(idleTimer);
            eggActive = false;
            if (eggRAF) cancelAnimationFrame(eggRAF);
            clearScreenCanvas();
        };

        document.getElementById('enter-btn')?.addEventListener('click', cancelEgg, { once: true });
    }

    // ---------------------------------------------------------------------
    // RENDER LOOP - renders whichever scene is active
    // ---------------------------------------------------------------------
    let lastTime = performance.now();
    let lastSceneATwinkle = 0;

    function animate() {
        requestAnimationFrame(animate);
        const now   = performance.now();
        const delta = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        // Scene A maintenance
        if (activeScene === sceneA) {
            if (starFieldA && now - lastSceneATwinkle >= 50) {
                lastSceneATwinkle = now;
                // starFieldA.rotation.y += delta * 0.002; // static starfield
                const colors = starFieldA.geometry.attributes.color;
                for (let i = 0; i < starOffsetsA.length; i++) {
                    const tw = Math.sin((now*0.001) + starOffsetsA[i]) * 0.3 + 0.7;
                    colors.setXYZ(i, tw, tw, tw);
                }
                colors.needsUpdate = true;
            }

            for (let i = shootingStars.length-1; i >= 0; i--) {
                const s  = shootingStars[i];
                const ud = s.userData;
                ud.life  = Math.min(ud.maxLife, ud.life + delta*0.55);
                let opacity;
                if (ud.life < ud.fadeInEnd)           opacity = ud.life/ud.fadeInEnd;
                else if (ud.life > ud.fadeOutStart)   opacity = 1-(ud.life-ud.fadeOutStart)/(ud.maxLife-ud.fadeOutStart);
                else                                  opacity = 1;
                s.material.opacity = Math.max(0,Math.min(1,opacity));
                s.position.addScaledVector(ud.velocity, delta * shootingStarTimeDirection);
                if (ud.life >= ud.maxLife) {
                    sceneA.remove(s); s.geometry.dispose(); s.material.dispose(); shootingStars.splice(i,1);
                }
            }

            if (monitorGroup && appState === 'INTRO') {
                raycaster.setFromCamera(mouse, activeCamera);
                const hits = raycaster.intersectObjects(monitorGroup.children, true);
                document.body.style.cursor = hits.length > 0 ? 'pointer' : 'default';
            }
        } else {
            document.body.style.cursor = 'default';
        }

        // Free flight movement
        if (flightActive) {
            flightForward.set(0,0,-1).applyQuaternion(cameraA.quaternion);
            flightRight.set(1,0,0).applyQuaternion(cameraA.quaternion);
            const spd = (flightKeys.shift ? flightSpeedBoost : flightSpeed) * timeSlipMotionScale;
            if (flightKeys.w) cameraA.position.addScaledVector(flightForward,  spd*delta);
            if (flightKeys.s) cameraA.position.addScaledVector(flightForward, -spd*delta);
            if (flightKeys.a) cameraA.position.addScaledVector(flightRight,   -spd*delta);
            if (flightKeys.d) cameraA.position.addScaledVector(flightRight,    spd*delta);
            if (flightKeys.q) cameraA.position.addScaledVector(flightUp,      -spd*delta);
            if (flightKeys.e) cameraA.position.addScaledVector(flightUp,       spd*delta);
        }

        if (activeScene === sceneA) {
            updateRelay(delta, now);
            updateGhostDesktop(delta, now);
            updateSignalField(delta, now);
        }

        renderer.autoClear = true;
        renderer.clearDepth();
        renderer.render(activeScene, activeCamera);

        // -- Phosphor pulse -------------------------------------------------
        if (activeScene === sceneB && starFieldB) {
            const colors  = starFieldB.geometry.attributes.color;
            const base    = starFieldB.geometry.userData.baseColors;
            const offsets = starFieldB.geometry.userData.twinkleOffsets;
            const speeds  = starFieldB.geometry.userData.twinkleSpeeds;
            const t       = performance.now() * 0.001;
            for (let i = 0; i < colors.count; i++) {
                const twinkle = 0.84 + Math.sin(t * speeds[i] + offsets[i]) * 0.16;
                colors.setXYZ(i,
                    base[i*3]   * twinkle,
                    base[i*3+1] * twinkle,
                    base[i*3+2] * twinkle
                );
            }
            colors.needsUpdate = true;
        }

        // -- Live monitor screen preview ------------------------------------
        if (window._previewLive && window._previewRT && window._previewCam && monitorGroup && now - lastPreviewFrame >= 66) {
            lastPreviewFrame = now;
            const transitionPreview = appState === 'TRANSITIONING';
            if (transitionPreview) {
                window._previewCam.position.set(0, 0, 0);
                window._previewCam.lookAt(0, 0, -1);
                window._previewCam.fov = 75;
            } else {
                window._previewCam.position.copy(cameraA.position);
                window._previewCam.quaternion.copy(cameraA.quaternion);
                window._previewCam.fov = cameraA.fov;
            }
            window._previewCam.aspect = 512 / 384;
            window._previewCam.updateProjectionMatrix();

            // The transition preview shows the phosphor world already alive
            // behind the glass; normal previewing still reflects exterior space.
            monitorGroup.visible = false;
            renderer.setRenderTarget(window._previewRT);
            renderer.render(transitionPreview ? sceneB : sceneA, window._previewCam);
            renderer.setRenderTarget(null);
            monitorGroup.visible = true;

            // Read render target pixels and draw onto screenCanvas with alpha
            // This keeps the mesh material opaque - no transparent flash ever
            const alpha = window._previewAlpha ?? 1;
            const W = screenCanvas.width, H = screenCanvas.height;

            // Black base
            screenCtx.fillStyle = '#000';
            screenCtx.fillRect(0, 0, W, H);

            // Draw render target content via the reusable ImageData buffer
            // Three.js render target - read pixels - draw on canvas
            renderer.readRenderTargetPixels(window._previewRT, 0, 0, W, H, previewPixelBuffer);

            // Flip Y (WebGL is bottom-up, canvas is top-down)
            for (let y = 0; y < H; y++) {
                const srcRow = (H - 1 - y) * W * 4;
                const dstRow = y * W * 4;
                previewImageData.data.set(previewPixelBuffer.subarray(srcRow, srcRow + W * 4), dstRow);
            }

            // Draw with alpha blend onto canvas
            previewOffscreenCtx.putImageData(previewImageData, 0, 0);

            screenCtx.globalAlpha = alpha;
            screenCtx.drawImage(previewOffscreen, 0, 0);
            screenCtx.globalAlpha = 1;

            if (screenTexture) screenTexture.needsUpdate = true;
        }
    }

    window.addEventListener('resize', () => {
        const w = window.innerWidth, h = window.innerHeight;
        cameraA.aspect = w/h; cameraA.updateProjectionMatrix();
        cameraB.aspect = w/h; cameraB.updateProjectionMatrix();
        renderer.setSize(w, h);
    });

    animate();
});
