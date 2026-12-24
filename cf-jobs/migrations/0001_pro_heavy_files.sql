-- T-502: files up to 600 MB for paid plans. Additive; the previous worker.js runs on it too.
-- Apply ONCE, before deploying the worker (a second run stops at the ALTER, harmless):
--   npx wrangler d1 execute ifc-jobs --remote --file migrations/0001_pro_heavy_files.sql
CREATE TABLE IF NOT EXISTS entitlements (
  user_id TEXT PRIMARY KEY,
  paid INTEGER NOT NULL,        -- last answer of ifc-cloud-api /entitlement
  until INTEGER,                -- end of the grace period (ms), NULL while active
  checked_at INTEGER NOT NULL
);
ALTER TABLE jobs ADD COLUMN pressure INTEGER NOT NULL DEFAULT 0;
