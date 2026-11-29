-- 0019: Allow creative members to create tasks (self-assigned primary PIC) and support Request tasks (project_id NULL + optional custom_project_label)

ALTER TABLE public.tasks
  ALTER COLUMN project_id DROP NOT NULL;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS custom_project_label VARCHAR(150) NULL;

-- Drop legacy 9-argument signature so PostgREST has a single unambiguous RPC target
DROP FUNCTION IF EXISTS public.create_task_with_assignments(
  UUID,
  VARCHAR,
  TEXT,
  VARCHAR,
  DATE,
  TIMESTAMPTZ,
  TIMESTAMPTZ,
  UUID[],
  UUID
);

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
    -- Creative members always become primary PIC of tasks they create themselves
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

  -- Notify active Head of Media when a creative member logs a new task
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

REVOKE ALL ON FUNCTION public.create_task_with_assignments(
  UUID,
  VARCHAR,
  TEXT,
  VARCHAR,
  DATE,
  TIMESTAMPTZ,
  TIMESTAMPTZ,
  UUID[],
  UUID,
  VARCHAR
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_task_with_assignments(
  UUID,
  VARCHAR,
  TEXT,
  VARCHAR,
  DATE,
  TIMESTAMPTZ,
  TIMESTAMPTZ,
  UUID[],
  UUID,
  VARCHAR
) TO authenticated;
