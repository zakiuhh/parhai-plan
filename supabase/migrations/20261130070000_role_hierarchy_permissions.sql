create or replace function public.is_campus_admin(p_campus_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    public.is_website_admin()
    or exists (
      select 1
      from public.campus_admins as admin
      where admin.campus_id = p_campus_id
        and admin.user_id = auth.uid()
    )
  );
$$;

create or replace function public.is_class_manager(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    public.is_website_admin()
    or exists (
      select 1
      from public.campus_class_memberships as membership
      join public.campus_classes as class_row on class_row.id = membership.class_id
      where membership.class_id = p_class_id
        and membership.user_id = auth.uid()
        and membership.role = 'cr'
        and membership.status = 'active'
        and not public.is_campus_admin(class_row.campus_id)
    )
  );
$$;

create or replace function public.is_campus_reviewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and public.is_website_admin();
$$;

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
  if current_user_id is null or not public.is_website_admin() then
    raise exception 'Website administrator access is required to create classes';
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

alter table public.campus_class_invites
  add column role text not null default 'student'
  check (role in ('student', 'cr'));

drop function public.create_class_invite(uuid, integer, integer);
create function public.create_class_invite(
  p_class_id uuid,
  p_max_uses integer default 25,
  p_expires_in_hours integer default 168,
  p_role text default 'student'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite_code_value uuid := gen_random_uuid();
  target_class public.campus_classes;
begin
  if auth.uid() is null then
    raise exception 'Sign in to create a class invite';
  end if;
  if p_role is null or p_role not in ('student', 'cr') then
    raise exception 'Choose a valid invite role';
  end if;
  if p_max_uses not between 1 and 500 or p_expires_in_hours not between 1 and 720 then
    raise exception 'Invite limits are invalid';
  end if;

  select class_row.* into target_class
  from public.campus_classes as class_row
  where class_row.id = p_class_id and class_row.is_active;
  if not found then
    raise exception 'The selected class is unavailable';
  end if;

  if p_role = 'cr' then
    if not public.is_campus_admin(target_class.campus_id) then
      raise exception 'Campus administrator access is required to invite a CR';
    end if;
  elsif not public.is_class_manager(p_class_id) then
    raise exception 'Class representative or website administrator access is required';
  end if;

  insert into public.campus_class_invites (
    class_id, invite_code, created_by, expires_at, max_uses, role
  ) values (
    p_class_id, invite_code_value, auth.uid(),
    now() + make_interval(hours => p_expires_in_hours), p_max_uses, p_role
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
    if invite_row.role = 'cr' and current_membership.role <> 'cr' then
      update public.campus_class_memberships as membership
      set role = 'cr',
          reviewed_by = invite_row.created_by,
          reviewed_at = now(),
          updated_at = now()
      where membership.id = current_membership.id
      returning membership.* into current_membership;

      update public.campus_class_invites as invite
      set use_count = invite.use_count + 1
      where invite.id = invite_row.id;
    end if;
    return current_membership;
  end if;

  insert into public.campus_class_memberships (
    class_id, user_id, role, status, reviewed_by, reviewed_at
  ) values (
    target_class.id, current_user_id, invite_row.role, 'active', invite_row.created_by, now()
  )
  on conflict (class_id, user_id) do update
    set role = excluded.role,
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
declare
  target_campus_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to view class memberships';
  end if;

  select class_row.campus_id into target_campus_id
  from public.campus_classes as class_row
  where class_row.id = p_class_id;
  if not found then
    raise exception 'The selected class is unavailable';
  end if;
  if not public.is_class_manager(p_class_id)
    and not public.is_campus_admin(target_campus_id) then
    raise exception 'Class representative or campus administrator access is required';
  end if;

  return query
  select membership.id, membership.user_id,
    coalesce(nullif(trim(profile.display_name), ''), 'Student'),
    membership.role, membership.status, membership.requested_at
  from public.campus_class_memberships as membership
  join public.profiles as profile on profile.id = membership.user_id
  where membership.class_id = p_class_id
    and (
      public.is_class_manager(p_class_id)
      or (membership.role = 'cr' and membership.status = 'active')
    )
  order by case membership.status when 'pending' then 0 when 'active' then 1 else 2 end,
    membership.requested_at;
end;
$$;

create or replace function public.remove_class_student(p_membership_id uuid)
returns public.campus_class_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  membership_row public.campus_class_memberships;
  target_campus_id uuid;
begin
  if current_user_id is null then
    raise exception 'Sign in to manage class membership';
  end if;

  select membership.* into membership_row
  from public.campus_class_memberships as membership
  where membership.id = p_membership_id
  for update;
  if not found or membership_row.status <> 'active' then
    raise exception 'The active class member could not be found';
  end if;
  if membership_row.user_id = current_user_id then
    raise exception 'You cannot remove yourself from this class';
  end if;

  select class_row.campus_id into target_campus_id
  from public.campus_classes as class_row
  where class_row.id = membership_row.class_id;

  if membership_row.role = 'cr' then
    if not public.is_campus_admin(target_campus_id) then
      raise exception 'Only a campus or website administrator can remove a CR';
    end if;
  elsif not public.is_class_manager(membership_row.class_id) then
    raise exception 'A CR or website administrator is required to remove a student';
  end if;

  update public.campus_class_memberships as membership
  set status = 'removed',
      reviewed_by = current_user_id,
      reviewed_at = now(),
      updated_at = now()
  where membership.id = p_membership_id
  returning membership.* into membership_row;

  return membership_row;
end;
$$;

revoke all on function public.create_class_invite(uuid, integer, integer, text) from public;
grant execute on function public.create_class_invite(uuid, integer, integer, text) to authenticated;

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
    raise exception 'Only a CR or website administrator can review student requests';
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
    raise exception 'A valid role and Campus Admin or website administrator access are required';
  end if;
  if p_role = 'cr' and not public.is_website_admin() then
    raise exception 'Campus Admins must use a CR invite to grant CR access';
  end if;

  select membership.* into target_membership
  from public.campus_class_memberships as membership
  where membership.id = p_membership_id
  for update;
  if not found or target_membership.status <> 'active' then
    raise exception 'Only active class members can have their roles changed';
  end if;

  select class_row.campus_id into target_campus_id
  from public.campus_classes as class_row
  where class_row.id = target_membership.class_id;
  if not public.is_campus_admin(target_campus_id) then
    raise exception 'Only an assigned Campus Admin or website administrator can change active class roles';
  end if;

  update public.campus_class_memberships as membership
  set role = p_role,
      updated_at = now()
  where membership.id = p_membership_id
  returning membership.* into target_membership;

  return target_membership;
end;
$$;

create or replace function public.add_class_student(
  p_class_id uuid,
  p_email text
)
returns public.campus_class_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  target_class public.campus_classes;
  target_user_id uuid;
  target_campus_id uuid;
  membership_row public.campus_class_memberships;
  normalized_email text := lower(trim(coalesce(p_email, '')));
begin
  if current_user_id is null or not public.is_class_manager(p_class_id) then
    raise exception 'Only a CR or website administrator can add students';
  end if;
  if length(normalized_email) not between 5 and 254 or position('@' in normalized_email) < 2 then
    raise exception 'Enter a valid student email address';
  end if;

  select class_row.* into target_class
  from public.campus_classes as class_row
  where class_row.id = p_class_id and class_row.is_active;
  if not found then
    raise exception 'The selected class is unavailable';
  end if;

  select profile.id, profile.campus_id
  into target_user_id, target_campus_id
  from public.profiles as profile
  where lower(profile.email) = normalized_email
  limit 1;
  if not found or target_campus_id is distinct from target_class.campus_id then
    raise exception 'No student account for this campus was found';
  end if;

  select membership.* into membership_row
  from public.campus_class_memberships as membership
  where membership.class_id = p_class_id
    and membership.user_id = target_user_id
  for update;
  if found and membership_row.status = 'active' then
    return membership_row;
  end if;

  insert into public.campus_class_memberships as existing_membership (
    class_id, user_id, role, status, reviewed_by, reviewed_at
  ) values (
    p_class_id, target_user_id, 'student', 'active', current_user_id, now()
  )
  on conflict (class_id, user_id) do update
    set role = 'student',
        status = 'active',
        reviewed_by = current_user_id,
        reviewed_at = now(),
        updated_at = now()
    where existing_membership.status <> 'active'
  returning * into membership_row;

  if not found then
    select membership.* into membership_row
    from public.campus_class_memberships as membership
    where membership.class_id = p_class_id
      and membership.user_id = target_user_id;
  end if;
  return membership_row;
end;
$$;

notify pgrst, 'reload schema';
