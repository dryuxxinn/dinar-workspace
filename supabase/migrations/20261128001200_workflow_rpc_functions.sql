-- 0012: Atomic PostgreSQL RPC functions for workflow transitions, task creation, and primary PIC updates

CREATE OR REPLACE FUNCTION public.create_task_with_assignments(
  p_project_id UUID,
  p_title VARCHAR(200),
  p_description TEXT DEFAULT NULL,
  p_priority VARCHAR(20) DEFAULT 'medium',
  p_start_date DATE DEFAULT NULL,
  p_due_date TIMESTAMPTZ DEFAULT NULL,
  p_publish_at TIMESTAMPTZ DEFAULT NULL,
  p_assignee_ids UUID[] DEFAULT NULL,
  p_primary_assignee_id UUID DEFAULT NULL
)
RETURNS public.tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_task public.tasks;
  v_uid UUID;
BEGIN
  IF v_actor IS NULL OR NOT public.is_head_of_media() THEN
    RAISE EXCEPTION 'FORBIDDEN: Only Head of Media can create tasks.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.projects WHERE id = p_project_id AND archived_at IS NULL
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND: Project not found or archived.' USING ERRCODE = 'P0002';
  END IF;

  IF p_primary_assignee_id IS NOT NULL AND (
    p_assignee_ids IS NULL OR NOT (p_primary_assignee_id = ANY (p_assignee_ids))
  ) THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: primary_assignee_id must be included in assignee_ids.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.tasks (
    project_id,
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
    p_title,
    p_description,
    'brief',
    p_priority,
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
  VALUES (v_task.id, NULL, 'brief', v_actor, 'Task created');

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
      'title', p_title,
      'priority', p_priority
    )
  );

  IF p_assignee_ids IS NOT NULL THEN
    FOREACH v_uid IN ARRAY p_assignee_ids LOOP
      INSERT INTO public.task_assignments (
        task_id,
        user_id,
        is_primary,
        assigned_by
      )
      VALUES (
        v_task.id,
        v_uid,
        (p_primary_assignee_id IS NOT NULL AND v_uid = p_primary_assignee_id),
        v_actor
      )
      ON CONFLICT (task_id, user_id) DO NOTHING;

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
        format('Anda ditugaskan pada tugas "%s".', p_title),
        'task_assigned',
        'task',
        v_task.id
      );
    END LOOP;
  END IF;

  RETURN v_task;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_primary_task_assignee(
  p_task_id UUID,
  p_user_id UUID
)
RETURNS SETOF public.task_assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := auth.uid();
BEGIN
  IF v_actor IS NULL OR NOT public.is_head_of_media() THEN
    RAISE EXCEPTION 'FORBIDDEN: Only Head of Media can manage primary PIC.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.task_assignments WHERE task_id = p_task_id AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND: Target user is not assigned to this task.' USING ERRCODE = 'P0002';
  END IF;

  -- Lock assignments for this task to preserve partial unique index atomically
  PERFORM 1 FROM public.task_assignments WHERE task_id = p_task_id FOR UPDATE;

  UPDATE public.task_assignments
  SET is_primary = FALSE
  WHERE task_id = p_task_id AND is_primary = TRUE;

  UPDATE public.task_assignments
  SET is_primary = TRUE
  WHERE task_id = p_task_id AND user_id = p_user_id;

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
    p_task_id,
    'task_assigned',
    jsonb_build_object('primary_assignee_id', p_user_id)
  );

  RETURN QUERY
  SELECT * FROM public.task_assignments
  WHERE task_id = p_task_id
  ORDER BY is_primary DESC, assigned_at ASC;
END;
$$;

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
  v_url TEXT;
  v_recipient UUID;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required.' USING ERRCODE = '42501';
  END IF;

  v_role := public.current_user_role();
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN: Inactive or missing profile.' USING ERRCODE = '42501';
  END IF;

  -- Row-level lock prevents concurrent race conditions (e.g., double approval)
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
    IF v_task.status <> 'in_review' THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in_review to request revision.' USING ERRCODE = 'P0001';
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

  ELSIF p_action = 'approve' THEN
    IF v_role <> 'head_of_media' THEN
      RAISE EXCEPTION 'FORBIDDEN: Only Head of Media can approve tasks.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status <> 'in_review' THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in_review to approve.' USING ERRCODE = 'P0001';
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
    IF v_task.status <> 'ready_to_publish' THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be ready_to_publish to complete.' USING ERRCODE = 'P0001';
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

  ELSE
    RAISE EXCEPTION 'VALIDATION_ERROR: Unsupported workflow action.' USING ERRCODE = '22023';
  END IF;

  -- Optional resources attached during submit_review / resubmit
  IF p_action IN ('submit_review', 'resubmit') AND p_resource_urls IS NOT NULL THEN
    FOREACH v_url IN ARRAY p_resource_urls LOOP
      IF length(trim(v_url)) > 0 THEN
        INSERT INTO public.task_resources (task_id, name, url, resource_type, added_by)
        VALUES (
          p_task_id,
          'Hasil Produksi QC',
          trim(v_url),
          CASE WHEN trim(v_url) ~* 'drive\.google\.com' THEN 'google_drive' ELSE 'external_link' END,
          v_actor
        );
      END IF;
    END LOOP;
  END IF;

  -- Update task status (+ completion metadata)
  UPDATE public.tasks
  SET
    status = v_next_status,
    completed_at = CASE WHEN v_next_status = 'completed' THEN NOW() ELSE completed_at END,
    publication_url = CASE
      WHEN v_next_status = 'completed' AND p_publication_url IS NOT NULL THEN trim(p_publication_url)
      ELSE publication_url
    END
  WHERE id = p_task_id
  RETURNING * INTO v_task;

  -- Append review decision for revision/approval
  IF p_action = 'request_revision' THEN
    INSERT INTO public.task_reviews (task_id, reviewer_id, decision, feedback)
    VALUES (p_task_id, v_actor, 'revision_requested', trim(p_feedback));
  ELSIF p_action = 'approve' THEN
    INSERT INTO public.task_reviews (task_id, reviewer_id, decision, feedback)
    VALUES (p_task_id, v_actor, 'approved', NULLIF(trim(COALESCE(p_feedback, '')), ''));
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
  ELSIF p_action IN ('request_revision', 'approve', 'complete', 'cancel') THEN
    FOR v_recipient IN
      SELECT user_id FROM public.task_assignments WHERE task_id = p_task_id AND user_id <> v_actor
    LOOP
      INSERT INTO public.notifications (user_id, title, message, type, reference_type, reference_id)
      VALUES (
        v_recipient,
        CASE p_action
          WHEN 'request_revision' THEN 'Revisi diminta'
          WHEN 'approve' THEN 'Materi disetujui'
          WHEN 'complete' THEN 'Tugas selesai dipublikasikan'
          ELSE 'Tugas dibatalkan'
        END,
        CASE p_action
          WHEN 'request_revision' THEN format('Revisi untuk "%s": %s', v_task.title, trim(p_feedback))
          WHEN 'approve' THEN format('Tugas "%s" telah disetujui Head of Media.', v_task.title)
          WHEN 'complete' THEN format('Tugas "%s" ditandai selesai.', v_task.title)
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

REVOKE ALL ON FUNCTION public.create_task_with_assignments(UUID, VARCHAR, TEXT, VARCHAR, DATE, TIMESTAMPTZ, TIMESTAMPTZ, UUID[], UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_primary_task_assignee(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.transition_task_workflow(UUID, TEXT, TEXT, TEXT, TEXT, TEXT[]) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_task_with_assignments(UUID, VARCHAR, TEXT, VARCHAR, DATE, TIMESTAMPTZ, TIMESTAMPTZ, UUID[], UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_primary_task_assignee(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transition_task_workflow(UUID, TEXT, TEXT, TEXT, TEXT, TEXT[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.log_workspace_activity(
  p_entity_type VARCHAR(50),
  p_entity_id UUID,
  p_action VARCHAR(100),
  p_details JSONB DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := auth.uid();
BEGIN
  IF v_actor IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'FORBIDDEN: Active authenticated session required.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.activity_logs (user_id, entity_type, entity_id, action, details)
  VALUES (v_actor, p_entity_type, p_entity_id, p_action, p_details);
END;
$$;

REVOKE ALL ON FUNCTION public.log_workspace_activity(VARCHAR, UUID, VARCHAR, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_workspace_activity(VARCHAR, UUID, VARCHAR, JSONB) TO authenticated;
