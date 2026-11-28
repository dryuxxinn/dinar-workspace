-- 0004: Task assignments (multi-PIC with single primary PIC constraint)

CREATE TABLE public.task_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_task_assignments_task_user UNIQUE (task_id, user_id)
);

CREATE INDEX idx_task_assignments_user_id ON public.task_assignments (user_id);
CREATE INDEX idx_task_assignments_task_id ON public.task_assignments (task_id);

-- Enforce at most one primary PIC per task
CREATE UNIQUE INDEX uq_task_assignments_primary_per_task
  ON public.task_assignments (task_id)
  WHERE is_primary = TRUE;

-- Ensure assigned PIC is an active creative member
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

  IF NOT FOUND OR NOT v_active THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Assigned user must be an active member.' USING ERRCODE = '22023';
  END IF;

  IF v_role <> 'creative' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Only creative members can be assigned as task PIC.' USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_task_assignments_validate_creative
  BEFORE INSERT OR UPDATE ON public.task_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_creative_assignee();
