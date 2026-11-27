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
  getAspectRatio,
  getExtensionFromUrl,
  isHttpsUrl,
  TokenRefreshResult,
  ValidationResult,
} from './types';
import { MockChannelAdapter } from './mock.adapter';

const ALLOWED_TIKTOK_IMAGE_EXT = new Set(['jpg', 'jpeg', 'webp']);
const ALLOWED_TIKTOK_VIDEO_EXT = new Set(['mp4', 'webm', 'mov']);

export class TikTokAdapter implements ChannelAdapter {
  public readonly channel = 'tiktok' as const;

  public validatePayload(payload: AdapterPublishPayload): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const images = payload.mediaItems.filter((m) => m.type === 'image');
    const videos = payload.mediaItems.filter((m) => m.type === 'video');
    const isPhotoMode = images.length > 0 && videos.length === 0;

    if (payload.mediaItems.length === 0) {
      errors.push('TikTok yêu cầu 1 video hoặc từ 1–35 ảnh JPEG/WebP');
    }
    if (images.length > 0 && videos.length > 0) {
      errors.push('TikTok không cho phép trộn ảnh và video trong cùng một bài đăng');
    }

    if (isPhotoMode) {
      const title = payload.title ?? '';
      if (title.length > 90) {
        errors.push(`Tiêu đề bài ảnh TikTok vượt quá 90 ký tự (${title.length})`);
      }
      if (payload.caption.length > 4000) {
        errors.push(`Mô tả bài ảnh TikTok vượt quá 4.000 ký tự (${payload.caption.length})`);
      }
      if (images.length > 35) {
        errors.push(`Bài ảnh TikTok chỉ hỗ trợ tối đa 35 ảnh (đang có ${images.length})`);
      }
      for (const img of images) {
        if (!isHttpsUrl(img.url)) {
          errors.push(`Bài ảnh TikTok bắt buộc dùng đường dẫn HTTPS công khai: ${img.url}`);
        }
        const ext = getExtensionFromUrl(img.url);
        if (ext === 'png') {
          errors.push('TikTok không nhận ảnh PNG; vui lòng dùng định dạng JPEG hoặc WebP');
        } else if (ext && !ALLOWED_TIKTOK_IMAGE_EXT.has(ext)) {
          errors.push(`Định dạng ảnh .${ext} chưa được TikTok hỗ trợ; chỉ chấp nhận JPEG/WebP`);
        }
        if (img.sizeBytes && img.sizeBytes > 20 * 1024 * 1024) {
          errors.push(`Ảnh TikTok vượt quá giới hạn 20 MB (${img.sizeBytes} bytes)`);
        }
      }
    } else if (videos.length > 0) {
      if (videos.length > 1) {
        errors.push('Mỗi bài video TikTok chỉ nhận 1 video');
      }
      if (payload.caption.length > 2200) {
        errors.push(`Mô tả video TikTok vượt quá 2.200 ký tự (${payload.caption.length})`);
      }
      const vid = videos[0]!;
      if (!isHttpsUrl(vid.url)) {
        errors.push(`Đường dẫn video TikTok bắt buộc dùng HTTPS: ${vid.url}`);
      }
      const ext = getExtensionFromUrl(vid.url);
      if (ext && !ALLOWED_TIKTOK_VIDEO_EXT.has(ext)) {
        errors.push(`Định dạng video .${ext} chưa được TikTok hỗ trợ; hãy dùng MP4/WebM/MOV`);
      }
      const ratio = getAspectRatio(vid);
      if (ratio !== null && Math.abs(ratio - 9 / 16) > 0.2) {
        warnings.push('TikTok khuyến nghị dùng video khung dọc 9:16');
      }
      if (vid.durationSec !== undefined && vid.durationSec > 600) {
        errors.push(`Video TikTok vượt quá giới hạn 10 phút qua API (${vid.durationSec} giây)`);
      }
      if (vid.sizeBytes && vid.sizeBytes > 4 * 1024 * 1024 * 1024) {
        errors.push('Video TikTok vượt quá giới hạn 4 GB');
      }
    }

    if (payload.hashtags.length > 5) {
      warnings.push('TikTok khuyến nghị dùng 3–5 thẻ hashtag');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      normalized: { isPhotoMode },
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

    if (expMs !== null && expMs <= nowMs + 60_000 && account.encryptedRefreshToken) {
      if (account.mode === 'sandbox') {
        const refreshed = `tt_sbx_access_${crypto.randomUUID().slice(0, 8)}`;
        const enc = vault.encrypt(refreshed, account.workspaceId);
        return {
          accessToken: refreshed,
          refreshed: true,
          newEncryptedAccessToken: enc.ciphertext,
          newKeyVersion: enc.keyVersion,
          newExpiresAt: new Date(nowMs + 24 * 60 * 60 * 1000).toISOString(),
        };
      }
      const refreshToken = vault.decrypt(account.encryptedRefreshToken, account.workspaceId);
      const http = ctx?.httpClient ?? defaultFetchHttpClient;
      const res = await http.request({
        url: 'https://open.tiktokapis.com/v2/oauth/token/',
        method: 'POST',
        body: { grant_type: 'refresh_token', refresh_token: refreshToken },
      });
      if (res.status < 400 && typeof res.data.access_token === 'string') {
        const enc = vault.encrypt(res.data.access_token, account.workspaceId);
        const expiresIn = Number(res.data.expires_in ?? 86400);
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

    const postMode =
      payload.platformOptions?.postMode === 'DIRECT_POST' ? 'DIRECT_POST' : 'MEDIA_UPLOAD';
    const isPhotoMode = Boolean(validation.normalized?.isPhotoMode);

    if (account.mode === 'sandbox') {
      if (ctx.mockScenario && ctx.mockScenario !== 'SUCCESS') {
        return new MockChannelAdapter('tiktok').publish(payload, account, ctx);
      }
      const publishId = `tt_thu_nghiem_${crypto.randomUUID().slice(0, 10)}`;
      return {
        ok: true,
        sandbox: true,
        httpStatus: 200,
        externalPostId: publishId,
        externalUrl: buildSandboxPreviewUrl('tiktok', publishId),
        retryable: false,
        metadata: {
          postMode,
          isPhotoMode,
          inboxDraftReady: postMode === 'MEDIA_UPLOAD',
        },
      };
    }

    const http = ctx.httpClient ?? defaultFetchHttpClient;
    const { accessToken } = await this.ensureFreshToken(account, ctx.vault, ctx);

    const preflightRes = await http.request({
      url: 'https://open.tiktokapis.com/v2/post/publish/creator_info/query/',
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: {},
    });
    if (preflightRes.status >= 400) {
      return this.mapHttpFailure(preflightRes.status, preflightRes.headers, preflightRes.data);
    }

    const endpoint = isPhotoMode
      ? 'https://open.tiktokapis.com/v2/post/publish/content/init/'
      : postMode === 'MEDIA_UPLOAD'
        ? 'https://open.tiktokapis.com/v2/post/publish/inbox/video/init/'
        : 'https://open.tiktokapis.com/v2/post/publish/video/init/';

    const body = isPhotoMode
      ? {
          post_info: {
            title: payload.title ?? '',
            description: payload.caption,
          },
          source_info: {
            source: 'PULL_FROM_URL',
            photo_images: payload.mediaItems.map((m) => m.url),
          },
          post_mode: postMode,
          media_type: 'PHOTO',
        }
      : {
          post_info:
            postMode === 'DIRECT_POST'
              ? {
                  title: payload.caption,
                  privacy_level: payload.platformOptions?.privacyLevel ?? 'SELF_ONLY',
                }
              : { title: payload.caption },
          source_info: {
            source: 'PULL_FROM_URL',
            video_url: payload.mediaItems[0]!.url,
          },
        };

    const initRes = await http.request({
      url: endpoint,
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body,
    });
    if (initRes.status >= 400) {
      return this.mapHttpFailure(initRes.status, initRes.headers, initRes.data);
    }

    const dataObj = (initRes.data.data as Record<string, unknown> | undefined) ?? initRes.data;
    const publishId = String(dataObj.publish_id ?? '');

    return {
      ok: true,
      sandbox: false,
      httpStatus: 200,
      externalPostId: publishId,
      externalUrl: `https://tiktok.com/@${account.externalAccountId}`,
      retryable: false,
      metadata: {
        postMode,
        isPhotoMode,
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
      url: 'https://open.tiktokapis.com/v2/post/publish/status/fetch/',
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: { publish_id: externalPostId },
    });
    return {
      externalPostId,
      status: res.status < 400 ? 'PUBLISHED' : 'UNKNOWN',
      sandbox: false,
      raw: res.data,
    };
  }

  private mapHttpFailure(
    status: number,
    headers: Record<string, string>,
    data: Record<string, unknown>
  ): AdapterPublishResult {
    const retryAfter = headers['retry-after'] ? Number(headers['retry-after']) : undefined;
    const rawMsg = (data.error as Record<string, unknown> | undefined)?.message;
    return {
      ok: false,
      sandbox: false,
      httpStatus: status,
      errorCode: status === 401 ? 'TOKEN_EXPIRED' : status === 429 ? 'RATE_LIMITED' : 'ADAPTER_ERROR',
      errorMessage: rawMsg ? `TikTok báo lỗi (${status}): ${String(rawMsg)}` : `TikTok phản hồi lỗi HTTP ${status}`,
      retryable: status === 429 || status >= 500,
      ...(retryAfter && !Number.isNaN(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
    };
  }
}
