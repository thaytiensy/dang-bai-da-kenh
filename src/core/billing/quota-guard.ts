import {
  AppError,
  PLAN_LABELS,
  PLAN_LIMITS,
  PlanLimits,
  PlanTier,
  UsageCounter,
} from '../types/backend';
import { Repository } from '../db/repository';

export { PLAN_LIMITS };

export type QuotaResource =
  | 'workspaces'
  | 'channels'
  | 'posts_per_month'
  | 'ai_generations_per_month'
  | 'members'
  | 'approval_workflow'
  | 'webhook';

export interface WorkspaceEntitlements {
  workspaceId: string;
  plan: PlanTier;
  planLabel: string;
  limits: PlanLimits;
  effectiveMemberLimit: number | null;
  approvalWorkflow: boolean;
  webhookEnabled: boolean;
}

export function getPeriodMonthUtc7(date: Date = new Date()): string {
  const utc7 = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const year = utc7.getUTCFullYear();
  const month = String(utc7.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export class QuotaGuard {
  constructor(private readonly repo: Repository) {}

  public async getWorkspaceEntitlements(workspaceId: string): Promise<WorkspaceEntitlements> {
    const workspace = await this.repo.findWorkspaceById(workspaceId);
    if (!workspace) {
      throw new AppError(404, 'NOT_FOUND', `Không tìm thấy không gian làm việc (${workspaceId})`);
    }
    const sub = await this.repo.findSubscriptionByWorkspace(workspaceId);
    const plan: PlanTier = sub?.plan ?? workspace.plan;
    const baseLimits = PLAN_LIMITS[plan];

    const effectiveMemberLimit =
      sub?.seatLimit !== undefined ? sub.seatLimit : workspace.seatLimit ?? baseLimits.maxMembersPerWorkspace;

    return {
      workspaceId,
      plan,
      planLabel: PLAN_LABELS[plan],
      limits: baseLimits,
      effectiveMemberLimit,
      approvalWorkflow: sub?.approvalWorkflow ?? baseLimits.approvalWorkflow,
      webhookEnabled: baseLimits.webhookEnabled,
    };
  }

  public async assertCanCreateWorkspace(userId: string): Promise<void> {
    const ownedCount = await this.repo.countWorkspacesOwnedByUser(userId);
    const userWorkspaces = await this.repo.listWorkspacesForUser(userId);
    const ownedWorkspaces = userWorkspaces.filter((w) => w.ownerId === userId);

    let highestPlan: PlanTier = 'FREE';
    let maxAllowed: number | null = PLAN_LIMITS.FREE.maxWorkspaces;

    for (const ws of ownedWorkspaces) {
      const sub = await this.repo.findSubscriptionByWorkspace(ws.id);
      const plan = sub?.plan ?? ws.plan;
      const wsMax = PLAN_LIMITS[plan].maxWorkspaces;
      if (wsMax === null) {
        highestPlan = plan;
        maxAllowed = null;
        break;
      }
      if (maxAllowed !== null && wsMax > maxAllowed) {
        highestPlan = plan;
        maxAllowed = wsMax;
      }
    }

    if (maxAllowed !== null && ownedCount >= maxAllowed) {
      throw new AppError(
        403,
        'QUOTA_EXCEEDED',
        `Gói ${PLAN_LABELS[highestPlan]} chỉ cho phép tối đa ${maxAllowed} không gian làm việc`,
        {
          details: {
            resource: 'workspaces',
            limit: maxAllowed,
            current: ownedCount,
            plan: highestPlan,
            planLabel: PLAN_LABELS[highestPlan],
          },
        }
      );
    }
  }

  public async assertCanAddChannel(workspaceId: string, additionalCount = 1): Promise<void> {
    const entitlements = await this.getWorkspaceEntitlements(workspaceId);
    const limit = entitlements.limits.maxChannels;
    if (limit === null) return;

    const current = await this.repo.countActiveConnectedAccounts(workspaceId);
    if (current + additionalCount > limit) {
      throw new AppError(
        403,
        'QUOTA_EXCEEDED',
        `Gói ${entitlements.planLabel} chỉ cho phép kết nối tối đa ${limit} kênh`,
        {
          details: {
            resource: 'channels',
            limit,
            current,
            requested: additionalCount,
            plan: entitlements.plan,
            planLabel: entitlements.planLabel,
          },
        }
      );
    }
  }

  public async assertCanInviteMember(workspaceId: string, additionalCount = 1): Promise<void> {
    const entitlements = await this.getWorkspaceEntitlements(workspaceId);
    const limit = entitlements.effectiveMemberLimit;
    if (limit === null) return;

    const current = await this.repo.countWorkspaceMembers(workspaceId);
    if (current + additionalCount > limit) {
      throw new AppError(
        403,
        'QUOTA_EXCEEDED',
        `Gói ${entitlements.planLabel} chỉ cho phép tối đa ${limit} thành viên trong không gian làm việc`,
        {
          details: {
            resource: 'members',
            limit,
            current,
            requested: additionalCount,
            plan: entitlements.plan,
            planLabel: entitlements.planLabel,
          },
        }
      );
    }
  }

  public async assertCanSchedulePost(
    workspaceId: string,
    periodMonth = getPeriodMonthUtc7(),
    additionalCount = 1
  ): Promise<void> {
    const entitlements = await this.getWorkspaceEntitlements(workspaceId);
    const limit = entitlements.limits.maxPostsPerMonth;
    if (limit === null) return;

    const counter = await this.repo.getUsageCounter(workspaceId, periodMonth);
    const current = counter?.postsScheduled ?? 0;
    if (current + additionalCount > limit) {
      throw new AppError(
        403,
        'QUOTA_EXCEEDED',
        `Gói ${entitlements.planLabel} đã hết hạn mức ${limit} bài lên lịch trong tháng ${periodMonth}`,
        {
          details: {
            resource: 'posts_per_month',
            limit,
            current,
            requested: additionalCount,
            periodMonth,
            plan: entitlements.plan,
            planLabel: entitlements.planLabel,
          },
        }
      );
    }
  }

  public async assertCanUseAi(
    workspaceId: string,
    periodMonth = getPeriodMonthUtc7(),
    additionalCount = 1
  ): Promise<void> {
    const entitlements = await this.getWorkspaceEntitlements(workspaceId);
    const limit = entitlements.limits.maxAiGenerationsPerMonth;
    if (limit === null) return;

    const counter = await this.repo.getUsageCounter(workspaceId, periodMonth);
    const current = counter?.aiGenerations ?? 0;
    if (current + additionalCount > limit) {
      throw new AppError(
        403,
        'QUOTA_EXCEEDED',
        `Gói ${entitlements.planLabel} đã hết hạn mức ${limit} lượt tạo nội dung AI trong tháng ${periodMonth}`,
        {
          details: {
            resource: 'ai_generations_per_month',
            limit,
            current,
            requested: additionalCount,
            periodMonth,
            plan: entitlements.plan,
            planLabel: entitlements.planLabel,
          },
        }
      );
    }
  }

  public async assertFeatureEnabled(
    workspaceId: string,
    feature: 'approval_workflow' | 'webhook'
  ): Promise<void> {
    const entitlements = await this.getWorkspaceEntitlements(workspaceId);
    const enabled =
      feature === 'approval_workflow' ? entitlements.approvalWorkflow : entitlements.webhookEnabled;
    if (!enabled) {
      const featureLabel = feature === 'approval_workflow' ? 'Quy trình duyệt bài' : 'Webhook tích hợp';
      throw new AppError(
        403,
        'QUOTA_EXCEEDED',
        `Tính năng "${featureLabel}" chỉ mở từ gói ${PLAN_LABELS.BUSINESS} (gói hiện tại: ${entitlements.planLabel})`,
        {
          details: {
            resource: feature,
            limit: 0,
            current: 0,
            plan: entitlements.plan,
            planLabel: entitlements.planLabel,
          },
        }
      );
    }
  }

  public async consumePostQuota(
    workspaceId: string,
    periodMonth = getPeriodMonthUtc7(),
    amount = 1
  ): Promise<UsageCounter> {
    return this.repo.runInTransaction(async () => {
      await this.assertCanSchedulePost(workspaceId, periodMonth, amount);
      return this.repo.incrementUsageCounter(workspaceId, periodMonth, {
        postsScheduled: amount,
      });
    });
  }

  public async consumeAiQuota(
    workspaceId: string,
    periodMonth = getPeriodMonthUtc7(),
    amount = 1
  ): Promise<UsageCounter> {
    return this.repo.runInTransaction(async () => {
      await this.assertCanUseAi(workspaceId, periodMonth, amount);
      return this.repo.incrementUsageCounter(workspaceId, periodMonth, {
        aiGenerations: amount,
      });
    });
  }
}
