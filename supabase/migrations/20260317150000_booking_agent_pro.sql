create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(
    auth.jwt() -> 'app_metadata' ->> 'role' = 'admin',
    false
  );
$$;

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(10, 2) not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes > 0),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete restrict,
  customer_name text not null,
  customer_email text not null,
  booking_date date not null,
  start_time time not null,
  end_time time not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'cancelled')),
  created_at timestamptz not null default timezone('utc', now()),
  constraint bookings_time_order check (end_at > start_at)
);

create table if not exists public.agent_settings (
  id uuid primary key default gen_random_uuid(),
  system_prompt text not null default '',
  mode text not null default 'full_booking' check (mode in ('information_only', 'full_booking')),
  business_info text not null default '',
  opening_hours jsonb not null default '{
    "monday": {"is_open": true, "start": "09:00", "end": "18:00"},
    "tuesday": {"is_open": true, "start": "09:00", "end": "18:00"},
    "wednesday": {"is_open": true, "start": "09:00", "end": "18:00"},
    "thursday": {"is_open": true, "start": "09:00", "end": "18:00"},
    "friday": {"is_open": true, "start": "09:00", "end": "18:00"},
    "saturday": {"is_open": false, "start": "10:00", "end": "14:00"},
    "sunday": {"is_open": false, "start": "10:00", "end": "14:00"},
    "slot_interval_minutes": 30,
    "timezone": "UTC"
  }'::jsonb
);

create table if not exists public.chat_history (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  role text not null check (role in ('system', 'user', 'assistant', 'tool')),
  message text not null,
  tool_used text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_bookings_service_id on public.bookings(service_id);
create index if not exists idx_bookings_start_at on public.bookings(start_at);
create index if not exists idx_bookings_status on public.bookings(status);
create index if not exists idx_chat_history_session_created on public.chat_history(session_id, created_at desc);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'bookings_no_overlap'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_no_overlap
      exclude using gist (
        tstzrange(start_at, end_at, '[)') with &&
      )
      where (status in ('pending', 'confirmed'));
  end if;
end $$;

insert into public.agent_settings (system_prompt, mode, business_info)
select
  'You are BookingAgent Pro, an AI appointment assistant. Reply in the same language as the user. Always check availability before confirming a booking, never invent time slots, ask for missing details, and ask the user for explicit confirmation before creating a booking.',
  'full_booking',
  'BookingAgent Pro appointment system.'
where not exists (
  select 1 from public.agent_settings
);

alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.agent_settings enable row level security;
alter table public.chat_history enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'services'
      and policyname = 'public can read services'
  ) then
    create policy "public can read services"
    on public.services
    for select
    to anon, authenticated
    using (true);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'services'
      and policyname = 'admins can manage services'
  ) then
    create policy "admins can manage services"
    on public.services
    for all
    to authenticated
    using (public.is_admin())
    with check (public.is_admin());
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'bookings'
      and policyname = 'admins can manage bookings'
  ) then
    create policy "admins can manage bookings"
    on public.bookings
    for all
    to authenticated
    using (public.is_admin())
    with check (public.is_admin());
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'agent_settings'
      and policyname = 'admins can manage agent settings'
  ) then
    create policy "admins can manage agent settings"
    on public.agent_settings
    for all
    to authenticated
    using (public.is_admin())
    with check (public.is_admin());
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'chat_history'
      and policyname = 'admins can manage chat history'
  ) then
    create policy "admins can manage chat history"
    on public.chat_history
    for all
    to authenticated
    using (public.is_admin())
    with check (public.is_admin());
  end if;
end $$;
