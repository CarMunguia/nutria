create table if not exists public.platform_admin (
  profile_id uuid primary key references public.profile(id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.platform_admin enable row level security;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_admin admin
    where admin.profile_id = auth.uid()
      and admin.is_active = true
  );
$$;

revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;
grant select on public.platform_admin to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'platform_admin'
      and policyname = 'nutria_platform_admin_select_self'
  ) then
    create policy nutria_platform_admin_select_self
      on public.platform_admin
      for select
      to authenticated
      using (profile_id = (select auth.uid()));
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profile'
      and policyname = 'nutria_platform_admin_profile_select'
  ) then
    create policy nutria_platform_admin_profile_select
      on public.profile
      for select
      to authenticated
      using (public.is_platform_admin());
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'organization'
      and policyname = 'nutria_platform_admin_organization_select'
  ) then
    create policy nutria_platform_admin_organization_select
      on public.organization
      for select
      to authenticated
      using (public.is_platform_admin());
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'organization_subscription'
      and policyname = 'nutria_platform_admin_subscription_select'
  ) then
    create policy nutria_platform_admin_subscription_select
      on public.organization_subscription
      for select
      to authenticated
      using (public.is_platform_admin());
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'subscription_plan'
      and policyname = 'nutria_platform_admin_plan_select'
  ) then
    create policy nutria_platform_admin_plan_select
      on public.subscription_plan
      for select
      to authenticated
      using (public.is_platform_admin());
  end if;
end;
$$;
