-- 0024: Allow Head of Media to update revision feedback on task_reviews

-- 1. Add optional updated_at column + updated_at trigger on public.task_reviews
ALTER TABLE public.task_reviews
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NULL;

-- 2. Add Head-of-Media-only UPDATE RLS policy on public.task_reviews
DROP POLICY IF EXISTS task_reviews_update_head_only ON public.task_reviews;
CREATE POLICY task_reviews_update_head_only
  ON public.task_reviews FOR UPDATE
  TO authenticated
  USING (public.is_head_of_media())
  WITH CHECK (public.is_head_of_media());
