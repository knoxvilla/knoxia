/**
 * KnoxiaOS — apps/solitaire.js
 * Klondike Solitaire (draw one).
 *
 * Rewritten in Phase 6c: before, cards could only go to the foundations, so
 * the game couldn't really be won. Now:
 *   - click a face-up card (and everything on top of it) to pick it up, then
 *     click where it should go; double-click sends a card to the foundations
 *   - proper rules: alternating colours down the tableau, kings to empty
 *     columns, suits up from the ace on the foundations
 *   - winning plays the classic bouncing-cards cascade
 *   - secrets: in Act 3 and 4 the Queen of Hearts isn't quite herself, and
 *     after the ending the card backs change.
 * Classic script sharing the os/ global scope.
 */
'use strict';

function openSolitaire() {
    const existing = windows.find(w => w.id === 'solitaire');
    if (existing) { existing.minimized ? restoreWindow('solitaire') : focusWindow('solitaire'); return existing; }
    const SUITS = ['♠', '♥', '♦', '♣'], VALS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const isRed = s => s === '♥' || s === '♦';
    const rank = v => VALS.indexOf(v);
    const W = 38, H = 54, FAN_DOWN = 6, FAN_UP = 15;

    let stock, waste, foundations, tableau, selected = null, moves = 0, won = false, queenSeen = false;
    const kbitQueen = () => World.act() >= 3 && !World.flag('kbitRemoved');

    function deal() {
        const deck = [];
        SUITS.forEach(s => VALS.forEach(v => deck.push({ s, v, face: false })));
        for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
        tableau = Array.from({ length: 7 }, (_, c) => deck.splice(0, c + 1).map((card, i) => ({ ...card, face: i === c })));
        stock = deck; waste = []; foundations = [[], [], [], []];
        selected = null; moves = 0; won = false; queenSeen = false;
        cascade?.stop();
        render();
    }

    const wrap = el('div', 'sol');
    const bar = el('div', 'sol-bar');
    const dealBtn = el('button', 'xp-button'); dealBtn.type = 'button'; dealBtn.textContent = 'Deal';
    const status = el('span', 'sol-status');
    bar.append(dealBtn, status);
    const table = el('div', 'sol-table');
    wrap.append(bar, table);
    dealBtn.addEventListener('click', deal);

    let queenImage = null;
    function queenArt() {
        if (queenImage || typeof KBit === 'undefined' || !KBit.drawInto) return queenImage;
        const c = document.createElement('canvas'); c.width = KBit.W; c.height = KBit.H;
        KBit.drawInto(c.getContext('2d'), { c: 0.7, t: 3, res: 1 });
        queenImage = c.toDataURL();
        return queenImage;
    }

    function cardEl(card, where) {
        const d = el('div', 'sol-card');
        if (!card.face) { d.classList.add('is-back'); if (World.flag('adminUnlocked')) d.classList.add('is-tape'); return d; }
        d.classList.add(isRed(card.s) ? 'is-red' : 'is-black');
        const odd = card.s === '♥' && card.v === 'Q' && kbitQueen() && queenArt();
        d.innerHTML = `<b>${card.v}<br>${card.s}</b>` + (odd ? `<img src="${odd}" alt="">` : `<i>${card.s}</i>`);
        if (odd) {
            d.classList.add('is-kbit');
            if (!queenSeen) { queenSeen = true; setTimeout(() => { if (typeof KBit !== 'undefined' && KBit.visible) KBit.say('pick me, {name}.'); }, 600); }
        }
        if (selected && where && selected.from === where.from && selected.col === where.col && where.index >= selected.index) d.classList.add('is-selected');
        return d;
    }
    function slot(label) { const s = el('div', 'sol-slot'); if (label) s.textContent = label; return s; }

    // ── rules ──
    function pickup() {
        if (!selected) return [];
        if (selected.from === 'waste') return waste.slice(-1);
        if (selected.from === 'found') return foundations[selected.col].slice(-1);
        return tableau[selected.col].slice(selected.index);
    }
    function removeSelected() {
        if (selected.from === 'waste') waste.pop();
        else if (selected.from === 'found') foundations[selected.col].pop();
        else { tableau[selected.col].splice(selected.index); const col = tableau[selected.col]; if (col.length && !col.at(-1).face) col.at(-1).face = true; }
    }
    function canTableau(cards, col) {
        const top = tableau[col].at(-1), first = cards[0];
        if (!top) return first.v === 'K';
        return top.face && isRed(top.s) !== isRed(first.s) && rank(top.v) === rank(first.v) + 1;
    }
    function canFoundation(cards, f) {
        if (cards.length !== 1) return false;
        const top = foundations[f].at(-1), c = cards[0];
        return top ? top.s === c.s && rank(c.v) === rank(top.v) + 1 : c.v === 'A';
    }
    function tryMove(target) {
        const cards = pickup(); if (!cards.length) return false;
        const ok = target.to === 'found' ? canFoundation(cards, target.col) : canTableau(cards, target.col);
        if (!ok) return false;
        removeSelected();
        (target.to === 'found' ? foundations[target.col] : tableau[target.col]).push(...cards);
        selected = null; moves++;
        return true;
    }
    function autoFoundation(sel) {
        selected = sel;
        for (let f = 0; f < 4; f++) if (tryMove({ to: 'found', col: f })) return true;
        selected = null; return false;
    }

    // ── drag and drop (Polish B6): pick up a card or a stack and drop it ──
    let justDragged = false;
    function draggable(node, sel) {
        node.addEventListener('pointerdown', down => {
            if (down.button !== 0 || won) return;
            const start = { x: down.clientX, y: down.clientY };
            let ghost = null, sources = [];
            const move = e => {
                if (!ghost) {
                    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
                    selected = sel;
                    const cards = pickup();
                    if (!cards.length) { selected = null; return cleanup(); }
                    ghost = el('div', 'sol-ghost');
                    cards.forEach((card, k) => { const g = cardEl(card); g.style.top = k * FAN_UP + 'px'; ghost.appendChild(g); });
                    table.appendChild(ghost);
                    // dim the originals while they're "in the hand"
                    sources = sel.from === 'tab' ? [...node.parentElement.children].slice(sel.index + (node.parentElement.querySelector('.sol-slot') ? 1 : 0)) : [node];
                    sources.forEach(n => n.classList.add('is-lifted'));
                }
                const r = table.getBoundingClientRect();
                ghost.style.left = (e.clientX - r.left - W / 2) + 'px';
                ghost.style.top = (e.clientY - r.top - 12) + 'px';
            };
            const up = e => {
                if (ghost) {
                    justDragged = true; setTimeout(() => { justDragged = false; }, 0);
                    ghost.style.display = 'none';
                    const target = document.elementsFromPoint(e.clientX, e.clientY).map(n => n.closest?.('[data-drop]')).find(Boolean);
                    let moved = false;
                    if (target) { const [to, col] = target.dataset.drop.split(':'); moved = tryMove({ to, col: Number(col) }); }
                    if (!moved) selected = null;
                    render();
                }
                cleanup();
            };
            const cleanup = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); ghost?.remove(); sources.forEach(n => n.classList.remove('is-lifted')); };
            window.addEventListener('pointermove', move);
            window.addEventListener('pointerup', up);
        });
        // a drag ends with a click event on the card: ignore that one
        node.addEventListener('click', e => { if (justDragged) e.stopImmediatePropagation(); }, true);
    }

    // ── render ──
    function render() {
        table.innerHTML = '';
        const top = el('div', 'sol-top');
        // stock
        const st = stock.length ? cardEl({ face: false }) : slot('↺');
        st.classList.add('sol-stock');
        st.addEventListener('click', () => {
            selected = null;
            if (stock.length) { const c = stock.pop(); c.face = true; waste.push(c); }
            else { stock = waste.reverse().map(c => ({ ...c, face: false })); waste = []; }
            moves++; render();
        });
        top.appendChild(st);
        // waste
        const wTop = waste.at(-1);
        const wa = wTop ? cardEl(wTop, { from: 'waste', col: 0, index: 0 }) : slot('');
        if (wTop) {
            draggable(wa, { from: 'waste', col: 0, index: 0 });
            wa.addEventListener('click', e => { e.stopPropagation(); selected = selected?.from === 'waste' ? null : { from: 'waste', col: 0, index: 0 }; render(); });
            wa.addEventListener('dblclick', e => { e.stopPropagation(); autoFoundation({ from: 'waste', col: 0, index: 0 }); render(); });
        }
        top.appendChild(wa);
        top.appendChild(el('div', 'sol-gap'));
        // foundations
        foundations.forEach((pile, f) => {
            const t = pile.at(-1);
            const d = t ? cardEl(t, { from: 'found', col: f, index: pile.length - 1 }) : slot(SUITS[f]);
            d.dataset.drop = 'found:' + f;
            if (t) draggable(d, { from: 'found', col: f, index: pile.length - 1 });
            d.addEventListener('click', e => {
                e.stopPropagation();
                if (selected && tryMove({ to: 'found', col: f })) return render();
                if (t) selected = { from: 'found', col: f, index: pile.length - 1 };
                render();
            });
            top.appendChild(d);
        });
        table.appendChild(top);
        // tableau
        const row = el('div', 'sol-row');
        tableau.forEach((col, c) => {
            const colEl = el('div', 'sol-col');
            colEl.dataset.drop = 'tab:' + c;
            let y = 0;
            if (!col.length) {
                const s = slot(''); colEl.appendChild(s);
                s.addEventListener('click', e => { e.stopPropagation(); if (selected && tryMove({ to: 'tab', col: c })) render(); });
            }
            col.forEach((card, i) => {
                const d = cardEl(card, { from: 'tab', col: c, index: i });
                d.style.top = y + 'px';
                y += card.face ? FAN_UP : FAN_DOWN;
                d.addEventListener('click', e => {
                    e.stopPropagation();
                    if (!card.face) { if (i === col.length - 1) { card.face = true; moves++; render(); } return; }
                    if (selected && !(selected.from === 'tab' && selected.col === c) && tryMove({ to: 'tab', col: c })) return render();
                    selected = selected && selected.from === 'tab' && selected.col === c && selected.index === i ? null : { from: 'tab', col: c, index: i };
                    render();
                });
                d.addEventListener('dblclick', e => { e.stopPropagation(); if (card.face && i === col.length - 1) { autoFoundation({ from: 'tab', col: c, index: i }); render(); } });
                if (card.face) draggable(d, { from: 'tab', col: c, index: i });
                colEl.appendChild(d);
            });
            colEl.style.height = Math.max(H, y + H) + 'px';
            row.appendChild(colEl);
        });
        table.appendChild(row);
        status.textContent = `Moves: ${moves}`;
        if (!won && foundations.every(p => p.length === 13)) { won = true; status.textContent = `You won in ${moves} moves!`; startCascade(); }
    }
    table.addEventListener('click', () => { if (selected) { selected = null; render(); } });

    // ── the cascade ──
    let cascade = null;
    function startCascade() {
        const cv = document.createElement('canvas'); cv.className = 'sol-cascade';
        table.appendChild(cv);
        const w = cv.width = table.clientWidth, h = cv.height = table.clientHeight, g = cv.getContext('2d');
        const order = []; for (let r = 12; r >= 0; r--) for (let f = 0; f < 4; f++) order.push({ card: foundations[f][r], f });
        let current = null, raf = 0, stopped = false;
        const xs = [w - 4 * (W + 4), w - 3 * (W + 4), w - 2 * (W + 4), w - (W + 4)];
        const drawCard = (card, x, y) => {
            g.fillStyle = '#fff'; g.strokeStyle = '#777'; g.lineWidth = 1;
            g.fillRect(x, y, W, H); g.strokeRect(x + .5, y + .5, W - 1, H - 1);
            g.fillStyle = isRed(card.s) ? '#cc0000' : '#000'; g.font = 'bold 10px Arial';
            g.fillText(card.v, x + 3, y + 11); g.fillText(card.s, x + 3, y + 22);
            g.font = '16px Arial'; g.fillText(card.s, x + W / 2 - 6, y + H / 2 + 8);
        };
        const next = () => {
            const n = order.shift(); if (!n) return null;
            return { ...n, x: xs[n.f], y: 6, vx: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 4), vy: -Math.random() * 6 };
        };
        current = next();
        const step = () => {
            if (stopped) return;
            raf = requestAnimationFrame(step);
            for (let k = 0; k < 2 && current; k++) {
                current.vy += 0.6; current.x += current.vx; current.y += current.vy;
                if (current.y > h - H) { current.y = h - H; current.vy *= -0.78; }
                drawCard(current.card, current.x, current.y);
                if (current.x < -W || current.x > w) current = next();
            }
            if (!current) { stopped = true; }
        };
        step();
        cv.addEventListener('click', e => { e.stopPropagation(); deal(); });
        playUISound('notify');
        cascade = { stop() { stopped = true; cancelAnimationFrame(raf); cv.remove(); } };
    }

    const winObj = createWindow({ id: 'solitaire', title: 'Solitaire', width: 330, height: 440, iconType: 'solitaire', content: wrap });
    deal();
    // debug panel / tests: finish the game instantly to see the cascade
    winObj._finish = () => { foundations = SUITS.map(s => VALS.map(v => ({ s, v, face: true }))); tableau = tableau.map(() => []); stock = []; waste = []; selected = null; render(); };
    return winObj;
}
