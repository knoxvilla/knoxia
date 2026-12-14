/**
 * KnoxiaOS — os/pet-art.js
 * The pixel art for the Nibblo pets (replaces K-Bit's look).
 *
 * Every species is drawn by code on a 24×24 pixel grid, so all ten share one
 * style (outline, light from the top left, the same eyes and cheeks) and every
 * mood, life stage and animation frame comes from one definition:
 *
 *   PetArt.render({ species, stage, mood, frame, scale, lcd, neglected, wrong }) → <canvas>
 *     species  fluff glub moss ember dusk tuft groove static shard bliss
 *     stage    egg baby child adult
 *     mood     idle blink happy eat sleep sad sick
 *     frame    0, 1, 2… (animation: bob, blink, flame, wings, TV snow…)
 *     lcd      true = the monochrome dot-matrix look inside the device
 *   PetArt.grave({ scale, lcd })  ·  PetArt.device({ color, size })  ·  PetArt.SPECIES
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const PetArt = (() => {
    const N = 24;

    // ── species ───────────────────────────────────────────────────────────
    // pal: o outline, s shade, b body, l light, plus species extras.
    const SPECIES = {
        fluff:  { name: 'Fluff',    rarity: 'common', pal: { o: '#5b4a9a', s: '#b3a4ee', b: '#e3dbff', l: '#ffffff', x: '#c9bcff' } },
        glub:   { name: 'Glub',     rarity: 'common', pal: { o: '#17707a', s: '#3fb3bb', b: '#86e6df', l: '#e2fffb', x: '#ffffff' } },
        moss:   { name: 'Mossling', rarity: 'common', pal: { o: '#2c5e1c', s: '#5aa83a', b: '#93d870', l: '#d7f7bf', x: '#3fae47', y: '#1f7a2a', k: '#f6e08a' } },
        ember:  { name: 'Ember',    rarity: 'common', pal: { o: '#140d14', s: '#2b2030', b: '#463744', l: '#6b5868', x: '#ff7a1f', y: '#ffd34d', k: '#ff5a1a' } },
        dusk:   { name: 'Dusk',     rarity: 'common', pal: { o: '#4a3828', s: '#9a8260', b: '#cdb48a', l: '#f2e4c4', x: '#e9c98e', y: '#fff3c0', k: '#6e5640' } },
        tuft:   { name: 'Tuft',     rarity: 'common', pal: { o: '#6a6052', s: '#a99f90', b: '#d4ccbf', l: '#f6f1e8', x: '#bdb3a4' } },
        groove: { name: 'Groove',   rarity: 'common', pal: { o: '#0f0d14', s: '#1d1a24', b: '#2b2734', l: '#4a4556', x: '#ff6b6b', y: '#ffd34d', k: '#3a3545', r: '#ffb0b0' } },
        static: { name: 'Static',   rarity: 'rare',   pal: { o: '#2e2e3a', s: '#6c6c7c', b: '#a3a3b2', l: '#e2e2ea', x: '#ffffff', y: '#3a3a48' } },
        shard:  { name: 'Shard',    rarity: 'rare',   pal: { o: '#0c0a10', s: '#1d1922', b: '#2e2834', l: '#4c4352', x: '#7f6bff', y: '#d9f2ff', k: '#b8c2d6' } },
        bliss:  { name: 'Bliss',    rarity: 'ultra',  pal: { o: '#1d4a8a', s: '#3a7ad0', b: '#64aaf0', l: '#c8e6ff', x: '#5fb83a', y: '#2f7a1e', k: '#ffffff' } },
    };
    const EYE = '#1c1430', SHINE = '#ffffff', CHEEK = '#ff9fbd', MOUTH = '#7a2638';

    // ── tiny pixel canvas ─────────────────────────────────────────────────
    function grid() { return Array.from({ length: N }, () => new Array(N).fill(null)); }
    const put = (g, x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = c; };
    const get = (g, x, y) => (x >= 0 && y >= 0 && x < N && y < N) ? g[y][x] : null;
    const hash = (x, y, s = 0) => { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); };

    // Fill a shape (inside(x, y) in pixel-centre coords) with 3-tone shading lit
    // from the top left, then outline it. 'mark' tags the body pixels so faces
    // and features can go on top.
    function body(g, inside, pal, cx, cy, r, opts = {}) {
        const mask = grid();
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inside(x + 0.5, y + 0.5)) mask[y][x] = 1;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            if (!mask[y][x]) continue;
            const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r;
            const lit = -(dx * 0.62 + dy * 0.78);
            const d = hash(x, y) * 0.18;
            let c = pal.b;
            if (lit + d > 0.62) c = pal.l; else if (lit - d < -0.38) c = pal.s;
            if (opts.fill) c = opts.fill(x, y, c) || c;
            g[y][x] = c;
        }
        // outline: empty pixels touching the body (4-neighbour)
        const out = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            if (mask[y][x]) continue;
            if (get(mask, x - 1, y) || get(mask, x + 1, y) || get(mask, x, y - 1) || get(mask, x, y + 1)) {
                if (opts.fuzz && hash(x, y, 3) > 0.55) out.push([x, y, opts.fuzzColor || pal.b]); // fuzzy edge
                else out.push([x, y, pal.o]);
            }
        }
        out.forEach(([x, y, c]) => { g[y][x] = c; });
        return mask;
    }
    const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
    const union = (...fs) => (x, y) => fs.some(f => f(x, y));
    const superEllipse = (cx, cy, rx, ry, p = 3) => (x, y) => Math.abs((x - cx) / rx) ** p + Math.abs((y - cy) / ry) ** p <= 1;

    // ── faces ─────────────────────────────────────────────────────────────
    // ex/ey: left eye position, gap between eyes, big = adult eyes (2×3)
    function face(g, { cx, ey, gap, big, mood, frame, pal, wrong, neglected, mouthDy = 4, eyeColor, glow }) {
        const lx = Math.round(cx - gap / 2 - (big ? 1 : 0.5)), rx = Math.round(cx + gap / 2 - (big ? 0 : 0.5));
        const eyeH = big ? 3 : 2, eyeW = 2;
        const ec = wrong ? '#ff3b2a' : eyeColor || EYE;
        const closed = mood === 'sleep' || mood === 'blink' || (mood === 'idle' && frame % 6 === 5);
        const happy = mood === 'happy' || mood === 'eat';
        [lx, rx].forEach((x, i) => {
            if (closed) { put(g, x, ey + eyeH - 1, ec); put(g, x + 1, ey + eyeH - 1, ec); return; }
            if (happy) { put(g, x, ey + 1, ec); put(g, x + 1, ey, ec); put(g, x + 2, ey + 1, ec); return; }
            if (mood === 'sick') { put(g, x, ey, ec); put(g, x + 1, ey + 1, ec); put(g, x, ey + 2, ec); put(g, x + 1, ey + 2, ec); return; }
            const top = neglected ? ey + 1 : ey; // half-closed when neglected
            for (let yy = top; yy < ey + eyeH; yy++) for (let xx = x; xx < x + eyeW; xx++) put(g, xx, yy, ec);
            if (!wrong && !neglected) put(g, x + (glow ? 0 : 1), top, glow ? '#ffffff' : SHINE);
            if (mood === 'sad' || neglected) put(g, i ? x + 1 : x, ey - 1, pal.o); // tilted brow
        });
        if (wrong) { put(g, cx - 0.5, ey - 3, '#ff3b2a'); put(g, cx + 0.5, ey - 3, '#ff3b2a'); } // a third eye
        // cheeks
        if (!wrong && !neglected && mood !== 'sick') { put(g, lx - 1, ey + eyeH, CHEEK); put(g, rx + 2, ey + eyeH, CHEEK); }
        // mouth
        const my = ey + mouthDy, mc = wrong ? '#140c1c' : glow ? '#ffffff' : MOUTH;
        const mx = Math.round(cx - 0.5);
        if (wrong) {
            for (let x = mx - 3; x <= mx + 4; x++) { put(g, x, my, mc); put(g, x, my + 1, (x + frame) % 2 ? '#f1ead8' : mc); }
        } else if (mood === 'eat') {
            const open = frame % 2 === 0;
            put(g, mx, my, mc); put(g, mx + 1, my, mc); if (open) { put(g, mx, my + 1, mc); put(g, mx + 1, my + 1, mc); }
        } else if (happy) {
            put(g, mx - 1, my, mc); put(g, mx, my + 1, mc); put(g, mx + 1, my + 1, mc); put(g, mx + 2, my, mc); put(g, mx, my, '#e2686f'); put(g, mx + 1, my, '#e2686f');
        } else if (mood === 'sad' || neglected || mood === 'sick') {
            put(g, mx - 1, my + 1, mc); put(g, mx, my, mc); put(g, mx + 1, my, mc); put(g, mx + 2, my + 1, mc);
            if (mood === 'sad' && frame % 2 === 0) put(g, lx, ey + eyeH + 1, '#7fc8ff'); // a tear
        } else if (mood === 'sleep') {
            put(g, mx, my, mc);
        } else {
            put(g, mx - 1, my, mc); put(g, mx, my + 1, mc); put(g, mx + 1, my + 1, mc); put(g, mx + 2, my, mc);
        }
    }
    function feet(g, cx, y, w, pal, frame) {
        const step = frame % 4 === 1 ? 1 : frame % 4 === 3 ? -1 : 0;
        [[cx - w / 2 - 1 + step, y], [cx + w / 2 - step, y]].forEach(([x, yy]) => {
            put(g, x, yy, pal.o); put(g, x + 1, yy, pal.o); put(g, x, yy - 1, pal.s); put(g, x + 1, yy - 1, pal.s);
        });
    }

    // ── per-species drawing ───────────────────────────────────────────────
    // k = stage scale (baby .55, child .78, adult 1). Returns nothing; draws into g.
    const DRAW = {
        fluff(g, a) {
            const { k, pal, bob } = a, cx = 12, cy = 14 - bob, r = 8 * k;
            const shape = union(ellipse(cx, cy, r, r * 0.72), ellipse(cx - r * 0.55, cy - r * 0.55, r * 0.42, r * 0.42), ellipse(cx + r * 0.1, cy - r * 0.72, r * 0.5, r * 0.46),
                ellipse(cx + r * 0.65, cy - r * 0.45, r * 0.38, r * 0.38), ellipse(cx - r * 0.95, cy + r * 0.1, r * 0.32, r * 0.32), ellipse(cx + r * 0.95, cy + r * 0.12, r * 0.32, r * 0.32));
            body(g, shape, a.neglected ? { ...pal, b: '#9c97b8', l: '#bdb8d4', s: '#77729a' } : pal, cx, cy, r);
            face(g, { cx, ey: Math.round(cy - r * 0.2), gap: Math.max(3, Math.round(5 * k)), big: k > 0.7, ...a });
            if (a.neglected && a.frame % 2 === 0) for (let i = 0; i < 4; i++) put(g, cx - 4 + i * 3, cy + r * 0.85 + 2 + (i % 2), '#7fa8ff'); // rain drips
        },
        glub(g, a) {
            const { k, pal, bob } = a, cx = 12, cy = 15 - bob * 0.5, r = 7.5 * k;
            const wob = a.frame % 2 ? 0.06 : 0;
            const shape = (x, y) => { const dy = y - cy; if (dy > 0) return ((x - cx) / (r * (1 + wob))) ** 2 + (dy / (r * 0.8)) ** 2 <= 1; const w = r * (1 + dy / (r * 1.75)); return w > 0 && Math.abs(x - cx) <= w && dy > -r * 1.75; };
            body(g, a.neglected ? (x, y) => ((x - cx) / (r * 1.25)) ** 2 + ((y - cy - r * 0.3) / (r * 0.55)) ** 2 <= 1 : shape, pal, cx, cy, r);
            if (!a.neglected) { // bubble on top
                const by = cy - r * 1.75 - 2 - (a.frame % 2);
                put(g, cx, by, pal.o); put(g, cx - 1, by - 1, pal.o); put(g, cx + 1, by - 1, pal.o); put(g, cx, by - 2, pal.o); put(g, cx, by - 1, pal.x);
                put(g, cx - 2, cy - r * 0.4, pal.l); put(g, cx - 2, cy - r * 0.4 + 1, pal.l); // shine
            }
            face(g, { cx, ey: Math.round(cy - r * 0.15 + (a.neglected ? 2 : 0)), gap: Math.max(3, Math.round(5 * k)), big: k > 0.7, ...a });
        },
        moss(g, a) {
            const { k, pal, bob } = a, cx = 12, cy = 15 - bob, r = 7 * k;
            body(g, superEllipse(cx, cy, r, r * 0.86, 2.4), pal, cx, cy, r);
            const top = Math.round(cy - r * 0.86) - 1;
            const leaves = a.stage === 'baby' ? 1 : a.stage === 'child' ? 2 : 3;
            const wilt = a.neglected;
            for (let i = 0; i < leaves; i++) {
                const dir = leaves === 1 ? 0 : (i - (leaves - 1) / 2);
                const sx = cx + dir * 2.4;
                put(g, sx, top, pal.y); put(g, sx, top - 1, pal.y);
                const lx = sx + (dir <= 0 ? -1 : 1), ly = wilt ? top : top - 2 - (a.frame % 2 && !wilt ? 0 : 0);
                const col = wilt ? '#8a6b3a' : pal.x;
                put(g, lx, ly, col); put(g, lx + (dir <= 0 ? -1 : 1), ly - (wilt ? -1 : 1), col); put(g, lx, ly - 1, wilt ? null : col); put(g, sx, ly - 1, col);
            }
            for (let i = 0; i < 4; i++) put(g, cx - r * 0.55 + hash(i, 2) * r * 1.1, cy + r * 0.25 + hash(i, 5) * r * 0.4, pal.k); // freckles
            face(g, { cx, ey: Math.round(cy - r * 0.3), gap: Math.max(3, Math.round(5 * k)), big: k > 0.7, ...a });
            if (a.stage !== 'baby') feet(g, cx, Math.round(cy + r * 0.86) + 1, r * 0.9, pal, a.frame);
        },
        ember(g, a) {
            const { k, pal, bob } = a, cx = 12, cy = 15 - bob, r = 7 * k;
            body(g, superEllipse(cx, cy, r, r * 0.85, 3.2), pal, cx, cy, r, {
                fill: (x, y, c) => { // glowing cracks
                    const v = Math.abs(Math.sin((x * 0.9 + y * 0.6) * 1.3) + Math.sin(x * 0.4 - y * 1.1) * 0.6);
                    return !a.neglected && v < 0.12 ? (hash(x, y, a.frame) > 0.5 ? pal.x : pal.k) : null;
                },
            });
            const top = Math.round(cy - r * 0.85) - 1;
            if (!a.neglected) { // flame
                const h = Math.round((a.stage === 'baby' ? 3 : a.stage === 'child' ? 4 : 6) + (a.frame % 3 === 1 ? 1 : 0));
                for (let i = 0; i < h; i++) {
                    const w = Math.max(0, Math.round((h - i) * 0.55 * (a.stage === 'adult' ? 1.3 : 1)));
                    const sway = Math.round(Math.sin(a.frame * 1.7 + i * 0.8) * (i / h) * 1.2);
                    for (let x = -w; x <= w; x++) put(g, cx + x + sway, top - i, Math.abs(x) < w * 0.45 || i > h * 0.6 ? pal.y : pal.x);
                }
            } else { put(g, cx, top, '#6e6e78'); put(g, cx + 1, top - 2, '#5a5a64'); put(g, cx, top - 4, '#48484f'); } // smoke
            face(g, { cx, ey: Math.round(cy - r * 0.25), gap: Math.max(3, Math.round(5 * k)), big: k > 0.7, eyeColor: '#ffd34d', glow: !a.neglected, ...a });
            if (a.stage !== 'baby') feet(g, cx, Math.round(cy + r * 0.85) + 1, r * 0.9, pal, a.frame);
        },
        dusk(g, a) {
            const { k, pal, bob } = a, cx = 12, cy = 15 - bob, r = 6.6 * k;
            const flap = a.frame % 2 && !a.neglected ? 1 : 0;
            if (a.stage !== 'baby') { // wings behind the body
                const wr = r * 0.95, wy = cy - r * 0.2 - flap;
                [-1, 1].forEach(side => body(g, ellipse(cx + side * r * 1.15, wy + (a.neglected ? 3 : 0), wr * 0.62, wr * (flap ? 0.7 : 0.9)), { ...pal, b: pal.x, l: pal.y, s: pal.s }, cx + side * r, wy, wr));
                [-1, 1].forEach(side => { put(g, cx + side * r * 1.2, cy - r * 0.25 - flap, pal.k); put(g, cx + side * r * 1.2, cy - r * 0.25 - flap - 1, pal.y); });
            }
            body(g, ellipse(cx, cy, r, r * 0.92), pal, cx, cy, r, { fuzz: true, fuzzColor: pal.l });
            const top = Math.round(cy - r * 0.92);
            [-1, 1].forEach(side => { // feathery antennae
                const len = a.stage === 'baby' ? 2 : 4, droop = a.neglected ? 1 : -1;
                for (let i = 1; i <= len; i++) { put(g, cx + side * (1 + i * 0.7), top - i * (droop < 0 ? 1 : 0.4), pal.k); if (i > 1) put(g, cx + side * (1 + i * 0.7) + side, top - i * (droop < 0 ? 1 : 0.4) + 1, pal.o); }
            });
            face(g, { cx, ey: Math.round(cy - r * 0.2), gap: Math.max(3, Math.round(5 * k)), big: k > 0.7, ...a });
        },
        tuft(g, a) {
            const { k, pal, bob } = a, cx = 12, cy = 15 - bob, r = 7.2 * k;
            body(g, ellipse(cx, cy, r, r * 0.85), pal, cx, cy, r, { fuzz: true, fuzzColor: pal.x });
            if (a.stage !== 'baby') { // little ears
                const ey = Math.round(cy - r * 0.85) - 1;
                [[-3, 0], [3, 0]].forEach(([dx]) => { put(g, cx + dx, ey, pal.o); put(g, cx + dx, ey - 1, pal.o); put(g, cx + dx + (dx < 0 ? 1 : -1), ey, pal.b); });
            }
            if (a.neglected) for (let i = 0; i < 5; i++) put(g, cx - r + hash(i, 9) * r * 2, cy + r * 0.85 + 2 + hash(i, 4) * 2, pal.s); // dust
            face(g, { cx, ey: Math.round(cy - r * 0.15), gap: Math.max(3, Math.round(4 * k)), big: k > 0.7, ...a });
        },
        groove(g, a) {
            const { k, pal, bob } = a, cx = 12, cy = 14 - bob, r = 8 * k;
            const spin = a.frame;
            body(g, ellipse(cx, cy, r, r), pal, cx, cy, r, {
                fill: (x, y, c) => {
                    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
                    if (d < r * 0.56) return d < 0.9 ? pal.o : (Math.atan2(y - cy, x - cx) + spin * 0.8) % 1.6 < 0.15 && !a.neglected ? pal.r : (a.neglected ? '#b06060' : pal.x); // the label
                    return Math.round(d * 1.25) % 2 === 0 ? pal.k : null; // grooves
                },
            });
            // label rim
            for (let t = 0; t < 40; t++) { const ang = t / 40 * Math.PI * 2; put(g, cx - 0.5 + Math.cos(ang) * r * 0.58, cy - 0.5 + Math.sin(ang) * r * 0.58, pal.o); }
            face(g, { cx, ey: Math.round(cy - r * 0.28), gap: Math.max(3, Math.round(4 * k)), big: k > 0.7, mouthDy: k > 0.7 ? 3 : 2, ...a });
            if ((a.mood === 'happy' || a.mood === 'idle') && a.stage === 'adult' && !a.neglected) { // floating notes
                const ny = 2 + (a.frame % 2);
                [[2, ny], [20, ny + 1]].forEach(([x, y]) => { put(g, x, y + 2, pal.y); put(g, x + 1, y + 2, pal.y); put(g, x + 1, y + 1, pal.y); put(g, x + 1, y, pal.y); put(g, x + 2, y, pal.y); });
            }
        },
        static(g, a) {
            const { k, pal, bob } = a, cx = 12, cy = 15 - bob, r = 7 * k;
            body(g, superEllipse(cx, cy, r * 1.08, r * 0.86, 3.5), pal, cx, cy, r, {
                fill: (x, y, c) => { const n = hash(x, y, a.frame); return n > 0.8 ? pal.x : n < 0.18 ? pal.y : null; }, // TV snow that crawls
            });
            const top = Math.round(cy - r * 0.86);
            const len = a.stage === 'baby' ? 3 : 5;
            [-1, 1].forEach(side => { for (let i = 1; i <= len; i++) put(g, cx + side * (1 + i * 0.75), top - i, pal.o); put(g, cx + side * (1 + len * 0.75), top - len - 1, pal.l); });
            face(g, { cx, ey: Math.round(cy - r * 0.2), gap: Math.max(3, Math.round(5 * k)), big: k > 0.7, ...a });
            if (a.stage !== 'baby') feet(g, cx, Math.round(cy + r * 0.86) + 1, r, pal, a.frame);
        },
        shard(g, a) {
            const { k, pal, bob } = a, cx = 12, cy = 15 - bob, r = 7.4 * k;
            // an irregular rock: a polygon with jagged peaks
            const pts = [[-1, 0.15], [-0.85, -0.45], [-0.55, -0.62], [-0.42, -1.0], [-0.2, -0.7], [0.05, -1.15], [0.3, -0.72], [0.55, -0.95], [0.72, -0.5], [1.0, -0.15], [0.95, 0.5], [0.6, 0.85], [-0.55, 0.85], [-0.95, 0.55]]
                .map(([x, y]) => [cx + x * r, cy + y * r * 0.95]);
            const inPoly = (x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c; } return c; };
            body(g, inPoly, pal, cx, cy, r, {
                fill: (x, y, c) => {
                    const crack = Math.abs(Math.sin(x * 1.7 + y * 0.9) + Math.cos(y * 1.3 - x * 0.4)) < 0.16;
                    if (crack && !a.neglected) return hash(x, y) > 0.4 ? pal.x : pal.y;
                    if (hash(x, y, 7) > 0.93) return pal.k; // metal glint
                    if (hash(x, y, 8) < 0.08) return '#16131b'; // pits
                    return null;
                },
            });
            face(g, { cx, ey: Math.round(cy - r * 0.15), gap: Math.max(3, Math.round(5 * k)), big: k > 0.7, eyeColor: a.neglected ? '#16131b' : '#bfe6ff', glow: !a.neglected, ...a });
            if (a.stage !== 'adult' && !a.neglected) { const sy = Math.round(cy - r) - 2; put(g, cx + 1, sy - (a.frame % 2), '#9aa4b8'); put(g, cx, sy - 2 - (a.frame % 2), '#6e7688'); } // still smoking
            if (a.stage !== 'baby') feet(g, cx, Math.round(cy + r * 0.85) + 1, r * 0.9, pal, a.frame);
        },
        bliss(g, a) {
            const { k, pal, bob } = a, cx = 12, cy = 15 - bob, r = 7.2 * k;
            body(g, superEllipse(cx, cy, r, r * 0.9, 2.3), pal, cx, cy, r, {
                fill: (x, y, c) => {
                    const hill = cy + r * 0.05 + Math.sin((x - cx) * 0.35) * r * 0.18;
                    if (y + 0.5 > hill) return (c === pal.s ? pal.y : c === pal.l ? '#9ae06a' : pal.x);
                    if (Math.abs(y + 0.5 - (cy - r * 0.55)) < 0.8 && x > cx - r * 0.7 && x < cx - r * 0.1) return pal.k; // a cloud
                    return null;
                },
            });
            face(g, { cx, ey: Math.round(cy - r * 0.15), gap: Math.max(3, Math.round(5 * k)), big: k > 0.7, ...a });
            if (a.stage !== 'baby') { put(g, cx + r * 0.9, cy - r - 1 - (a.frame % 2), '#ffffff'); put(g, cx - r - 1, cy - r * 0.4 - ((a.frame + 1) % 2), '#ffffff'); } // sparkles
            if (a.stage !== 'baby') feet(g, cx, Math.round(cy + r * 0.9) + 1, r * 0.9, { ...pal, s: pal.y }, a.frame);
        },
    };

    // ── eggs (match the species) ──────────────────────────────────────────
    function egg(g, sp, frame, crack = 0) {
        const pal = SPECIES[sp].pal, cx = 12, cy = 13, wob = frame % 4 === 1 ? 0.6 : frame % 4 === 3 ? -0.6 : 0;
        const shape = (x, y) => { const dy = y - cy; const ry = dy < 0 ? 8.2 : 6.4; return ((x - cx - wob * (cy - y) / 8) / 6) ** 2 + (dy / ry) ** 2 <= 1; };
        body(g, shape, pal, cx, cy, 7, {
            fill: (x, y, c) => {
                const n = hash(x, y, 11);
                switch (sp) {
                    case 'fluff': return ((x - 8) ** 2 + (y - 9) ** 2 < 3 || (x - 14) ** 2 + (y - 14) ** 2 < 4) ? '#ffffff' : null;
                    case 'glub': return n > 0.9 ? '#ffffff' : null;
                    case 'moss': return ((x - 9) ** 2 + (y - 10) ** 2 < 2.5 || (x - 15) ** 2 + (y - 15) ** 2 < 2.5) ? pal.x : null;
                    case 'ember': return Math.abs(Math.sin(x * 0.9 + y * 0.7)) < 0.15 ? pal.x : null;
                    case 'dusk': return ((x - 9) ** 2 + (y - 12) ** 2 < 2 || (x - 15) ** 2 + (y - 12) ** 2 < 2) ? pal.k : null;
                    case 'tuft': return n > 0.78 ? pal.s : null;
                    case 'groove': { const d = Math.hypot(x - 12, y - 13); return d < 2 ? pal.x : Math.round(d * 1.3) % 2 === 0 ? pal.k : null; }
                    case 'static': return n > 0.78 ? pal.x : n < 0.22 ? pal.y : null;
                    case 'shard': return Math.abs(Math.sin(x * 1.7 + y * 0.9) + Math.cos(y * 1.3 - x * 0.4)) < 0.2 ? pal.x : n > 0.94 ? pal.k : null;
                    case 'bliss': return y > 13 + Math.sin((x - 12) * 0.4) ? (c === pal.s ? pal.y : pal.x) : (y === 9 && x > 8 && x < 12) ? '#ffffff' : null;
                }
                return null;
            },
        });
        if (crack) { // hatching cracks
            [[12, 6], [11, 7], [12, 8], [13, 9], [12, 10], [9, 9], [10, 10], [15, 8], [14, 9]].slice(0, crack * 3).forEach(([x, y]) => put(g, x, y, pal.o));
        }
    }

    // ── the grave (when a pet dies) ───────────────────────────────────────
    function graveGrid(frame) {
        const g = grid();
        body(g, (x, y) => (y > 8 && y < 19 && x > 7 && x < 17) || ((x - 12) ** 2 + (y - 9) ** 2 < 20 && y <= 9), { o: '#3a3a44', s: '#7a7a86', b: '#a9a9b4', l: '#d4d4dc' }, 12, 12, 6);
        [[11, 10], [12, 10], [13, 10], [12, 9], [12, 11], [12, 12]].forEach(([x, y]) => put(g, x, y, '#3a3a44')); // a cross
        for (let x = 4; x < 20; x++) put(g, x, 19, '#3f8a2a');
        [[6, 18], [17, 18], [9, 18]].forEach(([x, y]) => put(g, x, y, '#5fb83a'));
        if (frame % 2) put(g, 18, 6, '#ffffff'); // a little ghost sparkle
        return g;
    }

    // ── rendering ─────────────────────────────────────────────────────────
    const STAGE_K = { baby: 0.55, child: 0.78, adult: 1 };
    function compose({ species = 'fluff', stage = 'adult', mood = 'idle', frame = 0, neglected = false, wrong = false, size = null } = {}) {
        const g = grid();
        if (stage === 'egg') { egg(g, species, frame); return g; }
        if (stage === 'hatch') { egg(g, species, frame, Math.min(3, 1 + (frame % 3))); return g; }
        const sp = SPECIES[species] || SPECIES.fluff;
        let pal = { ...sp.pal };
        if (wrong) pal = { ...pal, o: '#0a0610', s: '#1a1222', b: '#2e2238', l: '#4a3a58', x: '#5a1414', y: '#ff3b2a', k: '#ff3b2a', r: '#ff3b2a' };
        const bob = (mood === 'sleep' || neglected) ? 0 : (frame % 2);
        DRAW[species](g, { k: size || STAGE_K[stage] || 1, // size: optional override (the device LCD draws babies a bit bigger)
             pal, bob, mood, frame, stage, neglected: neglected && !wrong, wrong });
        if (mood === 'sleep') { const z = frame % 3; put(g, 19, 6 - z, '#7f9dff'); put(g, 20, 6 - z, '#7f9dff'); put(g, 19, 7 - z, '#7f9dff'); put(g, 20, 5 - z, '#7f9dff'); }
        if (mood === 'eat') { const bite = frame % 3; for (let i = 0; i < 3 - bite; i++) put(g, 18 + i, 18, '#c8a060'); put(g, 18, 17, '#e8c890'); } // a crumb of food
        if (wrong) for (let i = 0; i < 7; i++) put(g, hash(i, frame, 1) * 23, hash(i, frame, 2) * 23, i % 2 ? '#ff3b2a' : '#2e2238'); // glitch pixels
        return g;
    }
    // Draw a grid to a canvas. lcd = dot-matrix greens with 3 levels.
    // LCD: line art like a real handheld pet. Outline, eyes and mouth are dark,
    // shading is mid, the body itself is light, whatever colour the pet is.
    function lcdLevel(col, pal) {
        if (!col) return 0;
        const c = col.toLowerCase();
        if (c === pal.o || c === EYE || c === MOUTH || c === '#ff3b2a' || c === '#140c1c' || c === '#3a3a44' || c === '#0a0610') return 3;
        if (c === '#ffd34d' || c === '#bfe6ff' || c === '#ffffff' && pal.dark) return 3; // glowing eyes on dark pets
        if (c === pal.s || c === pal.y || c === pal.k || c === CHEEK) return 2;
        return 1;
    }
    function toCanvas(g, scale = 4, lcd = false, canvas, pal) {
        const c = canvas || document.createElement('canvas');
        c.width = N * scale; c.height = N * scale;
        const x2 = c.getContext('2d');
        x2.clearRect(0, 0, c.width, c.height);
        if (lcd) { x2.fillStyle = '#b7c9a0'; x2.fillRect(0, 0, c.width, c.height); }
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const col = g[y][x];
            if (lcd) {
                const level = pal ? lcdLevel(col, pal) : col ? 3 : 0;
                x2.fillStyle = ['rgba(29,40,27,.07)', 'rgba(29,40,27,.2)', 'rgba(29,40,27,.6)', '#1d281b'][level];
                x2.fillRect(x * scale + 1, y * scale + 1, scale - 1, scale - 1);
            } else if (col) { x2.fillStyle = col; x2.fillRect(x * scale, y * scale, scale, scale); }
        }
        return c;
    }
    function lcdPal(species, wrong) {
        const p = { ...(SPECIES[species] || SPECIES.fluff).pal };
        if (wrong) Object.assign(p, { o: '#0a0610', s: '#1a1222', y: '#ff3b2a', k: '#ff3b2a' });
        p.dark = ['ember', 'groove', 'shard'].includes(species) || wrong;
        Object.keys(p).forEach(k => { if (typeof p[k] === 'string') p[k] = p[k].toLowerCase(); });
        return p;
    }
    function render(opts = {}) { return toCanvas(compose(opts), opts.scale || 4, !!opts.lcd, opts.canvas, opts.lcd ? lcdPal(opts.species || 'fluff', opts.wrong) : null); }
    function grave({ scale = 4, lcd = false, frame = 0, canvas } = {}) { return toCanvas(graveGrid(frame), scale, lcd, canvas, lcd ? { o: '#3a3a44', s: '#7a7a86' } : null); }

    // ── the device (SVG markup), in the colour the visitor picked ─────────
    const COLORS = {
        teal: ['#2fa9b4', '#a6f0ea'], grape: ['#7b4fc9', '#dccbff'], berry: ['#d23a6e', '#ffc0d6'], lime: ['#5fb02a', '#ddffb8'],
        tangerine: ['#f08a1c', '#ffdcb0'], smoke: ['#4f5560', '#cfd4dd'], ice: ['#8fcfe8', '#ffffff'], xpblue: ['#2a64d0', '#b4d0ff'],
    };
    function device({ color = 'teal', size = 200 } = {}) {
        const [c1, c2] = COLORS[color] || COLORS.teal, id = 'pf' + color + Math.round(Math.random() * 1e6);
        return `<svg class="pf-shell" width="${size}" height="${size * 1.18}" viewBox="0 0 230 270" xmlns="http://www.w3.org/2000/svg">
<defs><radialGradient id="${id}" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="${c2}"/><stop offset=".5" stop-color="${c1}" stop-opacity=".93"/><stop offset="1" stop-color="${c1}"/></radialGradient>
<linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22343c"/><stop offset="1" stop-color="#0c181e"/></linearGradient>
<radialGradient id="${id}k" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff4b8"/><stop offset=".6" stop-color="#f2b12e"/><stop offset="1" stop-color="#9a6200"/></radialGradient></defs>
<path d="M115 12 C182 12 216 70 216 140 C216 216 173 258 115 258 C57 258 14 216 14 140 C14 70 48 12 115 12 Z" fill="url(#${id})" stroke="rgba(0,0,0,.55)" stroke-width="3"/>
<path d="M115 22 C172 22 204 74 204 140 C204 206 168 246 115 246" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>
<path d="M58 44 C80 26 122 22 152 32" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".5" fill="none"/>
<circle cx="190" cy="120" r="3" fill="#fff" opacity=".35"/>
<rect x="50" y="66" width="130" height="118" rx="16" fill="url(#${id}b)" stroke="rgba(0,0,0,.6)" stroke-width="2.5"/>
<text x="115" y="58" text-anchor="middle" font-family="Tahoma,sans-serif" font-weight="bold" font-size="11" letter-spacing="1" fill="#ffffff" opacity=".85">NIBBLO</text>
<g class="pf-btn" data-btn="feed"><circle cx="76" cy="212" r="14" fill="url(#${id}k)" stroke="#6b4300" stroke-width="2"/><text x="76" y="242" text-anchor="middle" font-family="Tahoma,sans-serif" font-size="9" font-weight="bold" fill="#fff" opacity=".85">FEED</text></g>
<g class="pf-btn" data-btn="play"><circle cx="115" cy="222" r="14" fill="url(#${id}k)" stroke="#6b4300" stroke-width="2"/><text x="115" y="252" text-anchor="middle" font-family="Tahoma,sans-serif" font-size="9" font-weight="bold" fill="#fff" opacity=".85">PLAY</text></g>
<g class="pf-btn" data-btn="out"><circle cx="154" cy="212" r="14" fill="url(#${id}k)" stroke="#6b4300" stroke-width="2"/><text x="154" y="242" text-anchor="middle" font-family="Tahoma,sans-serif" font-size="9" font-weight="bold" fill="#fff" opacity=".85">OUT</text></g>
</svg>`;
    }
    // the LCD sits at this box inside the 230×270 device artwork
    const LCD_BOX = { x: 62, y: 78, w: 106, h: 94 };

    return { SPECIES, COLORS, LCD_BOX, render, grave, device, compose, toCanvas, graveGrid, lcdLevel, lcdPal, N };
})();
