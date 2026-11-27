import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

export async function GET(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const jobs = await appRuntime.listJobs(tenant.ctx.workspace.id);
    return ok({ jobs }, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
