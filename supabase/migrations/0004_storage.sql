-- treyy / Zotion: private media bucket replacing EdgeStore.
--
-- Objects live at `<user_id>/<uuid>-<filename>`. The bucket is private; the app
-- stores a one-year signed URL in the page, so a published page still renders
-- its images while the object itself is not publicly listable.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  10485760,
  array['image/*', 'video/*', 'audio/*', 'application/pdf', 'text/plain']
)
on conflict (id) do nothing;

-- Only the owner's folder is reachable, for every operation.
drop policy if exists documents_objects_read on storage.objects;
create policy documents_objects_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists documents_objects_insert on storage.objects;
create policy documents_objects_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists documents_objects_update on storage.objects;
create policy documents_objects_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists documents_objects_delete on storage.objects;
create policy documents_objects_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
