import { z } from 'zod';

export const CHANNEL_IDS = [
  'facebook',
  'tiktok',
  'youtube_shorts',
  'zalo',
  'instagram',
  'threads',
] as const;

export type ChannelId = (typeof CHANNEL_IDS)[number];

export const MANUAL_CHANNEL_IDS = [
  'fb_group',
  'fb_personal',
  'zalo_personal',
  'tiktok_shop_cart',
] as const;

export type ManualChannelId = (typeof MANUAL_CHANNEL_IDS)[number];

export type AnyExportChannelId = ChannelId | ManualChannelId;

export const TONE_IDS = [
  'soft_sell',
  'expert_share',
  'everyday_casual',
  'storytelling',
  'sharp_opinion',
] as const;

export type ToneId = (typeof TONE_IDS)[number];

export const POLICY_MODES = ['strict_ecommerce', 'social_brand'] as const;

export type PolicyMode = (typeof POLICY_MODES)[number];

export const CONTENT_FRAMEWORK_IDS = [
  'social_promo',
  'pr_article',
  'product_review',
  'comparison_ab',
  'video_script_3s',
] as const;

export type ContentFrameworkId = (typeof CONTENT_FRAMEWORK_IDS)[number];

export const WatermarkCornerSchema = z.enum([
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
]);

export type WatermarkCorner = z.infer<typeof WatermarkCornerSchema>;

export const WorkspaceBrandLogoSchema = z.object({
  url: z.string().min(1),
  width: z.number().positive(),
  height: z.number().positive(),
  opacity: z.number().min(0.05).max(1).optional(),
  preferredCorner: WatermarkCornerSchema.optional(),
});

export type WorkspaceBrandLogo = z.infer<typeof WorkspaceBrandLogoSchema>;

export const WorkspaceBrandContextSchema = z.object({
  workspaceId: z.string().min(1),
  brandName: z.string().min(1),
  defaultTone: z.enum(TONE_IDS).optional(),
  brandKeywords: z.array(z.string()).optional(),
  brandHashtag: z.string().optional(),
  defaultPronouns: z
    .object({
      self: z.string().min(1),
      audience: z.string().min(1),
    })
    .optional(),
  bannedCustomTerms: z.array(z.string()).optional(),
  defaultPolicyMode: z.enum(POLICY_MODES).optional(),
  websiteOrShopUrl: z.string().optional(),
  logo: WorkspaceBrandLogoSchema.optional(),
});

export type WorkspaceBrandContext = z.infer<typeof WorkspaceBrandContextSchema>;
