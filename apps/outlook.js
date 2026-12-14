/**
 * KnoxiaOS — apps/outlook.js
 * Outlook Express 6 (read-only mail client).
 *
 * Mail is registered by the story files with outlookRegister({...}):
 *   { id, folder: 'Inbox' | 'Sent Items' | 'Deleted Items', from, to, subject,
 *     date: string | () => string, body: string | () => string,
 *     when?: () => boolean,     // only shown once this returns true
 *     onRead?: () => void }
 * outlookCheckMail() looks for newly available mail and shows the XP
 * "You have new e-mail" balloon. Read state lives in localStorage.
 *
 * Classic script sharing the os/ global scope.
 */
'use strict';

const OUTLOOK_MAIL = [];
const OUTLOOK_STORE = 'knoxia_outlook';
const outlookState = (() => {
    let s = { read: {}, announced: {} };
    try { s = Object.assign(s, JSON.parse(localStorage.getItem(OUTLOOK_STORE) || '{}')); } catch (error) {}
    return s;
})();
const outlookSave = () => { try { localStorage.setItem(OUTLOOK_STORE, JSON.stringify(outlookState)); } catch (error) {} };
const outlookValue = v => typeof v === 'function' ? v() : v;

function outlookRegister(mail) {
    if (!OUTLOOK_MAIL.some(m => m.id === mail.id)) OUTLOOK_MAIL.push({ folder: 'Inbox', ...mail });
}
function outlookVisible(folder) {
    return OUTLOOK_MAIL.filter(m => m.folder === folder && (!m.when || m.when()));
}
function outlookUnread() { return outlookVisible('Inbox').filter(m => !outlookState.read[m.id]).length; }

// Announce mail that just became available (called by the story after flags change).
function outlookCheckMail({ quiet = false } = {}) {
    const fresh = outlookVisible('Inbox').filter(m => !outlookState.read[m.id] && !outlookState.announced[m.id]);
    if (!fresh.length) return;
    fresh.forEach(m => { outlookState.announced[m.id] = Date.now(); });
    outlookSave();
    window.dispatchEvent(new CustomEvent('knoxia:mail-changed'));
    if (quiet) return;
    showTrayBalloon({ title: 'Outlook Express', icon: 'outlook', duration: 9000,
        text: fresh.length === 1 ? `You have 1 new e-mail message.\nFrom: ${fresh[0].from}` : `You have ${fresh.length} new e-mail messages.`,
        onClick: () => launchApp('outlook') });
}

function openOutlook() {
    const existing = windows.find(w => w.id === 'outlook');
    if (existing) { existing.minimized ? restoreWindow('outlook') : focusWindow('outlook'); return existing; }

    const body = el('div', 'oe');
    const menubar = el('div', 'xp-menubar');
    ['File', 'Edit', 'View', 'Tools', 'Message', 'Help'].forEach(label => { const m = el('span', 'xp-menubar-item'); m.textContent = label; menubar.appendChild(m); });
    const toolbar = el('div', 'oe-toolbar');
    const tool = (label, icon, onClick, disabled = false) => {
        const b = el('button', 'oe-tool'); b.type = 'button'; b.disabled = disabled;
        b.appendChild(makeXPIcon(icon, 24)); const s = el('span'); s.textContent = label; b.appendChild(s);
        b.addEventListener('click', onClick); toolbar.appendChild(b); return b;
    };
    tool('Create Mail', 'outlook', () => xpMessageBox({ title: 'Outlook Express', icon: 'error', text: 'No mail account is set up for this user.\n\nThe account "administrator@knoxia-pc" is in use by another session.' }));
    const replyBtn = tool('Reply', 'notepad', () => xpMessageBox({ title: 'Outlook Express', icon: 'error', text: 'The message could not be sent.\nThe server is not responding.' }), true);
    tool('Send/Recv', 'internet', () => { outlookCheckMail({ quiet: true }); render(); status.textContent = 'Checking for new messages... done.'; });
    tool('Delete', 'bin', () => xpMessageBox({ title: 'Outlook Express', icon: 'warning', text: 'Messages on this account are read-only.' }));
    const main = el('div', 'oe-main');
    const tree = el('div', 'oe-tree');
    const right = el('div', 'oe-right');
    const list = el('div', 'oe-list');
    const preview = el('div', 'oe-preview');
    right.append(list, preview);
    main.append(tree, right);
    const status = el('div', 'oe-status');
    body.append(menubar, toolbar, main, status);

    let folder = 'Inbox', selectedId = null;
    const folders = ['Inbox', 'Outbox', 'Sent Items', 'Deleted Items', 'Drafts'];

    function renderTree() {
        tree.innerHTML = '';
        const top = el('div', 'oe-tree-root'); top.appendChild(makeXPIcon('outlook', 16)); const t = el('span'); t.textContent = 'Outlook Express'; top.appendChild(t); tree.appendChild(top);
        const local = el('div', 'oe-tree-group'); local.appendChild(makeXPIcon('folder', 16)); const lt = el('span'); lt.textContent = 'Local Folders'; local.appendChild(lt); tree.appendChild(local);
        folders.forEach(name => {
            const row = el('div', 'oe-tree-item' + (name === folder ? ' selected' : ''));
            row.appendChild(makeXPIcon(name === 'Deleted Items' ? 'bin' : 'folder', 16));
            const label = el('span'); const unread = name === 'Inbox' ? outlookUnread() : 0;
            label.textContent = unread ? `${name} (${unread})` : name; if (unread) label.style.fontWeight = 'bold';
            row.appendChild(label);
            row.addEventListener('click', () => { folder = name; selectedId = null; render(); });
            tree.appendChild(row);
        });
    }
    function renderList() {
        list.innerHTML = '';
        const head = el('div', 'oe-row oe-head');
        [folder === 'Sent Items' ? 'To' : 'From', 'Subject', folder === 'Sent Items' ? 'Sent' : 'Received'].forEach(h => { const c = el('span'); c.textContent = h; head.appendChild(c); });
        list.appendChild(head);
        const mails = outlookVisible(folder).slice().reverse();
        if (!mails.length) { const e = el('div', 'oe-empty'); e.textContent = 'There are no items in this view.'; list.appendChild(e); }
        mails.forEach(m => {
            const row = el('div', 'oe-row' + (m.id === selectedId ? ' selected' : '') + (folder === 'Inbox' && !outlookState.read[m.id] ? ' unread' : ''));
            [folder === 'Sent Items' ? outlookValue(m.to) : m.from, outlookValue(m.subject), outlookValue(m.date)].forEach(v => { const c = el('span'); c.textContent = v; row.appendChild(c); });
            row.addEventListener('click', () => select(m));
            list.appendChild(row);
        });
        status.textContent = `${mails.length} message(s), ${folder === 'Inbox' ? outlookUnread() : 0} unread`;
    }
    function renderPreview() {
        preview.innerHTML = '';
        const m = OUTLOOK_MAIL.find(x => x.id === selectedId);
        replyBtn.disabled = !m;
        if (!m) { const e = el('div', 'oe-empty'); e.textContent = 'There is no message selected.'; preview.appendChild(e); return; }
        const head = el('div', 'oe-preview-head');
        [['From', m.from], ['To', outlookValue(m.to) || World.displayName()], ['Subject', outlookValue(m.subject)]].forEach(([k, v]) => {
            const line = el('div'); const b = el('b'); b.textContent = k + ': '; line.appendChild(b); line.appendChild(document.createTextNode(v)); head.appendChild(line);
        });
        const text = el('pre', 'oe-preview-body'); text.textContent = outlookValue(m.body);
        preview.append(head, text);
    }
    function select(m) {
        selectedId = m.id;
        if (m.folder === 'Inbox' && !outlookState.read[m.id]) {
            outlookState.read[m.id] = Date.now(); outlookSave();
            m.onRead?.();
            window.dispatchEvent(new CustomEvent('knoxia:mail-changed'));
        }
        render();
    }
    function render() { renderTree(); renderList(); renderPreview(); }

    const winObj = createWindow({ id: 'outlook', title: 'Inbox - Outlook Express', width: 700, height: 470, iconType: 'outlook', content: body });
    render();
    const onChange = () => { if (!winObj.el.isConnected) { window.removeEventListener('knoxia:mail-changed', onChange); return; } render(); };
    window.addEventListener('knoxia:mail-changed', onChange);
    return winObj;
}

// ── 2004 mail (always there) ──────────────────────────────────────────────
outlookRegister({ id: 'oe_welcome', from: 'Knoxia Mail Team', to: 'Administrator', subject: 'Welcome to Outlook Express 6', date: '02/12/2003 16:20',
    body: 'Welcome to Outlook Express 6!\n\nYour mail, newsgroups and contacts, all in one place.\n\nTip: Use Send/Recv to check for new messages.' });
outlookRegister({ id: 'oe_mum', from: 'mamma', to: 'Administrator', subject: 'dinner', date: '17/03/2004 18:02',
    body: "theres lasagne in the fridge, heat it up properly.\nand go to sleep before 1 tonight please. school tomorrow.\n\npuss\nmamma" });
outlookRegister({ id: 'oe_dre', from: 'D-Money', to: 'Administrator', subject: 'RE: the beat', date: '17/03/2004 21:15',
    body: "yo the hook u played me over the phone is CRAZY\nfinish it tonight and burn me a cd tmrw!!!\n\ndont let ur pc eat it again lol\n\n> its almost done. just need to record the hook" });
outlookRegister({ id: 'oe_sent', folder: 'Sent Items', from: 'Administrator', to: 'D-Money', subject: 'the beat', date: '17/03/2004 23:31',
    body: "recording the hook now. 1 more take.\nif this computer crashes again im throwing it out the window\n\nalso installed some helper thing from the magazine cd, its supposed to stop it losing my files" });
// Mark the 2004 mail as already read so only story mail shows as new.
['oe_welcome', 'oe_mum', 'oe_dre'].forEach(id => { if (!outlookState.read[id]) outlookState.read[id] = 1; });
