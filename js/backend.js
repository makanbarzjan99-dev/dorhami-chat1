// =========================================================
// لایه بک‌اند: اتصال واقعی به Supabase (Auth + Postgres + Realtime + Presence)
// به همراه حالت پیش‌نمایش محلی (LocalStorage) برای تست فوری بدون نیاز به سرور
// =========================================================
window.ChatBackend = (function () {
  const cfg = window.APP_CONFIG;
  const isSupabaseConfigured =
    typeof cfg.SUPABASE_URL === 'string' &&
    cfg.SUPABASE_URL.startsWith('https://') &&
    !cfg.SUPABASE_URL.includes('YOUR_SUPABASE_URL') &&
    typeof cfg.SUPABASE_ANON_KEY === 'string' &&
    !cfg.SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY') &&
    typeof window.supabase !== 'undefined';

  const STORAGE_KEY = 'dorhami_demo_db_v1';
  let sb = null;
  let realtimeChannel = null;
  let presenceChannel = null;

  function safeGetStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeSetStorage(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch (_) {}
  }

  function makeId(prefix) {
    return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  }

  function loadDemoDB() {
    const raw = safeGetStorage(STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch (_) {}
    }
    const now = Date.now();
    const initial = {
      sessionUserId: null,
      users: [
        {
          id: 'u_ali',
          username: 'ali',
          password: '123',
          display_name: 'علی رضایی',
          avatar_text: 'ع',
          avatar_color: '#10b981'
        },
        {
          id: 'u_sara',
          username: 'sara',
          password: '123',
          display_name: 'سارا محمدی',
          avatar_text: 'س',
          avatar_color: '#ec4899'
        },
        {
          id: 'u_reza',
          username: 'reza',
          password: '123',
          display_name: 'رضا کریمی',
          avatar_text: 'ر',
          avatar_color: '#f59e0b'
        }
      ],
      rooms: [
        {
          id: 'r_general',
          name: 'دورهمی عمومی',
          icon: '💬',
          description: 'گفتگوی آزاد همه دوستان',
          created_at: new Date(now - 3600000 * 5).toISOString()
        },
        {
          id: 'r_games',
          name: 'گیم و سرگرمی',
          icon: '🎮',
          description: 'هماهنگی بازی‌های شبانه',
          created_at: new Date(now - 3600000 * 4).toISOString()
        },
        {
          id: 'r_weekend',
          name: 'قرار آخر هفته',
          icon: '☕',
          description: 'برنامه‌ریزی کافه و بیرون رفتن',
          created_at: new Date(now - 3600000 * 2).toISOString()
        }
      ],
      messages: [
        {
          id: 'm_1',
          room_id: 'r_general',
          user_id: 'u_ali',
          content: 'سلام بچه‌ها! این پیام‌رسان جدیدمون چقدر سریع و تمیزه 🔥',
          created_at: new Date(now - 60000 * 22).toISOString()
        },
        {
          id: 'm_2',
          room_id: 'r_general',
          user_id: 'u_sara',
          content: 'واقعاً عالیه، بدون نصب هیچ برنامه‌ای فقط با لینک باز شد! روی گوشی هم Add to Home Screen زدم.',
          created_at: new Date(now - 60000 * 15).toISOString()
        },
        {
          id: 'm_3',
          room_id: 'r_games',
          user_id: 'u_reza',
          content: 'امشب ساعت ۱۰ پایه‌اید بریم بازی؟',
          created_at: new Date(now - 60000 * 35).toISOString()
        },
        {
          id: 'm_4',
          room_id: 'r_weekend',
          user_id: 'u_sara',
          content: 'پنج‌شنبه عصر بریم کافه نزدیک پارک؟',
          created_at: new Date(now - 60000 * 50).toISOString()
        }
      ]
    };
    safeSetStorage(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }

  function saveDemoDB(db) {
    safeSetStorage(STORAGE_KEY, JSON.stringify(db));
  }

  function toEmail(username) {
    const clean = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    return clean + '@dorhami.local';
  }

  function init() {
    if (isSupabaseConfigured && !sb) {
      sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    }
    return { isDemo: !isSupabaseConfigured };
  }

  async function getSessionUser() {
    if (!isSupabaseConfigured) {
      const db = loadDemoDB();
      if (!db.sessionUserId) return null;
      return db.users.find((u) => u.id === db.sessionUserId) || null;
    }

    const { data: sessionData } = await sb.auth.getSession();
    const authUser = sessionData && sessionData.session ? sessionData.session.user : null;
    if (!authUser) return null;

    const { data: profile, error } = await sb
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .single();

    if (error || !profile) return null;
    return profile;
  }

  async function login({ username, password }) {
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser || !password) {
      throw new Error('لطفاً نام کاربری و رمز عبور را وارد کنید.');
    }

    if (!isSupabaseConfigured) {
      const db = loadDemoDB();
      const found = db.users.find(
        (u) => u.username.toLowerCase() === cleanUser && u.password === password
      );
      if (!found) {
        throw new Error('نام کاربری یا رمز عبور اشتباه است. می‌توانید از تب عضویت حساب بسازید.');
      }
      db.sessionUserId = found.id;
      saveDemoDB(db);
      return found;
    }

    const { data, error } = await sb.auth.signInWithPassword({
      email: toEmail(cleanUser),
      password
    });
    if (error) {
      throw new Error('نام کاربری یا رمز عبور اشتباه است.');
    }

    const { data: profile, error: pErr } = await sb
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();
    if (pErr) throw new Error('خطا در دریافت پروفایل کاربری.');
    return profile;
  }

  async function register({ username, password, displayName, inviteCode, avatarText, avatarColor }) {
    const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (cleanUser.length < 3) {
      throw new Error('نام کاربری باید حداقل ۳ کاراکتر انگلیسی (حروف یا عدد) باشد.');
    }
    if (!password || password.length < 6) {
      throw new Error('رمز عبور باید حداقل ۶ کاراکتر باشد.');
    }
    if (!displayName.trim()) {
      throw new Error('لطفاً نام نمایشی خود را وارد کنید.');
    }

    const finalAvatarText = (avatarText || displayName.trim().slice(0, 2)).trim().slice(0, 2);

    if (!isSupabaseConfigured) {
      if (inviteCode.trim().toLowerCase() !== cfg.DEMO_INVITE_CODE.toLowerCase()) {
        throw new Error('کد دعوت نامعتبر است. کد آزمایشی: ' + cfg.DEMO_INVITE_CODE);
      }
      const db = loadDemoDB();
      if (db.users.some((u) => u.username.toLowerCase() === cleanUser)) {
        throw new Error('این نام کاربری قبلاً ثبت شده است.');
      }
      const newUser = {
        id: makeId('u'),
        username: cleanUser,
        password,
        display_name: displayName.trim(),
        avatar_text: finalAvatarText,
        avatar_color: avatarColor || cfg.AVATAR_COLORS[0]
      };
      db.users.push(newUser);
      db.sessionUserId = newUser.id;
      saveDemoDB(db);
      return newUser;
    }

    const { data: validCode, error: rpcErr } = await sb.rpc('verify_invite_code', {
      p_code: inviteCode.trim()
    });
    if (rpcErr || !validCode) {
      throw new Error('کد دعوت واردشده صحیح نیست.');
    }

    const { data: signUpData, error: signErr } = await sb.auth.signUp({
      email: toEmail(cleanUser),
      password
    });
    if (signErr || !signUpData.user) {
      throw new Error(signErr ? signErr.message : 'ثبت‌نام انجام نشد. احتمالاً نام کاربری تکراری است.');
    }

    const profileRow = {
      id: signUpData.user.id,
      username: cleanUser,
      display_name: displayName.trim(),
      avatar_text: finalAvatarText,
      avatar_color: avatarColor || cfg.AVATAR_COLORS[0]
    };

    const { data: inserted, error: profErr } = await sb
      .from('profiles')
      .insert(profileRow)
      .select()
      .single();

    if (profErr) {
      throw new Error('ساخت پروفایل با خطا مواجه شد: ' + profErr.message);
    }
    return inserted;
  }

  async function quickDemoLogin() {
    const db = loadDemoDB();
    let guest = db.users.find((u) => u.username === 'makan');
    if (!guest) {
      guest = {
        id: makeId('u'),
        username: 'makan',
        password: '123456',
        display_name: 'کاربر مهمان',
        avatar_text: 'ش',
        avatar_color: '#6366f1'
      };
      db.users.push(guest);
    }
    db.sessionUserId = guest.id;
    saveDemoDB(db);
    return guest;
  }

  async function logout() {
    if (!isSupabaseConfigured) {
      const db = loadDemoDB();
      db.sessionUserId = null;
      saveDemoDB(db);
      return;
    }
    if (realtimeChannel) sb.removeChannel(realtimeChannel);
    if (presenceChannel) sb.removeChannel(presenceChannel);
    await sb.auth.signOut();
  }

  async function updateProfile(userId, { display_name, avatar_text, avatar_color }) {
    const cleanText = (avatar_text || display_name.slice(0, 2)).trim().slice(0, 2);
    if (!isSupabaseConfigured) {
      const db = loadDemoDB();
      const idx = db.users.findIndex((u) => u.id === userId);
      if (idx === -1) throw new Error('کاربر یافت نشد.');
      db.users[idx] = {
        ...db.users[idx],
        display_name: display_name.trim(),
        avatar_text: cleanText,
        avatar_color
      };
      saveDemoDB(db);
      return db.users[idx];
    }

    const { data, error } = await sb
      .from('profiles')
      .update({
        display_name: display_name.trim(),
        avatar_text: cleanText,
        avatar_color
      })
      .eq('id', userId)
      .select()
      .single();
    if (error) throw new Error('خطا در ذخیره پروفایل.');
    return data;
  }

  async function fetchProfilesMap() {
    if (!isSupabaseConfigured) {
      const db = loadDemoDB();
      const map = {};
      db.users.forEach((u) => { map[u.id] = u; });
      return map;
    }
    const { data, error } = await sb.from('profiles').select('*');
    if (error) return {};
    const map = {};
    (data || []).forEach((p) => { map[p.id] = p; });
    return map;
  }

  async function fetchRooms() {
    if (!isSupabaseConfigured) {
      return loadDemoDB().rooms;
    }
    const { data, error } = await sb
      .from('rooms')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) throw new Error('خطا در بارگذاری اتاق‌ها.');
    return data || [];
  }

  async function createRoom({ name, icon, description, userId }) {
    if (!name.trim()) throw new Error('نام اتاق نمی‌تواند خالی باشد.');
    if (!isSupabaseConfigured) {
      const db = loadDemoDB();
      const room = {
        id: makeId('r'),
        name: name.trim(),
        icon: icon || '💬',
        description: (description || '').trim(),
        created_by: userId,
        created_at: new Date().toISOString()
      };
      db.rooms.push(room);
      saveDemoDB(db);
      return room;
    }
    const { data, error } = await sb
      .from('rooms')
      .insert({
        name: name.trim(),
        icon: icon || '💬',
        description: (description || '').trim(),
        created_by: userId
      })
      .select()
      .single();
    if (error) throw new Error('ساخت اتاق جدید انجام نشد.');
    return data;
  }

  async function fetchMessages(roomId) {
    if (!isSupabaseConfigured) {
      const db = loadDemoDB();
      return db.messages.filter((m) => m.room_id === roomId);
    }
    const { data, error } = await sb
      .from('messages')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })
      .limit(200);
    if (error) throw new Error('خطا در دریافت تاریخچه پیام‌ها.');
    return data || [];
  }

  async function sendMessage({ roomId, userId, content }) {
    const clean = content.trim();
    if (!clean) return null;

    if (!isSupabaseConfigured) {
      await new Promise((r) => setTimeout(r, 260));
      const db = loadDemoDB();
      const msg = {
        id: makeId('m'),
        room_id: roomId,
        user_id: userId,
        content: clean,
        created_at: new Date().toISOString()
      };
      db.messages.push(msg);
      saveDemoDB(db);
      return msg;
    }

    const { data, error } = await sb
      .from('messages')
      .insert({
        room_id: roomId,
        user_id: userId,
        content: clean
      })
      .select()
      .single();
    if (error) throw new Error('ارسال پیام با خطا مواجه شد.');
    return data;
  }

  function subscribeRealtime({ currentUser, onNewMessage, onNewRoom, onProfileChange, onPresenceSync }) {
    if (!isSupabaseConfigured) {
      const db = loadDemoDB();
      const onlineSample = [
        currentUser,
        ...db.users.filter((u) => u.id !== currentUser.id).slice(0, 2)
      ];
      onPresenceSync(onlineSample);
      return;
    }

    if (realtimeChannel) sb.removeChannel(realtimeChannel);
    if (presenceChannel) sb.removeChannel(presenceChannel);

    realtimeChannel = sb
      .channel('dorhami-db-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => onNewMessage && onNewMessage(payload.new)
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'rooms' },
        (payload) => onNewRoom && onNewRoom(payload.new)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        (payload) => onProfileChange && onProfileChange(payload.new)
      )
      .subscribe();

    presenceChannel = sb.channel('dorhami-presence', {
      config: { presence: { key: currentUser.id } }
    });

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        const users = [];
        Object.keys(state).forEach((key) => {
          const entries = state[key];
          if (entries && entries.length > 0) {
            users.push(entries[0]);
          }
        });
        onPresenceSync && onPresenceSync(users);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({
            id: currentUser.id,
            username: currentUser.username,
            display_name: currentUser.display_name,
            avatar_text: currentUser.avatar_text,
            avatar_color: currentUser.avatar_color
          });
        }
      });
  }

  async function updatePresence(user) {
    if (isSupabaseConfigured && presenceChannel) {
      await presenceChannel.track({
        id: user.id,
        username: user.username,
        display_name: user.display_name,
        avatar_text: user.avatar_text,
        avatar_color: user.avatar_color
      });
    }
  }

  return {
    init,
    getSessionUser,
    login,
    register,
    quickDemoLogin,
    logout,
    updateProfile,
    fetchProfilesMap,
    fetchRooms,
    createRoom,
    fetchMessages,
    sendMessage,
    subscribeRealtime,
    updatePresence
  };
})();
