-- 0017: Restrict direct task_resources inserts & deletes to Head of Media only
-- Note: Assigned creative members still retain SELECT access to view references,
-- and can still attach QC draft links through transition_task_workflow() SECURITY DEFINER RPC.

DROP POLICY IF EXISTS task_resources_insert_scoped ON public.task_resources;
CREATE POLICY task_resources_insert_head_only
  ON public.task_resources FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_head_of_media()
    AND added_by = auth.uid()
  );

DROP POLICY IF EXISTS task_resources_delete_owner_or_head ON public.task_resources;
CREATE POLICY task_resources_delete_head_only
  ON public.task_resources FOR DELETE
  TO authenticated
  USING (public.is_head_of_media());
