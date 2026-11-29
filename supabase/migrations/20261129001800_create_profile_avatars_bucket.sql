-- 0018: Public profile avatars bucket with strict per-user folder RLS

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-avatars',
  'profile-avatars',
  true,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS profile_avatars_objects_select ON storage.objects;
CREATE POLICY profile_avatars_objects_select
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'profile-avatars');

DROP POLICY IF EXISTS profile_avatars_objects_insert ON storage.objects;
CREATE POLICY profile_avatars_objects_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'profile-avatars'
    AND public.is_active_user()
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_head_of_media()
    )
  );

DROP POLICY IF EXISTS profile_avatars_objects_update ON storage.objects;
CREATE POLICY profile_avatars_objects_update
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND public.is_active_user()
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_head_of_media()
    )
  )
  WITH CHECK (
    bucket_id = 'profile-avatars'
    AND public.is_active_user()
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_head_of_media()
    )
  );

DROP POLICY IF EXISTS profile_avatars_objects_delete ON storage.objects;
CREATE POLICY profile_avatars_objects_delete
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND public.is_active_user()
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_head_of_media()
    )
  );
