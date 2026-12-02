alter table public.organization_member
  add column if not exists specialty varchar(30);

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint constraint_row
    join pg_catalog.pg_class table_row on table_row.oid = constraint_row.conrelid
    join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
    where schema_row.nspname = 'public'
      and table_row.relname = 'organization_member'
      and constraint_row.conname = 'organization_member_specialty_check'
  ) then
    alter table public.organization_member
      add constraint organization_member_specialty_check
      check (
        specialty is null
        or specialty in ('nutrition', 'fitness', 'both', 'other')
      );
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_constraint constraint_row
    join pg_catalog.pg_class table_row on table_row.oid = constraint_row.conrelid
    join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
    where schema_row.nspname = 'public'
      and table_row.relname = 'organization_member'
      and constraint_row.conname = 'organization_member_non_professional_specialty_check'
  ) then
    alter table public.organization_member
      add constraint organization_member_non_professional_specialty_check
      check (role = 'professional' or specialty is null);
  end if;
end;
$$;

create or replace function public.get_organization_team_directory(
  p_organization_id uuid
)
returns table (
  member_id uuid,
  profile_id uuid,
  first_name varchar,
  last_name varchar,
  email text,
  phone varchar,
  avatar_url text,
  role varchar,
  specialty varchar,
  status varchar,
  joined_at timestamptz,
  created_at timestamptz,
  active_client_count bigint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requester_role varchar;
begin
  select requester.role
  into v_requester_role
  from public.organization_member requester
  where requester.organization_id = p_organization_id
    and requester.profile_id = auth.uid()
    and requester.status = 'active'
  limit 1;

  if auth.uid() is null
    or v_requester_role is null
    or v_requester_role not in ('owner', 'admin', 'professional', 'assistant') then
    raise exception using message = 'ACTIVE_ORGANIZATION_MEMBERSHIP_REQUIRED', errcode = '42501';
  end if;

  return query
  select member.id,
    member.profile_id,
    profile.first_name,
    profile.last_name,
    auth_user.email,
    profile.phone,
    profile.avatar_url,
    member.role,
    member.specialty,
    member.status,
    member.joined_at,
    member.created_at,
    (
      select pg_catalog.count(distinct assignment.client_id)
      from public.client_assignment assignment
      join public.client client
        on client.id = assignment.client_id
       and client.organization_id = p_organization_id
      where assignment.organization_id = p_organization_id
        and assignment.professional_profile_id = member.profile_id
        and assignment.status = 'active'
    )
  from public.organization_member member
  join public.profile profile on profile.id = member.profile_id
  left join auth.users auth_user on auth_user.id = member.profile_id
  where member.organization_id = p_organization_id
    and (v_requester_role <> 'professional' or member.profile_id = auth.uid())
  order by member.created_at, member.id;
end;
$$;

create or replace function public.get_organization_member_clients(
  p_member_id uuid
)
returns table (
  client_id uuid,
  first_name varchar,
  last_name varchar,
  email varchar,
  phone varchar,
  client_status varchar,
  assigned_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_organization_id uuid;
  v_profile_id uuid;
  v_requester_role varchar;
begin
  if auth.uid() is null then
    raise exception using message = 'AUTHENTICATION_REQUIRED', errcode = '42501';
  end if;

  select target.organization_id, target.profile_id
  into v_organization_id, v_profile_id
  from public.organization_member target
  where target.id = p_member_id
    and target.role = 'professional';

  if not found then
    raise exception using message = 'TEAM_MEMBER_NOT_FOUND', errcode = 'P0002';
  end if;

  select requester.role
  into v_requester_role
  from public.organization_member requester
  where requester.organization_id = v_organization_id
    and requester.profile_id = auth.uid()
    and requester.status = 'active'
  limit 1;

  if not found
    or v_requester_role not in ('owner', 'admin', 'professional', 'assistant') then
    raise exception using message = 'ACTIVE_ORGANIZATION_MEMBERSHIP_REQUIRED', errcode = '42501';
  end if;

  if v_requester_role = 'professional' and v_profile_id <> auth.uid() then
    raise exception using message = 'PROFESSIONAL_PROFILE_ACCESS_DENIED', errcode = '42501';
  end if;

  return query
  select distinct on (client.id)
    client.id,
    client.first_name,
    client.last_name,
    client.email,
    client.phone,
    client.status,
    assignment.assigned_at
  from public.client_assignment assignment
  join public.client client
    on client.id = assignment.client_id
   and client.organization_id = v_organization_id
  where assignment.organization_id = v_organization_id
    and assignment.professional_profile_id = v_profile_id
    and assignment.status = 'active'
  order by client.id, assignment.assigned_at desc;
end;
$$;

revoke all on function public.get_organization_team_directory(uuid) from public, anon;
grant execute on function public.get_organization_team_directory(uuid) to authenticated;

revoke all on function public.get_organization_member_clients(uuid) from public, anon;
grant execute on function public.get_organization_member_clients(uuid) to authenticated;