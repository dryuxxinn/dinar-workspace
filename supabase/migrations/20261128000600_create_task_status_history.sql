-- 0006: Task status history (append-only structured workflow audit)

CREATE TABLE public.task_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  from_status VARCHAR(40) NULL
    CHECK (
      from_status IS NULL OR from_status IN (
        'brief',
        'in_production',
        'in_review',
        'revision',
        'approved',
        'ready_to_publish',
        'completed',
        'cancelled'
      )
    ),
  to_status VARCHAR(40) NOT NULL
    CHECK (
      to_status IN (
        'brief',
        'in_production',
        'in_review',
        'revision',
        'approved',
        'ready_to_publish',
        'completed',
        'cancelled'
      )
    ),
  changed_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  note TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_task_status_history_task_created
  ON public.task_status_history (task_id, created_at DESC);
