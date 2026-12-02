-- ASCENT Crew Lab — online two-device duels.
-- Like the Versus schema, the browser has no direct table access. It only calls the
-- security-definer RPCs below, each with an opaque per-player secret (only its SHA-256 hash is stored).
-- Scores are self-reported: both players fly the same seeded route, but the server cannot verify a run.

begin;

create extension if not exists pgcrypto;

create table if not exists public.ascent_crew_duels (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique check (room_code ~ '^[A-Z2-9]{6}$'),
  game_id text not null check (game_id in ('orbit','dock','const','meteor','fuel','breaker','math','match','snake','lander','whack','signal','hopper','cargo','hunt','ion','scramble','pong')),
  seed integer not null check (seed between 0 and 2147483646),
  host_name text not null check (char_length(host_name) between 2 and 18),
  host_pilot text not null check (host_pilot in ('bofarid','armstrong','gagarin','kuipers','tereshkova','glenn','ride','jemison','sharman','hadfield','ronaldo','cristoforetti')),
  host_secret_hash text not null check (char_length(host_secret_hash) = 64),
  host_score integer check (host_score between 0 and 1000000),
  guest_name text check (guest_name is null or char_length(guest_name) between 2 and 18),
  guest_pilot text check (guest_pilot is null or guest_pilot in ('bofarid','armstrong','gagarin','kuipers','tereshkova','glenn','ride','jemison','sharman','hadfield','ronaldo','cristoforetti')),
  guest_secret_hash text check (guest_secret_hash is null or char_length(guest_secret_hash) = 64),
  guest_score integer check (guest_score is null or guest_score between 0 and 1000000),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 hours'),
  constraint ascent_crew_guest_complete check (
    (guest_name is null) = (guest_pilot is null) and (guest_name is null) = (guest_secret_hash is null)
  )
);

alter table public.ascent_crew_duels enable row level security;
revoke all on table public.ascent_crew_duels from anon, authenticated, public;

drop policy if exists "deny direct browser crew duel access" on public.ascent_crew_duels;
create policy "deny direct browser crew duel access" on public.ascent_crew_duels
  for all to anon, authenticated using (false) with check (false);

create or replace function public.ascent_crew_cleanup()
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  delete from public.ascent_crew_duels where expires_at <= now();
end;
$$;

create or replace function public.ascent_crew_new_code()
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_bytes bytea;
  v_try integer := 0;
begin
  loop
    v_bytes := extensions.gen_random_bytes(6);
    v_code := '';
    for i in 0..5 loop
      v_code := v_code || substr(alphabet, 1 + (get_byte(v_bytes, i) % 32), 1);
    end loop;
    exit when not exists (select 1 from public.ascent_crew_duels where room_code = v_code);
    v_try := v_try + 1;
    if v_try > 20 then
      raise exception 'Could not create a room right now. Please try again.';
    end if;
  end loop;
  return v_code;
end;
$$;

create or replace function public.ascent_crew_state(p_room_code text, p_player_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r public.ascent_crew_duels%rowtype;
  v_hash text;
  v_role text;
begin
  if upper(trim(coalesce(p_room_code, ''))) !~ '^[A-Z2-9]{6}$' or char_length(coalesce(p_player_secret, '')) < 32 then
    raise exception 'Room not found or expired.';
  end if;
  select * into r from public.ascent_crew_duels where room_code = upper(trim(p_room_code));
  if not found or r.expires_at <= now() then
    raise exception 'Room not found or expired.';
  end if;
  v_hash := encode(extensions.digest(p_player_secret, 'sha256'), 'hex');
  if v_hash = r.host_secret_hash then
    v_role := 'host';
  elsif r.guest_secret_hash is not null and v_hash = r.guest_secret_hash then
    v_role := 'guest';
  else
    raise exception 'Room not found or expired.';
  end if;

  return jsonb_build_object(
    'code', r.room_code,
    'gameId', r.game_id,
    'seed', r.seed,
    'role', v_role,
    'ready', r.guest_name is not null,
    'you', jsonb_build_object(
      'name', case when v_role = 'host' then r.host_name else r.guest_name end,
      'pilot', case when v_role = 'host' then r.host_pilot else r.guest_pilot end,
      'score', case when v_role = 'host' then r.host_score else r.guest_score end
    ),
    -- The opponent's score stays hidden until you have submitted your own run.
    'opponent', jsonb_build_object(
      'name', case when v_role = 'host' then r.guest_name else r.host_name end,
      'pilot', case when v_role = 'host' then r.guest_pilot else r.host_pilot end,
      'submitted', case when v_role = 'host' then r.guest_score is not null else r.host_score is not null end,
      'score', case
        when (case when v_role = 'host' then r.host_score else r.guest_score end) is null then null
        when v_role = 'host' then r.guest_score
        else r.host_score
      end
    )
  );
end;
$$;

create or replace function public.ascent_crew_create_duel(p_game_id text, p_seed integer, p_name text, p_pilot text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_code text;
begin
  perform public.ascent_crew_cleanup();
  if char_length(coalesce(p_secret, '')) < 32 then
    raise exception 'Invalid local room credential.';
  end if;
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 18 then
    raise exception 'Choose a name between 2 and 18 characters.';
  end if;
  if p_seed is null or p_seed < 0 or p_seed > 2147483646 then
    raise exception 'Invalid route seed.';
  end if;

  v_code := public.ascent_crew_new_code();
  insert into public.ascent_crew_duels (room_code, game_id, seed, host_name, host_pilot, host_secret_hash)
  values (v_code, p_game_id, p_seed, trim(p_name), p_pilot, encode(extensions.digest(p_secret, 'sha256'), 'hex'));

  return public.ascent_crew_state(v_code, p_secret);
end;
$$;

create or replace function public.ascent_crew_join_duel(p_room_code text, p_name text, p_pilot text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r public.ascent_crew_duels%rowtype;
begin
  perform public.ascent_crew_cleanup();
  if char_length(coalesce(p_secret, '')) < 32 then
    raise exception 'Invalid local room credential.';
  end if;
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 18 then
    raise exception 'Choose a name between 2 and 18 characters.';
  end if;
  select * into r from public.ascent_crew_duels where room_code = upper(trim(coalesce(p_room_code, ''))) for update;
  if not found or r.expires_at <= now() then
    raise exception 'Room not found or expired.';
  end if;
  if encode(extensions.digest(p_secret, 'sha256'), 'hex') = r.host_secret_hash then
    raise exception 'You are already the host of this room.';
  end if;
  if r.guest_name is not null then
    raise exception 'This room is already full.';
  end if;

  update public.ascent_crew_duels
  set guest_name = trim(p_name),
      guest_pilot = p_pilot,
      guest_secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  where id = r.id;

  return public.ascent_crew_state(r.room_code, p_secret);
end;
$$;

create or replace function public.ascent_crew_submit_score(p_room_code text, p_player_secret text, p_score integer)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r public.ascent_crew_duels%rowtype;
  v_hash text;
begin
  if p_score is null or p_score < 0 or p_score > 1000000 then
    raise exception 'Invalid score.';
  end if;
  select * into r from public.ascent_crew_duels where room_code = upper(trim(coalesce(p_room_code, ''))) for update;
  if not found or r.expires_at <= now() then
    raise exception 'Room not found or expired.';
  end if;
  v_hash := encode(extensions.digest(coalesce(p_player_secret, ''), 'sha256'), 'hex');
  if v_hash = r.host_secret_hash then
    if r.host_score is not null then raise exception 'Score already submitted.'; end if;
    update public.ascent_crew_duels set host_score = p_score where id = r.id;
  elsif r.guest_secret_hash is not null and v_hash = r.guest_secret_hash then
    if r.guest_score is not null then raise exception 'Score already submitted.'; end if;
    update public.ascent_crew_duels set guest_score = p_score where id = r.id;
  else
    raise exception 'Room not found or expired.';
  end if;

  return public.ascent_crew_state(r.room_code, p_player_secret);
end;
$$;

grant execute on function public.ascent_crew_state(text, text) to anon, authenticated;
grant execute on function public.ascent_crew_create_duel(text, integer, text, text, text) to anon, authenticated;
grant execute on function public.ascent_crew_join_duel(text, text, text, text) to anon, authenticated;
grant execute on function public.ascent_crew_submit_score(text, text, integer) to anon, authenticated;

commit;
