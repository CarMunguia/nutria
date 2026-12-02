create or replace function public.get_client_registration_limits(
  p_organization_id uuid
)
returns table (
  subscription_is_valid boolean,
  max_clients bigint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_subscription_status text;
  v_trial_ends_at timestamptz;
  v_period_ends_at timestamptz;
  v_ended_at timestamptz;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.organization_member member
    where member.organization_id = p_organization_id
      and member.profile_id = auth.uid()
      and member.status = 'active'
      and member.role in ('owner', 'professional')
  ) then
    raise exception using message = 'ACTIVE_ORGANIZATION_MEMBERSHIP_REQUIRED', errcode = '42501';
  end if;

  return query
  select
    plan.id is not null
      and subscription.status is not null
      and subscription.ended_at is null
      and (
        (subscription.status = 'trialing' and subscription.trial_ends_at > pg_catalog.now())
        or
        (subscription.status = 'active' and subscription.current_period_ends_at > pg_catalog.now())
      ),
    plan.max_clients::bigint
  from (select 1) singleton
  left join lateral (
    select current_subscription.status,
      current_subscription.trial_ends_at,
      current_subscription.current_period_ends_at,
      current_subscription.ended_at,
      current_subscription.subscription_plan_id
    from public.organization_subscription current_subscription
    where current_subscription.organization_id = p_organization_id
    order by current_subscription.started_at desc nulls last, current_subscription.id desc
    limit 1
  ) subscription on true
  left join public.subscription_plan plan
    on plan.id = subscription.subscription_plan_id;
end;
$$;

create or replace function public.enforce_client_registration_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_subscription_is_valid boolean;
  v_max_clients bigint;
  v_active_clients bigint;
begin
  if tg_op = 'UPDATE' and new.organization_id is distinct from old.organization_id then
    raise exception using message = 'CLIENT_ORGANIZATION_CHANGE_NOT_ALLOWED', errcode = '42501';
  end if;

  if v_user_id is null or not exists (
    select 1
    from public.organization_member member
    where member.organization_id = new.organization_id
      and member.profile_id = v_user_id
      and member.status = 'active'
      and member.role in ('owner', 'professional')
  ) then
    raise exception using message = 'ACTIVE_ORGANIZATION_MEMBERSHIP_REQUIRED', errcode = '42501';
  end if;

  perform 1
  from public.organization organization
  where organization.id = new.organization_id
  for update;

  if not found then
    raise exception using message = 'ORGANIZATION_NOT_FOUND', errcode = '22023';
  end if;

  if tg_op = 'INSERT' or new.status = 'active' then
    select limits.subscription_is_valid, limits.max_clients
    into v_subscription_is_valid, v_max_clients
    from public.get_client_registration_limits(new.organization_id) limits;

    if not v_subscription_is_valid then
      raise exception using message = 'NO_VALID_SUBSCRIPTION', errcode = 'P0001';
    end if;
  end if;

  if new.status = 'active' and v_max_clients is not null then
    select count(*)
    into v_active_clients
    from public.client client
    where client.organization_id = new.organization_id
      and client.status = 'active'
      and (tg_op = 'INSERT' or client.id <> new.id);

    if v_active_clients >= v_max_clients then
      raise exception using message = 'CLIENT_LIMIT_REACHED', errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_trigger trigger_row
    join pg_catalog.pg_class table_row on table_row.oid = trigger_row.tgrelid
    join pg_catalog.pg_namespace schema_row on schema_row.oid = table_row.relnamespace
    where schema_row.nspname = 'public'
      and table_row.relname = 'client'
      and trigger_row.tgname = 'nutria_client_registration_rules'
      and not trigger_row.tgisinternal
  ) then
    create trigger nutria_client_registration_rules
      before insert or update of status, organization_id
      on public.client
      for each row
      execute function public.enforce_client_registration_rules();
  end if;
end;
$$;

create or replace function public.create_client_with_health_profile(
  p_client_id uuid,
  p_organization_id uuid,
  p_first_name varchar,
  p_last_name varchar,
  p_email varchar,
  p_phone varchar,
  p_avatar_url text,
  p_date_of_birth date,
  p_gender varchar,
  p_status varchar
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_client_id uuid := coalesce(p_client_id, pg_catalog.gen_random_uuid());
begin
  if v_user_id is null then
    raise exception using message = 'AUTHENTICATION_REQUIRED', errcode = '42501';
  end if;

  if nullif(pg_catalog.btrim(p_first_name), '') is null
    or nullif(pg_catalog.btrim(p_last_name), '') is null then
    raise exception using message = 'CLIENT_NAME_REQUIRED', errcode = '22023';
  end if;

  if pg_catalog.char_length(pg_catalog.btrim(p_first_name)) > 100
    or pg_catalog.char_length(pg_catalog.btrim(p_last_name)) > 100 then
    raise exception using message = 'CLIENT_NAME_TOO_LONG', errcode = '22023';
  end if;

  if nullif(pg_catalog.btrim(p_email), '') is not null
    and (
      pg_catalog.char_length(pg_catalog.btrim(p_email)) > 255
      or pg_catalog.btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    ) then
    raise exception using message = 'CLIENT_EMAIL_INVALID', errcode = '22023';
  end if;

  if nullif(pg_catalog.btrim(p_phone), '') is not null
    and (
      pg_catalog.btrim(p_phone) !~ '^\+?[0-9[:space:]().-]{7,30}$'
      or pg_catalog.char_length(pg_catalog.regexp_replace(p_phone, '[^0-9]', '', 'g')) < 7
      or pg_catalog.char_length(pg_catalog.regexp_replace(p_phone, '[^0-9]', '', 'g')) > 15
    ) then
    raise exception using message = 'CLIENT_PHONE_INVALID', errcode = '22023';
  end if;

  if p_date_of_birth > current_date then
    raise exception using message = 'CLIENT_BIRTH_DATE_INVALID', errcode = '22023';
  end if;

  if nullif(p_gender, '') is not null
    and p_gender not in ('male', 'female', 'other', 'prefer_not_to_say') then
    raise exception using message = 'CLIENT_GENDER_INVALID', errcode = '22023';
  end if;

  if nullif(p_status, '') is not null
    and p_status not in ('active', 'inactive', 'archived') then
    raise exception using message = 'CLIENT_STATUS_INVALID', errcode = '22023';
  end if;

  insert into public.client (
    id,
    organization_id,
    profile_id,
    first_name,
    last_name,
    email,
    phone,
    avatar_url,
    date_of_birth,
    gender,
    status,
    updated_at
  )
  values (
    v_client_id,
    p_organization_id,
    null,
    pg_catalog.btrim(p_first_name),
    pg_catalog.btrim(p_last_name),
    nullif(pg_catalog.btrim(p_email), ''),
    nullif(pg_catalog.btrim(p_phone), ''),
    nullif(pg_catalog.btrim(p_avatar_url), ''),
    p_date_of_birth,
    nullif(p_gender, ''),
    coalesce(nullif(p_status, ''), 'active'),
    pg_catalog.now()
  );

  insert into public.client_health_profile (client_id)
  values (v_client_id);

  return v_client_id;
end;
$$;

revoke all on function public.get_client_registration_limits(uuid) from public, anon;
grant execute on function public.get_client_registration_limits(uuid) to authenticated;
revoke all on function public.create_client_with_health_profile(
  uuid, uuid, varchar, varchar, varchar, varchar, text, date, varchar, varchar
) from public, anon;
grant execute on function public.create_client_with_health_profile(
  uuid, uuid, varchar, varchar, varchar, varchar, text, date, varchar, varchar
) to authenticated;
