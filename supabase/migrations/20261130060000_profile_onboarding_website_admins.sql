alter table public.profiles
  add column personal_email text,
  add column student_email text,
  add column onboarding_completed_at timestamptz;

update public.profiles
set personal_email = coalesce(nullif(trim(personal_email), ''), nullif(trim(email), '')),
    onboarding_completed_at = coalesce(onboarding_completed_at, now());

alter table public.profiles
  add constraint profiles_personal_email_check
    check (personal_email is null or personal_email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  add constraint profiles_student_email_check
    check (student_email is null or student_email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$');

revoke update on public.profiles from authenticated;
grant update (display_name, personal_email, student_email) on public.profiles to authenticated;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, personal_email, display_name)
  values (
    new.id,
    new.email,
    new.email,
    nullif(new.raw_user_meta_data ->> 'display_name', '')
  )
  on conflict (id) do update
  set email = excluded.email,
      updated_at = now();

  return new;
end;
$$;

create or replace function public.complete_profile_onboarding(
  p_display_name text,
  p_personal_email text,
  p_student_email text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  name_value text := trim(coalesce(p_display_name, ''));
  personal_email_value text := lower(trim(coalesce(p_personal_email, '')));
  student_email_value text := nullif(lower(trim(coalesce(p_student_email, ''))), '');
begin
  if current_user_id is null then
    raise exception 'Sign in to complete your profile';
  end if;
  if length(name_value) not between 2 and 100 then
    raise exception 'Enter a name between 2 and 100 characters';
  end if;
  if personal_email_value !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid personal email address';
  end if;
  if student_email_value is not null
    and student_email_value !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid institutional student email address';
  end if;

  update public.profiles
  set display_name = name_value,
      personal_email = personal_email_value,
      student_email = student_email_value,
      onboarding_completed_at = now(),
      updated_at = now()
  where id = current_user_id;

  if not found then
    raise exception 'Your profile could not be found';
  end if;
end;
$$;

revoke all on function public.complete_profile_onboarding(text, text, text) from public;
grant execute on function public.complete_profile_onboarding(text, text, text) to authenticated;

create table public.website_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);

alter table public.website_admins enable row level security;
revoke all on public.website_admins from anon, authenticated;

create or replace function public.is_website_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.website_admins as admin
    where admin.user_id = auth.uid()
  );
$$;

revoke all on function public.is_website_admin() from public;
grant execute on function public.is_website_admin() to authenticated;

alter table public.campus_classes alter column created_by drop not null;
alter table public.campus_classes drop constraint if exists campus_classes_created_by_fkey;
alter table public.campus_classes
  add constraint campus_classes_created_by_fkey
  foreign key (created_by) references auth.users (id) on delete set null;

alter table public.campus_class_invites alter column created_by drop not null;
alter table public.campus_class_invites drop constraint if exists campus_class_invites_created_by_fkey;
alter table public.campus_class_invites
  add constraint campus_class_invites_created_by_fkey
  foreign key (created_by) references auth.users (id) on delete set null;

alter table public.class_announcements alter column author_id drop not null;
alter table public.class_announcements drop constraint if exists class_announcements_author_id_fkey;
alter table public.class_announcements
  add constraint class_announcements_author_id_fkey
  foreign key (author_id) references auth.users (id) on delete set null;

alter table public.class_resources alter column uploaded_by drop not null;
alter table public.class_resources drop constraint if exists class_resources_uploaded_by_fkey;
alter table public.class_resources
  add constraint class_resources_uploaded_by_fkey
  foreign key (uploaded_by) references auth.users (id) on delete set null;

alter table public.class_events alter column created_by drop not null;
alter table public.class_events drop constraint if exists class_events_created_by_fkey;
alter table public.class_events
  add constraint class_events_created_by_fkey
  foreign key (created_by) references auth.users (id) on delete set null;

alter table public.class_subject_threads alter column created_by drop not null;
alter table public.class_subject_threads drop constraint if exists class_subject_threads_created_by_fkey;
alter table public.class_subject_threads
  add constraint class_subject_threads_created_by_fkey
  foreign key (created_by) references auth.users (id) on delete set null;

alter table public.class_thread_posts alter column author_id drop not null;
alter table public.class_thread_posts drop constraint if exists class_thread_posts_author_id_fkey;
alter table public.class_thread_posts
  add constraint class_thread_posts_author_id_fkey
  foreign key (author_id) references auth.users (id) on delete set null;
