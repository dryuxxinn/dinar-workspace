-- 0009: Activity logs (append-only operational audit trail)

CREATE TABLE public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id UUID NOT NULL,
  action VARCHAR(100) NOT NULL,
  details JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_activity_logs_entity
  ON public.activity_logs (entity_type, entity_id);
CREATE INDEX idx_activity_logs_created_at
  ON public.activity_logs (created_at DESC);
CREATE INDEX idx_activity_logs_user_id
  ON public.activity_logs (user_id);
