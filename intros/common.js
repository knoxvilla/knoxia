/**
 * KnoxiaOS — intros/common.js
 * Shared helpers for the Phase 4b intros. Each intro registers itself as
 *   window.KnoxiaIntros[mode] = { preview(done), enter(done), shutdown(), skipZoom? }
 * and main.js calls it (see pluginIntro() there). main.js exposes what intros
 * need as window.KnoxiaIntroHost (available by the time the visitor clicks Enter).
 *
 * Design rule for every intro: found footage, not motion graphics. Imitate
 * something a 2004 computer really did; no glowing logos, neon or sci-fi HUDs.
 *
 * Classic script (loaded before main.js).
 */
'use strict';

window.KnoxiaIntros = window.KnoxiaIntros || {};

const IntroKit = {
    host() { return window.KnoxiaIntroHost; },
    speed() { return this.host()?.reducedMotion?.() ? 0.7 : 1; },
    sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms * IntroKit.speed())); },

    layer(id, className = '') {
        let node = document.getElementById(id);
        if (!node) { node = document.createElement('div'); node.id = id; document.body.appendChild(node); }
        node.className = 'kx-intro ' + className;
        node.innerHTML = '';
        node.style.display = 'block'; node.style.opacity = '1';
        return node;
    },
    remove(node) { if (node) { node.style.display = 'none'; node.innerHTML = ''; } },
    fade(node, to, ms) {
        return new Promise(resolve => {
            node.style.transition = `opacity ${ms * IntroKit.speed()}ms ease`;
            requestAnimationFrame(() => { node.style.opacity = String(to); });
            setTimeout(resolve, ms * IntroKit.speed() + 30);
        });
    },

    // ── Sound (all generated, no files) ─────────────────────────────────
    ctx() {
        const ctx = this.host()?.audioContext;
        if (ctx && ctx.state === 'suspended') ctx.resume();
        return ctx;
    },
    tone(freq, ms, { type = 'square', volume = 0.03, at = 0 } = {}) {
        const ctx = this.ctx(); if (!ctx) return;
        const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + at;
        osc.type = type; osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
        gain.gain.setValueAtTime(volume, t + ms / 1000 - 0.015); gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
        osc.connect(gain); gain.connect(mixOut(ctx, 'effects')); osc.start(t); osc.stop(t + ms / 1000 + 0.02);
    },
    noise(ms, { volume = 0.04, filter = 'bandpass', freq = 1800, q = 0.7 } = {}) {
        const ctx = this.ctx(); if (!ctx) return null;
        const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * ms / 1000), ctx.sampleRate);
        const data = buffer.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource(); src.buffer = buffer;
        const f = ctx.createBiquadFilter(); f.type = filter; f.frequency.value = freq; f.Q.value = q;
        const gain = ctx.createGain(); gain.gain.value = volume;
        src.connect(f); f.connect(gain); gain.connect(mixOut(ctx, 'effects')); src.start();
        return { stop: () => { try { src.stop(); } catch (error) {} }, gain };
    },
    beep() { this.tone(1000, 160, { volume: 0.035 }); }, // the single POST beep

    // ── XP-style boot screen: black, wordmark, three blocks sweeping ────
    bootScreen(parent, { caption = '' } = {}) {
        const wrap = document.createElement('div'); wrap.className = 'kx-boot';
        wrap.innerHTML = `<div class="kx-boot-mark"><img class="kx-boot-logo" src="./brand/knoxiaos-mark.svg" alt=""><b>Knoxia</b><i>OS</i></div>
            <div class="kx-boot-bar"><span></span></div><div class="kx-boot-caption"></div>
            <div class="kx-boot-copy">Copyright © 1985-2004 Knoxia Corporation</div>`;
        wrap.querySelector('.kx-boot-caption').textContent = caption;
        parent.appendChild(wrap);
        return wrap;
    },

    // Reveal the real desktop underneath an intro layer, then clean up.
    async handOff(node, done, { fadeMs = 420 } = {}) {
        const host = this.host();
        host.prepareOSForArrival();
        if (host.bootSound.buffer && !host.bootSound.isPlaying) host.bootSound.play();
        await this.fade(node, 0, fadeMs);
        this.remove(node);
        done();
    },

    stockholmDate(date = new Date()) {
        const s = World.stockholm(date);
        return { s, mon: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][s.month - 1] };
    },

    // Small monitor-screen preview helper: draw lines of text on the CRT.
    drawScreen(lines, { bg = '#000', color = '#c0c0c0', font = 'bold 14px "Courier New", monospace', x = 112, y = 92, lh = 18 } = {}) {
        const host = this.host(); if (!host) return;
        const c = host.screenCtx, w = host.screenCanvas.width, h = host.screenCanvas.height;
        c.globalAlpha = 1; c.fillStyle = bg; c.fillRect(0, 0, w, h);
        c.font = font; c.textAlign = 'left';
        lines.forEach((line, i) => { c.fillStyle = Array.isArray(line) ? line[1] : color; c.fillText(Array.isArray(line) ? line[0] : line, x, y + i * lh); });
        host.markScreenDirty();
    },
};
