import { NextRequest } from 'next/server';
import { createSessionPayload, setSessionCookies, signSessionToken } from '@/lib/auth/session';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const tenant = await requireTenantContext(request, { workspaceIdOverride: id });
    if (!tenant.ok) return tenant.response;

    const session = createSessionPayload({
      userId: tenant.ctx.user.id,
      activeWorkspaceId: tenant.ctx.workspace.id,
      isDemo: tenant.ctx.session.isDemo,
    });
    const token = signSessionToken(session);

    const response = ok(
      {
        activeWorkspace: tenant.ctx.workspace,
        membership: tenant.ctx.membership,
        quota: tenant.ctx.quota,
        token,
      },
      { workspaceId: tenant.ctx.workspace.id }
    );

    return setSessionCookies(response, token, tenant.ctx.workspace.id);
  } catch (error) {
    return handleRouteError(error);
  }
}
