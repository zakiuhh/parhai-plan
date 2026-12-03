create extension if not exists pgcrypto with schema extensions;

alter table public.campus_class_invites
  alter column invite_code drop default;

alter table public.campus_class_invites
  alter column invite_code type text using upper(invite_code::text),
  add constraint campus_class_invites_invite_code_format_check check (
    invite_code ~ '^[A-Z0-9]{8}$'
    or invite_code ~ '^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$'
  );

create table public.campus_class_invite_attempts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  window_started_at timestamptz not null default now(),
  attempt_count integer not null default 1 check (attempt_count > 0)
);

alter table public.campus_class_invite_attempts enable row level security;
revoke all on public.campus_class_invite_attempts from public, anon, authenticated;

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
      where membership.class_id = p_class_id
        and membership.user_id = auth.uid()
        and membership.role = 'cr'
        and membership.status = 'active'
    )
  );
$$;

revoke all on function public.is_class_manager(uuid) from public;
grant execute on function public.is_class_manager(uuid) to authenticated;

create or replace function public.generate_class_invite_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  code_value text := '';
  random_value integer;
begin
  while pg_catalog.length(code_value) < 8 loop
    random_value := pg_catalog.get_byte(extensions.gen_random_bytes(1), 0);
    if random_value < 252 then
      code_value := code_value || pg_catalog.substr(alphabet, (random_value % 36) + 1, 1);
    end if;
  end loop;

  return code_value;
end;
$$;

revoke all on function public.generate_class_invite_code() from public, anon, authenticated;

drop function public.create_class_invite(uuid, integer, integer, text);
create function public.create_class_invite(
  p_class_id uuid,
  p_max_uses integer default 25,
  p_expires_in_hours integer default 168,
  p_role text default 'student'
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite_code_value text;
  target_class public.campus_classes;
  attempts integer := 0;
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

  loop
    invite_code_value := public.generate_class_invite_code();
    begin
      insert into public.campus_class_invites (
        class_id, invite_code, created_by, expires_at, max_uses, role
      ) values (
        p_class_id, invite_code_value, auth.uid(),
        now() + make_interval(hours => p_expires_in_hours), p_max_uses, p_role
      );
      return invite_code_value;
    exception when unique_violation then
      attempts := attempts + 1;
      if attempts >= 5 then
        raise exception 'Could not generate a unique class invite code';
      end if;
    end;
  end loop;
end;
$$;

revoke all on function public.create_class_invite(uuid, integer, integer, text) from public;
grant execute on function public.create_class_invite(uuid, integer, integer, text) to authenticated;

drop function public.join_class_with_invite(uuid);
create function public.join_class_with_invite(p_invite_code text)
returns public.campus_class_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  normalized_code text := upper(trim(coalesce(p_invite_code, '')));
  invite_row public.campus_class_invites;
  target_class public.campus_classes;
  current_membership public.campus_class_memberships;
  current_attempt_count integer;
begin
  if current_user_id is null then
    raise exception 'Sign in to use a class invite';
  end if;

  insert into public.campus_class_invite_attempts as attempts (
    user_id, window_started_at, attempt_count
  ) values (
    current_user_id, now(), 1
  )
  on conflict (user_id) do update
  set window_started_at = case
        when attempts.window_started_at <= now() - interval '10 minutes' then now()
        else attempts.window_started_at
      end,
      attempt_count = case
        when attempts.window_started_at <= now() - interval '10 minutes' then 1
        else attempts.attempt_count + 1
      end
  returning attempt_count into current_attempt_count;

  if current_attempt_count > 10 then
    return null;
  end if;
  if normalized_code !~ '^[A-Z0-9]{8}$'
    and normalized_code !~ '^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$' then
    return null;
  end if;

  select invite.* into invite_row
  from public.campus_class_invites as invite
  where invite.invite_code = normalized_code
  for update;
  if not found or invite_row.revoked_at is not null
    or invite_row.expires_at <= now()
    or invite_row.use_count >= invite_row.max_uses then
    return null;
  end if;

  select class_row.* into target_class
  from public.campus_classes as class_row
  join public.campuses as campus on campus.id = class_row.campus_id
  where class_row.id = invite_row.class_id
    and class_row.is_active
    and campus.is_active;
  if not found then
    return null;
  end if;
  if not exists (
    select 1 from public.profiles as profile
    where profile.id = current_user_id
      and profile.campus_id = target_class.campus_id
  ) then
    return null;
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

revoke all on function public.join_class_with_invite(text) from public;
grant execute on function public.join_class_with_invite(text) to authenticated;

create or replace function public.delete_campus_class(p_class_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted_class_id uuid;
begin
  if auth.uid() is null or not public.is_website_admin() then
    raise exception 'Website administrator access is required to delete classes';
  end if;

  delete from public.campus_classes as class_row
  where class_row.id = p_class_id
  returning class_row.id into deleted_class_id;

  if deleted_class_id is null then
    raise exception 'The selected class could not be found';
  end if;

  return deleted_class_id;
end;
$$;

revoke all on function public.delete_campus_class(uuid) from public;
grant execute on function public.delete_campus_class(uuid) to authenticated;

notify pgrst, 'reload schema';
