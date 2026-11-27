import type {
  ChannelId,
  ChannelValidationResult,
  ChannelVariant,
  CropMode,
  MediaAsset,
  PolicyMode,
  PolicyViolation,
  ToneId,
  WorkspaceBrandProfile,
} from '@/types/saas';
import { scanPolicyViolations } from './policyGuard';

export interface ChannelMeta {
  id: ChannelId;
  label: string;
  shortLabel: string;
  charLimit: number;
  mediaRequirement: string;
  safeZoneSpec: string;
  accentClass: string;
  badgeBgClass: string;
  supportsFirstComment: boolean;
  wave: 'Đợt 1 (Thực tế)' | 'Đợt 2 (Thực tế)' | 'Nháp hộp thư';
}

export const CROP_MODE_LABELS: Record<CropMode, string> = {
  smart_focus: 'Căn tâm thông minh',
  pad_blur: 'Nền mờ vừa khung',
  manual: 'Cắt thủ công',
};

export const CHANNEL_META: Record<ChannelId, ChannelMeta> = {
  facebook: {
    id: 'facebook',
    label: 'Trang Facebook',
    shortLabel: 'Facebook',
    charLimit: 2200,
    mediaRequirement: 'Ảnh dọc 4:5, vuông 1:1 hoặc thước phim dọc 9:16 kèm ảnh bìa',
    safeZoneSpec: 'Ảnh bìa Facebook: chừa 16% mép dưới/trái cho ảnh đại diện và tên trang trên điện thoại',
    accentClass: 'text-blue-600',
    badgeBgClass: 'bg-blue-50 text-blue-700 border-blue-200',
    supportsFirstComment: true,
    wave: 'Đợt 1 (Thực tế)',
  },
  tiktok: {
    id: 'tiktok',
    label: 'TikTok & TikTok Shop',
    shortLabel: 'TikTok',
    charLimit: 2200,
    mediaRequirement: 'Bắt buộc video hoặc ảnh dọc 9:16 (1080×1920 điểm ảnh)',
    safeZoneSpec: 'Vùng an toàn 9:16: 860×1180 (chừa trên 220, dưới 520, trái 60, phải 160)',
    accentClass: 'text-slate-900',
    badgeBgClass: 'bg-slate-100 text-slate-900 border-slate-300',
    supportsFirstComment: false,
    wave: 'Nháp hộp thư',
  },
  youtube: {
    id: 'youtube',
    label: 'YouTube (Video ngắn & dài)',
    shortLabel: 'YouTube',
    charLimit: 5000,
    mediaRequirement: 'Video ngắn 9:16 (tối đa 180 giây) hoặc video ngang 16:9 kèm ảnh thu nhỏ',
    safeZoneSpec: 'Ảnh thu nhỏ 16:9: tránh góc dưới-phải (vị trí thời lượng) và giữ vùng an toàn 860×1180 cho video ngắn',
    accentClass: 'text-red-600',
    badgeBgClass: 'bg-red-50 text-red-700 border-red-200',
    supportsFirstComment: true,
    wave: 'Đợt 1 (Thực tế)',
  },
  instagram: {
    id: 'instagram',
    label: 'Instagram Chuyên nghiệp',
    shortLabel: 'Instagram',
    charLimit: 2200,
    mediaRequirement: 'Bắt buộc có ảnh hoặc video (tự động chuyển sang chuẩn ảnh tương thích)',
    safeZoneSpec: 'Video dọc 9:16 dùng vùng an toàn 860×1180 · Lưới trang cá nhân 4:5 hoặc 1:1',
    accentClass: 'text-pink-600',
    badgeBgClass: 'bg-pink-50 text-pink-700 border-pink-200',
    supportsFirstComment: true,
    wave: 'Đợt 2 (Thực tế)',
  },
  threads: {
    id: 'threads',
    label: 'Threads',
    shortLabel: 'Threads',
    charLimit: 500,
    mediaRequirement: 'Ưu tiên chữ hoặc tối đa 10 ảnh/video (tự tách chuỗi khi vượt 500 ký tự)',
    safeZoneSpec: 'Khung đọc dọc gọn 4:5 · Tự đánh số thứ tự 1/N nếu vượt quá 500 ký tự',
    accentClass: 'text-zinc-900',
    badgeBgClass: 'bg-zinc-100 text-zinc-800 border-zinc-300',
    supportsFirstComment: false,
    wave: 'Đợt 2 (Thực tế)',
  },
  zalo: {
    id: 'zalo',
    label: 'Zalo Tài khoản chính thức',
    shortLabel: 'Zalo',
    charLimit: 2000,
    mediaRequirement: 'Bài viết ảnh bìa ngang 16:9 (1200×630) hoặc tin phát rộng',
    safeZoneSpec: 'Ảnh bìa Zalo: giữ nội dung chính trong vùng giữa 80% để tránh bị bo góc',
    accentClass: 'text-sky-600',
    badgeBgClass: 'bg-sky-50 text-sky-700 border-sky-200',
    supportsFirstComment: false,
    wave: 'Đợt 2 (Thực tế)',
  },
};

export const TONE_LABELS: Record<ToneId, { name: string; desc: string }> = {
  soft_sell: {
    name: 'Bán hàng khéo léo',
    desc: 'Gợi mở nhu cầu nhẹ nhàng, dẫn dắt tự nhiên không gây cảm giác ép mua',
  },
  expert_share: {
    name: 'Chia sẻ chuyên môn',
    desc: 'Phân tích từ góc nhìn chất liệu và công dụng thực tế để tăng độ tin cậy',
  },
  casual_daily: {
    name: 'Tâm sự đời thường',
    desc: 'Gần gũi như người quen chia sẻ mẹo hay mỗi ngày, hợp với TikTok và Threads',
  },
  storytelling: {
    name: 'Kể chuyện trải nghiệm',
    desc: 'Dẫn dắt bằng tình huống trước và sau khi dùng hợp lệ, giữ người xem đến cuối',
  },
  sharp_opinion: {
    name: 'Quan điểm sắc sảo',
    desc: 'Mở đầu thẳng thắn vào sai lầm thường gặp để kích thích bình luận',
  },
};

export function splitThreadsContent(text: string, limit = 490): string[] {
  const clean = text.trim();
  if (!clean) return [''];
  if (clean.length <= 500) return [clean];

  const words = clean.split(/\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > limit - 8) {
      if (current) chunks.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);

  if (chunks.length <= 1) return chunks;
  return chunks.map((chunk, i) => `(${i + 1}/${chunks.length}) ${chunk}`);
}

export function validateChannelVariant(
  variant: ChannelVariant,
  media: MediaAsset | null,
  policyMode: PolicyMode
): ChannelValidationResult {
  const meta = CHANNEL_META[variant.channel];
  const fullText = [variant.title, variant.content, variant.hashtags.join(' ')]
    .filter(Boolean)
    .join('\n');
  const charCount = variant.content.length;
  const issues: ChannelValidationResult['issues'] = [];

  if (!variant.enabled) {
    return {
      channel: variant.channel,
      severity: 'ok',
      issues: [],
      charCount,
      charLimit: meta.charLimit,
      mediaNote: 'Kênh đang tắt cho bài này',
    };
  }

  if (!variant.content.trim()) {
    issues.push({
      code: 'EMPTY_CONTENT',
      severity: 'blocking',
      message: `Nội dung cho ${meta.shortLabel} đang để trống.`,
    });
  }

  const violations: PolicyViolation[] = scanPolicyViolations(
    `${fullText}\n${variant.firstComment}`,
    policyMode
  );
  for (const v of violations) {
    issues.push({
      code: `CHINH_SACH_${v.category.toUpperCase()}`,
      severity: v.severity,
      message: `Từ "${v.term}": ${v.reason}`,
    });
  }

  if (variant.channel === 'threads') {
    const parts = splitThreadsContent(variant.content);
    if (parts.length > 1) {
      issues.push({
        code: 'THREADS_TU_TACH',
        severity: 'warning',
        message: `Vượt 500 ký tự (${charCount} ký tự) — hệ thống sẽ tự tách thành chuỗi ${parts.length} bài trên Threads.`,
      });
    }
  } else if (charCount > meta.charLimit) {
    issues.push({
      code: 'VUOT_KY_TU',
      severity: 'blocking',
      message: `Vượt giới hạn ${meta.charLimit} ký tự (${charCount}/${meta.charLimit}).`,
    });
  }

  if (variant.channel === 'instagram' && !media) {
    issues.push({
      code: 'IG_THIEU_MEDIA',
      severity: 'blocking',
      message: 'Instagram bắt buộc có ít nhất 1 hình ảnh hoặc video.',
    });
  }

  if (variant.channel === 'tiktok' && !media) {
    issues.push({
      code: 'TIKTOK_THIEU_MEDIA',
      severity: 'blocking',
      message: 'TikTok bắt buộc có video dọc hoặc bộ ảnh để đẩy vào nháp hộp thư.',
    });
  }

  if (variant.channel === 'youtube' && !media) {
    issues.push({
      code: 'YT_THIEU_MEDIA',
      severity: 'blocking',
      message: 'YouTube cần có video (tối đa 180 giây cho video ngắn hoặc khung ngang 16:9).',
    });
  }

  if (
    variant.channel === 'youtube' &&
    media &&
    media.kind === 'video' &&
    media.durationSec &&
    media.durationSec > 180 &&
    variant.youtubeFormat === 'shorts'
  ) {
    issues.push({
      code: 'YT_QUA_180S',
      severity: 'blocking',
      message: `Video dài ${media.durationSec} giây, vượt giới hạn 180 giây của YouTube video ngắn. Hãy chuyển sang Video dài hoặc cắt ngắn.`,
    });
  }

  if (
    variant.channel === 'tiktok' &&
    media &&
    media.aspectLabel !== '9:16' &&
    media.cropMode === 'manual'
  ) {
    issues.push({
      code: 'TIKTOK_TY_LE_CANH_BAO',
      severity: 'warning',
      message: 'Tệp gốc chưa phải tỷ lệ 9:16. Nên chọn Căn tâm thông minh hoặc Nền mờ vừa khung để khớp Vùng an toàn 860×1180.',
    });
  }

  if (variant.channel === 'youtube' && !variant.title.trim()) {
    issues.push({
      code: 'YT_THIEU_TIEU_DE',
      severity: 'blocking',
      message: 'YouTube bắt buộc có tiêu đề video (tối đa 100 ký tự).',
    });
  }

  const hasBlocking = issues.some((i) => i.severity === 'blocking');
  const hasWarning = issues.some((i) => i.severity === 'warning');

  return {
    channel: variant.channel,
    severity: hasBlocking ? 'blocking' : hasWarning ? 'warning' : 'ok',
    issues,
    charCount,
    charLimit: meta.charLimit,
    mediaNote: media
      ? `${media.aspectLabel} · ${CROP_MODE_LABELS[media.cropMode]}`
      : 'Chưa đính kèm hình ảnh hoặc video',
  };
}

export function generateSixChannelVariants(params: {
  masterTitle: string;
  masterContent: string;
  cta: string;
  tone: ToneId;
  policyMode: PolicyMode;
  brand: WorkspaceBrandProfile;
  existing?: Record<ChannelId, ChannelVariant>;
}): Record<ChannelId, ChannelVariant> {
  const { masterTitle, masterContent, cta, tone, brand, existing } = params;
  const cleanTitle = masterTitle.trim() || `${brand.tiktokShopProductTitle} — Gợi ý thực tế`;
  const cleanBody = masterContent.trim();
  const cleanCta = cta.trim() || 'Xem chi tiết sản phẩm chính hãng ngay bên dưới.';
  const tags = brand.defaultHashtags.length > 0 ? brand.defaultHashtags : ['#XuongDangBai', '#TikTokShopVN'];

  const toneHooks: Record<ToneId, string> = {
    soft_sell: 'Dùng thử rồi mới thấy sự khác biệt rõ rệt trong sinh hoạt hằng ngày:',
    expert_share: 'Góc nhìn thực tế từ quy trình kiểm tra chất liệu và trải nghiệm khách hàng:',
    casual_daily: 'Hôm nay tranh thủ chia sẻ nhanh món đồ mình dùng suốt tuần qua nè:',
    storytelling: 'Ban đầu mình cũng khá đắn đo, nhưng sau 7 ngày trải nghiệm thực tế:',
    sharp_opinion: 'Sai lầm phổ biến khiến nhiều người mua nhầm hàng kém bền là bỏ qua chi tiết này:',
  };

  const hook = toneHooks[tone];

  const make = (
    channel: ChannelId,
    title: string,
    content: string,
    firstComment: string,
    extraTags: string[]
  ): ChannelVariant => ({
    channel,
    enabled: existing?.[channel]?.enabled ?? true,
    title,
    content,
    firstComment,
    hashtags: Array.from(new Set([...tags, ...extraTags])).slice(0, 6),
    tiktokFormat: existing?.[channel]?.tiktokFormat ?? 'video_inbox',
    youtubeFormat: existing?.[channel]?.youtubeFormat ?? 'shorts',
    zaloFormat: existing?.[channel]?.zaloFormat ?? 'article',
    threadsParts: channel === 'threads' ? splitThreadsContent(content) : undefined,
  });

  const shortExcerpt = cleanBody.split('\n').slice(0, 2).join(' ').slice(0, 180);

  return {
    facebook: make(
      'facebook',
      cleanTitle,
      `${cleanTitle}\n\n${hook}\n${cleanBody}\n\n👉 ${cleanCta}\n— ${brand.shopName}`,
      `Đường dẫn đặt hàng chính hãng và ưu đãi dành riêng cho khách hàng ${brand.shopName} ở đây nhé!`,
      ['#DanhGiaThucTe', '#UuDaiHomNay']
    ),
    tiktok: make(
      'tiktok',
      cleanTitle.slice(0, 80),
      `${hook} ${shortExcerpt}\n\n👆 Nhấn giỏ hàng màu vàng góc trái để chọn phân loại phù hợp nhé!\n${tags.slice(0, 4).join(' ')}`,
      '',
      ['#TikTokShop', '#ChiaSeThat']
    ),
    youtube: make(
      'youtube',
      `${cleanTitle.slice(0, 75)} | ${brand.shopName}`.slice(0, 100),
      `${cleanTitle}\n\n${hook}\n${cleanBody}\n\n📌 ${cleanCta}\n#${brand.handle.replace('@', '')} #VideoNgan`,
      `Bình luận ghim: Bạn cần tư vấn phân loại phù hợp cho nhu cầu nào? Để lại lời nhắn bên dưới nhé!`,
      ['#VideoNgan', '#DanhGiaSanPham']
    ),
    instagram: make(
      'instagram',
      cleanTitle,
      `${hook}\n\n${cleanBody}\n\n✨ ${cleanCta}\n.\n.\n${tags.join(' ')}`,
      `Lưu lại bài viết để xem lại khi cần chọn mẫu phù hợp nhé ✨`,
      ['#PhongCachSong', '#GoiYHangNgay']
    ),
    threads: make(
      'threads',
      cleanTitle,
      `${hook} ${cleanBody}\n\n${cleanCta}`,
      '',
      ['#ThreadsVietNam']
    ),
    zalo: make(
      'zalo',
      `[${brand.shopName}] ${cleanTitle}`,
      `Kính gửi Quý khách hàng của ${brand.shopName},\n\n${hook}\n${cleanBody}\n\n• ${cleanCta}\n• Hỗ trợ tư vấn trực tiếp qua kênh Zalo chính thức của cửa hàng.`,
      '',
      ['#ZaloChinhThuc', '#ChamSocKhachHang']
    ),
  };
}
