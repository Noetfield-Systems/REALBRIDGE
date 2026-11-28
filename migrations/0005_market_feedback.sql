CREATE TABLE IF NOT EXISTS market_feedback(id TEXT PRIMARY KEY,audience TEXT NOT NULL,relevance TEXT NOT NULL,priority TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS market_feedback_created ON market_feedback(created_at);
