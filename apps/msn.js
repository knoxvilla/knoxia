/**
 * KnoxiaOS — apps/msn.js
 * MSN Messenger window (UI for messenger.js).
 *
 * Classic script (not a module). All os/ and apps/ files share one global
 * script scope, so top-level functions and let/const are visible to each
 * other. Load order is set in index.html.
 */
'use strict';

function openMSNChat() {
    const existing = windows.find(windowState => windowState.id === 'msn_chat');
    if (existing) {
        if (existing.minimized) restoreWindow('msn_chat');
        else focusWindow('msn_chat');
        return existing;
    }

    const service = window.KnoxiaMessenger;
    let state = null;
    let activeRoom = null;
    let activePeer = null;
    let typingTimer = null;
    let typingClearTimer = null;
    let conversationLoadToken = 0;
    let currentMessageIds = new Set();
    const unsubscribers = [];

    const shell = el('div', 'msn2-shell');
    const menubar = el('div', 'xp-menubar msn2-menubar');
    ['File','Contacts','Actions','Tools','Help'].forEach(label => {
        const item = el('span', 'xp-menubar-item'); item.textContent = label; menubar.appendChild(item);
    });

    const contactsScreen = el('section', 'msn2-screen msn2-contacts-screen active');
    const contactHeader = el('header', 'msn2-contact-header');
    const brand = el('div', 'msn2-brand');
    const butterfly = el('div', 'msn2-butterfly');
    ['orange','green','blue','yellow'].forEach(color => butterfly.appendChild(el('i', color)));
    const brandCopy = el('div');
    const brandName = el('div', 'msn2-brand-name'); brandName.textContent = 'MSN Messenger';
    const brandTag = el('div', 'msn2-brand-tag'); brandTag.textContent = 'KNOXIAOS COMMUNICATION SERVICE';
    brandCopy.append(brandName, brandTag); brand.append(butterfly, brandCopy);
    const connection = el('div', 'msn2-connection pending'); connection.textContent = 'Connecting…';
    contactHeader.append(brand, connection);

    const identity = el('div', 'msn2-identity');
    const myAvatar = el('div', 'msn2-avatar msn2-avatar-large'); myAvatar.textContent = '?';
    const identityFields = el('div', 'msn2-identity-fields');
    const myName = el('input', 'msn2-name-input'); myName.maxLength = 28; myName.setAttribute('aria-label', 'Display name');
    const identityLine = el('div', 'msn2-identity-line');
    const myStatus = el('select', 'msn2-status-select');
    [['online','Online'],['busy','Busy'],['away','Away'],['appear_offline','Appear Offline']].forEach(([value,label]) => {
        const option = document.createElement('option'); option.value = value; option.textContent = label; myStatus.appendChild(option);
    });
    const myMessage = el('input', 'msn2-message-input'); myMessage.maxLength = 80; myMessage.placeholder = 'Type a personal message';
    identityLine.append(myStatus, myMessage); identityFields.append(myName, identityLine); identity.append(myAvatar, identityFields);

    const contactToolbar = el('div', 'msn2-contact-toolbar');
    const addContact = el('button', 'msn2-tool-button'); addContact.textContent = '＋ Add a Contact'; addContact.disabled = true;
    const refreshButton = el('button', 'msn2-tool-button'); refreshButton.textContent = '↻ Refresh';
    contactToolbar.append(addContact, refreshButton);
    const contactList = el('div', 'msn2-contact-list');
    const contactFooter = el('footer', 'msn2-contact-footer');
    contactFooter.innerHTML = '<span>🔔</span><span>Messages from people inside KnoxiaOS appear here.</span>';
    contactsScreen.append(contactHeader, identity, contactToolbar, contactList, contactFooter);

    const conversationScreen = el('section', 'msn2-screen msn2-conversation-screen');
    const convoToolbar = el('div', 'msn-icon-toolbar msn2-convo-toolbar');
    const backButton = el('button', 'msn2-back-button'); backButton.textContent = '‹ Contacts';
    convoToolbar.appendChild(backButton);
    [['👥','Invite'],['📳','Nudge'],['😊','Emoticons'],['🎮','Games']].forEach(([icon,label]) => {
        const button = el('button', 'msn-toolbar-btn');
        const iconEl = el('div', 'msn-toolbar-btn-ico'); iconEl.textContent = icon;
        const labelEl = el('div', 'msn-toolbar-btn-lbl'); labelEl.textContent = label;
        button.append(iconEl, labelEl); button.dataset.action = label.toLowerCase(); convoToolbar.appendChild(button);
    });
    const convoBrand = el('div', 'msn-logo-area');
    const convoWordmark = el('div', 'msn-wordmark'); convoWordmark.innerHTML = 'msn<span class="msn-wordmark-dot">✦</span>';
    const convoNet = el('div', 'msn-net'); convoNet.textContent = 'Messenger'; convoBrand.append(convoWordmark, convoNet); convoToolbar.appendChild(convoBrand);

    const convoBody = el('div', 'msn-main-body');
    const leftCol = el('div', 'msn-left-col');
    const toBar = el('div', 'msn-to-bar');
    const toLabel = el('span', 'msn-to-label'); toLabel.textContent = 'To:';
    const toValue = el('span', 'msn-to-val'); toBar.append(toLabel, toValue);
    const messages = el('div', 'msn-chat-msgs msn2-chat-msgs');
    const typing = el('div', 'msn-typing');
    const fontToolbar = el('div', 'msn-font-toolbar');
    const fontButton = el('button', 'msn-ft msn2-font-button'); fontButton.textContent = 'A'; fontButton.title = 'Formatting';
    const smileButton = el('button', 'msn-ft msn2-smile-button'); smileButton.textContent = '😊'; smileButton.title = 'Insert emoticon';
    const nudgeLink = el('button', 'msn-ft-voice msn2-nudge-link'); nudgeLink.textContent = '📳 Send a Nudge';
    fontToolbar.append(fontButton, el('div','msn-ft-sep'), smileButton, nudgeLink);
    const inputRow = el('div', 'msn-input-row');
    const inputBox = el('textarea', 'msn-input-box'); inputBox.maxLength = 500; inputBox.placeholder = 'Type a message…';
    const inputBtns = el('div', 'msn-input-btns');
    const sendBtn = el('button', 'msn-send-btn'); sendBtn.textContent = 'Send';
    const findBtn = el('button', 'msn-search-btn'); findBtn.textContent = 'Find';
    inputBtns.append(sendBtn, findBtn); inputRow.append(inputBox, inputBtns);
    const charCount = el('div', 'msn2-char-count'); charCount.textContent = '0 / 500';
    leftCol.append(toBar, messages, typing, fontToolbar, inputRow, charCount);
    const rightCol = el('aside', 'msn-right-col msn2-right-col');
    const peerCard = el('div', 'msn2-peer-card');
    const peerAvatar = el('div', 'msn2-avatar msn2-peer-avatar');
    const peerName = el('div', 'msn2-peer-name');
    const peerMessage = el('div', 'msn2-peer-message');
    const peerPresence = el('div', 'msn2-peer-presence');
    peerCard.append(peerAvatar, peerName, peerMessage, peerPresence); rightCol.appendChild(peerCard);
    convoBody.append(leftCol, rightCol);
    const convoStatus = el('div', 'msn-statusbar');
    const convoStatusText = el('span', 'msn2-status-text'); convoStatusText.textContent = 'Messages are stored in the KnoxiaOS archive.'; convoStatus.appendChild(convoStatusText);
    conversationScreen.append(convoToolbar, convoBody, convoStatus);

    const loading = el('div', 'msn2-loading is-working'); // polish round 4 (U6): working cursor while signing in
    const loadingLogo = el('div', 'msn2-loading-logo'); loadingLogo.textContent = 'MSN';
    const loadingText = el('div', 'msn2-loading-text'); loadingText.textContent = 'Signing in to Messenger…';
    loading.append(loadingLogo, loadingText);
    shell.append(menubar, contactsScreen, conversationScreen, loading);

    const winObj = createWindow({ id:'msn_chat', title:'MSN Messenger', width:660, height:510, iconType:'msn', content:shell, resizable:true });
    const windowTitle = winObj.el.querySelector('.xp-titlebar-title');

    function initials(name) {
        return String(name || '?').split(/\s+|_/).filter(Boolean).slice(0,2).map(part => part[0]).join('').toUpperCase() || '?';
    }

    function profileFor(id) { return state?.profiles.find(item => item.id === id); }

    function roomPeer(room) {
        if (!room || room.kind !== 'direct') return null;
        const member = state.members.find(item => item.room_id === room.id && item.user_id !== state.userId);
        return member ? profileFor(member.user_id) : null;
    }

    function makeGroup(title, count) {
        const group = el('div', 'msn2-group');
        const header = el('button', 'msn2-group-header'); header.innerHTML = `<span>▼</span><b>${title}</b><small>(${count})</small>`;
        const rows = el('div', 'msn2-group-rows'); group.append(header, rows);
        header.addEventListener('click', () => { group.classList.toggle('collapsed'); header.firstElementChild.textContent = group.classList.contains('collapsed') ? '▶' : '▼'; });
        return { group, rows };
    }

    function makeContactRow({ title, message, online, avatar, action, badge }) {
        const row = el('button', `msn2-contact-row ${online ? 'online' : 'offline'}`);
        const icon = el('span', 'msn2-contact-avatar'); icon.textContent = avatar || initials(title);
        const copy = el('span', 'msn2-contact-copy');
        const name = el('span', 'msn2-contact-name'); name.textContent = title;
        const note = el('span', 'msn2-contact-message'); note.textContent = message || '';
        copy.append(name, note); row.append(icon, copy);
        if (badge) { const badgeEl = el('span', 'msn2-contact-badge'); badgeEl.textContent = badge; row.appendChild(badgeEl); }
        row.addEventListener('click', action); return row;
    }

    function renderDirectory() {
        if (!state?.profile) return;
        myName.value = state.profile.display_name;
        myStatus.value = state.profile.status;
        myMessage.value = state.profile.personal_message || '';
        myAvatar.textContent = initials(state.profile.display_name);
        contactList.innerHTML = '';

        const knoxia = makeGroup('Knoxia', 1);
        knoxia.rows.appendChild(makeContactRow({
            title:'Knoxia Lobby', message:'Public conversation · everyone is welcome', online:true, avatar:'K', badge:'PUBLIC',
            action:() => openConversation(state.lobbyId),
        }));
        contactList.appendChild(knoxia.group);

        const directRooms = state.rooms.filter(room => room.kind === 'direct').map(room => ({ room, peer:roomPeer(room) })).filter(item => item.peer);
        if (directRooms.length) {
            const recent = makeGroup('Recent Conversations', directRooms.length);
            directRooms.forEach(({room,peer}) => recent.rows.appendChild(makeContactRow({
                title:peer.display_name, message:peer.personal_message || (peer.online ? 'Online' : 'Offline'), online:peer.online,
                action:() => openConversation(room.id, peer),
            })));
            contactList.appendChild(recent.group);
        }

        const online = state.profiles.filter(item => item.id !== state.userId && item.online && !directRooms.some(entry => entry.peer.id === item.id));
        const onlineGroup = makeGroup('Online Visitors', online.length);
        if (online.length) online.forEach(person => onlineGroup.rows.appendChild(makeContactRow({
            title:person.display_name, message:person.personal_message || 'Online', online:true,
            action:async() => {
                try { const roomId = await service.createDirectRoom(person.id); state = service.snapshot(); openConversation(roomId, person); }
                catch (error) { showMessengerError(error); }
            },
        })));
        else {
            const empty = el('div', 'msn2-empty-group'); empty.textContent = 'No other visitors are online right now.'; onlineGroup.rows.appendChild(empty);
        }
        contactList.appendChild(onlineGroup.group);
    }

    function showContacts() {
        conversationLoadToken += 1;
        activeRoom = null; activePeer = null;
        contactsScreen.classList.add('active'); conversationScreen.classList.remove('active');
        windowTitle.textContent = 'MSN Messenger';
    }

    function addSystemMessage(text) {
        const row = el('div', 'msn-msg-row msn2-system-row');
        const content = el('div', 'msn2-system-message'); content.textContent = text; row.appendChild(content); messages.appendChild(row);
    }

    function addMessage(message) {
        if (!message || currentMessageIds.has(message.id) || message.deleted_at) return;
        currentMessageIds.add(message.id);
        const author = profileFor(message.author_id);
        const own = message.author_id === state.userId;
        const row = el('div', `msn-msg-row ${own ? 'own' : ''}`);
        const who = el('div', `msn-msg-who ${own ? 'me' : 'them'}`); who.textContent = `${author?.display_name || 'Unknown Visitor'} says:`;
        const text = el('div', 'msn-msg-txt'); text.textContent = message.content;
        const timestamp = el('div', 'msn-msg-ts'); timestamp.textContent = new Date(message.created_at).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
        row.append(who, text, timestamp); messages.appendChild(row); messages.scrollTop = messages.scrollHeight;
    }

    function renderConversationIdentity() {
        if (!activeRoom) return;
        if (activeRoom.kind === 'direct') activePeer = roomPeer(activeRoom) || activePeer;
        const title = activeRoom.kind === 'public' ? activeRoom.title : (activePeer?.display_name || 'Conversation');
        toValue.textContent = activeRoom.kind === 'public' ? `${title} <lobby@knoxiaos.com>` : `${title} <visitor@knoxiaos.com>`;
        peerName.textContent = title;
        peerMessage.textContent = activeRoom.kind === 'public' ? 'The public channel inside KnoxiaOS.' : (activePeer?.personal_message || 'No personal message');
        peerAvatar.textContent = activeRoom.kind === 'public' ? 'K' : initials(title);
        peerPresence.textContent = activeRoom.kind === 'public' ? `${Math.max(1, state.onlineIds.size)} online` : (activePeer?.online ? '● Online' : '○ Offline');
        peerPresence.classList.toggle('online', activeRoom.kind === 'public' || activePeer?.online);
        windowTitle.textContent = `${title} - Conversation`;
    }

    async function openConversation(roomId, peer = null) {
        const loadToken = ++conversationLoadToken;
        const room = state.rooms.find(item => item.id === roomId) || { id:roomId, kind:'public', title:'Knoxia Lobby' };
        activeRoom = room; activePeer = peer || roomPeer(room);
        contactsScreen.classList.remove('active'); conversationScreen.classList.add('active');
        renderConversationIdentity();
        const title = room.kind === 'public' ? room.title : (activePeer?.display_name || 'Conversation');
        messages.innerHTML = ''; currentMessageIds = new Set(); typing.textContent = '';
        addSystemMessage(`You have joined ${title}.`);
        inputBox.disabled = sendBtn.disabled = true;
        try {
            await service.setActiveRoom(roomId);
            const history = await service.loadMessages(roomId);
            if (loadToken !== conversationLoadToken || activeRoom?.id !== roomId) return;
            history.forEach(addMessage);
            if (!history.length) addSystemMessage('No messages yet. Say hello!');
            inputBox.disabled = sendBtn.disabled = false; inputBox.focus();
        } catch (error) {
            if (loadToken !== conversationLoadToken) return;
            addSystemMessage('This conversation could not be loaded.'); showMessengerError(error);
        }
    }

    function showMessengerError(error) {
        console.error('[Messenger]', error);
        const message = String(error?.message || '');
        const blocked = message.includes('KNOXIA_MESSAGE_BLOCKED');
        const rateLimited = message.toLowerCase().includes('rate limit');
        if (!blocked && !rateLimited) {
            connection.className = 'msn2-connection error'; connection.textContent = 'Offline';
        }
        convoStatusText.textContent = blocked
            ? 'Your message wasn’t sent because it may violate the Knoxia Messenger guidelines.'
            : rateLimited
                ? 'You are sending messages too quickly. Please wait a moment.'
                : 'Messenger could not complete that action.';
    }

    async function send() {
        const text = inputBox.value.trim();
        if (!activeRoom || !text || sendBtn.disabled) return;
        sendBtn.disabled = true; inputBox.value = ''; charCount.textContent = '0 / 500'; service.sendTyping(false);
        try { const message = await service.sendMessage(activeRoom.id, text); addMessage(message); convoStatusText.textContent = 'Message delivered.'; }
        catch (error) {
            const blocked = String(error?.message || '').includes('KNOXIA_MESSAGE_BLOCKED');
            if (!blocked) { inputBox.value = text; charCount.textContent = `${text.length} / 500`; }
            else addSystemMessage('Message not sent. Please keep the conversation respectful.');
            showMessengerError(error);
        }
        finally { sendBtn.disabled = false; inputBox.focus(); }
    }

    async function saveProfileField(field, value) {
        try { await service.updateProfile({ [field]:value }); state = service.snapshot(); renderDirectory(); }
        catch (error) { showMessengerError(error); renderDirectory(); }
    }

    sendBtn.addEventListener('click', send);
    inputBox.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.stopPropagation(); send(); }
    });
    inputBox.addEventListener('input', () => {
        charCount.textContent = `${inputBox.value.length} / 500`;
        clearTimeout(typingTimer); service?.sendTyping(true); typingTimer = setTimeout(() => service?.sendTyping(false), 1200);
    });
    backButton.addEventListener('click', showContacts);
    refreshButton.addEventListener('click', async() => { try { state = await service.loadDirectory(); renderDirectory(); } catch(error) { showMessengerError(error); } });
    myName.addEventListener('change', () => saveProfileField('display_name', myName.value));
    myMessage.addEventListener('change', () => saveProfileField('personal_message', myMessage.value));
    myStatus.addEventListener('change', () => saveProfileField('status', myStatus.value));
    smileButton.addEventListener('click', () => { inputBox.value += ' 😊'; inputBox.dispatchEvent(new Event('input')); inputBox.focus(); });
    const sendNudge = () => { if (!activeRoom) return; service.sendNudge(); winObj.el.classList.remove('msn2-nudged'); void winObj.el.offsetWidth; winObj.el.classList.add('msn2-nudged'); addSystemMessage(`You sent ${activePeer?.display_name || 'the room'} a nudge.`); };
    nudgeLink.addEventListener('click', sendNudge);
    convoToolbar.querySelector('[data-action="nudge"]')?.addEventListener('click', sendNudge);
    // Polish B1: XP input dialog instead of the browser's prompt()
    findBtn.addEventListener('click', () => xpPrompt({ title: 'Find', label: 'Find text in this conversation:', onOk: query => {
        if (!query) return;
        const match = Array.from(messages.querySelectorAll('.msn-msg-txt')).find(node => node.textContent.toLowerCase().includes(query.toLowerCase()));
        if (match) { match.scrollIntoView({block:'center'}); match.classList.add('msn2-found'); setTimeout(() => match.classList.remove('msn2-found'), 1800); }
        else addSystemMessage(`“${query}” was not found in this conversation.`);
    } }));

    async function bootMessenger() {
        if (!service) { loadingText.textContent = 'Messenger components are unavailable.'; return; }
        try {
            state = await service.init({ url:_SUPA_URL, key:_SUPA_KEY });
            renderDirectory(); loading.classList.add('hidden'); loading.classList.remove('is-working'); // polish round 4 (U6)
            connection.className = 'msn2-connection online'; connection.textContent = 'Connected';
            updateOnlineCount();
            unsubscribers.push(service.on('directory', next => { state = next; renderDirectory(); }));
            unsubscribers.push(service.on('presence', next => { state = next; renderDirectory(); renderConversationIdentity(); updateOnlineCount(); }));
            unsubscribers.push(service.on('connection', status => {
                const connected = status === 'SUBSCRIBED'; connection.className = `msn2-connection ${connected ? 'online' : 'pending'}`; connection.textContent = connected ? 'Connected' : 'Reconnecting…';
            }));
            unsubscribers.push(service.on('message', payload => {
                const record = payload.new || payload.old;
                if (record?.room_id === activeRoom?.id && payload.eventType === 'INSERT') { addMessage(record); service.markRead(activeRoom.id); }
            }));
            unsubscribers.push(service.on('typing', payload => {
                clearTimeout(typingClearTimer); typing.textContent = payload.is_typing ? `${payload.display_name} is typing…` : '';
                if (payload.is_typing) typingClearTimer = setTimeout(() => { typing.textContent = ''; }, 1800);
            }));
            unsubscribers.push(service.on('nudge', payload => {
                winObj.el.classList.remove('msn2-nudged'); void winObj.el.offsetWidth; winObj.el.classList.add('msn2-nudged'); addSystemMessage(`${payload.display_name} sent you a nudge!`);
            }));
        } catch (error) {
            console.error('[Messenger setup]', error);
            loading.classList.add('error'); loading.classList.remove('is-working');
            // Polish B11: an in-world sign-in failure, like the real 2004 client
            loadingLogo.textContent = '!'; loadingText.textContent = 'We were unable to sign you in to the KNOX-NET Messenger Service. The service is temporarily unavailable. Please try again later.\n\nError code: 80048820';
            loadingText.style.whiteSpace = 'pre-line';
            const retry = el('button', 'msn2-retry'); retry.textContent = 'Try Again'; retry.addEventListener('click', () => { retry.remove(); loading.classList.remove('error'); loading.classList.add('is-working'); loadingLogo.textContent = 'MSN'; loadingText.textContent = 'Signing in to Messenger…'; bootMessenger(); }); loading.appendChild(retry);
        }
    }

    winObj.el.querySelector('.xp-btn-close').addEventListener('click', () => {
        clearTimeout(typingTimer); clearTimeout(typingClearTimer); unsubscribers.forEach(unsubscribe => unsubscribe()); service?.destroy().then(updateOnlineCount);
    }, { once:true });
    bootMessenger();
    return winObj;
}
