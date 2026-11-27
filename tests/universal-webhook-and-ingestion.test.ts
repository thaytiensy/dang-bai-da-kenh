import { describe, expect, it, vi } from 'vitest';
import crypto from 'node:crypto';
import {
  UniversalWebhookAdapter,
  isSafeInternetUrl,
  assertSafeInternetUrl,
  CustomDestination,
  UniversalPublishPayload,
  HttpClient,
} from '@/core/backend-index';
import { appRuntime } from '@/lib/services/app-runtime';

describe('Universal Webhook & Internet App Connectivity', () => {
  describe('SSRF Guard - Bảo Vệ An Toàn Đường Dẫn Ngoại Vi', () => {
    it('cho phép các tên miền và URL internet công khai hợp lệ', () => {
      const validUrls = [
        'https://vnexpress.net/thoi-su',
        'https://my-brand-store.myshopify.com/webhooks/posts',
        'https://api.telegram.org/bot123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11/sendMessage',
        'https://discord.com/api/webhooks/1234567890/abcdefg',
        'https://hooks.slack.com/services/T00/B00/XXXX',
        'https://hooks.zapier.com/hooks/catch/12345/abcde/',
        'https://hook.eu1.make.com/abc123xyz',
        'https://wordpress.example.com/wp-json/wp/v2/posts',
        'http://subdomain.my-blog.vn/articles',
      ];

      for (const url of validUrls) {
        const check = isSafeInternetUrl(url);
        expect(check.safe, `URL hợp lệ bị từ chối: ${url}`).toBe(true);
        expect(check.normalizedUrl).toBeDefined();
        expect(() => assertSafeInternetUrl(url)).not.toThrow();
      }
    });

    it('chặn triệt để các URL mạng nội bộ, loopback và metadata cloud (Chống SSRF)', () => {
      const blockedUrls = [
        'http://localhost:3000/api/secret',
        'http://127.0.0.1:8080/admin',
        'http://127.0.0.2',
        'http://0.0.0.0:4000',
        'http://[::1]/internal',
        'http://10.0.0.1/intranet',
        'http://10.255.255.255/admin',
        'http://172.16.0.1/secret',
        'http://172.31.255.255/dashboard',
        'http://192.168.1.1/router',
        'http://192.168.100.50:8000',
        'http://169.254.169.254/latest/meta-data',
        'http://metadata.google.internal/computeMetadata/v1/',
        'http://server.local/conf',
        'http://dev.internal/db',
        'ftp://example.com/file.txt',
        'file:///etc/passwd',
        'javascript:alert(1)',
      ];

      for (const url of blockedUrls) {
        const check = isSafeInternetUrl(url);
        expect(check.safe, `URL nguy hiểm không bị chặn: ${url}`).toBe(false);
        expect(check.reason).toBeTruthy();
        expect(() => assertSafeInternetUrl(url)).toThrow(/Bảo vệ SSRF/);
      }
    });
  });

  describe('UniversalWebhookAdapter - Bộ Chuyển Đổi Vạn Năng Cho Mọi Web & App', () => {
    const adapter = new UniversalWebhookAdapter();

    const samplePayload: UniversalPublishPayload = {
      workspaceId: 'ws_lumina_store',
      postId: 'post_sp_b5_01',
      title: 'Ra mắt Serum Dưỡng Ẩm B5 Mới',
      caption: 'Serum B5 cấp ẩm sâu và phục hồi làn da nhạy cảm hiệu quả.',
      hashtags: ['#B5Serum', '#LuminaSkincare'],
      mediaUrls: ['https://cdn.lumina.vn/anh-serum-b5.jpg'],
      firstComment: 'Ưu đãi 15% duy nhất hôm nay tại giỏ hàng!',
      brandTone: 'soft_sell',
    };

    it('định dạng chính xác payload cho WordPress REST API', () => {
      const dest: CustomDestination = {
        id: 'dest_wp_01',
        workspaceId: 'ws_lumina_store',
        name: 'Blog WordPress Doanh Nghiệp',
        targetUrl: 'https://lumina.vn/wp-json/wp/v2/posts',
        httpMethod: 'POST',
        authType: 'basic_auth',
        authSecret: 'admin:app-password-xyz',
        payloadFormat: 'wordpress_rest',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const formatted = adapter.formatPayload(samplePayload, 'wordpress_rest', dest);
      expect(formatted.title).toBe('Ra mắt Serum Dưỡng Ẩm B5 Mới');
      expect(formatted.status).toBe('publish');
      expect(typeof formatted.content).toBe('string');
      expect((formatted.content as string)).toContain('Serum B5 cấp ẩm sâu');
      expect((formatted.content as string)).toContain('<img src="https://cdn.lumina.vn/anh-serum-b5.jpg"');
      expect(formatted.tags_input).toEqual(['B5Serum', 'LuminaSkincare']);
    });

    it('định dạng chính xác payload cho Telegram Bot API (HTML mode)', () => {
      const dest: CustomDestination = {
        id: 'dest_tg_01',
        workspaceId: 'ws_lumina_store',
        name: 'Kênh Telegram Thông Báo',
        targetUrl: 'https://api.telegram.org/botTOKEN/sendMessage',
        httpMethod: 'POST',
        authType: 'none',
        payloadFormat: 'telegram_format',
        customHeaders: { chat_id: '@luminanews' },
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const formatted = adapter.formatPayload(samplePayload, 'telegram_format', dest);
      expect(formatted.chat_id).toBe('@luminanews');
      expect(formatted.parse_mode).toBe('HTML');
      expect((formatted.text as string)).toContain('<b>Ra mắt Serum Dưỡng Ẩm B5 Mới</b>');
      expect((formatted.text as string)).toContain('#B5Serum #LuminaSkincare');
      expect((formatted.text as string)).toContain('Ưu đãi 15%');
    });

    it('định dạng chính xác payload cho Discord Webhook', () => {
      const formatted = adapter.formatPayload(samplePayload, 'discord_format');
      expect(formatted.content).toBe(samplePayload.caption);
      expect(Array.isArray(formatted.embeds)).toBe(true);
      const embed = (formatted.embeds as any[])[0];
      expect(embed.title).toBe(samplePayload.title);
      expect(embed.image.url).toBe(samplePayload.mediaUrls![0]);
    });

    it('định dạng chính xác payload cho Slack Webhook', () => {
      const formatted = adapter.formatPayload(samplePayload, 'slack_format');
      expect(formatted.text).toContain('Ra mắt Serum Dưỡng Ẩm B5 Mới');
      expect(Array.isArray(formatted.blocks)).toBe(true);
    });

    it('định dạng chính xác payload cho Zapier / Make / n8n', () => {
      const formatted = adapter.formatPayload(samplePayload, 'zapier_make');
      expect(formatted.event).toBe('post_published');
      expect(formatted.source).toBe('dangbaidakenh');
      expect(formatted.title).toBe(samplePayload.title);
      expect(formatted.mediaUrls).toEqual(samplePayload.mediaUrls);
    });

    it('xây dựng chữ ký số HMAC-SHA256 với timestamp chống tấn công phát lại (Replay Attack)', () => {
      const secret = 'my-webhook-secret-key-12345';
      const dest: CustomDestination = {
        id: 'dest_hmac_01',
        workspaceId: 'ws_lumina_store',
        name: 'Hệ Thống CRM Riêng',
        targetUrl: 'https://crm.lumina.vn/api/posts',
        httpMethod: 'POST',
        authType: 'hmac_sha256',
        authHeader: 'X-OmniPost-Signature',
        authSecret: secret,
        payloadFormat: 'standard_json',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const bodyStr = JSON.stringify({ test: true });
      const headers = adapter.buildHeaders(dest, bodyStr);

      expect(headers['X-OmniPost-Signature']).toBeDefined();
      expect(headers['X-Signature-Timestamp']).toBeDefined();

      // Xác minh chữ ký
      const timestamp = headers['X-Signature-Timestamp'];
      const expectedSig = crypto
        .createHmac('sha256', secret)
        .update(`${timestamp}.${bodyStr}`)
        .digest('hex');

      expect(headers['X-OmniPost-Signature']).toBe(expectedSig);
    });

    it('xây dựng chính xác header Bearer token và Basic Auth', () => {
      const destBearer: CustomDestination = {
        id: 'dest_b',
        workspaceId: 'ws_1',
        name: 'API Có Bearer',
        targetUrl: 'https://api.example.com',
        httpMethod: 'POST',
        authType: 'bearer',
        authSecret: 'bearer_token_secret_123',
        payloadFormat: 'standard_json',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const hBearer = adapter.buildHeaders(destBearer, '{}');
      expect(hBearer['Authorization']).toBe('Bearer bearer_token_secret_123');

      const destBasic: CustomDestination = {
        id: 'dest_c',
        workspaceId: 'ws_1',
        name: 'API Basic Auth',
        targetUrl: 'https://api.example.com',
        httpMethod: 'POST',
        authType: 'basic_auth',
        authSecret: 'user:pass123',
        payloadFormat: 'standard_json',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const hBasic = adapter.buildHeaders(destBasic, '{}');
      const expectedBasic = 'Basic ' + Buffer.from('user:pass123').toString('base64');
      expect(hBasic['Authorization']).toBe(expectedBasic);
    });

    it('thực hiện kiểm tra Ping Test và Dispatch bài đăng thành công qua Mock Client', async () => {
      const mockHttpClient: HttpClient = {
        request: vi.fn(async (req) => {
          return {
            status: 201,
            headers: { 'content-type': 'application/json' },
            data: { id: 'wp_post_999', link: 'https://lumina.vn/blog/serum-b5', ok: true },
          };
        }),
      };

      const dest: CustomDestination = {
        id: 'dest_wp',
        workspaceId: 'ws_lumina_store',
        name: 'WordPress Store',
        targetUrl: 'https://lumina.vn/wp-json/wp/v2/posts',
        httpMethod: 'POST',
        authType: 'bearer',
        authSecret: 'wp_token',
        payloadFormat: 'wordpress_rest',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // 1. Kiểm tra Ping Test
      const pingResult = await adapter.testConnection(dest, {
        httpClient: mockHttpClient,
        allowLocalhostForTests: false,
      });
      expect(pingResult.ok).toBe(true);
      expect(pingResult.httpStatus).toBe(201);
      expect(pingResult.message).toContain('Kết nối thành công');

      // 2. Kiểm tra Dispatch bài đăng
      const dispatchResult = await adapter.publishToDestination(samplePayload, dest, {
        httpClient: mockHttpClient,
      });
      expect(dispatchResult.ok).toBe(true);
      expect(dispatchResult.httpStatus).toBe(201);
      expect(dispatchResult.externalPostId).toBe('wp_post_999');
      expect(dispatchResult.externalUrl).toBe('https://lumina.vn/blog/serum-b5');
    });
  });

  describe('Quản Lý Đích Đến Tùy Biến Trong appRuntime', () => {
    it('cho phép tạo, liệt kê, cập nhật và xóa kết nối Webhook & Website', async () => {
      const demo = await appRuntime.createOrGetDemoSession();
      const wsId = demo.workspace.id;

      // 1. Tạo đích đến mới
      const created = await appRuntime.createCustomDestination(wsId, {
        name: 'Shopify Store Blog Webhook',
        targetUrl: 'https://shop-lumina.myshopify.com/api/webhooks/post',
        httpMethod: 'POST',
        authType: 'api_key',
        authHeader: 'X-Shopify-Token',
        authSecret: 'shpat_1234567890',
        payloadFormat: 'standard_json',
        status: 'ACTIVE',
      });

      expect(created.id).toMatch(/^dest_/);
      expect(created.name).toBe('Shopify Store Blog Webhook');

      // 2. Liệt kê
      const list = await appRuntime.listCustomDestinations(wsId);
      expect(list.some((d) => d.id === created.id)).toBe(true);

      // 3. Cập nhật
      const updated = await appRuntime.updateCustomDestination(wsId, created.id, {
        name: 'Shopify Store Blog Webhook (Đã Cập Nhật)',
      });
      expect(updated?.name).toBe('Shopify Store Blog Webhook (Đã Cập Nhật)');

      // 4. Xóa
      const deleted = await appRuntime.deleteCustomDestination(wsId, created.id);
      expect(deleted).toBe(true);

      const listAfter = await appRuntime.listCustomDestinations(wsId);
      expect(listAfter.some((d) => d.id === created.id)).toBe(false);
    });
  });
});
