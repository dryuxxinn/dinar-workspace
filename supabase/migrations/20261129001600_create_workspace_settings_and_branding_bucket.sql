-- 0016: Dynamic workspace branding settings & public branding logo storage bucket

CREATE TABLE IF NOT EXISTS public.workspace_settings (
  id VARCHAR(32) PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  workspace_name VARCHAR(120) NOT NULL DEFAULT 'DinarKR',
  workspace_subtitle VARCHAR(120) NOT NULL DEFAULT 'Media Workspace',
  tagline VARCHAR(160) NOT NULL DEFAULT 'One Heart Greater Impact',
  team_hub_label VARCHAR(80) NOT NULL DEFAULT 'Media',
  logo_url TEXT NULL,
  logo_path TEXT NULL,
  updated_by UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.workspace_settings (
  id,
  workspace_name,
  workspace_subtitle,
  tagline,
  team_hub_label
)
VALUES (
  'default',
  'DinarKR',
  'Media Workspace',
  'One Heart Greater Impact',
  'Media'
)
ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS trg_workspace_settings_updated_at ON public.workspace_settings;
CREATE TRIGGER trg_workspace_settings_updated_at
  BEFORE UPDATE ON public.workspace_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('workspace-branding', 'workspace-branding', true, 2097152)
ON CONFLICT (id) DO UPDATE
SET public = true, file_size_limit = 2097152;

ALTER TABLE public.workspace_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS workspace_settings_select_public ON public.workspace_settings;
CREATE POLICY workspace_settings_select_public
  ON public.workspace_settings FOR SELECT
  TO anon, authenticated
  USING (id = 'default');

DROP POLICY IF EXISTS workspace_settings_insert_head ON public.workspace_settings;
CREATE POLICY workspace_settings_insert_head
  ON public.workspace_settings FOR INSERT
  TO authenticated
  WITH CHECK (public.is_head_of_media() AND id = 'default');

DROP POLICY IF EXISTS workspace_settings_update_head ON public.workspace_settings;
CREATE POLICY workspace_settings_update_head
  ON public.workspace_settings FOR UPDATE
  TO authenticated
  USING (public.is_head_of_media() AND id = 'default')
  WITH CHECK (public.is_head_of_media() AND id = 'default');

DROP POLICY IF EXISTS workspace_branding_objects_select ON storage.objects;
CREATE POLICY workspace_branding_objects_select
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'workspace-branding');

DROP POLICY IF EXISTS workspace_branding_objects_insert ON storage.objects;
CREATE POLICY workspace_branding_objects_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'workspace-branding'
    AND public.is_head_of_media()
  );

DROP POLICY IF EXISTS workspace_branding_objects_update ON storage.objects;
CREATE POLICY workspace_branding_objects_update
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'workspace-branding'
    AND public.is_head_of_media()
  )
  WITH CHECK (
    bucket_id = 'workspace-branding'
    AND public.is_head_of_media()
  );

DROP POLICY IF EXISTS workspace_branding_objects_delete ON storage.objects;
CREATE POLICY workspace_branding_objects_delete
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'workspace-branding'
    AND public.is_head_of_media()
  );
