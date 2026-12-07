/**
 * Đăng Bài Đa Kênh — Hợp đồng kiểu dữ liệu SaaS đa người dùng
 * Hợp đồng kiểu dữ liệu dùng chung cho Frontend (Hà), Backend Core (Đức),
 * AI & Media Pipeline (Tuấn), và API Integrator / Architecture (Thuật).
 */

export type PlanTier = 'FREE' | 'STARTER' | 'PRO' | 'BUSINESS';

export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'EDITOR' | 'VIEWER';

export type ChannelId =
  | 'facebook'
  | 'tiktok'
  | 'youtube'
  | 'zalo'
  | 'instagram'
  | 'threads';

export type ToneId =
  | 'soft_sell'
  | 'expert_share'
  | 'casual_daily'
  | 'storytelling'
  | 'sharp_opinion';

export type AuthMode = 'sandbox' | 'live';

export type PolicyMode = 'strict_ecommerce' | 'social_brand';

export type ContentFrameworkId =
  | 'social_promo'
  | 'pr_article'
  | 'product_review'
  | 'comparison_ab'
  | 'video_script_3s';

export interface AbHookOption {
  id: string;
  angle: string;
  hookText: string;
}

export type PostStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'APPROVED'
  | 'SCHEDULED'
  | 'PUBLISHING'
  | 'PUBLISHED'
  | 'PARTIAL_FAILED'
  | 'FAILED';

export type PublishJobStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'RETRYING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED';

export type MediaCropMode = 'smart_focus' | 'pad_blur' | 'manual_crop';

export interface User {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  planTier: PlanTier;
  role?: WorkspaceRole;
  brandName: string;
  watermarkUrl?: string | null;
  defaultPolicyMode: PolicyMode;
  defaultTone?: ToneId;
  timezone?: string;
  environmentMode?: 'SANDBOX' | 'LIVE';
  brandMetadata?: {
    handle?: string;
    niche?: string;
    websiteOrShopUrl?: string;
    targetAudience?: string;
    watermarkText?: string;
    watermarkPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    coverThemeColor?: string;
    defaultHashtags?: string[];
    forbiddenTerms?: string[];
    tiktokShopProductTitle?: string;
    tiktokShopPriceVnd?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  email?: string;
  fullName?: string;
  invitedBy?: string | null;
  joinedAt: string;
}

export interface SubscriptionPlan {
  tier: PlanTier;
  name: string;
  monthlyPriceVnd: number;
  maxWorkspaces: number | null;
  maxChannels: number | null;
  maxScheduledPostsPerMonth: number | null;
  maxAiGenerationsPerMonth: number | null;
  maxMembers: number | null;
  approvalWorkflowEnabled: boolean;
  customWebhookEnabled: boolean;
  features: string[];
}

export interface UsageQuota {
  workspaceId: string;
  planTier: PlanTier;
  periodKey: string;
  workspacesUsed: number;
  workspacesLimit: number | null;
  channelsConnected: number;
  channelsLimit: number | null;
  postsScheduledThisMonth: number;
  postsLimit: number | null;
  aiGenerationsThisMonth: number;
  aiGenerationsLimit: number | null;
  membersCount: number;
  membersLimit: number | null;
  updatedAt: string;
}

export interface ConnectedAccount {
  id: string;
  workspaceId: string;
  channel: ChannelId;
  authMode: AuthMode;
  accountName: string;
  accountHandle?: string | null;
  externalAccountId: string;
  avatarUrl?: string | null;
  status: 'connected' | 'expired' | 'revoked' | 'sandbox';
  capabilities: string[];
  tokenExpiresAt?: string | null;
  lastVerifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ValidationWarning {
  id: string;
  code: string;
  severity: 'info' | 'warning' | 'blocker';
  channel?: ChannelId | 'all';
  field?: 'title' | 'caption' | 'hashtags' | 'media' | 'firstComment';
  message: string;
  matchedTerm?: string;
  suggestion?: string;
}

export interface ChannelVariant {
  id: string;
  postId: string;
  workspaceId: string;
  channel: ChannelId;
  accountId?: string | null;
  enabled: boolean;
  title?: string;
  caption: string;
  hashtags: string[];
  firstComment?: string;
  ctaText?: string;
  ctaUrl?: string;
  threadParts?: string[];
  mediaCropMode?: MediaCropMode;
  safeZoneVerified?: boolean;
  warnings: ValidationWarning[];
  charCount: number;
  updatedAt: string;
}

export interface MasterPost {
  id: string;
  workspaceId: string;
  createdByUserId: string;
  title: string;
  sourceContent: string;
  sourceUrl?: string | null;
  productId?: string | null;
  campaignId?: string | null;
  contentFramework?: ContentFrameworkId;
  abHooks?: AbHookOption[];
  tone: ToneId;
  policyMode: PolicyMode;
  status: PostStatus;
  mediaAssetIds: string[];
  mediaUrls: string[];
  variants: Partial<Record<ChannelId, ChannelVariant>>;
  scheduledAt?: string | null;
  timezone: string;
  approvedByUserId?: string | null;
  approvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublishJob {
  id: string;
  workspaceId: string;
  postId: string;
  channel: ChannelId;
  accountId: string;
  authMode: AuthMode;
  idempotencyKey: string;
  status: PublishJobStatus;
  attemptCount: number;
  maxAttempts: number;
  scheduledAt: string;
  nextRunAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  externalPostId?: string | null;
  externalPostUrl?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublishLog {
  id: string;
  workspaceId: string;
  jobId: string;
  postId: string;
  channel: ChannelId;
  level: 'info' | 'warn' | 'error';
  step: string;
  message: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiMeta {
  requestId?: string;
  workspaceId?: string;
  timestamp: string;
  pagination?: {
    total: number;
    page: number;
    pageSize: number;
  };
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: ApiErrorPayload;
  meta?: ApiMeta;
}

export interface SessionPayload {
  sessionId: string;
  userId: string;
  activeWorkspaceId: string;
  isDemo: boolean;
  issuedAt: number;
  expiresAt: number;
}

export interface TenantContext {
  user: User;
  workspace: Workspace;
  membership: WorkspaceMember;
  plan: SubscriptionPlan;
  quota: UsageQuota;
  session: SessionPayload;
}
