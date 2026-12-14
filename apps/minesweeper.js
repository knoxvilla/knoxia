/**
 * KnoxiaOS — apps/minesweeper.js
 * Minesweeper.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

// Polish B7: pixel-art faces, flag and mine (the emoji looked modern and
// different on every device). Drawn as small crisp SVGs.
const MS_FACE = (() => {
    const head = '<circle cx="8" cy="8" r="6.5" fill="#ffeb3b" stroke="#000" stroke-width="1"/>';
    const wrap = inner => `<svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges">${head}${inner}</svg>`;
    return {
        smile: wrap('<rect x="5" y="5" width="2" height="2"/><rect x="9" y="5" width="2" height="2"/><path d="M4.5 9.5 Q8 13 11.5 9.5" fill="none" stroke="#000" stroke-width="1.2"/>'),
        ooh:   wrap('<rect x="5" y="5" width="2" height="2"/><rect x="9" y="5" width="2" height="2"/><circle cx="8" cy="11" r="1.6" fill="none" stroke="#000" stroke-width="1.1"/>'),
        dead:  wrap('<path d="M4.5 4.5l3 3M7.5 4.5l-3 3M8.5 4.5l3 3M11.5 4.5l-3 3" stroke="#000" stroke-width="1.1"/><path d="M4.5 12 Q8 8.8 11.5 12" fill="none" stroke="#000" stroke-width="1.2"/>'),
        cool:  wrap('<path d="M3 5.5h10v1.2l-1 1.6H9.5L8.5 6.7h-1L6.5 8.3H4L3 6.7z" fill="#000"/><path d="M4.5 9.8 Q8 13 11.5 9.8" fill="none" stroke="#000" stroke-width="1.2"/>'),
    };
})();
const MS_FLAG = '<svg width="14" height="14" viewBox="0 0 14 14" shape-rendering="crispEdges"><rect x="6" y="2" width="1.4" height="9" fill="#000"/><path d="M7.4 2 L2 4.6 L7.4 7.2Z" fill="#e00000"/><rect x="3" y="11" width="8" height="1.5" fill="#000"/><rect x="4.5" y="10" width="5" height="1" fill="#000"/></svg>';
const MS_MINE = '<svg width="14" height="14" viewBox="0 0 14 14" shape-rendering="crispEdges"><path d="M7 1v12M1 7h12M2.8 2.8l8.4 8.4M11.2 2.8l-8.4 8.4" stroke="#000" stroke-width="1.2"/><circle cx="7" cy="7" r="4" fill="#000"/><rect x="5" y="5" width="1.6" height="1.6" fill="#fff"/></svg>';

function openMinesweeper() {
    const ROWS = 9, COLS = 9, MINES = 10;
    let winObj = null;
    let board = [], revealed = [], flagged = [], gameOver = false, gameWon = false, firstClick = true, timerInterval = null, seconds = 0, minesLeft = MINES;

    function initBoard() {
        board    = Array.from({length:ROWS},()=>Array(COLS).fill(0));
        revealed = Array.from({length:ROWS},()=>Array(COLS).fill(false));
        flagged  = Array.from({length:ROWS},()=>Array(COLS).fill(false));
        gameOver = false; gameWon = false; firstClick = true; seconds = 0; minesLeft = MINES;
    }

    // Phase 6c secret: in Act 3 and 4 (the pet still installed), now and then the mines
    // are laid out as a K. You only see it if you lose. 10 cells, inside the 9x9 board.
    const K_SHAPE = [[2,2],[3,2],[4,2],[5,2],[6,2],[3,3],[2,4],[5,3],[6,4],[4,3]];
    let kBoard = false;
    function placeMines(sr, sc) {
        let placed = 0;
        kBoard = World.act() >= 3 && !World.flag('kbitRemoved') && Math.random() < 0.3 && !K_SHAPE.some(([r, c]) => Math.abs(r - sr) <= 1 && Math.abs(c - sc) <= 1);
        if (kBoard) { K_SHAPE.forEach(([r, c]) => { board[r][c] = -1; }); placed = MINES; }
        while (placed < MINES) {
            const r = Math.floor(Math.random()*ROWS), c = Math.floor(Math.random()*COLS);
            if (board[r][c] === -1 || (Math.abs(r-sr)<=1 && Math.abs(c-sc)<=1)) continue;
            board[r][c] = -1; placed++;
        }
        for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) {
            if (board[r][c]===-1) continue;
            let cnt=0;
            for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){const nr=r+dr,nc=c+dc;if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS&&board[nr][nc]===-1)cnt++;}
            board[r][c]=cnt;
        }
    }

    function reveal(r, c) {
        if (r<0||r>=ROWS||c<0||c>=COLS||revealed[r][c]||flagged[r][c]) return;
        revealed[r][c]=true;
        if (board[r][c]===0) for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++) reveal(r+dr,c+dc);
    }

    function checkWin() {
        let unrev=0;
        for(let r=0;r<ROWS;r++) for(let c=0;c<COLS;c++) if(!revealed[r][c]&&board[r][c]!==-1) unrev++;
        return unrev===0;
    }

    const wrap = el('div'); wrap.style.cssText = 'display:flex;flex-direction:column;height:100%;background:#c0c0c0;font-family:Tahoma,sans-serif;user-select:none;';

    // Top bar
    const topBar = el('div');
    topBar.style.cssText = 'position:relative;display:flex;align-items:center;justify-content:space-between;padding:6px 8px;background:#c0c0c0;border-bottom:2px solid #808080;border-top:2px solid white;border-left:2px solid white;border-right:2px solid #808080;margin:6px;';

    const mineCount = el('div');
    mineCount.style.cssText = 'background:#000;color:#f00;font-family:"Courier New",monospace;font-size:18px;font-weight:bold;padding:2px 6px;min-width:40px;text-align:center;border:2px inset #808080;';
    mineCount.textContent = '010';

    const faceBtn = el('button');
    faceBtn.style.cssText = 'width:28px;height:28px;font-size:16px;border:2px outset #c0c0c0;background:#c0c0c0;cursor:pointer;display:flex;align-items:center;justify-content:center;';
    faceBtn.innerHTML = MS_FACE.smile;

    const timerEl = el('div');
    timerEl.style.cssText = 'background:#000;color:#f00;font-family:"Courier New",monospace;font-size:18px;font-weight:bold;padding:2px 6px;min-width:40px;text-align:center;border:2px inset #808080;';
    timerEl.textContent = '000';

    topBar.append(mineCount, faceBtn, timerEl);

    // Grid
    const grid = el('div');
    grid.style.cssText = `display:grid;grid-template-columns:repeat(${COLS},22px);gap:0;border:3px inset #808080;margin:0 6px 6px;`;

    function renderGrid() {
        grid.innerHTML = '';
        mineCount.textContent = String(minesLeft).padStart(3,'0');
        for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) {
            // Classes instead of inline borders so covered and opened squares
            // look clearly different (css/apps.css → .ms-cell)
            const cell = el('div', 'ms-cell');
            if (!revealed[r][c]) {
                cell.classList.add('ms-covered');
                cell.innerHTML = flagged[r][c] ? MS_FLAG : '';
            } else if (board[r][c]===-1) {
                cell.classList.add('ms-open', 'ms-boom');
                cell.innerHTML = MS_MINE;
            } else {
                cell.classList.add('ms-open');
                const colors=['','#0000f0','#008000','#f00000','#000080','#800000','#008080','#000000','#808080'];
                if (board[r][c]>0){cell.textContent=board[r][c];cell.style.color=colors[board[r][c]];}
            }
            const rr=r,cc=c;
            cell.addEventListener('click',()=>{
                if(gameOver||gameWon||flagged[rr][cc]) return;
                if(firstClick){firstClick=false;placeMines(rr,cc);timerInterval=setInterval(()=>{seconds=Math.min(999,seconds+1);timerEl.textContent=String(seconds).padStart(3,'0');},1000);}
                if(board[rr][cc]===-1){revealed[rr][cc]=true;gameOver=true;clearInterval(timerInterval);faceBtn.innerHTML=MS_FACE.dead;for(let r2=0;r2<ROWS;r2++)for(let c2=0;c2<COLS;c2++)if(board[r2][c2]===-1)revealed[r2][c2]=true;if(kBoard&&typeof KBit!=='undefined'&&KBit.visible)setTimeout(()=>KBit.say('you found me.'),900);}
                else{reveal(rr,cc);if(checkWin()){gameWon=true;clearInterval(timerInterval);faceBtn.innerHTML=MS_FACE.cool;showNowPlayingToast('Minesweeper','You win!','info');}}
                renderGrid();
            });
            cell.addEventListener('contextmenu',(e)=>{
                e.preventDefault();e.stopPropagation();
                if(gameOver||gameWon||revealed[rr][cc]) return;
                flagged[rr][cc]=!flagged[rr][cc];minesLeft+=flagged[rr][cc]?-1:1;renderGrid();
            });
            grid.appendChild(cell);
        }
    }

    // The classic XYZZY cheat (type xyzzy, then press Shift+Enter): a small dot in
    // the top-left corner of the game's top panel turns black when the square under
    // the mouse is a mine, white when it's safe. Lasts until the window closes.
    // Fix: the dot used to be 2 px on the window's blue corner, practically
    // invisible. Now 4 px with a thin grey edge, on the grey panel. Mines are only
    // placed after the first click, so it stays white until then.
    let typed = '', cheat = false;
    const cheatDot = el('i', 'ms-cheat');
    const onKey = e => {
        if (!winObj?.el.isConnected) { document.removeEventListener('keydown', onKey); return; }
        if (focusedId !== 'minesweeper') return; // only while Minesweeper is the active window
        if (e.key === 'Enter' && e.shiftKey && typed.endsWith('xyzzy')) { cheat = true; topBar.appendChild(cheatDot); return; }
        if (e.key.length === 1) typed = (typed + e.key.toLowerCase()).slice(-5);
    };
    document.addEventListener('keydown', onKey);
    grid.addEventListener('mousemove', e => {
        if (!cheat) return;
        const cells = [...grid.children]; const i = cells.indexOf(e.target.closest('.ms-cell'));
        if (i < 0 || firstClick) { cheatDot.style.background = '#fff'; return; }
        cheatDot.style.background = board[Math.floor(i / COLS)][i % COLS] === -1 ? '#000' : '#fff';
    });

    grid.addEventListener('mousedown', e => { if (e.button === 0 && !gameOver && !gameWon && e.target.closest('.ms-covered')) faceBtn.innerHTML = MS_FACE.ooh; });
    window.addEventListener('mouseup', () => { if (!gameOver && !gameWon && faceBtn.isConnected) faceBtn.innerHTML = MS_FACE.smile; });
    faceBtn.addEventListener('click',()=>{clearInterval(timerInterval);initBoard();renderGrid();faceBtn.innerHTML=MS_FACE.smile;timerEl.textContent='000';});

    wrap.append(topBar, grid);
    initBoard(); renderGrid();

    winObj = createWindow({ id:'minesweeper', title:'Minesweeper', width:230, height:290, iconType:'minesweeper', content:wrap });
    winObj.el.querySelector('.xp-btn-close').addEventListener('click',()=>clearInterval(timerInterval),{once:true});
    return winObj;
}
