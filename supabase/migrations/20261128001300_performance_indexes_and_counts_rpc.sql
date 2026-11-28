-- 0013: Performance partial composite indexes + single-RPC sidebar counts

-- Accelerate hot filtered queries (/approvals, /tasks, /dashboard, /projects)
CREATE INDEX IF NOT EXISTS idx_tasks_active_status_due
  ON public.tasks (status, due_date ASC NULLS LAST, updated_at ASC)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_active_project_status
  ON public.tasks (project_id, status)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, created_at DESC)
  WHERE is_read = FALSE;

-- Single round-trip sidebar counters respecting Head of Media vs scoped Creative visibility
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
END;
$$;

REVOKE ALL ON FUNCTION public.get_workspace_shell_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_workspace_shell_counts() TO authenticated;
