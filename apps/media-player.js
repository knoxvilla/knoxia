/**
 * KnoxiaOS — apps/media-player.js
 * Knoxia Media Player and the Now Playing toast.
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

function openMusicPlayer() {
    const existing = windows.find(windowState => windowState.id === 'music_player');
    if (existing) {
        if (existing.minimized) restoreWindow('music_player');
        else focusWindow('music_player');
        return existing;
    }

    let selectedTrackIndex = currentTrack;
    let activeView = readSetting('player_view', 'now');
    if (!['now', 'library', 'playlists', 'visualizer'].includes(activeView)) activeView = 'now';
    let libraryFilter = 'all';
    let playlistView = 'all';
    let visualizerMode = readSetting('player_visualizer', 'spectrum');
    if (!['spectrum', 'scope', 'waterfall'].includes(visualizerMode)) visualizerMode = 'spectrum';

    const shell = el('div', 'wmp9-shell');
    const menubar = el('div', 'xp-menubar wmp9-menubar');
    ['File', 'View', 'Play', 'Tools', 'Help'].forEach(label => {
        const item = el('span', 'xp-menubar-item'); item.textContent = label; menubar.appendChild(item);
    });

    const top = el('div', 'wmp9-top');
    const brand = el('div', 'wmp9-brand');
    const brandIcon = makeXPIcon('wmp', 27);
    const brandCopy = el('div');
    const brandName = el('div', 'wmp9-brand-name'); brandName.textContent = 'KNOXIA MEDIA PLAYER';
    const brandVersion = el('div', 'wmp9-brand-version'); brandVersion.textContent = 'PERSONAL ARCHIVE // SERIES 9';
    brandCopy.append(brandName, brandVersion); brand.append(brandIcon, brandCopy);
    const tabs = el('div', 'wmp9-tabs');
    const tabDefs = [['now','Now Playing'],['library','Library'],['playlists','Playlists'],['visualizer','Visualizer']];
    const tabButtons = new Map();
    tabDefs.forEach(([id, label]) => {
        const button = el('button', 'wmp9-tab'); button.dataset.view = id; button.textContent = label;
        tabs.appendChild(button); tabButtons.set(id, button);
    });
    top.append(brand, tabs);

    const main = el('div', 'wmp9-main');
    const sidebar = el('aside', 'wmp9-sidebar');
    const sidebarTitle = el('div', 'wmp9-sidebar-title'); sidebarTitle.textContent = 'TASKS';
    sidebar.appendChild(sidebarTitle);
    const sidebarButtons = new Map();
    tabDefs.forEach(([id, label]) => {
        const button = el('button', 'wmp9-side-button');
        const marker = el('span', 'wmp9-side-marker'); marker.textContent = id === 'now' ? '▶' : id === 'library' ? '▦' : id === 'playlists' ? '≡' : '▥';
        button.append(marker, document.createTextNode(label)); button.dataset.view = id;
        sidebar.appendChild(button); sidebarButtons.set(id, button);
    });
    const libraryTitle = el('div', 'wmp9-sidebar-title wmp9-library-title'); libraryTitle.textContent = 'MY LIBRARY';
    sidebar.appendChild(libraryTitle);
    const categoryButtons = new Map();
    [['all','All Music'],['demos','Demos'],['recovered','Recovered Recordings']].forEach(([id, label]) => {
        const button = el('button', 'wmp9-category-button'); button.dataset.filter = id;
        const text = el('span'); text.textContent = label;
        const count = el('b'); count.textContent = '0';
        button.append(text, count); sidebar.appendChild(button); categoryButtons.set(id, button);
    });
    const archiveState = el('div', 'wmp9-archive-state');
    archiveState.innerHTML = '<span>LIBRARY STATUS</span><b>LOCAL</b><small>Files indexed from My Music</small>';
    sidebar.appendChild(archiveState);

    const content = el('div', 'wmp9-content');
    const panes = new Map();
    const makePane = (id, className = '') => {
        const pane = el('section', `wmp9-pane ${className}`.trim()); pane.dataset.pane = id; panes.set(id, pane); content.appendChild(pane); return pane;
    };

    const nowPane = makePane('now', 'wmp9-now-pane');
    const nowLayout = el('div', 'wmp9-now-layout');
    const artworkFrame = el('div', 'wmp9-artwork-frame');
    const artwork = el('img', 'wmp9-artwork'); artwork.src = './music/covermain.jpg'; artwork.alt = '';
    const artworkShine = el('div', 'wmp9-artwork-shine');
    const recoveredStamp = el('div', 'wmp9-recovered-stamp'); recoveredStamp.textContent = 'RECOVERED SIGNAL';
    artworkFrame.append(artwork, artworkShine, recoveredStamp);
    const nowCopy = el('div', 'wmp9-now-copy');
    const nowEyebrow = el('div', 'wmp9-now-eyebrow'); nowEyebrow.textContent = 'NOW PLAYING';
    const nowTitle = el('div', 'wmp9-now-title');
    const nowArtist = el('div', 'wmp9-now-artist'); nowArtist.textContent = 'Ramsey Knox';
    const nowMeta = el('div', 'wmp9-now-meta');
    const nowDescription = el('div', 'wmp9-now-description'); nowDescription.textContent = 'Stored locally in the KnoxiaOS personal archive.';
    nowCopy.append(nowEyebrow, nowTitle, nowArtist, nowMeta, nowDescription);
    nowLayout.append(artworkFrame, nowCopy);
    const nowVizHost = el('div', 'wmp9-now-viz-host');
    nowPane.append(nowLayout, nowVizHost);

    const libraryPane = makePane('library', 'wmp9-library-pane');
    const libraryToolbar = el('div', 'wmp9-library-toolbar');
    const libraryHeadingWrap = el('div');
    const libraryHeading = el('div', 'wmp9-pane-heading'); libraryHeading.textContent = 'Music Library';
    const librarySummary = el('div', 'wmp9-pane-summary');
    libraryHeadingWrap.append(libraryHeading, librarySummary);
    const searchInput = el('input', 'wmp9-search'); searchInput.placeholder = 'Search library'; searchInput.setAttribute('aria-label', 'Search music library');
    libraryToolbar.append(libraryHeadingWrap, searchInput);
    const libraryTable = el('div', 'wmp9-library-table');
    const libraryHeader = el('div', 'wmp9-library-header');
    ['#','Title','Artist','Collection','Year'].forEach(label => { const cell = el('span'); cell.textContent = label; libraryHeader.appendChild(cell); });
    const libraryRows = el('div', 'wmp9-library-rows');
    libraryTable.append(libraryHeader, libraryRows); libraryPane.append(libraryToolbar, libraryTable);

    const playlistsPane = makePane('playlists', 'wmp9-playlists-pane');
    const playlistSidebar = el('div', 'wmp9-playlist-selector');
    const playlistSidebarTitle = el('div', 'wmp9-pane-heading'); playlistSidebarTitle.textContent = 'Playlists'; playlistSidebar.appendChild(playlistSidebarTitle);
    const playlistButtons = new Map();
    [['all','All Music'],['after-hours','after hours'],['recovered','recovered favorites']].forEach(([id, label]) => {
        const button = el('button', 'wmp9-playlist-button'); button.dataset.playlist = id;
        const icon = el('span'); icon.textContent = '♫';
        const copy = el('span'); copy.textContent = label;
        button.append(icon, copy); playlistSidebar.appendChild(button); playlistButtons.set(id, button);
    });
    const playlistContent = el('div', 'wmp9-playlist-content');
    const playlistHeading = el('div', 'wmp9-pane-heading');
    const playlistSummary = el('div', 'wmp9-pane-summary');
    const playlistRows = el('div', 'wmp9-playlist-rows');
    playlistContent.append(playlistHeading, playlistSummary, playlistRows);
    playlistsPane.append(playlistSidebar, playlistContent);

    const visualizerPane = makePane('visualizer', 'wmp9-visualizer-pane');
    const visualizerHeader = el('div', 'wmp9-visualizer-header');
    const visualizerHeading = el('div', 'wmp9-pane-heading'); visualizerHeading.textContent = 'Visualization';
    const visualizerModeButton = el('button', 'wmp9-mode-button');
    visualizerHeader.append(visualizerHeading, visualizerModeButton);
    const fullVizHost = el('div', 'wmp9-full-viz-host');
    const vizReadout = el('div', 'wmp9-viz-readout'); vizReadout.textContent = 'KNOXIA SPECTRUM ANALYZER // 32 BAND';
    visualizerPane.append(visualizerHeader, fullVizHost, vizReadout);

    const vizCanvas = document.createElement('canvas'); vizCanvas.className = 'wmp9-viz-canvas';
    nowVizHost.appendChild(vizCanvas);
    main.append(sidebar, content);

    const transport = el('div', 'wmp9-transport');
    const transportLeft = el('div', 'wmp9-transport-left');
    const prevButton = el('button', 'wmp9-round-button wmp9-small-button'); prevButton.textContent = '◀|'; prevButton.title = 'Previous';
    const playButton = el('button', 'wmp9-round-button wmp9-play-button'); playButton.textContent = '▶'; playButton.title = 'Play';
    const stopButton = el('button', 'wmp9-round-button wmp9-small-button'); stopButton.textContent = '■'; stopButton.title = 'Stop';
    const nextButton = el('button', 'wmp9-round-button wmp9-small-button'); nextButton.textContent = '|▶'; nextButton.title = 'Next';
    transportLeft.append(prevButton, playButton, stopButton, nextButton);
    const transportCenter = el('div', 'wmp9-transport-center');
    const transportStatus = el('div', 'wmp9-transport-status');
    const statusLabel = el('span'); statusLabel.textContent = 'Stopped';
    const statusTime = el('span'); statusTime.textContent = '0:00 / 0:00';
    transportStatus.append(statusLabel, statusTime);
    const seekInput = document.createElement('input'); seekInput.type = 'range'; seekInput.min = '0'; seekInput.max = '1000'; seekInput.value = '0'; seekInput.className = 'wmp9-range wmp9-seek-range'; seekInput.setAttribute('aria-label', 'Seek');
    transportCenter.append(transportStatus, seekInput);
    const transportRight = el('div', 'wmp9-transport-right');
    const shuffleButton = el('button', 'wmp9-mode-toggle'); shuffleButton.textContent = '⇄'; shuffleButton.title = 'Shuffle';
    const repeatButton = el('button', 'wmp9-mode-toggle'); repeatButton.textContent = '↻'; repeatButton.title = 'Repeat';
    const volumeIcon = el('span', 'wmp9-volume-icon'); volumeIcon.textContent = '♪';
    const volumeInput = document.createElement('input'); volumeInput.type = 'range'; volumeInput.min = '0'; volumeInput.max = '100'; volumeInput.value = String(Math.round(playerVolume * 100)); volumeInput.className = 'wmp9-range wmp9-volume-range'; volumeInput.setAttribute('aria-label', 'Volume');
    transportRight.append(shuffleButton, repeatButton, volumeIcon, volumeInput);
    transport.append(transportLeft, transportCenter, transportRight);
    shell.append(menubar, top, main, transport);

    function isRecoveredTrack(track) { return track?.url === RECOVERED_TRACK.url || /recovered/i.test(track?.collection || ''); }
    function trackCollection(track) { return isRecoveredTrack(track) ? 'Recovered Recordings' : (track?.collection || 'Demos'); }
    function trackYear(track) { return track?.year || track?.label?.match(/20\d{2}/)?.[0] || (isRecoveredTrack(track) ? '2024' : '2025'); }
    function filteredTracks(filter = libraryFilter) {
        return playlist.map((track, index) => ({ track, index })).filter(({ track }) => {
            if (filter === 'demos') return !isRecoveredTrack(track);
            if (filter === 'recovered') return isRecoveredTrack(track);
            return true;
        });
    }
    function playlistTracks(id = playlistView) {
        if (id === 'after-hours') return filteredTracks('demos');
        if (id === 'recovered') return filteredTracks('recovered');
        return filteredTracks('all');
    }
    function selectTrack(index, play = false) {
        selectedTrackIndex = index;
        renderLibrary(); renderPlaylist();
        if (play) { loadTrack(index); selectedTrackIndex = currentTrack; playTrack(true); }
    }
    function makeTrackRow(entry, className, number) {
        const { track, index } = entry;
        const row = el('div', className); row.tabIndex = 0; row.dataset.trackIndex = String(index);
        const num = el('span'); num.textContent = String(number).padStart(2, '0');
        const title = el('span', 'wmp9-row-title'); title.textContent = track.label;
        if (isRecoveredTrack(track)) { const badge = el('b', 'wmp9-track-badge'); badge.textContent = 'RECOVERED'; title.appendChild(badge); }
        const artist = el('span'); artist.textContent = 'Ramsey Knox';
        const collection = el('span'); collection.textContent = trackCollection(track);
        const year = el('span'); year.textContent = trackYear(track);
        row.append(num, title, artist, collection, year);
        row.classList.toggle('selected', index === selectedTrackIndex);
        row.classList.toggle('playing', index === currentTrack && audio && !audio.paused);
        row.addEventListener('click', () => selectTrack(index));
        row.addEventListener('dblclick', () => selectTrack(index, true));
        row.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); selectTrack(index, true); } });
        return row;
    }
    function renderCounts() {
        categoryButtons.get('all').querySelector('b').textContent = playlist.length;
        categoryButtons.get('demos').querySelector('b').textContent = filteredTracks('demos').length;
        categoryButtons.get('recovered').querySelector('b').textContent = filteredTracks('recovered').length;
    }
    function renderLibrary() {
        const query = searchInput.value.trim().toLowerCase();
        const entries = filteredTracks().filter(({ track }) => !query || `${track.label} Ramsey Knox ${trackCollection(track)}`.toLowerCase().includes(query));
        libraryRows.innerHTML = '';
        entries.forEach((entry, index) => libraryRows.appendChild(makeTrackRow(entry, 'wmp9-library-row', index + 1)));
        librarySummary.textContent = `${entries.length} song${entries.length === 1 ? '' : 's'} · ${libraryFilter === 'all' ? 'My Music' : categoryButtons.get(libraryFilter).querySelector('span').textContent}`;
        if (!entries.length) { const empty = el('div', 'wmp9-empty'); empty.textContent = libraryFilter === 'recovered' ? 'No recovered recordings have been added yet.' : 'No songs match this view.'; libraryRows.appendChild(empty); }
        renderCounts();
    }
    function renderPlaylist() {
        const labels = { all:'All Music', 'after-hours':'after hours', recovered:'recovered favorites' };
        const entries = playlistTracks();
        playlistHeading.textContent = labels[playlistView];
        playlistSummary.textContent = `${entries.length} item${entries.length === 1 ? '' : 's'} · KnoxiaOS playlist`;
        playlistRows.innerHTML = '';
        entries.forEach((entry, index) => playlistRows.appendChild(makeTrackRow(entry, 'wmp9-playlist-row', index + 1)));
        if (!entries.length) { const empty = el('div', 'wmp9-empty'); empty.textContent = 'This playlist updates when a lost recording is recovered.'; playlistRows.appendChild(empty); }
        playlistButtons.forEach((button, id) => button.classList.toggle('active', id === playlistView));
    }
    function setView(id) {
        activeView = id; writeSetting('player_view', id);
        panes.forEach((pane, paneId) => pane.classList.toggle('active', paneId === id));
        tabButtons.forEach((button, buttonId) => button.classList.toggle('active', buttonId === id));
        sidebarButtons.forEach((button, buttonId) => button.classList.toggle('active', buttonId === id));
        if (id === 'visualizer') fullVizHost.appendChild(vizCanvas); else nowVizHost.appendChild(vizCanvas);
    }
    function updateModeButtons() {
        shuffleButton.classList.toggle('active', shuffle); repeatButton.classList.toggle('active', repeat);
        // Three modes now: spectrum → oscilloscope → waterfall (spectrogram) → spectrum.
        visualizerModeButton.textContent = { spectrum: 'Switch to Oscilloscope', scope: 'Switch to Waterfall', waterfall: 'Switch to Spectrum' }[visualizerMode];
        vizReadout.textContent = { spectrum: 'KNOXIA SPECTRUM ANALYZER // 32 BAND', scope: 'KNOXIA OSCILLOSCOPE // TIME DOMAIN', waterfall: 'KNOXIA WATERFALL // 0-16 kHz' }[visualizerMode];
    }

    tabButtons.forEach((button, id) => button.addEventListener('click', () => setView(id)));
    sidebarButtons.forEach((button, id) => button.addEventListener('click', () => setView(id)));
    categoryButtons.forEach((button, id) => button.addEventListener('click', () => {
        libraryFilter = id; categoryButtons.forEach((item, key) => item.classList.toggle('active', key === id)); setView('library'); renderLibrary();
    }));
    playlistButtons.forEach((button, id) => button.addEventListener('click', () => { playlistView = id; renderPlaylist(); }));
    searchInput.addEventListener('input', renderLibrary);
    visualizerModeButton.addEventListener('click', () => {
        visualizerMode = { spectrum: 'scope', scope: 'waterfall', waterfall: 'spectrum' }[visualizerMode]; writeSetting('player_visualizer', visualizerMode); updateModeButtons();
    });
    prevButton.addEventListener('click', () => { prevTrack(); selectedTrackIndex = currentTrack; });
    nextButton.addEventListener('click', () => { nextTrack(); selectedTrackIndex = currentTrack; });
    playButton.addEventListener('click', () => {
        if (audio && !audio.paused && selectedTrackIndex === currentTrack) pauseTrack();
        else { if (selectedTrackIndex !== currentTrack) loadTrack(selectedTrackIndex); playTrack(); }
    });
    stopButton.addEventListener('click', stopTrack);
    shuffleButton.addEventListener('click', () => { shuffle = !shuffle; writeSetting('player_shuffle', shuffle ? '1' : '0'); updateModeButtons(); });
    repeatButton.addEventListener('click', () => { repeat = !repeat; if (audio) audio.loop = repeat; writeSetting('player_repeat', repeat ? '1' : '0'); updateModeButtons(); });
    seekInput.addEventListener('input', () => seekTo(Number(seekInput.value) / 1000));
    volumeInput.addEventListener('input', () => {
        playerVolume = Number(volumeInput.value) / 100; if (audio) audio.volume = playerVolume; writeSetting('player_volume', playerVolume.toFixed(2));
    });
    shell.addEventListener('keydown', event => {
        if (event.code === 'Space' && !event.target.closest('input,button')) { event.preventDefault(); playButton.click(); }
    });

    const vizContext = vizCanvas.getContext('2d');
    let vizRAF = 0; let vizPhase = 0;
    const smoothBars = new Float32Array(32);
    // Waterfall (spectrogram) state: frequency runs 0-16 kHz bottom→top and
    // time scrolls left so about 15 s fits the width. It freezes when playback stops, so a
    // message hidden in a sound stays on screen to be read.
    const waterCanvas = document.createElement('canvas'); const waterContext = waterCanvas.getContext('2d');
    let waterLast = 0, waterCarry = 0, waterTrackUrl = null;
    function drawWaterfall(ctx, width, height) {
        if (waterCanvas.width !== width || waterCanvas.height !== height) {
            const keep = document.createElement('canvas'); keep.width = waterCanvas.width; keep.height = waterCanvas.height;
            if (waterCanvas.width) keep.getContext('2d').drawImage(waterCanvas, 0, 0);
            waterCanvas.width = width; waterCanvas.height = height;
            waterContext.fillStyle = '#020812'; waterContext.fillRect(0, 0, width, height);
            if (keep.width) waterContext.drawImage(keep, width - keep.width, height - keep.height);
        }
        const trackUrl = playlist[currentTrack]?.url;
        if (trackUrl !== waterTrackUrl && audio && !audio.paused) { waterTrackUrl = trackUrl; waterContext.fillStyle = '#020812'; waterContext.fillRect(0, 0, width, height); }
        const now = performance.now(); const dt = waterLast ? Math.min(0.1, (now - waterLast) / 1000) : 0; waterLast = now;
        const playing = audio && !audio.paused && hiResAnalyser;
        if (playing) {
            // Scroll speed scales with the canvas so ~15 s of sound (all of static.wav) fits on screen.
            waterCarry += dt * (width / 15);
            const step = Math.floor(waterCarry); waterCarry -= step;
            if (step > 0) {
                const bins = new Uint8Array(hiResAnalyser.frequencyBinCount); hiResAnalyser.getByteFrequencyData(bins);
                const nyquist = audioCtx.sampleRate / 2;
                waterContext.drawImage(waterCanvas, step, 0, width - step, height, 0, 0, width - step, height);
                const column = waterContext.createImageData(step, height);
                for (let y = 0; y < height; y++) {
                    const freq = (1 - y / height) * 16000;
                    const v = bins[Math.min(bins.length - 1, Math.round(freq / nyquist * bins.length))] / 255;
                    const r = Math.round(255 * Math.max(0, v * 1.6 - 0.7)), g = Math.round(255 * Math.min(1, v * 1.25)), b = Math.round(60 + 195 * Math.min(1, v * 2));
                    for (let x = 0; x < step; x++) { const i = (y * step + x) * 4; column.data[i] = r; column.data[i + 1] = g; column.data[i + 2] = b; column.data[i + 3] = 255; }
                }
                waterContext.putImageData(column, width - step, 0);
            }
        }
        ctx.drawImage(waterCanvas, 0, 0);
        ctx.fillStyle = 'rgba(160,210,255,.55)'; ctx.font = '9px Tahoma, sans-serif';
        ctx.fillText('16 kHz', 4, 11); ctx.fillText('8 kHz', 4, height / 2 + 3); ctx.fillText('0', 4, height - 4);
    }
    function drawVisualizer() {
        vizRAF = requestAnimationFrame(drawVisualizer);
        const host = vizCanvas.parentElement; const width = host?.clientWidth || 0; const height = host?.clientHeight || 0;
        if (!width || !height) return;
        if (vizCanvas.width !== width || vizCanvas.height !== height) { vizCanvas.width = width; vizCanvas.height = height; }
        const ctx = vizContext; const gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, '#06162f'); gradient.addColorStop(.6, '#020812'); gradient.addColorStop(1, '#000');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = 'rgba(67,126,200,.08)'; ctx.lineWidth = 1;
        for (let x = 0; x < width; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
        for (let y = 0; y < height; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
        vizPhase += .02;
        // Tracks with hidden spectrogram content always show the waterfall.
        const mode = playlist[currentTrack]?.spectral && audio && (!audio.paused || audio.currentTime > 0) ? 'waterfall' : visualizerMode;
        if (mode === 'waterfall') {
            drawWaterfall(ctx, width, height);
        } else if (mode === 'scope') {
            const data = new Uint8Array(analyser?.fftSize || 256);
            if (analyser && audio && !audio.paused) analyser.getByteTimeDomainData(data);
            else for (let i = 0; i < data.length; i++) data[i] = 128 + Math.sin(vizPhase * 2 + i * .12) * 8 + Math.sin(vizPhase + i * .037) * 4;
            ctx.beginPath(); data.forEach((value, index) => { const x = index / (data.length - 1) * width; const y = value / 255 * height; index ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
            ctx.strokeStyle = '#72d4ff'; ctx.shadowColor = '#158de0'; ctx.shadowBlur = 8; ctx.lineWidth = 1.5; ctx.stroke(); ctx.shadowBlur = 0;
        } else {
            const data = new Uint8Array(analyser?.frequencyBinCount || 128);
            if (analyser && audio && !audio.paused) analyser.getByteFrequencyData(data);
            const gap = 3; const barWidth = Math.max(3, (width - gap * 31) / 32);
            for (let index = 0; index < 32; index++) {
                const sourceIndex = Math.floor(Math.pow(index / 31, 1.65) * (data.length - 1));
                const target = audio && !audio.paused ? data[sourceIndex] / 255 : .08 + Math.max(0, Math.sin(vizPhase * 1.4 + index * .39)) * .07;
                smoothBars[index] += (target - smoothBars[index]) * (target > smoothBars[index] ? .45 : .09);
                const barHeight = Math.max(2, smoothBars[index] * (height - 16)); const x = index * (barWidth + gap); const y = height - barHeight;
                const barGradient = ctx.createLinearGradient(0, y, 0, height);
                barGradient.addColorStop(0, '#d9f7ff'); barGradient.addColorStop(.18, '#65d7ff'); barGradient.addColorStop(.58, '#2479d0'); barGradient.addColorStop(1, '#12345f');
                ctx.fillStyle = barGradient; ctx.fillRect(x, y, barWidth, barHeight); ctx.fillStyle = 'rgba(166,231,255,.85)'; ctx.fillRect(x, Math.max(1, y - 3), barWidth, 1);
            }
        }
        ctx.fillStyle = 'rgba(255,255,255,.025)'; for (let y = 1; y < height; y += 3) ctx.fillRect(0, y, width, 1);
    }

    let playerRAF = 0;
    function playerTick() {
        playerRAF = requestAnimationFrame(playerTick);
        const track = playlist[currentTrack]; const playing = !!audio && !audio.paused; const paused = !!audio && audio.paused && audio.currentTime > 0; const progress = getProgress();
        if (playing) selectedTrackIndex = currentTrack;
        nowTitle.textContent = track?.label || 'No track selected';
        nowMeta.textContent = track ? `${trackCollection(track)} · ${trackYear(track)} · MP3 Audio` : 'Library empty';
        nowDescription.textContent = isRecoveredTrack(track) ? 'Decoded outside KnoxiaOS and restored to the local music library.' : 'Stored locally in the KnoxiaOS personal archive.';
        artworkFrame.classList.toggle('recovered', isRecoveredTrack(track));
        statusLabel.textContent = playing ? `Playing · ${track?.label || ''}` : paused ? `Paused · ${track?.label || ''}` : 'Stopped';
        statusTime.textContent = `${fmtTime(audio?.currentTime)} / ${fmtTime(audio?.duration)}`;
        if (document.activeElement !== seekInput) seekInput.value = String(Math.round(progress * 1000));
        playButton.textContent = playing ? 'Ⅱ' : '▶'; playButton.title = playing ? 'Pause' : 'Play';
        shell.querySelectorAll('[data-track-index]').forEach(row => {
            const index = Number(row.dataset.trackIndex); row.classList.toggle('selected', index === selectedTrackIndex); row.classList.toggle('playing', index === currentTrack && playing);
        });
    }

    const refreshLibrary = () => {
        if (selectedTrackIndex >= playlist.length) selectedTrackIndex = Math.max(0, playlist.length - 1);
        renderLibrary(); renderPlaylist();
    };
    window.addEventListener('knoxia:music-library-updated', refreshLibrary);
    renderLibrary(); renderPlaylist(); categoryButtons.get('all').classList.add('active'); updateModeButtons(); setView(activeView); drawVisualizer(); playerTick();

    const winObj = createWindow({ id:'music_player', title:'Knoxia Media Player', width:760, height:520, iconType:'wmp', content:shell, resizable:true });
    winObj.el.querySelector('.xp-btn-close').addEventListener('click', () => {
        cancelAnimationFrame(vizRAF); cancelAnimationFrame(playerRAF); window.removeEventListener('knoxia:music-library-updated', refreshLibrary);
    }, { once:true });
    return winObj;
}


function showNowPlayingToast(title, subtitle, iconType) {
    // Polish round 4: wait while a tray balloon or Messenger toast is showing
    // (same corner); they used to overlap.
    if (typeof balloonShowing !== 'undefined' && balloonShowing?.el?.isConnected) { setTimeout(() => showNowPlayingToast(title, subtitle, iconType), 1500); return; }
    document.getElementById('now-playing-toast')?.remove();
    const toast = el('div'); toast.id = 'now-playing-toast';
    toast.style.cssText = `
        position:fixed;bottom:38px;right:6px;z-index:8900;
        width:220px;
        background:linear-gradient(180deg,#1a3a6a,#0e2450);
        border:1px solid rgba(100,160,255,0.4);
        border-radius:4px 4px 0 0;
        box-shadow:0 -2px 12px rgba(0,0,0,0.5),inset 0 1px 0 rgba(100,160,255,0.2);
        display:flex;align-items:center;gap:8px;padding:8px 10px;
        font-family:Tahoma,Verdana,sans-serif;cursor:pointer;
        animation:toast-in 0.25s ease;
    `;
    if (!document.getElementById('toast-kf')) {
        const s = document.createElement('style'); s.id = 'toast-kf';
        s.textContent = '@keyframes toast-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}@keyframes toast-out{from{opacity:1}to{opacity:0;transform:translateY(8px)}}';
        document.head.appendChild(s);
    }
    const ico = el('div'); ico.appendChild(makeXPIcon(iconType || 'wmp', 24));
    const txt = el('div'); txt.style.cssText = 'flex:1;overflow:hidden;';
    const t1 = el('div'); t1.style.cssText = 'color:white;font-size:11px;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    t1.textContent = title;
    const t2 = el('div'); t2.style.cssText = 'color:rgba(160,200,255,0.8);font-size:10px;margin-top:1px;';
    t2.textContent = subtitle;
    txt.append(t1, t2);
    const closeX = el('div'); closeX.style.cssText = 'color:rgba(160,200,255,0.5);font-size:12px;cursor:pointer;flex-shrink:0;';
    closeX.textContent = '✕';
    closeX.addEventListener('click', (e) => { e.stopPropagation(); toast.remove(); });
    toast.append(ico, txt, closeX);
    toast.addEventListener('click', () => { launchApp('music_player'); toast.remove(); });
    document.getElementById('os-layer')?.appendChild(toast);
    setTimeout(() => {
        const t = document.getElementById('now-playing-toast');
        if (!t) return;
        t.style.animation = 'toast-out 0.3s ease forwards';
        setTimeout(() => t.remove(), 300);
    }, 4000);
}
