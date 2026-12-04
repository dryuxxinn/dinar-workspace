-- 0023:
-- 1. Ensure task_status_history CHECK constraints allow 'management_review'
-- 2. Add tasks.submitted_for_review_at so deadline tracks first draft delivery
-- 3. Allow Head of Media to decide (management_review, approve, complete) from 'revision'

-- ============================================================================
-- 1. Fix task_status_history CHECK constraints for 'management_review'
-- ============================================================================
DO $$
DECLARE
  v_constraint RECORD;
BEGIN
  FOR v_constraint IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.task_status_history'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%from_status%'
        OR pg_get_constraintdef(oid) ILIKE '%to_status%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.task_status_history DROP CONSTRAINT IF EXISTS %I', v_constraint.conname);
  END LOOP;
END;
$$;

ALTER TABLE public.task_status_history
  ADD CONSTRAINT task_status_history_from_status_check
  CHECK (
    from_status IS NULL OR from_status IN (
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

ALTER TABLE public.task_status_history
  ADD CONSTRAINT task_status_history_to_status_check
  CHECK (
    to_status IN (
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

-- ============================================================================
-- 2. Add tasks.submitted_for_review_at + backfill from task_status_history
-- ============================================================================
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS submitted_for_review_at TIMESTAMPTZ NULL;

UPDATE public.tasks t
SET submitted_for_review_at = sub.first_submitted_at
FROM (
  SELECT task_id, MIN(created_at) AS first_submitted_at
  FROM public.task_status_history
  WHERE to_status = 'in_review'
  GROUP BY task_id
) sub
WHERE t.id = sub.task_id
  AND t.submitted_for_review_at IS NULL;

-- ============================================================================
-- 3. Update transition_task_workflow RPC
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
    IF v_task.status NOT IN ('in_review', 'revision') THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in_review or revision to forward to management_review.' USING ERRCODE = 'P0001';
    END IF;
    v_next_status := 'management_review';
    v_action_log := 'management_review_requested';

  ELSIF p_action = 'approve' THEN
    IF v_role <> 'head_of_media' THEN
      RAISE EXCEPTION 'FORBIDDEN: Only Head of Media can approve tasks.' USING ERRCODE = '42501';
    END IF;
    IF v_task.status NOT IN ('in_review', 'management_review', 'revision') THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in_review, management_review, or revision to approve.' USING ERRCODE = 'P0001';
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
    IF v_task.status NOT IN ('in_review', 'management_review', 'revision', 'approved', 'ready_to_publish') THEN
      RAISE EXCEPTION 'WORKFLOW_CONFLICT: Task must be in review, management review, revision, approved, or ready_to_publish to complete.' USING ERRCODE = 'P0001';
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

  -- Update task status (+ completion & first draft submission metadata)
  UPDATE public.tasks
  SET
    status = v_next_status,
    submitted_for_review_at = CASE
      WHEN p_action IN ('submit_review', 'resubmit') THEN COALESCE(submitted_for_review_at, NOW())
      WHEN p_action = 'reopen' THEN NULL
      ELSE submitted_for_review_at
    END,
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
  ELSIF p_action = 'complete' AND v_prev_status IN ('in_review', 'management_review', 'revision') THEN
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
