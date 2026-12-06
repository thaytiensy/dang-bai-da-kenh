import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AdapterContext,
  ChannelId,
  ConnectedAccount,
  CryptoVault,
  FacebookAdapter,
  InstagramAdapter,
  ThreadsAdapter,
  TikTokAdapter,
  YouTubeAdapter,
  ZaloAdapter,
  createDefaultAdapterRegistry,
  isWithinZaloBroadcastWindowUtc7,
  measureThreadsLength,
} from '@/core/backend-index';
import { MockChannelAdapter } from './helpers/mock-channel-adapter';

function makeSandboxAccount(channel: ChannelId, vault: CryptoVault): ConnectedAccount {
  const workspaceId = 'ws_sandbox_test';
  const encAccess = vault.encrypt(`sbx_token_${channel}`, workspaceId);
  const encRefresh = vault.encrypt(`sbx_refresh_${channel}`, workspaceId);
  const now = new Date().toISOString();
  return {
    id: `acc_${channel}`,
    workspaceId,
    channel,
    mode: 'sandbox',
    externalAccountId: `ext_${channel}_01`,
    displayName: `Sandbox ${channel}`,
    encryptedAccessToken: encAccess.ciphertext,
    encryptedRefreshToken: encRefresh.ciphertext,
    keyVersion: encAccess.keyVersion,
    tokenExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
    status: 'ACTIVE',
    metadata: {},
    createdAt: now,
    updatedAt: now,
  };
}

describe('ChannelAdapters, Phong PRD Validation & Sandbox 0 Outbound HTTP', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('executes all 6 adapters + MockChannelAdapter in sandbox mode with ZERO outbound HTTP calls', async () => {
    const fetchSpy = vi.fn(() => {
      throw new Error('SECURITY VIOLATION: Outbound HTTP fetch called in Sandbox mode!');
    });
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const vault = new CryptoVault({ keys: { v1: 'sandbox-test-key' } });
    const registry = createDefaultAdapterRegistry();
    const ctx: AdapterContext = { vault };

    const payloads = {
      facebook: {
        workspaceId: 'ws_sandbox_test',
        postId: 'p1',
        variantId: 'v1',
        channel: 'facebook' as const,
        caption: 'Kem chống nắng Lumina cho da dầu',
        hashtags: ['#lumina', '#skincare'],
        mediaItems: [
          {
            url: 'https://cdn.lumina.vn/reels.mp4',
            type: 'video' as const,
            width: 1080,
            height: 1920,
            durationSec: 30,
          },
        ],
        firstComment: 'Đặt mua ngay tại giỏ hàng!',
      },
      tiktok: {
        workspaceId: 'ws_sandbox_test',
        postId: 'p1',
        variantId: 'v2',
        channel: 'tiktok' as const,
        caption: 'Review serum phục hồi da #tiktokshop',
        hashtags: ['#tiktokshop'],
        mediaItems: [
          {
            url: 'https://cdn.lumina.vn/tiktok-clip.mp4',
            type: 'video' as const,
            width: 1080,
            height: 1920,
            durationSec: 45,
          },
        ],
        platformOptions: { postMode: 'MEDIA_UPLOAD' },
      },
      youtube: {
        workspaceId: 'ws_sandbox_test',
        postId: 'p1',
        variantId: 'v3',
        channel: 'youtube' as const,
        title: 'Hướng dẫn skincare buổi sáng chuẩn chuyên gia',
        caption: 'Chi tiết các bước dưỡng da hàng ngày.',
        hashtags: ['#shorts'],
        mediaItems: [
          {
            url: 'https://cdn.lumina.vn/short.mp4',
            type: 'video' as const,
            width: 1080,
            height: 1920,
            durationSec: 55,
          },
        ],
        firstComment: 'Link sản phẩm chính hãng ở phần mô tả!',
        platformOptions: { hasPaidProductPlacement: false },
      },
      zalo: {
        workspaceId: 'ws_sandbox_test',
        postId: 'p1',
        variantId: 'v4',
        channel: 'zalo' as const,
        title: 'Ưu đãi tháng 11 từ Lumina Official',
        caption: 'Cập nhật bảng giá và combo chăm sóc da mới nhất.',
        hashtags: [],
        mediaItems: [
          {
            url: 'https://cdn.lumina.vn/zalo-cover.jpg',
            type: 'image' as const,
            sizeBytes: 450_000,
          },
        ],
      },
      instagram: {
        workspaceId: 'ws_sandbox_test',
        postId: 'p1',
        variantId: 'v5',
        channel: 'instagram' as const,
        caption: 'Skincare routine tối giản mỗi ngày ✨',
        hashtags: ['#lumina', '#skincare'],
        mediaItems: [
          {
            url: 'https://cdn.lumina.vn/product-shot.png',
            type: 'image' as const,
            width: 1080,
            height: 1350, // 4:5
            sizeBytes: 1_200_000,
          },
        ],
        firstComment: 'Xem thêm tại bio nhé!',
      },
      threads: {
        workspaceId: 'ws_sandbox_test',
        postId: 'p1',
        variantId: 'v6',
        channel: 'threads' as const,
        caption: 'Chia sẻ nhanh bí quyết giữ ẩm mùa hanh khô 🔥🇻🇳',
        hashtags: [],
        mediaItems: [],
        platformOptions: { topicTag: 'SkincareTips' },
      },
    };

    for (const channel of Object.keys(payloads) as ChannelId[]) {
      const account = makeSandboxAccount(channel, vault);
      const res = await registry[channel].publish(payloads[channel], account, ctx);
      expect(res.ok).toBe(true);
      expect(res.sandbox).toBe(true);
      expect(res.externalPostId).toBeTruthy();
    }

    // Also test MockChannelAdapter across 200 / 401 / 429 / 500
    const mockAdapter = new MockChannelAdapter('facebook');
    const fbAcc = makeSandboxAccount('facebook', vault);

    expect((await mockAdapter.publish(payloads.facebook, fbAcc, { vault, mockScenario: 'SUCCESS' })).ok).toBe(true);
    expect(await mockAdapter.publish(payloads.facebook, fbAcc, { vault, mockScenario: 'TOKEN_EXPIRED_401' })).toMatchObject({
      ok: false,
      httpStatus: 401,
      errorCode: 'TOKEN_EXPIRED',
      retryable: false,
    });
    expect(
      await mockAdapter.publish(payloads.facebook, fbAcc, {
        vault,
        mockScenario: 'RATE_LIMIT_429',
        retryAfterSeconds: 45,
      })
    ).toMatchObject({
      ok: false,
      httpStatus: 429,
      errorCode: 'RATE_LIMITED',
      retryable: true,
      retryAfterSeconds: 45,
    });
    expect(await mockAdapter.publish(payloads.facebook, fbAcc, { vault, mockScenario: 'TRANSIENT_500' })).toMatchObject({
      ok: false,
      httpStatus: 500,
      retryable: true,
    });

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('enforces channel-specific validation rules from Phong PRD', async () => {
    const vault = new CryptoVault({ keys: { v1: 'val-test-key' } });

    // Facebook: rejects fbcdn URL & Reels > 90s
    const fb = new FacebookAdapter();
    expect(
      fb.validatePayload({
        workspaceId: 'w',
        postId: 'p',
        variantId: 'v',
        channel: 'facebook',
        caption: 'Test',
        hashtags: [],
        mediaItems: [
          {
            url: 'https://scontent.fbcdn.net/v/reel.mp4',
            type: 'video',
            width: 1080,
            height: 1920,
            durationSec: 120,
          },
        ],
      }).valid
    ).toBe(false);

    // TikTok: Photo Mode forbids PNG, allows JPEG/WebP
    const tt = new TikTokAdapter();
    expect(
      tt.validatePayload({
        workspaceId: 'w',
        postId: 'p',
        variantId: 'v',
        channel: 'tiktok',
        title: 'Ảnh PNG lỗi',
        caption: 'Mô tả',
        hashtags: [],
        mediaItems: [{ url: 'https://cdn.example.com/a.png', type: 'image' }],
      }).valid
    ).toBe(false);

    // YouTube: forbids < > in title, detects Shorts & marks MANUAL_PIN_REQUIRED
    const yt = new YouTubeAdapter();
    expect(
      yt.validatePayload({
        workspaceId: 'w',
        postId: 'p',
        variantId: 'v',
        channel: 'youtube',
        title: 'Bad <script> title',
        caption: 'Desc',
        hashtags: [],
        mediaItems: [{ url: 'https://cdn.example.com/v.mp4', type: 'video', width: 1080, height: 1920, durationSec: 60 }],
      }).valid
    ).toBe(false);

    const ytRes = await yt.publish(
      {
        workspaceId: 'ws_sandbox_test',
        postId: 'p',
        variantId: 'v',
        channel: 'youtube',
        title: 'YouTube Shorts test',
        caption: 'Desc',
        hashtags: ['#shorts'],
        mediaItems: [{ url: 'https://cdn.example.com/v.mp4', type: 'video', width: 1080, height: 1920, durationSec: 60 }],
        firstComment: 'Pin comment link',
      },
      makeSandboxAccount('youtube', vault),
      { vault }
    );
    expect(ytRes.metadata?.isShort).toBe(true);
    expect(ytRes.metadata?.pinCommentStatus).toBe('MANUAL_PIN_REQUIRED');

    // Instagram: auto-converts PNG to JPEG & rejects bad aspect ratio
    const ig = new InstagramAdapter();
    const igRes = await ig.publish(
      {
        workspaceId: 'ws_sandbox_test',
        postId: 'p',
        variantId: 'v',
        channel: 'instagram',
        caption: 'IG PNG convert',
        hashtags: [],
        mediaItems: [{ url: 'https://cdn.example.com/pic.png', type: 'image', width: 1080, height: 1080 }],
      },
      makeSandboxAccount('instagram', vault),
      { vault }
    );
    expect(igRes.ok).toBe(true);
    expect(igRes.metadata?.autoConvertedToJpeg).toBe(true);

    // Threads: UTF-8 emoji byte measurement & autoSplit > 500 & max 5 URLs
    const th = new ThreadsAdapter();
    expect(measureThreadsLength('ab🔥')).toBe(2 + 4); // 'a','b' = 2; '🔥' = 4 UTF-8 bytes
    const longText = Array.from({ length: 140 }, (_, i) => `word${i}`).join(' ');
    const thRes = await th.publish(
      {
        workspaceId: 'ws_sandbox_test',
        postId: 'p',
        variantId: 'v',
        channel: 'threads',
        caption: longText,
        hashtags: [],
        mediaItems: [],
      },
      makeSandboxAccount('threads', vault),
      { vault }
    );
    expect(thRes.ok).toBe(true);
    expect(thRes.metadata?.autoSplit).toBe(true);
    expect(Number(thRes.metadata?.threadCount)).toBeGreaterThan(1);

    // Zalo: forbids hashtags & restricts broadcast to 06:00-19:59 UTC+7
    const zalo = new ZaloAdapter();
    expect(
      zalo.validatePayload({
        workspaceId: 'w',
        postId: 'p',
        variantId: 'v',
        channel: 'zalo',
        title: 'Zalo article',
        caption: 'Desc',
        hashtags: ['#forbidden'],
        mediaItems: [],
      }).valid
    ).toBe(false);

    // 22:00 UTC+7 = 15:00 UTC -> outside broadcast window
    expect(isWithinZaloBroadcastWindowUtc7(new Date('2026-11-26T15:00:00.000Z'))).toBe(false);
    // 10:00 UTC+7 = 03:00 UTC -> inside broadcast window
    expect(isWithinZaloBroadcastWindowUtc7(new Date('2026-11-26T03:00:00.000Z'))).toBe(true);
  });
});
