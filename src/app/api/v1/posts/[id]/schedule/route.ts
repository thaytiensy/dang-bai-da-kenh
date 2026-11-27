import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fromZodError, ok } from '@/lib/http/response';
import { appRuntime } from '@/lib/services/app-runtime';
import { schedulePostSchema } from '@/lib/validation/schemas';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const tenant = await requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = schedulePostSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: tenant.ctx.workspace.id });
    }

    const result = await appRuntime.schedulePost(
      tenant.ctx.workspace.id,
      id,
      tenant.ctx.user.id,
      parsed.data
    );
    return ok(result, { status: 201, workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
