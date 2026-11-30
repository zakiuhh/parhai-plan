create table public.class_announcements (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.campus_classes (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete restrict,
  title text not null check (length(trim(title)) between 2 and 180),
  body text not null check (length(trim(body)) between 2 and 12000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.class_resources (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.campus_classes (id) on delete cascade,
  uploaded_by uuid not null references auth.users (id) on delete restrict,
  title text not null check (length(trim(title)) between 2 and 180),
  file_name text not null check (length(trim(file_name)) between 1 and 255),
  storage_path text not null unique,
  content_type text not null check (length(content_type) <= 160),
  byte_size bigint not null check (byte_size between 1 and 10485760),
  created_at timestamptz not null default now(),
  check (split_part(storage_path, '/', 1) = class_id::text)
);

create table public.class_events (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.campus_classes (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete restrict,
  title text not null check (length(trim(title)) between 2 and 180),
  description text not null default '' check (length(description) <= 8000),
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text not null default '' check (length(location) <= 240),
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);

create table public.class_subject_threads (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.campus_classes (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete restrict,
  subject text not null check (length(trim(subject)) between 2 and 120),
  title text not null check (length(trim(title)) between 2 and 180),
  is_closed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.class_thread_posts (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.class_subject_threads (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete restrict,
  body text not null check (length(trim(body)) between 1 and 8000),
  created_at timestamptz not null default now()
);

create index class_announcements_class_created_idx
  on public.class_announcements (class_id, created_at desc);
create index class_resources_class_created_idx
  on public.class_resources (class_id, created_at desc);
create index class_events_class_start_idx
  on public.class_events (class_id, starts_at);
create index class_subject_threads_class_created_idx
  on public.class_subject_threads (class_id, created_at desc);
create index class_thread_posts_thread_created_idx
  on public.class_thread_posts (thread_id, created_at);

alter table public.class_announcements enable row level security;
alter table public.class_resources enable row level security;
alter table public.class_events enable row level security;
alter table public.class_subject_threads enable row level security;
alter table public.class_thread_posts enable row level security;

revoke all on public.class_announcements from anon, authenticated;
revoke all on public.class_resources from anon, authenticated;
revoke all on public.class_events from anon, authenticated;
revoke all on public.class_subject_threads from anon, authenticated;
revoke all on public.class_thread_posts from anon, authenticated;
grant select, insert on public.class_announcements to authenticated;
grant select, insert on public.class_resources to authenticated;
grant select, insert on public.class_events to authenticated;
grant select, insert, update on public.class_subject_threads to authenticated;
grant select, insert on public.class_thread_posts to authenticated;
grant update (is_closed) on public.class_subject_threads to authenticated;

create policy "Class members and managers can read announcements"
on public.class_announcements for select
to authenticated
using (public.is_active_class_member(class_id) or public.is_class_manager(class_id));

create policy "Only class managers can publish announcements"
on public.class_announcements for insert
to authenticated
with check (
  author_id = (select auth.uid())
  and public.is_class_manager(class_id)
);

create policy "Class members and managers can read resources"
on public.class_resources for select
to authenticated
using (public.is_active_class_member(class_id) or public.is_class_manager(class_id));

create policy "Only class managers can share resources"
on public.class_resources for insert
to authenticated
with check (
  uploaded_by = (select auth.uid())
  and public.is_class_manager(class_id)
);

create policy "Only class managers can remove resources"
on public.class_resources for delete
to authenticated
using (public.is_class_manager(class_id));

grant delete on public.class_resources to authenticated;

create policy "Class members and managers can read events"
on public.class_events for select
to authenticated
using (public.is_active_class_member(class_id) or public.is_class_manager(class_id));

create policy "Only class managers can add events"
on public.class_events for insert
to authenticated
with check (
  created_by = (select auth.uid())
  and public.is_class_manager(class_id)
);

create policy "Class members and managers can read subject threads"
on public.class_subject_threads for select
to authenticated
using (public.is_active_class_member(class_id) or public.is_class_manager(class_id));

create policy "Only class managers can create subject threads"
on public.class_subject_threads for insert
to authenticated
with check (
  created_by = (select auth.uid())
  and public.is_class_manager(class_id)
);

create policy "Only class managers can close subject threads"
on public.class_subject_threads for update
to authenticated
using (public.is_class_manager(class_id))
with check (public.is_class_manager(class_id));

create policy "Class members and managers can read thread posts"
on public.class_thread_posts for select
to authenticated
using (
  exists (
    select 1
    from public.class_subject_threads as thread
    where thread.id = class_thread_posts.thread_id
      and (public.is_active_class_member(thread.class_id) or public.is_class_manager(thread.class_id))
  )
);

create policy "Class members can reply in open subject threads"
on public.class_thread_posts for insert
to authenticated
with check (
  author_id = (select auth.uid())
  and exists (
    select 1
    from public.class_subject_threads as thread
    where thread.id = class_thread_posts.thread_id
      and not thread.is_closed
      and (public.is_active_class_member(thread.class_id) or public.is_class_manager(thread.class_id))
  )
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'class-documents',
  'class-documents',
  false,
  10485760,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg',
    'image/png'
  ]
)
on conflict (id) do nothing;

create policy "Class members can read class document files"
on storage.objects for select
to authenticated
using (
  bucket_id = 'class-documents'
  and exists (
    select 1
    from public.campus_classes as class_row
    where class_row.id::text = (storage.foldername(name))[1]
      and (public.is_active_class_member(class_row.id) or public.is_class_manager(class_row.id))
  )
);

create policy "Class managers can upload class document files"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'class-documents'
  and exists (
    select 1
    from public.campus_classes as class_row
    where class_row.id::text = (storage.foldername(name))[1]
      and public.is_class_manager(class_row.id)
  )
);

create policy "Class managers can delete class document files"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'class-documents'
  and exists (
    select 1
    from public.campus_classes as class_row
    where class_row.id::text = (storage.foldername(name))[1]
      and public.is_class_manager(class_row.id)
  )
);
