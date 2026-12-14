/**
 * KnoxiaOS — apps/internet-explorer.js
 * Internet Explorer and the knoxia:// internal pages.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

const IE_HOME = 'http://home.knoxia/';
const IE_FAVORITES_KEY = 'knoxiaos_ie_favorites';
const IE_HISTORY_KEY = 'knoxiaos_ie_history';

function openInternetExplorer(startUrl = IE_HOME) {
    const existing = windows.find(windowState => windowState.id === 'internet_explorer');
    if (existing) {
        if (existing.minimized) restoreWindow('internet_explorer');
        else focusWindow('internet_explorer');
        if (startUrl && existing.navigate) existing.navigate(startUrl);
        return existing;
    }

    let winObj = null;
    let currentUrl = '';
    let history = [];
    let historyIndex = -1;
    let activeFrame = null;
    let favorites = [];
    try {
        favorites = JSON.parse(localStorage.getItem(IE_FAVORITES_KEY) || '[]');
        if (!Array.isArray(favorites)) favorites = [];
    } catch (error) { favorites = []; }
    if (!favorites.length) favorites = [IE_HOME, 'http://archive.knoxia/'];

    const shell = el('div', 'ie-shell');
    const menubar = el('div', 'xp-menubar ie-menubar');
    ['File', 'Edit', 'View', 'Favorites', 'Tools', 'Help'].forEach(label => {
        const item = el('span', 'xp-menubar-item'); item.textContent = label; menubar.appendChild(item);
    });

    const toolbar = el('div', 'ie-toolbar');
    const makeButton = (className, symbol, label) => {
        const button = el('button', `ie-tool-button ${className}`);
        const glyph = el('span', 'ie-tool-glyph'); glyph.textContent = symbol;
        const text = el('span', 'ie-tool-label'); text.textContent = label;
        button.append(glyph, text);
        return button;
    };
    const backButton = makeButton('ie-back', '←', 'Back');
    const forwardButton = makeButton('ie-forward', '→', 'Forward');
    const stopButton = makeButton('ie-stop', '×', 'Stop');
    const refreshButton = makeButton('ie-refresh', '↻', 'Refresh');
    const homeButton = makeButton('ie-home', '⌂', 'Home');
    const searchButton = makeButton('ie-search', '⌕', 'Search');
    const favoritesButton = makeButton('ie-favorites', '★', 'Favorites');
    const brand = el('div', 'ie-brand'); brand.appendChild(makeXPIcon('internet', 30));
    toolbar.append(backButton, forwardButton, el('span', 'ie-toolbar-separator'), stopButton, refreshButton, homeButton, el('span', 'ie-toolbar-separator'), searchButton, favoritesButton, brand);

    const addressBar = el('div', 'ie-address-bar');
    const addressLabel = el('span', 'ie-address-label'); addressLabel.textContent = 'Address';
    const addressIcon = makeXPIcon('internet', 16);
    const addressInput = el('input', 'ie-address-input'); addressInput.setAttribute('aria-label', 'Address');
    const goButton = el('button', 'ie-go-button'); goButton.textContent = 'Go';
    addressBar.append(addressLabel, addressIcon, addressInput, goButton);

    const linksBar = el('div', 'ie-links-bar');
    const linksLabel = el('span', 'ie-links-label'); linksLabel.textContent = 'Links';
    const homeLink = el('button', 'ie-link-button'); homeLink.textContent = 'Knoxia Home';
    const archiveLink = el('button', 'ie-link-button'); archiveLink.textContent = 'Archive Directory';
    linksBar.append(linksLabel, homeLink, archiveLink);

    const viewport = el('div', 'ie-viewport');
    const favoritesPanel = el('aside', 'ie-favorites-panel');
    const favoritesHeader = el('div', 'ie-panel-header'); favoritesHeader.textContent = 'Favorites';
    const addFavorite = el('button', 'ie-add-favorite'); addFavorite.textContent = 'Add current page';
    const favoritesList = el('div', 'ie-favorites-list');
    const historyHeader = el('div', 'ie-panel-header ie-history-header'); historyHeader.textContent = 'History';
    const historyList = el('div', 'ie-history-list');
    favoritesPanel.append(favoritesHeader, addFavorite, favoritesList, historyHeader, historyList);
    const content = el('div', 'ie-content');
    viewport.append(favoritesPanel, content);

    const statusBar = el('div', 'xp-statusbar ie-statusbar');
    const statusText = el('div', 'xp-statusbar-panel ie-status-text'); statusText.textContent = 'Done';
    const zoneText = el('div', 'xp-statusbar-panel ie-zone-text'); zoneText.textContent = 'Internet';
    statusBar.append(statusText, zoneText);
    shell.append(menubar, toolbar, addressBar, linksBar, viewport, statusBar);

    function normalizeUrl(value) {
        const raw = String(value || '').trim();
        if (!raw) return IE_HOME;
        if (/^knoxia:\/\//i.test(raw)) return raw.toLowerCase();
        if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
            if (/\s/.test(raw) || !raw.includes('.')) return `https://www.google.com/search?q=${encodeURIComponent(raw)}`;
            return `http://${raw}`;
        }
        try {
            const parsed = new URL(raw);
            if (!['http:', 'https:'].includes(parsed.protocol)) return IE_HOME;
            return parsed.href;
        } catch (error) { return IE_HOME; }
    }

    function getInternalPage(url) {
        let host = '';
        let path = '/';
        if (url.startsWith('knoxia://')) {
            const rest = url.slice('knoxia://'.length).replace(/^\/+/, '');
            const slash = rest.indexOf('/');
            host = slash < 0 ? rest : rest.slice(0, slash);
            path = slash < 0 ? '/' : rest.slice(slash);
        } else {
            try { const parsed = new URL(url); host = parsed.hostname.toLowerCase(); path = parsed.pathname; }
            catch (error) { return null; }
        }
        const aliases = { home:'home.knoxia', archive:'archive.knoxia', ghost:'ghost.knoxia', signal:'signal.knoxia' };
        host = aliases[host] || host;
        // Story pages and edits (story/acts12.js): changing homepage, session.knoxia.
        if (typeof storyInternalPage === 'function') {
            const storyPage = storyInternalPage(host, path, buildBasePage);
            if (storyPage) return storyPage;
        }
        return buildBasePage(host);
    }
    function buildBasePage(host) {
        const recoveredSignal = readCachedFlag(RECOVERED_SIGNAL_CACHE_KEY);
        const recoveredFragment = readCachedFlag(RECOVERED_FRAGMENT_CACHE_KEY);
        if (host === 'home.knoxia') return {
            title:'Knoxia Today', zone:'Local intranet',
            html:`<div class="knoxnet-page knoxnet-home">
                <header class="knoxnet-masthead"><div class="knoxnet-logo">KNOXIA<span>today</span></div><div class="knoxnet-date">PERSONAL WEB SERVICE · ONLINE</div></header>
                <nav class="knoxnet-nav"><a data-ie-href="http://home.knoxia/">Home</a><a data-ie-href="http://archive.knoxia/">Directory</a><a data-ie-href="http://signal.knoxia/">Signal Status</a></nav>
                <div class="knoxnet-columns"><main>
                    <section class="knoxnet-lead"><div class="knoxnet-kicker">WELCOME BACK, RAMSEY</div><h1>Your digital world is still here.</h1><p>Music, unfinished files, cached conversations, and pages preserved by KnoxiaOS.</p><button data-ie-href="http://archive.knoxia/">Browse the archive directory →</button></section>
                    <section class="knoxnet-news"><h2>Today on Knoxia</h2><article><b>2 demos located</b><span>My Music has been indexed successfully.</span></article><article><b>${recoveredSignal ? 'Recovered signal available' : 'Receiver awaiting signal'}</b><span>${recoveredSignal ? 'A decoded recording is present on this machine.' : 'Undock to search beyond the monitor.'}</span></article></section>
                </main><aside><div class="knoxnet-module"><h3>QUICK LINKS</h3><a data-ie-href="http://archive.knoxia/">Archive Directory</a><a data-ie-href="http://signal.knoxia/">Receiver Status</a><a data-ie-href="https://www.google.com/">Search the Web</a></div><div class="knoxnet-counter">VISITOR<br><strong>000004</strong></div></aside></div>
            </div>`,
        };
        if (host === 'archive.knoxia') return {
            title:'Knoxia Web Directory', zone:'Local intranet',
            html:`<div class="knoxnet-page knoxnet-directory">
                <header><div class="directory-logo">KNOXIA WEB DIRECTORY</div><div>Last indexed: 08/01/2026 21:04</div></header>
                <div class="directory-search"><input value="signal"><button>Search</button></div>
                <h1>Personal pages stored on this computer</h1>
                <div class="directory-entry"><a data-ie-href="http://home.knoxia/">Knoxia Today</a><p>The default home service for KnoxiaOS.</p><small>home.knoxia — cached locally</small></div>
                <div class="directory-entry"><a data-ie-href="http://signal.knoxia/">KNOX-01 Receiver Status</a><p>Connection diagnostics for the external signal relay.</p><small>signal.knoxia — ${recoveredSignal ? '1 decoded transmission' : 'no transmissions found'}</small></div>
                <div class="directory-entry directory-corrupt"><span>UNLISTED PAGE</span><p>One address was removed from the index. A copy may remain in My Documents.</p><small>[ index record damaged ]</small></div>
                <footer>These pages exist only inside KnoxiaOS. External DNS lookup will fail.</footer>
            </div>`,
        };
        if (host === 'signal.knoxia') return {
            title:'KNOX-01 Receiver', zone:'Local intranet',
            html:`<div class="knoxnet-page signal-page ${recoveredSignal ? 'is-recovered' : ''}"><div class="signal-terminal">
                <div class="signal-terminal-title">KNOX-01 REMOTE RECEIVER // WEB STATUS</div>
                <pre>LINK ............ ${recoveredSignal ? 'ESTABLISHED' : 'NO CARRIER'}\nPACKETS ......... ${recoveredSignal ? 'RECOVERED' : '0'}\nAUDIO BUFFER .... ${readCachedFlag(RECOVERED_TRACK_CACHE_KEY) ? 'ADDED TO LIBRARY' : recoveredSignal ? 'DECODE READY' : 'EMPTY'}\nDISPLAY BUFFER .. ${recoveredFragment ? 'RECOVERED' : 'NOT FOUND'}</pre>
                <p>${recoveredSignal ? 'The receiver remembers a transmission recovered outside KnoxiaOS.' : 'No signal has been recovered. The receiver cannot be reached from inside the monitor.'}</p>
                ${recoveredFragment ? '<a data-ie-href="http://ghost.knoxia/">open orphaned display service</a>' : '<span class="signal-cursor">_</span>'}
            </div></div>`,
        };
        if (host === 'ghost.knoxia') return {
            title:recoveredFragment ? 'Orphaned Display Service' : 'The page cannot be displayed', zone:'Unknown zone',
            html:recoveredFragment ? `<div class="knoxnet-page ghost-page"><div class="ghost-window"><div class="ghost-title">ORPHANED DISPLAY BUFFER</div><h1>BLISS AT NIGHT</h1><p>Recovered memory does not disappear. It changes where the machine dreams.</p><div class="ghost-stars"></div><small>cache source: fragment_02 // status: persistent</small></div></div>` : `<div class="ie-error-page"><div class="ie-error-icon">!</div><div><h1>The page cannot be displayed</h1><p>The address exists, but this machine does not currently remember it.</p><hr><p>Try recovering additional data outside KnoxiaOS, then refresh this page.</p><b>Cannot find server or DNS Error</b></div></div>`,
        };
        if (host.endsWith('.knoxia')) return {
            title:'The page cannot be found', zone:'Local intranet',
            html:`<div class="ie-error-page"><div class="ie-error-icon">!</div><div><h1>The page cannot be found</h1><p>HTTP 404 - File not found</p><hr><p>The requested Knoxia service is not present in this archive.</p></div></div>`,
        };
        return null;
    }

    function pageLabel(url) {
        const internal = getInternalPage(url);
        if (internal) return internal.title;
        try { return new URL(url).hostname; } catch (error) { return url; }
    }

    function saveVisited(url) {
        try {
            const stored = JSON.parse(localStorage.getItem(IE_HISTORY_KEY) || '[]');
            const next = [url, ...(Array.isArray(stored) ? stored : []).filter(item => item !== url)].slice(0, 20);
            localStorage.setItem(IE_HISTORY_KEY, JSON.stringify(next));
        } catch (error) {}
    }

    function updateWindowTitle(title) {
        if (!winObj) return;
        const fullTitle = `${title} - Microsoft Internet Explorer`;
        winObj.title = fullTitle;
        winObj.el.querySelector('.xp-titlebar-title').textContent = fullTitle;
        updateTaskbar();
    }

    function renderSidePanel() {
        favoritesList.innerHTML = '';
        favorites.forEach(url => {
            const row = el('button', 'ie-panel-link'); row.textContent = pageLabel(url);
            row.title = url; row.addEventListener('click', () => navigate(url)); favoritesList.appendChild(row);
        });
        historyList.innerHTML = '';
        let stored = [];
        try { stored = JSON.parse(localStorage.getItem(IE_HISTORY_KEY) || '[]'); } catch (error) {}
        (Array.isArray(stored) ? stored : []).slice(0, 8).forEach(url => {
            const row = el('button', 'ie-panel-link'); row.textContent = pageLabel(url);
            row.title = url; row.addEventListener('click', () => navigate(url)); historyList.appendChild(row);
        });
        addFavorite.textContent = favorites.includes(currentUrl) ? 'Remove current page' : 'Add current page';
    }

    function renderExternal(url) {
        content.innerHTML = '';
        const notice = el('div', 'ie-external-notice');
        const noticeText = el('span'); noticeText.textContent = 'Some websites block display inside KnoxiaOS.';
        const externalButton = el('button'); externalButton.textContent = 'Open in external browser';
        externalButton.addEventListener('click', () => window.open(url, '_blank', 'noopener,noreferrer'));
        notice.append(noticeText, externalButton);
        activeFrame = el('iframe', 'ie-web-frame');
        activeFrame.title = pageLabel(url);
        activeFrame.setAttribute('sandbox', 'allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts');
        activeFrame.referrerPolicy = 'no-referrer';
        activeFrame.addEventListener('load', () => { statusText.textContent = 'Done'; content.classList.remove('is-working'); });
        content.classList.add('is-working'); // polish round 4 (U6): working cursor until the page loads
        activeFrame.src = url;
        content.append(notice, activeFrame);
        statusText.textContent = `Opening page ${url}...`;
        zoneText.textContent = 'Internet';
        updateWindowTitle(pageLabel(url));
    }

    function renderInternal(url, page) {
        activeFrame = null;
        content.classList.remove('is-working');
        content.innerHTML = page.html;
        statusText.textContent = 'Done';
        zoneText.textContent = page.zone;
        updateWindowTitle(page.title);
    }

    function navigate(value, push = true) {
        const normalized = normalizeUrl(value);
        currentUrl = normalized;
        addressInput.value = normalized;
        if (push) {
            history = history.slice(0, historyIndex + 1);
            if (history[history.length - 1] !== normalized) history.push(normalized);
            historyIndex = history.length - 1;
        }
        backButton.disabled = historyIndex <= 0;
        forwardButton.disabled = historyIndex >= history.length - 1;
        const internalPage = getInternalPage(normalized);
        if (internalPage) renderInternal(normalized, internalPage);
        else renderExternal(normalized);
        saveVisited(normalized);
        renderSidePanel();
        return normalized;
    }

    backButton.addEventListener('click', () => { if (historyIndex > 0) { historyIndex--; navigate(history[historyIndex], false); } });
    forwardButton.addEventListener('click', () => { if (historyIndex < history.length - 1) { historyIndex++; navigate(history[historyIndex], false); } });
    stopButton.addEventListener('click', () => { if (activeFrame) activeFrame.src = 'about:blank'; statusText.textContent = 'Stopped'; });
    refreshButton.addEventListener('click', () => navigate(currentUrl, false));
    homeButton.addEventListener('click', () => navigate(IE_HOME));
    homeLink.addEventListener('click', () => navigate(IE_HOME));
    archiveLink.addEventListener('click', () => navigate('http://archive.knoxia/'));
    searchButton.addEventListener('click', () => { addressInput.value = ''; addressInput.placeholder = 'Search the Web'; addressInput.focus(); });
    favoritesButton.addEventListener('click', () => { favoritesPanel.classList.toggle('open'); renderSidePanel(); });
    addFavorite.addEventListener('click', () => {
        if (!currentUrl) return;
        favorites = favorites.includes(currentUrl) ? favorites.filter(url => url !== currentUrl) : [...favorites, currentUrl];
        try { localStorage.setItem(IE_FAVORITES_KEY, JSON.stringify(favorites)); } catch (error) {}
        renderSidePanel();
    });
    const navigateAddress = () => navigate(addressInput.value);
    goButton.addEventListener('click', navigateAddress);
    addressInput.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); navigateAddress(); } });
    content.addEventListener('click', event => {
        const directorySearch = event.target.closest('.directory-search button');
        if (directorySearch) {
            const query = content.querySelector('.directory-search input')?.value.trim().toLowerCase() || '';
            let visible = 0;
            content.querySelectorAll('.directory-entry').forEach(entry => {
                const matches = !query || query.split(/[\s,]+/).filter(Boolean).some(term => entry.textContent.toLowerCase().includes(term));
                entry.hidden = !matches;
                if (matches) visible++;
            });
            statusText.textContent = `${visible} result${visible === 1 ? '' : 's'} found`;
            return;
        }
        const link = event.target.closest('[data-ie-href]');
        if (!link) return;
        event.preventDefault();
        navigate(link.dataset.ieHref);
    });

    winObj = createWindow({
        id:'internet_explorer', title:'Microsoft Internet Explorer', width:780, height:540,
        iconType:'internet', content:shell, resizable:true,
    });
    winObj.navigate = navigate;
    // apps/dialup.js: the first time in a visit, dial up KNOX-NET before the page loads
    const firstPage = startUrl || IE_HOME;
    if (!(typeof dialUpConnect === 'function' && dialUpConnect(() => { if (winObj.el.isConnected) navigate(firstPage); }))) navigate(firstPage);
    return winObj;
}
