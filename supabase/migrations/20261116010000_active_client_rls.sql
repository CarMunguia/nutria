drop policy if exists organization_member_select_own_for_client_access
  on public.organization_member;

drop policy if exists "Public can read active subscription plans"
  on public.subscription_plan;

do $$
declare
  policy_row record;
begin
  for policy_row in
    select *
    from (values
      (
        'client',
        'nutria_client_active_membership_guard',
        'exists (
          select 1
          from public.organization_member member
          where member.organization_id = client.organization_id
            and member.profile_id = (select auth.uid())
            and member.status = ''active''
            and member.role in (''owner'', ''professional'')
        )'
      ),
      (
        'client_health_profile',
        'nutria_client_health_active_membership_guard',
        'exists (
          select 1
          from public.client client
          join public.organization_member member
            on member.organization_id = client.organization_id
          where client.id = client_health_profile.client_id
            and member.profile_id = (select auth.uid())
            and member.status = ''active''
            and member.role in (''owner'', ''professional'')
        )'
      ),
      (
        'client_measurement',
        'nutria_client_measurement_active_membership_guard',
        'exists (
          select 1
          from public.client client
          join public.organization_member member
            on member.organization_id = client.organization_id
          where client.id = client_measurement.client_id
            and member.profile_id = (select auth.uid())
            and member.status = ''active''
            and member.role in (''owner'', ''professional'')
        )'
      ),
      (
        'client_service',
        'nutria_client_service_active_membership_guard',
        'exists (
          select 1
          from public.client client
          join public.organization_member member
            on member.organization_id = client.organization_id
          where client.id = client_service.client_id
            and member.profile_id = (select auth.uid())
            and member.status = ''active''
            and member.role in (''owner'', ''professional'')
        )'
      ),
      (
        'client_payment',
        'nutria_client_payment_active_membership_guard',
        'exists (
          select 1
          from public.client_service service
          join public.client client on client.id = service.client_id
          join public.organization_member member
            on member.organization_id = client.organization_id
          where service.id = client_payment.client_service_id
            and member.profile_id = (select auth.uid())
            and member.status = ''active''
            and member.role in (''owner'', ''professional'')
        )'
      ),
      (
        'client_progress_photo',
        'nutria_client_progress_photo_active_membership_guard',
        'exists (
          select 1
          from public.client client
          join public.organization_member member
            on member.organization_id = client.organization_id
          where client.id = client_progress_photo.client_id
            and member.profile_id = (select auth.uid())
            and member.status = ''active''
            and member.role in (''owner'', ''professional'')
        )'
      )
    ) as policies(table_name, policy_name, membership_predicate)
  loop
    if not exists (
      select 1
      from pg_catalog.pg_policies existing_policy
      where existing_policy.schemaname = 'public'
        and existing_policy.tablename = policy_row.table_name
        and existing_policy.policyname = policy_row.policy_name
    ) then
      execute pg_catalog.format(
        'create policy %I on public.%I as restrictive for all to authenticated using (%s) with check (%s)',
        policy_row.policy_name,
        policy_row.table_name,
        policy_row.membership_predicate,
        policy_row.membership_predicate
      );
    end if;
  end loop;
end;
$$;
