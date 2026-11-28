-- Keep the existing venture intake register. Legacy kind remains the routing lane;
-- audience is the actual declared audience (including venture funding and other).
ALTER TABLE intake ADD COLUMN audience TEXT NOT NULL DEFAULT '' CHECK(audience IN ('','funding','partner','investor','issuer','other'));
ALTER TABLE intake ADD COLUMN source TEXT NOT NULL DEFAULT 'direct' CHECK(source IN ('direct','funding','partner','investor','issuer','other'));
CREATE INDEX IF NOT EXISTS intake_audience_created ON intake(audience,created_at);
