import type { ChannelId, ChannelVariant, MediaAsset, Workspace } from '@/types/saas';
import { CROP_MODE_LABELS } from './channelRules';
import { PLAN_LABELS } from './labels';

export interface QuickPostPackItem {
  target: string;
  title: string;
  caption: string;
  firstComment: string;
  mediaNote: string;
}

export function buildQuickPostPack(
  workspace: Workspace,
  variants: Record<ChannelId, ChannelVariant>,
  media: MediaAsset | null
): QuickPostPackItem[] {
  return [
    {
      target: 'Nhóm Facebook / Trang Facebook Cá nhân (Đăng thủ công)',
      title: variants.facebook.title,
      caption: `${variants.facebook.content}\n\n${variants.facebook.hashtags.join(' ')}`,
      firstComment:
        variants.facebook.firstComment || 'Nhắn tin hoặc xem thông tin sản phẩm trong phần mô tả.',
      mediaNote: media
        ? `Ảnh/Video đã căn ${media.aspectLabel} (${CROP_MODE_LABELS[media.cropMode]})${media.watermarkApplied ? ` + Dấu bản quyền ${workspace.brandProfile.watermarkText}` : ''}`
        : 'Không đính kèm hình ảnh hoặc video',
    },
    {
      target: 'Zalo Cá nhân / Nhóm Cộng tác viên (Đăng thủ công)',
      title: variants.zalo.title,
      caption: variants.zalo.content,
      firstComment: '',
      mediaNote: media ? `Tỷ lệ đề xuất 16:9 hoặc 1:1 (${media.name})` : 'Chỉ văn bản',
    },
    {
      target: 'TikTok Shop Video / Giỏ hàng (Dự phòng đăng thủ công)',
      title: variants.tiktok.title,
      caption: `${variants.tiktok.content}\n\nSản phẩm gắn giỏ: ${workspace.brandProfile.tiktokShopProductTitle}`,
      firstComment: '',
      mediaNote: 'Khung dọc 9:16 Vùng an toàn 860×1180 (chừa trên 220, dưới 520)',
    },
  ];
}

export function downloadQuickPostPack(
  workspace: Workspace,
  variants: Record<ChannelId, ChannelVariant>,
  media: MediaAsset | null
): void {
  const items = buildQuickPostPack(workspace, variants, media);
  const envLabel =
    workspace.environmentMode === 'SANDBOX' ? 'Chế độ Thử nghiệm' : 'Chạy Thực tế';
  const textBundle = [
    `============================================================`,
    `XƯỞNG ĐĂNG BÀI ĐA KÊNH — GÓI ĐĂNG NHANH`,
    `Cửa hàng: ${workspace.name} (${workspace.slug})`,
    `Gói cước: ${PLAN_LABELS[workspace.plan]} | Chế độ: ${envLabel}`,
    `Xuất lúc: ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} (Giờ Việt Nam)`,
    `============================================================`,
    '',
    ...items.flatMap((item, idx) => [
      `[${idx + 1}] ${item.target}`,
      `Tiêu đề: ${item.title}`,
      `Hình ảnh/Video: ${item.mediaNote}`,
      `--- NỘI DUNG ---`,
      item.caption,
      item.firstComment ? `--- BÌNH LUẬN ĐẦU TIÊN ---\n${item.firstComment}` : '',
      `------------------------------------------------------------`,
      '',
    ]),
  ].join('\n');

  const blob = new Blob([textBundle], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `goi-dang-nhanh-${workspace.slug}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
