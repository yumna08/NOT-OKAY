-- ECHO: CTRL+HER — Phase 1 Security & Data Integrity Hardening
-- 1. Lock down RLS & table privileges so players have read-only access to their own
--    progress/scoring rows and cannot directly tamper with scores, clues, puzzles, or unlocks.
-- 2. Harden handle_new_auth_user() and add column-protection trigger on player_profiles.
-- 3. Provide atomic, service_role-only SECURITY DEFINER RPCs for all progress, clue,
--    puzzle, hint, scoring, and mission completion mutations.

-- ============================================================================
-- 1. Harden RLS policies across all seven player tables (SELECT-only for players)
-- ============================================================================

-- player_profiles
drop policy if exists "Players can insert own profile" on public.player_profiles;
drop policy if exists "Players can update own display name only" on public.player_profiles;
drop policy if exists "Players can view own profile" on public.player_profiles;
create policy "Players can view own profile"
  on public.player_profiles for select
  to authenticated
  using (auth.uid() = id);

-- player_mission_progress
drop policy if exists "Players can manage own mission progress" on public.player_mission_progress;
drop policy if exists "Players can view own mission progress" on public.player_mission_progress;
create policy "Players can view own mission progress"
  on public.player_mission_progress for select
  to authenticated
  using (auth.uid() = user_id);

-- discovered_clues
drop policy if exists "Players can manage own discovered clues" on public.discovered_clues;
drop policy if exists "Players can view own discovered clues" on public.discovered_clues;
create policy "Players can view own discovered clues"
  on public.discovered_clues for select
  to authenticated
  using (auth.uid() = user_id);

-- puzzle_attempts
drop policy if exists "Players can manage own puzzle attempts" on public.puzzle_attempts;
drop policy if exists "Players can view own puzzle attempts" on public.puzzle_attempts;
create policy "Players can view own puzzle attempts"
  on public.puzzle_attempts for select
  to authenticated
  using (auth.uid() = user_id);

-- puzzle_completions
drop policy if exists "Players can manage own puzzle completions" on public.puzzle_completions;
drop policy if exists "Players can view own puzzle completions" on public.puzzle_completions;
create policy "Players can view own puzzle completions"
  on public.puzzle_completions for select
  to authenticated
  using (auth.uid() = user_id);

-- puzzle_hint_usages
drop policy if exists "Players can manage own hint usages" on public.puzzle_hint_usages;
drop policy if exists "Players can view own hint usages" on public.puzzle_hint_usages;
create policy "Players can view own hint usages"
  on public.puzzle_hint_usages for select
  to authenticated
  using (auth.uid() = user_id);

-- player_achievements
drop policy if exists "Players can manage own achievements" on public.player_achievements;
drop policy if exists "Players can view own achievements" on public.player_achievements;
create policy "Players can view own achievements"
  on public.player_achievements for select
  to authenticated
  using (auth.uid() = user_id);

-- Defense-in-depth: revoke all direct privileges from PUBLIC, anon, and authenticated
-- then grant SELECT-only to authenticated (aligned with FOR SELECT RLS policies)
revoke all on
  public.player_profiles,
  public.player_mission_progress,
  public.discovered_clues,
  public.puzzle_attempts,
  public.puzzle_completions,
  public.puzzle_hint_usages,
  public.player_achievements
from public, anon, authenticated;

grant select on
  public.player_profiles,
  public.player_mission_progress,
  public.discovered_clues,
  public.puzzle_attempts,
  public.puzzle_completions,
  public.puzzle_hint_usages,
  public.player_achievements
to authenticated;

grant all on
  public.player_profiles,
  public.player_mission_progress,
  public.discovered_clues,
  public.puzzle_attempts,
  public.puzzle_completions,
  public.puzzle_hint_usages,
  public.player_achievements
to service_role;

-- ============================================================================
-- 2. Harden auth/timestamp triggers & protect sensitive player_profiles columns
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_is_guest boolean;
begin
  -- Anonymous auth users are always guests regardless of client-supplied metadata
  v_is_guest := coalesce(new.is_anonymous, false)
    or lower(coalesce(new.raw_user_meta_data ->> 'is_guest', 'false')) = 'true';

  insert into public.player_profiles (id, display_name, role, is_guest)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    'player',
    v_is_guest
  )
  on conflict (id) do nothing;

  -- Only registered players receive persistent mission progress rows
  if not v_is_guest then
    insert into public.player_mission_progress (user_id, mission_id, status)
    values (new.id, 'mission-01', 'unlocked')
    on conflict (user_id, mission_id) do nothing;
  end if;

  return new;
end;
$$;

create or replace function public.protect_player_profile_columns()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
    and current_user not in ('postgres', 'supabase_admin', 'service_role')
  then
    if new.id is distinct from old.id
      or new.role is distinct from old.role
      or new.is_guest is distinct from old.is_guest
      or new.total_score is distinct from old.total_score
      or new.created_at is distinct from old.created_at
    then
      raise exception 'Forbidden modification of protected profile fields'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_player_profiles_protect_sensitive on public.player_profiles;
create trigger trg_player_profiles_protect_sensitive
  before update on public.player_profiles
  for each row execute function public.protect_player_profile_columns();

-- ============================================================================
-- 3. Internal helper & atomic service_role-only SECURITY DEFINER RPCs
-- ============================================================================

create or replace function public._assert_trusted_player_mutation(p_user_id uuid)
returns public.player_profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile public.player_profiles;
begin
  if p_user_id is null then
    raise exception 'INVALID_USER_ID' using errcode = '22023';
  end if;

  -- Require a trusted service_role request from PostgREST; never rely on
  -- SECURITY DEFINER's current_user or auth.uid() = p_user_id.
  -- Direct SQL administrative testing is allowed only when no JWT claims exist,
  -- session_user is postgres/supabase_admin, and active role is not downgraded.
  if coalesce(auth.role(), '') <> 'service_role' then
    if not (
      nullif(current_setting('request.jwt.claims', true), '') is null
      and nullif(current_setting('request.jwt.claim.role', true), '') is null
      and session_user in ('postgres', 'supabase_admin')
      and coalesce(nullif(current_setting('role', true), ''), 'none')
        in ('none', 'postgres', 'supabase_admin', 'service_role')
    ) then
      raise exception 'UNAUTHORIZED_MUTATION' using errcode = '42501';
    end if;
  end if;

  select *
    into v_profile
    from public.player_profiles
   where id = p_user_id
   for update;

  if not found then
    raise exception 'PLAYER_PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_profile.is_guest then
    raise exception 'GUEST_PERSISTENCE_FORBIDDEN' using errcode = '42501';
  end if;

  return v_profile;
end;
$$;

create or replace function public._assert_mission_available(
  p_user_id uuid,
  p_mission_id text
)
returns public.player_mission_progress
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.player_mission_progress;
begin
  select *
    into v_row
    from public.player_mission_progress pmp
   where pmp.user_id = p_user_id
     and pmp.mission_id = p_mission_id;

  if not found then
    raise exception 'MISSION_NOT_AVAILABLE' using errcode = '42501';
  end if;

  if v_row.status = 'locked' then
    raise exception 'MISSION_LOCKED' using errcode = '42501';
  end if;

  return v_row;
end;
$$;

create or replace function public._recalculate_player_scores(
  p_user_id uuid,
  p_mission_id text,
  p_total_mission_clues integer,
  p_clue_points integer default 25,
  p_completion_bonus integer default 100
)
returns table (
  mission_score integer,
  total_score integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_clue_count integer := 0;
  v_puzzle_points integer := 0;
  v_completion_rewarded boolean := false;
  v_mission_status text := null;
  v_completed_count integer := 0;
  v_mission_score integer := 0;
  v_total_score integer := 0;
begin
  if p_user_id is null then
    raise exception 'INVALID_USER_ID' using errcode = '22023';
  end if;

  if p_mission_id is null or length(btrim(p_mission_id)) = 0
    or p_total_mission_clues is null or p_total_mission_clues < 0
    or p_clue_points is null or p_clue_points < 0
    or p_completion_bonus is null or p_completion_bonus < 0
  then
    raise exception 'INVALID_SCORE_RECALC_INPUT' using errcode = '22023';
  end if;

  select count(*)::integer
    into v_clue_count
    from public.discovered_clues
   where user_id = p_user_id
     and mission_id = p_mission_id;

  select coalesce(sum(points_awarded), 0)::integer
    into v_puzzle_points
    from public.puzzle_completions
   where user_id = p_user_id
     and mission_id = p_mission_id;

  select status, completion_rewarded
    into v_mission_status, v_completion_rewarded
    from public.player_mission_progress
   where user_id = p_user_id
     and mission_id = p_mission_id;

  v_mission_score := (greatest(0, v_clue_count) * p_clue_points)
    + greatest(0, v_puzzle_points)
    + case when coalesce(v_completion_rewarded, false) then p_completion_bonus else 0 end;

  if v_mission_status is not null then
    update public.player_mission_progress
       set score = v_mission_score
     where user_id = p_user_id
       and mission_id = p_mission_id;
  else
    insert into public.player_mission_progress (user_id, mission_id, status, started_at, score)
    values (p_user_id, p_mission_id, 'in_progress', now(), v_mission_score)
    on conflict (user_id, mission_id) do update
      set score = excluded.score,
          started_at = coalesce(public.player_mission_progress.started_at, excluded.started_at);
    v_mission_status := 'in_progress';
  end if;

  if v_clue_count >= 1 then
    insert into public.player_achievements (user_id, achievement_code, mission_id)
    values (p_user_id, 'first_clue_found', p_mission_id)
    on conflict (user_id, achievement_code) do nothing;
  end if;

  if p_total_mission_clues > 0 and v_clue_count >= p_total_mission_clues then
    insert into public.player_achievements (user_id, achievement_code, mission_id)
    values (p_user_id, 'all_clues_' || p_mission_id, p_mission_id)
    on conflict (user_id, achievement_code) do nothing;
  end if;

  if v_mission_status = 'completed' then
    insert into public.player_achievements (user_id, achievement_code, mission_id)
    values (p_user_id, 'completed_' || p_mission_id, p_mission_id)
    on conflict (user_id, achievement_code) do nothing;
  end if;

  select count(*)::integer
    into v_completed_count
    from public.player_mission_progress
   where user_id = p_user_id
     and status = 'completed';

  if v_completed_count >= 3 then
    insert into public.player_achievements (user_id, achievement_code, mission_id)
    values (p_user_id, 'ctrl_her_graduate', null)
    on conflict (user_id, achievement_code) do nothing;
  end if;

  select coalesce(sum(score), 0)::integer
    into v_total_score
    from public.player_mission_progress
   where user_id = p_user_id;

  update public.player_profiles
     set total_score = v_total_score
   where id = p_user_id;

  return query select v_mission_score, v_total_score;
end;
$$;

create or replace function public.rpc_unlock_mission(
  p_user_id uuid,
  p_mission_id text,
  p_prereq_mission_id text default null
)
returns table (
  mission_id text,
  status text,
  already_unlocked boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_existing_status text;
  v_prereq_status text;
begin
  perform public._assert_trusted_player_mutation(p_user_id);

  if p_mission_id is null or length(btrim(p_mission_id)) = 0 then
    raise exception 'INVALID_MISSION_ID' using errcode = '22023';
  end if;

  if p_prereq_mission_id is not null and (
    length(btrim(p_prereq_mission_id)) = 0
    or btrim(p_prereq_mission_id) = btrim(p_mission_id)
  ) then
    raise exception 'INVALID_PREREQUISITE_MISSION_ID' using errcode = '22023';
  end if;

  select pmp.status
    into v_existing_status
    from public.player_mission_progress pmp
   where pmp.user_id = p_user_id
     and pmp.mission_id = p_mission_id;

  if v_existing_status is not null and v_existing_status <> 'locked' then
    return query select p_mission_id, v_existing_status, true;
    return;
  end if;

  if p_prereq_mission_id is not null then
    select pmp.status
      into v_prereq_status
      from public.player_mission_progress pmp
     where pmp.user_id = p_user_id
       and pmp.mission_id = p_prereq_mission_id;

    if coalesce(v_prereq_status, '') <> 'completed' then
      raise exception 'PREREQUISITE_NOT_MET' using errcode = '42501';
    end if;
  end if;

  insert into public.player_mission_progress (user_id, mission_id, status)
  values (p_user_id, p_mission_id, 'unlocked')
  on conflict (user_id, mission_id) do update
    set status = 'unlocked'
  where public.player_mission_progress.status = 'locked';

  return query select p_mission_id, 'unlocked'::text, false;
end;
$$;

create or replace function public.rpc_record_clue_discovery(
  p_user_id uuid,
  p_mission_id text,
  p_clue_id text,
  p_source_type text,
  p_source_id text,
  p_total_mission_clues integer,
  p_clue_points integer default 25,
  p_completion_bonus integer default 100
)
returns table (
  status text,
  discovered_at timestamptz,
  mission_score integer,
  total_score integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile public.player_profiles;
  v_now timestamptz := now();
  v_inserted_at timestamptz;
  v_existing_at timestamptz;
  v_mission_score integer := 0;
  v_mission_row public.player_mission_progress;
  v_scores record;
begin
  v_profile := public._assert_trusted_player_mutation(p_user_id);

  if p_mission_id is null or length(btrim(p_mission_id)) = 0
    or p_clue_id is null or length(btrim(p_clue_id)) = 0
    or p_source_id is null or length(btrim(p_source_id)) = 0
    or p_source_type is null or p_source_type not in ('profile', 'post', 'message')
    or p_total_mission_clues is null or p_total_mission_clues <= 0
    or p_clue_points is null or p_clue_points < 0
    or p_completion_bonus is null or p_completion_bonus < 0
  then
    raise exception 'INVALID_CLUE_DISCOVERY_INPUT' using errcode = '22023';
  end if;

  v_mission_row := public._assert_mission_available(p_user_id, p_mission_id);

  insert into public.discovered_clues (
    user_id, mission_id, clue_id, source_type, source_id, discovered_at
  )
  values (
    p_user_id, p_mission_id, p_clue_id, p_source_type, p_source_id, v_now
  )
  on conflict (user_id, mission_id, clue_id) do nothing
  returning public.discovered_clues.discovered_at into v_inserted_at;

  if v_inserted_at is null then
    select dc.discovered_at
      into v_existing_at
      from public.discovered_clues dc
     where dc.user_id = p_user_id
       and dc.mission_id = p_mission_id
       and dc.clue_id = p_clue_id;

    select coalesce(pmp.score, 0)
      into v_mission_score
      from public.player_mission_progress pmp
     where pmp.user_id = p_user_id
       and pmp.mission_id = p_mission_id;

    return query select
      'already_discovered'::text,
      coalesce(v_existing_at, v_now),
      coalesce(v_mission_score, 0),
      v_profile.total_score;
    return;
  end if;

  if v_mission_row.status = 'unlocked' then
    update public.player_mission_progress
       set status = 'in_progress',
           started_at = coalesce(started_at, v_now)
     where user_id = p_user_id
       and mission_id = p_mission_id;
  end if;

  select r.mission_score, r.total_score
    into v_scores
    from public._recalculate_player_scores(
      p_user_id,
      p_mission_id,
      p_total_mission_clues,
      p_clue_points,
      p_completion_bonus
    ) r;

  return query select
    'newly_collected'::text,
    v_inserted_at,
    v_scores.mission_score,
    v_scores.total_score;
end;
$$;

create or replace function public.rpc_record_puzzle_hint(
  p_user_id uuid,
  p_mission_id text,
  p_puzzle_id text,
  p_hint_index integer
)
returns table (
  already_used boolean,
  used_count integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_inserted_id uuid;
  v_used_count integer := 0;
begin
  perform public._assert_trusted_player_mutation(p_user_id);

  if p_mission_id is null or length(btrim(p_mission_id)) = 0
    or p_puzzle_id is null or length(btrim(p_puzzle_id)) = 0
    or p_hint_index is null or p_hint_index < 0
  then
    raise exception 'INVALID_HINT_INPUT' using errcode = '22023';
  end if;

  perform public._assert_mission_available(p_user_id, p_mission_id);

  insert into public.puzzle_hint_usages (user_id, mission_id, puzzle_id, hint_index)
  values (p_user_id, p_mission_id, p_puzzle_id, p_hint_index)
  on conflict (user_id, puzzle_id, hint_index) do nothing
  returning id into v_inserted_id;

  select count(*)::integer
    into v_used_count
    from public.puzzle_hint_usages phu
   where phu.user_id = p_user_id
     and phu.puzzle_id = p_puzzle_id;

  return query select (v_inserted_id is null), v_used_count;
end;
$$;

create or replace function public.rpc_record_puzzle_submission(
  p_user_id uuid,
  p_mission_id text,
  p_puzzle_id text,
  p_submitted_answer jsonb,
  p_is_correct boolean,
  p_max_points integer,
  p_hint_penalty integer,
  p_min_solve_points integer,
  p_total_mission_clues integer,
  p_clue_points integer default 25,
  p_completion_bonus integer default 100
)
returns table (
  already_solved boolean,
  points_awarded integer,
  total_score integer,
  attempt_count integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile public.player_profiles;
  v_existing_completion uuid;
  v_hints_count integer := 0;
  v_points_awarded integer := 0;
  v_attempt_count integer := 0;
  v_scores record;
begin
  v_profile := public._assert_trusted_player_mutation(p_user_id);

  if p_mission_id is null or length(btrim(p_mission_id)) = 0
    or p_puzzle_id is null or length(btrim(p_puzzle_id)) = 0
    or p_submitted_answer is null or p_submitted_answer = 'null'::jsonb
    or p_is_correct is null
    or p_max_points is null or p_max_points < 0
    or p_hint_penalty is null or p_hint_penalty < 0
    or p_min_solve_points is null or p_min_solve_points < 0
    or p_total_mission_clues is null or p_total_mission_clues < 0
    or p_clue_points is null or p_clue_points < 0
    or p_completion_bonus is null or p_completion_bonus < 0
  then
    raise exception 'INVALID_PUZZLE_SUBMISSION_INPUT' using errcode = '22023';
  end if;

  perform public._assert_mission_available(p_user_id, p_mission_id);

  select pc.id
    into v_existing_completion
    from public.puzzle_completions pc
   where pc.user_id = p_user_id
     and pc.puzzle_id = p_puzzle_id;

  if v_existing_completion is not null then
    select count(*)::integer
      into v_attempt_count
      from public.puzzle_attempts pa
     where pa.user_id = p_user_id
       and pa.puzzle_id = p_puzzle_id;

    return query select true, 0, v_profile.total_score, v_attempt_count;
    return;
  end if;

  if p_is_correct then
    select count(*)::integer
      into v_hints_count
      from public.puzzle_hint_usages phu
     where phu.user_id = p_user_id
       and phu.puzzle_id = p_puzzle_id;

    v_points_awarded := greatest(
      p_min_solve_points,
      p_max_points - (greatest(0, v_hints_count) * p_hint_penalty)
    );

    insert into public.puzzle_completions (user_id, mission_id, puzzle_id, points_awarded)
    values (p_user_id, p_mission_id, p_puzzle_id, v_points_awarded);
  end if;

  insert into public.puzzle_attempts (
    user_id, mission_id, puzzle_id, submitted_answer, is_correct, points_awarded
  )
  values (
    p_user_id, p_mission_id, p_puzzle_id, p_submitted_answer, p_is_correct, v_points_awarded
  );

  select count(*)::integer
    into v_attempt_count
    from public.puzzle_attempts pa
   where pa.user_id = p_user_id
     and pa.puzzle_id = p_puzzle_id;

  select r.mission_score, r.total_score
    into v_scores
    from public._recalculate_player_scores(
      p_user_id,
      p_mission_id,
      p_total_mission_clues,
      p_clue_points,
      p_completion_bonus
    ) r;

  return query select false, v_points_awarded, v_scores.total_score, v_attempt_count;
end;
$$;

create or replace function public.rpc_complete_mission(
  p_user_id uuid,
  p_mission_id text,
  p_required_clue_count integer,
  p_required_puzzle_ids text[],
  p_next_mission_id text default null,
  p_clue_points integer default 25,
  p_completion_bonus integer default 100
)
returns table (
  already_completed boolean,
  bonus_awarded integer,
  mission_score integer,
  total_score integer,
  unlocked_next_mission_id text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile public.player_profiles;
  v_now timestamptz := now();
  v_existing_row public.player_mission_progress;
  v_discovered_count integer := 0;
  v_solved_count integer := 0;
  v_required_puzzle_count integer := 0;
  v_scores record;
  v_unlocked_next text := null;
begin
  v_profile := public._assert_trusted_player_mutation(p_user_id);

  if p_mission_id is null or length(btrim(p_mission_id)) = 0
    or p_required_clue_count is null or p_required_clue_count < 0
    or p_required_puzzle_ids is null
    or p_clue_points is null or p_clue_points < 0
    or p_completion_bonus is null or p_completion_bonus < 0
    or (p_next_mission_id is not null and (
      length(btrim(p_next_mission_id)) = 0
      or btrim(p_next_mission_id) = btrim(p_mission_id)
    ))
    or exists (
      select 1
        from unnest(p_required_puzzle_ids) as u(id)
       where u.id is null or length(btrim(u.id)) = 0
    )
  then
    raise exception 'INVALID_MISSION_COMPLETE_INPUT' using errcode = '22023';
  end if;

  select count(distinct u.id)::integer
    into v_required_puzzle_count
    from unnest(p_required_puzzle_ids) as u(id);

  v_existing_row := public._assert_mission_available(p_user_id, p_mission_id);

  if v_existing_row.status = 'completed'
    and v_existing_row.completion_rewarded
  then
    return query select
      true,
      0,
      v_existing_row.score,
      v_profile.total_score,
      null::text;
    return;
  end if;

  select count(*)::integer
    into v_discovered_count
    from public.discovered_clues dc
   where dc.user_id = p_user_id
     and dc.mission_id = p_mission_id;

  if v_discovered_count < p_required_clue_count then
    raise exception 'INVESTIGATION_INCOMPLETE' using errcode = 'P0001';
  end if;

  if v_required_puzzle_count > 0 then
    select count(distinct pc.puzzle_id)::integer
      into v_solved_count
      from public.puzzle_completions pc
     where pc.user_id = p_user_id
       and pc.mission_id = p_mission_id
       and pc.puzzle_id = any(p_required_puzzle_ids);

    if v_solved_count < v_required_puzzle_count then
      raise exception 'PUZZLES_INCOMPLETE' using errcode = 'P0001';
    end if;
  end if;

  insert into public.player_mission_progress (
    user_id, mission_id, status, completed_at, completion_rewarded
  )
  values (
    p_user_id, p_mission_id, 'completed', v_now, true
  )
  on conflict (user_id, mission_id) do update
    set status = 'completed',
        completed_at = coalesce(public.player_mission_progress.completed_at, v_now),
        completion_rewarded = true;

  if p_next_mission_id is not null then
    with unlocked_row as (
      insert into public.player_mission_progress (user_id, mission_id, status)
      values (p_user_id, p_next_mission_id, 'unlocked')
      on conflict (user_id, mission_id) do update
        set status = 'unlocked'
      where public.player_mission_progress.status = 'locked'
      returning public.player_mission_progress.mission_id
    )
    select ur.mission_id into v_unlocked_next from unlocked_row ur;
  end if;

  select r.mission_score, r.total_score
    into v_scores
    from public._recalculate_player_scores(
      p_user_id,
      p_mission_id,
      p_required_clue_count,
      p_clue_points,
      p_completion_bonus
    ) r;

  return query select
    false,
    p_completion_bonus,
    v_scores.mission_score,
    v_scores.total_score,
    v_unlocked_next;
end;
$$;

-- Restrict trigger & internal helper functions from ALL non-owner roles
-- (including service_role, since Supabase default privileges grant EXECUTE to service_role)
revoke all on function
  public.set_updated_at(),
  public.handle_new_auth_user(),
  public.protect_player_profile_columns(),
  public._assert_trusted_player_mutation(uuid),
  public._assert_mission_available(uuid, text),
  public._recalculate_player_scores(uuid, text, integer, integer, integer)
from public, anon, authenticated, service_role;

-- Restrict public RPC entrypoints to service_role only
revoke all on function
  public.rpc_unlock_mission(uuid, text, text),
  public.rpc_record_clue_discovery(uuid, text, text, text, text, integer, integer, integer),
  public.rpc_record_puzzle_hint(uuid, text, text, integer),
  public.rpc_record_puzzle_submission(uuid, text, text, jsonb, boolean, integer, integer, integer, integer, integer, integer),
  public.rpc_complete_mission(uuid, text, integer, text[], text, integer, integer)
from public, anon, authenticated, service_role;

grant execute on function
  public.rpc_unlock_mission(uuid, text, text),
  public.rpc_record_clue_discovery(uuid, text, text, text, text, integer, integer, integer),
  public.rpc_record_puzzle_hint(uuid, text, text, integer),
  public.rpc_record_puzzle_submission(uuid, text, text, jsonb, boolean, integer, integer, integer, integer, integer, integer),
  public.rpc_complete_mission(uuid, text, integer, text[], text, integer, integer)
to service_role;
