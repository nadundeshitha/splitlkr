-- ============================================================
-- SplitLKR — Stage 5: Multi-User Cloud Sync Database Schema
-- Follows Supabase Postgres & RLS Security Best Practices
-- ============================================================

-- Private schema for internal SECURITY DEFINER helpers (not exposed via Data API)
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- 1. GROUPS TABLE
create table if not exists public.groups (
  id text primary key,
  name text not null,
  type text not null default 'trip',
  simplify_debts boolean not null default true,
  budget numeric(12, 2),
  invite_code text unique not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_groups_created_by on public.groups(created_by);

-- 2. GROUP MEMBERS TABLE
-- `user_id` is nullable so you can ALSO include friends who haven't signed up yet!
create table if not exists public.group_members (
  id text primary key,
  group_id text not null references public.groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  color text not null default 'bg-teal-600',
  payment_info text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_group_members_group_id on public.group_members(group_id);
create index if not exists idx_group_members_user_id on public.group_members(user_id);

-- 3. EXPENSES & SETTLEMENTS TABLE
create table if not exists public.expenses (
  id text primary key,
  group_id text not null references public.groups(id) on delete cascade,
  description text not null,
  amount numeric(12, 2) not null,
  category text not null default 'general',
  split_type text not null default 'equal',
  paid_by jsonb not null default '{}'::jsonb,
  splits jsonb not null default '{}'::jsonb,
  items jsonb,
  service_charge_percent numeric(5, 2) default 0,
  tax_percent numeric(5, 2) default 0,
  payment_method text,
  date timestamptz not null default now(),
  notes text default '',
  receipt_image text,
  is_settlement boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_expenses_group_id on public.expenses(group_id);
create index if not exists idx_expenses_created_by on public.expenses(created_by);

-- 4. ACTIVITIES TABLE
create table if not exists public.activities (
  id text primary key,
  group_id text not null references public.groups(id) on delete cascade,
  type text not null,
  text text not null,
  timestamp timestamptz not null default now()
);

create index if not exists idx_activities_group_id on public.activities(group_id);

-- ============================================================
-- PRIVATE HELPER FOR ROW-LEVEL SECURITY (RLS)
-- Lives in `private` schema with fixed search_path to avoid RLS recursion
-- and prevent direct exposure via PostgREST.
-- ============================================================
create or replace function private.is_group_member(target_group_id text)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    exists (
      select 1
      from public.group_members gm
      where gm.group_id = target_group_id
        and gm.user_id = (select auth.uid())
    ) or exists (
      select 1
      from public.groups g
      where g.id = target_group_id
        and g.created_by = (select auth.uid())
    )
  );
$$;

revoke all on function private.is_group_member(text) from public;
grant execute on function private.is_group_member(text) to authenticated;

-- ============================================================
-- ROW-LEVEL SECURITY (Only authenticated group members can view/edit)
-- ============================================================
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.expenses enable row level security;
alter table public.activities enable row level security;

-- Explicit table grants for authenticated role (Data API access)
grant select, insert, update, delete on public.groups to authenticated;
grant select, insert, update, delete on public.group_members to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant select, insert, update, delete on public.activities to authenticated;

-- Groups policies
drop policy if exists "Members can view their groups" on public.groups;
create policy "Members can view their groups"
  on public.groups for select
  to authenticated
  using (private.is_group_member(id));

drop policy if exists "Authenticated users can create groups" on public.groups;
create policy "Authenticated users can create groups"
  on public.groups for insert
  to authenticated
  with check ((select auth.uid()) = created_by);

drop policy if exists "Members can update their groups" on public.groups;
create policy "Members can update their groups"
  on public.groups for update
  to authenticated
  using (private.is_group_member(id))
  with check (private.is_group_member(id));

drop policy if exists "Members can delete their groups" on public.groups;
create policy "Members can delete their groups"
  on public.groups for delete
  to authenticated
  using (private.is_group_member(id));

-- Group members policies
drop policy if exists "Members can view group members" on public.group_members;
create policy "Members can view group members"
  on public.group_members for select
  to authenticated
  using (private.is_group_member(group_id));

drop policy if exists "Members can add group members" on public.group_members;
create policy "Members can add group members"
  on public.group_members for insert
  to authenticated
  with check (private.is_group_member(group_id));

drop policy if exists "Members can update group members" on public.group_members;
create policy "Members can update group members"
  on public.group_members for update
  to authenticated
  using (private.is_group_member(group_id))
  with check (private.is_group_member(group_id));

drop policy if exists "Members can remove group members" on public.group_members;
create policy "Members can remove group members"
  on public.group_members for delete
  to authenticated
  using (private.is_group_member(group_id));

-- Expenses policies
drop policy if exists "Members can view group expenses" on public.expenses;
create policy "Members can view group expenses"
  on public.expenses for select
  to authenticated
  using (private.is_group_member(group_id));

drop policy if exists "Members can insert group expenses" on public.expenses;
create policy "Members can insert group expenses"
  on public.expenses for insert
  to authenticated
  with check (private.is_group_member(group_id));

drop policy if exists "Members can update group expenses" on public.expenses;
create policy "Members can update group expenses"
  on public.expenses for update
  to authenticated
  using (private.is_group_member(group_id))
  with check (private.is_group_member(group_id));

drop policy if exists "Members can delete group expenses" on public.expenses;
create policy "Members can delete group expenses"
  on public.expenses for delete
  to authenticated
  using (private.is_group_member(group_id));

-- Activities policies
drop policy if exists "Members can view group activities" on public.activities;
create policy "Members can view group activities"
  on public.activities for select
  to authenticated
  using (private.is_group_member(group_id));

drop policy if exists "Members can insert group activities" on public.activities;
create policy "Members can insert group activities"
  on public.activities for insert
  to authenticated
  with check (private.is_group_member(group_id));

drop policy if exists "Members can delete group activities" on public.activities;
create policy "Members can delete group activities"
  on public.activities for delete
  to authenticated
  using (private.is_group_member(group_id));

-- ============================================================
-- JOIN GROUP BY INVITE CODE (RPC Function)
-- Callable ONLY by signed-in (`authenticated`) users.
-- ============================================================
create or replace function public.join_group_by_code(
  p_invite_code text,
  p_display_name text,
  p_color text default 'bg-indigo-600'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group public.groups%rowtype;
  v_existing public.group_members%rowtype;
  v_unclaimed public.group_members%rowtype;
  v_new_member_id text;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Please sign in first to join a group.';
  end if;

  select * into v_group
  from public.groups
  where upper(invite_code) = upper(trim(p_invite_code))
  limit 1;

  if not found then
    raise exception 'No group found with invite code "%".', p_invite_code;
  end if;

  -- Already a member?
  select * into v_existing
  from public.group_members
  where group_id = v_group.id and user_id = v_uid
  limit 1;

  if found then
    return jsonb_build_object(
      'group_id', v_group.id,
      'group_name', v_group.name,
      'already_member', true
    );
  end if;

  -- Try claiming an unclaimed member whose name matches
  select * into v_unclaimed
  from public.group_members
  where group_id = v_group.id
    and user_id is null
    and lower(trim(name)) = lower(trim(p_display_name))
  limit 1;

  if found then
    update public.group_members
    set user_id = v_uid
    where id = v_unclaimed.id;
  else
    v_new_member_id := 'm_' || substr(md5(random()::text || clock_timestamp()::text), 1, 10);
    insert into public.group_members (id, group_id, user_id, name, color)
    values (v_new_member_id, v_group.id, v_uid, coalesce(nullif(trim(p_display_name), ''), 'Friend'), p_color);
  end if;

  insert into public.activities (id, group_id, type, text)
  values (
    'act_' || substr(md5(random()::text || clock_timestamp()::text), 1, 10),
    v_group.id,
    'group_updated',
    coalesce(nullif(trim(p_display_name), ''), 'A friend') || ' joined the group via invite code'
  );

  return jsonb_build_object(
    'group_id', v_group.id,
    'group_name', v_group.name,
    'already_member', false
  );
end;
$$;

revoke all on function public.join_group_by_code(text, text, text) from public, anon;
grant execute on function public.join_group_by_code(text, text, text) to authenticated;

-- ============================================================
-- PER-USER AI RECEIPT SCAN QUOTA (FREE POSTGRES RATE LIMITER)
-- ============================================================
create table if not exists public.receipt_scan_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  scanned_at timestamptz not null default now()
);

create index if not exists idx_receipt_scan_usage_user_time
  on public.receipt_scan_usage(user_id, scanned_at desc);

alter table public.receipt_scan_usage enable row level security;
grant select on public.receipt_scan_usage to authenticated;
revoke all on public.receipt_scan_usage from anon;

drop policy if exists "Users can view own scan usage" on public.receipt_scan_usage;
create policy "Users can view own scan usage"
  on public.receipt_scan_usage for select
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.consume_receipt_scan_quota(p_daily_limit int default 15)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_used int;
  v_limit int := greatest(1, least(coalesce(p_daily_limit, 15), 100));
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  delete from public.receipt_scan_usage
  where user_id = v_uid
    and scanned_at < now() - interval '7 days';

  select count(*)::int into v_used
  from public.receipt_scan_usage
  where user_id = v_uid
    and scanned_at >= now() - interval '24 hours';

  if v_used >= v_limit then
    return jsonb_build_object(
      'allowed', false,
      'used', v_used,
      'remaining', 0,
      'limit', v_limit
    );
  end if;

  insert into public.receipt_scan_usage (user_id)
  values (v_uid);

  return jsonb_build_object(
    'allowed', true,
    'used', v_used + 1,
    'remaining', v_limit - (v_used + 1),
    'limit', v_limit
  );
end;
$$;

revoke all on function public.consume_receipt_scan_quota(int) from public, anon;
grant execute on function public.consume_receipt_scan_quota(int) to authenticated;

-- ============================================================
-- ENABLE SUPABASE REALTIME FOR LIVE SYNC ACROSS PHONES
-- ============================================================
do $$
begin
  alter publication supabase_realtime add table public.groups;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.group_members;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.expenses;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.activities;
exception when duplicate_object then null;
end $$;
