/**
 * KnoxiaOS — os/screensaver.js
 * Screensaver.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

let _ssTimer=null, _ssActive=false;

function _resetScreensaverTimer() {
    clearTimeout(_ssTimer);
    if(_ssActive) return;
    _ssTimer=setTimeout(startScreensaver, 2*60*1000); // 2 minutes idle
}

function startScreensaver() {
    if(_ssActive) return;
    // Don't black out the desktop while someone is listening to music;
    // check again after another idle period.
    if (audio && !audio.paused) { _resetScreensaverTimer(); return; }
    _ssActive=true;

    const ss=el('div'); ss.id='screensaver';
    ss.style.cssText='position:fixed;inset:0;z-index:15000;background:#000;cursor:none;overflow:hidden;';

    // Bouncing DVD-style XP logo
    const logo=el('div'); logo.style.cssText='position:absolute;width:120px;text-align:center;';

    // XP flag
    const flag=el('div'); flag.style.cssText='position:relative;width:56px;height:56px;margin:0 auto 4px;';
    flag.innerHTML=`
        <div style="position:absolute;top:0;left:0;width:26px;height:26px;background:linear-gradient(135deg,#f44,#c00);border-radius:2px;"></div>
        <div style="position:absolute;top:0;right:0;width:26px;height:26px;background:linear-gradient(135deg,#4a4,#060);border-radius:2px;"></div>
        <div style="position:absolute;bottom:0;left:0;width:26px;height:26px;background:linear-gradient(135deg,#44f,#008);border-radius:2px;"></div>
        <div style="position:absolute;bottom:0;right:0;width:26px;height:26px;background:linear-gradient(135deg,#fa4,#a60);border-radius:2px;"></div>
    `;
    const logoText=el('div'); logoText.style.cssText='color:white;font-size:16px;font-family:Tahoma,sans-serif;';
    logoText.innerHTML='<b>KnoxiaOS</b>';
    logo.append(flag,logoText);
    ss.appendChild(logo);

    // Physics
    const W=()=>window.innerWidth, H=()=>window.innerHeight;
    let x=Math.random()*(W()-120), y=Math.random()*(H()-80);
    let vx=1.5+(Math.random()*1), vy=1.2+(Math.random()*1);
    const colors=['#f44','#4a4','#44f','#fa4','#1db954','#e91e8c','#00bcd4'];
    let colorIdx=0;

    function setColor(c){ flag.querySelectorAll('div').forEach(d=>d.style.filter=`hue-rotate(${Math.random()*360}deg)`); logoText.style.color=c; }
    setColor(colors[0]);

    let ssRAF;
    // Speeds above are tuned in pixels per 60 Hz frame; scale by real elapsed
    // time so the logo moves at the same speed on 120/144 Hz screens.
    let ssLast=performance.now();
    function animate(now=performance.now()){
        const step=Math.min((now-ssLast)/16.667, 3); ssLast=now;
        x+=vx*step; y+=vy*step;
        let bounced=false;
        if(x<=0){x=0;vx=Math.abs(vx);bounced=true;}
        if(x>=W()-120){x=W()-120;vx=-Math.abs(vx);bounced=true;}
        if(y<=0){y=0;vy=Math.abs(vy);bounced=true;}
        if(y>=H()-80){y=H()-80;vy=-Math.abs(vy);bounced=true;}
        if(bounced){colorIdx=(colorIdx+1)%colors.length;setColor(colors[colorIdx]);}
        logo.style.left=x+'px'; logo.style.top=y+'px';
        ssRAF=requestAnimationFrame(animate);
    }
    animate();

    // Click/key to dismiss
    function dismiss(){
        _ssActive=false;
        cancelAnimationFrame(ssRAF);
        ss.remove();
        // Drop whichever one-shot listeners didn't fire, so they can't
        // re-run dismiss later.
        document.removeEventListener('keydown',dismiss);
        document.removeEventListener('mousemove',dismiss);
        _resetScreensaverTimer();
    }
    ss.addEventListener('click',dismiss);
    document.addEventListener('keydown',dismiss,{once:true});
    document.addEventListener('mousemove',dismiss,{once:true});

    document.getElementById('os-layer')?.appendChild(ss);
}
