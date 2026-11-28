PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS intake(id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('issuer','investor','partner')), email TEXT NOT NULL, name TEXT NOT NULL, company TEXT NOT NULL DEFAULT '', country TEXT NOT NULL, detail TEXT NOT NULL, consent_version TEXT NOT NULL, created_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new');
CREATE TABLE IF NOT EXISTS offers(id TEXT PRIMARY KEY, name TEXT NOT NULL, sector TEXT NOT NULL, country TEXT NOT NULL, instrument TEXT NOT NULL, description TEXT NOT NULL, target_minor INTEGER NOT NULL CHECK(target_minor>0), min_minor INTEGER NOT NULL CHECK(min_minor>0), currency TEXT NOT NULL DEFAULT 'CAD', state TEXT NOT NULL CHECK(state IN ('draft','review','public_preview','live','closed','cancelled')), terms_version TEXT NOT NULL, evidence_json TEXT NOT NULL DEFAULT '[]', updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id TEXT PRIMARY KEY, action TEXT NOT NULL, target TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS intake_limits(bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS intake_created ON intake(created_at);
