import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { fallbackStore } from '@/lib/services/fallback-store';

export async function GET(request: NextRequest) {
  try {
    const tenant = requireTenantContext(request);
    if (!tenant.ok) return tenant.response;

    const jobs = fallbackStore.listJobs(tenant.ctx.workspace.id);
    return ok({ jobs }, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
