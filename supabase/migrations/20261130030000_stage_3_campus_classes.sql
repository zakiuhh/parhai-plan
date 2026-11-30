create table public.campus_admins (
  campus_id uuid not null references public.campuses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  assigned_by uuid references auth.users (id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (campus_id, user_id)
);

create table public.campus_classes (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references public.campuses (id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120),
  section text not null default '' check (length(trim(section)) <= 80),
  description text not null default '' check (length(description) <= 2000),
  is_active boolean not null default true,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index campus_classes_campus_name_section_uidx
  on public.campus_classes (campus_id, lower(name), lower(section));
create index campus_classes_campus_active_idx
  on public.campus_classes (campus_id, name)
  where is_active;

create table public.campus_class_memberships (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.campus_classes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'student' check (role in ('student', 'cr')),
  status text not null default 'pending' check (status in ('pending', 'active', 'rejected')),
  requested_at timestamptz not null default now(),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_id, user_id)
);

create index campus_class_memberships_class_status_idx
  on public.campus_class_memberships (class_id, status, requested_at);
create index campus_class_memberships_user_status_idx
  on public.campus_class_memberships (user_id, status);

create table public.campus_class_invites (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.campus_classes (id) on delete cascade,
  invite_code uuid not null unique default gen_random_uuid(),
  created_by uuid not null references auth.users (id) on delete restrict,
  expires_at timestamptz not null,
  max_uses integer not null check (max_uses between 1 and 500),
  use_count integer not null default 0 check (use_count >= 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index campus_class_invites_class_active_idx
  on public.campus_class_invites (class_id, expires_at)
  where revoked_at is null;

alter table public.campus_admins enable row level security;
alter table public.campus_classes enable row level security;
alter table public.campus_class_memberships enable row level security;
alter table public.campus_class_invites enable row level security;

revoke all on public.campus_admins from anon, authenticated;
revoke all on public.campus_classes from anon, authenticated;
revoke all on public.campus_class_memberships from anon, authenticated;
revoke all on public.campus_class_invites from anon, authenticated;
grant select on public.campus_classes to authenticated;
grant select on public.campus_class_memberships to authenticated;

create or replace function public.is_campus_admin(p_campus_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.campus_admins as admin
    where admin.campus_id = p_campus_id
      and admin.user_id = auth.uid()
  );
$$;

create or replace function public.is_active_class_member(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.campus_class_memberships as membership
    where membership.class_id = p_class_id
      and membership.user_id = auth.uid()
      and membership.status = 'active'
  );
$$;

create or replace function public.is_class_manager(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.campus_classes as class_row
    where class_row.id = p_class_id
      and (
        public.is_campus_admin(class_row.campus_id)
        or exists (
          select 1
          from public.campus_class_memberships as membership
          where membership.class_id = class_row.id
            and membership.user_id = auth.uid()
            and membership.role = 'cr'
            and membership.status = 'active'
        )
      )
  );
$$;

revoke all on function public.is_campus_admin(uuid) from public;
revoke all on function public.is_active_class_member(uuid) from public;
revoke all on function public.is_class_manager(uuid) from public;
grant execute on function public.is_campus_admin(uuid) to authenticated;
grant execute on function public.is_active_class_member(uuid) to authenticated;
grant execute on function public.is_class_manager(uuid) to authenticated;

create policy "Users can discover classes at their campus"
on public.campus_classes for select
to authenticated
using (
  is_active
  and (
    public.is_campus_admin(campus_id)
    or exists (
      select 1
      from public.profiles as profile
      where profile.id = (select auth.uid())
        and profile.campus_id = campus_classes.campus_id
    )
  )
);

create policy "Users can read their own class membership"
on public.campus_class_memberships for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Class managers can read memberships they manage"
on public.campus_class_memberships for select
to authenticated
using (public.is_class_manager(class_id));

create policy "Class members can see active classmates"
on public.campus_class_memberships for select
to authenticated
using (status = 'active' and public.is_active_class_member(class_id));

create or replace function public.create_campus_class(
  p_campus_id uuid,
  p_name text,
  p_section text default '',
  p_description text default ''
)
returns public.campus_classes
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  created_class public.campus_classes;
  class_name text := trim(coalesce(p_name, ''));
  class_section text := trim(coalesce(p_section, ''));
  class_description text := trim(coalesce(p_description, ''));
begin
  if current_user_id is null or not public.is_campus_admin(p_campus_id) then
    raise exception 'Campus administrator access is required';
  end if;
  if length(class_name) not between 2 and 120
    or length(class_section) > 80
    or length(class_description) > 2000 then
    raise exception 'Class name, section, or description is invalid';
  end if;
  if not exists (
    select 1 from public.campuses as campus
    where campus.id = p_campus_id and campus.is_active
  ) then
    raise exception 'The selected campus is unavailable';
  end if;

  insert into public.campus_classes (campus_id, name, section, description, created_by)
  values (p_campus_id, class_name, class_section, class_description, current_user_id)
  returning * into created_class;

  return created_class;
end;
$$;

create or replace function public.request_class_membership(p_class_id uuid)
returns public.campus_class_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  target_class public.campus_classes;
  current_membership public.campus_class_memberships;
begin
  if current_user_id is null then
    raise exception 'Sign in to request class membership';
  end if;

  select class_row.* into target_class
  from public.campus_classes as class_row
  join public.campuses as campus on campus.id = class_row.campus_id
  where class_row.id = p_class_id
    and class_row.is_active
    and campus.is_active;
  if not found then
    raise exception 'The selected class is unavailable';
  end if;

  if not exists (
    select 1 from public.profiles as profile
    where profile.id = current_user_id
      and profile.campus_id = target_class.campus_id
  ) then
    raise exception 'Select this class campus before requesting membership';
  end if;

  insert into public.campus_class_memberships as existing_membership (class_id, user_id)
  values (p_class_id, current_user_id)
  on conflict (class_id, user_id) do update
    set status = 'pending',
        requested_at = now(),
        reviewed_by = null,
        reviewed_at = null,
        updated_at = now()
    where existing_membership.status = 'rejected';

  select membership.* into current_membership
  from public.campus_class_memberships as membership
  where membership.class_id = p_class_id
    and membership.user_id = current_user_id;
  return current_membership;
end;
$$;

create or replace function public.review_class_join_request(
  p_membership_id uuid,
  p_approve boolean
)
returns public.campus_class_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.campus_class_memberships;
begin
  if auth.uid() is null then
    raise exception 'Sign in to review class requests';
  end if;
  if p_approve is null then
    raise exception 'Choose whether to approve or reject the class request';
  end if;

  select membership.* into request_row
  from public.campus_class_memberships as membership
  where membership.id = p_membership_id
  for update;
  if not found or request_row.status <> 'pending' then
    raise exception 'The pending class request could not be found';
  end if;
  if not public.is_class_manager(request_row.class_id) then
    raise exception 'Class representative or campus administrator access is required';
  end if;

  update public.campus_class_memberships as membership
  set status = case when p_approve then 'active' else 'rejected' end,
      role = 'student',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  where membership.id = p_membership_id
  returning membership.* into request_row;

  return request_row;
end;
$$;

create or replace function public.set_class_member_role(
  p_membership_id uuid,
  p_role text
)
returns public.campus_class_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_membership public.campus_class_memberships;
  target_campus_id uuid;
begin
  if auth.uid() is null or p_role is null or p_role not in ('student', 'cr') then
    raise exception 'A valid role and campus administrator access are required';
  end if;

  select membership.* into target_membership
  from public.campus_class_memberships as membership
  where membership.id = p_membership_id
  for update;

  if not found or target_membership.status <> 'active' then
    raise exception 'Only a campus administrator can change active class roles';
  end if;

  select class_row.campus_id into target_campus_id
  from public.campus_classes as class_row
  where class_row.id = target_membership.class_id;

  if not public.is_campus_admin(target_campus_id) then
    raise exception 'Only a campus administrator can change active class roles';
  end if;

  update public.campus_class_memberships as membership
  set role = p_role,
      updated_at = now()
  where membership.id = p_membership_id
  returning membership.* into target_membership;

  return target_membership;
end;
$$;

create or replace function public.create_class_invite(
  p_class_id uuid,
  p_max_uses integer default 25,
  p_expires_in_hours integer default 168
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite_code_value uuid := gen_random_uuid();
begin
  if auth.uid() is null or not public.is_class_manager(p_class_id) then
    raise exception 'Class representative or campus administrator access is required';
  end if;
  if p_max_uses not between 1 and 500 or p_expires_in_hours not between 1 and 720 then
    raise exception 'Invite limits are invalid';
  end if;
  if not exists (
    select 1 from public.campus_classes as class_row
    where class_row.id = p_class_id and class_row.is_active
  ) then
    raise exception 'The selected class is unavailable';
  end if;

  insert into public.campus_class_invites (
    class_id, invite_code, created_by, expires_at, max_uses
  ) values (
    p_class_id, invite_code_value, auth.uid(),
    now() + make_interval(hours => p_expires_in_hours), p_max_uses
  );

  return invite_code_value;
end;
$$;

create or replace function public.join_class_with_invite(p_invite_code uuid)
returns public.campus_class_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  invite_row public.campus_class_invites;
  target_class public.campus_classes;
  current_membership public.campus_class_memberships;
begin
  if current_user_id is null then
    raise exception 'Sign in to use a class invite';
  end if;

  select invite.* into invite_row
  from public.campus_class_invites as invite
  where invite.invite_code = p_invite_code
  for update;
  if not found or invite_row.revoked_at is not null
    or invite_row.expires_at <= now()
    or invite_row.use_count >= invite_row.max_uses then
    raise exception 'This class invite is invalid, expired, or full';
  end if;

  select class_row.* into target_class
  from public.campus_classes as class_row
  join public.campuses as campus on campus.id = class_row.campus_id
  where class_row.id = invite_row.class_id
    and class_row.is_active
    and campus.is_active;
  if not found then
    raise exception 'The invited class is unavailable';
  end if;
  if not exists (
    select 1 from public.profiles as profile
    where profile.id = current_user_id
      and profile.campus_id = target_class.campus_id
  ) then
    raise exception 'Select this class campus before using its invite';
  end if;

  select membership.* into current_membership
  from public.campus_class_memberships as membership
  where membership.class_id = target_class.id
    and membership.user_id = current_user_id
  for update;

  if found and current_membership.status = 'active' then
    return current_membership;
  end if;

  insert into public.campus_class_memberships (class_id, user_id, role, status, reviewed_by, reviewed_at)
  values (target_class.id, current_user_id, 'student', 'active', invite_row.created_by, now())
  on conflict (class_id, user_id) do update
    set role = 'student',
        status = 'active',
        reviewed_by = excluded.reviewed_by,
        reviewed_at = excluded.reviewed_at,
        updated_at = now()
  returning * into current_membership;

  update public.campus_class_invites as invite
  set use_count = invite.use_count + 1
  where invite.id = invite_row.id;

  return current_membership;
end;
$$;

create or replace function public.get_class_members_for_manager(p_class_id uuid)
returns table (
  membership_id uuid,
  user_id uuid,
  display_name text,
  role text,
  status text,
  requested_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_class_manager(p_class_id) then
    raise exception 'Class representative or campus administrator access is required';
  end if;

  return query
  select membership.id, membership.user_id,
    coalesce(nullif(trim(profile.display_name), ''), 'Student'),
    membership.role, membership.status, membership.requested_at
  from public.campus_class_memberships as membership
  join public.profiles as profile on profile.id = membership.user_id
  where membership.class_id = p_class_id
  order by case membership.status when 'pending' then 0 when 'active' then 1 else 2 end,
    membership.requested_at;
end;
$$;

revoke all on function public.create_campus_class(uuid, text, text, text) from public;
revoke all on function public.request_class_membership(uuid) from public;
revoke all on function public.review_class_join_request(uuid, boolean) from public;
revoke all on function public.set_class_member_role(uuid, text) from public;
revoke all on function public.create_class_invite(uuid, integer, integer) from public;
revoke all on function public.join_class_with_invite(uuid) from public;
revoke all on function public.get_class_members_for_manager(uuid) from public;
grant execute on function public.create_campus_class(uuid, text, text, text) to authenticated;
grant execute on function public.request_class_membership(uuid) to authenticated;
grant execute on function public.review_class_join_request(uuid, boolean) to authenticated;
grant execute on function public.set_class_member_role(uuid, text) to authenticated;
grant execute on function public.create_class_invite(uuid, integer, integer) to authenticated;
grant execute on function public.join_class_with_invite(uuid) to authenticated;
grant execute on function public.get_class_members_for_manager(uuid) to authenticated;
