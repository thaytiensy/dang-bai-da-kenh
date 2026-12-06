import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { appRuntime } from '@/lib/services/app-runtime';
import { ChannelId, ToneId, PolicyMode } from '@/types/omni';

export const dynamic = 'force-dynamic';

interface InboundWebhookBody {
  workspaceId?: string;
  apiKey?: string;
  title?: string;
  content?: string;
  mediaUrls?: string[];
  sourceUrl?: string;
  source?: string;
  channels?: ChannelId[];
  tone?: ToneId;
  policyMode?: PolicyMode;
  action?: 'draft' | 'schedule' | 'publish_now';
  scheduledAt?: string;
}

export async function POST(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;

    // Lấy API Key từ Header hoặc Query Param
    const headerKey =
      request.headers.get('x-api-key') ||
      request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    const queryKey = searchParams.get('api_key') || searchParams.get('key');

    const body: InboundWebhookBody = await request.json().catch(() => ({}));

    const apiKey = (headerKey || queryKey || body.apiKey || '').trim();

    // Lấy Workspace ID bắt buộc
    const workspaceId = (
      request.headers.get('x-workspace-id') ||
      searchParams.get('workspace_id') ||
      body.workspaceId ||
      ''
    ).trim();

    if (!workspaceId) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'MISSING_WORKSPACE_ID',
            message: 'Thiếu workspace_id trong URL, header x-workspace-id hoặc body.',
          },
        },
        { status: 400 }
      );
    }

    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Thiếu khóa xác thực X-API-Key.',
          },
        },
        { status: 401 }
      );
    }

    const { apiKey: expectedKey, ownerId: userId } =
      await appRuntime.ensureWorkspaceInboundApiKey(workspaceId);
    const providedBuf = Buffer.from(apiKey, 'utf8');
    const expectedBuf = Buffer.from(expectedKey, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Khóa X-API-Key không hợp lệ.',
          },
        },
        { status: 401 }
      );
    }

    // Nội dung bài viết bắt buộc phải có
    const rawContent = (body.content || '').trim();
    if (!rawContent) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Thiếu trường nội dung bắt buộc: content',
            details: {
              required_fields: ['content'],
              example: {
                title: 'Tiêu đề bài viết',
                content: 'Nội dung cốt lõi của bài viết...',
                mediaUrls: ['https://example.com/anh-1.jpg'],
                action: 'draft',
              },
            },
          },
        },
        { status: 400 }
      );
    }

    // Xử lý tiêu đề
    const title =
      (body.title || '').trim() ||
      rawContent.slice(0, 70).replace(/[\r\n]+/g, ' ') + (rawContent.length > 70 ? '...' : '');

    const action = body.action || 'draft';
    const source = body.source || 'Inbound Webhook API';

    if (action === 'schedule' && !body.scheduledAt) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Thiếu trường scheduledAt khi chọn action="schedule".',
          },
        },
        { status: 400 }
      );
    }

    // Tạo bài viết và sinh biến thể đa kênh tự động
    let post = await appRuntime.createPost(workspaceId, userId, {
      title,
      sourceContent: rawContent,
      sourceUrl: body.sourceUrl ?? null,
      tone: body.tone ?? 'soft_sell',
      policyMode: body.policyMode ?? 'strict_ecommerce',
      mediaUrls: body.mediaUrls ?? [],
      channels: body.channels,
    });

    let jobsCount = 0;
    const targetChannels: ChannelId[] =
      body.channels && body.channels.length > 0
        ? body.channels
        : (Object.keys(post.variants) as ChannelId[]);

    // Xử lý hành động schedule hoặc publish_now
    if (action === 'schedule' && body.scheduledAt) {
      const scheduled = await appRuntime.schedulePost(workspaceId, post.id, userId, {
        channels: targetChannels,
        scheduledAt: body.scheduledAt,
      });
      post = scheduled.post;
      jobsCount = scheduled.jobs.length;
    } else if (action === 'publish_now') {
      const scheduled = await appRuntime.schedulePost(workspaceId, post.id, userId, {
        channels: targetChannels,
        publishNow: true,
      });
      await appRuntime.runDueCronJobs(undefined, workspaceId);
      post = await appRuntime.getPost(workspaceId, post.id);
      jobsCount = scheduled.jobs.length;
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          postId: post.id,
          title: post.title,
          status: post.status,
          action,
          jobsCount,
          source,
          workspaceId,
          variantsGenerated: Object.keys(post.variants || {}).length,
          availableChannels: Object.keys(post.variants || {}),
          createdAt: post.createdAt,
          message:
            action === 'publish_now'
              ? 'Đã tiếp nhận và xuất bản đa kênh tức thì thành công!'
              : action === 'schedule'
                ? 'Đã tiếp nhận và lên lịch phát sóng đa kênh thành công!'
                : 'Đã tiếp nhận nội dung và tự động sinh biến thể đa kênh thành công!',
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const msg = (error as Error).message || 'Lỗi xử lý tiếp nhận Webhook';
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INBOUND_WEBHOOK_ERROR',
          message: msg,
        },
      },
      { status: 500 }
    );
  }
}

/**
 * Endpoint GET cung cấp tài liệu hướng dẫn kết nối Inbound Webhook
 */
export async function GET(request: NextRequest) {
  const host = request.headers.get('host') || 'localhost:3000';
  const protocol = request.headers.get('x-forwarded-proto') || 'https';
  const endpointUrl = `${protocol}://${host}/api/v1/webhook-inbound`;

  return NextResponse.json({
    name: 'OmniPost Studio Universal Inbound Webhook API',
    description:
      'Cổng tiếp nhận nội dung tự động từ bất kỳ trang web, CRM, Google Form, Typeform, Shopify, Zapier hoặc hệ thống ngoài.',
    endpoint: endpointUrl,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': '<Khóa_API_Của_Bạn_Hoặc_Để_Trống_Với_Mẫu>',
      'X-Workspace-Id': '<Mã_Không_Gian_Làm_Việc_Tùy_Chọn>',
    },
    samplePayload: {
      title: 'Ra mắt sản phẩm mới tinh chất dưỡng ẩm',
      content:
        'Sản phẩm mới với công thức đột phá giúp cấp nước sâu 24 giờ. Chiết xuất thiên nhiên an toàn cho mọi làn da nhạy cảm.',
      mediaUrls: ['https://cdn.example.com/san-pham.jpg'],
      action: 'draft',
      channels: ['facebook', 'tiktok', 'youtube', 'zalo', 'instagram', 'threads'],
      tone: 'soft_sell',
      source: 'Google Forms Đặt Hàng',
    },
    curlExample: `curl -X POST "${endpointUrl}" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ws_key_12345" \\
  -d '{"title":"Khuyến Mãi Cuối Tuần","content":"Giảm ngay 20% cho toàn bộ giỏ hàng...", "action":"draft"}'`,
  });
}
