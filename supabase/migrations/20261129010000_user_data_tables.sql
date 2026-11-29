create table if not exists public.subjects (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (length(id) > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.study_blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (length(id) > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.study_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (length(id) > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_timers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

create index if not exists study_blocks_user_updated_at_idx
  on public.study_blocks (user_id, updated_at desc);
create index if not exists study_logs_user_updated_at_idx
  on public.study_logs (user_id, updated_at desc);

alter table public.subjects enable row level security;
alter table public.study_blocks enable row level security;
alter table public.study_logs enable row level security;
alter table public.user_settings enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_timers enable row level security;

grant select, insert, update, delete on public.subjects to authenticated;
grant select, insert, update, delete on public.study_blocks to authenticated;
grant select, insert, update, delete on public.study_logs to authenticated;
grant select, insert, update, delete on public.user_settings to authenticated;
grant select, insert, update, delete on public.user_preferences to authenticated;
grant select, insert, update, delete on public.user_timers to authenticated;

create policy "Users manage their own subjects"
on public.subjects for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage their own study blocks"
on public.study_blocks for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage their own study logs"
on public.study_logs for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage their own settings"
on public.user_settings for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage their own preferences"
on public.user_preferences for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage their own timer"
on public.user_timers for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

insert into public.subjects (user_id, id, data)
select state.user_id, item.value ->> 'id', item.value
from public.user_app_state as state
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(state.state -> 'subjects') = 'array'
    then state.state -> 'subjects' else '[]'::jsonb end
) as item(value)
where nullif(item.value ->> 'id', '') is not null
on conflict (user_id, id) do update
set data = excluded.data, updated_at = now();

insert into public.study_blocks (user_id, id, data)
select state.user_id, item.value ->> 'id', item.value
from public.user_app_state as state
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(state.state -> 'blocks') = 'array'
    then state.state -> 'blocks' else '[]'::jsonb end
) as item(value)
where nullif(item.value ->> 'id', '') is not null
on conflict (user_id, id) do update
set data = excluded.data, updated_at = now();

insert into public.study_logs (user_id, id, data)
select state.user_id, item.value ->> 'id', item.value
from public.user_app_state as state
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(state.state -> 'logs') = 'array'
    then state.state -> 'logs' else '[]'::jsonb end
) as item(value)
where nullif(item.value ->> 'id', '') is not null
on conflict (user_id, id) do update
set data = excluded.data, updated_at = now();

insert into public.user_settings (user_id, data)
select user_id,
  case when jsonb_typeof(state -> 'settings') = 'object'
    then state -> 'settings' else '{}'::jsonb end
from public.user_app_state
on conflict (user_id) do update
set data = excluded.data, updated_at = now();

insert into public.user_preferences (user_id, data)
select user_id,
  case when jsonb_typeof(state -> 'prefs') = 'object'
    then state -> 'prefs' else '{"language":"en"}'::jsonb end
from public.user_app_state
on conflict (user_id) do update
set data = excluded.data, updated_at = now();

insert into public.user_timers (user_id, data)
select user_id, state -> 'timer'
from public.user_app_state
where jsonb_typeof(state -> 'timer') = 'object'
on conflict (user_id) do update
set data = excluded.data, updated_at = now();

create or replace function public.save_user_planner_data(p_state jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  saved_at timestamptz := now();
begin
  if current_user_id is null then
    raise exception 'Authentication is required to save planner data';
  end if;

  if jsonb_typeof(p_state) is distinct from 'object' then
    raise exception 'Planner data must be a JSON object';
  end if;
  if p_state ? 'subjects' and jsonb_typeof(p_state -> 'subjects') is distinct from 'array' then
    raise exception 'Subjects must be a JSON array';
  end if;
  if p_state ? 'blocks' and jsonb_typeof(p_state -> 'blocks') is distinct from 'array' then
    raise exception 'Blocks must be a JSON array';
  end if;
  if p_state ? 'logs' and jsonb_typeof(p_state -> 'logs') is distinct from 'array' then
    raise exception 'Logs must be a JSON array';
  end if;
  if p_state ? 'settings' and jsonb_typeof(p_state -> 'settings') is distinct from 'object' then
    raise exception 'Settings must be a JSON object';
  end if;
  if p_state ? 'prefs' and jsonb_typeof(p_state -> 'prefs') is distinct from 'object' then
    raise exception 'Preferences must be a JSON object';
  end if;
  if p_state ? 'timer' and jsonb_typeof(p_state -> 'timer') not in ('object', 'null') then
    raise exception 'Timer must be an object or null';
  end if;

  delete from public.study_logs where user_id = current_user_id;
  delete from public.study_blocks where user_id = current_user_id;
  delete from public.subjects where user_id = current_user_id;
  delete from public.user_timers where user_id = current_user_id;
  delete from public.user_settings where user_id = current_user_id;
  delete from public.user_preferences where user_id = current_user_id;

  insert into public.subjects (user_id, id, data, updated_at)
  select current_user_id, item.value ->> 'id', item.value, saved_at
  from jsonb_array_elements(coalesce(p_state -> 'subjects', '[]'::jsonb)) as item(value)
  where nullif(item.value ->> 'id', '') is not null;

  insert into public.study_blocks (user_id, id, data, updated_at)
  select current_user_id, item.value ->> 'id', item.value, saved_at
  from jsonb_array_elements(coalesce(p_state -> 'blocks', '[]'::jsonb)) as item(value)
  where nullif(item.value ->> 'id', '') is not null;

  insert into public.study_logs (user_id, id, data, updated_at)
  select current_user_id, item.value ->> 'id', item.value, saved_at
  from jsonb_array_elements(coalesce(p_state -> 'logs', '[]'::jsonb)) as item(value)
  where nullif(item.value ->> 'id', '') is not null;

  insert into public.user_settings (user_id, data, updated_at)
  values (
    current_user_id,
    coalesce(nullif(p_state -> 'settings', 'null'::jsonb), '{}'::jsonb),
    saved_at
  );

  insert into public.user_preferences (user_id, data, updated_at)
  values (
    current_user_id,
    coalesce(nullif(p_state -> 'prefs', 'null'::jsonb), '{"language":"en"}'::jsonb),
    saved_at
  );

  if jsonb_typeof(p_state -> 'timer') = 'object' then
    insert into public.user_timers (user_id, data, updated_at)
    values (current_user_id, p_state -> 'timer', saved_at);
  end if;
end;
$$;

revoke all on function public.save_user_planner_data(jsonb) from public;
grant execute on function public.save_user_planner_data(jsonb) to authenticated;
