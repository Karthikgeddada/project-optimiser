-- Private storage bucket for uploaded documents (resumes + job descriptions).
-- Paths are user-scoped: jobs/{user_id}/{uuid}.ext and resumes/{user_id}/{uuid}.ext.

insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

-- Users may access only their own prefix (defense-in-depth; the backend uses
-- the service role, which bypasses these policies).
create policy "documents_owner_all" on storage.objects
  for all
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[2] = auth.uid()::text
  )
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[2] = auth.uid()::text
  );
