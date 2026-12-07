-- 004_marketing_growth_suite.sql
-- Mở rộng toàn diện cho PR, Marketing, Review Sản phẩm, Chiến dịch, Link UTM, Trang đích & Chỉ số hiệu quả

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Sản phẩm chủ lực',
  price_vnd INTEGER NOT NULL DEFAULT 0 CHECK (price_vnd >= 0),
  sale_price_vnd INTEGER NULL CHECK (sale_price_vnd IS NULL OR sale_price_vnd >= 0),
  usp_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  target_audience TEXT NOT NULL DEFAULT '',
  review_insights JSONB NOT NULL DEFAULT '{"pros":[],"cons":[],"buyerPersona":"","compareTarget":""}'::jsonb,
  destination_url TEXT NULL,
  affiliate_url TEXT NULL,
  image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_workspace
  ON products(workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  product_id TEXT NULL REFERENCES products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  goal TEXT NOT NULL DEFAULT 'review' CHECK (goal IN ('pr', 'review', 'launch', 'promotion', 'evergreen')),
  utm_campaign TEXT NOT NULL,
  start_date TEXT NULL,
  end_date TEXT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'COMPLETED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaigns_workspace
  ON campaigns(workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS short_links (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  campaign_id TEXT NULL REFERENCES campaigns(id) ON DELETE SET NULL,
  product_id TEXT NULL REFERENCES products(id) ON DELETE SET NULL,
  post_id TEXT NULL REFERENCES posts(id) ON DELETE SET NULL,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  channel TEXT NULL,
  destination_url TEXT NOT NULL,
  utm_source TEXT NOT NULL DEFAULT 'da-kenh',
  utm_medium TEXT NOT NULL DEFAULT 'social',
  utm_campaign TEXT NOT NULL DEFAULT 'chien-dich',
  utm_content TEXT NULL,
  clicks_count INTEGER NOT NULL DEFAULT 0 CHECK (clicks_count >= 0),
  last_clicked_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_short_links_workspace
  ON short_links(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_short_links_code
  ON short_links(code);

CREATE TABLE IF NOT EXISTS short_link_clicks (
  id TEXT PRIMARY KEY,
  short_link_id TEXT NOT NULL REFERENCES short_links(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  channel TEXT NULL,
  referrer TEXT NULL,
  user_agent TEXT NULL,
  clicked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_short_link_clicks_workspace
  ON short_link_clicks(workspace_id, clicked_at DESC);

CREATE TABLE IF NOT EXISTS landing_pages (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  product_id TEXT NULL REFERENCES products(id) ON DELETE SET NULL,
  campaign_id TEXT NULL REFERENCES campaigns(id) ON DELETE SET NULL,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  hero_image_url TEXT NULL,
  cta_label TEXT NOT NULL DEFAULT 'Xem ưu đãi ngay',
  cta_url TEXT NOT NULL,
  theme_color TEXT NOT NULL DEFAULT '#4f46e5',
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  links JSONB NOT NULL DEFAULT '[]'::jsonb,
  views_count INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  cta_clicks_count INTEGER NOT NULL DEFAULT 0 CHECK (cta_clicks_count >= 0),
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_landing_pages_workspace
  ON landing_pages(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_landing_pages_slug
  ON landing_pages(slug);

CREATE TABLE IF NOT EXISTS post_analytics (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  external_post_id TEXT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  source_mode TEXT NOT NULL DEFAULT 'oauth_live' CHECK (source_mode IN ('oauth_live', 'utm_tracked')),
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, channel)
);

CREATE INDEX IF NOT EXISTS idx_post_analytics_workspace
  ON post_analytics(workspace_id, synced_at DESC);

ALTER TABLE posts
  ADD COLUMN IF NOT EXISTS product_id TEXT NULL,
  ADD COLUMN IF NOT EXISTS campaign_id TEXT NULL,
  ADD COLUMN IF NOT EXISTS content_framework TEXT NULL,
  ADD COLUMN IF NOT EXISTS ab_hooks JSONB NOT NULL DEFAULT '[]'::jsonb;
