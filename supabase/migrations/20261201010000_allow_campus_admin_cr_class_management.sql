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
