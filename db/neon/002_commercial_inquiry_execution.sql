-- Additive migration: preserve existing human and agent intake.
ALTER TABLE public.p0_inquiries ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE public.p0_inquiries ADD COLUMN IF NOT EXISTS assigned_owner text NOT NULL DEFAULT '';
ALTER TABLE public.p0_inquiries ADD COLUMN IF NOT EXISTS next_action text NOT NULL DEFAULT '';
ALTER TABLE public.p0_inquiries ADD COLUMN IF NOT EXISTS next_action_at timestamptz;
ALTER TABLE public.p0_inquiries ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS p0_inquiries_execution_idx ON public.p0_inquiries(status,next_action_at,created_at);
CREATE TABLE IF NOT EXISTS public.p0_inquiry_events (
 id uuid PRIMARY KEY,
 inquiry_id uuid NOT NULL REFERENCES public.p0_inquiries(id),
 actor_id text NOT NULL,
 request_id text NOT NULL,
 from_status text NOT NULL,
 to_status text NOT NULL,
 resulting_version integer NOT NULL,
 assigned_owner text NOT NULL,
 next_action text NOT NULL,
 next_action_at timestamptz,
 evidence_ref text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(inquiry_id,actor_id,request_id),
 UNIQUE(inquiry_id,resulting_version)
);
CREATE INDEX IF NOT EXISTS p0_inquiry_events_history_idx ON public.p0_inquiry_events(inquiry_id,resulting_version);
