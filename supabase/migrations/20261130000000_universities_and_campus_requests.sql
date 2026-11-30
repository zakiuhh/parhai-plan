create table public.universities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 160),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index universities_name_lower_uidx
  on public.universities (lower(name));

create table public.campuses (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities (id) on delete restrict,
  name text not null check (length(trim(name)) between 2 and 160),
  city text not null check (length(trim(city)) between 2 and 120),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index campuses_university_name_lower_uidx
  on public.campuses (university_id, lower(name));
create index campuses_university_id_idx on public.campuses (university_id);

alter table public.profiles
  add column campus_id uuid references public.campuses (id) on delete set null;

alter table public.universities enable row level security;
alter table public.campuses enable row level security;

revoke all on public.universities from anon, authenticated;
revoke all on public.campuses from anon, authenticated;
grant select on public.universities to authenticated;
grant select on public.campuses to authenticated;

create policy "Authenticated users can read active universities"
on public.universities for select
to authenticated
using (is_active);

create policy "Authenticated users can read active campuses"
on public.campuses for select
to authenticated
using (
  is_active
  and exists (
    select 1
    from public.universities as university
    where university.id = campuses.university_id
      and university.is_active
  )
);

create table public.campus_requests (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  university_name text not null check (length(trim(university_name)) between 2 and 160),
  campus_name text not null check (length(trim(campus_name)) between 2 and 160),
  city text not null check (length(trim(city)) between 2 and 120),
  details text not null default '' check (length(details) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index campus_requests_owner_created_idx
  on public.campus_requests (requested_by, created_at desc);
create unique index campus_requests_pending_deduplicate_idx
  on public.campus_requests (
    requested_by,
    lower(university_name),
    lower(campus_name),
    lower(city)
  )
  where status = 'pending';

alter table public.campus_requests enable row level security;

revoke all on public.campus_requests from anon, authenticated;
grant select on public.campus_requests to authenticated;

create policy "Users can read their own campus requests"
on public.campus_requests for select
to authenticated
using ((select auth.uid()) = requested_by);


create or replace function public.set_my_campus(p_campus_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication is required to choose a campus';
  end if;

  if p_campus_id is not null and not exists (
    select 1
    from public.campuses as campus
    join public.universities as university on university.id = campus.university_id
    where campus.id = p_campus_id
      and campus.is_active
      and university.is_active
  ) then
    raise exception 'The selected campus is unavailable';
  end if;

  update public.profiles
  set campus_id = p_campus_id,
      updated_at = now()
  where id = current_user_id;

  if not found then
    raise exception 'The user profile could not be found';
  end if;
end;
$$;

revoke all on function public.set_my_campus(uuid) from public;
grant execute on function public.set_my_campus(uuid) to authenticated;

revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

create or replace function public.enforce_campus_request_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*)
    from public.campus_requests as request
    where request.requested_by = new.requested_by
      and request.created_at >= now() - interval '24 hours'
  ) >= 5 then
    raise exception 'Campus request limit reached';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_campus_request_rate_limit() from public;

create trigger enforce_campus_request_rate_limit_before_insert
  before insert on public.campus_requests
  for each row execute function public.enforce_campus_request_rate_limit();
