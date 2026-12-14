/**
 * KnoxiaOS — os/lock-screen.js
 * Lock screen and Turn Off Computer dialog.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

function showLockScreen(onUnlock) {
    if (!document.getElementById('lock-kf')) {
        const s = document.createElement('style'); s.id = 'lock-kf';
        s.textContent = `
            @keyframes lock-fadein  { from{opacity:0} to{opacity:1} }
            @keyframes lock-shake   {
                0%,100%{transform:translateX(0)}
                15%{transform:translateX(-8px)} 30%{transform:translateX(8px)}
                45%{transform:translateX(-5px)} 60%{transform:translateX(5px)}
                75%{transform:translateX(-3px)} 90%{transform:translateX(3px)}
            }
            @keyframes lock-light {
                0%   { transform: translateX(-120%) rotate(25deg); opacity:0; }
                10%  { opacity: 0.07; }
                50%  { opacity: 0.12; }
                90%  { opacity: 0.07; }
                100% { transform: translateX(220%) rotate(25deg); opacity:0; }
            }
            @keyframes lock-avatar-pulse {
                0%,100% { box-shadow: 0 0 0 3px rgba(255,255,255,0.5), 0 0 16px rgba(100,180,255,0.3); }
                50%     { box-shadow: 0 0 0 5px rgba(255,255,255,0.8), 0 0 28px rgba(100,180,255,0.6); }
            }
            @keyframes lock-card-in {
                from { opacity:0; transform:translateY(12px); }
                to   { opacity:1; transform:translateY(0); }
            }
            @keyframes lock-pwrow-in {
                from { opacity:0; transform:translateY(-4px); }
                to   { opacity:1; transform:translateY(0); }
            }
            @keyframes lock-capslock-in {
                from { opacity:0; transform:translateY(-4px); }
                to   { opacity:1; transform:translateY(0); }
            }
        `;
        document.head.appendChild(s);
    }

    // ── Root ─────────────────────────────────────────────────────────────
    const lock = el('div'); lock.id = 'lock-screen';
    lock.style.cssText = `
        position:fixed;inset:0;z-index:9999;
        font-family:Tahoma,Verdana,sans-serif;
        display:flex;flex-direction:column;
        animation:lock-fadein 0.7s ease;
        overflow:hidden;
    `;

    // ── Animated background ───────────────────────────────────────────────
    const bg = el('div');
    bg.style.cssText = `
        position:absolute;inset:0;
        background:linear-gradient(180deg,
            #1c5ab8 0%, #2268cc 12%, #1c58b8 28%,
            #1850b0 50%, #1244a0 72%, #0c3080 88%, #081e5a 100%
        );
    `;

    // Animated light sweep — subtle diagonal beam moving L→R
    const lightSweep = el('div');
    lightSweep.style.cssText = `
        position:absolute;top:-20%;left:0;
        width:35%;height:140%;
        background:linear-gradient(90deg,
            transparent 0%,
            rgba(255,255,255,0.06) 40%,
            rgba(255,255,255,0.12) 50%,
            rgba(255,255,255,0.06) 60%,
            transparent 100%
        );
        transform:rotate(25deg);
        animation:lock-light 6s ease-in-out infinite;
        pointer-events:none;
    `;
    bg.appendChild(lightSweep);

    // Second slower sweep
    const lightSweep2 = el('div');
    lightSweep2.style.cssText = `
        position:absolute;top:-20%;left:0;
        width:20%;height:140%;
        background:linear-gradient(90deg,
            transparent 0%,
            rgba(255,255,255,0.04) 50%,
            transparent 100%
        );
        transform:rotate(25deg);
        animation:lock-light 9s ease-in-out 3s infinite;
        pointer-events:none;
    `;
    bg.appendChild(lightSweep2);
    lock.appendChild(bg);

    // ── Top bar ───────────────────────────────────────────────────────────
    const topBar = el('div');
    topBar.style.cssText = `
        position:relative;z-index:2;
        height:58px;
        background:linear-gradient(180deg,
            rgba(255,255,255,0.18) 0%,
            rgba(255,255,255,0.08) 60%,
            rgba(255,255,255,0.04) 100%
        );
        border-bottom:1px solid rgba(255,255,255,0.18);
        box-shadow:0 1px 0 rgba(0,0,0,0.2);
        display:flex;align-items:center;padding:0 44px;gap:14px;
    `;

    // Windows flag
    const topFlag = el('div');
    topFlag.style.cssText = 'position:relative;width:30px;height:30px;flex-shrink:0;';
    topFlag.innerHTML = `
        <div style="position:absolute;top:0;left:0;width:14px;height:14px;background:linear-gradient(135deg,#ff6644,#cc1100);border-radius:2px 0 0 0;"></div>
        <div style="position:absolute;top:0;right:0;width:14px;height:14px;background:linear-gradient(135deg,#55bb44,#226611);border-radius:0 2px 0 0;"></div>
        <div style="position:absolute;bottom:0;left:0;width:14px;height:14px;background:linear-gradient(135deg,#5588ff,#1133cc);border-radius:0 0 0 2px;"></div>
        <div style="position:absolute;bottom:0;right:0;width:14px;height:14px;background:linear-gradient(135deg,#ffcc44,#cc7700);border-radius:0 0 2px 0;"></div>
    `;

    const topTitle = el('div');
    topTitle.style.cssText = 'color:white;font-size:22px;letter-spacing:0.02em;line-height:1;text-shadow:0 1px 4px rgba(0,0,0,0.3);';
    topTitle.innerHTML = '<span style="font-weight:bold;">Windows</span><span style="font-style:italic;font-weight:300;margin-left:6px;">XP</span>';

    const topTagline = el('div');
    topTagline.style.cssText = `
        color:rgba(255,255,255,0.65);font-size:11px;
        margin-left:auto;font-style:italic;letter-spacing:0.06em;
        text-shadow:0 1px 2px rgba(0,0,0,0.3);
    `;
    topTagline.textContent = 'KnoxiaOS Edition';
    topBar.append(topFlag, topTitle, topTagline);

    // ── Middle ────────────────────────────────────────────────────────────
    const middle = el('div');
    middle.style.cssText = `
        position:relative;z-index:2;flex:1;
        display:flex;flex-direction:column;align-items:center;
        justify-content:center;padding:24px;gap:0;
    `;

    const prompt = el('div');
    prompt.style.cssText = `
        color:white;font-size:14px;font-weight:bold;
        margin-bottom:28px;text-align:center;
        text-shadow:0 1px 4px rgba(0,0,0,0.5);
        letter-spacing:0.04em;
    `;
    prompt.textContent = 'To begin, click your user name';

    // Divider with gradient fade
    const mkDiv = () => {
        const d = el('div');
        d.style.cssText = `
            width:460px;height:1px;
            background:linear-gradient(90deg,
                transparent, rgba(255,255,255,0.35) 20%,
                rgba(255,255,255,0.35) 80%, transparent
            );
        `;
        return d;
    };

    // ── Frosted glass card ────────────────────────────────────────────────
    const glass = el('div');
    glass.style.cssText = `
        width:460px;margin:16px 0;padding:20px 24px;
        background:rgba(255,255,255,0.08);
        border:1px solid rgba(255,255,255,0.2);
        border-radius:6px;
        box-shadow:
            0 4px 24px rgba(0,0,0,0.3),
            inset 0 1px 0 rgba(255,255,255,0.25),
            inset 0 -1px 0 rgba(0,0,0,0.15);
        backdrop-filter:blur(12px);
        -webkit-backdrop-filter:blur(12px);
        animation:lock-card-in 0.5s ease 0.2s both;
        display:flex;flex-direction:column;gap:0;
    `;

    // User row
    const userRow = el('div');
    userRow.style.cssText = `
        display:flex;align-items:center;gap:18px;
        cursor:pointer;padding:4px;border-radius:4px;
        transition:background 0.15s;
    `;

    // Avatar with glowing ring
    const avatarWrap = el('div');
    avatarWrap.style.cssText = 'position:relative;flex-shrink:0;';
    const avatar = el('div');
    avatar.style.cssText = `
        width:68px;height:68px;border-radius:5px;
        background-image:url('./icons/knox.png');
        background-size:cover;background-position:center;
        border:3px solid rgba(255,255,255,0.7);
        animation:lock-avatar-pulse 3s ease-in-out infinite;
    `;
    avatarWrap.appendChild(avatar);

    // User info
    const userInfo = el('div');
    userInfo.style.cssText = 'display:flex;flex-direction:column;gap:3px;flex:1;';
    const userName = el('div');
    userName.style.cssText = `
        color:white;font-size:17px;font-weight:bold;
        text-shadow:0 1px 4px rgba(0,0,0,0.5);
        letter-spacing:0.02em;
    `;
    userName.textContent = 'Ramsey Knox';
    const userSub = el('div');
    userSub.style.cssText = 'color:rgba(255,255,255,0.65);font-size:11px;letter-spacing:0.03em;';
    userSub.textContent = 'Administrator';
    userInfo.append(userName, userSub);

    // Arrow button
    const arrowBtn = el('div');
    arrowBtn.style.cssText = `
        width:34px;height:34px;border-radius:50%;flex-shrink:0;
        background:rgba(255,255,255,0.15);
        border:1px solid rgba(255,255,255,0.35);
        display:flex;align-items:center;justify-content:center;
        color:white;font-size:17px;
        transition:background 0.15s,border-color 0.15s,transform 0.1s;
        cursor:pointer;
    `;
    arrowBtn.textContent = '→';
    arrowBtn.addEventListener('mouseenter', () => {
        arrowBtn.style.background = 'rgba(255,255,255,0.3)';
        arrowBtn.style.transform  = 'scale(1.08)';
    });
    arrowBtn.addEventListener('mouseleave', () => {
        arrowBtn.style.background = 'rgba(255,255,255,0.15)';
        arrowBtn.style.transform  = 'scale(1)';
    });

    userRow.append(avatarWrap, userInfo, arrowBtn);

    // ── Password section (hidden initially) ──────────────────────────────
    const pwSection = el('div');
    pwSection.style.cssText = `
        display:none;flex-direction:column;gap:8px;
        padding:14px 0 4px 86px;
        animation:lock-pwrow-in 0.2s ease both;
    `;

    const pwLabel = el('div');
    pwLabel.style.cssText = 'color:rgba(255,255,255,0.85);font-size:11px;letter-spacing:0.03em;';
    pwLabel.textContent = 'Type your password:';

    const pwInputRow = el('div');
    pwInputRow.style.cssText = 'display:flex;gap:6px;align-items:center;';

    const pwInput = el('input'); pwInput.type = 'password'; pwInput.autocomplete = 'off';
    pwInput.style.cssText = `
        flex:1;height:26px;
        border:1px solid rgba(255,255,255,0.5);
        border-radius:3px;padding:0 8px;
        background:rgba(255,255,255,0.92);
        font-size:12px;font-family:Tahoma,sans-serif;
        outline:none;color:#000;
        box-shadow:inset 0 1px 3px rgba(0,0,0,0.2);
    `;
    pwInput.style.userSelect = 'text';

    const pwSubmit = el('button');
    pwSubmit.style.cssText = `
        width:30px;height:26px;border-radius:3px;
        background:linear-gradient(180deg,#f5f4f0,#d4d0c8);
        border:1px solid #aca899;cursor:pointer;font-size:15px;
        transition:background 0.1s;
        box-shadow:inset 0 1px 0 rgba(255,255,255,0.6);
    `;
    pwSubmit.textContent = '→';
    pwSubmit.addEventListener('mouseenter', () => pwSubmit.style.background = 'linear-gradient(180deg,#fff,#e0ddd5)');
    pwSubmit.addEventListener('mouseleave', () => pwSubmit.style.background = 'linear-gradient(180deg,#f5f4f0,#d4d0c8)');

    pwInputRow.append(pwInput, pwSubmit);

    // Caps Lock warning
    const capsWarn = el('div');
    capsWarn.style.cssText = `
        display:none;align-items:center;gap:5px;
        color:#ffe580;font-size:10px;
        animation:lock-capslock-in 0.2s ease;
    `;
    capsWarn.innerHTML = '⚠ Caps Lock is on';

    // Error message
    const pwErr = el('div');
    pwErr.style.cssText = 'color:#ffcc88;font-size:11px;min-height:16px;';

    pwSection.append(pwLabel, pwInputRow, capsWarn, pwErr);
    glass.append(userRow, pwSection);

    middle.append(prompt, mkDiv(), glass, mkDiv());

    // ── Bottom bar ────────────────────────────────────────────────────────
    const botBar = el('div');
    botBar.style.cssText = `
        position:relative;z-index:2;
        height:50px;
        background:linear-gradient(180deg,
            rgba(255,255,255,0.04) 0%,
            rgba(255,255,255,0.10) 100%
        );
        border-top:1px solid rgba(255,255,255,0.15);
        box-shadow:inset 0 1px 0 rgba(255,255,255,0.08);
        display:flex;align-items:center;
        justify-content:space-between;padding:0 44px;
    `;
    const botLeft = el('div');
    botLeft.style.cssText = 'color:rgba(255,255,255,0.55);font-size:11px;';
    botLeft.textContent = 'After you log on, you can add or change accounts.';

    // Turn Off Computer button
    const turnOffBtn = el('div');
    turnOffBtn.style.cssText = `
        display:flex;align-items:center;gap:6px;
        color:rgba(255,255,255,0.7);font-size:11px;cursor:pointer;
        padding:4px 10px;border-radius:3px;
        border:1px solid transparent;
        transition:all 0.15s;
    `;
    turnOffBtn.innerHTML = '<span style="font-size:14px;">⏻</span> Turn Off Computer';
    turnOffBtn.addEventListener('mouseenter', () => {
        turnOffBtn.style.background    = 'rgba(255,255,255,0.12)';
        turnOffBtn.style.borderColor   = 'rgba(255,255,255,0.3)';
        turnOffBtn.style.color         = 'white';
    });
    turnOffBtn.addEventListener('mouseleave', () => {
        turnOffBtn.style.background    = '';
        turnOffBtn.style.borderColor   = 'transparent';
        turnOffBtn.style.color         = 'rgba(255,255,255,0.7)';
    });
    turnOffBtn.addEventListener('click', () => showTurnOffDialog(lock));

    botBar.append(botLeft, turnOffBtn);

    lock.append(topBar, middle, botBar);
    document.body.appendChild(lock);

    // ── Interaction ───────────────────────────────────────────────────────
    let passwordVisible = false;

    function showPasswordRow() {
        if (passwordVisible) return;
        passwordVisible = true;
        userRow.style.background = 'rgba(255,255,255,0.08)';
        pwSection.style.display  = 'flex';
        requestAnimationFrame(() => pwInput.focus());
    }

    userRow.addEventListener('click', showPasswordRow);
    arrowBtn.addEventListener('click', (e) => { e.stopPropagation(); showPasswordRow(); });

    // Caps Lock detection
    pwInput.addEventListener('keyup', (e) => {
        const caps = e.getModifierState && e.getModifierState('CapsLock');
        capsWarn.style.display = caps ? 'flex' : 'none';
    });
    pwInput.addEventListener('keydown', (e) => {
        const caps = e.getModifierState && e.getModifierState('CapsLock');
        capsWarn.style.display = caps ? 'flex' : 'none';
    });

    function attempt() {
        if (_checkPassword(pwInput.value)) {
            lock.style.transition = 'opacity 0.5s ease';
            lock.style.opacity    = '0';
            setTimeout(() => { lock.remove(); onUnlock(); }, 500);
        } else {
            pwErr.textContent = 'The password is incorrect. Please try again.';
            pwInput.value     = '';
            glass.style.animation = 'none';
            requestAnimationFrame(() => { glass.style.animation = 'lock-shake 0.45s ease'; });
            setTimeout(() => { pwErr.textContent = ''; }, 2500);
            pwInput.focus();
        }
    }

    pwSubmit.addEventListener('click', attempt);
    pwInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.stopPropagation(); attempt(); }
    });
}

function showTurnOffDialog(lockEl) {
    const overlay = el('div');
    overlay.style.cssText = `
        position:fixed;inset:0;z-index:10000;
        display:flex;align-items:center;justify-content:center;
        background:rgba(0,0,0,0.5);
        font-family:Tahoma,Verdana,sans-serif;
        animation:lock-fadein 0.2s ease;
    `;

    const dialog = el('div');
    dialog.style.cssText = `
        width:380px;
        background:linear-gradient(180deg,#1a4fa8,#1040a0);
        border:1px solid rgba(255,255,255,0.3);
        border-radius:8px;overflow:hidden;
        box-shadow:0 8px 32px rgba(0,0,0,0.6),0 0 0 1px rgba(0,0,60,0.5);
    `;

    // Dialog header
    const dHeader = el('div');
    dHeader.style.cssText = `
        height:42px;
        background:linear-gradient(180deg,rgba(255,255,255,0.2),rgba(255,255,255,0.08));
        border-bottom:1px solid rgba(255,255,255,0.15);
        display:flex;align-items:center;justify-content:center;
        color:white;font-size:13px;font-weight:bold;
        text-shadow:0 1px 2px rgba(0,0,0,0.4);
        letter-spacing:0.04em;
    `;
    dHeader.textContent = 'Turn off computer';

    // Buttons row
    const dBtns = el('div');
    dBtns.style.cssText = `
        display:flex;align-items:center;justify-content:center;
        gap:20px;padding:28px 20px;
    `;

    const mkTurnOffBtn = (icon, label, color, action) => {
        const wrap = el('div');
        wrap.style.cssText = `
            display:flex;flex-direction:column;align-items:center;gap:10px;
            cursor:pointer;padding:10px 14px;border-radius:6px;
            border:2px solid transparent;
            transition:background 0.15s,border-color 0.15s;
        `;
        wrap.addEventListener('mouseenter', () => {
            wrap.style.background   = 'rgba(255,255,255,0.12)';
            wrap.style.borderColor  = 'rgba(255,255,255,0.3)';
        });
        wrap.addEventListener('mouseleave', () => {
            wrap.style.background   = '';
            wrap.style.borderColor  = 'transparent';
        });

        const btn = el('div');
        btn.style.cssText = `
            width:52px;height:52px;border-radius:50%;
            background:radial-gradient(circle at 40% 35%,${color[0]},${color[1]});
            border:2px solid rgba(255,255,255,0.4);
            box-shadow:0 4px 12px rgba(0,0,0,0.4),inset 0 1px 0 rgba(255,255,255,0.5);
            display:flex;align-items:center;justify-content:center;
            font-size:22px;
        `;
        btn.textContent = icon;

        const lbl = el('div');
        lbl.style.cssText = 'color:white;font-size:11px;font-weight:bold;text-shadow:0 1px 2px rgba(0,0,0,0.4);text-align:center;';
        lbl.textContent = label;

        wrap.append(btn, lbl);
        wrap.addEventListener('click', action);
        return wrap;
    };

    dBtns.append(
        mkTurnOffBtn('💤', 'Stand By', ['#6699ff','#2244cc'], () => { overlay.remove(); }),
        mkTurnOffBtn('⏻',  'Turn Off', ['#ff6644','#cc2200'], () => {
            overlay.remove();
            if (lockEl) {
                lockEl.style.transition = 'opacity 0.5s';
                lockEl.style.opacity    = '0';
                setTimeout(() => lockEl.remove(), 500);
            }
        }),
        mkTurnOffBtn('🔄', 'Restart',  ['#66cc66','#228822'], () => { overlay.remove(); })
    );

    // Cancel button
    const dCancel = el('div');
    dCancel.style.cssText = `
        display:flex;justify-content:center;padding:0 20px 20px;
    `;
    const cancelBtn = el('button');
    cancelBtn.style.cssText = `
        padding:4px 24px;
        background:linear-gradient(180deg,rgba(255,255,255,0.15),rgba(255,255,255,0.05));
        border:1px solid rgba(255,255,255,0.3);border-radius:3px;
        color:white;font-size:11px;font-family:Tahoma,sans-serif;
        cursor:pointer;transition:background 0.15s;
    `;
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('mouseenter', () => cancelBtn.style.background = 'rgba(255,255,255,0.2)');
    cancelBtn.addEventListener('mouseleave', () => cancelBtn.style.background = 'linear-gradient(180deg,rgba(255,255,255,0.15),rgba(255,255,255,0.05))');
    cancelBtn.addEventListener('click', () => overlay.remove());
    dCancel.appendChild(cancelBtn);

    dialog.append(dHeader, dBtns, dCancel);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    // Close on backdrop click
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
}
