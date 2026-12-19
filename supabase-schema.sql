-- =========================================================
-- اسکریپت کامل دیتابیس پیام‌رسان دورهمی (Supabase / Postgres)
-- این فایل را در بخش SQL Editor پنل Supabase اجرا کنید.
-- =========================================================

-- ۱. جدول تنظیمات برنامه (شامل کد دعوت اختصاصی گروه)
create table if not exists public.app_config (
  key text primary key,
  value text not null
);

-- کد دعوت پیش‌فرض گروه را اینجا تغییر دهید:
insert into public.app_config (key, value)
values ('invite_code', 'DOOSTAN2026')
on conflict (key) do update set value = excluded.value;

-- ۲. جدول پروفایل کاربران
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  avatar_text text not null,
  avatar_color text not null default '#6366f1',
  created_at timestamptz not null default now()
);

-- ۳. جدول اتاق‌ها و گروه‌های چت
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icon text not null default '💬',
  description text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ۴. جدول پیام‌ها
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) > 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_room_created
  on public.messages (room_id, created_at asc);

-- ۵. تابع امن بررسی کد دعوت (بدون افشای مستقیم جدول app_config)
create or replace function public.verify_invite_code(p_code text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.app_config
    where key = 'invite_code' and lower(trim(value)) = lower(trim(p_code))
  );
$$;

grant execute on function public.verify_invite_code(text) to anon, authenticated;

-- ۶. فعال‌سازی Row Level Security (RLS)
alter table public.app_config enable row level security;
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.messages enable row level security;

-- سیاست‌های دسترسی امن (فقط اعضای واردشده به گروه)
drop policy if exists "profiles_select_auth" on public.profiles;
create policy "profiles_select_auth" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id);

drop policy if exists "rooms_select_auth" on public.rooms;
create policy "rooms_select_auth" on public.rooms
  for select to authenticated using (true);

drop policy if exists "rooms_insert_auth" on public.rooms;
create policy "rooms_insert_auth" on public.rooms
  for insert to authenticated with check (true);

drop policy if exists "messages_select_auth" on public.messages;
create policy "messages_select_auth" on public.messages
  for select to authenticated using (true);

drop policy if exists "messages_insert_own" on public.messages;
create policy "messages_insert_own" on public.messages
  for insert to authenticated with check (auth.uid() = user_id);

-- ۷. فعال‌سازی چت لحظه‌ای (Supabase Realtime) روی جداول
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;

-- ۸. ساخت اتاق‌های پیش‌فرض برای شروع
insert into public.rooms (name, icon, description)
select 'دورهمی عمومی', '💬', 'گفتگوی آزاد همه دوستان'
where not exists (select 1 from public.rooms where name = 'دورهمی عمومی');

insert into public.rooms (name, icon, description)
select 'قرار و برنامه‌ریزی', '📅', 'هماهنگی قرارها و دورهمی‌ها'
where not exists (select 1 from public.rooms where name = 'قرار و برنامه‌ریزی');
