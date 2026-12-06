import type { BotCodeName, BotMemberInfo } from './types';

export interface WorkspaceFleetCounters {
  generatedAppsCount: number;
  postsCount: number;
  postsWithMediaCount: number;
  variantsCount: number;
  succeededJobsCount: number;
  aiGenerationsCount: number;
  publishedDestinationsCount: number;
}

export const SYSTEM_BOTS: BotMemberInfo[] = [
  {
    id: 'minh',
    name: 'Minh',
    title: 'Tổng Điều Hành & Tiết Kiệm Token (Chief of Staff)',
    department: 'Ban Điều Hành Tổng',
    avatarInitials: 'M',
    accentColor: '#4f46e5',
    mission:
      'Giám sát hoạt động toàn bộ đội ngũ bot, điều phối liên phòng ban, nén ngữ cảnh tiết kiệm token và kiểm soát hạn mức AI.',
    status: 'OPTIMIZING',
    tokensSaved: 0,
    tasksCompleted: 0,
    quickActionLabel: 'Đồng bộ số liệu hệ thống',
  },
  {
    id: 'thao',
    name: 'Thảo',
    title: 'Tư Vấn Khách Hàng & Chốt Spec App',
    department: 'Khối Sản Phẩm Số & Đa Kênh',
    avatarInitials: 'T',
    accentColor: '#ec4899',
    mission:
      'Trò chuyện tự nhiên với khách, khai thác bài toán kinh doanh, gợi ý tính năng và chốt bản đặc tả kỹ thuật làm app.',
    status: 'READY',
    tokensSaved: 0,
    tasksCompleted: 0,
    quickActionLabel: 'Bắt đầu phiên tư vấn khách mới',
  },
  {
    id: 'thuat',
    name: 'Thuật',
    title: 'Kiến Trúc Sư & Tự Động Viết App',
    department: 'Khối Kỹ Thuật & Sản Phẩm',
    avatarInitials: 'TH',
    accentColor: '#0284c7',
    mission:
      'Chuyển hóa spec thành mã nguồn web app hoàn chỉnh (HTML5/React/Tailwind), lưu trữ Postgres và đóng gói xuất bản.',
    status: 'READY',
    tokensSaved: 0,
    tasksCompleted: 0,
    quickActionLabel: 'Sinh mã nguồn app & lưu DB',
  },
  {
    id: 'phong',
    name: 'Phong',
    title: 'Phân Phối & Đăng Bài Đa Kênh',
    department: 'Khối Sản Phẩm Số & Đa Kênh',
    avatarInitials: 'P',
    accentColor: '#059669',
    mission:
      'Tiếp nhận app và sản phẩm mới, tự động lập lịch phát sóng đồng thời trên Facebook, TikTok, YouTube, Instagram, Threads, Zalo.',
    status: 'READY',
    tokensSaved: 0,
    tasksCompleted: 0,
    quickActionLabel: 'Đẩy bài đa kênh lên 6 nền tảng',
  },
  {
    id: 'ngoc',
    name: 'Ngọc',
    title: 'Thiết Kế Media, Banner & Video 9:16',
    department: 'Khối Sản Phẩm Số & Đa Kênh',
    avatarInitials: 'N',
    accentColor: '#d97706',
    mission:
      'Dựng ảnh bìa 1:1 chuẩn thương hiệu, tải lên kho lưu trữ Blob và gắn vào bài viết đa kênh.',
    status: 'READY',
    tokensSaved: 0,
    tasksCompleted: 0,
    quickActionLabel: 'Tạo & lưu ảnh bìa lên Blob',
  },
  {
    id: 'nam',
    name: 'Nam',
    title: 'SEO Tổng Thể & Rà Soát Từ Cấm',
    department: 'Khối Marketing & Tăng Trưởng',
    avatarInitials: 'NA',
    accentColor: '#2563eb',
    mission:
      'Tối ưu từ khóa top Google & Shop Tab, quét sạch từ ngữ cam kết quá đà vi phạm chính sách sàn TikTok Shop.',
    status: 'READY',
    tokensSaved: 0,
    tasksCompleted: 0,
    quickActionLabel: 'Quét từ cấm & chuẩn hóa SEO',
  },
  {
    id: 'trang',
    name: 'Trang',
    title: 'Nội Dung & Kịch Bản Viral',
    department: 'Khối Marketing & Tăng Trưởng',
    avatarInitials: 'TR',
    accentColor: '#8b5cf6',
    mission:
      'Chuốt văn phong tự nhiên, viết kịch bản video 6 kênh chạm đúng tâm lý khách hàng, tăng tỷ lệ chuyển đổi đơn hàng.',
    status: 'READY',
    tokensSaved: 0,
    tasksCompleted: 0,
    quickActionLabel: 'Sinh kịch bản 6 kênh sang Xưởng',
  },
];

export function computeBotFleetFromStats(stats: WorkspaceFleetCounters): BotMemberInfo[] {
  const mapTaskAndTokens: Record<BotCodeName, { tasks: number; tokens: number }> = {
    minh: {
      tasks:
        stats.generatedAppsCount +
        stats.postsCount +
        stats.succeededJobsCount +
        stats.publishedDestinationsCount,
      tokens: stats.aiGenerationsCount * 950 + stats.generatedAppsCount * 1400,
    },
    thao: {
      tasks: stats.generatedAppsCount,
      tokens: stats.generatedAppsCount * 750,
    },
    thuat: {
      tasks: stats.generatedAppsCount,
      tokens: stats.generatedAppsCount * 1800,
    },
    phong: {
      tasks: stats.succeededJobsCount + stats.publishedDestinationsCount,
      tokens: stats.succeededJobsCount * 420,
    },
    ngoc: {
      tasks: stats.postsWithMediaCount,
      tokens: stats.postsWithMediaCount * 380,
    },
    nam: {
      tasks: stats.postsCount,
      tokens: stats.postsCount * 510,
    },
    trang: {
      tasks: stats.variantsCount,
      tokens: stats.variantsCount * 320,
    },
  };

  return SYSTEM_BOTS.map((bot) => ({
    ...bot,
    tasksCompleted: mapTaskAndTokens[bot.id].tasks,
    tokensSaved: mapTaskAndTokens[bot.id].tokens,
  }));
}

export function getBotById(id: BotCodeName): BotMemberInfo | undefined {
  return SYSTEM_BOTS.find((b) => b.id === id);
}

export function getTotalSystemTokensSaved(bots: BotMemberInfo[] = SYSTEM_BOTS): {
  totalTokensSaved: number;
  averageSavingsPercent: number;
  activeBotsCount: number;
} {
  const total = bots.reduce((acc, b) => acc + b.tokensSaved, 0);
  const totalTasks = bots.reduce((acc, b) => acc + b.tasksCompleted, 0);
  return {
    totalTokensSaved: total,
    averageSavingsPercent: totalTasks > 0 ? 68 : 0,
    activeBotsCount: bots.length,
  };
}
