ALTER TABLE offers ADD COLUMN issuer_id TEXT;
CREATE TABLE issuers(id TEXT PRIMARY KEY, legal_name TEXT NOT NULL, key_hash TEXT UNIQUE NOT NULL, state TEXT NOT NULL CHECK(state IN ('active','revoked')), created_at TEXT NOT NULL);
CREATE INDEX offers_issuer ON offers(issuer_id);
CREATE TABLE sandbox_quotes(id TEXT PRIMARY KEY, session_hash TEXT NOT NULL, amount_minor INTEGER NOT NULL CHECK(amount_minor BETWEEN 10000 AND 25000000), terms_version TEXT NOT NULL, expires_at INTEGER NOT NULL, state TEXT NOT NULL CHECK(state IN ('quoted','acknowledged','simulated')), receipt TEXT UNIQUE, created_at TEXT NOT NULL);
CREATE INDEX sandbox_session ON sandbox_quotes(session_hash,created_at);
CREATE TABLE issuer_reports(id TEXT PRIMARY KEY, issuer_id TEXT NOT NULL REFERENCES issuers(id), offer_id TEXT NOT NULL REFERENCES offers(id), period TEXT NOT NULL, revenue_minor INTEGER NOT NULL CHECK(revenue_minor>=0), expenses_minor INTEGER NOT NULL CHECK(expenses_minor>=0), note TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('issuer_reported')), created_at TEXT NOT NULL, UNIQUE(offer_id,period));
