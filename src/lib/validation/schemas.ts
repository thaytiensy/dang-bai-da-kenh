import { z } from 'zod';

export const planTierSchema = z.enum(['FREE', 'STARTER', 'PRO', 'BUSINESS']);
export const workspaceRoleSchema = z.enum(['OWNER', 'ADMIN', 'EDITOR', 'VIEWER']);
export const channelIdSchema = z.enum([
  'facebook',
  'tiktok',
  'youtube',
  'zalo',
  'instagram',
  'threads',
]);
export const toneIdSchema = z.enum([
  'soft_sell',
  'expert_share',
  'casual_daily',
  'storytelling',
  'sharp_opinion',
]);
export const authModeSchema = z.enum(['sandbox', 'live']);
export const policyModeSchema = z.enum(['strict_ecommerce', 'social_brand']);
export const contentFrameworkSchema = z.enum([
  'social_promo',
  'pr_article',
  'product_review',
  'comparison_ab',
  'video_script_3s',
]);
export const mediaCropModeSchema = z.enum(['smart_focus', 'pad_blur', 'manual_crop']);

export const registerSchema = z.object({
  email: z.string().trim().email('Địa chỉ email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu phải có tối thiểu 6 ký tự').max(128),
  fullName: z.string().trim().min(2, 'Họ tên phải có tối thiểu 2 ký tự').max(80),
  workspaceName: z.string().trim().min(2, 'Tên không gian làm việc tối thiểu 2 ký tự').max(80).optional(),
  brandName: z.string().trim().min(2, 'Tên thương hiệu tối thiểu 2 ký tự').max(80).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Địa chỉ email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Tên không gian làm việc tối thiểu 2 ký tự').max(80),
  brandName: z.string().trim().min(2, 'Tên thương hiệu tối thiểu 2 ký tự').max(80).optional(),
  watermarkUrl: z.string().url('Đường dẫn dấu bản quyền không hợp lệ').nullable().optional(),
  defaultPolicyMode: policyModeSchema.default('strict_ecommerce'),
  defaultTone: toneIdSchema.default('soft_sell'),
  timezone: z.string().trim().min(2).max(60).default('Asia/Ho_Chi_Minh'),
});

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Tên không gian làm việc tối thiểu 2 ký tự').max(80).optional(),
  brandName: z.string().trim().min(2, 'Tên thương hiệu tối thiểu 2 ký tự').max(80).optional(),
  watermarkUrl: z.string().url('Đường dẫn dấu bản quyền không hợp lệ').nullable().optional(),
  niche: z.string().trim().max(120).optional(),
  websiteOrShopUrl: z.string().trim().max(300).optional(),
  targetAudience: z.string().trim().max(300).optional(),
  watermarkText: z.string().trim().max(60).optional(),
  watermarkPosition: z.enum(['top-left', 'top-right', 'bottom-left', 'bottom-right']).optional(),
  coverThemeColor: z.string().trim().max(24).optional(),
  defaultHashtags: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  forbiddenTerms: z.array(z.string().trim().min(1).max(80)).max(50).optional(),
  defaultPolicyMode: policyModeSchema.optional(),
  defaultTone: toneIdSchema.optional(),
  timezone: z.string().trim().min(2).max(60).optional(),
  environmentMode: z.enum(['SANDBOX', 'LIVE']).optional(),
});

export const switchWorkspaceSchema = z.object({
  workspaceId: z.string().trim().min(1, 'Thiếu mã không gian làm việc'),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email('Email thành viên không hợp lệ'),
  fullName: z.string().trim().min(2, 'Họ tên thành viên tối thiểu 2 ký tự').max(80).optional(),
  role: z.enum(['ADMIN', 'EDITOR', 'VIEWER']).default('EDITOR'),
});

export const updateMemberRoleSchema = z.object({
  memberId: z.string().trim().min(1, 'Thiếu mã thành viên'),
  role: z.enum(['ADMIN', 'EDITOR', 'VIEWER']),
});

export const upgradePlanSchema = z.object({
  planTier: planTierSchema,
  action: z.enum(['create_order', 'verify_order', 'activate', 'downgrade']).optional(),
  billingCycle: z.enum(['monthly', 'yearly']).optional(),
  orderCode: z.string().trim().min(4).max(64).optional(),
  activationCode: z.string().trim().min(4).max(128).optional(),
});

export const connectAccountSchema = z.object({
  channel: channelIdSchema,
  authMode: authModeSchema.default('sandbox'),
  accountName: z.string().trim().min(2, 'Tên tài khoản tối thiểu 2 ký tự').max(100),
  accountHandle: z.string().trim().max(100).optional(),
  externalAccountId: z.string().trim().min(2).max(120).optional(),
  replaceExistingChannel: z.boolean().optional(),
});

export const oauthStartQuerySchema = z.object({
  mode: authModeSchema.default('sandbox'),
  redirectUri: z.string().url('Đường dẫn chuyển hướng không hợp lệ').optional(),
});

export const oauthCallbackSchema = z.object({
  code: z.string().trim().min(1).default('ma_xac_thuc_thu_nghiem'),
  state: z.string().trim().optional(),
  mode: authModeSchema.default('sandbox'),
  accountName: z.string().trim().min(2).max(100).optional(),
});

export const createPostSchema = z.object({
  title: z.string().trim().min(1, 'Tiêu đề bài đăng không được trống').max(200),
  sourceContent: z.string().trim().min(1, 'Nội dung gốc không được trống').max(20000),
  sourceUrl: z.string().url('Đường dẫn nguồn không hợp lệ').nullable().optional(),
  productId: z.string().trim().nullable().optional(),
  campaignId: z.string().trim().nullable().optional(),
  contentFramework: contentFrameworkSchema.default('social_promo'),
  tone: toneIdSchema.default('soft_sell'),
  policyMode: policyModeSchema.optional(),
  mediaAssetIds: z.array(z.string()).default([]),
  mediaUrls: z.array(z.string().url()).default([]),
  channels: z.array(channelIdSchema).min(1, 'Chọn ít nhất 1 kênh').default(['facebook', 'tiktok']),
  timezone: z.string().trim().default('Asia/Ho_Chi_Minh'),
});

export const updatePostSchema = z.object({
  title: z.string().trim().min(1, 'Tiêu đề bài đăng không được trống').max(200).optional(),
  sourceContent: z.string().trim().min(1, 'Nội dung gốc không được trống').max(20000).optional(),
  sourceUrl: z.string().url('Đường dẫn nguồn không hợp lệ').nullable().optional(),
  productId: z.string().trim().nullable().optional(),
  campaignId: z.string().trim().nullable().optional(),
  contentFramework: contentFrameworkSchema.optional(),
  tone: toneIdSchema.optional(),
  policyMode: policyModeSchema.optional(),
  status: z.enum(['DRAFT', 'IN_REVIEW', 'APPROVED']).optional(),
  mediaAssetIds: z.array(z.string()).optional(),
  mediaUrls: z.array(z.string().url()).optional(),
  variants: z
    .record(
      channelIdSchema,
      z.object({
        enabled: z.boolean().optional(),
        accountId: z.string().nullable().optional(),
        title: z.string().max(200).optional(),
        caption: z.string().max(65000).optional(),
        hashtags: z.array(z.string()).optional(),
        firstComment: z.string().max(5000).optional(),
        ctaText: z.string().max(200).optional(),
        ctaUrl: z.string().url().optional(),
        mediaCropMode: mediaCropModeSchema.optional(),
      })
    )
    .optional(),
});

export const optimizePostSchema = z.object({
  channels: z.array(channelIdSchema).min(1).optional(),
  tone: toneIdSchema.optional(),
  policyMode: policyModeSchema.optional(),
  contentFramework: contentFrameworkSchema.optional(),
  productId: z.string().trim().nullable().optional(),
});

export const schedulePostSchema = z.object({
  channels: z.array(channelIdSchema).min(1, 'Chọn ít nhất 1 kênh để đăng'),
  scheduledAt: z.string().datetime('Thời gian hẹn lịch không hợp lệ').optional(),
  publishNow: z.boolean().default(false),
  idempotencyKey: z.string().trim().min(4).max(128).optional(),
  alignToGoldenHour: z.boolean().optional(),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(2, 'Tên sản phẩm tối thiểu 2 ký tự').max(140),
  category: z.string().trim().min(1).max(80).default('Sản phẩm chủ lực'),
  priceVnd: z.number().int().min(0).default(0),
  salePriceVnd: z.number().int().min(0).nullable().optional(),
  uspPoints: z.array(z.string().trim().min(1).max(200)).max(12).default([]),
  targetAudience: z.string().trim().max(200).default(''),
  pros: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  cons: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  buyerPersona: z.string().trim().max(200).default(''),
  compareTarget: z.string().trim().max(140).optional(),
  destinationUrl: z.string().url('Link sản phẩm không hợp lệ').nullable().optional(),
  affiliateUrl: z.string().url('Link affiliate không hợp lệ').nullable().optional(),
  imageUrls: z.array(z.string().url()).max(10).default([]),
});

export const createCampaignSchema = z.object({
  productId: z.string().trim().nullable().optional(),
  name: z.string().trim().min(2, 'Tên chiến dịch tối thiểu 2 ký tự').max(140),
  goal: z.enum(['pr', 'review', 'launch', 'promotion', 'evergreen']).default('review'),
  utmCampaign: z.string().trim().min(2).max(80).optional(),
  startDate: z.string().trim().nullable().optional(),
  endDate: z.string().trim().nullable().optional(),
});

export const createShortLinkSchema = z.object({
  title: z.string().trim().min(2, 'Tên gợi nhớ link tối thiểu 2 ký tự').max(120),
  destinationUrl: z.string().url('Đường dẫn đích phải hợp lệ (https://...)'),
  channel: channelIdSchema.nullable().optional(),
  campaignId: z.string().trim().nullable().optional(),
  productId: z.string().trim().nullable().optional(),
  postId: z.string().trim().nullable().optional(),
  utmSource: z.string().trim().min(1).max(60).optional(),
  utmMedium: z.string().trim().min(1).max(60).optional(),
  utmCampaign: z.string().trim().min(1).max(80).optional(),
  utmContent: z.string().trim().max(80).nullable().optional(),
});

export const createLandingPageSchema = z.object({
  productId: z.string().trim().nullable().optional(),
  campaignId: z.string().trim().nullable().optional(),
  slug: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().min(2, 'Tiêu đề trang đích tối thiểu 2 ký tự').max(140),
  subtitle: z.string().trim().max(300).default(''),
  heroImageUrl: z.string().url('Đường dẫn ảnh bìa không hợp lệ').nullable().optional(),
  ctaLabel: z.string().trim().min(2).max(60).default('Xem ưu đãi ngay'),
  ctaUrl: z.string().url('Liên kết nút CTA phải là URL hợp lệ'),
  themeColor: z.string().trim().max(24).default('#4f46e5'),
  highlights: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  links: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        url: z.string().url('URL liên kết con không hợp lệ'),
        badge: z.string().trim().max(30).optional(),
      })
    )
    .max(12)
    .default([]),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED'),
});
