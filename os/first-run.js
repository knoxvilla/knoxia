/**
 * KnoxiaOS — os/first-run.js
 * First-visit setup: asks the visitor's name in the style of the Windows XP
 * out-of-box screen. The name is stored by World (this browser only) and used
 * by the welcome note now, and by K-Bit, emails and files in later phases.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

function showFirstRunSetup(onDone) {
    if (document.getElementById('knoxia-first-run')) return;
    // Wait while an intro is still on screen over the desktop (the K-Bit hijack,
    // or the crash intro's Safe Mode menu), so the name box can't steal their keys.
    if (window._knoxiaHijackActive || window._knoxiaIntroBusy) { setTimeout(() => showFirstRunSetup(onDone), 1000); return; }
    if (!document.getElementById('knoxia-first-run-css')) {
        const style = document.createElement('style');
        style.id = 'knoxia-first-run-css';
        style.textContent = `
#knoxia-first-run{position:absolute;inset:0;z-index:14000;display:flex;flex-direction:column;font-family:Tahoma,Verdana,sans-serif;color:#fff;animation:kfr-in .45s ease both}
#knoxia-first-run .kfr-top{height:72px;background:#00309c;border-bottom:3px solid #f39c2a;display:flex;align-items:center;padding:0 40px;flex:none}
#knoxia-first-run .kfr-top span{font-size:13px;opacity:.85;letter-spacing:.02em}
#knoxia-first-run .kfr-mid{flex:1;background:radial-gradient(ellipse at 18% 30%,#8fb0ef 0,#6a8fe0 32%,#4c74d4 70%,#3d63c4 100%);display:flex;align-items:center;padding:0 12%}
#knoxia-first-run .kfr-card{max-width:520px}
#knoxia-first-run h1{font:normal 32px 'Franklin Gothic Medium','Trebuchet MS',Tahoma,sans-serif;margin:0 0 18px;text-shadow:0 1px 2px rgba(0,0,40,.35)}
#knoxia-first-run p{font-size:13px;line-height:1.6;margin:0 0 18px;max-width:440px}
#knoxia-first-run label{display:block;font-size:12px;font-weight:bold;margin-bottom:6px}
#knoxia-first-run input{width:280px;height:26px;border:1px solid #1c3f94;border-radius:2px;padding:0 7px;font:14px Tahoma,sans-serif;color:#000;outline:none;box-shadow:inset 1px 1px 2px rgba(0,0,0,.25)}
#knoxia-first-run input:focus{border-color:#f39c2a}
#knoxia-first-run small{display:block;margin-top:8px;font-size:11px;opacity:.8}
#knoxia-first-run .kfr-bottom{height:64px;background:#00309c;border-top:1px solid #5a7edc;display:flex;align-items:center;justify-content:flex-end;gap:22px;padding:0 40px;flex:none}
#knoxia-first-run .kfr-skip{background:none;border:0;color:#fff;font:12px Tahoma,sans-serif;text-decoration:underline;cursor:pointer;opacity:.85}
#knoxia-first-run .kfr-next{display:flex;align-items:center;gap:8px;background:none;border:0;color:#fff;font:bold 14px Tahoma,sans-serif;cursor:pointer}
#knoxia-first-run .kfr-next[disabled]{opacity:.45;cursor:default}
#knoxia-first-run .kfr-next i{width:28px;height:28px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#8be37a,#2f9a1f 70%);border:1px solid #1d6a12;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:15px;box-shadow:0 1px 2px rgba(0,0,0,.4)}
#knoxia-first-run .kfr-top{justify-content:space-between}
#knoxia-first-run .kfr-logo{display:flex;align-items:center;gap:10px;font:bold 15px Tahoma,sans-serif;letter-spacing:.02em}
#knoxia-first-run .kfr-logo i{width:26px;height:26px;border-radius:5px;background:linear-gradient(135deg,#ff7a2f 0 48%,#4cc23a 48% 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.5),0 1px 2px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;font:bold 15px Tahoma;font-style:normal;color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.5)}
#knoxia-first-run .kfr-mid{position:relative;overflow:hidden}
#knoxia-first-run .kfr-mid::after{content:'';position:absolute;right:-12%;top:-30%;width:62%;height:160%;border-radius:50%;background:radial-gradient(ellipse at 30% 50%,rgba(255,255,255,.22),rgba(255,255,255,0) 62%);pointer-events:none}
#knoxia-first-run .kfr-card{position:relative;z-index:1}
#knoxia-first-run .kfr-steps{margin-right:auto;font-size:11px;opacity:.75}
#knoxia-first-run .kfr-card.kfr-swap{animation:kfr-in .35s ease both}
#knoxia-first-run .kfr-next{padding:2px 4px;border-radius:3px}
#knoxia-first-run .kfr-next:focus{outline:none}
#knoxia-first-run .kfr-next:focus-visible{outline:1px dotted #fff;outline-offset:2px}
#knoxia-first-run.kfr-out{animation:kfr-out .35s ease both}
body.knoxia-reduce-motion #knoxia-first-run,body.knoxia-reduce-motion #knoxia-first-run.kfr-out{animation-duration:.01s}
@keyframes kfr-in{from{opacity:0}to{opacity:1}}
@keyframes kfr-out{to{opacity:0}}
@media (max-width:700px){#knoxia-first-run .kfr-mid{padding:0 7%}#knoxia-first-run h1{font-size:25px}#knoxia-first-run input{width:100%;max-width:280px}#knoxia-first-run .kfr-top,#knoxia-first-run .kfr-bottom{padding:0 18px}}
`;
        document.head.appendChild(style);
    }

    const root = el('div'); root.id = 'knoxia-first-run';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'kfr-title');

    const top = el('div', 'kfr-top');
    // Polish round 3 (V7): XP-style logo and step counter, and a light sweep in the
    // middle panel like the XP out-of-box screens.
    const brand = el('span', 'kfr-logo');
    const logo = el('i'); logo.textContent = 'K'; logo.setAttribute('aria-hidden', 'true');
    brand.append(logo, document.createTextNode('KnoxiaOS Setup'));
    top.appendChild(brand);

    const mid = el('div', 'kfr-mid');
    const card = el('div', 'kfr-card');
    const title = el('h1'); title.id = 'kfr-title'; title.textContent = 'Who will use this computer?';
    const copy = el('p'); copy.textContent = 'Type your name. KnoxiaOS uses it to greet you and remembers it the next time you visit.';
    const label = el('label'); label.textContent = 'Your name:'; label.htmlFor = 'kfr-name';
    const input = document.createElement('input');
    input.id = 'kfr-name'; input.maxLength = 20; input.autocomplete = 'off'; input.spellcheck = false;
    const note = el('small'); note.textContent = 'Saved only in this browser.';
    card.append(title, copy, label, input, note);
    mid.appendChild(card);

    const bottom = el('div', 'kfr-bottom');
    const steps = el('span', 'kfr-steps'); steps.textContent = 'Step 1 of 2';
    const skip = el('button', 'kfr-skip'); skip.type = 'button'; skip.textContent = 'Skip';
    const next = el('button', 'kfr-next'); next.type = 'button'; next.disabled = true;
    const nextLabel = el('span'); nextLabel.textContent = 'Next';
    const nextIcon = el('i'); nextIcon.textContent = '→'; nextIcon.setAttribute('aria-hidden', 'true');
    next.append(nextLabel, nextIcon);
    bottom.append(steps, skip, next);

    root.append(top, mid, bottom);
    // Polish round 3 (V7): mount on the OS layer, above the taskbar. Inside
    // #desktop the taskbar (z-index 9000) showed through the setup screen.
    (document.getElementById('os-layer') || document.getElementById('desktop') || document.body).appendChild(root);
    document.getElementById('taskbar')?.classList.add('kfr-hidden');
    // Focus twice: the first try can land while an intro is still fading out.
    setTimeout(() => input.focus(), 120);
    setTimeout(() => { if (document.activeElement !== input && input.isConnected) input.focus(); }, 700);

    input.addEventListener('input', () => { next.disabled = !World.cleanName(input.value); });
    input.addEventListener('keydown', event => {
        event.stopPropagation(); // keep typing away from desktop shortcuts and the debug sequence
        // preventDefault: otherwise the same Enter press also clicks the Finish
        // button that gets focus on the Thank-you page, skipping it.
        if (event.key === 'Enter') { event.preventDefault(); if (!next.disabled) finish(true); }
        if (event.key === 'Escape') finish(false);
    });
    next.onclick = () => finish(true);
    skip.addEventListener('click', () => finish(false));

    let done = false;
    function finish(useName) {
        if (done) return;
        done = true;
        if (useName) World.setName(input.value);
        World.setFlag('nameAsked');
        if (useName) thankYou(); else close();
    }
    // Polish round 3 (V7): XP ended setup on a "Thank you!" page. Shown only when
    // a name was given; Enter, the button or 2.8 s moves on.
    function thankYou() {
        const name = World.name();
        card.replaceChildren();
        card.classList.add('kfr-swap');
        const t = el('h1'); t.textContent = 'Thank you!';
        const c = el('p'); c.textContent = `Welcome, ${name}. KnoxiaOS is ready. Someone left a few things on this computer for you.`;
        card.append(t, c);
        steps.textContent = 'Step 2 of 2';
        skip.remove();
        nextLabel.textContent = 'Finish';
        next.disabled = false;
        next.onclick = close;
        setTimeout(() => next.focus(), 60);
        const timer = setTimeout(close, 2800);
        root.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter' || ev.key === 'Escape') { clearTimeout(timer); close(); } });
    }
    let closed = false;
    function close() {
        if (closed) return;
        closed = true;
        playUISound('open');
        root.classList.add('kfr-out');
        setTimeout(() => {
            root.remove();
            document.getElementById('taskbar')?.classList.remove('kfr-hidden');
            if (typeof onDone === 'function') onDone();
        }, 360);
    }
}
