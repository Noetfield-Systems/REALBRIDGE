-- Preserve the existing state constraint and record cancellation explicitly.
ALTER TABLE sandbox_quotes ADD COLUMN cancelled_at TEXT;
