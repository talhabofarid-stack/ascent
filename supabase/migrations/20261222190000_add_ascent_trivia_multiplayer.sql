-- Trivia Arena multiplayer rooms. Browser access is through secret-checked RPCs only.
create table if not exists public.ascent_trivia_rooms (
 id uuid primary key default gen_random_uuid(), room_code text not null unique check(room_code ~ '^[A-Z2-9]{6}$'),
 phase text not null default 'lobby' check(phase in ('lobby','playing','results','closed')),
 round_number integer not null default 0 check(round_number between 0 and 10), question text,
 options jsonb not null default '[]'::jsonb, correct_index integer check(correct_index between 0 and 3),
 round_starts_at timestamptz, round_ends_at timestamptz, created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '2 hours');
create table if not exists public.ascent_trivia_players (
 id uuid primary key default gen_random_uuid(), room_id uuid not null references public.ascent_trivia_rooms(id) on delete cascade,
 player_name text not null check(char_length(player_name) between 2 and 18), player_secret_hash text not null unique check(char_length(player_secret_hash)=64),
 is_host boolean not null default false,total_score integer not null default 0 check(total_score>=0),
 joined_at timestamptz not null default now(),last_seen_at timestamptz not null default now());
create table if not exists public.ascent_trivia_answers (
 id uuid primary key default gen_random_uuid(),room_id uuid not null references public.ascent_trivia_rooms(id) on delete cascade,
 player_id uuid not null references public.ascent_trivia_players(id) on delete cascade,
 round_number integer not null check(round_number between 1 and 10),answer_index integer not null check(answer_index between 0 and 3),
 is_correct boolean not null,score_delta integer not null default 0 check(score_delta>=0),submitted_at timestamptz not null default now(),
 unique(player_id,round_number));
create index if not exists ascent_trivia_players_room_idx on public.ascent_trivia_players(room_id);
create index if not exists ascent_trivia_answers_room_round_idx on public.ascent_trivia_answers(room_id,round_number);
alter table public.ascent_trivia_rooms enable row level security;alter table public.ascent_trivia_players enable row level security;alter table public.ascent_trivia_answers enable row level security;
revoke all on public.ascent_trivia_rooms,public.ascent_trivia_players,public.ascent_trivia_answers from anon,authenticated,public;
create or replace function public.ascent_trivia_room_state(p_room_code text,p_player_secret text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare r public.ascent_trivia_rooms%rowtype;me public.ascent_trivia_players%rowtype;ps jsonb;ans jsonb;
begin
 select x.* into r from public.ascent_trivia_rooms x join public.ascent_trivia_players p on p.room_id=x.id where x.room_code=upper(trim(p_room_code)) and p.player_secret_hash=encode(digest(p_player_secret,'sha256'),'hex');
 if not found or r.expires_at<=now() then raise exception 'Room not found or expired.';end if;
 select * into me from public.ascent_trivia_players where room_id=r.id and player_secret_hash=encode(digest(p_player_secret,'sha256'),'hex');
 update public.ascent_trivia_players set last_seen_at=now() where id=me.id;
 if r.phase='playing' and r.round_ends_at<=now() then update public.ascent_trivia_rooms set phase='results' where id=r.id returning * into r;end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.player_name,'host',p.is_host,'score',p.total_score,'connected',p.last_seen_at>now()-interval '15 seconds') order by p.joined_at),'[]'::jsonb) into ps from public.ascent_trivia_players p where p.room_id=r.id;
 select coalesce(jsonb_agg(jsonb_build_object('player_id',a.player_id,'answer_index',a.answer_index,'correct',a.is_correct,'points',a.score_delta)),'[]'::jsonb) into ans from public.ascent_trivia_answers a where a.room_id=r.id and a.round_number=r.round_number;
 return jsonb_build_object('room_code',r.room_code,'phase',r.phase,'round_number',r.round_number,'question',r.question,'options',r.options,'correct_index',case when r.phase='results' then r.correct_index else null end,'round_starts_at',r.round_starts_at,'round_ends_at',r.round_ends_at,'server_now',now(),'you',jsonb_build_object('id',me.id,'name',me.player_name,'host',me.is_host),'players',ps,'answers',ans);
end $$;
create or replace function public.ascent_trivia_create_room(p_room_code text,p_player_name text,p_player_secret text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare rid uuid;begin
 if upper(trim(p_room_code)) !~ '^[A-Z2-9]{6}$' then raise exception 'Invalid room code.';end if;
 if char_length(trim(p_player_name)) not between 2 and 18 then raise exception 'Name must be 2–18 characters.';end if;
 if char_length(p_player_secret)<32 then raise exception 'Invalid room credential.';end if;
 insert into public.ascent_trivia_rooms(room_code) values(upper(trim(p_room_code))) returning id into rid;
 insert into public.ascent_trivia_players(room_id,player_name,player_secret_hash,is_host) values(rid,trim(p_player_name),encode(digest(p_player_secret,'sha256'),'hex'),true);
 return public.ascent_trivia_room_state(p_room_code,p_player_secret);
end $$;
create or replace function public.ascent_trivia_join_room(p_room_code text,p_player_name text,p_player_secret text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare r public.ascent_trivia_rooms%rowtype;begin
 if char_length(trim(p_player_name)) not between 2 and 18 then raise exception 'Name must be 2–18 characters.';end if;
 if char_length(p_player_secret)<32 then raise exception 'Invalid room credential.';end if;
 select * into r from public.ascent_trivia_rooms where room_code=upper(trim(p_room_code)) for update;
 if not found or r.expires_at<=now() or r.phase<>'lobby' then raise exception 'Room unavailable or already started.';end if;
 if (select count(*) from public.ascent_trivia_players where room_id=r.id)>=4 then raise exception 'Room is full (4 players).';end if;
 insert into public.ascent_trivia_players(room_id,player_name,player_secret_hash) values(r.id,trim(p_player_name),encode(digest(p_player_secret,'sha256'),'hex'));
 return public.ascent_trivia_room_state(p_room_code,p_player_secret);
end $$;
create or replace function public.ascent_trivia_start_round(p_room_code text,p_player_secret text,p_question text,p_options jsonb,p_correct_index integer) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare r public.ascent_trivia_rooms%rowtype;me public.ascent_trivia_players%rowtype;begin
 select x.* into r from public.ascent_trivia_rooms x join public.ascent_trivia_players p on p.room_id=x.id where x.room_code=upper(trim(p_room_code)) and p.player_secret_hash=encode(digest(p_player_secret,'sha256'),'hex') for update of x;
 if not found or r.expires_at<=now() then raise exception 'Room unavailable.';end if;
 select * into me from public.ascent_trivia_players where room_id=r.id and player_secret_hash=encode(digest(p_player_secret,'sha256'),'hex');
 if not me.is_host then raise exception 'Only the host can start a round.';end if;
 if r.phase not in ('lobby','results') then raise exception 'A round is already active.';end if;
 if (select count(*) from public.ascent_trivia_players where room_id=r.id)<2 then raise exception 'Wait for at least one opponent.';end if;
 if r.round_number>=10 then raise exception 'This match is complete.';end if;
 if char_length(trim(p_question)) not between 5 and 240 or jsonb_typeof(p_options)<>'array' or jsonb_array_length(p_options)<>4 or p_correct_index not between 0 and 3 then raise exception 'Invalid question payload.';end if;
 update public.ascent_trivia_rooms set phase='playing',round_number=round_number+1,question=trim(p_question),options=p_options,correct_index=p_correct_index,round_starts_at=now()+interval '2 seconds',round_ends_at=now()+interval '17 seconds' where id=r.id;
 return public.ascent_trivia_room_state(p_room_code,p_player_secret);
end $$;
create or replace function public.ascent_trivia_submit_answer(p_room_code text,p_player_secret text,p_round_number integer,p_answer_index integer) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare r public.ascent_trivia_rooms%rowtype;me public.ascent_trivia_players%rowtype;ok boolean;pts integer;begin
 select x.* into r from public.ascent_trivia_rooms x join public.ascent_trivia_players p on p.room_id=x.id where x.room_code=upper(trim(p_room_code)) and p.player_secret_hash=encode(digest(p_player_secret,'sha256'),'hex') for update of x;
 if not found or r.expires_at<=now() then raise exception 'Room unavailable.';end if;
 select * into me from public.ascent_trivia_players where room_id=r.id and player_secret_hash=encode(digest(p_player_secret,'sha256'),'hex');
 update public.ascent_trivia_players set last_seen_at=now() where id=me.id;
 if r.phase<>'playing' or r.round_number<>p_round_number or now()<r.round_starts_at or now()>r.round_ends_at then raise exception 'Answer window is closed.';end if;
 if p_answer_index not between 0 and 3 then raise exception 'Invalid answer.';end if;
 if exists(select 1 from public.ascent_trivia_answers where player_id=me.id and round_number=r.round_number) then raise exception 'Answer already locked.';end if;
 ok:=p_answer_index=r.correct_index;pts:=case when ok then 100+greatest(0,floor(extract(epoch from (r.round_ends_at-now()))*5)::integer) else 0 end;
 insert into public.ascent_trivia_answers(room_id,player_id,round_number,answer_index,is_correct,score_delta) values(r.id,me.id,r.round_number,p_answer_index,ok,pts);
 update public.ascent_trivia_players set total_score=total_score+pts where id=me.id;
 if (select count(*) from public.ascent_trivia_answers where room_id=r.id and round_number=r.round_number)>=(select count(*) from public.ascent_trivia_players where room_id=r.id) then update public.ascent_trivia_rooms set phase='results' where id=r.id;end if;
 return jsonb_build_object('accepted',true,'correct',ok,'points',pts);
end $$;
revoke all on function public.ascent_trivia_room_state(text,text),public.ascent_trivia_create_room(text,text,text),public.ascent_trivia_join_room(text,text,text),public.ascent_trivia_start_round(text,text,text,jsonb,integer),public.ascent_trivia_submit_answer(text,text,integer,integer) from public;
grant execute on function public.ascent_trivia_room_state(text,text),public.ascent_trivia_create_room(text,text,text),public.ascent_trivia_join_room(text,text,text),public.ascent_trivia_start_round(text,text,text,jsonb,integer),public.ascent_trivia_submit_answer(text,text,integer,integer) to anon,authenticated;