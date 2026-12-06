import crypto from 'node:crypto';
import {
  CHANNEL_LABELS,
  ChannelId,
  ConnectedAccount,
  buildSandboxPreviewUrl,
} from '@/core/types/backend';
import { CryptoVault } from '@/core/security/crypto-vault';
import type {
  AdapterContext,
  AdapterMap,
  AdapterPublishPayload,
  AdapterPublishResult,
  AdapterStatusResult,
  ChannelAdapter,
  TokenRefreshResult,
  ValidationResult,
} from '@/adapters';

export type MockScenario =
  | 'SUCCESS'
  | 'TOKEN_EXPIRED_401'
  | 'RATE_LIMIT_429'
  | 'TRANSIENT_500';

export interface MockAdapterContext extends AdapterContext {
  mockScenario?: MockScenario;
}

export class MockChannelAdapter implements ChannelAdapter {
  public readonly channel: ChannelId;
  private readonly defaultScenario: MockScenario;
  private readonly defaultRetryAfterSeconds: number;

  constructor(
    channel: ChannelId = 'facebook',
    options?: { scenario?: MockScenario; retryAfterSeconds?: number }
  ) {
    this.channel = channel;
    this.defaultScenario = options?.scenario ?? 'SUCCESS';
    this.defaultRetryAfterSeconds = options?.retryAfterSeconds ?? 5;
  }

  public validatePayload(payload: AdapterPublishPayload): ValidationResult {
    const errors: string[] = [];
    if (!payload.caption && payload.mediaItems.length === 0) {
      errors.push('Cần có nội dung chữ hoặc ít nhất một ảnh/video');
    }
    return {
      valid: errors.length === 0,
      errors,
      warnings: [],
    };
  }

  public async ensureFreshToken(
    account: ConnectedAccount,
    vault: CryptoVault,
    ctx?: Pick<AdapterContext, 'now'>
  ): Promise<TokenRefreshResult> {
    const accessToken = vault.decrypt(account.encryptedAccessToken, account.workspaceId);
    const nowMs = (ctx?.now ?? new Date()).getTime();
    const expMs = account.tokenExpiresAt ? Date.parse(account.tokenExpiresAt) : null;

    if (expMs !== null && expMs <= nowMs + 60_000) {
      const nextToken = `mock_refreshed_${account.channel}_${crypto.randomUUID().slice(0, 8)}`;
      const encrypted = vault.encrypt(nextToken, account.workspaceId);
      return {
        accessToken: nextToken,
        refreshed: true,
        newEncryptedAccessToken: encrypted.ciphertext,
        newKeyVersion: encrypted.keyVersion,
        newExpiresAt: new Date(nowMs + 24 * 60 * 60 * 1000).toISOString(),
      };
    }

    return { accessToken, refreshed: false };
  }

  public async publish(
    payload: AdapterPublishPayload,
    account: ConnectedAccount,
    ctx: MockAdapterContext
  ): Promise<AdapterPublishResult> {
    const validation = this.validatePayload(payload);
    if (!validation.valid) {
      return {
        ok: false,
        sandbox: true,
        httpStatus: 400,
        errorCode: 'VALIDATION_ERROR',
        errorMessage: validation.errors.join('; '),
        retryable: false,
      };
    }

    const scenario: MockScenario =
      ctx.mockScenario ??
      (payload.platformOptions?.mockScenario as MockScenario | undefined) ??
      (account.metadata?.mockScenario as MockScenario | undefined) ??
      this.defaultScenario;

    const channelLabel = CHANNEL_LABELS[account.channel];

    switch (scenario) {
      case 'TOKEN_EXPIRED_401':
        return {
          ok: false,
          sandbox: true,
          httpStatus: 401,
          errorCode: 'TOKEN_EXPIRED',
          errorMessage: `Phiên kết nối kênh ${channelLabel} đã hết hạn (401), vui lòng kết nối lại`,
          retryable: false,
        };

      case 'RATE_LIMIT_429': {
        const retryAfter =
          ctx.retryAfterSeconds ??
          (typeof payload.platformOptions?.retryAfterSeconds === 'number'
            ? payload.platformOptions.retryAfterSeconds
            : this.defaultRetryAfterSeconds);
        return {
          ok: false,
          sandbox: true,
          httpStatus: 429,
          errorCode: 'RATE_LIMITED',
          errorMessage: `Kênh ${channelLabel} đang giới hạn tần suất gửi (429), thử lại sau ${retryAfter} giây`,
          retryable: true,
          retryAfterSeconds: retryAfter,
        };
      }

      case 'TRANSIENT_500':
        return {
          ok: false,
          sandbox: true,
          httpStatus: 500,
          errorCode: 'UPSTREAM_500',
          errorMessage: `Máy chủ ${channelLabel} tạm thời quá tải (500), hệ thống sẽ tự thử lại`,
          retryable: true,
        };

      case 'SUCCESS':
      default: {
        const externalPostId = `thu_nghiem_${account.channel}_${crypto.randomUUID().slice(0, 10)}`;
        return {
          ok: true,
          sandbox: true,
          httpStatus: 200,
          externalPostId,
          externalUrl: buildSandboxPreviewUrl(account.channel, externalPostId),
          retryable: false,
          metadata: {
            simulated: true,
            scenario,
          },
        };
      }
    }
  }

  public async getStatus(
    externalPostId: string,
    account: ConnectedAccount,
    _ctx: AdapterContext
  ): Promise<AdapterStatusResult> {
    return {
      externalPostId,
      status: 'PUBLISHED',
      sandbox: account.mode === 'sandbox',
      raw: {
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
      },
    };
  }
}

export function createMockAdapterRegistry(options?: {
  scenario?: MockScenario;
  scenarioByChannel?: Partial<Record<ChannelId, MockScenario>>;
  retryAfterSeconds?: number;
}): AdapterMap {
  const mk = (ch: ChannelId) =>
    new MockChannelAdapter(ch, {
      scenario: options?.scenarioByChannel?.[ch] ?? options?.scenario,
      retryAfterSeconds: options?.retryAfterSeconds,
    });
  return {
    facebook: mk('facebook'),
    tiktok: mk('tiktok'),
    youtube: mk('youtube'),
    zalo: mk('zalo'),
    instagram: mk('instagram'),
    threads: mk('threads'),
  };
}
