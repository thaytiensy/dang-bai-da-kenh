import { NextRequest } from 'next/server';
import { handleRouteError, requireAuth, requireTenantContext } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

export async function GET(request: NextRequest) {
  try {
    const tenant = await requireTenantContext(request);
    if (!tenant.ok) {
      const auth = await requireAuth(request);
      if (!auth.ok) return auth.response;
      return tenant.response;
    }

    const workspaces = await appRuntime.listWorkspacesForUser(tenant.ctx.user.id);
    return ok(
      {
        user: tenant.ctx.user,
        activeWorkspace: tenant.ctx.workspace,
        membership: tenant.ctx.membership,
        plan: tenant.ctx.plan,
        quota: tenant.ctx.quota,
        workspaces,
      },
      { workspaceId: tenant.ctx.workspace.id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
