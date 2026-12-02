grant delete on public.class_announcements, public.class_events, public.class_subject_threads to authenticated;

create policy "Class managers can delete announcements"
on public.class_announcements for delete
to authenticated
using (public.is_class_manager(class_id));

create policy "Class managers can delete class events"
on public.class_events for delete
to authenticated
using (public.is_class_manager(class_id));

create policy "Class managers can delete subject threads"
on public.class_subject_threads for delete
to authenticated
using (public.is_class_manager(class_id));

update storage.buckets
set allowed_mime_types = null
where id = 'class-documents';

create or replace function public.cleanup_class_content_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'class_announcements' then
    delete from public.class_notifications
    where class_id = old.class_id
      and content_id = old.id
      and kind = 'announcement';
  elsif tg_table_name = 'class_subject_threads' then
    delete from public.class_notifications
    where class_id = old.class_id
      and content_id = old.id
      and kind in ('thread', 'thread_reply');
  end if;

  return old;
end;
$$;

revoke all on function public.cleanup_class_content_notifications() from public, anon, authenticated;

create trigger cleanup_class_announcement_notifications
  after delete on public.class_announcements
  for each row execute function public.cleanup_class_content_notifications();

create trigger cleanup_class_thread_notifications
  after delete on public.class_subject_threads
  for each row execute function public.cleanup_class_content_notifications();
