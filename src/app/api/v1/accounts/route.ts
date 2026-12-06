import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fail, fromZodError, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { connectAccountSchema } from '@/lib/validation/schemas';

export async function GET(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const accounts = await appRuntime.listAccounts(tenant.ctx.workspace.id);
    return ok({ accounts }, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const body = await request.json().catch(() => null);
    const parsed = connectAccountSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: tenant.ctx.workspace.id });
    }

    if (parsed.data.authMode === 'live') {
      return fail(
        400,
        'OAUTH_REQUIRED',
        'Kết nối chế độ Thực tế (live) phải đi qua luồng OAuth tại /api/v1/accounts/oauth/[channel]/start?mode=live.',
        { workspaceId: tenant.ctx.workspace.id }
      );
    }

    const account = await appRuntime.connectAccount(tenant.ctx.workspace.id, parsed.data);
    return ok({ account }, { status: 201, workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'ADMIN' });
    if (!tenant.ok) return tenant.response;

    const accountId = request.nextUrl.searchParams.get('accountId')?.trim();
    if (!accountId) {
      return fail(400, 'MISSING_ACCOUNT_ID', 'Cần truyền mã tài khoản kênh cần ngắt kết nối.', {
        workspaceId: tenant.ctx.workspace.id,
      });
    }

    await appRuntime.disconnectAccount(tenant.ctx.workspace.id, accountId);
    return ok({ disconnected: true, accountId }, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
