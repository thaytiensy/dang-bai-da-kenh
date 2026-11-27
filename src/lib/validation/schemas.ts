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

export const presignMediaSchema = z.object({
  fileName: z.string().trim().min(1, 'Tên tệp không được để trống').max(200),
  contentType: z
    .string()
    .trim()
    .regex(/^(image|video)\//, 'Chỉ hỗ trợ tệp hình ảnh hoặc video'),
  sizeBytes: z.number().int().positive('Kích thước tệp không hợp lệ').max(500 * 1024 * 1024, 'Dung lượng tối đa 500MB'),
  cropMode: mediaCropModeSchema.default('smart_focus'),
});

export const createPostSchema = z.object({
  title: z.string().trim().min(1, 'Tiêu đề bài đăng không được trống').max(200),
  sourceContent: z.string().trim().min(1, 'Nội dung gốc không được trống').max(20000),
  sourceUrl: z.string().url('Đường dẫn nguồn không hợp lệ').nullable().optional(),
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
});

export const schedulePostSchema = z.object({
  channels: z.array(channelIdSchema).min(1, 'Chọn ít nhất 1 kênh để đăng'),
  scheduledAt: z.string().datetime('Thời gian hẹn lịch không hợp lệ').optional(),
  publishNow: z.boolean().default(false),
  idempotencyKey: z.string().trim().min(4).max(128).optional(),
  alignToGoldenHour: z.boolean().optional(),
});
