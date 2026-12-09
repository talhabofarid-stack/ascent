-- ASCENT global leaderboards: Big Quiz, Daily Quiz, and one board per Crew Lab minigame.
-- The browser has no direct table access. It calls two security-definer RPCs:
--   ascent_leaderboard_top(p_board, p_limit)     -> best score per name, highest first
--   ascent_leaderboard_submit(p_board, p_name, p_score) -> stores a score, returns its rank
-- Scores are self-reported by the browser and cannot be verified by the server. The RPCs
-- therefore enforce strict board, name, and score bounds, plus a short per-name cooldown.

begin;

create table if not exists public.ascent_leaderboard_scores (
  id uuid primary key default gen_random_uuid(),
  board text not null check (
    board in ('quiz-big', 'quiz-daily')
    or board ~ '^crew:(orbit|dock|const|meteor|fuel|breaker|math|match|snake|lander|whack|signal|hopper|cargo|hunt|ion|scramble|pong)$'
  ),
  name text not null check (name ~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{1,17}$'),
  score integer not null check (score between 0 and 1000000),
  created_at timestamptz not null default now()
);

create index if not exists ascent_leaderboard_scores_board_score_idx
  on public.ascent_leaderboard_scores (board, score desc);
create index if not exists ascent_leaderboard_scores_name_board_idx
  on public.ascent_leaderboard_scores (name, board, created_at desc);

alter table public.ascent_leaderboard_scores enable row level security;
revoke all on table public.ascent_leaderboard_scores from anon, authenticated, public;

drop policy if exists "deny direct browser leaderboard access" on public.ascent_leaderboard_scores;
create policy "deny direct browser leaderboard access" on public.ascent_leaderboard_scores
  for all to anon, authenticated using (false) with check (false);

create or replace function public.ascent_leaderboard_top(p_board text, p_limit integer default 10)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 10), 1), 25);
  v_result jsonb;
begin
  if p_board is null or p_board !~ '^(quiz-big|quiz-daily|crew:(orbit|dock|const|meteor|fuel|breaker|math|match|snake|lander|whack|signal|hopper|cargo|hunt|ion|scramble|pong))$' then
    raise exception 'Unknown leaderboard.';
  end if;
  select coalesce(jsonb_agg(row_to_json(t) order by t.score desc, t.updated_at asc), '[]'::jsonb)
    into v_result
  from (
    select name, max(score) as score, min(created_at) as updated_at
    from public.ascent_leaderboard_scores
    where board = p_board
    group by name
    order by max(score) desc, min(created_at) asc
    limit v_limit
  ) t;
  return v_result;
end;
$$;

create or replace function public.ascent_leaderboard_submit(p_board text, p_name text, p_score integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_max integer;
  v_rank integer;
begin
  if p_board is null or p_board !~ '^(quiz-big|quiz-daily|crew:(orbit|dock|const|meteor|fuel|breaker|math|match|snake|lander|whack|signal|hopper|cargo|hunt|ion|scramble|pong))$' then
    raise exception 'Unknown leaderboard.';
  end if;
  if p_board = 'quiz-big' or p_board = 'quiz-daily' then
    v_max := 1000;
  else
    v_max := 1000000;
  end if;
  if p_score is null or p_score < 0 or p_score > v_max then
    raise exception 'Score is out of range for this board.';
  end if;
  if v_name !~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{1,17}$' then
    raise exception 'Use 2 to 18 letters, numbers, spaces, dots, dashes, or underscores.';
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

revoke all on function public.ascent_leaderboard_top(text, integer) from public;
revoke all on function public.ascent_leaderboard_submit(text, text, integer) from public;
grant execute on function public.ascent_leaderboard_top(text, integer) to anon, authenticated;
grant execute on function public.ascent_leaderboard_submit(text, text, integer) to anon, authenticated;

commit;
