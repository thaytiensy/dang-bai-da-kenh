import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { POST as connectAccountHandler } from '@/app/api/v1/accounts/route';
import { GET as oauthStartHandler } from '@/app/api/v1/accounts/oauth/[channel]/start/route';
import {
  DELETE as deleteGeneratedAppHandler,
  GET as listGeneratedAppsHandler,
  POST as generateAppHandler,
} from '@/app/api/v1/app-builder/generate/route';
import { POST as demoAuthHandler } from '@/app/api/v1/auth/demo/route';
import { GET as copilotStatusHandler, POST as copilotUsageHandler } from '@/app/api/v1/billing/copilot-status/route';
import { POST as copilotVerifyHandler } from '@/app/api/v1/billing/copilot-verify/route';
import { POST as billingPlansHandler } from '@/app/api/v1/billing/plans/route';
import { GET as listBotsHandler } from '@/app/api/v1/bots/route';
import { GET as listDestinationsHandler } from '@/app/api/v1/destinations/route';
import { POST as inboundWebhookHandler } from '@/app/api/v1/webhook-inbound/route';
import { createInitialSpec } from '@/core/app-builder/consultant-engine';
import { CryptoVault, InstagramAdapter, type ConnectedAccount, type HttpClient } from '@/core/backend-index';
import { createSignedCopilotCode, createSignedPlanCode } from '@/lib/billing/license-verify';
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

describe('Real Infrastructure Guards (OAuth Live, Billing, Copilot DB, AppBuilder DB, Inbound, IG Carousel)', () => {
  beforeEach(() => {
    resetRuntimeForTests();
  });

  it('rejects live connect without OAuth, enforces Inbound API key + publish_now, and blocks unpaid billing upgrades', async () => {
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

    // 2. GET /api/v1/accounts/oauth/youtube/start?mode=live without GOOGLE_CLIENT_ID returns OAUTH_NOT_CONFIGURED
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

    // 3. When GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET exist, returns accounts.google.com URL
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
    expect((await liveStartOk.json()).data.authorizationUrl).toContain(
      'https://accounts.google.com/o/oauth2/v2/auth'
    );

    if (prevClientId !== undefined) process.env.GOOGLE_CLIENT_ID = prevClientId;
    else delete process.env.GOOGLE_CLIENT_ID;
    if (prevSecret !== undefined) process.env.GOOGLE_CLIENT_SECRET = prevSecret;
    else delete process.env.GOOGLE_CLIENT_SECRET;

    // 4. Inbound webhook enforces X-API-Key and executes action='publish_now'
    const destRes = await listDestinationsHandler(
      makeRequest('http://localhost:4410/api/v1/destinations', { token, workspaceId: wsId })
    );
    const realKey = (await destRes.json()).data.inboundApiKey as string;
    expect(realKey).toMatch(/^wk_/);

    const badWebhook = await inboundWebhookHandler(
      makeRequest(`http://localhost:4410/api/v1/webhook-inbound?workspace_id=${wsId}`, {
        method: 'POST',
        headers: { 'x-api-key': 'wrong-key' },
        body: { content: 'Bài test' },
      })
    );
    expect(badWebhook.status).toBe(401);

    const publishWebhook = await inboundWebhookHandler(
      makeRequest(`http://localhost:4410/api/v1/webhook-inbound?workspace_id=${wsId}`, {
        method: 'POST',
        headers: { 'x-api-key': realKey },
        body: {
          title: 'Bài xuất bản ngay từ Webhook',
          content: 'Sản phẩm hỗ trợ cải thiện trải nghiệm hàng ngày cho gia đình.',
          action: 'publish_now',
          channels: ['facebook'],
        },
      })
    );
    expect(publishWebhook.status).toBe(201);
    const publishWebhookJson = await publishWebhook.json();
    expect(publishWebhookJson.data.action).toBe('publish_now');
    expect(publishWebhookJson.data.jobsCount).toBe(1);
    expect(publishWebhookJson.data.status).toBe('PUBLISHED');

    // 5. Billing plans: unpaid upgrade rejected (402), create_order saves PENDING (201), verify_order returns 402, valid signed code upgrades (200)
    const unpaidRes = await billingPlansHandler(
      makeRequest('http://localhost:4410/api/v1/billing/plans', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { planTier: 'BUSINESS' },
      })
    );
    expect(unpaidRes.status).toBe(402);

    const orderRes = await billingPlansHandler(
      makeRequest('http://localhost:4410/api/v1/billing/plans', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { planTier: 'BUSINESS', action: 'create_order', billingCycle: 'monthly' },
      })
    );
    expect(orderRes.status).toBe(201);
    const orderCode = (await orderRes.json()).data.order.orderCode as string;

    const verifyUnpaid = await billingPlansHandler(
      makeRequest('http://localhost:4410/api/v1/billing/plans', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { planTier: 'BUSINESS', action: 'verify_order', orderCode },
      })
    );
    expect(verifyUnpaid.status).toBe(402);

    const prevLic = process.env.PRO_LICENSE_SECRET;
    process.env.PRO_LICENSE_SECRET = 'secret-test-billing';
    const validPlanCode = createSignedPlanCode('BUSINESS', 'CORP', process.env.PRO_LICENSE_SECRET);
    const paidRes = await billingPlansHandler(
      makeRequest('http://localhost:4410/api/v1/billing/plans', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { planTier: 'BUSINESS', orderCode, activationCode: validPlanCode },
      })
    );
    expect(paidRes.status).toBe(200);
    expect((await paidRes.json()).data.workspace.planTier).toBe('BUSINESS');

    // 6. Copilot QR check returns 402; valid activation code persists Pro state in DB
    const qrRes = await copilotVerifyHandler(
      makeRequest('http://localhost:4410/api/v1/billing/copilot-verify', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { mode: 'qr_check', orderCode: 'PRO999111' },
      })
    );
    expect(qrRes.status).toBe(402);

    const freeRunRes = await copilotUsageHandler(
      makeRequest('http://localhost:4410/api/v1/billing/copilot-status', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { action: 'record_free_run' },
      })
    );
    expect(freeRunRes.status).toBe(200);
    expect((await freeRunRes.json()).data.subscription.freeRunsUsed).toBe(1);

    const validCopilotCode = createSignedCopilotCode('VIP1Y', process.env.PRO_LICENSE_SECRET);
    const activateCopilot = await copilotVerifyHandler(
      makeRequest('http://localhost:4410/api/v1/billing/copilot-verify', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { mode: 'activation_code', activationCode: validCopilotCode },
      })
    );
    expect(activateCopilot.status).toBe(200);

    const statusRes = await copilotStatusHandler(
      makeRequest('http://localhost:4410/api/v1/billing/copilot-status', {
        token,
        workspaceId: wsId,
      })
    );
    expect(statusRes.status).toBe(200);
    expect((await statusRes.json()).data.subscription.tier).toBe('pro');

    if (prevLic !== undefined) process.env.PRO_LICENSE_SECRET = prevLic;
    else delete process.env.PRO_LICENSE_SECRET;
  });

  it('persists generated apps in DB, returns real bot fleet stats, and publishes Instagram live carousels', async () => {
    const demoRes = await demoAuthHandler();
    const demoJson = await demoRes.json();
    const token = demoJson.data.token as string;
    const wsId = demoJson.data.workspace.id as string;

    // App builder saves to generated_apps & updates real bot stats
    const spec = createInitialSpec('fnb', 'Quán Cà Phê Sài Gòn');
    const genRes = await generateAppHandler(
      makeRequest('http://localhost:4410/api/v1/app-builder/generate', {
        method: 'POST',
        token,
        workspaceId: wsId,
        body: { spec },
      })
    );
    expect(genRes.status).toBe(201);
    const genJson = await genRes.json();
    const appId = genJson.data.id as string;

    const listApps = await listGeneratedAppsHandler(
      makeRequest('http://localhost:4410/api/v1/app-builder/generate', {
        token,
        workspaceId: wsId,
      })
    );
    expect(listApps.status).toBe(200);
    expect((await listApps.json()).data.apps.some((a: { id: string }) => a.id === appId)).toBe(true);

    const botsRes = await listBotsHandler(
      makeRequest('http://localhost:4410/api/v1/bots', { token, workspaceId: wsId })
    );
    expect(botsRes.status).toBe(200);
    const botsJson = await botsRes.json();
    expect(botsJson.data.counters.generatedAppsCount).toBe(1);
    expect(botsJson.data.stats.totalTokensSaved).toBeGreaterThan(0);

    const delApp = await deleteGeneratedAppHandler(
      makeRequest(`http://localhost:4410/api/v1/app-builder/generate?id=${appId}`, {
        method: 'DELETE',
        token,
        workspaceId: wsId,
      })
    );
    expect(delApp.status).toBe(200);

    // InstagramAdapter live carousel flow
    const vault = new CryptoVault({ keys: { v1: 'carousel-test-key' } });
    const enc = vault.encrypt('ig_live_token_123', wsId);
    const liveIgAccount: ConnectedAccount = {
      id: 'acc_ig_live',
      workspaceId: wsId,
      channel: 'instagram',
      mode: 'live',
      externalAccountId: '178414000001',
      displayName: 'IG Live Store',
      encryptedAccessToken: enc.ciphertext,
      encryptedRefreshToken: null,
      keyVersion: enc.keyVersion,
      tokenExpiresAt: null,
      status: 'ACTIVE',
      metadata: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const requests: Array<{ url: string; body?: unknown }> = [];
    let callSeq = 0;
    const mockHttp: HttpClient = {
      async request(req) {
        requests.push({ url: req.url, body: req.body });
        callSeq += 1;
        return {
          status: 200,
          headers: {},
          data: { id: `ig_node_${callSeq}` },
        };
      },
    };

    const ig = new InstagramAdapter();
    const igResult = await ig.publish(
      {
        workspaceId: wsId,
        postId: 'post_carousel_1',
        variantId: 'var_ig_1',
        channel: 'instagram',
        caption: 'Bộ sưu tập mới gồm 2 ảnh #thoitrang',
        hashtags: ['#thoitrang'],
        mediaItems: [
          { url: 'https://cdn.example.com/1.jpg', type: 'image', width: 1080, height: 1080 },
          { url: 'https://cdn.example.com/2.jpg', type: 'image', width: 1080, height: 1080 },
        ],
      },
      liveIgAccount,
      { vault, httpClient: mockHttp }
    );

    expect(igResult.ok).toBe(true);
    expect(igResult.metadata?.isCarousel).toBe(true);
    expect(requests.length).toBe(4); // 2 child items + 1 CAROUSEL container + 1 media_publish
    expect((requests[0]?.body as Record<string, unknown>)?.is_carousel_item).toBe(true);
    expect((requests[2]?.body as Record<string, unknown>)?.media_type).toBe('CAROUSEL');
    expect((requests[2]?.body as Record<string, unknown>)?.children).toBe('ig_node_1,ig_node_2');
  });
});
