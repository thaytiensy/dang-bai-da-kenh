export const CHANNEL_IDS = [
  'facebook',
  'tiktok',
  'youtube',
  'zalo',
  'instagram',
  'threads',
] as const;

export type ChannelId = (typeof CHANNEL_IDS)[number];

export const CHANNEL_LABELS: Record<ChannelId, string> = {
  facebook: 'Facebook Trang',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  zalo: 'Zalo OA',
  instagram: 'Instagram',
  threads: 'Threads',
};

export type AuthMode = 'sandbox' | 'live';

export const WORKSPACE_ROLES = ['OWNER', 'ADMIN', 'EDITOR', 'VIEWER'] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  OWNER: 'Chủ sở hữu',
  ADMIN: 'Quản trị viên',
  EDITOR: 'Biên tập viên',
  VIEWER: 'Người xem',
};

export const ROLE_PRIORITY: Record<WorkspaceRole, number> = {
  VIEWER: 1,
  EDITOR: 2,
  ADMIN: 3,
  OWNER: 4,
};

export const PLAN_TIERS = ['FREE', 'STARTER', 'PRO', 'BUSINESS'] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

export const PLAN_LABELS: Record<PlanTier, string> = {
  FREE: 'Miễn phí',
  STARTER: 'Khởi đầu',
  PRO: 'Chuyên nghiệp',
  BUSINESS: 'Doanh nghiệp',
};

export type SubscriptionStatus = 'ACTIVE' | 'TRIALING' | 'PAST_DUE' | 'CANCELED';

export type AccountStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export type PostStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SCHEDULED'
  | 'PUBLISHING'
  | 'PUBLISHED'
  | 'PARTIALLY_PUBLISHED'
  | 'FAILED';

export type VariantStatus = 'DRAFT' | 'READY' | 'QUEUED' | 'PUBLISHED' | 'FAILED';

export type PublishJobStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'RETRYING'
  | 'SUCCEEDED'
  | 'FAILED_TERMINAL'
  | 'CANCELED';

export type PublishLogLevel = 'INFO' | 'WARN' | 'ERROR';

export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'QUOTA_EXCEEDED'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'TOKEN_EXPIRED'
  | 'ADAPTER_ERROR'
  | 'INTERNAL_ERROR';

export const APP_SLUG = 'dang-bai-da-kenh';

export function buildOAuthCallbackPath(channel: ChannelId): string {
  return `/xac-thuc/ket-noi/${channel}/goi-lai`;
}

export function buildQuickPostExportPath(postId: string, channel?: ChannelId): string {
  return channel
    ? `/${APP_SLUG}/goi-dang-nhanh/${postId}/${channel}`
    : `/${APP_SLUG}/goi-dang-nhanh/${postId}`;
}

export function buildSandboxPreviewUrl(channel: ChannelId, externalPostId: string): string {
  return `https://thu-nghiem.dangbaidakenh.vn/${APP_SLUG}/xem-truoc/${channel}/${externalPostId}`;
}

export interface ApiSuccessEnvelope<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorEnvelope {
  error: {
    code: ErrorCode;
    message: string;
    retryable: boolean;
    details?: Record<string, unknown>;
  };
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly retryable: boolean;
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    options?: { retryable?: boolean; details?: Record<string, unknown> }
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.retryable = options?.retryable ?? false;
    this.details = options?.details;
  }

  toEnvelope(): ApiErrorEnvelope {
    return {
      error: {
        code: this.code,
        message: this.message,
        retryable: this.retryable,
        ...(this.details ? { details: this.details } : {}),
      },
    };
  }
}

export interface PlanLimits {
  maxWorkspaces: number | null;
  maxChannels: number | null;
  maxPostsPerMonth: number | null;
  maxAiGenerationsPerMonth: number | null;
  maxMembersPerWorkspace: number | null;
  approvalWorkflow: boolean;
  webhookEnabled: boolean;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  FREE: {
    maxWorkspaces: 1,
    maxChannels: 2,
    maxPostsPerMonth: 15,
    maxAiGenerationsPerMonth: 30,
    maxMembersPerWorkspace: 1,
    approvalWorkflow: false,
    webhookEnabled: false,
  },
  STARTER: {
    maxWorkspaces: 1,
    maxChannels: 6,
    maxPostsPerMonth: 120,
    maxAiGenerationsPerMonth: 300,
    maxMembersPerWorkspace: 2,
    approvalWorkflow: false,
    webhookEnabled: false,
  },
  PRO: {
    maxWorkspaces: 3,
    maxChannels: null,
    maxPostsPerMonth: 600,
    maxAiGenerationsPerMonth: 1500,
    maxMembersPerWorkspace: 5,
    approvalWorkflow: false,
    webhookEnabled: false,
  },
  BUSINESS: {
    maxWorkspaces: null,
    maxChannels: null,
    maxPostsPerMonth: null,
    maxAiGenerationsPerMonth: null,
    maxMembersPerWorkspace: null,
    approvalWorkflow: true,
    webhookEnabled: true,
  },
};

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface BrandProfile {
  shopName?: string;
  niche?: string;
  websiteOrShopUrl?: string;
  watermarkText?: string;
  watermarkPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  coverThemeColor?: string;
  tone?: string;
  targetAudience?: string;
  policyMode?: 'strict_ecommerce' | 'social_brand';
  defaultHashtags?: string[];
  brandKeywords?: string[];
  forbiddenTerms?: string[];
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  plan: PlanTier;
  seatLimit: number | null;
  brandProfile: BrandProfile;
  apiKey?: string; // Khóa API nội bộ dùng cho Inbound Webhook
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  createdAt: string;
}

export interface Subscription {
  id: string;
  workspaceId: string;
  plan: PlanTier;
  status: SubscriptionStatus;
  seatLimit: number | null;
  approvalWorkflow: boolean;
  webhookUrl: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  createdAt: string;
  updatedAt: string;
}

export interface UsageCounter {
  id: string;
  workspaceId: string;
  periodMonth: string; // YYYY-MM
  postsScheduled: number;
  aiGenerations: number;
  updatedAt: string;
}

export interface WorkspaceAccessContext {
  userId: string;
  workspaceId: string;
  role: WorkspaceRole;
  roleLabel: string;
  plan: PlanTier;
  planLabel: string;
  approvalWorkflow: boolean;
}

export interface ConnectedAccount {
  id: string;
  workspaceId: string;
  channel: ChannelId;
  mode: AuthMode;
  externalAccountId: string;
  displayName: string;
  encryptedAccessToken: string;
  encryptedRefreshToken: string | null;
  keyVersion: string;
  tokenExpiresAt: string | null;
  status: AccountStatus;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface MediaItem {
  url: string;
  type: 'image' | 'video';
  mimeType?: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  durationSec?: number;
  altText?: string;
}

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

export interface Post {
  id: string;
  workspaceId: string;
  createdBy: string;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  title: string;
  baseContent: string;
  mediaUrls: string[];
  status: PostStatus;
  scheduledAt: string | null;
  timezone: string;
  source?: string; // e.g., 'web_ingest', 'inbound_webhook', 'studio'
  sourceUrl?: string; // URL nguồn nếu thu thập từ web
  productId?: string | null;
  campaignId?: string | null;
  contentFramework?: ContentFrameworkId | null;
  abHooks?: AbHookOption[];
  createdAt: string;
  updatedAt: string;
}

export interface ChannelVariant {
  id: string;
  workspaceId: string;
  postId: string;
  channel: ChannelId;
  accountId: string;
  caption: string;
  hashtags: string[];
  mediaItems: MediaItem[];
  firstComment: string | null;
  platformOptions: Record<string, unknown>;
  status: VariantStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PublishJob {
  id: string;
  workspaceId: string;
  postId: string;
  variantId: string;
  accountId: string;
  channel: ChannelId;
  idempotencyKey: string;
  status: PublishJobStatus;
  scheduledAt: string;
  attempts: number;
  maxAttempts: number;
  nextRetryAt: string | null;
  lockedBy: string | null;
  lockedAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  externalPostId: string | null;
  externalUrl: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface PublishLog {
  id: string;
  workspaceId: string;
  jobId: string;
  postId: string;
  channel: ChannelId;
  attempt: number;
  level: PublishLogLevel;
  event: string;
  httpStatus: number | null;
  errorCode: string | null;
  message: string;
  sanitizedPayload: Record<string, unknown>;
  createdAt: string;
}

/**
 * Cổng kết nối vạn năng (Universal Webhook & Custom App Connector)
 * Cho phép đăng bài tới bất kỳ trang web hoặc ứng dụng nào trên internet
 */
export type WebhookAuthType = 'none' | 'bearer' | 'api_key' | 'basic_auth' | 'hmac_sha256';

export type WebhookPayloadFormat =
  | 'standard_json'
  | 'wordpress_rest'
  | 'telegram_format'
  | 'discord_format'
  | 'slack_format'
  | 'zapier_make'
  | 'custom_json';

export interface CustomDestination {
  id: string;
  workspaceId: string;
  name: string; // Tên hiển thị (ví dụ: "Blog WordPress Doanh Nghiệp", "Kênh Telegram Báo Cáo")
  targetUrl: string; // URL trên internet (https://...)
  httpMethod: 'POST' | 'PUT' | 'PATCH';
  authType: WebhookAuthType;
  authHeader?: string; // Header tùy biến, e.g. "Authorization", "X-API-Key"
  authSecret?: string; // Khóa bí mật hoặc API Token
  payloadFormat: WebhookPayloadFormat;
  customHeaders?: Record<string, string>;
  status: 'ACTIVE' | 'PAUSED' | 'FAILED';
  createdAt: string;
  updatedAt: string;
  lastTestedAt?: string | null;
  lastStatus?: number | null;
  lastError?: string | null;
}

export interface GeneratedAppRecord {
  id: string;
  workspaceId: string;
  title: string;
  slug: string;
  industry: string;
  spec: Record<string, unknown>;
  htmlSource: string;
  reactSource: string;
  cssSource: string;
  status: string;
  createdAt: string;
}

export interface BillingOrderRecord {
  id: string;
  workspaceId: string;
  userId: string;
  planTier: PlanTier;
  billingCycle: 'monthly' | 'yearly';
  amountVnd: number;
  orderCode: string;
  status: 'PENDING' | 'PAID' | 'CANCELED';
  activationCode: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CopilotSubscriptionRecord {
  id: string;
  userId: string;
  workspaceId: string | null;
  tier: 'free' | 'pro';
  billingCycle: 'monthly' | 'yearly' | null;
  freeRunsUsed: number;
  proActivatedAt: string | null;
  proExpiresAt: string | null;
  activationMethod: 'qr_instant' | 'activation_code' | null;
  orderCode: string | null;
  updatedAt: string;
}

export interface OAuthConsumedNonceRecord {
  nonce: string;
  expiresAt: string;
  consumedAt: string;
}

export interface ProductReviewInsights {
  pros: string[];
  cons: string[];
  buyerPersona: string;
  compareTarget?: string;
}

export interface ProductRecord {
  id: string;
  workspaceId: string;
  name: string;
  slug: string;
  category: string;
  priceVnd: number;
  salePriceVnd: number | null;
  uspPoints: string[];
  targetAudience: string;
  reviewInsights: ProductReviewInsights;
  destinationUrl: string | null;
  affiliateUrl: string | null;
  imageUrls: string[];
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
  updatedAt: string;
}

export type CampaignGoal = 'pr' | 'review' | 'launch' | 'promotion' | 'evergreen';

export interface CampaignRecord {
  id: string;
  workspaceId: string;
  productId: string | null;
  name: string;
  goal: CampaignGoal;
  utmCampaign: string;
  startDate: string | null;
  endDate: string | null;
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED';
  createdAt: string;
  updatedAt: string;
}

export interface ShortLinkRecord {
  id: string;
  workspaceId: string;
  campaignId: string | null;
  productId: string | null;
  postId: string | null;
  code: string;
  title: string;
  channel: ChannelId | null;
  destinationUrl: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string | null;
  clicksCount: number;
  lastClickedAt: string | null;
  createdAt: string;
}

export interface ShortLinkClickRecord {
  id: string;
  shortLinkId: string;
  workspaceId: string;
  channel: ChannelId | null;
  referrer: string | null;
  userAgent: string | null;
  clickedAt: string;
}

export interface LandingPageLinkItem {
  label: string;
  url: string;
  badge?: string;
}

export interface LandingPageRecord {
  id: string;
  workspaceId: string;
  productId: string | null;
  campaignId: string | null;
  slug: string;
  title: string;
  subtitle: string;
  heroImageUrl: string | null;
  ctaLabel: string;
  ctaUrl: string;
  themeColor: string;
  highlights: string[];
  links: LandingPageLinkItem[];
  viewsCount: number;
  ctaClicksCount: number;
  status: 'DRAFT' | 'PUBLISHED';
  createdAt: string;
  updatedAt: string;
}

export interface PostAnalyticsRecord {
  id: string;
  workspaceId: string;
  postId: string;
  channel: ChannelId;
  externalPostId: string | null;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  clicks: number;
  sourceMode: 'oauth_live' | 'utm_tracked';
  syncedAt: string;
}
