-- ECHO: CTRL+HER — Phase 5 Backend Schema & Row Level Security
-- Safe, idempotent migration for persistent player profiles, mission progress,
-- clue discoveries, puzzle attempts/rewards, hint usage, and achievements.

create extension if not exists pgcrypto;

-- 1. Player Profiles (linked 1:1 with auth.users)
create table if not exists public.player_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'player' check (role in ('player', 'admin')),
  is_guest boolean not null default false,
  total_score integer not null default 0 check (total_score >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. Player Mission Access & Progress
create table if not exists public.player_mission_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id text not null,
  status text not null default 'unlocked' check (status in ('locked', 'unlocked', 'in_progress', 'completed')),
  score integer not null default 0 check (score >= 0),
  unlocked_at timestamptz not null default timezone('utc', now()),
  started_at timestamptz,
  completed_at timestamptz,
  completion_rewarded boolean not null default false,
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_player_mission unique (user_id, mission_id)
);

-- 3. Discovered Clues (DB-enforced duplicate prevention)
create table if not exists public.discovered_clues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id text not null,
  clue_id text not null,
  source_type text not null check (source_type in ('profile', 'post', 'message')),
  source_id text not null,
  discovered_at timestamptz not null default timezone('utc', now()),
  constraint uq_player_discovered_clue unique (user_id, mission_id, clue_id)
);

-- 4. Puzzle Attempts (audit trail of every submission)
create table if not exists public.puzzle_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id text not null,
  puzzle_id text not null,
  submitted_answer jsonb not null,
  is_correct boolean not null,
  points_awarded integer not null default 0 check (points_awarded >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

-- 5. Puzzle Completions (DB-enforced single reward per player per puzzle)
create table if not exists public.puzzle_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id text not null,
  puzzle_id text not null,
  points_awarded integer not null default 0 check (points_awarded >= 0),
  completed_at timestamptz not null default timezone('utc', now()),
  constraint uq_player_puzzle_completion unique (user_id, puzzle_id)
);

-- 6. Puzzle Hint Usages (prevents duplicate hint tracking/penalties)
create table if not exists public.puzzle_hint_usages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id text not null,
  puzzle_id text not null,
  hint_index integer not null default 0 check (hint_index >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  constraint uq_player_puzzle_hint unique (user_id, puzzle_id, hint_index)
);

-- 7. Player Achievements
create table if not exists public.player_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_code text not null,
  mission_id text,
  unlocked_at timestamptz not null default timezone('utc', now()),
  constraint uq_player_achievement unique (user_id, achievement_code)
);

-- Indexes for common player/mission lookups
create index if not exists idx_mission_progress_user_mission
  on public.player_mission_progress (user_id, mission_id);

create index if not exists idx_discovered_clues_user_mission
  on public.discovered_clues (user_id, mission_id);

create index if not exists idx_puzzle_attempts_user_puzzle
  on public.puzzle_attempts (user_id, puzzle_id, created_at desc);

create index if not exists idx_puzzle_completions_user_mission
  on public.puzzle_completions (user_id, mission_id);

create index if not exists idx_puzzle_hints_user_puzzle
  on public.puzzle_hint_usages (user_id, puzzle_id);

create index if not exists idx_achievements_user
  on public.player_achievements (user_id);

-- Automatic updated_at helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_player_profiles_updated_at on public.player_profiles;
create trigger trg_player_profiles_updated_at
  before update on public.player_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_player_mission_progress_updated_at on public.player_mission_progress;
create trigger trg_player_mission_progress_updated_at
  before update on public.player_mission_progress
  for each row execute function public.set_updated_at();

-- Auto-provision player profile & unlock mission-01 on new auth user creation
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.player_profiles (id, display_name, role, is_guest)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    'player',
    coalesce((new.raw_user_meta_data ->> 'is_guest')::boolean, coalesce(new.is_anonymous, false))
  )
  on conflict (id) do nothing;

  insert into public.player_mission_progress (user_id, mission_id, status)
  values (new.id, 'mission-01', 'unlocked')
  on conflict (user_id, mission_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Enable Row Level Security across all player-owned tables
alter table public.player_profiles enable row level security;
alter table public.player_mission_progress enable row level security;
alter table public.discovered_clues enable row level security;
alter table public.puzzle_attempts enable row level security;
alter table public.puzzle_completions enable row level security;
alter table public.puzzle_hint_usages enable row level security;
alter table public.player_achievements enable row level security;

-- RLS Policies: players can only read/write their own rows
drop policy if exists "Players can view own profile" on public.player_profiles;
create policy "Players can view own profile"
  on public.player_profiles for select
  using (auth.uid() = id);

drop policy if exists "Players can insert own profile" on public.player_profiles;
create policy "Players can insert own profile"
  on public.player_profiles for insert
  with check (auth.uid() = id and role = 'player');

drop policy if exists "Players can update own display name only" on public.player_profiles;
create policy "Players can update own display name only"
  on public.player_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = 'player');

drop policy if exists "Players can manage own mission progress" on public.player_mission_progress;
create policy "Players can manage own mission progress"
  on public.player_mission_progress for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Players can manage own discovered clues" on public.discovered_clues;
create policy "Players can manage own discovered clues"
  on public.discovered_clues for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Players can manage own puzzle attempts" on public.puzzle_attempts;
create policy "Players can manage own puzzle attempts"
  on public.puzzle_attempts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Players can manage own puzzle completions" on public.puzzle_completions;
create policy "Players can manage own puzzle completions"
  on public.puzzle_completions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Players can manage own hint usages" on public.puzzle_hint_usages;
create policy "Players can manage own hint usages"
  on public.puzzle_hint_usages for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Players can manage own achievements" on public.player_achievements;
create policy "Players can manage own achievements"
  on public.player_achievements for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
