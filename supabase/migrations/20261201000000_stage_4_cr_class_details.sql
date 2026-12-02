grant update (name, section, description) on public.campus_classes to authenticated;

create policy "Class managers can update details for their class"
on public.campus_classes for update
to authenticated
using (public.is_class_manager(id))
with check (public.is_class_manager(id));

create or replace function public.set_campus_class_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_campus_class_updated_at() from public, anon, authenticated;

create trigger campus_classes_touch_updated_at
before update of name, section, description on public.campus_classes
for each row execute function public.set_campus_class_updated_at();
