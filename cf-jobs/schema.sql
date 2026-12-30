-- D1 schema for ifc-viewer-jobs (docs-planning/51-home-worker.md §4, D-386).
-- Apply: wrangler d1 execute ifc-jobs --remote --file schema.sql
CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER,
  updated_at INTEGER,
  lease_until INTEGER,
  attempts INTEGER DEFAULT 0,
  files TEXT,
  in_bytes INTEGER DEFAULT 0,
  out_bytes INTEGER DEFAULT 0,
  share_id TEXT UNIQUE,
  expires_at INTEGER,
  opens INTEGER DEFAULT 0,
  error_kind TEXT,
  email_sent_at INTEGER,
  expiry_notice_at INTEGER,
  ref TEXT,
  locale TEXT,
  tier TEXT DEFAULT 'free',   -- plan at creation: free|trial|founder|pro (claim priority, retention)
  charge TEXT,                -- what it consumed: taste|trial|monthly|NULL (refunded on failure); ':kept' added when a failed job counts
  summary TEXT,               -- optional JSON {elements,issues,changes} for the ready email (T-410b)
  pressure INTEGER NOT NULL DEFAULT 0, -- times the home server was too busy for it (T-502, migration 0001)
  org_id TEXT                 -- company whose plan applied: the job counts for it. NULL = for the person (T-503, migration 0001)
);
CREATE INDEX IF NOT EXISTS jobs_queue ON jobs(kind, status, created_at);
CREATE INDEX IF NOT EXISTS jobs_user ON jobs(user_id, created_at);
CREATE INDEX IF NOT EXISTS jobs_org ON jobs(org_id, created_at);

-- Server jobs are a conversion tool, not a recurring free tier (D-386 rev, 2026-12-07).
-- plan: free|trial|founder|pro. The trial window opens at the first taste.
CREATE TABLE IF NOT EXISTS accounts (
  user_id TEXT PRIMARY KEY,
  plan TEXT NOT NULL DEFAULT 'free',
  trial_until INTEGER,
  trial_jobs INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER
);

-- Last answer of ifc-cloud-api /entitlement per user and company active in the session (T-502, migration 0001; entitlement.js).
CREATE TABLE IF NOT EXISTS entitlements (
  user_id TEXT NOT NULL,
  org_id TEXT NOT NULL DEFAULT '', -- company active in the session, '' = none
  paid INTEGER NOT NULL,
  until INTEGER,                -- end of the grace period (ms), NULL while active
  company TEXT,                 -- company whose shared allowance applies, NULL = the person's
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

-- Lifetime taste credits: one row per consumed credit (limit TASTE_CREDITS per kind).
CREATE TABLE IF NOT EXISTS taste (
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  job_id TEXT PRIMARY KEY,
  used_at INTEGER
);
CREATE INDEX IF NOT EXISTS taste_user ON taste(user_id, kind);

-- T-410b: one row per lifecycle email (PK = idempotency) and global unsubscribes.
CREATE TABLE IF NOT EXISTS mail_log (
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,          -- trial_d3|trial_d10|trial_d14|trial_d30
  sent_at INTEGER,
  PRIMARY KEY (user_id, kind)
);
CREATE INDEX IF NOT EXISTS mail_log_day ON mail_log(sent_at);
CREATE TABLE IF NOT EXISTS unsubscribes (
  email TEXT PRIMARY KEY,
  at INTEGER
);
