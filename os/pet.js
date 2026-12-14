/**
 * KnoxiaOS — os/pet.js
 * Nibblo: the virtual pet that replaces K-Bit (stages 1 and 2 of the
 * remake: the pet itself and real-time care; the hill and the story follow).
 *
 * The story: on 17 March 2004 at 23:44, three minutes before he logged off for
 * the last time, Ramsey installed a little pet "to keep the computer company".
 * Every visitor now gets their own.
 *
 *   First visit   the device arrives, you pick its colour, an egg wobbles and
 *                 hatches after a minute; the species is random (7 common,
 *                 2 rare at 1 in 20, Bliss at 1 in 200). You name it; its
 *                 personality is rolled (cheerful shy cheeky grumpy dramatic
 *                 sleepy curious) and colours everything it says.
 *   Real time     hunger, happiness and cleanliness drop in real time, also
 *                 while you're away (slower: it naps a lot when alone). It
 *                 sleeps at Stockholm night (22–08). It poops; too much mess or
 *                 an empty belly makes it sick; medicine fixes that.
 *   Growing       baby → child (1 day and 2 visits) → adult (3 days and 4
 *                 visits). The adult is "loved" or "neglected" by how it was
 *                 cared for.
 *   Death         left hungry, unhappy or sick for days, it dies. A grave shows
 *                 on the LCD; after a while a new egg comes. Its name is kept
 *                 in Memories.
 *
 * Device buttons: FEED (snack or a file from your computer) · PLAY (the
 * left-or-right game) · OUT (the hill, coming in stage 3). Click the LCD to
 * clean up or give medicine; double-click the device for its status window;
 * drag it by the shell to move it.
 *
 * State: localStorage knoxia_pet. Debug: KnoxiaPet.debug.* (see bottom).
 * Classic script sharing the os/ global scope; art from os/pet-art.js.
 */
'use strict';

const KnoxiaPet = (() => {
    const KEY = 'knoxia_pet', POS_KEY = 'knoxia_pet_pos';
    const H = 3600 * 1000, MIN = 60 * 1000, DAY = 24 * H;
    const COMMON = ['fluff', 'glub', 'moss', 'ember', 'dusk', 'tuft', 'groove'];
    const PERSONALITIES = ['cheerful', 'shy', 'cheeky', 'grumpy', 'dramatic', 'sleepy', 'curious'];

    // ── what it says (by personality; {name} = the visitor, {pet} = the pet) ──
    const SAY = {
        scolded:  { cheerful: 'okay... i\'ll stop.', shy: 'sorry...', cheeky: 'fine. you caught me.', grumpy: 'hmph.', dramatic: 'I have been JUDGED.', sleepy: 'okay okay...', curious: 'how did you know?' },
        scoldNo:  { cheerful: 'what did i do?', shy: '...', cheeky: 'rude.', grumpy: 'I DIDN\'T DO ANYTHING.', dramatic: 'UNFAIR!', sleepy: 'huh?', curious: 'was that for me?' },
        hello:    { cheerful: 'hi!! hi!! you\'re here!', shy: '...hello.', cheeky: 'oh. a human. neat.', grumpy: 'you woke me up.', dramatic: 'FINALLY. someone.', sleepy: 'mm... hi...', curious: 'who are you? what\'s this? where are we?' },
        backSoon: { cheerful: 'yay, you\'re back!', shy: '...you came back.', cheeky: 'miss me?', grumpy: 'hm. you again.', dramatic: 'you LEFT me.', sleepy: 'oh. hi again.', curious: 'where did you go?' },
        backDay:  { cheerful: 'a whole day! i counted!', shy: 'i waited. it was quiet.', cheeky: 'one day. one whole day.', grumpy: 'took you long enough.', dramatic: 'a DAY. i aged.', sleepy: 'i slept the whole time.', curious: 'what happens outside? tell me.' },
        backDays: { cheerful: 'you were gone {days} days... but you\'re here!', shy: '...{days} days. i thought you forgot.', cheeky: '{days} days. wow. okay.', grumpy: '{days} days. don\'t talk to me.', dramatic: '{days} DAYS. i almost DIED.', sleepy: '{days} days? felt like a nap.', curious: '{days} days. i counted the pixels.' },
        hungry:   { cheerful: 'tummy rumbles!', shy: 'um... food?', cheeky: 'feed me or i bite.', grumpy: 'FOOD.', dramatic: 'i\'m wasting away...', sleepy: 'hungry... and sleepy...', curious: 'what does a song taste like?' },
        fed:      { cheerful: 'yum!', shy: 'thank you...', cheeky: 'acceptable.', grumpy: 'fine.', dramatic: 'you SAVED me.', sleepy: 'mmm... nap now.', curious: 'interesting flavour.' },
        likes:    { cheerful: 'my FAVOURITE!', shy: 'oh... i like this one.', cheeky: 'now we\'re talking.', grumpy: '...okay that\'s good.', dramatic: 'the BEST thing i\'ve EVER eaten.', sleepy: 'tasty...', curious: 'this one has layers.' },
        full:     { cheerful: 'too full!', shy: 'i can\'t...', cheeky: 'nope.', grumpy: 'no.', dramatic: 'one more bite and i EXPLODE.', sleepy: 'zzz...', curious: 'where would it even go?' },
        win:      { cheerful: 'you got it!', shy: 'you guessed right...', cheeky: 'lucky.', grumpy: 'whatever.', dramatic: 'GENIUS!', sleepy: 'nice...', curious: 'how did you know?' },
        lose:     { cheerful: 'haha, nope!', shy: 'sorry...', cheeky: 'too slow.', grumpy: 'wrong.', dramatic: 'BETRAYAL.', sleepy: 'oops...', curious: 'try the other side?' },
        poop:     { cheerful: 'oops!', shy: '...don\'t look.', cheeky: 'present for you.', grumpy: 'deal with it.', dramatic: 'how EMBARRASSING.', sleepy: 'oh no...', curious: 'where did that come from?' },
        clean:    { cheerful: 'sparkly!', shy: 'thanks...', cheeky: 'about time.', grumpy: 'hmph.', dramatic: 'I CAN BREATHE.', sleepy: 'nice...', curious: 'where does it go?' },
        sick:     { cheerful: 'i don\'t feel so good...', shy: '...i feel bad.', cheeky: 'i think i\'m broken.', grumpy: 'ugh.', dramatic: 'this is the END.', sleepy: 'so tired...', curious: 'is this what sick is?' },
        healed:   { cheerful: 'all better!', shy: 'better now... thank you.', cheeky: 'back in business.', grumpy: 'about time.', dramatic: 'I LIVE!', sleepy: 'better... sleepy though.', curious: 'what was in that?' },
        night:    { cheerful: 'night night!', shy: '...goodnight.', cheeky: 'lights out, human.', grumpy: 'go away, i\'m sleeping.', dramatic: 'goodbye cruel day.', sleepy: 'FINALLY.', curious: 'what happens while i sleep?' },
        woken:    { cheerful: 'huh? oh, hi...', shy: '...it\'s late.', cheeky: 'rude.', grumpy: 'I WAS SLEEPING.', dramatic: 'WHO DARES.', sleepy: 'zzz... no.', curious: 'is it morning? no?' },
        petted:   { cheerful: 'hehe!', shy: '!!', cheeky: 'don\'t get used to it.', grumpy: 'hm.', dramatic: 'love me MORE.', sleepy: 'mm.', curious: 'what was that for?' },
        grew:     { cheerful: 'i grew!!', shy: '...i\'m bigger now.', cheeky: 'look at me now.', grumpy: 'don\'t stare.', dramatic: 'BEHOLD.', sleepy: 'growing is tiring.', curious: 'what will i be next?' },
        // OUT on the hill (stage 3)
        outGo:    { cheerful: 'outside!! wheee!', shy: '...okay. just for a bit.', cheeky: 'freedom.', grumpy: 'fine. i\'ll go look.', dramatic: 'THE WORLD AWAITS.', sleepy: 'grass looks soft...', curious: 'what\'s over there? and there?' },
        outNight: { cheerful: 'it\'s dark out... tomorrow?', shy: 'no... it\'s dark.', cheeky: 'it\'s bedtime, genius.', grumpy: 'it\'s NIGHT.', dramatic: 'the dark would SWALLOW me.', sleepy: 'zzz.', curious: 'what\'s out there at night? ...tomorrow.' },
        outBusy:  { cheerful: 'i\'m outside! press OUT to call me!', shy: '...i\'m on the hill.', cheeky: 'not home. try OUT.', grumpy: 'i\'m OUT. obviously.', dramatic: 'i\'m on an ADVENTURE.', sleepy: 'on the hill... napping...', curious: 'i\'m exploring! OUT brings me back.' },
        hillPet:  { cheerful: 'hehe! the grass tickles!', shy: '!! you found me.', cheeky: 'i was busy.', grumpy: 'i\'m exploring.', dramatic: 'you came all this way for ME?', sleepy: 'mm... sunny...', curious: 'did you know grass is pixels too?' },
        wSun:     { cheerful: 'the sun is so warm!', shy: 'it\'s bright out here...', cheeky: 'nice day for it.', grumpy: 'too bright.', dramatic: 'I AM BASKING.', sleepy: 'perfect nap weather.', curious: 'where does the sun go at night?' },
        wRain:    { cheerful: 'rain! i\'m soggy!', shy: 'i\'m wet...', cheeky: 'great. wet.', grumpy: 'WET. why.', dramatic: 'i\'m DROWNING.', sleepy: 'rain sounds nice...', curious: 'where does the rain come from?' },
        wSnow:    { cheerful: 'SNOW!! it\'s cold and fluffy!', shy: 'cold...', cheeky: 'snow. finally something fun.', grumpy: 'cold feet.', dramatic: 'a WINTER WONDERLAND.', sleepy: 'snow is a blanket...', curious: 'every flake is different?' },
        wFog:     { cheerful: 'i can\'t see anything! hehe', shy: 'where did everything go?', cheeky: 'spooky.', grumpy: 'can\'t see.', dramatic: 'the hill is GONE.', sleepy: 'cloudy... cozy...', curious: 'is the world still there?' },
        wStorm:   { cheerful: 'too loud! going home!', shy: '!!! home!', cheeky: 'nope. nope nope.', grumpy: 'NO.', dramatic: 'THE SKY IS ANGRY.', sleepy: 'too loud to sleep!', curious: 'was that... the sky?' },
        fireNear: { cheerful: 'he made a fire! it\'s warm!', shy: '...who is that?', cheeky: 'he talks weird.', grumpy: 'stranger.', dramatic: 'a MYSTERIOUS traveller.', sleepy: 'warm fire...', curious: 'what language is that? i almost get it.' },
        craterBurning: { cheerful: 'that\'s too hot!', shy: 'i don\'t want to go there.', cheeky: 'hot hot hot.', grumpy: 'the hill is ON FIRE.', dramatic: 'THE END TIMES.', sleepy: 'too hot to nap.', curious: 'something fell from the sky.' },
        crater:   { cheerful: 'a big hole! it smells like smoke!', shy: 'it\'s so deep...', cheeky: 'nice hole.', grumpy: 'someone broke the hill.', dramatic: 'a SCAR on the land.', sleepy: 'it\'s still warm in there...', curious: 'what was the thing that fell?' },
        shardBurning: { cheerful: 'that fire... it feels like me?', shy: 'it\'s calling me...', cheeky: 'huh. it smells like me.', grumpy: 'that rock. it\'s mine.', dramatic: 'MY PEOPLE.', sleepy: 'warm like home...', curious: 'that rock looks like me.' },
        shardCrater: { cheerful: 'i came from somewhere like this!', shy: '...home?', cheeky: 'i know this rock.', grumpy: 'don\'t ask.', dramatic: 'I REMEMBER THE SKY.', sleepy: 'smells like home...', curious: 'am i from up there?' },
        back_called: { cheerful: 'coming!', shy: 'okay...', cheeky: 'fine, fine.', grumpy: 'i was BUSY.', dramatic: 'my adventure... ENDED.', sleepy: 'okay... home...', curious: 'but i wasn\'t done!' },
        back_night:  { cheerful: 'getting dark! home!', shy: 'it\'s getting dark...', cheeky: 'bedtime.', grumpy: 'cold. home.', dramatic: 'night FALLS.', sleepy: 'sleepy... home...', curious: 'the stars are out. home now.' },
        back_hungry: { cheerful: 'i\'m hungry, going home!', shy: '...hungry.', cheeky: 'snack time.', grumpy: 'FOOD.', dramatic: 'i must RETURN. for snacks.', sleepy: 'hungry...', curious: 'can i eat grass? no. home.' },
        back_fire:   { cheerful: 'FIRE! FIRE! HOME!', shy: '!!!!', cheeky: 'NOPE.', grumpy: 'WHAT WAS THAT.', dramatic: 'THE SKY FELL. I SAW IT.', sleepy: 'AWAKE. HOME.', curious: 'something hit the hill!!' },
        back_tired:  { cheerful: 'that was fun!', shy: 'i went outside!', cheeky: 'seen it all.', grumpy: 'enough outside.', dramatic: 'what a JOURNEY.', sleepy: 'nap time.', curious: 'i\'ll tell you what i saw later.' },
    };

    // ── state ─────────────────────────────────────────────────────────────
    let st = null;
    const load = () => { try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { st = null; } };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* full or private */ } };
    const clamp = v => Math.max(0, Math.min(100, v));
    function rollSpecies() {
        const r = Math.random();
        if (r < 0.005) return 'bliss';
        if (r < 0.055) return 'static';
        if (r < 0.105 || (typeof KnoxiaMeteor !== 'undefined' && KnoxiaMeteor.active && r < 0.205)) return 'shard'; // more likely while the hill burns
        return COMMON[Math.floor(Math.random() * COMMON.length)];
    }
    function newEgg(themeKeep, reinstalled = false) {
        const prev = st;
        st = {
            v: 2, theme: themeKeep || randomTheme(), species: rollSpecies(), name: '', personality: PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)],
            stage: 'egg', form: 'loved', eggAt: Date.now(), born: 0, lastTick: Date.now(), lastSeen: Date.now(),
            hunger: 80, happy: 80, clean: 100, poops: 0, sick: false, sickSince: 0, care: 0, careN: 0,
            visits: 1, starveSince: 0, dead: null, generation: (prev?.generation || 0) + 1, memories: prev?.memories || [], nextPoop: 0,
            reinstalled: reinstalled || !!prev?.reinstalled,
        };
        save();
    }
    function stockholmHour() { return World.stockholm().hour; }
    const isNight = () => { const h = stockholmHour(); return h >= 22 || h < 8; };
    const alive = () => st && !st.dead && st.stage !== 'egg';

    // Time passes: decay needs from lastTick to now, in 10-minute steps. While
    // nobody is here (more than an hour since lastSeen) it all goes 3× slower.
    function simulate(now = Date.now()) {
        if (!alive()) { if (st) st.lastTick = now; return; }
        let t = st.lastTick || now;
        const step = 10 * MIN;
        let guard = 0;
        while (t < now && guard++ < 5000) {
            const dt = Math.min(step, now - t); t += dt;
            const away = t - (st.lastSeen || t) > H;
            const hours = dt / H * (away ? 0.33 : 1);
            const h = World.stockholm(new Date(t)).hour;
            const sleeping = h >= 22 || h < 8;
            st.hunger = clamp(st.hunger - hours * (sleeping ? 2 : 5.5));
            st.happy = clamp(st.happy - hours * (sleeping ? 1 : 4) - (st.poops >= 2 ? hours * 3 : 0));
            if (!sleeping && t >= (st.nextPoop || 0)) { if (st.nextPoop) st.poops = Math.min(4, st.poops + 1); st.nextPoop = t + (2.5 + Math.random() * 2) * H / (away ? 0.33 : 1); }
            st.clean = clamp(100 - st.poops * 25);
            if (!st.sick && ((st.poops >= 3 && Math.random() < hours * 0.25) || (st.hunger <= 0 && Math.random() < hours * 0.15))) { st.sick = true; st.sickSince = t; }
            const bad = st.hunger <= 0 && st.happy <= 5;
            st.starveSince = bad ? (st.starveSince || t) : 0;
            st.care += (st.hunger + st.happy + st.clean) / 300 * hours; st.careN += hours;
            // death: 72 h starving and miserable, or 48 h sick without medicine
            if ((st.starveSince && t - st.starveSince > 72 * H) || (st.sick && t - st.sickSince > 48 * H)) { die(t); break; }
        }
        st.lastTick = now;
        grow();
    }
    function grow() {
        if (!alive() || !st.born) return;
        const age = Date.now() - st.born;
        const was = st.stage;
        if (st.stage === 'baby' && age > DAY && st.visits >= 2) st.stage = 'child';
        if (st.stage === 'child' && age > 3 * DAY && st.visits >= 4) {
            st.stage = 'adult';
            const avg = st.careN >= 6 ? st.care / st.careN : 0.7; // too little history (or debug ageing): assume it was looked after
            st.form = (avg > 0.55 && st.personality !== 'grumpy') || avg > 0.7 ? 'loved' : 'neglected';
        }
        if (was !== st.stage) { save(); setTimeout(() => { say('grew'); beep('grow'); }, 1500); }
    }
    function die(at) {
        st.dead = { at, name: st.name, species: st.species };
        st.memories = [...(st.memories || []), { name: st.name, species: st.species, born: st.born, died: at, gen: st.generation, food: st.lastFood || '' }].slice(-20);
        save();
    }

    // ── sound (mixer: effects) ────────────────────────────────────────────
    function beep(kind = 'tap') {
        if (!settingEnabled('ui_sounds', true) || !settingEnabled('pet_beeps', true) || typeof _uiAudioCtx === 'undefined') return;
        try {
            const c = _uiAudioCtx, out = mixOut(c, 'effects'), t = c.currentTime;
            const notes = { tap: [[1760, 0, .05]], happy: [[1319, 0, .07], [1760, .08, .1]], sad: [[880, 0, .12], [660, .14, .2]], call: [[2093, 0, .06], [2093, .12, .06], [2093, .24, .06]], grow: [[1047, 0, .08], [1319, .09, .08], [1568, .18, .08], [2093, .27, .16]], hatch: [[784, 0, .06], [988, .07, .06], [1175, .14, .06], [1568, .21, .2]], die: [[784, 0, .3], [622, .32, .3], [523, .64, .6]] }[kind] || [[1760, 0, .05]];
            notes.forEach(([f, d, len]) => {
                const o = c.createOscillator(), g = c.createGain();
                o.type = 'square'; o.frequency.value = f;
                g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.035, t + d + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d + len);
                o.connect(g); g.connect(out); o.start(t + d); o.stop(t + d + len + 0.02);
            });
        } catch (e) { /* audio optional */ }
    }

    // ── the device on the desktop ─────────────────────────────────────────
    let root = null, lcd = null, lcdCtx = null, bubble = null, frame = 0, anim = null, timer = 0, tickTimer = 0, petX = 1, petDir = 1, game = null, attention = false;
    const LCD_W = 26, LCD_H = 24;
    // The device is a pre-rendered 3D model (os/nibblo-themes.js, images/nibblo/):
    // a body image, a chain image that swings, and the live LCD canvas, the
    // button hit areas and the icon highlight placed over it from the theme's
    // render coordinates. devW() is its width on the desktop in CSS px.
    // Size: right-click → Small / Medium / Large (setting pet_size). Medium matches the old 2D device.
    const SIZES = { small: 175, medium: 210, large: 250 };
    const devW = () => SIZES[readSetting('pet_size', 'medium')] || SIZES.medium;
    // LCD pixels: a whole number of screen pixels per dot (3 CSS px, × the
    // display's pixel ratio), centred in the screen, so the dot grid is crisp.
    let PITCH = 3, GAP = 1, OX = 0, OY = 0;
    // On the small LCD a baby at its real size (0.55) was an unreadable blob; draw it bigger there.
    const LCD_SIZE = { baby: 0.7, child: 0.86, adult: 1 };
    const themeKey = () => (st && NIBBLO_THEMES[st.theme]) ? st.theme : 'luna-solid';
    const theme = () => NIBBLO_THEMES[themeKey()];
    const pick = a => a[Math.floor(Math.random() * a.length)];
    // a fresh egg: half the time a classic model in a random colour, half the time one of the special looks;
    // either way in a random build (solid, see-through or hybrid)
    const randomTheme = () => Math.random() < .5 ? `${pick(NIBBLO_DESIGNS)}-${pick(NIBBLO_COLORS)}` : `${pick(NIBBLO_SPECIAL)}-${pick(NIBBLO_BUILDS)}`;
    // looks saved before the special looks had builds keep the build they used to have
    const OLD_KEYS = { luna: 'luna-solid', aero: 'aero-hybrid', vista: 'vista-hybrid', dorfic: 'dorfic-solid', grunge: 'grunge-solid', session: 'session-hybrid', chrome: 'chrome-solid' };
    // the printed care icons, in faceplate order (the 8th, "call", only lights up by itself)
    const MENU = ['food', 'light', 'play', 'med', 'bath', 'meter', 'scold'];
    let sel = -1, selTimer = 0, lcdMenu = null; // lcdMenu: { items, i } (PLAY → game / out)

    function layout() {
        if (!root) return;
        const t = theme(), W = devW(), k = W / t.size[0], key = themeKey();
        root.style.width = W + 'px'; root.style.height = Math.round(t.size[1] * k) + 'px';
        root.querySelector('.pf-body').src = `images/nibblo/${key}-body.webp`;
        const chain = root.querySelector('.pf-chain'); chain.src = `images/nibblo/${key}-chain.webp`;
        chain.style.transformOrigin = `${t.pivot[0] * k}px ${t.pivot[1] * k}px`;
        // the shell's hit area: an ellipse over the body's bounding box (below the loop)
        const [bx0, by0, bx1, by1] = t.bbox, hit = root.querySelector('.pf-hit'), top = by0 + (by1 - by0) * .06;
        Object.assign(hit.style, { left: bx0 * k + 'px', top: top * k + 'px', width: (bx1 - bx0) * k + 'px', height: (by1 - top) * k + 'px' });
        // LCD
        const { tl, br } = t.lcd, cssW = Math.round((br[0] - tl[0]) * k), cssH = Math.round((br[1] - tl[1]) * k);
        const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
        PITCH = 3 * dpr; GAP = dpr; lcd.width = cssW * dpr; lcd.height = cssH * dpr;
        OX = Math.floor((lcd.width - LCD_W * PITCH) / 2); OY = Math.floor((lcd.height - LCD_H * PITCH) / 2);
        Object.assign(lcd.style, { left: Math.round(tl[0] * k) + 'px', top: Math.round(tl[1] * k) + 'px', width: cssW + 'px', height: cssH + 'px' });
        const glare = root.querySelector('.pf-glare'); Object.assign(glare.style, { left: lcd.style.left, top: lcd.style.top, width: lcd.style.width, height: lcd.style.height });
        // buttons
        root.querySelectorAll('.pf-btn').forEach((b, i) => { const { c, r } = t.buttons[i], R = r * k * 1.15; Object.assign(b.style, { left: c[0] * k - R + 'px', top: c[1] * k - R + 'px', width: R * 2 + 'px', height: R * 2 + 'px' }); });
        positionSel();
        render();
    }
    function positionSel() {
        if (!root) return;
        const s = root.querySelector('.pf-sel'), t = theme(), k = devW() / t.size[0];
        const i = sel >= 0 ? sel : (attention ? 7 : -1);
        if (i < 0) { s.hidden = true; return; }
        const [x, y] = t.icons[i], half = t.iconSize * k * 1.12;
        Object.assign(s.style, { left: x * k - half + 'px', top: y * k - half + 'px', width: half * 2 + 'px', height: half * 2 + 'px' });
        s.hidden = false; s.classList.toggle('is-call', i === 7 && sel < 0);
    }
    function build() {
        if (root?.isConnected) return root;
        const desk = document.getElementById('desktop'); if (!desk) return null;
        root = el('div', 'pf-device');
        root.innerHTML = '<div class="pf-hit"></div><img class="pf-body" alt="" draggable="false"><canvas class="pf-lcd"></canvas><div class="pf-glare"></div><div class="pf-sel" hidden></div>'
            + ['a', 'b', 'c'].map(b => `<button type="button" class="pf-btn" data-btn="${b}" aria-label="${b.toUpperCase()}"></button>`).join('')
            + '<img class="pf-chain" alt="" draggable="false">';
        lcd = root.querySelector('.pf-lcd'); lcdCtx = lcd.getContext('2d');
        desk.appendChild(root);
        layout(); place();
        root.querySelectorAll('.pf-btn').forEach(btn => btn.addEventListener('click', e => { e.stopPropagation(); pressDown(btn); press(btn.dataset.btn, btn); }));
        lcd.addEventListener('click', e => { e.stopPropagation(); lcdClick(); });
        root.addEventListener('dblclick', e => { if (!e.target.closest('.pf-btn')) openStatus(); });
        // drag by the shell; the chain swings with the movement
        let drag = null;
        root.querySelector('.pf-hit').addEventListener('mousedown', e => {
            if (e.button !== 0) return;
            const r = root.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, lx: e.clientX, lt: performance.now() }; e.preventDefault();
            root.classList.add('is-dragging');
        });
        document.addEventListener('mousemove', e => {
            if (!drag) return;
            const d = desk.getBoundingClientRect();
            const x = Math.max(-40, Math.min(d.width - root.offsetWidth + 40, e.clientX - d.left - drag.dx));
            const y = Math.max(-40, Math.min(d.height - root.offsetHeight + 40, e.clientY - d.top - drag.dy));
            root.style.left = x + 'px'; root.style.top = y + 'px'; root.style.right = 'auto'; root.style.bottom = 'auto';
            const now = performance.now(), dt = Math.max(8, now - drag.lt) / 1000, vx = (e.clientX - drag.lx) / dt;
            chainPush(Math.max(-3000, Math.min(3000, vx))); drag.lx = e.clientX; drag.lt = now;
            positionBubble();
        });
        document.addEventListener('mouseup', () => {
            if (!drag) return; drag = null; root.classList.remove('is-dragging'); chainPush(0); // it stops: the chain carries on
            try { localStorage.setItem(POS_KEY, JSON.stringify({ x: root.offsetLeft / desk.clientWidth, y: root.offsetTop / desk.clientHeight })); } catch (e) {}
        });
        window.addEventListener('resize', place);
        root.addEventListener('contextmenu', e => {
            e.preventDefault(); e.stopPropagation();
            const d = desk.getBoundingClientRect();
            buildContextMenu([
                { label: 'Status...', action: openStatus },
                ...(out ? [{ label: `Call ${st.name || 'it'} back`, action: () => comeBack('called') }] : []),
                { label: 'Change look...', disabled: !st, action: () => pickLook() },
                { label: 'How to play...', action: howTo },
                null,
                ...['small', 'medium', 'large'].map(sz => ({ label: (readSetting('pet_size', 'medium') === sz ? '✓ ' : '    ') + 'Size: ' + sz[0].toUpperCase() + sz.slice(1), action: () => { writeSetting('pet_size', sz); layout(); positionBubble(); } })),
                null,
                { label: settingEnabled('pet_quiet', false) ? 'Let it talk' : 'Quiet', action: () => writeSetting('pet_quiet', settingEnabled('pet_quiet', false) ? '0' : '1') },
            ], e.clientX - d.left, e.clientY - d.top);
        });
        return root;
    }
    function place() {
        if (!root) return;
        let pos = null; try { pos = JSON.parse(localStorage.getItem(POS_KEY) || 'null'); } catch (e) {}
        const desk = document.getElementById('desktop');
        if (pos && desk) { root.style.left = Math.round(pos.x * desk.clientWidth) + 'px'; root.style.top = Math.round(pos.y * desk.clientHeight) + 'px'; root.style.right = 'auto'; root.style.bottom = 'auto'; }
        else { root.style.right = '10px'; root.style.bottom = '-8px'; root.style.left = 'auto'; root.style.top = 'auto'; }
    }
    function setTheme(key) {
        if (!st || !NIBBLO_THEMES[key]) return;
        st.theme = key; save(); registerIcons(); layout();
        chainKick(.5);
    }
    function pressDown(btn) { btn.classList.remove('is-down'); void btn.offsetWidth; btn.classList.add('is-down'); setTimeout(() => btn.classList.remove('is-down'), 140); chainKick(.12); }

    // ── the keychain: a damped pendulum hanging from the loop ─────────────
    // Dragging the device sideways swings it the other way; pressing a button
    // jiggles it. Runs only while it's moving.
    let chA = 0, chV = 0, chRaf = 0, chLast = 0, lastVx = 0;
    function chainPush(vx) { // a change in sideways speed swings it the other way
        chV -= (vx - lastVx) * .0032; lastVx = vx; chainRun();
    }
    function chainKick(v) { chV += (Math.random() < .5 ? -1 : 1) * v; chainRun(); }
    function chainRun() {
        if (chRaf || World.prefs?.reduceMotion?.()) return;
        chLast = performance.now();
        const step = now => {
            const dt = Math.min(.04, (now - chLast) / 1000); chLast = now;
            chV += (-26 * Math.sin(chA) - 2.2 * chV) * dt; chA += chV * dt;
            if (Math.abs(chA) > 1.1) { chA = Math.sign(chA) * 1.1; chV *= -.4; } // it hits the shell and bounces
            const c = root?.querySelector('.pf-chain'); if (c) c.style.transform = `rotate(${chA}rad)`;
            if (Math.abs(chA) < .002 && Math.abs(chV) < .01) { chA = chV = 0; if (c) c.style.transform = ''; chRaf = 0; return; }
            chRaf = requestAnimationFrame(step);
        };
        chRaf = requestAnimationFrame(step);
    }

    // ── icons (window title bar, taskbar, the Snack menu item) ────────────
    // The device itself (its theme thumbnail), and a little pixel cookie.
    // Registered with os/icons.js so makeXPIcon() finds them like any other icon type.
    function registerIcons() {
        if (typeof XP_EXTRA_ICONS === 'undefined') return;
        XP_EXTRA_ICONS.nibblo = `images/nibblo/${themeKey()}-thumb.webp`;
        if (!XP_EXTRA_ICONS.pf_snack) {
            const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
            const rows = ['.....####.....', '...########...', '..###c#####c#.', '.##c#########.', '.#######c####.', '.##c#########.', '.########c###.', '..##c######...', '...########...', '.....####.....'];
            rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '.') return; g.fillStyle = ch === 'c' ? '#5a3214' : '#d9973f'; g.fillRect(x + 1, y + 3, 1, 1); }));
            g.fillStyle = 'rgba(0,0,0,.35)'; rows.forEach((r, y) => { const a = r.indexOf('#'), b = r.lastIndexOf('#'); if (a >= 0) { g.fillRect(a + 1, y + 3, 1, 1); g.fillRect(b + 1, y + 3, 1, 1); } });
            XP_EXTRA_ICONS.pf_snack = c.toDataURL();
        }
    }

    // ── speech ────────────────────────────────────────────────────────────
    function say(key, vars = {}, force = false) {
        if (!st || (!force && settingEnabled('pet_quiet', false))) return;
        const table = SAY[key]; let text = table ? (table[st.personality] || table.cheerful) : key;
        text = text.replace('{name}', World.name() || 'you').replace('{pet}', st.name || 'it').replace('{days}', vars.days ?? '');
        showBubble(text);
    }
    function showBubble(text, ms = 4200) {
        if (!root) return;
        bubble?.remove();
        bubble = el('div', 'pf-bubble'); bubble.textContent = text;
        document.getElementById('desktop').appendChild(bubble);
        positionBubble();
        clearTimeout(bubble._t); const b = bubble; b._t = setTimeout(() => { b.classList.add('is-leaving'); setTimeout(() => b.remove(), 250); }, ms);
    }
    function positionBubble() {
        if (!bubble?.isConnected || !root) return;
        const rr = root.getBoundingClientRect(), dr = root.parentElement.getBoundingClientRect(); // (works while scaled in the centre too)
        const t = theme();
        let x = rr.left - dr.left + rr.width / 2, y = rr.top - dr.top + rr.height * (t.bbox[1] / t.size[1]) + 6;
        if (out && !out.flying) { const p = groundPoint(out.u, out.d), P = hillPx(); if (p) { x = p.x; y = p.y - 22 * P; } }
        bubble.style.left = Math.max(6, Math.min(x - bubble.offsetWidth / 2, root.parentElement.clientWidth - bubble.offsetWidth - 6)) + 'px';
        bubble.style.top = Math.max(6, y - bubble.offsetHeight - 4) + 'px';
    }

    // ── LCD drawing ───────────────────────────────────────────────────────
    let INK = 'rgba(29,40,27,', GLOW = false;
    const LEVEL_A = [.07, .22, .62, 1];
    function dot(x, y, level) {
        lcdCtx.fillStyle = INK + LEVEL_A[level] + ')';
        lcdCtx.fillRect(OX + x * PITCH, OY + y * PITCH, PITCH - GAP, PITCH - GAP);
    }
    const ICONS = {
        attn: ['.#.', '.#.', '.#.', '...', '.#.'], heart: ['#.#', '###', '.#.'], bowl: ['#...#', '.###.'], zz: ['###', '.#.', '###'],
        poop: ['..#...', '.###..', '#####.', '.####.'], skull: ['.###.', '#.#.#', '#####', '.#.#.'], med: ['..#..', '.###.', '#####', '.###.', '..#..'],
        food: ['.##.', '####', '####', '.##.'], arrowL: ['..#', '.##', '###', '.##', '..#'], arrowR: ['#..', '##.', '###', '##.', '#..'], q: ['.##.', '#..#', '..#.', '....', '..#.'],
        sparkle: ['.#.', '###', '.#.'],
    };
    function icon(name, x, y, level = 3) { (ICONS[name] || []).forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') dot(x + i, y + j, level); })); }
    function drawPetGrid(g, ox, oy, pal) {
        for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
            const col = g[y][x]; if (!col) continue;
            const xx = ox + x, yy = oy + y; if (xx < 0 || xx >= LCD_W || yy < 0 || yy >= LCD_H) continue;
            dot(xx, yy, levelFor(col, pal));
        }
    }
    const levelFor = (col, pal) => PetArt.lcdLevel(col, pal);
    const lcdPal = () => PetArt.lcdPal(st.species);
    function render() {
        if (!lcdCtx || !st) return;
        const t = theme(); INK = `rgba(${t.lcdInk.join(',')},`; GLOW = t.lcdGlow;
        lcdCtx.clearRect(0, 0, lcd.width, lcd.height);
        const bg = lcdCtx.createLinearGradient(0, 0, 0, lcd.height); bg.addColorStop(0, t.lcdBg[0]); bg.addColorStop(1, t.lcdBg[1]);
        lcdCtx.fillStyle = bg; lcdCtx.fillRect(0, 0, lcd.width, lcd.height);
        if (GLOW) { lcdCtx.shadowColor = INK + '.9)'; lcdCtx.shadowBlur = PITCH * 1.5; } else lcdCtx.shadowBlur = 0;
        if (st.lightsOff && isNight()) { lcdCtx.fillStyle = 'rgba(0,0,0,.55)'; lcdCtx.fillRect(0, 0, lcd.width, lcd.height); if (frame % 6 < 3) icon('zz', 22, 1, 2); return; }
        for (let y = 0; y < LCD_H; y++) for (let x = 0; x < LCD_W; x++) dot(x, y, 0);
        if (st.dead) {
            drawPetGrid(PetArtGraveGrid(frame), 1, 0, { o: '#3a3a44', s: '#7a7a86' });
            return;
        }
        if (game) return renderGame();
        if (lcdMenu) return renderLcdMenu();
        if (out) { // nobody home: an open door and an arrow pointing out
            for (let y = 6; y < 20; y++) { dot(9, y, 3); dot(16, y, 3); }
            for (let x = 9; x <= 16; x++) dot(x, 6, 3);
            for (let y = 7; y < 20; y++) dot(10 + Math.floor((y - 7) / 6), y, 2);
            if (frame % 2) icon('arrowR', 19, 11);
            return;
        }
        const sleeping = alive() && isNight();
        let mood = 'idle';
        if (anim) mood = anim.mood;
        else if (sleeping) mood = 'sleep';
        else if (st.sick) mood = 'sad';
        else if (alive() && (st.hunger < 20 || st.happy < 20)) mood = 'sad';
        const stage = st.stage === 'egg' ? (st.hatching ? 'hatch' : 'egg') : st.stage;
        const wrong = st.stage !== 'egg' && (wrongNow() || Date.now() < closeupUntil);
        if (Date.now() < closeupUntil) { // story close-up: its face fills the screen for a moment
            const fg = PetArt.compose({ species: st.species, stage: 'adult', mood: 'sad', frame, wrong: true }), wp = PetArt.lcdPal(st.species, true);
            for (let y = 0; y < 12; y++) for (let x = 0; x < 13; x++) { const col = fg[4 + y][5 + x]; if (!col) continue; const lv = levelFor(col, wp); dot(x * 2, y * 2, lv); dot(x * 2 + 1, y * 2, lv); dot(x * 2, y * 2 + 1, lv); dot(x * 2 + 1, y * 2 + 1, lv); }
            return;
        }
        const g = PetArt.compose({ species: st.species, stage, mood: st.sick && !anim ? 'sick' : mood, frame, wrong, size: LCD_SIZE[stage], neglected: st.stage === 'adult' && st.form === 'neglected' });
        // keep the sprite on the screen whatever its size (a baby wanders more than an adult)
        let minX = 24, maxX = -1;
        for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (g[y][x]) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
        if (maxX >= 0) petX = Math.max(-minX, Math.min(LCD_W - 1 - maxX, petX));
        const ox = st.stage === 'egg' ? 1 : Math.round(petX);
        drawPetGrid(g, ox, 0, wrong ? PetArt.lcdPal(st.species, true) : lcdPal());
        // status row
        if (attention && frame % 2 === 0) icon('attn', 24, 0);
        if (st.sick) icon('skull', 0, 0, 2);
        for (let i = 0; i < st.poops; i++) icon('poop', 20 - (i % 2) * 7, 20 - Math.floor(i / 2) * 5, 3);
        if (anim?.icon) icon(anim.icon, anim.ix ?? 20, anim.iy ?? 4);
    }
    const PetArtGraveGrid = f => PetArt.graveGrid(f);

    // ── actions ───────────────────────────────────────────────────────────
    function play(mood, ms, extra = {}) { anim = { mood, until: Date.now() + ms, ...extra }; render(); }
    // ── the buttons: A moves through the printed icons, B picks, C cancels ──
    function clearSel() { sel = -1; clearTimeout(selTimer); positionSel(); }
    function press(btn, el2) {
        beep('tap');
        if (!st) return;
        if (st.dead) { say('...', {}, true); return; }
        if (st.stage === 'egg') { showBubble(st.hatching ? '!' : '*wobble*', 1400); wobble(); return; }
        if (game) return gameInput(btn);
        if (lcdMenu) return lcdMenuInput(btn);
        if (out) { if (btn === 'c' || (btn === 'b' && MENU[sel] === 'play')) { clearSel(); comeBack('called'); } else if (btn === 'a') nextIcon(); else say('outBusy'); return; }
        if (btn === 'a') return nextIcon();
        if (btn === 'c') { if (sel >= 0) clearSel(); return; }
        // B: do what's selected (nothing selected: a pat)
        const what = MENU[sel];
        const nightOk = what === 'light' || what === 'meter';
        if (isNight() && !nightOk) { st.happy = clamp(st.happy - 4); save(); say('woken'); clearSel(); return; }
        if (sel < 0) return lcdClick();
        clearSel();
        if (what === 'food') return feedMenu(el2);
        if (what === 'light') { st.lightsOff = !st.lightsOff; save(); beep(st.lightsOff ? 'sad' : 'happy'); render(); if (st.lightsOff && !isNight()) showBubble('it\'s not bedtime yet!', 1800); return; }
        if (what === 'play') { lcdMenu = { items: ['game', 'out'], i: 0 }; render(); return; }
        if (what === 'med') { if (!st.sick) { showBubble('i\'m not sick!', 1600); return; } return giveMedicine(); }
        if (what === 'bath') { if (!st.poops) { showBubble('already clean!', 1400); return; } return cleanUp(); }
        if (what === 'meter') return openStatus();
        if (what === 'scold') return scold();
    }
    function nextIcon() {
        sel = (sel + 1) % MENU.length; positionSel();
        clearTimeout(selTimer); selTimer = setTimeout(clearSel, 9000);
    }
    function lcdMenuInput(btn) {
        if (btn === 'a') { lcdMenu.i = (lcdMenu.i + 1) % lcdMenu.items.length; render(); return; }
        if (btn === 'c') { lcdMenu = null; render(); return; }
        const pick = lcdMenu.items[lcdMenu.i]; lcdMenu = null;
        if (pick === 'game') startGame(); else goOut();
        render();
    }
    // the PLAY submenu on the screen: a ball (the game) or a little hill (go out)
    function renderLcdMenu() {
        const ball = ['..###..', '.#...#.', '#.#.#.#', '#..#..#', '#.#.#.#', '.#...#.', '..###..'];
        const hill = ['.......', '....#..', '...#.#.', '..#...#', '.#.....', '#......', '#######'];
        [[ball, 4], [hill, 15]].forEach(([art, x], i) => {
            art.forEach((row, j) => [...row].forEach((ch, k) => { if (ch === '#') dot(x + k, 7 + j, lcdMenu.i === i ? 3 : 1); }));
            if (lcdMenu.i === i && frame % 2) icon('arrowR', x - 4, 9, 3);
        });
        for (let i = 0; i < 5; i++) dot(10 + i, 20, 1);
    }
    function cleanUp() { st.poops = 0; st.clean = 100; st.lastSeen = Date.now(); save(); play('happy', 1600, { icon: 'sparkle' }); say('clean'); beep('happy'); }
    function giveMedicine() {
        st.medicine = (st.medicine || 0) + 1;
        play('sad', 1200, { icon: 'med' }); beep('tap');
        if (st.medicine >= 2) { st.sick = false; st.sickSince = 0; st.medicine = 0; setTimeout(() => { say('healed'); beep('happy'); play('happy', 1800); }, 1300); }
        save();
    }
    // Discipline, like the real toy: now and then it calls for attention when
    // nothing is wrong. Scold it then (the X icon) and it learns; scold it for
    // nothing and it's just hurt. Feeding or patting a fake call spoils it.
    function scold() {
        if (st.fakeCall && Date.now() - st.fakeCall < 10 * MIN) {
            st.fakeCall = 0; st.discipline = Math.min(100, (st.discipline || 0) + 25); st.care += .5; attention = false; positionSel();
            save(); play('sad', 1400); beep('sad'); say('scolded');
        } else { st.happy = clamp(st.happy - 6); save(); play('sad', 1400); beep('sad'); say('scoldNo'); }
    }
    function spoilFakeCall() { if (st.fakeCall) { st.fakeCall = 0; st.discipline = Math.max(0, (st.discipline || 0) - 5); attention = false; positionSel(); save(); } }
    function lcdClick() {
        if (!st) return;
        if (st.dead) { openStatus(); return; }
        if (st.stage === 'egg') { wobble(); return; }
        if (out) { comeBack('called'); return; }
        if (st.poops > 0) return cleanUp();
        if (st.sick) return giveMedicine();
        spoilFakeCall();
        st.happy = clamp(st.happy + 3); save(); play('happy', 1200); say('petted'); beep('happy');
    }
    // FEED: a small menu with a snack and some files from the computer
    // Only from My Documents and My Music (never the Recycle Bin, drives or
    // locked story folders); a song, a text file and a picture first when there
    // are any, so every species can find its favourite.
    function foodOptions() {
        const all = [], kind = t => t === 'wallpaper' ? 'image' : t;
        const walk = node => Object.entries(node || {}).forEach(([n, v]) => {
            if (!v || v.locked || v.hidden) return;
            if (v.type === 'folder') walk(v.children);
            else if (['audio', 'text', 'image', 'wallpaper'].includes(v.type)) all.push({ n: v.label && v.type === 'wallpaper' ? n : n, type: kind(v.type) });
        });
        try { walk(VFS['My Documents']?.children); walk(VFS['My Music']?.children); } catch (e) {}
        all.sort(() => Math.random() - 0.5);
        const picked = [];
        ['audio', 'text', 'image'].forEach(t => { const f = all.find(x => x.type === t && !picked.includes(x)); if (f) picked.push(f); });
        all.forEach(f => { if (picked.length < 5 && !picked.includes(f)) picked.push(f); });
        return picked.sort(() => Math.random() - 0.5);
    }
    const LIKES = { glub: 'audio', groove: 'audio', static: 'audio', moss: 'text', fluff: 'text', tuft: 'text', ember: 'image', bliss: 'image', shard: 'image', dusk: 'audio' };
    function feedMenu(btnEl) {
        const desk = document.getElementById('desktop').getBoundingClientRect();
        const r = (btnEl || root).getBoundingClientRect();
        const icon2 = t => t === 'audio' ? 'audiofile' : t === 'image' ? 'image' : 'text';
        const items = [
            { label: 'Snack', iconType: 'pf_snack', action: () => feed({ n: 'a snack', type: 'snack' }) },
            null,
            ...foodOptions().map(f => ({ label: f.n.length > 30 ? f.n.slice(0, 28) + '…' : f.n, iconType: icon2(f.type), action: () => feed(f) })),
        ];
        // Beside the device (left if there's room, else right), never under it.
        const dr = root.getBoundingClientRect();
        buildContextMenu(items, 0, 0);
        const menu = [...document.querySelectorAll('.xp-context-menu')].pop();
        if (!menu) return;
        menu.style.zIndex = '12600';
        const mw = menu.offsetWidth, mh = menu.offsetHeight;
        let x = dr.left - desk.left - mw - 6;
        if (x < 4) x = Math.min(desk.width - mw - 4, dr.right - desk.left + 6);
        const y = Math.max(4, Math.min(desk.height - mh - 4, r.top - desk.top - mh / 2));
        menu.style.left = x + 'px'; menu.style.top = y + 'px';
    }
    function feed(food) {
        if (st.hunger > 92) { say('full'); play('sad', 1200); return; }
        spoilFakeCall();
        const liked = LIKES[st.species] === food.type;
        st.hunger = clamp(st.hunger + (food.type === 'snack' ? 20 : 32));
        st.happy = clamp(st.happy + (liked ? 14 : 4));
        st.lastSeen = Date.now(); st.lastFood = food.n; save();
        play('eat', 2400, { icon: 'food', ix: 21, iy: 14 });
        beep('happy');
        setTimeout(() => say(liked ? 'likes' : 'fed'), 2400);
    }
    // PLAY → game: "left or right?" — the pet turns one way; guess with A (left) or B (right), C quits. 5 rounds.
    function startGame() {
        if (st.hunger < 10) { say('hungry'); return; }
        game = { round: 0, wins: 0, phase: 'ask', pick: null, answer: null, until: 0 };
        showBubble('which way will i look? ← A · B →', 3000);
        render();
    }
    function gameInput(btn) {
        if (btn === 'c') { game = null; render(); showBubble('aww...', 1200); return; }
        if (game.phase !== 'ask') return;
        game.pick = btn === 'a' ? 'L' : 'R';
        game.answer = Math.random() < 0.5 ? 'L' : 'R';
        game.phase = 'show'; game.until = Date.now() + 1100;
        if (game.pick === game.answer) { game.wins++; beep('happy'); } else beep('sad');
        render();
    }
    function renderGame() {
        icon('q', 1, 1, 2);
        for (let i = 0; i < 5; i++) dot(8 + i * 2, 23, i < game.round ? (i < game.wins ? 3 : 2) : 1);
        const g = PetArt.compose({ species: st.species, stage: st.stage, mood: game.phase === 'show' ? (game.pick === game.answer ? 'happy' : 'sad') : 'idle', frame, size: LCD_SIZE[st.stage] });
        const shift = game.phase === 'show' ? (game.answer === 'L' ? -3 : 3) : 0;
        drawPetGrid(g, 1 + shift, 0, lcdPal());
        if (game.phase === 'ask' && frame % 2) { icon('arrowL', 0, 10); icon('arrowR', 23, 10); }
    }
    function gameTick() {
        if (!game || game.phase !== 'show' || Date.now() < game.until) return;
        game.round++;
        if (game.round >= 5) {
            const won = game.wins >= 3;
            st.happy = clamp(st.happy + 8 + game.wins * 4); st.hunger = clamp(st.hunger - 4); st.lastSeen = Date.now(); save();
            const w = game.wins; game = null;
            play(won ? 'happy' : 'idle', 1800); say(won ? 'win' : 'lose');
            showBubble(`${w} / 5`, 1500);
            return;
        }
        game.phase = 'ask'; game.pick = game.answer = null;
    }
    function wobble() { root?.classList.remove('is-wobble'); void root?.offsetWidth; root?.classList.add('is-wobble'); }

    // ── hatching & naming ─────────────────────────────────────────────────
    function scheduleHatch() {
        if (!st || st.stage !== 'egg') return;
        const wait = Math.max(8000, 60000 - (Date.now() - st.eggAt));
        setTimeout(() => {
            if (!st || st.stage !== 'egg' || document.getElementById('os-layer')?.style.display === 'none') return;
            st.hatching = true; render(); wobble(); beep('call');
            setTimeout(() => { wobble(); beep('call'); }, 1600);
            setTimeout(hatch, 3400);
        }, wait);
    }
    function hatch() {
        st.hatching = false; st.stage = 'baby'; st.born = Date.now(); st.lastTick = Date.now(); st.nextPoop = Date.now() + 2 * H;
        save(); beep('hatch'); play('happy', 2500); render();
        const sp = PetArt.SPECIES[st.species];
        const rare = sp.rarity === 'ultra' ? ' This is extremely rare.' : sp.rarity === 'rare' ? ' This one is rare.' : '';
        setTimeout(() => xpPrompt({
            title: 'Nibblo', label: `It hatched! It's a ${sp.name}.${rare}\n\nWhat do you want to call it?`, value: '',
            onOk: v => {
                st.name = String(v || '').trim().slice(0, 14) || sp.name;
                save();
                setTimeout(() => { say('hello', {}, true); beep('happy'); }, 400);
            },
        }), 1800);
    }
    // The device arrives: a random look (any of the seven), no picker. A note
    // says what it is; the look can be changed later (right-click → Change look...).
    function arrive(reinstall = false) {
        newEgg(null, reinstall); start(); setTimeout(() => { showBubble('*wobble*', 1500); chainKick(.6); }, 900);
        setTimeout(() => showTrayBalloon({ title: reinstall ? 'Nibblo reinstalled itself' : 'Nibblo', icon: 'info', duration: 9000,
            text: reinstall ? "K-Bit Nibblo 2.0 was found in the Recycle Bin and reinstalled itself.\nThere's a new egg inside. It looks familiar."
                : "Someone left a Nibblo on this computer. There's an egg inside.\nA picks an icon, B does it, C cancels. Right-click it for more.",
            onClick: howTo }), 1600);
    }
    // Change look: one row of build tabs (Solid / See-through / Hybrid) for both the classic models
    // in 8 colours and the 7 special looks
    function pickLook() {
        registerIcons();
        const body = el('div', 'pf-looks');
        const cur = NIBBLO_THEMES[themeKey()];
        let build = cur.build || 'solid';
        const tabs = el('div', 'pf-look-tabs');
        const h1 = el('div', 'pf-look-h'); h1.textContent = 'Classic';
        const grid = el('div', 'pf-look-grid pf-look-grid-classic');
        const h2 = el('div', 'pf-look-h'); h2.textContent = 'Special';
        const sp = el('div', 'pf-look-grid');
        const tile = key => {
            const t = NIBBLO_THEMES[key], b = el('button', 'pf-look' + (key === themeKey() ? ' is-current' : '')); b.type = 'button'; b.dataset.key = key;
            const img = el('img'); img.src = `images/nibblo/${key}-thumb.webp`; img.alt = ''; img.loading = 'lazy';
            const name = el('span'); name.textContent = t.color ? t.color[0].toUpperCase() + t.color.slice(1) : t.name;
            b.append(img, name);
            b.addEventListener('click', () => { setTheme(key); body.querySelectorAll('.pf-look').forEach(x => x.classList.toggle('is-current', x.dataset.key === key)); });
            return b;
        };
        const draw = () => {
            const d = build === 'solid' ? 'gloss' : build;
            grid.replaceChildren(...NIBBLO_COLORS.map(c => tile(`${d}-${c}`)));
            sp.replaceChildren(...NIBBLO_SPECIAL.map(k => tile(`${k}-${build}`)));
            tabs.querySelectorAll('button').forEach(x => x.classList.toggle('is-on', x.dataset.b === build));
        };
        [['solid', 'Solid'], ['clear', 'See-through'], ['hybrid', 'Hybrid']].forEach(([v, label]) => {
            const b = el('button', 'xp-button'); b.type = 'button'; b.dataset.b = v; b.textContent = label;
            b.addEventListener('click', () => { build = v; draw(); }); tabs.appendChild(b);
        });
        body.append(tabs, h1, grid, h2, sp);
        draw();
        createWindow({ id: 'pet_look', title: 'Nibblo: Change look', width: 500, height: 330, iconType: 'nibblo', content: body, resizable: false });
    }
    function howTo() {
        const body = el('div', 'pf-status');
        body.innerHTML = '<b>How to look after your Nibblo</b>';
        [['A', 'moves through the icons printed on the device'], ['B', 'does the selected icon (with nothing selected: a pat)'], ['C', 'cancels, quits the game, or calls it back inside'],
         ['🍴', 'feed it a snack or one of your files'], ['💡', 'lights off at night so it sleeps well'], ['⚽', 'play: the left-or-right game, or go out on the hill'],
         ['✚', 'medicine when it\'s sick (two doses)'], ['🛁', 'clean up after it'], ['📊', 'its status'], ['✖', 'scold it when it calls for no reason'],
         ['!', 'lights up when it needs you'], ['', 'Click the screen for quick care. Drag the shell to move it.']].forEach(([k, v]) => {
            const r = el('div', 'pf-st-row'); const a = el('span'); a.textContent = k; const b = el('span'); b.textContent = v; b.style.textAlign = 'right'; r.append(a, b); body.appendChild(r); });
        createWindow({ id: 'pet_howto', title: 'Nibblo: How to play', width: 420, height: 380, iconType: 'nibblo', content: body, resizable: false });
    }

    // ── status window ─────────────────────────────────────────────────────
    function openStatus() {
        if (!st) return;
        const body = el('div', 'pf-status');
        const refresh = () => {
            simulate();
            body.replaceChildren();
            const sp = PetArt.SPECIES[st.species];
            const head = el('div', 'pf-st-head');
            const pic = st.dead ? PetArt.grave({ scale: 3 }) : PetArt.render({ species: st.species, stage: st.stage === 'egg' ? 'egg' : st.stage, size: LCD_SIZE[st.stage], scale: 3, neglected: st.stage === 'adult' && st.form === 'neglected' });
            const info = el('div');
            const age = st.born ? Math.floor((Date.now() - st.born) / DAY) : 0;
            info.innerHTML = '';
            const nm = el('b'); nm.textContent = st.stage === 'egg' ? 'An egg' : (st.name || sp.name) + (st.dead ? ' (gone)' : '');
            const line = el('div'); line.textContent = st.stage === 'egg' ? 'Something is moving inside.' : `${sp.name}${sp.rarity !== 'common' ? (sp.rarity === 'ultra' ? ' ★★' : ' ★') : ''} · ${st.personality} · ${st.stage}${st.stage === 'adult' ? ` (${st.form})` : ''}`;
            const line2 = el('div'); line2.textContent = st.stage === 'egg' ? '' : `Age: ${age} day${age === 1 ? '' : 's'} · Generation ${st.generation} · Visits: ${st.visits}`;
            info.append(nm, line, line2);
            head.append(pic, info);
            body.appendChild(head);
            if (alive()) {
                [['Hunger', st.hunger], ['Happiness', st.happy], ['Clean', st.clean], ['Discipline', st.discipline || 0]].forEach(([label, v]) => {
                    const row = el('div', 'pf-st-row'); const l = el('span'); l.textContent = label;
                    const hearts = el('span', 'pf-hearts'); hearts.textContent = '♥'.repeat(Math.round(v / 25)) + '♡'.repeat(4 - Math.round(v / 25));
                    row.append(l, hearts); body.appendChild(row);
                });
                if (st.sick) { const s = el('div', 'pf-st-warn'); s.textContent = 'Sick. Click the screen to give medicine (twice).'; body.appendChild(s); }
                if (isNight()) { const s = el('div', 'pf-st-note'); s.textContent = 'Asleep. It sleeps from 22:00 to 08:00, Stockholm time.'; body.appendChild(s); }
            }
            if (st.dead) { const s = el('div', 'pf-st-warn'); s.textContent = `${st.dead.name || 'It'} died ${new Date(st.dead.at).toLocaleDateString()}. A new egg will come.`; body.appendChild(s); }
            if (st.memories?.length) {
                const m = el('div', 'pf-st-mem'); const t = el('b'); t.textContent = 'Memories'; m.appendChild(t);
                st.memories.slice().reverse().forEach(x => { const r = el('div'); r.textContent = `${x.name || '?'} (${PetArt.SPECIES[x.species]?.name || x.species}), ${new Date(x.born || x.died).toLocaleDateString()} – ${new Date(x.died).toLocaleDateString()}${x.uninstalled ? ' (uninstalled)' : ''}`; m.appendChild(r); });
                body.appendChild(m);
            }
            const help = el('div', 'pf-st-note'); help.textContent = 'A picks an icon · B does it · C cancels · Click the screen for quick care · Right-click for How to play.';
            body.appendChild(help);
        };
        refresh();
        const iv = setInterval(() => { if (!document.querySelector('[data-win-id="pet_status"]')) clearInterval(iv); else refresh(); }, 5000);
        createWindow({ id: 'pet_status', title: 'Nibblo', width: 380, height: 300, iconType: 'nibblo', content: body });
    }

    // ── OUT: the pet jumps out of the device and explores Bliss (stage 3) ──
    // The hill is the wallpaper, so positions are in wallpaper image uv and are
    // turned into desktop pixels with KnoxiaLiving.mapImage (works for both
    // Bliss and Bliss at Night, with or without the living wallpaper). The pet
    // walks the grass in front of the crest, reacts to the real Stockholm
    // weather, joins the stranger's campfire, and keeps away from a burning
    // meteor crater (and visits it once it's out). Outings end by themselves
    // after a few minutes, at bedtime, when it gets hungry or sick, or when a
    // storm scares it home. Never saved: after a reload it's back in the device.
    const HILL_CREST = [[0.30, 0.517], [0.42, 0.539], [0.5, 0.55], [0.58, 0.562], [0.67, 0.574], [0.75, 0.589], [0.83, 0.602], [0.92, 0.603], [1, 0.6]];
    const hillCrest = u => {
        for (let i = 1; i < HILL_CREST.length; i++) if (u <= HILL_CREST[i][0]) {
            const [u0, v0] = HILL_CREST[i - 1], [u1, v1] = HILL_CREST[i];
            return v0 + (v1 - v0) * (u - u0) / (u1 - u0);
        }
        return HILL_CREST[HILL_CREST.length - 1][1];
    };
    const U_MIN = 0.36, U_MAX = 0.95;
    let out = null; // { u, d, el, canvas, target, act, until, dir, frameAt, said:{}, since, endAt, flying }
    const hillPx = () => { const d = document.getElementById('desktop'); return Math.max(2, Math.round((d?.clientHeight || 800) / 300)); };
    const meteorNow = () => (typeof KnoxiaMeteor !== 'undefined' && KnoxiaMeteor.event) ? KnoxiaMeteor.stateAt(Date.now()) : { on: 0 };
    const campfireOn = () => typeof KnoxiaCampfire !== 'undefined' && KnoxiaCampfire.playing;
    const FIRE_SPOT_U = typeof KnoxiaCampfire !== 'undefined' && KnoxiaCampfire.FIRE_U ? KnoxiaCampfire.FIRE_U : 0.63;
    function groundPoint(u, d) {
        if (typeof KnoxiaLiving === 'undefined') return null;
        return KnoxiaLiving.mapImage(u, hillCrest(u) + d);
    }
    // the grass is on fire after a meteor until rain puts it out: no going out then
    const hillBurning = () => { const m = meteorNow(); return !!(m.on && (m.fireAmt >= 0.08 || m.streak > 0)); };
    function lcdCenter() {
        const r = lcd.getBoundingClientRect(), d = document.getElementById('desktop').getBoundingClientRect();
        return { x: r.left - d.left + r.width / 2, y: r.top - d.top + r.height * 0.8 };
    }
    function goOut() {
        if (out || !alive() || !root) return;
        if (isNight()) { say('outNight'); return; }
        if (st.sick) { say('sick'); return; }
        if (st.hunger < 15) { say('hungry'); return; }
        if (hillBurning()) { say(st.species === 'shard' ? 'shardBurning' : 'craterBurning'); return; }
        const desk = document.getElementById('desktop');
        const wrap = el('div', 'pf-hillpet'); const cv = document.createElement('canvas'); const shadow = el('div', 'pf-hillshadow');
        wrap.append(shadow, cv); desk.appendChild(wrap);
        const u = 0.62 + Math.random() * 0.25, d = 0.05 + Math.random() * 0.08;
        out = { u, d, el: wrap, canvas: cv, target: null, act: 'land', until: Date.now() + 900, dir: -1, frameAt: 0, said: {}, since: Date.now(), endAt: Date.now() + (4 + Math.random() * 3) * MIN, flying: null, mood: 'happy' };
        // pointer: pat, double-click calls it home, right-click menu
        wrap.addEventListener('click', e => { e.stopPropagation(); hillPat(); });
        wrap.addEventListener('dblclick', e => { e.stopPropagation(); comeBack('called'); });
        wrap.addEventListener('contextmenu', e => {
            e.preventDefault(); e.stopPropagation();
            const dr = desk.getBoundingClientRect();
            buildContextMenu([{ label: `Call ${st.name || 'it'} back`, action: () => comeBack('called') }, { label: 'Status...', action: openStatus }], e.clientX - dr.left, e.clientY - dr.top);
        });
        say('outGo'); beep('grow');
        fly(lcdCenter(), groundPoint(u, d), 900, () => { out.act = 'idle'; out.until = Date.now() + 1500; weatherComment(true); });
        render();
        hillLoop();
    }
    function comeBack(reason) {
        if (!out || out.flying?.back) return;
        if (reason && SAY['back_' + reason]) say('back_' + reason);
        beep('tap');
        const from = groundPoint(out.u, out.d);
        fly(from, lcdCenter(), 750, () => {
            out.el.remove(); out = null; cancelAnimationFrame(hillRaf);
            st.lastSeen = Date.now(); save(); play('happy', 1400); render(); positionBubble();
        }, true);
    }
    // a jump along an arc between two desktop points (instant fade with Reduce motion)
    function fly(a, b, ms, done, back = false) {
        if (!a || !b) { done(); return; }
        const calm = World.prefs.reduceMotion();
        out.flying = { a, b, t0: performance.now(), ms: calm ? 1 : ms, done, back };
        out.el.classList.add('is-flying');
        out.el.style.zIndex = '901'; // above the device (900), under windows
    }
    function hillPat() {
        if (!out || out.flying) return;
        st.happy = clamp(st.happy + 3); save();
        out.act = 'pat'; out.until = Date.now() + 1300; beep('happy');
        say(out.act === 'pat' && campfireOn() && nearFire() ? 'fireNear' : 'hillPet');
    }
    const nearFire = () => out && Math.abs(out.u - FIRE_SPOT_U) < 0.15;
    // weather & place reactions, each said once per outing
    function sayOnce(key) { if (out && !out.said[key]) { out.said[key] = 1; say(key); return true; } return false; }
    function weatherComment(first) {
        const k = World.weather()?.kind || 'clear';
        if (k === 'storm') return sayOnce('wStorm');
        if (k === 'rain') return sayOnce('wRain');
        if (k === 'snow') return sayOnce('wSnow');
        if (k === 'fog') return sayOnce('wFog');
        if (first && k === 'clear' && (typeof KnoxiaLiving === 'undefined' || KnoxiaLiving.night < 0.4)) return sayOnce('wSun');
        return false;
    }
    // what to do next
    function decide() {
        const now = Date.now(), k = World.weather()?.kind || 'clear';
        const m = meteorNow();
        if (campfireOn()) { // go and sit by the stranger's fire (the shy ones keep their distance)
            const want = FIRE_SPOT_U + (st.personality === 'shy' ? 0.13 : 0.075);
            if (Math.abs(out.u - want) > 0.01) { out.act = 'walk'; out.target = { u: want, d: 0.045 }; return; }
            out.act = 'sit'; out.until = now + 6000; out.dir = -1; sayOnce('fireNear'); return;
        }
        if (m.on && m.char > 0.5 && !out.said.crater && Math.random() < 0.5) { // the fire is out: go and look at the crater
            out.act = 'walk'; out.target = { u: m.u + 0.04, d: Math.max(0.03, (m.v - hillCrest(m.u)) - 0.01), crater: true }; return;
        }
        const r = Math.random();
        if (k === 'clear' && r < 0.18 && (typeof KnoxiaLiving === 'undefined' || KnoxiaLiving.night < 0.4)) { out.act = 'nap'; out.until = now + 7000 + Math.random() * 5000; return; }
        if (r < 0.45) { out.act = 'idle'; out.until = now + 1500 + Math.random() * 3000; return; }
        out.act = 'walk'; out.target = { u: U_MIN + Math.random() * (U_MAX - U_MIN), d: 0.035 + Math.random() * 0.13 };
    }
    let hillRaf = 0, hillLast = 0;
    function hillLoop() {
        cancelAnimationFrame(hillRaf);
        const tick = t => {
            if (!out) return;
            hillRaf = requestAnimationFrame(tick);
            const dt = Math.min(0.1, (t - (hillLast || t)) / 1000); hillLast = t;
            if (document.hidden) return;
            const now = Date.now();
            if (out.flying) return drawFlight(t);
            const k = World.weather()?.kind || 'clear';
            // a meteor while it's outside: it runs home
            if (hillBurning()) { comeBack('fire'); return; }
            if (out.act === 'walk' && out.target) {
                const speed = (st.stage === 'baby' ? 0.05 : 0.04) * (k === 'rain' || k === 'snow' ? 0.75 : 1);
                const du = out.target.u - out.u, dd = out.target.d - out.d, dist = Math.hypot(du, dd * 1.5);
                if (Math.abs(du) > 0.002) out.dir = du > 0 ? 1 : -1;
                if (dist < 0.004) {
                    const crater = out.target.crater; out.target = null;
                    if (crater) { out.said.crater = 1; say(st.species === 'shard' ? 'shardCrater' : 'crater'); out.act = 'sniff'; out.until = now + 4000; }
                    else { out.act = 'idle'; out.until = now + 800 + Math.random() * 2500; }
                } else { const s = Math.min(1, speed * dt / dist); out.u += du * s; out.d += dd * s; }
            } else if (now > out.until) decide();
            // the outing costs a bit of food and does it good
            out.acc = (out.acc || 0) + dt;
            if (out.acc > 5) { out.acc = 0; st.happy = clamp(st.happy + (k === 'rain' ? 0.005 : 0.02) * 5 / 5); st.hunger = clamp(st.hunger - 0.006); if (Math.random() < 0.04) weatherComment(false); }
            drawHillPet(t);
        };
        hillRaf = requestAnimationFrame(tick);
    }
    function hillMood() {
        const k = World.weather()?.kind || 'clear';
        if (out.act === 'nap') return 'sleep';
        if (out.act === 'pat' || out.act === 'sniff') return 'happy';
        if (out.act === 'sit') return Math.floor(Date.now() / 2600) % 4 === 0 ? 'blink' : 'idle';
        if (k === 'rain' || k === 'storm') return 'sad';
        if (k === 'snow' && out.act === 'walk') return 'happy';
        return Math.floor(Date.now() / 3100) % 5 === 0 ? 'blink' : 'idle';
    }
    function paintSprite(P, mood, frameN) {
        const cv = out.canvas;
        PetArt.render({ species: st.species, stage: st.stage, mood, frame: frameN, scale: P, canvas: cv, wrong: corruptLevel() >= 0.5 || (corruptLevel() > 0 && frameN % 23 === 0), neglected: st.stage === 'adult' && st.form === 'neglected' });
        cv.style.width = cv.width + 'px'; cv.style.height = cv.height + 'px';
    }
    function lightFilter() {
        const night = typeof KnoxiaLiving !== 'undefined' ? KnoxiaLiving.night || 0 : 0;
        let f = `brightness(${(1 - 0.5 * night).toFixed(2)}) saturate(${(1 - 0.35 * night).toFixed(2)})`;
        if (campfireOn() && nearFire()) f += ` drop-shadow(${out.dir < 0 ? -2 : 2}px 0 6px rgba(255,140,40,${(0.35 + 0.25 * Math.sin(Date.now() / 140)).toFixed(2)}))`;
        const m = meteorNow(); if (m.on && m.fireAmt > 0.2) f += ' sepia(.25)';
        if (lightningUntil > Date.now()) f = 'brightness(1.8)';
        return f;
    }
    function drawHillPet(t) {
        const P = hillPx(), p = groundPoint(out.u, out.d); if (!p) return;
        const walking = out.act === 'walk';
        const frameN = Math.floor(t / (walking ? 220 : 480));
        const mood = hillMood(), key = `${P}|${mood}|${frameN % 6}|${st.stage}|${st.form}`;
        if (key !== out.drawn) { out.drawn = key; paintSprite(P, mood, frameN); }
        const hop = walking ? Math.abs(Math.sin(t / 110)) * P * (st.stage === 'baby' ? 2.2 : 1.4) : out.act === 'pat' ? Math.abs(Math.sin(t / 90)) * P * 2 : 0;
        const shiver = (World.weather()?.kind === 'rain' || World.weather()?.kind === 'storm') && !walking ? Math.sin(t / 30) * 0.6 : 0;
        out.el.style.zIndex = '0';
        out.el.style.transform = `translate(${Math.round(p.x - 12 * P + shiver)}px, ${Math.round(p.y - 22 * P - hop)}px)`;
        out.canvas.style.transform = out.dir > 0 ? 'scaleX(-1)' : '';
        out.el.style.setProperty('--pf-shadow', String(Math.max(0.4, 1 - hop / (P * 4))));
        out.el.style.setProperty('--pf-px', P + 'px');
        out.canvas.style.filter = lightFilter();
        positionBubble();
    }
    function drawFlight(t) {
        const f = out.flying, k = Math.min(1, (t - f.t0) / f.ms), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        const P = hillPx(), lcdK = 0.45; // starts LCD-small, lands full size (and back)
        const sc = f.back ? 1 - (1 - lcdK) * e : lcdK + (1 - lcdK) * e;
        const x = f.a.x + (f.b.x - f.a.x) * e, y = f.a.y + (f.b.y - f.a.y) * e - Math.sin(Math.PI * k) * 140;
        const key = `fly|${P}|${st.stage}`; if (out.drawn !== key) { out.drawn = key; paintSprite(P, 'happy', 1); }
        out.el.style.transform = `translate(${Math.round(x - 12 * P * sc)}px, ${Math.round(y - 22 * P * sc)}px) scale(${sc.toFixed(3)})`;
        out.el.style.transformOrigin = '0 0';
        out.canvas.style.filter = '';
        out.el.style.opacity = f.back && k > 0.85 ? String(1 - (k - 0.85) / 0.15) : '1';
        if (k >= 1) { out.el.classList.remove('is-flying'); out.el.style.opacity = '1'; out.el.style.transformOrigin = ''; const d = f.done; out.flying = null; out.drawn = ''; d(); }
    }
    let lightningUntil = 0;
    window.addEventListener('knoxia:lightning', () => {
        if (!out || out.flying) return;
        lightningUntil = Date.now() + 160;
        setTimeout(() => { if (out && !out.flying) { say('wStorm'); comeBack(); } }, 500);
    });
    // checked with the needs every 30 s
    function outingCheck() {
        if (!out || out.flying) return;
        if (isNight()) return comeBack('night');
        if (st.sick || st.hunger < 12) return comeBack('hungry');
        if (Date.now() > out.endAt && !campfireOn()) return comeBack('tired');
    }

    // ── loop ──────────────────────────────────────────────────────────────
    let lastNeedsCheck = 0, lastCall = 0, nightSaid = false;
    function loop() {
        frame++;
        if (anim && Date.now() > anim.until) anim = null;
        gameTick();
        // wander on the LCD (not while sleeping, eating or in the game)
        if (alive() && !anim && !game && !out && !isNight() && frame % 2 === 0) {
            if (Math.random() < 0.25) petDir *= -1;
            petX += petDir; // render() clamps it to the screen
        }
        render();
    }
    function needsCheck() {
        // a new egg some hours after a death (not after the Act 4 uninstall)
        if (st?.dead && !st.dead.uninstalled && Date.now() - st.dead.at > 6 * H) { newEgg(st.theme); layout(); scheduleHatch(); return; }
        if (!alive()) return;
        outingCheck();
        simulate(); st.lastSeen = Date.now(); save();
        const need = st.hunger < 25 || st.happy < 25 || st.poops >= 2 || st.sick;
        // a fake call now and then (less often the better disciplined it is)
        if (!need && !isNight() && !out && !st.fakeCall && Math.random() < .02 * (1 - (st.discipline || 0) / 130)) { st.fakeCall = Date.now(); save(); beep('call'); }
        if (st.fakeCall && Date.now() - st.fakeCall > 10 * MIN) { st.fakeCall = 0; save(); }
        attention = need || !!st.fakeCall; positionSel();
        if (need && Date.now() - lastCall > 6 * MIN && !isNight()) {
            lastCall = Date.now(); beep('call');
            say(st.sick ? 'sick' : st.poops >= 2 ? 'poop' : 'hungry');
        }
        if (isNight() && !nightSaid) { nightSaid = true; say('night'); }
        if (!isNight()) nightSaid = false;
    }
    function start() {
        registerIcons();
        if (!build()) return;
        clearInterval(timer); timer = setInterval(() => { if (!document.hidden) loop(); }, 450);
        clearInterval(tickTimer); tickTimer = setInterval(() => { if (!document.hidden) needsCheck(); }, 30000);
        render();
        scheduleHatch();
    }

    // ── boot ──────────────────────────────────────────────────────────────
    function boot() {
        load();
        const desk = document.getElementById('desktop');
        if (!desk || document.getElementById('os-layer')?.style.display === 'none') return;
        // Act 4 uninstalled it. After the ending (adminUnlocked) it reinstalls itself.
        if (World.flag('kbitRemoved')) {
            if (!World.flag('adminUnlocked')) return;
            if (!st || st.dead?.uninstalled) {
                const arriveAgain = () => { if (document.querySelector('.story-admin, .story-logon')) { setTimeout(arriveAgain, 5000); return; } arrive(true); };
                setTimeout(arriveAgain, 20000);
                return;
            }
        }
        if (!st) {
            // first time: wait for setup and the welcome note, then the device arrives
            const waitThenArrive = () => {
                if (document.getElementById('knoxia-first-run') || document.getElementById('welcome-popup')) { setTimeout(waitThenArrive, 3000); return; }
                arrive();
            };
            setTimeout(waitThenArrive, 9000);
            return;
        }
        // devices from before the 3D looks get a random one
        if (!st.theme) { st.theme = randomTheme(); save(); }
        if (OLD_KEYS[st.theme]) { st.theme = OLD_KEYS[st.theme]; save(); }
        // returning: catch up on the time away, count the visit, greet
        const away = Date.now() - (st.lastSeen || Date.now());
        simulate();
        if (away > 30 * MIN) st.visits = (st.visits || 1) + 1;
        st.lastSeen = Date.now(); save();
        start();
        if (st.dead && st.dead.uninstalled) return;
        if (st.dead) { setTimeout(() => { beep('die'); showBubble(`${st.dead.name || 'your pet'} is gone.`, 6000); }, 3000); return; }
        if (alive()) setTimeout(() => {
            if (isNight()) return;
            const days = Math.floor(away / DAY);
            if (away > 2 * DAY) say('backDays', { days }, true); else if (away > 20 * H) say('backDay', {}, true); else if (away > 30 * MIN) say('backSoon', {}, true);
        }, 4000);
    }
    load(); // read the saved pet right away: intros (the hijack logon) ask for its name before the desktop boots
    window.addEventListener('knoxiaos:shutdown', () => { clearInterval(timer); clearInterval(tickTimer); bubble?.remove(); root?.remove(); root = null; if (out) { cancelAnimationFrame(hillRaf); out.el.remove(); out = null; } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && st && root) { simulate(); st.lastSeen = Date.now(); save(); render(); } });

    // ── the pet in the story (stage 4) ────────────────────────────────────
    // The story still calls the global `KBit` (story/kbit.js exports this
    // object under that name when Nibblo is loaded), so every scene that
    // used to talk through K-Bit now talks through your pet. In the story,
    // "K-Bit" is the software (K-Bit Nibblo 2.0, kbit.exe, from a 2003
    // magazine CD); Ramsey installed it at 23:44 on 17/03/2004 and named his
    // pet "bit". Yours is the same program. It remembers more than it should.
    // (the device sits under windows, z-index 900; story scenes lift it with .pf-center)
    let forcedCorrupt = null, closeupUntil = 0, centered = false;
    function corruptLevel() {
        if (forcedCorrupt != null) return forcedCorrupt;
        if (typeof World === 'undefined' || World.flag('kbitRemoved')) return 0;
        const a = World.act();
        return a >= 4 ? 0.45 : a >= 3 ? 0.3 : 0;
    }
    // a "wrong" frame now and then from Act 3 on (always when forced high)
    function wrongNow() {
        const c = corruptLevel();
        if (c >= 0.5) return true;
        if (!c) return false;
        return (frame * 7919 + 13) % Math.round(70 - c * 90) === 0;
    }
    const petName = () => (st && st.name) || 'your Nibblo';
    const fillText = raw => String(raw).replace(/\{name\}/g, World.name() || 'friend').replace(/\{pet\}/g, petName()).replace(/\{visits\}/g, String(World.visits().count));
    function talkBlip() {
        if (!settingEnabled('ui_sounds', true) || !settingEnabled('pet_beeps', true) || typeof _uiAudioCtx === 'undefined') return;
        try {
            const c = _uiAudioCtx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
            o.type = 'square'; o.frequency.value = (corruptLevel() >= 0.5 ? 330 : 1100) + Math.random() * 180;
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.012, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
            o.connect(g); g.connect(mixOut(c, 'voices')); o.start(t); o.stop(t + 0.05);
        } catch (e) {}
    }
    // story speech: typed out with little blips, not silenced by Quiet
    function storySay(raw, { hold } = {}) {
        if (!st || !root) return;
        const text = fillText(raw);
        const ms = hold || 2600 + text.length * 55;
        showBubble('', ms);
        if (!bubble) return;
        if (corruptLevel() >= 0.6) bubble.classList.add('is-corrupt');
        const b = bubble; let i = 0;
        const typer = setInterval(() => {
            if (bubble !== b) { clearInterval(typer); return; }
            b.textContent = text.slice(0, ++i); positionBubble();
            if (i % 3 === 1) talkBlip();
            if (i >= text.length) clearInterval(typer);
        }, 28);
        attention = false;
    }
    // the hill pet is called home at once (story scenes need it in the device)
    function recallNow() {
        if (!out) return;
        cancelAnimationFrame(hillRaf); out.el.remove(); out = null; render();
    }
    // draw the pet into any canvas, W*res × H*res (Act 4 scene, the solitaire
    // queen, the 3D fragment in space). c: corruption 0..1. closeup: its face, huge.
    const SW = 160, SH = 160;
    function drawInto(target, { c = 1, t = 0, closeup = false, res = 3 } = {}) {
        const species = st?.species || 'fluff', stage = st && st.stage !== 'egg' ? st.stage : 'adult';
        const wrong = closeup || c >= 0.5;
        const g = PetArt.compose({ species, stage, mood: closeup ? 'sad' : c >= 0.5 ? 'sad' : 'idle', frame: t, wrong, neglected: st?.form === 'neglected' && stage === 'adult' });
        const W = SW * res, Hh = SH * res;
        target.clearRect(0, 0, W, Hh);
        const region = closeup ? [5, 3, 14] : [0, 0, 24]; // x0, y0, size in cells
        const P = Math.floor(W / region[2]), off = Math.round((W - P * region[2]) / 2);
        for (let y = 0; y < region[2]; y++) {
            const glitch = c > 0.3 && Math.random() < c * 0.12 ? Math.round((Math.random() - 0.5) * P * 3) : 0;
            for (let x = 0; x < region[2]; x++) {
                const col = g[region[1] + y]?.[region[0] + x]; if (!col) continue;
                target.fillStyle = col; target.fillRect(off + x * P + glitch, off + y * P, P, P);
            }
        }
    }
    function uninstall() {
        recallNow();
        if (st && !(st.dead && st.dead.uninstalled)) {
            const now = Date.now();
            if (st.stage !== 'egg' && !st.dead) st.memories = [...(st.memories || []), { name: st.name, species: st.species, born: st.born, died: now, gen: st.generation, food: st.lastFood || '', uninstalled: true }].slice(-20);
            st.dead = { at: now, name: st.name, species: st.species, uninstalled: true };
            save();
        }
        clearInterval(timer); clearInterval(tickTimer);
        bubble?.remove(); root?.remove(); root = null;
    }
    function portrait({ cute = false } = {}) {
        if (!st) return '';
        const cv = st.stage === 'egg' ? PetArt.render({ species: st.species, stage: 'egg', scale: 4 }) : PetArt.render({ species: st.species, stage: st.stage, scale: 4, wrong: !cute && corruptLevel() >= 0.3 });
        return cv.toDataURL();
    }
    const storyFace = {
        W: SW, H: SH,
        get visible() { return !!(st && root && root.isConnected && !root.classList.contains('is-story-hidden')); },
        get name() { return petName(); },
        show() {
            if (!st || (World.flag('kbitRemoved') && !World.flag('adminUnlocked'))) return;
            if (!root || !root.isConnected) start();
            root?.classList.remove('is-story-hidden');
        },
        hide() { recallNow(); bubble?.remove(); root?.classList.add('is-story-hidden'); },
        say: (line, opts) => storySay(line, opts),
        chatter(line, opts) { if (!settingEnabled('pet_quiet', false)) storySay(line, opts); },
        duck() { bubble?.remove(); },
        pickLine: () => '',
        drawInto, remove: uninstall, portrait,
        center(on) { centered = !!on; if (on) recallNow(); root?.classList.toggle('pf-center', centered); setTimeout(positionBubble, 950); },
        _corruption(v) { forcedCorrupt = v; render(); },
        _closeup() { closeupUntil = Date.now() + 700; render(); },
        _tilt() {}, _place() {},
    };

    // idle small talk, creepier as the story goes on (Quiet keeps it silent)
    const IDLE = [
        ["i like it when you're here.", 'the hill looks soft today.', 'you can feed me songs. they taste like humming.', "i've been on this computer a long time. it's nice.", 'want to play? press PLAY.', "i'm not supposed to say who was here before you."],
        ["did you hear that? it's just the computer. probably.", 'you open a lot of things. why do you open things?', 'someone else used to feed me. he stopped.', "you won't leave, right?", "i don't like the radio. it talks about him."],
        ["everyone logs off eventually. not you though.", 'i hatch, and i hatch, and i hatch. i keep the names.', 'he named me bit. you named me {pet}. i like both.', "if you close the window i'll still be here. i'm always here.", "it's 23:47 somewhere.", "don't look in the trash. there's nothing in the trash."],
    ];
    const AFTER = ["i feel like i've been here before.", "who's ramsey?", 'i had a dream about a disk.', 'did i do something bad?', "the trash is empty. good. i don't know why that's good."];
    function idleLine() {
        if (!alive() || out || game || isNight() || settingEnabled('pet_quiet', false)) return;
        const mem = (st.memories || []).filter(m => m.name && m.name !== st.name);
        if (mem.length && Math.random() < 0.22) {
            const m = mem[Math.floor(Math.random() * mem.length)];
            const pool = [`i dreamed i was called ${m.name}.`, `${m.name} says hi. ...who's ${m.name}?`, ...(m.food ? [`${m.name} liked ${m.food}. how do i know that?`] : [])];
            return storySay(pool[Math.floor(Math.random() * pool.length)]);
        }
        if (st.reinstalled && Math.random() < 0.4) return storySay(AFTER[Math.floor(Math.random() * AFTER.length)]);
        const a = World.act(), tier = World.flag('kbitRemoved') ? 0 : a >= 3 ? 2 : a >= 2 ? 1 : 0;
        const lines = IDLE[tier];
        storySay(lines[Math.floor(Math.random() * lines.length)]);
    }
    if (typeof World !== 'undefined' && World.onIdle) World.onIdle(idleLine, { after: 75000, oncePerVisit: false, chance: 0.7, id: 'pet-idle' });

    // debug helpers (console): KnoxiaPet.debug.reset() / .species('bliss') / .age(4) / .hungry() / .poop() / .sick() / .kill() / .hatchNow()
    const debug = {
        reset() { localStorage.removeItem(KEY); localStorage.removeItem(POS_KEY); root?.remove(); root = null; st = null; boot(); },
        species(s) { if (st) { st.species = s; save(); render(); } },
        age(days, visits = 5) { if (st && st.born) { st.born -= days * DAY; st.visits = Math.max(st.visits, visits); grow(); save(); render(); } },
        hungry() { if (st) { st.hunger = 5; st.happy = 10; save(); needsCheck(); } },
        poop() { if (st) { st.poops = Math.min(4, st.poops + 1); save(); render(); } },
        sick() { if (st) { st.sick = true; st.sickSince = Date.now(); save(); render(); } },
        kill() { if (st) { die(Date.now()); beep('die'); render(); } },
        hatchNow() { if (st?.stage === 'egg') { st.eggAt = 0; hatch(); } },
        form(f) { if (st) { st.form = f; save(); render(); } },
        out() { goOut(); }, back() { comeBack('called'); }, outing: () => out,
        theme(k) { setTheme(k); },
        state: () => st,
    };
    return { boot, start, say, showBubble, openStatus, goOut, comeBack, storyFace, get state() { return st; }, get alive() { return alive(); }, get isOut() { return !!out; }, debug };
})();
