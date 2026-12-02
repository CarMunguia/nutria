do $$
begin
  if exists (
    select 1
    from public.organization
    group by lower(btrim(name))
    having count(*) > 1
  ) then
    raise exception 'Cannot enforce unique organization names: normalized duplicates already exist.';
  end if;
end;
$$;

create unique index if not exists uq_organization_name_normalized
  on public.organization (lower(btrim(name)));

alter table public.profile enable row level security;
alter table public.organization enable row level security;
alter table public.organization_member enable row level security;
alter table public.organization_setting enable row level security;
alter table public.organization_subscription enable row level security;
alter table public.subscription_plan enable row level security;

grant select on public.profile, public.organization, public.organization_member,
  public.organization_setting, public.organization_subscription to authenticated;
grant select on public.subscription_plan to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profile'
      and policyname = 'nutria_profile_select_self'
  ) then
    create policy nutria_profile_select_self on public.profile
      for select to authenticated using (id = (select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'organization_member'
      and policyname = 'nutria_member_select_self'
  ) then
    create policy nutria_member_select_self on public.organization_member
      for select to authenticated using (profile_id = (select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'organization'
      and policyname = 'nutria_organization_select_member'
  ) then
    create policy nutria_organization_select_member on public.organization
      for select to authenticated using (
        exists (
          select 1 from public.organization_member member
          where member.organization_id = organization.id
            and member.profile_id = (select auth.uid())
            and member.status = 'active'
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'organization_setting'
      and policyname = 'nutria_setting_select_member'
  ) then
    create policy nutria_setting_select_member on public.organization_setting
      for select to authenticated using (
        exists (
          select 1 from public.organization_member member
          where member.organization_id = organization_setting.organization_id
            and member.profile_id = (select auth.uid())
            and member.status = 'active'
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'organization_subscription'
      and policyname = 'nutria_subscription_select_member'
  ) then
    create policy nutria_subscription_select_member on public.organization_subscription
      for select to authenticated using (
        exists (
          select 1 from public.organization_member member
          where member.organization_id = organization_subscription.organization_id
            and member.profile_id = (select auth.uid())
            and member.status = 'active'
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'subscription_plan'
      and policyname = 'nutria_plan_select_active'
  ) then
    create policy nutria_plan_select_active on public.subscription_plan
      for select to anon, authenticated using (is_active = true);
  end if;
end;
$$;

create or replace function public.save_signup_profile(
  p_first_name varchar,
  p_last_name varchar,
  p_phone varchar default null,
  p_avatar_url text default null,
  p_date_of_birth date default null,
  p_gender varchar default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if nullif(btrim(p_first_name), '') is null
    or nullif(btrim(p_last_name), '') is null then
    raise exception 'First and last name are required.' using errcode = '22023';
  end if;

  insert into public.profile (
    id, first_name, last_name, phone, avatar_url, date_of_birth, gender, updated_at
  )
  values (
    v_user_id,
    btrim(p_first_name),
    btrim(p_last_name),
    nullif(btrim(p_phone), ''),
    nullif(btrim(p_avatar_url), ''),
    p_date_of_birth,
    nullif(p_gender, ''),
    pg_catalog.now()
  )
  on conflict (id) do update set
    first_name = excluded.first_name,
    last_name = excluded.last_name,
    phone = excluded.phone,
    avatar_url = excluded.avatar_url,
    date_of_birth = excluded.date_of_birth,
    gender = excluded.gender,
    updated_at = pg_catalog.now();
end;
$$;

create or replace function public.create_signup_organization(
  p_name varchar,
  p_type varchar,
  p_description text default null,
  p_email varchar default null,
  p_phone varchar default null,
  p_website varchar default null,
  p_logo_url text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_organization_id uuid;
  v_name varchar(150) := btrim(p_name);
  v_slug text;
begin
  if v_user_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profile where id = v_user_id) then
    raise exception 'Complete the profile before creating an organization.' using errcode = '22023';
  end if;

  if v_name is null or v_name = '' then
    raise exception 'Organization name is required.' using errcode = '22023';
  end if;

  select member.organization_id into v_organization_id
  from public.organization_member member
  where member.profile_id = v_user_id
    and member.role = 'owner'
    and member.status = 'active'
  order by member.created_at
  limit 1;

  if v_organization_id is not null then
    return v_organization_id;
  end if;

  v_organization_id := pg_catalog.gen_random_uuid();
  v_slug := pg_catalog.btrim(pg_catalog.regexp_replace(
    pg_catalog.lower(v_name), '[^a-z0-9]+', '-', 'g'
  ), '-');
  if v_slug = '' then
    v_slug := 'organizacion';
  end if;
  v_slug := pg_catalog.left(v_slug, 80) || '-' ||
    pg_catalog.left(pg_catalog.replace(v_organization_id::text, '-', ''), 10);

  insert into public.organization (
    id, name, slug, type, description, email, phone, website, logo_url
  )
  values (
    v_organization_id,
    v_name,
    v_slug,
    p_type,
    nullif(btrim(p_description), ''),
    nullif(btrim(p_email), ''),
    nullif(btrim(p_phone), ''),
    nullif(btrim(p_website), ''),
    nullif(btrim(p_logo_url), '')
  );

  insert into public.organization_member (
    organization_id, profile_id, role, status, joined_at
  )
  values (v_organization_id, v_user_id, 'owner', 'active', pg_catalog.now());

  return v_organization_id;
end;
$$;

create or replace function public.finish_signup_onboarding(
  p_organization_id uuid,
  p_primary_color varchar,
  p_secondary_color varchar,
  p_accent_color varchar,
  p_background_color varchar,
  p_text_color varchar,
  p_font_family varchar,
  p_favicon_url text,
  p_cover_url text,
  p_language varchar,
  p_timezone varchar,
  p_plan_slug varchar,
  p_billing_interval varchar
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_plan_id uuid;
  v_price numeric(10, 2);
  v_currency varchar(3);
  v_now timestamptz := pg_catalog.now();
  v_subscription_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if coalesce(p_primary_color, '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(p_secondary_color, '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(p_accent_color, '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(p_background_color, '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(p_text_color, '') !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'Choose valid hexadecimal colors.' using errcode = '22023';
  end if;

  if coalesce(p_font_family, '') not in ('Inter', 'Geist', 'Arial')
    or coalesce(p_language, 'es') not in ('es', 'en')
    or p_timezone is null
    or not exists (
      select 1 from pg_catalog.pg_timezone_names timezone
      where timezone.name = p_timezone
    ) then
    raise exception 'Choose valid organization settings.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.organization_member member
    where member.organization_id = p_organization_id
      and member.profile_id = v_user_id
      and member.role = 'owner'
      and member.status = 'active'
  ) then
    raise exception 'Only the organization owner can complete onboarding.' using errcode = '42501';
  end if;

  if p_billing_interval not in ('monthly', 'yearly') then
    raise exception 'Choose a valid billing interval.' using errcode = '22023';
  end if;

  select plan.id,
    case when p_billing_interval = 'yearly' then plan.price_yearly else plan.price_monthly end,
    coalesce(nullif(plan.currency, ''), 'MXN')
  into v_plan_id, v_price, v_currency
  from public.subscription_plan plan
  where plan.slug = p_plan_slug and plan.is_active = true;

  if v_plan_id is null or v_price is null then
    raise exception 'The selected subscription plan is unavailable.' using errcode = '22023';
  end if;

  insert into public.organization_setting (
    organization_id, primary_color, secondary_color, accent_color,
    background_color, text_color, font_family, favicon_url, cover_url,
    language, timezone, updated_at
  )
  values (
    p_organization_id, p_primary_color, p_secondary_color, p_accent_color,
    p_background_color, p_text_color, p_font_family, nullif(btrim(p_favicon_url), ''),
    nullif(btrim(p_cover_url), ''), coalesce(nullif(p_language, ''), 'es'),
    coalesce(nullif(p_timezone, ''), 'America/Mexico_City'), v_now
  )
  on conflict (organization_id) do update set
    primary_color = excluded.primary_color,
    secondary_color = excluded.secondary_color,
    accent_color = excluded.accent_color,
    background_color = excluded.background_color,
    text_color = excluded.text_color,
    font_family = excluded.font_family,
    favicon_url = excluded.favicon_url,
    cover_url = excluded.cover_url,
    language = excluded.language,
    timezone = excluded.timezone,
    updated_at = v_now;

  insert into public.organization_subscription (
    organization_id, subscription_plan_id, status, billing_interval, price,
    currency, trial_starts_at, trial_ends_at, current_period_starts_at,
    current_period_ends_at, started_at
  )
  values (
    p_organization_id, v_plan_id, 'trialing', p_billing_interval, v_price,
    v_currency, v_now, v_now + interval '30 days', v_now,
    v_now + interval '30 days', v_now
  )
  on conflict (organization_id)
    where status in ('trialing', 'active', 'past_due', 'suspended')
  do nothing
  returning id into v_subscription_id;

  if v_subscription_id is null then
    select subscription.id into v_subscription_id
    from public.organization_subscription subscription
    where subscription.organization_id = p_organization_id
      and subscription.status in ('trialing', 'active', 'past_due', 'suspended')
    limit 1;
  end if;

  return v_subscription_id;
end;
$$;

revoke all on function public.save_signup_profile(varchar, varchar, varchar, text, date, varchar) from public, anon;
revoke all on function public.create_signup_organization(varchar, varchar, text, varchar, varchar, varchar, text) from public, anon;
revoke all on function public.finish_signup_onboarding(uuid, varchar, varchar, varchar, varchar, varchar, varchar, text, text, varchar, varchar, varchar, varchar) from public, anon;
grant execute on function public.save_signup_profile(varchar, varchar, varchar, text, date, varchar) to authenticated;
grant execute on function public.create_signup_organization(varchar, varchar, text, varchar, varchar, varchar, text) to authenticated;
grant execute on function public.finish_signup_onboarding(uuid, varchar, varchar, varchar, varchar, varchar, varchar, text, text, varchar, varchar, varchar, varchar) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('nutria-avatars', 'nutria-avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('nutria-organization-assets', 'nutria-organization-assets', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'nutria_avatar_insert_own'
  ) then
    create policy nutria_avatar_insert_own on storage.objects
      for insert to authenticated with check (
      bucket_id = 'nutria-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'nutria_avatar_delete_own'
  ) then
    create policy nutria_avatar_delete_own on storage.objects
      for delete to authenticated using (
      bucket_id = 'nutria-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'nutria_org_asset_insert_own'
  ) then
    create policy nutria_org_asset_insert_own on storage.objects
      for insert to authenticated with check (
      bucket_id = 'nutria-organization-assets' and (storage.foldername(name))[1] = (select auth.uid())::text
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'nutria_org_asset_delete_own'
  ) then
    create policy nutria_org_asset_delete_own on storage.objects
      for delete to authenticated using (
      bucket_id = 'nutria-organization-assets' and (storage.foldername(name))[1] = (select auth.uid())::text
      );
  end if;
end;
$$;
