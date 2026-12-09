-- ASCENT leaderboards: cap every board score at 1000.
-- Crew Lab scores are at most 1000 (1000 - 25 points per second). The earlier limit of
-- 1,000,000 was too loose because the browser reports scores itself.
begin;

alter table public.ascent_leaderboard_scores drop constraint if exists ascent_leaderboard_scores_score_check;
alter table public.ascent_leaderboard_scores add constraint ascent_leaderboard_scores_score_check check (score between 0 and 1000);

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
