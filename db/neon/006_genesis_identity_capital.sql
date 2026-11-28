BEGIN;
ALTER TABLE rb_community_members ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;
CREATE TABLE IF NOT EXISTS rb_genesis_login_codes (
 member_id uuid PRIMARY KEY REFERENCES rb_community_members(id), code_hash text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL, consumed_at timestamptz
);
CREATE TABLE IF NOT EXISTS rb_genesis_auth_rate (
 bucket text PRIMARY KEY, hits integer NOT NULL CHECK(hits>0), expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS rb_capital_documents (
 id uuid PRIMARY KEY, title text NOT NULL, body text NOT NULL, version integer NOT NULL DEFAULT 1,
 published boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now(), actor_id text NOT NULL
);
CREATE TABLE IF NOT EXISTS rb_capital_grants (
 id uuid PRIMARY KEY, inquiry_id uuid NOT NULL REFERENCES p0_inquiries(id), token_hash text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL, revoked_at timestamptz, actor_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS rb_capital_access_events (
 id uuid PRIMARY KEY, grant_id uuid NOT NULL REFERENCES rb_capital_grants(id), document_id uuid REFERENCES rb_capital_documents(id),
 document_version integer, created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
