import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as registerHandler } from '@/app/api/v1/auth/register/route';
import { POST as loginHandler } from '@/app/api/v1/auth/login/route';
import { POST as demoHandler } from '@/app/api/v1/auth/demo/route';
import { GET as meHandler } from '@/app/api/v1/auth/me/route';
import { POST as logoutHandler } from '@/app/api/v1/auth/logout/route';
import { GET as listWorkspacesHandler, POST as createWorkspaceHandler } from '@/app/api/v1/workspaces/route';
import { POST as switchWorkspaceHandler } from '@/app/api/v1/workspaces/switch/route';
import { PATCH as updateWorkspaceHandler } from '@/app/api/v1/workspaces/[id]/route';
import { POST as inviteMemberHandler, GET as listMembersHandler } from '@/app/api/v1/workspaces/[id]/members/route';
import { GET as getPlansHandler, POST as upgradePlanHandler } from '@/app/api/v1/billing/plans/route';
import { GET as getUsageHandler } from '@/app/api/v1/billing/usage/route';
import { GET as listAccountsHandler, POST as connectAccountHandler } from '@/app/api/v1/accounts/route';
import { GET as oauthStartHandler } from '@/app/api/v1/accounts/oauth/[channel]/start/route';
import { GET as oauthCallbackGetHandler, POST as oauthCallbackHandler } from '@/app/api/v1/accounts/oauth/[channel]/callback/route';
import { POST as uploadMediaHandler } from '@/app/api/v1/media/upload/route';
import { GET as listPostsHandler, POST as createPostHandler } from '@/app/api/v1/posts/route';
import { GET as getPostHandler, PATCH as patchPostHandler } from '@/app/api/v1/posts/[id]/route';
import { POST as optimizePostHandler } from '@/app/api/v1/posts/[id]/optimize/route';
import { POST as schedulePostHandler } from '@/app/api/v1/posts/[id]/schedule/route';
import { POST as publishNowHandler } from '@/app/api/v1/posts/[id]/publish-now/route';
import { GET as listJobsHandler } from '@/app/api/v1/jobs/route';
import { POST as cancelJobHandler } from '@/app/api/v1/jobs/[id]/cancel/route';
import { POST as retryJobHandler } from '@/app/api/v1/jobs/[id]/retry/route';
import { GET as getJobLogsHandler } from '@/app/api/v1/jobs/[id]/logs/route';
import { POST as cronPublishHandler } from '@/app/api/v1/cron/publish/route';
import { createSignedPlanCode } from '@/lib/billing/license-verify';
import { appRuntime, resetRuntimeForTests } from '@/lib/services/app-runtime';

function makeRequest(
  url: string,
  options?: {
    method?: string;
    body?: unknown;
    token?: string;
    workspaceId?: string;
    headers?: Record<string, string>;
  }
): NextRequest {
  const headers = new Headers(options?.headers ?? {});
  if (options?.token) {
    headers.set('authorization', `Bearer ${options.token}`);
  }
  if (options?.workspaceId) {
    headers.set('x-workspace-id', options.workspaceId);
  }
  if (options?.body !== undefined && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }

  return new NextRequest(url, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe('Omni-Post Studio Multi-Tenant SaaS API v1', () => {
  beforeEach(() => {
    resetRuntimeForTests();
  });

  it('returns 401 when unauthenticated on protected routes and supports register/login/me/logout', async () => {
    const unauthRes = await meHandler(makeRequest('http://localhost:4410/api/v1/auth/me'));
    expect(unauthRes.status).toBe(401);

    const regRes = await registerHandler(
      makeRequest('http://localhost:4410/api/v1/auth/register', {
        method: 'POST',
        body: {
          email: 'owner@shopa.vn',
          password: 'password123',
          fullName: 'Chủ Shop A',
          workspaceName: 'Shop A Studio',
          brandName: 'Shop A',
        },
      })
    );
    expect(regRes.status).toBe(201);
    const regJson = await regRes.json();
    expect(regJson.ok).toBe(true);
    expect(regJson.data.workspace.planTier).toBe('FREE');
    expect(regJson.data.token).toBeTruthy();

    const loginRes = await loginHandler(
      makeRequest('http://localhost:4410/api/v1/auth/login', {
        method: 'POST',
        body: { email: 'owner@shopa.vn', password: 'password123' },
      })
    );
    expect(loginRes.status).toBe(200);
    const loginJson = await loginRes.json();
    expect(loginJson.ok).toBe(true);

    const meRes = await meHandler(
      makeRequest('http://localhost:4410/api/v1/auth/me', {
        token: loginJson.data.token,
        workspaceId: loginJson.data.activeWorkspace.id,
      })
    );
    expect(meRes.status).toBe(200);
    const meJson = await meRes.json();
    expect(meJson.data.user.email).toBe('owner@shopa.vn');

    const logoutRes = await logoutHandler();
    expect(logoutRes.status).toBe(200);
  });

  it('supports 1-tap Demo Workspace with pre-seeded channels and draft post', async () => {
    const demoRes = await demoHandler();
    expect(demoRes.status).toBe(200);
    const demoJson = await demoRes.json();
    expect(demoJson.ok).toBe(true);
    expect(demoJson.data.user.isDemo).toBe(true);
    expect(demoJson.data.workspace.planTier).toBe('PRO');

    const token = demoJson.data.token as string;
    const wsId = demoJson.data.workspace.id as string;

    const accountsRes = await listAccountsHandler(
      makeRequest('http://localhost:4410/api/v1/accounts', { token, workspaceId: wsId })
    );
    const accountsJson = await accountsRes.json();
    expect(accountsJson.data.accounts.length).toBe(2);

    const postsRes = await listPostsHandler(
      makeRequest('http://localhost:4410/api/v1/posts', { token, workspaceId: wsId })
    );
    const postsJson = await postsRes.json();
    expect(postsJson.data.posts.length).toBe(1);
  });

  it('strictly isolates tenants across workspaces (403 TENANT_ACCESS_DENIED) and enforces RBAC', async () => {
    const regA = await (
      await registerHandler(
        makeRequest('http://localhost:4410/api/v1/auth/register', {
          method: 'POST',
          body: {
            email: 'a@tenant.vn',
            password: 'password123',
            fullName: 'User A',
            workspaceName: 'Tenant A',
          },
        })
      )
    ).json();

    const regB = await (
      await registerHandler(
        makeRequest('http://localhost:4410/api/v1/auth/register', {
          method: 'POST',
          body: {
            email: 'b@tenant.vn',
            password: 'password123',
            fullName: 'User B',
            workspaceName: 'Tenant B',
          },
        })
      )
    ).json();

    const tokenA = regA.data.token as string;
    const wsA = regA.data.workspace.id as string;
    const tokenB = regB.data.token as string;

    // User A creates a post in Workspace A
    const postRes = await createPostHandler(
      makeRequest('http://localhost:4410/api/v1/posts', {
        method: 'POST',
        token: tokenA,
        workspaceId: wsA,
        body: {
          title: 'Secret Post A',
          sourceContent: 'Nội dung độc quyền của Tenant A.',
          channels: ['facebook'],
        },
      })
    );
    expect(postRes.status).toBe(201);
    const postIdA = (await postRes.json()).data.post.id as string;

    // User B tries to access Workspace A posts using x-workspace-id -> MUST return 403
    const crossListRes = await listPostsHandler(
      makeRequest('http://localhost:4410/api/v1/posts', {
        token: tokenB,
        workspaceId: wsA,
      })
    );
    expect(crossListRes.status).toBe(403);
    expect((await crossListRes.json()).error.code).toBe('TENANT_ACCESS_DENIED');

    // User B tries to read Post A directly -> MUST return 403
    const crossDetailRes = await getPostHandler(
      makeRequest(`http://localhost:4410/api/v1/posts/${postIdA}`, {
        token: tokenB,
        workspaceId: wsA,
      }),
      { params: Promise.resolve({ id: postIdA }) }
    );
    expect(crossDetailRes.status).toBe(403);

    // User B tries to PATCH Workspace A -> MUST return 403
    const crossPatchWs = await updateWorkspaceHandler(
      makeRequest(`http://localhost:4410/api/v1/workspaces/${wsA}`, {
        method: 'PATCH',
        token: tokenB,
        workspaceId: wsA,
        body: { brandName: 'Hacked' },
      }),
      { params: Promise.resolve({ id: wsA }) }
    );
    expect(crossPatchWs.status).toBe(403);

    // Unpaid upgrade MUST be rejected with 402
    const unpaidUpgrade = await upgradePlanHandler(
      makeRequest('http://localhost:4410/api/v1/billing/plans', {
        method: 'POST',
        token: tokenA,
        workspaceId: wsA,
        body: { planTier: 'PRO' },
      })
    );
    expect(unpaidUpgrade.status).toBe(402);

    // Upgrade Workspace A to PRO with valid server-signed activationCode -> invite User B as VIEWER
    process.env.PRO_LICENSE_SECRET = 'test-license-secret-2026';
    const proCodeA = createSignedPlanCode('PRO', 'TENANT', process.env.PRO_LICENSE_SECRET);
    const paidUpgradeA = await upgradePlanHandler(
      makeRequest('http://localhost:4410/api/v1/billing/plans', {
        method: 'POST',
        token: tokenA,
        workspaceId: wsA,
        body: { planTier: 'PRO', activationCode: proCodeA },
      })
    );
    expect(paidUpgradeA.status).toBe(200);

    const inviteRes = await inviteMemberHandler(
      makeRequest(`http://localhost:4410/api/v1/workspaces/${wsA}/members`, {
        method: 'POST',
        token: tokenA,
        workspaceId: wsA,
        body: { email: 'b@tenant.vn', role: 'VIEWER' },
      }),
      { params: Promise.resolve({ id: wsA }) }
    );
    expect(inviteRes.status).toBe(201);

    const viewerReadPosts = await listPostsHandler(
      makeRequest('http://localhost:4410/api/v1/posts', {
        token: tokenB,
        workspaceId: wsA,
      })
    );
    expect(viewerReadPosts.status).toBe(200);

    const viewerCreatePost = await createPostHandler(
      makeRequest('http://localhost:4410/api/v1/posts', {
        method: 'POST',
        token: tokenB,
        workspaceId: wsA,
        body: {
          title: 'Viewer try write',
          sourceContent: 'Should be blocked',
          channels: ['facebook'],
        },
      })
    );
    expect(viewerCreatePost.status).toBe(403);
    expect((await viewerCreatePost.json()).error.code).toBe('INSUFFICIENT_ROLE');
  });

  it('enforces plan limits, workspace switching, member management, and billing usage', async () => {
    const reg = await (
      await registerHandler(
        makeRequest('http://localhost:4410/api/v1/auth/register', {
          method: 'POST',
          body: {
            email: 'agency@omni.vn',
            password: 'password123',
            fullName: 'Agency Boss',
            workspaceName: 'Brand 1',
          },
        })
      )
    ).json();
    const token = reg.data.token as string;
    const ws1 = reg.data.workspace.id as string;

    const plansRes = await getPlansHandler();
    expect(plansRes.status).toBe(200);
    expect((await plansRes.json()).data.plans.length).toBe(4);

    // FREE plan blocks 2nd workspace
    const secondWsBlocked = await createWorkspaceHandler(
      makeRequest('http://localhost:4410/api/v1/workspaces', {
        method: 'POST',
        token,
        body: { name: 'Brand 2' },
      })
    );
    expect(secondWsBlocked.status).toBe(403);
    expect((await secondWsBlocked.json()).error.code).toBe('PLAN_LIMIT_EXCEEDED');

    // Upgrade to PRO with valid server-signed activationCode -> allows creating 2nd workspace & switching
    process.env.PRO_LICENSE_SECRET = 'test-license-secret-2026';
    const proCodeB = createSignedPlanCode('PRO', 'AGENCY', process.env.PRO_LICENSE_SECRET);
    const upgradeRes = await upgradePlanHandler(
      makeRequest('http://localhost:4410/api/v1/billing/plans', {
        method: 'POST',
        token,
        workspaceId: ws1,
        body: { planTier: 'PRO', activationCode: proCodeB },
      })
    );
    expect(upgradeRes.status).toBe(200);

    const ws2Res = await createWorkspaceHandler(
      makeRequest('http://localhost:4410/api/v1/workspaces', {
        method: 'POST',
        token,
        body: { name: 'Brand 2', brandName: 'Brand Two' },
      })
    );
    expect(ws2Res.status).toBe(201);
    const ws2 = (await ws2Res.json()).data.workspace.id as string;

    const listWsRes = await listWorkspacesHandler(
      makeRequest('http://localhost:4410/api/v1/workspaces', { token })
    );
    expect((await listWsRes.json()).data.workspaces.length).toBe(2);

    const switchRes = await switchWorkspaceHandler(
      makeRequest('http://localhost:4410/api/v1/workspaces/switch', {
        method: 'POST',
        token,
        body: { workspaceId: ws2 },
      })
    );
    expect(switchRes.status).toBe(200);
    const switchJson = await switchRes.json();
    expect(switchJson.data.activeWorkspace.id).toBe(ws2);

    const membersRes = await listMembersHandler(
      makeRequest(`http://localhost:4410/api/v1/workspaces/${ws1}/members`, {
        token: switchJson.data.token,
        workspaceId: ws1,
      }),
      { params: Promise.resolve({ id: ws1 }) }
    );
    expect(membersRes.status).toBe(200);

    const usageRes = await getUsageHandler(
      makeRequest('http://localhost:4410/api/v1/billing/usage', {
        token: switchJson.data.token,
        workspaceId: ws2,
      })
    );
    expect(usageRes.status).toBe(200);
    expect((await usageRes.json()).data.quota.workspacesUsed).toBe(2);
  });

  it('handles OAuth sandbox, media presign, AI policy guard, Threads split, idempotent schedule, cron & logs', async () => {
    const demoJson = await (await demoHandler()).json();
    const token = demoJson.data.token as string;
    const wsId = demoJson.data.workspace.id as string;

    // Connect OAuth Threads sandbox using HMAC-signed state from /start
    const oauthStartRes = await oauthStartHandler(
      makeRequest('http://localhost:4410/api/v1/accounts/oauth/threads/start?mode=sandbox', {
        token,
        workspaceId: wsId,
      }),
      { params: Promise.resolve({ channel: 'threads' }) }
    );
    expect(oauthStartRes.status).toBe(200);
    const oauthStartJson = await oauthStartRes.json();
    const signedState = oauthStartJson.data.state as string;
    expect(signedState).toContain('.');

    const oauthCbRes = await oauthCallbackHandler(
      makeRequest('http://localhost:4410/api/v1/accounts/oauth/threads/callback', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { code: 'ok', mode: 'sandbox', state: signedState },
      }),
      { params: Promise.resolve({ channel: 'threads' }) }
    );
    expect(oauthCbRes.status).toBe(201);

    // Reusing same state nonce must be rejected with INVALID_OAUTH_STATE
    const replayCbRes = await oauthCallbackHandler(
      makeRequest('http://localhost:4410/api/v1/accounts/oauth/threads/callback', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { code: 'ok', mode: 'sandbox', state: signedState },
      }),
      { params: Promise.resolve({ channel: 'threads' }) }
    );
    expect(replayCbRes.status).toBe(400);
    expect((await replayCbRes.json()).error.code).toBe('INVALID_OAUTH_STATE');

    // Direct connect YouTube
    const ytRes = await connectAccountHandler(
      makeRequest('http://localhost:4410/api/v1/accounts', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { channel: 'youtube', authMode: 'sandbox', accountName: 'Demo YouTube' },
      })
    );
    expect(ytRes.status).toBe(201);

    // Media processing plan & real upload validation
    const mediaPlan = appRuntime.buildMediaProcessingPlan({
      fileName: 'reel-product.mp4',
      contentType: 'video/mp4',
      sizeBytes: 1024 * 1024,
      cropMode: 'smart_focus',
    });
    expect(mediaPlan.safeZoneSpec.safeWidth).toBe(860);
    expect(mediaPlan.safeZoneSpec.safeHeight).toBe(1180);

    const uploadMissingBlobOrFile = await uploadMediaHandler(
      makeRequest('http://localhost:4410/api/v1/media/upload', {
        method: 'POST',
        token,
        workspaceId: wsId,
      })
    );
    expect([400, 503]).toContain(uploadMissingBlobOrFile.status);

    // Create post with banned term ("100%") and long text for Threads split
    const longContent = `${'Sản phẩm chính hãng hỗ trợ cải thiện trải nghiệm hàng ngày 100% tự nhiên. '.repeat(12)}`;
    const createPostRes = await createPostHandler(
      makeRequest('http://localhost:4410/api/v1/posts', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: {
          title: 'Review sản phẩm mới',
          sourceContent: longContent,
          channels: ['facebook', 'threads'],
          policyMode: 'strict_ecommerce',
        },
      })
    );
    expect(createPostRes.status).toBe(201);
    const postJson = await createPostRes.json();
    const postId = postJson.data.post.id as string;
    expect(postJson.data.post.variants.facebook.warnings.length).toBeGreaterThan(0);
    expect(postJson.data.post.variants.threads.threadParts.length).toBeGreaterThan(1);

    // Optimize increments AI quota
    const optRes = await optimizePostHandler(
      makeRequest(`http://localhost:4410/api/v1/posts/${postId}/optimize`, {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { tone: 'expert_share' },
      }),
      { params: Promise.resolve({ id: postId }) }
    );
    expect(optRes.status).toBe(200);
    expect((await optRes.json()).data.quota.aiGenerationsThisMonth).toBe(1);

    // Idempotent scheduling
    const sched1 = await (
      await schedulePostHandler(
        makeRequest(`http://localhost:4410/api/v1/posts/${postId}/schedule`, {
          method: 'POST',
          token,
          workspaceId: wsId,
          body: {
            channels: ['facebook', 'threads'],
            publishNow: true,
            idempotencyKey: 'batch-001',
          },
        }),
        { params: Promise.resolve({ id: postId }) }
      )
    ).json();
    expect(sched1.data.jobs.length).toBe(2);
    expect(sched1.data.quota.postsScheduledThisMonth).toBe(1);

    // Repeat with same idempotencyKey -> returns same jobs, no duplicate quota charge
    const sched2 = await (
      await schedulePostHandler(
        makeRequest(`http://localhost:4410/api/v1/posts/${postId}/schedule`, {
          method: 'POST',
          token,
          workspaceId: wsId,
          body: {
            channels: ['facebook', 'threads'],
            publishNow: true,
            idempotencyKey: 'batch-001',
          },
        }),
        { params: Promise.resolve({ id: postId }) }
      )
    ).json();
    expect(sched2.data.jobs.map((j: { id: string }) => j.id)).toEqual(
      sched1.data.jobs.map((j: { id: string }) => j.id)
    );
    expect(sched2.data.quota.postsScheduledThisMonth).toBe(1);

    // Cancel and retry one job before cron
    const firstJobId = sched1.data.jobs[0].id as string;
    const cancelRes = await cancelJobHandler(
      makeRequest(`http://localhost:4410/api/v1/jobs/${firstJobId}/cancel`, {
        method: 'POST',
        token,
        workspaceId: wsId,
      }),
      { params: Promise.resolve({ id: firstJobId }) }
    );
    expect(cancelRes.status).toBe(200);
    expect((await cancelRes.json()).data.job.status).toBe('CANCELLED');

    const retryRes = await retryJobHandler(
      makeRequest(`http://localhost:4410/api/v1/jobs/${firstJobId}/retry`, {
        method: 'POST',
        token,
        workspaceId: wsId,
      }),
      { params: Promise.resolve({ id: firstJobId }) }
    );
    expect(retryRes.status).toBe(200);
    expect((await retryRes.json()).data.job.status).toBe('QUEUED');

    // Run cron publish
    const cronRes = await cronPublishHandler(
      makeRequest('http://localhost:4410/api/v1/cron/publish', { method: 'POST' })
    );
    expect(cronRes.status).toBe(200);
    const cronJson = await cronRes.json();
    expect(cronJson.data.succeeded).toBe(2);

    // List jobs and logs
    const jobsRes = await listJobsHandler(
      makeRequest('http://localhost:4410/api/v1/jobs', { token, workspaceId: wsId })
    );
    expect((await jobsRes.json()).data.jobs.every((j: { status: string }) => j.status === 'SUCCEEDED')).toBe(
      true
    );

    const logsRes = await getJobLogsHandler(
      makeRequest(`http://localhost:4410/api/v1/jobs/${firstJobId}/logs`, {
        token,
        workspaceId: wsId,
      }),
      { params: Promise.resolve({ id: firstJobId }) }
    );
    expect(logsRes.status).toBe(200);
    expect((await logsRes.json()).data.logs.length).toBeGreaterThanOrEqual(4);
  });

  it('rejects OAuth GET/POST callbacks with missing/invalid state or missing CSRF cookie and accepts valid GET flow', async () => {
    const demoJson = await (await demoHandler()).json();
    const token = demoJson.data.token as string;
    const wsId = demoJson.data.workspace.id as string;

    // 1. POST missing state
    const postMissing = await oauthCallbackHandler(
      makeRequest('http://localhost:4410/api/v1/accounts/oauth/facebook/callback', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { code: 'ok', mode: 'sandbox' },
      }),
      { params: Promise.resolve({ channel: 'facebook' }) }
    );
    expect(postMissing.status).toBe(400);
    expect((await postMissing.json()).error.code).toBe('INVALID_OAUTH_STATE');

    // 2. POST tampered state
    const postTampered = await oauthCallbackHandler(
      makeRequest('http://localhost:4410/api/v1/accounts/oauth/facebook/callback', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { code: 'ok', mode: 'sandbox', state: 'tampered.payload' },
      }),
      { params: Promise.resolve({ channel: 'facebook' }) }
    );
    expect(postTampered.status).toBe(403);
    expect((await postTampered.json()).error.code).toBe('INVALID_OAUTH_STATE');

    // 3. GET missing state and cookie
    const getMissing = await oauthCallbackGetHandler(
      makeRequest('http://localhost:4410/api/v1/accounts/oauth/facebook/callback?code=ok&mode=sandbox', {
        token,
        workspaceId: wsId,
      }),
      { params: Promise.resolve({ channel: 'facebook' }) }
    );
    expect(getMissing.status).toBe(400);
    expect((await getMissing.json()).error.code).toBe('INVALID_OAUTH_STATE');

    // 4. Start GET -> GET callback without CSRF cookie must fail 403
    const startRes = await oauthStartHandler(
      makeRequest('http://localhost:4410/api/v1/accounts/oauth/zalo/start?mode=sandbox', {
        token,
        workspaceId: wsId,
      }),
      { params: Promise.resolve({ channel: 'zalo' }) }
    );
    const startJson = await startRes.json();
    const state = startJson.data.state as string;
    const setCookie = startRes.headers.get('set-cookie') || '';
    const nonceCookie = setCookie.split(';')[0];
    expect(nonceCookie).toContain('dang_bai_oauth_nonce=');

    const getNoCookie = await oauthCallbackGetHandler(
      makeRequest(`http://localhost:4410/api/v1/accounts/oauth/zalo/callback?state=${encodeURIComponent(state)}&code=ok&mode=sandbox`, {
        token,
        workspaceId: wsId,
      }),
      { params: Promise.resolve({ channel: 'zalo' }) }
    );
    expect(getNoCookie.status).toBe(403);
    expect((await getNoCookie.json()).error.code).toBe('INVALID_OAUTH_STATE');

    // 5. GET callback with valid state + matching HttpOnly cookie succeeds 201
    const getValid = await oauthCallbackGetHandler(
      makeRequest(`http://localhost:4410/api/v1/accounts/oauth/zalo/callback?state=${encodeURIComponent(state)}&code=ok&mode=sandbox`, {
        token,
        workspaceId: wsId,
        headers: { cookie: nonceCookie },
      }),
      { params: Promise.resolve({ channel: 'zalo' }) }
    );
    expect(getValid.status).toBe(201);
  });

  it('schedules only selected subset of channels, blocks FREE plan channel quota bypass, and prevents DRAFT downgrade after schedule', async () => {
    const regJson = await (
      await registerHandler(
        makeRequest('http://localhost:4410/api/v1/auth/register', {
          method: 'POST',
          body: {
            email: 'free-shop@dangbaidakenh.vn',
            password: 'MatKhau123!',
            fullName: 'Chủ Shop Miễn Phí',
            workspaceName: 'Shop Miễn Phí',
          },
        })
      )
    ).json();
    const token = regJson.data.token as string;
    const wsId = regJson.data.workspace.id as string;

    // Verify /auth/me includes real role on workspaces list
    const meJson = await (
      await meHandler(makeRequest('http://localhost:4410/api/v1/auth/me', { token, workspaceId: wsId }))
    ).json();
    expect(meJson.data.workspaces[0].role).toBe('OWNER');

    // Create 2-channel post [facebook, tiktok]
    const createRes = await createPostHandler(
      makeRequest('http://localhost:4410/api/v1/posts', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: {
          title: 'Khuyến mãi cuối tuần',
          sourceContent: 'Sản phẩm chính hãng hỗ trợ chăm sóc da dịu nhẹ mỗi ngày.',
          channels: ['facebook', 'tiktok'],
        },
      })
    );
    expect(createRes.status).toBe(201);
    const postId = (await createRes.json()).data.post.id as string;

    // Schedule ONLY [facebook] -> 201 and ONLY 1 Facebook job created
    const schedFb = await schedulePostHandler(
      makeRequest(`http://localhost:4410/api/v1/posts/${postId}/schedule`, {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: {
          channels: ['facebook'],
          publishNow: true,
          idempotencyKey: 'req-fb-only-01',
        },
      }),
      { params: Promise.resolve({ id: postId }) }
    );
    expect(schedFb.status).toBe(201);
    const schedFbJson = await schedFb.json();
    expect(schedFbJson.data.jobs).toHaveLength(1);
    expect(schedFbJson.data.jobs[0].channel).toBe('facebook');

    // Attempting to revert a scheduled post back to DRAFT -> 409 INVALID_STATE_TRANSITION
    const revertDraft = await patchPostHandler(
      makeRequest(`http://localhost:4410/api/v1/posts/${postId}`, {
        method: 'PATCH',
        token,
        workspaceId: wsId,
        body: { status: 'DRAFT' },
      }),
      { params: Promise.resolve({ id: postId }) }
    );
    expect(revertDraft.status).toBe(409);
    expect((await revertDraft.json()).error.code).toBe('INVALID_STATE_TRANSITION');

    // Create a 3-channel post on FREE plan (maxChannels = 2; facebook already auto-connected)
    // Scheduling [facebook, tiktok, threads] requires adding 2 new channels -> total 3 > 2 -> MUST fail 403 CHANNEL_LIMIT_EXCEEDED
    const create3Res = await createPostHandler(
      makeRequest('http://localhost:4410/api/v1/posts', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: {
          title: 'Bài viết 3 kênh',
          sourceContent: 'Nội dung thử nghiệm giới hạn kênh gói Miễn phí.',
          channels: ['facebook', 'tiktok', 'threads'],
        },
      })
    );
    const post3Id = (await create3Res.json()).data.post.id as string;

    const overLimitSched = await schedulePostHandler(
      makeRequest(`http://localhost:4410/api/v1/posts/${post3Id}/schedule`, {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: {
          channels: ['facebook', 'tiktok', 'threads'],
          publishNow: true,
          idempotencyKey: 'req-over-limit-sched',
        },
      }),
      { params: Promise.resolve({ id: post3Id }) }
    );
    expect(overLimitSched.status).toBe(403);
    expect((await overLimitSched.json()).error.code).toBe('CHANNEL_LIMIT_EXCEEDED');

    const overLimitPubNow = await publishNowHandler(
      makeRequest(`http://localhost:4410/api/v1/posts/${post3Id}/publish-now`, {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: {
          channels: ['facebook', 'tiktok', 'threads'],
          idempotencyKey: 'req-over-limit-pubnow',
        },
      }),
      { params: Promise.resolve({ id: post3Id }) }
    );
    expect(overLimitPubNow.status).toBe(403);
    expect((await overLimitPubNow.json()).error.code).toBe('CHANNEL_LIMIT_EXCEEDED');
  });
});
