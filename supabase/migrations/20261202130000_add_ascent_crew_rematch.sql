-- ASCENT Crew Lab — rematch for online duels.
-- A rematch starts only when both players have finished the round and both ask for it.
-- It then clears both scores and draws a new route seed on the server.

begin;

alter table public.ascent_crew_duels
  add column if not exists host_rematch boolean not null default false,
  add column if not exists guest_rematch boolean not null default false;

create or replace function public.ascent_crew_rematch(p_room_code text, p_player_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r public.ascent_crew_duels%rowtype;
  v_hash text;
  v_started boolean := false;
begin
  select * into r from public.ascent_crew_duels where room_code = upper(trim(coalesce(p_room_code, ''))) for update;
  if not found or r.expires_at <= now() then
    raise exception 'Room not found or expired.';
  end if;
  v_hash := encode(extensions.digest(coalesce(p_player_secret, ''), 'sha256'), 'hex');
  if v_hash = r.host_secret_hash then
    if r.guest_name is null or r.host_score is null or r.guest_score is null then
      raise exception 'The rematch is available after both players have finished.';
    end if;
    update public.ascent_crew_duels set host_rematch = true where id = r.id;
  elsif r.guest_secret_hash is not null and v_hash = r.guest_secret_hash then
    if r.host_score is null or r.guest_score is null then
      raise exception 'The rematch is available after both players have finished.';
    end if;
    update public.ascent_crew_duels set guest_rematch = true where id = r.id;
  else
    raise exception 'Room not found or expired.';
  end if;

  select * into r from public.ascent_crew_duels where id = r.id;
  if r.host_rematch and r.guest_rematch then
    update public.ascent_crew_duels
    set host_score = null,
        guest_score = null,
        host_rematch = false,
        guest_rematch = false,
        seed = floor(random() * 2147483646)::integer,
        expires_at = now() + interval '2 hours'
    where id = r.id;
    v_started := true;
  end if;

  return public.ascent_crew_state(r.room_code, p_player_secret) || jsonb_build_object('started', v_started);
end;
$$;

grant execute on function public.ascent_crew_rematch(text, text) to anon, authenticated;

commit;
