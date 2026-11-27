import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const { id } = await context.params;
    const logs = await appRuntime.listJobLogs(tenant.ctx.workspace.id, id);
    return ok({ logs }, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
