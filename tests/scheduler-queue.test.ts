import { describe, expect, it } from 'vitest';
import {
  AuthService,
  CryptoVault,
  LocalStoreRepository,
  QuotaGuard,
  Scheduler,
  alignToGoldenHourUtc7,
  getPeriodMonthUtc7,
  seedDemoData,
} from '@/core/backend-index';
import { createMockAdapterRegistry } from './helpers/mock-channel-adapter';

async function setupSchedulerFixture(options?: { baseBackoffMs?: number; rng?: () => number }) {
  const repo = new LocalStoreRepository();
  const vault = new CryptoVault({ keys: { v1: 'scheduler-test-master-key' } });
  const seed = await seedDemoData(repo, vault);
  const auth = new AuthService(repo, { sessionSecret: 'scheduler-test-session' });
  const quotaGuard = new QuotaGuard(repo);
  const scheduler = new Scheduler(repo, auth, quotaGuard, vault, {
    baseBackoffMs: options?.baseBackoffMs ?? 10_000,
    rng: options?.rng ?? (() => 0.5), // deterministic ~6 min stagger inside [3, 10]
  });

  const ws = seed.workspaces.demoPro;
  const user = seed.demoUser;
  const accounts = await repo.listConnectedAccounts(ws.id);
  const fbAccount = accounts.find((a) => a.channel === 'facebook')!;
  const ttAccount = accounts.find((a) => a.channel === 'tiktok')!;
  const now = new Date().toISOString();

  const post = await repo.createPost({
    id: 'post_multi_1',
    workspaceId: ws.id,
    createdBy: user.id,
    approvedBy: null,
    approvedAt: null,
    rejectionReason: null,
    title: 'Ra mắt Serum Vitamin C Lumina',
    baseContent: 'Serum giúp làm sáng và đều màu da hiệu quả.',
    mediaUrls: ['https://cdn.lumina.vn/serum.mp4'],
    status: 'DRAFT',
    scheduledAt: null,
    timezone: 'Asia/Ho_Chi_Minh',
    createdAt: now,
    updatedAt: now,
  });

  await repo.createChannelVariant({
    id: 'var_fb_1',
    workspaceId: ws.id,
    postId: post.id,
    channel: 'facebook',
    accountId: fbAccount.id,
    caption: 'Serum Vitamin C Lumina - Dưỡng sáng da tự nhiên',
    hashtags: ['#lumina'],
    mediaItems: [
      {
        url: 'https://cdn.lumina.vn/serum-fb.mp4',
        type: 'video',
        width: 1080,
        height: 1920,
        durationSec: 30,
      },
    ],
    firstComment: 'Nhắn shop để được tư vấn routine phù hợp!',
    platformOptions: {},
    status: 'READY',
    createdAt: now,
    updatedAt: now,
  });

  await repo.createChannelVariant({
    id: 'var_tt_1',
    workspaceId: ws.id,
    postId: post.id,
    channel: 'tiktok',
    accountId: ttAccount.id,
    caption: 'Review Serum Vitamin C Lumina',
    hashtags: ['#lumina', '#skincare'],
    mediaItems: [
      {
        url: 'https://cdn.lumina.vn/serum-tt.mp4',
        type: 'video',
        width: 1080,
        height: 1920,
        durationSec: 45,
      },
    ],
    firstComment: null,
    platformOptions: { postMode: 'MEDIA_UPLOAD' },
    status: 'READY',
    createdAt: now,
    updatedAt: now,
  });

  return { repo, vault, seed, auth, quotaGuard, scheduler, ws, user, post };
}

describe('Scheduler Idempotency, Staggering, Partial Fail, RetryFailedOnly & 429 Backoff', () => {
  it('prevents double-schedule via idempotency_key, staggers 3-10m, and supports Golden Hour UTC+7', async () => {
    const { repo, scheduler, ws, user, post } = await setupSchedulerFixture();

    // 08:00 UTC+7 = 01:00 UTC -> next golden hour UTC+7 should be 12:00 UTC+7 (05:00 UTC)
    const baseInputTime = new Date('2026-11-26T01:00:00.000Z');
    const golden = alignToGoldenHourUtc7(baseInputTime);
    expect(golden.toISOString()).toBe('2026-11-26T05:00:00.000Z');

    const first = await scheduler.schedulePost({
      userId: user.id,
      workspaceId: ws.id,
      postId: post.id,
      clientRequestId: 'req-unique-001',
      scheduledAt: baseInputTime.toISOString(),
      alignToGoldenHour: true,
    });

    expect(first.deduplicated).toBe(false);
    expect(first.jobs).toHaveLength(2);
    expect(first.post.status).toBe('SCHEDULED');

    // Verify 3-10 minute stagger between channel 0 and channel 1
    const diffMinutes =
      (Date.parse(first.jobs[1]!.scheduledAt) - Date.parse(first.jobs[0]!.scheduledAt)) / 60_000;
    expect(diffMinutes).toBeGreaterThanOrEqual(3);
    expect(diffMinutes).toBeLessThanOrEqual(10);

    // Double-submit with same clientRequestId -> deduplicated, NO duplicate jobs & NO extra quota
    const second = await scheduler.schedulePost({
      userId: user.id,
      workspaceId: ws.id,
      postId: post.id,
      clientRequestId: 'req-unique-001',
      scheduledAt: baseInputTime.toISOString(),
      alignToGoldenHour: true,
    });

    expect(second.deduplicated).toBe(true);
    expect(second.jobs.map((j) => j.id)).toEqual(first.jobs.map((j) => j.id));

    const period = getPeriodMonthUtc7(golden);
    const usage = await repo.getUsageCounter(ws.id, period);
    expect(usage?.postsScheduled).toBe(1);
  });

  it('handles Partial Fail and retryFailedOnly (only re-runs failed channel, never duplicates succeeded)', async () => {
    const { repo, scheduler, ws, user, post } = await setupSchedulerFixture();

    const baseTime = new Date('2026-11-26T10:00:00.000Z');
    const scheduled = await scheduler.schedulePost({
      userId: user.id,
      workspaceId: ws.id,
      postId: post.id,
      clientRequestId: 'req-partial-fail',
      scheduledAt: baseTime.toISOString(),
    });

    // Run both jobs when time passes stagger window: Facebook SUCCEEDS, TikTok fails 401 terminal
    const afterAllDue = new Date(baseTime.getTime() + 15 * 60_000);
    const run1 = await scheduler.runDueJobs({
      now: afterAllDue,
      workspaceId: ws.id,
      adapters: createMockAdapterRegistry({
        scenarioByChannel: {
          facebook: 'SUCCESS',
          tiktok: 'TOKEN_EXPIRED_401',
        },
      }),
    });

    expect(run1.claimed).toBe(2);
    expect(run1.succeeded).toBe(1);
    expect(run1.failedTerminal).toBe(1);

    const postAfterRun1 = await repo.findPostById(ws.id, post.id);
    expect(postAfterRun1?.status).toBe('PARTIALLY_PUBLISHED');

    const fbJobBefore = scheduled.jobs.find((j) => j.channel === 'facebook')!;
    const ttJobBefore = scheduled.jobs.find((j) => j.channel === 'tiktok')!;
    const fbBeforeSnapshot = await repo.findPublishJobById(ws.id, fbJobBefore.id);
    expect(fbBeforeSnapshot?.status).toBe('SUCCEEDED');
    const fbExternalId = fbBeforeSnapshot?.externalPostId;

    // Trigger retryFailedOnly -> ONLY TikTok is re-queued
    const retryTime = new Date(afterAllDue.getTime() + 60_000);
    const retried = await scheduler.retryFailedOnly(user.id, ws.id, post.id, {
      scheduledAt: retryTime.toISOString(),
    });

    expect(retried).toHaveLength(1);
    expect(retried[0]!.id).toBe(ttJobBefore.id);
    expect(retried[0]!.status).toBe('QUEUED');

    // Run due jobs again with TikTok fixed -> succeeds, Facebook untouched!
    const run2 = await scheduler.runDueJobs({
      now: new Date(retryTime.getTime() + 60_000),
      workspaceId: ws.id,
      adapters: createMockAdapterRegistry({
        scenarioByChannel: {
          tiktok: 'SUCCESS',
        },
      }),
    });

    expect(run2.claimed).toBe(1);
    expect(run2.succeeded).toBe(1);

    const fbAfterSnapshot = await repo.findPublishJobById(ws.id, fbJobBefore.id);
    expect(fbAfterSnapshot?.externalPostId).toBe(fbExternalId);
    expect(fbAfterSnapshot?.attempts).toBe(1); // Never re-executed!

    const finalPost = await repo.findPostById(ws.id, post.id);
    expect(finalPost?.status).toBe('PUBLISHED');
  });

  it('respects 429 Retry-After, exponential backoff on 500, atomic lock, and sanitized publish_logs', async () => {
    const { repo, scheduler, ws, user, post } = await setupSchedulerFixture({
      baseBackoffMs: 10_000,
    });

    const t0 = new Date('2026-11-26T12:00:00.000Z');
    await scheduler.schedulePost({
      userId: user.id,
      workspaceId: ws.id,
      postId: post.id,
      clientRequestId: 'req-429-backoff',
      scheduledAt: t0.toISOString(),
      maxAttempts: 3,
    });

    // Simulate atomic lock check: claim directly with worker A, worker B gets 0
    const claimedA = await repo.claimNextDueJobs(
      new Date(t0.getTime() + 15 * 60_000).toISOString(),
      'worker-A',
      10,
      ws.id
    );
    expect(claimedA).toHaveLength(2);
    const claimedB = await repo.claimNextDueJobs(
      new Date(t0.getTime() + 15 * 60_000).toISOString(),
      'worker-B',
      10,
      ws.id
    );
    expect(claimedB).toHaveLength(0);

    // Reset lock to test scheduler retry flow cleanly
    for (const j of claimedA) {
      await repo.updatePublishJob(ws.id, j.id, {
        status: 'QUEUED',
        attempts: 0,
        lockedBy: null,
        lockedAt: null,
      });
    }

    // Attempt 1: Facebook hits 429 with Retry-After=90s, TikTok hits 500 (10s backoff)
    const tRun1 = new Date(t0.getTime() + 15 * 60_000);
    const res1 = await scheduler.runDueJobs({
      now: tRun1,
      workspaceId: ws.id,
      retryAfterSeconds: 90,
      adapters: createMockAdapterRegistry({
        scenarioByChannel: {
          facebook: 'RATE_LIMIT_429',
          tiktok: 'TRANSIENT_500',
        },
      }),
    });
    expect(res1.retrying).toBe(2);

    const fbJobAfter1 = res1.jobs.find((j) => j.channel === 'facebook')!;
    const ttJobAfter1 = res1.jobs.find((j) => j.channel === 'tiktok')!;
    expect(fbJobAfter1.nextRetryAt).toBe(new Date(tRun1.getTime() + 90_000).toISOString());
    expect(ttJobAfter1.nextRetryAt).toBe(new Date(tRun1.getTime() + 10_000).toISOString());

    // At +20s, only TikTok (10s backoff) is due; Facebook (90s Retry-After) must wait!
    const tRun2 = new Date(tRun1.getTime() + 20_000);
    const res2 = await scheduler.runDueJobs({
      now: tRun2,
      workspaceId: ws.id,
      adapters: createMockAdapterRegistry({
        scenarioByChannel: {
          tiktok: 'TRANSIENT_500',
        },
      }),
    });
    expect(res2.claimed).toBe(1);
    expect(res2.jobs[0]!.channel).toBe('tiktok');
    expect(res2.jobs[0]!.status).toBe('RETRYING');
    // Attempt 2 -> exponential backoff 10_000 * 2^(2-1) = 20_000ms
    expect(res2.jobs[0]!.nextRetryAt).toBe(new Date(tRun2.getTime() + 20_000).toISOString());

    // At +95s, both are due -> let both succeed
    const tRun3 = new Date(tRun1.getTime() + 95_000);
    const res3 = await scheduler.runDueJobs({
      now: tRun3,
      workspaceId: ws.id,
      adapters: createMockAdapterRegistry({
        scenarioByChannel: {
          facebook: 'SUCCESS',
          tiktok: 'SUCCESS',
        },
      }),
    });
    expect(res3.claimed).toBe(2);
    expect(res3.succeeded).toBe(2);

    // Ensure all publish_logs are sanitized and contain no raw/encrypted tokens
    const logs = await repo.listPublishLogsByPost(ws.id, post.id);
    expect(logs.length).toBeGreaterThanOrEqual(4);
    const logsDump = JSON.stringify(logs);
    expect(logsDump).not.toContain('sandbox_access_');
    expect(logsDump).not.toContain('v1:');
  });

  it('uses per-accountId single-flight refresh lock and passes freshAccount into adapter.publish on concurrent runDueJobs', async () => {
    const { repo, vault, auth, quotaGuard, scheduler, ws, user } = await setupSchedulerFixture();
    const now = new Date('2026-11-26T15:00:00.000Z');
    const encOldAccess = vault.encrypt('tt_old_stale_access', ws.id);
    const encOldRefresh = vault.encrypt('tt_one_time_refresh_token', ws.id);

    const liveTikTokAcc = await repo.createConnectedAccount({
      id: 'acc_live_tt_singleflight',
      workspaceId: ws.id,
      channel: 'tiktok',
      mode: 'live',
      externalAccountId: 'live_tt_creator_01',
      displayName: 'TikTok Live Shop',
      encryptedAccessToken: encOldAccess.ciphertext,
      encryptedRefreshToken: encOldRefresh.ciphertext,
      keyVersion: encOldAccess.keyVersion,
      tokenExpiresAt: new Date(now.getTime() + 10_000).toISOString(), // expiring within 60s
      status: 'ACTIVE',
      metadata: {},
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });

    const makePost = async (idx: number) => {
      const post = await repo.createPost({
        id: `post_live_sf_${idx}`,
        workspaceId: ws.id,
        createdBy: user.id,
        approvedBy: null,
        approvedAt: null,
        rejectionReason: null,
        title: `Video Live #${idx}`,
        baseContent: `Nội dung video #${idx}`,
        mediaUrls: [`https://cdn.dangbaidakenh.vn/video-${idx}.mp4`],
        status: 'DRAFT',
        scheduledAt: null,
        timezone: 'Asia/Ho_Chi_Minh',
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      });
      await repo.createChannelVariant({
        id: `var_live_sf_${idx}`,
        workspaceId: ws.id,
        postId: post.id,
        channel: 'tiktok',
        accountId: liveTikTokAcc.id,
        caption: `Caption #${idx}`,
        hashtags: ['#lumina'],
        mediaItems: [
          {
            url: `https://cdn.dangbaidakenh.vn/video-${idx}.mp4`,
            type: 'video',
            width: 1080,
            height: 1920,
            durationSec: 30,
          },
        ],
        firstComment: null,
        platformOptions: { postMode: 'MEDIA_UPLOAD' },
        status: 'READY',
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      });
      await scheduler.schedulePost({
        userId: user.id,
        workspaceId: ws.id,
        postId: post.id,
        clientRequestId: `req-live-sf-${idx}`,
        scheduledAt: now.toISOString(),
      });
    };

    await makePost(1);
    await makePost(2);

    let refreshCallCount = 0;
    const seenPublishAuthHeaders: string[] = [];

    const mockHttpClient = {
      async request(req: { url: string; method: string; headers?: Record<string, string>; body?: unknown }) {
        if (req.url === 'https://open.tiktokapis.com/v2/oauth/token/') {
          refreshCallCount += 1;
          await new Promise((r) => setTimeout(r, 25));
          if (refreshCallCount > 1) {
            return { status: 400, headers: {}, data: { error: 'refresh_token_already_used' } };
          }
          return {
            status: 200,
            headers: {},
            data: {
              access_token: 'tt_live_refreshed_token_999',
              expires_in: 86400,
            },
          };
        }
        if (req.url.includes('/creator_info/query/')) {
          if (req.headers?.Authorization) {
            seenPublishAuthHeaders.push(req.headers.Authorization);
          }
          return { status: 200, headers: {}, data: { data: { creator_username: 'shop' } } };
        }
        if (req.url.includes('/inbox/video/init/')) {
          if (req.headers?.Authorization) {
            seenPublishAuthHeaders.push(req.headers.Authorization);
          }
          return {
            status: 200,
            headers: {},
            data: { data: { publish_id: `tt_pub_${seenPublishAuthHeaders.length}` } },
          };
        }
        return { status: 404, headers: {}, data: {} };
      },
    };

    const [runA, runB] = await Promise.all([
      scheduler.runDueJobs({ now, workspaceId: ws.id, limit: 1, httpClient: mockHttpClient }),
      scheduler.runDueJobs({ now, workspaceId: ws.id, limit: 1, httpClient: mockHttpClient }),
    ]);

    expect(refreshCallCount).toBe(1);
    expect(runA.succeeded + runB.succeeded).toBe(2);
    expect(seenPublishAuthHeaders.length).toBe(4); // 2 preflight + 2 init
    for (const authHdr of seenPublishAuthHeaders) {
      expect(authHdr).toBe('Bearer tt_live_refreshed_token_999');
    }

    const updatedAccount = await repo.findConnectedAccountById(ws.id, liveTikTokAcc.id);
    expect(vault.decrypt(updatedAccount!.encryptedAccessToken, ws.id)).toBe(
      'tt_live_refreshed_token_999'
    );
  });

  it('schedules only requested input.channels when post has multiple channel variants', async () => {
    const { scheduler, ws, user, post } = await setupSchedulerFixture();
    const res = await scheduler.schedulePost({
      userId: user.id,
      workspaceId: ws.id,
      postId: post.id,
      clientRequestId: 'req-subset-fb-only',
      channels: ['facebook'],
      scheduledAt: '2026-11-26T10:00:00.000Z',
    });
    expect(res.jobs).toHaveLength(1);
    expect(res.jobs[0]!.channel).toBe('facebook');
  });
});
