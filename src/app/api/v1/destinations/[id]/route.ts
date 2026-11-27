import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'ADMIN' });
    if (!tenant.ok) return tenant.response;

    const { id } = await context.params;
    const deleted = await appRuntime.deleteCustomDestination(tenant.ctx.workspace.id, id);

    return ok({ success: deleted, id }, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'ADMIN' });
    if (!tenant.ok) return tenant.response;

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const updated = await appRuntime.updateCustomDestination(tenant.ctx.workspace.id, id, body);

    return ok({ destination: updated }, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
