-- 0014: Task dependencies (for full Timeline) + Brief templates (with default checklists)

-- ============================================================================
-- 1. Task Dependencies
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.task_dependencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  depends_on_task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  dependency_type VARCHAR(30) NOT NULL DEFAULT 'finish_to_start'
    CHECK (dependency_type IN ('finish_to_start', 'start_to_start')),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_task_dependencies_pair UNIQUE (task_id, depends_on_task_id),
  CONSTRAINT chk_task_dependencies_no_self CHECK (task_id <> depends_on_task_id)
);

CREATE INDEX IF NOT EXISTS idx_task_dependencies_task_id
  ON public.task_dependencies (task_id);

CREATE INDEX IF NOT EXISTS idx_task_dependencies_depends_on
  ON public.task_dependencies (depends_on_task_id);

-- Prevent circular dependency chains (e.g., A -> B -> C -> A)
CREATE OR REPLACE FUNCTION public.prevent_circular_task_dependency()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_has_cycle BOOLEAN;
BEGIN
  WITH RECURSIVE chain AS (
    SELECT depends_on_task_id AS current_id
    FROM public.task_dependencies
    WHERE task_id = NEW.depends_on_task_id

    UNION

    SELECT td.depends_on_task_id
    FROM public.task_dependencies td
    JOIN chain c ON td.task_id = c.current_id
  )
  SELECT EXISTS (
    SELECT 1 FROM chain WHERE current_id = NEW.task_id
  ) INTO v_has_cycle;

  IF v_has_cycle THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Dependensi melingkar antar-tugas tidak diperbolehkan.'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_task_dependencies_prevent_cycle ON public.task_dependencies;
CREATE TRIGGER trg_task_dependencies_prevent_cycle
  BEFORE INSERT OR UPDATE ON public.task_dependencies
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_circular_task_dependency();

-- ============================================================================
-- 2. Brief Templates
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.brief_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Konten Media',
  objective TEXT NULL,
  output_specs TEXT NULL,
  brief_body TEXT NOT NULL,
  default_priority VARCHAR(20) NOT NULL DEFAULT 'medium'
    CHECK (default_priority IN ('low', 'medium', 'high', 'urgent')),
  default_checklists JSONB NOT NULL DEFAULT '[]'::jsonb,
  reference_notes TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_brief_templates_active_category
  ON public.brief_templates (is_active, category, name);

DROP TRIGGER IF EXISTS trg_brief_templates_updated_at ON public.brief_templates;
CREATE TRIGGER trg_brief_templates_updated_at
  BEFORE UPDATE ON public.brief_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 3. Row Level Security Policies
-- ============================================================================
ALTER TABLE public.task_dependencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brief_templates ENABLE ROW LEVEL SECURITY;

-- task_dependencies: readable within task access scope, managed strictly by Head of Media
DROP POLICY IF EXISTS task_dependencies_select_scoped ON public.task_dependencies;
CREATE POLICY task_dependencies_select_scoped
  ON public.task_dependencies FOR SELECT
  TO authenticated
  USING (
    public.is_head_of_media()
    OR public.is_assigned_to_task(task_id)
    OR public.is_assigned_to_task(depends_on_task_id)
  );

DROP POLICY IF EXISTS task_dependencies_insert_head_only ON public.task_dependencies;
CREATE POLICY task_dependencies_insert_head_only
  ON public.task_dependencies FOR INSERT
  TO authenticated
  WITH CHECK (public.is_head_of_media() AND created_by = auth.uid());

DROP POLICY IF EXISTS task_dependencies_delete_head_only ON public.task_dependencies;
CREATE POLICY task_dependencies_delete_head_only
  ON public.task_dependencies FOR DELETE
  TO authenticated
  USING (public.is_head_of_media());

-- brief_templates: active templates readable by all active team members, managed by Head of Media
DROP POLICY IF EXISTS brief_templates_select_active ON public.brief_templates;
CREATE POLICY brief_templates_select_active
  ON public.brief_templates FOR SELECT
  TO authenticated
  USING (
    public.is_active_user()
    AND (is_active = TRUE OR public.is_head_of_media())
  );

DROP POLICY IF EXISTS brief_templates_insert_head_only ON public.brief_templates;
CREATE POLICY brief_templates_insert_head_only
  ON public.brief_templates FOR INSERT
  TO authenticated
  WITH CHECK (public.is_head_of_media() AND created_by = auth.uid());

DROP POLICY IF EXISTS brief_templates_update_head_only ON public.brief_templates;
CREATE POLICY brief_templates_update_head_only
  ON public.brief_templates FOR UPDATE
  TO authenticated
  USING (public.is_head_of_media())
  WITH CHECK (public.is_head_of_media());

DROP POLICY IF EXISTS brief_templates_delete_head_only ON public.brief_templates;
CREATE POLICY brief_templates_delete_head_only
  ON public.brief_templates FOR DELETE
  TO authenticated
  USING (public.is_head_of_media());

-- Enable Realtime on task_dependencies
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.task_dependencies;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END;
$$;
