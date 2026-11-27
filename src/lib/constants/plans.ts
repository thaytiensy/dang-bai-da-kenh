import type { ChannelId, PlanTier, SubscriptionPlan, ToneId, WorkspaceRole } from '@/types/omni';

export const SUBSCRIPTION_PLANS: Record<PlanTier, SubscriptionPlan> = {
  FREE: {
    tier: 'FREE',
    name: 'Miễn phí',
    monthlyPriceVnd: 0,
    maxWorkspaces: 1,
    maxChannels: 2,
    maxScheduledPostsPerMonth: 15,
    maxAiGenerationsPerMonth: 30,
    maxMembers: 1,
    approvalWorkflowEnabled: false,
    customWebhookEnabled: false,
    features: [
      '1 không gian làm việc riêng biệt',
      'Kết nối tối đa 2 kênh (chạy thử hoặc chạy thật)',
      '15 bài hẹn lịch mỗi tháng',
      '30 lượt AI tối ưu nội dung 3 lớp mỗi tháng',
      '1 thành viên (Chủ sở hữu)',
    ],
  },
  STARTER: {
    tier: 'STARTER',
    name: 'Khởi đầu',
    monthlyPriceVnd: 299_000,
    maxWorkspaces: 1,
    maxChannels: 6,
    maxScheduledPostsPerMonth: 120,
    maxAiGenerationsPerMonth: 300,
    maxMembers: 2,
    approvalWorkflowEnabled: false,
    customWebhookEnabled: false,
    features: [
      '1 không gian làm việc thương hiệu',
      'Kết nối đủ 6 kênh (Facebook, TikTok, YouTube, Zalo, Instagram, Threads)',
      '120 bài hẹn lịch mỗi tháng',
      '300 lượt AI 3 lớp kèm kiểm tra chính sách mỗi tháng',
      'Tối đa 2 thành viên cùng cộng tác',
    ],
  },
  PRO: {
    tier: 'PRO',
    name: 'Chuyên nghiệp',
    monthlyPriceVnd: 799_000,
    maxWorkspaces: 3,
    maxChannels: null,
    maxScheduledPostsPerMonth: 600,
    maxAiGenerationsPerMonth: 1500,
    maxMembers: 5,
    approvalWorkflowEnabled: false,
    customWebhookEnabled: false,
    features: [
      'Tối đa 3 không gian làm việc độc lập',
      'Không giới hạn số kênh kết nối',
      '600 bài hẹn lịch mỗi tháng',
      '1.500 lượt AI 3 lớp mỗi tháng',
      'Tối đa 5 thành viên với phân quyền đầy đủ',
    ],
  },
  BUSINESS: {
    tier: 'BUSINESS',
    name: 'Doanh nghiệp',
    monthlyPriceVnd: 1_990_000,
    maxWorkspaces: null,
    maxChannels: null,
    maxScheduledPostsPerMonth: null,
    maxAiGenerationsPerMonth: null,
    maxMembers: 10,
    approvalWorkflowEnabled: true,
    customWebhookEnabled: true,
    features: [
      'Không giới hạn không gian làm việc, kênh và bài đăng',
      'Không giới hạn lượt AI 3 lớp theo hồ sơ thương hiệu',
      'Quy trình duyệt bài (Chờ duyệt → Đã duyệt)',
      'Tích hợp kết nối tự động riêng và tối đa 10 thành viên',
    ],
  },
};

export const ROLE_RANK: Record<WorkspaceRole, number> = {
  VIEWER: 1,
  EDITOR: 2,
  ADMIN: 3,
  OWNER: 4,
};

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  OWNER: 'Chủ sở hữu',
  ADMIN: 'Quản trị viên',
  EDITOR: 'Biên tập viên',
  VIEWER: 'Người xem',
};

export interface ChannelSpec {
  id: ChannelId;
  label: string;
  maxChars: number;
  supportsFirstComment: boolean;
  supportsThreadSplit: boolean;
  liveWave: 1 | 2;
}

export const CHANNEL_SPECS: Record<ChannelId, ChannelSpec> = {
  facebook: {
    id: 'facebook',
    label: 'Facebook',
    maxChars: 63206,
    supportsFirstComment: true,
    supportsThreadSplit: false,
    liveWave: 1,
  },
  tiktok: {
    id: 'tiktok',
    label: 'TikTok',
    maxChars: 2200,
    supportsFirstComment: false,
    supportsThreadSplit: false,
    liveWave: 1,
  },
  youtube: {
    id: 'youtube',
    label: 'YouTube',
    maxChars: 5000,
    supportsFirstComment: true,
    supportsThreadSplit: false,
    liveWave: 1,
  },
  zalo: {
    id: 'zalo',
    label: 'Zalo',
    maxChars: 10000,
    supportsFirstComment: false,
    supportsThreadSplit: false,
    liveWave: 2,
  },
  instagram: {
    id: 'instagram',
    label: 'Instagram',
    maxChars: 2200,
    supportsFirstComment: true,
    supportsThreadSplit: false,
    liveWave: 2,
  },
  threads: {
    id: 'threads',
    label: 'Threads',
    maxChars: 500,
    supportsFirstComment: false,
    supportsThreadSplit: true,
    liveWave: 2,
  },
};

export const TONE_LABELS: Record<ToneId, string> = {
  soft_sell: 'Bán hàng tinh tế',
  expert_share: 'Chuyên gia chia sẻ',
  casual_daily: 'Đời thường gần gũi',
  storytelling: 'Kể chuyện dẫn dắt',
  sharp_opinion: 'Quan điểm sắc bén',
};
