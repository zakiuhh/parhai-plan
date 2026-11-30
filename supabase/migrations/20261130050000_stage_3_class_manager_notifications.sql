alter table public.campus_class_memberships
  drop constraint campus_class_memberships_status_check;

alter table public.campus_class_memberships
  add constraint campus_class_memberships_status_check
  check (status in ('pending', 'active', 'rejected', 'removed'));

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
    where existing_membership.status in ('rejected', 'removed');

  select membership.* into current_membership
  from public.campus_class_memberships as membership
  where membership.class_id = p_class_id
    and membership.user_id = current_user_id;
  return current_membership;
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
    raise exception 'Class representative or campus administrator access is required';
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
    raise exception 'The active class student could not be found';
  end if;
  if membership_row.user_id = current_user_id then
    raise exception 'You cannot remove yourself from this class';
  end if;

  select class_row.campus_id into target_campus_id
  from public.campus_classes as class_row
  where class_row.id = membership_row.class_id;
  if not public.is_class_manager(membership_row.class_id) then
    raise exception 'Class representative or campus administrator access is required';
  end if;
  if membership_row.role = 'cr' and not public.is_campus_admin(target_campus_id) then
    raise exception 'Only a campus administrator can remove a class representative';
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

create table public.class_notifications (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.campus_classes (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('announcement', 'thread', 'thread_reply')),
  content_id uuid not null,
  title text not null check (length(trim(title)) between 1 and 180),
  preview text not null default '' check (length(preview) <= 240),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index class_notifications_recipient_unread_idx
  on public.class_notifications (recipient_id, class_id, created_at desc)
  where read_at is null;
create index class_notifications_recipient_created_idx
  on public.class_notifications (recipient_id, class_id, created_at desc);

alter table public.class_notifications enable row level security;
revoke all on public.class_notifications from anon, authenticated;
grant select on public.class_notifications to authenticated;
grant update (read_at) on public.class_notifications to authenticated;

create policy "Members can read their classroom notifications"
on public.class_notifications for select
to authenticated
using (
  recipient_id = (select auth.uid())
  and public.is_active_class_member(class_id)
);

create policy "Members can mark their own notifications read"
on public.class_notifications for update
to authenticated
using (
  recipient_id = (select auth.uid())
  and public.is_active_class_member(class_id)
)
with check (
  recipient_id = (select auth.uid())
  and public.is_active_class_member(class_id)
);

create or replace function public.notify_class_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_value uuid;
  target_class_id uuid;
  content_value uuid;
  notification_kind text;
  notification_title text;
  notification_preview text;
begin
  if tg_table_name = 'class_announcements' then
    actor_value := new.author_id;
    content_value := new.id;
    target_class_id := new.class_id;
    notification_kind := 'announcement';
    notification_title := new.title;
    notification_preview := left(trim(new.body), 240);
  elsif tg_table_name = 'class_subject_threads' then
    actor_value := new.created_by;
    content_value := new.id;
    target_class_id := new.class_id;
    notification_kind := 'thread';
    notification_title := new.title;
    notification_preview := 'New subject thread: ' || new.subject;
  elsif tg_table_name = 'class_thread_posts' then
    actor_value := new.author_id;
    select thread.class_id, thread.id, thread.title
    into target_class_id, content_value, notification_title
    from public.class_subject_threads as thread
    where thread.id = new.thread_id;
    if not found or not public.is_class_manager(target_class_id) then
      return new;
    end if;
    notification_kind := 'thread_reply';
    notification_preview := left(trim(new.body), 240);
  else
    return new;
  end if;

  insert into public.class_notifications (
    class_id, recipient_id, actor_id, kind, content_id, title, preview
  )
  select target_class_id, membership.user_id, actor_value,
    notification_kind, content_value, notification_title,
    coalesce(notification_preview, '')
  from public.campus_class_memberships as membership
  where membership.class_id = target_class_id
    and membership.status = 'active'
    and membership.user_id <> actor_value;

  return new;
end;
$$;

create trigger notify_class_announcement_after_insert
  after insert on public.class_announcements
  for each row execute function public.notify_class_activity();

create trigger notify_class_subject_thread_after_insert
  after insert on public.class_subject_threads
  for each row execute function public.notify_class_activity();

create trigger notify_class_thread_reply_after_insert
  after insert on public.class_thread_posts
  for each row execute function public.notify_class_activity();

revoke all on function public.add_class_student(uuid, text) from public;
revoke all on function public.remove_class_student(uuid) from public;
revoke all on function public.notify_class_activity() from public;
revoke all on function public.request_class_membership(uuid) from public, authenticated;
grant execute on function public.add_class_student(uuid, text) to authenticated;
grant execute on function public.remove_class_student(uuid) to authenticated;
