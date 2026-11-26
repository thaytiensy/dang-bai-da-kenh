import { NextRequest } from 'next/server';
import { handleRouteError, requireAuth, requireTenantContext } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { fallbackStore } from '@/lib/services/fallback-store';

export async function GET(request: NextRequest) {
  try {
    const tenant = requireTenantContext(request);
    if (!tenant.ok) {
      // Fallback: if user is authenticated but requested workspace failed, still distinguish 401 vs 403
      const auth = requireAuth(request);
      if (!auth.ok) return auth.response;
      return tenant.response;
    }

    const workspaces = fallbackStore.listWorkspacesForUser(tenant.ctx.user.id);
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
