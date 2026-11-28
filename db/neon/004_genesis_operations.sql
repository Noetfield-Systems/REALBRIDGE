BEGIN;
ALTER TABLE rb_community_members ADD COLUMN IF NOT EXISTS public_alias text;
ALTER TABLE rb_community_members ADD COLUMN IF NOT EXISTS campaign text NOT NULL DEFAULT 'direct';
CREATE UNIQUE INDEX IF NOT EXISTS rb_community_alias_unique ON rb_community_members(lower(public_alias)) WHERE public_alias IS NOT NULL;
CREATE TABLE IF NOT EXISTS rb_community_submissions (
 id uuid PRIMARY KEY, member_id uuid NOT NULL REFERENCES rb_community_members(id), mission text NOT NULL,
 evidence text NOT NULL, state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','declined')),
 reviewer text, review_note text, reviewed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(member_id,mission)
);
CREATE INDEX IF NOT EXISTS rb_community_submission_state ON rb_community_submissions(state,created_at);
COMMIT;
