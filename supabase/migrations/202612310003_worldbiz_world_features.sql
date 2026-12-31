-- WorldBiz business customization, global meetings, messaging and player marketplace
alter table public.player_businesses
  add column if not exists business_idea text not null default '',
  add column if not exists description text not null default '',
  add column if not exists logo_url text,
  add column if not exists country text not null default 'South Africa',
  add column if not exists enabled_functions jsonb not null default '["sales","inventory","marketing"]'::jsonb,
  add column if not exists is_public boolean not null default false,
  add column if not exists website_content jsonb not null default '{"published":false,"headline":"Welcome to our business","about":"","services":[],"contact":""}'::jsonb;

create table if not exists public.world_meetings (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 100),
  agenda text not null default '',
  starts_at timestamptz not null default now(),
  status text not null default 'scheduled' check (status in ('scheduled','live','ended','cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists world_meetings_starts_idx on public.world_meetings(starts_at);
create index if not exists world_meetings_host_idx on public.world_meetings(host_id);

create table if not exists public.meeting_participants (
  meeting_id uuid not null references public.world_meetings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (meeting_id,user_id)
);
create index if not exists meeting_participants_user_idx on public.meeting_participants(user_id);

create table if not exists public.meeting_messages (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.world_meetings(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  message text not null check (char_length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists meeting_messages_room_time_idx on public.meeting_messages(meeting_id,created_at);

create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.player_businesses(id) on delete cascade,
  seller_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 100),
  description text not null default '',
  price numeric(14,2) not null check (price >= 0),
  quantity integer not null default 1 check (quantity >= 0),
  country text not null default 'South Africa',
  status text not null default 'active' check (status in ('active','paused','sold_out')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists marketplace_active_idx on public.marketplace_listings(status,country,created_at desc);
create index if not exists marketplace_seller_idx on public.marketplace_listings(seller_id);

create table if not exists public.marketplace_orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.marketplace_listings(id),
  buyer_id uuid not null references auth.users(id) on delete cascade,
  seller_id uuid not null references auth.users(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  total_price numeric(14,2) not null check (total_price >= 0),
  status text not null default 'requested' check (status in ('requested','accepted','rejected','completed','cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists marketplace_orders_buyer_idx on public.marketplace_orders(buyer_id,created_at desc);
create index if not exists marketplace_orders_seller_idx on public.marketplace_orders(seller_id,created_at desc);

alter table public.world_meetings enable row level security;
alter table public.meeting_participants enable row level security;
alter table public.meeting_messages enable row level security;
alter table public.marketplace_listings enable row level security;
alter table public.marketplace_orders enable row level security;

grant select,insert,update,delete on public.world_meetings to authenticated;
grant select,insert,delete on public.meeting_participants to authenticated;
grant select,insert on public.meeting_messages to authenticated;
grant select,insert,update,delete on public.marketplace_listings to authenticated;
grant select,insert,update on public.marketplace_orders to authenticated;

drop policy if exists "Players can discover scheduled and live meetings" on public.world_meetings;
create policy "Players can discover scheduled and live meetings" on public.world_meetings
for select to authenticated using (status in ('scheduled','live') or host_id = (select auth.uid()));
drop policy if exists "Players can host meetings" on public.world_meetings;
create policy "Players can host meetings" on public.world_meetings for insert to authenticated
with check (host_id = (select auth.uid()));
drop policy if exists "Hosts can update meetings" on public.world_meetings;
create policy "Hosts can update meetings" on public.world_meetings for update to authenticated
using (host_id = (select auth.uid())) with check (host_id = (select auth.uid()));
drop policy if exists "Hosts can delete meetings" on public.world_meetings;
create policy "Hosts can delete meetings" on public.world_meetings for delete to authenticated
using (host_id = (select auth.uid()));

drop policy if exists "Players can see meeting members" on public.meeting_participants;
create policy "Players can see meeting members" on public.meeting_participants for select to authenticated
using (user_id = (select auth.uid()) or exists (
  select 1 from public.world_meetings m where m.id = meeting_id and m.host_id = (select auth.uid())
));
drop policy if exists "Players can join scheduled meetings" on public.meeting_participants;
create policy "Players can join scheduled meetings" on public.meeting_participants for insert to authenticated
with check (user_id = (select auth.uid()) and exists (
  select 1 from public.world_meetings m where m.id = meeting_id and m.status in ('scheduled','live')
));
drop policy if exists "Players can leave meetings" on public.meeting_participants;
create policy "Players can leave meetings" on public.meeting_participants for delete to authenticated
using (user_id = (select auth.uid()) or exists (
  select 1 from public.world_meetings m where m.id = meeting_id and m.host_id = (select auth.uid())
));

drop policy if exists "Meeting members can read messages" on public.meeting_messages;
create policy "Meeting members can read messages" on public.meeting_messages for select to authenticated
using (exists (select 1 from public.world_meetings m where m.id = meeting_id and m.host_id = (select auth.uid()))
or exists (select 1 from public.meeting_participants mp where mp.meeting_id = meeting_id and mp.user_id = (select auth.uid())));
drop policy if exists "Meeting members can send messages" on public.meeting_messages;
create policy "Meeting members can send messages" on public.meeting_messages for insert to authenticated
with check (sender_id = (select auth.uid()) and (
  exists (select 1 from public.world_meetings m where m.id = meeting_id and m.host_id = (select auth.uid()))
  or exists (select 1 from public.meeting_participants mp where mp.meeting_id = meeting_id and mp.user_id = (select auth.uid()))
));

drop policy if exists "Everyone can view active listings" on public.marketplace_listings;
create policy "Everyone can view active listings" on public.marketplace_listings for select to authenticated
using (status = 'active' or seller_id = (select auth.uid()));
drop policy if exists "Business owners can create listings" on public.marketplace_listings;
create policy "Business owners can create listings" on public.marketplace_listings for insert to authenticated
with check (seller_id = (select auth.uid()) and exists (
  select 1 from public.player_businesses b where b.id = business_id and b.owner_id = (select auth.uid())
));
drop policy if exists "Business owners can update listings" on public.marketplace_listings;
create policy "Business owners can update listings" on public.marketplace_listings for update to authenticated
using (seller_id = (select auth.uid()) and exists (
  select 1 from public.player_businesses b where b.id = business_id and b.owner_id = (select auth.uid())
))
with check (seller_id = (select auth.uid()) and exists (
  select 1 from public.player_businesses b where b.id = business_id and b.owner_id = (select auth.uid())
));
drop policy if exists "Business owners can delete listings" on public.marketplace_listings;
create policy "Business owners can delete listings" on public.marketplace_listings for delete to authenticated
using (seller_id = (select auth.uid()));

drop policy if exists "Order parties can view orders" on public.marketplace_orders;
create policy "Order parties can view orders" on public.marketplace_orders for select to authenticated
using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()));
drop policy if exists "Buyers can request listings" on public.marketplace_orders;
create policy "Buyers can request listings" on public.marketplace_orders for insert to authenticated
with check (buyer_id = (select auth.uid()) and buyer_id <> seller_id and exists (
  select 1 from public.marketplace_listings l where l.id = listing_id and l.seller_id = seller_id and l.status = 'active' and l.quantity >= quantity
));
drop policy if exists "Sellers can update order status" on public.marketplace_orders;
create policy "Sellers can update order status" on public.marketplace_orders for update to authenticated
using (seller_id = (select auth.uid())) with check (seller_id = (select auth.uid()));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='world_meetings') then alter publication supabase_realtime add table public.world_meetings; end if;
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='meeting_participants') then alter publication supabase_realtime add table public.meeting_participants; end if;
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='meeting_messages') then alter publication supabase_realtime add table public.meeting_messages; end if;
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='marketplace_listings') then alter publication supabase_realtime add table public.marketplace_listings; end if;
  end if;
end $$;

-- Public business website pages. Only published page content is discoverable.
create table if not exists public.world_business_pages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.player_businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  business_name text not null,
  business_type text not null,
  country text not null default 'South Africa',
  slug text not null unique,
  page_content jsonb not null default '{}'::jsonb,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists world_business_pages_public_idx on public.world_business_pages(published,country,updated_at desc);
alter table public.world_business_pages enable row level security;
grant select,insert,update,delete on public.world_business_pages to authenticated;
drop policy if exists "Published business pages are discoverable" on public.world_business_pages;
create policy "Published business pages are discoverable" on public.world_business_pages for select to authenticated
using (published = true or owner_id = (select auth.uid()));
drop policy if exists "Business owners create their pages" on public.world_business_pages;
create policy "Business owners create their pages" on public.world_business_pages for insert to authenticated
with check (owner_id = (select auth.uid()) and exists (select 1 from public.player_businesses b where b.id=business_id and b.owner_id=(select auth.uid())));
drop policy if exists "Business owners update their pages" on public.world_business_pages;
create policy "Business owners update their pages" on public.world_business_pages for update to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and exists (select 1 from public.player_businesses b where b.id=business_id and b.owner_id=(select auth.uid())));
drop policy if exists "Business owners delete their pages" on public.world_business_pages;
create policy "Business owners delete their pages" on public.world_business_pages for delete to authenticated
using (owner_id = (select auth.uid()));
do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime')
 and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='world_business_pages') then
   alter publication supabase_realtime add table public.world_business_pages;
 end if;
end $$;

-- Derive order prices from the listing and protect order identity fields.
create or replace function public.prepare_worldbiz_marketplace_order()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_listing record;
begin
  if tg_op = 'INSERT' then
    if new.buyer_id <> (select auth.uid()) then raise exception 'Buyer must be the signed-in player'; end if;
    select l.seller_id,l.price,l.quantity,l.status into v_listing
      from public.marketplace_listings l where l.id = new.listing_id;
    if not found or v_listing.status <> 'active' or v_listing.quantity < new.quantity then
      raise exception 'Listing is unavailable or does not have enough quantity';
    end if;
    if v_listing.seller_id = (select auth.uid()) then raise exception 'You cannot request your own listing'; end if;
    new.seller_id := v_listing.seller_id;
    new.unit_price := v_listing.price;
    new.total_price := v_listing.price * new.quantity;
    new.status := 'requested';
  else
    if new.buyer_id <> old.buyer_id or new.seller_id <> old.seller_id
      or new.listing_id <> old.listing_id or new.quantity <> old.quantity
      or new.unit_price <> old.unit_price or new.total_price <> old.total_price then
      raise exception 'Order details cannot be changed after creation';
    end if;
  end if;
  return new;
end;
$function$;
drop trigger if exists prepare_worldbiz_marketplace_order on public.marketplace_orders;
create trigger prepare_worldbiz_marketplace_order
before insert or update on public.marketplace_orders
for each row execute function public.prepare_worldbiz_marketplace_order();
