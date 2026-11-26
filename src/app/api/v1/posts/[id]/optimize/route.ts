import { NextRequest } from 'next/server';
import { handleRouteError, requireTenantContext } from '@/lib/auth/tenant';
import { fromZodError, ok } from '@/lib/http/response';
import { fallbackStore } from '@/lib/services/fallback-store';
import { optimizePostSchema } from '@/lib/validation/schemas';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const tenant = requireTenantContext(request, { minRole: 'EDITOR' });
    if (!tenant.ok) return tenant.response;

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = optimizePostSchema.safeParse(body);
    if (!parsed.success) {
      return fromZodError(parsed.error, { workspaceId: tenant.ctx.workspace.id });
    }

    const result = fallbackStore.optimizePostFallback(
      tenant.ctx.workspace.id,
      id,
      parsed.data
    );
    return ok(result, { workspaceId: tenant.ctx.workspace.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
