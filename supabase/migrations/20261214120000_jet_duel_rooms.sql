-- Jet Run online duel: friends join a room with a 6-character code.
-- Additive only. Does not change any existing ASCENT table or function.
-- Players are identified by a random session token. Only its SHA-256 hash is stored.
-- Positions are self-reported, so this is for friendly play, not for ranked competition.

create table if not exists public.ascent_jet_rooms (
  code text primary key check (code ~ '^[A-Z2-9]{6}$'),
  seed integer not null,
  status text not null default 'waiting' check (status in ('waiting', 'ready', 'racing', 'done')),
  host_hash text not null,
  guest_hash text,
  host_state jsonb not null default '{}'::jsonb,
  guest_state jsonb not null default '{}'::jsonb,
  winner smallint,
  winner_ms integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ascent_jet_rooms enable row level security;
revoke all on public.ascent_jet_rooms from anon, authenticated;

create or replace function public.ascent_jet_hash(p_token text)
returns text
language sql
immutable
set search_path = public
as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

create or replace function public.ascent_jet_code()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  out text := '';
  i int;
begin
  for i in 1..6 loop
    out := out || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return out;
end;
$$;

create or replace function public.ascent_jet_create(p_token text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  c text;
  s int := floor(random() * 2000000000)::int;
  tries int := 0;
begin
  if p_token is null or length(p_token) < 16 or length(p_token) > 200 then
    raise exception 'Bad session token.' using errcode = 'P0001';
  end if;
  delete from public.ascent_jet_rooms where updated_at < now() - interval '2 hours';
  loop
    c := public.ascent_jet_code();
    begin
      insert into public.ascent_jet_rooms (code, seed, host_hash)
      values (c, s, public.ascent_jet_hash(p_token));
      exit;
    exception when unique_violation then
      tries := tries + 1;
      if tries > 20 then
        raise exception 'Could not create a room. Try again.' using errcode = 'P0001';
      end if;
    end;
  end loop;
  return json_build_object('code', c, 'seed', s, 'seat', 1);
end;
$$;

create or replace function public.ascent_jet_join(p_code text, p_token text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.ascent_jet_rooms;
  h text := public.ascent_jet_hash(p_token);
begin
  if p_token is null or length(p_token) < 16 or length(p_token) > 200 then
    raise exception 'Bad session token.' using errcode = 'P0001';
  end if;
  select * into r from public.ascent_jet_rooms where code = upper(trim(p_code)) for update;
  if not found then
    raise exception 'No room with that code.' using errcode = 'P0001';
  end if;
  if r.host_hash = h then
    return json_build_object('code', r.code, 'seed', r.seed, 'seat', 1);
  end if;
  if r.guest_hash is not null then
    if r.guest_hash = h then
      return json_build_object('code', r.code, 'seed', r.seed, 'seat', 2);
    end if;
    raise exception 'This room is full.' using errcode = 'P0001';
  end if;
  if r.status <> 'waiting' then
    raise exception 'This room already started.' using errcode = 'P0001';
  end if;
  update public.ascent_jet_rooms
    set guest_hash = h, status = 'ready', updated_at = now()
    where code = r.code;
  return json_build_object('code', r.code, 'seed', r.seed, 'seat', 2);
end;
$$;

-- One call per tick: sends this player's state and returns the other player's state.
-- The first finish report sets the winner. Later reports cannot change it.
create or replace function public.ascent_jet_sync(
  p_code text,
  p_token text,
  p_state jsonb default null,
  p_start boolean default false
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.ascent_jet_rooms;
  h text := public.ascent_jet_hash(p_token);
  seat int;
begin
  if p_token is null or length(p_token) < 16 or length(p_token) > 200 then
    raise exception 'Bad session token.' using errcode = 'P0001';
  end if;
  select * into r from public.ascent_jet_rooms where code = upper(trim(p_code)) for update;
  if not found then
    raise exception 'This room no longer exists.' using errcode = 'P0001';
  end if;
  if r.host_hash = h then
    seat := 1;
  elsif r.guest_hash is not null and r.guest_hash = h then
    seat := 2;
  else
    raise exception 'You are not in this room.' using errcode = 'P0001';
  end if;

  if p_start and seat = 1 and r.status = 'ready' then
    r.status := 'racing';
  end if;

  if p_state is not null and jsonb_typeof(p_state) = 'object' and r.status in ('ready', 'racing')
     and length(p_state::text) <= 2000 then
    if seat = 1 then r.host_state := p_state; else r.guest_state := p_state; end if;
    if r.status = 'racing' and r.winner is null and jsonb_typeof(p_state -> 'f') = 'number' then
      r.winner := seat::smallint;
      r.winner_ms := least(greatest((p_state ->> 'f')::numeric, 0), 3600000)::int;
      r.status := 'done';
    end if;
  end if;

  update public.ascent_jet_rooms
    set status = r.status,
        host_state = r.host_state,
        guest_state = r.guest_state,
        winner = r.winner,
        winner_ms = r.winner_ms,
        updated_at = now()
    where code = r.code;

  return json_build_object(
    'status', r.status,
    'seat', seat,
    'seed', r.seed,
    'guestJoined', r.guest_hash is not null,
    'winner', r.winner,
    'winnerMs', r.winner_ms,
    'remote', case when seat = 1 then r.guest_state else r.host_state end
  );
end;
$$;

revoke all on function public.ascent_jet_hash(text) from public;
revoke all on function public.ascent_jet_code() from public;
revoke all on function public.ascent_jet_create(text) from public;
revoke all on function public.ascent_jet_join(text, text) from public;
revoke all on function public.ascent_jet_sync(text, text, jsonb, boolean) from public;
grant execute on function public.ascent_jet_create(text) to anon, authenticated;
grant execute on function public.ascent_jet_join(text, text) to anon, authenticated;
grant execute on function public.ascent_jet_sync(text, text, jsonb, boolean) to anon, authenticated;
