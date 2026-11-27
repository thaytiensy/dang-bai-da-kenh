-- 001_init.sql
-- Multi-Tenant SaaS Schema for dang-bai-da-kenh (PostgreSQL 15+)
-- All enum/status values strictly use UPPER_SNAKE_CASE.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. SaaS Multi-Tenant Identity & Billing Tables

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  plan TEXT NOT NULL DEFAULT 'FREE' CHECK (plan IN ('FREE', 'STARTER', 'PRO', 'BUSINESS')),
  seat_limit INTEGER NULL CHECK (seat_limit IS NULL OR seat_limit > 0),
  brand_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workspaces_owner_id ON workspaces(owner_id);

CREATE TABLE IF NOT EXISTS workspace_members (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('OWNER', 'ADMIN', 'EDITOR', 'VIEWER')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_workspace_members_user_id ON workspace_members(user_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_workspace_id ON workspace_members(workspace_id);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL UNIQUE REFERENCES workspaces(id) ON DELETE CASCADE,
  plan TEXT NOT NULL DEFAULT 'FREE' CHECK (plan IN ('FREE', 'STARTER', 'PRO', 'BUSINESS')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'TRIALING', 'PAST_DUE', 'CANCELED')),
  seat_limit INTEGER NULL CHECK (seat_limit IS NULL OR seat_limit > 0),
  approval_workflow BOOLEAN NOT NULL DEFAULT FALSE,
  webhook_url TEXT NULL,
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  current_period_end TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS usage_counters (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  period_month CHAR(7) NOT NULL CHECK (period_month ~ '^[0-9]{4}-[0-9]{2}$'),
  posts_scheduled INTEGER NOT NULL DEFAULT 0 CHECK (posts_scheduled >= 0),
  ai_generations INTEGER NOT NULL DEFAULT 0 CHECK (ai_generations >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, period_month)
);

CREATE INDEX IF NOT EXISTS idx_usage_counters_workspace_period
  ON usage_counters(workspace_id, period_month);

-- 2. Core Publishing Tables (Strictly Tenant-Isolated via workspace_id)

CREATE TABLE IF NOT EXISTS connected_accounts (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('facebook', 'tiktok', 'youtube', 'zalo', 'instagram', 'threads')),
  mode TEXT NOT NULL DEFAULT 'sandbox' CHECK (mode IN ('sandbox', 'live')),
  external_account_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  encrypted_access_token TEXT NOT NULL,
  encrypted_refresh_token TEXT NULL,
  key_version TEXT NOT NULL DEFAULT 'v1',
  token_expires_at TIMESTAMPTZ NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED', 'REVOKED')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, channel, external_account_id)
);

CREATE INDEX IF NOT EXISTS idx_connected_accounts_workspace_channel_status
  ON connected_accounts(workspace_id, channel, status);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  approved_by TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ NULL,
  rejection_reason TEXT NULL,
  title TEXT NOT NULL,
  base_content TEXT NOT NULL,
  media_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (
    status IN (
      'DRAFT',
      'IN_REVIEW',
      'APPROVED',
      'REJECTED',
      'SCHEDULED',
      'PUBLISHING',
      'PUBLISHED',
      'PARTIALLY_PUBLISHED',
      'FAILED'
    )
  ),
  scheduled_at TIMESTAMPTZ NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_posts_workspace_status_scheduled
  ON posts(workspace_id, status, scheduled_at);

CREATE TABLE IF NOT EXISTS channel_variants (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('facebook', 'tiktok', 'youtube', 'zalo', 'instagram', 'threads')),
  account_id TEXT NOT NULL REFERENCES connected_accounts(id) ON DELETE RESTRICT,
  caption TEXT NOT NULL,
  hashtags JSONB NOT NULL DEFAULT '[]'::jsonb,
  media_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  first_comment TEXT NULL,
  platform_options JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'READY', 'QUEUED', 'PUBLISHED', 'FAILED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, post_id, channel, account_id)
);

CREATE INDEX IF NOT EXISTS idx_channel_variants_workspace_post
  ON channel_variants(workspace_id, post_id, channel);

CREATE TABLE IF NOT EXISTS publish_jobs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  variant_id TEXT NOT NULL REFERENCES channel_variants(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES connected_accounts(id) ON DELETE RESTRICT,
  channel TEXT NOT NULL CHECK (channel IN ('facebook', 'tiktok', 'youtube', 'zalo', 'instagram', 'threads')),
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED' CHECK (
    status IN ('QUEUED', 'RUNNING', 'RETRYING', 'SUCCEEDED', 'FAILED_TERMINAL', 'CANCELED')
  ),
  scheduled_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts > 0),
  next_retry_at TIMESTAMPTZ NULL,
  locked_by TEXT NULL,
  locked_at TIMESTAMPTZ NULL,
  last_error_code TEXT NULL,
  last_error_message TEXT NULL,
  external_post_id TEXT NULL,
  external_url TEXT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_publish_jobs_workspace_status_scheduled
  ON publish_jobs(workspace_id, status, scheduled_at);

CREATE INDEX IF NOT EXISTS idx_publish_jobs_worker_poll
  ON publish_jobs(status, scheduled_at, next_retry_at)
  WHERE status IN ('QUEUED', 'RETRYING');

CREATE TABLE IF NOT EXISTS publish_logs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES publish_jobs(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('facebook', 'tiktok', 'youtube', 'zalo', 'instagram', 'threads')),
  attempt INTEGER NOT NULL DEFAULT 0,
  level TEXT NOT NULL CHECK (level IN ('INFO', 'WARN', 'ERROR')),
  event TEXT NOT NULL,
  http_status INTEGER NULL,
  error_code TEXT NULL,
  message TEXT NOT NULL,
  sanitized_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_publish_logs_workspace_status_created
  ON publish_logs(workspace_id, level, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_publish_logs_workspace_job
  ON publish_logs(workspace_id, job_id, created_at ASC);
