import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

export async function POST(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const body = (await request.json().catch(() => ({}))) as { nowIso?: string };
    const result = await appRuntime.runDueCronJobs(body?.nowIso, tenant.ctx.workspace.id);
    return ok(result, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
