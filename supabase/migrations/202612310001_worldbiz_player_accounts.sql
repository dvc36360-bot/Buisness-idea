-- WorldBiz player accounts and saved business progress
create table if not exists public.player_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.player_businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  business_name text not null,
  business_type text not null default 'General',
  level integer not null default 1 check (level between 1 and 100),
  experience integer not null default 0 check (experience >= 0),
  cash numeric(14,2) not null default 1000 check (cash >= 0),
  stock integer not null default 0 check (stock >= 0),
  customers integer not null default 0 check (customers >= 0),
  employees integer not null default 0 check (employees >= 0),
  reputation integer not null default 50 check (reputation between 0 and 100),
  stress integer not null default 0 check (stress between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists player_businesses_owner_idx on public.player_businesses(owner_id);

create or replace function public.handle_new_worldbiz_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.player_profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1), 'Player')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_worldbiz_user() from public, anon, authenticated;

drop trigger if exists on_worldbiz_user_created on auth.users;
create trigger on_worldbiz_user_created
after insert on auth.users
for each row execute function public.handle_new_worldbiz_user();

alter table public.player_profiles enable row level security;
alter table public.player_businesses enable row level security;

grant select, update on public.player_profiles to authenticated;
grant select, insert, update, delete on public.player_businesses to authenticated;

create policy "Players can read own profile" on public.player_profiles
for select to authenticated using ((select auth.uid()) = id);

create policy "Players can update own profile" on public.player_profiles
for update to authenticated using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Players can read own businesses" on public.player_businesses
for select to authenticated using ((select auth.uid()) = owner_id);

create policy "Players can create own businesses" on public.player_businesses
for insert to authenticated with check ((select auth.uid()) = owner_id);

create policy "Players can update own businesses" on public.player_businesses
for update to authenticated using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create policy "Players can delete own businesses" on public.player_businesses
for delete to authenticated using ((select auth.uid()) = owner_id);
