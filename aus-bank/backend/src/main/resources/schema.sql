-- Idempotent schema fixes for databases created before newer columns existed.
-- Spring runs this before Hibernate's ddl-auto=update, which cannot add a
-- NOT NULL column to a table that already contains rows.
ALTER TABLE IF EXISTS app_users ADD COLUMN IF NOT EXISTS token_version integer NOT NULL DEFAULT 0;
