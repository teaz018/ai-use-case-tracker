begin;

create table public.departments (
    id uuid primary key default gen_random_uuid(),
    name text not null unique check (btrim(name) <> '')
);

create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    full_name text not null check (btrim(full_name) <> ''),
    department_id uuid references public.departments (id),
    role text not null default 'employee' check (role in ('employee', 'manager')),
    created_at timestamptz not null default now()
);

create table public.use_cases (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references public.profiles (id),
    title text not null check (btrim(title) <> ''),
    problem text not null check (btrim(problem) <> ''),
    ai_tool text not null check (ai_tool in ('ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other')),
    department_id uuid not null references public.departments (id),
    hours_saved_per_week numeric not null
        check (hours_saved_per_week >= 0 and hours_saved_per_week < 'Infinity'::numeric),
    status text not null default 'Idea' check (status in ('Idea', 'Testing', 'In use', 'Rejected')),
    manager_comment text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index use_cases_user_id_idx on public.use_cases (user_id);
create index use_cases_department_id_idx on public.use_cases (department_id);

insert into public.departments (name)
values ('Sales'), ('Marketing'), ('Finance'), ('HR'), ('IT');

create schema tracker_private;
revoke all on schema tracker_private from public, anon, authenticated;
grant usage on schema tracker_private to authenticated;

-- This helper only reads the caller's own profile under RLS.
create function tracker_private.is_manager()
returns boolean
language sql
stable
set search_path = ''
as $$
    select exists (
        select 1
        from public.profiles
        where id = (select auth.uid()) and role = 'manager'
    );
$$;

revoke all on function tracker_private.is_manager() from public, anon, authenticated;
grant execute on function tracker_private.is_manager() to authenticated;

create function tracker_private.create_employee_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id, full_name, role)
    values (new.id, btrim(new.raw_user_meta_data ->> 'full_name'), 'employee');
    return new;
end;
$$;

revoke all on function tracker_private.create_employee_profile() from public, anon, authenticated;

create trigger create_employee_profile_after_signup
after insert on auth.users
for each row execute function tracker_private.create_employee_profile();

create function tracker_private.guard_use_case_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    caller_id uuid := auth.uid();
begin
    if tg_op = 'INSERT' then
        if new.status is distinct from 'Idea' or new.manager_comment is not null then
            raise exception 'New use cases must start at Idea without a manager comment.'
                using errcode = '23514';
        end if;
        return new;
    end if;

    if new.user_id is distinct from old.user_id then
        raise exception 'The author of a use case cannot change.' using errcode = '42501';
    end if;

    if (new.status, new.manager_comment) is distinct from (old.status, old.manager_comment)
        and not tracker_private.is_manager() then
        raise exception 'Only managers can change review fields.' using errcode = '42501';
    end if;

    if caller_id is distinct from old.user_id
        and (new.title, new.problem, new.ai_tool, new.department_id, new.hours_saved_per_week)
        is distinct from
        (old.title, old.problem, old.ai_tool, old.department_id, old.hours_saved_per_week) then
        raise exception 'Only the author can edit use case details.' using errcode = '42501';
    end if;

    new.updated_at := clock_timestamp();
    return new;
end;
$$;

revoke all on function tracker_private.guard_use_case_write() from public, anon, authenticated;

create trigger guard_use_case_before_write
before insert or update on public.use_cases
for each row execute function tracker_private.guard_use_case_write();

alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.use_cases enable row level security;

-- Reset API grants explicitly so default Supabase grants cannot open writes.
revoke all on public.departments, public.profiles, public.use_cases from public, anon, authenticated;
grant select on public.departments, public.profiles, public.use_cases to authenticated;
grant insert (user_id, title, problem, ai_tool, department_id, hours_saved_per_week, status, manager_comment)
    on public.use_cases to authenticated;
grant update (title, problem, ai_tool, department_id, hours_saved_per_week, status, manager_comment)
    on public.use_cases to authenticated;
grant delete on public.use_cases to authenticated;

create policy departments_read_signed_in
on public.departments for select to authenticated
using (true);

create policy profiles_read_self
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy use_cases_read_own_or_manager
on public.use_cases for select to authenticated
using (user_id = (select auth.uid()) or (select tracker_private.is_manager()));

create policy use_cases_insert_own
on public.use_cases for insert to authenticated
with check (user_id = (select auth.uid()));

create policy use_cases_update_own_or_manager
on public.use_cases for update to authenticated
using (user_id = (select auth.uid()) or (select tracker_private.is_manager()))
with check (user_id = (select auth.uid()) or (select tracker_private.is_manager()));

create policy use_cases_delete_own
on public.use_cases for delete to authenticated
using (user_id = (select auth.uid()));

-- The view uses its owner's access to read profile names across users.
-- It checks the caller's manager role explicitly and exposes only authors' names and IDs.
create view public.use_case_authors with (security_barrier = true) as
select profiles.id, profiles.full_name
from public.profiles
where (select tracker_private.is_manager())
    and exists (
        select 1 from public.use_cases where use_cases.user_id = profiles.id
    );

revoke all on public.use_case_authors from public, anon, authenticated;
grant select on public.use_case_authors to authenticated;

commit;