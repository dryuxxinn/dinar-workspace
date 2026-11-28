-- 0015: Task comments, private storage files metadata & bucket, and notification preferences

-- ============================================================================
-- 1. Task Comments (scoped discussion thread per task)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.task_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  body TEXT NOT NULL CHECK (length(trim(body)) > 0 AND length(body) <= 4000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_task_comments_task_created
  ON public.task_comments (task_id, created_at ASC);

DROP TRIGGER IF EXISTS trg_task_comments_updated_at ON public.task_comments;
CREATE TRIGGER trg_task_comments_updated_at
  BEFORE UPDATE ON public.task_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 2. Storage Files Metadata + Private Bucket (task-assets)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.storage_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  bucket_id VARCHAR(100) NOT NULL DEFAULT 'task-assets',
  file_path TEXT NOT NULL UNIQUE,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(150) NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_storage_files_task_created
  ON public.storage_files (task_id, created_at DESC);

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('task-assets', 'task-assets', false, 10485760)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 3. Notification Preferences (per-user external email settings)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  email_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  email_on_assigned BOOLEAN NOT NULL DEFAULT TRUE,
  email_on_qc BOOLEAN NOT NULL DEFAULT TRUE,
  email_on_deadline BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_notification_preferences_updated_at ON public.notification_preferences;
CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 4. Row Level Security Policies
-- ============================================================================
ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

-- task_comments
DROP POLICY IF EXISTS task_comments_select_scoped ON public.task_comments;
CREATE POLICY task_comments_select_scoped
  ON public.task_comments FOR SELECT
  TO authenticated
  USING (public.is_head_of_media() OR public.is_assigned_to_task(task_id));

DROP POLICY IF EXISTS task_comments_insert_scoped ON public.task_comments;
CREATE POLICY task_comments_insert_scoped
  ON public.task_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.is_head_of_media() OR public.is_assigned_to_task(task_id))
    AND user_id = auth.uid()
  );

DROP POLICY IF EXISTS task_comments_delete_owner_or_head ON public.task_comments;
CREATE POLICY task_comments_delete_owner_or_head
  ON public.task_comments FOR DELETE
  TO authenticated
  USING (
    public.is_head_of_media()
    OR (public.is_assigned_to_task(task_id) AND user_id = auth.uid())
  );

-- storage_files
DROP POLICY IF EXISTS storage_files_select_scoped ON public.storage_files;
CREATE POLICY storage_files_select_scoped
  ON public.storage_files FOR SELECT
  TO authenticated
  USING (public.is_head_of_media() OR public.is_assigned_to_task(task_id));

DROP POLICY IF EXISTS storage_files_insert_scoped ON public.storage_files;
CREATE POLICY storage_files_insert_scoped
  ON public.storage_files FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.is_head_of_media() OR public.is_assigned_to_task(task_id))
    AND uploaded_by = auth.uid()
  );

DROP POLICY IF EXISTS storage_files_delete_owner_or_head ON public.storage_files;
CREATE POLICY storage_files_delete_owner_or_head
  ON public.storage_files FOR DELETE
  TO authenticated
  USING (
    public.is_head_of_media()
    OR (public.is_assigned_to_task(task_id) AND uploaded_by = auth.uid())
  );

-- Supabase Storage object policies for private bucket `task-assets`
-- Objects are stored under `<task_id>/<uuid>-<filename>`
DROP POLICY IF EXISTS task_assets_objects_select ON storage.objects;
CREATE POLICY task_assets_objects_select
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'task-assets'
    AND (
      public.is_head_of_media()
      OR (
        (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
        AND public.is_assigned_to_task(((storage.foldername(name))[1])::uuid)
      )
    )
  );

DROP POLICY IF EXISTS task_assets_objects_insert ON storage.objects;
CREATE POLICY task_assets_objects_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'task-assets'
    AND (
      public.is_head_of_media()
      OR (
        (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
        AND public.is_assigned_to_task(((storage.foldername(name))[1])::uuid)
      )
    )
  );

DROP POLICY IF EXISTS task_assets_objects_delete ON storage.objects;
CREATE POLICY task_assets_objects_delete
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'task-assets'
    AND (
      public.is_head_of_media()
      OR owner = auth.uid()
    )
  );

-- notification_preferences
DROP POLICY IF EXISTS notification_preferences_select_own ON public.notification_preferences;
CREATE POLICY notification_preferences_select_own
  ON public.notification_preferences FOR SELECT
  TO authenticated
  USING (public.is_active_user() AND user_id = auth.uid());

DROP POLICY IF EXISTS notification_preferences_insert_own ON public.notification_preferences;
CREATE POLICY notification_preferences_insert_own
  ON public.notification_preferences FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_user() AND user_id = auth.uid());

DROP POLICY IF EXISTS notification_preferences_update_own ON public.notification_preferences;
CREATE POLICY notification_preferences_update_own
  ON public.notification_preferences FOR UPDATE
  TO authenticated
  USING (public.is_active_user() AND user_id = auth.uid())
  WITH CHECK (public.is_active_user() AND user_id = auth.uid());

-- Enable Realtime on task_comments
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.task_comments;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END;
$$;
