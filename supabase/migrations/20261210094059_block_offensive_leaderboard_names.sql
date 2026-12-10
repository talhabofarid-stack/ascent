-- ASCENT leaderboards: block offensive pilot names (slurs and insults), in English and Dutch.
-- Matching ignores case, spacing, punctuation, repeated letters, and common leetspeak.
begin;

create or replace function public.ascent_leaderboard_name_blocked(p_name text)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  v_s text := translate(lower(coalesce(p_name, '')), '0134578@$!+', 'oieastbasit');
  v_letters text := regexp_replace(v_s, '[^a-z]', '', 'g');
  v_squeezed text := regexp_replace(v_letters, '(.)\1+', '\1', 'g');
  v_tokens text[] := array(select t from unnest(regexp_split_to_array(v_s, '[^a-z]+')) t where t <> '');
  v_tokens_sq text[] := array(select regexp_replace(t, '(.)\1+', '\1', 'g') from unnest(regexp_split_to_array(v_s, '[^a-z]+')) t where t <> '');
  w text;
begin
  foreach w in array array['nigg','faggot','fagot','fuck','bitch','retard','hitler','rapist','kankerhomo','flikker','mongool','neger','pedo'] loop
    if position(w in v_letters) > 0 or position(w in v_squeezed) > 0 then return true; end if;
  end loop;
  foreach w in array array['cunt','whore','hoer','slut','dick','pussy','asshole','ass','shit','bastard','dyke','rape','coon','spic','chink','gook','kike','tranny','nazi','kut','lul','klootzak','kanker','sukkel','hufter','debiel','eikel','tering','godverdomme','kakker'] loop
    if w = any(v_tokens) or w = any(v_tokens_sq) then return true; end if;
  end loop;
  return false;
end;
$$;

-- Submit: same rules as before, plus the blocked-name check.
create or replace function public.ascent_leaderboard_submit(p_board text, p_name text, p_score integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_max integer := 1000;
  v_rank integer;
begin
  if p_board is null or p_board !~ '^(quiz-big|quiz-daily|crew:(orbit|dock|const|meteor|fuel|breaker|math|match|snake|lander|whack|signal|hopper|cargo|hunt|ion|scramble|pong))$' then
    raise exception 'Unknown leaderboard.';
  end if;
  if p_score is null or p_score < 0 or p_score > v_max then
    raise exception 'Score is out of range for this board.';
  end if;
  if v_name !~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{1,17}$' then
    raise exception 'Use 2 to 18 letters, numbers, spaces, dots, dashes, or underscores.';
  end if;
  if public.ascent_leaderboard_name_blocked(v_name) then
    raise exception 'That pilot name is not allowed. Choose another name.';
  end if;
  if exists (
    select 1 from public.ascent_leaderboard_scores
    where board = p_board and name = v_name and created_at > now() - interval '10 seconds'
  ) then
    raise exception 'Please wait a few seconds before saving another score.';
  end if;

  insert into public.ascent_leaderboard_scores (board, name, score) values (p_board, v_name, p_score);

  select 1 + count(*) into v_rank
  from (
    select name, max(score) as best from public.ascent_leaderboard_scores
    where board = p_board group by name
  ) b
  where b.best > (select max(score) from public.ascent_leaderboard_scores where board = p_board and name = v_name);

  return jsonb_build_object('rank', v_rank, 'name', v_name, 'score', p_score);
end;
$$;

commit;
