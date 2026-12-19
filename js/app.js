// =========================================================
// منطق رابط کاربری پیام‌رسان دورهمی
// =========================================================
(function () {
  const cfg = window.APP_CONFIG;
  const backend = window.ChatBackend;

  const state = {
    isDemo: true,
    authMode: 'login',
    user: null,
    profiles: {},
    rooms: [],
    activeRoomId: null,
    messages: [],
    onlineUsers: [],
    roomFilter: '',
    selectedRegColor: cfg.AVATAR_COLORS[0],
    selectedEditColor: cfg.AVATAR_COLORS[0],
    selectedRoomIcon: cfg.ROOM_ICONS[0]
  };

  const els = {};

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTimeFa(iso) {
    try {
      const d = new Date(iso);
      return new Intl.DateTimeFormat('fa-IR', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(d);
    } catch (_) {
      return '';
    }
  }

  function formatDayFa(iso) {
    try {
      const d = new Date(iso);
      const today = new Date();
      if (d.toDateString() === today.toDateString()) return 'امروز';
      const yesterday = new Date(today);
      yesterday.setDate(today.getDate() - 1);
      if (d.toDateString() === yesterday.toDateString()) return 'دیروز';
      return new Intl.DateTimeFormat('fa-IR', {
        month: 'long',
        day: 'numeric'
      }).format(d);
    } catch (_) {
      return 'امروز';
    }
  }

  function showToast(msg, isError) {
    const t = document.createElement('div');
    t.className = 'toast' + (isError ? ' error' : '');
    t.textContent = msg;
    els.toastContainer.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  function renderColorSwatches(container, selectedColor, onSelect) {
    container.innerHTML = '';
    cfg.AVATAR_COLORS.forEach((color) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-swatch' + (color === selectedColor ? ' selected' : '');
      btn.style.backgroundColor = color;
      btn.setAttribute('aria-label', 'انتخاب رنگ ' + color);
      btn.addEventListener('click', () => {
        onSelect(color);
        renderColorSwatches(container, color, onSelect);
      });
      container.appendChild(btn);
    });
  }

  function renderEmojiPicker() {
    els.roomEmojiPicker.innerHTML = '';
    cfg.ROOM_ICONS.forEach((icon) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emoji-opt' + (icon === state.selectedRoomIcon ? ' selected' : '');
      btn.textContent = icon;
      btn.addEventListener('click', () => {
        state.selectedRoomIcon = icon;
        renderEmojiPicker();
      });
      els.roomEmojiPicker.appendChild(btn);
    });
  }

  function updateRegPreview() {
    const text =
      (els.regAvatarText.value || els.regDisplayName.value || 'ش').trim().slice(0, 2) || 'ش';
    els.regAvatarPreview.textContent = text;
    els.regAvatarPreview.style.backgroundColor = state.selectedRegColor;
  }

  function updateEditPreview() {
    const text =
      (els.editAvatarText.value || els.editDisplayName.value || 'ش').trim().slice(0, 2) || 'ش';
    els.editAvatarPreview.textContent = text;
    els.editAvatarPreview.style.backgroundColor = state.selectedEditColor;
  }

  function setAuthMode(mode) {
    state.authMode = mode;
    els.tabLogin.classList.toggle('active', mode === 'login');
    els.tabRegister.classList.toggle('active', mode === 'register');
    els.loginForm.classList.toggle('hidden', mode !== 'login');
    els.registerForm.classList.toggle('hidden', mode !== 'register');
    els.authError.classList.add('hidden');
  }

  function showAuthError(msg) {
    els.authError.textContent = msg;
    els.authError.classList.remove('hidden');
  }

  function openMobileSidebar() {
    els.sidebar.classList.add('open');
    els.drawerBackdrop.classList.remove('hidden');
  }

  function closeMobileSidebar() {
    els.sidebar.classList.remove('open');
    els.drawerBackdrop.classList.add('hidden');
  }

  function renderMeFooter() {
    if (!state.user) return;
    els.meAvatar.textContent = state.user.avatar_text;
    els.meAvatar.style.backgroundColor = state.user.avatar_color;
    els.meName.textContent = state.user.display_name;
    els.meHandle.textContent = '@' + state.user.username;
  }

  function renderRooms() {
    const q = state.roomFilter.trim().toLowerCase();
    const filtered = state.rooms.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q)
    );

    if (filtered.length === 0) {
      els.roomList.innerHTML =
        '<div style="padding:12px 8px;font-size:0.8rem;color:var(--text-muted);text-align:center;">اتاقی پیدا نشد</div>';
      return;
    }

    els.roomList.innerHTML = '';
    filtered.forEach((room) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'room-item' + (room.id === state.activeRoomId ? ' active' : '');
      btn.innerHTML =
        '<div class="room-icon">' +
        escapeHtml(room.icon || '💬') +
        '</div>' +
        '<div class="room-meta">' +
        '<div class="room-name">' +
        escapeHtml(room.name) +
        '</div>' +
        '<div class="room-desc">' +
        escapeHtml(room.description || 'اتاق گفتگوی گروهی') +
        '</div>' +
        '</div>';
      btn.addEventListener('click', () => {
        selectRoom(room.id);
        closeMobileSidebar();
      });
      els.roomList.appendChild(btn);
    });
  }

  function renderOnlineUsers() {
    const count = state.onlineUsers.length;
    els.sidebarOnlineCount.textContent = count + ' نفر آنلاین';
    els.headerOnlineCount.textContent = count + ' آنلاین';
    els.onlineList.innerHTML = '';

    state.onlineUsers.forEach((u) => {
      const row = document.createElement('div');
      row.className = 'online-item';
      const isMe = state.user && u.id === state.user.id;
      row.innerHTML =
        '<div class="online-avatar-wrap">' +
        '<div class="avatar-circle sm" style="background:' +
        escapeHtml(u.avatar_color || '#6366f1') +
        '">' +
        escapeHtml(u.avatar_text || '؟') +
        '</div>' +
        '<span class="status-dot"></span>' +
        '</div>' +
        '<div class="online-name">' +
        escapeHtml(u.display_name || u.username) +
        (isMe ? '<span class="online-tag">(شما)</span>' : '') +
        '</div>';
      els.onlineList.appendChild(row);
    });
  }

  function renderHeader() {
    const room = state.rooms.find((r) => r.id === state.activeRoomId);
    if (!room) {
      els.activeRoomIcon.textContent = '💬';
      els.activeRoomName.textContent = 'یک اتاق انتخاب کنید';
      els.activeRoomDesc.textContent = '';
      return;
    }
    els.activeRoomIcon.textContent = room.icon || '💬';
    els.activeRoomName.textContent = room.name;
    els.activeRoomDesc.textContent = room.description || 'چت لحظه‌ای گروهی';
  }

  function statusSvg(status) {
    if (status === 'sending') {
      return (
        '<span class="msg-status" title="در حال ارسال">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
        '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>' +
        '<span>در حال ارسال</span></span>'
      );
    }
    return (
      '<span class="msg-status" title="ارسال شده">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">' +
      '<path d="M18 7l-8.5 8.5L5 11"/><path d="M22 7l-8.5 8.5L12 14"/></svg>' +
      '<span>ارسال شده</span></span>'
    );
  }

  function renderMessages(shouldScroll) {
    if (!state.messages.length) {
      els.messagesContainer.innerHTML =
        '<div class="empty-state">' +
        '<div class="emoji">✨</div>' +
        '<h4>هنوز پیامی در این اتاق نیست</h4>' +
        '<p>اولین پیام را بفرستید تا گفتگو شروع شود.</p>' +
        '</div>';
      return;
    }

    els.messagesContainer.innerHTML = '';
    let lastDay = '';

    state.messages.forEach((msg) => {
      const dayLabel = formatDayFa(msg.created_at);
      if (dayLabel !== lastDay) {
        const div = document.createElement('div');
        div.className = 'date-divider';
        div.textContent = dayLabel;
        els.messagesContainer.appendChild(div);
        lastDay = dayLabel;
      }

      const isMine = state.user && msg.user_id === state.user.id;
      const sender =
        (isMine ? state.user : state.profiles[msg.user_id]) || {
          display_name: 'کاربر',
          avatar_text: 'ک',
          avatar_color: '#64748b'
        };

      const row = document.createElement('div');
      row.className = 'msg-row ' + (isMine ? 'mine' : 'theirs');

      const avatarHtml =
        '<div class="avatar-circle sm" style="background:' +
        escapeHtml(sender.avatar_color) +
        '">' +
        escapeHtml(sender.avatar_text) +
        '</div>';

      const senderNameHtml = isMine
        ? ''
        : '<div class="msg-sender" style="color:' +
          escapeHtml(sender.avatar_color) +
          '">' +
          escapeHtml(sender.display_name) +
          '</div>';

      const bubbleHtml =
        '<div class="msg-bubble">' +
        senderNameHtml +
        '<div class="msg-text">' +
        escapeHtml(msg.content) +
        '</div>' +
        '<div class="msg-meta">' +
        '<span>' +
        escapeHtml(formatTimeFa(msg.created_at)) +
        '</span>' +
        (isMine ? statusSvg(msg._status || 'sent') : '') +
        '</div>' +
        '</div>';

      row.innerHTML = avatarHtml + bubbleHtml;
      els.messagesContainer.appendChild(row);
    });

    if (shouldScroll) {
      els.messagesContainer.scrollTop = els.messagesContainer.scrollHeight;
    }
  }

  async function selectRoom(roomId) {
    state.activeRoomId = roomId;
    renderRooms();
    renderHeader();
    try {
      state.messages = await backend.fetchMessages(roomId);
      renderMessages(true);
    } catch (err) {
      showToast(err.message || 'خطا در دریافت پیام‌ها', true);
    }
  }

  async function enterApp(user) {
    state.user = user;
    els.authScreen.classList.add('hidden');
    els.appShell.classList.remove('hidden');
    els.headerDemoBadge.classList.toggle('hidden', !state.isDemo);

    renderMeFooter();
    state.profiles = await backend.fetchProfilesMap();
    state.profiles[user.id] = user;
    state.rooms = await backend.fetchRooms();

    if (state.rooms.length > 0) {
      await selectRoom(state.rooms[0].id);
    } else {
      renderRooms();
      renderHeader();
    }

    backend.subscribeRealtime({
      currentUser: user,
      onNewMessage: (newMsg) => {
        if (newMsg.room_id !== state.activeRoomId) return;
        const alreadyExists = state.messages.some((m) => m.id === newMsg.id);
        if (alreadyExists) return;
        state.messages.push(newMsg);
        renderMessages(true);
      },
      onNewRoom: (newRoom) => {
        if (state.rooms.some((r) => r.id === newRoom.id)) return;
        state.rooms.push(newRoom);
        renderRooms();
      },
      onProfileChange: (prof) => {
        if (prof && prof.id) {
          state.profiles[prof.id] = prof;
          renderMessages(false);
        }
      },
      onPresenceSync: (online) => {
        state.onlineUsers = online;
        renderOnlineUsers();
      }
    });
  }

  async function handleSendMessage() {
    const text = els.messageInput.value;
    if (!text.trim() || !state.activeRoomId || !state.user) return;

    const tempId = 'tmp_' + Date.now();
    const optimisticMsg = {
      id: tempId,
      room_id: state.activeRoomId,
      user_id: state.user.id,
      content: text.trim(),
      created_at: new Date().toISOString(),
      _status: 'sending'
    };

    els.messageInput.value = '';
    els.messageInput.style.height = 'auto';
    state.messages.push(optimisticMsg);
    renderMessages(true);

    try {
      const saved = await backend.sendMessage({
        roomId: state.activeRoomId,
        userId: state.user.id,
        content: text
      });
      const idx = state.messages.findIndex((m) => m.id === tempId);
      if (idx !== -1 && saved) {
        const dupIdx = state.messages.findIndex((m) => m.id === saved.id);
        if (dupIdx !== -1 && dupIdx !== idx) {
          state.messages.splice(idx, 1);
        } else {
          state.messages[idx] = { ...saved, _status: 'sent' };
        }
      }
      renderMessages(true);
    } catch (err) {
      state.messages = state.messages.filter((m) => m.id !== tempId);
      renderMessages(false);
      showToast(err.message || 'ارسال پیام ناموفق بود', true);
    }
  }

  function bindEvents() {
    els.tabLogin.addEventListener('click', () => setAuthMode('login'));
    els.tabRegister.addEventListener('click', () => setAuthMode('register'));

    els.regDisplayName.addEventListener('input', updateRegPreview);
    els.regAvatarText.addEventListener('input', updateRegPreview);
    els.editDisplayName.addEventListener('input', updateEditPreview);
    els.editAvatarText.addEventListener('input', updateEditPreview);

    els.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      els.authError.classList.add('hidden');
      els.loginSubmitBtn.disabled = true;
      try {
        const user = await backend.login({
          username: els.loginUsername.value,
          password: els.loginPassword.value
        });
        await enterApp(user);
      } catch (err) {
        showAuthError(err.message);
      } finally {
        els.loginSubmitBtn.disabled = false;
      }
    });

    els.registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      els.authError.classList.add('hidden');
      els.regSubmitBtn.disabled = true;
      try {
        const user = await backend.register({
          username: els.regUsername.value,
          password: els.regPassword.value,
          displayName: els.regDisplayName.value,
          inviteCode: els.regInviteCode.value,
          avatarText: els.regAvatarText.value,
          avatarColor: state.selectedRegColor
        });
        showToast('خوش آمدید، ' + user.display_name + '!');
        await enterApp(user);
      } catch (err) {
        showAuthError(err.message);
      } finally {
        els.regSubmitBtn.disabled = false;
      }
    });

    els.quickDemoBtn.addEventListener('click', async () => {
      const user = await backend.quickDemoLogin();
      showToast('وارد حالت پیش‌نمایش محلی شدید.');
      await enterApp(user);
    });

    els.roomSearchInput.addEventListener('input', (e) => {
      state.roomFilter = e.target.value;
      renderRooms();
    });

    els.mobileMenuBtn.addEventListener('click', openMobileSidebar);
    els.drawerBackdrop.addEventListener('click', closeMobileSidebar);

    // Send & Enter / Shift+Enter
    els.sendBtn.addEventListener('click', handleSendMessage);
    els.messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    });
    els.messageInput.addEventListener('input', () => {
      els.messageInput.style.height = 'auto';
      els.messageInput.style.height = Math.min(els.messageInput.scrollHeight, 130) + 'px';
    });

    // New Room Modal
    const openNewRoom = () => {
      els.newRoomName.value = '';
      els.newRoomDesc.value = '';
      state.selectedRoomIcon = cfg.ROOM_ICONS[0];
      renderEmojiPicker();
      els.newRoomModal.classList.remove('hidden');
      els.newRoomName.focus();
    };
    els.openNewRoomBtn.addEventListener('click', openNewRoom);
    els.openNewRoomInlineBtn.addEventListener('click', openNewRoom);
    els.closeNewRoomBtn.addEventListener('click', () => els.newRoomModal.classList.add('hidden'));
    els.cancelNewRoomBtn.addEventListener('click', () => els.newRoomModal.classList.add('hidden'));

    els.newRoomForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const room = await backend.createRoom({
          name: els.newRoomName.value,
          icon: state.selectedRoomIcon,
          description: els.newRoomDesc.value,
          userId: state.user.id
        });
        if (!state.rooms.some((r) => r.id === room.id)) {
          state.rooms.push(room);
        }
        els.newRoomModal.classList.add('hidden');
        await selectRoom(room.id);
        closeMobileSidebar();
        showToast('اتاق «' + room.name + '» ساخته شد.');
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Edit Profile Modal
    els.openProfileBtn.addEventListener('click', () => {
      if (!state.user) return;
      els.editDisplayName.value = state.user.display_name;
      els.editAvatarText.value = state.user.avatar_text;
      state.selectedEditColor = state.user.avatar_color;
      renderColorSwatches(els.editColorSwatches, state.selectedEditColor, (c) => {
        state.selectedEditColor = c;
        updateEditPreview();
      });
      updateEditPreview();
      els.profileModal.classList.remove('hidden');
    });

    els.closeProfileBtn.addEventListener('click', () => els.profileModal.classList.add('hidden'));
    els.cancelProfileBtn.addEventListener('click', () => els.profileModal.classList.add('hidden'));

    els.profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const updated = await backend.updateProfile(state.user.id, {
          display_name: els.editDisplayName.value,
          avatar_text: els.editAvatarText.value,
          avatar_color: state.selectedEditColor
        });
        state.user = updated;
        state.profiles[updated.id] = updated;
        state.onlineUsers = state.onlineUsers.map((u) => (u.id === updated.id ? updated : u));
        await backend.updatePresence(updated);
        renderMeFooter();
        renderOnlineUsers();
        renderMessages(false);
        els.profileModal.classList.add('hidden');
        showToast('پروفایل شما به‌روزرسانی شد.');
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Logout
    els.logoutBtn.addEventListener('click', async () => {
      await backend.logout();
      state.user = null;
      state.messages = [];
      els.appShell.classList.add('hidden');
      els.authScreen.classList.remove('hidden');
      closeMobileSidebar();
      showToast('از حساب کاربری خارج شدید.');
    });
  }

  async function bootstrap() {
    [
      'authScreen', 'appShell', 'demoPill', 'quickDemoBtn', 'authError',
      'tabLogin', 'tabRegister', 'loginForm', 'registerForm',
      'loginUsername', 'loginPassword', 'loginSubmitBtn',
      'regUsername', 'regPassword', 'regDisplayName', 'regInviteCode',
      'regAvatarText', 'regAvatarPreview', 'regColorSwatches', 'regSubmitBtn',
      'sidebar', 'drawerBackdrop', 'mobileMenuBtn', 'roomSearchInput',
      'roomList', 'onlineList', 'sidebarOnlineCount', 'headerOnlineCount',
      'headerDemoBadge', 'meAvatar', 'meName', 'meHandle',
      'activeRoomIcon', 'activeRoomName', 'activeRoomDesc',
      'messagesContainer', 'messageInput', 'sendBtn',
      'openNewRoomBtn', 'openNewRoomInlineBtn', 'newRoomModal', 'newRoomForm',
      'newRoomName', 'newRoomDesc', 'roomEmojiPicker', 'closeNewRoomBtn', 'cancelNewRoomBtn',
      'openProfileBtn', 'profileModal', 'profileForm', 'editDisplayName',
      'editAvatarText', 'editAvatarPreview', 'editColorSwatches',
      'closeProfileBtn', 'cancelProfileBtn', 'logoutBtn', 'toastContainer'
    ].forEach((id) => { els[id] = $(id); });

    const info = backend.init();
    state.isDemo = info.isDemo;

    els.demoPill.classList.toggle('hidden', !state.isDemo);
    els.quickDemoBtn.classList.toggle('hidden', !state.isDemo);

    renderColorSwatches(els.regColorSwatches, state.selectedRegColor, (c) => {
      state.selectedRegColor = c;
      updateRegPreview();
    });
    updateRegPreview();
    bindEvents();

    // Register Service Worker for PWA when hosted over http/https
    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    const existing = await backend.getSessionUser();
    if (existing) {
      await enterApp(existing);
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
