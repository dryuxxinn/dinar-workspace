-- 0021: Add read-only 'marketing' monitoring role + 'workspace_assets' Drive link repository

-- ============================================================================
-- 1. Expand profiles.role CHECK constraint to include 'marketing'
-- ============================================================================
DO $$
DECLARE
  v_constraint RECORD;
BEGIN
  FOR v_constraint IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS %I', v_constraint.conname);
  END LOOP;
END;
$$;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('head_of_media', 'creative', 'marketing'));

-- ============================================================================
-- 2. Marketing read-only helper & updated read-visibility helpers
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_marketing()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'marketing', FALSE);
$$;

-- Marketing ALWAYS has full read-only visibility across all tasks, regardless of workspace toggle
CREATE OR REPLACE FUNCTION public.can_view_task(p_task_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_head_of_media()
    OR public.is_marketing()
    OR public.is_assigned_to_task(p_task_id)
    OR (
      public.is_active_user()
      AND public.is_cross_team_task_visibility_enabled()
    );
$$;

-- Marketing ALWAYS has full read-only visibility across all projects & campaigns
CREATE OR REPLACE FUNCTION public.has_project_access(p_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_head_of_media()
    OR public.is_marketing()
    OR (
      public.is_active_user()
      AND public.is_cross_team_task_visibility_enabled()
    )
    OR EXISTS (
      SELECT 1
      FROM public.tasks t
      JOIN public.task_assignments ta ON ta.task_id = t.id
      JOIN public.profiles p ON p.id = ta.user_id
      WHERE t.project_id = p_project_id
        AND t.archived_at IS NULL
        AND ta.user_id = auth.uid()
        AND p.is_active = TRUE
    );
$$;

REVOKE ALL ON FUNCTION public.is_marketing() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_view_task(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_project_access(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_marketing() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_task(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_project_access(UUID) TO authenticated;

-- Allow Marketing to monitor full activity logs in read-only mode
DROP POLICY IF EXISTS activity_logs_select_scoped ON public.activity_logs;
CREATE POLICY activity_logs_select_scoped
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (
    public.is_head_of_media()
    OR public.is_marketing()
    OR (
      public.is_active_user() AND (
        user_id = auth.uid()
        OR (entity_type = 'task' AND public.can_view_task(entity_id))
        OR (entity_type = 'project' AND public.has_project_access(entity_id))
      )
    )
  );

-- Prevent assigning a 'marketing' user as a task PIC even at DB level
CREATE OR REPLACE FUNCTION public.prevent_marketing_task_assignment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target_role VARCHAR(30);
BEGIN
  SELECT role INTO v_target_role
  FROM public.profiles
  WHERE id = NEW.user_id
  LIMIT 1;

  IF v_target_role = 'marketing' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Marketing users are read-only monitors and cannot be assigned as task PIC.'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_task_assignments_prevent_marketing ON public.task_assignments;
CREATE TRIGGER trg_task_assignments_prevent_marketing
  BEFORE INSERT OR UPDATE ON public.task_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_marketing_task_assignment();

-- Update create_task_with_assignments to strictly block 'marketing' role
CREATE OR REPLACE FUNCTION public.create_task_with_assignments(
  p_project_id UUID DEFAULT NULL,
  p_title VARCHAR(200) DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_priority VARCHAR(20) DEFAULT 'medium',
  p_start_date DATE DEFAULT NULL,
  p_due_date TIMESTAMPTZ DEFAULT NULL,
  p_publish_at TIMESTAMPTZ DEFAULT NULL,
  p_assignee_ids UUID[] DEFAULT NULL,
  p_primary_assignee_id UUID DEFAULT NULL,
  p_custom_project_label VARCHAR(150) DEFAULT NULL
)
RETURNS public.tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_is_head BOOLEAN;
  v_actor_name VARCHAR(150);
  v_clean_title VARCHAR(200);
  v_project_name VARCHAR(200);
  v_custom_label VARCHAR(150);
  v_context_label TEXT;
  v_effective_assignees UUID[];
  v_effective_primary UUID;
  v_task public.tasks;
  v_uid UUID;
  v_head RECORD;
BEGIN
  IF v_actor IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'FORBIDDEN: Active workspace account required to create tasks.' USING ERRCODE = '42501';
  END IF;

  IF public.is_marketing() THEN
    RAISE EXCEPTION 'FORBIDDEN: Marketing role is read-only and cannot create tasks.' USING ERRCODE = '42501';
  END IF;

  v_clean_title := btrim(COALESCE(p_title, ''));
  IF length(v_clean_title) < 3 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Task title must be at least 3 characters.' USING ERRCODE = '22023';
  END IF;

  v_is_head := public.is_head_of_media();

  SELECT full_name INTO v_actor_name
  FROM public.profiles
  WHERE id = v_actor
  LIMIT 1;

  IF p_project_id IS NOT NULL THEN
    SELECT name INTO v_project_name
    FROM public.projects
    WHERE id = p_project_id AND archived_at IS NULL
    LIMIT 1;

    IF v_project_name IS NULL THEN
      RAISE EXCEPTION 'NOT_FOUND: Project not found or archived.' USING ERRCODE = 'P0002';
    END IF;

    v_custom_label := NULL;
    v_context_label := v_project_name;
  ELSE
    v_custom_label := NULLIF(btrim(COALESCE(p_custom_project_label, '')), '');
    v_context_label := CASE
      WHEN v_custom_label IS NOT NULL THEN 'Request · ' || v_custom_label
      ELSE 'Request'
    END;
  END IF;

  IF v_is_head THEN
    IF p_primary_assignee_id IS NOT NULL AND (
      p_assignee_ids IS NULL OR NOT (p_primary_assignee_id = ANY (p_assignee_ids))
    ) THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: primary_assignee_id must be included in assignee_ids.' USING ERRCODE = '22023';
    END IF;
    v_effective_assignees := p_assignee_ids;
    v_effective_primary := p_primary_assignee_id;
  ELSE
    v_effective_assignees := ARRAY[v_actor];
    v_effective_primary := v_actor;
  END IF;

  INSERT INTO public.tasks (
    project_id,
    custom_project_label,
    title,
    description,
    status,
    priority,
    start_date,
    due_date,
    publish_at,
    created_by
  )
  VALUES (
    p_project_id,
    v_custom_label,
    v_clean_title,
    p_description,
    'brief',
    COALESCE(p_priority, 'medium'),
    p_start_date,
    p_due_date,
    p_publish_at,
    v_actor
  )
  RETURNING * INTO v_task;

  INSERT INTO public.task_status_history (
    task_id,
    from_status,
    to_status,
    changed_by,
    note
  )
  VALUES (
    v_task.id,
    NULL,
    'brief',
    v_actor,
    CASE
      WHEN v_is_head THEN 'Task created'
      ELSE 'Task created by creative member'
    END
  );

  INSERT INTO public.activity_logs (
    user_id,
    entity_type,
    entity_id,
    action,
    details
  )
  VALUES (
    v_actor,
    'task',
    v_task.id,
    'task_created',
    jsonb_build_object(
      'project_id', p_project_id,
      'is_request', (p_project_id IS NULL),
      'custom_project_label', v_custom_label,
      'title', v_clean_title,
      'priority', COALESCE(p_priority, 'medium')
    )
  );

  IF v_effective_assignees IS NOT NULL THEN
    FOREACH v_uid IN ARRAY v_effective_assignees LOOP
      INSERT INTO public.task_assignments (
        task_id,
        user_id,
        is_primary,
        assigned_by
      )
      VALUES (
        v_task.id,
        v_uid,
        (v_effective_primary IS NOT NULL AND v_uid = v_effective_primary),
        v_actor
      )
      ON CONFLICT (task_id, user_id) DO NOTHING;

      IF v_is_head AND v_uid <> v_actor THEN
        INSERT INTO public.notifications (
          user_id,
          title,
          message,
          type,
          reference_type,
          reference_id
        )
        VALUES (
          v_uid,
          'Tugas baru ditugaskan',
          format('Anda ditugaskan pada tugas "%s" (%s).', v_clean_title, v_context_label),
          'task_assigned',
          'task',
          v_task.id
        );
      END IF;
    END LOOP;
  END IF;

  IF NOT v_is_head THEN
    FOR v_head IN
      SELECT id
      FROM public.profiles
      WHERE role = 'head_of_media'
        AND is_active = TRUE
        AND id <> v_actor
    LOOP
      INSERT INTO public.notifications (
        user_id,
        title,
        message,
        type,
        reference_type,
        reference_id
      )
      VALUES (
        v_head.id,
        'Tugas baru dibuat anggota tim',
        format(
          '%s menambahkan tugas "%s" (%s).',
          COALESCE(v_actor_name, 'Anggota tim'),
          v_clean_title,
          v_context_label
        ),
        'task_assigned',
        'task',
        v_task.id
      );
    END LOOP;
  END IF;

  RETURN v_task;
END;
$$;

-- Update sidebar shell counts so Marketing sees total active tasks workspace-wide
CREATE OR REPLACE FUNCTION public.get_workspace_shell_counts()
RETURNS TABLE (
  active_tasks BIGINT,
  pending_approvals BIGINT,
  unread_notifications BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_role VARCHAR(30);
  v_open_visibility BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN
    RETURN QUERY SELECT 0::BIGINT, 0::BIGINT, 0::BIGINT;
    RETURN;
  END IF;

  v_role := public.current_user_role();
  IF v_role IS NULL THEN
    RETURN QUERY SELECT 0::BIGINT, 0::BIGINT, 0::BIGINT;
    RETURN;
  END IF;

  IF v_role = 'head_of_media' THEN
    RETURN QUERY
    SELECT
      (
        SELECT COUNT(*)
        FROM public.tasks t
        WHERE t.archived_at IS NULL
          AND t.status NOT IN ('completed', 'cancelled')
      )::BIGINT AS active_tasks,
      (
        SELECT COUNT(*)
        FROM public.tasks t
        WHERE t.archived_at IS NULL
          AND t.status = 'in_review'
      )::BIGINT AS pending_approvals,
      (
        SELECT COUNT(*)
        FROM public.notifications n
        WHERE n.user_id = v_uid
          AND n.is_read = FALSE
      )::BIGINT AS unread_notifications;
  ELSIF v_role = 'marketing' THEN
    RETURN QUERY
    SELECT
      (
        SELECT COUNT(*)
        FROM public.tasks t
        WHERE t.archived_at IS NULL
          AND t.status NOT IN ('completed', 'cancelled')
      )::BIGINT AS active_tasks,
      0::BIGINT AS pending_approvals,
      (
        SELECT COUNT(*)
        FROM public.notifications n
        WHERE n.user_id = v_uid
          AND n.is_read = FALSE
      )::BIGINT AS unread_notifications;
  ELSE
    v_open_visibility := public.is_cross_team_task_visibility_enabled();

    IF v_open_visibility THEN
      RETURN QUERY
      SELECT
        (
          SELECT COUNT(*)
          FROM public.tasks t
          WHERE t.archived_at IS NULL
            AND t.status NOT IN ('completed', 'cancelled')
        )::BIGINT AS active_tasks,
        0::BIGINT AS pending_approvals,
        (
          SELECT COUNT(*)
          FROM public.notifications n
          WHERE n.user_id = v_uid
            AND n.is_read = FALSE
        )::BIGINT AS unread_notifications;
    ELSE
      RETURN QUERY
      SELECT
        (
          SELECT COUNT(DISTINCT t.id)
          FROM public.tasks t
          JOIN public.task_assignments ta ON ta.task_id = t.id
          WHERE t.archived_at IS NULL
            AND t.status NOT IN ('completed', 'cancelled')
            AND ta.user_id = v_uid
        )::BIGINT AS active_tasks,
        0::BIGINT AS pending_approvals,
        (
          SELECT COUNT(*)
          FROM public.notifications n
          WHERE n.user_id = v_uid
            AND n.is_read = FALSE
        )::BIGINT AS unread_notifications;
    END IF;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.get_workspace_shell_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_workspace_shell_counts() TO authenticated;

-- ============================================================================
-- 3. Workspace Assets table (Google Drive links library, writable by anyone except Marketing)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.workspace_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Umum',
  drive_url TEXT NOT NULL CHECK (drive_url ~* '^https?://'),
  description TEXT NULL,
  project_id UUID NULL REFERENCES public.projects(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workspace_assets_created_at
  ON public.workspace_assets (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_workspace_assets_category
  ON public.workspace_assets (category);

CREATE INDEX IF NOT EXISTS idx_workspace_assets_project_id
  ON public.workspace_assets (project_id);

DROP TRIGGER IF EXISTS trg_workspace_assets_updated_at ON public.workspace_assets;
CREATE TRIGGER trg_workspace_assets_updated_at
  BEFORE UPDATE ON public.workspace_assets
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.workspace_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS workspace_assets_select_active ON public.workspace_assets;
CREATE POLICY workspace_assets_select_active
  ON public.workspace_assets FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS workspace_assets_insert_non_marketing ON public.workspace_assets;
CREATE POLICY workspace_assets_insert_non_marketing
  ON public.workspace_assets FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_active_user()
    AND NOT public.is_marketing()
    AND created_by = auth.uid()
  );

DROP POLICY IF EXISTS workspace_assets_update_owner_or_head ON public.workspace_assets;
CREATE POLICY workspace_assets_update_owner_or_head
  ON public.workspace_assets FOR UPDATE
  TO authenticated
  USING (
    public.is_active_user()
    AND NOT public.is_marketing()
    AND (public.is_head_of_media() OR created_by = auth.uid())
  )
  WITH CHECK (
    public.is_active_user()
    AND NOT public.is_marketing()
    AND (public.is_head_of_media() OR created_by = auth.uid())
  );

DROP POLICY IF EXISTS workspace_assets_delete_owner_or_head ON public.workspace_assets;
CREATE POLICY workspace_assets_delete_owner_or_head
  ON public.workspace_assets FOR DELETE
  TO authenticated
  USING (
    public.is_active_user()
    AND NOT public.is_marketing()
    AND (public.is_head_of_media() OR created_by = auth.uid())
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.workspace_assets;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END;
$$;
