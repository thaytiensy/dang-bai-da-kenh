import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fromZodError, ok } from '@/lib/http/response';
import { fallbackStore } from '@/lib/services/fallback-store';
import { updateWorkspaceSchema } from '@/lib/validation/schemas';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const tenant = requireTenantContext(request, { workspaceIdOverride: id });
    if (!tenant.ok) return tenant.response;

    return ok(
      {
        workspace: tenant.ctx.workspace,
        membership: tenant.ctx.membership,
        plan: tenant.ctx.plan,
        quota: tenant.ctx.quota,
      },
      { workspaceId: id }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const tenant = requireTenantContext(request, {
      workspaceIdOverride: id,
      minRole: 'ADMIN',
    });
    if (!tenant.ok) return tenant.response;

    const body = await request.json().catch(() => null);
    const parsed = updateWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: id });
    }

    const updated = fallbackStore.updateWorkspace(id, parsed.data);
    return ok({ workspace: updated }, { workspaceId: id });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const tenant = requireTenantContext(request, {
      workspaceIdOverride: id,
      minRole: 'OWNER',
    });
    if (!tenant.ok) return tenant.response;

    fallbackStore.deleteWorkspace(id, tenant.ctx.user.id);
    return ok({ deleted: true, id }, { workspaceId: id });
  } catch (error) {
    return handleRouteError(error);
  }
}
