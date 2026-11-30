alter table public.campus_requests
  add column reviewed_by uuid references auth.users (id) on delete set null,
  add column review_notes text not null default '' check (length(review_notes) <= 2000),
  add column approved_university_name text,
  add column approved_campus_name text,
  add column approved_city text;

create table public.campus_reviewers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);

alter table public.campus_reviewers enable row level security;
revoke all on public.campus_reviewers from anon, authenticated;

create or replace function public.is_campus_reviewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.campus_reviewers as reviewer
    where reviewer.user_id = auth.uid()
  );
$$;

revoke all on function public.is_campus_reviewer() from public;
grant execute on function public.is_campus_reviewer() to authenticated;

create policy "Campus reviewers can read all campus requests"
on public.campus_requests for select
to authenticated
using (public.is_campus_reviewer());

revoke select on public.campus_requests from authenticated;
grant select (
  id,
  requested_by,
  university_name,
  campus_name,
  city,
  details,
  status,
  created_at,
  reviewed_at,
  approved_university_name,
  approved_campus_name,
  approved_city
) on public.campus_requests to authenticated;

create or replace function public.get_campus_requests_for_review()
returns setof public.campus_requests
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_campus_reviewer() then
    raise exception 'Campus reviewer access is required';
  end if;

  return query
  select request.*
  from public.campus_requests as request
  order by request.created_at desc;
end;
$$;

revoke all on function public.get_campus_requests_for_review() from public;
grant execute on function public.get_campus_requests_for_review() to authenticated;

create or replace function public.review_campus_request(
  p_request_id uuid,
  p_action text,
  p_university_name text default null,
  p_campus_name text default null,
  p_city text default null,
  p_review_notes text default ''
)
returns public.campus_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_reviewer_id uuid := auth.uid();
  request_row public.campus_requests;
  target_university_id uuid;
  approved_university text := nullif(trim(p_university_name), '');
  approved_campus text := nullif(trim(p_campus_name), '');
  approved_city_value text := nullif(trim(p_city), '');
  notes_value text := left(trim(coalesce(p_review_notes, '')), 2000);
begin
  if current_reviewer_id is null or not public.is_campus_reviewer() then
    raise exception 'Campus reviewer access is required';
  end if;
  if p_action is null or p_action not in ('approve', 'reject') then
    raise exception 'Unsupported campus request action';
  end if;

  select request.*
  into request_row
  from public.campus_requests as request
  where request.id = p_request_id
    and request.status = 'pending'
  for update;

  if not found then
    raise exception 'The pending campus request could not be found';
  end if;

  if p_action = 'approve' then
    if approved_university is null or length(approved_university) not between 2 and 160
      or approved_campus is null or length(approved_campus) not between 2 and 160
      or approved_city_value is null or length(approved_city_value) not between 2 and 120 then
      raise exception 'Approved university, campus, and city names are required';
    end if;

    insert into public.universities (name, is_active)
    values (approved_university, true)
    on conflict (lower(name)) do update
      set name = excluded.name,
          is_active = true
    returning id into target_university_id;

    insert into public.campuses (university_id, name, city, is_active)
    values (target_university_id, approved_campus, approved_city_value, true)
    on conflict (university_id, lower(name)) do update
      set name = excluded.name,
          city = excluded.city,
          is_active = true;

    update public.campus_requests as request
    set status = 'approved',
        reviewed_by = current_reviewer_id,
        reviewed_at = now(),
        review_notes = notes_value,
        approved_university_name = approved_university,
        approved_campus_name = approved_campus,
        approved_city = approved_city_value
    where request.id = p_request_id
    returning request.* into request_row;
  else
    update public.campus_requests as request
    set status = 'rejected',
        reviewed_by = current_reviewer_id,
        reviewed_at = now(),
        review_notes = notes_value,
        approved_university_name = null,
        approved_campus_name = null,
        approved_city = null
    where request.id = p_request_id
    returning request.* into request_row;
  end if;

  return request_row;
end;
$$;

revoke all on function public.review_campus_request(uuid, text, text, text, text, text) from public;
grant execute on function public.review_campus_request(uuid, text, text, text, text, text) to authenticated;
