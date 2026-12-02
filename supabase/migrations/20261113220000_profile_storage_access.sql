grant select, insert, update on public.profile to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profile'
      and policyname = 'nutria_profile_insert_self'
  ) then
    create policy nutria_profile_insert_self on public.profile
      for insert to authenticated
      with check (id = (select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profile'
      and policyname = 'nutria_profile_update_self'
  ) then
    create policy nutria_profile_update_self on public.profile
      for update to authenticated
      using (id = (select auth.uid()))
      with check (id = (select auth.uid()));
  end if;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'nutria-avatars',
  'nutria-avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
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
        bucket_id = 'nutria-avatars'
        and (storage.foldername(name))[1] = (select auth.uid())::text
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'nutria_avatar_delete_own'
  ) then
    create policy nutria_avatar_delete_own on storage.objects
      for delete to authenticated using (
        bucket_id = 'nutria-avatars'
        and (storage.foldername(name))[1] = (select auth.uid())::text
      );
  end if;
end;
$$;
