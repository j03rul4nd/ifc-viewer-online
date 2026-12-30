-- T-502, T-503: files up to 600 MB for paid plans, and a month shared by a Project company. Additive; the previous worker.js runs on it too.
-- Apply ONCE, before deploying the worker (a second run stops at the first ALTER, harmless):
--   npx wrangler d1 execute ifc-jobs --remote --file migrations/0001_pro_heavy_files.sql
CREATE TABLE IF NOT EXISTS entitlements (
  user_id TEXT NOT NULL,
  org_id TEXT NOT NULL DEFAULT '', -- company active in the session, '' = none
  paid INTEGER NOT NULL,        -- last answer of ifc-cloud-api /entitlement
  until INTEGER,                -- end of the grace period (ms), NULL while active
  company TEXT,                 -- company whose shared allowance applies
  checked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, org_id)
);
CREATE TABLE IF NOT EXISTS entitlement_refusals (
  user_id TEXT NOT NULL,
  org_id TEXT NOT NULL DEFAULT '',
  customer TEXT NOT NULL,       -- who pays: the company, or the person
  at INTEGER NOT NULL,          -- last time the API refused a customer known as paid
  PRIMARY KEY (user_id, org_id)
);
ALTER TABLE jobs ADD COLUMN pressure INTEGER NOT NULL DEFAULT 0;
ALTER TABLE jobs ADD COLUMN org_id TEXT;
CREATE INDEX IF NOT EXISTS jobs_org ON jobs(org_id, created_at);
