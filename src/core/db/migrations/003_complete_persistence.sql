-- 003_complete_persistence.sql
-- Bổ sung bảng thanh toán đơn gói cước, gói Trợ lý AI Pro & chống phát lại OAuth nonce

CREATE TABLE IF NOT EXISTS billing_orders (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_tier TEXT NOT NULL CHECK (plan_tier IN ('FREE', 'STARTER', 'PRO', 'BUSINESS')),
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
  amount_vnd INTEGER NOT NULL CHECK (amount_vnd >= 0),
  order_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'CANCELED')),
  activation_code TEXT NULL,
  paid_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_billing_orders_workspace
  ON billing_orders(workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS copilot_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  workspace_id TEXT NULL REFERENCES workspaces(id) ON DELETE SET NULL,
  tier TEXT NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'pro')),
  billing_cycle TEXT NULL CHECK (billing_cycle IS NULL OR billing_cycle IN ('monthly', 'yearly')),
  free_runs_used INTEGER NOT NULL DEFAULT 0 CHECK (free_runs_used >= 0),
  pro_activated_at TIMESTAMPTZ NULL,
  pro_expires_at TIMESTAMPTZ NULL,
  activation_method TEXT NULL CHECK (activation_method IS NULL OR activation_method IN ('qr_instant', 'activation_code')),
  order_code TEXT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS oauth_consumed_nonces (
  nonce TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_oauth_consumed_nonces_expires
  ON oauth_consumed_nonces(expires_at);
