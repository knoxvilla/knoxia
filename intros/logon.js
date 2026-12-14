/**
 * KnoxiaOS — intros/logon.js
 * The XP-style Welcome (logon) screen and the progressive "remote painting"
 * reveal, shared by the Remote session and K-Bit hijack intros.
 *
 *   IntroKit.welcomeScreen(parent, { users, caption }) → element
 *     users: [{ id, name, note, avatar: 'admin'|'guest'|'kbit'|'knox', avatarImg?, disabled }]
 *     caption: text under the logo ("To begin, click your user name")
 *   IntroKit.welcomeStatus(screen, text) → swaps the right side for "Welcome" + status
 *   IntroKit.paintIn(node, ms) → covers the desktop with tiles that fill in band by
 *     band at low quality, then sharpen, like a remote desktop over a slow line
 */
'use strict';

IntroKit.welcomeScreen = function (parent, { users = [], caption = 'To begin, click your user name' } = {}) {
    const screen = document.createElement('div');
    screen.className = 'kx-welcome';
    screen.innerHTML = `
        <div class="kx-wl-top"></div>
        <div class="kx-wl-mid">
            <div class="kx-wl-left">
                <div class="kx-wl-brand"><img src="./brand/knoxiaos-mark.svg" alt=""><b>Knoxia</b><i>OS</i></div>
                <div class="kx-wl-caption"></div>
            </div>
            <div class="kx-wl-divider"></div>
            <div class="kx-wl-right"><div class="kx-wl-users"></div></div>
        </div>
        <div class="kx-wl-bottom"><div class="kx-wl-power"><span></span>Turn off computer</div><div class="kx-wl-hint">After you log on, you can add or change accounts.</div></div>`;
    screen.querySelector('.kx-wl-caption').textContent = caption;
    const list = screen.querySelector('.kx-wl-users');
    users.forEach(user => {
        const tile = document.createElement('div');
        tile.className = 'kx-wl-user' + (user.disabled ? ' is-disabled' : '');
        tile.dataset.user = user.id;
        tile.innerHTML = `<div class="kx-wl-avatar kx-av-${user.avatar}"></div><div class="kx-wl-name"><b></b><small></small></div>`;
        if (user.avatarImg) { // Nibblo: the visitor's own pet as the picture
            const av = tile.querySelector('.kx-wl-avatar');
            av.classList.add('kx-av-img');
            av.style.backgroundImage = `url("${user.avatarImg}")`;
        }
        tile.querySelector('b').textContent = user.name;
        tile.querySelector('small').textContent = user.note || '';
        list.appendChild(tile);
    });
    parent.appendChild(screen);
    return screen;
};

IntroKit.welcomeStatus = function (screen, status) {
    const right = screen.querySelector('.kx-wl-right');
    screen.querySelector('.kx-wl-caption').textContent = '';
    right.innerHTML = '<div class="kx-wl-welcome">welcome</div><div class="kx-wl-status"></div>';
    right.querySelector('.kx-wl-status').textContent = status;
    screen.classList.add('is-welcome');
};

IntroKit.paintIn = function (node, ms = 2200) {
    // Tiles start as solid "not yet received" blocks, fill in band by band with a
    // blurred, low-colour look, then sharpen in a scattered second pass.
    return new Promise(resolve => {
        const grid = document.createElement('div'); grid.className = 'kx-paint';
        const size = window.innerWidth < 700 ? 48 : 64;
        const cols = Math.ceil(window.innerWidth / size), rows = Math.ceil(window.innerHeight / size);
        grid.style.gridTemplateColumns = `repeat(${cols}, ${size}px)`;
        grid.style.gridAutoRows = `${size}px`;
        const tiles = [];
        for (let i = 0; i < cols * rows; i++) { const t = document.createElement('i'); grid.appendChild(t); tiles.push(t); }
        node.appendChild(grid);
        const total = ms * IntroKit.speed(), firstPass = total * 0.62;
        // pass 1: rows top to bottom, with a little jitter inside each band
        tiles.forEach((tile, i) => {
            const row = Math.floor(i / cols), col = i % cols;
            const at = (row / rows) * firstPass * 0.9 + Math.random() * firstPass * 0.12 + (col % 3) * 8;
            setTimeout(() => tile.classList.add('is-low'), at);
        });
        // pass 2: sharpen in random order
        const order = tiles.map((tile, i) => i).sort(() => Math.random() - 0.5);
        order.forEach((index, n) => setTimeout(() => tiles[index].classList.add('is-sharp'), firstPass + (n / order.length) * (total - firstPass)));
        setTimeout(() => { grid.remove(); resolve(); }, total + 80);
        IntroKit.noise(total * 0.6, { volume: 0.008, freq: 3000, q: 0.5 });
    });
};
