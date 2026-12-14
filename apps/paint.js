/**
 * KnoxiaOS — apps/paint.js
 * Paint.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

function openPaint() {
    const wrap=el('div');wrap.style.cssText='display:flex;flex-direction:column;height:100%;background:#c0c0c0;';
    const menubar=el('div','xp-menubar');
    ['File','Edit','View','Image','Colors','Help'].forEach(lbl=>{const i=el('span','xp-menubar-item');i.textContent=lbl;menubar.appendChild(i);});

    // Toolbar
    const toolbar=el('div');toolbar.style.cssText='display:flex;gap:2px;padding:3px;background:#c0c0c0;border-bottom:1px solid #808080;flex-wrap:wrap;align-items:center;';
    const tools=[
        {id:'pencil',icon:'✏️',label:'Pencil'},
        {id:'brush',icon:'🖌️',label:'Brush'},
        {id:'eraser',icon:'⬜',label:'Eraser'},
        {id:'fill',icon:'🪣',label:'Fill'},
        {id:'line',icon:'╱',label:'Line'},
        {id:'rect',icon:'▭',label:'Rectangle'},
        {id:'ellipse',icon:'⬭',label:'Ellipse'},
        {id:'text',icon:'A',label:'Text'},
    ];
    let currentTool='pencil', currentColor='#000000', bgColor='#ffffff', brushSize=2;
    const toolBtns={};
    tools.forEach(t=>{
        const btn=el('button');
        btn.style.cssText='width:28px;height:28px;background:#c0c0c0;border:2px outset #c0c0c0;cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;';
        btn.title=t.label;btn.textContent=t.icon;
        btn.addEventListener('click',()=>{currentTool=t.id;Object.values(toolBtns).forEach(b=>b.style.border='2px outset #c0c0c0');btn.style.border='2px inset #808080';});
        toolBtns[t.id]=btn;toolbar.appendChild(btn);
    });
    toolBtns['pencil'].style.border='2px inset #808080';

    // Size picker
    const sep=el('div');sep.style.cssText='width:1px;height:24px;background:#808080;margin:0 4px;';
    toolbar.appendChild(sep);
    [1,2,4,8].forEach(s=>{
        const btn=el('button');btn.style.cssText='width:28px;height:28px;background:#c0c0c0;border:2px outset #c0c0c0;cursor:pointer;display:flex;align-items:center;justify-content:center;';
        btn.innerHTML=`<div style="width:${Math.min(s*2,20)}px;height:${Math.min(s*2,20)}px;background:#000;border-radius:${s>2?'50%':'0'};"></div>`;
        btn.title=`Size ${s}`;btn.addEventListener('click',()=>{brushSize=s;});
        toolbar.appendChild(btn);
    });

    // Color picker
    const sep2=el('div');sep2.style.cssText='width:1px;height:24px;background:#808080;margin:0 4px;';
    toolbar.appendChild(sep2);
    const colorInput=el('input');colorInput.type='color';colorInput.value='#000000';
    colorInput.style.cssText='width:28px;height:28px;border:2px outset #c0c0c0;cursor:pointer;padding:0;';
    colorInput.addEventListener('input',()=>currentColor=colorInput.value);
    toolbar.appendChild(colorInput);

    // Canvas area
    const canvasWrap=el('div');canvasWrap.style.cssText='flex:1;overflow:auto;background:#808080;display:flex;align-items:flex-start;justify-content:flex-start;padding:4px;';
    const canvas=document.createElement('canvas');
    canvas.width=500;canvas.height=380;
    canvas.style.cssText='cursor:crosshair;display:block;border:2px inset #808080;';
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
    canvasWrap.appendChild(canvas);

    let drawing=false,lastX=0,lastY=0,startX=0,startY=0,snapshot=null;

    function getPos(e){const r=canvas.getBoundingClientRect();return{x:Math.round(e.clientX-r.left),y:Math.round(e.clientY-r.top)};}

    canvas.addEventListener('mousedown',e=>{
        drawing=true;const p=getPos(e);lastX=p.x;lastY=p.y;startX=p.x;startY=p.y;
        if(currentTool==='fill'){floodFill(p.x,p.y,currentColor);return;}
        if(['line','rect','ellipse'].includes(currentTool)){snapshot=ctx.getImageData(0,0,canvas.width,canvas.height);}
        ctx.beginPath();ctx.moveTo(p.x,p.y);
    });
    canvas.addEventListener('mousemove',e=>{
        if(!drawing) return;
        const p=getPos(e);
        if(currentTool==='pencil'||currentTool==='brush'){
            ctx.strokeStyle=currentColor;ctx.lineWidth=brushSize;ctx.lineCap='round';ctx.lineJoin='round';
            ctx.lineTo(p.x,p.y);ctx.stroke();ctx.beginPath();ctx.moveTo(p.x,p.y);
        } else if(currentTool==='eraser'){
            ctx.fillStyle='#ffffff';ctx.fillRect(p.x-brushSize*2,p.y-brushSize*2,brushSize*4,brushSize*4);
        } else if(currentTool==='line'&&snapshot){
            ctx.putImageData(snapshot,0,0);
            ctx.strokeStyle=currentColor;ctx.lineWidth=brushSize;
            ctx.beginPath();ctx.moveTo(startX,startY);ctx.lineTo(p.x,p.y);ctx.stroke();
        } else if(currentTool==='rect'&&snapshot){
            ctx.putImageData(snapshot,0,0);
            ctx.strokeStyle=currentColor;ctx.lineWidth=brushSize;
            ctx.strokeRect(startX,startY,p.x-startX,p.y-startY);
        } else if(currentTool==='ellipse'&&snapshot){
            ctx.putImageData(snapshot,0,0);
            ctx.strokeStyle=currentColor;ctx.lineWidth=brushSize;
            ctx.beginPath();ctx.ellipse(startX+(p.x-startX)/2,startY+(p.y-startY)/2,Math.abs(p.x-startX)/2,Math.abs(p.y-startY)/2,0,0,Math.PI*2);ctx.stroke();
        }
        lastX=p.x;lastY=p.y;
    });
    canvas.addEventListener('mouseup',()=>{drawing=false;snapshot=null;});
    canvas.addEventListener('mouseleave',()=>{if(drawing){drawing=false;snapshot=null;}});

    function floodFill(x,y,fillColor){
        const imageData=ctx.getImageData(0,0,canvas.width,canvas.height);
        const data=imageData.data;
        const idx=(y*canvas.width+x)*4;
        const tr=data[idx],tg=data[idx+1],tb=data[idx+2];
        const fc=parseInt(fillColor.slice(1),16);
        const fr=(fc>>16)&255,fg=(fc>>8)&255,fb=fc&255;
        if(tr===fr&&tg===fg&&tb===fb) return;
        const stack=[[x,y]];
        while(stack.length){
            const [cx,cy]=stack.pop();
            if(cx<0||cx>=canvas.width||cy<0||cy>=canvas.height) continue;
            const i=(cy*canvas.width+cx)*4;
            if(data[i]!==tr||data[i+1]!==tg||data[i+2]!==tb) continue;
            data[i]=fr;data[i+1]=fg;data[i+2]=fb;data[i+3]=255;
            stack.push([cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]);
        }
        ctx.putImageData(imageData,0,0);
    }

    // Status bar
    const statusbar=el('div','xp-statusbar');
    const posPanel=el('div','xp-statusbar-panel');posPanel.style.minWidth='100px';
    canvas.addEventListener('mousemove',e=>{const p=getPos(e);posPanel.textContent=p.x+', '+p.y;});
    statusbar.appendChild(posPanel);

    wrap.append(menubar,toolbar,canvasWrap,statusbar);
    return createWindow({id:'paint',title:'Untitled - Paint',width:560,height:460,iconType:'paint',content:wrap}); // polish round 4: was the folder icon
}
