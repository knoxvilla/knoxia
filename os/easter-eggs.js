/**
 * KnoxiaOS — os/easter-eggs.js
 * Easter egg tracker, error dialogs and BSOD.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

const _eggSteps = ['recycle_bin_opened','sysinfo_opened','icon_ctx','icon_ctx','icon_ctx'];
let _eggProgress = 0, _eggTimer = null, _eggFired = false;

function _easterEggTrack(event) {
    if (_eggFired) return;
    if (event !== _eggSteps[_eggProgress]) return;
    _eggProgress++;
    clearTimeout(_eggTimer);
    if (_eggProgress >= _eggSteps.length) { _eggFired = true; setTimeout(showErrorDialog, 600); return; }
    _eggTimer = setTimeout(() => { _eggProgress = 0; }, 60000);
}

function showErrorDialog() {
    playUISound('error');
    if (!document.getElementById('err-kf')) {
        const s = document.createElement('style'); s.id = 'err-kf';
        s.textContent = '@keyframes err-shake{0%,100%{transform:translate(-50%,-50%)}20%{transform:translate(-52%,-50%)}40%{transform:translate(-48%,-50%)}60%{transform:translate(-51%,-50%)}80%{transform:translate(-49%,-50%)}}@keyframes err-in{from{opacity:0;transform:translate(-50%,-54%)}to{opacity:1;transform:translate(-50%,-50%)}}';
        document.head.appendChild(s);
    }
    const osLayer = document.getElementById('os-layer');
    const overlay = el('div'); overlay.style.cssText = 'position:fixed;inset:0;z-index:19000;background:rgba(0,0,0,0.35);';
    const dialog  = el('div'); dialog.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:420px;z-index:19001;border-radius:4px 4px 2px 2px;overflow:hidden;box-shadow:3px 4px 16px rgba(0,0,0,0.6);animation:err-in 0.2s ease;font-family:Tahoma,Verdana,sans-serif;';
    const tb = el('div'); tb.style.cssText = 'height:28px;background:linear-gradient(180deg,#cc1010,#880606);display:flex;align-items:center;padding:0 5px;gap:5px;border-bottom:1px solid #600404;';
    const tbIco=el('span'); tbIco.textContent='⚠️'; tbIco.style.fontSize='13px';
    const tbTxt=el('span'); tbTxt.textContent='KNOXIA.EXE — Application Error'; tbTxt.style.cssText='flex:1;color:white;font-size:11px;font-weight:bold;';
    const closeBtn=el('div'); closeBtn.textContent='✕'; closeBtn.style.cssText='width:21px;height:21px;border-radius:3px;background:linear-gradient(180deg,#f06060,#c82020);border:1px solid #901010;display:flex;align-items:center;justify-content:center;color:white;font-size:13px;cursor:pointer;font-weight:bold;';
    tb.append(tbIco,tbTxt,closeBtn);
    const body=el('div'); body.style.cssText='background:#ece9d8;padding:16px 18px;';
    const topRow=el('div'); topRow.style.cssText='display:flex;align-items:flex-start;gap:14px;margin-bottom:14px;';
    const errIco=el('div'); errIco.textContent='🛑'; errIco.style.cssText='font-size:36px;flex-shrink:0;';
    const errTxt=el('div'); errTxt.style.cssText='flex:1;';
    errTxt.innerHTML='<div style="font-size:12px;font-weight:bold;color:#000;margin-bottom:8px;">This program has performed an illegal operation and will be shut down.</div><div style="font-size:11px;color:#444;line-height:1.6;"><b>KNOXIA.EXE</b> caused an <b>Access Violation</b> in module <b>VIBE.DLL</b><br>Exception: <code style="background:#d4d0c8;padding:1px 4px;border-radius:2px;font-size:10px;">0xC0000005</code> — Unauthorized vibe in sector <code style="background:#d4d0c8;padding:1px 4px;border-radius:2px;font-size:10px;">0x4B4E4F58</code></div>';
    topRow.append(errIco,errTxt);
    const disc=el('div'); disc.style.cssText='font-size:10px;color:#666;font-style:italic;border-top:1px solid #d4d0c8;padding-top:10px;line-height:1.5;';
    disc.textContent='Ramsey Knox cannot be held responsible for any lost saves, corrupted playlists, or existential crises caused by this error. If problems persist, consider touching grass.';
    const btnRow=el('div'); btnRow.style.cssText='display:flex;justify-content:center;gap:8px;margin-top:14px;';
    const mkBtn=(lbl)=>{ const b=el('button'); b.textContent=lbl; b.style.cssText='height:24px;padding:0 20px;background:linear-gradient(180deg,#f0efeb,#d4d0c8);border:1px solid #aca899;border-radius:2px;font-size:11px;font-family:Tahoma,sans-serif;cursor:pointer;'; b.addEventListener('mouseenter',()=>b.style.background='linear-gradient(180deg,#fff,#e0ddd5)'); b.addEventListener('mouseleave',()=>b.style.background='linear-gradient(180deg,#f0efeb,#d4d0c8)'); return b; };
    const okBtn=mkBtn('OK'), detailBtn=mkBtn('Details >>');
    btnRow.append(okBtn,detailBtn);
    body.append(topRow,disc,btnRow);
    dialog.append(tb,body);
    osLayer?.appendChild(overlay); osLayer?.appendChild(dialog);
    let dismissed=false;
    function dismiss(e) {
        if(e){e.stopPropagation();e.preventDefault();}
        if(dismissed) return; dismissed=true;
        dialog.style.animation='err-shake 0.4s ease';
        setTimeout(()=>{ dialog.remove(); overlay.remove(); showSecondError(); },450);
    }
    okBtn.addEventListener('click',dismiss);
    detailBtn.addEventListener('click',dismiss);
    closeBtn.addEventListener('click',dismiss);
}

function showSecondError() {
    playUISound('error');
    const osLayer=document.getElementById('os-layer');
    const overlay2=el('div'); overlay2.style.cssText='position:fixed;inset:0;z-index:19000;background:rgba(0,0,0,0.5);';
    const dialog=el('div'); dialog.style.cssText='position:fixed;top:48%;left:52%;transform:translate(-50%,-50%);width:380px;z-index:19002;border-radius:4px 4px 2px 2px;overflow:hidden;box-shadow:3px 4px 16px rgba(0,0,0,0.6);animation:err-in 0.15s ease;font-family:Tahoma,Verdana,sans-serif;';
    const tb=el('div'); tb.style.cssText='height:28px;background:linear-gradient(180deg,#cc1010,#880606);display:flex;align-items:center;padding:0 5px;gap:5px;border-bottom:1px solid #600404;';
    const tbIco=el('span'); tbIco.textContent='⚠️'; tbIco.style.fontSize='13px';
    const tbTxt=el('span'); tbTxt.textContent='FATAL ERROR — KNOXIA.EXE'; tbTxt.style.cssText='flex:1;color:white;font-size:11px;font-weight:bold;';
    tb.append(tbIco,tbTxt);
    const body=el('div'); body.style.cssText='background:#ece9d8;padding:16px 18px;';
    const topRow=el('div'); topRow.style.cssText='display:flex;align-items:flex-start;gap:14px;margin-bottom:14px;';
    const ico=el('div'); ico.textContent='💀'; ico.style.cssText='font-size:36px;flex-shrink:0;';
    const txt=el('div'); txt.style.cssText='flex:1;font-size:11px;line-height:1.6;color:#000;';
    txt.innerHTML='<b>A fatal error has occurred.</b><br>KNOXIA.EXE has stopped responding and can no longer continue.<br><br><span style="color:#cc0000;font-weight:bold;">This is your last warning.</span> The system will now terminate all processes. Any unsaved vibes will be lost.';
    topRow.append(ico,txt);
    const btnRow=el('div'); btnRow.style.cssText='display:flex;justify-content:center;';
    const crashBtn=el('button'); crashBtn.textContent='OK (do not click this)';
    crashBtn.style.cssText='height:24px;padding:0 20px;background:linear-gradient(180deg,#f0efeb,#d4d0c8);border:1px solid #aca899;border-radius:2px;font-size:11px;font-family:Tahoma,sans-serif;cursor:pointer;';
    crashBtn.addEventListener('mouseenter',()=>crashBtn.style.background='linear-gradient(180deg,#fff,#e0ddd5)');
    crashBtn.addEventListener('mouseleave',()=>crashBtn.style.background='linear-gradient(180deg,#f0efeb,#d4d0c8)');
    crashBtn.addEventListener('click',(e)=>{ e.stopPropagation(); dialog.remove(); overlay2.remove(); showBSOD(); });
    btnRow.appendChild(crashBtn);
    body.append(topRow,btnRow);
    dialog.append(tb,body);
    osLayer?.appendChild(overlay2); osLayer?.appendChild(dialog);
}

function showBSOD() {
    document.querySelectorAll('.xp-window').forEach(w=>w.remove());
    document.getElementById('taskbar')?.remove();
    document.getElementById('start-menu')?.remove();
    document.getElementById('now-playing-toast')?.remove();
    const bsod=el('div'); bsod.id='bsod';
    bsod.style.cssText='position:fixed;inset:0;z-index:20000;background:#0000aa;color:white;font-family:"Courier New",Courier,monospace;font-size:14px;line-height:1.6;padding:40px 48px;white-space:pre-wrap;overflow:hidden;';
    const r=()=>'0x'+Math.floor(Math.random()*0xFFFFFFFF).toString(16).toUpperCase().padStart(8,'0');
    const now=new Date(), d=`${now.getMonth()+1}/${now.getDate()}/${now.getFullYear()}`;
    bsod.innerHTML=`<span style="background:white;color:#0000aa;padding:0 8px;">A problem has been detected and KnoxiaOS has been shut down to prevent damage to your computer.</span>


<span style="color:white;">KNOXIA_VIBE_EXCEPTION_NOT_HANDLED</span>


If this is the first time you've seen this stop error screen,
restart your computer. If this screen appears again, follow
these steps:

Check to make sure any new hardware or software is properly
installed. If this is a new installation, ask your hardware or
software manufacturer for any KnoxiaOS updates you might need.

If problems continue, disable or remove any newly installed
hardware or software. Disable BIOS memory options such as
caching or shadowing. If you need to use Safe Mode to remove
or disable components, restart your computer, press F8 to
select Advanced Startup Options, and then select Safe Mode.

Technical information:

*** STOP: 0x0000007E (${r()}, ${r()}, ${r()}, ${r()})

*** KNOXIA.EXE - Address ${r()} base at ${r()}, DateStamp ${d}

Beginning dump of physical memory...
Physical memory dump complete.

Contact your system administrator or technical support group
for further assistance.

<span style="color:#aaaaff;">Press any key to restart...</span>`;
    bsod.style.opacity='0';
    document.getElementById('os-layer')?.appendChild(bsod);
    requestAnimationFrame(()=>{ bsod.style.transition='opacity 0.05s'; bsod.style.opacity='1'; });
    function bsodKey(){ bsod.remove(); _eggFired=false; _eggProgress=0; triggerShutdown(); }
    document.addEventListener('keydown',bsodKey,{once:true});
    document.addEventListener('click',bsodKey,{once:true});
}
