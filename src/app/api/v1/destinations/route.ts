import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { isSafeInternetUrl } from '@/core/security/ssrf-guard';

export async function GET(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const [destinations, keyInfo] = await Promise.all([
      appRuntime.listCustomDestinations(tenant.ctx.workspace.id),
      appRuntime.ensureWorkspaceInboundApiKey(tenant.ctx.workspace.id),
    ]);
    return ok(
      { destinations, inboundApiKey: keyInfo.apiKey },
      {
        workspaceId: tenant.ctx.workspace.id,
        pagination: { total: destinations.length, page: 1, pageSize: destinations.length || 20 },
      }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'ADMIN' });
    if (!tenant.ok) return tenant.response;

    const body = await request.json().catch(() => ({}));
    const name = (body.name || '').trim();
    const targetUrl = (body.targetUrl || '').trim();

    if (!name || !targetUrl) {
      return handleRouteError(
        new Error('Vui lòng điền đầy đủ Tên ứng dụng đích và Đường dẫn Webhook (URL).')
      );
    }

    // Kiểm tra an toàn URL
    const check = isSafeInternetUrl(targetUrl);
    if (!check.safe) {
      return handleRouteError(new Error(`[Bảo vệ SSRF] ${check.reason}`));
    }

    const created = await appRuntime.createCustomDestination(tenant.ctx.workspace.id, {
      name,
      targetUrl: check.normalizedUrl!,
      httpMethod: body.httpMethod || 'POST',
      authType: body.authType || 'none',
      authHeader: body.authHeader || undefined,
      authSecret: body.authSecret || undefined,
      payloadFormat: body.payloadFormat || 'standard_json',
      customHeaders: body.customHeaders || undefined,
      status: 'ACTIVE',
    });

    return ok({ destination: created }, { status: 201, workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
