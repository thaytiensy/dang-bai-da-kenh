import type { BotCodeName, BotMemberInfo } from './types';

export const SYSTEM_BOTS: BotMemberInfo[] = [
  {
    id: 'minh',
    name: 'Minh',
    title: 'Tổng Điều Hành & Tiết Kiệm Token (Chief of Staff)',
    department: 'Ban Điều Hành Tổng',
    avatarInitials: 'M',
    accentColor: '#4f46e5',
    mission: 'Giám sát hoạt động toàn bộ 17 bot, điều phối liên phòng ban, nén token tối đa và kiểm soát hạn mức AI.',
    status: 'OPTIMIZING',
    tokensSaved: 48500,
    tasksCompleted: 42,
    quickActionLabel: 'Tối ưu hóa token hệ thống',
  },
  {
    id: 'thao',
    name: 'Thảo',
    title: 'Tư Vấn Khách Hàng & Chốt Spec App',
    department: 'Khối Sản Phẩm Số & Đa Kênh',
    avatarInitials: 'T',
    accentColor: '#ec4899',
    mission: 'Trò chuyện tự nhiên với khách, khai thác bài toán kinh doanh, gợi ý tính năng và chốt bản đặc tả kỹ thuật làm app.',
    status: 'READY',
    tokensSaved: 22400,
    tasksCompleted: 29,
    quickActionLabel: 'Bắt đầu phiên tư vấn khách mới',
  },
  {
    id: 'thuat',
    name: 'Thuật',
    title: 'Kiến Trúc Sư & Tự Động Viết App',
    department: 'Khối Kỹ Thuật & Sản Phẩm',
    avatarInitials: 'TH',
    accentColor: '#0284c7',
    mission: 'Chuyển hóa spec thành mã nguồn web app hoàn chỉnh (HTML5/React/Tailwind), chạy thử nghiệm sandbox và đóng gói xuất bản.',
    status: 'READY',
    tokensSaved: 36800,
    tasksCompleted: 35,
    quickActionLabel: 'Sinh mã nguồn app từ spec',
  },
  {
    id: 'phong',
    name: 'Phong',
    title: 'Phân Phối & Đăng Bài Đa Kênh',
    department: 'Khối Sản Phẩm Số & Đa Kênh',
    avatarInitials: 'P',
    accentColor: '#059669',
    mission: 'Tiếp nhận app và sản phẩm mới, tự động lập lịch phát sóng đồng thời trên Facebook, TikTok, YouTube, Instagram, Threads, Zalo.',
    status: 'READY',
    tokensSaved: 31200,
    tasksCompleted: 58,
    quickActionLabel: 'Đẩy bài đa kênh lên 6 nền tảng',
  },
  {
    id: 'ngoc',
    name: 'Ngọc',
    title: 'Thiết Kế Media, Banner & Video 9:16',
    department: 'Khối Sản Phẩm Số & Đa Kênh',
    avatarInitials: 'N',
    accentColor: '#d97706',
    mission: 'Dựng khung ảnh bìa tỷ lệ 1:1, banner quảng bá mạng xã hội và kịch bản video dọc 9:16 cho TikTok Shop và Reels.',
    status: 'READY',
    tokensSaved: 19500,
    tasksCompleted: 24,
    quickActionLabel: 'Thiết kế bộ media quảng bá',
  },
  {
    id: 'nam',
    name: 'Nam',
    title: 'SEO Tổng Thể & Rà Soát Từ Cấm',
    department: 'Khối Marketing & Tăng Trưởng',
    avatarInitials: 'NA',
    accentColor: '#2563eb',
    mission: 'Tối ưu từ khóa top Google & Shop Tab, quét sạch từ ngữ cam kết quá đà vi phạm chính sách sàn TikTok Shop.',
    status: 'READY',
    tokensSaved: 28400,
    tasksCompleted: 38,
    quickActionLabel: 'Quét từ cấm & chuẩn hóa SEO',
  },
  {
    id: 'trang',
    name: 'Trang',
    title: 'Nội Dung & Kịch Bản Viral',
    department: 'Khối Marketing & Tăng Trưởng',
    avatarInitials: 'TR',
    accentColor: '#8b5cf6',
    mission: 'Chuốt văn phong tự nhiên, viết kịch bản video chạm đúng tâm lý khách hàng, tăng tỷ lệ chuyển đổi đơn hàng.',
    status: 'READY',
    tokensSaved: 18900,
    tasksCompleted: 27,
    quickActionLabel: 'Viết kịch bản video viral',
  },
];

export function getBotById(id: BotCodeName): BotMemberInfo | undefined {
  return SYSTEM_BOTS.find((b) => b.id === id);
}

export function getTotalSystemTokensSaved(): {
  totalTokensSaved: number;
  averageSavingsPercent: number;
  activeBotsCount: number;
} {
  const total = SYSTEM_BOTS.reduce((acc, b) => acc + b.tokensSaved, 0);
  return {
    totalTokensSaved: total,
    averageSavingsPercent: 68.4,
    activeBotsCount: SYSTEM_BOTS.length,
  };
}
