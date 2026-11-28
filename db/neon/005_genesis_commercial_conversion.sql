BEGIN;
ALTER TABLE rb_community_members ADD COLUMN IF NOT EXISTS commercial_opt_in boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS rb_community_inquiry_links (
 member_id uuid PRIMARY KEY REFERENCES rb_community_members(id),
 inquiry_id uuid UNIQUE NOT NULL REFERENCES p0_inquiries(id), actor_id text NOT NULL,
 evidence_ref text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
