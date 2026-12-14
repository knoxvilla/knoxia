/**
 * KnoxiaOS — os/mixer.js
 * Polish round 4 (U4): one sound mixer for the whole site.
 *
 * Every sound now goes through one of five channels:
 *   master    everything (the tray speaker controls this, like XP)
 *   music     Media Player, the ending song, the Receiver
 *   ambience  room hum, space, rain/storm, boot and shutdown sounds (main.js)
 *   effects   interface clicks, dial-up, printer, CRT thunks, story scenes, intros
 *   voices    K-Bit's voice, the answering machine
 *
 * Levels are settings (knoxia_setting_mix_<channel>, 0-100) plus one master
 * mute (mix_mute). Web Audio code asks mixOut(ctx, channel) for a gain node to
 * connect to instead of ctx.destination; plain <audio> and speech use
 * mixGain(channel) as a multiplier. Changing a level updates everything live.
 *
 * openVolumeControl() is XP's "Volume Control" window (sndvol32): one column
 * per channel with a vertical slider and a Mute box.
 *
 * Classic script sharing the os/ global scope. Loaded right after os/core.js.
 */
'use strict';

const MIX_CHANNELS = [
    { key: 'master',   label: 'Volume Control', def: 85 },
    { key: 'music',    label: 'Music',          def: 100 },
    { key: 'ambience', label: 'Ambience',       def: 90 },
    { key: 'effects',  label: 'Effects',        def: 80 },
    { key: 'voices',   label: 'Voices',         def: 100 },
];
function mixLevel(channel) {
    const def = MIX_CHANNELS.find(c => c.key === channel)?.def ?? 100;
    const v = Number(readSetting('mix_' + channel, String(def)));
    return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) / 100 : def / 100;
}
function mixMuted(channel = 'master') { return readSetting(channel === 'master' ? 'mix_mute' : 'mix_mute_' + channel, '0') === '1'; }
// The multiplier for one channel: master × channel, 0 when either is muted.
// Polish round 5 (R1): ambience is silent while the tab is hidden.
function mixGain(channel) {
    if (mixMuted('master')) return 0;
    if (channel === 'ambience' && document.hidden) return 0;
    if (channel !== 'effects' && channel !== 'master' && mixDuck < 1) return mixDuck * (mixMuted(channel) ? 0 : mixLevel('master') * mixLevel(channel));
    if (channel === 'master') return mixLevel('master');
    if (mixMuted(channel)) return 0;
    return mixLevel('master') * mixLevel(channel);
}

const mixNodes = []; // { node, channel }
// Duck: everything except effects drops for a moment and comes back (used by the
// meteor impact: the world goes muffled while your ears ring).
let mixDuck = 1;
window.addEventListener('knoxia:duck', e => {
    const ms = e.detail?.ms || 4000, start = performance.now();
    mixDuck = 0.12; mixApply();
    const step = () => {
        const k = Math.min(1, (performance.now() - start) / ms);
        mixDuck = 0.12 + 0.88 * Math.pow(k, 2.2);
        mixApply();
        if (k < 1) setTimeout(step, 200); else mixDuck = 1;
    };
    setTimeout(step, 600);
});
function mixOut(ctx, channel) {
    registerAudioContext(ctx); // polish round 5 (R4)
    ctx.__knoxiaMix = ctx.__knoxiaMix || {};
    let node = ctx.__knoxiaMix[channel];
    if (!node) {
        node = ctx.createGain();
        node.gain.value = mixGain(channel);
        node.connect(ctx.destination);
        ctx.__knoxiaMix[channel] = node;
        mixNodes.push({ node, channel });
    }
    return node;
}
function mixApply() {
    mixNodes.forEach(({ node, channel }) => {
        try { node.gain.setTargetAtTime(mixGain(channel), node.context.currentTime, 0.03); } catch (e) { node.gain.value = mixGain(channel); }
    });
    window.dispatchEvent(new CustomEvent('knoxia:mix'));
}
function setMix(channel, percent) { writeSetting('mix_' + channel, String(Math.round(percent))); }
function setMixMuted(channel, muted) { writeSetting(channel === 'master' ? 'mix_mute' : 'mix_mute_' + channel, muted ? '1' : '0'); }
window.addEventListener('knoxia:settings-changed', e => { if (String(e.detail?.key || '').startsWith('mix_')) mixApply(); });

// ── Volume Control window ─────────────────────────────────────────────────
function openVolumeControl() {
    const body = el('div', 'sndvol');
    const cols = el('div', 'sndvol-cols');
    MIX_CHANNELS.forEach(ch => {
        const col = el('div', 'sndvol-col' + (ch.key === 'master' ? ' is-master' : ''));
        const name = el('b'); name.textContent = ch.label;
        const balance = el('div', 'sndvol-small'); balance.textContent = 'Volume:';
        const slider = document.createElement('input');
        slider.type = 'range'; slider.min = '0'; slider.max = '100';
        slider.className = 'sndvol-slider'; slider.setAttribute('orient', 'vertical');
        slider.setAttribute('aria-label', ch.label + ' volume');
        slider.value = String(Math.round(mixLevel(ch.key) * 100));
        slider.addEventListener('input', () => setMix(ch.key, Number(slider.value)));
        const mute = el('label', 'sndvol-mute');
        const box = document.createElement('input'); box.type = 'checkbox'; box.checked = mixMuted(ch.key);
        box.addEventListener('change', () => setMixMuted(ch.key, box.checked));
        mute.append(box, document.createTextNode(ch.key === 'master' ? 'Mute all' : 'Mute'));
        col.append(name, balance, slider, mute);
        col._sync = () => { slider.value = String(Math.round(mixLevel(ch.key) * 100)); box.checked = mixMuted(ch.key); };
        cols.appendChild(col);
    });
    const foot = el('div', 'sndvol-foot');
    foot.textContent = 'KnoxiaOS Audio';
    body.append(cols, foot);
    const sync = () => cols.querySelectorAll('.sndvol-col').forEach(c => c._sync());
    window.addEventListener('knoxia:mix', sync);
    const win = createWindow({ id: 'volume_control', title: 'Volume Control', width: 430, height: 300, iconType: 'wmp', content: body, resizable: false });
    const off = e => { if (e.detail?.id === 'volume_control') { window.removeEventListener('knoxia:mix', sync); window.removeEventListener('knoxia:window-closed', off); } };
    window.addEventListener('knoxia:window-closed', off);
    return win;
}

// ── Polish round 5 ────────────────────────────────────────────────────────
// R1: while the tab is hidden the ambience channel is silent (music and voices
// keep playing, like a real PC playing a song in the background).
document.addEventListener('visibilitychange', () => mixApply());

// R4: browsers start every AudioContext "suspended" until the first click or
// key press. Every context the site creates is remembered here (mixOut does it
// automatically; main.js registers the 3D listener's), and the first gesture
// resumes all of them, so the first sound never goes missing.
const knoxiaAudioContexts = new Set();
function registerAudioContext(ctx) { if (ctx) knoxiaAudioContexts.add(ctx); return ctx; }
function unlockAllAudio() {
    knoxiaAudioContexts.forEach(ctx => { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); });
}
['pointerdown', 'keydown', 'touchend'].forEach(type => window.addEventListener(type, unlockAllAudio, { capture: true, passive: true }));
