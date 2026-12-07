export type PlanTier = 'FREE' | 'STARTER' | 'PRO' | 'BUSINESS';

export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'EDITOR' | 'VIEWER';

export type ChannelId =
  | 'facebook'
  | 'tiktok'
  | 'youtube'
  | 'instagram'
  | 'threads'
  | 'zalo';

export type PolicyMode = 'strict_ecommerce' | 'social_brand';

export type ToneId =
  | 'soft_sell'
  | 'expert_share'
  | 'casual_daily'
  | 'storytelling'
  | 'sharp_opinion';

export type CropMode = 'smart_focus' | 'pad_blur' | 'manual';

export type EnvironmentMode = 'SANDBOX' | 'LIVE';

export type PostStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'APPROVED'
  | 'SCHEDULED'
  | 'PUBLISHING'
  | 'PUBLISHED'
  | 'PARTIAL_FAILED'
  | 'FAILED';

export type ContentFrameworkId =
  | 'social_promo'
  | 'pr_article'
  | 'product_review'
  | 'comparison_ab'
  | 'video_script_3s';

export type AppSection =
  | 'studio'
  | 'products'
  | 'calendar'
  | 'analytics'
  | 'channels'
  | 'logs'
  | 'billing';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  avatarInitials: string;
  isDemo: boolean;
}

export interface PlanSpec {
  tier: PlanTier;
  name: string;
  tagline: string;
  priceMonthlyVnd: number;
  priceYearlyVnd: number;
  maxWorkspaces: number | null; // null = unlimited
  maxChannels: number | null;
  maxScheduledPostsPerMonth: number | null;
  maxAiGenerationsPerMonth: number | null;
  maxMembers: number | null;
  approvalWorkflow: boolean;
  customWebhook: boolean;
  badge?: string;
  features: string[];
}

export interface UsageCounters {
  channelsUsed: number;
  postsThisMonth: number;
  aiGenerationsThisMonth: number;
  membersCount: number;
}

export interface WorkspaceBrandProfile {
  shopName: string;
  handle: string;
  niche: string;
  websiteOrShopUrl?: string;
  watermarkText: string;
  watermarkPosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  coverThemeColor: string;
  defaultHashtags: string[];
  forbiddenTerms?: string[];
  tiktokShopProductTitle: string;
  tiktokShopPriceVnd: number;
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  joinedAt: string;
  status: 'ACTIVE' | 'INVITED';
}

export interface ChannelConnection {
  id: string;
  workspaceId: string;
  channel: ChannelId;
  displayName: string;
  handle: string;
  status: 'CONNECTED' | 'SANDBOX' | 'DISCONNECTED' | 'TOKEN_EXPIRING';
  mode: EnvironmentMode;
  accountType: string;
  followersLabel?: string;
  tokenExpiresAt?: string;
  lastSyncedAt?: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  plan: PlanTier;
  role: WorkspaceRole;
  environmentMode: EnvironmentMode;
  brandProfile: WorkspaceBrandProfile;
  usage: UsageCounters;
  members: WorkspaceMember[];
  channels: ChannelConnection[];
}

export interface MediaAsset {
  id: string;
  name: string;
  kind: 'image' | 'video';
  url: string;
  previewUrl?: string;
  width: number;
  height: number;
  durationSec?: number;
  aspectLabel: string;
  cropMode: CropMode;
  manualFocusX: number; // 0-100
  manualFocusY: number; // 0-100
  coverApplied: boolean;
  watermarkApplied: boolean;
}

export interface PolicyViolation {
  id: string;
  term: string;
  category: 'absolute_claim' | 'medical_claim' | 'counterfeit' | 'off_platform' | 'sensitive';
  severity: 'blocking' | 'warning';
  reason: string;
  replacement: string;
  channelScope: ChannelId | 'all';
}

export interface ChannelVariant {
  channel: ChannelId;
  enabled: boolean;
  title: string;
  content: string;
  firstComment: string;
  hashtags: string[];
  threadsParts?: string[];
  tiktokFormat?: 'video_inbox' | 'photo_carousel';
  youtubeFormat?: 'shorts' | 'long_video';
  zaloFormat?: 'article' | 'broadcast';
}

export type ValidationSeverity = 'ok' | 'warning' | 'blocking';

export interface ChannelValidationResult {
  channel: ChannelId;
  severity: ValidationSeverity;
  issues: {
    code: string;
    severity: 'warning' | 'blocking';
    message: string;
  }[];
  charCount: number;
  charLimit: number;
  mediaNote: string;
}

export interface PublishLogStep {
  id: string;
  step: 'queued' | 'media_processed' | 'policy_checked' | 'adapter_dispatched' | 'published' | 'failed';
  channel: ChannelId | 'system';
  status: 'success' | 'warning' | 'error' | 'running';
  timestamp: string;
  durationMs?: number;
  message: string;
  detail?: string;
}

export interface ChannelJobResult {
  jobId?: string;
  channel: ChannelId;
  status: 'PENDING' | 'PUBLISHING' | 'PUBLISHED' | 'FAILED';
  mode: EnvironmentMode;
  externalPostId?: string;
  externalUrl?: string;
  errorCode?: string;
  errorMessage?: string;
  updatedAt: string;
}

export interface CalendarPostJob {
  id: string;
  workspaceId: string;
  idempotencyKey: string;
  title: string;
  masterExcerpt: string;
  scheduledAtUtc7: string; // e.g., "2026-11-27 19:30"
  dayLabel: string; // e.g., "Thứ 6, 27/11"
  status: PostStatus;
  mode: EnvironmentMode;
  policyMode: PolicyMode;
  tone: ToneId;
  channelResults: ChannelJobResult[];
  logs: PublishLogStep[];
  createdBy: string;
}
