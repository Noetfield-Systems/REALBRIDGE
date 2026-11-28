CREATE TABLE IF NOT EXISTS passport_revisions(
 id TEXT PRIMARY KEY,
 offer_id TEXT NOT NULL REFERENCES offers(id),
 revision INTEGER NOT NULL CHECK(revision>0),
 state TEXT NOT NULL CHECK(state IN ('issuer_draft','published_preview')),
 items_json TEXT NOT NULL,
 created_at TEXT NOT NULL,
 UNIQUE(offer_id,revision)
);
CREATE INDEX IF NOT EXISTS passport_public ON passport_revisions(offer_id,state,revision DESC);
