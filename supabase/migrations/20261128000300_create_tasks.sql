-- 0003: Tasks table (production items, workflow status, schedules, and soft archive)

CREATE TABLE public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  title VARCHAR(200) NOT NULL,
  description TEXT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'brief'
    CHECK (
      status IN (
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
  priority VARCHAR(20) NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  start_date DATE NULL,
  due_date TIMESTAMPTZ NULL,
  publish_at TIMESTAMPTZ NULL,
  publication_url TEXT NULL CHECK (publication_url IS NULL OR publication_url ~* '^https?://'),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  completed_at TIMESTAMPTZ NULL,
  archived_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_tasks_date_range
    CHECK (due_date IS NULL OR start_date IS NULL OR due_date::date >= start_date)
);

CREATE INDEX idx_tasks_project_id ON public.tasks (project_id);
CREATE INDEX idx_tasks_status ON public.tasks (status);
CREATE INDEX idx_tasks_due_date ON public.tasks (due_date);
CREATE INDEX idx_tasks_priority ON public.tasks (priority);
CREATE INDEX idx_tasks_archived_at ON public.tasks (archived_at);

CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
