import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as registerHandler } from '@/app/api/v1/auth/register/route';
import { POST as demoHandler } from '@/app/api/v1/auth/demo/route';
import { POST as createPostHandler } from '@/app/api/v1/posts/route';
import { POST as schedulePostHandler } from '@/app/api/v1/posts/[id]/schedule/route';
import { GET as listJobsHandler } from '@/app/api/v1/jobs/route';
import { POST as runDueJobsHandler } from '@/app/api/v1/jobs/run-due/route';
import { resetRuntimeForTests } from '@/lib/services/app-runtime';

function makeRequest(
  url: string,
  options?: {
    method?: string;
    body?: unknown;
    token?: string;
    workspaceId?: string;
  }
): NextRequest {
  const headers = new Headers();
  if (options?.token) {
    headers.set('authorization', `Bearer ${options.token}`);
  }
  if (options?.workspaceId) {
    headers.set('x-workspace-id', options.workspaceId);
  }
  if (options?.body !== undefined) {
    headers.set('content-type', 'application/json');
  }
  return new NextRequest(url, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe('POST /api/v1/jobs/run-due (Tenant-Isolated Queue Execution)', () => {
  beforeEach(async () => {
    await resetRuntimeForTests();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await runDueJobsHandler(
      makeRequest('http://localhost/api/v1/jobs/run-due', {
        method: 'POST',
        body: {},
      })
    );
    expect(res.status).toBe(401);
  });

  it('executes due jobs only within the authenticated tenant workspace', async () => {
    // 1. User A (demo)
    const demoRes = await demoHandler();
    const demoJson = await demoRes.json();
    const tokenA = demoJson.data.token as string;
    const wsA = demoJson.data.workspace.id as string;

    // 2. User B (registered separate tenant)
    const regRes = await registerHandler(
      makeRequest('http://localhost/api/v1/auth/register', {
        method: 'POST',
        body: {
          email: 'shopb@dangbaidakenh.vn',
          password: 'PasswordB@2026',
          fullName: 'Chủ Shop B',
          workspaceName: 'Cửa Hàng B',
          brandName: 'Shop B',
        },
      })
    );
    const regJson = await regRes.json();
    const tokenB = regJson.data.token as string;
    const wsB = regJson.data.workspace.id as string;

    // Create a due scheduled post in Workspace B (scheduled in the past)
    const postBRes = await createPostHandler(
      makeRequest('http://localhost/api/v1/posts', {
        method: 'POST',
        token: tokenB,
        workspaceId: wsB,
        body: {
          title: 'Bài hẹn lịch Shop B',
          sourceContent: 'Nội dung thử nghiệm nhẹ nhàng cho Shop B.',
          channels: ['facebook'],
          timezone: 'Asia/Ho_Chi_Minh',
        },
      })
    );
    const postBJson = await postBRes.json();
    const postBId = postBJson.data.post.id as string;

    const pastIso = '2026-01-01T08:00:00.000Z';
    const schedBRes = await schedulePostHandler(
      makeRequest(`http://localhost/api/v1/posts/${postBId}/schedule`, {
        method: 'POST',
        token: tokenB,
        workspaceId: wsB,
        body: {
          channels: ['facebook'],
          scheduledAt: pastIso,
          publishNow: false,
          alignToGoldenHour: false,
          idempotencyKey: 'key-shop-b-due-1',
        },
      }),
      { params: Promise.resolve({ id: postBId }) }
    );
    expect(schedBRes.status).toBe(201);

    // User A triggers run-due for Workspace A — must NOT execute Workspace B's due job
    const runARes = await runDueJobsHandler(
      makeRequest('http://localhost/api/v1/jobs/run-due', {
        method: 'POST',
        token: tokenA,
        workspaceId: wsA,
        body: { nowIso: '2026-12-01T00:00:00.000Z' },
      })
    );
    expect(runARes.status).toBe(200);

    // Verify Workspace B's job is still PENDING
    const jobsBResBefore = await listJobsHandler(
      makeRequest('http://localhost/api/v1/jobs', {
        token: tokenB,
        workspaceId: wsB,
      })
    );
    const jobsBJsonBefore = await jobsBResBefore.json();
    expect(jobsBJsonBefore.data.jobs[0].status).toBe('QUEUED');

    // User B triggers run-due for Workspace B — executes Workspace B's due job
    const runBRes = await runDueJobsHandler(
      makeRequest('http://localhost/api/v1/jobs/run-due', {
        method: 'POST',
        token: tokenB,
        workspaceId: wsB,
        body: { nowIso: '2026-12-01T00:00:00.000Z' },
      })
    );
    expect(runBRes.status).toBe(200);
    const runBJson = await runBRes.json();
    expect(runBJson.data.processed).toBeGreaterThanOrEqual(1);
    expect(runBJson.data.succeeded).toBeGreaterThanOrEqual(1);
  });
});
