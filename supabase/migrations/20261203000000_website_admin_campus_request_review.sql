create or replace function public.is_campus_reviewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and public.is_website_admin();
$$;

revoke all on function public.is_campus_reviewer() from public;
grant execute on function public.is_campus_reviewer() to authenticated;

notify pgrst, 'reload schema';
