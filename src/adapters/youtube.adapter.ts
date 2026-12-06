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
  isHttpsUrl,
  TokenRefreshResult,
  ValidationResult,
} from './types';

export class YouTubeAdapter implements ChannelAdapter {
  public readonly channel = 'youtube' as const;

  public validatePayload(payload: AdapterPublishPayload): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const title = payload.title?.trim() ?? '';
    if (!title) {
      errors.push('Video YouTube bắt buộc phải có tiêu đề');
    } else {
      if (title.length > 100) {
        errors.push(`Tiêu đề YouTube vượt quá 100 ký tự (${title.length})`);
      } else if (title.length > 70) {
        warnings.push('Tiêu đề YouTube nên ngắn hơn hoặc bằng 70 ký tự');
      }
      if (/[<>]/.test(title)) {
        errors.push('Tiêu đề YouTube không được chứa ký tự < hoặc >');
      }
    }

    if (payload.caption.length > 5000) {
      errors.push(`Mô tả YouTube vượt quá 5.000 ký tự (${payload.caption.length})`);
    }

    if (payload.firstComment && payload.firstComment.length > 10000) {
      errors.push(`Bình luận YouTube vượt quá 10.000 ký tự (${payload.firstComment.length})`);
    }

    if (payload.hashtags.length > 15) {
      errors.push(`YouTube chỉ cho phép tối đa 15 thẻ hashtag (đang có ${payload.hashtags.length})`);
    }

    const tags = (payload.platformOptions?.tags as string[] | undefined) ?? [];
    const totalTagChars = tags.join(',').length;
    if (totalTagChars > 500) {
      errors.push(`Tổng độ dài từ khóa YouTube vượt quá 500 ký tự (${totalTagChars})`);
    }

    const videos = payload.mediaItems.filter((m) => m.type === 'video');
    if (videos.length !== 1) {
      errors.push('Bài đăng YouTube yêu cầu đúng 1 tệp video');
    }

    let isShort = false;
    if (videos[0]) {
      const v = videos[0];
      if (!isHttpsUrl(v.url)) {
        errors.push(`Đường dẫn video nguồn YouTube bắt buộc dùng HTTPS: ${v.url}`);
      }
      const ratio = getAspectRatio(v);
      const isVerticalOrSquare = ratio !== null ? ratio <= 1.01 : false;
      const underShortsCap = v.durationSec !== undefined ? v.durationSec <= 180 : false;
      isShort = isVerticalOrSquare && underShortsCap;

      if (v.durationSec !== undefined && v.durationSec > 12 * 3600) {
        errors.push('Video YouTube vượt quá giới hạn 12 giờ');
      }
      if (v.sizeBytes && v.sizeBytes > 256 * 1024 * 1024 * 1024) {
        errors.push('Video YouTube vượt quá giới hạn 256 GB');
      }
    }

    const thumbnails = payload.mediaItems.filter((m) => m.type === 'image');
    for (const thumb of thumbnails) {
      if (thumb.sizeBytes && thumb.sizeBytes > 50 * 1024 * 1024) {
        errors.push(`Ảnh bìa YouTube vượt quá giới hạn 50 MB (${thumb.sizeBytes} bytes)`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      normalized: { isShort },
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
        const nextToken = `yt_sbx_access_${crypto.randomUUID().slice(0, 8)}`;
        const enc = vault.encrypt(nextToken, account.workspaceId);
        return {
          accessToken: nextToken,
          refreshed: true,
          newEncryptedAccessToken: enc.ciphertext,
          newKeyVersion: enc.keyVersion,
          newExpiresAt: new Date(nowMs + 3600 * 1000).toISOString(),
        };
      }
      const refreshToken = vault.decrypt(account.encryptedRefreshToken, account.workspaceId);
      const http = ctx?.httpClient ?? defaultFetchHttpClient;
      const res = await http.request({
        url: 'https://oauth2.googleapis.com/token',
        method: 'POST',
        body: { grant_type: 'refresh_token', refresh_token: refreshToken },
      });
      if (res.status < 400 && typeof res.data.access_token === 'string') {
        const enc = vault.encrypt(res.data.access_token, account.workspaceId);
        const expiresIn = Number(res.data.expires_in ?? 3600);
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

    const isShort = Boolean(validation.normalized?.isShort);
    const hasPaidProductPlacement = Boolean(payload.platformOptions?.hasPaidProductPlacement);

    if (account.mode === 'sandbox') {
      const videoId = `yt_thu_nghiem_${crypto.randomUUID().slice(0, 10)}`;
      return {
        ok: true,
        sandbox: true,
        httpStatus: 200,
        externalPostId: videoId,
        externalUrl: buildSandboxPreviewUrl('youtube', videoId),
        retryable: false,
        metadata: {
          isShort,
          hasPaidProductPlacement,
          quotaUnitsEstimated: payload.firstComment ? 1650 : 1600,
          pinCommentStatus: payload.firstComment ? 'MANUAL_PIN_REQUIRED' : 'NONE',
          pinCommentNote: payload.firstComment
            ? 'Đã tự động đăng bình luận đầu; vui lòng ghim thủ công trên YouTube Studio'
            : undefined,
        },
      };
    }

    const http = ctx.httpClient ?? defaultFetchHttpClient;
    const { accessToken } = await this.ensureFreshToken(account, ctx.vault, ctx);

    const insertRes = await http.request({
      url: 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: {
        snippet: {
          title: payload.title,
          description: payload.caption,
          tags: payload.platformOptions?.tags ?? payload.hashtags,
        },
        status: {
          privacyStatus: payload.platformOptions?.privacyStatus ?? 'public',
          hasPaidProductPlacement,
          ...(payload.scheduledAt ? { publishAt: payload.scheduledAt } : {}),
        },
      },
    });
    if (insertRes.status >= 400) {
      return this.mapHttpFailure(insertRes.status, insertRes.headers, insertRes.data);
    }

    let videoId = String(insertRes.data.id ?? '');
    const uploadLocation = insertRes.headers.location || insertRes.headers.Location;
    if (uploadLocation && !videoId && payload.mediaItems[0]?.url) {
      const mediaUrl = payload.mediaItems[0].url;
      const mediaRes = await fetch(mediaUrl);
      if (!mediaRes.ok) {
        return {
          ok: false,
          sandbox: false,
          httpStatus: mediaRes.status,
          errorCode: 'MEDIA_FETCH_FAILED',
          errorMessage: `Không thể tải tệp video nguồn để đẩy lên YouTube (HTTP ${mediaRes.status}).`,
          retryable: mediaRes.status >= 500,
        };
      }
      const bytes = await mediaRes.arrayBuffer();
      const uploadRes = await fetch(uploadLocation, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': payload.mediaItems[0].mimeType || 'video/mp4',
          'Content-Length': String(bytes.byteLength),
        },
        body: bytes,
      });
      const uploadJson = (await uploadRes.json().catch(() => ({}))) as Record<string, unknown>;
      if (!uploadRes.ok) {
        return this.mapHttpFailure(uploadRes.status, {}, uploadJson);
      }
      videoId = String(uploadJson.id ?? '');
    }

    if (!videoId) {
      return {
        ok: false,
        sandbox: false,
        httpStatus: 502,
        errorCode: 'YOUTUBE_MISSING_VIDEO_ID',
        errorMessage: 'YouTube chưa trả về mã video sau khi tải lên.',
        retryable: true,
      };
    }
    if (payload.firstComment && videoId) {
      await http.request({
        url: 'https://www.googleapis.com/youtube/v3/commentThreads?part=snippet',
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: {
          snippet: {
            videoId,
            topLevelComment: { snippet: { textOriginal: payload.firstComment } },
          },
        },
      });
    }

    return {
      ok: true,
      sandbox: false,
      httpStatus: 200,
      externalPostId: videoId,
      externalUrl: isShort
        ? `https://youtube.com/shorts/${videoId}`
        : `https://youtube.com/watch?v=${videoId}`,
      retryable: false,
      metadata: {
        isShort,
        hasPaidProductPlacement,
        pinCommentStatus: payload.firstComment ? 'MANUAL_PIN_REQUIRED' : 'NONE',
        pinCommentNote: payload.firstComment
          ? 'Đã tự động đăng bình luận đầu; vui lòng ghim thủ công trên YouTube Studio'
          : undefined,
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
      url: `https://www.googleapis.com/youtube/v3/videos?part=status,processingDetails&id=${encodeURIComponent(
        externalPostId
      )}`,
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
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
      errorMessage: rawMsg ? `YouTube báo lỗi (${status}): ${String(rawMsg)}` : `YouTube phản hồi lỗi HTTP ${status}`,
      retryable: status === 429 || status >= 500,
      ...(retryAfter && !Number.isNaN(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
    };
  }
}
