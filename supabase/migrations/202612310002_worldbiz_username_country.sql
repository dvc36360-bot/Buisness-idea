alter table public.player_profiles
  add column if not exists username text,
  add column if not exists country text;

create unique index if not exists player_profiles_username_lower_uidx
  on public.player_profiles (lower(username))
  where username is not null;

create or replace function public.handle_new_worldbiz_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_username text;
  v_country text;
begin
  v_username := lower(coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(new.email, '@', 1)));
  v_country := nullif(new.raw_user_meta_data ->> 'country', '');

  insert into public.player_profiles (id, display_name, username, country)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(new.email, '@', 1), 'Player'),
    v_username,
    v_country
  )
  on conflict (id) do update
    set username = excluded.username,
        country = excluded.country,
        display_name = excluded.display_name;

  return new;
end;
$function$;

revoke all on function public.handle_new_worldbiz_user() from public, anon, authenticated;
