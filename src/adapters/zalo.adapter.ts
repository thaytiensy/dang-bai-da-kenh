import crypto from 'node:crypto';
import { ConnectedAccount, buildSandboxPreviewUrl } from '../core/types/backend';
import { CryptoVault } from '../core/security/crypto-vault';
import {
  AdapterContext,
  AdapterPublishPayload,
  AdapterPublishResult,
  AdapterStatusResult,
  ChannelAdapter,
  defaultFetchHttpClient,
  getExtensionFromUrl,
  isHttpsUrl,
  TokenRefreshResult,
  ValidationResult,
} from './types';
import { MockChannelAdapter } from './mock.adapter';

const ALLOWED_ZALO_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png']);

export function isWithinZaloBroadcastWindowUtc7(date: Date): boolean {
  const utc7Hour = new Date(date.getTime() + 7 * 60 * 60 * 1000).getUTCHours();
  return utc7Hour >= 6 && utc7Hour < 20; // 06:00 - 19:59 UTC+7
}

export class ZaloAdapter implements ChannelAdapter {
  public readonly channel = 'zalo' as const;

  public validatePayload(payload: AdapterPublishPayload): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const title = payload.title?.trim() ?? '';
    if (!title) {
      errors.push('Bài viết Zalo OA bắt buộc phải có tiêu đề');
    } else if (title.length > 150) {
      errors.push(`Tiêu đề Zalo OA vượt quá 150 ký tự (${title.length})`);
    }

    if (payload.caption.length > 300) {
      errors.push(`Tóm tắt bài Zalo OA vượt quá 300 ký tự (${payload.caption.length})`);
    }

    const author = payload.platformOptions?.author;
    if (typeof author === 'string' && author.length > 50) {
      errors.push(`Tên tác giả Zalo OA vượt quá 50 ký tự (${author.length})`);
    }

    if (payload.hashtags.length > 0) {
      errors.push('Bài viết Zalo OA không hỗ trợ thẻ hashtag');
    }

    for (const item of payload.mediaItems) {
      if (!isHttpsUrl(item.url)) {
        errors.push(`Đường dẫn media Zalo OA bắt buộc dùng HTTPS: ${item.url}`);
      }
      if (item.type === 'image') {
        const ext = getExtensionFromUrl(item.url);
        if (ext && !ALLOWED_ZALO_IMAGE_EXT.has(ext)) {
          errors.push(`Ảnh bìa Zalo OA phải là định dạng JPG hoặc PNG (đang là .${ext})`);
        }
        if (item.sizeBytes && item.sizeBytes > 1 * 1024 * 1024) {
          errors.push(`Ảnh bìa Zalo OA vượt quá giới hạn 1 MB (${item.sizeBytes} bytes)`);
        }
      } else if (item.type === 'video') {
        const ext = getExtensionFromUrl(item.url);
        if (ext && ext !== 'mp4') {
          errors.push(`Video Zalo OA phải là định dạng MP4 (đang là .${ext})`);
        }
        if (item.sizeBytes && item.sizeBytes > 50 * 1024 * 1024) {
          errors.push(`Video Zalo OA vượt quá giới hạn 50 MB (${item.sizeBytes} bytes)`);
        }
      }
    }

    if (payload.platformOptions?.broadcast === true) {
      const targetTime = payload.scheduledAt ? new Date(payload.scheduledAt) : new Date();
      if (!isWithinZaloBroadcastWindowUtc7(targetTime)) {
        errors.push('Tin Broadcast Zalo OA chỉ được phép gửi trong khung 06:00 – 19:59 (giờ Việt Nam)');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  public async ensureFreshToken(
    account: ConnectedAccount,
    vault: CryptoVault,
    ctx?: Pick<AdapterContext, 'httpClient' | 'now'>
  ): Promise<TokenRefreshResult> {
    const accessToken = vault.decrypt(account.encryptedAccessToken, account.workspaceId);
    const nowMs = (ctx?.now ?? new Date()).getTime();
    const expMs = account.tokenExpiresAt ? Date.parse(account.tokenExpiresAt) : null;

    if (expMs !== null && expMs <= nowMs + 300_000 && account.encryptedRefreshToken) {
      if (account.mode === 'sandbox') {
        const nextToken = `zalo_sbx_access_${crypto.randomUUID().slice(0, 8)}`;
        const enc = vault.encrypt(nextToken, account.workspaceId);
        return {
          accessToken: nextToken,
          refreshed: true,
          newEncryptedAccessToken: enc.ciphertext,
          newKeyVersion: enc.keyVersion,
          newExpiresAt: new Date(nowMs + 90_000 * 1000).toISOString(),
        };
      }

      const refreshToken = vault.decrypt(account.encryptedRefreshToken, account.workspaceId);
      const http = ctx?.httpClient ?? defaultFetchHttpClient;
      const res = await http.request({
        url: 'https://oauth.zaloapp.com/v4/oa/access_token',
        method: 'POST',
        body: { grant_type: 'refresh_token', refresh_token: refreshToken },
      });
      if (res.status < 400 && typeof res.data.access_token === 'string') {
        const enc = vault.encrypt(res.data.access_token, account.workspaceId);
        const expiresIn = Number(res.data.expires_in ?? 90_000);
        return {
          accessToken: res.data.access_token,
          refreshed: true,
          newEncryptedAccessToken: enc.ciphertext,
          newKeyVersion: enc.keyVersion,
          newExpiresAt: new Date(nowMs + expiresIn * 1000).toISOString(),
        };
      }
    }

    return { accessToken, refreshed: false };
  }

  public async publish(
    payload: AdapterPublishPayload,
    account: ConnectedAccount,
    ctx: AdapterContext
  ): Promise<AdapterPublishResult> {
    const validation = this.validatePayload(payload);
    if (!validation.valid) {
      return {
        ok: false,
        sandbox: account.mode === 'sandbox',
        httpStatus: 400,
        errorCode: 'VALIDATION_ERROR',
        errorMessage: validation.errors.join('; '),
        retryable: false,
      };
    }

    const broadcast = Boolean(payload.platformOptions?.broadcast);

    if (account.mode === 'sandbox') {
      if (ctx.mockScenario && ctx.mockScenario !== 'SUCCESS') {
        return new MockChannelAdapter('zalo').publish(payload, account, ctx);
      }
      const articleId = `zalo_thu_nghiem_${crypto.randomUUID().slice(0, 10)}`;
      return {
        ok: true,
        sandbox: true,
        httpStatus: 200,
        externalPostId: articleId,
        externalUrl: buildSandboxPreviewUrl('zalo', articleId),
        retryable: false,
        metadata: {
          endpointVersion: 'v2.0',
          broadcastTriggered: broadcast,
          reviewEstimateMinutes: 30,
        },
      };
    }

    const http = ctx.httpClient ?? defaultFetchHttpClient;
    const { accessToken } = await this.ensureFreshToken(account, ctx.vault, ctx);

    const createRes = await http.request({
      url: 'https://openapi.zalo.me/v2.0/article/create',
      method: 'POST',
      headers: { access_token: accessToken },
      body: {
        type: 'normal',
        title: payload.title,
        description: payload.caption,
        author: payload.platformOptions?.author ?? account.displayName.slice(0, 50),
        cover: payload.mediaItems[0]
          ? { cover_type: 'photo', photo_url: payload.mediaItems[0].url, status: 'show' }
          : undefined,
        body: payload.platformOptions?.body ?? [{ type: 'text', content: payload.caption }],
      },
    });
    if (createRes.status >= 400 || Number(createRes.data.error ?? 0) !== 0) {
      return this.mapZaloFailure(createRes.status, createRes.headers, createRes.data);
    }

    const createData = (createRes.data.data as Record<string, unknown> | undefined) ?? {};
    const verifyRes = await http.request({
      url: 'https://openapi.zalo.me/v2.0/article/verify',
      method: 'POST',
      headers: { access_token: accessToken },
      body: { token: createData.token },
    });
    if (verifyRes.status >= 400 || Number(verifyRes.data.error ?? 0) !== 0) {
      return this.mapZaloFailure(verifyRes.status, verifyRes.headers, verifyRes.data);
    }

    const verifyData = (verifyRes.data.data as Record<string, unknown> | undefined) ?? {};
    const articleId = String(verifyData.id ?? '');

    if (broadcast && articleId) {
      const bcRes = await http.request({
        url: 'https://openapi.zalo.me/v2.0/oa/message',
        method: 'POST',
        headers: { access_token: accessToken },
        body: {
          recipient: { target: payload.platformOptions?.target ?? {} },
          message: {
            attachment: {
              type: 'template',
              payload: {
                template_type: 'media',
                elements: [{ media_type: 'article', attachment_id: articleId }],
              },
            },
          },
        },
      });
      if (bcRes.status >= 400) {
        return this.mapZaloFailure(bcRes.status, bcRes.headers, bcRes.data);
      }
    }

    return {
      ok: true,
      sandbox: false,
      httpStatus: 200,
      externalPostId: articleId,
      externalUrl: `https://oa.zalo.me/article/${articleId}`,
      retryable: false,
      metadata: {
        endpointVersion: 'v2.0',
        broadcastTriggered: broadcast,
      },
    };
  }

  public async getStatus(
    externalPostId: string,
    account: ConnectedAccount,
    ctx: AdapterContext
  ): Promise<AdapterStatusResult> {
    if (account.mode === 'sandbox') {
      return { externalPostId, status: 'PUBLISHED', sandbox: true };
    }
    const http = ctx.httpClient ?? defaultFetchHttpClient;
    const { accessToken } = await this.ensureFreshToken(account, ctx.vault, ctx);
    const res = await http.request({
      url: `https://openapi.zalo.me/v2.0/article/getdetail?id=${encodeURIComponent(externalPostId)}`,
      method: 'GET',
      headers: { access_token: accessToken },
    });
    return {
      externalPostId,
      status: res.status < 400 ? 'PUBLISHED' : 'UNKNOWN',
      sandbox: false,
      raw: res.data,
    };
  }

  private mapZaloFailure(
    status: number,
    headers: Record<string, string>,
    data: Record<string, unknown>
  ): AdapterPublishResult {
    const zaloCode = Number(data.error ?? 0);
    const retryAfter = headers['retry-after'] ? Number(headers['retry-after']) : undefined;
    const effectiveStatus = zaloCode === -216 ? 401 : status >= 400 ? status : 400;
    return {
      ok: false,
      sandbox: false,
      httpStatus: effectiveStatus,
      errorCode:
        effectiveStatus === 401
          ? 'TOKEN_EXPIRED'
          : effectiveStatus === 429
            ? 'RATE_LIMITED'
            : 'ADAPTER_ERROR',
      errorMessage: data.message
        ? `Zalo OA báo lỗi (${zaloCode || effectiveStatus}): ${String(data.message)}`
        : `Zalo OA phản hồi lỗi (${zaloCode || effectiveStatus})`,
      retryable: effectiveStatus === 429 || effectiveStatus >= 500,
      ...(retryAfter && !Number.isNaN(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
    };
  }
}
