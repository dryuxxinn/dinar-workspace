-- 0005: Task reviews (append-only QC & approval history)

CREATE TABLE public.task_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  decision VARCHAR(30) NOT NULL
    CHECK (decision IN ('revision_requested', 'approved')),
  feedback TEXT NULL,
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_task_reviews_revision_feedback
    CHECK (
      decision <> 'revision_requested'
      OR (feedback IS NOT NULL AND length(trim(feedback)) > 0)
    )
);

CREATE INDEX idx_task_reviews_task_reviewed
  ON public.task_reviews (task_id, reviewed_at DESC);
