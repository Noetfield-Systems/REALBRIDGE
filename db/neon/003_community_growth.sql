BEGIN;
CREATE TABLE IF NOT EXISTS rb_community_members (
 id uuid PRIMARY KEY, email text NOT NULL UNIQUE, name text NOT NULL, role text NOT NULL,
 region text NOT NULL DEFAULT '', detail text NOT NULL DEFAULT '', consent_version text NOT NULL,
 token_hash text NOT NULL UNIQUE, referral_code text NOT NULL UNIQUE,
 referred_by uuid REFERENCES rb_community_members(id), rate_key text NOT NULL,
 verified boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (referred_by IS NULL OR referred_by<>id)
);
CREATE INDEX IF NOT EXISTS rb_community_rate ON rb_community_members(rate_key,created_at);
CREATE TABLE IF NOT EXISTS rb_community_events (
 member_id uuid NOT NULL REFERENCES rb_community_members(id), event_key text NOT NULL,
 points integer NOT NULL CHECK(points>=0 AND points<=2000), created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(member_id,event_key)
);
CREATE TABLE IF NOT EXISTS rb_community_reviews (
 member_id uuid PRIMARY KEY REFERENCES rb_community_members(id), actor_id text NOT NULL,
 evidence_ref text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
