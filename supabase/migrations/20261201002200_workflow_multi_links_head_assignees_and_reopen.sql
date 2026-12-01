-- 0022: Allow Head of Media as task assignee, multi-link workspace assets,
--       creative production resource edit/add/delete, management_review & direct complete workflow,
--       and reopen action for completed/cancelled tasks.

-- ============================================================================
-- 1. Allow active Head of Media and Creative members in task_assignments
--    (still strictly blocking 'marketing' and inactive users)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.validate_creative_assignee()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role VARCHAR(30);
  v_active BOOLEAN;
BEGIN
  SELECT role, is_active
  INTO v_role, v_active
  FROM public.profiles
  WHERE id = NEW.user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Assigned user profile does not exist.'
      USING ERRCODE = '22023';
  END IF;

  IF v_role NOT IN ('creative', 'head_of_media') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Only creative or Head of Media members can be assigned as task PIC.'
      USING ERRCODE = '22023';
  END IF;

  IF NOT v_active THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Inactive user cannot be assigned as task PIC.'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. Add multiple links JSONB column to public.workspace_assets
-- ============================================================================
ALTER TABLE public.workspace_assets
  ADD COLUMN IF NOT EXISTS links JSONB NOT NULL DEFAULT '[]'::jsonb;

UPDATE public.workspace_assets
SET links = jsonb_build_array(
  jsonb_build_object(
    'label', 'Link Drive',
    'url', drive_url
  )
)
WHERE links IS NULL
   OR jsonb_typeof(links) <> 'array'
   OR jsonb_array_length(links) = 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.workspace_assets'::regclass
      AND conname = 'chk_workspace_assets_links_array'
  ) THEN
    ALTER TABLE public.workspace_assets
      ADD CONSTRAINT chk_workspace_assets_links_array
      CHECK (jsonb_typeof(links) = 'array');
  END IF;
END;
$$;

-- ============================================================================
-- 3. Update task_resources RLS so assigned non-marketing PICs can add, edit,
--    and delete their own production/preview links (resource_type <> 'reference'),
--    while Brief References ('reference') remain strictly Head-only.
-- ============================================================================
DROP POLICY IF EXISTS task_resources_insert_head_only ON public.task_resources;
DROP POLICY IF EXISTS task_resources_insert_scoped ON public.task_resources;
CREATE POLICY task_resources_insert_scoped
  ON public.task_resources FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_head_of_media()
    OR (
      public.is_active_user()
      AND NOT public.is_marketing()
      AND public.is_assigned_to_task(task_id)
      AND added_by = auth.uid()
      AND resource_type <> 'reference'
    )
  );

DROP POLICY IF EXISTS task_resources_update_scoped ON public.task_resources;
CREATE POLICY task_resources_update_scoped
  ON public.task_resources FOR UPDATE
  TO authenticated
  USING (
    public.is_head_of_media()
    OR (
      public.is_active_user()
      AND NOT public.is_marketing()
      AND public.is_assigned_to_task(task_id)
      AND added_by = auth.uid()
      AND resource_type <> 'reference'
    )
  )
  WITH CHECK (
    public.is_head_of_media()
    OR (
      public.is_active_user()
      AND NOT public.is_marketing()
      AND public.is_assigned_to_task(task_id)
      AND added_by = auth.uid()
      AND resource_type <> 'reference'
    )
  );

DROP POLICY IF EXISTS task_resources_delete_head_only ON public.task_resources;
DROP POLICY IF EXISTS task_resources_delete_scoped ON public.task_resources;
CREATE POLICY task_resources_delete_scoped
  ON public.task_resources FOR DELETE
  TO authenticated
  USING (
    public.is_head_of_media()
    OR (
      public.is_active_user()
      AND NOT public.is_marketing()
      AND public.is_assigned_to_task(task_id)
      AND added_by = auth.uid()
      AND resource_type <> 'reference'
    )
  );

-- ============================================================================
-- 4. Expand tasks.status and task_reviews.decision constraints to include
--    'management_review' (and 'completed' review decision)
-- ============================================================================
DO $$
DECLARE
  v_constraint RECORD;
BEGIN
  FOR v_constraint IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.tasks'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%in_review%'
  LOOP
    EXECUTE format('ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS %I', v_constraint.conname);
  END LOOP;
END;
$$;

ALTER TABLE public.tasks
  ADD CONSTRAINT tasks_status_check
  CHECK (
    status IN (
      'brief',
      'in_production',
      'in_review',
      'management_review',
      'revision',
      'approved',
      'ready_to_publish',
      'completed',
      'cancelled'
    )
  );

DO $$
DECLARE
  v_constraint RECORD;
BEGIN
  FOR v_constraint IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.task_reviews'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%revision_requested%'
      AND conname <> 'chk_task_reviews_revision_feedback'
  LOOP
    EXECUTE format('ALTER TABLE public.task_reviews DROP CONSTRAINT IF EXISTS %I', v_constraint.conname);
  END LOOP;
END;
$$;

ALTER TABLE public.task_reviews
  ADD CONSTRAINT task_reviews_decision_check
  CHECK (
    decision IN (
      'revision_requested',
      'approved',
      'management_review',
      'completed'
    )
  );

-- ============================================================================
-- 5. Update transition_task_workflow RPC:
--    - Block 'marketing' explicitly
--    - From 'in_review': Head can choose 'approve', 'management_review', 'complete', or 'request_revision'
--    - From 'management_review': Head can choose 'approve', 'complete', 'request_revision', or 'cancel'
--    - From 'completed' or 'cancelled': Head can 'reopen' back to 'in_production'
--    - Support optional custom link labels via "Label|||https://..." in p_resource_urls
-- ============================================================================
CREATE OR REPLACE FUNCTION public.transition_task_workflow(
  p_task_id UUID,
  p_action TEXT,
  p_feedback TEXT DEFAULT NULL,
  p_note TEXT DEFAULT NULL,
  p_publication_url TEXT DEFAULT NULL,
  p_resource_urls TEXT[] DEFAULT NULL
)
RETURNS public.tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_role VARCHAR(30);
  v_is_assigned BOOLEAN;
  v_task public.tasks;
  v_prev_status VARCHAR(40);
  v_next_status VARCHAR(40);
  v_action_log VARCHAR(100);
  v_raw_entry TEXT;
  v_sep_pos INT;
  v_label TEXT;
  v_url TEXT;
  v_idx INT := 0;
  v_total_links INT := 0;
  v_recipient UUID;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required.' USING ERRCODE = '42501';
  END IF;

  v_role := public.current_user_role();
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN: Inactive or missing profile.' USING ERRCODE = '42501';
  END IF;

  IF v_role = 'marketing' THEN
    RAISE EXCEPTION 'FORBIDDEN: Marketing role is read-only and cannot change workflow status.' USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_task
  FROM public.tasks
  WHERE id = p_task_id AND archived_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Task not found.' USING ERRCODE = 'P0002';
  END IF;

  v_prev_status := v_task.status;
  v_is_assigned := public.is_assigned_to_task(p_task_id);

  IF p_action = 'start' THEN
    IF v_role <> 'head_of_media' AND NOT v_is_assigned THEN
      RAISE EXCEPTION 'FORBIDDEN: Only assigned Creative or Head of Media can start production.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status <> 'brief' THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in brief status to start production.' USING ERRCODE = 'P0001';
    END IF;
    v_next_status := 'in_production';
    v_action_log := 'status_changed';

  ELSIF p_action = 'submit_review' THEN
    IF v_role <> 'head_of_media' AND NOT v_is_assigned THEN
      RAISE EXCEPTION 'FORBIDDEN: Only assigned Creative or Head of Media can submit for QC.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status <> 'in_production' THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in_production to submit for QC.' USING ERRCODE = 'P0001';
    END IF;
    v_next_status := 'in_review';
    v_action_log := 'review_submitted';

  ELSIF p_action = 'request_revision' THEN
    IF v_role <> 'head_of_media' THEN
      RAISE EXCEPTION 'FORBIDDEN: Only Head of Media can request revision.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status NOT IN ('in_review', 'management_review') THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in_review or management_review to request revision.' USING ERRCODE = 'P0001';
    END IF;
    IF p_feedback IS NULL OR length(trim(p_feedback)) = 0 THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Revision feedback is required.' USING ERRCODE = '22023';
    END IF;
    v_next_status := 'revision';
    v_action_log := 'revision_requested';

  ELSIF p_action = 'resubmit' THEN
    IF v_role <> 'head_of_media' AND NOT v_is_assigned THEN
      RAISE EXCEPTION 'FORBIDDEN: Only assigned Creative or Head of Media can resubmit.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status <> 'revision' THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in revision status to resubmit.' USING ERRCODE = 'P0001';
    END IF;
    v_next_status := 'in_review';
    v_action_log := 'review_submitted';

  ELSIF p_action = 'management_review' THEN
    IF v_role <> 'head_of_media' THEN
      RAISE EXCEPTION 'FORBIDDEN: Only Head of Media can forward tasks to management review.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status <> 'in_review' THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in_review to forward to management_review.' USING ERRCODE = 'P0001';
    END IF;
    v_next_status := 'management_review';
    v_action_log := 'management_review_requested';

  ELSIF p_action = 'approve' THEN
    IF v_role <> 'head_of_media' THEN
      RAISE EXCEPTION 'FORBIDDEN: Only Head of Media can approve tasks.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status NOT IN ('in_review', 'management_review') THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in_review or management_review to approve.' USING ERRCODE = 'P0001';
    END IF;
    v_next_status := 'approved';
    v_action_log := 'approval_granted';

  ELSIF p_action = 'ready_to_publish' THEN
    IF v_role <> 'head_of_media' THEN
      RAISE EXCEPTION 'FORBIDDEN: Only Head of Media can mark ready to publish.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status <> 'approved' THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be approved before marking ready to publish.' USING ERRCODE = 'P0001';
    END IF;
    v_next_status := 'ready_to_publish';
    v_action_log := 'status_changed';

  ELSIF p_action = 'complete' THEN
    IF v_role <> 'head_of_media' THEN
      RAISE EXCEPTION 'FORBIDDEN: Only Head of Media can complete tasks.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status NOT IN ('in_review', 'management_review', 'approved', 'ready_to_publish') THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in review, management review, approved, or ready_to_publish to complete.' USING ERRCODE = 'P0001';
    END IF;
    v_next_status := 'completed';
    v_action_log := 'task_completed';

  ELSIF p_action = 'cancel' THEN
    IF v_role <> 'head_of_media' THEN
      RAISE EXCEPTION 'FORBIDDEN: Only Head of Media can cancel tasks.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status IN ('completed', 'cancelled') THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Completed or already cancelled tasks cannot be cancelled.' USING ERRCODE = 'P0001';
    END IF;
    v_next_status := 'cancelled';
    v_action_log := 'task_cancelled';

  ELSIF p_action = 'reopen' THEN
    IF v_role <> 'head_of_media' THEN
      RAISE EXCEPTION 'FORBIDDEN: Only Head of Media can reopen tasks.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status NOT IN ('completed', 'cancelled') THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Only completed or cancelled tasks can be reopened.' USING ERRCODE = 'P0001';
    END IF;
    v_next_status := 'in_production';
    v_action_log := 'task_reopened';

  ELSE
    RAISE EXCEPTION 'VALIDATION_ERROR: Unsupported workflow action.' USING ERRCODE = '22023';
  END IF;

  -- Optional production resources attached during submit_review / resubmit
  IF p_action IN ('submit_review', 'resubmit') AND p_resource_urls IS NOT NULL THEN
    v_total_links := COALESCE(array_length(p_resource_urls, 1), 0);
    FOREACH v_raw_entry IN ARRAY p_resource_urls LOOP
      v_raw_entry := trim(COALESCE(v_raw_entry, ''));
      IF length(v_raw_entry) > 0 THEN
        v_idx := v_idx + 1;
        v_sep_pos := position('|||' IN v_raw_entry);
        IF v_sep_pos > 0 THEN
          v_label := left(trim(substring(v_raw_entry FROM 1 FOR v_sep_pos - 1)), 200);
          v_url := trim(substring(v_raw_entry FROM v_sep_pos + 3));
        ELSE
          v_label := '';
          v_url := v_raw_entry;
        END IF;

        IF v_url ~* '^https?://' THEN
          IF length(v_label) < 2 THEN
            v_label := CASE
              WHEN v_total_links > 1 THEN format('Hasil Produksi QC %s', v_idx)
              ELSE 'Hasil Produksi QC'
            END;
          END IF;

          INSERT INTO public.task_resources (task_id, name, url, resource_type, added_by)
          VALUES (
            p_task_id,
            v_label,
            v_url,
            CASE WHEN v_url ~* 'drive\.google\.com' THEN 'google_drive' ELSE 'external_link' END,
            v_actor
          );
        END IF;
      END IF;
    END LOOP;
  END IF;

  -- Update task status (+ completion metadata)
  UPDATE public.tasks
  SET
    status = v_next_status,
    completed_at = CASE
      WHEN v_next_status = 'completed' THEN NOW()
      WHEN p_action = 'reopen' THEN NULL
      ELSE completed_at
    END,
    publication_url = CASE
      WHEN v_next_status = 'completed' AND p_publication_url IS NOT NULL THEN trim(p_publication_url)
      ELSE publication_url
    END
  WHERE id = p_task_id
  RETURNING * INTO v_task;

  -- Append review decision for QC actions
  IF p_action = 'request_revision' THEN
    INSERT INTO public.task_reviews (task_id, reviewer_id, decision, feedback)
    VALUES (p_task_id, v_actor, 'revision_requested', trim(p_feedback));
  ELSIF p_action = 'approve' THEN
    INSERT INTO public.task_reviews (task_id, reviewer_id, decision, feedback)
    VALUES (p_task_id, v_actor, 'approved', NULLIF(trim(COALESCE(p_feedback, '')), ''));
  ELSIF p_action = 'management_review' THEN
    INSERT INTO public.task_reviews (task_id, reviewer_id, decision, feedback)
    VALUES (
      p_task_id,
      v_actor,
      'management_review',
      NULLIF(trim(COALESCE(p_feedback, p_note, '')), '')
    );
  ELSIF p_action = 'complete' AND v_prev_status IN ('in_review', 'management_review') THEN
    INSERT INTO public.task_reviews (task_id, reviewer_id, decision, feedback)
    VALUES (
      p_task_id,
      v_actor,
      'completed',
      NULLIF(trim(COALESCE(p_note, p_feedback, '')), '')
    );
  END IF;

  -- Append structured status history
  INSERT INTO public.task_status_history (task_id, from_status, to_status, changed_by, note)
  VALUES (
    p_task_id,
    v_prev_status,
    v_next_status,
    v_actor,
    COALESCE(NULLIF(trim(COALESCE(p_note, '')), ''), NULLIF(trim(COALESCE(p_feedback, '')), ''))
  );

  -- Append operational activity log
  INSERT INTO public.activity_logs (user_id, entity_type, entity_id, action, details)
  VALUES (
    v_actor,
    'task',
    p_task_id,
    v_action_log,
    jsonb_build_object(
      'action', p_action,
      'from_status', v_prev_status,
      'to_status', v_next_status,
      'note', p_note,
      'feedback', p_feedback,
      'publication_url', p_publication_url
    )
  );

  -- Generate in-app notifications for relevant recipients
  IF p_action IN ('submit_review', 'resubmit') THEN
    FOR v_recipient IN
      SELECT id FROM public.profiles WHERE role = 'head_of_media' AND is_active = TRUE AND id <> v_actor
    LOOP
      INSERT INTO public.notifications (user_id, title, message, type, reference_type, reference_id)
      VALUES (
        v_recipient,
        'Menunggu QC & Approval',
        format('Tugas "%s" siap untuk diperiksa.', v_task.title),
        'submitted_for_qc',
        'task',
        p_task_id
      );
    END LOOP;
  ELSIF p_action IN ('request_revision', 'management_review', 'approve', 'complete', 'cancel', 'reopen') THEN
    FOR v_recipient IN
      SELECT user_id FROM public.task_assignments WHERE task_id = p_task_id AND user_id <> v_actor
    LOOP
      INSERT INTO public.notifications (user_id, title, message, type, reference_type, reference_id)
      VALUES (
        v_recipient,
        CASE p_action
          WHEN 'request_revision' THEN 'Revisi diminta'
          WHEN 'management_review' THEN 'Masuk Review Management'
          WHEN 'approve' THEN 'Materi disetujui'
          WHEN 'complete' THEN 'Tugas selesai'
          WHEN 'reopen' THEN 'Tugas dimulai kembali'
          ELSE 'Tugas dibatalkan'
        END,
        CASE p_action
          WHEN 'request_revision' THEN format('Revisi untuk "%s": %s', v_task.title, trim(p_feedback))
          WHEN 'management_review' THEN format('Tugas "%s" diteruskan ke tahap Review Management.', v_task.title)
          WHEN 'approve' THEN format('Tugas "%s" telah disetujui Head of Media.', v_task.title)
          WHEN 'complete' THEN format('Tugas "%s" ditandai selesai.', v_task.title)
          WHEN 'reopen' THEN format('Tugas "%s" dibuka kembali untuk dikerjakan.', v_task.title)
          ELSE format('Tugas "%s" dibatalkan oleh Head of Media.', v_task.title)
        END,
        p_action,
        'task',
        p_task_id
      );
    END LOOP;
  END IF;

  RETURN v_task;
END;
$$;

REVOKE ALL ON FUNCTION public.transition_task_workflow(UUID, TEXT, TEXT, TEXT, TEXT, TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transition_task_workflow(UUID, TEXT, TEXT, TEXT, TEXT, TEXT[]) TO authenticated;

-- ============================================================================
-- 6. Include management_review in Head of Media pending_approvals count
-- ============================================================================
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
          AND t.status IN ('in_review', 'management_review')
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
