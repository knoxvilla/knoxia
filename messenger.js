(function () {
    'use strict';

    const LOBBY_ID = '00000000-0000-0000-0000-000000000001';
    const listeners = new Map();
    let client = null;
    let session = null;
    let profile = null;
    let profiles = new Map();
    let rooms = [];
    let members = [];
    let presenceChannel = null;
    let messageChannel = null;
    let typingChannel = null;
    let activeRoomId = null;
    let onlineIds = new Set();

    function emit(type, detail) {
        (listeners.get(type) || []).forEach(handler => {
            try { handler(detail); } catch (error) { console.error('[Messenger listener]', error); }
        });
    }

    function on(type, handler) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(handler);
        return () => listeners.get(type)?.delete(handler);
    }

    function requireClient() {
        if (!client) throw new Error('Messenger has not been initialized.');
        return client;
    }

    function cleanName(value) {
        return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 28);
    }

    async function init({ url, key }) {
        if (client && session && profile) {
            await loadDirectory();
            if (!presenceChannel) await connectPresence();
            if (!messageChannel) connectMessages();
            return snapshot();
        }
        if (!window.supabase?.createClient) {
            throw new Error('The Messenger network library could not be loaded.');
        }

        client = window.supabase.createClient(url, key, {
            auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
        });

        const sessionResult = await client.auth.getSession();
        if (sessionResult.error) throw sessionResult.error;
        session = sessionResult.data.session;
        if (!session) {
            const anonymousResult = await client.auth.signInAnonymously();
            if (anonymousResult.error) throw anonymousResult.error;
            session = anonymousResult.data.session;
        }

        await loadDirectory();
        await connectPresence();
        connectMessages();
        return snapshot();
    }

    async function loadDirectory() {
        const api = requireClient();
        const [profileResult, profilesResult, roomsResult, membersResult] = await Promise.all([
            api.from('messenger_profiles').select('*').eq('id', session.user.id).single(),
            api.from('messenger_profiles').select('*').order('display_name'),
            api.from('messenger_rooms').select('*').order('created_at'),
            api.from('messenger_room_members').select('*'),
        ]);
        const error = profileResult.error || profilesResult.error || roomsResult.error || membersResult.error;
        if (error) throw error;

        profile = profileResult.data;
        profiles = new Map((profilesResult.data || []).map(item => [item.id, item]));
        rooms = roomsResult.data || [];
        members = membersResult.data || [];
        emit('directory', snapshot());
        return snapshot();
    }

    function snapshot() {
        return {
            userId: session?.user?.id || null,
            profile: profile ? { ...profile } : null,
            profiles: Array.from(profiles.values()).map(item => ({ ...item, online: onlineIds.has(item.id) })),
            rooms: rooms.map(item => ({ ...item })),
            members: members.map(item => ({ ...item })),
            onlineIds: new Set(onlineIds),
            lobbyId: LOBBY_ID,
        };
    }

    async function connectPresence() {
        if (presenceChannel) await client.removeChannel(presenceChannel);
        presenceChannel = client.channel('messenger:online', {
            config: { presence: { key: session.user.id } },
        });
        presenceChannel.on('presence', { event: 'sync' }, () => {
            const state = presenceChannel.presenceState();
            const presences = Object.values(state).flat();
            onlineIds = new Set(presences.map(entry => entry.user_id).filter(Boolean));
            let missingProfile = false;
            presences.forEach(entry => {
                if (!entry.user_id) return;
                const known = profiles.get(entry.user_id);
                if (!known) { missingProfile = true; return; }
                profiles.set(entry.user_id, {
                    ...known,
                    display_name: entry.display_name || known.display_name,
                    status: entry.status || known.status,
                });
            });
            emit('presence', snapshot());
            if (missingProfile) loadDirectory().catch(error => console.warn('[Messenger directory]', error.message));
        });
        presenceChannel.subscribe(async status => {
            if (status !== 'SUBSCRIBED') return;
            if (profile.status === 'appear_offline') return;
            await presenceChannel.track({
                user_id: session.user.id,
                display_name: profile.display_name,
                status: profile.status,
                online_at: new Date().toISOString(),
            });
        });
    }

    function connectMessages() {
        if (messageChannel) client.removeChannel(messageChannel);
        messageChannel = client.channel('messenger:messages')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'messenger_messages' }, payload => {
                emit('message', payload);
            })
            .subscribe(status => emit('connection', status));
    }

    async function setActiveRoom(roomId) {
        activeRoomId = roomId;
        if (typingChannel) await client.removeChannel(typingChannel);
        typingChannel = client.channel(`messenger:typing:${roomId}`)
            .on('broadcast', { event: 'typing' }, ({ payload }) => {
                if (payload?.user_id !== session.user.id) emit('typing', payload);
            })
            .on('broadcast', { event: 'nudge' }, ({ payload }) => {
                if (payload?.user_id !== session.user.id) emit('nudge', payload);
            })
            .subscribe();
        await markRead(roomId);
    }

    async function loadMessages(roomId, limit = 80) {
        const result = await requireClient().from('messenger_messages')
            .select('*')
            .eq('room_id', roomId)
            .is('deleted_at', null)
            .order('created_at', { ascending: false })
            .limit(limit);
        if (result.error) throw result.error;
        return (result.data || []).reverse();
    }

    async function sendMessage(roomId, content) {
        const text = String(content || '').trim();
        if (!text || text.length > 500) throw new Error('Messages must contain 1–500 characters.');
        const result = await requireClient().from('messenger_messages')
            .insert({ room_id: roomId, author_id: session.user.id, content: text })
            .select()
            .single();
        if (result.error) throw result.error;
        return result.data;
    }

    async function createDirectRoom(otherUserId) {
        const result = await requireClient().rpc('messenger_create_direct_room', { other_user: otherUserId });
        if (result.error) throw result.error;
        await loadDirectory();
        return result.data;
    }

    async function updateProfile(changes) {
        const update = {};
        if ('display_name' in changes) {
            update.display_name = cleanName(changes.display_name);
            if (update.display_name.length < 2) throw new Error('Display names need at least 2 characters.');
        }
        if ('personal_message' in changes) update.personal_message = String(changes.personal_message || '').trim().slice(0, 80);
        if ('status' in changes && ['online', 'busy', 'away', 'appear_offline'].includes(changes.status)) update.status = changes.status;
        const result = await requireClient().from('messenger_profiles').update(update).eq('id', session.user.id).select().single();
        if (result.error) throw result.error;
        profile = result.data;
        profiles.set(profile.id, profile);
        if (presenceChannel) {
            if (profile.status === 'appear_offline') await presenceChannel.untrack();
            else await presenceChannel.track({ user_id: profile.id, display_name: profile.display_name, status: profile.status, online_at: new Date().toISOString() });
        }
        emit('directory', snapshot());
        return profile;
    }

    async function markRead(roomId) {
        const result = await requireClient().from('messenger_room_members')
            .update({ last_read_at: new Date().toISOString() })
            .eq('room_id', roomId)
            .eq('user_id', session.user.id);
        if (result.error) console.warn('[Messenger read state]', result.error.message);
    }

    function sendTransient(event, extra = {}) {
        if (!typingChannel || !activeRoomId) return;
        typingChannel.send({
            type: 'broadcast', event,
            payload: { user_id: session.user.id, display_name: profile.display_name, room_id: activeRoomId, ...extra },
        });
    }

    async function destroy() {
        activeRoomId = null;
        const channels = [typingChannel, messageChannel, presenceChannel].filter(Boolean);
        typingChannel = messageChannel = presenceChannel = null;
        await Promise.all(channels.map(channel => client?.removeChannel(channel)));
        onlineIds = new Set();
        listeners.clear();
    }

    window.KnoxiaMessenger = {
        init, on, snapshot, loadDirectory, setActiveRoom, loadMessages, sendMessage,
        createDirectRoom, updateProfile, markRead,
        sendTyping: isTyping => sendTransient('typing', { is_typing: Boolean(isTyping) }),
        sendNudge: () => sendTransient('nudge'),
        destroy,
    };
})();
