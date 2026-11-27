import crypto from 'node:crypto';
import {
  AppError,
  CHANNEL_LABELS,
  ChannelId,
  ConnectedAccount,
  PLAN_LABELS,
  Post,
  PostStatus,
  PublishJob,
  PublishLog,
} from '../types/backend';
import { Repository } from '../db/repository';
import { AuthService } from '../auth/auth-service';
import { getPeriodMonthUtc7, QuotaGuard } from '../billing/quota-guard';
import { CryptoVault, sanitizeForLog } from '../security/crypto-vault';
import {
  AdapterMap,
  AdapterPublishPayload,
  ChannelAdapter,
  HttpClient,
  MockScenario,
  createDefaultAdapterRegistry,
} from '../../adapters/index';

export const DEFAULT_GOLDEN_HOURS_UTC7 = ['07:30', '12:00', '19:30', '20:30'] as const;

export function alignToGoldenHourUtc7(
  baseDate: Date,
  goldenSlots: readonly string[] = DEFAULT_GOLDEN_HOURS_UTC7
): Date {
  const utc7Ms = baseDate.getTime() + 7 * 60 * 60 * 1000;
  const utc7 = new Date(utc7Ms);
  const year = utc7.getUTCFullYear();
  const month = utc7.getUTCMonth();
  const day = utc7.getUTCDate();

  const candidates: number[] = [];
  for (let dayOffset = 0; dayOffset <= 1; dayOffset++) {
    for (const slot of goldenSlots) {
      const [hStr, mStr] = slot.split(':');
      const h = Number(hStr);
      const m = Number(mStr);
      const slotUtc7Ms = Date.UTC(year, month, day + dayOffset, h, m, 0, 0);
      const slotUtcMs = slotUtc7Ms - 7 * 60 * 60 * 1000;
      if (slotUtcMs >= baseDate.getTime()) {
        candidates.push(slotUtcMs);
      }
    }
  }
  candidates.sort((a, b) => a - b);
  return new Date(candidates[0] ?? baseDate.getTime());
}

export function computeStaggerMinutes(
  minMinutes = 3,
  maxMinutes = 10,
  rng: () => number = Math.random
): number {
  const min = Math.max(0, Math.min(minMinutes, maxMinutes));
  const max = Math.max(min, maxMinutes);
  return Math.floor(min + rng() * (max - min + 1));
}

export interface SchedulePostInput {
  userId: string;
  workspaceId: string;
  postId: string;
  clientRequestId: string;
  channels?: ChannelId[];
  scheduledAt?: string;
  alignToGoldenHour?: boolean;
  staggerRangeMinutes?: [number, number];
  maxAttempts?: number;
  approveAndSchedule?: boolean;
  now?: Date;
}

export interface SchedulePostResult {
  deduplicated: boolean;
  post: Post;
  jobs: PublishJob[];
}

export interface RunDueJobsOptions {
  now?: Date;
  workerId?: string;
  limit?: number;
  workspaceId?: string;
  httpClient?: HttpClient;
  mockScenarioByChannel?: Partial<Record<ChannelId, MockScenario>>;
  retryAfterSeconds?: number;
}

export interface RunDueJobsResult {
  claimed: number;
  succeeded: number;
  retrying: number;
  failedTerminal: number;
  jobs: PublishJob[];
}

export interface SchedulerOptions {
  adapters?: AdapterMap;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  rng?: () => number;
}

const POST_STATUS_LABELS: Record<PostStatus, string> = {
  DRAFT: 'Bản nháp',
  IN_REVIEW: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Bị từ chối',
  SCHEDULED: 'Đã lên lịch',
  PUBLISHING: 'Đang đăng bài',
  PUBLISHED: 'Đã đăng xong',
  PARTIALLY_PUBLISHED: 'Đăng thành công một phần',
  FAILED: 'Đăng thất bại',
};

export class Scheduler {
  private readonly adapters: AdapterMap;
  private readonly baseBackoffMs: number;
  private readonly maxBackoffMs: number;
  private readonly rng: () => number;
  private readonly tokenRefreshLocks = new Map<string, Promise<ConnectedAccount>>();

  constructor(
    private readonly repo: Repository,
    private readonly auth: AuthService,
    private readonly quotaGuard: QuotaGuard,
    private readonly vault: CryptoVault,
    options: SchedulerOptions = {}
  ) {
    this.adapters = options.adapters ?? createDefaultAdapterRegistry();
    this.baseBackoffMs = options.baseBackoffMs ?? 30_000;
    this.maxBackoffMs = options.maxBackoffMs ?? 1_800_000;
    this.rng = options.rng ?? Math.random;
  }

  public async submitForReview(userId: string, workspaceId: string, postId: string): Promise<Post> {
    await this.auth.requireWorkspaceAccess(userId, workspaceId, ['OWNER', 'ADMIN', 'EDITOR']);
    const post = await this.repo.findPostById(workspaceId, postId);
    if (!post) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài viết trong không gian làm việc');
    }
    if (post.status !== 'DRAFT' && post.status !== 'REJECTED') {
      throw new AppError(
        409,
        'CONFLICT',
        `Không thể gửi duyệt bài viết đang ở trạng thái "${POST_STATUS_LABELS[post.status]}"`
      );
    }
    const updated = await this.repo.updatePost(workspaceId, postId, {
      status: 'IN_REVIEW',
      rejectionReason: null,
    });
    return updated!;
  }

  public async approvePost(userId: string, workspaceId: string, postId: string): Promise<Post> {
    await this.auth.requireWorkspaceAccess(userId, workspaceId, ['OWNER', 'ADMIN']);
    const post = await this.repo.findPostById(workspaceId, postId);
    if (!post) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài viết trong không gian làm việc');
    }
    if (post.status !== 'IN_REVIEW' && post.status !== 'DRAFT') {
      throw new AppError(
        409,
        'CONFLICT',
        `Không thể duyệt bài viết đang ở trạng thái "${POST_STATUS_LABELS[post.status]}"`
      );
    }
    const updated = await this.repo.updatePost(workspaceId, postId, {
      status: 'APPROVED',
      approvedBy: userId,
      approvedAt: new Date().toISOString(),
      rejectionReason: null,
    });
    return updated!;
  }

  public async rejectPost(
    userId: string,
    workspaceId: string,
    postId: string,
    reason: string
  ): Promise<Post> {
    await this.auth.requireWorkspaceAccess(userId, workspaceId, ['OWNER', 'ADMIN']);
    const post = await this.repo.findPostById(workspaceId, postId);
    if (!post) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài viết trong không gian làm việc');
    }
    const updated = await this.repo.updatePost(workspaceId, postId, {
      status: 'REJECTED',
      approvedBy: null,
      approvedAt: null,
      rejectionReason: reason.trim() || 'Người duyệt chưa đồng ý nội dung, vui lòng chỉnh sửa lại',
    });
    return updated!;
  }

  public async schedulePost(input: SchedulePostInput): Promise<SchedulePostResult> {
    if (!input.clientRequestId || !input.clientRequestId.trim()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Thiếu mã chống trùng yêu cầu (clientRequestId)');
    }

    const access = await this.auth.requireWorkspaceAccess(input.userId, input.workspaceId, [
      'OWNER',
      'ADMIN',
      'EDITOR',
    ]);

    const idempotencyPrefix = `${input.clientRequestId.trim()}:`;

    return this.repo.runInTransaction(async () => {
      const existingBatch = await this.repo.listPublishJobsByIdempotencyPrefix(
        input.workspaceId,
        idempotencyPrefix
      );
      if (existingBatch.length > 0) {
        const existingPost = await this.repo.findPostById(input.workspaceId, existingBatch[0]!.postId);
        return {
          deduplicated: true,
          post: existingPost!,
          jobs: existingBatch,
        };
      }

      const post = await this.repo.findPostById(input.workspaceId, input.postId);
      if (!post) {
        throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài viết trong không gian làm việc');
      }

      const now = input.now ?? new Date();
      let approvedPatch: Partial<Post> = {};
      if (access.approvalWorkflow && post.status !== 'APPROVED') {
        const canSelfApprove = access.role === 'OWNER' || access.role === 'ADMIN';
        if (input.approveAndSchedule && canSelfApprove) {
          approvedPatch = {
            approvedBy: input.userId,
            approvedAt: now.toISOString(),
          };
        } else {
          throw new AppError(
            403,
            'FORBIDDEN',
            `Gói ${PLAN_LABELS[access.plan]} yêu cầu phê duyệt bài viết trước khi lên lịch (trạng thái hiện tại: ${POST_STATUS_LABELS[post.status]})`
          );
        }
      }

      const allVariants = await this.repo.listChannelVariantsByPost(input.workspaceId, post.id);
      if (allVariants.length === 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Bài viết chưa có phiên bản nội dung cho kênh nào');
      }

      const requestedChannels = input.channels?.length ? new Set(input.channels) : null;
      const variants = requestedChannels
        ? allVariants.filter((v) => requestedChannels.has(v.channel))
        : allVariants;

      if (variants.length === 0) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Không có phiên bản nội dung hợp lệ nào khớp với danh sách kênh được chọn'
        );
      }

      for (const variant of variants) {
        const acc = await this.repo.findConnectedAccountById(input.workspaceId, variant.accountId);
        if (!acc || acc.status === 'REVOKED') {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            `Tài khoản kênh ${CHANNEL_LABELS[variant.channel]} không hợp lệ hoặc đã bị thu hồi quyền`
          );
        }
      }

      const requestedBase = input.scheduledAt ? new Date(input.scheduledAt) : now;
      if (Number.isNaN(requestedBase.getTime())) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Thời gian hẹn đăng không hợp lệ');
      }
      const baseTime = input.alignToGoldenHour
        ? alignToGoldenHourUtc7(requestedBase)
        : requestedBase;

      const periodMonth = getPeriodMonthUtc7(baseTime);
      await this.quotaGuard.consumePostQuota(input.workspaceId, periodMonth, 1);

      const [minStagger, maxStagger] = input.staggerRangeMinutes ?? [3, 10];
      let cumulativeOffsetMinutes = 0;
      const jobs: PublishJob[] = [];

      for (let i = 0; i < variants.length; i++) {
        const variant = variants[i]!;
        if (i > 0) {
          cumulativeOffsetMinutes += computeStaggerMinutes(minStagger, maxStagger, this.rng);
        }
        const slotTime = new Date(baseTime.getTime() + cumulativeOffsetMinutes * 60_000);
        const nowIso = now.toISOString();

        const job = await this.repo.createPublishJob({
          id: `job_${crypto.randomUUID()}`,
          workspaceId: input.workspaceId,
          postId: post.id,
          variantId: variant.id,
          accountId: variant.accountId,
          channel: variant.channel,
          idempotencyKey: `${idempotencyPrefix}${variant.channel}:${variant.id}`,
          status: 'QUEUED',
          scheduledAt: slotTime.toISOString(),
          attempts: 0,
          maxAttempts: input.maxAttempts ?? 3,
          nextRetryAt: null,
          lockedBy: null,
          lockedAt: null,
          lastErrorCode: null,
          lastErrorMessage: null,
          externalPostId: null,
          externalUrl: null,
          metadata: {
            staggerOffsetMinutes: cumulativeOffsetMinutes,
            goldenHourAligned: Boolean(input.alignToGoldenHour),
          },
          createdAt: nowIso,
          updatedAt: nowIso,
        });

        await this.repo.updateChannelVariant(input.workspaceId, variant.id, {
          status: 'QUEUED',
        });

        await this.writeLog({
          workspaceId: input.workspaceId,
          jobId: job.id,
          postId: post.id,
          channel: variant.channel,
          attempt: 0,
          level: 'INFO',
          event: 'JOB_SCHEDULED',
          httpStatus: null,
          errorCode: null,
          message: `Đã lên lịch đăng lên ${CHANNEL_LABELS[variant.channel]} lúc ${job.scheduledAt}`,
          payload: {
            idempotencyKey: job.idempotencyKey,
            scheduledAt: job.scheduledAt,
            staggerOffsetMinutes: cumulativeOffsetMinutes,
          },
        });

        jobs.push(job);
      }

      const updatedPost = await this.repo.updatePost(input.workspaceId, post.id, {
        ...approvedPatch,
        status: 'SCHEDULED',
        scheduledAt: baseTime.toISOString(),
      });

      return {
        deduplicated: false,
        post: updatedPost!,
        jobs,
      };
    });
  }

  public async runDueJobs(options: RunDueJobsOptions = {}): Promise<RunDueJobsResult> {
    const now = options.now ?? new Date();
    const nowIso = now.toISOString();
    const workerId = options.workerId ?? `worker_${crypto.randomUUID().slice(0, 8)}`;
    const limit = options.limit ?? 20;

    const claimed = await this.repo.claimNextDueJobs(nowIso, workerId, limit, options.workspaceId);
    const results: PublishJob[] = [];
    let succeeded = 0;
    let retrying = 0;
    let failedTerminal = 0;

    for (const job of claimed) {
      const updated = await this.executeJob(job, now, options);
      results.push(updated);
      if (updated.status === 'SUCCEEDED') succeeded++;
      else if (updated.status === 'RETRYING') retrying++;
      else if (updated.status === 'FAILED_TERMINAL') failedTerminal++;
    }

    return {
      claimed: claimed.length,
      succeeded,
      retrying,
      failedTerminal,
      jobs: results,
    };
  }

  public async retryFailedOnly(
    userId: string,
    workspaceId: string,
    postId: string,
    options?: { scheduledAt?: string; staggerRangeMinutes?: [number, number]; now?: Date }
  ): Promise<PublishJob[]> {
    await this.auth.requireWorkspaceAccess(userId, workspaceId, ['OWNER', 'ADMIN', 'EDITOR']);

    return this.repo.runInTransaction(async () => {
      const post = await this.repo.findPostById(workspaceId, postId);
      if (!post) {
        throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài viết trong không gian làm việc');
      }

      const jobs = await this.repo.listPublishJobsByPost(workspaceId, postId);
      const failedJobs = jobs.filter((j) => j.status === 'FAILED_TERMINAL');
      if (failedJobs.length === 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Bài viết này không có kênh nào bị lỗi để chạy lại');
      }

      const now = options?.now ?? new Date();
      const baseTime = options?.scheduledAt ? new Date(options.scheduledAt) : now;
      const [minStagger, maxStagger] = options?.staggerRangeMinutes ?? [3, 10];
      let offsetMin = 0;
      const retried: PublishJob[] = [];

      for (let i = 0; i < failedJobs.length; i++) {
        const job = failedJobs[i]!;
        if (i > 0) {
          offsetMin += computeStaggerMinutes(minStagger, maxStagger, this.rng);
        }
        const slot = new Date(baseTime.getTime() + offsetMin * 60_000).toISOString();

        const updated = await this.repo.updatePublishJob(workspaceId, job.id, {
          status: 'QUEUED',
          attempts: 0,
          scheduledAt: slot,
          nextRetryAt: null,
          lockedBy: null,
          lockedAt: null,
          lastErrorCode: null,
          lastErrorMessage: null,
          updatedAt: now.toISOString(),
        });

        await this.repo.updateChannelVariant(workspaceId, job.variantId, {
          status: 'QUEUED',
        });

        await this.writeLog({
          workspaceId,
          jobId: job.id,
          postId,
          channel: job.channel,
          attempt: 0,
          level: 'INFO',
          event: 'JOB_RETRY_FAILED_ONLY',
          httpStatus: null,
          errorCode: null,
          message: `Đã xếp lịch chạy lại riêng kênh lỗi ${CHANNEL_LABELS[job.channel]}`,
          payload: { scheduledAt: slot, previousErrorCode: job.lastErrorCode },
        });

        retried.push(updated!);
      }

      await this.repo.updatePost(workspaceId, postId, { status: 'SCHEDULED' });
      return retried;
    });
  }

  private async executeJob(
    job: PublishJob,
    now: Date,
    options: RunDueJobsOptions
  ): Promise<PublishJob> {
    const adapter = this.adapters[job.channel];
    const variant = await this.repo.findChannelVariantById(job.workspaceId, job.variantId);
    const account = await this.repo.findConnectedAccountById(job.workspaceId, job.accountId);
    const post = await this.repo.findPostById(job.workspaceId, job.postId);

    if (!adapter || !variant || !account || !post) {
      const terminal = await this.repo.updatePublishJob(job.workspaceId, job.id, {
        status: 'FAILED_TERMINAL',
        lockedBy: null,
        lockedAt: null,
        lastErrorCode: 'NOT_FOUND',
        lastErrorMessage: 'Thiếu dữ liệu kênh kết nối, phiên bản nội dung hoặc bài viết',
      });
      await this.recomputePostStatus(job.workspaceId, job.postId);
      return terminal!;
    }

    const execStartMs = Date.now();
    try {
      const freshAccount = await this.ensureAccountFreshWithLock(
        adapter,
        account,
        now,
        options.httpClient
      );

      const payload: AdapterPublishPayload = {
        workspaceId: job.workspaceId,
        postId: post.id,
        variantId: variant.id,
        channel: job.channel,
        title: post.title,
        caption: variant.caption,
        hashtags: variant.hashtags,
        mediaItems: variant.mediaItems,
        firstComment: variant.firstComment,
        platformOptions: variant.platformOptions,
        scheduledAt: job.scheduledAt,
      };

      const res = await adapter.publish(payload, freshAccount, {
        vault: this.vault,
        httpClient: options.httpClient,
        now,
        mockScenario: options.mockScenarioByChannel?.[job.channel],
        retryAfterSeconds: options.retryAfterSeconds,
      });
      const durationMs = Math.max(1, Date.now() - execStartMs);

      if (res.ok) {
        const succeededJob = await this.repo.updatePublishJob(job.workspaceId, job.id, {
          status: 'SUCCEEDED',
          lockedBy: null,
          lockedAt: null,
          nextRetryAt: null,
          lastErrorCode: null,
          lastErrorMessage: null,
          externalPostId: res.externalPostId ?? null,
          externalUrl: res.externalUrl ?? null,
          metadata: { ...job.metadata, ...(res.metadata ?? {}), durationMs },
        });
        await this.repo.updateChannelVariant(job.workspaceId, variant.id, { status: 'PUBLISHED' });
        await this.writeLog({
          workspaceId: job.workspaceId,
          jobId: job.id,
          postId: job.postId,
          channel: job.channel,
          attempt: job.attempts,
          level: 'INFO',
          event: 'JOB_SUCCEEDED',
          httpStatus: res.httpStatus,
          errorCode: null,
          message: `Đăng bài thành công lên ${CHANNEL_LABELS[job.channel]} (mã bài: ${res.externalPostId ?? 'ok'})`,
          payload: {
            externalPostId: res.externalPostId,
            externalUrl: res.externalUrl,
            sandbox: res.sandbox,
            metadata: res.metadata,
            durationMs,
          },
        });
        await this.recomputePostStatus(job.workspaceId, job.postId);
        return succeededJob!;
      }

      const canRetry = res.retryable && job.attempts < job.maxAttempts;
      if (canRetry) {
        const backoffMs =
          res.retryAfterSeconds !== undefined
            ? res.retryAfterSeconds * 1000
            : Math.min(this.baseBackoffMs * Math.pow(2, Math.max(0, job.attempts - 1)), this.maxBackoffMs);
        const nextRetryAt = new Date(now.getTime() + backoffMs).toISOString();

        const retryingJob = await this.repo.updatePublishJob(job.workspaceId, job.id, {
          status: 'RETRYING',
          lockedBy: null,
          lockedAt: null,
          nextRetryAt,
          lastErrorCode: res.errorCode ?? 'ADAPTER_ERROR',
          lastErrorMessage: res.errorMessage ?? 'Lỗi tạm thời khi gửi bài lên kênh',
        });
        await this.writeLog({
          workspaceId: job.workspaceId,
          jobId: job.id,
          postId: job.postId,
          channel: job.channel,
          attempt: job.attempts,
          level: 'WARN',
          event: 'JOB_RETRY_SCHEDULED',
          httpStatus: res.httpStatus,
          errorCode: res.errorCode ?? null,
          message: `${res.errorMessage ?? 'Đang hẹn thử lại'} (thử lại lúc ${nextRetryAt})`,
          payload: {
            nextRetryAt,
            retryAfterSeconds: res.retryAfterSeconds,
            backoffMs,
            durationMs,
          },
        });
        await this.recomputePostStatus(job.workspaceId, job.postId);
        return retryingJob!;
      }

      if (res.httpStatus === 401 || res.errorCode === 'TOKEN_EXPIRED') {
        await this.repo.updateConnectedAccount(job.workspaceId, freshAccount.id, { status: 'EXPIRED' });
      }

      const failedJob = await this.repo.updatePublishJob(job.workspaceId, job.id, {
        status: 'FAILED_TERMINAL',
        lockedBy: null,
        lockedAt: null,
        nextRetryAt: null,
        lastErrorCode: res.errorCode ?? 'ADAPTER_ERROR',
        lastErrorMessage: res.errorMessage ?? 'Đăng bài thất bại và đã hết lượt thử lại',
      });
      await this.repo.updateChannelVariant(job.workspaceId, variant.id, { status: 'FAILED' });
      await this.writeLog({
        workspaceId: job.workspaceId,
        jobId: job.id,
        postId: job.postId,
        channel: job.channel,
        attempt: job.attempts,
        level: 'ERROR',
        event: 'JOB_FAILED_TERMINAL',
        httpStatus: res.httpStatus,
        errorCode: res.errorCode ?? null,
        message: res.errorMessage ?? `Đăng bài lên ${CHANNEL_LABELS[job.channel]} thất bại`,
        payload: {
          attempts: job.attempts,
          maxAttempts: job.maxAttempts,
          retryable: res.retryable,
          durationMs,
        },
      });
      await this.recomputePostStatus(job.workspaceId, job.postId);
      return failedJob!;
    } catch (err) {
      const durationMs = Math.max(1, Date.now() - execStartMs);
      const message = err instanceof Error ? err.message : 'Lỗi hệ thống ngoài ý muốn khi đăng bài';
      const failedJob = await this.repo.updatePublishJob(job.workspaceId, job.id, {
        status: 'FAILED_TERMINAL',
        lockedBy: null,
        lockedAt: null,
        lastErrorCode: 'INTERNAL_ERROR',
        lastErrorMessage: message,
      });
      await this.repo.updateChannelVariant(job.workspaceId, variant.id, { status: 'FAILED' });
      await this.writeLog({
        workspaceId: job.workspaceId,
        jobId: job.id,
        postId: job.postId,
        channel: job.channel,
        attempt: job.attempts,
        level: 'ERROR',
        event: 'JOB_EXCEPTION',
        httpStatus: 500,
        errorCode: 'INTERNAL_ERROR',
        message,
        payload: { error: err, durationMs },
      });
      await this.recomputePostStatus(job.workspaceId, job.postId);
      return failedJob!;
    }
  }

  private async ensureAccountFreshWithLock(
    adapter: ChannelAdapter,
    account: ConnectedAccount,
    now: Date,
    httpClient?: HttpClient
  ): Promise<ConnectedAccount> {
    const existingLock = this.tokenRefreshLocks.get(account.id);
    if (existingLock) {
      return existingLock;
    }

    const refreshPromise = (async () => {
      const latestAccount =
        (await this.repo.findConnectedAccountById(account.workspaceId, account.id)) ?? account;

      const refreshResult = await adapter.ensureFreshToken(latestAccount, this.vault, {
        httpClient,
        now,
      });

      if (refreshResult.refreshed && refreshResult.newEncryptedAccessToken) {
        const updated = await this.repo.updateConnectedAccount(account.workspaceId, account.id, {
          encryptedAccessToken: refreshResult.newEncryptedAccessToken,
          ...(refreshResult.newEncryptedRefreshToken !== undefined
            ? { encryptedRefreshToken: refreshResult.newEncryptedRefreshToken }
            : {}),
          ...(refreshResult.newKeyVersion ? { keyVersion: refreshResult.newKeyVersion } : {}),
          ...(refreshResult.newExpiresAt !== undefined
            ? { tokenExpiresAt: refreshResult.newExpiresAt }
            : {}),
        });
        if (updated) {
          return updated;
        }
        return {
          ...latestAccount,
          encryptedAccessToken: refreshResult.newEncryptedAccessToken,
          ...(refreshResult.newEncryptedRefreshToken !== undefined
            ? { encryptedRefreshToken: refreshResult.newEncryptedRefreshToken }
            : {}),
          ...(refreshResult.newKeyVersion ? { keyVersion: refreshResult.newKeyVersion } : {}),
          ...(refreshResult.newExpiresAt !== undefined
            ? { tokenExpiresAt: refreshResult.newExpiresAt }
            : {}),
        };
      }

      return latestAccount;
    })();

    this.tokenRefreshLocks.set(account.id, refreshPromise);
    try {
      return await refreshPromise;
    } finally {
      if (this.tokenRefreshLocks.get(account.id) === refreshPromise) {
        this.tokenRefreshLocks.delete(account.id);
      }
    }
  }

  private async recomputePostStatus(workspaceId: string, postId: string): Promise<PostStatus> {
    const jobs = await this.repo.listPublishJobsByPost(workspaceId, postId);
    let nextStatus: PostStatus = 'PUBLISHING';

    const anyActive = jobs.some(
      (j) => j.status === 'QUEUED' || j.status === 'RUNNING' || j.status === 'RETRYING'
    );
    if (!anyActive && jobs.length > 0) {
      const succeededCount = jobs.filter((j) => j.status === 'SUCCEEDED').length;
      const failedCount = jobs.filter((j) => j.status === 'FAILED_TERMINAL').length;

      if (succeededCount === jobs.length) {
        nextStatus = 'PUBLISHED';
      } else if (succeededCount > 0 && failedCount > 0) {
        nextStatus = 'PARTIALLY_PUBLISHED';
      } else if (failedCount === jobs.length) {
        nextStatus = 'FAILED';
      }
    }

    await this.repo.updatePost(workspaceId, postId, { status: nextStatus });
    return nextStatus;
  }

  private async writeLog(entry: {
    workspaceId: string;
    jobId: string;
    postId: string;
    channel: ChannelId;
    attempt: number;
    level: PublishLog['level'];
    event: string;
    httpStatus: number | null;
    errorCode: string | null;
    message: string;
    payload: Record<string, unknown>;
  }): Promise<void> {
    await this.repo.createPublishLog({
      id: `log_${crypto.randomUUID()}`,
      workspaceId: entry.workspaceId,
      jobId: entry.jobId,
      postId: entry.postId,
      channel: entry.channel,
      attempt: entry.attempt,
      level: entry.level,
      event: entry.event,
      httpStatus: entry.httpStatus,
      errorCode: entry.errorCode,
      message: sanitizeForLog(entry.message),
      sanitizedPayload: sanitizeForLog(entry.payload),
      createdAt: new Date().toISOString(),
    });
  }
}
