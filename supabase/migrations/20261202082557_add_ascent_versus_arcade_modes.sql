-- ASCENT Versus Arcade — server-authoritative room minigames.
-- Existing four-argument room RPCs and Word Sprint remain compatible.
-- The browser still has no direct access to room, player, category, or answer tables.

begin;

alter table public.ascent_versus_rooms
  add column if not exists game_key text not null default 'word_sprint',
  add column if not exists challenge_prompt text,
  add column if not exists challenge_data jsonb not null default '{}'::jsonb,
  add column if not exists challenge_answer text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ascent_versus_rooms_game_key_check'
      and conrelid = 'public.ascent_versus_rooms'::regclass
  ) then
    alter table public.ascent_versus_rooms
      add constraint ascent_versus_rooms_game_key_check
      check (game_key in ('word_sprint', 'letter_lock', 'signal_scramble', 'math_dash', 'memory_matrix', 'reaction_gate'));
  end if;
end;
$$;

alter table public.ascent_versus_answers
  add column if not exists score_delta integer not null default 1;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ascent_versus_answers_score_delta_check'
      and conrelid = 'public.ascent_versus_answers'::regclass
  ) then
    alter table public.ascent_versus_answers
      add constraint ascent_versus_answers_score_delta_check check (score_delta >= 0);
  end if;
end;
$$;

-- New clients create a room with an explicit, allow-listed game key. The existing
-- ascent_create_room(...) stays in place for already deployed Word Sprint clients.
create or replace function public.ascent_create_game_room(
  p_room_code text,
  p_player_name text,
  p_player_secret text,
  p_pilot_key text,
  p_game_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_room_id uuid;
  v_pilot_key text;
  v_game_key text;
begin
  perform public.ascent_cleanup_expired_rooms();

  if upper(trim(p_room_code)) !~ '^[A-Z2-9]{6}$' then
    raise exception 'Room code must use six unambiguous uppercase characters.';
  end if;
  if char_length(trim(p_player_name)) not between 2 and 18 then
    raise exception 'Choose a name between 2 and 18 characters.';
  end if;
  if char_length(p_player_secret) < 32 then
    raise exception 'Invalid local room credential.';
  end if;

  v_pilot_key := lower(trim(coalesce(p_pilot_key, '')));
  if v_pilot_key not in ('aurora', 'comet', 'vector', 'orbit', 'pulse', 'sentry') then
    raise exception 'Choose one of the available flight drones.';
  end if;

  v_game_key := lower(trim(coalesce(p_game_key, '')));
  if v_game_key not in ('word_sprint', 'letter_lock', 'signal_scramble', 'math_dash', 'memory_matrix', 'reaction_gate') then
    raise exception 'Choose one of the available arcade games.';
  end if;

  insert into public.ascent_versus_rooms (room_code, game_key)
  values (upper(trim(p_room_code)), v_game_key)
  returning id into v_room_id;

  insert into public.ascent_versus_players (room_id, player_name, pilot_key, player_secret_hash, is_host)
  values (v_room_id, trim(p_player_name), v_pilot_key, encode(digest(p_player_secret, 'sha256'), 'hex'), true);

  return public.ascent_room_state(upper(trim(p_room_code)), p_player_secret);
end;
$$;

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
  v_title text;
  v_hint text;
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

  return jsonb_build_object(
    'room_code', v_room.room_code,
    'phase', v_room.phase,
    'game_key', v_room.game_key,
    'category_key', v_room.category_key,
    'category_title', v_title,
    'category_hint', v_hint,
    'challenge_prompt', v_room.challenge_prompt,
    'challenge_data', coalesce(v_room.challenge_data, '{}'::jsonb),
    'round_number', v_room.round_number,
    'round_starts_at', v_room.round_starts_at,
    'round_ends_at', v_room.round_ends_at,
    'server_now', now(),
    'you', jsonb_build_object('id', v_player.id, 'name', v_player.player_name, 'pilot_key', v_player.pilot_key, 'is_host', v_player.is_host),
    'players', v_players,
    'answers', v_answers
  );
end;
$$;

create or replace function public.ascent_start_round(p_room_code text, p_player_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_room public.ascent_versus_rooms%rowtype;
  v_player public.ascent_versus_players%rowtype;
  v_category_key text;
  v_letter text;
  v_answer text;
  v_scramble text;
  v_prompt text;
  v_challenge_data jsonb := '{}'::jsonb;
  v_left integer;
  v_right integer;
  v_operation text;
  v_started_at timestamptz;
  v_go_at timestamptz;
  v_ends_at timestamptz;
begin
  select r.* into v_room
  from public.ascent_versus_rooms r
  join public.ascent_versus_players p on p.room_id = r.id
  where r.room_code = upper(trim(p_room_code))
    and p.player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex')
  for update of r;

  if not found or v_room.expires_at <= now() then
    raise exception 'Room not found or expired.';
  end if;

  select * into v_player
  from public.ascent_versus_players
  where room_id = v_room.id
    and player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex');

  update public.ascent_versus_players set last_seen_at = now() where id = v_player.id;

  if not v_player.is_host then
    raise exception 'Only the host can start the next game round.';
  end if;
  if v_room.phase not in ('lobby', 'results') then
    raise exception 'This room already has an active round.';
  end if;
  if (select count(*) from public.ascent_versus_players where room_id = v_room.id) <> 2 then
    raise exception 'Wait for a second player before starting.';
  end if;
  if exists (
    select 1 from public.ascent_versus_players
    where room_id = v_room.id and last_seen_at < now() - interval '12 seconds'
  ) then
    raise exception 'Your opponent is reconnecting. Wait until their signal returns.';
  end if;

  v_started_at := clock_timestamp() + interval '3 seconds';

  if v_room.game_key = 'word_sprint' then
    select category_key into v_category_key
    from public.ascent_versus_categories
    where category_key is distinct from v_room.category_key
    order by random()
    limit 1;
    if v_category_key is null then
      select category_key into v_category_key from public.ascent_versus_categories order by random() limit 1;
    end if;
  elsif v_room.game_key = 'letter_lock' then
    select c.category_key, upper(substr(words.answer_key, 1, 1))
    into v_category_key, v_letter
    from public.ascent_versus_categories c
    cross join lateral jsonb_object_keys(c.answers) as words(answer_key)
    where words.answer_key ~ '^[a-z]'
      and c.category_key is distinct from v_room.category_key
    group by c.category_key, substr(words.answer_key, 1, 1)
    having count(*) >= 2
    order by random()
    limit 1;
    if v_category_key is null then
      raise exception 'No letter-lock category is available.';
    end if;
    v_challenge_data := jsonb_build_object('letter', v_letter);
  elsif v_room.game_key = 'signal_scramble' then
    select c.category_key, words.answer_key
    into v_category_key, v_answer
    from public.ascent_versus_categories c
    cross join lateral jsonb_object_keys(c.answers) as words(answer_key)
    where words.answer_key ~ '^[a-z]{4,10}$'
      and c.category_key is distinct from v_room.category_key
    order by random()
    limit 1;
    if v_category_key is null or v_answer is null then
      raise exception 'No scramble challenge is available.';
    end if;
    select string_agg(substr(v_answer, positions.position, 1), '' order by random())
    into v_scramble
    from generate_series(1, char_length(v_answer)) as positions(position);
    if v_scramble = v_answer then
      v_scramble := substr(v_answer, 2) || substr(v_answer, 1, 1);
    end if;
    v_prompt := 'UNSCRAMBLE THE SIGNAL';
    v_challenge_data := jsonb_build_object('scramble', upper(v_scramble));
  elsif v_room.game_key = 'math_dash' then
    v_left := 2 + floor(random() * 19)::integer;
    v_right := 2 + floor(random() * 19)::integer;
    v_operation := case floor(random() * 3)::integer when 0 then '+' when 1 then '−' else '×' end;
    if v_operation = '−' and v_left < v_right then
      v_left := v_left + v_right;
      v_right := v_left - v_right;
      v_left := v_left - v_right;
    end if;
    if v_operation = '+' then
      v_answer := (v_left + v_right)::text;
    elsif v_operation = '−' then
      v_answer := (v_left - v_right)::text;
    else
      v_answer := (v_left * v_right)::text;
    end if;
    v_prompt := format('%s %s %s = ?', v_left, v_operation, v_right);
    v_challenge_data := jsonb_build_object('operation', v_operation);
  elsif v_room.game_key = 'memory_matrix' then
    select string_agg(substr('UDLR', 1 + floor(random() * 4)::integer, 1), '' order by positions.position)
    into v_answer
    from generate_series(1, 6) as positions(position);
    v_prompt := 'MEMORIZE THE SEQUENCE · THEN TYPE IT BACK';
    v_challenge_data := jsonb_build_object('sequence', v_answer, 'reveal_seconds', 3);
  elsif v_room.game_key = 'reaction_gate' then
    v_go_at := v_started_at + make_interval(secs => 1.6 + random() * 3.2);
    v_ends_at := v_go_at + interval '5 seconds';
    v_prompt := 'WAIT FOR THE GREEN SIGNAL · FALSE STARTS SCORE ZERO';
    v_challenge_data := jsonb_build_object('go_at', v_go_at);
  else
    raise exception 'This room has an unsupported arcade game.';
  end if;

  if v_room.game_key <> 'reaction_gate' then
    if v_room.game_key in ('word_sprint', 'letter_lock') then
      v_ends_at := v_started_at + interval '25 seconds';
    else
      v_ends_at := v_started_at + interval '18 seconds';
    end if;
  end if;

  update public.ascent_versus_rooms
  set phase = 'playing',
      category_key = v_category_key,
      round_number = round_number + 1,
      round_starts_at = v_started_at,
      round_ends_at = v_ends_at,
      challenge_prompt = v_prompt,
      challenge_data = v_challenge_data,
      challenge_answer = v_answer,
      expires_at = greatest(expires_at, now() + interval '2 hours')
  where id = v_room.id;

  return public.ascent_room_state(v_room.room_code, p_player_secret);
end;
$$;

create or replace function public.ascent_submit_answer(
  p_room_code text,
  p_player_secret text,
  p_round_number integer,
  p_answer_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_room public.ascent_versus_rooms%rowtype;
  v_player public.ascent_versus_players%rowtype;
  v_answer text := lower(trim(coalesce(p_answer_key, '')));
  v_inserted uuid;
  v_valid boolean := false;
  v_score integer := 1;
begin
  select r.* into v_room
  from public.ascent_versus_rooms r
  join public.ascent_versus_players p on p.room_id = r.id
  where r.room_code = upper(trim(p_room_code))
    and p.player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex')
  for update of r;

  if not found or v_room.expires_at <= now() then
    raise exception 'Room not found or expired.';
  end if;

  select * into v_player
  from public.ascent_versus_players
  where room_id = v_room.id
    and player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex');

  update public.ascent_versus_players set last_seen_at = now() where id = v_player.id;

  if v_room.phase <> 'playing' or v_room.round_number <> p_round_number then
    raise exception 'This answer window is closed.';
  end if;
  if now() < v_room.round_starts_at then
    raise exception 'The game has not started yet.';
  end if;
  if now() > v_room.round_ends_at then
    update public.ascent_versus_rooms set phase = 'results' where id = v_room.id;
    raise exception 'Time is up.';
  end if;
  if v_room.game_key = 'reaction_gate' then
    raise exception 'Tap the reaction gate instead of submitting a text answer.';
  end if;
  if length(v_answer) not between 1 and 48 then
    return jsonb_build_object('accepted', false, 'reason', 'TYPE AN ANSWER BEFORE LOCKING IT.');
  end if;

  if v_room.game_key in ('word_sprint', 'letter_lock') then
    select answers ? v_answer into v_valid
    from public.ascent_versus_categories
    where category_key = v_room.category_key;

    if not coalesce(v_valid, false) then
      if v_room.game_key = 'letter_lock' then
        return jsonb_build_object('accepted', false, 'reason', 'NOT IN THIS CATEGORY. TRY A DIFFERENT WORD.');
      end if;
      raise exception 'That word is not in this category.';
    end if;
    if v_room.game_key = 'letter_lock'
      and left(v_answer, 1) <> lower(coalesce(v_room.challenge_data->>'letter', '')) then
      return jsonb_build_object('accepted', false, 'reason', 'WRONG STARTING LETTER. FIND A WORD THAT MATCHES THE SIGNAL.');
    end if;
  elsif v_room.game_key in ('signal_scramble', 'math_dash', 'memory_matrix') then
    if exists (
      select 1 from public.ascent_versus_answers
      where player_id = v_player.id and round_number = v_room.round_number
    ) then
      return jsonb_build_object('accepted', false, 'reason', 'YOUR ANSWER IS ALREADY LOCKED.');
    end if;
    v_valid := case v_room.game_key
      when 'signal_scramble' then lower(v_room.challenge_answer) = v_answer
      when 'math_dash' then v_room.challenge_answer = v_answer
      when 'memory_matrix' then upper(regexp_replace(v_answer, '[[:space:]]+', '', 'g')) = v_room.challenge_answer
      else false
    end;
    if not coalesce(v_valid, false) then
      return jsonb_build_object('accepted', false, 'reason', 'NOT QUITE. TRY AGAIN BEFORE THE CLOCK RUNS OUT.');
    end if;
  else
    raise exception 'Unsupported text-answer game.';
  end if;

  insert into public.ascent_versus_answers (room_id, player_id, round_number, answer_key, score_delta)
  values (v_room.id, v_player.id, v_room.round_number, v_answer, v_score)
  on conflict (player_id, round_number, answer_key) do nothing
  returning id into v_inserted;

  if v_inserted is null then
    return jsonb_build_object('accepted', false, 'reason', 'THAT ANSWER WAS ALREADY COUNTED.');
  end if;

  update public.ascent_versus_players
  set total_score = total_score + v_score
  where id = v_player.id;

  return jsonb_build_object('accepted', true, 'answer_key', v_answer, 'points', v_score);
end;
$$;

create or replace function public.ascent_react(
  p_room_code text,
  p_player_secret text,
  p_round_number integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_room public.ascent_versus_rooms%rowtype;
  v_player public.ascent_versus_players%rowtype;
  v_now timestamptz := clock_timestamp();
  v_go_at timestamptz;
  v_elapsed_ms integer;
  v_score integer;
  v_answer text;
  v_inserted uuid;
begin
  select r.* into v_room
  from public.ascent_versus_rooms r
  join public.ascent_versus_players p on p.room_id = r.id
  where r.room_code = upper(trim(p_room_code))
    and p.player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex')
  for update of r;

  if not found or v_room.expires_at <= v_now then
    raise exception 'Room not found or expired.';
  end if;
  select * into v_player
  from public.ascent_versus_players
  where room_id = v_room.id
    and player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex');
  update public.ascent_versus_players set last_seen_at = v_now where id = v_player.id;

  if v_room.game_key <> 'reaction_gate' then
    raise exception 'This room is not running Reaction Gate.';
  end if;
  if v_room.phase <> 'playing' or v_room.round_number <> p_round_number then
    raise exception 'This reaction window is closed.';
  end if;
  if v_now > v_room.round_ends_at then
    update public.ascent_versus_rooms set phase = 'results' where id = v_room.id;
    return jsonb_build_object('accepted', false, 'reason', 'REACTION WINDOW CLOSED.');
  end if;
  if exists (
    select 1 from public.ascent_versus_answers
    where player_id = v_player.id and round_number = v_room.round_number
  ) then
    return jsonb_build_object('accepted', false, 'reason', 'YOUR REACTION IS ALREADY LOCKED.');
  end if;

  v_go_at := (v_room.challenge_data->>'go_at')::timestamptz;
  if v_now < v_go_at then
    insert into public.ascent_versus_answers (room_id, player_id, round_number, answer_key, score_delta)
    values (v_room.id, v_player.id, v_room.round_number, 'FALSE START', 0)
    on conflict (player_id, round_number, answer_key) do nothing;
    return jsonb_build_object('accepted', false, 'false_start', true, 'points', 0, 'reason', 'FALSE START · ZERO POINTS.');
  end if;

  v_elapsed_ms := greatest(0, floor(extract(epoch from (v_now - v_go_at)) * 1000)::integer);
  v_score := greatest(0, 1000 - v_elapsed_ms);
  v_answer := format('%s MS', v_elapsed_ms);

  insert into public.ascent_versus_answers (room_id, player_id, round_number, answer_key, score_delta)
  values (v_room.id, v_player.id, v_room.round_number, v_answer, v_score)
  on conflict (player_id, round_number, answer_key) do nothing
  returning id into v_inserted;

  if v_inserted is null then
    return jsonb_build_object('accepted', false, 'reason', 'YOUR REACTION IS ALREADY LOCKED.');
  end if;

  if v_score > 0 then
    update public.ascent_versus_players set total_score = total_score + v_score where id = v_player.id;
  end if;

  return jsonb_build_object('accepted', true, 'reaction_ms', v_elapsed_ms, 'points', v_score, 'answer_key', v_answer);
end;
$$;

-- Reset challenge-specific data when a guest leaves and the host returns to the lobby.
create or replace function public.ascent_leave_room(p_room_code text, p_player_secret text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_room public.ascent_versus_rooms%rowtype;
  v_player public.ascent_versus_players%rowtype;
begin
  select r.* into v_room
  from public.ascent_versus_rooms r
  join public.ascent_versus_players p on p.room_id = r.id
  where r.room_code = upper(trim(p_room_code))
    and p.player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex')
  for update of r;
  if not found then return true; end if;

  select * into v_player
  from public.ascent_versus_players
  where room_id = v_room.id
    and player_secret_hash = encode(digest(p_player_secret, 'sha256'), 'hex');

  if v_player.is_host then
    delete from public.ascent_versus_rooms where id = v_room.id;
    return true;
  end if;

  delete from public.ascent_versus_players where id = v_player.id;
  update public.ascent_versus_rooms
  set phase = 'lobby',
      category_key = null,
      round_starts_at = null,
      round_ends_at = null,
      challenge_prompt = null,
      challenge_data = '{}'::jsonb,
      challenge_answer = null
  where id = v_room.id;
  return true;
end;
$$;

revoke all on function public.ascent_create_game_room(text, text, text, text, text) from public;
revoke all on function public.ascent_react(text, text, integer) from public;
grant execute on function public.ascent_create_game_room(text, text, text, text, text) to anon;
grant execute on function public.ascent_react(text, text, integer) to anon;

commit;
