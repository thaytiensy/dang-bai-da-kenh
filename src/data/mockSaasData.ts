import type { MediaAsset, PlanSpec, PlanTier } from '@/types/saas';

function makeSvgArtwork(params: {
  bgStart: string;
  bgEnd: string;
  accent: string;
  title: string;
  subtitle: string;
  badge: string;
  w: number;
  h: number;
}): string {
  const { bgStart, bgEnd, accent, title, subtitle, badge, w, h } = params;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bgStart}"/>
        <stop offset="100%" stop-color="${bgEnd}"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="42%" r="45%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#g)"/>
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    <circle cx="${w * 0.5}" cy="${h * 0.44}" r="${Math.min(w, h) * 0.25}" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
    <rect x="${w * 0.34}" y="${h * 0.30}" width="${w * 0.32}" height="${h * 0.28}" rx="28" fill="rgba(255,255,255,0.92)"/>
    <rect x="${w * 0.41}" y="${h * 0.24}" width="${w * 0.18}" height="${h * 0.08}" rx="12" fill="${accent}"/>
    <text x="${w * 0.5}" y="${h * 0.44}" font-family="system-ui,sans-serif" font-size="${Math.round(w * 0.040)}" font-weight="800" fill="#0f172a" text-anchor="middle">${badge}</text>
    <text x="${w * 0.5}" y="${h * 0.50}" font-family="system-ui,sans-serif" font-size="${Math.round(w * 0.025)}" font-weight="600" fill="#475569" text-anchor="middle">${subtitle}</text>
    <text x="${w * 0.5}" y="${h * 0.66}" font-family="system-ui,sans-serif" font-size="${Math.round(w * 0.044)}" font-weight="800" fill="#ffffff" text-anchor="middle">${title}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const PLAN_SPECS: Record<PlanTier, PlanSpec> = {
  FREE: {
    tier: 'FREE',
    name: 'Miễn phí',
    tagline: 'Dùng thử 1 cửa hàng và kiểm tra 2 kênh cơ bản',
    priceMonthlyVnd: 0,
    priceYearlyVnd: 0,
    maxWorkspaces: 1,
    maxChannels: 2,
    maxScheduledPostsPerMonth: 15,
    maxAiGenerationsPerMonth: 30,
    maxMembers: 1,
    approvalWorkflow: false,
    customWebhook: false,
    features: [
      '1 không gian cửa hàng riêng biệt',
      'Tối đa 2 kênh (Thử nghiệm hoặc Thực tế)',
      '15 bài hẹn lịch mỗi tháng',
      '30 lượt trí tuệ nhân tạo viết 6 bản / tháng',
      '1 thành viên (Chủ sở hữu)',
      'Bộ lọc chính sách và Lưới vùng an toàn',
    ],
  },
  STARTER: {
    tier: 'STARTER',
    name: 'Khởi đầu',
    tagline: 'Đủ bộ 6 kênh cho nhà bán hàng cá nhân',
    priceMonthlyVnd: 299000,
    priceYearlyVnd: 2990000,
    maxWorkspaces: 1,
    maxChannels: 6,
    maxScheduledPostsPerMonth: 120,
    maxAiGenerationsPerMonth: 300,
    maxMembers: 2,
    approvalWorkflow: false,
    customWebhook: false,
    features: [
      '1 không gian cửa hàng cô lập dữ liệu',
      'Đủ 6 kênh (Facebook, TikTok, YouTube, Instagram, Threads, Zalo)',
      '120 bài hẹn lịch mỗi tháng',
      '300 lượt sinh nội dung tự động / tháng',
      '2 thành viên cộng tác',
      'Gói đăng nhanh và Khung giờ vàng Việt Nam',
    ],
  },
  PRO: {
    tier: 'PRO',
    name: 'Chuyên nghiệp',
    tagline: 'Tối ưu cho cửa hàng tăng trưởng và đội ngũ sáng tạo',
    priceMonthlyVnd: 799000,
    priceYearlyVnd: 7990000,
    maxWorkspaces: 3,
    maxChannels: null,
    maxScheduledPostsPerMonth: 600,
    maxAiGenerationsPerMonth: 1500,
    maxMembers: 5,
    approvalWorkflow: false,
    customWebhook: false,
    badge: 'Phổ biến nhất',
    features: [
      'Tối đa 3 cửa hàng / thương hiệu độc lập',
      'Không giới hạn kênh kết nối',
      '600 bài hẹn lịch mỗi tháng',
      '1.500 lượt sinh nội dung tự động / tháng',
      '5 thành viên (Quản trị viên / Biên tập / Người xem)',
      'Tự động Căn tâm thông minh và Dấu bản quyền riêng',
    ],
  },
  BUSINESS: {
    tier: 'BUSINESS',
    name: 'Doanh nghiệp',
    tagline: 'Quy trình duyệt bài chặt chẽ và không giới hạn quy mô',
    priceMonthlyVnd: 1990000,
    priceYearlyVnd: 19900000,
    maxWorkspaces: null,
    maxChannels: null,
    maxScheduledPostsPerMonth: null,
    maxAiGenerationsPerMonth: null,
    maxMembers: 10,
    approvalWorkflow: true,
    customWebhook: true,
    badge: 'Đội ngũ lớn',
    features: [
      'Không giới hạn không gian cửa hàng và kênh',
      'Không giới hạn bài đăng và lượt viết tự động',
      '10 thành viên mỗi không gian làm việc',
      'Quy trình duyệt bài (Chờ duyệt → Đã duyệt)',
      'Cổng kết nối riêng và xuất báo cáo kiểm tra',
      'Ưu tiên hàng đợi đăng đa kênh',
    ],
  },
};

export const GOLDEN_HOURS_UTC7 = [
  { time: '07:30', label: '07:30 · Đón người xem buổi sáng', note: 'Phù hợp Zalo, Threads, Facebook buổi sáng' },
  { time: '11:30', label: '11:30 · Giờ nghỉ trưa', note: 'Tỷ lệ bấm giỏ hàng và xem video ngắn tăng cao' },
  { time: '19:30', label: '19:30 · Giờ vàng TikTok & Facebook', note: 'Đỉnh lượt xem buổi tối giờ Việt Nam' },
  { time: '20:30', label: '20:30 · Giờ cao điểm tối', note: 'Phù hợp video đánh giá thực tế và chốt đơn' },
  { time: '21:15', label: '21:15 · Phiên mua sắm tối muộn', note: 'Tỷ lệ chuyển đổi TikTok Shop cao' },
];

export const MEDIA_PRESETS: MediaAsset[] = [
  {
    id: 'media-vertical-916',
    name: 'tinh-chat-b5-khung-doc-9x16.mp4',
    kind: 'video',
    url: makeSvgArtwork({
      bgStart: '#1e1b4b',
      bgEnd: '#4338ca',
      accent: '#f59e0b',
      title: 'Dưỡng Ẩm Dịu Nhẹ B5',
      subtitle: 'Chuẩn khung dọc 9:16',
      badge: 'VIDEO 9:16',
      w: 1080,
      h: 1920,
    }),
    width: 1080,
    height: 1920,
    durationSec: 42,
    aspectLabel: '9:16',
    cropMode: 'smart_focus',
    manualFocusX: 50,
    manualFocusY: 45,
    coverApplied: true,
    watermarkApplied: true,
  },
  {
    id: 'media-square-11',
    name: 'bo-cham-soc-da-1x1.jpg',
    kind: 'image',
    url: makeSvgArtwork({
      bgStart: '#0f172a',
      bgEnd: '#0f766e',
      accent: '#10b981',
      title: 'Bộ Chăm Da Hằng Ngày',
      subtitle: 'Ảnh sản phẩm vuông 1:1',
      badge: 'ẢNH 1:1',
      w: 1080,
      h: 1080,
    }),
    width: 1080,
    height: 1080,
    aspectLabel: '1:1',
    cropMode: 'pad_blur',
    manualFocusX: 50,
    manualFocusY: 50,
    coverApplied: true,
    watermarkApplied: true,
  },
  {
    id: 'media-landscape-169',
    name: 'dap-hop-san-pham-16x9.mp4',
    kind: 'video',
    url: makeSvgArtwork({
      bgStart: '#31102f',
      bgEnd: '#9f1239',
      accent: '#fb7185',
      title: 'Đập Hộp Chi Tiết & So Sánh',
      subtitle: 'Ảnh thu nhỏ 16:9 YouTube / Zalo',
      badge: 'VIDEO 16:9',
      w: 1280,
      h: 720,
    }),
    width: 1280,
    height: 720,
    durationSec: 195,
    aspectLabel: '16:9',
    cropMode: 'smart_focus',
    manualFocusX: 50,
    manualFocusY: 50,
    coverApplied: true,
    watermarkApplied: false,
  },
];

