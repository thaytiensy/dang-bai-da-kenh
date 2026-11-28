import type { AppSpec, GeneratedApp } from './types';
import type { ChannelId, ChannelVariant, MediaAsset, PolicyMode, ToneId, Workspace } from '@/types/saas';
import { generateSixChannelVariants } from '@/utils/channelRules';
import { MEDIA_PRESETS } from '@/data/mockSaasData';

export interface CampaignPayloadFromApp {
  title: string;
  sourceContent: string;
  cta: string;
  tone: ToneId;
  policyMode: PolicyMode;
  media: MediaAsset;
  variants: Record<ChannelId, ChannelVariant>;
  generatedApp: GeneratedApp;
  assignedBots: {
    seoAuditor: string;
    scriptWriter: string;
    mediaDesigner: string;
    channelPublisher: string;
  };
}

export function buildCampaignFromGeneratedApp(
  app: GeneratedApp,
  workspace: Workspace
): CampaignPayloadFromApp {
  const spec = app.spec;

  const title = `Ra mắt ứng dụng ${spec.title} — Giải pháp tối ưu cho ${spec.targetAudience}`;
  const sourceContent = `Chính thức giới thiệu giải pháp công nghệ mới: ${spec.title}!

🎯 Mục tiêu: ${spec.coreGoal}

✨ Điểm nổi bật được thiết kế riêng:
${spec.features.map((f, i) => `• 0${i + 1}. ${f.name}: ${f.description}`).join('\n')}

📱 Trải nghiệm giao diện thuần Việt siêu mượt, phù hợp cho mọi thiết bị di động. Khám phá ngay phiên bản dùng thử hôm nay!`;

  const cta = `Bấm vào liên kết để trải nghiệm dùng thử ${spec.title} miễn phí và nhận ưu đãi triển khai.`;

  const variants = generateSixChannelVariants({
    masterTitle: title,
    masterContent: sourceContent,
    cta,
    tone: 'expert_share',
    policyMode: 'strict_ecommerce',
    brand: {
      ...workspace.brandProfile,
      tiktokShopProductTitle: spec.title,
    },
  });

  // Assign media preset with app branding
  const media: MediaAsset = {
    ...MEDIA_PRESETS[0],
    name: `Ảnh bìa ra mắt ${spec.title}`,
    watermarkApplied: true,
  };

  return {
    title,
    sourceContent,
    cta,
    tone: 'expert_share',
    policyMode: 'strict_ecommerce',
    media,
    variants,
    generatedApp: app,
    assignedBots: {
      seoAuditor: 'Nam (SEO & Lọc từ cấm TikTok)',
      scriptWriter: 'Trang (Nội dung & Kịch bản Viral)',
      mediaDesigner: 'Ngọc (Thiết kế Banner 1:1 & Video 9:16)',
      channelPublisher: 'Phong (Phát sóng đa kênh 6 nền tảng)',
    },
  };
}
