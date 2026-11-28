-- 0011: Row Level Security (RLS) policies for all 10 MVP tables + Realtime publication

-- Non-recursive scoped access helpers
CREATE OR REPLACE FUNCTION public.is_assigned_to_task(p_task_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.task_assignments ta
    JOIN public.profiles p ON p.id = ta.user_id
    WHERE ta.task_id = p_task_id
      AND ta.user_id = auth.uid()
      AND p.is_active = TRUE
  );
$$;

-- Scoped project visibility: Head sees all, Creative sees only projects with assigned tasks
CREATE OR REPLACE FUNCTION public.has_project_access(p_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_head_of_media()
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

REVOKE ALL ON FUNCTION public.is_assigned_to_task(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_project_access(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_assigned_to_task(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_project_access(UUID) TO authenticated;

-- Enable RLS on all 10 MVP tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- 1. profiles
CREATE POLICY profiles_select_active_members
  ON public.profiles FOR SELECT
  TO authenticated
  USING (public.is_active_user() AND (is_active = TRUE OR public.is_head_of_media() OR id = auth.uid()));

CREATE POLICY profiles_update_self_or_head
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_active_user() AND (id = auth.uid() OR public.is_head_of_media()))
  WITH CHECK (public.is_active_user() AND (id = auth.uid() OR public.is_head_of_media()));

CREATE POLICY profiles_insert_head_only
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (public.is_head_of_media());

-- 2. projects
CREATE POLICY projects_select_scoped
  ON public.projects FOR SELECT
  TO authenticated
  USING (public.has_project_access(id));

CREATE POLICY projects_insert_head_only
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (public.is_head_of_media());

CREATE POLICY projects_update_head_only
  ON public.projects FOR UPDATE
  TO authenticated
  USING (public.is_head_of_media())
  WITH CHECK (public.is_head_of_media());

-- 3. tasks
CREATE POLICY tasks_select_scoped
  ON public.tasks FOR SELECT
  TO authenticated
  USING (public.is_head_of_media() OR public.is_assigned_to_task(id));

CREATE POLICY tasks_insert_head_only
  ON public.tasks FOR INSERT
  TO authenticated
  WITH CHECK (public.is_head_of_media());

CREATE POLICY tasks_update_head_only
  ON public.tasks FOR UPDATE
  TO authenticated
  USING (public.is_head_of_media())
  WITH CHECK (public.is_head_of_media());

-- 4. task_assignments
CREATE POLICY task_assignments_select_scoped
  ON public.task_assignments FOR SELECT
  TO authenticated
  USING (public.is_head_of_media() OR public.is_assigned_to_task(task_id));

CREATE POLICY task_assignments_insert_head_only
  ON public.task_assignments FOR INSERT
  TO authenticated
  WITH CHECK (public.is_head_of_media());

CREATE POLICY task_assignments_update_head_only
  ON public.task_assignments FOR UPDATE
  TO authenticated
  USING (public.is_head_of_media())
  WITH CHECK (public.is_head_of_media());

CREATE POLICY task_assignments_delete_head_only
  ON public.task_assignments FOR DELETE
  TO authenticated
  USING (public.is_head_of_media());

-- 5. task_reviews (append-only; inserts strictly head_of_media)
CREATE POLICY task_reviews_select_scoped
  ON public.task_reviews FOR SELECT
  TO authenticated
  USING (public.is_head_of_media() OR public.is_assigned_to_task(task_id));

CREATE POLICY task_reviews_insert_head_only
  ON public.task_reviews FOR INSERT
  TO authenticated
  WITH CHECK (public.is_head_of_media() AND reviewer_id = auth.uid());

-- 6. task_status_history (append-only via atomic RPC; read follows task scope)
CREATE POLICY task_status_history_select_scoped
  ON public.task_status_history FOR SELECT
  TO authenticated
  USING (public.is_head_of_media() OR public.is_assigned_to_task(task_id));

-- 7. task_resources
CREATE POLICY task_resources_select_scoped
  ON public.task_resources FOR SELECT
  TO authenticated
  USING (public.is_head_of_media() OR public.is_assigned_to_task(task_id));

CREATE POLICY task_resources_insert_scoped
  ON public.task_resources FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.is_head_of_media() OR public.is_assigned_to_task(task_id))
    AND added_by = auth.uid()
  );

CREATE POLICY task_resources_delete_owner_or_head
  ON public.task_resources FOR DELETE
  TO authenticated
  USING (
    public.is_head_of_media()
    OR (public.is_assigned_to_task(task_id) AND added_by = auth.uid())
  );

-- 8. task_checklists
CREATE POLICY task_checklists_select_scoped
  ON public.task_checklists FOR SELECT
  TO authenticated
  USING (public.is_head_of_media() OR public.is_assigned_to_task(task_id));

CREATE POLICY task_checklists_insert_scoped
  ON public.task_checklists FOR INSERT
  TO authenticated
  WITH CHECK (public.is_head_of_media() OR public.is_assigned_to_task(task_id));

CREATE POLICY task_checklists_update_scoped
  ON public.task_checklists FOR UPDATE
  TO authenticated
  USING (public.is_head_of_media() OR public.is_assigned_to_task(task_id))
  WITH CHECK (public.is_head_of_media() OR public.is_assigned_to_task(task_id));

CREATE POLICY task_checklists_delete_scoped
  ON public.task_checklists FOR DELETE
  TO authenticated
  USING (public.is_head_of_media() OR public.is_assigned_to_task(task_id));

-- 9. activity_logs (append-only; read scoped)
CREATE POLICY activity_logs_select_scoped
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (
    public.is_head_of_media()
    OR (
      public.is_active_user() AND (
        user_id = auth.uid()
        OR (entity_type = 'task' AND public.is_assigned_to_task(entity_id))
        OR (entity_type = 'project' AND public.has_project_access(entity_id))
      )
    )
  );

-- 10. notifications (strictly recipient-only)
CREATE POLICY notifications_select_own
  ON public.notifications FOR SELECT
  TO authenticated
  USING (public.is_active_user() AND user_id = auth.uid());

CREATE POLICY notifications_update_own
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (public.is_active_user() AND user_id = auth.uid())
  WITH CHECK (public.is_active_user() AND user_id = auth.uid());

-- Enable Supabase Realtime on tables that drive live updates
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.task_reviews;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END;
$$;
