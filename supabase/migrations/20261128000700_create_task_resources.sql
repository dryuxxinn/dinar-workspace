-- 0007: Task resources (external URLs such as Google Drive & references)

CREATE TABLE public.task_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL,
  url TEXT NOT NULL CHECK (url ~* '^https?://'),
  resource_type VARCHAR(30) NOT NULL DEFAULT 'google_drive'
    CHECK (resource_type IN ('google_drive', 'external_link', 'reference')),
  added_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_task_resources_task_id ON public.task_resources (task_id);
