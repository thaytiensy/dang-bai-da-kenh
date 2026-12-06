-- 002_extensions.sql
-- Mở rộng bảng cho thông tin người dùng, bài viết, cổng đích đến Webhook & xưởng tạo app

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NULL;

ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS api_key TEXT NULL;

ALTER TABLE posts
  ADD COLUMN IF NOT EXISTS source TEXT NULL,
  ADD COLUMN IF NOT EXISTS source_url TEXT NULL,
  ADD COLUMN IF NOT EXISTS tone TEXT NULL,
  ADD COLUMN IF NOT EXISTS policy_mode TEXT NULL,
  ADD COLUMN IF NOT EXISTS media_asset_ids JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS custom_destinations (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_url TEXT NOT NULL,
  http_method TEXT NOT NULL DEFAULT 'POST' CHECK (http_method IN ('POST', 'PUT', 'PATCH')),
  auth_type TEXT NOT NULL DEFAULT 'none' CHECK (auth_type IN ('none', 'bearer', 'api_key', 'basic_auth', 'hmac_sha256')),
  auth_header TEXT NULL,
  auth_secret TEXT NULL,
  payload_format TEXT NOT NULL DEFAULT 'standard_json',
  custom_headers JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'FAILED')),
  last_tested_at TIMESTAMPTZ NULL,
  last_status INTEGER NULL,
  last_error TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_custom_destinations_workspace
  ON custom_destinations(workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS generated_apps (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  industry TEXT NOT NULL,
  spec JSONB NOT NULL,
  html_source TEXT NOT NULL,
  react_source TEXT NOT NULL,
  css_source TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'READY',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_generated_apps_workspace
  ON generated_apps(workspace_id, created_at DESC);
