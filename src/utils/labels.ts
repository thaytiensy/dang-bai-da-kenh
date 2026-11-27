import type { PlanTier, WorkspaceRole } from '@/types/saas';

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  OWNER: 'Chủ sở hữu',
  ADMIN: 'Quản trị viên',
  EDITOR: 'Biên tập viên',
  VIEWER: 'Người xem',
};

export const PLAN_LABELS: Record<PlanTier, string> = {
  FREE: 'Miễn phí',
  STARTER: 'Khởi đầu',
  PRO: 'Chuyên nghiệp',
  BUSINESS: 'Doanh nghiệp',
};
