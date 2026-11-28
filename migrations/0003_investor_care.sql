CREATE TABLE IF NOT EXISTS support_cases(
 id TEXT PRIMARY KEY, session_hash TEXT NOT NULL, category TEXT NOT NULL CHECK(category IN ('onboarding','rights','subscription','reporting','partnership','other')),
 state TEXT NOT NULL CHECK(state IN ('received','assigned','investigating','resolved','closed')),
 assigned_role TEXT NOT NULL DEFAULT '', next_action TEXT NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS support_cases_session ON support_cases(session_hash,created_at);
CREATE INDEX IF NOT EXISTS support_cases_state ON support_cases(state,updated_at);
CREATE TABLE IF NOT EXISTS support_events(id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES support_cases(id), from_state TEXT, to_state TEXT NOT NULL, actor_role TEXT NOT NULL, created_at TEXT NOT NULL);
