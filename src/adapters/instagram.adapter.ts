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

export class InstagramAdapter implements ChannelAdapter {
  public readonly channel = 'instagram' as const;

  public validatePayload(payload: AdapterPublishPayload): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (payload.mediaItems.length === 0) {
      errors.push('Bài đăng Instagram bắt buộc có ít nhất 1 ảnh hoặc video');
    }
    if (payload.mediaItems.length > 20) {
      errors.push(`Instagram chỉ cho phép tối đa 20 ảnh/video mỗi bài (đang có ${payload.mediaItems.length})`);
    } else if (payload.mediaItems.length > 10) {
      warnings.push('Instagram khuyến nghị giữ tối đa 10 mục trong bộ sưu tập');
    }

    if (payload.caption.length > 2200) {
      errors.push(`Mô tả Instagram vượt quá 2.200 ký tự (${payload.caption.length})`);
    }
    if (payload.firstComment && payload.firstComment.length > 2200) {
      errors.push(`Bình luận đầu tiên Instagram vượt quá 2.200 ký tự (${payload.firstComment.length})`);
    }
    if (payload.hashtags.length > 30) {
      errors.push(`Instagram chỉ cho phép tối đa 30 thẻ hashtag (đang có ${payload.hashtags.length})`);
    }

    let needsJpegAutoConvert = false;

    for (const item of payload.mediaItems) {
      if (!isHttpsUrl(item.url)) {
        errors.push(`Đường dẫn media Instagram bắt buộc dùng HTTPS công khai: ${item.url}`);
      }
      if (item.altText && item.altText.length > 1000) {
        errors.push(`Văn bản thay thế (alt text) Instagram vượt quá 1.000 ký tự (${item.altText.length})`);
      }

      if (item.type === 'image') {
        const ext = getExtensionFromUrl(item.url);
        if (ext === 'png' || ext === 'webp') {
          needsJpegAutoConvert = true;
          warnings.push(`Ảnh .${ext} sẽ được tự động chuyển đổi sang chuẩn JPEG khi đăng Instagram`);
        } else if (ext && ext !== 'jpg' && ext !== 'jpeg') {
          errors.push(`Định dạng ảnh .${ext} không hỗ trợ chuyển đổi sang JPEG cho Instagram`);
        }

        if (item.sizeBytes && item.sizeBytes > 8 * 1024 * 1024) {
          errors.push(`Ảnh Instagram vượt quá giới hạn 8 MB (${item.sizeBytes} bytes)`);
        }

        const ratio = getAspectRatio(item);
        if (ratio !== null && (ratio < 0.8 - 0.01 || ratio > 1.91 + 0.01)) {
          errors.push(
            `Tỉ lệ khung ảnh Instagram phải nằm trong khoảng 4:5 (0.8) đến 1.91:1 (hiện tại ${ratio.toFixed(2)})`
          );
        }
      } else if (item.type === 'video') {
        const ext = getExtensionFromUrl(item.url);
        if (ext && ext !== 'mp4' && ext !== 'mov') {
          errors.push(`Video Instagram phải có định dạng MP4 hoặc MOV (đang là .${ext})`);
        }
        if (item.sizeBytes && item.sizeBytes > 300 * 1024 * 1024) {
          errors.push(`Video Instagram Reels vượt quá giới hạn 300 MB (${item.sizeBytes} bytes)`);
        }
        if (item.durationSec !== undefined && item.durationSec > 90) {
          warnings.push('Video Instagram Reels đăng qua API nên từ 90 giây trở xuống để tránh quá thời gian xử lý');
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      normalized: { needsJpegAutoConvert },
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

    const needsJpegAutoConvert = Boolean(validation.normalized?.needsJpegAutoConvert);
    const preparedMedia = payload.mediaItems.map((m) => {
      if (m.type === 'image') {
        const ext = getExtensionFromUrl(m.url);
        if (ext === 'png' || ext === 'webp') {
          return {
            ...m,
            mimeType: 'image/jpeg',
            convertedFrom: ext,
            url: `${m.url}${m.url.includes('?') ? '&' : '?'}format=jpg&bg=white`,
          };
        }
      }
      return m;
    });

    if (account.mode === 'sandbox') {
      const mediaId = `ig_thu_nghiem_${crypto.randomUUID().slice(0, 10)}`;
      return {
        ok: true,
        sandbox: true,
        httpStatus: 200,
        externalPostId: mediaId,
        externalUrl: buildSandboxPreviewUrl('instagram', mediaId),
        retryable: false,
        metadata: {
          autoConvertedToJpeg: needsJpegAutoConvert,
          firstCommentQueued: Boolean(payload.firstComment),
          preparedMediaUrls: preparedMedia.map((m) => m.url),
        },
      };
    }

    const http = ctx.httpClient ?? defaultFetchHttpClient;
    const { accessToken } = await this.ensureFreshToken(account, ctx.vault);
    const igBase = `https://graph.facebook.com/v27.0/${account.externalAccountId}`;

    let creationId = '';
    const carouselItemIds: string[] = [];

    if (preparedMedia.length > 1) {
      for (const item of preparedMedia) {
        const childRes = await http.request({
          url: `${igBase}/media`,
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
          body:
            item.type === 'video'
              ? {
                  media_type: 'VIDEO',
                  video_url: item.url,
                  is_carousel_item: true,
                }
              : {
                  image_url: item.url,
                  is_carousel_item: true,
                  ...(item.altText ? { alt_text: item.altText } : {}),
                },
        });
        if (childRes.status >= 400) {
          return this.mapHttpFailure(childRes.status, childRes.headers, childRes.data);
        }
        carouselItemIds.push(String(childRes.data.id ?? ''));
      }

      const carouselRes = await http.request({
        url: `${igBase}/media`,
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: {
          media_type: 'CAROUSEL',
          children: carouselItemIds.join(','),
          caption: payload.caption,
        },
      });
      if (carouselRes.status >= 400) {
        return this.mapHttpFailure(carouselRes.status, carouselRes.headers, carouselRes.data);
      }
      creationId = String(carouselRes.data.id ?? '');
    } else {
      const firstItem = preparedMedia[0]!;
      const containerRes = await http.request({
        url: `${igBase}/media`,
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body:
          firstItem.type === 'video'
            ? { media_type: 'REELS', video_url: firstItem.url, caption: payload.caption }
            : {
                image_url: firstItem.url,
                caption: payload.caption,
                ...(firstItem.altText ? { alt_text: firstItem.altText } : {}),
              },
      });
      if (containerRes.status >= 400) {
        return this.mapHttpFailure(containerRes.status, containerRes.headers, containerRes.data);
      }
      creationId = String(containerRes.data.id ?? '');
    }

    const publishRes = await http.request({
      url: `${igBase}/media_publish`,
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: { creation_id: creationId },
    });
    if (publishRes.status >= 400) {
      return this.mapHttpFailure(publishRes.status, publishRes.headers, publishRes.data);
    }

    const mediaId = String(publishRes.data.id ?? '');
    if (payload.firstComment && mediaId) {
      await http.request({
        url: `https://graph.facebook.com/v27.0/${mediaId}/comments`,
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: { message: payload.firstComment },
      });
    }

    return {
      ok: true,
      sandbox: false,
      httpStatus: 200,
      externalPostId: mediaId,
      externalUrl: `https://instagram.com/p/${mediaId}`,
      retryable: false,
      metadata: {
        autoConvertedToJpeg: needsJpegAutoConvert,
        creationId,
        ...(carouselItemIds.length > 0 ? { isCarousel: true, carouselItemIds } : {}),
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
      url: `https://graph.facebook.com/v27.0/${externalPostId}?fields=id,permalink`,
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
        ? `Instagram báo lỗi (${status}): ${String(rawMsg)}`
        : `Instagram phản hồi lỗi HTTP ${status}`,
      retryable: status === 429 || status >= 500,
      ...(retryAfter && !Number.isNaN(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
    };
  }
}
