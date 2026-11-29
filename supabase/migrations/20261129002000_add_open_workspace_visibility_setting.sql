-- 0020: Admin-configurable cross-team visibility for tasks, projects, and campaigns (read-only for non-PICs)

ALTER TABLE public.workspace_settings
  ADD COLUMN IF NOT EXISTS allow_cross_team_task_visibility BOOLEAN NOT NULL DEFAULT FALSE;

-- Helper: reads workspace-wide cross-team visibility switch without recursive RLS
CREATE OR REPLACE FUNCTION public.is_cross_team_task_visibility_enabled()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT ws.allow_cross_team_task_visibility
      FROM public.workspace_settings ws
      WHERE ws.id = 'default'
      LIMIT 1
    ),
    FALSE
  );
$$;

-- Helper: unified read access check for a task and its read-only child records
CREATE OR REPLACE FUNCTION public.can_view_task(p_task_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_head_of_media()
    OR public.is_assigned_to_task(p_task_id)
    OR (
      public.is_active_user()
      AND public.is_cross_team_task_visibility_enabled()
    );
$$;

-- Update project read access helper: Head sees all, active users see all when open visibility is enabled,
-- otherwise scoped to projects that contain tasks assigned to the user
CREATE OR REPLACE FUNCTION public.has_project_access(p_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_head_of_media()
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

REVOKE ALL ON FUNCTION public.is_cross_team_task_visibility_enabled() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_view_task(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_project_access(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_cross_team_task_visibility_enabled() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_task(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_project_access(UUID) TO authenticated;

-- Update SELECT policies only (all INSERT/UPDATE/DELETE policies stay strictly scoped to PIC / Head of Media)
DROP POLICY IF EXISTS tasks_select_scoped ON public.tasks;
CREATE POLICY tasks_select_scoped
  ON public.tasks FOR SELECT
  TO authenticated
  USING (public.can_view_task(id));

DROP POLICY IF EXISTS task_assignments_select_scoped ON public.task_assignments;
CREATE POLICY task_assignments_select_scoped
  ON public.task_assignments FOR SELECT
  TO authenticated
  USING (public.can_view_task(task_id));

DROP POLICY IF EXISTS task_reviews_select_scoped ON public.task_reviews;
CREATE POLICY task_reviews_select_scoped
  ON public.task_reviews FOR SELECT
  TO authenticated
  USING (public.can_view_task(task_id));

DROP POLICY IF EXISTS task_status_history_select_scoped ON public.task_status_history;
CREATE POLICY task_status_history_select_scoped
  ON public.task_status_history FOR SELECT
  TO authenticated
  USING (public.can_view_task(task_id));

DROP POLICY IF EXISTS task_resources_select_scoped ON public.task_resources;
CREATE POLICY task_resources_select_scoped
  ON public.task_resources FOR SELECT
  TO authenticated
  USING (public.can_view_task(task_id));

DROP POLICY IF EXISTS task_checklists_select_scoped ON public.task_checklists;
CREATE POLICY task_checklists_select_scoped
  ON public.task_checklists FOR SELECT
  TO authenticated
  USING (public.can_view_task(task_id));

DROP POLICY IF EXISTS activity_logs_select_scoped ON public.activity_logs;
CREATE POLICY activity_logs_select_scoped
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (
    public.is_head_of_media()
    OR (
      public.is_active_user() AND (
        user_id = auth.uid()
        OR (entity_type = 'task' AND public.can_view_task(entity_id))
        OR (entity_type = 'project' AND public.has_project_access(entity_id))
      )
    )
  );

DO $$
BEGIN
  IF to_regclass('public.task_dependencies') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS task_dependencies_select_scoped ON public.task_dependencies';
    EXECUTE '
      CREATE POLICY task_dependencies_select_scoped
        ON public.task_dependencies FOR SELECT
        TO authenticated
        USING (
          public.can_view_task(task_id)
          OR public.can_view_task(depends_on_task_id)
        )
    ';
  END IF;

  IF to_regclass('public.task_comments') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS task_comments_select_scoped ON public.task_comments';
    EXECUTE '
      CREATE POLICY task_comments_select_scoped
        ON public.task_comments FOR SELECT
        TO authenticated
        USING (public.can_view_task(task_id))
    ';
  END IF;
END;
$$;

-- Keep sidebar active task counter aligned with workspace visibility setting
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
