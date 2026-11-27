import crypto from 'node:crypto';
import {
  CustomDestination,
  WebhookAuthType,
  WebhookPayloadFormat,
} from '../core/types/backend';
import { HttpClient, defaultFetchHttpClient } from './types';
import { isSafeInternetUrl } from '../core/security/ssrf-guard';

export interface UniversalPublishPayload {
  workspaceId: string;
  postId: string;
  title?: string;
  caption: string;
  hashtags?: string[];
  mediaUrls?: string[];
  firstComment?: string | null;
  scheduledAt?: string | null;
  platformOptions?: Record<string, unknown>;
  brandTone?: string;
}

export interface WebhookDispatchResult {
  ok: boolean;
  destinationId: string;
  destinationName: string;
  httpStatus: number;
  durationMs: number;
  externalPostId?: string;
  externalUrl?: string;
  responseSnippet?: string;
  errorMessage?: string;
  timestamp: string;
}

export interface WebhookTestResult {
  ok: boolean;
  destinationId: string;
  httpStatus: number;
  durationMs: number;
  message: string;
  responseSnippet?: string;
}

export class UniversalWebhookAdapter {
  private readonly defaultClient: HttpClient;

  constructor(client: HttpClient = defaultFetchHttpClient) {
    this.defaultClient = client;
  }

  /**
   * Định dạng payload tùy theo ứng dụng nhận (WordPress, Telegram, Discord, Slack, Zapier, JSON chuẩn)
   */
  public formatPayload(
    payload: UniversalPublishPayload,
    format: WebhookPayloadFormat,
    destination?: CustomDestination
  ): Record<string, unknown> {
    const title = payload.title || '';
    const caption = payload.caption || '';
    const hashtags = payload.hashtags ?? [];
    const mediaUrls = payload.mediaUrls ?? [];
    const firstComment = payload.firstComment ?? '';

    switch (format) {
      case 'wordpress_rest': {
        // Chuẩn WordPress REST API: POST /wp-json/wp/v2/posts
        const mediaHtml = mediaUrls
          .map((url) => `<figure class="wp-block-image"><img src="${url}" alt="${title}" /></figure>`)
          .join('\n');
        const formattedContent = `${caption.replace(/\n/g, '<br/>')}\n${mediaHtml}\n${
          hashtags.length ? `<p><strong>Thẻ:</strong> ${hashtags.join(' ')}</p>` : ''
        }`;
        return {
          title: title || caption.slice(0, 80),
          content: formattedContent,
          status: 'publish',
          comment_status: 'open',
          tags_input: hashtags.map((t) => t.replace(/^#/, '')),
          meta: {
            source: 'dang-bai-da-kenh',
            workspace_id: payload.workspaceId,
            post_id: payload.postId,
          },
        };
      }

      case 'telegram_format': {
        // Chuẩn Telegram Bot API: sendMessage
        const chatId =
          destination?.customHeaders?.chat_id ||
          destination?.customHeaders?.['Chat-Id'] ||
          '@channel';
        const formattedText = [
          title ? `<b>${title}</b>` : '',
          caption,
          hashtags.length ? `\n${hashtags.join(' ')}` : '',
          firstComment ? `\n💬 <i>Bình luận ghim: ${firstComment}</i>` : '',
        ]
          .filter(Boolean)
          .join('\n\n');

        return {
          chat_id: chatId,
          text: formattedText,
          parse_mode: 'HTML',
          disable_web_page_preview: false,
        };
      }

      case 'discord_format': {
        // Chuẩn Discord Webhook
        return {
          content: caption,
          embeds: [
            {
              title: title || 'Nội dung đăng tải đa kênh',
              description: caption,
              color: 0x4f46e5, // Indigo accent
              fields: [
                ...(hashtags.length
                  ? [{ name: 'Hashtags', value: hashtags.join(' '), inline: true }]
                  : []),
                ...(firstComment
                  ? [{ name: 'Bình luận mở đầu', value: firstComment, inline: false }]
                  : []),
              ],
              image: mediaUrls[0] ? { url: mediaUrls[0] } : undefined,
              footer: { text: `OmniPost Studio · Không gian: ${payload.workspaceId}` },
              timestamp: new Date().toISOString(),
            },
          ],
        };
      }

      case 'slack_format': {
        // Chuẩn Slack Incoming Webhook
        const textBlocks: Record<string, unknown>[] = [];
        if (title) {
          textBlocks.push({
            type: 'header',
            text: { type: 'plain_text', text: title },
          });
        }
        textBlocks.push({
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `${caption}\n\n${hashtags.join(' ')}`,
          },
        });
        if (mediaUrls[0]) {
          textBlocks.push({
            type: 'image',
            image_url: mediaUrls[0],
            alt_text: title || 'Ảnh bài viết',
          });
        }
        return {
          text: title ? `*${title}*\n${caption}` : caption,
          blocks: textBlocks,
        };
      }

      case 'zapier_make': {
        // Chuẩn Webhook kích hoạt Zapier / Make / n8n
        return {
          event: 'post_published',
          source: 'dangbaidakenh',
          workspaceId: payload.workspaceId,
          postId: payload.postId,
          title,
          caption,
          hashtags,
          mediaUrls,
          firstComment,
          scheduledAt: payload.scheduledAt ?? null,
          brandTone: payload.brandTone ?? 'default',
          options: payload.platformOptions ?? {},
          createdAt: new Date().toISOString(),
        };
      }

      case 'custom_json':
      case 'standard_json':
      default: {
        // Chuẩn JSON REST API vạn năng
        return {
          id: payload.postId,
          workspaceId: payload.workspaceId,
          event: 'omni_post.publish',
          title,
          content: caption,
          caption,
          hashtags,
          mediaUrls,
          firstComment: firstComment || null,
          scheduledAt: payload.scheduledAt ?? null,
          metadata: payload.platformOptions ?? {},
          publishedAt: new Date().toISOString(),
        };
      }
    }
  }

  /**
   * Xây dựng headers kèm xác thực (Bearer, API Key, Basic Auth, HMAC-SHA256 signature)
   */
  public buildHeaders(
    destination: CustomDestination,
    bodyString: string
  ): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'OmniPostStudio-UniversalConnector/1.0 (+https://dangbaidakenh.vn)',
      ...(destination.customHeaders ?? {}),
    };

    const authType: WebhookAuthType = destination.authType;
    const secret = destination.authSecret ?? '';

    if (secret) {
      switch (authType) {
        case 'bearer':
          headers['Authorization'] = `Bearer ${secret}`;
          break;
        case 'api_key': {
          const headerName = destination.authHeader?.trim() || 'X-API-Key';
          headers[headerName] = secret;
          break;
        }
        case 'basic_auth': {
          const encoded = Buffer.from(secret).toString('base64');
          headers['Authorization'] = `Basic ${encoded}`;
          break;
        }
        case 'hmac_sha256': {
          const timestamp = Date.now().toString();
          const signature = crypto
            .createHmac('sha256', secret)
            .update(`${timestamp}.${bodyString}`)
            .digest('hex');
          const headerName = destination.authHeader?.trim() || 'X-Signature-SHA256';
          headers[headerName] = signature;
          headers['X-Signature-Timestamp'] = timestamp;
          break;
        }
        case 'none':
        default:
          break;
      }
    }

    return headers;
  }

  /**
   * Kiểm tra kết nối nhanh (Ping Test) tới trang web / ứng dụng
   */
  public async testConnection(
    destination: CustomDestination,
    ctx?: { httpClient?: HttpClient; allowLocalhostForTests?: boolean }
  ): Promise<WebhookTestResult> {
    const client = ctx?.httpClient ?? this.defaultClient;

    // Kiểm tra an toàn URL
    const check = isSafeInternetUrl(destination.targetUrl);
    if (!check.safe && !ctx?.allowLocalhostForTests) {
      return {
        ok: false,
        destinationId: destination.id,
        httpStatus: 400,
        durationMs: 0,
        message: `URL đích không an toàn: ${check.reason}`,
      };
    }

    const testBody = {
      event: 'omni_post.ping_test',
      destinationId: destination.id,
      destinationName: destination.name,
      timestamp: Date.now(),
      message: 'Kiểm tra đường truyền từ OmniPost Studio Đa Kênh',
    };
    const bodyStr = JSON.stringify(testBody);
    const headers = this.buildHeaders(destination, bodyStr);

    const startTime = Date.now();
    try {
      const res = await client.request({
        url: destination.targetUrl,
        method: destination.httpMethod || 'POST',
        headers,
        body: testBody,
      });

      const durationMs = Date.now() - startTime;
      const ok = res.status >= 200 && res.status < 300;
      const responseSnippet = JSON.stringify(res.data).slice(0, 300);

      return {
        ok,
        destinationId: destination.id,
        httpStatus: res.status,
        durationMs,
        message: ok
          ? `Kết nối thành công (Mã ${res.status}, độ trễ ${durationMs}ms)`
          : `Máy chủ đích phản hồi mã lỗi ${res.status}`,
        responseSnippet,
      };
    } catch (err) {
      const durationMs = Date.now() - startTime;
      const errorMsg = (err as Error).message || 'Không thể kết nối tới máy chủ đích';
      return {
        ok: false,
        destinationId: destination.id,
        httpStatus: 0,
        durationMs,
        message: `Lỗi kết nối mạng: ${errorMsg}`,
      };
    }
  }

  /**
   * Đăng bài trực tiếp tới trang web hoặc ứng dụng đích trên internet
   */
  public async publishToDestination(
    payload: UniversalPublishPayload,
    destination: CustomDestination,
    ctx?: { httpClient?: HttpClient; allowLocalhostForTests?: boolean }
  ): Promise<WebhookDispatchResult> {
    const client = ctx?.httpClient ?? this.defaultClient;
    const nowIso = new Date().toISOString();

    // Kiểm tra an toàn URL
    const check = isSafeInternetUrl(destination.targetUrl);
    if (!check.safe && !ctx?.allowLocalhostForTests) {
      return {
        ok: false,
        destinationId: destination.id,
        destinationName: destination.name,
        httpStatus: 400,
        durationMs: 0,
        errorMessage: `[Bảo vệ SSRF] ${check.reason}`,
        timestamp: nowIso,
      };
    }

    const formattedBody = this.formatPayload(payload, destination.payloadFormat, destination);
    const bodyStr = JSON.stringify(formattedBody);
    const headers = this.buildHeaders(destination, bodyStr);

    const startTime = Date.now();
    try {
      const res = await client.request({
        url: destination.targetUrl,
        method: destination.httpMethod || 'POST',
        headers,
        body: formattedBody,
      });

      const durationMs = Date.now() - startTime;
      const ok = res.status >= 200 && res.status < 300;
      const responseSnippet = JSON.stringify(res.data).slice(0, 500);

      const externalPostId =
        (res.data?.id as string | number)?.toString() ||
        (res.data?.post_id as string | number)?.toString() ||
        undefined;
      const externalUrl =
        (res.data?.link as string) ||
        (res.data?.url as string) ||
        (res.data?.permalink as string) ||
        undefined;

      return {
        ok,
        destinationId: destination.id,
        destinationName: destination.name,
        httpStatus: res.status,
        durationMs,
        externalPostId,
        externalUrl,
        responseSnippet,
        errorMessage: ok ? undefined : `Máy chủ phản hồi mã ${res.status}: ${responseSnippet}`,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const durationMs = Date.now() - startTime;
      const errorMsg = (err as Error).message || 'Không thể gửi webhook';
      return {
        ok: false,
        destinationId: destination.id,
        destinationName: destination.name,
        httpStatus: 0,
        durationMs,
        errorMessage: `Lỗi kết nối ngoại vi: ${errorMsg}`,
        timestamp: new Date().toISOString(),
      };
    }
  }
}
