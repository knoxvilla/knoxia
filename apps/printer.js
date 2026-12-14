/**
 * KnoxiaOS — apps/printer.js
 * A printer that actually prints. Notepad → File → Print... opens the XP
 * Print dialog for the "KNOX LaserJet 1100". The printer whirrs (synthesized),
 * a tray icon shows the job, and the page slides out at the bottom of the
 * screen. Click it to look at it: "Print for real" sends the same page to
 * your real printer through the browser; "Throw away" crumples it.
 *
 * Story: before the ending, now and then a faint extra line comes out at the
 * bottom of the page in lighter toner. After the ending it's a thank-you.
 * Classic script sharing the os/ global scope.
 */
'use strict';

function printerSound(ms) {
    const ctx = typeof IntroKit !== 'undefined' ? IntroKit.ctx?.() : null;
    if (!ctx || !settingEnabled('ui_sounds', true)) return;
    const t0 = ctx.currentTime, dur = ms / 1000;
    // motor hum + paper feed hiss + the roller clicks
    const motor = ctx.createOscillator(), mg = ctx.createGain(); motor.type = 'sawtooth'; motor.frequency.value = 118;
    const mlp = ctx.createBiquadFilter(); mlp.type = 'lowpass'; mlp.frequency.value = 420;
    mg.gain.setValueAtTime(0, t0); mg.gain.linearRampToValueAtTime(0.03, t0 + 0.2); mg.gain.setValueAtTime(0.03, t0 + dur - 0.3); mg.gain.linearRampToValueAtTime(0, t0 + dur);
    motor.connect(mlp); mlp.connect(mg); mg.connect(mixOut(ctx, 'effects')); motor.start(t0); motor.stop(t0 + dur + 0.05);
    IntroKit.noise(ms * 0.8, { volume: 0.02, freq: 2400, q: 0.7 });
    [0.15, 0.4, dur - 0.6, dur - 0.2].forEach(at => setTimeout(() => IntroKit.tone(160, 40, { type: 'square', volume: 0.025 }), at * 1000));
}

function printerExtraLine() {
    if (World.flag('adminUnlocked')) return 'printed by session 0317. thank you.';
    const act = World.act();
    if (act < 2 || Math.random() > 0.3) return '';
    return ({ 2: "it's still recording", 3: "don't let it see this", 4: 'the disk. A:', 5: 'log off' })[Math.min(5, act)] || '';
}

function knoxiaPrint(docName, text) {
    const id = 'print_dialog';
    if (windows.find(w => w.id === id)) { focusWindow(id); return; }
    const body = el('div', 'prn-dialog');
    body.innerHTML = `
        <fieldset><legend>Select Printer</legend>
            <div class="prn-printers"><div class="prn-printer selected"><span class="prn-ico"></span><span>KNOX LaserJet 1100</span></div><div class="prn-printer is-off"><span class="prn-ico"></span><span>Add Printer</span></div></div>
            <div class="prn-info"><span>Status: Ready</span><span>Location: Ramsey's room</span><span>Comment: low toner (2004)</span></div>
        </fieldset>
        <div class="prn-row"><fieldset><legend>Page Range</legend><label><input type="radio" checked> All</label><label><input type="radio" disabled> Selection</label></fieldset>
        <fieldset><legend>Copies</legend><label>Number of copies: <input type="number" value="1" min="1" max="1" disabled></label></fieldset></div>
        <div class="tm-actions"><button type="button" class="xp-button prn-go">Print</button><button type="button" class="xp-button prn-cancel">Cancel</button></div>`;
    createWindow({ id, title: 'Print', width: 420, height: 330, iconType: 'printer', content: body, resizable: false });
    body.querySelector('.prn-cancel').addEventListener('click', () => closeWindow(id));
    body.querySelector('.prn-go').addEventListener('click', () => { closeWindow(id); printJob(docName, text); });
}

let printerBusy = false;
function printJob(docName, text) {
    if (printerBusy) { showTrayBalloon({ title: 'KNOX LaserJet 1100', icon: 'printer', text: 'The printer is busy. Try again in a moment.' }); return; }
    printerBusy = true;
    const tray = document.querySelector('#system-tray .tray-icons');
    let icon = null;
    if (tray) { icon = el('div', 'tray-icon tray-printer is-blinking'); icon.appendChild(makeXPIcon('printer', 16)); icon.title = `Printing: ${docName}`; tray.prepend(icon); }
    showTrayBalloon({ title: 'Printing', icon: 'printer', duration: 4000, text: `${docName} is being printed on KNOX LaserJet 1100.` });
    printerSound(3400);
    const extra = printerExtraLine();
    setTimeout(() => {
        icon?.remove(); printerBusy = false;
        const page = buildPrintedPage(docName, text, extra);
        const os = document.getElementById('os-layer'); if (!os) return;
        const tray2 = el('div', 'printout'); tray2.appendChild(page);
        tray2.title = 'Click to look at the printout';
        os.appendChild(tray2);
        requestAnimationFrame(() => tray2.classList.add('is-out'));
        const away = setTimeout(() => { tray2.classList.remove('is-out'); setTimeout(() => tray2.remove(), 900); }, 30000);
        tray2.addEventListener('click', () => { clearTimeout(away); tray2.remove(); viewPrintout(docName, text, extra); });
    }, 3400);
}

function buildPrintedPage(docName, text, extra) {
    const page = el('div', 'prn-page');
    const head = el('div', 'prn-page-head'); head.textContent = docName;
    const pre = el('pre'); pre.textContent = text.split('\n').slice(0, 60).join('\n') || ' ';
    const foot = el('div', 'prn-page-foot');
    const s = World.stockholm();
    foot.textContent = `Page 1    ${String(s.day).padStart(2, '0')}/${String(s.month).padStart(2, '0')}/${s.year}`;
    page.append(head, pre);
    if (extra) { const ghost = el('div', 'prn-page-ghost'); ghost.textContent = extra; page.appendChild(ghost); }
    page.appendChild(foot);
    return page;
}

function viewPrintout(docName, text, extra) {
    const id = 'printout_view';
    windows.find(w => w.id === id) && closeWindow(id);
    const body = el('div', 'prn-view');
    const paper = buildPrintedPage(docName, text, extra);
    const bar = el('div', 'tm-actions');
    const real = el('button', 'xp-button'); real.type = 'button'; real.textContent = 'Print for real';
    const bin = el('button', 'xp-button'); bin.type = 'button'; bin.textContent = 'Throw away';
    bar.append(real, bin);
    body.append(paper, bar);
    createWindow({ id, title: `Printout - ${docName}`, width: 430, height: 560, iconType: 'printer', content: body });
    real.addEventListener('click', () => printForReal(docName, text, extra));
    bin.addEventListener('click', () => { paper.classList.add('is-crumpled'); playUISound('close'); setTimeout(() => closeWindow(id), 600); });
}

// The browser's own print dialog, with just the page in it.
function printForReal(docName, text, extra) {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px;';
    document.body.appendChild(frame);
    const esc = v => String(v).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const s = World.stockholm();
    frame.contentDocument.write(`<!DOCTYPE html><html><head><title>${esc(docName)}</title><style>
        @page { margin: 22mm; } body { font: 11pt 'Courier New', monospace; color: #111; }
        h1 { font: bold 10pt Arial, sans-serif; text-align: center; margin: 0 0 14pt; }
        pre { white-space: pre-wrap; font: inherit; margin: 0; } .ghost { color: #bbb; margin-top: 18pt; }
        footer { position: fixed; bottom: 0; left: 0; right: 0; text-align: center; font: 9pt Arial, sans-serif; color: #555; }
    </style></head><body><h1>${esc(docName)}</h1><pre>${esc(text)}</pre>${extra ? `<div class="ghost">${esc(extra)}</div>` : ''}
    <footer>Printed from KnoxiaOS · ${String(s.day).padStart(2, '0')}/${String(s.month).padStart(2, '0')}/${s.year}</footer></body></html>`);
    frame.contentDocument.close();
    setTimeout(() => { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (e) {} setTimeout(() => frame.remove(), 1500); }, 150);
}
