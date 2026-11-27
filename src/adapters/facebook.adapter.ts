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

const ALLOWED_FB_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'bmp', 'gif', 'tiff', 'tif']);

export class FacebookAdapter implements ChannelAdapter {
  public readonly channel = 'facebook' as const;

  public validatePayload(payload: AdapterPublishPayload): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const hasVideo = payload.mediaItems.some((m) => m.type === 'video');
    const isReels =
      payload.platformOptions?.postType === 'REELS' ||
      (hasVideo && payload.mediaItems.length === 1 && payload.platformOptions?.postType !== 'FEED');

    if (!payload.caption && payload.mediaItems.length === 0) {
      errors.push('Bài đăng Facebook cần có nội dung chữ hoặc ảnh/video');
    }

    if (isReels) {
      if (payload.caption.length > 2200) {
        errors.push(`Mô tả Facebook Reels vượt quá 2.200 ký tự (${payload.caption.length})`);
      } else if (payload.caption.length > 300) {
        warnings.push('Mô tả Facebook Reels nên giữ từ 300 ký tự trở xuống');
      }
    } else if (payload.caption.length > 63206) {
      errors.push(`Nội dung bài Facebook vượt quá 63.206 ký tự (${payload.caption.length})`);
    }

    if (payload.firstComment && payload.firstComment.length > 8000) {
      errors.push(`Bình luận đầu tiên Facebook vượt quá 8.000 ký tự (${payload.firstComment.length})`);
    }

    if (payload.hashtags.length > 5) {
      warnings.push('Facebook khuyến nghị dùng tối đa 3–5 thẻ hashtag');
    }

    for (const item of payload.mediaItems) {
      if (!isHttpsUrl(item.url)) {
        errors.push(`Đường dẫn media Facebook bắt buộc dùng HTTPS: ${item.url}`);
      }
      if (/fbcdn\.net/i.test(item.url)) {
        errors.push('Không được dùng đường dẫn tạm thuộc tên miền fbcdn.net');
      }
      if (item.type === 'image') {
        const ext = getExtensionFromUrl(item.url);
        if (ext && !ALLOWED_FB_IMAGE_EXT.has(ext)) {
          errors.push(`Định dạng ảnh Facebook không được hỗ trợ: .${ext}`);
        }
        if (item.sizeBytes && item.sizeBytes > 10 * 1024 * 1024) {
          errors.push(`Ảnh Facebook vượt quá giới hạn 10 MB (${item.sizeBytes} bytes)`);
        }
      } else if (item.type === 'video') {
        if (isReels) {
          if (item.durationSec !== undefined && (item.durationSec < 3 || item.durationSec > 90)) {
            errors.push(`Thời lượng video Facebook Reels phải từ 3–90 giây (hiện tại ${item.durationSec} giây)`);
          }
          const ratio = getAspectRatio(item);
          if (ratio !== null && Math.abs(ratio - 9 / 16) > 0.15) {
            errors.push('Video Facebook Reels phải có khung dọc tỉ lệ 9:16');
          }
        } else {
          if (item.durationSec !== undefined && item.durationSec > 240 * 60) {
            errors.push('Video Facebook Bảng tin vượt quá giới hạn 240 phút');
          }
          if (item.sizeBytes && item.sizeBytes > 10 * 1024 * 1024 * 1024) {
            errors.push('Video Facebook Bảng tin vượt quá giới hạn 10 GB');
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      normalized: { isReels },
    };
  }

  public async ensureFreshToken(
    account: ConnectedAccount,
    vault: CryptoVault
  ): Promise<TokenRefreshResult> {
    const accessToken = vault.decrypt(account.encryptedAccessToken, account.workspaceId);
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

    if (account.mode === 'sandbox') {
      if (ctx.mockScenario && ctx.mockScenario !== 'SUCCESS') {
        return new MockChannelAdapter('facebook').publish(payload, account, ctx);
      }
      const isReels = Boolean(validation.normalized?.isReels);
      const externalPostId = `fb_thu_nghiem_${crypto.randomUUID().slice(0, 10)}`;
      return {
        ok: true,
        sandbox: true,
        httpStatus: 200,
        externalPostId,
        externalUrl: buildSandboxPreviewUrl('facebook', externalPostId),
        retryable: false,
        metadata: {
          apiVersion: 'v27.0',
          flow: isReels ? 'REELS_3_PHASE' : 'PAGE_FEED',
          aiLabelApplied: Boolean(payload.platformOptions?.isAiGenerated),
          firstCommentQueued: Boolean(payload.firstComment),
        },
      };
    }

    const http = ctx.httpClient ?? defaultFetchHttpClient;
    const { accessToken } = await this.ensureFreshToken(account, ctx.vault);
    const isReels = Boolean(validation.normalized?.isReels);
    const baseUrl = `https://graph.facebook.com/v27.0/${account.externalAccountId}`;

    let objectId: string;
    if (isReels) {
      const startRes = await http.request({
        url: `${baseUrl}/video_reels`,
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: { upload_phase: 'start' },
      });
      if (startRes.status >= 400) {
        return this.mapHttpFailure(startRes.status, startRes.headers, startRes.data);
      }
      const videoId = String(startRes.data.video_id ?? '');
      const finishRes = await http.request({
        url: `${baseUrl}/video_reels`,
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: {
          upload_phase: 'finish',
          video_id: videoId,
          video_state: payload.scheduledAt ? 'SCHEDULED' : 'PUBLISHED',
          description: payload.caption,
          file_url: payload.mediaItems[0]?.url,
          ...(payload.platformOptions?.isAiGenerated ? { is_ai_generated: true } : {}),
        },
      });
      if (finishRes.status >= 400) {
        return this.mapHttpFailure(finishRes.status, finishRes.headers, finishRes.data);
      }
      objectId = videoId || String(finishRes.data.id ?? '');
    } else {
      const endpoint =
        payload.mediaItems.length === 1 && payload.mediaItems[0]?.type === 'image'
          ? `${baseUrl}/photos`
          : `${baseUrl}/feed`;
      const res = await http.request({
        url: endpoint,
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: {
          message: payload.caption,
          ...(payload.mediaItems[0]?.type === 'image' ? { url: payload.mediaItems[0].url } : {}),
          ...(payload.platformOptions?.isAiGenerated ? { is_ai_generated: true } : {}),
        },
      });
      if (res.status >= 400) {
        return this.mapHttpFailure(res.status, res.headers, res.data);
      }
      objectId = String(res.data.post_id ?? res.data.id ?? '');
    }

    let firstCommentId: string | undefined;
    if (payload.firstComment && objectId) {
      const commentRes = await http.request({
        url: `https://graph.facebook.com/v27.0/${objectId}/comments`,
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: { message: payload.firstComment },
      });
      if (commentRes.status < 400 && commentRes.data.id) {
        firstCommentId = String(commentRes.data.id);
      }
    }

    return {
      ok: true,
      sandbox: false,
      httpStatus: 200,
      externalPostId: objectId,
      externalUrl: `https://facebook.com/${objectId}`,
      retryable: false,
      metadata: {
        flow: isReels ? 'REELS_3_PHASE' : 'PAGE_FEED',
        ...(firstCommentId ? { firstCommentId } : {}),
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
    const { accessToken } = await this.ensureFreshToken(account, ctx.vault);
    const res = await http.request({
      url: `https://graph.facebook.com/v27.0/${externalPostId}?fields=id,is_published`,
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
      errorMessage: rawMsg
        ? `Facebook Trang báo lỗi (${status}): ${String(rawMsg)}`
        : `Facebook Trang phản hồi lỗi HTTP ${status}`,
      retryable: status === 429 || status >= 500,
      ...(retryAfter && !Number.isNaN(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
    };
  }
}
