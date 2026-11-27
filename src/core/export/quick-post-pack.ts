import {
  ChannelId,
  ManualChannelId,
  MANUAL_CHANNEL_IDS,
  WorkspaceBrandContext,
} from '../types';
import {
  GeneratedChannelVariant,
  MultiChannelGenerationResult,
} from '../ai/content-engine';
import { PolicyWarning } from '../ai/policy-guard';
import {
  buildChannelMediaPlan,
  ChannelMediaProcessingPlan,
  CropMode,
} from '../media/media-processor';
import { MediaAssetInput } from '../media/media-spec';

export type QuickPostTargetChannel = ManualChannelId | ChannelId;

export interface DownloadableMediaInput extends MediaAssetInput {
  downloadUrl: string;
}

export interface QuickPostMediaFile {
  assetId: string;
  filename: string;
  downloadUrl: string;
  sourceMimeType: string;
  outputMimeType: string;
  requiresJpegConversion: boolean;
  targetDimensions: { width: number; height: number };
  processingPlan: ChannelMediaProcessingPlan;
}

export interface QuickPostChannelItem {
  channel: QuickPostTargetChannel;
  channelSlug: string;
  channelLabel: string;
  markdownFileName: string;
  mappedBaseChannel: ChannelId;
  policyMode: string;
  policyModeLabel: string;
  titleOrHook: string;
  captionReadyToCopy: string;
  script?: string;
  textOnScreen?: string;
  firstCommentText?: string;
  altText?: string;
  hashtags: string[];
  policyWarnings: PolicyWarning[];
  mediaFiles: QuickPostMediaFile[];
  postingChecklist: string[];
}

export interface QuickPostPack {
  schemaVersion: '1.0.0';
  packId: string;
  workspaceId: string;
  brandName: string;
  toneId: string;
  toneLabel: string;
  createdAt: string;
  items: QuickPostChannelItem[];
}

export interface QuickPostExportFile {
  filename: string;
  mimeType: 'application/json' | 'text/markdown';
  channel?: QuickPostTargetChannel;
  content: string;
}

export interface QuickPostPackOutput {
  pack: QuickPostPack;
  jsonFileName: 'goi-dang-nhanh.json';
  markdownFileName: 'goi-dang-nhanh.md';
  channelFiles: Record<string, string>;
  files: QuickPostExportFile[];
  json: string;
  markdown: string;
}

export interface GenerateQuickPostPackInput {
  packId?: string;
  workspaceBrandContext: WorkspaceBrandContext;
  generationResult: MultiChannelGenerationResult;
  mediaAssets?: DownloadableMediaInput[];
  targetChannels?: QuickPostTargetChannel[];
  cropMode?: CropMode;
  coverHookText?: string;
}

const CHANNEL_MAPPING: Record<
  QuickPostTargetChannel,
  { slug: string; label: string; base: ChannelId; checklist: string[] }
> = {
  fb_group: {
    slug: 'nhom-facebook',
    label: 'Nhóm Facebook',
    base: 'facebook',
    checklist: [
      'Tải ảnh hoặc video đã tối ưu kích thước từ danh sách bên dưới.',
      'Dán nội dung bài viết vào khung đăng bài mới trong nhóm (không chèn liên kết trần trong thân bài).',
      'Nếu có liên kết sản phẩm hoặc trang giới thiệu, dán vào phần bình luận đầu tiên ngay sau khi bài được duyệt.',
    ],
  },
  fb_personal: {
    slug: 'facebook-ca-nhan',
    label: 'Facebook cá nhân',
    base: 'facebook',
    checklist: [
      'Tải ảnh hoặc video đã căn chỉnh đúng tỷ lệ.',
      'Đăng bài viết lên trang cá nhân ở chế độ công khai hoặc bạn bè.',
      'Gắn liên kết chi tiết ở bình luận đầu tiên để giữ lượt tiếp cận tự nhiên.',
    ],
  },
  zalo_personal: {
    slug: 'zalo-ca-nhan',
    label: 'Zalo cá nhân / Nhắn tin khách quen',
    base: 'zalo',
    checklist: [
      'Tải ảnh hoặc video đã nén gọn (dưới 5 MB đối với ảnh).',
      'Sao chép tin nhắn ngắn và gửi trực tiếp trong khung trò chuyện hoặc đăng Nhật ký Zalo.',
      'Kiểm tra lại giá bán và thông số cho khớp với tồn kho hiện tại.',
    ],
  },
  tiktok_shop_cart: {
    slug: 'tiktok-gio-hang',
    label: 'TikTok gắn giỏ hàng',
    base: 'tiktok',
    checklist: [
      'Tải video dọc 9:16 (1080×1920) đã căn chữ và logo gọn trong vùng an toàn 860×1180.',
      'Mở ứng dụng hoặc trình quản lý TikTok -> tải video lên -> chọn Thêm liên kết -> gắn sản phẩm từ giỏ hàng.',
      'Dán phần mô tả và bộ thẻ chủ đề đã qua kiểm duyệt chế độ bán hàng nghiêm ngặt.',
    ],
  },
  facebook: {
    slug: 'trang-facebook',
    label: 'Trang Facebook',
    base: 'facebook',
    checklist: ['Tải ảnh hoặc video và đăng qua Trang Facebook hoặc bộ hẹn giờ đăng bài.'],
  },
  tiktok: {
    slug: 'tiktok',
    label: 'TikTok',
    base: 'tiktok',
    checklist: ['Tải video 9:16 đúng vùng an toàn và dán mô tả cùng thẻ chủ đề tìm kiếm.'],
  },
  youtube_shorts: {
    slug: 'youtube-ngan',
    label: 'YouTube (Video ngắn)',
    base: 'youtube_shorts',
    checklist: ['Tải video tối đa 180 giây, đặt tiêu đề dưới 60 ký tự và gắn thẻ #shorts.'],
  },
  zalo: {
    slug: 'zalo-doanh-nghiep',
    label: 'Zalo (Tài khoản doanh nghiệp)',
    base: 'zalo',
    checklist: ['Đăng bài viết hoặc gửi tin nhắn chăm sóc qua tài khoản Zalo doanh nghiệp.'],
  },
  instagram: {
    slug: 'instagram',
    label: 'Instagram',
    base: 'instagram',
    checklist: ['Sử dụng ảnh định dạng JPEG đã chuyển đổi sẵn và điền mô tả ảnh hỗ trợ tìm kiếm.'],
  },
  threads: {
    slug: 'threads',
    label: 'Threads',
    base: 'threads',
    checklist: ['Đăng theo từng đoạn tối đa 500 ký tự (bài dài sẽ tự tách thành chuỗi trả lời liên tiếp).'],
  },
};

function renderChannelSection(item: QuickPostChannelItem): string[] {
  const lines: string[] = [];
  lines.push(`## ${item.channelLabel}`);
  lines.push(`- **Chế độ kiểm duyệt:** ${item.policyModeLabel}`);
  if (item.titleOrHook) {
    lines.push(`- **Câu mở đầu / Tiêu đề:** ${item.titleOrHook}`);
  }
  if (item.textOnScreen) {
    lines.push(`- **Chữ hiển thị trên video:** ${item.textOnScreen}`);
  }
  lines.push('');
  lines.push('### Nội dung sao chép nhanh');
  lines.push('```text');
  lines.push(item.captionReadyToCopy);
  lines.push('```');

  if (item.script) {
    lines.push('');
    lines.push('### Kịch bản đọc / quay');
    lines.push('```text');
    lines.push(item.script);
    lines.push('```');
  }

  if (item.firstCommentText) {
    lines.push('');
    lines.push(`- **Bình luận đầu tiên:** ${item.firstCommentText}`);
  }
  if (item.altText) {
    lines.push(`- **Mô tả ảnh (hỗ trợ tìm kiếm):** ${item.altText}`);
  }

  if (item.policyWarnings.length > 0) {
    lines.push('');
    lines.push('### Cảnh báo chính sách');
    for (const w of item.policyWarnings) {
      lines.push(`- [${w.severityLabel}] \`${w.matchedText}\` — ${w.reason}`);
    }
  }

  lines.push('');
  lines.push('### Danh sách tải ảnh và video');
  if (item.mediaFiles.length === 0) {
    lines.push('- *(Chưa đính kèm tệp ảnh hoặc video)*');
  } else {
    for (const m of item.mediaFiles) {
      lines.push(
        `- **${m.filename}** (${m.outputMimeType}, ${m.targetDimensions.width}×${m.targetDimensions.height}) — [Tải về](${m.downloadUrl})${m.requiresJpegConversion ? ' *(tự động chuyển PNG sang JPEG)*' : ''}`
      );
    }
  }

  lines.push('');
  lines.push('### Các bước thực hiện');
  item.postingChecklist.forEach((step, i) => {
    lines.push(`${i + 1}. ${step}`);
  });
  lines.push('');
  return lines;
}

function renderSingleChannelMarkdown(
  pack: QuickPostPack,
  item: QuickPostChannelItem
): string {
  const header = [
    `# Gói Đăng Nhanh — ${item.channelLabel} (${pack.brandName})`,
    '',
    `- **Mã gói:** \`${pack.packId}\``,
    `- **Giọng điệu:** ${pack.toneLabel}`,
    `- **Thời gian tạo:** ${pack.createdAt}`,
    '',
    '---',
    '',
  ];
  return [...header, ...renderChannelSection(item)].join('\n').trim() + '\n';
}

function renderMarkdownGuide(pack: QuickPostPack): string {
  const lines: string[] = [
    `# Gói Đăng Nhanh — ${pack.brandName}`,
    '',
    `- **Mã gói:** \`${pack.packId}\``,
    `- **Không gian làm việc:** \`${pack.workspaceId}\``,
    `- **Giọng điệu:** ${pack.toneLabel}`,
    `- **Thời gian tạo:** ${pack.createdAt}`,
    '',
    '---',
    '',
  ];

  for (const item of pack.items) {
    lines.push(...renderChannelSection(item));
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function generateQuickPostPack(
  input: GenerateQuickPostPackInput
): QuickPostPackOutput {
  const targets: QuickPostTargetChannel[] = input.targetChannels?.length
    ? input.targetChannels
    : [...MANUAL_CHANNEL_IDS];

  const createdAt = new Date().toISOString();
  const packId =
    input.packId ??
    `goi_${input.workspaceBrandContext.workspaceId}_${Date.now()}`;

  const items: QuickPostChannelItem[] = targets.map((channel) => {
    const meta = CHANNEL_MAPPING[channel];
    const variant: GeneratedChannelVariant | undefined =
      input.generationResult.variants[meta.base];

    if (!variant) {
      throw new Error(
        `Thiếu nội dung đã tạo cho kênh nền "${meta.base}" (cần cho kênh "${meta.label}").`
      );
    }

    const mediaFiles: QuickPostMediaFile[] = (input.mediaAssets ?? []).map(
      (asset, idx) => {
        const plan = buildChannelMediaPlan({
          asset,
          channel: meta.base,
          cropMode: input.cropMode ?? 'smart_focus',
          coverHookText:
            input.coverHookText ??
            variant.extraSeoFields.textOnScreen ??
            variant.titleOrCover ??
            variant.hook,
          logo: input.workspaceBrandContext.logo,
        });

        return {
          assetId: asset.id ?? `tep_${idx + 1}`,
          filename: asset.filename,
          downloadUrl: asset.downloadUrl,
          sourceMimeType: asset.mimeType,
          outputMimeType: plan.targetOutputMime,
          requiresJpegConversion: plan.requiresJpegConversion,
          targetDimensions: plan.targetDimensions,
          processingPlan: plan,
        };
      }
    );

    const captionReadyToCopy =
      variant.threadParts && variant.threadParts.length > 1
        ? variant.threadParts.join('\n\n---\n\n')
        : variant.content;

    return {
      channel,
      channelSlug: meta.slug,
      channelLabel: meta.label,
      markdownFileName: `goi-dang-nhanh-${meta.slug}.md`,
      mappedBaseChannel: meta.base,
      policyMode: variant.policyMode,
      policyModeLabel: variant.policyModeLabel,
      titleOrHook: variant.titleOrCover ?? variant.hook,
      captionReadyToCopy,
      script: variant.script,
      textOnScreen: variant.extraSeoFields.textOnScreen,
      firstCommentText: variant.extraSeoFields.firstComment,
      altText: variant.extraSeoFields.altText,
      hashtags: variant.hashtags,
      policyWarnings: variant.policyCheck.warnings,
      mediaFiles,
      postingChecklist: meta.checklist,
    };
  });

  const pack: QuickPostPack = {
    schemaVersion: '1.0.0',
    packId,
    workspaceId: input.workspaceBrandContext.workspaceId,
    brandName: input.workspaceBrandContext.brandName,
    toneId: input.generationResult.toneId,
    toneLabel: input.generationResult.toneLabel,
    createdAt,
    items,
  };

  const json = JSON.stringify(pack, null, 2);
  const markdown = renderMarkdownGuide(pack);
  const channelFiles: Record<string, string> = {};
  const files: QuickPostExportFile[] = [
    {
      filename: 'goi-dang-nhanh.json',
      mimeType: 'application/json',
      content: json,
    },
    {
      filename: 'goi-dang-nhanh.md',
      mimeType: 'text/markdown',
      content: markdown,
    },
  ];

  for (const item of items) {
    const channelMd = renderSingleChannelMarkdown(pack, item);
    channelFiles[item.markdownFileName] = channelMd;
    files.push({
      filename: item.markdownFileName,
      mimeType: 'text/markdown',
      channel: item.channel,
      content: channelMd,
    });
  }

  return {
    pack,
    jsonFileName: 'goi-dang-nhanh.json',
    markdownFileName: 'goi-dang-nhanh.md',
    channelFiles,
    files,
    json,
    markdown,
  };
}
