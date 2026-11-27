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
  extractUrls,
  getExtensionFromUrl,
  isHttpsUrl,
  measureThreadsLength,
  splitThreadsText,
  TokenRefreshResult,
  ValidationResult,
} from './types';
import { MockChannelAdapter } from './mock.adapter';

const ALLOWED_THREADS_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png']);
const ALLOWED_THREADS_VIDEO_EXT = new Set(['mp4', 'mov']);

export class ThreadsAdapter implements ChannelAdapter {
  public readonly channel = 'threads' as const;

  public validatePayload(payload: AdapterPublishPayload): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const useTextAttachment = Boolean(payload.platformOptions?.useTextAttachment);
    const autoSplit = payload.platformOptions?.autoSplit !== false;
    const measuredUnits = measureThreadsLength(payload.caption);

    if (!payload.caption && payload.mediaItems.length === 0) {
      errors.push('Bài đăng Threads cần có nội dung chữ hoặc ảnh/video');
    }

    if (useTextAttachment) {
      if (payload.mediaItems.length > 0) {
        errors.push('Chế độ văn bản dài trên Threads không thể đi kèm ảnh hoặc video');
      }
      if (measuredUnits > 10000) {
        errors.push(`Văn bản dài Threads vượt quá 10.000 đơn vị (${measuredUnits})`);
      }
    } else if (measuredUnits > 500 && !autoSplit) {
      errors.push(
        `Bài đăng Threads vượt quá giới hạn 500 ký tự UTF-8 (${measuredUnits}) khi đã tắt tự động chia chuỗi`
      );
    }

    const topicTag = payload.platformOptions?.topicTag;
    if (typeof topicTag === 'string' && topicTag.length > 0) {
      if (topicTag.length > 50 || /[.&]/.test(topicTag)) {
        errors.push('Thẻ chủ đề Threads phải dài 1–50 ký tự và không chứa dấu "." hoặc "&"');
      }
    }
    if (payload.hashtags.length > 3) {
      warnings.push('Threads khuyến nghị dùng 1 thẻ chủ đề hoặc 1–3 thẻ hashtag');
    }

    const urls = new Set(extractUrls(payload.caption));
    const linkAttachment = payload.platformOptions?.linkAttachment;
    if (typeof linkAttachment === 'string' && linkAttachment.length > 0) {
      urls.add(linkAttachment);
    }
    if (urls.size > 5) {
      errors.push(`Threads chỉ cho phép tối đa 5 đường dẫn duy nhất mỗi bài (đang có ${urls.size})`);
    }

    if (payload.mediaItems.length > 20) {
      errors.push(`Threads chỉ cho phép tối đa 20 ảnh/video mỗi bài (đang có ${payload.mediaItems.length})`);
    }

    for (const item of payload.mediaItems) {
      if (!isHttpsUrl(item.url)) {
        errors.push(`Đường dẫn media Threads bắt buộc dùng HTTPS công khai: ${item.url}`);
      }
      const ext = getExtensionFromUrl(item.url);
      if (item.type === 'image') {
        if (ext && !ALLOWED_THREADS_IMAGE_EXT.has(ext)) {
          errors.push(`Ảnh Threads phải có định dạng JPEG hoặc PNG (đang là .${ext})`);
        }
        if (item.sizeBytes && item.sizeBytes > 8 * 1024 * 1024) {
          errors.push(`Ảnh Threads vượt quá giới hạn 8 MB (${item.sizeBytes} bytes)`);
        }
      } else if (item.type === 'video') {
        if (ext && !ALLOWED_THREADS_VIDEO_EXT.has(ext)) {
          errors.push(`Video Threads phải có định dạng MP4 hoặc MOV (đang là .${ext})`);
        }
        if (item.durationSec !== undefined && item.durationSec > 300) {
          errors.push(`Video Threads vượt quá giới hạn 5 phút (${item.durationSec} giây)`);
        }
        if (item.sizeBytes && item.sizeBytes > 1024 * 1024 * 1024) {
          errors.push('Video Threads vượt quá giới hạn 1 GB');
        }
      }
    }

    const chunks =
      !useTextAttachment && measuredUnits > 500 && autoSplit
        ? splitThreadsText(payload.caption, 500)
        : [payload.caption];

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      normalized: {
        measuredUnits,
        chunks,
        willAutoSplit: chunks.length > 1,
      },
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
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    if (expMs !== null && expMs <= nowMs + sevenDaysMs) {
      if (account.mode === 'sandbox') {
        const nextToken = `threads_sbx_${crypto.randomUUID().slice(0, 8)}`;
        const enc = vault.encrypt(nextToken, account.workspaceId);
        return {
          accessToken: nextToken,
          refreshed: true,
          newEncryptedAccessToken: enc.ciphertext,
          newKeyVersion: enc.keyVersion,
          newExpiresAt: new Date(nowMs + 60 * 24 * 60 * 60 * 1000).toISOString(),
        };
      }
      const http = ctx?.httpClient ?? defaultFetchHttpClient;
      const res = await http.request({
        url: 'https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token',
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.status < 400 && typeof res.data.access_token === 'string') {
        const enc = vault.encrypt(res.data.access_token, account.workspaceId);
        const expiresIn = Number(res.data.expires_in ?? 60 * 24 * 3600);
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

    const chunks = (validation.normalized?.chunks as string[] | undefined) ?? [payload.caption];

    if (account.mode === 'sandbox') {
      if (ctx.mockScenario && ctx.mockScenario !== 'SUCCESS') {
        return new MockChannelAdapter('threads').publish(payload, account, ctx);
      }
      const rootId = `th_thu_nghiem_${crypto.randomUUID().slice(0, 10)}`;
      return {
        ok: true,
        sandbox: true,
        httpStatus: 200,
        externalPostId: rootId,
        externalUrl: buildSandboxPreviewUrl('threads', rootId),
        retryable: false,
        metadata: {
          threadCount: chunks.length,
          autoSplit: chunks.length > 1,
          chunks,
          measuredUnits: validation.normalized?.measuredUnits,
        },
      };
    }

    const http = ctx.httpClient ?? defaultFetchHttpClient;
    const { accessToken } = await this.ensureFreshToken(account, ctx.vault, ctx);
    const base = `https://graph.threads.net/v1.0/${account.externalAccountId}`;

    let rootId = '';
    let replyToId: string | undefined;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i]!;
      const createRes = await http.request({
        url: `${base}/threads`,
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: {
          media_type: i === 0 && payload.mediaItems[0] ? payload.mediaItems[0].type.toUpperCase() : 'TEXT',
          text: chunk,
          ...(i === 0 && payload.mediaItems[0]?.type === 'image' ? { image_url: payload.mediaItems[0].url } : {}),
          ...(i === 0 && payload.mediaItems[0]?.type === 'video' ? { video_url: payload.mediaItems[0].url } : {}),
          ...(replyToId ? { reply_to_id: replyToId } : {}),
        },
      });
      if (createRes.status >= 400) {
        return this.mapHttpFailure(createRes.status, createRes.headers, createRes.data);
      }
      const creationId = String(createRes.data.id ?? '');
      const pubRes = await http.request({
        url: `${base}/threads_publish`,
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: { creation_id: creationId },
      });
      if (pubRes.status >= 400) {
        return this.mapHttpFailure(pubRes.status, pubRes.headers, pubRes.data);
      }
      const publishedId = String(pubRes.data.id ?? '');
      if (i === 0) rootId = publishedId;
      replyToId = publishedId;
    }

    return {
      ok: true,
      sandbox: false,
      httpStatus: 200,
      externalPostId: rootId,
      externalUrl: `https://threads.net/@${account.externalAccountId}/post/${rootId}`,
      retryable: false,
      metadata: {
        threadCount: chunks.length,
        autoSplit: chunks.length > 1,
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
      url: `https://graph.threads.net/v1.0/${externalPostId}?fields=id,permalink`,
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
      errorMessage: rawMsg ? `Threads báo lỗi (${status}): ${String(rawMsg)}` : `Threads phản hồi lỗi HTTP ${status}`,
      retryable: status === 429 || status >= 500,
      ...(retryAfter && !Number.isNaN(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
    };
  }
}
