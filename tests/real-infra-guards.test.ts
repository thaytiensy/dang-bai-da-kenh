import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { POST as connectAccountHandler } from '@/app/api/v1/accounts/route';
import { GET as oauthStartHandler } from '@/app/api/v1/accounts/oauth/[channel]/start/route';
import { POST as demoAuthHandler } from '@/app/api/v1/auth/demo/route';
import { POST as copilotVerifyHandler } from '@/app/api/v1/billing/copilot-verify/route';
import { GET as listDestinationsHandler } from '@/app/api/v1/destinations/route';
import { POST as inboundWebhookHandler } from '@/app/api/v1/webhook-inbound/route';
import { resetRuntimeForTests } from '@/lib/services/app-runtime';

function makeRequest(
  url: string,
  options: {
    method?: string;
    token?: string;
    workspaceId?: string;
    headers?: Record<string, string>;
    body?: unknown;
  } = {}
): NextRequest {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.workspaceId) headers['x-workspace-id'] = options.workspaceId;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  return new NextRequest(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe('Real Infrastructure Guards (OAuth Live, Inbound Webhook Key, Copilot Verify)', () => {
  beforeEach(() => {
    resetRuntimeForTests();
  });

  it('rejects live connect without OAuth, returns real OAUTH_NOT_CONFIGURED on start?mode=live, and enforces Inbound API key', async () => {
    const demoRes = await demoAuthHandler();
    expect(demoRes.status).toBe(200);
    const demoJson = await demoRes.json();
    const token = demoJson.data.token as string;
    const wsId = demoJson.data.workspace.id as string;

    // 1. Direct POST /api/v1/accounts with authMode=live must be rejected
    const liveDirectRes = await connectAccountHandler(
      makeRequest('http://localhost:4410/api/v1/accounts', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { channel: 'youtube', authMode: 'live', accountName: 'My YT' },
      })
    );
    expect(liveDirectRes.status).toBe(400);
    expect((await liveDirectRes.json()).error.code).toBe('OAUTH_REQUIRED');

    // 2. GET /api/v1/accounts/oauth/youtube/start?mode=live without GOOGLE_CLIENT_ID returns OAUTH_NOT_CONFIGURED (never fakes sandbox_ok)
    const prevClientId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;

    const liveStartMissing = await oauthStartHandler(
      makeRequest('http://localhost:4410/api/v1/accounts/oauth/youtube/start?mode=live', {
        token,
        workspaceId: wsId,
      }),
      { params: Promise.resolve({ channel: 'youtube' }) }
    );
    expect(liveStartMissing.status).toBe(400);
    expect((await liveStartMissing.json()).error.code).toBe('OAUTH_NOT_CONFIGURED');

    // 3. When GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET exist, start?mode=live returns real accounts.google.com URL
    process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-secret';
    const liveStartOk = await oauthStartHandler(
      makeRequest('http://localhost:4410/api/v1/accounts/oauth/youtube/start?mode=live', {
        token,
        workspaceId: wsId,
      }),
      { params: Promise.resolve({ channel: 'youtube' }) }
    );
    expect(liveStartOk.status).toBe(200);
    const liveStartJson = await liveStartOk.json();
    expect(liveStartJson.data.authorizationUrl).toContain('https://accounts.google.com/o/oauth2/v2/auth');

    if (prevClientId !== undefined) process.env.GOOGLE_CLIENT_ID = prevClientId;
    else delete process.env.GOOGLE_CLIENT_ID;
    if (prevSecret !== undefined) process.env.GOOGLE_CLIENT_SECRET = prevSecret;
    else delete process.env.GOOGLE_CLIENT_SECRET;

    // 4. Inbound webhook rejects missing or wrong X-API-Key, accepts real workspace key
    const destRes = await listDestinationsHandler(
      makeRequest('http://localhost:4410/api/v1/destinations', { token, workspaceId: wsId })
    );
    const destJson = await destRes.json();
    const realKey = destJson.data.inboundApiKey as string;
    expect(realKey).toMatch(/^wk_/);

    const badWebhook = await inboundWebhookHandler(
      makeRequest(`http://localhost:4410/api/v1/webhook-inbound?workspace_id=${wsId}`, {
        method: 'POST',
        headers: { 'x-api-key': 'wrong-key' },
        body: { content: 'Bài test' },
      })
    );
    expect(badWebhook.status).toBe(401);

    const okWebhook = await inboundWebhookHandler(
      makeRequest(`http://localhost:4410/api/v1/webhook-inbound?workspace_id=${wsId}`, {
        method: 'POST',
        headers: { 'x-api-key': realKey },
        body: { title: 'Bài từ Webhook thật', content: 'Nội dung kiểm tra webhook đã xác thực' },
      })
    );
    expect(okWebhook.status).toBe(201);

    // 5. Copilot QR check never fake-unlocks
    const qrRes = await copilotVerifyHandler(
      makeRequest('http://localhost:4410/api/v1/billing/copilot-verify', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { mode: 'qr_check', orderCode: 'PRO999111' },
      })
    );
    expect(qrRes.status).toBe(402);
  });
});
