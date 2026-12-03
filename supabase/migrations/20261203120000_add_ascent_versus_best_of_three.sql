-- ASCENT Versus — best of three.
-- A series is three rounds of the same game. The player who wins more rounds takes the series;
-- equal round wins is a draw. When a series is finished no new round can start until a rematch
-- starts a new series (total scores are cleared). Existing rooms start a fresh series.

begin;

alter table public.ascent_versus_rooms
  add column if not exists series_length integer not null default 3 check (series_length between 1 and 9),
  add column if not exists series_start_round integer not null default 0 check (series_start_round >= 0),
  add column if not exists series_number integer not null default 1 check (series_number >= 1);

update public.ascent_versus_rooms set series_start_round = round_number;

-- Rounds of the current series that have finished. A round that is still playing does not count.
create or replace function public.ascent_versus_series_done(p_room public.ascent_versus_rooms)
returns integer
language sql
stable
as $$
  select greatest(0, p_room.round_number - p_room.series_start_round - case when p_room.phase = 'playing' then 1 else 0 end);
$$;

-- Blocks a new round once the series is finished. Only rematch can reset it.
create or replace function public.ascent_versus_block_finished_series()
returns trigger
language plpgsql
as $$
begin
  if new.phase = 'playing'
     and old.phase is distinct from 'playing'
     and new.round_number > old.round_number
     and public.ascent_versus_series_done(old) >= old.series_length then
    raise exception 'This best-of-three is finished. Start a rematch to play again.';
  end if;
  return new;
end;
$$;

drop trigger if exists ascent_versus_block_finished_series on public.ascent_versus_rooms;
create trigger ascent_versus_block_finished_series
  before update on public.ascent_versus_rooms
  for each row execute function public.ascent_versus_block_finished_series();

-- Series summary for the room state: rounds played, round wins per player, finished flag and winner.
create or replace function public.ascent_versus_series_summary(p_room public.ascent_versus_rooms)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  v_done integer := public.ascent_versus_series_done(p_room);
  v_finished boolean := v_done >= p_room.series_length;
  v_wins jsonb := '{}'::jsonb;
  v_player record;
  v_round integer;
  v_mine integer;
  v_theirs integer;
  v_wins_count integer;
  v_best integer := -1;
  v_best_count integer := 0;
  v_best_id uuid;
begin
  for v_player in
    select id from public.ascent_versus_players where room_id = p_room.id
  loop
    v_wins_count := 0;
    for v_round in (p_room.series_start_round + 1)..(p_room.series_start_round + v_done) loop
      select coalesce(sum(score_delta), 0) into v_mine
      from public.ascent_versus_answers
      where player_id = v_player.id and round_number = v_round;
      select coalesce(sum(score_delta), 0) into v_theirs
      from public.ascent_versus_answers
      where room_id = p_room.id and player_id <> v_player.id and round_number = v_round;
      if v_mine > v_theirs then
        v_wins_count := v_wins_count + 1;
      end if;
    end loop;
    v_wins := v_wins || jsonb_build_object(v_player.id::text, v_wins_count);
    if v_wins_count > v_best then
      v_best := v_wins_count;
      v_best_count := 1;
      v_best_id := v_player.id;
    elsif v_wins_count = v_best then
      v_best_count := v_best_count + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'number', p_room.series_number,
    'length', p_room.series_length,
    'rounds_done', v_done,
    'rounds_left', greatest(0, p_room.series_length - v_done),
    'finished', v_finished,
    'wins', v_wins,
    'winner_id', case when v_finished and v_best_count = 1 then v_best_id else null end,
    'draw', v_finished and v_best_count <> 1
  );
end;
$$;

-- Room state, with the series summary added. Otherwise identical to the previous definition.
create or replace function public.ascent_room_state(p_room_code text, p_player_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_room public.ascent_versus_rooms%rowtype;
  v_player public.ascent_versus_players%rowtype;
  v_players jsonb;
  v_answers jsonb := '{}'::jsonb;
  v_public_challenge_data jsonb;
  v_title text;
  v_hint text;
  v_series jsonb;
begin
  select r.* into v_room
  from public.ascent_versus_rooms r
  join public.ascent_versus_players p on p.room_id = r.id
  where r.room_code = upper(trim(p_room_code))
    and p.player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex');

  if not found then
    raise exception 'Room not found or this device is not a room participant.';
  end if;
  if v_room.expires_at <= now() then
    delete from public.ascent_versus_rooms where id = v_room.id;
    raise exception 'This room has expired.';
  end if;

  select * into v_player
  from public.ascent_versus_players
  where room_id = v_room.id
    and player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex');

  update public.ascent_versus_players set last_seen_at = now() where id = v_player.id;

  if v_room.phase = 'playing' and v_room.round_ends_at <= now() then
    update public.ascent_versus_rooms
    set phase = 'results'
    where id = v_room.id
    returning * into v_room;
  end if;

  select title, hint into v_title, v_hint
  from public.ascent_versus_categories
  where category_key = v_room.category_key;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'name', p.player_name,
    'pilot_key', p.pilot_key,
    'is_host', p.is_host,
    'is_connected', p.last_seen_at >= now() - interval '12 seconds',
    'score', p.total_score,
    'round_score', coalesce((
      select sum(a.score_delta)
      from public.ascent_versus_answers a
      where a.player_id = p.id and a.round_number = v_room.round_number
    ), 0)
  ) order by p.joined_at), '[]'::jsonb)
  into v_players
  from public.ascent_versus_players p
  where p.room_id = v_room.id;

  if v_room.phase = 'results' then
    select coalesce(jsonb_object_agg(answer_rows.player_id::text, answer_rows.answer_keys), '{}'::jsonb)
    into v_answers
    from (
      select a.player_id, jsonb_agg(a.answer_key order by a.submitted_at) as answer_keys
      from public.ascent_versus_answers a
      where a.room_id = v_room.id and a.round_number = v_room.round_number
      group by a.player_id
    ) answer_rows;
  end if;

  v_series := public.ascent_versus_series_summary(v_room);

  v_public_challenge_data := coalesce(v_room.challenge_data, '{}'::jsonb);
  if v_room.game_key = 'memory_matrix'
    and v_room.phase = 'playing'
    and (v_room.round_starts_at is null or clock_timestamp() >= v_room.round_starts_at) then
    v_public_challenge_data := v_public_challenge_data - 'sequence';
  elsif v_room.game_key = 'memory_matrix' and v_room.phase = 'results' then
    v_public_challenge_data := v_public_challenge_data - 'sequence';
  end if;

  return jsonb_build_object(
    'room_code', v_room.room_code,
    'phase', v_room.phase,
    'game_key', v_room.game_key,
    'category_key', v_room.category_key,
    'category_title', v_title,
    'category_hint', v_hint,
    'challenge_prompt', v_room.challenge_prompt,
    'challenge_data', v_public_challenge_data,
    'round_number', v_room.round_number,
    'round_starts_at', v_room.round_starts_at,
    'round_ends_at', v_room.round_ends_at,
    'server_now', now(),
    'you', jsonb_build_object('id', v_player.id, 'name', v_player.player_name, 'pilot_key', v_player.pilot_key, 'is_host', v_player.is_host),
    'players', v_players,
    'answers', v_answers,
    'series', v_series
  );
end;
$$;

-- Rematch: once a series is finished, either player starts a new series. Idempotent: if the
-- rematch has already happened (room is back in the lobby with no rounds yet), the current state is returned.
create or replace function public.ascent_versus_rematch(p_room_code text, p_player_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_room public.ascent_versus_rooms%rowtype;
  v_player public.ascent_versus_players%rowtype;
  v_done integer;
begin
  select r.* into v_room
  from public.ascent_versus_rooms r
  join public.ascent_versus_players p on p.room_id = r.id
  where r.room_code = upper(trim(p_room_code))
    and p.player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex')
  for update of r;

  if not found then
    raise exception 'Room not found or this device is not a room participant.';
  end if;
  if v_room.expires_at <= now() then
    raise exception 'This room has expired.';
  end if;

  select * into v_player
  from public.ascent_versus_players
  where room_id = v_room.id
    and player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex');

  update public.ascent_versus_players set last_seen_at = now() where id = v_player.id;

  if v_room.phase = 'playing' and v_room.round_ends_at <= now() then
    update public.ascent_versus_rooms set phase = 'results' where id = v_room.id
    returning * into v_room;
  end if;

  v_done := public.ascent_versus_series_done(v_room);

  if v_room.phase = 'lobby' and v_done = 0 then
    return public.ascent_room_state(v_room.room_code, p_player_secret);
  end if;
  if v_done < v_room.series_length then
    raise exception 'The best-of-three is still running.';
  end if;

  update public.ascent_versus_players set total_score = 0 where room_id = v_room.id;

  update public.ascent_versus_rooms
  set phase = 'lobby',
      series_start_round = round_number,
      series_number = series_number + 1,
      round_starts_at = null,
      round_ends_at = null,
      expires_at = greatest(expires_at, now() + interval '2 hours')
  where id = v_room.id;

  return public.ascent_room_state(v_room.room_code, p_player_secret);
end;
$$;

revoke all on function public.ascent_versus_series_done(public.ascent_versus_rooms) from public, anon, authenticated;
revoke all on function public.ascent_versus_series_summary(public.ascent_versus_rooms) from public, anon, authenticated;
revoke all on function public.ascent_versus_block_finished_series() from public, anon, authenticated;
revoke all on function public.ascent_versus_rematch(text, text) from public;
grant execute on function public.ascent_versus_rematch(text, text) to anon, authenticated;
grant execute on function public.ascent_room_state(text, text) to anon, authenticated;

commit;
