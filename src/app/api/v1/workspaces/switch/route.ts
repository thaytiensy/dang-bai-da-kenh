import { NextRequest } from 'next/server';
import { createSessionPayload, setSessionCookies, signSessionToken } from '@/lib/auth/session';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fromZodError, ok } from '@/lib/http/response';
import { switchWorkspaceSchema } from '@/lib/validation/schemas';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = switchWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error);
    }

    const tenant = await requireTenantContext(request, {
      workspaceIdOverride: parsed.data.workspaceId,
    });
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
